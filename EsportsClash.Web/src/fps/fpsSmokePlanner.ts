import type {FpsPoint} from './fpsSpatialWorld.ts';
import { generatedTacticalProfile } from './fpsLiveMapCandidates.ts';
import type {LiveMapRuntime} from './fpsLiveMapTypes.ts';
import type {LiveSmokeLineup} from './fpsSmokeLineupDefinitions.ts';
import {LIVE_THROW_PHYSICS, LIVE_UTILITY_RULES, liveGrenadeLaunchMotion, type LiveThrowStyle} from './fpsLiveGrenades.ts';
import {livePositionDanger, liveSiteHolds} from './fpsLivePositionDanger.ts';
import {liveSmokeOccludes} from './fpsLiveBrain.ts';
import {simulationSmokeRadius, utilitySteps, clearThrowOverhead, readThrowBands, readThrowOverhead, smokePlanCacheKey, throwOpeningFloors, utilityHandPoint} from './fpsLiveSimulationCore.ts';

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

/** Test only rays that were clear before the throw. Optical depth is reciprocal,
 * but each endpoint can change posture independently. A shoulder leak costs coverage. */
export function smokeScreenCoverage(runtime: LiveMapRuntime, target: FpsPoint, from: FpsPoint, to: FpsPoint,
  start = 0, clear: LiveMapRuntime['sightline'] = runtime.sightline.bind(runtime)): number {
  if (![target, from, to].every(p => runtime.terrain.levelAllowed(p))) return 0;
  const yaw = Math.atan2(to.x - from.x, to.z - from.z) + Math.PI / 2;
  const cloud = {x: target.x, z: target.z, y: runtime.terrain.groundHeight(target) + 1.44,
    radius: 0, startedAt: start, expires: start + LIVE_UTILITY_RULES.smokeDuration};
  let total = 0, blocked = 0;
  const rays = [[from, to], ...utilitySteps(runtime, from, .65, yaw, 2).map(p => [p, to]),
    ...utilitySteps(runtime, to, .65, yaw, 2).map(p => [from, p])];
  for (const [eye, exposure] of rays) {
    for (const h of [EYE, 1.08]) for (const other of [EYE, 1.08]) {
      const a = runtime.terrain.groundHeight(eye) + h, b = runtime.terrain.groundHeight(exposure) + other;
      if (!clear(eye, exposure, a, b)) continue;
      for (const [age, weight] of [[1, .2], [4, .65], [LIVE_UTILITY_RULES.smokeDuration - .85, .15]]) {
        cloud.radius = simulationSmokeRadius(LIVE_UTILITY_RULES, age, cloud.expires - start - age);
        total += weight;
        if (liveSmokeOccludes(eye, exposure, a, b, cloud, start + age)) blocked += weight;
      }
    }
  }
  return total ? blocked / total : 0;
}

/** Every watcher→exposure pair with a real sightline is a line this team would have to cross under fire. */
export function liveSmokeDangerLines(runtime: LiveMapRuntime, watchers: readonly LiveSmokeDangerPoint[], exposures: readonly LiveSmokeDangerPoint[]): DangerLine[] {
  const lines: DangerLine[] = [];
  for (const w of watchers) for (const e of exposures) {
    if (!runtime.terrain.levelAllowed(w) || !runtime.terrain.levelAllowed(e)) continue;
    const d = dist(w, e);
    if (d < 5 || d > 50) continue;
    if (!runtime.sightline(w, e, runtime.terrain.groundHeight(w) + EYE, runtime.terrain.groundHeight(e) + EYE)) continue;
    lines.push({from: w, to: e, weight: (w.weight ?? 1) * (e.weight ?? 1)});
  }
  return lines;
}

