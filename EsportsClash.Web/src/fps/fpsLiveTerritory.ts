import type { FpsTendencyValues } from './fpsIdentity.ts';
import { generatedTacticalProfile } from './fpsLiveMapCandidates.ts';
import type { LiveEnemyEconomyRead } from './fpsLiveEconomyRead.ts';
import {
  influenceCellIndex,
  sampleInfluenceDanger,
  sampleInfluenceUncertainty,
  type LiveTeamInfluenceGrid,
} from './fpsLiveInfluenceMap.ts';
import type { LiveIntelAssessment, LiveIntelBelief } from './fpsLiveIntel.ts';
import { distance } from './fpsLiveMap.ts';
import type { LiveMapRuntime } from './fpsLiveMapTypes.ts';
import type { LiveDefensePlay } from './fpsLivePlays.ts';
import type { FpsPosition } from './fpsPlayerArchitecture.ts';
import type { FpsRoundDuty } from './fpsRoundResponsibilities.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';
import { evaluateSiteCoverageTradeoff } from './fpsLiveSidePriorities.ts';

export type LiveZoneId =
  | 'A_SITE'
  | 'A_FORWARD'
  | 'A_DEEP'
  | 'MID_CONTROL'
  | 'B_SITE'
  | 'B_FORWARD'
  | 'B_DEEP';

export type LiveZoneStatus = 'unknown' | 'contested' | 'cleared' | 'stale';

export interface LiveControlZone {
  id: LiveZoneId;
  area: 'A' | 'B' | 'Mid';
  depth: 'site' | 'forward' | 'deep';
  anchor: FpsPoint;
  watch: FpsPoint;
  wrapTarget?: FpsPoint;
}

export interface LiveTerritoryAssignment {
  actorId: string;
  zoneId: LiveZoneId;
  role: 'pair_lead' | 'pair_trade' | 'info_creep' | 'deep_flank' | 'hold';
  point: FpsPoint;
  watch: FpsPoint;
  partnerId?: string;
  until: number;
  creep: boolean;
  reason: string;
  /** What the task is worth to the team (its zone's score, or the expansion's check value): the CT selector prices the
   *  task from it instead of a flat bonus (P3 step 2). */
  value?: number;
}

export interface LiveZoneRecord {
  status: LiveZoneStatus;
  clearedAt: number;
  lastContestedAt: number;
  clearedBy?: string;
  /** Continuous evidence behind the status (P11 step 4): believed enemy presence at the anchor, 0..1, and the
   *  map-control uncertainty there, 0..1. Updated on every refresh; the status is derived from them. */
  contact?: number;
  uncertainty?: number;
}

export interface LiveTeamTerritoryState {
  zones: Record<LiveZoneId, LiveZoneRecord>;
  assignments: Map<string, LiveTerritoryAssignment>;
  lastPlanAt: number;
  lastZoneRefreshAt: number;
  clearedLanes: Set<'A' | 'B' | 'Mid'>;
}

const ALL_ZONE_IDS: readonly LiveZoneId[] = [
  'A_SITE',
  'A_FORWARD',
  'A_DEEP',
  'MID_CONTROL',
  'B_SITE',
  'B_FORWARD',
  'B_DEEP',
];

const unit = (t: FpsTendencyValues | undefined, key: string, fallback = 50): number =>
  (t?.[key] ?? fallback) / 100;

