import type { LiveAnticipation, LiveMotionObservation } from './fpsLiveAnticipation.ts';
import type { FpsMentalState, FpsSkillDiagnostics } from './fpsDetailedExecution.ts';
import type { FpsDecisionEpisode } from './fpsDecisionEpisode.ts';
import type { FpsPrimaryRole, TacticalAction, FpsTendencyValues, CallResponseAction } from './fpsIdentity.ts';
import type { LiveSkills } from './fpsLiveAttributes.ts';
import type { LiveBuyMode } from './fpsLiveEconomy.ts';
import type { LiveGrenade, LiveGrenadeKind, LiveThrowStyle } from './fpsLiveGrenades.ts';
import type { LiveManualAim, LiveAimZone } from './fpsLiveGunplay.ts';
import type { LiveImpact } from './fpsLiveImpact.ts';
import type { LiveIntelContact, LiveIntelMemory } from './fpsLiveIntel.ts';
import type { FpsLearningOptions, FpsLearningStats } from './fpsLiveLearning.ts';
import type { LiveJumpablePerch, LiveJumpShortcut, LiveMapId } from './fpsLiveMapTypes.ts';
import type { FpsMechanicsOptions, FpsMechanicsStats } from './fpsLiveMechanicsLearning.ts';
import type { LiveStance } from './fpsLiveMovement.ts';
import type { FpsTrafficAction, FpsTrafficContext } from './fpsLiveTrafficLearning.ts';
import type { FpsMovementOptions, FpsMovementStats } from './fpsLiveMovementLearning.ts';
import type { planLiveBombEscape } from './fpsLivePlanning.ts';
import type { FpsObservedRound, FpsOpponentModel, FpsPlaybookChange, FpsPlaybookRound, FpsTeamPlaybook } from './fpsLivePlaybook.ts';
import type { LiveCallUtilityAssignment, LiveAttackPhase, LiveAttackStyle, LiveDefenseSetup, LiveInformationOrder, LiveTacticArchetype } from './fpsLiveTactics.ts';
import type { LiveTerritoryAssignment } from './fpsLiveTerritory.ts';
import type { LiveFlankTimingState, LivePunishWindow } from './fpsLiveTiming.ts';
import type { LiveEquippedWeapon, LiveWeapon } from './fpsLiveWeapons.ts';
import type { FpsOpponentPattern } from './fpsOpponentPatterns.ts';
import type { FpsObservedBehavior, FpsPersonality, FpsPosition } from './fpsPlayerArchitecture.ts';
import type { FpsRoundDuty } from './fpsRoundResponsibilities.ts';
import type { FpsAbility, FpsSkillProfile } from './fpsSkillProfile.ts';
import type { FpsPoint, LiveSurfaceAcoustic } from './fpsSpatialWorld.ts';
import type { FpsTeamId } from './fpsTypes.ts';
import type { FpsThrowPlan, FpsUtilityLearningOptions, FpsUtilityLearningStats } from './fpsUtilityBrain.ts';
import type { FpsSmokeGrade, FpsUtilityIntent } from './fpsUtilityPurpose.ts';
import type { LiveSmokeLineup } from './fpsSmokeLineupDefinitions.ts';

