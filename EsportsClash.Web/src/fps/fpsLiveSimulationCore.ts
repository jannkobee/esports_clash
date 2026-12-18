/**
 * Authoritative single-owner simulation kernel for the live 3D FPS engine.
 *
 * Every simulation fix or scale-up that touches actor state ownership, destructible
 * geometry, multi-level coordinates, order-independent caches, RNG stream hygiene,
 * retake/stakes clocks, or map-agnostic spatial helpers MUST route through this module.
 *
 * Zero Babylon, React, DOM, or circular runtime imports.
 */
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { LiveDestructibleSpec, LiveMapRuntime, LiveSolid, LiveWorldPoint } from './fpsLiveMapTypes.ts';

/** Seconds to retain post-release throw facing lock after `grenade.releaseAt`. */
export const SIM_THROW_LOCK_POST_RELEASE_SECONDS = 0.14;

/** Mutable per-round state of a map-defined destructible solid (e.g. shutter/panel). */
export interface SimDestructibleEntry {
  spec: LiveDestructibleSpec;
  hp: number;
  broken: boolean;
  brokenAt?: number;
  brokenBy?: string;
}

/** Deterministic RNG stream contract for `FpsLiveSimulation`. */
export interface SimRngStreams {
  world: () => number;
  decision: () => number;
  execution: () => number;
  observation: () => number;
}

/** Return a shallow world point preserving multi-level `level` whenever present. */
export function normalizeWorldPoint(
  point: FpsPoint,
  fallbackLevel?: FpsPoint['level'],
): FpsPoint {
  const level = point.level ?? fallbackLevel;
  return level !== undefined
    ? { x: point.x, z: point.z, level }
    : { x: point.x, z: point.z };
}

/**
 * Length of the current run before the path turns or changes floors. Measure
 * along the first heading so dense, nearly collinear nav nodes count together.
 */
export function routeRunway(from: FpsPoint, path: readonly FpsPoint[], width: number): number {
  let ux = 0;
  let uz = 0;
  let meters = 0;
  for (const point of path) {
    if ((point.level ?? 'street') !== (from.level ?? 'street')) break;
    const dx = point.x - from.x;
    const dz = point.z - from.z;
    if (!meters) {
      const length = Math.hypot(dx, dz);
      if (length < .05) continue;
      ux = dx / length;
      uz = dz / length;
    }
    const along = dx * ux + dz * uz;
    if (along <= meters || Math.abs(dx * uz - dz * ux) > width) break;
    meters = along;
  }
  return meters;
}

/** Set actor yaw and invalidate per-tick visibility cache whenever orientation changes. */
export function setActorYaw(
  actor: { yaw: number },
  yaw: number,
  onVisibilityDirty?: () => void,
): void {
  if (actor.yaw !== yaw) {
    actor.yaw = yaw;
    onVisibilityDirty?.();
  }
}

/**
 * Set actor crouch state while enforcing standing headroom when attempting to stand.
 * Returns the resulting crouch state and triggers `onVisibilityDirty` on transition.
 */
export function setActorCrouch(
  actor: { crouch: boolean; jump?: boolean },
  desired: boolean,
  hasStandingHeadroom: boolean,
  onVisibilityDirty?: () => void,
): boolean {
  const next = !desired && !actor.jump && !hasStandingHeadroom ? true : desired;
  if (actor.crouch !== next) {
    actor.crouch = next;
    onVisibilityDirty?.();
  }
  return actor.crouch;
}

/** Update an actor's objective channel and keep `bomb.defusing` synchronized in the same tick. */
export function setActorChannel(
  actor: { channel: number; attacking: boolean },
  value: number,
  bomb: { defusing?: boolean },
  actors: readonly { attacking: boolean; hp: number; channel: number }[],
): void {
  actor.channel = value;
  if (!actor.attacking || value === 0) {
    bomb.defusing = actors.some((a) => !a.attacking && a.hp > 0 && a.channel > 0);
  }
}

