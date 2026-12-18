import type { Mesh, TransformNode } from '@babylonjs/core';
import type { LivePlayer } from './fpsLiveActorTypes.ts';
import { liveSprayDelta } from './fpsLiveGunplay.ts';
import { LIVE_WEAPONS, type LiveEquippedWeapon, type LiveWeapon } from './fpsLiveWeapons.ts';
import { smooth01, vAdd, vMix, vSub, type Vec } from './fpsMeshSculpt.ts';
import { GRENADE_RING_PULL_X, liveViewmodelKick, utilityOverhandMotion, utilityPinPull, utilityThrowArc, utilityThrowMotion, type LiveViewmodelKick, type UtilityPinPull, type ViewmodelMotion } from './fpsOperativeMotion.ts';
import { isThrowable, switchWork, type SwitchWork, type ViewmodelSwitchView } from './fpsViewmodelSwitch.ts';
import { squeezeTriggerFinger } from './fpsViewmodelArms.ts';

/** Where the first-person arms and weapon are held, and everything that moves them. Display only. */

/**
 * The scene's view is 64 degrees tall and stretches whatever sits near a corner of the screen. Widening the arms and
 * weapon across the view by this much, without lengthening them, shows them as a 55 degree view would.
 */
export const VIEWMODEL_LENS = 1.2;
/** The point everything turns about: right of the eye, below it, and an arm's bend away. */
export const FIRST_PERSON_HOLD = [.24, -.22, .46] as const;
export const LIVE_PISTOLS: ReadonlySet<string> = new Set(['pistol', 'usp_s', 'glock', 'deagle', 'p250', 'fiveseven', 'tec9', 'cz75']);

interface Framing { /** The weapon's own origin from the eye, in the 55 degree view. */ eye: Vec; turn: Vec }
const RIFLE: Framing = { eye: [.222, -.205, .490], turn: [-.030, -.018, -.020] };
const SHORT: Framing = { eye: [.205, -.190, .520], turn: [-.03, -.045, -.05] };
const PISTOL: Framing = { eye: [.158, -.138, .555], turn: [-.03, -.17, -.17] };
const GRENADE: Framing = { eye: [.172, -.172, .50], turn: [0, 0, 0] };
/**
 * Long guns run from the bottom right corner up to just right of and below the crosshair: nearly parallel to the view,
 * seen from above and behind, with the stock off the corner of the screen. Handguns are held out in both hands.
 */
const FRAMING: Record<LiveEquippedWeapon, Framing> = {
  ak47: RIFLE, rifle: RIFLE, budget_t: RIFLE, m4a1_s: RIFLE, budget_ct: RIFLE, nova: RIFLE, negev: RIFLE,
  sniper: { eye: [.222, -.215, .500], turn: RIFLE.turn }, scout: { eye: [.218, -.205, .500], turn: RIFLE.turn },
  mag7: { eye: [.212, -.200, .510], turn: [-.03, -.030, -.03] }, smg: { eye: [.212, -.195, .510], turn: [-.03, -.035, -.04] }, mp9: SHORT, mac10: SHORT,
  pistol: PISTOL, glock: PISTOL, usp_s: PISTOL, p250: PISTOL, fiveseven: PISTOL, deagle: { eye: [.166, -.140, .560], turn: [-.03, -.26, -.18] }, cz75: PISTOL,
  tec9: { eye: [.166, -.142, .545], turn: PISTOL.turn },
  knife: { eye: [.165, -.152, .50], turn: [0, 0, 0] },
  flash: GRENADE, smoke: GRENADE, he: GRENADE, incendiary: GRENADE,
  bomb: { eye: [.185, -.285, .60], turn: [.20, -.30, .10] },
};
/** How each weapon is held: an offset of the lens from the hold point, and a turn (pitch, yaw, roll). */
export function viewmodelPose(weapon: LiveEquippedWeapon): { at: Vec; turn: Vec } {
  const { eye, turn } = FRAMING[weapon], [hx, hy, hz] = FIRST_PERSON_HOLD;
  return { at: [eye[0] * VIEWMODEL_LENS - hx, eye[1] * VIEWMODEL_LENS - hy, eye[2] - hz], turn };
}