/** Why a commitment ended (P18): arrival, an enemy in view, new evidence, a team call, a physical stall, leaving range, or overrunning its expected time. */
export type LiveCommitmentEndReason = 'arrived' | 'enemy' | 'evidence' | 'order' | 'stall' | 'range' | 'overdue' | 'outscored' | 'target-lost';
export interface LivePlayer extends FpsPoint {
  id: string; name: string; team: FpsTeamId; attacking: boolean; role: FpsPrimaryRole; yaw: number; pitch?: number;
  hp: number; armor: number; cash: number; weapon: LiveWeapon; ammo: number; reserve: number; reload: number; reloadDuration: number; reloadSilent: boolean;
  kills: number; deaths: number; assists?: number; action: string; bomb: boolean; kit: boolean; flash: number; smoke: number; incendiary: number; he: number;
  blinded: number; channel: number; personality: string; personalityDimensions?: FpsPersonality; position?: FpsPosition; naturalIdentity?: string; observedIdentity?: string; behavior?: FpsObservedBehavior; iglIdentity?: { label: string; summary: string }; topTendencies?: { key: string; label: string; value: number }[]; callResponse?: CallResponseAction; lastShot: number;
  /** This round's job (entry, trade, support, lurk, anchor, AWP) and why; the roster position is `position`. */
  duty?: FpsRoundDuty; dutyReason?: string;
  throwAt?: number; throwKind?: LiveGrenadeKind; throwStyle?: LiveThrowStyle;
  utilityPrep?: { kind: LiveGrenadeKind; releaseAt: number; purpose?: string; objective?: string; phase?: 'equip' | 'pin' | 'ready'; target?: FpsPoint; throwStyle?: LiveThrowStyle; flightTime?: number; lineupId?: string; launchYaw?: number; launchPitch?: number }; teamKills?: number;
  callout: string; intent: string; skills: LiveSkills; exertion: number;
  impact: LiveImpact;
  speed: number; stance: LiveStance; crouch: boolean;
  jump?: boolean; jumpY?: number; jumpVy?: number; groundY?: number; radioAt?: number; radioMessage?: string; recoilYaw?: number; recoilPitch?: number; sprayIndex?: number; spreadEstimate?: number;
  mood?: 'calm' | 'focused' | 'alert' | 'stressed' | 'clutch' | 'hyped' | 'flashed' | 'spectating';
  headCue?: {kind:'kill'|'headshot'|'trade'|'barrel'|'dodge_flash'|'under_fire'|'low_hp'|'clutch'|'plant'|'defuse'|'fake'|'save'|'cancel';at:number};
  equipped: LiveEquippedWeapon; weaponReady: number; lastSwing: number;
  primaryWeapon?: LiveWeapon; secondaryWeapon?: LiveWeapon; secondaryAmmo?: number; secondaryReserve?: number; meleeWeapon?: 'knife';
  scopeState?: 'hip' | 'raising' | 'scoped' | 'lowering' | 'cycling'; scopeLevel?: number; scopeUntil?: number; plantStyle?: string;
  information: string; enemyRemaining?: number; actionSkill?: { ability: FpsAbility; value: number; estimated: boolean };
  skillProfile?: { version: 2; revision: number; source: FpsSkillProfile['source'] }; diagnostics?: FpsSkillDiagnostics; mental?: FpsMentalState;
}

/** A teammate's request: swing off my bait, trade with me on this point, or push now (hold your cross when `hold`). */
/**
 * What a player is doing, typed (review item 9, 2026-12-19). Rules read this, never the display label in `action`;
 * every label write sets it through `act()`, so a label with no kind clears it.
 */
export type LiveActivity =
  | 'engage' | 'reload' | 'disengage' | 'strafe' | 'return_cover' | 'clear_lane'
  | 'escape_fire' | 'no_scope' | 'hold' | 'settle' | 'watch_smoke' | 'time_smoke'
  | 'take_space' | 'rotate';
/**
 * What moves the player (review item 1): the kind of the destination `decide()` chose. `route` is the standing goal
 * of the decision cascade; the others name the candidate that won the selector or the step that set the goal.
 */
export type LiveDestinationKind =
  | 'route' | 'lurk' | 'regroup' | 'execute' | 'cover' | 'reposition' | 'lineup' | 'scavenge' | 'isolation'
  | 'fade_stage' | 'punish' | 'double_swing' | 'bait_switch' | 'trade_hold' | 'trade_swing' | 'plan_go' | 'plan_hold';
/** Why the player is going where they are, typed for the rules that read it (set with `intend()`). */
export type LivePurpose = 'recover_device' | 'scavenge' | 'fallback';
export interface LiveMateRequest { kind: 'swing' | 'coordinate' | 'pressure'; from: string; point?: FpsPoint; hold?: boolean; sentAt: number; heardAt: number; until: number }
/**
 * Work a player adopted from its team's plan (review item 3, 2026-12-19): the controller posts what the task needs,
 * and the player does it on its own think when it judges itself free. `result` is the player's answer.
 */
