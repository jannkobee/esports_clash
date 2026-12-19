import { operativeGaitParams } from './fpsOperativeGait.ts';
import type { LivePlayer, LiveShot } from './fpsLiveActorTypes.ts';
import type { LiveGrenadeKind, LiveThrowStyle } from './fpsLiveGrenades.ts';
import { liveSprayDelta, liveSprayOffset } from './fpsLiveGunplay.ts';
import { LIVE_WEAPONS, liveDrawTime, type LiveEquippedWeapon, type LiveWeapon } from './fpsLiveWeapons.ts';

/**
 * Display-only operative shaping and motion helpers. Nothing here feeds back into the simulation: hitboxes,
 * collision and sight checks are computed from player state in `fpsLiveSimulation.ts`, never from these meshes.
 */

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep01 = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
const pos = (n: number) => Math.max(0, n);

export interface UtilityThrowMotion {
  phase: number;
  cast: number;
  recovery: number;
  released: boolean;
}

/** Read the projectile's release clock when present, including when watching or replaying a throw. */
export function utilityThrowMotion(time: number, startedAt: number | undefined, kind?: LiveGrenadeKind, releaseAt?: number): UtilityThrowMotion | undefined {
  if (startedAt === undefined || time < startedAt || time > startedAt + .65) return undefined;
  const release = releaseAt ?? startedAt + (kind === 'flash' || kind === 'he' ? .12 : .20);
  return {
    phase: (time - startedAt) / .65,
    cast: smoothstep01((time - startedAt) / Math.max(.001, release - startedAt)),
    recovery: smoothstep01((time - release) / Math.max(.001, startedAt + .65 - release)),
    released: time >= release,
  };
}

export function utilityThrowArc(style?: LiveThrowStyle): 'underhand' | 'medium' | 'overhand' {
  return style === 'underhand' || style === 'medium' ? style : 'overhand';
}

/** Coil before extension, drive through the release, then swing across the body and recover. */
export function utilityOverhandMotion({ cast, recovery }: UtilityThrowMotion) {
  return {
    coil: smoothstep01(cast / .32) * (1 - smoothstep01((cast - .32) / .68)),
    drive: smoothstep01((cast - .29) / .71) * (1 - recovery),
    follow: smoothstep01(recovery / .24) * (1 - smoothstep01((recovery - .30) / .70)),
  };
}

export const GRENADE_RING_PULL_X = -.080;

export interface UtilityPinPull {
  reach: number;
  brace: number;
  pull: number;
  kick: number;
  removed: boolean;
}

/** A pose inside the existing arming window. The pulling hand pauses under load before the ring gives. */
export function utilityPinPull(
  player: Pick<LivePlayer, 'equipped' | 'weaponReady' | 'utilityPrep' | 'throwAt' | 'throwKind'>,
  time: number,
  startedAt: number,
): UtilityPinPull | undefined {
  const { equipped, utilityPrep: prep, throwAt, throwKind } = player;
  let progress: number;
  if (prep?.kind === equipped) {
    if (prep.phase !== 'pin' && prep.phase !== 'ready') return undefined;
    // The preparation snapshot advertises the ready time plus its visual release lead.
    progress = prep.phase === 'ready' ? 1 : (time - startedAt) / Math.max(.08, prep.releaseAt - .20 - startedAt);
  } else if (throwAt !== undefined && throwKind === equipped) {
    progress = time >= throwAt ? 1 : 0;
  } else return undefined;
  const pull = smoothstep01((progress - .62) / .14);
  return {
    reach: smoothstep01(progress / .36) * (1 - smoothstep01((progress - .78) / .20)),
    brace: smoothstep01((progress - .36) / .22) * (1 - pull),
    pull,
    kick: pull * (1 - smoothstep01((progress - .77) / .21)),
    removed: progress >= .83,
  };
}

/** Wrap an angle in radians to (-PI, PI]. */
export const wrapOperativeAngle = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Anatomical torso twist threshold before standing turn-in-place footwork pivots the pelvis (~33 deg). */
export const OPERATIVE_TORSO_TWIST_LIMIT = 0.58;
/** Maximum waist twist angle while moving diagonally/strafing (~39 deg). */
export const OPERATIVE_MOVE_TWIST_LIMIT = 0.68;


/**
 * A successful linked hop can land and launch between display snapshots.
 * Only a downward-to-upward reversal near the floor counts as another contact.
 */
