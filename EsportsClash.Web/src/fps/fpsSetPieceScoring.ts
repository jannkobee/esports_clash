import { distance } from './fpsLiveMap.ts';
import type { LiveMapRuntime } from './fpsLiveMapTypes.ts';
import { discoverSiteCorridors } from './fpsLivePlanning.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { FpsTeamId } from './fpsTypes.ts';
import type { FpsUtilityOutcome } from './fpsUtilityPurpose.ts';
import { blankOpeningCounts, createOpeningScoring, type OpeningActor, type OpeningCounts, type OpeningObservation } from './fpsEarlySpaceScoring.ts';

export const SET_PIECE_ENTRY_RADIUS = 8;
const innerRadius = 5;
const arrivalWindow = 3;
const entranceMatchRadius = 3;

interface EntranceRoute {
  key: string;
  outside: FpsPoint;
  inside: FpsPoint;
  approach: FpsPoint[];
}

type Site = 'A' | 'B';

function samplePath(path: readonly FpsPoint[]): FpsPoint[] {
  const samples = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    if (from.level === to.level) {
      const steps = Math.ceil(distance(from, to) / .75);
      for (let j = 1; j < steps; j++) {
        const t = j / steps;
        samples.push({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t, level: from.level });
      }
    }
    samples.push(to);
  }
  return samples;
}

export function buildSetPieceEntrances(runtime: LiveMapRuntime, site: Site) {
  const center = runtime.definition.sites[site];
  const routes: EntranceRoute[] = [];
  const sameApproach = (a: FpsPoint, b: FpsPoint, range: number): boolean =>
    a.level === b.level && distance(a, b) <= range && runtime.movementSegmentClear(a, b);

  for (const corridor of discoverSiteCorridors(runtime, site)) {
    const path = runtime.findPath(corridor.point, center);
    if (!path.length) continue;
    const samples = samplePath([corridor.point, ...path]);
    const entry = samples.findIndex(point => distance(point, center) <= SET_PIECE_ENTRY_RADIUS);
    if (entry < 1) continue;
    const outside = samples[entry - 1], inside = samples[entry];
    const approach = samples.slice(entry).filter(point => {
      const range = distance(point, center);
      return range >= innerRadius && range <= SET_PIECE_ENTRY_RADIUS;
    });
    const merged = new Set(routes.filter(route =>
      sameApproach(route.outside, outside, 2.25) && sameApproach(route.inside, inside, 2.25)
      || route.approach.some(a => approach.some(b => sameApproach(a, b, 1.15))),
    ).map(route => route.key));
    const key = merged.values().next().value ?? `${runtime.callout(outside)} (${corridor.sector}/${corridor.band})`;
    for (const route of routes) if (merged.has(route.key)) route.key = key;
    routes.push({ key, outside, inside, approach });
  }

  return {
    count: new Set(routes.map(route => route.key)).size,
    identify(from: FpsPoint, to: FpsPoint): string | undefined {
      let key: string | undefined, best = Infinity;
      for (const route of routes) {
        const error = distance(route.outside, from) + distance(route.inside, to);
        if (error >= best || !sameApproach(route.outside, from, entranceMatchRadius)
          || !sameApproach(route.inside, to, entranceMatchRadius)) continue;
        key = route.key;
        best = error;
      }
      return key;
    },
  };
}

interface Arrival {
  at: number;
  entrance?: string;
  covered: boolean;
}

export interface SetPieceAttempt {
  site: Site;
  utilitySince: number;
  objective: FpsPoint;
  entranceCount: number;
  arrivals: Map<string, Arrival>;
}

interface Detonation {
  id: number;
  team: string;
  kind: keyof typeof utilityWindows;
  releasedAt: number;
  at: number;
  point: FpsPoint;
}

const utilityWindows = { smoke: 12, flash: 3, he: 4, incendiary: 7 };

