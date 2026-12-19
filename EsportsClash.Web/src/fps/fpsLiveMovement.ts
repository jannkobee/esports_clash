import type { FpsPoint } from './fpsSpatialWorld.ts';
import { LIVE_KNIFE, LIVE_MOVE_INACCURACY, LIVE_WEAPONS, type LiveWeapon } from './fpsLiveWeapons.ts';

export let LIVE_RUN_SPEED=4.1;
export let LIVE_WALK_SPEED=1.65;
export let LIVE_CROUCH_SPEED=1.55;
export let LIVE_JUMP_SPEED=3.85;
export let LIVE_JUMP_VELOCITY=4.2;
export let LIVE_JUMP_GRAVITY=12.5;

/**
 * Keep room for the return draw before a corner. Starting a switch needs a
 * larger saving than continuing an existing run, so a moving goal cannot
 * repeatedly flip the choice at the same distance.
 */
export function worthwhileKnifeRun(
  runway: number, returnDraw: number, alreadyOut: boolean, urgency: number, risk: number,
): boolean {
  const available = runway - LIVE_KNIFE.runSpeed * (returnDraw + .18 + .35 * risk);
  const saved = available * (1 / LIVE_RUN_SPEED - 1 / LIVE_KNIFE.runSpeed);
  const minimum = alreadyOut ? 0 : .16 + .12 * risk - .07 * Math.min(1, urgency);
  return saved > minimum;
}

export let LIVE_HOP_FLIGHT = 2 * LIVE_JUMP_VELOCITY / LIVE_JUMP_GRAVITY;

/** Each decision is made once per landing. A missed input leaves normal recovery intact. */
export function liveHopTimingChance(count: number, control: number, alignment: number): number {
  if (count >= 3) return 0;
  const line = Math.max(0, Math.min(1, (alignment - .94) / .055));
  return line * (.18 + .75 * control) * (count > 1 ? .55 : 1);
}

/**
 * A small lateral input changes sign across the apex. The regular air
 * acceleration and launch-direction clamp still govern the resulting motion.
 */
export function liveHopWish(
  wish: FpsPoint, verticalSpeed: number, side: 1 | -1, control: number,
): FpsPoint {
  const speed = Math.hypot(wish.x, wish.z);
  if (speed < .1) return wish;
  const phase = Math.max(-1, Math.min(1, verticalSpeed / LIVE_JUMP_VELOCITY));
  const strafe = side * (.38 + .45 * control) * Math.sin(Math.PI * phase) / speed;
  return { x: wish.x - wish.z * strafe, z: wish.z + wish.x * strafe };
}

export interface LiveBotJumpTradeoff {
  gain: number;
  urgency: number;
  control: number;
  preference: number;
  noiseCost: number;
  aimCost: number;
  exposureCost: number;
  taskCost: number;
  sinceJump: number;
}

/** Positive when an available jump is worth more than continuing the grounded movement. */
export function scoreLiveBotJump(tradeoff: LiveBotJumpTradeoff): number {
  const {gain, urgency, control, preference, noiseCost, aimCost, exposureCost, taskCost, sinceJump} = tradeoff;
  const jumpValue = gain * (.84 + .32 * control + .24 * preference) + .14 * urgency;
  const repetitionCost = .48 * Math.exp(-Math.max(0, sinceJump) / 2.2);
  const groundValue = .32 + .32 * noiseCost + .39 * aimCost + .26 * exposureCost + .17 * taskCost + repetitionCost;
  return jumpValue - groundValue;
}

interface LiveDuelFootworkInput {
  range: number;
  firstShotValue: number;
  firingCommitment: number;
  scopedAim: number;
  followupAim: number;
  danger: number;
  initiative: number;
  control: number;
  crouchPreference: number;
  spray: number;
  fatigue: number;
  swingCommitment: number;
  movementBias?: number;
  /** Owner, 2026-12-17: how well this weapon still hits at this range while strafing, 0..1 (`liveMovingFireFit`). */
  movingFire?: number;
}

/** A torso-sized target against the weapon's running inaccuracy at this range: 1 is a Glock up close, 0 a running AK at range. */
export function liveMovingFireFit(weapon:LiveWeapon,range:number):number {
  const miss=(LIVE_MOVE_INACCURACY[weapon]??.1)*Math.max(.5,range)/.5;
  return 1/(1+miss*miss);
}

export function evaluateLiveDuelFootwork(input: LiveDuelFootworkInput): { strafe: number; crouch: number } {
  const close = 1 / (1 + input.range / 14);
  return {
    strafe: close * (.45 * input.initiative + .21 * input.control) + .33 * input.danger - .16
      + .38 * (input.movingFire ?? 0) * (.45 + .55 * input.initiative)
      - .58 * input.firstShotValue * (1 - .6 * (input.movingFire ?? 0)) - .58 * input.firingCommitment * (1 - .5 * (input.movingFire ?? 0)) - .39 * input.scopedAim - .20 * input.followupAim
      + (input.movementBias ?? 0),
    crouch: input.spray * (.18 + .36 * input.crouchPreference) * (.55 + .45 * close)
      - .21 - .42 * input.fatigue - .28 * input.swingCommitment,
  };
}
/** Floor for CS-style bullet tagging slow so repeated hits never freeze a player in place. */
export const LIVE_TAG_MIN_SCALE=0.38;

