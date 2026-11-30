import { operativeGaitParams } from './fpsOperativeGait.ts';
import { Mesh, Vector3, VertexBuffer, VertexData, type TransformNode } from '@babylonjs/core';
import { liveSprayOffset } from './fpsLiveGunplay.ts';
import { LIVE_WEAPONS, type LiveEquippedWeapon, type LiveWeapon } from './fpsLiveWeapons.ts';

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

/** Wrap an angle in radians to (-PI, PI]. */
export const wrapOperativeAngle = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Anatomical torso twist threshold before standing turn-in-place footwork pivots the pelvis (~33 deg). */
export const OPERATIVE_TORSO_TWIST_LIMIT = 0.58;
/** Maximum waist twist angle while moving diagonally/strafing (~39 deg). */
export const OPERATIVE_MOVE_TWIST_LIMIT = 0.68;
const bump = (t: number, centre: number, width: number) => {
  const u = (t - centre) / Math.max(1e-4, width);
  return Math.abs(u) >= 1 ? 0 : (1 - u * u) * (1 - u * u);
};

/** Anatomical profile along a segment, t = 0 at its bottom and 1 at its top. */
export interface OperativeSegmentProfile {
  /** Width multiplier (x). */ width: (t: number) => number;
  /** Depth multiplier (z). */ depth: (t: number) => number;
  /** Forward (+z) offset in metres before mesh scaling. */ forward?: (t: number) => number;
  /** Lateral shift in metres before mesh scaling (multiplied by `side`). */ lateral?: (t: number) => number;
  /**
   * 3D cross-sectional asymmetry along normalized radial directions: `nx` is outer/lateral
   * (`+1`) vs inner/medial (`-1`) once multiplied by `side`; `nz` is anterior (`+1`) vs posterior (`-1`).
   */
  harmonic?: (t: number, nx: number, nz: number) => { rx?: number; rz?: number; dy?: number };
}

