import type { FpsTeamId } from './fpsTypes.ts';
import type { Cs2PlayerRatingBreakdown } from './fpsCs2Scoring.ts';

export interface LivePlayerProMetrics {
  crosshairPlacement: number;
  counterStrafe: number;
  angleIsolation: number;
  tradeDiscipline: number;
  utilityDiscipline: number;
  playbookExecution: number;
}

export interface LivePlayerProReview {
  playerId: string;
  name: string;
  team: FpsTeamId;
  round: number;
  overall: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  metrics: LivePlayerProMetrics;
  strengths: string[];
  advice: string[];
  /** Bounded reward delta (-0.30..+0.40) summarizing how cleanly the player executed pro habits. */
  rewardDelta: number;
  /** HLTV 2.1/3.0-calibrated match rating (1.00 = Tier-1 CS2 pro average) when round/match stats are supplied. */
  cs2Rating?: number;
  kastPct?: number;
  adr?: number;
  utilAdr?: number;
  clutchOpponents?: number;
  /**
   * 0–100 process score of the choices made, from what the player knew when choosing: angle isolation, trade
   * spacing when a teammate died, and the chosen action's situational value against the best one at commit.
   * No round result, kill or KAST term enters it.
   */
  decisionQuality?: number;
  /** 0–100 score of how the choices were carried out: crosshair placement, counter-strafing and utility execution. */
  executionQuality?: number;
  /** 0–100 outcome: rating, KAST, kills, clutch and the round result. Reported; relief and learners read the two scores above. */
  impact?: number;
}

export interface LiveProRoundCs2Context {
  cs2: Cs2PlayerRatingBreakdown;
  roundKast: boolean;
  roundKills: number;
  roundClutchWon?: boolean;
  clutchOpponents?: number;
  setPieceWin?: boolean;
  flashAssist?: boolean;
}

interface PlayerProAccumulator {
  playerId: string;
  name: string;
  team: FpsTeamId;
  aimSamples: number;
  aimQualitySum: number;
  wallStareSamples: number;
  precisionShots: number;
  accurateShots: number;
  hits: number;
  isolatedDuels: number;
  multiAngleDuels: number;
  tradeSwings: number;
  refrags: number;
  utilityThrows: number;
  utilitySuccess: number;
  utilityExecutionSamples: number;
  utilityExecutionSum: number;
  tradePositionSamples: number;
  tradePositionSum: number;
  choiceSamples: number;
  choiceSum: number;
  teamFlashes: number;
  objectivePlays: number;
  sideGoalScore: number;
  isolatedCarrierDeath: boolean;
  preservedGearSave: boolean;
}

export interface LiveProRoundTracker {
  round: number;
  players: Map<string, PlayerProAccumulator>;
}

const clamp100 = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function createProRoundTracker(
  round: number,
  actors: readonly { id: string; name: string; team: FpsTeamId }[],
): LiveProRoundTracker {
  const players = new Map<string, PlayerProAccumulator>();
  for (const a of actors) {
    players.set(a.id, {
      playerId: a.id,
      name: a.name,
      team: a.team,
      aimSamples: 0,
      aimQualitySum: 0,
      wallStareSamples: 0,
      precisionShots: 0,
      accurateShots: 0,
      hits: 0,
      isolatedDuels: 0,
      multiAngleDuels: 0,
      tradeSwings: 0,
      refrags: 0,
      utilityThrows: 0,
      utilitySuccess: 0,
      utilityExecutionSamples: 0,
      utilityExecutionSum: 0,
      tradePositionSamples: 0,
      tradePositionSum: 0,
      choiceSamples: 0,
      choiceSum: 0,
      teamFlashes: 0,
      objectivePlays: 0,
      sideGoalScore: 0,
      isolatedCarrierDeath: false,
      preservedGearSave: false,
    });
  }
  return { round, players };
}

export function recordProCrosshairSample(
  tracker: LiveProRoundTracker | undefined,
  actorId: string,
  yawErrorRad: number,
  pitchErrorRad: number,
  staringAtWall = false,
): void {
  const acc = tracker?.players.get(actorId);
  if (!acc) return;
  acc.aimSamples++;
  if (staringAtWall) {
    acc.wallStareSamples++;
    return;
  }
  // Within 0.08 rad (~4.6 deg) yaw and 0.05 rad pitch counts as crisp pre-aim; smoothly decays outward.
  const yawScore = Math.max(0, 1 - Math.abs(yawErrorRad) / 0.48);
  const pitchScore = Math.max(0, 1 - Math.abs(pitchErrorRad) / 0.28);
  acc.aimQualitySum += yawScore * 0.65 + pitchScore * 0.35;
}