/** Derives 7 contiguous map control zones directly from static map geometry spanning BOTH halves (works on any map). */
export function buildMapControlZones(runtime: LiveMapRuntime): Record<LiveZoneId, LiveControlZone> {
  const t = generatedTacticalProfile(runtime);
  const sites = runtime.definition.sites;
  const atkSpawn = runtime.definition.spawns.attackers;
  const defSpawn = runtime.definition.spawns.defenders;
  const spanZ = defSpawn.z - atkSpawn.z || 1;
  const sideFrac = (p: FpsPoint): number => (p.z - atkSpawn.z) / spanZ; // 0 = T spawn, 0.5 = mid, 1 = CT spawn
  const reachableFromCT = (p: FpsPoint): boolean => Number.isFinite(runtime.pathLength(defSpawn, p));

  const pickReachable = (candidates: readonly (FpsPoint | undefined)[], fallback: FpsPoint): FpsPoint => {
    for (const raw of candidates) {
      if (!raw) continue;
      const safe = runtime.safePoint(raw);
      if (reachableFromCT(safe)) return safe;
    }
    return runtime.safePoint(fallback);
  };

  const blendToward = (from: FpsPoint, to: FpsPoint, alpha: number): FpsPoint =>
    runtime.safePoint({ x: from.x + (to.x - from.x) * alpha, z: from.z + (to.z - from.z) * alpha });

  const tMidWrap = pickReachable([t.mid.approach, blendToward(t.mid.control, atkSpawn, 0.55)], t.mid.approach);

  // Forward contest points sit at or slightly across mid into T-approach space (never stuck inside CT site doorways).
  const aBaseFwd = pickReachable([t.lurkPoints.A[0], t.A.rally[0], t.A.staging[0], t.A.entries[0]], sites.A);
  const bBaseFwd = pickReachable([t.lurkPoints.B[0], t.B.rally[0], t.B.staging[0], t.B.entries[0]], sites.B);
  const aForward = sideFrac(aBaseFwd) > 0.52
    ? pickReachable([blendToward(t.A.staging[0] ?? aBaseFwd, tMidWrap, 0.35), blendToward(aBaseFwd, atkSpawn, 0.3), aBaseFwd], aBaseFwd)
    : aBaseFwd;
  const bForward = sideFrac(bBaseFwd) > 0.52
    ? pickReachable([blendToward(t.B.staging[0] ?? bBaseFwd, tMidWrap, 0.35), blendToward(bBaseFwd, atkSpawn, 0.3), bBaseFwd], bBaseFwd)
    : bBaseFwd;

  // Deep points push genuinely across mid into T-side lanes/approaches so CTs can clear lanes and wrap behind executes.
  const aStage = pickReachable([t.A.staging[0], t.A.rally[0]], aForward);
  const bStage = pickReachable([t.B.staging[0], t.B.rally[0]], bForward);
  const aDeep = sideFrac(aStage) > 0.38
    ? pickReachable([blendToward(aStage, atkSpawn, 0.38), blendToward(aStage, tMidWrap, 0.55), aStage], aStage)
    : pickReachable([blendToward(aStage, atkSpawn, 0.35), blendToward(aStage, tMidWrap, 0.35), aStage], aStage);
  const bDeep = sideFrac(bStage) > 0.38
    ? pickReachable([blendToward(bStage, atkSpawn, 0.38), blendToward(bStage, tMidWrap, 0.35), bStage], bStage)
    : pickReachable([blendToward(bStage, atkSpawn, 0.35), blendToward(bStage, tMidWrap, 0.35), bStage], bStage);

  const midBase = pickReachable([t.mid.control], t.mid.control);
  const midControl = sideFrac(midBase) > 0.48
    ? pickReachable([blendToward(midBase, tMidWrap, 0.35), midBase], midBase)
    : midBase;

  return {
    A_SITE: {
      id: 'A_SITE',
      area: 'A',
      depth: 'site',
      anchor: runtime.safePoint(t.A.holds[0] ?? sites.A),
      watch: runtime.safePoint(t.A.entries[0] ?? sites.A),
    },
    A_FORWARD: {
      id: 'A_FORWARD',
      area: 'A',
      depth: 'forward',
      anchor: aForward,
      watch: aDeep,
      wrapTarget: tMidWrap,
    },
    A_DEEP: {
      id: 'A_DEEP',
      area: 'A',
      depth: 'deep',
      anchor: aDeep,
      watch: tMidWrap,
      wrapTarget: tMidWrap,
    },
    MID_CONTROL: {
      id: 'MID_CONTROL',
      area: 'Mid',
      depth: 'forward',
      anchor: midControl,
      watch: tMidWrap,
      wrapTarget: tMidWrap,
    },
    B_SITE: {
      id: 'B_SITE',
      area: 'B',
      depth: 'site',
      anchor: runtime.safePoint(t.B.holds[0] ?? sites.B),
      watch: runtime.safePoint(t.B.entries[0] ?? sites.B),
    },
    B_FORWARD: {
      id: 'B_FORWARD',
      area: 'B',
      depth: 'forward',
      anchor: bForward,
      watch: bDeep,
      wrapTarget: tMidWrap,
    },
    B_DEEP: {
      id: 'B_DEEP',
      area: 'B',
      depth: 'deep',
      anchor: bDeep,
      watch: tMidWrap,
      wrapTarget: tMidWrap,
    },
  };
}

