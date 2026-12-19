/**
 * Goal-driven Information + Freedom Scoring Model.
 *
 * Replaces artificial behavioral gates ("if 2v4 then save", "if sniper never expand",
 * "if hp < 55 hide", "if >28m pull knife") with continuous utility/expected-value tradeoffs.
 *
 * Every function receives ONLY lawful information (round clock, own HP/gear/position,
 * communicated teammate positions, and lawful beliefs) plus the player's attributes,
 * DNA tendencies, personality, and team plan. Physical/game-rule invariants (walls,
 * ammo, unreachable paths, bomb clock impossibility) stay enforced by the simulation.
 */

import { LIVE_ROUND_RULES } from './fpsLiveRules.ts';
import type { LiveEngagementForecast } from './fpsLiveGunplay.ts';

export type LiveSidePhase = 't_preplant' | 't_postplant' | 'ct_preplant' | 'ct_postplant';

export interface LiveSidePriorityBrief {
  readonly phase: LiveSidePhase;
  readonly goal: string;
  /** Continuous base weights fed into evaluatePlayerAction(). */
  readonly pressure: number;
  readonly prepare: number;
  readonly coordinate: number;
  /** 0..1: how strongly staying alive / burning the clock beats taking open duels. */
  readonly clockPlayValue: number;
  /** 0..1+: continuous urgency to close distance to the active objective. */
  readonly travelUrgency: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function evaluateLiveLanePosition(ctx: {
  localPressure: number;
  otherPressure: number;
  clearConfidence: number;
  coverage: number;
  commitment: number;
  discipline: number;
  initiative: number;
  support: number;
  orderWeight: number;
  travelCost: number;
  /** 0..1 lawful uncertainty of unchecked approaches on this lane; defaults to 1 - clearConfidence. */
  uncheckedUncertainty?: number;
  /** Seconds this actor has already observed this quiet angle with zero contact. */
  watchedQuietSeconds?: number;
  /**
   * 0..0.82 how well a teammate could trade a check of the least-known entry (see `tradeSupport`). When given, a check
   * is priced by what it could tell the team, which matters most while the team does not know where the opponents
   * are, and by whether it is covered: a lone check costs a cautious player more than one with initiative.
   */
  checkSupport?: number;
}): { hold: number; check: number; rotate: number } {
  const {localPressure,otherPressure,clearConfidence,coverage,commitment,discipline,initiative,support,orderWeight,travelCost}=ctx;
  const unchecked=ctx.uncheckedUncertainty!==undefined?clamp(ctx.uncheckedUncertainty,0,1):clamp(1-clearConfidence,0,1);
  const quietFatigue=ctx.watchedQuietSeconds!==undefined&&localPressure<.15
    ?clamp((ctx.watchedQuietSeconds-3)/14,0,1)*(1-unchecked*.45):0;
  const effectiveClear=clamp(Math.max(clearConfidence,quietFatigue*.72),0,1);
  const uncoveredRisk=(1-coverage)*unchecked*(1-.68*otherPressure);
  let checkQuality=0;
  if(ctx.checkSupport!==undefined){
    const cover=clamp(ctx.checkSupport/.82,0,1),infoGain=unchecked*(1-Math.max(localPressure,otherPressure));
    checkQuality=.34*infoGain*(.35+.8*cover)-.2*(1-cover)*(1-initiative)*unchecked;
  }
  return {
    hold:.36+.93*localPressure+.52*uncoveredRisk+.15*discipline+.4*commitment-.54*effectiveClear-.24*otherPressure-.22*quietFatigue,
    check:.18+.47*effectiveClear+.25*initiative+.15*coverage+.18*quietFatigue-.43*localPressure-.25*commitment-.18*otherPressure+checkQuality,
    rotate:.1+1.14*otherPressure+.34*orderWeight+.29*effectiveClear+.17*support+.16*quietFatigue*Math.max(.35,otherPressure)-.52*localPressure-.78*uncoveredRisk-.29*travelCost-.42*commitment,
  };
}

export function evaluateLiveContactPosition(ctx: {
  visibleContact: number;
  confidence: number;
  readiness: number;
  support: number;
  danger: number;
  health: number;
  commitment: number;
  initiative: number;
  repeatCost: number;
  taskCost: number;
  returnMomentum: number;
  /** 0..1 ballistic fit of the equipped weapon for the target range (default 0.85). */
  rangeFit?: number;
  engagement?: LiveEngagementForecast;
  /** Seconds to break the sightline at the nearest reachable cover. */
  coverSeconds?: number;
  /** 0..1 how much the current duel's opening opportunity has faded without landing a kill/damage. */
  dwellFade?: number;
  /** 0..1 exposure to multiple visible opponents at once. */
  multiEnemy?: number;
  /** 0..1 ease of stepping immediately into nearby cover (1 = <=2.5m away, 0 = open). */
  coverAvailability?: number;
  /**
   * Seconds the actual retreat route stays in the threat's sight before it breaks the line. The run is spent
   * with no return fire, so the chance of being killed on the way is priced against the opponent's time to kill.
   */
  retreatExposedSeconds?: number;
  /**
   * 0..1 what surviving is worth: the clock is on this player's side, they are outnumbered and help could arrive.
   * Buying time (cover, falling back) gains against a second duel; players with initiative care less.
   */
  timeValue?: number;
}): { fight: number; peek: number; reset: number } {
  const {visibleContact,confidence,readiness,support,danger,health,commitment,initiative,repeatCost,taskCost,returnMomentum}=ctx;
  const rangeFit=ctx.rangeFit!==undefined?clamp(ctx.rangeFit,0,1):.85;
  const dwellFade=ctx.dwellFade!==undefined?clamp(ctx.dwellFade,0,1):0;
  const multiEnemy=ctx.multiEnemy!==undefined?clamp(ctx.multiEnemy,0,1):0;
  const coverAvail=ctx.coverAvailability!==undefined?clamp(ctx.coverAvailability,0,1):.5;
  const engagement = ctx.engagement;
  // Both weapons can get slower with distance while their relative share stays the same.
  // Compare the work we can do before the opponent's expected kill or our move back into cover.
  const exposure = engagement ? Math.min(engagement.theirs, (ctx.coverSeconds ?? Infinity) + .2) : 0;
  const rangePenalty = engagement
    ? .8 * (.5 - engagement.win) + .55 * (Math.exp(-exposure / engagement.ours) - Math.exp(-1))
    : Math.max(0, .82 - rangeFit);
  const coverScale=.45+.55*coverAvail;
  const injuryRisk=(1-health)**2*(.35+danger)*coverScale*(1.35-.75*initiative)*(1-.45*support);
  // Turning to run gives the opponent free time: the share of their time-to-kill the run spends in sight.
  const runRisk=engagement&&ctx.retreatExposedSeconds!==undefined
    ?Math.min(1,visibleContact)*(1-Math.exp(-Math.max(0,ctx.retreatExposedSeconds)/Math.max(.05,engagement.theirs))):0;
  // Time is worth most to a player without real support, and to a cautious one.
  const timeValue=clamp(ctx.timeValue??0,0,1)*(1-.6*support)*(1.15-.7*initiative);
  return {
    fight:.17+visibleContact*(.74*readiness+.22*support+.18*initiative)+.29*commitment-.26*danger
      -rangePenalty*.68-dwellFade*.48-multiEnemy*.30-injuryRisk*.48-timeValue*(.12+.18*multiEnemy),
    peek:.1+.63*confidence*(1-visibleContact)+.28*readiness+.17*initiative+.24*support-.35*danger-.24*repeatCost-.25*taskCost-injuryRisk*.42
      -rangePenalty*.62-multiEnemy*.34-timeValue*.3,
    reset:.25+.39*danger+.35*(1-readiness)+.23*(1-health)+.19*returnMomentum-.26*commitment-.15*support
      +(rangePenalty*.54+dwellFade*.46+multiEnemy*.38)*coverScale+injuryRisk*.65-runRisk*1.2+timeValue*(.18+.22*coverAvail),
  };
}

/**
 * Continuous evaluation of whether to hold at a smoke edge, time the fade, or push through.
 * Keeps physical/game-rule invariants clean without hardcoding rigid wait locks.
 */
export function evaluateSmokeEdgeTradeoff(ctx: {
  expiringSoon: boolean;
  urgent: boolean;
  heardDefuseCharge: boolean;
  flashGo: boolean;
  freshBreachWindow: boolean;
  readyAllyForBreach: boolean;
  hp: number;
  ammoReady: boolean;
  blinded: number;
  isCarrier: boolean;
  smokePushTendency: number;
  decision: string;
  closeRangeAdvantage: number;
  waitAge: number;
  remaining: number;
  /** 0..1 team flood drive, and how many teammates (0..1, two or more is 1) are known to be going through this smoke. */
  teamFlood?: number;
  matesCrossing?: number;
}): { action: 'cross' | 'fade' | 'watch'; breachSupported: boolean; crossScore: number; waitScore: number } {
  if (ctx.urgent || ctx.heardDefuseCharge || ctx.flashGo) {
    return { action: 'cross', breachSupported: false, crossScore: 2, waitScore: 0 };
  }
  const canFightThrough = ctx.ammoReady && ctx.blinded < 0.2;
  const breachSupported = ctx.freshBreachWindow && ctx.readyAllyForBreach && ctx.hp >= 45 && canFightThrough;
  if (breachSupported) {
    return { action: 'cross', breachSupported: true, crossScore: 1.6, waitScore: 0.4 };
  }
  const healthFactor = clamp((ctx.hp - 35) / 55, 0, 1);
  const clockPressure = clamp((24 - ctx.remaining) / 18, 0, 1);
  const stallPressure = clamp((ctx.waitAge - 2.6) / 6.5, 0, 1);
  const pushDrive = canFightThrough && !ctx.isCarrier
    ? (ctx.smokePushTendency - 0.52) * 1.15
      + (ctx.decision === 'pressure' ? 0.14 : 0)
      + ctx.closeRangeAdvantage * 0.24
      + (ctx.readyAllyForBreach ? 0.26 : -0.18)
      + stallPressure * 0.34
      + clockPressure * 0.65
      + (ctx.teamFlood ?? 0) * (0.3 + 0.6 * (ctx.matesCrossing ?? 0))
      - (1 - healthFactor) * 0.45
    : -0.8;
  const waitScore = 0.56 + (ctx.expiringSoon ? 0.42 : 0) + (ctx.isCarrier ? 0.35 : 0) - clockPressure * 0.45;
  if (pushDrive > waitScore) {
    return { action: 'cross', breachSupported: false, crossScore: pushDrive, waitScore };
  }
  return { action: ctx.expiringSoon ? 'fade' : 'watch', breachSupported: false, crossScore: pushDrive, waitScore };
}

/**
 * What going through a smoke onto the site is worth over the player's best other approach. The cloud has to lie on the
 * walk and outlast it (`cover`), the team has to want to flood (`drive`), and each teammate known to be going
 * (`wave`, 0..1) makes it worth more; alone it rarely pays. Low health and an unready gun argue against it.
 */
export function evaluateSmokeFloodValue(ctx: { drive: number; cover: number; wave: number; health: number; ready: boolean; smokePushTendency: number }): number {
  return ctx.cover * (ctx.drive * (.75 + 1.05 * ctx.wave) + (ctx.smokePushTendency - .5) * .5)
    - .42 - (1 - ctx.health) * .6 - (ctx.ready ? 0 : .45);
}

/**
 * Continuous flank-timing release score: weighs fresh opposite-area distraction chaos, bomb/clock urgency,
 * hold dwell, and player lurk patience vs. initiative rather than a rigid fixed-timer lock.
 */
export function evaluateFlankReleaseScore(ctx: {
  alreadyTriggered: boolean;
  bombPlanted: boolean;
  remaining: number;
  freshOppositeChaos: boolean;
  armedAge: number;
  oppositePressure: number;
  lurkPatience: number;
  aggression: number;
}): { release: boolean; releaseScore: number; holdScore: number } {
  if (ctx.alreadyTriggered || ctx.bombPlanted || ctx.remaining < 24) {
    return { release: true, releaseScore: 2, holdScore: 0 };
  }
  const patience = clamp(ctx.lurkPatience, 0, 1);
  const dwell = clamp(ctx.armedAge / (5.5 + patience * 5.5), 0, 1.4);
  const clockUrgency = clamp((42 - ctx.remaining) / 24, 0, 1);
  const releaseScore = (ctx.freshOppositeChaos ? 1.25 : 0)
    + ctx.oppositePressure * 0.65
    + dwell * 0.92
    + clockUrgency * 0.85
    + ctx.aggression * 0.28;
  const holdScore = 0.62 + patience * 0.48 - ctx.oppositePressure * 0.25;
  return { release: releaseScore > holdScore, releaseScore, holdScore };
}

export function resolveSidePhase(attacking: boolean, planted: boolean): LiveSidePhase {
  if (attacking) return planted ? 't_postplant' : 't_preplant';
  return planted ? 'ct_postplant' : 'ct_preplant';
}

/**
 * Tell an operative what winning means right now via continuous action utilities,
 * without forcing scripted behaviors.
 */
export function evaluateSidePhaseBrief(ctx: {
  attacking: boolean;
  planted: boolean;
  remaining: number;
  alive: number;
  enemies: number;
  heardDefuse: boolean;
  saving: boolean;
  distanceToObjective: number;
  travelSeconds: number;
  defuseSeconds?: number;
  postPlantHunt?: number;
  postPlantHide?: number;
}): LiveSidePriorityBrief {
  const phase = resolveSidePhase(ctx.attacking, ctx.planted);

  if (phase === 't_preplant') {
    const travelUrgency = clamp((ctx.travelSeconds + 6) / Math.max(6, ctx.remaining), 0, 1.3);
    return {
      phase,
      goal: 'Deliver C4 to a site and plant safely',
      pressure: 0.5,
      prepare: 0.2,
      coordinate: 0,
      clockPlayValue: 0,
      travelUrgency,
    };
  }

  if (phase === 't_postplant') {
    if (ctx.heardDefuse) {
      return {
        phase,
        goal: 'Contest the active defuse immediately',
        pressure: 0.62,
        prepare: 0.12,
        coordinate: 0.22,
        clockPlayValue: 0,
        travelUrgency: clamp(0.65 + ctx.distanceToObjective / 22, 0.65, 1.3),
      };
    }
    const timeProgress = clamp((40 - ctx.remaining) / 40, 0, 1);
    const numbersComfort = clamp(0.5 + (ctx.alive - ctx.enemies) * 0.18, 0.15, 0.9);
    const personalityLean = ((ctx.postPlantHide ?? 0.5) - (ctx.postPlantHunt ?? 0.5)) * 0.32;
    const clockPlayValue = clamp(
      timeProgress * (0.58 + numbersComfort * 0.52) + personalityLean * 0.45,
      0,
      1,
    );
    return {
      phase,
      goal: 'Protect the planted bomb until detonation',
      pressure: clamp(0.32 - clockPlayValue * 0.16, 0.14, 0.36),
      prepare: clamp(0.34 + clockPlayValue * 0.2, 0.3, 0.56),
      coordinate: 0.22,
      clockPlayValue,
      travelUrgency: clamp((ctx.distanceToObjective - 14) / 24, 0, 0.9),
    };
  }

  if (phase === 'ct_preplant') {
    const clockPlayValue = clamp((1 - ctx.remaining / LIVE_ROUND_RULES.roundSeconds) * 0.4, 0, 0.4);
    return {
      phase,
      goal: 'Deny the plant across both sites',
      pressure: 0.05,
      prepare: 0.5,
      coordinate: 0,
      clockPlayValue,
      travelUrgency: 0,
    };
  }

  // ct_postplant
  if (ctx.saving) {
    return {
      phase,
      goal: 'Preserve high-value equipment beyond the blast radius',
      pressure: 0.05,
      prepare: 0.5,
      coordinate: 0,
      clockPlayValue: 0.85,
      travelUrgency: clamp((34 - ctx.distanceToObjective) / 22, 0, 1.2),
    };
  }
  const neededSec = ctx.travelSeconds + (ctx.defuseSeconds ?? 8) + 4;
  const distanceUrgency = clamp((ctx.distanceToObjective - 14) / 36, 0, 0.45);
  const travelUrgency = clamp(neededSec / Math.max(4, ctx.remaining) + distanceUrgency, 0, 1.4);
  return {
    phase,
    goal: 'Converge together and defuse before detonation',
    pressure: 0.38,
    prepare: 0.22,
    coordinate: 0.18,
    clockPlayValue: 0,
    travelUrgency,
  };
}

/**
 * Continuous Expected-Value comparison between retaking the planted bomb vs. preserving equipment.
 * Uses Lanchester's square law for manpower odds so even clutches (1v1/2v2/3v3), pistol rounds,
 * match point, and aggressive teams naturally fight while negative-EV gun rounds
 * naturally save.
 */
export function evaluateRetakeVsSaveEV(ctx: {
  alive: number;
  enemies: number;
  remaining: number;
  defuseSeconds: number;
  /** 0..1.15: mean surviving CT gear value relative to a full rifle buy (~$3000). */
  gearValueRatio: number;
  /** 1.0 normal round; >1.5 on pistol, half-end, or match point where saving loses the match/half. */
  roundStakes: number;
  economyPriority: number;
  aggression: number;
}): { pWin: number; retakeScore: number; saveScore: number; hopeless: boolean } {
  const slack = ctx.remaining - ctx.defuseSeconds;
  if (!Number.isFinite(ctx.defuseSeconds) || slack < 0) {
    return { pWin: 0, retakeScore: 0, saveScore: 12, hopeless: true };
  }
  const a2 = ctx.alive * ctx.alive;
  const e2 = ctx.enemies * ctx.enemies;
  const lanchester = a2 / Math.max(1, a2 + e2);
  const slackBonus = clamp((slack - 10) / 35, -0.18, 0.08);
  const pWin = clamp(lanchester * 0.92 + slackBonus, 0.03, 0.92);

  const stakes = Math.max(0.75, ctx.roundStakes);
  const gearAtRisk = clamp(ctx.gearValueRatio, 0, 1.12);
  const evenOrUpBonus = ctx.alive >= ctx.enemies ? 1.65 + Math.min(0.65, (ctx.alive - ctx.enemies) * 0.35) : 0;
  const retakeScore =
    2.96 +
    pWin * 4.40 * Math.min(1.5, stakes) +
    Math.min(1.2, Math.max(0, slack) / 15) +
    ctx.aggression * 1.1 +
    evenOrUpBonus;
  const saveScore =
    1.0 +
    ((1 - pWin) * gearAtRisk * (4.15 + ctx.economyPriority * 3.45)) / stakes;

  return { pWin, retakeScore, saveScore, hopeless: false };
}

/**
 * How outnumbered a side is (0 = even or ahead, toward 1 = hopeless), from Lanchester's square law over the
 * lawful player counts (own team and the kill feed). 4v5 ≈ .22, 3v5 ≈ .47, 2v4 = .6, 1v3 = .8, 1v4 ≈ .88.
 */
export function liveOutnumbered(alive: number, enemies: number): number {
  if (alive <= 0 || enemies <= 0) return 0;
  const lanchester = (alive * alive) / (alive * alive + enemies * enemies);
  return clamp((0.5 - lanchester) * 2, 0, 1);
}

/**
 * Continuous EV of pressing on toward a plant vs preserving weapons, for attackers before the plant.
 * Uses the same Lanchester odds as the retake model; the clock left after travel and the plant takes the
 * place of the defuse slack. Scaled to the attackers' tactical-opportunity scores (an execute is ~3–5), so
 * even rounds, eco rounds, pistol rounds and match points keep attacking while hopeless gun rounds save.
 */
export function evaluateAttackVsSaveEV(ctx: {
  alive: number;
  enemies: number;
  remaining: number;
  /** Seconds until the device can reach the closest reachable site (Infinity when it cannot). */
  travelSeconds: number;
  plantSeconds: number;
  utilityCount: number;
  /** 0..1.15: mean surviving T weapon value relative to a full rifle buy. */
  gearValueRatio: number;
  /** 1.0 normal round; >1.5 on pistol, half-end, or match point where saving loses the match/half. */
  roundStakes: number;
  economyPriority: number;
  aggression: number;
  /** Caller's save-calling tendency, 0..1 (0.5 neutral). */
  saveCalling?: number;
}): { pWin: number; saveScore: number; hopeless: boolean } {
  const margin = ctx.remaining - ctx.travelSeconds - ctx.plantSeconds;
  const a2 = ctx.alive * ctx.alive;
  const lanchester = a2 / Math.max(1, a2 + ctx.enemies * ctx.enemies);
  const gear = clamp(ctx.gearValueRatio, 0, 1.15);
  const stakes = Math.max(0.75, ctx.roundStakes);
  if (!Number.isFinite(margin) || margin < 0) {
    // No plant is possible: only eliminating every defender wins, and the defenders do not have to come out.
    return { pWin: 0, saveScore: 1.2 + 3.8 * (1 - lanchester) * Math.max(0.35, gear) / stakes, hopeless: true };
  }
  const clockOdds = clamp((margin - 12) / 30, -0.25, 0.08);
  const utilityOdds = Math.min(0.1, ctx.utilityCount * 0.02);
  const pWin = clamp(lanchester * 0.92 + utilityOdds + clockOdds, 0.02, 0.92);
  const saveLean = ((ctx.saveCalling ?? 0.5) - 0.5) * 1.6;
  // With a long clock, a man-down team still plays for a pick or information, and hiding that long is itself
  // risky; the pull to save grows as the clock runs down.
  const earlyRound = clamp((ctx.remaining - 35) / 45, 0, 1) * 1.4;
  const saveScore =
    -0.4 +
    ((1 - pWin) ** 2 * gear * (3.6 + ctx.economyPriority * 2.4 + saveLean)) / stakes -
    ctx.aggression * 0.6 -
    earlyRound;
  return { pWin, saveScore, hopeless: false };
}

/**
 * Continuous tactical value of the individual 'save' action inside evaluatePlayerAction().
 * Eliminates the binary legal:cannotReach ban so operatives always weigh survival/economy
 * against fighting based on their own gear, odds, HP, stakes, and DNA/personality.
 */
export function evaluateActionSaveValue(ctx: {
  attacking: boolean;
  planted: boolean;
  carryingBomb: boolean;
  teamCalledSave: boolean;
  defuseImpossible: boolean;
  alive: number;
  enemies: number;
  remaining: number;
  hp: number;
  weaponCost: number;
  isSniper: boolean;
  roundStakes: number;
  teamEconomy: number;
  savePreference: number;
  sniperPreservation: number;
  outnumberedRisk: number;
  exitFrag: number;
  seenEnemies: number;
}): number {
  if (ctx.defuseImpossible && !ctx.attacking && ctx.planted) {
    return 3.0 - (ctx.exitFrag - 0.5) * 0.35;
  }
  if (ctx.teamCalledSave && !ctx.attacking && ctx.planted) {
    return 2.65 + ctx.teamEconomy * 0.55 - (ctx.exitFrag - 0.5) * 0.35;
  }
  // The attackers' caller gave up the plant: weapons go home. Players who hunt exit frags (and an
  // already-visible fight) still weigh it, so a save is a strong pull, not an order that freezes the gun.
  // Cheap guns / carriers with clock left still weigh the $800/player team plant bonus.
  const gear = clamp(ctx.weaponCost / 3000, 0, 1.25);
  const plantObjectivePull =
    ctx.attacking && !ctx.planted && ctx.remaining > 14
      ? (ctx.carryingBomb ? 1.1 : 0.6) * (1 - Math.min(0.65, gear * 0.45)) * (0.65 + ctx.teamEconomy * 0.5)
      : 0;
  if (ctx.teamCalledSave && ctx.attacking && !ctx.planted) {
    return 2.45 + ctx.teamEconomy * 0.55 - (ctx.exitFrag - 0.5) * 0.35 - (ctx.seenEnemies > 0 ? 0.9 : 0) - plantObjectivePull * 0.65;
  }
  if (ctx.enemies <= 0) return -4.0;
  const a2 = ctx.alive * ctx.alive;
  const e2 = ctx.enemies * ctx.enemies;
  const disadvantage = clamp(1 - (a2 / Math.max(1, a2 + e2)) * 2, -0.5, 0.96);
  // Smooth hinge: even or mildly down rounds have negligible save EV; heavy numerical deficits raise it smoothly.
  const heavyDeficit = Math.max(0, disadvantage - 0.35);
  const lowClock = ctx.attacking && !ctx.planted ? clamp((38 - ctx.remaining) / 30, 0, 1) : 0;
  const lowHp = clamp((60 - ctx.hp) / 60, 0, 0.75);
  const sniperBias = ctx.isSniper && heavyDeficit > 0 ? (ctx.sniperPreservation - 0.45) * 1.15 : 0;
  const stakesPenalty = (Math.max(1, ctx.roundStakes) - 1) * 1.6;
  const bombPenalty = ctx.carryingBomb ? 2.2 : 0;
  const plantedT = ctx.attacking && ctx.planted ? 2.6 : 0;
  const activeFightPenalty = ctx.seenEnemies > 0 ? 1.1 : 0;

  return clamp(
    -3.6 +
      heavyDeficit * gear * (3.9 + ctx.teamEconomy * 1.85 + ctx.savePreference * 1.85) +
      lowClock * heavyDeficit * 2.2 +
      lowHp * heavyDeficit * 1.45 +
      sniperBias -
      plantObjectivePull -
      ctx.outnumberedRisk * 1.15 -
      stakesPenalty -
      bombPenalty -
      plantedT -
      activeFightPenalty,
    -4.0,
    3.0,
  );
}

/**
 * Continuous risk-vs-urgency decision for the T bomb carrier.
 * Compares the payoff of advancing directly to plant against the risk of leading into an
 * uncleared site without teammates ahead.
 */
export function evaluateCarrierAdvanceDecision(ctx: {
  remaining: number;
  distanceToSite: number;
  siteTravelSeconds: number;
  siteAlreadyEntered: boolean;
  alliesClearedAhead: boolean;
  packAvailable: boolean;
  leadMoving: boolean;
  /** 0..1 decaying activity of the lead (moving, shooting, peeking, preparing utility). Replaces `leadMoving` when
   *  given: a lead that pauses for a moment fades instead of flipping the carrier between advancing and packing. */
  leadActivity?: number;
  leadDistanceToSite: number;
  /** Extra walk time to the site through the proposed pack meeting point. */
  packDetourSeconds?: number;
  rotating: boolean;
  breaching: boolean;
  bombProtection: number;
  aggression: number;
  /** The carrier's previous choice and how strongly it is retained (decays with physical stall in the caller). */
  previousMode?: 'advance' | 'pack' | 'rally';
  retention?: number;
}): { mode: 'advance' | 'pack' | 'rally'; advanceScore: number; packScore: number } {
  const activity = clamp(ctx.leadActivity ?? (ctx.leadMoving ? 1 : 0), 0, 1);
  const clockUrgency = clamp((ctx.siteTravelSeconds + 9) / Math.max(4, ctx.remaining), 0, 1.5);
  const proximityGain = clamp((16 - ctx.distanceToSite) / 14, 0, 0.85);
  const entryAheadClose =
    ctx.packAvailable &&
    ctx.leadDistanceToSite < ctx.distanceToSite - 0.5 &&
    ctx.distanceToSite - ctx.leadDistanceToSite < 7.5;
  const packFlow = ctx.packAvailable ? 0.15 + 0.75 * activity : 0;
  const retention = Math.max(0, ctx.retention ?? 0);
  const packDetourCost = 0.75 * (1 - Math.exp(-Math.max(0, ctx.packDetourSeconds ?? 0) / 3.0));
  const unprotectedSolo =
    ctx.packAvailable &&
    !ctx.siteAlreadyEntered &&
    !ctx.alliesClearedAhead &&
    !ctx.rotating &&
    ctx.remaining > 24 &&
    (ctx.packDetourSeconds ?? 0) <= 5.5;
  const soloPenalty = unprotectedSolo ? 0.65 + ctx.bombProtection * 0.65 : 0;

  const advanceScore =
    0.35 +
    clockUrgency * 1.05 +
    proximityGain * 0.75 +
    (ctx.siteAlreadyEntered ? 1.4 : 0) +
    (ctx.alliesClearedAhead ? 1.0 : 0) +
    (ctx.rotating ? 0.85 : 0) +
    (ctx.breaching ? 0.45 : 0) +
    ctx.aggression * 0.65 -
    soloPenalty;

  const packScore = ctx.packAvailable
    ? (1 - Math.min(1, clockUrgency * 0.85)) *
        (0.55 + ctx.bombProtection * 0.75) *
        (0.45 + packFlow * 0.75) +
      (entryAheadClose ? 0.55 * activity : 0) +
      (unprotectedSolo ? 0.45 : 0) -
      (ctx.siteAlreadyEntered ? 1.2 : 0) -
      (ctx.alliesClearedAhead ? 0.65 : 0) -
      packDetourCost
    : -1;

  // Retention protects a movement in progress (advancing, or trailing a moving pack). A rally is a wait, not a
  // movement: retaining it kept carriers parked while the pack went on, and plants fell 72% -> 53% (2026-12-10).
  const heldAdvance = advanceScore + (ctx.previousMode === 'advance' ? retention : 0);
  const heldPack = packScore + (ctx.previousMode === 'pack' ? retention : 0);
  if (heldAdvance >= heldPack) {
    return { mode: 'advance', advanceScore, packScore };
  }
  const mode = activity >= 0.5 ? 'pack' : 'rally';
  return { mode, advanceScore, packScore };
}

/**
 * Continuous risk-vs-gain tradeoff for a CT considering expanding or wrapping a quiet lane.
 * Absorbs all former hard bans (time, HP, sniper, lane noise, man-advantage, sole site guard)
 * into one continuous utility comparison driven by lawful info + player/team identity.
 */
export function evaluateSiteCoverageTradeoff(ctx: {
  siteGuardsRemaining: number;
  homeStrength?: number;
  oppositeConfirmed: number;
  oppositeStrength: number;
  midStrength: number;
  advantage: number;
  alliesAlive: number;
  liveElapsed?: number;
  remaining?: number;
  hp?: number;
  isSniper?: boolean;
  aggressiveAwp?: number;
  teamStructure: number;
  actorInitiative: number;
  actorLurking: number;
  actorForward: number;
  isAnchor: boolean;
  otherSiteOrderActive?: boolean;
}): { shouldExpand: boolean; gain: number; risk: number } {
  const oppositeConfidence = clamp(
    ctx.oppositeConfirmed * 0.36 + Math.max(ctx.oppositeStrength, ctx.midStrength * 0.7) * 0.35,
    0,
    1,
  );
  const playerDrive =
    ctx.actorInitiative * 0.42 + ctx.actorLurking * 0.28 + ctx.actorForward * 0.3;
  const elapsedReadiness =
    ctx.liveElapsed !== undefined ? clamp((ctx.liveElapsed - 5) / 8, 0, 1) : 1;
  const gain =
    (0.28 + playerDrive * 0.62 + oppositeConfidence * 0.55 - (ctx.isAnchor ? 0.24 : 0)) *
    (0.35 + elapsedReadiness * 0.65);

  const homeNoiseRisk = (ctx.homeStrength ?? 0) * 2.2;
  const lowClockRisk =
    ctx.remaining !== undefined ? clamp((26 - ctx.remaining) / 14, 0, 1.2) : 0;
  const lowHpRisk = ctx.hp !== undefined ? clamp((52 - ctx.hp) / 36, 0, 0.9) : 0;
  // Aggressive AWPers can still push for info; passive AWPers strongly prefer holding angles.
  const sniperRisk = ctx.isSniper ? Math.max(0.15, 0.95 - (ctx.aggressiveAwp ?? 0.5) * 0.8) : 0;
  const manAdvRisk =
    ctx.advantage >= 2 && oppositeConfidence < 0.35 ? 0.65 + ctx.teamStructure * 0.35 : 0;
  const orderHoldRisk = ctx.otherSiteOrderActive && ctx.siteGuardsRemaining === 0 ? 0.85 * (0.4 + ctx.teamStructure * 0.8) : 0;

  let emptySiteRisk = 0.1;
  if (ctx.siteGuardsRemaining === 0) {
    const manAdvDiscipline = Math.max(0, ctx.advantage) * 0.28;
    const lowBodyPenalty = ctx.alliesAlive <= 3 ? 0.42 : 0;
    emptySiteRisk =
      (1 - oppositeConfidence * 0.68) * (0.85 + ctx.teamStructure * 0.75) +
      manAdvDiscipline +
      lowBodyPenalty;
  }

  const risk =
    emptySiteRisk + homeNoiseRisk + lowClockRisk + lowHpRisk + sniperRisk + manAdvRisk + orderHoldRisk;

  return { shouldExpand: gain > risk, gain, risk };
}

/**
 * Continuous objective urgency vs. local threat exposure for movement pace (sprint vs. walk)
 * and mobility weapon choice (knife vs. primary). Works identically for both T and CT sides.
 */
export function evaluateMovementUrgency(ctx: {
  objectiveUrgency: number;
  distanceToObjective: number;
  onEnemyHalf: boolean;
  nearestThreatDistance?: number;
  recentCombatAge: number;
  silentPreference: number;
  knifeMobility: number;
  weaponReadyTravel?: number;
  noiseMasked?: boolean;
  loudTeamFight?: boolean;
  inUnderpass?: boolean;
  isLurker?: boolean;
  isClutch?: boolean;
  clutchPatience?: number;
  clutchAggression?: number;
  uncertainty?: number;
  chokeProximity?: number;
  slowDrawPenalty?: number;
  inOwnDeepHalf?: boolean;
  longTravelLeg?: boolean;
  pairedNearEntry?: boolean;
  decision?: string;
  /** 0..1 continuous team/IGL round pace (slow default ~0.2, balanced ~0.5, fast rush/breach ~0.9). */
  roundTempo?: number;
  /** 0..1 urgency to reach an early control/positioning spot before the opponent. */
  earlyRaceUrgency?: number;
  /** 0..1 physical safety margin before any opponent could arrive from enemy spawn. */
  safeKnifeWindow?: number;
}): { preferSprint: boolean; preferKnife: boolean; threatRisk: number; stealthScore: number; sprintScore: number } {
  const earlyRace = clamp(ctx.earlyRaceUrgency ?? 0, 0, 1);
  const safeKnife = clamp(ctx.safeKnifeWindow ?? 0, 0, 1);
  const proximityThreat =
    ctx.nearestThreatDistance !== undefined
      ? clamp(1 - ctx.nearestThreatDistance / 26, 0, 0.85)
      : 0;
  const objectiveZoneRisk = clamp(1 - ctx.distanceToObjective / 26, 0, 0.65);
  const combatRisk = ctx.recentCombatAge < 4 ? clamp(1 - ctx.recentCombatAge / 4, 0, 0.85) : 0;
  // Risk from where the player stands (half, objective, unchecked space, chokes) versus risk from known opponents.
  const positionalRisk =
    (ctx.onEnemyHalf ? 0.38 : 0) +
    objectiveZoneRisk * 0.72 +
    (ctx.uncertainty ?? 0) * 0.35 +
    (ctx.chokeProximity ?? 0) * 0.45;
  const threatRisk = clamp(positionalRisk + proximityThreat + combatRisk, 0, 1.8);

  // Sprint vs. Stealth continuous scores (IGL round tempo, footstep acoustic exposure, and local sound masking).
  const tempo = clamp(ctx.roundTempo ?? 0.5, 0, 1);
  const acousticExposure =
    (ctx.nearestThreatDistance !== undefined ? clamp(1 - ctx.nearestThreatDistance / 24, 0, 1) * 0.55 : 0) +
    (ctx.chokeProximity ?? 0) * 0.42 +
    (ctx.uncertainty ?? 0) * 0.34;
  const noiseScale = ctx.noiseMasked ? 0.22 : ctx.loudTeamFight ? 0.38 : 1;
  const stealthValue =
    noiseScale *
    (1 - earlyRace * 0.62) *
    (1.22 - tempo * 0.78) *
    (0.24 +
      threatRisk * 0.48 +
      acousticExposure * 0.62 +
      ctx.silentPreference * 0.32 +
      (ctx.isLurker && !ctx.inOwnDeepHalf ? 0.38 : 0) +
      (ctx.inUnderpass ? 0.42 : 0) +
      (ctx.isClutch ? ((ctx.clutchPatience ?? 0.5) - (ctx.clutchAggression ?? 0.5)) * 0.45 + 0.24 : 0) +
      (ctx.decision === 'prepare' || ctx.decision === 'probe' ? 0.18 : 0));

  const sprintValue =
    ctx.objectiveUrgency * 0.92 +
    earlyRace * 1.05 +
    (tempo - 0.5) * 1.15 +
    (ctx.inOwnDeepHalf && !ctx.onEnemyHalf ? 0.44 : 0) +
    (ctx.recentCombatAge < 2.0 ? 0.52 : 0) +
    (ctx.loudTeamFight ? 0.22 : 0) +
    (1 - ctx.silentPreference) * 0.14;

  const preferSprint = sprintValue >= stealthValue;

  // Knife mobility vs. Gun readiness continuous scores (unseen chokes & uncleared space demand gun up).
  const safeDeepOwnHalf = ctx.inOwnDeepHalf && !ctx.onEnemyHalf && (ctx.chokeProximity ?? 0) < 0.2;
  // Positional risk needs an opponent who could be there: a safe window (no opponent can reach the run in time) cancels
  // most of it. Known opponents keep their full weight.
  const effectiveKnifeRisk = clamp(
    positionalRisk * (1 - safeKnife * 0.9) + proximityThreat + combatRisk,
    0,
    1.8,
  );
  const knifeValue =
    ctx.objectiveUrgency * 0.56 +
    (ctx.longTravelLeg ? 0.22 : 0) +
    (safeDeepOwnHalf ? 0.34 : 0) +
    safeKnife * 0.78 +
    earlyRace * 0.25 +
    ctx.knifeMobility * 0.28 -
    (ctx.slowDrawPenalty ?? 0) * 0.32 -
    (ctx.pairedNearEntry ? 0.65 : 0) -
    (ctx.isLurker ? 0.32 : 0);

  const gunReadinessValue =
    0.7 +
    effectiveKnifeRisk * 0.85 +
    (ctx.weaponReadyTravel ?? 0.5) * 0.25 +
    (ctx.decision === 'prepare' ? 0.22 : 0);

  const preferKnife =
    ctx.recentCombatAge > 3.5 &&
    proximityThreat < 0.15 &&
    knifeValue > gunReadinessValue;

  return { preferSprint, preferKnife, threatRisk, stealthScore: stealthValue, sprintScore: sprintValue };
}

/**
 * Continuous Stay-and-Fight vs. Disengage-to-Cover tradeoff replacing hardcoded HP/enemy cutoffs.
 */
export function evaluateCombatCoverTradeoff(ctx: {
  hp: number;
  ammo: number;
  reloading: boolean;
  duelOpen: boolean;
  duelCommitScore: number;
  seenCount: number;
  knownNearby: number;
  underFireFresh: boolean;
  pinnedUnderFire: boolean;
  recentDamageAge: number;
  directNearThreat: boolean;
  timePressure: number;
  contestingDefuse: boolean;
  postPlantDefending: boolean;
  decision: string;
  positioningSkill: number;
  outnumberedRisk: number;
  postShotReposition: number;
  engagementShots: number;
  lastShotAge: number;
  acquiredAge: number;
}): { takeCover: boolean; coverScore: number; fightScore: number } {
  if (ctx.contestingDefuse) return { takeCover: false, coverScore: 0, fightScore: 3 };
  // Physical ammo emptiness / active reload strongly favors breaking sight.
  const reloadNeed = ctx.reloading || ctx.ammo === 0 ? 2.4 : 0;
  const hpPressure = clamp((65 - ctx.hp) / 48, 0, 1.35) * (ctx.recentDamageAge < 2.4 || ctx.underFireFresh ? 1.15 : 0.45);
  const multiThreat =
    (Math.max(0, ctx.seenCount - 1) * 0.85 + Math.max(0, ctx.knownNearby - 1) * 0.35) *
    (0.55 + ctx.positioningSkill * 0.55) *
    (1.25 - ctx.outnumberedRisk * 0.65);
  const pinnedPressure = ctx.pinnedUnderFire && !ctx.duelOpen ? 0.85 : ctx.underFireFresh && !ctx.duelOpen ? 0.45 : 0;
  const prepareLean = !ctx.postPlantDefending && ctx.decision === 'prepare' && !ctx.duelOpen && (ctx.directNearThreat || ctx.underFireFresh) ? 0.42 : 0;
  const postShotDuck =
    ctx.engagementShots >= 2 && ctx.lastShotAge < 1.2 && ctx.acquiredAge > 0.6
      ? (ctx.postShotReposition - 0.5) * 1.1
      : 0;

  const coverScore = reloadNeed + hpPressure + multiThreat + pinnedPressure + prepareLean + Math.max(0, postShotDuck);

  const fightScore =
    0.88 +
    (ctx.duelOpen ? 0.65 : 0) +
    ctx.duelCommitScore * 1.15 +
    ctx.timePressure * 1.45 +
    (ctx.postPlantDefending ? 0.35 : 0) +
    ctx.outnumberedRisk * 0.45;

  return { takeCover: coverScore > fightScore, coverScore, fightScore };
}

/**
 * Continuous Wait-for-Trade-Partner / Incoming-Site-Smoke vs. Take-Space-Now evaluation for the entry player.
 * Lets disciplined entries pause briefly behind cover while a teammate's site smoke is prepping or flying
 * (instead of dry-swinging across an open bridge right before the smoke blooms), while aggressive entries
 * or tight round clocks can still push immediately.
 */
export function evaluateEntryWaitTradeoff(ctx: {
  remaining: number;
  /** Forecast seconds until the trading partner can reach this player (route time plus time held up). */
  partnerSeconds: number;
  /** How far that forecast can be relied on, 0..1 (P14 `forecastTeammate`); default 1. Waiting for a trader whose
   *  arrival cannot be predicted is worth less. */
  partnerConfidence?: number;
  entryWaited: number;
  synchronizedPeek: number;
  playDiscipline: number;
  sacrificialEntry: number;
  executing: boolean;
  /** Seconds until a teammate's staging/prepping/in-flight smoke in this area blooms (undefined when none). */
  smokeIncomingSec?: number;
  /** 0..1 player early-aggression tendency (high values favor dry-swinging; low values wait for smoke). */
  earlyAggression?: number;
}): { shouldWait: boolean; waitScore: number; goScore: number; waitingForSmoke: boolean } {
  const clockUrgency = clamp((38 - ctx.remaining) / 22, 0, 1.5);
  // 1.5 s and 3 s are the old 6 m and 12 m at run speed.
  const separation = clamp((ctx.partnerSeconds - 1.5) / 3, 0, 1.2);
  const patience = ctx.synchronizedPeek * 0.5 + ctx.playDiscipline * 0.3 + (1 - ctx.sacrificialEntry) * 0.2;
  const traderWait = separation * (0.55 + patience * 0.95) * clamp(ctx.partnerConfidence ?? 1, 0, 1) - ctx.entryWaited * 0.22;
  const smokeIncoming = ctx.smokeIncomingSec !== undefined && Number.isFinite(ctx.smokeIncomingSec)
    && ctx.smokeIncomingSec >= 0 && ctx.smokeIncomingSec <= 6.0;
  const aggro = clamp(ctx.earlyAggression ?? 0.5, 0, 1);
  const smokeImminence = smokeIncoming ? Math.exp(-Math.max(0, ctx.smokeIncomingSec! - 0.5) / 3.8) : 0;
  const smokeWait = smokeIncoming
    ? smokeImminence * (0.98 + patience * 0.92 - aggro * 0.42 + (ctx.executing ? 0.52 : 0)) - ctx.entryWaited * 0.18
    : -1;
  const waitScore = Math.max(traderWait, smokeWait);
  const goScore = 0.68 + clockUrgency * 1.15 + (ctx.executing ? 0.65 : 0) + ctx.sacrificialEntry * 0.45 + (smokeIncoming ? (aggro - 0.5) * 0.35 : 0);
  const shouldWait = waitScore > goScore;
  return { shouldWait, waitScore, goScore, waitingForSmoke: shouldWait && smokeWait >= traderWait };
}

/**
 * Continuous 3-way post-plant T posture evaluation:
 * - 'play_time': tuck into cover near bomb and force CT to tap/stick defuse
 * - 'crossfire': hold active site crossfire angle
 * - 'contest': swing/rush to stop a defuse or punish a close retaker
 */
export function evaluatePostPlantPosture(ctx: {
  heardDefuse: boolean;
  defuseStick: boolean;
  bombSmoked: boolean;
  meleeRush: boolean;
  spamSmoke: boolean;
  clockPlayValue: number;
  allies: number;
  enemies: number;
  remaining: number;
  distanceToBomb: number;
  hasSightlineToBomb: boolean;
  ammo: number;
  postPlantHunt: number;
  postPlantHide: number;
}): { posture: 'contest' | 'play_time' | 'crossfire'; scores: Record<'contest' | 'play_time' | 'crossfire', number> } {
  if (ctx.meleeRush) {
    return { posture: 'contest', scores: { contest: 3, play_time: 0, crossfire: 0 } };
  }
  const manAdv = ctx.allies - ctx.enemies;
  const closeBomb = clamp((16 - ctx.distanceToBomb) / 14, 0, 1);
  const contestScore = ctx.heardDefuse
    ? 1.05 +
      (ctx.defuseStick ? 0.9 : 0) +
      (ctx.bombSmoked ? 0.55 : 0) +
      (!ctx.hasSightlineToBomb ? 0.45 : 0) +
      (ctx.ammo <= 3 ? 0.35 : 0) +
      closeBomb * 0.45 +
      (ctx.postPlantHunt - 0.5) * 0.35 -
      (manAdv > 0 && ctx.remaining > 10 && !ctx.defuseStick ? 0.75 : 0)
    : -1;

  const playTimeScore = ctx.heardDefuse
    ? -1
    : ctx.clockPlayValue * 1.65 +
      (ctx.postPlantHide - ctx.postPlantHunt) * 0.35 +
      (manAdv >= 0 ? 0.15 : 0);

  const crossfireScore =
    0.88 +
    (ctx.heardDefuse && manAdv > 0 && !ctx.defuseStick ? 0.85 : 0) +
    (ctx.postPlantHunt - 0.5) * 0.25 +
    (ctx.hasSightlineToBomb ? 0.15 : 0);

  const scores = { contest: contestScore, play_time: playTimeScore, crossfire: crossfireScore };
  const posture: 'contest' | 'play_time' | 'crossfire' =
    contestScore >= playTimeScore && contestScore >= crossfireScore
      ? 'contest'
      : playTimeScore >= crossfireScore
        ? 'play_time'
        : 'crossfire';
  return { posture, scores };
}

export type LiveGrenadeKind = 'smoke' | 'flash' | 'he' | 'incendiary';
export interface LiveUtilityCandidate {
  readonly id: string;
  readonly score: number;
  /** The grenade the candidate spends; candidates that serve the team's own plan (lineup assignments) leave it out. */
  readonly kind?: LiveGrenadeKind;
  readonly execute: () => string | undefined;
}

/**
 * Replaces top-to-bottom utility waterfalls: compares all generated lawful utility candidates
 * against keeping the primary weapon ready, executing the highest-value action. P13: a candidate that spends a
 * grenade is charged `reserve(kind)`, what that grenade is worth kept for the team's pending plan.
 */
export function selectBestUtilityCandidate(
  candidates: readonly LiveUtilityCandidate[],
  keepWeaponScore: number,
  reserve?: (kind: LiveGrenadeKind) => number,
): string | undefined {
  if (!candidates.length) return undefined;
  const charges = new Map<LiveGrenadeKind, number>();
  const net = (cand: LiveUtilityCandidate) => {
    if (!cand.kind || !reserve) return cand.score;
    let charge = charges.get(cand.kind);
    if (charge === undefined) { charge = reserve(cand.kind); charges.set(cand.kind, charge); }
    return cand.score - charge;
  };
  const sorted = candidates.map(cand => ({ cand, score: net(cand) })).sort((a, b) => b.score - a.score);
  for (const { cand, score } of sorted) {
    if (score <= keepWeaponScore) return undefined;
    const result = cand.execute();
    if (result) return result;
  }
  return undefined;
}

/**
 * Continuous tactical trade / crossfire / double-swing evaluation based on real time-to-angle
 * (sightline or walking ETA), weapon range fit, health, and player tendencies — replacing blind
 * Euclidean proximity cutoffs (`distance < 12/16/18`).
 */
export function evaluateTradeResponse(ctx: {
  etaSeconds: number;
  hasDirectSightline: boolean;
  weaponRangeFit: number;
  hp: number;
  pairedWithVictim: boolean;
  sameSector: boolean;
  isAnchorHoldingOtherThreat: boolean;
  tradingSkill: number;
  synchronizedPeek: number;
  aggression: number;
  playDiscipline: number;
  victimDied: boolean;
}): { shouldRespond: boolean; score: number; holdScore: number } {
  if (!ctx.hasDirectSightline && (!Number.isFinite(ctx.etaSeconds) || ctx.etaSeconds > 3.6)) {
    return { shouldRespond: false, score: 0, holdScore: 2 };
  }
  const timeFeasibility = ctx.hasDirectSightline
    ? 1.12
    : Math.exp(-Math.max(0, ctx.etaSeconds) / (ctx.victimDied ? 2.45 : 1.75));
  const readiness = clamp(ctx.hp / 80, 0.30, 1.08) * (0.48 + clamp(ctx.weaponRangeFit, 0, 1) * 0.62);
  const score =
    (ctx.hasDirectSightline ? 0.48 : 0) +
    timeFeasibility * 1.48 * readiness +
    (ctx.pairedWithVictim ? 0.62 : 0) +
    (ctx.sameSector ? 0.32 : 0) +
    clamp(ctx.tradingSkill, 0, 1) * 0.36 +
    clamp(ctx.synchronizedPeek, 0, 1) * 0.26 +
    clamp(ctx.aggression, 0, 1) * 0.16 +
    (ctx.victimDied ? 0.42 : 0);
  const holdScore =
    0.86 +
    (ctx.isAnchorHoldingOtherThreat ? 0.85 : 0) +
    clamp(ctx.playDiscipline, 0, 1) * 0.18 -
    (ctx.pairedWithVictim ? 0.28 : 0);
  return { shouldRespond: score > holdScore, score, holdScore };
}

/**
 * Continuous live-contact utility vs. gunfight decision replacing the hardcoded proximity flash
 * (`nearby.length >= 1 && distance(p, a) < 10`). Allows solo pop-flashes behind cover, tactical
 * team flashes based on angle/intent, and range-disadvantage crossing smokes while keeping
 * open-ground gunfights committed to the rifle.
 */
export function evaluateContactUtilityChoice(ctx: {
  hasFlash: boolean;
  hasSmoke: boolean;
  exposedToTarget: boolean;
  coverNearby: boolean;
  targetDistance: number;
  weaponRangeFit: number;
  hp: number;
  targetHp: number;
  targetBlinded: boolean;
  carryingBomb: boolean;
  postPlantRetake: boolean;
  allyCanCapitalize: boolean;
  selfFlash: number;
  popFlashPreference: number;
  visionDenial: number;
  utilityExecution: number;
  duelCommitment: number;
  /** 0..1 what delaying the opponents is worth (see `evaluateLiveContactPosition`). */
  timeValue?: number;
}): { choice: 'fight' | 'flash' | 'smoke'; scores: Record<'fight' | 'flash' | 'smoke', number> } {
  const rangeDisadvantage = clamp(1 - ctx.weaponRangeFit, 0, 1);
  const coverSafety = !ctx.exposedToTarget ? 0.85 : ctx.coverNearby ? 0.35 : -0.75;
  const fightScore =
    1.18 +
    clamp(ctx.duelCommitment, 0, 1) * 1.15 +
    clamp(ctx.weaponRangeFit, 0, 1) * 0.52 +
    (ctx.exposedToTarget && !ctx.coverNearby ? 0.72 : 0) +
    (ctx.targetHp <= 35 ? 0.55 : 0);

  const flashScore =
    ctx.hasFlash && !ctx.targetBlinded && ctx.targetDistance >= 6.5 && ctx.targetDistance <= 28
      ? 0.52 +
        coverSafety +
        rangeDisadvantage * 0.62 +
        (ctx.allyCanCapitalize ? 0.52 : 0) +
        clamp(ctx.selfFlash, 0, 1) * 0.42 +
        clamp(ctx.popFlashPreference, 0, 1) * 0.32 +
        clamp(ctx.utilityExecution, 0, 1) * 0.22 +
        (ctx.hp >= 48 ? 0.15 : -0.25)
      : -1;

  const smokeScore =
    ctx.hasSmoke && ctx.targetDistance >= 8
      ? 0.42 +
        coverSafety * 0.55 +
        rangeDisadvantage * 0.88 +
        (ctx.hp < 58 ? (58 - ctx.hp) / 65 : 0) +
        (ctx.carryingBomb ? 0.55 : 0) +
        (ctx.postPlantRetake ? 0.35 : 0) +
        clamp(ctx.visionDenial, 0, 1) * 0.34 +
        clamp(ctx.utilityExecution, 0, 1) * 0.18 +
        clamp(ctx.timeValue ?? 0, 0, 1) * 0.7
      : -1;

  const scores = { fight: fightScore, flash: flashScore, smoke: smokeScore };
  const choice: 'fight' | 'flash' | 'smoke' =
    flashScore > fightScore && flashScore >= smokeScore
      ? 'flash'
      : smokeScore > fightScore
        ? 'smoke'
        : 'fight';
  return { choice, scores };
}

/**
 * Continuous trade-spacing vs. independent lane/split positioning tradeoff replacing the
 * hardcoded `distance(p, front) < 16` conga-line follow override.
 */
export function evaluateFollowVsSpread(ctx: {
  isPairedEntry: boolean;
  isTradeDuty?: boolean;
  frontActive: boolean;
  /** 0..1 decaying activity of the teammate in front; replaces `frontActive` when given. */
  frontActivity?: number;
  sameLaneAlignment: number;
  routeGapSeconds: number;
  crowdingAtFront: number;
  selectedIsSplitOrFlank: boolean;
  executing: boolean;
  currentlyFollowing?: boolean;
  tradingSkill: number;
  packSpacing: number;
  coordination: number;
  soloInitiative: number;
  freedom: number;
}): { follow: boolean; followScore: number; spreadScore: number } {
  if (!Number.isFinite(ctx.routeGapSeconds) || ctx.routeGapSeconds > 4.2) {
    return { follow: false, followScore: 0, spreadScore: 2 };
  }
  const laneMatch = clamp((ctx.sameLaneAlignment + 0.15) / 1.15, 0, 1);
  const gapFit = Math.exp(-Math.max(0, ctx.routeGapSeconds - 0.6) / 2.2);
  const followContinuity = ctx.currentlyFollowing && ctx.crowdingAtFront <= 1 && ctx.routeGapSeconds <= 3.4 ? 0.34 : 0;
  const followScore =
    (ctx.isPairedEntry ? 0.92 : ctx.isTradeDuty ? 0.54 : 0.24) +
    clamp(ctx.frontActivity ?? (ctx.frontActive ? 1 : 0), 0, 1) * 0.30 +
    laneMatch * 0.60 +
    gapFit * 0.48 +
    (ctx.executing ? 0.32 : 0) +
    followContinuity +
    clamp(ctx.tradingSkill, 0, 1) * 0.34 +
    clamp(ctx.packSpacing, 0, 1) * 0.24 +
    clamp(ctx.coordination, 0, 1) * 0.20 -
    ctx.crowdingAtFront * 0.72;
  const spreadScore =
    0.90 +
    (ctx.selectedIsSplitOrFlank ? 0.58 : 0) +
    ctx.crowdingAtFront * 0.44 +
    clamp(ctx.soloInitiative, 0, 1) * 0.40 +
    clamp(ctx.freedom, 0, 1) * 0.24 -
    (ctx.isPairedEntry ? 0.28 : 0);
  return { follow: followScore > spreadScore, followScore, spreadScore };
}

/**
 * Continuous valuation of throwing a concealment / crossing smoke to hide movement (Mid take,
 * rotation, split, or choke crossing) across a watched or unchecked sightline. Works for any
 * weapon class (riflers, AWPers, SMGs, pistols) using only lawful information, attributes, and
 * player tendencies — never a rigid gate.
 */
export function evaluateConcealmentSmokeScore(ctx: {
  moving: boolean;
  attacking: boolean;
  liveElapsed: number;
  laneRange: number;
  rangeDisadvantage: number;
  enemyLongThreat: number;
  uncheckedUncertainty: number;
  crossingExposure: number;
  teammatesCrossing: number;
  utilitySkill: number;
  positioningSkill: number;
  visionDenial: number;
  intentConcealment: number;
  exposureMinimization: number;
  openingUtility: number;
  earlyAggression: number;
  conservationPull: number;
}): { score: number; shouldSmoke: boolean } {
  if (!ctx.moving || ctx.laneRange < 14) {
    return { score: -1, shouldSmoke: false };
  }
  const earlyPhase = clamp(1 - ctx.liveElapsed / 32, 0, 1);
  const sightSpan = clamp((ctx.laneRange - 14) / 20, 0, 1);
  const concealmentDrive =
    clamp(ctx.visionDenial, 0, 1) * 0.34 +
    clamp(ctx.intentConcealment, 0, 1) * 0.30 +
    clamp(ctx.exposureMinimization, 0, 1) * 0.22 +
    earlyPhase * clamp(ctx.openingUtility, 0, 1) * 0.22;
  const skillAwareness =
    clamp(ctx.utilitySkill, 0, 1) * 0.34 +
    clamp(ctx.positioningSkill, 0, 1) * 0.24;
  const groupPayoff = Math.min(0.32, Math.max(0, ctx.teammatesCrossing) * 0.14);
  const dryDuelLean = (clamp(ctx.earlyAggression, 0, 1) - 0.5) * (0.42 + earlyPhase * 0.36);
  const score =
    -0.18 +
    clamp(ctx.crossingExposure, 0, 1.2) * 0.44 +
    clamp(ctx.uncheckedUncertainty, 0, 1) * (0.28 + sightSpan * 0.22) +
    clamp(ctx.rangeDisadvantage, 0, 1) * 0.78 +
    clamp(ctx.enemyLongThreat, 0, 1) * 0.46 +
    concealmentDrive +
    skillAwareness +
    groupPayoff +
    (ctx.attacking && earlyPhase > 0.25 ? 0.14 : 0) -
    dryDuelLean -
    Math.max(0, ctx.conservationPull);
  return { score, shouldSmoke: score > 0.98 };
}