export function recordProShotSample(
  tracker: LiveProRoundTracker | undefined,
  actorId: string,
  precisionWeapon: boolean,
  settledVelocity: boolean,
  hitTarget: boolean,
): void {
  const acc = tracker?.players.get(actorId);
  if (!acc) return;
  if (precisionWeapon) {
    acc.precisionShots++;
    if (settledVelocity) acc.accurateShots++;
  }
  if (hitTarget) acc.hits++;
}

export function recordProDuelSample(
  tracker: LiveProRoundTracker | undefined,
  actorId: string,
  isolatedOneVOne: boolean,
  exposedMultiAngle: boolean,
): void {
  const acc = tracker?.players.get(actorId);
  if (!acc) return;
  if (isolatedOneVOne) acc.isolatedDuels++;
  if (exposedMultiAngle) acc.multiAngleDuels++;
}

export function recordProTradeSample(
  tracker: LiveProRoundTracker | undefined,
  actorId: string,
  refragKill: boolean,
): void {
  const acc = tracker?.players.get(actorId);
  if (!acc) return;
  acc.tradeSwings++;
  if (refragKill) acc.refrags++;
}

export function recordProUtilitySample(
  tracker: LiveProRoundTracker | undefined,
  actorId: string,
  achieved: boolean,
  alliesBlinded = 0,
  /** The grade's execution score (conversion held neutral), when graded. */
  executionScore?: number,
): void {
  const acc = tracker?.players.get(actorId);
  if (!acc) return;
  acc.utilityThrows++;
  if (executionScore !== undefined && Number.isFinite(executionScore)) {
    acc.utilityExecutionSamples++;
    acc.utilityExecutionSum += Math.max(0, Math.min(100, executionScore));
  }
  if (achieved && alliesBlinded === 0) acc.utilitySuccess++;
  acc.teamFlashes += alliesBlinded;
}

/** A teammate died: how well this living player was placed to trade (1 = sight of the killer, falling off with distance). */
export function recordProTradePosition(
  tracker: LiveProRoundTracker | undefined,
  actorId: string,
  quality: number,
): void {
  const acc = tracker?.players.get(actorId);
  if (!acc || !Number.isFinite(quality)) return;
  acc.tradePositionSamples++;
  acc.tradePositionSum += Math.max(0, Math.min(1, quality));
}

/**
 * A tactical action was committed. `regret` is the best situational value among the options minus the chosen one's,
 * in the engine's own score units, at the moment of choice.
 */
export function recordProDecisionSample(
  tracker: LiveProRoundTracker | undefined,
  actorId: string,
  regret: number,
): void {
  const acc = tracker?.players.get(actorId);
  if (!acc || !Number.isFinite(regret)) return;
  acc.choiceSamples++;
  acc.choiceSum += Math.exp(-Math.max(0, regret));
}

export function recordProObjectivePlay(
  tracker: LiveProRoundTracker | undefined,
  actorId: string,
): void {
  const acc = tracker?.players.get(actorId);
  if (acc) acc.objectivePlays++;
}

export function recordProSideGoalOutcome(
  tracker: LiveProRoundTracker | undefined,
  actorId: string,
  kind: 'isolated_carrier_death' | 'postplant_conversion' | 'disciplined_save' | 'coordinated_retake',
): void {
  const acc = tracker?.players.get(actorId);
  if (!acc) return;
  if (kind === 'isolated_carrier_death') {
    acc.isolatedCarrierDeath = true;
    acc.sideGoalScore = Math.max(-18, acc.sideGoalScore - 14);
  } else if (kind === 'disciplined_save') {
    acc.preservedGearSave = true;
    acc.sideGoalScore = Math.min(20, acc.sideGoalScore + 10);
  } else {
    acc.sideGoalScore = Math.min(20, acc.sideGoalScore + 8);
  }
}