export interface LiveTagState {
  slow: number;
  at: number;
  until: number;
}

/**
 * Deterministic CS-style bullet tagging parameters from weapon caliber/category, victim armor, and damage.
 * Heavy calibers (snipers, shotguns, rifles, Negev, Deagle) bite harder and linger slightly longer than
 * light pistols/SMGs; armor softens tagging; speed scale is always bounded to [0.38, 0.92].
 */
export function liveBulletTagging(weapon: LiveWeapon, armor: number, damage: number): { slow: number; duration: number } {
  const category = LIVE_WEAPONS[weapon].category;
  const armored = armor > 0;
  let baseSlow: number;
  let duration: number;
  if (category === 'sniper') {
    baseSlow = weapon === 'scout' ? (armored ? 0.54 : 0.45) : (armored ? 0.50 : 0.40);
    duration = weapon === 'scout' ? 0.38 : 0.42;
  } else if (category === 'shotgun' || category === 'heavy') {
    baseSlow = armored ? 0.52 : 0.42;
    duration = 0.40;
  } else if (category === 'rifle') {
    baseSlow = armored ? 0.58 : 0.47;
    duration = 0.36;
  } else if (weapon === 'deagle') {
    baseSlow = armored ? 0.62 : 0.50;
    duration = 0.35;
  } else if (category === 'smg') {
    baseSlow = armored ? 0.68 : 0.57;
    duration = 0.34;
  } else {
    baseSlow = armored ? 0.76 : 0.64;
    duration = 0.32;
  }
  const dmgFactor = Math.max(0.55, Math.min(1.18, Math.max(0, damage) / 25));
  const slow = Math.max(LIVE_TAG_MIN_SCALE, Math.min(0.92, 1 - (1 - baseSlow) * dmgFactor));
  return { slow, duration };
}

/** Smoothly decaying movement speed multiplier (0.38..1) for an active bullet tag. */
export function liveTagSpeedScale(tagSlow: number | undefined, tagAt: number | undefined, tagUntil: number | undefined, now: number): number {
  if (tagSlow === undefined || tagAt === undefined || tagUntil === undefined || now >= tagUntil) return 1;
  const span = Math.max(1e-6, tagUntil - tagAt);
  const progress = Math.max(0, Math.min(1, (now - tagAt) / span));
  const ease = progress * progress * (3 - 2 * progress);
  const floor = Math.max(LIVE_TAG_MIN_SCALE, Math.min(1, tagSlow));
  return Math.max(LIVE_TAG_MIN_SCALE, Math.min(1, floor + (1 - floor) * ease));
}

/** Apply or refresh a bullet tag onto an actor's current tagging state, clamped above LIVE_TAG_MIN_SCALE. */
export function applyLiveBulletTag(
  current: LiveTagState | undefined,
  weapon: LiveWeapon,
  armor: number,
  damage: number,
  now: number,
): LiveTagState {
  const next = liveBulletTagging(weapon, armor, damage);
  const prevScale = current ? liveTagSpeedScale(current.slow, current.at, current.until, now) : 1;
  const slow = Math.max(LIVE_TAG_MIN_SCALE, Math.min(next.slow, prevScale * 0.88));
  const until = Math.max(current?.until ?? now, now + next.duration);
  return { slow, at: now, until };
}

export let LIVE_SCOPED_WALK_SPEED=1.1;
export let LIVE_RELOAD_MOVE_SPEED=3.3;

/** Movement balance values. Mutable only through `applyFpsBalance`, which calls the setter below. */
export interface LiveMovementRules { runSpeed:number; walkSpeed:number; crouchSpeed:number; jumpSpeed:number; jumpVelocity:number; jumpGravity:number; scopedWalkSpeed:number; reloadMoveSpeed:number }
export const liveMovementRules=():LiveMovementRules=>({runSpeed:LIVE_RUN_SPEED,walkSpeed:LIVE_WALK_SPEED,crouchSpeed:LIVE_CROUCH_SPEED,jumpSpeed:LIVE_JUMP_SPEED,jumpVelocity:LIVE_JUMP_VELOCITY,jumpGravity:LIVE_JUMP_GRAVITY,scopedWalkSpeed:LIVE_SCOPED_WALK_SPEED,reloadMoveSpeed:LIVE_RELOAD_MOVE_SPEED});
export function setLiveMovementRules(r:LiveMovementRules):void {
  LIVE_RUN_SPEED=r.runSpeed;LIVE_WALK_SPEED=r.walkSpeed;LIVE_CROUCH_SPEED=r.crouchSpeed;LIVE_JUMP_SPEED=r.jumpSpeed;
  LIVE_JUMP_VELOCITY=r.jumpVelocity;LIVE_JUMP_GRAVITY=r.jumpGravity;LIVE_SCOPED_WALK_SPEED=r.scopedWalkSpeed;LIVE_RELOAD_MOVE_SPEED=r.reloadMoveSpeed;LIVE_HOP_FLIGHT=2*LIVE_JUMP_VELOCITY/LIVE_JUMP_GRAVITY;
}