/** Lock throw facing through `releaseAt + SIM_THROW_LOCK_POST_RELEASE_SECONDS`. */
export function setActorThrowLock(
  actor: { throwLock?: { yaw: number; pitch: number; until: number } },
  yaw: number,
  pitch: number,
  releaseAt: number,
): void {
  actor.throwLock = {
    yaw,
    pitch,
    until: releaseAt + SIM_THROW_LOCK_POST_RELEASE_SECONDS,
  };
}

/** Whether non-target look turning should run at full `'combat'` speed instead of `'cruise'`. */
export function isActorUrgentTurn(
  actor: {
    damageAt: number;
    underFireAt?: number;
    tradeSwing?: unknown;
    tradeContext?: { until: number };
    utilityPreparation?: unknown;
    throwLock?: { until: number };
    clearUntil?: number;
    peek?: unknown;
    aimFocus?: { source?: string };
  },
  now: number,
  dodgeBoost: number,
): boolean {
  return (
    dodgeBoost > 1 ||
    now - actor.damageAt < 1.2 ||
    now - (actor.underFireAt ?? -100) < 1.2 ||
    Boolean(actor.tradeSwing) ||
    Boolean(actor.tradeContext && now < actor.tradeContext.until) ||
    Boolean(actor.utilityPreparation) ||
    Boolean(actor.throwLock && now < actor.throwLock.until) ||
    Boolean(actor.clearUntil && now < actor.clearUntil) ||
    Boolean(actor.peek) ||
    actor.aimFocus?.source === 'contact'
  );
}

/**
 * Resolve `p.watchPoint` cleanly: preserve a valid/projectable `scoredWatch` ahead of
 * `complementaryWatch`, then apply lawful `patternWatch` only when permitted.
 */
export function resolveActorWatchPoint(options: {
  scoredWatch?: FpsPoint;
  complementaryWatch: FpsPoint;
  patternWatch?: FpsPoint;
  patternAllowed?: boolean;
  canSee: (point: FpsPoint) => boolean;
  projectVisible: (point: FpsPoint) => FpsPoint | undefined;
  fallbackLevel?: FpsPoint['level'];
}): FpsPoint {
  const {
    scoredWatch,
    complementaryWatch,
    patternWatch,
    patternAllowed = false,
    canSee,
    projectVisible,
    fallbackLevel,
  } = options;

  let chosen: FpsPoint;
  if (scoredWatch) {
    if (canSee(scoredWatch)) {
      chosen = scoredWatch;
    } else {
      chosen = projectVisible(scoredWatch) ?? (canSee(complementaryWatch) ? complementaryWatch : scoredWatch);
    }
  } else if (canSee(complementaryWatch)) {
    chosen = complementaryWatch;
  } else {
    chosen = projectVisible(complementaryWatch) ?? complementaryWatch;
  }

  if (patternAllowed && patternWatch) {
    chosen = patternWatch;
  }
  return normalizeWorldPoint(chosen, fallbackLevel);
}

/** Collect solids for all currently unbroken destructibles. */
export function intactDestructibleSolids(
  destructibles: Iterable<SimDestructibleEntry>,
): LiveSolid[] {
  const solids: LiveSolid[] = [];
  for (const entry of destructibles) {
    if (!entry.broken) {
      solids.push(entry.spec.solid);
    }
  }
  return solids;
}

/** Return the earliest intact destructible solid hit along a 3D world segment, if any. */
export function firstIntactDestructibleHit(
  map: LiveMapRuntime,
  destructibles: Iterable<SimDestructibleEntry>,
  from: LiveWorldPoint,
  to: LiveWorldPoint,
): { id: string; solid: LiveSolid; t: number } | undefined {
  let best: { id: string; solid: LiveSolid; t: number } | undefined;
  for (const entry of destructibles) {
    if (entry.broken) {
      continue;
    }
    const t = map.wallSegmentHit(from, to, entry.spec.solid);
    if (t !== undefined && (!best || t < best.t)) {
      best = { id: entry.spec.id, solid: entry.spec.solid, t };
    }
  }
  return best;
}

