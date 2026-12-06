/**
 * Foot placement for the skinned CT and T operatives. Pure math with no rendering imports, so the clip generator
 * (`scripts/build-fps-operative-models.mjs`), the runtime rig and the first-person bob all share one gait.
 *
 * Display only: nothing here feeds back into movement, aim, hit volumes or sound.
 */

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
const frac = (v: number) => ((v % 1) + 1) % 1;
export const wrapGaitAngle = (a: number): number => {
  let w = a % TAU;
  if (w > Math.PI) w -= TAU;
  if (w < -Math.PI) w += TAU;
  return w;
};

/** Boot contact points relative to the ankle, in metres (sole below, heel behind, ball ahead). */
export const GAIT_FOOT = { ankle: 0.09, heel: -0.072, ball: 0.095, toe: 0.152 } as const;
/** Hip joint to knee to ankle of the 22-bone rig. */
export const GAIT_LEG = { thigh: 0.39, shin: 0.36, hipHeight: 0.84, hipHalfWidth: 0.105 } as const;

const table = (points: readonly (readonly [number, number])[]) => (x: number): number => {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (x <= points[i][0]) return mix(points[i - 1][1], points[i][1], (x - points[i - 1][0]) / (points[i][0] - points[i - 1][0]));
  }
  return points[points.length - 1][1];
};
/** Metres the body travels in one full cycle (two steps). */
const STRIDE = table([[0, 0.52], [0.8, 0.80], [1.65, 1.18], [2.8, 1.66], [4.1, 2.22], [5, 2.55]]);
/** Share of the cycle a foot spends on the ground. Below 0.5 both feet leave the ground between steps. */
const DUTY = table([[0, 0.72], [0.8, 0.68], [1.65, 0.61], [2.8, 0.43], [4.1, 0.31], [5, 0.28]]);
const RUN = (speed: number) => smooth((speed - 1.7) / 2.1);

export interface GaitParams {
  stride: number;
  duty: number;
  /** Ground a planted foot covers relative to the body during stance. */
  stance: number;
  /** Centre of that range along the travel direction; behind the hips when moving forward. */
  bias: number;
  /** Foot pitch at touchdown and at lift-off (positive is toe down). */
  strike: number;
  toeOff: number;
  /** Ankle lift at the middle of the swing. */
  lift: number;
  run: number;
  crouch: number;
  /** Half the distance between the feet. */
  width: number;
}

/** `forward` and `lateral` are the travel direction in the pelvis frame (unit vector). */
export function operativeGaitParams(speed: number, crouch: number, forward: number, lateral: number, stair = 0): GaitParams {
  const run = RUN(speed) * (1 - crouch);
  const fwd = Math.max(0, forward), back = Math.max(0, -forward), side = Math.abs(lateral);
  const total = Math.max(1e-4, fwd + back + side);
  const byDir = (f: number, b: number, s: number) => (f * fwd + b * back + s * side) / total;
  const sideShare = Math.abs(lateral);
  // Compact, controlled steps when backpedaling, strafing, crouching, or climbing stairs so legs never splay.
  const stride = Math.max(
    0.34,
    STRIDE(speed)
      * byDir(1, 0.80, mix(0.80, 0.66, crouch))
      * mix(1, 0.62, crouch)
      * mix(1, 0.72, stair),
  );
  // How far a planted foot travels under the body during stance. Scale strongly by `sideShare` (|lateral|) so
  // 39-deg-turned strafes stay compact too; on stairs scale gentler than stride so boots keep firm tread contact.
  const sagittalReach = byDir(mix(0.71, 0.65, run), 0.52, mix(0.35, 0.25, crouch));
  const reach = mix(sagittalReach, mix(0.34, 0.24, crouch), smooth((sideShare - 0.30) / 0.45))
    * mix(1, 0.78, crouch)
    * mix(1, 0.90, stair);
  const duty = clamp(Math.min(mix(mix(DUTY(speed), 0.64, crouch), 0.58, stair * 0.65), reach / stride), 0.24, 0.74);
  const stance = stride * duty;
  // Natural athletic stance width: covers half the lateral stance travel plus boot clearance without wide splits.
  const baseWidth = mix(mix(0.095, 0.075, run), 0.125 + 0.015 * crouch, Math.max(crouch, sideShare * 0.55));
  const strafeWidth = Math.min(mix(0.20, 0.17, crouch), stance * 0.50 * sideShare + 0.06);
  return {
    stride,
    duty,
    stance,
    bias: byDir(mix(-0.075, -0.110, run), 0.04, 0) * (1 - crouch)
      + byDir(0.035, -0.025, 0) * crouch,
    strike: byDir(mix(-0.28, -0.10, run), 0.22, -0.03) * mix(1, 0.45, crouch) * (1 - stair),
    toeOff: byDir(mix(0.66, 0.88, run), -0.15, 0.20) * mix(1, 0.40, crouch) * mix(1, 0.28, stair),
    lift: byDir(mix(0.067, 0.160, run), 0.062, mix(0.072, 0.105, run)) * mix(1, 0.72, crouch) + stair * 0.080,
    run,
    crouch,
    width: mix(Math.max(baseWidth, strafeWidth), Math.min(Math.max(baseWidth, strafeWidth), 0.145), stair),
  };
}