export const LIVE_CROUCH_BASE_COOLDOWN=0.78;
export const LIVE_CROUCH_FATIGUE_COOLDOWN_SCALE=1.15;
export const LIVE_CROUCH_FATIGUE_STEP=0.34;
export const LIVE_CROUCH_FATIGUE_DECAY=0.26;
export const LIVE_CROUCH_MIN_SPEED_SCALE=0.55;
export const LIVE_AIR_CROUCH_CLEARANCE_BONUS=0.18;
export const LIVE_LAND_RECOVERY_STAND=0.14;
export const LIVE_LAND_RECOVERY_CROUCH=0.22;
export const LIVE_LAND_SPEED_DAMPING=0.72;
export const LIVE_STAND_BODY_HEIGHT=1.72;
export const LIVE_CROUCH_BODY_HEIGHT=1.3;

export interface LiveVelocity {vx:number;vz:number}
export type LiveStance='run'|'walk'|'peek'|'brake'|'hold'|'crouch'|'jump'|'strafe';

export type LiveMovementStateKey =
  | 'jump'
  | 'crouch'
  | 'landing'
  | 'run'
  | 'walk'
  | 'scoped'
  | 'channel'
  | 'reload'
  | 'utilityPrep';

export interface LiveMovementInteractionRule {
  id: string;
  primaryState: LiveMovementStateKey;
  secondaryState: LiveMovementStateKey | 'directional_move' | 'peek';
  allowed: boolean;
  effect:
    | 'lock_horizontal_reversal'
    | 'air_leg_tuck'
    | 'landing_compression_block_rejump'
    | 'cancel_sprint_clamp_crouch'
    | 'cap_scoped_speed_unscope_on_jump'
    | 'lock_channel_crouch_cancel_on_jump'
    | 'cap_reload_speed_block_wide_peek'
    | 'lock_stationary_or_approach_vector';
  summary: string;
}

export const LIVE_MOVEMENT_INTERACTION_RULES: readonly LiveMovementInteractionRule[] = [
  {
    id: 'airborne-horizontal-momentum-lock',
    primaryState: 'jump',
    secondaryState: 'directional_move',
    allowed: false,
    effect: 'lock_horizontal_reversal',
    summary: 'While airborne, launch horizontal direction is locked against reversal (opposing wish components dot(wish, launchDir) < 0 are clamped out; jumping left cannot reverse right in mid-air).',
  },
  {
    id: 'airborne-crouch-leg-tuck',
    primaryState: 'jump',
    secondaryState: 'crouch',
    allowed: true,
    effect: 'air_leg_tuck',
    summary: 'Crouching in mid-air is always allowed (bypassing ground crouch cooldown) and tucks the legs upward (+0.18 m lower-body obstacle clearance) without altering horizontal flight trajectory.',
  },
  {
    id: 'landing-compression-bunnyhop-prevention',
    primaryState: 'landing',
    secondaryState: 'jump',
    allowed: false,
    effect: 'landing_compression_block_rejump',
    summary: 'Ordinary landings damp speed (0.72x) and block jumps for 0.14 s standing or 0.22 s air-crouched. A timed running hop can carry momentum on the touchdown tick.',
  },
  {
    id: 'crouch-sprint-cancellation-and-clearance',
    primaryState: 'crouch',
    secondaryState: 'run',
    allowed: false,
    effect: 'cancel_sprint_clamp_crouch',
    summary: 'Grounded crouch immediately cancels running/sprinting, clamps speed to fatigue-scaled LIVE_CROUCH_SPEED (down to 0.55x), enforces re-crouch cooldown (0.65 + fatigue * 1.15 s), and requires 1.72 m overhead clearance to stand.',
  },
  {
    id: 'scope-movement-and-jump-break',
    primaryState: 'scoped',
    secondaryState: 'jump',
    allowed: false,
    effect: 'cap_scoped_speed_unscope_on_jump',
    summary: 'While scoped or raising scope, ground movement is capped at 1.1 m/s and jumping immediately breaks scope back to hip (scopeState = hip, scopeLevel = 0).',
  },
  {
    id: 'objective-channel-movement-lock',
    primaryState: 'channel',
    secondaryState: 'jump',
    allowed: false,
    effect: 'lock_channel_crouch_cancel_on_jump',
    summary: 'Planting or defusing forces grounded crouch and zero horizontal wish; jumping or horizontal displacement cancels the objective channel.',
  },
  {
    id: 'reload-equip-movement-cap',
    primaryState: 'reload',
    secondaryState: 'peek',
    allowed: true,
    effect: 'cap_reload_speed_block_wide_peek',
    summary: 'Active reloading caps movement speed to 3.3 m/s and prevents initiating full-speed wide peeks mid-reload.',
  },
  {
    id: 'utility-prep-movement-interaction',
    primaryState: 'utilityPrep',
    secondaryState: 'directional_move',
    allowed: true,
    effect: 'lock_stationary_or_approach_vector',
    summary: 'Stationary/crouch utility lineups lock horizontal translation during release; mobile/jump throws lock horizontal movement along the throw approach vector.',
  },
];

export function liveCrouchCooldownSeconds(crouchFatigue=0):number {
  const f=Math.max(0,Math.min(1,crouchFatigue));
  return LIVE_CROUCH_BASE_COOLDOWN+f*LIVE_CROUCH_FATIGUE_COOLDOWN_SCALE;
}

