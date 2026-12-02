import { liveDrawTime, type LiveEquippedWeapon } from './fpsLiveWeapons.ts';
import type { LivePlayer } from './fpsLiveActorTypes.ts';

/**
 * Switching weapons in first person: the old item is put away, then the new one comes up in its own way. Display only.
 * The clock is the simulation's own `weaponReady`, so a draw always ends in the frame the weapon can be used.
 */
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const ease = (t: number) => { const c = clamp01(t); return c * c * (3 - 2 * c); };

/** Offset of the arms and weapon from where they are held, in the camera's frame: metres, then pitch, yaw and roll. */
export type SwitchOffset = readonly [x: number, y: number, z: number, pitch: number, yaw: number, roll: number];
export const SWITCH_REST: SwitchOffset = [0, 0, 0, 0, 0, 0];

/** One moment of a draw or a put-away. Every channel is 0 while the weapon is simply held. */
export interface SwitchPose {
  offset: SwitchOffset;
  /** How far the slide, bolt, pump or charging handle is drawn back. */
  action: number;
  /** How far the working hand has left its hold for the action, and whether it drags the action with it. */
  work: number;
  /** How far the free hand still is from the weapon. */
  free: number;
  /** Turn of the item in the hand, in radians: about its length for a grenade, end over end for a knife. */
  spin: number;
}
export const SWITCH_HELD: SwitchPose = { offset: SWITCH_REST, action: 0, work: 0, free: 0, spin: 0 };

/** What a hand does during a draw, and which hand does it. */
export type SwitchWork = 'handle' | 'slap' | 'bolt' | 'pump' | 'slide' | 'suppressor' | 'cover' | 'knob' | 'none';
interface SwitchStyle {
  draw: readonly (readonly [at: number, ...SwitchOffset])[];
  stow: SwitchOffset;
  work: SwitchWork;
  action?: readonly (readonly [at: number, value: number])[];
  reach?: readonly (readonly [at: number, value: number])[];
  free?: readonly (readonly [at: number, value: number])[];
  spin?: readonly (readonly [at: number, value: number])[];
}

/** Follows keys on a smooth curve that arrives at the last one at rest, and leaves the first at rest unless `moving`. */
export function followKeys(keys: readonly (readonly number[])[], at: number, channel = 1, moving = false): number {
  const last = keys.length - 1;
  if (at <= keys[0][0]) return keys[0][channel];
  if (at >= keys[last][0]) return keys[last][channel];
  let i = 0;
  while (at > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]], span = b[0] - a[0], t = (at - a[0]) / span;
  const slope = (k: number) => {
    if (k <= 0 && moving) return (keys[1][channel] - keys[0][channel]) / (keys[1][0] - keys[0][0]);
    if (k <= 0 || k >= last) return 0;
    const before = keys[k][channel] - keys[k - 1][channel], after = keys[k + 1][channel] - keys[k][channel];
    // A turning point is arrived at and left at rest, so nothing swings past its key.
    if (before * after <= 0) return 0;
    return (keys[k + 1][channel] - keys[k - 1][channel]) / (keys[k + 1][0] - keys[k - 1][0]);
  };
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[channel] + (t3 - 2 * t2 + t) * span * slope(i) + (-2 * t3 + 3 * t2) * b[channel] + (t3 - t2) * span * slope(i + 1);
}