/** Where the ankle moves when a planted boot pitches about its heel (toe up) or rolls from ball to toe (toe down): [up, forward]. */
export function gaitAnkleOffset(pitch: number): [number, number] {
  const arm = pitch >= 0 ? mix(GAIT_FOOT.ball, GAIT_FOOT.toe, smooth(pitch / 0.42)) : GAIT_FOOT.heel;
  const c = Math.cos(pitch), s = Math.sin(pitch);
  return [-GAIT_FOOT.ankle + GAIT_FOOT.ankle * c + arm * s, arm + GAIT_FOOT.ankle * s - arm * c];
}

/** Foot pitch through the cycle: heel strike, flat, heel rise, toe-off, and a swing that lifts the toe in time. */
export function gaitFootPitch(phase: number, p: GaitParams): number {
  if (phase < p.duty) {
    const t = phase / p.duty;
    const flatBy = mix(0.17, 0.12, p.run), riseAt = mix(0.50, 0.36, p.run);
    if (t < flatBy) return p.strike * (1 - smooth(t / flatBy));
    return t < riseAt ? 0 : p.toeOff * smooth((t - riseAt) / (1 - riseAt));
  }
  const u = (phase - p.duty) / (1 - p.duty);
  const tucked = p.toeOff * mix(0.92, 1.12, p.run);
  if (u < 0.24) return mix(p.toeOff, tucked, smooth(u / 0.24));
  return mix(tucked, p.strike, smooth((u - 0.24) / 0.66));
}
/** Extra ankle height during swing; zero at lift-off and touchdown, earliest for a running heel tuck. */
export const gaitSwingLift = (u: number, p: Pick<GaitParams, 'lift' | 'run'>): number =>
  p.lift * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), mix(0.88, 0.74, p.run))), mix(1.15, 1.0, p.run));
const swingEase = (u: number): number => { const t = clamp(u, 0, 1); return mix(smooth(t), t * t * t * (t * (6 * t - 15) + 10), 0.35); };

/** Steady-state foot along the travel direction, relative to the pelvis: used to bake clips and to find a landing spot. */
export function gaitFootAlong(phase: number, p: GaitParams): { along: number; lift: number; planted: boolean } {
  if (phase < p.duty) return { along: p.bias + p.stance * (0.5 - phase / p.duty), lift: 0, planted: true };
  const u = (phase - p.duty) / (1 - p.duty);
  return {
    along: p.bias - p.stance / 2 + p.stride * swingEase(u) - p.stride * (1 - p.duty) * u,
    lift: gaitSwingLift(u, p),
    planted: false,
  };
}

