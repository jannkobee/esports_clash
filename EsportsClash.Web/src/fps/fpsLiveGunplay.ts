import type { FpsAimEvidence } from './fpsLiveMechanicsLearning.ts';
import type { LiveWeapon, LiveWeaponCone } from './fpsLiveWeapons.ts';
import { LIVE_WEAPONS, liveArmorScale, liveShotDamage } from './fpsLiveWeapons.ts';
import { activeFpsBalanceHash } from './fpsLiveRules.ts';
import { mouseSensitivityFromFactor } from './fpsLiveAim.ts';
import { LIVE_HITBOX } from './fpsLiveBallistics.ts';
import { LIVE_RUN_SPEED } from './fpsLiveMovement.ts';

/**
 * Counter-Strike-style gunplay for the live exhibition.
 *
 * Aim: bots move a crosshair the way a hand moves a mouse. A fast ballistic flick that can overshoot or
 * undershoot, then small corrective adjustments, each limited by reaction speed and carrying error that
 * grows with the size of the movement. A moving target is only partly followed. Nothing locks onto a head.
 *
 * Recoil: every gun has a fixed spray pattern (the same bullet-by-bullet path every spray). The shooter
 * pulls against it from memory as well as their recoil control allows; whatever they fail to cancel goes
 * into the bullet. The pattern resets when the trigger is released for long enough.
 */

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const gauss = (random: () => number) => (random() + random() + random() - 1.5) * 1.414;

export interface LiveAimSkills {
  /** Speed and accuracy of large ballistic movements. */ flick: number;
  /** How much of a moving target's motion the hand follows. */ tracking: number;
  /** Size of the final error and how fine the corrections are. */ precision: number;
  /** Time between corrective adjustments. */ reactions: number;
  /** Steadiness under pressure. */ composure: number;
  /** Normalized bot mouse sensitivity factor (`edpi / 880`, default 1.0). */ mouseSensitivity?: number;
}

export interface LiveManualAim {
  targetId: string;
  /** Crosshair error relative to the intended aim point, in radians. */
  errYaw: number; errPitch: number;
  /** Current corrective movement: interpolates the planned part of the error. */
  fromYaw: number; fromPitch: number; toYaw: number; toPitch: number; moveStart: number; moveEnd: number;
  /** Target motion the hand did not follow since the movement started. */
  lagYaw: number; lagPitch: number;
  nextAdjustAt: number;
  lastDesiredYaw: number; lastDesiredPitch: number;
  adjustments: number;
  /** Last step timestamp and human hand-pan angular velocity (rad/s) updated at visual sample intervals. */
  lastStepAt?: number;
  velYaw?: number; velPitch?: number;
  prevSensedYaw?: number; prevSensedPitch?: number; prevSensedAt?: number;
}

export function startLiveManualAim(targetId: string, viewYaw: number, viewPitch: number, desiredYaw: number, desiredPitch: number, now: number, perceptionDelay: number): LiveManualAim {
  const errYaw = wrap(viewYaw - desiredYaw), errPitch = viewPitch - desiredPitch;
  return {targetId, errYaw, errPitch, fromYaw: errYaw, fromPitch: errPitch, toYaw: errYaw, toPitch: errPitch, moveStart: now, moveEnd: now,
    lagYaw: 0, lagPitch: 0, nextAdjustAt: now + Math.max(0, perceptionDelay), lastDesiredYaw: desiredYaw, lastDesiredPitch: desiredPitch, adjustments: 0,
    lastStepAt: now, velYaw: 0, velPitch: 0, prevSensedYaw: desiredYaw, prevSensedPitch: desiredPitch, prevSensedAt: now};
}

export interface LiveManualAimStep { yaw: number; pitch: number; errYaw: number; errPitch: number; error: number }

export interface LiveManualAimOptions {
  /**
   * Looking through a sniper optic. The magnified sight picture makes the small corrective movements
   * finer (and a little slower, as scoped sensitivity is lower); the ballistic flick itself is unchanged.
   */
  scoped?: boolean;
  /** Normalized bot mouse sensitivity factor (`edpi / 880`, defaults to `skills.mouseSensitivity ?? 1`). */
  mouseSensitivity?: number;
  /**
   * Active automatic/repeating spray string: eliminates crosshair target tracking (no smooth pursuit or
   * ocular reflex following) so the bot must manually pull down and steer against the weapon's recoil.
   */
  spraying?: boolean;
  /**
   * Owner, 2026-12-17: the part of this tick's change in the desired angle that is the shooter's own recoil
   * pull-down. A spraying hand drags through it continuously (`gain` of it, by recoil control) instead of
   * leaving it all as error for corrective flicks; target motion still gets no tracking.
   */
  sprayFeedforward?: { yaw: number; pitch: number; gain: number };
}

/**
 * Advance the crosshair one tick toward the intended point. Desired angles are the true direction to the
 * point the bot means to hit; the returned view is where the crosshair actually is.
 */