export function scoreSetPieceAttempt(
  attempt: SetPieceAttempt,
  team: string,
  detonations: readonly Detonation[],
  outcomes: ReadonlyMap<number, FpsUtilityOutcome>,
  converted: boolean,
) {
  const arrivals = [...attempt.arrivals.values()].sort((a, b) => a.at - b.at);
  const first = arrivals[0];
  const wave = first ? arrivals.filter(arrival => arrival.at - first.at <= arrivalWindow) : [];
  const entrances = [...new Set(wave.flatMap(arrival => arrival.entrance ? [arrival.entrance] : []))].sort();
  const supportedByUtility = !!first && detonations.some(({ id, team: owner, point, at, kind, releasedAt }) => {
    const outcome = outcomes.get(id);
    return owner === team && releasedAt >= attempt.utilitySince && at <= first.at && first.at - at <= utilityWindows[kind]
      && distance(point, attempt.objective) <= 16 && !!outcome?.achieved && !(outcome.alliesBlinded || outcome.allyDamage);
  });
  return {
    site: attempt.site,
    entranceCount: attempt.entranceCount,
    entrances,
    converted,
    coordinated: wave.length >= 2 && supportedByUtility && (entrances.length >= 2 || wave.some(arrival => arrival.covered)),
    routeSample: wave.length > 0 && wave.every(arrival => arrival.entrance !== undefined),
  };
}

export type SetPieceSample = ReturnType<typeof scoreSetPieceAttempt>;

export function summarizeSetPieces(samples: readonly SetPieceSample[]) {
  const bySite = (['A', 'B'] as const).map(site => {
    const attempts = samples.filter(sample => sample.site === site);
    const routed = attempts.filter(sample => sample.routeSample);
    const patterns = new Map<string, number>();
    for (const sample of routed) {
      const key = sample.entrances.join(' + ');
      patterns.set(key, (patterns.get(key) ?? 0) + 1);
    }
    const multiEligible = routed.filter(sample => sample.entranceCount > 1);
    const pairs = routed.length >= 3 && routed.some(sample => sample.entranceCount > 1) ? routed.length * (routed.length - 1) / 2 : 0;
    const samePairs = pairs ? [...patterns.values()].reduce((sum, count) => sum + count * (count - 1) / 2, 0) : 0;
    return {
      site,
      attempts: attempts.length,
      coordinated: attempts.filter(sample => sample.coordinated).length,
      converted: attempts.filter(sample => sample.converted).length,
      routed: routed.length,
      multiEligible: multiEligible.length,
      multiEntrance: multiEligible.filter(sample => sample.entrances.length >= 2).length,
      routePairs: pairs,
      differentRoutePairs: pairs - samePairs,
      patterns: Object.fromEntries(patterns),
    };
  });
  return bySite;
}

interface SetPieceActor extends OpeningActor {
  attacking: boolean;
  channel: number;
}

interface SetPieceGrenade extends FpsPoint {
  id: number;
  team: FpsTeamId;
  kind: keyof typeof utilityWindows;
  releaseAt: number;
}

export interface SetPieceObservation extends OpeningObservation {
  takeSite?: Site;
  actors: readonly SetPieceActor[];
  grenades: readonly SetPieceGrenade[];
}

interface TrackedAttempt extends SetPieceAttempt { objectiveFloor: number }
interface ObservedRound {
  number: number;
  started: number;
  plantedSite?: Site;
  take?: TrackedAttempt;
  retake?: TrackedAttempt;
  retakePressed: boolean;
  previous: Map<string, SetPieceActor>;
  grenades: Map<number, SetPieceGrenade>;
  detonations: Detonation[];
}

