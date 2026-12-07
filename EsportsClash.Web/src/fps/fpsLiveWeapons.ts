export type LiveWeapon =
  | 'pistol' | 'smg' | 'rifle' | 'sniper'
  | 'usp_s' | 'glock' | 'deagle' | 'p250' | 'fiveseven' | 'tec9' | 'cz75'
  | 'm4a1_s' | 'ak47'
  | 'mag7' | 'nova'
  | 'mp9' | 'mac10'
  | 'negev' | 'scout' | 'budget_ct' | 'budget_t';

export type LiveEquippedWeapon = LiveWeapon | 'knife' | 'flash' | 'smoke' | 'incendiary' | 'he' | 'bomb';

/** Ready-pose physical tips measured from the drawn CT/T rigs and held-item vertices (metres).
 * Keep this import-free. Stance changes the shoulder socket as well as the item's height. */
export interface LiveHeldTip { forward:number; right:number; height:number; crouchForward:number; crouchRight:number; crouchHeight:number; pivotForward:number; pitchScale:number }
const heldTip=(forward:number,right:number,height:number,crouchForward:number,crouchRight:number,crouchHeight:number,pivotForward=0,pitchScale=1):LiveHeldTip=>({forward,right,height,crouchForward,crouchRight,crouchHeight,pivotForward,pitchScale});
export const LIVE_HELD_OBJECT_TIPS:Readonly<Record<LiveEquippedWeapon,LiveHeldTip>>=Object.freeze({
  sniper:heldTip(1.355,0.223,1.349,1.444,0.239,0.907,0.11,1),
  scout:heldTip(1.132,0.223,1.38,1.216,0.239,0.938,0.11,1),
  ak47:heldTip(1.004,0.223,1.36,1.111,0.239,0.918,0.11,1),
  rifle:heldTip(1.022,0.223,1.36,1.111,0.239,0.918,0.11,1),
  m4a1_s:heldTip(0.948,0.223,1.353,1.036,0.239,0.91,0.11,1),
  budget_t:heldTip(0.936,0.223,1.369,1.043,0.239,0.926,0.11,1),
  negev:heldTip(0.949,0.227,1.37,1.029,0.247,0.927,0.11,1),
  nova:heldTip(0.982,0.227,1.359,1.068,0.247,0.917,0.11,1),
  budget_ct:heldTip(0.83,0.223,1.362,0.915,0.239,0.92,0.11,1),
  usp_s:heldTip(0.741,0.02,1.248,0.741,0.012,0.91,0.435,0.85),
  smg:heldTip(0.689,0.223,1.343,0.788,0.24,0.901,0.11,1),
  mp9:heldTip(0.601,0.003,1.225,0.707,-0.011,0.887,0.37,0.85),
  mac10:heldTip(0.599,0.006,1.22,0.695,-0.008,0.882,0.37,0.85),
  mag7:heldTip(0.736,-0.017,1.215,0.819,-0.031,0.877,0.37,0.85),
  pistol:heldTip(0.625,0.024,1.248,0.625,0.016,0.91,0.435,0.85),
  glock:heldTip(0.625,0.024,1.248,0.625,0.016,0.91,0.435,0.85),
  deagle:heldTip(0.666,0.022,1.255,0.666,0.014,0.917,0.435,0.85),
  p250:heldTip(0.615,0.025,1.246,0.615,0.017,0.908,0.435,0.85),
  fiveseven:heldTip(0.655,0.023,1.248,0.655,0.015,0.91,0.435,0.85),
  tec9:heldTip(0.641,0.015,1.241,0.641,0.007,0.903,0.385,0.85),
  cz75:heldTip(0.585,0.019,1.243,0.585,0.011,0.905,0.385,0.85),
  knife:heldTip(0.697,0.143,1.162,0.697,0.143,0.812,0.35,0.85),
  bomb:heldTip(0.47,0.043,1.133,0.47,0.043,0.783,0.35,0.85),
  flash:heldTip(0.426,0.16,1.178,0.488,0.16,0.828,0.35,0.85),
  smoke:heldTip(0.441,0.16,1.168,0.503,0.16,0.818,0.35,0.85),
  he:heldTip(0.443,0.16,1.16,0.505,0.16,0.81,0.35,0.85),
  incendiary:heldTip(0.44,0.16,1.18,0.502,0.16,0.83,0.35,0.85),
});

