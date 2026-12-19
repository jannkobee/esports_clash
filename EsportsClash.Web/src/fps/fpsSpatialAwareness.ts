import { liveDefuseSeconds } from './fpsLiveRules.ts';
import { watchHeight } from './fpsLiveSimulationCore.ts';
import { LIVE_RUN_SPEED } from './fpsLiveMovement.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { LiveIntelBelief } from './fpsLiveIntel.ts';
import { liveSmokeOccludes, type LiveSmokeVolume } from './fpsLiveBrain.ts';
import { distance, FONTESSA_MAP_RUNTIME } from './fpsLiveMap.ts';
import type { LiveMapRuntime } from './fpsLiveMapTypes.ts';
import type { FpsOpponentPattern } from './fpsOpponentPatterns.ts';
import { selectFpsEpisodeOption } from './fpsDecisionEpisode.ts';

const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const heading = (a: FpsPoint, b: FpsPoint) => Math.atan2(b.x - a.x, b.z - a.z);

function deterministicUnitHash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export interface LiveCoverageMate extends FpsPoint {
  id: string;
  yaw?: number;
  /** Confidence in an observed lane. Destinations remain separate, delayed plans. */
  coverage?: number;
  goal?: FpsPoint;
  watchPoint?: FpsPoint;
  tradeFor?: string;
}

/** Current bodies and planned positions both take space. A linked trade can share a lane at an offset. */
export function scoreLiveTeamCoverage(
  point: FpsPoint, watch: FpsPoint, mates: readonly LiveCoverageMate[], tradeFor?: string,
  canSee?: (from: FpsPoint, to: FpsPoint) => boolean,
) {
  const headingToLane = heading(point, watch);
  let crowding = 0, redundancy = 0, crossfire = 0, trade = 0;
  for (const mate of mates) {
    const position = mate.goal ?? mate, gap = distance(point, position);
    const nowGap = distance(point, mate);
    const sameFloor = (a: FpsPoint, b: FpsPoint) => (a.level ?? 'street') === (b.level ?? 'street') ? 1 : .18;
    const overlap = (range: number) => range < 3.5 ? 1.35 - range * 0.22 : Math.max(0, 1 - range / 6.2) ** 1.3;
    const paired = mate.id === tradeFor;
    const stack = Math.max(overlap(nowGap) * sameFloor(mate, point) * .88, overlap(gap) * sameFloor(position, point));
    crowding += stack * (paired ? .55 + .45 * Math.exp(-gap / 1.3) : 1);
    const mateHeading = mate.coverage !== undefined ? mate.yaw : mate.watchPoint && distance(position, mate.watchPoint) > .5
      ? heading(position, mate.watchPoint) : mate.yaw;
    const towardLane = heading(position, watch);
    const aimOnLane = (mate.coverage ?? 1) * (mateHeading === undefined ? .55
      : Math.max(0, Math.cos(mateHeading - heading(mate.coverage === undefined ? position : mate, watch))) ** 4);
    const similar = Math.max(0, Math.cos(headingToLane - towardLane));
    const duplicates = (mate.watchPoint ? Math.exp(-distance(watch, mate.watchPoint) / 9) : .5)
      * similar ** 5 * Math.exp(-gap / 19) * aimOnLane * sameFloor(position, point);
    redundancy += duplicates * (paired ? .45 : 1);
    const separation = Math.acos(clamp(Math.cos(headingToLane - towardLane), -1, 1)) * 180 / Math.PI;
    const offset = Math.exp(-Math.pow((separation - 82) / 38, 2));
    const spacing = (1 - Math.exp(-gap / 4)) * Math.exp(-gap / 23);
    const geometry = aimOnLane * (canSee && aimOnLane * spacing > .025 && !canSee(position, watch) ? 0 : 1);
    crossfire = Math.max(crossfire, offset * spacing * geometry);
    // Reward clean 5.5–11.5 m tradeable support (outside <3.5 m clustering) even when watching complementary angles.
    const tradeRing = Math.exp(-Math.pow((gap - 7.8) / 4.8, 2)) * (1 - Math.exp(-Math.max(0, gap - 2.8) / 2.0)) * sameFloor(position, point);
    const tradeSupport = Math.max(geometry, 0.42 * Math.max(0.2, offset));
    trade = Math.max(trade, tradeRing * tradeSupport * (paired ? 1 : .78));
  }
  return { crowding, redundancy, crossfire, trade };
}

