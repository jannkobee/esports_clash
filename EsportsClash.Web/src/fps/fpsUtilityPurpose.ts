import type {LiveGrenadeKind} from './fpsLiveGrenades.ts';

/**
 * Why a grenade is thrown. Utility exists to accomplish a tactical intention, not to be consumed:
 * each throw records the objective it serves, one primary purpose and any secondary purposes, and is
 * judged afterwards against that purpose (docs/fps-utility-purposes-20261117.md, owner reference).
 * Purposes are descriptive and decision-side only; they never change aim, spread, damage or reaction.
 */
export type FpsUtilityPurpose =
  // Control
  | 'VISION_DENIAL' | 'AREA_DENIAL' | 'MAP_CONTROL' | 'CHOKE_CONTROL' | 'TERRITORY_RECOVERY'
  // Protection
  | 'CROSSING_PROTECTION' | 'ENTRY_SUPPORT' | 'TEAMMATE_PROTECTION' | 'RETREAT_PROTECTION' | 'ANTI_AWP' | 'ANTI_RUSH' | 'ANTI_AGGRESSION' | 'ANTI_ECO'
  // Combat
  | 'ENEMY_BLINDING' | 'ENEMY_DISPLACEMENT' | 'ENEMY_DAMAGE' | 'ENEMY_FINISHING' | 'ENEMY_ISOLATION' | 'CROSSFIRE_DISRUPTION' | 'TRADE_DENIAL' | 'ENGAGEMENT_PREPARATION'
  // Information
  | 'INFORMATION_GATHERING' | 'INFORMATION_DENIAL' | 'DECEPTION' | 'DISTRACTION' | 'REACTION_TESTING' | 'ROTATION_MANIPULATION'
  // Timing
  | 'DELAY' | 'TEMPO_DISRUPTION' | 'TIMING_ADVANTAGE' | 'REINFORCEMENT_DENIAL' | 'ROTATION_PROTECTION'
  // Objective
  | 'EXECUTE_SUPPORT' | 'RETAKE_SUPPORT' | 'PLANT_PROTECTION' | 'PLANT_DENIAL' | 'DEFUSE_PROTECTION' | 'DEFUSE_DENIAL' | 'BOMB_RECOVERY' | 'BOMB_RECOVERY_DENIAL' | 'POST_PLANT_CONTROL'
  // Counter-utility
  | 'SMOKE_CLEARING' | 'FIRE_EXTINGUISHING' | 'UTILITY_BAITING' | 'UTILITY_EXHAUSTION'
  // Economy
  | 'EQUIPMENT_RECOVERY' | 'EQUIPMENT_DENIAL' | 'SAVE_PROTECTION' | 'HUNT_SUPPORT';

/** Round phases from the reference's side/phase tables (T and CT share the names that apply to them). */
export type FpsUtilityRoundPhase = 'opening' | 'default' | 'mid-round' | 'pre-execute' | 'execute' | 'post-plant' | 'retake' | 'clutch' | 'save' | 'post-round';

export interface FpsUtilityIntent {
  grenade: LiveGrenadeKind;
  objective: string;
  primary: FpsUtilityPurpose;
  secondary: FpsUtilityPurpose[];
  phase: FpsUtilityRoundPhase;
}

/** What the thrower lawfully knows when deciding to throw (own team's information only). */
export interface FpsUtilityThrowContext {
  kind: LiveGrenadeKind;
  attacking: boolean;
  phase: FpsUtilityRoundPhase;
  /** The planned smoke this throw belongs to, if any. */
  plannedSmoke?: 'opening' | 'execute' | 'control';
  /** A believed (seen/reported) enemy within a few metres of the target. */
  enemyAtTarget: boolean;
  sniperAtTarget: boolean;
  lowHpEnemyAtTarget: boolean;
  /** A teammate is about to take a fight through/near the target. */
  teammateEngaging: boolean;
  retreating: boolean;
  fireAtTarget: boolean;
  enemySmokeAtTarget: boolean;
  bombNearTarget: boolean;
  /** Heard or seen: an opponent working the device (plant or defuse). */
  opponentOnObjective: boolean;
  /** This team is working the device near the target. */
  ownTeamOnObjective: boolean;
  wonRound?: boolean;
}

const intent = (ctx: FpsUtilityThrowContext, objective: string, primary: FpsUtilityPurpose, ...secondary: (FpsUtilityPurpose | false)[]): FpsUtilityIntent =>
  ({grenade: ctx.kind, objective, primary, secondary: [...new Set(secondary.filter((s): s is FpsUtilityPurpose => !!s && s !== primary))], phase: ctx.phase});