export interface LiveTaskWork {
  team: FpsTeamId; planId?: string; taskId?: string;
  kind: 'smoke_lineup' | 'throw';
  lineup?: LiveSmokeLineup;
  utilityKind?: LiveGrenadeKind; target?: FpsPoint;
  /** `throwUtility`'s flash watch: the entry point a flash protects, or `false` for none. */
  flashWatch?: FpsPoint | false;
  support?: { actorId: string; threat: FpsPoint };
  /** A flash thrown for a teammate's swing (`throwSwingFlash`) rather than a plain throw. */
  swingFlash?: boolean;
  /** What the team plan records when the work starts. */
  record?: 'molly' | 'he' | 'flash' | 'execute_flash' | 'package';
  postedAt: number; failAfter: number; label: string;
  /** A teammate's request is acted on only once heard. */
  heardAt?: number;
  /** When the player claimed the lineup itself. */
  assignedAt?: number;
  result?: 'started' | 'failed'; resultAt?: number;
}
export interface LiveActor extends LivePlayer {
  /** ActorBrain state: who last wrote each movement-intent field (`fpsActorBrain.ts`). */
  brain?: import('./fpsActorBrain.ts').ActorBrainState;
  /** Private input captured before tracing. Never keep an actor reference after loss of sight. */
  heldInput?: { id: string; weapon: LiveWeapon; yaw: number; pitch: number; range: number; releaseAt: number };
  killCues?: {
    id: string;
    at: number;
    source: import('./fpsLiveSimulationCore.ts').EliminationCue;
    origin?: FpsPoint;
    engaged: boolean;
  }[];
  observedDamage?: Map<string, number>;
  pitch: number; preferSniper?: boolean;
  barrelCallAt?:number;saveCallAt?:number;fallbackCallAt?:number;
  bombEscape?: { point: FpsPoint }; escapeCheckAt?: number; escapePlan?: ReturnType<typeof planLiveBombEscape>;
  buyLook?: { point: FpsPoint; until: number };
  /** When the next purchase for a teammate can be made (the buy menu between items). */
  buyStepAt?: number;
  reaction: number; slot: number; target?: string; acquired: number; nextShot: number;
  nextThink: number; decision: TacticalAction; goal?: FpsPoint; path: FpsPoint[]; contact?: FpsPoint;
  contactAt: number; lastMoved: number; utilityAt: number; damageAt: number; flashedBy?: string;
  smokeLineupGoal?: FpsPoint;
  smokeLineupId?: string; smokeLineupUntil?: number; smokeLineupRetryAt?: number;
  smokeLineupFailures?: number;
  /** Hand-driven crosshair for the current duel target, and the shot index of the current spray. */
  manualAim?: LiveManualAim; sprayIndex?: number; /** Mid-spray switch to a new enemy: the trigger stays down, so the pattern index is kept until then. */ sprayTransferUntil?: number;
  /** A launch spot this player chose or remembered for the current smoke target. */
  smokeLineupSpot?: FpsPoint; smokeLineupMoves?: number;
  seenAt: number; nextSense: number; burst: number; pressure: number; retreatUntil: number;
  reportAt: number; stuckFor: number; watchPoint?: FpsPoint;
  engagementShots: number; engagementDamaged: boolean; openingAttempted: boolean;
  vx: number; vz: number; nextFootstep: number; nextAudioFootstep: number; stillSince: number; wasCrouched: boolean; nextPeek: number; peek?: { home: FpsPoint; out: FpsPoint; back: boolean; until: number; pause: number; style: 'shoulder' | 'crouch-swing' | 'ferrari' | 'double-pump' | 'bait' | 'fake'; pumps: number; prefired: number };
  jump: boolean; jumpY: number; jumpVy: number; lastBotJumpAt?: number; jumpConfidence?: number; strafeDirection: 1 | -1; strafeUntil: number; glockBurstRemaining: number;
  /** Angle id → when it was cleared; it reopens by reach (`angleChecked`). */
  cleared: Map<string, number>; clearUntil: number; nextClearAt?: number; clearPoint?: FpsPoint; clearId?: string; lookAwayUntil: number;
  crouch: boolean; crouchUntil: number;
  holdCrouch?: boolean; holdAnchor?: { origin: FpsPoint; point: FpsPoint; watch: FpsPoint };
  crouchFatigue?: number; crouchCooldownUntil?: number; crouchTransition?: number; lastCrouchToggleAt?: number;
  airLaunchVx?: number; airLaunchVz?: number; airCrouchTuck?: boolean; landRecoveryUntil?: number;
  lookAwayPoint?: FpsPoint & { y?: number }; lookAwayStarts?: number;
  aimPoint?: FpsPoint; sampledHeadY?: number; preparedPitch?: number; scopeHoldUntil?: number; postAssignment?: { point: FpsPoint; watch: FpsPoint; reason: string; until: number }; damageLedger?: Map<string, { damage: number; at: number }>; reactionVariation: number; equipUntil: number; swingAt?: number;
  observedWatch?: { point: FpsPoint; at: number };
  aimFocus?: { point: FpsPoint; eyeY?: number; checkAt?: number; wasCrouched?: boolean; offset?: number; evidence?: FpsPoint; source: 'contact' | 'route' | 'hold' | 'clear'; until: number; from: FpsPoint };
  /** Owner, 2026-12-17: where a living opponent last left this player's sight; the crosshair stays on it for a while. */
  lostSight?: { id: string; point: FpsPoint; eyeY: number; at: number; until: number };
  intel: LiveIntelMemory; intelManaged: boolean; sentReports: Map<string, number>;
  profile?: FpsSkillProfile; motor: FpsSkillDiagnostics; mentalState: FpsMentalState; patterns: FpsOpponentPattern[];
  pendingCues: { at: number; contact: LiveIntelContact }[]; recoil: number; recoilPitch: number; brakeAt?: number; preparedError: number; panicUntil?: number; flickOvershoot?: number;
  previousSight?: FpsPoint & { at: number; id: string }; trackingPoint?: FpsPoint; planAssessmentAt?: number;
  motionSamples: Map<string, LiveMotionObservation>; anticipation?: LiveAnticipation; prefireAt?: number;
  visualCueAt?: number; shotCommitUntil?: number; targetCommitUntil?: number; sidearmUntil?: number;
  probeGoal?: string; probeVisited: Set<string>; holdingSince?: number;
  /** `revision` is the actor's evidence revision when the choice was last confirmed; CT holds keep it while unchanged. */
  /** A held choice. With `anchors` and `relevance` it ends only on evidence relevant to it (P18): a belief observed
   *  after `at` near an anchor, or a change in its kind's `relevance` signature. Without them, any evidence revision. */
  tacticalChoice?: { key: string; phase: string; until: number; point?: FpsPoint; revision?: number; at?: number; anchors?: FpsPoint[]; relevance?: string };
  /** Destinations this player has called on comms, with when teammates hear each call (P14). */
  intentLog?: { point?: FpsPoint; heardAt: number }[];
  /** Why the actor's last commitment ended (P18): which commitment, the reason and when. */
  commitmentEnd?: { kind: string; reason: LiveCommitmentEndReason; at: number };
  /** Why the actor's last territory task ended (P18). Kept apart from `commitmentEnd`, which a held choice ending in the same think would overwrite. */
  territoryEnd?: { role: string; zoneId: string; reason: LiveCommitmentEndReason; at: number };
  /** Counts material lawful evidence: it advances when what the actor knows changes, not when it merely thinks again. */
  evidenceRevision?: number; evidenceSignature?: string;
  /** Delivered non-sight intel (reports, sounds) received; part of the evidence signature. */
  deliveredIntel?: number;
  /** Held perturbations for the tactical action and the approach draw (see fpsDecisionEpisode.ts). */
  decisionEpisode?: FpsDecisionEpisode; approachEpisode?: FpsDecisionEpisode & { phase: string }; approachEpisodeCount?: number;
  /** A teammate's call (flash follow-up, cleared smoke, trade) for the next decide to weigh; decide is the only writer of `decision`. */
  teamRequest?: { action: 'pressure' | 'coordinate'; at: number };
  /** Requests teammates sent over comms (review item 3, 2026-12-19). Each is heard after the sender's call delay and the
   *  listener's own delay; the listener then decides on its own whether to act on it. Nothing writes a teammate's plan. */
  inbox?: LiveMateRequest[];
  activity?: LiveActivity;
  destination?: LiveDestinationKind;
  purpose?: LivePurpose;
  /** Work of a task this player adopted (a lineup or a throw), done on its own think, never by the controller. */
  taskWork?: LiveTaskWork;
  /** The carrier's previous advance/pack/rally choice, kept as a retention term in the selector. */
  carrierMode?: 'advance' | 'pack' | 'rally';
  /** Last time the actor moved faster than a shuffle; teammates read activity from it as a decaying value. */
  movingAt?: number;
  /** Teammate this player is trading behind, kept until that teammate is gone or far, so the role does not flicker. */
  follow?: { id: string; until: number };
  /** The order and last actionable threat that produced the player's current answer. */
  callResponseContext?: { order: LiveInformationOrder; issuedAt?: number; threat?: FpsPoint };
  /** Plan identity and revision last delivered to and acknowledged by this actor (`now >= readyAt`). */
  heardPlanId?: string;
  heardPlanRevision?: number;
  routeRepairAt?: number;
  trafficBlockedAt?:number;
  trafficChoice?:{context:FpsTrafficContext;action:FpsTrafficAction;point?:FpsPoint;until:number;
    from:FpsPoint;forward:FpsPoint;blockerId:string;otherFrom:FpsPoint;otherForward:FpsPoint};
  suppression?: { smokeId: number; key: string; startedAt: number; shots: number; burstShots: number; nextBurstAt: number };
  freezeDelay?: number; buyAt?: number; postRoamAt?: number; fakeDefuseDone?: boolean; halfDefuseDone?: boolean; fakeDefuseHoldUntil?: number; fakePlantDone?: boolean; fakePlantHoldUntil?: number; triggerDisciplineUntil?: number; knifeStalk?: {targetId: string; until: number};
  radioAt?: number; acknowledgedOrder?: number; strafeSettleUntil?: number; strafeSpeed?: number;
  knownSmokes: LiveSmoke[]; flashedByGrenade?: number; flashWindow?: { point: FpsPoint; opens: number; expires: number; swing?: FpsPoint; approach?: FpsPoint };
  reloadRounds: number;
  routeEvidence?: string; routeUpdatedAt?: number;
  approachContext?: LiveApproachContext;
  holsteredPrimary?: { weapon: LiveWeapon; ammo: number; reserve: number; nextShot?: number };
  sidearmLoadout?: { weapon: LiveWeapon; ammo: number; reserve: number; nextShot?: number };
  lastDropAt?: number;
  /** Grenades handed to this player this round, and by whom; a gift is never handed straight back. */
  receivedUtility?: Partial<Record<LiveGrenadeKind, { from: string; at: number }>>;
  /** Who last handed this player the device on purpose this round, and when. */
  bombReceived?: { from: string; at: number };
  bombPassedAt?: number;
  /** The regroup call this player is answering and whether they reached its point; owned by `regroupGoal`. */
  regroupFor?: { key: string; arrived: boolean };
  /** When the optic finished raising: a bolt-action shot needs a brief look through the scope first. */
  scopedAt?: number;
  /** Passing an item to a teammate: draw the item, turn to face them, then drop/toss it (never a teleport). */
  handoff?: { point: FpsPoint; recipientId?: string; item: LiveEquippedWeapon; readyAt: number; giveUpAt: number; label: string; release: () => void };
  lastFireCallAt?: number;
  underFireAt?: number; underFireFrom?: FpsPoint; underFireKind?: 'hit' | 'near-miss'; underFireGun?: boolean; underFireCount?: number; lastUnderFireRadioAt?: number;
  runHop?: { count: number; side: 1 | -1; landedAt?: number };
  travelJump?: { route: LiveJumpShortcut; stage: number; airborne: boolean; until: number };
  travelJumpRetryAt?: number;
  vaultDrop?: { target: FpsPoint; landingY: number; clearanceY: number; startedAt: number; until: number };
  utilityPreparation?: { kind: LiveGrenadeKind; target: FpsPoint; aimTarget?: FpsPoint; throwPlan?: FpsThrowPlan; believed?: LiveGrenade; startedAt: number; equipAt: number; readyAt: number; throwStyle: LiveThrowStyle; flightTime?: number; lineupId?: string; launchYaw: number; launchPitch: number; pinHeard?: boolean; optionalOfferId?: string; fakeAt?: "A" | "B"; smokeGap?: { smokeId: number; shooterId: string; threat: FpsPoint }; flashSupport?: { actorId: string; threat: FpsPoint; approach?: FpsPoint; goal?: FpsPoint }; planItem?:LiveCallUtilityAssignment; coopPlanId?: string; coopTaskId?: string; radio?:string; intent?: FpsUtilityIntent };
  /** Holds the thrower's facing through grenade releaseAt + follow-through so utilities never leave out the bot's back/side. */
  throwLock?: { yaw: number; pitch: number; until: number };
  heardDefuseAt?: number;
  baitSwitch?: { partnerId: string; point: FpsPoint; until: number; role: 'bait' | 'swing' };
  perchGoal?: LiveJumpablePerch & { watch: FpsPoint; ground: FpsPoint; gain: number };
  noticedEnemies: { id: string; x: number; z: number; level?: FpsPoint['level']; hp: number; reload: number; blinded: number; lastShot: number; channel: number }[];
  tendencies: FpsTendencyValues;
  callResponse?: CallResponseAction;
  /**
   * Round responsibility, re-elected for the whole team as the round changes. `base` is the roster
   * role it was elected against; `pending` is a handover still being communicated.
   */
  roundDuty?: { duty: FpsRoundDuty; base: FpsPrimaryRole; since: number; reason: string; home?: 'A' | 'B'; pending?: { duty: FpsRoundDuty; at: number; reason: string; home?: 'A' | 'B' } };
  /** Teammate whose device this player is covering while the carrier is isolated. */
  escortId?: string;
  /** The entry this player is paired to trade this round (closes the gap, keeps trade spacing). */
  tradeFor?: string;
  /** Seconds the entry has already held this round waiting for the trade (bounded). */
  entryWaited?: number;
  /** A committed swing onto a fallen teammate's lawfully called killer position, from when the call lands. */
  tradeSwing?: { point: FpsPoint; at: number; until: number; victim: string; via: FpsPoint; take?: FpsPoint };
  /** Active trade-window context preserved after tradeSwing launches a peek so anticipation & counter-strafe stay active. */
  tradeContext?: { point: FpsPoint; until: number; victim: string };
  /** The call this player already questioned on the radio (one report per call). */
  hesitatedOrder?: number;
  progressAnchor?: FpsPoint;
  progressAt?: number;
  anticipatedReadiness?: { targetId: string; perceptionScale: number };
  turnedFromFlashBy?: string;
  turnedFromFlashUntil?: number;
  aimPartial?: boolean;
  sampledAimZone?: LiveAimZone;
  /** Lawful exposure clock: last time this actor fired, threw loud utility, sprinted near intel, or exchanged direct sight. */
  lastExposedAt?: number;
  /**
   * The self-exposure model's anchor (review item 5): where this actor last showed itself, how loudly (1 seen in a
   * mutual sightline, 0.8 a shot, 0.6 a plant, 0.5 a thrown grenade) and the enemies it saw at that moment.
   */
  exposure?: { at: number; point: FpsPoint; weight: number; by?: string[] };
  /** When the current peek began, and when the current blind began: the moment a teammate's callout of either starts. */
  peekSince?: number;
  blindedAt?: number;
  /** Timestamp & location of this actor's most recent kill (drives post-kill wakeup and one-and-done reposition). */
  lastKillAt?: number;
  lastKillPoint?: FpsPoint;
  postKillRepositionUntil?: number;
  /** Lawful uncertain bomb-clock estimate for CTs (initialized on plant intel, refined via audible bombTick beeps & visual sightings). */
  bombClockEstimate?: {
    estimatedRemaining: number;
    updatedAt: number;
    uncertaintyStd: number;
    heardUrgentBeep: boolean;
    heardFinalBeep: boolean;
    sawBomb: boolean;
  };
  /** CS-style bullet tagging slow: peak speed multiplier (0.38..1), impact timestamp, and expiry timestamp. */
  tagSlow?: number;
  tagAt?: number;
  tagUntil?: number;
  territoryTask?: LiveTerritoryAssignment;
  flankTiming?: LiveFlankTimingState;
  punishWindow?: LivePunishWindow;
  /** A heard reload, pin or AWP shot waiting for the player's next think (review item 9). */
  punishCue?: { contact: import('./fpsLiveIntel.ts').LiveIntelContact; at: number };
  /** Deterministic per-bot CS2 mouse sensitivity (eDPI, ~560..1520) and normalized factor (`edpi / 880`). */
  mouseEdpi?: number;
  mouseSensFactor?: number;
  /** Anchored aim direction during an active spray so bots do not magnetically track targets mid-spray. */
  sprayAnchor?: FpsPoint & { yaw: number; pitch: number; at: number; glide?: { from: { x: number; z: number; yaw: number; pitch: number }; to: { x: number; z: number; yaw: number; pitch: number }; start: number; end: number } };
  /** Last recoil pull the hand applied in this spray (owner, 2026-12-17: continuous pull-down). */
  sprayPull?: { yaw: number; pitch: number };
  /** Per-spray human recoil-pull calibration bias sampled once at spray onset. */
  sprayBias?: { pitchScale: number; yawScale: number; yawLag: number };
}