// --- Primary ---------------------------------------------------------------------------------------------------------
/** Swung up from the sling muzzle-first, canted over, and the charging handle hauled back and let go. */
const RIFLE_HANDLE: SwitchStyle = {
  work: 'handle',
  draw: [[0, .04, -.54, .02, .02, -.40, -.30], [.30, -.03, -.005, .10, -.20, -.10, .20], [.48, -.045, .015, .11, -.15, -.05, .26], [.63, -.04, .000, .075, -.10, -.05, .30], [.73, -.03, .012, .10, -.14, -.03, .20], [.90, .002, -.006, .006, .012, .004, -.012], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.05, -.50, -.04, .02, -.40, -.34],
  reach: [[.16, 0], [.42, 1], [.72, 1], [.94, 0]],
  action: [[.48, 0], [.63, 1], [.66, 1], [.72, 0]],
};
/** Brought up from the other side muzzle-down, tipped on its side, and the bolt catch slapped home. */
const RIFLE_SLAP: SwitchStyle = {
  work: 'slap',
  draw: [[0, -.08, -.28, .00, .42, -.20, .34], [.30, -.045, .000, .11, -.16, -.03, -.26], [.50, -.055, .012, .12, -.18, -.02, -.34], [.60, -.045, .006, .115, -.14, .03, -.25], [.70, -.04, .010, .09, -.12, .00, -.22], [.90, .000, -.006, .006, .012, .002, .010], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.02, -.28, -.02, .40, -.22, .36],
  reach: [[.14, 0], [.44, .86], [.50, .78], [.58, 1], [.66, .9], [.92, 0]],
  action: [[0, 1], [.57, 1], [.62, 0]],
};
/** The big bolt gun is shouldered slowly, rolled to show its bolt, and the bolt run back and home. */
const SNIPER_BOLT: SwitchStyle = {
  work: 'bolt',
  draw: [[0, .06, -.65, -.02, .06, -.36, -.34], [.30, -.015, -.030, .09, -.10, -.10, .16], [.46, -.035, -.012, .12, -.10, -.04, .30], [.60, -.030, -.020, .10, -.07, -.04, .36], [.74, -.030, -.012, .12, -.10, -.02, .28], [.90, .002, -.010, .008, .016, .000, .010], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.06, -.62, -.05, .06, -.36, -.34],
  reach: [[.20, 0], [.42, 1], [.76, 1], [.92, 0]],
  action: [[.46, 0], [.60, 1], [.64, 1], [.75, 0]],
};
/** The light bolt gun is thrown up faster and its bolt flicked. */
const SCOUT_BOLT: SwitchStyle = {
  ...SNIPER_BOLT,
  draw: [[0, -.04, -.39, .00, .30, -.30, .30], [.26, -.020, -.006, .10, -.14, -.06, .10], [.42, -.030, .004, .12, -.12, -.03, .26], [.55, -.028, -.004, .11, -.08, -.04, .32], [.67, -.026, .002, .12, -.11, -.01, .24], [.88, .002, -.008, .006, .014, .000, .008], [1, 0, 0, 0, 0, 0, 0]],
  reach: [[.16, 0], [.38, 1], [.68, 1], [.88, 0]],
  action: [[.42, 0], [.54, 1], [.57, 1], [.67, 0]],
};
/** Lifted across the chest and racked: the pump, and the hand on it, run back and slam forward. */
const SHOTGUN_PUMP: SwitchStyle = {
  work: 'pump',
  draw: [[0, .03, -.34, .00, .34, -.16, -.22], [.32, -.025, .000, .09, -.22, -.08, -.16], [.46, -.030, .012, .10, -.26, -.06, -.12], [.60, -.028, -.012, .06, -.12, -.06, -.06], [.72, -.020, .010, .11, -.24, -.02, -.10], [.90, .000, -.008, .004, .018, .002, .006], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.03, -.32, -.02, .36, -.14, -.24],
  action: [[.44, 0], [.59, 1], [.62, 1], [.72, 0]],
};
/** Snapped up one-handed with the muzzle high; the free hand comes up and catches it. */
const SMG_CATCH: SwitchStyle = {
  work: 'none',
  draw: [[0, .07, -.37, -.04, .04, .22, .34], [.34, .015, .030, .02, -.30, .10, .24], [.56, -.004, .010, .03, -.12, -.02, .06], [.74, -.002, -.012, .005, .035, .004, -.03], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.07, -.27, -.04, .30, .12, .22],
  free: [[0, 1], [.26, 1], [.66, 0]],
};
/** The machine pistol comes up flat on its side and is rolled upright as the hand takes it. */
const MACHINE_PISTOL_ROLL: SwitchStyle = {
  ...SMG_CATCH,
  draw: [[0, .10, -.27, -.04, .10, -.30, -.95], [.32, .020, .022, .03, -.16, -.16, -.95], [.56, .004, .012, .03, -.08, -.02, -.22], [.76, -.002, -.010, .004, .03, .004, .04], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.09, -.25, -.04, .20, -.10, -.60],
  free: [[0, 1], [.34, 1], [.70, 0]],
};
/** Heaved up in two efforts, let sag, and the feed cover thumped down. */
const MACHINE_GUN_HEAVE: SwitchStyle = {
  work: 'cover',
  draw: [[0, .02, -.33, -.04, .30, -.20, -.26], [.20, .000, -.120, .03, .10, -.12, -.20], [.31, .002, -.145, .03, .13, -.11, -.19], [.50, -.030, .020, .10, -.16, -.06, -.06], [.64, -.030, .004, .11, -.10, -.03, -.02], [.70, -.028, -.022, .10, -.02, -.03, .01], [.80, -.022, -.004, .07, -.06, -.02, .00], [.93, .000, -.012, .004, .016, .002, -.006], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.03, -.34, -.04, .26, -.22, -.26],
  reach: [[.38, 0], [.58, .80], [.64, .72], [.69, 1], [.74, .86], [.93, 0]],
};