/** Fast 2D AABB overlap test so static sight caches bypass caching near intact destructibles. */
export function segmentNearAnyDestructible(
  destructibles: Iterable<SimDestructibleEntry>,
  a: FpsPoint,
  b: FpsPoint,
  pad = 0.2,
): boolean {
  const minX = Math.min(a.x, b.x) - pad;
  const maxX = Math.max(a.x, b.x) + pad;
  const minZ = Math.min(a.z, b.z) - pad;
  const maxZ = Math.max(a.z, b.z) + pad;
  for (const entry of destructibles) {
    if (entry.broken) {
      continue;
    }
    const s = entry.spec.solid;
    if (maxX >= s.minX && minX <= s.maxX && maxZ >= s.minZ && minZ <= s.maxZ) {
      return true;
    }
  }
  return false;
}

/** Eye-height sightline check respecting both static map geometry and intact destructible panels. */
export function querySimulationSightline(
  map: LiveMapRuntime,
  destructibles: Iterable<SimDestructibleEntry>,
  a: FpsPoint,
  b: FpsPoint,
  eyeA?: number,
  eyeB?: number,
): boolean {
  const resolvedA = eyeA ?? (1.6 + map.terrain.groundHeight(a));
  const resolvedB = eyeB ?? (1.6 + map.terrain.groundHeight(b));
  if (!map.sightline(a, b, resolvedA, resolvedB)) {
    return false;
  }
  return !firstIntactDestructibleHit(
    map,
    destructibles,
    { x: a.x, y: resolvedA, z: a.z, level: a.level },
    { x: b.x, y: resolvedB, z: b.z, level: b.level },
  );
}

const SHADOW_RECEIVER_LEVELS = ['upper', 'street', 'canal'] as const;

/** Find the first dry floor under a sample of a player's silhouette. Walls
 * and roofs between the sample and the floor are handled by the light ray. */
export function castPlayerShadow(
  map: LiveMapRuntime,
  destructibles: readonly SimDestructibleEntry[],
  sample: LiveWorldPoint,
): LiveWorldPoint | undefined {
  const sun = map.definition.atmosphere.sunDirection;
  if (sun.y >= -.1) return undefined;
  const dx = sun.x / -sun.y, dz = sun.z / -sun.y;
  const bounds = map.definition.bounds;
  for (let drop = .125; drop <= 4; drop += .125) {
    const at = { x: sample.x + dx * drop, z: sample.z + dz * drop };
    if (at.x < bounds.minX || at.x > bounds.maxX || at.z < bounds.minZ || at.z > bounds.maxZ) return undefined;
    let floor: LiveWorldPoint | undefined;
    for (const level of SHADOW_RECEIVER_LEVELS) {
      const point = { ...at, level };
      if (!map.terrain.levelAllowed(point)) continue;
      const y = map.terrain.groundHeight(point);
      if (y < sample.y && y >= sample.y - drop && (!floor || y > floor.y)) floor = { ...point, y };
    }
    if (!floor) continue;
    // Solve the offset at the measured floor height. Reject a discontinuity
    // if stepping onto a new surface was what caused the ray to cross it.
    const travel = sample.y - floor.y - .025;
    const patch = { x: sample.x + dx * travel, y: floor.y + .025, z: sample.z + dz * travel, level: floor.level };
    if (travel < .15 || map.terrain.riverWater(patch) || !map.terrain.levelAllowed(patch)
      || Math.abs(map.terrain.groundHeight(patch) - floor.y) > .1) return undefined;
    const towardsSun = { x: patch.x - dx * 32, y: patch.y + 32, z: patch.z - dz * 32 };
    return querySimulationSightline(map, destructibles, patch, towardsSun, patch.y, towardsSun.y)
      ? patch
      : undefined;
  }
  return undefined;
}