export interface LiveWeaponStats {
  readonly name: string;
  readonly cost: number;
  readonly magazine: number;
  readonly reserve: number;
  readonly damage: number;
  readonly interval: number;
  /** Combined standing width. Its square is the sum of the two radial components' squares. */
  readonly spread: number;
  readonly cone?: LiveWeaponCone;
  readonly unscopedCone?: LiveWeaponCone;
  readonly reload: number;
  readonly headshotMultiplier: number;
  readonly side?: 'ct' | 't' | 'both';
  readonly category?: 'pistol' | 'smg' | 'rifle' | 'sniper' | 'shotgun' | 'heavy';
  readonly pellets?: number;
  readonly armorScale?:number;readonly rangeLoss?:number;readonly killReward?:number;
}

/** Knife is permanent secondary equipment; it never replaces or duplicates the bought gun. */
export const LIVE_KNIFE = { name: 'Dock knife', reach: 1.35, windup: .16, interval: .8, damage: 45, backDamage: 90, runSpeed: 4.65 } as const;

/**
 * Seconds from deciding to switch until the item can be used, close to CS2's deploy times. Long enough that a switch in
 * the middle of a fight costs a duel: the first- and third-person draws play over exactly this time.
 */
export const liveDrawTime = (weapon: LiveEquippedWeapon): number => {
  if (weapon === 'bomb') return 1.0;
  if (weapon === 'knife') return 0.55;
  if (weapon === 'flash' || weapon === 'smoke' || weapon === 'incendiary' || weapon === 'he') return 0.85;
  if (weapon === 'sniper') return 1.25;
  if (weapon === 'scout') return 1.1;
  if (weapon === 'negev') return 1.4;
  if (weapon === 'mag7' || weapon === 'nova') return 1.0;
  if (weapon === 'rifle' || weapon === 'm4a1_s' || weapon === 'ak47'||weapon==='budget_ct'||weapon==='budget_t') return 1.0;
  if (weapon === 'smg' || weapon === 'mp9' || weapon === 'mac10') return 0.85;
  if (weapon === 'deagle' || weapon === 'cz75') return 0.9;
  return 0.75;
};

export interface LiveWeaponCone {
  readonly standing: number;
  readonly intrinsic: number;
  readonly width: number;
}

function weaponCone(standing: number, intrinsic: number): LiveWeaponCone {
  return { standing, intrinsic, width: Math.hypot(standing, intrinsic) };
}

// Tangent slopes from CS2 weapons.vdata. See the Phase 1 handoff for modes and the legacy rifle fit.
function accuracy(standing: number, intrinsic: number, unscopedStanding?: number, unscopedIntrinsic = intrinsic) {
  const cone = weaponCone(standing, intrinsic);
  return { spread: cone.width, cone, unscopedCone: unscopedStanding === undefined ? undefined : weaponCone(unscopedStanding, unscopedIntrinsic) };
}