export function stepLiveManualAim(
  aim: LiveManualAim, desiredYaw: number, desiredPitch: number, skills: LiveAimSkills, now: number, pressure: number, random: () => number,
  options: LiveManualAimOptions = {},
): LiveManualAimStep {
  const flick = clamp01(skills.flick), tracking = clamp01(skills.tracking), precision = clamp01(skills.precision);
  const reactions = clamp01(skills.reactions), composure = clamp01(skills.composure);
  const sens = mouseSensitivityFromFactor(options.mouseSensitivity ?? skills.mouseSensitivity ?? 1);
  const stepDt = Math.max(0, Math.min(.1, now - (aim.lastStepAt ?? now)));
  aim.lastStepAt = now;
  const dYaw = wrap(desiredYaw - aim.lastDesiredYaw), dPitch = desiredPitch - aim.lastDesiredPitch;
  // Before the first visual adjustment finishes, a holding crosshair stays dead still so an enemy
  // crossing the angle walks cleanly into the pre-placed reticle instead of being magnetically chased.
  // During an active spray, crosshair target tracking is eliminated completely so bots must manually
  // pull down and steer the recoil pattern rather than gliding along a strafing enemy.
  let handYaw = 0, handPitch = 0;
  if (options.spraying) {
    aim.velYaw = (aim.velYaw ?? 0) * .25;
    aim.velPitch = (aim.velPitch ?? 0) * .25;
    const ff = options.sprayFeedforward;
    if (ff) {
      const gain = clamp01(ff.gain);
      handYaw = ff.yaw * gain;
      handPitch = ff.pitch * gain;
    }
  } else if (aim.adjustments > 0) {
    // When a strafing target reverses direction, shed stale pan velocity so the hand doesn't keep overshooting.
    if (dYaw * (aim.velYaw ?? 0) < -1e-5) aim.velYaw = (aim.velYaw ?? 0) * .35;
    if (dPitch * (aim.velPitch ?? 0) < -1e-5) aim.velPitch = (aim.velPitch ?? 0) * .35;
    const follow = .04 + tracking * .1;
    const maxTrackStep = (.018 + tracking * .024) * sens.trackPanScale;
    const reflexYaw = Math.abs(dYaw) <= maxTrackStep ? dYaw * follow : Math.sign(dYaw) * maxTrackStep * follow;
    const reflexPitch = Math.abs(dPitch) <= maxTrackStep ? dPitch * follow : Math.sign(dPitch) * maxTrackStep * follow;
    const maxPan = 1.6 * sens.trackPanScale * stepDt;
    handYaw = reflexYaw + clamp((aim.velYaw ?? 0) * stepDt, -maxPan, maxPan);
    handPitch = reflexPitch + clamp((aim.velPitch ?? 0) * stepDt, -maxPan, maxPan);
  }
  aim.lagYaw -= dYaw - handYaw;
  aim.lagPitch -= dPitch - handPitch;
  aim.lastDesiredYaw = desiredYaw; aim.lastDesiredPitch = desiredPitch;

  const span = Math.max(1e-6, aim.moveEnd - aim.moveStart), s = clamp01((now - aim.moveStart) / span);
  const eased = s * s * (3 - 2 * s);
  aim.errYaw = aim.fromYaw + (aim.toYaw - aim.fromYaw) * eased + aim.lagYaw;
  aim.errPitch = aim.fromPitch + (aim.toPitch - aim.fromPitch) * eased + aim.lagPitch;

  if (now >= aim.moveEnd && now >= aim.nextAdjustAt) {
    if (!options.spraying) {
      const senseDt = now - (aim.prevSensedAt ?? now);
      if (senseDt > 1e-4) {
        const obsVelYaw = wrap(desiredYaw - (aim.prevSensedYaw ?? desiredYaw)) / senseDt;
        const obsVelPitch = (desiredPitch - (aim.prevSensedPitch ?? desiredPitch)) / senseDt;
        const alpha = .35 + tracking * .45;
        if (Math.hypot(obsVelYaw, obsVelPitch) > 1e-4) {
          const trackGain = .24 + tracking * .58;
          const trackNoise = (.04 + (1 - tracking) * .22) * (1 + pressure * (1 - composure) * .6) * sens.microNoiseScale;
          const panLimitYaw = 1.6 * sens.trackPanScale;
          const panLimitPitch = 1.1 * sens.trackPanScale;
          const nextVelYaw = clamp(obsVelYaw * trackGain + gauss(random) * Math.abs(obsVelYaw) * trackNoise, -panLimitYaw, panLimitYaw);
          const nextVelPitch = clamp(obsVelPitch * trackGain + gauss(random) * Math.abs(obsVelPitch) * trackNoise, -panLimitPitch, panLimitPitch);
          aim.velYaw = (aim.velYaw ?? 0) * (1 - alpha) + nextVelYaw * alpha;
          aim.velPitch = (aim.velPitch ?? 0) * (1 - alpha) + nextVelPitch * alpha;
          aim.adjustments = Math.max(aim.adjustments, 1);
        } else {
          aim.velYaw = (aim.velYaw ?? 0) * (1 - alpha);
          aim.velPitch = (aim.velPitch ?? 0) * (1 - alpha);
        }
      }
      aim.prevSensedYaw = desiredYaw;
      aim.prevSensedPitch = desiredPitch;
      aim.prevSensedAt = now;
    } else {
      aim.velYaw = 0;
      aim.velPitch = 0;
    }
    const size = Math.hypot(aim.errYaw, aim.errPitch);
    const deadband = (.0012 + (1 - precision) * .0045) * sens.microNoiseScale * (options.spraying ? 1.35 : 1);
    if (size > deadband) {
      const ballistic = size > .12;
      const skill = ballistic ? flick : precision;
      // Gain near 1 removes the error; above 1 overshoots, below 1 falls short.
      // Higher sensitivity turns faster on large flicks with slightly looser fine-correction variance;
      // lower sensitivity steadies micro-corrections at the cost of slower wide swipes.
      const gainNoiseScale = ballistic ? sens.turnScale : sens.microNoiseScale;
      const sprayGainBias = options.spraying ? .90 + precision * .08 : (ballistic ? .83 + flick * .10 : .88 + precision * .1);
      const gain = sprayGainBias + gauss(random) * (((ballistic ? .16 + Math.min(1, size) * .10 : options.spraying ? .095 : .07) * (1 - skill) + (ballistic ? .045 + Math.min(1, size) * .04 : .025)) * gainNoiseScale);
      // Signal-dependent noise: bigger, faster movements land less precisely; pressure adds shake.
      const shake = 1 + pressure * (1 - composure) * .8;
      const optic = options.scoped && !ballistic ? .55 : 1;
      const sensPrecisionScale = ballistic ? 1 : sens.microNoiseScale;
      const sprayJitter = options.spraying ? 1.15 + (1 - precision) * .25 : 1;
      const sd = (size * (.035 + .1 * (1 - skill) + (ballistic ? Math.min(1, size) * .07 : 0)) + .0007 + (1 - precision) * .0035) * shake * optic * sensPrecisionScale * sprayJitter;
      aim.fromYaw = aim.errYaw; aim.fromPitch = aim.errPitch;
      aim.toYaw = aim.errYaw * (1 - gain) + gauss(random) * sd;
      aim.toPitch = aim.errPitch * (1 - gain) + gauss(random) * sd * (ballistic ? .75 : options.spraying ? .85 : .60);
      aim.lagYaw = 0; aim.lagPitch = 0;
      aim.moveStart = now;
      const swipeScale = ballistic ? 1 / sens.turnScale : options.spraying ? 1 / Math.sqrt(sens.turnScale) : 1;
      const moveBase = options.spraying ? .012 : .03;
      const moveSlope = options.spraying ? (.12 - flick * .055) : (.21 - flick * .105);
      aim.moveEnd = now + moveBase + size * moveSlope * swipeScale + (options.scoped && !ballistic ? .025 : 0);
      aim.adjustments++;
    }
    aim.nextAdjustAt = Math.max(aim.moveEnd, now) + (options.spraying
      ? .006 + (1 - precision) * .018 + random() * .010
      : .03 + (1 - reactions) * .07 + random() * .035);
  }
  return {yaw: wrap(desiredYaw + aim.errYaw), pitch: desiredPitch + aim.errPitch, errYaw: aim.errYaw, errPitch: aim.errPitch, error: Math.hypot(aim.errYaw, aim.errPitch)};
}

/**
 * Angular half-size of what the bot is aiming at, used to decide when the crosshair is "on". Matches the
 * hit volumes in `fpsLiveBallistics.ts`: a skull-sized head (slightly inside its 0.09 x 0.113 m half-axes)
 * and the chest/abdomen block.
 */