export function createTeamTerritoryState(now = 0): LiveTeamTerritoryState {
  const zones = {} as Record<LiveZoneId, LiveZoneRecord>;
  for (const id of ALL_ZONE_IDS) {
    zones[id] = { status: 'unknown', clearedAt: -100, lastContestedAt: -100 };
  }
  return {
    zones,
    assignments: new Map(),
    lastPlanAt: now,
    lastZoneRefreshAt: now,
    clearedLanes: new Set(),
  };
}

/**
 * Refreshes lawful zone clearance / contestation from team influence grid and active beliefs.
 * Returns forward/deep zone IDs that newly flipped to `'cleared'` on this refresh.
 */
export function refreshTeamTerritoryZones(
  state: LiveTeamTerritoryState,
  zones: Readonly<Record<LiveZoneId, LiveControlZone>>,
  grid: LiveTeamInfluenceGrid,
  beliefs: readonly LiveIntelBelief[],
  allies: readonly { id: string; x: number; z: number; level?: FpsPoint['level'] }[],
  now: number,
  roundLiveAt = 0,
  uncertaintyAt?: (point: FpsPoint) => number,
): LiveZoneId[] {
  state.lastZoneRefreshAt = now;
  const newlyCleared: LiveZoneId[] = [];
  state.clearedLanes.clear();

  for (const id of ALL_ZONE_IDS) {
    const zone = zones[id];
    const rec = state.zones[id];
    // Continuous evidence (P11 step 4). Contact: a belief's certainty (which already fades with its age and source)
    // at full weight within 10 m of the anchor beyond its spread, fading to nothing at 18 m; or the team's damage heat.
    // Uncertainty: the reader's reach- and floor-aware map-control uncertainty at the anchor.
    let contact = Math.min(1, sampleInfluenceDanger(grid, zone.anchor, now) * (0.35 / 0.45)); // heat 0.45 = the old cut-off
    for (const b of beliefs) contact = Math.max(contact, b.certainty * Math.min(1, Math.max(0, 1 - (distance(b, zone.anchor) - b.radius - 10) / 8)));
    const uncertainty = uncertaintyAt ? uncertaintyAt(zone.anchor) : sampleInfluenceUncertainty(grid, zone.anchor, now);
    rec.contact = contact;
    rec.uncertainty = uncertainty;

    if (contact >= 0.35) {
      rec.status = 'contested';
      rec.lastContestedAt = now;
      continue;
    }

    const idx = influenceCellIndex(grid, zone.anchor);
    const cellClearedAt = grid.lastClearedAt[idx];
    const nearAlly = allies.find(a => distance(a, zone.anchor) < 10);
    // resetLiveInfluenceGrid initializes lastClearedAt to roundLiveAt everywhere — require an actual
    // live-round observation (> roundLiveAt + 0.3) or a physically present ally to mark a zone cleared. Freshness is
    // the uncertainty itself (no fixed 5.5 s window), and a present ally clears once the contact has faded.
    const gridClearedThisRound =
      cellClearedAt > roundLiveAt + 0.3 &&
      cellClearedAt > rec.lastContestedAt &&
      uncertainty < 0.08;
    const recentlyObserved = (nearAlly && contact < 0.2) || gridClearedThisRound;

    if (recentlyObserved) {
      const wasCleared = rec.status === 'cleared';
      rec.status = 'cleared';
      rec.clearedAt = nearAlly ? now : cellClearedAt;
      if (nearAlly) rec.clearedBy = nearAlly.id;
      if (!wasCleared && zone.depth !== 'site') newlyCleared.push(id);
    } else if (rec.status === 'cleared' && uncertainty >= 0.5) {
      rec.status = 'stale';
    }

    if (zone.depth !== 'site' && rec.status === 'cleared') {
      state.clearedLanes.add(zone.area);
    }
  }

  return newlyCleared;
}

export interface DefenseTerritoryActor {
  id: string;
  slot: number;
  position?: FpsPosition;
  duty: FpsRoundDuty;
  home: 'A' | 'B';
  hp: number;
  weaponCategory: string;
  forward: number;
  aggression: number;
  lurking: number;
  /** Optional continuous attributes/tendencies (0..1, default 0.5) shaping early dry-push appetite vs structured utility play. */
  earlyAggression?: number;
  openingPick?: number;
  exposureMinimization?: number;
  utilitySkill?: number;
  positioningSkill?: number;
  hasSmoke?: boolean;
  x: number;
  z: number;
}