/** Original exhibition armory. Legacy IDs stay stable for stored/local compatibility. */
export const LIVE_WEAPONS:Record<LiveWeapon,LiveWeaponStats>={
 pistol:{name:'Peregrine P9',cost:300,magazine:12,reserve:48,damage:25,interval:.28,spread:.019,reload:1.8,headshotMultiplier:3,side:'both',category:'pistol',rangeLoss:.32,killReward:250},
 usp_s:{name:'Warden .45',cost:200,magazine:12,reserve:48,damage:25,interval:.23,...accuracy(.0049, .0015),reload:1.85,headshotMultiplier:3.1,side:'ct',category:'pistol',rangeLoss:.28,killReward:250},
 glock:{name:'Ember 9',cost:200,magazine:20,reserve:80,damage:23,interval:.20,...accuracy(.0056, .002),reload:1.7,headshotMultiplier:3,side:'t',category:'pistol',rangeLoss:.34,killReward:250},
 p250:{name:'Sidewinder 250',cost:300,magazine:13,reserve:52,damage:28,interval:.21,spread:.015,reload:1.75,headshotMultiplier:3.05,side:'both',category:'pistol',rangeLoss:.30,armorScale:.80,killReward:250},
 fiveseven:{name:'Vanguard 5.7',cost:500,magazine:20,reserve:80,damage:29,interval:.18,spread:.014,reload:1.9,headshotMultiplier:3.1,side:'ct',category:'pistol',rangeLoss:.26,armorScale:.86,killReward:250},
 tec9:{name:'Riot-9',cost:500,magazine:18,reserve:72,damage:30,interval:.17,spread:.018,reload:1.85,headshotMultiplier:3.05,side:'t',category:'pistol',rangeLoss:.28,armorScale:.85,killReward:250},
 cz75:{name:'Hornet Auto',cost:500,magazine:12,reserve:24,damage:24,interval:.105,...accuracy(.01043, .003),reload:2.25,headshotMultiplier:2.85,side:'both',category:'pistol',rangeLoss:.38,armorScale:.76,killReward:200},
 deagle:{name:'Kestrel .50',cost:700,magazine:7,reserve:35,damage:44,interval:.38,...accuracy(.0042, .002),reload:2.2,headshotMultiplier:3.2,side:'both',category:'pistol',rangeLoss:.18,armorScale:.90,killReward:250},
 rifle:{name:'Ardent AR-4',cost:2750,magazine:30,reserve:90,damage:27,interval:.105,...accuracy(.0056, .00055),reload:2.45,headshotMultiplier:3.4,category:'rifle',rangeLoss:.15,killReward:250},
 m4a1_s:{name:'Sentinel S4',cost:2950,magazine:25,reserve:75,damage:27,interval:.095,...accuracy(.0049, .0005),reload:2.45,headshotMultiplier:3.95,side:'ct',category:'rifle',armorScale:.78,rangeLoss:.14,killReward:250},
 ak47:{name:'Outrider R7',cost:2700,magazine:30,reserve:90,damage:34,interval:.100,...accuracy(.00641, .0006),reload:2.45,headshotMultiplier:4.5,side:'t',category:'rifle',armorScale:.79,rangeLoss:.14,killReward:250},
 budget_ct:{name:'Halberd B3',cost:1950,magazine:25,reserve:75,damage:24,interval:.105,spread:.014,reload:2.65,headshotMultiplier:3.75,side:'ct',category:'rifle',rangeLoss:.20,killReward:300},
 budget_t:{name:'Talon R3',cost:1800,magazine:30,reserve:90,damage:26,interval:.11,spread:.016,reload:2.6,headshotMultiplier:3.6,side:'t',category:'rifle',rangeLoss:.22,killReward:300},
 smg:{name:'Swift-25',cost:1200,magazine:25,reserve:100,damage:20,interval:.085,spread:.0175,reload:2.15,headshotMultiplier:2.5,category:'smg',rangeLoss:.42,killReward:600},
 mp9:{name:'Vector C9',cost:1300,magazine:30,reserve:120,damage:20,interval:.075,...accuracy(.009, .0006),reload:2.2,headshotMultiplier:2.6,side:'ct',category:'smg',rangeLoss:.40,killReward:600},
 mac10:{name:'Rook M10',cost:1100,magazine:30,reserve:90,damage:21,interval:.08,...accuracy(.0133, .0006),reload:2.15,headshotMultiplier:2.5,side:'t',category:'smg',rangeLoss:.43,killReward:600},
 mag7:{name:'Bastion-5',cost:1400,magazine:5,reserve:25,damage:19,interval:.90,...accuracy(.007, .04),reload:2.7,headshotMultiplier:1.8,side:'ct',category:'shotgun',pellets:8,rangeLoss:.5,killReward:700},
 nova:{name:'Wayfarer-8',cost:1150,magazine:8,reserve:32,damage:18,interval:.95,...accuracy(.007, .04),reload:3,headshotMultiplier:1.9,side:'t',category:'shotgun',pellets:8,rangeLoss:.5,killReward:700},
 sniper:{name:'Longwatch A9',cost:5200,magazine:5,reserve:20,damage:105,interval:1.45,...accuracy(.002, .0002, .0808),reload:3.4,headshotMultiplier:2,category:'sniper',armorScale:1,rangeLoss:.04,killReward:100},
 scout:{name:'Trailfinder S8',cost:1900,magazine:10,reserve:40,damage:62,interval:1.18,...accuracy(.003, .00023, .0317, .00028),reload:2.9,headshotMultiplier:2.5,category:'sniper',rangeLoss:.12,killReward:250},
 negev:{name:'Bulwark N100',cost:2200,magazine:100,reserve:200,damage:23,interval:.08,...accuracy(.01017, .002),reload:4.5,headshotMultiplier:3,category:'heavy',rangeLoss:.25,killReward:300},
};
export const LIVE_WEAPON_TIERS:Record<LiveWeapon,number>={sniper:5,scout:3,rifle:4,m4a1_s:4,ak47:4,budget_ct:3,budget_t:3,negev:3,smg:2,mp9:2,mac10:2,mag7:2,nova:2,deagle:1.9,fiveseven:1.7,tec9:1.7,cz75:1.6,p250:1.4,pistol:1,usp_s:1,glock:1};