export interface LiveApproachContext {
  /** 0..1: lawful expectation of an enemy along the active route. */
  expectedThreat: number;
  /** 0..1: clock urgency for the round objective. */
  timePressure: number;
  /** 0..1: influence-map uncertainty along upcoming nav edges. */
  uncheckedUncertainty: number;
}

import type { LivePlayerProReview } from './fpsLiveProEvaluator.ts';
import type { LivePlaybookExecutionEvaluation } from './fpsLivePlaybookExecution.ts';

export interface LiveRoundTelemetry {
  round: number; winner: FpsTeamId; attackTeam: FpsTeamId; reason: string; planted: boolean; time: number;
  /** Plays called this round (family names plus play ids) and where the round went. */
  tactic?: LiveTacticArchetype; defenseSetup?: LiveDefenseSetup; site?: 'A' | 'B'; firstBloodSite?: 'A' | 'B' | 'Mid'; attackPlayId?: string; defensePlayId?: string;
  orders?: LiveRoundOrderObservation;
  playbookExecution?: Record<FpsTeamId, LivePlaybookExecutionEvaluation>;
  proReviews?: LivePlayerProReview[];
}

export interface LiveRoundOrderObservation {
  firstContactSeconds?: number;
  firstExecuteSeconds?: number;
  entrySupported?: boolean;
}

