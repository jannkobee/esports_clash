import { distance } from './fpsLiveMap.ts';
import { generatedTacticalProfile } from './fpsLiveMapCandidates.ts';
import { liveSmokeOccludes, type LiveSmokeVolume } from './fpsLiveBrain.ts';
import { liveIntelBeliefs, type LiveIntelArea, type LiveIntelMemory } from './fpsLiveIntel.ts';
import type { LiveMapRuntime } from './fpsLiveMapTypes.ts';
import { LIVE_RUN_SPEED } from './fpsLiveMovement.ts';
import type { LiveRoutePlan } from './fpsLivePlanning.ts';
import { scoreLiveTeamCoverage, type LiveCoverageMate } from './fpsSpatialAwareness.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { LiveWeapon } from './fpsLiveWeapons.ts';

const HORIZONS = [0, 2, 5, 8, 12] as const;
const CELL = 7;
const DISTANCE_SCALE = 4;
const MAX_ROUTE_COST = 60 * DISTANCE_SCALE;
const UNREACHABLE = 65535;
export const LIVE_TACTICAL_BELIEF_INTERVAL = .35;

function cellKey(x: number, z: number, level: FpsPoint['level']): string {
  return `${x},${z},${level ?? 'street'}`;
}

interface MapLane {
  node: number;
  point: FpsPoint;
  area: LiveIntelArea;
  lane: string;
}

interface TravelCone {
  cost: Uint16Array;
  previous: Int32Array;
}

interface TacticalAtlas {
  lanes: MapLane[];
  cells: Map<string, number[]>;
  laneIndices: Map<string, number>;
  edgeCosts: Uint16Array[];
  cones: Map<number, TravelCone>;
}

const atlases = new WeakMap<LiveMapRuntime, TacticalAtlas>();

function tacticalAtlas(map: LiveMapRuntime): TacticalAtlas {
  const cached = atlases.get(map);
  if (cached) return cached;
  const cells = new Map<string, number[]>();
  map.navNodes.forEach((point, node) => {
    if (!map.neighbors[node]?.length) return;
    const key = cellKey(Math.floor(point.x / CELL), Math.floor(point.z / CELL), point.level);
    const nodes = cells.get(key);
    if (nodes) nodes.push(node);
    else cells.set(key, [node]);
  });
  const lanes: MapLane[] = [];
  const laneIndices = new Map<string, number>();
  for (const [key, nodes] of cells) {
    const first = map.navNodes[nodes[0]];
    const center = { x: (Math.floor(first.x / CELL) + .5) * CELL, z: (Math.floor(first.z / CELL) + .5) * CELL };
    const node = nodes.reduce((best, n) => distance(map.navNodes[n], center) < distance(map.navNodes[best], center) ? n : best);
    const point = map.navNodes[node];
    laneIndices.set(key, lanes.length);
    lanes.push({ node, point, area: map.intelArea(point), lane: map.callout(point) });
  }
  const atlas = {
    cells, lanes, laneIndices, cones: new Map<number, TravelCone>(),
    edgeCosts: map.neighbors.map((neighbors, node) => Uint16Array.from(neighbors, next =>
      Math.max(1, Math.round(DISTANCE_SCALE * distance(map.navNodes[node], map.navNodes[next]))))),
  };
  atlases.set(map, atlas);
  return atlas;
}

function nearestNavNode(map: LiveMapRuntime, atlas: TacticalAtlas, point: FpsPoint): number {
  const x = Math.floor(point.x / CELL), z = Math.floor(point.z / CELL);
  let nearest = -1, best = Infinity;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      for (const node of atlas.cells.get(cellKey(x + dx, z + dz, point.level)) ?? []) {
        const p = map.navNodes[node], d = (p.x - point.x) ** 2 + (p.z - point.z) ** 2;
        if (d < best) { nearest = node; best = d; }
      }
    }
  }
  return nearest;
}