export function operativeLandingSpeed(
  wasAirborne: boolean, airborne: boolean, height: number, descent: number, verticalSpeed: number,
): number {
  if (!wasAirborne || descent >= 0) return 0;
  if (airborne && (height > .42 || descent > -1 || verticalSpeed < .8)) return 0;
  return Math.min(6, -descent);
}

export interface ViewmodelMotionState {
  initialized: boolean;
  x: number; z: number; yaw: number; pitch: number; jumpY: number;
  /** Stride position, advanced by distance walked: the bob lands with the feet. */
  phase: number;
  move: number; run: number; side: number; ahead: number; calm: number;
  lagYaw: number; lagPitch: number;
  dip: number; dipVel: number; air: number; wasAirborne: boolean; fall: number;
}
export interface ViewmodelMotionInput {
  dt: number; time: number;
  x: number; z: number; yaw: number; pitch: number; speed: number;
  jumpY: number; groundY: number;
  jump?: boolean;
  jumpVy?: number;
  crouch: boolean; scoped: number; sinceShot: number; busy: boolean;
  /** Cycle position of the operative's own feet (0 is a left footfall), when that operative is being drawn. */
  stridePhase?: number;
}
/** Camera-space offsets of the first-person arms and weapon. The camera and the crosshair never move with them. */
export interface ViewmodelMotion { right: number; up: number; forward: number; pitch: number; yaw: number; roll: number }

export const createViewmodelMotion = (): ViewmodelMotionState => ({
  initialized: false, x: 0, z: 0, yaw: 0, pitch: 0, jumpY: 0, phase: 0, move: 0, run: 0, side: 0, ahead: 0, calm: 1,
  lagYaw: 0, lagPitch: 0, dip: 0, dipVel: 0, air: 0, wasAirborne: false, fall: 0,
});

/**
 * Weapon bob, strafe lean, turn lag, jump lag and landing dip. The owner asked for a strong bob (2026-11-29), found it
 * overdramatic and had it cut to about 40% (2026-11-30). It is display only and keeps time with the skinned operative's
 * steps, so a footfall seen in third person is the same one.
 */