export function liveAimTargetSize(distance: number, head: boolean | LiveAimZone): {halfWidth: number; halfHeight: number} {
  const d = Math.max(.5, distance);
  if (head === true || head === 'head') return {halfWidth: Math.atan(.085 / d), halfHeight: Math.atan(.105 / d)};
  if (head === 'neck') return {halfWidth: Math.atan(.135 / d), halfHeight: Math.atan(.145 / d)};
  return {halfWidth: Math.atan(.19 / d), halfHeight: Math.atan(.32 / d)};
}

/** Where on the body a shooter means to put the crosshair. */
export type LiveAimZone = 'head' | 'neck' | 'body';

const erf = (x: number): number => {
  const a = Math.abs(x), t = 1 / (1 + .3275911 * a);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - .284496736) * t + .254829592) * t) * Math.exp(-a * a);
  return x < 0 ? -y : y;
};
/** Probability that a centred normal error with this sigma lands inside [lo, hi]. */
const liveBandHit = (lo: number, hi: number, sigma: number): number =>
  sigma <= 1e-9 ? Number(lo <= 0 && hi >= 0) : .5 * (erf(hi / (sigma * Math.SQRT2)) - erf(lo / (sigma * Math.SQRT2)));

/** Expected shots to drain `hp` with independent head/body hit chances (misses repeat the shot). */
export function liveExpectedShotsToKill(hp: number, headDamage: number, bodyDamage: number, pHead: number, pBody: number): number {
  const pHit = pHead + pBody;
  if (pHit < 1e-4) return Infinity;
  const memo = new Map<number, number>();
  const expect = (left: number): number => {
    if (left <= 0) return 0;
    const key = Math.ceil(left);
    const known = memo.get(key);
    if (known !== undefined) return known;
    const value = (1 + pHead * expect(key - headDamage) + pBody * expect(key - bodyDamage)) / pHit;
    memo.set(key, value);
    return value;
  };
  return expect(hp);
}

// The Negev's opening radii are drawn toward the rim until its third recoil step.
function negevRadiusPower(weapon: LiveWeapon, index: number): number {
  return weapon === 'negev' && index < 3 ? 2 ** (3 - Math.floor(Math.max(0, index))) : 0;
}

export function liveSpreadSigma(weapon: LiveWeapon, width: number, index = 0): number {
  const power = negevRadiusPower(weapon, index);
  // Uniform angle gives E[cos²(theta)] = 1/2 and uniform radius gives E[r²] = 1/3.
  // The legacy difference of two uniform draws also has per-axis variance width²/6.
  return width * (power ? Math.sqrt((1 - 2 / (power + 1) + 1 / (2 * power + 1)) / 2) : 1 / Math.sqrt(6));
}

/** Sample the two independent radial offsets in the plane perpendicular to the barrel. */
export function liveShotAngles(weapon: LiveWeapon, cone: LiveWeaponCone | undefined, width: number, index: number,
  yaw: number, pitch: number, random: () => number): {yaw: number; pitch: number} {
  if (!cone) return { yaw: yaw + (random() + random() - 1) * width, pitch: pitch + (random() + random() - 1) * width };
  const power = negevRadiusPower(weapon, index);
  const scale = width / cone.width;
  const first = random(), angle1 = random() * 2 * Math.PI;
  const second = random(), angle2 = random() * 2 * Math.PI;
  const a = (power ? 1 - first ** power : first) * cone.standing * scale;
  const b = (power ? 1 - second ** power : second) * cone.intrinsic * scale;
  const right = a * Math.cos(angle1) + b * Math.cos(angle2);
  const up = a * Math.sin(angle1) + b * Math.sin(angle2);
  const horizontal = Math.cos(pitch) - up * Math.sin(pitch);
  return { yaw: yaw + Math.atan2(right, horizontal), pitch: Math.atan2(Math.sin(pitch) + up * Math.cos(pitch), Math.hypot(right, horizontal)) };
}

export interface LiveAimPointInput {
  weapon: LiveWeapon;
  distance: number;
  /** Execution precision 0..1 (Rifling, or Sniping with a sniper). */
  precision: number;
  /** An automatic spray already running, and the shot index inside it. */
  spraying?: boolean;
  sprayIndex?: number;
  /**
   * The angular spread the next shot would leave the barrel with (the simulation's own `shotSpread`: weapon,
   * movement, stance, settling, bloom). Without it, an estimate from the weapon and `moving` is used.
   */
  spread?: number;
  /** Shooter's own movement 0..1 of run speed (only used without `spread`), and the target's speed across the sightline in m/s. */
  moving?: number;
  targetSpeed?: number;
  targetCrouch?: boolean;
  /** How side-on the target stands to the shooter, |sin| of its facing against the line of fire (0 = square on). */
  targetSideOn?: number;
  pressure?: number;
  /** The shooter's lawful estimate of the target's health (100 minus damage it saw itself deal). */
  targetHp?: number;
  aimEvidence?: Partial<Record<LiveAimZone, FpsAimEvidence>>;
  /** Whether the shooter assumes armour (it cannot see the value; default true). */
  armored?: boolean;
  /** Angular distance (rad) between the crosshair and the target when the choice is made. */
  crosshairOffset?: number;
  /** Personal lean 0..1 toward investing time in an accurate shot (tap preference and trigger patience). */
  patience?: number;
}
export interface LiveAimPointChoice {
  zone: LiveAimZone;
  /** Expected seconds to the kill for each aim point (settle time plus follow-up shots). */
  seconds: Record<LiveAimZone, number>;
}

/** Central 68% absolute trigger errors against settled targets, measured independently on each axis. */
export const liveAimSteadiness = (precision: number, pressure = 0, vertical = false): number => {
  const imprecision = 1 - clamp01(precision);
  return vertical ? (.0013 + .00175 * imprecision) * (1 + .2 * clamp01(pressure))
    : (.0015 + .00505 * imprecision) * (1 + .9 * clamp01(pressure));
};
/** Median signed lag from transverse target velocity at the trigger in both 96-round samples. */
export const LIVE_TRACKING_LAG = .10;

/**
 * Chance that a shot aimed at height `aimY` (centre line of the target) lands on the head and on the rest of the
 * body, for independent normal errors across (sigmaX) and up (sigmaY), in metres at the target. The regions are
 * the trace's own volumes (`LIVE_HITBOX`) seen from the shooter: the head ellipsoid in slices above what covers its
 * base (the neck standing, the chest crouched), the standing neck, chest and abdomen widened by how side-on the
 * target stands, and the two legs. Every volume but the head is a body hit, as in `traceLiveActorHit`.
 */