/** Retains only public match observations and uses the same measurements for the CLI and official reports. */
export function createSetPieceTracker(runtime: LiveMapRuntime) {
  const opening = createOpeningScoring(runtime);
  const gates = new Map<Site, ReturnType<typeof buildSetPieceEntrances>>();
  const completed: { kind: 'takes' | 'retakes'; attempt: SetPieceAttempt; team: FpsTeamId;
    detonations: Detonation[]; converted: boolean }[] = [];
  let round: ObservedRound | undefined;

  function gatesFor(site: Site) {
    let found = gates.get(site);
    if (!found) {
      found = buildSetPieceEntrances(runtime, site);
      gates.set(site, found);
    }
    return found;
  }

  function start(site: Site, utilitySince: number): TrackedAttempt {
    const objective = runtime.definition.sites[site];
    return { site, utilitySince, objective, objectiveFloor: runtime.terrain.groundHeight(objective),
      entranceCount: gatesFor(site).count, arrivals: new Map() };
  }

  function recordArrivals(attempt: TrackedAttempt, teammates: SetPieceActor[], previous: Map<string, SetPieceActor>, at: number) {
    const entered = (actor: SetPieceActor) => distance(actor, attempt.objective) <= SET_PIECE_ENTRY_RADIUS
      && Math.abs((actor.groundY ?? actor.jumpY) - attempt.objectiveFloor) <= 2;
    for (const actor of teammates) {
      const before = previous.get(actor.id);
      if (!before || attempt.arrivals.has(actor.id) || !entered(actor) || entered(before) || distance(before, actor) > 2) continue;
      const covered = teammates.some(mate => mate !== actor && distance(mate, actor) < 8
        && runtime.sightline(mate, actor, mate.jumpY + (mate.crouch ? 1.08 : 1.6), actor.jumpY + (actor.crouch ? .95 : 1.2)));
      attempt.arrivals.set(actor.id, { at, entrance: gatesFor(attempt.site).identify(before, actor), covered });
    }
  }

  return {
    observe(frame: SetPieceObservation) {
      opening.observe(frame);
      const current: ObservedRound = round && round.number === frame.round ? round
        : { number: frame.round, started: frame.time, retakePressed: false, previous: new Map(), grenades: new Map(), detonations: [] };
      round = current;
      const grenades = new Map(frame.grenades.map(({ id, team, kind, releaseAt, x, z, level }) =>
        [id, { id, team, kind, releaseAt, x, z, level }] as const));
      for (const [id, g] of current.grenades) {
        if (!grenades.has(id) && g.releaseAt <= frame.time) {
          current.detonations.push({ id, team: g.team, kind: g.kind, releasedAt: g.releaseAt, at: frame.time, point: g });
        }
      }
      current.grenades = grenades;
      if (frame.plantedSite) {
        const cts = frame.actors.filter(a => !a.attacking && a.hp > 0);
        if (!current.plantedSite) {
          current.plantedSite = frame.plantedSite;
          if (cts.length >= 2) current.retake = start(frame.plantedSite, frame.time);
        } else if (current.retake) {
          recordArrivals(current.retake, cts, current.previous, frame.time);
          if (cts.some(a => a.channel > 0)) current.retakePressed = true;
        }
      } else if (frame.takeSite) {
        const attackers = frame.actors.filter(a => a.attacking && a.hp > 0);
        if (current.take?.site !== frame.takeSite) {
          current.take = attackers.length >= 2 ? start(frame.takeSite, Math.max(current.started, frame.time - 12)) : undefined;
        }
        if (current.take) recordArrivals(current.take, attackers, current.previous, frame.time);
      }
      current.previous.clear();
      for (const a of frame.actors) if (a.hp > 0) {
        const { id, x, z, level, team, attacking, hp, groundY, jumpY, crouch, channel } = a;
        current.previous.set(id, { id, x, z, level, team, attacking, hp, groundY, jumpY, crouch, channel });
      }
    },
    complete(result: { round: number; attackTeam: FpsTeamId; reason: string; planted: boolean; site?: Site }) {
      opening.complete(result.round);
      if (!round || round.number !== result.round) return;
      const { take, retake, detonations, plantedSite, retakePressed } = round;
      const planted = result.planted ? plantedSite ?? result.site : undefined;
      if (take && (take.arrivals.size || take.site === planted)) {
        completed.push({ kind: 'takes', attempt: take, team: result.attackTeam, detonations, converted: take.site === planted });
      }
      const defused = result.reason === 'Device defused';
      if (retake && (retake.arrivals.size || retakePressed || defused)) {
        completed.push({ kind: 'retakes', attempt: retake, team: result.attackTeam === 'red' ? 'blue' : 'red', detonations, converted: defused });
      }
      round = undefined;
    },
    samples(utilityLog: readonly { grenadeId: number; outcome?: FpsUtilityOutcome }[]) {
      const outcomes = new Map(utilityLog.flatMap(entry => entry.outcome ? [[entry.grenadeId, entry.outcome] as const] : []));
      const samples = { takes: [] as SetPieceSample[], retakes: [] as SetPieceSample[] };
      for (const { kind, attempt, team, detonations, converted } of completed) {
        samples[kind].push(scoreSetPieceAttempt(attempt, team, detonations, outcomes, converted));
      }
      return { ...samples, opening: opening.counts(outcomes) };
    },
  };
}

/**
 * Multi-vector Execute & Retake Creativity Score (0–100):
 * Rewards attacking/retaking from multiple directions (left flank, right flank, CT-spawn/elevated/sewer pinch),
 * coordinated wave/utility synchronization, anti-repeat route diversity across rounds, and objective conversion.
 */
