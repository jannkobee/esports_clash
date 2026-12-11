import type {FpsPoint} from './fpsSpatialWorld.ts';
import { generatedTacticalProfile } from './fpsLiveMapCandidates.ts';
import type {LiveMapRuntime, LiveSolid} from './fpsLiveMapTypes.ts';
import type {LiveSmokeLineup} from './fpsSmokeLineupDefinitions.ts';
import {LIVE_THROW_PHYSICS, LIVE_UTILITY_RULES, liveGrenadeLaunchMotion, type LiveThrowStyle} from './fpsLiveGrenades.ts';
import {livePositionDanger, liveSiteHolds} from './fpsLivePositionDanger.ts';

/**
 * Smokes the players work out for themselves.
 *
 * Nothing here is a stored lineup. A smoke is worth throwing when it cuts sightlines the team will have
 * to cross: lines from where the other side watches (or will come from) to where this team must be
 * exposed. For a given side, area and purpose the planner lists those lines from the map's tactical
 * knowledge plus anything the team has lawfully seen this round, samples points along them, scores each
 * point by how many dangerous lines one smoke there would block (without smoking the team's own entry
 * corridor), and picks a set greedily so smokes do not overlap. It then picks a staging spot on the team's
 * own side that the watchers cannot see, close enough to throw from, with a physically clear throw arc.
 */

export type LiveSmokePurpose = 'opening' | 'execute' | 'control';
export interface LiveSmokeDangerPoint extends FpsPoint {weight?: number}
export interface LiveSmokePlanRequest {
  attacking: boolean;
  purpose: LiveSmokePurpose;
  area: 'A' | 'B' | 'Mid';
  /** Where opponents watch from or will arrive from. */
  watchers: readonly LiveSmokeDangerPoint[];
  /** Where this team has to be seen (entries, plant spots, crossings). */
  exposures: readonly LiveSmokeDangerPoint[];
  /** Walkable approach corridor points the team itself must cross (avoid self-smoking these). */
  corridor?: readonly FpsPoint[];
  /** The team's own side of the map, used to keep staging spots behind the smoke. */
  home: FpsPoint;
  count: number;
}
export interface LiveSmokeCandidate {target: FpsPoint; score: number; blocks: number[]}

const EYE = 1.6;
const dist = (a: FpsPoint, b: FpsPoint) => Math.hypot(a.x - b.x, a.z - b.z);
function segmentDistance(a: FpsPoint, b: FpsPoint, p: FpsPoint): number {
  const dx = b.x - a.x, dz = b.z - a.z, len = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len));
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
}

interface DangerLine {from: FpsPoint; to: FpsPoint; weight: number}

/** Every watcher→exposure pair with a real sightline is a line this team would have to cross under fire. */
export function liveSmokeDangerLines(runtime: LiveMapRuntime, watchers: readonly LiveSmokeDangerPoint[], exposures: readonly LiveSmokeDangerPoint[]): DangerLine[] {
  const lines: DangerLine[] = [];
  for (const w of watchers) for (const e of exposures) {
    const d = dist(w, e);
    if (d < 5 || d > 50) continue;
    if (!runtime.sightline(w, e, runtime.terrain.groundHeight(w) + EYE, runtime.terrain.groundHeight(e) + EYE)) continue;
    lines.push({from: w, to: e, weight: (w.weight ?? 1) * (e.weight ?? 1)});
  }
  return lines;
}

function floorPoint(runtime: LiveMapRuntime, p: FpsPoint, level: FpsPoint['level']): FpsPoint | undefined {
  for (const candidate of [{x: p.x, z: p.z, level}, {x: p.x, z: p.z}] as FpsPoint[]) {
    if (runtime.walkable(candidate)) return candidate;
  }
  const safe = runtime.safePoint({x: p.x, z: p.z, level});
  return dist(safe, p) < 1.2 ? safe : undefined;
}