export function liveEffectiveCrouchSpeed(crouchFatigue=0):number {
  const f=Math.max(0,Math.min(1,crouchFatigue));
  return LIVE_CROUCH_SPEED*(1-(1-LIVE_CROUCH_MIN_SPEED_SCALE)*f);
}

export function liveCrouchTransitionSpeed(crouchFatigue=0):number {
  const f=Math.max(0,Math.min(1,crouchFatigue));
  return 7.5*(1-.55*f);
}

export interface LiveCrouchStateInput {
  wantCrouch: boolean;
  wasCrouched: boolean;
  airborne: boolean;
  channeling?: boolean;
  overheadClear?: boolean;
  crouchFatigue?: number;
  crouchCooldownUntil?: number;
  crouchTransition?: number;
  lastCrouchToggleAt?: number;
  now: number;
  dt: number;
}

export interface LiveCrouchStateResult {
  crouch: boolean;
  airCrouchTuck: boolean;
  crouchFatigue: number;
  crouchCooldownUntil: number;
  crouchTransition: number;
  lastCrouchToggleAt: number;
  crouchSpeedLimit: number;
  blockedByCooldown: boolean;
  blockedByCeiling: boolean;
}

export function stepLiveCrouchState(input:LiveCrouchStateInput):LiveCrouchStateResult {
  let fatigue=Math.max(0,Math.min(1,input.crouchFatigue??0));
  let cooldownUntil=input.crouchCooldownUntil??0;
  let lastToggle=input.lastCrouchToggleAt??-100;
  let want=input.channeling&&!input.airborne?true:input.wantCrouch;
  let blockedByCooldown=false;
  let blockedByCeiling=false;

  if(input.wasCrouched&&!want&&!input.airborne&&input.overheadClear===false){
    want=true;
    blockedByCeiling=true;
  }
  if(input.wasCrouched&&!want&&!input.airborne&&!input.channeling&&input.now-lastToggle<0.12){
    want=true;
  }

  let toggledOnGround=false;
  if(!input.wasCrouched&&want){
    if(!input.airborne){
      if(!input.channeling&&input.now<cooldownUntil){
        want=false;
        blockedByCooldown=true;
      }else{
        fatigue=Math.min(1,fatigue+LIVE_CROUCH_FATIGUE_STEP);
        lastToggle=input.now;
        toggledOnGround=true;
      }
    }
  }else if(input.wasCrouched&&!want){
    if(!input.airborne){
      fatigue=Math.min(1,fatigue+LIVE_CROUCH_FATIGUE_STEP);
      cooldownUntil=Math.max(cooldownUntil,input.now+liveCrouchCooldownSeconds(fatigue));
      lastToggle=input.now;
      toggledOnGround=true;
    }
  }

  if(!toggledOnGround){
    fatigue=Math.max(0,fatigue-LIVE_CROUCH_FATIGUE_DECAY*input.dt);
  }

  const airCrouchTuck=input.airborne&&want;
  const rate=liveCrouchTransitionSpeed(fatigue);
  const prevTrans=input.crouchTransition??(input.wasCrouched?1:0);
  const targetTrans=want?1:0;
  const crouchTransition=targetTrans>prevTrans
    ?Math.min(1,prevTrans+rate*input.dt)
    :Math.max(0,prevTrans-rate*input.dt);

  return {
    crouch:want,
    airCrouchTuck,
    crouchFatigue:fatigue,
    crouchCooldownUntil:cooldownUntil,
    crouchTransition,
    lastCrouchToggleAt:lastToggle,
    crouchSpeedLimit:liveEffectiveCrouchSpeed(fatigue),
    blockedByCooldown,
    blockedByCeiling,
  };
}

export function clampAirborneWishVelocity(current:LiveVelocity,wish:FpsPoint,launch?:LiveVelocity):FpsPoint {
  const hasLaunch=!!launch&&Math.hypot(launch.vx,launch.vz)>.05;
  const ref=hasLaunch?launch!:current;
  const refSpeed=Math.hypot(ref.vx,ref.vz);
  if(refSpeed<=.05)return wish;
  const ux=ref.vx/refSpeed,uz=ref.vz/refSpeed;
  const wishAlong=wish.x*ux+wish.z*uz;
  const currentAlong=Math.max(0,current.vx*ux+current.vz*uz);
  const perpX=wish.x-wishAlong*ux,perpZ=wish.z-wishAlong*uz;
  if(wishAlong<currentAlong){
    // Cannot reverse or brake horizontal launch momentum while in the air.
    const lockedAlong=Math.max(0,currentAlong);
    // If wish opposes launch direction (dot < 0), also damp lateral redirection so horizontal flight cannot U-turn.
    const lateralScale=wishAlong<0?.25:1;
    return {
      x:ux*lockedAlong+perpX*lateralScale,
      z:uz*lockedAlong+perpZ*lateralScale,
    };
  }
  return wish;
}

export function liveActorCollisionSpan(jumpY:number,crouch:boolean,jump=false):{footY:number;bodyHeight:number} {
  if(jump&&crouch){
    return {
      footY:jumpY+LIVE_AIR_CROUCH_CLEARANCE_BONUS,
      bodyHeight:LIVE_CROUCH_BODY_HEIGHT-LIVE_AIR_CROUCH_CLEARANCE_BONUS,
    };
  }
  return {
    footY:jumpY,
    bodyHeight:crouch?LIVE_CROUCH_BODY_HEIGHT:LIVE_STAND_BODY_HEIGHT,
  };
}