/**
 * Composes an unscripted round-opening CT map-control plan spanning A Main, Mid, and B Main
 * using lawful opponent economy reads, first-blood trends, IGL tendencies, and playbook tendencies.
 */
export function composeFreeDefenseTerritory(ctx: {
  zones: Readonly<Record<LiveZoneId, LiveControlZone>>;
  state: LiveTeamTerritoryState;
  allies: readonly DefenseTerritoryActor[];
  defensePlay: LiveDefensePlay;
  enemyRead: LiveEnemyEconomyRead;
  callerTendencies?: FpsTendencyValues;
  firstBloods?: { A: number; B: number; Mid: number };
  isPistol?: boolean;
  liveElapsed: number;
  now: number;
  roundSeed: number;
}): LiveTerritoryAssignment[] {
  const { zones, state, allies, defensePlay, enemyRead, callerTendencies, firstBloods, isPistol, now, roundSeed } = ctx;
  state.assignments.clear();
  state.lastPlanAt = now;
  if (!allies.length) return [];

  const mapCtrl = unit(callerTendencies, 'mapControlCalling');
  const infoDemand = unit(callerTendencies, 'informationDemand');
  const risk = unit(callerTendencies, 'riskCalling');
  const frontLead = unit(callerTendencies, 'leadFromFront');

  const antiEco = enemyRead.antiEcoWindow || enemyRead.tier === 'broke_eco';
  const lowUtil = enemyRead.lowUtilityLikely && enemyRead.tier !== 'pistol';
  const awpThreat = enemyRead.awpLikely;

  const scoreA =
    0.85 +
    (firstBloods ? firstBloods.A * 0.14 : 0) +
    (defensePlay.stack === 'A' ? -0.3 : 0.1) +
    (antiEco ? 0.25 : 0) +
    (lowUtil ? 0.2 : 0) +
    (mapCtrl - 0.5) * 0.45 +
    ((roundSeed % 7) - 3) * 0.06;

  const scoreMid =
    0.95 +
    (defensePlay.midPushPair ? 0.55 : 0) +
    (defensePlay.flexMid ? 0.2 : 0) +
    (firstBloods ? firstBloods.Mid * 0.18 : 0) +
    (antiEco ? 0.15 : 0) +
    (awpThreat ? -0.22 : 0) +
    (infoDemand + mapCtrl - 1) * 0.45 +
    (((roundSeed >> 3) % 7) - 3) * 0.06;

  const scoreB =
    0.85 +
    (defensePlay.aggressivePair ? 0.55 : 0) +
    (firstBloods ? firstBloods.B * 0.14 : 0) +
    (antiEco ? -0.25 : 0) +
    (lowUtil ? 0.18 : 0) +
    (frontLead + risk - 1) * 0.4 +
    (((roundSeed >> 6) % 7) - 3) * 0.06;

  const rawCandidates: { zoneId: LiveZoneId; area: 'A' | 'B' | 'Mid'; score: number }[] = [
    { zoneId: 'A_FORWARD', area: 'A', score: scoreA },
    { zoneId: 'MID_CONTROL', area: 'Mid', score: scoreMid },
    { zoneId: 'B_FORWARD', area: 'B', score: scoreB },
  ];
  const candidates = rawCandidates.sort((a, b) => b.score - a.score);

  const primary = candidates[0];
  const secondary = candidates[1];

  // Cap opening map-control pushers at 2 CTs on rifle rounds (1 on pistol unless explicit aggressivePair)
  // so 3 CTs always anchor structured site crossfires instead of draining sites on tick 0.
  // Scale early forward contest appetite continuously with the squad's aggression/openingPick vs
  // Positioning/Utility/exposureMinimization — methodical high-Utility CTs prefer smoking & crossfiring
  // over dry opening crunches, while aggressive/openingPick CTs still contest forward lanes.
  // Each opening pusher beyond the first costs more (the sites thin out), and more on a pistol round unless the play
  // calls a forward pair: a scored cost in place of the old cap of 2 (1 on pistol rounds). Owner, 2026-12-10.
  const pistolCost = isPistol && !defensePlay.aggressivePair ? 0.22 : 0;
  const crowdCost = (pushers: number) => Math.max(0, pushers - 2) * 0.6 + Math.max(0, pushers - 1) * pistolCost * 2;
  const meanEarlyDrive = allies.reduce((s, a) => s + ((a.earlyAggression ?? a.aggression) * 0.55 + (a.openingPick ?? a.aggression) * 0.45), 0) / Math.max(1, allies.length);
  const meanMethodicalCaution = allies.reduce((s, a) => s + ((a.exposureMinimization ?? 0.5) * 0.45 + (a.positioningSkill ?? 0.5) * 0.30 + (a.utilitySkill ?? 0.5) * 0.25), 0) / Math.max(1, allies.length);
  const dryPushLean = (meanEarlyDrive - 0.5) * 0.50 - (meanMethodicalCaution - 0.58) * 0.44;
  // The opening plan is scored (P3): a paired push when its value is positive, otherwise a single info-creep when its
  // value is positive, otherwise nobody forward. The old gates (the zone score and the team's lean for the pair, the
  // zone score or information demand for the creep, four living CTs, 60/65 HP, no second creep against an AWP) are the
  // same quantities kept as margins and costs in each option's value. The pair keeps its priority: two players on one
  // lane with a trade is the larger commitment, and its margins were calibrated against nothing forward, not the creep.
  const shortHanded = Math.max(0, 4.5 - allies.length) * 0.5;
  const hpCost = (a: DefenseTerritoryActor) => Math.min(2, Math.max(0, (65 - a.hp) / 25));
  const playCallsPair = defensePlay.aggressivePair || defensePlay.midPushPair ? 0.8 : 0;
  const teamLean = mapCtrl + risk + dryPushLean + (lowUtil ? 0.18 : 0) + (antiEco ? 0.15 : 0) - 1.04;

  const used = new Set<string>();
  // No reserved site guard (owner, 2026-12-10): leaving a site costs a player value, most when they are its only
  // defender and the play does not stack the other site; an anchor's job weighs too.
  const homeCount = (site: string) => allies.filter(a => a.home === site).length;
  const leaveCost = (a: typeof allies[number]) => {
    const stackedAway = (a.home === 'A' && defensePlay.stack === 'B') || (a.home === 'B' && defensePlay.stack === 'A');
    const sole = (a.home === 'A' || a.home === 'B') && homeCount(a.home) <= 1;
    return stackedAway ? 0 : (sole ? 1.6 : 0) + (a.duty === 'anchor' ? 0.55 : 0);
  };
  const drive = (a: typeof allies[number]) => a.forward + a.aggression + ((a.earlyAggression ?? 0.5) - (a.exposureMinimization ?? 0.5)) * 0.45
    + (a.hasSmoke ? 0.12 : 0) + (a.home === primary.area ? 0.35 : 0) - leaveCost(a) - hpCost(a);
  const mobilePool = allies.slice().sort((a, b) => drive(b) - drive(a) || a.slot - b.slot);
  const [first, second] = mobilePool;
  const pairValue = first && second
    ? Math.min(primary.score + dryPushLean - crowdCost(2) + crowdCost(1) - 1.0, teamLean) + playCallsPair
      - shortHanded - (hpCost(first) + hpCost(second)) / 2
    : -Infinity;
  const scoutLean = first ? (first.earlyAggression ?? first.aggression) - (first.exposureMinimization ?? 0.5) : 0;
  const creepValue = first
    ? Math.max(primary.score + dryPushLean * 0.7 - 0.9, infoDemand - 0.55)
      + Math.min(0, Math.max(scoutLean + 0.35, infoDemand - 0.62, playCallsPair))
      - shortHanded - hpCost(first)
    : -Infinity;

  const result: LiveTerritoryAssignment[] = [];
  const primaryZone = zones[primary.zoneId];
  const pushDuration = antiEco ? 24 : 28;

  if (first && second && pairValue >= 0) {
    const lead = first;
    const trade = second;
    used.add(lead.id);
    used.add(trade.id);
    const reason =
      primary.area === 'A'
        ? `Paired A Main crunch${antiEco ? ' (anti-eco range control)' : ''} — claim space & fall back on heavy contact`
        : primary.area === 'Mid'
          ? 'Paired Mid fight — contest Mid control with instant trade support'
          : `Paired B Main crunch${antiEco ? ' (spaced anti-eco check)' : ''} — contest early lane together`;

    const leadTask: LiveTerritoryAssignment = {
      actorId: lead.id,
      zoneId: primary.zoneId,
      role: 'pair_lead',
      point: primaryZone.anchor,
      watch: primaryZone.watch,
      partnerId: trade.id,
      until: now + pushDuration,
      creep: antiEco && primary.area !== 'Mid',
      reason,
      value: primary.score,
    };
    const tradeTask: LiveTerritoryAssignment = {
      actorId: trade.id,
      zoneId: primary.zoneId,
      role: 'pair_trade',
      point: primaryZone.anchor,
      watch: primaryZone.watch,
      partnerId: lead.id,
      until: now + pushDuration,
      creep: antiEco && primary.area !== 'Mid',
      reason: `Trade behind ${lead.position ?? 'partner'} on ${primary.area} crunch`,
      value: primary.score,
    };
    state.assignments.set(lead.id, leadTask);
    state.assignments.set(trade.id, tradeTask);
    result.push(leadTask, tradeTask);
  } else if (first && creepValue >= 0) {
    const scout = first;
    {
      used.add(scout.id);
      const scoutTask: LiveTerritoryAssignment = {
        actorId: scout.id,
        zoneId: primary.zoneId,
        role: 'info_creep',
        point: primaryZone.anchor,
        watch: primaryZone.watch,
        until: now + 26,
        creep: true,
        reason: `Info-creep ${primary.area} forward lane for map control and sound`,
        value: primary.score,
      };
      state.assignments.set(scout.id, scoutTask);
      result.push(scoutTask);
    }
  }

  // A second, quiet info-creep on the other lane. Another pusher pays the crowding cost of one more forward player,
  // its own cost of leaving a site, its HP, and a cost against a likely AWP; flex and rotator positions and forward-minded
  // players fit it best. The best-valued spare goes only if the value is positive.
  const secondValue = (a: DefenseTerritoryActor) => secondary.score + dryPushLean * 0.6
    - (crowdCost(result.length + 1) - crowdCost(result.length)) * 0.6 - leaveCost(a) * 0.5 - 0.92
    - (awpThreat ? 0.45 : 0) - hpCost(a) - shortHanded
    - (a.position === 'CT_FLEX' || a.position === 'CT_ROTATOR' ? 0 : Math.max(0, 0.58 - a.forward) * 1.5);
  const spare = allies.filter(a => !used.has(a.id)).sort((a, b) => secondValue(b) - secondValue(a) || a.slot - b.slot)[0];
  if (spare && secondValue(spare) > 0) {
    const secZone = zones[secondary.zoneId];
    const secTask: LiveTerritoryAssignment = {
      actorId: spare.id,
      zoneId: secondary.zoneId,
      role: 'info_creep',
      point: secZone.anchor,
      watch: secZone.watch,
      until: now + 24,
      creep: true,
      reason: `Creep ${secondary.area} edge to eliminate lane or pinch late`,
      value: secondary.score,
    };
    state.assignments.set(spare.id, secTask);
    result.push(secTask);
  }

  return result;
}

