/**
 * Owner balance revisions for the live engine.
 *
 * A revision is a sparse map of field key → value over the built-in defaults. `applyFpsBalance` resets every field
 * to its default and applies the overrides to the engine's own rule objects, which the simulation, the bots'
 * estimates and the viewer all read; nothing keeps a second copy. One revision is active per JavaScript thread:
 * a simulation re-applies its own revision before each step, so two simulations in one thread stay correct.
 *
 * The canonical form (sorted keys, numbers rounded to 4 decimals, defaults dropped) and its SHA-256 are mirrored
 * by the API (`FpsBalanceService.php`), the official worker and the replay header.
 */
import {
  LIVE_DRAW_TIMES, LIVE_KNIFE, LIVE_MOVE_INACCURACY, LIVE_WEAPONS, captureLiveWeaponTierBase,
  type LiveWeapon, type LiveWeaponCone, type LiveWeaponStats,
} from './fpsLiveWeapons.ts';
import { LIVE_FRIENDLY_FIRE_RULES, LIVE_HE_RULES, LIVE_UTILITY_FUSES, LIVE_UTILITY_RULES } from './fpsLiveGrenades.ts';
import { LIVE_C4_RULES } from './fpsLiveBomb.ts';
import { LIVE_PLANT_RULES } from './fpsLivePlanning.ts';
import { LIVE_UTILITY_COST, LIVE_UTILITY_ROUND_BUY_LIMIT, type LiveUtilityItem } from './fpsLiveEconomy.ts';
import { liveMovementRules, setLiveMovementRules, type LiveMovementRules } from './fpsLiveMovement.ts';
import { LIVE_ECONOMY_RULES, LIVE_ROUND_RULES, activeFpsBalanceHash, setActiveFpsBalanceHash, type LiveEconomyRules, type LiveRoundRules } from './fpsLiveRules.ts';

export type FpsBalanceValue = number | string;
export type FpsBalanceOverrides = Record<string, FpsBalanceValue>;
export type FpsBalanceGroup = 'guns' | 'knife' | 'utility' | 'armor' | 'economy' | 'objective' | 'round' | 'movement';

export interface FpsBalanceFieldInfo {
  key: string; group: FpsBalanceGroup; label: string; unit: string;
  min?: number; max?: number; integer?: boolean; options?: readonly string[];
  default: FpsBalanceValue;
  /** Where the engine reads the value. */
  consumers: string;
}
interface FpsBalanceField extends Omit<FpsBalanceFieldInfo, 'default'> {
  get(): FpsBalanceValue;
  set(value: FpsBalanceValue): void;
}

/** A revision pinned to a match or replay. */
export interface FpsBalanceRevision { id?: number | string; hash: string; overrides: FpsBalanceOverrides }

// ---------------------------------------------------------------------------------------------------------------
// Fields
// ---------------------------------------------------------------------------------------------------------------
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
const weaponIds = Object.keys(LIVE_WEAPONS) as LiveWeapon[];
const builtInAccuracy = new Map(weaponIds.map(w => [w, { spread: LIVE_WEAPONS[w].spread, cone: LIVE_WEAPONS[w].cone, unscopedCone: LIVE_WEAPONS[w].unscopedCone }]));
const accuracyScales = new Map<LiveWeapon, number>(weaponIds.map(w => [w, 1]));
const scaleCone = (cone: LiveWeaponCone | undefined, k: number): LiveWeaponCone | undefined =>
  cone && { standing: cone.standing * k, intrinsic: cone.intrinsic * k, width: k === 1 ? cone.width : Math.hypot(cone.standing * k, cone.intrinsic * k) };
function setAccuracyScale(w: LiveWeapon, k: number) {
  const base = builtInAccuracy.get(w)!, stats = LIVE_WEAPONS[w] as Mutable<LiveWeaponStats>;
  accuracyScales.set(w, k);
  stats.spread = k === 1 ? base.spread : base.spread * k;
  if (base.cone) stats.cone = k === 1 ? base.cone : scaleCone(base.cone, k);
  if (base.unscopedCone) stats.unscopedCone = k === 1 ? base.unscopedCone : scaleCone(base.unscopedCone, k);
}