/** Sample walkable corridor segments connecting the team's staging/rally points to its site entries. */
function buildApproachCorridor(runtime: LiveMapRuntime, starts: readonly FpsPoint[], entries: readonly FpsPoint[]): FpsPoint[] {
  const pts: FpsPoint[] = [...entries];
  for (const s of starts.slice(0, 2)) {
    for (const e of entries.slice(0, 2)) {
      const path = runtime.findPath(s, e);
      if (!path.length) continue;
      const chain = [s, ...path];
      for (let i = 1; i < chain.length; i++) {
        const a = chain[i - 1], b = chain[i];
        const seg = dist(a, b);
        const steps = Math.max(1, Math.min(8, Math.ceil(seg / 2.2)));
        for (let k = 1; k <= steps; k++) {
          const t = k / steps;
          const pt = {x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, level: b.level};
          if (!pts.some(q => dist(q, pt) < 1.6 && q.level === pt.level)) pts.push(pt);
        }
      }
    }
  }
  return pts;
}

/** Score smoke positions by the danger lines they would block, favoring deep CT-side chokes and never self-smoking own entries. */
export function scoreLiveSmokeCandidates(
  runtime: LiveMapRuntime,
  lines: readonly DangerLine[],
  exposures: readonly FpsPoint[],
  corridor: readonly FpsPoint[] = [],
  options?: { home?: FpsPoint; isEarly?: boolean },
): LiveSmokeCandidate[] {
  const radius = LIVE_UTILITY_RULES.smokeRadius, block = radius * .72;
  const raw: FpsPoint[] = [];
  for (const line of lines) {
    // Sample deep toward the watcher/choke so smokes isolate defenders rather than blinding our own crossing.
    for (const t of [.50, .62, .74, .84, .92]) {
      const p = {x: line.to.x + (line.from.x - line.to.x) * t, z: line.to.z + (line.from.z - line.to.z) * t};
      const nearer = t > .5 ? line.from : line.to;
      const floor = floorPoint(runtime, p, nearer.level);
      if (floor) raw.push(floor);
    }
  }
  const candidates: LiveSmokeCandidate[] = [];
  for (const p of raw) {
    if (candidates.some(c => dist(c.target, p) < 1.4 && c.target.level === p.level)) continue;
    // A smoke on top of where the team must walk blinds them rather than the opponents.
    const ownPath = exposures.length ? Math.min(...exposures.map(e => dist(e, p))) : 99;
    if (ownPath < 4.2) continue;
    const corridorDist = corridor.length ? Math.min(...corridor.map(c => dist(c, p))) : 99;
    if (corridorDist < 3.8) continue;
    const pFloor = runtime.terrain.groundHeight(p);
    const blocks: number[] = [];let score = 0;let watcherNearBonus = 0;
    lines.forEach((line, i) => {
      if (segmentDistance(line.from, line.to, p) > block) return;
      // Do not count a smoke sunken far below both sightline endpoints (e.g. inside a recessed canal).
      const lineMinFloor = Math.min(runtime.terrain.groundHeight(line.from), runtime.terrain.groundHeight(line.to));
      if (pFloor < lineMinFloor - 1.2) return;
      // The cloud only blocks a line if it sits between the two ends, not behind a watcher.
      const dWatcher = dist(p, line.from);
      if (dWatcher < 1.5) return;
      const span = Math.max(1, dist(line.from, line.to));
      blocks.push(i);
      score += line.weight;
      // Strongly prefer smokes closer to the watcher/choke (cuts wider sight cones, leaves room to cross).
      watcherNearBonus += line.weight * Math.max(0, 1 - dWatcher / span) * .36;
    });
    if (score <= 0) continue;
    const nearOwnPenalty = (ownPath < radius + 1.6 ? .48 : 0) + (corridorDist < radius + 1.2 ? .55 : 0);
    // For early/opening smokes, gently penalize targets placed deep inside the enemy half (>44 m from home)
    // so early control smokes target reachable chokes instead of enemy spawn alleys.
    const farEarlyPenalty = options?.isEarly && options.home ? Math.max(0, dist(options.home, p) - 44) * .16 : 0;
    candidates.push({target: p, score: score + watcherNearBonus - nearOwnPenalty - farEarlyPenalty, blocks});
  }
  return candidates.sort((a, b) => b.score - a.score || a.target.x - b.target.x || a.target.z - b.target.z);
}