export function stepViewmodelMotion(s: ViewmodelMotionState, i: ViewmodelMotionInput): ViewmodelMotion {
  const dx = i.x - s.x, dz = i.z - s.z, travel = Math.hypot(dx, dz);
  if (!s.initialized || travel > 1.5) {
    Object.assign(s, createViewmodelMotion(), { initialized: true, x: i.x, z: i.z, yaw: i.yaw, pitch: i.pitch, jumpY: i.jumpY });
    return { right: 0, up: 0, forward: 0, pitch: 0, yaw: 0, roll: 0 };
  }
  const dt = Math.max(0, Math.min(.1, i.dt));
  const follow = (rate: number) => 1 - Math.exp(-dt * rate);
  const airborne = !!i.jump || i.jumpY - i.groundY > .06;
  const sin = Math.sin(i.yaw), cos = Math.cos(i.yaw);
  const ahead = dt > 0 ? (dx * sin + dz * cos) / dt : 0, side = dt > 0 ? (dx * cos - dz * sin) / dt : 0;
  if (dt > 0) {
    s.ahead = mix(s.ahead, clamp(ahead, -5, 5), follow(11));
    s.side = mix(s.side, clamp(side, -5, 5), follow(11));
  }
  const speed = Math.hypot(s.ahead, s.side);
  if (i.stridePhase !== undefined) s.phase = i.stridePhase;
  else if (travel > 1e-6 && !airborne) s.phase += travel / operativeGaitParams(Math.max(i.speed, .4), i.crouch ? 1 : 0, speed > .05 ? s.ahead / speed : 1, speed > .05 ? s.side / speed : 0).stride;
  s.move = mix(s.move, airborne ? .12 : smoothstep01((i.speed - .2) / 1.9), follow(9));
  s.run = mix(s.run, smoothstep01((i.speed - 1.7) / 2.1) * (i.crouch ? 0 : 1), follow(7));
  // Aiming down a scope, firing and handling the weapon all steady the arms.
  const calm = (1 - .88 * i.scoped) * (i.sinceShot >= 0 && i.sinceShot < .32 ? .32 : 1) * (i.busy ? .6 : 1) * (i.crouch ? .65 : 1);
  s.calm = mix(s.calm, calm, follow(calm < s.calm ? 22 : 6));

  // Turn lag: the weapon trails a turn and catches up.
  s.lagYaw += wrapOperativeAngle(i.yaw - s.yaw);
  s.lagPitch += i.pitch - s.pitch;
  s.lagYaw = clamp(s.lagYaw * Math.exp(-dt * 11), -.20, .20);
  s.lagPitch = clamp(s.lagPitch * Math.exp(-dt * 12), -.15, .15);

  // Jump lag and landing dip on a damped spring.
  const rise = i.jumpVy ?? (dt > 0 ? (i.jumpY - s.jumpY) / dt : 0);
  const impact = operativeLandingSpeed(s.wasAirborne, airborne, i.jumpY - i.groundY, s.fall, rise);
  if (impact > 0) {
    s.dipVel -= Math.min(.95, .12 + impact * .15) * (airborne ? .62 : 1);
    s.fall = 0;
  }
  s.fall = airborne ? Math.min(s.fall, rise) : 0;
  s.air = mix(s.air, airborne ? clamp(-rise * .0085, -.034, .030) : 0, follow(10));
  for (let left = dt; left > 1e-6;) {
    const step = Math.min(left, 1 / 240);
    s.dipVel += (-190 * s.dip - 17 * s.dipVel) * step;
    s.dip += s.dipVel * step;
    left -= step;
  }
  s.wasAirborne = airborne;
  s.x = i.x; s.z = i.z; s.yaw = i.yaw; s.pitch = i.pitch; s.jumpY = i.jumpY;

  const a = s.move * s.calm, turn = s.phase * Math.PI * 2, run = s.run;
  const swing = Math.sin(turn), step2 = turn * 2 - .55;
  const breath = (1 - s.move) * s.calm, t = i.time;
  return {
    right: swing * mix(.0050, .0086, run) * a - s.side * .0013 * s.calm - s.lagYaw * .042 * s.calm + Math.sin(t * 1.1) * .0006 * breath,
    up: (-Math.cos(step2) * mix(.0032, .0060, run) - mix(.002, .004, run)) * a + s.dip * .55 + s.air * .5 * s.calm - s.lagPitch * .030 * s.calm + Math.sin(t * 1.9) * .0010 * breath,
    forward: (Math.sin(step2) * mix(.0014, .0030, run) - mix(.003, .008, run)) * a - s.ahead * .0006 * s.calm + s.dip * .14,
    pitch: (Math.sin(step2 + .4) * mix(.0036, .0076, run) + mix(.002, .008, run)) * a - s.dip * .70 + s.lagPitch * .22 * s.calm + s.air * .55 * s.calm + Math.sin(t * 1.9 + .6) * .0014 * breath,
    yaw: (Math.cos(turn) * mix(.0048, .0096, run)) * a - s.lagYaw * .20 * s.calm,
    roll: (swing * mix(.0080, .0160, run)) * a + s.side * .0060 * s.calm + s.lagYaw * .15 * s.calm + s.dip * .14,
  };
}

export interface OperativeLowerBodyState {
  initialized: boolean;
  feetYaw: number;
  turnStepPhase: number;
  turnStepDir: number;
  turnStepWeight: number;
}

export interface OperativeLowerBodyResult {
  feetYaw: number;
  torsoTwist: number;
  turnLeftHip: number;
  turnRightHip: number;
  turnLeftKnee: number;
  turnRightKnee: number;
  turnLeftSpread: number;
  turnRightSpread: number;
  turnStepActive: boolean;
}

/**
 * CS2-style upper/lower body yaw separation and turn-in-place footwork (display-only).
 * - Standing/holding: pelvis and feet lag naturally behind `aimYaw` up to `OPERATIVE_TORSO_TWIST_LIMIT` (~33°),
 *   then smoothly pivot into alignment with an alternating turn-in-place knee lift.
 * - Moving: pelvis smoothly orients toward the grounded travel heading (clamped within waist twist limits
 *   and smoothly mirrored when backpedaling) so the upper body counter-rotates cleanly onto `aimYaw`.
 */