const num = (key: string, group: FpsBalanceGroup, label: string, unit: string, min: number, max: number,
  target: () => Record<string, unknown>, prop: string, consumers: string, integer = false): FpsBalanceField => ({
  key, group, label, unit, min, max, integer, consumers,
  get: () => target()[prop] as number,
  set: v => { target()[prop] = v as number; },
});

function weaponFields(w: LiveWeapon): FpsBalanceField[] {
  const s = () => LIVE_WEAPONS[w] as unknown as Record<string, unknown>;
  const n = LIVE_WEAPONS[w].name, k = (f: string) => `weapon.${w}.${f}`;
  const fields: FpsBalanceField[] = [
    num(k('damage'), 'guns', `${n} damage`, 'hp', 1, 300, s, 'damage', 'applyShotHit, chooseLiveAimPoint, duel forecasts, buy tiers'),
    num(k('headshotMultiplier'), 'guns', `${n} headshot multiplier`, '×', 1, 6, s, 'headshotMultiplier', 'applyShotHit, chooseLiveAimPoint'),
    num(k('armorScale'), 'guns', `${n} damage through armour`, '×', 0.05, 1, s, 'armorScale', 'damage(), chooseLiveAimPoint, buy tiers'),
    num(k('rangeLoss'), 'guns', `${n} range falloff`, 'share per 53 m', 0, 1, s, 'rangeLoss', 'liveShotDamage'),
    num(k('interval'), 'guns', `${n} time between shots`, 's', 0.03, 3, s, 'interval', 'fire cadence, duel forecasts, buy tiers'),
    num(k('reload'), 'guns', `${n} reload`, 's', 0.3, 8, s, 'reload', 'reload clock, viewer reload pose'),
    num(k('magazine'), 'guns', `${n} magazine`, 'rounds', 1, 200, s, 'magazine', 'ammo, reload decisions', true),
    num(k('reserve'), 'guns', `${n} reserve ammo`, 'rounds', 0, 400, s, 'reserve', 'ammo restock', true),
    num(k('cost'), 'guns', `${n} price`, '$', 0, 10000, s, 'cost', 'buyLiveTeam, gifts', true),
    num(k('killReward'), 'guns', `${n} kill reward`, '$', 0, 2000, s, 'killReward', 'kill payout', true),
    {
      key: k('accuracyScale'), group: 'guns', label: `${n} inaccuracy`, unit: '× built-in', min: 0.25, max: 4,
      consumers: 'shot spread, aim-zone choice',
      get: () => accuracyScales.get(w) ?? 1, set: v => setAccuracyScale(w, v as number),
    },
    num(k('moveInaccuracy'), 'guns', `${n} running inaccuracy`, 'tangent', 0, 1, () => LIVE_MOVE_INACCURACY as unknown as Record<string, unknown>, w, 'moving shot spread'),
    num(k('drawTime'), 'guns', `${n} draw time`, 's', 0.2, 3, () => LIVE_DRAW_TIMES as unknown as Record<string, unknown>, w, 'weaponReady, first- and third-person draws'),
    {
      key: k('side'), group: 'guns', label: `${n} buyable by`, unit: '', options: ['ct', 't', 'both'],
      consumers: 'canBuyLiveWeapon',
      get: () => LIVE_WEAPONS[w].side ?? 'both', set: v => { (LIVE_WEAPONS[w] as Mutable<LiveWeaponStats>).side = v as 'ct' | 't' | 'both'; },
    },
  ];
  if (LIVE_WEAPONS[w].pellets) fields.push(num(k('pellets'), 'guns', `${n} pellets`, 'per shot', 1, 20, s, 'pellets', 'liveShotDamage', true));
  return fields;
}