/** Pick non-overlapping smokes greedily; `random` chooses among near-equal options so rounds vary. */
export function chooseLiveSmokeSet(candidates: readonly LiveSmokeCandidate[], lines: readonly DangerLine[], count: number, random?: () => number): LiveSmokeCandidate[] {
  const covered = new Set<number>(), chosen: LiveSmokeCandidate[] = [];
  for (let n = 0; n < count; n++) {
    const scored = candidates
      .filter(c => !chosen.some(o => dist(o.target, c.target) < LIVE_UTILITY_RULES.smokeRadius * 1.5))
      .map(c => ({c, value: c.blocks.reduce((s, i) => s + (covered.has(i) ? 0 : lines[i].weight), 0) + (c.score - c.blocks.reduce((s, i) => s + lines[i].weight, 0)) * .35}))
      .filter(e => e.value > 0)
      .sort((a, b) => b.value - a.value);
    if (!scored.length) break;
    const best = scored[0].value;
    const close = scored.filter(e => e.value >= best * .84).slice(0, 4);
    const pick = random && close.length > 1 ? close[Math.min(close.length - 1, Math.floor(random() * close.length))] : close[0];
    chosen.push(pick.c);
    for (const i of pick.c.blocks) covered.add(i);
  }
  return chosen;
}

/** Lightweight segment-vs-AABB span check mirroring fpsUtilityBrain's path/overhead clearance checks. */
function plannerSegmentSpan(from: FpsPoint, to: FpsPoint, w: LiveSolid, pad: number): [number, number] | undefined {
  const dx = to.x - from.x, dz = to.z - from.z;
  let t0 = 0, t1 = 1;
  for (const [o, d, lo, hi] of [[from.x, dx, w.minX - pad, w.maxX + pad], [from.z, dz, w.minZ - pad, w.maxZ + pad]] as const) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return; continue; }
    let a = (lo - o) / d, b = (hi - o) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return;
  }
  return [t0, t1];
}

const JUMP_STYLE_SET = new Set<LiveThrowStyle>(['jump', 'crouch-jump', 'walk-jump', 'run-jump']);

/**
 * Checks smoke throw arc clearance from `from` to `target` across standing, walking, overhead, jump,
 * walk-jump, and run-jump styles (up to 40 m). Returns `0` for an open lane, `1.5` for clean over-cover,
 * `4.0` for cramped multi-band/under-overhang paths, or `undefined` if no legal arc exists.
 */
