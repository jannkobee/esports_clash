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
import type { LiveJumpablePerch, LiveDestructibleSpec, LiveMapRuntime, LiveSolid, LiveWorldPoint } from './fpsLiveMapTypes.ts';

/** Segment clearance alone permits endpoints beyond the playable bounds.
 * Lateral combat steps must also retain support on the actor's current floor. */
export function clearDuelStep(map: LiveMapRuntime, from: FpsPoint & { jumpY: number }, to: FpsPoint): boolean {
  return map.terrain.levelAllowed(to) && map.walkable(to) && map.movementSegmentClear(from, to)
    && Math.abs(map.supportHeight(to, from.jumpY) - from.jumpY) <= .24;
}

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

/**
 * Metres along `path` an actor running at `speed` covers before any opponent could be at the point it reaches,
 * keeping `margin` seconds to have the gun back out. A lawful bound from the public clock and the walk from the
 * enemy spawn, so it holds whatever the opponents chose; it shrinks to zero once the whole map is reachable.
 */
export function safeKnifeRunway(
  map: LiveMapRuntime,
  from: FpsPoint,
  path: readonly FpsPoint[],
  attacking: boolean,
  liveElapsed: number,
  margin: number,
  speed = 4.65,
): number {
  const slackAt = (point: FpsPoint, metres: number) =>
    earliestEnemyArrivalSeconds(map, point, attacking) - (liveElapsed + metres / speed) - margin;
  if (!(slackAt(from, 0) > 0)) return 0;
  let metres = 0;
  let prev: FpsPoint = from;
  for (const node of path) {
    const leg = Math.hypot(node.x - prev.x, node.z - prev.z);
    // Check the leg every metre (the arrival bound's cell): an opponent's route can cross it between its nodes.
    const steps = Math.max(1, Math.ceil(leg));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const point =
        i === steps ? node : { x: prev.x + (node.x - prev.x) * t, z: prev.z + (node.z - prev.z) * t, level: node.level };
      const step = leg / steps;
      const slack = slackAt(point, metres + step);
      // Stop at the last sampled point the bound still clears: the bound steps between cells, so no interpolation.
      if (!(slack > 0)) return metres;
      metres += step;
    }
    prev = node;
  }
  return metres;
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


/** Choose the approach with the shortest walkable route on the actor's current map. */
export function shortestPerchApproach(
  map: Pick<LiveMapRuntime, 'pathLength'>,
  from: FpsPoint,
  approaches: readonly FpsPoint[],
): { point: FpsPoint; metres: number } | undefined {
  let best: { point: FpsPoint; metres: number } | undefined;
  for (const point of approaches) {
    const metres = map.pathLength(from, point);
    if (Number.isFinite(metres) && (!best || metres < best.metres)) best = { point, metres };
  }
  return best;
}

/** Compare standing eyes at the planned landing, launch and alternative hold on their own floors. */
export function gainsPerchSightline(
  map: LiveMapRuntime,
  perch: LiveJumpablePerch,
  ground: FpsPoint,
  visible: (from: FpsPoint, eye: number) => boolean,
): boolean {
  return visible(perch.top, perch.height + 1.6)
    && !visible(perch.approach, map.terrain.groundHeight(perch.approach) + 1.6)
    && !visible(ground, map.terrain.groundHeight(ground) + 1.6);
}

// Only the walkable geometry is static. Visibility and occupancy are evaluated on each decision.
const entrySamples = new WeakMap<LiveMapRuntime, WeakMap<FpsPoint, readonly FpsPoint[]>>();

/** Survey nearby points connected directly to each generated entry on its own floor. */
export function perchLaneSamples(map: LiveMapRuntime, lanes: readonly FpsPoint[]): FpsPoint[] {
  let byLane = entrySamples.get(map);
  if (!byLane) {
    byLane = new WeakMap();
    entrySamples.set(map, byLane);
  }
  const samples = new Set<FpsPoint>();
  for (const lane of lanes) {
    let nodes = byLane.get(lane);
    if (!nodes) {
      nodes = map.navNodes.filter((node) => node.level === lane.level
        && Math.hypot(node.x - lane.x, node.z - lane.z) <= 8
        && map.movementSegmentClear(lane, node));
      byLane.set(lane, nodes);
    }
    for (const node of nodes) samples.add(node);
  }
  return [...samples];
}