export function scoreSetPieceCreativity(samples: readonly SetPieceSample[], breakdown: ReturnType<typeof summarizeSetPieces>): number | undefined {
  if (!samples.length) return undefined;
  const sum = <K extends 'coordinated' | 'attempts' | 'multiEntrance' | 'multiEligible' | 'differentRoutePairs' | 'routePairs' | 'converted'>(k: K) =>
    breakdown.reduce((acc, s) => acc + s[k], 0);
  const attempts = sum('attempts');
  if (!attempts) return undefined;
  const multiEligible = sum('multiEligible');
  const routePairs = sum('routePairs');
  const multiRate = multiEligible ? sum('multiEntrance') / multiEligible : 0;
  const threeVectorRate = samples.filter(s => s.entrances.length >= 3).length / samples.length;
  const coordRate = sum('coordinated') / attempts;
  const varietyRate = routePairs ? sum('differentRoutePairs') / routePairs : (multiRate > 0 ? .5 : .25);
  const conversionRate = sum('converted') / attempts;
  const raw = Math.min(35, multiRate * 30 + threeVectorRate * 14)
    + coordRate * 30
    + varietyRate * 25
    + conversionRate * 10;
  return Math.round(Math.max(0, Math.min(100, raw)) * 10) / 10;
}

export function summarizeSetPieceMatch(takes: readonly SetPieceSample[], retakes: readonly SetPieceSample[], opening: OpeningCounts = blankOpeningCounts()) {
  const takeBreakdown = summarizeSetPieces(takes), retakeBreakdown = summarizeSetPieces(retakes);
  type Breakdown = ReturnType<typeof summarizeSetPieces>;
  type Count = 'coordinated' | 'attempts' | 'multiEntrance' | 'multiEligible' | 'differentRoutePairs' | 'routePairs';
  const rate = (breakdown: Breakdown, numerator: Count, denominator: Count) => {
    const eligible = breakdown.reduce((sum, site) => sum + site[denominator], 0);
    return eligible ? breakdown.reduce((sum, site) => sum + site[numerator], 0) * 100 / eligible : undefined;
  };
  const pct = (count: number, total: number) => total ? count * 100 / total : undefined;
  const takeCreativityScore = scoreSetPieceCreativity(takes, takeBreakdown);
  const retakeCreativityScore = scoreSetPieceCreativity(retakes, retakeBreakdown);
  const combinedScores = [takeCreativityScore, retakeCreativityScore].filter((v): v is number => v !== undefined);
  const executeCreativityScore = combinedScores.length
    ? Math.round((combinedScores.reduce((a, b) => a + b, 0) / combinedScores.length) * 10) / 10
    : undefined;
  return { takes: takeBreakdown, retakes: retakeBreakdown, opening, metrics: {
    takeCoordinationPct: rate(takeBreakdown, 'coordinated', 'attempts'),
    retakeCoordinationPct: rate(retakeBreakdown, 'coordinated', 'attempts'),
    takeMultiEntryPct: rate(takeBreakdown, 'multiEntrance', 'multiEligible'),
    retakeMultiEntryPct: rate(retakeBreakdown, 'multiEntrance', 'multiEligible'),
    takeRouteVarietyPct: rate(takeBreakdown, 'differentRoutePairs', 'routePairs'),
    retakeRouteVarietyPct: rate(retakeBreakdown, 'differentRoutePairs', 'routePairs'),
    ...(takeCreativityScore !== undefined ? { takeCreativityScore } : {}),
    ...(retakeCreativityScore !== undefined ? { retakeCreativityScore } : {}),
    ...(executeCreativityScore !== undefined ? { executeCreativityScore } : {}),
    earlyUtilityImpactPct: pct(opening.T.effective + opening.CT.effective, opening.T.throws + opening.CT.throws),
    earlyTProtectedSmokePct: pct(opening.T.protectedCrossings, opening.T.smokes),
    earlyCtDelaySmokePct: pct(opening.CT.delayingSmokes, opening.CT.smokes),
    earlyContestedSpaceHoldPct: pct(opening.T.securedZones + opening.CT.securedZones, opening.T.contestedZones),
    ...(opening.T.smokesGraded ? { earlyTSmokeGradeAvg: opening.T.smokeGradeSum / opening.T.smokesGraded } : {}),
    ...(opening.CT.smokesGraded ? { earlyCtSmokeGradeAvg: opening.CT.smokeGradeSum / opening.CT.smokesGraded } : {}),
  } };
}
