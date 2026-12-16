import { watchHeight } from './fpsLiveSimulationCore.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { LiveMapRuntime } from './fpsLiveMapTypes.ts';
import { liveBodyVisionPoints } from './fpsLiveBallistics.ts';

/**
 * How dangerous a standing spot is, read from the map alone: from how many separate directions the opponents'
 * side can see it, how much of the body each direction sees, and whether a short step breaks those lines.
 *
 * Threat directions are not authored. They are nav-graph nodes the opponents reach before this spot (walking
 * distance from their spawn), grouped by bearing. A spot seen whole from three directions is open ground; one seen
 * only head-high from a single lane is a held angle. The result is static geometry, cached per 0.25 m cell.
 */
export interface LivePositionDanger {
  /** Directions (bearing sectors) that can see any part of the body. */
  angles: number;
  /** Body share each seeing direction sees (0..1), summed over directions. */
  exposure: number;
  /** Body share seen from inside the best ±40° watch cone: the angle a holder would be watching. */
  watched: number;
  /** A short step breaks sight from the watched threat cone. */
  coverStep: boolean;
  /** Walkable landing of the step into cover, when one is available. */
  coverPoint?: FpsPoint;
  /** Where the watched cone looks: the threat source that sees most of the body inside it. */
  watch?: FpsPoint;
  /** 0 for a spot no threat direction sees, about .3 for one lane held, about 1 more per whole body seen from outside the watched cone. */
  danger: number;
}

const SECTORS = 12;
const NEAR = 4, FAR = 32;
const TESTS_PER_SECTOR = 2;
const DANGER_CELL = .25;
const COVER_RETREATS = [.95, 1.45] as const;
const HOLD_OFFSETS = [.85, 1.15, 1.45] as const;
const SITE_HOLD_OFFSETS = [.25, .5, .75] as const;
const COVER_DIRECTIONS = 16;
const HOLD_DIRECTIONS = 8;
const THREAT_EYE = 1.6;
const WATCH_CONE = 40 * Math.PI / 180;

interface DistanceField { from: FpsPoint; distance: Float64Array }
const fields = new WeakMap<LiveMapRuntime, Map<string, DistanceField>>();
const caches = new WeakMap<LiveMapRuntime, Map<string, LivePositionDanger>>();

const planar = (a: FpsPoint, b: FpsPoint) => Math.hypot(a.x - b.x, a.z - b.z);
// A small change can cross a nearest-node boundary. The origin is part of all three cache keys.
const originKey = (point: FpsPoint) => `${point.x},${point.z},${point.level ?? 'street'}`;