export interface PeripheralNoticeObserver extends FpsPoint {
  yaw: number;
  blinded?: number;
  crouch?: boolean;
  jumpY?: number;
}

export interface PeripheralNoticeTarget extends FpsPoint {
  crouch?: boolean;
  jumpY?: number;
  speed?: number;
  lastShot?: number;
}

export interface PeripheralNoticeOptions {
  awareness?: number;
  positioning?: number;
  attentionDebt?: number;
  now?: number;
  targetSpeed?: number;
  sinceTargetShot?: number;
  teammateEngagingTarget?: boolean;
  smokes?: readonly LiveSmokeVolume[];
  eyeY?: number;
  targetY?: number;
}

export interface PeripheralNoticeResult {
  noticed: boolean;
  peripheral: boolean;
  angularOffset: number;
}

/**
 * Evaluates whether an observer detects a target in central (`<= 0.82 rad`) or peripheral
 * (`0.82 .. 1.40 rad`) vision using strictly lawful line-of-sight, smoke occlusion, and physical
 * salience cues (close proximity, transverse movement, muzzle flash, or nearby teammate tracer fire).
 */
export function canPeripherallyNotice(
  observer: PeripheralNoticeObserver,
  target: PeripheralNoticeTarget,
  options: PeripheralNoticeOptions = {},
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): PeripheralNoticeResult {
  const angularOffset = Math.abs(angle(heading(observer, target) - observer.yaw));
  const d = distance(observer, target);
  if ((observer.blinded ?? 0) >= 0.2 || d > 55) {
    return { noticed: false, peripheral: false, angularOffset };
  }

  const awareness = clamp(options.awareness ?? 0.5, 0, 1);
  const positioning = clamp(options.positioning ?? awareness, 0, 1);
  const attentionDebt = clamp(options.attentionDebt ?? 0, 0, 1);
  const effectiveAwareness = clamp(awareness * 0.85 + positioning * 0.15, 0, 1);
  const maxCone = clamp(
    0.82 + (0.32 + effectiveAwareness * 0.26) * (1 - attentionDebt * 0.45),
    0.82,
    1.40,
  );

  if (angularOffset > maxCone) {
    return { noticed: false, peripheral: false, angularOffset };
  }

  const obsFeet = observer.jumpY ?? runtime.terrain.groundHeight(observer);
  const tgtFeet = target.jumpY ?? runtime.terrain.groundHeight(target);
  const eyeY = options.eyeY ?? obsFeet + (observer.crouch ? 1.08 : 1.6);
  const targetY = options.targetY ?? tgtFeet + (target.crouch ? 1.12 : 1.54);

  if (!runtime.sightline(observer, target, eyeY, targetY)) {
    return { noticed: false, peripheral: false, angularOffset };
  }

  const now = options.now ?? 0;
  if (
    options.smokes?.some(
      s => s.expires > now && liveSmokeOccludes(observer, target, eyeY, targetY, s, now),
    )
  ) {
    return { noticed: false, peripheral: false, angularOffset };
  }

  if (angularOffset <= 0.82) {
    return { noticed: true, peripheral: false, angularOffset };
  }

  const targetSpeed = options.targetSpeed ?? target.speed ?? 0;
  const sinceTargetShot =
    options.sinceTargetShot ??
    (options.now !== undefined && target.lastShot !== undefined
      ? Math.max(0, options.now - target.lastShot)
      : Infinity);

  const closeProximity = d <= 7.5 + effectiveAwareness * 4.5 && attentionDebt < 0.88;
  const movementSalience =
    targetSpeed > 1.35 && d <= (16 + effectiveAwareness * 8) * (1 - attentionDebt * 0.35);
  const muzzleSalience =
    sinceTargetShot < 0.35 && d <= (24 + effectiveAwareness * 8) * (1 - attentionDebt * 0.3);
  const tracerCue = Boolean(options.teammateEngagingTarget) && d <= 28;

  const noticed = closeProximity || movementSalience || muzzleSalience || tracerCue;
  return { noticed, peripheral: noticed, angularOffset };
}