/** Outward normal at an already resolved hit. This does not run another bullet trace. */
export function liveImpactNormal(map: LiveMapRuntime, wall: LiveSolid, at: LiveWorldPoint) {
  for (const shape of map.definition.radialShapesById[wall.id]?.shapes ?? []) {
    const dx = at.x - shape.x, dz = at.z - shape.z, radius = Math.hypot(dx, dz);
    if (radius > shape.radius + .0001 || radius < (shape.innerRadius ?? 0) - .0001 ||
        at.y < shape.minY - .0001 || at.y > shape.maxY + .0001) continue;
    if (Math.abs(at.y - shape.maxY) < .0001) return { x: 0, y: 1, z: 0 };
    if (Math.abs(at.y - shape.minY) < .0001) return { x: 0, y: -1, z: 0 };
    if (radius > 0) {
      const scale = (shape.innerRadius && Math.abs(radius - shape.innerRadius) < .0001 ? -1 : 1) / radius;
      return { x: dx * scale, y: 0, z: dz * scale };
    }
  }
  const gaps = [at.x - wall.minX, wall.maxX - at.x, at.y - (wall.baseY ?? 0), wall.height - at.y,
    at.z - wall.minZ, wall.maxZ - at.z].map(Math.abs);
  const index = gaps.indexOf(Math.min(...gaps));
  const sign = index % 2 === 0 ? -1 : 1;
  return { x: index < 2 ? sign : 0, y: index === 2 || index === 3 ? sign : 0, z: index >= 4 ? sign : 0 };
}

export const SIM_FLIGHT_STEP = 1 / 30;
export const SIM_SHORT_THROW_DELAY = .12;

export function utilityHandPoint(body: FpsPoint, aim: FpsPoint): FpsPoint {
  const yaw = Math.atan2(aim.x - body.x, aim.z - body.z);
  return {
    level: body.level,
    x: body.x + Math.sin(yaw) * .2 + Math.cos(yaw) * .16,
    z: body.z + Math.cos(yaw) * .2 - Math.sin(yaw) * .16,
  };
}

/** A blocker at path fraction s that the arc must pass either below (bottom) or above (top). */
interface Band { s: number; bottom: number; top: number }

/** Fraction range of the segment from→to that passes over an (expanded) solid's footprint. */
function segmentSpan(from: FpsPoint, to: FpsPoint, w: LiveSolid, pad: number): [number, number] | undefined {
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

interface OverheadSpan { start: number; end: number; underside: number; top: number }

export function readThrowOverhead(from: FpsPoint, to: FpsPoint, floor: number, solids: readonly LiveSolid[]): OverheadSpan[] {
  const overhead: OverheadSpan[] = [];
  for (const solid of solids) {
    if (solid.baseY === undefined || solid.baseY <= floor + .55) continue;
    const span = segmentSpan(from, to, solid, .09);
    if (span) overhead.push({start: span[0], end: span[1], underside: solid.baseY - .09, top: solid.height + .09});
  }
  return overhead;
}

export function clearThrowOverhead(overhead: readonly OverheadSpan[], height: number, y: number, vy: number, flight: number, fuse: number, gravity: number): boolean {
  const at = (t: number) => y + vy * t - .5 * gravity * t * t;
  for (const {start, end, underside, top} of overhead) {
    const enter = start * flight;
    if (enter >= fuse) continue;
    // A jump release cannot start on the far side of a ceiling over the standing hand.
    if (start === 0 && height < underside && y >= underside) return false;
    // Flight tests the horizontal sweep and both endpoint heights of a whole step.
    // Include a straddling step even when release falls between tick boundaries.
    const entryHeight = at(Math.max(0, enter - SIM_FLIGHT_STEP));
    if (entryHeight > top) continue; // A throw arriving from above may land on top and bounce.
    const exit = Math.min(end * flight + SIM_FLIGHT_STEP, fuse);
    const apex = at(Math.max(enter, Math.min(exit, vy / gravity)));
    if (apex >= underside) return false;
  }
  return true;
}

/**
 * What a player sees between themselves and the target: each building, wall, awning or roof becomes a
 * band of heights the arc cannot pass through. Only static, visible map geometry is used.
 */
export function readThrowBands(from: FpsPoint, to: FpsPoint, runtime: LiveMapRuntime, solids: readonly LiveSolid[]): Band[] {
  const out: Band[] = [];
  // Decks, bridges and platforms the thrower stands on or the smoke lands on are floors, not cover.
  const fromFloor = runtime.terrain.groundHeight(from);
  const toFloor = runtime.terrain.groundHeight(to);
  const isEndpointFloor = (pt: FpsPoint, fl: number, w: LiveSolid) =>
    w.height <= fl + .35 && pt.x >= w.minX - .45 && pt.x <= w.maxX + .45 && pt.z >= w.minZ - .45 && pt.z <= w.maxZ + .45;
  for (const w of solids) {
    const span = segmentSpan(from, to, w, .18);
    if (!span) continue;
    // Padding only widens real crossings mid-path: a wall the line never touches that merely sits
    // beside the spot (e.g. Fontessa's B flash point 0.2m off a container corner) is not in the way.
    if (span[1] >= .95 && !segmentSpan(from, to, w, 0)) continue;
    const s0 = Math.max(.02, span[0]), s1 = Math.min(.98, span[1]);
    if (s1 <= s0) continue;
    const sMid = (s0 + s1) * .5;
    const slopeFloor = fromFloor + (toFloor - fromFloor) * sMid;
    const localFloor = Math.max(
      Math.min(fromFloor, toFloor),
      slopeFloor,
      runtime.terrain.groundHeight({ x: from.x + (to.x - from.x) * sMid, z: from.z + (to.z - from.z) * sMid }),
    ) + .35;
    if (w.height <= localFloor || isEndpointFloor(from, fromFloor, w) || isEndpointFloor(to, toFloor, w)) continue;
    for (let i = 0; i <= 4; i++) out.push({s: s0 + (s1 - s0) * i / 4, bottom: (w.baseY ?? 0) - .35, top: w.height + .45});
  }
  return out;
}


/** Sample a sightline where it passes between jambs or under an elevated span.
 * A floor on either side of the opening can support a cloud even if the sill cannot. */
export function throwOpeningFloors(map: LiveMapRuntime, from: FpsPoint, to: FpsPoint): FpsPoint[] {
  const dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz);
  if (length < 5) return [];
  const start = map.terrain.groundHeight(from) + 1.6;
  const rise = map.terrain.groundHeight(to) + 1.6 - start;
  const points: FpsPoint[] = [];
  for (const wall of map.collisionSolidsAt(from, to, 1.6)) {
    const span = segmentSpan(from, to, wall, 1.6);
    if (!span) continue;
    const mid = (span[0] + span[1]) / 2;
    const eye = start + mid * rise;
    if (wall.height < eye - .65 || (wall.baseY ?? 0) > eye + 1.6) continue;
    // Only a short crossing signals an opening. Ignore long parallel runs.
    if ((span[1] - span[0]) * length > 6) continue;
    for (const offset of [0, -.95, .95]) {
      const t = mid + offset / length;
      if (t < .04 || t > .7) continue;
      const point = {x: from.x + dx * t, z: from.z + dz * t, level: t < .5 ? from.level : to.level};
      if (points.some(p => Math.hypot(p.x - point.x, p.z - point.z) < .8)) continue;
      if (!map.terrain.levelAllowed(point) || !map.walkable(point)) continue;
      if (Math.abs(map.terrain.groundHeight(point) + 1.35 - (start + rise * t)) > 1.8) continue;
      points.push(point);
      if (points.length === 6) return points;
    }
  }
  return points;
}