function nearestNode(map: LiveMapRuntime, point: FpsPoint): number {
  let best = -1, bestD = Infinity;
  const level = point.level ?? 'street';
  for (let i = 0; i < map.navNodes.length; i++) {
    const n = map.navNodes[i];
    if ((n.level ?? 'street') !== level) continue;
    const d = (n.x - point.x) ** 2 + (n.z - point.z) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function nearbyCoverGap(map: LiveMapRuntime, point: FpsPoint, radius = 1.55): number {
  const floor = map.terrain.groundHeight(point);
  return map.movementSolidsAt(point, point, radius).reduce((best, wall) => {
    if ((wall.baseY ?? 0) > floor + .12 || wall.height < floor + .68) return best;
    const dx = Math.max(wall.minX - point.x, 0, point.x - wall.maxX);
    const dz = Math.max(wall.minZ - point.z, 0, point.z - wall.maxZ);
    return Math.min(best, Math.hypot(dx, dz));
  }, Infinity);
}

/** Walking distance over the nav graph from one point (a spawn) to every node, once per map and origin. */
function distanceField(map: LiveMapRuntime, from: FpsPoint): DistanceField {
  const key = originKey(from);
  let byOrigin = fields.get(map);
  if (!byOrigin) fields.set(map, byOrigin = new Map());
  const cached = byOrigin.get(key);
  if (cached) return cached;
  const nodes = map.navNodes, distance = new Float64Array(nodes.length).fill(Infinity);
  const start = nearestNode(map, from);
  if (start >= 0) {
    distance[start] = 0;
    // A binary heap keeps this one-off pass cheap on a ~1,200-node graph.
    const heap: number[] = [start];
    const push = (i: number) => {
      heap.push(i);
      for (let c = heap.length - 1; c > 0;) {
        const parent = (c - 1) >> 1;
        if (distance[heap[parent]] <= distance[heap[c]]) break;
        [heap[parent], heap[c]] = [heap[c], heap[parent]]; c = parent;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let c = 0; ;) {
          const l = c * 2 + 1, r = l + 1;
          let m = c;
          if (l < heap.length && distance[heap[l]] < distance[heap[m]]) m = l;
          if (r < heap.length && distance[heap[r]] < distance[heap[m]]) m = r;
          if (m === c) break;
          [heap[m], heap[c]] = [heap[c], heap[m]]; c = m;
        }
      }
      return top;
    };
    const done = new Uint8Array(nodes.length);
    while (heap.length) {
      const i = pop();
      if (done[i]) continue;
      done[i] = 1;
      for (const j of map.neighbors[i]) {
        const d = distance[i] + planar(nodes[i], nodes[j]);
        if (d < distance[j]) { distance[j] = d; push(j); }
      }
    }
  }
  const field = { from, distance };
  byOrigin.set(key, field);
  return field;
}

function bodyShareSeen(map: LiveMapRuntime, threat: FpsPoint, eyeY: number, spot: FpsPoint, crouch: boolean, standY?: number): number {
  const floor = standY ?? map.terrain.groundHeight(spot);
  const points = liveBodyVisionPoints({ x: spot.x, z: spot.z, crouch, jumpY: floor, yaw: Math.atan2(threat.x - spot.x, threat.z - spot.z) });
  const head = points[0];
  const blocker = map.sightBlocker(threat, { x: head.x, z: head.z, level: spot.level }, eyeY, head.y);
  const eye = { x: threat.x, y: eyeY, z: threat.z };
  let seen = blocker ? 0 : 1;
  for (let i = 1; i < points.length; i++) {
    const point = points[i];
    if (blocker && map.wallSegmentHit(eye, point, blocker) !== undefined) continue;
    if (map.sightline(threat, { x: point.x, z: point.z, level: spot.level }, eyeY, point.y)) seen++;
  }
  return seen / points.length;
}

/**
 * Danger of standing at `point` against opponents coming from `threatOrigin` (their spawn). `crouch` scores a
 * crouched holder. `standY` scores a body standing at that height on the point itself (a crate top, a perch), with no
 * snap to the nearest walkable floor (P8.1). Pure and deterministic; cached per map, origin, cell and stand height.
 */
export function livePositionDanger(map: LiveMapRuntime, point: FpsPoint, threatOrigin: FpsPoint, crouch = false, standY?: number): LivePositionDanger {
  const cx = Math.round(point.x / DANGER_CELL), cz = Math.round(point.z / DANGER_CELL), level = point.level ?? 'street';
  const key = `${originKey(threatOrigin)}|${cx},${cz},${level}|${crouch ? 1 : 0}|${standY === undefined ? '' : standY.toFixed(2)}`;
  let cache = caches.get(map);
  if (!cache) caches.set(map, cache = new Map());
  const hit = cache.get(key);
  if (hit) return hit;
  // Computed from the cell alone, never from the caller's exact point: the result is cached for the whole cell, so a
  // point-dependent value would make every later answer depend on which caller asked first.
  const centre: FpsPoint = { x: cx * DANGER_CELL, z: cz * DANGER_CELL, level };
  const spot: FpsPoint = standY !== undefined || map.walkable(centre) ? centre : map.safePoint(centre);
  const field = distanceField(map, threatOrigin);
  const here = nearestNode(map, spot);
  const ownDistance = here >= 0 ? field.distance[here] : Infinity;
  // Candidate sources per bearing sector, nearest first: places the opponents pass before reaching this spot.
  const nearSq = NEAR * NEAR, farSq = FAR * FAR, maxDist = ownDistance - 2;
  const sectors: { i: number; d2: number }[][] = Array.from({ length: SECTORS }, () => []);
  const nodes = map.navNodes, fd = field.distance;
  for (let i = 0; i < nodes.length; i++) {
    if (!(fd[i] < maxDist)) continue;
    const n = nodes[i], dx = n.x - spot.x, dz = n.z - spot.z, d2 = dx * dx + dz * dz;
    if (d2 < nearSq || d2 > farSq) continue;
    const bearing = Math.atan2(dx, dz);
    const sector = Math.min(SECTORS - 1, Math.floor(((bearing + Math.PI) / (2 * Math.PI)) * SECTORS));
    sectors[sector].push({ i, d2 });
  }
  let angles = 0, exposure = 0;
  const seeing: FpsPoint[] = [], seen: { bearing: number; share: number }[] = [];
  for (const list of sectors) {
    if (!list.length) continue;
    list.sort((a, b) => a.d2 - b.d2);
    // Sample across the sector's depth: the nearest node and one further out.
    const picks = list.length <= TESTS_PER_SECTOR ? list : [list[0], list[Math.floor(list.length / 2)]];
    let best = 0, bestNode: FpsPoint | undefined;
    for (const item of picks) {
      const n = nodes[item.i];
      const share = bodyShareSeen(map, n, map.terrain.groundHeight(n) + THREAT_EYE, spot, crouch, standY);
      // Equal shares go to the farther source: the watch looks down the lane, not at the nearest tile.
      if (share > 0 && share >= best) { best = share; bestNode = n; }
    }
    if (best > 0 && bestNode) {
      angles++; exposure += best; seeing.push(bestNode);
      seen.push({ bearing: Math.atan2(bestNode.x - spot.x, bestNode.z - spot.z), share: best });
    }
  }
  // The angle a holder watches: the ±40° cone that sees most of what can see this spot. What lies outside it
  // cannot be watched at the same time.
  let watched = 0, watch: FpsPoint | undefined;
  for (let c = 0; c < seen.length; c++) {
    const centre = seen[c];
    const inCone = seen.reduce((sum, s) => sum + (Math.abs(Math.atan2(Math.sin(s.bearing - centre.bearing), Math.cos(s.bearing - centre.bearing))) <= WATCH_CONE ? s.share : 0), 0);
    if (inCone > watched + 1e-9) { watched = inCone; watch = seeing[c]; }
  }
  const watchBearing = watch ? Math.atan2(watch.x - spot.x, watch.z - spot.z) : 0;
  const watchedThreats = seeing.filter((_, i) =>
    Math.abs(Math.atan2(Math.sin(seen[i].bearing - watchBearing), Math.cos(seen[i].bearing - watchBearing))) <= WATCH_CONE);
  let coverStep = !seeing.length;
  if (watchedThreats.length) {
    const eyeHeight = crouch ? 1.08 : 1.6;
    for (const retreat of COVER_RETREATS) for (let k = 0; k < COVER_DIRECTIONS && !coverStep; k++) {
      const a = k * Math.PI * 2 / COVER_DIRECTIONS;
      const step = { x: spot.x + Math.sin(a) * retreat, z: spot.z + Math.cos(a) * retreat, level: spot.level };
      if (!map.walkable(step) || !map.movementSegmentClear(spot, step)) continue;
      const stepEyeY = map.terrain.groundHeight(step) + eyeHeight;
      coverStep = watchedThreats.every(n => !map.sightline(n, step, map.terrain.groundHeight(n) + THREAT_EYE, stepEyeY));
    }
  }
  // Exposure outside the watched cone is what kills: it weighs most. Being seen inside it is the cost of holding
  // an angle at all, and a step to cover softens both.
  const raw = .25 * Math.min(1.5, watched) + .9 * Math.max(0, exposure - watched);
  const result: LivePositionDanger = { angles, exposure, watched, coverStep, danger: raw * (coverStep ? .65 : 1), ...(watch ? { watch: { ...watch } } : {}) };
  if (cache.size > 20000) cache.clear();
  cache.set(key, result);
  return result;
}

/** Per-sector exposure of a 0.25 m cell, independent of who is coming: the most of a body each bearing sector's
 *  approach nodes (4–32 m) can see. Geometry only; threat weights are applied per call (P4). */
interface SectorExposure { spot: FpsPoint; share: number[]; node: (FpsPoint | undefined)[]; cover: Map<number, FpsPoint | null> }
const sectorCaches = new WeakMap<LiveMapRuntime, Map<string, SectorExposure>>();
const sectorOf = (dx: number, dz: number) => Math.min(SECTORS - 1, Math.floor(((Math.atan2(dx, dz) + Math.PI) / (2 * Math.PI)) * SECTORS));

function sectorExposure(map: LiveMapRuntime, point: FpsPoint, crouch: boolean, standY?: number): SectorExposure {
  const cx = Math.round(point.x / DANGER_CELL), cz = Math.round(point.z / DANGER_CELL), level = point.level ?? 'street';
  const key = `${cx},${cz},${level}|${crouch ? 1 : 0}|${standY === undefined ? '' : standY.toFixed(2)}`;
  let cache = sectorCaches.get(map);
  if (!cache) sectorCaches.set(map, cache = new Map());
  const hit = cache.get(key);
  if (hit) return hit;
  const centre: FpsPoint = { x: cx * DANGER_CELL, z: cz * DANGER_CELL, level };
  const spot: FpsPoint = standY !== undefined || map.walkable(centre) ? centre : map.safePoint(centre);
  const nearSq = NEAR * NEAR, farSq = FAR * FAR, nodes = map.navNodes;
  const lists: { i: number; d2: number }[][] = Array.from({ length: SECTORS }, () => []);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i], dx = n.x - spot.x, dz = n.z - spot.z, d2 = dx * dx + dz * dz;
    if (d2 < nearSq || d2 > farSq) continue;
    lists[sectorOf(dx, dz)].push({ i, d2 });
  }
  const share: number[] = [], node: (FpsPoint | undefined)[] = [];
  for (const list of lists) {
    list.sort((a, b) => a.d2 - b.d2);
    const picks = list.length <= TESTS_PER_SECTOR ? list : [list[0], list[Math.floor(list.length / 2)]];
    let best = 0, bestNode: FpsPoint | undefined;
    for (const item of picks) {
      const n = nodes[item.i];
      const seen = bodyShareSeen(map, n, map.terrain.groundHeight(n) + THREAT_EYE, spot, crouch, standY);
      if (seen > 0 && seen >= best) { best = seen; bestNode = n; }
    }
    share.push(best); node.push(bestNode);
  }
  const result: SectorExposure = { spot, share, node, cover: new Map() };
  if (cache.size > 20000) cache.clear();
  cache.set(key, result);
  return result;
}