/** 3D grenade/flash/HE line-of-sight check respecting static map geometry and intact destructibles. */
export function queryGrenadeSightline(
  map: LiveMapRuntime,
  destructibles: Iterable<SimDestructibleEntry>,
  from: LiveWorldPoint,
  to: LiveWorldPoint,
): boolean {
  if (!map.grenadeSightline(from, to)) {
    return false;
  }
  return !firstIntactDestructibleHit(map, destructibles, from, to);
}

/** Symmetrically resolve wall contact axis and exterior face from pre-step position `before`. */
export function resolveGrenadeWallFace(
  before: { x: number; z: number },
  wall: LiveSolid,
  radius = 0.09,
): { axis: 'x' | 'z'; face: number } {
  const xThreshold = radius - 0.001;
  const axis: 'x' | 'z' =
    before.x <= wall.minX - xThreshold || before.x >= wall.maxX + xThreshold ? 'x' : 'z';
  const face = axis === 'x'
    ? (before.x < wall.minX ? wall.minX - radius : wall.maxX + radius)
    : (before.z < wall.minZ ? wall.minZ - radius : wall.maxZ + radius);
  return { axis, face };
}

/**
 * Order-independent walking travel-time cache: measures from the rounded cell's
 * snapped `safePoint` so the cached estimate depends strictly on the cache key.
 */
export function cellAnchoredTravelSeconds(
  map: LiveMapRuntime,
  cache: Map<string, number>,
  from: FpsPoint,
  destination: FpsPoint,
  cacheSuffix: string,
  speed: number,
  limit = 4096,
): number {
  const cx = Math.round(from.x);
  const cz = Math.round(from.z);
  const level = from.level ?? 'street';
  const key = `${cx},${cz},${level}>${cacheSuffix}`;
  const saved = cache.get(key);
  if (saved !== undefined) {
    return saved;
  }
  const anchor = map.safePoint({ x: cx, z: cz, level: from.level });
  const seconds = map.pathLength(anchor, destination) / speed;
  if (cache.size >= limit) {
    cache.clear();
  }
  cache.set(key, seconds);
  return seconds;
}

/** Collision-free cache key for `planLiveSmokes`, including `home` and quantized corridor points. */
export function smokePlanCacheKey(request: {
  attacking: boolean;
  purpose: string;
  area: string;
  home: FpsPoint;
  watchers: readonly (FpsPoint & { weight?: number })[];
  exposures: readonly (FpsPoint & { weight?: number })[];
  corridor?: readonly FpsPoint[];
}): string {
  const q2 = (n: number) => Math.round(n * 2);
  const pt = (p: FpsPoint) => [q2(p.x), q2(p.z), p.level ?? ''];
  return JSON.stringify([
    request.attacking,
    request.purpose,
    request.area,
    pt(request.home),
    request.watchers.map((w) => [...pt(w), w.weight ?? 1]),
    request.exposures.map((e) => [...pt(e), e.weight ?? 1]),
    (request.corridor ?? []).map(pt),
  ]);
}

/** Regulation (MR15 -> 16) and MR6 overtime win target for the given 1-indexed round. */
export function resolveMatchWinTarget(round: number): number {
  return round <= 30 ? 16 : 19 + 3 * Math.floor((round - 31) / 6);
}

/** Canonical high-stakes round detector shared by CT clocks, save EV, and decision scoring. */
export function isHighStakesRound(round: number, opponentScore: number): boolean {
  const target = resolveMatchWinTarget(round);
  const lastOfHalf = round === 15 || round === 30 || (round > 30 && (round - 30) % 3 === 0);
  return round === 1 || round === 16 || lastOfHalf || opponentScore >= target - 1;
}

/**
 * Compute post-plant retake slack without double-counting travel or inventing slack
 * when no defender has a walkable route (`directWalkSeconds` undefined / infinite).
 */
export function resolveRetakeClockSlack(
  perceivedClock: number,
  remainingStickSeconds: number,
  directWalkSeconds?: number,
): number {
  if (directWalkSeconds === undefined || !Number.isFinite(directWalkSeconds)) {
    return 0;
  }
  return perceivedClock - (directWalkSeconds + remainingStickSeconds);
}

