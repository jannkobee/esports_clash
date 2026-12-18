export type OperativeForce = 'ct' | 't';
export type CtHeadgearKind = 'fast-nvg' | 'mich-visor' | 'gign-shield' | 'recon-boonie' | 'swat-cap';
export type THeadgearKind = 'phoenix-hood' | 'elite-shemagh' | 'balkan-flatcap' | 'syndicate-suit' | 'anarchist-hoodie';
export type OperativeHeadgearKind = CtHeadgearKind | THeadgearKind;

export interface OperativeFaceTraits {
  code: string;
  skin: string;
  hairOrFacial: string;
  jawWidth: number;
  jawHeight: number;
  noseWidth: number;
  noseLength: number;
  browWidth: number;
  browTilt: number;
  eyeSpacing: number;
  headScaleX: number;
  headScaleY: number;
  facialHair: 'clean' | 'stubble' | 'goatee' | 'beard' | 'heavy';
}

export const OPERATIVE_FACE_TRAITS: readonly OperativeFaceTraits[] = [
  { code: 'square-jaw', skin: '#c99772', hairOrFacial: '#2a1d17', jawWidth: 1.06, jawHeight: 1.04, noseWidth: 1.02, noseLength: 1.00, browWidth: 1.04, browTilt: -.08, eyeSpacing: 1.00, headScaleX: 1.02, headScaleY: 1.00, facialHair: 'stubble' },
  { code: 'lean-hawk', skin: '#d8ab87', hairOrFacial: '#3e2c21', jawWidth: .91, jawHeight: 1.08, noseWidth: .84, noseLength: 1.14, browWidth: .96, browTilt: -.12, eyeSpacing: .93, headScaleX: .95, headScaleY: 1.04, facialHair: 'clean' },
  { code: 'broad-heavy', skin: '#b37d58', hairOrFacial: '#1c1816', jawWidth: 1.14, jawHeight: .96, noseWidth: 1.18, noseLength: .94, browWidth: 1.14, browTilt: -.05, eyeSpacing: 1.08, headScaleX: 1.06, headScaleY: .97, facialHair: 'heavy' },
  { code: 'sharp-fox', skin: '#e0ba99', hairOrFacial: '#4f3827', jawWidth: .94, jawHeight: 1.02, noseWidth: .90, noseLength: 1.08, browWidth: .94, browTilt: -.15, eyeSpacing: 1.04, headScaleX: .97, headScaleY: 1.02, facialHair: 'goatee' },
  { code: 'rugged-vet', skin: '#9d6a49', hairOrFacial: '#342c28', jawWidth: 1.03, jawHeight: .98, noseWidth: 1.10, noseLength: 1.02, browWidth: 1.08, browTilt: -.10, eyeSpacing: .97, headScaleX: 1.00, headScaleY: .99, facialHair: 'beard' },
];

export interface OperativeStyleProfile {
  force: OperativeForce;
  code: string;
  fabric: string;
  trousers: string;
  rig: string;
  pouch: string;
  hardware: string;
  trim: string;
  boot: string;
  glove: string;
  knuckle: string;
  skin: string;
  headColor: string;
  eyePatchColor: string;
  accent: string;
  secondaryAccent: string;
  lens: string;
  hairOrFacial?: string;
  headgear: OperativeHeadgearKind;
  sleeveRolled: boolean;
  fingerless: boolean;
  face?: OperativeFaceTraits;
}