const knifeTarget = () => LIVE_KNIFE as unknown as Record<string, unknown>;
const utility = () => LIVE_UTILITY_RULES as unknown as Record<string, unknown>;
const he = () => LIVE_HE_RULES as unknown as Record<string, unknown>;
const c4 = () => LIVE_C4_RULES as unknown as Record<string, unknown>;
const round = () => LIVE_ROUND_RULES as unknown as Record<string, unknown>;
const economy = () => LIVE_ECONOMY_RULES as unknown as Record<string, unknown>;
const movementField = (prop: keyof LiveMovementRules, label: string, min: number, max: number): FpsBalanceField => ({
  key: `movement.${prop}`, group: 'movement', label, unit: 'm/s', min, max, consumers: 'applyMotion, route timing, gait',
  get: () => liveMovementRules()[prop], set: v => setLiveMovementRules({ ...liveMovementRules(), [prop]: v as number }),
});
const roundField = (prop: keyof LiveRoundRules, group: FpsBalanceGroup, label: string, min: number, max: number, consumers: string) =>
  num(`round.${prop}`, group, label, 's', min, max, round, prop, consumers);
const economyField = (prop: keyof LiveEconomyRules, group: FpsBalanceGroup, label: string, max: number, consumers: string) =>
  num(`economy.${prop}`, group, label, '$', 0, max, economy, prop, consumers, true);
const utilityItems: LiveUtilityItem[] = ['flash', 'smoke', 'incendiary', 'he'];