/** Bounded, static shortest paths on the same graph actors walk. Integer costs use quarter metres. */
function travelCone(map: LiveMapRuntime, atlas: TacticalAtlas, source: number): TravelCone {
  const cached = atlas.cones.get(source);
  if (cached) return cached;
  const cost = new Uint16Array(map.navNodes.length).fill(UNREACHABLE);
  const previous = new Int32Array(map.navNodes.length).fill(-1);
  const buckets: (number[] | undefined)[] = [];
  cost[source] = 0;
  buckets[0] = [source];
  for (let d = 0; d < buckets.length; d++) {
    for (const node of buckets[d] ?? []) {
      if (cost[node] !== d) continue;
      const neighbors = map.neighbors[node], edges = atlas.edgeCosts[node];
      for (let i = 0; i < neighbors.length; i++) {
        const next = neighbors[i], nextCost = d + edges[i];
        if (nextCost > MAX_ROUTE_COST || nextCost >= cost[next]) continue;
        cost[next] = nextCost;
        previous[next] = node;
        (buckets[nextCost] ??= []).push(next);
      }
    }
  }
  const cone = { cost, previous };
  if (atlas.cones.size >= 192) atlas.cones.delete(atlas.cones.keys().next().value!);
  atlas.cones.set(source, cone);
  return cone;
}

export interface LiveTacticalMotion extends FpsPoint { at: number; vx: number; vz: number; samples: number }

/** Follow walkable edges in the direction of sampled motion, including turns at walls and connectors. */
export function projectLiveMotionRoute(
  map: LiveMapRuntime, point: FpsPoint, motion: LiveTacticalMotion, seconds: number,
): FpsPoint[] {
  const speed = Math.min(LIVE_RUN_SPEED, Math.hypot(motion.vx, motion.vz));
  if (speed < .01 || seconds <= 0) return [];
  const atlas = tacticalAtlas(map);
  const origin = nearestNavNode(map, atlas, point);
  if (origin < 0) return [];
  const start = map.navNodes[origin];
  const h = Math.min(5, seconds), budget = speed * h;
  const heading = Math.hypot(motion.vx, motion.vz);
  const projected = { x: point.x + motion.vx / heading * budget, z: point.z + motion.vz / heading * budget, level: point.level };
  if (map.walkable(projected) && map.movementSegmentClear(point, projected)) return [projected];
  if (distance(point, start) > .4 && !map.movementSegmentClear(point, start)) return [];
  const cone = travelCone(map, atlas, origin);
  let best = -1, bestScore = -Infinity;
  for (const lane of atlas.lanes) {
    const meters = cone.cost[lane.node] / DISTANCE_SCALE;
    if (!meters || meters > budget + CELL * 1.5) continue;
    let at = lane.node;
    while (cone.previous[at] !== origin && cone.previous[at] >= 0) at = cone.previous[at];
    const first = map.navNodes[at];
    const initial = ((first.x - start.x) * motion.vx + (first.z - start.z) * motion.vz)
      / (Math.max(.25, distance(first, start)) * heading);
    const progress = ((lane.point.x - point.x) * motion.vx + (lane.point.z - point.z) * motion.vz) / heading;
    const score = initial * 2.7 + progress / Math.max(budget, 1) - Math.abs(meters - budget - 2) * .13
      - distance(lane.point, projected) * .065;
    if (score > bestScore) { best = lane.node; bestScore = score; }
  }
  if (best < 0) return [];
  const route: FpsPoint[] = [];
  for (let at = best; at !== origin && at >= 0; at = cone.previous[at]) route.push(map.navNodes[at]);
  route.push(start);
  route.reverse();
  const path: FpsPoint[] = [];
  let previous = point, remaining = budget;
  for (const next of route) {
    const length = distance(previous, next);
    if (length > remaining && previous.level === next.level) {
      const portion = remaining / length;
      path.push({ x: previous.x + (next.x - previous.x) * portion, z: previous.z + (next.z - previous.z) * portion, level: next.level });
      break;
    }
    path.push(next);
    remaining -= length;
    if (remaining <= 0) break;
    previous = next;
  }
  return path;
}

export interface LiveTacticalPocket {
  point: FpsPoint;
  area: LiveIntelArea;
  lane: string;
  likelihood: number;
  confidence: number;
  arrivalSeconds: number;
}

export interface LiveRotationRead {
  point: FpsPoint;
  fromPoint: FpsPoint;
  area: LiveIntelArea;
  fromArea: LiveIntelArea;
  lane: string;
  fromLane: string;
  confidence: number;
  arrivalSeconds: number;
}

export interface LiveTacticalBelief {
  remaining: number;
  pockets: readonly LiveTacticalPocket[];
  area: Record<LiveIntelArea, number>;
  signal: Record<LiveIntelArea, number>;
  rotations: readonly LiveRotationRead[];
  pressureAt(point: FpsPoint, seconds?: number): number;
}