/** Read the purpose of a throw from the situation that produced it. A grenade may serve several purposes. */
export function classifyFpsUtilityThrow(ctx: FpsUtilityThrowContext): FpsUtilityIntent {
  const {kind, attacking: t} = ctx;
  if (ctx.phase === 'post-round') {
    return ctx.wonRound ? intent(ctx, 'Punish players saving equipment', 'HUNT_SUPPORT', kind === 'he' && 'ENEMY_DAMAGE')
      : intent(ctx, 'Preserve equipment for the next round', 'SAVE_PROTECTION', kind === 'smoke' ? 'VISION_DENIAL' : kind === 'flash' && 'ENEMY_BLINDING');
  }
  if (kind === 'smoke') {
    if (ctx.fireAtTarget) return intent(ctx, 'Put out the fire blocking the route', 'FIRE_EXTINGUISHING', 'TERRITORY_RECOVERY');
    if (ctx.retreating) return intent(ctx, 'Break sight while falling back', 'RETREAT_PROTECTION', 'VISION_DENIAL');
    if (ctx.phase === 'post-plant' && ctx.bombNearTarget) return t ? intent(ctx, 'Hide the device and split the retake', 'POST_PLANT_CONTROL', 'INFORMATION_DENIAL', 'ENEMY_ISOLATION')
      : intent(ctx, 'Cover the defuse', ctx.ownTeamOnObjective ? 'DEFUSE_PROTECTION' : 'RETAKE_SUPPORT', 'VISION_DENIAL');
    if (ctx.phase === 'retake') return intent(ctx, 'Isolate post-plant positions for the retake', 'RETAKE_SUPPORT', 'ENEMY_ISOLATION', 'CROSSFIRE_DISRUPTION');
    if (t && ctx.ownTeamOnObjective) return intent(ctx, 'Conceal the plant', 'PLANT_PROTECTION', 'VISION_DENIAL');
    if (ctx.plannedSmoke === 'execute') return intent(ctx, 'Block defensive positions for the site hit', 'EXECUTE_SUPPORT', 'VISION_DENIAL', ctx.sniperAtTarget && 'ANTI_AWP', 'CROSSFIRE_DISRUPTION', 'REINFORCEMENT_DENIAL');
    if (ctx.plannedSmoke === 'opening') return t ? intent(ctx, 'Take early map control without an opening pick', 'MAP_CONTROL', 'CROSSING_PROTECTION', ctx.sniperAtTarget && 'ANTI_AWP', 'VISION_DENIAL')
      : intent(ctx, 'Discourage an early push through the choke', 'ANTI_RUSH', 'VISION_DENIAL', 'DELAY', 'CHOKE_CONTROL', 'INFORMATION_DENIAL');
    if (ctx.plannedSmoke === 'control') return t ? intent(ctx, 'Cross the contested lane', 'CROSSING_PROTECTION', 'MAP_CONTROL', 'VISION_DENIAL')
      : intent(ctx, 'Stall the push through the middle', 'DELAY', 'ANTI_RUSH', 'VISION_DENIAL', 'CHOKE_CONTROL');
    if (ctx.sniperAtTarget) return intent(ctx, 'Take the sniper\'s angle away', 'ANTI_AWP', 'VISION_DENIAL', 'CROSSING_PROTECTION');
    if (ctx.enemyAtTarget) return t ? intent(ctx, 'Cut a defender off from support', 'ENEMY_ISOLATION', 'VISION_DENIAL', 'CROSSFIRE_DISRUPTION')
      : intent(ctx, 'Buy time until help arrives', 'DELAY', 'VISION_DENIAL', 'ANTI_RUSH');
    return intent(ctx, 'Deny sight of the area', 'VISION_DENIAL', t ? 'CROSSING_PROTECTION' : 'INFORMATION_DENIAL');
  }
  if (kind === 'flash') {
    if (ctx.retreating) return intent(ctx, 'Blind pursuers while disengaging', 'RETREAT_PROTECTION', 'ENEMY_BLINDING');
    if (ctx.phase === 'post-plant' && t && ctx.opponentOnObjective) return intent(ctx, 'Stop the defuse', 'DEFUSE_DENIAL', 'ENEMY_BLINDING');
    if (ctx.phase === 'retake' || (ctx.phase === 'post-plant' && !t)) return intent(ctx, 'Blind post-plant positions for the retake', 'RETAKE_SUPPORT', 'ENEMY_BLINDING', ctx.teammateEngaging && 'ENTRY_SUPPORT');
    if (t && (ctx.phase === 'execute' || ctx.phase === 'pre-execute')) return intent(ctx, 'Blind the site for the entry', 'EXECUTE_SUPPORT', 'ENTRY_SUPPORT', 'ENEMY_BLINDING');
    if (ctx.sniperAtTarget) return intent(ctx, 'Blind the sniper to cross or challenge', 'ANTI_AWP', 'ENEMY_BLINDING', 'CROSSING_PROTECTION');
    if (ctx.teammateEngaging) return intent(ctx, 'Set up a teammate\'s peek', 'ENTRY_SUPPORT', 'ENEMY_BLINDING', 'ENGAGEMENT_PREPARATION');
    if (!t && ctx.enemyAtTarget && (ctx.phase === 'opening' || ctx.phase === 'default')) return intent(ctx, 'Blind the early push', 'ANTI_RUSH', 'ENEMY_BLINDING', 'DELAY');
    if (ctx.enemyAtTarget) return intent(ctx, 'Win the next duel against a blinded enemy', 'ENEMY_BLINDING', 'ENGAGEMENT_PREPARATION');
    return intent(ctx, 'Peek for information behind a flash', 'INFORMATION_GATHERING', 'ENEMY_BLINDING');
  }
  if (kind === 'incendiary') {
    if (ctx.phase === 'post-plant' && t && (ctx.opponentOnObjective || ctx.bombNearTarget)) return intent(ctx, 'Deny the defuse', 'DEFUSE_DENIAL', 'AREA_DENIAL', 'DELAY');
    if (ctx.phase === 'retake' || (ctx.phase === 'post-plant' && !t)) return intent(ctx, 'Burn attackers out of post-plant spots', 'RETAKE_SUPPORT', 'ENEMY_DISPLACEMENT', 'AREA_DENIAL');
    if (!t && ctx.opponentOnObjective) return intent(ctx, 'Burn the plant spot', 'PLANT_DENIAL', 'AREA_DENIAL');
    if (ctx.retreating) return intent(ctx, 'Burn the chase route', 'RETREAT_PROTECTION', 'AREA_DENIAL');
    if (t && (ctx.phase === 'execute' || ctx.phase === 'pre-execute')) return intent(ctx, 'Clear defenders out of site positions', 'EXECUTE_SUPPORT', 'ENEMY_DISPLACEMENT', 'AREA_DENIAL');
    if (!t && (ctx.phase === 'opening' || ctx.enemyAtTarget)) return intent(ctx, 'Make the choke costly to cross', 'ANTI_RUSH', 'DELAY', 'AREA_DENIAL', 'CHOKE_CONTROL');
    if (ctx.enemyAtTarget) return intent(ctx, 'Force a hidden enemy out of position', 'ENEMY_DISPLACEMENT', 'AREA_DENIAL', 'ENEMY_DAMAGE');
    return intent(ctx, 'Deny the area', 'AREA_DENIAL', 'DELAY');
  }
  // HE
  if (ctx.enemySmokeAtTarget) return intent(ctx, 'Open a window through the smoke', 'SMOKE_CLEARING', ctx.enemyAtTarget && 'ENEMY_DAMAGE');
  if (ctx.lowHpEnemyAtTarget) return intent(ctx, 'Finish a weakened enemy', 'ENEMY_FINISHING', 'ENEMY_DAMAGE');
  if (ctx.phase === 'post-plant' && t && ctx.opponentOnObjective) return intent(ctx, 'Damage the defuser', 'DEFUSE_DENIAL', 'ENEMY_DAMAGE');
  if (!t && ctx.opponentOnObjective) return intent(ctx, 'Damage the planter', 'PLANT_DENIAL', 'ENEMY_DAMAGE');
  if (t && (ctx.phase === 'execute' || ctx.phase === 'pre-execute')) return intent(ctx, 'Weaken defenders before the entry', 'EXECUTE_SUPPORT', 'ENEMY_DAMAGE', 'ENGAGEMENT_PREPARATION');
  if (!t && ctx.phase === 'opening' && ctx.enemyAtTarget) return intent(ctx, 'Punish the grouped rush', 'ANTI_RUSH', 'ENEMY_DAMAGE');
  if (ctx.enemyAtTarget) return intent(ctx, 'Soften the enemy before the duel', 'ENEMY_DAMAGE', 'ENGAGEMENT_PREPARATION');
  return intent(ctx, 'Damage an expected position', 'ENEMY_DAMAGE');
}