export function liveAimRegionHit(aimY: number, sigmaX: number, sigmaY: number, crouch: boolean, sideOn = 0): {head: number; body: number} {
  const band = (lo: number, hi: number, sigma: number) => hi <= lo ? 0 : liveBandHit(lo, hi, sigma);
  const across = (lo: number, hi: number) => band(lo, hi, sigmaX), up = (lo: number, hi: number) => band(lo - aimY, hi - aimY, sigmaY);
  const s = clamp01(sideOn), c = Math.sqrt(1 - s * s), wide = (w: number, depth: number) => Math.hypot(w * c, depth * s);
  const spec = LIVE_HITBOX.head, pose = crouch ? LIVE_HITBOX.crouch : LIVE_HITBOX.stand;
  const headY = 1.54 - (crouch ? .37 : 0) + spec.centreOffset, headHalf = wide(spec.halfWidth, spec.halfDepth);
  // Front to back: standing, the neck covers the narrow base of the head up to its top; crouched, the chest covers
  // it and the crouched neck sits behind the head. The head shows only above that.
  const headFloor = crouch ? pose.chest.top : LIVE_HITBOX.neck.top;
  let head = 0;
  const slices = 8;
  for (let i = 0; i < slices; i++) {
    const lo = Math.max(headFloor, headY - spec.halfHeight + 2 * spec.halfHeight * i / slices), hi = headY - spec.halfHeight + 2 * spec.halfHeight * (i + 1) / slices;
    if (hi <= lo) continue;
    const half = headHalf * Math.sqrt(Math.max(0, 1 - (((lo + hi) / 2 - headY) / spec.halfHeight) ** 2));
    head += across(-half, half) * up(lo, hi);
  }
  const chestHalf = wide(pose.chest.halfWidth, pose.chest.halfDepth), abdomenHalf = wide(pose.abdomen.halfWidth, pose.abdomen.halfDepth);
  let body = crouch ? 0 : across(-LIVE_HITBOX.neck.radius, LIVE_HITBOX.neck.radius) * up(pose.chest.top, LIVE_HITBOX.neck.top);
  body += across(-chestHalf, chestHalf) * up(pose.chest.bottom, pose.chest.top);
  body += across(-abdomenHalf, abdomenHalf) * up(pose.abdomen.bottom, pose.abdomen.top);
  // Two leg cylinders: their silhouettes merge when the target stands side-on.
  const legs = pose.legs, centre = legs.side * c, inner = Math.max(0, centre - legs.radius), outer = centre + legs.radius;
  const legsAcross = inner > 0 ? 2 * across(inner, outer) : across(-outer, outer);
  body += legsAcross * up(legs.bottom, Math.min(legs.top, pose.abdomen.bottom));
  return { head, body };
}

/**
 * Where the shooter puts the crosshair is the shooter's choice: for the head, the collar and the chest, it
 * estimates from its own aim spread (hand steadiness under pressure, the gun's current spread, lag on a moving
 * target, a running spray) how often a shot would land on the head and on the rest of the body, turns that into
 * expected shots to kill with the weapon's real damage (headshot multiplier, armour, range falloff, pellets) and
 * the health it believes the target has, adds the time to settle the crosshair onto a target that size, and takes
 * the fastest expected kill. Patient, tap-minded players weigh settling time less. Nothing about the weapon or
 * range is a rule: a body shot that already kills (AWP), a spray, a moving target or a long range simply make the
 * chest faster, and a steadier hand keeps the head worth it further out.
 */
export function chooseLiveAimPoint(input: LiveAimPointInput): LiveAimPointChoice {
  const w = LIVE_WEAPONS[input.weapon];
  const d = Math.max(.5, input.distance), p = clamp01(input.precision);
  const crouch = !!input.targetCrouch;
  const aimY: Record<LiveAimZone, number> = { head: 1.54 - (crouch ? .37 : 0) + LIVE_HITBOX.head.centreOffset, neck: crouch ? 1.03 : 1.4, body: crouch ? .8 : 1.12 };
  // Combine independent angular errors in quadrature at the target plane.
  const moving = clamp01(input.moving ?? 0);
  const cone = liveSpreadSigma(input.weapon, input.spread ?? (w.spread + .022 * moving) * (moving > .05 ? 1.5 + 2 * moving : 1), input.sprayIndex);
  const track = Math.max(0, input.targetSpeed ?? 0) * LIVE_TRACKING_LAG / d;
  const spray = input.spraying ? (.003 + .0018 * Math.min(10, input.sprayIndex ?? 0)) * (1.2 - .7 * p) : 0;
  const sigmaX = Math.hypot(liveAimSteadiness(p, input.pressure), track, cone, spray) * d;
  const sigmaY = Math.hypot(liveAimSteadiness(p, input.pressure, true), cone, spray) * d;
  // The engine's own shot formula (liveShotDamage), so a balance edit reaches the estimate as it reaches the hit.
  const body = liveShotDamage(w, d) * ((input.armored ?? true) ? liveArmorScale(w) : 1);
  const head = body * w.headshotMultiplier;
  const hp = Math.max(1, Math.min(100, input.targetHp ?? 100));
  // Fitts-style settling: smaller targets and larger crosshair offsets take longer; precise hands are quicker.
  const offset = Math.max(.015, input.crosshairOffset ?? .04);
  const settleRate = (.045 + (1 - p) * .085) * (1 + .5 * clamp01(input.pressure ?? 0));
  const patienceWeight = 1.25 - clamp01(input.patience ?? .5) * .5;
  const seconds = {} as Record<LiveAimZone, number>;
  for (const zone of ['head', 'neck', 'body'] as const) {
    const hit = liveAimRegionHit(aimY[zone], sigmaX, sigmaY, crouch, input.targetSideOn ?? 0);
    const sample = input.aimEvidence?.[zone];
    const evidence = sample && sample.shots > 0 ? sample : undefined;
    const prior = 24;
    const observed = Math.min(12, evidence?.shots ?? 0);
    const weight = observed / (prior + observed);
    const headChance = evidence ? hit.head * (1 - weight) + evidence.headHits / evidence.shots * weight : hit.head;
    const bodyChance = evidence ? hit.body * (1 - weight) + evidence.bodyHits / evidence.shots * weight : hit.body;
    const shots = liveExpectedShotsToKill(hp, head, body, headChance, bodyChance);
    const settle = settleRate * Math.log2(1 + offset / liveAimTargetSize(d, zone).halfHeight);
    const estimated = settle * patienceWeight + w.interval * Math.max(0, shots - 1);
    // A completed engagement corroborates the estimate. Its weight also reflects how
    // often a shot from this zone contributed a lethal hit in the sampled range.
    const verifiedKills = Math.min(8, (evidence?.kills ?? 0) + (zone === 'head' ? evidence?.headshotKills ?? 0 : 0));
    if (evidence && verifiedKills > 0 && Number.isFinite(estimated)) {
      const killWeight = verifiedKills / (prior + verifiedKills) * evidence.kills / evidence.shots;
      const measured = evidence.killSeconds / evidence.kills;
      seconds[zone] = estimated + killWeight * (measured - estimated);
    } else seconds[zone] = estimated;
  }
  const zone = (['head', 'neck', 'body'] as const).reduce((best, z) => seconds[z] < seconds[best] ? z : best, 'body' as LiveAimZone);
  return { zone, seconds };
}