export interface LiveTacticalEvidence {
  now: number;
  remaining: number;
  attackers: boolean;
  roundElapsed: number;
  clock: number;
  memory: LiveIntelMemory;
  confirmedDeaths: ReadonlySet<string>;
  motion?: ReadonlyMap<string, LiveTacticalMotion>;
  plantedBomb?: FpsPoint;
  observedTendency?: { area: LiveIntelArea; strength: number };
  clearedAt(point: FpsPoint): number;
}

/** Graph travel estimate between two same-level snaps, shared with the observation forecasts. */
export function liveTacticalTravelSeconds(map: LiveMapRuntime, from: FpsPoint, to: FpsPoint): number {
  const atlas = tacticalAtlas(map);
  const start = nearestNavNode(map, atlas, from), end = nearestNavNode(map, atlas, to);
  if (start < 0 || end < 0) return Infinity;
  const cost = travelCone(map, atlas, start).cost[end];
  if (cost === UNREACHABLE) return Infinity;
  return (cost / DISTANCE_SCALE + distance(from, map.navNodes[start]) + distance(to, map.navNodes[end])) / LIVE_RUN_SPEED;
}

const SOURCE_WEIGHT = { sight: 1, gunfire: .58, footstep: .33, reload: .27, melee: .23, damage: .28, utility: .15 };