const FIELDS: readonly FpsBalanceField[] = [
  ...weaponIds.flatMap(weaponFields),
  num('knife.damage', 'knife', 'Knife damage', 'hp', 1, 200, knifeTarget, 'damage', 'knife strike'),
  num('knife.backDamage', 'knife', 'Knife damage from behind', 'hp', 1, 200, knifeTarget, 'backDamage', 'knife strike'),
  num('knife.reach', 'knife', 'Knife reach', 'm', 0.5, 3, knifeTarget, 'reach', 'knife strike, melee decisions'),
  num('knife.windup', 'knife', 'Knife wind-up', 's', 0.05, 1, knifeTarget, 'windup', 'strike timing, slash animation'),
  num('knife.interval', 'knife', 'Knife time between swings', 's', 0.2, 3, knifeTarget, 'interval', 'swing cadence'),
  num('knife.runSpeed', 'knife', 'Run speed with knife out', 'm/s', 1, 8, knifeTarget, 'runSpeed', 'movement, knife-out decisions'),
  num('knife.drawTime', 'knife', 'Knife draw time', 's', 0.2, 3, () => LIVE_DRAW_TIMES as unknown as Record<string, unknown>, 'knife', 'weaponReady, draws'),
  num('utility.smokeRadius', 'utility', 'Smoke radius', 'm', 1, 10, utility, 'smokeRadius', 'smoke volume, sight tests, rendering'),
  num('utility.smokeDuration', 'utility', 'Smoke duration', 's', 2, 40, utility, 'smokeDuration', 'smoke lifetime, planning'),
  num('utility.fireRadius', 'utility', 'Fire radius', 'm', 1, 10, utility, 'fireRadius', 'fire area, pathing cost'),
  num('utility.fireDuration', 'utility', 'Molotov burn time', 's', 1, 20, utility, 'fireDuration', 'fire lifetime'),
  num('utility.incendiaryDuration', 'utility', 'Incendiary burn time', 's', 1, 20, utility, 'incendiaryDuration', 'fire lifetime'),
  num('utility.fireDamagePerSecond', 'utility', 'Fire damage', 'hp/s', 0, 200, utility, 'fireDamagePerSecond', 'fire damage, hazard pricing'),
  num('utility.flashRadius', 'utility', 'Flash radius', 'm', 2, 60, utility, 'flashRadius', 'blinding, flash safety'),
  num('utility.flashFacingDuration', 'utility', 'Flash blind facing', 's', 0, 8, utility, 'flashFacingDuration', 'blind duration'),
  num('utility.flashTurnedDuration', 'utility', 'Flash blind turned away', 's', 0, 4, utility, 'flashTurnedDuration', 'blind duration'),
  num('utility.flashFuse', 'utility', 'Flash fuse', 's', 0.3, 5, () => LIVE_UTILITY_FUSES as unknown as Record<string, unknown>, 'flashFuse', 'detonation, throw planning'),
  num('utility.heFuse', 'utility', 'HE fuse', 's', 0.3, 5, () => LIVE_UTILITY_FUSES as unknown as Record<string, unknown>, 'heFuse', 'detonation, throw planning'),
  num('utility.heDamage', 'utility', 'HE maximum damage', 'hp', 0, 300, he, 'maxDamage', 'blast damage, bot damage estimates'),
  num('utility.heRadius', 'utility', 'HE radius', 'm', 1, 30, he, 'damageRadius', 'blast damage, bot damage estimates'),
  num('utility.heWallScale', 'utility', 'HE damage through walls', '×', 0, 1, he, 'wallDamageScale', 'blast damage'),
  num('utility.heArmorScale', 'armor', 'HE damage through armour', '×', 0.05, 1, he, 'armorScale', 'damage(), bot damage estimates'),
  num('utility.drawTime', 'utility', 'Grenade draw time', 's', 0.2, 3, () => LIVE_DRAW_TIMES as unknown as Record<string, unknown>, 'flash', 'weaponReady, draws'),
  ...utilityItems.map(item => num(`utility.cost.${item}`, 'utility', `${item === 'he' ? 'HE' : item[0].toUpperCase() + item.slice(1)} price`, '$', 0, 5000, () => LIVE_UTILITY_COST as unknown as Record<string, unknown>, item, 'buyLiveTeam', true)),
  ...utilityItems.map(item => num(`utility.limit.${item}`, 'utility', `${item === 'he' ? 'HE' : item[0].toUpperCase() + item.slice(1)} buys per round`, 'count', 0, 4, () => LIVE_UTILITY_ROUND_BUY_LIMIT as unknown as Record<string, unknown>, item, 'buyLiveTeam', true)),
  num('friendlyFire.bulletDamageScale', 'utility', 'Friendly bullet damage', '×', 0, 1, () => LIVE_FRIENDLY_FIRE_RULES as unknown as Record<string, unknown>, 'bulletDamageScale', 'damage()'),
  num('friendlyFire.teammateUtilityDamageScale', 'utility', 'Friendly utility damage', '×', 0, 1, () => LIVE_FRIENDLY_FIRE_RULES as unknown as Record<string, unknown>, 'teammateUtilityDamageScale', 'blast and fire damage, throw safety'),
  num('friendlyFire.selfUtilityDamageScale', 'utility', 'Self utility damage', '×', 0, 1, () => LIVE_FRIENDLY_FIRE_RULES as unknown as Record<string, unknown>, 'selfUtilityDamageScale', 'blast and fire damage, throw safety'),
  economyField('armorCost', 'armor', 'Armour price', 5000, 'buyLiveTeam'),
  economyField('kitCost', 'armor', 'Defuse kit price', 5000, 'buyLiveTeam'),
  economyField('startCash', 'economy', 'Starting cash', 20000, 'half and match start'),
  economyField('overtimeStartCash', 'economy', 'Overtime starting cash', 20000, 'overtime start'),
  economyField('cashCap', 'economy', 'Cash cap', 50000, 'every payout'),
  economyField('winReward', 'economy', 'Round win reward', 10000, 'round end'),
  economyField('objectiveWinReward', 'economy', 'Detonation or defuse win reward', 10000, 'round end'),
  economyField('lossBase', 'economy', 'Loss bonus base', 10000, 'round end, buy forecasts'),
  economyField('lossStep', 'economy', 'Loss bonus step', 5000, 'round end, buy forecasts'),
  economyField('lossMax', 'economy', 'Loss bonus maximum', 10000, 'round end, buy forecasts'),
  economyField('plantLossBonus', 'economy', 'Attackers\' plant bonus on a loss', 5000, 'round end'),
  economyField('plantReward', 'economy', 'Planter reward', 5000, 'plant'),
  economyField('otherKillReward', 'economy', 'Knife and grenade kill reward', 5000, 'kill payout'),
  roundField('roundSeconds', 'round', 'Round time', 20, 300, 'round clock, clock-aware decisions'),
  roundField('freezeSeconds', 'round', 'Freeze time', 2, 60, 'freeze clock'),
  roundField('postRoundSeconds', 'round', 'Post-round time', 2, 30, 'post-round clock'),
  roundField('bombFuseSeconds', 'objective', 'Device fuse', 10, 120, 'bomb clock, retake and save decisions'),
  roundField('defuseSeconds', 'objective', 'Defuse time', 2, 30, 'defuse, retake and save decisions'),
  roundField('kitDefuseSeconds', 'objective', 'Defuse time with kit', 1, 30, 'defuse, retake and save decisions'),
  num('objective.plantSeconds', 'objective', 'Plant time', 's', 0.5, 15, () => LIVE_PLANT_RULES as unknown as Record<string, unknown>, 'seconds', 'plant channel, plant planning'),
  num('objective.bombDrawTime', 'objective', 'Device draw time', 's', 0.2, 3, () => LIVE_DRAW_TIMES as unknown as Record<string, unknown>, 'bomb', 'weaponReady, draws'),
  num('objective.c4Radius', 'objective', 'Device blast radius', 'm', 5, 80, c4, 'radius', 'blast damage, escape planning'),
  num('objective.c4SafeDistance', 'objective', 'Device safe distance', 'm', 5, 90, c4, 'safeDistance', 'escape planning'),
  num('objective.c4Damage', 'objective', 'Device maximum damage', 'hp', 0, 2000, c4, 'maxDamage', 'blast damage'),
  num('objective.c4ArmorScale', 'armor', 'Device damage through armour', '×', 0.05, 1, c4, 'armorScale', 'blast damage'),
  num('objective.c4CoverScale', 'objective', 'Device damage behind cover', '×', 0, 1, c4, 'coverScale', 'blast damage'),
  movementField('runSpeed', 'Run speed', 1, 8),
  movementField('walkSpeed', 'Walk speed', 0.5, 5),
  movementField('crouchSpeed', 'Crouch speed', 0.3, 5),
  movementField('jumpSpeed', 'Jump travel speed', 0.5, 8),
  movementField('jumpVelocity', 'Jump launch speed', 1, 10),
  movementField('jumpGravity', 'Jump gravity', 4, 40),
  movementField('scopedWalkSpeed', 'Scoped walk speed', 0.3, 5),
  movementField('reloadMoveSpeed', 'Reload move speed', 0.5, 8),
];
const FIELD_BY_KEY = new Map(FIELDS.map(f => [f.key, f]));