function stepIntoCover(map: LiveMapRuntime, point: FpsPoint, threats: readonly FpsPoint[], eyeHeight: number): FpsPoint | undefined {
  for (const retreat of COVER_RETREATS) for (let k = 0; k < COVER_DIRECTIONS; k++) {
    const a = k * Math.PI * 2 / COVER_DIRECTIONS;
    const step = { x: point.x + Math.sin(a) * retreat, z: point.z + Math.cos(a) * retreat, level: point.level };
    if (!map.walkable(step) || !map.movementSegmentClear(point, step)) continue;
    const stepEyeY = map.terrain.groundHeight(step) + eyeHeight;
    if (threats.every(threat => !map.sightline(threat, step, map.terrain.groundHeight(threat) + THREAT_EYE, stepEyeY))) return step;
  }
  return undefined;
}

/** Threat weight per bearing sector around `spot`, from the team's lawful forecast pockets (likelihood), with a
 *  background prior on every sector so enemies nobody accounted for stay a threat. Normalised to a strongest sector of 1. */
export function liveThreatWeights(pockets: readonly { point: FpsPoint; likelihood: number }[], spot: FpsPoint, prior = .25): number[] {
  const w = new Array<number>(SECTORS).fill(prior);
  for (const pocket of pockets) {
    if (planar(pocket.point, spot) < .5) continue;
    w[sectorOf(pocket.point.x - spot.x, pocket.point.z - spot.z)] += Math.max(0, pocket.likelihood);
  }
  const top = Math.max(...w);
  return top > 0 ? w.map(v => v / top) : w;
}

