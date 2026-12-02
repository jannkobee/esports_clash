import { TransformNode, type Mesh, type Scene, type StandardMaterial } from '@babylonjs/core';
import { buildBaked, bumpAt, hexTint, Sculpt, sculptParts, smooth01, type SculptedPart, type Tint, type Vec } from './fpsMeshSculpt.ts';

/** Pull rings sit just off the left side of the rendered grenade shells. */
export const GRENADE_RING_HOME = {
  flash: [-.035, .043, 0],
  he: [-.046, .027, 0],
  smoke: [-.052, .042, 0],
  incendiary: [-.052, .047, 0],
} as const;

/** The two fire weapons and the lighter: shared by the hand, the belt, the air and the floor. Display only. */
interface Ctx { id: string; scene: Scene; root: TransformNode; getMat: (hex: string) => StandardMaterial; add: (mesh: Mesh, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => Mesh }
const BASE = '#8a9199';
const addParts = ({ id, scene, getMat, add }: Ctx, parts: readonly SculptedPart[]): void => { for (const part of parts) add(buildBaked(part.baked, `${id}-${part.name}`, scene, getMat(part.hex)), part.at[0], part.at[1], part.at[2]); };
const base = hexTint(BASE);
const tone = (hex: string, shade = 1): Tint => { const c = hexTint(hex, shade); return [c[0] / base[0], c[1] / base[1], c[2] / base[2]]; };
const blend = (a: Tint, b: Tint, t: number): Tint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Top of the bottle's rag and of the canister's fuse, where each burns. */
export const MOLOTOV_FLAME: Vec = [0.024, 0.163, 0.004];
export const INCENDIARY_FLAME: Vec = [0, 0.112, 0];

/** Bottle of fuel with a cloth wick: shoulder, neck and lip in green glass, the fuel line inside, a torn paper label. */
export function buildMolotov(ctx: Ctx): TransformNode {
  const { id, scene, root } = ctx;
  addParts(ctx, sculptParts('molotov', (put) => {
  const glass = new Sculpt(), SEG = 28;
  const profile: readonly (readonly [number, number])[] = [
    [0.0225, -0.0905], [0.0285, -0.0900], [0.0318, -0.0860], [0.0325, -0.0790], [0.0320, -0.0400], [0.0325, 0.0000], [0.0325, 0.0180],
    [0.0316, 0.0300], [0.0280, 0.0440], [0.0216, 0.0580], [0.0160, 0.0700], [0.0134, 0.0820], [0.0126, 0.1000], [0.0124, 0.1140],
    [0.0150, 0.1160], [0.0156, 0.1195], [0.0150, 0.1230], [0.0122, 0.1250], [0.0100, 0.1250], [0.0096, 0.1160],
  ];
  const FUEL = 0.026;
  const green = tone('#6d8a52'), deep = tone('#2f3d24'), fuel = tone('#7c4a12'), fuelDeep = tone('#4a2a0a'), shine = tone('#e6efd6');
  glass.loft(profile.map(([r, y]) => Array.from({ length: SEG }, (_, k) => { const a = (k / SEG) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r] as Vec; })), (ring, k) => {
    const y = profile[ring][1], a = (k / SEG) * Math.PI * 2;
    // Glass darkens where the eye looks through more of it; the fuel is amber below its line.
    let c = y < FUEL ? blend(fuel, fuelDeep, smooth01((0.02 - y) / 0.11)) : blend(green, deep, smooth01((0.075 - y) / 0.05) * 0.5);
    c = blend(c, shine, 0.42 * bumpAt(Math.cos(a - 2.5), 1, 0.10) * (y < 0.11 ? 1 : 0.5));
    return blend(c, shine, 0.18 * bumpAt(Math.cos(a - 5.5), 1, 0.06));
  }, 46);
  // The fuel's meniscus, a moulded base ring and the maker's bead at the shoulder.
  glass.lathe([0, FUEL - 0.0008, 0], [0, 1, 0], [[0.0318, 0], [0.0327, 0.0006], [0.0318, 0.0016]], { segs: SEG, tint: tone('#b9822f') });
  glass.lathe([0, -0.0870, 0], [0, 1, 0], [[0.0320, 0], [0.0329, 0.0015], [0.0329, 0.0035], [0.0322, 0.0050]], { segs: SEG, tint: tone('#3d2a10') });
  glass.lathe([0, 0.0268, 0], [0, 1, 0], [[0.0322, 0], [0.0331, 0.0014], [0.0322, 0.0030]], { segs: SEG, tint: tone('#8aa56b') });
  // Paper label: laid on the glass, frayed at its corners, with a printed band and lines of type.
  const strip = (from: number, to: number, y0: number, y1: number, lift: number, hex: string, fray = 0) => {
    const n = 14, r = 0.0326 + lift;
    const row = (y: number, off: number) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = from + (to - from) * t, q = fray ? fray * Math.sin(i * 2.3 + off) : 0; return [Math.cos(a) * r, y + q, Math.sin(a) * r] as Vec; });
    const inner = (y: number) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * (i / n); return [Math.cos(a) * (r - 0.0009), y, Math.sin(a) * (r - 0.0009)] as Vec; });
    glass.loft([[...row(y0, 0), ...inner(y0).reverse()], [...row(y1, 1), ...inner(y1).reverse()]], tone(hex), 40);
  };
  strip(3.0, 6.2, -0.066, 0.004, 0.0008, '#d8c7a0', 0.0012);
  strip(3.12, 6.08, -0.018, -0.002, 0.0014, '#9c2f22');
  strip(3.25, 5.95, -0.0125, -0.0075, 0.0019, '#e8dcbd');
  for (let i = 0; i < 4; i++) strip(3.3, 5.9 - (i % 2) * 0.5, -0.030 - i * 0.0085, -0.0275 - i * 0.0085, 0.0014, '#7b6a4a');
  put('molotov-glass-body', glass, BASE);

  // --- Wick: cotton stuffed in the neck, wired on, soaked at the mouth and charred at the tip ---
  const cloth = new Sculpt(), cotton = tone('#d9cdb0'), wet = tone('#8a7046'), char = tone('#1c1712');
  const rag = (pts: readonly Vec[], w: number, th: number, burnt: number) => cloth.tube(pts, pts.map((_, i) => { const t = i / (pts.length - 1); return [w * (0.72 + 0.42 * Math.sin(Math.min(1, t * 1.15) * Math.PI)) * (1 + 0.10 * Math.sin(i * 2.1)), th * (1 - 0.35 * t)] as const; }), {
    segs: 10, up: [0, 0, 1], crease: 70,
    tint: (t, a) => { const soaked = blend(wet, cotton, smooth01((t - 0.10) / 0.35)); const c = blend(soaked, char, smooth01((t - burnt) / 0.22)); const k = 0.86 + 0.14 * Math.cos(a * 3 + t * 22); return [c[0] * k, c[1] * k, c[2] * k]; },
  });
  rag([[0, 0.100, 0], [0.001, 0.122, 0.001], [0.005, 0.141, 0.002], [0.014, 0.157, 0.003], [0.026, 0.162, 0.004], [0.036, 0.153, 0.005], [0.041, 0.136, 0.006], [0.043, 0.117, 0.008], [0.0435, 0.101, 0.010]], 0.0118, 0.0052, 0.42);
  rag([[0, 0.108, 0], [-0.002, 0.127, 0.002], [-0.006, 0.142, 0.006], [-0.013, 0.148, 0.011], [-0.019, 0.141, 0.015], [-0.021, 0.126, 0.017]], 0.0086, 0.0044, 0.66);
  for (const [y, r] of [[0.1015, 0.0136], [0.1045, 0.0137], [0.1080, 0.0136]] as const) cloth.lathe([0, y, 0], [0, 1, 0], [[r - 0.0008, 0], [r, 0.0007], [r, 0.0016], [r - 0.0008, 0.0023]], { segs: 18, tint: tone('#6b5a3a') });
  cloth.tube([[0.013, 0.1055, 0.004], [0.017, 0.1035, 0.008], [0.0185, 0.0975, 0.011], [0.0175, 0.0915, 0.012]], 0.0010, { segs: 5, tint: tone('#6b5a3a') });
  put('molotov-rag', cloth, BASE);
  }));

  const flame = new TransformNode(`${id}-flame`, scene);
  flame.parent = root;
  flame.position.set(...MOLOTOV_FLAME);
  return flame;
}