export interface GaitPelvis { y: number; x: number; yaw: number; roll: number; pitch: number }
/** Pelvis motion for a left-foot phase: rises over a walking leg, sinks into a running one, sways and counter-turns. */
export function gaitPelvis(phase: number, p: GaitParams, forward = 1): GaitPelvis {
  const mid = Math.cos(TAU * 2 * (phase - p.duty / 2));
  const over = Math.cos(TAU * (phase - p.duty / 2));
  const c = 1 - p.crouch * 0.55;
  return {
    y: (mix(-0.036, -0.044, p.run) + mix(0.013, -0.021, p.run) * mid) * c,
    x: mix(0.020, 0.011, p.run) * over * c,
    yaw: -mix(0.095, 0.135, p.run) * Math.cos(TAU * phase) * Math.max(0, forward) * c,
    roll: mix(0.036, 0.048, p.run) * over * c,
    pitch: mix(0.05, 0.10, p.run) * Math.max(0, forward) - 0.03 * Math.max(0, -forward),
  };
}

// ---------------------------------------------------------------------------
// Runtime footwork: feet planted in the world
// ---------------------------------------------------------------------------
export interface OperativeFoot {
  /** Flat-boot ankle position in the world and the boot's yaw. */
  x: number; y: number; z: number; yaw: number;
  pitch: number;
  lift: number;
  swinging: boolean;
  /** Swing clock: gait-driven between `phaseFrom` and the next cycle, or timed when the player is standing. */
  u: number;
  timed: boolean;
  fromX: number; fromY: number; fromZ: number; fromYaw: number; fromPitch: number;
  phaseFrom: number;
  /** Already stepped this cycle (a catch-up step landed during its swing window): waits for the next one. */
  rest: boolean;
  /** Floor last looked up for a landing spot, and where. */
  floor: number; floorX: number; floorZ: number;
}
export interface OperativeFeetState {
  initialized: boolean;
  time: number;
  x: number; z: number;
  velX: number; velZ: number;
  speed: number;
  moving: boolean;
  stair: number;
  /** Left-foot cycle position, 0..1. */
  phase: number;
  /** How far the pelvis must sink for both feet to reach (stairs, long steps); smoothed. */
  drop: number;
  params: GaitParams;
  feet: [OperativeFoot, OperativeFoot];
}
export interface OperativeFeetInput {
  x: number; z: number;
  /** Floor under the player. */
  floorY: number;
  /** Pelvis facing (Babylon yaw: +z forward at 0, positive turns right). */
  feetYaw: number;
  crouch: number;
  time: number;
  teleported?: boolean;
  stairs?: boolean;
  /** Floor height under a landing spot; defaults to the player's floor. */
  floorAt?: (x: number, z: number) => number;
}

const newFoot = (): OperativeFoot => ({
  x: 0, y: 0, z: 0, yaw: 0, pitch: 0, lift: 0, swinging: false, u: 0, timed: false,
  fromX: 0, fromY: 0, fromZ: 0, fromYaw: 0, fromPitch: 0, phaseFrom: 0, rest: false, floor: 0, floorX: NaN, floorZ: NaN,
});
export function createOperativeFeet(): OperativeFeetState {
  return {
    initialized: false, time: 0, x: 0, z: 0, velX: 0, velZ: 0, speed: 0, moving: false, stair: 0, phase: 0, drop: 0,
    params: operativeGaitParams(0, 0, 1, 0), feet: [newFoot(), newFoot()],
  };
}