/** Danger of standing at `point` against threats weighted per bearing sector: `Σ wᵢ · exposureᵢ`, reduced as in
 *  `livePositionDanger` (watched ±40° cone, exposure outside it, a step to cover). Weights come from `liveThreatWeights`. */
export function livePositionDangerWeighted(map: LiveMapRuntime, point: FpsPoint, weights: readonly number[], crouch = false, standY?: number): LivePositionDanger {
  const sec = sectorExposure(map, point, crouch, standY), spot = sec.spot;
  const seen: { k: number; bearing: number; value: number }[] = [];
  let angles = 0, exposure = 0;
  for (let k = 0; k < SECTORS; k++) {
    const n = sec.node[k], value = sec.share[k] * (weights[k] ?? 0);
    if (!n || value <= 0) continue;
    angles++; exposure += value;
    seen.push({ k, bearing: Math.atan2(n.x - spot.x, n.z - spot.z), value });
  }
  const within = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) <= WATCH_CONE;
  let watched = 0, centre: typeof seen[number] | undefined;
  for (const c of seen) {
    const inCone = seen.reduce((sum, s) => sum + (within(s.bearing, c.bearing) ? s.value : 0), 0);
    if (inCone > watched + 1e-9) { watched = inCone; centre = c; }
  }
  let coverPoint: FpsPoint | undefined;
  if (centre) {
    const bearing = centre.bearing;
    const watchedSectors = seen.filter(s => within(s.bearing, bearing));
    // Zero-weight sectors are absent from the watch cone. Include its whole membership in the cache key.
    const key = watchedSectors.reduce((mask, sector) => mask | (1 << sector.k), 0);
    const cached = sec.cover.get(key);
    if (cached !== undefined) coverPoint = cached ?? undefined;
    else {
      coverPoint = stepIntoCover(map, spot, watchedSectors.map(s => sec.node[s.k]!), crouch ? 1.08 : 1.6);
      sec.cover.set(key, coverPoint ?? null);
    }
  }
  const coverStep = !seen.length || coverPoint !== undefined;
  const raw = .25 * Math.min(1.5, watched) + .9 * Math.max(0, exposure - watched);
  const watch = centre ? sec.node[centre.k] : undefined;
  return { angles, exposure, watched, coverStep, danger: raw * (coverStep ? .65 : 1),
    ...(watch ? { watch: { ...watch } } : {}), ...(coverPoint ? { coverPoint: { ...coverPoint } } : {}) };
}

/** A generated site hold: a nav node that watches an approach and the plant area while few other directions can see it. */
export interface LiveSiteHold { point: FpsPoint; watch: FpsPoint; danger: number; watched: number; plantShare: number }

const SURVEY_RADIUS = 18;
const HOLDS_PER_SITE = 5;
const HOLD_SPACING = 4;
/** Nav nodes this close to a site's centre are where the device can go down: the area a site hold has to guard. */
const PLANT_AREA_RADIUS = 7;
/** A hold guards the plant area from beside it: on the device's spot every entry, and every grenade, meets the holder. */
const MIN_HOLD_SETBACK = 5;
interface Survey { queue: number[]; next: number; share: Map<number, number>; holds?: Record<'A' | 'B', LiveSiteHold[]> }
const plantAreas = new WeakMap<LiveMapRuntime, Record<'A' | 'B', FpsPoint[]>>();

/** The share of a site's plant area seen from a standing eye at `point`. */
function plantShare(map: LiveMapRuntime, point: FpsPoint, site: 'A' | 'B'): number {
  let areas = plantAreas.get(map);
  if (!areas) {
    const sites = map.definition.sites, near = (k: 'A' | 'B') => map.navNodes.filter(n => planar(n, sites[k]) <= PLANT_AREA_RADIUS && (n.level ?? 'street') === (sites[k].level ?? 'street'));
    plantAreas.set(map, areas = { A: near('A'), B: near('B') });
  }
  const area = areas[site];
  return area.length ? area.filter(n => map.sightline(point, n)).length / area.length : 0;
}
const surveys = new WeakMap<LiveMapRuntime, Map<string, Survey>>();