function stageSmokeArcPenalty(runtime: LiveMapRuntime, from: FpsPoint, target: FpsPoint): number | undefined {
  const d = dist(from, target);
  if (d < 5 || d > 40) return undefined;
  const fromFloor = runtime.terrain.groundHeight(from);
  const toFloor = runtime.terrain.groundHeight(target);
  const height = fromFloor + 1.55;
  const yaw = Math.atan2(target.x - from.x, target.z - from.z);
  const hand: FpsPoint = {level: from.level, x: from.x + Math.sin(yaw) * .2 + Math.cos(yaw) * .16, z: from.z + Math.cos(yaw) * .2 - Math.sin(yaw) * .16};
  const solids = runtime.collisionSolidsAt(hand, target, .3);

  const overhead: {start: number; end: number; underside: number; top: number}[] = [];
  const bands: {s: number; bottom: number; top: number}[] = [];
  const isEndpointFloor = (pt: FpsPoint, fl: number, w: LiveSolid) =>
    w.height <= fl + .35 && pt.x >= w.minX - .45 && pt.x <= w.maxX + .45 && pt.z >= w.minZ - .45 && pt.z <= w.maxZ + .45;

  for (const w of solids) {
    if (w.baseY !== undefined && w.baseY > fromFloor + .55) {
      const ov = plannerSegmentSpan(hand, target, w, .09);
      if (ov) overhead.push({start: ov[0], end: ov[1], underside: w.baseY - .09, top: w.height + .09});
    }
    const span = plannerSegmentSpan(hand, target, w, .18);
    if (!span) continue;
    if (span[1] >= .95 && !plannerSegmentSpan(hand, target, w, 0)) continue;
    const s0 = Math.max(.02, span[0]), s1 = Math.min(.98, span[1]);
    if (s1 <= s0) continue;
    const sMid = (s0 + s1) * .5;
    const slopeFloor = fromFloor + (toFloor - fromFloor) * sMid;
    const localFloor = Math.max(
      Math.min(fromFloor, toFloor),
      slopeFloor,
      runtime.terrain.groundHeight({x: hand.x + (target.x - hand.x) * sMid, z: hand.z + (target.z - hand.z) * sMid}),
    ) + .35;
    if (w.height <= localFloor || isEndpointFloor(hand, fromFloor, w) || isEndpointFloor(target, toFloor, w)) continue;
    for (let i = 0; i <= 4; i++) bands.push({s: s0 + (s1 - s0) * i / 4, bottom: (w.baseY ?? 0) - .35, top: w.height + .45});
  }

  const g = LIVE_UTILITY_RULES.gravity;
  const targetY = toFloor + .12;
  const hd = Math.hypot(target.x - hand.x, target.z - hand.z);
  const styles: readonly LiveThrowStyle[] = d < 13
    ? ['medium', 'standard', 'overhead', 'jump']
    : d <= 26
      ? ['standard', 'overhead', 'walk', 'jump']
      : d <= 36
        ? ['jump', 'walk-jump', 'walk', 'overhead']
        : ['walk-jump', 'run-jump', 'jump'];
  let bestPenalty: number | undefined;
  for (const style of styles) {
    const phys = LIVE_THROW_PHYSICS[style];
    const isJump = JUMP_STYLE_SET.has(style);
    const y0 = style === 'medium' ? Math.max(fromFloor + .45, height - .22)
      : isJump ? Math.max(height + .35, fromFloor + 1.9) : height;
    const reach = phys.maxRange + Math.max(0, (y0 - targetY) * 1.6);
    if (hd > reach) continue;
    const [lo, hi] = style === 'medium' ? [.55, 1.75] : style === 'overhead' ? [1.8, 3.2] : isJump ? [1.4, 3.15] : [.65, 2.45];
    const tFor = (y: number, s: number) => Math.sqrt(Math.max(0, 2 * (y - y0 - (targetY - y0) * s) / (g * s * (1 - s))));
    const forbidden = bands.map(b => [tFor(b.bottom, b.s), tFor(b.top, b.s)] as const).filter(([a, b]) => b > a);
    for (let t = lo; t <= hi + 1e-6; t += .10) {
      const vy = (targetY - y0 + .5 * g * t * t) / t;
      if (Math.hypot(hd / t, vy) > phys.maxLaunchSpeed) continue;
      if (forbidden.some(([a, b]) => t > a && t < b)) continue;
      const motion = liveGrenadeLaunchMotion('smoke', hand, target, style, height, {x: 0, z: 0}, t, runtime);
      const at = (u: number) => motion.y + motion.vy * u - .5 * g * u * u;
      let clear = true;
      for (const ov of overhead) {
        const enter = ov.start * motion.flight;
        if (ov.start === 0 && height < ov.underside && motion.y >= ov.underside) { clear = false; break; }
        if (at(enter) > ov.top) continue;
        const exit = ov.end * motion.flight;
        const apex = at(Math.max(enter, Math.min(exit, motion.vy / g)));
        if (apex >= ov.underside) { clear = false; break; }
      }
      if (!clear) continue;
      const under = forbidden.some(([a]) => t <= a && a > 0);
      const penalty = forbidden.length === 0 ? 0 : under ? 5.5 : (bands.length > 10 ? 3.8 : 1.4);
      if (bestPenalty === undefined || penalty < bestPenalty) bestPenalty = penalty;
      if (bestPenalty === 0) return 0;
    }
  }
  return bestPenalty;
}