/** One team's persisted playbook for this map, plus its lawful cross-match opponent model. */
export interface FpsPlaybookOptions {
  mode: 'learn' | 'frozen'; model?: FpsTeamPlaybook; opponents?: FpsOpponentModel;
  /** Opponent identity (its lineage key): results against it drive counter-strategies. */
  opponent?: string;
  onRound?: (update: FpsPlaybookUpdate) => void;
}
export interface FpsPlaybookUpdate { round: FpsPlaybookRound; observed?: { opponent: string; seen: FpsObservedRound }; change: FpsPlaybookChange }
/** Headless diagnostics only (balance ablations); gameplay code never sets these. */
export interface LiveSimulationDiagnostics {
  /** Crosshair snaps to the aim point once the perception delay has passed. */ snapAim?: boolean;
  /** Skip the hidden consistency trait (skills use their own values). */ noConsistency?: boolean;
  /** Ablation: the roster role is the round job (no election, handovers, escorts, elected flasher, entry trade wait or anchor fallback). */ staticRoles?: boolean;
  /** Ablation: the caller uses the pre-2026-11-21 fixed call rules instead of the tactical opportunity evaluator (all else unchanged). */ fixedTactics?: boolean;
}
export interface LiveSimulationOptions {
  freezeAimLearning?: boolean;
  /** Owner balance revision (sparse overrides of the built-in rules); see fpsBalance.ts. */
  balance?: Record<string, number | string>;
  /** When given, the overrides must hash to this value or the match does not start. */
  balanceHash?: string;
  diagnostics?: LiveSimulationDiagnostics; mapId?: LiveMapId; exhibitionMap?: boolean; utilityLearning?: FpsUtilityLearningOptions; episodeId?: string;
  onRoundComplete?: (round: LiveRoundTelemetry) => void;
  teamLearning?: Partial<Record<FpsTeamId, {
    /** This team's persisted playbook (plays chosen and learned per team). */ playbook?: FpsPlaybookOptions;
    /** This team's own utility brain (team lineage); without it both teams share `utilityLearning`. */ utilityLearning?: FpsUtilityLearningOptions;
    learning?: FpsLearningOptions; mechanicsLearning?: FpsMechanicsOptions; movementLearning?: FpsMovementOptions;
  }>>;
  skillProfiles?: Record<string, FpsSkillProfile>; learning?: FpsLearningOptions; mechanicsLearning?: FpsMechanicsOptions; movementLearning?: FpsMovementOptions;
}
export interface DroppedWeapon extends FpsPoint { id: number; weapon: LiveWeapon; ammo: number; reserve: number; y?: number; airUntil?: number; from?: FpsPoint; fromY?: number; reservedFor?: string; at?: number; droppedBy?: string }
export interface LiveDroppedUtility extends FpsPoint { id: number; kind: LiveGrenadeKind; team: FpsTeamId; at: number; from?: FpsPoint; fromY?: number; airUntil?: number; reservedFor?: string; droppedBy?: string }
/** Cosmetic fatal-hit metadata; never used by perception, targeting or damage. */
export interface LiveFatalImpact { region: 'head' | 'torso' | 'legs' | 'blast' | 'burn'; point: { x: number; y: number; z: number }; direction: { x: number; y: number; z: number }; strength: number }
export interface LiveCorpse extends FpsPoint { id: number; playerId: string; attacking: boolean; at: number; y: number; yaw: number; vx: number; vz: number; vy?: number; crouch: boolean; impact?: LiveFatalImpact }
export interface LiveTeamReport {
  id: number; team: FpsTeamId; actorId: string; name: string; at: number; message: string;
  category: 'contact' | 'utility' | 'plan' | 'objective'; confidence: 'confirmed' | 'reported' | 'plan';
  replyTo?: number; replyToName?: string;
  intentTag?: 'huddle' | 'proposal' | 'response' | 'utility_sync' | 'trade_sync' | 'review';
  spectating?: boolean;
}
export interface LiveEvent {
  id: number; time: number; kind: 'kill' | 'round' | 'objective' | 'utility' | 'economy'; text: string;
  team?: FpsTeamId; actorId?: string; targetId?: string; headshot?: boolean; weapon?: LiveEquippedWeapon; wallbang?: boolean; noScope?: boolean;
}
export interface LiveShot {
  /** Omitted for player hits, open rays and older recordings. */
  wallHit?: { surface: LiveSurfaceAcoustic; normal: { x: number; y: number; z: number } };
  /** Zero-based pattern position at fire time. Absent in earlier recordings. */
  sprayIndex?: number;
  id: number; time: number; actorId: string; weapon: LiveWeapon; from: FpsPoint; to: FpsPoint; fromY: number; toY: number; team: FpsTeamId; targetId?: string; hitRegion?: 'head' | 'body';
  /** Enemy hits: damage after range, penetration and armour (before the health clamp), the range, and armour. */
  damage?: number; range?: number; armored?: boolean }