export function canInitiateLiveJump(state:{jump?:boolean;channel?:number;landRecoveryUntil?:number},now:number):boolean {
  return !state.jump&&(state.channel??0)<=0&&now>=(state.landRecoveryUntil??0);
}

export interface LiveMovementInteractionActorState {
  vx: number;
  vz: number;
  speed: number;
  crouch: boolean;
  wasCrouched: boolean;
  jump: boolean;
  jumpY: number;
  jumpVy: number;
  channel: number;
  reload: number;
  weaponReady: number;
  scopeState?: 'hip' | 'raising' | 'scoped' | 'lowering' | 'cycling';
  scopeLevel?: number;
  scopeUntil?: number;
  scopedAt?: number;
  crouchFatigue?: number;
  crouchCooldownUntil?: number;
  crouchTransition?: number;
  lastCrouchToggleAt?: number;
  airLaunchVx?: number;
  airLaunchVz?: number;
  airCrouchTuck?: boolean;
  landRecoveryUntil?: number;
  utilityPreparation?: {
    lineupId?: string;
    throwStyle: string;
    launchYaw: number;
    intent?: { primary?: string };
  };
  retreatUntil?: number;
}

export function applyLiveMovementInteractions(
  actor:LiveMovementInteractionActorState,
  wish:FpsPoint,
  stance:LiveStance,
  now:number,
  dt:number,
  overheadClear=true,
):{wish:FpsPoint;stance:LiveStance;crouchState:LiveCrouchStateResult} {
  let nextWish={x:wish.x,z:wish.z};
  let nextStance=stance;

  // Rule 6: Objective Channel + Movement/Jump Lock
  if(actor.channel>0){
    if(actor.jump){
      actor.channel=0;
    }else{
      actor.crouch=true;
      nextWish={x:0,z:0};
      nextStance='crouch';
    }
  }

  // Rule 5: Scope / ADS + Jump breaks scope immediately
  if(actor.jump&&(actor.scopeState==='scoped'||actor.scopeState==='raising')){
    actor.scopeState='hip';
    actor.scopeLevel=0;
    actor.scopeUntil=0;
    actor.scopedAt=undefined;
  }

  // Objective 2 + Rule 2 + Rule 4: CS Crouch Stamina, Cooldown, Air Leg-Tuck, Overhead Clearance
  const crouchState=stepLiveCrouchState({
    wantCrouch:actor.crouch,
    wasCrouched:actor.wasCrouched,
    airborne:actor.jump,
    channeling:actor.channel>0,
    overheadClear,
    crouchFatigue:actor.crouchFatigue,
    crouchCooldownUntil:actor.crouchCooldownUntil,
    crouchTransition:actor.crouchTransition,
    lastCrouchToggleAt:actor.lastCrouchToggleAt,
    now,
    dt,
  });
  actor.crouch=crouchState.crouch;
  actor.airCrouchTuck=crouchState.airCrouchTuck;
  actor.crouchFatigue=crouchState.crouchFatigue;
  actor.crouchCooldownUntil=crouchState.crouchCooldownUntil;
  actor.crouchTransition=crouchState.crouchTransition;
  actor.lastCrouchToggleAt=crouchState.lastCrouchToggleAt;

  // Rule 8: Utility Throw Prep + Movement Interaction
  if(actor.utilityPreparation){
    const prep=actor.utilityPreparation;
    const retreatThrow=(actor.retreatUntil??0)>now||prep.intent?.primary==='RETREAT_PROTECTION';
    const approachThrow=!prep.lineupId&&['walk','run','running-bounce','step','walk-jump','run-jump'].includes(prep.throwStyle);
    const underhandMobile=!prep.lineupId&&prep.throwStyle==='underhand'&&(retreatThrow||Math.hypot(nextWish.x,nextWish.z)>.1);
    if(!approachThrow&&!underhandMobile){
      nextWish={x:0,z:0};
      if(prep.throwStyle==='crouch'||prep.throwStyle==='crouch-jump')actor.crouch=true;
      nextStance=actor.crouch?'crouch':'brake';
    }else if(approachThrow&&!retreatThrow){
      const dirX=Math.sin(prep.launchYaw),dirZ=Math.cos(prep.launchYaw);
      const mag=Math.hypot(nextWish.x,nextWish.z);
      if(mag>.05){
        nextWish={x:dirX*mag,z:dirZ*mag};
      }
    }
  }

  // Rule 4: Ground crouch cancels sprinting/running and clamps speed to fatigue-adjusted LIVE_CROUCH_SPEED
  if(actor.crouch&&!actor.jump){
    if(nextStance==='run')nextStance='crouch';
    const mag=Math.hypot(nextWish.x,nextWish.z);
    if(mag>crouchState.crouchSpeedLimit){
      nextWish={x:nextWish.x/mag*crouchState.crouchSpeedLimit,z:nextWish.z/mag*crouchState.crouchSpeedLimit};
    }
  }

  // Rule 5: Scoped / raising scope caps ground movement speed to 1.1 m/s
  if(!actor.jump&&(actor.scopeState==='scoped'||actor.scopeState==='raising')){
    const mag=Math.hypot(nextWish.x,nextWish.z);
    if(mag>LIVE_SCOPED_WALK_SPEED){
      nextWish={x:nextWish.x/mag*LIVE_SCOPED_WALK_SPEED,z:nextWish.z/mag*LIVE_SCOPED_WALK_SPEED};
    }
    if(nextStance==='run')nextStance='walk';
  }

  // Rule 7: Reload caps movement speed to 3.3 m/s
  if(actor.reload>0&&!actor.jump){
    const mag=Math.hypot(nextWish.x,nextWish.z);
    if(mag>LIVE_RELOAD_MOVE_SPEED){
      nextWish={x:nextWish.x/mag*LIVE_RELOAD_MOVE_SPEED,z:nextWish.z/mag*LIVE_RELOAD_MOVE_SPEED};
    }
  }

  // Rule 3: Landing Compression window dampens horizontal speed (~0.72x)
  if(!actor.jump&&now<(actor.landRecoveryUntil??0)){
    nextWish={x:nextWish.x*LIVE_LAND_SPEED_DAMPING,z:nextWish.z*LIVE_LAND_SPEED_DAMPING};
  }

  // Rule 1: Airborne Horizontal Momentum Lock
  if(actor.jump){
    if(Math.hypot(actor.airLaunchVx??0,actor.airLaunchVz??0)<.05){
      if(Math.hypot(actor.vx,actor.vz)>=.05){
        actor.airLaunchVx=actor.vx;actor.airLaunchVz=actor.vz;
      }else if(Math.hypot(nextWish.x,nextWish.z)>=.05){
        actor.airLaunchVx=nextWish.x;actor.airLaunchVz=nextWish.z;
      }
    }
    const launch=Math.hypot(actor.airLaunchVx??0,actor.airLaunchVz??0)>=.05
      ?{vx:actor.airLaunchVx!,vz:actor.airLaunchVz!}
      :{vx:actor.vx,vz:actor.vz};
    nextWish=clampAirborneWishVelocity({vx:actor.vx,vz:actor.vz},nextWish,launch);
    nextStance='jump';
  }

  return {wish:nextWish,stance:nextStance,crouchState};
}