/** Estimates enemy mass from delivered intel and observed space. Its input has no opponent actors. */
export function buildLiveTacticalBelief(map: LiveMapRuntime, evidence: LiveTacticalEvidence): LiveTacticalBelief {
  const atlas = tacticalAtlas(map);
  const contacts = liveIntelBeliefs(evidence.memory, evidence.now)
    .filter(c => c.observed <= evidence.now && (!c.enemyId || !evidence.confirmedDeaths.has(c.enemyId)))
    .sort((a, b) => b.certainty * SOURCE_WEIGHT[b.source] - a.certainty * SOURCE_WEIGHT[a.source]);
  const identified = new Set<string>(), anonymous = new Set<string>();
  const reports = contacts.filter(c => {
    if (c.enemyId) {
      if (identified.has(c.enemyId)) return false;
      identified.add(c.enemyId);
      return true;
    }
    const key = c.carryingBomb ? c.key : `${c.source}:${map.intelArea(c)}`;
    if (anonymous.has(key)) return false;
    anonymous.add(key);
    return true;
  }).slice(0, 7).map(contact => {
    const node = nearestNavNode(map, atlas, contact);
    const sample = contact.enemyId ? evidence.motion?.get(contact.enemyId) : undefined;
    const motion = sample && sample.samples > 1 && Math.abs(sample.at - contact.observed) < .12 ? sample : undefined;
    const projected = motion && contact.source === 'sight'
      ? projectLiveMotionRoute(map, contact, motion, Math.min(5, contact.age + 2)).at(-1) : undefined;
    const speed = motion ? Math.hypot(motion.vx, motion.vz) : 0;
    const lostSight = !evidence.plantedBomb && contact.source === 'sight' && contact.enemyId ? 1 - Math.exp(-contact.age / 1.25) : 0;
    return { contact, projected, speed, lostSight, area: map.intelArea(contact),
      fromLane: lostSight ? map.callout(contact) : '', cone: node < 0 ? undefined : travelCone(map, atlas, node) };
  });
  const enemySpawn = evidence.attackers ? map.definition.spawns.defenders : map.definition.spawns.attackers;
  const sites = map.definition.sites;
  const early = Math.exp(-evidence.roundElapsed / 9);
  const urgency = Math.exp(-Math.max(0, evidence.clock) / (evidence.plantedBomb ? 16 : 24));
  const count = Math.max(0, evidence.remaining);
  const layers = HORIZONS.map(() => new Float32Array(atlas.lanes.length));
  const signal = new Float32Array(atlas.lanes.length);
  const arrivals = new Float32Array(atlas.lanes.length).fill(Infinity);
  const area = { A: 0, B: 0, Mid: 0 }, areaSignal = { A: 0, B: 0, Mid: 0 };
  const rotations: Partial<Record<LiveIntelArea, LiveRotationRead>> = {};
  const totals = HORIZONS.map(() => 0);
  const observedMass = reports.reduce((sum, { contact }) => sum + contact.certainty * SOURCE_WEIGHT[contact.source] * (contact.enemyId ? 1 : .25), 0);
  const background = 1 - Math.min(.92, observedMass / Math.max(1, count) * .9);
  atlas.lanes.forEach((lane, index) => {
    const { point } = lane;
    const clearAt = evidence.clearedAt(point);
    const clearAge = Math.max(0, evidence.now - clearAt);
    const tendency = evidence.observedTendency;
    const siteRange = Math.min(distance(point, sites.A), distance(point, sites.B));
    const objectiveRange = evidence.plantedBomb ? distance(point, evidence.plantedBomb) : siteRange;
    const objectivePull = Math.exp(-objectiveRange / 17);
    const savePull = Math.exp(-distance(point, enemySpawn) / 24);
    const saveValue = evidence.plantedBomb && evidence.attackers ? urgency / Math.max(1, count) : 0;
    const prior = .09 + .44 * early * Math.exp(-distance(point, enemySpawn) / 19)
      + (.16 + .36 * (evidence.plantedBomb ? 1 : urgency)) * (1 - saveValue) * objectivePull
      + .65 * saveValue * savePull + (tendency?.area === lane.area ? tendency.strength * .12 : 0);
    HORIZONS.forEach((horizon, layer) => {
      const clear = Math.exp(-(clearAge + horizon) / 5);
      let density = prior * background * (1 - .83 * clear);
      for (const { contact, cone, projected, speed, lostSight, area: fromArea, fromLane } of reports) {
        const rawCost = cone?.cost[lane.node] ?? UNREACHABLE;
        if (rawCost === UNREACHABLE) continue;
        const meters = rawCost / DISTANCE_SCALE;
        const travel = contact.age + horizon;
        if (meters > 4.7 * travel + contact.uncertainty + 5) continue;
        const newerClear = contact.observed + .12 < clearAt ? clear : 0;
        const width = 3.6 + contact.uncertainty + travel * (projected ? 1.5 : 2.1);
        const centered = Math.exp(-meters / width);
        const directional = projected
          ? Math.exp(-distance(projected, point) / (4 + travel * 1.35)) * Math.min(1, speed / 3)
          : 0;
        const strength = contact.certainty * SOURCE_WEIGHT[contact.source] * (contact.carryingBomb ? 1.38 : 1);
        const hit = strength * Math.exp(-horizon / 7) * (centered + directional * .8)
          * (1 - .82 * newerClear);
        density += hit * 2.5;
        if (layer === 2) {
          signal[index] += hit;
          const arrivalSeconds = Math.max(0, meters / LIVE_RUN_SPEED - contact.age);
          arrivals[index] = Math.min(arrivals[index], arrivalSeconds);
          if (count && lostSight && lane.area !== fromArea && meters > 4) {
            const confidence = contact.certainty * lostSight * (centered * .56 + directional * .75)
              * (1 - .94 * newerClear) * Math.exp(-Math.max(0, arrivalSeconds - 2) / 4);
            if (confidence > (rotations[lane.area]?.confidence ?? 0)) {
              rotations[lane.area] = { point, area: lane.area, lane: lane.lane, fromArea,
                fromPoint: { x: contact.x, z: contact.z, level: contact.level },
                fromLane, confidence, arrivalSeconds };
            }
          }
        }
      }
      layers[layer][index] = density;
      totals[layer] += density;
    });
    areaSignal[lane.area] = Math.max(areaSignal[lane.area], Math.min(1, signal[index]));
  });
  const pockets: LiveTacticalPocket[] = [];
  atlas.lanes.forEach((lane, index) => {
    const likelihood = count * layers[2][index] / (totals[2] || 1);
    area[lane.area] += likelihood;
    if (count > 0) pockets.push({ point: lane.point, area: lane.area, lane: lane.lane, likelihood,
      confidence: Math.min(1, signal[index]), arrivalSeconds: arrivals[index] });
  });
  pockets.sort((a, b) => b.likelihood - a.likelihood);
  return {
    remaining: count, pockets, area, signal: areaSignal, rotations: Object.values(rotations).sort((a, b) => b.confidence - a.confidence),
    pressureAt(point, seconds = 2) {
      if (!count) return 0;
      const index = atlas.laneIndices.get(cellKey(Math.floor(point.x / CELL), Math.floor(point.z / CELL), point.level));
      if (index === undefined) return 0;
      const t = Math.max(0, Math.min(12, seconds));
      const end = t <= 2 ? 1 : t <= 5 ? 2 : t <= 8 ? 3 : 4;
      const start = end - 1, blend = (t - HORIZONS[start]) / (HORIZONS[end] - HORIZONS[start]);
      const density = (1 - blend) * layers[start][index] / (totals[start] || 1) + blend * layers[end][index] / (totals[end] || 1);
      return Math.min(1.5, count * density * 9);
    },
  };
}