export const KNIFE_TURN: Vec = [-.96, -.91, 0];
/** Where the free hand waits while a grenade is held. */
export const PIN_ARM_REST: Vec = [-.125, -.130, .010];

export type ViewmodelReloadFamily = 'rifle_ak' | 'rifle_stanag' | 'bullpup' | 'sniper' | 'smg' | 'shotgun_tube' | 'shotgun_mag' | 'lmg' | 'pistol' | 'other';
export interface ViewmodelReloadParts { arm: TransformNode; wrist: TransformNode; magazine: Mesh; leftArmMeshes: Mesh[]; family: ViewmodelReloadFamily; magHome: Vec }
/** The two arms as they hold the weapon, and where each hand closes on it. */
export interface ViewmodelArms { firing: TransformNode; support: TransformNode; gripAt: Vec; supportAt: Vec }
export interface WeaponViewMetadata {
  weaponRoot?: TransformNode; magazine?: Mesh; utilityKind?: string; force?: 't' | 'ct';
  /** Where a lit rag or burning fuse sits. */
  flame?: TransformNode;
  pullRing?: Mesh;
  spoon?: Mesh;
  belt?: Mesh;
  ringHome?: Vec;
  pinArm?: { node: TransformNode; lighter?: TransformNode; ring?: Mesh };
  muzzle?: TransformNode; slide?: Mesh; slideHomeZ?: number;
  /** Bolt, pump or charging handle: drawn straight back by up to `travel`. First person only. */
  action?: { parts: { mesh: Mesh; home: number }[]; travel: number };
  arms?: ViewmodelArms; reloadParts?: ViewmodelReloadParts; name?: string;
  /** The firing hand's trigger finger, which squeezes for each shot. First person only. */
  trigger?: Mesh;
}

/** Use the same ring travel for the viewmodel and for the skinned operative. */
export function poseUtilityRing(ring: Mesh, home: Vec, pin?: UtilityPinPull, hidden = false): void {
  ring.setEnabled(!hidden && !pin?.removed);
  ring.position.set(home[0] + GRENADE_RING_PULL_X * (pin?.pull ?? 0), home[1], home[2]);
}