/** Standing placement: a bladed stance, left foot leading, squatting stably when crouched. Returns [right, forward, toe-out, pitch]. */
const standing = (foot: 0 | 1, crouch: number): readonly [number, number, number, number] => (foot === 0
  ? [-mix(0.120, 0.135, crouch), mix(0.075, 0.140, crouch), -mix(0.09, 0.13, crouch), 0]
  : [mix(0.130, 0.140, crouch), mix(-0.085, -0.050, crouch), mix(0.28, 0.22, crouch), 0.24 * crouch]);

const floorUnder = (input: OperativeFeetInput, x: number, z: number, foot?: OperativeFoot): number => {
  // A landing spot drifts a little every frame of the swing; look the terrain up only when it has really moved.
  if (foot && !input.stairs && Math.abs(foot.floorX - x) < 0.04 && Math.abs(foot.floorZ - z) < 0.04) {
    return Math.abs(foot.floor - input.floorY) <= 0.36 ? foot.floor : input.floorY;
  }
  const floor = input.floorAt?.(x, z) ?? input.floorY;
  if (foot) { foot.floor = floor; foot.floorX = x; foot.floorZ = z; }
  // A ledge or a wall top is not a step.
  return Math.abs(floor - input.floorY) <= 0.36 ? floor : input.floorY;
};

/** Keep the full sole clear when a boot straddles two treads. */
function stairBootFloor(input: OperativeFeetInput, x: number, z: number, yaw: number): number {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  return Math.max(
    floorUnder(input, x, z),
    floorUnder(input, x + fx * GAIT_FOOT.toe, z + fz * GAIT_FOOT.toe),
    floorUnder(input, x + fx * GAIT_FOOT.heel, z + fz * GAIT_FOOT.heel),
  );
}

/**
 * Advances both feet. A planted foot never moves until it lifts; a swinging foot travels to where the body will be.
 * Moving players step with distance travelled; a standing player steps only to square up.
 */