/**
 * Verifies that at least one comfortable smoke throw style from `from` to `target` clears both
 * overhead ceilings/roofs and mid-path building walls, so staging never picks a roof-blocked tunnel.
 */
export function canStageSmokeThrow(runtime: LiveMapRuntime, from: FpsPoint, target: FpsPoint): boolean {
  return stageSmokeArcPenalty(runtime, from, target) !== undefined;
}

/**
 * A staging spot for a throw: on the team's own side of the smoke (strictly farther from the enemy spawn than
 * the target, and behind the target along the spawn-to-spawn axis), reachable from spawn, out of the watchers'
 * sight, and physically throwable over/past roofs & walls.
 * - Opening & Mid-control smokes allow long jump/walk-jump/run-jump arcs (up to 44 m) and favor launching
 *   early from spawn / near-spawn so teams can throw instant opening utility before contact.
 * - Execute smokes favor launching near the site's staging/rally corridor (up to 34 m) so the execute pack
 *   can reach and chain all site smokes together.
 */
export function liveSmokeStagingSpot(
  runtime: LiveMapRuntime,
  target: FpsPoint,
  watchers: readonly FpsPoint[],
  home: FpsPoint,
  options?: { area?: 'A' | 'B' | 'Mid'; purpose?: LiveSmokePurpose; enemyHome?: FpsPoint; corridor?: readonly FpsPoint[] },
): FpsPoint | undefined {
  const spawns = runtime.definition.spawns;
  const enemyHome = options?.enemyHome ?? (dist(home, spawns.attackers) <= dist(home, spawns.defenders) ? spawns.defenders : spawns.attackers);
  const homeToTarget = dist(home, target);
  const enemyToTarget = dist(enemyHome, target);
  const ax = enemyHome.x - home.x, az = enemyHome.z - home.z, axisLen = Math.hypot(ax, az) || 1;
  const proj = (p: FpsPoint) => ((p.x - home.x) * ax + (p.z - home.z) * az) / axisLen;
  const targetProj = proj(target);
  const isEarly = options?.purpose === 'opening' || options?.purpose === 'control';
  // Keep 3 m of adjustment margin inside walk-jump maxRange (42 m) so the utility brain can refine bounce/aim offsets.
  const maxRange = isEarly ? 39 : 34;
  const ownHalfOnly = isEarly;
  const targetArea = options?.area ?? runtime.intelArea(target);
  const corridor = options?.corridor ?? [];

  const pickFrom = (strict: boolean): FpsPoint | undefined => {
    const shortlisted: { p: FpsPoint; baseScore: number }[] = [];
    for (const node of runtime.navNodes) {
      const d = dist(node, target);
      if (d < 7 || d > maxRange) continue;
      const dHome = dist(home, node);
      if (dHome > homeToTarget - (strict ? 2 : .5)) continue;
      // Never stage closer to the enemy spawn than the smoke target itself, or ahead of it along the map axis.
      if (strict && dist(enemyHome, node) < enemyToTarget + 1.5) continue;
      if (strict && proj(node) > targetProj - 2) continue;
      // Opening and Mid-control smokes must stage on the team's own half of the map, never inside enemy space.
      if (strict && ownHalfOnly && dHome > dist(enemyHome, node) + 4) continue;
      const eye = runtime.terrain.groundHeight(node) + EYE;
      const seen = watchers.filter(w => dist(w, node) < 68 && runtime.sightline(w, node, runtime.terrain.groundHeight(w) + EYE, eye)).length;
      const canalPenalty = node.level === 'canal' ? 4.5 : 0;
      const areaMismatch = !isEarly && targetArea !== 'Mid' && runtime.intelArea(node) !== targetArea ? 5.5 : 0;
      const corridorPull = !isEarly && corridor.length
        ? Math.min(...corridor.map(c => dist(c, node))) * .26
        : 0;
      // Early/opening smokes strongly prefer launching close to spawn (instant spawn lineups via jump-throw).
      const baseScore = isEarly
        ? seen * 7.5 + canalPenalty + dHome * .46 + Math.max(0, d - 34) * .28 + Math.max(0, 14 - d) * .20
        : seen * 6.5 + canalPenalty + areaMismatch + corridorPull + Math.abs(d - 18) * .18 + dHome * .04;
      shortlisted.push({ p: { x: node.x, z: node.z, ...(node.level ? { level: node.level } : {}) }, baseScore });
    }
    if (!shortlisted.length) return undefined;
    shortlisted.sort((a, b) => a.baseScore - b.baseScore);
    const throwable: { p: FpsPoint; baseScore: number; pathFromHome: number; arcPenalty: number }[] = [];
    for (const cand of shortlisted) {
      const arcPenalty = stageSmokeArcPenalty(runtime, cand.p, target);
      if (arcPenalty === undefined) continue;
      const pathFromHome = runtime.pathLength(home, cand.p);
      if (!Number.isFinite(pathFromHome)) continue;
      throwable.push({ ...cand, pathFromHome, arcPenalty });
      if (throwable.length >= 14) break;
    }
    const pool = throwable.length
      ? throwable
      : shortlisted.slice(0, 12).map(c => ({ ...c, pathFromHome: runtime.pathLength(home, c.p), arcPenalty: 6 })).filter(c => Number.isFinite(c.pathFromHome)).slice(0, 4);
    let best: { p: FpsPoint; score: number } | undefined;
    for (const cand of pool) {
      const danger = livePositionDanger(runtime, cand.p, enemyHome).danger;
      const travelPenalty = isEarly ? cand.pathFromHome * .24 + Math.max(0, cand.pathFromHome - 35) * 1.4 : 0;
      const score = cand.baseScore + travelPenalty + cand.arcPenalty * 1.4 + danger * 3.2;
      if (!best || score < best.score) best = { p: cand.p, score };
    }
    return best?.p;
  };
  return pickFrom(true) ?? pickFrom(false);
}