/** Thermite canister: rolled steel, worn paint, stencilled band, vents, striker head, lever and ring. */
export function buildIncendiary(ctx: Ctx): TransformNode {
  const { id, scene, root } = ctx;
  addParts(ctx, sculptParts('incendiary', (put) => {
  const body = new Sculpt(), red = tone('#a53a24'), worn = tone('#7a2a1b'), steel = tone('#9aa39c'), SEG = 30;
  const profile: readonly (readonly [number, number])[] = [
    [0.030, -0.0760], [0.0385, -0.0755], [0.0402, -0.0735], [0.0402, -0.0680], [0.0386, -0.0664], [0.0386, -0.0500], [0.0396, -0.0485], [0.0396, -0.0455], [0.0386, -0.0440],
    [0.0386, 0.0200], [0.0396, 0.0215], [0.0396, 0.0245], [0.0386, 0.0260], [0.0386, 0.0640], [0.0402, 0.0656], [0.0402, 0.0720], [0.0385, 0.0742], [0.0300, 0.0752], [0.0180, 0.0770], [0.0150, 0.0772],
  ];
  body.loft(profile.map(([r, y]) => Array.from({ length: SEG }, (_, k) => { const a = (k / SEG) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r] as Vec; })), (ring, k) => {
    const y = profile[ring][1];
    if (y < -0.0660 || y > 0.0650) return steel;
    if (y > 0.0262 && y < 0.0630) return tone('#e0ae3c');
    // Paint rubbed back on the beads and down one side.
    const scuff = 0.5 + 0.5 * Math.sin(k * 1.7 + ring * 2.9);
    return blend(red, worn, 0.65 * scuff);
  }, 40);
  // Yellow band with stencilled bars round it, and a flame mark on the face.
  body.lathe([0, 0.0300, 0], [0, 1, 0], [[0.0385, 0], [0.0391, 0.0008], [0.0391, 0.0252], [0.0385, 0.0260]], { segs: SEG, tint: tone('#e2b34e') });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; body.box([Math.cos(a) * 0.0390, 0.0430, Math.sin(a) * 0.0390], [0.0012, i % 4 === 3 ? 0.0040 : 0.0110, 0.0070], { bevel: 0.0003, rot: [0, -a, 0], tint: tone('#262a26') }); }
  for (const side of [Math.PI * 1.5, Math.PI * 0.5]) {
    const c = Math.cos(side), n = Math.sin(side);
    const mark = (u: number, v: number, w: number, h: number, hex: string, lift: number) => body.box([c * (0.0386 + lift) - n * u, v, n * (0.0386 + lift) + c * u], [0.0012, h, w], { bevel: 0.0004, rot: [0, -side, 0], tint: tone(hex) });
    mark(0, -0.0130, 0.0260, 0.0420, '#ded7c2', 0.0000);
    mark(0, -0.0200, 0.0150, 0.0170, '#a53a24', 0.0006); mark(0.0022, -0.0080, 0.0085, 0.0130, '#a53a24', 0.0006); mark(-0.0032, -0.0010, 0.0042, 0.0080, '#a53a24', 0.0006); mark(0, -0.0225, 0.0062, 0.0080, '#ded7c2', 0.0011);
  }
  // Vents the filler burns through
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; body.lathe([Math.cos(a) * 0.0398, 0.0688, Math.sin(a) * 0.0398], [Math.cos(a), 0, Math.sin(a)], [[0.0030, 0], [0.0030, 0.0010], [0.0016, 0.0014]], { segs: 8, tint: tone('#1a1d1b') }); }
  // Striker head, its collar and hinge, and the safety lever down the side
  body.lathe([0, 0.0765, 0], [0, 1, 0], [[0.0165, 0], [0.0172, 0.0020], [0.0172, 0.0055], [0.0136, 0.0075], [0.0130, 0.0210], [0.0142, 0.0225], [0.0142, 0.0265], [0.0100, 0.0290]], { segs: 18, tint: (r) => (r < 3 ? tone('#6d757a') : tone('#414a4c')) });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; body.box([Math.cos(a) * 0.0172, 0.0805, Math.sin(a) * 0.0172], [0.0018, 0.0040, 0.0034], { bevel: 0.0004, rot: [0, -a, 0], tint: tone('#4b5357') }); }
  body.box([0.0120, 0.1010, 0], [0.0120, 0.0080, 0.0150], { bevel: 0.0020, tint: tone('#59636b') });
  const lever: Vec[] = [[0.002, 0.1065, 0], [0.016, 0.1070, 0], [0.028, 0.1020, 0], [0.0365, 0.0910, 0], [0.0415, 0.0740, 0], [0.0440, 0.0480, 0], [0.0445, 0.0180, 0], [0.0440, -0.0100, 0], [0.0460, -0.0210, 0]];
  body.tube(lever, lever.map(() => [0.0076, 0.0013] as const), { segs: 8, up: [0, 0, 1], tint: tone('#aab2ae'), crease: 50 });
  body.tube([[0.0432, 0.0420, 0], [0.0448, 0.0160, 0], [0.0446, -0.0080, 0]], [[0.0030, 0.0012], [0.0030, 0.0012], [0.0030, 0.0012]], { segs: 6, up: [0, 0, 1], tint: tone('#7f8784') });
  put('incendiary-red-canister', body, BASE);
  }));
  // The ring leaves on its own when the pin is pulled.
  const ring = new Sculpt().tube(Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return [0, Math.cos(a) * 0.0150, Math.sin(a) * 0.0150] as Vec; }), 0.0018, { segs: 7 }).build(`${id}-grenade-pull-ring`, scene, ctx.getMat(BASE));
  ctx.add(ring, ...GRENADE_RING_HOME.incendiary, 0, Math.PI / 2, 0);
  const flame = new TransformNode(`${id}-flame`, scene);
  flame.parent = root;
  flame.position.set(...INCENDIARY_FLAME);
  return flame;
}