function survey(map: LiveMapRuntime, origin: FpsPoint): Survey {
  const key = originKey(origin);
  let byOrigin = surveys.get(map);
  if (!byOrigin) surveys.set(map, byOrigin = new Map());
  let entry = byOrigin.get(key);
  if (!entry) {
    const sites = map.definition.sites;
    const queue = map.navNodes.flatMap((n, i) => (['A', 'B'] as const).some(k => planar(n, sites[k]) <= SURVEY_RADIUS && map.definition.tactical.intelClassify(n) === k) ? [i] : []);
    byOrigin.set(key, entry = { queue, next: 0, share: new Map() });
  }
  return entry;
}

/**
 * Advance the site survey by at most `nodes` nav nodes (a fixed count, so every machine reaches the same state at
 * the same step). Returns true once every site node is scored. Run during freeze time; anything still missing is
 * finished on demand by `liveSiteHolds`, with identical results.
 */
export function prepareLiveSiteHolds(map: LiveMapRuntime, origin: FpsPoint, nodes: number): boolean {
  const entry = survey(map, origin);
  const end = Math.min(entry.queue.length, entry.next + Math.max(0, nodes));
  for (; entry.next < end; entry.next++) {
    const index = entry.queue[entry.next], node = map.navNodes[index], site = map.definition.tactical.intelClassify(node);
    livePositionDanger(map, node, origin);
    if (site === 'A' || site === 'B') entry.share.set(index, plantShare(map, node, site));
  }
  return entry.next >= entry.queue.length;
}

const sectorSurveys = new WeakMap<LiveMapRuntime, number>();
/**
 * Advance the standing sector-exposure survey of the site nodes by at most `nodes` (a fixed count per step, so every
 * machine reaches the same state at the same step). Returns true when done. Sector exposure is geometry only, keyed
 * and measured by cell, so a prewarmed entry equals the on-demand one: this moves the first CT decision's cost into
 * freeze time without changing any choice (P4 budget).
 */
export function prepareLiveSectorExposure(map: LiveMapRuntime, origin: FpsPoint, nodes: number): boolean {
  const queue = survey(map, origin).queue;
  let next = sectorSurveys.get(map) ?? 0;
  const end = Math.min(queue.length, next + Math.max(0, nodes));
  for (; next < end; next++) sectorExposure(map, map.navNodes[queue[next]], false);
  sectorSurveys.set(map, next);
  return next >= queue.length;
}
/** Entries in the map's sector-exposure cache: a budget count for probes (P4). */
export function liveSectorCacheSize(map: LiveMapRuntime): number { return sectorCaches.get(map)?.size ?? 0; }

/**
 * The best generated holds on a site against opponents from `origin`: nav nodes on the site that watch an approach
 * (part of the body is seen inside one cone, so there is something to hold) from at least 5 m off the site's centre,
 * valued by how much of the approach and of the plant area they see against their exposure elsewhere, spread
 * at least 4 m apart. Chosen from
 * the map's geometry, not from an authored list. Without the plant area the safest spots were the ones that could not
 * see the site at all (a back wall, a corner behind the fountain), and CTs holding them lost the site.
 */