/**
 * Dynamic mid-round "Take Empty Space": if a CT holds a completely quiet lane while time runs or
 * enemy activity appears elsewhere, advance `SITE -> FORWARD -> DEEP -> FLANK_WRAP` rather than sitting idle.
 */
export function evaluateEmptySpaceExpansion(ctx: {
  zones: Readonly<Record<LiveZoneId, LiveControlZone>>;
  state: LiveTeamTerritoryState;
  actor: {
    id: string;
    home: 'A' | 'B';
    position?: FpsPosition;
    duty: FpsRoundDuty;
    hp: number;
    weaponCategory: string;
    x: number;
    z: number;
    forward: number;
    lurking: number;
    initiative: number;
    aggressiveAwp?: number;
  };
  allies: readonly { id: string; home: 'A' | 'B'; x: number; z: number }[];
  assessment: LiveIntelAssessment;
  advantage: number;
  liveElapsed: number;
  remaining: number;
  now: number;
  /** 0..1 team structural discipline (default 0.65). Higher structure weighs uncovered-site risk more heavily. */
  teamStructure?: number;
  /** True when an active IGL rotate/reinforce order targets the opposite site. */
  otherSiteOrderActive?: boolean;
  /** Relative importance of covering the planned plant route while teammates check a crossing. */
  coverageCommitment?: number;
}): LiveTerritoryAssignment | undefined {
  const { zones, state, actor, allies, assessment, advantage, liveElapsed, remaining, now } = ctx;
  const otherSite: 'A' | 'B' = actor.home === 'A' ? 'B' : 'A';
  const outsidePressure = Math.min(1, Math.max(assessment[otherSite].strength, assessment.Mid.strength));

  const aliveIds = new Set(allies.map(a => a.id));
  // Prune expired or dead assignments so lane uniqueness checks stay accurate.
  for (const [id, t] of state.assignments.entries()) {
    if (!aliveIds.has(id) || now >= t.until) state.assignments.delete(id);
  }

  // Physical lane de-duplication: don't body-block two solo expanders down the exact same corridor.
  const laneAlreadyClaimed = Array.from(state.assignments.values()).some(
    t => t.actorId !== actor.id && zones[t.zoneId].area === actor.home && t.until > now,
  );
  if (laneAlreadyClaimed) return undefined;

  const expandingIds = new Set(Array.from(state.assignments.keys()));
  const siteGuardsRemaining = allies.filter(
    a => a.id !== actor.id && a.home === actor.home && !expandingIds.has(a.id),
  ).length;
  const coverage = evaluateSiteCoverageTradeoff({
    siteGuardsRemaining,
    homeStrength: assessment[actor.home].strength,
    // Continuous sight mass (P11); fixtures without it fall back to the count.
    oppositeConfirmed: assessment[otherSite].sightMass ?? assessment[otherSite].confirmed,
    oppositeStrength: assessment[otherSite].strength,
    midStrength: assessment.Mid.strength,
    advantage,
    alliesAlive: allies.length,
    liveElapsed,
    remaining,
    hp: actor.hp,
    isSniper: actor.weaponCategory === 'sniper',
    aggressiveAwp: actor.aggressiveAwp,
    teamStructure: ctx.teamStructure ?? 0.65,
    actorInitiative: actor.initiative,
    actorLurking: actor.lurking,
    actorForward: actor.forward,
    isAnchor: actor.duty === 'anchor' || actor.position === 'CT_ANCHOR_A' || actor.position === 'CT_ANCHOR_B',
    otherSiteOrderActive: ctx.otherSiteOrderActive,
  });
  if (!coverage.shouldExpand) return undefined;

  const fwdId: LiveZoneId = actor.home === 'A' ? 'A_FORWARD' : 'B_FORWARD';
  const deepId: LiveZoneId = actor.home === 'A' ? 'A_DEEP' : 'B_DEEP';
  const fwdRec = state.zones[fwdId];
  const deepRec = state.zones[deepId];

  const forwardClear=Math.exp(-Math.max(0,now-fwdRec.clearedAt)/14);
  const deepClear=Math.exp(-Math.max(0,now-deepRec.clearedAt)/14);
  const forwardThreat=Math.exp(-Math.max(0,now-fwdRec.lastContestedAt)/6);
  const deepThreat=Math.exp(-Math.max(0,now-deepRec.lastContestedAt)/6);
  const checkForward=.57-.65*forwardClear-.67*forwardThreat;
  const checkDeep=.09+.67*forwardClear-.42*deepClear-.34*forwardThreat-.58*deepThreat;
  const wrap=.02+.39*forwardClear+.32*deepClear+.32*outsidePressure+.13*actor.lurking-.54*forwardThreat-.71*deepThreat;
  const zoneId=checkForward>=Math.max(checkDeep,wrap)?fwdId:deepId;
  const wrapping=zoneId===deepId&&wrap>checkDeep;
  const score=zoneId===fwdId?checkForward:wrapping?wrap:checkDeep;
  if(score<=(ctx.coverageCommitment??0)*.85)return undefined;
  const zone=zones[zoneId];
  const task:LiveTerritoryAssignment={
    actorId:actor.id,zoneId,role:wrapping?'deep_flank':'info_creep',
    point:wrapping?zone.wrapTarget??zone.anchor:zone.anchor,watch:zone.watch,
    until:now+(wrapping?22:18),creep:zoneId===deepId||outsidePressure<.45,
    reason:wrapping?`${actor.home} lane coverage frees a flank toward ${otherSite}/Mid`
      :zoneId===deepId?`Check deeper beyond the cleared ${actor.home} approach`
      :`Check the quiet ${actor.home} approach for fresh information`,
    value:score,
  };
  state.assignments.set(actor.id,task);
  return task;
}