export interface LiveJumpState {
  jump: boolean;
  jumpY: number;
  jumpVy: number;
  groundY?: number;
}

export function advanceLiveJump(state: LiveJumpState, dt: number): LiveJumpState {
  const ground = state.groundY ?? 0;
  const support = state.groundY === undefined ? {} : { groundY: ground };
  if (!state.jump && state.jumpY <= ground) return { ...support, jump: false, jumpY: ground, jumpVy: 0 };
  let vy = state.jumpVy - LIVE_JUMP_GRAVITY * dt;
  let y = state.jumpY + vy * dt;
  if (y <= ground) {
    return { ...support, jump: false, jumpY: ground, jumpVy: 0 };
  }
  return { ...support, jump: true, jumpY: y, jumpVy: vy };
}
/** `counterStrafe`: stopping in a fight by tapping the opposite key, much faster than letting go of the keys. */
export interface LiveDuelStrafePlan {
  direction: 1 | -1;
  duration: number;
  settle: number;
  speed: number;
}

/** Use the same intended speed when forecasting a shot and executing the step. */
export function liveDuelStrafeSpeed(weapon: LiveWeapon, range: number, crouch: boolean): number {
  if (crouch) return LIVE_CROUCH_SPEED;
  const category = LIVE_WEAPONS[weapon].category;
  if (category === 'smg' || (category === 'pistol' && weapon !== 'deagle')) return range < 10 ? 3.65 : 3.25;
  if (category === 'sniper' || category === 'heavy') return 2.45;
  return range < 9 ? 2.95 : range < 18 ? 2.70 : 2.35;
}

/**
 * Human-like burst-strafe / micro-step counter-strafing rhythm for duels: replaces metronomic walk-speed
 * L/R toggling with weapon- and range-appropriate lateral burst speed, micro-step duration, occasional
 * same-direction double-steps, and wall-aware side selection.
 */