export function stepOperativeFeet(state: OperativeFeetState, input: OperativeFeetInput): void {
  const sin = Math.sin(input.feetYaw), cos = Math.cos(input.feetYaw);
  const spot = (right: number, forward: number): [number, number] => [input.x + cos * right + sin * forward, input.z - sin * right + cos * forward];
  const jump = Math.hypot(input.x - state.x, input.z - state.z);
  if (!state.initialized || input.teleported || jump > 1.5) {
    state.initialized = true;
    state.time = input.time;
    state.x = input.x; state.z = input.z;
    state.velX = state.velZ = state.speed = state.drop = 0;
    state.moving = false;
    state.stair = input.stairs ? 1 : 0;
    state.phase = 0;
    state.feet.forEach((foot, i) => {
      const [right, forward, out, pitch] = standing(i as 0 | 1, input.crouch);
      [foot.x, foot.z] = spot(right, forward);
      foot.y = input.stairs ? stairBootFloor(input, foot.x, foot.z, input.feetYaw + out) : floorUnder(input, foot.x, foot.z);
      foot.yaw = input.feetYaw + out; foot.pitch = input.stairs ? 0 : pitch; foot.lift = 0; foot.swinging = false; foot.u = 0; foot.rest = false;
    });
    return;
  }
  const dt = clamp(input.time - state.time, 0, 0.1);
  state.time = input.time;
  if (dt <= 0) return;
  const dx = input.x - state.x, dz = input.z - state.z, travel = Math.hypot(dx, dz);
  state.x = input.x; state.z = input.z;
  const follow = 1 - Math.exp(-dt * 22);
  state.velX = mix(state.velX, dx / dt, follow);
  state.velZ = mix(state.velZ, dz / dt, follow);
  state.speed = Math.hypot(state.velX, state.velZ);
  const wasMoving = state.moving;
  state.moving = state.speed > (wasMoving ? 0.30 : 0.45);
  const dirX = state.speed > 0.05 ? state.velX / state.speed : sin, dirZ = state.speed > 0.05 ? state.velZ / state.speed : cos;
  const forward = dirX * sin + dirZ * cos, lateral = dirX * cos - dirZ * sin;
  state.stair = mix(state.stair, input.stairs ? 1 : 0, 1 - Math.exp(-dt * 15));
  const p = state.params = operativeGaitParams(state.speed, input.crouch, forward, lateral, state.stair);

  if (state.moving) {
    if (!wasMoving) {
      // Lead off with whichever foot is free, else the one trailing along the travel direction.
      const behind = (foot: OperativeFoot) => (foot.x - input.x) * dirX + (foot.z - input.z) * dirZ;
      const free = state.feet.findIndex((foot) => foot.swinging);
      const first = free >= 0 ? free : Math.abs(lateral) > .72 ? (lateral > 0 ? 1 : 0) : behind(state.feet[0]) <= behind(state.feet[1]) ? 0 : 1;
      const swung = free >= 0 ? state.feet[first].u * (1 - p.duty) * 0.8 : 0;
      state.phase = frac(p.duty + 1e-4 + swung - first * 0.5);
      for (const foot of state.feet) {
        foot.timed = false;
        if (foot.swinging) foot.phaseFrom = p.duty;
      }
    }
    state.phase = frac(state.phase + travel / p.stride);
  }

  state.feet.forEach((foot, i) => {
    const other = state.feet[1 - i];
    const lift = (timed: boolean, at: number) => {
      foot.swinging = true; foot.timed = timed; foot.u = 0; foot.phaseFrom = at;
      foot.fromX = foot.x; foot.fromY = foot.y; foot.fromZ = foot.z; foot.fromYaw = foot.yaw; foot.fromPitch = foot.pitch;
    };
    const side = i === 0 ? -1 : 1;
    if (state.moving) {
      const phase = frac(state.phase + i * 0.5);
      const neutralX = input.x + cos * side * p.width, neutralZ = input.z - sin * side * p.width;
      const latRatio = Math.abs(lateral);
      if (!foot.swinging) {
        // A planted foot left too far behind by a sharp turn, stairs, or reversal steps at once.
        const reach = Math.hypot(foot.x - neutralX, foot.z - neutralZ);
        const sideOffset = ((foot.x - input.x) * cos - (foot.z - input.z) * sin) * side;
        if (phase < p.duty) foot.rest = false;
        // Too late in the window for a whole swing: a quick timed step instead of a snap.
        if (phase >= p.duty && !foot.rest) lift((phase - p.duty) / (1 - p.duty) > 0.35, phase);
        else if (reach > Math.max(mix(0.58, 0.38, input.crouch), p.stance * 0.5 + Math.abs(p.bias) + 0.16) && !other.swinging) lift(true, phase);
        // A boot left far out to its own side or genuinely crossed on a strafe reversal steps in before the leg splays.
        else if ((sideOffset > Math.max(mix(0.38, 0.29, input.crouch), p.width + p.stance * 0.5 + 0.06)
          || (latRatio > 0.45 && sideOffset < mix(-0.05, 0.01, input.crouch)))
          && (!other.swinging || other.u > 0.6)) lift(true, phase);
      }
      if (foot.swinging) {
        if (foot.timed) foot.u += dt / 0.15;
        else if (phase < foot.phaseFrom - 1e-9) foot.u = 1;
        // A lifted foot is never left hanging while the body brakes: the swing takes at most 0.45 s.
        else foot.u = Math.max(foot.u + dt / 0.45, (phase - foot.phaseFrom) / Math.max(0.06, 1 - foot.phaseFrom));
        // Distance the body still covers before touchdown (a little negative on the frame that passes it).
        const left = foot.timed ? Math.max(0, 1 - foot.u) * 0.15 * state.speed : (foot.u >= 1 ? -phase : 1 - phase) * p.stride;
        const ahead = foot.timed ? p.bias + p.stance * 0.25 : p.bias + p.stance * 0.5;
        const toX = neutralX + dirX * (left + ahead), toZ = neutralZ + dirZ * (left + ahead);
        // Natural athletic toe-out so knees stay cleanly apart during crouch strafes without bow-legged splay.
        settleSwing(foot, other, side, input, toX, toZ, input.feetYaw + side * (0.06 + 0.13 * input.crouch), p, dt, latRatio);
        if (!foot.swinging) foot.rest = phase >= p.duty;
      } else {
        foot.lift = 0;
        foot.pitch = gaitFootPitch(Math.min(phase, p.duty), p);
      }
    } else {
      const [right, ahead, out, restPitch] = standing(i as 0 | 1, input.crouch);
      const pitch = restPitch * (1 - state.stair);
      const [toX, toZ] = spot(right, ahead);
      const yaw = input.feetYaw + out;
      if (!foot.swinging) {
        const off = Math.hypot(foot.x - toX, foot.z - toZ), turned = Math.abs(wrapGaitAngle(yaw - foot.yaw));
        if (!other.swinging && (off > 0.085 || turned > 0.42)) lift(true, 0);
        else {
          foot.lift = 0;
          foot.pitch = mix(foot.pitch, pitch, 1 - Math.exp(-dt * 14));
          foot.rest = false;
        }
      }
      if (foot.swinging) {
        foot.timed = true;
        foot.u += dt / mix(0.18, 0.24, input.crouch);
        settleSwing(foot, other, side, input, toX, toZ, yaw, { ...p, strike: pitch, toeOff: 0.22, lift: mix(0.055, 0.04, input.crouch), run: 0 }, dt, 0);
      }
    }
  });
}