/** Letter grade for tactical utility quality (aligned with CS2 S/A/B/C/D/F grading). */
export type FpsSmokeGrade = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
export type FpsUtilityGrade = FpsSmokeGrade;

/** Multi-factor physical & tactical inputs measured for a single smoke throw. */
export interface FpsSmokeGradeInput {
  landingError?: number;
  /** Whether the smoke landed on the intended floor/elevation (false if it fell in a canal or onto a roof). */
  onTargetFloor?: boolean;
  /** Number of real opponent→team sightlines blocked by the cloud. */
  sightlinesCut?: number;
  /** Total active opponent→team sightlines evaluated for the lane/site. */
  sightlinesRelevant?: number;
  /** True when the cloud lands directly on the thrower's own team entry corridor / crossing choke. */
  selfBlocking?: boolean;
  /** Distance (m) from the cloud center to the nearest friendly approach/entry corridor point. */
  ownCorridorClearance?: number;
  /** Count of live opponents with direct sight on the thrower during launch. */
  exposedEnemiesAtThrow?: number;
  /** Thrower took damage during utility prep or within 0.6 s of release. */
  throwerDamaged?: boolean;
  /** Thrower was eliminated while preparing or releasing the smoke. */
  throwerKilled?: boolean;
  /** Teammates who advanced along an objective route behind this cloud's occlusion. */
  teammatesProtected?: number;
  /** Opponents whose approach stalled behind this cloud's occlusion. */
  enemiesDelayed?: number;
  /** Cloud extinguished an active enemy molotov/incendiary. */
  extinguishedFire?: boolean;
  /** Cloud concealed an active plant or defuse channel. */
  coveredObjective?: boolean;
  /** False while the smoke is still in its initial bloom window; true once the conversion window has elapsed. */
  conversionMeasured?: boolean;
}

/** 0–100 score + letter grade and 5-axis breakdown for one smoke throw. */
export interface FpsSmokeGradeBreakdown {
  score: number;
  grade: FpsSmokeGrade;
  /** 0–25: landing proximity & target floor match. */
  accuracy: number;
  /** 0–20: thrower safety during prep & release. */
  safety: number;
  /** 0–25: real enemy→ally sightlines cut. */
  sightlineDenial: number;
  /** 0–15: depth away from own team's entry corridor (anti-self-smoke). */
  chokeClearance: number;
  /** 0–15: team conversion (crossings protected, push delayed, fire extinguished, objective covered). */
  conversion: number;
  /** The score with conversion held at its neutral value: what the thrower controlled. Learners read this, never conversion. */
  execution?: number;
  selfBlocking: boolean;
  exposedThrow: boolean;
  sightlinesCut: number;
  teammatesProtected: number;
  enemiesDelayed: number;
  summary: string;
}

const clampSmoke = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function fpsSmokeGradeFromScore(score: number): FpsSmokeGrade {
  if (score >= 88) return 'S';
  if (score >= 76) return 'A';
  if (score >= 64) return 'B';
  if (score >= 52) return 'C';
  if (score >= 38) return 'D';
  return 'F';
}