/** Find the first firing line within the time budget. Only follow a communicated route
 * beyond a local step out of cover. Never plan a walk to the opponent's position. */
export function firstFlashPeek(map: LiveMapRuntime, from: FpsPoint, threat: FpsPoint, goal: FpsPoint | undefined,
  budget: number, usable: (point: FpsPoint) => boolean) {
  if (!map.terrain.levelAllowed(from) || !map.terrain.levelAllowed(threat)) return;
  if (usable(from)) return {point: from, walk: 0, approaching: false};
  const near = map.findPeek(from, threat);
  const range = (a: FpsPoint, b: FpsPoint) => Math.hypot(a.x - b.x, a.z - b.z);
  if (near && range(from, near) <= budget && map.movementSegmentClear(from, near) && usable(near))
    return {point: near, walk: range(from, near), approaching: false};
  if (!goal) return;
  let prev = from, walked = 0;
  for (const next of map.findPath(from, goal)) {
    const len = range(prev, next);
    const steps = Math.max(1, Math.ceil(len));
    for (let i = 1; i <= steps; i++) {
      const walk = walked + len * i / steps;
      if (walk > budget) return;
      if (i < steps && prev.level !== next.level) continue;
      const point = {x: prev.x + (next.x - prev.x) * i / steps, z: prev.z + (next.z - prev.z) * i / steps, level: next.level};
      if (map.terrain.levelAllowed(point) && map.walkable(point) && usable(point))
        return {point, walk, approaching: true};
    }
    walked += len;
    prev = next;
  }
}


/** Shared bloom, fade and blast envelope for live clouds and utility forecasts. */
export function simulationSmokeRadius(rules: {smokeRadius: number; smokeSpread: number},
  age: number, remaining: number, blastStrength = 0): number {
  return rules.smokeRadius * Math.min(1, Math.max(0, age / rules.smokeSpread))
    * Math.min(1, Math.max(0, remaining / 1.5)) * Math.max(.28, 1 - .56 * blastStrength);
}

/** Walkable same-floor probes, rejecting shortcuts across walls and unsupported drops. */
export function utilitySteps(map: LiveMapRuntime, origin: FpsPoint, radius: number, yaw: number, count: number): FpsPoint[] {
  const out: FpsPoint[] = [];
  if (!map.terrain.levelAllowed(origin)) return out;
  for (let i = 0; i < count; i++) {
    const bearing = yaw + i * Math.PI * 2 / count;
    const point = {x: origin.x + Math.sin(bearing) * radius, z: origin.z + Math.cos(bearing) * radius, level: origin.level};
    if (map.terrain.levelAllowed(point) && map.walkable(point) && map.movementSegmentClear(origin, point))
      out.push(point);
  }
  return out;
}