function floorPoint(runtime: LiveMapRuntime, p: FpsPoint, level: FpsPoint['level']): FpsPoint | undefined {
  for (const candidate of [{x: p.x, z: p.z, level}, {x: p.x, z: p.z}] as FpsPoint[]) {
    if (runtime.terrain.levelAllowed(candidate) && runtime.walkable(candidate)) return candidate;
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
  // Bound the survey to strong, lawful rays. Require overlapping coverage for
  // a new opening sample, then score it alongside the ordinary line samples.
  const survey = [...lines].sort((a, b) => b.weight - a.weight).slice(0, 12);
  for (const line of survey) {
    for (const point of throwOpeningFloors(runtime, line.from, line.to)) {
      if (survey.some(other => other !== line && segmentDistance(other.from, other.to, point) < block)) raw.push(point);
    }
  }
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
  const rank = (a: LiveSmokeCandidate, b: LiveSmokeCandidate) =>
    b.score - a.score || a.target.x - b.target.x || a.target.z - b.target.z;
  candidates.sort(rank);
  // Preserve distinct lanes as well as the densest cluster. The expensive volume
  // pass is bounded and cached per survey, never run for every raw floor sample.
  const selected = new Set(candidates.slice(0, 12));
  const seen = new Set<number>();
  for (const c of candidates) {
    if (selected.size >= 24) break;
    if (c.blocks.some(i => !seen.has(i))) selected.add(c);
    for (const i of c.blocks) seen.add(i);
  }
  const screened: LiveSmokeCandidate[] = [];
  for (const c of selected) {
    const blocks: number[] = [];
    const raw = c.blocks.reduce((sum, i) => sum + lines[i].weight, 0);
    let quality = 0;
    const strongest = [...c.blocks].sort((a, b) => lines[b].weight - lines[a].weight).slice(0, 8);
    const full = {...c.target, radius, expires: LIVE_UTILITY_RULES.smokeDuration, startedAt: 0,
      y: runtime.terrain.groundHeight(c.target) + 1.44};
    for (const i of c.blocks) {
      const line = lines[i];
      // All remaining rays still have to pass the full-cloud test. Restrict
      // the more expensive shoulder and fade sampling to the strongest eight.
      if (!liveSmokeOccludes(line.from, line.to, runtime.terrain.groundHeight(line.from) + EYE,
          runtime.terrain.groundHeight(line.to) + EYE, full, 4)) continue;
      const coverage = strongest.includes(i) ? smokeScreenCoverage(runtime, c.target, line.from, line.to) : .65;
      if (coverage < .56) continue;
      blocks.push(i);
      quality += line.weight * coverage;
    }
    const score = quality + Math.min(0, c.score - raw) + Math.max(0, c.score - raw) * quality / raw;
    if (blocks.length && score > 0) screened.push({target: c.target, score, blocks});
  }
  return screened.sort(rank);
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
  const hand = utilityHandPoint(from, target);
  const solids = runtime.collisionSolidsAt(hand, target, .3);
  const overhead = readThrowOverhead(hand, target, fromFloor, solids);
  const bands = readThrowBands(hand, target, runtime, solids);
  const g = LIVE_UTILITY_RULES.gravity;
  const targetY = toFloor + .12;
  const hd = Math.hypot(target.x - hand.x, target.z - hand.z);
  const styles: readonly LiveThrowStyle[] = d < 13
    ? ['underhand', 'medium', 'standard', 'overhead', 'jump']
    : d <= 26
      ? ['standard', 'overhead', 'walk', 'jump']
      : d <= 36
        ? ['jump', 'walk-jump', 'walk', 'run', 'overhead']
        : ['walk-jump', 'run-jump', 'jump'];
  let bestPenalty: number | undefined;
  for (const style of styles) {
    const phys = LIVE_THROW_PHYSICS[style];
    const isJump = JUMP_STYLE_SET.has(style);
    const y0 = style === 'underhand' ? height - .45 : style === 'medium' ? Math.max(fromFloor + .45, height - .22)
      : isJump ? Math.max(height + .35, fromFloor + 1.9) : height;
    const reach = phys.maxRange + Math.max(0, (y0 - targetY) * 1.6);
    if (hd > reach) continue;
    const [lo, hi] = style === 'underhand' ? [.42, 1.35] : style === 'medium' ? [.55, 1.75] : style === 'overhead' ? [1.8, 3.2] : isJump ? [1.4, 3.15] : [.65, 2.45];
    const tFor = (y: number, s: number) => Math.sqrt(Math.max(0, 2 * (y - y0 - (targetY - y0) * s) / (g * s * (1 - s))));
    const forbidden = bands.map(b => [tFor(b.bottom, b.s), tFor(b.top, b.s)] as const).filter(([a, b]) => b > a);
    for (let t = lo; t <= hi + 1e-6; t += .10) {
      const vy = (targetY - y0 + .5 * g * t * t) / t;
      if (Math.hypot(hd / t, vy) > phys.maxLaunchSpeed) continue;
      if (forbidden.some(([a, b]) => t > a && t < b)) continue;
      const motion = liveGrenadeLaunchMotion('smoke', hand, target, style, height, {x: 0, z: 0}, t, runtime);
      if (!clearThrowOverhead(overhead, height, motion.y, motion.vy, motion.flight, Infinity, g)) continue;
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
    // A cluster of safe nodes may all share one roof. Sample the rest of the
    // ranked pool too, so a clear position beyond that roof can compete.
    const stride = Math.max(1, Math.ceil((shortlisted.length - 48) / 96));
    for (let i = 0; i < shortlisted.length; i += i < 48 ? 1 : stride) {
      const cand = shortlisted[i];
      const arcPenalty = stageSmokeArcPenalty(runtime, cand.p, target);
      if (arcPenalty === undefined) continue;
      const pathFromHome = runtime.pathLength(home, cand.p);
      if (!Number.isFinite(pathFromHome)) continue;
      throwable.push({ ...cand, pathFromHome, arcPenalty });
      if (throwable.length >= 14) break;
    }
    let best: { p: FpsPoint; score: number } | undefined;
    for (const cand of throwable) {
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
  const cacheKey = smokePlanCacheKey(request);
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