/** Map-agnostic Euclidean spawn-half classification (no Z-axis or map-ID assumptions). */
export function evaluateSpawnHalfMetrics(
  map: LiveMapRuntime,
  point: FpsPoint,
  attacking: boolean,
): { onEnemyHalf: boolean; inOwnDeepHalf: boolean; ownSpawnDist: number; enemySpawnDist: number } {
  const { attackers, defenders } = map.definition.spawns;
  const ownSpawn = attacking ? attackers : defenders;
  const enemySpawn = attacking ? defenders : attackers;
  const ownSpawnDist = Math.hypot(point.x - ownSpawn.x, point.z - ownSpawn.z);
  const enemySpawnDist = Math.hypot(point.x - enemySpawn.x, point.z - enemySpawn.z);
  return {
    onEnemyHalf: ownSpawnDist > enemySpawnDist,
    inOwnDeepHalf: ownSpawnDist < enemySpawnDist * 0.55,
    ownSpawnDist,
    enemySpawnDist,
  };
}

/** Dynamic map-derived bomb escape candidates (no hardcoded map coordinates). */
export function generateMapBombEscapeCandidates(
  map: LiveMapRuntime,
  bomb: FpsPoint,
  safeDistance: number,
  tacticalAnchors: readonly FpsPoint[],
): FpsPoint[] {
  const baseEscapes: FpsPoint[] = [
    map.definition.spawns.attackers,
    map.definition.spawns.defenders,
    map.definition.sites.A,
    map.definition.sites.B,
    ...tacticalAnchors,
  ];
  const ringPts: FpsPoint[] = [];
  for (const r of [safeDistance + 1.2, safeDistance + 6.5]) {
    for (let i = 0; i < 12; i++) {
      ringPts.push({
        x: bomb.x + Math.sin((i * Math.PI) / 6) * r,
        z: bomb.z + Math.cos((i * Math.PI) / 6) * r,
        level: bomb.level,
      });
    }
  }
  return [...baseEscapes, ...ringPts];
}

/** The survey and the final focus must use the same height above the watched floor. */
export const SIM_WATCH_HEIGHT = 1.55;

export function watchHeight(map: LiveMapRuntime, point: FpsPoint): number {
  return map.terrain.groundHeight(point) + SIM_WATCH_HEIGHT;
}

/** Compare view directions at the current eye. A small step can change a nearby angle substantially. */
export function sameWatchDirection(from: FpsPoint, eye: number, a: FpsPoint, ay: number, b: FpsPoint, by: number): boolean {
  if ((a.level ?? 'street') !== (b.level ?? 'street')) return false;
  const ax = a.x - from.x, az = a.z - from.z, bx = b.x - from.x, bz = b.z - from.z;
  const da = Math.hypot(ax, az), db = Math.hypot(bx, bz);
  return da > 0 && db > 0 && ax * bx + az * bz >= Math.cos(.065) * da * db
    && Math.abs(Math.atan2(ay - eye, da) - Math.atan2(by - eye, db)) <= .045;
}

/** Look just inside a visible opening if the prepared view would land on the frame.
 * The offset belongs to the lane. Never redraw or cancel the player's motor error. */
export function visibleWatchOffset(
  range: number, placement: number, open: (offset: number) => boolean,
): number {
  if (range <= 1.5 || open(0)) return 0;
  // A fixed lateral probe shrinks to almost zero degrees at long range. Retain
  // an angular search there, bounded to the immediate neighborhood of the view.
  const step = Math.max(.016, Math.atan2(.12 + .1 * placement, range));
  for (let i = 1; i <= (range > 12 ? 3 : 2); i++) {
    if (open(step * i)) return step * i;
    if (open(-step * i)) return -step * i;
  }
  return 0;
}

/** Recognition is personal. Public deaths never drive a bot's input clock directly. */
export type EliminationCue = 'fall' | 'sound' | 'feed' | 'call';