export interface SmartDefenseHoldTraits {
  forwardPositioning: number;
  crossfirePreference: number;
  angleIsolation: number;
  opponentAdaptation: number;
  positionConcealment: number;
  positioningSkill: number;
  teamUnderstanding: number;
}

export interface SmartDefenseHoldContext {
  actor: {
    id: string;
    slot: number;
    x: number;
    z: number;
    level?: FpsPoint['level'];
    currentGoal?: FpsPoint;
  };
  /**
   * The share of a duel at this range the actor expects to win against the believed enemy weapons
   * (`liveExpectedEngagement(...).win`). Without it the hold's ranges are not weighed by weapon.
   */
  rangeAdvantage?: (range: number) => number;
  site: 'A' | 'B';
  round: number;
  holds: readonly FpsPoint[];
  entries: readonly FpsPoint[];
  mates: readonly (LiveCoverageMate & { slot: number })[];
  claimedHolds?: readonly FpsPoint[];
  beliefs?: readonly LiveIntelBelief[];
  patterns?: readonly FpsOpponentPattern[];
  recentDeathPoints?: readonly (FpsPoint & { round?: number })[];
  traits?: Partial<SmartDefenseHoldTraits>;
  /** Danger of standing at a hold (open angles no crosshair covers, `livePositionDanger`); Positioning weighs it. */
  danger?: (hold: FpsPoint) => number;
  /** Round-stable preference draw among the scored holds instead of taking the best (RM-P0-2). */
  episode?: { seed: number; temperature: number };
}

/**
 * Selects an un-scripted, weapon-aware, crossfire-coherent CT hold position on a site
 * using only lawful team positions, observed opponent patterns, and recent own death locations.
 */