export function planLiveDuelStrafe(
  weapon: LiveWeapon,
  range: number,
  movementSkill: number,
  prevDirection: 1 | -1,
  crouchStrafe: boolean,
  random: () => number,
  canPositive = true,
  canNegative = true,
  wideSwing = .5,
  sustain = 0,
): LiveDuelStrafePlan {
  const skill = Math.max(0, Math.min(1, movementSkill));
  const info = LIVE_WEAPONS[weapon];
  const category = info.category;
  const r1 = random(), r2 = random(), r3 = random();

  // Wider swings and controlled sprays favour finishing the current line.
  const reverseChance = .72 - .32 * (wideSwing - .5) - .18 * sustain;
  let direction: 1 | -1 = r1 < reverseChance ? (prevDirection === 1 ? -1 : 1) : prevDirection;
  const sideOpen = (dir: 1 | -1) => (dir === 1 ? canPositive : canNegative);
  if (!sideOpen(direction) && sideOpen(direction === 1 ? -1 : 1)) {
    direction = direction === 1 ? -1 : 1;
  }

  const speed = liveDuelStrafeSpeed(weapon, range, crouchStrafe);
  let baseDuration: number;
  let baseSettle: number;
  if (crouchStrafe) {
    baseDuration = .18 + (1 - skill) * .10 + r2 * .05;
    baseSettle = .34 + info.interval;
  } else if (category === 'smg' || (category === 'pistol' && weapon !== 'deagle')) {
    baseDuration = (range < 10 ? .17 : .14) + (1 - skill) * .09 + r2 * .05;
    baseSettle = (range < 10 ? .28 : .36) + info.interval;
  } else if (category === 'sniper' || category === 'heavy') {
    baseDuration = .12 + (1 - skill) * .08 + r2 * .04;
    baseSettle = .48 + info.interval;
  } else {
    // Rifles & Deagle: crisp CS2 burst-strafe at combat lateral speed, tighter micro-steps at range.
    baseDuration = (range < 9 ? .14 : range < 18 ? .12 : .10) + (1 - skill) * .07 + r2 * .04;
    baseSettle = (range < 9 ? .38 : range < 18 ? .46 : .52) + (1 - skill) * .05 + info.interval + r3 * .04;
  }
  const duration = baseDuration * (1 + .55 * (wideSwing - .5) + .32 * sustain);
  return { direction, duration, settle: baseSettle, speed };
}

/**
 * Pure static-geometry corner-tangent steering: if the immediate step toward a waypoint clips a static wall
 * or impassable terrain lip, pick the smallest open tangent deflection (preferring the turn toward `following`).
 * Never inspects teammates or enemies — body blocking remains strictly physical.
 */
export function steerAroundStaticCorner(
  from: FpsPoint,
  target: FpsPoint,
  stepDistance: number,
  isStepClear: (candidate: FpsPoint) => boolean,
  following?: FpsPoint,
): FpsPoint {
  const dx = target.x - from.x, dz = target.z - from.z, dist = Math.hypot(dx, dz);
  if (dist < 1e-6) return { x: 0, z: 0 };
  const ux = dx / dist, uz = dz / dist;
  const probeDist = Math.min(dist, Math.max(.22, stepDistance));
  const direct = { x: from.x + ux * probeDist, z: from.z + uz * probeDist, level: from.level };
  if (isStepClear(direct)) return { x: ux, z: uz };

  // Bias tie-breaking toward the upcoming turn direction so corner rounding feels natural.
  let preferredSign = 1;
  if (following) {
    const fx = following.x - target.x, fz = following.z - target.z;
    const cross = ux * fz - uz * fx;
    if (Math.abs(cross) > 1e-4) preferredSign = cross > 0 ? 1 : -1;
  }
  const angles = [.36, .70, 1.05, 1.35]; // ~21°, 40°, 60°, 77°
  for (const mag of angles) {
    for (const sign of [preferredSign, -preferredSign]) {
      const a = mag * sign, c = Math.cos(a), s = Math.sin(a);
      const rx = ux * c - uz * s, rz = ux * s + uz * c;
      const cand = { x: from.x + rx * probeDist, z: from.z + rz * probeDist, level: from.level };
      if (isStepClear(cand)) return { x: rx, z: rz };
    }
  }
  return { x: ux, z: uz };
}

export interface LivePeekMovementProfile {
  speed: number;
  pause: number;
  reactiveReturn: boolean;
}

/**
 * Dynamic Counter-Strike peek velocity, edge pause, and exposure-reactivity profile.
 * Shoulder, double-pump, fake, and bait peeks jiggle cleanly at running speed with short edge pauses
 * and snap back behind cover on spot instead of slow walk-outs.
 */
export function livePeekMovementProfile(
  style: 'shoulder' | 'crouch-swing' | 'ferrari' | 'double-pump' | 'bait' | 'fake',
  crouchFatigue = 0,
  tradeActive = false,
): LivePeekMovementProfile {
  switch (style) {
    case 'ferrari':
      return { speed: LIVE_RUN_SPEED, pause: tradeActive ? 0.24 : 0.08, reactiveReturn: false };
    case 'crouch-swing':
      return { speed: liveEffectiveCrouchSpeed(crouchFatigue), pause: 0.14, reactiveReturn: false };
    case 'shoulder':
      return { speed: LIVE_RUN_SPEED * 0.94, pause: 0.06, reactiveReturn: true };
    case 'double-pump':
      return { speed: LIVE_RUN_SPEED * 0.92, pause: 0.08, reactiveReturn: true };
    case 'fake':
      return { speed: LIVE_RUN_SPEED * 0.92, pause: 0.07, reactiveReturn: true };
    case 'bait':
      return { speed: LIVE_RUN_SPEED * 0.88, pause: 0.16, reactiveReturn: true };
  }
}

/**
 * Choose a perpendicular sidestep direction relative to `target` using static geometry clearance so
 * teammates clearing a firing lane or wide-swinging step into open space instead of grinding walls.
 */