// --- Secondary -------------------------------------------------------------------------------------------------------
/** Out of the hip holster muzzle-down, up one-handed, and the slide racked by the free hand. */
const PISTOL_SLIDE: SwitchStyle = {
  work: 'slide',
  draw: [[0, .06, -.18, -.10, .80, .20, .16], [.28, -.020, .006, -.04, -.16, -.10, -.14], [.46, -.030, .014, -.04, -.20, -.12, -.18], [.60, -.026, .004, -.07, -.10, -.12, -.16], [.69, -.020, .012, -.03, -.20, -.06, -.10], [.88, .001, -.006, .003, .025, .002, .010], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.07, -.18, -.08, .85, .14, .12],
  free: [[0, 1], [.12, 1], [.40, 0]],
  reach: [[.10, 1], [.70, 1], [.92, 0]],
  action: [[.46, 0], [.60, 1], [.63, 1], [.69, 0]],
};
/** A lighter handgun is flicked out across the body. */
const PISTOL_FLICK: SwitchStyle = {
  ...PISTOL_SLIDE,
  draw: [[0, .10, -.23, -.08, .50, -.45, -.30], [.28, -.024, .010, -.03, -.20, .06, -.20], [.46, -.030, .010, -.04, -.18, -.10, -.22], [.59, -.028, .004, -.07, -.10, -.10, -.18], [.67, -.020, .012, -.03, -.22, -.04, -.10], [.88, .001, -.006, .003, .025, .002, .012], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.08, -.21, -.06, .70, -.24, -.16],
};
/** The magnum is hauled out: it overshoots, its slide takes a full pull, and it settles with its weight. */
const PISTOL_HEAVY: SwitchStyle = {
  ...PISTOL_SLIDE,
  draw: [[0, .04, -.16, -.12, 1.00, .12, .20], [.32, -.020, .030, -.06, -.46, -.06, -.10], [.46, -.034, .022, -.05, -.30, -.14, -.22], [.62, -.030, -.004, -.10, -.10, -.14, -.22], [.71, -.020, .030, -.02, -.40, -.05, -.12], [.87, .002, -.014, .006, .07, .004, .020], [.95, .001, -.003, .001, .012, .001, .004], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.05, -.17, -.10, 1.00, .10, .18],
  action: [[.46, 0], [.62, 1], [.66, 1], [.71, 0]],
};
/** The suppressed handgun comes up level and its suppressor is given a last twist. */
const PISTOL_SUPPRESSED: SwitchStyle = {
  ...PISTOL_SLIDE,
  work: 'suppressor',
  draw: [[0, .04, -.17, -.10, .70, .10, .30], [.30, -.030, .010, -.06, -.10, -.30, -.10], [.48, -.036, .016, -.07, -.10, -.36, -.18], [.66, -.034, .014, -.07, -.09, -.34, .06], [.88, .001, -.006, .002, .022, .004, .010], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.06, -.18, -.08, .80, .10, .20],
  action: undefined,
  reach: [[.10, 1], [.66, 1], [.92, 0]],
};
/** The open-bolt pistol snaps up canted, like a small machine pistol. */
const PISTOL_OPEN_BOLT: SwitchStyle = { ...MACHINE_PISTOL_ROLL, draw: [[0, .08, -.22, -.06, .50, .10, .50], [.32, .012, .022, .00, -.24, -.10, .30], [.56, .002, .008, .01, -.08, -.02, .06], [.76, -.001, -.010, .002, .03, .004, -.02], [1, 0, 0, 0, 0, 0, 0]], stow: [.07, -.20, -.06, .70, .10, .26] };