const CLOSE_SMOKE_PURPOSES = new Set<FpsUtilityPurpose>([
  'DEFUSE_PROTECTION', 'PLANT_PROTECTION', 'RETREAT_PROTECTION', 'FIRE_EXTINGUISHING',
]);

/**
 * Grades a smoke throw across 5 tactical dimensions (0–100 + S/A/B/C/D/F):
 *  1. Accuracy & floor match (25)
 *  2. Thrower safety at prep/release (20)
 *  3. Real sightline denial (25)
 *  4. Own-corridor clearance / anti-self-block (15)
 *  5. Team conversion / timing payoff (15)
 */
export function gradeFpsSmokeOutcome(intent: FpsUtilityIntent, input: FpsSmokeGradeInput): FpsSmokeGradeBreakdown {
  const err = input.landingError;
  const hasErr = err !== undefined && Number.isFinite(err);
  const onFloor = input.onTargetFloor !== false;

  // 1. Accuracy (0..25)
  let accuracy = 0;
  if (hasErr) {
    if (err <= 1.2) accuracy = 25;
    else if (err <= 3.8) accuracy = 25 - ((err - 1.2) / 2.6) * 12;
    else if (err <= 7.5) accuracy = 13 * (1 - (err - 3.8) / 3.7);
    else accuracy = 0;
    if (!onFloor) accuracy = Math.min(6, accuracy);
  }
  accuracy = Math.round(clampSmoke(accuracy, 0, 25));

  // 2. Thrower safety (0..20)
  const exposedEnemies = Math.max(0, input.exposedEnemiesAtThrow ?? 0);
  const exposedThrow = !!input.throwerKilled || !!input.throwerDamaged || exposedEnemies > 0;
  let safety = 20;
  if (input.throwerKilled) safety = 0;
  else {
    if (input.throwerDamaged) safety -= 11;
    safety -= Math.min(14, exposedEnemies * 6);
  }
  safety = Math.round(clampSmoke(safety, 0, 20));

  // 3. Sightline denial (0..25)
  const sightlinesCut = Math.max(0, input.sightlinesCut ?? 0);
  const relevant = Math.max(sightlinesCut, input.sightlinesRelevant ?? 0);
  let sightlineDenial: number;
  if (input.extinguishedFire || input.coveredObjective) {
    sightlineDenial = Math.max(20, Math.min(25, 18 + sightlinesCut * 3));
  } else if (sightlinesCut === 0) {
    sightlineDenial = hasErr && err <= 3.8 && onFloor ? 3 : 0;
  } else if (sightlinesCut === 1) {
    sightlineDenial = relevant <= 1 ? 21 : 16;
  } else if (sightlinesCut === 2) {
    sightlineDenial = 22;
  } else {
    sightlineDenial = 25;
  }
  sightlineDenial = Math.round(clampSmoke(sightlineDenial, 0, 25));

  // 4. Own-corridor clearance / anti-self-block (0..15)
  const exemptClose = CLOSE_SMOKE_PURPOSES.has(intent.primary) || !!input.extinguishedFire || !!input.coveredObjective;
  const selfBlocking = !exemptClose && !!input.selfBlocking;
  let chokeClearance = 15;
  if (!exemptClose) {
    if (selfBlocking) {
      chokeClearance = 2;
    } else if (input.ownCorridorClearance !== undefined && Number.isFinite(input.ownCorridorClearance)) {
      if (input.ownCorridorClearance < 5.0) {
        const t = clampSmoke((input.ownCorridorClearance - 2.4) / 2.6, 0, 1);
        chokeClearance = 4 + t * 11;
      }
    }
  }
  chokeClearance = Math.round(clampSmoke(chokeClearance, 0, 15));

  // 5. Conversion / timing payoff (0..15)
  const teammatesProtected = Math.max(0, input.teammatesProtected ?? 0);
  const enemiesDelayed = Math.max(0, input.enemiesDelayed ?? 0);
  const objectivePayoff = (input.extinguishedFire ? 1 : 0) + (input.coveredObjective ? 1 : 0);
  const hasConversion = teammatesProtected > 0 || enemiesDelayed > 0 || objectivePayoff > 0;
  let conversion: number;
  if (hasConversion) {
    conversion = Math.min(15, 7 + teammatesProtected * 4 + enemiesDelayed * 4 + objectivePayoff * 5);
  } else if (input.conversionMeasured) {
    conversion = 3;
  } else {
    // Active bloom window still running: neutral provisional conversion score until resolved.
    conversion = 7;
  }
  conversion = Math.round(clampSmoke(conversion, 0, 15));

  let score = Math.round(clampSmoke(accuracy + safety + sightlineDenial + chokeClearance + conversion, 0, 100));
  if (selfBlocking) score = Math.min(score, 58);
  if (input.throwerKilled) score = Math.min(score, 45);
  if (!onFloor) score = Math.min(score, 48);
  let execution = Math.round(clampSmoke(accuracy + safety + sightlineDenial + chokeClearance + 7, 0, 100));
  if (selfBlocking) execution = Math.min(execution, 58);
  if (input.throwerKilled) execution = Math.min(execution, 45);
  if (!onFloor) execution = Math.min(execution, 48);

  const grade = fpsSmokeGradeFromScore(score);
  const summary = input.throwerKilled
    ? 'Caught holding smoke'
    : !onFloor
      ? 'Missed target floor'
      : selfBlocking
        ? 'Self-blocked own entry'
        : input.extinguishedFire
          ? 'Extinguished fire'
          : input.coveredObjective
            ? 'Covered objective'
            : exposedThrow && safety <= 8
              ? 'Exposed throw under fire'
              : sightlinesCut === 0
                ? 'No key sightlines cut'
                : teammatesProtected > 0
                  ? `Cut ${sightlinesCut} line${sightlinesCut === 1 ? '' : 's'} · team advanced`
                  : enemiesDelayed > 0
                    ? `Cut ${sightlinesCut} line${sightlinesCut === 1 ? '' : 's'} · stalled push`
                    : `Cut ${sightlinesCut} sightline${sightlinesCut === 1 ? '' : 's'}`;

  return {
    score,
    grade,
    accuracy,
    safety,
    sightlineDenial,
    chokeClearance,
    conversion,
    execution,
    selfBlocking,
    exposedThrow,
    sightlinesCut,
    teammatesProtected,
    enemiesDelayed,
    summary,
  };
}