export function stepOperativeLowerBody(
  state: OperativeLowerBodyState,
  aimYaw: number,
  travelDx: number,
  travelDz: number,
  speed: number,
  airborne: boolean,
  crouch: number,
  dt: number,
  teleported = false,
): OperativeLowerBodyResult {
  if (!state.initialized || teleported) {
    state.initialized = true;
    state.feetYaw = aimYaw;
    state.turnStepPhase = 0;
    state.turnStepDir = 0;
    state.turnStepWeight = 0;
    return {
      feetYaw: aimYaw,
      torsoTwist: 0,
      turnLeftHip: 0,
      turnRightHip: 0,
      turnLeftKnee: 0,
      turnRightKnee: 0,
      turnLeftSpread: 0,
      turnRightSpread: 0,
      turnStepActive: false,
    };
  }

  const travel = Math.hypot(travelDx, travelDz);
  const moving = !airborne && speed > .22 && travel > 1e-5;

  if (airborne) {
    const airAlign = 1 - Math.exp(-dt * 8);
    state.feetYaw = wrapOperativeAngle(state.feetYaw + wrapOperativeAngle(aimYaw - state.feetYaw) * airAlign);
    state.turnStepWeight *= Math.exp(-dt * 14);
  } else if (moving) {
    const moveYaw = Math.atan2(travelDx, travelDz);
    const relMove = wrapOperativeAngle(moveYaw - aimYaw);
    const moveFwd = Math.cos(relMove);
    const fwdOffset = clamp(relMove, -OPERATIVE_MOVE_TWIST_LIMIT, OPERATIVE_MOVE_TWIST_LIMIT);
    const backOffset = clamp(wrapOperativeAngle(relMove + Math.PI) * .65, -OPERATIVE_MOVE_TWIST_LIMIT * .8, OPERATIVE_MOVE_TWIST_LIMIT * .8);
    // Keep pelvis oriented along forward & lateral movement (0..99°); blend smoothly to mirrored stance when backpedaling.
    const fwdBlend = smoothstep01((moveFwd + .55) / .40);
    const desiredOffset = mix(backOffset, fwdOffset, fwdBlend);
    const targetFeetYaw = wrapOperativeAngle(aimYaw + desiredOffset);
    const moveFactor = clamp01((speed - .15) / .65);
    const follow = 1 - Math.exp(-dt * (11 * moveFactor));
    state.feetYaw = wrapOperativeAngle(state.feetYaw + wrapOperativeAngle(targetFeetYaw - state.feetYaw) * follow);
    state.turnStepWeight *= Math.exp(-dt * 14);
  } else {
    let twist = wrapOperativeAngle(aimYaw - state.feetYaw);
    const absTwist = Math.abs(twist);
    const maxAllowedTwist = OPERATIVE_TORSO_TWIST_LIMIT + .14;
    if (absTwist > OPERATIVE_TORSO_TWIST_LIMIT) {
      // Exceeded comfortable torso twist: initiate/continue turn-in-place pivot step.
      state.turnStepDir = twist >= 0 ? 1 : -1;
      state.turnStepWeight = mix(state.turnStepWeight, 1, 1 - Math.exp(-dt * 16));
      if (absTwist > maxAllowedTwist) {
        state.feetYaw = wrapOperativeAngle(aimYaw - Math.sign(twist) * maxAllowedTwist);
        twist = wrapOperativeAngle(aimYaw - state.feetYaw);
      }
      const prevFeet = state.feetYaw;
      const pivotBlend = 1 - Math.exp(-dt * 9.5);
      state.feetYaw = wrapOperativeAngle(state.feetYaw + twist * pivotBlend);
      const yawDelta = Math.abs(wrapOperativeAngle(state.feetYaw - prevFeet));
      state.turnStepPhase += yawDelta * 3.0 + dt * 4.5;
    } else if (state.turnStepWeight > .08) {
      // Smoothly finish a running pivot step into comfortable alignment.
      const prevFeet = state.feetYaw;
      const settleBlend = 1 - Math.exp(-dt * 8.5);
      state.feetYaw = wrapOperativeAngle(state.feetYaw + twist * settleBlend);
      const yawDelta = Math.abs(wrapOperativeAngle(state.feetYaw - prevFeet));
      state.turnStepPhase += yawDelta * 2.6 + dt * 3.0;
      const remTwist = Math.abs(wrapOperativeAngle(aimYaw - state.feetYaw));
      if (remTwist < .05) {
        state.turnStepWeight *= Math.exp(-dt * 14);
      } else {
        state.turnStepWeight *= Math.exp(-dt * 3.5);
      }
    } else {
      // Standing/holding within anatomical torso twist: feet stay planted!
      state.turnStepWeight *= Math.exp(-dt * 14);
      if (state.turnStepWeight < 1e-4) state.turnStepWeight = 0;
    }
  }

  const torsoTwist = wrapOperativeAngle(aimYaw - state.feetYaw);
  const crouchScale = 1 - crouch * .55;
  const activeWeight = state.turnStepWeight * crouchScale;
  const leftLift = Math.max(0, Math.sin(state.turnStepPhase)) * activeWeight;
  const rightLift = Math.max(0, -Math.sin(state.turnStepPhase)) * activeWeight;

  return {
    feetYaw: state.feetYaw,
    torsoTwist,
    turnLeftHip: -.15 * leftLift,
    turnRightHip: -.15 * rightLift,
    turnLeftKnee: .30 * leftLift,
    turnRightKnee: .30 * rightLift,
    turnLeftSpread: -.055 * leftLift,
    turnRightSpread: .055 * rightLift,
    turnStepActive: state.turnStepWeight > .08,
  };
}