export function recognitionSeconds(
  cue: EliminationCue, reaction: number, awareness: number, composure: number,
  pressure: number, attentionDebt: number,
): number {
  const load = Math.min(1, Math.max(0, attentionDebt + pressure * (1 - composure)));
  const processing = reaction * (1.18 - .52 * awareness + .65 * load);
  switch (cue) {
    case 'sound': return processing * .48;
    case 'fall': return processing * .76;
    case 'call': return processing * .62;
    case 'feed': return processing * (1.7 + load + (1 - awareness));
  }
}

const enemyArrivalCache = new WeakMap<LiveMapRuntime, Map<string, number>>();
const ENEMY_ARRIVAL_CACHE_LIMIT = 4096;

/**
 * Earliest seconds after round live any opponent could physically reach `point` from their spawn at `enemySpeed`.
 * Cached per rounded cell (`safePoint`-anchored) so cache results are order-independent across callers.
 */
export function earliestEnemyArrivalSeconds(
  map: LiveMapRuntime,
  point: FpsPoint,
  attacking: boolean,
  enemySpeed = 4.65,
): number {
  let cache = enemyArrivalCache.get(map);
  if (!cache) {
    cache = new Map<string, number>();
    enemyArrivalCache.set(map, cache);
  }
  const cx = Math.round(point.x);
  const cz = Math.round(point.z);
  const level = point.level ?? 'street';
  const side = attacking ? 'T' : 'CT';
  const key = `${cx},${cz},${level}:${side}:${enemySpeed.toFixed(2)}`;
  const cached = cache.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const anchor = map.safePoint({ x: cx, z: cz, level: point.level });
  const enemySpawn = attacking ? map.definition.spawns.defenders : map.definition.spawns.attackers;
  const dist = map.pathLength(enemySpawn, anchor);
  const seconds = Number.isFinite(dist) ? dist / Math.max(0.1, enemySpeed) : Infinity;
  if (cache.size >= ENEMY_ARRIVAL_CACHE_LIMIT) {
    cache.clear();
  }
  cache.set(key, seconds);
  return seconds;
}

/** Early-round arrival race metrics from static geometry and live round elapsed time. */
export interface EarlyRaceAdvantage {
  enemyEarliestAtActor: number;
  enemyEarliestAtGoal: number;
  ownEtaToGoal: number;
  arrivalLead: number;
  safeSprintMargin: number;
  safeKnifeMargin: number;
}

/**
 * Compute physical arrival-race margins between an actor at `from` heading to `goal` and the earliest
 * opponent from enemy spawn. Pure static geometry + elapsed clock (zero opponent actor reads).
 */
export function computeEarlyRaceAdvantage(
  map: LiveMapRuntime,
  from: FpsPoint,
  goal: FpsPoint,
  attacking: boolean,
  liveElapsed: number,
  drawSeconds: number,
  runSpeed = 4.1,
  knifeSpeed = 4.65,
): EarlyRaceAdvantage {
  const enemyEarliestAtActor = earliestEnemyArrivalSeconds(map, from, attacking, knifeSpeed);
  const enemyEarliestAtGoal = earliestEnemyArrivalSeconds(map, goal, attacking, knifeSpeed);
  const rawDist = map.pathLength(from, goal);
  const pathDist = Number.isFinite(rawDist) ? rawDist : Math.hypot(goal.x - from.x, goal.z - from.z);
  const ownEtaToGoal = pathDist / Math.max(0.1, runSpeed);
  const arrivalLead = enemyEarliestAtGoal - (liveElapsed + ownEtaToGoal);
  const safeSprintMargin = enemyEarliestAtActor - liveElapsed;
  const safeKnifeMargin = Math.min(enemyEarliestAtActor, enemyEarliestAtGoal) - (liveElapsed + drawSeconds + 0.55);
  return {
    enemyEarliestAtActor,
    enemyEarliestAtGoal,
    ownEtaToGoal,
    arrivalLead,
    safeSprintMargin,
    safeKnifeMargin,
  };
}