/** 5-axis 0–100 breakdown for Flash, HE, or Incendiary/Molotov throws (mirrors gradeFpsSmokeOutcome). */
export interface FpsUtilityGradeBreakdown {
  kind: 'flash' | 'he' | 'incendiary';
  score: number;
  grade: FpsUtilityGrade;
  /** 0–20: pop surprise (flash) or landing accuracy (HE/incendiary). */
  placement: number;
  /** 0–25/30: primary tactical effect (blind impact / HE damage / displacement). */
  impact: number;
  /** 0–15/20: secondary tactical quality (team-flash safety / smoke-clear / burn & denial). */
  discipline: number;
  /** 0–15: thrower & friendly-fire safety. */
  safety: number;
  /** 0–15/20: live post-detonation conversion payoff. Reported only; it feeds no learner. */
  conversion: number;
  /** The score with conversion held at its neutral value (and an HE kill priced as its damage): what the thrower controlled. */
  execution?: number;
  exposedThrow: boolean;
  summary: string;
}

export interface FpsFlashGradeInput {
  landingError?: number;
  /** True when the flash popped from occluded flight (true pop-flash). */
  popOccluded?: boolean;
  enemiesBlinded?: number;
  enemiesTurnedAway?: number;
  maxBlindDuration?: number;
  alliesBlinded?: number;
  exposedEnemiesAtThrow?: number;
  throwerDamaged?: boolean;
  throwerKilled?: boolean;
  teammateUsedOpening?: boolean;
  followUpKills?: number;
  enemiesDisplaced?: number;
  conversionMeasured?: boolean;
}

export function gradeFpsFlashOutcome(intent: FpsUtilityIntent, input: FpsFlashGradeInput): FpsUtilityGradeBreakdown {
  const err = input.landingError;
  const hasErr = err !== undefined && Number.isFinite(err);
  // 1. Placement / Pop surprise (0..20)
  let placement = hasErr ? (err <= 1.5 ? 14 : err <= 4.0 ? 14 - ((err - 1.5) / 2.5) * 8 : 3) : 10;
  if (input.popOccluded) placement += 6;
  placement = Math.round(clampSmoke(placement, 0, 20));

  // 2. Blind impact (0..25)
  const blinded = Math.max(0, input.enemiesBlinded ?? 0);
  const turned = Math.max(0, input.enemiesTurnedAway ?? 0);
  const durBonus = Math.min(5, (input.maxBlindDuration ?? 0) * 2.2);
  let impact = blinded === 0 && turned === 0
    ? ((input.enemiesDisplaced ?? 0) > 0 ? 9 : 0)
    : Math.min(25, (blinded >= 3 ? 23 : blinded === 2 ? 20 : blinded === 1 ? 15 : 0) + turned * 8 + durBonus);
  impact = Math.round(clampSmoke(impact, 0, 25));

  // 3. Team-flash discipline (0..20)
  const teamFlashed = Math.max(0, input.alliesBlinded ?? 0);
  const discipline = Math.round(clampSmoke(20 - teamFlashed * 12, 0, 20));

  // 4. Thrower safety (0..15)
  const exposedEnemies = Math.max(0, input.exposedEnemiesAtThrow ?? 0);
  const exposedThrow = !!input.throwerKilled || !!input.throwerDamaged || exposedEnemies > 0;
  let safety = 15;
  if (input.throwerKilled) safety = 0;
  else {
    if (input.throwerDamaged) safety -= 8;
    safety -= Math.min(11, exposedEnemies * 4);
  }
  safety = Math.round(clampSmoke(safety, 0, 15));

  // 5. Follow-up conversion (0..20)
  const kills = Math.max(0, input.followUpKills ?? 0);
  let conversion = 8;
  if (kills > 0 || input.teammateUsedOpening) {
    conversion = Math.min(20, 12 + (input.teammateUsedOpening ? 5 : 0) + kills * 5);
  } else if (input.conversionMeasured) {
    conversion = blinded > 0 || turned > 0 ? 5 : 2;
  }
  conversion = Math.round(clampSmoke(conversion, 0, 20));

  let score = Math.round(clampSmoke(placement + impact + discipline + safety + conversion, 0, 100));
  if (teamFlashed > 0 && blinded === 0 && turned === 0) score = Math.min(score, 34);
  if (input.throwerKilled) score = Math.min(score, 45);
  if (input.conversionMeasured && blinded === 0 && turned === 0 && (input.enemiesDisplaced ?? 0) === 0) score = Math.min(score, 42);
  let execution = Math.round(clampSmoke(placement + impact + discipline + safety + 8, 0, 100));
  if (teamFlashed > 0 && blinded === 0 && turned === 0) execution = Math.min(execution, 34);
  if (input.throwerKilled) execution = Math.min(execution, 45);
  if (input.conversionMeasured && blinded === 0 && turned === 0 && (input.enemiesDisplaced ?? 0) === 0) execution = Math.min(execution, 42);

  const summary = input.throwerKilled
    ? 'Caught holding flash'
    : teamFlashed > 0 && blinded === 0
      ? `Team-flashed ${teamFlashed} ally${teamFlashed === 1 ? '' : 's'}`
      : kills > 0
        ? `Flashed ${blinded} · ${kills} follow-up kill${kills === 1 ? '' : 's'}`
        : input.teammateUsedOpening
          ? `Flashed ${blinded} · teammate converted`
          : blinded > 0
            ? `Blinded ${blinded} opponent${blinded === 1 ? '' : 's'}`
            : turned > 0
              ? `Turned ${turned} opponent${turned === 1 ? '' : 's'} away`
              : intent.primary === 'INFORMATION_GATHERING'
                ? 'Info flash · no contact'
                : 'Empty flash';

  return {
    kind: 'flash', score, grade: fpsSmokeGradeFromScore(score),
    placement, impact, discipline, safety, conversion, execution, exposedThrow, summary,
  };
}