export function evaluateProRound(
  tracker: LiveProRoundTracker,
  wonTeam: FpsTeamId,
  playbookFidelityByTeam: Record<FpsTeamId, number>,
  cs2StatsByPlayer?: Readonly<Record<string, LiveProRoundCs2Context>>,
): LivePlayerProReview[] {
  const reviews: LivePlayerProReview[] = [];
  for (const acc of tracker.players.values()) {
    const teamFidelity = playbookFidelityByTeam[acc.team] ?? 0.5;
    const wallPenalty = acc.aimSamples > 0 ? (acc.wallStareSamples / acc.aimSamples) * 35 : 0;
    const crosshairPlacement = clamp100(
      acc.aimSamples > 0 ? (acc.aimQualitySum / acc.aimSamples) * 100 - wallPenalty : 62,
    );
    const counterStrafe = clamp100(
      acc.precisionShots > 0 ? (acc.accurateShots / acc.precisionShots) * 100 : 66,
    );
    const totalDuels = acc.isolatedDuels + acc.multiAngleDuels;
    const angleIsolation = clamp100(
      totalDuels > 0 ? (acc.isolatedDuels / totalDuels) * 100 : 68,
    );
    const tradeDiscipline = clamp100(
      acc.tradeSwings > 0
        ? Math.min(100, 62 + acc.tradeSwings * 12 + acc.refrags * 22)
        : 58,
    );
    const utilityDiscipline = clamp100(
      acc.utilityThrows > 0
        ? Math.max(0, (acc.utilitySuccess / acc.utilityThrows) * 100 - acc.teamFlashes * 22)
        : 65,
    );
    const cs2Ctx = cs2StatsByPlayer?.[acc.playerId];
    const setPieceContribution = cs2Ctx?.setPieceWin
      ? Math.min(24, acc.objectivePlays * 12 + acc.refrags * 7 + acc.utilitySuccess * 4 + (cs2Ctx.flashAssist ? 7 : 0))
      : 0;
    const playbookExecution = clamp100(
      teamFidelity * 75 +
        Math.min(25, acc.objectivePlays * 12 + (acc.team === wonTeam ? 10 : 0)) +
        acc.sideGoalScore + setPieceContribution,
    );

    const tradePositioning = acc.tradePositionSamples > 0 ? (acc.tradePositionSum / acc.tradePositionSamples) * 100 : 60;
    const optionChoice = acc.choiceSamples > 0 ? (acc.choiceSum / acc.choiceSamples) * 100 : 70;
    const decisionQuality = clamp100(angleIsolation * 0.3 + tradePositioning * 0.3 + optionChoice * 0.4);
    const utilityExecution = acc.utilityExecutionSamples > 0 ? acc.utilityExecutionSum / acc.utilityExecutionSamples : 65;
    const executionQuality = clamp100(crosshairPlacement * 0.4 + counterStrafe * 0.3 + utilityExecution * 0.3);

    const metrics: LivePlayerProMetrics = {
      crosshairPlacement,
      counterStrafe,
      angleIsolation,
      tradeDiscipline,
      utilityDiscipline,
      playbookExecution,
    };

    const craftOverall = clamp100(
      crosshairPlacement * 0.24 +
        counterStrafe * 0.2 +
        angleIsolation * 0.16 +
        tradeDiscipline * 0.14 +
        utilityDiscipline * 0.12 +
        playbookExecution * 0.14,
    );
    const clutchOpponents = cs2Ctx?.roundClutchWon ? cs2Ctx.clutchOpponents ?? 1 : 0;
    const clutchBonus = clutchOpponents > 0 ? 8 + 4 * Math.min(4, clutchOpponents - 1) : 0;
    const overall = cs2Ctx
      ? clamp100(
          craftOverall * 0.72 +
            (cs2Ctx.cs2.score100 * 0.55 +
              (cs2Ctx.roundKast ? 82 : 34) * 0.3 +
              Math.min(100, cs2Ctx.roundKills * 35) * 0.15) *
              0.28 + clutchBonus + setPieceContribution * .18,
        )
      : craftOverall;

    const impact = clamp100(
      (cs2Ctx
        ? cs2Ctx.cs2.score100 * 0.45 + (cs2Ctx.roundKast ? 82 : 34) * 0.25 + Math.min(100, cs2Ctx.roundKills * 35) * 0.15
        : 50 * 0.85) +
        (acc.team === wonTeam ? 15 : 0) + clutchBonus,
    );

    const grade: LivePlayerProReview['grade'] =
      overall >= 84 ? 'S' : overall >= 72 ? 'A' : overall >= 58 ? 'B' : overall >= 44 ? 'C' : 'D';

    const strengths: string[] = [];
    const advice: string[] = [];
    if (clutchOpponents) strengths.push(`Won the 1v${clutchOpponents} clutch`);
    if (setPieceContribution >= 8) strengths.push('Helped convert the team play');
    else if (cs2Ctx && cs2Ctx.roundKills >= 2) strengths.push(`Multi-kill round impact (${cs2Ctx.roundKills}K)`);

    if (crosshairPlacement >= 74) strengths.push('Crisp head-level crosshair pre-aim');
    else if (crosshairPlacement < 56) advice.push('Keep crosshair at corner head level before peeking');

    if (counterStrafe >= 76) strengths.push('Clean counter-strafes on first bullets');
    else if (acc.precisionShots >= 3 && counterStrafe < 58) advice.push('Counter-strafe to 0 velocity before rifle taps');

    if (angleIsolation >= 74) strengths.push('Isolated clean 1v1 duels');
    else if (acc.multiAngleDuels >= 1 && angleIsolation < 55) advice.push('Slice one angle at a time to avoid multi-angle exposure');

    if (acc.refrags > 0 || tradeDiscipline >= 76) strengths.push('Prompt trade swinging off teammate contact');
    else advice.push('Stay within trade spacing to swing with teammates');

    if (acc.teamFlashes > 0) advice.push('Call flashes clearly and bounce away from teammate sightlines');
    else if (acc.utilitySuccess > 0) strengths.push('High-value tactical utility');

    if (acc.isolatedCarrierDeath) advice.push('Keep the bomb carrier protected behind entry teammates');
    else if (acc.preservedGearSave) strengths.push('Disciplined rifle preservation on outnumbered retake');
    else if (playbookExecution >= 75) strengths.push('Executed IGL playbook timings');
    else if (playbookExecution < 52) advice.push('Play faster around the IGL call and mid-round openings');

    const rewardDelta = Math.max(-0.3, Math.min(0.4, (overall - 62) / 100));
    reviews.push({
      playerId: acc.playerId,
      name: acc.name,
      team: acc.team,
      round: tracker.round,
      overall,
      grade,
      metrics,
      strengths: strengths.slice(0, 2),
      advice: advice.slice(0, 2),
      rewardDelta: Math.round(rewardDelta * 1000) / 1000,
      decisionQuality,
      executionQuality,
      impact,
      ...(clutchOpponents ? { clutchOpponents } : {}),
      ...(cs2Ctx
        ? {
            cs2Rating: cs2Ctx.cs2.rating,
            kastPct: cs2Ctx.cs2.kastPct,
            adr: cs2Ctx.cs2.adr,
            utilAdr: cs2Ctx.cs2.utilAdr,
          }
        : {}),
    });
  }
  return reviews;
}