export interface OperativeVelocityInertiaState {
  initialized: boolean;
  velFastX: number;
  velFastZ: number;
  velSlowX: number;
  velSlowZ: number;
  lastGroundY: number;
  slopeGrade: number;
}

export interface OperativeVelocityInertiaResult {
  /** Normalized forward acceleration (-1 braking/counter-strafe stop .. +1 sprint takeoff). */
  accelFwd: number;
  /** Normalized lateral acceleration (-1 reversing left .. +1 reversing right). */
  accelLat: number;
  /** Smoothed vertical slope grade rise/run (+ ascending stairs/ramp, - descending). */
  slopeGrade: number;
}

/**
 * Display-only horizontal acceleration inertia and stair/ramp slope tracker.
 * Uses a two-stage exponential velocity filter `(velFast - velSlow) * k` so acceleration lean,
 * counter-strafe braking pitch, and strafe-reversal weight shift are immune to `1/dt` jitter
 * and match consistently across 30 / 60 / 144 Hz refresh rates.
 */
export function stepOperativeVelocityInertia(
  state: OperativeVelocityInertiaState,
  aimYaw: number,
  travelDx: number,
  travelDz: number,
  groundY: number,
  airborne: boolean,
  dt: number,
  teleported = false,
): OperativeVelocityInertiaResult {
  if (!state.initialized || teleported) {
    state.initialized = true;
    state.velFastX = 0;
    state.velFastZ = 0;
    state.velSlowX = 0;
    state.velSlowZ = 0;
    state.lastGroundY = groundY;
    state.slopeGrade = 0;
    return { accelFwd: 0, accelLat: 0, slopeGrade: 0 };
  }

  let rawVx = travelDx / dt;
  let rawVz = travelDz / dt;
  const rawMag = Math.hypot(rawVx, rawVz);
  if (rawMag > 6) {
    rawVx = (rawVx / rawMag) * 6;
    rawVz = (rawVz / rawMag) * 6;
  }
  const fastAlpha = 1 - Math.exp(-dt * 20);
  const slowAlpha = 1 - Math.exp(-dt * 8);
  state.velFastX = mix(state.velFastX, airborne ? 0 : rawVx, fastAlpha);
  state.velFastZ = mix(state.velFastZ, airborne ? 0 : rawVz, fastAlpha);
  state.velSlowX = mix(state.velSlowX, airborne ? 0 : rawVx, slowAlpha);
  state.velSlowZ = mix(state.velSlowZ, airborne ? 0 : rawVz, slowAlpha);

  const ax = (state.velFastX - state.velSlowX) * 7.5;
  const az = (state.velFastZ - state.velSlowZ) * 7.5;
  const sinY = Math.sin(aimYaw), cosY = Math.cos(aimYaw);
  const accelFwd = clamp((ax * sinY + az * cosY) / 10, -1, 1);
  const accelLat = clamp((ax * cosY - az * sinY) / 10, -1, 1);

  const travel = Math.hypot(travelDx, travelDz);
  if (!airborne && travel > 1e-4) {
    const rawGrade = clamp((groundY - state.lastGroundY) / Math.max(.02, travel), -.9, .9);
    state.slopeGrade = mix(state.slopeGrade, rawGrade, 1 - Math.exp(-dt * 12));
  } else {
    state.slopeGrade *= Math.exp(-dt * 10);
  }
  state.lastGroundY = groundY;

  return { accelFwd, accelLat, slopeGrade: state.slopeGrade };
}