export function liveSiteHolds(map: LiveMapRuntime, site: 'A' | 'B', origin: FpsPoint): readonly LiveSiteHold[] {
  const entry = survey(map, origin);
  if (!entry.holds) {
    prepareLiveSiteHolds(map, origin, Infinity);
    const sites = map.definition.sites, holds = { A: [] as LiveSiteHold[], B: [] as LiveSiteHold[] };
    for (const key of ['A', 'B'] as const) {
      const coarse = entry.queue.map(i => ({ n: map.navNodes[i], share: entry.share.get(i) ?? 0 }))
        .filter(({ n }) => planar(n, sites[key]) <= SURVEY_RADIUS && map.definition.tactical.intelClassify(n) === key && planar(n, sites[key]) >= MIN_HOLD_SETBACK)
        .map(({ n, share }) => ({ n, share, d: livePositionDanger(map, n, origin) }))
        .filter(({ d }) => d.watched >= .5 && d.watch)
        .map(({ n, d, share }) => ({ n, d, share, value: .6 * Math.min(1.5, d.watched) + 1.2 * share - d.danger }))
        .sort((a, b) => b.value - a.value || a.n.x - b.n.x || a.n.z - b.n.z)
        .slice(0, 32);
      const ranked = coarse.flatMap(({ n, d: baseDanger }) => {
        const points: FpsPoint[] = [{ x: n.x, z: n.z, level: n.level }];
        for (const radius of SITE_HOLD_OFFSETS) for (let i = 0; i < HOLD_DIRECTIONS; i++) {
          const angle = i * Math.PI * 2 / HOLD_DIRECTIONS;
          points.push({ x: n.x + Math.sin(angle) * radius, z: n.z + Math.cos(angle) * radius, level: n.level });
        }
        let best: LiveSiteHold & { value: number; selectionValue: number } | undefined;
        for (const point of points) {
          if (!map.walkable(point) || !map.movementSegmentClear(n, point)
            || planar(point, sites[key]) < MIN_HOLD_SETBACK || map.definition.tactical.intelClassify(point) !== key) continue;
          const danger = livePositionDanger(map, point, origin);
          if (danger.watched < .5 || !danger.watch) continue;
          const eye = map.terrain.groundHeight(point) + 1.6;
          const watchEye = watchHeight(map, danger.watch);
          if (!map.sightline(point, danger.watch, eye, watchEye)) continue;
          const share = plantShare(map, point, key);
          if (share < .25) continue;
          const value = .6 * Math.min(1.5, danger.watched) + 1.2 * share - danger.danger;
          const setback = planar(point, sites[key]), baseSetback = planar(n, sites[key]);
          const selectionValue = value + .05 * clamp01(1 - nearbyCoverGap(map, point) / 1.55)
            + .35 * clamp01((setback - MIN_HOLD_SETBACK) / 2)
            - .45 * Math.max(0, baseSetback - setback);
          if (!best || selectionValue > best.selectionValue) best = {
            point, watch: danger.watch, danger: danger.danger, watched: danger.watched, plantShare: share,
            value, selectionValue,
          };
        }
        if (!best || best.danger > baseDanger.danger + .15) return [];
        return [best];
      }).sort((a, b) => b.value - a.value || a.point.x - b.point.x || a.point.z - b.point.z);
      for (const row of ranked) {
        if (holds[key].length >= HOLDS_PER_SITE) break;
        if (holds[key].some(h => (h.point.level ?? 'street') === (row.point.level ?? 'street') && planar(h.point, row.point) < HOLD_SPACING)) continue;
        holds[key].push({ point: row.point, watch: row.watch, danger: row.danger, watched: row.watched, plantShare: row.plantShare });
      }
    }
    entry.holds = holds;
  }
  return entry.holds[site];
}

/** A standing spot anywhere on the map with a lane to watch and a step into cover. */
export interface LiveMapSpot {
  point: FpsPoint;
  watch: FpsPoint;
  escape: FpsPoint;
  watches: readonly FpsPoint[];
  /** How evenly both sides can reach it, from walking distance: 0 in a spawn, 1 where they arrive together. */
  contested: number;
}
/** A standable lane/corridor/terrace spot with visible lanes to watch when no 1-step corner escape exists in its cell. */
export interface LiveMapLaneSpot {
  point: FpsPoint;
  watch: FpsPoint;
  watches: readonly FpsPoint[];
  contested: number;
}
interface SpotSurvey {
  next: number;
  neighborhoods: Map<string, LiveMapSpot & { value: number }>;
  laneNeighborhoods: Map<string, LiveMapLaneSpot & { value: number }>;
  spots?: LiveMapSpot[];
  laneSpots?: LiveMapLaneSpot[];
}
const SPOT_SPACING = 6;
const SPOT_WEIGHTS = new Array<number>(SECTORS).fill(1);
const spotSurveys = new WeakMap<LiveMapRuntime, SpotSurvey>();

/**
 * Advance the whole-map survey by at most `nodes` nav nodes (a fixed count, so every machine matches). Geometry only:
 * every direction weighs the same, because who is likely to be where is priced per player when a spot is considered.
 */