export type LiveTacticalPlayKind = 'hold' | 'off_angle' | 'control' | 'information' | 'intercept' | 'split' | 'fake' | 'anti_flank' | 'fallback' | 'objective' | 'retake' | 'save' | 'assigned';

export interface LiveTacticalPlay {
  key: string;
  kind: LiveTacticalPlayKind;
  point: FpsPoint;
  watch: FpsPoint;
  area: LiveIntelArea;
  intent: string;
  pocket?: LiveTacticalPocket;
  onwardMeters?: number;
}

const generatedPlays = new WeakMap<LiveMapRuntime, LiveTacticalPlay[]>();

function mapTacticalPlays(map: LiveMapRuntime): LiveTacticalPlay[] {
  const cached = generatedPlays.get(map);
  if (cached) return cached;
  // Plays come from the map-generated profile, never authored go-here lists (owner, 2026-12-10).
  const { sites, spawns } = map.definition, tactical = generatedTacticalProfile(map);
  const result: LiveTacticalPlay[] = [];
  const duplicates = (point: FpsPoint, watch: FpsPoint) => result.some(p => p.point.level === point.level
    && distance(p.point, point) < .8 && distance(p.watch, watch) < 2);
  const add = (key: string, kind: LiveTacticalPlayKind, point: FpsPoint, watch: FpsPoint, intent: string) => {
    if (duplicates(point, watch)) return;
    const safe = map.walkable(point) ? point : map.safePoint(point);
    result.push({ key, kind, point: safe, watch, area: map.intelArea(safe), intent });
  };
  for (const site of ['A', 'B'] as const) {
    const area = tactical[site];
    const entry = area.entries[0] ?? sites[site];
    area.holds.forEach((point, i) => add(`hold:${site}:${i}`, 'hold', point, area.entries[i % area.entries.length] ?? entry,
      `Hold a crossfire at ${site}`));
    area.entries.forEach((point, i) => add(`info:${site}:${i}`, 'information', point, sites[site],
      `Check an approach to ${site}`));
    area.retakeStaging.forEach((point, i) => add(`retake:${site}:${i}`, 'retake', point, entry,
      `Stage a supported approach to ${site}`));
    const hidden = [...tactical.anchorPoints[site], ...area.postPlant, ...area.postPlantCheeky, ...area.rally]
      .find(point => !duplicates(point, entry));
    if (hidden) add(`fallback:${site}`, 'fallback', hidden, entry, `Hold cover near ${site}`);
    add(`split:${site}`, 'split', tactical.mid.splits[site], entry, `Open a second route toward ${site}`);
    add(`objective:${site}`, 'objective', sites[site], entry, `Move toward the ${site} objective`);
    const flank = tactical.lurkPoints[site][0];
    if (flank) add(`anti-flank:${site}`, 'anti_flank', flank, entry, `Watch for a late flank near ${site}`);
    const fake = [...area.staging, ...area.rally].find(point => !duplicates(point, entry));
    if (fake) add(`fake:${site}`, 'fake', fake, entry, `Show pressure toward ${site}`);
  }
  const { mid } = tactical;
  add('mid:control', 'control', mid.control, mid.approach, 'Gather information through Mid');
  add('mid:window', 'off_angle', mid.window.hold, mid.window.watch, 'Hold the elevated Mid angle');
  add('mid:west', 'control', mid.underpass.west, mid.underpass.east, 'Cover a connector through Mid');
  add('mid:east', 'anti_flank', mid.underpass.east, mid.underpass.west, 'Watch the return route through Mid');
  add('save:attack-spawn', 'save', spawns.attackers, mid.control, 'Keep a covered escape route');
  add('save:defend-spawn', 'save', spawns.defenders, mid.control, 'Keep a covered escape route');
  generatedPlays.set(map, result);
  return result;
}