export const OPERATIVE_SEGMENT_PROFILES = {
  /** Athletic 3D human torso: sculpted pecs, sternal dip, obliques, lats/scapulae, spinal furrow & waist taper. */
  torso: {
    width: (t: number) =>
      .92 + .125 * bump(t, .68, .40) - .065 * bump(t, .29, .18) - .07 * clamp01((t - .90) / .10) + .045 * bump(t, .09, .14),
    depth: (t: number) =>
      .88 + .175 * bump(t, .64, .38) - .07 * bump(t, .28, .18) - .06 * clamp01((t - .92) / .08),
    forward: (t: number) => .014 * bump(t, .64, .28) - .007 * bump(t, .22, .18) - .004 * bump(t, .88, .16),
    harmonic: (t, nx, nz) => {
      const front = pos(nz), back = pos(-nz), absX = Math.abs(nx);
      // Pectoralis major swell on upper-front chest with subtle central sternum valley & costal/oblique taper below
      const pec = bump(t, .68, .18) * front * (1 - .08 * bump(absX, 0, .28)) * .115;
      const absContour = bump(t, .41, .19) * front * (1 - .04 * bump(absX, 0, .22)) * .05;
      const beltTuck = -.035 * bump(t, .22, .09);
      // Posterior scapula/latissimus volume + midline erector spinae furrow + gluteal tie-in
      const lats = bump(t, .70, .22) * back * bump(absX, .50, .44) * .11;
      const spineFurrow = -bump(t, .58, .34) * back * bump(absX, 0, .28) * .085;
      const glutes = bump(t, .10, .13) * back * bump(absX, .44, .44) * .095;
      const serratus = bump(t, .72, .24) * bump(absX, .85, .30) * .055;
      return {
        rx: 1 + lats * .45 + serratus + beltTuck * .7,
        rz: 1 + pec + absContour + lats * .65 + spineFurrow + glutes + beltTuck,
      };
    },
  },
  /** Asymmetric 3D thigh: rectus femoris, sweeping vastus lateralis, teardrop vastus medialis & hamstring curve. */
  thigh: {
    width: (t: number) => .92 + .115 * bump(t, .62, .44) - .04 * bump(t, .12, .10),
    depth: (t: number) => .90 + .135 * bump(t, .58, .42) - .03 * bump(t, .11, .09),
    forward: (t: number) => .009 * bump(t, .56, .38),
    harmonic: (t, nx, nz) => {
      const front = pos(nz), back = pos(-nz), outer = pos(nx), inner = pos(-nx);
      const rectus = front * bump(t, .55, .38) * .105;
      const vastusLat = outer * bump(t, .56, .34) * .095;
      const vastusMed = inner * clamp01((nz + .35) / 1.35) * bump(t, .32, .22) * .085;
      const hamstring = back * bump(t, .70, .28) * .075;
      const kneeCrease = -.032 * bump(t, .11, .08);
      return {
        rx: 1 + vastusLat + vastusMed + kneeCrease,
        rz: 1 + rectus + hamstring + kneeCrease,
      };
    },
  },
  /** Asymmetric lower leg: dual-headed gastrocnemius calf belly, tibial crest, Achilles taper & trouser cuffing. */
  shin: {
    width: (t: number) => .87 + .135 * bump(t, .70, .36) + .05 * bump(t, .13, .08),
    depth: (t: number) => .89 + .175 * bump(t, .72, .32) + .045 * bump(t, .13, .08),
    forward: (t: number) => -.011 * bump(t, .68, .32) + .004 * bump(t, .13, .09),
    harmonic: (t, nx, nz) => {
      const back = pos(-nz), front = pos(nz), outer = pos(nx), inner = pos(-nx);
      const gastrocLat = back * outer * bump(t, .72, .22) * .10;
      const gastrocMed = back * inner * bump(t, .66, .22) * .125;
      const calfSplit = -back * bump(Math.abs(nx), 0, .24) * bump(t, .70, .20) * .035;
      const tibialCrest = front * bump(t, .52, .38) * .06;
      const blousedCuff = bump(t, .13, .075) * .07;
      return {
        rx: 1 + gastrocLat * .55 + gastrocMed * .65 - tibialCrest * .25 + blousedCuff,
        rz: 1 + gastrocLat * .8 + gastrocMed * .85 + calfSplit + tibialCrest + blousedCuff * .8,
      };
    },
  },
  /** Lateral deltoid cap, anterior biceps peak & posterior triceps horseshoe. */
  upperArm: {
    width: (t: number) => .93 + .095 * bump(t, .54, .44),
    depth: (t: number) => .93 + .135 * bump(t, .56, .42),
    lateral: (t: number) => .004 * bump(t, .78, .22),
    harmonic: (t, nx, nz) => {
      const outer = pos(nx), front = pos(nz), back = pos(-nz);
      const deltoid = outer * bump(t, .78, .22) * .135;
      const biceps = front * bump(t, .46, .28) * .10;
      const triceps = back * bump(t, .56, .28) * .095;
      const sleeveFold = bump(t, .20, .09) * .045;
      return {
        rx: 1 + deltoid + sleeveFold,
        rz: 1 + biceps + triceps + deltoid * .3 + sleeveFold,
      };
    },
  },
  /** Brachioradialis outer ridge below elbow tapering into an oval anatomical wrist. */
  forearm: {
    width: (t: number) => .86 + .175 * bump(t, .78, .36) + .05 * bump(t, .10, .14),
    depth: (t: number) => .88 + .135 * bump(t, .76, .38) - .09 * bump(t, .10, .16),
    harmonic: (t, nx, nz) => {
      const brachio = pos(nx * .65 + nz * .75) * bump(t, .76, .24) * .115;
      const flexors = pos(-nx * .4 - nz * .6) * bump(t, .68, .26) * .085;
      const wristOval = bump(t, .08, .14);
      return {
        rx: 1 + brachio * .75 + flexors * .5 + wristOval * .06,
        rz: 1 + brachio * .5 + flexors * .65 - wristOval * .08,
      };
    },
  },
} satisfies Record<string, OperativeSegmentProfile>;