const keyFor = (attacking: boolean, purpose: LiveSmokePurpose, area: string, p: FpsPoint) =>
  `calc:${attacking ? 't' : 'ct'}:${purpose}:${area}:${Math.round(p.x)},${Math.round(p.z)}${p.level ? `:${p.level}` : ''}`;

const staticCache = new WeakMap<LiveMapRuntime, Map<string, {lines: DangerLine[]; candidates: LiveSmokeCandidate[]; staging: Map<string, FpsPoint | null>}>>();

/** Work out the smokes for one purpose. Static map knowledge is cached; lawful round evidence is added per call. */
export function planLiveSmokes(runtime: LiveMapRuntime, request: LiveSmokePlanRequest, random?: () => number): LiveSmokeLineup[] {
  const cacheKey = JSON.stringify([request.attacking, request.purpose, request.area, request.watchers.map(w => [Math.round(w.x * 2), Math.round(w.z * 2), w.level ?? '', w.weight ?? 1]),
    request.exposures.map(e => [Math.round(e.x * 2), Math.round(e.z * 2), e.level ?? '', e.weight ?? 1]),
    (request.corridor ?? []).length]);
  let mapCache = staticCache.get(runtime);
  if (!mapCache) {mapCache = new Map();staticCache.set(runtime, mapCache);}
  let entry = mapCache.get(cacheKey);
  if (!entry) {
    const lines = liveSmokeDangerLines(runtime, request.watchers, request.exposures);
    const isEarly = request.purpose === 'opening' || request.purpose === 'control';
    entry = {lines, candidates: scoreLiveSmokeCandidates(runtime, lines, request.exposures, request.corridor, { home: request.home, isEarly }), staging: new Map()};
    if (mapCache.size > 256) mapCache.clear();
    mapCache.set(cacheKey, entry);
  }
  const chosen = chooseLiveSmokeSet(entry.candidates, entry.lines, request.count, random);
  const out: LiveSmokeLineup[] = [];
  const enemyHome = request.attacking ? runtime.definition.spawns.defenders : runtime.definition.spawns.attackers;
  for (const c of chosen) {
    // Staging depends only on static geometry for this request, so it is worked out once per target.
    const targetKey = `${c.target.x},${c.target.z},${c.target.level ?? ""}`;
    let position = entry.staging.get(targetKey);
    if (position === undefined) {
      position = liveSmokeStagingSpot(runtime, c.target, request.watchers, request.home, { area: request.area, purpose: request.purpose, enemyHome, corridor: request.corridor }) ?? null;
      entry.staging.set(targetKey, position);
    }
    if (!position) continue;
    const id = keyFor(request.attacking, request.purpose, request.area, c.target);
    out.push({id, name: `${runtime.callout(position)} to ${runtime.callout(c.target)}`, phase: request.purpose, attacking: request.attacking, site: request.area,
      position, target: {...c.target}, mapId: runtime.id});
  }
  return out;
}