export interface FpsHeGradeInput {
  landingError?: number;
  enemyDamage?: number;
  enemiesHit?: number;
  enemyKills?: number;
  allyDamage?: number;
  smokesDisturbed?: number;
  enemiesDisplaced?: number;
  exposedEnemiesAtThrow?: number;
  throwerDamaged?: boolean;
  throwerKilled?: boolean;
  followUpPayoff?: boolean;
  conversionMeasured?: boolean;
}

export function gradeFpsHeOutcome(intent: FpsUtilityIntent, input: FpsHeGradeInput): FpsUtilityGradeBreakdown {
  const err = input.landingError;
  const hasErr = err !== undefined && Number.isFinite(err);
  // 1. Placement / Airburst accuracy (0..20)
  const placement = Math.round(clampSmoke(
    hasErr ? (err <= 1.4 ? 20 : err <= 4.2 ? 20 - ((err - 1.4) / 2.8) * 12 : Math.max(0, 8 * (1 - (err - 4.2) / 3.5))) : 12,
    0, 20,
  ));

  // 2. Damage & finish impact (0..30)
  const dmg = Math.max(0, input.enemyDamage ?? 0);
  const kills = Math.max(0, input.enemyKills ?? 0);
  const hits = Math.max(0, input.enemiesHit ?? (dmg > 0 ? 1 : 0));
  const impact = Math.round(clampSmoke(
    kills > 0 ? 30 : Math.min(28, dmg * .46 + (hits >= 2 ? 5 : 0)),
    0, 30,
  ));

  // 3. Tactical purpose (0..15): smoke-clearing or displacement
  const smokeClear = Math.max(0, input.smokesDisturbed ?? 0);
  const displaced = Math.max(0, input.enemiesDisplaced ?? 0);
  const discipline = Math.round(clampSmoke(
    intent.primary === 'SMOKE_CLEARING'
      ? (smokeClear > 0 ? 15 : 0)
      : (smokeClear > 0 ? 13 : displaced > 0 ? 12 : dmg >= 25 ? 11 : dmg > 0 ? 7 : 2),
    0, 15,
  ));

  // 4. Safety & friendly-fire discipline (0..15)
  const allyDmg = Math.max(0, input.allyDamage ?? 0);
  const exposedEnemies = Math.max(0, input.exposedEnemiesAtThrow ?? 0);
  const exposedThrow = !!input.throwerKilled || !!input.throwerDamaged || exposedEnemies > 0;
  let safety = 15 - allyDmg * .35;
  if (input.throwerKilled) safety = 0;
  else {
    if (input.throwerDamaged) safety -= 7;
    safety -= Math.min(10, exposedEnemies * 4);
  }
  safety = Math.round(clampSmoke(safety, 0, 15));

  // 5. Follow-through conversion (0..20)
  let conversion = 7;
  if (kills > 0 || input.followUpPayoff) conversion = 20;
  else if (smokeClear > 0 && intent.primary === 'SMOKE_CLEARING') conversion = 14;
  else if (dmg >= 40) conversion = 14;
  else if (input.conversionMeasured) conversion = dmg > 0 || displaced > 0 ? 6 : 2;
  conversion = Math.round(clampSmoke(conversion, 0, 20));

  let score = Math.round(clampSmoke(placement + impact + discipline + safety + conversion, 0, 100));
  if (allyDmg >= 25 && dmg < 15) score = Math.min(score, 34);
  if (input.throwerKilled) score = Math.min(score, 45);
  if (dmg === 0 && smokeClear === 0 && displaced === 0) score = Math.min(score, 40);
  // A kill depends on the victim's health, not the throw: execution prices the damage dealt.
  const damageImpact = Math.round(clampSmoke(Math.min(28, dmg * .46 + (hits >= 2 ? 5 : 0)), 0, 30));
  let execution = Math.round(clampSmoke(placement + damageImpact + discipline + safety + 7, 0, 100));
  if (allyDmg >= 25 && dmg < 15) execution = Math.min(execution, 34);
  if (input.throwerKilled) execution = Math.min(execution, 45);
  if (dmg === 0 && smokeClear === 0 && displaced === 0) execution = Math.min(execution, 40);

  const summary = input.throwerKilled
    ? 'Caught holding HE'
    : allyDmg >= 20 && dmg < 15
      ? `Friendly HE (${Math.round(allyDmg)} team dmg)`
      : kills > 0
        ? `HE finish (${Math.round(dmg)} dmg)`
        : smokeClear > 0 && intent.primary === 'SMOKE_CLEARING'
          ? 'Cleared smoke for sightline'
          : dmg >= 35
            ? `Heavy HE tag (${Math.round(dmg)} dmg)`
            : dmg > 0
              ? `Chip HE (${Math.round(dmg)} dmg)`
              : 'Missed HE';

  return {
    kind: 'he', score, grade: fpsSmokeGradeFromScore(score),
    placement, impact, discipline, safety, conversion, execution, exposedThrow, summary,
  };
}