/** A weighted belief over the weapons an opponent carries (weights need not sum to 1). */
export type LiveWeaponMix = readonly { weapon: LiveWeapon; weight: number; armored?: boolean; precision?: number }[];
export interface LiveEngagementSide { weapon: LiveWeapon; hp?: number; armored?: boolean; precision?: number; ammo?: number; reaction?: number }
/** Reaction time of a player with middling skills and no pressure (`liveReactionTime` at 0.5). */
const LIVE_NEUTRAL_REACTION = .63 - .5 * .29 - .5 * .145;
/** Expected seconds to a kill each way, and the share of the duel this side is expected to win. */
export interface LiveEngagementForecast { ours: number; theirs: number; win: number }

const ENGAGEMENT_SECONDS = new Map<string, number>();
/**
 * The calibrated time-to-kill of `chooseLiveAimPoint` at quantised inputs. The inputs are rounded before the
 * estimate is computed, so the key determines the value (1 m, 0.05 precision, 10 HP).
 */
function liveEngagementSeconds(weapon: LiveWeapon, range: number, precision: number, targetHp: number, targetArmored: boolean, reaction: number): number {
  const d = Math.max(1, Math.round(range)), p = Math.round(clamp01(precision) * 20) / 20;
  const hp = Math.max(10, Math.min(100, Math.round(targetHp / 10) * 10));
  const react = Math.round(Math.max(.05, reaction) * 50) / 50;
  // The balance revision is part of the key: the estimate depends on the weapon's current stats.
  const key = `${activeFpsBalanceHash()}|${weapon}|${d}|${p}|${hp}|${targetArmored ? 1 : 0}|${react}`;
  let seconds = ENGAGEMENT_SECONDS.get(key);
  if (seconds === undefined) {
    // The duel's geometry, the same for both shooters: the target crosses at the engine's transverse running speed
    // (as the punish estimate assumes), and the crosshair starts as far behind as it moved during one reaction.
    // Measured in metres, that start error is the same at every range; tracking lag and spread are what grow.
    const crossing = LIVE_RUN_SPEED * Math.SQRT1_2;
    const choice = chooseLiveAimPoint({ weapon, distance: d, precision: p, targetHp: hp, armored: targetArmored,
      targetSpeed: crossing, crosshairOffset: Math.atan(crossing * react / d) });
    const best = Math.min(choice.seconds.head, choice.seconds.neck, choice.seconds.body);
    seconds = Number.isFinite(best) ? best : 60;
    if (ENGAGEMENT_SECONDS.size > 50000) ENGAGEMENT_SECONDS.clear();
    ENGAGEMENT_SECONDS.set(key, seconds);
  }
  return seconds;
}

/**
 * Weapon-aware positioning (P5): the same calibrated shot model the shooter aims with, run both ways at `range`
 * over the same crossing geometry (the enemy's reaction is unknown, so the player's own stands for both).
 * Our side kills each believed enemy weapon in `ours` seconds and is killed in `theirs`; `win` is the
 * belief-weighted share theirs / (ours + theirs). An empty magazine adds the reload. No second weapon model.
 */
export function liveExpectedEngagement(range: number, self: LiveEngagementSide, enemies: LiveWeaponMix): LiveEngagementForecast {
  const total = enemies.reduce((sum, e) => sum + Math.max(0, e.weight), 0);
  if (!(total > 0)) return { ours: 0, theirs: 0, win: .5 };
  const reload = (self.ammo ?? 1) <= 0 ? LIVE_WEAPONS[self.weapon].reload : 0;
  let ours = 0, theirs = 0, win = 0;
  for (const enemy of enemies) {
    const weight = Math.max(0, enemy.weight) / total;
    if (!weight) continue;
    const reaction = self.reaction ?? LIVE_NEUTRAL_REACTION;
    const o = liveEngagementSeconds(self.weapon, range, self.precision ?? .5, 100, enemy.armored ?? true, reaction) + reload;
    const t = liveEngagementSeconds(enemy.weapon, range, enemy.precision ?? .5, self.hp ?? 100, self.armored ?? true, reaction);
    ours += weight * o; theirs += weight * t; win += weight * t / Math.max(1e-6, o + t);
  }
  return { ours, theirs, win };
}

/**
 * Whether the crosshair is close enough to the intended point for this shooter to pull the trigger.
 * Disciplined (precise) shooters wait until they are on; impatient ones fire while still settling.
 * `scale` widens the window for deliberate area fire (panic or decoy noise), never for a real duel.
 */
export function liveTriggerReady(step: Pick<LiveManualAimStep, 'errYaw' | 'errPitch'>, size: {halfWidth: number; halfHeight: number}, precision: number, options: {scoped?: boolean; scale?: number; inSpray?: boolean; head?: boolean} = {}): boolean {
  const p = clamp01(precision);
  const head = options.head ?? Math.abs(size.halfHeight - size.halfWidth) < 1e-9;
  // A bolt-action shot is one deliberate pull: snipers wait to be on rather than firing while settling.
  // Unscoped headshots fire near the skull edge rather than 40% outside it; body shots stay tight on torso.
  const unscoped = head ? .95 + (1 - p) * .75 : .84 + (1 - p) * .70;
  const baseTolerance = options.scoped ? .6 + (1 - p) * .6 : unscoped * (options.inSpray ? 1.95 : 1);
  const tolerance = baseTolerance * Math.max(1, options.scale ?? 1);
  return Math.abs(step.errYaw) <= size.halfWidth * tolerance && Math.abs(step.errPitch) <= size.halfHeight * tolerance;
}

/** Bolt-action rifles fire single aimed shots: every shot after the bolt cycles is a first shot. */
export function liveBoltAction(weapon: LiveWeapon): boolean {
  return LIVE_WEAPONS[weapon].category === 'sniper';
}

/**
 * Cumulative spray patterns (radians: pitch up, yaw right) for shot n of an uninterrupted spray, modelled
 * on CS2 weapon families so each platform has a distinct, learnable shape:
 * - AK-47 / Rifle: strong vertical climb (~9 shots), then hard left -> right -> left T-pattern.
 * - M4A1-S / Budget CT: tighter, lower climb with a gentle predictable right-then-left S-curve.
 * - Budget T (Galil-class): moderate climb with wider early horizontal sway before swinging left-right.
 * - SMG (MP9 / MAC-10): fast compact low climb and tight horizontal weave for run-and-gun stability.
 * - Negev: erratic wide bloom across shots 1–7 that converges into a flat suppressive laser beam on shots 8+.
 */