/** A flip-top lighter held upright, its lid thrown back. Returns the mesh and where its flame stands. */
export function buildLighter(id: string, scene: Scene, getMat: Ctx['getMat']): { mesh: Mesh; flame: Vec } {
  const [part] = sculptParts('lighter', (put) => {
  const s = new Sculpt();
  s.box([0, 0, 0], [0.0140, 0.0360, 0.0270], { bevel: 0.0030, tint: tone('#b9a268') });
  s.box([0, 0.0170, 0], [0.0146, 0.0016, 0.0276], { bevel: 0.0005, tint: tone('#7d6a3c') });
  s.box([0, 0.0225, -0.0005], [0.0110, 0.0130, 0.0190], { bevel: 0.0018, tint: tone('#aab2ae') });
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) s.lathe([side * 0.0052, 0.0250, -0.0070 + i * 0.0042], [side, 0, 0], [[0.0013, 0], [0.0013, 0.0008]], { segs: 7, tint: tone('#20262a') });
  s.lathe([-0.0035, 0.0285, 0.0075], [1, 0, 0], [[0.0048, 0], [0.0054, 0.0010], [0.0054, 0.0060], [0.0048, 0.0070]], { segs: 14, tint: tone('#59636b') });
  s.box([0, 0.0235, -0.0235], [0.0140, 0.0270, 0.0165], { bevel: 0.0030, rot: [-0.35, 0, 0], tint: tone('#b9a268') });
  s.lathe([0, 0.0285, -0.0020], [0, 1, 0], [[0.0020, 0], [0.0016, 0.0040], [0.0008, 0.0050]], { segs: 8, tint: tone('#d8cfae') });
  put('lighter', s, BASE);
  });
  return { mesh: buildBaked(part.baked, `${id}-lighter`, scene, getMat(BASE)), flame: [0, 0.036, -0.002] };
}