// --- Melee -----------------------------------------------------------------------------------------------------------
/** Drawn in a reverse grip and flipped over, blade outward, into a forward one. */
const KNIFE_SPIN: SwitchStyle = {
  work: 'none',
  draw: [[0, .05, -.26, -.06, .40, .30, -.40], [.34, .010, .020, .02, -.16, -.10, .16], [.72, -.004, .004, .01, .06, .03, -.07], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.06, -.36, -.04, .60, .10, .50],
  free: [[0, 1], [.20, 1], [.85, 0]],
  spin: [[0, Math.PI * 1.05], [.18, Math.PI * 1.05], [.76, -.10], [1, 0]],
};

// --- Equipment -------------------------------------------------------------------------------------------------------
const THROWN_FREE = [[0, 1], [.40, 1], [.84, 0]] as const;
/** The slim canister is plucked from the chest and rolled in the fingers. */
const FLASH_ROLL: SwitchStyle = {
  work: 'none',
  draw: [[0, -.12, -.25, -.06, .30, .35, .50], [.34, -.020, .012, .00, -.10, .10, .18], [.62, .006, .004, .01, .04, -.04, -.06], [1, 0, 0, 0, 0, 0, 0]],
  stow: [-.10, -.25, -.06, .30, .20, .34],
  free: THROWN_FREE, spin: [[.10, -Math.PI * 1.5], [.80, 0]],
};
/** The wide canister is lifted straight up by its weight, carries over, and is turned label-out. */
const SMOKE_LIFT: SwitchStyle = {
  work: 'none',
  draw: [[0, .02, -.24, -.05, -.30, .00, -.16], [.36, .004, .030, .02, .10, .00, -.08], [.56, .000, .014, .01, .06, .00, .03], [.74, .000, -.010, .00, -.03, .00, .01], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.02, -.24, -.05, -.20, .00, -.20],
  free: THROWN_FREE, spin: [[.30, Math.PI * .75], [.92, 0]],
};
/** The fragmentation grenade comes up in an open palm and the wrist is turned over. */
const HE_TURN: SwitchStyle = {
  work: 'none',
  draw: [[0, .08, -.17, -.06, .10, .20, 1.30], [.36, .010, .010, .02, -.14, .06, 1.05], [.66, -.006, .006, .02, -.06, .00, -.08], [.82, -.002, -.004, .00, .02, .00, .02], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.05, -.22, -.06, .20, .10, .50],
  free: THROWN_FREE, spin: [[0, 0], [1, 0]],
};
/** The bottle swings up by its neck and the fuel slops about before it settles. */
const MOLOTOV_SLOSH: SwitchStyle = {
  work: 'none',
  draw: [[0, .06, -.28, -.04, 1.00, .10, -.50], [.32, .006, .016, .03, -.16, .00, -.20], [.48, .000, .006, .02, .06, .00, .18], [.64, .000, .004, .01, -.02, .00, -.10], [.80, .000, .000, .00, .01, .00, .05], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.04, -.33, -.04, .60, .00, -.40],
  free: THROWN_FREE, spin: [[.16, -.9], [.70, 0]],
};
/** The thermite canister is swung round from behind the hip. */
const INCENDIARY_SWING: SwitchStyle = {
  work: 'none',
  draw: [[0, .20, -.22, -.10, .00, -.70, -.50], [.38, .020, .014, .02, -.06, -.14, -.26], [.64, -.006, .002, .01, .03, .03, .05], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.18, -.24, -.08, .10, -.40, -.30],
  free: THROWN_FREE, spin: [[.10, Math.PI], [.82, 0]],
};
/** The device is hauled up in both hands and tipped back to be read. */
const DEVICE_HAUL: SwitchStyle = {
  work: 'none',
  draw: [[0, .00, -.10, -.06, .50, .00, .12], [.24, .000, -.020, .00, .20, .00, .08], [.38, .000, -.034, .00, .24, .00, .07], [.66, .000, .012, .02, -.10, .00, -.03], [.86, .000, -.006, .00, .03, .00, .01], [1, 0, 0, 0, 0, 0, 0]],
  stow: [.02, -.15, -.05, .45, .00, .10],
};