const AK_PATTERN: readonly [number, number][] = [
  [0, 0], [.0055, 0], [.0145, .0006], [.0265, .0012], [.0405, .0008], [.0545, -.0006], [.0675, -.0028], [.0785, -.0062], [.0870, -.0108],
  [.0930, -.0165], [.0968, -.0225], [.0990, -.0278], [.1003, -.0308], [.1012, -.0300], [.1018, -.0255], [.1022, -.0182], [.1026, -.0090],
  [.1030, .0010], [.1034, .0104], [.1038, .0180], [.1042, .0228], [.1046, .0242], [.1050, .0220], [.1054, .0170], [.1058, .0102],
  [.1062, .0028], [.1066, -.0042], [.1070, -.0098], [.1074, -.0132], [.1078, -.0140],
];
const M4A1S_PATTERN: readonly [number, number][] = [
  [0, 0], [.0038, 0], [.0096, .0004], [.0170, .0010], [.0252, .0022], [.0334, .0042], [.0408, .0064], [.0470, .0080], [.0518, .0086],
  [.0554, .0076], [.0580, .0048], [.0598, .0006], [.0610, -.0042], [.0618, -.0088], [.0624, -.0118], [.0629, -.0126], [.0633, -.0110],
  [.0636, -.0074], [.0639, -.0026], [.0641, .0020], [.0643, .0054], [.0645, .0068], [.0647, .0060], [.0649, .0036], [.0650, .0008],
];
const BUDGET_T_PATTERN: readonly [number, number][] = [
  [0, 0], [.0048, -.0009], [.0122, .0022], [.0216, .0038], [.0320, .0044], [.0428, .0024], [.0528, -.0022], [.0612, -.0088], [.0678, -.0148],
  [.0724, -.0186], [.0754, -.0196], [.0770, -.0174], [.0780, -.0124], [.0787, -.0056], [.0792, .0020], [.0796, .0096], [.0800, .0156],
  [.0803, .0186], [.0805, .0178], [.0807, .0142], [.0809, .0084], [.0811, .0014], [.0813, -.0054], [.0814, -.0110], [.0816, -.0140],
  [.0817, -.0138], [.0818, -.0110], [.0819, -.0066], [.0820, -.0020], [.0821, .0018],
];
const SMG_PATTERN: readonly [number, number][] = [
  [0, 0], [.0045, .0004], [.0110, .0012], [.0185, .0024], [.0258, .0042], [.0320, .0062], [.0368, .0080], [.0400, .0092], [.0418, .0090],
  [.0428, .0070], [.0433, .0034], [.0436, -.0012], [.0438, -.0058], [.0440, -.0092], [.0442, -.0108], [.0443, -.0102], [.0444, -.0076],
  [.0445, -.0036], [.0446, .0010], [.0447, .0050], [.0448, .0076], [.0449, .0082], [.0450, .0068], [.0451, .0040], [.0452, .0006],
  [.0453, -.0026], [.0454, -.0050], [.0455, -.0060], [.0456, -.0052], [.0457, -.0032],
];
const NEGEV_PATTERN: readonly [number, number][] = [
  [0, 0], [.0150, -.0180], [.0300, .0220], [.0415, -.0240], [.0485, .0185], [.0515, -.0125], [.0525, .0072], [.0528, -.0032],
  [.0525, .0010], [.0522, -.0007], [.0520, .0005], [.0520, -.0004], [.0520, .0004], [.0520, -.0003], [.0520, .0003], [.0520, -.0003],
  [.0520, .0003], [.0520, -.0003], [.0520, .0003], [.0520, -.0003], [.0520, .0003], [.0520, -.0003], [.0520, .0003], [.0520, -.0003],
  [.0520, .0003], [.0520, -.0003], [.0520, .0003], [.0520, -.0003], [.0520, .0003], [.0520, -.0003],
];

const SPRAY_PATTERNS: Partial<Record<LiveWeapon, { pattern: readonly [number, number][]; scale: number }>> = {
  ak47: { pattern: AK_PATTERN, scale: .94 },
  rifle: { pattern: AK_PATTERN, scale: .92 },
  m4a1_s: { pattern: M4A1S_PATTERN, scale: 1 },
  budget_ct: { pattern: M4A1S_PATTERN, scale: 1.1 },
  budget_t: { pattern: BUDGET_T_PATTERN, scale: 1 },
  smg: { pattern: SMG_PATTERN, scale: 1 },
  mp9: { pattern: SMG_PATTERN, scale: .9 },
  mac10: { pattern: SMG_PATTERN, scale: 1.08 },
  negev: { pattern: NEGEV_PATTERN, scale: 1 },
};

/** Pistol and single-shot kicks: [pitch per follow-up shot, yaw spread, shots to full reset per second]. */
const KICK: Partial<Record<LiveWeapon, [number, number, number]>> = {
  deagle: [.055, .006, 2.2], cz75: [.016, .004, 9.5], tec9: [.016, .0045, 8.5], fiveseven: [.014, .0035, 9.5], p250: [.017, .0035, 8.5],
  glock: [.011, .0035, 10.5], usp_s: [.0115, .0025, 10.5], pistol: [.012, .003, 9.5], sniper: [0, 0, 6], scout: [0, 0, 6],
  mag7: [.035, .006, 2], nova: [.035, .006, 2],
};

/** Where shot `index` (0 = first shot) of an uninterrupted spray goes, before the shooter compensates. */
export function liveSprayOffset(weapon: LiveWeapon, index: number, crouch = false): {pitch: number; yaw: number} {
  const i = Math.max(0, index);
  // No spray for bolt-action rifles: the kick is visual only and is gone by the time the bolt has cycled.
  if (liveBoltAction(weapon)) return {pitch: 0, yaw: 0};
  const crouchScale = crouch ? .85 : 1;
  const entry = SPRAY_PATTERNS[weapon];
  if (entry) {
    const { pattern, scale } = entry;
    // Continue the belt's settled two-shot weave through the rest of the magazine.
    const last = pattern.length - 1;
    const step = weapon === 'negev' && i >= last ? last - 1 + (i - last + 1) % 2 : i;
    const at = Math.min(Math.floor(step), last);
    const next = at === last && weapon === 'negev' ? last - 1 : Math.min(at + 1, last);
    const f = step - Math.floor(step);
    const [p0, y0] = pattern[at], [p1, y1] = pattern[next];
    return {pitch: (p0 + (p1 - p0) * f) * scale * crouchScale, yaw: (y0 + (y1 - y0) * f) * scale * crouchScale};
  }
  const kick = KICK[weapon] ?? [.015, .004, 8];
  // Fixed alternating drift so repeated follow-ups land the same way every time.
  const at = Math.floor(i), fraction = i - at;
  const yaw0 = Math.sin(at * 1.7) * Math.min(at, 3);
  const yaw1 = Math.sin((at + 1) * 1.7) * Math.min(at + 1, 3);
  return {pitch: kick[0] * Math.min(i, 4) * (1 - Math.min(i, 4) * .06) * crouchScale,
    yaw: kick[1] * (yaw0 + (yaw1 - yaw0) * fraction) * crouchScale};
}