/** A foot is a limb, not a cursor: when the landing spot jumps (a reversal, a stop) it follows at a bounded speed. */
const FOOT_SPEED = 11;

function settleSwing(foot: OperativeFoot, other: OperativeFoot, side: number, input: OperativeFeetInput, toX: number, toZ: number, yaw: number, p: GaitParams, dt: number, latRatio = 0): void {
  const u = clamp(foot.u, 0, 1), e = swingEase(u);
  const rightX = Math.cos(input.feetYaw) * side, rightZ = -Math.sin(input.feetYaw) * side;
  const fwdX = Math.sin(input.feetYaw), fwdZ = Math.cos(input.feetYaw);
  let targetX = mix(foot.fromX, toX, e), targetZ = mix(foot.fromZ, toZ, e);
  // Keep swinging feet inside a natural hip-reach envelope while airborne (fades smoothly to 0 at lift-off and
  // touchdown so boots never snap off the ground or drag right before planting).
  const airWeight = smooth(u / 0.14) * smooth((1 - u) / 0.10);
  if (airWeight > 1e-4) {
    const relX = targetX - input.x, relZ = targetZ - input.z;
    const rawLat = relX * rightX + relZ * rightZ;
    const rawFwd = relX * fwdX + relZ * fwdZ;
    let lat = clamp(rawLat, latRatio > 0.35 ? mix(0.01, 0.06, p.crouch) : mix(-0.04, 0.05, p.crouch), mix(0.38, 0.27, p.crouch));
    let fwd = rawFwd;
    const hipLat = lat - GAIT_LEG.hipHalfWidth;
    const maxReach = mix(mix(0.54, 0.64, p.run), 0.34, p.crouch) * mix(1, 0.86, input.stairs ? 1 : 0);
    const radial = Math.hypot(hipLat, fwd);
    if (radial > maxReach) {
      const s = maxReach / radial;
      lat = GAIT_LEG.hipHalfWidth + hipLat * s;
      fwd *= s;
    }
    const clampedX = input.x + rightX * lat + fwdX * fwd;
    const clampedZ = input.z + rightZ * lat + fwdZ * fwd;
    targetX = mix(targetX, clampedX, airWeight);
    targetZ = mix(targetZ, clampedZ, airWeight);
  }
  // A lateral step opens or closes the stance. A planted foot keeps its contact. Standing forward/back, a boot may pass
  // the other when staggered ahead/behind the hips; crouched or strafing, boots always keep clean side separation.
  const separation = (targetX - other.x) * rightX + (targetZ - other.z) * rightZ;
  const targetAhead = (targetX - input.x) * fwdX + (targetZ - input.z) * fwdZ;
  const otherAhead = (other.x - input.x) * fwdX + (other.z - input.z) * fwdZ;
  const staggered = targetAhead * otherAhead < 0 ? smooth(Math.min(Math.abs(targetAhead), Math.abs(otherAhead)) / 0.10) * (1 - p.crouch) : 0;
  const landFade = mix(smooth((1 - u) / 0.16), 1, p.crouch);
  const correction = Math.max(0, mix(0.11, 0.145, p.crouch) - separation) * (1 - staggered) * landFade;
  const moveX = targetX + correction * rightX - foot.x, moveZ = targetZ + correction * rightZ - foot.z;
  const scale = Math.min(1, (FOOT_SPEED * dt) / Math.max(1e-6, Math.hypot(moveX, moveZ)));
  foot.x += moveX * scale;
  foot.z += moveZ * scale;
  if (foot.u >= 1) {
    foot.swinging = false; foot.timed = false; foot.u = 0;
    foot.y = input.stairs ? stairBootFloor(input, foot.x, foot.z, yaw) : floorUnder(input, foot.x, foot.z);
    foot.yaw = yaw; foot.lift = 0; foot.pitch = p.strike;
    return;
  }
  const toY = input.stairs ? stairBootFloor(input, toX, toZ, yaw) : floorUnder(input, toX, toZ, foot);
  // Clear a step before moving over it.
  foot.y = mix(foot.fromY, toY, toY > foot.fromY ? smooth(u * 1.7) : smooth((u - 0.25) / 0.75));
  foot.yaw = foot.fromYaw + wrapGaitAngle(yaw - foot.fromYaw) * smooth(u);
  foot.lift = gaitSwingLift(u, p) + Math.abs(toY - foot.fromY) * 0.25 * Math.sin(Math.PI * u);
  const swing = gaitFootPitch(p.duty + (1 - p.duty) * u, p);
  foot.pitch = mix(foot.fromPitch, swing, smooth(u / 0.25));
  if (input.stairs) {
    // The boot can pass over a higher riser than its landing tread on a turn or reversal.
    const floor = stairBootFloor(input, foot.x, foot.z, foot.yaw);
    foot.lift = Math.max(foot.lift, floor - foot.y + .016);
  }
}