export function selectSmartDefenseHold(
  context: SmartDefenseHoldContext,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): FpsPoint {
  const { actor, round, holds, entries, mates } = context;
  if (!holds.length) return { x: actor.x, z: actor.z, level: actor.level };
  if (holds.length === 1) return holds[0];

  const traits: SmartDefenseHoldTraits = {
    forwardPositioning: clamp(context.traits?.forwardPositioning ?? 0.5, 0, 1),
    crossfirePreference: clamp(context.traits?.crossfirePreference ?? 0.5, 0, 1),
    angleIsolation: clamp(context.traits?.angleIsolation ?? 0.5, 0, 1),
    opponentAdaptation: clamp(context.traits?.opponentAdaptation ?? 0.5, 0, 1),
    positionConcealment: clamp(context.traits?.positionConcealment ?? 0.5, 0, 1),
    positioningSkill: clamp(context.traits?.positioningSkill ?? 0.5, 0, 1),
    teamUnderstanding: clamp(context.traits?.teamUnderstanding ?? 0.5, 0, 1),
  };

  const claimedHolds = context.claimedHolds ?? [];
  const beliefs = context.beliefs ?? [];
  const patterns = context.patterns ?? [];
  const recentDeathPoints = context.recentDeathPoints ?? [];

  const minZ = Math.min(...holds.map(h => h.z));
  const maxZ = Math.max(...holds.map(h => h.z));
  const spanZ = Math.max(1, maxZ - minZ);
  const defendForwardSign = runtime.definition.tactical.spawnDirection.defendForwardSign;

  let bestHold = holds[0];
  let bestScore = -Infinity;
  const scored: { hold: FpsPoint; score: number }[] = [];

  // Which entries each hold sees, and (P5) the calibrated duel share there, centred on the mean over the holds
  // that see any: a weapon's own best ranges score above its worst, whatever its share against the enemy mix.
  const sight = holds.map(hold => {
    const eye = runtime.terrain.groundHeight(hold) + 1.58;
    return entries.filter(e => runtime.sightline(hold, e, eye, runtime.terrain.groundHeight(e) + 1.58));
  });
  // Log-odds of the duel share, so a shotgun's 0.17 against 0.02 weighs like the long odds it is.
  const logOdds = (w: number) => Math.log(Math.max(1e-3, w) / Math.max(1e-3, 1 - w));
  const holdWin = sight.map((visible, i) => context.rangeAdvantage && visible.length
    ? visible.reduce((sum, e) => sum + logOdds(context.rangeAdvantage!(distance(holds[i], e))), 0) / visible.length : undefined);
  const wins = holdWin.filter((w): w is number => w !== undefined);
  const meanWin = wins.length ? wins.reduce((a, b) => a + b, 0) / wins.length : 0;

  for (let i = 0; i < holds.length; i++) {
    const hold = holds[i];
    let score = 0;

    const isCurrentGoal =
      !!actor.currentGoal && distance(actor.currentGoal, hold) < 1.6;
    if (isCurrentGoal) score += .45;
    score -= claimedHolds.reduce((penalty, c) => Math.max(penalty, Math.max(0, 1 - distance(c, hold) / 6.8) * 1.6), 0);

    const visibleEntries = sight[i];
    const exposedCount = visibleEntries.length;

    if (exposedCount > 0) {
      // P5: the calibrated duel forecast at the watched entries' ranges. One model for every weapon: a long lane
      // suits a scoped rifle because the shot model says so, not because of a range threshold.
      const win = holdWin[i];
      if (win !== undefined) score += win - meanWin;
    } else {
      score -= 0.45;
    }

    const isoFactor = traits.angleIsolation * (0.4 + traits.positioningSkill * 0.6);
    if (exposedCount === 1) {
      score += 0.55 * isoFactor;
    } else if (exposedCount > 1) {
      score -= 0.45 * (exposedCount - 1) * isoFactor;
    }

    const cfWeight = traits.crossfirePreference * 0.6 + traits.teamUnderstanding * 0.4;
    const peers = mates.filter(m => m.id !== actor.id);
    const availableWatches = visibleEntries.length ? visibleEntries : [entries[0] ?? hold];
    let bestCoverage = -Infinity;
    for (const watch of availableWatches) {
      const coverage = scoreLiveTeamCoverage(hold, watch, peers);
      bestCoverage = Math.max(bestCoverage, coverage.crossfire * (.75 + .95 * cfWeight) + coverage.trade * .82
        - coverage.crowding * 2.5 - coverage.redundancy * .6);
    }
    score += bestCoverage;

    const forwardUnit =
      defendForwardSign < 0 ? (maxZ - hold.z) / spanZ : (hold.z - minZ) / spanZ;
    score += (forwardUnit - 0.5) * (traits.forwardPositioning - traits.positionConcealment * 0.5) * 0.65;

    // Anti-repeat off-angle memory: strongly penalize repeating a hold where this defender recently died,
    // especially in the immediately preceding 1-2 rounds, so defenders vary angles naturally.
    let deathPenalty = 0;
    for (const d of recentDeathPoints) {
      if (distance(d, hold) < 4.8) {
        const roundsAgo = d.round !== undefined ? Math.max(1, round - d.round) : 1;
        deathPenalty += roundsAgo <= 1 ? 1.65 : roundsAgo <= 2 ? 1.25 : 0.85;
      }
    }
    if (deathPenalty > 0) {
      score -= Math.min(2.6, deathPenalty) * (0.55 + traits.opponentAdaptation * 0.45);
    }

    if (
      visibleEntries.length > 0 &&
      patterns.some(
        p =>
          p.rounds.length >= 2 &&
          visibleEntries.some(e => distance(p, e) < 16),
      )
    ) {
      score += 0.5 * traits.opponentAdaptation;
    }

    for (const b of beliefs) {
      if (b.age < 6 && b.certainty > 0.35 && visibleEntries.some(e => distance(b, e) < 15)) {
        score += 0.35 * b.certainty;
      }
    }

    if (context.danger) score -= (.35 + .45 * traits.positioningSkill) * context.danger(hold);
    score += deterministicUnitHash(`${round}:${actor.id}:hold:${i}`) * 0.12;
    scored.push({ hold, score });

    if (score > bestScore) {
      bestScore = score;
      bestHold = hold;
    }
  }

  const episode = context.episode;
  if (!episode) return bestHold;
  return selectFpsEpisodeOption(
    scored.filter(row => row.score >= bestScore - 6 * episode.temperature),
    row => row.score - bestScore,
    row => `${row.hold.x.toFixed(2)}:${row.hold.z.toFixed(2)}:${row.hold.level ?? 'street'}`,
    episode.temperature,
    episode.seed,
  )!.hold;
}