/** Drive pistol slide blowback on firing and cleanly return to rest between shots. */
export function applyWeaponRecoilMechanics(node: TransformNode | undefined, kick: LiveViewmodelKick, sinceShot: number, empty = false): void {
  const meta = node?.metadata as WeaponViewMetadata | undefined;
  if (!meta?.slide || meta.slideHomeZ === undefined) return;
  const travel = kick.slideTravel;
  const blowback = travel > 0 && sinceShot >= 0 && sinceShot < .13
    ? Math.sin(Math.min(1, sinceShot / .028) * Math.PI * .5) * Math.exp(-Math.max(0, sinceShot - .025) * 32)
    : 0;
  meta.slide.position.z = meta.slideHomeZ - travel * (empty ? Math.max(.94, blowback) : blowback);
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 until `from`, 1 from `to`. */
const ramp = (t: number, from: number, to: number) => smooth01((t - from) / (to - from));
const pulse = (t: number, from: number, to: number) => t <= from || t >= to ? 0 : Math.sin((t - from) / (to - from) * Math.PI);

/** The palm of the working hand, from the origin of its arm. */
const WORK_PALM: Vec = [.030, .030, .035];
const AWAY: Vec = [-.10, -.46, -.18];
/** Where the working hand takes hold for each kind of action, in the weapon's frame. */
export function workPoint(item: LiveEquippedWeapon, work: SwitchWork, meta: WeaponViewMetadata): Vec {
  const slide = meta.slide?.position;
  if (work === 'slide') return [-.004, (slide?.y ?? .03) + .012, (meta.slideHomeZ ?? .03) - .062];
  if (work === 'suppressor') return [0, .030, .215];
  if (work === 'slap') return [-.038, .016, -.026];
  if (work === 'cover') return [-.004, .098, .060];
  if (work === 'bolt') return item === 'sniper' ? [.072, .028, -.034] : [.066, .022, -.026];
  if (work === 'knob') return [-.002, .066, item === 'mac10' ? .020 : .150];
  return [.046, .044, .070];
}
/** Bolts and charging handles are on the right of the weapon, so the hand that fires works them; the free hand does the rest. */
const firingHandWorks = (work: SwitchWork) => work === 'bolt' || work === 'handle';
/** Turn of the working arm when it has taken hold. */
const WORK_TURN: Record<SwitchWork, Vec> = {
  handle: [0, 0, 0], slide: [-.10, .06, -.48], cover: [-.16, .06, -.40], knob: [-.14, .06, -.42], slap: [-.10, .30, -.10], suppressor: [-.04, .14, -.06], bolt: [0, 0, 0], pump: [0, 0, 0], none: [0, 0, 0],
};
/** Carried low and aside; brought up square to the eye to be armed: [x, y, z, pitch, yaw, roll]. */
const DEVICE_RAISE = [-.045, .060, -.085, -.16, .28, -.10] as const;
const ACTION_TRAVEL_SLIDE = .034;
/** What a reload ends with. */
const RELOAD_WORK: Record<ViewmodelReloadFamily, SwitchWork> = { rifle_ak: 'handle', sniper: 'bolt', rifle_stanag: 'slap', bullpup: 'slap', lmg: 'cover', smg: 'knob', pistol: 'slide', shotgun_mag: 'pump', shotgun_tube: 'pump', other: 'none' };

/** Moves the bolt, pump, handle or slide to `amount` of its travel, on top of any blowback. */
function setAction(meta: WeaponViewMetadata, amount: number): void {
  if (meta.action) for (const { mesh, home } of meta.action.parts) mesh.position.z = home - meta.action.travel * amount;
  else if (meta.slide && meta.slideHomeZ !== undefined && amount > 0) meta.slide.position.z = Math.min(meta.slide.position.z, meta.slideHomeZ - ACTION_TRAVEL_SLIDE * amount);
}
/** Puts the working hand somewhere between the support hold (`reach` 0) and the action (`reach` 1). */
function setWorkArm(parts: ViewmodelReloadParts, from: Vec, to: Vec, reach: number, turn: Vec, away = 0): void {
  const at = vSub(vMix(from, to, reach), WORK_PALM), arc = Math.sin(clamp01(reach) * Math.PI) * .022;
  parts.arm.position.set(at[0] + AWAY[0] * away, at[1] + arc + AWAY[1] * away, at[2] + AWAY[2] * away);
  parts.arm.rotation.set(turn[0] * reach, turn[1] * reach, turn[2] * reach);
  parts.wrist.rotation.set(0, 0, 0);
}

export interface ViewmodelFrame {
  player: LivePlayer;
  time: number;
  view: ViewmodelSwitchView;
  sway: ViewmodelMotion;
  /** When the pin was pulled or the rag lit. */
  pinAt: number;
  crouchPose?: number;
  releaseAt?: number;
  /** How far the device is raised to be read, 0 carried to 1 planting. */
  raise?: number;
  /** A shot the newer snapshot holds that the display clock has not reached yet. */
  nextShotAt?: number;
}
/** The squeeze leads the shot by this much, so the trigger breaks as the bullet leaves (seconds). */
export const TRIGGER_LEAD = .045;
/**
 * How far the trigger is squeezed (0–1) on the display clock: it is pressed over TRIGGER_LEAD before a coming shot,
 * breaks at the shot itself, and is let out over the next 0.1 s unless the next shot keeps it down.
 */
export function viewmodelTriggerSqueeze(time: number, lastShot: number, nextShotAt?: number): number {
  const pressing = nextShotAt !== undefined && nextShotAt >= time ? smooth01(1 - (nextShotAt - time) / TRIGGER_LEAD) : 0;
  const since = time - lastShot, held = since >= 0 ? 1 - smooth01((since - .03) / .07) : 0;
  return Math.max(pressing, held);
}
/** How far the reload brings each family up to the eye: [x, y, z, pitch, yaw, roll]. */
const RELOAD_LIFT: Record<ViewmodelReloadFamily, readonly number[]> = {
  rifle_ak: [-.050, .072, .150, -.26, -.10, -.34], rifle_stanag: [-.050, .078, .140, -.24, -.10, -.36], sniper: [-.045, .060, .150, -.20, -.12, -.34],
  // Its magazine is behind the grip, so the gun comes further forward and up, and less muzzle-high, to show the well.
  bullpup: [-.070, .100, .190, -.12, -.16, -.46],
  smg: [-.035, .060, .100, -.22, -.10, -.34], shotgun_tube: [-.045, .085, .130, -.22, -.14, -.40], shotgun_mag: [-.040, .080, .120, -.24, -.10, -.34],
  lmg: [-.045, .085, .160, -.14, -.12, -.20], pistol: [-.025, .034, .010, -.26, -.10, -.34], other: [0, 0, 0, 0, 0, 0],
};

/**
 * Puts the arms and weapon where they are this frame. Everything is in the camera's frame, so the weapon inherits the
 * look, the aim recoil and every cut; the camera and the crosshair never move with it.
 */
export function poseViewmodel(root: TransformNode, f: ViewmodelFrame): void {
  const { player: p, time, view, sway } = f, item = view.show, meta = root.metadata as WeaponViewMetadata, sw = view.pose;
  const inUse = item === p.equipped, firearm = Object.hasOwn(LIVE_WEAPONS, item), throwable = isThrowable(item);
  const { arms, reloadParts } = meta;
  const throwMotion = throwable && !p.utilityPrep && p.throwKind === item
    ? utilityThrowMotion(time, p.throwAt, p.throwKind, f.releaseAt)
    : undefined;
  meta.weaponRoot?.setEnabled(!view.empty && !throwMotion?.released);

  // --- Grenades: the pin and the throw ---
  const armed = inUse && (p.utilityPrep?.phase === 'pin' || p.utilityPrep?.phase === 'ready');
  const pull = inUse && meta.pinArm?.ring ? utilityPinPull(p, time, f.pinAt) : undefined;
  const brace = pull?.brace ?? 0, tug = pull?.kick ?? 0;
  const heft = item === 'he' ? 1.10 : item === 'incendiary' ? 1.06 : item === 'flash' ? .91 : 1;
  const lift = throwMotion ? Math.sin(throwMotion.cast * Math.PI) * heft : 0;
  const release = throwMotion ? throwMotion.cast * Math.pow(1 - throwMotion.recovery, 1.35) : 0;
  // Raised as the pin comes out, and held there until the arm comes through.
  const pin = armed ? ramp(time - f.pinAt, 0, .16) : throwMotion ? 1 - throwMotion.cast : 0;
  const arc = utilityThrowArc(throwable ? p.utilityPrep?.throwStyle ?? p.throwStyle : undefined);
  const underhand = arc === 'underhand', medium = arc === 'medium';
  const overhand = throwMotion && arc === 'overhand' ? utilityOverhandMotion(throwMotion) : undefined;
  const { coil = 0, drive = 0, follow = 0 } = overhand ?? {};

  // --- Shots ---
  const sinceShot = firearm && !view.switching ? time - p.lastShot : Infinity, kickOf = firearm ? liveViewmodelKick(item) : undefined;
  const blow = kickOf && sinceShot >= 0 && sinceShot < 2 ? Math.sin(Math.min(1, sinceShot / .035) * Math.PI * .5) * Math.exp(-Math.max(0, sinceShot - .02) * kickOf.decay) : 0;
  const spray = kickOf && sinceShot >= 0 && sinceShot < .22 ? Math.exp(-sinceShot * 16) : 0;
  const sprayStep = firearm ? liveSprayDelta(item as LiveWeapon, Math.max(1, Math.round(p.sprayIndex ?? 1)), !!p.crouch) : { pitch: 0, yaw: 0 };
  const side = Math.abs(sprayStep.yaw) > .0004 ? Math.sign(sprayStep.yaw) : ((Math.round(p.lastShot * 17) & 1) ? 1 : -1);
  const stanceScale = p.crouch ? .85 : 1;
  const kick = kickOf ? kickOf.push * blow * stanceScale : 0, kickPitch = kickOf ? kickOf.pitch * blow * stanceScale : 0;
  const kickYaw = kickOf ? (kickOf.yawKick * blow * side + Math.sin(time * 48) * kickOf.chatter * spray * .6) * stanceScale : 0;
  const kickRoll = kickOf ? (kickOf.roll * blow * side + Math.cos(time * 42) * kickOf.chatter * spray) * stanceScale : 0;
  const kickRise = kickOf ? kickPitch * .12 + Math.sin(time * 55) * kickOf.chatter * spray * .18 : 0;
  const empty = inUse && p.ammo === 0;
  if (kickOf) applyWeaponRecoilMechanics(root, kickOf, sinceShot, empty && (!p.reload || p.reload > p.reloadDuration * .20));
  if (meta.trigger) squeezeTriggerFinger(meta.trigger, firearm && inUse && !view.switching ? viewmodelTriggerSqueeze(time, p.lastShot, f.nextShotAt) : 0);
  else if (meta.slide && meta.slideHomeZ !== undefined) meta.slide.position.z = meta.slideHomeZ;

  // --- Bolt and pump between shots ---
  const bolt = item === 'sniper' || item === 'scout', pump = item === 'nova' || item === 'mag7';
  const boltAt = bolt && sinceShot >= .16 && sinceShot < .92 ? (sinceShot - .16) / .76 : 0;
  const boltReach = ramp(boltAt, .02, .22) * (1 - ramp(boltAt, .80, 1)), boltPull = ramp(boltAt, .24, .42) * (1 - ramp(boltAt, .52, .72));
  const boltTip = ramp(boltAt, 0, .25) * (1 - ramp(boltAt, .72, 1));
  const pumpAt = pump && sinceShot >= .14 && sinceShot < .62 ? (sinceShot - .14) / .48 : 0;
  const pumpPull = ramp(pumpAt, .08, .42) * (1 - ramp(pumpAt, .50, .86)), pumpTip = pulse(pumpAt, 0, 1);

  // --- Reload ---
  const progress = inUse && p.reload > 0 ? 1 - clamp01(p.reload / (p.reloadDuration || LIVE_WEAPONS[p.weapon].reload)) : 0;
  const reloading = progress > .025 && progress < .985, lifted = progress > 0 ? ramp(progress, 0, .13) * (1 - ramp(progress, .86, 1)) : 0;
  const push = reloadParts ? RELOAD_LIFT[reloadParts.family] : RELOAD_LIFT.other;
  let action = Math.max(sw.action, boltPull, pumpPull), workRoll = 0, workPitch = 0, workPull = 0, jolt = 0, workShown = false, supportShown = true, firingReach = boltReach;
  if (reloadParts && arms) {
    const family = reloadParts.family, home = reloadParts.magHome, from = arms.supportAt, tube = family === 'shotgun_tube';
    reloadParts.magazine.setEnabled(false);
    if (reloading && tube) {
      // Three shells from the belt to the gate, then the pump.
      const feeding = progress >= .10 && progress < .80, at = feeding ? ((progress - .10) / .70 * 3) % 1 : 0;
      const bring = feeding ? ramp(at, .06, .40) * (1 - ramp(at, .62, .96)) : 0, shove = pulse(at, .38, .66);
      const gate: Vec = [home[0] - .012, home[1] - .012, home[2] - .010], belt: Vec = [-.22, -.40, -.06];
      const start = ramp(progress, .025, .12), end = ramp(progress, .80, .88), racking = ramp(progress, .86, .90) * (1 - ramp(progress, .91, .96));
      const hand = vMix(vMix(from, vMix(belt, gate, bring), start), from, end);
      const palm = vSub(hand, WORK_PALM);
      reloadParts.arm.position.set(palm[0], palm[1] + shove * .022, palm[2]);
      reloadParts.arm.rotation.set(-.30 * bring, .22 * bring, 0);
      reloadParts.wrist.rotation.set(.30 * shove, .12 * bring, .20 * bring);
      const shell = vMix(belt, gate, bring);
      reloadParts.magazine.setEnabled(feeding && at > .04 && at < .56);
      reloadParts.magazine.position.set(shell[0] - .006, shell[1] + .020 + shove * .020, shell[2] + .004);
      reloadParts.magazine.rotation.set(mix(.35, Math.PI / 2, bring), 0, mix(-.4, 0, bring));
      workShown = progress < .885; supportShown = !workShown;
      action = Math.max(action, racking); workPitch = -.04 * shove; jolt = -.012 * shove;
    } else if (reloading) {
      const pouch: Vec = [-.26, -.50, -.06], curved = family === 'rifle_ak';
      const take = ramp(progress, .04, .18), drop = ramp(progress, .12, .46), bring = ramp(progress, .50, .70), slap = pulse(progress, .71, .80);
      const toAction = ramp(progress, .79, .85), letGo = ramp(progress, .925, .975), pull = ramp(progress, .85, .895) * (1 - ramp(progress, .905, .93));
      const hold: Vec = [home[0] - .002, home[1] - .038, home[2] + .002];
      // Down along the well, then away to the belt.
      const out = (k: number): Vec => [mix(home[0], pouch[0], ramp(k, .40, 1)), mix(home[1], pouch[1], k), mix(home[2], pouch[2], ramp(k, .30, 1)) + (curved ? .045 * pulse(k, 0, .7) : 0)];
      const magazine = progress < .50 ? out(drop) : out(1 - bring);
      const rocked = (curved ? .46 : .16) * (progress < .50 ? pulse(drop, 0, .8) + drop * .4 : 1 - bring);
      reloadParts.magazine.setEnabled(progress > .10 && progress < .77);
      reloadParts.magazine.position.set(magazine[0], magazine[1] + slap * .008, magazine[2]);
      reloadParts.magazine.rotation.set(rocked, 0, -.20 * (progress < .50 ? drop : 1 - bring));
      const work = family === 'pistol' && !meta.slide ? 'knob' : RELOAD_WORK[family], drags = work === 'slide' || work === 'knob';
      const point = workPoint(item, work, meta), ownHand = firingHandWorks(work) || work === 'pump';
      const onMagazine: Vec = vAdd(vSub(magazine, home), hold);
      // A well behind the firing hand (a bullpup's) is reached around that hand, out to its left and below it.
      const behind = home[2] < arms.gripAt[2] - .04, around = (k: number): Vec => (behind ? [-.070 * Math.sin(Math.PI * k), -.035 * Math.sin(Math.PI * k), 0] : [0, 0, 0]);
      if (progress < .79) {
        const at = vSub(vAdd(vMix(from, [onMagazine[0], onMagazine[1] + slap * .040, onMagazine[2]], take), around(take)), WORK_PALM);
        reloadParts.arm.position.set(at[0], at[1], at[2]);
        reloadParts.arm.rotation.set(-.16 * take - .16 * drop * (1 - bring), .18 * take, .14 * drop * (1 - bring) - .12 * slap);
        reloadParts.wrist.rotation.set(slap * .30, 0, .10 * slap);
      } else if (ownHand) {
        // The free hand goes back to the fore-end, and the other works the action.
        const back = ramp(progress, .79, .87), at = vSub(vMix(hold, from, back), WORK_PALM);
        reloadParts.arm.position.set(at[0], at[1], at[2]);
        reloadParts.arm.rotation.set(-.16 * (1 - back), .18 * (1 - back), 0);
        reloadParts.wrist.rotation.set(0, 0, 0);
        if (work !== 'pump') firingReach = ramp(progress, .80, .86) * (1 - ramp(progress, .92, .97));
      } else {
        const start = vAdd(vMix(hold, point, toAction), around(toAction)), dragged: Vec = [start[0], start[1], start[2] - (drags ? (meta.action?.travel ?? ACTION_TRAVEL_SLIDE) * pull : 0)];
        const turn = WORK_TURN[work], k = toAction * (1 - letGo), at = vSub(vMix(dragged, from, letGo), WORK_PALM);
        reloadParts.arm.position.set(at[0], at[1] + .03 * pulse(toAction, 0, 1) + .02 * pulse(letGo, 0, 1), at[2]);
        reloadParts.arm.rotation.set(turn[0] * k - .16 * (1 - toAction), turn[1] * k + .18 * (1 - toAction), turn[2] * k);
        reloadParts.wrist.rotation.set(0, 0, 0);
      }
      workShown = !(ownHand && progress >= .87); supportShown = !workShown;
      action = Math.max(action, pull);
      // The gun rolls back from the hand at the well towards the hand on the action.
      workRoll = -.06 * slap + .34 * toAction * (1 - ramp(progress, .90, .97));
      workPitch = -.05 * slap + .05 * pull; workPull = .030 * pull; jolt = .020 * slap;
    } else {
      // --- A switch that needs a hand on the action ---
      const work = switchWork(item);
      if (view.switching && sw.work > .02 && firingHandWorks(work)) firingReach = Math.max(firingReach, sw.work);
      else if (view.switching && sw.work > .02 && work !== 'pump' && work !== 'none') {
        const point = workPoint(item, work, meta), travel = work === 'slap' || work === 'cover' || work === 'suppressor' ? 0 : (meta.action?.travel ?? ACTION_TRAVEL_SLIDE) * sw.action;
        setWorkArm(reloadParts, from, [point[0], point[1], point[2] - travel], sw.work, WORK_TURN[work], sw.free);
        // A last twist of the suppressor.
        if (work === 'suppressor') reloadParts.wrist.rotation.set(0, 0, (1 - sw.work) * -.5);
        workShown = true; supportShown = false;
      }
    }
    reloadParts.arm.setEnabled(workShown);
    for (const mesh of reloadParts.leftArmMeshes) mesh.setEnabled(supportShown);
    // The gun's own magazine is out from the moment it drops until its replacement is slapped home.
    meta.magazine?.setEnabled(!(reloading && !tube && progress > .10 && progress < .77));
  }
  // A reciprocating handle travels with the carrier. Reload and pump gestures own the hand targets.
  const cycle = inUse && !reloading && !view.switching && sinceShot >= 0 && sinceShot < .091
    ? Math.sin(Math.PI * Math.sqrt(sinceShot / .091)) : 0;
  const reciprocating = item === 'ak47' || item === 'rifle' || item === 'mac10' || item === 'tec9';
  setAction(meta, reciprocating ? Math.max(action, cycle * .78) : action);
  if (meta.belt) {
    meta.belt.setEnabled(!empty && !(reloading && progress > .10 && progress < .77));
    meta.belt.position.y = .0056 * cycle;
    meta.belt.position.x = .0027 * cycle;
  }

  // --- The arms themselves ---
  if (arms) {
    if (firingReach > 0 && meta.action) {
      const to = vSub(workPoint(item, bolt ? 'bolt' : 'handle', meta), arms.gripAt), drag = meta.action.travel * action;
      arms.firing.position.set(to[0] * firingReach + .02 * pulse(firingReach, 0, 1), to[1] * firingReach, (to[2] - drag) * firingReach);
      arms.firing.rotation.set(0, 0, -.18 * firingReach);
    } else { arms.firing.position.setAll(0); arms.firing.rotation.setAll(0); }
    const pumped = pump && meta.action ? meta.action.travel * action : 0, gone = view.switching && !workShown ? sw.free : 0;
    if (!meta.pinArm) {
      arms.support.position.set(AWAY[0] * gone, AWAY[1] * gone, AWAY[2] * gone - pumped);
      arms.support.rotation.set(.30 * gone, 0, -.20 * gone);
    }
  }
  if (meta.weaponRoot && (throwable || item === 'knife')) {
    if (throwable) meta.weaponRoot.rotation.y = sw.spin;
    else meta.weaponRoot.rotation.x = KNIFE_TURN[0] + sw.spin;
  }
  if (meta.pinArm) {
    const [rx, ry, rz] = PIN_ARM_REST;
    const { node, ring } = meta.pinArm;
    const age = time - f.pinAt;
    const reach = ring ? pull?.reach ?? 0 : ramp(age, 0, .16) * (1 - ramp(age, .36, .58));
    let x = 0, y = 0, z = 0;
    if (ring && meta.ringHome) {
      const home = meta.ringHome;
      poseUtilityRing(ring, home, pull, !!throwMotion || view.empty);
      const sin = Math.sin(sw.spin), cos = Math.cos(sw.spin);
      // The gun can turn during its draw, so move the free hand with the actual ring.
      x = ring.position.x * cos + ring.position.z * sin - home[0];
      y = ring.position.y - home[1];
      z = ring.position.z * cos - ring.position.x * sin - home[2];
    }
    node.position.set(rx * (1 - reach) + x * reach + AWAY[0] * .6 * sw.free * (1 - reach),
      ry * (1 - reach) + y * reach + AWAY[1] * .7 * sw.free * (1 - reach),
      rz * (1 - reach) + z * reach + AWAY[2] * .6 * sw.free * (1 - reach));
    // Counterbalance the throwing arm with the free elbow, then tuck it away on the drive.
    node.position.x += -.13 * coil + .06 * follow;
    node.position.y += -.08 * coil - .10 * drive;
    node.position.z += .16 * coil - .12 * drive - .04 * follow;
  }

  // --- The whole weapon ---
  const swingAge = item === 'knife' && inUse && !view.switching ? time - p.lastSwing : -1;
  const swing = swingAge >= 0 && swingAge < .35 ? Math.sin(swingAge / .35 * Math.PI) : 0;
  const plant = item === 'bomb' && inUse ? Math.min(1, p.channel / 3.2) : 0;
  const under = underhand ? pin * .07 + lift * .11 - release * .11 : 0;
  const over = throwable && arc === 'overhand' ? pin * .04 + .16 * coil + .095 * drive - .15 * follow : 0;
  const throwPitch = underhand ? pin * .22 + lift * .21 - release * .55
    : medium ? pin * .06 - release * .35 : -pin * .16 - .36 * coil + .19 * drive + .55 * follow;
  const throwYaw = medium ? -lift * .25 + release * .4 : .23 * coil - .18 * drive - .40 * follow;
  const throwRoll = underhand ? lift * .12 - release * .21
    : medium ? -lift * .18 + release * .30 : -.18 * coil + .09 * drive + .32 * follow;
  const grenadeX = .050 * tug + .062 * coil - .070 * drive - .170 * follow - (medium ? lift * .08 - release * .12 : 0);
  const grenadeY = over - under + .011 * brace - .006 * tug;
  const grenadeZ = -.067 * brace - .088 * tug - .151 * coil + .142 * drive + .025 * follow;
  const crouch = firearm ? f.crouchPose ?? Number(!!p.crouch) : 0;
  const pistol = LIVE_PISTOLS.has(item);
  const o = sw.offset, [hx, hy, hz] = FIRST_PERSON_HOLD, up = item === 'bomb' ? f.raise ?? 0 : 0;
  root.position.set(
    hx + sway.right + o[0] + DEVICE_RAISE[0] * up + push[0] * lifted - swing * .20 - boltTip * .030 - crouch * (pistol ? .008 : .015) + grenadeX,
    hy + sway.up + o[1] + DEVICE_RAISE[1] * up + push[1] * lifted + jolt + kickRise + boltTip * .012 - pumpTip * .010 - plant * .03 - crouch * .016 + grenadeY,
    hz + sway.forward + o[2] + DEVICE_RAISE[2] * up + push[2] * lifted - kick + swing * .16 - workPull + boltTip * .075 + pumpTip * .035 - action * (pump ? .022 : .010) - crouch * (pistol ? .014 : .025) + grenadeZ,
  );
  root.rotation.set(
    sway.pitch + o[3] + DEVICE_RAISE[3] * up + push[3] * lifted + workPitch - kickPitch + plant * .3 + throwPitch - boltTip * .06 - pumpTip * .10 + crouch * .024,
    sway.yaw + o[4] + DEVICE_RAISE[4] * up + push[4] * lifted + kickYaw + throwYaw,
    sway.roll + o[5] + DEVICE_RAISE[5] * up + push[5] * lifted + workRoll + swing * 1.1 + kickRoll + boltTip * .30 - pumpTip * .05 + throwRoll + .055 * brace - .052 * tug,
  );
}