/** Purchase exclusivity; recovered enemy equipment remains usable. Legacy IDs stay replay-compatible. */
export const LIVE_SIDE_LOADOUTS = {
  ct: { sidearm:'usp_s', ecoPistols:['deagle','fiveseven','p250','cz75'], rifle:'m4a1_s', budget:'budget_ct', smg:'mp9', shotgun:'mag7' },
  t: { sidearm:'glock', ecoPistols:['deagle','tec9','p250','cz75'], rifle:'ak47', budget:'budget_t', smg:'mac10', shotgun:'nova' },
} as const;
export function canBuyLiveWeapon(weapon:LiveWeapon,attacking:boolean):boolean {
  if(weapon==='pistol'||weapon==='rifle'||weapon==='smg')return false;
  const side=LIVE_WEAPONS[weapon].side;
  return side===undefined||side==='both'||side===(attacking?'t':'ct');
}

/**
 * Continuous 0..1 physical fit of a weapon at `range` metres, derived from its ballistic profile.
 * Used by both duel evaluation and tactical utility scoring (e.g., closing range with smoke when out-ranged).
 */
export function liveWeaponRangeFit(weapon:LiveWeapon,range:number):number {
  const d=Math.max(0,range);
  const stats=LIVE_WEAPONS[weapon];
  const cat=stats.category??'pistol';
  if(cat==='sniper'){
    if(d<6)return 0.62+0.04*d;
    return Math.max(0.78,Math.min(1,0.88+Math.min(12,d-6)*0.01));
  }
  if(cat==='rifle'){
    if(d<=28)return 0.98;
    return Math.max(0.72,0.98-(d-28)*0.0085);
  }
  if(cat==='heavy'){
    if(d<=20)return 0.94;
    return Math.max(0.45,0.94-(d-20)*0.018);
  }
  if(cat==='shotgun'){
    if(d<=8.5)return 1;
    return Math.max(0.06,Math.exp(-(d-8.5)/8.5));
  }
  if(cat==='smg'){
    if(d<=14)return 1;
    return Math.max(0.10,Math.exp(-(d-14)/18.5));
  }
  if(weapon==='deagle'){
    if(d<=24)return 0.96;
    return Math.max(0.42,0.96-(d-24)*0.02);
  }
  // Standard & eco pistols: crisp up to ~15-18m, dropping steeply past 26-40m against rifles.
  const sweetSpot=weapon==='usp_s'||weapon==='fiveseven'||weapon==='p250'||weapon==='tec9'?16.5:13.5;
  const decay=weapon==='cz75'?14.5:weapon==='glock'||weapon==='pistol'?17.5:21.5;
  if(d<=sweetSpot)return 0.95;
  return Math.max(0.10,0.95*Math.exp(-(d-sweetSpot)/decay));
}