export interface ComplementaryWatchTraits {
  communication: number;
  teammateCover: number;
  informationReading: number;
  awareness: number;
}

export interface ComplementaryWatchContext {
  actor: FpsPoint & {
    id?: string;
    slot?: number;
    crouch?: boolean;
    jumpY?: number;
    goal?: FpsPoint;
    watchPoint?: FpsPoint;
  };
  site: 'A' | 'B';
  entries: readonly FpsPoint[];
  midSplit?: FpsPoint;
  mates?: readonly (FpsPoint & { id?: string; watchPoint?: FpsPoint; coverage?: number; yaw?: number })[];
  beliefs?: readonly LiveIntelBelief[];
  knownSmokes?: readonly LiveSmokeVolume[];
  patterns?: readonly FpsOpponentPattern[];
  now?: number;
  round?: number;
  traits?: Partial<ComplementaryWatchTraits>;
}

/**
 * Chooses a watch point for a site defender that is physically visible (never staring into a brick wall),
 * avoids holding a smoked choke when an open avenue exists, and complements a site partner's watch angle.
 */
export function selectComplementaryWatchPoint(
  context: ComplementaryWatchContext,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): FpsPoint {
  const { actor, entries, midSplit } = context;
  const patterns = context.patterns ?? [];
  const beliefs = context.beliefs ?? [];
  const knownSmokes = context.knownSmokes ?? [];
  const mates = context.mates ?? [];
  const now = context.now ?? 0;
  const round = context.round ?? 1;

  const communication = clamp(context.traits?.communication ?? 0.5, 0, 1);
  const teammateCover = clamp(context.traits?.teammateCover ?? 0.5, 0, 1);
  const informationReading = clamp(context.traits?.informationReading ?? 0.5, 0, 1);

  const rawCandidates: FpsPoint[] = [
    ...entries,
    ...(midSplit ? [midSplit] : []),
    ...patterns
      .filter(p => ((p.elevatedRounds?.length ?? 0) >= 1 || p.rounds.length >= 2) && distance(actor, p) < 30)
      .map(p => ({ x: p.x, z: p.z, ...(p.level ? { level: p.level } : {}) })),
  ];

  const candidates = rawCandidates.filter(
    (c, idx) => rawCandidates.findIndex(o => distance(o, c) < 1.0 && o.level === c.level) === idx,
  );
  if (!candidates.length) {
    return runtime.definition.sites[context.site];
  }

  const obsFeet = Math.max(actor.jumpY ?? 0, runtime.terrain.groundHeight(actor));
  const eyeY = obsFeet + (actor.crouch ? 1.08 : 1.6);
  const holdPos = actor.goal && distance(actor, actor.goal) <= 3.0 ? actor.goal : actor;
  const holdEyeY = runtime.terrain.groundHeight(holdPos) + 1.6;

  let best = candidates[0];
  let bestScore = -Infinity;

  for (let i = 0; i < candidates.length; i++) {
    const w = candidates[i];
    const targetY = watchHeight(runtime, w);
    let score = actor.slot !== undefined && entries.length > 0 && i === actor.slot % entries.length ? 0.25 : 0;

    const visibleFromActor =
      distance(actor, w) > 1.2 && runtime.sightline(actor, w, eyeY, targetY);
    const visibleFromHold =
      holdPos !== actor &&
      distance(holdPos, w) > 1.2 &&
      runtime.sightline(holdPos, w, holdEyeY, targetY);

    if (visibleFromActor) {
      score += 2.2;
    } else if (visibleFromHold) {
      score += 0.8;
    } else {
      score -= 2.0;
    }

    const smoked = knownSmokes.some(
      s =>
        s.expires - now > 2.5 &&
        (distance(s, w) < s.radius + 0.8 ||
          liveSmokeOccludes(actor, w, eyeY, targetY, s, now)),
    );
    if (smoked) {
      score -= 0.9;
    }
    if (
      actor.watchPoint &&
      !smoked &&
      (visibleFromActor || visibleFromHold) &&
      distance(w, actor.watchPoint) < 3.5
    ) {
      score += 0.55;
    }

    let freshIntelBonus = 0;
    let confirmedPushAtW = false;
    for (const b of beliefs) {
      const dBelief = distance(b, w);
      if (b.age < 5 && dBelief < 14) {
        const proximity = Math.max(0, 1 - dBelief / 14) ** 2;
        const bonus =
          1.8 * b.certainty * proximity * (0.5 + informationReading * 0.5);
        if (bonus > freshIntelBonus) freshIntelBonus = bonus;
        if (b.age < 3.5 && b.certainty >= 0.6 && dBelief < 7) {
          confirmedPushAtW = true;
        }
      }
    }
    score += freshIntelBonus;

    let partnerWatching = 0;
    for (const mate of mates) {
      if ((mate.id !== undefined && mate.id === actor.id) || distance(actor, mate) >= 20 || !mate.watchPoint
        || (mate.watchPoint.level ?? 'street') !== (w.level ?? 'street') || distance(mate.watchPoint, w) >= 4) continue;
      const facing = mate.yaw === undefined ? 0 : Math.max(0, Math.cos(mate.yaw - heading(mate, w))) ** 12;
      partnerWatching = Math.max(partnerWatching, (mate.coverage ?? 0) * facing);
    }
    if (partnerWatching) {
      const coverWeight = communication * 0.6 + teammateCover * 0.4;
      const urgencyScale = confirmedPushAtW ? 0.2 : 1.0;
      score -= 1.1 * (0.4 + coverWeight * 0.6) * urgencyScale * partnerWatching;
    }

    const matchingPattern = patterns.find(p => distance(p, w) < 10 && p.rounds.length >= 1);
    if (matchingPattern) {
      score += 0.45 * informationReading * Math.min(2, matchingPattern.rounds.length);
    }

    score += deterministicUnitHash(`${round}:${actor.id ?? actor.slot ?? 0}:watch:${i}`) * 0.05;

    if (score > bestScore) {
      bestScore = score;
      best = w;
    }
  }

  return { x: best.x, z: best.z, ...(best.level ? { level: best.level } : {}) };
}