const STYLES: Record<LiveEquippedWeapon, SwitchStyle> = {
  ak47: RIFLE_HANDLE, rifle: RIFLE_HANDLE, budget_t: RIFLE_HANDLE, m4a1_s: RIFLE_SLAP, budget_ct: RIFLE_SLAP,
  sniper: SNIPER_BOLT, scout: SCOUT_BOLT, nova: SHOTGUN_PUMP, mag7: SHOTGUN_PUMP,
  smg: SMG_CATCH, mp9: SMG_CATCH, mac10: MACHINE_PISTOL_ROLL, negev: MACHINE_GUN_HEAVE,
  pistol: PISTOL_SLIDE, glock: PISTOL_SLIDE, p250: PISTOL_FLICK, fiveseven: PISTOL_FLICK, cz75: PISTOL_FLICK,
  deagle: PISTOL_HEAVY, usp_s: PISTOL_SUPPRESSED, tec9: PISTOL_OPEN_BOLT,
  knife: KNIFE_SPIN, flash: FLASH_ROLL, smoke: SMOKE_LIFT, he: HE_TURN, incendiary: INCENDIARY_SWING, bomb: DEVICE_HAUL,
};
/** Attackers throw a bottle where defenders throw a canister. */
const styleOf = (item: LiveEquippedWeapon, attacking: boolean): SwitchStyle => item === 'incendiary' && attacking ? MOLOTOV_SLOSH : STYLES[item];
export const switchWork = (item: LiveEquippedWeapon): SwitchWork => STYLES[item].work;

/** A draw at `d` of its length (0 out of sight, 1 ready to use). */
export function drawPose(item: LiveEquippedWeapon, d: number, attacking = false): SwitchPose {
  if (d >= 1) return SWITCH_HELD;
  const style = styleOf(item, attacking), at = Math.max(0, d);
  const track = (keys: readonly (readonly [number, number])[] | undefined) => keys ? followKeys(keys, at) : 0;
  return {
    offset: [1, 2, 3, 4, 5, 6].map((c) => followKeys(style.draw, at, c, true)) as unknown as SwitchOffset,
    action: track(style.action), work: track(style.reach), free: track(style.free), spin: track(style.spin),
  };
}
/** Let go of slowly, then dropped. */
const stowCurve = (k: number) => k * k * (1.6 - .6 * k);
/** A put-away at `s` of its length (0 held, 1 out of sight). */
export function stowPose(item: LiveEquippedWeapon, s: number, attacking = false): SwitchPose {
  const k = clamp01(s), t = stowCurve(k), style = styleOf(item, attacking);
  return { ...SWITCH_HELD, offset: style.stow.map((v) => v * t) as unknown as SwitchOffset, free: style.free ? ease(k * 1.4 - .4) : 0 };
}