export function formatProCoachingCue(
  reviews: readonly LivePlayerProReview[],
  team: FpsTeamId,
): string | undefined {
  const teamReviews = reviews.filter((r) => r.team === team);
  if (!teamReviews.length) return undefined;
  const avg = teamReviews.reduce((s, r) => s + r.overall, 0) / teamReviews.length;
  if (avg >= 74) {
    return 'Mechanics looked sharp last round — keep head-level pre-aim and clean trades.';
  }
  const counts = {
    crosshair: teamReviews.filter((r) => r.metrics.crosshairPlacement < 58).length,
    strafe: teamReviews.filter((r) => r.metrics.counterStrafe < 58).length,
    isolate: teamReviews.filter((r) => r.metrics.angleIsolation < 58).length,
  };
  if (counts.crosshair >= counts.strafe && counts.crosshair >= counts.isolate && counts.crosshair > 0) {
    return 'Focus on pre-aiming corners at head level before we swing.';
  }
  if (counts.strafe >= counts.isolate && counts.strafe > 0) {
    return 'Tighten counter-strafes on first contact and trade cleanly.';
  }
  if (counts.isolate > 0) {
    return 'Clear one angle at a time — use flashes/smokes before wide peeks.';
  }
  return 'Stay connected in pairs so every contact gets traded.';
}