// Grenades share one draw time: keep the four in step.
const grenadeDraw = FIELD_BY_KEY.get('utility.drawTime')!;
const setGrenadeDraw = grenadeDraw.set;
grenadeDraw.set = v => { setGrenadeDraw(v); LIVE_DRAW_TIMES.smoke = LIVE_DRAW_TIMES.he = LIVE_DRAW_TIMES.incendiary = v as number; };

captureLiveWeaponTierBase();
const DEFAULTS = new Map(FIELDS.map(f => [f.key, f.get()]));

/** The editable fields with their built-in values (the owner console's registry). */
export function fpsBalanceRegistry(): FpsBalanceFieldInfo[] {
  return FIELDS.map(({ get: _get, set: _set, ...info }) => ({ ...info, default: DEFAULTS.get(info.key)! }));
}

// ---------------------------------------------------------------------------------------------------------------
// Canonical form and hash
// ---------------------------------------------------------------------------------------------------------------
const round4 = (v: number) => Math.round(v * 1e4) / 1e4;

export interface FpsBalanceValidation { ok: boolean; errors: string[]; overrides: FpsBalanceOverrides }
/** Validate and canonicalise overrides: unknown keys and out-of-range values are errors; defaults are dropped. */
export function normalizeFpsBalance(input: unknown): FpsBalanceValidation {
  const errors: string[] = [], out: FpsBalanceOverrides = {};
  if (input === null || input === undefined) return { ok: true, errors, overrides: out };
  if (typeof input !== 'object' || Array.isArray(input)) return { ok: false, errors: ['Balance overrides must be an object.'], overrides: out };
  for (const key of Object.keys(input as object).sort()) {
    const field = FIELD_BY_KEY.get(key), raw = (input as Record<string, unknown>)[key];
    if (!field) { errors.push(`Unknown field ${key}.`); continue; }
    let value: FpsBalanceValue;
    if (field.options) {
      if (typeof raw !== 'string' || !field.options.includes(raw)) { errors.push(`${key} must be one of ${field.options.join(', ')}.`); continue; }
      value = raw;
    } else {
      if (typeof raw !== 'number' || !Number.isFinite(raw)) { errors.push(`${key} must be a number.`); continue; }
      value = field.integer ? Math.round(raw) : round4(raw);
      if ((field.min !== undefined && value < field.min) || (field.max !== undefined && value > field.max)) {
        errors.push(`${key} must be between ${field.min} and ${field.max}.`); continue;
      }
    }
    if (value !== DEFAULTS.get(key)) out[key] = value;
  }
  return { ok: errors.length === 0, errors, overrides: out };
}