export interface OperativeGaitPose {
  leftHip: number; rightHip: number; leftKnee: number; rightKnee: number;
  leftSpread: number; rightSpread: number; pelvisRoll: number;
  /** Subtle vertical pelvis compression on heel-strike / lift on toe-off (applied to pelvis/legs, never gun height). */
  pelvisBob: number;
}

/**
 * Gait from the travel-driven stride phase. The thigh moves at a near-constant rate through stance (so the
 * planted foot does not skate) and swings forward with a tucked knee; jogging tucks more than walking.
 * Strafing alternates a lead-leg step out with a trailing close-in instead of scissoring forward.
 * `slopeGrade` (> 0 climbing stairs/ramps, < 0 descending) adapts knee lift and stance shock absorption.
 */
export function operativeGaitPose(
  phase: number,
  walkAmount: number,
  runAmount: number,
  crouch: number,
  lateral: number,
  forward = 1,
  slopeGrade = 0,
): OperativeGaitPose {
  const shuffle = clamp01(Math.abs(lateral));
  const sagittal = walkAmount * (1 - crouch * .45) * (1 - shuffle * .72);
  const climb = pos(slopeGrade);
  const descend = pos(-slopeGrade);
  const hipAmp = .48 * sagittal * (1 - descend * .20);
  const leg = (p: number) => {
    const s = Math.sin(p), tri = (2 / Math.PI) * Math.asin(Math.max(-1, Math.min(1, s)));
    // Slight toe-off extension accent on trailing stance + forward lift when climbing stairs.
    const swing = Math.max(0, -Math.cos(p + .3));
    const toeOff = Math.pow(Math.max(0, Math.sin(p - .25)), 2) * .045 * sagittal * forward;
    const stairLift = -.18 * climb * Math.pow(swing, 1.2) * sagittal;
    const hip = hipAmp * (s * .55 + tri * .45) * forward + toeOff + stairLift;
    // Positive hip = foot behind. Swing (thigh travelling forward) is where cos < 0; the knee tucks most
    // just after toe-off, then extends for heel strike and takes a loading flex in early stance.
    const tuck = (.5 + runAmount * .6 + climb * .42) * Math.pow(swing, 1.35);
    const loading = (.11 + descend * .22) * Math.pow(Math.max(0, -Math.sin(p - .4)), 3) * (1 - runAmount * .35);
    return { hip, knee: sagittal * (tuck + loading + .04 + climb * .08) };
  };
  const left = leg(phase), right = leg(phase + Math.PI);
  const open = .5 + .5 * Math.sin(phase);
  const dir = lateral >= 0 ? 1 : -1, side = shuffle * walkAmount * (1 - crouch * .5);
  const lead = .2 * open * side, close = .12 * (1 - open) * side;
  // Double-frequency grounded weight dip at each heel strike (-cos(2*phase) dips twice per stride cycle).
  const pelvisBob = -Math.abs(Math.sin(phase)) * (.016 + runAmount * .014 + descend * .012) * walkAmount * (1 - crouch * .55);
  return {
    leftHip: left.hip, rightHip: right.hip, leftKnee: left.knee, rightKnee: right.knee,
    leftSpread: dir > 0 ? close : -lead, rightSpread: dir > 0 ? lead : -close,
    pelvisRoll: .012 * Math.sin(phase) * walkAmount * (1 - shuffle) * (1 - crouch * .6),
    pelvisBob,
  };
}

/** How each kind of item comes into the hands in third person. */
export type OperativeDrawKind = 'long' | 'pistol' | 'knife' | 'grenade' | 'bomb';
export const operativeDrawKind = (item: LiveEquippedWeapon, pistol: boolean): OperativeDrawKind =>
  item === 'knife' ? 'knife' : item === 'bomb' ? 'bomb' : item === 'flash' || item === 'smoke' || item === 'he' || item === 'incendiary' ? 'grenade' : pistol ? 'pistol' : 'long';
/**
 * Third-person draw pose over the whole draw, from the simulation's own clock: 1 = where the item starts (sling, holster,
 * sheath, pouch or backpack), 0 = ready. The item is usable in the frame the pose reaches 0.
 */