export interface FpsIncendiaryGradeInput {
  landingError?: number;
  ignited?: boolean;
  extinguishedEarly?: boolean;
  enemyDamage?: number;
  allyDamage?: number;
  enemiesDisplaced?: number;
  enemiesDelayed?: number;
  deniedObjective?: boolean;
  exposedEnemiesAtThrow?: number;
  throwerDamaged?: boolean;
  throwerKilled?: boolean;
  followUpPayoff?: boolean;
  burnMeasured?: boolean;
}

export function gradeFpsIncendiaryOutcome(intent: FpsUtilityIntent, input: FpsIncendiaryGradeInput): FpsUtilityGradeBreakdown {
  const err = input.landingError;
  const hasErr = err !== undefined && Number.isFinite(err);
  // 1. Placement accuracy (0..20)
  let placement = !input.ignited ? 0
    : hasErr ? (err <= 1.2 ? 20 : err <= 3.8 ? 20 - ((err - 1.2) / 2.6) * 11 : Math.max(0, 9 * (1 - (err - 3.8) / 3.5))) : 14;
  if (input.extinguishedEarly) placement = Math.min(placement, 8);
  placement = Math.round(clampSmoke(placement, 0, 20));

  // 2. Displacement & choke delay impact (0..25)
  const displaced = Math.max(0, input.enemiesDisplaced ?? 0);
  const delayed = Math.max(0, input.enemiesDelayed ?? 0);
  const impact = Math.round(clampSmoke(
    !input.ignited ? 0 : Math.min(25, displaced * 15 + delayed * 11),
    0, 25,
  ));

  // 3. Burn damage & objective denial (0..25)
  const dmg = Math.max(0, input.enemyDamage ?? 0);
  const discipline = Math.round(clampSmoke(
    !input.ignited ? 0
      : (input.deniedObjective ? 22 : 0) + Math.min(25, dmg * .55),
    0, 25,
  ));

  // 4. Thrower & ally safety (0..15)
  const allyDmg = Math.max(0, input.allyDamage ?? 0);
  const exposedEnemies = Math.max(0, input.exposedEnemiesAtThrow ?? 0);
  const exposedThrow = !!input.throwerKilled || !!input.throwerDamaged || exposedEnemies > 0;
  let safety = 15 - allyDmg * .35;
  if (input.throwerKilled) safety = 0;
  else {
    if (input.throwerDamaged) safety -= 7;
    safety -= Math.min(10, exposedEnemies * 4);
  }
  safety = Math.round(clampSmoke(safety, 0, 15));

  // 5. Conversion payoff (0..15)
  const hasPayoff = dmg > 0 || displaced > 0 || delayed > 0 || !!input.deniedObjective || !!input.followUpPayoff;
  let conversion = 6;
  if (input.followUpPayoff) conversion = 15;
  else if (hasPayoff) conversion = Math.min(15, 8 + (input.deniedObjective ? 5 : 0) + (displaced > 0 ? 4 : 0) + (delayed > 0 ? 3 : 0));
  else if (input.burnMeasured) conversion = 2;
  conversion = Math.round(clampSmoke(conversion, 0, 15));

  let score = Math.round(clampSmoke(placement + impact + discipline + safety + conversion, 0, 100));
  if (!input.ignited) score = Math.min(score, 26);
  if (input.throwerKilled) score = Math.min(score, 45);
  if (input.burnMeasured && !hasPayoff) score = Math.min(score, 43);
  const directEffect = dmg > 0 || displaced > 0 || delayed > 0 || !!input.deniedObjective;
  let execution = Math.round(clampSmoke(placement + impact + discipline + safety + 6, 0, 100));
  if (!input.ignited) execution = Math.min(execution, 26);
  if (input.throwerKilled) execution = Math.min(execution, 45);
  if (input.burnMeasured && !directEffect) execution = Math.min(execution, 43);

  const summary = input.throwerKilled
    ? 'Caught holding fire'
    : !input.ignited
      ? 'Extinguished / failed to ignite'
      : input.deniedObjective
        ? 'Denied plant/defuse with fire'
        : displaced > 0
          ? `Flushed ${displaced} from cover${dmg > 0 ? ` (${Math.round(dmg)} dmg)` : ''}`
          : delayed > 0
            ? `Delayed ${delayed} push${delayed === 1 ? '' : 'es'}`
            : dmg > 0
              ? `Burned for ${Math.round(dmg)} dmg`
              : input.burnMeasured
                ? `Empty ${intent.primary === 'DELAY' ? 'delay' : 'clear'} fire`
                : 'Burning active zone';

  return {
    kind: 'incendiary', score, grade: fpsSmokeGradeFromScore(score),
    placement, impact, discipline, safety, conversion, execution, exposedThrow, summary,
  };
}