/** Per-shot step delta from `index - 1` to `index`, used to drive CS2-style camera & viewmodel punch. */
export function liveSprayDelta(weapon: LiveWeapon, index: number, crouch = false): {pitch: number; yaw: number} {
  if (index <= 0 || liveBoltAction(weapon)) return {pitch: 0, yaw: 0};
  const prev = liveSprayOffset(weapon, Math.max(0, index - 1), crouch);
  const curr = liveSprayOffset(weapon, index, crouch);
  return {pitch: curr.pitch - prev.pitch, yaw: curr.yaw - prev.yaw};
}

/** CS2 view-punch scaling factor relative to true bullet recoil climb. */
export function liveViewPunchScale(weapon: LiveWeapon): number {
  if (liveBoltAction(weapon)) return 0;
  const cat = LIVE_WEAPONS[weapon].category;
  if (cat === 'rifle') return .52;
  if (cat === 'smg' || cat === 'heavy') return .48;
  return .64;
}

/** How fast an idle trigger resets the spray (pattern shots per second), and after how long. */
export function liveSprayRecovery(weapon: LiveWeapon): {delay: number; rate: number} {
  if (SPRAY_PATTERNS[weapon] !== undefined) return {delay: Math.max(.16, LIVE_WEAPONS[weapon].interval * 1.55), rate: weapon === 'negev' ? 14 : LIVE_WEAPONS[weapon].category === 'smg' ? 30 : 20};
  return {delay: Math.max(.05, LIVE_WEAPONS[weapon].interval * .55), rate: (KICK[weapon] ?? [0, 0, 8])[2]};
}

export function recoverLiveSpray(index: number, weapon: LiveWeapon, sinceShot: number, dt: number): number {
  const r = liveSprayRecovery(weapon);
  // Only the portion of this step after the recovery delay counts.
  const elapsed = Math.max(0, Math.min(dt, sinceShot - r.delay));
  return Math.max(0, index - r.rate * elapsed);
}

function liveSprayCompensation(weapon: LiveWeapon, index: number, control: number): number {
  return weapon === 'negev' && index >= 8 ? .30 + control * .66 : .12 + control * .8;
}

export interface LiveSprayBias {
  pitchScale: number;
  yawScale: number;
  yawLag: number;
}

/**
 * Sample a per-spray human recoil-pull calibration bias once at spray onset. Consistent, high-control
 * shooters stay close to the true weapon pattern; inconsistent or lower-control shooters can systematically
 * under-pull, over-pull, or lag horizontal pattern reversals throughout that spray.
 */
export function sampleLiveSprayBias(recoilControl: number, consistency: number, random: () => number): LiveSprayBias {
  const control = clamp01(recoilControl), steady = clamp01(consistency);
  const spread = (1 - steady) * .16 + (1 - control) * .10;
  return {
    pitchScale: clamp(1 + gauss(random) * spread, .72, 1.18),
    yawScale: clamp(1 + gauss(random) * (spread * 1.25), .62, 1.24),
    yawLag: clamp((.25 + (1 - control) * 1.05) + Math.abs(gauss(random)) * (1 - steady) * .55, 0, 2.4),
  };
}

/**
 * How far down (pitch) and counter-sideways (yaw) a shooter manually aims their crosshair to predict
 * and compensate the weapon's next bullet in a spray. Because bullets physically fire along
 * `crosshair + liveSprayOffset(weapon, sprayIndex, crouch)`, any gap between the weapon's true offset
 * and the shooter's manual pull-down sends the bullet off target — just like Counter-Strike.
 */
export function livePredictedSprayPull(
  weapon: LiveWeapon,
  sprayIndex: number,
  recoilControl: number,
  consistency: number,
  pressure: number,
  crouch = false,
  bias?: LiveSprayBias,
): { pitch: number; yaw: number } {
  if (sprayIndex <= .1 || liveBoltAction(weapon)) return { pitch: 0, yaw: 0 };
  const control = clamp01(recoilControl), steady = clamp01(consistency), p = clamp01(pressure);
  const offset = liveSprayOffset(weapon, sprayIndex, crouch);
  const negevBeam = weapon === 'negev' && sprayIndex >= 8;
  const pitchBase = negevBeam ? (.48 + control * .48) : (.36 + control * .60);
  const pitchComp = clamp(pitchBase * (1 - p * .14 * (1.15 - steady * .45)) * (bias?.pitchScale ?? 1), .14, 1.08);
  const lag = negevBeam ? 0 : (bias?.yawLag ?? (1 - control) * 1.15);
  const yawSample = liveSprayOffset(weapon, Math.max(0, sprayIndex - lag), crouch).yaw;
  const yawBase = negevBeam ? (.46 + control * .48) : (.22 + control * .72);
  const yawComp = clamp(yawBase * (1 - p * .18 * (1.15 - steady * .45)) * (bias?.yawScale ?? 1), .08, 1.06);
  return {
    pitch: offset.pitch * pitchComp,
    yaw: yawSample * yawComp,
  };
}

/**
 * The part of the pattern the shooter fails to cancel. Compensation is learned pull-down of the known
 * pattern, imperfect by skill, with per-shot variation; it never sees the bullet before it is fired.
 */
export function liveRecoilResidual(weapon: LiveWeapon, index: number, recoilControl: number, consistency: number, random: () => number, crouch = false): {pitch: number; yaw: number} {
  const offset = liveSprayOffset(weapon, index, crouch), control = clamp01(recoilControl);
  const negevBeam = weapon === 'negev' && index >= 8;
  const compensation = liveSprayCompensation(weapon, index, control);
  const wobble = ((1 - clamp01(consistency)) * .22 + (1 - control) * .1) * (negevBeam ? .4 : 1);
  const pull = (v: number) => v * compensation * (1 + gauss(random) * wobble);
  return {pitch: offset.pitch - pull(offset.pitch), yaw: offset.yaw - pull(offset.yaw)};
}

/**
 * Extra inaccuracy from firing before recovery (CS2 Deagle spam penalty, pistol spam bloom,
 * and the Negev's iconic early wide bloom converging into a tight suppressive laser beam on shots 8+).
 */
export function liveSpamInaccuracy(weapon: LiveWeapon, index: number): number {
  if (weapon === 'deagle') return 1 + Math.min(3, index) * 1.1;
  if (weapon === 'negev') {
    if (index <= .1) return 1;
    if (index < 8) {
      const bloom = index < 4 ? 1.85 + Math.min(2, index - 1) * .25 : 2.35 - (index - 4) * .46;
      return clamp(bloom, .52, 2.35);
    }
    return .42;
  }
  if (LIVE_WEAPONS[weapon].category === 'pistol') return 1 + Math.max(0, Math.min(4, index) - .35) * .2;
  return 1;
}

export function liveSprayBloom(weapon: LiveWeapon, consecutiveShots: number, index: number): number {
  if (liveBoltAction(weapon)) return 1;
  if (weapon === 'negev' && index >= 8) return .55;
  return 1 + Math.min(8, Math.max(0, consecutiveShots - 1)) * (LIVE_WEAPONS[weapon].category === 'smg' ? .032 : .055);
}