export interface CombatOrientationAlly extends FpsPoint {
  id: string;
  lastShot: number;
  damageAt: number;
  target?: string;
  aimPoint?: FpsPoint;
  contact?: FpsPoint;
  contactAt?: number;
}

export interface CombatOrientationResult {
  point: FpsPoint;
  eyeY: number;
  reason: string;
}

/**
 * When an actor has no personal visible target or fresh (<1.2s) personal sight contact,
 * checks if a nearby teammate (<18m) is actively firing or taking damage and returns that
 * teammate's active threat point so preAim turns toward the fight immediately.
 */
export function evaluateTeammateCombatOrientation(
  actor: FpsPoint & {
    id: string;
    crouch?: boolean;
    jumpY?: number;
    target?: string;
    contact?: FpsPoint;
    contactAt?: number;
  },
  allies: readonly CombatOrientationAlly[],
  time: number,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): CombatOrientationResult | undefined {
  if (actor.target) return undefined;
  if (actor.contact && actor.contactAt !== undefined && time - actor.contactAt < 1.2) {
    return undefined;
  }

  const obsFeet = actor.jumpY ?? runtime.terrain.groundHeight(actor);
  const eyeY = obsFeet + (actor.crouch ? 1.08 : 1.6);

  const candidates = allies
    .filter(
      ally =>
        ally.id !== actor.id &&
        distance(actor, ally) < 18 &&
        (time - ally.lastShot < 0.75 || time - ally.damageAt < 0.9) &&
        Boolean(ally.aimPoint ?? ally.contact),
    )
    .sort((a, b) => distance(actor, a) - distance(actor, b));

  for (const ally of candidates) {
    const threat = ally.aimPoint ?? ally.contact;
    if (!threat) continue;
    const threatEyeY = runtime.terrain.groundHeight(threat) + 1.58;
    const canSeeThreat = runtime.sightline(actor, threat, eyeY, threatEyeY);
    if (canSeeThreat || distance(actor, ally) < 14) {
      return {
        point: { x: threat.x, z: threat.z, ...(threat.level ? { level: threat.level } : {}) },
        eyeY: threatEyeY,
        reason: 'Orient toward teammate active engagement',
      };
    }
  }

  return undefined;
}