/** Ankle of a foot in the world, after its pitch about heel or ball and its swing lift. */
export function operativeAnkle(foot: OperativeFoot): { x: number; y: number; z: number } {
  const [up, ahead] = gaitAnkleOffset(foot.pitch);
  return {
    x: foot.x + Math.sin(foot.yaw) * ahead,
    y: foot.y + GAIT_FOOT.ankle + up + foot.lift,
    z: foot.z + Math.cos(foot.yaw) * ahead,
  };
}

/** Pelvis drop that lets both ankles stay within a nearly straight leg of their hip joints. */
export function operativePelvisDrop(
  hips: readonly [{ x: number; y: number; z: number }, { x: number; y: number; z: number }],
  ankles: readonly [{ x: number; y: number; z: number }, { x: number; y: number; z: number }],
  maxDrop = 0.22,
): number {
  const leg = (GAIT_LEG.thigh + GAIT_LEG.shin) * 0.996;
  let drop = 0;
  for (let i = 0; i < 2; i++) {
    const across = Math.min(leg * 0.98, Math.hypot(hips[i].x - ankles[i].x, hips[i].z - ankles[i].z));
    drop = Math.max(drop, hips[i].y - (ankles[i].y + Math.sqrt(leg * leg - across * across)));
  }
  return clamp(drop, 0, maxDrop);
}