/** How long the old item takes to leave. A quarter of a quick draw, and never long enough to slow a heavy one. */
export const switchStowTime = (total: number): number => Math.min(.14, total * .24);
/** A change that reports no draw, such as a new round's loadout, is simply shown. */
const SHORTEST_DRAW = .12;

export interface ViewmodelSwitch {
  playerId: string;
  /** The item being used, as the simulation has it. */
  item?: LiveEquippedWeapon;
  /** The item still being put away, and whether it is still in the hand. */
  leaving?: { item: LiveEquippedWeapon; from: SwitchPose; empty: boolean };
  /** Length of the whole switch, the put-away's share, and the simulation's clock and the time when it began. */
  total: number; stow: number; began: number; at: number;
  left: number;
  /** An offset that fades, so an interrupted switch never jumps. */
  carry: SwitchOffset; carryAt: number;
  time: number; ready: number;
  pose: SwitchPose;
}
export const createViewmodelSwitch = (): ViewmodelSwitch => ({
  playerId: '', total: 0, stow: 0, began: 0, at: 0, left: 0, carry: SWITCH_REST, carryAt: -9, time: -1, ready: 0, pose: SWITCH_HELD,
});

const THROWABLE: ReadonlySet<string> = new Set(['flash', 'smoke', 'he', 'incendiary']);
export const isThrowable = (item: LiveEquippedWeapon | undefined): boolean => item !== undefined && THROWABLE.has(item);
type SwitchPlayer = Pick<LivePlayer, 'id' | 'equipped' | 'weaponReady' | 'attacking' | 'bomb' | 'primaryWeapon' | 'secondaryWeapon' | 'throwAt' | 'throwKind' | 'utilityPrep' | 'flash' | 'smoke' | 'he' | 'incendiary'>;
/** Whether an item that is no longer in use can be put away, or has been dropped, planted or thrown. */
function stillCarried(p: SwitchPlayer, item: LiveEquippedWeapon): boolean {
  if (item === 'knife') return true;
  if (item === 'bomb') return p.bomb;
  if (isThrowable(item)) return p[item as 'flash'] > 0;
  return p.primaryWeapon === item || p.secondaryWeapon === item;
}
/** Grenades are drawn and then armed; only the first part is the draw. */
const drawLength = (item: LiveEquippedWeapon, ready: number) => isThrowable(item) ? Math.min(ready, liveDrawTime(item)) : ready;
const plus = (a: SwitchOffset, b: SwitchOffset, k: number): SwitchOffset => a.map((v, i) => v + b[i] * k) as unknown as SwitchOffset;
const minus = (a: SwitchOffset, b: SwitchOffset): SwitchOffset => a.map((v, i) => v - b[i]) as unknown as SwitchOffset;
const CARRY_TIME = .12;
/**
 * A clock this far behind is not waited for. Matches recorded before 2026-12-01 stop it once the last enemy is dead.
 * More than the 0.1 s between replay frames, so a clock that is running always leads.
 */
const STALLED = .15;

export interface ViewmodelSwitchView {
  /** The item to draw this frame: the one being put away, or the one in use. */
  show: LiveEquippedWeapon;
  pose: SwitchPose;
  /** True while the shown item is not yet, or no longer, the one in use. */
  switching: boolean;
  /** The shown item has left the hand (a grenade that was thrown). */
  empty: boolean;
}

/**
 * Follows one player's weapon changes. A cut, another player, a rewind or a gap in time joins whatever is happening
 * without a put-away, because the viewer did not see the weapon that came before.
 */