/**
 * A burst preference favours the first few inputs, then favours recovery.
 * Under pressure the same player's release and choice become less consistent.
 */
export function liveTriggerIntent(
  shots: number, tap: number, burst: number, spray: number, pressure: number,
  composure: number, reactions: number, variation: number,
): { preference: number; releaseSeconds: number } {
  const stress = clamp01(pressure) * (1 - clamp01(composure));
  const style = spray - tap + (burst - .5) * (shots < 3 ? .8 : -1.2);
  const noise = (variation - .5) * (.12 + stress * .65);
  return {
    preference: Math.max(-1, Math.min(1, style + noise)),
    releaseSeconds: .065 + .08 * (1 - reactions) + .046 * spray + .075 * stress + noise * .06,
  };
}

interface LiveSprayCadenceInput {
  weapon: LiveWeapon;
  index: number;
  consecutiveShots: number;
  range: number;
  baseSpread: number;
  aimError: number;
  partialTarget: boolean;
  crouch: boolean;
  recoilControl: number;
  ammo: number;
  urgency: number;
  preference: number;
}

/** Compare the value of an immediate follow-up with the accuracy recovered by releasing the trigger. */
export function evaluateLiveSprayCadence(input: LiveSprayCadenceInput): { sustainAdvantage: number; resetSeconds: number } {
  const { weapon, index, consecutiveShots, range, baseSpread, aimError, partialTarget, crouch, recoilControl, ammo, urgency, preference } = input;
  const { interval, magazine } = LIVE_WEAPONS[weapon];
  const { halfWidth, halfHeight } = liveAimTargetSize(range, partialTarget ? 'neck' : 'body');
  const control = clamp01(recoilControl);
  const shotQuality = (shotIndex: number, shots: number, trackingError: number) => {
    const { yaw, pitch } = liveSprayOffset(weapon, shotIndex, crouch);
    const residual = 1 - liveSprayCompensation(weapon, shotIndex, control);
    const spread = baseSpread * liveSprayBloom(weapon, shots, shotIndex) * liveSpamInaccuracy(weapon, shotIndex) * .6;
    const horizontalError = Math.hypot(spread, yaw * residual, trackingError);
    const verticalError = Math.hypot(spread, pitch * residual, trackingError);
    return halfWidth / (halfWidth + horizontalError) * halfHeight / (halfHeight + verticalError);
  };
  // The hand can correct some tracking error in the time between consecutive shots.
  const immediate = shotQuality(index, consecutiveShots + 1, aimError * .65);
  const recovered = shotQuality(0, 1, aimError * .4);
  const resetGain = recovered - immediate;
  const ammoCost = .06 / (1 + ammo / (magazine * .18));
  // A Negev can buy a tighter stream by firing through its early bloom.
  const beamValue = weapon === 'negev'
    ? Math.max(0, shotQuality(Math.max(8, index), consecutiveShots + 1, aimError) - immediate)
      * 1.7 * Math.exp(-Math.max(0, 8 - index) * interval / .75)
    : 0;
  const sustainAdvantage = immediate * (.66 + .20 * urgency) - resetGain * (1.10 - .25 * urgency)
    + .1 * preference + beamValue - .05 - ammoCost;
  const { delay, rate } = liveSprayRecovery(weapon);
  const resetSeconds = Math.max(interval, delay + index / rate + 1 / 30);
  return { sustainAdvantage, resetSeconds };
}

export interface LiveAnticipationReadinessInput {
  angularError: number;
  isTradeTarget?: boolean;
  isPreAimedContact?: boolean;
  isPeekingContact?: boolean;
  partnerFightingNear?: boolean;
  tradingSkill?: number;
  crosshairSkill?: number;
  /** The peeker's own peeking quality (Entry), 0..1: how ready the crosshair and timing are as the swing opens. */
  peekingSkill?: number;
  communication?: number;
}

/**
 * Anticipated target acquisition readiness: a player swinging a known death callout, peeking a known
 * contact, assisting a teammate in an active fight, or holding a tight pre-aim has anticipated visual
 * confirmation rather than a cold-start surprise reaction.
 */
export function computeLiveAnticipationReadiness(input: LiveAnticipationReadinessInput): { reactionScale: number; perceptionScale: number } {
  let readiness = 0;
  if (input.isTradeTarget) {
    readiness += 0.42 * (0.5 + clamp01(input.tradingSkill ?? 0.5) * 0.5) * (0.6 + clamp01(input.communication ?? 0.5) * 0.4);
  }
  if (input.angularError < 0.22) {
    readiness += (1 - Math.max(0, input.angularError) / 0.22) * 0.52 * (0.4 + clamp01(input.crosshairSkill ?? 0.5) * 0.6);
  }
  // Swinging an angle yourself: readiness follows peeking quality (0.18 at an average rating). Contact that
  // information already placed in the crosshair is the same for everyone; the larger of the two applies.
  const peekReady = input.isPeekingContact ? 0.18 * (0.45 + clamp01(input.peekingSkill ?? 0.5) * 1.1) : 0;
  readiness += Math.max(peekReady, input.isPreAimedContact ? 0.28 * Math.exp(-Math.max(0,input.angularError) / .22) : 0);
  if (input.partnerFightingNear) {
    readiness += 0.16;
  }
  readiness = Math.max(0, Math.min(0.78, readiness));
  return {
    reactionScale: 1 - readiness * 0.64,
    perceptionScale: Math.max(0.22, 1 - readiness * 0.65),
  };
}

/**
 * Physical aim-punch on high-impact or headshot hits (e.g. helmet dink or heavy unarmored hit).
 * Perturbs the victim's manual crosshair upward and slightly sideways, scaled by armor and composure,
 * requiring a short corrective adjustment to pull the crosshair back on target.
 */
export function applyLiveAimPunch(
  aim: LiveManualAim | undefined,
  input: { damage: number; isHeadshot: boolean; armor: number; composure: number },
  random: () => number,
): void {
  if (!aim || input.damage < 18) return;
  if (!input.isHeadshot && input.armor > 0 && input.damage < 42) return;
  const baseKick = input.isHeadshot ? (input.armor > 0 ? 0.016 : 0.028) : (input.armor > 0 ? 0.006 : 0.018) * Math.min(1.4, input.damage / 35);
  const kick = baseKick * (1.15 - clamp01(input.composure) * 0.55);
  const yawKick = (random() - 0.5) * kick * 0.45;
  aim.errPitch -= kick;
  aim.fromPitch = aim.errPitch;
  aim.toPitch -= kick;
  aim.errYaw += yawKick;
  aim.fromYaw = aim.errYaw;
  aim.toYaw += yawKick;
  aim.nextAdjustAt = Math.max(aim.nextAdjustAt, aim.moveStart + 0.035);
}