/** Judging a throw against its purpose once it has gone off (the reference's outcome evaluation). */
export interface FpsUtilityOutcome {
  /** Metres from where it was meant to land (smokes and fire) when known. */
  landingError?: number;
  enemiesBlinded?: number;
  alliesBlinded?: number;
  enemiesTurnedAway?: number;
  enemiesDisplaced?: number;
  enemyDamage?: number;
  allyDamage?: number;
  ignited?: boolean;
  smokesDisturbed?: number;
  /** A teammate damaged an opponent while that opponent was blinded by this flash. */
  teammateUsedOpening?: boolean;
  /** Multi-factor smoke grade breakdown when evaluated in live simulation. */
  smokeGrade?: FpsSmokeGradeBreakdown;
  /** Multi-factor grade breakdown for flash, HE, or incendiary/molotov throws. */
  utilityGrade?: FpsUtilityGradeBreakdown;
  /** Whether the throw achieved what its purpose needs. */
  achieved: boolean;
  /** The same test on the execution score: what learners read, so a teammate's follow-up never trains the thrower. */
  executionAchieved?: boolean;
}

export function judgeFpsUtilityOutcome(intent: FpsUtilityIntent, input: Omit<FpsUtilityOutcome, 'achieved' | 'executionAchieved'>): FpsUtilityOutcome {
  const achieved = judgeFpsUtilityPurpose(intent, input, false);
  const executionAchieved = judgeFpsUtilityPurpose(intent, input, true);
  return {...input, achieved, executionAchieved};
}

/** The purpose test, read either from the full score or from the execution score (conversion held neutral). */
function judgeFpsUtilityPurpose(intent: FpsUtilityIntent, input: Omit<FpsUtilityOutcome, 'achieved' | 'executionAchieved'>, execution: boolean): boolean {
  const scoreOf = (g: {score: number; execution?: number}) => execution ? g.execution ?? g.score : g.score;
  const o = {
    ...input,
    ...(input.smokeGrade ? {smokeGrade: {...input.smokeGrade, score: scoreOf(input.smokeGrade)}} : {}),
    ...(input.utilityGrade ? {utilityGrade: {...input.utilityGrade, score: scoreOf(input.utilityGrade)}} : {}),
  };
  let achieved: boolean;
  switch (intent.grenade) {
    case 'smoke':
      if (o.smokeGrade) {
        const closeExempt = CLOSE_SMOKE_PURPOSES.has(intent.primary);
        achieved = o.landingError !== undefined && Number.isFinite(o.landingError) && o.landingError <= 4.2
          && !o.smokeGrade.selfBlocking
          && o.smokeGrade.score >= 56
          && (o.smokeGrade.sightlinesCut > 0 || closeExempt);
      } else {
        achieved = o.landingError !== undefined && Number.isFinite(o.landingError) && o.landingError <= 3.8;
      }
      break;
    case 'flash':
      achieved = o.utilityGrade
        ? o.utilityGrade.score >= 52 && ((o.enemiesBlinded ?? 0) > 0 || (o.enemiesTurnedAway ?? 0) > 0 || (o.enemiesDisplaced ?? 0) > 0)
        : (o.enemiesBlinded ?? 0) > 0 || (o.enemiesTurnedAway ?? 0) > 0 || ((intent.primary === 'RETREAT_PROTECTION' || intent.primary === 'INFORMATION_GATHERING') && (o.enemiesDisplaced ?? 0) > 0 && (o.alliesBlinded ?? 0) === 0 && (o.landingError ?? 0) <= 3.0);
      break;
    case 'incendiary':
      achieved = o.utilityGrade
        ? !!o.ignited && o.utilityGrade.score >= 52
        : !!o.ignited && (o.landingError ?? 0) <= 3.5;
      break;
    default:
      achieved = o.utilityGrade
        ? o.utilityGrade.score >= 52 && (intent.primary === 'SMOKE_CLEARING' ? (o.smokesDisturbed ?? 0) > 0 : (o.enemyDamage ?? 0) >= 12 || (o.enemiesDisplaced ?? 0) > 0)
        : intent.primary === 'SMOKE_CLEARING'
          ? (o.smokesDisturbed ?? 0) > 0
          : (o.enemyDamage ?? 0) >= 12 || (o.enemiesDisplaced ?? 0) > 0;
  }
  if ((o.alliesBlinded ?? 0) > 0 && intent.grenade === 'flash' && !(o.enemiesBlinded ?? 0) && !(o.enemiesTurnedAway ?? 0)) achieved = false;
  return achieved;
}

export const FPS_UTILITY_PURPOSE_LABELS: Partial<Record<FpsUtilityPurpose, string>> = {
  ANTI_AWP: 'anti-AWP', ANTI_RUSH: 'anti-rush', EXECUTE_SUPPORT: 'execute', RETAKE_SUPPORT: 'retake', CROSSING_PROTECTION: 'crossing',
  MAP_CONTROL: 'map control', DELAY: 'delay', ENTRY_SUPPORT: 'entry', RETREAT_PROTECTION: 'retreat', POST_PLANT_CONTROL: 'post-plant',
  DEFUSE_DENIAL: 'defuse denial', DEFUSE_PROTECTION: 'defuse cover', PLANT_PROTECTION: 'plant cover', PLANT_DENIAL: 'plant denial',
  SMOKE_CLEARING: 'smoke clear', FIRE_EXTINGUISHING: 'extinguish', ENEMY_FINISHING: 'finishing', ENEMY_ISOLATION: 'isolation',
  SAVE_PROTECTION: 'save', HUNT_SUPPORT: 'hunt', INFORMATION_GATHERING: 'info', ENEMY_BLINDING: 'blind', ENEMY_DAMAGE: 'damage',
  ENEMY_DISPLACEMENT: 'displace', AREA_DENIAL: 'area denial', VISION_DENIAL: 'vision denial',
};
