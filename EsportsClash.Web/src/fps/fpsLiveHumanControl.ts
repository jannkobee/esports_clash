import type { FpsPoint } from './fpsSpatialWorld.ts';
import { LIVE_CROUCH_SPEED, LIVE_RUN_SPEED, LIVE_WALK_SPEED } from './fpsLiveMovement.ts';
import { LIVE_KNIFE, LIVE_WEAPONS, type LiveEquippedWeapon, type LiveWeapon } from './fpsLiveWeapons.ts';
import { liveSprayOffset } from './fpsLiveGunplay.ts';

/**
 * A person playing one exhibition player. The browser sends the held keys and the look direction; the
 * simulation applies them on its fixed step with the same movement, ballistics, grenade physics and
 * objective rules the bots use. Nothing here reads hidden state or changes official engine behaviour:
 * an actor is only human-driven while an exhibition explicitly hands it control.
 */
export type LiveHumanSlot = 'primary' | 'secondary' | 'knife' | 'utility' | 'bomb';

export interface LiveHumanCommand {
  /** -1 back … 1 forward. */
  forward: number;
  /** -1 left … 1 right. */
  strafe: number;
  walk: boolean;
  crouch: boolean;
  /** The look the player chose (radians). The weapon's spray kick is added by the simulation. */
  yaw: number;
  pitch: number;
  /** Primary trigger held: fire, knife swing, full grenade throw. */
  fire: boolean;
  /** Secondary trigger held: sniper scope, short grenade lob. */
  alt: boolean;
  /** Use held: plant, defuse, pick up a weapon. */
  use: boolean;
  /** One-shot actions are counters: the simulation acts once on each new value. */
  jumpSeq: number;
  reloadSeq: number;
  slotSeq: number;
  slot: LiveHumanSlot;
  /** The last view reset the browser applied (see `FpsLiveSimulation.humanControl().viewSeq`). */
  viewSeq: number;
}

export function idleLiveHumanCommand(yaw = 0, pitch = 0, viewSeq = 0): LiveHumanCommand {
  return { forward: 0, strafe: 0, walk: false, crouch: false, yaw, pitch, fire: false, alt: false, use: false,
    jumpSeq: 0, reloadSeq: 0, slotSeq: 0, slot: 'primary', viewSeq };
}

/** Ground speed for the held stance and the item in hand (a drawn knife runs faster, as for the bots). */
export function liveHumanMoveSpeed(equipped: LiveEquippedWeapon, walk: boolean, crouch: boolean): number {
  if (crouch) return LIVE_CROUCH_SPEED;
  if (walk) return LIVE_WALK_SPEED;
  return equipped === 'knife' ? LIVE_KNIFE.runSpeed : LIVE_RUN_SPEED;
}

/**
 * World-space wish velocity from the held keys. Yaw follows the viewer's convention: facing is
 * (sin yaw, cos yaw) in x/z and turning right increases yaw, so "right" is (cos yaw, −sin yaw).
 * Diagonals are normalised so W+D is not faster than W.
 */
export function liveHumanWish(command: Pick<LiveHumanCommand, 'forward' | 'strafe' | 'yaw'>, speed: number): FpsPoint {
  const forward = clampUnit(command.forward), strafe = clampUnit(command.strafe);
  const x = Math.sin(command.yaw) * forward + Math.cos(command.yaw) * strafe;
  const z = Math.cos(command.yaw) * forward - Math.sin(command.yaw) * strafe;
  const length = Math.hypot(x, z);
  if (length < 1e-6) return { x: 0, z: 0 };
  return { x: x / length * speed, z: z / length * speed };
}

/** Weapons that keep firing while the trigger is held; the rest fire once per press. */
export function liveWeaponAutomatic(weapon: LiveWeapon): boolean {
  const category = LIVE_WEAPONS[weapon].category;
  return category === 'rifle' || category === 'smg' || category === 'heavy' || weapon === 'cz75';
}

/**
 * The view kick a person feels while firing: the weapon's fixed pattern (rifles and SMGs) or follow-up
 * kick (pistols, shotguns) at the current spray index, with no learned compensation: the player pulls
 * down themselves. Bolt-action rifles have none. Bullets leave along the kicked view.
 */
export function liveHumanSprayKick(weapon: LiveWeapon, sprayIndex: number, crouch = false): { yaw: number; pitch: number } {
  const offset = liveSprayOffset(weapon, Math.max(0, sprayIndex), crouch);
  return { yaw: offset.yaw, pitch: offset.pitch };
}

/** Look limits: straight up and down are excluded so the view never flips. */
export const LIVE_HUMAN_PITCH_LIMIT = 1.45;

function clampUnit(value: number): number {
  return Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
}