export const CT_OPERATIVE_STYLES: readonly OperativeStyleProfile[] = [
  {
    force: 'ct',
    code: 'sas-fast',
    fabric: '#23374b',
    trousers: '#1f2c3a',
    rig: '#4f5a3e',
    pouch: '#5c6648',
    hardware: '#64748b',
    trim: '#11171f',
    boot: '#151920',
    glove: '#161c24',
    knuckle: '#3b4a5e',
    skin: '#c99772',
    headColor: '#1b242e',
    eyePatchColor: '#181e24',
    accent: '#cbd5e1',
    secondaryAccent: '#dc2626',
    lens: '#1b232c',
    headgear: 'fast-nvg',
    sleeveRolled: false,
    fingerless: false,
  },
  {
    force: 'ct',
    code: 'gsg-olive',
    fabric: '#2c3e35',
    trousers: '#252d28',
    rig: '#1e2420',
    pouch: '#5a5644',
    hardware: '#71717a',
    trim: '#161b18',
    boot: '#26211c',
    glove: '#232824',
    knuckle: '#3f4940',
    skin: '#d4a37d',
    headColor: '#36453b',
    eyePatchColor: '#2b3830',
    accent: '#f59e0b',
    secondaryAccent: '#ea580c',
    lens: '#475569',
    hairOrFacial: '#3f2e24',
    headgear: 'mich-visor',
    sleeveRolled: true,
    fingerless: false,
  },
  {
    force: 'ct',
    code: 'gign-heavy',
    fabric: '#2d3948',
    trousers: '#202833',
    rig: '#171e28',
    pouch: '#414b59',
    hardware: '#94a3b8',
    trim: '#0f141c',
    boot: '#131820',
    glove: '#151b24',
    knuckle: '#475569',
    skin: '#bc8863',
    headColor: '#334155',
    eyePatchColor: '#1c2430',
    accent: '#60a5fa',
    secondaryAccent: '#38bdf8',
    lens: '#7dd3fc',
    headgear: 'gign-shield',
    sleeveRolled: false,
    fingerless: false,
  },
  {
    force: 'ct',
    code: 'recon-boonie',
    fabric: '#354956',
    trousers: '#28333c',
    rig: '#293038',
    pouch: '#585b4c',
    hardware: '#7c8691',
    trim: '#1a2026',
    boot: '#2f2922',
    glove: '#2c352f',
    knuckle: '#4a554c',
    skin: '#c48f6a',
    headColor: '#3e5143',
    eyePatchColor: '#202528',
    accent: '#4d6150',
    secondaryAccent: '#e2e8f0',
    lens: '#38bdf8',
    hairOrFacial: '#2f221b',
    headgear: 'recon-boonie',
    sleeveRolled: true,
    fingerless: true,
  },
  {
    force: 'ct',
    code: 'swat-cap',
    fabric: '#1f252e',
    trousers: '#191e26',
    rig: '#2e3746',
    pouch: '#3f4754',
    hardware: '#94a3b8',
    trim: '#10141a',
    boot: '#14171d',
    glove: '#181e27',
    knuckle: '#475569',
    skin: '#a57250',
    headColor: '#1e293b',
    eyePatchColor: '#151921',
    accent: '#2563eb',
    secondaryAccent: '#e2e8f0',
    lens: '#eab308',
    headgear: 'swat-cap',
    sleeveRolled: false,
    fingerless: false,
  },
];