/** Reshape a vertical limb/torso/head segment with 3D anatomical asymmetry and recompute smooth normals. */
export function sculptOperativeSegment(mesh: Mesh, profile: OperativeSegmentProfile, side = 1): void {
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  const indices = mesh.getIndices();
  if (!positions || !indices) return;
  let minY = Infinity, maxY = -Infinity;
  for (let i = 1; i < positions.length; i += 3) { minY = Math.min(minY, positions[i]); maxY = Math.max(maxY, positions[i]); }
  const span = Math.max(1e-6, maxY - minY);
  for (let i = 0; i < positions.length; i += 3) {
    const x0 = positions[i], z0 = positions[i + 2];
    const t = clamp01((positions[i + 1] - minY) / span);
    const r = Math.hypot(x0, z0);
    const nx = r > 1e-5 ? (x0 * side) / r : 0;
    const nz = r > 1e-5 ? z0 / r : 0;
    const harm = profile.harmonic?.(t, nx, nz);
    const rx = harm?.rx ?? 1, rz = harm?.rz ?? 1, dy = harm?.dy ?? 0;
    positions[i] = x0 * profile.width(t) * rx + side * (profile.lateral?.(t) ?? 0);
    if (dy) positions[i + 1] += dy;
    positions[i + 2] = z0 * profile.depth(t) * rz + (profile.forward?.(t) ?? 0);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
  mesh.updateVerticesData(VertexBuffer.NormalKind, normals);
  mesh.refreshBoundingInfo();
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
  const airborne = i.jumpY - i.groundY > .06;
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
  const calm = (1 - .88 * i.scoped) * (i.sinceShot >= 0 && i.sinceShot < .32 ? .32 : 1) * (i.busy ? .6 : 1) * (i.crouch ? .72 : 1);
  s.calm = mix(s.calm, calm, follow(calm < s.calm ? 22 : 6));

  // Turn lag: the weapon trails a turn and catches up.
  s.lagYaw += wrapOperativeAngle(i.yaw - s.yaw);
  s.lagPitch += i.pitch - s.pitch;
  s.lagYaw = clamp(s.lagYaw * Math.exp(-dt * 11), -.20, .20);
  s.lagPitch = clamp(s.lagPitch * Math.exp(-dt * 12), -.15, .15);

  // Jump lag and landing dip on a damped spring.
  const rise = dt > 0 ? (i.jumpY - s.jumpY) / dt : 0;
  if (airborne) s.fall = Math.min(s.fall, rise);
  if (s.wasAirborne && !airborne) { s.dipVel -= Math.min(.95, .26 + Math.max(0, -s.fall) * .12); s.fall = 0; }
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

/** Third-person draw/holster pose (0 = ready, 1 = fully lowered at the start of an equip). */
export function operativeDrawPose(weaponReady: number, pistol: boolean): {drop: number; out: number; back: number; cant: number; tilt: number; yaw: number} {
  const e = clamp01(weaponReady / .35), s = e * e * (3 - 2 * e);
  return pistol
    ? {drop: .16 * s, out: .035 * s, back: .06 * s, cant: .25 * s, tilt: .2 * s, yaw: .1 * s}
    : {drop: .1 * s, out: .03 * s, back: .05 * s, cant: .42 * s, tilt: 0, yaw: .25 * s};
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
      result = {push: .082, pitch: .13, roll: .095, yawKick: .032, decay: 12, chatter: 0, slideTravel: 0};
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
        decay: suppressed ? 29 : 26,
        chatter: auto ? .012 : .004,
        slideTravel: suppressed ? .025 : .03,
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

/** World-space joint frame for a ragdoll bone: local -Y runs from `from` to `to`, +Z faces `forward`. */
export function orientOperativeBone(pivot: TransformNode, from: Vector3, to: Vector3, forward: Vector3, scratch: {x: Vector3; y: Vector3; z: Vector3}): void {
  const y = scratch.y.copyFrom(from).subtractInPlace(to);
  if (y.lengthSquared() < 1e-10) y.set(0, 1, 0);
  y.normalize();
  const z = scratch.z.copyFrom(forward);
  z.subtractInPlace(scratch.x.copyFrom(y).scaleInPlace(Vector3.Dot(z, y)));
  if (z.lengthSquared() < 1e-8) {
    // Forward is parallel to the bone: fall back to any perpendicular axis.
    z.set(Math.abs(y.y) < .9 ? 0 : 1, Math.abs(y.y) < .9 ? 1 : 0, 0);
    z.subtractInPlace(scratch.x.copyFrom(y).scaleInPlace(Vector3.Dot(z, y)));
  }
  z.normalize();
  const x = Vector3.CrossToRef(y, z, scratch.x);
  pivot.position.copyFrom(from);
  Vector3.RotationFromAxisToRef(x, y, z, pivot.rotation);
}