export function pickClearSidestepDirection(
  from: FpsPoint,
  target: FpsPoint,
  preferredSide: 1 | -1,
  isClear: (candidate: FpsPoint) => boolean,
): { dir: 1 | -1; ux: number; uz: number; clear: boolean } {
  const dx = target.x - from.x;
  const dz = target.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  const baseX = -dz / d;
  const baseZ = dx / d;
  const alt: 1 | -1 = preferredSide === 1 ? -1 : 1;
  for (const probeDist of [1.05, 0.65]) {
    for (const dir of [preferredSide, alt] as const) {
      const cand: FpsPoint = { x: from.x + baseX * dir * probeDist, z: from.z + baseZ * dir * probeDist, level: from.level };
      if (isClear(cand)) return { dir, ux: baseX * dir, uz: baseZ * dir, clear: true };
    }
  }
  return { dir: preferredSide, ux: baseX * preferredSide, uz: baseZ * preferredSide, clear: false };
}

/** Brake on the final approach with room for the player's stop input to arrive. */
export function liveArrivalSpeed(speed: number, distanceLeft: number, control: number): number {
  const brake = 16 + 20 * control;
  const delay = (1 - control) * .1;
  const allowance = brake * delay;
  const limit = Math.sqrt(allowance * allowance + 2 * brake * Math.max(0, distanceLeft - .15)) - allowance;
  return Math.min(speed, Math.max(LIVE_WALK_SPEED, limit));
}

/**
 * Keep full speed around normal corridor curves (`turnCos >= 0.35`, <= ~70 deg) and only bleed
 * speed smoothly ahead of sharp hairpin corners (`turnCos < 0.35`).
 */
export function liveCornerTurnSpeed(baseSpeed: number, turnCos: number, distToCorner: number): number {
  if (turnCos >= 0.35) return baseSpeed;
  const brakeLimit = Math.max(LIVE_WALK_SPEED * 0.85, Math.sqrt(24 * Math.max(0.14, distToCorner - 0.04)));
  return Math.min(baseSpeed, brakeLimit);
}

export function advanceLiveVelocity(current:LiveVelocity,wish:FpsPoint,dt:number,mechanics:number,airborne=false,counterStrafe=false,launch?:LiveVelocity):LiveVelocity {
  const effectiveWish=airborne?clampAirborneWishVelocity(current,wish,launch):wish;
  const dx=effectiveWish.x-current.vx,dz=effectiveWish.z-current.vz,d=Math.hypot(dx,dz);
  const braking=Math.hypot(effectiveWish.x,effectiveWish.z)<.01;
  // Air steering is deliberately weaker than ground acceleration. It lets a jump
  // retain launch momentum while still allowing bounded direction correction.
  const control=Math.max(0,Math.min(1,mechanics));
  const reversing=!airborne&&!braking&&(current.vx*wish.x+current.vz*wish.z)<-.25;
  const acceleration=airborne?(braking?2+control*2:5+control*5)
    :braking?(counterStrafe?34+control*42:16+control*20)
    :reversing?(counterStrafe?28+control*26:24+control*10):24;
  const step=Math.min(d,acceleration*dt);
  return d<1e-8?{vx:effectiveWish.x,vz:effectiveWish.z}:{vx:current.vx+dx/d*step,vz:current.vz+dz/d*step};
}
export function liveShotSpeedLimit(weapon:string,mechanics:number,crouch=false):number {
  const category=LIVE_WEAPONS[weapon as LiveWeapon]?.category;
  if(category==='smg')return 2.45;
  if(weapon==='tec9')return 1.95;
  if(category==='pistol'&&weapon!=='deagle')return crouch?Math.max(1.35,LIVE_CROUCH_SPEED+.05):1.35;
  const base=category==='sniper'?.28+(1-Math.max(0,Math.min(1,mechanics)))*.35:.3+(1-Math.max(0,Math.min(1,mechanics)))*.8;
  return crouch&&category!=='sniper'?Math.max(base,LIVE_CROUCH_SPEED+.05):base;
}

/**
 * Owner, 2026-12-17: CS2-style moving inaccuracy. Up to 34% of run speed a shot is as accurate as standing; above
 * it the weapon's running inaccuracy ramps in linearly and is complete at 95%. Crouch-walking stays under the line.
 */
export function liveMovingInaccuracy(weapon:LiveWeapon,speed:number,crouch=false):number {
  const accurate=LIVE_RUN_SPEED*.34;
  if(crouch&&speed<=LIVE_CROUCH_SPEED+.05)return 0;
  const frac=Math.max(0,Math.min(1,(speed-accurate)/(LIVE_RUN_SPEED*.95-accurate)));
  return (LIVE_MOVE_INACCURACY[weapon]??.1)*frac;
}
export const liveAccuracySettleTime=(crouch:boolean):number=>crouch?.03:.05;

/** Use the same stationary recovery window as ballistic spread before a precision shot. */
export function liveAccurateShotReady(weapon:LiveWeapon,speed:number,airborne:boolean,stillFor:number,crouch:boolean,range:number):boolean {
  const category=LIVE_WEAPONS[weapon].category;
  const precision=category==='rifle'||category==='sniper'||category==='heavy'||weapon==='deagle';
  if(!precision||range<=8)return true;
  // Counter-Strike crouch-walking ("crab-walk" spraying) remains accurate for non-sniper weapons.
  if(crouch&&category!=='sniper'&&!airborne&&speed<=LIVE_CROUCH_SPEED+.05)return true;
  return !airborne&&speed<=.12&&stillFor>=liveAccuracySettleTime(crouch);
}