export const T_OPERATIVE_STYLES: readonly OperativeStyleProfile[] = [
  {
    force: 't',
    code: 'phoenix-hood',
    fabric: '#452629',
    trousers: '#3b4034',
    rig: '#5b4d3c',
    pouch: '#4e4233',
    hardware: '#8a7e6e',
    trim: '#1b1d20',
    boot: '#8c7451',
    glove: '#3f2e22',
    knuckle: '#5c4636',
    skin: '#c99772',
    headColor: '#24272b',
    eyePatchColor: '#1e2124',
    accent: '#dc2626',
    secondaryAccent: '#d2cfc6',
    lens: '#14181e',
    hairOrFacial: '#2a1d17',
    headgear: 'phoenix-hood',
    sleeveRolled: true,
    fingerless: false,
  },
  {
    force: 't',
    code: 'elite-desert',
    fabric: '#b39d7b',
    trousers: '#443e36',
    rig: '#594c38',
    pouch: '#6d5e48',
    hardware: '#9c8c74',
    trim: '#25211c',
    boot: '#9b825d',
    glove: '#4d3b2d',
    knuckle: '#b8845f',
    skin: '#b8845f',
    headColor: '#9b3333',
    eyePatchColor: '#b8845f',
    accent: '#d6d2c7',
    secondaryAccent: '#9b3333',
    lens: '#181c24',
    hairOrFacial: '#241813',
    headgear: 'elite-shemagh',
    sleeveRolled: true,
    fingerless: true,
  },
  {
    force: 't',
    code: 'balkan-coat',
    fabric: '#3b4942',
    trousers: '#232830',
    rig: '#362921',
    pouch: '#4c3e32',
    hardware: '#8b8378',
    trim: '#181b20',
    boot: '#2b241f',
    glove: '#2c221d',
    knuckle: '#cf9e79',
    skin: '#cf9e79',
    headColor: '#444841',
    eyePatchColor: '#cf9e79',
    accent: '#cbd5e1',
    secondaryAccent: '#756756',
    lens: '#334155',
    hairOrFacial: '#382a22',
    headgear: 'balkan-flatcap',
    sleeveRolled: false,
    fingerless: true,
  },
  {
    force: 't',
    code: 'syndicate-suit',
    fabric: '#232732',
    trousers: '#1c1f27',
    rig: '#3a2921',
    pouch: '#2b221e',
    hardware: '#b4bcc6',
    trim: '#12141a',
    boot: '#18181b',
    glove: '#1d1e22',
    knuckle: '#3b3e46',
    skin: '#d6a885',
    headColor: '#221b18',
    eyePatchColor: '#d6a885',
    accent: '#991b1b',
    secondaryAccent: '#d6d9de',
    lens: '#1f2937',
    hairOrFacial: '#261d19',
    headgear: 'syndicate-suit',
    sleeveRolled: false,
    fingerless: false,
  },
  {
    force: 't',
    code: 'anarchist-hoodie',
    fabric: '#5c493e',
    trousers: '#34404d',
    rig: '#4b453c',
    pouch: '#5a5042',
    hardware: '#8b857c',
    trim: '#1c1f24',
    boot: '#5a4938',
    glove: '#2d3138',
    knuckle: '#d6d3c9',
    skin: '#be8962',
    headColor: '#5c493e',
    eyePatchColor: '#22262b',
    accent: '#d6d3c9',
    secondaryAccent: '#e5e7eb',
    lens: '#d97706',
    hairOrFacial: '#2c1e16',
    headgear: 'anarchist-hoodie',
    sleeveRolled: true,
    fingerless: true,
  },
];

export function hashOperativeId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function resolveOperativeVariantIndex(force: OperativeForce, id: string, slotHint?: number): number {
  const pool = OPERATIVE_FACE_TRAITS;
  if (typeof slotHint === 'number' && Number.isFinite(slotHint)) {
    return ((Math.trunc(slotHint) % pool.length) + pool.length) % pool.length;
  }
  return hashOperativeId(`${force}:${id}`) % pool.length;
}

/** Fontessa uses one unified CT unit outfit and one unified T unit outfit for crisp team ID, varying facial structure & skin tone per player; alternate style pools remain available via styleSlot for future maps. */
export function resolveOperativeStyle(
  force: OperativeForce,
  id: string,
  faceHint?: number,
  mapStyleSlot?: number,
): OperativeStyleProfile {
  const pool = force === 'ct' ? CT_OPERATIVE_STYLES : T_OPERATIVE_STYLES;
  const outfitIndex = typeof mapStyleSlot === 'number' && Number.isFinite(mapStyleSlot)
    ? ((Math.trunc(mapStyleSlot) % pool.length) + pool.length) % pool.length
    : 0;
  const base = pool[outfitIndex];
  const face = OPERATIVE_FACE_TRAITS[resolveOperativeVariantIndex(force, id, faceHint)];
  const balaclavaHead = base.headgear === 'fast-nvg' || base.headgear === 'gign-shield' || base.headgear === 'swat-cap';
  return {
    ...base,
    skin: face.skin,
    hairOrFacial: face.hairOrFacial,
    knuckle: base.fingerless ? face.skin : base.knuckle,
    eyePatchColor: balaclavaHead ? base.eyePatchColor : (base.headgear === 'phoenix-hood' || base.headgear === 'mich-visor' || base.headgear === 'recon-boonie' || base.headgear === 'anarchist-hoodie' ? base.eyePatchColor : face.skin),
    face,
  };
}