export function prepareLiveMapSpots(map: LiveMapRuntime, nodes: number): boolean {
  let entry = spotSurveys.get(map);
  if (!entry) spotSurveys.set(map, entry = { next: 0, neighborhoods: new Map(), laneNeighborhoods: new Map() });
  if (entry.spots) return true;
  if (nodes <= 0) return false;
  const { attackers, defenders } = map.definition.spawns;
  const fromAttack = distanceField(map, attackers).distance, fromDefence = distanceField(map, defenders).distance;
  const end = Math.min(map.navNodes.length, entry.next + nodes);
  const eye = (p: FpsPoint) => map.terrain.groundHeight(p) + THREAT_EYE;
  for (; entry.next < end; entry.next++) {
    const point = map.navNodes[entry.next], a = fromAttack[entry.next], d = fromDefence[entry.next];
    const exposure = sectorExposure(map, point, false);
    if (!Number.isFinite(a) || !Number.isFinite(d) || !map.walkable(point)) continue;
    const gap = nearbyCoverGap(map, point, 1.9);
    const danger = livePositionDangerWeighted(map, point, SPOT_WEIGHTS);
    const fromEye = eye(point);
    const lanes = [...new Set([danger.watch, ...exposure.node])].filter((watch): watch is FpsPoint =>
      !!watch && planar(point, watch) >= NEAR && map.sightline(point, watch, fromEye, watchHeight(map, watch)));
    if (!lanes.length) continue;
    const contested = 1 - Math.abs(a - d) / Math.max(1, a + d);
    const cell = `${Math.floor(point.x / SPOT_SPACING)},${Math.floor(point.z / SPOT_SPACING)},${point.level ?? 'street'}`;
    if (gap <= 1.9) {
      let chosenWatch: FpsPoint | undefined;
      let escape: FpsPoint | undefined;
      for (const candidateWatch of lanes.slice(0, 3)) {
        const surveyedCover = danger.coverPoint;
        const candidateEscape = surveyedCover && planar(point, surveyedCover) <= COVER_RETREATS[1]
          && map.movementSegmentClear(point, surveyedCover)
          && !map.sightline(candidateWatch, surveyedCover, eye(candidateWatch), eye(surveyedCover))
          ? surveyedCover : stepIntoCover(map, point, [candidateWatch], THREAT_EYE);
        if (candidateEscape) {
          chosenWatch = candidateWatch;
          escape = candidateEscape;
          break;
        }
      }
      if (chosenWatch && escape) {
        const watches = lanes.filter(watch => !map.sightline(watch, escape, eye(watch), eye(escape)));
        if (watches.includes(chosenWatch)) {
          const value = .6 * Math.min(1.5, danger.watched) - danger.danger + .4 * clamp01(1 - gap / 1.9) + .3 * contested;
          const previous = entry.neighborhoods.get(cell);
          if (!previous || value > previous.value) entry.neighborhoods.set(cell, { point, watch: chosenWatch, escape, watches, contested, value });
        }
      }
    }
    const laneValue = .55 * Math.min(1.5, danger.watched) - danger.danger + .25 * clamp01(1 - Math.min(gap, 3.5) / 3.5) + .35 * contested;
    const prevLane = entry.laneNeighborhoods.get(cell);
    if (!prevLane || laneValue > prevLane.value) entry.laneNeighborhoods.set(cell, { point, watch: lanes[0], watches: lanes, contested, value: laneValue });
  }
  if (entry.next < map.navNodes.length) return false;
  entry.spots = [...entry.neighborhoods.values()].map(({ value: _value, ...spot }) => spot);
  entry.laneSpots = [...entry.laneNeighborhoods.entries()]
    .filter(([cell]) => !entry.neighborhoods.has(cell))
    .map(([, { value: _value, ...spot }]) => spot);
  entry.neighborhoods.clear();
  entry.laneNeighborhoods.clear();
  return true;
}

/** Read completed survey results without moving unfinished work into live play. */
export function liveMapSpots(map: LiveMapRuntime): readonly LiveMapSpot[] {
  return spotSurveys.get(map)?.spots ?? [];
}

/** Read completed fallback lane/vantage survey results for cells without a 1-step corner escape. */
export function liveMapLaneSpots(map: LiveMapRuntime): readonly LiveMapLaneSpot[] {
  return spotSurveys.get(map)?.laneSpots ?? [];
}

/** Best nearby map-derived corner that improves cover without losing the chosen watch lane. */
export function liveCornerHoldPoint(
  map: LiveMapRuntime,
  point: FpsPoint,
  watch: FpsPoint,
  origin: FpsPoint,
  threatWeights?: readonly number[],
  avoidPoints?: readonly FpsPoint[],
): FpsPoint | undefined {
  const dangerAt = (pt: FpsPoint) => (threatWeights
    ? livePositionDangerWeighted(map, pt, threatWeights)
    : livePositionDanger(map, pt, origin));
  const current = dangerAt(point);
  const currentCoverGap = nearbyCoverGap(map, point);
  const floor = map.terrain.groundHeight(point);
  const watchFloor = map.terrain.groundHeight(watch);
  let best: { point: FpsPoint; score: number } | undefined;
  for (const radius of HOLD_OFFSETS) {
    for (let i = 0; i < HOLD_DIRECTIONS; i++) {
      const a = (i * Math.PI * 2) / HOLD_DIRECTIONS;
      const candidate: FpsPoint = { x: point.x + Math.sin(a) * radius, z: point.z + Math.cos(a) * radius, level: point.level };
      if (!map.walkable(candidate) || !map.movementSegmentClear(point, candidate)) continue;
      if (avoidPoints?.some(pt => (pt.level ?? 'street') === (candidate.level ?? 'street') && planar(candidate, pt) < 3.4)) continue;
      const candidateFloor = map.terrain.groundHeight(candidate);
      if (Math.abs(candidateFloor - floor) > 0.3 || !map.sightline(candidate, watch, candidateFloor + 1.6, watchFloor + 1.55)) continue;
      const danger = dangerAt(candidate);
      const coverGain = danger.coverStep && !current.coverStep;
      const coverGap = nearbyCoverGap(map, candidate);
      const coverTuck = currentCoverGap > 1.15 && coverGap <= 1.15;
      const exposureGain = danger.exposure < current.exposure - 0.02;
      if (danger.danger >= current.danger - 0.03 && !coverGain && !(coverTuck && exposureGain)) continue;
      const score = (current.danger - danger.danger) * 2
        + (coverGain ? 0.4 : 0)
        + (coverTuck ? 0.18 : 0)
        + Math.max(0, currentCoverGap - coverGap) * 0.12
        + Math.max(0, current.exposure - danger.exposure) * 0.5
        - radius * 0.03;
      if (score > (best?.score ?? 0.18)) best = { point: candidate, score };
    }
  }
  return best?.point;
}