export interface LiveSmoke extends FpsPoint { id: number; startedAt: number; expires: number; radius: number; y: number; disturbedUntil?: number; disturbance?: number; blastUntil?: number }
export interface LiveFire extends FpsPoint { id: number; ownerId: string; team: FpsTeamId; startedAt: number; expires: number; nextDamageAt: number; radius: number }
export interface LiveBlast extends FpsPoint { id: number; startedAt: number; endsAt: number; radius: number; y?: number; kind?: 'he' | 'flash' | 'c4' }
export interface LiveBloodMark extends FpsPoint { id: number; startedAt: number; region: 'head' | 'body'; radius: number }
export interface LiveTeamPlan {
  buy: LiveBuyMode; buyReason: string; style: LiveAttackStyle | 'defense'; phase: LiveAttackPhase | 'hold';
  site?: 'A' | 'B'; information: string; forces?: { allies: number; enemies: number };
  orderMode?: 'hold' | 'watch' | 'reinforce' | 'rotate' | 'recheck' | 'probe' | 'execute';
  orderPhase?: 'regroup' | 'utility' | 'breach';
  orderSite?: 'A' | 'B';
  callerName?: string;
  callerSpectating?: boolean;
}
export interface LiveFireCue { id: number; playerId: string; at: number; bearing: number; kind: 'hit' | 'near-miss'; strength: number }
export interface LiveSmokeGradeRecord {
  id: number;
  round: number;
  at: number;
  team: FpsTeamId;
  attacking: boolean;
  actorId: string;
  actorName: string;
  callout: string;
  area: string;
  purpose: string;
  grade: FpsSmokeGrade;
  score: number;
  accuracy: number;
  safety: number;
  sightlineDenial: number;
  chokeClearance: number;
  conversion: number;
  selfBlocking: boolean;
  exposedThrow: boolean;
  sightlinesCut: number;
  teammatesProtected: number;
  enemiesDelayed: number;
  summary: string;
}
export interface LiveUtilityGradeRecord {
  id: number;
  kind: 'smoke' | 'flash' | 'he' | 'incendiary';
  round: number;
  at: number;
  team: FpsTeamId;
  attacking: boolean;
  actorId: string;
  actorName: string;
  callout: string;
  area: string;
  purpose: string;
  grade: FpsSmokeGrade;
  score: number;
  placement: number;
  impact: number;
  discipline: number;
  safety: number;
  conversion: number;
  exposedThrow: boolean;
  summary: string;
}
export interface LiveSnapshot {
  version: 'hexatrick-live-exhibition-v19'; mapId: LiveMapId; mapName: string; time: number; round: number;
  mapRuntimeId?: string;
  phase: 'freeze' | 'live' | 'post' | 'finished'; remaining: number; score: Record<FpsTeamId, number>;
  winner?: FpsTeamId; roundWinner?: FpsTeamId; roundReason: string; attackTeam: FpsTeamId;
  players: LivePlayer[]; events: LiveEvent[]; shots: LiveShot[]; smokes: LiveSmoke[]; fires: LiveFire[]; blasts: LiveBlast[]; bloodMarks: LiveBloodMark[];
  grenades: LiveGrenade[]; teams: Record<FpsTeamId, LiveTeamPlan>;
  droppedWeapons: DroppedWeapon[]; droppedUtility?: LiveDroppedUtility[]; droppedKits?: { id: number; x: number; z: number; level?: FpsPoint['level'] }[]; corpses?: LiveCorpse[]; teamReports?: LiveTeamReport[]; fireCues?: LiveFireCue[];
  smokeGrades?: LiveSmokeGradeRecord[];
  utilityGrades?: LiveUtilityGradeRecord[];
  destructibles?: { id: string; broken: boolean; hp: number }[];
  bomb: { level?: FpsPoint['level']; status: 'carried' | 'dropped' | 'planted' | 'defused' | 'exploded'; x: number; z: number; remaining: number; site?: 'A' | 'B'; plantStyle?: string; defuseStartedAt?: number; defusing?: boolean; /** A device dropped on purpose for one teammate; others leave it until the reservation ends. */ reservedFor?: string; reservedUntil?: number; droppedBy?: string; /** Parked on purpose where the team believes it is safe, until a plan, the clock or a threat recalls it. */ parked?: boolean; recalled?: boolean; parkedAt?: number };
  learning?: FpsLearningStats; mechanicsLearning?: FpsMechanicsStats; movementLearning?: FpsMovementStats; utilityLearning?: FpsUtilityLearningStats; utilityLearningByTeam?: Record<FpsTeamId, FpsUtilityLearningStats>;
}