export function operativeDrawPose(weaponReady: number, item: LiveEquippedWeapon, pistol: boolean): {drop: number; out: number; back: number; cant: number; tilt: number; yaw: number; progress: number} {
  const k = clamp01(weaponReady / Math.max(.05, liveDrawTime(item))), s = k * k * (3 - 2 * k);
  // The last part of a long gun's draw is the mount into the shoulder: it rises late, so most of the time is visible.
  const late = Math.pow(s, .7);
  switch (operativeDrawKind(item, pistol)) {
    case 'pistol': return {drop: .16 * s, out: .035 * s, back: .06 * s, cant: .25 * s, tilt: .2 * s, yaw: .1 * s, progress: k};
    case 'knife': return {drop: .14 * s, out: -.02 * s, back: .10 * s, cant: 1.1 * Math.sin(Math.PI * s), tilt: -.55 * s, yaw: .2 * s, progress: k};
    case 'grenade': return {drop: .18 * s, out: -.04 * s, back: .08 * s, cant: .3 * s, tilt: .35 * s, yaw: -.15 * s, progress: k};
    case 'bomb': return {drop: .24 * s, out: .06 * s, back: .14 * s, cant: .35 * s, tilt: .45 * s, yaw: .3 * s, progress: k};
    default: return {drop: .13 * late, out: .04 * late, back: .07 * late, cant: .5 * late, tilt: 0, yaw: .32 * late, progress: k};
  }
}

export interface LiveViewmodelKick {
  push: number;
  pitch: number;
  roll: number;
  yawKick: number;
  decay: number;
  chatter: number;
  slideTravel: number;
}

const RECOIL_POSE_SECONDS = .17;

export type FiringShot = Pick<LiveShot, 'actorId' | 'weapon' | 'time' | 'sprayIndex'>;

/** A scrub-safe loop for the model viewer. Pose only, without inventing hits or tracers. */
export function previewFiringShots(player: LivePlayer, started: number, time: number): FiringShot[] {
  const { interval, magazine } = LIVE_WEAPONS[player.weapon];
  const shots: FiringShot[] = [];
  if (player.equipped !== player.weapon || interval <= 0) return shots;
  const last = Math.floor((time - started) / interval);
  const first = Math.max(0, Math.ceil((time - started - RECOIL_POSE_SECONDS) / interval));
  for (let i = first; i <= last; i++) {
    shots.push({ actorId: player.id, weapon: player.weapon, time: started + i * interval, sprayIndex: i % magazine });
  }
  return shots;
}

// The receiver moves back before the muzzle rises. Ease both ends of the return
// so an impulse can leave the snapshot history without a visible discontinuity.
function impulse(age: number, peak: number, decay: number): number {
  if (age <= peak) return smoothstep01(age / peak);
  const elapsed = age - peak;
  const settle = 1 - smoothstep01((age - .105) / (RECOIL_POSE_SECONDS - .105));
  return settle * Math.exp(-decay * elapsed * smoothstep01(elapsed / .018));
}

function limitKick(value: number): number {
  return value > 1 ? 1 + .45 * Math.tanh((value - 1) / .45) : value;
}

/** Superimpose actual shots on the display clock. Camera aim already includes the shooter's compensation. */
export function liveFiringPose(
  player: Pick<LivePlayer, 'id' | 'equipped' | 'lastShot' | 'crouch' | 'sprayIndex'>,
  time: number,
  kick: LiveViewmodelKick,
  shots?: readonly FiringShot[],
): { forward: number; lift: number; lateral: number; vibration: number } {
  let forward = 0, lift = 0, lateral = 0, vibration = 0;
  const peak = .011 + kick.push * .16;
  const add = (shotAt: number, index: number) => {
    const age = time - shotAt;
    if (age <= 0 || age >= RECOIL_POSE_SECONDS) return;
    const weapon = player.equipped as LiveWeapon;
    const offset = liveSprayOffset(weapon, index);
    const step = liveSprayDelta(weapon, index + 1);
    const push = impulse(age, peak, kick.decay);
    const rise = impulse(age, peak + .009, kick.decay);
    // A small sustained climb under the individual kicks, with a bounded turn
    // into the next pattern step. Never add the ballistic angle to the camera.
    const climb = clamp01(offset.pitch / .095);
    const turn = Math.tanh(offset.yaw * 30 + step.yaw * 78);
    forward += push;
    lift += rise * (1 + .22 * climb);
    lateral += rise * (.16 + .83 * turn);
    vibration += push * Math.sin(age * 145) * Math.exp(-age * 15);
  };
  if (shots === undefined) add(player.lastShot, Math.max(0, (player.sprayIndex ?? 1) - 1));
  else {
    for (const shot of shots) {
      if (shot.actorId === player.id && shot.weapon === player.equipped) add(shot.time, shot.sprayIndex ?? 0);
    }
  }
  const stance = player.crouch ? .85 : 1;
  const gain = lift > 1 ? limitKick(lift) / lift : 1;
  return { forward: limitKick(forward) * stance, lift: lift * gain * stance,
    lateral: lateral * gain * stance, vibration: vibration * gain * stance };
}