/** Map-derived local wall/crate enclosure (0 = open courtyard, 1 = tucked deep in a corner/alcove behind cover). */
export function liveConcealmentEnclosure(map: LiveMapRuntime, point: FpsPoint): { enclosure: number; crouchCover: number } {
  const floor = map.terrain.groundHeight(point);
  const standY = floor + 1.55, crouchY = floor + 1.05;
  let standHits = 0, crouchHits = 0;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const tx = point.x + Math.sin(a) * 1.65, tz = point.z + Math.cos(a) * 1.65;
    if (!map.sightline(point, { x: tx, z: tz, level: point.level }, standY, standY)) standHits++;
    if (!map.sightline(point, { x: tx, z: tz, level: point.level }, crouchY, crouchY)) crouchHits++;
  }
  // Peak enclosure is 3..6 blocked rays (tucked corner or alcove with an exit); >6 is tight pocket.
  const enclosure = Math.min(1, (crouchHits * .65 + standHits * .35) / 5.5);
  const crouchCover = Math.min(1, Math.max(0, (crouchHits - standHits) / 3) + (crouchHits >= 3 ? .35 : 0));
  return { enclosure, crouchCover };
}

/** Best nearby tucked hiding pocket for a saving player: maximizes concealment without requiring an open watch lane. */
export function liveHideCornerPoint(
  map: LiveMapRuntime,
  point: FpsPoint,
  origin: FpsPoint,
  threatWeights?: readonly number[],
): FpsPoint | undefined {
  const dangerAt = (pt: FpsPoint) => (threatWeights
    ? livePositionDangerWeighted(map, pt, threatWeights, true)
    : livePositionDanger(map, pt, origin, true));
  const floor = map.terrain.groundHeight(point);
  const currentDanger = dangerAt(point);
  const currentEnc = liveConcealmentEnclosure(map, point);
  const currentScore = currentEnc.enclosure * 1.35 + currentEnc.crouchCover * 0.55 - currentDanger.danger * 1.8 - currentDanger.exposure * 0.9;
  let best: { point: FpsPoint; score: number } | undefined;
  for (const radius of [0.55, 0.95, 1.35]) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const candidate: FpsPoint = { x: point.x + Math.sin(a) * radius, z: point.z + Math.cos(a) * radius, level: point.level };
      if (!map.walkable(candidate) || !map.movementSegmentClear(point, candidate)) continue;
      const candFloor = map.terrain.groundHeight(candidate);
      if (Math.abs(candFloor - floor) > 0.35) continue;
      const candDanger = dangerAt(candidate);
      const candEnc = liveConcealmentEnclosure(map, candidate);
      const score = candEnc.enclosure * 1.35 + candEnc.crouchCover * 0.55 - candDanger.danger * 1.8 - candDanger.exposure * 0.9 - radius * 0.06;
      if (score > Math.max(currentScore + 0.12, best?.score ?? -Infinity)) best = { point: candidate, score };
    }
  }
  return best?.point;
}

export interface LiveCrouchHoldInput {
  standingDanger: number;
  crouchedDanger: number;
  crouchedWatchClear: boolean;
  coverProximity: number;
  coverStep: boolean;
  positionConcealment: number;
  angleIsolation: number;
  offAnglePreference: number;
  sniperOffAngle: number;
  positioning: number;
  weaponCategory: string;
  crouchFatigue: number;
  canReCrouch: boolean;
  currentlyCrouched: boolean;
  savingHide?: boolean;
}

/** Continuous, lawful posture score for a stationary watched angle; no target or tactical state is inferred here. */
export function shouldLiveCrouchHold(input: LiveCrouchHoldInput): boolean {
  const preference = clamp01(input.positionConcealment) * .22
    + clamp01(input.angleIsolation) * .18
    + clamp01(input.offAnglePreference) * .17
    + clamp01(input.positioning) * .23
    + (input.weaponCategory === 'sniper' ? clamp01(input.sniperOffAngle) * .2 : 0);
  const cover = Math.max(clamp01(input.coverProximity), input.coverStep ? .72 : 0);
  const exposureGain = Math.max(-.25, Math.min(.45, input.standingDanger - input.crouchedDanger));
  const weaponValue = input.weaponCategory === 'sniper' ? .12
    : input.weaponCategory === 'rifle' || input.weaponCategory === 'heavy' ? .06 : 0;
  // A saving player hiding behind cover actively wants to break sightline rather than stand exposed over it.
  const sightPenalty = input.savingHide || input.crouchedWatchClear ? 0
    : .78 * (1 - cover * clamp01(input.positionConcealment));
  const saveHideBonus = input.savingHide ? .24 + cover * .28 : 0;
  const score = exposureGain * 1.25 + cover * .34 + preference * .32 + weaponValue + saveHideBonus
    - sightPenalty - clamp01(input.crouchFatigue) * .28;
  if (!input.currentlyCrouched && (!input.canReCrouch || input.crouchFatigue >= .60)) return false;
  return score >= (input.currentlyCrouched ? .20 : .36);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
