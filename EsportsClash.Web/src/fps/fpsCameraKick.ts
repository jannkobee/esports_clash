/**
 * First-person camera reactions the broadcast plays for the watched player: the head snapping back from a headshot,
 * and the death cam (the view falls, tilts and turns to the killer). Display only; the simulation never reads these.
 * Angles are radians in the simulation's convention: a larger yaw turns right, a larger pitch looks up.
 */
import { Matrix, Vector3, type TargetCamera } from '@babylonjs/core';

export interface LiveViewKick { pitch: number; yaw: number; roll: number }

/** A headshot's kick is over after this long; nothing is left of it at the end. */
export const LIVE_HEADSHOT_RATTLE_SECONDS = .38;
/** How long the broadcast stays with a player who has just died before cutting away. */
export const LIVE_DEATH_CAM_SECONDS = 1.6;

const NO_KICK: LiveViewKick = { pitch: 0, yaw: 0, roll: 0 };
const ease = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The head knocked by a bullet: the view jumps up and away from the shooter within about 20 ms, swings back past
 * centre once, and settles. `side` is +1 for a shot from the player's right and -1 from the left. A lethal hit kicks
 * harder. Exactly zero outside `[0, LIVE_HEADSHOT_RATTLE_SECONDS)`.
 */
export function liveHeadshotRattle(age: number, side: number, lethal = false): LiveViewKick {
  if (!(age >= 0) || age >= LIVE_HEADSHOT_RATTLE_SECONDS) return NO_KICK;
  const strength = lethal ? 1.35 : 1, away = side < 0 ? 1 : -1;
  const rise = 1 - Math.exp(-age / .016);
  // The last 80 ms fade to nothing, so the end of the kick is not a jump.
  const fade = 1 - ease((age - (LIVE_HEADSHOT_RATTLE_SECONDS - .08)) / .08);
  const swing = Math.exp(-age / .11) * Math.cos(age * 2 * Math.PI * 5.5);
  return {
    pitch: .13 * strength * rise * Math.exp(-age / .085) * fade,
    yaw: .06 * strength * away * rise * swing * fade,
    roll: .11 * strength * away * rise * swing * fade,
  };
}

/** Which side of a player facing `yaw` a point lies on: +1 right, -1 left. */
export function liveShotSide(player: { x: number; z: number; yaw: number }, from: { x: number; z: number }): number {
  // Right of the facing is (cos yaw, -sin yaw).
  return (from.x - player.x) * Math.cos(player.yaw) - (from.z - player.z) * Math.sin(player.yaw) >= 0 ? 1 : -1;
}

export interface LiveDeathCamPose extends LiveViewKick {
  /** Metres the eye has fallen below where it was standing. */
  drop: number;
}

/**
 * The view of a player who has just died, `age` seconds after the kill: the eye falls about 0.6 m and the view tilts
 * over in the first half second, then turns to face the killer (when there is one) and holds.
 */
export function liveDeathCamPose(age: number, start: { yaw: number; pitch: number }, killer?: { yaw: number; pitch: number }): LiveDeathCamPose {
  const fall = ease(age / .5), turn = killer ? ease((age - .3) / .8) : 0;
  return {
    drop: .62 * fall,
    yaw: start.yaw + (killer ? wrap(killer.yaw - start.yaw) * turn : 0),
    pitch: start.pitch + ((killer?.pitch ?? start.pitch) - start.pitch) * turn - .12 * fall * (1 - turn),
    roll: .32 * fall,
  };
}

/**
 * Tilts a camera aimed with `setTarget` by `roll` about its view direction; 0 levels it. The roll goes through
 * `upVector`, never `rotation.z`: when `rotation.z` changes, Babylon copies the camera's whole tilt into `upVector`
 * and keeps it, which rolled every later view, first and third person alike.
 */
export function setLiveViewRoll(camera: TargetCamera, roll: number, scratch: Matrix): void {
  if (!roll) { camera.upVector.copyFrom(Vector3.UpReadOnly); return; }
  Matrix.RotationYawPitchRollToRef(camera.rotation.y, camera.rotation.x, roll, scratch);
  Vector3.TransformNormalToRef(Vector3.UpReadOnly, scratch, camera.upVector);
}