const kickCache = new Map<string, LiveViewmodelKick>();
/**
 * Visual kick and mechanical recoil signature per weapon, derived from weapon class and spray pattern so
 * first-person and third-person viewmodels punch authentically (AWP/Shotgun > Deagle > AK > M4A1-S > SMG).
 */
export function liveViewmodelKick(weapon: LiveEquippedWeapon): LiveViewmodelKick {
  const cached = kickCache.get(weapon);
  if (cached) return cached;
  let result: LiveViewmodelKick = {push: .02, pitch: .02, roll: .03, yawKick: .012, decay: 24, chatter: .006, slideTravel: 0};
  if (Object.hasOwn(LIVE_WEAPONS, weapon)) {
    const w = weapon as LiveWeapon;
    const cat = LIVE_WEAPONS[w].category;
    const step = Math.max(liveSprayOffset(w, 1).pitch, liveSprayOffset(w, 4).pitch - liveSprayOffset(w, 3).pitch);
    if (cat === 'sniper') {
      const heavy = w === 'sniper';
      result = {push: heavy ? .078 : .056, pitch: heavy ? .125 : .085, roll: heavy ? .08 : .055, yawKick: .025, decay: heavy ? 13 : 16, chatter: 0, slideTravel: 0};
    } else if (cat === 'shotgun') {
      result = w === 'mag7'
        ? {push: .072, pitch: .115, roll: .082, yawKick: .029, decay: 15, chatter: 0, slideTravel: 0}
        : {push: .082, pitch: .13, roll: .095, yawKick: .032, decay: 12, chatter: 0, slideTravel: 0};
    } else if (w === 'deagle') {
      result = {push: .068, pitch: .14, roll: .11, yawKick: .036, decay: 15, chatter: .008, slideTravel: .036};
    } else if (cat === 'pistol') {
      const auto = w === 'cz75' || w === 'tec9';
      const suppressed = w === 'usp_s';
      result = {
        push: Math.min(.042, .016 + step * 1.1),
        pitch: Math.min(.06, .018 + step * (suppressed ? 1.15 : 1.45)),
        roll: suppressed ? .026 : auto ? .046 : .036,
        yawKick: auto ? .018 : .011,
        decay: suppressed ? 29 : w === 'cz75' ? 31 : 26,
        chatter: auto ? .012 : .004,
        slideTravel: suppressed ? .025 : w === 'cz75' ? .027 : .03,
      };
    } else if (w === 'negev') {
      result = {push: .042, pitch: .054, roll: .058, yawKick: .03, decay: 22, chatter: .022, slideTravel: 0};
    } else if (cat === 'smg') {
      result = {push: Math.min(.032, .014 + step * .9), pitch: Math.min(.04, .015 + step * 1.3), roll: .032, yawKick: .018, decay: 32, chatter: .011, slideTravel: 0};
    } else {
      const suppressed = w === 'm4a1_s' || w === 'budget_ct';
      const heavyRifle = w === 'ak47' || w === 'rifle';
      result = {
        push: Math.min(.06, (heavyRifle ? .032 : suppressed ? .02 : .026) + step * 1.25),
        pitch: Math.min(.09, (heavyRifle ? .042 : suppressed ? .024 : .032) + step * 1.85),
        roll: heavyRifle ? .068 : suppressed ? .036 : .052,
        yawKick: heavyRifle ? .028 : suppressed ? .015 : .021,
        decay: heavyRifle ? 19 : suppressed ? 25 : 22,
        chatter: heavyRifle ? .015 : suppressed ? .008 : .011,
        slideTravel: 0,
      };
    }
  }
  kickCache.set(weapon, result);
  return result;
}