export function liveTacticalPlays(map: LiveMapRuntime, from: FpsPoint, belief: LiveTacticalBelief): LiveTacticalPlay[] {
  const result = [...mapTacticalPlays(map)];
  map.definition.tactical.chokes.forEach(({ center, name }, i) => {
    const pocket = belief.pockets.find(p => p.confidence > .1 && distance(center, p.point) < 12);
    if (pocket) {
      const offset = distance(center, from);
      const point = offset > 4 ? { x: center.x + (from.x - center.x) * 3 / offset,
        z: center.z + (from.z - center.z) * 3 / offset, level: center.level } : center;
      result.push({ key: `intercept:${i}`, kind: 'intercept', point, watch: pocket.point, area: map.intelArea(center),
        intent: `Cover a possible crossing at ${name}`, pocket });
    }
  });
  return result;
}

export interface LiveTacticalPlayContext {
  actor: FpsPoint & { hp: number; weapon: LiveWeapon };
  /**
   * The share of a duel at this range the actor expects to win against the believed enemy weapons
   * (`liveExpectedEngagement(...).win`, the calibrated shot model). Even (0.5) when omitted.
   */
  rangeAdvantage?(range: number): number;
  allies: readonly LiveCoverageMate[];
  belief: LiveTacticalBelief;
  routeTo(point: FpsPoint): LiveRoutePlan;
  baseValue(play: LiveTacticalPlay): number;
  remaining: number;
  initiative: number;
  discipline: number;
  crossfire: number;
  tradeFor?: string;
  budget?: number;
  retainedKey?: string;
  /**
   * How much of a play's walk the team already priced when it assigned it (0..1; a called rotation is 1, a
   * map-control job as far as its premise still holds). That share of the walk is not charged again; exposure,
   * forecast pressure, congestion and the clock still are.
   */
  committedTravel?(play: LiveTacticalPlay): number;
  /** Positioning quality 0..1 (0.5 when omitted): how strongly exposure to likely enemy positions is avoided. */
  positioning?: number;
  /**
   * How dangerous it is to stand at a play's point (`livePositionDanger(...).danger`): open approach angles no
   * single crosshair covers. Weighed only for plays held in place.
   */
  danger?(play: LiveTacticalPlay): number;
  /** Lawfully observed active smokes: clouds occluding a watcher's sightline make crossings and cover safer. */
  knownSmokes?: readonly LiveSmokeVolume[];
  /** Current simulation clock for smoke occlusion checks. */
  now?: number;
  /**
   * 0..1 continuous early-round caution from player Positioning/Utility/exposureMinimization vs Entry/aggression:
   * discourages dry coin-flip early exposure while rewarding smoke-covered or protected approaches.
   */
  earlyCaution?: number;
  /**
   * 0..1 marginal team coverage (P3 step 4): the pressure-weighted share of the site's approaches and plant area a
   * held play would watch that teammates' known spots and facing do not. Weighed only for plays held in place; the
   * pairwise crowding and redundancy terms stay.
   */
  teamCoverage?(play: LiveTacticalPlay): number;
}
/** How much of approach `c` a body at `spot` facing `facing` watches: a clear line, weighted by facing (0..1). */
export function liveWatchShare(spot: FpsPoint, facing: number, c: FpsPoint, sightline: (a: FpsPoint, b: FpsPoint) => boolean): number {
  if (!sightline(spot, c)) return 0;
  const off = facing - Math.atan2(c.x - spot.x, c.z - spot.z);
  return Math.max(0, .5 + .5 * Math.cos(Math.atan2(Math.sin(off), Math.cos(off))));
}
/**
 * Marginal team coverage (P3 step 4): the weighted share of the approaches a spot would watch beyond what teammates
 * already watch (`mateWatch`, 0..1 each). 0..1.
 */
export function liveMarginalCoverage(approaches: readonly { point: FpsPoint; weight: number; mateWatch: number }[],
  spot: FpsPoint, facing: number, sightline: (a: FpsPoint, b: FpsPoint) => boolean): number {
  const total = approaches.reduce((sum, a) => sum + a.weight, 0);
  if (total <= 0) return 0;
  return approaches.reduce((sum, a) => sum + a.weight * Math.max(0, liveWatchShare(spot, facing, a.point, sightline) - a.mateWatch), 0) / total;
}
// Held in place by choice. A team-called spot ('assigned') is the team's choice and is not second-guessed here.
const LIVE_STATIONARY_PLAYS: ReadonlySet<LiveTacticalPlay['kind']> = new Set(['hold', 'off_angle', 'fallback', 'anti_flank']);