export function stepViewmodelSwitch(s: ViewmodelSwitch, p: SwitchPlayer, time: number, cut = false): ViewmodelSwitchView {
  const item = p.equipped, ready = Math.max(0, p.weaponReady), attacking = p.attacking;
  const joined = cut || s.item === undefined || s.playerId !== p.id || time < s.time || time - s.time > .4;
  const throwing = p.throwAt !== undefined && time - p.throwAt < .65;
  const begin = (stow: number, total: number) => { s.total = total; s.stow = stow; s.began = ready; s.at = time; s.left = total; };
  if (joined) {
    Object.assign(s, createViewmodelSwitch(), { playerId: p.id, item });
    // Mid-draw when the camera arrives: show the rest of it. A throw's follow-through is not a draw.
    // Once a grenade is being armed its draw is over.
    const whole = liveDrawTime(item);
    if (ready > 0 && !throwing && !p.utilityPrep) { begin(0, whole); s.began = whole; s.left = Math.min(ready, whole); s.at -= whole - s.left; }
  } else if (item !== s.item) {
    const old = s.item!, length = drawLength(item, ready);
    if (length < SHORTEST_DRAW) { s.leaving = undefined; s.left = 0; s.total = 0; s.carry = SWITCH_REST; }
    else {
      const back = s.leaving && s.leaving.item === item;
      if (back) {
        // Changed back before the old one was away: it simply comes up again.
        const from = s.pose;
        s.leaving = undefined; begin(0, length);
        s.carry = minus(from.offset, drawPose(item, 0, attacking).offset); s.carryAt = time;
      } else {
        const leaving = s.leaving?.item ?? old, thrown = isThrowable(leaving) && p.throwKind === leaving && p.throwAt !== undefined && time - p.throwAt < .9;
        const carried = thrown || stillCarried(p, leaving);
        begin(carried ? switchStowTime(length) : 0, length);
        s.leaving = carried ? { item: leaving, from: s.pose, empty: thrown } : undefined;
        s.carry = SWITCH_REST;
      }
    }
    s.item = item;
  } else if (ready > s.ready + .25 && !throwing) {
    // The same kind again: a second grenade from the belt, or the same model off the floor.
    s.leaving = undefined; begin(0, drawLength(item, ready)); s.carry = SWITCH_REST;
  }
  // The simulation's clock, which only ever runs down within one switch.
  const spent = s.began - ready;
  if (s.left > 0) s.left = Math.max(0, Math.min(s.left, s.total - Math.max(0, spent), s.total + STALLED - (time - s.at)));
  // A throw restarts the clock for its follow-through, after the draw is over.
  if (throwing && isThrowable(item)) s.left = 0;
  s.time = time; s.ready = ready;
  const elapsed = s.total - s.left;
  if (s.leaving && (s.left <= 0 || elapsed >= s.stow)) s.leaving = undefined;
  let pose: SwitchPose;
  if (s.leaving) {
    // Put away from wherever it had got to, so an interrupted draw does not jump.
    const k = s.stow > 0 ? clamp01(elapsed / s.stow) : 1, from = s.leaving.from, fade = 1 - stowCurve(k);
    const target = stowPose(s.leaving.item, k, attacking);
    pose = { offset: plus(target.offset, from.offset, fade), free: Math.max(target.free, from.free * fade), spin: from.spin * fade, action: from.action * fade, work: from.work * fade };
  } else if (s.left > 0) {
    const length = s.total - s.stow;
    pose = drawPose(item, length > 0 ? clamp01((elapsed - s.stow) / length) : 1, attacking);
  } else pose = SWITCH_HELD;
  const fade = 1 - clamp01((time - s.carryAt) / CARRY_TIME);
  if (fade > 0 && s.carry !== SWITCH_REST && pose !== SWITCH_HELD) pose = { ...pose, offset: plus(pose.offset, s.carry, fade * fade * (3 - 2 * fade)) };
  s.pose = pose;
  return { show: s.leaving?.item ?? item, pose, switching: s.leaving !== undefined || s.left > 0, empty: !!s.leaving?.empty };
}
