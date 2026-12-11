import { liveCoverRoute } from './fpsLivePlanning.ts';
import {LIVE_C4_RULES,liveC4Damage} from './fpsLiveBomb.ts';
import {evaluateLiveTacticalOpportunities,type LiveTacticalOpportunity,type LiveTacticalOption} from './fpsLiveOpportunities.ts';
import {createLiveOpportunityMemory,observeLiveOpportunity,liveOpportunityPrior} from './fpsLiveOpportunityLearning.ts';
import {evaluateLivePunish,liveTurnAwayReaction,type LivePunishChoice} from './fpsLivePunish.ts';
import {LIVE_UTILITY_AUDIBLE_RANGE,describeLiveUtility,readLiveUtilityPressure,recordLiveUtilitySignal,type LiveUtilitySignal} from './fpsLiveUtilityRead.ts';
import {anticipateLiveContact,recordLiveMotion,type LiveMotionObservation,type LiveAnticipation} from './fpsLiveAnticipation.ts';
import {buildLiveTacticalBelief,liveMarginalCoverage,liveTacticalPlays,liveTacticalTravelSeconds,liveWatchShare,projectLiveMotionRoute,rankLiveTacticalPlays,LIVE_TACTICAL_BELIEF_INTERVAL,type LiveTacticalBelief,type LiveTacticalPlay} from './fpsLiveTacticalMind.ts';
import type { PlayerCard } from '../types.ts';
import type { FpsIdentityExperiment, FpsTeamId } from './fpsTypes.ts';
import { scoreTacticalActions, fpsMentalResponse, fpsDecisionTemperature, FPS_IDENTITY_BALANCE, deriveFpsTendencies, effectiveTendency, evaluateCallResponse, describeIglLeadershipIdentity, topSignatureTendencies, type FpsPrimaryRole, type TacticalAction, type FpsTendencyValues, type CallResponseAction } from './fpsIdentity.ts';
import { fpsEpisodeExpired, fpsEpisodeHash, fpsEpisodeSeedFromDraw, fpsEpisodeUniform, selectFpsEpisodeOption } from './fpsDecisionEpisode.ts';
import { hydrateFpsIdentityContext, observedPersonalityTriggers } from './fpsIdentityMatch.ts';
import {FPS_CT_POSITIONS,fpsExecutionRole,naturalFpsIdentity,fpsBehaviorPreferences,emptyFpsObservedBehavior,observeFpsBehavior,observedFpsIdentity,type FpsPosition,type FpsObservedBehavior} from './fpsPlayerArchitecture.ts';
import { moveFpsActor, segmentHitsWall, type FpsPoint } from './fpsSpatialWorld.ts';
import { FONTESSA_EXHIBITION_RUNTIME_ID, LIVE_ACTOR_RADIUS, isVaultableRailing, type LiveJumpablePerch, distance } from './fpsLiveMap.ts';
import type { LiveDestructibleSpec, LiveMapId, LiveMapRuntime, LiveSolid, LiveTacticalProfile, LiveWorldPoint } from './fpsLiveMapTypes.ts';
import { getLiveMapRuntime } from './fpsLiveMapRegistry.ts';
import { type LiveSmokeLineup } from './fpsLiveLineups.ts';
import { planLiveSmokes, liveSmokeRequest } from './fpsSmokePlanner.ts';
import { classifyFpsUtilityThrow, judgeFpsUtilityOutcome, gradeFpsSmokeOutcome, gradeFpsFlashOutcome, gradeFpsHeOutcome, gradeFpsIncendiaryOutcome, FPS_UTILITY_PURPOSE_LABELS, type FpsFlashGradeInput, type FpsHeGradeInput, type FpsIncendiaryGradeInput, type FpsSmokeGradeBreakdown, type FpsSmokeGradeInput, type FpsUtilityGradeBreakdown, type FpsUtilityIntent, type FpsUtilityOutcome, type FpsUtilityRoundPhase } from './fpsUtilityPurpose.ts';
import { startLiveManualAim, stepLiveManualAim, liveAimTargetSize, liveSprayOffset, livePredictedSprayPull, sampleLiveSprayBias, liveSprayDelta, liveViewPunchScale, recoverLiveSpray, liveSpamInaccuracy, liveSprayRecovery, liveSprayBloom, evaluateLiveSprayCadence, liveTriggerReady, liveBoltAction, liveShotAngles, chooseLiveAimPoint, liveExpectedEngagement, computeLiveAnticipationReadiness, applyLiveAimPunch, type LiveManualAim, type LiveAimSkills, type LiveAimZone } from './fpsLiveGunplay.ts';
import { FpsUtilityLearner, FPS_FLASH_ALLY_HAZARD_LIMIT, findFpsThrowSpot, fpsBelievedDetonation, fpsFlashAllyHazard, fpsThrowClearsOverhead, fpsThrowSpotFailing, fpsUtilitySpot, fpsUtilitySpotKey, fpsUtilityThrowKey, scoreFpsPopFlashCandidate, type FpsThrowPlan, type FpsUtilityLearningOptions, type FpsUtilityLearningStats } from './fpsUtilityBrain.ts';
import { seedFpsUtilityBrain } from './fpsUtilityBrainStorage.ts';
import { generatedTacticalProfile } from './fpsLiveMapCandidates.ts';
import { liveConcealmentEnclosure, liveCornerHoldPoint, liveHideCornerPoint, nearbyCoverGap, livePositionDangerWeighted, liveThreatWeights, liveSiteHolds, prepareLiveSiteHolds, shouldLiveCrouchHold } from './fpsLivePositionDanger.ts';
import { canPeripherallyNotice, selectSmartDefenseHold, selectComplementaryWatchPoint, evaluateTeammateCombatOrientation, evaluateRetakeCohesion } from './fpsSpatialAwareness.ts';
import { assignFpsRoundDuties, FPS_ROUND_DUTY_LABELS, type FpsRoundDuty, type FpsDutyCandidate, type FpsDutyPhase, type FpsDutyWeapon } from './fpsRoundResponsibilities.ts';
import { evaluateLiveFlankOpportunity } from './fpsLiveFlankOpportunity.ts';
import { idleLiveHumanCommand, liveHumanMoveSpeed, liveHumanWish, liveHumanSprayKick, liveWeaponAutomatic, LIVE_HUMAN_PITCH_LIMIT, type LiveHumanCommand, type LiveHumanSlot } from './fpsLiveHumanControl.ts';
const LIVE_OPPORTUNITY_LABELS:Record<LiveTacticalOption,string>={continue:'Continue',contact:'Contact',execute:'Execute',split:'Split',
  rotate:'Rotate',regroup:'Regroup',probe:'Probe',contain:'Hold',reinforce:'Reinforce',retake:'Retake',save:'Save',fake:'Fake'};
const LIVE_THROW_LABELS:Record<LiveThrowStyle,string>={standard:'Normal throw',underhand:'Underhand',medium:'Medium throw',jump:'Jump throw','walk-jump':'Walk-jump throw','run-jump':'Run-jump throw',run:'Running throw',walk:'Walking throw',crouch:'Crouch throw','crouch-jump':'Crouch-jump throw',step:'Step throw','running-bounce':'Running bounce',banked:'Bank throw',overhead:'High lob'};
import { rankLiveSmokeLineups, canReachLiveOpeningLineup } from './fpsLiveLineupDecisions.ts';
import { LIVE_HITBOX, liveActorHeadY, liveHeldObjectVisionPoints,liveBodyVisionPoints, liveRayDirection, traceLiveActorHit, type LiveBodyVisionPart } from './fpsLiveBallistics.ts';
import { LIVE_STEP_HEIGHT } from './fpsLiveTerrain.ts';
import { liveSkills, liveDecisionInterval, liveReactionTime, livePressure, liveAimSpread, liveReportDelay, type LiveSkills } from './fpsLiveAttributes.ts';
import { emptyLiveImpact, type LiveImpact } from './fpsLiveImpact.ts';
import { LIVE_WEAPONS, LIVE_WEAPON_TIERS, LIVE_KNIFE, liveDrawTime, type LiveWeapon, type LiveEquippedWeapon } from './fpsLiveWeapons.ts';
import { buyLiveTeam, canCarryLiveUtility, type LiveBuyMode, type LiveBuyPlayer } from './fpsLiveEconomy.ts';
import { createEnemyEconomyTracker, observeEnemyWeapon, resetEnemyEconomyTracker, updateEnemyEconomyAfterRound, type LiveEnemyEconomyTracker } from './fpsLiveEconomyRead.ts';
import { buildMapControlZones, composeFreeDefenseTerritory, createTeamTerritoryState, evaluateEmptySpaceExpansion, refreshTeamTerritoryZones, type LiveControlZone, type LiveTeamTerritoryState, type LiveZoneId } from './fpsLiveTerritory.ts';
import { createTeamTimingState, evaluateAudioPunishWindow, findExpiringBarrierStage, openRotationExploitWindow, recordTeamChaos, shouldReleaseFlankTiming, zoneTimingGapCaution, type LiveTeamTimingState } from './fpsLiveTiming.ts';
import { advanceLiveVelocity, liveShotSpeedLimit, liveAccurateShotReady, liveAccuracySettleTime, applyLiveBulletTag, liveTagSpeedScale, planLiveDuelStrafe, steerAroundStaticCorner, livePeekMovementProfile, pickClearSidestepDirection, liveCornerTurnSpeed, scoreLiveBotJump, evaluateLiveDuelFootwork, LIVE_RUN_SPEED, LIVE_WALK_SPEED, LIVE_CROUCH_SPEED, LIVE_JUMP_GRAVITY, LIVE_JUMP_VELOCITY, LIVE_RELOAD_MOVE_SPEED, LIVE_LAND_RECOVERY_STAND, LIVE_LAND_RECOVERY_CROUCH, LIVE_LAND_SPEED_DAMPING, LIVE_STAND_BODY_HEIGHT, LIVE_CROUCH_BODY_HEIGHT, advanceLiveJump, applyLiveMovementInteractions, liveActorCollisionSpan, canInitiateLiveJump, liveEffectiveCrouchSpeed, type LiveStance } from './fpsLiveMovement.ts';
import { LIVE_SEED_ATTACK_PLAYS, LIVE_SEED_DEFENSE_PLAYS, liveSeedAttackPlay, liveSeedDefensePlay, type LiveAttackPlay, type LiveDefensePlay } from './fpsLivePlays.ts';
import { applyFpsPlaybookRound, chooseFpsPlay, FPS_PLAYBOOK_PROCESS_WEIGHT, createFpsOpponentModel, createFpsTeamPlaybook, fpsCounterPrior, loadFpsOpponentModel, loadFpsTeamPlaybook, recordFpsOpponentRound, summarizeFpsPlaybook, type FpsObservedRound, type FpsOpponentModel, type FpsPlaybookChange, type FpsPlaybookRound, type FpsTeamPlaybook } from './fpsLivePlaybook.ts';
import { LIVE_DEFENSE_CHOICES, LIVE_TACTIC_CHOICES, liveDefenseWeights, liveTacticWeights, liveOwnPredictability, chooseLiveTactic, type LiveCallerMental, chooseLiveDefenseSetup, createLiveProtocol, liveOrderActive, type LiveCallUtilityAssignment, type LiveInformationOrder, type LiveAttackProtocol, type LiveAttackStyle, type LiveAttackPhase, type LiveTacticArchetype, type LiveDefenseSetup, type LiveRoundHistory } from './fpsLiveTactics.ts';
import { createPlaybookExecutionState, noteAttackMilestone, noteDefenseMilestone, evaluatePlaybookExecution, type LivePlaybookExecutionState, type LivePlaybookExecutionEvaluation } from './fpsLivePlaybookExecution.ts';
import { createProRoundTracker, recordProCrosshairSample, recordProShotSample, recordProDuelSample, recordProTradeSample, recordProUtilitySample, recordProObjectivePlay, recordProSideGoalOutcome, recordProTradePosition, recordProDecisionSample, evaluateProRound, type LiveProRoundTracker, type LivePlayerProReview, type LiveProRoundCs2Context } from './fpsLiveProEvaluator.ts';
import { computeCs2PlayerRating } from './fpsCs2Scoring.ts';
import { evaluateSidePhaseBrief, evaluateCarrierAdvanceDecision, evaluateMovementUrgency, evaluateActionSaveValue, evaluateCombatCoverTradeoff, evaluateEntryWaitTradeoff, evaluatePostPlantPosture, evaluateLiveLanePosition, evaluateLiveContactPosition, evaluateSmokeEdgeTradeoff, evaluateFlankReleaseScore, evaluateTradeResponse, evaluateContactUtilityChoice, evaluateFollowVsSpread, evaluateConcealmentSmokeScore, selectBestUtilityCandidate, type LiveUtilityCandidate, liveOutnumbered } from './fpsLiveSidePriorities.ts';
import { createLiveCommsState, resetLiveCommsRound, buildFreezeHuddleTurn, evaluateMidRoundComms, buildPostRoundComms, type LiveCommsActorSummary, type LiveCommsMessage } from './fpsLiveComms.ts';
import { evaluateLiveExecuteOpportunity } from './fpsLiveExecuteOpportunity.ts';
import { LIVE_UTILITY_RULES, LIVE_UTILITY_FUSES, LIVE_HE_RULES, LIVE_FRIENDLY_FIRE_RULES, predictLiveGrenade, launchLiveGrenade, launchLiveGrenadeFromView, liveThrowViewPitch, stepLiveGrenade, liveGrenadeSightline, computeLiveThrowAngles, grenadeHitHorizontalSurface, isGrenadeOnSupportSurface, type LiveGrenade, type LiveGrenadeKind, type LiveThrowStyle } from './fpsLiveGrenades.ts';
import { advanceLiveAimYaw, deriveBotMouseSensitivity, liveRouteLookAhead, mouseSensitivityFromFactor } from './fpsLiveAim.ts';
import { emptyLiveIntel, rememberLiveIntel, strongestLiveIntel, assessLiveIntel, clearLiveIntel, liveIntelArea, describeLiveIntel, liveIntelBeliefs, hasObservedBomb, liveEnemyWeaponMix, weaponHintForWeapon, assessLiveWeaponThreat, type LiveIntelContact, type LiveIntelMemory, type LiveWeaponHint } from './fpsLiveIntel.ts';
import { fpsSkillProfileFromAttributes, pinFpsSkillProfile, fpsAbilityUnit, fpsActionAbility, fpsSkillRandom, type FpsSkillProfile, type FpsAbility, type FpsExecutionChannel } from './fpsSkillProfile.ts';
import { detailedReactionDelay, detailedSenseInterval, detailedAimYaw, detailedInputError, preparedAngleError, detailedThrowPoint, liveScorePressure, tickFpsMentalState, emptyFpsSkillDiagnostics, type FpsMentalState, type FpsSkillDiagnostics } from './fpsDetailedExecution.ts';
import { deriveFpsConsistency, fpsMatchFormNoiseScale } from './fpsConsistency.ts';
import { createLiveInfluenceGrid, resetLiveInfluenceGrid, recordInfluenceDanger, stampInfluenceFov, hasActiveInfluenceHeat, sampleInfluenceDanger, sampleInfluenceUncertainty, influenceCellIndex, type LiveTeamInfluenceGrid } from './fpsLiveInfluenceMap.ts';
import { createTacticalBlackboard, resetTacticalBlackboard, postBlackboardClaim, releaseActorBlackboard, hasBlackboardClaim, blackboardClaimedPoints, type LiveTacticalBlackboard, type LiveBlackboardKind } from './fpsLiveBlackboard.ts';
import { createUtilityPrepBt, createDuelMicroBt, tickBt, type BtNode } from './fpsBehaviorTree.ts';
import { recordFpsOpponentPattern, knownFpsTendency, knownFpsPattern, knownFpsSniperTendency, knownFpsDangerSpots, interpretFpsInformation, createFpsObservedOpponentHabits, recordFpsObservedOpponentRound, fpsOpponentExpectations, type FpsOpponentPattern, type FpsObservedOpponentHabits } from './fpsOpponentPatterns.ts';
import { canInvestigateLiveContact, shouldFakeLiveDefuse, chooseLiveApproach, liveAssaultApproaches, liveRetakeApproaches, liveCombatStrafe, liveSmokeOccludes, shouldCommitLivePlant, selectLivePosition, type LiveApproach } from './fpsLiveBrain.ts';
import { assignLiveObjective, discoverSiteCorridors, prepareSiteCorridors, planLiveBombEscape, createLiveRoutePlanner, liveRouteEvidenceKey, planLivePlant, planLivePostPlant, livePlantSite, selectClutchIsolationPoint, LIVE_PLANT_RULES, type LiveObjectiveAssignment } from './fpsLivePlanning.ts';
import type { SetPieceObservation } from './fpsSetPieceScoring.ts';
import type { FpsAudioCue } from './fpsBroadcastAudio.ts';
import { FpsLiveLearner, fpsLearningModelHash, type FpsLearningOptions, type FpsLearningStats } from './fpsLiveLearning.ts';
import { FpsAimHistory, FpsLiveMechanicsLearner, fpsFireContext, type FpsMechanicsOptions, type FpsMechanicsStats } from './fpsLiveMechanicsLearning.ts';
import { FpsLiveMovementLearner, fpsMovementContext, type FpsMovementAction, type FpsPeekMovementAction, type FpsMovementOptions, type FpsMovementStats } from './fpsLiveMovementLearning.ts';
import {createFpsTrafficModel,chooseFpsTrafficAction,scoreFpsTrafficOptions,type FpsTrafficAction,type FpsTrafficContext} from './fpsLiveTrafficLearning.ts';
import {choosePackage,nextPackageFlash,nextPackageItem,packageRankOccupancy,type PackageContext,type PackageFlashContext,type PackageItem,type PackageKind,type PackageTarget} from './fpsUtilityPackage.ts';
export { LIVE_WEAPONS } from './fpsLiveWeapons.ts';
export type { LiveWeapon } from './fpsLiveWeapons.ts';

export const LIVE_FPS_STEP = 1/30;
/** Highest ledge a bot will drop from by choice (metres); the map has no fall damage, this is a human limit. */
export const LIVE_MAX_LEDGE_DROP = 3.6;
/** How long a defender's death on a site keeps weight as evidence of an attack there (e-folding seconds). */
export const LIVE_FALLEN_SITE_MEMORY_SECONDS = 22;
/** How long "every remaining attacker seen on that site" keeps its weight once they leave sight (e-folding seconds). */
export const LIVE_LOCATED_MEMORY_SECONDS = 12;
/** Time scale over which a seen device carrier may have walked out of the area it was seen in (seconds). */
export const LIVE_CARRY_DOUBT_SECONDS = 5;
/** A defender this close to a site's centre holds it (metres): for coverage counts and for taking it as home. */
export const LIVE_SITE_HOLD_RADIUS = 24;
export type {
  LivePlayer, LiveRoundTelemetry, FpsPlaybookOptions, FpsPlaybookUpdate, LiveSimulationDiagnostics,
  LiveSimulationOptions, DroppedWeapon, LiveDroppedUtility, LiveFatalImpact, LiveCorpse, LiveTeamReport,
  LiveEvent, LiveShot, LiveSmoke, LiveFire, LiveBlast, LiveBloodMark, LiveTeamPlan, LiveFireCue, LiveSmokeGradeRecord, LiveUtilityGradeRecord, LiveSnapshot,
} from './fpsLiveActorTypes.ts';
import type {
  LiveActor as Actor, LivePlayer, LiveRoundTelemetry, FpsPlaybookOptions, FpsPlaybookUpdate,
  LiveSimulationDiagnostics, LiveSimulationOptions, DroppedWeapon, LiveDroppedUtility, LiveFatalImpact,
  LiveCorpse, LiveTeamReport, LiveEvent, LiveShot, LiveSmoke, LiveFire, LiveBlast, LiveBloodMark,
  LiveTeamPlan, LiveFireCue, LiveSmokeGradeRecord, LiveUtilityGradeRecord, LiveSnapshot, LiveCommitmentEndReason,
} from './fpsLiveActorTypes.ts';
import {
  FLASH_USEFUL_RANGE, LIVE_MAX_DROP_THROW_DIST, LIVE_INTERACT_PICKUP_DIST,
  other, clamp, localHash, angle, heading, closestShotApproach, describeNearbyDeathCover, liveArrivalFit,
} from './fpsLiveSimHelpers.ts';
export { describeNearbyDeathCover } from './fpsLiveSimHelpers.ts';

/** Browser-local live exhibition. Never creates an official match report or career write. */
/** One purchase made for a teammate during the freeze: a weapon for a named player or a spare grenade. */
type LiveBuyQueueEntry={weapon?:LiveWeapon;utility?:'flash'|'smoke'|'incendiary'|'he';to?:string};

export class FpsLiveSimulation {
  private readonly map:LiveMapRuntime;
  private actors:Actor[];
  private identity:FpsIdentityExperiment;
  private randomState:number;
  private readonly episodeSeed:number;
  private tickNumber=0;
  private friendlyDamage=0;
  private sequence=0;
  private time=0;
  private round=1;
  private phase:LiveSnapshot['phase']='freeze';
  private remaining=15;
  private score={blue:0,red:0};
  private losses={blue:0,red:0};
  private winner?:FpsTeamId;
  private roundWinner?:FpsTeamId;
  private roundReason='';
  private attackTeam:FpsTeamId='red';
  private site:'A'|'B'='A';
  private liveElapsed=0;
  private roundLiveAt=0;
  private bomb:LiveSnapshot['bomb']={status:'carried',x:0,z:-38,remaining:40};
  private nextBombTick=-1;
  private events:LiveEvent[]=[];
  private shots:LiveShot[]=[];
  private smokes:LiveSmoke[]=[];
  private fires:LiveFire[]=[];
  private blasts:LiveBlast[]=[];
  private bloodMarks:LiveBloodMark[]=[];
  private droppedWeapons:DroppedWeapon[]=[];
  private droppedUtility:LiveDroppedUtility[]=[];private droppedKits:{id:number;x:number;z:number;level?:FpsPoint['level']}[]=[];private corpses:LiveCorpse[]=[];private teamReports:LiveTeamReport[]=[];private firstBloodArea?:'A'|'B'|'Mid';
  private reports:{team:FpsTeamId;at:number;source:string;contact:LiveIntelContact}[]=[];
  private tacticalIntel:Record<FpsTeamId,LiveIntelMemory>={blue:emptyLiveIntel(),red:emptyLiveIntel()};
  private tacticalMotion:Record<FpsTeamId,Map<string,LiveMotionObservation>>={blue:new Map(),red:new Map()};
  private tacticalPatterns:Record<FpsTeamId,FpsOpponentPattern[]>={blue:[],red:[]};
  private tacticalClears:Record<FpsTeamId,Map<NonNullable<FpsPoint['level']>,Float32Array>>={blue:new Map(),red:new Map()};
  private tacticalBeliefs:Partial<Record<FpsTeamId,{belief:LiveTacticalBelief;until:number;deaths:number;planted:boolean}>>={};
  private informationOrders:Record<FpsTeamId,LiveInformationOrder>={blue:{mode:'hold',responders:[],until:0,strength:0,reason:'Hold the opening setup'},red:{mode:'hold',responders:[],until:0,strength:0,reason:'Gather information in the default'}};
  private influenceGrids!:Record<FpsTeamId,LiveTeamInfluenceGrid>;
  private blackboards:Record<FpsTeamId,LiveTacticalBlackboard>={blue:createTacticalBlackboard(),red:createTacticalBlackboard()};
  private enemyEconomy:Record<FpsTeamId,LiveEnemyEconomyTracker>={blue:createEnemyEconomyTracker(),red:createEnemyEconomyTracker()};
  private mapZones!:Record<LiveZoneId,LiveControlZone>;
  private territory:Record<FpsTeamId,LiveTeamTerritoryState>={blue:createTeamTerritoryState(0),red:createTeamTerritoryState(0)};
  private timing:Record<FpsTeamId,LiveTeamTimingState>={blue:createTeamTimingState(),red:createTeamTimingState()};
  private corpseDangerRecorded=new Set<string>();
  private utilityPrepTree?:BtNode<{actor:Actor}>;
  private duelMicroTree?:BtNode<{actor:Actor;target:Actor;dt:number}>;

  private influenceGrid(team:FpsTeamId):LiveTeamInfluenceGrid {
    if(!this.influenceGrids)this.influenceGrids={blue:createLiveInfluenceGrid(this.time,this.map.definition.influenceGrid),red:createLiveInfluenceGrid(this.time,this.map.definition.influenceGrid)};
    return this.influenceGrids[team];
  }
  private teamBlackboard(team:FpsTeamId):LiveTacticalBlackboard {
    if(!this.blackboards)this.blackboards={blue:createTacticalBlackboard(),red:createTacticalBlackboard()};
    return this.blackboards[team];
  }
  private heatSampler(team:FpsTeamId):((point:FpsPoint)=>number)|undefined {
    const grid=this.influenceGrid(team);
    return hasActiveInfluenceHeat(grid,this.time)?(point:FpsPoint)=>sampleInfluenceDanger(grid,point,this.time):undefined;
  }
  private uncertaintySampler(team:FpsTeamId):(point:FpsPoint)=>number {
    const grid=this.influenceGrid(team);
    return (point:FpsPoint)=>sampleInfluenceUncertainty(grid,point,this.time);
  }
  private planCommit=0;
  private nextInformationProbe:Record<FpsTeamId,number>={blue:0,red:0};
  private nextOpportunityAt:Record<FpsTeamId,number>={blue:0,red:0};
  /** Defender deaths per site already answered (or absorbed by defenders still holding it) this round. */
  private fallenAnswered:Record<FpsTeamId,{round:number;A:number;B:number}>={blue:{round:-1,A:0,B:0},red:{round:-1,A:0,B:0}};
  /** Where (and when) the defenders last saw every remaining attacker together this round: lawful sightings. */
  private locatedMemory:Partial<Record<FpsTeamId,{round:number;site:'A'|'B';at:number}>>={};
  /** Where (and when) the defenders last saw the device this round, kept after the sighting leaves intel memory. */
  private deviceMemory:Partial<Record<FpsTeamId,{round:number;site:'A'|'B';at:number;dropped:boolean}>>={};
  /** Opponent utility each team heard or saw this round (fpsLiveUtilityRead). */
  private utilitySignals:Record<FpsTeamId,LiveUtilitySignal[]>={blue:[],red:[]};
  private opportunityMemory={blue:createLiveOpportunityMemory(),red:createLiveOpportunityMemory()};
  private opportunityPending:Partial<Record<FpsTeamId,{
    choice:LiveTacticalOpportunity;context:string;at:number;round:number;alive:number;information:number;
    distance:number;objective:string;support:number;point?:FpsPoint;
  }>>={};
  private opportunityStats={evaluations:0,selected:{} as Record<string,number>,rejected:{} as Record<string,number>,
    interruptions:0,outcomes:{} as Record<string,number>,recent:[] as {
      at:number;team:FpsTeamId;selected:string;reason:string;candidates:LiveTacticalOpportunity[];
      travelSeconds:number;coordinationSeconds:number;outcome?:number;
    }[]};
  tacticalOpportunityDiagnostics(){
    return structuredClone(this.opportunityStats);
  }
  lastRoundProReviews():LivePlayerProReview[] {
    return this.latestProReviews.map((r)=>({...r,metrics:{...r.metrics},strengths:[...r.strengths],advice:[...r.advice]}));
  }
  matchProReviews():LivePlayerProReview[] {
    return this.matchProHistory.map((r)=>({...r,metrics:{...r.metrics},strengths:[...r.strengths],advice:[...r.advice]}));
  }
  lastRoundPlaybookExecution():Record<FpsTeamId,LivePlaybookExecutionEvaluation>|undefined {
    return this.lastPlaybookEvaluations?structuredClone(this.lastPlaybookEvaluations):undefined;
  }
  private roundSiteKills:Record<FpsTeamId,number>={blue:0,red:0};
  private confirmedDeaths=new Set<string>();
  private eliminations:{killer:string;victim:string;team:FpsTeamId;at:number;traded:boolean}[]=[];
  private protocol!:LiveAttackProtocol;
  private roundHistory:LiveRoundHistory[]=[];
  private opponentHabits:Record<FpsTeamId,FpsObservedOpponentHabits>={blue:createFpsObservedOpponentHabits(),red:createFpsObservedOpponentHabits()};
  private tacticArchetype:LiveTacticArchetype='default_pick';
  private defenseSetup:LiveDefenseSetup='standard';
  /** This round's plays: every tactical branch reads these fields (seed plays reproduce the archetypes). */
  private roundAttackPlay?:LiveAttackPlay;
  private roundDefensePlay?:LiveDefensePlay;
  /** The called play while it matches the current archetype/setup; otherwise that family's seed play. */
  private get attackPlay():LiveAttackPlay {const p=this.roundAttackPlay;return p&&p.family===this.tacticArchetype?p:LIVE_SEED_ATTACK_PLAYS[this.tacticArchetype];}
  private get defensePlay():LiveDefensePlay {const p=this.roundDefensePlay;return p&&p.family===this.defenseSetup?p:LIVE_SEED_DEFENSE_PLAYS[this.defenseSetup];}
  /** Per-team playbooks (only when a team brings one; otherwise the archetype choosers run unchanged). */
  private playbooks:Partial<Record<FpsTeamId,{options:FpsPlaybookOptions;book:FpsTeamPlaybook;opponents:FpsOpponentModel}>>={};
  private playbookExecution?:LivePlaybookExecutionState;
  private playExecutionBonuses:Record<FpsTeamId,Record<string,number>>={blue:{},red:{}};
  private lastPlaybookEvaluations?:Record<FpsTeamId,LivePlaybookExecutionEvaluation>;
  private proTracker?:LiveProRoundTracker;
  private latestProReviews:LivePlayerProReview[]=[];
  private matchProHistory:LivePlayerProReview[]=[];
  private roundKills=new Map<string,number>();
  private roundAssists=new Set<string>();
  private roundFlashAssists=new Set<string>();
  private roundTradedVictims=new Set<string>();
  private roundClutchCandidate:Partial<Record<FpsTeamId,{actorId:string;opponents:number}>>={};
  private commsState=createLiveCommsState();
  private roundVariant=0;
  /** P6: the site an active fake order is selling (the evaluator's `fake` option); none outside one. */
  private get fakeSite():'A'|'B'|undefined {
    const order=this.informationOrders?.[this.attackTeam];
    return order?.opportunityId?.startsWith('fake:')&&this.time<order.until?order.site:undefined;
  }
  /**
   * P6/P8.3: how the defenders have answered this team's fakes, from its own lawful forecast: each closed fake adds
   * one try and the strongest rotation read toward the sold site while it ran (0..1).
   */
  private fakeHistory:Record<FpsTeamId,{tried:number;answered:number;open?:{site:'A'|'B';best:number}}>={blue:{tried:0,answered:0},red:{tried:0,answered:0}};
  private closeFake(team:FpsTeamId){const h=this.fakeHistory[team];if(h.open){h.tried++;h.answered+=h.open.best;h.open=undefined;}}
  private postPlantPlanterId?:string;
  private grenades:LiveGrenade[]=[];
  private flashSightings=new Map<number,Map<string,number>>();
  private audioCues:FpsAudioCue[]=[];
  private fireCues:LiveFireCue[]=[];private fireCueSequence=0;
  private noiseMasks:{x:number;z:number;until:number;radius:number}[]=[];
  private openingSmokeTeams=new Set<FpsTeamId>();
  /** Natural tendencies are fixed per match; only the caller flag changes the displayed signature. */
  private signatureCache=new Map<string,{iglIdentity?:{label:string;summary:string};topTendencies:{key:string;label:string;value:number}[]}>();
  private tendencySignature(p:Actor) {
    const key=`${p.id}:${p.role==='caller'?1:0}`;
    let cached=this.signatureCache.get(key);
    if(!cached){
      const igl=p.role==='caller'?describeIglLeadershipIdentity(p.tendencies):undefined;
      cached={...(igl?{iglIdentity:{label:igl.label,summary:igl.summary}}:{}),topTendencies:topSignatureTendencies(p.tendencies,p.role==='caller',3)};
      this.signatureCache.set(key,cached);
    }
    return {iglIdentity:cached.iglIdentity?{...cached.iglIdentity}:undefined,topTendencies:cached.topTendencies.map(t=>({...t}))};
  }
  private completedSmokeLineups=new Set<string>();
  /** Per-round mutable state of map-defined destructible panels (e.g. Forno murder-hole shutter). */
  private destructibles=new Map<string,{spec:LiveDestructibleSpec;hp:number;broken:boolean;brokenAt?:number;brokenBy?:string}>();
  private resetDestructibles():void {
    this.destructibles.clear();
    for(const spec of this.map.definition.destructibles??[]){
      this.destructibles.set(spec.id,{spec,hp:spec.hp,broken:false});
    }
  }
  public getDestructibles():{id:string;broken:boolean;hp:number}[] {
    return [...this.destructibles.values()].map(d=>({id:d.spec.id,broken:d.broken,hp:d.hp}));
  }
  private intactDestructibleHit(from:LiveWorldPoint,to:LiveWorldPoint):{id:string;solid:LiveSolid;t:number}|undefined {
    if(this.destructibles.size===0)return undefined;
    let best:{id:string;solid:LiveSolid;t:number}|undefined;
    for(const entry of this.destructibles.values()){
      if(entry.broken)continue;
      const t=this.map.wallSegmentHit(from,to,entry.spec.solid);
      if(t!==undefined&&(!best||t<best.t))best={id:entry.spec.id,solid:entry.spec.solid,t};
    }
    return best;
  }
  private damageDestructible(id:string,amount:number,breaker?:Actor):void {
    const entry=this.destructibles.get(id);
    if(!entry||entry.broken||amount<=0)return;
    entry.hp=Math.max(0,entry.hp-amount);
    if(entry.hp>0)return;
    entry.broken=true;
    entry.brokenAt=this.time;
    entry.brokenBy=breaker?.id;
    this.visTickCache.clear();
    const s=entry.spec.solid;
    const center={x:(s.minX+s.maxX)/2,y:((s.baseY??0)+s.height)/2,z:(s.minZ+s.maxZ)/2};
    this.audioCues.push({kind:'destructibleBreak',material:entry.spec.material,x:center.x,y:center.y,z:center.z});
    const where=entry.spec.callout??this.map.callout(center);
    this.emit('utility',`${breaker?breaker.name:'Blast'} shattered ${entry.spec.name} · ${where}`,breaker?.team,breaker?.id);
    const radius=entry.spec.soundRadius??28;
    // Breaking a destructible shutter is loud and lawfully reveals the breaker's presence to nearby enemies.
    for(const listener of this.actors){
      if(listener.hp<=0||(breaker&&listener.team===breaker.team))continue;
      if(distance(listener,center)>radius)continue;
      this.observeIntel(listener,{
        key:`destructible:${id}`,observerId:listener.id,source:'gunfire',
        x:breaker?breaker.x:center.x,z:breaker?breaker.z:center.z,level:breaker?.level,
        observed:this.time,confidence:.90,uncertainty:1.8,
      });
      if(!this.duelCommitted(listener))listener.nextThink=this.time;
    }
  }
  /** Lawfully decide whether to shatter a nearby destructible shutter (e.g. Forno murder hole) for sightline/info. */
  private tryBreakNearbyDestructible(p:Actor):void {
    const breakDrive=this.tVal(p,'earlyAggression')*.42+this.tVal(p,'activeInformation')*.36+this.skill(p,'informationReading',p.skills.gameSense)*.22-this.tVal(p,'silentMovement')*.45;
    if(breakDrive<.28)return;
    const eyeY=(p.crouch?1.08:1.6)+(p.jumpY??0);
    for(const entry of this.destructibles.values()){
      if(entry.broken)continue;
      const s=entry.spec.solid;
      const cx=(s.minX+s.maxX)/2,cy=((s.baseY??0)+s.height)/2,cz=(s.minZ+s.maxZ)/2;
      const d=Math.hypot(cx-p.x,cz-p.z);
      if(d<1.0||d>10.5)continue;
      const yaw=Math.atan2(cx-p.x,cz-p.z);
      if(Math.abs(angle(yaw-p.yaw))>1.05)continue;
      const origin={x:p.x,y:eyeY,z:p.z},targetPt={x:cx,y:cy,z:cz};
      const wallHits=this.map.wallIntersections(origin,targetPt);
      if(wallHits.some(h=>h.t<.96))continue;
      if(d<=LIVE_KNIFE.reach+.45&&p.equipped==='knife'){
        p.yaw=yaw;p.lastSwing=this.time;p.swingAt=this.time+LIVE_KNIFE.windup;p.nextShot=this.time+LIVE_KNIFE.interval;
        return;
      }
      if(p.equipped!==p.weapon||p.ammo<=2)continue;
      const pitch=Math.atan2(cy-eyeY,Math.max(.1,d));
      p.yaw=yaw;p.pitch=pitch;
      p.ammo--;p.lastShot=this.time;p.nextShot=this.time+LIVE_WEAPONS[p.weapon].interval;
      this.audioCues.push({kind:'gunshot',weapon:p.weapon,x:p.x,y:eyeY,z:p.z});
      this.hear(p,30);
      this.traceShot(p,yaw,pitch,eyeY,p.weapon);
      return;
    }
  }
  /** Lineups that could not produce a legal throw this round; skipped, never counted as released. */
  private unthrowableSmokeLineups=new Set<string>();
  /** Calculated smoke throws in flight, scored against their intended spot when they pop. */
  private throwPlans=new Map<number,{plan:FpsThrowPlan;intended:FpsPoint;actorId:string;team:FpsTeamId;spot?:FpsPoint;spotKey?:string;throwAt?:number;exposedAtLaunch?:number;hpAtLaunch?:number;throwerDamagedAtPrep?:boolean}>();
  /** Active smokes still within their conversion tracking window (teammates advanced / enemies stalled). */
  private activeSmokeGrades=new Map<number,{grenadeId:number;team:FpsTeamId;attacking:boolean;actorId:string;intent:FpsUtilityIntent;input:FpsSmokeGradeInput;bloomAt:number;site:'A'|'B';protectedAllies:Set<string>;delayedEnemies:Set<string>;advanceStarts:Map<string,{dist:number;since:number}>;delayStarts:Map<string,{dist:number;since:number}>;nextSampleAt:number;lastScore:number}>();
  /** Rolling history of recently chosen approach/corridor keys per team to encourage multi-vector execute creativity. */
  private recentCorridors:Record<FpsTeamId,string[]>={blue:[],red:[]};
  /** Continuous 0..1 Flooding drive (T site overwhelm on pick/utility/eco or CT counter-flood space reclaim). */
  private teamFloodDrive(p:Actor,allies:readonly Actor[],phase:'regroup'|'breach'|'retake'):number {
    const order=this.informationOrders[p.team];
    const exploit=this.timing[p.team].exploitWindow;
    const exploitLive=!!exploit&&this.time<exploit.closesAt?1:0;
    const enemies=Math.max(1,this.knownEnemyCount(p.team));
    const manAdv=clamp((allies.length-enemies)/3,0,1);
    const buyMode=this.teamBuys[p.team]?.mode;
    const ecoForce=buyMode==='eco'||buyMode==='force'?.42:0;
    const weaponCat=LIVE_WEAPONS[p.weapon].category??'pistol';
    const closeGun=weaponCat==='smg'||weaponCat==='shotgun'||weaponCat==='pistol'?.22:0;
    if(p.attacking){
      const breachWave=phase==='breach'||(order.mode==='execute'&&order.executePhase==='breach'&&liveOrderActive(order,this.time))?.45:0;
      const recentKill=this.time-(p.lastKillAt??-100)<4.5?.32:0;
      const smokeBloom=this.smokes.some(s=>s.startedAt>this.time-4.5&&distance(s,this.map.definition.sites[this.site])<22)?.22:0;
      return clamp(breachWave+exploitLive*.38+manAdv*.28+ecoForce+closeGun*.5+recentKill+smokeBloom+(this.tVal(p,'rushCalling')-.5)*.30,0,1);
    }
    // CT counter-flood: reclaim contested/smoked space together when CTs have counter-aggression & nearby support.
    const counterAgg=this.tVal(p,'counterAggression')*.45+this.tVal(p,'territoryRecovery')*.35;
    const groupedSupport=allies.filter(a=>a!==p&&distance(a,p)<14).length>=1?.25:0;
    const recentEnemyUtil=readLiveUtilityPressure(this.utilitySignals[p.team],this.time).pressure[this.defenseHome(p)]>.35?.30:0;
    return clamp((counterAgg-.32)+groupedSupport+recentEnemyUtil+manAdv*.22+ecoForce*.6,0,1);
  }
  /** Continuous 0..1 Scaling drive (progressive connected front expansion onto uncleared frontier within tradeable support). */
  private teamScalingDrive(p:Actor,allies:readonly Actor[]):number {
    const space=this.tVal(p,'spaceCreation')*.38+this.tVal(p,'mapControlInitiative')*.32+this.tVal(p,'tradeSupport')*.22;
    const paired=allies.some(a=>a!==p&&distance(a,p)>=3&&distance(a,p)<=13)?.28:0;
    const exploit=this.timing[p.team].exploitWindow;
    const momentum=!!exploit&&this.time<exploit.closesAt?.28:this.time-(p.lastKillAt??-100)<5?.22:0;
    return clamp(space+paired+momentum-.18,0,1);
  }
  private recordCorridorChoice(team:FpsTeamId,key:string):void {
    if(!key.includes(':corridor:')&&!key.includes('flank')&&!key.includes('split'))return;
    const list=this.recentCorridors[team];
    if(list[list.length-1]===key)return;
    list.push(key);
    if(list.length>12)list.splice(0,list.length-12);
  }
  /** Match-wide graded smoke records exposed in LiveSnapshot for broadcast HUD & impact debrief. */
  private smokeGradeRecords:LiveSmokeGradeRecord[]=[];
  /** Match-wide graded utility records across all 4 grenade kinds (Smoke, Flash, HE, Incendiary). */
  private utilityGradeRecords:LiveUtilityGradeRecord[]=[];
  private activeUtilityGrades=new Map<number,{grenadeId:number;kind:'flash'|'he'|'incendiary';grenade:LiveGrenade;team:FpsTeamId;actorId:string;intent:FpsUtilityIntent;flashInput?:FpsFlashGradeInput;heInput?:FpsHeGradeInput;fireInput?:FpsIncendiaryGradeInput;startedAt:number;windowEnds:number;displacedIds:Set<string>;delayedIds:Set<string>;delayStarts:Map<string,number>;nextSampleAt:number;lastScore:number}>();
  private utilityLearner:FpsUtilityLearner;
  /** Per-team utility brains when each team brings its own lineage. */
  private teamUtilityLearners?:Record<FpsTeamId,FpsUtilityLearner>;
  private utilityFor(team:FpsTeamId):FpsUtilityLearner {return this.teamUtilityLearners?.[team]??this.utilityLearner;}
  /** Where to stand for a planned smoke target: this player's chosen spot, a remembered one, or the suggested one. */
  private smokeLaunchSpot(p:Actor,lineup:LiveSmokeLineup):FpsPoint {
    if(p.smokeLineupSpot)return p.smokeLineupSpot;
    const remembered=fpsUtilitySpot(this.utilityFor(p.team).brain,fpsUtilitySpotKey(this.map.id,'smoke',lineup.id,lineup.target));
    if(remembered&&this.map.walkable(remembered)&&distance(remembered,lineup.position)<=8.5){p.smokeLineupSpot={x:remembered.x,z:remembered.z,level:remembered.level};return p.smokeLineupSpot;}
    return lineup.position;
  }
  /** First floor contact of each calculated HE in flight, scored when it explodes. */
  private heFloorContacts=new Map<number,FpsPoint&{y:number}>();
  /** Where a teammate's grenade in flight was called for (the thrower's intended spot), not where it will land. */
  private grenadeCalledSpot(g:LiveGrenade):FpsPoint {
    const called=this.throwPlans.get(g.id)?.intended;if(called)return called;
    // No call on record: judge it by eye from its arc (where it would come down on this floor; no bounces).
    const gravity=LIVE_UTILITY_RULES.gravity,drop=Math.max(0,g.y-this.map.terrain.groundHeight(g));
    const t=(g.vy+Math.sqrt(g.vy*g.vy+2*gravity*drop))/gravity;
    return {x:g.x+g.vx*t,z:g.z+g.vz*t,level:g.level};
  }
  /**
   * Score a calculated throw when it goes off: smokes where they rest, fire where it bursts on
   * contact, HE where it first touched the floor, flashes where they popped (with sight of the spot).
   */
  private learnUtilityOutcome(grenade:LiveGrenade,tacticalAchieved?:boolean,smokeScore?:number):void {
    const thrown=this.throwPlans.get(grenade.id);if(!thrown)return;
    this.throwPlans.delete(grenade.id);
    const contact=grenade.kind==='he'?this.heFloorContacts.get(grenade.id):undefined;
    this.heFloorContacts.delete(grenade.id);
    const floor=this.map.terrain.groundHeight(thrown.intended);
    const landing=contact??{x:grenade.x,y:grenade.y,z:grenade.z,level:grenade.level};
    const sight=grenade.kind==='flash'?liveGrenadeSightline(grenade,{x:thrown.intended.x,y:floor+1.5,z:thrown.intended.z},this.map):undefined;
    const lesson=this.utilityFor(thrown.team).record({key:thrown.plan.key,plan:thrown.plan,intended:thrown.intended,landing,
      targetFloor:floor+.09,spot:thrown.spot,spotKey:thrown.spotKey,...(sight!==undefined?{sight}:{}),...(tacticalAchieved!==undefined?{tacticalAchieved}:{}),...(smokeScore!==undefined?{smokeScore}:{})});
    const thrower=this.actors.find(a=>a.id===thrown.actorId);
    if(grenade.kind==='smoke'&&thrower&&thrower.hp>0&&!lesson.success&&lesson.error>3)this.radio(thrower,lesson.onTargetFloor?'Smoke landed off — adjusting my lineup.':'Smoke caught the cover — need a higher arc.');
  }
  private teamBuys:Record<FpsTeamId,{mode:LiveBuyMode;reason:string}>={blue:{mode:'pistol',reason:''},red:{mode:'pistol',reason:''}};
  private pendingBuys=new Map<string,LiveBuyPlayer>();
  /** Weapons each player bought for teammates this round, and what is still to be bought and handed over. */
  private buyGifts=new Map<string,{to:string;weapon:LiveWeapon}[]>();
  private buyQueues=new Map<string,LiveBuyQueueEntry[]>();
  private detailed:boolean;
  private observationRandom:()=>number;
  private executionRandom:()=>number;
  private worldRandom:()=>number;
  /** Decision draws (think jitter, episode openings, approach samples): an extra think or wake never shifts another stream. */
  private decisionRandom:()=>number;
  /** Rotates which teammate hears a report first, so report wakes do not land in one tick. */
  private reportWakeSerial=0;
  /** The play behind each held T approach, kept so the shortlist can retain it (P10). */
  private approachPlays=new Map<string,LiveTacticalPlay>();
  private learner?:FpsLiveLearner;
  private mechanicsLearner?:FpsLiveMechanicsLearner;
  private readonly matchAimHistory = new FpsAimHistory();
  private readonly freezeAimLearning: boolean;
  private movementLearnerGlobal?:FpsLiveMovementLearner;
  private readonly untrainedTraffic=createFpsTrafficModel();
  private teamLearners:Partial<Record<FpsTeamId,FpsLiveLearner>>={};
  private teamMechanics:Partial<Record<FpsTeamId,FpsLiveMechanicsLearner>>={};
  private teamMovement:Partial<Record<FpsTeamId,FpsLiveMovementLearner>>={};
  private onRoundComplete?:LiveSimulationOptions['onRoundComplete'];
  private roundOrderObservation:NonNullable<LiveRoundTelemetry['orders']>={};
  private routeLearner(team:FpsTeamId){return this.teamLearners[team]??this.learner;}
  private combatLearner(team:FpsTeamId){return this.teamMechanics[team]??this.mechanicsLearner;}
  private movementLearner(team:FpsTeamId){return this.teamMovement[team]??this.movementLearnerGlobal;}
  private learningRandom:()=>number;
  private mechanicsRandom:()=>number;
  private movementRandom:()=>number;
  private learningEpisode='';
  private learningPlansRemaining=1;
  private navigationWarmups:{from:FpsPoint;to:FpsPoint}[]=[];
  private navigationWarmIndex=0;

  constructor(blue:PlayerCard[],red:PlayerCard[],seed:number,identity:FpsIdentityExperiment,options:LiveSimulationOptions={}) {
    if(blue.length!==5 || red.length!==5 || new Set([...blue,...red].map(p=>p.id)).size!==10) throw Error('A live exhibition needs ten distinct players.');
    if(!Number.isInteger(seed) || seed<1 || seed>2147483647) throw Error('Invalid exhibition seed.');
    this.map=getLiveMapRuntime(options.mapId??'fontessa', options.exhibitionMap);
    this.mapZones=buildMapControlZones(this.map);
    this.utilityLearner=new FpsUtilityLearner(options.utilityLearning??{mode:'frozen',model:seedFpsUtilityBrain()});
    if(options.teamLearning?.blue?.utilityLearning||options.teamLearning?.red?.utilityLearning){
      const shared=options.utilityLearning??{mode:'frozen' as const,model:seedFpsUtilityBrain()};
      this.teamUtilityLearners={blue:new FpsUtilityLearner(options.teamLearning.blue?.utilityLearning??shared),red:new FpsUtilityLearner(options.teamLearning.red?.utilityLearning??shared)};
    }
    this.influenceGrids={blue:createLiveInfluenceGrid(0,this.map.definition.influenceGrid),red:createLiveInfluenceGrid(0,this.map.definition.influenceGrid)};
    this.bomb={status:'carried',x:this.map.definition.spawns.attackers.x,z:this.map.definition.spawns.attackers.z,level:this.map.definition.spawns.attackers.level,remaining:40};
    this.identity=hydrateFpsIdentityContext(identity,[...blue,...red].map(p=>p.id));
    // Hidden consistency trait (capability, not a tendency) with a seeded per-match form roll. Form only
    // widens or narrows execution noise: effective consistency = 1 - (1 - consistency) x form.
    this.diagnostics=options.diagnostics??{};
    if(!this.diagnostics.noConsistency)for(const card of [...blue,...red]){
      const natural=deriveFpsConsistency(this.identity.players[card.id].personality,this.identity.players[card.id].dna)/100;
      this.matchConsistency.set(card.id,Math.max(0,Math.min(1,1-(1-natural)*fpsMatchFormNoiseScale(natural,seed,card.id))));
    }
    this.randomState=seed;
    this.episodeSeed=seed;
    this.detailed=true;
    if(options.skillProfiles&&Object.keys(options.skillProfiles).length!==10)throw Error('Detailed exhibitions require exactly ten versioned skill profiles.');
    this.observationRandom=this.detailed?fpsSkillRandom(seed,'observation-v1'):this.random;
    this.executionRandom=this.detailed?fpsSkillRandom(seed,'execution-v1'):this.random;
    this.worldRandom=this.detailed?fpsSkillRandom(seed,'world-v1'):this.random;
    this.decisionRandom=fpsSkillRandom(seed,'decision-v1');
    this.learningRandom=fpsSkillRandom(seed,'navigation-learning-v1');
    this.mechanicsRandom=fpsSkillRandom(seed,'combat-mechanics-learning-v1');
    const movementRandom=fpsSkillRandom(seed,'movement-choice-learning-v1');
    this.movementRandom=movementRandom;
    if(options.learning)this.learner=new FpsLiveLearner(options.learning,this.map);
    this.freezeAimLearning = options.freezeAimLearning ?? false;
    if(options.mechanicsLearning)this.mechanicsLearner=new FpsLiveMechanicsLearner(options.mechanicsLearning);
    if(options.movementLearning)this.movementLearnerGlobal=new FpsLiveMovementLearner(options.movementLearning);
    this.onRoundComplete=options.onRoundComplete;
    for(const team of ['blue','red'] as const){
      const playbook=options.teamLearning?.[team]?.playbook;
      if(playbook){
        const loaded=playbook.model?loadFpsTeamPlaybook(structuredClone(playbook.model)):undefined;
        this.playbooks[team]={options:playbook,book:loaded&&loaded.map===this.map.id?loaded:createFpsTeamPlaybook(this.map.id),
          opponents:(playbook.opponents?loadFpsOpponentModel(structuredClone(playbook.opponents)):undefined)??createFpsOpponentModel()};
      }
    }
    for(const team of ['blue','red'] as const){
      const settings=options.teamLearning?.[team];
      if(settings?.learning)this.teamLearners[team]=new FpsLiveLearner(settings.learning,this.map);
      if(settings?.mechanicsLearning)this.teamMechanics[team]=new FpsLiveMechanicsLearner(settings.mechanicsLearning);
      if(settings?.movementLearning)this.teamMovement[team]=new FpsLiveMovementLearner(settings.movementLearning);
    }
    const learningState=[this.learner?fpsLearningModelHash(this.learner.initial):'',this.mechanicsLearner?localHash(JSON.stringify(this.mechanicsLearner.initial)): '',
      this.movementLearnerGlobal?localHash(JSON.stringify(this.movementLearnerGlobal.model)): ''].join(':');
    this.learningEpisode=options.episodeId??`${seed}:${localHash(learningState)}`;
    if(this.learningEpisode.length>80)throw Error('Episode identifier too long');
    this.actors=[...blue,...red].map<Actor>((card,index)=>{
      const tendencies=deriveFpsTendencies(this.identity.players[card.id].personality,this.identity.players[card.id].dna,this.identity.players[card.id].tendencyOverrides);
      const mouseSens=deriveBotMouseSensitivity({id:card.id,tendencies,sniping:card.stats.sniping,entry:card.stats.entry});
      return {
      id:card.id,name:card.name,team:index<5?'blue':'red',attacking:index>=5,role:'trade',slot:index%5,
      x:0,z:0,yaw:0,pitch:0,hp:100,armor:0,cash:800,weapon:'pistol',ammo:12,reserve:60,reload:0,reloadDuration:0,reloadSilent:false,reloadRounds:0,
      kills:0,deaths:0,assists:0,scopeState:'hip',scopeLevel:0,scopeUntil:0,damageLedger:new Map(),action:'Buying',bomb:false,kit:false,flash:0,smoke:0,incendiary:0,he:0,blinded:0,channel:0,
      personality:this.identity.players[card.id].personality.name,behavior:emptyFpsObservedBehavior(),
      tendencies,mouseEdpi:mouseSens.edpi,mouseSensFactor:mouseSens.factor,
      reaction:.45-clamp((card.stats.positioning??50)/100,0,1)*.2,
      skills:liveSkills(card.stats),exertion:0,callout:this.map.callout(this.map.definition.spawns.attackers),intent:'Prepare the round',
      impact:emptyLiveImpact(),engagementShots:0,engagementDamaged:false,openingAttempted:false,
      speed:0,stance:'hold',crouch:false,crouchUntil:0,crouchFatigue:0,crouchCooldownUntil:0,crouchTransition:0,lastCrouchToggleAt:-100,vx:0,vz:0,nextFootstep:0,nextAudioFootstep:0,stillSince:0,wasCrouched:false,nextPeek:0,cleared:new Map(),clearUntil:0,lookAwayUntil:0,
      jump:false,jumpY:0,jumpVy:0,airLaunchVx:undefined,airLaunchVz:undefined,airCrouchTuck:false,landRecoveryUntil:0,strafeDirection:1,strafeUntil:0,glockBurstRemaining:0,
      equipped:'pistol',weaponReady:0,lastSwing:-100,reactionVariation:1,equipUntil:0,
      information:'No current contact — watch the assigned angle',intel:emptyLiveIntel(),intelManaged:false,sentReports:new Map(),
      profile:options.skillProfiles?pinFpsSkillProfile(options.skillProfiles[card.id],card.id):pinFpsSkillProfile(fpsSkillProfileFromAttributes(card.id,card.stats,seed,'2026-11-14T00:00:00.000Z'),card.id),
      motor:emptyFpsSkillDiagnostics(),mentalState:{setback:0,attentionDebt:0,exertion:0},patterns:[],pendingCues:[],recoil:0,recoilPitch:0,preparedError:0,panicUntil:0,flickOvershoot:0,
      motionSamples:new Map(),prefireAt:0,noticedEnemies:[],probeVisited:new Set(),knownSmokes:[],
      acquired:0,nextShot:0,nextThink:0,decision:'prepare',path:[],contactAt:-100,
      lastMoved:-100,lastShot:-100,utilityAt:0,damageAt:-100,
      seenAt:-100,nextSense:0,burst:0,pressure:0,retreatUntil:0,reportAt:-100,stuckFor:0,
    };});
    this.startRound();
  }

  private random=()=>{
    let n=this.randomState+=0x6D2B79F5;
    n=Math.imul(n^(n>>>15),n|1);n^=n+Math.imul(n^(n>>>7),n|61);
    return ((n^(n>>>14))>>>0)/4294967296;
  };
  /** Per-player match consistency (0..1): scales execution noise only, never a mean accuracy/damage/reaction bonus. */
  private readonly matchConsistency=new Map<string,number>();
  /** Next time each bot may scan its surroundings for a ledge worth dropping off (route choice, not every tick). */
  private readonly ledgeScanAt=new Map<string,number>();
  /** Each saver's self-chosen spot for this round (re-scored when it expires or the area turns dangerous). */
  private readonly saveSpots=new Map<string,{point:FpsPoint;watch?:FpsPoint;until:number;round:number}>();
  private diagnostics:LiveSimulationDiagnostics={};
  /** Effective consistency for this match (diagnostics and tests; never shown to viewers). */
  executionConsistency(id:string):number|undefined {return this.matchConsistency.get(id);}
  /**
   * Fake plant as a scored choice (P15): the bait value of a lawfully known nearby opponent drawn by the plant sound,
   * read with the planter's judgment and lean, against the clock the fake spends. Only a clock that cannot fit the hold
   * and a restarted plant is a rule. The choice is drawn from the planter's decision episode, never a fresh roll.
   */
  private fakePlantChoice(p:Actor,reported:ReturnType<typeof strongestLiveIntel>):boolean {
    const slack=this.remaining-LIVE_PLANT_RULES.seconds-1.4-p.channel;
    if(slack<=0)return false;
    const threat=reported?Math.exp(-reported.age/1.2)*Math.exp(-Math.max(0,distance(p,reported)-6)/8)*(reported.source==='sight'?1:.6):0;
    const judgment=this.skill(p,'decisionMaking',p.skills.gameSense),reading=this.skill(p,'informationReading',p.skills.gameSense);
    const fake=-1.6+threat*(1.6+1.2*judgment)+(this.tVal(p,'fakePlant')-.5)*.9+(reading-.5)*.5-3*Math.exp(-slack/6);
    const seed=p.decisionEpisode?.seed??fpsEpisodeHash(this.round,p.id);
    return selectFpsEpisodeOption([{key:'fake-plant',score:fake},{key:'plant',score:0}],o=>o.score,o=>o.key,fpsDecisionTemperature(judgment),seed)!.key==='fake-plant';
  }
  /**
   * Spots of a map-generated list in the order this player values them (P3 step 5), replacing slot indexing: nearer
   * spots, fresh lawful evidence near a spot, and distance from teammates' seen positions and told destinations; a
   * stable per-player, per-round draw separates near-equal spots, so teammates spread without an assigned index.
   */
  private rankGeneratedSpots<T extends FpsPoint>(p:Actor,spots:readonly T[]):T[]{
    if(spots.length<2)return [...spots];
    const beliefs=liveIntelBeliefs(p.intel,this.time);
    const mates=this.toldMates(p,this.actors.filter(a=>a!==p&&a.team===p.team&&a.hp>0));
    const seed=fpsEpisodeHash(this.round,p.id);
    const value=(spot:T)=>{
      let v=-distance(p,spot)/12+(fpsEpisodeUniform(seed,`${spot.x.toFixed(1)},${spot.z.toFixed(1)}`)-.5)*.5;
      for(const b of beliefs)v+=b.certainty*Math.exp(-distance(b,spot)/8)*.6;
      for(const m of mates)v-=Math.exp(-distance(m.goal??m,spot)/5)*.8;
      return v;
    };
    return spots.map(spot=>({spot,v:value(spot)})).sort((a,b)=>b.v-a.v).map(x=>x.spot);
  }
  /** Lawful-evidence argmax; a seeded draw from the decision stream breaks only exact ties (P15). */
  private probeArgmax<T>(p:Actor,options:readonly T[],value:(option:T)=>number):T {
    const scored=options.map(o=>({o,v:value(o)})),best=Math.max(...scored.map(x=>x.v));
    const tied=scored.filter(x=>x.v>=best-1e-9);
    return tied.length===1?tied[0].o:tied[Math.min(tied.length-1,Math.floor(this.decisionRandom()*tied.length))].o;
  }
  /** Danger of standing at `point` against the team's lawful threat pockets, weighted per bearing (P4). */
  private threatDanger(p:Actor,point:FpsPoint,crouch=false,standY?:number):number {
    return livePositionDangerWeighted(this.map,point,liveThreatWeights(this.tacticalBeliefFor(p).pockets,point),crouch,standY).danger;
  }
  /** The caller's transient mental response between rounds (P7): strain from setbacks and the score, by personality. */
  private callerMental(caller?:Actor):LiveCallerMental|undefined {
    const identity=caller&&this.identity.players[caller.id];
    if(!caller||!identity)return undefined;
    const response=fpsMentalResponse(fpsBehaviorPreferences(identity.personality),{setback:caller.mentalState.setback,pressure:false,
      confidence:clamp(.5+(this.score[caller.team]-this.score[other(caller.team)])*.025-.16*this.scorePressure(caller),.1,.9),
      composure:this.skill(caller,'composure',caller.skills.clutch)});
    return {variation:response.variation,caution:response.caution};
  }
  private skill(p:Actor,key:FpsExecutionChannel,legacy:number):number {
    if(key==='consistency'){const value=this.matchConsistency.get(p.id);if(value!==undefined)return value;}
    return p.profile?fpsAbilityUnit(p.profile,key,LIVE_WEAPONS[p.weapon].category==='sniper'):legacy;
  }
  private tVal(p:Actor,key:string):number {
    const id=this.identity.players[p.id],team=this.identity.teams[p.team];
    return effectiveTendency(p.tendencies,key,{coach:team.coach,plan:team.plan,chemistry:team.chemistry,familiarity:id.familiarity,isIgl:p.role==='caller',
      pressure:p.pressure,pressureSensitivity:fpsBehaviorPreferences(id.personality).pressureSensitivity});
  }
  /**
   * The designated IGL remains the team's caller for the whole round — even after dying, they continue
   * calling on team comms from spectated lawful team intel (just like CS). While alive and combat-locked,
   * a trusted secondary voice with mid-round initiative can step in briefly.
   */
  private activeCaller(allies:Actor[]):Actor|undefined {
    const teamId=allies[0]?.team;
    const designatedIgl=teamId?this.actors.find(a=>a.team===teamId&&a.role==='caller'):undefined;
    if(designatedIgl){
      if(designatedIgl.hp<=0)return designatedIgl;
      if(!this.inImmediateFight(designatedIgl)||this.tVal(designatedIgl,'secondaryCallerTrust')<.45)return designatedIgl;
      const living=[...allies].filter(a=>a!==designatedIgl).sort((a,b)=>(this.skill(b,'calling',b.skills.leadership)+this.tVal(b,'midroundInitiative')*.25)-(this.skill(a,'calling',a.skills.leadership)+this.tVal(a,'midroundInitiative')*.25)||a.slot-b.slot);
      return living.find(a=>this.tVal(a,'midroundInitiative')>.58&&!this.inImmediateFight(a))??designatedIgl;
    }
    const ranked=[...allies].sort((a,b)=>Number(b.role==='caller')-Number(a.role==='caller')||(this.skill(b,'calling',b.skills.leadership)+this.tVal(b,'midroundInitiative')*.25)-(this.skill(a,'calling',a.skills.leadership)+this.tVal(a,'midroundInitiative')*.25)||a.slot-b.slot);
    return ranked[0];
  }
  /**
   * This round's job. A roster role changed after the election (lab overrides, scenario tests) is
   * authoritative until the next election, so the job never contradicts the current roster role.
   */
  private duty(p:Actor):FpsRoundDuty {
    const d=p.roundDuty;
    if(d&&d.base===p.role)return d.duty;
    return p.role==='caller'?'trade':p.role;
  }
  private dutyRefreshAt:Record<FpsTeamId,number>={blue:0,red:0};
  /** The last job lost to a death, so the next holder can say why the job moved. */
  private dutyLoss:Partial<Record<FpsTeamId,{name:string;duty:FpsRoundDuty;at:number}>>={};
  private dutyPhase(attacking:boolean):FpsDutyPhase {
    // Freeze time is always an opening (the device state is still last round's until it is handed out).
    if(this.phase==='freeze')return 'opening';
    if(this.bomb.status==='planted')return attacking?'post-plant':'retake';
    const order=this.informationOrders[this.attackTeam];
    return attacking&&order.mode==='execute'&&liveOrderActive(order,this.time)?'execute':'opening';
  }
  private dutyWeapon(weapon:LiveWeapon):FpsDutyWeapon {
    const c=LIVE_WEAPONS[weapon].category??'rifle';
    return c==='sniper'||c==='smg'||c==='shotgun'||c==='pistol'||c==='heavy'?c:'rifle';
  }
  /**
   * Re-elect the team's round jobs from lawful team state (positions, health, weapons and grenades
   * are on radar/HUD; nothing about the opponents is read). At round start jobs are set at once.
   * Mid-round a changed job is a call: it takes time to communicate (caller skill, team comms, a
   * caller busy fighting, or nobody directing at all), so handovers are never instant or perfect.
   */
  private refreshRoundDuties(team:FpsTeamId,immediate=false):void {
    if(this.diagnostics.staticRoles)return;
    const allies=this.actors.filter(a=>a.team===team&&a.hp>0&&a.position);
    if(!allies.length)return;
    const attacking=allies[0].attacking,sys=this.identity.teams[team];
    const caller=this.activeCaller(allies);
    // A designated IGL always directs; a secondary voice only with real mid-round initiative.
    const directing=caller&&(caller.role==='caller'||this.tVal(caller,'midroundInitiative')>.58)?caller:undefined;
    const sites=this.map.definition.sites;
    // Lanes come from the map's generated corridors, and travel is walkable route time (Wave 3, P12 step 2).
    const corridors=attacking?discoverSiteCorridors(this.map,this.site):[];
    const entryLane=corridors.some(c=>c.purpose==='entry')?corridors.filter(c=>c.purpose==='entry'):corridors;
    const routeSeconds=(p:FpsPoint,pt:FpsPoint)=>this.map.pathLength(p,pt)/LIVE_RUN_SPEED;
    const candidates:FpsDutyCandidate[]=allies.map(p=>{
      const bought=this.phase==='freeze'?this.pendingBuys.get(p.id):undefined,inv=bought??p;
      const home=attacking?undefined:this.defenseHome(p);
      const lane=attacking?entryLane.map(c=>c.point):[sites[home!]];
      const unit=(key:'rifling'|'sniping'|'entry'|'utility'|'positioning'|'shotcalling',legacy:number)=>p.profile?fpsAbilityUnit(p.profile,key,false):legacy;
      return {id:p.id,slot:p.slot,position:p.position!,isIgl:p.role==='caller',hp:p.hp,weapon:this.dutyWeapon(bought?.weapon??p.weapon),bomb:p.bomb,
        smoke:inv.smoke,flash:inv.flash,incendiary:inv.incendiary,he:inv.he,travel:lane.length?Math.min(...lane.map(pt=>routeSeconds(p,pt))):undefined,home,
        attributes:{rifling:unit('rifling',p.skills.mechanics),sniping:unit('sniping',p.skills.mechanics),entry:unit('entry',p.skills.mechanics),
          utility:unit('utility',p.skills.teamwork),positioning:unit('positioning',p.skills.gameSense),shotcalling:unit('shotcalling',p.skills.leadership)},
        tendency:key=>this.tVal(p,key),preferences:fpsBehaviorPreferences(this.identity.players[p.id].personality),
        instruction:this.identity.players[p.id].instruction,current:p.roundDuty&&p.roundDuty.base===p.role?p.roundDuty.duty:undefined};
    });
    const threatFrom=!attacking&&caller?assessLiveIntel(caller.intel,this.time,this.map.intelArea):undefined;
    const result=assignFpsRoundDuties(candidates,{side:attacking?'t':'ct',phase:this.dutyPhase(attacking),
      siteThreat:threatFrom?{A:threatFrom.A.strength,B:threatFrom.B.strength}:undefined,
      leader:directing?key=>this.tVal(directing,key):undefined,leaderIsIgl:directing?.role==='caller',
      structure:(sys.plan.structure+sys.coach.rigidity)/2,freedom:(sys.plan.freedom+sys.coach.freedom)/2});
    const callerSkill=directing?this.skill(directing,'calling',directing.skills.leadership):.3;
    const busy=!!directing&&this.inImmediateFight(directing);
    // An IGL who shares responsibility leaves a team that re-organises itself quickly while the IGL is
    // fighting or dead (a team habit, so the designated IGL's trait counts even after death).
    const igl=this.actors.find(a=>a.team===team&&a.role==='caller'),sharing=igl?this.tVal(igl,'responsibilitySharing'):.5;
    const delay=.35+(1-callerSkill)*.6+(1-sys.chemistry.communication)*.5+((directing?0:.8)+(busy?.6:0))*(1.2-sharing*.8);
    const loss=this.dutyLoss[team];
    for(const r of result){
      const p=allies.find(a=>a.id===r.id)!;
      const current=p.roundDuty&&p.roundDuty.base===p.role?p.roundDuty:undefined;
      const reason=loss&&loss.duty===r.duty&&this.time-loss.at<8&&current?.duty!==r.duty?`${FPS_ROUND_DUTY_LABELS[r.duty]} — ${loss.name} down`:r.reason;
      const home=r.home??current?.home;
      if(immediate||!current){p.roundDuty={duty:r.duty,base:p.role,since:this.time,reason,...(home?{home}:{})};p.escortId=undefined;continue;}
      const moving=!!r.home&&r.home!==current.home;
      if(current.duty===r.duty&&!moving){current.pending=undefined;continue;}
      if(current.pending?.duty===r.duty&&current.pending.home===r.home)continue;
      current.pending={duty:r.duty,at:this.time+delay,reason,...(moving?{home:r.home}:{})};
    }
    // The entry gets one paired trader: who values trading and covering, and is close enough to be useful.
    if(attacking&&this.bomb.status!=='planted'){
      const entry=allies.find(a=>this.duty(a)==='entry');
      const kept=entry?allies.find(a=>a.tradeFor===entry.id&&a!==entry&&['trade','support'].includes(this.duty(a))&&!a.bomb):undefined;
      for(const a of allies)if(a!==kept)a.tradeFor=undefined;
      let primaryPartner=kept;
      if(entry&&!primaryPartner&&allies.length>=2){
        const fit=(a:Actor)=>this.tVal(a,'tradePriority')*.8+this.tVal(a,'teammateCover')*.4+(this.duty(a)==='trade'?.35:0)-distance(a,entry)/12;
        primaryPartner=allies.filter(a=>a!==entry&&!a.bomb&&['trade','support'].includes(this.duty(a))&&distance(a,entry)<35)
          .sort((a,b)=>fit(b)-fit(a)||a.slot-b.slot)[0];
        if(primaryPartner)primaryPartner.tradeFor=entry.id;
      }
      if(entry&&primaryPartner&&allies.length>=4){
        const secondMate=allies.filter(a=>a!==entry&&a!==primaryPartner&&!a.bomb&&this.duty(a)!=='lurker'&&distance(a,primaryPartner)<24)
          .sort((a,b)=>(this.tVal(b,'tradePriority')-distance(b,primaryPartner)/18)-(this.tVal(a,'tradePriority')-distance(a,primaryPartner)/18))[0];
        if(secondMate)secondMate.tradeFor=primaryPartner.id;
      }
    }
    // An isolated carrier gets one escort: skip <=2 alive or active rotate calls.
    if(attacking&&this.bomb.status==='carried'&&!immediate){
      const carrier=allies.find(a=>a.bomb),order=this.informationOrders[team];
      const rotating=order.mode==='rotate'&&liveOrderActive(order,this.time);
      const isolated=!!carrier&&allies.length>=3&&!rotating&&!allies.some(a=>a!==carrier&&distance(a,carrier)<12)&&this.duty(carrier)!=='lurker';
      const freeTraders=allies.filter(a=>a!==carrier&&!this.inImmediateFight(a)&&this.duty(a)==='trade');
      const escortEligible=(a:Actor)=>a!==carrier&&!this.inImmediateFight(a)&&(this.duty(a)==='trade'||(freeTraders.length===0&&this.duty(a)==='support'));
      for(const a of allies)if(a.escortId&&(!isolated||a.escortId!==carrier!.id||!escortEligible(a)||distance(a,carrier!)<8))a.escortId=undefined;
      if(isolated&&!allies.some(a=>a.escortId===carrier!.id)){
        const weight=(a:Actor)=>distance(a,carrier!)*(1.3-this.tVal(a,'bombProtection')*.6)+(a.tradeFor?10:0);
        const escort=allies.filter(a=>escortEligible(a)&&distance(a,carrier!)<45)
          .sort((a,b)=>weight(a)-weight(b)||a.slot-b.slot)[0];
        if(escort){escort.escortId=carrier!.id;this.radio(escort,`${carrier!.name} is alone with the bomb — I'll cover the bomb.`);}
      }
    }
  }
  /** Apply communicated handovers and re-elect jobs about once a second (cheap: five players, no pathing). */
  private updateRoundDuties():void {
    for(const team of ['blue','red'] as const){
      for(const p of this.actors){
        const d=p.roundDuty;
        if(p.team!==team||p.hp<=0||!d?.pending||this.time<d.pending.at)continue;
        const previous=d.duty,next=d.pending,home=next.home??d.home;
        p.roundDuty={duty:next.duty,base:d.base,since:this.time,reason:next.reason,...(home?{home}:{})};
        // One call hands a single-holder job over: the old holder lets go when the new one takes it.
        if(next.duty==='entry'||next.duty==='support'||next.duty==='lurker')for(const mate of this.actors){
          const md=mate.roundDuty;
          if(mate===p||mate.team!==team||mate.hp<=0||!md||md.base!==mate.role||md.duty!==next.duty||!md.pending)continue;
          mate.roundDuty={duty:md.pending.duty,base:md.base,since:this.time,reason:md.pending.reason,...(md.pending.home??md.home?{home:md.pending.home??md.home}:{})};
        }
        if(p.escortId&&next.duty!=='trade')p.escortId=undefined;
        if(next.home)this.radio(p,`Rotating to cover ${next.home} — ${next.reason}.`);
        else if(next.duty==='entry')this.radio(p,`I'll take first contact — ${next.reason}.`);
        else if(previous==='entry'&&p.hp<50)this.radio(p,'Hurt — hand the entry over, I\'ll play behind.');
      }
      if(this.time>=this.dutyRefreshAt[team]){this.dutyRefreshAt[team]=this.time+1;this.refreshRoundDuties(team);}
    }
  }
  private senseInterval(p:Actor):number {
    const base=p.profile?detailedSenseInterval(p.profile,p.mentalState):.12+(1-p.skills.gameSense)*.18;
    const focus=p.aimFocus?.point??p.anticipation??p.watchPoint;
    const alignment=focus?Math.exp(-Math.abs(angle(heading(p,focus)-p.yaw))/.13):0;
    const held=Math.exp(-p.speed/.35)*alignment;
    return Math.max(LIVE_FPS_STEP,base*(1-held*.78));
  }
  private scorePressure(p: Actor): number {
    const target = this.round <= 30 ? 16 : 19 + 3 * Math.floor((this.round - 31) / 6);
    return liveScorePressure(this.score[p.team], this.score[other(p.team)], target, this.losses[p.team],
      this.skill(p, 'composure', p.skills.clutch), this.skill(p, 'resilience', p.skills.clutch));
  }
  private reactionDelay(p:Actor):number {
    const baseline = p.profile ? detailedReactionDelay(p.profile, LIVE_WEAPONS[p.weapon].category === 'sniper') : liveReactionTime(p.skills, p.pressure, p.exertion);
    return baseline * (1 + .22 * this.scorePressure(p));
  }
  private moveSkill(p:Actor):number {return this.skill(p,'movementControl',p.skills.mechanics);}
  private emit(kind:LiveEvent['kind'],text:string,team?:FpsTeamId,actorId?:string,targetId?:string,headshot?:boolean,weapon?:LiveEquippedWeapon) {
    this.events.push({id:++this.sequence,time:this.time,kind,text,team,actorId,targetId,headshot,weapon});
    if(this.events.length>100)this.events.shift();
  }
  private startRound() {
    this.resetDestructibles();
    this.planRoundSmokes();
    for(const learner of Object.values(this.teamLearners))learner.abandonRound();
    for(const learner of Object.values(this.teamMechanics))learner.abandonRound();
    for(const learner of Object.values(this.teamMovement))learner.abandonRound();
    this.learner?.abandonRound();
    this.mechanicsLearner?.abandonRound();
    this.movementLearnerGlobal?.abandonRound();
    this.phase='freeze';this.remaining=15;this.liveElapsed=0;this.roundWinner=undefined;this.roundReason='';
    this.nextBombTick=-1;
    // Regulation: Red attacks in 1..15, Blue attacks in 16..30 (side swap). Overtime MR3 swaps every 3 rounds.
    this.attackTeam=this.round<=30?(this.round<=15?'red':'blue'):((Math.floor((this.round-31)/3)%2)===0?'red':'blue');
    const reset=this.round===1 || this.round===16 || (this.round>=31 && (this.round-31)%3===0);
    
    // Adaptive strategy selection from round history
    // Defenders can adapt to confirmed plants, not the opponents' unexecuted calls.
    const recentAttacks=this.roundHistory.filter(h=>h.attackTeam===this.attackTeam&&h.bombPlanted).slice(-4);
    const bAttacks=recentAttacks.filter(h=>h.attackSite==='B').length;
    const aAttacks=recentAttacks.filter(h=>h.attackSite==='A').length;
    const recentFirstBloods={
      A:this.roundHistory.slice(-6).filter(h=>h.attackTeam===this.attackTeam&&h.firstBloodSite==='A').length,
      B:this.roundHistory.slice(-6).filter(h=>h.attackTeam===this.attackTeam&&h.firstBloodSite==='B').length,
      Mid:this.roundHistory.slice(-6).filter(h=>h.attackTeam===this.attackTeam&&h.firstBloodSite==='Mid').length,
    };
    const isPistol=this.round===1||this.round===16;
    if(reset){
      resetEnemyEconomyTracker(this.enemyEconomy.blue,this.round,this.attackTeam==='blue');
      resetEnemyEconomyTracker(this.enemyEconomy.red,this.round,this.attackTeam==='red');
    }
    const atkEnemyRead=this.enemyEconomy[this.attackTeam].read;
    const defEnemyRead=this.enemyEconomy[other(this.attackTeam)].read;
    const atkPlan=this.identity.teams[this.attackTeam].plan;
    const defPlan=this.identity.teams[other(this.attackTeam)].plan;
    const atkCaller=this.actors.find(a=>a.team===this.attackTeam&&this.identity.players[a.id].assignments?.t==='T_IGL');
    const defCaller=this.actors.find(a=>a.team===other(this.attackTeam)&&this.identity.players[a.id].assignments?.ct==='CT_IGL');
    const atkBook=this.playbooks[this.attackTeam];
    let chosenAttack:LiveAttackPlay|undefined;
    if(atkBook){
      // Playbook call: Thompson sample over this team's plays, with the archetype weights (gameplan, IGL
      // tendencies, lawful enemy reads) as the decision prior. Decision-only.
      const weights=liveTacticWeights(this.roundHistory,this.attackTeam,isPistol,atkPlan,recentFirstBloods,atkCaller?.tendencies,atkEnemyRead,this.callerMental(atkCaller));
      const opponent=atkBook.options.opponent,profile=opponent?atkBook.opponents.opponents[opponent]:undefined;
      const exploration=((atkCaller?.tendencies?.strategyVariation??50)/100);
      chosenAttack=chooseFpsPlay(atkBook.book.attack,this.worldRandom,spec=>weights[LIVE_TACTIC_CHOICES.indexOf(spec.family)]
        *(isPistol?spec.pistolWeight/LIVE_SEED_ATTACK_PLAYS[spec.family].pistolWeight:1)*fpsCounterPrior(profile,'attack',spec)
        *Math.max(.7,Math.min(1.45,1+(this.playExecutionBonuses[this.attackTeam]?.[spec.id]??0))),opponent,exploration,atkBook.options.mode==='learn'?FPS_PLAYBOOK_PROCESS_WEIGHT:0);
    }
    const archetype=chosenAttack?.family??chooseLiveTactic(this.roundHistory,this.attackTeam,isPistol,this.worldRandom,atkPlan,recentFirstBloods,atkCaller?.tendencies,atkEnemyRead,this.callerMental(atkCaller));
    let rv=Math.imul((this.randomState^(this.round*0x9e3779b1))|1,0x85ebca6b);
    rv^=rv>>>13;rv=Math.imul(rv,0xc2b2ae35);
    this.roundVariant=((rv^(rv>>>16))>>>0)/4294967296;
    this.tacticArchetype=archetype;
    this.roundAttackPlay=chosenAttack?{...chosenAttack}:liveSeedAttackPlay(archetype);
    if(this.attackPlay.site!=='any')this.site=this.attackPlay.site;
    else{
      // A play open to either site takes the one the opponents have answered less (conditioning, P8.3/P15); exact ties
      // fall to the decision stream, not a world coin.
      const own=liveOwnPredictability(this.roundHistory,this.attackTeam),answered=(x:'A'|'B')=>own.predictability[x]*own.counter[x];
      const caller=this.actors.find(a=>a.team===this.attackTeam&&a.role==='caller')??this.actors.find(a=>a.team===this.attackTeam)!;
      this.site=this.probeArgmax(caller,['A','B'] as const,x=>-answered(x));
    }
    // A fake is a mid-round call now (P6); the play's fake flag stays in the lineage and gives a prior only.
    this.closeFake('blue');this.closeFake('red');

    const defBook=this.playbooks[other(this.attackTeam)];
    let chosenDefense:LiveDefensePlay|undefined;
    if(defBook){
      const weights=liveDefenseWeights(this.roundHistory,this.attackTeam,{A:aAttacks,B:bAttacks},recentFirstBloods,defPlan,defCaller?.tendencies,defEnemyRead);
      const opponent=defBook.options.opponent,profile=opponent?defBook.opponents.opponents[opponent]:undefined;
      const exploration=((defCaller?.tendencies?.strategyVariation??50)/100);
      chosenDefense=chooseFpsPlay(defBook.book.defense,this.worldRandom,spec=>(weights.find(w=>w.setup===spec.family)?.weight??.05)*fpsCounterPrior(profile,'defense',spec)
        *Math.max(.7,Math.min(1.45,1+(this.playExecutionBonuses[other(this.attackTeam)]?.[spec.id]??0))),opponent,exploration,defBook.options.mode==='learn'?FPS_PLAYBOOK_PROCESS_WEIGHT:0);
    }
    const defenseSetup=chosenDefense?.family??chooseLiveDefenseSetup(this.roundHistory,this.attackTeam,{A:aAttacks,B:bAttacks},this.worldRandom,recentFirstBloods,defPlan,defCaller?.tendencies,defEnemyRead);
    this.defenseSetup=defenseSetup;
    this.roundDefensePlay=chosenDefense?{...chosenDefense}:liveSeedDefensePlay(defenseSetup);

    this.nextInformationProbe={blue:this.time+25,red:this.time+25};
    this.iglTakeoverAnnounced={blue:false,red:false};
    this.completedSmokeLineups.clear();this.unthrowableSmokeLineups.clear();
    this.roundOrderObservation={};
    this.openingSmokeTeams.clear();this.corpseDangerRecorded.clear();this.activeSmokeGrades.clear();this.activeUtilityGrades.clear();resetLiveInfluenceGrid(this.influenceGrid('blue'),this.time);resetLiveInfluenceGrid(this.influenceGrid('red'),this.time);resetTacticalBlackboard(this.teamBlackboard('blue'));resetTacticalBlackboard(this.teamBlackboard('red'));this.territory={blue:createTeamTerritoryState(this.time),red:createTeamTerritoryState(this.time)};this.timing={blue:createTeamTimingState(),red:createTeamTimingState()};this.droppedUtility=[];this.droppedKits=[];this.firstBloodArea=undefined;this.corpses=[];this.teamReports=[];this.smokes=[];this.fires=[];this.blasts=[];this.bloodMarks=[];this.postPlantPlanterId=undefined;this.shots=[];this.noiseMasks=[];this.reports=[];this.droppedWeapons=[];this.pendingBuys.clear();this.buyGifts.clear();this.buyQueues.clear();this.planCommit=0;this.roundSiteKills={blue:0,red:0};this.utilitySignals={blue:[],red:[]};this.eliminations=[];this.confirmedDeaths.clear();this.grenades=[];this.throwPlans.clear();this.heFloorContacts.clear();this.flashSightings.clear();this.fireCues=[];
    if(reset)this.losses={blue:0,red:0};
    for(const p of this.actors) {
      this.restorePrimary(p);
      p.attacking=p.team===this.attackTeam;
      if(reset){p.cash=this.round>=31?10000:800;p.weapon=p.attacking?'glock':'usp_s';p.ammo=LIVE_WEAPONS[p.weapon].magazine;p.reserve=LIVE_WEAPONS[p.weapon].reserve;p.equipped=p.weapon;p.sidearmLoadout={weapon:p.weapon,ammo:p.ammo,reserve:p.reserve};p.armor=0;p.kit=false;p.flash=0;p.smoke=0;p.incendiary=0;p.he=0;}
      if(p.hp<=0){p.weapon=p.attacking?'glock':'usp_s';p.ammo=LIVE_WEAPONS[p.weapon].magazine;p.reserve=LIVE_WEAPONS[p.weapon].reserve;p.equipped=p.weapon;p.sidearmLoadout={weapon:p.weapon,ammo:p.ammo,reserve:p.reserve};p.armor=0;p.kit=false;p.flash=0;p.smoke=0;p.incendiary=0;p.he=0;}
      if(!p.sidearmLoadout){const side:LiveWeapon=p.attacking?'glock':'usp_s';p.sidearmLoadout={weapon:side,ammo:LIVE_WEAPONS[side].magazine,reserve:LIVE_WEAPONS[side].reserve};}
      p.travelJump=undefined;
      p.travelJumpRetryAt=undefined;
      p.vaultDrop=undefined;
      if(p.attacking) {
        const spawn=this.map.definition.spawns.attackers;
        const pt=this.map.safePoint({x:spawn.x+(p.slot-2)*2.2,z:spawn.z-(p.slot%2)*1.4,level:spawn.level});
        p.x=pt.x;p.z=pt.z;p.level=pt.level;
        p.yaw=0;
      } else {
        if(this.map.id==='fontessa') {
          if(p.slot<=1) {
            p.x=-3.5-p.slot*2.0;
            p.z=40.0+p.slot*1.5;
          } else if(p.slot===2) {
            p.x=0;
            p.z=42.0;
          } else {
            p.x=3.5+(p.slot-3)*2.2;
            p.z=40.0+(p.slot-3)*1.5;
          }
          p.level=undefined;
        } else {
          const spawn=this.map.definition.spawns.defenders;
          const pt=this.map.safePoint({x:spawn.x+(p.slot-2)*2.1,z:spawn.z-(p.slot%2)*1.2,level:spawn.level});
          p.x=pt.x;p.z=pt.z;p.level=pt.level;
        }
        p.yaw=Math.PI;
      }
      p.freezeDelay=p.slot*0.08;
      p.groundY=this.map.terrain.groundHeight(p);p.jumpY=p.groundY;p.jumpVy=0;p.jump=false;
      p.bombEscape=undefined;p.escapePlan=undefined;p.escapeCheckAt=0;p.buyLook=undefined;
      p.scopeState='hip';p.scopeLevel=0;p.scopeUntil=0;p.scopeHoldUntil=0;p.scopedAt=undefined;p.handoff=undefined;p.postAssignment=undefined;p.sampledHeadY=undefined;p.damageLedger?.clear();p.plantStyle=undefined;
      p.motionSamples.clear();p.anticipation=undefined;p.prefireAt=0;
      p.shotCommitUntil=0;p.targetCommitUntil=0;p.sidearmUntil=0;p.suppression=undefined;
      p.tacticalChoice=undefined;p.intentLog=undefined;p.carrierMode=undefined;p.commitmentEnd=undefined;p.decisionEpisode=undefined;p.approachEpisode=undefined;p.teamRequest=undefined;p.trafficChoice=undefined;p.trafficBlockedAt=undefined;p.routeRepairAt=0;p.radioAt=-100;p.acknowledgedOrder=undefined;p.strafeSettleUntil=0;p.knownSmokes=[];p.flashWindow=undefined;p.callResponse=undefined;p.lookAwayStarts=undefined;p.smokeLineupGoal=undefined;p.lastDropAt=-100;p.heardDefuseAt=undefined;p.perchGoal=undefined;
      p.routeEvidence=undefined;p.routeUpdatedAt=undefined;p.approachContext=undefined;
      if(reset){p.patterns=[];p.recentDeathSpots=[];}
      p.progressAnchor=undefined;p.progressAt=undefined;p.anticipatedReadiness=undefined;p.turnedFromFlashBy=undefined;p.turnedFromFlashUntil=undefined;
      p.fakeDefuseDone=false;
      p.halfDefuseDone=false;
      p.fakeDefuseHoldUntil=undefined;
      p.fakePlantDone=false;
      p.fakePlantHoldUntil=undefined;
      p.triggerDisciplineUntil=undefined;
      p.heardDefuseAt=undefined;
      p.roundDuty=undefined;p.escortId=undefined;p.tradeFor=undefined;p.entryWaited=0;p.tradeSwing=undefined;p.tradeContext=undefined;p.baitSwitch=undefined;p.hesitatedOrder=undefined;
      p.lastExposedAt=-100;p.lastKillAt=undefined;p.lastKillPoint=undefined;p.postKillRepositionUntil=undefined;p.bombClockEstimate=undefined;p.tagSlow=undefined;p.tagAt=undefined;p.tagUntil=undefined;p.territoryTask=undefined;p.flankTiming=undefined;p.punishWindow=undefined;
      p.position=this.identity.players[p.id].assignments![p.attacking?'t':'ct'];p.role=fpsExecutionRole(p.position);p.preferSniper=p.position.endsWith('FLEX')&&p.profile!.values.sniping>p.profile!.values.rifling;p.naturalIdentity=naturalFpsIdentity(this.identity.players[p.id].personality,p.position);
      p.hp=100;p.reload=0;p.reloadDuration=0;p.reloadSilent=false;p.reloadRounds=0;p.blinded=0;p.channel=0;p.bomb=false;p.path=[];p.goal=undefined;p.contact=undefined;
      p.target=undefined;p.flashedBy=undefined;p.flashedByGrenade=undefined;p.nextThink=this.time;p.nextShot=this.time;p.contactAt=-100;p.lastMoved=-100;p.lastShot=-100;
      p.headCue=undefined;p.barrelCallAt=undefined;p.saveCallAt=undefined;p.fallbackCallAt=undefined;p.nextSense=this.time;p.seenAt=-100;p.burst=0;p.pressure=0;p.retreatUntil=0;p.reportAt=-100;p.stuckFor=0;
      p.watchPoint=undefined;p.aimFocus=undefined;p.exertion=p.profile?p.mentalState.exertion:0;p.intent='Prepare the round';
      p.engagementShots=0;p.engagementDamaged=false;p.openingAttempted=false;
      p.smokeLineupId=undefined;p.smokeLineupGoal=undefined;p.smokeLineupUntil=undefined;p.smokeLineupRetryAt=0;p.smokeLineupFailures=0;p.smokeLineupSpot=undefined;p.smokeLineupMoves=0;
      p.vx=0;p.vz=0;p.speed=0;p.stance='hold';p.crouch=false;p.crouchUntil=0;p.holdCrouch=false;p.holdAnchor=undefined;p.crouchFatigue=0;p.crouchCooldownUntil=0;p.crouchTransition=0;p.lastCrouchToggleAt=-100;p.peek=undefined;p.nextPeek=this.time+17;p.nextFootstep=0;p.nextAudioFootstep=0;p.stillSince=this.time;p.wasCrouched=false;
      p.jump=false;p.jumpY=p.groundY??0;p.jumpVy=0;p.lastBotJumpAt=undefined;p.jumpConfidence=this.executionRandom();p.airLaunchVx=undefined;p.airLaunchVz=undefined;p.airCrouchTuck=false;p.landRecoveryUntil=0;p.strafeDirection=1;p.strafeUntil=0;p.glockBurstRemaining=0;
      p.cleared.clear();p.clearUntil=0;p.clearPoint=undefined;p.lookAwayUntil=0;p.lookAwayPoint=undefined;p.probeGoal=undefined;p.probeVisited.clear();p.holdingSince=undefined;p.utilityPreparation=undefined;p.throwLock=undefined;p.throwAt=undefined;p.throwKind=undefined;p.throwStyle=undefined;
      p.utilityAt=this.time+15;p.throwAt=undefined;p.throwKind=undefined;p.damageAt=-100;p.underFireAt=-100;p.underFireFrom=undefined;p.underFireKind=undefined;p.underFireGun=undefined;p.underFireCount=0;p.lastUnderFireRadioAt=-100;p.action='Buying';p.decision='prepare';
      p.buyAt=this.time+0.8+p.slot*.72+(p.team==='red'?.18:0);
      p.aimPoint=undefined;p.reactionVariation=1;p.swingAt=undefined;p.lastSwing=-100;p.equipUntil=0;p.weaponReady=0;
      p.intel=emptyLiveIntel();p.intelManaged=false;p.sentReports.clear();p.information='No current contact — watch the assigned angle';
      p.pendingCues=[];p.recoil=0;p.recoilPitch=0;p.manualAim=undefined;p.sprayIndex=0;p.sprayTransferUntil=undefined;p.sprayAnchor=undefined;p.sprayBias=undefined;p.brakeAt=undefined;p.preparedError=0;p.panicUntil=0;p.flickOvershoot=0;p.previousSight=undefined;p.trackingPoint=undefined;p.planAssessmentAt=undefined;p.visualCueAt=undefined;p.noticedEnemies=[];
    }
    for(const team of ['blue','red'] as const) {
      // These are our authored opening lanes, never the opponents' hidden purchases or positions.
      const teamActors=this.actors.filter(p=>p.team===team).map(p=>{
        const site=p.attacking?this.site:this.defenseHome(p);
        const midHold=!p.attacking&&p.position==='CT_FLEX'&&this.defensePlay.flexMidOrientation;
        const gallery=!p.attacking&&p.position==='CT_ANCHOR_B'&&this.defensePlay.anchorGallery;
        const mobile=!p.attacking&&(this.defensePlay.aggressivePair&&this.ctSlot(p)>=3||this.defensePlay.midPushPair&&[2,4].includes(this.ctSlot(p)));
        const tactical=this.tactics;
        const hold=!p.attacking&&!mobile?(midHold?tactical.mid.window.hold:gallery?(tactical.B.holds[3]??tactical.B.holds[0])
          :p.role==='anchor'?(tactical.anchorPoints[site][0]):undefined):undefined;
        const approaches=midHold?[tactical.mid.control,tactical.mid.approach]:[...tactical[site].entries,...tactical[site].rally];
        const ranges=hold?approaches.filter(pt=>this.map.sightline(hold,pt,this.map.terrain.groundHeight(hold)+1.6,this.map.terrain.groundHeight(pt)+1.3)).map(pt=>distance(hold,pt)):[];
        const expectedRange=ranges.length?Math.max(...ranges):site==='A'?24:p.attacking?12:26;
        return {...p,tendencies:p.tendencies,sidearm:p.sidearmLoadout?.weapon,expectedRange,holdChoke:!!hold&&p.role==='anchor'&&!gallery&&!midHold&&ranges.length>0&&expectedRange<=22};
      });
      const teamCaller=this.actors.find(a=>a.team===team&&a.role==='caller');
      const result=buyLiveTeam(teamActors,this.identity.teams[team].plan,this.round,this.losses[team],this.score[other(team)]>=15||this.round===15||this.round===30,this.actors.filter(p=>p.team===team).reduce((sum,p)=>sum+this.skill(p,'economyJudgment',p.skills.gameSense),0)/5,teamCaller?.tendencies,this.enemyEconomy[team].read);
      for(const bought of result.players)this.pendingBuys.set(bought.id,bought);
      this.teamBuys[team]={mode:result.mode,reason:result.reason};
      this.emit('economy',`${team==='blue'?'Blue Five':'Red Five'} · ${result.mode.toUpperCase()} buy`,team);
      for(const gift of result.gifts){const list=this.buyGifts.get(gift.from)??[];list.push({to:gift.to,weapon:gift.weapon});this.buyGifts.set(gift.from,list);}
      for(const gift of result.gifts)this.emit('economy',`${this.actors.find(a=>a.id===gift.from)!.name} equips ${this.actors.find(a=>a.id===gift.to)!.name} with ${LIVE_WEAPONS[gift.weapon].name}`,team,gift.from,gift.to);
    }
    this.protocol=createLiveProtocol(this.site,this.time+15,this.tacticArchetype,this.defenseSetup);
    const defReason=defenseSetup==='stack_b'?'Ts favored B — stacking B Basin with delay smokes'
      :defenseSetup==='stack_a'?'Ts favored A — stacking A site crossfires'
      :defenseSetup==='aggressive_banana'?'Taking early Banana contest with utility'
      :defenseSetup==='mid_push'?'Pushing Mid / Underpass to catch Ts off guard'
      :defenseSetup==='retake_setup'?'Flexible connector setup — keep a fast rotate ready'
      :'Standard 2-1-2 defense setup — hold opening angles';
    const atkReason=`Initial lean ${this.site} - gather information, create space and adapt to the call`;

    for(const team of ['blue','red'] as const) {
      const sideSite=team===this.attackTeam?this.site:(['stack_a'].includes(defenseSetup)?'A':'B');
      const set=this.buildCallUtilityPlan(team,'hold',sideSite);
      this.informationOrders[team]={
        mode:'hold',
        responders:[],
        until:0,
        strength:0,
        reason:team===this.attackTeam?atkReason:defReason,
        setPiece:set.setPiece,
        utilityPlan:set.utilityPlan,
      };
    }
    for(const p of this.actors)p.equipped=p.weapon;
    // Keep the utility specialist bomb-free so they can pool smokes and throw execute lineups while teammates execute.
    const attackers=this.actors.filter(p=>p.attacking);
    // Round jobs come first (spawns, bought weapons and grenades); the device goes to a player whose job
    // keeps him off first contact and off the utility lineups, preferring one who protects objectives.
    this.dutyLoss={};this.dutyRefreshAt={blue:0,red:0};
    this.refreshRoundDuties('blue',true);this.refreshRoundDuties('red',true);
    const carrierFit=(p:Actor)=>{const d=this.duty(p);return (d==='trade'?2:d==='lurker'?1:d==='sniper'?.6:d==='support'?.4:0)+this.tVal(p,'bombProtection')*.5+this.tVal(p,'objectivePriority')*.3;};
    const carrier=this.diagnostics.staticRoles
      ?attackers.find(p=>p.role==='trade'||p.role==='caller')??attackers.find(p=>p.role==='lurker')??attackers.find(p=>p.role!=='entry'&&p.role!=='support')??attackers[0]!
      :[...attackers].sort((a,b)=>carrierFit(b)-carrierFit(a)||a.slot-b.slot)[0]!;
    carrier.bomb=true;this.bomb={status:'carried',x:carrier.x,z:carrier.z,level:carrier.level,remaining:40};
    this.refreshRoundDuties(this.attackTeam,true);
    const t=this.tactics;
    const publicGoals=[...t.A.entries,...t.A.holds,...t.B.entries,...t.B.holds,
      t.mid.control,t.mid.window.hold,t.mid.splits.A,t.mid.splits.B];
    this.navigationWarmups=this.actors.flatMap(actor=>publicGoals.map(to=>({from:{x:actor.x,z:actor.z,level:actor.level},to})));
    this.navigationWarmIndex=0;
    this.playbookExecution=createPlaybookExecutionState(this.round,this.attackPlay,this.defensePlay,this.site,this.fakeSite);
    this.proTracker=createProRoundTracker(this.round,this.actors);
    this.roundKills.clear();
    this.tacticalIntel={blue:emptyLiveIntel(),red:emptyLiveIntel()};
    this.tacticalMotion.blue.clear();this.tacticalMotion.red.clear();
    this.tacticalClears.blue.clear();this.tacticalClears.red.clear();
    this.tacticalBeliefs={};
    this.roundAssists.clear();
    this.roundFlashAssists.clear();
    this.roundTradedVictims.clear();
    this.roundClutchCandidate={};
    resetLiveCommsRound(this.commsState,this.round);
    this.emit('round',`Round ${this.round} · buy phase`,this.attackTeam);
  }

  /** Roster plus publicly confirmed deaths. This deliberately never counts hidden living bodies. */
  private knownEnemyCount(team:FpsTeamId):number {
    return this.actors.filter(actor=>actor.team!==team&&!this.confirmedDeaths.has(actor.id)).length;
  }
  private duelCommitted(p:Actor):boolean {
    return (!!p.target&&this.time-p.seenAt<.4)||this.time-p.lastShot<.3||this.time-p.damageAt<.4;
  }
  private computeDuelCommitment(p:Actor,target:Actor,seenCount=1,knownNearby=0):{score:number;targetExposed:boolean} {
    if(/^(prediction|known|blind|decoy):/.test(target.id)||p.ammo<=0||p.reload>0||!!p.bombEscape)return {score:0,targetExposed:false};
    const d=distance(p,target);
    const bolt=liveBoltAction(p.weapon);
    const facingAway=Math.cos(angle(target.yaw-heading(target,p)));
    const unarmed=target.equipped==='knife'||target.equipped==='bomb'||target.equipped==='flash'||target.equipped==='smoke'||target.equipped==='incendiary'||target.equipped==='he'||!!target.utilityPreparation;
    const targetExposed=target.channel>0||unarmed||target.reload>0||target.weaponReady>.15||target.blinded>.2||facingAway<-.35;
    let vuln=0;
    if(target.channel>0)vuln+=.65;
    if(target.equipped==='bomb')vuln+=.6;
    else if(target.equipped==='knife')vuln+=.55;
    else if(unarmed)vuln+=.5;
    if(target.reload>0)vuln+=.45;
    if(target.weaponReady>.15)vuln+=.3;
    if(target.blinded>.2)vuln+=.35+clamp(target.blinded,0,1)*.25;
    if(facingAway<-.65)vuln+=.45;
    else if(facingAway<-.35)vuln+=.35;
    if(target.speed<.35&&this.time-target.lastShot>.6&&(target.crouch||d<12))vuln+=target.crouch||d<10?.28:.2;
    let ctx=d<10?.25:d<18?.1:d>28?-.2:0;
    if(bolt)ctx+=p.scopeState==='cycling'?-.45:d<7?0:-.1;
    else ctx+=p.ammo>=4?.15:p.ammo<=2?-.35:0;
    if(p.hp>=65)ctx+=.1;
    else if(p.hp<35)ctx+=targetExposed&&p.hp>=15?-.1:-.25;
    const sprayCommit=this.tVal(p,'sprayCommitment');
    const repeek=this.tVal(p,'repeekPersistence');
    const postShot=this.tVal(p,'postShotReposition');
    const planAgg=this.identity.teams[p.team]?.plan.aggression??.5;
    ctx+=(sprayCommit-.5)*.25+(repeek-.5)*.15+(planAgg-.5)*.15-(postShot-.5)*.15;
    if(seenCount>1)ctx-=.4*(seenCount-1);
    if(knownNearby>1)ctx-=.2;
    if(this.time-(p.underFireAt??-100)<1.5&&p.underFireFrom&&Math.cos(angle(heading(p,p.underFireFrom)-heading(p,target)))<.25)ctx-=.3;
    if(this.actors.some(a=>a!==p&&a.team===p.team&&a.hp>0&&distance(p,a)<10))ctx+=.15;
    const score=vuln>0||d<12?clamp(vuln+ctx,0,1.5):0;
    return {score,targetExposed};
  }
  private allyBlockingShot(p:Actor,target:Actor):Actor|undefined {
    const aim=p.profile?(p.trackingPoint??p.aimPoint??target):(p.aimPoint??target);
    const from={x:p.x,y:(p.crouch?1.08:1.6)+p.jumpY,z:p.z};
    // The line the shot will take: to the height this shooter chose on this target (a chest line can pass through a
    // crouched teammate that the head line clears), else the head.
    const head=liveActorHeadY(target),chosen=p.sampledHeadY;
    const aimY=chosen!==undefined&&Math.abs(chosen-head)<.9?chosen:head;
    const range=distance(p,aim),pitch=Math.atan2(aimY-from.y,range||1);
    const direction=liveRayDirection(heading(p,aim),pitch);
    const maxDist=Math.hypot(range,aimY-from.y);
    return this.actors.find(ally=>ally!==p&&ally.team===p.team&&ally.hp>0
      &&!!traceLiveActorHit(from,direction,maxDist,ally));
  }
  private allyBlocksShot(p:Actor,target:Actor):boolean {
    return !!this.allyBlockingShot(p,target);
  }
  private shouldTurnFromFlash(p:Actor):boolean {
    const point=p.lookAwayPoint;
    if(!point||this.time<(p.lookAwayStarts??0)||this.time>=p.lookAwayUntil)return false;
    const eye=(p.crouch?1.08:1.6)+p.jumpY,y=point.y??this.map.terrain.groundHeight(point)+1.6;
    return Math.hypot(distance(p,point),eye-y)<LIVE_UTILITY_RULES.flashRadius
      &&liveGrenadeSightline({...point,y},{x:p.x,y:eye,z:p.z},this.map);
  }
  private flashSafeYaw(p:Actor):number {
    const bearing=heading(p,p.lookAwayPoint??p),relative=angle(p.yaw-bearing);
    if(Math.abs(relative)>=Math.PI*.72)return p.yaw;
    return angle(bearing+(relative<0?-1:1)*Math.PI*.72);
  }
  private utilitySpecialist(allies:Actor[],allowBomb=false):Actor|undefined {
    return [...allies].filter(a=>a.hp>0&&(allowBomb||!a.bomb)&&this.duty(a)!=='entry'&&!a.humanControlled)
      .sort((a,b)=>Number(this.duty(b)==='support')-Number(this.duty(a)==='support')
        ||this.skill(b,'utilityExecution',b.skills.teamwork)-this.skill(a,'utilityExecution',a.skills.teamwork)
        ||Number(b.role==='caller')-Number(a.role==='caller')
        ||a.slot-b.slot)[0];
  }
  private nextUncoveredSmokeLineups(team:FpsTeamId):LiveSmokeLineup[] {
    // A fake order points its sellers elsewhere; the team's own smokes stay with the real site.
    const order=this.informationOrders[team],targetSite=(order.opportunityId?.startsWith('fake:')?undefined:order.site)??this.site;
    const rush=this.roundVariant<this.attackPlay.rushBelow;
    const list:LiveSmokeLineup[]=[];
    if(!this.openingSmokeTeams.has(team)&&!rush&&this.liveElapsed<=18){
      const mid=this.roundVariant<this.attackPlay.midOpenBelow;
      const open=this.roundSmokes.find(l=>l.attacking&&(mid?(l.site==='Mid'):l.phase==='opening'&&l.site===targetSite));
      if(open&&!this.smokeLineupCovered(team,open))list.push(open);
    }
    for(const l of this.roundSmokes){
      if(l.attacking&&l.phase==='execute'&&l.site===targetSite&&!order.smokeLineupDone?.includes(l.id)&&!this.smokeLineupCovered(team,l)&&!list.includes(l))list.push(l);
    }
    return list;
  }
  /** Every released grenade's purpose and how it turned out (objective → purpose → grenade → execution → outcome). */
  private grenadeIntents=new Map<number,FpsUtilityIntent>();
  private utilityLog:{grenadeId:number;round:number;team:FpsTeamId;actorId:string;at:number;intent:FpsUtilityIntent;outcome?:FpsUtilityOutcome}[]=[];
  utilityPurposeLog(){return this.utilityLog.map(e=>({...e,intent:{...e.intent,secondary:[...e.intent.secondary]},...(e.outcome?{outcome:{...e.outcome}}:{})}));}
  private utilityRoundPhase(p:Actor):FpsUtilityRoundPhase {
    if(this.phase==='post')return 'post-round';
    if(this.bomb.status==='planted')return p.attacking?'post-plant':'retake';
    if(this.actors.filter(a=>a.team===p.team&&a.hp>0).length===1)return 'clutch';
    const order=this.informationOrders[p.team];
    if(p.attacking&&order.mode==='execute'&&liveOrderActive(order,this.time))return order.executePhase==='breach'?'execute':'pre-execute';
    return this.liveElapsed<20?'opening':this.liveElapsed<45?'default':'mid-round';
  }
  /** Classify a throw from what this player lawfully knows: their own beliefs, sight, teammates and the clock. */
  private utilityIntent(p:Actor,kind:LiveGrenadeKind,target:FpsPoint,lineupId?:string):FpsUtilityIntent {
    const near=(a:FpsPoint,r:number)=>distance(a,target)<=r;
    const beliefs=liveIntelBeliefs(p.intel,this.time).filter(b=>b.certainty>=.4&&b.age<8&&near(b,4.5+Math.min(3,b.radius)));
    const seen=p.noticedEnemies.filter(e=>near(e,5));
    const allies=this.actors.filter(a=>a!==p&&a.team===p.team&&a.hp>0);
    const bombNear=(this.bomb.status==='planted'||this.bomb.status==='dropped')&&near(this.bomb,7);
    const plannedSmoke=lineupId?this.roundSmokes.find(l=>l.id===lineupId)?.phase:undefined;
    return classifyFpsUtilityThrow({kind,attacking:p.attacking,phase:this.utilityRoundPhase(p),plannedSmoke,
      enemyAtTarget:beliefs.length>0||seen.length>0,sniperAtTarget:beliefs.some(b=>b.weaponHint==='sniper'),
      lowHpEnemyAtTarget:seen.some(e=>e.hp<=40),
      teammateEngaging:allies.some(a=>distance(a,p)<12&&distance(a,target)<distance(p,target)&&(!!a.peek||a.decision==='pressure'||this.duty(a)==='entry')),
      retreating:p.retreatUntil>this.time||(p.hp<35&&this.time-p.damageAt<2),
      fireAtTarget:this.fires.some(f=>near(f,f.radius+1)),
      enemySmokeAtTarget:p.knownSmokes.some(sm=>sm.expires>this.time&&near(sm,sm.radius+1)),
      bombNearTarget:bombNear,
      opponentOnObjective:p.attacking?this.heardBombDefuseActive(p):p.noticedEnemies.some(e=>e.channel>0),
      ownTeamOnObjective:allies.some(a=>a.channel>0&&near(a,8))||(p.attacking&&p.bomb&&livePlantSite(p,this.map)!==undefined),
      wonRound:this.phase==='post'?this.roundWinner===p.team:undefined});
  }
  /** Compute 5-factor smoke quality inputs at bloom (accuracy, thrower safety, sightlines cut, corridor clearance). */
  private evaluateSmokeBloomInput(grenade:LiveGrenade,planEntry:{intended:FpsPoint;actorId:string;team:FpsTeamId;throwAt?:number;exposedAtLaunch?:number;hpAtLaunch?:number;throwerDamagedAtPrep?:boolean}|undefined,extinguishedFire:boolean):{input:FpsSmokeGradeInput;site:'A'|'B';area:string} {
    const intended=planEntry?.intended;
    const landingError=intended?Math.round(distance(intended,grenade)*100)/100:undefined;
    const onTargetFloor=!intended||Math.abs(grenade.y-(this.map.terrain.groundHeight(intended)+.09))<=.85;
    const thrower=this.actors.find(a=>a.id===grenade.actorId);
    const attacking=grenade.team===this.attackTeam;
    const throwAt=planEntry?.throwAt??grenade.releaseAt;
    const throwerDamaged=!!planEntry?.throwerDamagedAtPrep||(!!thrower&&((planEntry?.hpAtLaunch!==undefined&&thrower.hp<planEntry.hpAtLaunch)||thrower.damageAt>=throwAt-.1));
    const throwerKilled=!thrower||(thrower.hp<=0&&this.time-(thrower.damageAt??-999)<=2.6);
    const exposedEnemiesAtThrow=planEntry?.exposedAtLaunch??0;

    // Evaluate real enemy→ally sightlines cut by the full-radius cloud.
    const fullCloud:LiveSmoke={id:grenade.id,x:grenade.x,z:grenade.z,level:grenade.level,y:grenade.y+1.35,startedAt:this.time-1,expires:this.time+LIVE_UTILITY_RULES.smokeDuration,radius:LIVE_UTILITY_RULES.smokeRadius};
    const area=this.map.intelArea(grenade);
    const site:'A'|'B'=area==='B'?'B':area==='A'?'A':this.site;
    const tacticalSite=this.tactics[site];
    const liveEnemies=this.actors.filter(a=>a.team!==grenade.team&&a.hp>0&&distance(a,grenade)<=36);
    const liveAllies=this.actors.filter(a=>a.team===grenade.team&&a.hp>0&&distance(a,grenade)<=32);
    const watchers:FpsPoint[]=[...liveEnemies.map(a=>({x:a.x,z:a.z,level:a.level}))];
    const exposures:FpsPoint[]=[...liveAllies.map(a=>({x:a.x,z:a.z,level:a.level}))];
    if(area==='A'||area==='B'){
      if(attacking){
        for(const h of tacticalSite.holds)if(!watchers.some(w=>distance(w,h)<2.5))watchers.push(h);
        for(const e of tacticalSite.entries)if(!exposures.some(x=>distance(x,e)<2.5))exposures.push(e);
      }else{
        for(const s of tacticalSite.staging)if(!watchers.some(w=>distance(w,s)<2.5))watchers.push(s);
        for(const e of tacticalSite.entries)if(!exposures.some(x=>distance(x,e)<2.5))exposures.push(e);
      }
    }else{
      const mid=this.tactics.mid;
      if(attacking){watchers.push(mid.window.hold,mid.control);exposures.push(mid.approach,mid.splits.A,mid.splits.B);}
      else{watchers.push(mid.approach);exposures.push(mid.window.hold,mid.control);}
    }
    let sightlinesCut=0,sightlinesRelevant=0;
    for(const w of watchers)for(const e of exposures){
      const span=distance(w,e);
      if(span<5||span>42)continue;
      const wEye=this.map.terrain.groundHeight(w)+1.6,eEye=this.map.terrain.groundHeight(e)+1.6;
      if(!this.map.sightline(w,e,wEye,eEye))continue;
      if(distance(w,grenade)>span+2&&distance(e,grenade)>span+2)continue;
      sightlinesRelevant++;
      if(liveSmokeOccludes(w,e,wEye,eEye,fullCloud,this.time))sightlinesCut++;
    }

    // Own-corridor clearance: penalize attacking smokes that land directly on T's own site entry / approach mouth.
    let ownCorridorClearance:number|undefined;
    let selfBlocking=false;
    if(attacking&&(area==='A'||area==='B')){
      const entryPoints:FpsPoint[]=[...tacticalSite.entries];
      for(const st of tacticalSite.rally.length?tacticalSite.rally:tacticalSite.staging){
        for(const en of tacticalSite.entries){
          const mx=(st.x+en.x)*.5,mz=(st.z+en.z)*.5;
          entryPoints.push({x:mx,z:mz,level:en.level});
        }
      }
      ownCorridorClearance=Math.min(...entryPoints.map(pt=>distance(pt,grenade)));
      if(ownCorridorClearance<3.6)selfBlocking=true;
    }

    const coveredObjective=(this.bomb.status==='planted'&&distance(this.bomb,grenade)<=6.5)
      ||this.actors.some(a=>a.team===grenade.team&&a.hp>0&&a.channel>0&&distance(a,grenade)<=6.5);

    return {
      site,area,
      input:{
        landingError,onTargetFloor,sightlinesCut,sightlinesRelevant,selfBlocking,ownCorridorClearance,
        exposedEnemiesAtThrow,throwerDamaged,throwerKilled,extinguishedFire,coveredObjective,
        teammatesProtected:0,enemiesDelayed:0,conversionMeasured:false,
      },
    };
  }
  /** Track teammates crossing behind or enemies stalled by active smokes to update their live conversion grade. */
  private stepActiveSmokeGrades():void {
    if(!this.activeSmokeGrades.size)return;
    for(const [id,st] of this.activeSmokeGrades){
      if(this.time<st.nextSampleAt)continue;
      st.nextSampleAt=this.time+.5;
      const cloud=this.smokes.find(s=>s.id===id&&s.expires>this.time);
      const windowClosed=!cloud||this.time>=st.bloomAt+10.5||this.phase!=='live';
      let changed=false;
      if(cloud&&this.phase==='live'){
        const allies=this.actors.filter(a=>a.team===st.team&&a.hp>0);
        const enemies=this.actors.filter(a=>a.team!==st.team&&a.hp>0);
        const objPoint=this.map.definition.sites[st.site];
        const eyeOf=(a:Actor)=>a.jumpY+(a.crouch?1.08:1.6);
        const occluded=(a:Actor,b:Actor)=>distance(a,b)<=36&&this.map.sightline(a,b,eyeOf(a),eyeOf(b))&&liveSmokeOccludes(a,b,eyeOf(a),eyeOf(b),cloud,this.time);
        if(st.attacking){
          for(const ally of allies){
            if(st.protectedAllies.has(ally.id))continue;
            const curDist=this.map.pathLength(ally,objPoint);
            if(!Number.isFinite(curDist))continue;
            const shielded=distance(ally,cloud)<=15&&enemies.some(e=>occluded(e,ally));
            const prev=st.advanceStarts.get(ally.id);
            if(shielded){
              if(!prev)st.advanceStarts.set(ally.id,{dist:curDist,since:this.time});
              else if(prev.dist-curDist>=2.5){
                st.protectedAllies.add(ally.id);st.advanceStarts.delete(ally.id);
                st.input.teammatesProtected=st.protectedAllies.size;changed=true;
              }
            }else if(prev&&this.time-prev.since>1.5){
              st.advanceStarts.delete(ally.id);
            }
          }
        }else{
          for(const enemy of enemies){
            if(st.delayedEnemies.has(enemy.id))continue;
            const rng=distance(enemy,cloud);
            const blocked=rng>=1.5&&rng<=14&&allies.some(a=>occluded(a,enemy));
            const prev=st.delayStarts.get(enemy.id);
            if(blocked){
              if(!prev)st.delayStarts.set(enemy.id,{dist:rng,since:this.time});
              else if(rng<prev.dist-2.0)st.delayStarts.delete(enemy.id);
              else if(this.time-prev.since>=1.8){
                st.delayedEnemies.add(enemy.id);st.delayStarts.delete(enemy.id);
                st.input.enemiesDelayed=st.delayedEnemies.size;changed=true;
              }
            }else if(prev){
              st.delayStarts.delete(enemy.id);
            }
          }
        }
      }
      if(windowClosed&&!st.input.conversionMeasured){st.input.conversionMeasured=true;changed=true;}
      if(changed){
        const updated=gradeFpsSmokeOutcome(st.intent,st.input);
        const logEntry=this.utilityLog.find(e=>e.grenadeId===id);
        if(logEntry?.outcome){
          logEntry.outcome=judgeFpsUtilityOutcome(st.intent,{...logEntry.outcome,smokeGrade:updated});
        }
        const rec=this.smokeGradeRecords.find(r=>r.id===id);
        if(rec){
          rec.grade=updated.grade;rec.score=updated.score;rec.accuracy=updated.accuracy;rec.safety=updated.safety;
          rec.sightlineDenial=updated.sightlineDenial;rec.chokeClearance=updated.chokeClearance;rec.conversion=updated.conversion;
          rec.selfBlocking=updated.selfBlocking;rec.exposedThrow=updated.exposedThrow;rec.sightlinesCut=updated.sightlinesCut;
          rec.teammatesProtected=updated.teammatesProtected;rec.enemiesDelayed=updated.enemiesDelayed;rec.summary=updated.summary;
        }
        const delta=updated.score-st.lastScore;
        if(delta!==0){
          const actor=this.actors.find(a=>a.id===st.actorId);
          if(actor){actor.impact.smokeGradeSum=(actor.impact.smokeGradeSum??0)+delta;}
          st.lastScore=updated.score;
        }
      }
      if(windowClosed)this.activeSmokeGrades.delete(id);
    }
  }
  /** Live post-detonation grading loop for Flash (3s), HE (1.5s), and Incendiary/Molotov (full 5.5-7s burn). */
  private stepActiveUtilityGrades():void {
    if(!this.activeUtilityGrades.size)return;
    for(const [id,st] of this.activeUtilityGrades){
      const fire=st.kind==='incendiary'?this.fires.find(f=>f.id===id):undefined;
      const fireEnded=st.kind==='incendiary'&&!fire;
      const windowClosed=fireEnded||this.time>=st.windowEnds;
      if(!windowClosed&&this.time<st.nextSampleAt)continue;
      st.nextSampleAt=this.time+.45;
      if(st.kind==='incendiary'&&st.fireInput){
        const pt=fire??st.grenade;
        const rad=fire?fire.radius:LIVE_UTILITY_RULES.fireRadius;
        for(const e of this.actors){
          if(e.team===st.team||e.hp<=0)continue;
          const d=distance(e,pt);
          if(d<rad+1.8&&(e.action==='Escaping molotov fire'||e.speed>1.4))st.displacedIds.add(e.id);
          if(d<rad+4.8&&d>rad-.4&&e.speed<1.2){
            const prev=st.delayStarts.get(e.id)??this.time;
            st.delayStarts.set(e.id,prev);
            if(this.time-prev>=1.6)st.delayedIds.add(e.id);
          }else st.delayStarts.delete(e.id);
        }
        if(this.bomb.status==='planted'&&distance(pt,this.bomb)<rad+1.2&&!this.actors.some(a=>a.team!==st.team&&a.hp>0&&a.channel>0))st.fireInput.deniedObjective=true;
        st.fireInput.enemiesDisplaced=st.displacedIds.size;
        st.fireInput.enemiesDelayed=st.delayedIds.size;
        st.fireInput.burnMeasured=windowClosed;
      }else if(st.kind==='flash'&&st.flashInput){
        st.flashInput.conversionMeasured=windowClosed;
      }else if(st.kind==='he'&&st.heInput){
        st.heInput.conversionMeasured=windowClosed;
      }
      const updated:FpsUtilityGradeBreakdown=st.kind==='flash'
        ?gradeFpsFlashOutcome(st.intent,st.flashInput!)
        :st.kind==='he'
          ?gradeFpsHeOutcome(st.intent,st.heInput!)
          :gradeFpsIncendiaryOutcome(st.intent,st.fireInput!);
      if(updated.score!==st.lastScore||windowClosed){
        const delta=updated.score-st.lastScore;
        st.lastScore=updated.score;
        const thrower=this.actors.find(a=>a.id===st.actorId);
        if(thrower&&delta!==0)thrower.impact.utilityGradeSum=(thrower.impact.utilityGradeSum??0)+delta;
        const rec=this.utilityGradeRecords.find(r=>r.id===id);
        if(rec){
          rec.score=updated.score;rec.grade=updated.grade;rec.placement=updated.placement;
          rec.impact=updated.impact;rec.discipline=updated.discipline;rec.safety=updated.safety;
          rec.conversion=updated.conversion;rec.summary=updated.summary;
        }
        const logEntry=this.utilityLog.find(e=>e.grenadeId===id);
        if(logEntry?.outcome){
          logEntry.outcome=judgeFpsUtilityOutcome(st.intent,{
            ...logEntry.outcome,
            ...(st.fireInput?{enemyDamage:Math.round(st.fireInput.enemyDamage??0),allyDamage:Math.round(st.fireInput.allyDamage??0),enemiesDisplaced:st.fireInput.enemiesDisplaced}:{}),
            utilityGrade:updated,
          });
        }
      }
      if(windowClosed){
        const logEntry=this.utilityLog.find(e=>e.grenadeId===id);
        this.learnUtilityOutcome(st.grenade,logEntry?.outcome?.executionAchieved??logEntry?.outcome?.achieved,updated.execution??updated.score);
        this.activeUtilityGrades.delete(id);
      }
    }
  }
  /** Score a grenade against its purpose when it goes off. */
  private judgeUtility(grenade:LiveGrenade,intent:FpsUtilityIntent,hpBefore:ReadonlyMap<string,number>,smokesDisturbed=0,extinguishedFire=false):{achieved:boolean;executionAchieved:boolean;smokeGrade?:FpsSmokeGradeBreakdown;utilityGrade?:FpsUtilityGradeBreakdown}|undefined {
    const entry=this.utilityLog.find(e=>e.grenadeId===grenade.id&&!e.outcome);
    this.grenadeIntents.delete(grenade.id);
    if(!entry)return undefined;
    const planEntry=this.throwPlans.get(grenade.id);
    const intended=planEntry?.intended;
    const landingError=intended?Math.round(distance(intended,grenade)*100)/100:undefined;
    const lost=(team:'enemy'|'ally')=>this.actors.filter(a=>(team==='enemy')===(a.team!==grenade.team)).reduce((sum,a)=>sum+Math.max(0,(hpBefore.get(a.id)??a.hp)-a.hp),0);
    const enemyKills=this.actors.filter(a=>a.team!==grenade.team&&(hpBefore.get(a.id)??0)>0&&a.hp<=0).length;
    const enemiesHit=this.actors.filter(a=>a.team!==grenade.team&&(hpBefore.get(a.id)??a.hp)-a.hp>=2).length;
    const blindedActors=(team:'enemy'|'ally')=>this.actors.filter(a=>a.hp>0&&(team==='enemy')===(a.team!==grenade.team)&&a.flashedByGrenade===grenade.id&&a.blinded>=(team==='enemy'?.2:.5));
    const blinded=(team:'enemy'|'ally')=>blindedActors(team).length;
    const maxBlindDur=blindedActors('enemy').reduce((m,a)=>Math.max(m,a.blinded),0);
    const turnedAway=grenade.kind==='flash'?this.actors.filter(a=>a.hp>0&&a.team!==grenade.team&&a.turnedFromFlashBy===grenade.actorId&&(a.turnedFromFlashUntil??0)>=this.time-.25).length:0;
    const displaced=grenade.kind==='flash'
      ?this.actors.filter(a=>a.hp>0&&a.team!==grenade.team&&distance(a,grenade)<=LIVE_UTILITY_RULES.flashRadius&&(a.retreatUntil>this.time||a.turnedFromFlashBy===grenade.actorId)).length
      :grenade.kind==='he'
        ?this.actors.filter(a=>a.hp>0&&a.team!==grenade.team&&distance(a,grenade)<=LIVE_HE_RULES.damageRadius+1.5&&a.retreatUntil>this.time).length
        :0;
    const thrower=this.actors.find(a=>a.id===grenade.actorId);
    const throwerKilled=!thrower||thrower.hp<=0;
    const throwerDamaged=!!planEntry?.throwerDamagedAtPrep||(!!thrower&&planEntry?.hpAtLaunch!==undefined&&thrower.hp<planEntry.hpAtLaunch);
    const exposedEnemiesAtThrow=planEntry?.exposedAtLaunch??0;
    const pushUtilRec=(rec:LiveUtilityGradeRecord)=>{
      this.utilityGradeRecords.push(rec);
      if(this.utilityGradeRecords.length>50)this.utilityGradeRecords.splice(0,this.utilityGradeRecords.length-50);
    };
    let smokeGrade:FpsSmokeGradeBreakdown|undefined;
    let utilityGrade:FpsUtilityGradeBreakdown|undefined;
    if(grenade.kind==='smoke'){
      const bloom=this.evaluateSmokeBloomInput(grenade,planEntry,extinguishedFire);
      smokeGrade=gradeFpsSmokeOutcome(intent,bloom.input);
      if(thrower){
        thrower.impact.smokesGraded=(thrower.impact.smokesGraded??0)+1;
        thrower.impact.smokeGradeSum=(thrower.impact.smokeGradeSum??0)+smokeGrade.score;
        thrower.impact.utilityGraded=(thrower.impact.utilityGraded??0)+1;
        thrower.impact.utilityGradeSum=(thrower.impact.utilityGradeSum??0)+smokeGrade.score;
      }
      const record:LiveSmokeGradeRecord={
        id:grenade.id,round:this.round,at:this.time,team:grenade.team,attacking:grenade.team===this.attackTeam,
        actorId:grenade.actorId,actorName:thrower?.name??grenade.actorId,
        callout:this.map.callout(grenade),area:bloom.area,
        purpose:FPS_UTILITY_PURPOSE_LABELS[intent.primary]??intent.primary.toLowerCase(),
        grade:smokeGrade.grade,score:smokeGrade.score,
        accuracy:smokeGrade.accuracy,safety:smokeGrade.safety,sightlineDenial:smokeGrade.sightlineDenial,
        chokeClearance:smokeGrade.chokeClearance,conversion:smokeGrade.conversion,
        selfBlocking:smokeGrade.selfBlocking,exposedThrow:smokeGrade.exposedThrow,
        sightlinesCut:smokeGrade.sightlinesCut,teammatesProtected:smokeGrade.teammatesProtected,
        enemiesDelayed:smokeGrade.enemiesDelayed,summary:smokeGrade.summary,
      };
      this.smokeGradeRecords.push(record);
      if(this.smokeGradeRecords.length>40)this.smokeGradeRecords.splice(0,this.smokeGradeRecords.length-40);
      pushUtilRec({
        id:grenade.id,kind:'smoke',round:this.round,at:this.time,team:grenade.team,attacking:grenade.team===this.attackTeam,
        actorId:grenade.actorId,actorName:thrower?.name??grenade.actorId,callout:record.callout,area:record.area,
        purpose:record.purpose,grade:smokeGrade.grade,score:smokeGrade.score,
        placement:smokeGrade.accuracy,impact:smokeGrade.sightlineDenial,discipline:smokeGrade.chokeClearance,
        safety:smokeGrade.safety,conversion:smokeGrade.conversion,exposedThrow:smokeGrade.exposedThrow,summary:smokeGrade.summary,
      });
      this.activeSmokeGrades.set(grenade.id,{
        grenadeId:grenade.id,team:grenade.team,attacking:grenade.team===this.attackTeam,
        actorId:grenade.actorId,intent,input:bloom.input,bloomAt:this.time,site:bloom.site,
        protectedAllies:new Set(),delayedEnemies:new Set(),advanceStarts:new Map(),delayStarts:new Map(),
        nextSampleAt:this.time+.5,lastScore:smokeGrade.score,
      });
    } else if(grenade.kind==='flash'){
      const flashInput:FpsFlashGradeInput={
        landingError,popOccluded:true,enemiesBlinded:blinded('enemy'),enemiesTurnedAway:turnedAway,
        maxBlindDuration:maxBlindDur,alliesBlinded:blinded('ally'),exposedEnemiesAtThrow,throwerDamaged,throwerKilled,
        enemiesDisplaced:displaced,teammateUsedOpening:false,followUpKills:0,conversionMeasured:false,
      };
      utilityGrade=gradeFpsFlashOutcome(intent,flashInput);
      this.activeUtilityGrades.set(grenade.id,{
        grenadeId:grenade.id,kind:'flash',grenade,team:grenade.team,actorId:grenade.actorId,intent,flashInput,
        startedAt:this.time,windowEnds:this.time+3.0,displacedIds:new Set(),delayedIds:new Set(),delayStarts:new Map(),
        nextSampleAt:this.time+.5,lastScore:utilityGrade.score,
      });
    } else if(grenade.kind==='he'){
      const heInput:FpsHeGradeInput={
        landingError,enemyDamage:Math.round(lost('enemy')),enemiesHit,enemyKills,allyDamage:Math.round(lost('ally')),
        smokesDisturbed,enemiesDisplaced:displaced,exposedEnemiesAtThrow,throwerDamaged,throwerKilled,
        followUpPayoff:enemyKills>0,conversionMeasured:false,
      };
      utilityGrade=gradeFpsHeOutcome(intent,heInput);
      this.activeUtilityGrades.set(grenade.id,{
        grenadeId:grenade.id,kind:'he',grenade,team:grenade.team,actorId:grenade.actorId,intent,heInput,
        startedAt:this.time,windowEnds:this.time+1.5,displacedIds:new Set(),delayedIds:new Set(),delayStarts:new Map(),
        nextSampleAt:this.time+.5,lastScore:utilityGrade.score,
      });
    } else if(grenade.kind==='incendiary'){
      const ignited=this.fires.some(f=>f.id===grenade.id);
      const fireInput:FpsIncendiaryGradeInput={
        landingError,ignited,extinguishedEarly:!ignited,enemyDamage:0,allyDamage:0,
        enemiesDisplaced:0,enemiesDelayed:0,deniedObjective:false,exposedEnemiesAtThrow,throwerDamaged,throwerKilled,
        followUpPayoff:false,burnMeasured:!ignited,
      };
      utilityGrade=gradeFpsIncendiaryOutcome(intent,fireInput);
      if(ignited){
        this.activeUtilityGrades.set(grenade.id,{
          grenadeId:grenade.id,kind:'incendiary',grenade,team:grenade.team,actorId:grenade.actorId,intent,fireInput,
          startedAt:this.time,windowEnds:this.time+7.2,displacedIds:new Set(),delayedIds:new Set(),delayStarts:new Map(),
          nextSampleAt:this.time+.45,lastScore:utilityGrade.score,
        });
      }
    }
    if(utilityGrade){
      if(thrower){
        thrower.impact.utilityGraded=(thrower.impact.utilityGraded??0)+1;
        thrower.impact.utilityGradeSum=(thrower.impact.utilityGradeSum??0)+utilityGrade.score;
      }
      pushUtilRec({
        id:grenade.id,kind:utilityGrade.kind,round:this.round,at:this.time,team:grenade.team,attacking:grenade.team===this.attackTeam,
        actorId:grenade.actorId,actorName:thrower?.name??grenade.actorId,callout:this.map.callout(grenade),
        area:this.map.intelArea(grenade),purpose:FPS_UTILITY_PURPOSE_LABELS[intent.primary]??intent.primary.toLowerCase(),
        grade:utilityGrade.grade,score:utilityGrade.score,placement:utilityGrade.placement,impact:utilityGrade.impact,
        discipline:utilityGrade.discipline,safety:utilityGrade.safety,conversion:utilityGrade.conversion,
        exposedThrow:utilityGrade.exposedThrow,summary:utilityGrade.summary,
      });
    }
    entry.outcome=judgeFpsUtilityOutcome(intent,{
      ...(landingError!==undefined?{landingError}:{}),
      ...(smokeGrade?{smokeGrade}:{}),
      ...(utilityGrade?{utilityGrade}:{}),
      ...(grenade.kind==='flash'?{enemiesBlinded:blinded('enemy'),alliesBlinded:blinded('ally'),enemiesTurnedAway:turnedAway,enemiesDisplaced:displaced,teammateUsedOpening:false}:{}),
      ...(grenade.kind==='he'?{enemyDamage:Math.round(lost('enemy')),allyDamage:Math.round(lost('ally')),enemiesDisplaced:displaced,smokesDisturbed}:{}),
      ...(grenade.kind==='incendiary'?{ignited:this.fires.some(f=>f.id===grenade.id)}:{}),
    });
    recordProUtilitySample(this.proTracker,grenade.actorId,entry.outcome.achieved,grenade.kind==='flash'?blinded('ally'):0,(smokeGrade??utilityGrade)?.execution);
    if(this.playbookExecution&&grenade.team===this.attackTeam&&this.fakeSite&&distance(grenade,this.map.definition.sites[this.fakeSite])<24){
      noteAttackMilestone(this.playbookExecution,'fake_sold',this.liveElapsed);
    }
    return {achieved:entry.outcome.achieved,executionAchieved:entry.outcome.executionAchieved??entry.outcome.achieved,smokeGrade,utilityGrade};
  }
  /** This round's smokes: worked out by each team from sightlines, never read from a stored lineup table. */
  private roundSmokes:LiveSmokeLineup[]=[];
  /** Deterministic per-round choice among equally good smokes, so the same spots are not thrown every round. */
  private smokeRandom():()=>number {
    let state=(this.round*2654435761+this.score.blue*40503+this.score.red*9973+this.map.id.length*97)>>>0;
    return ()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  private planRoundSmokes():void {
    const random=this.smokeRandom(),plans:LiveSmokeLineup[]=[];
    const purposes=[[true,'execute','A'],[true,'execute','B'],[true,'opening','A'],[true,'opening','B'],[true,'control','Mid'],[false,'opening','A'],[false,'opening','B'],[false,'control','Mid']] as const;
    for(const [attacking,purpose,area] of purposes)plans.push(...planLiveSmokes(this.map,liveSmokeRequest(this.map,attacking,purpose,area),random));
    this.roundSmokes=plans;
  }
  /**
   * Execute smokes re-planned with what the team has lawfully seen this round: a defender spotted on
   * an off-angle is a sightline worth smoking. Without fresh evidence the round plan stands.
   */
  private executeSmokes(site:'A'|'B',caller:Actor|undefined):LiveSmokeLineup[] {
    const base=this.roundSmokes.filter(l=>l.attacking&&l.phase==='execute'&&l.site===site);
    if(!caller)return base;
    const sitePoint=this.map.definition.sites[site];
    const evidence=liveIntelBeliefs(caller.intel,this.time).filter(b=>b.certainty>=.45&&b.age<8&&b.radius<=6&&distance(b,sitePoint)<30)
      .slice(0,4).map(b=>({x:b.x,z:b.z,...(b.level?{level:b.level}:{}),weight:1.6}));
    if(!evidence.length)return base;
    // Evidence adds options; the ranking by what the team saw then decides which smokes go first.
    const fresh=planLiveSmokes(this.map,liveSmokeRequest(this.map,true,'execute',site,evidence),this.smokeRandom())
      .filter(l=>!base.some(b=>distance(b.target,l.target)<LIVE_UTILITY_RULES.smokeRadius));
    for(const l of fresh)if(!this.roundSmokes.some(r=>r.id===l.id))this.roundSmokes.push(l);
    return [...base,...fresh];
  }
  private smokeComms(id:string):{prep:string;thrown:string}|undefined {
    const l=this.roundSmokes.find(x=>x.id===id);
    if(!l)return undefined;
    const spot=this.map.callout(l.target);
    if(l.phase==='execute')return {prep:`Lining up ${spot} smoke for the hit`,thrown:`Smoking ${spot} — wait for the bloom, then swing!`};
    if(l.phase==='control')return l.attacking?{prep:`Smoking off ${spot} so we can take mid`,thrown:`${spot} smoked — take mid control!`}
      :{prep:`Lining up ${spot} smoke to stall mid`,thrown:`Smoking ${spot} to slow their mid push — hold your cross!`};
    return l.attacking?{prep:`Lining up an early ${spot} smoke`,thrown:`Smoking ${spot} early — watch for aggression.`}
      :{prep:`Lining up a delay smoke on ${spot}`,thrown:`Smoking ${spot} to buy us time — call steps!`};
  }
  /** Individual per-bot decision cadence: shaped by player tempo/decision skill, combat urgency, and seeded per-cycle jitter. */
  /** The one lawful reading of how uncertain a point on the actor's route is (P1). Every consumer asks it about its own point. */
  private routeUncertaintyAt(p:Actor,point:FpsPoint):number {
    const midZ=(this.map.definition.spawns.attackers.z+this.map.definition.spawns.defenders.z)*.5;
    const spawnDir=Math.sign(this.map.definition.spawns.defenders.z-this.map.definition.spawns.attackers.z)||1;
    // No opponent can have reached the deep own half in the first seconds of the round.
    const ownDeepHalf=p.attacking?(point.z-midZ)*spawnDir<-10:(point.z-midZ)*spawnDir>12;
    if(ownDeepHalf&&this.liveElapsed<6)return 0;
    const grid=this.influenceGrid(p.team);
    const gap=grid.lastClearedAt[influenceCellIndex(grid,point)]<=this.roundLiveAt+.25?'gap_danger':zoneTimingGapCaution(grid,point,this.time);
    if(gap==='fresh'){
      // Enough opponents confirmed on the other site leaves no one to be here (alive counts are public).
      const livingEnemies=this.actors.filter(a=>a.team!==p.team&&a.hp>0).length;
      const assess=assessLiveIntel(p.intel,this.time,this.map.intelArea);
      const area=this.map.intelArea(point);
      if((area==='A'?assess.B.confirmed:area==='B'?assess.A.confirmed:Math.max(assess.A.confirmed,assess.B.confirmed))>=Math.min(3,livingEnemies))return 0;
    }
    return sampleInfluenceUncertainty(grid,point,this.time)+(gap==='gap_danger'?.45:0);
  }
  /** Objective time pressure as decide() read it; escaping a planted device is always urgent. Read-only (decide() is the one writer). */
  private objectiveTimePressure(p:Actor):number {
    return p.bombEscape&&this.bomb.status==='planted'?1:p.approachContext?.timePressure??0;
  }
  private nextThinkInterval(p:Actor):number {
    const base=p.profile
      ?.52+(1-this.skill(p,'decisionMaking',p.skills.gameSense))*.52+(1-this.tVal(p,'aggression'))*.10
      :liveDecisionInterval(p.skills);
    const mentalScale=p.profile?1+p.mentalState.exertion*.14+p.mentalState.setback*.16:1;
    const combatUrgent=!!p.target||this.time-p.contactAt<2.2||this.time-p.damageAt<1.8
      ||(!!p.tradeContext&&this.time<p.tradeContext.until)||this.time-(p.lastKillAt??-100)<2.2;
    const phaseUrgent=this.bomb.status==='planted'||this.time-(p.lastKillAt??-100)<4.0||this.remaining<20;
    const quietHold=p.speed<.2&&!combatUrgent&&this.time-p.contactAt>6&&this.bomb.status!=='planted';
    const urgencyScale=combatUrgent?.42:phaseUrgent?.68:quietHold?1.15:1;
    const jitter=.72+this.decisionRandom()*.56;
    return clamp(base*mentalScale*urgencyScale*jitter,.16,1.45);
  }
  /** Lawful per-bot bomb clock perception: CTs estimate remaining time from plant intel + audible bombTick cadence rather than reading exact fuse ms. */
  private perceivedBombRemaining(p:Actor):{remaining:number;std:number;heardUrgent:boolean;heardFinal:boolean} {
    if(this.bomb.status!=='planted')return {remaining:this.remaining,std:0,heardUrgent:false,heardFinal:false};
    if(p.attacking)return {remaining:this.bomb.remaining,std:.35,heardUrgent:this.bomb.remaining<=13,heardFinal:this.bomb.remaining<=4};
    if(!p.bombClockEstimate){
      const sense=this.skill(p,'informationReading',p.skills.gameSense);
      const composure=this.skill(p,'composure',p.skills.gameSense);
      const std=1.65+(1-sense)*1.45+(1-composure)*.65;
      const bias=(this.random()*2-1)*std*.85;
      p.bombClockEstimate={
        estimatedRemaining:Math.max(.5,this.bomb.remaining+bias),
        updatedAt:this.time,
        uncertaintyStd:std,
        heardUrgentBeep:this.bomb.remaining<=10&&distance(p,this.bomb)<=24,
        heardFinalBeep:this.bomb.remaining<=4&&distance(p,this.bomb)<=24,
        sawBomb:false,
      };
    }
    const est=p.bombClockEstimate;
    const dt=Math.max(0,this.time-est.updatedAt);
    if(dt>0){
      // Fighting/stress subtly blurs mental timekeeping when away from bomb audio cues.
      const stressDrift=this.duelCommitted(p)?(this.random()-.5)*.22*dt:0;
      est.estimatedRemaining=Math.max(0,est.estimatedRemaining-dt+stressDrift);
      est.updatedAt=this.time;
      if(distance(p,this.bomb)<18&&this.map.sightline(p,this.bomb)){
        est.sawBomb=true;
        est.uncertaintyStd=Math.max(.85,est.uncertaintyStd-.08*dt);
      }
    }
    return {remaining:est.estimatedRemaining,std:est.uncertaintyStd,heardUrgent:est.heardUrgentBeep,heardFinal:est.heardFinalBeep};
  }
  /** Lawful bombTick audio recalibration for CTs within 24 m of the planted C4. */
  private hearBombTick(urgency:'normal'|'urgent'|'final'):void {
    if(this.bomb.status!=='planted')return;
    for(const a of this.actors){
      if(a.attacking||a.hp<=0||distance(a,this.bomb)>24)continue;
      const cur=this.perceivedBombRemaining(a);
      const est=a.bombClockEstimate!;
      if(urgency==='final'){
        est.heardFinalBeep=true;
        est.heardUrgentBeep=true;
        est.uncertaintyStd=Math.min(est.uncertaintyStd,.85);
        // Pull gross overestimate into the audible <4s bracket without revealing exact tenths.
        if(est.estimatedRemaining>4.4)est.estimatedRemaining=2.6+this.random()*1.5;
      }else if(urgency==='urgent'){
        est.heardUrgentBeep=true;
        est.uncertaintyStd=Math.min(est.uncertaintyStd,1.45);
        if(est.estimatedRemaining>12.8)est.estimatedRemaining=7.5+this.random()*3.8;
        else if(est.estimatedRemaining<3.6)est.estimatedRemaining=4.4+this.random()*2.0;
      }else if(this.bomb.remaining<=20){
        est.uncertaintyStd=Math.min(est.uncertaintyStd,2.15);
        if(est.estimatedRemaining>23.5)est.estimatedRemaining=15.5+this.random()*4.8;
        else if(est.estimatedRemaining<8.5)est.estimatedRemaining=10.5+this.random()*3.5;
      }
      if(cur.remaining!==est.estimatedRemaining)est.updatedAt=this.time;
    }
  }
  /** Subjective defuse feasibility clock for one CT: allows tense borderline guesses, aborts when confident there is not enough time. */
  private ctDefuseFeasibleClock(p:Actor,fasterKitAlly=false):number {
    const perceived=this.perceivedBombRemaining(p);
    const matchTarget=this.round<=30?16:19+3*Math.floor((this.round-31)/6);
    const highStakes=this.round===1||this.round===15||this.round===16||this.round===30||this.score[other(p.team)]>=matchTarget-1;
    const needed=Math.max(0,(p.kit?5:10)-p.channel);
    // If CT heard the <4s final panic beep and still needs >4.3s, they are sure there is no time and run.
    if(perceived.heardFinal&&needed>4.3&&!highStakes)return Math.min(perceived.remaining,3.8);
    // Do not gamble optimistic guess margin to hog a non-kit defuse when a kit teammate is right there to finish faster.
    if(fasterKitAlly)return Math.max(0,perceived.remaining);
    // Continuous optimism/guess margin driven by uncertainty, defuseCommitment tendency, active channel, and round stakes.
    const commitBias=(this.tVal(p,'defuseCommitment')-.42)*1.65;
    const channelStick=p.channel>0?1.15:0;
    const stakesBonus=highStakes?1.85:0;
    const guessMargin=perceived.std*.65+commitBias+channelStick+stakesBonus;
    return Math.max(0,perceived.remaining+guessMargin);
  }
  /** One defuser election per team per tick: it routes every defender, and many per-actor checks ask for it. */
  private defuserElection?:{time:number;team:FpsTeamId;key:string;assignment?:LiveObjectiveAssignment};
  private designatedDefuser(allies:readonly Actor[]):LiveObjectiveAssignment|undefined {
    if(this.bomb.status!=='planted'||!allies.length||allies[0].attacking)return undefined;
    const team=allies[0].team,key=allies.map(a=>a.id).sort().join(',');
    const cached=this.defuserElection;
    if(cached&&cached.time===this.time&&cached.team===team&&cached.key===key)return cached.assignment;
    const eligible=allies.filter(a=>!a.humanControlled||a.channel>0);
    const candidates=eligible.map(a=>{
      const ownLeft=Math.max(0,(a.kit?5:10)-a.channel);
      const fasterKitAlly=!a.kit&&eligible.some(o=>o!==a&&o.kit&&Math.max(0,5-o.channel)+distance(o,this.bomb)/LIVE_RUN_SPEED+.4<ownLeft);
      return {...a,perceivedRemaining:this.ctDefuseFeasibleClock(a,fasterKitAlly)};
    });
    const assignment=assignLiveObjective(candidates,this.bomb,this.bomb.remaining,true,this.map);
    this.defuserElection={time:this.time,team,key,assignment};
    return assignment;
  }
  private designatedDefuserId(allies:readonly Actor[]):string|undefined {
    return this.designatedDefuser(allies)?.id;
  }
  private stickingFinalDefuse(p:Actor,allies?:readonly Actor[]):boolean {
    if(p.attacking||this.bomb.status!=='planted')return false;
    const squad=allies??this.actors.filter(a=>a.team===p.team&&a.hp>0);
    if(p.id!==this.designatedDefuserId(squad))return false;
    const estRem=this.perceivedBombRemaining(p).remaining;
    const needed=p.channel>0?Math.min(estRem,Math.max(0,(p.kit?5:10)-p.channel)):estRem;
    return estRem<=(p.kit?5.8:10.8)&&p.hp>needed*42;
  }
  private isWeaponUpgradeFor(player:Actor,w:DroppedWeapon):boolean {
    if(w.ammo+w.reserve<=0)return false;
    const tier=LIVE_WEAPON_TIERS;
    if(player.preferSniper&&w.weapon==='sniper'&&player.weapon!=='sniper')return true;
    if(LIVE_WEAPONS[player.weapon].category==='pistol'){
      if(LIVE_WEAPONS[w.weapon].category!=='pistol')return true;
      const currentSide=player.sidearmLoadout?.weapon??player.weapon;
      return tier[w.weapon]>Math.max(tier[player.weapon],tier[currentSide]);
    }
    if(tier[w.weapon]>tier[player.weapon])return true;
    const side=player.sidearmLoadout?.weapon;
    return LIVE_WEAPONS[w.weapon].category==='pistol'&&!!side&&tier[w.weapon]>tier[side];
  }
  private isInCoverForDrop(p:Actor):boolean {
    return !p.target&&!this.duelCommitted(p)&&!this.inImmediateFight(p)
      &&this.time-p.seenAt>1.2&&this.time-p.damageAt>1.5
      &&!this.activeFireAt(p,.5,p.jumpY);
  }
  private computeDropLandingPoint(donor:Actor,target:FpsPoint):FpsPoint {
    const dx=target.x-donor.x,dz=target.z-donor.z,d=Math.hypot(dx,dz);
    const level=d<=LIVE_MAX_DROP_THROW_DIST?target.level:donor.level;
    const from={x:donor.x,y:donor.jumpY+1.1,z:donor.z};
    if(d<=1e-4){
      return this.map.safePoint({x:donor.x+Math.sin(donor.yaw)*1.1,z:donor.z+Math.cos(donor.yaw)*1.1,level:donor.level});
    }
    const maxDist=Math.min(d,LIVE_MAX_DROP_THROW_DIST);
    for(const scale of [1,.8,.6,.4]){
      const dist=maxDist*scale;
      const cand=this.map.safePoint({
        x:scale===1&&d<=LIVE_MAX_DROP_THROW_DIST?target.x:donor.x+dx/d*dist,
        z:scale===1&&d<=LIVE_MAX_DROP_THROW_DIST?target.z:donor.z+dz/d*dist,
        level:scale===1?level:donor.level,
      });
      if(liveGrenadeSightline(from,{x:cand.x,y:this.map.terrain.groundHeight(cand)+.5,z:cand.z},this.map))return cand;
    }
    return this.map.safePoint({x:donor.x+dx/d*Math.min(1.1,maxDist),z:donor.z+dz/d*Math.min(1.1,maxDist),level:donor.level});
  }
  /** A teammate who can still carry one more of this grenade (counting what is already bought or reserved for them). */
  private stockRecipient(p:Actor,kind:'flash'|'smoke'|'incendiary'|'he'):Actor|undefined {
    return this.actors.filter(a=>{
      if(a===p||a.team!==p.team||a.hp<=0||distance(a,p)>=10)return false;
      const planned={...(this.pendingBuys.get(a.id)??a)};
      for(const item of this.droppedUtility)if(item.reservedFor===a.id)planned[item.kind]++;
      // An item still being drawn for a handoff is already promised to its recipient.
      for(const d of this.actors){const h=d.handoff;if(h?.recipientId===a.id&&(h.item==='flash'||h.item==='smoke'||h.item==='he'||h.item==='incendiary'))planned[h.item]++;}
      return canCarryLiveUtility(planned,kind);
    }).sort((a,b)=>(a[kind]-b[kind])||distance(a,p)-distance(b,p))[0];
  }
  /** Buy one item for a teammate and hand it over: it comes out of the buy menu into the hand, then is dropped. */
  private startBuyHandoff(p:Actor,entry:LiveBuyQueueEntry):void {
    p.buyStepAt=this.time+.3;
    const recipient=entry.weapon?this.actors.find(a=>a.id===entry.to&&a.hp>0):entry.utility?this.stockRecipient(p,entry.utility):undefined;
    if(!recipient){this.dropBoughtItem(p,entry);return;}
    const item:LiveEquippedWeapon=entry.weapon??entry.utility!;
    const name=entry.weapon?LIVE_WEAPONS[entry.weapon].name:entry.utility!;
    // A bought gun is in the hand at once and must be drawn before it can be dropped; a grenade is drawn by the handoff.
    if(entry.weapon)this.equip(p,entry.weapon);
    const given={...entry,to:recipient.id};
    const started=this.beginHandoff(p,{x:recipient.x,z:recipient.z,level:recipient.level},`Dropping ${name} to ${recipient.name}`,item,
      ()=>{this.dropBoughtItem(p,given);if(entry.weapon)p.equipped=p.weapon;},recipient.id);
    if(!started){this.dropBoughtItem(p,given);if(entry.weapon)p.equipped=p.weapon;return;}
    p.buyLook={point:{x:recipient.x,z:recipient.z},until:this.time+2};recipient.buyLook={point:{x:p.x,z:p.z},until:this.time+2};
  }
  /** The bought item leaves the buyer's hand toward its teammate (or at the buyer's feet when nobody can take it). */
  private dropBoughtItem(p:Actor,entry:LiveBuyQueueEntry):void {
    const recipient=entry.to?this.actors.find(a=>a.id===entry.to&&a.hp>0):undefined;
    const point=recipient??{x:p.x,z:p.z-.7,level:p.level};
    const flight={from:{x:p.x,z:p.z,level:p.level},fromY:p.jumpY+1.1,airUntil:this.time+(recipient?this.handoffFlight(p,recipient):.35)};
    if(entry.weapon){
      const stats=LIVE_WEAPONS[entry.weapon];
      this.droppedWeapons.push({id:++this.sequence,weapon:entry.weapon,ammo:stats.magazine,reserve:stats.reserve,x:point.x,z:point.z,level:point.level,...flight,...(recipient?{reservedFor:recipient.id}:{})});
      if(recipient)this.radio(p,`Dropped you ${stats.name} ${recipient.name}, go crazy bro!`);
    }else if(entry.utility){
      this.droppedUtility.push({id:++this.sequence,kind:entry.utility,team:p.team,at:this.time,x:point.x,z:point.z,level:point.level,...flight,...(recipient?{reservedFor:recipient.id}:{})});
    }
  }
  /**
   * Passing an item is a physical action: the donor stops, turns to face the teammate (or the throw
   * spot) and only then drops it (G) or tosses it. `release` runs at that moment and must re-check the
   * inventory, because the round may have moved on while turning. The donor first draws the item (its full draw
   * time, so a drop in a fight is costly); a grenade is then tossed underhand. A sidearm stays holstered until it leaves.
   */
  private beginHandoff(donor:Actor,point:FpsPoint,label:string,item:LiveEquippedWeapon,release:()=>void,recipientId?:string):boolean {
    if(donor.handoff||donor.hp<=0||donor.humanControlled)return false;
    const facing=Math.abs(angle(heading(donor,point)-donor.yaw));
    const drawn=this.drawForHandoff(donor,item);
    donor.handoff={point:{...point},recipientId,item,readyAt:this.time+Math.max(drawn+.12,.14+Math.min(.4,facing*.22)),giveUpAt:this.time+drawn+1.8,label,release};
    donor.action=label;donor.lastDropAt=this.time;
    return true;
  }
  /** Takes a handed item into the hand; returns its draw time (0 when it is already there or stays holstered). */
  private drawForHandoff(donor:Actor,item:LiveEquippedWeapon):number {
    const inHand=item===donor.weapon||item==='bomb'||item==='flash'||item==='smoke'||item==='he'||item==='incendiary';
    if(!inHand||donor.equipped===item)return 0;
    this.equip(donor,item);
    // A grenade drawn to be handed over stays out until it leaves the hand.
    donor.equipUntil=this.time+donor.weaponReady+1.9;
    return donor.weaponReady;
  }
  /** The handed item leaves the hand with an underhand toss, played on the item itself. */
  private releaseHandoff(p:Actor,h:NonNullable<Actor['handoff']>):void {
    p.handoff=undefined;
    const item=h.item,tossed=p.equipped===item&&(item==='flash'||item==='smoke'||item==='he'||item==='incendiary');
    h.release();
    // A gun leaves the hand as it is lowered and the next weapon is drawn; a grenade is tossed underhand.
    if(!tossed)return;
    p.throwAt=this.time;p.throwKind=item;p.throwStyle='underhand';
  }
  /** Advance an item handoff; returns true while the donor is busy facing and releasing. */
  private stepHandoff(p:Actor,dt:number):boolean {
    const h=p.handoff;
    if(!h)return false;
    if(this.time>h.giveUpAt||this.duelCommitted(p)||this.inImmediateFight(p)||p.channel>0){p.handoff=undefined;return false;}
    const recipient=h.recipientId?this.actors.find(a=>a.id===h.recipientId&&a.hp>0):undefined;
    if(recipient&&(h.item==='flash'||h.item==='smoke'||h.item==='incendiary'||h.item==='he')
      &&this.utilityHandoffPriority(p,recipient,h.item)<.1){
      p.handoff=undefined;
      if(p.equipped===h.item)this.equip(p,p.weapon);
      return false;
    }
    const look=recipient&&distance(recipient,h.point)<3?recipient:h.point;
    this.turn(p,heading(p,look));
    // Glance down at the teammate's feet / the spot, as a player does when dropping something.
    const lookPitch=-clamp(Math.atan2(1.2,Math.max(.8,distance(p,look))),.12,.75);
    p.pitch+=(lookPitch-p.pitch)*(1-Math.exp(-10*dt));
    this.applyMotion(p,{x:0,z:0},dt,'hold');
    p.action=h.label;
    if(this.time>=h.readyAt&&p.weaponReady<=0&&Math.abs(angle(heading(p,look)-p.yaw))<.3)this.releaseHandoff(p,h);
    return true;
  }
  /** Seconds an item takes to reach a point when dropped or tossed by hand (short drop, longer lob). */
  private handoffFlight(from:FpsPoint,to:FpsPoint,max=1.1):number {
    return clamp(.32+distance(from,to)/16,.35,max);
  }
  private canInteractPickup(p:Actor,item:FpsPoint,reservedFor?:string):boolean {
    if(Math.abs(p.jumpY-this.map.terrain.groundHeight(item))>=.8)return false;
    const d=distance(p,item);
    if(d<1.4)return this.map.sightline(p,item);
    if(d>LIVE_INTERACT_PICKUP_DIST||!this.map.sightline(p,item))return false;
    const facing=Math.cos(angle(heading(p,item)-p.yaw))>Math.cos(.85);
    const aimedGoal=!!p.goal&&distance(p.goal,item)<1.1;
    return reservedFor===p.id||aimedGoal||facing;
  }
  private activeFireAt(pt:FpsPoint,pad=.45,groundY?:number):LiveFire|undefined {
    const y=groundY??this.map.terrain.groundHeight(pt);
    return this.fires.find(f=>f.expires>this.time&&distance(pt,f)<=Math.max(f.radius,LIVE_UTILITY_RULES.fireRadius*.6)+pad&&Math.abs(y-this.map.terrain.groundHeight(f))<1.2);
  }
  private escapeFirePoint(p:Actor,fire:LiveFire,preferredGoal?:FpsPoint):FpsPoint {
    const safeR=Math.max(fire.radius,LIVE_UTILITY_RULES.fireRadius)+.75;
    const baseYaw=distance(p,fire)>.12?heading(fire,p):preferredGoal?heading(p,preferredGoal):p.yaw+Math.PI;
    const offsets=[0,.55,-.55,1.1,-1.1,1.7,-1.7,Math.PI*.75,-Math.PI*.75];
    let best:FpsPoint|undefined,bestScore=Infinity;
    for(const off of offsets){
      const a=baseYaw+off;
      const cand=this.map.safePoint({x:fire.x+Math.sin(a)*(safeR+.8),z:fire.z+Math.cos(a)*(safeR+.8),level:p.level});
      if(this.activeFireAt(cand,.35)||!this.map.movementSegmentClear(p,cand))continue;
      const score=distance(p,cand)+(preferredGoal?distance(cand,preferredGoal)*.35:0);
      if(score<bestScore){bestScore=score;best=cand;}
    }
    if(best)return best;
    for(const off of offsets){
      const a=baseYaw+off;
      const cand=this.map.safePoint({x:fire.x+Math.sin(a)*(safeR+1.4),z:fire.z+Math.cos(a)*(safeR+1.4),level:p.level});
      if(!this.activeFireAt(cand,.3))return cand;
    }
    return this.map.safePoint({x:p.x+Math.sin(baseYaw)*2.5,z:p.z+Math.cos(baseYaw)*2.5,level:p.level});
  }
  private funnelTeamSmokes(team:FpsTeamId):void {
    const freezePrep=this.phase==='freeze'&&this.remaining<=3.2&&this.remaining>.4;
    if((this.phase!=='live'&&!freezePrep)||this.bomb.status!=='carried'||team!==this.attackTeam)return;
    const allies=this.actors.filter(a=>a.team===team&&a.hp>0);
    if(allies.length<2)return;
    const util=this.utilitySpecialist(allies);
    if(!util||util.bomb||util.channel>0||this.duelCommitted(util)||this.inImmediateFight(util)||this.activeFireAt(util,.5,util.jumpY))return;
    const order=this.informationOrders[team],executing=this.phase==='live'&&order.mode==='execute'&&liveOrderActive(order,this.time);
    const staging=freezePrep||(this.liveElapsed>=.35&&this.remaining>18);
    if(!staging&&!(executing&&order.executePhase!=='breach'))return;
    if(executing&&(order.quickEntry||order.executePhase==='breach'||util.id===order.midSplitId))return;
    const upcoming=this.nextUncoveredSmokeLineups(team);
    if(!executing&&this.roundVariant<this.attackPlay.rushBelow&&!upcoming.length)return;
    const poolCap=executing?3:2;
    const targetPool=Math.min(poolCap,upcoming.length);
    if(targetPool<=0)return;
    const activeId=util.smokeLineupId??upcoming[0]?.id;
    const secondLineup=util.smoke>0?upcoming.find(l=>l.id!==activeId&&!this.droppedUtility.some(w=>w.team===team&&w.kind==='smoke'&&distance(w,l.position)<2.2)):undefined;
    const primaryLineup=upcoming.find(l=>l.id===activeId)??upcoming[0];
    const targetLineup=secondLineup??primaryLineup;
    const pooledCount=this.droppedUtility.filter(w=>w.team===team&&w.kind==='smoke'&&(w.reservedFor===util.id||distance(w,util)<2.5||(!!targetLineup&&distance(w,targetLineup.position)<3))).length
      +allies.filter(a=>a.handoff?.recipientId===util.id).length;
    if(util.smoke+pooledCount>=Math.min(3,targetPool))return;
    const spotSight=(a:Actor,pt:FpsPoint)=>liveGrenadeSightline({x:a.x,y:1.5+a.jumpY,z:a.z},{x:pt.x,y:this.map.terrain.groundHeight(pt)+.95,z:pt.z},this.map);
    const atUtilAnchor=util.smokeLineupGoal&&distance(util,util.smokeLineupGoal)<6?util.smokeLineupGoal:util;
    const utilAtPrimary=!!primaryLineup&&distance(util,primaryLineup.position)<5.5;
    const canStageSpot=(a:Actor)=>!!targetLineup&&(!utilAtPrimary||distance(a,util)>8)&&distance(util,targetLineup.position)>=5.5&&distance(a,targetLineup.position)<=6.5&&spotSight(a,targetLineup.position);
    const donors=allies.filter(a=>a!==util&&!a.bomb&&a.smoke>0&&!a.handoff&&!a.smokeLineupId&&!a.utilityPreparation&&a.channel===0
      &&!(this.fakeSite&&this.informationOrders[a.team].responders.includes(a.id))&&this.isInCoverForDrop(a))
      .filter(a=>{
        if(this.utilityHandoffPriority(a,util,'smoke')<.1)return false;
        if(canStageSpot(a))return true;
        const nearUtil=distance(a,atUtilAnchor)<=6.5&&this.map.sightline(a,util);
        if(!nearUtil)return false;
        // During freeze, only funnel at spawn if the first lineup launches from spawn/near; execute smokes stay in pockets until teammates reach staging range.
        if(this.phase==='freeze')return !!primaryLineup&&distance(util,primaryLineup.position)<14;
        const poolLineup=targetLineup??primaryLineup;
        return !poolLineup||distance(util,poolLineup.position)<24||distance(a,poolLineup.position)<22;
      })
      .sort((a,b)=>{
        const aSpot=canStageSpot(a)?0:1;
        const bSpot=canStageSpot(b)?0:1;
        return aSpot-bSpot||Number(this.duty(b)!=='entry')-Number(this.duty(a)!=='entry')||distance(a,targetLineup?.position??util)-distance(b,targetLineup?.position??util)||a.slot-b.slot;
      });
    const donor=donors[0];
    if(!donor)return;
    const stageAtSpot=canStageSpot(donor);
    const anchor=stageAtSpot?targetLineup!.position:atUtilAnchor;
    const rawDrop=this.map.safePoint({x:anchor.x+(donor.slot%2?1:-1)*.32,z:anchor.z-.22,level:anchor.level??util.level});
    const dropPoint=this.computeDropLandingPoint(donor,rawDrop);
    const release=()=>{
      if(donor.smoke<=0||util.hp<=0)return;
      const landing=this.computeDropLandingPoint(donor,dropPoint);
      this.droppedUtility.push({
        id:++this.sequence,kind:'smoke',team:donor.team,at:this.time,
        x:landing.x,z:landing.z,level:landing.level,
        from:{x:donor.x,z:donor.z,level:donor.level},fromY:donor.jumpY+1.25,airUntil:this.time+this.handoffFlight(donor,landing,1.15),
        reservedFor:util.id,
      });
      donor.smoke--;
      util.nextThink=Math.min(util.nextThink,this.time+.35);
      this.radio(donor,stageAtSpot?`Staged a smoke on ${this.map.callout(landing)} lineup for ${util.name}!`:`Dropped my smoke for ${util.name} — line 'em up while we set up!`);
      this.emit('economy',`${donor.name} ${stageAtSpot?`drops a smoke at ${this.map.callout(landing)}`:'drops a spare smoke'} for ${util.name}`,donor.team,donor.id,util.id);
    };
    if(this.phase==='freeze'){
      // Feet are locked in freeze time: face the teammate, then drop.
      donor.buyLook={point:{x:dropPoint.x,z:dropPoint.z},until:this.time+.8};donor.lastDropAt=this.time;
      const drawn=this.drawForHandoff(donor,'smoke');
      donor.handoff={point:{...dropPoint},recipientId:util.id,item:'smoke',readyAt:this.time+Math.max(.3,drawn+.12),giveUpAt:this.time+drawn+1.5,label:'Dropping smoke for teammate',release};
      donor.action='Dropping smoke for teammate';
      return;
    }
    this.beginHandoff(donor,stageAtSpot?dropPoint:util,stageAtSpot?'Staging a smoke at the throw spot':'Dropping smoke for teammate','smoke',release,util.id);
  }
  private openingUtility(p:Actor):boolean {
    if(this.liveElapsed>24||p.bomb||p.smoke<=0||this.duelCommitted(p)||p.channel>0||this.time<(p.smokeLineupRetryAt??0))return false;
    const utilSkill=this.skill(p,'utilityExecution',p.skills.teamwork);
    const posSkill=this.skill(p,'positioning',p.skills.gameSense);
    const infoSkill=this.skill(p,'informationReading',p.skills.gameSense);
    const visionBias=this.tVal(p,'visionDenial');
    const openUtilBias=this.tVal(p,'openingUtility');
    const concealBias=this.tVal(p,'intentConcealment');
    const lineupBias=this.tVal(p,'lineupPreference');
    const earlyAgg=this.tVal(p,'earlyAggression');
    const isRushPlay=p.attacking&&this.roundVariant<this.attackPlay.rushBelow;
    const isQuietOpen=!p.attacking&&this.roundVariant<this.defensePlay.quietOpenBelow;
    const shortRange=clamp(2-4*this.rangeAdvantage(p)(30),0,1);
    // Continuous opening lineup drive vs skipping straight to contact — driven by attributes & tendencies.
    const lineupDrive=.50+visionBias*.32+openUtilBias*.30+concealBias*.24+lineupBias*.16+utilSkill*.34+posSkill*.22+infoSkill*.14
      +(this.duty(p)==='support'?.36:0)+shortRange*.24-(isRushPlay?.36:0)-(isQuietOpen?.30:0)-(earlyAgg-.5)*.38;
    if(lineupDrive<.54)return false;
    const same=this.actors.filter(a=>a.team===p.team&&a.hp>0&&a.smoke>0&&!a.bomb&&!this.duelCommitted(a)&&a.channel===0)
      .sort((a,b)=>Number(this.duty(b)==='support')-Number(this.duty(a)==='support')||this.skill(b,'utilityExecution',b.skills.teamwork)-this.skill(a,'utilityExecution',a.skills.teamwork)||a.slot-b.slot);
    const lead=same[0];if(!lead)return false;
    const mid=p.attacking&&(this.roundVariant<this.attackPlay.midOpenBelow
      ||(this.roundVariant>this.attackPlay.defaultMidAbove&&same.length>1));
    const targetSite=p.attacking?this.site:this.defenseHome(p);
    const ctMid=!p.attacking&&this.roundVariant<this.defensePlay.midPushBelow;
    const laneOrder:('A'|'B'|'Mid')[]=mid||ctMid?['Mid',targetSite]:[targetSite,'Mid'];
    // Allow up to 2 non-overlapping opening/control smokes (e.g., Mid concealment + site choke) when
    // the team has multiple smokes and structured/methodical opening preferences.
    const activeTeamOpeningSmokes=this.roundSmokes.filter(l=>l.attacking===p.attacking&&(l.phase==='opening'||l.phase==='control')
      &&(this.smokeLineupCovered(p.team,l)||this.actors.some(a=>a.team===p.team&&a.hp>0&&a.smokeLineupId===l.id))).length;
    const teamStruct=this.identity.teams[p.team].plan.structure;
    const maxOpeningSmokes=same.length>=2&&(lineupDrive+teamStruct*.35+this.tVal(p,'utilityCombination')*.25)>=1.42?2:1;
    if(activeTeamOpeningSmokes>=maxOpeningSmokes)return false;
    for(const laneSite of laneOrder){
      const laneCovered=this.roundSmokes.some(l=>l.attacking===p.attacking&&l.site===laneSite&&(l.phase==='opening'||l.phase==='control')
        &&(this.smokeLineupCovered(p.team,l)||this.actors.some(a=>a.team===p.team&&a.hp>0&&a.smokeLineupId===l.id)));
      if(laneCovered)continue;
      const lineup=this.roundSmokes.find(l=>l.attacking===p.attacking&&(laneSite==='Mid'?l.site==='Mid':l.phase==='opening'&&l.site===laneSite));
      if(!lineup)continue;
      const eligible=same.filter(a=>!this.inImmediateFight(a)&&!a.smokeLineupId).map(actor=>({actor,travel:this.map.pathLength(actor,lineup.position)}))
        .filter(({actor,travel})=>canReachLiveOpeningLineup(travel,this.liveElapsed,this.remaining,
          this.skill(actor,'utilityExecution',actor.skills.teamwork),distance(lineup.position,lineup.target)))
        .sort((a,b)=>Number(this.duty(b.actor)==='support')-Number(this.duty(a.actor)==='support')||a.travel-b.travel||a.actor.slot-b.actor.slot);
      if(eligible[0]?.actor===p)return this.assignSmokeLineup(p,lineup);
    }
    return false;
  }
  private clearSmokeLineup(p:Actor):void {
    p.smokeLineupId=undefined;p.smokeLineupGoal=undefined;p.smokeLineupUntil=undefined;p.smokeLineupSpot=undefined;p.smokeLineupMoves=0;
    releaseActorBlackboard(this.teamBlackboard(p.team),p.id,['smoke_lineup']);
  }
  private smokeLineupCovered(team:FpsTeamId,lineup:LiveSmokeLineup):boolean {
    return this.completedSmokeLineups.has(`${team}:${lineup.id}`)||this.unthrowableSmokeLineups.has(`${team}:${lineup.id}`)
      ||this.actors.some(a=>a.team===team&&a.hp>0&&a.knownSmokes.some(s=>s.expires>this.time+3&&distance(s,lineup.target)<s.radius))
      ||this.grenades.some(g=>g.team===team&&g.kind==='smoke'&&distance(this.grenadeCalledSpot(g),lineup.target)<2);
  }
  private assignSmokeLineup(p:Actor,lineup:LiveSmokeLineup):boolean {
    if(p.humanControlled)return false;
    if(this.smokeLineupCovered(p.team,lineup)||this.time<(p.smokeLineupRetryAt??0))return false;
    if(hasBlackboardClaim(this.teamBlackboard(p.team),'smoke_lineup',lineup.id,this.time,p.id))return false;
    if(p.smokeLineupId!==lineup.id){
      if(!Number.isFinite(this.map.pathLength(p,lineup.position)))return false;
      p.smokeLineupId=lineup.id;p.smokeLineupUntil=this.time+12;
      p.peek=undefined;p.clearUntil=0;this.routeLearner(p.team)?.close(p,this.time);
      postBlackboardClaim(this.teamBlackboard(p.team),{actorId:p.id,kind:'smoke_lineup',key:lineup.id,point:lineup.position,until:this.time+12,priority:this.duty(p)==='support'?3:2},this.time);
    }
    return this.workSmokeLineup(p,lineup);
  }
  private aimSmokeLineup(p:Actor,lineup:LiveSmokeLineup,dt=LIVE_FPS_STEP):boolean {
    const baseHeight=1.55+(p.groundY??this.map.terrain.groundHeight(p));
    const hand=this.utilityHandPoint(p,lineup.target);
    // The thrower's own calculation (distance, height, blockers) plus anything remembered from this spot.
    let solution=this.utilityFor(p.team).plan('smoke',hand,lineup.target,baseHeight,this.map);
    if(solution&&!fpsThrowClearsOverhead('smoke',solution.style,solution.flightTime,this.utilityHandPoint(p,solution.aimTarget),solution.aimTarget,baseHeight,this.map))solution=undefined;
    if((!solution||fpsThrowSpotFailing(this.utilityFor(p.team).brain,solution))&&(p.smokeLineupMoves??0)<2){
      // Nothing clears the blockers from here, or it keeps failing: look for a better spot nearby.
      const found=findFpsThrowSpot('smoke',p,lineup.target,this.map,this.utilityFor(p.team).brain);
      if(found&&distance(found.spot,p)>.6){
        p.smokeLineupSpot=found.spot;p.smokeLineupMoves=(p.smokeLineupMoves??0)+1;p.smokeLineupGoal={...found.spot};
        p.action='Finding a smoke spot';p.intent=`No clean throw here — moving ${distance(found.spot,p).toFixed(0)}m for a clearer lane`;
        return true;
      }
    }
    const clearSight=liveGrenadeSightline({x:hand.x,y:baseHeight,z:hand.z},{x:lineup.target.x,y:this.map.terrain.groundHeight(lineup.target)+.45,z:lineup.target.z},this.map);
    const desiredYaw=solution?.launchYaw??heading(p,lineup.target);
    const directPitch=clamp(Math.atan2(this.map.terrain.groundHeight(lineup.target)+.45-baseHeight,Math.max(.5,distance(p,lineup.target))),-.45,.55);
    const desiredPitch=solution?liveThrowViewPitch(solution.launchPitch,solution.style):clearSight?directPitch:.68;
    this.turn(p,desiredYaw);
    p.pitch+=(desiredPitch-p.pitch)*(1-Math.exp(-14*dt));
    p.watchPoint={...lineup.target};p.aimFocus={point:{...lineup.target},source:'hold',until:this.time+1,from:{x:p.x,z:p.z}};
    p.action=solution?.source==='remembered'?'Lining up a remembered smoke':'Calculating smoke throw';
    p.intent=!solution?'No throw clears the blockers from here'
      :`${LIVE_THROW_LABELS[solution.style]} ${solution.path==='over-cover'?'over the cover':solution.path==='under-overhang'?'under the overhang':'along the open lane'} — ${solution.distance.toFixed(0)}m`;
    if(p.speed>.35||Math.abs(angle(desiredYaw-p.yaw))>.1||this.time<(p.smokeLineupRetryAt??0))return true;
    p.smokeLineupRetryAt=this.time+1;
    if(solution&&this.throwUtility(p,'smoke',lineup.target,solution.style,lineup.id)){p.smokeLineupFailures=0;return true;}
    // A spot the thrower cannot find any throw from is abandoned for the round.
    p.smokeLineupFailures=(p.smokeLineupFailures??0)+1;
    if(!solution||p.smokeLineupFailures>=3){
      this.unthrowableSmokeLineups.add(`${p.team}:${lineup.id}`);
      this.clearSmokeLineup(p);p.smokeLineupRetryAt=this.time+2;p.smokeLineupFailures=0;return false;
    }
    return true;
  }
  private workSmokeLineup(p:Actor,lineup:LiveSmokeLineup):boolean {
    if(p.smoke<=0||p.bomb||this.bomb.status!=='carried'||this.remaining<18||this.time>(p.smokeLineupUntil??0)
      ||this.duelCommitted(p)||this.inImmediateFight(p)||this.smokeLineupCovered(p.team,lineup)){
      this.clearSmokeLineup(p);p.smokeLineupRetryAt=this.time+2;return false;
    }
    const spot=this.smokeLaunchSpot(p,lineup);
    p.smokeLineupGoal={...spot};p.crouch=false;
    if(p.utilityPreparation)return true;
    if(distance(p,spot)>.55)return true;
    return this.aimSmokeLineup(p,lineup);
  }
  private updateExecute():void {
    const order=this.informationOrders[this.attackTeam];
    if(order.mode!=='execute'||!liveOrderActive(order,this.time)||this.bomb.status!=='carried')return;
    const allies=this.actors.filter(actor=>actor.team===this.attackTeam&&actor.hp>0);
    const positions=this.tactics[order.site??this.site],age=this.time-(order.phaseAt??this.time);
    const sitePt=this.map.definition.sites[this.site];
    // A person is never the entry the team waits on: their timing is their own.
    const named=allies.find(actor=>actor.id===order.entryId&&!actor.humanControlled),elected=this.diagnostics.staticRoles?undefined:allies.find(actor=>this.duty(actor)==='entry'&&!actor.bomb&&!actor.humanControlled);
    const entry=(order.executePhase!=='breach'&&elected?elected:named)??elected
      ??allies.filter(actor=>!actor.bomb&&!actor.humanControlled).sort((a,b)=>Number(this.duty(b)==='entry')-Number(this.duty(a)==='entry')||distance(a,sitePt)-distance(b,sitePt))[0];
    order.entryId=entry?.id;
    const release=()=>{
      order.executePhase='breach';order.lifecycle='executing';order.phaseAt=this.time;order.until=this.time+10;
      if(this.playbookExecution)noteAttackMilestone(this.playbookExecution,'execute_breach',this.liveElapsed);
      recordTeamChaos(this.timing[this.attackTeam],this.site,this.time);
      recordTeamChaos(this.timing[other(this.attackTeam)],this.site,this.time);
      for(const actor of allies)if(actor.smokeLineupId&&!actor.utilityPreparation)this.clearSmokeLineup(actor);
      // Leave active aim, peeks, recoil recovery and combat movement untouched; wake free teammates at once.
      for(const actor of allies)if(!this.duelCommitted(actor))actor.nextThink=this.time;
      const caller=allies.find(actor=>actor.id===order.callerId)??allies[0];
      if(caller)this.radio(caller,`Execute ${this.site}. ${allies.length} against ${this.knownEnemyCount(caller.team)}; trade the entry and bring the device.`,true);
    };
    const callerActor=allies.find(actor=>actor.id===order.callerId)??allies[0];
    const utilHeavy=callerActor?this.tVal(callerActor,'utilityHeavyCalling'):.5;
    const regroupStrict=callerActor?this.tVal(callerActor,'regroupPreference'):.5;
    if(order.executePhase!=='regroup'&&order.executePhase!=='utility')return;
    if(order.executePhase==='utility'&&this.time<(order.nextUtilityAt??0))return;
    const grouped=allies.filter(actor=>positions.entries.some(point=>distance(actor,{x:point.x,z:point.z-4,level:point.level})<8.5||distance(actor,point)<9.5)
      ||positions.rally.some(point=>distance(actor,point)<8.5)
      ||!!callerActor&&this.toldNear(callerActor,actor,actor,4.5)&&distance(actor,sitePt)<28);
    const carrier=allies.find(actor=>actor.bomb);
    const plantTargets=positions.plantChoices.length?positions.plantChoices:positions.entries;
    const support=entry?allies.filter(actor=>actor!==entry&&!actor.bomb&&distance(actor,entry)<10
      &&actor.equipped===actor.weapon&&actor.weaponReady===0&&actor.reload===0&&actor.ammo>0):[];
    const localUtility=allies.filter(actor=>actor!==entry&&!actor.bomb&&actor.id!==order.midSplitId
      &&!!entry&&distance(actor,entry)<26);
    const evidence=callerActor?assessLiveIntel(callerActor.intel,this.time,this.map.intelArea)[order.site??this.site]:undefined;
    const opportunity=evaluateLiveExecuteOpportunity({
      entryReady:!!entry&&entry.equipped===entry.weapon&&entry.weaponReady===0&&entry.reload===0&&entry.ammo>0,
      entryNear:!!entry&&positions.entries.some(point=>distance(entry,point)<10),
      supportCount:support.length,grouped:grouped.length,allies:allies.length,
      carrierSeconds:carrier?Math.min(...plantTargets.map(point=>this.map.pathLength(carrier,point)))/LIVE_RUN_SPEED:0,remaining:this.remaining,
      knownDefenders:evidence?.identified??0,pressure:evidence?.strength??0,
      advantage:allies.length-this.knownEnemyCount(this.attackTeam),
      quiet:!!entry&&this.time-entry.lastShot>4&&this.time-entry.damageAt>4&&(evidence?.strength??0)<.3,
      utilityCount:localUtility.reduce((sum,actor)=>sum+actor.smoke+actor.flash+actor.incendiary+actor.he,0),
      smokeCount:localUtility.reduce((sum,actor)=>sum+actor.smoke,0),
      coverCount:callerActor?.knownSmokes.filter(smoke=>smoke.expires>this.time+2
        &&positions.holds.some(point=>distance(point,smoke)<smoke.radius+2)).length??0,
      utilityAge:order.executePhase==='utility'?age:0,
      aggression:callerActor?this.tVal(callerActor,'rushCalling'):.5,utilityPreference:utilHeavy,
      prior:order.executeStyle??(this.roundVariant<this.attackPlay.rushBelow?'fast':undefined),
      carrierReady:!carrier||distance(carrier,sitePt)<29,
    });
    order.executeStyle=opportunity.style;order.executeReason=opportunity.reason;
    const entryPreparation=allies.some(actor=>actor.utilityPreparation&&entry
      &&(distance(actor,entry)<16||actor.utilityPreparation.flashSupport?.actorId===entry.id));
    const clearToCommit=!entryPreparation&&this.time>=(order.breachAt??0)
      &&(!entry||entry.equipped===entry.weapon&&entry.weaponReady===0);
    const waitingForFlash=order.flashPhaseAt!==undefined&&!order.flashSent&&this.time<order.flashPhaseAt+2.5;
    if(opportunity.releaseNow&&clearToCommit&&!waitingForFlash){release();return;}
    if(order.executePhase==='regroup'){
      order.lifecycle='preparing';
      const entryFight=allies.some(actor=>this.duelCommitted(actor)&&(distance(actor,sitePt)<17||positions.entries.some(point=>distance(actor,point)<6)));
      if(entryFight||this.remaining<22&&clearToCommit&&(!carrier||distance(carrier,sitePt)<29)){release();return;}
      if(this.remaining<20)return;
      const teamwork=allies.reduce((sum,actor)=>sum+this.skill(actor,'coordination',actor.skills.teamwork),0)/Math.max(1,allies.length);
      const carrierReady=!carrier||distance(carrier,sitePt)<29;
      if(grouped.length<Math.min(3,allies.length)||!carrierReady){
        if(age<4.0+regroupStrict*1.6+(1-teamwork)*1.8)return;
        // A split team should keep taking reachable space, not announce a breach
        // because a timer expired while the carrier is still crossing the map.
        order.mode='recheck';order.lifecycle='evaluating';order.until=this.time+2;order.reason='Regroup incomplete; keep taking space and bring the device';
        return;
      }
      // Commit the tempo once, when the entry group is assembled. A called rush takes
      // its available entry flash without sending a support player back to a lineup.
      order.quickEntry=opportunity.style==='fast'&&!!entry&&grouped.includes(entry)
        &&grouped.some(actor=>actor!==entry&&distance(actor,entry)<10);
      if(order.quickEntry&&callerActor)this.radio(callerActor,`Fast entry on ${this.site}. Flash if ready, go together.`,true);
      if(!order.quickEntry){
        const targetSite=order.site??this.site;
        const corridors=discoverSiteCorridors(this.map,targetSite);
        const mainCenter=entry??grouped[0]??sitePt;
        const mainBearing=Math.atan2(mainCenter.x-sitePt.x,mainCenter.z-sitePt.z);
        const outside=allies.filter(a=>!a.bomb&&!a.humanControlled&&a!==entry&&!grouped.includes(a)&&!a.smokeLineupId
          &&!this.duelCommitted(a)&&this.duty(a)!=='trade');
        // Discover a genuinely distinct pinch/flank vector (left flank, right flank, Mid/Arcade, CT wrap, or elevated/sewer)
        // directly from the map's nav graph rather than only checking a single Mid split point.
        const pinchCandidates=corridors
          .filter(c=>Math.abs(Math.atan2(Math.sin(c.bearing-mainBearing),Math.cos(c.bearing-mainBearing)))>.78)
          .map(c=>({corridor:c,novelty:this.recentCorridors[this.attackTeam].includes(c.key)?-.45:.35}));
        let bestPinch:{actor:Actor;point:FpsPoint;travel:number;key:string;sector:number;score:number}|undefined;
        for(const actor of outside){
          for(const {corridor,novelty} of pinchCandidates){
            const travel=this.map.pathLength(actor,corridor.point);
            if(!Number.isFinite(travel)||travel>28)continue;
            const score=novelty-travel*.05+(corridor.purpose==='flank'?.25:.12);
            if(!bestPinch||score>bestPinch.score){
              bestPinch={actor,point:corridor.point,travel,key:corridor.key,sector:corridor.sector,score};
            }
          }
        }
        if(bestPinch){
          order.midSplitId=bestPinch.actor.id;
          const mainSector=((Math.floor(((mainBearing+Math.PI)/(Math.PI*2))*8)%8)+8)%8;
          order.lanes={...Object.fromEntries(grouped.map(a=>[a.id,mainSector])),[bestPinch.actor.id]:bestPinch.sector};
          this.recordCorridorChoice(this.attackTeam,bestPinch.key);
          // Synchronize main breach slightly so the flank/split pincher converges in the same wave (bounded <=2.8s).
          const pinchEta=bestPinch.travel/LIVE_RUN_SPEED;
          if(pinchEta>1.2&&pinchEta<=5.2)order.breachAt=Math.max(order.breachAt??0,this.time+Math.min(2.8,pinchEta*.62));
          if(this.playbookExecution)noteAttackMilestone(this.playbookExecution,'mid_split_joined',this.liveElapsed);
          if(callerActor)this.radio(callerActor,`${bestPinch.actor.name}, pinch ${this.site} via ${this.map.callout(bestPinch.point)} as main group hits!`,true);
        }
      }
      if(this.playbookExecution)noteAttackMilestone(this.playbookExecution,'execute_utility',this.liveElapsed);
      order.executePhase='utility';order.lifecycle='ready';order.phaseAt=this.time;return;
    }
    if(order.executePhase!=='utility')return;
    // A smoke stage that ran out of time still gets its entry flash (bounded) before the swing.
    const smokeTimedOut=age>(9.5+utilHeavy*5);
    const utilityEntryFight=!!entry&&this.duelCommitted(entry)&&(distance(entry,sitePt)<17||positions.entries.some(point=>distance(entry,point)<6));
    if(utilityEntryFight||clearToCommit&&(this.remaining<20||smokeTimedOut&&(order.flashSent||this.time-(order.flashPhaseAt??this.time)>2.5))){release();return;}
    if(entryPreparation)return;
    if(this.time<(order.nextUtilityAt??0))return;
    order.nextUtilityAt=this.time+.2;
    const specialist=this.utilitySpecialist(allies);
    const utilityPlayers=allies.filter(actor=>actor!==entry&&actor.id!==order.midSplitId&&!actor.bomb&&!actor.humanControlled);
    const candidates=utilityPlayers.filter(actor=>!actor.channel&&!actor.reload
      &&actor.weaponReady===0&&this.time>=actor.utilityAt&&!this.inImmediateFight(actor))
      .sort((a,b)=>Number(b===specialist)-Number(a===specialist)||Number(this.duty(b)==='support')-Number(this.duty(a)==='support')||Number(b.role==='caller')-Number(a.role==='caller')||a.slot-b.slot);
    const authored=opportunity.skipSmokes?[]:this.executeSmokes(this.site,allies.find(actor=>actor.id===order.callerId)??allies[0]);
    const reference=specialist??entry??allies[0],caller=allies.find(actor=>actor.id===order.callerId)??reference;
    const lineups=order.smokeLineupOrder?order.smokeLineupOrder.flatMap(id=>authored.filter(l=>l.id===id))
      :reference?rankLiveSmokeLineups(authored,{from:reference,beliefs:liveIntelBeliefs(caller.intel,this.time),travelTo:point=>{
        const routes=candidates.filter(actor=>actor.smoke>0).map(actor=>{
          const travel=this.map.pathLength(actor,point);return travel<(actor===specialist?26:20)?travel:Infinity;
        });
        return routes.length?Math.min(...routes):Infinity;
      }}):authored;
    order.smokeLineupOrder??=lineups.map(l=>l.id);
    const sent=order.smokesSent??0,done=order.smokeLineupDone??=lineups.slice(0,sent).map(l=>l.id);
    const smokeLimit=sent===0?lineups.length:(this.roundVariant<this.attackPlay.rushSmokeBelow?1:lineups.length);
    if(done.length<smokeLimit&&!smokeTimedOut){
      const lineup=lineups.find(l=>!done.includes(l.id))!;
      if(this.smokeLineupCovered(this.attackTeam,lineup)){
        done.push(lineup.id);
        if(this.completedSmokeLineups.has(`${this.attackTeam}:${lineup.id}`)){
          order.smokesSent=sent+1;
          const item=order.utilityPlan?.find(u=>!u.completed&&(u.lineupId===lineup.id||u.kind==='smoke'&&distance(u.target,lineup.target)<4));
          if(item)item.completed=true;
        }
        return;
      }
      const assigned=allies.find(actor=>actor.smokeLineupId===lineup.id);
      if(assigned){
        if(this.workSmokeLineup(assigned,lineup))return;
        done.push(lineup.id);return;
      }
      // Prefer the designated utility player for all execute smokes so the other four teammates hold space and execute together.
      const carriers=allies.filter(actor=>actor!==entry&&actor.id!==order.midSplitId&&!actor.bomb&&actor.smoke>0);
      const inRange=carriers.filter(actor=>distance(actor,lineup.position)<(actor===specialist?26:20))
        .map(actor=>({actor,travel:this.map.pathLength(actor,lineup.position)}))
        .filter(a=>a.travel<(a.actor===specialist?26:20));
      const throwers=inRange.filter(({actor})=>candidates.includes(actor)&&!actor.smokeLineupId&&this.time>=(actor.smokeLineupRetryAt??0))
        .sort((a,b)=>Number(b.actor===specialist)-Number(a.actor===specialist)||a.travel-b.travel||Number(this.duty(b.actor)==='support')-Number(this.duty(a.actor)==='support')||a.actor.slot-b.actor.slot);
      const thrower=throwers[0]?.actor;
      if(thrower&&this.assignSmokeLineup(thrower,lineup)){thrower.nextThink=this.time;return;}
      const droppedForSpecialist=!!specialist&&specialist.hp>0&&!specialist.bomb
        &&this.droppedUtility.some(w=>w.team===this.attackTeam&&w.kind==='smoke'&&(!w.reservedFor||w.reservedFor===specialist.id)&&(distance(w,specialist)<16||distance(w,lineup.position)<4));
      if(!droppedForSpecialist&&!carriers.length){
        if(callerActor&&(this.tVal(callerActor,'failedExecuteRecovery')>.52||this.tVal(callerActor,'midroundAdaptation')>.58)&&this.remaining>28&&(order.smokesSent??0)===0){
          order.mode='recheck';order.lifecycle='evaluating';order.until=this.time+2;order.reason='Smoke thrower unavailable; adjust execute';
          this.radio(callerActor,'Smoke thrower down — adjusting execute!',true);
          return;
        }
      }
      if((!droppedForSpecialist&&!inRange.length)||age>8)done.push(lineup.id);
      return;
    }
    if(!opportunity.skipBurn&&!order.mollySent){
      const smoked=(pt:FpsPoint)=>this.smokes.some(s=>s.expires>this.time+2&&distance(s,pt)<s.radius+1)
        ||this.grenades.some(g=>g.team===this.attackTeam&&g.kind==='smoke'&&distance(this.grenadeCalledSpot(g),pt)<4);
      const generated=this.generatedSitePoints(order.site??this.site);
      // One mixed package of molotovs and HEs (P9): each grenade is thrown only while it adds value to what the
      // package, live fires and grenades already in the air cover (`fpsUtilityPackage.ts`). No count or kind gate.
      const plannedBurns=(order.utilityPlan??[]).filter(item=>!item.completed&&(item.kind==='incendiary'||item.kind==='he'));
      // A defender who would hold a smoked spot must move: the occupancy prior ranks the holds smoke leaves open.
      const openHolds=generated.holds.filter(h=>!smoked(h));
      const targets:PackageTarget[]=[...plannedBurns.map(item=>item.target),...generated.holds]
        .filter((h,i,all)=>all.findIndex(point=>distance(point,h)<1)===i)
        .map(point=>({point,noFire:smoked(point),occupancy:packageRankOccupancy(openHolds.findIndex(h=>distance(h,point)<1)),
          plannedKinds:plannedBurns.filter(item=>distance(item.target,point)<1).map(item=>item.kind as PackageKind)}));
      const existing:PackageItem[]=[...this.fires.filter(f=>f.expires>this.time+1).map(f=>({kind:'incendiary' as const,point:f})),
        ...this.grenades.filter(g=>g.team===this.attackTeam&&(g.kind==='incendiary'||g.kind==='he')).map(g=>({kind:g.kind as PackageKind,point:this.grenadeCalledSpot(g)})),
        // Reactive (P9 step 5): teammates already preparing a molotov or HE count as covering their target, as in
        // the information and post-plant utility choices (`reserved`).
        ...allies.filter(a=>a.hp>0&&(a.utilityPreparation?.kind==='incendiary'||a.utilityPreparation?.kind==='he'))
          .map(a=>({kind:a.utilityPreparation!.kind as PackageKind,point:a.utilityPreparation!.target}))];
      const cues=callerActor?liveIntelBeliefs(callerActor.intel,this.time).filter(b=>b.source!=='utility')
        .map(b=>({point:b as FpsPoint,certainty:b.certainty,age:b.age,radius:b.radius})):[];
      const packageCtx:PackageContext={targets,pockets:callerActor?this.tacticalBeliefFor(callerActor).pockets:[],cues,ownEntries:generated.entries,
        existing,age,clockShare:clamp(this.remaining/115,0,1),fireRadius:LIVE_UTILITY_RULES.fireRadius,
        // Timing (P9 step 4, as §49): the entry's forecast arrival at the target, after the swing's wait (the release
        // delay and the flash phase still to come), against each grenade's effect window: a fire should still burn and
        // an HE have just gone off when the entry gets there.
        timing:entry?(()=>{
          const swingWait=Math.max(0,(order.phaseAt??this.time)+.55-this.time)+(order.flashSent?0:1.2);
          const etas=new Map<FpsPoint,number>();
          return (kind:PackageKind,point:FpsPoint)=>{
            let eta=etas.get(point);
            if(eta===undefined){eta=this.forecastTeammate(callerActor??entry,entry,point).eta+swingWait;etas.set(point,eta);}
            return kind==='incendiary'?liveArrivalFit(eta,liveDrawTime(kind)+1.5,5,1.5):liveArrivalFit(eta,liveDrawTime(kind)+1.5,2.5,1.2);
          };
        })():undefined};
      const packageThrowers=candidates.filter(a=>!a.utilityPreparation&&a.tradeFor!==entry?.id)
        .map(a=>({id:a.id,point:a as FpsPoint,incendiary:a.incendiary,he:a.he}));
      const thrownPackage:PackageItem[]=[],triedPackage:PackageItem[]=[],usedPackage=new Set<string>();
      let burnThrown=false;
      for(;;){
        const next=nextPackageItem(packageCtx,packageThrowers,thrownPackage,triedPackage,usedPackage);
        if(!next)break;
        triedPackage.push(next);
        const thrower=candidates.find(a=>a.id===next.throwerId);
        if(!thrower||!this.throwUtility(thrower,next.kind,next.point))continue;
        burnThrown=true;thrownPackage.push(next);usedPackage.add(thrower.id);
        const planItem=order.utilityPlan?.find(u=>!u.completed&&u.kind===next.kind);
        if(planItem)this.commitUtilityPlan(thrower,planItem);
      }
      if(entry){
        const blockingSmoke=entry.knownSmokes.find(s=>s.expires>this.time+3&&generated.entries.some(e=>distance(s,e)<s.radius+2)&&distance(entry,s)<16);
        if(blockingSmoke){
          for(const thrower of candidates.filter(a=>a.he>0&&!a.utilityPreparation&&distance(a,blockingSmoke)<20)){
            if(this.throwUtility(thrower,'he',{x:blockingSmoke.x,z:blockingSmoke.z,level:blockingSmoke.level})){burnThrown=true;break;}
          }
        }
      }
      order.mollySent=true;
      if(burnThrown)return;
    }
    if(!order.flashSent){
      // Flash the holds the entry will face (believed, previously seen or common; not smoked), popping in
      // their view of the entry, within a short window.
      order.flashPhaseAt??=this.time;
      const entryPoint=entry?[...positions.entries].sort((a,b)=>distance(entry,a)-distance(entry,b))[0]??entry:positions.entries[0]??positions.flash;
      const siteKey=order.site??this.site;
      const sitePos=this.map.definition.sites[siteKey];
      const hasSiteEvidence=allies.some(a=>liveIntelBeliefs(a.intel,this.time).some(b=>b.certainty>=.35&&b.age<8&&distance(b,sitePos)<22))
        ||allies.some(a=>a.patterns.some(h=>distance(h,sitePos)<20&&h.rounds.some(r=>r<this.round&&r>=this.round-5)));
      const rawThreats=this.siteFlashThreats(callerActor??allies[0],siteKey,entryPoint).slice(0,3);
      const threats=(rawThreats.length?rawThreats:(hasSiteEvidence?[positions.flash]:[]))
        .filter(threat=>hasSiteEvidence||this.map.sightline(threat,entryPoint));
      const deadline=order.flashPhaseAt+2.5;
      const throwers=candidates.filter(actor=>actor.flash>0&&!actor.utilityPreparation);
      // A carrier busy now (drawing, preparing the molotov) still counts if ready before the window closes: the
      // execute waits for them rather than dropping the flash.
      const potential=utilityPlayers.filter(actor=>actor.flash>0&&actor.utilityAt<deadline&&this.time+Math.max(actor.reload,actor.weaponReady)<deadline);
      // How many flashes is a marginal value, not a count (P9): each must add more than its redundancy with
      // flashes already up or being prepared, the package's molotovs and HEs, throw risk, keeping it, and the
      // swing's wait in a fast execute (`nextPackageFlash`).
      const flashCtx:PackageFlashContext={threats,siteEvidence:hasSiteEvidence?1:0,
        cues:callerActor?liveIntelBeliefs(callerActor.intel,this.time).filter(b=>b.source!=='utility')
          .map(b=>({point:b as FpsPoint,certainty:b.certainty,age:b.age,radius:b.radius})):[],
        flashes:[...this.grenades.filter(g=>g.team===this.attackTeam&&g.kind==='flash'&&g.detonateAt>this.time-.5).map(g=>this.grenadeCalledSpot(g)),
          ...allies.filter(a=>a.hp>0&&a.utilityPreparation?.kind==='flash').map(a=>a.utilityPreparation!.target)],
        others:[...this.fires.filter(f=>f.expires>this.time+1).map(f=>({kind:'incendiary' as const,point:f as FpsPoint})),
          ...this.grenades.filter(g=>g.team===this.attackTeam&&(g.kind==='incendiary'||g.kind==='he')).map(g=>({kind:g.kind as PackageKind,point:this.grenadeCalledSpot(g)}))],
        clockShare:clamp(this.remaining/115,0,1),sent:order.flashesSent??0,delayCost:opportunity.flashDelayCost};
      // A thrower who cannot throw now (a teammate in the pop, mid-draw) is skipped this pass, not the flash.
      let pool=potential;
      for(let first=true;;first=false){
        const next=this.time<deadline?nextPackageFlash(flashCtx,pool.map(a=>({id:a.id,point:a as FpsPoint,flash:a.flash}))):undefined;
        if(!next){if(first)order.flashSent=true;return;}
        const thrower=pool.find(a=>a.id===next.throwerId)!;
        if(!throwers.includes(thrower))return;
        const support=entry?{actorId:entry.id,threat:next.point}:undefined;
        if(this.throwUtility(thrower,'flash',next.point,undefined,undefined,entryPoint,support)){
          order.flashesSent=(order.flashesSent??0)+1;
          const item=order.utilityPlan?.find(u=>!u.completed&&u.kind==='flash');
          if(item)this.commitUtilityPlan(thrower,item);
          return;
        }
        pool=pool.filter(a=>a!==thrower);
      }
    }
    if(this.time>=Math.max((order.phaseAt??this.time)+.55,order.breachAt??0)
      &&(!entry||entry.equipped===entry.weapon&&entry.weaponReady===0))release();
  }
  /**
   * Synchronized IGL-led CT retake staging (`regroup -> utility -> breach`), driven strictly by
   * perceived bomb clock slack, teammate staging arrival, retake utility, and IGL traits.
   */
  private updateRetake():void {
    if(this.phase!=='live'||this.bomb.status!=='planted')return;
    const defTeam=other(this.attackTeam);
    const order=this.informationOrders[defTeam];
    if(!order.opportunityId?.startsWith('retake:')||!order.retakePhase)return;
    const allies=this.actors.filter(a=>a.team===defTeam&&a.hp>0);
    if(!allies.length)return;
    const site=this.bomb.site??order.site??this.site;
    const caller=this.activeCaller(allies);
    const defuse=this.designatedDefuser(allies);
    const perceivedClock=caller?this.perceivedBombRemaining(caller).remaining:this.perceivedBombRemaining(allies[0]).remaining;
    const slack=perceivedClock-(defuse?.seconds??10);
    const enemies=this.knownEnemyCount(defTeam);
    const age=this.time-(order.phaseAt??this.time);
    const release=(announce:string)=>{
      if(order.retakePhase==='breach')return;
      order.retakePhase='breach';
      order.lifecycle='executing';
      order.phaseAt=this.time;
      order.until=Math.max(order.until,this.time+14);
      if(caller)this.radio(caller,announce,true);
      for(const a of allies)if(!this.duelCommitted(a))a.nextThink=Math.min(a.nextThink,this.time);
    };
    const activeFightOnSite=allies.some(a=>distance(a,this.bomb)<15&&this.duelCommitted(a));
    if(enemies===0||allies.length<=1||slack<=7.5||allies.some(a=>a.channel>0)||activeFightOnSite){
      release(`IGL: Hit ${site} now — contest the bomb!`);
      return;
    }
    if(order.retakePhase==='regroup'){
      // Staged means at (or past) the member's own structure point, not inside fixed radii (Wave 3, P8.2 step 4).
      const stageOf=(a:Actor)=>this.retakeStagePoint(a,order);
      const atStage=(a:Actor,margin:number)=>{const pt=stageOf(a);return !!pt&&this.map.pathLength(a,this.bomb)<=this.map.pathLength(pt,this.bomb)+margin;};
      const staged=allies.filter(a=>atStage(a,2));
      const everyoneClose=allies.every(a=>atStage(a,2+2*LIVE_RUN_SPEED));
      const regroupPatience=2.2+(caller?this.tVal(caller,'regroupPreference')*2.2:1.0);
      const readyToPop=(staged.length>=allies.length)||(staged.length>=Math.min(2,allies.length)&&everyoneClose)||age>=regroupPatience||slack<=9.5;
      if(!readyToPop)return;
      const hasUtil=staged.some(a=>a.flash>0||a.smoke>0||a.incendiary>0||a.he>0);
      if(hasUtil&&slack>8.5){
        order.retakePhase='utility';
        order.lifecycle='ready';
        order.phaseAt=this.time;
        order.retakeHitAt=this.time+1.65;
        if(caller)this.radio(caller,`IGL: Pop retake utility — hit ${site} together!`,true);
        for(const a of staged)if(!this.duelCommitted(a))a.nextThink=Math.min(a.nextThink,this.time);
      }else{
        release(`IGL: Go now — retake ${site} together!`);
      }
      return;
    }
    if(order.retakePhase==='utility'){
      const prepping=allies.some(a=>!!a.utilityPreparation);
      const anyUtilLeft=allies.some(a=>a.flash>0||a.smoke>0||a.incendiary>0||a.he>0);
      if(!prepping&&(this.time>=(order.retakeHitAt??0)||age>=2.2||(!anyUtilLeft&&age>=.45))){
        release(`IGL: Swing ${site} together now — cover the defuser!`);
      }
    }
  }
  /** The caller's retake structure (Wave 3, P8.2 step 3; owner, 2026-12-10: one team decision everyone follows).
   *  Candidates are the site's generated corridors, one or two at a time. Members go to the corridor with their
   *  smallest ETA (deterministic, no draws). Value: the danger of the approaches given the caller's belief (P4),
   *  less the arrival spread (synchronisation, capped), the critical path's lateness against the caller's perceived
   *  fuse, and each member who would arrive after the stick must start. A second corridor adds only what it lowers in danger and the crossfire of two lines; there
   *  is no per-vector bonus. */
  private planRetakeStructure(caller:Actor,allies:readonly Actor[],site:'A'|'B',defuseSeconds:number,defuserId?:string):NonNullable<LiveInformationOrder['retakePlan']>|undefined {
    const corridors=discoverSiteCorridors(this.map,site).map(c=>c.point).filter(pt=>!this.activeFireAt(pt,.5)).slice(0,6);
    if(!corridors.length||!allies.length)return undefined;
    const clock=this.perceivedBombRemaining(caller).remaining;
    const pockets=this.tacticalBeliefFor(caller).pockets;
    const toSite=corridors.map(pt=>this.map.pathLength(pt,this.bomb));
    const eta=allies.map(a=>corridors.map((pt,i)=>(this.map.pathLength(a,pt)+toSite[i])/LIVE_RUN_SPEED));
    const danger=corridors.map(pt=>livePositionDangerWeighted(this.map,pt,liveThreatWeights(pockets,pt)).danger);
    const bestFor=(members:number[])=>{
      const score=(set:number[]):{value:number;assign:number[]}|undefined=>{
        const assign=members.map(m=>set.reduce((best,c)=>eta[m][c]<eta[m][best]?c:best,set[0]));
        if(set.some(c=>!assign.includes(c)))return undefined;
        const arrivals=members.map((m,k)=>eta[m][assign[k]]);
        if(arrivals.some(t=>!Number.isFinite(t)))return undefined;
        // Lateness is on the critical path (the defuse needs a stick and one trader there); a later member still
        // helps, so only the synchronisation cost (capped) sees the slowest one.
        const sorted=[...arrivals].sort((a,b)=>a-b),critical=sorted[Math.min(1,sorted.length-1)];
        const spread=Math.min(5,sorted[sorted.length-1]-sorted[0]);
        const exposure=set.reduce((sum,c)=>sum+danger[c]*assign.filter(x=>x===c).length,0)/members.length;
        const angle=set.length===2?Math.abs(Math.sin((heading(this.bomb,corridors[set[0]])-heading(this.bomb,corridors[set[1]]))/2)):0;
        const crossfire=set.length===2?.35*angle*Math.min(1,pockets.length/2):0;
        const late=Math.max(0,critical+defuseSeconds+1-clock);
        // A member arriving after the stick must start protects nothing and risks the gun and the blast.
        const useless=arrivals.reduce((sum,t)=>sum+.5*clamp((t-(clock-defuseSeconds))/3,0,1),0);
        return {value:-exposure*1.2-spread*.18-late*1.5-useless+crossfire,assign};
      };
      let best:{set:number[];value:number;assign:number[]}|undefined;
      const consider=(set:number[])=>{const s=score(set);if(s&&(!best||s.value>best.value+1e-9))best={set,...s};};
      for(let i=0;i<corridors.length;i++)consider([i]);
      if(members.length>=2)for(let i=0;i<corridors.length;i++)for(let j=i+1;j<corridors.length;j++)consider([i,j]);
      return best as {set:number[];value:number;assign:number[]}|undefined;
    };
    const everyone=allies.map((_,m)=>m);
    let chosen=bestFor(everyone),saving:number[]=[];
    // A split (some save, the rest retake) is a rare, low-prior option: it pays only when leaving a member out
    // removes enough lateness or danger, weighed by the caller's save calling and the gun the member keeps.
    if(allies.length>=3){
      const prior=2.2-1.2*this.tVal(caller,'saveCalling');
      for(const out of everyone){
        if(allies[out].id===defuserId)continue;
        const rest=bestFor(everyone.filter(m=>m!==out));
        if(!rest)continue;
        const keep=.5*LIVE_WEAPON_TIERS[allies[out].weapon]/5;
        const value=rest.value+keep-prior-.35*(allies.length-1>0?1/(allies.length-1):1);
        if(!chosen||value>chosen.value+1e-9){chosen={...rest,value};saving=[out];}
      }
    }
    if(!chosen)return undefined;
    const final=chosen,members=everyone.filter(m=>!saving.includes(m));
    return {kind:final.set.length===2?'two-way':'concentrated',points:final.set.map(i=>({...corridors[i]})),
      assign:Object.fromEntries(members.map((m,k)=>[allies[m].id,final.set.indexOf(final.assign[k])])),value:final.value,at:this.time,
      ...(saving.length?{saving:saving.map(m=>allies[m].id)}:{})};
  }
  /** A member's staging point in the team's retake structure; late joiners take the structure point nearest them. */
  private retakeStagePoint(p:Actor,order:LiveInformationOrder):FpsPoint|undefined {
    const plan=order.retakePlan;
    if(!plan?.points.length)return undefined;
    const index=plan.assign[p.id];
    if(index!==undefined)return plan.points[index];
    return plan.points.reduce((best,pt)=>this.map.pathLength(p,pt)<this.map.pathLength(p,best)?pt:best,plan.points[0]);
  }
  private executeGoal(p:Actor,allies:Actor[],sharedRouteTo?:ReturnType<typeof createLiveRoutePlanner>):FpsPoint|undefined {
    const order=this.informationOrders[p.team];
    if(!p.attacking||order.mode!=='execute'||!liveOrderActive(order,this.time)||this.bomb.status!=='carried'
      ||this.duelCommitted(p)||p.channel>0||allies.some(a=>a.bomb&&(a.channel>0||a.equipped==='bomb'))||p.retreatUntil>this.time||this.remaining<15)return;
    if(p.bomb)return;
    const siteKey=order.site??this.site,site=this.map.definition.sites[siteKey],breaching=order.executePhase==='breach';
    if(breaching&&order.executeStyle==='staged'&&p.id!==order.entryId&&p.id!==order.midSplitId
      &&this.duty(p)!=='trade'&&this.remaining>22&&this.time-(order.phaseAt??this.time)<2){
      const lead=allies.find(a=>a.id===order.entryId);
      const entry=this.tactics[siteKey].entries.find(point=>distance(p,point)<6);
      if(lead&&distance(lead,site)>9&&entry){
        p.intent='Cover the first clearing pair before joining the staged entry';
        return this.microShiftGoal(p,entry,site,1.5);
      }
    }
    if(p.id===order.midSplitId){
      const corridors=discoverSiteCorridors(this.map,siteKey).filter(c=>c.purpose!=='entry'&&!this.activeFireAt(c.point,.5));
      const mainEntry=this.tactics[siteKey].entries[0]??site;
      const altSplit=corridors
        .filter(c=>distance(c.point,mainEntry)>=8)
        .sort((a,b)=>(this.map.pathLength(p,a.point)+a.siteDistance)-(this.map.pathLength(p,b.point)+b.siteDistance))[0]?.point
        ??this.tactics.mid.splits[siteKey];
      if(this.remaining>20&&distance(p,altSplit)>2.2&&distance(p,site)>distance(altSplit,site)
        &&!p.smokeLineupId&&!this.activeFireAt(altSplit,.5)){
        p.intent=`Join the ${siteKey} execute through ${this.map.callout(altSplit)}`;
        return altSplit;
      }
      order.midSplitId=undefined;
    }
    const candidates=liveAssaultApproaches(siteKey,p,this.map);
    if(!breaching&&order.executePhase==='utility'&&(this.duty(p)==='lurker'||this.tVal(p,'flankWatch')>.68)&&this.roundVariant<this.attackPlay.lurkerHoldBelow+(this.tVal(p,'flankWatch')-.5)*.2){
      const flank=candidates.find(c=>c.purpose==='flank');
      if(flank){p.intent=`Hold ${flank.key} split angle while utility lines up`;return flank.point;}
    }
    const options=breaching
      ?(distance(p,site)<14?candidates.filter(c=>c.purpose!=='flank'||distance(p,c.point)<16):candidates)
      :candidates.filter(c=>c.purpose==='entry'||c.purpose==='flank'||c.purpose==='control').map(c=>({
        ...c,point:c.purpose==='entry'?this.map.safePoint({x:c.point.x,z:c.point.z-1.6,level:c.point.level}):c.point}));
    const selected=this.selectTacticalApproach(p,options,allies,breaching?'breach':'regroup',site,this.remaining,sharedRouteTo);
    if(!selected)return;
    const callerActor=allies.find(actor=>actor.id===order.callerId);
    const iglDelegation=callerActor?this.tVal(callerActor,'delegation'):.5;
    const iglAuthority=callerActor?this.tVal(callerActor,'authorityAssertion'):.5;
    const iglFreedom=callerActor?clamp((this.tVal(callerActor,'playerAutonomy')*.65+iglDelegation*.35-(iglAuthority-.5)*.25)*100,10,95):50;
    const dangerSighted=p.contact&&this.time-p.contactAt<2.2&&distance(p,p.contact)<22;
    // A player answers a call once (follow / delay / go independent); re-rolling it every think made
    // players flip between the execute route and an independent flank.
    const answered=p.callResponse&&p.callResponseOrder===order.issuedAt&&!dangerSighted?p.callResponse:undefined;
    const response=answered??evaluateCallResponse({
      playDiscipline:this.tVal(p,'playDiscipline')*100,
      trustInIgl:clamp((this.identity.teams[p.team].chemistry.leadershipAcceptance*(1-.35*p.mentalState.setback)+(iglAuthority-.5)*.22)*100,15,98),
      tacticalFreedom:iglFreedom,
      independentOpportunity:this.tVal(p,'opportunityExploitation')*100,
      callSuitability:70,
      immediateDanger:dangerSighted?65:15,
    },this.worldRandom).action;
    p.callResponse=response;p.callResponseOrder=order.issuedAt;
    if(response==='pursue_independent'&&!p.bomb&&!breaching){
      const flank=candidates.find(c=>c.purpose==='flank'||c.purpose==='control');
      if(flank){p.intent=`Pursue independent ${flank.key} timing outside main execute`;return flank.point;}
    }
    if(response==='delay_or_report'&&!breaching&&p.flash>0){
      p.intent='Hold behind cover and prep utility for dangerous route before breaching';
    }
    if(breaching&&p.id===order.entryId&&!p.target&&this.remaining>25&&!this.diagnostics.staticRoles){
      const trader=allies.filter(a=>a!==p&&!a.bomb&&['trade','support'].includes(this.duty(a))).sort((a,b)=>distance(a,p)-distance(b,p))[0];
      const patience=(this.tVal(p,'synchronizedPeek')*.6+this.tVal(p,'playDiscipline')*.4)*(1.6-this.tVal(p,'sacrificialEntry'));
      if(trader&&distance(trader,p)>9&&this.time-(order.phaseAt??this.time)<.5+patience*1.5){
        p.intent=`Wait for ${trader.name} to close the trade distance`;
        return this.microShiftGoal(p,selected.point,site,1.6);
      }
    }
    const leader=allies.find(actor=>actor.id===order.entryId),preferences=fpsBehaviorPreferences(this.identity.players[p.id].personality);
    const isPairedTrader=!!leader&&leader!==p&&p.tradeFor===leader.id&&!p.smokeLineupId&&!p.utilityPreparation;
    if(leader&&leader!==p&&distance(p,leader)<(isPairedTrader?26:22)
      &&(isPairedTrader||(breaching&&distance(leader,selected.point)<16
        &&(preferences.coordination>.45||this.tVal(p,'packSpacing')>.52||this.duty(p)==='trade')&&p.decision!=='improvise'&&['trade','support'].includes(this.duty(p))))){
      const d=distance(leader,site)||1;
      const baseSpacing=isPairedTrader?2.6:(this.duty(p)==='support'?3.4:2.4);
      const spacing=clamp(baseSpacing+(1-this.skill(p,'trading',p.skills.teamwork))*1.1+(1-this.tVal(p,'packSpacing'))*.7,2.5,5.5);
      const side=p.slot%2?-.75:.75;
      let tradeGoal=this.map.safePoint({x:leader.x+(leader.x-site.x)/d*spacing+(leader.z-site.z)/d*side,
        z:leader.z+(leader.z-site.z)/d*spacing-(leader.x-site.x)/d*side,level:leader.level});
      if(!this.diagnostics.staticRoles){
        const look=leader.aimFocus&&leader.aimFocus.until>this.time?leader.aimFocus.point:{x:leader.x+Math.sin(leader.yaw)*8,z:leader.z+Math.cos(leader.yaw)*8,level:leader.level};
        const px=-(leader.z-site.z)/d,pz=(leader.x-site.x)/d;
        for(const lateral of [side,-side,1.6*Math.sign(side),-1.6*Math.sign(side),0]){
          const q=this.map.safePoint({x:leader.x+(leader.x-site.x)/d*spacing+px*lateral,z:leader.z+(leader.z-site.z)/d*spacing+pz*lateral,level:leader.level});
          if(this.map.walkable(q)&&this.map.sightline(q,look)){tradeGoal=q;break;}
        }
        p.watchPoint={...look};
      }
      p.intent=breaching?'Follow the entry with an open firing lane and trade distance':`Stage tightly with ${leader.name} to trade the entry`;
      return tradeGoal;
    }
    p.intent=breaching?`Choose ${selected.key} to clear site with the team`
      :order.executePhase==='utility'?`Cover utility from ${selected.key}`:`Regroup through ${selected.key}; keep trade support`;
    return selected.point;
  }
  /**
   * A called regroup physically gathers free players at the called site's rally point nearest the carrier,
   * so the next hit starts together. Players already there, the carrier, fighters, lurkers on a held route
   * and players busy with utility keep their own decisions.
   */
  /**
   * A saver picks its own spot from the walkable nav graph instead of an authored list: outside the danger
   * radius, away from enemies it lawfully knows about and from the team's forecast pressure, quick to reach,
   * apart from teammates' spots and, for attackers, deep from both plant sites where late hunts start. A
   * defender saving after the plant also values a sightline onto a forecast enemy pocket (exit frags).
   */
  private chooseSaveSpot(p:Actor,danger:FpsPoint,minDangerDist:number,beliefs:readonly ReturnType<typeof liveIntelBeliefs>[number][],
    allies:readonly Actor[],routeTo:ReturnType<typeof createLiveRoutePlanner>):{point:FpsPoint;watch?:FpsPoint;hiding?:boolean}|undefined {
    const cached=this.saveSpots.get(p.id);
    const known=beliefs.filter(b=>b.certainty>=.3&&b.age<8);
    const threatAt=(pt:FpsPoint)=>known.reduce((sum,b)=>sum+b.certainty*Math.exp(-distance(pt,b)/12),0);
    if(cached&&cached.round===this.round&&this.time<cached.until&&distance(cached.point,danger)>=minDangerDist&&threatAt(cached.point)<.5)return cached;
    const attackSave=p.attacking&&this.bomb.status!=='planted';
    const sites=this.map.definition.sites,belief=this.tacticalBeliefFor(p);
    const pockets=attackSave?[]:belief.pockets.filter(k=>k.confidence>.12).slice(0,4);
    const mateSpots=allies.filter(a=>a!==p).map(a=>this.saveSpots.get(a.id)).filter((s):s is NonNullable<typeof s>=>!!s&&s.round===this.round).map(s=>s.point);
    const livingEnemies=this.knownEnemyCount(p.team);
    // Continuous hide vs exit-frag preference: low HP, outnumbered, or high savePreference seeks deep tucked concealment instead of open lanes.
    const weaponVal=clamp(LIVE_WEAPONS[p.weapon].cost/4750,0,1);
    const exitDrive=livingEnemies>0&&p.hp>=42
      ?(this.tVal(p,'exitFrag')*.65+(allies.length>=livingEnemies?.22:-.18)-this.tVal(p,'savePreference')*.38-weaponVal*.16)
      :0;
    const wantsExitFrag=exitDrive>.38;
    // Exposure against every lawful threat (P4): the danger point the save runs from, the team's belief pockets and
    // fresh enemy reads, each weighted by its own likelihood instead of one origin.
    const threats=[{point:danger,likelihood:1},...belief.pockets,...known.map(b=>({point:b,likelihood:b.certainty}))];
    const dangerAt=(pt:FpsPoint)=>livePositionDangerWeighted(this.map,pt,liveThreatWeights(threats,pt),true);
    const shortlist=this.map.navNodes.filter(n=>{const d=distance(p,n);return d>2&&d<52&&distance(n,danger)>=minDangerDist&&!this.activeFireAt(n,.4);})
      .map(n=>{
        const eta=distance(p,n)/LIVE_RUN_SPEED;
        const depth=attackSave
          ?Math.min(distance(n,sites.A),distance(n,sites.B))
          :Math.min(48,distance(n,danger));
        const crowd=mateSpots.reduce((sum,m)=>sum+Math.exp(-distance(n,m)/4.5),0);
        const enc=liveConcealmentEnclosure(this.map,n);
        const posDanger=dangerAt(n);
        const hideReward=(enc.enclosure*2.9+enc.crouchCover*1.35)*(wantsExitFrag?.45:1.25);
        const exposureCost=(posDanger.danger*4.2+posDanger.exposure*2.4)*(wantsExitFrag?.55:1.3);
        return {n,enc,posDanger,partial:eta*.32+threatAt(n)*6.5+belief.pressureAt(n,eta+2)*3.2-depth*.14+crowd*1.8+exposureCost-hideReward};
      }).sort((a,b)=>a.partial-b.partial).slice(0,14);
    const best=shortlist.map(({n,enc})=>{
      const r=routeTo(n);
      const watch=pockets.find(k=>distance(n,k.point)>6&&distance(n,k.point)<32&&this.map.sightline(n,k.point))?.point;
      // When hiding, actually tuck into a nearby corner/crate shadow rather than standing on the mid-corridor nav node.
      const tucked=!wantsExitFrag?liveHideCornerPoint(this.map,n,danger):undefined;
      const finalPt=tucked??n;
      const sightTerm=wantsExitFrag?(watch?-2.1:0):(watch?1.85:0);
      const tuckBonus=tucked?-1.15-enc.enclosure*.4:0;
      return {point:finalPt,watch:wantsExitFrag?watch:undefined,hiding:!wantsExitFrag,
        score:Number.isFinite(r.seconds)?(r.seconds*.34+r.exposure*(wantsExitFrag?2.5:4.8)+threatAt(finalPt)*6+sightTerm+tuckBonus-liveConcealmentEnclosure(this.map,finalPt).enclosure*(wantsExitFrag?.8:3.1)+dangerAt(finalPt).danger*(wantsExitFrag?1.5:4.4)):Infinity};
    }).filter(c=>Number.isFinite(c.score)).sort((a,b)=>a.score-b.score)[0];
    if(!best)return undefined;
    const chosen={point:{...best.point},...(best.watch?{watch:{...best.watch}}:{}),until:this.time+7.5,round:this.round};
    this.saveSpots.set(p.id,chosen);
    return {...chosen,hiding:best.hiding};
  }
  private regroupGoal(p:Actor,allies:Actor[]):FpsPoint|undefined {
    const order=this.informationOrders[p.team];
    if(!p.attacking||order.mode!=='recheck'||!order.opportunityId?.startsWith('regroup:')||!liveOrderActive(order,this.time)
      ||this.time<(order.readyAt??0)||this.bomb.status!=='carried'||p.flankTiming||p.smokeLineupId||p.utilityPreparation
      ||this.duelCommitted(p)||this.inImmediateFight(p)||p.retreatUntil>this.time)return;
    const site=order.site??this.site,point=order.point;
    if(!point||distance(p,point)<(p.intent.startsWith('Regroup at ')?3.5:6))return;
    p.intent=`Regroup at ${this.map.callout(point)} before the next ${site} hit`;
    return point;
  }
  /**
   * The caller picks where the team gathers from the walkable nav graph around the device (or the team when it
   * is dropped): short for every living teammate to reach, away from enemies the caller lawfully knows about and
   * from forecast pressure, and still oriented toward the next hit.
   */
  private chooseRegroupPoint(caller:Actor,allies:readonly Actor[],site:'A'|'B'):FpsPoint|undefined {
    const carrier=allies.find(a=>a.bomb);
    const cx=allies.reduce((sum,a)=>sum+a.x,0)/Math.max(1,allies.length),cz=allies.reduce((sum,a)=>sum+a.z,0)/Math.max(1,allies.length);
    const reference:FpsPoint=carrier??[...allies].sort((a,b)=>Math.hypot(a.x-cx,a.z-cz)-Math.hypot(b.x-cx,b.z-cz))[0]??caller;
    const known=liveIntelBeliefs(caller.intel,this.time).filter(b=>b.certainty>=.3&&b.age<8);
    const belief=this.tacticalBeliefFor(caller),target=this.map.definition.sites[site];
    const best=this.map.navNodes.filter(n=>distance(n,reference)<16&&!this.activeFireAt(n,.4)).map(n=>{
      const gather=allies.reduce((sum,a)=>sum+distance(a,n),0)/Math.max(1,allies.length)/LIVE_RUN_SPEED;
      const threat=known.reduce((sum,b)=>sum+b.certainty*Math.exp(-distance(n,b)/10),0);
      return {n,score:gather*.35+threat*5+belief.pressureAt(n,gather+1)*3+distance(n,target)*.025};
    }).sort((a,b)=>a.score-b.score)[0];
    return best?{...best.n}:undefined;
  }
  private attackLurkGoal(p:Actor,allies:Actor[],routeTo:ReturnType<typeof createLiveRoutePlanner>):FpsPoint|undefined {
    if(!p.attacking||this.diagnostics.staticRoles||p.bomb||p.channel>0
      ||this.bomb.status!=='carried'||this.duelCommitted(p)
      ||this.inImmediateFight(p)||p.smokeLineupId||p.utilityPreparation||p.retreatUntil>this.time)return;
    const tactical=this.tactics,offSite=this.site==='A'?'B':'A';
    const order=this.informationOrders[p.team];
    const committed=!!p.flankTiming||!!p.tacticalChoice?.key.startsWith('lurk:');
    // One independent route preserves the carrier group and the entry's trade pair.
    if(allies.some(a=>a!==p&&(!!a.flankTiming||a.tacticalChoice?.key.startsWith('lurk:')&&this.time<a.tacticalChoice.until)))return;
    const nearMid=distance(p,tactical.mid.control)<10;
    const positioned=nearMid||tactical.lurkPoints[offSite].some(point=>
      distance(p,point)+5<Math.min(...allies.filter(a=>a!==p).map(a=>distance(a,point))));
    if(!committed&&this.duty(p)!=='lurker'&&!positioned)return;
    const beliefs=liveIntelBeliefs(p.intel,this.time);
    const preferences=fpsBehaviorPreferences(this.identity.players[p.id].personality);
    const teammates=allies.map(a=>({id:a.id,x:a.x,z:a.z,level:a.level,hp:a.hp,ammo:a.ammo,bomb:a.bomb,duty:this.duty(a),tradeFor:a.tradeFor}));
    const actor=teammates.find(a=>a.id===p.id)!;
    const returns=new Map<FpsPoint,number>();
    const returnSeconds=(point:FpsPoint)=>{
      const saved=returns.get(point);if(saved!==undefined)return saved;
      const targets=tactical[this.site].plantChoices.length?tactical[this.site].plantChoices:tactical[this.site].entries;
      const seconds=Math.min(...targets.map(target=>this.map.pathLength(point,target)))/LIVE_RUN_SPEED;
      returns.set(point,seconds);return seconds;
    };
    const assess=(point:FpsPoint)=>evaluateLiveFlankOpportunity({
      actor,allies:teammates,point,travelSeconds:routeTo(point).seconds,
      returnSeconds:returnSeconds(point),
      exposure:routeTo(point).exposure,remaining:this.remaining,
      initiative:preferences.initiative,autonomy:this.tVal(p,'soloInitiative'),
      rotationEvidence:beliefs.filter(b=>b.age<4&&distance(b,point)<20).reduce((sum,b)=>sum+b.certainty,0),
      nearMid,committed,
      groupedRush:!!order.quickEntry||this.roundVariant<this.attackPlay.rushBelow,
      mainGroupEngaged:order.mode==='execute'&&liveOrderActive(order,this.time),
    });
    if(p.flankTiming){
      const timing=p.flankTiming;
      if(!assess(timing.targetPoint).eligible){p.flankTiming=undefined;return;}
      const patienceScale=.72+this.tVal(p,'lurkFlank')*.52+(1-this.tVal(p,'earlyAggression'))*.25;
      const released=shouldReleaseFlankTiming(timing,this.timing[p.team],this.map.intelArea(timing.targetPoint),false,this.remaining,this.time,patienceScale);
      if(!released){
        p.intent='Hold the off-site route for team contact';
        return this.microShiftGoal(p,timing.holdPoint,timing.targetPoint,1.8,5);
      }
      if(!timing.triggered){timing.triggered=true;timing.releaseUntil=this.time+8;}
      const approach=this.selectTacticalApproach(p,liveAssaultApproaches(this.site,p,this.map),allies,'breach',
        this.map.definition.sites[this.site],this.remaining,routeTo);
      if(approach){p.intent='Join the attack from the lurk route';return approach.point;}
      return;
    }
    const candidates:LiveApproach[]=tactical.lurkPoints[offSite].map((point,i)=>({
      key:`lurk:${offSite}:${i}`,point,purpose:'flank',
    }));
    if(nearMid)candidates.push({key:`lurk:mid:${this.site}`,point:tactical.mid.splits[this.site],purpose:'flank'});
    const feasible=candidates.filter(c=>assess(c.point).eligible);
    const selected=this.selectTacticalApproach(p,feasible,allies,'regroup',this.map.definition.sites[offSite],this.remaining,routeTo);
    if(!selected)return;
    p.intent=this.duty(p)==='lurker'?'Take the off-site lurk route and watch rotations':'Take a temporary flank from the current position';
    if(distance(p,selected.point)<3){
      p.flankTiming={holdPoint:{x:p.x,z:p.z,level:p.level},targetPoint:{...selected.point},armedAt:this.time,releaseUntil:0,triggered:false,reason:p.intent};
      return p.flankTiming.holdPoint;
    }
    return selected.point;
  }
  private selectTacticalApproach(p:Actor,candidates:LiveApproach[],allies:Actor[],phase:'regroup'|'breach'|'retake',objective:FpsPoint,remaining:number,sharedRouteTo?:ReturnType<typeof createLiveRoutePlanner>):LiveApproach|undefined {
    const preferences=fpsBehaviorPreferences(this.identity.players[p.id].personality),previous=p.tacticalChoice;
    const heatAt=this.heatSampler(p.team),uncertaintyAt=this.uncertaintySampler(p.team);
    const beliefs=liveIntelBeliefs(p.intel,this.time),routeTo=sharedRouteTo??createLiveRoutePlanner(p,beliefs,0,heatAt,this.map,undefined,p.knownSmokes,this.time);
    const claimedGoals=blackboardClaimedPoints(this.teamBlackboard(p.team),this.time,p.id);
    const entryActor=allies.find(a=>this.duty(a)==='entry'&&a.hp>0);
    const caller=this.activeCaller(allies);
    const order=this.informationOrders[p.team];
    const corridorSplitDrive=clamp(
      this.tVal(p,'splitPreference')*.32+this.tVal(p,'routeVariation')*.24+this.tVal(p,'lurkFlank')*.18
      +(caller?this.tVal(caller,'splitCalling')*.14+this.tVal(caller,'tacticalComplexity')*.12:.13),
      0,1);
    const groupedRush=phase!=='retake'&&(!!order.quickEntry||this.roundVariant<this.attackPlay.rushBelow);
    const floodDrive=this.teamFloodDrive(p,allies,phase);
    const scalingDrive=p.attacking?this.teamScalingDrive(p,allies):0;
    const recentSet=new Set(this.recentCorridors[p.team]);
    let approachEpisode=p.approachEpisode;
    if(fpsEpisodeExpired(approachEpisode,p.evidenceRevision??0,this.time)||approachEpisode?.phase!==phase)
      approachEpisode=p.approachEpisode={seed:fpsEpisodeHash(this.episodeSeed,`${p.id}:${phase}:${this.round}:${Math.round(this.time*30)}`),
        revision:p.evidenceRevision??0,until:this.time+3+preferences.deliberation*3,phase};
    const selected=chooseLiveApproach(candidates,{position:p,role:this.duty(p),remaining,judgment:this.skill(p,'decisionMaking',p.skills.gameSense),
      behavior:preferences,tendencies:p.tendencies,decision:p.decision,allies:allies.filter(a=>a!==p),alliedGoals:[...allies.filter(a=>a!==p).map(a=>this.knownGoal(p,a)).filter((g):g is FpsPoint=>!!g),...claimedGoals],
      // A chosen approach stays chosen until it is reached (or fresh danger re-opens the choice inside the
      // planner); expiring it on a timer re-rolled the weighted choice every think and players circled.
      beliefs,routeTo,episodeSeed:approachEpisode.seed,previous:previous?.phase===phase?previous.key:undefined,
      committed:previous?.phase===phase&&(this.time<previous.until||(!!previous.point&&distance(p,previous.point)>2.5&&candidates.some(c=>c.key===previous.key))),
      visited:new Set(),execute:phase!=='retake',phase,objective,health:p.hp,
      entrySkill:this.skill(p,'peeking',p.skills.mechanics),utilitySkill:this.skill(p,'utilityExecution',p.skills.teamwork),
      firepower:this.skill(p,'precision',p.skills.mechanics),rangeAdvantage:this.rangeAdvantage(p),
      entryAheadDist:entryActor&&entryActor!==p?distance(entryActor,objective):undefined,
      sniperPriority:caller?this.tVal(caller,'sniperPriority'):undefined,
      corridorSplitDrive,groupedRush,recentCorridors:recentSet,floodDrive,scalingDrive,
      heatAt,uncertaintyAt,forecastAt:this.diagnostics.staticRoles?undefined:this.tacticalBeliefFor(p).pressureAt},this.decisionRandom);
    if(selected&&(!previous||previous.phase!==phase||previous.key!==selected.key||this.time>=previous.until)){
      this.replaceTacticalChoice(p,{key:selected.key,phase,until:this.time+1.5+preferences.deliberation*2,point:{...selected.point},revision:p.evidenceRevision??0});
      this.recordCorridorChoice(p.team,selected.key);
    }
    return selected;
  }
  private updateProtocol() {
    const phase:LiveAttackPhase=this.bomb.status==='planted'?'post-plant'
      :this.actors.some(p=>p.attacking&&p.hp>0&&(p.target!==undefined||distance(p,this.map.definition.sites[this.site])<16))?'entry':'default';
    if(phase!==this.protocol.phase){this.protocol.phase=phase;this.protocol.phaseAt=this.time;}
  }
  private inImmediateFight(p:Actor):boolean {
    if(this.time-p.damageAt<1.35)return true;
    const selected=this.actors.find(enemy=>enemy.id===p.target&&enemy.team!==p.team&&enemy.hp>0);
    if(selected&&(this.visible(p,selected,false)||(distance(p,selected)<45&&this.time-p.acquired<1.2)))return true;
    return this.actors.some(enemy=>enemy.team!==p.team&&enemy.hp>0&&distance(p,enemy)<65&&this.visible(p,enemy));
  }
  /** True when the actor is visibly exposed to an enemy or still flinching (<0.45s since taking damage) — allows concealed counter-HE/molly from behind cover. */
  private fightBlocksUtility(p:Actor,kind:LiveGrenadeKind):boolean {
    if(kind==='flash'||kind==='smoke')return this.inImmediateFight(p);
    if(this.time-p.damageAt<.45)return true;
    const selected=this.actors.find(enemy=>enemy.id===p.target&&enemy.team!==p.team&&enemy.hp>0);
    if(selected&&this.visible(p,selected,false))return true;
    return this.actors.some(enemy=>enemy.team!==p.team&&enemy.hp>0&&distance(p,enemy)<65&&this.visible(p,enemy));
  }
  private utilityHandPoint(p:Actor,target:FpsPoint):FpsPoint {
    const yaw=heading(p,target);
    return {level:p.level,x:p.x+Math.sin(yaw)*.2+Math.cos(yaw)*.16,z:p.z+Math.cos(yaw)*.2-Math.sin(yaw)*.16};
  }
  private safeUtilitySetup(p:Actor,kind:LiveGrenadeKind,forecast:LiveGrenade):boolean {
    const allies=this.actors.filter(a=>a.team===p.team&&a.hp>0);
    if(kind==='flash'&&allies.some(a=>{
      const eye=(a.crouch?1.08:1.6)+a.jumpY;
      const exposed=Math.hypot(distance(a,forecast),forecast.y-eye)<LIVE_UTILITY_RULES.flashRadius
        &&liveGrenadeSightline(forecast,{x:a.x,y:eye,z:a.z},this.map);
      return exposed&&(a.channel>0||this.duelCommitted(a)&&Math.cos(angle(heading(a,forecast)-a.yaw))>0);
    }))return false;
    if(kind==='he'&&allies.some(a=>{
      const d=distance(a,forecast);
      const movingToward=a.speed>.6&&((forecast.x-a.x)*a.vx+(forecast.z-a.z)*a.vz)/(Math.max(.1,d)*a.speed)>.25;
      const effD=Math.max(0,d-(movingToward?2.1:.4));
      if(effD>=LIVE_HE_RULES.damageRadius)return false;
      const eyeY=(a.crouch?1.08:1.6)+(a.jumpY??0);
      const sight=liveGrenadeSightline(forecast,{x:a.x,y:eyeY,z:a.z},this.map);
      if(effD<5.2&&sight)return true;
      const scale=a===p?LIVE_FRIENDLY_FIRE_RULES.selfUtilityDamageScale:LIVE_FRIENDLY_FIRE_RULES.teammateUtilityDamageScale;
      const estDmg=LIVE_HE_RULES.maxDamage*Math.pow(1-effD/LIVE_HE_RULES.damageRadius,.55)*(sight?1:LIVE_HE_RULES.wallDamageScale)*(a.armor>0?.62:1)*scale;
      return estDmg>=Math.min(15,a.hp*.38);
    }))return false;
    if(kind==='incendiary'&&allies.some(a=>distance(a,forecast)<LIVE_UTILITY_RULES.fireRadius))return false;
    return true;
  }
  /** Teammates who cannot turn away from a flash right now (planting/defusing or locked in a duel). */
  private busyFlashAllies(p:Actor){
    return this.actors.filter(a=>a!==p&&a.team===p.team&&a.hp>0&&(a.channel>0||this.duelCommitted(a)))
      .map(a=>({x:a.x,z:a.z,yaw:a.yaw,crouch:a.crouch,jumpY:a.jumpY}));
  }
  /** True when a planned flash pop would dangerously blind a busy, unwarnable, or point-blank teammate. */
  private flashAlliesExposed(p:Actor,allies:readonly Actor[],pop:FpsPoint):boolean {
    const popEye={x:pop.x,y:this.map.terrain.groundHeight(pop)+1.6,z:pop.z};
    const coordinated=this.informationOrders[p.team].mode==='execute'||(this.bomb.status==='planted'&&!p.attacking);
    return allies.some(a=>{
      if(a===p||a.hp<=0)return false;
      const aEye={x:a.x,y:(a.crouch?1.08:1.6)+a.jumpY,z:a.z};
      const d=Math.hypot(distance(a,pop),popEye.y-aEye.y);
      if(d>=LIVE_UTILITY_RULES.flashRadius||!liveGrenadeSightline(popEye,aEye,this.map))return false;
      const facing=Math.cos(angle(heading(a,pop)-a.yaw));
      if(a.channel>0)return true;
      const busy=this.duelCommitted(a)||!!a.target||!!a.peek;
      const unwarnable=distance(a,p)>=LIVE_UTILITY_RULES.flashRadius+6;
      const advancingToward=a.speed>1.0&&((pop.x-a.x)*a.vx+(pop.z-a.z)*a.vz)/(Math.max(.1,distance(a,pop))*a.speed)>.35;
      const plantingSoon=a.bomb&&this.bomb.status==='carried'&&distance(a,this.map.definition.sites[this.site])<12;
      if(plantingSoon&&facing>.05)return true;
      if(busy&&d<22)return facing>-.05;
      if(unwarnable)return facing>.08;
      if(d<6.5&&facing>.04)return true;
      return facing>.10&&(d<12.5||(d<17.0&&(advancingToward||a.speed>.35||!coordinated)));
    });
  }
  /** True when this player can calculate a flash to the spot whose expected pop spares busy teammates. */
  private flashThrowAvailable(p:Actor,target:FpsPoint):boolean {
    const height=1.55+(p.groundY??this.map.terrain.groundHeight(p)),hand=this.utilityHandPoint(p,target);
    const plan=this.utilityFor(p.team).plan('flash',hand,target,height,this.map);
    return !!plan&&fpsFlashAllyHazard(fpsBelievedDetonation('flash',plan,hand,target,height,this.map),this.busyFlashAllies(p),this.map)<FPS_FLASH_ALLY_HAZARD_LIMIT;
  }
  private flashRouteCache=new Map<string,FpsPoint[]>();
  /** The walking route from a believed enemy toward the angle they watch, cached per round on a 2 m grid. */
  private flashWatchRoute(enemyAt:FpsPoint,watcher:FpsPoint):FpsPoint[] {
    const key=`${this.round}:${Math.round(enemyAt.x/2)}:${Math.round(enemyAt.z/2)}:${enemyAt.level??''}:${Math.round(watcher.x/2)}:${Math.round(watcher.z/2)}:${watcher.level??''}`;
    let route=this.flashRouteCache.get(key);
    if(!route){
      if(this.flashRouteCache.size>256)this.flashRouteCache.clear();
      route=this.map.findPath(enemyAt,watcher);this.flashRouteCache.set(key,route);
    }
    return route;
  }
  /**
   * Where a flash should pop to blind someone at `enemyAt`: in front of them, toward the angle they are
   * expected to watch (`watchFrom`, by default the teammate nearest them), at eye height and in sight of
   * their eyes. A flash on top of a player, or in empty space behind a wall, blinds nobody. Uses only the
   * believed position and map geometry. Returns undefined when no throwable pop spot exists.
   */
  private flashPopSpot(p:Actor,enemyAt:FpsPoint,watchFrom?:FpsPoint):FpsPoint|undefined {
    const watcher=watchFrom??this.actors.filter(a=>a.team===p.team&&a.hp>0).sort((a,b)=>distance(a,enemyAt)-distance(b,enemyAt))[0]??p;
    const span=distance(enemyAt,watcher);if(span<2.5)return;
    const enemyEye={x:enemyAt.x,y:this.map.terrain.groundHeight(enemyAt)+1.6,z:enemyAt.z};
    const busy=this.busyFlashAllies(p);
    const otherAllies=this.actors.filter(a=>a!==p&&a.team===p.team&&a.hp>0);
    const options:{point:FpsPoint;score:number}[]=[];
    const consider=(raw:FpsPoint,along:number,side:number)=>{
      const spot=this.map.safePoint(raw);
      if(distance(spot,raw)>.9||distance(p,spot)>29||distance(p,spot)<3||options.some(o=>distance(o.point,spot)<.8))return;
      const pop={x:spot.x,y:this.map.terrain.groundHeight(spot)+1.6,z:spot.z};
      if(!liveGrenadeSightline(pop,enemyEye,this.map))return;
      // Prefer pops behind/beside swinging teammates so allies keep their backs to the flash while enemies stare into it.
      let allyExposurePenalty=0;
      for(const a of otherAllies){
        const aEye={x:a.x,y:(a.crouch?1.08:1.6)+(a.jumpY??0),z:a.z};
        const aDist=Math.hypot(distance(a,spot),pop.y-aEye.y);
        if(aDist>=LIVE_UTILITY_RULES.flashRadius+1||!liveGrenadeSightline(pop,aEye,this.map))continue;
        const facing=Math.cos(angle(heading(a,spot)-a.yaw));
        const distWeight=aDist<=12?1:Math.max(.35,1-(aDist-12)/16);
        if(facing>.2)allyExposurePenalty+=(facing>.5?4.5:2.4)*distWeight;
        else if(facing<-.15)allyExposurePenalty-=.5;
      }
      options.push({point:spot,score:-Math.abs(along-4.2)-Math.abs(side)*.5-allyExposurePenalty});
    };
    // The enemy watches the way the attackers walk in: sample the first metres of the walking route from
    // them toward the watcher (around corners), then the straight line as a fallback.
    const route=this.flashWatchRoute(enemyAt,watcher);
    let walked=0,prev:FpsPoint=enemyAt;
    for(const next of route){
      const seg=distance(prev,next);if(seg<1e-3)continue;
      const dx=(next.x-prev.x)/seg,dz=(next.z-prev.z)/seg;
      for(let t=Math.min(seg,Math.max(0,2.5-walked));t<=seg&&walked+t<=13;t+=2.0){
        for(const side of [0,-1.6,1.6])consider({x:prev.x+dx*t-dz*side,z:prev.z+dz*t+dx*side,level:next.level??enemyAt.level},walked+t,side);
      }
      walked+=seg;prev=next;if(walked>13||walked>span*.78)break;
    }
    const ux=(watcher.x-enemyAt.x)/span,uz=(watcher.z-enemyAt.z)/span;
    for(const k of [4.5,3,6.5,9,11.5,2.5])for(const side of [0,-1.6,1.6,-3.2,3.2]){
      if(k>span*.78)continue;
      consider({x:enemyAt.x+ux*k-uz*side,z:enemyAt.z+uz*k+ux*side,level:enemyAt.level},k,side+.5);
    }
    options.sort((a,b)=>b.score-a.score);
    let best:{point:FpsPoint;score:number}|undefined;
    for(const option of options.slice(0,12)){
      const height=1.55+(p.groundY??this.map.terrain.groundHeight(p)),hand=this.utilityHandPoint(p,option.point);
      const plan=this.utilityFor(p.team).plan('flash',hand,option.point,height,this.map);
      if(!plan)continue;
      // The thrower's own expectation of where it goes off (no forward simulation). A lob over a wall or
      // around a doorway corner is scored by early/mid-flight wall occlusion so opponents cannot dodge it early.
      const believed=fpsBelievedDetonation('flash',plan,hand,option.point,height,this.map);
      const popScore=scoreFpsPopFlashCandidate({x:hand.x,y:height,z:hand.z,level:hand.level},believed,enemyEye,this.map,busy);
      if(!popScore)continue;
      const combined=popScore.effectiveScore+option.score*.15;
      if(!best||combined>best.score)best={point:option.point,score:combined};
      if(popScore.occludedCount>=2&&popScore.range<5.5)break;
    }
    return best?.point;
  }
  /** Distance from a believed flash pop to an eye it can blind (in sight, within useful blind range), else undefined. */
  private flashPopRange(believed:{x:number;y:number;z:number},eye:{x:number;y:number;z:number}):number|undefined {
    const range=Math.hypot(believed.x-eye.x,believed.y-eye.y,believed.z-eye.z);
    return range<=FLASH_USEFUL_RANGE&&liveGrenadeSightline(believed,eye,this.map)?range:undefined;
  }
  /**
   * Who an execute or entry flash is for on a site: a recent belief near the site, otherwise the common
   * hold that is not already smoked and is closest to where the entry comes in (map knowledge).
   */
  private siteFlashThreats(p:Actor,siteKey:'A'|'B',entryPoint:FpsPoint):FpsPoint[] {
    const site=this.map.definition.sites[siteKey],holds=this.tactics[siteKey].holds;
    const smoked=(point:FpsPoint)=>this.smokes.some(s=>s.expires>this.time+2&&distance(s,point)<s.radius+1)||this.grenades.some(g=>g.team===p.team&&g.kind==='smoke'&&distance(this.grenadeCalledSpot(g),point)<4.5);
    const believed=liveIntelBeliefs(p.intel,this.time).filter(b=>b.certainty>=.4&&b.age<8&&b.radius<=7&&distance(b,site)<22)
      .sort((a,b)=>b.certainty-a.certainty).map(b=>({x:b.x,z:b.z,level:b.level}) as FpsPoint);
    // Where this player saw defenders on this site in recent rounds (own sightings only).
    const habits=p.patterns.filter(h=>distance(h,site)<20&&h.rounds.some(r=>r<this.round&&r>=this.round-6))
      .sort((a,b)=>b.rounds.length-a.rounds.length||b.lastObserved-a.lastObserved).map(h=>({x:h.x,z:h.z,level:site.level}) as FpsPoint);
    // Common holds that can shoot the entry come first; a hold that cannot see the entry does not need flashing.
    const entryEye={...entryPoint};
    const common=[...holds].sort((a,b)=>Number(this.map.sightline(b,entryEye))-Number(this.map.sightline(a,entryEye))||distance(a,entryPoint)-distance(b,entryPoint));
    const out:FpsPoint[]=[];
    for(const point of [...believed,...habits,...common]){
      if(smoked(point)||out.some(o=>distance(o,point)<5))continue;
      out.push(point);
    }
    return out;
  }
  private prepareFlashTeam(p:Actor,forecast:LiveGrenade,support?:{actorId:string;threat:FpsPoint}):void {
    const comm=this.skill(p,'communication',p.skills.teamwork),teamChem=this.identity.teams[p.team].chemistry.communication;
    const warnDist=LIVE_UTILITY_RULES.flashRadius+6;
    for(const ally of this.actors.filter(a=>a.team===p.team&&a.hp>0&&distance(a,forecast)<warnDist)){
      const eye=(ally.crouch?1.08:1.6)+ally.jumpY;
      const inFlashRange=Math.hypot(distance(ally,forecast),forecast.y-eye)<LIVE_UTILITY_RULES.flashRadius;
      const exposed=inFlashRange&&liveGrenadeSightline(forecast,{x:ally.x,y:eye,z:ally.z},this.map);
      const allyCoord=this.skill(ally,'coordination',ally.skills.teamwork);
      // Low communication/chemistry or mid-duel distraction can miss the call cleanly. "Flashing, swing on
      // the pop" is one call: a teammate who hears it both turns away and swings; one who misses it keeps
      // their own angle instead of being pointed at the pop (2026-11-20: unwarned teammates were set to watch
      // the flash spot and were blinded). A teammate within a few metres sees the throw leave the hand.
      const coordinatedTeamPlay=this.informationOrders[p.team].mode==='execute'||(this.bomb.status==='planted'&&!p.attacking);
      const warningChance=ally===p?1:Math.min(.99,.80+comm*.16+teamChem*.08+allyCoord*.06-(this.duelCommitted(ally)?.22:0));
      const intended=ally.id===support?.actorId;
      const heard=intended||ally===p||coordinatedTeamPlay||distance(ally,p)<LIVE_UTILITY_RULES.flashRadius+6||this.executionRandom()<warningChance;
      // Exposure determines who needs to turn away. A called entry can wait in cover and swing after the pop.
      if(heard&&exposed){
        const delay=ally===p?0:.03+(1-comm)*.10+(1-teamChem)*.05;
        ally.lookAwayStarts=Math.max(this.time+delay,forecast.detonateAt-.90);
        ally.lookAwayUntil=forecast.detonateAt+.24;ally.lookAwayPoint={x:forecast.x,y:forecast.y,z:forecast.z};
      }
      if(heard&&inFlashRange&&(exposed||intended)&&ally!==p&&!this.duelCommitted(ally)){
        const release=.04+(1-allyCoord)*.20;
        ally.flashWindow={point:{x:forecast.x,z:forecast.z},opens:forecast.detonateAt+release,expires:forecast.detonateAt+1.55,
          swing:intended?support?.threat:undefined};
        ally.teamRequest={action:'pressure',at:this.time};
        ally.nextThink=Math.min(ally.nextThink,forecast.detonateAt+release);
        if(ally.profile)ally.motor.entryReleaseDelay=release;
      }
    }
  }
  private chooseUtilityThrowStyle(p:Actor,kind:LiveGrenadeKind,target:FpsPoint,authoredStyle?:LiveThrowStyle):LiveThrowStyle {
    if(authoredStyle)return authoredStyle;
    if(p.jump&&p.crouch)return 'crouch-jump';
    if(p.jump&&p.speed>2.4)return 'run-jump';
    if(p.jump&&p.speed>.55)return 'walk-jump';
    if(p.jump)return 'jump';
    if(p.crouch)return 'crouch';
    const range=distance(p,target),blockedThrow=!this.map.sightline(p,target);
    const dropHeight=this.map.terrain.groundHeight(p)-this.map.terrain.groundHeight(target);
    if(!blockedThrow&&(range<7.8||(dropHeight>=.85&&range<13.5)||((kind==='smoke'||kind==='flash')&&range<9.2&&p.speed<2.2)))return 'underhand';
    if(range>35.5)return p.speed>2.4?'run-jump':'walk-jump';
    if(range>29.5||(blockedThrow&&range>22))return p.speed>.65?'walk-jump':'jump';
    if(p.speed>2.5)return 'running-bounce';
    if(!blockedThrow&&range<12.2)return 'medium';
    if(!blockedThrow&&range<=24.5)return p.speed>.65?'walk':'standard';
    if(p.speed>.65||range>25.5)return 'walk';
    return blockedThrow?'overhead':'standard';
  }
  /**
   * `target` is where the grenade should take effect. For a flash it is where the enemy is believed to be:
   * the pop is moved in front of them toward the angle they watch (`flashWatch`, default the nearest
   * teammate), unless `flashWatch` is false (the caller already chose the pop spot).
   */
  private throwUtility(p:Actor,kind:LiveGrenadeKind,target:FpsPoint,authoredStyle?:LiveThrowStyle,lineupId?:string,flashWatch?:FpsPoint|false,flashSupport?:{actorId:string;threat:FpsPoint}):boolean {
    if(p.humanControlled)return false;
    if(p.utilityPreparation)return p.utilityPreparation.kind===kind&&(!lineupId||p.utilityPreparation.lineupId===lineupId);
    const postThrowLock=(p.throwAt!==undefined&&this.time-p.throwAt<.65)||(p.weaponReady>0&&p.equipped!==p.weapon&&p.equipped!=='knife');
    if(p.hp<=0||p.channel>0||p.reload>0||postThrowLock||this.time<p.utilityAt||distance(p,target)>44||p[kind]<=0||this.fightBlocksUtility(p,kind))return false;
    if(kind==='flash'&&!lineupId&&flashWatch!==false){
      const pop=this.flashPopSpot(p,target,flashWatch);
      if(pop)target=pop;
    }
    if(kind==='smoke'&&(p.knownSmokes.some(s=>s.expires>this.time+2&&distance(s,target)<s.radius)||this.grenades.some(g=>g.team===p.team&&g.kind==='smoke'&&distance(this.grenadeCalledSpot(g),target)<3)))return false;
    const desired=target;
    if(p.profile)target=detailedThrowPoint(p.profile,p,target,this.executionRandom);
    const baseHeight=1.55+(p.groundY??this.map.terrain.groundHeight(p));
    // Every grenade is calculated, not searched: no forward simulation, so the bot does not know exactly
    // where it will land or pop. It plans for the intended spot; execution error is the hand's jitter on
    // release, not a different plan. An airborne thrower or a deliberate underhand pop is tried first.
    const prefer=authoredStyle??(p.jump?this.chooseUtilityThrowStyle(p,kind,desired):undefined);
    // Pressure the thrower lawfully feels (a fresh contact, fresh damage, a retreat) makes a long look up at a lob
    // and a long flight cost more: the throw-type choice weighs them (lineups are thrown calm).
    const urgency=lineupId?0:clamp(Math.max(1-(this.time-p.contactAt)/3,1-(this.time-p.damageAt)/2.5,p.retreatUntil>this.time?.6:0),0,1);
    const throwPlan=this.utilityFor(p.team).plan(kind,this.utilityHandPoint(p,desired),desired,baseHeight,this.map,undefined,prefer,urgency);
    if(!throwPlan)return false;
    // Ad-hoc smokes keep strict overhang limits to preserve high landing accuracy; HE/molly allow direct-sight flat throws under arches up to 18m.
    if(kind==='smoke'&&!lineupId&&throwPlan.path!=='open'&&(throwPlan.flightTime>1.85||(throwPlan.path==='under-overhang'&&distance(p,desired)>12)))return false;
    if(kind==='flash'&&!lineupId&&(distance(p,desired)>25||(throwPlan.path==='under-overhang'&&distance(p,desired)>12)))return false;
    if((kind==='he'||kind==='incendiary')&&!lineupId&&throwPlan.path==='under-overhang'&&((distance(p,desired)>18||throwPlan.flightTime>1.4)||(!this.map.sightline(p,desired)&&distance(p,desired)>12)))return false;
    if(kind==='he'&&!lineupId&&throwPlan.flightTime>LIVE_UTILITY_FUSES.heFuse+.42)return false;
    const throwStyle=throwPlan.style;
    const jittered={x:throwPlan.aimTarget.x+(target.x-desired.x),z:throwPlan.aimTarget.z+(target.z-desired.z),level:throwPlan.aimTarget.level};
    // Teammate safety is judged on where the thrower expects it to go off, from their own plan.
    const forecast=fpsBelievedDetonation(kind,throwPlan,this.utilityHandPoint(p,desired),desired,baseHeight,this.map);
    if(kind!=='smoke'&&!this.safeUtilitySetup(p,kind,forecast))return false;
    if(kind==='flash'&&fpsFlashAllyHazard(forecast,this.busyFlashAllies(p),this.map)>=FPS_FLASH_ALLY_HAZARD_LIMIT)return false;
    // Refuse a non-lineup flash that would pop point-blank on an ally (<6.5m) or blind a busy/uncoordinated ally.
    // Coordinated execute/retake pop-flashes warn staged teammates via prepareFlashTeam so they turn and swing together.
    if(kind==='flash'&&!lineupId){
      const coordinated=this.informationOrders[p.team].mode==='execute'||(this.bomb.status==='planted'&&!p.attacking);
      const pEye=(p.crouch?1.08:1.6)+p.jumpY;
      if(Math.hypot(distance(p,forecast),forecast.y-pEye)<2.6&&liveGrenadeSightline(forecast,{x:p.x,y:pEye,z:p.z},this.map))return false;
      const warnRadius=LIVE_UTILITY_RULES.flashRadius+6;
      const unwarnable=this.actors.some(a=>{
        if(a===p||a.team!==p.team||a.hp<=0)return false;
        const eye=(a.crouch?1.08:1.6)+a.jumpY;
        const d=Math.hypot(distance(a,forecast),forecast.y-eye);
        if(d>=LIVE_UTILITY_RULES.flashRadius+1.5||!liveGrenadeSightline(forecast,{x:a.x,y:eye,z:a.z},this.map))return false;
        if(a.channel>0)return true;
        const facing=Math.cos(angle(heading(a,forecast)-a.yaw));
        const busy=this.duelCommitted(a)||!!a.target||!!a.peek;
        const plantingSoon=a.bomb&&this.bomb.status==='carried'&&distance(a,this.map.definition.sites[this.site])<12;
        if(plantingSoon&&facing>.05)return true;
        if(busy&&d<22&&facing>-.05)return true;
        if(d<13&&(distance(a,p)>=warnRadius||(!coordinated&&this.time-a.contactAt<1.5)))return true;
        const movingToward=a.speed>.9&&((forecast.x-a.x)*a.vx+(forecast.z-a.z)*a.vz)/(Math.max(.1,distance(a,forecast))*a.speed)>.30;
        return facing>.04&&(d<6.5||(d<13.5&&(a.speed>.35||!!a.peek||this.time-a.contactAt<2.2))||distance(a,p)>=warnRadius||(movingToward&&d<16.5));
      });
      if(unwarnable)return false;
    }
    // A flash the thrower expects to pop far from its spot or high above everyone is not thrown.
    if(kind==='flash'&&!lineupId&&Math.hypot(distance(forecast,desired),forecast.y-this.map.terrain.groundHeight(desired)-1.6)>FLASH_USEFUL_RANGE)return false;
    const draw=liveDrawTime(kind),utilSkill=this.skill(p,'utilityExecution',p.skills.mechanics);
    const pin=(kind==='flash'||kind==='he')?.15+(1-utilSkill)*.15:.44+(1-utilSkill)*.26,setup=draw+pin;
    if(p.profile){p.motor.throws++;p.motor.throwErrorSum+=distance(desired,target);}
    const launchAngles={yaw:throwPlan.launchYaw,pitch:throwPlan.launchPitch};
    const solution={aimTarget:jittered,flightTime:throwPlan.flightTime};
    const utilityIntent=this.utilityIntent(p,kind,desired,lineupId);
    p.utilityPreparation={intent:utilityIntent,kind,flashSupport,target:{...desired},aimTarget:{...solution.aimTarget},throwPlan,believed:forecast,startedAt:this.time,equipAt:this.time+draw,readyAt:this.time+setup,throwStyle,flightTime:solution?.flightTime,lineupId,launchYaw:launchAngles.yaw,launchPitch:launchAngles.pitch,pinHeard:false};
    postBlackboardClaim(this.teamBlackboard(p.team),{actorId:p.id,kind:kind==='smoke'&&lineupId?'smoke_lineup':'throw_utility',key:lineupId??`${kind}:${Math.round(target.x/4)}:${Math.round(target.z/4)}`,point:target,until:this.time+setup+2.2,priority:this.duty(p)==='support'?3:1},this.time,false);
    this.equip(p,kind);
    p.throwKind=kind;p.throwStyle=throwStyle;p.weaponReady=setup;p.equipUntil=this.time+setup+.65;p.action=`Setting up ${kind}`;p.intent='Equip utility, check teammates, then release';
    this.emit('utility',`${p.name} equips ${kind} · ${FPS_UTILITY_PURPOSE_LABELS[utilityIntent.primary]??utilityIntent.primary.toLowerCase()}`,p.team,p.id);
    return true;
  }
  private commitUtilityPlan(p:Actor,item:NonNullable<LiveInformationOrder['utilityPlan']>[number]):void {
    item.completed=true;item.actorId=p.id;
    if(p.utilityPreparation)p.utilityPreparation.planItem=item;
  }
  private cancelUtilityPreparation(p:Actor):void {
    const prep=p.utilityPreparation;
    const item=prep?.planItem??this.informationOrders[p.team].utilityPlan?.find(u=>u.actorId===p.id&&u.kind===prep?.kind&&u.completed);
    if(item){
      item.completed=false;
      const order=this.informationOrders[p.team];
      if(order.utilityPlan?.includes(item)){
        if(prep?.kind==='incendiary')order.mollySent=false;
        if(prep?.kind==='he')order.heSent=false;
        if(prep?.kind==='flash'){order.flashSent=false;order.flashesSent=Math.max(0,(order.flashesSent??1)-1);}
      }
    }
    if(prep&&p.hp>0&&(item||prep.radio)){
      this.headCue(p,'cancel');
      // Clear the prep first so the cancellation is delivered rather than queued as a throw call.
      p.utilityPreparation=undefined;
      this.radio(p,`Cancel ${prep.kind} at ${this.map.callout(prep.target)} — gun out.`,true);
    }
    p.utilityPreparation=undefined;p.throwLock=undefined;p.throwKind=undefined;p.throwAt=undefined;p.throwStyle=undefined;p.equipUntil=this.time;
    releaseActorBlackboard(this.teamBlackboard(p.team),p.id,['throw_utility','smoke_lineup']);
    this.equip(p,p.weapon);p.utilityAt=Math.max(p.utilityAt,this.time+1.5);p.action='Drawing weapon after cancelled utility';
  }
  private releaseUtilityPreparation(p:Actor):void {
    const preparation=p.utilityPreparation;if(!preparation)return;
    if(p.hp<=0||p[preparation.kind]<=0||this.fightBlocksUtility(p,preparation.kind)||(!!this.activeFireAt(p,.5,p.jumpY)&&!this.stickingFinalDefuse(p))){this.cancelUtilityPreparation(p);return;}
    if(this.time<preparation.readyAt)return;
    if(!preparation.pinHeard){preparation.pinHeard=true;this.hear(p,14,'utility');}
    const target=preparation.target,kind=preparation.kind,releaseAt=this.time+(kind==='flash'||kind==='he'?.12:.2);
    const baseHeight=1.55+(p.groundY??this.map.terrain.groundHeight(p));
    let releaseAim=preparation.aimTarget??target,releaseStyle=preparation.throwStyle,releaseFlight=preparation.flightTime,releasePlan=preparation.throwPlan;
    let handPoint=this.utilityHandPoint(p,releaseAim),releaseBelief=preparation.believed;
    const currentHand=this.utilityHandPoint(p,target);
    const movedCell=!preparation.lineupId&&releasePlan&&fpsUtilityThrowKey(this.map.id,kind,currentHand,target)!==releasePlan.key;
    const blockedOverhead=!fpsThrowClearsOverhead(kind,releaseStyle,releaseFlight,handPoint,releaseAim,baseHeight,this.map);
    if(movedCell||blockedOverhead){
      let replanTarget=target;
      let replanned=this.utilityFor(p.team).plan(kind,currentHand,replanTarget,baseHeight,this.map,undefined,releaseStyle);
      if(!replanned&&(kind==='he'||kind==='incendiary')){
        const splash=this.findUtilityCornerSplash(p,target,4.4);
        if(distance(splash,target)>.2){
          replanTarget=splash;
          replanned=this.utilityFor(p.team).plan(kind,this.utilityHandPoint(p,splash),splash,baseHeight,this.map);
        }
      }
      const underDistantOverhang=replanned?.path==='under-overhang'&&distance(p,replanTarget)>12;
      if(!replanned||(!preparation.lineupId&&((kind==='smoke'&&replanned.path!=='open'&&replanned.flightTime>1.85)
        ||((kind==='smoke'||kind==='flash')&&underDistantOverhang)))){this.cancelUtilityPreparation(p);return;}
      releaseAim=replanned.aimTarget;releaseStyle=replanned.style;releaseFlight=replanned.flightTime;releasePlan=replanned;
      handPoint=this.utilityHandPoint(p,releaseAim);
      if(!fpsThrowClearsOverhead(kind,releaseStyle,releaseFlight,handPoint,releaseAim,baseHeight,this.map)){this.cancelUtilityPreparation(p);return;}
      releaseBelief=fpsBelievedDetonation(kind,replanned,handPoint,replanTarget,baseHeight,this.map);
    }
    // Flashes, fire and HE re-check teammate safety against where the thrower expects them to go off
    // (teammates may have moved during the setup). No grenade is simulated ahead of release: where it
    // really lands or pops is only learned afterwards.
    const believed=releaseBelief;
    if(preparation.kind!=='smoke'&&believed&&(!this.safeUtilitySetup(p,preparation.kind,believed)
      ||preparation.kind==='flash'&&fpsFlashAllyHazard(believed,this.busyFlashAllies(p),this.map)>=FPS_FLASH_ALLY_HAZARD_LIMIT)){this.cancelUtilityPreparation(p);return;}
    if(preparation.kind==='flash'&&!preparation.lineupId&&believed){
      const coordinated=this.informationOrders[p.team].mode==='execute'||(this.bomb.status==='planted'&&!p.attacking);
      const pEye=(p.crouch?1.08:1.6)+p.jumpY;
      if(Math.hypot(distance(p,believed),believed.y-pEye)<2.6&&liveGrenadeSightline(believed,{x:p.x,y:pEye,z:p.z},this.map)){this.cancelUtilityPreparation(p);return;}
      const warnRadius=LIVE_UTILITY_RULES.flashRadius+6;
      const unwarnable=this.actors.some(a=>{
        if(a===p||a.team!==p.team||a.hp<=0)return false;
        const eye=(a.crouch?1.08:1.6)+a.jumpY;
        const d=Math.hypot(distance(a,believed),believed.y-eye);
        if(d>=LIVE_UTILITY_RULES.flashRadius+1.5||!liveGrenadeSightline(believed,{x:a.x,y:eye,z:a.z},this.map))return false;
        if(a.channel>0)return true;
        const facing=Math.cos(angle(heading(a,believed)-a.yaw));
        const busy=this.duelCommitted(a)||!!a.target||!!a.peek;
        const plantingSoon=a.bomb&&this.bomb.status==='carried'&&distance(a,this.map.definition.sites[this.site])<12;
        if(plantingSoon&&facing>.05)return true;
        if(busy&&d<22&&facing>-.05)return true;
        if(d<13&&(distance(a,p)>=warnRadius||(!coordinated&&this.time-a.contactAt<1.5)))return true;
        const movingToward=a.speed>.9&&((believed.x-a.x)*a.vx+(believed.z-a.z)*a.vz)/(Math.max(.1,distance(a,believed))*a.speed)>.30;
        return facing>.04&&(d<6.5||(d<13.5&&(a.speed>.35||!!a.peek||this.time-a.contactAt<2.2))||distance(a,p)>=warnRadius||(movingToward&&d<16.5));
      });
      if(unwarnable){this.cancelUtilityPreparation(p);return;}
    }
    const order=this.informationOrders[p.team];
    const chainExecuteUtility=order.mode==='execute'&&order.executePhase==='utility'&&this.actors.some(a=>a.team===p.team&&a.hp>0&&a!==p);
    // Align body yaw/pitch to the exact release direction and lock facing past grenade.releaseAt so utilities
    // never leave sideways or out the bot's back while turning to walk away.
    const finalLaunchYaw=releasePlan?.launchYaw??heading(p,releaseAim);
    const finalLaunchPitch=releasePlan?.launchPitch??preparation.launchPitch;
    const finalViewPitch=liveThrowViewPitch(finalLaunchPitch,releaseStyle);
    p.yaw=finalLaunchYaw;
    p.pitch=finalViewPitch;
    p.throwLock={yaw:finalLaunchYaw,pitch:finalViewPitch,until:releaseAt+.05};
    handPoint={level:p.level,x:p.x+Math.sin(finalLaunchYaw)*.2+Math.cos(finalLaunchYaw)*.16,z:p.z+Math.cos(finalLaunchYaw)*.2-Math.sin(finalLaunchYaw)*.16};
    p.utilityPreparation=undefined;p[kind]--;p.utilityAt=this.time+(chainExecuteUtility?.85:this.bomb.status==='planted'?1.4:1.65);p.throwAt=this.time;p.throwKind=kind;p.throwStyle=releaseStyle;
    releaseActorBlackboard(this.teamBlackboard(p.team),p.id,['smoke_lineup']);
    postBlackboardClaim(this.teamBlackboard(p.team),{actorId:p.id,kind:'throw_utility',key:`${kind}:${Math.round(target.x/4)}:${Math.round(target.z/4)}`,point:target,until:releaseAt+1.8,priority:this.duty(p)==='support'?3:1},this.time,false);
    p.equipped=kind;p.weaponReady=.28;p.equipUntil=this.time+.28;
    const grenade=launchLiveGrenade(++this.sequence,kind,p.id,p.team,handPoint,releaseAim,releaseAt,false,releaseStyle,baseHeight,{x:0,z:0},releaseFlight,this.map);
    const isJumpThrow=releaseStyle==='jump'||releaseStyle==='crouch-jump'||releaseStyle==='walk-jump'||releaseStyle==='run-jump';
    if(isJumpThrow&&!p.jump){
      this.tryStartJump(p,LIVE_JUMP_VELOCITY,releaseStyle==='crouch-jump');
    }
    if(releaseStyle==='walk-jump'||releaseStyle==='run-jump'||releaseStyle==='walk'||releaseStyle==='step'){
      const impulseSpeed=releaseStyle==='run-jump'?3.6:releaseStyle==='walk-jump'?2.2:1.65;
      p.vx=Math.sin(finalLaunchYaw)*impulseSpeed;p.vz=Math.cos(finalLaunchYaw)*impulseSpeed;p.speed=impulseSpeed;
    }
    if(isJumpThrow)p.action=releaseStyle==='walk-jump'?'Walk-jump throwing':releaseStyle==='run-jump'?'Run-jump throwing':'Jump throwing';
    this.grenades.push(grenade);
    if(preparation.intent){this.grenadeIntents.set(grenade.id,preparation.intent);this.utilityLog.push({grenadeId:grenade.id,round:this.round,team:p.team,actorId:p.id,at:this.time,intent:preparation.intent});}
    if(releasePlan){
      const exposedAtLaunch=this.actors.filter(e=>e.team!==p.team&&e.hp>0&&distance(e,p)<36&&this.map.sightline(e,p,(e.crouch?1.08:1.6)+e.jumpY,(p.crouch?1.08:1.6)+p.jumpY)).length;
      this.throwPlans.set(grenade.id,{plan:releasePlan,intended:{...target},actorId:p.id,team:p.team,
        throwAt:this.time,exposedAtLaunch,hpAtLaunch:p.hp,throwerDamagedAtPrep:p.damageAt>=preparation.startedAt,
        ...(preparation.lineupId?{spot:{x:p.x,z:p.z,level:p.level},spotKey:fpsUtilitySpotKey(this.map.id,kind,preparation.lineupId,this.roundSmokes.find(l=>l.id===preparation.lineupId)?.target??target)}:{})});
    }
    this.audioCues.push({kind:'grenadeThrow',grenade:kind,throwStyle:releaseStyle,x:handPoint.x,y:baseHeight,z:handPoint.z});
    const lineup=this.roundSmokes.find(l=>l.id===preparation.lineupId);
    const lineupComm=lineup?this.smokeComms(lineup.id):undefined;
    if(lineup){
      this.completedSmokeLineups.add(`${p.team}:${lineup.id}`);
      if(lineup.phase==='opening'||lineup.phase==='control'&&lineup.attacking&&this.liveElapsed<30)this.openingSmokeTeams.add(p.team);
      this.clearSmokeLineup(p);
      this.radio(p,lineupComm?lineupComm.thrown:`${lineup.name} smoke released — play off it.`,true);
    }
    if(order.mode==='execute'&&order.executePhase==='utility')order.breachAt=Math.max(order.breachAt??0,grenade.detonateAt+(kind==='flash'?.14:kind==='smoke'?1.2:.05));
    if(!p.attacking&&order.retakePhase==='utility')order.retakeHitAt=Math.max(order.retakeHitAt??0,Math.min(this.time+2.0,grenade.detonateAt+(kind==='flash'?.14:kind==='smoke'?.85:.05)));
    // Teammates are warned about, and the call names, where the thrower expects it to go off; the fuse is known.
    const landing:LiveGrenade={...(believed??{...grenade,x:target.x,z:target.z,level:target.level,y:this.map.terrain.groundHeight(target)+.09}),releaseAt:grenade.releaseAt,detonateAt:grenade.detonateAt};
    if(kind==='flash')this.prepareFlashTeam(p,landing,preparation.flashSupport);
    if(!lineup){
      this.radio(p,preparation.radio??`${kind==='incendiary'?'Fire':kind==='he'?'HE':kind==='flash'?'Flash':'Smoke'} out at ${this.map.callout(landing)}${kind==='flash'?' — turn away.':'.'}`,true);
    }
    p.lastExposedAt=this.time;
    if(order.mode==='execute'||this.bomb.status==='planted')recordTeamChaos(this.timing[p.team],this.map.intelArea(p),this.time);
    this.emit('utility',`${p.name} throws ${kind}`,p.team,p.id);
  }
  private disturbSmoke(smoke:LiveSmoke,strength:number,until:number) {
    smoke.disturbance=Math.max(smoke.disturbance??0,strength);
    smoke.disturbedUntil=Math.max(smoke.disturbedUntil??0,until);
  }
  private extinguishFire(point:FpsPoint) {
    const count=this.fires.filter(fire=>distance(point,fire)<=LIVE_HE_RULES.smokeClearanceRadius).length;
    if(!count)return;
    this.fires=this.fires.filter(fire=>distance(point,fire)>LIVE_HE_RULES.smokeClearanceRadius);
    this.emit('utility',`Smoke extinguishes ${count===1?'incendiary fire':`${count} incendiary zones`}`);
  }
  private cancelReload(p:Actor):void {
    if(p.reload>0)p.reserve+=p.reloadRounds;
    p.reload=0;p.reloadDuration=0;p.reloadSilent=false;p.reloadRounds=0;
  }
  private beginReload(p:Actor) {
    const weapon=LIVE_WEAPONS[p.weapon];
    if(p.utilityPreparation||p.weaponReady>0||p.reload>0||p.reserve<=0||p.ammo>=weapon.magazine)return;
    if(p.equipped!==p.weapon){this.equip(p,p.weapon);return;}
    p.reloadRounds=Math.min(weapon.magazine-p.ammo,p.reserve);
    p.reserve-=p.reloadRounds;
    p.reloadSilent=false;
    p.reloadDuration=weapon.reload;
    p.reload=p.reloadDuration;
    this.audioCues.push({kind:'reload',x:p.x,z:p.z});
    this.hear(p,17,'reload');
  }
  private stepGrenades(dt:number) {
    for(const grenade of this.grenades) {
      const frameStart=this.time-dt;
      if(this.time<=grenade.releaseAt)continue;
      const flightStart=Math.max(frameStart,grenade.releaseAt);
      const flightEnd=Math.min(this.time,grenade.detonateAt);
      const before={x:grenade.x,y:grenade.y,z:grenade.z,level:grenade.level,vy:grenade.vy};
      if(flightEnd>flightStart)stepLiveGrenade(grenade,flightEnd-flightStart,this.map);
      if(grenade.kind==='incendiary'&&grenadeHitHorizontalSurface(before,grenade,this.map)){
        grenade.detonateAt=Math.min(grenade.detonateAt,this.time);
      }
      // HE is judged where it first touches the floor (the thrower watches it land, then it bounces).
      if(grenade.kind==='he'&&this.throwPlans.has(grenade.id)&&!this.heFloorContacts.has(grenade.id)&&grenadeHitHorizontalSurface(before,grenade,this.map)){
        this.heFloorContacts.set(grenade.id,{x:grenade.x,y:grenade.y,z:grenade.z,level:grenade.level});
      }
      if(grenade.kind==='smoke'&&this.time>=grenade.detonateAt&&!isGrenadeOnSupportSurface(grenade,this.map)
        &&this.time-grenade.releaseAt<LIVE_UTILITY_FUSES.smokeMaxFlight){
        grenade.detonateAt=this.time+dt;continue;
      }
      if(this.time<grenade.detonateAt)continue;
      this.flashSightings.delete(grenade.id);
      // Sample the detonation cue before its new smoke/flash blocks the observer's perception.
      const cueObservers=this.actors.filter(a=>a.team!==grenade.team&&a.hp>0&&distance(a,grenade)<24&&this.observablePoint(a,grenade));
      let fireLabel='Incendiary spreads';
      const judged=this.grenadeIntents.get(grenade.id);
      const hpBefore=judged?new Map(this.actors.map(a=>[a.id,a.hp])):undefined;
      let smokesDisturbed=0;
      if(grenade.kind==='smoke'){
        const extinguishedFire=this.fires.some(fire=>distance(grenade,fire)<=LIVE_HE_RULES.smokeClearanceRadius);
        this.smokes.push({id:grenade.id,x:grenade.x,z:grenade.z,level:grenade.level,y:grenade.y+1.35,startedAt:this.time,radius:.05,expires:this.time+LIVE_UTILITY_RULES.smokeDuration});
        this.visTickCache.clear();
        const smokeEval=judged&&hpBefore?this.judgeUtility(grenade,judged,hpBefore,0,extinguishedFire):undefined;
        this.learnUtilityOutcome(grenade,smokeEval?.executionAchieved??smokeEval?.achieved,smokeEval?.smokeGrade?.execution??smokeEval?.smokeGrade?.score);
        this.audioCues.push({kind:'smokeBloom',x:grenade.x,y:grenade.y,z:grenade.z});
        this.extinguishFire(grenade);
        for(const ally of this.actors.filter(a=>a.team===grenade.team&&a.hp>0&&distance(a,grenade)<22&&!this.duelCommitted(a))){
          ally.nextThink=Math.min(ally.nextThink,this.time+.05);
        }
      } else if(grenade.kind==='incendiary'){
        const ownerActor=this.actors.find(a=>a.id===grenade.actorId);
        const isMolotov=ownerActor?ownerActor.attacking:grenade.team===this.attackTeam;
        const floorBelow=Math.max(this.map.terrain.groundHeight(grenade),this.map.supportHeight(grenade,grenade.y));
        const groundContact=grenade.y-floorBelow<=2.2;
        const coveredBySmoke=this.smokes.some(smoke=>distance(smoke,grenade)<LIVE_HE_RULES.smokeClearanceRadius);
        const burnDuration=isMolotov?LIVE_UTILITY_FUSES.molotovDuration:LIVE_UTILITY_FUSES.incendiaryDuration;
        fireLabel=isMolotov?(groundContact?'Molotov spreads':'Molotov burns out'):(groundContact?'Incendiary spreads':'Incendiary airbursts');
        if(groundContact&&!coveredBySmoke){this.fires.push({id:grenade.id,ownerId:grenade.actorId,team:grenade.team,x:grenade.x,z:grenade.z,level:grenade.level,startedAt:this.time,nextDamageAt:this.time+.08,radius:1.65,expires:this.time+burnDuration});this.audioCues.push({kind:'fireIgnite',x:grenade.x,y:grenade.y,z:grenade.z});}
      } else if(grenade.kind==='flash') {
        this.blasts.push({id:grenade.id,x:grenade.x,z:grenade.z,y:grenade.y,level:grenade.level,startedAt:this.time,endsAt:this.time+.42,radius:LIVE_UTILITY_RULES.flashRadius,kind:'flash'});
        this.audioCues.push({kind:'flashPop',x:grenade.x,y:grenade.y,z:grenade.z});
        for(const actor of this.actors.filter(a=>a.hp>0)) {
          if(actor.team===grenade.team&&distance(actor,grenade)<28&&!this.duelCommitted(actor)){
            actor.nextThink=this.time;
          }
          const eyeY=(actor.crouch?1.08:1.6)+(actor.jumpY??0);
          const range=Math.hypot(distance(actor,grenade),grenade.y-eyeY);
          if(range>=LIVE_UTILITY_RULES.flashRadius||!liveGrenadeSightline(grenade,{x:actor.x,y:eyeY,z:actor.z},this.map))continue;
          const facing=Math.cos(angle(heading(actor,grenade)-actor.yaw));
          const lookScale=facing>=.35?1:facing<=-.1?0:(facing+.1)/.45;
          const distScale=range<=7?1:Math.max(.22,1-(range-7)/(LIVE_UTILITY_RULES.flashRadius-3));
          const duration=(LIVE_UTILITY_RULES.flashTurnedDuration+(LIVE_UTILITY_RULES.flashFacingDuration-LIVE_UTILITY_RULES.flashTurnedDuration)*lookScale)*distScale;
          if(duration>=actor.blinded){actor.blinded=duration;actor.flashedBy=grenade.actorId;actor.flashedByGrenade=grenade.id;}
          if(actor.team!==grenade.team&&duration>=.5){
            const flashOwner=this.actors.find(a=>a.id===grenade.actorId);
            if(flashOwner)flashOwner.impact.enemiesBlinded++;
          }
          if(!this.duelCommitted(actor))actor.nextThink=this.time;
        }
      } else {
        this.blasts.push({id:grenade.id,x:grenade.x,z:grenade.z,y:grenade.y,level:grenade.level,startedAt:this.time,endsAt:this.time+1.35,radius:LIVE_HE_RULES.damageRadius,kind:'he'});
        this.audioCues.push({kind:'heExplode',x:grenade.x,y:grenade.y,z:grenade.z});
        for(const smoke of this.smokes)if(smoke.expires>this.time&&distance(smoke,grenade)<smoke.radius+LIVE_HE_RULES.smokeClearanceRadius){
          smokesDisturbed++;
          this.disturbSmoke(smoke,LIVE_HE_RULES.smokeDisturbance,this.time+LIVE_HE_RULES.smokeDisturbance);
          smoke.blastUntil=Math.max(smoke.blastUntil??0,this.time+LIVE_HE_RULES.smokeDisturbance);
          // The thrower knows the blast hit the cloud; teammates know only if they can see it thin out.
          for(const ally of this.actors.filter(a=>a.team===grenade.team&&a.hp>0&&!this.duelCommitted(a)&&(a.id===grenade.actorId||this.observablePoint(a,smoke)))){
            ally.flashWindow={point:{x:smoke.x,z:smoke.z},opens:this.time+.04,expires:this.time+.95};
            ally.teamRequest={action:'pressure',at:this.time};ally.watchPoint={x:smoke.x,z:smoke.z};ally.nextThink=this.time;
          }
        }
        const owner=this.actors.find(actor=>actor.id===grenade.actorId);
        for(const entry of this.destructibles.values()){
          if(entry.broken)continue;
          const s=entry.spec.solid;
          const center={x:(s.minX+s.maxX)/2,z:(s.minZ+s.maxZ)/2};
          if(distance(grenade,center)<=6.2)this.damageDestructible(entry.spec.id,100,owner);
        }
        if(owner)for(const actor of this.actors.filter(a=>a.hp>0)){
          const eyeY=(actor.crouch?1.08:1.6)+(actor.jumpY??0);
          const range=Math.hypot(distance(actor,grenade),grenade.y-eyeY);
          if(range>=LIVE_HE_RULES.damageRadius)continue;
          let damage=LIVE_HE_RULES.maxDamage*Math.pow(1-range/LIVE_HE_RULES.damageRadius,.55);
          if(!liveGrenadeSightline(grenade,{x:actor.x,y:eyeY,z:actor.z},this.map))damage*=LIVE_HE_RULES.wallDamageScale;
          const friendlyScale=actor.team===grenade.team?(actor.id===owner.id?LIVE_FRIENDLY_FIRE_RULES.selfUtilityDamageScale:LIVE_FRIENDLY_FIRE_RULES.teammateUtilityDamageScale):1;
          const horizontal=distance(grenade,actor)||1;
          this.damage(owner,actor,damage,false,'he',false,undefined,friendlyScale,undefined,
            {region:'blast',point:{x:grenade.x,y:grenade.y,z:grenade.z},direction:{x:(actor.x-grenade.x)/horizontal,y:.4,z:(actor.z-grenade.z)/horizontal},strength:clamp(damage/55,.6,1.4)});
        }
      }
      if(grenade.kind!=='smoke'){
        const tacticalEval=judged&&hpBefore?this.judgeUtility(grenade,judged,hpBefore,smokesDisturbed):undefined;
        if(!this.activeUtilityGrades.has(grenade.id)){
          this.learnUtilityOutcome(grenade,tacticalEval?.executionAchieved??tacticalEval?.achieved,tacticalEval?.utilityGrade?.execution??tacticalEval?.utilityGrade?.score);
        }
      }
      this.emit('utility',`${grenade.kind==='flash'?'Flash detonates':grenade.kind==='smoke'?'Smoke blooms':grenade.kind==='he'?'HE explodes':fireLabel} · ${this.map.callout(grenade)}`,grenade.team,grenade.actorId);
      // A visible/audible hostile utility cue suggests pressure, never an identified enemy count.
      for(const listener of cueObservers){
        this.observeIntel(listener,
          {key:`utility:${Math.round(grenade.x/6)}:${Math.round(grenade.z/6)}`,observerId:listener.id,source:'utility',utilityKind:grenade.kind,
            x:grenade.x,z:grenade.z,observed:this.time,confidence:.4,uncertainty:3});
      }
      // The other team learns that utility landed in an area if anyone on it saw or heard the detonation (through
      // walls it carries about two thirds as far). Not who threw it or how many: an input to the team call.
      const utilityArea=this.map.intelArea(grenade);
      if(utilityArea==='A'||utilityArea==='B'||utilityArea==='Mid')for(const team of ['blue','red'] as const){
        if(team===grenade.team)continue;
        const seen=cueObservers.some(a=>a.team===team),range=LIVE_UTILITY_AUDIBLE_RANGE[grenade.kind];
        if(seen||this.actors.some(a=>a.team===team&&a.hp>0&&distance(a,grenade)<=(this.map.sightline(a,grenade)?range:range*.65)))
          recordLiveUtilitySignal(this.utilitySignals[team],{kind:grenade.kind,area:utilityArea,at:this.time,seen});
      }
    }
    this.grenades=this.grenades.filter(g=>g.detonateAt>this.time);
    this.blasts=this.blasts.filter(blast=>blast.endsAt>this.time);
  }

  /** The step under way, paused between two of its jobs. */
  private unfinished?:Generator<undefined,void,void>;
  /** One whole fixed step. */
  /** The site survey for generated holds (`fpsLivePositionDanger.ts`) and site corridors (`fpsLivePlanning.ts`) are complete. */
  private siteHoldsReady=false;
  private siteCorridorsReady=false;
  step():void { this.advance(); }
  /**
   * Work on one fixed step for as long as `more` allows, and say whether it is complete. A step is a sequence of
   * jobs (one player thinking, one player moving, the team calls); it can stop between any two, so that a slow step is
   * spread over several frames instead of freezing one. The jobs and their order are the same either way, and so is the
   * match. Whatever reads the match or hands a player over completes a paused step first.
   */
  advance(more?:()=>boolean):boolean {
    const jobs=this.unfinished??=this.stepJobs();
    while(!jobs.next().done)if(more&&!more())return false;
    this.unfinished=undefined;
    return true;
  }
  /** A step was begun and is not complete. */
  get midStep():boolean { return this.unfinished!==undefined; }
  private completeStep():void { if(this.unfinished)this.advance(); }
  private *stepJobs():Generator<undefined,void,void> {
    if(this.phase==='finished')return;
    this.learningPlansRemaining=1;
    const dt=LIVE_FPS_STEP;this.time+=dt;this.tickNumber++;
    this.shots=this.shots.filter(s=>this.time-s.time<.18);
    this.fireCues=this.fireCues.filter(cue=>this.time-cue.at<1.1);
    this.smokes=this.smokes.filter(s=>s.expires>this.time);
    for(const smoke of this.smokes){
      const spread=Math.min(1,Math.max(0,(this.time-smoke.startedAt)/LIVE_UTILITY_RULES.smokeSpread));
      const fade=Math.min(1,Math.max(0,(smoke.expires-this.time)/1.5));
      const disturbance=(smoke.disturbedUntil??0)>this.time?Math.max(0,(smoke.disturbance??0)-dt*.85):0;
      smoke.disturbance=disturbance;
      // Only HE blasts carve the smoke radius; bullet tracers never wobble/shrink the cloud.
      const blastClear=(smoke.blastUntil??0)>this.time?Math.max(.28,1-.56*disturbance):1;
      smoke.radius=LIVE_UTILITY_RULES.smokeRadius*spread*fade*blastClear;
    }
    this.stepActiveSmokeGrades();
    this.stepActiveUtilityGrades();
    this.fires=this.fires.filter(f=>f.expires>this.time);
    for(const fire of this.fires){
      const spread=Math.min(1,.32+.68*Math.max(0,(this.time-fire.startedAt)/LIVE_UTILITY_RULES.fireSpread));
      const fade=Math.min(1,Math.max(0,(fire.expires-this.time)/1.2));
      fire.radius=LIVE_UTILITY_RULES.fireRadius*spread*Math.min(1,fade+.2);
    }
    if(this.phase==='freeze'){
      // Survey the sites' standing spots and corridors a few nav nodes per step (a fixed count, so every machine matches), so the
      // first hold/execute choice finds them ready instead of scoring the whole site in one step.
      if(!this.siteHoldsReady)this.siteHoldsReady=prepareLiveSiteHolds(this.map,this.map.definition.spawns.attackers,6);
      if(!this.siteCorridorsReady)this.siteCorridorsReady=prepareSiteCorridors(this.map,12);
      for(const p of this.actors){
        const buy=this.pendingBuys.get(p.id);
        if(!buy||this.time<(p.buyAt??Infinity))continue;
        // Buying for teammates is one item at a time, as in CS2: buy it, hand it over, then buy the next. The
        // player's own loadout comes last, so nothing bought for a teammate ever exceeds what one player can carry.
        let queue=this.buyQueues.get(p.id);
        if(!queue){
          queue=[...(this.buyGifts.get(p.id)??[]).map(g=>({weapon:g.weapon,to:g.to})),...(buy.utilityStock??[]).map(kind=>({utility:kind}))];
          this.buyQueues.set(p.id,queue);
        }
        if(queue.length&&this.remaining>1.5){
          if(!p.handoff&&this.time>=(p.buyStepAt??0))this.startBuyHandoff(p,queue.shift()!);
          continue;
        }
        if(p.handoff&&this.remaining>1.5)continue;
        // The freeze is ending: whatever is left is dropped where the buyer stands.
        for(const rest of queue.splice(0))this.dropBoughtItem(p,rest);
        const oldWeapon=p.weapon,oldAmmo=p.ammo,oldReserve=p.reserve;
        Object.assign(p,{cash:buy.cash,armor:buy.armor,kit:buy.kit,flash:buy.flash,smoke:buy.smoke,incendiary:buy.incendiary,he:buy.he});
        // A weapon bought by a teammate arrives when that teammate drops it (their buy queue).
        if(buy.giftFrom){
        }else{if(LIVE_WEAPONS[oldWeapon].category==='pistol'&&LIVE_WEAPONS[buy.weapon].category!=='pistol')p.sidearmLoadout={weapon:oldWeapon,ammo:oldAmmo,reserve:oldReserve};else if(oldWeapon!==buy.weapon&&LIVE_WEAPONS[oldWeapon].category!=='pistol')this.droppedWeapons.push({id:++this.sequence,weapon:oldWeapon,ammo:oldAmmo,reserve:oldReserve,x:p.x,z:p.z,level:p.level});p.weapon=buy.weapon;p.ammo=buy.restock||oldWeapon!==buy.weapon?LIVE_WEAPONS[p.weapon].magazine:oldAmmo;p.reserve=buy.restock||oldWeapon!==buy.weapon?LIVE_WEAPONS[p.weapon].reserve:oldReserve;if(LIVE_WEAPONS[p.weapon].category==='pistol')p.sidearmLoadout={weapon:p.weapon,ammo:p.ammo,reserve:p.reserve};else if(buy.sidearm&&buy.sidearm!==p.sidearmLoadout?.weapon)p.sidearmLoadout={weapon:buy.sidearm,ammo:LIVE_WEAPONS[buy.sidearm].magazine,reserve:LIVE_WEAPONS[buy.sidearm].reserve};else if(!p.sidearmLoadout){const side:LiveWeapon=p.attacking?'glock':'usp_s';p.sidearmLoadout={weapon:side,ammo:LIVE_WEAPONS[side].magazine,reserve:LIVE_WEAPONS[side].reserve};}}
        p.equipped=p.weapon;p.buyAt=undefined;p.action='Checking equipment';this.pendingBuys.delete(p.id);
        const sideNote=buy.sidearm&&buy.sidearm!==p.weapon&&buy.sidearm!==(p.attacking?'glock':'usp_s')?` · ${LIVE_WEAPONS[buy.sidearm].name}`:'';
        this.emit('economy',`${p.name} finished buying ${LIVE_WEAPONS[p.weapon].name}${sideNote}${p.armor?' · armor':''}${p.kit?' · defuse kit':''}`,p.team,p.id,undefined,undefined,p.weapon);
      }
    }
    if(this.phase==='freeze'){
      const warmup=this.navigationWarmups[this.navigationWarmIndex++];
      if(warmup)this.map.findPath(warmup.from,warmup.to);
      this.funnelTeamSmokes(this.attackTeam);
      this.updateBuyOrientation(dt);
      const playing=this.humanActor();
      if(playing&&playing.hp>0)this.applyHumanLook(playing);
      for(const p of this.actors)if(p.handoff&&this.time>=p.handoff.readyAt&&p.weaponReady<=0){const h=p.handoff;if(p.hp>0)this.releaseHandoff(p,h);else p.handoff=undefined;}
      for(const p of this.actors){if(p.hp<=0)continue;this.advanceElevation(p,dt);p.weaponReady=Math.max(0,p.weaponReady-dt);}
      for(const team of ['blue','red'] as const){
        const allies=this.actors.filter(a=>a.team===team&&a.hp>0).map(a=>this.toCommsActor(a));
        const turn=buildFreezeHuddleTurn({state:this.commsState,team,freezeRemaining:this.remaining,allies,attacking:team===this.attackTeam,site:this.site,attackPlay:this.attackPlay,defensePlay:this.defensePlay,prevReviews:this.latestProReviews});
        if(turn)this.emitComms([turn],true);
      }
    }
    this.collectGroundEquipment();
    if(this.phase==='freeze' || this.phase==='post') {
      for(const p of this.actors)if(p.profile){p.mentalState=tickFpsMentalState(p.profile,p.mentalState,dt,0,false,0);p.exertion=p.mentalState.exertion;}
      if(this.phase==='post')this.stepPostRound(dt);
      this.remaining=Math.max(0,this.remaining-dt);
      if(this.remaining<1e-8) {
        if(this.phase==='freeze'){
          this.phase='live';this.remaining=115;this.roundLiveAt=this.time;
          this.corpseDangerRecorded.clear();
          resetLiveInfluenceGrid(this.influenceGrid('blue'),this.time);
          resetLiveInfluenceGrid(this.influenceGrid('red'),this.time);
          resetTacticalBlackboard(this.teamBlackboard('blue'));
          resetTacticalBlackboard(this.teamBlackboard('red'));
          // Spread opening route construction over ten ticks; perception,
          // motor reaction and gunfire continue at the normal fixed rate.
          for(const p of this.actors){
            p.crouch=false;p.wasCrouched=false;p.crouchFatigue=0;p.crouchCooldownUntil=0;p.crouchTransition=0;p.lastCrouchToggleAt=-100;
            p.airLaunchVx=undefined;p.airLaunchVz=undefined;p.airCrouchTuck=false;p.landRecoveryUntil=0;
            p.pitch=0;p.weaponReady=0;p.equipped=p.weapon;p.buyLook=undefined;
            p.nextThink=this.time+(p.slot*2+(p.attacking?1:0))*LIVE_FPS_STEP;
            p.nextSense=this.time+(p.slot+(p.attacking?0:1))*LIVE_FPS_STEP;
          }
          // Gifts and late buys are in hand now: settle this round's jobs before the first step.
          yield;
          this.refreshRoundDuties('blue',true);
          yield;
          this.refreshRoundDuties('red',true);
          yield;
          const defTeam=other(this.attackTeam);
          const defAllies=this.actors.filter(a=>a.team===defTeam&&a.hp>0);
          const defCallerNow=defAllies.find(a=>a.role==='caller');
          const recentFB={
            A:this.roundHistory.slice(-6).filter(h=>h.attackTeam===this.attackTeam&&h.firstBloodSite==='A').length,
            B:this.roundHistory.slice(-6).filter(h=>h.attackTeam===this.attackTeam&&h.firstBloodSite==='B').length,
            Mid:this.roundHistory.slice(-6).filter(h=>h.attackTeam===this.attackTeam&&h.firstBloodSite==='Mid').length,
          };
          if(!this.diagnostics.staticRoles){
            const tasks=composeFreeDefenseTerritory({
              zones:this.mapZones,
              state:this.territory[defTeam],
              allies:defAllies.map(a=>({id:a.id,slot:a.slot,position:a.position,duty:this.duty(a),home:this.defenseHome(a),hp:a.hp,weaponCategory:LIVE_WEAPONS[a.weapon].category??'pistol',forward:this.tVal(a,'forwardPositioning'),aggression:fpsBehaviorPreferences(this.identity.players[a.id].personality).initiative,lurking:this.tVal(a,'lurkTiming'),earlyAggression:this.tVal(a,'earlyAggression'),openingPick:this.tVal(a,'openingPick'),exposureMinimization:this.tVal(a,'exposureMinimization'),utilitySkill:this.skill(a,'utilityExecution',a.skills.teamwork),positioningSkill:this.skill(a,'positioning',a.skills.gameSense),hasSmoke:a.smoke>0,x:a.x,z:a.z})),
              defensePlay:this.defensePlay,
              enemyRead:this.enemyEconomy[defTeam].read,
              callerTendencies:defCallerNow?.tendencies,
              firstBloods:recentFB,
              isPistol:this.round===1||this.round===16,
              liveElapsed:0,
              now:this.time,
              roundSeed:Math.abs((this.randomState^(this.round*2654435761))|0),
            });
            for(const task of tasks){
              const actor=defAllies.find(a=>a.id===task.actorId);
              if(actor)actor.territoryTask=task;
            }
          }
          const atkCallerNow=this.actors.find(a=>a.team===this.attackTeam&&a.hp>0&&a.role==='caller');
          const atkRead=this.enemyEconomy[this.attackTeam].read;
          const defRead=this.enemyEconomy[defTeam].read;
          if(defCallerNow&&defRead.antiEcoWindow)this.radio(defCallerNow,'They are on an eco/force — play anti-eco range, stay paired!',true);
          else if(defCallerNow&&defRead.awpLikely&&!isNaN(defRead.estimatedAvgCash))this.radio(defCallerNow,'Expect an AWP this round — respect long lines.',false);
          if(atkCallerNow&&atkRead.stackLikely)this.radio(atkCallerNow,'CTs are low-buy — expect an eco stack and close angles!',true);
          else if(atkCallerNow&&atkRead.awpLikely)this.radio(atkCallerNow,'CT AWP likely up — smoke it off before peeking.',false);
          this.emit('round','Round live');
        }
        else {yield;this.round++;this.startRound();}
      }
      return;
    }
    this.liveElapsed+=dt;
    this.noiseMasks=this.noiseMasks.filter(mask=>mask.until>this.time);
    this.funnelTeamSmokes(this.attackTeam);
    if(this.tickNumber%4===0)this.stepLiveDrops();
    yield;
    this.updateExecute();
    this.updateRetake();
    yield;
    this.updateProtocol();
    yield;
    this.updateRoundDuties();
    yield;
    if(this.tickNumber%15===0){
      if(this.playbookExecution){
        if(this.territory[this.attackTeam].zones.MID_CONTROL.status==='cleared')noteAttackMilestone(this.playbookExecution,'mid_clear',this.liveElapsed);
        const atkAlive=this.actors.filter(a=>a.team===this.attackTeam&&a.hp>0);
        const atkAreas=new Set(atkAlive.map(a=>this.map.intelArea(a)));
        if(atkAreas.size>=2)noteAttackMilestone(this.playbookExecution,'multi_lane_spread',this.liveElapsed);
        if(atkAlive.some(a=>distance(a,this.map.definition.sites[this.site])<18))noteAttackMilestone(this.playbookExecution,'site_entry',this.liveElapsed);
        const defTeam=other(this.attackTeam),defAlive=this.actors.filter(a=>a.team===defTeam&&a.hp>0);
        if(defAlive.some(a=>distance(a,this.map.definition.sites.A)<22)&&defAlive.some(a=>distance(a,this.map.definition.sites.B)<22))noteDefenseMilestone(this.playbookExecution,'both_sites_covered');
        if(this.territory[defTeam].zones.MID_CONTROL.status==='cleared')noteDefenseMilestone(this.playbookExecution,'mid_info_gained');
        if(this.informationOrders[defTeam].mode==='rotate'||this.informationOrders[defTeam].mode==='reinforce')noteDefenseMilestone(this.playbookExecution,'clean_rotate');
        if(defAlive.some(a=>a.territoryTask?.role==='pair_lead'))noteDefenseMilestone(this.playbookExecution,'pair_crunch_space');
        if(this.defensePlay.stack&&defAlive.filter(a=>distance(a,this.map.definition.sites[this.defensePlay.stack!])<22).length>=3)noteDefenseMilestone(this.playbookExecution,'stack_hold');
        if(this.bomb.status==='planted'&&defAlive.length>=2&&defAlive.some(a=>defAlive.some(b=>a!==b&&distance(a,b)<15)))noteDefenseMilestone(this.playbookExecution,'retake_cohesion');
      }
      if(!this.diagnostics.staticRoles&&this.bomb.status!=='planted'&&this.liveElapsed>=10){
        for(const team of ['blue','red'] as const){
          if(this.time-this.commsState.lastConversationAt[team]<5.5)continue;
          const allies=this.actors.filter(a=>a.team===team&&a.hp>0);
          if(allies.length<2)continue;
          const lead=allies.find(a=>a.role==='caller')??allies[0];
          const assess=assessLiveIntel(lead.intel,this.time,this.map.intelArea);
          const comm=evaluateMidRoundComms({
            state:this.commsState,now:this.time,liveElapsed:this.liveElapsed,remaining:this.remaining,
            team,attacking:team===this.attackTeam,site:this.site,planted:false,
            allies:allies.map(a=>this.toCommsActor(a)),assessment:assess,
            clearedLanes:this.territory[team].clearedLanes,forecast:this.tacticalBeliefFor(lead).signal,
            orderMode:this.informationOrders[team].mode,random:this.worldRandom,
          });
          if(!comm.flashHelperId&&comm.messages.length)this.emitComms(comm.messages,true);
          if(comm.pivotNudgeSite)this.nextOpportunityAt[team]=Math.min(this.nextOpportunityAt[team],this.time);
          if(comm.flashHelperId&&comm.flashTargetPoint){
            const recentFlash=this.utilityLog.some(e=>e.team===team&&e.round===this.round&&e.intent.grenade==='flash'&&this.time-e.at<3.2);
            const helper=recentFlash?undefined:allies.find(a=>a.id===comm.flashHelperId&&!a.tradeFor&&a.flash>0&&!a.utilityPreparation&&!a.channel&&!this.duelCommitted(a)&&distance(a,comm.flashTargetPoint!)<=22);
            const requester=allies.find(a=>a!==helper&&!a.bomb&&(this.duty(a)==='entry'||this.duty(a)==='trade'));
            if(helper&&!this.map.sightline(helper,comm.flashTargetPoint)){
              const pop=this.flashPopSpot(helper,comm.flashTargetPoint,requester);
              const exposed=pop?allies.some(a=>a!==helper&&distance(a,pop)<12&&this.map.sightline(a,pop)&&Math.cos(angle(heading(a,pop)-a.yaw))>.22):true;
              if(pop&&!exposed&&this.throwUtility(helper,'flash',pop,undefined,undefined,false))this.emitComms(comm.messages,true);
            }
          }
          if(comm.syncPartnerId){
            const scout=allies.find(a=>a.id===comm.syncPartnerId);
            if(scout)scout.nextThink=Math.min(scout.nextThink,this.time+.1);
          }
        }
      }
    }
    for(const actor of this.actors){
      if(actor.hp>0&&this.activeFireAt(actor,.5,actor.jumpY)&&!this.stickingFinalDefuse(actor)){
        actor.crouch=false;actor.peek=undefined;actor.clearUntil=0;
        if(actor.smokeLineupId)this.clearSmokeLineup(actor);
        actor.nextThink=Math.min(actor.nextThink,this.time);
      }
      if(actor.utilityPreparation){
        const prep=actor.utilityPreparation;
        const aligned=Math.abs(angle(prep.launchYaw-actor.yaw))<=.14||this.time>=prep.readyAt+.85;
        if(aligned)this.releaseUtilityPreparation(actor);
      }
    }
    if(this.grenades.some(g=>g.kind==='flash'&&g.releaseAt<=this.time&&g.detonateAt>this.time)){
      for(const grenade of this.grenades){
        if(grenade.kind!=='flash'||grenade.releaseAt>this.time||grenade.detonateAt<=this.time)continue;
        let seenMap=this.flashSightings.get(grenade.id);
        if(!seenMap){seenMap=new Map();this.flashSightings.set(grenade.id,seenMap);}
        // Anyone who sees a flash coming can turn from it, teammates and the thrower included (a bounce
        // back or a pop off the believed arc is seen in flight, not known in advance).
        for(const actor of this.actors){
          if(actor.hp<=0||actor.blinded>=.2||this.duelCommitted(actor))continue;
          const eyeY=(actor.crouch?1.08:1.6)+(actor.jumpY??0);
          if(Math.hypot(distance(actor,grenade),grenade.y-eyeY)>=LIVE_UTILITY_RULES.flashRadius+2)continue;
          const warnedAlly=actor.team===grenade.team&&actor.lookAwayUntil>this.time;
          if(Math.cos(angle(heading(actor,grenade)-actor.yaw))<=(warnedAlly?.08:.32)||!liveGrenadeSightline(grenade,{x:actor.x,y:eyeY,z:actor.z},this.map))continue;
          const nextSeen=(seenMap.get(actor.id)??0)+dt;
          seenMap.set(actor.id,nextSeen);
          const react=this.skill(actor,'reactions',actor.skills.mechanics),aware=this.skill(actor,'awareness',actor.skills.gameSense);
          const dodgeAfter=warnedAlly?.06:.24+(1-react)*.22+(1-aware)*.12;
          if(nextSeen>=dodgeAfter&&grenade.detonateAt-this.time<=(warnedAlly?.82:.38)){
            actor.lookAwayStarts=Math.min(actor.lookAwayStarts??this.time,this.time);
            actor.lookAwayUntil=Math.max(actor.lookAwayUntil,grenade.detonateAt+.16+(1-react)*.14);
            actor.lookAwayPoint={x:grenade.x,y:grenade.y,z:grenade.z};
            if(actor.turnedFromFlashBy!==grenade.actorId||this.time>(actor.turnedFromFlashUntil??0))this.headCue(actor,'dodge_flash');
            actor.turnedFromFlashBy=grenade.actorId;
            actor.turnedFromFlashUntil=grenade.detonateAt+.6;
            actor.aimFocus=undefined;
          }
        }
      }
    }
    yield;
    this.stepGrenades(dt);
    yield;
    for(const fire of this.fires){
      if(this.time<fire.nextDamageAt)continue;
      fire.nextDamageAt=this.time+.25;
      const owner=this.actors.find(p=>p.id===fire.ownerId);
      if(!owner)continue;
      for(const target of this.actors){
        if(target.hp<=0||distance(target,fire)>fire.radius)continue;
        const friendlyScale=target.team===fire.team?(target.id===owner.id?LIVE_FRIENDLY_FIRE_RULES.selfUtilityDamageScale:LIVE_FRIENDLY_FIRE_RULES.teammateUtilityDamageScale):1;
        const hpPrev=target.hp;
        this.damage(owner,target,LIVE_UTILITY_RULES.fireDamagePerSecond*.25,false,'incendiary',false,undefined,friendlyScale,undefined,
          {region:'burn',point:{x:target.x,y:target.jumpY+.5,z:target.z},direction:{x:Math.sin(target.yaw),y:-.25,z:Math.cos(target.yaw)},strength:.45});
        const fireTrack=this.activeUtilityGrades.get(fire.id);
        const dealt=Math.max(0,hpPrev-target.hp);
        if(fireTrack?.fireInput&&dealt>0){
          if(target.team!==fire.team){
            fireTrack.fireInput.enemyDamage=(fireTrack.fireInput.enemyDamage??0)+dealt;
            if(target.hp<=0)fireTrack.fireInput.followUpPayoff=true;
          }else{
            fireTrack.fireInput.allyDamage=(fireTrack.fireInput.allyDamage??0)+dealt;
          }
        }
      }
    }
    for(const report of this.reports.filter(r=>r.at<=this.time)) {
      const wakeSerial=this.reportWakeSerial++;
      const contact=report.contact;
      if(!contact.enemyId||!this.confirmedDeaths.has(contact.enemyId)){
        rememberLiveIntel(this.tacticalIntel[report.team],contact,this.time);
        recordLiveMotion(this.tacticalMotion[report.team],contact,report.source);
        recordFpsOpponentPattern(this.tacticalPatterns[report.team],contact,this.round,
          Math.max(0,this.liveElapsed-(this.time-contact.observed)),this.map.intelArea);
      }
      for(const ally of this.actors.filter(a=>a.team===report.team&&a.id!==report.source)) {
        // Receipt does not reset the sighting's clock, identify an unseen sound source, or grant a firing target.
        // Dead teammates and dead IGLs also receive lawful team intel while spectating teammates' POVs.
        // A report wakes only teammates it tells something new; a repeated report changes no memory.
        const changed=this.observeIntel(ally,{...report.contact,via:report.source},false);
        // Each teammate takes the call in on their own tick (mean .15 s, spread over five ticks, order rotating per report),
        // so one report does not line every listener's full decision up in the same step.
        if(changed&&(ally.hp>0||ally.role==='caller'))
          ally.nextThink=Math.min(ally.nextThink,this.time+.15+(((ally.slot+wakeSerial)%5)-2)*LIVE_FPS_STEP);
      }
    }
    this.reports=this.reports.filter(r=>r.at>this.time);
    // Dead IGLs stay on comms and keep calling from lawful spectated team intel without gunfight distraction.
    for(const team of ['blue','red'] as const){
      const livingAllies=this.actors.filter(a=>a.team===team&&a.hp>0);
      if(!livingAllies.length)continue;
      const caller=this.activeCaller(livingAllies);
      if(caller&&caller.hp<=0&&this.time>=caller.nextThink){
        if(this.bomb.status==='planted'&&!caller.attacking){
          const bestClock=livingAllies.filter(a=>a.bombClockEstimate).sort((a,b)=>(a.bombClockEstimate!.uncertaintyStd)-(b.bombClockEstimate!.uncertaintyStd))[0]?.bombClockEstimate;
          if(bestClock)caller.bombClockEstimate={...bestClock};
        }
        this.callFromInformation(caller,livingAllies);
        caller.nextThink=this.time+this.nextThinkInterval(caller);
      }
    }
    if(this.bomb.status==='planted'){
      this.bomb.remaining=Math.max(0,this.bomb.remaining-dt);
      this.bomb.defusing=this.actors.some(a=>!a.attacking&&a.hp>0&&a.channel>0);
      if(this.time>=this.nextBombTick){
        const urgency=this.bomb.remaining<=4?'final':this.bomb.remaining<=13?'urgent':'normal';
        this.audioCues.push({kind:'bombTick',urgency,x:this.bomb.x,z:this.bomb.z});
        this.hearBombTick(urgency);
        const interval=this.bomb.remaining<=4?.14:this.bomb.remaining<=10?.28:this.bomb.remaining<=20?.5:.9;
        this.nextBombTick=this.time+interval;
      }
    }
    else this.remaining=Math.max(0,this.remaining-dt);
    // Rotate update order to avoid giving the same slot every simultaneous shot advantage.
    const start=this.tickNumber%this.actors.length;
    this.visTickCache.clear();
    this.inStepLoop=true;
    try {
    for(let n=0;n<this.actors.length;n++) {
      const p=this.actors[(start+n)%this.actors.length];
      if(p.hp<=0)continue;
      yield;
      this.visTickCache.clear();
      if(p.profile){
        p.mentalState=tickFpsMentalState(p.profile,p.mentalState,dt,p.speed,!!p.target,Math.min(this.liveElapsed,this.time-Math.max(p.seenAt,p.contactAt)));p.exertion=p.mentalState.exertion;
        this.recoverSpray(p,dt);
        const available=this.actors.some(t=>t.team!==p.team&&t.hp>0&&this.visible(p,t));
        if(available&&p.visualCueAt===undefined)p.visualCueAt=this.time;
        if(!available)p.visualCueAt=undefined;
        for(const cue of p.pendingCues.filter(c=>c.at<=this.time))this.observeIntel(p,cue.contact);
        p.pendingCues=p.pendingCues.filter(c=>c.at>this.time);
      }else {
        p.exertion=clamp(p.exertion+(p.speed>2.5?.025:p.speed>.2?.008:-.06)*dt,0,1);
        this.recoverSpray(p,dt);
      }
      this.advanceElevation(p,dt);
      if(this.time-p.lastShot>.55)p.burst=0;
      p.blinded=Math.max(0,p.blinded-dt);
      p.weaponReady=Math.max(0,p.weaponReady-dt);
      if(p.swingAt!==undefined&&this.time>=p.swingAt){p.swingAt=undefined;if(p.equipped==='knife'&&p.blinded<.2)this.strikeKnife(p);}
      if(p.reload>0){p.reload=Math.max(0,p.reload-dt);if(p.reload===0){p.ammo+=p.reloadRounds;p.reloadRounds=0;p.reloadSilent=false;}}
      if(p.throwAt!==undefined&&this.time-p.throwAt>.65){p.throwAt=undefined;p.throwKind=undefined;p.throwStyle=undefined;}
      if((p.equipped==='flash'||p.equipped==='smoke'||p.equipped==='incendiary'||p.equipped==='he')&&this.time>=p.equipUntil&&!p.humanControlled){this.equip(p,p.weapon);}
      if(this.time>=p.nextSense){this.perceive(p);p.nextSense=this.time+this.senseInterval(p);}
      // A person playing this player: their command replaces the bot (perception above still feeds the team).
      if(p.humanControlled&&this.human){this.stepControlled(p,dt);continue;}
      if(this.time>=p.nextThink){
        yield;
        this.decide(p);
        yield;
        p.nextThink=this.time+this.nextThinkInterval(p);
        // Never let a scheduled think cadence sleep past a pending trade-swing call landing.
        if(p.tradeSwing&&this.time<p.tradeSwing.at)p.nextThink=Math.min(p.nextThink,p.tradeSwing.at+LIVE_FPS_STEP);
      }
      if(this.updateBombEscape(p,dt))continue;
      if(p.utilityPreparation){
        this.releaseHoldCrouch(p);
        tickBt(this.getUtilityPrepBt(),{actor:p});
        continue;
      }
      if(p.handoff&&this.stepHandoff(p,dt))continue;
      const target=this.actors.find(t=>t.id===p.target&&t.hp>0);
      this.chooseEquipment(p,target);this.updateAiming(p,target);
      // Game rule: a defuse needs eyes on the device. A defender who turned to fight has pulled the kit off.
      if(!p.attacking&&p.channel>0&&this.bomb.status==='planted'&&!this.deviceInView(p))this.pullOffDefuse(p);
      const urgentChannel=!p.attacking&&p.channel>0&&this.time-p.damageAt>.4&&this.perceivedBombRemaining(p).remaining<(p.kit?7:12);
      const plantOpportunity=p.bomb&&this.bomb.status==='carried'&&livePlantSite(p,this.map)!==undefined;
      if(plantOpportunity||p.channel>0)this.routeLearner(p.team)?.close(p,this.time);
      if((plantOpportunity||urgentChannel)&&this.objective(p,dt))continue;
      if(!target&&this.destructibles.size>0&&this.phase==='live'&&this.liveElapsed>2&&!p.bomb&&p.channel===0&&p.reload===0&&p.weaponReady===0&&p.blinded<.2&&this.time>=p.nextShot&&p.ammo>2&&!this.inImmediateFight(p)){
        this.tryBreakNearbyDestructible(p);
      }
      if(target && this.visible(p,target,false)) {
        p.throwLock=undefined;
        this.routeLearner(p.team)?.close(p,this.time);
        tickBt(this.getDuelMicroBt(),{actor:p,target,dt});
        continue;
      }
      if(this.objective(p,dt))continue;
      p.channel=0;
      const contactFresh=this.time-p.contactAt<3+this.skill(p,'informationReading',p.skills.gameSense)*3;
      const covered=p.contact&&!this.map.sightline(p,p.contact);
      if(!p.holsteredPrimary&&p.sidearmLoadout&&p.sidearmLoadout.ammo<LIVE_WEAPONS[p.sidearmLoadout.weapon].magazine&&p.sidearmLoadout.reserve>0&&p.ammo===LIVE_WEAPONS[p.weapon].magazine&&!p.reload&&this.time-p.contactAt>6&&this.time-p.damageAt>6){const fill=Math.min(p.sidearmLoadout.reserve,LIVE_WEAPONS[p.sidearmLoadout.weapon].magazine-p.sidearmLoadout.ammo);p.sidearmLoadout.ammo+=fill;p.sidearmLoadout.reserve-=fill;}
      if(p.ammo<LIVE_WEAPONS[p.weapon].magazine*(.14+this.tVal(p,'reloadFrequency')*.18+(1-this.skill(p,'decisionMaking',p.skills.gameSense))*.20) && p.reserve>0 && !p.reload && !this.shouldMeleeBombDefuse(p) && !this.canSpamBombSmoke(p) && (p.ammo===0||!contactFresh||covered))this.beginReload(p);
      if(!p.jump && (p.speed>LIVE_CROUCH_SPEED+0.35 || p.action==='Taking space' || p.action==='Rotating' || p.action==='Disengaging' || p.equipped==='knife')) {
        p.crouch=false;
      } else if(!p.jump && this.time>p.crouchUntil && p.burst===0 && p.speed>0.35 && !p.holdCrouch) {
        p.crouch=false;
      }
      yield;
      this.move(p,dt);
      if(p.blinded>.22&&!p.target){
        if(p.blinded>.85)this.radio(p,'Full blind — backing behind cover!');
        if(!p.jump&&this.time-p.damageAt<.6&&this.time>=(p.crouchCooldownUntil??0)&&(p.crouchFatigue??0)<.60){
          p.crouch=true;
          p.crouchUntil=Math.max(p.crouchUntil,this.time+.65);
        }
        if(p.contact&&distance(p,p.contact)<11&&p.ammo>4&&p.equipped===p.weapon&&p.weaponReady===0&&!p.reload&&this.time>=p.nextShot
          &&fpsBehaviorPreferences(this.identity.players[p.id].personality).initiative>.62){
          const panic={id:`blind:${p.id}`,team:other(p.team),x:p.contact.x,z:p.contact.z,yaw:0,hp:100,blinded:0,lastShot:-100,channel:0,flashedBy:undefined,crouch:false,jumpY:this.map.terrain.groundHeight(p.contact),speed:0} as Actor;
          // Blind, the hand swings toward the remembered contact; panic fire accepts a wide window.
          if(this.manualAimPoint(p,panic.id,p.contact,this.map.terrain.groundHeight(p.contact)+1.25,false,3)){this.fire(p,panic);p.action='Flashed — suppressing to escape';}
        }
      }
      if(p.equipped==='knife'&&this.heardBombDefuseActive(p)&&distance(p,this.bomb)<=LIVE_KNIFE.reach+.85&&p.blinded<.25){
        const defuser=this.actors.find(a=>a.team!==p.team&&a.hp>0&&(a.channel>0||distance(a,this.bomb)<=1.5)&&distance(a,this.bomb)<=1.65);
        const slashTarget=defuser&&distance(p,defuser)<=LIVE_KNIFE.reach+.45?defuser:this.bomb;
        const sweepYaw=heading(p,slashTarget)+(defuser?0:Math.sin(this.time*7)*.22);
        this.turn(p,sweepYaw);
        if(p.weaponReady===0&&this.time>=p.nextShot&&Math.abs(angle(sweepYaw-p.yaw))<.45){
          p.lastSwing=this.time;p.swingAt=this.time+LIVE_KNIFE.windup;p.nextShot=this.time+LIVE_KNIFE.interval;
          p.action='Slashing bomb smoke';
        }
      }
      this.tryInformationFire(p);
      this.tryPredictionPrefire(p);
      if(p.bomb&&this.bomb.status==='carried'){this.bomb.x=p.x;this.bomb.z=p.z;this.bomb.level=p.level;}
      if(this.droppedWeapons.length>0 && !p.holsteredPrimary && !p.utilityPreparation && p.throwAt===undefined && p.weaponReady===0 && p.reload===0) {
        this.tryScavengeWeapon(p,false);
      }
    }
    } finally { this.inStepLoop=false; this.visTickCache.clear(); }
    if(this.bomb.status==='planted' && this.bomb.remaining<=0){this.explodeBomb();this.bomb.status='exploded';this.finishRound(this.attackTeam,'Device detonated');return;}
    if(this.bomb.status==='defused'){this.finishRound(other(this.attackTeam),'Device defused');return;}
    if(!this.actors.some(p=>!p.attacking&&p.hp>0)){this.finishRound(this.attackTeam,'Defenders eliminated');return;}
    if(this.bomb.status!=='planted' && !this.actors.some(p=>p.attacking&&p.hp>0)){this.finishRound(other(this.attackTeam),'Attackers eliminated');return;}
    if(this.bomb.status!=='planted' && this.remaining<=0)this.finishRound(other(this.attackTeam),'Time expired');
  }

  /** Freeze locks feet at spawn, while allowing players to look, jump in place, crouch, inspect weapons, and share drops. */
  private updateBuyOrientation(dt:number):void {
    for(const p of this.actors){
      if(p.hp<=0)continue;
      if(p.buyLook&&p.buyLook.until>=this.time){
        this.turn(p,heading(p,p.buyLook.point));p.pitch+=(0-p.pitch)*(1-Math.exp(-8*dt));
        if(!this.pendingBuys.has(p.id))p.action='Coordinating equipment';
        p.intent='Look toward the teammate receiving or sharing equipment';
        continue;
      }
      const outgoing=this.actors.filter(a=>this.pendingBuys.get(a.id)?.giftFrom===p.id).sort((a,b)=>(a.buyAt??0)-(b.buyAt??0))[0];
      const incoming=this.actors.find(a=>a.id===this.pendingBuys.get(p.id)?.giftFrom),teammate=outgoing??incoming;
      if(teammate){
        p.buyLook={point:{x:teammate.x,z:teammate.z},until:Math.max(this.time+.8,(outgoing?.buyAt??p.buyAt??this.time)+.8)};
        this.turn(p,heading(p,p.buyLook.point));p.pitch+=(0-p.pitch)*(1-Math.exp(-8*dt));
        continue;
      }
      if(p.buyAt!==undefined){
        const mate=this.actors.find(a=>a.team===p.team&&a.slot===(p.slot+1)%5);
        if(mate){p.buyLook={point:{x:mate.x,z:mate.z},until:p.buyAt+.7};this.turn(p,heading(p,p.buyLook.point));}
        continue;
      }
      // Once buying finishes, operatives warm up without walking away from spawn.
      if(this.remaining<=1.2){
        p.crouch=false;
        p.pitch+=(0-p.pitch)*(1-Math.exp(-10*dt));
        const rolloutYaw=p.attacking?(this.site==='A'?-0.35:0.35):Math.PI;
        this.turn(p,rolloutYaw);
        p.action='Ready for rollout';
        p.intent='Prepare to sprint out of spawn on round live';
        continue;
      }
      const phase=Math.floor((this.time+p.slot*.85)/2.1)%4;
      if(phase===0||phase===2){
        const mate=this.actors.find(a=>a.team===p.team&&a.slot===(p.slot+1+(phase===2?1:0))%5);
        if(mate)this.turn(p,heading(p,mate));
      }else{
        const rolloutYaw=(p.attacking?0:Math.PI)+Math.sin(this.time*1.3+p.slot*1.9)*.55;
        this.turn(p,rolloutYaw);
      }
      const desiredPitch=Math.sin(this.time*2.9+p.slot*1.4)*.08;
      p.pitch+=(desiredPitch-p.pitch)*(1-Math.exp(-8*dt));
      if(!p.jump)p.crouch=this.tVal(p,'crouchSpray')+.14*this.moveSkill(p)>.57;
      if(!p.jump&&p.weaponReady===0&&(this.tickNumber+p.slot*31)%84===0){
        this.equip(p,p.equipped==='knife'?p.weapon:'knife');
        p.action=p.equipped==='knife'?'Inspecting knife':'Inspecting weapon';
        p.intent='Check equipment and warm up aim during buy phase';
      }else if(!p.jump){
        p.action=p.crouch?'Crouch warmup':phase===0||phase===2?'Checking teammate loadout':p.equipped==='knife'?'Inspecting knife':'Warming up aim';
        p.intent='Interact and warm up in place while freeze timer counts down';
      }
    }
  }

  private collectGroundEquipment():void {
    for(const item of this.droppedUtility){
      if(!item.reservedFor)continue;
      const owner=this.actors.find(a=>a.id===item.reservedFor&&a.hp>0);
      const stagedForLineup=!!owner&&this.roundSmokes.some(l=>!this.completedSmokeLineups.has(`${owner.team}:${l.id}`)&&distance(item,l.position)<4);
      if(!owner||(this.phase==='live'&&this.time-item.at>35)||(this.phase==='live'&&!stagedForLineup&&distance(owner,item)>12))item.reservedFor=undefined;
    }
    for(const w of this.droppedWeapons){
      if(!w.reservedFor)continue;
      const owner=this.actors.find(a=>a.id===w.reservedFor&&a.hp>0);
      if(!owner||(this.phase==='live'&&w.at!==undefined&&this.time-w.at>10))w.reservedFor=undefined;
    }
    for(const p of this.actors.filter(a=>a.hp>0)){
      const gift=this.droppedWeapons.find(w=>w.reservedFor===p.id&&this.time>=(w.airUntil??0)&&this.canInteractPickup(p,w,w.reservedFor));
      if(gift){
        const giftPistol=LIVE_WEAPONS[gift.weapon].category==='pistol';
        const holdsPistol=LIVE_WEAPONS[p.weapon].category==='pistol';
        if(giftPistol&&!holdsPistol){
          if(p.sidearmLoadout&&LIVE_WEAPON_TIERS[p.sidearmLoadout.weapon]>1.2&&p.sidearmLoadout.weapon!==gift.weapon){
            this.droppedWeapons.push({id:++this.sequence,weapon:p.sidearmLoadout.weapon,ammo:p.sidearmLoadout.ammo,reserve:p.sidearmLoadout.reserve,x:p.x,z:p.z,level:p.level,at:this.time,droppedBy:p.id});
          }
          p.sidearmLoadout={weapon:gift.weapon,ammo:gift.ammo,reserve:gift.reserve};
        }else if(giftPistol&&holdsPistol){
          if(LIVE_WEAPON_TIERS[p.weapon]>1.2&&p.weapon!==gift.weapon){
            this.droppedWeapons.push({id:++this.sequence,weapon:p.weapon,ammo:p.ammo,reserve:p.reserve,x:p.x,z:p.z,level:p.level,at:this.time,droppedBy:p.id});
          }
          p.weapon=gift.weapon;p.ammo=gift.ammo;p.reserve=gift.reserve;p.sidearmLoadout={weapon:gift.weapon,ammo:gift.ammo,reserve:gift.reserve};this.equip(p,p.weapon);
        }else{
          if(holdsPistol&&!giftPistol)p.sidearmLoadout={weapon:p.weapon,ammo:p.ammo,reserve:p.reserve};
          else if(!holdsPistol&&p.weapon!==gift.weapon)this.droppedWeapons.push({id:++this.sequence,weapon:p.weapon,ammo:p.ammo,reserve:p.reserve,x:p.x,z:p.z,level:p.level,at:this.time,droppedBy:p.id});
          p.weapon=gift.weapon;p.ammo=gift.ammo;p.reserve=gift.reserve;this.equip(p,p.weapon);
        }
        this.droppedWeapons=this.droppedWeapons.filter(w=>w!==gift);p.action='Catching teammate weapon';
      }
      if(p.utilityPreparation||p.reload||p.channel||this.duelCommitted(p))continue;
      if(!p.attacking&&!p.kit){
        const kitIdx=this.droppedKits.findIndex(k=>this.canInteractPickup(p,k));
        if(kitIdx>=0){this.droppedKits.splice(kitIdx,1);p.kit=true;this.emit('economy',`${p.name} recovered a defuse kit`,p.team,p.id);}
      }
      const index=this.droppedUtility.findIndex(w=>(this.phase==='freeze'?w.team===p.team:true)&&(w.reservedFor===p.id||p.weaponReady===0)&&this.time>=(w.airUntil??0)&&(!w.reservedFor||w.reservedFor===p.id)&&canCarryLiveUtility(p,w.kind)&&this.canInteractPickup(p,w,w.reservedFor));
      if(index>=0){const [item]=this.droppedUtility.splice(index,1);p[item.kind]++;this.emit('economy',`${p.name} collected a dropped ${item.kind}`,p.team,p.id);}
    }
  }
  /** Mid-round sharing: drop spare utility (to teammates or execute lineups) and upgraded guns/sidearms out of combat. */
  private utilityHandoffPriority(donor:Actor,recipient:Actor,kind:'flash'|'smoke'|'incendiary'|'he'):number {
    const order=this.informationOrders[donor.team];
    const activeExecute=donor.attacking&&order.mode==='execute'&&liveOrderActive(order,this.time);
    const objective=this.map.safePoint(this.map.definition.sites[activeExecute?(order.site??this.site):this.site]);
    const routeToSite=(actor:Actor)=>this.map.pathLength(actor,objective);
    const donorRoute=routeToSite(donor),recipientRoute=routeToSite(recipient);
    const siteProgress=Math.exp(-Math.max(0,Math.min(donorRoute,recipientRoute)-2)/12);
    const advancing=(actor:Actor,route:number)=>{
      const told=this.knownGoal(donor,actor);
      if(!told||!Number.isFinite(route))return false;
      const toGoal=this.map.pathLength(actor,told),afterGoal=route===0?Infinity:this.map.pathLength(told,objective);
      return toGoal>.55&&afterGoal<route-.35;
    };
    const donorAdvancing=advancing(donor,donorRoute),recipientAdvancing=advancing(recipient,recipientRoute);
    const movingTraffic=this.actors.filter(a=>a.team===donor.team&&a!==donor&&a!==recipient&&a.hp>0&&a.speed>.45&&advancing(a,routeToSite(a)))
      .reduce((sum,a)=>sum+Math.exp(-distance(a,donor)/3.2),0);
    const shareDrive=(this.tVal(donor,'utilitySharing')+this.tVal(donor,'utilityStockpiling'))*.5;
    const need=recipient[kind]===0?1:recipient[kind]===1?.48:.18;
    const recipientRole=this.duty(recipient);
    const roleValue=recipientRole==='entry'?.2:recipientRole==='trade'?.14:recipientRole==='support'?.08:0;
    const itemReserve=donor[kind]>1?.18:.08;
    const bearing=Math.abs(angle(heading(donor,recipient)-donor.yaw));
    const swapCost=donor.equipped===kind?.1:.34;
    const phasePressure=activeExecute?(order.executePhase==='breach'?.74:.42):0;
    const movementPressure=(donorAdvancing?.42:0)+(recipientAdvancing?.5:0);
    const interruption=siteProgress*(phasePressure+movementPressure)+Math.min(1.4,movingTraffic)*siteProgress*.24;
    return .32+need*.5+shareDrive*.25+roleValue+itemReserve-swapCost-bearing*.075-interruption;
  }
  private stepLiveDrops():void {
    if(this.phase!=='live'||this.remaining<12)return;
    const tier=LIVE_WEAPON_TIERS;
    const throwSight=(a:Actor,pt:FpsPoint,y=1.1)=>liveGrenadeSightline({x:a.x,y:1.5+a.jumpY,z:a.z},{x:pt.x,y:this.map.terrain.groundHeight(pt)+y,z:pt.z},this.map);
    for(const team of ['blue','red'] as const){
      const allies=this.actors.filter(a=>a.team===team&&a.hp>0);
      if(allies.length<2)continue;
      const upcomingLineups=team===this.attackTeam?this.nextUncoveredSmokeLineups(team):[];
      for(const donor of allies){
        if(donor.channel>0||donor.reload>0||donor.weaponReady>0||donor.utilityPreparation||donor.smokeLineupId||donor.handoff
          ||!this.isInCoverForDrop(donor)||this.time-(donor.lastDropAt??-100)<(4.8-this.tVal(donor,'utilitySharing')*2.2))continue;
        const nearbyMates=allies.filter(r=>r!==donor&&!r.utilityPreparation&&r.channel===0&&!this.duelCommitted(r)&&!this.inImmediateFight(r)
          &&!this.activeFireAt(r,.5,r.jumpY)&&distance(donor,r)<=6.5&&throwSight(donor,r));
        let dropped=false;
        for(const kind of ['smoke','flash','incendiary','he'] as const){
          if(donor[kind]<=0)continue;
          if(this.droppedUtility.some(w=>w.team===team&&w.kind===kind&&distance(w,donor)<6))continue;
          const specialist=kind==='smoke'&&team===this.attackTeam?this.utilitySpecialist(allies):undefined;
          const donorShares=this.tVal(donor,'utilityStockpiling')*.5+this.tVal(donor,'utilitySharing')*.5;
          if(kind==='smoke'&&specialist&&donor!==specialist&&upcomingLineups.length&&(donorShares>=.38||donor.hp<45)){
            const spot=upcomingLineups.find(l=>l.phase==='execute'&&!this.droppedUtility.some(w=>w.team===team&&w.kind==='smoke'&&distance(w,l.position)<2.8));
            if(spot&&distance(donor,spot.position)<=6.5&&throwSight(donor,spot.position,.95)
              &&this.utilityHandoffPriority(donor,specialist,'smoke')>=.1){
              const rawPt=this.map.safePoint({x:spot.position.x+(donor.slot%2?.28:-.28),z:spot.position.z-.18,level:spot.position.level});
              const pt=this.computeDropLandingPoint(donor,rawPt);
              dropped=this.beginHandoff(donor,pt,'Dropping smoke for execute','smoke',()=>{
                if(donor.smoke<=0)return;
                this.droppedUtility.push({id:++this.sequence,kind:'smoke',team,at:this.time,x:pt.x,z:pt.z,level:pt.level,
                  from:{x:donor.x,z:donor.z,level:donor.level},fromY:donor.jumpY+1.25,airUntil:this.time+this.handoffFlight(donor,pt,1.05),
                  reservedFor:specialist?.id});
                donor.smoke--;
                this.radio(donor,`Dropped my smoke at ${this.map.callout(pt)} throw spot!`);
                this.emit('economy',`${donor.name} drops a smoke at ${this.map.callout(pt)}`,team,donor.id,specialist?.id);
              },specialist?.id);
              break;
            }
          }
          const recipient=nearbyMates.filter(r=>canCarryLiveUtility(r,kind)&&!this.droppedUtility.some(w=>w.reservedFor===r.id&&w.kind===kind))
            .filter(r=>{
              if(donor.bomb&&!r.bomb&&kind!=='smoke')return true;
              if(donor.hp<42&&r.hp>=65&&r[kind]===0)return true;
              if(kind==='flash'&&donor.flash>=2&&r.flash===0&&['entry','trade','support'].includes(this.duty(r)))return true;
              if(kind==='smoke'&&!donor.attacking&&this.bomb.status==='planted'&&r[kind]===0&&distance(r,this.bomb)<=distance(donor,this.bomb))return true;
              if(kind==='flash'&&(this.duty(donor)==='anchor'||this.duty(donor)==='lurker')&&this.duty(r)==='entry'&&r.flash===0&&distance(r,this.map.definition.sites[this.site])<20)return true;
              return false;
            })
            .map(actor=>({actor,priority:this.utilityHandoffPriority(donor,actor,kind)}))
            .filter(candidate=>candidate.priority>=.1)
            .sort((a,b)=>b.priority-a.priority||a.actor[kind]-b.actor[kind]||distance(donor,a.actor)-distance(donor,b.actor)||a.actor.slot-b.actor.slot)[0]?.actor;
          if(!recipient)continue;
          dropped=this.beginHandoff(donor,recipient,`Dropping ${kind} to ${recipient.name}`,kind,()=>{
            if(donor[kind]<=0||recipient.hp<=0)return;
            // Drop at the teammate's feet as they are now, not where they stood when the decision was made.
            const landing=this.computeDropLandingPoint(donor,this.map.safePoint({x:recipient.x+(donor.x<recipient.x?-.25:.25),z:recipient.z-.18,level:recipient.level}));
            this.droppedUtility.push({id:++this.sequence,kind,team,at:this.time,x:landing.x,z:landing.z,level:landing.level,
              from:{x:donor.x,z:donor.z,level:donor.level},fromY:donor.jumpY+1.25,airUntil:this.time+this.handoffFlight(donor,landing,.85),
              reservedFor:recipient.id});
            donor[kind]--;
            this.radio(donor,`Dropped you a ${kind} ${recipient.name}!`);
            this.emit('economy',`${donor.name} drops a ${kind} to ${recipient.name}`,team,donor.id,recipient.id);
          },recipient.id);
          break;
        }
        if(dropped)continue;
        if(donor.holsteredPrimary||this.time-donor.lastShot<2)continue;
        const awper=!donor.preferSniper&&this.duty(donor)!=='sniper'&&donor.weapon==='sniper'
          ?nearbyMates.find(r=>(r.preferSniper||this.duty(r)==='sniper')&&tier[r.weapon]<tier.sniper&&r.hp>=40&&!this.droppedWeapons.some(w=>w.reservedFor===r.id)):undefined;
        const lowHpRifleRecipient=!awper&&donor.hp<28&&tier[donor.weapon]>=4
          ?nearbyMates.filter(r=>r.hp>=70&&tier[r.weapon]<tier[donor.weapon]&&!this.droppedWeapons.some(w=>w.reservedFor===r.id))
            .sort((a,b)=>tier[a.weapon]-tier[b.weapon]||distance(donor,a)-distance(donor,b))[0]:undefined;
        const weaponRecipient=awper??lowHpRifleRecipient;
        if(weaponRecipient&&(donor.sidearmLoadout?.ammo??0)>0){
          const giving=donor.weapon;
          this.beginHandoff(donor,weaponRecipient,`Dropping ${LIVE_WEAPONS[giving].name} to ${weaponRecipient.name}`,giving,()=>{
            if(donor.weapon!==giving||donor.holsteredPrimary||!donor.sidearmLoadout||weaponRecipient.hp<=0)return;
            const pt=this.computeDropLandingPoint(donor,this.map.safePoint({x:weaponRecipient.x+(donor.x<weaponRecipient.x?-.2:.2),z:weaponRecipient.z-.15,level:weaponRecipient.level}));
            this.droppedWeapons.push({id:++this.sequence,weapon:donor.weapon,ammo:donor.ammo,reserve:donor.reserve,
              x:pt.x,z:pt.z,level:pt.level,from:{x:donor.x,z:donor.z,level:donor.level},fromY:donor.jumpY+1.25,
              airUntil:this.time+this.handoffFlight(donor,pt,.9),reservedFor:weaponRecipient.id,at:this.time,droppedBy:donor.id});
            const droppedName=LIVE_WEAPONS[donor.weapon].name;
            const fallback=donor.sidearmLoadout;
            donor.weapon=fallback.weapon;donor.ammo=fallback.ammo;donor.reserve=fallback.reserve;
            this.equip(donor,donor.weapon);donor.weaponReady=Math.max(donor.weaponReady,.25);
            this.radio(donor,`Tossed you ${droppedName} ${weaponRecipient.name}!`);
            this.emit('economy',`${donor.name} drops ${droppedName} to ${weaponRecipient.name}`,team,donor.id,weaponRecipient.id,undefined,fallback.weapon);
          },weaponRecipient.id);
          continue;
        }
        const side=donor.sidearmLoadout;
        if(LIVE_WEAPONS[donor.weapon].category!=='pistol'&&side&&tier[side.weapon]>1.2&&side.ammo>0){
          const starter=donor.attacking?'glock':'usp_s';
          const ecoMate=nearbyMates.find(r=>LIVE_WEAPONS[r.weapon].category==='pistol'&&tier[r.weapon]<tier[side.weapon]&&r.hp>=50&&!this.droppedWeapons.some(w=>w.reservedFor===r.id));
          if(ecoMate){
            this.beginHandoff(donor,ecoMate,`Dropping ${LIVE_WEAPONS[side.weapon].name} to ${ecoMate.name}`,side.weapon,()=>{
              if(donor.sidearmLoadout!==side||donor.holsteredPrimary||ecoMate.hp<=0)return;
              const pt=this.computeDropLandingPoint(donor,this.map.safePoint({x:ecoMate.x,z:ecoMate.z-.15,level:ecoMate.level}));
              this.droppedWeapons.push({id:++this.sequence,weapon:side.weapon,ammo:side.ammo,reserve:side.reserve,
                x:pt.x,z:pt.z,level:pt.level,from:{x:donor.x,z:donor.z,level:donor.level},fromY:donor.jumpY+1.25,
                airUntil:this.time+this.handoffFlight(donor,pt,.85),reservedFor:ecoMate.id,at:this.time,droppedBy:donor.id});
              const sideName=LIVE_WEAPONS[side.weapon].name;
              donor.sidearmLoadout={weapon:starter,ammo:LIVE_WEAPONS[starter].magazine,reserve:LIVE_WEAPONS[starter].reserve};
              this.radio(donor,`Dropped you my ${sideName} ${ecoMate.name}!`);
              this.emit('economy',`${donor.name} drops ${sideName} to ${ecoMate.name}`,team,donor.id,ecoMate.id,undefined,side.weapon);
            },ecoMate.id);
          }
        }
      }
    }
  }
  private getUtilityPrepBt():BtNode<{actor:Actor}> {
    if(!this.utilityPrepTree){
      this.utilityPrepTree=createUtilityPrepBt({
        hasPrep:ctx=>!!ctx.actor.utilityPreparation,
        shouldCancelForDanger:ctx=>ctx.actor.hp<=0||this.inImmediateFight(ctx.actor)||(!!this.activeFireAt(ctx.actor,.5,ctx.actor.jumpY)&&!this.stickingFinalDefuse(ctx.actor)),
        cancelPrep:ctx=>this.cancelUtilityPreparation(ctx.actor),
        isReadyToRelease:ctx=>{
          const p=ctx.actor,prep=p.utilityPreparation!;
          if(this.time<prep.readyAt)return false;
          return Math.abs(angle(prep.launchYaw-p.yaw))<=.14||this.time>=prep.readyAt+.85;
        },
        releasePrep:ctx=>this.releaseUtilityPreparation(ctx.actor),
        aimAndPullPin:ctx=>{
          const p=ctx.actor,prep=p.utilityPreparation!;
          p.channel=0;
          const mobileThrow=!prep.lineupId&&(p.retreatUntil>this.time||prep.intent?.primary==='RETREAT_PROTECTION'||['underhand','walk','run','running-bounce','step'].includes(prep.throwStyle));
          if(mobileThrow)this.move(p,LIVE_FPS_STEP,true);
          else this.applyMotion(p,{x:0,z:0},LIVE_FPS_STEP,'brake');
          this.turn(p,prep.launchYaw);
          // The grenade leaves a little above the crosshair: the thrower looks that much lower than the launch.
          p.pitch+=(liveThrowViewPitch(prep.launchPitch,prep.throwStyle)-p.pitch)*(1-Math.exp(-14*LIVE_FPS_STEP));
          if(this.time>=prep.equipAt&&!prep.pinHeard){prep.pinHeard=true;this.hear(p,11,'utility');}
          p.action=this.time<prep.equipAt?`Equipping ${prep.kind}`:prep.lineupId?'Aiming lineup trajectory':`Pulling ${prep.kind} pin`;
        },
      });
    }
    return this.utilityPrepTree;
  }
  private getDuelMicroBt():BtNode<{actor:Actor;target:Actor;dt:number}> {
    if(!this.duelMicroTree){
      this.duelMicroTree=createDuelMicroBt({
        hasTarget:ctx=>this.visible(ctx.actor,ctx.target,false),
        shouldTurnAwayFromFlash:ctx=>(!!ctx.actor.vaultDrop||this.time-ctx.actor.acquired>=ctx.actor.reaction)&&this.shouldTurnFromFlash(ctx.actor),
        turnAwayFromFlash:ctx=>{
          const {actor:p,target,dt}=ctx;
          this.beginPostReactionDuel(p,target);
          if(p.equipped==='knife'){this.handleDuelKnife(p,target,dt);return;}
          this.stepDuelMovement(p,target,dt);
          this.turn(p,this.flashSafeYaw(p));
          p.action=p.weaponReady>0?'Drawing weapon':'Turning from friendly flash';
        },
        isReacting:ctx=>!ctx.actor.vaultDrop&&this.time-ctx.actor.acquired<ctx.actor.reaction,
        handleReactionWait:ctx=>{
          // Keep pre-reaction movement inertia while starting manual crosshair perception cleanly from `acquired`
          // so parked-crosshair walk-in shots (`0.72 * reaction`) and flick initiation are never double-delayed.
          this.applyMotion(ctx.actor,{x:ctx.actor.vx,z:ctx.actor.vz},ctx.dt,ctx.actor.stance);
          this.updateDuelAimAndFire(ctx.actor,ctx.target,ctx.dt,true);
          if(ctx.actor.action!=='No-scoping')ctx.actor.action='Responding to contact';
        },
        shouldReloadOrSwapSidearm:ctx=>ctx.actor.equipped==='knife'||ctx.actor.ammo===0,
        handleReloadOrSidearm:ctx=>{
          const {actor:p,target,dt}=ctx;
          this.beginPostReactionDuel(p,target);
          if(p.equipped==='knife'){this.handleDuelKnife(p,target,dt);return;}
          if(!p.holsteredPrimary&&LIVE_WEAPONS[p.weapon].category!=='pistol'&&(p.sidearmLoadout?.ammo??1)>0){
            this.drawSidearm(p);this.radio(p,'Out of ammo — switching to pistol!');p.nextThink=this.time;
          }else if(p.reserve>0&&!p.reload){
            this.beginReload(p);p.nextThink=this.time;
          }
          this.stepDuelMovement(p,target,dt);
          this.updateDuelAimAndFire(p,target,dt,false);
        },
        shouldHoldTriggerDiscipline:ctx=>!ctx.actor.reload&&ctx.actor.retreatUntil<=this.time&&!(ctx.actor.peek?.back)&&!this.allyBlocksShot(ctx.actor,ctx.target)&&this.checkTriggerDiscipline(ctx.actor,ctx.target),
        handleTriggerDiscipline:ctx=>{
          const {actor:p,target,dt}=ctx;
          this.beginPostReactionDuel(p,target);
          this.stepDuelMovement(p,target,dt);
          this.updateDuelAimAndFire(p,target,dt,false);
          p.action='Trigger discipline';
        },
        shouldHoldOrRepositionCover:ctx=>this.needsDuelCoverOrStep(ctx.actor,ctx.target),
        handleCoverOrReposition:ctx=>{
          const {actor:p,target,dt}=ctx;
          this.beginPostReactionDuel(p,target);
          this.stepDuelMovement(p,target,dt);
          this.updateDuelAimAndFire(p,target,dt,true);
        },
        stepCombatStrafe:ctx=>{
          this.beginPostReactionDuel(ctx.actor,ctx.target);
          this.stepDuelMovement(ctx.actor,ctx.target,ctx.dt);
        },
        aimAndFire:ctx=>this.updateDuelAimAndFire(ctx.actor,ctx.target,ctx.dt,true),
      });
    }
    return this.duelMicroTree;
  }
  private beginPostReactionDuel(p:Actor,target:Actor):void {
    this.releaseHoldCrouch(p);
    if(p.profile&&p.motor.responseAt<p.acquired)p.motor.responseAt=this.time;
    p.channel=0;
    p.action=p.reload>0?'Reloading':'Engaging';
    if(p.crouch&&this.time>p.crouchUntil&&this.time-p.lastShot>.3&&this.hasStandingHeadroom(p))p.crouch=false;
    const d=distance(p,target);
    const crouchThreshold=this.tVal(p,'crouchSpray')>.72?3:this.tVal(p,'crouchSpray')<.35?5:4;
    const staminaReady=this.time>=(p.crouchCooldownUntil??0)&&(p.crouchFatigue??0)<.55;
    const inFastSwing=!!p.tradeSwing||!!(p.tradeContext&&this.time<p.tradeContext.until)||!!(p.peek&&p.peek.style!=='crouch-swing');
    if(!p.crouch&&staminaReady&&!inFastSwing&&p.burst>=crouchThreshold&&d>=7&&d<=22&&this.computeDuelCommitment(p,target).score>=.65&&['rifle','heavy'].includes(LIVE_WEAPONS[p.weapon].category??'')){
      p.crouch=true;p.crouchUntil=this.time+.85;
    }
  }
  private handleDuelKnife(p:Actor,target:Actor,dt:number):void {
    const d=distance(p,target),aim=p.profile?(p.trackingPoint??p.aimPoint??p.contact??p):(p.aimPoint??p.contact??p);
    this.turn(p,heading(p,aim));
    const defuseRush=this.heardBombDefuseActive(p)&&distance(p,this.bomb)<=12;
    // A silent knife approach is re-weighed every step: once the opponent starts to turn, the gun comes back out
    // (and its draw time is the price of having chosen the knife).
    let stalking=!!p.knifeStalk&&p.knifeStalk.targetId===target.id&&this.time<p.knifeStalk.until&&p.ammo>0;
    if(stalking&&this.punishChoice(p,target).choice!=='knife'){p.knifeStalk=undefined;stalking=false;this.equip(p,p.weapon);p.action='Drawing weapon';return;}
    if(stalking&&d>.95){
      this.applyMotion(p,{x:(aim.x-p.x)/(distance(p,aim)||1)*LIVE_WALK_SPEED,z:(aim.z-p.z)/(distance(p,aim)||1)*LIVE_WALK_SPEED},dt,'peek');
    }else if(d>.95&&d<(defuseRush?3.8:2.2)&&(p.ammo===0&&p.reserve===0||defuseRush)){
      const spd=defuseRush?LIVE_KNIFE.runSpeed:LIVE_WALK_SPEED;
      this.applyMotion(p,{x:(aim.x-p.x)/(distance(p,aim)||1)*spd,z:(aim.z-p.z)/(distance(p,aim)||1)*spd},dt,defuseRush?'run':'peek');
    }
    else this.applyMotion(p,{x:0,z:0},dt,'brake');
    p.action=p.weaponReady>0?'Drawing knife':'Knife ready';
    if(d<LIVE_KNIFE.reach+.25&&p.weaponReady===0&&this.time>=p.nextShot&&(defuseRush||this.time-p.acquired>=p.reaction)&&Math.abs(angle(heading(p,aim)-p.yaw))<(defuseRush?.45:.25)){
      p.lastSwing=this.time;p.swingAt=this.time+LIVE_KNIFE.windup;p.nextShot=this.time+LIVE_KNIFE.interval;p.action=defuseRush?'Slashing bomb smoke':'Knife swing';
    }
  }
  private needsDuelCoverOrStep(p:Actor,target:Actor):boolean {
    return this.peekShouldReturn(p)||this.allyBlocksShot(p,target)||p.retreatUntil>this.time||p.reload>0;
  }
  private scoreContactPosition(p:Actor,visibleContact:number,confidence:number,returnMomentum=0,target?:Actor) {
    const recentDamage=Math.exp(-Math.max(0,this.time-p.damageAt)/.8);
    const recentFire=Math.exp(-Math.max(0,this.time-(p.underFireAt??-100))/.9);
    const danger=Math.max(recentDamage,.75*recentFire);
    const threatPoint:FpsPoint|undefined=target??p.contact;
    // Measure real ready trade support: nearby allies with gun out, ammo, unblinded, and sightline to actor or threat.
    let support=0;
    for(const mate of this.actors){
      if(mate===p||mate.team!==p.team||mate.hp<=0||mate.bomb)continue;
      const md=distance(p,mate);
      if(md>=11||Math.abs(mate.jumpY-p.jumpY)>1.2)continue;
      const ready=mate.equipped===mate.weapon&&mate.weaponReady===0&&mate.ammo>0&&mate.reload===0&&mate.blinded<.2;
      if(!ready)continue;
      const hasLine=this.map.sightline(mate,p)||(!!threatPoint&&this.map.sightline(mate,threatPoint));
      if(!hasLine)continue;
      support=Math.max(support,clamp(.82*Math.exp(-Math.max(0,md-2.5)/7.5),0,.82));
    }
    const range=threatPoint?distance(p,threatPoint):undefined;
    const rangeFit=range!==undefined?this.rangeFit(p,range):.85;
    // Continuous opportunity fade during an unresolved visible fight.
    let dwellFade=0;
    if(visibleContact>.25&&p.target){
      const fightAge=Math.max(0,this.time-p.acquired-p.reaction);
      const rawFade=clamp(Math.max(0,fightAge-.75)/2.0+Math.max(0,p.engagementShots-3)*.085,0,1);
      const targetVulnerable=!!target&&(target.reload>0||target.channel>0||target.blinded>=.25||target.hp<=30);
      dwellFade=targetVulnerable?rawFade*.25:p.engagementDamaged?rawFade*.55:rawFade;
    }
    const seenCount=Math.max(visibleContact>.5?1:0,p.noticedEnemies?.length??0);
    const multiEnemy=clamp(Math.max(0,seenCount-1)*.65,0,1);
    let coverAvailability=.45;
    if(threatPoint){
      if(p.peek?.home&&distance(p,p.peek.home)<=5.5&&!this.map.sightline(p.peek.home,threatPoint)){
        coverAvailability=.95;
      }else{
        const dx=threatPoint.x-p.x,dz=threatPoint.z-p.z,d=Math.hypot(dx,dz)||1;
        const ux=dx/d,uz=dz/d,px=-uz,pz=ux;
        const probes:[number,number,number][]=[
          [px*2.2-ux*.7,pz*2.2-uz*.7,.95],
          [-px*2.2-ux*.7,-pz*2.2-uz*.7,.95],
          [px*4.2-ux*1.2,pz*4.2-uz*1.2,.68],
          [-px*4.2-ux*1.2,-pz*4.2-uz*1.2,.68],
        ];
        coverAvailability=.22;
        for(const [ox,oz,val] of probes){
          const cand:FpsPoint={x:p.x+ox,z:p.z+oz,level:p.level};
          if(this.map.walkable(cand)&&this.map.movementSegmentClear(p,cand)&&!this.map.sightline(cand,threatPoint)){
            coverAvailability=Math.max(coverAvailability,val);
            if(coverAvailability>=.95)break;
          }
        }
      }
    }
    return evaluateLiveContactPosition({
      visibleContact,confidence,danger,support,
      readiness:(p.equipped===p.weapon?1:.45)*Math.exp(-(p.reload+p.weaponReady)*2.5)*Math.min(1,p.ammo/3),
      health:clamp(p.hp/100,0,1),commitment:clamp(((p.shotCommitUntil??0)-this.time)/.2,0,1),
      initiative:.55*this.tVal(p,'wideSwing')+.45*this.tVal(p,'repeekPersistence'),repeatCost:clamp((p.nextPeek-this.time)/5,0,1),
      taskCost:(p.bomb?.45:0)+(this.objectiveTimePressure(p)*.55)+(p.smokeLineupId?.35:0),returnMomentum,
      rangeFit,dwellFade,multiEnemy,coverAvailability,
    });
  }
  /** Commit to the angle while the visible opportunity is worth more than resetting in cover. */
  private peekShouldReturn(p:Actor):boolean {
    const peek=p.peek;
    if(!peek)return false;
    const target=p.target?this.actors.find(a=>a.id===p.target&&a.hp>0):undefined;
    const visibility=p.target?Math.exp(-Math.max(0,this.time-p.seenAt)/.34):0;
    const confidence=p.contact?Math.exp(-Math.max(0,this.time-p.contactAt)/2.3):0;
    const profile=livePeekMovementProfile(peek.style,p.crouchFatigue??0);
    const dwell=peek.pause?clamp((this.time-peek.pause)/.75,0,1):0;
    const returnMomentum=(peek.back?.85:0)+(profile.reactiveReturn?.28:0)+.55*dwell;
    const score=this.scoreContactPosition(p,visibility,confidence,returnMomentum,target);
    const persistence=.15*this.tVal(p,'repeekPersistence');
    return score.reset>Math.max(score.fight+persistence,score.peek*(1-.65*dwell));
  }
  /**
   * What the player can lawfully read about an opponent who may not be looking, and the punish it favours:
   * shoot now, hold the trigger while the hand settles on the head, or walk up with the knife (fpsLivePunish).
   */
  private punishChoice(p:Actor,target:Actor):LivePunishChoice {
    const d=distance(p,target),precision=this.skill(p,'precision',p.skills.mechanics);
    const dealt=target.damageLedger?.get(p.id)?.damage??0;
    const offset=Math.abs(angle(heading(p,target)-p.yaw));
    const patience=(this.tVal(p,'tapPreference')+this.tVal(p,'triggerPatience'))/2;
    const seconds=chooseLiveAimPoint({weapon:p.weapon,distance:d,precision,targetCrouch:target.crouch,
      targetSideOn:Math.abs(Math.sin(angle((target.yaw??0)-heading(target,p)))),pressure:p.pressure,targetHp:100-dealt,
      crosshairOffset:offset,patience,targetSpeed:target.speed*Math.SQRT1_2}).seconds;
    const settleSeconds=(.045+(1-precision)*.085)*(1+.5*clamp(p.pressure,0,1))*Math.log2(1+Math.max(.015,offset)/liveAimTargetSize(d,'head').halfHeight);
    const othersNear=new Set(liveIntelBeliefs(p.intel,this.time).filter(b=>b.enemyId&&b.enemyId!==target.id&&b.age<4&&distance(b,target)<10).map(b=>b.enemyId)).size;
    return evaluateLivePunish({distance:d,facing:Math.cos(angle(target.yaw-heading(target,p))),speed:target.speed,channel:target.channel>0,
      busy:target.reload>0||target.weaponReady>.15||!!target.utilityPreparation,firing:this.time-target.lastShot<1&&this.time-p.damageAt>1,
      secondsNow:Math.min(seconds.neck,seconds.body),secondsHead:seconds.head,settleSeconds,patience,
      knifeLethal:100-dealt<=LIVE_KNIFE.backDamage,knifeInHand:p.equipped==='knife',knifeDraw:liveDrawTime('knife'),walkSpeed:LIVE_WALK_SPEED,
      knifeReach:LIVE_KNIFE.reach,knifeWindup:LIVE_KNIFE.windup,othersNear,ammo:p.ammo});
  }
  /** Decided once per engagement, before the first shot: shoot, line up the head, or take the knife. */
  private checkTriggerDiscipline(p:Actor,target:Actor):boolean {
    if(p.triggerDisciplineUntil===undefined&&p.engagementShots===0&&target.blinded<=.2&&!liveBoltAction(p.weapon)&&this.time-p.damageAt>.6){
      const punish=this.punishChoice(p,target);
      p.triggerDisciplineUntil=this.time+punish.wait;
      if(punish.choice==='line-up'){
        p.action='Trigger discipline';
        this.radio(p,'Behind them — trigger discipline, lining up headshot!');
        this.emit('objective',`${p.name}: "[RADIO] Behind them — trigger discipline, lining up headshot!"`,p.team,p.id);
      }else if(punish.choice==='knife'&&p.equipped!=='knife'){
        p.knifeStalk={targetId:target.id,until:this.time+3};
        this.equip(p,'knife');p.action='Knife out — closing silently';
      }
    }
    return !!(p.triggerDisciplineUntil&&this.time<p.triggerDisciplineUntil&&this.time-p.damageAt>.35&&this.time-target.lastShot>.35);
  }
  /** Continuous tactical evaluation of whether an ally can and wants to trade/swing off a teammate's fight. */
  private scoreTradeCandidate(ally:Actor,victim:Actor,threatPoint:FpsPoint,victimDied:boolean) {
    const hasDirectSightline=this.map.sightline(ally,threatPoint);
    let etaSeconds=0;
    if(!hasDirectSightline){
      const peek=this.map.findPeek(ally,threatPoint);
      const peekLen=peek?distance(ally,peek)+.8:Infinity;
      let routeLen=this.map.pathLength(ally,victim);
      if(!Number.isFinite(routeLen)){
        routeLen=this.map.movementSegmentClear(ally,victim)
          ?distance(ally,victim)
          :this.map.pathLength(this.map.safePoint(ally),this.map.safePoint(victim));
      }
      etaSeconds=Math.min(peekLen,routeLen)/LIVE_RUN_SPEED;
    }
    const sameSector=ally.attacking===victim.attacking&&(ally.attacking||this.bomb.status==='planted'||this.defenseHome(ally)===this.defenseHome(victim));
    const isAnchorHoldingOtherThreat=!ally.attacking&&!sameSector&&this.duty(ally)==='anchor'&&this.bomb.status!=='planted';
    return evaluateTradeResponse({
      etaSeconds,
      hasDirectSightline,
      weaponRangeFit:this.rangeFit(ally,distance(ally,threatPoint)),
      hp:ally.hp,
      pairedWithVictim:ally.tradeFor===victim.id||ally.baitSwitch?.partnerId===victim.id,
      sameSector,
      isAnchorHoldingOtherThreat,
      tradingSkill:this.skill(ally,'trading',ally.skills.teamwork),
      synchronizedPeek:this.tVal(ally,'synchronizedPeek'),
      aggression:this.tVal(ally,'wideSwing')*.5+this.tVal(ally,'earlyAggression')*.5,
      playDiscipline:this.tVal(ally,'playDiscipline'),
      victimDied,
    });
  }
  private stepDuelMovement(p:Actor,target:Actor,dt:number):void {
    const blockingAlly=this.allyBlockingShot(p,target);
    const blockedByAlly=!!blockingAlly;
    const activeTradeDuel=!this.diagnostics.staticRoles&&p.decision!=='save'&&!!p.tradeContext&&this.time<=p.tradeContext.until&&distance(p.tradeContext.point,target)<14.0&&p.hp>=18&&p.ammo>0&&p.reload===0&&!p.bombEscape;
    const commit=this.computeDuelCommitment(p,target);
    const options=this.scoreContactPosition(p,1,1,0,target);
    // Do not wipe a fresh cover reset when fight quality has already faded or the weapon is out-ranged.
    if(activeTradeDuel||(options.fight+.24*commit.score>options.reset+.42&&p.retreatUntil<=this.time+.35)){
      if(activeTradeDuel||commit.targetExposed)p.peek=undefined;
      p.retreatUntil=Math.min(p.retreatUntil,this.time);
    }else if(!activeTradeDuel&&this.objectiveTimePressure(p)<.55&&p.decision!=='save'&&(p.retreatUntil===0||this.time-p.retreatUntil>=1.4)
      &&options.reset>options.fight+.14&&!this.canSpamBombSmoke(p)&&!this.shouldMeleeBombDefuse(p)){
      // Live fight quality faded (e.g. out-ranged pistol/SMG whiffing or multi-enemy exposure): reset behind nearby cover
      // and invite a ready teammate to trade/crossfire rather than standing in the open.
      const allies=this.actors.filter(a=>a!==p&&a.team===p.team&&a.hp>0);
      const cover=this.map.findCover(p,target,allies,p.profile?this.skill(p,'positioning',p.skills.gameSense):undefined);
      if(cover&&distance(p,cover)<=6.2&&distance(p,cover)>.35&&!this.map.sightline(cover,target)){
        const route=this.routeGoalPath(p,cover);
        let routeLen=0,prev:FpsPoint=p;
        for(const wp of route){routeLen+=distance(prev,wp);prev=wp;}
        if(route.length&&routeLen<=6.4){
          p.goal=cover;p.path=route;p.retreatUntil=this.time+clamp(routeLen/LIVE_RUN_SPEED+.18,.45,.95);p.peek=undefined;
          p.intent='Reset behind cover — unfavorable fight';
          const swingMate=allies
            .filter(a=>!a.bomb&&a.hp>=38&&a.ammo>=4&&!a.reload&&!a.target&&(!a.baitSwitch||this.time>=a.baitSwitch.until))
            .map(a=>({a,ev:this.scoreTradeCandidate(a,p,target,false)}))
            .filter(c=>c.ev.shouldRespond)
            .sort((a,b)=>b.ev.score-a.ev.score)[0]?.a;
          if(swingMate){
            swingMate.baitSwitch={partnerId:p.id,point:{x:target.x,z:target.z,level:target.level},until:this.time+2.1,role:'swing'};
            swingMate.nextThink=this.time;
          }
        }
      }
    }
    if(activeTradeDuel&&!blockedByAlly&&p.weaponReady===0){
      const mateOverlap=this.actors.some(a=>a!==p&&a.team===p.team&&a.hp>0&&distance(p,a)<1.85);
      if(mateOverlap&&this.time-p.acquired<.24){
        const step=pickClearSidestepDirection(p,target,p.slot%2===0?1:-1,cand=>this.map.movementSegmentClear(p,cand));
        if(step.clear){
          this.applyMotion(p,{x:step.ux*LIVE_RUN_SPEED*.85,z:step.uz*LIVE_RUN_SPEED*.85},dt,'strafe');
          p.action='Wide-swinging trade';
          return;
        }
      }
    }
    if(p.peek&&this.peekShouldReturn(p)){
      const homeExposed=this.map.sightline(p.peek.home,target);
      const returnStalled=p.peek.back&&(distance(p,p.peek.home)<.55||this.time>=p.peek.until||this.time-p.damageAt<.5);
      if(homeExposed||returnStalled){
        p.peek=undefined;
      }else{
        p.peek.back=true;this.move(p,dt,true);p.action='Returning behind cover';
        return;
      }
    }else if(p.peek?.back)p.peek.back=false;
    if(blockingAlly && !p.reload){
      const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)||1;
      const perpX=-dz/d,perpZ=dx/d;
      const allyLat=(blockingAlly.x-p.x)*perpX+(blockingAlly.z-p.z)*perpZ;
      // Step away from the blocking teammate's lateral offset at crisp combat speed so lanes open in <0.25s.
      const preferredSide:1|-1=Math.abs(allyLat)>.06?(allyLat>0?-1:1):(p.slot%2===0?1:-1);
      const step=pickClearSidestepDirection(p,target,preferredSide,cand=>this.map.movementSegmentClear(p,cand));
      if(step.clear){
        const clearSpeed=LIVE_RUN_SPEED*.9;
        this.applyMotion(p,{x:step.ux*clearSpeed,z:step.uz*clearSpeed},dt,'strafe');
      }else{
        // Tight corridor fallback: diagonal step forward+side around the teammate instead of backing straight down the same line.
        const diagX=dx/d*.55+perpX*preferredSide*.83,diagZ=dz/d*.55+perpZ*preferredSide*.83;
        const diagCand={x:p.x+diagX*.7,z:p.z+diagZ*.7,level:p.level};
        if(this.map.movementSegmentClear(p,diagCand)){
          this.applyMotion(p,{x:diagX*LIVE_RUN_SPEED*.75,z:diagZ*LIVE_RUN_SPEED*.75},dt,'strafe');
        }else{
          this.applyMotion(p,{x:-dx/d*2.4+perpX*preferredSide*1.6,z:-dz/d*2.4+perpZ*preferredSide*1.6},dt,'peek');
        }
      }
      p.action='Clearing the firing lane';
      return;
    }
    if(p.retreatUntil>this.time || p.reload>0){
      const openCoverTooFar=!!p.goal&&distance(p,p.goal)>6.5&&this.time-p.damageAt<.35;
      const canFightBack = options.fight + .30 * commit.score > options.reset;
      if(!p.reload&&p.ammo>0&&(!p.path.length||openCoverTooFar||(canFightBack&&((p.goal&&distance(p,p.goal)<.65)||distance(p,target)<7)))){
        p.retreatUntil=this.time;
      }else{
        const turningAway=!!p.path[0]&&Math.abs(angle(heading(p,p.path[0])-heading(p,target)))>.9;
        const movingHardToCover=!!p.goal&&distance(p,p.goal)>1.6&&this.time-p.lastShot>.42;
        const keepAimOnRetreat=!(turningAway||movingHardToCover||p.reload>0||p.hp<36);
        this.move(p,dt,keepAimOnRetreat);
        p.action=p.reload>0?'Reloading in cover':'Disengaging';
        return;
      }
    }
    if(p.weaponReady>0&&!p.reload&&p.equipped!=='knife'){
      // Caught mid-draw during active contact: evade toward nearby cover or laterally perpendicular to
      // the enemy while finishing the draw, then brake in the last 0.12s so first-shot accuracy is ready.
      if(p.weaponReady<=.12){
        this.applyMotion(p,{x:0,z:0},dt,'brake');
      }else{
        const home=p.peek?.home&&distance(p,p.peek.home)<7&&distance(p,p.peek.home)>.35&&this.map.movementSegmentClear(p,p.peek.home)?p.peek.home:undefined;
        const cover=home??this.map.findCover(p,target,this.actors.filter(a=>a!==p&&a.team===p.team&&a.hp>0),.75);
        if(cover&&distance(p,cover)<7&&distance(p,cover)>.35&&this.map.movementSegmentClear(p,cover)){
          const cdx=cover.x-p.x,cdz=cover.z-p.z,cd=Math.hypot(cdx,cdz)||1;
          this.applyMotion(p,{x:cdx/cd*LIVE_RUN_SPEED,z:cdz/cd*LIVE_RUN_SPEED},dt,'run');
        }else{
          const edx=target.x-p.x,edz=target.z-p.z,ed=Math.hypot(edx,edz)||1;
          const side=p.strafeDirection||(p.slot%2===0?1:-1);
          const cand={x:p.x-edz/ed*side*1.4,z:p.z+edx/ed*side*1.4,level:p.level};
          const dir=this.map.movementSegmentClear(p,cand)?side:-side;
          this.applyMotion(p,{x:-edz/ed*dir*LIVE_RUN_SPEED*.85,z:edx/ed*dir*LIVE_RUN_SPEED*.85},dt,'strafe');
        }
      }
      p.action='Drawing weapon';
      return;
    }
    const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)||1;
    const canDuelCrouch=this.time>=(p.crouchCooldownUntil??0)&&(p.crouchFatigue??0)<.55;
    const commitment=clamp(((p.shotCommitUntil??0)-this.time)/.16,0,1);
    const boltSniper=liveBoltAction(p.weapon);
    const firstShotValue=p.engagementShots===0?Math.exp(-Math.max(0,this.time-p.acquired-p.reaction)/.65):0;
    const scopedAim=boltSniper?(p.scopeState==='raising'||p.scopeState==='scoped'?1:firstShotValue):0;
    const followupAim=(boltSniper||p.weapon==='deagle')&&p.engagementShots===1?this.tVal(p,'secondShotCommitment'):0;
    const danger=Math.exp(-Math.max(0,this.time-p.damageAt)/.75);
    const swingCommitment=p.tradeSwing||p.tradeContext&&this.time<p.tradeContext.until||p.peek&&p.peek.style!=='crouch-swing'?1:0;
    const footworkInput={
      range:d, firstShotValue, firingCommitment:commitment, scopedAim, followupAim, danger,
      initiative:clamp(.35*this.tVal(p,'wideSwing')+.38*commit.score+(p.decision==='pressure'?.35:0),0,1),
      control:this.moveSkill(p), crouchPreference:this.tVal(p,'crouchSpray'),
      spray:1-Math.exp(-Math.max(0,p.burst-1)/2.8), fatigue:p.crouchFatigue??0, swingCommitment,
    };
    const footwork=evaluateLiveDuelFootwork(footworkInput);
    if(!p.jump&&!p.crouch&&canDuelCrouch&&footwork.crouch>0){
      p.crouch=true;p.crouchUntil=Math.max(p.crouchUntil,this.time+.75);
    }
    const canChooseMovement=!p.jump&&footwork.strafe>0;
    const movement=this.phase==='live'?this.movementLearner(p.team):undefined;
    const movementChoice=movement&&canChooseMovement
      ?movement.choose(p.id,target.id,p.team,fpsMovementContext('duel',d,p.hp),this.movementRandom,p.crouch?'crouch-strafe':'strafe')
      :undefined;
    const scoredFootwork=movementChoice==='hold'
      ?evaluateLiveDuelFootwork({...footworkInput,movementBias:-.18})
      :footwork;
    if(movement&&!canChooseMovement&&commitment===0&&firstShotValue<.15)movement.close(p.id);
    const allowCrouchStrafe=p.crouch||movementChoice==='crouch-strafe'&&canDuelCrouch&&footwork.crouch>-.05;
    if(allowCrouchStrafe&&!p.crouch){p.crouch=true;p.crouchUntil=Math.max(p.crouchUntil,this.time+.75);}
    const canStrafe=canChooseMovement&&scoredFootwork.strafe>0;
    const needsOpeningCounterStrafe=p.engagementShots===0&&!p.crouch&&p.speed>liveShotSpeedLimit(p.weapon,this.moveSkill(p),p.crouch);
    const rawStrafe=liveCombatStrafe(this.time,p.strafeUntil,p.strafeSettleUntil??0,canStrafe);
    const strafe=rawStrafe==='start'&&needsOpeningCounterStrafe?'settle':rawStrafe;
    if(strafe==='start'||strafe==='move'){
      const basePerpX=-dz/d,basePerpZ=dx/d;
      if(strafe==='start'){
        const canPos=this.map.movementSegmentClear(p,{x:p.x+basePerpX*.85,z:p.z+basePerpZ*.85,level:p.level});
        const canNeg=this.map.movementSegmentClear(p,{x:p.x-basePerpX*.85,z:p.z-basePerpZ*.85,level:p.level});
        const plan=planLiveDuelStrafe(p.weapon,d,this.moveSkill(p),p.strafeDirection,allowCrouchStrafe,this.executionRandom,canPos,canNeg);
        p.strafeDirection=plan.direction;
        p.strafeUntil=this.time+plan.duration;
        p.strafeSettleUntil=p.strafeUntil+plan.settle;
        p.strafeSpeed=plan.speed;
      }
      const perpX=basePerpX*p.strafeDirection,perpZ=basePerpZ*p.strafeDirection;
      const strafeSpd=allowCrouchStrafe?liveEffectiveCrouchSpeed(p.crouchFatigue??0):(p.strafeSpeed??LIVE_WALK_SPEED);
      this.applyMotion(p,{x:perpX*strafeSpd,z:perpZ*strafeSpd},dt,allowCrouchStrafe?'crouch':'strafe');
      p.action=allowCrouchStrafe?'Crouch-strafing':movementChoice==='hold'?'Holding aim':'Strafing';
    }else{
      this.applyMotion(p,{x:0,z:0},dt,'brake');
      if(p.speed>liveShotSpeedLimit(p.weapon,this.moveSkill(p),p.crouch))p.action='Counter-strafing';
      else if(p.crouch)p.action=p.burst>=2?'Crouch-spraying':'Crouching';
      else if(commitment>0&&p.burst>0)p.action='Committing to spray';
      else if(movementChoice==='hold')p.action='Holding aim';
    }
  }
  private aimSkills(p:Actor):LiveAimSkills {
    return {flick:this.skill(p,'flicking',p.skills.mechanics),tracking:this.skill(p,'tracking',p.skills.mechanics),
      precision:this.skill(p,'precision',p.skills.mechanics),reactions:this.skill(p,'reactions',p.skills.mechanics),
      composure:this.skill(p,'composure',p.skills.clutch),mouseSensitivity:p.mouseSensFactor??1};
  }
  /**
   * Move the crosshair by hand toward the point this player means to hit (head or chest by skill).
   * Returns whether the crosshair is close enough to that point for this player to pull the trigger.
   */
  private manualAimAt(p:Actor,target:Actor,aim:FpsPoint):boolean {
    const pointY=p.sampledHeadY??this.map.terrain.groundHeight(aim)+1.55;
    const inSpray=!liveBoltAction(p.weapon)&&(p.burst>=1||(p.sprayIndex??0)>=1);
    const zone:LiveAimZone=p.aimPartial?'body':(p.sampledAimZone??(Math.abs(pointY-liveActorHeadY(target))<.06?'head':'body'));
    return this.manualAimPoint(p,target.id,aim,pointY,zone,1,inSpray);
  }
  /**
   * The single way a crosshair reaches a point before a shot: real enemies, predicted crossings,
   * remembered positions behind smoke, panic suppression and decoy noise all move the view by hand.
   * `aimId` identifies what is being aimed at; a new id starts a new flick from the current view.
   */
  private manualAimPoint(p:Actor,aimId:string,aim:FpsPoint,pointY:number,head:boolean|LiveAimZone,scale=1,inSpray=false):boolean {
    const eyeY=(p.crouch?1.08:1.6)+(p.jumpY??0),d=Math.max(.3,distance(p,aim));
    const baseYaw=heading(p,aim),basePitch=Math.atan2(pointY-eyeY,d);
    const transfer=this.time<(p.sprayTransferUntil??0);
    const sprayIdx=p.sprayIndex??0;
    const bolt=liveBoltAction(p.weapon);
    const activeSpray=inSpray&&!bolt&&sprayIdx>=.75;
    const recoilControl=this.skill(p,'recoilControl',p.skills.recoilControl);
    const consistency=this.skill(p,'consistency',p.skills.recoilControl);
    let anchorYaw=baseYaw,anchorPitch=basePitch;
    if(activeSpray&&aimId===p.target){
      const switchingSpray=transfer&&p.manualAim?.targetId!==aimId;
      if(!p.sprayAnchor||switchingSpray){
        p.sprayAnchor={x:aim.x,z:aim.z,level:aim.level,yaw:baseYaw,pitch:basePitch,at:this.time};
        p.sprayBias??=sampleLiveSprayBias(recoilControl,consistency,this.executionRandom);
      }else{
        // Pulling the spray from head down to chest/body as a burst turns into a spray is intentional
        // vertical spray control (never horizontal target tracking).
        if(basePitch<p.sprayAnchor.pitch-.006){
          p.sprayAnchor.pitch=basePitch;
        }
        // Eliminate smooth crosshair tracking mid-spray: only apply slow, imperfect manual spray drag
        // after a human re-assessment delay if the target has displaced noticeably from the spray anchor.
        const reactions=this.skill(p,'reactions',p.skills.mechanics);
        const tracking=this.skill(p,'tracking',p.skills.mechanics);
        if(this.time-p.sprayAnchor.at>=.24+(1-reactions)*.16&&distance(aim,p.sprayAnchor)>.32){
          const drag=.36+tracking*.34;
          p.sprayAnchor.yaw=angle(p.sprayAnchor.yaw+angle(baseYaw-p.sprayAnchor.yaw)*drag);
          p.sprayAnchor.pitch+=(basePitch-p.sprayAnchor.pitch)*drag;
          p.sprayAnchor.x+=(aim.x-p.sprayAnchor.x)*drag;
          p.sprayAnchor.z+=(aim.z-p.sprayAnchor.z)*drag;
          p.sprayAnchor.at=this.time;
        }
      }
      anchorYaw=p.sprayAnchor.yaw;
      anchorPitch=p.sprayAnchor.pitch;
    }else if(!inSpray&&sprayIdx<.25){
      p.sprayAnchor=undefined;
      p.sprayBias=undefined;
    }
    const pull=!bolt&&sprayIdx>=.35
      ?livePredictedSprayPull(p.weapon,sprayIdx,recoilControl,consistency,p.pressure,p.crouch,p.sprayBias)
      :{pitch:0,yaw:0};
    const desiredYaw=angle(anchorYaw-pull.yaw);
    const desiredPitch=clamp(anchorPitch-pull.pitch,-1.25,1.25);
    if(!p.manualAim||p.manualAim.targetId!==aimId){
      // Perception comes first: anchor real-duel perception delay to `p.acquired` so it never double-counts
      // on top of reaction wait, while speculative prefire/known-spot aims still take a real hand delay.
      const antScale=p.anticipatedReadiness?.targetId===aimId?p.anticipatedReadiness.perceptionScale:1;
      const basePerc=p.reaction*(transfer?.3:.92+.08*antScale);
      const isLiveEnemy=aimId===p.target;
      const percDelay=isLiveEnemy?Math.max(.035,p.acquired+basePerc-this.time):Math.max(.035,basePerc);
      p.manualAim=startLiveManualAim(aimId,p.yaw,p.pitch??0,desiredYaw,desiredPitch,this.time,percDelay);
    }
    const scoped=bolt&&p.equipped===p.weapon&&p.scopeState==='scoped';
    if(this.diagnostics.snapAim){
      if(this.time<p.manualAim.nextAdjustAt&&p.manualAim.adjustments===0)return false;
      p.manualAim.adjustments=1;p.yaw=desiredYaw;p.pitch=desiredPitch;return true;
    }
    const step=stepLiveManualAim(p.manualAim,desiredYaw,desiredPitch,this.aimSkills(p),this.time,p.pressure,this.executionRandom,{scoped,mouseSensitivity:p.mouseSensFactor??1,spraying:activeSpray});
    p.yaw=step.yaw;p.pitch=step.pitch;
    if(p.profile){p.motor.trackingSamples++;p.motor.trackingErrorSum+=step.error;}
    const aimHead=head===true||head==='head';
    return liveTriggerReady(step,liveAimTargetSize(d,head),this.skill(p,'precision',p.skills.mechanics),{scoped,scale,inSpray,head:aimHead});
  }
  private recoverSpray(p:Actor,dt:number):void {
    // Transferring a spray to a second enemy keeps the trigger down: the pattern does not reset.
    if(!(this.time<(p.sprayTransferUntil??0)&&p.target))p.sprayIndex=recoverLiveSpray(p.sprayIndex??0,p.weapon,this.time-p.lastShot,dt);
    if((p.sprayIndex??0)<.2&&p.burst===0){p.sprayAnchor=undefined;p.sprayBias=undefined;}
    // View punch display settles back briskly like CS2; it carries no compensation (that happens per shot).
    const decay=Math.exp(-13*dt);
    p.recoil*=decay;p.recoilPitch*=decay;
  }
  private updateDuelAimAndFire(p:Actor,target:Actor,dt:number,allowFire:boolean):void {
    const intendedAim=p.aimPoint??p.contact??p;
    const aim=distance(p,intendedAim)>.01?intendedAim:target;
    const onTarget=this.manualAimAt(p,target,aim);
    if(p.weaponReady>0)p.action='Drawing weapon';
    const blockedByAlly=this.allyBlocksShot(p,target);
    const accurateShot=liveAccurateShotReady(p.weapon,p.speed,p.jump,this.time-p.stillSince,p.crouch,distance(p,target));
    const intentionalMove=p.jump||p.action==='Returning behind cover'||p.action==='Disengaging'||p.action==='Strafing'||p.action==='Crouch-strafing'||p.action==='Clearing the firing lane';
    if(!accurateShot&&!p.reload&&p.weaponReady===0&&!blockedByAlly&&!intentionalMove)p.action=p.speed>.12?'Counter-strafing':'Settling aim';
    // When holding still with a parked crosshair, fire immediately if an enemy walks right into the reticle
    // between discrete visual samples without mutating sampled `aimPoint` or magnetically chasing the body.
    const reticleWalkIn=!onTarget&&p.manualAim?.adjustments===0&&p.speed<.2&&!p.aimPartial&&(()=>{
      const d=Math.max(.3,distance(p,target)),eyeY=(p.crouch?1.08:1.6)+(p.jumpY??0);
      const aimHead=Math.abs((p.sampledHeadY??eyeY)-liveActorHeadY(target))<.06;
      const aimY=p.sampledHeadY??this.map.terrain.groundHeight(target)+1.55;
      return liveTriggerReady(
        {errYaw:angle(p.yaw-heading(p,target)),errPitch:(p.pitch??0)-Math.atan2(aimY-eyeY,d)},
        liveAimTargetSize(d,aimHead),this.skill(p,'precision',p.skills.mechanics),
        {scoped:liveBoltAction(p.weapon)&&p.equipped===p.weapon&&p.scopeState==='scoped',head:aimHead},
      );
    })();
    const activeSprayCommit=!liveBoltAction(p.weapon)&&p.burst>=1&&this.time<(p.shotCommitUntil??0)&&!!p.manualAim&&Math.hypot(p.manualAim.errYaw,p.manualAim.errPitch)<.24;
    const passiveCrosshairHit=(onTarget||reticleWalkIn)&&p.manualAim?.adjustments===0&&p.speed<.2;
    const fireReaction=p.reaction*(this.time<(p.sprayTransferUntil??0)?.6:passiveCrosshairHit?.62:1);
    if(allowFire&&!blockedByAlly&&accurateShot&&p.equipped===p.weapon&&p.weaponReady===0&&p.speed<=liveShotSpeedLimit(p.weapon,this.moveSkill(p),p.crouch)&&p.blinded<.2&&!p.reload&&p.ammo>0&&this.time>=p.nextShot&&this.time-p.acquired>=fireReaction&&(onTarget||reticleWalkIn||activeSprayCommit)){
      this.fire(p,target);
    }
  }
  private updateBombEscape(p:Actor,dt:number):boolean {
    if(!p.bombEscape)return false;
    if(this.bomb.status!=='planted'){p.bombEscape=undefined;return false;}
    p.crouch=false;p.perchGoal=undefined;p.channel=0;p.peek=undefined;p.clearUntil=0;p.retreatUntil=0;
    const clear=distance(p,this.bomb)>=LIVE_C4_RULES.safeDistance;
    // Once clear of the lethal blast radius, release the actor back into normal free play
    // (hunt exit frags, reposition to better cover/off-angles, scavenge, or fight freely).
    if(clear){
      p.bombEscape=undefined;p.escapeCheckAt=this.time+.5;p.nextThink=this.time;
      return false;
    }
    const target=this.actors.find(a=>a.id===p.target&&a.hp>0&&this.visible(p,a,false));
    if(target){this.equip(p,p.weapon);this.turn(p,heading(p,p.aimPoint??target));}
    else this.equip(p,this.time-p.contactAt>1.5?'knife':p.weapon);
    if(p.stuckFor>1.2||!p.path.length&&distance(p,p.bombEscape.point)>.4){const off=this.perchUnder(p)?.approaches[0];p.path=off?[{...off},...this.map.findPath(off,p.bombEscape.point)]:this.map.findPath(p,p.bombEscape.point);p.stuckFor=0;}
    this.move(p,dt,!!target);
    this.updateAiming(p,target);
    if(target&&distance(p,target)<26&&p.ammo>0&&!p.reload&&p.blinded<.2){
      const onTarget=this.manualAimAt(p,target,p.aimPoint??target);
      if(onTarget&&this.time-p.acquired>=p.reaction&&this.time>=p.nextShot&&p.weaponReady===0)this.fire(p,target);
    }
    p.action='Escaping bomb blast';
    p.intent='Take the reachable escape route before detonation; avoid a stalled duel inside the blast';
    return true;
  }

  private explodeBomb(){
    const center={x:this.bomb.x,z:this.bomb.z,level:this.bomb.level};
    this.blasts.push({id:++this.sequence,x:center.x,z:center.z,level:center.level,startedAt:this.time,endsAt:this.time+4.4,radius:LIVE_C4_RULES.radius,kind:'c4'});
    this.audioCues.push({kind:'bombExplode',x:center.x,y:this.map.terrain.groundHeight(center),z:center.z});
    for(const player of this.actors){
      if(player.hp<=0)continue;
      const damage=liveC4Damage(center,player,player.armor,player.crouch,player.jumpY,this.map);
      if(damage<=0)continue;
      player.hp=Math.max(0,player.hp-damage);
      player.armor=Math.max(0,player.armor-damage*.18);
      player.damageAt=this.time;player.channel=0;
      if(player.hp===0){
        releaseActorBlackboard(this.teamBlackboard(player.team),player.id);
        player.deaths++;this.confirmedDeaths.add(player.id);this.corpses.push({id:++this.sequence,playerId:player.id,attacking:player.attacking,at:this.time,x:player.x,z:player.z,level:player.level,y:player.jumpY,yaw:player.yaw,vx:player.vx,vz:player.vz,vy:player.jumpVy,crouch:player.crouch,
          impact:{region:'blast',point:{x:center.x,y:this.map.terrain.groundHeight(center)+.1,z:center.z},direction:{x:Math.sin(heading(center,player)),y:.68,z:Math.cos(heading(center,player))},strength:2.8}});this.endActorMovementOnDeath(player);
        player.impact.unusedUtilityOnDeath+=player.flash+player.smoke+player.incendiary+player.he;
        player.bomb=false;
        this.emit('kill',`C4 blast eliminates ${player.name}`,this.attackTeam,undefined,player.id,false,'bomb');
        if(player.weapon!=='pistol'&&player.weapon!=='usp_s'&&player.weapon!=='glock')this.droppedWeapons.push({id:++this.sequence,weapon:player.weapon,ammo:player.ammo,reserve:player.reserve,x:player.x,z:player.z,level:player.level});
      }
    }
    this.emit('objective',`C4 DETONATED · ${LIVE_C4_RULES.radius} m blast radius`,this.attackTeam);
  }

  private advanceElevation(p:Actor,dt:number){
    // Terrain queries read only the point and its level: small points, not copies of the whole player.
    const at=(level:FpsPoint['level']):FpsPoint=>({x:p.x,z:p.z,level});
    if(p.level==='upper'&&!this.map.terrain.levelAllowed(p)){
      const canalPt=at('canal'),streetPt=at(undefined);
      p.level=this.map.terrain.levelAllowed(canalPt)&&this.map.terrain.groundHeight(canalPt)>=this.map.terrain.groundHeight(streetPt)?'canal':undefined;
    }
    const street=at(undefined),upperGround=this.map.terrain.groundHeight(street);
    if(p.level==='canal'&&p.jump&&p.jumpVy<=0&&upperGround>.5&&p.jumpY>=upperGround-.02&&this.map.terrain.levelAllowed(street))p.level=undefined;
    if(p.level!=='upper'&&p.jump&&p.jumpVy<=0&&this.map.terrain.levelAllowed(at('upper'))){
      const deckH=this.map.terrain.groundHeight(at('upper'));
      if(p.jumpY>=deckH-.02&&deckH>this.map.terrain.groundHeight(p)+.5)p.level='upper';
    }
    p.groundY=p.jump&&p.jumpVy>0?this.map.terrain.groundHeight(p):this.map.supportHeight(p,p.jump&&p.crouch?p.jumpY+.18:p.jumpY);
    // In the air, actorSolids lets the body pass over any low solid as a railing vault (feet 0.16 m up are enough), and
    // a deep one such as a street table can still be under it when it comes down. It lands on that solid, never inside.
    if(p.jump&&p.jumpVy<=0)for(const w of this.map.actorSolids(p,p.groundY,p.crouch?LIVE_CROUCH_BODY_HEIGHT:LIVE_STAND_BODY_HEIGHT))
      if(w.height>p.groundY&&isVaultableRailing(w,p.groundY)&&segmentHitsWall(p,p,w,LIVE_ACTOR_RADIUS-.001))p.groundY=w.height;
    const wasAirborne=p.jump;
    if(p.jump){
      if(p.channel>0)this.cancelObjectiveChannel(p);
      if(p.scopeState==='scoped'||p.scopeState==='raising'){p.scopeState='hip';p.scopeLevel=0;p.scopeUntil=0;p.scopedAt=undefined;}
      if(p.crouch)p.airCrouchTuck=true;
    }
    const state=advanceLiveJump({jump:p.jump,jumpY:p.jumpY,jumpVy:p.jumpVy,groundY:p.groundY},dt);
    if(state.jumpVy>0){
      const bodyHeight=p.crouch?LIVE_CROUCH_BODY_HEIGHT:LIVE_STAND_BODY_HEIGHT,oldHead=p.jumpY+bodyHeight;
      for(const wall of this.map.collisionSolids)if(wall.baseY!==undefined&&wall.baseY>=oldHead-1e-6&&wall.baseY<state.jumpY+bodyHeight
        &&wall.height>wall.baseY&&segmentHitsWall(p,p,wall,LIVE_ACTOR_RADIUS-.001)){
        state.jumpY=Math.max(p.groundY,wall.baseY-bodyHeight-.005);state.jumpVy=0;
      }
    }
    p.jump=state.jump;p.jumpY=state.jumpY;p.jumpVy=state.jumpVy;
    if(wasAirborne&&!p.jump){
      const wasAirCrouched=!!(p.airCrouchTuck||p.crouch);
      p.landRecoveryUntil=this.time+(wasAirCrouched?LIVE_LAND_RECOVERY_CROUCH:LIVE_LAND_RECOVERY_STAND);
      p.airCrouchTuck=false;p.airLaunchVx=undefined;p.airLaunchVz=undefined;
      p.vx*=LIVE_LAND_SPEED_DAMPING;p.vz*=LIVE_LAND_SPEED_DAMPING;p.speed=Math.hypot(p.vx,p.vz);
      const quietLanding=p.crouch||p.speed<=LIVE_WALK_SPEED+.2;
      if(quietLanding){this.audioCues.push({kind:'jump',phase:'landing',x:p.x,y:p.jumpY,level:p.level,surface:this.map.surfaceAt(p,p.jumpY),z:p.z});this.hear(p,6,'footstep');}
      else this.jumpSound(p,'landing');
    }
    if(p.jump)p.stance='jump';
    if(p.jump&&p.jumpVy<0&&p.jumpY-p.groundY<.55&&p.peek?.style==='crouch-swing'){p.crouch=true;p.airCrouchTuck=true;}
  }

  private consumePath(p:Actor,threshold:number):void {
    while(p.path.length){
      const next=p.path[0],dNext=distance(p,next);
      const canCornerCut=p.path.length>1&&!p.jump&&dNext<1.8&&(this.tickNumber+p.slot)%3===0
        &&(next.level??'street')===(p.level??'street')&&(p.path[1].level??'street')===(p.level??'street')
        &&this.map.movementSegmentClear(p,p.path[1])&&!this.activeFireAt(p.path[1],.45)
        &&Math.min(2,nearbyCoverGap(this.map,{x:(p.x+p.path[1].x)*.5,z:(p.z+p.path[1].z)*.5,level:p.level},2))
          <=Math.min(2,nearbyCoverGap(this.map,next,2))+.12;
      if(!canCornerCut&&dNext>=threshold)break;
      // Reaching the corner's radius is insufficient when the following leg
      // still cuts through its wall. Walk to the corner before turning.
      if(!canCornerCut&&p.path.length>1&&dNext>.025&&!p.jump&&(p.path[1].level??'street')===(p.level??'street')&&!this.map.movementSegmentClear(p,p.path[1]))break;
      if((next.level??'street')!==(p.level??'street')){
        if(!this.map.terrain.terrainConnector(p,{x:p.x,z:p.z,level:next.level}))break;
        p.level=next.level;
      }
      p.path.shift();
    }
  }

  /**
   * The round is decided but the clock to the next one is still running, exactly as in a real match:
   * anyone who sees an enemy fights, the winners hunt survivors for exit frags and the losers try to
   * save their guns. Only when no fight is on do players pick up drops.
   */
  private stepPostRoundCombat(player:Actor,dt:number):boolean {
    if(!this.actors.some(a=>a.team!==player.team&&a.hp>0))return false;
    if(player.holsteredPrimary&&this.time-player.lastShot>1.5&&this.time-player.seenAt>1.5)this.restorePrimary(player);
    if(player.profile)this.recoverSpray(player,dt);
    if(this.time-player.lastShot>.55)player.burst=0;
    player.blinded=Math.max(0,player.blinded-dt);
    if(this.time>=player.nextSense){this.perceive(player);player.nextSense=this.time+(player.profile?detailedSenseInterval(player.profile,player.mentalState):.12+(1-player.skills.gameSense)*.18);}
    const target=this.actors.find(t=>t.id===player.target&&t.hp>0);
    this.chooseEquipment(player,target);this.updateAiming(player,target);
    if(target&&this.visible(player,target,false)){
      player.peek=undefined;player.retreatUntil=0;
      tickBt(this.getDuelMicroBt(),{actor:player,target,dt});
      if(player.action==='Engaging')player.action=player.team===this.roundWinner?'Hunting exit frags':'Fighting to save';
      return true;
    }
    if(player.ammo===0&&player.reserve>0&&!player.reload)this.beginReload(player);
    const contact=player.contact&&this.time-player.contactAt<6?player.contact:undefined;
    if(!contact)return false;
    const winner=player.team===this.roundWinner;
    if(winner){
      // Push the last place an enemy was seen or heard, weapon up, at a walk when close.
      if(!player.goal||distance(player.goal,contact)>2||!player.path.length||player.stuckFor>.8){
        player.goal=this.map.safePoint(contact);player.path=this.map.findPath(player,player.goal,this.fires,.9);player.stuckFor=0;
      }
      player.action='Hunting exit frags';
    }else{
      // Break line of sight from the last known enemy and keep the gun for next round.
      if(!player.goal||player.stuckFor>.8||distance(player,player.goal)<.6){
        const cover=this.map.findCover(player,contact,this.actors.filter(a=>a!==player&&a.team===player.team&&a.hp>0),.8);
        const away=heading(contact,player);
        player.goal=cover??this.map.safePoint({x:player.x+Math.sin(away)*8,z:player.z+Math.cos(away)*8,level:player.level});
        player.path=this.map.findPath(player,player.goal,[contact],1,undefined);player.stuckFor=0;
      }
      player.action='Saving — breaking line of sight';
    }
    this.equip(player,player.weapon);
    this.consumePath(player,.38);
    const waypoint=player.path[0];
    if(waypoint){
      const d=distance(player,waypoint)||1,close=distance(player,contact)<14;
      const speed=winner&&close?LIVE_WALK_SPEED:LIVE_RUN_SPEED*.92;
      this.applyMotion(player,{x:(waypoint.x-player.x)/d*speed,z:(waypoint.z-player.z)/d*speed},dt,winner&&close?'walk':'run');
      this.turn(player,winner?heading(player,contact):heading(player,waypoint));
    }else this.applyMotion(player,{x:0,z:0},dt,'hold');
    return true;
  }
  private stepPostRound(dt:number){
    const claimedWeapons=new Set<number>(),claimedKits=new Set<number>(),claimedUtil=new Set<number>();
    const tier=LIVE_WEAPON_TIERS;
    for(const player of this.actors){
      if(player.hp<=0)continue;
      player.channel=0;this.advanceElevation(player,dt);
      if(player.humanControlled&&this.human){
        player.weaponReady=Math.max(0,player.weaponReady-dt);this.recoverSpray(player,dt);
        if(player.reload>0){player.reload=Math.max(0,player.reload-dt);if(player.reload===0){player.ammo+=player.reloadRounds;player.reloadRounds=0;player.reloadSilent=false;}}
        if(player.swingAt!==undefined&&this.time>=player.swingAt){player.swingAt=undefined;if(player.equipped==='knife')this.strikeKnife(player);}
        if(player.throwAt!==undefined&&this.time-player.throwAt>.65){player.throwAt=undefined;player.throwKind=undefined;player.throwStyle=undefined;}
        this.stepControlled(player,dt,true);continue;
      }
      // Draws and reloads run on whether or not an enemy is left to fight; only a ready player can pick things up.
      player.weaponReady=Math.max(0,player.weaponReady-dt);
      if(player.reload>0){player.reload=Math.max(0,player.reload-dt);if(player.reload===0){player.ammo+=player.reloadRounds;player.reloadRounds=0;player.reloadSilent=false;}}
      if(this.stepPostRoundCombat(player,dt))continue;
      player.target=undefined;player.crouch=false;
      if(player.holsteredPrimary)this.restorePrimary(player);
      this.consumePath(player,.38);
      this.recoverDroppedWeapon(player);
      const fire=this.activeFireAt(player,.5,player.jumpY);
      const upgrade=this.droppedWeapons
        .filter(w=>!claimedWeapons.has(w.id)&&this.isWeaponUpgradeFor(player,w)&&!this.activeFireAt(w,.4))
        .sort((a,b)=>(tier[b.weapon]+(player.preferSniper&&b.weapon==='sniper'?1.2:0))-(tier[a.weapon]+(player.preferSniper&&a.weapon==='sniper'?1.2:0))||distance(player,a)-distance(player,b))[0];
      const kitDrop=!upgrade&&!player.attacking&&!player.kit
        ?this.droppedKits.filter(k=>!claimedKits.has(k.id)&&!this.activeFireAt(k,.4)).sort((a,b)=>distance(player,a)-distance(player,b))[0]:undefined;
      const utilDrop=!upgrade&&!kitDrop
        ?this.droppedUtility.filter(u=>!claimedUtil.has(u.id)&&(!u.reservedFor||u.reservedFor===player.id)&&this.time>=(u.airUntil??0)&&canCarryLiveUtility(player,u.kind)&&!this.activeFireAt(u,.4)).sort((a,b)=>distance(player,a)-distance(player,b))[0]:undefined;
      if(fire){
        const esc=this.escapeFirePoint(player,fire,player.goal);
        player.goal=esc;player.path=this.map.findPath(player,esc,this.fires,1);player.action='Escaping molotov fire';
      }else if(upgrade||kitDrop||utilDrop){
        if(upgrade)claimedWeapons.add(upgrade.id);else if(kitDrop)claimedKits.add(kitDrop.id);else if(utilDrop)claimedUtil.add(utilDrop.id);
        const goal=upgrade?{x:upgrade.x,z:upgrade.z,level:upgrade.level}:kitDrop?{x:kitDrop.x,z:kitDrop.z,level:kitDrop.level}:{x:utilDrop!.x,z:utilDrop!.z,level:utilDrop!.level};
        const action=upgrade?`Recovering ${LIVE_WEAPONS[upgrade.weapon].name}`:kitDrop?'Grabbing dropped kit':`Grabbing dropped ${utilDrop!.kind}`;
        if(!player.goal||distance(player.goal,goal)>.35||!player.path.length||player.stuckFor>.8){
          player.goal=goal;player.path=this.map.findPath(player,goal,this.fires,.85);player.stuckFor=0;
        }
        player.action=action;player.postRoamAt=Math.max(player.postRoamAt??0,this.time+.35);
      }else if((!player.path.length||!player.goal||distance(player,player.goal)<.55||player.stuckFor>.9)&&this.time>=(player.postRoamAt??0)){
        const destination=this.map.safePoint({x:player.x+(this.random()-.5)*22,z:player.z+(this.random()-.5)*22,level:player.level});
        player.goal=destination;player.postRoamAt=this.time+1.8+this.random()*1.4;player.action='Celebrating round win';
        player.path=this.map.findPath(player,player.goal,this.fires,.85);
      }
      this.consumePath(player,.38);
      const waypoint=player.path[0];
      // While an opponent lives, stepPostRoundCombat's chooseEquipment owns the weapon: overriding it here put the
      // knife and the gun in turn every time a draw finished, so the gun was never out.
      const contested=this.actors.some(a=>a.team!==player.team&&a.hp>0);
      if(waypoint&&!(!fire&&this.activeFireAt(waypoint,.35))){
        const d=distance(player,waypoint)||1;
        if(!contested)this.equip(player,'knife');
        this.applyMotion(player,{x:(waypoint.x-player.x)/d*LIVE_KNIFE.runSpeed,z:(waypoint.z-player.z)/d*LIVE_KNIFE.runSpeed},dt,'run');
        this.turn(player,heading(player,waypoint));
      }else{
        if(waypoint&&!fire&&this.activeFireAt(waypoint,.35)){player.path=[];player.goal=undefined;}
        if(!contested)this.equip(player,player.weapon);
        this.applyMotion(player,{x:0,z:0},dt,'hold');
      }
      const hadW=this.droppedWeapons.length,hadK=this.droppedKits.length,hadU=this.droppedUtility.length;
      this.recoverDroppedWeapon(player);
      if(!player.attacking&&!player.kit){
        const kitIdx=this.droppedKits.findIndex(k=>this.canInteractPickup(player,k));
        if(kitIdx>=0){this.droppedKits.splice(kitIdx,1);player.kit=true;this.emit('economy',`${player.name} recovered a defuse kit`,player.team,player.id);}
      }
      const uIdx=this.droppedUtility.findIndex(u=>(!u.reservedFor||u.reservedFor===player.id)&&this.time>=(u.airUntil??0)&&canCarryLiveUtility(player,u.kind)&&this.canInteractPickup(player,u,u.reservedFor));
      if(uIdx>=0){const [item]=this.droppedUtility.splice(uIdx,1);player[item.kind]++;this.emit('economy',`${player.name} collected a dropped ${item.kind}`,player.team,player.id);}
      if(this.droppedWeapons.length!==hadW||this.droppedKits.length!==hadK||this.droppedUtility.length!==hadU){player.path=[];player.goal=undefined;}
    }
  }

  private recoverDroppedWeapon(player:Actor){
    this.tryScavengeWeapon(player,true);
  }
  private tryScavengeWeapon(player:Actor,post:boolean){
    const tier=LIVE_WEAPON_TIERS;
    const sideWeapon=player.sidearmLoadout?.weapon;
    const isSidearmOnlyUpgrade=(w:DroppedWeapon)=>LIVE_WEAPONS[player.weapon].category!=='pistol'&&LIVE_WEAPONS[w.weapon].category==='pistol'&&!!sideWeapon&&tier[w.weapon]>tier[sideWeapon];
    const pickupIndex=this.droppedWeapons.findIndex(item=>this.canInteractPickup(player,item,item.reservedFor)&&(post||(!item.reservedFor||item.reservedFor===player.id)&&this.time>=(item.airUntil??0)&&!(item.droppedBy===player.id&&this.time-(item.at??0)<2.5))&&this.isWeaponUpgradeFor(player,item));
    if(pickupIndex<0)return;
    const pickup=this.droppedWeapons.splice(pickupIndex,1)[0];
    if(isSidearmOnlyUpgrade(pickup)){
      player.sidearmLoadout={weapon:pickup.weapon,ammo:pickup.ammo,reserve:pickup.reserve};
      this.emit('economy',`${player.name} upgraded sidearm to ${LIVE_WEAPONS[pickup.weapon].name}${post?' after the round':''}`,player.team,player.id,undefined,undefined,pickup.weapon);
      return;
    }
    const old={weapon:player.weapon,ammo:player.ammo,reserve:player.reserve};
    if(LIVE_WEAPONS[old.weapon].category==='pistol'&&LIVE_WEAPONS[pickup.weapon].category!=='pistol')player.sidearmLoadout={...old};
    player.weapon=pickup.weapon;player.ammo=pickup.ammo;player.reserve=pickup.reserve;
    if(LIVE_WEAPONS[player.weapon].category==='pistol')player.sidearmLoadout={weapon:player.weapon,ammo:player.ammo,reserve:player.reserve};
    player.reload=0;player.reloadDuration=0;player.reloadSilent=false;player.reloadRounds=0;this.equip(player,player.weapon);
    if(LIVE_WEAPONS[old.weapon].category!=='pistol')this.droppedWeapons.push({...old,id:++this.sequence,x:player.x,z:player.z,level:player.level,at:this.time,droppedBy:player.id});
    else if(LIVE_WEAPON_TIERS[old.weapon]>1.2&&LIVE_WEAPONS[pickup.weapon].category==='pistol')this.droppedWeapons.push({...old,id:++this.sequence,x:player.x,z:player.z,level:player.level,at:this.time,droppedBy:player.id});
    this.emit('economy',`${player.name} ${post?'recovered':'scavenged'} ${LIVE_WEAPONS[player.weapon].name}${post?' after the round':''}`,player.team,player.id,undefined,undefined,player.weapon);
  }

  private inStepLoop=false;
  private visTickCache=new Map<string,{x:number;y:number;z:number;part:LiveBodyVisionPart}|undefined>();
  private visiblePoint(p:Actor,target:Actor,fov=true):{x:number;y:number;z:number;part:LiveBodyVisionPart}|undefined {
    if(!this.inStepLoop)return this.computeVisiblePoint(p,target,fov);
    const cacheKey=`${p.id}:${target.id}:${fov?1:0}:${p.crouch?1:0}:${p.blinded>.2?1:0}:${target.crouch?1:0}:${Math.round((p.jumpY??0)*20)}:${Math.round((target.jumpY??0)*20)}`;
    if(this.visTickCache.has(cacheKey))return this.visTickCache.get(cacheKey);
    const res=this.computeVisiblePoint(p,target,fov);
    this.visTickCache.set(cacheKey,res);
    if(fov&&res){
      const noFovKey=`${p.id}:${target.id}:0:${p.crouch?1:0}:${p.blinded>.2?1:0}:${target.crouch?1:0}:${Math.round((p.jumpY??0)*20)}:${Math.round((target.jumpY??0)*20)}`;
      this.visTickCache.set(noFovKey,res);
    }
    return res;
  }
  private computeVisiblePoint(p:Actor,target:Actor,fov=true):{x:number;y:number;z:number;part:LiveBodyVisionPart}|undefined {
    if(p.blinded>.2 || distance(p,target)>55)return undefined;
    if(fov && Math.abs(angle(heading(p,target)-p.yaw))>0.82){
      if(this.diagnostics.staticRoles)return undefined;
      const mateEngaging=this.actors.some(a=>a!==p&&a.team===p.team&&a.hp>0&&a.target===target.id&&this.time-a.lastShot<.45&&distance(p,a)<22);
      const periph=canPeripherallyNotice(p,target,{
        awareness:this.skill(p,'awareness',p.skills.gameSense),
        positioning:this.skill(p,'positioning',p.skills.gameSense),
        attentionDebt:p.profile?p.mentalState.attentionDebt:p.exertion*.5,
        now:this.time,
        targetSpeed:target.speed,
        sinceTargetShot:this.time-target.lastShot,
        teammateEngagingTarget:mateEngaging,
        smokes:this.smokes,
      },this.map);
      if(!periph.noticed)return undefined;
    }
    const eyeY=(p.crouch?1.08:1.6)+(p.jumpY??0);
    // Any of ten points on the body's hit volumes, head first: a shoulder past a corner or legs under a gap are
    // seen, as the bullets would find them. A plainly visible body costs one ray.
    const headY=liveActorHeadY(target);
    const eye={x:p.x,y:eyeY,z:p.z};
    const blocker=this.map.sightBlocker(p,target,eyeY,headY);
    const dHead=this.intactDestructibleHit(eye,{x:target.x,y:headY,z:target.z});
    if(!blocker&&!dHead&&!this.smokes.some(s=>liveSmokeOccludes(p,target,eyeY,headY,s,this.time)))
      return {x:target.x,y:headY,z:target.z,part:'head'};
    // A wall that hides the head usually hides the whole body: testing that one solid first is exact and spares
    // a full map query per hidden point.
    for(const point of liveBodyVisionPoints(target).slice(1)){
      if(blocker&&this.map.wallSegmentHit(eye,point,blocker)!==undefined)continue;
      if(this.intactDestructibleHit(eye,point))continue;
      const pt={x:point.x,z:point.z,level:target.level};
      if(this.map.sightline(p,pt,eyeY,point.y)&&!this.smokes.some(s=>liveSmokeOccludes(p,pt,eyeY,point.y,s,this.time)))
        return {x:point.x,y:point.y,z:point.z,part:point.part};
    }
    return undefined;
  }
  private visibleHeldObject(p:Actor,target:Actor):LiveWorldPoint|undefined {
    if(p.blinded>.2)return;
    const eyeY=(p.crouch?1.08:1.6)+p.jumpY,eye={x:p.x,y:eyeY,z:p.z};
    for(const tip of liveHeldObjectVisionPoints(target)){
      if(distance(p,tip)>55||Math.abs(angle(heading(p,tip)-p.yaw))>.82)continue;
      if(this.intactDestructibleHit(eye,tip))continue;
      if(this.map.sightline(p,tip,eyeY,tip.y)&&!this.smokes.some(smoke=>liveSmokeOccludes(p,tip,eyeY,tip.y,smoke,this.time)))return tip;
    }
  }
  private visible(p:Actor,target:Actor,fov=true) {
    return !!this.visiblePoint(p,target,fov);
  }
  /** Deterministic gentle lateral/cover-lip micro-reposition so holding players feel alive instead of frozen in place. */
  private microShiftGoal(p:Actor,anchor:FpsPoint,watch:FpsPoint,radius=1.6,period=4.5):FpsPoint {
    if(!p.holdingSince||this.time-p.holdingSince<1.6||this.inImmediateFight(p)||p.channel>0)return {x:anchor.x,z:anchor.z,level:anchor.level};
    const phase=Math.floor((this.time+p.slot*1.3)/Math.max(2.5,period));
    if(phase%2===0)return {x:anchor.x,z:anchor.z,level:anchor.level};
    const dx=watch.x-anchor.x,dz=watch.z-anchor.z,len=Math.hypot(dx,dz)||1;
    const px=-dz/len,pz=dx/len,sign=(phase+p.slot)%4<2?1:-1;
    const anchorExposed=this.map.sightline(anchor,watch);
    const cand=this.map.safePoint({x:anchor.x+px*sign*radius,z:anchor.z+pz*sign*radius,level:anchor.level});
    // A defender does not shift onto a spot open to more angles than the hold it chose.
    const saferShift=()=>p.attacking||this.bomb.status==='planted'
      ||this.threatDanger(p,cand)<=this.threatDanger(p,anchor)+.15;
    if(this.map.walkable(cand)&&this.map.movementSegmentClear(anchor,cand)&&distance(anchor,cand)>=.6&&(!anchorExposed?!this.map.sightline(cand,watch):true)&&saferShift())return cand;
    return {x:anchor.x,z:anchor.z,level:anchor.level};
  }
  private publicMood(p:Actor):{mood?:LivePlayer['mood']} {
    if ((this.phase === 'post' || this.phase === 'finished') && p.team === this.roundWinner) return {mood:'hyped'};
    if(p.hp<=0)return {mood:'spectating'};
    if(p.blinded>.2)return {mood:'flashed'};
    if(p.headCue&&this.time-p.headCue.at<2&&['kill','headshot'].includes(p.headCue.kind))return {mood:'hyped'};
    if(p.enemyRemaining&&this.actors.filter(a=>a.team===p.team&&a.hp>0).length===1)return {mood:'clutch'};
    if(p.hp<30||this.time-p.damageAt<1||this.scorePressure(p)>.48)return {mood:'stressed'};
    if(p.target)return {mood:'alert'};
    if(p.channel>0||p.crouch)return {mood:'focused'};
    return {mood:'calm'};
  }
  private headCue(p:Actor,kind:NonNullable<LivePlayer['headCue']>['kind']):void {p.headCue={kind,at:this.time};}
  private radio(p:Actor,message:string,force=false,meta?:{replyToName?:string;intentTag?:LiveTeamReport['intentTag']}) {
    if(p.utilityPreparation&&!message.startsWith('IGL')&&/flash|smok|molly|mollying|nading|HE |burn/i.test(message)&&!/^Cancel /.test(message)){
      p.utilityPreparation.radio=message;
      return;
    }
    if(!force&&this.time-(p.radioAt??-100)<3)return;
    // A teammate already said exactly this a moment ago: repeating it adds nothing (calls are not deduplicated
    // here; a repeated call is a decision problem and must stay visible).
    if(!message.startsWith('IGL')&&this.teamReports.some(r=>r.team===p.team&&r.message===message&&this.time-r.at<6))return;
    p.radioAt=this.time;p.radioMessage=message;
    this.teamReports.push({id:++this.sequence,team:p.team,actorId:p.id,name:p.name,at:this.time,message,category:/[Ss]mok|[Ff]lash|[Ff]ire|HE |[Mm]oll/.test(message)?'utility':/[Pp]lant|[Dd]efus|[Dd]evice|[Bb]omb/.test(message)?'objective':/[Cc]ontact|[Ss]een|[Hh]eard|lit |HP/.test(message)?'contact':'plan',confidence:'plan',...(p.hp<=0?{spectating:true}:{}),...(meta?.replyToName?{replyToName:meta.replyToName}:{}),...(meta?.intentTag?{intentTag:meta.intentTag}:{})});
    if(this.teamReports.length>40)this.teamReports.shift();
    this.emit('objective',`${p.name}: "[RADIO] ${message}"`,p.team,p.id);
  }
  private toCommsActor(p:Actor):LiveCommsActorSummary {
    return {id:p.id,name:p.name,team:p.team,attacking:p.attacking,duty:this.duty(p),role:p.role,hp:p.hp,flash:p.flash,smoke:p.smoke,bomb:p.bomb,callout:this.map.callout(p),area:this.map.intelArea(p),x:p.x,z:p.z};
  }
  private emitComms(messages:readonly LiveCommsMessage[],force=false):void {
    for(const m of messages){
      const actor=this.actors.find(a=>a.id===m.actorId);
      if(actor)this.radio(actor,m.message,force,{replyToName:m.replyToName,intentTag:m.intentTag});
    }
  }
  private syncTradePartner(p:Actor,targetPoint:FpsPoint,message:string):void {
    const partner=this.actors.filter(a=>a!==p&&a.team===p.team&&a.hp>0&&!a.bomb&&!a.channel&&a.ammo>0&&!a.reload&&!a.utilityPreparation&&!this.duelCommitted(a))
      .map(a=>({actor:a,value:this.scoreTradeCandidate(a,p,targetPoint,false)})).filter(row=>row.value.shouldRespond)
      .sort((a,b)=>b.value.score-a.value.score||a.actor.slot-b.actor.slot)[0]?.actor;
    this.radio(p,message,true);
    if(!partner)return;
    partner.teamRequest={action:'coordinate',at:this.time};
    partner.watchPoint={...targetPoint};
    partner.contact={...targetPoint};
    partner.contactAt=Math.max(partner.contactAt,this.time-.5);
    partner.nextThink=Math.min(partner.nextThink,this.time+.06);
    this.radio(partner,`Watching your contact ${p.name} — checking a trade route.`);
  }
  private defenseHome(p:Actor):'A'|'B' {
    // A defender moved to cover a site left empty keeps that coverage for the round.
    const covered=p.roundDuty&&p.roundDuty.base===p.role?p.roundDuty.home:undefined;
    if(covered)return covered;
    if(p.position==='CT_ANCHOR_A')return 'A';if(p.position==='CT_ANCHOR_B')return 'B';
    const stack=this.defensePlay.stack;
    if(this.map.id==='spillway'&&!stack&&p.position==='CT_ROTATOR')return 'B';
    const slot=this.ctSlot(p);
    return stack?(slot<this.defensePlay.stackSlots?stack:(stack==='A'?'B':'A')):slot<3?'A':'B';
  }
  /**
   * A defender's place in the setup comes from the assigned CT position (its index in the standard
   * lineup), not from the order the manager listed the roster in: the same five positions always
   * produce the same 3–2 split, stack and pairs.
   */
  /**
   * Lawful contact on a defended site's lane: the site itself, its entries and holds, and the Mid split that
   * leads to it. One identified attacker, two separate sounds, or one confident fresh sound on the site itself
   * contest the lane; one faint or distant sound does not.
   */
  private laneContact(home:'A'|'B',beliefs:readonly ReturnType<typeof liveIntelBeliefs>[number][]):{identified:number;sounds:number;contested:boolean} {
    const tactical=this.tactics,site=this.map.definition.sites[home];
    const lane=[...tactical[home].entries,...tactical[home].holds,tactical.mid.splits[home]];
    const fresh=beliefs.filter(b=>b.certainty>=.35&&b.age<4&&(distance(b,site)<22||lane.some(q=>distance(b,q)<12)));
    const identified=new Set(fresh.filter(b=>b.enemyId).map(b=>b.enemyId)).size;
    const sounds:FpsPoint[]=[];
    for(const b of fresh)if(!b.enemyId&&(b.source==='footstep'||b.source==='gunfire'||b.source==='reload'||b.source==='damage')&&sounds.every(o=>distance(o,b)>4))sounds.push(b);
    const heardOnSite=fresh.some(b=>!b.enemyId&&b.certainty>=.45&&b.age<3&&distance(b,site)<22);
    return {identified,sounds:sounds.length,contested:identified>=1||sounds.length>=2||heardOnSite};
  }
  /**
   * A responder does not abandon a site on a call that the responder's own information contradicts: a
   * contested home lane holds the player (unless fully committed to rotating). A call built only on sounds
   * and utility (the call says "corroborated activity", and the responder has not seen anyone there either)
   * is verified briefly first: longer for players who verify information, shorter for committed rotators
   * and under a caller who tolerates uncertainty. A sighted reinforce gets only a verifier's short look.
   * Firm calls (losses, the device, all located) are followed at once.
   */
  private rotationHesitation(p:Actor,order:LiveInformationOrder,home:'A'|'B',beliefs:readonly ReturnType<typeof liveIntelBeliefs>[number][]):string|undefined {
    if(this.diagnostics.staticRoles||order.firm||!order.site||order.site===home||this.bomb.status==='planted')return undefined;
    const calledSite=order.site;
    if(this.laneContact(home,beliefs).contested&&this.tVal(p,'rotationCommitment')<.75){
      if(p.hesitatedOrder!==order.issuedAt){p.hesitatedOrder=order.issuedAt;this.radio(p,`Still contact on ${home} myself — holding until ${calledSite} is confirmed.`);}
      return `Own contact at ${home} contradicts the call: hold and report`;
    }
    const sightedThere=beliefs.some(b=>b.enemyId&&(b.source==='sight'||b.source==='damage')&&b.age<4&&b.certainty>=.35&&liveIntelArea(b,this.map.intelArea)===calledSite);
    const caller=this.actors.find(a=>a.id===order.callerId&&a.hp>0);
    const callerTolerance=caller?this.tVal(caller,'uncertaintyTolerance'):.5;
    const verifier=this.tVal(p,'informationVerification'),commitment=this.tVal(p,'rotationCommitment');
    // What the call says is lawful team information; only reinforce calls are made on sounds alone.
    const noiseCall=!sightedThere&&order.mode==='reinforce'&&(order.evidence
      ?order.evidence==='noise':!/^(Multiple spotted|Confirmed C4)/.test(order.reason));
    const verify=(noiseCall?.5+verifier*1.3:order.mode==='reinforce'?verifier*.6:0)*(1-commitment*.5)*(1.2-callerTolerance*.6);
    if(this.time<(order.issuedAt??0)+verify){
      if(noiseCall&&p.hesitatedOrder!==order.issuedAt){p.hesitatedOrder=order.issuedAt;this.radio(p,`Only noise on ${calledSite} so far — confirming before I leave ${home}.`);}
      return `Confirm the ${calledSite} call before leaving ${home}`;
    }
    return undefined;
  }
  /**
   * The round job tilts which tactical action a player prefers (decision-only, small next to personality,
   * coaching and the plan): an entry with a trade in range presses, a paired trader coordinates, utility
   * support coordinates, a lurker probes until the main group hits and then presses on that timing, and
   * anchors and AWPers prefer to prepare their hold.
   */
  private dutyActionBias(p:Actor,allies:readonly Actor[],seeing:boolean,executing:boolean):{pressure:number;prepare:number;coordinate:number;probe:number} {
    const bias={pressure:0,prepare:0,coordinate:0,probe:0};
    if(this.diagnostics.staticRoles)return bias;
    const duty=this.duty(p);
    if(duty==='entry'&&p.attacking){
      const tradeReady=allies.some(a=>a!==p&&a.tradeFor===p.id&&distance(a,p)<10);
      bias.pressure+=tradeReady?.18:-.05;
    }else if(duty==='trade'&&p.attacking){
      const entry=p.tradeFor?allies.find(a=>a.id===p.tradeFor):undefined;
      if(entry&&distance(entry,p)<16)bias.coordinate+=.15;
    }else if(duty==='support'){
      if(p.flash+p.smoke+p.incendiary>0&&allies.some(a=>a!==p&&distance(a,p)<14))bias.coordinate+=.12;
    }else if(duty==='lurker'&&p.attacking){
      const breach=executing&&this.informationOrders[p.team].executePhase==='breach';
      if(breach)bias.pressure+=.2;else if(!seeing)bias.probe+=.1;
    }else if(duty==='anchor'||duty==='sniper'){
      bias.prepare+=.12;
    }
    return bias;
  }
  private endActorMovementOnDeath(p: Actor): void {
    p.jump = false;
    p.jumpVy = 0;
    p.airLaunchVx = undefined;
    p.airLaunchVz = undefined;
    p.airCrouchTuck = false;
    p.travelJump = undefined;
    p.vx = 0;
    p.vz = 0;
    p.speed = 0;
    p.action = 'Eliminated';
    const drop = p.vaultDrop;
    if (!drop) return;
    // The corpse is already at the impact point. Put an interrupted vaulter's record on its walkable landing.
    p.vaultDrop = undefined;
    const landing = this.map.safePoint(drop.target);
    p.x = landing.x;
    p.z = landing.z;
    p.level = landing.level;
    p.groundY = this.map.terrain.groundHeight(landing);
    p.jumpY = p.groundY;
  }
  /** Who answers a rotation first: the rotator's job, proactive/sniper rotation, then the closest. */
  private rotationCost(p:Actor,travel:number):number {
    if(this.diagnostics.staticRoles)return travel;
    const awpRot=LIVE_WEAPONS[p.weapon].category==='sniper'?(this.tVal(p,'sniperRotation')-.5)*6:0;
    return travel-(p.position==='CT_ROTATOR'?8:0)-this.tVal(p,'rotationProactivity')*4-awpRot;
  }
  private ctSlot(p:Actor):number {
    const index=p.position?(FPS_CT_POSITIONS as readonly string[]).indexOf(p.position):-1;
    return index>=0?index:p.slot;
  }
  /** Passive, persistent anchors play deep (survive, delay, report); confident ones take the forward hold. */
  private anchorPlaysDeep(p:Actor):boolean {
    if(this.diagnostics.staticRoles)return (this.round+p.slot)%2===0;
    const lean=this.tVal(p,'anchorPersistence')*.35+this.tVal(p,'positionConcealment')*.25
      +(1-fpsBehaviorPreferences(this.identity.players[p.id].personality).initiative)*.25+(1-this.tVal(p,'forwardPositioning'))*.15;
    return parseInt(localHash(`${this.round}:${p.id}:anchor-depth`).slice(0,6),16)/0xffffff<clamp(lean,.15,.85);
  }
  /**
   * An anchor's job is the site, not a 1vN: when the anchor's own information puts clearly more attackers
   * on the site than defenders can contest, the anchor falls back toward the retake side to stay alive,
   * delay and call it, unless persistent enough to keep the angle. Never while an enemy is in view.
   */
  private anchorFallback(p:Actor,allies:readonly Actor[],beliefs:readonly ReturnType<typeof liveIntelBeliefs>[number][]):{point:FpsPoint;intent:string}|undefined {
    if(p.attacking||this.duty(p)!=='anchor'||this.bomb.status==='planted'||p.target||this.diagnostics.staticRoles)return undefined;
    const home=this.defenseHome(p),site=this.map.definition.sites[home];
    if(distance(p,site)>26)return undefined;
    // Commitment evidence the anchor lawfully has: identified attackers, separate anonymous sounds (footsteps,
    // gunfire) and utility landing on his site all count, but anonymous clues are capped.
    const fresh=beliefs.filter(b=>b.certainty>=.35&&b.age<4&&distance(b,site)<22);
    const identified=new Set(fresh.filter(b=>b.enemyId).map(b=>b.enemyId)).size;
    const sounds:FpsPoint[]=[];
    for(const b of fresh)if(!b.enemyId&&(b.source==='footstep'||b.source==='gunfire'||b.source==='reload')&&sounds.every(o=>distance(o,b)>4))sounds.push(b);
    const utility=fresh.filter(b=>b.source==='utility').length;
    const onSite=identified+Math.min(2,sounds.length)+(utility>=2?1:0);
    const defenders=1+allies.filter(a=>a!==p&&distance(a,site)<20).length;
    const keep=this.tVal(p,'anchorPersistence')*.5+(1-this.tVal(p,'retreatTiming'))*.3+fpsBehaviorPreferences(this.identity.players[p.id].personality).initiative*.2;
    const already=p.tacticalChoice?.phase==='anchor-fallback'&&this.time<p.tacticalChoice.until;
    if(!already&&onSite-defenders<(keep>.62?3:2))return undefined;
    const staging=this.tactics[home].retakeStaging;
    const point=already&&p.tacticalChoice?.point?p.tacticalChoice.point:[...staging].sort((a,b)=>distance(p,a)-distance(p,b))[0];
    if(!point)return undefined;
    if(!already){

      if(p.behavior)observeFpsBehavior(p.behavior,'sacrifice',false);
    }
    return {point,intent:`Outnumbered on ${home}: fall back, stay alive and call it for the retake`};
  }
  private openingDefenseAssignment(p:Actor):{point:FpsPoint;intent:string}|undefined {
    if(this.bomb.status==='planted')return undefined;
    const tactical=this.tactics;
    if(this.defensePlay.flexMid&&p.position==='CT_FLEX')
      return {point:tactical.mid.window.hold,intent:this.map.id==='spillway'?'Hold Upper Park & Terrace over Mid; report movement and fall back to HQ A':'Hold the customs window over Mid; report movement and retain the rear exit'};
    if(this.diagnostics.staticRoles&&this.liveElapsed>22)return undefined;
    if(this.defensePlay.anchorGallery&&p.position==='CT_ANCHOR_B')
      return {point:this.map.id==='spillway'?(tactical.B.holds[1]??tactical.B.holds[0]):(tactical.B.holds[3]??tactical.B.holds[0]),intent:this.map.id==='spillway'?'Hold Pumping Station floor crossfire over B Main & Short':'Use the apartment stairs and hold the elevated fountain crossfire'};
    if(this.map.id==='spillway'&&this.defensePlay.rotatorDeck&&p.position==='CT_ROTATOR')
      return {point:tactical.B.holds[0],intent:'Hold Control Deck Heaven over B Site & Short; fast rotate to CT Compound'};
    if(this.defensePlay.aggressivePair) {
      const points:Record<number,FpsPoint>=this.map.id==='fontessa'?{3:{x:17,z:-10},4:{x:23,z:-6}}:{3:tactical.B.entries[0],4:tactical.B.holds[0]};
      const point=points[this.ctSlot(p)];return point?{point,intent:this.map.id==='spillway'?'Aggressive Canal/Short pair — take early lower space, then fall back to B':'Aggressive Banana pair — take the early lane, then fall back to B'}:undefined;
    }
    if(this.defensePlay.midPushPair) {
      const points:Record<number,FpsPoint>={2:tactical.mid.underpass.west,4:tactical.mid.underpass.east};
      const point=points[this.ctSlot(p)];return point?{point,intent:'Mid pair — take brief control, report contact, then rotate'}:undefined;
    }
    return undefined;
  }
  private chooseDefensePosition(p:Actor,home:'A'|'B',allies:Actor[],hold:FpsPoint,planned:FpsPoint,plannedIntent:string,
    response?:{key:string;point:FpsPoint;watch:FpsPoint;intent:string},routeTo=createLiveRoutePlanner(p,[],0,undefined,this.map),territoryRisk=0,
    territoryTrade?:{partnerId:string;points:readonly FpsPoint[]}) {
    const otherHome=home==='A'?'B':'A', tactical=this.tactics;
    const sites=this.map.definition.sites;
    const assessment=assessLiveIntel(p.intel,this.time,this.map.intelArea);
    const record=this.territory[p.team].zones[home==='A'?'A_FORWARD':'B_FORWARD'];
    const team=this.identity.teams[p.team];
    const order=this.informationOrders[p.team];
    const orderedElsewhere=liveOrderActive(order,this.time)&&order.site===otherHome;
    const responder=orderedElsewhere&&!!response&&order.responders.includes(p.id);
    const homeEntries=tactical[home].entries;
    const homeWatch=homeEntries[0]??sites[home];
    const otherWatch=assessment[otherHome].point??tactical[otherHome].entries[0]??sites[otherHome];
    const eye=(p.crouch?1.08:1.6)+p.jumpY;
    const watch=p.aimFocus?.source==='hold'?p.aimFocus.point:homeWatch;
    const watchEye=this.map.terrain.groundHeight(watch)+1.55;
    const watchesHome=this.map.intelArea(watch)===home||homeEntries.some(e=>distance(watch,e)<10);
    // Check whether the defender actually has clear line of sight on their watched angle OR any home entry approach.
    const canReadWatch=p.aimFocus?.source==='hold'&&watchesHome&&this.map.sightline(p,watch,eye,watchEye)
      &&!p.knownSmokes.some(smoke=>liveSmokeOccludes(p,watch,eye,watchEye,smoke,this.time));
    const canReadAnyEntry=!canReadWatch&&homeEntries.some(e=>{
      const eY=this.map.terrain.groundHeight(e)+1.55;
      return this.map.sightline(p,e,eye,eY)&&!p.knownSmokes.some(smoke=>liveSmokeOccludes(p,e,eye,eY,smoke,this.time));
    });
    const canReadLane=canReadWatch||canReadAnyEntry;
    const watchDuration=Math.max(0,this.time-(p.holdingSince??this.time));
    const facingFactor=canReadWatch?Math.max(0,Math.cos(angle(heading(p,watch)-p.yaw))):canReadAnyEntry?.75:0;
    const observedQuiet=canReadLane?(1-Math.exp(-watchDuration/7.5))*facingFactor:0;
    const reportedClear=Math.exp(-Math.max(0,this.time-record.clearedAt)/12);
    // Lawful uncertainty of unchecked home lanes: a lane nobody has checked stays uncertain; checked lanes decay smoothly.
    const grid=this.influenceGrid(p.team);
    const laneUncertainties=homeEntries.map(e=>sampleInfluenceUncertainty(grid,e,this.time));
    const avgLaneUncertainty=laneUncertainties.length?laneUncertainties.reduce((s,u)=>s+u,0)/laneUncertainties.length:1;
    const localPressure=clamp(assessment[home].strength,0,1);
    const clearConfidence=Math.max(observedQuiet,reportedClear)*(1-localPressure);
    const uncheckedUncertainty=clamp(Math.min(1-clearConfidence*.65,avgLaneUncertainty*(1-observedQuiet*.45)),0,1);
    const oppositeIntel=assessment[otherHome];
    const calledPressure=orderedElsewhere?clamp(order.strength??0,0,1):0;
    const otherPressure=clamp(Math.max(oppositeIntel.strength,assessment.Mid.strength*.38,calledPressure*.91)
      +.16*Math.min(1,oppositeIntel.confirmed/2)+(oppositeIntel.corroborated?.1:0)
      +(orderedElsewhere&&order.evidence==='device'?.5:0),0,1);
    const coverage=allies.reduce((total,mate)=>total+(mate===p?0:
      Math.exp(-distance(mate,sites[home])/11)*Math.exp(-distance(this.knownGoal(p,mate)??mate,sites[home])/15)),0);
    const support=allies.reduce((total,mate)=>total+(mate===p?0:Math.exp(-distance(mate,sites[otherHome])/12)),0);
    // Whether teammates mean to guard the home site (their goals), so a map-control job can leave it.
    const guardIntent=clamp(allies.reduce((total,mate)=>total+(mate===p?0:Math.exp(-distance(this.knownGoal(p,mate)??mate,sites[home])/12)),0),0,1);
    const commitment=p.target?Math.exp(-Math.max(0,this.time-p.seenAt)/.65):0;
    const scores=evaluateLiveLanePosition({
      localPressure,otherPressure,clearConfidence,
      uncheckedUncertainty,
      watchedQuietSeconds:canReadLane?watchDuration:0,
      coverage:clamp(coverage,0,1),commitment,discipline:team.plan.structure,
      initiative:this.tVal(p,'forwardPositioning'),support:clamp(support,0,1),
      orderWeight:orderedElsewhere?(responder?1:.35):0,
      travelCost:clamp(distance(p,sites[otherHome])/50,0,1),
    });
    const opening=this.openingDefenseAssignment(p);
    const openingValue=2.45*Math.exp(-this.liveElapsed/5.5)*(1-.7*otherPressure);
    const belief=this.tacticalBeliefFor(p),plays=liveTacticalPlays(this.map,p,belief);
    const prior=new Map<string,number>();
    const add=(key:string,kind:LiveTacticalPlay['kind'],point:FpsPoint,watch:FpsPoint,intent:string,value:number)=>{
      const safe=this.map.walkable(point)?point:this.map.safePoint(point);
      plays.unshift({key,kind,point:safe,watch,intent,area:this.map.intelArea(safe)});
      prior.set(key,value);
    };
    // Holds read from the site's geometry: spots that watch an approach with the fewest other open sides. The two
    // best that no other play already stands near join the pool, and the shortlist grows by as many, so they never
    // push out a play that would otherwise have been considered (a cover player's intercept, say).
    let generated=0;
    liveSiteHolds(this.map,home,this.map.definition.spawns.attackers).forEach((gen,i)=>{
      if(generated>=2||plays.some(play=>(play.point.level??'street')===(gen.point.level??'street')&&distance(play.point,gen.point)<4))return;
      generated++;
      plays.push({key:`hold:gen:${home}:${i}`,kind:'hold',point:{...gen.point},watch:{...gen.watch},
        intent:`Hold the ${home} angle with the fewest open sides`,area:this.map.intelArea(gen.point)});
    });
    const smartKey=`hold:smart:${Math.round(hold.x/3)}:${Math.round(hold.z/3)}`;
    add(smartKey,'hold',hold,watch,`Watch the ${home} approach while it still needs coverage`,scores.hold+.3);
    if(p.tacticalChoice?.phase==='defense'&&this.time<p.tacticalChoice.until&&p.tacticalChoice.key.startsWith('hold:smart:')
      &&p.tacticalChoice.key!==smartKey&&!orderedElsewhere&&p.tacticalChoice.point){
      add(p.tacticalChoice.key,'hold',p.tacticalChoice.point,watch,`Hold the committed ${home} angle`,scores.hold+.26);
    }
    if(p.territoryTask&&p.territoryTask.until>this.time){
      const timing=p.flankTiming?.triggered?.75:0;
      // Priced from what the task is worth (its zone or expansion value) less how far contact risk on it exceeds the
      // player's drive to push (P3 steps 2–3), in place of a flat +1.15 and a hard fall-back switch.
      const taskValue=.6+.5*clamp(p.territoryTask.value??1.1,0,2)-1.5*Math.max(0,territoryRisk);
      add('assigned:territory','assigned',planned,p.territoryTask.watch,plannedIntent,scores.check+taskValue+timing);
      // A paired trader is offered spots around the partner, not placed at a fixed offset (P3 step 3): the trade-ring
      // coverage term, with the partner as `tradeFor`, chooses among them.
      territoryTrade?.points.forEach((pt,i)=>add(`assigned:territory:trade:${i}`,'assigned',pt,p.territoryTask!.watch,plannedIntent,scores.check+taskValue+timing));
    }
    if(response){
      const committedCoverage=order.crossing?.coverId===p.id?1.65*(1-Math.exp(-distance(p,response.point)/18)):0;
      const value=order.crossing?Math.max(scores.check,scores.hold)+1.3+order.strength*1.8+committedCoverage
        :response.key==='assigned:probe'?scores.check+.95:scores.rotate+.9;
      add(response.key,'assigned',response.point,response.watch,response.intent,value);
    }
    if(opening)add('hold:opening','hold',opening.point,opening.point===tactical.mid.window.hold?tactical.mid.window.watch:homeWatch,
      opening.intent,scores.hold+openingValue-.05);
    const initiative=this.tVal(p,'forwardPositioning'),crossfire=this.tVal(p,'crossfirePreference');
    const advantage=Math.tanh((allies.length-belief.remaining)/3);
    const softSave=.8*Math.exp(-this.remaining/18)*Math.max(0,-advantage);
    const homeDuty=(.9+team.plan.structure*.65+.5*localPressure)/(1+coverage*2.2)
      *(1-(responder?.52:.12)*otherPressure)*(1-.55*Math.exp(-this.liveElapsed/5));
    const rotateValue=scores.rotate+otherPressure*(.65+clearConfidence*.95);
    const homeDistance=distance(p,sites[home]);
    const mobilityDuty=this.tVal(p,'opportunityExploitation');
    const angleIsolation=this.tVal(p,'angleIsolation'),flankBias=this.tVal(p,'lurkFlank');
    const baseValue=(play:LiveTacticalPlay)=>{
      const pinned=prior.get(play.key);
      const homeBias=play.area===home?.28:play.area===otherHome?-.18:0;
      const pressure=belief.signal[play.area];
      const quiet=sampleInfluenceUncertainty(grid,play.watch,this.time);
      const values:Record<LiveTacticalPlay['kind'],number>={
        hold:scores.hold+homeBias+.18*crossfire+.3*pressure,
        off_angle:scores.hold-.18+.54*angleIsolation+.35*pressure,
        control:scores.check-.35+.54*initiative+.25*quiet+.36*advantage,
        information:scores.check-.42+homeBias+.42*quiet+.15*pressure+.28*advantage,
        intercept:scores.check-.35+pressure*(.65+.4*advantage)+.36*mobilityDuty,
        split:scores.check-.66+.31*initiative+.6*pressure*advantage,
        fake:scores.check-1.05+.36*initiative,
        anti_flank:scores.hold-.42+.5*flankBias+.29*pressure,
        fallback:scores.hold-.45+.87*(1-p.hp/100)+.35*pressure,
        objective:(play.area===otherHome?rotateValue:scores.hold-.55)-.55+pressure*.48,
        retake:(play.area===otherHome?rotateValue:scores.hold)-.48+.64*pressure,
        save:scores.hold-2.1+softSave,
        assigned:scores.check,
      };
      // The team gave this player the map-control job while others guard the site, so the pull back to the home
      // site weakens for the assigned zone (fully for forward-minded players, partly for passive ones) only as far
      // as teammates mean to guard that site: the last defender there keeps the whole pull.
      const taskRelease=play.key.startsWith('assigned:territory')||play.key==='assigned:response'?clamp(.45+initiative*.45,0,.9)*guardIntent:0;
      const siteProtection=homeDuty*(1-taskRelease)*(Math.exp(-distance(play.point,sites[home])/18)-Math.exp(-homeDistance/18));
      return (pinned??values[play.kind])+siteProtection;
    };
    const respondingRetain=!!response&&(p.tacticalChoice?.key===response.key||responder&&p.tacticalChoice?.key.startsWith('retake:'));
    const retainedKey=p.tacticalChoice?.phase==='defense'&&!p.target&&this.time-p.damageAt>1.2&&(!orderedElsewhere||respondingRetain)
      &&(this.time<p.tacticalChoice.until||p.tacticalChoice.revision===(p.evidenceRevision??0)||(!!p.tacticalChoice.point&&distance(p,p.tacticalChoice.point)>2.5))
      ?p.tacticalChoice.key:undefined;
    const defEarlyWindow=clamp(1-this.liveElapsed/22,0,1);
    const defEarlyCaution=defEarlyWindow*clamp(
      (this.skill(p,'positioning',p.skills.gameSense)*.34+this.skill(p,'utilityExecution',p.skills.teamwork)*.28
        +this.tVal(p,'exposureMinimization')*.38)
      -(this.skill(p,'peeking',p.skills.mechanics)*.25+this.tVal(p,'earlyAggression')*.40+this.tVal(p,'openingPick')*.35)+.14,
      0,1);
    // Marginal team coverage (P3 step 4): the site's generated approaches and plant area, weighted by forecast
    // pressure with a background prior, and how well teammates already watch each from their known spots by their
    // seen facing (positions and facing are seen; goals come through comms). A held play earns what it adds.
    const sight=(a:FpsPoint,b:FpsPoint)=>this.map.sightline(a,b);
    const approaches=[...discoverSiteCorridors(this.map,home).map(c=>c.point),sites[home]].map(point=>({point,
      weight:.25+.75*Math.min(1,belief.pressureAt(point,3)),
      mateWatch:allies.reduce((best,m)=>m===p||m.hp<=0?best:Math.max(best,liveWatchShare(this.knownGoal(p,m)??m,m.yaw,point,sight)),0)}));
    const teamCoverage=(play:LiveTacticalPlay)=>liveMarginalCoverage(approaches,play.point,heading(play.point,play.watch),sight);
    const ranked=rankLiveTacticalPlays(plays,{actor:p,rangeAdvantage:this.rangeAdvantage(p),allies:this.toldMates(p,allies.filter(a=>a!==p)),belief,routeTo,baseValue,teamCoverage,
      remaining:this.remaining,initiative,discipline:team.plan.structure,crossfire,tradeFor:p.tradeFor??territoryTrade?.partnerId,retainedKey,
      // A called response is fully team-priced; a map-control job only while teammates mean to guard the home site.
      committedTravel:play=>play.key.startsWith('assigned:territory')?guardIntent:play.key.startsWith('assigned:')?1:0,positioning:this.skill(p,'positioning',p.skills.gameSense),
      // Threats weighted by the team's lawful forecast, not one fixed origin (P4).
      danger:play=>livePositionDangerWeighted(this.map,play.point,liveThreatWeights(belief.pockets,play.point)).danger,
      knownSmokes:p.knownSmokes,now:this.time,earlyCaution:defEarlyCaution,budget:5+generated+(territoryTrade?.points.length??0)},this.map);
    // Count route commitment once in the selector, decaying smoothly with physical stall and off-site evidence.
    const commitBonus=retainedKey?.88*Math.exp(-Math.max(0,p.stuckFor)/1.5)*(respondingRetain?1:Math.max(.05,1-otherPressure*1.45)):0;
    const chosen=ranked.reduce<typeof ranked[number]|undefined>((best,row)=>{
      const total=row.score+(row.play.key===retainedKey?commitBonus:0);
      const bestTotal=best?best.score+(best.play.key===retainedKey?commitBonus:0):-Infinity;
      return !best||total>bestTotal?row:best;
    },undefined);
    return chosen?.play;
  }
  private postPlantAssignment(p:Actor,site:'A'|'B',planting?:FpsPoint){
    if(p.postAssignment&&p.postAssignment.until>this.time)return p.postAssignment;
    const mates=this.actors.filter(a=>a.team===p.team&&a.hp>0&&a!==p),rank=this.actors.filter(a=>a.team===p.team&&a.hp>0).sort((a,b)=>a.slot-b.slot).findIndex(a=>a===p);
    const recentDeaths=(p.recentDeathSpots??[]).filter(d=>this.round-d.round<=4);
    const plan=planLivePostPlant(p,site,planting??this.bomb,rank,liveIntelBeliefs(p.intel,this.time),mates.flatMap(a=>a.postAssignment?[a.postAssignment.point]:[]),this.skill(p,'positioning',p.skills.gameSense),this.duty(p)==='lurker'||LIVE_WEAPONS[p.weapon].category==='sniper',this.map,undefined,recentDeaths);
    p.postAssignment={...plan,until:this.time+4+(1-this.skill(p,'decisionMaking',p.skills.gameSense))*3};
    this.radio(p,`${planting?'Covering the plant':'Post-plant'}: ${plan.reason}.`);
    return p.postAssignment;
  }
  private postPlantIntent(p:Actor):string {
    if(p.id===this.postPlantPlanterId)return 'Priority 1 — planter holds the close crossfire and stays alive';
    if(this.duty(p)==='anchor')return 'Priority 2 — anchor the assigned site lane; do not chase';
    if(this.duty(p)==='entry'||this.duty(p)==='trade')return 'Priority 3 — hold the trade angle and stop the retake';
    if(this.duty(p)==='support'||p.role==='caller')return 'Priority 4 — delay the retake with utility and cover';
    return 'Priority 5 — hold the flank route; report, do not roam';
  }
  private acknowledge(p:Actor,order:LiveInformationOrder,goal?:FpsPoint) {
    if(order.issuedAt===undefined||p.acknowledgedOrder===order.issuedAt||this.time<(order.readyAt??0))return;
    const destination=order.point??(order.site?this.map.definition.sites[order.site]:undefined);
    if(!p.attacking&&destination&&(!goal||distance(p,goal)<.8||this.map.pathLength(goal,destination)>this.map.pathLength(p,destination)-.5))return;
    p.acknowledgedOrder=order.issuedAt;
    // A responder to a rotation answers the rotation, whatever the usual job.
    const moving=(order.mode==='rotate'||order.mode==='reinforce')&&!!order.site&&order.responders.includes(p.id);
    this.radio(p,`Copy bro, ${moving?`on my way to ${order.site}`:this.duty(p)==='support'?'utility ready for your swing':this.duty(p)==='trade'?'right behind you to trade':this.duty(p)==='anchor'?'holding my site solo, call rotates':'ready to trade and take space'} — ${order.mode==='probe'?'peeking together':order.mode==='execute'?'executing now':order.reason}.`);
  }
  private refreshIntel(p:Actor) {
    if(!p.intelManaged)return;
    const best=strongestLiveIntel(p.intel,p,this.time);
    p.contact=best?{x:best.x,z:best.z,level:best.level}:undefined;p.contactAt=best?.observed??-100;
    p.information=describeLiveIntel(p.intel,p,this.time,this.map.intelArea);
  }
  /** Returns whether the contact changed the actor's memory; an older or duplicate report changes nothing. */
  private observeIntel(p:Actor,contact:LiveIntelContact,share=true):boolean {
    if(contact.enemyId&&this.confirmedDeaths.has(contact.enemyId))return false;
    recordLiveMotion(p.motionSamples,contact,p.id);
    p.intelManaged=true;
    const changed=rememberLiveIntel(p.intel,contact,this.time);
    // Only a delivery that changes what the player knows is new evidence for held choices.
    if(changed&&(contact.via||(contact.source&&contact.source!=='sight')))p.deliveredIntel=(p.deliveredIntel??0)+1;
    this.refreshIntel(p);
    if(contact.weaponHint){
      const oppIsDefending=p.attacking;
      const ownAlive=this.actors.filter(a=>a.team===p.team&&a.hp>0);
      const ownAvg=ownAlive.length?ownAlive.reduce((s,a)=>s+a.cash,0)/ownAlive.length:3500;
      observeEnemyWeapon(this.enemyEconomy[p.team],contact.enemyId??contact.key,contact.weaponHint,oppIsDefending,this.round,ownAvg);
    }
    if(!p.target&&!p.tradeSwing&&(!p.punishWindow||this.time>=p.punishWindow.until)&&contact.key!=='sound:defuse'
      &&(contact.source==='reload'||contact.source==='utility'||(contact.source==='gunfire'&&contact.weaponHint==='sniper'))){
      const pw=evaluateAudioPunishWindow({x:p.x,z:p.z,hp:p.hp,ammo:p.ammo,reload:p.reload,blinded:p.blinded,bomb:p.bomb,weaponCategory:LIVE_WEAPONS[p.weapon].category??'pistol',opportunityBias:this.tVal(p,'opportunityCalling')*.5+this.tVal(p,'earlyAggression')*.5},contact,this.time);
      if(pw){
        p.punishWindow=pw;
        p.nextThink=Math.min(p.nextThink,pw.at+LIVE_FPS_STEP);
        this.radio(p,pw.cue==='reload'?'Heard reload nearby — swinging on timing!':pw.cue==='utility'?'Heard grenade pin — catching him with util out!':'Enemy AWP shot nearby — punishing the bolt window!');
      }
    }
    if(contact.key!=='dropped-bomb'){
      const baseDanger=contact.source==='sight'?.95:contact.source==='damage'?.9:contact.source==='gunfire'?.55:contact.source==='utility'?.45:contact.source==='reload'?.35:.25;
      recordInfluenceDanger(this.influenceGrid(p.team),contact,baseDanger*(share?.55:.45),this.time,1);
    }
    const actualEnemy=contact.source==='sight'&&!contact.via&&contact.enemyId
      ?this.actors.find(a=>a.id===contact.enemyId):undefined;
    const elevated=!!actualEnemy&&actualEnemy.jumpY>this.map.terrain.groundHeight(actualEnemy)+.45;
    recordFpsOpponentPattern(p.patterns,contact,this.round,Math.max(0,this.liveElapsed-(this.time-contact.observed)),this.map.intelArea,elevated);
    if(!share)return changed;
    const interval=contact.source==='sight'?.7:2;
    if(this.time-(p.sentReports.get(contact.key)??-100)<interval)return changed;
    p.sentReports.set(contact.key,this.time);
    this.radio(p,contact.source==='sight'?`Contact ${this.map.callout(contact)} - last seen, checking support.`:`${contact.source==='utility'?'Utility':contact.source==='footstep'?'Footsteps':'Sound'} near ${this.map.callout(contact)} - unconfirmed.`);
    const report=this.teamReports[this.teamReports.length-1];if(report?.actorId===p.id&&report.at===this.time){report.category='contact';report.confidence=contact.source==='sight'?'confirmed':'reported';}
    const communication=this.identity.teams[p.team].chemistry.communication;
    const skill=this.skill(p,'communication',p.skills.teamwork),delay=this.teamCallDelay(p);
    if(p.profile){p.motor.reports++;p.motor.reportDelaySum+=delay;}
    this.reports.push({team:p.team,source:p.id,at:this.time+delay,
      contact:{...contact,confidence:contact.confidence*(.78+skill*.12+communication*.08),uncertainty:contact.uncertainty+.4+(1-skill)}});
    return changed;
  }
  private observablePoint(p:Actor,point:FpsPoint):boolean {
    const eyeY=(p.crouch?1.08:1.6)+(p.jumpY??0),targetY=this.map.terrain.groundHeight(point)+1.6;
    return p.blinded<.2&&distance(p,point)<55&&Math.abs(angle(heading(p,point)-p.yaw))<0.82&&this.map.sightline(p,point,eyeY,targetY)
      &&!this.smokes.some(s=>liveSmokeOccludes(p,point,eyeY,targetY,s,this.time));
  }
  /**
   * A defending site has fallen when defenders died there recently and nobody holds it now. Teammates know
   * where their friends died (kill feed and death calls), so this is lawful information, not a hidden read.
   * A loss is evidence that fades (the attackers move on), and any living defender on the site holds it,
   * whatever the setup assigned: a rotation that has arrived re-holds the site instead of keeping the call.
   */
  /** Decayed defender losses per site this round, and how many living defenders still stand on each site. */
  private defenseLosses(allies:readonly Actor[]):Record<'A'|'B',{deaths:number;pressure:number;holders:number}> {
    const sites=this.map.definition.sites,out={A:{deaths:0,pressure:0,holders:0},B:{deaths:0,pressure:0,holders:0}};
    for(const site of ['A','B'] as const){
      const lost=this.corpses.filter(c=>!c.attacking&&c.at>=this.roundLiveAt&&(this.map.intelArea(c)===site||distance(c,sites[site])<18));
      out[site]={deaths:lost.length,pressure:lost.reduce((sum,c)=>sum+Math.exp(-Math.max(0,this.time-c.at)/LIVE_FALLEN_SITE_MEMORY_SECONDS),0),
        holders:allies.filter(a=>distance(a,sites[site])<LIVE_SITE_HOLD_RADIUS).length};
    }
    return out;
  }
  /**
   * Defenders who answered a move call and now stand on its site cover that site for the rest of the round (as a
   * defender moved to an empty site does). Run while the call is followed and when it is replaced, so the next
   * "hold the setup" holds the site they reached instead of walking them back to the old home. When a new call
   * (`replacedBy`) replaces the move, the responders it does not name finish the move wherever they are: turning
   * back halfway leaves both sites short, and the new call did not ask it of them. A probe moves players too (one checks
   * the crossing, others cover its site), so it counts as a move call.
   */
  private adoptArrivedResponders(order:LiveInformationOrder,players:readonly Actor[],replacedBy?:LiveInformationOrder):void {
    if(!order.site||(order.mode!=='rotate'&&order.mode!=='reinforce'&&order.mode!=='probe')||this.bomb.status==='planted')return;
    const site=this.map.definition.sites[order.site];
    for(const p of players){
      if(p.attacking||p.hp<=0||!order.responders.includes(p.id)||!p.roundDuty||p.roundDuty.base!==p.role)continue;
      const released=!!replacedBy&&!replacedBy.responders.includes(p.id);
      if(this.defenseHome(p)===order.site||(!released&&distance(p,site)>=LIVE_SITE_HOLD_RADIUS))continue;
      p.roundDuty.home=order.site;p.roundDuty.pending=undefined;
    }
  }
  /** 0..1: how recently every remaining attacker was located together on this site (fading once out of sight). */
  private locatedRecency(team:FpsTeamId,site:'A'|'B'):number {
    const memory=this.locatedMemory[team];
    return memory&&memory.round===this.round&&memory.site===site?Math.exp(-Math.max(0,this.time-memory.at)/LIVE_LOCATED_MEMORY_SECONDS):0;
  }
  private fallenAnsweredFor(team:FpsTeamId):{round:number;A:number;B:number} {
    const answered=this.fallenAnswered[team];
    if(answered.round!==this.round)Object.assign(answered,{round:this.round,A:0,B:0});
    return answered;
  }
  /**
   * A site falls when defenders die there and too few are left to hold it. That is an event, answered once:
   * a site emptied later by the team's own rotation is not a new loss, so the call can neither bounce between
   * the sites nor repeat while the rotation it started moves players in and out of range. Fading losses keep
   * informing the evaluator (`siteLosses`), which owns the call between losses.
   */
  private fallenDefenseSite(allies:readonly Actor[]):{site:'A'|'B';deaths:number;pressure:number}|undefined {
    if(!allies.length||allies[0].attacking||this.bomb.status==='planted')return undefined;
    const losses=this.defenseLosses(allies),answered=this.fallenAnsweredFor(allies[0].team);
    let best:{site:'A'|'B';deaths:number;pressure:number}|undefined;
    for(const site of ['A','B'] as const){
      const {deaths,pressure,holders}=losses[site];
      if(deaths<=answered[site])continue;
      const fallen=holders===0&&pressure>=.5||holders<=1&&pressure>=1.4;
      // Defenders still holding the site absorbed this loss: it is not a later event.
      if(!fallen){answered[site]=deaths;continue;}
      if(!best||pressure>best.pressure)best={site,deaths,pressure};
    }
    return best;
  }
  /** Rotate the living defenders onto a fallen site to delay or retake it, keeping one guard only when the other site also shows pressure. */
  private callFallenSiteRotation(p:Actor,allies:Actor[],assessment:Readonly<Record<'A'|'B',{strength:number}>>):boolean {
    const fallen=this.fallenDefenseSite(allies);
    if(!fallen)return false;
    const answer=()=>{this.fallenAnsweredFor(p.team)[fallen.site]=fallen.deaths;};
    // Fresher, stronger evidence on the other site outweighs a fading loss: the full evaluator weighs both
    // instead of the loss pre-empting every other call for the rest of the round.
    const elsewhere=fallen.site==='A'?'B':'A';
    if(assessment[elsewhere].strength>fallen.pressure*.8+assessment[fallen.site].strength)return false;
    const order=this.informationOrders[p.team];
    // One lost anchor (a lurker pick, an early duel) is not an execute: send a measured response and keep
    // the other site. Two losses there, real pressure evidence or the device seen there commit everyone.
    const observedBomb=hasObservedBomb(p.intel,this.time);
    const committed=!!this.diagnostics.staticRoles||fallen.deaths>=2||assessment[fallen.site].strength>=1.6
      ||!!observedBomb&&liveIntelArea(observedBomb,this.map.intelArea)===fallen.site
      ||this.locatedRecency(p.team,fallen.site)>=.5;
    if(order.mode==='rotate'&&order.site===fallen.site&&this.time<order.until&&order.responders.every(id=>allies.some(a=>a.id===id))&&(order.firm||!committed||!!this.diagnostics.staticRoles)){answer();return true;}
    const otherSite=fallen.site==='A'?'B':'A',target=this.map.definition.sites[fallen.site];
    const others=allies.filter(a=>this.defenseHome(a)!==fallen.site||distance(a,target)>=30);
    // Scored as in the responder pool (owner, 2026-12-10): no fixed count or strength threshold decides alone.
    const keepGuard=others.length>=2&&(committed?0:.55)+assessment[otherSite].strength*1.2+(others.length-2)*.15>.45;
    const guard=keepGuard?[...others].sort((a,b)=>Number(this.duty(b)==='anchor')-Number(this.duty(a)==='anchor')||distance(b,target)-distance(a,target)||a.slot-b.slot)[0]:undefined;
    const responders=others.filter(a=>a!==guard&&a.channel===0&&!a.humanControlled).sort((a,b)=>this.rotationCost(a,this.map.pathLength(a,target))-this.rotationCost(b,this.map.pathLength(b,target))||a.slot-b.slot)
      .slice(0,committed?5:2).map(a=>a.id);
    if(!responders.length){answer();return false;}
    answer();
    const changed=!(order.mode==='rotate'&&order.site===fallen.site&&(!!this.diagnostics.staticRoles||!!order.firm===committed));
    const reason=committed?`Lost ${fallen.deaths} on ${fallen.site} — rotate together${guard?`, ${guard.name} keeps ${otherSite}`:''}`
      :`Lost ${fallen.site} — ${responders.length} rotate to delay it, rest hold ${otherSite} until it's confirmed`;
    // The call lasts as long as the walk (as the evaluator's own rotations do), so it does not lapse halfway.
    const walk=Math.max(0,...responders.map(id=>{const a=allies.find(ally=>ally.id===id);return a?this.siteTravelSeconds(a,fallen.site):0;}).filter(Number.isFinite));
    this.adoptArrivedResponders(order,allies);
    // The evaluator's own rotate id: once the loss is answered, the evaluator continues this call (continuity)
    // instead of meeting an order it never made and replacing it.
    this.informationOrders[p.team]={mode:'rotate',lifecycle:'communicated',site:fallen.site,responders,until:this.time+Math.min(18,Math.max(8,Math.ceil(walk+4))),strength:Math.max(assessment[fallen.site].strength,1.5),reason,firm:committed,opportunityId:`rotate:${fallen.site}`,
      // Re-issuing the same rotation keeps the original call (no fresh acknowledgements every 8 s).
      issuedAt:changed?this.time:(order.issuedAt??this.time),callerId:p.id,readyAt:changed?(p.profile?this.time+(1-this.skill(p,'calling',p.skills.leadership))*.6:undefined):order.readyAt};
    if(p.profile){p.motor.commands++;p.motor.commandDelay=(this.informationOrders[p.team].readyAt??this.time)-this.time;}
    for(const ally of allies)if(responders.includes(ally.id)&&!this.duelCommitted(ally)){ally.nextThink=Math.min(ally.nextThink,this.time+.1);ally.peek=undefined;ally.clearUntil=0;}
    if(changed)this.radio(p,`IGL: ${reason}`,true);
    return true;
  }
  /** Lawfully infer where remaining unaccounted opponents are most likely positioned from uncleared space,
   *  observed deaths/contacts, bomb state, and round tendencies — never reading hidden enemy positions. */
  private tacticalBeliefFor(p:Actor):LiveTacticalBelief {
    const team=p.team,planted=this.bomb.status==='planted',deaths=this.confirmedDeaths.size;
    const cached=this.tacticalBeliefs[team];
    if(cached&&this.time<cached.until&&cached.deaths===deaths&&cached.planted===planted)return cached.belief;
    const grid=this.influenceGrid(team);
    const tendency=knownFpsTendency(this.tacticalPatterns[team],this.round,this.map.intelArea);
    const belief=buildLiveTacticalBelief(this.map,{
      now:this.time,remaining:this.knownEnemyCount(team),attackers:p.attacking,roundElapsed:this.liveElapsed,
      clock:planted?this.perceivedBombRemaining(p).remaining:this.remaining,memory:this.tacticalIntel[team],confirmedDeaths:this.confirmedDeaths,
      motion:this.tacticalMotion[team],plantedBomb:planted?this.bomb:undefined,
      observedTendency:tendency?{area:tendency.area,strength:tendency.confidence}:undefined,
      clearedAt:point=>{
        const cleared=this.tacticalClears[team].get(point.level??'street')?.[influenceCellIndex(grid,point)]??-Infinity;
        return cleared>this.roundLiveAt+.25?cleared:-Infinity;
      },
    });
    this.tacticalBeliefs[team]={belief,until:this.time+LIVE_TACTICAL_BELIEF_INTERVAL,deaths,planted};
    return belief;
  }
  private inferRemainingOpponentLocations(p:Actor,allies:readonly Actor[]) {
    const belief=this.tacticalBeliefFor(p),counts={A:0,B:0,Mid:0};
    const peers=allies.filter(a=>a!==p);
    return belief.pockets.map(pocket=>{
      const covered=peers.reduce((best,mate)=>{const told=this.knownGoal(p,mate);return Math.max(best,Math.exp(-distance(mate,pocket.point)/4),
        told?Math.exp(-distance(told,pocket.point)/4)*.6:0);},0);
      const likelihood=pocket.likelihood*(1-.65*covered)*(1-.65*Math.exp(-distance(p,pocket.point)/4));
      return {...pocket,likelihood,reason:pocket.confidence>.15?`Possible crossing near ${pocket.lane}`:`Uncertain coverage near ${pocket.lane}`};
    }).sort((a,b)=>b.likelihood-a.likelihood).filter(c=>counts[c.area]++<3);
  }
  /** Map-generated utility targets for a site (Wave 3, P9 step 3; owner, 2026-12-10): the defender holds surveyed
   *  from the attackers' spawn and the site's generated entry corridors, never authored holds, entries or flash points. */
  private generatedSitePoints(site:'A'|'B'):{holds:FpsPoint[];entries:FpsPoint[]} {
    const holds=liveSiteHolds(this.map,site,this.map.definition.spawns.attackers).map(h=>h.point);
    const corridors=discoverSiteCorridors(this.map,site);
    const entries=(corridors.some(c=>c.purpose==='entry')?corridors.filter(c=>c.purpose==='entry'):corridors).map(c=>c.point);
    return {holds,entries};
  }
  /** The call plan's molotovs and HEs, from the same package value the execute throws with (P9). Throwers are
   *  placed at `from`, the entry they will throw from; cues are the caller's lawful beliefs on the site. */
  private planUtilityPackage(squad:readonly Actor[],site:'A'|'B',caller:Actor|undefined,from:FpsPoint,
    covered:(pt:FpsPoint)=>boolean):{kind:PackageKind;point:FpsPoint}[] {
    const generated=this.generatedSitePoints(site);
    const cues=caller?liveIntelBeliefs(caller.intel,this.time).filter(b=>b.source!=='utility'&&this.map.intelArea(b)===site)
      .map(b=>({point:b as FpsPoint,certainty:b.certainty,age:b.age,radius:b.radius})):[];
    const points=[...cues.map(c=>c.point),...generated.holds].filter((pt,i,all)=>all.findIndex(o=>distance(pt,o)<2)===i&&!covered(pt));
    // Holds the plan's smokes cover are not held: the prior ranks the ones left open.
    const openHolds=generated.holds.filter(h=>!covered(h));
    const ctx:PackageContext={targets:points.map(point=>({point,plannedKinds:[],occupancy:packageRankOccupancy(openHolds.findIndex(h=>distance(h,point)<1))})),
      pockets:caller?this.tacticalBeliefFor(caller).pockets:[],cues,ownEntries:generated.entries,existing:[],age:0,
      clockShare:clamp(this.remaining/115,0,1),fireRadius:LIVE_UTILITY_RULES.fireRadius};
    return choosePackage(ctx,squad.map(a=>({id:a.id,point:from,incendiary:a.incendiary,he:a.he})));
  }
  private buildCallUtilityPlan(
    team:FpsTeamId,
    mode:LiveInformationOrder['mode'],
    site?:'A'|'B',
    allies?:readonly Actor[],
  ):{setPiece:string;utilityPlan:LiveCallUtilityAssignment[]} {
    const squad=allies??this.actors.filter(a=>a.team===team&&a.hp>0);
    const attacking=squad[0]?.attacking??(team===this.attackTeam);
    const targetSite=site??(attacking?this.site:'B');
    const generated=this.generatedSitePoints(targetSite);
    const utilityPlan:LiveCallUtilityAssignment[]=[];
    const caller=this.activeCaller([...squad])??squad[0];
    const threats=caller?liveIntelBeliefs(caller.intel,this.time).filter(b=>b.age<3&&b.certainty>=.4
      &&b.source!=='utility'&&this.map.intelArea(b)===targetSite).sort((a,b)=>b.certainty-a.certainty):[];
    const predicted=caller?this.tacticalBeliefFor(caller).pockets.filter(pocket=>
      pocket.area===targetSite&&pocket.confidence>.14&&generated.holds.some(hold=>distance(hold,pocket.point)<8)).slice(0,2):[];
    const holds=[...threats,...predicted.map(pocket=>pocket.point),...generated.holds].filter((pt,i,all)=>all.findIndex(other=>distance(pt,other)<2)===i);
    // Every recipe checks inventory: an item nobody carries is never planned.
    const has=(kind:'smoke'|'flash'|'incendiary'|'he')=>squad.some(a=>a[kind]>0);
    // Marginal coverage: a hold already behind a planned smoke gains nothing from a burn, a flash or an HE.
    const covered=(pt:FpsPoint)=>utilityPlan.some(u=>(u.kind==='smoke'||u.kind==='incendiary'||u.kind==='he')&&distance(u.target,pt)<4.5);
    const entry=generated.entries[0];
    if(attacking&&mode==='execute'){
      const smokes=has('smoke')?this.executeSmokes(targetSite,caller):[];
      for(const l of smokes.slice(0,squad.reduce((sum,a)=>sum+a.smoke,0))){
        utilityPlan.push({kind:'smoke',target:{...l.target},lineupId:l.id,purpose:'execute_smoke',label:l.name});
      }
      const front=[...squad].filter(a=>!a.bomb).sort((a,b)=>distance(a,this.map.definition.sites[targetSite])-distance(b,this.map.definition.sites[targetSite]))[0];
      const entryRef=[...generated.entries].sort((a,b)=>distance(front??caller??a,a)-distance(front??caller??b,b))[0]??this.map.definition.sites[targetSite];
      for(const item of this.planUtilityPackage(squad,targetSite,caller,entryRef,covered)){
        utilityPlan.push(item.kind==='incendiary'?{kind:'incendiary',target:{...item.point},purpose:'corner_burn',label:`Burn ${this.map.callout(item.point)}`}
          :{kind:'he',target:{...item.point},purpose:'choke_he',label:`HE ${this.map.callout(item.point)}`});
      }
      const flashThreats=caller?this.siteFlashThreats(caller,targetSite,entryRef).slice(0,2):[];
      const flashTargets=flashThreats.length?flashThreats:holds.filter(h=>!utilityPlan.some(u=>u.kind==='smoke'&&distance(u.target,h)<4.5)).slice(0,1);
      for(const threat of has('flash')?flashTargets:[]){
        utilityPlan.push({kind:'flash',target:{...threat},watch:entryRef,purpose:'entry_flash',label:`Pop-flash ${this.map.callout(threat)}`});
      }
      return {setPiece:`${targetSite} execute set piece (smokes + molly + pop-flashes)`,utilityPlan};
    }
    if(attacking){
      const openSmoke=this.roundSmokes.find(l=>l.attacking&&l.site===targetSite&&l.phase==='opening')
        ??this.roundSmokes.find(l=>l.attacking&&l.site===targetSite&&l.phase==='execute');
      if(openSmoke&&has('smoke')){
        utilityPlan.push({kind:'smoke',target:{...openSmoke.target},lineupId:openSmoke.id,purpose:'lane_smoke',label:openSmoke.name});
      }
      for(const item of this.planUtilityPackage(squad,targetSite,caller,entry??this.map.definition.sites[targetSite],covered)){
        if(item.kind==='incendiary')utilityPlan.push({kind:'incendiary',target:{...item.point},purpose:'corner_burn',label:`Burn ${this.map.callout(item.point)}`});
      }
      if(entry&&has('flash')){
        utilityPlan.push({kind:'flash',target:{...entry},purpose:'entry_flash',label:`Pop-flash ${this.map.callout(entry)}`});
      }
      const setPiece=mode==='probe'?`${targetSite} paired probe utility`:mode==='rotate'?`Pivot & control ${targetSite}`:`Take ${targetSite} lane control (smoke + molly + flash)`;
      return {setPiece,utilityPlan};
    }
    if(mode==='rotate'||mode==='reinforce'){
      if(entry&&has('smoke'))utilityPlan.push({kind:'smoke',target:{...entry},purpose:'lane_smoke',label:`Delay smoke ${this.map.callout(entry)}`});
      if(entry&&has('flash'))utilityPlan.push({kind:'flash',target:{...entry},purpose:'retake_flash',label:`Support flash ${this.map.callout(entry)}`});
      return {setPiece:`${targetSite} ${mode} delay & retake support`,utilityPlan};
    }
    if(entry&&has('smoke')){
      utilityPlan.push({kind:'smoke',target:{...entry},purpose:'lane_smoke',label:`Delay choke ${this.map.callout(entry)}`});
    }
    const setPiece=this.defenseSetup==='aggressive_banana'?'Aggressive lane contest utility':this.defenseSetup==='mid_push'?'Mid info & control utility':'Default crossfire & delay utility';
    return {setPiece,utilityPlan};
  }
  private iglTakeoverAnnounced:Record<FpsTeamId,boolean>={blue:false,red:false};
  /** The caller's lawful team evidence at the evaluator's last pass (P2); a change answers before the cadence. */
  private opportunityEvidence:Partial<Record<FpsTeamId,string>>={};
  /** Team evidence the caller lawfully holds, as observations rather than decaying values: per area the beliefs held
   *  (a new contact, a contact in a new area, a lost or cleared one) and the opponents confirmed by fresh sight
   *  (a re-sighting at the same place), the device as the team knows it, public alive counts, opponent utility heard
   *  or seen, a heard defuse and pending teammate requests. Never the evaluator's own order. */
  /** Map-generated tactical candidates (owner, 2026-12-10): bots never read authored go-here lists. Smoke grading
   *  (authoritative per CHECK) and movement-region geometry still read the map definition. */
  private get tactics():LiveTacticalProfile { return generatedTacticalProfile(this.map); }
  private teamEvidenceSignature(p:Actor,allies:readonly Actor[],assessment:ReturnType<typeof assessLiveIntel>):string {
    const keys:Record<'A'|'B'|'Mid',string[]>={A:[],B:[],Mid:[]};
    for(const belief of liveIntelBeliefs(p.intel,this.time))keys[liveIntelArea(belief,this.map.intelArea)].push(belief.key);
    const areas=(['A','B','Mid'] as const).map(a=>`${keys[a].sort().join(',')};${assessment[a].confirmed}`).join('/');
    const planted=this.bomb.status==='planted';
    // Attackers know their own device; defenders know a plant (public) or a device they saw.
    const device=p.attacking?this.bomb.status:planted?'planted':hasObservedBomb(p.intel,this.time)?'seen':'unseen';
    const heardDefuse=p.attacking&&planted&&allies.some(a=>a.hp>0&&this.heardBombDefuseActive(a));
    const requests=allies.filter(a=>a.hp>0&&a.teamRequest).length;
    const utility=this.utilitySignals[p.team].filter(s=>s.at<=this.time).length;
    return `${areas}|${device}|${allies.filter(a=>a.hp>0).length}:${this.knownEnemyCount(p.team)}|${utility}|${heardDefuse?1:0}|${requests}`;
  }
  private siteAnchors:Partial<Record<'A'|'B',FpsPoint>>={};
  private travelEstimates=new Map<string,number>();
  /**
   * Static running time to a site's snapped centre, memoised for the match by 1 m cell. The evaluator
   * needs estimates, not routes: exact per-entry and per-plant-spot queries for every player cost
   * 7–13 ms per evaluation (up to 87 ms), almost all of it path smoothing and endpoint checks.
   */
  private siteTravelSeconds(from:FpsPoint,key:'A'|'B'):number {
    const cell=`${Math.round(from.x)},${Math.round(from.z)},${from.level??'street'}>${key}`;
    const saved=this.travelEstimates.get(cell);
    if(saved!==undefined)return saved;
    const anchor=this.siteAnchors[key]??=this.map.safePoint(this.map.definition.sites[key]);
    const seconds=this.map.pathLength(from,anchor)/LIVE_RUN_SPEED;
    if(this.travelEstimates.size>=4096)this.travelEstimates.clear();
    this.travelEstimates.set(cell,seconds);
    return seconds;
  }
  private reassessTacticalOpportunity(p:Actor,allies:Actor[],assessment:ReturnType<typeof assessLiveIntel>):void {
    // A fallen site is a lawful, firm event: it is answered at once, not on the planning cadence.
    if(!p.attacking&&this.bomb.status!=='planted'&&this.callFallenSiteRotation(p,allies,assessment))return;
    // The cadence spaces out routine re-evaluation; any change in the team's lawful evidence (more or fewer opponents
    // seen, corroboration, the device, a death, utility, a heard defuse, a teammate's request) is answered now.
    // A caller still reassessing a plan change finishes that pause first, and evidence that arrived meanwhile
    // still counts afterwards: the signature is stored only when a pass runs.
    const signature=this.teamEvidenceSignature(p,allies,assessment);
    const previous=this.opportunityEvidence[p.team];
    const newEvidence=previous!==undefined&&signature!==previous;
    if(p.planAssessmentAt!==undefined&&this.time<p.planAssessmentAt)return;
    if(this.time<this.nextOpportunityAt[p.team]&&!newEvidence)return;
    this.opportunityEvidence[p.team]=signature;
    this.nextOpportunityAt[p.team]=this.time+1.25;
    const utilityRead=readLiveUtilityPressure(this.utilitySignals[p.team],this.time);
    const order=this.informationOrders[p.team],attacking=p.attacking,planted=this.bomb.status==='planted';
    const site=planted?(this.bomb.site??this.site):this.site,enemyCount=this.knownEnemyCount(p.team);
    const advantage=allies.length-enemyCount;
    const pressurePattern=Math.max(assessment.A.confirmed,assessment.B.confirmed)>=3?'stack'
      :assessment.A.strength>.4&&assessment.B.strength>.4?'split_pressure'
      :assessment.A.strength+assessment.B.strength+assessment.Mid.strength<.4?(Math.max(utilityRead.pressure.A,utilityRead.pressure.B)>=.8?'utility':'quiet'):'contact';
    const context=`${attacking?'t':'ct'}:${planted?'post':'pre'}:${advantage<0?'behind':advantage>0?'ahead':'even'}:${pressurePattern}`;
    const information=assessment.A.identified+assessment.B.identified+assessment.Mid.identified;
    const support=allies.filter(a=>allies.some(b=>a!==b&&distance(a,b)<12)).length/Math.max(1,allies.length);
    const objective=planted?'planted':this.bomb.status;
    const pending=this.opportunityPending[p.team];
    if(pending&&pending.round===this.round&&this.time-pending.at>=4){
      const target=pending.point??this.map.definition.sites[pending.choice.site??site];
      const currentDistance=allies.reduce((sum,a)=>sum+distance(a,target),0)/Math.max(1,allies.length);
      const progress=attacking&&pending.objective==='carried'&&objective==='planted'?1
        :Math.max(0,Math.min(1,(pending.distance-currentDistance)/12));
      const result=observeLiveOpportunity(this.opportunityMemory[p.team],{action:pending.choice.kind,context:pending.context,
        progress,information:Math.max(0,Math.min(1,(information-pending.information)/2)),support:Math.max(0,support-pending.support),
        casualties:Math.max(0,pending.alive-allies.length),elapsedSeconds:this.time-pending.at,
        expectedSeconds:Math.max(4,pending.choice.travelSeconds)});
      const key=result.reward>0?'progress':result.reward<0?'cost':'neutral';
      this.opportunityStats.outcomes[key]=(this.opportunityStats.outcomes[key]??0)+1;
      const record=[...this.opportunityStats.recent].reverse().find(r=>r.team===p.team&&r.at===pending.at);
      if(record)record.outcome=result.reward;
      delete this.opportunityPending[p.team];
    }else if(pending&&pending.round!==this.round)delete this.opportunityPending[p.team];
    const carrier=allies.find(a=>a.bomb),tactical=this.tactics,siteAt=this.map.definition.sites;
    const siteTravel=(actor:Actor,key:'A'|'B')=>this.siteTravelSeconds(actor,key);
    const available=allies.filter(a=>!this.duelCommitted(a)&&!a.channel&&!a.reload&&!a.utilityPreparation&&!a.humanControlled);
    const seenBomb=!attacking?hasObservedBomb(p.intel,this.time):undefined;
    const seenBombArea=seenBomb?this.map.intelArea(seenBomb):undefined;
    if(seenBomb&&!planted&&(seenBombArea==='A'||seenBombArea==='B'))
      this.deviceMemory[p.team]={round:this.round,site:seenBombArea,at:this.time-seenBomb.age,dropped:seenBomb.key==='dropped-bomb'};
    // A device seen on a site is still evidence once the sighting leaves short-term memory: it fades instead of
    // vanishing, so a rotation onto it is not called back the moment the report ages out.
    const recalledBomb=!attacking&&!planted&&!seenBomb&&this.deviceMemory[p.team]?.round===this.round?this.deviceMemory[p.team]:undefined;
    const bombArea=seenBomb?seenBombArea:recalledBomb?.site;
    const bombAge=seenBomb?seenBomb.age:recalledBomb?this.time-recalledBomb.at:undefined;
    const bombDropped=seenBomb?seenBomb.key==='dropped-bomb':!!recalledBomb?.dropped;
    // A carried device can leave with the contact. A reported drop still marks an objective position.
    // A carrier needs seconds of walking to leave a site's area, so the doubt grows on that scale.
    const carryUncertainty=bombAge!==undefined&&!bombDropped?1-Math.exp(-((bombAge/LIVE_CARRY_DOUBT_SECONDS)**2)):0;
    const recallFade=recalledBomb?Math.exp(-Math.max(0,bombAge!-6.5)/LIVE_LOCATED_MEMORY_SECONDS):1;
    const observedBombConfidence=bombAge!==undefined?(1-carryUncertainty/Math.max(1,enemyCount))*recallFade:0;
    // Every remaining attacker located: distinct, fresh (under 1.25 s) and confident sightings only. Older
    // last-seen positions have moved on and cannot release the other site's anchor.
    const beliefs=!attacking?liveIntelBeliefs(p.intel,this.time):[];
    const freshSeen=beliefs.filter(b=>b.enemyId&&b.source==='sight'&&b.age<1.25&&b.certainty>=.6);
    const freshLocated=(['A','B'] as const).find(key=>enemyCount>0
      &&new Set(freshSeen.filter(b=>liveIntelArea(b,this.map.intelArea)===key).map(b=>b.enemyId)).size>=enemyCount);
    if(freshLocated&&!attacking&&!planted)this.locatedMemory[p.team]={round:this.round,site:freshLocated,at:this.time};
    // Opponents all seen on a site a few seconds ago are most likely still there: the memory fades instead of
    // ending when they leave sight, so a collapse onto them is not called back on the next evaluation.
    const remembered=!attacking&&!planted?(['A','B'] as const).find(key=>this.locatedRecency(p.team,key)>=.5):undefined;
    const locatedSite=freshLocated??remembered;
    const committedSite=bombArea==='A'||bombArea==='B'?bombArea:locatedSite;
    const tendency=!attacking&&!planted?knownFpsTendency(p.patterns,this.round,this.map.intelArea):undefined;
    if(tendency&&p.behavior)observeFpsBehavior(p.behavior,'opponentAdjustment',this.tVal(p,'opponentAdaptation')>.35);
    // Who may answer a call on a site. A site's own defenders are already there, and the other site keeps a
    // guard unless the device or every remaining attacker is on the called site and the other side is quiet.
    // Information pairs leave one guard per site with four or more defenders, the other site's guard with
    // fewer, and keep anchors home unless the team is short.
    // Defenders already walking an active move call to a site stay its responders: a reload or a fight on the way
    // does not make the call unanswerable, and the other site's guard is never taken from them.
    const movers=(key:'A'|'B')=>!attacking&&order.site===key&&(order.mode==='rotate'||order.mode==='reinforce')&&this.time<order.until
      ?allies.filter(a=>order.responders.includes(a.id)&&!a.humanControlled):[];
    const guardFor=(key:'A'|'B',exclude?:Actor,busy:readonly Actor[]=[])=>{
      const pool=allies.filter(a=>a!==exclude&&!busy.includes(a));
      return (pool.length?pool:allies.filter(a=>a!==exclude)).sort((a,b)=>
        Number(this.defenseHome(b)===key)-Number(this.defenseHome(a)===key)
        ||Number(this.duty(b)==='anchor')-Number(this.duty(a)==='anchor')
        ||distance(a,siteAt[key])-distance(b,siteAt[key]))[0];
    };
    const responderPool=(key:'A'|'B',kind:'move'|'probe'):Actor[]=>{
      if(attacking)return available.filter(a=>!a.bomb);
      const other=key==='A'?'B':'A',keep:Actor[]=[],walking=kind==='move'?movers(key):[];
      if(kind==='probe'){
        if(allies.length>=4){const a=guardFor('A');keep.push(a,guardFor('B',a));}
        else if(allies.length>=2)keep.push(guardFor(other));
        // A look for information never takes a defender off a rotation still under way to the other site.
        const rotating=movers(other);
        return available.filter(a=>!keep.includes(a)&&!rotating.includes(a)&&(this.duty(a)!=='anchor'||allies.length<=3));
      }
      // The other site's guard is a scored value, not a rule (owner, 2026-12-10): attackers not all located on the
      // called site, evidence at the other site and a bigger team all argue for keeping one there; a device
      // sighting alone does not count as located (it can be a fake carry).
      const keepOtherValue=(locatedSite===key?0:.55)+assessment[other].strength*1.2+(allies.length-2)*.15;
      const keepOther=allies.length>=2&&keepOtherValue>.45;
      if(keepOther)keep.push(guardFor(other,undefined,walking));
      // On a call short of the device or a full location, nobody leaves a site whose own lane the caller still
      // knows to be contested.
      const otherContested=committedSite!==key&&this.laneContact(other,beliefs.length?beliefs:liveIntelBeliefs(p.intel,this.time)).contested;
      const fresh=available.filter(a=>!walking.includes(a)&&!keep.includes(a)&&!(this.defenseHome(a)===key&&distance(a,siteAt[key])<30)
        &&!(otherContested&&this.defenseHome(a)===other));
      return [...walking.filter(a=>!keep.includes(a)),...fresh];
    };
    const sites=(['A','B'] as const).map(key=>{
      const target=this.map.definition.sites[key],entries=tactical[key].entries;
      const near=allies.filter(a=>distance(a,target)<24||entries.some(e=>distance(a,e)<9));
      const ready=near.filter(a=>a.ammo>0&&a.equipped===a.weapon&&a.weaponReady===0&&!a.reload&&!a.channel);
      const travel=[...new Set([...available,...movers(key)])].map(a=>siteTravel(a,key)).sort((a,b)=>a-b);
      const delay=allies.some(a=>a.knownSmokes.some(s=>s.expires>this.time+1&&entries.some(e=>distance(e,s)<s.radius+2)))
        ||this.fires.some(f=>f.expires>this.time+1&&entries.some(e=>distance(e,f)<f.radius+2)&&(f.team===p.team||this.observablePoint(p,f)));
      const split=tactical.mid.splits[key];
      const distinctAttackSectors=new Set(available.filter(a=>distance(a,target)<32&&Number.isFinite(siteTravel(a,key))).map(a=>{
        const b=Math.atan2(a.x-target.x,a.z-target.z);
        return ((Math.floor(((b+Math.PI)/(Math.PI*2))*8)%8)+8)%8;
      }));
      const separate=(available.some(a=>!a.bomb&&distance(a,split)<12&&Number.isFinite(siteTravel(a,key))
        &&near.filter(b=>b!==a).length>=2&&near.some(b=>b!==a&&distance(a,b)>8)))
        ||(distinctAttackSectors.size>=2&&available.length>=3);
      return {site:key,near:near.length,supported:ready.some(a=>near.some(b=>a!==b&&distance(a,b)<12)),
        ready:ready.length,travelSeconds:travel[Math.min(1,travel.length-1)]??Infinity,
        carrierSeconds:carrier?siteTravel(carrier,key):Infinity,splitReady:separate,
        utility:near.reduce((sum,a)=>sum+a.smoke+a.flash+a.incendiary+a.he,0),
        uncertainty:this.territory[p.team].zones[key==='A'?'A_FORWARD':'B_FORWARD'].status==='cleared'?.2:.8,
        delayed:delay,defenders:allies.filter(a=>distance(a,target)<LIVE_SITE_HOLD_RADIUS).length,
        availableResponders:responderPool(key,'move').filter(a=>Number.isFinite(siteTravel(a,key))).length,
        probeResponders:responderPool(key,'probe').filter(a=>Number.isFinite(siteTravel(a,key))).length};
    });
    const defuse=!attacking&&planted?this.designatedDefuser(allies):undefined;
    const currentId=order.opportunityId??(order.mode==='execute'?`execute:${order.site??site}`:undefined);
    const exploit=this.timing[p.team].exploitWindow;
    const plan=this.identity.teams[p.team].plan;
    // Three or more rounds down, a comeback-minded caller presses harder.
    const comeback=this.score[other(p.team)]-this.score[p.team]>=3?(this.tVal(p,'comebackCalling')-.45)*.35:0;
    const pendingPivot=this.commsState.pendingPivotSite[p.team];
    const priorBonus:Partial<Record<string,number>>={};
    if(pendingPivot&&this.time<pendingPivot.until)priorBonus[`rotate:${pendingPivot.site}`]=(priorBonus[`rotate:${pendingPivot.site}`]??0)+.35;
    if(this.playbookExecution&&!planted){
      const idealSite=this.protocol.site;
      if(attacking){
        if(this.tacticArchetype==='split_a'||this.tacticArchetype==='split_b')priorBonus[`split:${idealSite}`]=.25;
        else if(this.tacticArchetype==='rush_a'||this.tacticArchetype==='rush_b')priorBonus[`contact:${idealSite}`]=.22;
        // A fake archetype is a prior for the fake option, not a schedule (P6); its conversion follows the response.
        else if(this.tacticArchetype==='fake_execute')priorBonus['fake']=.25;
      }else if(this.defenseSetup==='retake_setup'){
        priorBonus['reinforce']=.18;
      }
    }
    const forecast=this.tacticalBeliefFor(p);
    // P6: a rotation the team lawfully reads toward the site its fake is selling is the fake's response.
    const fakeLog=this.fakeHistory[p.team],soldSite=attacking?this.fakeSite:undefined;
    if(attacking&&!planted&&fakeLog.open&&soldSite){
      const read=forecast.rotations.find(r=>r.area===soldSite);
      if(read){
        fakeLog.open.best=Math.max(fakeLog.open.best,read.confidence);
        if(this.playbookExecution&&read.confidence>=.3)noteAttackMilestone(this.playbookExecution,'fake_response',this.liveElapsed);
      }
    }
    const crossings=attacking||planted?[]:forecast.rotations.flatMap(read=>{
      const site=read.area==='Mid'?(read.fromArea==='B'?'A':'B'):read.area;
      const opposite=site==='A'?'B':'A';
      const byArrival=(actors:Actor[],where:'A'|'B')=>[...actors].sort((a,b)=>siteTravel(a,where)-siteTravel(b,where)
        ||Number(this.defenseHome(b)===where)-Number(this.defenseHome(a)===where)||a.slot-b.slot);
      // Reserve the defender who can actually get to the other plant site first. Roster home is only a tie-breaker.
      const guard=allies.length>1?byArrival(allies,opposite)[0]:undefined;
      const movers=available.filter(a=>a!==guard);
      const coverPool=byArrival(movers.filter(a=>Number.isFinite(siteTravel(a,site))),site);
      const first=movers.map(actor=>{
        const eta=liveTacticalTravelSeconds(this.map,actor,read.point),cover=coverPool.find(a=>a!==actor);
        return {actor,eta,cover,cost:eta+(cover?siteTravel(cover,site)*.55:0)};
      }).filter(route=>Number.isFinite(route.eta)).sort((a,b)=>a.cost-b.cost||a.actor.slot-b.actor.slot)[0];
      if(!first)return [];
      const coverageGap=Math.min(1,Math.min(...allies.map(a=>siteTravel(a,site)))/6);
      return [{site,id:`probe:crossing:${read.area}:${site}`,read,travelSeconds:first.eta,coverageGap,
        supported:!!first.cover,lead:first.actor,cover:first.cover,guard}];
    });
    const result=evaluateLiveTacticalOpportunities({attacking,planted,bombCarried:this.bomb.status==='carried',
      bombSite:planted?site:undefined,observedBombSite:bombArea==='A'||bombArea==='B'?bombArea:undefined,observedBombConfidence,observedBombAge:bombAge,
      currentSite:site,remaining:planted?this.perceivedBombRemaining(p).remaining:this.remaining,alive:allies.length,enemies:enemyCount,
      assessment,sites,forecast,crossings,midControlled:this.territory[p.team].zones.MID_CONTROL.status==='cleared',
      recentLosses:this.roundSiteKills[p.team],exploitSite:exploit&&this.time<exploit.closesAt?exploit.site:undefined,
      defuseSeconds:defuse?.seconds,activeDefuse:allies.some(a=>a.channel>0),
      quietSeconds:Math.min(this.liveElapsed,this.time-Math.max(this.roundLiveAt,...p.intel.contacts.map(c=>c.observed))),
      current:currentId?{id:currentId,age:this.time-(order.issuedAt??this.time),active:this.time<order.until,
        participantsAvailable:order.responders.every(id=>allies.some(a=>a.id===id))}:undefined,
      allLocatedSite:!attacking?freshLocated:undefined,
      locatedRecency:!attacking&&!planted?{A:this.locatedRecency(p.team,'A'),B:this.locatedRecency(p.team,'B')}:undefined,
      siteLosses:!attacking&&!planted?(losses=>({A:losses.A.pressure,B:losses.B.pressure}))(this.defenseLosses(allies)):undefined,
      utilityPressure:utilityRead.pressure,
      utilityKinds:{A:describeLiveUtility(utilityRead.kinds.A),B:describeLiveUtility(utilityRead.kinds.B),Mid:describeLiveUtility(utilityRead.kinds.Mid)},
      gearValueRatio:(!attacking&&planted||attacking&&!planted)&&allies.length
        ?Math.min(1.25,allies.reduce((sum,a)=>sum+LIVE_WEAPONS[a.weapon].cost,0)/allies.length/3000):undefined,
      roundStakes:(()=>{
        const target=this.round<=30?16:19+3*Math.floor((this.round-31)/6);
        const lastOfHalf=this.round===15||this.round===30||(this.round>30&&(this.round-30)%3===0);
        return (this.round===1||this.round===16||lastOfHalf||this.score[other(p.team)]>=target-1)?2.2:1;
      })(),
      retakeDistance:!attacking&&planted&&allies.length?allies.reduce((sum,a)=>sum+distance(a,this.bomb),0)/allies.length:undefined,
      probeReady:this.time>=this.nextInformationProbe[p.team]||order.mode==='probe'&&this.time<order.until,
      plantSeconds:LIVE_PLANT_RULES.seconds,paired:support,
      fakeResponsiveness:attacking&&!planted?(fakeLog.answered+.5)/(fakeLog.tried+1):undefined,
      fakeUtilityCost:attacking&&!planted?(this.utilityReserveValue(p,'smoke')+this.utilityReserveValue(p,'flash'))*.5:undefined,
      tendencySite:tendency?.area==='A'||tendency?.area==='B'?tendency.area:undefined,
      identity:{aggression:clamp(plan.aggression+comeback,0,1),structure:plan.structure,
        adaptation:this.tVal(p,'midroundAdaptation'),information:this.tVal(p,'informationDemand'),
        patience:this.tVal(p,'contactCalling'),economy:plan.economy,
        rotation:this.tVal(p,'rotationCalling'),uncertainty:this.tVal(p,'uncertaintyTolerance'),
        advantageProtection:this.tVal(p,'numericalAdvantageProtection'),lateRound:this.tVal(p,'lateRoundCalling'),
        timeManagement:this.tVal(p,'timeManagement'),saveCalling:this.tVal(p,'saveCalling'),
        regroup:this.tVal(p,'regroupPreference'),risk:this.tVal(p,'riskCalling'),deception:this.tVal(p,'fakeCalling')},
      priorSite:this.protocol.site,priorKind:attacking?(this.tacticArchetype.startsWith('rush')?'contact':this.tacticArchetype.startsWith('split')?'split':'probe'):'contain',
      priorBonus,
      learnedPrior:kind=>liveOpportunityPrior(this.opportunityMemory[p.team],kind,context)});
    const choice=result.selected,stats=this.opportunityStats;
    const crossing=crossings.find(candidate=>candidate.id===choice.id);
    stats.evaluations++;
    stats.selected[choice.id]=(stats.selected[choice.id]??0)+1;
    for(const candidate of result.candidates)if(candidate.rejection)stats.rejected[candidate.rejection]=(stats.rejected[candidate.rejection]??0)+1;
    const record={at:this.time,team:p.team,selected:choice.id,reason:choice.reason,candidates:result.candidates,
      travelSeconds:choice.travelSeconds,coordinationSeconds:0};
    stats.recent.push(record);
    if(stats.recent.length>32)stats.recent.shift();
    if(!this.opportunityPending[p.team]){
      const point=crossing?.read.point,target=point??this.map.definition.sites[choice.site??site];
      this.opportunityPending[p.team]={choice,point,context,at:this.time,round:this.round,alive:allies.length,
        information,distance:allies.reduce((sum,a)=>sum+distance(a,target),0)/Math.max(1,allies.length),objective,support};
    }
    const respondersAlive=order.responders.every(id=>allies.some(a=>a.id===id))
      &&(!order.crossing?.guardId||allies.some(a=>a.id===order.crossing?.guardId));
    if(choice.id===currentId&&this.time<order.until&&respondersAlive||choice.kind==='continue'){
      if(planted&&choice.kind==='save'&&choice.id===currentId)order.until=Math.max(order.until,this.time+10);
      p.planAssessmentAt=undefined;return;
    }
    const targetSite=choice.site??site,target=this.map.definition.sites[targetSite];
    // A decisive caller gets the call out faster; the leadership skill sets the base delay.
    const readyAt=this.time+Math.max(.15,(1-this.skill(p,'calling',p.skills.leadership))*.8*(1.25-this.tVal(p,'decisiveCalling')*.45));
    const label=crossing?'Check crossing':`${LIVE_OPPORTUNITY_LABELS[choice.kind]}${choice.site?` ${choice.site}`:''}`;
    if(planted){
      const changed=order.opportunityId!==choice.id;
      order.opportunityId=choice.id;order.issuedAt=this.time;order.callerId=p.id;
      order.until=this.time+(choice.kind==='save'?16:12);
      order.readyAt=changed?(choice.kind==='save'?this.time+.15:readyAt):Math.min(order.readyAt??this.time,this.time);
      order.reason=choice.reason;order.site=targetSite;
      if(!attacking){
        if(choice.kind==='retake'){
          const slack=this.perceivedBombRemaining(p).remaining-(defuse?.seconds??10);
          order.mode='execute';
          order.responders=allies.map(a=>a.id);
          if(changed||!order.retakePlan)order.retakePlan=this.planRetakeStructure(p,allies,targetSite,defuse?.seconds??10,defuse?.id);
          if(changed||!order.retakePhase){
            order.retakePhase=allies.length>=2&&enemyCount>0&&slack>8.5?'regroup':'breach';
            order.phaseAt=this.time;
            order.retakeHitAt=undefined;
            order.lifecycle=order.retakePhase==='breach'?'executing':'communicated';
          }
        }else if(choice.kind==='save'){
          order.mode='hold';
          order.retakePhase=undefined;order.retakePlan=undefined;
          order.retakeHitAt=undefined;
          order.responders=[];
        }
      }
      // A changed post-plant call (retake or save, a new structure) replaces every member's held choice: each one
      // ends with its reason recorded (P8.2, P18), as an abandoned execute does. Players in a committed duel keep it.
      if(changed&&!attacking){
        for(const ally of allies){
          if(ally.tacticalChoice&&!this.duelCommitted(ally)){this.endTacticalChoice(ally,'order');ally.nextThink=Math.min(ally.nextThink,this.time);}
        }
      }
      // Plant confirmation is objective news, not the first retake instruction.  Always announce a changed
      // retake call once so IGL comms and the broadcast HUD receive the regroup/utility/breach briefing.
      if(changed&&!attacking){
        const phaseNote=choice.kind==='retake'&&order.retakePhase==='regroup'?'stage together before hitting':choice.reason;
        this.radio(p,`IGL: ${label} — ${phaseNote}`,true);
      }
      return;
    }
    // The same call, still wanted after it lapsed, is extended in place: no restarted execute sequence,
    // fresh acknowledgements or new pauses. Lost participants get a fresh call instead.
    if(choice.id===currentId&&respondersAlive&&!crossing){
      order.until=this.time+(order.mode==='execute'?10:6);order.reason=choice.reason;
      return;
    }
    // Abandoning a running execute stops it at once ("hold, wait"), and the replacement plan follows a
    // personal reassessment: how quickly the caller lets go depends on personality, adaptation and
    // decisiveness (callers with a skill profile only).
    // Moving the attack to the other site is the same kind of decision and takes the same reassessment.
    const abandoning=attacking&&order.mode==='execute'&&!!currentId&&choice.id!==currentId&&this.time<order.until;
    const moving=attacking&&!!choice.site&&choice.site!==this.site&&choice.kind!=='probe'&&choice.kind!=='fake';
    if(abandoning){
      this.headCue(p,'cancel');this.radio(p,`Cancel the ${order.site??this.site} execute — reassessing.`,true);
      for(const ally of allies){
        if(ally.behavior)observeFpsBehavior(ally.behavior,'failedExecuteAdjustment',this.tVal(ally,'failedExecuteAdjustment')>.45);
        if(!this.duelCommitted(ally)){this.endTacticalChoice(ally,'order');ally.nextThink=this.time;}
      }
    }
    if((abandoning||moving)&&p.profile){
      if(p.planAssessmentAt===undefined){
        const delay=Math.max(.08,.35*(.18+(1-fpsBehaviorPreferences(this.identity.players[p.id].personality).reassessment)
          *(1.65-this.tVal(p,'midroundAdaptation')*.5))*(1.2-this.tVal(p,'decisiveCalling')*.4));
        p.planAssessmentAt=this.time+delay;p.motor.planAssessmentDelay=delay;p.motor.planAssessments++;
      }
      if(this.time<p.planAssessmentAt){
        // The paused order carries no plan id, so the next evaluation issues a fresh call (even a re-hit).
        if(abandoning){
          order.mode='recheck';order.lifecycle='evaluating';order.opportunityId=undefined;
          order.until=p.planAssessmentAt+.2;order.reason='Hold — reassessing the execute';
        }
        this.nextOpportunityAt[p.team]=p.planAssessmentAt;
        return;
      }
    }
    p.planAssessmentAt=undefined;
    const isAttack=attacking&&['contact','execute','split'].includes(choice.kind);
    const mode:LiveInformationOrder['mode']=isAttack?'execute':choice.kind==='contain'||choice.kind==='save'?'hold'
      :choice.kind==='regroup'?'recheck':choice.kind==='rotate'?'rotate':choice.kind==='reinforce'?'reinforce':'probe';
    let responders=allies.map(a=>a.id),point:FpsPoint|undefined;
    if(attacking&&choice.kind==='regroup')point=this.chooseRegroupPoint(p,allies,targetSite);
    if(crossing){
      responders=[crossing.lead.id,...(crossing.cover?[crossing.cover.id]:[])];
      point=crossing.read.point;
    }else if(mode==='probe'||!attacking&&(mode==='rotate'||mode==='reinforce')){
      const pool=responderPool(targetSite,mode==='probe'?'probe':'move');
      const count=mode==='probe'?(attacking||allies.length>2?2:1):mode==='reinforce'?1:Math.max(1,pool.length);
      // CT movers answer by rotation cost (the rotator's job and rotation tendencies); an AWP is a last pick
      // for an information pair.
      const cost=(a:Actor)=>!attacking&&mode!=='probe'?this.rotationCost(a,siteTravel(a,targetSite)*LIVE_RUN_SPEED)
        :siteTravel(a,targetSite)+(mode==='probe'&&this.duty(a)==='sniper'?1.5:0);
      responders=[...pool].filter(a=>Number.isFinite(siteTravel(a,targetSite)))
        .sort((a,b)=>cost(a)-cost(b)||a.slot-b.slot)
        .slice(0,count).map(a=>a.id);
      // A CT information pair goes where the remaining attackers lawfully could be.
      const inferred=!attacking&&mode==='probe'&&!assessment[targetSite].point
        ?this.inferRemainingOpponentLocations(p,allies).find(c=>c.area===targetSite):undefined;
      point=assessment[targetSite].point??inferred?.point??tactical[targetSite].entries[0]??target;
    }
    // An information pair walks; its call lasts until the farther one can arrive (at most 18 s), then
    // pauses before the next pair (as the fixed rules did).
    const probeWalk=crossing?crossing.travelSeconds*LIVE_RUN_SPEED/LIVE_WALK_SPEED:mode==='probe'&&point?Math.max(0,...responders.map(id=>{
      const a=allies.find(ally=>ally.id===id);return a?this.map.pathLength(a,point!):0;
    }).filter(Number.isFinite))/LIVE_WALK_SPEED:0;
    const travelDuration=Math.min(18,Math.max(8,Math.ceil((choice.travelSeconds||6)+4)));
    const duration=isAttack?18:choice.kind==='save'?12:mode==='probe'?Math.min(18,5+probeWalk):(mode==='rotate'||mode==='reinforce')?travelDuration:6;
    if(mode==='probe')this.nextInformationProbe[p.team]=this.time+duration+8;
    if(mode==='hold')responders=[];
    if(attacking&&targetSite!==this.site&&choice.kind!=='fake'){
      this.site=targetSite;this.planCommit=this.liveElapsed;this.protocol.site=targetSite;
      this.protocol.phase='default';this.protocol.phaseAt=this.time;
      // A redirect clears each free player's local plan and refreshes entry/trader pairing so the trade pair
      // stays glued through the site switch instead of drifting apart.
      for(let i=0;i<allies.length;i++){
        const ally=allies[i];if(this.duelCommitted(ally))continue;
        ally.peek=undefined;this.movementLearner(ally.team)?.close(ally.id);ally.aimFocus=undefined;
        ally.probeGoal=undefined;ally.probeVisited.clear();
        if(ally.follow){ally.follow=undefined;ally.commitmentEnd={kind:'follow',reason:'order',at:this.time};}
        if(ally.tacticalChoice?.phase==='approach')this.endTacticalChoice(ally,'order');
      }
      this.refreshRoundDuties(p.team,true);
    }
    const set=crossing?{setPiece:'Check the crossing with site cover',utilityPlan:[]}:this.buildCallUtilityPlan(p.team,mode,targetSite,allies);
    const evidence:LiveInformationOrder['evidence']=attacking?undefined:bombArea===targetSite?'device'
      :locatedSite===targetSite?'located':assessment[targetSite].identified>=2||assessment[targetSite].confirmed>=1?'sighted':'noise';
    const next:LiveInformationOrder={mode,site:targetSite,responders,point,until:this.time+duration,
      strength:crossing?.read.confidence??assessment[targetSite].strength,reason:choice.reason,issuedAt:this.time,callerId:p.id,readyAt,
      lifecycle:'communicated',opportunityId:choice.id,...set,evidence,
      crossing:crossing?{watch:crossing.read.fromPoint,coverId:crossing.cover?.id,guardId:crossing.guard?.id}:undefined,
      firm:!crossing&&!attacking&&(bombArea===targetSite||locatedSite===targetSite||assessment[targetSite].confirmed>=3)};
    if(isAttack){
      next.executePhase='regroup';next.phaseAt=this.time;
      next.entryId=allies.filter(a=>!a.bomb&&!a.humanControlled).sort((a,b)=>Number(this.duty(b)==='entry')-Number(this.duty(a)==='entry')||distance(a,target)-distance(b,target))[0]?.id;
      next.executeStyle=choice.kind==='contact'?'contact':choice.kind==='split'?'staged':'prepared';
      next.executeReason=choice.reason;
      if(choice.kind==='split'){
        const split=tactical.mid.splits[targetSite];
        const runner=available.filter(a=>!a.bomb&&a.id!==next.entryId&&this.duty(a)!=='trade'
          &&distance(a,split)<12&&!a.smokeLineupId)
          .sort((a,b)=>distance(a,split)-distance(b,split))[0];
        next.midSplitId=runner?.id;
      }
      this.roundOrderObservation.firstExecuteSeconds??=this.liveElapsed;
    }
    record.coordinationSeconds=readyAt-this.time;
    if(order.opportunityId&&order.opportunityId!==choice.id&&this.time<order.until)stats.interruptions++;
    if(!attacking)this.adoptArrivedResponders(order,allies,next);
    if(attacking&&(choice.kind==='fake'||order.opportunityId?.startsWith('fake:')))this.closeFake(p.team);
    if(choice.kind==='fake'){
      // The sellers' utility is scored from this call's value (P6), and the fake's response is logged until it closes.
      next.strength=Math.max(0,choice.score-2)/2;
      this.fakeHistory[p.team].open={site:targetSite,best:0};
      if(this.playbookExecution)this.playbookExecution.fakeSite=targetSite;
    }
    this.informationOrders[p.team]=next;
    if(choice.kind==='regroup')this.roundSiteKills[p.team]=0;
    if(p.profile){p.motor.commands++;p.motor.commandDelay=readyAt-this.time;}
    for(const ally of allies)if(!this.duelCommitted(ally)&&!ally.channel){
      if(responders.includes(ally.id)||ally.id===crossing?.guard?.id){
        this.endTacticalChoice(ally,'order');ally.nextThink=Math.min(ally.nextThink,readyAt);
      }
    }
    // Holding the setup is the default, not a call worth the radio; a save is.
    if(mode!=='hold'||choice.kind==='save')this.radio(p,`IGL: ${label} — ${choice.reason}`,true);
  }
  private callFromInformation(p:Actor,allies:Actor[]) {
    const assessment=p.profile?interpretFpsInformation(p.profile,p.intel,this.time,this.map.intelArea):assessLiveIntel(p.intel,this.time,this.map.intelArea),order=this.informationOrders[p.team];
    // Designated IGLs remain on team comms even when eliminated, so an active call is never wiped just because
    // the IGL died. Only bind `callerId` cleanly to the active caller.
    if(!order.callerId)order.callerId=p.id;
    else if(order.callerId!==p.id&&p.role==='caller')order.callerId=p.id;
    if(!this.diagnostics.staticRoles&&!this.diagnostics.fixedTactics){
      this.reassessTacticalOpportunity(p,allies,assessment);
      return;
    }
    const adapt=this.tVal(p,'midroundAdaptation'),rotCall=this.tVal(p,'rotationCalling'),uncert=this.tVal(p,'uncertaintyTolerance');
    const decisive=this.tVal(p,'decisiveCalling'),commIntensity=this.tVal(p,'communicationIntensity'),conflictRes=this.tVal(p,'conflictResolution');
    const contactCall=this.tVal(p,'contactCalling'),lateRoundCall=this.tVal(p,'lateRoundCalling'),tempoSwitch=this.tVal(p,'tempoSwitching');
    const timeMgmt=this.tVal(p,'timeManagement'),numAdvProt=this.tVal(p,'numericalAdvantageProtection'),comebackCall=this.tVal(p,'comebackCalling');
    const balancedUtil=this.tVal(p,'balancedUtilization'),delegation=this.tVal(p,'delegation');
    const scoreDeficit=this.score[other(p.team)]-this.score[p.team];
    const comebackBoost=scoreDeficit>=3?(comebackCall-.45)*.35:0;
    const callReadyDelay=(base:number)=>p.profile?this.time+Math.max(.08,(1-this.skill(p,'calling',p.skills.leadership))*base*(1.25-decisive*.45)):undefined;
    if(p.attacking){
      const alternate=this.site==='A'?'B':'A',pressure=assessment[this.site];
      const callerAlive=p.hp>0?p:undefined;
      if(callerAlive&&(this.inImmediateFight(callerAlive)||this.tVal(callerAlive,'consultativeCalling')>.56||delegation>.62)
        &&assessment[alternate].confirmed===0&&pressure.confirmed>=2&&(this.tVal(callerAlive,'secondaryCallerTrust')>.52||delegation>.64||this.inImmediateFight(callerAlive))){
        const suggester=allies.find(a=>a!==callerAlive&&(this.tVal(a,'midroundInitiative')>.6||this.duty(a)==='lurker'||this.duty(a)==='support')&&!this.inImmediateFight(a));
        if(suggester&&this.time>=(order.until-12)&&order.mode!=='rotate'){
          this.radio(suggester,`${alternate} looks thin — we can pivot off this pressure!`);
          p.planAssessmentAt=Math.min(p.planAssessmentAt??this.time,this.time+.2);
        }
      }
      const blocked=pressure.confirmed>=2&&pressure.strength>assessment[alternate].strength+1.25-rotCall*.35-(conflictRes-.5)*.25+(1-this.skill(p,'informationReading',p.skills.gameSense))*.5;
      const lostEntry=this.roundSiteKills[p.team]>=2;
      if(order.mode==='execute'&&liveOrderActive(order,this.time)){
        if(!blocked&&!lostEntry)return;
        order.mode='recheck';order.lifecycle='evaluating';order.until=this.time+Math.max(.6,1.1-decisive*.4);order.reason='New contact or entry losses; reassess the execute';
        for(const ally of allies){
          if(ally.behavior)observeFpsBehavior(ally.behavior,'failedExecuteAdjustment',this.tVal(ally,'failedExecuteAdjustment')>.45);
          if(!this.duelCommitted(ally)){this.endTacticalChoice(ally,'order');ally.nextThink=this.time;}
        }
      }
      if(p.profile){
        if(blocked||lostEntry){if(p.planAssessmentAt===undefined){const delay=Math.max(.08,.35*(.18+(1-fpsBehaviorPreferences(this.identity.players[p.id].personality).reassessment)*(1.65-adapt*.5))*(1.2-decisive*.4));p.planAssessmentAt=this.time+delay;p.motor.planAssessmentDelay=delay;p.motor.planAssessments++;}
          if(this.time<p.planAssessmentAt)return;
        }else p.planAssessmentAt=undefined;
      }
      let redirect=false;
      if(this.bomb.status==='carried'&&this.liveElapsed>15&&this.liveElapsed-this.planCommit>(16-adapt*4-comebackBoost*6)&&(blocked||lostEntry)){
        const alternative=assessment[alternate],carrier=allies.find(a=>a.bomb);
        // An entry loss is a reason to reassess, not evidence that the other site is open.
        const lessPressure=alternative.confirmed<pressure.confirmed||alternative.strength+.45-(conflictRes-.5)*.2<pressure.strength
          ||(lostEntry&&alternative.confirmed<2&&alternative.strength<=pressure.strength+.25);
        if(carrier&&lessPressure){
          const travel=allies.map(a=>this.map.pathLength(a,this.map.definition.sites[alternate])/LIVE_RUN_SPEED).sort((a,b)=>a-b);
          const carrierSeconds=this.map.pathLength(carrier,this.map.definition.sites[alternate])/LIVE_RUN_SPEED;
          const regroupSeconds=travel[Math.min(1,travel.length-1)]??Infinity;
          const clockBuffer=6+timeMgmt*5;
          redirect=this.remaining>Math.max(18+timeMgmt*4,Math.max(carrierSeconds,regroupSeconds)+LIVE_PLANT_RULES.seconds+clockBuffer);
        }
      }
      if(redirect){
        const reason=lostEntry?`Entry losses at ${this.site}; regroup toward ${alternate}`:`${pressure.identified} last seen ${this.site}; redirect toward ${alternate}`;
        this.site=alternate;this.planCommit=this.liveElapsed;this.roundSiteKills[p.team]=0;
        this.protocol.site=this.site;this.protocol.phase='default';this.protocol.phaseAt=this.time;
        for(let i=0;i<allies.length;i++){const ally=allies[i];if(this.duelCommitted(ally))continue;ally.peek=undefined;this.movementLearner(ally.team)?.close(ally.id);ally.aimFocus=undefined;ally.probeGoal=undefined;ally.probeVisited.clear();ally.nextThink=Math.min(ally.nextThink,this.time+i*LIVE_FPS_STEP);}
        const set=this.buildCallUtilityPlan(p.team,'rotate',alternate,allies);
        this.informationOrders[p.team]={mode:'rotate',lifecycle:'communicated',site:alternate,responders:allies.map(a=>a.id),until:this.time+6,strength:pressure.strength,reason,issuedAt:this.time,callerId:p.id,readyAt:callReadyDelay(.8),setPiece:set.setPiece,utilityPlan:set.utilityPlan};
        if(p.profile){p.motor.commands++;p.motor.commandDelay=(this.informationOrders[p.team].readyAt??this.time)-this.time;}
        this.radio(p,`IGL: ${reason}`,true);
      }else if(this.time>=order.until){
        const siteTactical=this.tactics[this.site];
        const nearSite=allies.filter(a=>distance(a,this.map.definition.sites[this.site])<26
          ||siteTactical.entries.some(e=>distance(a,e)<10)).length;
        // Use an advantage instead of waiting for fights: two up, or the information window spent with the
        // clock running, is a reason to go (the regroup phase brings the team together first).
        const advantage=allies.length-this.knownEnemyCount(p.team);
        const exploit=this.timing[p.team].exploitWindow;
        const exploitActive=!!exploit&&this.time<exploit.closesAt&&this.bomb.status==='carried'&&this.remaining>18;
        if(exploitActive&&exploit!.site!==this.site){
          const carrier=allies.find(a=>a.bomb);
          const rotPathLen=carrier?this.map.pathLength(carrier,this.map.definition.sites[exploit!.site])/LIVE_RUN_SPEED:99;
          if(this.remaining>rotPathLen+LIVE_PLANT_RULES.seconds+7){
            this.site=exploit!.site;this.planCommit=this.liveElapsed;this.protocol.site=this.site;
          }
        }
        const exploitSameSite=!!exploit&&this.time<exploit.closesAt&&exploit.site===this.site&&this.bomb.status==='carried'&&this.remaining>18;
        const altConfirmed=assessment[alternate].confirmed;
        const siteThinInferred=altConfirmed>=2&&pressure.confirmed===0;
        const infoDemand=this.tVal(p,'informationDemand'),teamProt=this.tVal(p,'teamProtection'),tempo=this.tVal(p,'tempoControl');
        const tempoSwing=(this.round%2===0?1:-1)*(tempoSwitch-.5)*8;
        const infoSpent=this.liveElapsed>=(42-adapt*8+(infoDemand-.5)*7-(tempo-.5)*6+(lateRoundCall-.5)*12+tempoSwing-comebackBoost*10)&&this.remaining>24+timeMgmt*6;
        const lateClockCommit=this.remaining<=26+timeMgmt*8&&nearSite>=1;
        const entryActor=allies.find(a=>!a.bomb&&this.duty(a)==='entry');
        const entrySupported=!entryActor||allies.some(a=>a!==entryActor&&distance(a,entryActor)<15);
        // Track 8 Man-Advantage discipline: when up a man with clock remaining, pair up into a trade-ball rather than donating solo 1v1s.
        const protectAdv=advantage>=1&&(numAdvProt>.45||!entrySupported)&&!entrySupported&&this.remaining>28;
        const holdForProtection=(protectAdv||(teamProt>.58&&!entrySupported&&this.liveElapsed<48&&this.remaining>32&&advantage<=0&&nearSite<Math.min(2,allies.length)));
        if(!holdForProtection&&nearSite<Math.min(2,allies.length)&&pressure.identified===0&&assessment[alternate].identified===0&&this.liveElapsed>=14&&this.liveElapsed<36&&this.time>=this.nextInformationProbe[p.team]&&infoDemand>.54&&allies.length>=4){
          const probeEntry=siteTactical.entries[0]??this.map.definition.sites[this.site];
          const scouts=allies.filter(a=>!a.bomb&&!a.target&&a.hp>=55).sort((a,b)=>distance(a,probeEntry)-distance(b,probeEntry)).slice(0,2);
          if(scouts.length>=2){
            const set=this.buildCallUtilityPlan(p.team,'probe',this.site,allies);
            this.informationOrders[p.team]={mode:'probe',lifecycle:'communicated',responders:scouts.map(a=>a.id),point:{...probeEntry},until:this.time+5.5,strength:0,reason:`Probe ${this.site} choke together for information before committing`,issuedAt:this.time,callerId:p.id,readyAt:callReadyDelay(.6),setPiece:set.setPiece,utilityPlan:set.utilityPlan};
            this.nextInformationProbe[p.team]=this.time+9;
            this.radio(p,`IGL: Check ${this.site} with a paired peek + utility first — get info before we commit!`,true);
            return;
          }
        }
        const committed=!holdForProtection&&(nearSite>=Math.min(2,allies.length)||(exploitSameSite&&nearSite>=1)||(advantage>=2&&this.remaining>22)||(infoSpent&&nearSite>=1)||lateClockCommit||(siteThinInferred&&nearSite>=1&&this.remaining>20));
        if(committed&&(pressure.confirmed<3||this.remaining<30||advantage>0||comebackBoost>.08)&&this.bomb.status==='carried'){
          const quietContact=contactCall>.64&&siteThinInferred&&this.remaining>25;
          const reason=quietContact?`Quiet contact take on ${this.site} — walk up together, trade the first fight`
            :`Work ${this.site} together - entry takes space, support flashes, trade follows`;
          const entryOrder=[...allies].sort((a,b)=>{
            const bal=balancedUtil>.62?((a.kills-b.kills)*.08):0;
            return (Number(this.duty(b)==='entry')-Number(this.duty(a)==='entry'))
              ||(this.skill(b,'peeking',b.skills.mechanics)-this.skill(a,'peeking',a.skills.mechanics)+bal);
          });
          const set=this.buildCallUtilityPlan(p.team,'execute',this.site,allies);
          this.informationOrders[p.team]={mode:'execute',lifecycle:'proposed',site:this.site,responders:allies.map(a=>a.id),until:this.time+18,strength:pressure.strength,reason,executePhase:quietContact?'breach':'regroup',phaseAt:this.time,smokesSent:0,flashSent:false,mollySent:false,entryId:entryOrder.find(a=>!a.bomb)?.id,
            issuedAt:this.time,callerId:p.id,readyAt:callReadyDelay(.8),setPiece:set.setPiece,utilityPlan:set.utilityPlan};
          this.roundOrderObservation.firstExecuteSeconds??=this.liveElapsed;
          this.radio(p,quietContact?`IGL: Contact ${this.site} — save utility until first contact, stay tight!`:`IGL: ${set.setPiece} — smoke chokes, molly corners, flash for entry!`,true);return;
        }
        order.reason=holdForProtection?`Pair up with ${entryActor!.name} before committing to ${this.site}`:assessment[this.site].identified>0?`${assessment[this.site].identified} last seen ${this.site}; work the known angles`:'No confirmed stack — gather information before committing';
      }
      return;
    }
    if(this.bomb.status==='planted')return;
    if(this.callFallenSiteRotation(p,allies,assessment))return;
    const tendency=knownFpsTendency(p.patterns,this.round,this.map.intelArea);
    if(tendency&&p.behavior)observeFpsBehavior(p.behavior,'opponentAdjustment',this.tVal(p,'opponentAdaptation')>.35);
    // Up in numbers (from lawfully confirmed deaths), defenders go and find the attackers instead of waiting:
    // a scout and a trader push the inferred area while the sites stay guarded as far as numbers allow.
    const enemiesLeft=this.knownEnemyCount(p.team),advantage=allies.length-enemiesLeft;
    // Track 8 Man-Advantage discipline: up >= 2 CTs with 2+ attackers left & bomb not dropped -> hold paired crossfires (3v1/4v1 still sends a 2-man trade sweep).
    const holdAdvantagePair=advantage>=2&&enemiesLeft>=2&&this.bomb.status!=='dropped';
    const pushForInfo=!holdAdvantagePair&&advantage>=1&&enemiesLeft>=1&&allies.length>=2&&this.remaining>25;
    const pressureSum=assessment.A.strength+assessment.B.strength+assessment.Mid.strength;
    // Known roughly but not seen lately: up in numbers, go and find them again rather than wait on old reports.
    // A fresh confident sighting is never "quiet" (the collapse/reinforce calls below handle it).
    const beliefsNow=pushForInfo?liveIntelBeliefs(p.intel,this.time):[];
    const freshContact=beliefsNow.some(b=>b.age<3.5&&b.certainty>=.5);
    const quiet=pressureSum<.45||pushForInfo&&!freshContact&&pressureSum<.45+.35*Math.min(2,advantage);
    const staleLead=pushForInfo&&!freshContact
      ?beliefsNow.filter(b=>b.certainty>=.2).sort((a,b)=>b.certainty-a.certainty)[0]:undefined;
    const seeking=quiet||!!staleLead;
    const staleOrder=!!staleLead&&(order.mode==='reinforce'||order.mode==='watch'||order.mode==='hold')&&this.time-(order.issuedAt??-100)>6;
    if(order.mode==='probe'&&this.time<order.until&&seeking&&order.responders.every(id=>allies.some(a=>a.id===id)))return;
    const inferredEnemy=staleLead&&!quiet?{point:{x:staleLead.x,z:staleLead.z,level:staleLead.level} as FpsPoint,area:liveIntelArea(staleLead,this.map.intelArea)}
      :quiet?this.inferRemainingOpponentLocations(p,allies)[0]:undefined;
    if(seeking&&(!order.site||this.time>=order.until||staleOrder)&&this.liveElapsed>=8&&this.time>=this.nextInformationProbe[p.team]&&(allies.length>=4||pushForInfo)&&enemiesLeft>=1){
      const area=inferredEnemy&&(inferredEnemy.area==='A'||inferredEnemy.area==='B'||pushForInfo&&inferredEnemy.area==='Mid')?inferredEnemy.area
        :tendency?.area==='A'?'B':tendency?.area==='B'?'A':this.probeArgmax(p,['A','B'] as const,x=>assessment[x].strength+(this.tacticalBeliefFor(p).signal[x]??0)*.5);
      const probeSite=area==='Mid'?this.probeArgmax(p,['A','B'] as const,x=>assessment[x].strength+(this.tacticalBeliefFor(p).signal[x]??0)*.5):area;
      const probeEntries=this.tactics[probeSite].entries;
      let point:FpsPoint=inferredEnemy&&inferredEnemy.area===area?inferredEnemy.point:probeEntries[this.probeArgmax(p,probeEntries.map((_,i)=>i),i=>-distance(p,probeEntries[i])/10)];
      // Guards: one per site with four or more; with three, the site away from the push; with two, the other player.
      const guardFor=(site:'A'|'B',pool:Actor[])=>pool.filter(a=>this.defenseHome(a)===site).sort((a,b)=>Number(this.duty(b)==='anchor')-Number(this.duty(a)==='anchor')||a.slot-b.slot)[0]
        ??[...pool].sort((a,b)=>distance(a,this.map.definition.sites[site])-distance(b,this.map.definition.sites[site]))[0];
      const reserved=new Set<string>();
      const guardSites:('A'|'B')[]=allies.length>=4?['A','B']:allies.length===3?[area==='A'?'B':area==='B'?'A':distance(point,this.map.definition.sites.A)<distance(point,this.map.definition.sites.B)?'B':'A']:[];
      for(const site of guardSites){const guard=guardFor(site,allies.filter(a=>!reserved.has(a.id)));if(guard)reserved.add(guard.id);}
      if(allies.length===2){const stay=[...allies].sort((a,b)=>Number(this.duty(b)==='anchor')-Number(this.duty(a)==='anchor')||distance(b,point)-distance(a,point))[0];if(stay)reserved.add(stay.id);}
      const minHp=pushForInfo?40:55,reach=pushForInfo?32:24,squad=allies.length===2?1:2;
      const candidates=allies.filter(a=>!reserved.has(a.id)&&(this.duty(a)!=='anchor'||pushForInfo&&allies.length<=3)&&!a.target&&a.hp>=minHp&&!a.reload);
      let travel=new Map(candidates.map(a=>[a.id,this.map.pathLength(a,point)]));
      candidates.sort((a,b)=>travel.get(a.id)!-travel.get(b.id)!+Number(this.duty(a)==='sniper')*5-Number(this.duty(b)==='sniper')*5||a.slot-b.slot);
      const team=candidates.slice(0,squad);
      // A far-off area is not reached in one move: take ground about 24 m along the scout's route toward it.
      if(pushForInfo&&team.length&&Number.isFinite(travel.get(team[0].id)!)&&travel.get(team[0].id)!>=reach){
        let walked=0,prev:FpsPoint=team[0],step:FpsPoint|undefined;
        for(const next of this.map.findPath(team[0],point)){
          const seg=distance(prev,next);
          if(walked+seg>=24){const t=(24-walked)/Math.max(1e-6,seg);step=this.map.safePoint({x:prev.x+(next.x-prev.x)*t,z:prev.z+(next.z-prev.z)*t,level:next.level});break;}
          walked+=seg;prev=next;
        }
        if(step){point=step;travel=new Map(team.map(a=>[a.id,this.map.pathLength(a,step!)]));}
      }
      // The scout must be in reach; the trade partner trails and may come from farther away.
      if(team.length>=squad&&team.every((a,i)=>travel.get(a.id)!<(i>0&&pushForInfo?70:reach))){
        const duration=Math.min(18,5+Math.max(...team.map(a=>travel.get(a.id)!))/LIVE_WALK_SPEED);
        const where=area==='Mid'?'Mid':area;
        const reason=pushForInfo?`We're up ${allies.length}v${enemiesLeft} — ${team.length>1?'push':'scout'} ${where} for information${team.length>1?' with a trade':''}, ${reserved.size?'rest hold the sites':'stay alive'}`
          :tendency?`They showed ${tendency.area} in ${tendency.samples} recent rounds; check ${area} with a trade, keep both sites guarded`:`No fresh contact - check ${area} with a trade, keep both sites guarded`;
        const probeSite=area==='A'||area==='B'?area:undefined;
        const set=probeSite?this.buildCallUtilityPlan(p.team,'probe',probeSite,allies):undefined;
        this.informationOrders[p.team]={mode:'probe',lifecycle:'communicated',responders:team.map(a=>a.id),point:{...point},until:this.time+duration,strength:0,reason,
          issuedAt:this.time,callerId:p.id,readyAt:this.time+(1-this.skill(p,'calling',p.skills.leadership))*.8,
          ...(set?{setPiece:set.setPiece,utilityPlan:set.utilityPlan}:{})};
        this.nextInformationProbe[p.team]=this.time+duration+(pushForInfo?3:6);
        if(p.profile){p.motor.commands++;p.motor.commandDelay=(1-this.skill(p,'calling',p.skills.leadership))*.8;}
        this.radio(p,`IGL: ${reason}`,true);
        for(let i=0;i<team.length;i++)team[i].nextThink=Math.min(team[i].nextThink,this.time+i*LIVE_FPS_STEP);
        return;
      }
    }
    const site=assessment.A.strength>=assessment.B.strength?'A':'B',evidence=assessment[site];
    const observedBomb=hasObservedBomb(p.intel,this.time);
    const bombArea=observedBomb?liveIntelArea(observedBomb,this.map.intelArea):undefined;
    // If CTs legally saw the bomb elsewhere (e.g. B or dropped), avoid falling for decoy pressure on the opposite site.
    const decoyAtSite=bombArea&&(bombArea==='A'||bombArea==='B')&&bombArea!==site&&evidence.confirmed<3;
    const calledSite=decoyAtSite?bombArea:site;
    const calledEvidence=assessment[calledSite];
    const remainingEnemies=this.knownEnemyCount(p.team);
    const freshlyLocated=liveIntelBeliefs(p.intel,this.time).filter(c=>c.enemyId&&c.source==='sight'&&c.age<1.25&&c.certainty>=.6&&liveIntelArea(c,this.map.intelArea)===calledSite).length;
    const allLocated=remainingEnemies>0&&freshlyLocated>=remainingEnemies;
    const newlyAllLocated=allLocated&&(order.mode!=='rotate'||order.site!==calledSite);
    const bombChangesCall=!!observedBomb&&(bombArea==='A'||bombArea==='B')&&bombArea!==order.site;
    const previousAlive=order.responders.every(id=>allies.some(a=>a.id===id));
    if(order.mode!=='probe'&&previousAlive&&this.time<order.until&&calledEvidence.strength<order.strength+.8&&!bombChangesCall&&!newlyAllLocated)return;
    const reinforceThreshold=1.05-uncert*.32;
    const audioReinforceThreshold=Math.max(.48,.72-uncert*.28);
    const mode:LiveInformationOrder['mode']=allLocated?'rotate':bombArea===calledSite?'reinforce':decoyAtSite&&evidence.identified<=1?'hold'
      :calledEvidence.confirmed>=3&&calledEvidence.strength>1.85?'rotate'
      :(calledEvidence.identified>=2&&calledEvidence.strength>reinforceThreshold)||(calledEvidence.identified>=1&&calledEvidence.strength>.82)||(calledEvidence.corroborated&&calledEvidence.strength>.38)||(!this.diagnostics.staticRoles&&calledEvidence.identified<=1&&calledEvidence.strength>audioReinforceThreshold)?'reinforce'
      :calledEvidence.strength>.12?'watch':order.site?'recheck':'hold';
    const opposite=calledSite==='A'?'B':'A',home=(a:Actor)=>this.defenseHome(a);
    const guards=allies.filter(a=>home(a)===opposite).sort((a,b)=>Number(this.duty(b)==='anchor')-Number(this.duty(a)==='anchor')||a.slot-b.slot);
    const reserve=allLocated?undefined:guards[0];
    const firm=allLocated||bombArea===calledSite;
    // A non-firm call does not strip a site whose own lane the caller still knows to be contested: one fewer
    // goes on a rotate, nobody on a reinforce (the team's own reports, so lawful).
    const oppositeContested=!this.diagnostics.staticRoles&&!firm&&(mode==='rotate'||mode==='reinforce')
      &&this.laneContact(opposite,liveIntelBeliefs(p.intel,this.time)).contested;
    const travel=new Map(guards.map(a=>[a.id,this.map.pathLength(a,this.map.definition.sites[calledSite])]));
    const responders=guards.filter(a=>a!==reserve&&(allLocated||this.duty(a)!=='anchor')&&!a.target&&a.channel===0&&Number.isFinite(travel.get(a.id)))
      .sort((a,b)=>this.rotationCost(a,travel.get(a.id)!)-this.rotationCost(b,travel.get(b.id)!)||a.slot-b.slot)
      .slice(0,(mode==='rotate'?(allLocated?guards.length:2):mode==='reinforce'?1:0)-(oppositeContested?1:0)).map(a=>a.id);
    const reason=allLocated?`All ${remainingEnemies} remaining opponents freshly spotted ${calledSite}; collapse together`
      :decoyAtSite&&mode==='hold'?`Device spotted at ${bombArea} — do not over-rotate on ${site} noise`
      :bombArea===calledSite&&mode==='reinforce'?`Confirmed C4 sighting at ${calledSite} — pinch toward the bomb with ${opposite} anchored`
      :mode==='rotate'?`${calledEvidence.identified} last seen ${calledSite}; rotate with ${opposite} covered`
      :mode==='reinforce'?`${calledEvidence.identified>=2?'Multiple spotted':calledEvidence.corroborated?'Corroborated activity at':'Unconfirmed activity at'} ${calledSite}; send support, keep ${opposite} covered`
      :mode==='watch'?`Possible ${calledSite} pressure — hold the other site`
      :mode==='recheck'?'Reports faded — reset and recheck the lanes':'No confirmed pressure — hold the setup';
    const reasonNote=oppositeContested?`${reason}; ${opposite} lane still contested — ${responders.length?'one goes':'nobody leaves it'}`:reason;
    const changed=order.mode!==mode||order.site!==(mode==='hold'||mode==='recheck'?undefined:calledSite)||order.responders.join()!==responders.join();
    // Re-issuing an unchanged call keeps the original call time (no re-acknowledgements or fresh pauses).
    const keep=!changed&&!this.diagnostics.staticRoles&&order.issuedAt!==undefined;
    const set=keep&&order.utilityPlan?{setPiece:order.setPiece,utilityPlan:order.utilityPlan}:this.buildCallUtilityPlan(p.team,mode,calledSite,allies);
    const orderDuration=(mode==='watch'?2:5)*(1.15-commIntensity*.3);
    this.informationOrders[p.team]={mode,firm,site:mode==='hold'||mode==='recheck'?undefined:calledSite,responders,until:this.time+orderDuration,strength:calledEvidence.strength,reason:reasonNote,
      issuedAt:keep?order.issuedAt:this.time,callerId:p.id,readyAt:keep?order.readyAt:callReadyDelay(.8),
      ...(set.setPiece?{setPiece:set.setPiece}:{}),...(set.utilityPlan?{utilityPlan:set.utilityPlan}:{})};
    if(p.profile&&changed){p.motor.commands++;p.motor.commandDelay=(this.informationOrders[p.team].readyAt??this.time)-this.time;}
    if(changed){for(let i=0;i<allies.length;i++)allies[i].nextThink=Math.min(allies[i].nextThink,this.time+i*LIVE_FPS_STEP);if(mode!=='hold')this.radio(p,`IGL: ${reasonNote}`,true);}
  }
  /** Lawfully leads an HE/incendiary onto a moving opponent's predicted walkable route from firsthand/delivered motion samples. */
  private predictUtilityLanding(p:Actor,contact:LiveIntelContact,leadSeconds:number):FpsPoint {
    const base:FpsPoint={x:contact.x,z:contact.z,level:contact.level};
    if(!contact.enemyId)return base;
    const sample=p.motionSamples.get(contact.enemyId)??this.tacticalMotion[p.team].get(contact.enemyId);
    if(!sample||sample.samples<2||Math.abs(sample.at-contact.observed)>.65)return base;
    if(Math.hypot(sample.vx,sample.vz)<.6)return base;
    const horizon=Math.min(2.1,Math.max(0,this.time-contact.observed)+leadSeconds);
    const projected=projectLiveMotionRoute(this.map,base,sample,horizon).at(-1);
    return projected&&distance(p,projected)<=30?projected:base;
  }
  /** When an enemy is tucked just behind cover, finds the open corner/doorway splash spot with clear throw arc and unoccluded blast/fire line. */
  private findUtilityCornerSplash(p:Actor,target:FpsPoint,maxOffset=5.6):FpsPoint {
    if(this.map.sightline(p,target))return target;
    const effMax=Math.max(maxOffset,4.8);
    const dx=p.x-target.x,dz=p.z-target.z,len=Math.hypot(dx,dz)||1;
    const ux=dx/len,uz=dz/len,px=-uz,pz=ux;
    const peekSpot=this.map.findPeek(target,p);
    const probes:FpsPoint[]=[
      ...(peekSpot&&distance(peekSpot,target)<=effMax?[peekSpot]:[]),
      {x:target.x+ux*1.9,z:target.z+uz*1.9,level:target.level},
      {x:target.x+ux*1.4+px*1.6,z:target.z+uz*1.4+pz*1.6,level:target.level},
      {x:target.x+ux*1.4-px*1.6,z:target.z+uz*1.4-pz*1.6,level:target.level},
      {x:target.x+px*2.1,z:target.z+pz*2.1,level:target.level},
      {x:target.x-px*2.1,z:target.z-pz*2.1,level:target.level},
      {x:target.x+ux*2.8+px*2.1,z:target.z+uz*2.8+pz*2.1,level:target.level},
      {x:target.x+ux*2.8-px*2.1,z:target.z+uz*2.8-pz*2.1,level:target.level},
      {x:target.x+px*3.4,z:target.z+pz*3.4,level:target.level},
      {x:target.x-px*3.4,z:target.z-pz*3.4,level:target.level},
      {x:target.x+ux*3.8,z:target.z+uz*3.8,level:target.level},
      {x:target.x+ux*3.6+px*3.2,z:target.z+uz*3.6+pz*3.2,level:target.level},
      {x:target.x+ux*3.6-px*3.2,z:target.z+uz*3.6-pz*3.2,level:target.level},
      {x:target.x+ux*5.0,z:target.z+uz*5.0,level:target.level},
      {x:target.x+px*4.8,z:target.z+pz*4.8,level:target.level},
      {x:target.x-px*4.8,z:target.z-pz*4.8,level:target.level},
    ];
    let best:FpsPoint|undefined,bestD=Infinity,openFallback:FpsPoint|undefined,openD=Infinity;
    for(const raw of probes){
      const q=this.map.safePoint(raw);
      const dT=distance(q,target);
      if(dT>effMax||distance(p,q)<4.5||distance(p,q)>30.5||!this.map.walkable(q))continue;
      if(!this.map.sightline(q,target))continue;
      if(this.map.sightline(p,q)&&dT<bestD){best=q;bestD=dT;}
      else if(distance(p,q)<distance(p,target)-.8&&dT<openD){openFallback=q;openD=dT;}
    }
    return best??openFallback??target;
  }
  private usePostPlantUtility(p:Actor,allies:Actor[]):string|undefined {
    if(this.time<p.utilityAt||p.reload>0||p.blinded>.2||p.channel>0||p.utilityPreparation||this.bomb.status!=='planted')return;
    // Physical clock limit: the elected defuser cannot spend the last usable seconds equipping utility.
    const defuseAssignment=!p.attacking?this.designatedDefuser(allies):undefined;
    if(!p.attacking&&(!defuseAssignment||p.id===defuseAssignment.id&&this.perceivedBombRemaining(p).remaining-defuseAssignment.seconds<3.2))return;
    const reserved=(kind:LiveGrenadeKind,target:FpsPoint,radius=4)=>allies.some(a=>a!==p&&a.utilityPreparation?.kind===kind&&distance(a.utilityPreparation.target,target)<radius)
      ||hasBlackboardClaim(this.teamBlackboard(p.team),'throw_utility',`${kind}:${Math.round(target.x/4)}:${Math.round(target.z/4)}`,this.time,p.id)
      ||this.grenades.some(g=>g.team===p.team&&g.kind===kind&&distance(this.grenadeCalledSpot(g),target)<radius);
    const smokeAt=(point:FpsPoint)=>p.knownSmokes.some(s=>s.expires>this.time+2&&distance(s,point)<LIVE_HE_RULES.smokeClearanceRadius);
    const fireAt=(point:FpsPoint)=>this.fires.some(f=>f.expires>this.time+1&&distance(f,point)<Math.max(f.radius,2)
      &&(f.team===p.team||this.observablePoint(p,f)));
    const usefulBeforeExplosion=(kind:LiveGrenadeKind,target:FpsPoint)=>{
      const fuse=kind==='flash'?LIVE_UTILITY_FUSES.flashFuse:kind==='he'?LIVE_UTILITY_FUSES.heFuse
        :kind==='incendiary'?Math.min(LIVE_UTILITY_FUSES.fireAirFuse,Math.max(.35,distance(p,target)/18+.18))
        :Math.max(.85,distance(p,target)/12+.75);
      return this.perceivedBombRemaining(p).remaining>liveDrawTime(kind)+.48+(1-this.skill(p,'utilityExecution',p.skills.mechanics))*.30+.2+fuse+.35;
    };
    const known=strongestLiveIntel(p.intel,p,this.time);
    const nearBomb=known&&known.age<2.6&&known.certainty>=.36&&known.radius<5.5&&distance(known,this.bomb)<14;
    const heardDefuse=p.attacking&&this.time-(p.heardDefuseAt??-100)<3.5&&distance(p,this.bomb)<24;
    const covered=smokeAt(this.bomb)||reserved('smoke',this.bomb);
    const fireAtBomb=fireAt(this.bomb)||reserved('incendiary',this.bomb);
    const postUtilBias=this.tVal(p,'postPlantUtility'),damageBias=this.tVal(p,'damageUtility');
    const displaceBias=this.tVal(p,'displacementUtility'),visionBias=this.tVal(p,'visionDenial');
    const popFlashBias=this.tVal(p,'popFlashPreference'),smokeClearBias=this.tVal(p,'smokeClearing');
    const utilSkill=this.skill(p,'utilityExecution',p.skills.teamwork);
    const keepWeaponScore=.62+(p.tradeSwing||p.tradeContext?.55:0)+(this.time-p.damageAt<1.4?.42:0)
      +(p.hp<35?.25:0)-utilSkill*.22-(postUtilBias-.5)*.28;
    const candidates:LiveUtilityCandidate[]=[];
    const heAllySafe=(pt:FpsPoint)=>!allies.some(a=>{
      const d=distance(a,pt);
      const movingToward=a.speed>.6&&((pt.x-a.x)*a.vx+(pt.z-a.z)*a.vz)/(Math.max(.1,d)*a.speed)>.25;
      const effD=Math.max(0,d-(movingToward?2.1:.4));
      if(effD>=LIVE_HE_RULES.damageRadius)return false;
      const sight=this.map.sightline(a,pt);
      if(effD<5.2&&sight)return true;
      const scale=a===p?LIVE_FRIENDLY_FIRE_RULES.selfUtilityDamageScale:LIVE_FRIENDLY_FIRE_RULES.teammateUtilityDamageScale;
      const estDmg=LIVE_HE_RULES.maxDamage*Math.pow(1-effD/LIVE_HE_RULES.damageRadius,.55)*(sight?1:LIVE_HE_RULES.wallDamageScale)*(a.armor>0?.62:1)*scale;
      return estDmg>=Math.min(15,a.hp*.38);
    });
    const belief=this.tacticalBeliefFor(p);

    // Attacker post-plant utility candidates (competing freely with keeping rifle ready).
    if(p.attacking){
      if(p.incendiary&&!fireAtBomb&&!covered&&usefulBeforeExplosion('incendiary',this.bomb)&&(heardDefuse||nearBomb)){
        const score=(heardDefuse?2.2:1.05+(known!.source==='sight'?.55:0))+postUtilBias*.45+displaceBias*.25;
        candidates.push({id:'t:bomb_fire',score,execute:()=>this.throwUtility(p,'incendiary',{x:this.bomb.x,z:this.bomb.z})?'Deny the bomb defuse with fire':undefined});
      }
      const bombSmokedForHe=covered&&this.perceivedBombRemaining(p).remaining<26&&distance(p,this.bomb)>=5&&distance(p,this.bomb)<=27&&heAllySafe(this.bomb);
      if(p.he&&(heardDefuse||bombSmokedForHe||(nearBomb&&(known!.source==='sight'||known!.source==='damage'||known!.source==='gunfire')))){
        const rawTarget=nearBomb&&!heardDefuse&&!bombSmokedForHe?this.predictUtilityLanding(p,known!,LIVE_UTILITY_FUSES.heFuse*.60):{x:this.bomb.x,z:this.bomb.z};
        const target=this.findUtilityCornerSplash(p,rawTarget,3.8);
        if(usefulBeforeExplosion('he',target)&&heAllySafe(target)&&!reserved('he',target)){
          const score=(heardDefuse?2.0:bombSmokedForHe?1.5:1.38)+damageBias*.45+postUtilBias*.2;
          candidates.push({id:'t:bomb_he',score,execute:()=>this.throwUtility(p,'he',target)?(bombSmokedForHe?'HE the smoke on the bomb to expose a defuse':'HE the bomb contest or active defuse sound'):undefined});
        }
      }
      const retakePocket=belief.pockets.find(pk=>pk.confidence>=.32&&pk.arrivalSeconds<=2.6&&distance(pk.point,this.bomb)<26&&distance(p,pk.point)>=6&&distance(p,pk.point)<=29.5);
      if(retakePocket&&p.retreatUntil<=this.time){
        if(p.he&&usefulBeforeExplosion('he',retakePocket.point)&&heAllySafe(retakePocket.point)&&!reserved('he',retakePocket.point)){
          candidates.push({id:'t:retake_pocket_he',score:1.08+retakePocket.confidence*.7+damageBias*.4+postUtilBias*.2,execute:()=>this.throwUtility(p,'he',retakePocket.point)?`HE forecasted retake arrival at ${retakePocket.lane}`:undefined});
        }
        if(p.incendiary&&!fireAt(retakePocket.point)&&!smokeAt(retakePocket.point)&&usefulBeforeExplosion('incendiary',retakePocket.point)&&!allies.some(a=>distance(a,retakePocket.point)<5.2)){
          candidates.push({id:'t:retake_pocket_molly',score:.96+retakePocket.confidence*.62+displaceBias*.38+postUtilBias*.2,execute:()=>this.throwUtility(p,'incendiary',retakePocket.point)?`Molly forecasted retake approach at ${retakePocket.lane}`:undefined});
        }
      }
      if(p.smoke>0&&!p.bomb&&p.retreatUntil<=this.time&&this.perceivedBombRemaining(p).remaining>16&&known&&known.age<2.2&&known.certainty>=.5
        &&(known.source==='sight'||known.source==='gunfire'||known.source==='damage')
        &&distance(known,this.bomb)>=9&&distance(known,this.bomb)<=22&&distance(p,known)>=6&&distance(p,known)<=20
        &&!smokeAt(known)&&!reserved('smoke',known)&&!allies.some(a=>distance(a,known)<5)&&usefulBeforeExplosion('smoke',known)){
        const score=1.2+visionBias*.4+known.certainty*.35;
        candidates.push({id:'t:retake_smoke',score,execute:()=>{
          if(!this.throwUtility(p,'smoke',{x:known.x,z:known.z,level:known.level}))return;
          this.radio(p,`Smoking ${this.map.callout(known)} to stall their retake!`);
          return 'Smoke the reported retake choke';
        }});
      }
      const recentPostFlashT=this.utilityLog.some(e=>e.team===p.team&&e.round===this.round&&e.intent.grenade==='flash'&&this.time-e.at<3.2);
      if(p.flash&&!recentPostFlashT&&p.retreatUntil<=this.time&&(heardDefuse||(nearBomb&&(known?.source==='sight'||known?.source==='gunfire')))&&distance(p,this.bomb)<18&&!reserved('flash',this.bomb)&&usefulBeforeExplosion('flash',this.bomb)){
        const target={x:this.bomb.x,z:this.bomb.z};
        const exposedMates=allies.filter(a=>a!==p&&distance(a,target)<LIVE_UTILITY_RULES.flashRadius&&Math.cos(angle(heading(a,target)-a.yaw))>.15&&this.map.sightline(a,target)).length;
        if(exposedMates===0){
          const score=(heardDefuse?1.55:1.15)+popFlashBias*.4;
          candidates.push({id:'t:post_flash',score,execute:()=>this.throwUtility(p,'flash',target)?'Flash the reported post-plant contest':undefined});
        }
      }
    }

    // Defender retake utility candidates (competing freely by threat evidence & traits).
    if(!p.attacking&&defuseAssignment){
      const retakeOrder=this.informationOrders[p.team];
      const retakeUtilityPhase=retakeOrder.retakePhase==='utility'?0.45:0;
      const site=this.bomb.site??this.site;
      const retakeThreat=liveIntelBeliefs(p.intel,this.time)
        .filter(c=>c.source!=='utility'&&c.age<3.0&&c.certainty>=.40&&c.radius<7&&distance(c,this.bomb)<22)
        .sort((a,b)=>(b.certainty*(b.source==='sight'?1.45:1)/(1+distance(p,b)*.035))-(a.certainty*(a.source==='sight'?1.45:1)/(1+distance(p,a)*.035)))[0];
      const contactFireEligible=!!retakeThreat&&retakeThreat.age<2.6&&retakeThreat.certainty>=.45&&retakeThreat.radius<5.5;
      const allyFightingSite=allies.find(a=>a!==p&&distance(a,this.bomb)<20&&(!!a.target||(!!a.contact&&this.time-a.contactAt<2.5)||this.time-a.damageAt<2.5));
      const allyThreatPoint=allyFightingSite?(allyFightingSite.aimPoint??allyFightingSite.contact):undefined;
      const defusingNow=allies.some(a=>a.channel>0);
      if(p.smoke&&!covered&&usefulBeforeExplosion('smoke',this.bomb)&&distance(p,this.bomb)<18&&(distance(p,this.bomb)<13||this.map.sightline(p,this.bomb,2.2,2.2))
        &&(fireAtBomb||allies.some(a=>a.channel>0||distance(a,this.bomb)<4)||(retakeThreat&&retakeThreat.age<2.8&&retakeThreat.radius<5.5)
          ||(p.id!==defuseAssignment.id&&!!allyFightingSite&&allies.some(a=>distance(a,this.bomb)<10)))){
        const score=(fireAtBomb?2.4:defusingNow?2.1:1.45)+visionBias*.35;
        candidates.push({id:'ct:defuse_smoke',score,execute:()=>this.throwUtility(p,'smoke',{x:this.bomb.x,z:this.bomb.z})?'Smoke the device to cover the defuse':undefined});
      }
      if(p.smoke&&covered&&retakeThreat&&retakeThreat.age<2.5&&retakeThreat.radius<5&&(retakeThreat.source==='sight'||retakeThreat.source==='damage'||retakeThreat.source==='gunfire')
        &&distance(retakeThreat,this.bomb)>=5.5&&distance(retakeThreat,this.bomb)<22&&distance(p,retakeThreat)<18&&(distance(p,retakeThreat)<13||this.map.sightline(p,retakeThreat,2.2,2.2))
        &&!smokeAt(retakeThreat)&&!reserved('smoke',retakeThreat)&&!allies.some(a=>distance(a,retakeThreat)<5)&&usefulBeforeExplosion('smoke',retakeThreat)){
        const score=1.25+retakeThreat.certainty*.35+visionBias*.35;
        candidates.push({id:'ct:angle_smoke',score,execute:()=>this.throwUtility(p,'smoke',{x:retakeThreat.x,z:retakeThreat.z})?'Smoke off the reported post-plant angle':undefined});
      }
      if(p.incendiary){
        if(contactFireEligible&&distance(p,retakeThreat)<28.5&&!fireAt(retakeThreat)&&!smokeAt(retakeThreat)&&!reserved('incendiary',retakeThreat)
          &&usefulBeforeExplosion('incendiary',retakeThreat)&&(distance(retakeThreat,this.bomb)>4.5||(!allies.some(a=>a.channel>0||distance(a,this.bomb)<5.5)&&this.perceivedBombRemaining(p).remaining-defuseAssignment.seconds>=6))){
          const fireLead=this.findUtilityCornerSplash(p,this.predictUtilityLanding(p,retakeThreat,.72),3.4);
          const score=1.48+retakeThreat.certainty*.45+displaceBias*.4;
          candidates.push({id:'ct:flush_fire',score,execute:()=>this.throwUtility(p,'incendiary',fireLead)?'Flush the reported post-plant angle with fire':undefined});
        }
        const cuePoint=retakeThreat??allyThreatPoint;
        if(cuePoint&&this.perceivedBombRemaining(p).remaining-defuseAssignment.seconds>=4){
          const hold=this.tactics[site].postPlant.filter(h=>distance(h,cuePoint)<7.0&&distance(h,this.bomb)>4.8&&distance(p,h)<27.5
            &&!fireAt(h)&&!smokeAt(h)&&!reserved('incendiary',h)&&!allies.some(a=>distance(a,h)<5.5)&&usefulBeforeExplosion('incendiary',h))
            .sort((a,b)=>distance(cuePoint,a)-distance(cuePoint,b))[0];
          if(hold){
            const score=1.15+displaceBias*.4;
            candidates.push({id:'ct:hold_fire',score,execute:()=>this.throwUtility(p,'incendiary',{x:hold.x,z:hold.z})?'Burn out the contested post-plant position':undefined});
          }
        }
      }
      if(p.he){
        const sightTarget=retakeThreat??this.bomb;
        const blockingSmoke=p.knownSmokes.find(s=>s.expires>this.time+3.5&&distance(s,this.bomb)>4.8&&distance(s,this.bomb)<20&&distance(p,s)<22
          &&!allies.some(a=>a.channel>0||distance(a,s)<6)&&liveSmokeOccludes(p,sightTarget,(p.crouch?1.08:1.6)+p.jumpY,this.map.terrain.groundHeight(sightTarget)+1.3,s,this.time)
          &&allies.some(a=>a!==p&&a.ammo>0&&a.reload<=0&&a.blinded<.2&&distance(a,s)<16));
        if(blockingSmoke&&!reserved('he',blockingSmoke)&&usefulBeforeExplosion('he',blockingSmoke)){
          candidates.push({id:'ct:clear_smoke_he',score:1.3+smokeClearBias*.5,execute:()=>this.throwUtility(p,'he',{x:blockingSmoke.x,z:blockingSmoke.z})?'HE the retake-blocking smoke to open the line':undefined});
        }
        if(contactFireEligible
          &&(retakeThreat.source==='sight'||(retakeThreat.source==='damage'&&retakeThreat.uncertainty<=3.0)||retakeThreat.source==='gunfire')
          &&distance(p,retakeThreat)>=5&&distance(p,retakeThreat)<=29.5&&!reserved('he',retakeThreat)&&usefulBeforeExplosion('he',retakeThreat)){
          const heLead=this.findUtilityCornerSplash(p,this.predictUtilityLanding(p,retakeThreat,LIVE_UTILITY_FUSES.heFuse*.60),4.2);
          if(heAllySafe(heLead)){
            const score=1.86+retakeThreat.certainty*.45+damageBias*.45;
            candidates.push({id:'ct:threat_he',score,execute:()=>this.throwUtility(p,'he',heLead)?'HE the reported post-plant defender':undefined});
          }
        }else if(allyThreatPoint&&distance(p,allyThreatPoint)>=6&&distance(p,allyThreatPoint)<=29.5&&usefulBeforeExplosion('he',allyThreatPoint)){
          const splash=this.findUtilityCornerSplash(p,allyThreatPoint,4.2);
          if(heAllySafe(splash)&&!reserved('he',splash)){
            candidates.push({id:'ct:ally_threat_he',score:1.74+damageBias*.45,execute:()=>this.throwUtility(p,'he',splash)?'HE the post-plant shooter fighting a teammate':undefined});
          }
        }
        const postPocket=belief.pockets.find(pk=>pk.confidence>=.34&&pk.arrivalSeconds<=2.5&&distance(pk.point,this.bomb)<24&&distance(p,pk.point)>=5.5&&distance(p,pk.point)<=29.5&&heAllySafe(pk.point)&&!reserved('he',pk.point));
        if(postPocket&&usefulBeforeExplosion('he',postPocket.point)){
          candidates.push({id:'ct:pocket_he',score:1.05+postPocket.confidence*.72+damageBias*.42,execute:()=>this.throwUtility(p,'he',postPocket.point)?`HE forecasted post-plant pocket at ${postPocket.lane}`:undefined});
        }
      }
      const recentPostFlash=this.utilityLog.some(e=>e.team===p.team&&e.round===this.round&&e.intent.grenade==='flash'&&this.time-e.at<3.2);
      if(p.flash&&!defusingNow&&!recentPostFlash&&p.retreatUntil<=this.time&&(p.id!==defuseAssignment.id||allies.length===1&&this.perceivedBombRemaining(p).remaining-defuseAssignment.seconds>=4.5)){
        if(retakeThreat&&distance(p,retakeThreat)<28&&!reserved('flash',retakeThreat,5)&&usefulBeforeExplosion('flash',retakeThreat)){
          if(!this.flashAlliesExposed(p,allies,retakeThreat)){
            candidates.push({id:'ct:retake_flash',score:1.35+retakeUtilityPhase+retakeThreat.certainty*.35+popFlashBias*.45,execute:()=>this.throwUtility(p,'flash',{x:retakeThreat.x,z:retakeThreat.z})?'Flash the reported post-plant contest':undefined});
          }
        }else if(allyFightingSite&&allyThreatPoint&&p.id!==defuseAssignment.id&&distance(allyThreatPoint,this.bomb)<22&&distance(p,allyThreatPoint)<28){
          const target={x:allyThreatPoint.x,z:allyThreatPoint.z};
          if(!this.flashAlliesExposed(p,allies,target)&&!reserved('flash',target,6)&&!reserved('flash',this.bomb,6)&&usefulBeforeExplosion('flash',target)){
            candidates.push({id:'ct:ally_retake_flash',score:1.28+retakeUtilityPhase+popFlashBias*.45,execute:()=>this.throwUtility(p,'flash',target)?'Flash the site to support the retake swing':undefined});
          }
        }else if(retakeUtilityPhase>0&&p.id!==defuseAssignment.id&&distance(p,this.bomb)<24&&!reserved('flash',this.bomb,6)&&usefulBeforeExplosion('flash',this.bomb)){
          const target={x:this.bomb.x,z:this.bomb.z};
          if(!this.flashAlliesExposed(p,allies,target)){
            candidates.push({id:'ct:staged_retake_flash',score:1.18+retakeUtilityPhase+popFlashBias*.4,execute:()=>this.throwUtility(p,'flash',target)?'Pop retake flash for the synchronized site hit':undefined});
          }
        }
      }
    }
    return selectBestUtilityCandidate(candidates,keepWeaponScore);
  }
  private useInformationUtility(p:Actor,allies:Actor[]):string|undefined {
    if(this.time<p.utilityAt||p.reload>0||p.blinded>.2||p.channel>0||p.utilityPreparation||this.bomb.status==='planted')return;
    const execute=this.informationOrders[p.team];
    const preparingExecute=p.attacking&&execute.mode==='execute'&&liveOrderActive(execute,this.time)&&execute.executePhase!=='breach';
    const tactical=this.tactics,sites=this.map.definition.sites;
    const reserved=(kind:LiveGrenadeKind,target:FpsPoint,radius=4)=>allies.some(a=>a!==p&&a.utilityPreparation?.kind===kind&&distance(a.utilityPreparation.target,target)<radius)
      ||hasBlackboardClaim(this.teamBlackboard(p.team),'throw_utility',`${kind}:${Math.round(target.x/4)}:${Math.round(target.z/4)}`,this.time,p.id)
      ||this.grenades.some(g=>g.team===p.team&&g.kind===kind&&distance(this.grenadeCalledSpot(g),target)<radius);
    const smokeAt=(point:FpsPoint)=>p.knownSmokes.some(s=>s.expires>this.time+2&&distance(s,point)<LIVE_HE_RULES.smokeClearanceRadius)||reserved('smoke',point);
    const fireAt=(point:FpsPoint)=>this.fires.some(f=>f.expires>this.time+1&&distance(f,point)<Math.max(f.radius,2)
      &&(f.team===p.team||this.observablePoint(p,f)))||reserved('incendiary',point);
    const known=strongestLiveIntel(p.intel,p,this.time);
    const tendency=knownFpsTendency(p.patterns,this.round,this.map.intelArea);
    const sniperTendency=knownFpsSniperTendency(p.patterns,this.round,this.map.intelArea);
    const totalUtility=p.flash+p.smoke+p.incendiary+p.he;
    const utilSkill=this.skill(p,'utilityExecution',p.skills.teamwork);
    const infoSkill=this.skill(p,'informationReading',p.skills.gameSense);
    const coordSkill=this.skill(p,'coordination',p.skills.teamwork);
    const decisionSkill=this.skill(p,'decisionMaking',p.skills.gameSense);
    const utilConserve=this.tVal(p,'utilityConservation');
    const oppAdapt=this.tVal(p,'opponentAdaptation');
    const smokeClearBias=this.tVal(p,'smokeClearing'),damageUtilBias=this.tVal(p,'damageUtility');
    const displaceUtilBias=this.tVal(p,'displacementUtility'),delayUtilBias=this.tVal(p,'delayUtility');
    const visionDenialBias=this.tVal(p,'visionDenial'),counterUtilBias=this.tVal(p,'counterUtility');
    const smokeExtinguishBias=this.tVal(p,'smokeExtinguish'),popFlashBias=this.tVal(p,'popFlashPreference');
    const selfFlashBias=this.tVal(p,'selfFlash'),fakeUtilBias=this.tVal(p,'fakeUtility')*.5+this.tVal(p,'fakeExecute')*.5;
    const closeExposure=!!known&&known.age<1.4&&distance(p,known)<11&&this.map.sightline(p,known)?0.55:0;
    const posExposure=this.threatDanger(p,p,p.crouch)*.62;
    const contactStealth=p.attacking&&((execute.mode==='execute'&&execute.executeStyle==='contact'&&liveOrderActive(execute,this.time))||(!!p.flankTiming&&!p.flankTiming.triggered))?.78:0;
    const phaseConserve=!preparingExecute&&this.liveElapsed<38&&totalUtility<=2?(utilConserve*.32):0;
    const conservationPull=(totalUtility===1&&this.remaining<42&&this.knownEnemyCount(p.team)>=3?(utilConserve-.35)*.55:0)+phaseConserve;
    const assignedExecuteUtil=preparingExecute&&(execute.utilityPlan?.some(u=>!u.completed&&(!u.actorId||u.actorId===p.id))??true);
    // Continuous baseline value of keeping the primary weapon ready instead of pulling a grenade.
    const keepWeaponScore=.78+closeExposure+posExposure+contactStealth+Math.max(0,conservationPull)+(p.tradeSwing||p.tradeContext?.48:0)
      +(this.time-p.damageAt<1.2&&closeExposure>0?.35:0)+(assignedExecuteUtil?.30:0)-utilSkill*.22;
    const candidates:LiveUtilityCandidate[]=[];
    const grid=this.influenceGrid(p.team);
    const recentTeamHeLog=this.utilityLog.filter(e=>e.team===p.team&&e.intent.grenade==='he'&&e.outcome).slice(-4);
    const heCold=recentTeamHeLog.length>=3&&recentTeamHeLog.every(e=>!e.outcome!.achieved);
    const dangerSpots=knownFpsDangerSpots(p.patterns,this.round,this.map.intelArea);
    const enemyEcon=this.enemyEconomy[p.team]?.read;

    if(sniperTendency?.point&&p.smoke&&distance(p,sniperTendency.point)<26&&!smokeAt(sniperTendency.point)&&!fireAt(sniperTendency.point)){
      const sniperPt=sniperTendency.point,sniperArea=sniperTendency.area;
      // Scaled by how firmly the lane was shown; an opening read that fades as the round moves on.
      const score=(.88+oppAdapt*.75+visionDenialBias*.25)*(.5+sniperTendency.confidence*1.25)-Math.max(0,this.liveElapsed-20)*.06;
      candidates.push({kind:'smoke',id:'anti_sniper_smoke',score,execute:()=>{
        if(!this.throwUtility(p,'smoke',sniperPt))return;
        if(p.behavior)observeFpsBehavior(p.behavior,'opponentAdjustment',true);
        this.radio(p,`Smoking ${this.map.callout(sniperPt)} — shutting down their repeat AWP lane!`);
        return `Smoke observed ${sniperArea} sniper lane`;
      }});
    }
    // Movement / concealment / crossing smoke: any weapon class (riflers, AWPers, SMGs, pistols) can smoke
    // long or exposed sightlines across Mid/chokes to hide moves, splits, and rotations — evaluated continuously
    // from lawful sightlines, uncertainty, attributes, and tendencies.
    if(p.smoke>0&&!p.bomb&&p.channel===0&&this.remaining>18&&p.retreatUntil<=this.time&&this.bomb.status!=='dropped'){
      const movingTowardGoal=!!p.goal&&distance(p,p.goal)>7&&(p.speed>.35||this.time-(p.holdingSince??this.time)<2.2);
      const advancingForSpace=p.attacking?(movingTowardGoal||p.decision==='probe'||this.liveElapsed<24):(!!p.territoryTask||(p.decision==='probe'&&movingTowardGoal)||(movingTowardGoal&&(execute.mode==='rotate'||execute.mode==='reinforce')));
      if(advancingForSpace){
        const activeSite:'A'|'B'=p.attacking?this.site:(distance(p.goal??p,sites.A)<distance(p.goal??p,sites.B)?'A':'B');
        const laneEntries=p.attacking
          ?[...tactical[activeSite].entries,tactical.mid.control,tactical.mid.splits[activeSite]]
          :[tactical.mid.control,...tactical[activeSite].entries];
        const laneHolds=p.attacking
          ?[...tactical[activeSite].holds,tactical.mid.window.hold,...(known&&known.age<5&&known.certainty>=.4?[{x:known.x,z:known.z,level:known.level}]:[])]
          :[tactical.mid.approach,...tactical[activeSite].staging,...(known&&known.age<5&&known.certainty>=.4?[{x:known.x,z:known.z,level:known.level}]:[])];
        const myCat=LIVE_WEAPONS[p.weapon].category??'pistol';
        const shortGun=myCat==='shotgun'||myCat==='smg'||myCat==='pistol';
        const enemyLongThreat=(enemyEcon?.awpLikely?.35:0)+(enemyEcon?.tier==='full_buy'&&shortGun?.32:0)
          +(known&&(known.weaponHint==='sniper'||known.weaponHint==='rifle'||known.weaponHint==='heavy')?(shortGun?.38:.22):0);
        const posSkill=this.skill(p,'positioning',p.skills.gameSense);
        const intentConceal=this.tVal(p,'intentConcealment');
        const expMin=this.tVal(p,'exposureMinimization');
        const openUtilBias=this.tVal(p,'openingUtility');
        const earlyAgg=this.tVal(p,'earlyAggression');
        let bestCut:{point:FpsPoint;score:number;label:string}|undefined;
        for(const cross of laneEntries){
          const dCross=distance(p,cross);
          if(dCross>22)continue;
          const onRoute=!p.goal||distance(p.goal,cross)<18||distance(p,cross)<12;
          if(!onRoute)continue;
          const teammatesCrossing=allies.filter(a=>a!==p&&(distance(a,cross)<14||this.toldNear(p,a,cross,14))).length;
          for(const hold of laneHolds){
            const laneRange=distance(cross,hold);
            if(laneRange<15||!this.map.sightline(cross,hold))continue;
            // Skip lines already broken by an active known smoke.
            const crossEye=this.map.terrain.groundHeight(cross)+1.55,holdEye=this.map.terrain.groundHeight(hold)+1.55;
            if(p.knownSmokes.some(s=>s.expires>this.time+2.5&&liveSmokeOccludes(cross,hold,crossEye,holdEye,s,this.time)))continue;
            const rangeDisadv=clamp(.82-this.rangeFit(p,laneRange),0,.78);
            const unc=sampleInfluenceUncertainty(grid,hold,this.time);
            const crossingExposure=clamp((laneRange-12)/24,.25,1)*(this.map.sightline(p,hold)?.85:.65);
            const evalSmoke=evaluateConcealmentSmokeScore({
              moving:movingTowardGoal||p.attacking,
              attacking:p.attacking,
              liveElapsed:this.liveElapsed,
              laneRange,
              rangeDisadvantage:rangeDisadv,
              enemyLongThreat,
              uncheckedUncertainty:unc,
              crossingExposure,
              teammatesCrossing,
              utilitySkill:utilSkill,
              positioningSkill:posSkill,
              visionDenial:visionDenialBias,
              intentConcealment:intentConceal,
              exposureMinimization:expMin,
              openingUtility:openUtilBias,
              earlyAggression:earlyAgg,
              conservationPull,
            });
            if(!evalSmoke.shouldSmoke)continue;
            // Pick a landing spot closer to the watcher/choke, preferring a clean direct throw line before indirect arcs.
            let chosenCut:FpsPoint|undefined;
            for(const pass of [0,1]){
              for(const frac of [.64,.54,.72]){
                const cand=this.map.safePoint({x:cross.x+(hold.x-cross.x)*frac,z:cross.z+(hold.z-cross.z)*frac,level:cross.level});
                const dCut=distance(p,cand);
                if(dCut<6||dCut>25||smokeAt(cand)||fireAt(cand))continue;
                if(pass===0?this.map.sightline(p,cand,2.4,2.0):dCut<=18){chosenCut=cand;break;}
              }
              if(chosenCut)break;
            }
            if(!chosenCut)continue;
            if(!bestCut||evalSmoke.score>bestCut.score){
              bestCut={point:chosenCut,score:evalSmoke.score,label:`Smoke ${this.map.callout(chosenCut)} to conceal movement across the lane`};
            }
          }
        }
        if(bestCut){
          const chosen=bestCut;
          candidates.push({kind:'smoke',id:'move_close_smoke',score:chosen.score,execute:()=>{
            if(!this.throwUtility(p,'smoke',chosen.point))return;
            this.radio(p,`Smoking ${this.map.callout(chosen.point)} to hide our movement across the lane!`);
            return chosen.label;
          }});
        }
      }
    }
    // Tight-angle & early-choke clearing molly: continuous valuation from real contact, habits, timing, and tendencies.
    if(p.incendiary>0&&p.channel===0&&this.remaining>16){
      const focusSite:'A'|'B'=p.attacking?this.site:this.defenseHome(p);
      const earlyHomeGate=this.rankGeneratedSpots(p,tactical[focusSite].entries)[0];
      const earlyHomeChokeContact=!p.attacking&&this.liveElapsed>=3.5&&this.liveElapsed<16
        &&liveIntelBeliefs(p.intel,this.time).some(b=>b.age<2.6&&b.certainty>=.30&&distance(b,earlyHomeGate)<13);
      const earlyLean=tendency?.area===focusSite?clamp(tendency.earlyWeight/1.8,0,1):0;
      const earlyTendencyMatch=!p.attacking&&this.liveElapsed<16&&(earlyLean*.8+(this.defensePlay.aggressivePair&&focusSite==='B'?1:0)>=.5);
      const mollyTargets:FpsPoint[]=p.attacking
        ?[...(known&&known.age<3.5&&known.certainty>=.35&&known.radius<=6.5?[this.predictUtilityLanding(p,known,.75)]:[]),...tactical[focusSite].holds,...dangerSpots.map(s=>({x:s.x,z:s.z}))]
        :[...(known&&known.age<3.2&&known.certainty>=.36&&known.radius<=6.5?[this.predictUtilityLanding(p,known,.75)]:[]),earlyHomeGate,...tactical[focusSite].entries,...(p.territoryTask?[p.territoryTask.watch]:[])];
      let bestMolly:{point:FpsPoint;score:number;earlyChoke:boolean}|undefined;
      for(const spot of mollyTargets){
        const dSpot=distance(p,spot);
        if(dSpot<5.5||dSpot>26.5||fireAt(spot)||smokeAt(spot)||allies.some(a=>distance(a,spot)<5.0))continue;
        if(p.retreatUntil>this.time&&(dSpot<10.0||this.map.sightline(p,spot)))continue;
        const unc=sampleInfluenceUncertainty(grid,spot,this.time);
        const habitBoost=dangerSpots.some(s=>distance(s,spot)<5.5)?.42:0;
        const intelBoost=known&&known.age<3.2&&distance(known,spot)<6.5?known.certainty*1.12:0;
        const earlyChoke=!p.attacking&&this.liveElapsed>=5.5&&this.liveElapsed<16&&distance(spot,earlyHomeGate)<3.5&&(earlyHomeChokeContact||(earlyTendencyMatch&&unc>=.55));
        const earlyBoost=earlyChoke?((earlyHomeChokeContact?.82:.32)+delayUtilBias*.26):0;
        const advancingNear=p.attacking&&allies.some(a=>!a.bomb&&distance(a,spot)<22);
        const evidence=Math.max(habitBoost+intelBoost+earlyBoost,advancingNear&&unc>=.55?unc*.44:0);
        if(evidence<(p.attacking?.22:.38))continue;
        const score=.64+evidence+unc*.16+displaceUtilBias*.36+delayUtilBias*.16+utilSkill*.20-Math.max(0,conservationPull);
        if(!bestMolly||score>bestMolly.score)bestMolly={point:spot,score,earlyChoke};
      }
      if(bestMolly&&bestMolly.score>(p.attacking?.78:.92)){
        const chosen=bestMolly;
        candidates.push({kind:'incendiary',id:chosen.earlyChoke?'ct_early_molly':'tight_angle_molly',score:chosen.score,execute:()=>{
          if(!this.throwUtility(p,'incendiary',chosen.point))return;
          this.radio(p,chosen.earlyChoke?`Anti-rush molly at ${this.map.callout(chosen.point)} — holding early space!`:`Mollying ${this.map.callout(chosen.point)} to clear the tight angle!`);
          return chosen.earlyChoke?`Preempt early ${focusSite} rush with incendiary`:`Clear tight ${this.map.callout(chosen.point)} angle with incendiary`;
        }});
      }
    }
    // Grounded chip-damage HE onto known, heard, corroborated, or tight forecasted choke/habit angles (non-hardcoded).
    const heAllySafe=(pt:FpsPoint)=>!allies.some(a=>{
      const d=distance(a,pt);
      const movingToward=a.speed>.6&&((pt.x-a.x)*a.vx+(pt.z-a.z)*a.vz)/(Math.max(.1,d)*a.speed)>.25;
      const effD=Math.max(0,d-(movingToward?2.1:.4));
      if(effD>=LIVE_HE_RULES.damageRadius)return false;
      const sight=this.map.sightline(a,pt);
      if(effD<5.2&&sight)return true;
      const scale=a===p?LIVE_FRIENDLY_FIRE_RULES.selfUtilityDamageScale:LIVE_FRIENDLY_FIRE_RULES.teammateUtilityDamageScale;
      const estDmg=LIVE_HE_RULES.maxDamage*Math.pow(1-effD/LIVE_HE_RULES.damageRadius,.55)*(sight?1:LIVE_HE_RULES.wallDamageScale)*(a.armor>0?.62:1)*scale;
      return estDmg>=Math.min(15,a.hp*.38);
    });
    if(p.he>0&&p.channel===0&&this.remaining>14){
      const focusSite:'A'|'B'=p.attacking?this.site:this.defenseHome(p);
      const rawBeliefs=liveIntelBeliefs(p.intel,this.time);
      const beliefs=rawBeliefs.filter(b=>b.age<3.1&&b.certainty>=.26&&b.uncertainty<=5.2&&b.radius<=8.2&&b.source!=='utility'&&!(b.source==='damage'&&b.uncertainty>3.0));
      const heSpots:{point:FpsPoint;evidence:number;label:string}[]=[];
      for(const b of beliefs){
        const leadPt=this.predictUtilityLanding(p,b,LIVE_UTILITY_FUSES.heFuse*.58);
        const dB=distance(p,leadPt);
        if(dB<5.2||dB>30.0)continue;
        if(p.retreatUntil>this.time&&(dB<10.0||this.map.sightline(p,leadPt)))continue;
        // Continuous target persistence probability across the 1.5s HE fuse (decays with age & position radius).
        const persistence=Math.exp(-b.age/2.4)*(1/(1+b.radius/4.5));
        const srcScale=b.lit?1.35:b.source==='sight'||b.source==='damage'?1.22:b.source==='gunfire'?1.05:.78;
        const ev=Math.max(b.certainty,b.confidence*.62)*persistence*srcScale;
        if(ev>=.22)heSpots.push({point:leadPt,evidence:ev,label:b.lit?`Finish lit enemy at ${this.map.callout(leadPt)} with HE`:`Chip HE onto predicted ${this.map.callout(leadPt)} contact`});
      }
      const chokeFootsteps=rawBeliefs.filter(b=>(b.source==='footstep'||b.source==='utility')&&b.age<2.2&&b.uncertainty<=5.5&&b.certainty>=.26);
      for(const gate of tactical[focusSite].entries){
        const dG=distance(p,gate);
        if(dG<5.2||dG>30.0)continue;
        if(p.retreatUntil>this.time&&(dG<10.0||this.map.sightline(p,gate)))continue;
        const gateIntel=beliefs.find(b=>distance(b,gate)<9.5);
        const gateSteps=chokeFootsteps.find(b=>distance(b,gate)<8.5);
        const habit=gateIntel&&dangerSpots.some(s=>distance(s,gate)<6.5)?0.35:0;
        const earlyTendency=!p.attacking&&this.liveElapsed>=5.0&&this.liveElapsed<16&&(!!gateIntel||!!gateSteps)?.52*(tendency?.area===focusSite?clamp(tendency.earlyWeight/1.8,0,1):0):0;
        const ev=Math.max(gateIntel?gateIntel.certainty*1.08:0,gateSteps?gateSteps.certainty*.88:0,habit+earlyTendency);
        if(ev>=.30)heSpots.push({point:gate,evidence:ev,label:`Chip HE at contested ${this.map.callout(gate)} choke`});
      }
      const forecast=this.tacticalBeliefFor(p);
      for(const pk of forecast.pockets.slice(0,2)){
        if(pk.confidence<.44||pk.arrivalSeconds>2.2)continue;
        const dP=distance(p,pk.point);
        if(dP>=5.5&&dP<=29.5&&!(p.retreatUntil>this.time&&(dP<10.0||this.map.sightline(p,pk.point)))){
          heSpots.push({point:pk.point,evidence:.44+pk.confidence*.68,label:`Forecast HE onto ${pk.lane} arrival`});
        }
      }
      if(p.attacking&&beliefs.length>0){
        for(const s of dangerSpots){
          const dS=distance(p,s);
          if(dS>=5.5&&dS<=29.5&&(s.lethal||s.danger>=2)&&beliefs.some(b=>distance(b,s)<10)&&!(p.retreatUntil>this.time&&(dS<10.0||this.map.sightline(p,s)))){
            heSpots.push({point:{x:s.x,z:s.z},evidence:.48+Math.min(.3,s.danger*.08),label:`Chip HE onto repeat defender angle ${this.map.callout(s)}`});
          }
        }
      }
      const rankedHe=heSpots
        .filter(cand=>!reserved('he',cand.point)&&heAllySafe(cand.point))
        .map(cand=>{
          const concealedBonus=!this.map.sightline(p,cand.point)?.40:0;
          const score=1.08+cand.evidence*1.15+concealedBonus+damageUtilBias*.44+oppAdapt*.18+utilSkill*.22-(heCold?.18:0)-Math.max(0,conservationPull);
          return {...cand,score};
        })
        .sort((a,b)=>b.score-a.score);
      if(rankedHe.length&&rankedHe[0].score>.88){
        const topTries=rankedHe.slice(0,3);
        candidates.push({kind:'he',id:'chip_damage_he',score:topTries[0].score,execute:()=>{
          for(const chosen of topTries){
            const splash=this.findUtilityCornerSplash(p,chosen.point,4.0);
            if(heAllySafe(splash)&&this.throwUtility(p,'he',splash)){
              this.radio(p,`Nading ${this.map.callout(splash)} for chip damage!`);
              return chosen.label;
            }
          }
          return;
        }});
      }
    }
    if(!p.attacking&&p.smoke&&p.retreatUntil<=this.time&&tendency&&tendency.area!=='Mid'&&tendency.earlyWeight>0){
      // Scaled by how firmly early pressure was shown there; an opening read that fades as the round moves on.
      const earlyRead=clamp(tendency.earlyWeight/1.8,0,1);
      const gate=this.rankGeneratedSpots(p,tactical[tendency.area].entries)[0];
      if(distance(p,gate)<18&&!smokeAt(gate)&&!fireAt(gate)){
        candidates.push({kind:'smoke',id:'ct_tendency_smoke',score:(.78+infoSkill*.65+delayUtilBias*.35)*(.4+earlyRead*.9)-Math.max(0,this.liveElapsed-18)*.06,execute:()=>{
          if(!this.throwUtility(p,'smoke',gate))return;
          this.radio(p,`Delaying the ${tendency.area} choke they used early - current positions unknown.`);
          return 'Anticipate previously observed early pressure with delay smoke';
        }});
      }
    }
    if(p.attacking&&!(execute.mode==='execute'&&liveOrderActive(execute,this.time))&&p.smoke&&p.channel===0&&this.remaining>20&&!p.bomb&&p.retreatUntil<=this.time&&this.bomb.status!=='dropped') {
      const siteEntries=tactical[this.site].entries;
      const nearLane=distance(p,sites[this.site])<30||siteEntries.some(e=>distance(p,e)<26);
      if(nearLane){
        if(!p.smokeLineupId){
          const lineups=this.roundSmokes.filter(lineup=>lineup.attacking&&(lineup.site===this.site||lineup.site==='Mid')&&(lineup.phase==='opening'||lineup.phase==='control'||lineup.phase==='execute')&&!this.smokeLineupCovered(p.team,lineup)&&!reserved('smoke',lineup.target));
          const throwers=allies.filter(a=>a.attacking&&a.hp>0&&a.smoke>0&&!a.bomb&&a.channel===0&&!this.duelCommitted(a))
            .sort((a,b)=>Number(this.duty(b)==='support')-Number(this.duty(a)==='support')||Number(b.role==='caller')-Number(a.role==='caller')||a.slot-b.slot);
          const nearbyLineup=lineups.find(l=>distance(p,l.position)<28&&!allies.some(a=>a!==p&&a.smokeLineupId===l.id));
          const lineup=nearbyLineup??lineups[throwers.indexOf(p)];
          if(lineup&&distance(p,lineup.position)<28){
            candidates.push({id:'t_smoke_lineup',score:1.14+visionDenialBias*.35+coordSkill*.25,execute:()=>this.assignSmokeLineup(p,lineup)?`Set up the ${lineup.name} smoke lineup`:undefined});
          }
        }
        const advancingToChoke=siteEntries.find(e=>allies.some(a=>!a.bomb&&(distance(a,e)<20||(this.toldNear(p,a,e,8)&&distance(a,e)<24))));
        const watchHold=advancingToChoke&&tactical[this.site].holds.find(h=>distance(h,advancingToChoke)<24&&this.map.sightline(h,advancingToChoke)&&!smokeAt(h));
        if(advancingToChoke&&watchHold){
          const midPt=this.map.safePoint({x:advancingToChoke.x+(watchHold.x-advancingToChoke.x)*.58,z:advancingToChoke.z+(watchHold.z-advancingToChoke.z)*.58,level:advancingToChoke.level});
          if(distance(p,midPt)>=6&&distance(p,midPt)<=27&&(distance(p,midPt)<=19||this.map.sightline(p,midPt,2.6,2.6))&&!smokeAt(midPt)){
            candidates.push({kind:'smoke',id:'t_crossfire_smoke',score:1.18+visionDenialBias*.35+coordSkill*.2,execute:()=>{
              if(!this.throwUtility(p,'smoke',midPt))return;
              const planItem=execute.utilityPlan?.find(u=>!u.completed&&u.kind==='smoke');
              if(planItem){this.commitUtilityPlan(p,planItem);}
              this.radio(p,`Smoking ${this.map.callout(midPt)} crossfire before we take ${this.site} lane!`,true);
              return `Smoke ${this.site} crossfire before entering the lane`;
            }});
          }
        }
      }
    }
    if(p.smoke>0&&!p.bomb&&p.channel===0&&this.remaining>18&&!this.duelCommitted(p)&&p.retreatUntil<=this.time){
      const fadingChain=p.knownSmokes.find(s=>s.expires-this.time>.8&&s.expires-this.time<=3.8
        &&distance(p,s)>5&&distance(p,s)<19&&!reserved('smoke',s,4.5)
        &&(!p.attacking?distance(s,sites[this.defenseHome(p)])<26:distance(s,sites[this.site])<26));
      if(fadingChain){
        candidates.push({kind:'smoke',id:'chain_smoke',score:1.05+delayUtilBias*.35+visionDenialBias*.25,execute:()=>{
          if(!this.throwUtility(p,'smoke',{x:fadingChain.x,z:fadingChain.z,level:fadingChain.level}))return;
          this.radio(p,`Re-smoking ${this.map.callout(fadingChain)} before it fades!`);
          return `Chain smoke on fading ${this.map.callout(fadingChain)} choke`;
        }});
      }
    }
    // P6: fake utility exists only for the sellers of an active fake order, scored from that call's value. No
    // round-start window, archetype or lurker/caller restriction.
    const fakeOrder=this.informationOrders[p.team],offSite=p.attacking&&fakeOrder.responders.includes(p.id)?this.fakeSite:undefined;
    const fakeValue=offSite?fakeOrder.strength:0;
    if(offSite&&distance(p,sites[offSite])<28){
      const fakePoint=tactical[offSite].entries[0];
      if(p.flash&&distance(p,fakePoint)<22&&!reserved('flash',fakePoint)){
        candidates.push({kind:'flash',id:'fake_flash',score:.6+.6*fakeValue+fakeUtilBias*.75,execute:()=>{
          if(!this.throwUtility(p,'flash',fakePoint))return;
          openRotationExploitWindow(this.timing[p.team],this.map,this.site,'fake',this.time,`Fake flash at ${offSite} — hit ${this.site} before rotators recover!`);
          return `Throw decoy flash toward ${offSite} to sell the fake`;
        }});
      }
      if(p.smoke&&distance(p,fakePoint)<22&&!smokeAt(fakePoint)){
        candidates.push({kind:'smoke',id:'fake_smoke',score:.7+.7*fakeValue+fakeUtilBias*.65,execute:()=>{
          if(!this.throwUtility(p,'smoke',fakePoint))return;
          openRotationExploitWindow(this.timing[p.team],this.map,this.site,'fake',this.time,`Fake smoke at ${offSite} — exploit rotator pull to ${this.site}!`);
          return `Smoke ${offSite} choke to draw rotations`;
        }});
      }
      if(p.ammo>10&&!p.reload&&p.equipped===p.weapon&&p.weaponReady===0&&this.time>=p.nextShot&&this.time-p.lastShot>1.8&&distance(p,fakePoint)<24&&this.map.sightline(p,fakePoint)){
        candidates.push({id:'fake_decoy_shot',score:.55+.6*fakeValue+fakeUtilBias*.5,execute:()=>{
          p.aimFocus={point:{...fakePoint},source:'contact',until:this.time+.6,from:{x:p.x,z:p.z}};
          this.turn(p,heading(p,fakePoint));
          if(Math.abs(angle(heading(p,fakePoint)-p.yaw))<.35&&this.manualAimPoint(p,`decoy:${p.id}`,fakePoint,this.map.terrain.groundHeight(fakePoint)+1.3,false,4)){
            const decoyTarget={id:`decoy:${p.id}`,team:other(p.team),x:fakePoint.x,z:fakePoint.z,yaw:0,hp:100,blinded:0,lastShot:-100,channel:0,flashedBy:undefined,crouch:false,jumpY:this.map.terrain.groundHeight(fakePoint),speed:0} as Actor;
            this.fire(p,decoyTarget);
            openRotationExploitWindow(this.timing[p.team],this.map,this.site,'fake',this.time,`Fake pressure at ${offSite} — strike ${this.site}!`);
            this.radio(p,`Making noise at ${offSite} to pull their rotators!`);
            return `Fire decoy bursts toward ${offSite}`;
          }
          return;
        }});
      }
    }
    const siteEntries=tactical[this.site].entries;
    const entry=allies.find(a=>a!==p&&!a.bomb&&this.duty(a)==='entry'&&(distance(a,sites[this.site])<24||siteEntries.some(e=>distance(a,e)<20)))
      ??(p.attacking&&!p.bomb&&this.liveElapsed<48?allies.find(a=>a!==p&&!a.bomb&&siteEntries.some(e=>distance(a,e)<18)):undefined);
    const support=allies.filter(a=>a!==entry&&!a.bomb&&(a.flash>0||a.incendiary>0||a.he>0)).sort((a,b)=>Number(this.duty(b)==='support')-Number(this.duty(a)==='support')||Number(b.role==='caller')-Number(a.role==='caller')||a.slot-b.slot)[0];
    const entryAdvancing=entry&&(entry.speed>.35||((told)=>!!told&&(distance(told,sites[this.site])+1<distance(entry,sites[this.site])||siteEntries.some(e=>distance(told,e)<10)))(this.knownGoal(p,entry))
      ||!!known&&known.age<2&&distance(known,entry)<20||execute.mode==='execute'&&execute.executePhase==='breach'&&liveOrderActive(execute,this.time));
    if(p.attacking&&!p.bomb&&entry&&entryAdvancing&&(p===support||this.duty(p)==='support'||p.flash>0||p.incendiary>0||p.he>0)){
      const nearChoke=siteEntries.slice().sort((a,b)=>distance(entry,a)-distance(entry,b))[0]??sites[this.site];
      // Each grenade is timed against the entry's forecast arrival at the choke (P14 step 4), replacing distance bands:
      // a fire should be burning when the entry arrives, an HE land just before, a flash pop as the entry swings.
      const entryEta=this.forecastTeammate(p,entry,nearChoke).eta;
      const grenadeLead=(kind:LiveGrenadeKind)=>liveDrawTime(kind)+1.5;
      const arrivalFit=(lead:number,after:number,soft:number)=>liveArrivalFit(entryEta,lead,after,soft);
      const hold=tactical[this.site].holds.filter(h=>distance(p,h)<28&&(!reserved('incendiary',h))).sort((a,b)=>distance(nearChoke,a)-distance(nearChoke,b)||distance(entry,a)-distance(entry,b))[0];
      if(hold&&p.incendiary&&!fireAt(hold)&&!smokeAt(hold)){
        const holdEvidence=liveIntelBeliefs(p.intel,this.time).some(b=>b.age<4&&b.certainty>=.35&&distance(b,hold)<8)?.42
          :(p.patterns.some(h=>distance(h,hold)<7)?.18:-.22);
        const mollyTiming=arrivalFit(grenadeLead('incendiary'),5,1.5)*.9-.45;
        candidates.push({kind:'incendiary',id:'entry_clear_molly',score:.74+holdEvidence+decisionSkill*.38+coordSkill*.30+displaceUtilBias*.28+mollyTiming,execute:()=>{
          if(!this.throwUtility(p,'incendiary',hold))return;
          const planItem=execute.utilityPlan?.find(u=>!u.completed&&u.kind==='incendiary');
          if(planItem){this.commitUtilityPlan(p,planItem);}
          return 'Clear a contested anchor hold with fire';
        }});
      }
      const heHoldEvidence=!!hold&&!!known&&known.age<2.2&&known.radius<4.5
        &&(known.source==='sight'||known.source==='gunfire'||(known.source==='damage'&&known.uncertainty<=2.8))
        &&distance(known,hold)<6.5&&distance(p,hold)<=24.5;
      if(hold&&p.he&&p.retreatUntil<=this.time&&heHoldEvidence&&this.liveElapsed>=8&&!reserved('he',hold)&&this.map.sightline(hold,nearChoke)){
        const heTiming=arrivalFit(grenadeLead('he'),2.5,1.2)*.9-.45;
        candidates.push({kind:'he',id:'entry_lane_he',score:1.22+damageUtilBias*.45+coordSkill*.25+heTiming,execute:()=>{
          if(!this.throwUtility(p,'he',hold))return;
          const planItem=execute.utilityPlan?.find(u=>!u.completed&&u.kind==='he');
          if(planItem){this.commitUtilityPlan(p,planItem);}
          return 'HE a contested lane angle before swinging';
        }});
      }
      const entryThreat=this.siteFlashThreats(p,this.site,entry)[0];
      const recentTeamEntryFlash=this.utilityLog.some(e=>e.team===p.team&&e.round===this.round&&e.intent.grenade==='flash'&&this.time-e.at<3.2);
      const liveEntryIntel=!!entryThreat&&liveIntelBeliefs(p.intel,this.time).some(b=>b.age<3.5&&b.certainty>=.4&&distance(b,entryThreat)<8);
      const habitEntryIntel=!!entryThreat&&p.patterns.some(h=>distance(h,entryThreat)<7&&h.rounds.some(r=>r<this.round&&r>=this.round-5));
      const threatUnclearOrLive=!!entryThreat&&(liveEntryIntel||habitEntryIntel||sampleInfluenceUncertainty(this.influenceGrid(p.team),entryThreat,this.time)>=.48);
      // The pop lands as the entry swings, or on a fresh contact at the site.
      const flashTiming=Math.max(arrivalFit(grenadeLead('flash'),.6,1.2),!!known&&known.age<2.5&&distance(known,sites[this.site])<22?1:0)*.9-.45;
      if(p.flash&&p.retreatUntil<=this.time&&!recentTeamEntryFlash&&entryThreat&&p===this.supportFlasher(entry,allies,entryThreat)&&threatUnclearOrLive
        &&distance(p,entryThreat)>=8.5&&distance(p,entryThreat)<=31&&!reserved('flash',entryThreat,6)){
        const intelEvidenceBonus=liveEntryIntel?.45:habitEntryIntel?.16:-.45;
        candidates.push({kind:'flash',id:'entry_pop_flash',score:.92+intelEvidenceBonus+popFlashBias*.38+coordSkill*.30+flashTiming,execute:()=>{
          if(!this.throwUtility(p,'flash',entryThreat,undefined,undefined,entry,{actorId:entry.id,threat:entryThreat}))return;
          const planItem=execute.utilityPlan?.find(u=>!u.completed&&u.kind==='flash');
          if(planItem){this.commitUtilityPlan(p,planItem);}
          return 'Pop-flash the known entry angles for the advancing entry';
        }});
      }
    }
    // Choke smoke-clearing HE.
    if(p.attacking&&p.he&&p.retreatUntil<=this.time&&this.remaining>18){
      const chokeSmoke=p.knownSmokes.find(s=>s.expires>this.time+4&&distance(p,s)>=4&&distance(p,s)<21
        &&siteEntries.some(e=>distance(s,e)<s.radius+2));
      const readySwinger=chokeSmoke&&allies.some(a=>a!==p&&a.ammo>0&&a.reload<=0&&a.blinded<.2&&a.weaponReady<=0&&a.equipped===a.weapon
        &&distance(a,chokeSmoke)<18&&Math.cos(angle(heading(a,chokeSmoke)-a.yaw))>.30&&this.map.sightline(a,chokeSmoke));
      if(chokeSmoke&&readySwinger&&!reserved('he',chokeSmoke)){
        candidates.push({kind:'he',id:'choke_smoke_he',score:.92+smokeClearBias*.75,execute:()=>{
          if(!this.throwUtility(p,'he',{x:chokeSmoke.x,z:chokeSmoke.z}))return;
          this.radio(p,`Nading the ${this.map.callout(chokeSmoke)} choke smoke — swing through the gap!`);
          return 'Clear choke smoke with HE for a coordinated entry';
        }});
      }
    }
    // Space-taking & recon pop-flash candidate: continuously values popping a wide flash into stale/contested space ahead.
    if(p.flash>0&&!p.target&&!p.bomb&&this.liveElapsed>=8&&p.retreatUntil<=this.time&&execute.mode!=='rotate'&&!(entry&&!entryAdvancing)){
      const inferred=this.inferRemainingOpponentLocations(p,allies).map(c=>({key:`inferred:${c.lane}`,point:c.point,bonus:c.confidence*.31+c.likelihood*.3}));
      const siteFocus:'A'|'B'=p.attacking?this.site:this.defenseHome(p);
      const rCands=[
        ...liveAssaultApproaches(siteFocus,p,this.map).map(c=>({...c,bonus:0})),
        ...tactical[siteFocus].holds.map((h,i)=>({key:`hold:${siteFocus}:${i}`,point:h,bonus:.10})),
        {key:'mid:control',point:tactical.mid.control,bonus:.05},
        ...inferred,
      ];
      const route=[...p.path.slice(0,10),...(p.goal?[p.goal]:[])];
      const holds=[...tactical.A.holds,...tactical.B.holds];
      const plausible=(c:{point:FpsPoint;bonus:number})=>c.bonus>=.075||dangerSpots.some(s=>distance(s,c.point)<6.5)||holds.some(h=>distance(h,c.point)<5.5);
      const stale=rCands
        .filter(c=>distance(p,c.point)>7.5&&distance(p,c.point)<27&&!allies.some(a=>distance(a,c.point)<6)
          &&route.some(w=>distance(w,c.point)<10)&&plausible(c))
        .map(c=>({c,u:sampleInfluenceUncertainty(grid,c.point,this.time)+c.bonus}))
        .filter(item=>item.u>=.62)
        .sort((a,b)=>b.u-a.u)[0];
      if(stale&&!reserved('flash',stale.c.point,7)){
        const burst={x:stale.c.point.x,z:stale.c.point.z};
        const pop=this.flashPopSpot(p,burst,p);
        if(pop&&this.flashThrowAvailable(p,pop)&&!this.flashAlliesExposed(p,allies,pop)){
          const clutchUtilBias=allies.length===1?this.tVal(p,'clutchUtility'):.5;
          const hasObservedDanger=(stale.c.key.startsWith('inferred:')&&stale.c.bonus>=.12)||dangerSpots.some(s=>distance(s,stale.c.point)<6.5);
          if(hasObservedDanger){
            const shortRangeBoost=.24*clamp(2-4*this.rangeAdvantage(p)(distance(p,burst)),0,1);
            const roleFit=(p.decision==='probe'?.28:0)+(this.duty(p)==='lurker'&&!entry?.22:0)+(p.attacking&&!entry&&p.flash>=2?.18:0)+(!p.attacking&&!p.territoryTask&&p.decision!=='probe'?-.35:0);
            const score=.46+stale.u*.34+.28+shortRangeBoost+selfFlashBias*.34+popFlashBias*.22+clutchUtilBias*.18+roleFit;
            candidates.push({kind:'flash',id:'recon_flash',score,execute:()=>{
              if(!this.throwUtility(p,'flash',pop,undefined,undefined,false))return;
              this.radio(p,`Pop-flashing ${this.map.callout(burst)} before taking space!`);
              return 'Throw a space-taking pop-flash into uncleared angle';
            }});
          }
        }
      }
    }
    if(!known||known.age>3||known.certainty<.48){
      if(p.attacking&&!this.diagnostics.staticRoles){
        const dangerSpot=dangerSpots
          .find(s=>(s.lethal||s.danger>=2)&&distance(p,s)>6&&distance(p,s)<22&&!allies.some(a=>distance(a,s)<5.5));
        if(dangerSpot){
          const spotPt={x:dangerSpot.x,z:dangerSpot.z};
          if(p.incendiary>0&&!fireAt(spotPt)&&!smokeAt(spotPt)){
            candidates.push({kind:'incendiary',id:'danger_pre_molly',score:.75+oppAdapt*.65+displaceUtilBias*.25,execute:()=>{
              if(!this.throwUtility(p,'incendiary',spotPt))return;
              if(p.behavior)observeFpsBehavior(p.behavior,'opponentAdjustment',true);
              this.radio(p,`Pre-mollying ${this.map.callout(spotPt)} — they held that angle in previous rounds!`);
              return `Pre-clear observed danger spot at ${dangerSpot.area} with incendiary`;
            }});
          }
        }
      }
      // Even before personal intel refreshes, a teammate actively firing has lawful target coordinates to support with HE/molly.
      const activeFightMate=allies.find(a=>a!==p&&!a.bomb&&(!!a.target||!!a.peek)&&!!(a.aimPoint??a.contact));
      if(activeFightMate&&!p.target&&!p.bomb&&(p.he>0||p.incendiary>0)){
        const fPt=(activeFightMate.aimPoint??activeFightMate.contact)!;
        if(distance(p,fPt)>=5.5&&distance(p,fPt)<=30.0&&(p.retreatUntil<=this.time||distance(p,fPt)>=10)){
          const spHe=this.findUtilityCornerSplash(p,fPt,4.2);
          if(p.he>0&&heAllySafe(spHe)&&!reserved('he',spHe)){
            candidates.push({kind:'he',id:'early_support_fight_he',score:1.68+damageUtilBias*.42+coordSkill*.22,execute:()=>{
              if(!this.throwUtility(p,'he',spHe))return;
              this.radio(p,`Nading ${activeFightMate.name}'s fight at ${this.map.callout(spHe)}!`);
              return 'Support teammate firefight with corner-splash HE';
            }});
          }
          const spFire=this.findUtilityCornerSplash(p,fPt,3.4);
          if(p.incendiary>0&&!fireAt(spFire)&&!smokeAt(spFire)&&!allies.some(a=>distance(a,spFire)<4.5)&&!reserved('incendiary',spFire)){
            candidates.push({kind:'incendiary',id:'early_support_fight_molly',score:1.48+displaceUtilBias*.40+coordSkill*.20,execute:()=>{
              if(!this.throwUtility(p,'incendiary',spFire))return;
              this.radio(p,`Mollying ${activeFightMate.name}'s fight at ${this.map.callout(spFire)}!`);
              return 'Flush enemy in teammate firefight with incendiary';
            }});
          }
        }
      }
      return selectBestUtilityCandidate(candidates,keepWeaponScore,kind=>this.utilityReserveValue(p,kind));
    }

    // Intel-driven mid-round candidates (known is fresh and confident).
    if(p.flash&&p.retreatUntil>this.time&&this.time-p.damageAt<1.8&&distance(p,known)<15&&known.age<1.0&&known.certainty>=.65&&known.source==='sight'){
      const escapeBurst=this.flashPopSpot(p,known,p);
      if(escapeBurst&&!this.flashAlliesExposed(p,allies,escapeBurst)){
        candidates.push({kind:'flash',id:'escape_flash',score:1.65+selfFlashBias*.35,execute:()=>{
          if(!this.throwUtility(p,'flash',escapeBurst,undefined,undefined,false))return;
          this.radio(p,'Flashing off my retreat — resetting angle!');
          return 'Escape flash while disengaging from pressure';
        }});
      }
    }
    const area=liveIntelArea(known,this.map.intelArea);
    if(area==='Mid'){
      const lineup=this.roundSmokes.find(l=>l.attacking===p.attacking&&l.site==='Mid');
      if(lineup&&this.duty(p)!=='anchor'&&!p.bomb&&p.smoke>0&&distance(p,lineup.position)<14){
        candidates.push({id:'mid_smoke_lineup',score:.85+infoSkill*.55+visionDenialBias*.25,execute:()=>this.assignSmokeLineup(p,lineup)?`Deny the reported Mid angle with ${lineup.name}`:undefined});
      }
    }
    const threat=assessLiveWeaponThreat(known.weaponHint,distance(p,known));
    if(known.age<2.8&&known.certainty>=.5&&threat.avoidDryPeek){
      if((known.weaponHint==='sniper'||known.weaponHint==='heavy')&&p.smoke>0&&!p.bomb){
        const lineup=this.roundSmokes.find(l=>l.attacking===p.attacking&&(l.site===area||(area==='Mid'&&l.phase==='control'))&&!this.smokeLineupCovered(p.team,l)&&!reserved('smoke',l.target));
        if(lineup&&distance(p,lineup.position)<16){
          candidates.push({id:'counter_weapon_lineup',score:1.38+counterUtilBias*.35+visionDenialBias*.2,execute:()=>{
            if(!this.assignSmokeLineup(p,lineup))return;
            this.radio(p,`Smoking off the ${known.weaponHint==='sniper'?'AWP':'Negev'} angle at ${this.map.callout(known)}!`);
            return `Smoke lineup to shut down reported ${known.weaponHint} sightline`;
          }});
        }
        const blockSpot=this.map.safePoint({x:p.x+(known.x-p.x)*.55,z:p.z+(known.z-p.z)*.55,level:p.level});
        if(p.retreatUntil<=this.time&&distance(p,known)>12&&distance(p,blockSpot)<19&&!smokeAt(blockSpot)&&!reserved('smoke',blockSpot)){
          candidates.push({kind:'smoke',id:'counter_weapon_smoke',score:1.32+counterUtilBias*.35+visionDenialBias*.2,execute:()=>{
            if(!this.throwUtility(p,'smoke',blockSpot))return;
            this.radio(p,`Throwing smoke to cut off the ${known.weaponHint==='sniper'?'sniper':'heavy'} at ${this.map.callout(known)}!`);
            return `Throw smoke to deny ${known.weaponHint} sightline`;
          }});
        }
      }
      if(known.weaponHint==='shotgun'&&distance(p,known)<13){
        if(p.incendiary>0&&!fireAt(known)&&!smokeAt(known)){
          candidates.push({kind:'incendiary',id:'counter_shotgun_molly',score:1.45+displaceUtilBias*.35,execute:()=>{
            if(!this.throwUtility(p,'incendiary',known))return;
            this.radio(p,`Mollying the shotgun corner at ${this.map.callout(known)}!`);
            return 'Flush reported shotgun corner with incendiary';
          }});
        }
        if(p.he>0&&p.retreatUntil<=this.time&&known.age<1.5&&distance(p,known)>=5&&!reserved('he',known)){
          candidates.push({kind:'he',id:'counter_shotgun_he',score:1.4+damageUtilBias*.4,execute:()=>this.throwUtility(p,'he',known)?'Punish reported close-range shotgun hold with HE':undefined});
        }
      }
      if(p.flash>0&&p.retreatUntil<=this.time&&distance(p,known)<28&&!reserved('flash',known)){
        if(!this.flashAlliesExposed(p,allies,known)){
          candidates.push({kind:'flash',id:'counter_weapon_flash',score:1.25+counterUtilBias*.3+popFlashBias*.3,execute:()=>{
            if(!this.throwUtility(p,'flash',known))return;
            this.radio(p,`Flashing the ${known.weaponHint} angle at ${this.map.callout(known)} — don't dry peek!`);
            return `Flash reported ${known.weaponHint} threat before peeking`;
          }});
        }
      }
    }
    const evidence=assessLiveIntel(p.intel,this.time,this.map.intelArea)[area];
    const gate=area==='Mid'?tactical.mid.control:this.rankGeneratedSpots(p,tactical[area].entries)[0];
    const conservePenalty=this.remaining<(32+utilConserve*16)&&totalUtility===1&&this.knownEnemyCount(p.team)>=3&&known.source==='footstep'&&evidence.identified===0&&!evidence.corroborated?.55:0;
    if(p.smoke>0&&!p.bomb&&this.fires.length){
      const blockingFire=this.fires.find(f=>f.team!==p.team&&f.expires>this.time+2&&distance(p,f)<20&&distance(p,f)>4&&!reserved('smoke',f,4));
      if(blockingFire){
        candidates.push({kind:'smoke',id:'extinguish_fire',score:.72+smokeExtinguishBias*.85-conservePenalty,execute:()=>{
          if(!this.throwUtility(p,'smoke',{x:blockingFire.x,z:blockingFire.z,level:blockingFire.level}))return;
          this.radio(p,`Smoking out their molly at ${this.map.callout(blockingFire)}!`);
          return 'Extinguish enemy incendiary with counter-smoke';
        }});
      }
    }
    const recentTeamHes=this.utilityLog.filter(e=>e.team===p.team&&e.intent.grenade==='he'&&e.outcome).slice(-4);
    const heColdStreak=recentTeamHes.length>=3&&recentTeamHes.every(e=>!e.outcome!.achieved);
    if(p.he&&p.retreatUntil<=this.time){
      const smokeToClear=p.knownSmokes.find(s=>{
        if(s.expires<=this.time+4||distance(p,s)<4||distance(p,s)>=22)return false;
        const blocksContact=known.age<6.0&&known.certainty>=.35&&distance(s,known)<10
          &&liveSmokeOccludes(p,known,(p.crouch?1.08:1.6)+p.jumpY,this.map.terrain.groundHeight(known)+1.3,s,this.time);
        const blocksChoke=p.attacking&&distance(s,gate)<5.5&&distance(p,gate)<20&&this.remaining>18&&allies.some(a=>a!==p&&distance(a,s)<15);
        return blocksContact||blocksChoke;
      });
      const readyPeek=smokeToClear&&allies.some(a=>a!==p&&a.ammo>0&&a.reload<=0&&a.blinded<.2&&a.weaponReady<=0&&a.equipped===a.weapon
        &&distance(a,smokeToClear)<16&&(a.target||a.decision==='pressure'||(p.attacking&&distance(smokeToClear,gate)<5.5))
        &&Math.cos(angle(heading(a,smokeToClear)-a.yaw))>.35&&this.map.sightline(a,smokeToClear));
      if(smokeToClear&&readyPeek&&!reserved('he',smokeToClear)){
        candidates.push({kind:'he',id:'smoke_clear_he',score:.9+smokeClearBias*.75,execute:()=>{
          if(!this.throwUtility(p,'he',{x:smokeToClear.x,z:smokeToClear.z}))return;
          this.radio(p,`Nading the ${this.map.callout(smokeToClear)} smoke — swing through the gap!`);
          return 'Clear smoke with HE for a coordinated peek';
        }});
      }
    }
    const litTarget=!!known.lit&&known.age<2.8&&known.radius<5.5&&distance(p,known)>=5&&distance(p,known)<=30;
    const concealedKnown=!this.map.sightline(p,known)||p.knownSmokes.some(s=>s.expires>this.time+1&&liveSmokeOccludes(p,known,(p.crouch?1.08:1.6)+p.jumpY,this.map.terrain.groundHeight(known)+1.3,s,this.time));
    if(p.he&&(p.retreatUntil<=this.time||(concealedKnown&&distance(p,known)>=10))&&distance(p,known)>=5&&distance(p,known)<=30&&(litTarget||(known.age<2.8&&known.certainty>=.38-(damageUtilBias-.5)*.08&&known.radius<5.8))){
      const nearFire=this.fires.find(f=>f.expires>this.time+1&&distance(f,known)<5.5&&(f.team===p.team||this.observablePoint(p,f)));
      if(nearFire&&(known.source==='sight'||(known.source==='damage'&&known.uncertainty<=2.5))){
        const d=distance(p,nearFire)||1,flush={x:nearFire.x+(nearFire.x-p.x)/d*1.8,z:nearFire.z+(nearFire.z-p.z)/d*1.8};
        if(!reserved('he',flush)){
          candidates.push({kind:'he',id:'fire_combo_he',score:1.52+damageUtilBias*.4,execute:()=>this.throwUtility(p,'he',flush)?'Combine HE behind active fire to punish retreat':undefined});
        }
      }
      const sample=known.enemyId?p.motionSamples.get(known.enemyId):undefined;
      const sampleSpd=sample&&sample.samples>=2&&Math.abs(sample.at-known.observed)<.4?Math.hypot(sample.vx,sample.vz):0;
      const behindCoverOrHolding=(!this.map.sightline(p,known)||sampleSpd<2.1)&&distance(p,known)<=30.0;
      const tightSight=known.source==='sight'&&known.age<2.2&&known.radius<4.4&&behindCoverOrHolding;
      const tightAudio=!heColdStreak&&(known.source==='gunfire'||(known.source==='damage'&&known.uncertainty<=3.2))
        &&known.age<2.0&&known.radius<4.8&&behindCoverOrHolding&&(evidence.identified>=1||evidence.corroborated);
      const chokeStack=!heColdStreak&&(evidence.identified>=1||evidence.corroborated)&&known.age<2.2
        &&distance(known,gate)<9.0&&distance(p,gate)>=5.5&&distance(p,gate)<=30.0;
      if(litTarget||tightSight||tightAudio||chokeStack){
        const rawTarget:FpsPoint=chokeStack&&!litTarget&&!tightSight?{x:gate.x,z:gate.z,level:gate.level}:this.predictUtilityLanding(p,known,LIVE_UTILITY_FUSES.heFuse*.60);
        const heTarget=this.findUtilityCornerSplash(p,rawTarget,4.0);
        if(heAllySafe(heTarget)&&!reserved('he',heTarget)){
          const score=(litTarget?1.72:chokeStack?(evidence.identified>=2?1.52:1.32):1.56)+damageUtilBias*.48+known.certainty*.18-(heColdStreak?.28:0);
          candidates.push({kind:'he',id:'damage_he',score,execute:()=>this.throwUtility(p,'he',heTarget)?(litTarget?`Finish lit enemy at ${this.map.callout(heTarget)} with HE`:chokeStack?'Stack HE on corroborated choke pressure':`HE the predicted ${area} contact`):undefined});
        }
      }
    }
    if(p.incendiary&&known.age<2.6&&known.certainty>=.44-(counterUtilBias-.5)*.08&&known.radius<5.5&&distance(p,known)<27.5&&!fireAt(known)&&!smokeAt(known)
      &&(p.attacking?distance(p,sites[this.site])<24:evidence.identified>=1||evidence.strength>.42-(delayUtilBias-.5)*.1)){
      const burnLead=this.findUtilityCornerSplash(p,this.predictUtilityLanding(p,known,.75),3.2);
      candidates.push({kind:'incendiary',id:'burn_crossing',score:1.28+displaceUtilBias*.45+known.certainty*.25-conservePenalty,execute:()=>this.throwUtility(p,'incendiary',burnLead)?`Burn the predicted ${area} crossing`:undefined});
    }
    if(!p.attacking&&p.smoke&&p.retreatUntil<=this.time&&evidence.identified>=2&&distance(p,gate)<18&&!smokeAt(gate)&&!fireAt(gate)){
      candidates.push({kind:'smoke',id:'ct_delay_pressure_smoke',score:1.18+visionDenialBias*.4+delayUtilBias*.25-conservePenalty,execute:()=>this.throwUtility(p,'smoke',gate)?`Delay reported ${area} pressure while support arrives`:undefined});
    }
    if(!p.attacking&&!p.tradeContext&&!p.tradeSwing&&p.smoke&&p.retreatUntil<=this.time){
      const chokes=[{name:tactical.chokes[0]?.name??'B entry',area:'B' as const,point:tactical.B.entries[0]},{name:tactical.chokes[1]?.name??'A entry',area:'A' as const,point:tactical.A.entries[0]}];
      for(const choke of chokes){
        if(distance(p,choke.point)<19&&!smokeAt(choke.point)&&!fireAt(choke.point)){
          const earlyRound=this.remaining>45&&this.bomb.status==='carried';
          const threatened=area===choke.area&&(earlyRound?(evidence.identified>=2||evidence.corroborated||evidence.strength>0.56-(delayUtilBias-.5)*.1):(evidence.identified>=1||evidence.strength>0.4));
          if(threatened){
            candidates.push({kind:'smoke',id:`ct_choke_smoke_${choke.area}`,score:1.12+delayUtilBias*.4+visionDenialBias*.2-conservePenalty,execute:()=>{
              if(!this.throwUtility(p,'smoke',choke.point))return;
              this.radio(p,`Smoking ${choke.name} to stall the rush — hold cross bro!`,true);
              return `Delay reported ${choke.area} pressure while support arrives`;
            }});
          }
        }
      }
    }
    // Support flashes are driven by physical throw reach & tactical line to the threat — never by standing in an arbitrary proximity circle next to a teammate.
    const entryTeammate=allies.filter(a=>a!==p&&a.attacking&&a.hp>0&&a.ammo>0&&!a.reload&&a.blinded<.2&&distance(a,gate)<24)
      .map(actor=>({actor,value:.55*this.tVal(actor,'flashFollowup')+.35*this.tVal(actor,'spaceCreation')-distance(actor,known)*.065-.5*Number(actor.bomb)}))
      .sort((a,b)=>b.value-a.value)[0]?.actor;
    if(entryTeammate&&p.retreatUntil<=this.time&&p.flash){
      const flashTarget=known.age<1.8&&(known.source==='sight'||(known.source==='damage'&&known.uncertainty<=2.5)||known.source==='gunfire')&&distance(entryTeammate,known)>=4.5&&distance(known,gate)<22
        ?{x:known.x,z:known.z,level:known.level}
        :(area==='A'||area==='B')&&distance(p,gate)<=28?this.siteFlashThreats(p,area,entryTeammate)[0]:undefined;
      if(flashTarget&&distance(p,flashTarget)<=29&&p===this.supportFlasher(entryTeammate,allies,flashTarget)){
        const burst=this.flashPopSpot(p,flashTarget,entryTeammate);
        if(burst&&distance(p,burst)<=29&&!this.flashAlliesExposed(p,allies,burst)&&!reserved('flash',burst)){
          const hasLiveKnown=known.age<1.8&&(known.source==='sight'||(known.source==='damage'&&known.uncertainty<=2.5)||known.source==='gunfire')&&distance(known,gate)<22;
          candidates.push({kind:'flash',id:'support_entry_flash',score:(hasLiveKnown?1.48:.88)+popFlashBias*.42+coordSkill*.25,execute:()=>{
            if(!this.throwUtility(p,'flash',burst,undefined,undefined,false,{actorId:entryTeammate.id,threat:flashTarget}))return;
            this.radio(p,`Flashing for you ${entryTeammate.name}, swing on the pop!`,true);
            entryTeammate.nextThink=this.time;
            return `Pop-flash for ${entryTeammate.name}'s entry`;
          }});
        }
      }
    }
    const fighting=allies.find(a=>a!==p&&!a.bomb&&(!!a.target||!!a.peek||(!!a.tradeContext&&this.time<a.tradeContext.until)||(a.decision==='pressure'&&distance(a,known)<18))&&distance(a,known)<24);
    if(fighting&&!p.target&&!p.bomb&&(p.he>0||p.incendiary>0)){
      const fightPt=fighting.aimPoint??(known.age<2.4?known:fighting.contact);
      if(fightPt&&distance(p,fightPt)>=5.5&&distance(p,fightPt)<=30.0&&(p.retreatUntil<=this.time||distance(p,fightPt)>=10)){
        const splashHe=this.findUtilityCornerSplash(p,fightPt,4.2);
        if(p.he>0&&heAllySafe(splashHe)&&!reserved('he',splashHe)){
          candidates.push({kind:'he',id:'support_fight_he',score:1.72+damageUtilBias*.42+coordSkill*.22,execute:()=>{
            if(!this.throwUtility(p,'he',splashHe))return;
            this.radio(p,`Nading ${fighting.name}'s fight at ${this.map.callout(splashHe)}!`);
            return 'Support teammate firefight with corner-splash HE';
          }});
        }
        const splashFire=this.findUtilityCornerSplash(p,fightPt,3.2);
        if(p.incendiary>0&&!fireAt(splashFire)&&!smokeAt(splashFire)&&!allies.some(a=>distance(a,splashFire)<4.8)&&!reserved('incendiary',splashFire)){
          candidates.push({kind:'incendiary',id:'support_fight_molly',score:1.62+displaceUtilBias*.40+coordSkill*.20,execute:()=>{
            if(!this.throwUtility(p,'incendiary',splashFire))return;
            this.radio(p,`Mollying ${fighting.name}'s fight at ${this.map.callout(splashFire)}!`);
            return 'Flush enemy in teammate firefight with incendiary';
          }});
        }
      }
    }
    const recentSupportFlash=this.utilityLog.some(e=>e.team===p.team&&e.round===this.round&&e.intent.grenade==='flash'&&this.time-e.at<3.2);
    const concealedFlash=!this.map.sightline(p,known)||p.knownSmokes.some(s=>s.expires>this.time+1&&liveSmokeOccludes(p,known,(p.crouch?1.08:1.6)+p.jumpY,this.map.terrain.groundHeight(known)+1.3,s,this.time));
    if(fighting&&!recentSupportFlash&&!p.tradeContext&&!p.tradeSwing&&p.retreatUntil<=this.time&&p.flash&&known.age<1.8&&(known.source==='sight'||(known.source==='damage'&&known.uncertainty<=2.5)||known.source==='gunfire')&&distance(p,known)<=29&&p===this.supportFlasher(fighting,allies,known)&&(!!fighting.target||(distance(p,known)>=8&&concealedFlash))){
      const flashPoint=this.flashPopSpot(p,known,fighting);
      if(flashPoint&&distance(p,flashPoint)<=29&&!this.flashAlliesExposed(p,allies,flashPoint)&&!reserved('flash',flashPoint)){
        candidates.push({kind:'flash',id:'support_fight_flash',score:1.28+popFlashBias*.4+coordSkill*.25,execute:()=>{
          if(!this.throwUtility(p,'flash',flashPoint,undefined,undefined,false))return;
          this.radio(p,`Flashing for you ${fighting.name}, swing him now!`,true);
          return 'Flash the reported fight for a teammate';
        }});
      }
    }
    // Proactive CT counter-flash when enemies throw execute utility (smoke/flash bloom <2.6s) at home site choke.
    if(!p.attacking&&!p.tradeContext&&!p.tradeSwing&&p.flash>0&&p.retreatUntil<=this.time&&!p.target&&!recentSupportFlash){
      const siteHome=this.defenseHome(p);
      const freshExecUtil=this.utilitySignals[p.team].find(sig=>sig.area===siteHome&&this.time-sig.at<2.6&&(sig.kind==='smoke'||sig.kind==='flash'));
      const chokeTarget=freshExecUtil?tactical[siteHome].entries.slice().sort((a,b)=>distance(p,a)-distance(p,b))[0]:undefined;
      if(chokeTarget&&distance(p,chokeTarget)>=6&&distance(p,chokeTarget)<=24&&!reserved('flash',chokeTarget,6)){
        const counterAgg=this.tVal(p,'counterAggression');
        const pop=this.flashPopSpot(p,chokeTarget,p);
        if(pop&&this.flashThrowAvailable(p,pop)&&!this.flashAlliesExposed(p,allies,pop)){
          candidates.push({kind:'flash',id:'ct_execute_counter_flash',score:1.12+counterAgg*.42+counterUtilBias*.35+popFlashBias*.25,execute:()=>{
            if(!this.throwUtility(p,'flash',pop,undefined,undefined,false))return;
            this.radio(p,`Enemy execute utility on ${siteHome} — counter-flashing ${this.map.callout(chokeTarget)} to stop the flood!`,true);
            return `Counter-flash enemy execute utility at ${siteHome}`;
          }});
        }
      }
    }
    if(!p.attacking&&!p.tradeContext&&!p.tradeSwing&&concealedFlash&&p.flash>0&&p.retreatUntil<=this.time&&!p.target&&!recentSupportFlash
      &&known.age<1.8&&(known.source==='sight'||known.source==='gunfire'||(known.source==='damage'&&known.uncertainty<=2.4))
      &&distance(p,known)>=7&&distance(p,known)<=29){
      const siteHome=this.defenseHome(p);
      const sitePartner=allies.find(a=>a!==p&&!a.attacking&&this.defenseHome(a)===siteHome
        &&(!!a.target||this.time-a.damageAt<1.8||(!!a.contact&&this.time-a.contactAt<1.8)));
      const flashWatcher=sitePartner??p;
      const pop=this.flashPopSpot(p,known,flashWatcher);
      const planned=pop?this.flashThrowAvailable(p,pop):false;
      if(pop&&planned&&distance(p,pop)<=29&&!this.flashAlliesExposed(p,allies,pop)&&!reserved('flash',pop,6)){
        const soloScale=sitePartner?1:.88+selfFlashBias*.22;
        candidates.push({kind:'flash',id:'ct_counter_flash',score:(1.20+popFlashBias*.35+counterUtilBias*.3)*soloScale,execute:()=>{
          if(!this.throwUtility(p,'flash',pop,undefined,undefined,false))return;
          this.radio(p,sitePartner?`Counter-flashing ${this.map.callout(known)} for ${sitePartner.name}!`:`Pop-flashing ${this.map.callout(known)} to contest!`,true);
          return sitePartner?'Counter-flash contested site for teammate':'Self pop-flash contested angle';
        }});
      }
    }
    if(!p.target&&known.age<2.8&&known.certainty>=.38&&known.radius<=6.0
      &&(known.source==='sight'||known.source==='gunfire'||(known.source==='damage'&&known.uncertainty<=3.2))
      &&distance(p,known)>=5.5&&distance(p,known)<=30&&(p.retreatUntil<=this.time||distance(p,known)>=10)&&!allies.some(a=>distance(a,known)<5.2)){
      const concealedFromContact=!this.map.sightline(p,known)||p.knownSmokes.some(s=>s.expires>this.time+1&&liveSmokeOccludes(p,known,(p.crouch?1.08:1.6)+p.jumpY,this.map.terrain.groundHeight(known)+1.3,s,this.time));
      if(concealedFromContact){
        const heLead=this.findUtilityCornerSplash(p,this.predictUtilityLanding(p,known,LIVE_UTILITY_FUSES.heFuse*.60),4.0);
        if(!heColdStreak&&p.he>0&&heAllySafe(heLead)&&!reserved('he',heLead)){
          candidates.push({kind:'he',id:'mid_contact_he',score:1.92+damageUtilBias*.42-conservePenalty,execute:()=>this.throwUtility(p,'he',heLead)?'HE predicted mid-round contact':undefined});
        }
        const fireLead=this.findUtilityCornerSplash(p,this.predictUtilityLanding(p,known,.75),3.2);
        if(p.incendiary>0&&!fireAt(fireLead)&&!smokeAt(fireLead)&&!reserved('incendiary',fireLead)){
          candidates.push({kind:'incendiary',id:'mid_contact_molly',score:1.34+displaceUtilBias*.4-conservePenalty,execute:()=>this.throwUtility(p,'incendiary',fireLead)?'Flush predicted mid-round contact with fire':undefined});
        }
      }
    }
    return selectBestUtilityCandidate(candidates,keepWeaponScore,kind=>this.utilityReserveValue(p,kind));
  }
  /**
   * Who flashes for a teammate taking a fight: ranked by physical throw reach to the threat/pop area,
   * concealment, utility execution, and support tendency — never gated by standing inside a proximity bubble.
   */
  private supportFlasher(mate:Actor,allies:readonly Actor[],threatPoint?:FpsPoint):Actor|undefined {
    const ref=threatPoint??mate;
    if(this.diagnostics.staticRoles)return allies.find(a=>a!==mate&&a.role==='support'&&a.flash>0&&distance(a,ref)<=29);
    let best:Actor|undefined,bestScore=-Infinity;
    for(const a of allies){
      if(a===mate||a.hp<=0||a.flash<=0||a.bomb||this.duelCommitted(a)||distance(a,ref)>29)continue;
      const concealed=threatPoint?!this.map.sightline(a,threatPoint):true;
      const throwDist=distance(a,ref);
      const lurkDiscount=this.duty(a)==='lurker'?-.55:0;
      const score=(this.duty(a)==='support'?.95:0)+(concealed?.42:-.25)+(a.tradeFor===mate.id?-.42:0)+lurkDiscount
        +this.tVal(a,'supportFlash')*.75+this.tVal(a,'teammateCover')*.28+this.skill(a,'utilityExecution',a.skills.teamwork)*.35-throwDist*.022;
      if(score>bestScore||score===bestScore&&best&&a.slot<best.slot){best=a;bestScore=score;}
    }
    return best;
  }
  private perceive(p:Actor) {
    p.knownSmokes=p.knownSmokes.flatMap(known=>{
      const actual=this.smokes.find(smoke=>smoke.id===known.id);
      return actual?[{...actual}]:known.expires>this.time&&!this.observablePoint(p,known)?[known]:[];
    });
    for(const smoke of this.smokes){
      const d=distance(p,smoke),edge={x:smoke.x+(p.x-smoke.x)/(d||1)*Math.min(smoke.radius,d),z:smoke.z+(p.z-smoke.z)/(d||1)*Math.min(smoke.radius,d)};
      const eyeY=(p.crouch?1.08:1.6)+(p.jumpY??0);
      if(p.blinded<.2&&d<30&&(d<smoke.radius||Math.abs(angle(heading(p,edge)-p.yaw))<.82)&&this.map.sightline(p,edge,eyeY,smoke.y)) {
        const existing=p.knownSmokes.find(s=>s.id===smoke.id);
        if(existing)Object.assign(existing,smoke);else p.knownSmokes.push({...smoke});
      }
    }
    this.activeBombSmoke(p);
    const grid=this.influenceGrid(p.team);
    if(p.blinded<.2){
      const eyeY=(p.crouch?1.08:1.6)+(p.jumpY??0);
      const activeSmokes=this.smokes.filter(s=>s.expires>this.time);
      const clearances=this.tacticalClears[p.team],level=p.level??'street';
      let clearance=clearances.get(level);
      if(!clearance){clearance=new Float32Array(grid.lastClearedAt.length);clearances.set(level,clearance);}
      stampInfluenceFov(grid,p,p.yaw,this.time,28,(orig,dx,dz,maxR)=>{
        // Single wall raycast per FOV ray instead of marching 7 sightline() calls.
        const end={x:orig.x+dx*maxR,y:eyeY,z:orig.z+dz*maxR};
        const hits=this.map.wallIntersections({x:orig.x,y:eyeY,z:orig.z},end);
        let clearDist=hits.length?hits[0].t*maxR:maxR;
        if(activeSmokes.length&&clearDist>2){
          const probeEnd:FpsPoint={x:orig.x+dx*clearDist,z:orig.z+dz*clearDist,level:orig.level};
          let smokeClip=clearDist;
          for(const s of activeSmokes){
            if(!liveSmokeOccludes(orig,probeEnd,eyeY,eyeY,s,this.time))continue;
            const proj=(s.x-orig.x)*dx+(s.z-orig.z)*dz;
            smokeClip=Math.min(smokeClip,Math.max(2,proj-s.radius*.5));
          }
          clearDist=smokeClip;
        }
        return Math.max(2,clearDist);
      },clearance);
    }
    for(const corpse of this.corpses){
      if(corpse.attacking!==p.attacking)continue;
      const corpseKey=`${p.team}:${corpse.id}`;
      if(this.corpseDangerRecorded.has(corpseKey)||!this.observablePoint(p,corpse))continue;
      this.corpseDangerRecorded.add(corpseKey);
      recordInfluenceDanger(grid,corpse,1.35,this.time,1);
    }
    const visible=this.actors.filter(t=>t.team!==p.team&&t.hp>0&&this.visible(p,t));
    if(p.blinded<.2)for(const enemy of this.actors){
      if(enemy.team===p.team||enemy.hp<=0||visible.includes(enemy))continue;
      const tip=this.visibleHeldObject(p,enemy);if(!tip)continue;
      const estimated={x:Math.round((tip.x-Math.sin(enemy.yaw)*.6)*2)/2,z:Math.round((tip.z-Math.cos(enemy.yaw)*.6)*2)/2,level:enemy.level};
      this.observeIntel(p,{key:`held:${Math.round(tip.x)}:${Math.round(tip.z)}`,observerId:p.id,source:'sight',...estimated,observed:this.time,confidence:.68,uncertainty:1.5});
      this.headCue(p,'barrel');
      if(this.time-(p.barrelCallAt??-100)>6){p.barrelCallAt=this.time;this.radio(p,`Spotted ${LIVE_WEAPONS[enemy.equipped as LiveWeapon]?'barrel':'held item'} at ${this.map.callout(tip)}!`,true);}
    }
    p.noticedEnemies=visible.map(t=>({id:t.id,x:t.x,z:t.z,level:t.level,hp:t.hp,reload:t.reload,blinded:t.blinded,lastShot:t.lastShot,channel:t.channel}));
    if(visible.length>0)p.lastExposedAt=this.time;
    const value=(t:Actor)=>-distance(p,t)*.04+(t.id===p.target?.65:0)+this.skill(p,'decisionMaking',p.skills.gameSense)*((this.time-t.lastShot<1?.6:0)+(t.channel>0?.8:0)+(t.hp<40?.2:0));
    visible.sort((a,b)=>value(b)-value(a)||a.slot-b.slot);
    for(const enemy of visible){
      const hint=weaponHintForWeapon(enemy.weapon,LIVE_WEAPONS[enemy.weapon].category);
      this.observeIntel(p,{key:`enemy:${enemy.id}`,enemyId:enemy.id,observerId:p.id,source:'sight',x:enemy.x,z:enemy.z,level:enemy.level,observed:this.time,confidence:.98,uncertainty:.45,weaponHint:hint,carryingBomb:enemy.bomb});
    }
    if(this.bomb.status==='dropped'&&this.observablePoint(p,this.bomb)){
      this.observeIntel(p,{key:'dropped-bomb',observerId:p.id,source:'sight',x:this.bomb.x,z:this.bomb.z,level:this.bomb.level,observed:this.time,confidence:.98,uncertainty:.45,carryingBomb:true});
    }
    clearLiveIntel(p.intel,this.time,point=>this.observablePoint(p,point),visible);
    this.refreshIntel(p);
    const tState=this.territory[p.team];
    if(this.phase==='live'&&this.time-tState.lastZoneRefreshAt>=0.55){
      const teamAllies=this.actors.filter(a=>a.team===p.team&&a.hp>0);
      const newlyCleared=refreshTeamTerritoryZones(tState,this.mapZones,grid,liveIntelBeliefs(p.intel,this.time),teamAllies,this.time,this.roundLiveAt);
      for(const zid of newlyCleared){
        const z=this.mapZones[zid];
        this.radio(p,`${z.area} forward cleared — space is ours!`,false);
        if(p.attacking&&!this.diagnostics.staticRoles&&(z.area==='A'||z.area==='B')&&this.bomb.status==='carried'&&this.remaining>22){
          const oppSite:('A'|'B')=z.area==='A'?'B':'A';
          if(assessLiveIntel(p.intel,this.time,this.map.intelArea)[oppSite].identified>=2){
            openRotationExploitWindow(this.timing[p.team],this.map,z.area,'cleared_lane',this.time,`${z.area} clear while ${oppSite} is heavy — take ${z.area} now!`);
          }
        }
      }
    }
    const held=visible.find(enemy=>enemy.id===p.target);
    const target=held&&(this.time<(p.targetCommitUntil??0)||this.time<(p.shotCommitUntil??0))?held:visible[0];
    // A short occlusion retains the last sampled aim without tracking the hidden body.
    if(!target&&p.target&&!this.confirmedDeaths.has(p.target)&&this.time-p.seenAt<.2)return;
    if(target?.id!==p.target){
      const prevTarget=p.target;
      if(target&&this.proTracker){
        const eyeY=(p.crouch?1.08:1.6)+(p.jumpY??0),targetHeadY=liveActorHeadY(target),dist=distance(p,target)||1;
        recordProCrosshairSample(this.proTracker,p.id,angle(heading(p,target)-p.yaw),p.pitch-Math.atan2(targetHeadY-eyeY,dist),false);
        recordProDuelSample(this.proTracker,p.id,visible.length===1,visible.length>=2);
      }
      // Spray transfer: a new enemy taken while the spray is still running keeps the pattern index.
      const spraying=!!target&&!liveBoltAction(p.weapon)&&p.burst>0&&(p.sprayIndex??0)>=1&&this.time-p.lastShot<liveSprayRecovery(p.weapon).delay+.05;
      p.sprayTransferUntil=spraying?this.time+.25+this.skill(p,'recoilControl',p.skills.recoilControl)*.25+(this.tVal(p,'sprayTransfer')-.5)*.16:undefined;
      this.movementLearner(p.team)?.close(p.id);p.target=target?.id;p.targetCommitUntil=this.time+clamp(.65-(this.tVal(p,'targetSwitching')-.5)*.35,.35,.9);p.shotCommitUntil=0;if(!target){p.pitch=0;p.sprayAnchor=undefined;p.sprayBias=undefined;}else if(!spraying){p.sprayAnchor=undefined;p.sprayBias=undefined;}p.acquired=this.time;p.strafeUntil=0;p.strafeSettleUntil=this.time+.3;p.triggerDisciplineUntil=undefined;p.engagementShots=0;p.engagementDamaged=false;p.aimPoint=undefined;p.previousSight=undefined;p.trackingPoint=undefined;
      p.sampledHeadY=undefined;p.sampledAimZone=undefined;
      // Wake immediately when a target disappears behind cover. Entering combat wakes only teammates who can see the
      // player turn to fight; everyone else learns of it lawfully, from the shots or the delayed report.
      if(prevTarget&&!target){
        p.nextThink=this.time;
      }else if(!prevTarget&&target){
        for(const ally of this.actors)if(ally!==p&&ally.team===p.team&&ally.hp>0&&!this.duelCommitted(ally)&&this.visible(ally,p)){
          ally.nextThink=this.time;
        }
      }
      const panicked=this.time<(p.panicUntil??0);
      const turnDelta=target?angle(heading(p,target)-p.yaw):0;
      if(target&&Math.abs(turnDelta)>.28){
        const flickSkill=this.skill(p,'flicking',p.skills.mechanics);
        // A wider turn lands less precisely: the overshoot grows with the size of the flick.
        const amp=(1-flickSkill*.72)*(.025+p.pressure*.05+(panicked?.065:0))*(.75+.5*clamp(Math.abs(turnDelta)/Math.PI,0,1));
        p.flickOvershoot=Math.sign(turnDelta)*clamp(amp,.015,.15);
      }else{
        p.flickOvershoot=0;
      }
      const surpriseExtra=target&&panicked?.08+(1-(this.skill(p,'decisionMaking',p.skills.gameSense)*.5+this.skill(p,'reactions',p.skills.mechanics)*.5))*.12:0;
      const preAimOffset=target?Math.abs(angle(heading(p,target)-p.yaw)):Math.PI;
      if(p.knifeStalk&&p.knifeStalk.targetId!==target?.id){p.knifeStalk=undefined;if(p.equipped==='knife'&&p.ammo>0)this.equip(p,p.weapon);}
      // Turning to a threat far off the crosshair costs time to find it on screen and to stop the swing. Awareness
      // shortens it; a pre-aimed angle never pays it.
      const turnAwayExtra=target?liveTurnAwayReaction(preAimOffset,this.skill(p,'awareness',p.skills.gameSense)):0;
      const partnerFightingTarget=!!target&&this.actors.some(a=>a!==p&&a.team===p.team&&a.hp>0&&(a.target===target.id||a.contact&&distance(a.contact,target)<4.5)&&this.time-Math.max(a.lastShot,a.damageAt)<1.2);
      const readiness=target&&!this.diagnostics.staticRoles?computeLiveAnticipationReadiness({
        angularError:preAimOffset,
        isTradeTarget:(!!p.tradeSwing&&distance(p.tradeSwing.point,target)<8.5)||(!!p.tradeContext&&this.time<=p.tradeContext.until&&distance(p.tradeContext.point,target)<8.5),
        isPreAimedContact:(!!p.contact&&this.time-p.contactAt<3.8&&distance(p.contact,target)<6.5)||(!!p.anticipation&&p.anticipation.until>this.time&&distance(p.anticipation,target)<6),
        isPeekingContact:!!p.peek&&!p.peek.back,
        partnerFightingNear:partnerFightingTarget,
        tradingSkill:this.skill(p,'trading',p.skills.teamwork),
        crosshairSkill:this.skill(p,'crosshairPlacement',p.skills.mechanics),
        peekingSkill:this.skill(p,'peeking',p.skills.mechanics),
        communication:this.identity.teams[p.team].chemistry.communication,
      }):{reactionScale:1,perceptionScale:1};
      p.reactionVariation=p.profile?1:.85+this.random()*.35;
      p.reaction=(this.reactionDelay(p)*p.reactionVariation+surpriseExtra+turnAwayExtra)*readiness.reactionScale;
      p.anticipatedReadiness=target?{targetId:target.id,perceptionScale:readiness.perceptionScale}:undefined;
      if(p.profile&&target){p.motor.noticedAt=this.time;p.motor.cueAt=p.visualCueAt??this.time;p.motor.responseAt=-1;p.motor.reactionDelay=p.reaction;}}
    if(target){
      const commit=this.computeDuelCommitment(p,target,visible.length);
      const contest = p.retreatUntil > this.time ? this.scoreContactPosition(p, 1, 1, .75, target) : undefined;
      if(commit.score>=.65&&p.ammo>0&&p.reload===0&&!p.bombEscape
        &&(!contest || contest.fight + .35 * commit.score > contest.reset)){
        p.retreatUntil=Math.min(p.retreatUntil,this.time);
        if(commit.targetExposed)p.peek=undefined;
      }
      // Aim follows sampled personal vision; if head is behind smoke and only a shoulder/edge sticks out, target that exposed silhouette point.
      const vis=this.visiblePoint(p,target,false);
      const partial=!!vis&&(Math.abs(vis.x-target.x)>.02||Math.abs(vis.z-target.z)>.02||Math.abs(vis.y-liveActorHeadY(target))>.05);
      const previousPartial=p.aimPartial;
      p.aimPartial=partial;
      p.aimPoint=partial?{x:vis.x,z:vis.z,...(target.level?{level:target.level}:{})}:{x:target.x,z:target.z,...(target.level?{level:target.level}:{})};
      // Head, collar or chest is the shooter's own choice: the fastest expected kill from its aim spread, the
      // weapon's damage and what it lawfully knows of the target (posture, speed, damage it dealt itself).
      const autoSpraying=!liveBoltAction(p.weapon)&&(LIVE_WEAPONS[p.weapon].category!=='pistol'||p.weapon==='cz75')&&(p.burst>=2||(p.sprayIndex??0)>=3);
      const dealt=target.damageLedger?.get(p.id)?.damage??0;
      const previous=p.previousSight, elapsed=previous?this.time-previous.at:0;
      const vx=previous&&elapsed>0?clamp((p.aimPoint.x-previous.x)/elapsed,-5,5):0;
      const vz=previous&&elapsed>0?clamp((p.aimPoint.z-previous.z)/elapsed,-5,5):0;
      const sightYaw=heading(p,target);
      // Between sightings use observed displacement perpendicular to the sightline. On acquisition
      // the direction of travel is unknown; an isotropic heading has RMS transverse speed v/sqrt(2).
      const transverseSpeed=previous&&elapsed>0?Math.abs(vx*Math.cos(sightYaw)-vz*Math.sin(sightYaw)):target.speed*Math.SQRT1_2;
      const range=distance(p,target);
      // Forecast the first eligible trigger state. The gun cannot fire a running rifle shot
      // at this range, even if the target was first observed while crossing a lane.
      const waitingForSettle=!liveAccurateShotReady(p.weapon,p.speed,p.jump,this.time-p.stillSince,p.crouch,range);
      const triggerSpread=this.shotSpread(p,(p.burst??0)+1,p.sprayIndex??0,waitingForSettle?'settled':'bot');
      const aimHistory=this.combatLearner(p.team)?.aimHistory??this.matchAimHistory;
      let zone=chooseLiveAimPoint({weapon:p.weapon,distance:range,aimEvidence:aimHistory.read(p.id,range),precision:this.skill(p,'precision',p.skills.mechanics),
        spraying:autoSpraying,sprayIndex:p.sprayIndex,spread:triggerSpread.spread,targetSpeed:transverseSpeed,
        targetCrouch:target.crouch,targetSideOn:Math.abs(Math.sin(angle((target.yaw??0)-heading(target,p)))),pressure:p.pressure,targetHp:100-dealt,crosshairOffset:Math.abs(angle(heading(p,target)-p.yaw)),
        // An opponent looking away cannot answer yet: settling on the head costs less than in a duel.
        patience:clamp((this.tVal(p,'tapPreference')+this.tVal(p,'triggerPatience'))/2+clamp((.3-Math.cos(angle(target.yaw-heading(target,p))))/1.3,0,1)*.5,0,1)}).zone;
      // Only the head shows over cover: the collar or chest the estimate preferred is behind it, so go for what is seen.
      if(!partial&&zone!=='head'){
        const eyeY=(p.crouch?1.08:1.6)+(p.jumpY??0),zoneY=target.jumpY+(zone==='neck'?(target.crouch?1.03:1.4):(target.crouch?.8:1.12));
        if(!this.map.sightline(p,target,eyeY,zoneY))zone='head';
      }
      const sameAimPoint=p.sampledAimZone===zone&&previousPartial===partial;
      p.sampledAimZone=zone;
      const aimHeight=zone==='head'?liveActorHeadY(target)-target.jumpY+LIVE_HITBOX.head.centreOffset
        :zone==='neck'?(target.crouch?1.03:1.4):(target.crouch?.8:1.12);
      const nextAimY=partial?vis.y:target.jumpY+aimHeight;
      p.sampledHeadY=sameAimPoint&&this.time-p.seenAt<.35&&p.sampledHeadY!==undefined&&Math.abs(nextAimY-p.sampledHeadY)<.75
        ?p.sampledHeadY+(nextAimY-p.sampledHeadY)*.68
        :nextAimY;
      if(p.profile){
        const tracking=this.skill(p,'tracking',p.skills.mechanics);
        const desired={x:p.aimPoint.x+vx*tracking*.1,z:p.aimPoint.z+vz*tracking*.1};
        const blend=.25+tracking*.75;
        p.trackingPoint=p.trackingPoint?{x:p.trackingPoint.x+(desired.x-p.trackingPoint.x)*blend,z:p.trackingPoint.z+(desired.z-p.trackingPoint.z)*blend}:desired;
        p.motor.trackingSamples++;p.motor.trackingErrorSum+=distance(p.trackingPoint,p.aimPoint);
        p.previousSight={x:p.aimPoint.x,z:p.aimPoint.z,level:target.level,at:this.time,id:target.id};
      }
      p.seenAt=this.time;
    }
  }
  /** Reject a circular formation assignment; only live, current follow choices are dependencies. */
  private followWouldCycle(p:Actor,front:Actor,allies:Actor[]) {
    const visited=new Set<string>([p.id]);
    let next:Actor|undefined=front;
    while(next&&next.hp>0){
      if(visited.has(next.id))return true;
      visited.add(next.id);
      const follow:Actor['follow']=next.follow;
      next=follow&&this.time<follow.until?allies.find(a=>a.id===follow.id):undefined;
    }
    return false;
  }

  /** Ends the actor's tactical commitment and records why (P18); every end of a held choice goes through here. */
  private endTacticalChoice(p:Actor,reason:LiveCommitmentEndReason) {
    if(p.tacticalChoice)p.commitmentEnd={kind:p.tacticalChoice.phase,reason,at:this.time};
    p.tacticalChoice=undefined;
  }
  /** The speaker's comms delay for a call or report (team communication and the speaker's skill). */
  private teamCallDelay(p:Actor):number {
    const communication=this.identity.teams[p.team].chemistry.communication;
    const skill=this.skill(p,'communication',p.skills.teamwork);
    return p.profile?.12+(1-skill)*.65+(1-communication)*.5:liveReportDelay(p.skills,communication);
  }
  /** P14 (owner, 2026-12-10): a teammate's destination is known only from what they said on comms, after their
   *  delay; positions stay known. A destination change of 3 m or more (or a new floor) is called. */
  private announceGoal(p:Actor) {
    const log=p.intentLog??=[];
    const last=log[log.length-1]?.point,goal=p.goal;
    if(goal?(last&&last.level===goal.level&&distance(last,goal)<3):!last)return;
    log.push({point:goal?{x:goal.x,z:goal.z,level:goal.level}:undefined,heardAt:this.time+this.teamCallDelay(p)});
    if(log.length>4)log.shift();
  }
  /** The destination `mate` has told `viewer` about. The single reader of another actor's goal (P14). */
  /**
   * P13: how much of an approach would go unwatched if this player left it, times the forecast pressure there.
   * A teammate covers it with a clear line of sight, more so when facing it (positions and facing are seen).
   */
  private responsibilityLoss(p:Actor,allies:readonly Actor[]):number {
    const watch=p.watchPoint;
    if(!watch)return 0;
    let covered=0;
    for(const m of this.toldMates(p,allies.filter(a=>a!==p))){
      if(!this.map.sightline(m,watch))continue;
      covered=Math.max(covered,.5+.5*Math.cos(angle(m.yaw-heading(m,watch))));
    }
    return (1-covered)*Math.min(1,this.tacticalBeliefFor(p).pressureAt(watch,3));
  }
  /**
   * P13: seconds a detour through `via` would make this player late for its objective, on the clock it can lawfully
   * read: a defender against the perceived fuse less the walk back to the device and the defuse; an attacker before
   * the plant against the round clock less the walk to the site and the plant. Zero when there is slack.
   */
  private objectiveLateness(p:Actor,via:FpsPoint):number {
    const toVia=this.map.pathLength(p,via)/LIVE_RUN_SPEED;
    if(!Number.isFinite(toVia))return 0;
    if(this.bomb.status==='planted'){
      if(p.attacking)return 0;
      const back=this.map.pathLength(via,this.bomb)/LIVE_RUN_SPEED;
      return Math.max(0,toVia-(this.perceivedBombRemaining(p).remaining-back-(p.kit?5:10)));
    }
    if(!p.attacking)return 0;
    const site=this.map.definition.sites[this.site];
    const onward=this.map.pathLength(via,site)/LIVE_RUN_SPEED;
    return Number.isFinite(onward)?Math.max(0,toVia-(this.remaining-onward-LIVE_PLANT_RULES.seconds)):0;
  }
  /**
   * P13: the value of keeping one grenade of `kind` for the team's pending plan: the call's open plan items of that
   * kind (or, before a call, the attackers' planned execute smokes) against what the living team still carries.
   * Only the grenade that would leave the plan short is worth keeping, and less so as the clock runs out.
   */
  private utilityReserveValue(p:Actor,kind:'smoke'|'flash'|'he'|'incendiary'):number {
    const allies=this.actors.filter(a=>a.team===p.team&&a.hp>0);
    const stock=allies.reduce((sum,a)=>sum+a[kind],0);
    const order=this.informationOrders[p.team];
    let demand=(order.utilityPlan??[]).filter(u=>!u.completed&&u.kind===kind).length;
    if(!demand&&kind==='smoke'&&p.attacking&&this.bomb.status!=='planted')
      demand=this.roundSmokes.filter(l=>l.attacking&&l.phase==='execute'&&l.site===this.site).length;
    const short=clamp(demand-(stock-1),0,1);
    const clock=this.bomb.status==='planted'?clamp(this.perceivedBombRemaining(p).remaining/15,0,1):clamp((this.remaining-10)/20,0,1);
    return short*clock*(.6+.8*this.tVal(p,'utilityStockpiling'));
  }
  /**
   * P5: the calibrated duel share this player expects at a range, against the enemy weapons it believes in
   * (lawful intel hints and the public economy estimate). One model shared by every positioning choice.
   */
  /** The calibrated duel forecast as a 0–1 fit: 1 at parity or better against the believed enemy mix (P5). */
  private rangeFit(p:Actor,range:number):number{return clamp(2*this.rangeAdvantage(p)(range),0,1);}
  private rangeAdvantage(p:Actor):(range:number)=>number{
    const mix=liveEnemyWeaponMix(p.intel,this.time,p.team===this.attackTeam?'ct':'t',this.enemyEconomy[p.team].read);
    const self={weapon:p.weapon,hp:p.hp,armored:p.armor>0,precision:this.skill(p,'precision',p.skills.mechanics),ammo:p.ammo,reaction:this.reactionDelay(p)};
    return range=>liveExpectedEngagement(range,self,mix).win;
  }
  private knownGoal(viewer:Actor,mate:Actor):FpsPoint|undefined {
    if(viewer===mate)return mate.goal;
    const log=mate.intentLog;
    if(log)for(let i=log.length-1;i>=0;i--)if(log[i].heardAt<=this.time)return log[i].point;
    return undefined;
  }
  /** Teammates as `viewer` knows them: positions, facing and links are seen; destinations are as told. */
  private toldMates(viewer:Actor,mates:readonly Actor[]) {
    return mates.map(m=>({id:m.id,slot:m.slot,x:m.x,z:m.z,level:m.level,yaw:m.yaw,goal:this.knownGoal(viewer,m),watchPoint:m.watchPoint,tradeFor:m.tradeFor}));
  }
  /** P14: what `viewer` can expect of `mate` reaching `point`. Positions and visible states are seen (a reload,
   *  a draw, a flash, a plant or defuse channel, a grenade being prepared, a fight); the destination is as told.
   *  ETA = time held up + walkable route time. A committed duel is priced at 1.5 s (an estimate). */
  private forecastTeammate(viewer:Actor,mate:Actor,point:FpsPoint) {
    const prep=mate.utilityPreparation?Math.max(0,mate.utilityPreparation.readyAt-this.time)+.3:0;
    const held=Math.max(mate.reload,mate.weaponReady,mate.blinded,mate.channel,prep)+(this.duelCommitted(mate)?1.5:0);
    const route=this.map.pathLength(mate,point);
    return {destination:this.knownGoal(viewer,mate),held,eta:held+(Number.isFinite(route)?route:distance(mate,point)*1.6)/LIVE_RUN_SPEED};
  }
  private toldNear(viewer:Actor,mate:Actor,point:FpsPoint,radius:number):boolean {
    const told=this.knownGoal(viewer,mate);
    return !!told&&distance(told,point)<radius;
  }
  /** Installs a new held choice. Replacing a different one ends it with a reason (P18): new evidence, an elapsed
   *  window, or a better-scored option. */
  private replaceTacticalChoice(p:Actor,next:NonNullable<Actor['tacticalChoice']>) {
    const prev=p.tacticalChoice;
    if(prev&&(prev.key!==next.key||prev.phase!==next.phase)){
      const reason:LiveCommitmentEndReason=this.time>=prev.until?'overdue'
        :prev.revision!==undefined&&prev.revision!==(p.evidenceRevision??0)?'evidence':'outscored';
      this.endTacticalChoice(p,reason);
    }
    p.tacticalChoice=next;
  }
  /** Bumps the actor's evidence revision when anything a held choice depends on changes. */
  private refreshEvidenceRevision(p:Actor) {
    const order=this.informationOrders[p.team];
    const signature=[p.contactAt,p.damageAt,`${order.mode}:${order.site??''}:${order.opportunityId??''}`,
      p.noticedEnemies.map(e=>e.id).sort().join('+'),p.target??'',this.duty(p),p.deliveredIntel??0,
      // Attackers see the device on their radar; defenders learn only the public plant announcement.
      p.attacking||(this.bomb.status!=='carried'&&this.bomb.status!=='dropped')?this.bomb.status:'unplanted',p.teamRequest?.at??'',
      this.actors.filter(a=>a.team===p.team&&a.hp>0).length,p.knownSmokes.length].join('|');
    if(signature!==p.evidenceSignature){p.evidenceSignature=signature;p.evidenceRevision=(p.evidenceRevision??0)+1;}
  }
  /** How active a teammate visibly is, 0..1, fading over about two seconds after movement or a shot. */
  /** How far a paired trader trails the entry they trade for, in run time beyond a one-second refrag window, scaled
   *  by how active the entry is (P14). Replaces a 5–26 m distance band with a running entry. */
  private traderCatchUp(p:Actor) {
    const entry=p.tradeFor?this.actors.find(a=>a.id===p.tradeFor&&a.hp>0&&a!==p):undefined;
    if(!entry)return 0;
    const route=this.map.pathLength(p,entry);
    const lag=(Number.isFinite(route)?route:distance(p,entry)*1.6)/LIVE_RUN_SPEED;
    return this.teammateActivity(entry)*clamp((lag-1)/1.5,0,1);
  }
  private teammateActivity(a:Actor) {
    if(a.speed>.25||a.target||a.peek||a.utilityPreparation)return 1;
    return Math.max(Math.exp(-Math.max(0,this.time-(a.movingAt??-100))/2),Math.exp(-Math.max(0,this.time-a.lastShot)/2));
  }
  private decide(p:Actor) {
    const previousFollow=p.follow;
    p.follow=undefined;
    let followGoal:FpsPoint|undefined;
    // Every exit, early returns included, records why a follow ended (P10).
    try {
    this.refreshIntel(p);
    this.refreshEvidenceRevision(p);
    const identity=this.identity.players[p.id],team=this.identity.teams[p.team];
    const allies=this.actors.filter(a=>a.team===p.team&&a.hp>0);
    const seen=p.profile?p.noticedEnemies:this.actors.filter(a=>a.team!==p.team&&a.hp>0&&this.visible(p,a));
    const beliefs=liveIntelBeliefs(p.intel,this.time);
    const relevant=strongestLiveIntel(p.intel,p,this.time);
    const memoryFresh=!!p.contact&&(p.intelManaged?!!relevant&&relevant.certainty>=.25&&relevant.radius<16:this.time-p.contactAt<3+p.skills.gameSense*5);
    const anticipation=anticipateLiveContact(p.intel,p.motionSamples,p,this.time,this.skill(p,'informationReading',p.skills.gameSense),this.skill(p,'timing',p.skills.gameSense),this.skill(p,'decisionMaking',p.skills.gameSense),this.map);
    if(anticipation&&p.anticipation&&anticipation.key===p.anticipation.key&&anticipation.observed===p.anticipation.observed)anticipation.shots=p.anticipation.shots;
    p.anticipation=anticipation;
    const knownNearby=beliefs.filter(c=>c.enemyId&&c.certainty>.4&&distance(p,c)<22).length;
    p.enemyRemaining=this.knownEnemyCount(p.team);
    if(p===this.activeCaller(allies))this.callFromInformation(p,allies);
    const perceivedClock=this.bomb.status==='planted'?this.perceivedBombRemaining(p).remaining:this.remaining;
    p.pressure=livePressure(allies.length,Math.max(seen.length,knownNearby),perceivedClock,this.bomb.status==='planted');
    // Preserve active duel anticipated readiness / surprise reaction instead of wiping it mid-fight.
    if(!p.target)p.reaction=this.reactionDelay(p)*p.reactionVariation;
    const defuseAssignment=!p.attacking&&this.bomb.status==='planted'?this.designatedDefuser(allies):undefined;
    const retakeCall=this.informationOrders[p.team];
    const savingRetake=(retakeCall.opportunityId?.startsWith('save:')||!!retakeCall.retakePlan?.saving?.includes(p.id))&&liveOrderActive(retakeCall,this.time)&&p.channel===0;
    const cannotDefuse=!p.attacking&&this.bomb.status==='planted'&&(!defuseAssignment||savingRetake);
    let canEvacuate=false;
    if(this.bomb.status==='planted'&&(p.attacking||cannotDefuse)){
      const perched=this.perchUnder(p),escOrigin=perched?perched.approaches[0]:p;
      if(!p.bombEscape&&this.perceivedBombRemaining(p).remaining<=24&&this.time>=(p.escapeCheckAt??0)){
        p.escapePlan=planLiveBombEscape(escOrigin,this.bomb,p.slot,this.map);p.escapeCheckAt=this.time+.8;
      }
      const margin=1.5+this.skill(p,'decisionMaking',p.skills.gameSense)*1.1;
      const retakeActivityNearBomb=seen.length>0||beliefs.some(b=>b.age<15&&distance(b,this.bomb)<34)||(this.time-p.contactAt<12&&!!p.contact&&distance(p.contact,this.bomb)<34)||this.time-p.damageAt<12||this.grenades.some(g=>g.team!==p.team&&distance(g,this.bomb)<28)||this.fires.some(f=>f.team!==p.team&&f.expires>this.time&&distance(f,this.bomb)<24);
      // Attackers do not abandon the site to escape C4 blast while a living defender can still start a 5s kit defuse.
      canEvacuate=cannotDefuse||(p.attacking&&(p.enemyRemaining===0||(!this.heardBombDefuseActive(p)&&(this.perceivedBombRemaining(p).remaining<=4.8||(!retakeActivityNearBomb&&this.perceivedBombRemaining(p).remaining<=Math.min(10.5,(p.escapePlan?.seconds??8)+margin))))));
      const needsEscapeMove=distance(p,this.bomb)<LIVE_C4_RULES.safeDistance;
      if(!p.bombEscape&&needsEscapeMove&&p.escapePlan&&(cannotDefuse||(canEvacuate&&this.perceivedBombRemaining(p).remaining<=p.escapePlan.seconds+margin))){
        const escPath=p.escapePlan.path.map(point=>({...point}));
        p.bombEscape={point:{...p.escapePlan.point}};p.goal=p.bombEscape.point;
        p.path=perched?[{...perched.approaches[0]},...escPath]:escPath;
        p.perchGoal=undefined;p.crouch=false;
        if(p.utilityPreparation)this.cancelUtilityPreparation(p);if(p.reload>0)this.cancelReload(p);
        p.peek=undefined;p.channel=0;p.clearUntil=0;p.retreatUntil=0;
        this.radio(p,p.attacking?'Bomb timer is low; fall back beyond the blast and keep the weapons.':'No reachable defuse in time; get clear and save.',true);
      }
      if(!needsEscapeMove)p.bombEscape=undefined;
      if(p.bombEscape){
        if(cannotDefuse)p.decision='save';
        p.tradeSwing=undefined;p.tradeContext=undefined;p.peek=undefined;p.baitSwitch=undefined;
        return;
      }
    }
    const lateBombFree=this.bomb.status==='planted'&&distance(p,this.bomb)>=LIVE_C4_RULES.safeDistance
      &&(cannotDefuse||(p.attacking&&canEvacuate));
    const standingFire=this.activeFireAt(p,.5,p.jumpY);
    if(standingFire&&!this.stickingFinalDefuse(p,allies)){
      if(p.utilityPreparation)this.cancelUtilityPreparation(p);
      if(p.smokeLineupId)this.clearSmokeLineup(p);
      if(p.channel>0)this.cancelObjectiveChannel(p);
      const firePerched=this.perchUnder(p),escStart=firePerched?firePerched.approaches[0]:p;
      p.crouch=false;p.perchGoal=undefined;p.peek=undefined;p.clearUntil=0;p.retreatUntil=0;
      const esc=this.escapeFirePoint(p,standingFire,p.goal),rawFirePath=this.map.findPath(escStart,esc,this.fires,1);
      p.goal=esc;p.path=firePerched?[{...escStart},...rawFirePath]:rawFirePath;p.stuckFor=0;
      p.action='Escaping molotov fire';p.intent='Move out of active incendiary/molotov flames immediately';
      if(this.time-(p.lastFireCallAt??-100)>3){
        p.lastFireCallAt=this.time;
        this.radio(p,'Molotov on me — backing out of the fire!');
      }
      return;
    }

    const triggers=observedPersonalityTriggers({round:this.round,elapsed:this.liveElapsed,quietSeconds:this.time-p.contactAt,
      allies:allies.length,enemies:seen.length,winStreak:0,lossStreak:this.losses[p.team],prepared:this.liveElapsed<30,
      allyContact:memoryFresh,utilityNeeded:seen.length>0,poorRetake:cannotDefuse,callerAlive:allies.some(a=>a.role==='caller'||this.duty(a)==='support')});
    const coordination=this.skill(p,'coordination',p.skills.teamwork)*(allies.some(a=>a!==p&&distance(p,a)<8)?.25:.05);
    const judgment=this.skill(p,'decisionMaking',p.skills.gameSense);
    const informationSeeking=this.skill(p,'informationReading',p.skills.gameSense);
    const activeCall=this.informationOrders[p.team];
    const executing=activeCall.mode==='execute'&&liveOrderActive(activeCall,this.time);
    if(executing)this.acknowledge(p,activeCall);
    const timingWindow=!!p.profile&&beliefs.some(c=>(c.source==='gunfire'||c.source==='reload')&&c.age<.6&&distance(p,c)<15);
    if(timingWindow)p.motor.timingWindows++;
    if(p.profile)p.motor.decisions++;
    const livingEnemies=this.knownEnemyCount(p.team),prefs=fpsBehaviorPreferences(identity.personality);
    if(livingEnemies===0){p.peek=undefined;p.clearUntil=0;p.retreatUntil=0;if(p.channel===0)p.crouch=false;if(p.smokeLineupId)this.clearSmokeLineup(p);}
    const isSniperWeapon=LIVE_WEAPONS[p.weapon].category==='sniper';
    const outnumRisk=this.tVal(p,'outnumberedRisk'),advProtect=this.tVal(p,'advantageProtection');
    // P8.3: every observed habit as a confidence-weighted expectation. Hunting saves scales with the save habit's
    // weight and the player's taste for it, instead of switching on above fixed counts.
    const oppExpect=fpsOpponentExpectations(this.opponentHabits[p.team],p.patterns,this.round,this.map.intelArea);
    if(p.behavior&&oppExpect.some(e=>e.rate>.5))observeFpsBehavior(p.behavior,'opponentAdjustment',this.tVal(p,'opponentAdaptation')>.42);
    const saveHabit=oppExpect.find(e=>e.kind==='hunt_saves')?.weight??0;
    const huntSaves=clamp(saveHabit*this.tVal(p,'saveHunting')*3,0,1);
    const huntDrive=this.bomb.status!=='planted'&&!p.bomb&&livingEnemies>0
      ?clamp((allies.length-livingEnemies-(2-huntSaves))*.3+(this.remaining>18?.2:-.2)+(1-advProtect)*.35,0,.55):0;
    const plantedNow=this.bomb.status==='planted';
    const heardDefuseNow=plantedNow&&p.attacking&&this.heardBombDefuseActive(p);
    const activeObjective=plantedNow?this.bomb:this.map.definition.sites[this.site];
    const objectiveDist=distance(p,activeObjective);
    const matchTarget=this.round<=30?16:19+3*Math.floor((this.round-31)/6);
    const highStakes=this.round===1||this.round===16||this.round===15||this.round===30
      ||(this.round>30&&(this.round-30)%3===0)||this.score[other(p.team)]>=matchTarget-1;
    const roundStakes=highStakes?2.2:1;
    const sideBrief=evaluateSidePhaseBrief({
      attacking:p.attacking,planted:plantedNow,remaining:perceivedClock,
      alive:allies.length,enemies:livingEnemies,heardDefuse:heardDefuseNow,saving:Boolean(cannotDefuse),
      distanceToObjective:objectiveDist,travelSeconds:objectiveDist/LIVE_RUN_SPEED,
      defuseSeconds:defuseAssignment?.seconds,
      postPlantHunt:this.tVal(p,'postPlantHunt'),postPlantHide:this.tVal(p,'postPlantHide'),
    });
    const postPlantTendency=plantedNow&&p.attacking?(heardDefuseNow?.35:-sideBrief.clockPlayValue*.45+(this.tVal(p,'postPlantHunt')-this.tVal(p,'postPlantHide'))*.18):0;
    const clutchBias=allies.length===1&&livingEnemies>=2?((this.tVal(p,'clutchIsolation')-.5)*.2+(this.tVal(p,'clutchReposition')-.5)*.15):0;
    const awpAggr=isSniperWeapon?(this.tVal(p,'aggressiveAWP')-.5)*.25:0;
    const flashFollowBias=!!p.flashWindow&&this.time>=p.flashWindow.opens&&this.time<p.flashWindow.expires?(this.tVal(p,'flashFollowup')-.4)*.35:0;
    const punishWindow=!!relevant&&!p.target&&p.hp>=48&&relevant.age<1.2&&distance(p,relevant)<(relevant.weaponHint==='sniper'?20:15)
      &&(relevant.source==='reload'||(relevant.weaponHint==='sniper'&&relevant.source==='gunfire'));
    const partnerFighting=allies.find(a=>{
      if(a===p||p.bomb||p.hp<40||!this.duelCommitted(a))return false;
      const pt=a.aimPoint??a.contact;
      return !!pt&&(this.map.sightline(p,pt)||this.map.pathLength(p,a)<=18);
    });
    const saveValue=evaluateActionSaveValue({
      attacking:p.attacking,planted:plantedNow,carryingBomb:p.bomb,
      teamCalledSave:Boolean(savingRetake),defuseImpossible:!p.attacking&&plantedNow&&!defuseAssignment,
      alive:allies.length,enemies:livingEnemies,remaining:perceivedClock,
      hp:p.hp,weaponCost:LIVE_WEAPONS[p.weapon].cost,isSniper:isSniperWeapon,roundStakes,
      teamEconomy:team.plan.economy,savePreference:this.tVal(p,'savePreference'),
      sniperPreservation:this.tVal(p,'sniperPreservation'),outnumberedRisk:outnumRisk,
      exitFrag:this.tVal(p,'exitFrag'),seenEnemies:seen.length,
    });
    // When saving is strongly favored, downweight combat options continuously instead of hard-banning them.
    const savePull=cannotDefuse?1.4:p.attacking&&!plantedNow&&savingRetake?1.1:0;
    // Outnumbered before the plant (lawful counts), players tighten up: fewer solo swings, more playing together.
    // How much is personal: players who take risks when outnumbered keep more aggression. Alone there is nobody to
    // play with; the clock, carrier and save choices decide. (It does not add static
    // holds: a seeded audit showed extra holding while outnumbered tripled stares into smokes, 1.4% -> 4.1%.)
    const outnumberedCaution=plantedNow?0:liveOutnumbered(allies.length,livingEnemies)*clamp(1.2-outnumRisk*.8,.2,1.2)*Math.min(1,allies.length-1);
    const pressureCommit=seen.some(t=>{const actor=this.actors.find(a=>a.id===t.id&&a.hp>0);return !!actor&&this.computeDuelCommitment(p,actor,seen.length,knownNearby).score>=.6;});
    const bias=this.dutyActionBias(p,allies,seen.length>0,executing);
    // Goal-driven phase weights: every non-physical action stays legal and competes by continuous utility + identity.
    const basePressure=sideBrief.pressure;
    const basePrepare=sideBrief.prepare;
    const basePostCoord=sideBrief.coordinate;
    // P13: leaving a lane nobody else watches, where the forecast puts enemies, is a cost of every action that moves
    // the player off it (it replaces the anchor's flat probe penalty). The clock cost prices chasing a memory.
    const leaveCost=this.responsibilityLoss(p,allies)*(.6+.8*this.tVal(p,'playDiscipline'));
    const chaseLate=memoryFresh&&p.contact?Math.min(3,this.objectiveLateness(p,p.contact)):0;
    const probePenalty=(seen.length?1.2:0)+(plantedNow?.95:0)+leaveCost;
    const decisionRetention=.62*(1-Math.exp(-Math.max(0,this.time-Math.max(p.contactAt,p.damageAt,activeCall.issuedAt??-100))/1.2));
    // A teammate's call takes the place of the current choice in the retention term, as the label it used to
    // write did; the call is new evidence (it is in the revision), and this think consumes it.
    const retainedAction=p.teamRequest?.action??p.decision;
    p.teamRequest=undefined;
    const tacticalCandidates=[
      {action:'pressure',legal:true,tacticalValue:basePressure-savePull-outnumberedCaution*.4+(executing?this.skill(p,'coordination',p.skills.teamwork)*.45:0)+(seen.some(t=>t.blinded>.2||t.reload>0)||pressureCommit?judgment*.35:0)+(timingWindow?this.skill(p,'timing',0)*.3:0)+(punishWindow?.4:0)+(partnerFighting?.32:0)+huntDrive+postPlantTendency+awpAggr+flashFollowBias+bias.pressure-leaveCost,instruction:identity.instruction==='initiative'?1:team.plan.aggression},
      {action:'prepare',legal:true,tacticalValue:basePrepare-savePull+(p.hp<50?judgment*.3:0)+sideBrief.clockPlayValue*.4-postPlantTendency*.35+clutchBias+bias.prepare,instruction:identity.instruction==='hold'?1:team.plan.preparation},
      {action:'coordinate',legal:true,tacticalValue:.35+basePostCoord-savePull+outnumberedCaution*.3+coordination+(partnerFighting?.25:0)+(advProtect>.6&&allies.length>livingEnemies?.12:0)+bias.coordinate,instruction:identity.instruction==='support'?1:team.plan.structure},
      {action:'improvise',legal:true,tacticalValue:(memoryFresh&&!p.target?.28:-.45)-savePull+(allies.length===1?clutchBias*.6:0)-leaveCost-chaseLate,instruction:team.plan.freedom},
      {action:'react',legal:true,tacticalValue:(memoryFresh?.3+judgment*.3:.1)-savePull-chaseLate,instruction:team.plan.freedom},
      {action:'probe',legal:true,tacticalValue:.45+informationSeeking*.35+awpAggr*.5+bias.probe-probePenalty-savePull,instruction:team.plan.freedom},
      {action:'save',legal:true,tacticalValue:saveValue,instruction:team.plan.economy},
    ].map(option=>({...option,action:option.action as TacticalAction}));
    const decisionScores=scoreTacticalActions(identity,{triggers,confidence:clamp(.5+(this.score[p.team]-this.score[other(p.team)])*.025-.16*this.scorePressure(p),.1,.9),fatigue:p.profile?0:p.exertion*(1-p.skills.stamina),teamIdentity:team.culture,setback:p.mentalState.setback,composure:this.skill(p,'composure',p.skills.clutch)},team.coach,team.plan,team.chemistry,
      tacticalCandidates.map(option=>({...option,tacticalValue:option.tacticalValue+(option.action===retainedAction?decisionRetention:0)})));
    // One draw opens a decision episode; its noise is held until the evidence changes or the window ends.
    const decisionDraw=this.decisionRandom();
    let decisionEpisode=p.decisionEpisode;
    const episodeOpened=fpsEpisodeExpired(decisionEpisode,p.evidenceRevision??0,this.time);
    if(episodeOpened)
      decisionEpisode=p.decisionEpisode={seed:fpsEpisodeSeedFromDraw(decisionDraw),revision:p.evidenceRevision??0,until:this.time+3+prefs.deliberation*3};
    const decision=selectFpsEpisodeOption(decisionScores,o=>o.score,o=>o.action,fpsDecisionTemperature(judgment),decisionEpisode!.seed)!.action;
    // Process review: the committed action's situational value against the best one, before personality, orders and retention.
    if(episodeOpened){
      const situational=(action:TacticalAction)=>tacticalCandidates.find(c=>c.action===action)!.tacticalValue;
      recordProDecisionSample(this.proTracker,p.id,Math.max(...decisionScores.map(o=>situational(o.action)))-situational(decision));
    }
    if(this.time>=(p.shotCommitUntil??0)||p.hp<35||p.reload>0)p.decision=decision;
    if(punishWindow&&decision==='pressure'&&relevant){p.contact={x:relevant.x,z:relevant.z,level:relevant.level};p.contactAt=relevant.observed;}
    else if(partnerFighting&&decision==='pressure'){
      const partnerTarget=partnerFighting.aimPoint??partnerFighting.contact;
      if(partnerTarget){p.contact={...partnerTarget};p.contactAt=this.time;}
    }
    if(p.behavior){
      if(seen.length){observeFpsBehavior(p.behavior,'engagement',decision==='pressure'||decision==='react');observeFpsBehavior(p.behavior,'risk',decision==='pressure');}
      if(allies.some(a=>a!==p&&distance(p,a)<16)){observeFpsBehavior(p.behavior,'coordination',decision==='coordinate');observeFpsBehavior(p.behavior,'strategyCompliance',decision==='coordinate'||decision==='prepare');}
      if(executing&&!p.bomb)observeFpsBehavior(p.behavior,'firstContact',decision==='pressure');
      if(memoryFresh&&p.flash+p.smoke+p.incendiary+p.he>0)observeFpsBehavior(p.behavior,'utilitySupport',decision==='coordinate');
      if(activeCall.responders.includes(p.id)&&['rotate','reinforce'].includes(activeCall.mode))observeFpsBehavior(p.behavior,'rotation',decision==='react'||decision==='coordinate'||decision==='pressure');
      if(memoryFresh&&!p.target)observeFpsBehavior(p.behavior,'improvisation',decision==='improvise');
      if(this.duty(p)==='lurker'&&executing)observeFpsBehavior(p.behavior,'lurkTiming',decision==='pressure'||decision==='improvise');
      if(seen.length&&allies.some(a=>a!==p&&(a.channel>0||a.reload>0)&&distance(p,a)<12))observeFpsBehavior(p.behavior,'sacrifice',decision==='coordinate');
      if(this.bomb.status==='planted'&&!p.attacking&&!cannotDefuse)observeFpsBehavior(p.behavior,'retake',decision!=='save');

    }

    if(p.target && this.time>=p.utilityAt) this.useUtility(p);

    if((seen.length||plantedNow)&&p.smokeLineupId)this.clearSmokeLineup(p);
    const assignedLineup=!plantedNow&&livingEnemies>0?this.roundSmokes.find(l=>l.id===p.smokeLineupId):undefined;
    const openingLineup=!plantedNow&&livingEnemies>0&&!seen.length?(assignedLineup?this.workSmokeLineup(p,assignedLineup):this.openingUtility(p)):false;
    const utilityIntent=livingEnemies>0&&openingLineup?'Set up the authored opening smoke':livingEnemies>0&&!seen.length
      ?this.bomb.status==='planted'?this.usePostPlantUtility(p,allies):this.useInformationUtility(p,allies)
      :undefined;
    if(p.decision==='save'||p.bombEscape){p.tradeSwing=undefined;p.tradeContext=undefined;p.peek=undefined;p.baitSwitch=undefined;}
    let goal:FpsPoint,windowHold=false,scoredWatch:FpsPoint|undefined;
    const primary=this.map.definition.sites[this.site];
    const sharedHeatAt=this.heatSampler(p.team),sharedUncertaintyAt=this.uncertaintySampler(p.team);
    const sharedRouteTo=createLiveRoutePlanner(p,beliefs,0,sharedHeatAt,this.map,undefined,p.knownSmokes,this.time);
    const plantBias=p.bomb?(this.tVal(p,'openPlant')-this.tVal(p,'safePlant'))*2.2:0;
    const plantPlan=p.bomb&&this.bomb.status==='carried'?planLivePlant(p,livePlantSite(p,this.map)??this.site,beliefs,p.goal,allies.filter(a=>a!==p),this.map,sharedRouteTo,plantBias):undefined;
    const prevPerch=p.perchGoal;
    p.perchGoal=undefined;
    p.intent=p.attacking?'Act on personal information':'Hold the assigned angle';
    let safeZoneAnchor:FpsPoint|undefined;
    if(lateBombFree) {
      const spawn=this.map.definition.spawns[p.attacking?'attackers':'defenders'];
      const minDist=LIVE_C4_RULES.safeDistance+1.5;
      const upgrade=this.droppedWeapons.filter(w=>w.ammo+w.reserve>0&&(!w.reservedFor||w.reservedFor===p.id)&&distance(w,this.bomb)>=LIVE_C4_RULES.safeDistance&&distance(p,w)<28&&!this.activeFireAt(w,.4)&&this.isWeaponUpgradeFor(p,w))
        .sort((a,b)=>LIVE_WEAPON_TIERS[b.weapon]-LIVE_WEAPON_TIERS[a.weapon]||distance(p,a)-distance(p,b))[0];
      const dropKit=!upgrade&&!p.attacking&&!p.kit?this.droppedKits.filter(k=>distance(k,this.bomb)>=LIVE_C4_RULES.safeDistance&&distance(p,k)<22&&!this.activeFireAt(k,.4)).sort((a,b)=>distance(p,a)-distance(p,b))[0]:undefined;
      if(upgrade){
        goal={x:upgrade.x,z:upgrade.z,level:upgrade.level};
        if(!cannotDefuse)p.decision='improvise';
        p.intent=`Scavenge dropped ${LIVE_WEAPONS[upgrade.weapon].name} safely outside blast`;
      }else if(dropKit){
        goal={x:dropKit.x,z:dropKit.z,level:dropKit.level};
        if(!cannotDefuse)p.decision='improvise';
        p.intent='Grab dropped defuse kit safely outside blast';
      }else{
        // Route savers through the unified geometry-scored concealment selector instead of open staging/lane points.
        const hideSpot=this.chooseSaveSpot(p,this.bomb,minDist,beliefs,allies,sharedRouteTo);
        goal=hideSpot?.point??this.map.safePoint({x:spawn.x+(p.slot-2)*3.2,z:spawn.z,level:spawn.level});
        if(!cannotDefuse)p.decision=hideSpot?.watch?'pressure':'improvise';
        if(hideSpot?.watch)p.watchPoint={...hideSpot.watch};
        p.intent=hideSpot?.watch?'Clear of blast — hunt exit frags from concealed angle':'Tucked into concealed hiding cover outside blast';
      }
      safeZoneAnchor=goal;
    } else if(p.decision==='save'&&!(p.attacking&&this.bomb.status==='planted')) {
      const dangerSite=this.bomb.status==='planted'?this.bomb:primary;
      const minDangerDist=this.bomb.status==='planted'?LIVE_C4_RULES.safeDistance:24;
      const attackSave=p.attacking&&this.bomb.status!=='planted';
      const spot=this.chooseSaveSpot(p,dangerSite,minDangerDist,beliefs,allies,sharedRouteTo);
      goal=spot?.point??this.map.safePoint(p);
      if(spot?.watch)p.watchPoint={...spot.watch};
      p.intent=cannotDefuse?'Preserve equipment: hold a spot away from blast'
        :attackSave?'Save the weapons: fall back out of the defenders\' reach':'Conserve high-value rifle and watch for exit frags';
    } else if(this.bomb.status==='planted') {
      const site=this.bomb.site??this.site;
      if(p.attacking){
        const heardDefuse=this.heardBombDefuseActive(p);
        const bombSmoked=!!this.activeBombSmoke(p);
        const assignment=this.postPlantAssignment(p,site);
        const meleeRush=heardDefuse&&this.shouldMeleeBombDefuse(p);
        const spamSmoke=heardDefuse&&this.canSpamBombSmoke(p);
        const defuseStick=heardDefuse&&(this.time-(p.heardDefuseAt??-100)>=2.2||this.perceivedBombRemaining(p).remaining<=8.5);
        const bombVisible=this.map.sightline(p,this.bomb);
        const postureChoice=evaluatePostPlantPosture({
          heardDefuse,defuseStick,bombSmoked,meleeRush,spamSmoke,
          clockPlayValue:sideBrief.clockPlayValue,allies:allies.length,enemies:livingEnemies,
          remaining:this.perceivedBombRemaining(p).remaining,distanceToBomb:distance(p,this.bomb),
          hasSightlineToBomb:bombVisible,ammo:p.ammo,
          postPlantHunt:this.tVal(p,'postPlantHunt'),postPlantHide:this.tVal(p,'postPlantHide'),
        });
        if(heardDefuse&&postureChoice.posture==='contest'){
          p.watchPoint={...this.bomb};
          if(meleeRush||spamSmoke)p.retreatUntil=0;
          if(spamSmoke&&!meleeRush){
            goal={x:p.x,z:p.z,level:p.level};
            p.decision='pressure';
            p.intent='Defuse heard in smoke — spam the planted bomb footprint';
          }else{
            goal=defuseStick&&bombVisible&&!meleeRush?{x:p.x,z:p.z,level:p.level}:{...this.bomb};
            p.decision='pressure';
            p.retreatUntil=0;
            p.intent=meleeRush?'Defuse heard in smoke — rush bomb with knife to stop ninja defuse':bombSmoked?'Defuse heard in smoke — spam and charge bomb to stop sneaky defuse':defuseStick?'CT sticking defuse — swing and contest the bomb now':'Defuse sound heard — contest the bomb closely';
          }
        }else if(postureChoice.posture==='play_time'&&livingEnemies>=1){
          const threatRef:FpsPoint=(memoryFresh&&p.contact)?p.contact:(this.tactics[site].retakeEntrances[0]??assignment.watch);
          const exposedToThreat=this.map.sightline(p,threatRef,(p.crouch?1.08:1.6)+p.jumpY,this.map.terrain.groundHeight(threatRef)+1.55);
          const timeCover=exposedToThreat
            ?this.map.findCover(p,threatRef,allies.filter(a=>a!==p),this.skill(p,'positioning',p.skills.gameSense),beliefs.filter(c=>c.certainty>.35),sharedHeatAt)
            :undefined;
          const pickHiddenWatch=(fromPt:FpsPoint):FpsPoint=>{
            const fromEye=this.map.terrain.groundHeight(fromPt)+1.55;
            if(this.map.sightline(fromPt,this.bomb,fromEye,this.map.terrain.groundHeight(this.bomb)+1.2))return {...this.bomb};
            const visibleLane=[assignment.watch,...this.tactics[site].retakeEntrances,...this.tactics[site].entries]
              .find(w=>distance(fromPt,w)>1.8&&this.map.sightline(fromPt,w,fromEye,this.map.terrain.groundHeight(w)+1.55));
            if(visibleLane)return {...visibleLane};
            const projected=this.resolveVisibleContactAim(p,threatRef,fromEye)??this.resolveVisibleContactAim(p,this.bomb,fromEye);
            return projected?{...projected}:{...this.bomb};
          };
          if(timeCover&&distance(timeCover,this.bomb)<13.5){
            goal=timeCover;p.watchPoint=pickHiddenWatch(timeCover);p.decision='prepare';
            p.intent='Play time — tuck into cover near bomb until defuse sound';
          }else{
            goal=distance(p,this.bomb)<13.5&&!exposedToThreat?{x:p.x,z:p.z,level:p.level}:assignment.point;
            p.watchPoint=pickHiddenWatch(goal);p.decision='prepare';
            p.intent='Play time — hold hidden until defuse sound';
            if(!exposedToThreat&&!seen.length&&!p.target&&!p.peek&&this.perceivedBombRemaining(p).remaining>5.0&&p.hp>=40&&this.time>=p.nextPeek){
              const jiggleOut=this.map.findPeek(p,this.bomb);
              if(jiggleOut&&distance(p,jiggleOut)<=2.6){
                p.nextPeek=this.time+3.2;
                p.peek={home:{x:p.x,z:p.z,level:p.level},out:jiggleOut,back:false,until:this.time+1.6,pause:0,style:'shoulder',pumps:0,prefired:0};
                p.intent='Play time — shoulder-jiggle bomb for info without dry peeking';
              }
            }
          }
        }else{
          goal=assignment.point;
          const rawPostWatch=heardDefuse?{...this.bomb}:assignment.watch;
          const postEye=this.map.terrain.groundHeight(goal)+1.55;
          p.watchPoint=this.map.sightline(goal,rawPostWatch,postEye,this.map.terrain.groundHeight(rawPostWatch)+1.5)
            ?rawPostWatch
            :(this.resolveVisibleContactAim(p,rawPostWatch,postEye)??rawPostWatch);
          p.intent=heardDefuse?'Man advantage — hold post-plant crossfire and make CT stick it':this.postPlantIntent(p)+'. '+assignment.reason;
          const postPerch=this.selectPerchForHold(p,this.bomb,allies,prevPerch);
          if(postPerch&&!p.bomb&&this.perchBeatsGround(p,postPerch,goal,this.bomb,prevPerch?.id===postPerch.id)){
            p.perchGoal=postPerch;
            goal=this.isOnPerch(p,postPerch)&&Math.abs(p.jumpY-postPerch.height)<.12
              ?{...postPerch.top}
              :postPerch.approaches.slice().sort((a,b)=>distance(p,a)-distance(p,b))[0];
            const perchEye=this.map.terrain.groundHeight(goal)+postPerch.height+1.55;
            p.watchPoint=this.map.sightline(goal,this.bomb,perchEye,this.map.terrain.groundHeight(this.bomb)+1.2)
              ?{...this.bomb}
              :(this.tactics[site].retakeEntrances.find(e=>this.map.sightline(goal,e,perchEye,this.map.terrain.groundHeight(e)+1.55))??assignment.watch);
            p.intent=`Hold elevated post-plant off-angle on ${postPerch.name}`;
          }
        }
      }
      else {
        const retakeOrder=this.informationOrders[p.team];
        const iglRetakePhase=retakeOrder.opportunityId?.startsWith('retake:')?retakeOrder.retakePhase:undefined;
        const iglStaging=livingEnemies>0&&allies.length>=2&&(iglRetakePhase==='regroup'||iglRetakePhase==='utility')&&!this.duelCommitted(p);
        const defuser=allies.find(a=>a.id===defuseAssignment?.id);
        if(p===defuser) {
          const nearKit=!p.kit&&this.perceivedBombRemaining(p).remaining>=6.5?this.droppedKits.filter(k=>distance(p,k)<12&&this.map.pathLength(p,k)<14&&!this.activeFireAt(k,.4)).sort((a,b)=>distance(p,a)-distance(p,b))[0]:undefined;
          const defuseSlack=this.perceivedBombRemaining(p).remaining-(defuseAssignment?.seconds??(p.kit?5:10));
          const safeDistTo=(from:FpsPoint,to:FpsPoint)=>{
            const len=this.map.pathLength(from,to);
            return Number.isFinite(len)?len:distance(from,to);
          };
          const rotatingIn=allies.some(a=>{
            if(a===p||this.map.sightline(a,this.bomb))return false;
            const len=safeDistTo(a,this.bomb);
            return len>=14&&len<62;
          });
          const readyNear=allies.filter(a=>a!==p&&(this.map.sightline(a,this.bomb)||safeDistTo(a,this.bomb)<14)).length;
          const mateWithinTrade=allies.some(a=>a!==p&&(this.map.sightline(a,this.bomb)||safeDistTo(a,p)<13));
          // Waiting for teammates is a value, not a 4.5 s timer in a fixed band (Wave 3, P8.2 step 2): the nearest
          // teammate's catch-up time against the perceived slack, as in evaluateRetakeCohesion.
          // Teammates' arrivals are forecasts with their visible hold-ups (P14); the defuser knows their own route.
          const etaTo=(a:Actor)=>a===p?safeDistTo(a,this.bomb)/LIVE_RUN_SPEED:this.forecastTeammate(p,a,this.bomb).eta;
          const ownEta=etaTo(p);
          const catchup=allies.filter(a=>a!==p).reduce((best,a)=>Math.min(best,Math.max(0,etaTo(a)-ownEta)),Infinity);
          const waitValue=Number.isFinite(catchup)?Math.exp(-catchup/4)*clamp((defuseSlack-ownEta-catchup-2)/8,0,1):0;
          const covered=mateWithinTrade||readyNear>=Math.min(2,allies.length-1);
          const canWait=livingEnemies>0&&allies.length>=2&&!this.duelCommitted(p)&&rotatingIn;
          const wait=iglStaging||(iglRetakePhase!=='breach'&&canWait&&!covered&&waitValue>.55-.3*this.tVal(p,'playDiscipline'));
          const stagePt=wait?this.retakeStagePoint(p,this.informationOrders[p.team]):undefined;
          goal=nearKit?{...nearKit}:wait?(stagePt??{x:p.x,z:p.z,level:p.level}):this.bomb;
          p.intent=nearKit?'Grab dropped defuse kit before sticking bomb'
            :livingEnemies===0?'All opponents eliminated — stick the defuse'
            :iglRetakePhase==='utility'?`IGL retake utility — hold before advancing onto ${site}`
            :wait?`IGL retake staging — wait for teammates before hitting ${site}`
            :iglRetakePhase==='breach'?`IGL retake GO — push ${site} to defuse`
            :'Reach and defuse the device';
          const defRawWatch=livingEnemies>0&&relevant?{x:relevant.x,z:relevant.z,level:relevant.level}:{...this.bomb};
          p.watchPoint={...(this.resolveVisibleContactAim(p,defRawWatch)??defRawWatch)};
        } else if(livingEnemies===0) {
          const upgrade=this.droppedWeapons.filter(w=>this.isWeaponUpgradeFor(p,w)&&distance(p,w)<26&&!this.activeFireAt(w,.4)
            &&!allies.some(a=>a!==p&&this.toldNear(p,a,w,.6)))
            .sort((a,b)=>LIVE_WEAPON_TIERS[b.weapon]-LIVE_WEAPON_TIERS[a.weapon]||distance(p,a)-distance(p,b))[0];
          const dropKit=!upgrade&&!p.kit?this.droppedKits.filter(k=>distance(p,k)<20&&!this.activeFireAt(k,.4)).sort((a,b)=>distance(p,a)-distance(p,b))[0]:undefined;
          const dropUtil=!upgrade&&!dropKit?this.droppedUtility.filter(u=>(!u.reservedFor||u.reservedFor===p.id)&&this.time>=(u.airUntil??0)&&canCarryLiveUtility(p,u.kind)&&distance(p,u)<20&&!this.activeFireAt(u,.4)).sort((a,b)=>distance(p,a)-distance(p,b))[0]:undefined;
          const roamGoal=p.goal&&distance(p,p.goal)>.65&&!this.activeFireAt(p.goal,.4)&&this.time<(p.postRoamAt??0)
            ?p.goal:this.map.safePoint({x:p.x+Math.sin(p.slot*1.9+this.time*.7)*8,z:p.z+Math.cos(p.slot*1.9+this.time*.7)*8,level:p.level});
          if(!upgrade&&!dropKit&&!dropUtil&&roamGoal!==p.goal)p.postRoamAt=this.time+2.2;
          goal=upgrade?{x:upgrade.x,z:upgrade.z,level:upgrade.level}:dropKit?{x:dropKit.x,z:dropKit.z,level:dropKit.level}:dropUtil?{x:dropUtil.x,z:dropUtil.z,level:dropUtil.level}:roamGoal;
          p.watchPoint={...goal};
          p.intent=upgrade?`Scavenge dropped ${LIVE_WEAPONS[upgrade.weapon].name}`:'All opponents eliminated — scavenge upgrades freely';
        } else {
          const slack=this.perceivedBombRemaining(p).remaining-(defuseAssignment?.seconds??(p.kit?5:10));
          const caller=this.activeCaller(allies);
          const cohesion=!this.diagnostics.staticRoles&&!defuser?.channel&&iglRetakePhase!=='breach'?evaluateRetakeCohesion({
            // The fuse as this player perceives it, never the engine's true clock.
            actor:p,allies,defuserId:defuser?.id,defuseSeconds:defuseAssignment?.seconds,bomb:{...this.bomb,site,remaining:this.perceivedBombRemaining(p).remaining},livingEnemies,
            stagingPoints:this.informationOrders[p.team].retakePlan?.points??discoverSiteCorridors(this.map,site).map(c=>c.point),
            traits:{
              teamCoordination:team.chemistry.communication,
              teamStructure:team.plan.structure,
              callerRegroupPreference:caller?this.tVal(caller,'regroupPreference'):.5,
              playDiscipline:this.tVal(p,'playDiscipline'),
              soloInitiative:this.tVal(p,'soloInitiative'),
              retakeCommitment:this.tVal(p,'retakeCommitment'),
            },
          },this.map):{shouldStage:false};
          if(iglStaging){
            const stagePt=this.retakeStagePoint(p,this.informationOrders[p.team]);
            goal=stagePt??{x:p.x,z:p.z,level:p.level};
            const stageRawWatch=relevant?{x:relevant.x,z:relevant.z,level:relevant.level}:{...this.bomb};
            p.watchPoint={...(this.resolveVisibleContactAim(p,stageRawWatch)??stageRawWatch)};
            p.intent=iglRetakePhase==='utility'?`IGL retake utility — hold angle while utility pops on ${site}`:`IGL retake staging — group up on ${site} approach before hitting`;
          }else if(cohesion.shouldStage&&cohesion.point){
            goal=cohesion.point;
            const stageRawWatch=relevant?{x:relevant.x,z:relevant.z,level:relevant.level}:cohesion.watch??{...this.bomb};
            p.watchPoint={...(this.resolveVisibleContactAim(p,stageRawWatch)??stageRawWatch)};
            p.intent=cohesion.intent??'Stage for coordinated retake — wait for rotating teammates';
          }else if(defuser&&defuser.channel>0&&distance(p,this.bomb)>3&&distance(p,this.bomb)<16
            &&!this.activeFireAt(p,.5,p.jumpY)&&this.map.sightline(p,this.bomb,p.jumpY+(p.crouch?1.08:1.6),this.map.terrain.groundHeight(this.bomb)+.6)){
            goal={x:p.x,z:p.z,level:p.level};
            p.watchPoint=relevant?{...(this.resolveVisibleContactAim(p,relevant)??{x:relevant.x,z:relevant.z,level:relevant.level})}:selectComplementaryWatchPoint({
              actor:p,site,entries:this.map.navNodes.filter(node=>distance(node,this.bomb)>3&&distance(node,this.bomb)<16),
              mates:allies.filter(a=>a!==p&&a!==defuser),beliefs,knownSmokes:p.knownSmokes,now:this.time,
            },this.map);
            p.intent='Cover the active defuse from the current angle';
          }else{
            const selected=this.selectTacticalApproach(p,liveRetakeApproaches(site,this.bomb,this.map,p),allies,'retake',this.bomb,
              Math.max(10,this.perceivedBombRemaining(p).remaining),sharedRouteTo);
            goal=selected?.point??this.bomb;
            const retakeRawWatch=relevant?{x:relevant.x,z:relevant.z,level:relevant.level}:{...this.bomb};
            p.watchPoint={...(this.resolveVisibleContactAim(p,retakeRawWatch)??retakeRawWatch)};
            p.intent=slack<5?'Cover the defuser: clear the reachable angle immediately'
              :iglRetakePhase==='breach'&&selected?`IGL retake GO — swing ${site} together through ${selected.key}`
              :selected?`Cover the defuser through ${selected.key}; clear known threats`:'Converge on the planted device to contest the post-plant';
          }
          // Utility is handled by usePostPlantUtility using personal evidence and
          // teammate safety, rather than an automatic centre-site flash on a timer.
        }
      }
    } else if(p.attacking) {
      // A dropped device is the recoverer's job with one guard (two with four or more alive); everyone else
      // keeps taking space for the plan. Prefer a healthy nearby teammate over a severely hurt one so a low-HP
      // player does not get locked ping-ponging behind cover while the bomb sits unrecovered.
      const recoveryPool=this.bomb.status==='dropped'?allies.filter(a=>!a.humanControlled):[];
      const healthyRecoveryPool=recoveryPool.filter(a=>a.hp>=38&&distance(a,this.bomb)<32);
      const recovery=this.bomb.status==='dropped'?assignLiveObjective(healthyRecoveryPool.length?healthyRecoveryPool:recoveryPool,this.bomb,undefined,undefined,this.map):undefined;
      const recoverer=recovery?allies.find(a=>a.id===recovery.id):undefined;
      const bombGuards=this.bomb.status==='dropped'?allies.filter(a=>a!==recoverer&&!a.humanControlled)
        .sort((a,b)=>distance(a,this.bomb)-distance(b,this.bomb)||a.slot-b.slot).slice(0,allies.length>=4?2:1):[];
      if(this.bomb.status==='dropped'&&(p===recoverer||bombGuards.includes(p))) {
        // A guard keeps the cover spot it chose while it still covers the device; picking fresh cover
        // Keep the guard's spot clear of the recoverer's path to the dropped bomb so they never wedge in a doorway.
        const midLane=recoverer?{x:(recoverer.x+this.bomb.x)*.5,z:(recoverer.z+this.bomb.z)*.5}:this.bomb;
        const blocksLane=(pt:FpsPoint)=>(recoverer?distance(pt,recoverer)<3.4:false)||distance(pt,midLane)<2.8;
        const kept=p!==recoverer&&p.tacticalChoice?.phase==='bomb-guard'&&p.tacticalChoice.point&&distance(p.tacticalChoice.point,this.bomb)<18&&!blocksLane(p.tacticalChoice.point)&&p.stuckFor<.8
          ?p.tacticalChoice.point:undefined;
        const fallbackPerim=this.map.safePoint({x:this.bomb.x+Math.sin(p.slot*1.6+1.1)*6.5,z:this.bomb.z+Math.cos(p.slot*1.6+1.1)*6.5,level:this.bomb.level});
        const foundCover=p!==recoverer?(kept??this.map.findCover(p,relevant??primary,allies,this.skill(p,'positioning',p.skills.gameSense),[],this.heatSampler(p.team))):undefined;
        const guardPoint=p!==recoverer?(foundCover&&!blocksLane(foundCover)&&distance(foundCover,this.bomb)<18?foundCover:fallbackPerim):this.bomb;
        goal=p===recoverer?this.bomb:guardPoint;
        if(p!==recoverer)this.replaceTacticalChoice(p,{key:'bomb-guard',phase:'bomb-guard',until:this.time+6,point:{...goal},revision:p.evidenceRevision??0});
        p.watchPoint=p===recoverer?(relevant?{...relevant}:undefined):{...(relevant??this.bomb)};
        p.intent=p===recoverer?'Recover the dropped device':'Anchor recovery perimeter around the dropped bomb';
      }
      else {
        const planter=allies.find(a=>a.bomb&&(a.channel>0||a.equipped==='bomb')&&livePlantSite(a,this.map)!==undefined);
        const escorted=p.escortId?allies.find(a=>a.id===p.escortId&&a.bomb):undefined;
        if(p.bomb) {
          p.plantStyle=plantPlan?.style;
          // Continuous carrier risk-vs-urgency: weigh delivering C4 to site against leading unprotected into uncleared space.
          const order=this.informationOrders[p.team];
          const breaching=order.mode==='execute'&&order.executePhase==='breach'&&liveOrderActive(order,this.time);
          const rotating=order.mode==='rotate'&&liveOrderActive(order,this.time);
          const packMates=allies.filter(a=>a!==p&&a.escortId!==p.id&&a.hp>=35&&this.duty(a)!=='lurker'&&!a.flankTiming&&(!a.holdingSince||this.time-a.holdingSince<4)&&!this.followWouldCycle(p,a,allies));
          const siteAlreadyEntered=allies.some(a=>a!==p&&distance(a,primary)<11);
          const alliesClearedAhead=siteAlreadyEntered||packMates.some(a=>distance(a,primary)<distance(p,primary)-5&&distance(a,p)<14);
          const lead=packMates.slice().sort((a,b)=>(Number(this.duty(b)==='entry')-Number(this.duty(a)==='entry'))||distance(a,primary)-distance(b,primary))[0];
          const leadActivity=lead?this.teammateActivity(lead):0;
          // The advance keeps its own commitment (P18): set once when the advance is chosen, it holds until the
          // carrier arrives, sees an enemy, gets new evidence, stalls, leaves plant range or overruns its expected
          // walk, and records which. Retention below applies only to trailing a moving pack, so commitment is counted once.
          const advanceChoice=p.tacticalChoice?.phase==='carrier-advance'?p.tacticalChoice:undefined;
          const advanceEnd=!advanceChoice?undefined:seen.length?'enemy' as const
            :advanceChoice.point&&distance(p,advanceChoice.point)<1.5?'arrived' as const
            :advanceChoice.revision!==(p.evidenceRevision??0)?'evidence' as const
            :p.stuckFor>=1.5?'stall' as const
            :distance(p,primary)>=26?'range' as const
            :this.time>=advanceChoice.until?'overdue' as const:undefined;
          if(advanceChoice&&advanceEnd)this.endTacticalChoice(p,advanceEnd);
          const committedAdvance=!!advanceChoice&&!advanceEnd;
          const commitAdvance=(point:FpsPoint)=>{
            // Bounded age: the expected walk to the site, with the same slack again, from the moment of choosing.
            // Only inside plant range: farther out the advance is re-weighed on every think, as before.
            if(!committedAdvance&&distance(p,primary)<26)this.replaceTacticalChoice(p,{key:'carrier:advance',phase:'carrier-advance',until:this.time+1+2*this.siteTravelSeconds(p,this.site),point:{...point},revision:p.evidenceRevision??0});
          };
          const carrierRetention=p.carrierMode==='pack'?.9*Math.exp(-Math.max(0,p.stuckFor)/1.5):0;
          const carrierChoice=livePlantSite(p,this.map)||committedAdvance?{mode:'advance' as const}:evaluateCarrierAdvanceDecision({
            remaining:this.remaining,distanceToSite:distance(p,primary),siteTravelSeconds:this.siteTravelSeconds(p,this.site),
            siteAlreadyEntered,alliesClearedAhead,packAvailable:!!lead&&!livePlantSite(lead,this.map),
            leadMoving:leadActivity>=.5,leadActivity,previousMode:p.carrierMode,retention:carrierRetention,leadDistanceToSite:lead?distance(lead,primary):Infinity,
            rotating,breaching,bombProtection:this.tVal(p,'bombProtection'),
            aggression:clamp(team.plan.aggression*.5+prefs.initiative*.5,0,1),
          });
          p.carrierMode=carrierChoice.mode;
          if(carrierChoice.mode==='pack'&&lead){
            const dx=lead.x-primary.x,dz=lead.z-primary.z,len=Math.hypot(dx,dz)||1;
            const packTarget=this.map.safePoint({x:lead.x+dx/len*3.6,z:lead.z+dz/len*3.6,level:lead.level});
            const keepCarrierGoal=previousFollow?.id===lead.id&&!!p.goal&&(p.goal.level??'street')===(lead.level??'street')
              &&distance(p.goal,lead)>=2.8&&distance(p.goal,lead)<=7.8&&distance(p.goal,packTarget)<3.6&&this.map.walkable(p.goal);
            goal=keepCarrierGoal?p.goal!:packTarget;
            p.follow={id:lead.id,until:this.time+8};followGoal=goal;
            p.intent=`Carry the device behind ${lead.name}'s entry pack`;
          }else if(carrierChoice.mode==='rally'&&lead){
            const rally=[...this.tactics[this.site].rally].sort((a,b)=>distance(a,lead)-distance(b,lead))[0];
            if(rally&&distance(rally,primary)<27){
              goal=rally;
              p.intent=`Hold ${this.site} rally with the device while teammates take space`;
            }else{
              goal=plantPlan?.point??this.map.safePoint(primary);
              commitAdvance(goal);
              p.intent=`Advance to a reachable ${plantPlan?.site??this.site} plant position`;
            }
          }else{
            goal=plantPlan?.point??this.map.safePoint(primary);
            commitAdvance(goal);
            p.intent=`Advance to a reachable ${plantPlan?.site??this.site} plant position`;
          }
        } else if(planter) {
          const site=livePlantSite(planter,this.map)!;
          const assignment=this.postPlantAssignment(p,site,planter);goal=assignment.point;p.watchPoint=assignment.watch;p.intent='Cover the plant: '+assignment.reason;
        } else if(escorted&&!memoryFresh&&distance(p,escorted)>7){
          const dToSite=distance(escorted,primary)||1;
          goal=this.map.safePoint({x:escorted.x+(primary.x-escorted.x)/dToSite*4.2,z:escorted.z+(primary.z-escorted.z)/dToSite*4.2,level:escorted.level});
          p.intent=`Cover ${escorted.name}: lead the bomb toward ${this.site}`;
        } else if(memoryFresh&&p.contact&&p.target===undefined&&canInvestigateLiveContact(p,relevant,this.remaining,this.duty(p)==='lurker',{initiative:prefs.initiative,hp:p.hp,infoReading:informationSeeking})) {
          goal=this.map.findPeek(p,p.contact)??p.contact;
          p.intent='Investigate the last reported contact';
        } else {
          const tactical=this.tactics;
          const midZ=(this.map.definition.spawns.attackers.z+this.map.definition.spawns.defenders.z)*.5;
          let candidates:LiveApproach[]=[
            ...liveAssaultApproaches(this.site,p,this.map),
            ...(this.remaining>35&&p.z<midZ?[
              {key:'mid:control',point:tactical.mid.control,purpose:'control' as const},
            ]:[]),
          ];
          const reached=candidates.find(c=>c.key===p.probeGoal&&distance(p,c.point)<2.6);
          if(reached){p.probeVisited.add(reached.key);if(p.tacticalChoice?.phase==='approach'&&p.tacticalChoice.key===reached.key)this.endTacticalChoice(p,'arrived');}
          // A held approach ends for a reason: arrival, a seen enemy, new evidence near it, a stall, or its bounded age.
          const approachChoice=p.tacticalChoice?.phase==='approach'?p.tacticalChoice:undefined;
          if(approachChoice){
            const near=approachChoice.point??p;
            const approachEnd=p.probeVisited.has(approachChoice.key)?'arrived' as const
              :p.target||seen.length?'enemy' as const
              :beliefs.some(b=>b.observed>(approachChoice.at??0)&&distance(b,near)<b.radius+8)?'evidence' as const
              :p.stuckFor>=1.5?'stall' as const
              :this.time>=approachChoice.until?'overdue' as const:undefined;
            if(approachEnd)this.endTacticalChoice(p,approachEnd);
          }
          const order=this.informationOrders[p.team];
          const execute=order.mode==='execute'&&liveOrderActive(order,this.time);
          const heatAt=sharedHeatAt,uncertaintyAt=sharedUncertaintyAt;
          const routeTo=sharedRouteTo;
          let tacticalScores:ReadonlyMap<string,number>|undefined;
          let rankedPlays:ReadonlyMap<string,LiveTacticalPlay>|undefined;
          if(!this.diagnostics.staticRoles){
            const belief=this.tacticalBeliefFor(p),plays=liveTacticalPlays(this.map,p,belief);
            const otherSite=this.site==='A'?'B':'A';
            for(const site of [this.site,otherSite] as const){
              for(const approach of liveAssaultApproaches(site,p,this.map,true)){
                plays.push({key:approach.key,point:approach.point,watch:this.map.definition.sites[site],
                  area:site,onwardMeters:approach.onwardMeters,kind:approach.purpose==='flank'?'split':approach.purpose==='control'?'control':
                    approach.purpose==='entry'?'information':'objective',intent:`Open a reachable approach to ${site}`});
              }
            }
            const injury=1-p.hp/100,discipline=this.tVal(p,'playDiscipline');
            const initiative=prefs.initiative,scout=this.tVal(p,'activeInformation'),lurk=this.tVal(p,'lurkFlank');
            const urgent=Math.exp(-this.remaining/24),carrierCommit=p.bomb?1.05:0;
            const activeSite=this.site;
            const entryReadiness=tactical[activeSite].entries.reduce((best,point)=>
              Math.max(best,Math.exp(-distance(p,point)/10)),0);
            const midOpportunity=(this.tacticArchetype.startsWith('split')?.72:.1)
              +.48*Math.exp(-distance(p,tactical.mid.control)/15);
            const completed=plays.find(play=>play.key===p.probeGoal&&distance(p,play.point)<2.6);
            if(completed){p.probeVisited.add(completed.key);if(p.tacticalChoice?.phase==='approach'&&p.tacticalChoice.key===completed.key)this.endTacticalChoice(p,'arrived');}
            const mates=allies.filter(a=>a!==p),partner=mates.find(a=>a.id===p.tradeFor);
            const tradeDrive=this.tVal(p,'tradeSupport');
            if(partner){
              const lead=this.knownGoal(p,partner)??partner;
              const bearing=heading(lead,primary);
              const flank=Math.sin(heading(lead,p)-bearing)>=0?1:-1;
              const point=this.map.safePoint({x:lead.x-Math.sin(bearing)*3.5+Math.cos(bearing)*1.8*flank,
                z:lead.z-Math.cos(bearing)*3.5-Math.sin(bearing)*1.8*flank,level:lead.level});
              plays.push({key:'cover:trade',kind:'assigned',point,watch:partner.watchPoint??primary,
                area:this.map.intelArea(point),intent:`Cover ${partner.name} from a separate angle`});
            }
            const carrier=!p.bomb?mates.find(a=>a.bomb):undefined;
            const baseValue=(play:LiveTacticalPlay)=>{
              const progress=(distance(p,primary)-distance(play.point,primary))/18;
              const relevant=play.area===activeSite?(execute?.8:.46)+carrierCommit:0;
              const lag=play.area===otherSite?carrierCommit+.35*discipline:0;
              const local=play.kind==='information'||play.kind==='objective';
              const nearestSupport=mates.reduce((best,a)=>Math.max(best,Math.exp(-distance(play.point,this.knownGoal(p,a)??a)/14)),0);
              const independentKind=this.duty(p)==='lurker'||play.kind==='split'||play.kind==='control'||play.kind==='fake'||play.kind==='anti_flank';
              const spaceValue=(1-nearestSupport)*(.12+(independentKind?.42:.18)*scout)*(1-urgent)*(1-.65*Number(p.bomb));
              const carrierGap=carrier?distance(play.point,this.knownGoal(p,carrier)??carrier):Infinity;
              const carrierCover=carrier&&this.duty(p)!=='lurker'&&play.kind!=='fake'
                ?Math.exp(-Math.pow((carrierGap-7.5)/5.5,2))*(.38+.26*tradeDrive):0;
              const kindBias={
                hold:-.55,off_angle:-.28,control:.16+.66*scout+midOpportunity*(1-urgent),
                information:.74+.48*initiative,
                intercept:.16+.64*lurk,split:.29+.75*lurk,fake:-.52+.6*lurk+.55*Number(play.area===otherSite),anti_flank:.18+.53*lurk,
                fallback:-.65+1.1*injury,objective:.32+.9*entryReadiness+.88*urgent,retake:-.65,save:-2.4+urgent*injury,assigned:.65+.55*tradeDrive,
              }[play.kind];
              const checked=p.probeVisited.has(play.key)?1.26:0;
              return kindBias+relevant-lag+progress*(.4+.65*urgent+.4*carrierCommit)-checked+spaceValue+carrierCover
                +(local&&this.duty(p)==='entry'?.36:0)-belief.signal[play.area]*(.18+.39*injury);
            };
            const atkEarlyWindow=clamp(1-this.liveElapsed/24,0,1);
            const hasUnusedSmoke=p.smoke>0||allies.some(a=>a.smokeLineupId||a.utilityPreparation?.kind==='smoke');
            const atkEarlyCaution=atkEarlyWindow*clamp(
              (this.skill(p,'utilityExecution',p.skills.teamwork)*.32+this.skill(p,'positioning',p.skills.gameSense)*.28
                +this.tVal(p,'exposureMinimization')*.25+this.tVal(p,'intentConcealment')*.25+(hasUnusedSmoke?.14:0))
              -(this.skill(p,'peeking',p.skills.mechanics)*.26+this.tVal(p,'earlyAggression')*.40+this.tVal(p,'openingPick')*.34)+.20,
              0,1);
            // A held approach stays on the shortlist even when the position-dependent candidates no longer generate it.
            const heldApproach=p.tacticalChoice?.phase==='approach'?this.approachPlays.get(p.id):undefined;
            if(heldApproach&&heldApproach.key===p.tacticalChoice!.key&&!plays.some(play=>play.key===heldApproach.key))plays.push(heldApproach);
            const ranked=rankLiveTacticalPlays(plays,{actor:p,rangeAdvantage:this.rangeAdvantage(p),allies:this.toldMates(p,mates),belief,routeTo,
              baseValue,remaining:this.remaining,initiative,discipline,crossfire:this.tVal(p,'crossfirePreference'),tradeFor:p.tradeFor,retainedKey:p.probeGoal,
              positioning:this.skill(p,'positioning',p.skills.gameSense),knownSmokes:p.knownSmokes,now:this.time,earlyCaution:atkEarlyCaution},this.map);
            tacticalScores=new Map(ranked.map(({play,score})=>[play.key,score]));
            rankedPlays=new Map(ranked.map(({play})=>[play.key,play]));
            if(ranked.length)candidates=ranked.map(({play})=>({key:play.key,point:play.point,watch:play.watch,intent:play.intent,onwardMeters:play.onwardMeters,
              purpose:play.kind==='split'||play.kind==='fake'||play.kind==='intercept'||play.kind==='anti_flank'?'flank':
                play.kind==='control'||play.kind==='off_angle'?'control':play.kind==='information'?'entry':'clear'}));
            else tacticalScores=undefined;
          }
          const claimedGoals=blackboardClaimedPoints(this.teamBlackboard(p.team),this.time,p.id);
          const entryActor=allies.find(a=>this.duty(a)==='entry'&&a.hp>0);
          const caller=this.activeCaller(allies);
          const corridorSplitDrive=clamp(
            this.tVal(p,'splitPreference')*.32+this.tVal(p,'routeVariation')*.24+this.tVal(p,'lurkFlank')*.18
            +(caller?this.tVal(caller,'splitCalling')*.14+this.tVal(caller,'tacticalComplexity')*.12:.13),
            0,1);
          const floodDrive=this.teamFloodDrive(p,allies,execute?'breach':'regroup');
          const scalingDrive=this.teamScalingDrive(p,allies);
          const selected=chooseLiveApproach(candidates,{position:p,role:this.duty(p),remaining:this.remaining,judgment,behavior:fpsBehaviorPreferences(identity.personality),tendencies:p.tendencies,decision:p.decision,
            allies:allies.filter(a=>a!==p),alliedGoals:[...allies.filter(a=>a!==p).map(a=>this.knownGoal(p,a)).filter((g):g is FpsPoint=>!!g),...claimedGoals],routeTo,
            beliefs,stalledSeconds:p.stuckFor,previous:p.probeGoal,committed:p.tacticalChoice?.phase==='approach'&&p.tacticalChoice.key===p.probeGoal,visited:p.probeVisited,execute,
            objective:primary,health:p.hp,entrySkill:this.skill(p,'peeking',p.skills.mechanics),utilitySkill:this.skill(p,'utilityExecution',p.skills.teamwork),rangeAdvantage:this.rangeAdvantage(p),
            entryAheadDist:entryActor&&entryActor!==p?distance(entryActor,primary):undefined,
            sniperPriority:caller?this.tVal(caller,'sniperPriority'):undefined,
            corridorSplitDrive,recentCorridors:new Set(this.recentCorridors[p.team]),floodDrive,scalingDrive,
            heatAt,uncertaintyAt,tacticalScores},this.decisionRandom);
          if(selected)this.recordCorridorChoice(p.team,selected.key);
          // Every approach on this side has already been walked: hold briefly for the call, then advance into site
          // entries or reopen probes rather than standing still indefinitely.
          const exhausted=!tacticalScores&&!execute&&candidates.length>0&&candidates.every(c=>p.probeVisited.has(c.key))&&!memoryFresh;
          if(exhausted){
            if(p.holdingSince&&this.time-p.holdingSince>1.2){
              p.probeVisited.clear();
              const nextEntry=this.rankGeneratedSpots(p,tactical[this.site].entries)[0]??primary;
              goal=distance(p,nextEntry)>3.5?nextEntry:primary;
              p.intent='Approaches cleared — advance into choke to pressure the site';
            }else{
              const last=candidates.find(c=>c.key===p.probeGoal)??candidates.slice().sort((a,b)=>distance(p,a.point)-distance(p,b.point))[0];
              goal=distance(p,last.point)<4?{x:p.x,z:p.z,level:p.level}:last.point;
              p.intent='Hold the space already taken; wait for the call';
            }
          }else if(selected){
            // Commit to the chosen approach until it is reached: the planner only re-opens the choice on fresh danger.
            const adapt=this.skill(p,'adaptability',p.skills.flexibility);
            const held=p.tacticalChoice?.phase==='approach'?p.tacticalChoice:undefined;
            if(held&&held.key!==selected.key)this.endTacticalChoice(p,'outscored');
            if(!p.tacticalChoice){
              // Bounded age: the walk there with slack, as a backstop to the evidence ends above.
              p.tacticalChoice={key:selected.key,phase:'approach',until:this.time+2+adapt+Math.min(10,distance(p,selected.point)/LIVE_RUN_SPEED),
                point:{...selected.point},revision:p.evidenceRevision??0,at:this.time};
              const play=rankedPlays?.get(selected.key);
              if(play)this.approachPlays.set(p.id,play);else this.approachPlays.delete(p.id);
            }
            goal=selected.point;p.probeGoal=selected.key;
            scoredWatch=selected.watch;
            p.intent=selected.intent??(selected.purpose==='control'?'Gather information through Mid':selected.purpose==='flank'?'Create a second approach for the team':p.decision==='probe'?'Probe an angle for information':'Take the least crowded known approach');
          }else{
            goal={x:p.x,z:p.z,level:p.level};p.probeGoal=undefined;p.intent='Reassess the blocked approach';
          }
          // Dynamic trade-spacing vs. independent lane/split competition (replaces hardcoded proximity conga-lines).
          const pairEntry=p.tradeFor&&!seen.length&&!p.target?allies.find(a=>a.id===p.tradeFor&&a!==p&&this.duty(a)==='entry'&&!this.followWouldCycle(p,a,allies)&&distance(a,primary)<distance(p,primary)+2):undefined;
          const followed=pairEntry??(previousFollow&&this.time<previousFollow.until?allies.find(a=>a.id===previousFollow.id&&a!==p&&!this.followWouldCycle(p,a,allies)&&distance(a,primary)<distance(p,primary)+1):undefined);
          const front=followed??allies.filter(a=>a!==p&&a.attacking&&!this.followWouldCycle(p,a,allies)&&distance(a,primary)+2<distance(p,primary))
            .sort((a,b)=>this.map.pathLength(p,a)-this.map.pathLength(p,b)||a.slot-b.slot)[0];
          if(!followed)p.follow=undefined;
          const wantsFollow=!p.bomb&&!!front&&(()=>{
            if(this.diagnostics.staticRoles)return Boolean(followed||['trade','support'].includes(this.duty(p))&&distance(p,front)<16);
            const rawGap=this.map.pathLength(p,front);
            const routeGap=(Number.isFinite(rawGap)?rawGap:distance(p,front))/LIVE_RUN_SPEED;
            const dP=distance(p,primary)||1,dF=distance(front,primary)||1;
            const sameLaneAlignment=((primary.x-p.x)*(primary.x-front.x)+(primary.z-p.z)*(primary.z-front.z))/(dP*dF);
            const crowdingAtFront=allies.filter(a=>a!==p&&a!==front&&a.hp>0&&distance(a,front)<6.5).length;
            const frontActive=front.speed>.3||!!front.target||!!front.peek||this.time-front.lastShot<2.0;
            return evaluateFollowVsSpread({
              isPairedEntry:front===pairEntry,
              isTradeDuty:this.duty(p)==='trade',
              frontActive,
              frontActivity:this.teammateActivity(front),
              sameLaneAlignment,
              routeGapSeconds:routeGap,
              crowdingAtFront,
              selectedIsSplitOrFlank:selected?.purpose==='flank'||selected?.purpose==='control',
              executing:execute,
              currentlyFollowing:!!previousFollow&&previousFollow.id===front.id&&this.time<previousFollow.until,
              tradingSkill:this.skill(p,'trading',p.skills.teamwork),
              packSpacing:this.tVal(p,'packSpacing'),
              coordination:this.skill(p,'coordination',p.skills.teamwork),
              soloInitiative:this.tVal(p,'soloInitiative'),
              freedom:team.plan.freedom,
            }).follow;
          })();
          if(!p.bomb&&front&&wantsFollow) {
            // Held while the lead keeps moving; the 8 s age is the backstop once the lead goes quiet.
            p.follow={id:front.id,until:followed&&previousFollow?.id===front.id&&this.teammateActivity(front)<.5?previousFollow.until:this.time+8};
            const dx=front.x-primary.x,dz=front.z-primary.z,length=Math.hypot(dx,dz)||1;
            const spacing=front===pairEntry
              ?clamp(3.0+(1-this.skill(p,'trading',p.skills.teamwork))*1.4+(1-this.tVal(p,'packSpacing'))*.6,2.9,5.2)
              :3.5+(this.duty(p)==='support'?2:0)+(1-this.skill(p,'trading',p.skills.teamwork))*1.5+(1-this.skill(p,'coordination',p.skills.teamwork))*.5;
            const baseFollow=this.map.safePoint({x:front.x+dx/length*spacing,z:front.z+dz/length*spacing,level:front.level});
            goal=baseFollow;
            // Straight behind the entry is often behind the same corner: take the first spacing point (behind,
            // then offset to either side) that can see where the entry is looking, so a trade has a line.
            if(!this.diagnostics.staticRoles){
              const look=front.aimFocus&&front.aimFocus.until>this.time?front.aimFocus.point:{x:front.x+Math.sin(front.yaw)*8,z:front.z+Math.cos(front.yaw)*8,level:front.level};
              const keepPrevFollow=!!previousFollow&&previousFollow.id===front.id&&!!p.goal&&(p.goal.level??'street')===(front.level??'street')
                &&distance(p.goal,baseFollow)<3.4&&distance(p.goal,front)>=1.8&&distance(p.goal,front)<=spacing+3.2&&this.map.walkable(p.goal);
              if(keepPrevFollow){
                goal=p.goal!;
              }else{
                const side=p.slot%2?-1:1,px=-dz/length,pz=dx/length;
                for(const lateral of [0,1.6*side,2.8*side,-1.6*side,-2.8*side]){
                  const q=this.map.safePoint({x:front.x+dx/length*spacing+px*lateral,z:front.z+dz/length*spacing+pz*lateral,level:front.level});
                  if(this.map.walkable(q)&&this.map.sightline(q,look)){goal=q;break;}
                }
              }
              if(front===pairEntry&&!memoryFresh)p.watchPoint={...look};
            }
            followGoal=goal;
            if(p.profile)p.motor.followSpacing=spacing;
            p.intent=front===pairEntry?`Trade ${front.name}: keep spacing behind the entry`:'Keep trade spacing behind the teammate taking space';
          }
          // Continuous entry wait-for-trader / incoming-site-smoke vs. take-space evaluation driven by player discipline, patience & clock.
          let waitedForSync=false;
          if(this.duty(p)==='entry'&&!p.bomb&&!memoryFresh&&!seen.length){
            const partner=allies.find(a=>a.tradeFor===p.id&&a.hp>0&&!a.smokeLineupId&&!a.utilityPreparation&&!this.inImmediateFight(a));
            // Check whether a teammate is actively prepping, staging, or has an in-flight smoke for this site.
            let smokeIncomingSec:number|undefined;
            for(const g of this.grenades){
              if(g.team!==p.team||g.kind!=='smoke'||g.detonateAt<=this.time)continue;
              if(distance(this.grenadeCalledSpot(g),primary)<28){
                const eta=Math.max(.2,g.detonateAt-this.time+.45);
                smokeIncomingSec=smokeIncomingSec===undefined?eta:Math.min(smokeIncomingSec,eta);
              }
            }
            for(const a of allies){
              if(a===p)continue;
              if(a.utilityPreparation?.kind==='smoke'&&distance(a.utilityPreparation.target,primary)<28){
                const eta=Math.max(.5,(a.utilityPreparation.readyAt-this.time)+(a.utilityPreparation.flightTime??1.4)+.45);
                smokeIncomingSec=smokeIncomingSec===undefined?eta:Math.min(smokeIncomingSec,eta);
              }else if(a.smokeLineupId&&a.smokeLineupGoal){
                const lu=this.roundSmokes.find(l=>l.id===a.smokeLineupId);
                if(lu&&distance(lu.target,primary)<28&&distance(a,a.smokeLineupGoal)<11){
                  const eta=Math.min(5.5,distance(a,a.smokeLineupGoal)/LIVE_RUN_SPEED+2.2);
                  smokeIncomingSec=smokeIncomingSec===undefined?eta:Math.min(smokeIncomingSec,eta);
                }
              }
            }
            const partnerAhead=!!partner&&distance(p,primary)<distance(partner,primary);
            if(partnerAhead||smokeIncomingSec!==undefined){
              const waitChoice=evaluateEntryWaitTradeoff({
                remaining:this.remaining,partnerSeconds:partnerAhead?this.forecastTeammate(p,partner!,p).eta:0,entryWaited:p.entryWaited??0,
                synchronizedPeek:this.tVal(p,'synchronizedPeek'),playDiscipline:this.tVal(p,'playDiscipline'),
                sacrificialEntry:this.tVal(p,'sacrificialEntry'),executing:execute,
                smokeIncomingSec,earlyAggression:this.tVal(p,'earlyAggression'),
              });
              if(waitChoice.shouldWait){
                waitedForSync=true;
                p.entryWaited=(p.entryWaited??0)+(p.profile?.55+(1-this.skill(p,'decisionMaking',p.skills.gameSense))*.55:liveDecisionInterval(p.skills));
                goal=this.microShiftGoal(p,{x:p.x,z:p.z,level:p.level},primary,1.4,3.2);
                p.intent=waitChoice.waitingForSmoke?'Hold cover — waiting for site smoke to bloom':`Hold for ${partner?.name??'trade'}: no trade in range yet`;
              }
            }
          }
          const waitAge=Math.max(0,this.time-(p.holdingSince??this.time));
          const clockPressure=this.phase==='live'?clamp((42-this.remaining)/42,0,1):0;
          const freshIntelWeight=relevant?relevant.certainty*Math.exp(-Math.max(0,relevant.age)/4.5):0;
          const control=clamp(this.territory[p.team].clearedLanes.size/3,0,1);
          const advanceValue=.12+1.05*clockPressure+(.12+.25*clockPressure+.14*control+.35*Number(executing))*(1-Math.exp(-waitAge/7))+.14*team.plan.aggression;
          const holdValue=.54+.74*freshIntelWeight+.3*Math.min(1,seen.length);
          const committedMove=!p.holdingSince&&((!!selected&&distance(p,selected.point)>3)||!!followGoal)&&this.remaining>26;
          if(advanceValue>holdValue&&!committedMove&&!waitedForSync) {
            goal=primary;
            p.intent=p.bomb?'Advance to plant on site':'Push onto site to establish control';
          }
        }
      }
    } else {
      const home=this.defenseHome(p);
      const tactical=this.tactics,positions=tactical[home];
      const mates=allies.filter(a=>a!==p);
      const defensePerch=this.selectPerchForHold(p,this.map.definition.sites[home],allies,prevPerch);
      if(!this.diagnostics.staticRoles) {
        const boardHolds=blackboardClaimedPoints(this.teamBlackboard(p.team),this.time,p.id,['hold_lane']);
        const holdBelief=this.tacticalBeliefFor(p);
        const baseHold=selectSmartDefenseHold({
          actor:{id:p.id,slot:p.slot,x:p.x,z:p.z,level:p.level,currentGoal:p.goal},rangeAdvantage:this.rangeAdvantage(p),
          site:home,round:this.round,holds:[...positions.holds,...liveSiteHolds(this.map,home,this.map.definition.spawns.attackers).map(h=>h.point)],entries:positions.entries,
          mates:this.toldMates(p,mates),
          claimedHolds:boardHolds,beliefs,patterns:p.patterns,
          recentDeathPoints:(p.recentDeathSpots??[]).filter(d=>this.round-d.round<=4),
          danger:point=>livePositionDangerWeighted(this.map,point,liveThreatWeights(holdBelief.pockets,point)).danger,
          traits:{
            forwardPositioning:this.tVal(p,'forwardPositioning'),
            crossfirePreference:this.tVal(p,'crossfirePreference'),
            angleIsolation:this.tVal(p,'angleIsolation'),
            opponentAdaptation:this.tVal(p,'opponentAdaptation'),
            positionConcealment:this.tVal(p,'positionConcealment'),
            positioningSkill:this.skill(p,'positioning',p.skills.gameSense),
            teamUnderstanding:team.chemistry.understanding,
          },
        },this.map);
        const homeEntry=positions.entries[0]??this.map.definition.sites[home];
        const holdOptions:{kind:'smart'|'perch'|'deep';point:FpsPoint;watch?:FpsPoint;perch?:LiveJumpablePerch;intent:string;score:number}[]=[
          {kind:'smart',point:this.microShiftGoal(p,baseHold,homeEntry,1.4,6),intent:`Hold ${home} site crossfire`,score:.62+.22*this.skill(p,'positioning',p.skills.gameSense)},
        ];
        if(defensePerch){
          const perchPoint=this.isOnPerch(p,defensePerch)&&Math.abs(p.jumpY-defensePerch.height)<.12
            ?{...defensePerch.top}
            :defensePerch.approaches.slice().sort((a,b)=>distance(p,a)-distance(p,b))[0];
          const perchDrive=(prevPerch?.id===defensePerch.id?.42:0)+(p.decision==='improvise'?.26:0)
            +this.tVal(p,'elevationSeeking')*.48+this.tVal(p,'offAnglePreference')*.32
            +(LIVE_WEAPONS[p.weapon].category==='sniper'?this.tVal(p,'sniperOffAngle')*.32:0);
          const perchEye=this.map.terrain.groundHeight(perchPoint)+defensePerch.height+1.55;
          const perchWatch=positions.entries.find(e=>this.map.sightline(perchPoint,e,perchEye,this.map.terrain.groundHeight(e)+1.55));
          holdOptions.push({kind:'perch',point:perchPoint,...(perchWatch?{watch:{...perchWatch}}:{}),perch:defensePerch,
            intent:`Hold elevated cover off-angle (${defensePerch.name}) at ${home}`,score:.24+perchDrive});
        }
        const anchors=tactical.anchorPoints[home];
        if(anchors.length){
          const recentDeaths=(p.recentDeathSpots??[]).filter(d=>this.round-d.round<=3);
          const freshAnchors=anchors.filter(pt=>!recentDeaths.some(d=>distance(d,pt)<4.8));
          const pool=freshAnchors.length?freshAnchors:anchors;
          const deepHold=this.rankGeneratedSpots(p,pool)[0]??positions.holds[positions.holds.length-1];
          const deepScore=.26+(this.duty(p)==='anchor'?.34:0)+(this.anchorPlaysDeep(p)?.36:0)
            +(1-this.tVal(p,'forwardPositioning'))*.26+this.tVal(p,'positionConcealment')*.18;
          holdOptions.push({kind:'deep',point:this.microShiftGoal(p,deepHold,homeEntry,1.5,5.5),
            intent:`Anchor deep site hold at ${home}`,score:deepScore});
        }
        const chosenHold=selectLivePosition(holdOptions)??holdOptions[0];
        goal=chosenHold.point;
        if(chosenHold.perch)p.perchGoal=chosenHold.perch;
        if(chosenHold.watch)p.watchPoint=chosenHold.watch;
        p.intent=chosenHold.intent;
      } else {
        const rotatedHolds=this.rankGeneratedSpots(p,positions.holds);
        const boardHolds=blackboardClaimedPoints(this.teamBlackboard(p.team),this.time,p.id,['hold_lane']);
        // Keep the hold already taken unless a lower-slot mate has it too; choosing against every mate's
        // current goal made two defenders swap holds back and forth each time either one re-thought.
        const current=p.goal?rotatedHolds.find(h=>distance(h,p.goal!)<.75):undefined;
        const keep=current&&mates.every(a=>!this.toldNear(p,a,current,3.5)||a.slot>p.slot);
        const hold=keep?current:rotatedHolds.find(h=>mates.every(a=>!this.toldNear(p,a,h,3.5))&&boardHolds.every(c=>distance(c,h)>=3.5))??rotatedHolds[0];
        goal=hold;
      }
      let holdGoal=goal;
      const order=this.informationOrders[p.team];
      const activeOrder=liveOrderActive(order,this.time);
      let response:{key:string;point:FpsPoint;watch:FpsPoint;intent:string}|undefined;
      if(activeOrder&&order.crossing&&order.site&&order.point&&(order.responders.includes(p.id)||order.crossing.guardId===p.id)){
        const coverSite=order.crossing.guardId===p.id?(order.site==='A'?'B':'A'):order.site;
        const lead=order.responders[0]===p.id;

        goal=lead?order.point:tactical[coverSite].holds[0]??this.map.definition.sites[coverSite];
        p.intent=lead?order.reason:`Cover ${coverSite} while we check the crossing`;
        response={key:lead?'assigned:crossing':'assigned:coverage',point:goal,
          watch:lead?order.crossing.watch:tactical[coverSite].entries[0]??this.map.definition.sites[coverSite],intent:p.intent};
      }else if(activeOrder&&order.mode==='probe'&&order.point&&order.responders.includes(p.id)){

        const index=order.responders.indexOf(p.id);
        goal=index===0?order.point:this.map.safePoint({x:order.point.x+(home==='A'?-2:2),z:order.point.z+4,level:order.point.level});
        p.intent=index===0?'IGL: probe for information, then fall back':'IGL: cover and trade the information peek';
        response={key:'assigned:probe',point:goal,watch:order.point,intent:p.intent};
      }else if(activeOrder&&order.site&&order.responders.includes(p.id)&&this.rotationHesitation(p,order,home,beliefs)){
        p.intent=this.rotationHesitation(p,order,home,beliefs)!;
      }else if(activeOrder&&order.site&&order.responders.includes(p.id)){

        // A responder who has arrived covers that site for the rest of the round (as a defender moved to an empty
        // site does), so the next "hold the setup" holds it instead of walking back to the old home.
        this.adoptArrivedResponders(order,[p]);
        // The staging spot is picked by value (distance, lawful beliefs, teammates' told goals), not by roster index.
        goal=this.rankGeneratedSpots(p,tactical[order.site].retakeStaging)[0];p.intent=`${order.mode==='rotate'?'Rotate':'Reinforce'} ${order.site}: ${order.reason}`;
        response={key:'assigned:response',point:goal,watch:beliefs.find(b=>liveIntelArea(b,this.map.intelArea)===order.site)
          ??tactical[order.site].entries[0]??this.map.definition.sites[order.site],intent:p.intent};
      }else if(activeOrder&&order.site&&order.site!==home)p.intent=`Keep ${home} covered; ${order.reason}`;
      else if(activeOrder&&order.mode==='watch')p.intent=`Hold ${home} and check the cue; ${order.reason}`;
      else if(order.mode==='recheck')p.intent='Reports faded — recheck the assigned lane';
      const otherSiteOrderActive=activeOrder&&(order.mode==='rotate'||order.mode==='reinforce'||!!order.crossing)&&!!order.site&&order.site!==home;
      const freeFlow=!this.diagnostics.staticRoles&&!seen.length;
      let territoryRisk=0,territoryTrade:{partnerId:string;points:FpsPoint[]}|undefined;
      const defAssessment=freeFlow?assessLiveIntel(p.intel,this.time,this.map.intelArea):undefined;
      // Chain FORWARD -> DEEP -> FLANK_WRAP immediately once a CT physically reaches & clears their forward zone.
      const taskZoneCleared=!!p.territoryTask
        &&p.territoryTask.role!=='deep_flank'
        &&this.territory[p.team].zones[p.territoryTask.zoneId].status==='cleared'
        &&distance(p,p.territoryTask.point)<8.5;
      const needsReeval=freeFlow&&defAssessment&&(!p.territoryTask||this.time>=p.territoryTask.until||taskZoneCleared);
      if(needsReeval&&defAssessment){
        const prevTask=p.territoryTask;
        if(taskZoneCleared)this.territory[p.team].assignments.delete(p.id);
        const expanded=evaluateEmptySpaceExpansion({
          zones:this.mapZones,
          state:this.territory[p.team],
          actor:{id:p.id,home,position:p.position,duty:this.duty(p),hp:p.hp,weaponCategory:LIVE_WEAPONS[p.weapon].category??'pistol',x:p.x,z:p.z,forward:this.tVal(p,'forwardPositioning'),lurking:this.tVal(p,'lurkTiming'),initiative:fpsBehaviorPreferences(identity.personality).initiative,aggressiveAwp:this.tVal(p,'aggressiveAWP')},
          allies:allies.map(a=>({id:a.id,home:this.defenseHome(a),x:a.x,z:a.z})),
          assessment:defAssessment,
          advantage:allies.length-livingEnemies,
          liveElapsed:this.liveElapsed,
          remaining:this.remaining,
          now:this.time,
          teamStructure:team.plan.structure,
          otherSiteOrderActive,
          coverageCommitment:response?.key==='assigned:coverage'?.45+order.strength*.55:0,
        });
        if(expanded){
          p.territoryTask=expanded;
          if(expanded.role==='deep_flank')this.radio(p,expanded.reason,false);
        }else if(taskZoneCleared&&prevTask&&this.time<prevTask.until){
          this.territory[p.team].assignments.set(p.id,prevTask);
        }else if(prevTask&&this.time>=prevTask.until){
          p.territoryTask=undefined;
          this.territory[p.team].assignments.delete(p.id);
        }
      }
      if(freeFlow&&defAssessment&&p.territoryTask&&this.time<p.territoryTask.until){
        const task=p.territoryTask;
        const zoneArea=this.mapZones[task.zoneId].area;
        const isPairTask=task.role==='pair_lead'||task.role==='pair_trade';
        const partnerAlive=task.partnerId?allies.find(a=>a.id===task.partnerId):undefined;
        const pairSupported=isPairTask&&!!partnerAlive&&distance(p,partnerAlive)<10;
        const contactRisk=(1-clamp(p.hp/100,0,1))*.95+(defAssessment[zoneArea].sightMass??defAssessment[zoneArea].confirmed)*(pairSupported?.34:.58)+defAssessment[zoneArea].strength*.35;
        const pushDrive=.58+this.tVal(p,'forwardPositioning')*.35+this.tVal(p,'earlyAggression')*.22+(pairSupported?.28:0);
        // Contact risk beyond the drive to push lowers the task's value in the selector (P3 step 3); the site holds
        // outscore it there, with no hard fall-back switch.
        territoryRisk=contactRisk-pushDrive;
        if(task.role==='pair_trade'&&task.partnerId){
          const partner=partnerAlive;
          if(partner){
            // Nav-graph spots in trading range of the partner, on their floor; the selector's trade ring picks one.
            const floor=partner.level??'street';
            const points=this.map.navNodes.filter(n=>(n.level??'street')===floor&&Math.abs(distance(n,partner)-7.5)<3.5&&!this.activeFireAt(n,.4))
              .sort((a,b)=>Math.abs(distance(a,partner)-7.5)-Math.abs(distance(b,partner)-7.5)||distance(p,a)-distance(p,b))
              .slice(0,4).map(n=>({x:n.x,z:n.z,level:n.level}));
            territoryTrade={partnerId:partner.id,points};
            goal=points[0]??task.point;
            p.intent=task.reason;p.watchPoint={...task.watch};
          }else{goal=task.point;p.intent=task.reason;p.watchPoint={...task.watch};}
        }else if(task.role==='deep_flank'){
          if(!p.flankTiming&&distance(p,task.point)<10){
            p.flankTiming={holdPoint:{x:p.x,z:p.z,level:p.level},targetPoint:task.point,armedAt:this.time,releaseUntil:0,triggered:false,reason:task.reason};
          }
          if(p.flankTiming){
            const timing=this.timing[p.team];
            const freshChaos=timing.lastChaosAt>=p.flankTiming.armedAt+.6&&this.time-timing.lastChaosAt<3.5&&timing.lastChaosArea!==zoneArea;
            const otherSiteArea:('A'|'B')=home==='A'?'B':'A';
            const flankEval=evaluateFlankReleaseScore({
              alreadyTriggered:p.flankTiming.triggered&&this.time<p.flankTiming.releaseUntil,
              bombPlanted:false,remaining:this.remaining,freshOppositeChaos:freshChaos,
              armedAge:Math.max(0,this.time-p.flankTiming.armedAt),
              oppositePressure:Math.max(defAssessment[otherSiteArea].strength,defAssessment.Mid.strength*.5),
              lurkPatience:this.tVal(p,'lurkTiming'),aggression:this.tVal(p,'earlyAggression'),
            });
            if(flankEval.release){
              if(!p.flankTiming.triggered){p.flankTiming.triggered=true;p.flankTiming.releaseUntil=this.time+6.5;this.radio(p,'Site fight started — pinching behind them now!',true);}
              // The wrap anchor is a waypoint. Continue toward the pressured site
              // after reaching it instead of camping the same Mid approach.
              if(distance(p,task.point)<3){
                const targetSite=home==='A'?'B':'A';
                const next=this.selectTacticalApproach(p,liveAssaultApproaches(targetSite,p,this.map),allies,'breach',
                  this.map.definition.sites[targetSite],this.remaining,sharedRouteTo);
                if(next){task.point={...next.point};task.watch={...this.map.definition.sites[targetSite]};}
              }
              goal=this.microShiftGoal(p,task.point,task.watch,1.5,5);p.intent='Deep flank timing triggered — creeping behind Ts';
            }else{goal=this.microShiftGoal(p,p.flankTiming.holdPoint,task.point,1.4,5.5);p.intent='Holding deep flank timing for site noise';}
          }else{goal=task.point;p.intent=task.reason;}
          p.watchPoint={...task.watch};
        }else{
          goal=task.point;p.intent=task.reason;p.watchPoint={...task.watch};
          windowHold=distance(goal,tactical.mid.window.hold)<2;
        }
      }else{
        const opening=this.diagnostics.staticRoles&&(!activeOrder||order.mode==='hold'||order.mode==='recheck')&&!seen.length?this.openingDefenseAssignment(p):undefined;
        if(opening){goal=opening.point;p.intent=opening.intent;windowHold=opening.point===tactical.mid.window.hold;}
      }
      const fallback=!seen.length?this.anchorFallback(p,allies,beliefs):undefined;
      if(fallback){goal=fallback.point;holdGoal=fallback.point;p.intent=fallback.intent;}
      if(!this.diagnostics.staticRoles){
        const position=this.chooseDefensePosition(p,home,allies,holdGoal,goal,p.intent,response,sharedRouteTo,territoryRisk,territoryTrade);
        if(position){
          const prevChoice=p.tacticalChoice;
          goal=position.point;scoredWatch=position.watch;p.intent=position.intent;
          windowHold=position.point===tactical.mid.window.hold;
          const keepUntil=prevChoice?.phase==='defense'&&prevChoice.key===position.key&&this.time<prevChoice.until
            ?Math.max(prevChoice.until,this.time+2.6)
            :this.time+4.2+prefs.deliberation*2.4;
          this.replaceTacticalChoice(p,{key:position.key,phase:'defense',point:position.point,until:keepUntil,revision:p.evidenceRevision??0});
        }
      }
    }
    if(!seen.length){
      const coordinated=this.attackLurkGoal(p,allies,sharedRouteTo)??this.regroupGoal(p,allies)??this.executeGoal(p,allies,sharedRouteTo);
      const keepActiveLineup=openingLineup||(!!p.smokeLineupGoal&&!!p.smokeLineupId&&!executing&&!memoryFresh);
      if(coordinated&&!keepActiveLineup){goal=coordinated;p.smokeLineupGoal=undefined;}
    }
    const isRecoveringBomb=p.attacking&&this.bomb.status==='dropped'&&p.intent==='Recover the dropped device';
    const objectiveUrgent=this.bomb.status==='planted'?(p.attacking?this.perceivedBombRemaining(p).remaining<6:this.perceivedBombRemaining(p).remaining<(defuseAssignment?.seconds??(p.kit?5:10))+4)
      :p.attacking&&(this.remaining<12||!!plantPlan&&this.remaining<plantPlan.seconds+8||(isRecoveringBomb&&(this.remaining<45||this.time-p.damageAt>2.2&&!seen.length)));
    const approachPoint=p.path[0]??goal;
    const uncheckedUncertainty=this.routeUncertaintyAt(p,approachPoint);
    const nearestChoke=Math.min(...this.tactics.chokes.map(c=>distance(p,c.center)));
    const chokeThreat=clamp(1-nearestChoke/18,0,1)*.28;
    const routeBeliefs=beliefs.filter(c=>c.age<8&&distance(c,approachPoint)<18);
    const contactAge=Math.max(0,this.time-p.contactAt);
    const directContactThreat=relevant?relevant.certainty*Math.exp(-contactAge/7):0;
    const expectedThreat=clamp(Math.max(directContactThreat,...routeBeliefs.map(c=>c.certainty*.72),chokeThreat),0,1);
    const recoveryPressure=isRecoveringBomb?clamp((45-this.remaining)/33,0,1):0;
    p.approachContext={expectedThreat,timePressure:clamp(Math.max(sideBrief.travelUrgency,recoveryPressure,objectiveUrgent||(!!p.bombEscape&&plantedNow)?1:0),0,1),uncheckedUncertainty};
    // After a short recovery, an unengaged carrier advances cautiously instead of
    // refreshing a low-HP retreat forever from old reports.
    const targetActor=p.target&&seen.some(e=>e.id===p.target)?this.actors.find(a=>a.id===p.target&&a.hp>0):undefined;
    const duelCommit=targetActor?this.computeDuelCommitment(p,targetActor,seen.length,knownNearby):undefined;
    const duelOpen=!!p.target&&seen.some(e=>e.id===p.target)&&p.ammo>0&&p.reload===0;
    // Outnumbered repositioning needs a real trade first (shots fired or damage taken), and sees
    // the enemies rather than only remembering reports of them.
    const traded=p.engagementShots>0||this.time-p.damageAt<1.5;
    const outnumbered=(seen.length>1&&traded)||(!duelOpen&&knownNearby>2);
    const underFireFresh=this.time-(p.underFireAt??-100)<1.5&&!!p.underFireFrom;
    const pinnedUnderFire=underFireFresh&&((p.underFireCount??0)>=2||p.underFireKind==='hit');
    const directNearThreat=!!relevant&&relevant.age<1.2&&distance(p,relevant)<14&&this.map.sightline(p,relevant);
    const contestingDefuse=this.canSpamBombSmoke(p)||this.shouldMeleeBombDefuse(p);
    const coverEval=evaluateCombatCoverTradeoff({
      hp:p.hp,ammo:p.ammo,reloading:p.reload>0,duelOpen,
      duelCommitScore:duelCommit?.score??0,seenCount:seen.length,knownNearby,
      underFireFresh,pinnedUnderFire,recentDamageAge:this.time-p.damageAt,directNearThreat,
      timePressure:p.approachContext.timePressure,contestingDefuse,postPlantDefending:plantedNow&&p.attacking,
      decision:p.decision,positioningSkill:this.skill(p,'positioning',p.skills.gameSense),
      outnumberedRisk:outnumRisk,postShotReposition:this.tVal(p,'postShotReposition'),
      engagementShots:p.engagementShots,lastShotAge:this.time-p.lastShot,acquiredAge:this.time-p.acquired,
    });
    const hasThreatPoint=Boolean((underFireFresh&&!duelOpen&&p.underFireFrom)||(memoryFresh&&p.contact));
    const contactScore=this.scoreContactPosition(p,duelOpen?1:0,relevant?.certainty??0,0,targetActor);
    const firstOpportunity=duelOpen&&p.engagementShots===0?Math.exp(-Math.max(0,this.time-p.acquired-p.reaction)/.85)*p.hp/100:0;
    const carrierMomentum=plantPlan&&!seen.length?(1-Math.exp(-Math.max(0,this.time-p.damageAt)/2))*Math.exp(-p.reload):0;
    const fightValue=coverEval.fightScore+.85*contactScore.fight+.72*firstOpportunity+.62*carrierMomentum;
    const resetValue=coverEval.coverScore+.65*contactScore.reset;
    const needCover=livingEnemies>0&&hasThreatPoint&&resetValue>fightValue;
    if(needCover && p.decision!=='save') {
      const threatPoint=(underFireFresh&&!duelOpen&&p.underFireFrom)||p.contact!;
      const mustReload=p.reload>0||p.ammo===0;
      const canStartReset=mustReload||!duelOpen||p.retreatUntil===0||this.time-p.retreatUntil>=2.0;
      const cover=canStartReset?this.map.findCover(p,threatPoint,allies.filter(a=>a!==p),p.profile?this.skill(p,'positioning',p.skills.gameSense):undefined,beliefs.filter(c=>c.certainty>.35),this.heatSampler(p.team)):undefined;
      const staysNearPostPlant=!p.attacking||this.bomb.status!=='planted'||!!cover&&distance(cover,this.bomb)<9;
      const coverRouteLen=duelOpen&&!mustReload&&cover?this.map.pathLength(p,cover):0;
      const reachableUnderFire=!duelOpen||mustReload||(!!cover&&distance(p,cover)<=6.2&&coverRouteLen<=6.4&&!this.map.sightline(cover,threatPoint));
      if(cover&&staysNearPostPlant&&reachableUnderFire){
        goal=cover;p.retreatUntil=this.time+(mustReload?1.35:duelOpen?clamp(coverRouteLen/LIVE_RUN_SPEED+.18,.45,.95):1.0);p.intent=mustReload?'Break sight before reloading':p.hp<38?'Low HP — break sight briefly':'Taking fire — seeking cover';
        if(p.profile){p.motor.coverChoices++;p.motor.coverExposureSum+=beliefs.filter(c=>c.certainty>.35&&this.map.sightline(c,cover)).length;}
        if(p.hp<62&&(p.engagementShots>=2||this.time-p.damageAt<.7)){
          const swingMate=allies
            .filter(a=>a!==p&&!a.bomb&&a.hp>=38&&a.ammo>=4&&!a.reload&&!a.target&&(!a.baitSwitch||this.time>=a.baitSwitch.until))
            .map(a=>({a,ev:this.scoreTradeCandidate(a,p,threatPoint,false)}))
            .filter(c=>c.ev.shouldRespond)
            .sort((a, b) => b.ev.score - a.ev.score)[0]?.a;
          if (swingMate) {
            swingMate.baitSwitch = {
              partnerId: p.id,
              point: { ...threatPoint },
              until: this.time + 2.1,
              role: "swing"
            };
            swingMate.nextThink = this.time;
          }
        }
      }
    } else if (!objectiveUrgent && !isRecoveringBomb && p.retreatUntil > this.time && p.goal) goal = p.goal;
    // One-and-done post-kill reposition micro tactic: after scoring a kill with enemies still alive,
    // continuously weigh repositioning to a fresh angle (>=4.2m off kill spot) before trade-swingers prefire it.
    if (!needCover && !seen.length && !p.target && !objectiveUrgent && !p.bomb && livingEnemies >= 1
      && p.decision !== 'save' && p.lastKillAt !== undefined && p.lastKillPoint
      && this.time - p.lastKillAt < 2.6 && this.time >= (p.postKillRepositionUntil ?? 0)
      && distance(p, p.lastKillPoint) < 3.0) {
      const repoTend = plantedNow && p.attacking ? this.tVal(p, 'postPlantReposition') : this.tVal(p, 'repositionFrequency');
      const wCat = LIVE_WEAPONS[p.weapon].category ?? 'pistol';
      const oneAndDoneWeapon = wCat === 'sniper' ? .36 : wCat === 'shotgun' || wCat === 'pistol' ? .26 : .10;
      const lowHpPull = p.hp < 55 ? .28 : 0;
      const multiKillStay = this.tVal(p, 'duelInitiative') * .38 + (p.hp >= 80 && wCat === 'rifle' ? .18 : 0);
      if (repoTend * .68 + oneAndDoneWeapon + lowHpPull > multiKillStay + .12) {
        const threatRef = p.contact ?? this.map.definition.spawns[p.attacking ? 'defenders' : 'attackers'];
        const freshCover = this.map.findCover(p, threatRef, allies.filter(a => a !== p),
          this.skill(p, 'positioning', p.skills.gameSense), beliefs.filter(c => c.certainty > .35), this.heatSampler(p.team));
        if (freshCover && distance(freshCover, p.lastKillPoint) >= 4.2 && distance(p, freshCover) <= 13
          && (!plantedNow || !p.attacking || distance(freshCover, this.bomb) < 16)) {
          goal = freshCover;
          p.postKillRepositionUntil = this.time + 2.8;
          p.retreatUntil = Math.max(p.retreatUntil, this.time + 1.15);
          p.intent = 'One-and-done reposition off kill angle before enemy trade swing';
        }
      }
    }
    if (!plantedNow && !objectiveUrgent && (openingLineup || !!p.smokeLineupId || p.attacking && !executing) && !seen.length && !p.target && p.smokeLineupGoal) {
      goal = p.smokeLineupGoal;
      p.intent = `Setting up a smoke at ${this.map.callout(p.smokeLineupGoal)}`;
    }
    if (!(this.bomb.status === "planted" && !p.attacking && p.id === defuseAssignment?.id && livingEnemies === 0) && !objectiveUrgent && !p.bomb && !p.channel && !seen.length && !p.utilityPreparation && !this.duelCommitted(p) && p.retreatUntil <= this.time) {
      const scavengeValue=(item:FpsPoint,value:number)=>{
        const route=this.map.pathLength(p,item);
        const fire=this.activeFireAt(item,.5);
        const burnSeconds=fire&&this.observablePoint(p,fire)?Math.max(0,Math.min(2.5,fire.expires-this.time-route/LIVE_RUN_SPEED)):0;
        const fireCost=burnSeconds*4*(1+Math.max(0,1-p.hp/100));
        const scavBelief=this.tacticalBeliefFor(p);
        const danger=livePositionDangerWeighted(this.map,item,liveThreatWeights(scavBelief.pockets,item)).danger;
        // P13: the objective clock (lateness is costly: past the slack the round is lost) and, for planted attackers,
        // the walk away from the device they guard. These replace the post-plant distance gate.
        const late=this.objectiveLateness(p,item)*10;
        const guard=this.bomb.status==='planted'&&p.attacking?Math.max(0,distance(item,this.bomb)-8)*.25:0;
        return value-route*(p.decision==='save'?.9:.28)-danger*(p.decision==='save'?3:1.2)-Math.exp(-Math.max(0,this.time-p.damageAt)/2)*4-fireCost-late-guard;
      };
      const reservedStock = this.droppedUtility.filter((w) => w.reservedFor === p.id && distance(p, w) < 16 && canCarryLiveUtility(p, w.kind) && (!executing || this.time >= (w.airUntil ?? 0))).sort((a, b) => distance(p, a) - distance(p, b))[0];
      const looseStock = !memoryFresh && !executing && !p.smokeLineupGoal && p.flash + p.smoke + p.incendiary + p.he < 3 ? this.droppedUtility.filter((w) => !w.reservedFor && distance(p, w) < (this.liveElapsed < 12 ? 10 : 11) && canCarryLiveUtility(p, w.kind) && this.map.sightline(p, w)).sort((a, b) => distance(p, a) - distance(p, b))[0] : undefined;
      const stock = reservedStock ?? looseStock;
      if (stock && scavengeValue(stock,reservedStock?5:2.5)>0) {
        goal = stock;
        p.intent = reservedStock ? "Pick up teammate-staged utility at throw spot" : "Collect dropped utility for late-round fights";
      } else if (!memoryFresh && !p.holsteredPrimary && !p.smokeLineupGoal) {
        const tier = LIVE_WEAPON_TIERS;
        const sideW = p.sidearmLoadout?.weapon;
        // Recovery is scored over every dropped weapon the player can see (Wave 3, P12 step 4): no distance or
        // post-plant gates. Value: the upgrade, the team's need (an AWP when nobody has one) and the player's
        // scavenging tendency; costs: route, danger, fire and recent damage (scavengeValue), the execute's tempo,
        // and after a plant the attackers' distance from the device or the defenders' fight for the clock.
        const teamHasSniper = allies.some((a) => a !== p && LIVE_WEAPONS[a.weapon].category === "sniper");
        const recoveryValue = (w: (typeof this.droppedWeapons)[number]) => {
          const pistolBackup = LIVE_WEAPONS[w.weapon].category === "pistol" && LIVE_WEAPONS[p.weapon].category !== "pistol";
          let value = pistolBackup ? 1 : 2 + (tier[w.weapon] - tier[p.weapon]) * .8;
          value += (this.tVal(p, "weaponScavenge") - .5) * 2 + (w.reservedFor === p.id ? 2 : 0);
          if (LIVE_WEAPONS[w.weapon].category === "sniper" && !teamHasSniper) value += .8;
          const route = this.map.pathLength(p, w);
          if (executing) value -= Math.min(6, route * .3);
          // The planted attackers' walk from the device and every side's clock are priced in scavengeValue.
          if (this.bomb.status === "planted" && !p.attacking && livingEnemies > 0) value -= pistolBackup || LIVE_WEAPONS[p.weapon].category !== "pistol" ? 3 : 1;
          return scavengeValue(w, value);
        };
        const upgrade = this.droppedWeapons.filter((w) => w.ammo + w.reserve > 0 && (!w.reservedFor || w.reservedFor === p.id) && !(w.droppedBy === p.id && this.time - (w.at ?? 0) < 2.5) && (tier[w.weapon] > tier[p.weapon] || LIVE_WEAPONS[p.weapon].category !== "pistol" && LIVE_WEAPONS[w.weapon].category === "pistol" && !!sideW && tier[w.weapon] > tier[sideW]) && this.map.sightline(p, w))
          .map((w) => ({ w, v: recoveryValue(w) })).filter((c) => c.v > 0).sort((a, b) => b.v - a.v || distance(p, a.w) - distance(p, b.w))[0]?.w;
        if (upgrade) {
          goal = {
            x: upgrade.x,
            z: upgrade.z,
            level: upgrade.level
          };
          p.intent = upgrade.reservedFor === p.id ? "Catch teammate-dropped weapon" : `Scavenge dropped ${LIVE_WEAPONS[upgrade.weapon].name}`;
        }
      }
    }
    if (objectiveUrgent) {
      p.retreatUntil = 0;
      p.peek = undefined;
      this.movementLearner(p.team)?.close(p.id);
      p.clearUntil = 0;
    }
    if (!this.diagnostics.staticRoles && this.bomb.status === "carried" && this.liveElapsed < 7.5 && !p.bomb && !p.smokeLineupId && !seen.length && !p.target && !p.utilityPreparation && !allies.some((a) => a.bomb && a.channel > 0)) {
      const peekPoint = this.tactics.mid.control;
      const midSmokeSettingUp = allies.some((a) => {
        if (a.smokeLineupId) {
          const l = this.roundSmokes.find((s) => s.id === a.smokeLineupId);
          return l?.site === "Mid";
        }
        return a.utilityPreparation?.kind === "smoke" && this.map.intelArea(a.utilityPreparation.target) === "Mid";
      });
      const openPeekDrive = this.tVal(p, "earlyAggression") * .5 + this.tVal(p, "openingPick") * .5
        + (this.skill(p, "peeking", p.skills.mechanics) - this.skill(p, "positioning", p.skills.gameSense)) * .22
        - (this.tVal(p, "exposureMinimization") - .5) * .28;
      if (!midSmokeSettingUp && allies.filter((a) => !a.bomb && !a.smokeLineupId).slice().sort((a, b) => distance(a, peekPoint) - distance(b, peekPoint))[0] === p && (LIVE_WEAPONS[p.weapon].category === "sniper" && this.tVal(p, "aggressiveAWP") >= .54 || openPeekDrive >= .62)) {
        p.watchPoint = { ...peekPoint };
        p.intent = "Spawn-timed opening peek";
      }
    }
    if (allies.length === 1 && livingEnemies >= 2 && !p.bombEscape && !objectiveUrgent && !p.target && p.decision !== "save") {
      const distinctThreats: FpsPoint[] = [];
      for (const b of beliefs.filter((c) => c.age < 10 && c.certainty > .35).sort((a, b) => a.age - b.age || b.certainty - a.certainty)) if (!distinctThreats.some((t) => distance(t, b) < 4)) distinctThreats.push(b);
      if (distinctThreats.length >= 2) {
        const tac = this.tactics;
        const coverIso = this.map.findCover(p, distinctThreats[1], [], this.skill(p, "positioning", p.skills.gameSense), [], sharedHeatAt);
        const candidates = [
          ...tac.A.holds,
          ...tac.B.holds,
          ...tac.A.entries,
          ...tac.B.entries,
          ...tac.A.postPlant,
          ...tac.B.postPlant,
          ...coverIso ? [coverIso] : []
        ];
        const iso = selectClutchIsolationPoint(p, distinctThreats, candidates, this.map);
        if (iso) {
          goal = iso.point;
          p.watchPoint = { ...iso.watch };
          p.intent = "Clutch isolation — force 1v1 angle";
        }
      }
    }
    if (livingEnemies > 0 && ((p.approachContext?.expectedThreat??0) > .12 || (p.approachContext?.uncheckedUncertainty??0) > .18) && !p.smokeLineupId && this.duty(p) === "entry" && p.attacking && !p.target && !p.bomb && this.time >= p.nextPeek && (distance(p, primary) < 28 || this.tactics[this.site].entries.some((e) => distance(p, e) < 12))) {
      const tactical = this.tactics;
      const lookAhead = liveRouteLookAhead(p, p.path) ?? goal;
      const dynamicAngles = p.path.length ? this.map.clearAngles(p, lookAhead) : [];
      const tacticalAngles = [...tactical[this.site].holds, ...tactical[this.site].entries].slice(0, 5).map((pt, idx) => ({
        id: `${this.site}-clear-${idx}`,
        point: pt,
        label: this.map.callout(pt)
      }));
      const uncleared = [...dynamicAngles.map((a) => ({
        id: a.id,
        point: a.point,
        label: this.map.callout(a.point)
      })), ...tacticalAngles].find((c) => !this.angleChecked(p, c.id, c.point) && distance(p, c.point) < 18 && this.map.sightline(p, c.point));
      if (uncleared) {
        p.cleared.set(uncleared.id, this.time);
        p.clearPoint = uncleared.point;
        p.clearUntil = this.time + .35;
        p.aimFocus = {
          point: { ...uncleared.point },
          source: "clear",
          until: p.clearUntil + .5,
          from: {
            x: p.x,
            z: p.z
          }
        };
        p.intent = `Check and clear ${uncleared.label}`;
        p.action = "Clearing an angle";
      }
    }
    if (this.duty(p) === "entry" && p.attacking && seen.some((t) => t.blinded > .2)) {
      p.decision = "pressure";
      this.syncTradePartner(p, seen.find((t) => t.blinded > .2) ?? p, "They're blind — swinging wide, trade for me bro!");
    }
    if (livingEnemies > 0 && !p.target && !memoryFresh && !p.watchPoint) {
      const inferred = this.inferRemainingOpponentLocations(p, allies)[0];
      if (inferred && distance(p, inferred.point) > 3) p.watchPoint = { ...inferred.point };
    }
    if (p.perchGoal && distance(goal, p.perchGoal.top) > .85 && !p.perchGoal.approaches.some((a) => distance(goal, a) < .6)) p.perchGoal = undefined;
    const perchedOnTarget = !!p.perchGoal && distance(goal, p.perchGoal.top) < .85 && this.isOnPerch(p, p.perchGoal);
    if (!perchedOnTarget) goal = this.map.safePoint(goal);
    if (!objectiveUrgent && !this.stickingFinalDefuse(p, allies)) {
      const goalFire = this.activeFireAt(goal, .45);
      if (goalFire) goal = this.escapeFirePoint(p, goalFire, goal);
    }
    if (p.tradeSwing && (this.time >= p.tradeSwing.until || p.hp < 20)) p.tradeSwing = undefined;
    if (p.tradeContext && this.time > p.tradeContext.until) p.tradeContext = undefined;
    if (p.punishWindow && this.time >= p.punishWindow.until) p.punishWindow = undefined;
    if (!objectiveUrgent && !p.bomb && !seen.length && !p.tradeSwing && livingEnemies > 0) {
      const fadeStage = findExpiringBarrierStage(p, goal, p.knownSmokes, this.fires, this.time);
      if (fadeStage && distance(p, fadeStage.point) < 6.5) {
        goal = this.map.safePoint(fadeStage.point);
        p.intent = fadeStage.kind === "smoke" ? "Pre-stage on expiring smoke edge — swing the fade tick" : "Pre-stage behind fading molly — push as flames drop";
        if (fadeStage.expiresAt - this.time <= .45) p.nextThink = Math.min(p.nextThink, fadeStage.expiresAt + LIVE_FPS_STEP);
      }
    }
    const canTrade = this.bomb.status === "planted" && !p.attacking ? p.channel === 0 && p.id !== defuseAssignment?.id : !objectiveUrgent;
    const tradeSwing = p.tradeSwing && this.time >= p.tradeSwing.at && (!p.peek || p.peek.back) && !p.target && !seen.length && livingEnemies > 0 && canTrade && !p.bomb ? p.tradeSwing : undefined;
    const audioPunish = !tradeSwing && !p.target && !seen.length && !objectiveUrgent && !p.bomb && p.punishWindow && this.time >= p.punishWindow.at && this.time < p.punishWindow.until && !p.peek ? p.punishWindow : undefined;
    if (audioPunish) {
      const out = this.map.findPeek(p, audioPunish.point);
      p.contact = { ...audioPunish.point };
      p.contactAt = this.time;
      p.decision = "pressure";
      p.intent = audioPunish.reason;
      p.action = "Timing punish";
      if (out) {
        const style = this.tVal(p, "crouchPeek") > .62 ? "crouch-swing" : "ferrari";
        p.peek = {
          home: {
            x: p.x,
            z: p.z,
            level: p.level
          },
          out,
          back: false,
          until: this.time + 1.8,
          pause: 0,
          style,
          pumps: 0,
          prefired: 0
        };
      } else goal = this.map.safePoint(audioPunish.point);
    }
    if (p.baitSwitch && this.time >= p.baitSwitch.until) p.baitSwitch = undefined;
    if (!tradeSwing && !p.target && !seen.length && !p.bomb && !objectiveUrgent && p.decision !== "save" && p.hp >= 34 && p.ammo >= 4 && !p.reload && livingEnemies > 0) {
      const activeBait = p.baitSwitch?.role === "swing" ? p.baitSwitch : undefined;
      const fightingPartner = !activeBait ? allies.filter((mate) => mate !== p && mate.engagementShots >= 1 && this.time - mate.lastShot < .75 && (mate.aimPoint || mate.contact) && !allies.some((a) => a !== p && a.tradeContext?.victim === mate.id && this.time < a.tradeContext.until)).map((mate) => {
        const pt = (mate.aimPoint ?? mate.contact)!;
        return {
          mate,
          pt,
          ev: this.scoreTradeCandidate(p, mate, pt, false)
        };
      }).filter((c) => c.ev.shouldRespond).sort((a, b) => b.ev.score - a.ev.score)[0]?.mate : undefined;
      const contactPt = activeBait ? activeBait.point : fightingPartner ? fightingPartner.aimPoint ?? fightingPartner.contact : undefined;
      if (contactPt && distance(p, contactPt) < (this.map.sightline(p, contactPt) ? 46 : 34)) {
        p.contact = { ...contactPt };
        p.contactAt = this.time;
        p.decision = "pressure";
        p.retreatUntil = 0;
        p.aimFocus = {
          point: { ...contactPt },
          source: "contact",
          until: this.time + 1.6,
          from: {
            x: p.x,
            z: p.z
          }
        };
        p.watchPoint = { ...contactPt };
        if (!this.shouldTurnFromFlash(p)) this.turn(p, heading(p, contactPt));
        if (p.equipped !== p.weapon && p.weaponReady === 0 && p.reload === 0) this.equip(p, p.weapon);
        const swingTargetId = activeBait ? activeBait.partnerId : fightingPartner!.id;
        p.tradeContext = {
          point: { ...contactPt },
          until: this.time + 2.2,
          victim: swingTargetId
        };
        const swingOut = this.map.findPeek(p, contactPt);
        p.peek = undefined;
        goal = this.map.sightline(p, contactPt) ? {
          x: p.x,
          z: p.z,
          level: p.level
        } : swingOut ?? this.map.safePoint(contactPt);
        p.intent = activeBait ? "Bait-and-switch crossfire swing" : "Double-swing off teammate contact";
        p.action = "Trading";
        if (activeBait) p.baitSwitch = undefined;
      } else if (p.tradeContext && this.time < p.tradeContext.until && p.goal) {
        const ctxPt = p.tradeContext.point;
        const canSeeCtx = this.map.sightline(p, ctxPt);
        const enemyNearCtx = beliefs.some(e=>e.age<2.5&&e.certainty>.35&&distance(e,ctxPt)<7.5);
        // Never stay pinned staring at an already-cleared trade spot after the enemy died or rotated away.
        if (canSeeCtx && !enemyNearCtx && this.time > p.tradeContext.until - 1.65) {
          p.tradeContext = undefined;
        } else {
          p.watchPoint = { ...ctxPt };
          goal = canSeeCtx ? { x: p.x, z: p.z, level: p.level } : p.goal;
          p.intent = "Hold active trade swing onto teammate contact";
        }
      }
    }
    if (tradeSwing) {
      p.contact = { ...tradeSwing.point };
      p.contactAt = this.time;
      p.decision = "pressure";
      p.retreatUntil = 0;
      p.aimFocus = {
        point: { ...tradeSwing.point },
        source: "contact",
        until: this.time + 1.8,
        from: {
          x: p.x,
          z: p.z
        }
      };
      p.watchPoint = { ...tradeSwing.point };
      if (!this.shouldTurnFromFlash(p)) this.turn(p, heading(p, tradeSwing.point));
      if (p.equipped !== p.weapon && p.weaponReady === 0 && p.reload === 0) this.equip(p, p.weapon);
      p.tradeContext = {
        point: { ...tradeSwing.point },
        until: this.time + 2.8,
        victim: tradeSwing.victim
      };
      if (p.utilityPreparation) this.cancelUtilityPreparation(p);
      if (p.smokeLineupId) this.clearSmokeLineup(p);
      p.smokeLineupGoal = undefined;
      if (this.map.sightline(p, tradeSwing.point)) {
        p.peek = undefined;
        goal = {
          x: p.x,
          z: p.z,
          level: p.level
        };
        p.tradeSwing = undefined;
        p.intent = "Hold crossfire onto the called position to trade";
        p.action = "Trading";
      } else {
        const out = tradeSwing.take ? undefined : this.map.findPeek(p, tradeSwing.point);
        p.nextPeek = this.time + 2.2;
        if (out) p.tradeSwing = undefined;
        if (out) {
          const style = distance(p, out) <= 2.2 && distance(p, tradeSwing.point) <= 5 && this.tVal(p, "crouchPeek") > this.tVal(p, "wideSwing") + .15 ? "crouch-swing" : "ferrari";
          p.peek = {
            home: {
              x: p.x,
              z: p.z,
              level: p.level
            },
            out,
            back: false,
            until: this.time + 2.4,
            pause: 0,
            style,
            pumps: 0,
            prefired: 0
          };
          p.intent = "Swing the called position to trade";
          p.action = "Trading";
        } else if (distance(p, tradeSwing.via) > 1.2) {
          let take = tradeSwing.take ?? this.map.safePoint(tradeSwing.via);
          if (!tradeSwing.take) for (let t = .25; t < 1; t += .25) {
            const q = this.map.safePoint({
              x: p.x + (tradeSwing.via.x - p.x) * t,
              z: p.z + (tradeSwing.via.z - p.z) * t,
              level: tradeSwing.via.level
            });
            if (this.map.sightline(q, tradeSwing.point)) {
              take = q;
              break;
            }
          }
          tradeSwing.take = take;
          goal = take;
          p.intent = "Swing the called position to trade";
          p.action = "Trading";
        } else if (!this.map.sightline(p, tradeSwing.point) && distance(p, tradeSwing.point) > 2.5) {
          goal = this.map.safePoint(tradeSwing.point);
          p.tradeSwing = undefined;
          p.intent = "Advance onto the called position to trade";
          p.action = "Trading";
        } else p.tradeSwing = undefined;
      }
    }
    const peekValue = this.scoreContactPosition(p, seen.length ? 1 : 0, relevant?.certainty ?? 0);
    const continueRouteValue = .53 + (objectiveUrgent ? .38 : 0) + (p.decision === "save" ? .54 : 0) + (perchedOnTarget ? .23 : 0);
    if (!tradeSwing && !p.peek && livingEnemies > 0 && p.contact && !this.map.sightline(p, p.contact) && peekValue.peek > Math.max(peekValue.reset, peekValue.fight, continueRouteValue)) {
      const out = this.map.findPeek(p, p.contact);
      p.nextPeek = this.time + 5;
      if (out) {
        const error = p.profile ? (this.executionRandom() * 2 - 1) * (.05 + (1 - this.skill(p, "peeking", 1)) * .7) : 0;
        const dx = out.x - p.x, dz = out.z - p.z, d = Math.hypot(dx, dz) || 1;
        if (p.profile) p.motor.peekError = Math.abs(error);
        const peekWeights: [FpsPeekMovementAction, number][] = [
          ["ferrari", Math.max(.08, this.tVal(p, "wideSwing") * (this.duty(p) === "entry" ? 1.35 : 1) * (p.speed > 2.4 ? 1.2 : .85))],
          ["crouch-swing", Math.max(.08, (this.tVal(p, "wideSwing") * .55 + this.tVal(p, "crouchPeek") * .65) * (this.duty(p) === "trade" ? 1.25 : 1))],
          ["shoulder", Math.max(.12, this.tVal(p, "jigglePeek") * (LIVE_WEAPONS[p.weapon].category === "sniper" ? 1.4 : 1))],
          ["double-pump", Math.max(.06, this.tVal(p, "jigglePeek") * .5 + this.tVal(p, "shoulderBait") * .6)],
          ["bait", Math.max(.06, this.tVal(p, "shoulderBait") * .8 + this.tVal(p, "distractionPeek") * .4)],
          ["fake", Math.max(.05, this.tVal(p, "fakePeek") * .9)]
        ];
        const totalPW = peekWeights.reduce((s, [, w]) => s + w, 0);
        let pRoll = this.executionRandom() * totalPW;
        const preferred: FpsPeekMovementAction = (peekWeights.find(([, w]) => (pRoll -= w) <= 0) ?? peekWeights[0])[0];
        const targetKey = `peek:${this.round}:${Math.round(p.contact.x * 2)}:${Math.round(p.contact.z * 2)}:${Math.round(this.time * 2)}`;
        const style: FpsPeekMovementAction = (this.movementLearner(p.team)?.choose(p.id, targetKey, p.team, fpsMovementContext("peek", distance(p, p.contact), p.hp), this.movementRandom, preferred) as FpsPeekMovementAction | undefined) ?? preferred;
        p.peek = {
          home: {
            x: p.x,
            z: p.z,
            level: p.level
          },
          out: p.profile ? this.map.safePoint({
            x: out.x + dx / d * error,
            z: out.z + dz / d * error,
            level: p.level
          }) : out,
          back: false,
          until: this.time + 3,
          pause: 0,
          style,
          pumps: 0,
          prefired: 0
        };
        if (style === "ferrari" || style === "crouch-swing") this.syncTradePartner(p, p.contact, "Trade for me bro, I'm swinging wide!");
      }
    }
    const tacticalMap = this.tactics, sitesMap = this.map.definition.sites;
    const nearGoalSite: "A" | "B" = distance(goal, sitesMap.A) < distance(goal, sitesMap.B) ? "A" : "B";
    const watchedSite = this.bomb.status === "planted" ? this.bomb.site ?? this.site : p.attacking ? nearGoalSite : nearGoalSite;
    const watchEntries: readonly FpsPoint[] = this.bomb.status === "planted"
      ? p.attacking
        ? [...tacticalMap[watchedSite].retakeEntrances, ...tacticalMap[watchedSite].retakeStaging, ...tacticalMap[watchedSite].entries, this.bomb]
        : [...tacticalMap[watchedSite].postPlant, ...tacticalMap[watchedSite].holds, this.bomb]
      : p.attacking
        ? [...tacticalMap[watchedSite].holds, ...tacticalMap[watchedSite].entries, ...tacticalMap.chokes.map((c) => c.center), tacticalMap.mid.control, tacticalMap.mid.window.hold, tacticalMap.mid.splits.A, tacticalMap.mid.splits.B]
        : [...tacticalMap[watchedSite].entries, tacticalMap.mid.control, ...tacticalMap.chokes.map((c) => c.center)];
    const watch = !this.diagnostics.staticRoles ? selectComplementaryWatchPoint({
      actor: {
        id: p.id,
        slot: p.slot,
        x: p.x,
        z: p.z,
        level: p.level,
        crouch: p.crouch,
        jumpY: p.jumpY,
        goal
      },
      site: watchedSite,
      entries: watchEntries,
      midSplit: tacticalMap.mid.splits[watchedSite],
      mates: allies.filter((a) => a !== p).map((a) => ({
        id: a.id,
        x: a.x,
        z: a.z,
        level: a.level,
        watchPoint: a.watchPoint
      })),
      beliefs,
      knownSmokes: LIVE_WEAPONS[p.weapon].category === "sniper" ? [] : p.knownSmokes,
      patterns: p.patterns,
      now: this.time,
      round: this.round,
      traits: {
        communication: team.chemistry.communication,
        teammateCover: this.tVal(p, "teammateCover"),
        informationReading: this.skill(p, "informationReading", p.skills.gameSense),
        awareness: this.skill(p, "awareness", p.skills.gameSense)
      }
    }, this.map) : this.rankGeneratedSpots(p, p.attacking ? this.bomb.status === "planted" ? tacticalMap[watchedSite].postPlant : tacticalMap[watchedSite].holds : this.bomb.status === "planted" ? tacticalMap[watchedSite].postPlant : tacticalMap[watchedSite].entries)[0];
    const watchVisibleFromActorOrGoal = (pt: FpsPoint) => {
      const ptEye = this.map.terrain.groundHeight(pt) + 1.55;
      const pEye = (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? 0);
      if (distance(p, pt) > 1.2 && this.map.sightline(p, pt, pEye, ptEye)) return true;
      const gEye = this.map.terrain.groundHeight(goal) + 1.55;
      return distance(goal, pt) > 1.2 && this.map.sightline(goal, pt, gEye, ptEye);
    };
    const projectDeepWatch = (raw: FpsPoint): FpsPoint | undefined => {
      const proj = this.resolveVisibleContactAim(p, raw);
      return proj && distance(p, proj) >= 3.0 ? proj : undefined;
    };
    if (!tradeSwing && !(p.tradeContext && this.time < p.tradeContext.until) && this.bomb.status !== "planted" && !(p.attacking && allies.some((a) => a.bomb && (a.channel > 0 || a.equipped === "bomb")))) {
      let chosenWatch = scoredWatch ?? watch;
      if (scoredWatch && !watchVisibleFromActorOrGoal(scoredWatch)) {
        chosenWatch = watchVisibleFromActorOrGoal(watch) ? watch : projectDeepWatch(scoredWatch) ?? watch;
      } else if (!watchVisibleFromActorOrGoal(chosenWatch)) {
        chosenWatch = projectDeepWatch(chosenWatch) ?? chosenWatch;
      }
      p.watchPoint = { ...chosenWatch };
    }
    if (windowHold) p.watchPoint = { ...tacticalMap.mid.window.watch };
    const aimingLineup = this.roundSmokes.find((l) => l.id === p.smokeLineupId);
    if (aimingLineup && distance(p, aimingLineup.position) < 1) p.watchPoint = { ...aimingLineup.target };
    if (livingEnemies > 0 && LIVE_WEAPONS[p.weapon].category === "sniper" && !seen.length && !objectiveUrgent && !p.smokeLineupId && !p.bomb && p.watchPoint) {
      const eyeY = (p.crouch ? 1.08 : 1.6) + p.jumpY;
      if (p.knownSmokes.some((s) => s.expires > this.time + 2 && liveSmokeOccludes(p, p.watchPoint!, eyeY, this.map.terrain.groundHeight(p.watchPoint!) + 1.4, s, this.time))) {
        const siteKey = watchedSite;
        const vantages = p.attacking ? [...tacticalMap[siteKey].postPlant, ...tacticalMap[siteKey].holds] : [...tacticalMap[siteKey].holds, ...tacticalMap[siteKey].entries];
        const watches = [...tacticalMap[siteKey].entries, ...tacticalMap[siteKey].holds];
        let bestPos, bestWatch;
        for (const v of vantages) {
          if (distance(p, v) < 1.5) continue;
          const openWatch = watches.find((w) => distance(v, w) > 4 && this.map.sightline(v, w, 1.6 + this.map.terrain.groundHeight(v), 1.5 + this.map.terrain.groundHeight(w)) && !p.knownSmokes.some((s) => s.expires > this.time + 2 && liveSmokeOccludes(v, w, 1.6 + this.map.terrain.groundHeight(v), 1.5 + this.map.terrain.groundHeight(w), s, this.time)));
          if (openWatch) {
            bestPos = v;
            bestWatch = openWatch;
            break;
          }
        }
        if (bestPos && bestWatch) {
          goal = bestPos;
          p.watchPoint = { ...bestWatch };
          p.intent = "Reposition AWP around smoke to open crossfire";
          p.action = "Repositioning AWP";
        }
      }
    }
    if (!p.target && !tradeSwing && !(p.tradeContext && this.time < p.tradeContext.until) && p.anticipation && p.anticipation.until > this.time && p.anticipation.confidence > .3) {
      const antWatch = this.resolveVisibleContactAim(p, p.anticipation) ?? p.anticipation;
      p.watchPoint = {
        x: antWatch.x,
        z: antWatch.z,
        level: antWatch.level
      };
      p.intent = p.anticipation.reason;
    }
    if (p.profile) {
      const pattern = knownFpsPattern(p.patterns, p, this.round);
      // Watch a previously shown hold when its recency-weighted evidence, read with the player's information reading,
      // outweighs the neutral value of the current watch (no skill gate).
      if (pattern && pattern.confidence * (.5 + this.skill(p, "informationReading", 0)) * 2 > .5 && this.map.sightline(p, pattern) && Math.abs(angle(heading(p, pattern) - heading(p, watch))) < .7) {
        p.watchPoint = {
          x: pattern.x,
          z: pattern.z
        };
        p.intent += " · prepare for a previously observed hold";
      }
    }
    if (safeZoneAnchor && distance(goal, this.bomb) < LIVE_C4_RULES.safeDistance) {
      goal = safeZoneAnchor;
      p.perchGoal = undefined;
    }
    if (utilityIntent && !tradeSwing) p.intent = utilityIntent;
    if (p.holdAnchor) {
      const sameHold = distance(goal, p.holdAnchor.origin) <= 1.6;
      const sameWatch = !!p.watchPoint && distance(p.watchPoint, p.holdAnchor.watch) <= 2;
      if (sameHold && sameWatch && !p.target && !p.channel && !tradeSwing) goal = { ...p.holdAnchor.point };
      else p.holdAnchor = undefined;
    }
    const finalOrder=this.informationOrders[p.team];
    if(!p.attacking&&finalOrder.responders.includes(p.id))this.acknowledge(p,finalOrder,goal);
    if(!p.attacking&&p.intent.startsWith('Outnumbered on ')&&distance(p,goal)>1&&this.time-(p.fallbackCallAt??-100)>8){
      p.fallbackCallAt=this.time;this.radio(p,`${p.intent}.`,true);
    }
    if(p.decision==='save'&&this.time-(p.saveCallAt??-100)>12){p.saveCallAt=this.time;this.headCue(p,'save');this.radio(p,distance(p,goal)>.8?'Saving — heading to cover with the weapon.':'Saving — holding cover with the weapon.',true);}
    this.postDecisionClaim(p, goal, defuseAssignment?.id);
    if (!followGoal || distance(goal, followGoal) > .1 || goal.level !== followGoal.level) p.follow = undefined;
    if (p.perchGoal && distance(goal, p.perchGoal.top) > .85 && !p.perchGoal.approaches.some((a) => distance(goal, a) < .6)) p.perchGoal = undefined;
    const cautious = memoryFresh && p.contact && (p.reload > 0 || p.hp < 55 || p.bomb || p.decision === "prepare" || knownNearby > 1);
    const evidence = cautious ? liveRouteEvidenceKey(beliefs) : "";
    const evidenceChanged = evidence !== p.routeEvidence && this.time - (p.routeUpdatedAt ?? -100) >= .8;
    if (p.perchGoal && distance(goal, p.perchGoal.top) < .85 && this.isOnPerch(p, p.perchGoal) && Math.abs(p.jumpY - p.perchGoal.height) < .12) {
      this.routeLearner(p.team)?.close(p, this.time);
      p.goal = { ...p.perchGoal.top };
      p.path = [];
      p.stuckFor = 0;
      p.routeEvidence = evidence;
      p.routeUpdatedAt = this.time;
      return;
    }
    const perchedUnder = this.perchUnder(p);
    const fireThreats = this.fires.filter((f) => f.expires > this.time);
    const learner = this.routeLearner(p.team);
    if (!perchedUnder && learner && !fireThreats.length && this.phase === "live" && !p.smokeLineupId && !objectiveUrgent && !p.target && !p.channel && !p.peek && p.clearUntil <= this.time && p.retreatUntil <= this.time && distance(p, goal) > 4) {
      if (p.stuckFor > 1.5) learner.close(p, this.time);
      const learned = learner.route({
        actor: p,
        goal,
        remaining: this.bomb.status === "planted" ? this.perceivedBombRemaining(p).remaining : this.remaining,
        planted: this.bomb.status === "planted",
        time: this.time,
        beliefs,
        allies: allies.filter((a) => a !== p),
        caution: cautious ? this.skill(p, "positioning", p.skills.gameSense) : 0,
        evidence
      }, this.learningRandom, this.learningPlansRemaining > 0);
      if (learned) {
        if (!learned.retained) this.learningPlansRemaining--;
        p.goal = { ...goal };
        if (!learned.retained || !p.path.length) {
          p.path = liveCoverRoute(p,learned.choice.path,this.map,this.skill(p,'positioning',p.skills.gameSense)*(.35+this.tVal(p,'exposureMinimization')*.65),this.map.definition.spawns[p.attacking?'defenders':'attackers'],Math.sin(p.slot*2.399+this.round*.31));
          p.stuckFor = 0;
        }
        p.routeEvidence = evidence;
        p.routeUpdatedAt = this.time;
        if (learned.exploring) p.intent += " · trying another approach";
        return;
      }
    }
    this.routeLearner(p.team)?.close(p, this.time);
    const fireOnPath = fireThreats.length > 0 && p.path.some((w) => !!this.activeFireAt(w, .35));
    const goalOnAnotherFloor = (p.level ?? "street") !== (goal.level ?? "street");
    if (!p.goal || (p.goal.level ?? "street") !== (goal.level ?? "street") || distance(p.goal, goal) > 1
      || !p.path.length && (goalOnAnotherFloor || distance(p, goal) > .8) || p.stuckFor > 1.5 || evidenceChanged || fireOnPath) {
      const threats = cautious ? beliefs.filter((c) => c.certainty > .35 && c.radius < 16) : [];
      const baseThreats: FpsPoint[] = threats.length ? threats : cautious && p.contact ? [p.contact] : [];
      const combinedThreats = fireThreats.length ? [...baseThreats, ...fireThreats] : baseThreats;
      const baseCaution = this.skill(p, "positioning", p.skills.gameSense);
      p.goal = goal;
      p.path = this.routeGoalPath(p, goal, combinedThreats, fireThreats.length ? Math.max(.85, baseCaution) : baseCaution);
      p.stuckFor = 0;
      p.routeEvidence = evidence;
      p.routeUpdatedAt = this.time;
    }
    } finally { this.recordFollowEnd(p,previousFollow); this.announceGoal(p); }
  }
  /** A follow that decide() did not renew ends for a recorded reason. */
  private recordFollowEnd(p:Actor,previousFollow:Actor['follow']) {
    if(!previousFollow||p.follow?.id===previousFollow.id||p.hp<=0)return;
    const lead=this.actors.find(a=>a.id===previousFollow.id);
    p.commitmentEnd={kind:'follow',at:this.time,reason:!lead||lead.hp<=0?'target-lost':this.time>=previousFollow.until?'overdue':p.stuckFor>=1.5?'stall':'outscored'};
  }
  /** A cleared angle counts as checked until an enemy the player could not account for could have reached it:
   *  the nearest edge of a believed position at running speed, at most 20 s with no belief (P11). Lapsed clears are dropped. */
  private angleChecked(p:Actor,id:string,point:FpsPoint):boolean {
    const at=p.cleared.get(id);
    if(at===undefined)return false;
    let reach=20;
    for(const b of liveIntelBeliefs(p.intel,this.time))reach=Math.min(reach,Math.max(0,distance(b,point)-b.radius)/LIVE_RUN_SPEED);
    if(this.time-at<Math.max(2,reach))return true;
    p.cleared.delete(id);
    return false;
  }
  private isOnPerch(p:FpsPoint,perch:LiveJumpablePerch):boolean  {
    return p.x >= perch.minX - .35 * .85 && p.x <= perch.maxX + .35 * .85 && p.z >= perch.minZ - .35 * .85 && p.z <= perch.maxZ + .35 * .85;
  }
  private perchUnder(p:Actor):LiveJumpablePerch|undefined  {
    if (p.jump || p.jumpY <= this.map.terrain.groundHeight(p) + .12) return undefined;
    return this.map.jumpablePerches.find((perch) => Math.abs(p.jumpY - perch.height) < .12 && this.isOnPerch(p, perch));
  }
  private postDecisionClaim(p:Actor,goal:FpsPoint,defuserId?:string):void  {
    let kind: LiveBlackboardKind = p.attacking ? "entry_space" : "hold_lane";
    let key = p.probeGoal ?? `${kind}:${Math.round(goal.x / 4)}:${Math.round(goal.z / 4)}`;
    let priority = 1;
    if (this.bomb.status === "planted") {
      if (!p.attacking) {
        const isDefuser = p.id === defuserId;
        kind = isDefuser ? "defuse_bomb" : "cover_defuser";
        key = isDefuser ? "bomb" : p.tacticalChoice?.key ?? `retake:${Math.round(goal.x / 4)}:${Math.round(goal.z / 4)}`;
        priority = isDefuser ? 3 : 2;
      } else {
        kind = "cover_plant";
        key = `post:${p.role}:${Math.round(goal.x / 4)}:${Math.round(goal.z / 4)}`;
        priority = p.id === this.postPlantPlanterId ? 3 : 2;
      }
    } else if (p.attacking) {
      kind = this.duty(p) === "lurker" ? "lurk_cut" : p.decision === "probe" ? "probe_lane" : this.duty(p) === "trade" ? "trade_follow" : "entry_space";
      priority = p.bomb ? 3 : this.duty(p) === "entry" ? 2 : 1;
    }
    postBlackboardClaim(this.teamBlackboard(p.team), {
      actorId: p.id,
      kind,
      key,
      point: goal,
      until: this.time + 2.8,
      priority
    }, this.time, kind === "defuse_bomb");
  }
  private routeGoalPath(p:Actor,goal:FpsPoint,threats:readonly FpsPoint[]=[],caution=0):FpsPoint[]  {
    const heat = this.heatSampler(p.team);
    const preference=Math.sin(p.slot*2.399+this.round*.31);
    const hugging=clamp(caution*(.35+this.tVal(p,'exposureMinimization')*.65),0,1);
    const refine=(from:FpsPoint,path:FpsPoint[])=>liveCoverRoute(from,path,this.map,hugging,this.map.definition.spawns[p.attacking?'defenders':'attackers'],preference);
    const perched = this.perchUnder(p);
    if (perched) {
      const exit = perched.approaches.slice().sort((a, b) => distance(a, goal) - distance(b, goal))[0];
      if (exit) return [exit, ...refine(exit,this.map.findPath(exit, goal, threats, caution, heat))];
    }
    return refine(p,this.map.findPath(p, goal, threats, caution, heat));
  }
  /**
   * Take a perch over the ground spot when it is worth more (P3 step 5, replacing a slot rotation): danger where the
   * body stands, range fit to the watched point and the walk, plus retention of a perch already held, a lean for an
   * improvising player and a small per-round draw.
   */
  private perchBeatsGround(p:Actor,perch:LiveJumpablePerch,ground:FpsPoint,watch:FpsPoint,retained:boolean):boolean {
    const advantage=this.rangeAdvantage(p);
    const perchValue=-this.threatDanger(p,perch.top,false,perch.height)+advantage(distance(perch.top,watch))*.8
      -this.map.pathLength(p,perch.approach??perch.top)/30+(retained?.3:0)+(p.decision==='improvise'?.2:0)
      +(fpsEpisodeUniform(fpsEpisodeHash(this.round,p.id),`perch:${perch.id}`)-.5)*.3;
    const groundValue=-this.threatDanger(p,ground,false,this.map.terrain.groundHeight(ground))+advantage(distance(ground,watch))*.8
      -this.map.pathLength(p,ground)/30;
    return perchValue>groundValue;
  }
  private selectPerchForHold(p:Actor,watchPoint:FpsPoint,allies:readonly Actor[],preferred?:LiveJumpablePerch):LiveJumpablePerch|undefined  {
    const recentDeaths = (p.recentDeathSpots ?? []).filter((d) => this.round - d.round <= 3);
    // Both measured where the body would stand: the watched point itself and the perch's top (P8.1), against the
    // team's lawful threat pockets (P4).
    const watchDanger = this.threatDanger(p, watchPoint, false, this.map.terrain.groundHeight(watchPoint));
    const prePlantDefend = !p.attacking && this.bomb.status !== "planted";
    const valid = (perch: LiveJumpablePerch) => distance(perch.top, watchPoint) < 16
      && (!prePlantDefend || distance(perch.top, watchPoint) >= 5)
      && this.threatDanger(p, perch.top, false, perch.height) <= watchDanger + .08
      && !this.activeFireAt(perch.top, .5)
      && !recentDeaths.some((d) => distance(d, perch.top) < 3.5)
      && !allies.some((a) => a !== p && (a.perchGoal?.id === perch.id || distance(a, perch.top) < 1.35))
      && this.map.sightline(perch.top, watchPoint, perch.height + 1.55, this.map.terrain.groundHeight(watchPoint) + 1.2);
    if (preferred && valid(preferred)) return preferred;
    const candidates = this.map.jumpablePerches.filter(valid);
    if (!candidates.length) return undefined;
    // Scored, not rotated (P8.1): the perch's own danger where the body stands, how well its range to the watched
    // point suits the weapon, the walk there, and the player's taste for forward positions.
    const forward = this.tVal(p, "forwardPositioning");
    const advantage = this.rangeAdvantage(p);
    const score = (perch: LiveJumpablePerch) => -this.threatDanger(p, perch.top, false, perch.height)
      + advantage(distance(perch.top, watchPoint)) * .8
      - this.map.pathLength(p, perch.approach ?? perch.top) / 30
      + forward * (1 - distance(perch.top, watchPoint) / 16) * .4;
    let best = candidates[0], bestScore = -Infinity;
    for (const perch of candidates) { const v = score(perch); if (v > bestScore + 1e-9) { best = perch; bestScore = v; } }
    return best;
  }
  private heardBombDefuseActive(p:Actor):boolean  {
    return p.attacking && this.bomb.status === "planted" && this.time - (p.heardDefuseAt ?? -100) < 4.5 && distance(p, this.bomb) < 28;
  }
  private activeBombSmoke(p:Actor):LiveSmoke|undefined  {
    if (!this.heardBombDefuseActive(p) || distance(p, this.bomb) > 32) return undefined;
    const smoke = this.smokes.find((s) => s.expires > this.time && distance(s, this.bomb) < s.radius + 1.5);
    if (smoke) {
      const existing = p.knownSmokes.find((s) => s.id === smoke.id);
      if (existing) Object.assign(existing, smoke);
      else p.knownSmokes.push({ ...smoke });
      return smoke;
    }
    return p.knownSmokes.find((s) => s.expires > this.time && distance(s, this.bomb) < s.radius + 1.5);
  }
  private hasClearBombSpamLine(p:Actor):boolean  {
    const from = {
      x: p.x,
      y: (p.crouch ? 1.08 : 1.6) + p.jumpY,
      z: p.z
    }, to = {
      x: this.bomb.x,
      y: this.map.terrain.groundHeight(this.bomb) + .52,
      z: this.bomb.z
    };
    return !this.map.wallIntersections(from, to).some((h) => !h.wall.bulletPenetration);
  }
  private shouldMeleeBombDefuse(p:Actor):boolean  {
    if (!this.heardBombDefuseActive(p)) return false;
    const d = distance(p, this.bomb), cat = LIVE_WEAPONS[p.weapon].category;
    if (d > 12) return false;
    const bombSmoked = !!this.activeBombSmoke(p);
    if (d <= 3.6 || p.ammo <= 0 || cat === "sniper" || p.reload > 0 && d <= 8) return true;
    if (p.equipped === "knife" && d <= 8 && (bombSmoked || p.ammo <= 3)) return true;
    if (bombSmoked && d <= 8 && !this.hasClearBombSpamLine(p)) return true;
    if (bombSmoked && d <= 8 && this.actors.some((ally) => ally !== p && ally.team === p.team && ally.hp > 0 && this.heardBombDefuseActive(ally) && distance(ally, this.bomb) > d + .5 && ally.ammo >= 4 && LIVE_WEAPONS[ally.weapon].category !== "sniper") && (p.ammo <= 5 || this.tVal(p, "knifeMobility") >= .45)) return true;
    return false;
  }
  private canSpamBombSmoke(p:Actor):boolean  {
    if (!this.heardBombDefuseActive(p) || p.ammo < 1 || this.shouldMeleeBombDefuse(p)) return false;
    const cat = LIVE_WEAPONS[p.weapon].category, d = distance(p, this.bomb);
    if (cat === "sniper" || cat === "shotgun" && d > 12 || d <= 3.6) return false;
    if (!this.activeBombSmoke(p)) return false;
    const maxSpam = cat === "heavy" ? 25 : this.tVal(p, "suppressiveFire") > .5 ? 20 : 15;
    if (p.suppression && p.suppression.key === "bomb:defuse" && p.suppression.shots >= maxSpam) return false;
    return this.hasClearBombSpamLine(p);
  }
  /** A remembered position or heard defuse authorizes a short probe, never tracking a body inside a cloud. */
  /** Pre-fire a predicted crossing from lawful memory. The view reaches the spot by hand, never by a snap. */
  private tryPredictionPrefire(p:Actor):boolean  {
    const prediction = p.anticipation;
    if (!(prediction && prediction.prefire && this.tVal(p, "prefire") >= .25 && prediction.until > this.time && prediction.shots < 2 && this.time >= (p.prefireAt ?? 0) && !p.target && !p.bomb && !p.reload && !p.channel && p.equipped === p.weapon && p.weaponReady === 0 && p.blinded < .2 && p.ammo > Math.max(3, LIVE_WEAPONS[p.weapon].magazine * .2) && p.intel.contacts.some((contact) => contact.key === prediction.key && contact.observed === prediction.observed) && liveAccurateShotReady(p.weapon, p.speed, p.jump, this.time - p.stillSince, p.crouch, distance(p, prediction)) && p.speed <= liveShotSpeedLimit(p.weapon, this.moveSkill(p), p.crouch) && this.time >= p.nextShot && this.map.sightline(p, prediction))) return false;
    const ghostId = `prediction:${p.id}`;
    if (!(p.manualAim?.targetId === ghostId) && Math.abs(angle(heading(p, prediction) - p.yaw)) >= .12) return false;
    if (!this.manualAimPoint(p, ghostId, prediction, 1.3 + this.map.terrain.groundHeight(prediction), false)) {
      p.action = "Lining up the predicted crossing";
      return false;
    }
    const ghost = {
      id: ghostId,
      team: other(p.team),
      x: prediction.x,
      z: prediction.z,
      hp: 100,
      yaw: 0,
      blinded: 0,
      lastShot: -100,
      channel: 0,
      crouch: false,
      jumpY: this.map.terrain.groundHeight(prediction),
      speed: 0
    };
    prediction.shots++;
    p.prefireAt = this.time + .35 + (1 - this.skill(p, "timing", p.skills.gameSense)) * .65;
    this.fire(p, ghost as Actor);
    p.action = "Pre-firing the predicted crossing";
    return true;
  }
  private tryInformationFire(p:Actor):boolean  {
    const heardBombDefuse = this.heardBombDefuseActive(p);
    const fromY = (p.crouch ? 1.08 : 1.6) + p.jumpY;
    const bombSmoke = heardBombDefuse ? this.activeBombSmoke(p) : undefined;
    if (p.target || p.bombEscape || this.objectiveTimePressure(p)>.82 && !bombSmoke || p.utilityPreparation || p.equipped !== p.weapon || p.weaponReady > 0 || p.reload > 0 || p.channel > 0 || p.blinded >= .2 || this.shouldTurnFromFlash(p) || this.time < p.nextShot) return false;
    const belief = strongestLiveIntel(p.intel, p, this.time), weapon = LIVE_WEAPONS[p.weapon];
    const validIntel = !!belief && belief.age < 2.25 && belief.certainty >= .4 && belief.radius <= 4.5 && (belief.source === "sight" || belief.source === "damage" || belief.source === "gunfire" && belief.age < 1.35);
    const isDefuseProbe = !!bombSmoke && !this.shouldMeleeBombDefuse(p) && (!validIntel || belief.source !== "sight" || belief.age > .75);
    const shotIdx = isDefuseProbe && p.suppression?.key === "bomb:defuse" ? p.suppression.shots : 0;
    const bDx = this.bomb.x - p.x, bDz = this.bomb.z - p.z, bDist = Math.hypot(bDx, bDz) || 1;
    const ux = bDx / bDist, uz = bDz / bDist;
    const sweepOffsets = [
      0,
      .14,
      -.14,
      .22,
      -.22,
      .08,
      -.08
    ];
    const lateral = isDefuseProbe ? sweepOffsets[shotIdx % sweepOffsets.length] : 0;
    const depth = isDefuseProbe ? (shotIdx % 3 - 1) * .1 : 0;
    const probeTarget = isDefuseProbe ? {
      x: this.bomb.x - uz * lateral + ux * depth,
      z: this.bomb.z + ux * lateral + uz * depth,
      level: this.bomb.level,
      key: "bomb:defuse"
    } : validIntel ? belief : undefined;
    if (!probeTarget) return false;
    const d = distance(p, probeTarget), toY = isDefuseProbe ? this.map.terrain.groundHeight(this.bomb) + .52 + shotIdx % 2 * .12 : this.map.terrain.groundHeight(probeTarget) + 1.25;
    const smoke = isDefuseProbe ? bombSmoke : p.knownSmokes.find((s) => s.expires > this.time && liveSmokeOccludes(p, probeTarget, fromY, toY, s, this.time));
    const peek = p.peek;
    const peeking = !isDefuseProbe && !!peek && !peek.back && peek.prefired < 3;
    if (!smoke && !peeking) return false;
    if (smoke && !isDefuseProbe && this.tVal(p, "smokeSpam") < (validIntel && (belief.source === "gunfire" || belief.source === "sight") && belief.age < 1.8 ? .15 : .22)) return false;
    if (isDefuseProbe) {
      if (weapon.category === "sniper" || weapon.category === "shotgun" && d > 12 || d <= 3.6 || p.ammo < 1) return false;
    } else if (weapon.category === "sniper" || weapon.category === "shotgun" && d > 10 || weapon.category === "smg" && d > 23 || weapon.category === "pistol" && d > 18 || p.ammo <= Math.max(3, Math.ceil(weapon.magazine * .3))) return false;
    if (!isDefuseProbe && (p.speed > liveShotSpeedLimit(p.weapon, this.moveSkill(p), p.crouch) || !liveAccurateShotReady(p.weapon, p.speed, p.jump, this.time - p.stillSince, p.crouch, d) || p.manualAim?.targetId !== `known:${probeTarget.key}` && Math.abs(angle(heading(p, probeTarget) - p.yaw)) >= .1)) return false;
    const from = {
      x: p.x,
      y: fromY,
      z: p.z
    }, to = {
      x: probeTarget.x,
      y: toY,
      z: probeTarget.z
    };
    if (this.map.wallIntersections(from, to).some((hit) => !hit.wall.bulletPenetration)) return false;
    const pitch = Math.atan2(toY - fromY, d || 1), direction = liveRayDirection(heading(p, probeTarget), pitch);
    const far = {
      x: from.x + direction.x * 65,
      y: from.y + direction.y * 65,
      z: from.z + direction.z * 65
    };
    const blocking = this.map.wallIntersections(from, far).find((hit) => !hit.wall.bulletPenetration), range = blocking ? blocking.t * 65 : 65;
    if (this.actors.some((ally) => ally !== p && ally.team === p.team && ally.hp > 0 && traceLiveActorHit(from, direction, range, ally))) return false;
    let suppression = p.suppression;
    if (smoke) {
      const episodeWindow = isDefuseProbe ? 4.5 : 3;
      if (!suppression || suppression.key !== probeTarget.key || this.time - suppression.startedAt >= episodeWindow) {
        suppression = {
          smokeId: smoke.id,
          key: probeTarget.key,
          startedAt: this.time,
          shots: 0,
          burstShots: 0,
          nextBurstAt: this.time
        };
        p.suppression = suppression;
      }
      const budget = isDefuseProbe ? weapon.category === "heavy" ? 25 : this.tVal(p, "suppressiveFire") > .5 ? 20 : 15 : weapon.category === "heavy" ? 9 : weapon.category === "pistol" || weapon.category === "shotgun" ? 2 : 8;
      if (suppression.shots >= budget) return false;
      if (!this.manualAimPoint(p, `known:${probeTarget.key}`, probeTarget, toY, false, isDefuseProbe ? 2.2 : 1.5, isDefuseProbe && suppression.shots > 0) || this.time < suppression.nextBurstAt) return false;
    } else if (!this.manualAimPoint(p, `known:${probeTarget.key}`, probeTarget, toY, false, 1)) return false;
    if (isDefuseProbe && (p.speed > liveShotSpeedLimit(p.weapon, this.moveSkill(p), p.crouch) || !liveAccurateShotReady(p.weapon, p.speed, p.jump, this.time - p.stillSince, p.crouch, d))) return false;
    const ghost = {
      id: `known:${p.id}`,
      team: other(p.team),
      x: probeTarget.x,
      z: probeTarget.z,
      level: probeTarget.level,
      yaw: 0,
      hp: 100,
      blinded: 0,
      lastShot: -100,
      channel: 0,
      crouch: isDefuseProbe,
      jumpY: this.map.terrain.groundHeight(probeTarget),
      speed: 0
    };
    const before = p.ammo;
    this.fire(p, ghost as Actor);
    if (p.ammo === before) return false;
    if (smoke && suppression) {
      suppression.shots++;
      suppression.burstShots++;
      const burst = isDefuseProbe ? 5 : weapon.category === "heavy" ? 4 : 3;
      if (suppression.burstShots >= burst) {
        suppression.burstShots = 0;
        suppression.nextBurstAt = this.time + (isDefuseProbe ? .18 : .38);
        p.nextShot = Math.max(p.nextShot, suppression.nextBurstAt);
        if (isDefuseProbe) {
          p.burst = 0;
          p.sprayIndex = Math.max(0, (p.sprayIndex ?? 0) - 3);
        }
      }
    }
    if (peeking) peek.prefired++;
    p.action = isDefuseProbe ? "Spamming bomb defuse smoke" : smoke ? "Controlled smoke spam" : (peek?.prefired ?? 0) > 1 ? "Pre-fire spray" : "Pre-firing the reported angle";
    return true;
  }
  private equip(p:Actor,weapon:LiveEquippedWeapon) {
    if (p.equipped === weapon) return;
    this.cancelReload(p);
    p.equipped = weapon;
    p.weaponReady = liveDrawTime(weapon);
    p.equipUntil = this.time + 1;
    p.reload = 0;
    p.reloadDuration = 0;
    p.reloadSilent = false;
    p.reloadRounds = 0;
    p.swingAt = undefined;
    p.burst = 0;
    p.glockBurstRemaining = 0;
    p.shotCommitUntil = 0;
  }
  private drawSidearm(p:Actor):void  {
    if (p.holsteredPrimary || LIVE_WEAPONS[p.weapon].category === "pistol") return;
    const weapon = p.attacking ? "glock" : "usp_s";
    const sidearm = p.sidearmLoadout ?? {
      weapon,
      ammo: LIVE_WEAPONS[weapon].magazine,
      reserve: LIVE_WEAPONS[weapon].reserve
    };
    if (sidearm.ammo <= 0) return;
    this.cancelReload(p);
    p.sidearmUntil = this.time + 2;
    p.holsteredPrimary = {
      weapon: p.weapon,
      ammo: p.ammo,
      reserve: p.reserve,
      nextShot: p.nextShot
    };
    p.weapon = sidearm.weapon;
    p.ammo = sidearm.ammo;
    p.reserve = sidearm.reserve;
    p.nextShot = Math.max(this.time, sidearm.nextShot ?? this.time);
    p.scopeState = "hip";
    p.scopeLevel = 0;
    p.scopeUntil = 0;
    this.equip(p, p.weapon);
  }
  private restorePrimary(p:Actor):void  {
    if (!p.holsteredPrimary) return;
    this.cancelReload(p);
    p.sidearmLoadout = {
      weapon: p.weapon,
      ammo: p.ammo,
      reserve: p.reserve,
      nextShot: p.nextShot
    };
    const primary = p.holsteredPrimary;
    p.holsteredPrimary = undefined;
    p.weapon = primary.weapon;
    p.ammo = primary.ammo;
    p.reserve = primary.reserve;
    p.nextShot = Math.max(this.time, primary.nextShot ?? this.time);
    p.scopeState = "hip";
    p.scopeLevel = 0;
    p.scopeUntil = 0;
    this.equip(p, p.weapon);
  }
  private chooseEquipment(p:Actor,target?:Actor) {
    if (p.utilityPreparation || p.throwAt !== undefined && this.time < p.equipUntil) return;
    if (p.equipped === "bomb" && p.bomb && (p.channel > 0 || !target || this.time - p.damageAt > .5 && distance(p, target) > 10)) return;
    if (p.profile && target && this.time - p.acquired < p.reaction) return;
    const threat = target && this.visible(p, target, false);
    const heardDefuse = this.heardBombDefuseActive(p);
    if (threat) {
      const d = distance(p, target), category = LIVE_WEAPONS[p.weapon].category;
      if ((p.equipped === "knife" || this.shouldMeleeBombDefuse(p)) && heardDefuse && distance(p, this.bomb) <= 3.8 && d < 3.2 && (p.ammo === 0 || category === "sniper" || this.time < p.nextShot || this.bomb.remaining < 6.5 || p.equipped === "knife")) return;
      const upgradedSidearm = p.sidearmLoadout && p.sidearmLoadout.weapon !== "glock" && p.sidearmLoadout.weapon !== "usp_s" && p.sidearmLoadout.weapon !== "pistol";
      const cycleFallback = category === "sniper" && p.nextShot - this.time > liveDrawTime(p.sidearmLoadout?.weapon ?? (p.attacking ? "glock" : "usp_s")) + .15 && d < 8;
      const rangeFallback = category === "shotgun" && d > (upgradedSidearm ? 13 : 17);
      const allowCloseNoScope = category === "sniper" && p.ammo > 0 && d > 2.2 && this.tVal(p, "closeRangeAWP") > .72 && this.tVal(p, "noScopeAttempt") > .65;
      const lowMagCloseSwap = p.ammo <= 2 && d < 9 && this.tVal(p, "sidearmTransition") > .68;
      if (!p.holsteredPrimary && category !== "pistol" && (p.sidearmLoadout?.ammo ?? 1) > 0 && (p.ammo === 0 || lowMagCloseSwap || category === "sniper" && d < (upgradedSidearm ? 5.5 : 4.5) && !allowCloseNoScope || cycleFallback || rangeFallback)) {
        if (p.ammo === 0) this.radio(p, "Out of ammo — switching to pistol!");
        this.drawSidearm(p);
        return;
      }
      const primary = p.holsteredPrimary;
      const primaryReady = primary && primary.ammo > 0 && this.time >= (primary.nextShot ?? 0);
      const primaryPreferred = primaryReady && (LIVE_WEAPONS[primary.weapon].category === "sniper" ? d > 10 : LIVE_WEAPONS[primary.weapon].category === "shotgun" ? d < 10 : true);
      if (primaryReady && p.weaponReady === 0 && (p.ammo === 0 || primaryPreferred && this.time >= (p.sidearmUntil ?? 0) && this.time - p.lastShot > .55)) {
        this.restorePrimary(p);
        return;
      }
      if (p.ammo + p.reserve === 0 && (!primary || primary.ammo + primary.reserve === 0) && d < 2.2) {
        this.equip(p, "knife");
        return;
      }
      this.equip(p, p.weapon);
      return;
    }
    if (p.holsteredPrimary && p.reload === 0 && this.time >= Math.max(p.equipUntil, p.sidearmUntil ?? 0) && this.time - p.seenAt > 1.25 && this.time - p.damageAt > 1.25) this.restorePrimary(p);
    const livingEnemies = this.knownEnemyCount(p.team);
    if (heardDefuse) {
      if (this.canSpamBombSmoke(p)) {
        this.equip(p, p.weapon);
        return;
      }
      if (this.shouldMeleeBombDefuse(p)) {
        this.equip(p, "knife");
        return;
      }
    }
    if (p.reload > 0 || p.channel > 0 || p.peek || p.clearUntil > this.time) {
      this.equip(p, p.weapon);
      return;
    }
    if (livingEnemies > 0 && this.time - Math.max(p.contactAt, p.underFireAt ?? -100) < 8) {
      this.equip(p, p.weapon);
      return;
    }
    if (this.time < p.equipUntil || p.weaponReady > 0) return;
    if (livingEnemies === 0 && p.goal && distance(p, p.goal) > 3.2) {
      this.equip(p, "knife");
      return;
    }
    const leg = p.path[0], finalTarget = p.path[p.path.length - 1];
    const longLeg = !!leg && distance(p, leg) > 10 || !!finalTarget && distance(p, finalTarget) > 14;
    const midZ = (this.map.definition.spawns.attackers.z + this.map.definition.spawns.defenders.z) * .5;
    const spawnDir = Math.sign(this.map.definition.spawns.defenders.z - this.map.definition.spawns.attackers.z) || 1;
    const onEnemyHalf = !p.attacking ? (p.z - midZ) * (this.map.definition.spawns.attackers.z - midZ) >= 0 : (p.z - midZ) * (this.map.definition.spawns.defenders.z - midZ) >= 0;
    const inOwnDeepHalf = p.attacking ? (p.z - midZ) * spawnDir < -10 : (p.z - midZ) * spawnDir > 12;
    const pairedNearEntry = !!p.tradeFor && this.actors.some((a) => a.id === p.tradeFor && a.hp > 0 && distance(p, a) < 14);
    const order = this.informationOrders[p.team];
    const activeObj = this.bomb.status === "planted" ? this.bomb : this.map.definition.sites[order.site ?? this.site];
    const objDist = distance(p, activeObj);
    const recentThreats = liveIntelBeliefs(p.intel, this.time).filter((c) => c.certainty > .25 && c.age < 8);
    const nearestThreatDist = recentThreats.length ? Math.min(...recentThreats.map((c) => distance(p, c))) : undefined;
    const nextStepPt = leg ?? p;
    const rawUncert = this.routeUncertaintyAt(p, nextStepPt);
    const plantedRetake = this.bomb.status === "planted" && !p.attacking;
    const safeRetakeKnifeZone = plantedRetake && !onEnemyHalf && objDist > 26 && (!nearestThreatDist || nearestThreatDist > 22);
    const localUncert = safeRetakeKnifeZone ? rawUncert * .40 : rawUncert;
    const minChokeDist = Math.min(distance(p, this.tactics.mid.control), ...this.tactics.chokes.map((c) => distance(p, c.center)));
    const chokeProximity = plantedRetake ? Math.max(clamp(1 - minChokeDist / 16, 0, 1) * .72, clamp(1 - objDist / 24, 0, 1)) : clamp(1 - minChokeDist / 18, 0, 1);
    // decide()'s objective reading, plus the opening sprint out of the deep own half.
    const effectiveUrgency = this.objectiveTimePressure(p) + (!plantedRetake && this.liveElapsed < 6 && inOwnDeepHalf ? .55 : 0);
    const moveUrgency = evaluateMovementUrgency({
      objectiveUrgency: effectiveUrgency,
      distanceToObjective: objDist,
      onEnemyHalf,
      nearestThreatDistance: nearestThreatDist,
      recentCombatAge: this.time - Math.max(p.damageAt, p.underFireAt ?? -100, p.lastShot),
      silentPreference: this.tVal(p, "silentMovement"),
      knifeMobility: this.tVal(p, "knifeMobility"),
      weaponReadyTravel: this.tVal(p, "weaponReadyTravel"),
      uncertainty: Math.max(localUncert,p.approachContext?.expectedThreat??0,p.approachContext?.uncheckedUncertainty??0),
      chokeProximity,
      // Calibrated to the per-item draw times of 2026-12-05 (rifle 1.0 s gives about the old 0.65 s rifle's penalty).
      slowDrawPenalty: Math.max(0, (liveDrawTime(p.weapon) - .75) / .75),
      inOwnDeepHalf,
      longTravelLeg: longLeg,
      pairedNearEntry,
      isLurker: this.duty(p) === "lurker",
      decision: p.decision
    });
    const travel = !p.tradeSwing && !p.smokeLineupId && !(p.anticipation && p.anticipation.until > this.time) && moveUrgency.preferKnife;
    this.equip(p, travel ? "knife" : p.weapon);
  }
  private forwardClearance(p:Actor,maxDist=12):number  {
    const eyeY = (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? 0);
    const from = {
      x: p.x,
      y: eyeY,
      z: p.z
    }, to = {
      x: p.x + Math.sin(p.yaw) * maxDist,
      y: eyeY,
      z: p.z + Math.cos(p.yaw) * maxDist
    };
    const hits = this.map.wallIntersections(from, to);
    return hits.length ? hits[0].t * maxDist : maxDist;
  }
  /** Scope transitions are mechanical, independent of reaction skill or magnification spam. */
  private updateAiming(p:Actor,target?:Actor):void  {
    const sniper = LIVE_WEAPONS[p.weapon].category === "sniper";
    if ((p.scopeState === "raising" || p.scopeState === "lowering" || p.scopeState === "cycling") && this.time >= (p.scopeUntil ?? 0)) {
      p.scopeState = p.scopeState === "raising" ? "scoped" : "hip";
      p.scopeLevel = p.scopeState === "scoped" ? Math.max(1, p.scopeLevel ?? 1) : 0;
    }
    if (p.scopeState === "scoped") {
      if (p.scopedAt === undefined) p.scopedAt = this.time;
    } else if (p.scopeState !== "raising" || (p.scopeLevel ?? 0) < 2) p.scopedAt = undefined;
    if (!sniper) {
      if (p.scopeState === "scoped" || p.scopeState === "raising") {
        p.scopeState = "lowering";
        p.scopeUntil = this.time + .24;
        p.scopeHoldUntil = this.time + .55;
      }
      return;
    }
    const d = target ? distance(p, p.aimPoint ?? target) : distance(p, p.watchPoint ?? p);
    const weaponUp = p.equipped === p.weapon && p.weaponReady === 0 && !p.reload && !p.utilityPreparation && p.channel === 0;
    const hasVisibleTarget = !!target && this.visible(p, target, false);
    const viewTarget = target ? p.aimPoint ?? target : p.watchPoint;
    const eyeY = (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? 0);
    const blockedByWall = this.forwardClearance(p, 12) < (hasVisibleTarget ? 1.8 : 5.5);
    const smokedOut = !hasVisibleTarget && !!viewTarget && this.smokes.some((s) => s.expires > this.time && liveSmokeOccludes(p, viewTarget, eyeY, this.map.terrain.groundHeight(viewTarget) + 1.3, s, this.time));
    const aimObstructed = !hasVisibleTarget && (!viewTarget || !this.map.sightline(p, viewTarget, eyeY, this.map.terrain.groundHeight(viewTarget) + 1.3));
    const wantScope = weaponUp && !p.jump && (hasVisibleTarget ? p.speed < 1.8 : p.speed < 1.1) && d > 7 && !blockedByWall && !smokedOut && !aimObstructed && (hasVisibleTarget || p.stance === "hold" || p.crouch);
    if (wantScope && p.scopeState === "hip" && this.time >= (p.scopeHoldUntil ?? 0)) {
      const raiseTime = p.weapon === "scout" ? .28 : .3;
      p.scopeState = "raising";
      p.scopeLevel = 1;
      p.scopeUntil = this.time + raiseTime;
      p.scopeHoldUntil = this.time + 1.05;
    } else if (!wantScope && (p.scopeState === "scoped" || p.scopeState === "raising") && (!weaponUp || blockedByWall || smokedOut || aimObstructed || this.time >= (p.scopeHoldUntil ?? 0))) {
      p.scopeState = "lowering";
      p.scopeUntil = this.time + .24;
      p.scopeHoldUntil = this.time + .55;
    } else if (p.scopeState === "scoped" && this.time >= (p.scopeHoldUntil ?? 0)) {
      const level = d > 32 ? 2 : 1;
      if (level !== p.scopeLevel) {
        p.scopeLevel = level;
        p.scopeState = "raising";
        p.scopeUntil = this.time + .22;
        p.scopeHoldUntil = this.time + .85;
      }
    }
  }
  private strikeKnife(p:Actor) {
    const ray = {
      x: Math.sin(p.yaw),
      z: Math.cos(p.yaw)
    };
    const slashingBomb = this.heardBombDefuseActive(p) && distance(p, this.bomb) <= LIVE_KNIFE.reach + .85;
    let closest = slashingBomb ? LIVE_KNIFE.reach + .25 : LIVE_KNIFE.reach, victim;
    const hitRadius = slashingBomb ? LIVE_ACTOR_RADIUS + .22 : LIVE_ACTOR_RADIUS;
    for (const actor of this.actors.filter((a) => a !== p && a.hp > 0)) {
      const dx = actor.x - p.x, dz = actor.z - p.z, along = dx * ray.x + dz * ray.z, side = dx * dx + dz * dz - along * along;
      if (along < 0 || side > hitRadius ** 2 || !this.map.sightline(p, actor)) continue;
      const hit = Math.max(0, along - Math.sqrt(Math.max(0, hitRadius ** 2 - side)));
      if (hit < closest) {
        closest = hit;
        victim = actor;
      }
    }
    if (!victim && slashingBomb) victim = this.actors.filter((a) => a.team !== p.team && a.hp > 0 && (a.channel > 0 || distance(a, this.bomb) <= 1.5) && distance(p, a) <= LIVE_KNIFE.reach + .25 && this.map.sightline(p, a)).sort((a, b) => distance(p, a) - distance(p, b))[0];
    if (victim && victim.team !== p.team) {
      const behind = Math.cos(angle(heading(p, victim) - victim.yaw)) > .65;
      this.damage(p, victim, behind ? LIVE_KNIFE.backDamage : LIVE_KNIFE.damage, false, "knife", false);
    } else if (this.destructibles.size > 0) {
      const eyeY = (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? 0);
      const reach = LIVE_KNIFE.reach + .65;
      const hit = this.intactDestructibleHit(
        { x: p.x, y: eyeY, z: p.z },
        { x: p.x + ray.x * reach, y: eyeY, z: p.z + ray.z * reach },
      );
      if (hit) this.damageDestructible(hit.id, 55, p);
    }
    this.hear(p, 5);
  }
  private turn(p:Actor,yaw:number) {
    const prevYaw = p.yaw;
    const sensFactor = p.mouseSensFactor ?? 1;
    if (p.target) {
      const rawOvershoot = p.flickOvershoot ?? 0;
      const useOvershoot = Math.abs(rawOvershoot) > .002 && this.time - p.acquired < .75 ? rawOvershoot : 0;
      if (p.profile) {
        const before = Math.abs(angle(yaw - p.yaw)), phase = before > .18 && this.time - p.acquired < 1 ? "flick" : before > .07 ? "track" : "fine";
        const bias = phase === "flick" || phase === "track" && useOvershoot ? useOvershoot : 0;
        p.yaw = detailedAimYaw(p.yaw, yaw, p.profile, phase, LIVE_FPS_STEP, LIVE_WEAPONS[p.weapon].category === "sniper", bias, sensFactor);
        if (phase === "flick") p.motor.flickAngleRemoved += before - Math.abs(angle(yaw - p.yaw));
        if (phase === "fine") p.motor.fineAngleRemoved += before - Math.abs(angle(yaw - p.yaw));
      } else {
        const targetYaw = useOvershoot && Math.abs(angle(yaw - p.yaw)) > .08 ? angle(yaw + useOvershoot) : yaw;
        p.yaw = advanceLiveAimYaw(p.yaw, targetYaw, p.skills.mechanics, LIVE_FPS_STEP, sensFactor);
      }
      if (rawOvershoot) {
        if (Math.sign(angle(p.yaw - yaw)) === Math.sign(rawOvershoot)) p.flickOvershoot = rawOvershoot * .35;
        else p.flickOvershoot = rawOvershoot * Math.exp(-5.5 * LIVE_FPS_STEP);
        if (Math.abs(p.flickOvershoot) < .002) p.flickOvershoot = 0;
      }
      if (p.yaw !== prevYaw) this.visTickCache.clear();
      return;
    }
    p.flickOvershoot = 0;
    const dodgeBoost = this.shouldTurnFromFlash(p) ? 1.85 : 1;
    p.yaw = advanceLiveAimYaw(p.yaw, yaw, p.profile ? .7 : p.skills.mechanics, LIVE_FPS_STEP, sensFactor * dodgeBoost);
    if (p.yaw !== prevYaw) this.visTickCache.clear();
  }
  /** Project a wall-blocked contact onto the furthest visible emergence corner along the lawful nav path. */
  private resolveVisibleContactAim(p:Actor,contact:FpsPoint,eyeY?:number):FpsPoint|undefined {
    const obsEye = eyeY ?? (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? 0);
    const contactEye = this.map.terrain.groundHeight(contact) + 1.55;
    if (distance(p, contact) > 1.2 && this.map.sightline(p, contact, obsEye, contactEye)) return contact;
    const path = this.map.findPath(p, contact);
    if (!path.length) return undefined;
    let lastVisible: FpsPoint = { x: p.x, z: p.z, level: p.level };
    let bestVisible: FpsPoint | undefined;
    for (const wp of path) {
      const wpEye = this.map.terrain.groundHeight(wp) + 1.55;
      if (distance(p, wp) >= 1.5 && this.map.sightline(p, wp, obsEye, wpEye)) {
        bestVisible = wp;
        lastVisible = wp;
        continue;
      }
      if (distance(p, wp) < 1.5 && this.map.sightline(p, wp, obsEye, wpEye)) {
        lastVisible = wp;
        continue;
      }
      // Binary-search along the segment that crosses around the corner to hold the exact corner lip.
      let lo = 0, hi = 1;
      for (let step = 0; step < 3; step++) {
        const midT = (lo + hi) * .5;
        const mid: FpsPoint = {
          x: lastVisible.x + (wp.x - lastVisible.x) * midT,
          z: lastVisible.z + (wp.z - lastVisible.z) * midT,
          level: wp.level ?? lastVisible.level
        };
        const midEye = this.map.terrain.groundHeight(mid) + 1.55;
        if (this.map.sightline(p, mid, obsEye, midEye)) {
          lo = midT;
          if (distance(p, mid) >= 1.6) bestVisible = mid;
        } else {
          hi = midT;
        }
      }
      break;
    }
    return bestVisible && distance(p, bestVisible) >= 1.5 ? bestVisible : undefined;
  }
  /** Fallback open-corridor ray search biased toward the lawful threat/objective path instead of dead walls or own spawn. */
  private pickOpenCorridorPoint(p:Actor,eyeY:number,prefTarget?:FpsPoint):FpsPoint|undefined {
    const maxProbe = 14;
    const enemySpawn = this.map.definition.spawns[p.attacking ? "defenders" : "attackers"];
    const ownSpawn = this.map.definition.spawns[p.attacking ? "attackers" : "defenders"];
    const targetRef = prefTarget && distance(p, prefTarget) > 1.5 ? prefTarget : this.bomb.status === "planted" || this.bomb.status === "dropped" ? this.bomb : enemySpawn;
    let prefHeading: number | undefined;
    if (targetRef && distance(p, targetRef) > 1.5) {
      if (this.map.sightline(p, targetRef, eyeY, this.map.terrain.groundHeight(targetRef) + 1.55)) {
        prefHeading = heading(p, targetRef);
      } else {
        const escPath = this.map.findPath(p, targetRef);
        const exitWp = escPath.find((wp) => distance(p, wp) >= .8);
        prefHeading = heading(p, exitWp ?? targetRef);
      }
    }
    const awayFromOwnSpawn = distance(p, ownSpawn) > 10;
    const ownSpawnHeading = heading(p, ownSpawn);
    let bestScore = -Infinity;
    let bestPoint: FpsPoint | undefined;
    for (let k = 0; k < 16; k++) {
      const a = p.yaw + k * Math.PI / 8;
      const hits = this.map.wallIntersections({
        x: p.x,
        y: eyeY,
        z: p.z
      }, {
        x: p.x + Math.sin(a) * maxProbe,
        y: eyeY,
        z: p.z + Math.cos(a) * maxProbe
      });
      const clearD = hits.length ? hits[0].t * maxProbe : maxProbe;
      const wallPen = clearD < 5.0 ? -(5.0 - clearD) * 1.9 : 0;
      const spawnBackPen = awayFromOwnSpawn ? Math.max(0, Math.cos(angle(a - ownSpawnHeading)) - .45) * 1.4 : 0;
      const score = Math.min(clearD, 12) * .34 + (prefHeading !== undefined ? Math.cos(angle(a - prefHeading)) * 1.25 : 0) + wallPen - spawnBackPen;
      if (score > bestScore) {
        bestScore = score;
        const placeD = Math.min(10, Math.max(1.6, clearD - .35));
        bestPoint = {
          x: p.x + Math.sin(a) * placeD,
          z: p.z + Math.cos(a) * placeD,
          level: p.level
        };
      }
    }
    return bestPoint;
  }
  private preAim(p:Actor,holding:boolean) {
    if (this.shouldTurnFromFlash(p)) {
      this.turn(p, this.flashSafeYaw(p));
      if (Math.abs(p.pitch) > .08) {
        p.pitch += (0 - p.pitch) * (1 - Math.exp(-12 * LIVE_FPS_STEP));
      }
      p.aimFocus = undefined;
      return;
    }
    // A throw drives the view: a route focus held through it would outlive its route (stale after the release).
    if ((p.utilityPreparation || p.throwLock && this.time < p.throwLock.until) && p.aimFocus?.source === "route") p.aimFocus = undefined;
    if (p.utilityPreparation) {
      this.turn(p, p.utilityPreparation.launchYaw);
      p.pitch += (liveThrowViewPitch(p.utilityPreparation.launchPitch, p.utilityPreparation.throwStyle) - p.pitch) * (1 - Math.exp(-16 * LIVE_FPS_STEP));
      return;
    }
    if (p.throwLock && this.time < p.throwLock.until) {
      this.turn(p, p.throwLock.yaw);
      p.pitch += (p.throwLock.pitch - p.pitch) * (1 - Math.exp(-16 * LIVE_FPS_STEP));
      return;
    }
    const ahead = liveRouteLookAhead(p, p.path, 12), watch = p.watchPoint;
    const routeYaw = ahead ? heading(p, ahead) : p.yaw;
    const underFire = this.time - (p.underFireAt ?? -100) < 1.6 && p.underFireFrom ? p.underFireFrom : undefined;
    const anticipation = p.anticipation && p.anticipation.until > this.time && p.anticipation.confidence > .4 && Math.abs(angle(heading(p, p.anticipation) - p.yaw)) < .75 ? p.anticipation : undefined;
    const mateOrientation = !underFire && !anticipation && !this.diagnostics.staticRoles ? evaluateTeammateCombatOrientation(p, this.actors.filter((a) => a.team === p.team && a.hp > 0), this.time, this.map) : undefined;
    const contact = underFire ?? anticipation ?? (p.contact && this.time - p.contactAt < 4 && distance(p, p.contact) < 24 && (holding || distance(p, p.contact) < 8 || Math.abs(angle(heading(p, p.contact) - routeYaw)) < Math.PI * .6) ? p.contact : undefined) ?? mateOrientation?.point;
    const source = contact ? "contact" : holding ? "hold" : "route";
    const focus = p.aimFocus;
    const passed = focus && (distance(p, focus.point) < 1.5 || distance(p, focus.from) > (holding ? 1.2 : 1.45));
    const sourceTransition = !!focus && focus.source !== source;
    const needPoint = !focus || passed || this.time >= focus.until || sourceTransition;
    let point = needPoint ? undefined : focus?.point;
    let movingThreatLock = false;
    if (needPoint) {
      const eyeY = (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? 0);
      if (contact) {
        point = holding ? this.resolveVisibleContactAim(p, contact, eyeY) : contact;
      }
      if (!point && holding) {
        const tactical = this.tactics, sites = this.map.definition.sites;
        const ownSpawn = this.map.definition.spawns[p.attacking ? "attackers" : "defenders"];
        const ownSpawnDist = distance(p, ownSpawn);
        const assessment = assessLiveIntel(p.intel, this.time, this.map.intelArea);
        const grid = this.influenceGrid(p.team);
        const belief = this.diagnostics.staticRoles ? undefined : this.tacticalBeliefFor(p);
        const predictions = belief?.pockets.filter((h) => h.confidence > .13 && distance(p, h.point) < 30).slice(0, 3) ?? [];
        const plantedSite = this.bomb.status === "planted" ? this.bomb.site ?? this.site : undefined;
        const otherSite: "A" | "B" = plantedSite === "A" ? "B" : "A";
        const rawCandidates: { point: FpsPoint; roleBonus: number; isWatch?: boolean; isBomb?: boolean }[] = [
          ...watch ? [{ point: watch, roleBonus: 0, isWatch: true }] : [],
          ...predictions.map((h) => ({ point: h.point, roleBonus: .16 })),
          ...tactical.chokes.map((c) => ({ point: c.center, roleBonus: .16 })),
          { point: tactical.mid.control, roleBonus: .15 },
          { point: tactical.mid.window.hold, roleBonus: .14 },
          { point: tactical.mid.splits.A, roleBonus: .15 },
          { point: tactical.mid.splits.B, roleBonus: .15 }
        ];
        if (plantedSite) {
          rawCandidates.push({ point: this.bomb, roleBonus: .2, isBomb: true });
          if (p.attacking) {
            for (const pt of tactical[plantedSite].retakeEntrances) rawCandidates.push({ point: pt, roleBonus: .24 });
            for (const pt of tactical[plantedSite].retakeStaging) rawCandidates.push({ point: pt, roleBonus: .18 });
            for (const pt of tactical[plantedSite].entries) rawCandidates.push({ point: pt, roleBonus: .16 });
            for (const pt of tactical[otherSite].entries) rawCandidates.push({ point: pt, roleBonus: .08 });
          } else {
            for (const pt of tactical[plantedSite].postPlant) rawCandidates.push({ point: pt, roleBonus: .22 });
            for (const pt of tactical[plantedSite].holds) rawCandidates.push({ point: pt, roleBonus: .18 });
            for (const pt of tactical[plantedSite].postPlantCheeky) rawCandidates.push({ point: pt, roleBonus: .16 });
            for (const pt of tactical[plantedSite].entries) rawCandidates.push({ point: pt, roleBonus: .12 });
          }
        } else {
          if (this.bomb.status === "dropped") rawCandidates.push({ point: this.bomb, roleBonus: .22, isBomb: true });
          if (!p.attacking) {
            rawCandidates.push(
              { point: tactical.mid.approach, roleBonus: .12 },
              { point: tactical.mid.underpass.west, roleBonus: .12 },
              { point: tactical.mid.underpass.east, roleBonus: .12 }
            );
            for (const pt of tactical.A.entries) rawCandidates.push({ point: pt, roleBonus: .2 });
            for (const pt of tactical.B.entries) rawCandidates.push({ point: pt, roleBonus: .2 });
            for (const pt of tactical.A.staging) rawCandidates.push({ point: pt, roleBonus: .12 });
            for (const pt of tactical.B.staging) rawCandidates.push({ point: pt, roleBonus: .12 });
            for (const pt of tactical.A.holds) rawCandidates.push({ point: pt, roleBonus: -.18 });
            for (const pt of tactical.B.holds) rawCandidates.push({ point: pt, roleBonus: -.18 });
          } else {
            for (const pt of tactical.A.holds) rawCandidates.push({ point: pt, roleBonus: .22 });
            for (const pt of tactical.B.holds) rawCandidates.push({ point: pt, roleBonus: .22 });
            for (const pt of tactical.A.entries) rawCandidates.push({ point: pt, roleBonus: .18 });
            for (const pt of tactical.B.entries) rawCandidates.push({ point: pt, roleBonus: .18 });
            for (const pt of tactical.A.retakeEntrances) rawCandidates.push({ point: pt, roleBonus: .14 });
            for (const pt of tactical.B.retakeEntrances) rawCandidates.push({ point: pt, roleBonus: .14 });
          }
          rawCandidates.push({ point: sites.A, roleBonus: -.2 }, { point: sites.B, roleBonus: -.2 });
        }
        const deduped: typeof rawCandidates = [];
        for (const item of rawCandidates) {
          const existing = deduped.find((d) => distance(d.point, item.point) < 1.2 && (d.point.level ?? "street") === (item.point.level ?? "street"));
          if (existing) {
            if (item.isWatch) existing.isWatch = true;
            if (item.isBomb) existing.isBomb = true;
            if (item.roleBonus > existing.roleBonus) existing.roleBonus = item.roleBonus;
          } else {
            deduped.push({ ...item });
          }
        }
        // A smoked angle is worth watching only with reason to expect someone behind it: the smoke costs more the
        // less lawful information the area holds (seeded audits: smoked-hold stares 2.4% -> 1.8% and 1.8% -> 1.1%).
        const ranked = deduped.flatMap((entry) => {
          const candidate = entry.point;
          const range = distance(p, candidate), eye = this.map.terrain.groundHeight(candidate) + 1.55;
          if (range <= 1.5 || !this.map.sightline(p, candidate, eyeY, eye)) return [];
          const area = this.map.intelArea(candidate);
          const zone = area === "A" ? "A_FORWARD" : area === "B" ? "B_FORWARD" : "MID_CONTROL";
          const clear = Math.exp(-Math.max(0, this.time - this.territory[p.team].zones[zone].clearedAt) / 10);
          const unchecked = sampleInfluenceUncertainty(grid, candidate, this.time);
          const smoke = p.knownSmokes.some((s) => liveSmokeOccludes(p, candidate, eyeY, eye, s, this.time));
          const predicted = predictions.find((h) => distance(h.point, candidate) < 1.2)?.confidence ?? 0;
          const intelStrength = assessment[area]?.strength ?? 0;
          let spawnBackPen = 0;
          if (ownSpawnDist > 10 && !entry.isBomb && predicted < .25 && intelStrength < .2 && distance(candidate, ownSpawn) < ownSpawnDist - 3) {
            const alignOwn = Math.cos(angle(heading(p, candidate) - heading(p, ownSpawn)));
            if (alignOwn > .65) spawnBackPen = (entry.isWatch ? .35 : .68) * (alignOwn - .4);
          }
          const contactBias = contact ? Math.cos(angle(heading(p, candidate) - heading(p, contact))) * .22 : 0;
          return [{
            point: candidate,
            score: .77 * intelStrength + .22 * unchecked - .35 * clear - (smoke ? .88 + .55 * (1 - Math.min(1, intelStrength)) : 0) + (entry.isWatch ? .62 : 0) + entry.roleBonus + predicted * .72 + (belief?.pressureAt(candidate, 2) ?? 0) * .18 + contactBias + .07 * Math.cos(angle(heading(p, candidate) - p.yaw)) - .19 * range / (range + 15) - spawnBackPen
          }];
        });
        point = selectLivePosition(ranked)?.point ?? this.pickOpenCorridorPoint(p, eyeY, contact ?? watch);
      } else if (!point) {
        // Proactive moving crosshair placement: scan visible map-derived threat apertures, exposure cones,
        // uncleared chokes, and lawful belief pockets instead of staring straight down the walking line.
        const crosshairSkill = this.skill(p, "crosshairPlacement", p.skills.mechanics);
        const awarenessSkill = this.skill(p, "awareness", p.skills.gameSense);
        const ownSpawn = this.map.definition.spawns[p.attacking ? "attackers" : "defenders"];
        const tactical = this.tactics;
        const grid = this.influenceGrid(p.team);
        const assessment = assessLiveIntel(p.intel, this.time, this.map.intelArea);
        const belief = this.diagnostics.staticRoles ? undefined : this.tacticalBeliefFor(p);
        const predictions = belief?.pockets.filter((h) => h.confidence > .16 && distance(p, h.point) < 28).slice(0, 3) ?? [];
        const dangerHere = livePositionDangerWeighted(this.map, p, liveThreatWeights(belief?.pockets ?? [], p), p.crouch);
        const exposureProbe = liveRouteLookAhead(p, p.path, 3.2);
        const rawMoving: { point: FpsPoint; bonus: number; isWatch?: boolean; isDanger?: boolean; isAperture?: boolean }[] = [];
        if (watch) rawMoving.push({ point: watch, bonus: .26, isWatch: true });
        if (dangerHere.watch && dangerHere.exposure > .12) {
          rawMoving.push({ point: dangerHere.watch, bonus: .38 + Math.min(.32, dangerHere.exposure * .45), isDanger: true });
        }
        for (const h of predictions) rawMoving.push({ point: h.point, bonus: .32 + h.confidence * .65 });
        for (const c of tactical.chokes) rawMoving.push({ point: c.center, bonus: .24 });
        rawMoving.push({ point: tactical.mid.window.hold, bonus: .26 }, { point: tactical.mid.control, bonus: .18 });
        const focusSite = this.bomb.status === "planted" ? (this.bomb.site ?? this.site) : this.site;
        const sitePool = p.attacking
          ? [...tactical[focusSite].holds, ...tactical[focusSite].retakeEntrances]
          : [...tactical[focusSite].entries, ...tactical[focusSite].postPlant];
        for (const pt of sitePool) rawMoving.push({ point: pt, bonus: .22 });
        if (ahead) {
          for (const ap of this.map.clearAngles(p, ahead).slice(0, 4)) {
            rawMoving.push({ point: ap.point, bonus: .34, isAperture: true });
          }
        }
        const ownDist = distance(p, ownSpawn);
        let bestMovePt: FpsPoint | undefined;
        let bestMoveScore = .30 + (1 - crosshairSkill) * .22;
        for (const cand of rawMoving) {
          const pt = cand.point;
          const dist = distance(p, pt);
          if (dist < 2.2 || dist > 28) continue;
          const offRoute = Math.abs(angle(heading(p, pt) - routeYaw));
          // Allow wide forward/side sweeps (~82 deg) so crossing Mid Bridge snaps onto Arcade / Mid Window without spinning backward.
          if (offRoute > 1.44) continue;
          const targetEye = this.map.terrain.groundHeight(pt) + 1.56;
          const visible = this.map.sightline(p, pt, eyeY, targetEye);
          const appearsAhead = !visible && !!exposureProbe && this.map.sightline(exposureProbe, pt,
            this.map.terrain.groundHeight(exposureProbe) + (p.crouch ? 1.08 : 1.6), targetEye);
          if (!visible && !appearsAhead) continue;
          const smoke = p.knownSmokes.some((s) => liveSmokeOccludes(p, pt, eyeY, targetEye, s, this.time));
          const unchecked = sampleInfluenceUncertainty(grid, pt, this.time);
          const area = this.map.intelArea(pt);
          const intelStrength = assessment[area]?.strength ?? 0;
          const pressure = belief?.pressureAt(pt, 2) ?? 0;
          let spawnPen = 0;
          if (ownDist > 10 && intelStrength < .2 && distance(pt, ownSpawn) < ownDist - 4) spawnPen = .55;
          const skillWeight = .55 + crosshairSkill * .35 + awarenessSkill * .25;
          const distFactor = dist < 18 ? 1 - dist / 36 : .5 - Math.min(.35, (dist - 18) / 30);
          const score = (cand.bonus + unchecked * (.48 + crosshairSkill * .36) + intelStrength * .62 + pressure * .22) * skillWeight
            + Math.cos(offRoute) * .24 + distFactor * .20 + (appearsAhead ? (.25 + .45 * unchecked) * awarenessSkill : 0)
            - (smoke ? .85 * (1 - Math.min(.7, intelStrength)) : 0) - spawnPen;
          if (score > bestMoveScore) {
            bestMoveScore = score;
            bestMovePt = pt;
          }
        }
        if (bestMovePt) {
          point = bestMovePt;
          movingThreatLock = true;
        } else {
          const watchVisible = watch && distance(p, watch) > 1.5 && distance(p, watch) < 26 && Math.abs(angle(heading(p, watch) - routeYaw)) < .7 && this.map.sightline(p, watch) ? watch : undefined;
          const cornerApex = !watchVisible && p.path.length > 1 && distance(p, p.path[0]) < 6.5 && Math.abs(angle(heading(p, p.path[1]) - routeYaw)) < .72 && this.map.sightline(p, p.path[1]) ? p.path[1] : undefined;
          point = watchVisible ?? cornerApex ?? ahead;
        }
      }
    }
    if (!point || distance(p, point) < .5) return;
    const focusDuration = source === "contact" ? .55 : holding ? .9 : (movingThreatLock ? .42 : .52);
    const changed = focus && distance(focus.point, point) > 1.5;
    if (!focus || passed || sourceTransition || this.time >= focus.until && changed) {
      p.aimFocus = {
        point: { ...point },
        eyeY: this.map.terrain.groundHeight(point) + 1.56,
        source,
        until: this.time + focusDuration,
        from: {
          x: p.x,
          z: p.z
        }
      };
      if (p.profile) {
        p.preparedError = preparedAngleError(p.profile, this.executionRandom, LIVE_WEAPONS[p.weapon].category === "sniper");
        // Keep exact human |preparedError| magnitude, but bias sign toward the open side of a corner rather than inside a door jamb.
        if (Math.abs(p.preparedError) > .004 && distance(p, point) > 2.5) {
          const checkDist = Math.min(4.5, distance(p, point) - .3);
          const eyeCheck = (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? 0);
          const baseYaw = heading(p, point);
          const clearAlong = (yawTest: number) => {
            const h = this.map.wallIntersections({ x: p.x, y: eyeCheck, z: p.z }, { x: p.x + Math.sin(yawTest) * checkDist, y: eyeCheck, z: p.z + Math.cos(yawTest) * checkDist });
            return h.length ? h[0].t * checkDist : checkDist;
          };
          const errClear = clearAlong(baseYaw + p.preparedError);
          if (errClear < checkDist - .05 && clearAlong(baseYaw - p.preparedError) > errClear + .25) {
            p.preparedError = -p.preparedError;
          }
        }
        p.motor.preAimError = Math.abs(p.preparedError);
      }
      if (p.preparedPitch === undefined || source === "contact") p.preparedPitch = (this.executionRandom() * 2 - 1) * (.0015 + Math.pow(1 - this.skill(p, "crosshairPlacement", p.skills.mechanics), 1.4) * .038);
    } else if (needPoint) focus.until = this.time + focusDuration;
    const curFocus = p.aimFocus!;
    this.turn(p, heading(p, curFocus.point) + (p.profile ? p.preparedError : 0));
    const crosshair = this.skill(p, "crosshairPlacement", p.skills.mechanics), at = curFocus.point;
    const d = distance(p, at), eye = (p.crouch ? 1.08 : 1.6) + p.jumpY;
    const focusY = curFocus.eyeY ?? this.map.terrain.groundHeight(at) + 1.55;
    const elevatedThreat = Math.abs(focusY - eye) > .45;
    const vertical = curFocus.source === "route" && !elevatedThreat && d < 8 ? 0 : Math.atan2(focusY - eye, Math.max(curFocus.source === "route" && !elevatedThreat ? 8 : 2.5, d));
    const limit = curFocus.source === "route" && !elevatedThreat ? .14 : .42;
    const targetPitch = Math.max(-limit, Math.min(limit, vertical)) + (p.preparedPitch ?? 0);
    const pitchError = targetPitch - p.pitch;
    const absPitchError = Math.abs(pitchError);
    const pitchGain = absPitchError > .14 ? 8 + crosshair * 10 : 3 + crosshair * 10;
    const sensFactor = p.mouseSensFactor ?? 1;
    const maxPitchRate = (absPitchError > .14 ? 3.0 + crosshair * 2.2 : .85 + crosshair * .55) * Math.max(.75, Math.min(1.35, sensFactor));
    const correction = pitchError * (1 - Math.exp(-pitchGain * LIVE_FPS_STEP));
    p.pitch += Math.max(-maxPitchRate * LIVE_FPS_STEP, Math.min(maxPitchRate * LIVE_FPS_STEP, correction));
  }
  /** Contact starts an outcome-scored movement choice, never an unconditional right-of-way rule. */
  private learnedContactMotion(p:Actor,wish:FpsPoint,nearby:Actor[]):FpsPoint  {
    const length = Math.hypot(wish.x, wish.z);
    if (this.phase !== "live" || p.humanControlled || p.target || p.peek || p.channel || p.jump || p.utilityPreparation || length < .1) {
      p.trafficChoice = undefined;
      p.trafficBlockedAt = undefined;
      return wish;
    }
    const learner = this.movementLearner(p.team), choice = p.trafficChoice;
    const elapsedChoice = choice ? 1.35 - (choice.until - this.time) : 0;
    const blockerNow = choice ? this.actors.find((a) => a.id === choice.blockerId && a.hp > 0) : undefined;
    const blockerCleared = !!choice && elapsedChoice >= .26 && (!blockerNow || distance(p, blockerNow) > 1.58 || (blockerNow.x - p.x) * choice.forward.x + (blockerNow.z - p.z) * choice.forward.z < .02 || Math.abs((blockerNow.x - p.x) * choice.forward.z - (blockerNow.z - p.z) * choice.forward.x) > .92);
    const holdsLane = choice?.action === "back" || choice?.action === "left" || choice?.action === "right";
    const stepComplete = !!choice && !!choice.point && distance(p, choice.point) < .16 && (!holdsLane || blockerCleared || elapsedChoice >= .65);
    const stalledPassive = !!choice && (choice.action === "advance" || choice.action === "wait") && elapsedChoice >= .22 && p.speed < .12 && (!blockerNow || blockerNow.speed < .35);
    if (choice && (this.time >= choice.until || blockerCleared || stepComplete || stalledPassive)) {
      const other = blockerNow;
      const own = (p.x - choice.from.x) * choice.forward.x + (p.z - choice.from.z) * choice.forward.z;
      const teammate = other ? (other.x - choice.otherFrom.x) * choice.otherForward.x + (other.z - choice.otherFrom.z) * choice.otherForward.z : 0;
      const cleared = other && distance(p, other) > 1.5 && teammate > .4 ? .45 : 0;
      learner?.recordTraffic({
        context: choice.context,
        action: choice.action,
        reward: clamp(own * .25 + teammate * .4 + cleared - .18, -1, 1)
      });
      p.trafficChoice = undefined;
      if (own > .24 || teammate > .35 || stepComplete) p.trafficBlockedAt = undefined;
    }
    if (!p.trafficChoice) {
      const forward = {
        x: wish.x / length,
        z: wish.z / length
      };
      const slowing = p.speed < Math.min(.75, length * .5);
      const blocker = nearby.find((a) => {
        if (a.team !== p.team) return false;
        const d = distance(p, a);
        const along = (a.x - p.x) * forward.x + (a.z - p.z) * forward.z;
        const lateral = Math.abs((a.x - p.x) * forward.z - (a.z - p.z) * forward.x);
        if (along <= 0 || lateral >= .92) return false;
        if (slowing && d < 1.24) return true;
        const aHeadDot = (a.vx * forward.x + a.vz * forward.z) / (a.speed || 1);
        return d < 1.52 && (a.speed < .45 || a.speed > .3 && aHeadDot < -.25);
      });
      if (!blocker) {
        p.trafficBlockedAt = undefined;
        return wish;
      }
      p.trafficBlockedAt ??= this.time;
      const blockerHeadDot = (blocker.vx * forward.x + blocker.vz * forward.z) / (blocker.speed || 1);
      const waitDelay = p.speed < .35 || distance(p, blocker) < 1.12 || blocker.speed < .35 || (blocker.speed > .3 && blockerHeadDot < -.25) ? .03 : .10;
      if (this.time - p.trafficBlockedAt < waitDelay) return wish;
      const next = blocker.path[0], dx = next ? next.x - blocker.x : blocker.vx, dz = next ? next.z - blocker.z : blocker.vz, n = Math.hypot(dx, dz) || 1;
      const otherForward = {
        x: dx / n,
        z: dz / n
      }, dot = forward.x * otherForward.x + forward.z * otherForward.z;
      const pointClear = (point: FpsPoint) => this.map.movementSegmentClear(p, point) && nearby.every((a) => {
        const sdx = point.x - p.x, sdz = point.z - p.z, den = sdx * sdx + sdz * sdz;
        const t = den > 1e-6 ? clamp(((a.x - p.x) * sdx + (a.z - p.z) * sdz) / den, 0, 1) : 0;
        return distance(point, a) > .94 && distance({
          x: p.x + sdx * t,
          z: p.z + sdz * t
        }, a) >= Math.min(.91, distance(p, a) - .005);
      });
      const leftDiag: FpsPoint = { x: p.x + forward.x * .72 - forward.z * 1.12, z: p.z + forward.z * .72 + forward.x * 1.12, level: p.level };
      const rightDiag: FpsPoint = { x: p.x + forward.x * .72 + forward.z * 1.12, z: p.z + forward.z * .72 - forward.x * 1.12, level: p.level };
      const lateralPoint = (side: -1 | 1): FpsPoint | undefined => {
        for (const offset of [LIVE_ACTOR_RADIUS * 2 + .25, LIVE_ACTOR_RADIUS * 2 + .15, LIVE_ACTOR_RADIUS * 2]) {
          const point = {
            x: p.x - forward.z * side * offset,
            z: p.z + forward.x * side * offset,
            level: p.level
          };
          if (pointClear(point)) return point;
        }
        return undefined;
      };
      const targets: Partial<Record<FpsTrafficAction, FpsPoint>> = {
        left: pointClear(leftDiag) ? leftDiag : lateralPoint(1),
        right: pointClear(rightDiag) ? rightDiag : lateralPoint(-1),
        back: {
          x: p.x - forward.x * 2.4,
          z: p.z - forward.z * 2.4,
          level: p.level
        }
      };
      const candidates: FpsTrafficAction[] = ["advance", "wait"];
      for (const action of [
        "left",
        "right",
        "back"
      ] as const) {
        const point = targets[action];
        if (point && pointClear(point)) candidates.push(action);
      }
      const context: FpsTrafficContext = `${dot > .6 ? "following" : dot < -.6 ? "opposing" : "crossing"}:${candidates.includes("left") || candidates.includes("right") ? "open" : "tight"}`;
      const belief = this.tacticalBeliefFor(p);
      const values = scoreFpsTrafficOptions({
        blockedSeconds: this.time - p.trafficBlockedAt,
        blockerFlow: blocker.speed / LIVE_WALK_SPEED,
        alignment: dot,
        urgency: clamp(1 - this.remaining / 40, 0, 1),
        options: candidates.map((action) => {
          const point = targets[action];
          const lateralClear = point ? Math.abs((point.x - blocker.x) * forward.z - (point.z - blocker.z) * forward.x) : 0;
          return {
            action,
            progress: point ? ((point.x - p.x) * forward.x + (point.z - p.z) * forward.z) / 2.4 : 0,
            clearance: point ? clamp(Math.max((distance(point, blocker) - distance(p, blocker)) / 1.5, (lateralClear - .45) / .85), 0, 1) : 0,
            exposure: point ? Math.max(0, belief.pressureAt(point, 1) - belief.pressureAt(p, 0)) : 0
          };
        })
      });
      const action = learner ? learner.chooseTraffic(context, candidates, this.movementRandom, values) : chooseFpsTrafficAction(this.untrainedTraffic, context, candidates, this.movementRandom, false, values);
      p.trafficChoice = {
        context,
        action,
        point: targets[action],
        until: this.time + 1.35,
        from: {
          x: p.x,
          z: p.z
        },
        forward,
        blockerId: blocker.id,
        otherFrom: {
          x: blocker.x,
          z: blocker.z
        },
        otherForward
      };
    }
    const active = p.trafficChoice!;
    if (active.action === "advance") return wish;
    if (!active.point) return {
      x: 0,
      z: 0
    };
    const d = distance(p, active.point), stepSpeed = Math.max(LIVE_WALK_SPEED, length * .82), speed = Math.min(stepSpeed, d / LIVE_FPS_STEP);
    return d < .08 ? {
      x: 0,
      z: 0
    } : {
      x: (active.point.x - p.x) / d * speed,
      z: (active.point.z - p.z) / d * speed
    };
  }
  private hasStandingHeadroom(p:Actor):boolean  {
    const y = p.jumpY ?? this.map.terrain.groundHeight(p);
    return !this.map.collisionSolids.some((w) => (w.baseY ?? 0) >= y + .85 && (w.baseY ?? 0) < y + 1.72 && w.height > y + 1.3 && segmentHitsWall(p, p, w, .35 - .001));
  }
  private tryStartJump(p:Actor,jumpVy=LIVE_JUMP_VELOCITY,crouchJump=false,launchWish?:FpsPoint):boolean  {
    // Game rule: nobody leaves the ground during the buy phase (bots and a person alike).
    if (p.hp <= 0 || this.phase === 'freeze' || !canInitiateLiveJump(p, this.time) || p.vaultDrop) return false;
    p.jump = true;
    p.jumpVy = jumpVy;
    const lv = launchWish && Math.hypot(launchWish.x, launchWish.z) > .05 ? {
      vx: launchWish.x,
      vz: launchWish.z
    } : {
      vx: p.vx,
      vz: p.vz
    };
    p.airLaunchVx = lv.vx;
    p.airLaunchVz = lv.vz;
    if (crouchJump) {
      p.crouch = true;
      p.airCrouchTuck = true;
    } else p.airCrouchTuck = p.crouch;
    if (p.scopeState === "scoped" || p.scopeState === "raising") {
      p.scopeState = "hip";
      p.scopeLevel = 0;
      p.scopeUntil = 0;
      p.scopedAt = undefined;
    }
    if (p.channel > 0) this.cancelObjectiveChannel(p);
    this.jumpSound(p, "takeoff");
    return true;
  }
  private botJumpValue(p: Actor, gain: number, keepAim: boolean): number {
    const readiness = (p.equipped === p.weapon ? 1 : 0) * Math.exp(-(p.weaponReady + p.reload) * 3) * Math.min(1, p.ammo / 2);
    const contact = Math.exp(-Math.max(0, this.time - Math.max(p.contactAt, p.damageAt)) / 2.5);
    const noiseMasked = Math.exp(-Math.max(0, this.time - Math.max(p.lastShot, p.underFireAt ?? -100)) / .8);
    return scoreLiveBotJump({
      gain,
      urgency: Math.max(this.objectiveTimePressure(p),clamp(1 - this.remaining / 35, 0, 1)),
      control: this.moveSkill(p),
      preference: clamp(.84 * this.tVal(p, "jumpPeek") + .16 * (p.jumpConfidence ?? .5), 0, 1),
      noiseCost: this.tVal(p, "silentMovement") * contact * (1 - noiseMasked),
      aimCost: readiness * (keepAim ? 1 : .18 * contact),
      exposureCost: contact * (.45 + Math.max(0, 1 - p.hp / 100) * .55),
      taskCost: (p.bomb ? .55 : 0) + (p.smokeLineupId ? .45 : 0),
      sinceJump: this.time - (p.lastBotJumpAt ?? -Infinity)
    });
  }
  private canChooseBotJump(p: Actor): boolean {
    return p.hp > 0 && canInitiateLiveJump(p, this.time) && !p.vaultDrop && !p.utilityPreparation;
  }
  private startBotJump(p: Actor, jumpVy = LIVE_JUMP_VELOCITY, crouch = false, wish?: FpsPoint): boolean {
    if (!this.tryStartJump(p, jumpVy, crouch, wish)) return false;
    p.lastBotJumpAt = this.time;
    return true;
  }
  private freeJumpLanding(p: Actor, wish: FpsPoint) {
    const duration = 2 * LIVE_JUMP_VELOCITY / LIVE_JUMP_GRAVITY;
    const pointAt = (t: number) => ({
      x: p.x + wish.x * t,
      z: p.z + wish.z * t,
      level: p.level
    });
    const landing = pointAt(duration);
    if (!this.map.walkable(landing) || this.map.terrain.riverWater(landing) || this.activeFireAt(landing, .35)) return;
    const floor = this.map.terrain.groundHeight(landing);
    if (Math.abs(floor - p.jumpY) > .24) return;
    const bodyHeight = p.crouch ? LIVE_CROUCH_BODY_HEIGHT : LIVE_STAND_BODY_HEIGHT;
    let previous: FpsPoint = p;
    for (let i = 1; i <= 6; i++) {
      const t = duration * i / 6, point = pointAt(t);
      const feet = Math.max(floor, p.jumpY + LIVE_JUMP_VELOCITY * t - .5 * LIVE_JUMP_GRAVITY * t * t);
      if (this.map.actorSolids(point, feet, bodyHeight).some((wall) => segmentHitsWall(previous, point, wall, .35))) return;
      previous = point;
    }
    if (this.actors.some((a) => a !== p && a.hp > 0 && Math.abs(a.jumpY - floor) < .85 && distance(a, landing) < 2 * .35)) return;
    return landing;
  }
  /**
   * Dropping off a ledge is the bot's own route choice, read from the terrain rather than authored drop spots:
   * looking off the edge along its route, where would it land, can its body clear the gap (the vault
   * traversal's own rule: anything up to knee-and-a-half height is climbed over), and how much walking does
   * it save to its goal? The saving, less the forecast danger at the landing, feeds the jump decision.
   */
  private chooseLedgeDrop(p: Actor): { landing: FpsPoint; landingY: number; gain: number } | undefined {
    const goal = p.goal ?? p.path[p.path.length - 1];
    if (!goal || this.time < (this.ledgeScanAt.get(p.id) ?? -Infinity)) return undefined;
    this.ledgeScanAt.set(p.id, this.time + .3);
    const terrain = this.map.terrain, curH = terrain.groundHeight(p);
    if (Math.abs(p.jumpY - curH) > .35) return undefined;
    const clearanceY = curH + 1.05;
    // A bot without a path is either standing still on purpose or stranded on a platform no route leaves. Only
    // the stranded one (a goal elsewhere and no walkable route to it) looks off every edge for a way down.
    const pathless = !p.path.length;
    if (pathless && (distance(p, goal) <= 1.5 || Number.isFinite(this.map.pathLength(p, goal)))) return undefined;
    const towardGoal = heading(p, goal), towardNext = p.path[0] ? heading(p, p.path[0]) : towardGoal;
    const headings = pathless ? Array.from({ length: 8 }, (_, i) => towardGoal + i * Math.PI / 4)
      : [towardGoal, towardNext, towardGoal + .6, towardGoal - .6, towardGoal + 1.2, towardGoal - 1.2];
    const landings: { landing: FpsPoint; landingY: number; hop: number }[] = [];
    for (const h of headings) for (const hop of [1.8, 2.6, 3.4]) {
      const raw = { x: p.x + Math.sin(h) * hop, z: p.z + Math.cos(h) * hop };
      const floor = terrain.floorAt(raw, curH);
      if (curH - floor < .75 || curH - floor > LIVE_MAX_LEDGE_DROP) continue;
      const landing = (['street', 'canal', 'upper'] as const).map(level => level === 'street' ? { ...raw } : { ...raw, level })
        .find(c => terrain.levelAllowed(c) && Math.abs(terrain.groundHeight(c) - floor) < .08 && this.map.walkable(c));
      if (!landing || terrain.riverWater(landing) || this.activeFireAt(landing, .4)) continue;
      if (landings.some(l => distance(l.landing, landing) < .8)) continue;
      // Standing room: no deck of a higher level over the body's footprint and no solid overlapping the body.
      const landingLevel = (landing as FpsPoint).level ?? 'street';
      const footprint = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([ox, oz]) => ({ x: landing.x + ox * LIVE_ACTOR_RADIUS, z: landing.z + oz * LIVE_ACTOR_RADIUS }));
      const overhead = (['street', 'upper'] as const).filter(level => level !== landingLevel).some(level => footprint.some(at => {
        const above = level === 'street' ? at : { ...at, level };
        if (!terrain.levelAllowed(above)) return false;
        const deck = terrain.groundHeight(above);
        return deck > floor + .1 && deck < floor + LIVE_STAND_BODY_HEIGHT + .1;
      }));
      if (overhead || this.map.actorSolids(landing, floor, LIVE_STAND_BODY_HEIGHT).some(w => segmentHitsWall(landing, landing, w, LIVE_ACTOR_RADIUS))) continue;
      let previous: FpsPoint = p, clear = true;
      for (let i = 1; i <= 6 && clear; i++) {
        const point = { x: p.x + (landing.x - p.x) * i / 6, z: p.z + (landing.z - p.z) * i / 6, level: p.level };
        clear = !this.map.actorSolids(point, curH, 1.3).some(w => w.height > clearanceY && segmentHitsWall(previous, point, w, .35));
        previous = point;
      }
      if (clear) landings.push({ landing, landingY: floor, hop });
    }
    if (!landings.length) return undefined;
    // Only a pathless bot reaching this point is stranded; a bot following a path without a computable route
    // to its goal does not jump on that basis.
    const stranded = pathless, walking = stranded ? Infinity : this.map.pathLength(p, goal);
    if (!stranded && !Number.isFinite(walking)) return undefined;
    const belief = this.tacticalBeliefFor(p);
    const best = landings.map(l => {
      const via = l.hop + this.map.pathLength(l.landing, goal);
      // A stranded bot gains the whole route from any landing that has one.
      const saved = stranded ? (Number.isFinite(via) ? Infinity : -Infinity) : walking - via;
      return { ...l, gain: Math.min(1.2, saved / LIVE_RUN_SPEED / 3) - belief.pressureAt(l.landing, 1) * .6 };
    }).filter(l => Number.isFinite(l.gain)).sort((a, b) => b.gain - a.gain)[0];
    return best && best.gain > 0 ? { landing: best.landing, landingY: best.landingY, gain: best.gain } : undefined;
  }
  private tryBotEvasiveJump(p: Actor, dt: number): boolean {
    const next = p.path[0], threat = p.underFireFrom;
    if (!next || !threat || !p.underFireGun || p.retreatUntil <= this.time || !this.canChooseBotJump(p)) return false;

    const fireAge = this.time - (p.underFireAt ?? -Infinity);
    const sustainedFire = Math.max(0, (p.underFireCount ?? 0) - 1) * .34;
    const confirmedHit = p.underFireKind === 'hit' ? .56 : 0;
    const pressure = clamp(sustainedFire + confirmedHit, 0, 1) * Math.exp(-Math.max(0, fireAge) / .45);
    const urgency = pressure * (.73 + .42 * (1 - p.hp / 100));
    if (this.botJumpValue(p, urgency * 1.32, false) <= 0) return false;

    const travel = distance(p, next);
    const airtime = 2 * LIVE_JUMP_VELOCITY / LIVE_JUMP_GRAVITY;
    const speed = Math.min(LIVE_RUN_SPEED * .92, travel / airtime);
    const yaw = heading(p, next);
    const wish = { x: Math.sin(yaw) * speed, z: Math.cos(yaw) * speed };
    const landing = this.freeJumpLanding(p, wish);
    if (!landing || distance(p, landing) < LIVE_ACTOR_RADIUS) return false;

    const threatEye = this.map.terrain.groundHeight(threat) + 1.55;
    const eyeHeight = p.crouch ? 1.08 : 1.6;
    const coverAt = (point: FpsPoint, feet: number) =>
      this.map.sightBlocker(threat, point, threatEye, feet + eyeHeight);
    const currentCover = coverAt(p, p.jumpY);
    const landingFloor = this.map.terrain.groundHeight(landing);
    const landingCover = coverAt(landing, landingFloor);
    if (!landingCover || landingCover.id === currentCover?.id || landingCover.bulletPenetration) return false;

    const step = { x: p.x + wish.x * airtime * .45, z: p.z + wish.z * airtime * .45, level: p.level };
    const runGetsCoverEarly = this.map.movementSegmentClear(p, step)
      && coverAt(step, this.map.terrain.groundHeight(step))?.id === landingCover.id;
    const apex = { x: (p.x + landing.x) / 2, z: (p.z + landing.z) / 2, level: p.level };
    const apexY = p.jumpY + LIVE_JUMP_VELOCITY ** 2 / (2 * LIVE_JUMP_GRAVITY);
    const givesUpCover = coverAt(apex, this.map.terrain.groundHeight(apex)) && !coverAt(apex, apexY);
    const gain = urgency * (runGetsCoverEarly ? .22 : 1.32) - (givesUpCover ? .65 : 0);
    if (this.botJumpValue(p, gain, false) <= 0 || !this.startBotJump(p, LIVE_JUMP_VELOCITY, false, wish)) return false;
    this.applyMotion(p, wish, dt, 'run');
    p.action = 'Jumping for cover';
    return true;
  }
  private applyMotion(p:Actor,wish:FpsPoint,dt:number,stance:LiveStance) {
    const inCombatBrake = !!p.target && this.time - p.seenAt < .5;
    if (p.profile && !p.humanControlled) {
      if (Math.hypot(wish.x, wish.z) < .1 && p.speed > .03) {
        if (p.brakeAt === undefined) {
          const delay = (1 - this.skill(p, "movementControl", 0)) * (inCombatBrake ? .045 : .1);
          p.brakeAt = this.time + delay;
          p.motor.brakeDelay = delay;
        }
        if (this.time < p.brakeAt) wish = {
          x: p.vx,
          z: p.vz
        };
      } else if (Math.hypot(wish.x, wish.z) > .1) p.brakeAt = undefined;
    }
    const occupied = (point: FpsPoint) => this.actors.some((a) => a !== p && a.hp > 0 && Math.abs(a.jumpY - p.jumpY) < .85 && distance(point, a) < .92 && distance(point, a) < distance(p, a));
    const nearby = this.actors.filter((a) => a !== p && a.hp > 0 && Math.abs(a.jumpY - p.jumpY) < .85 && distance(p, a) < 2.5);
    wish = this.learnedContactMotion(p, wish, nearby);
    const overheadClear = !p.wasCrouched || p.crouch || p.jump || this.hasStandingHeadroom(p);
    const interaction = applyLiveMovementInteractions(p, wish, stance, this.time, dt, overheadClear);
    wish = interaction.wish;
    stance = interaction.stance;
    const allyMovingAhead = nearby.some((a) => {
      const d = distance(p, a), n = Math.hypot(wish.x, wish.z);
      return a.team === p.team && a.speed > .25 && n > .01 && d < 2.4 && ((a.x - p.x) * wish.x + (a.z - p.z) * wish.z) / n > 0 && Math.abs((a.x - p.x) * wish.z - (a.z - p.z) * wish.x) / n < .85;
    });
    const tagScale = liveTagSpeedScale(p.tagSlow, p.tagAt, p.tagUntil, this.time);
    if (tagScale < 1 && Math.hypot(wish.x, wish.z) > .05) wish = {
      x: wish.x * tagScale,
      z: wish.z * tagScale
    };
    const launch = p.jump && Math.hypot(p.airLaunchVx ?? 0, p.airLaunchVz ?? 0) >= .05 ? {
      vx: p.airLaunchVx ?? 0,
      vz: p.airLaunchVz ?? 0
    } : undefined;
    let velocity = advanceLiveVelocity(p, wish, dt, inCombatBrake ? this.moveSkill(p) : p.profile ? .5 : p.skills.mechanics, p.jump, inCombatBrake, launch);
    if (tagScale < 1 && !p.jump) {
      const maxTagged = (p.crouch ? liveEffectiveCrouchSpeed(p.crouchFatigue ?? 0) : p.equipped === "knife" ? LIVE_KNIFE.runSpeed : LIVE_RUN_SPEED) * tagScale;
      const vMag = Math.hypot(velocity.vx, velocity.vz);
      if (vMag > maxTagged && vMag > 1e-6) {
        const clamped = vMag + (maxTagged - vMag) * .65;
        velocity = {
          vx: velocity.vx / vMag * clamped,
          vz: velocity.vz / vMag * clamped
        };
      }
    }
    const span = liveActorCollisionSpan(p.jumpY, p.crouch, p.jump);
    const railVaultActive = !p.vaultDrop && p.jump && (p.crouch || p.airCrouchTuck || p.jumpY >= this.map.terrain.groundHeight(p) + .24);
    let moved = {
      ...moveFpsActor(p, {
        x: velocity.vx * dt,
        z: velocity.vz * dt
      }, LIVE_ACTOR_RADIUS, this.map.actorSolids(p, span.footY, span.bodyHeight, railVaultActive)),
      level: p.level
    };
    if (p.level === "upper" && !this.map.terrain.levelAllowed(moved)) {
      const canalPt: FpsPoint = {
        ...moved,
        level: "canal"
      }, streetPt: FpsPoint = {
        ...moved,
        level: undefined
      };
      moved.level = this.map.terrain.levelAllowed(canalPt) && this.map.terrain.groundHeight(canalPt) >= this.map.terrain.groundHeight(streetPt) ? "canal" : undefined;
    } else if (p.level !== "canal" && p.level !== "upper" && this.map.terrain.canalArea(moved) && !this.map.terrain.levelAllowed(moved) && p.jumpY >= this.map.terrain.groundHeight({
      ...moved,
      level: "canal"
    }) - .24) moved.level = "canal";
    else if (p.level === "canal" && !this.map.terrain.canalArea(moved) && !this.map.terrain.riverWater(moved)) {
      const streetPt = {
        x: moved.x,
        z: moved.z,
        level: undefined
      };
      if (this.map.terrain.levelAllowed(streetPt) && this.map.terrain.groundHeight(streetPt) <= span.footY + .24) moved.level = undefined;
    }
    if (this.map.terrain.riverWater(moved)) {
      const slideX = {
        x: moved.x,
        z: p.z,
        level: p.level
      }, slideZ = {
        x: p.x,
        z: moved.z,
        level: p.level
      };
      moved = !this.map.terrain.riverWater(slideX) && this.map.terrain.terrainPathClear(p, slideX, span.footY) ? slideX : !this.map.terrain.riverWater(slideZ) && this.map.terrain.terrainPathClear(p, slideZ, span.footY) ? slideZ : {
        x: p.x,
        z: p.z,
        level: p.level
      };
    }
    const levelChanged = p.level !== moved.level;
    const smoothLevelStep = levelChanged && !this.map.terrain.riverWater(moved) && this.map.terrain.levelAllowed(moved) && this.map.terrain.groundHeight(moved) <= span.footY + .24;
    const airborneDropOver = p.jump && !this.map.terrain.riverWater(moved) && this.map.terrain.levelAllowed(moved) && this.map.terrain.groundHeight(moved) <= p.jumpY + .05;
    if (!(levelChanged && (moved.level === "canal" && this.map.terrain.canalArea(moved) || p.level === "upper") && this.map.terrain.groundHeight(moved) < p.jumpY - .24) && !smoothLevelStep && !airborneDropOver && !this.map.terrain.terrainPathClear(p, moved, span.footY)) {
      const slideX = {
        x: moved.x,
        z: p.z,
        level: p.level
      }, slideZ = {
        x: p.x,
        z: moved.z,
        level: p.level
      };
      moved = this.map.terrain.terrainPathClear(p, slideX, span.footY) ? slideX : this.map.terrain.terrainPathClear(p, slideZ, span.footY) ? slideZ : {
        x: p.x,
        z: p.z,
        level: p.level
      };
    }
    if (occupied(moved)) {
      const stepX = moved.x - p.x, stepZ = moved.z - p.z, stepLen = Math.hypot(stepX, stepZ);
      let slid;
      if (stepLen > 1e-5) {
        let blocker, bestDist = Infinity;
        for (const a of nearby) {
          const dm = distance(moved, a), dp = distance(p, a);
          if (dm < .92 && dm < dp && dm < bestDist) {
            bestDist = dm;
            blocker = a;
          }
        }
        if (blocker) {
          const dp = distance(p, blocker);
          if (dp > 1e-5) {
            const nx = (blocker.x - p.x) / dp;
            const tx = -((blocker.z - p.z) / dp), tz = nx;
            const tang = stepX * tx + stepZ * tz;
            if (Math.abs(tang) > stepLen * .35) {
              const cand = {
                ...moveFpsActor(p, {
                  x: tx * tang,
                  z: tz * tang
                }, LIVE_ACTOR_RADIUS, this.map.actorSolids(p, p.jumpY, p.crouch ? 1.3 : 1.72)),
                level: p.level
              };
              if (this.map.terrain.terrainPathClear(p, cand, p.jumpY) && !occupied(cand) && distance(cand, blocker) >= Math.max(.92, dp - 1e-4)) slid = cand;
            }
          }
        }
      }
      moved = slid ?? {
        x: p.x,
        z: p.z,
        level: p.level
      };
    }
    const bounds = this.map.definition.bounds;
    moved.x = Math.max(bounds.clampMinX, Math.min(bounds.clampMaxX, moved.x));
    moved.z = Math.max(bounds.clampMinZ, Math.min(bounds.clampMaxZ, moved.z));
    p.vx = (moved.x - p.x) / dt;
    p.vz = (moved.z - p.z) / dt;
    p.speed = Math.hypot(p.vx, p.vz);
    if (p.speed > .25) p.movingAt = this.time;
    if (p.channel > 0 && (p.jump || p.speed > .35)) this.cancelObjectiveChannel(p);
    if (p.speed > .12 || p.jump || !p.crouch && p.wasCrouched) p.stillSince = this.time;
    p.wasCrouched = p.crouch;
    if (Math.hypot(wish.x, wish.z) > .15 && !allyMovingAhead) {
      if (!p.progressAnchor || p.progressAt === undefined) {
        p.progressAnchor = {
          x: moved.x,
          z: moved.z,
          level: moved.level
        };
        p.progressAt = this.time;
      } else if (distance(moved, p.progressAnchor) >= .28) {
        p.progressAnchor = {
          x: moved.x,
          z: moved.z,
          level: moved.level
        };
        p.progressAt = this.time;
        p.stuckFor = 0;
        p.lastMoved = this.time;
      } else if (this.time - p.progressAt >= .55) p.stuckFor += dt;
    } else {
      p.progressAnchor = {
        x: moved.x,
        z: moved.z,
        level: moved.level
      };
      p.progressAt = this.time;
      if (p.speed > .03 || allyMovingAhead) {
        p.lastMoved = this.time;
        p.stuckFor = 0;
      }
    }
    const oldGround = p.jumpY, ground = this.map.supportHeight(moved, span.footY);
    if (!p.jump) {
      if (oldGround - ground > .24) {
        p.jump = true;
        p.jumpVy = 0;
        p.airLaunchVx = p.vx;
        p.airLaunchVz = p.vz;
        p.airCrouchTuck = p.crouch;
        if (p.scopeState === "scoped" || p.scopeState === "raising") {
          p.scopeState = "hip";
          p.scopeLevel = 0;
          p.scopeUntil = 0;
          p.scopedAt = undefined;
        }
        if (p.channel > 0) this.cancelObjectiveChannel(p);
      } else p.jumpY = ground;
    }
    p.groundY = ground;
    if (moved.x !== p.x || moved.z !== p.z || moved.level !== p.level || p.jumpY !== oldGround) this.visTickCache.clear();
    p.x = moved.x;
    p.z = moved.z;
    p.level = moved.level;
    p.stance = Math.hypot(wish.x, wish.z) < .1 ? p.speed > .12 ? "brake" : p.crouch ? "crouch" : "hold" : stance;
    if (p.bomb && this.bomb.status === "carried") {
      this.bomb.x = p.x;
      this.bomb.z = p.z;
      this.bomb.level = p.level;
    }
    if (p.speed > 2.5 && this.time >= p.nextFootstep) {
      p.nextFootstep = this.time + .44;
      this.hear(p, 17);
    }
    if (p.speed > .65 && this.time >= p.nextAudioFootstep) {
      const stance = p.crouch ? "crouch" : p.speed > 2.5 ? "run" : "walk";
      this.audioCues.push({
        kind: "footstep",
        stance,
        x: p.x,
        y: p.jumpY,
        level: p.level,
        surface: this.map.surfaceAt(p, p.jumpY),
        z: p.z
      });
      p.nextAudioFootstep = this.time + (stance === "crouch" ? .72 : stance === "run" ? .34 : .52);
    }
  }
  private shouldCreep(p: Actor, next: FpsPoint, livingEnemies: number, hasNearbyIntel: boolean, openingRollout: boolean, urgent: boolean, flashGo: boolean, supportedBreach: boolean, isClutch: boolean, inUnderpass: boolean): boolean {
    if (livingEnemies <= 0 || openingRollout || urgent || flashGo || supportedBreach || !!p.smokeLineupId || this.heardBombDefuseActive(p)) return false;
    if (p.tradeSwing || p.punishWindow || (!!p.tradeContext && this.time < p.tradeContext.until)) return false;
    const order = this.informationOrders[p.team];
    if (p.attacking && order.mode === "execute" && order.reason?.startsWith("Quiet contact")) return true;
    const midZ = (this.map.definition.spawns.attackers.z + this.map.definition.spawns.defenders.z) * .5;
    const spawnDir = Math.sign(this.map.definition.spawns.defenders.z - this.map.definition.spawns.attackers.z) || 1;
    const onEnemyHalf = !p.attacking ? (p.z - midZ) * (this.map.definition.spawns.attackers.z - midZ) >= 0 : (p.z - midZ) * (this.map.definition.spawns.defenders.z - midZ) >= 0;
    const inOwnDeepHalf = p.attacking ? (p.z - midZ) * spawnDir < -10 : (p.z - midZ) * spawnDir > 12;
    const uncertainty = this.routeUncertaintyAt(p, next);
    const activeObj = this.bomb.status === "planted" ? this.bomb : this.map.definition.sites[order.site ?? this.site];
    const distObj = distance(p, activeObj);
    const nearBeliefs = liveIntelBeliefs(p.intel, this.time).filter((c) => c.certainty > .3 && c.age < 6);
    const nearestThreat = nearBeliefs.length ? Math.min(...nearBeliefs.map((c) => distance(p, c))) : hasNearbyIntel ? 16 : undefined;
    const loudRush = p.attacking && this.roundVariant < this.attackPlay.rushBelow && this.liveElapsed < 24;
    const loudBreach = p.attacking && order.mode === "execute" && order.executePhase === "breach" && liveOrderActive(order, this.time) && !order.reason.startsWith("Quiet contact");
    const noiseMasked = this.noiseMasks.some((m) => m.until > this.time && distance(p, m) <= m.radius + 4);
    const loudTeamFight = this.actors.some((a) => a.team === p.team && a.hp > 0 && this.time - a.lastShot < 1.6 && distance(p, a) < 12) || loudRush || loudBreach;
    const extraUrgency = .55 * this.traderCatchUp(p) + (p.bomb && (order.mode === "execute" || order.mode === "rotate") && liveOrderActive(order, this.time) && distObj > 22 ? .45 : 0);
    const stealthExtra = (p.territoryTask?.creep ? .3 : 0) + (p.flankTiming?.triggered ? .45 : 0);
    return !evaluateMovementUrgency({
      objectiveUrgency: this.objectiveTimePressure(p) + extraUrgency,
      distanceToObjective: distObj,
      onEnemyHalf,
      nearestThreatDistance: nearestThreat,
      recentCombatAge: this.time - Math.max(p.underFireAt ?? -100, p.lastExposedAt ?? -100),
      silentPreference: clamp(this.tVal(p, "silentMovement") + stealthExtra, 0, 1.2),
      knifeMobility: this.tVal(p, "knifeMobility"),
      noiseMasked,
      loudTeamFight,
      inUnderpass,
      isLurker: this.duty(p) === "lurker" || !!p.tacticalChoice?.key.startsWith("lurk:"),
      isClutch,
      clutchPatience: this.tVal(p, "clutchPatience"),
      clutchAggression: this.tVal(p, "clutchAggression"),
      uncertainty: Math.max(uncertainty,p.approachContext?.expectedThreat??0,p.approachContext?.uncheckedUncertainty??0),
      inOwnDeepHalf,
      decision: p.decision
    }).preferSprint;
  }
  private travelShortcut(p:Actor,dt:number,keepAim:boolean):boolean  {
    const routes = this.map.definition.jumpShortcuts;
    if (!routes) return false;
    const goal = p.goal;
    if (!goal || p.channel > 0 || p.utilityPreparation) {
      if (p.travelJump) {
        p.travelJump = undefined;
        p.travelJumpRetryAt = this.time + 5;
      }
      return false;
    }
    if (!p.travelJump && this.canChooseBotJump(p) && p.path.length && this.time >= (p.travelJumpRetryAt ?? 0)) {
      const route = routes.find((candidate) => distance(p, candidate.start) < 3.2 && this.map.movementSegmentClear(p, candidate.start));
      if (route) {
        p.travelJumpRetryAt = this.time + .65;
        const landing = route.landings[route.landings.length - 1];
        if (!this.activeFireAt(landing, .7)) {
          const remaining = this.map.findPath(landing, goal);
          const pathLength = (from: FpsPoint, path: readonly FpsPoint[]) => path.reduce((total, point, i) => total + distance(i ? path[i - 1] : from, point), 0);
          const jumpTime = route.landings.length * .94;
          const walkingTime = pathLength(p, p.path) / LIVE_RUN_SPEED;
          const shortcutTime = distance(p, route.start) / 2.5 + jumpTime + pathLength(landing, remaining) / LIVE_RUN_SPEED;
          const gain = clamp((walkingTime - shortcutTime) / .9, 0, 1);
          if (remaining.length && this.botJumpValue(p, gain, keepAim) > 0) p.travelJump = {
            route,
            stage: 0,
            airborne: false,
            until: this.time + 2 + route.landings.length * 1.45
          };
        }
      }
    }
    const trip = p.travelJump;
    if (!trip) return false;
    const abort = () => {
      p.travelJump = undefined;
      p.travelJumpRetryAt = this.time + 5;
      if (!p.jump) p.crouch = false;
      const path = this.routeGoalPath(p, goal);
      if (path.length) p.path = path;
      return false;
    };
    if (this.time > trip.until) return abort();
    let landing = trip.route.landings[trip.stage];
    if (trip.airborne && !p.jump) {
      if (Math.abs(p.jumpY - landing.height) > .23 || distance(p, landing) > .62) return abort();
      trip.stage++;
      trip.airborne = false;
      if (trip.stage === trip.route.landings.length) {
        p.travelJump = undefined;
        p.travelJumpRetryAt = this.time + 3;
        p.crouch = false;
        p.path = this.routeGoalPath(p, goal);
        return false;
      }
      landing = trip.route.landings[trip.stage];
    }
    p.action = trip.route.action;
    if (trip.airborne) {
      this.applyMotion(p, {
        x: p.airLaunchVx ?? 0,
        z: p.airLaunchVz ?? 0
      }, dt, "run");
      return true;
    }
    const from = trip.stage === 0 ? trip.route.start : trip.route.landings[trip.stage - 1];
    const toStart = distance(p, from);
    if (toStart < .24 && p.speed < .9 && canInitiateLiveJump(p, this.time)) {
      if (this.actors.some((other) => other !== p && other.hp > 0 && distance(other, landing) < .92 && Math.abs(other.jumpY - landing.height) < .85) || this.activeFireAt(landing, .65)) return abort();
      const length = distance(p, landing) || 1;
      const speed = landing.height - p.jumpY > .26 ? (length + .39) / .58 : (length + .52) / .83;
      const travel = {
        x: (landing.x - p.x) / length * speed,
        z: (landing.z - p.z) / length * speed
      };
      if (this.startBotJump(p, 4.2 * 1.15, true, travel)) {
        trip.airborne = true;
        this.turn(p, heading(p, landing));
        this.applyMotion(p, travel, dt, "run");
        return true;
      }
    }
    const scale = (toStart < .15 ? 0 : Math.min(2.5, toStart * 6)) / (toStart || 1);
    p.crouch = false;
    this.applyMotion(p, {
      x: (from.x - p.x) * scale,
      z: (from.z - p.z) * scale
    }, dt, "walk");
    return true;
  }
  private releaseHoldCrouch(p:Actor):void {
    if (!p.holdCrouch) return;
    p.holdCrouch = false;
    p.crouch = false;
    p.crouchUntil = Math.min(p.crouchUntil, this.time);
  }
  private scoreHoldCrouch(p:Actor,watch?:FpsPoint):boolean {
    const floor = this.map.terrain.groundHeight(p);
    const pockets = this.tacticalBeliefFor(p).pockets;
    const standing = livePositionDangerWeighted(this.map, p, liveThreatWeights(pockets, p), false);
    const crouched = livePositionDangerWeighted(this.map, p, liveThreatWeights(pockets, p), true);
    const coverProximity = this.map.movementSolidsAt(p, p, 1.55).reduce((best, wall) => {
      if ((wall.baseY ?? 0) > floor + .12 || wall.height < floor + .68 || wall.height > floor + 1.48) return best;
      const dx = Math.max(wall.minX - p.x, 0, p.x - wall.maxX);
      const dz = Math.max(wall.minZ - p.z, 0, p.z - wall.maxZ);
      const gap = Math.hypot(dx, dz);
      return Math.max(best, clamp((1.55 - gap) / .72, 0, 1));
    }, 0);
    const savingHide = p.decision === 'save';
    const watchFloor = watch ? this.map.terrain.groundHeight(watch) : floor;
    const crouchedWatchClear = watch ? this.map.sightline(p, watch, floor + 1.08, watchFloor + 1.55) : false;
    return shouldLiveCrouchHold({
      standingDanger: standing.danger,
      crouchedDanger: crouched.danger,
      crouchedWatchClear,
      coverProximity: savingHide ? Math.max(coverProximity, liveConcealmentEnclosure(this.map, p).enclosure) : coverProximity,
      coverStep: crouched.coverStep,
      positionConcealment: this.tVal(p, 'positionConcealment'),
      angleIsolation: this.tVal(p, 'angleIsolation'),
      offAnglePreference: this.tVal(p, 'offAnglePreference'),
      sniperOffAngle: this.tVal(p, 'sniperOffAngle'),
      positioning: this.skill(p, 'positioning', p.skills.gameSense),
      weaponCategory: LIVE_WEAPONS[p.weapon].category ?? 'pistol',
      crouchFatigue: p.crouchFatigue ?? 0,
      canReCrouch: p.crouch || this.time >= (p.crouchCooldownUntil ?? 0),
      currentlyCrouched: p.crouch,
      savingHide,
    });
  }
  private settleHoldCorner(p:Actor):boolean {
    const watch = p.watchPoint;
    const savingHide = p.decision === 'save';
    if ((!watch && !savingHide) || p.holdAnchor || p.target || p.channel > 0 || p.peek || p.tradeSwing
      || p.tradeContext && this.time < p.tradeContext.until || p.utilityPreparation || p.smokeLineupId || p.jump
      || p.flashWindow && this.time < p.flashWindow.expires
      || p.retreatUntil > this.time || !p.goal && !p.holdingSince
      || p.goal && distance(p, p.goal) > 1.2) return false;
    const origin = p.goal ? { ...p.goal } : { x: p.x, z: p.z, level: p.level };
    const threatOrigin = this.bomb.status === 'planted' ? this.bomb : this.map.definition.spawns[p.attacking ? 'defenders' : 'attackers'];
    const anchor = savingHide
      ? liveHideCornerPoint(this.map, p, threatOrigin)
      : liveCornerHoldPoint(this.map, p, watch!, threatOrigin);
    if (anchor && distance(p, anchor) > .35) {
      p.holdAnchor = { origin, point: { ...anchor }, watch: watch ? { ...watch } : { ...threatOrigin } };
      p.goal = { ...anchor };
      p.path = [{ ...anchor }];
      p.holdingSince = undefined;
      p.action = savingHide ? 'Tucking into hiding spot' : 'Settling into corner cover';
      return true;
    }
    p.holdAnchor = { origin, point: { x: p.x, z: p.z, level: p.level }, watch: watch ? { ...watch } : { ...threatOrigin } };
    return false;
  }
  private move(p:Actor,dt:number,keepAim=false) {
    if (p.holdCrouch && (p.target || p.channel > 0 || p.utilityPreparation || p.peek || p.tradeSwing
      || p.tradeContext && this.time < p.tradeContext.until || p.jump || p.path.length > 0 || p.retreatUntil > this.time
      || p.flashWindow && this.time < p.flashWindow.expires)) {
      this.releaseHoldCrouch(p);
    }
    const urgent = this.objectiveTimePressure(p)>.72 || (this.bomb.status === "planted" ? this.perceivedBombRemaining(p).remaining < 12 : this.remaining < 18);
    if (this.phase === "live" && this.time < this.roundLiveAt + (p.freezeDelay ?? 0)) {
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, "hold");
      p.action = "Readying departure";
      return;
    }
    if (p.wasCrouched && !p.crouch && !p.jump && !this.hasStandingHeadroom(p)) p.crouch = true;
    const order = this.informationOrders[p.team];
    const flash = p.flashWindow;
    if (flash && this.time > flash.expires) p.flashWindow = undefined;
    if (flash?.swing && this.time >= flash.opens && this.time < flash.expires && !p.target && !keepAim
      && p.ammo > 0 && p.equipped === p.weapon && p.weaponReady === 0 && p.reload === 0
      && p.blinded < .2 && p.channel === 0 && p.retreatUntil <= this.time) {
      const peek = this.map.findPeek(p, flash.swing);
      if (peek && distance(p, peek) > .35 && distance(p, peek) < 5 && this.map.movementSegmentClear(p, peek)) {
        const yaw = heading(p, peek);
        this.applyMotion(p, { x: Math.sin(yaw) * LIVE_RUN_SPEED, z: Math.cos(yaw) * LIVE_RUN_SPEED }, dt, 'run');
        if (!this.shouldTurnFromFlash(p)) this.turn(p, heading(p, flash.swing));
        p.action = 'Swinging on friendly flash';
        return;
      }
    }
    if (flash && this.time < flash.opens && flash.opens - this.time < .75 && !keepAim && !p.target && p.channel === 0) {
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, "brake");
      if (this.shouldTurnFromFlash(p)) this.turn(p, this.flashSafeYaw(p));
      else if (!keepAim) this.preAim(p, true);
      p.action = "Waiting for friendly flash";
      return;
    }
    if (p.peek && p.peek.until < this.time) {
      p.peek = undefined;
      this.movementLearner(p.team)?.close(p.id);
    }
    if (p.reload > 0 && p.peek && !p.peek.back) p.peek.back = true;
    if (p.vaultDrop) {
      const drop = p.vaultDrop, dx = drop.target.x - p.x, dz = drop.target.z - p.z, rem = Math.hypot(dx, dz);
      if (this.time >= drop.until && rem >= .45 && this.map.actorSolids(p, p.jumpY, 1.72).some((w) => segmentHitsWall(p, p, w, .35))) {
        const landing = this.map.safePoint(drop.target);
        p.x = landing.x;
        p.z = landing.z;
        p.level = drop.target.level ?? p.level;
        p.groundY = drop.landingY;
        p.jumpY = drop.landingY;
        p.jumpVy = 0;
        p.jump = false;
      }
      if (this.time >= drop.until || rem < .45 || !p.jump && p.jumpY <= drop.landingY + .3 && this.time > drop.startedAt + .2) {
        if (drop.target.level && rem < 1.2) p.level = drop.target.level;
        p.vaultDrop = undefined;
        p.crouch = this.map.actorSolids(p, p.jumpY, 1.72).some((w) => segmentHitsWall(p, p, w, LIVE_ACTOR_RADIUS));
      } else {
        const vSpeed = Math.min(LIVE_RUN_SPEED * 1.15, rem / dt);
        const nx = rem > 1e-4 ? dx / rem : 0, nz = rem > 1e-4 ? dz / rem : 0;
        const stepDelta = {
          x: nx * vSpeed * dt,
          z: nz * vSpeed * dt
        };
        const probe = {
          x: p.x + stepDelta.x,
          z: p.z + stepDelta.z,
          level: p.level
        };
        for (const w of this.map.collisionSolids) if (w.height > p.jumpY && w.height <= drop.clearanceY && (w.baseY ?? 0) < p.jumpY + 1.3 && segmentHitsWall(p, probe, w, .35)) p.jumpY = Math.max(p.jumpY, w.height + .02);
        const resolved = moveFpsActor(p, stepDelta, LIVE_ACTOR_RADIUS, this.map.actorSolids(p, p.jumpY, 1.3));
        const bounds = this.map.definition.bounds;
        p.x = Math.max(bounds.clampMinX, Math.min(bounds.clampMaxX, resolved.x));
        p.z = Math.max(bounds.clampMinZ, Math.min(bounds.clampMaxZ, resolved.z));
        if (drop.target.level && Math.hypot(drop.target.x - p.x, drop.target.z - p.z) < 1.2) p.level = drop.target.level;
        p.vx = (p.x - probe.x + stepDelta.x) / dt;
        p.vz = (p.z - probe.z + stepDelta.z) / dt;
        p.speed = Math.hypot(p.vx, p.vz);
        p.crouch = true;
        p.groundY = Math.max(drop.landingY, this.map.supportHeight(p, p.jumpY));
        p.stance = "jump";
        p.action = "Vaulting down";
        p.lastMoved = this.time;
        p.stuckFor = 0;
        if (p.bomb && this.bomb.status === "carried") {
          this.bomb.x = p.x;
          this.bomb.z = p.z;
          this.bomb.level = p.level;
        }
        if (!keepAim) this.turn(p, heading(p, drop.target));
        return;
      }
    }
    if (p.channel === 0 && !this.stickingFinalDefuse(p)) {
      const activeFire = this.activeFireAt(p, .5, p.jumpY);
      if (activeFire) {
        this.releaseHoldCrouch(p);
        p.crouch = false;
        p.peek = undefined;
        p.clearUntil = 0;
        const esc = this.escapeFirePoint(p, activeFire, p.goal);
        const dEsc = distance(p, esc) || 1;
        const runSpd = p.equipped === "knife" ? LIVE_KNIFE.runSpeed : LIVE_RUN_SPEED;
        this.applyMotion(p, {
          x: (esc.x - p.x) / dEsc * runSpd,
          z: (esc.z - p.z) / dEsc * runSpd
        }, dt, "run");
        if (!keepAim) this.turn(p, heading(p, esc));
        p.action = "Escaping molotov fire";
        return;
      }
    }
    if (p.peek && (!keepAim || p.peek.back)) {
      if (p.stuckFor >= .35) {
        if (!p.peek.back && distance(p, p.peek.home) > .35) {
          p.peek.back = true;
          p.stuckFor = 0;
        } else {
          p.peek = undefined;
          p.crouch = false;
          this.movementLearner(p.team)?.close(p.id);
          p.stuckFor = 0;
        }
      }
    }
    if (p.peek && (!keepAim || p.peek.back)) {
      const target = p.peek.back ? p.peek.home : p.peek.out, d = distance(p, target);
      const peekProfile = livePeekMovementProfile(p.peek.style, p.crouchFatigue ?? 0, !!p.tradeContext && this.time < p.tradeContext.until);
      if (d < .22) {
        if (p.peek.back) {
          if (p.peek.pumps === 0 && (p.peek.style === "double-pump" || p.peek.style === "fake" || p.peek.style === "bait")) {
            p.peek.pumps = 1;
            p.peek.back = false;
            p.peek.pause = 0;
            p.peek.prefired = 0;
          } else {
            p.peek = undefined;
            p.crouch = false;
            this.movementLearner(p.team)?.close(p.id);
            this.applyMotion(p, {
              x: 0,
              z: 0
            }, dt, "hold");
            return;
          }
        }
        if (!p.peek.pause) p.peek.pause = this.time + peekProfile.pause;
        p.peek.back = this.peekShouldReturn(p);
        if (p.peek.style === "crouch-swing") {
          if (!p.peek.back && !p.crouch && this.time >= (p.crouchCooldownUntil ?? 0) && (p.crouchFatigue ?? 0) < .60) {
            p.crouch = true;
            p.crouchUntil = Math.max(p.crouchUntil, this.time + .55);
          } else if (p.peek.back && this.time >= p.crouchUntil) {
            p.crouch = false;
          }
        }
        this.applyMotion(p, {
          x: 0,
          z: 0
        }, dt, "peek");
      } else {
        const speed = peekProfile.speed;
        if (p.peek.style === "crouch-swing") {
          if (!p.peek.back && !p.crouch && this.time >= (p.crouchCooldownUntil ?? 0) && (p.crouchFatigue ?? 0) < .60) {
            p.crouch = true;
            p.crouchUntil = Math.max(p.crouchUntil, this.time + .55);
          } else if (p.peek.back && this.time >= p.crouchUntil) {
            p.crouch = false;
          }
        }
        this.applyMotion(p, {
          x: (target.x - p.x) / d * speed,
          z: (target.z - p.z) / d * speed
        }, dt, p.peek.style === "crouch-swing" ? "crouch" : "run");
      }
      if (this.shouldTurnFromFlash(p)) this.turn(p, this.flashSafeYaw(p));
      else if (p.contact) this.turn(p, heading(p, p.contact));
      p.action = p.punishWindow && this.time < p.punishWindow.until ? "Timing punish" : p.peek?.style === "ferrari" ? "Ferrari swing" : p.peek?.style === "crouch-swing" ? "Crouch-swing" : p.peek?.style === "fake" && p.peek.pumps ? "Fake re-peeking" : "Jiggle peeking";
      return;
    }
    if (!keepAim && this.tryBotEvasiveJump(p, dt)) return;
    if (this.travelShortcut(p, dt, keepAim)) return;
    this.consumePath(p, .3);
    const goalOnAnotherFloor = p.goal && (p.level ?? "street") !== (p.goal.level ?? "street");
    if (p.stuckFor > .42 && p.goal && (goalOnAnotherFloor || distance(p, p.goal) > 1.15) && !p.jump && !p.vaultDrop && !p.trafficChoice) {
      const safeHere = this.map.safePoint(p);
      if (distance(p, safeHere) > .04 && distance(p, safeHere) < 1.2) {
        p.x = safeHere.x;
        p.z = safeHere.z;
        p.level = safeHere.level ?? p.level;
      }
      const recovered = this.routeGoalPath(p, p.goal);
      if (recovered.length) {
        p.path = recovered;
        p.stuckFor = 0;
        p.progressAnchor = {
          x: p.x,
          z: p.z,
          level: p.level
        };
        p.progressAt = this.time;
        this.consumePath(p, .3);
      } else {
        p.probeVisited.clear();
        this.endTacticalChoice(p, 'stall');
        p.nextThink = Math.min(p.nextThink, this.time + .05);
      }
    }
    if (!p.jump && p.path[0] && (p.path[0].level ?? "street") === (p.level ?? "street") && this.time >= (p.routeRepairAt ?? 0) && !this.map.movementSegmentClear(p, p.path[0])) {
      p.routeRepairAt = this.time + .45;
      const repaired = this.routeGoalPath(p, p.goal ?? p.path[p.path.length - 1]);
      if (repaired.length) {
        p.path = repaired;
        this.consumePath(p, .3);
      }
    }
    if (!p.path[0] && !p.smokeLineupId && p.goal && (goalOnAnotherFloor || distance(p, p.goal) > 1.25) && this.time >= (p.routeRepairAt ?? 0)) {
      p.routeRepairAt = this.time + .45;
      const rebuilt = this.routeGoalPath(p, p.goal);
      if (rebuilt.length) {
        p.path = rebuilt;
        this.consumePath(p, .3);
      } else p.nextThink = Math.min(p.nextThink, this.time + .1);
    }
    if (!p.path[0] && !p.smokeLineupId && this.shouldMeleeBombDefuse(p) && distance(p, this.bomb) > .85 && this.map.movementSegmentClear(p, this.bomb)) {
      p.goal = { ...this.bomb };
      p.path = [{ ...this.bomb }];
    }
    if (!keepAim && this.canSpamBombSmoke(p) && p.equipped === p.weapon && !p.reload && !p.jump) {
      p.retreatUntil = 0;
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, "brake");
      if (p.manualAim?.targetId !== "known:bomb:defuse") this.turn(p, heading(p, this.bomb));
      p.action = "Spamming bomb smoke";
      return;
    }
    const next = p.path[0];
    if (p.perchGoal && !keepAim) {
      const perch = p.perchGoal, dTop = distance(p, perch.top);
      if (this.isOnPerch(p, perch) && Math.abs(p.jumpY - perch.height) < .12 && !p.jump) {
        p.crouch = false;
        if (dTop > .28) {
          const dirX = (perch.top.x - p.x) / dTop, dirZ = (perch.top.z - p.z) / dTop;
          const spd = Math.min(LIVE_WALK_SPEED, dTop / dt);
          this.applyMotion(p, {
            x: dirX * spd,
            z: dirZ * spd
          }, dt, "walk");
          if (!keepAim) this.preAim(p, true);
          p.action = `Positioning on ${perch.name}`;
          return;
        }
      } else if (p.jump || dTop <= 1.85 && this.canChooseBotJump(p) && this.botJumpValue(p, .92, keepAim) > 0) {
        const dirX = (perch.top.x - p.x) / (dTop || 1), dirZ = (perch.top.z - p.z) / (dTop || 1);
        const climbSpeed = p.jumpVy > 0 && p.jumpY < perch.height - .26 ? Math.min(3.5, Math.max(1.8, dTop / dt)) : Math.min(LIVE_RUN_SPEED, Math.max(2.2, dTop / dt));
        if (!p.jump && p.jumpY < perch.height - .08) {
          if (this.startBotJump(p, 4.2 * 1.15, true, {
            x: dirX * climbSpeed,
            z: dirZ * climbSpeed
          })) {
            p.path = [];
            p.goal = { ...perch.top };
          }
        }
        this.applyMotion(p, {
          x: dirX * climbSpeed,
          z: dirZ * climbSpeed
        }, dt, p.crouch ? "crouch" : "run");
        this.turn(p, heading(p, perch.top));
        p.action = "Crouch-jumping onto cover";
        p.stuckFor = 0;
        return;
      }
    }
    if (next && this.canChooseBotJump(p) && this.botJumpValue(p, .95, keepAim) > 0) {
      const dx = next.x - p.x, dz = next.z - p.z, dn = Math.hypot(dx, dz) || 1;
      const dirX = dx / dn, dirZ = dz / dn;
      const checkRailNow = p.speed < 2.4 || p.stuckFor > .1 || (this.tickNumber + p.slot) % 4 === 0;
      const floorNow = checkRailNow ? this.map.terrain.groundHeight(p) : 0;
      const railProbe = {
        x: p.x + dirX * .95,
        z: p.z + dirZ * .95,
        level: p.level
      };
      const railFar = {
        x: p.x + dirX * 1.85,
        z: p.z + dirZ * 1.85,
        level: p.level
      };
      const canVaultRail = !!(checkRailNow ? this.map.movementSolidsAt(p, railProbe, .65).find((w) => isVaultableRailing(w, floorNow) && segmentHitsWall(p, railProbe, w, .35)) : undefined) && dn > 1.2 && !this.map.terrain.riverWater(railFar) && this.map.walkable(railFar);
      const boxWorthClimbing = this.map.jumpablePerches.find((perch) => {
        const dp = distance(p, perch.top);
        if (dp > .4 && dp < 1.6 && dn > 1.2) return ((perch.top.x - p.x) * dx + (perch.top.z - p.z) * dz) / (dp * dn) > .72 && p.jumpY < perch.height - .08 && (!p.goal || distance(p.goal, perch.top) > 1.8);
        return false;
      }) && this.map.walkable(railFar) && !this.map.terrain.riverWater(railFar) && !this.map.movementSegmentClear(p, railFar);
      const wish = {
        x: dirX * LIVE_RUN_SPEED,
        z: dirZ * LIVE_RUN_SPEED
      };
      if ((canVaultRail || boxWorthClimbing) && this.startBotJump(p, 4.2 * (canVaultRail ? 1.08 : 1.15), true, wish)) {
        this.applyMotion(p, wish, dt, "run");
        p.action = canVaultRail ? "Vaulting railing" : "Crouch-jumping over box";
        return;
      }
    }
    const ledge = (next || p.goal) && this.canChooseBotJump(p) ? this.chooseLedgeDrop(p) : undefined;
    if (ledge && this.botJumpValue(p, ledge.gain, keepAim) > 0 && this.startBotJump(p, 4.2 * 1.15, true)) {
      p.vaultDrop = {
        target: { ...ledge.landing },
        landingY: ledge.landingY,
        clearanceY: this.map.terrain.groundHeight(p) + 1.05,
        startedAt: this.time,
        until: this.time + 1.35
      };
      p.path = [ledge.landing, ...p.goal ? this.map.findPath(ledge.landing, p.goal) : []];
      p.action = "Vaulting down";
      if (p.flankTiming?.triggered) this.radio(p, `Dropping into ${this.map.callout(ledge.landing)} on the flank!`);
      return;
    }
    if (!next) {
      if (this.settleHoldCorner(p)) return;
      if (p.smokeLineupId) {
        const lineup = this.roundSmokes.find((l) => l.id === p.smokeLineupId);
        if (lineup && distance(p, this.smokeLaunchSpot(p, lineup)) <= .55) {
          this.applyMotion(p, {
            x: 0,
            z: 0
          }, dt, "hold");
          this.aimSmokeLineup(p, lineup, dt);
          p.stuckFor = 0;
          return;
        }
      }
      const settledHold = p.holdCrouch || (p.speed <= LIVE_CROUCH_SPEED && p.holdingSince !== undefined && this.time - p.holdingSince >= .25);
      const stationaryAngleHold = !p.target && p.channel === 0 && (!!p.watchPoint || p.decision === 'save') && !p.peek && !p.tradeSwing
        && !(p.tradeContext && this.time < p.tradeContext.until) && !p.utilityPreparation && !p.jump
        && p.retreatUntil <= this.time && !(p.flashWindow && this.time < p.flashWindow.expires)
        && settledHold;
      if (stationaryAngleHold && this.hasStandingHeadroom(p)) {
        const allowStartHoldCrouch = p.crouch || p.nextThink - this.time >= .22;
        if (allowStartHoldCrouch && this.scoreHoldCrouch(p, p.watchPoint)) {
          if (!p.crouch) p.crouchUntil = Math.max(p.crouchUntil, this.time + .85);
          p.crouch = true;
          p.holdCrouch = true;
        } else if (p.holdCrouch) {
          if (this.time >= p.crouchUntil) this.releaseHoldCrouch(p);
        } else if (this.time >= p.crouchUntil) p.crouch = false;
      } else {
        this.releaseHoldCrouch(p);
        if (p.channel === 0 && !p.target && this.time >= p.crouchUntil && this.hasStandingHeadroom(p)) p.crouch = false;
      }
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, p.crouch ? "crouch" : "hold");
      const holdingTiming = !!p.flankTiming && !p.flankTiming.triggered && distance(p, p.flankTiming.holdPoint) < 1.5;
      p.action = p.reload > 0 ? "Reloading" : holdingTiming ? "Holding flank timing" : p.speed > .12 ? "Settling" : p.crouch ? "Crouch-holding" : "Holding";
      if (!keepAim) this.preAim(p, true);
      p.stuckFor = 0;
      if (p.holdingSince === undefined) p.holdingSince = this.time;
      return;
    }
    this.releaseHoldCrouch(p);
    p.holdingSince = undefined;
    if (!p.bomb && this.objectiveTimePressure(p)<.72 && this.bomb.status === "carried" && p.path.length === 1 && distance(p, next) < 1.4 && this.actors.some((a) => a !== p && a.team === p.team && a.hp > 0 && a.speed < .15 && Math.abs(a.jumpY - p.jumpY) < .6 && distance(a, next) < .55)) {
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, "hold");
      p.stuckFor = 0;
      p.action = "Holding trade spacing";
      p.intent = "A teammate holds this angle; leave room to trade";
      if (!keepAim) this.preAim(p, true);
      return;
    }
    const hasNearbyIntel = this.time - p.contactAt < 8 && !!p.contact && distance(p, p.contact) < 26 || liveIntelBeliefs(p.intel, this.time).some((c) => c.certainty > .28 && c.age < 8 && distance(p, c) < 26);
    const midZ = (this.map.definition.spawns.attackers.z + this.map.definition.spawns.defenders.z) * .5;
    const inSpawnSide = this.map.id === "fontessa" ? p.attacking ? p.z < -12 : p.z > 24 : p.attacking ? p.z < midZ - 14 : p.z > midZ + 20;
    const livingAllies = this.actors.filter((a) => a.team === p.team && a.hp > 0).length;
    const livingEnemies = this.knownEnemyCount(p.team);
    const isClutch = livingAllies <= 1 && livingEnemies >= 1 && livingEnemies <= 2;
    if (livingEnemies === 0 && p.channel === 0 && this.hasStandingHeadroom(p)) p.crouch = false;
    const openingRollout = (this.liveElapsed < 8 || inSpawnSide && !hasNearbyIntel) && !p.target && this.time - p.contactAt > 5 && this.time - p.damageAt > 5 && !isClutch;
    if (livingEnemies > 0 && !openingRollout && !urgent && !p.smokeLineupId && !keepAim && !p.bomb && this.time >= p.nextPeek && p.cleared.size < 14 && p.decision === "prepare" && this.time - p.contactAt > 3) {
      const forward = liveRouteLookAhead(p, p.path) ?? next;
      const check = this.map.clearAngles(p, forward).filter((a) => !this.angleChecked(p, a.id, a.point) && Math.abs(angle(heading(p, a.point) - p.yaw)) < .7).sort((a, b) => Math.abs(angle(heading(p, a.point) - p.yaw)) - Math.abs(angle(heading(p, b.point) - p.yaw)))[0];
      p.nextPeek = this.time + 2.2 + this.tVal(p, "peekDelay") * .8;
      if (check) {
        p.cleared.set(check.id, this.time);
        p.clearPoint = check.point;
        const clearTurnRate = (3.4 + (p.profile ? .7 : p.skills.mechanics) * 3) * mouseSensitivityFromFactor(p.mouseSensFactor ?? 1).turnScale;
        p.clearUntil = this.time + .35 + (1 - this.skill(p, "positioning", p.skills.gameSense)) * .25 + Math.abs(angle(heading(p, check.point) - p.yaw)) / clearTurnRate;
        p.aimFocus = {
          point: { ...check.point },
          source: "clear",
          until: p.clearUntil + .6,
          from: {
            x: p.x,
            z: p.z
          }
        };
      }
    }
    const d = distance(p, next);
    if (d < 1e-5) {
      if ((next.level ?? "street") !== (p.level ?? "street")) p.path.shift();
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, "hold");
      if (!keepAim) this.preAim(p, true);
      return;
    }
    if (!keepAim && p.clearUntil > this.time && p.clearPoint) {
      const sliceSpeed = p.crouch ? liveEffectiveCrouchSpeed(p.crouchFatigue ?? 0) : LIVE_WALK_SPEED;
      const sliceScale = Math.min(sliceSpeed, d / dt) / d;
      this.applyMotion(p, {
        x: (next.x - p.x) * sliceScale,
        z: (next.z - p.z) * sliceScale
      }, dt, p.crouch ? "crouch" : "peek");
      if (this.shouldTurnFromFlash(p)) this.turn(p, this.flashSafeYaw(p));
      else this.turn(p, heading(p, p.clearPoint));
      p.action = p.crouch ? "Crouch-clearing" : "Clearing an angle";
      return;
    }
    if (!urgent && !this.stickingFinalDefuse(p)) {
      const nextFire = this.activeFireAt(next, .35);
      if (nextFire) {
        const bypass = this.escapeFirePoint(p, nextFire, p.goal ?? next);
        if (distance(p, bypass) > .45 && !this.activeFireAt(bypass, .35) && this.map.movementSegmentClear(p, bypass)) {
          const db = distance(p, bypass) || 1, spd = p.equipped === "knife" ? LIVE_KNIFE.runSpeed : LIVE_RUN_SPEED;
          this.applyMotion(p, {
            x: (bypass.x - p.x) / db * spd,
            z: (bypass.z - p.z) / db * spd
          }, dt, "run");
          if (!keepAim) this.turn(p, heading(p, bypass));
          p.action = "Bypassing incendiary";
          return;
        }
        this.applyMotion(p, {
          x: 0,
          z: 0
        }, dt, "brake");
        if (!keepAim) this.preAim(p, true);
        p.action = "Waiting out incendiary";
        return;
      }
    }
    const underpass = this.map.definition.tactical.underpassRegion;
    const inUnderpass = !!underpass && p.x >= underpass.minX && p.x <= underpass.maxX && p.z >= underpass.minZ && p.z <= underpass.maxZ;
    if (!!p.flashWindow && this.time < p.flashWindow.opens && p.flashWindow.opens - this.time < 1.15 && !urgent && !this.heardBombDefuseActive(p) && !keepAim && !this.inImmediateFight(p)) {
      const orderCaller = this.actors.find((a) => a.team === p.team && a.hp > 0 && a.id === order.callerId);
      if (this.tVal(p, "playDiscipline") * .6 + (orderCaller ? this.tVal(orderCaller, "entrySupportPriority") : .5) * .4 - this.tVal(p, "earlyAggression") * .25 > .42) {
        if (distance(p, next) > 3.6) {
          const creepSpeed = LIVE_WALK_SPEED * .85;
          this.applyMotion(p, {
            x: (next.x - p.x) / d * creepSpeed,
            z: (next.z - p.z) / d * creepSpeed
          }, dt, "walk");
          if (!keepAim) this.preAim(p, false);
          p.action = "Creeping for support flash";
          return;
        }
        this.applyMotion(p, {
          x: 0,
          z: 0
        }, dt, "brake");
        if (!keepAim) this.preAim(p, true);
        p.action = "Waiting for support flash";
        return;
      }
    }
    const laneUtilityIncoming = !p.bomb && !urgent && !keepAim && !p.target && !this.inImmediateFight(p) && distance(p, next) < 9
      && (this.grenades.some((g) => g.team === p.team && (g.kind === "smoke" || g.kind === "incendiary") && g.detonateAt > this.time && g.detonateAt - this.time <= 1.5 && distance(this.grenadeCalledSpot(g), p.goal ?? next) < 12)
        || (this.remaining > 28 && (p.holdingSince === undefined || this.time - p.holdingSince < 2.2) && this.actors.some((a) => a !== p && a.team === p.team && a.hp > 0 && a.utilityPreparation?.kind === "smoke" && a.utilityPreparation.readyAt - this.time <= 1.2 && distance(a.utilityPreparation.target, p.goal ?? next) < 14)));
    if (laneUtilityIncoming && (this.duty(p) === "entry" || this.duty(p) === "trade" || this.tVal(p, "intentConcealment") >= .55)) {
      const orderCaller = this.actors.find((a) => a.team === p.team && a.hp > 0 && a.id === order.callerId);
      const paceScore = this.tVal(p, "playDiscipline") * .42 + this.tVal(p, "intentConcealment") * .24 + this.skill(p, "utilityExecution", p.skills.teamwork) * .18 + (orderCaller ? this.tVal(orderCaller, "entrySupportPriority") : .5) * .28;
      if (paceScore > .38 + this.tVal(p, "earlyAggression") * .36 + clamp((30 - this.remaining) / 24, 0, .4)) {
        if (distance(p, next) > 3.6) {
          const creepSpeed = LIVE_WALK_SPEED * .85;
          this.applyMotion(p, {
            x: (next.x - p.x) / d * creepSpeed,
            z: (next.z - p.z) / d * creepSpeed
          }, dt, "walk");
          if (!keepAim) this.preAim(p, false);
          p.action = "Staging for lane utility";
          return;
        }
        if (p.holdingSince === undefined) p.holdingSince = this.time;
        this.applyMotion(p, {
          x: 0,
          z: 0
        }, dt, "brake");
        if (!keepAim) this.preAim(p, true);
        p.action = "Waiting for lane utility";
        return;
      }
    }
    const flashGo = !!p.flashWindow && this.time >= p.flashWindow.opens && this.time < p.flashWindow.expires;
    if (flashGo) {
      p.crouch = false;
      if (p.flashWindow && this.time - p.flashWindow.opens < .18) this.radio(p, "Flash popped — swinging wide with you bro!");
    }
    const heardDefuseCharge = this.heardBombDefuseActive(p) && distance(p, this.bomb) <= 13.5;
    if (!keepAim && this.canSpamBombSmoke(p) && p.equipped === p.weapon && !p.reload && !p.jump) {
      p.retreatUntil = 0;
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, "brake");
      if (p.manualAim?.targetId !== "known:bomb:defuse") this.turn(p, heading(p, this.bomb));
      p.action = "Spamming bomb smoke";
      return;
    }
    const eye = (p.crouch ? 1.08 : 1.6) + p.jumpY, nextEye = (p.crouch ? 1.08 : 1.6) + this.map.terrain.groundHeight(next);
    const smokeStopMargin = this.actors.some((a) => a !== p && a.team === p.team && a.hp > 0 && Math.abs(a.jumpY - p.jumpY) < .85 && (a.action === "Watching smoke edge" || a.action === "Timing smoke fade") && distance(p, a) < 1.8 && (a.x - p.x) * (next.x - p.x) + (a.z - p.z) * (next.z - p.z) > 0) ? 3.4 : 2;
    const smoke = p.knownSmokes.find((s) => s.expires > this.time + .4 && distance(p, s) < s.radius + smokeStopMargin && distance(p, s) > s.radius + .3 && liveSmokeOccludes(p, next, eye, nextEye, s, this.time));
    const readyAllyForBreach = this.actors.some((ally) => ally !== p && ally.team === p.team && ally.hp > 0 && !ally.bomb && distance(p, ally) < 6 && Math.abs(p.jumpY - ally.jumpY) < 1 && ally.equipped === ally.weapon && ally.weaponReady === 0 && ally.ammo > 0 && !ally.reload && ally.blinded < .2 && this.map.sightline(p, ally));
    const freshBreachWindow = p.attacking && order.mode === "execute" && order.executePhase === "breach" && liveOrderActive(order, this.time) && this.time - (order.phaseAt ?? -100) < 3.8;
    const smokeCat = LIVE_WEAPONS[p.weapon].category ?? "pistol";
    const smokeDecision = smoke ? evaluateSmokeEdgeTradeoff({
      expiringSoon: smoke.expires - this.time <= 1.35,
      urgent,
      heardDefuseCharge,
      flashGo,
      freshBreachWindow,
      readyAllyForBreach,
      hp: p.hp,
      ammoReady: (!p.bomb || p.equipped === p.weapon || p.equipped === "bomb") && p.weaponReady === 0 && (p.bomb || p.ammo > 0) && !p.reload,
      blinded: p.blinded,
      isCarrier: p.bomb,
      smokePushTendency: this.tVal(p, "smokePush"),
      decision: p.decision,
      closeRangeAdvantage: smokeCat === "shotgun" ? 1 : smokeCat === "smg" ? .72 : smokeCat === "pistol" ? .35 : .15,
      waitAge: p.holdingSince !== undefined ? Math.max(0, this.time - p.holdingSince) : 0,
      remaining: this.remaining
    }) : undefined;
    const supportedBreach = !!smokeDecision?.breachSupported;
    if (livingEnemies > 0 && smoke && smokeDecision && smokeDecision.action !== "cross" && !keepAim) {
      if (p.holdingSince === undefined) p.holdingSince = this.time;
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, "brake");
      if (!keepAim) this.preAim(p, true);
      p.action = smokeDecision.action === "fade" ? "Timing smoke fade" : "Watching smoke edge";
      p.intent = smokeDecision.action === "fade" ? "Smoke fading momentarily — aim ready for the pop" : "Smoke conceals the crossing - wait for support or expiry";
      return;
    }
    const quiet = this.shouldCreep(p, next, livingEnemies, hasNearbyIntel, openingRollout, urgent, flashGo, supportedBreach, isClutch, inUnderpass);
    if (this.objectiveTimePressure(p)>.72 && !keepAim && this.hasStandingHeadroom(p)) p.crouch = false;
    let speed = p.crouch ? liveEffectiveCrouchSpeed(p.crouchFatigue ?? 0) : p.reload > 0 ? quiet ? LIVE_WALK_SPEED : Math.min(LIVE_RELOAD_MOVE_SPEED, 2.6) : quiet ? LIVE_WALK_SPEED : p.equipped === "knife" ? LIVE_KNIFE.runSpeed : LIVE_RUN_SPEED;
    if (p.path.length > 1 && !p.jump) {
      const following = p.path[1], nx = next.x - p.x, nz = next.z - p.z, dx = following.x - next.x, dz = following.z - next.z;
      const turn = (nx * dx + nz * dz) / (Math.hypot(nx, nz) * Math.hypot(dx, dz) || 1);
      speed = liveCornerTurnSpeed(speed, turn, d);
    }
    let wishX = (next.x - p.x) / d, wishZ = (next.z - p.z) / d;
    const desiredSpeed = Math.min(speed, d / dt);
    if (!p.jump && d > .25 && (p.stuckFor > 0 || p.speed < desiredSpeed * .82 || d < 1.1)) {
      const solids = this.map.actorSolids(p, p.jumpY, p.crouch ? 1.3 : 1.72);
      const steer = steerAroundStaticCorner(p, next, Math.min(.45, Math.max(.24, speed * dt * 2.5)), (cand) => !solids.some((w) => segmentHitsWall(p, cand, w, .35)) && this.map.terrain.terrainPathClear(p, cand, p.jumpY), p.path[1]);
      wishX = steer.x;
      wishZ = steer.z;
    }
    this.applyMotion(p, {
      x: wishX * desiredSpeed,
      z: wishZ * desiredSpeed
    }, dt, p.crouch ? "crouch" : quiet ? "walk" : "run");
    if (!keepAim) this.preAim(p, false);
    p.action = p.reload > 0 ? "Reloading" : p.punishWindow && this.time < p.punishWindow.until ? "Timing punish" : p.weaponReady > 0 ? "Drawing weapon" : p.crouch ? quiet ? "Crouch-walking" : "Crouching" : quiet ? "Walking quietly" : p.equipped === "knife" ? "Running with knife" : p.attacking ? "Taking space" : "Rotating";
    if (livingEnemies === 0 && p.channel === 0 && !p.reload && !p.weaponReady) p.action = p.intent?.includes("Scavenge") || p.intent?.includes("scavenge") ? "Hunting for upgraded weapon" : p.equipped === "knife" ? "Running with knife" : "Celebrating round wipe";
    if (supportedBreach) {
      p.action = "Breaching with trade support";
      p.intent = "Cross the called smoke together; keep the trade weapon ready";
    }
    if (p.speed < .03) p.action = p.trafficChoice ? "Resolving teammate traffic" : "Blocked on movement route";
  }
  private cancelObjectiveChannel(p:Actor):void {
    if(p.channel>0&&!p.attacking&&this.bomb.status==='planted'&&p.hp>0){this.headCue(p,'cancel');this.radio(p,'Off the defuse — progress lost.',true);}
    p.channel = 0;
    if(!p.attacking)this.bomb.defusing=this.actors.some(a=>a!==p&&!a.attacking&&a.hp>0&&a.channel>0);
    this.releaseHoldCrouch(p);
    p.crouch = false;
  }
  private objective(p:Actor,dt:number):boolean  {
    if (p.attacking && this.bomb.status === "dropped" && distance(p, this.bomb) < 1.2 && Math.abs(p.jumpY - this.map.terrain.groundHeight(this.bomb)) < .8 && this.map.sightline(p, this.bomb)) {
      p.bomb = true;
      this.bomb.status = "carried";
      this.emit("objective", `${p.name} recovered the device`, p.team, p.id);
    }
    if (p.bomb && this.bomb.status === "carried") {
      if (p.fakePlantHoldUntil !== undefined && this.time < p.fakePlantHoldUntil) {
        this.applyMotion(p, {
          x: 0,
          z: 0
        }, dt, "hold");
        p.action = "Holding fake plant";
        p.intent = "Cancel the plant sound and hold for the reported peek";
        const reported = strongestLiveIntel(p.intel, p, this.time);
        if (reported?.source === "sight" && reported.age < 2.2 && distance(p, reported) < 18) {
          const aimRep = this.resolveVisibleContactAim(p, reported);
          if (aimRep) {
            p.aimFocus = {
              point: { ...aimRep },
              source: "contact",
              until: p.fakePlantHoldUntil,
              from: {
                x: p.x,
                z: p.z
              }
            };
            this.turn(p, heading(p, aimRep));
          }
        }
        return true;
      }
      p.fakePlantHoldUntil = undefined;
      const site = livePlantSite(p, this.map);
      if (site && p.jump) {
        this.cancelObjectiveChannel(p);
        return false;
      }
      if (site && this.remaining > 0) {
        const threats = p.profile ? p.noticedEnemies : this.actors.filter((a) => a.team !== p.team && a.hp > 0 && this.visible(p, a));
        const supported = this.actors.some((a) => a !== p && a.team === p.team && a.hp > 0 && distance(p, a) < 12 && this.time - a.lastShot < 1);
        const concealed = p.knownSmokes.some((s) => s.expires > this.time + 1 && distance(p, s) < s.radius);
        const effectiveRem = Math.max(1, this.remaining - (this.tVal(p, "plantUrgency") - .5) * 8);
        const plantRisk = clamp(.5 + (this.tVal(p, "openPlant") - this.tVal(p, "safePlant")) * .5, 0, 1);
        if (!shouldCommitLivePlant(p, threats, this.time, effectiveRem, p.channel, this.time - p.damageAt, supported, concealed, plantRisk)) {
          this.cancelObjectiveChannel(p);
          return false;
        }
      }
      if (site && this.remaining > 0) {
        this.applyMotion(p, {
          x: 0,
          z: 0
        }, dt, "brake");
        if (p.speed > .12) {
          this.cancelObjectiveChannel(p);
          p.action = "Settling to plant";
          return true;
        }
      }
      if (site && this.remaining > 0) {
        const approach = strongestLiveIntel(p.intel, p, this.time);
        if (p.channel === 0 && p.smoke > 0 && approach && approach.age < 5 && distance(p, approach) < 22 && !p.knownSmokes.some((s) => s.expires > this.time + 4 && distance(p, s) < s.radius) && this.throwUtility(p, "smoke", p, "underhand")) {
          p.action = "Concealing the plant";
          return true;
        }
        if (p.equipped !== "bomb") {
          this.equip(p, "bomb");
          p.action = "Equipping C4";
          p.intent = `Plant ${p.plantStyle ?? "behind cover"}; teammates cover the retake`;
          return true;
        }
        if (p.weaponReady > 0) {
          p.action = "Preparing C4";
          return true;
        }
        const starting = p.channel === 0;
        this.releaseHoldCrouch(p);
        p.action = "Planting";
        p.crouch = true;
        p.channel += dt;
        if (starting) {
          this.hear(p, 22, "utility");
          this.audioCues.push({
            kind: "bombPlant",
            phase: "start",
            x: p.x,
            z: p.z
          });
          this.emit("objective", `${p.name} started planting`, p.team, p.id);
        }
        const reported = strongestLiveIntel(p.intel, p, this.time);
        if (!p.fakePlantDone && p.channel >= .45 && this.fakePlantChoice(p, reported)) {
          p.fakePlantDone = true;
          p.channel = 0;
          p.fakePlantHoldUntil = this.time + 1.4;
          this.equip(p, p.weapon);
          p.action = "Holding fake plant";
          p.intent = "Cancel the plant sound and hold for the reported peek";
          this.headCue(p,'fake');
          this.radio(p,"Fake plant tapped — hold the angle!",true);
          return true;
        }
        if (p.channel >= LIVE_PLANT_RULES.seconds) this.completePlant(p, site);
        return true;
      }
    }
    if (!p.attacking && this.bomb.status === "planted" && distance(p, this.bomb) < 1.5 && this.map.sightline(p, this.bomb)) {
      const defenders = this.actors.filter((a) => !a.attacking && a.hp > 0);
      if (this.designatedDefuser(defenders)?.id !== p.id) {
        this.cancelObjectiveChannel(p);
        return false;
      }
      if (this.activeFireAt(p, .5, p.jumpY) && !this.stickingFinalDefuse(p, defenders)) {
        this.cancelObjectiveChannel(p);
        return false;
      }
      const perceivedRem = this.perceivedBombRemaining(p).remaining;
      if (p.fakeDefuseHoldUntil && this.time < p.fakeDefuseHoldUntil && perceivedRem > (p.kit ? 5 : 10) + 1) {
        p.action = "Holding fake defuse";
        p.intent = "Fake defuse baited — holding angle for T peek!";
        return true;
      }
      const smokeDefuseBias = this.tVal(p, "smokeDefuse");
      const smokeDefuseMargin = (p.kit ? 6.8 : 11.8) + (smokeDefuseBias > .6 ? -.4 : .7);
      if (p.channel === 0 && p.smoke > 0 && !this.smokes.some((s) => distance(this.bomb, s) < s.radius + .6) && this.knownEnemyCount(p.team) > 0 && !this.duelCommitted(p) && perceivedRem >= smokeDefuseMargin && (smokeDefuseBias >= .35 || perceivedRem >= (p.kit ? 8.2 : 13.2))) {
        if (this.throwUtility(p, "smoke", {
          x: this.bomb.x,
          z: this.bomb.z
        }, "underhand")) {
          this.radio(p, smokeDefuseBias > .6 ? "Smoking the bomb to stick the defuse!" : "Smoking bomb for ninja defuse — hold my cross!");
          return true;
        }
      }
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, "brake");
      if (p.speed > .12) {
        this.cancelObjectiveChannel(p);
        p.action = "Settling to defuse";
        return true;
      }
      // Kneel, then look down at the device by hand before the cable connects; looking away pulls the kit off.
      this.releaseHoldCrouch(p);
      p.crouch = true;
      if (!this.lookAtDevice(p)) {
        if (p.channel > 0) this.pullOffDefuse(p);
        p.action = "Looking down at the device";
        return true;
      }
      const isStart = p.channel === 0;
      p.action = "Defusing";
      p.channel += dt;
      if (isStart) this.announceDefuseStart(p);
      else this.defuseProgressTick(p, dt);
      const livingDefenders = this.actors.filter((a) => !a.attacking && a.hp > 0);
      const livingAttackers = this.actors.filter((a) => a.attacking && a.hp > 0);
      const protectedBySmoke = p.knownSmokes.some((s) => s.expires > this.time + 1 && distance(p, s) < s.radius);
      if (!p.fakeDefuseDone && livingDefenders.length <= 2 && livingAttackers.length > 0 && livingAttackers.length <= 2 && p.channel >= .4 && shouldFakeLiveDefuse(perceivedRem, p.kit, protectedBySmoke, liveIntelBeliefs(p.intel, this.time), p, clamp((p.tendencies.fakeDefuse ?? 50) - (this.tVal(p, "defuseCommitment") - .5) * 35, 5, 95))) {
        p.fakeDefuseDone = true;
        this.headCue(p,'fake');
        this.cancelObjectiveChannel(p);
        p.fakeDefuseHoldUntil = this.time + 2.5;
        this.equip(p, p.weapon);
        p.action = "Holding fake defuse";
        p.intent = "Fake defuse baited — holding angle for T peek!";
        this.headCue(p,'fake');
        this.radio(p, "Tapping the bomb to bait him out — hold my cross bro!", true);
        const threat = strongestLiveIntel(p.intel, p, this.time);
        for (const mate of livingDefenders) if (mate !== p && distance(mate, this.bomb) < 18 && !this.duelCommitted(mate)) {
          mate.teamRequest = { action: "pressure", at: this.time };
          const mateIntel = strongestLiveIntel(mate.intel, mate, this.time) ?? threat;
          mate.watchPoint = mateIntel ? {
            x: mateIntel.x,
            z: mateIntel.z,
            level: mateIntel.level
          } : this.rankGeneratedSpots(mate, this.tactics[this.bomb.site ?? this.site].postPlant)[0];
          mate.nextThink = Math.min(mate.nextThink, this.time + .05);
        }
        return true;
      }
      const halfway = p.kit ? 2.5 : 5;
      const reportedThreat = liveIntelBeliefs(p.intel, this.time).some((b) => b.age < 1.4 && b.certainty >= .45 && distance(p, b) < 18);
      if (livingAttackers.length > 0 && !p.halfDefuseDone && p.channel >= halfway && perceivedRem > (p.kit ? 5 : 10) - p.channel + 1 && reportedThreat) {
        p.halfDefuseDone = true;
        this.cancelObjectiveChannel(p);
        p.fakeDefuseHoldUntil = this.time + 1.1;
        p.action = "Half-defuse bait";
        p.intent = "Half-defuse sound drawn a peek; clear the reported threat before recommitting";
        const report = strongestLiveIntel(p.intel, p, this.time);
        if (report) {
          const aimRep = this.resolveVisibleContactAim(p, report);
          if (aimRep) {
            p.aimFocus = {
              point: { ...aimRep },
              source: "contact",
              until: p.fakeDefuseHoldUntil,
              from: {
                x: p.x,
                z: p.z
              }
            };
            this.turn(p, heading(p, aimRep));
          }
        }
        this.emit("objective", `${p.name} cancels a half defuse to clear a reported threat`, p.team, p.id);
        return true;
      }
      if (p.channel >= (p.kit ? 5 : 10)) this.completeDefuse(p);
      return true;
    }
    return false;
  }
  /** The device is down: state, economy, chaos timing and the calls that follow (bots and exhibition players). */
  private completePlant(p:Actor,site:'A'|'B') {
    this.headCue(p,'plant');
    p.bomb = false;
    p.channel = 0;
    p.crouch = false;
    this.postPlantPlanterId = p.id;
    this.bomb = {
      status: "planted",
      x: p.x,
      z: p.z,
      remaining: 40,
      site,
      plantStyle: p.plantStyle
    };
    this.equip(p, p.weapon);
    p.lastExposedAt = this.time;
    recordTeamChaos(this.timing[p.team], site, this.time);
    recordTeamChaos(this.timing[other(p.team)], site, this.time);
    this.nextBombTick = this.time + .15;
    this.audioCues.push({
      kind: "bombPlant",
      phase: "complete",
      x: p.x,
      z: p.z
    });
    p.cash = Math.min(1e4, p.cash + 300);
    p.impact.plants++;
    recordProObjectivePlay(this.proTracker, p.id);
    this.emit("objective", `${p.name} planted at ${site}`, p.team, p.id);
    for (const teamId of (["blue", "red"] as const)) {
      const ord = this.informationOrders[teamId];
      if (ord.opportunityId && !ord.opportunityId.startsWith("retake:") && !ord.opportunityId.startsWith("save:")) {
        ord.opportunityId = undefined;
        ord.mode = "hold";
        ord.until = 0;
        ord.responders = [];
        ord.crossing = undefined;
      }
      this.nextOpportunityAt[teamId] = Math.min(this.nextOpportunityAt[teamId], this.time);
    }
    const defenders = this.actors.filter((actor) => !actor.attacking && actor.hp > 0);
    for (let i = 0; i < this.actors.length; i++) {
      const actor = this.actors[i];
      actor.nextThink = Math.min(actor.nextThink, this.time + Math.floor(i / 2) * LIVE_FPS_STEP);
      actor.flankTiming = undefined;
      if (actor.attacking) {
        actor.peek = undefined;
        this.movementLearner(actor.team)?.close(actor.id);
        if (actor.smokeLineupId) this.clearSmokeLineup(actor);
        actor.goal = undefined;
        actor.path = [];
        actor.postAssignment = undefined;
        actor.probeGoal = undefined;
        if (actor.tacticalChoice?.phase === "approach") this.endTacticalChoice(actor, "evidence");
        actor.retreatUntil = 0;
      } else {
        const sense = this.skill(actor, 'informationReading', actor.skills.gameSense);
        const composure = this.skill(actor, 'composure', actor.skills.gameSense);
        const std = 1.65 + (1 - sense) * 1.45 + (1 - composure) * .65;
        const bias = (this.random() * 2 - 1) * std * .85;
        actor.bombClockEstimate = {
          estimatedRemaining: Math.max(2, 40 + bias),
          updatedAt: this.time,
          uncertaintyStd: std,
          heardUrgentBeep: false,
          heardFinalBeep: false,
          sawBomb: false,
        };
        if (actor.territoryTask) {
          actor.territoryTask = undefined;
          this.territory[actor.team].assignments.delete(actor.id);
        }
        actor.probeGoal = undefined;
        actor.retreatUntil = 0;
        if (!this.duelCommitted(actor)) {
          actor.peek = undefined;
          actor.goal = undefined;
          actor.path = [];
        }
      }
    }
    for (const defender of defenders) defender.information = `Bomb planted at ${site} — assess the routes and clock`;
    const caller = defenders.find((actor) => actor.role === "caller") ?? defenders.find((actor) => this.duty(actor) === "anchor") ?? defenders[0];
    if (caller) this.radio(caller, `Bomb planted at ${site} — checking our routes and clock.`, true);
    const postPlantCaller = this.actors.find((actor) => actor.attacking && actor.hp > 0 && actor.role === "caller") ?? this.actors.find((actor) => actor.attacking && actor.hp > 0 && this.duty(actor) === "support") ?? p;
    this.radio(postPlantCaller, "Post-plant priorities: 1 planter stays alive, 2 anchor crossfire, 3 trade, 4 delay with utility, 5 hold flank — no solo chase.", true);
  }
  /** The defuse wire is connected: the one audible tap, and the attackers who hear it react (bots and players). */
  private announceDefuseStart(p:Actor) {
    this.headCue(p,'defuse');
    this.radio(p,p.kit?'On the defuse with a kit — cover me.':'On the defuse — cover me.',true);
    this.bomb.defuseStartedAt = this.time;
    this.bomb.defusing = true;
    this.emit("objective", "[BOMB TICK] Defuse cable connected!", p.team, p.id);
    this.audioCues.push({
      kind: "bombDefuse",
      phase: "start",
      x: this.bomb.x,
      z: this.bomb.z
    });
    this.hear(p, 28, "utility");
    for (const t of this.actors.filter((a) => a.attacking && a.hp > 0 && Math.min(distance(a, p), distance(a, this.bomb)) <= (this.map.sightline(a, p) || this.map.sightline(a, this.bomb) ? 28 : 22))) {
      t.heardDefuseAt = this.time;
      t.suppression = undefined;
      t.retreatUntil = 0;
      t.watchPoint = {
        x: this.bomb.x,
        z: this.bomb.z,
        level: this.bomb.level
      };
      this.observeIntel(t, {
        key: "sound:defuse",
        observerId: t.id,
        source: "utility",
        x: this.bomb.x,
        z: this.bomb.z,
        level: this.bomb.level,
        observed: this.time,
        confidence: .96,
        uncertainty: .65
      }, false);
      this.activeBombSmoke(t);
      const hasBombUtil = (t.incendiary > 0 || t.he > 0) && distance(t, this.bomb) < 24;
      const teamAlive = this.actors.filter((a) => a.attacking && a.hp > 0).length;
      const discipline = fpsBehaviorPreferences(this.identity.players[t.id].personality).deliberation;
      if (hasBombUtil && this.bomb.remaining > 6) {
        t.nextThink = this.time;
        t.intent = "Defuse sound heard — deny bomb with post-plant utility";
      } else if (teamAlive >= 2 && this.bomb.remaining > 10 && discipline > .62 && t.postAssignment && !this.canSpamBombSmoke(t) && !this.shouldMeleeBombDefuse(t)) {
        t.nextThink = this.time;
        t.intent = "Defuse heard — verify fake vs stick before swinging";
      } else {
        t.teamRequest = { action: "pressure", at: this.time };
        t.nextThink = this.time;
        t.intent = "Defuse sound heard — contest the bomb!";
      }
    }
  }
  /** Whether the view ray points at the planted device: within 0.45 rad of the line from the eye to it. */
  private deviceInView(p:Actor):boolean {
    const eyeY=(p.crouch?1.08:1.6)+(p.jumpY??0),bombY=this.map.terrain.groundHeight(this.bomb)+.08;
    const dx=this.bomb.x-p.x,dz=this.bomb.z-p.z,dy=bombY-eyeY,len=Math.hypot(dx,dy,dz)||1;
    const view=liveRayDirection(p.yaw,p.pitch??0);
    return (view.x*dx+view.y*dy+view.z*dz)/len>Math.cos(.45);
  }
  /** A defuser's view goes to the device by hand (the same submovement aim as any other look). */
  private lookAtDevice(p:Actor):boolean {
    this.manualAimPoint(p,'device',{x:this.bomb.x,z:this.bomb.z,level:this.bomb.level},this.map.terrain.groundHeight(this.bomb)+.08,'body');
    return this.deviceInView(p);
  }
  /** Releasing the defuse key loses all progress, as in CS2. */
  private pullOffDefuse(p:Actor):void {
    this.cancelObjectiveChannel(p);
    this.bomb.defusing=this.actors.some(a=>a!==p&&!a.attacking&&a.hp>0&&a.channel>0);
  }
  /** Spectator progress ticks while a defuse continues (the defuse itself is silent after the tap). */
  private defuseProgressTick(p:Actor,dt:number) {
    const prevSec = Math.floor(p.channel - dt), curSec = Math.floor(p.channel);
    if (curSec > prevSec && curSec < (p.kit ? 5 : 10)) {
      if(curSec===2)this.radio(p,'Still on the defuse — covering the wire.',true);
      this.emit("objective", `[BOMB TICK] Defusing... ${p.channel.toFixed(1)}s`, p.team, p.id);
      if (curSec % 2 === 1) this.audioCues.push({
        kind: "bombDefuse",
        phase: "tick",
        x: p.x,
        z: p.z
      });
    }
  }
  private completeDefuse(p:Actor) {
    this.bomb.status = "defused";
    this.bomb.defusing = false;
    p.channel = 0;
    p.crouch = false;
    p.impact.defuses++;
    recordProObjectivePlay(this.proTracker, p.id);
    this.audioCues.push({
      kind: "bombDefuse",
      phase: "complete",
      x: p.x,
      z: p.z
    });
    this.emit("objective", `${p.name} defused the device`, p.team, p.id);
  }
  private useUtility(p:Actor) {
    if (this.time - p.acquired < p.reaction || p.retreatUntil > this.time || p.channel > 0 || p.utilityPreparation) return;
    const actual = this.actors.find((a) => a.id === p.target && a.hp > 0), target = p.profile ? p.noticedEnemies.find((a) => a.id === p.target) : actual;
    if (!target || !actual || distance(p, target) > 28 || !this.visible(p, actual, false)) return;
    const commit = this.computeDuelCommitment(p, actual);
    const d = distance(p, target);
    const allies = this.actors.filter((a) => a.team === p.team && a.hp > 0);
    const dx = actual.x - p.x, dz = actual.z - p.z, len = Math.hypot(dx, dz) || 1;
    const px = -dz / len, pz = dx / len;
    const coverNearby = !!p.peek?.home && distance(p, p.peek.home) <= 4.2 && !this.map.sightline(p.peek.home, actual) || [2.2, -2.2].some((s) => {
      const cand = {
        x: p.x + px * s - dx / len * .6,
        z: p.z + pz * s - dz / len * .6,
        level: p.level
      };
      return this.map.walkable(cand) && this.map.movementSegmentClear(p, cand) && !this.map.sightline(cand, actual);
    });
    const supportTarget = allies.find((a) => a !== p && !a.bomb && a.hp >= 35 && a.ammo > 0 && a.reload === 0 && a.blinded < .2 && (this.map.sightline(a, actual) || a.decision === "pressure" && distance(a, actual) < 22 || !!a.tradeContext && this.time < a.tradeContext.until));
    const decision = evaluateContactUtilityChoice({
      hasFlash: p.flash > 0,
      hasSmoke: p.smoke > 0,
      exposedToTarget: this.map.sightline(actual, p),
      coverNearby,
      targetDistance: d,
      weaponRangeFit: this.rangeFit(p, d),
      hp: p.hp,
      targetHp: target.hp,
      targetBlinded: target.blinded >= .2,
      carryingBomb: p.bomb,
      postPlantRetake: !p.attacking && this.bomb.status === "planted",
      allyCanCapitalize: !!supportTarget,
      selfFlash: this.tVal(p, "selfFlash"),
      popFlashPreference: this.tVal(p, "popFlashPreference"),
      visionDenial: this.tVal(p, "visionDenial"),
      utilityExecution: this.skill(p, "utilityExecution", p.skills.teamwork),
      duelCommitment: commit.score
    });

    if (decision.choice === "flash") {
      const burst = this.flashPopSpot(p, target, supportTarget ?? p);
      if (burst && distance(p, burst) <= 29 && !this.flashAlliesExposed(p, allies, burst)) this.throwUtility(p, "flash", burst, undefined, undefined, supportTarget ?? false);
    } else if (decision.choice === "smoke") {
      const step = clamp(d * (p.hp < 55 ? .35 : .46), 4.2, 11.5);
      const rawSmoke = {
        x: p.x + (target.x - p.x) / (d || 1) * step,
        z: p.z + (target.z - p.z) / (d || 1) * step,
        level: p.level
      };
      const smokePoint = this.map.safePoint(rawSmoke);
      if (distance(p, smokePoint) <= 18 && this.map.sightline(p, smokePoint)) this.throwUtility(p, "smoke", smokePoint, distance(p, smokePoint) < 8.5 ? "underhand" : "medium");
    }
  }
  private hear(source:Actor,radius:number,signal?:'gunfire'|'footstep'|'melee'|'reload'|'utility',weaponHint?:LiveWeaponHint) {
    const kind = signal ?? (radius >= 24 ? "gunfire" : radius < 10 ? "melee" : "footstep");
    if (kind === "gunfire" || kind === "utility") this.noiseMasks.push({
      x: source.x,
      z: source.z,
      until: this.time + (kind === "gunfire" ? .65 : 1.1),
      radius: kind === "gunfire" ? 13 : 16
    });
    for (const actor of this.actors.filter((a) => a.team !== source.team && a.hp > 0)) {
      const range = distance(actor, source);
      if (range > (this.map.sightline(actor, source) ? radius : radius * .65) || this.time - actor.seenAt < .4) continue;
      if (kind === "footstep" && this.noiseMasks.some((mask) => mask.until > this.time && distance(actor, mask) <= mask.radius)) continue;
      const reading = this.skill(actor, "informationReading", actor.skills.gameSense);
      const error = (kind === "gunfire" ? 1.4 : kind === "reload" ? 1.8 : kind === "utility" ? 2.8 : 2.3) + range * (.06 + (1 - reading) * .13);
      const bearing = this.observationRandom() * Math.PI * 2, offset = Math.sqrt(this.observationRandom()) * error;
      const point = this.map.safePoint({
        x: source.x + Math.cos(bearing) * offset,
        z: source.z + Math.sin(bearing) * offset,
        level: source.level
      });
      const contact = {
        key: `sound:${kind}:${Math.round(point.x / 7)}:${Math.round(point.z / 7)}`,
        observerId: actor.id,
        source: kind,
        ...point,
        observed: this.time,
        confidence: kind === "gunfire" ? .64 : kind === "reload" ? .48 : kind === "utility" ? .28 : .5,
        uncertainty: error,
        ...weaponHint ? { weaponHint } : {}
      };
      if (actor.profile) actor.pendingCues.push({
        at: this.time + .04 + (1 - this.skill(actor, "awareness", 0)) * .2,
        contact
      });
      else this.observeIntel(actor, contact);
      // A heard pin is placed where the listener thinks it was (with the hearing error), not where it was.
      const pinArea = kind === "utility" ? this.map.intelArea(point) : undefined;
      if (pinArea === "A" || pinArea === "B" || pinArea === "Mid") recordLiveUtilitySignal(this.utilitySignals[actor.team], { kind: "pin", area: pinArea, at: this.time, seen: false });
      actor.nextThink = Math.min(actor.nextThink, this.time + .15 + (1 - reading) * .3);
      if ((kind === "footstep" || kind === "gunfire" || kind === "utility" || kind === "reload") && !actor.target && this.time - actor.seenAt > .8) {
        const aimSound = this.resolveVisibleContactAim(actor, point);
        if (aimSound) {
          const toSource = heading(actor, aimSound);
          const holdingNow = actor.action === "Holding" || actor.action === "Crouch-holding" || actor.action === "Settling";
          if (holdingNow && Math.cos(toSource - actor.yaw) < -.35 || range < 16 && Math.cos(toSource - actor.yaw) < .2 && (actor.aimFocus?.source !== "contact" || this.time >= actor.aimFocus.until - .3)) {
            actor.aimFocus = {
              point: { ...aimSound },
              source: "contact",
              until: this.time + .85,
              from: {
                x: actor.x,
                z: actor.z
              }
            };
            if (holdingNow) actor.action = "Checking flank";
          }
        }
      }
    }
  }
  private jumpSound(player:Actor,phase:'takeoff'|'landing') {
    this.audioCues.push({
      kind: "jump",
      phase,
      x: player.x,
      y: player.jumpY,
      level: player.level,
      surface: this.map.surfaceAt(player, player.jumpY),
      z: player.z
    });
    this.hear(player, phase === "landing" ? 14 : 18, "footstep");
  }
  /** The spread the next shot leaves the barrel with. `fire` uses it, and so does the shooter choosing where to aim. */
  private shotSpread(p:Actor,shotBurst:number,sprayIndex:number,mode:'bot'|'human'|'settled'='bot') {
    const weapon = LIVE_WEAPONS[p.weapon];
    const unscopedSniper = weapon.category === "sniper" && p.scopeState !== "scoped";
    const settled = mode === 'settled';
    const human = mode === 'human';
    const speed = settled ? 0 : p.speed, airborne = !settled && p.jump;
    const crabWalk = p.crouch && !airborne && weapon.category !== "sniper" && speed <= 1.6;
    const isSmg = weapon.category === "smg";
    const rawMove = speed / (isSmg ? 8 : LIVE_RUN_SPEED);
    const movement = crabWalk ? rawMove * .2 : rawMove;
    const stationary = speed <= .12 && !airborne;
    const settleWindow = liveAccuracySettleTime(p.crouch);
    const precisionReady = settled || stationary && this.time - p.stillSince >= settleWindow || crabWalk;
    const boltAction = liveBoltAction(p.weapon);
    const cone = unscopedSniper ? weapon.unscopedCone : weapon.cone;
    const standing = cone?.width ?? weapon.spread;
    const scopedPrecision = boltAction && !unscopedSniper && !precisionReady ? .68 / .4 : 1;
    const isLightPistol = weapon.category === "pistol" && p.weapon !== "deagle";
    const settlingPenalty = (weapon.category === "rifle" || weapon.category === "sniper" || p.weapon === "deagle") && !precisionReady ? 1.5 + Math.max(0, Math.min(1, movement)) * 2 : isLightPistol && !precisionReady ? 1 + Math.max(0, Math.min(1, movement)) * .85 : 1;
    const stanceAccuracy = p.crouch ? precisionReady ? .64 : .92 : 1;
    const panicRatio = !human && this.time < (p.panicUntil ?? 0) ? clamp(((p.panicUntil ?? 0) - this.time) / .85, 0, 1) : 0;
    const moveSpread = Math.max(0, Math.min(1, movement)) * (isSmg ? .01 : .022);
    const baseSpread = (human || p.profile ? standing + moveSpread : liveAimSpread(p.skills, standing, p.pressure, p.exertion, movement, shotBurst)) * scopedPrecision * stanceAccuracy * settlingPenalty * (airborne ? 2.5 : 1) * (1 + panicRatio * .45);
    return { cone, spread: baseSpread * liveSprayBloom(p.weapon, shotBurst, sprayIndex) * liveSpamInaccuracy(p.weapon, sprayIndex), baseSpread, precisionReady, panicRatio };
  }

  private fire(p:Actor,target:Actor) {
    if (p.equipped !== p.weapon || p.weaponReady > 0 || p.reload > 0 || p.utilityPreparation || p.ammo <= 0) return;
    if (LIVE_WEAPONS[p.weapon].category === "sniper") {
      if (p.scopeState !== "scoped" && distance(p, target) > 8) return;
      if (p.scopeState === "scoped" && this.time - (p.scopedAt ?? -Infinity) < .06 + (1 - this.skill(p, "precision", p.skills.mechanics)) * .08) return;
    }
    const weapon = LIVE_WEAPONS[p.weapon], continuingGlockBurst = p.glockBurstRemaining > 0;
    const automatic = weapon.category === "rifle" || weapon.category === "smg" || weapon.category === "heavy" || p.weapon === "cz75";
    const duelTarget = !/^(prediction|known|blind|decoy):/.test(target.id);
    const learnedZone = duelTarget && this.phase === 'live' && !this.freezeAimLearning &&
      !p.aimPartial && p.target === target.id && p.manualAim?.targetId === target.id ? p.sampledAimZone : undefined;
    const acquired = p.acquired;
    p.ammo--;
    p.nextShot = this.time + weapon.interval;
    p.lastShot = this.time;
    p.lastExposedAt = this.time;
    const shootArea = this.map.intelArea(p);
    if (p.burst >= 3 || p.engagementShots >= 3) {
      if (this.informationOrders[p.team].mode === "execute" || this.bomb.status === "planted") recordTeamChaos(this.timing[p.team], shootArea, this.time);
      recordTeamChaos(this.timing[other(p.team)], shootArea, this.time);
    }
    p.shotCommitUntil = this.time + Math.min(.32, weapon.interval + .1);
    const equippedWeapon = Object.hasOwn(LIVE_WEAPONS, p.equipped) ? p.equipped : p.weapon;
    const fromY = (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? 0);
    this.audioCues.push({
      kind: "gunshot",
      weapon: (Object.hasOwn(LIVE_WEAPONS, equippedWeapon) ? equippedWeapon : p.weapon) as LiveWeapon,
      x: p.x,
      y: fromY,
      z: p.z
    });
    const firstShot = p.engagementShots === 0;
    p.engagementShots++;
    p.impact.shots++;
    if (firstShot) p.impact.firstShots++;
    if (!this.eliminations.length && !p.openingAttempted) {
      p.openingAttempted = true;
      p.impact.openingAttempts++;
    }
    p.burst++;
    const shotBurst = p.burst;
    const d = distance(p, target);
    const unscopedSniper = weapon.category === "sniper" && p.scopeState !== "scoped";
    if (unscopedSniper) {
      p.action = "No-scoping";
      p.intent = "Take the close shot without the optic";
    }
    const startsGlockBurst = p.weapon === "glock" && !continuingGlockBurst && d < 8 && p.ammo >= 2 && this.skill(p, "decisionMaking", p.skills.gameSense) > .58;
    if (continuingGlockBurst) {
      p.glockBurstRemaining--;
      p.nextShot = this.time + (p.glockBurstRemaining > 0 ? .055 : weapon.interval);
    } else if (startsGlockBurst) {
      p.glockBurstRemaining = 2;
      p.nextShot = this.time + .055;
    }
    if (!automatic && !liveBoltAction(p.weapon) && p.ammo >= 3) {
      const commit = this.computeDuelCommitment(p, target);
      if (commit.score >= .65) p.shotCommitUntil = Math.max(p.shotCommitUntil, this.time + weapon.interval + .25 + commit.score * .25);
    }
    if (p.weapon === "deagle" && d > 12) p.nextShot += .32;
    else if (weapon.category === "pistol" && p.weapon !== "cz75" && d > 18 && p.burst >= 2) {
      p.nextShot += (d > 30 ? .26 : .16) + (1 - this.skill(p, "recoilControl", p.skills.recoilControl)) * .08;
      p.burst = 0;
    } else if (weapon.category === "pistol" && p.weapon !== "cz75" && d > 13 && p.burst >= 3) {
      p.nextShot += .1 + (1 - this.skill(p, "recoilControl", p.skills.recoilControl)) * .06;
      p.burst = 0;
    }
    const boltAction = liveBoltAction(p.weapon);
    const sprayIndex = p.sprayIndex ?? 0;
    const { cone, spread, baseSpread, precisionReady, panicRatio } = this.shotSpread(p, shotBurst, sprayIndex);
    const input = (p.profile ? detailedInputError(p.profile, p.pressure + this.scorePressure(p), this.executionRandom, LIVE_WEAPONS[p.weapon].category === "sniper", this.skill(p, "consistency", .5)) * .75 : 0) + panicRatio * .022 * (this.executionRandom() + this.executionRandom() - 1);
    const recoilControl = this.skill(p, "recoilControl", p.skills.recoilControl);
    const trueRecoil = liveSprayOffset(p.weapon, sprayIndex, p.crouch);
    const desiredPitch = Math.atan2(liveActorHeadY(target) - fromY, d || 1);
    const { yaw, pitch } = liveShotAngles(p.weapon, cone, spread, sprayIndex,
      p.yaw + input + trueRecoil.yaw, (p.pitch ?? desiredPitch) + trueRecoil.pitch, this.executionRandom);
    const stepDelta = liveSprayDelta(p.weapon, sprayIndex + 1, p.crouch);
    p.sprayIndex = boltAction ? 0 : sprayIndex + 1;
    const vp = liveViewPunchScale(p.weapon);
    const shotPunch = (boltAction ? .035 : p.weapon === "deagle" ? .028 : weapon.category === "shotgun" ? .024 : p.weapon === "ak47" || p.weapon === "rifle" || p.weapon === "negev" ? .011 : weapon.category === "rifle" ? .007 : .0045) * (p.crouch ? .85 : 1);
    p.recoil = trueRecoil.yaw * vp + stepDelta.yaw * .65;
    p.recoilPitch = Math.max(0, trueRecoil.pitch * vp) + stepDelta.pitch * .85 + shotPunch;
    if (p.profile) {
      const refYaw = p.sprayAnchor?.yaw ?? heading(p, target);
      const refPitch = p.sprayAnchor?.pitch ?? desiredPitch;
      p.motor.inputSamples++;
      p.motor.inputErrorSum += input;
      p.motor.inputErrorSquareSum += input * input;
      p.motor.recoilSamples++;
      p.motor.recoilResidualSum += Math.abs(angle(p.yaw + trueRecoil.yaw - refYaw)) + Math.abs((p.pitch ?? desiredPitch) + trueRecoil.pitch - refPitch);
    }
    const { victim, victimHit, victimDamageScale, direction, to, toY } = this.traceShot(p, yaw, pitch, fromY, equippedWeapon);
    if (this.proTracker && duelTarget) {
      const precisionGun = weapon.category === "rifle" || weapon.category === "sniper" || weapon.category === "heavy" || p.weapon === "deagle";
      recordProShotSample(this.proTracker, p.id, precisionGun && d > 8, precisionReady, !!victimHit);
    }
    if (weapon.category === "sniper") {
      p.scopeState = "cycling";
      p.scopeLevel = 0;
      p.scopeUntil = p.nextShot;
      p.scopeHoldUntil = p.nextShot + .12;
      p.retreatUntil = this.tVal(p, "sniperRepeek") > .72 ? this.time + .55 : this.time + 1.25;
      const heat = this.heatSampler(p.team);
      const nearbyCover = this.map.findCover(p, target, this.actors.filter((a) => a !== p), p.profile ? this.skill(p, "positioning", p.skills.gameSense) : undefined, [], heat);
      if (nearbyCover) {
        p.goal = nearbyCover;
        p.path = this.map.findPath(p, nearbyCover, [target], this.skill(p, "positioning", p.skills.gameSense), heat);
      }
      p.intent = unscopedSniper ? "No-scope shot — reposition while cycling the bolt" : "Shoot and scoot — cycling sniper bolt in cover";
      p.action = unscopedSniper ? "No-scoping" : "Cycling bolt in cover";
      this.radio(p,nearbyCover?"Shot fired — cycling bolt toward cover!":"Shot fired — cycling bolt!",true);
    }
    this.applyShotHit(p, {
      victim,
      victimHit,
      victimDamageScale,
      direction,
      to,
      toY
    }, firstShot, unscopedSniper);
    if (learnedZone) {
      const hit = victim === target && victim.team !== p.team ? victimHit?.region : undefined;
      const killSeconds = hit && target.hp <= 0 ? Math.max(0, this.time - acquired) : undefined;
      const learner = this.combatLearner(p.team);
      if (learner) learner.recordAim(p.id, d, learnedZone, hit, killSeconds);
      else this.matchAimHistory.record(p.id, d, learnedZone, hit, killSeconds);
    }
    if (automatic && duelTarget && p.ammo > 0) {
      const aim = p.manualAim?.targetId === target.id ? p.manualAim : undefined;
      const range = distance(p, p.aimPoint ?? target);
      const urgency = clamp(.5 * p.pressure + .35 * Math.exp(-Math.max(0, this.time - p.damageAt) / .55) + .15 * (this.identity.teams[p.team]?.plan.aggression ?? .5), 0, 1);
      const cadence = evaluateLiveSprayCadence({
        weapon: p.weapon,
        index: p.sprayIndex,
        consecutiveShots: shotBurst,
        range,
        baseSpread,
        aimError: aim ? Math.hypot(aim.errYaw, aim.errPitch) : 0,
        partialTarget: !!p.aimPartial,
        crouch: p.crouch,
        recoilControl,
        ammo: p.ammo,
        urgency,
        preference: this.tVal(p, "sprayCommitment") - (this.tVal(p, "burstPreference") + this.tVal(p, "tapPreference")) / 2
      });
      if (((weapon.category === "rifle" && this.phase === "live" && target.hp > 0 ? this.combatLearner(p.team)?.choose(p.id, target.id, p.team, fpsFireContext(range, p.speed, p.ammo, weapon.magazine), this.mechanicsRandom, cadence.sustainAdvantage) : undefined) ?? (cadence.sustainAdvantage > 0 ? "sustain" : "burst")) === "sustain") p.shotCommitUntil = this.time + weapon.interval + .08 + urgency * .12;
      else {
        p.nextShot = this.time + cadence.resetSeconds;
        p.shotCommitUntil = this.time;
        p.sprayTransferUntil = undefined;
        p.sprayAnchor = undefined;
        p.sprayBias = undefined;
        p.burst = 0;
      }
    }
  }
  /**
  * One bullet along a fired direction (bots and exhibition players alike): walls and penetration, the
  * first body hit, smoke disturbance, the broadcast shot line and near-miss reactions. Damage is applied
  * separately (`applyShotHit`) so a caller can act between the trace and the hit, as `fire` does for snipers.
  */
  private traceShot(p:Actor,yaw:number,pitch:number,fromY:number,equippedWeapon:LiveEquippedWeapon) {
    const origin = {
      x: p.x,
      y: fromY,
      z: p.z
    }, direction = liveRayDirection(yaw, pitch), farPoint = {
      x: p.x + direction.x * 65,
      y: fromY + direction.y * 65,
      z: p.z + direction.z * 65
    };
    const wallHits = this.map.wallIntersections(origin, farPoint), opaqueWall = wallHits.find((hit) => !hit.wall.bulletPenetration);
    const wallRange = opaqueWall ? opaqueWall.t * 65 : 65;
    const destructibleHit = this.intactDestructibleHit(origin, farPoint);
    const destructibleDist = destructibleHit ? destructibleHit.t * 65 : Infinity;
    let victim: Actor | undefined, victimHit: ReturnType<typeof traceLiveActorHit> | undefined, victimDamageScale = 1;
    for (const actor of this.actors.filter((a) => a !== p && a.hp > 0)) {
      const hit = traceLiveActorHit(origin, direction, wallRange, actor);
      if (!hit || hit.distance >= wallRange || victimHit && hit.distance >= victimHit.distance) continue;
      const wallsBefore = wallHits.filter((wall) => wall.t * 65 < hit.distance - 1e-5);
      if (wallsBefore.some((wall) => !wall.wall.bulletPenetration)) continue;
      const penetration = wallsBefore[0];
      if (penetration && hit.distance - penetration.t * 65 > 30) continue;
      victim = actor;
      victimHit = hit;
      victimDamageScale = penetration?.wall.bulletPenetration ?? 1;
      if (destructibleHit && destructibleDist < hit.distance - 1e-5) {
        victimDamageScale *= destructibleHit.solid.bulletPenetration ?? .45;
      }
    }
    if (destructibleHit && destructibleDist < (victimHit?.distance ?? wallRange) + 1e-4) {
      const weaponDamage = Object.hasOwn(LIVE_WEAPONS, equippedWeapon) ? LIVE_WEAPONS[equippedWeapon as LiveWeapon].damage : 30;
      this.damageDestructible(destructibleHit.id, weaponDamage, p);
    }
    const range = victimHit?.distance ?? wallRange;
    const to = {
      x: origin.x + direction.x * range,
      z: origin.z + direction.z * range
    };
    const toY = origin.y + direction.y * range;
    for (const smoke of this.smokes) if (closestShotApproach({
      x: smoke.x,
      y: smoke.y,
      z: smoke.z
    }, origin, {
      x: to.x,
      y: toY,
      z: to.z
    }).distance < smoke.radius * .9) {
      const bump = Math.min(.85, (smoke.disturbance ?? 0) + LIVE_HE_RULES.shotSmokeDisturbance * .55);
      this.disturbSmoke(smoke, bump, this.time + .55);
    }
    this.shots.push({
      id: ++this.sequence,
      time: this.time,
      actorId: p.id,
      weapon: (Object.hasOwn(LIVE_WEAPONS, equippedWeapon) ? equippedWeapon : p.weapon) as LiveWeapon,
      from: {
        x: origin.x,
        z: origin.z
      },
      to,
      fromY: origin.y,
      toY,
      team: p.team,
      ...victim && victimHit ? {
        targetId: victim.id,
        hitRegion: victimHit.region
      } : {}
    });
    let nearestMiss;
    for (const actor of this.actors.filter((a) => a !== p && a !== victim && a.team !== p.team && a.hp > 0)) {
      let near;
      for (const y of [liveActorHeadY(actor), .92 + actor.jumpY]) {
        const sample = closestShotApproach({
          x: actor.x,
          y,
          z: actor.z
        }, origin, {
          x: to.x,
          y: toY,
          z: to.z
        });
        if (!near || sample.distance < near.distance) near = sample;
      }
      if (near && near.distance < 1.05) {
        const strength = 1 - near.distance / 1.05;
        this.recordIncoming(actor, p, "near-miss", strength);
        this.reactToIncomingFire(actor, p, "near-miss", strength, p.weapon);
        if (!nearestMiss || near.distance < nearestMiss.distance) nearestMiss = near;
      }
    }
    if (nearestMiss) this.audioCues.push({
      kind: "nearMiss",
      x: nearestMiss.x,
      z: nearestMiss.z
    });
    return {
      victim,
      victimHit,
      victimDamageScale,
      direction,
      to,
      toY
    };
  }
  private applyShotHit(p:Actor,shot:ReturnType<FpsLiveSimulation['traceShot']>,firstShot:boolean,unscopedSniper:boolean) {
    const weapon = LIVE_WEAPONS[p.weapon];
    const { victim, victimHit, victimDamageScale, direction, to, toY } = shot;
    if (victim && victimHit) {
      const isHeadshot = victimHit.region === "head";
      if (isHeadshot && victim.team !== p.team) p.impact.headshots++;
      const multiplier = isHeadshot ? weapon.headshotMultiplier : 1;
      const impactRange = victimHit.distance;
      const pelletHits = weapon.pellets ? weapon.pellets * Math.max(.08, 1 - impactRange / 15) : 1;
      const falloff = 1 - (weapon.rangeLoss ?? .2) * Math.max(0, impactRange - 12) / 53;
      const rawDamage = weapon.damage * multiplier * pelletHits * victimDamageScale * Math.max(.4, falloff);
      this.damage(p, victim, rawDamage, isHeadshot, p.weapon, firstShot, victim.id, victim.team === p.team ? LIVE_FRIENDLY_FIRE_RULES.bulletDamageScale : 1, {
        wallbang: victimDamageScale < 1,
        noScope: unscopedSniper
      }, {
        region: isHeadshot ? "head" : toY - victim.jumpY < .62 ? "legs" : "torso",
        point: {
          x: to.x,
          y: toY,
          z: to.z
        },
        direction: { ...direction },
        strength: clamp(rawDamage / 65, .65, 1.45)
      });
    }
    const hint = weaponHintForWeapon(p.weapon, weapon.category);
    const soundRadius = hint === "sniper" ? 34 : hint === "suppressed" ? 14.5 : p.weapon === "deagle" ? 28 : weapon.category === "pistol" ? 20 : p.weapon === "negev" ? 30 : hint === "shotgun" ? 22 : 24;
    this.hear(p, soundRadius, "gunfire", hint);
  }
  private recordIncoming(player:Actor,source:FpsPoint,kind:LiveFireCue['kind'],strength:number):void  {
    if (kind === "near-miss" && this.fireCues.some((cue) => cue.playerId === player.id && this.time - cue.at < .12)) return;
    const bearing = Math.round(heading(player, source) / (Math.PI / 8)) * (Math.PI / 8);
    this.fireCues.push({
      id: ++this.fireCueSequence,
      playerId: player.id,
      at: this.time,
      bearing,
      kind,
      strength: clamp(strength, 0, 1)
    });
    if (this.fireCues.length > 40) this.fireCues.splice(0, this.fireCues.length - 40);
  }
  private reactToIncomingFire(actor:Actor,source:Actor,kind:LiveFireCue['kind'],strength:number,weaponId?:LiveEquippedWeapon):void  {
    if (actor.hp <= 0 || actor.team === source.team || actor === source) return;
    actor.underFireCount = this.time - (actor.underFireAt ?? -100) < 1.4 ? Math.min(8, (actor.underFireCount ?? 0) + 1) : 1;
    actor.underFireAt = this.time;
    actor.underFireKind = kind;
    const identified = this.visible(actor, source);
    const reading = this.skill(actor, "informationReading", actor.skills.gameSense);
    const suppressed = weaponId === "usp_s" || weaponId === "m4a1_s";
    const wCat = weaponId && Object.hasOwn(LIVE_WEAPONS, weaponId) ? LIVE_WEAPONS[weaponId as LiveWeapon].category : undefined;
    actor.underFireGun = wCat !== undefined;
    const weaponHint = weaponId && wCat ? weaponHintForWeapon(weaponId, wCat) : undefined;
    let point;
    if (identified) point = {
      x: source.x,
      z: source.z,
      level: source.level
    };
    else {
      const dist = distance(actor, source);
      const baseError = (kind === "hit" ? 2.4 : 3.6) + (suppressed ? 2.4 : 0) + dist * (.08 + (1 - reading) * .12);
      const jitter = (this.observationRandom() - .5) * (kind === "hit" ? .45 : .8) * (1.25 - reading * .5);
      const estDist = clamp(dist * (.78 + this.observationRandom() * .44), 4, 38);
      const approxBearing = heading(actor, source) + jitter;
      point = this.map.safePoint({
        x: actor.x + Math.sin(approxBearing) * estDist,
        z: actor.z + Math.cos(approxBearing) * estDist,
        level: source.level
      });
      if (kind === "near-miss") this.observeIntel(actor, {
        key: `incoming:${Math.round(point.x / 6)}:${Math.round(point.z / 6)}`,
        observerId: actor.id,
        source: "damage",
        ...point,
        observed: this.time,
        confidence: clamp(.46 + strength * .18, .44, .64),
        uncertainty: baseError,
        ...weaponHint ? { weaponHint } : {}
      });
    }
    actor.underFireFrom = point;
    const reactionSkill = this.skill(actor, "reactions", actor.skills.mechanics) * .5 + reading * .5;
    actor.nextThink = Math.min(actor.nextThink, this.time + .04 + (1 - reactionSkill) * .12);
    if (!actor.target) {
      const aimFire = this.resolveVisibleContactAim(actor, point) ?? point;
      const toFire = heading(actor, aimFire);
      if (Math.abs(angle(toFire - actor.yaw)) > .42 || actor.aimFocus?.source !== "contact" || this.time >= actor.aimFocus.until - .45) actor.aimFocus = {
        point: { ...aimFire },
        eyeY: this.map.terrain.groundHeight(aimFire) + 1.58,
        source: "contact",
        until: this.time + .95,
        from: {
          x: actor.x,
          z: actor.z
        }
      };
      if (kind === "near-miss" && Math.cos(angle(heading(actor, source) - actor.yaw)) < -.25) {
        const composure = this.skill(actor, "decisionMaking", actor.skills.gameSense) * .5 + this.skill(actor, "reactions", actor.skills.mechanics) * .5;
        actor.panicUntil = Math.max(actor.panicUntil ?? 0, this.time + .3 + (1 - composure) * .4);
        if (actor.action === "Holding" || actor.action === "Crouch-holding" || actor.action === "Settling" || actor.action === "Taking space" || actor.action === "Rotating") actor.action = "Checking incoming fire";
      }
    }
    if (actor.target && (actor.underFireCount ?? 0) >= 3 && actor.hp < 45 && !actor.jump && actor.speed < .8 && this.objectiveTimePressure(actor)<.72 && this.time >= (actor.crouchCooldownUntil ?? 0) && (actor.crouchFatigue ?? 0) < .5) {
      actor.crouch = true;
      actor.crouchUntil = Math.max(actor.crouchUntil, this.time + .55);
    }
    if (((actor.underFireCount ?? 0) >= 2 || kind === "hit" && strength >= .44) && this.time - (actor.lastUnderFireRadioAt ?? -100) > 4.5) {
      actor.lastUnderFireRadioAt = this.time;
      const callout = this.map.callout(point);
      this.radio(actor, identified ? `Contact ${callout} — taking fire!` : `Taking fire from ${callout}!`);
    }
  }
  private damage(p:Actor,victim:Actor,rawDamage:number,isHeadshot:boolean,weaponId:LiveEquippedWeapon,firstShot?:boolean,sampleTarget?:string,friendlyDamageScale=1,flags?:{throughSmoke?:boolean;flashAssisted?:boolean;wallbang?:boolean;scopedSniper?:boolean;noScope?:boolean;collateral?:boolean},impact?:LiveFatalImpact) {
    const friendly = p.team === victim.team, scaledRawDamage = rawDamage * (friendly ? clamp(friendlyDamageScale, 0, 1) : 1);
    const armorScale = Object.hasOwn(LIVE_WEAPONS, weaponId) ? LIVE_WEAPONS[weaponId as LiveWeapon].armorScale ?? .78 : weaponId === "incendiary" ? 1.0 : weaponId === "he" ? .62 : .78;
    const damage = scaledRawDamage * (victim.armor > 0 ? armorScale : 1), actualDamage = Math.min(victim.hp, damage);
    if (this.phase === "live" && !friendly && actualDamage > 0) {
      this.roundOrderObservation.firstContactSeconds ??= this.liveElapsed;
      if (actualDamage >= victim.hp && victim.attacking && this.bomb.status !== "planted" && this.duty(victim) === "entry" && this.roundOrderObservation.entrySupported === undefined) this.roundOrderObservation.entrySupported = this.actors.some((trader) => trader.team === victim.team && trader.hp > 0 && trader.tradeFor === victim.id && distance(trader, victim) < 10 && trader.equipped === trader.weapon && trader.weaponReady <= 0 && trader.ammo > 0 && trader.reload <= 0 && trader.blinded < .2 && this.visible(trader, p, false));
    }
    if (this.phase === "live" && !friendly && actualDamage > 0 && victim.blinded >= .2 && victim.flashedBy !== p.id && victim.flashedByGrenade !== undefined && (Object.hasOwn(LIVE_WEAPONS, weaponId) || weaponId === "knife")) {
      const flash = this.utilityLog.findLast((e) => e.grenadeId === victim.flashedByGrenade);
      if (flash?.team === p.team && flash.outcome) {
        flash.outcome.teammateUsedOpening = true;
        const fTrack = this.activeUtilityGrades.get(flash.grenadeId);
        if (fTrack?.flashInput) {
          fTrack.flashInput.teammateUsedOpening = true;
          if (victim.hp <= 0) fTrack.flashInput.followUpKills = (fTrack.flashInput.followUpKills ?? 0) + 1;
        }
      }
    }
    if (friendly && p !== victim) this.friendlyDamage += Math.max(0, actualDamage);
    if (actualDamage > 0 && p !== victim) this.recordIncoming(victim, p, "hit", Math.min(1, actualDamage / 45));
    if (actualDamage > 0 && (Object.hasOwn(LIVE_WEAPONS, weaponId) || weaponId === "knife")) {
      const region = isHeadshot ? "head" : "body", lethal = actualDamage >= victim.hp;
      this.bloodMarks.push({
        level: victim.level,
        id: ++this.sequence,
        x: victim.x,
        z: victim.z,
        startedAt: this.time,
        region,
        radius: region === "head" ? .46 : .34
      });
      this.audioCues.push({
        kind: "impact",
        region,
        lethal,
        x: victim.x,
        z: victim.z,
        shooterId: p.id,
        victimId: victim.id
      });
    }
    const rifleShot = Object.hasOwn(LIVE_WEAPONS, weaponId) && LIVE_WEAPONS[weaponId as LiveWeapon].category === "rifle";
    if (!friendly) {
      const prior = victim.damageLedger?.get(p.id);
      victim.damageLedger?.set(p.id, {
        damage: (prior?.damage ?? 0) + actualDamage,
        at: this.time
      });
      if (weaponId !== "knife") p.impact.hits++;
      p.impact.damage += actualDamage;
      if (weaponId === "he" || weaponId === "incendiary") p.impact.utilityDamage += actualDamage;
      if (firstShot) p.impact.firstShotHits++;
      if (!p.engagementDamaged && weaponId !== "knife" && victim.id === sampleTarget) {
        p.engagementDamaged = true;
        p.impact.timeToDamageSamples++;
        p.impact.timeToDamageMs += Math.max(0, this.time - p.acquired) * 1e3;
      }
      if (this.phase === "live") {
        this.movementLearner(p.team)?.recordDamage(p.id, victim.id, actualDamage);
        this.movementLearner(victim.team)?.recordIncoming(victim.id, p.id, actualDamage);
        if (rifleShot) {
          this.combatLearner(p.team)?.recordDamage(p.id, victim.id, actualDamage);
          this.combatLearner(victim.team)?.recordIncoming(victim.id, p.id, actualDamage);
        }
      }
    }
    const victimArmorBefore = victim.armor;
    victim.armor = Math.max(0, victim.armor - scaledRawDamage * .25);
    victim.hp = Math.max(0, victim.hp - damage);
    victim.damageAt = this.time;
    if(victim.hp>0)this.headCue(victim,victim.hp<30?'low_hp':'under_fire');
    if (victim.hp > 0 && actualDamage > 0 && Object.hasOwn(LIVE_WEAPONS, weaponId)) {
      const tag = applyLiveBulletTag(victim.tagSlow !== undefined && victim.tagAt !== undefined && victim.tagUntil !== undefined ? {
        slow: victim.tagSlow,
        at: victim.tagAt,
        until: victim.tagUntil
      } : undefined, (Object.hasOwn(LIVE_WEAPONS, weaponId) ? weaponId as LiveWeapon : p.weapon), victimArmorBefore, actualDamage, this.time);
      victim.tagSlow = tag.slow;
      victim.tagAt = tag.at;
      victim.tagUntil = tag.until;
      if (!victim.jump && victim.speed > .4) {
        const tagCap = (victim.crouch ? LIVE_CROUCH_SPEED : victim.equipped === "knife" ? LIVE_KNIFE.runSpeed : LIVE_RUN_SPEED) * tag.slow;
        if (victim.speed > tagCap) {
          const nextSpeed = victim.speed + (tagCap - victim.speed) * .55;
          const ratio = nextSpeed / victim.speed;
          victim.vx *= ratio;
          victim.vz *= ratio;
          victim.speed = nextSpeed;
        }
      }
    }
    if (victim.hp > 0 && !friendly) {
      if (p !== victim && victim.manualAim && !this.diagnostics.snapAim && !this.diagnostics.staticRoles) applyLiveAimPunch(victim.manualAim, {
        damage: actualDamage,
        isHeadshot,
        armor: victim.armor,
        composure: this.skill(victim, "composure", victim.skills.clutch)
      }, this.executionRandom);
      if (p !== victim && victim.target !== p.id && Math.cos(angle(heading(victim, p) - victim.yaw)) < -.25) {
        const composure = this.skill(victim, "decisionMaking", victim.skills.gameSense) * .5 + this.skill(victim, "reactions", victim.skills.mechanics) * .5;
        victim.panicUntil = Math.max(victim.panicUntil ?? 0, this.time + .5 + (1 - composure) * .55);
        if (!victim.target) victim.reaction = Math.max(victim.reaction, this.reactionDelay(victim) + .08 + (1 - composure) * .12);
      }
      const identified = this.visible(victim, p), error = identified ? 0 : 3 + distance(p, victim) * .12;
      const bearing = this.observationRandom() * Math.PI * 2, point = identified ? {
        x: p.x,
        z: p.z
      } : this.map.safePoint({
        x: p.x + Math.cos(bearing) * error * .7,
        z: p.z + Math.sin(bearing) * error * .7,
        level: p.level
      });
      this.observeIntel(victim, {
        key: identified ? `enemy:${p.id}` : `damage:${Math.round(point.x / 7)}:${Math.round(point.z / 7)}`,
        enemyId: identified ? p.id : undefined,
        observerId: victim.id,
        source: identified ? "sight" : "damage",
        ...point,
        observed: this.time,
        confidence: identified ? .98 : .68,
        uncertainty: identified ? .45 : error
      });
      if (actualDamage > 0 && p !== victim) this.reactToIncomingFire(victim, p, "hit", Math.min(1, actualDamage / 45), weaponId);
      victim.nextThink = Math.min(victim.nextThink, this.time + .12);
      if (actualDamage >= 35 && victim.hp <= 55 && this.visible(p, victim, false)) {
        this.radio(p, `${victim.name}'s lit ${Math.round(100 - victim.hp)} HP — swing him together bro!`);
        const skill = this.skill(p, "communication", p.skills.teamwork), communication = this.identity.teams[p.team].chemistry.communication;
        const delay = Math.max(.08, (1 - skill) * .25 + (1 - communication) * .15);
        this.reports.push({
          team: p.team,
          source: p.id,
          at: this.time + delay,
          contact: {
            key: `enemy:${victim.id}`,
            enemyId: victim.id,
            observerId: p.id,
            source: "sight" as const,
            x: victim.x,
            z: victim.z,
            level: victim.level,
            observed: this.time,
            confidence: .94,
            uncertainty: .75,
            lit: true
          }
        });
        if (!this.diagnostics.staticRoles && actualDamage >= 18) {
          const attackerMate = this.actors
            .filter((a) => a.team === p.team && a !== p && a.hp >= 30 && !a.bomb && a.channel === 0 && a.ammo > 0 && a.reload === 0 && !this.duelCommitted(a) && distance(a, p) < 16)
            .sort((a, b) => distance(a, p) - distance(b, p))[0];
          if (attackerMate) attackerMate.nextThink = Math.min(attackerMate.nextThink, this.time + delay);
        }
      }
      if (identified && !this.diagnostics.staticRoles && actualDamage >= 18) {
        const commSkill = this.skill(victim, "communication", victim.skills.teamwork), teamComm = this.identity.teams[victim.team].chemistry.communication;
        const callDelay = Math.max(.1, .12 + (1 - commSkill) * .22 + (1 - teamComm) * .12);
        const rankedPartners = this.actors.filter((a) => a.team === victim.team && a.hp >= 28 && a !== victim && !a.bomb && a.channel === 0 && a.ammo > 0 && a.reload === 0 && !this.duelCommitted(a)).map((a) => ({
          a,
          ev: this.scoreTradeCandidate(a, victim, p, false)
        })).filter((c) => c.ev.shouldRespond).sort((a, b) => b.ev.score - a.ev.score);
        const scoredPartner = rankedPartners[0];
        const partner = scoredPartner?.a;
        for (const extra of rankedPartners.slice(1, 2)) {
          extra.a.watchPoint = { x: p.x, z: p.z, level: p.level };
          extra.a.nextThink = Math.min(extra.a.nextThink, this.time + callDelay + .06);
        }
        if (partner && !partner.tradeSwing) {
          partner.watchPoint = {
            x: p.x,
            z: p.z,
            level: p.level
          };
          if (this.map.sightline(partner, p)) {
            partner.aimFocus = { point: { x: p.x, z: p.z, level: p.level }, source: "contact", until: this.time + 1.4, from: { x: partner.x, z: partner.z } };
          }
          partner.nextThink = Math.min(partner.nextThink, this.time + callDelay);
          if (victim.hp < (victim.attacking ? 82 : 64) || scoredPartner.ev.score > scoredPartner.ev.holdScore + (victim.attacking ? .10 : .16)) {
            const at = this.time + callDelay;
            partner.tradeContext = {
              point: {
                x: p.x,
                z: p.z,
                level: p.level
              },
              until: at + 2.4,
              victim: victim.id
            };
            if (!this.visible(partner, p)) {
              partner.tradeSwing = {
                point: {
                  x: p.x,
                  z: p.z,
                  level: p.level
                },
                at,
                until: at + 2,
                victim: victim.id,
                via: {
                  x: victim.x,
                  z: victim.z,
                  level: victim.level
                }
              };
              partner.nextPeek = Math.min(partner.nextPeek, at);
            }
          }
        }
      }
    }
    if (victim.hp === 0) {
      releaseActorBlackboard(this.teamBlackboard(victim.team), victim.id);
      this.routeLearner(victim.team)?.close(victim, this.time);
      this.movementLearner(victim.team)?.close(victim.id);
      if (!friendly) {
        p.kills++;
        this.headCue(p,isHeadshot?'headshot':'kill');
        this.roundKills.set(p.id, (this.roundKills.get(p.id) ?? 0) + 1);
        p.cash = Math.min(1e4, p.cash + (Object.hasOwn(LIVE_WEAPONS, weaponId) ? LIVE_WEAPONS[weaponId as LiveWeapon].killReward ?? 250 : 300));
        if (this.phase === "live") {
          this.combatLearner(p.team)?.recordKill(p.id, victim.id);
          this.movementLearner(p.team)?.recordKill(p.id, victim.id);
        }
      } else if (p !== victim) p.teamKills = (p.teamKills ?? 0) + 1;
      const lastAlly=this.actors.filter(a=>a!==victim&&a.team===victim.team&&a.hp>0);
      if(lastAlly.length===1)this.headCue(lastAlly[0],'clutch');
      victim.deaths++;
      victim.channel = 0;
      if (!friendly) {
        victim.recentDeathSpots ??= [];
        victim.recentDeathSpots.push({
          round: this.round,
          x: victim.x,
          z: victim.z,
          level: victim.level
        });
        if (victim.recentDeathSpots.length > 8) victim.recentDeathSpots.shift();
      }
      const fatal = impact ?? {
        region: isHeadshot ? "head" : "torso",
        point: {
          x: victim.x,
          y: victim.jumpY + (isHeadshot ? 1.54 : 1) * (victim.crouch ? .76 : 1),
          z: victim.z
        },
        direction: {
          x: Math.sin(heading(p, victim)),
          y: 0,
          z: Math.cos(heading(p, victim))
        },
        strength: .7
      };
      this.corpses.push({
        id: ++this.sequence,
        playerId: victim.id,
        attacking: victim.attacking,
        at: this.time,
        x: victim.x,
        z: victim.z,
        level: victim.level,
        y: victim.jumpY,
        yaw: victim.yaw,
        vx: victim.vx,
        vz: victim.vz,
        vy: victim.jumpVy,
        crouch: victim.crouch,
        impact: {
          ...fatal,
          point: { ...fatal.point },
          direction: { ...fatal.direction }
        }
      });
      this.endActorMovementOnDeath(victim);
      if (!friendly) for (const helper of this.actors.filter((a) => a.team === p.team && a !== p)) {
        const contribution = victim.damageLedger?.get(helper.id);
        if (contribution && contribution.damage >= 35 && this.time - contribution.at < 12 || victim.blinded > .2 && victim.flashedBy === helper.id) {
          helper.assists = (helper.assists ?? 0) + 1;
          this.roundAssists.add(helper.id);
        }
      }
      if (!friendly) for (const ally of this.actors.filter((a) => a.team === victim.team && a.profile)) ally.mentalState.setback = Math.min(1, ally.mentalState.setback + (ally === victim ? .3 : .08));
      // Process review: how well each living teammate was placed to trade this death.
      if (!friendly) for (const ally of this.actors) if (ally.team === victim.team && ally !== victim && ally.hp > 0)
        recordProTradePosition(this.proTracker, ally.id, this.map.sightline(ally, p, ally.jumpY + (ally.crouch ? 1.08 : 1.6), p.jumpY + (p.crouch ? 1.08 : 1.6)) ? 1 : Math.exp(-Math.max(0, distance(ally, victim) - 6) / 8));
      if (!friendly && !this.eliminations.length) {
        p.impact.openingKills++;
        this.firstBloodArea = liveIntelArea(victim, this.map.intelArea);
      }
      if (!friendly) {
        for (const e of this.eliminations) if (e.killer === victim.id && this.time - e.at <= 3 && this.actors.some((a) => a.id === e.victim && a.team === p.team)) this.roundTradedVictims.add(e.victim);
      }
      const trades = friendly ? [] : this.eliminations.filter((e) => e.killer === victim.id && !e.traded && this.time - e.at <= 1.5 && this.actors.some((a) => a.id === e.victim && a.team === p.team));
      if (trades.length) {
        p.impact.tradeKills++;
        recordProTradeSample(this.proTracker, p.id, true);
        if (this.playbookExecution && p.attacking) noteAttackMilestone(this.playbookExecution, "traded_entry", this.liveElapsed);
        for (const trade of trades) {
          trade.traded = true;
          const tv = this.actors.find((a) => a.id === trade.victim);
          if (tv) tv.impact.tradedDeaths++;
        }
      }
      for (const sideTeam of (["blue", "red"] as const)) {
        if (this.roundClutchCandidate[sideTeam]) continue;
        const aliveSide = this.actors.filter((a) => a.team === sideTeam && a.hp > 0);
        const aliveEnemy = this.actors.filter((a) => a.team !== sideTeam && a.hp > 0);
        if (aliveSide.length === 1 && aliveEnemy.length >= 1) this.roundClutchCandidate[sideTeam] = {
          actorId: aliveSide[0].id,
          opponents: aliveEnemy.length
        };
      }
      const flashHelper = friendly ? undefined : this.actors.find((a) => a.id === victim.flashedBy && a.id !== p.id && a.team === p.team);
      if (victim.blinded > .2 && flashHelper) {
        flashHelper.impact.flashAssists++;
        this.roundFlashAssists.add(flashHelper.id);
      }
      victim.impact.unusedUtilityOnDeath += victim.flash + victim.smoke + victim.incendiary + victim.he;
      for (const kind of [
        "flash",
        "smoke",
        "incendiary",
        "he"
      ] as const) while (victim[kind] > 0) {
        const offset = victim[kind] * .18;
        this.droppedUtility.push({
          id: ++this.sequence,
          kind,
          team: victim.team,
          at: this.time,
          x: victim.x + offset,
          z: victim.z - offset,
          level: victim.level
        });
        victim[kind]--;
      }
      this.confirmedDeaths.add(victim.id);
      if (!friendly) {
        this.eliminations.push({
          killer: p.id,
          victim: victim.id,
          team: p.team,
          at: this.time,
          traded: false
        });
        const killArea = this.map.intelArea(victim);
        this.timing[p.team].lastKillAt = this.time;
        this.timing[p.team].lastKillArea = killArea;
        recordTeamChaos(this.timing[p.team], killArea, this.time);
        recordTeamChaos(this.timing[other(p.team)], killArea, this.time);
        if (p.attacking && (killArea === "A" || killArea === "B") && this.bomb.status === "carried" && this.remaining > 20) openRotationExploitWindow(this.timing[p.team], this.map, killArea, "pick", this.time, `Opening pick at ${killArea} — hit before rotators arrive!`);
        const killHint = Object.hasOwn(LIVE_WEAPONS, weaponId) ? weaponHintForWeapon(weaponId, LIVE_WEAPONS[weaponId as LiveWeapon].category) : undefined;
        if (killHint) observeEnemyWeapon(this.enemyEconomy[victim.team], `enemy:${p.id}`, killHint, victim.attacking, this.round, 3500);
      }
      let calledPos;
      let calledCover = "";
      let calledArea = "";
      let calledDelay = .16;
      if (!friendly && p !== victim) {
        const sightContact = victim.intel.contacts.filter((c) => c.enemyId === p.id && c.source === "sight" && this.time - c.observed < 3).sort((a, b) => b.observed - a.observed)[0];
        const directSight = this.visible(victim, p);
        const recentTarget = victim.target === p.id && this.time - victim.seenAt < 2.2;
        const lawfulPos = directSight ? {
          x: p.x,
          z: p.z,
          level: p.level
        } : sightContact ? {
          x: sightContact.x,
          z: sightContact.z,
          level: sightContact.level
        } : recentTarget && victim.aimPoint ? {
          x: victim.aimPoint.x,
          z: victim.aimPoint.z,
          level: victim.level
        } : undefined;
        const reactions = [
          "ARGH!",
          "Dammit!",
          "No way!",
          "Watch out!"
        ];
        const reaction = reactions[(this.round + victim.slot + Math.floor(this.time * 10)) % reactions.length];
        if (lawfulPos) {
          calledPos = lawfulPos;
          calledArea = this.map.callout(lawfulPos);
          calledCover = describeNearbyDeathCover(this.map.definition.solids, lawfulPos, this.map.terrain.groundHeight(lawfulPos));
          const dealtToKiller = Math.round(p.damageLedger?.get(victim.id)?.damage ?? 0);
          const litSuffix = dealtToKiller >= 20 && p.hp > 0 ? ` (lit ${dealtToKiller})` : '';
          const callMsg = calledCover ? `${reaction} 1 ${calledCover}, ${calledArea}${litSuffix} — trade him!` : `${reaction} 1 at ${calledArea}${litSuffix} — trade him!`;
          this.radio(victim, callMsg, true);
          const deathReport = this.teamReports[this.teamReports.length - 1];
          if (deathReport?.actorId === victim.id && deathReport.at === this.time) {
            deathReport.category = "contact";
            deathReport.confidence = "confirmed";
          }
          const commSkill = this.skill(victim, "communication", victim.skills.teamwork);
          const teamComm = this.identity.teams[victim.team].chemistry.communication;
          calledDelay = Math.max(.08, .1 + (1 - commSkill) * .22 + (1 - teamComm) * .12);
          this.reports.push({
            team: victim.team,
            source: victim.id,
            at: this.time + calledDelay,
            contact: {
              key: `enemy:${p.id}`,
              enemyId: p.id,
              observerId: victim.id,
              source: "sight",
              x: lawfulPos.x,
              z: lawfulPos.z,
              level: lawfulPos.level,
              observed: this.time,
              confidence: directSight ? .96 : .86,
              uncertainty: directSight ? .45 : 1.05
            }
          });
          recordInfluenceDanger(this.influenceGrid(victim.team), lawfulPos, .95, this.time, 2);
          const lethalContact = {
            key: `enemy:${p.id}`,
            enemyId: p.id,
            observerId: victim.id,
            source: "sight" as const,
            x: lawfulPos.x,
            z: lawfulPos.z,
            level: lawfulPos.level,
            observed: this.time,
            confidence: directSight ? .96 : .86,
            uncertainty: directSight ? .45 : 1.05
          };
          recordFpsOpponentPattern(victim.patterns, lethalContact, this.round, this.liveElapsed, this.map.intelArea, false, true);
          for (const ally of this.actors) if (ally.team === victim.team && ally.hp > 0 && ally !== victim) {
            recordFpsOpponentPattern(ally.patterns, lethalContact, this.round, this.liveElapsed, this.map.intelArea, false, true);
            if (distance(ally, victim) < 24) ally.nextThink = Math.min(ally.nextThink, this.time + calledDelay + .02);
          }
        } else if (weaponId !== "bomb") {
          const blindArea = this.map.callout(victim);
          this.radio(victim, `${reaction} Dropped unseen around ${blindArea} — check flank!`, true);
          const blindReport = this.teamReports[this.teamReports.length - 1];
          if (blindReport?.actorId === victim.id && blindReport.at === this.time) {
            blindReport.category = "contact";
            blindReport.confidence = "reported";
          }
        }
      }
      const tradeRefPoint = calledPos ?? p;
      const scoredTradeCandidates = friendly ? [] : this.actors.filter((a) => a.team === victim.team && a.hp > 0 && a !== victim && (!this.duelCommitted(a) || a.target === p.id)).map((a) => {
        if (this.diagnostics.staticRoles) return {
          a,
          ok: distance(a, victim) < 20,
          score: (this.duty(a) === "trade" ? 100 : 0) - distance(a, victim)
        };
        const ev = this.scoreTradeCandidate(a, victim, tradeRefPoint, true);
        return {
          a,
          ok: ev.shouldRespond || a.target === p.id,
          score: ev.score - ev.holdScore
        };
      }).filter((c) => c.ok).sort((a, b) => b.score - a.score || a.a.slot - b.a.slot);
      const tradeAlly = scoredTradeCandidates.map((c) => c.a)[0];
      if (tradeAlly && (!this.duelCommitted(tradeAlly) || tradeAlly.target === p.id)) {
        if (tradeAlly.utilityPreparation && !this.diagnostics.staticRoles) this.cancelUtilityPreparation(tradeAlly);
        if (!this.diagnostics.staticRoles && tradeAlly.equipped !== tradeAlly.weapon && tradeAlly.reload === 0) this.equip(tradeAlly, tradeAlly.weapon);
        if (!this.diagnostics.staticRoles && tradeAlly.peek?.back) tradeAlly.peek = undefined;
        if (!this.diagnostics.staticRoles && tradeAlly.hp >= 22 && tradeAlly.ammo > 0 && tradeAlly.reload === 0) tradeAlly.retreatUntil = 0;
        const visual = this.visible(tradeAlly, p);
        const sample = liveIntelBeliefs(tradeAlly.intel, this.time).find((contact) => contact.enemyId === p.id && contact.age < 1.5 && contact.certainty > .5);
        if (visual) {
          const tradeDelay = .06 + (1 - this.skill(tradeAlly, "reactions", tradeAlly.skills.mechanics)) * .18 + (1 - this.skill(tradeAlly, "trading", tradeAlly.skills.teamwork)) * .1;
          tradeAlly.target = p.id;
          tradeAlly.acquired = this.time - tradeAlly.reaction + tradeDelay;
          tradeAlly.aimPoint = {
            x: p.x,
            z: p.z
          };
          tradeAlly.contact = {
            x: p.x,
            z: p.z
          };
          tradeAlly.contactAt = this.time;
          tradeAlly.seenAt = this.time;
          tradeAlly.targetCommitUntil = this.time + .65;
          tradeAlly.tradeContext = {
            point: {
              x: p.x,
              z: p.z,
              level: p.level
            },
            until: this.time + 2.5,
            victim: victim.id
          };
          tradeAlly.action = "Trading";
          this.radio(tradeAlly, `Contact on ${victim.name} — taking the visible fight.`, true);
        } else if (sample) {
          tradeAlly.contact = {
            x: sample.x,
            z: sample.z,
            level: sample.level
          };
          tradeAlly.contactAt = sample.observed;
          this.radio(tradeAlly, `Last contact for ${victim.name} — checking the angle.`, true);
        } else if (calledPos) {
          tradeAlly.watchPoint = {
            x: calledPos.x,
            z: calledPos.z
          };
          tradeAlly.action = "Trading";
          this.radio(tradeAlly, `Copy ${victim.name} (${calledCover || calledArea}) — checking the trade.`, true);
        } else {
          tradeAlly.watchPoint = {
            x: victim.x,
            z: victim.z
          };
          this.radio(tradeAlly, `Lost ${victim.name} — holding your angle, reset with me!`, true);
        }
        const localSightOrClose = (distance(tradeAlly, victim) < 22 && this.map.sightline(tradeAlly, victim)) || distance(tradeAlly, victim) < 10;
        const effTradeDelay = localSightOrClose ? Math.min(calledDelay, .10 + (1 - this.skill(tradeAlly, "trading", tradeAlly.skills.teamwork)) * .12) : calledDelay;
        tradeAlly.nextThink = Math.min(tradeAlly.nextThink, this.time + (calledPos ? effTradeDelay : .06));
        const audioNear = !visual && !sample && !calledPos && distance(tradeAlly, victim) < 18
          ? liveIntelBeliefs(tradeAlly.intel, this.time).find((b) => b.age < 1.2 && (b.source === "gunfire" || b.source === "sight") && distance(b, victim) < 20)
          : undefined;
        const swingPoint = !visual ? sample ? {
          x: sample.x,
          z: sample.z,
          level: sample.level
        } : calledPos ?? (audioNear ? { x: audioNear.x, z: audioNear.z, level: audioNear.level } : distance(tradeAlly, victim) < 15 ? { x: victim.x, z: victim.z, level: victim.level } : undefined) : undefined;
        if (swingPoint && !this.diagnostics.staticRoles && tradeAlly.hp >= 20 && tradeAlly.ammo > 0 && !tradeAlly.bomb && tradeAlly.channel === 0) {
          const at = this.time + (sample ? .06 : effTradeDelay);
          tradeAlly.tradeSwing = {
            point: { ...swingPoint },
            at,
            until: at + 3.0,
            victim: victim.id,
            via: {
              x: victim.x,
              z: victim.z,
              level: victim.level
            }
          };
          tradeAlly.tradeContext = {
            point: { ...swingPoint },
            until: at + 3.2,
            victim: victim.id
          };
          this.headCue(tradeAlly,'trade');
          this.radio(tradeAlly,`Trading ${victim.name} — moving on the last contact.`,true);
          tradeAlly.nextPeek = Math.min(tradeAlly.nextPeek, at);
          tradeAlly.nextThink = Math.min(tradeAlly.nextThink, at + LIVE_FPS_STEP);
        }
        const second = !this.diagnostics.staticRoles ? scoredTradeCandidates.find((c) => c.a !== tradeAlly && c.score > .04 && !this.duelCommitted(c.a) && c.a.ammo > 0 && !c.a.bomb && c.a.hp >= 20 && c.a.channel === 0 && !c.a.utilityPreparation)?.a : undefined;
        const secondPoint = calledPos ?? (sample ? {
          x: sample.x,
          z: sample.z,
          level: sample.level
        } : undefined);
        if (second && secondPoint) {
          const at = this.time + Math.min(calledDelay, effTradeDelay) + .08;
          if (second.equipped !== second.weapon && second.reload === 0) this.equip(second, second.weapon);
          if (second.peek?.back) second.peek = undefined;
          if (second.hp >= 22 && second.reload === 0) second.retreatUntil = 0;
          if (this.visible(second, p)) {
            const tradeDelay2 = .08 + (1 - this.skill(second, "reactions", second.skills.mechanics)) * .18 + (1 - this.skill(second, "trading", second.skills.teamwork)) * .10;
            second.target = p.id;
            second.acquired = this.time - second.reaction + tradeDelay2;
            second.aimPoint = { x: p.x, z: p.z };
            second.contact = { x: p.x, z: p.z };
            second.contactAt = this.time;
            second.seenAt = this.time;
            second.targetCommitUntil = this.time + .60;
            second.action = "Trading";
          } else if (!this.map.sightline(second, secondPoint)) {
            second.tradeSwing = {
              point: { ...secondPoint },
              at,
              until: at + 2.4,
              victim: victim.id,
              via: {
                x: victim.x,
                z: victim.z,
                level: victim.level
              }
            };
            second.nextPeek = Math.min(second.nextPeek, at);
          } else {
            second.watchPoint = { ...secondPoint };
            second.aimFocus = {
              point: { ...secondPoint },
              source: "contact",
              until: at + 2.2,
              from: {
                x: second.x,
                z: second.z
              }
            };
          }
          second.tradeContext = {
            point: { ...secondPoint },
            until: at + 2.6,
            victim: victim.id
          };
          second.nextThink = Math.min(second.nextThink, at + LIVE_FPS_STEP);
        }
      }
      for (const actor of this.actors) {
        actor.motionSamples.delete(victim.id);
        actor.intel.contacts = actor.intel.contacts.filter((c) => c.enemyId !== victim.id);
        actor.noticedEnemies = actor.noticedEnemies.filter((c) => c.id !== victim.id);
        if (actor.hp > 0 && actor.team === p.team) {
          if (actor.target === victim.id) actor.target = undefined;
          if (actor.tradeContext && distance(actor.tradeContext.point, victim) < 4.5) actor.tradeContext = undefined;
        }
        this.refreshIntel(actor);
      }
      // Clean post-kill transition for the killer: release stale target/trade/peek/crouch locks and wake with personal reaction timing.
      if (!friendly && p.hp > 0) {
        p.lastKillAt = this.time;
        p.lastKillPoint = { x: p.x, z: p.z, level: p.level };
        if (p.target === victim.id) p.target = undefined;
        if (p.contact && distance(p.contact, victim) < 3.5) {
          p.contact = undefined;
          p.contactAt = -100;
        }
        if (p.aimFocus && distance(p.aimFocus.point, victim) < 2.8) p.aimFocus = undefined;
        p.peek = undefined;
        p.shotCommitUntil = this.time;
        if (p.crouchUntil > this.time + .14) p.crouchUntil = this.time + .14;
        if (p.retreatUntil > this.time + .25) p.retreatUntil = this.time + .25;
        p.nextSense = this.time;
        const postKillReact = .08 + (1 - this.skill(p, "composure", p.skills.gameSense)) * .14 + this.random() * .06;
        p.nextThink = Math.min(p.nextThink, this.time + postKillReact);
      }
      if (!friendly && victim.attacking && distance(victim, this.map.definition.sites[this.site]) < 22) this.roundSiteKills[victim.team]++;
      if (this.phase === "live") {
        this.dutyLoss[victim.team] = {
          name: victim.name,
          duty: this.duty(victim),
          at: this.time
        };
        this.dutyRefreshAt[victim.team] = this.time;
      }
      for (const team of (["blue", "red"] as const)) {
        const squad = this.actors.filter((actor) => actor.team === team && actor.hp > 0), remaining = this.knownEnemyCount(team);
        for (const actor of squad) {
          actor.enemyRemaining = remaining;
          if (remaining === 0) {
            actor.intel.contacts = [];
            actor.contact = undefined;
            actor.anticipation = undefined;
            actor.peek = undefined;
            actor.clearUntil = 0;
            actor.retreatUntil = 0;
            actor.fakeDefuseHoldUntil = undefined;
            if (actor.channel === 0) actor.crouch = false;
            actor.nextThink = Math.min(actor.nextThink, this.time + actor.slot * LIVE_FPS_STEP);
          }
        }
        const caller = [...squad].sort((a, b) => Number(b.role === "caller") - Number(a.role === "caller") || a.slot - b.slot)[0];
        if (caller && remaining <= 2) this.radio(caller, `${squad.length} against ${remaining}. ${remaining === 1 ? "Last opponent; keep trade spacing." : remaining === 2 ? "Two opponents left; clear together." : "Opponents eliminated."}`, true);
      }
      const hsBadge = isHeadshot ? " ⌖" : "";
      const weaponName = weaponId === "knife" ? LIVE_KNIFE.name : weaponId === "flash" ? "Flashbang" : weaponId === "smoke" ? "Smoke" : weaponId === "incendiary" ? "Incendiary" : weaponId === "he" ? "HE grenade" : weaponId === "bomb" ? "C4" : LIVE_WEAPONS[weaponId].name;
      this.emit("kill", friendly ? `${p === victim ? "SELF DAMAGE" : "TEAMKILL"} · ${p.name} [${weaponName}]${hsBadge} ${victim.name}` : `${p.name} [${weaponName}]${hsBadge} ${victim.name}`, p.team, p.id, victim.id, isHeadshot, weaponId);
      const frag = this.events[this.events.length - 1];
      if (flags) {
        frag.wallbang = flags.wallbang;
        frag.noScope = flags.noScope;
      }
      this.cancelReload(victim);
      if (victim.holsteredPrimary) {
        victim.weapon = victim.holsteredPrimary.weapon;
        victim.ammo = victim.holsteredPrimary.ammo;
        victim.reserve = victim.holsteredPrimary.reserve;
        victim.holsteredPrimary = undefined;
      }
      if (victim.weapon !== "pistol" && victim.weapon !== "usp_s" && victim.weapon !== "glock") this.droppedWeapons.push({
        id: ++this.sequence,
        weapon: victim.weapon,
        ammo: victim.ammo,
        reserve: victim.reserve,
        x: victim.x,
        z: victim.z,
        level: victim.level
      });
      if (victim.bomb) {
        const aliveTeammates = this.actors.filter((a) => a.team === victim.team && a.hp > 0 && a.id !== victim.id);
        if (aliveTeammates.length > 0 && Math.min(...aliveTeammates.map((a) => distance(a, victim))) > 14) recordProSideGoalOutcome(this.proTracker, victim.id, "isolated_carrier_death");
        victim.bomb = false;
        this.bomb = {
          ...this.bomb,
          status: "dropped",
          x: victim.x,
          z: victim.z,
          level: victim.level
        };
        // The carrier's team sees the drop on its radar; opponents learn of it only by seeing the body.
        for (const a of this.actors) if (a.team === victim.team || (a.hp > 0 && this.visible(a, victim))) a.nextThink = this.time;
      }
      if (victim.kit) {
        victim.kit = false;
        this.droppedKits.push({
          id: ++this.sequence,
          x: victim.x,
          z: victim.z,
          level: victim.level
        });
      }
    }
  }
  private finishRound(team:FpsTeamId,reason:string) {
    const learnedRound = this.learner?.completeRound(this.actors, team, this.time, `${this.learningEpisode}:${this.round}`);
    if (learnedRound) try {
      this.learner?.options.onRound?.(learnedRound);
    } catch {}
    if (this.teamUtilityLearners) {
      this.teamUtilityLearners.blue.completeRound();
      this.teamUtilityLearners.red.completeRound();
    } else this.utilityLearner.completeRound();
    const mechanicsRound = this.mechanicsLearner?.completeRound(team, `${this.learningEpisode || "local"}:combat:${this.round}`);
    if (mechanicsRound) try {
      this.mechanicsLearner?.options.onRound?.(mechanicsRound);
    } catch {}
    const movementRound = this.movementLearnerGlobal?.completeRound(team, `${this.learningEpisode || "local"}:movement:${this.round}`);
    if (movementRound) try {
      this.movementLearnerGlobal?.options.onRound?.(movementRound);
    } catch {}
    for (const side of (["blue", "red"] as const)) {
      const route = this.teamLearners[side], combat = this.teamMechanics[side], movement = this.teamMovement[side];
      const navigation = route?.completeRound(this.actors.filter((p) => p.team === side), team, this.time, `${this.learningEpisode}:${this.round}:${side}:route`);
      if (navigation) route?.options.onRound?.(navigation);
      const mechanics = combat?.completeRound(team, `${this.learningEpisode}:${this.round}:${side}:combat`);
      if (mechanics) combat?.options.onRound?.(mechanics);
      const movementRound = movement?.completeRound(team, `${this.learningEpisode}:${this.round}:${side}:movement`);
      if (movementRound) try {
        movement?.options.onRound?.(movementRound);
      } catch {}
    }
    const plantedBomb = [
      "planted",
      "exploded",
      "defused"
    ].includes(this.bomb.status);
    const defTeam = other(this.attackTeam);
    const pbState = this.playbookExecution ?? createPlaybookExecutionState(this.round, this.attackPlay, this.defensePlay, this.site, this.fakeSite);
    const atkAliveEnd = this.actors.filter((a) => a.attacking && a.hp > 0).length;
    const defAliveEnd = this.actors.filter((a) => !a.attacking && a.hp > 0).length;
    const playbookEvaluations = {
      [this.attackTeam]: evaluatePlaybookExecution(pbState, "attack", team === this.attackTeam, {
        planted: plantedBomb,
        bombSite: this.bomb.site ?? this.site,
        roundSeconds: this.liveElapsed,
        aliveAtEnd: atkAliveEnd
      }),
      [defTeam]: evaluatePlaybookExecution(pbState, "defense", team === defTeam, {
        planted: plantedBomb,
        bombSite: this.bomb.site ?? this.site,
        roundSeconds: this.liveElapsed,
        aliveAtEnd: defAliveEnd,
        defused: this.bomb.status === "defused"
      })
    };
    const typedPlaybookEvaluations = playbookEvaluations as Record<FpsTeamId, LivePlaybookExecutionEvaluation>;
    this.lastPlaybookEvaluations = typedPlaybookEvaluations;
    for (const sTeam of (["blue", "red"] as const)) {
      const ev = playbookEvaluations[sTeam];
      const prevBonus = this.playExecutionBonuses[sTeam][ev.playId] ?? 0;
      this.playExecutionBonuses[sTeam][ev.playId] = Math.max(-.25, Math.min(.45, prevBonus * .65 + ev.bonus));
      observeLiveOpportunity(this.opportunityMemory[sTeam], {
        action: `playbook:${ev.family}`,
        context: sTeam === this.attackTeam ? "t:round" : "ct:round",
        progress: ev.fidelity,
        information: ev.fidelity * .7,
        support: ev.fidelity * .8,
        casualties: 0,
        elapsedSeconds: Math.max(10, this.liveElapsed),
        expectedSeconds: 45
      });
    }
    if (plantedBomb && this.proTracker) for (const a of this.actors) {
      if (a.hp <= 0) continue;
      if (a.attacking && team === this.attackTeam && this.bomb.status === "exploded") recordProSideGoalOutcome(this.proTracker, a.id, "postplant_conversion");
      else if (!a.attacking && team === defTeam && this.bomb.status === "defused") recordProSideGoalOutcome(this.proTracker, a.id, "coordinated_retake");
      else if (!a.attacking && team === this.attackTeam && (LIVE_WEAPONS[a.weapon].category === "rifle" || LIVE_WEAPONS[a.weapon].category === "sniper")) recordProSideGoalOutcome(this.proTracker, a.id, "disciplined_save");
    }
    const cs2ContextByPlayer: Record<string, LiveProRoundCs2Context> = {};
    const clutchWinner = this.roundClutchCandidate[team];
    for (const p of this.actors) {
      p.impact.roundsCompleted++;
      const survived = p.hp > 0;
      if (survived) p.impact.roundsSurvived++;
      const rKills = this.roundKills.get(p.id) ?? 0;
      const roundKast = survived || rKills > 0 || this.roundAssists.has(p.id) || this.roundTradedVictims.has(p.id);
      if (roundKast) p.impact.kastRounds++;
      if (rKills >= 2) p.impact.multiKillRounds++;
      const roundClutchWon = !!clutchWinner && clutchWinner.actorId === p.id && p.team === team;
      if (roundClutchWon) p.impact.clutchesWon++;
      if (survived && p.team !== team) p.impact.savedLostRounds++;
      const cs2 = computeCs2PlayerRating({
        rounds: p.impact.roundsCompleted,
        kills: p.kills,
        deaths: p.deaths,
        assists: p.assists ?? 0,
        damage: p.impact.damage,
        kastRounds: p.impact.kastRounds,
        openingKills: p.impact.openingKills,
        tradeKills: p.impact.tradeKills,
        tradedDeaths: p.impact.tradedDeaths,
        multiKillRounds: p.impact.multiKillRounds,
        clutchesWon: p.impact.clutchesWon,
        flashAssists: p.impact.flashAssists,
        utilityDamage: p.impact.utilityDamage,
        plants: p.impact.plants,
        defuses: p.impact.defuses,
        savedLostRounds: p.impact.savedLostRounds
      });
      cs2ContextByPlayer[p.id] = {
        cs2,
        roundKast,
        roundKills: rKills,
        roundClutchWon,
        clutchOpponents: roundClutchWon ? clutchWinner.opponents : undefined,
        setPieceWin: p.team === team && plantedBomb && (p.attacking || this.bomb.status === 'defused'),
        flashAssist: this.roundFlashAssists.has(p.id),
      };
    }
    const proReviews = this.proTracker ? evaluateProRound(this.proTracker, team, {
      blue: playbookEvaluations.blue.fidelity,
      red: playbookEvaluations.red.fidelity
    }, cs2ContextByPlayer) : [];
    this.latestProReviews = proReviews;
    if (proReviews.length) {
      this.matchProHistory.push(...proReviews);
      if (this.matchProHistory.length > 300) this.matchProHistory.splice(0, this.matchProHistory.length - 300);
      for (const rev of proReviews) {
        const actor = this.actors.find((a) => a.id === rev.playerId);
        // Relief comes from the quality of the player's decisions, never the round outcome (P16 step 2, P7 step 5;
        // owner, 2026-12-11). The public score reaches the mind through confidence and scorePressure.
        const processDelta = Math.max(-.3, Math.min(.4, ((rev.decisionQuality ?? 62) - 62) / 100));
        if (actor?.profile && processDelta > 0) actor.mentalState.setback = Math.max(0, actor.mentalState.setback - processDelta * .12);
      }
    }
    this.onRoundComplete?.({
      round: this.round,
      winner: team,
      attackTeam: this.attackTeam,
      reason,
      planted: plantedBomb,
      time: this.time,
      tactic: this.tacticArchetype,
      defenseSetup: this.defenseSetup,
      site: this.site,
      ...this.firstBloodArea ? { firstBloodSite: this.firstBloodArea } : {},
      attackPlayId: this.attackPlay.id,
      defensePlayId: this.defensePlay.id,
      orders: { ...this.roundOrderObservation },
      playbookExecution: structuredClone(typedPlaybookEvaluations),
      ...proReviews.length ? { proReviews } : {}
    });
    this.grenades = [];
    this.roundHistory.push({
      round: this.round,
      attackTeam: this.attackTeam,
      attackSite: this.site,
      tactic: this.tacticArchetype,
      defenseSetup: this.defenseSetup,
      ...this.firstBloodArea ? { firstBloodSite: this.firstBloodArea } : {},
      bombPlanted: this.bomb.status === "planted" || this.bomb.status === "exploded" || this.bomb.status === "defused",
      winner: team
    });
    // Process quality per team for local playbook learning (P16 step 4): execution fidelity × mean decision quality.
    const teamProcessQuality = (t: FpsTeamId): number | undefined => {
      const q = proReviews.filter((r) => r.team === t && r.decisionQuality !== undefined).map((r) => r.decisionQuality! / 100);
      const fidelity = playbookEvaluations[t].fidelity;
      return q.length && Number.isFinite(fidelity) ? clamp(fidelity * q.reduce((a, b) => a + b, 0) / q.length, 0, 1) : undefined;
    };
    for (const observerTeam of (["blue", "red"] as const)) {
      const opp = other(observerTeam), oppSurvivors = this.actors.some((a) => a.team === opp && a.hp > 0);
      const observers = this.actors.filter((a) => a.team === observerTeam);
      const earlyContact = observers.some((a) => a.patterns.some((pt) => (pt.earlyRounds ?? []).includes(this.round)));
      const liveStart = this.time - this.liveElapsed;
      const sawEarlySmoke = observers.some((a) => a.knownSmokes.some((sm) => sm.startedAt - liveStart <= 25));
      const flags = {
        earlyRush: opp === this.attackTeam && earlyContact && this.liveElapsed < 38,
        slowDefault: opp === this.attackTeam && !earlyContact && this.liveElapsed >= 42,
        heavyEarlyUtility: opp === this.attackTeam && this.openingSmokeTeams.has(opp) && sawEarlySmoke,
        savedOnLoss: opp !== team && oppSurvivors,
        passiveAnchors: opp !== this.attackTeam && !earlyContact && this.liveElapsed >= 35
      };
      recordFpsObservedOpponentRound(this.opponentHabits[observerTeam], this.round, flags);
      const entry = this.playbooks[observerTeam];
      if (entry) {
        const side: "attack" | "defense" = observerTeam === this.attackTeam ? "attack" : "defense";
        const update: FpsPlaybookRound = {
          id: `${this.learningEpisode || "local"}:${this.round}:${observerTeam}:play`,
          side,
          playId: side === "attack" ? this.attackPlay.id : this.defensePlay.id,
          won: team === observerTeam,
          executionQuality: playbookEvaluations[observerTeam].fidelity,
          ...teamProcessQuality(observerTeam) !== undefined ? { processQuality: teamProcessQuality(observerTeam) } : {},
          ...entry.options.opponent ? { opponent: entry.options.opponent } : {}
        };
        const called = (side === "attack" ? entry.book.attack : entry.book.defense)[update.playId];
        if (update.playId.startsWith("v:") && called) update.variant = {
          spec: structuredClone(called.spec),
          ...called.parent ? { parent: called.parent } : {},
          generation: called.generation
        };
        const planted = [
          "planted",
          "exploded",
          "defused"
        ].includes(this.bomb.status);
        const seen = {
          opponentAttacked: opp === this.attackTeam,
          ...planted && opp === this.attackTeam && this.bomb.site ? { plantSite: this.bomb.site } : {},
          ...this.firstBloodArea ? { firstBlood: this.firstBloodArea } : {},
          earlyRush: flags.earlyRush,
          slowDefault: flags.slowDefault,
          heavyUtility: flags.heavyEarlyUtility,
          saved: flags.savedOnLoss,
          passiveAnchors: flags.passiveAnchors
        };
        let change = {};
        if (entry.options.mode === "learn" && (side === "attack" ? entry.book.attack : entry.book.defense)[update.playId]) {
          change = applyFpsPlaybookRound(entry.book, update);
          if (entry.options.opponent) recordFpsOpponentRound(entry.opponents, entry.options.opponent, seen);
        }
        try {
          entry.options.onRound?.({
            round: update,
            ...entry.options.opponent ? { observed: {
              opponent: entry.options.opponent,
              seen
            } } : {},
            change
          });
        } catch {}
      }
    }
    for (const p of this.actors) {
      p.path = [];
      p.goal = undefined;
      p.perchGoal = undefined;
      p.target = undefined;
      p.channel = 0;
      p.crouch = false;
      p.postRoamAt = this.time;
    }
    this.score[team]++;
    this.roundWinner = team;
    this.roundReason = reason;
    this.emit("round", `${team === "blue" ? "Blue Five" : "Red Five"} win · ${reason}`, team);
    this.losses[team] = 0;
    this.losses[other(team)]++;
    const winReward = reason === "Device defused" || reason === "Device detonated" ? 3500 : 3250;
    for (const p of this.actors) {
      const reward = p.team === team ? winReward : reason === "Time expired" && p.attacking && p.hp > 0 ? 0 : Math.min(3400, 1400 + 500 * Math.max(1, this.losses[p.team]));
      p.cash = Math.min(1e4, p.cash + reward + (p.team !== team && p.attacking && ["planted", "defused"].includes(this.bomb.status) ? 450 : 0));
    }
    const nextRound = this.round + 1;
    const nextAtkTeam = nextRound <= 30 ? nextRound <= 15 ? "red" : "blue" : Math.floor((nextRound - 31) / 3) % 2 === 0 ? "red" : "blue";
    for (const observerTeam of (["blue", "red"] as const)) {
      const opp = other(observerTeam);
      const oppAlive = this.actors.filter((a) => a.team === opp && a.hp > 0);
      const ownAll = this.actors.filter((a) => a.team === observerTeam);
      const ownAvgCash = ownAll.length ? ownAll.reduce((s, a) => s + a.cash, 0) / ownAll.length : 3500;
      const tracker = this.enemyEconomy[observerTeam];
      const survivingHints = oppAlive.map((a) => tracker.roundObservedWeapons[`enemy:${a.id}`]).filter((h) => !!h);
      updateEnemyEconomyAfterRound(tracker, {
        opponentWon: team === opp,
        opponentAttacked: opp === this.attackTeam,
        opponentDefendingNext: opp !== nextAtkTeam,
        bombPlanted: [
          "planted",
          "exploded",
          "defused"
        ].includes(this.bomb.status),
        reason,
        survivingEnemyCount: oppAlive.length,
        survivingObservedHints: survivingHints,
        nextRound,
        ownAvgCash
      });
    }
    for (const sTeam of (["blue", "red"] as const)) {
      const teamActors = this.actors.filter((a) => a.team === sTeam).map((a) => this.toCommsActor(a));
      const postMsgs = buildPostRoundComms({
        state: this.commsState,
        team: sTeam,
        won: team === sTeam,
        allies: teamActors,
        execution: playbookEvaluations[sTeam],
        reviews: proReviews
      });
      if (postMsgs.length) this.emitComms(postMsgs, true);
    }
    const target = this.round <= 30 ? 16 : 19 + 3 * Math.floor((this.round - 31) / 6);
    if (this.score[team] >= target) {
      this.phase = "finished";
      this.winner = team;
      this.remaining = 0;
      for (const p of this.actors) if (p.behavior) p.behavior.matches++;
    } else {
      this.phase = "post";
      this.remaining = 7;
    }
  }
  private human?: { id: string; command: LiveHumanCommand; jumpSeq: number; reloadSeq: number; slotSeq: number; fireHeld: boolean; altHeld: boolean; useHeld: boolean; viewSeq: number; viewYaw: number; viewPitch: number; round: number; punch: number; punchYaw: number; rescope: boolean };
  /** Hand a player to a person. Another player already being played goes back to its bot first. */
  takeHumanControl(actorId:string):boolean  {
    this.completeStep();
    const p = this.actors.find((a) => a.id === actorId);
    if (!p || this.phase === "finished") return false;
    if (this.human?.id === actorId) return true;
    if (this.human) this.releaseHumanControl();
    if (p.utilityPreparation) this.cancelUtilityPreparation(p);
    if (p.smokeLineupId) this.clearSmokeLineup(p);
    releaseActorBlackboard(this.teamBlackboard(p.team), p.id, ["throw_utility", "smoke_lineup"]);
    p.handoff = undefined;
    p.peek = undefined;
    p.path = [];
    p.goal = undefined;
    p.aimFocus = undefined;
    p.manualAim = undefined;
    p.flankTiming = undefined;
    p.tacticalChoice = undefined;
    p.retreatUntil = 0;
    p.bombEscape = undefined;
    p.fakePlantHoldUntil = undefined;
    p.fakeDefuseHoldUntil = undefined;
    p.swingAt = undefined;
    if (p.channel > 0) this.cancelObjectiveChannel(p);
    p.humanControlled = true;
    const viewSeq = 1;
    this.human = {
      id: p.id,
      command: idleLiveHumanCommand(p.yaw, p.pitch ?? 0, viewSeq),
      jumpSeq: 0,
      reloadSeq: 0,
      slotSeq: 0,
      fireHeld: false,
      altHeld: false,
      useHeld: false,
      viewSeq,
      viewYaw: p.yaw,
      viewPitch: p.pitch ?? 0,
      round: this.round,
      punch: 0,
      punchYaw: 0,
      rescope: false
    };
    p.intent = "Played by a person";
    p.action = "Player controlled";
    return true;
  }
  /** The bot takes the player back where the person left it, with a fresh plan. */
  releaseHumanControl():void  {
    this.completeStep();
    const control = this.human!;
    if (!control) return;
    this.human = undefined;
    const p = this.actors.find((a) => a.id === control.id);
    if (!p) return;
    p.humanControlled = false;
    p.path = [];
    p.goal = undefined;
    p.target = undefined;
    p.peek = undefined;
    p.aimFocus = undefined;
    p.manualAim = undefined;
    p.tacticalChoice = undefined;
    p.probeGoal = undefined;
    p.retreatUntil = 0;
    p.recoil = 0;
    p.recoilPitch = 0;
    p.channel = 0;
    if (p.equipped !== p.weapon && p.equipped !== "knife" && p.throwAt === undefined) this.equip(p, p.weapon);
    p.nextThink = this.time;
    p.nextSense = this.time;
    p.reaction = this.reactionDelay(p) * p.reactionVariation;
    p.intent = "The bot takes over";
    p.action = "Bot taking over";
  }
  /** The latest held keys and look from the browser; applied on the next fixed step. */
  setHumanCommand(command:LiveHumanCommand):void  {
    if (this.human) this.human.command = { ...command };
  }
  /** Who is being played, and the view the browser must adopt when `viewSeq` changes (control start, new round). */
  humanControl() {
    const h = this.human;
    return h ? {
      id: h.id,
      viewSeq: h.viewSeq,
      yaw: h.viewYaw,
      pitch: h.viewPitch
    } : undefined;
  }
  private humanActor():Actor|undefined  {
    return this.human ? this.actors.find((a) => a.id === this.human!.id) : undefined;
  }
  /**
  * The look the person chose, plus the weapon's current spray kick (bullets leave along the kicked view and
  * the camera shows it, so the person pulls down). A new round turns them to their spawn facing first.
  */
  private applyHumanLook(p:Actor) {
    const control = this.human!;
    if (control.round !== this.round) {
      control.round = this.round;
      control.viewSeq++;
      control.viewYaw = p.yaw;
      control.viewPitch = 0;
    }
    const c = control.command, synced = c.viewSeq === control.viewSeq;
    const yaw = synced ? c.yaw : control.viewYaw, pitch = synced ? c.pitch : control.viewPitch;
    const kick = p.equipped === p.weapon ? liveHumanSprayKick(p.weapon, p.sprayIndex ?? 0, p.crouch) : {
      yaw: 0,
      pitch: 0
    };
    const nextYaw = angle(yaw + kick.yaw), nextPitch = clamp(pitch + kick.pitch, -LIVE_HUMAN_PITCH_LIMIT, LIVE_HUMAN_PITCH_LIMIT);
    if (nextYaw !== p.yaw || nextPitch !== p.pitch) this.visTickCache.clear();
    p.yaw = nextYaw;
    p.pitch = nextPitch;
    p.recoil = kick.yaw + control.punchYaw;
    p.recoilPitch = kick.pitch + control.punch;
    const kickDecay = Math.exp(-14 * LIVE_FPS_STEP);
    control.punch *= kickDecay;
    control.punchYaw *= kickDecay;
  }
  /** One fixed step of a person playing: look, one-shot actions, the objective, movement and the trigger. */
  private stepControlled(p:Actor,dt:number,post=false) {
    const control = this.human!, c = control.command;
    this.applyHumanLook(p);
    p.aimFocus = undefined;
    p.peek = undefined;
    p.path = [];
    p.goal = undefined;
    p.manualAim = undefined;
    p.retreatUntil = 0;
    if (c.slotSeq !== control.slotSeq) {
      control.slotSeq = c.slotSeq;
      this.humanSelectSlot(p, c.slot);
    }
    if (c.reloadSeq !== control.reloadSeq) {
      control.reloadSeq = c.reloadSeq;
      this.humanReload(p);
    }
    if (c.jumpSeq !== control.jumpSeq) {
      control.jumpSeq = c.jumpSeq;
      this.tryStartJump(p, LIVE_JUMP_VELOCITY, c.crouch);
    }
    p.crouch = c.crouch;
    this.humanScope(p, c.alt && !control.altHeld);
    if ((p.equipped === "flash" || p.equipped === "smoke" || p.equipped === "incendiary" || p.equipped === "he") && p.throwAt !== undefined && this.time - p.throwAt > .45) this.equip(p, p.weapon);
    const useHeld = c.use, usePressed = c.use && !control.useHeld;
    if (!(!post && this.humanObjective(p, dt, useHeld))) {
      if (usePressed) this.humanPickup(p);
      const speed = liveHumanMoveSpeed(p.equipped, c.walk, c.crouch);
      const wish = liveHumanWish({
        forward: c.forward,
        strafe: c.strafe,
        yaw: p.yaw
      }, speed);
      const moving = Math.hypot(wish.x, wish.z) > .1;
      this.applyMotion(p, wish, dt, !moving ? c.crouch ? "crouch" : "hold" : c.crouch ? "crouch" : c.walk ? "walk" : "run");
      this.humanTrigger(p, c);
      p.action = p.reload > 0 ? "Reloading" : p.weaponReady > 0 ? "Drawing weapon" : moving ? p.crouch ? "Crouch-walking" : c.walk ? "Walking" : "Running" : p.crouch ? "Crouch-holding" : "Holding";
    }
    control.fireHeld = c.fire;
    control.altHeld = c.alt;
    control.useHeld = useHeld;
    p.intent = "Played by a person";
  }
  private humanSelectSlot(p:Actor,slot:LiveHumanSlot) {
    if (p.channel > 0 || p.utilityPreparation) return;
    const pistolOnly = LIVE_WEAPONS[p.weapon].category === "pistol" && !p.holsteredPrimary;
    if (slot === "primary") {
      if (p.holsteredPrimary) this.restorePrimary(p);
      else if (!pistolOnly) this.equip(p, p.weapon);
      return;
    }
    if (slot === "secondary") {
      if (!p.holsteredPrimary && !pistolOnly) this.drawSidearm(p);
      else this.equip(p, p.weapon);
      return;
    }
    if (slot === "knife") {
      this.equip(p, "knife");
      return;
    }
    if (slot === "bomb") {
      if (p.bomb) this.equip(p, "bomb");
      return;
    }
    const kinds: LiveGrenadeKind[] = ([
      "flash",
      "smoke",
      "incendiary",
      "he"
    ] as const).filter((kind) => p[kind] > 0);
    if (!kinds.length) return;
    const at = kinds.indexOf(p.equipped as LiveGrenadeKind);
    this.equip(p, kinds[(at + 1) % kinds.length]);
  }
  private humanReload(p:Actor) {
    const weapon = LIVE_WEAPONS[p.weapon];
    if (p.reload > 0 || p.reserve <= 0 || p.ammo >= weapon.magazine || p.weaponReady > 0) return;
    if (p.equipped !== p.weapon) {
      this.equip(p, p.weapon);
      return;
    }
    if (p.scopeState !== "hip") {
      p.scopeState = "hip";
      p.scopeLevel = 0;
      p.scopeUntil = 0;
    }
    p.reloadRounds = Math.min(weapon.magazine - p.ammo, p.reserve);
    p.reserve -= p.reloadRounds;
    p.reloadSilent = false;
    p.reloadDuration = weapon.reload;
    p.reload = p.reloadDuration;
    this.audioCues.push({
      kind: "reload",
      x: p.x,
      z: p.z
    });
    this.hear(p, 17, "reload");
  }
  /** Right mouse on a sniper: scope in, then (the A9) a second zoom, then out. The scope returns after the bolt. */
  private humanScope(p:Actor,pressed:boolean) {
    const control = this.human!;
    if ((p.scopeState === "raising" || p.scopeState === "lowering" || p.scopeState === "cycling") && this.time >= (p.scopeUntil ?? 0)) {
      const cycled = p.scopeState === "cycling";
      p.scopeState = p.scopeState === "raising" ? "scoped" : "hip";
      p.scopeLevel = p.scopeState === "scoped" ? Math.max(1, p.scopeLevel ?? 1) : 0;
      if (cycled && control.rescope && p.ammo > 0 && p.reload === 0) {
        p.scopeState = "raising";
        p.scopeLevel = 1;
        p.scopeUntil = this.time + .2;
      }
      control.rescope = false;
    }
    if (p.scopeState === "scoped") {
      if (p.scopedAt === undefined) p.scopedAt = this.time;
    } else p.scopedAt = undefined;
    if (!(LIVE_WEAPONS[p.weapon].category === "sniper" && p.equipped === p.weapon)) {
      if (p.scopeState !== "hip" && p.scopeState !== "cycling") {
        p.scopeState = "hip";
        p.scopeLevel = 0;
        p.scopeUntil = 0;
      }
      return;
    }
    if (!pressed || p.weaponReady > 0 || p.reload > 0 || p.scopeState === "cycling") return;
    if (p.scopeState === "hip") {
      p.scopeState = "raising";
      p.scopeLevel = 1;
      p.scopeUntil = this.time + .3;
    } else if (p.scopeState === "scoped" && p.scopeLevel === 1 && p.weapon === "sniper") p.scopeLevel = 2;
    else {
      p.scopeState = "lowering";
      p.scopeLevel = 0;
      p.scopeUntil = this.time + .18;
    }
  }
  private humanTrigger(p:Actor,c:LiveHumanCommand) {
    const control = this.human!, pressed = c.fire && !control.fireHeld, altPressed = c.alt && !control.altHeld;
    const item = p.equipped;
    if (item === "flash" || item === "smoke" || item === "incendiary" || item === "he") {
      if ((pressed || altPressed) && p.weaponReady === 0 && p.throwAt === undefined && p[item] > 0) this.humanThrow(p, item, altPressed && !pressed);
      return;
    }
    if (item === "knife") {
      if (c.fire && p.weaponReady === 0 && this.time >= p.nextShot && p.swingAt === undefined) {
        p.lastSwing = this.time;
        p.swingAt = this.time + LIVE_KNIFE.windup;
        p.nextShot = this.time + LIVE_KNIFE.interval;
      }
      return;
    }
    if (item !== p.weapon || !c.fire) return;
    if (!pressed && !liveWeaponAutomatic(p.weapon)) return;
    if (p.ammo <= 0) {
      if (pressed) this.humanReload(p);
      return;
    }
    this.fireHuman(p);
  }
  /** A person's shot: the bots' mechanical accuracy (movement, stance, settle, bloom, scope) with no aiming error. */
  private fireHuman(p:Actor) {
    if (p.weaponReady > 0 || p.reload > 0 || this.time < p.nextShot || p.ammo <= 0) return;
    const weapon = LIVE_WEAPONS[p.weapon], boltAction = liveBoltAction(p.weapon);
    if (boltAction && (p.scopeState === "raising" || p.scopeState === "lowering" || p.scopeState === "cycling")) return;
    const unscopedSniper = weapon.category === "sniper" && p.scopeState !== "scoped";
    this.human!.rescope = weapon.category === "sniper" && p.scopeState === "scoped";
    p.ammo--;
    p.nextShot = this.time + weapon.interval;
    p.lastShot = this.time;
    p.lastExposedAt = this.time;
    const fromY = (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? 0);
    this.audioCues.push({
      kind: "gunshot",
      weapon: p.weapon,
      x: p.x,
      y: fromY,
      z: p.z
    });
    const firstShot = p.engagementShots === 0;
    p.engagementShots++;
    p.impact.shots++;
    if (firstShot) p.impact.firstShots++;
    if (!this.eliminations.length && !p.openingAttempted) {
      p.openingAttempted = true;
      p.impact.openingAttempts++;
    }
    p.burst++;
    if (p.burst >= 3) {
      const area = this.map.intelArea(p);
      if (this.informationOrders[p.team].mode === "execute" || this.bomb.status === "planted") recordTeamChaos(this.timing[p.team], area, this.time);
      recordTeamChaos(this.timing[other(p.team)], area, this.time);
    }
    const sprayIndex = p.sprayIndex ?? 0;
    const { spread, cone } = this.shotSpread(p, p.burst, sprayIndex, 'human');
    const { yaw, pitch } = liveShotAngles(p.weapon, cone, spread, sprayIndex, p.yaw, p.pitch, this.executionRandom);
    const delta = liveSprayDelta(p.weapon, sprayIndex + 1, p.crouch);
    const vp = liveViewPunchScale(p.weapon);
    const crouchPunchScale = p.crouch ? .85 : 1;
    p.sprayIndex = boltAction ? 0 : sprayIndex + 1;
    this.human!.punch += boltAction ? .035 : p.weapon === "deagle" ? .028 : weapon.category === "shotgun" ? .024 : (.0045 + delta.pitch * vp) * crouchPunchScale;
    this.human!.punchYaw += delta.yaw * vp * crouchPunchScale;
    const shot = this.traceShot(p, yaw, pitch, fromY, p.weapon);
    if (weapon.category === "sniper") {
      p.scopeState = "cycling";
      p.scopeLevel = 0;
      p.scopeUntil = p.nextShot;
      p.scopeHoldUntil = p.nextShot + .12;
    }
    this.applyShotHit(p, shot, firstShot, unscopedSniper);
  }
  private humanThrow(p:Actor,kind:LiveGrenadeKind,short:boolean) {
    const style = p.jump ? "jump" : short ? "underhand" : "standard";
    const height = (p.jumpY ?? this.map.terrain.groundHeight(p)) + (p.crouch ? 1.05 : 1.55);
    const grenade = launchLiveGrenadeFromView(++this.sequence, kind, p.id, p.team, {
      x: p.x,
      z: p.z,
      level: p.level
    }, height, p.yaw, p.pitch, this.time + (kind === "flash" || kind === "he" ? .08 : .12), style, {
      x: p.vx,
      z: p.vz
    }, this.map);
    p[kind]--;
    p.throwAt = this.time;
    p.throwKind = kind;
    p.throwStyle = style;
    p.weaponReady = .65;
    p.equipUntil = this.time + .65;
    p.lastExposedAt = this.time;
    this.grenades.push(grenade);
    this.hear(p, 14, "utility");
    this.audioCues.push({
      kind: "grenadeThrow",
      grenade: kind,
      throwStyle: style,
      x: p.x,
      y: height,
      z: p.z
    });
    this.emit("utility", `${p.name} throws ${kind}`, p.team, p.id);
  }
  /** Hold use to plant on a site or defuse a device in reach; letting go cancels, as in CS. */
  private humanObjective(p:Actor,dt:number,use:boolean) {
    if (p.attacking && this.bomb.status === "dropped" && distance(p, this.bomb) < 1.2 && Math.abs(p.jumpY - this.map.terrain.groundHeight(this.bomb)) < .8 && this.map.sightline(p, this.bomb)) {
      p.bomb = true;
      this.bomb.status = "carried";
      this.emit("objective", `${p.name} recovered the device`, p.team, p.id);
    }
    if (p.bomb && this.bomb.status === "carried") {
      const site = livePlantSite(p, this.map);
      if (!use || !site || p.jump || this.remaining <= 0) {
        p.channel = 0;
        return false;
      }
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, "brake");
      if (p.speed > .12) {
        p.channel = 0;
        p.action = "Settling to plant";
        return true;
      }
      if (p.equipped !== "bomb") {
        this.equip(p, "bomb");
        p.action = "Equipping C4";
        return true;
      }
      if (p.weaponReady > 0) {
        p.action = "Preparing C4";
        return true;
      }
      const starting = p.channel === 0;
      p.action = "Planting";
      p.crouch = true;
      p.channel += dt;
      if (starting) {
        this.hear(p, 22, "utility");
        this.audioCues.push({
          kind: "bombPlant",
          phase: "start",
          x: p.x,
          z: p.z
        });
        this.emit("objective", `${p.name} started planting`, p.team, p.id);
      }
      if (p.channel >= LIVE_PLANT_RULES.seconds) this.completePlant(p, site);
      return true;
    }
    if (!p.attacking && this.bomb.status === "planted" && distance(p, this.bomb) < 1.5 && this.map.sightline(p, this.bomb)) {
      if (!use) {
        p.channel = 0;
        return false;
      }
      this.applyMotion(p, {
        x: 0,
        z: 0
      }, dt, "brake");
      if (p.speed > .12) {
        p.channel = 0;
        p.action = "Settling to defuse";
        return true;
      }
      // A person defuses only while looking at the device, as in CS2.
      if (!this.deviceInView(p)) {
        if (p.channel > 0) this.pullOffDefuse(p);
        return false;
      }
      const isStart = p.channel === 0;
      p.action = "Defusing";
      p.crouch = true;
      p.channel += dt;
      if (isStart) this.announceDefuseStart(p);
      else this.defuseProgressTick(p, dt);
      if (p.channel >= (p.kit ? 5 : 10)) this.completeDefuse(p);
      return true;
    }
    p.channel = 0;
    return false;
  }
  /** Use on a dropped weapon takes it and drops the one in the same slot (a pistol fills the sidearm slot). */
  private humanPickup(p:Actor) {
    const item = this.droppedWeapons.filter((w) => this.canInteractPickup(p, w, w.reservedFor) && this.time >= (w.airUntil ?? 0) && w.ammo + w.reserve > 0).sort((a, b) => distance(p, a) - distance(p, b))[0];
    if (!item) return;
    this.droppedWeapons.splice(this.droppedWeapons.indexOf(item), 1);
    const drop = (w: { weapon: LiveWeapon; ammo: number; reserve: number }) => this.droppedWeapons.push({
      weapon: w.weapon,
      ammo: w.ammo,
      reserve: w.reserve,
      id: ++this.sequence,
      x: p.x,
      z: p.z,
      level: p.level,
      at: this.time,
      droppedBy: p.id
    });
    if (p.holsteredPrimary) this.restorePrimary(p);
    this.cancelReload(p);
    const pistolIn = LIVE_WEAPONS[item.weapon].category === "pistol", holdingPistol = LIVE_WEAPONS[p.weapon].category === "pistol";
    if (pistolIn && !holdingPistol) {
      if (p.sidearmLoadout) drop(p.sidearmLoadout);
      p.sidearmLoadout = {
        weapon: item.weapon,
        ammo: item.ammo,
        reserve: item.reserve
      };
    } else {
      if (pistolIn || !holdingPistol) drop({
        weapon: p.weapon,
        ammo: p.ammo,
        reserve: p.reserve
      });
      else p.sidearmLoadout = {
        weapon: p.weapon,
        ammo: p.ammo,
        reserve: p.reserve
      };
      p.weapon = item.weapon;
      p.ammo = item.ammo;
      p.reserve = item.reserve;
      if (pistolIn) p.sidearmLoadout = {
        weapon: p.weapon,
        ammo: p.ammo,
        reserve: p.reserve
      };
      p.equipped = p.weapon;
      p.weaponReady = liveDrawTime(p.weapon);
      p.sprayIndex = 0;
      p.scopeState = "hip";
      p.scopeLevel = 0;
    }
    this.emit("economy", `${p.name} picked up ${LIVE_WEAPONS[item.weapon].name}`, p.team, p.id, undefined, undefined, item.weapon);
  }
  snapshot():LiveSnapshot  {
    this.completeStep();
    const enemyCounts = {
      blue: this.knownEnemyCount("blue"),
      red: this.knownEnemyCount("red")
    };
    const actionSkill = (p: Actor) => {
      const ability = fpsActionAbility(p.action), mechanical = [
        "reactions",
        "crosshairPlacement",
        "precision",
        "recoilControl",
        "movementControl",
        "peeking",
        "utilityExecution"
      ].includes(ability);
      const fallback = ability === "shotcalling" ? p.skills.teamwork : mechanical ? p.skills.mechanics : p.skills.gameSense;
      return {
        ability,
        value: Math.round((1 + this.skill(p, ability, fallback) * 9) * 10) / 10,
        estimated: !p.profile
      };
    };
    const teamPlan = (team: FpsTeamId): LiveTeamPlan => {
      const order = this.informationOrders[team];
      const living = this.actors.filter((a) => a.team === team && a.hp > 0);
      const caller = this.activeCaller(living) ?? this.actors.find((a) => a.team === team && a.role === 'caller');
      const orderPhase = order.retakePhase ?? (order.mode === 'execute' ? order.executePhase : undefined);
      const info = this.bomb.status === "planted"
        ? (order.reason || (team === this.attackTeam ? `Device planted ${this.bomb.site} — protect the post-plant` : `Device confirmed ${this.bomb.site} — assess the retake and clock`))
        : order.reason;
      return {
        forces: {
          allies: living.length,
          enemies: enemyCounts[team]
        },
        buy: this.teamBuys[team].mode,
        buyReason: this.teamBuys[team].reason,
        style: team === this.attackTeam ? this.protocol.style : "defense",
        phase: team === this.attackTeam ? this.protocol.phase : "hold",
        site: team === this.attackTeam ? this.site : undefined,
        information: info,
        orderMode: order.mode,
        ...(orderPhase ? { orderPhase } : {}),
        ...(order.site ? { orderSite: order.site } : {}),
        ...(caller ? { callerName: caller.name, callerSpectating: caller.hp <= 0 } : {}),
      };
    };
    return {
      version: "hexatrick-live-exhibition-v19",
      mapId: this.map.id,
      ...(this.map.definition.runtimeId === FONTESSA_EXHIBITION_RUNTIME_ID ? { mapRuntimeId: FONTESSA_EXHIBITION_RUNTIME_ID } : {}),
      mapName: this.map.definition.name,
      time: this.time,
      round: this.round,
      phase: this.phase,
      ...this.learner ? { learning: this.learner.stats() } : {},
      ...this.mechanicsLearner ? { mechanicsLearning: this.mechanicsLearner.stats() } : {},
      ...this.movementLearnerGlobal ? { movementLearning: this.movementLearnerGlobal.stats() } : {},
      utilityLearning: this.utilityFor("blue").stats(),
      ...this.teamUtilityLearners ? { utilityLearningByTeam: {
        blue: this.teamUtilityLearners.blue.stats(),
        red: this.teamUtilityLearners.red.stats()
      } } : {},
      remaining: this.phase === "live" && this.bomb.status === "planted" ? this.bomb.remaining : this.remaining,
      score: { ...this.score },
      winner: this.winner,
      roundWinner: this.roundWinner,
      roundReason: this.roundReason,
      attackTeam: this.attackTeam,
      players: this.actors.map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        attacking: p.attacking,
        role: p.role,
        x: p.x,
        z: p.z,
        level: p.level,
        yaw: p.yaw,
        pitch: p.pitch ?? 0,
        hp: p.hp,
        armor: p.armor,
        cash: p.cash,
        weapon: p.weapon,
        ammo: p.ammo,
        reserve: p.reserve,
        reload: p.reload,
        kills: p.kills,
        deaths: p.deaths,
        assists: p.assists ?? 0,
        scopeState: p.scopeState,
        scopeLevel: p.scopeLevel,
        scopeUntil: p.scopeUntil,
        plantStyle: p.plantStyle,
        actionSkill: actionSkill(p),
        equipped: p.equipped,
        weaponReady: p.weaponReady,
        lastSwing: p.lastSwing,
        enemyRemaining: enemyCounts[p.team],
        primaryWeapon: p.holsteredPrimary ? p.holsteredPrimary.weapon : LIVE_WEAPONS[p.weapon].category === "pistol" ? undefined : p.weapon,
        secondaryWeapon: p.holsteredPrimary ? p.weapon : LIVE_WEAPONS[p.weapon].category === "pistol" ? p.weapon : p.sidearmLoadout?.weapon ?? (p.attacking ? "glock" : "usp_s"),
        secondaryAmmo: p.holsteredPrimary ? p.ammo : LIVE_WEAPONS[p.weapon].category === "pistol" ? p.ammo : p.sidearmLoadout?.ammo ?? LIVE_WEAPONS[p.attacking ? "glock" : "usp_s"].magazine,
        secondaryReserve: p.holsteredPrimary ? p.reserve : LIVE_WEAPONS[p.weapon].category === "pistol" ? p.reserve : p.sidearmLoadout?.reserve ?? LIVE_WEAPONS[p.attacking ? "glock" : "usp_s"].reserve,
        meleeWeapon: "knife",
        information: this.bomb.status === "planted" && !p.attacking ? `Bomb planted at ${this.bomb.site ?? "site"} — ${p.decision==='save'||p.bombEscape?'saving the weapon':'assessing the retake'}` : p.information,
        jump: p.jump,
        jumpY: p.jumpY,
        jumpVy: p.jumpVy,
        groundY: p.groundY ?? this.map.terrain.groundHeight(p),
        radioAt: p.radioAt,
        radioMessage: p.radioMessage,
        ...(p.hp>0&&p.headCue&&this.time-p.headCue.at<3?{headCue:p.headCue}:{}),
        ...this.publicMood(p),
        recoilYaw: p.recoil,
        recoilPitch: p.recoilPitch,
        sprayIndex: p.sprayIndex ?? 0,
        spreadEstimate: clamp(((p.jump ? .65 : 0) + clamp(p.speed / LIVE_RUN_SPEED, 0, 1) * (p.crouch ? .22 : .55) + Math.min(.45, (p.sprayIndex ?? 0) * .045)) * (p.crouch && !p.jump ? .65 : 1), 0, 1),
        ...p.profile ? {
          skillProfile: {
            version: p.profile.version,
            revision: p.profile.revision,
            source: p.profile.source
          },
          diagnostics: { ...p.motor },
          mental: { ...p.mentalState }
        } : {},
        action: p.action,
        bomb: p.bomb,
        kit: p.kit,
        flash: p.flash,
        smoke: p.smoke,
        incendiary: p.incendiary,
        he: p.he,
        blinded: p.blinded,
        channel: p.channel,
        throwAt: p.throwAt,
        throwKind: p.throwKind,
        throwStyle: p.throwStyle,
        utilityPrep: p.utilityPreparation ? {
          purpose: p.utilityPreparation.intent?.primary,
          objective: p.utilityPreparation.intent?.objective,
          kind: p.utilityPreparation.kind,
          releaseAt: p.utilityPreparation.readyAt + .2,
          phase: this.time < p.utilityPreparation.equipAt ? "equip" : this.time < p.utilityPreparation.readyAt ? "pin" : "ready",
          target: { ...p.utilityPreparation.target },
          throwStyle: p.utilityPreparation.throwStyle,
          flightTime: p.utilityPreparation.flightTime,
          lineupId: p.utilityPreparation.lineupId,
          launchYaw: p.utilityPreparation.launchYaw,
          launchPitch: p.utilityPreparation.launchPitch
        } : undefined,
        teamKills: p.teamKills ?? 0,
        reloadDuration: p.reloadDuration,
        reloadSilent: p.reloadSilent,
        ...p.humanControlled ? { humanControlled: true } : {},
        personality: p.personality,
        personalityDimensions: { ...this.identity.players[p.id].personality },
        position: p.position,
        naturalIdentity: p.naturalIdentity,
        observedIdentity: observedFpsIdentity(p.behavior),
        behavior: p.behavior ? {
          version: p.behavior.version,
          matches: p.behavior.matches,
          metrics: Object.fromEntries(Object.entries(p.behavior.metrics).map(([key, value]) => [key, { ...value }]))
        } : undefined,
        ...this.tendencySignature(p),
        callResponse: p.callResponse,
        duty: this.duty(p),
        dutyReason: p.roundDuty?.reason,
        lastShot: p.lastShot,
        callout: this.map.callout(p),
        intent: p.intent,
        skills: {
          ...p.skills,
          recoilControl: this.skill(p, "recoilControl", p.skills.recoilControl)
        },
        exertion: p.exertion,
        impact: { ...p.impact },
        speed: p.speed,
        stance: p.stance,
        crouch: p.crouch
      })),
      fireCues: this.fireCues.map((cue) => ({ ...cue })),
      ...(this.destructibles.size > 0 ? { destructibles: this.getDestructibles() } : {}),
      events: this.events.map((e) => ({ ...e })),
      shots: this.shots.map((s) => ({
        ...s,
        from: { ...s.from },
        to: { ...s.to }
      })),
      smokes: this.smokes.map((s) => ({ ...s })),
      fires: this.fires.map((f) => ({ ...f })),
      blasts: this.blasts.map((b) => ({ ...b })),
      bloodMarks: this.bloodMarks.map((b) => ({ ...b })),
      grenades: this.grenades.map((g) => ({ ...g })),
      teams: {
        blue: teamPlan("blue"),
        red: teamPlan("red")
      },
      droppedWeapons: this.droppedWeapons.map((w) => ({
        ...w,
        ...w.from ? { from: { ...w.from } } : {}
      })),
      droppedUtility: this.droppedUtility.map((w) => ({
        ...w,
        ...w.from ? { from: { ...w.from } } : {}
      })),
      droppedKits: this.droppedKits.map((k) => ({ ...k })),
      corpses: this.corpses.map((c) => ({
        ...c,
        ...c.impact ? { impact: {
          ...c.impact,
          point: { ...c.impact.point },
          direction: { ...c.impact.direction }
        } } : {}
      })),
      teamReports: this.teamReports.map((r) => ({ ...r })),
      smokeGrades: this.smokeGradeRecords.map((r) => ({ ...r })),
      utilityGrades: this.utilityGradeRecords.map((r) => ({ ...r })),
      bomb: {
        ...this.bomb,
        defusing: this.bomb.status === "planted" && this.actors.some((a) => !a.attacking && a.hp > 0 && a.channel > 0)
      }
    };
  }
  drainAudioCues():FpsAudioCue[]  {
    this.completeStep();
    const cues = this.audioCues;
    this.audioCues = [];
    return cues;
  }
  trainingDiagnostics() {
    return { friendlyDamage: this.friendlyDamage };
  }
  /** Official/headless runs: events newer than `afterId` (the rolling broadcast list keeps only 100). */
  eventsSince(afterId:number):LiveEvent[]  {
    return this.events.filter((e) => e.id > afterId).map((e) => ({ ...e }));
  }
  /** Read synchronously by headless set-piece telemetry without building a broadcast snapshot. */
  setPieceObservation():SetPieceObservation {
    const order=this.informationOrders[this.attackTeam];
    return { round:this.round, time:this.time, attackTeam:this.attackTeam, attackSite:this.site,
      actors:this.actors, grenades:this.grenades, smokes:this.smokes,
      takeSite:order.mode==='execute'&&liveOrderActive(order,this.time)?order.site:undefined,
      plantedSite:this.bomb.status==='planted'?this.bomb.site??this.site:undefined };
  }
  /** Official/headless runs: cheap per-tick round state without building a broadcast snapshot. */
  officialRoundState() {
    const order = this.informationOrders[this.attackTeam];
    let blueCash = 0, redCash = 0;
    for (const a of this.actors) if (a.team === "blue") blueCash += a.cash;
    else redCash += a.cash;
    return {
      phase: this.phase,
      round: this.round,
      time: this.time,
      attackTeam: this.attackTeam,
      plantedSite: this.bomb.status === 'planted' ? this.bomb.site ?? this.site : undefined,
      alive: {
        blue: this.actors.filter((a) => a.team === "blue" && a.hp > 0).map((a) => a.id),
        red: this.actors.filter((a) => a.team === "red" && a.hp > 0).map((a) => a.id)
      },
      cash: {
        blue: blueCash,
        red: redCash
      },
      executing: order.mode === "execute" && liveOrderActive(order, this.time)
    };
  }
  /** The utility brain as it stands now (remembered throws and their corrections). */
  /** This match's playbook and opponent model for a team (learn mode includes this match's rounds). */
  playbookCheckpoint(team:FpsTeamId) {
    const e = this.playbooks[team];
    return e ? {
      playbook: structuredClone(e.book),
      opponents: structuredClone(e.opponents),
      summary: summarizeFpsPlaybook(e.book)
    } : undefined;
  }
  utilityBrainCheckpoint(team?:FpsTeamId) {
    return (team ? this.utilityFor(team) : this.utilityLearner).checkpoint();
  }
  teamLearningDiagnostics() {
    return Object.fromEntries((["blue", "red"] as const).map((team) => [team, {
      navigation: this.routeLearner(team)?.checkpoint(),
      combat: this.combatLearner(team)?.checkpoint(),
      movement: this.movementLearner(team)?.checkpoint()
    }]));
  }
  learningDiagnostics() {
    const route = this.learner ? {
      initial: structuredClone(this.learner.initial),
      current: this.learner.checkpoint(),
      stats: this.learner.stats(),
      settings: {
        mode: this.learner.options.mode,
        exploration: this.learner.options.exploration ?? null
      }
    } : undefined;
    const combat = this.mechanicsLearner ? {
      initial: structuredClone(this.mechanicsLearner.initial),
      current: this.mechanicsLearner.checkpoint(),
      stats: this.mechanicsLearner.stats()
    } : undefined;
    const movement = this.movementLearnerGlobal ? {
      initial: structuredClone(this.movementLearnerGlobal.initial),
      current: this.movementLearnerGlobal.checkpoint(),
      stats: this.movementLearnerGlobal.stats()
    } : undefined;
    if (!route && !combat && !movement) return undefined;
    return {
      ...route,
      combatMechanics: combat,
      movementLearning: movement,
      reports: {
        movementRoutes: route?.stats,
        combatMechanics: combat?.stats,
        movementChoices: movement?.stats
      }
    };
  }
  audioListener(id: string): { x: number; z: number; yaw: number } | undefined {
    const player = this.actors.find((actor) => actor.id === id && actor.hp > 0) ?? this.actors.find((actor) => actor.hp > 0);
    return player ? {
      x: player.x,
      z: player.z,
      yaw: player.yaw
    } : undefined;
  }
}