function canReachLocalCover(point: FpsPoint, threat: FpsPoint, map: LiveMapRuntime): boolean {
  const range = Math.max(.5, distance(point, threat));
  for (const side of [-1, 1]) {
    const offset = LIVE_RUN_SPEED * .8 * side;
    const cover = { x: point.x + (threat.z - point.z) * offset / range,
      z: point.z - (threat.x - point.x) * offset / range, level: point.level };
    if (map.walkable(cover) && map.movementSegmentClear(point, cover) && !map.sightline(cover, threat)) return true;
  }
  return false;
}

/** Evaluate the whole pool cheaply, then trace only the best route/cover alternatives. */
export function rankLiveTacticalPlays(plays: readonly LiveTacticalPlay[], ctx: LiveTacticalPlayContext, map: LiveMapRuntime) {
  const { actor, belief } = ctx;
  const injury = Math.max(0, 1 - actor.hp / 100);
  const tradeValue = ctx.tradeFor ? .86 : .56;
  const crossfireWeight = .34 + .62 * ctx.crossfire;
  // Reading which spots expose you to several angles at once is the Positioning attribute.
  // Plays that move on pass through their point, so only held plays pay for it.
  const dangerWeight = Math.max(.1, .3 + .35 * injury + ((ctx.positioning ?? .5) - .5) * .4);
  const preScored = plays.map(play => {
    const eta = distance(actor, play.point) / LIVE_RUN_SPEED;
    const coverage = scoreLiveTeamCoverage(play.point, play.watch, ctx.allies, ctx.tradeFor);
    const pressure = belief.pressureAt(play.point, eta + 1);
    const watchPressure = belief.pressureAt(play.watch, eta + 2);
    const charged = 1 - Math.max(0, Math.min(1, ctx.committedTravel?.(play) ?? 0));
    const mobility = charged * (eta * (.055 + .025 * (1 - ctx.initiative)) + Math.max(0, eta - 5) * .06);
    const score = ctx.baseValue(play) - mobility - Math.max(0, eta + 2 - ctx.remaining) * .3
      - coverage.crowding * (1.48 + .35 * injury) - coverage.redundancy * .76
      + coverage.crossfire * crossfireWeight + coverage.trade * tradeValue
      + (.1 + .25 * watchPressure) * (ctx.rangeAdvantage?.(distance(play.point, play.watch)) ?? .5)
      - pressure * (.16 + .35 * injury)
      - (ctx.danger && LIVE_STATIONARY_PLAYS.has(play.kind) ? dangerWeight * ctx.danger(play) : 0)
      + (ctx.teamCoverage && LIVE_STATIONARY_PLAYS.has(play.kind) ? .45 * ctx.teamCoverage(play) : 0);
    return { play, eta, score, coverage };
  }).sort((a, b) => b.score - a.score);

  const unique = new Set<string>();
  const distinctPlays = preScored.filter(({ play }) => {
    const key = cellKey(Math.round(play.point.x), Math.round(play.point.z), play.point.level);
    if (unique.has(key)) return false;
    unique.add(key);
    return true;
  });
  const budget = ctx.budget ?? 5;
  const leaders = distinctPlays.slice(0, budget);
  const alternate = distinctPlays.slice(budget).find(({ play, score }) =>
    play.key.includes(':gate:') && score >= (leaders[0]?.score ?? score) - 1.4);
  if (alternate) leaders.push(alternate);
  const activeSmokes = ctx.knownSmokes?.length ? ctx.knownSmokes.filter(s => s.expires > (ctx.now ?? 0) + 1.2) : [];
  const smokeNow = ctx.now ?? 0;
  const earlyCaution = Math.max(0, Math.min(1, ctx.earlyCaution ?? 0));
  const lineClearOfSmoke = (a: FpsPoint, b: FpsPoint) => {
    if (!activeSmokes.length) return true;
    const ay = map.terrain.groundHeight(a) + 1.55, by = map.terrain.groundHeight(b) + 1.55;
    return !activeSmokes.some(s => liveSmokeOccludes(a, b, ay, by, s, smokeNow));
  };
  const assigned = preScored.filter(row => (row.play.kind === 'assigned' || row.play.key === ctx.retainedKey) && !leaders.includes(row));
  return [...leaders, ...assigned].flatMap(({ play, eta, score, coverage }) => {
    const route = ctx.routeTo(play.point);
    if (!Number.isFinite(route.seconds)) return [];
    const arrival = Math.min(6, route.seconds);
    const pockets = belief.pockets.filter(p => p.confidence > .12 && distance(play.point, p.point) < 25).slice(0, 3);
    const exposed = pockets.filter(p => map.sightline(play.point, p.point) && lineClearOfSmoke(play.point, p.point));
    const smokeShielded = activeSmokes.length > 0 && pockets.some(p => map.sightline(play.point, p.point) && !lineClearOfSmoke(play.point, p.point));
    const nearby = exposed.reduce((sum, p) => sum + p.confidence, 0);
    let previous = actor, legTime = 0, exposure = 0, congestion = 0;
    for (const point of route.path) {
      const leg = Math.min(6 - legTime, distance(previous, point) / LIVE_RUN_SPEED);
      const share = leg * LIVE_RUN_SPEED / Math.max(distance(previous, point), .001);
      const sample = { x: previous.x + (point.x - previous.x) * share * .55,
        z: previous.z + (point.z - previous.z) * share * .55, level: previous.level };
      const sampleShielded = activeSmokes.length > 0 && pockets.some(p => map.sightline(sample, p.point) && !lineClearOfSmoke(sample, p.point));
      exposure += leg * belief.pressureAt(sample, legTime + leg * .55) * (sampleShielded ? .32 : 1);
      congestion += leg * ctx.allies.reduce((sum,mate)=>{
        const sameLevel=(mate.level??sample.level)===(sample.level??mate.level);
        const body=sameLevel?Math.exp(-(distance(sample,mate)**2)/4):0;
        const reserved=mate.goal&&(mate.goal.level??sample.level)===(sample.level??mate.goal.level)
          ?Math.exp(-(distance(sample,mate.goal)**2)/6):0;
        return sum+Math.max(body,reserved)* (mate.id===ctx.tradeFor?.25:1);
      },0);
      legTime += leg;
      if (legTime >= 6) break;
      previous = { ...actor, ...point };
    }
    const intercept = play.pocket ? play.pocket.confidence * Math.exp(-Math.abs(arrival - play.pocket.arrivalSeconds) / 3.5) * .78 : 0;
    const cover = pockets.length ? (1 - Math.min(1, nearby)) * (.12 + .52 * injury + earlyCaution * .22) : 0;
    const smokeMoveBonus = smokeShielded ? .16 + earlyCaution * .18 : 0;
    const escape = exposed[0] && canReachLocalCover(play.point, exposed[0].point, map) ? (.04 + .31 * injury) * exposed[0].confidence : 0;
    const geometry = scoreLiveTeamCoverage(play.point, play.watch, ctx.allies, ctx.tradeFor, map.sightline);
    const crossfire = map.sightline(play.point, play.watch) ? geometry.crossfire : 0;
    const angleQuality = (crossfire - coverage.crossfire) * crossfireWeight + (geometry.trade - coverage.trade) * tradeValue;
    // Reading which spots and routes expose you is the Positioning attribute; an average rating keeps the base weights.
    const reading = (ctx.positioning ?? .5) - .5;
    const earlyExposurePenalty = earlyCaution * (play.kind === 'information' || play.kind === 'control' || play.kind === 'objective' ? .24 : .08);
    return [{ play, score: score + cover + smokeMoveBonus + escape + intercept + angleQuality - nearby * Math.max(0, .1 + .8 * injury + reading * .5 + earlyExposurePenalty)
      - congestion * .32 - exposure * Math.max(0, .045 + .13 * injury + reading * .06 + earlyCaution * .07) - route.exposure * (.014 + .025 * ctx.discipline + earlyCaution * .018)
      - (1 - Math.max(0, Math.min(1, ctx.committedTravel?.(play) ?? 0))) * Math.max(0, route.seconds - eta) * .095 - Math.max(0, route.seconds + 2 - ctx.remaining) * .22 }];
  }).sort((a, b) => b.score - a.score);
}