/**
 * The danger picture each side reasons about, from the map's tactical knowledge (where the other side
 * holds, rotates and enters). `evidence` adds lawful sightings/reports from this round.
 */
export function liveSmokeRequest(runtime: LiveMapRuntime, attacking: boolean, purpose: LiveSmokePurpose, area: 'A' | 'B' | 'Mid',
  evidence: readonly LiveSmokeDangerPoint[] = []): LiveSmokePlanRequest {
  const t = generatedTacticalProfile(runtime), spawns = runtime.definition.spawns, home = attacking ? spawns.attackers : spawns.defenders;
  const w = (points: readonly FpsPoint[], weight: number) => points.map(p => ({...p, weight}));
  let watchers: LiveSmokeDangerPoint[] = [], exposures: LiveSmokeDangerPoint[] = [], corridor: FpsPoint[] = [], count = 1;
  if (area === 'Mid') {
    const window = t.mid.window;
    watchers = attacking ? [...w([window.hold], 1.5), ...w([window.watch, t.mid.control], 1)] : [...w([t.mid.approach], 1.3), ...w([t.mid.underpass.west, t.mid.underpass.east], 1)];
    exposures = attacking ? [...w([t.mid.approach, t.mid.control], 1), ...w([t.mid.splits.A, t.mid.splits.B], .8)] : [...w([t.mid.control, window.hold], 1), ...w([t.mid.splits.A, t.mid.splits.B], .7)];
  } else {
    const site = t[area];
    // Filter out retake entrances that sit directly on top of T's own entry mouth so T never smokes its own doorway.
    const ctRetakes = site.retakeEntrances.filter(r => !site.entries.some(e => dist(r, e) < 4.5));
    // Map-derived defender angles watching this site (pure geometry, keeps smoke targets aligned with actual CT holds).
    const derivedHolds = attacking
      ? liveSiteHolds(runtime, area, spawns.attackers).map(h => h.point)
          .filter(h => !site.entries.some(e => dist(h, e) < 4.5))
      : [];
    if (attacking && purpose === 'execute') {
      watchers = [...w(site.holds, 1.15), ...w(derivedHolds.slice(0, 5), 1.05), ...w(t.anchorPoints[area], 1.1), ...w(ctRetakes, 1.25)];
      exposures = [...w(site.entries, 1.2), ...w(site.postPlant.slice(0, 2), .8)];
      corridor = buildApproachCorridor(runtime, site.rally.length ? site.rally : site.staging, site.entries);
      count = 3;
    } else if (attacking) {
      // Opening T smoke blocks deep defender holds/chokes watching the approach so Ts can cross safely without self-smoking.
      watchers = [...w(site.holds.slice(0, 3), 1.3), ...w(derivedHolds.slice(0, 3), 1.05), ...w(t.anchorPoints[area], 1.1), ...w(ctRetakes.slice(0, 2), 1.0)];
      exposures = [...w(site.entries, 1.2), ...w(site.staging, .85)];
      corridor = buildApproachCorridor(runtime, site.staging, site.entries);
    } else {
      watchers = [...w(site.staging, 1.2), ...w(site.rally, .8)];
      exposures = [...w(site.entries, 1), ...w(site.holds.slice(0, 3), .9)];
    }
  }
  return {attacking, purpose, area, watchers: [...watchers, ...evidence], exposures, ...(corridor.length ? {corridor} : {}), home, count};
}