/** Sorted-key JSON of canonical overrides. */
export const canonicalFpsBalance = (overrides: FpsBalanceOverrides): string =>
  JSON.stringify(Object.fromEntries(Object.keys(overrides).sort().map(k => [k, overrides[k]])));

/** SHA-256 hex of the canonical form; the empty revision (built-in rules) hashes to "". */
export function fpsBalanceHash(overrides: FpsBalanceOverrides): string {
  return Object.keys(overrides).length ? sha256Hex(canonicalFpsBalance(overrides)) : '';
}

// ---------------------------------------------------------------------------------------------------------------
// Apply
// ---------------------------------------------------------------------------------------------------------------
/**
 * Make `overrides` the rules of this thread. Resets every field to its built-in value first, so revisions never
 * stack. Returns the revision's hash. Throws on invalid overrides: a match never runs on partly applied rules.
 */
export function applyFpsBalance(overrides: FpsBalanceOverrides | undefined, expectedHash?: string): string {
  const { ok, errors, overrides: canonical } = normalizeFpsBalance(overrides ?? {});
  if (!ok) throw new Error(`Invalid balance revision: ${errors.join(' ')}`);
  const hash = fpsBalanceHash(canonical);
  if (expectedHash !== undefined && expectedHash !== hash) throw new Error(`Balance revision hash mismatch (${expectedHash || 'built-in'} expected, ${hash || 'built-in'} computed).`);
  if (hash === activeFpsBalanceHash()) return hash;
  for (const field of FIELDS) {
    const value = Object.hasOwn(canonical, field.key) ? canonical[field.key] : DEFAULTS.get(field.key)!;
    if (field.get() !== value) field.set(value);
  }
  setActiveFpsBalanceHash(hash);
  return hash;
}

/** Built-in rules (used when leaving a replay or a draft). */
export const resetFpsBalance = (): string => applyFpsBalance({});

/** Current value of a field under the active revision. */
export const fpsBalanceValue = (key: string): FpsBalanceValue | undefined => FIELD_BY_KEY.get(key)?.get();

/** Field-by-field difference of two revisions, for the owner's diff and match reports. */
export function diffFpsBalance(before: FpsBalanceOverrides, after: FpsBalanceOverrides): { key: string; label: string; from: FpsBalanceValue; to: FpsBalanceValue }[] {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  return keys.map(key => ({
    key, label: FIELD_BY_KEY.get(key)?.label ?? key,
    from: before[key] ?? DEFAULTS.get(key)!, to: after[key] ?? DEFAULTS.get(key)!,
  })).filter(d => d.from !== d.to);
}

// ---------------------------------------------------------------------------------------------------------------
// SHA-256 (synchronous; the browser, the worker and tests must agree without async crypto)
// ---------------------------------------------------------------------------------------------------------------
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
export function sha256Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLength = bytes.length * 8;
  const padded = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  padded.set(bytes); padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(padded.length - 4, bitLength >>> 0);
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  return [...h].map(x => x.toString(16).padStart(8, '0')).join('');
}