export interface RetakeCohesionTraits {
  teamCoordination: number;
  teamStructure: number;
  callerRegroupPreference: number;
  playDiscipline: number;
  soloInitiative: number;
  retakeCommitment: number;
}

export interface RetakeCohesionContext {
  actor: FpsPoint & { id: string; slot: number; kit?: boolean };
  allies: readonly (FpsPoint & { id: string; slot: number; kit?: boolean; weaponReady?: number; reload?: number })[];
  defuserId?: string;
  /** Travel plus remaining interaction time of the elected defender. */
  defuseSeconds?: number;
  bomb: FpsPoint & { remaining: number; site?: 'A' | 'B' };
  livingEnemies: number;
  stagingPoints: readonly FpsPoint[];
  traits?: Partial<RetakeCohesionTraits>;
}

export interface RetakeCohesionDecision {
  shouldStage: boolean;
  point?: FpsPoint;
  watch?: FpsPoint;
  intent?: string;
}

/**
 * Evaluates whether a non-defuser CT defender should briefly stage at `retakeStaging`
 * while rotating teammates close the distance, governed by bomb clock slack and team/player identity.
 */
export function evaluateRetakeCohesion(
  context: RetakeCohesionContext,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): RetakeCohesionDecision {
  const { actor, allies, defuserId, bomb, livingEnemies, stagingPoints } = context;
  if (livingEnemies <= 0 || actor.id === defuserId || !stagingPoints.length || allies.length <= 1) {
    return { shouldStage: false };
  }

  const defuseNeeded = context.defuseSeconds ?? liveDefuseSeconds(allies.some(a => a.kit));
  const slack = bomb.remaining - defuseNeeded;
  const actorDist = distance(actor, bomb);
  const travel=(from:FpsPoint,to:FpsPoint)=>runtime.pathLength(from,to)/LIVE_RUN_SPEED;
  const actorEta=travel(actor,bomb);
  if(!Number.isFinite(actorEta))return {shouldStage:false};
  const support=allies.filter(a=>a.id!==actor.id).map(a=>({a,eta:travel(a,bomb),
    ready:Math.exp(-Math.max(0,a.weaponReady??0)-Math.max(0,a.reload??0))})).filter(m=>Number.isFinite(m.eta));
  const arrivalSupport=support.reduce((sum,m)=>sum+m.ready*Math.exp(-Math.abs(m.eta-actorEta)/2.5),0);
  const catchup=support.reduce((best,m)=>Math.min(best,Math.max(0,m.eta-actorEta)),Infinity);
  const waitValue=Number.isFinite(catchup)?Math.exp(-catchup/4)*clamp((slack-actorEta-catchup-2)/8,0,1):0;
  const readyNearSite = allies.filter(a => distance(a, bomb) < 22).length;
  const nearestMateDist = allies
    .filter(a => a.id !== actor.id)
    .reduce((best, a) => Math.min(best, distance(actor, a)), Infinity);
  const rotatingCount = allies.filter(a => {
    const d = distance(a, bomb);
    return a.id !== actor.id && d > actorDist + 2 && d >= 18 && d < 58;
  }).length;
  if (rotatingCount === 0) return { shouldStage: false };

  const traits: RetakeCohesionTraits = {
    teamCoordination: clamp(context.traits?.teamCoordination ?? 0.5, 0, 1),
    teamStructure: clamp(context.traits?.teamStructure ?? 0.5, 0, 1),
    callerRegroupPreference: clamp(context.traits?.callerRegroupPreference ?? 0.5, 0, 1),
    playDiscipline: clamp(context.traits?.playDiscipline ?? 0.5, 0, 1),
    soloInitiative: clamp(context.traits?.soloInitiative ?? 0.5, 0, 1),
    retakeCommitment: clamp(context.traits?.retakeCommitment ?? 0.5, 0, 1),
  };

  // Continuous Stage-for-Group vs. Breach-Now score driven by clock slack, teammate proximity, and identity.
  const slackComfort = clamp((slack - 8.5) / 14, -1.2, 1.35);
  const groupNeed = clamp((Math.min(3, allies.length) - readyNearSite) / 2, 0, 1);
  const isolatedNeed = nearestMateDist > 13 && catchup <= 7.5 ? clamp((nearestMateDist - 12) / 10, 0, 1) * clamp((slack - 8) / 8, 0, 1) : 0;
  const aloneNeed = readyNearSite <= 1 && catchup <= 7.5 ? clamp((slack - 8.5) / 8, 0, 1) * (1 - Math.min(1, arrivalSupport)) : 0;
  const inStagingBand = clamp((26 - actorDist) / 14, -1.2, 1);
  const cohesionDrive =
    traits.teamStructure * 0.35 +
    traits.teamCoordination * 0.3 +
    traits.callerRegroupPreference * 0.25 +
    traits.playDiscipline * 0.3;

  const stageScore =
    slackComfort * 0.95 +
    groupNeed * (0.48 + cohesionDrive * 0.98) +
    Math.max(aloneNeed, isolatedNeed) * (0.36 + cohesionDrive * 0.88) +
    inStagingBand * 0.65 +
    Math.min(0.45, rotatingCount * 0.22) + waitValue * (0.26 + cohesionDrive) - arrivalSupport * .55;

  const breachScore =
    ((readyNearSite <= 1 || nearestMateDist > 13.5) && slack > 9.5 && arrivalSupport < 0.50 && cohesionDrive >= 0.4 ? 0.88 : 1.15) +
    traits.soloInitiative * 1.15 +
    (1 - traits.playDiscipline) * 0.35 +
    clamp((11 - slack) / 6, 0, 2.2) +
    clamp((actorDist - 24) / 9, 0, 1.8) +
    (readyNearSite >= Math.min(3, allies.length) && nearestMateDist <= 13 ? 1.0 : 0);

  if (stageScore > breachScore) {
    const nearAllies = allies
      .filter(a => distance(a, bomb) < 24)
      .sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id));
    const rank = Math.max(
      0,
      nearAllies.findIndex(a => a.id === actor.id),
    );
    const sortedStaging = [...stagingPoints].sort(
      (a, b) => distance(actor, a) - distance(actor, b),
    );
    const chosen = sortedStaging[rank % sortedStaging.length] ?? sortedStaging[0];
    return {
      shouldStage: true,
      point: runtime.safePoint(chosen),
      watch: { x: bomb.x, z: bomb.z, ...(bomb.level ? { level: bomb.level } : {}) },
      intent: 'Stage for coordinated retake — wait for rotating teammates before breaching',
    };
  }

  return { shouldStage: false };
}
