import { equipmentFinish } from './fpsEquipmentFinish.ts';
import type { Mesh, Scene, StandardMaterial } from '@babylonjs/core';
import { buildBaked, bumpAt, hexTint, Sculpt, sculptParts as cachedParts, smooth01, type SculptedPart, type Tint, type Vec } from './fpsMeshSculpt.ts';
import type { LiveEquippedWeapon } from './fpsLiveWeapons.ts';

// The small rubbed edges are baked once in model space. They stay fixed to slides and magazines.
function sculptParts(key: string, make: Parameters<typeof cachedParts>[1]): readonly SculptedPart[] {
  return cachedParts(key, make, baked => {
    const { positions, normals, colors } = baked;
    if (!colors) return;
    for (let i = 0, c = 0; i < positions.length; i += 3, c += 4) {
      const x = positions[i], y = positions[i + 1], z = positions[i + 2];
      const up = normals[i + 1];
      const bevel = 1 - Math.max(Math.abs(normals[i]), Math.abs(up), Math.abs(normals[i + 2]));
      const brush = .5 + .5 * Math.sin(913 * x + 1830 * y + 47 * z + Math.sin(203 * z));
      const rub = smooth01(bevel * 4) * (.025 + .092 * brush);
      const shade = .975 + .05 * brush + .055 * up;
      for (let channel = c; channel < c + 3; channel++) {
        colors[channel] = colors[channel] * shade + rub * (1 - Math.min(1, colors[channel]));
      }
    }
  });
}

/** Modelled weapon detail shared by the first-person view and the weapons carried in the world. Display only. */
type GetMat = (hex: string) => StandardMaterial;
type Place = (mesh: Mesh, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => Mesh;
interface Ctx { id: string; scene: Scene; getMat: GetMat; add: Place }

/** Metal and polymer bases the viewer lights as metal and as plastic; tints are relative to them. */
const METAL = '#8a9199', POLYMER = '#283236';
const over = (base: string) => { const b = hexTint(base); return (hex: string, shade = 1): Tint => { const c = hexTint(hex, shade); return [c[0] / b[0], c[1] / b[1], c[2] / b[2]]; }; };
const metal = over(METAL);

const addParts = ({ id, scene, getMat, add }: Ctx, parts: readonly SculptedPart[]): void => { for (const part of parts) add(buildBaked(part.baked, `${id}-${part.name}`, scene,
  equipmentFinish(getMat(part.hex), part.hex === '#4e3725' ? 'wood' : part.hex === POLYMER ? 'rubber' : part.name === 'frame' ? 'paint' : 'steel')), part.at[0], part.at[1], part.at[2]); };

/** A crisp block with bevelled edges, in place of the old swollen one. Carries no vertex colours, so it still batches. */
export function createBevelBlock(name: string, scene: Scene, w: number, h: number, d: number, shape?: (p: Vec) => Vec): Mesh {
  return new Sculpt().box([0, 0, 0], [w, h, d], { bevel: Math.min(0.009, Math.min(w, h, d) * 0.17), shape }).build(name, scene);
}

// ---------------------------------------------------------------------------
// Knife
// ---------------------------------------------------------------------------
/**
 * The two sides carry different knives on the same handle (the hand is fitted to it): defenders a black-coated tanto
 * with a flat spine, a chisel front edge and serrations by the guard; attackers a bright clip-point bowie with a
 * concave clip, a deep belly, a fuller and a brass guard.
 */
export function buildDetailedKnife(ctx: Ctx, attacking: boolean): void {
  addParts(ctx, sculptParts(`knife:${attacking}`, (put) => {
  const line = (pts: readonly (readonly [number, number])[]) => (z: number) => {
    for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const t = (z - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * smooth01(t); }
    return pts[pts.length - 1][1];
  };
  const spine = attacking
    ? line([[0.080, 0.0175], [0.214, 0.0192], [0.236, 0.0168], [0.290, 0.0095], [0.326, 0.0042], [0.344, 0.0004]])
    : line([[0.080, 0.0172], [0.300, 0.0172], [0.318, 0.0160], [0.334, 0.0142], [0.338, 0.0128]]);
  const edge = attacking
    ? line([[0.080, -0.0110], [0.096, -0.0185], [0.190, -0.0250], [0.262, -0.0225], [0.312, -0.0110], [0.344, 0.0002]])
    : line([[0.080, -0.0110], [0.096, -0.0172], [0.280, -0.0182], [0.296, -0.0176], [0.304, -0.0110], [0.326, 0.0040], [0.338, 0.0126]]);
  const thick = attacking ? line([[0.080, 0.0034], [0.230, 0.0032], [0.344, 0.0004]]) : line([[0.080, 0.0038], [0.296, 0.0036], [0.338, 0.0010]]);
  const zs = attacking
    ? [0.080, 0.086, 0.096, 0.120, 0.150, 0.180, 0.205, 0.222, 0.236, 0.252, 0.268, 0.286, 0.302, 0.318, 0.330, 0.338, 0.344]
    : [0.080, 0.086, 0.096, 0.120, 0.150, 0.180, 0.210, 0.240, 0.270, 0.288, 0.300, 0.306, 0.314, 0.322, 0.330, 0.336, 0.338];
  // Spine flat, ground bevel and a bright cutting edge; the tanto is coated black above its edge bevel.
  const flat = attacking ? (r: number) => metal('#7f8a93', 0.94 + 0.06 * Math.sin(r)) : (r: number) => metal('#2b3035', 0.92 + 0.08 * Math.sin(r));
  const bevelHex = attacking ? '#aab3ba' : '#5d666e';
  const blade = new Sculpt().loft(zs.map((z) => {
    const s = spine(z), e = edge(z), t = thick(z), g = e + (s - e) * (attacking ? 0.40 : 0.24);
    return [[-t * 0.72, s, z], [t * 0.72, s, z], [t, s - (s - e) * 0.10, z], [t * 0.94, g, z], [0.0002, e, z], [-t * 0.94, g, z], [-t, s - (s - e) * 0.10, z]] as Vec[];
  }), (r, i) => (i === 4 ? metal('#e8eef2') : i === 3 || i === 5 ? metal(bevelHex) : flat(r)), 22);
  if (attacking) {
    // Fuller along the flat, and a sharpened swedge along the clip.
    for (const side of [-1, 1]) blade.box([side * 0.0031, 0.0105, 0.150], [0.0012, 0.0042, 0.112], { bevel: 0.0005, tint: metal('#4c565e') });
    for (const side of [-1, 1]) blade.box([side * 0.0014, 0.0112, 0.272], [0.0010, 0.0022, 0.046], { bevel: 0.0004, tint: metal('#c9d0d6'), rot: [0.20, 0, 0] });
  } else {
    // Jimping on the spine for the thumb, a serrated run by the guard and the line of the tanto's front edge.
    for (let i = 0; i < 7; i++) blade.box([0, 0.0174, 0.098 + i * 0.0062], [0.0050, 0.0026, 0.0028], { bevel: 0.0008, tint: metal('#3a4147') });
    for (let i = 0; i < 6; i++) blade.box([0, -0.0168, 0.104 + i * 0.0085], [0.0030, 0.0040, 0.0040], { bevel: 0.0009, tint: metal('#1f2428') });
    for (const side of [-1, 1]) blade.box([side * 0.0033, -0.0118, 0.300], [0.0006, 0.0110, 0.0012], { bevel: 0.0003, tint: metal('#cfd6dc') });
  }
  blade.box([0, -0.0090, 0.0845], [0.0062, 0.014, 0.008], { bevel: 0.0012, tint: metal(attacking ? '#6d7881' : '#30363b') });

  const guard = new Sculpt()
    .plate(attacking
      ? [[-0.0070, -0.0340], [0.0040, -0.0390], [0.0090, -0.0350], [0.0065, -0.0180], [0.0065, 0.0160], [0.0090, 0.0300], [0.0035, 0.0345], [-0.0070, 0.0260]]
      : [[-0.0065, -0.0300], [0.0035, -0.0345], [0.0085, -0.0320], [0.0065, -0.0180], [0.0065, 0.0160], [0.0075, 0.0270], [0.0025, 0.0300], [-0.0065, 0.0230]],
    0.026, { at: [0, 0, 0.0735], bevel: 0.003, tint: metal(attacking ? '#b08d57' : '#2c3238'), taper: (_z, y) => 1 - 0.45 * smooth01((Math.abs(y) - 0.014) / 0.018) })
    .lathe([0, 0, 0.066], [0, 0, 1], [[0.0155, -0.003], [0.0175, 0], [0.0175, 0.003], [0.0150, 0.005]], { segs: 14, tint: metal(attacking ? '#9c7a48' : '#3b4248') });

  // Handle: swollen palm, finger grooves, scale lines and a butt with a lanyard loop.
  const wood = attacking, grip = new Sculpt(), rings: Vec[][] = [], n = 18;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20, z = 0.064 - t * 0.132, swell = 0.0016 * Math.sin(t * Math.PI), groove = 0.0026 * Math.max(0, Math.sin(t * Math.PI * 4 - 0.7));
    const end = 1 - 0.18 * smooth01((t - 0.9) / 0.1) - 0.10 * smooth01((0.08 - t) / 0.08);
    rings.push(Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const x = Math.sign(c) * Math.abs(c) ** 0.82 * (0.0136 + swell) * end;
      const y = Math.sign(s) * Math.abs(s) ** 0.86 * (0.0190 + swell) * end;
      return [x, y + (s < 0 ? groove * -s : 0), z] as Vec;
    }));
  }
  const gripBase = wood ? '#4e3725' : POLYMER, rel = over(gripBase);
  grip.loft(rings, (r, k) => rel(wood ? '#5e4128' : '#2a3136', (0.86 + 0.16 * Math.sin((k / n) * Math.PI * 2) + (r % 2 ? -0.05 : 0.03)) * (r > 1 && r < 19 && (k === 0 || k === n / 2) ? 0.72 : 1)), 70);
  // Diagonal grooves down both grip scales.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = -.030 + i * .009;
      const x = side * (.0136 + .0016 * Math.sin((.064 - z) / .132 * Math.PI));
      grip.box([x, 0, z], [.0013, .017, .0024], { rot: [.36, 0, 0], bevel: .0005,
        tint: rel(wood ? '#392a20' : '#161d21') });
    }
  }
  put('knife-grip', grip, gripBase);
  const trim = new Sculpt();
  for (const z of [0.040, -0.002, -0.044]) for (const side of [-1, 1]) trim.lathe([side * 0.0132, 0.0012, z], [side, 0, 0], [[0.0036, -0.002], [0.0036, 0.0012], [0.0026, 0.0020], [0.0012, 0.0016]], { segs: 10, tint: metal('#c0a878') });
  trim.lathe([0, 0, -0.068], [0, 0, -1], [[0.0150, -0.004], [0.0182, 0], [0.0178, 0.006], [0.0125, 0.0095]], { segs: 14, tint: metal('#3f4850') });
  trim.tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [0, Math.cos(a) * 0.0075, -0.077 - Math.sin(a) * 0.0105] as Vec; }), 0.0022, { segs: 7, tint: metal('#6d7881') });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) blade.box([side * .003, .001, .097 + .003 * i],
      [.0009, i === 0 ? .008 : .005, .0013], { bevel: .0003, tint: metal(attacking ? '#434b4c' : '#a3a7a7') });
  }
  // All the steel is one mesh: blade, guard, pins and butt.
  put('knife-blade', blade.place(guard, [0, 0, 0]).place(trim, [0, 0, 0]), METAL);
  }));
}

// ---------------------------------------------------------------------------
// Handguns
// ---------------------------------------------------------------------------
interface PistolSpec {
  /** Centre and size of the slide, frame and grip, as [y, z, width, height, depth]. */
  slide: Vec5; frame: Vec5; grip: Vec5; rake: number;
  slideHex: string; frameHex: string; gripHex: string;
  /** Sculpted features. */
  rib?: boolean; hammer?: boolean; rail?: boolean; frontSerrations?: boolean; panels?: 'checker' | 'stipple'; wood?: boolean;
}
type Vec5 = readonly [number, number, number, number, number];
const PISTOLS: Partial<Record<LiveEquippedWeapon, PistolSpec>> = {
  deagle: { slide: [0.032, 0.04, 0.038, 0.062, 0.26], frame: [-0.015, 0.03, 0.035, 0.038, 0.24], grip: [-0.065, -0.03, 0.034, 0.13, 0.062], rake: 0.24, slideHex: '#a3abb2', frameHex: '#8d969e', gripHex: '#23282d', rib: true, hammer: true, rail: true, panels: 'checker' },
  usp_s: { slide: [0.028, 0.02, 0.030, 0.048, 0.20], frame: [-0.002, 0.02, 0.029, 0.024, 0.18], grip: [-0.05, -0.03, 0.029, 0.12, 0.052], rake: 0.2, slideHex: '#33393f', frameHex: '#2a2f34', gripHex: '#252a2f', hammer: true, rail: true, panels: 'checker' },
  glock: { slide: [0.028, 0.04, 0.033, 0.052, 0.22], frame: [-0.006, 0.03, 0.029, 0.024, 0.19], grip: [-0.05, -0.02, 0.030, 0.12, 0.052], rake: 0.2, slideHex: '#3a4046', frameHex: '#2b3136', gripHex: '#262c31', rail: true, panels: 'stipple' },
  pistol: { slide: [0.028, 0.04, 0.033, 0.052, 0.22], frame: [-0.006, 0.03, 0.029, 0.024, 0.19], grip: [-0.05, -0.02, 0.030, 0.12, 0.052], rake: 0.2, slideHex: '#3a4046', frameHex: '#2b3136', gripHex: '#262c31', rail: true, panels: 'stipple' },
  p250: { slide: [0.028, 0.03, 0.032, 0.048, 0.21], frame: [-0.005, 0.025, 0.030, 0.024, 0.19], grip: [-0.05, -0.025, 0.030, 0.115, 0.050], rake: 0.21, slideHex: '#363c42', frameHex: '#4a5344', gripHex: '#3b4438', hammer: true, rail: true, panels: 'stipple' },
  fiveseven: { slide: [0.030, 0.055, 0.033, 0.050, 0.25], frame: [-0.006, 0.045, 0.032, 0.030, 0.24], grip: [-0.055, -0.03, 0.032, 0.122, 0.054], rake: 0.2, slideHex: '#40474d', frameHex: '#2c3237', gripHex: '#282e33', rail: true, frontSerrations: true, panels: 'stipple' },
  cz75: { slide: [0.029, 0.045, 0.032, 0.046, 0.23], frame: [-0.005, 0.035, 0.030, 0.026, 0.21], grip: [-0.052, -0.03, 0.030, 0.118, 0.052], rake: 0.22, slideHex: '#4a5158', frameHex: '#8a9199', gripHex: '#4a3626', hammer: true, frontSerrations: true, panels: 'checker', wood: true },
};
export const isDetailedPistol = (weapon: LiveEquippedWeapon): boolean => PISTOLS[weapon] !== undefined;

// ---------------------------------------------------------------------------
// Where a hand holds each weapon
// ---------------------------------------------------------------------------
export interface WeaponHandling {
  /** Centre of the pistol grip, how far it rakes back, and its width and depth. */
  grip: { y: number; z: number; rake: number; width: number; depth: number };
  /** Roof of the trigger guard and the pivot of the blade. The guard is built round this, and the finger is solved onto it. */
  guardTop: number; pivotZ: number;
  /** The point on the face of the blade where a finger pad rests. */
  trigger: Vec;
}
type LongGrip = readonly [y: number, z: number, width: number, depth: number, rake: number, underside: number];
const AK_GRIP: LongGrip = [-0.065, -0.06, 0.034, 0.048, 0.30, -0.008], M4_GRIP: LongGrip = [-0.07, -0.055, 0.033, 0.048, 0.24, -0.007];
const LONG_GRIPS: Partial<Record<LiveEquippedWeapon, LongGrip>> = {
  ak47: AK_GRIP, rifle: AK_GRIP, m4a1_s: M4_GRIP,
  budget_t: [-0.066, -0.058, 0.033, 0.046, 0.27, -0.008], budget_ct: [-0.068, -0.055, 0.032, 0.047, 0.20, -0.008],
  sniper: [-0.065, -0.12, 0.034, 0.050, 0.25, -0.011], scout: [-0.07, -0.055, 0.033, 0.048, 0.24, -0.008],
  nova: [-0.07, -0.055, 0.033, 0.048, 0.24, -0.011], mag7: [-0.065, -0.08, 0.037, 0.052, 0.25, -0.015],
  negev: [-0.07, -0.055, 0.034, 0.050, 0.24, -0.010],
  smg: [-0.055, -0.04, 0.033, 0.048, 0.25, -0.011], mp9: [-0.07, -0.055, 0.033, 0.048, 0.24, -0.009],
  mac10: [-0.07, -0.055, 0.033, 0.048, 0.24, -0.011], tec9: [-0.055, -0.045, 0.033, 0.048, 0.22, -0.004],
};
/** How far below its roof the pad of the trigger finger lies, and how far in front of the grip a blade pivots. */
const PAD_DROP = 0.0205, TRIGGER_AHEAD = 0.0205, DEEP_GRIP = 0.050;
export function weaponHandling(weapon: LiveEquippedWeapon): WeaponHandling | undefined {
  const pistol = PISTOLS[weapon], long = LONG_GRIPS[weapon];
  if (!pistol && !long) return undefined;
  const grip = pistol
    ? { y: pistol.grip[0], z: pistol.grip[1], rake: pistol.rake, width: pistol.grip[2], depth: pistol.grip[4] }
    : { y: long![0], z: long![1], rake: long![4], width: long![2], depth: long![3] };
  const guardTop = pistol ? pistol.frame[0] - pistol.frame[3] / 2 + 0.002 : long![5];
  const padY = guardTop - PAD_DROP;
  const pivotZ = grip.z + (padY - grip.y) * Math.tan(grip.rake) + grip.depth / 2 + TRIGGER_AHEAD + (pistol ? 0.0065 : 0)
    // A deep grip keeps its blade within reach of the same finger.
    - Math.max(0, grip.depth - DEEP_GRIP) * 0.45;
  return { grip, guardTop, pivotZ, trigger: [0, padY, pivotZ + 0.0074] };
}
/** Grips moulded in their weapon's own polymer; the rest are black. */
const GRIP_HEX: Partial<Record<LiveEquippedWeapon, string>> = { budget_t: '#4b5440', budget_ct: '#7a6c52', scout: '#4f5a4b', negev: '#2c3135' };
/** A long gun's pistol grip: swelled backstrap, finger grooves, checkered panels and a capped foot, along its raked line. */
function addLongGrip(s: Sculpt, weapon: LiveEquippedWeapon): void {
  const [gy, gz, gw, gd, rake, underside] = LONG_GRIPS[weapon]!;
  const wood = weapon === 'ak47' || weapon === 'rifle', hex = wood ? '#6a4428' : GRIP_HEX[weapon] ?? '#333b41';
  const gh = weapon === 'mag7' ? 0.128 : 0.112, hy = gh / 2, hz = gd / 2, part = new Sculpt();
  const at = underside + 0.008 - hy * Math.cos(rake);
  part.plate([[hz * 0.96, hy], [hz * 0.86, hy * 0.66], [hz * 1.00, hy * 0.42], [hz * 0.86, hy * 0.16], [hz * 0.98, -hy * 0.06], [hz * 0.86, -hy * 0.32], [hz * 0.98, -hy * 0.56], [hz * 0.94, -hy * 0.98], [-hz * 0.98, -hy], [-hz * 0.92, -hy * 0.70], [-hz * 1.02, -hy * 0.24], [-hz * 1.02, hy * 0.18], [-hz * 0.82, hy * 0.58], [-hz * 0.96, hy * 0.86], [-hz * 1.16, hy * 1.02]], gw, {
    bevel: 0.0088, tint: metal(hex), taper: (z) => 1 - 0.18 * smooth01((z - hz * 0.1) / (hz * 0.9)) - 0.06 * smooth01((-z - hz * 0.5) / (hz * 0.5)),
  });
  for (const side of [-1, 1]) {
    part.plate([[hz * 0.50, hy * 0.46], [hz * 0.46, -hy * 0.72], [-hz * 0.62, -hy * 0.76], [-hz * 0.66, -hy * 0.14], [-hz * 0.50, hy * 0.44]], 0.0034, { at: [side * (gw * 0.492), 0, 0], bevel: 0.0011, tint: metal(hex, 0.84) });
    for (const dir of [-1, 1]) for (let i = -4; i <= 4; i++) part.box([side * (gw * 0.492 + 0.0016), -hy * 0.16 + i * 0.0086, -hz * 0.06], [0.0009, 0.0014, gd * 0.46], { bevel: 0.0004, rot: [dir * 0.62, 0, 0], tint: metal(hex, 1.26) });
    part.lathe([side * (gw * 0.492 + 0.0006), hy * 0.60, -hz * 0.10], [side, 0, 0], [[0.0040, -0.001], [0.0040, 0.0012], [0.0028, 0.0018]], { segs: 10, tint: metal('#7c868e') });
  }
  part.box([0, -hy * 1.01, -hz * 0.02], [gw * 0.96, 0.0075, gd * 0.96], { bevel: 0.0024, tint: metal(hex, 0.62) });
  s.place(part, [0, at, gz + (at - gy) * Math.tan(rake)], [rake, 0, 0]);
}
/** A curved blade, its safety, and the guard loop: pale steel inside a dark guard, so it reads at arm's length. */
function addTrigger(s: Sculpt, weapon: LiveEquippedWeapon, guardHex: string, safety: boolean): void {
  const h = weaponHandling(weapon);
  if (!h) return;
  const y = h.guardTop, z = h.pivotZ;
  s.tube([[0, y + 0.005, z - 0.0025], [0, y - 0.009, z + 0.0028], [0, y - 0.0195, z + 0.0026], [0, y - 0.0290, z + 0.0058], [0, y - 0.0315, z + 0.0085]],
    [[0.0040, 0.0056], [0.0040, 0.0054], [0.0037, 0.0048], [0.0031, 0.0042], [0.0024, 0.0032]], { segs: 9, up: [1, 0, 0], tint: metal('#c9d2d9') });
  if (safety) s.box([0, y - 0.015, z + 0.0070], [0.0026, 0.0150, 0.0030], { bevel: 0.0007, tint: metal('#5c666e') });
  // The loop rejoins the front strap of the grip below the finger, and the frame ahead of it.
  const front = z + 0.0330, low = y - 0.0430;
  const strap = (at: number) => h.grip.z + (at - h.grip.y) * Math.tan(h.grip.rake) + h.grip.depth / 2;
  const loop: Vec[] = [[0, y + 0.004, front + 0.001], [0, y - 0.012, front + 0.0035], [0, low + 0.013, front + 0.0015], [0, low + 0.003, front - 0.0075], [0, low, front - 0.021], [0, low + 0.0005, strap(low) + 0.014], [0, low + 0.0035, strap(low) + 0.004], [0, low + 0.0090, strap(low) - 0.010]];
  s.tube(loop, loop.map((_, i) => [0.0024, i < 3 ? 0.0068 : 0.0062] as const), { segs: 9, up: [1, 0, 0], tint: metal(guardHex) });
}

/**
 * A handgun's barrel or suppressor with its crown and bore. One piece, so the bore costs a carried handgun no draw of its
 * own; the mesh sits at its own middle, because the muzzle socket is read off its place and length.
 */
export function buildPistolBarrel(ctx: Ctx, name: 'barrel' | 'silencer', length: number, radius: number, y: number, z: number, hex: string): void {
  addParts(ctx, sculptParts(`barrel:${[name, length, radius, y, z, hex]}`, (put) => {
  const s = new Sculpt(), half = length / 2, bore = radius * 0.58;
  s.lathe([0, 0, -half], [0, 0, 1], [[radius * 0.96, 0], [radius, 0.002], [radius, length - 0.0035], [radius * 0.90, length], [bore, length], [bore, length - 0.010], [0.0002, length - 0.0105]], { segs: 20, tint: (r) => (r < 4 ? metal(hex) : metal('#0c1114')) });
  if (name === 'silencer') for (let i = 0; i < 3; i++) s.lathe([0, 0, -half + 0.018 + i * 0.008], [0, 0, 1], [[radius, 0], [radius + 0.0009, 0.0010], [radius + 0.0009, 0.0034], [radius, 0.0044]], { segs: 20, tint: metal(hex, 0.8) });
  put(name, s, METAL, [0, y, z]);
  }));
}

// ---------------------------------------------------------------------------
// Magazines
// ---------------------------------------------------------------------------
/** Points down the arc of the curved rifle magazine. */
const arcAt = (t: number, along: number, x: number): Vec => [x, 0.012 - 0.40 * (Math.sin(t) - Math.sin(0.08)) + Math.sin(t) * along, 0.078 + 0.40 * (Math.cos(0.08) - Math.cos(t)) + Math.cos(t) * along];
const ROUND = (r: number): Tint => (r < 4 ? metal('#c99b45') : metal('#a5673a'));
/**
 * The magazine is its own mesh, so a reload can take it out of the weapon. The same shape, moved to its own centre, is
 * what the hand carries. Tube-fed and unmodelled weapons have none.
 */
export function buildWeaponMagazine({ id, scene, getMat }: Omit<Ctx, 'add'>, weapon: LiveEquippedWeapon, name = `${id}-mag`, centre: Vec = [0, 0, 0], separateBelt = false): Mesh | undefined {
  // Welded once, where it sits in the gun. The hand's copy is moved, not welded again: welding rounds positions to a grid,
  // so a moved sculpt can weld a few points differently and no longer match the magazine it replaces.
  const [part] = sculptParts(`magazine:${weapon}:${separateBelt}`, (put) => { const s = sculptMagazine(weapon, separateBelt); if (s) put('mag', s, METAL); });
  if (!part) return undefined;
  const moved = part.baked.positions.slice();
  for (let i = 0; i < moved.length; i += 3) { moved[i] -= centre[0]; moved[i + 1] -= centre[1]; moved[i + 2] -= centre[2]; }
  return buildBaked({ ...part.baked, positions: moved }, name, scene, equipmentFinish(getMat(METAL), 'steel'));
}
function addBelt(s: Sculpt): void {
    for (let i = 0; i < 6; i++) {
      const t = i / 5, x = -0.0355 - 0.004 * Math.sin(t * Math.PI), y = -0.0010 + t * 0.0560;
      s.lathe([x, y, 0.024], [0, 0, 1], [[0.0046, 0], [0.0050, 0.002], [0.0050, 0.040], [0.0034, 0.048], [0.0030, 0.058], [0.0006, 0.068]], { segs: 9, tint: ROUND });
      s.box([x + 0.0010, y + 0.0058, 0.044], [0.0090, 0.0026, 0.0140], { bevel: 0.0006, tint: metal('#262b2f') });
    }
}

function sculptMagazine(weapon: LiveEquippedWeapon, separateBelt: boolean): Sculpt | undefined {
  const s = new Sculpt(), pistol = PISTOLS[weapon];
  /** A straight box magazine: body, pressed ribs, floor plate and the top round between its lips. */
  const straight = (at: Vec, size: Vec, rake: number, hex: string, ribHex: string, ribs: number) => {
    const part = new Sculpt(), [w, h, d] = size;
    part.box([0, 0, 0], size, { bevel: 0.0042, tint: metal(hex) });
    for (const side of [-1, 1]) for (let i = 0; i < ribs; i++) part.box([side * w * 0.495, -h * 0.06, (i - (ribs - 1) / 2) * d * 0.26], [0.0022, h * 0.74, d * 0.085], { bevel: 0.0009, tint: metal(ribHex) });
    for (let i = 0; i < 5; i++) part.box([0, h * 0.14 - i * h * 0.135, d * 0.492], [w * 0.60, h * 0.070, 0.0020], { bevel: 0.0008, tint: metal(ribHex) });
    part.box([0, -h * 0.5, 0], [w * 1.12, 0.0090, d * 1.10], { bevel: 0.0026, tint: metal('#1a1f23') });
    part.lathe([0, h * 0.5 + 0.0012, -d * 0.36], [0, 0, 1], [[0.0046, 0], [0.0050, 0.002], [0.0050, d * 0.46], [0.0034, d * 0.56], [0.0028, d * 0.66], [0.0006, d * 0.78]], { segs: 10, tint: ROUND });
    s.place(part, at, [rake, 0, 0]);
  };
  if (weapon === 'ak47' || weapon === 'rifle') {
    const section: [number, number][] = [];
    for (const [cx, cz, from] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]] as const) for (const step of [0, 45, 90]) {
      const a = (from + step) * Math.PI / 180;
      section.push([cx * 0.011 + Math.cos(a) * 0.006, cz * 0.024 + Math.sin(a) * 0.009]);
    }
    const hex = '#3b2a22', from = 0.08, to = 0.68, steps = 10;
    s.loft(Array.from({ length: steps + 1 }, (_, i) => { const t = from + (to - from) * (i / steps), k = i % 3 === 1 ? 1.035 : 1; return section.map(([x, along]) => arcAt(t, along * k, x * k)); }), metal(hex), 55);
    const tip = arcAt(to, 0, 0);
    s.place(new Sculpt().box([0, 0, 0], [0.0385, 0.0115, 0.0740], { bevel: 0.0034, tint: metal(hex, 0.72) }), [0, tip[1] - 0.0045, tip[2] + 0.0030], [-to, 0, 0]);
    for (const along of [-0.0125, 0.0040, 0.0185]) for (const side of [-1, 1]) s.tube(Array.from({ length: 8 }, (_, j) => arcAt(0.16 + 0.48 * (j / 7), along, side * 0.0168)), 0.0024, { segs: 6, up: [1, 0, 0], tint: metal(hex, 1.22) });
    s.lathe([0, 0.0165, 0.052], [0, 0, 1], [[0.0046, 0], [0.0050, 0.002], [0.0050, 0.026], [0.0034, 0.033], [0.0028, 0.040], [0.0006, 0.048]], { segs: 10, tint: ROUND });
  } else if (weapon === 'm4a1_s') straight([0, -0.075, 0.07], [0.032, 0.16, 0.052], -0.2, '#2d3238', '#3a434a', 3);
  // Pressed steel, straight and rocked in; on the bullpup it stands behind the grip.
  else if (weapon === 'budget_t') straight([0, -0.077, 0.086], [0.030, 0.150, 0.056], -0.10, '#3a4247', '#4f585e', 4);
  else if (weapon === 'budget_ct') straight([0, -0.088, -0.178], [0.030, 0.150, 0.050], -0.08, '#3b4045', '#565e64', 2);
  else if (weapon === 'smg') straight([0, -0.075, 0.08], [0.030, 0.18, 0.046], -0.25, '#2d3238', '#3a434a', 2);
  else if (weapon === 'mp9') straight([0, -0.105, -0.0634], [0.026, 0.17, 0.037], 0.24, '#2d3238', '#3a434a', 2);
  else if (weapon === 'mac10') straight([0, -0.115, -0.0659], [0.026, 0.19, 0.037], 0.24, '#262b31', '#3a434a', 2);
  else if (weapon === 'tec9') straight([0, -0.068, 0.085], [0.032, 0.145, 0.042], -0.08, '#2d3238', '#3a434a', 2);
  else if (weapon === 'sniper') straight([0, -0.020, 0.020], [0.034, 0.062, 0.066], 0, '#1c2125', '#39424a', 3);
  else if (weapon === 'scout') straight([0, -0.024, 0.078], [0.030, 0.056, 0.060], 0, '#22272b', '#3a434a', 0);
  else if (weapon === 'mag7') straight([0, -0.066, -0.080], [0.028, 0.150, 0.040], 0.25, '#20262b', '#3a434a', 0);
  else if (weapon === 'negev') {
    // A canvas box of belted rounds under the left of the receiver; the belt climbs the side into the feed tray.
    const olive = '#4d5538';
    s.box([-0.012, -0.0600, 0.092], [0.0640, 0.0960, 0.1060], { bevel: 0.0070, tint: metal(olive) });
    s.box([-0.012, -0.0105, 0.092], [0.0670, 0.0100, 0.1100], { bevel: 0.0035, tint: metal(olive, 0.80) });
    s.box([-0.012, -0.0620, 0.1452], [0.0400, 0.0560, 0.0030], { bevel: 0.0010, tint: metal(olive, 1.18) });
    for (const z of [0.058, 0.126]) s.box([-0.012, -0.0600, z], [0.0660, 0.0980, 0.0090], { bevel: 0.0015, tint: metal('#2f3426') });
    s.box([-0.012, -0.1090, 0.092], [0.0520, 0.0040, 0.0860], { bevel: 0.0012, tint: metal('#2f3426') });
    if (!separateBelt) addBelt(s);
  } else if (pistol) {
    const [gy, gz, gw, gh, gd] = pistol.grip;
    const part = new Sculpt().box([0, gh * 0.02, 0], [gw * 0.56, gh * 0.92, gd * 0.66], { bevel: 0.0030, tint: metal('#59636b') });
    part.box([0, -gh * 0.51, gd * 0.02], [gw * 0.98, 0.0098, gd * 1.12], { bevel: 0.0026, tint: metal('#1a1f23') });
    part.box([0, -gh * 0.54, gd * 0.02], [gw * 0.70, 0.0030, gd * 0.82], { bevel: 0.0010, tint: metal('#3a4249') });
    s.place(part, [0, gy, gz], [pistol.rake, 0, 0]);
  } else return undefined;
  return s;
}

export function buildDetailedPistol(ctx: Ctx, weapon: LiveEquippedWeapon): void {
  const spec = PISTOLS[weapon]!;
  addParts(ctx, sculptParts(`pistol:${weapon}`, (put) => {
  const [sy, sz, sw, sh, sd] = spec.slide, [fy, fz, fw, fh, fd] = spec.frame, [gy, gz, gw, gh, gd] = spec.grip;
  const hw = sw / 2, hh = sh / 2, hd = sd / 2;
  const S = (hex: string, shade = 1) => metal(hex, shade);
  // --- Slide, in its own frame so it can blow back with everything mounted on it ---
  const slide = new Sculpt();
  slide.plate([[-hd, -hh * 0.94], [hd - 0.008, -hh * 0.94], [hd, -hh * 0.55], [hd, hh * 0.34], [hd - 0.012, hh * 0.84], [hd - 0.050, hh], [-hd + 0.010, hh], [-hd, hh * 0.72]], sw, {
    bevel: 0.0042, tint: S(spec.slideHex), taper: (_z, y) => 1 - 0.20 * smooth01((y - hh * 0.22) / (hh * 0.75)),
  });
  // Flats and shadow lines along both sides
  for (const side of [-1, 1]) {
    slide.box([side * (hw + 0.0002), -hh * 0.80, 0.004], [0.0012, 0.0018, sd * 0.90], { bevel: 0.0004, tint: S(spec.slideHex, 0.46) });
    slide.box([side * (hw - 0.0002), hh * 0.16, 0.030], [0.0016, 0.0016, sd * 0.44], { bevel: 0.0004, tint: S(spec.slideHex, 0.60) });
    const cuts = (from: number, count: number) => {
      for (let i = 0; i < count; i++) {
        slide.box([side * (hw - 0.0002), -hh * 0.16, from + i * 0.0064], [0.0026, sh * 0.58, 0.0027], { bevel: 0.0007, rot: [0.16, 0, 0], tint: S(spec.slideHex, 0.40) });
        slide.box([side * (hw + 0.0003), -hh * 0.16, from + 0.0030 + i * 0.0064], [0.0016, sh * 0.54, 0.0022], { bevel: 0.0006, rot: [0.16, 0, 0], tint: S(spec.slideHex, 1.14) });
      }
    };
    cuts(-hd + 0.016, 8);
    if (spec.frontSerrations) cuts(hd - 0.066, 6);
    // Roll marks
    for (let i = 0; i < 7; i++) slide.box([side * (hw - 0.0001), -hh * 0.10, 0.028 + i * 0.0078], [0.0010, i % 3 ? 0.0046 : 0.0062, i % 2 ? 0.0052 : 0.0040], { bevel: 0.0003, tint: S(spec.slideHex, 0.55) });
  }
  if (spec.rib) {
    slide.box([0, hh + 0.0008, 0.014], [sw * 0.34, 0.0050, sd * 0.74], { bevel: 0.0014, tint: S(spec.slideHex, 0.92) });
    for (let i = 0; i < 16; i++) slide.box([0, hh + 0.0034, -hd * 0.62 + i * 0.0112], [sw * 0.27, 0.0011, 0.0046], { bevel: 0.0004, tint: S(spec.slideHex, 0.58) });
  } else for (let i = 0; i < 12; i++) slide.box([0, hh + 0.0001, -hd * 0.55 + i * 0.0125], [sw * 0.30, 0.0010, 0.0048], { bevel: 0.0003, tint: S(spec.slideHex, 0.72) });
  // Ejection port with the barrel hood and extractor
  slide.box([hw * 0.62, hh * 0.52, 0.012], [hw * 0.82, sh * 0.40, sd * 0.215], { bevel: 0.0020, tint: S('#14181b') });
  slide.box([hw * 0.48, hh * 0.56, 0.014], [hw * 0.88, sh * 0.36, sd * 0.170], { bevel: 0.0030, tint: S('#7c868e') });
  slide.box([hw + 0.0001, hh * 0.18, -sd * 0.085], [0.0022, 0.0052, sd * 0.13], { bevel: 0.0008, tint: S('#5c666e') });
  // Sights: notched rear with two dots, ramped front blade with one
  const rearZ = -hd + 0.019, top = hh + (spec.rib ? 0.0028 : 0);
  slide.box([0, top + 0.0024, rearZ], [0.0300, 0.0058, 0.0150], { bevel: 0.0012, tint: S('#20262a') });
  for (const side of [-1, 1]) slide.box([side * 0.0092, top + 0.0070, rearZ], [0.0104, 0.0075, 0.0120], { bevel: 0.0011, tint: S('#1b2024') });
  slide.plate([[-0.011, -0.001], [0.011, -0.001], [0.007, 0.0034], [-0.003, 0.0104], [-0.008, 0.0104]], 0.0056, { at: [0, top + 0.0006, hd - 0.026], bevel: 0.0008, tint: S('#1b2024') });
  // Rear plate, striker or firing-pin stop
  slide.box([0, -0.001, -hd - 0.0006], [sw * 0.66, sh * 0.66, 0.0022], { bevel: 0.0006, tint: S(spec.slideHex, 0.78) });
  slide.lathe([0, hh * 0.05, -hd - 0.0012], [0, 0, -1], [[0.0038, 0], [0.0038, 0.0014], [0.0022, 0.0018]], { segs: 10, tint: S('#14181b') });
  if (spec.hammer) for (const side of [-1, 1]) {
    slide.lathe([side * (hw - 0.0006), -hh * 0.30, -hd + 0.048], [side, 0, 0], [[0.0062, 0], [0.0062, 0.0026], [0.0050, 0.0034]], { segs: 14, tint: S('#3d454c') });
    slide.box([side * (hw + 0.0024), -hh * 0.18, -hd + 0.040], [0.0030, 0.0062, 0.0190], { bevel: 0.0012, rot: [0.34, 0, 0], tint: S('#4a535a') });
  }
  for (const side of [-1, 1]) slide.lathe([side * 0.0092, top + 0.0072, rearZ - 0.0060], [0, 0, -1], [[0.0017, 0], [0.0017, 0.0006]], { segs: 8, tint: S('#77d99d', 1.25) });
  slide.lathe([0, top + 0.0072, hd - 0.0342], [0, 0, -1], [[0.0017, 0], [0.0017, 0.0006]], { segs: 8, tint: S('#77d99d', 1.25) });
  // Witness marks and a machined relief on the rear face, visible over the firing hand.
  for (const side of [-1, 1]) {
    slide.box([side * hw * .69, -.001, -hd], [.0015, sh * .44, .0011], { bevel: .0004, tint: S('#161b21') });
    slide.box([side * hw * .69, hh * .36, -hd - .0005], [.0021, .002, .0008], { tint: S('#c9ccb4') });
  }
  slide.lathe([0, -.001, -hd], [0, 0, -1], [[.0042, -.0004], [.0037, .001], [.0025, .0012], [.002, .0009]],
    { segs: 12, tint: i => S(i === 3 ? '#181d20' : '#59616a') });
  put('slide', slide, METAL, [0, sy, sz]);

  // --- Frame, guard and controls ---
  const frame = new Sculpt(), F = (hex: string, shade = 1) => metal(hex, shade);
  const fHalf = fh / 2, back = -fd / 2, front = fd / 2;
  const gripTop = gz + Math.sin(spec.rake) * gh * 0.36;
  frame.plate([[back - 0.010, fHalf * 0.2], [back + 0.004, fHalf], [front, fHalf], [front + 0.001, fHalf * 0.1], [front - 0.004, -fHalf], [gripTop - fz + gd * 0.62, -fHalf], [gripTop - fz + gd * 0.40, -fHalf - 0.010], [gripTop - fz - gd * 0.42, -fHalf - 0.010], [back + 0.002, -fHalf * 0.9], [back - 0.012, -fHalf * 0.2]], fw * 0.94, {
    at: [0, fy, fz], bevel: 0.0034, tint: F(spec.frameHex),
    // Relieved over the trigger, as a frame is, so the blade is not roofed over.
    taper: (z, y) => (y < 0 && z > gripTop - fz + gd * 0.36 ? 0.66 : 1),
  });
  for (const side of [-1, 1]) {
    const x = side * fw * 0.47;
    frame.box([x, fy + fHalf * 0.40, fz + 0.006], [0.0016, 0.0016, fd * 0.80], { bevel: 0.0004, tint: F(spec.frameHex, 0.5) });
    frame.lathe([x, fy - fHalf * 0.30, gripTop + gd * 0.95], [side, 0, 0], [[0.0040, -0.001], [0.0040, 0.0016], [0.0026, 0.0024], [0.0010, 0.0016]], { segs: 10, tint: F('#59636b') });
    frame.lathe([x, fy - fHalf * 0.55, gripTop + gd * 0.15], [side, 0, 0], [[0.0026, -0.001], [0.0026, 0.0014], [0.0016, 0.0018]], { segs: 9, tint: F('#59636b') });
    frame.lathe([x, fy - fHalf * 0.10, back + fz + 0.030], [side, 0, 0], [[0.0024, -0.001], [0.0024, 0.0012], [0.0015, 0.0016]], { segs: 9, tint: F('#59636b') });
  }
  // Slide stop, magazine catch and takedown lever on the left
  frame.plate([[-0.026, -0.0030], [0.012, -0.0040], [0.018, 0], [0.012, 0.0040], [-0.018, 0.0036], [-0.028, 0.0014]], 0.0042, { at: [-fw * 0.47 - 0.0012, fy + fHalf * 0.10, gripTop + gd * 0.40], bevel: 0.0010, tint: F('#3a4249') });
  for (let i = 0; i < 4; i++) frame.box([-fw * 0.47 - 0.0034, fy + fHalf * 0.12, gripTop + gd * 0.40 - 0.022 + i * 0.0034], [0.0012, 0.0052, 0.0014], { bevel: 0.0004, tint: F('#20262a') });
  frame.lathe([-fw * 0.46, fy - fHalf - 0.0105, gripTop + gd * 0.30], [-1, 0, 0], [[0.0060, 0], [0.0060, 0.0036], [0.0046, 0.0046], [0.0040, 0.0034]], { segs: 12, tint: F('#2f363c') });
  if (spec.rail) for (let i = 0; i < 4; i++) frame.box([0, fy - fHalf - 0.0012, fz + front - 0.016 - i * 0.0125], [fw * 0.66, 0.0040, 0.0066], { bevel: 0.0009, tint: F(spec.frameHex, 0.80) });
  addTrigger(frame, weapon, weapon === 'deagle' || weapon === 'cz75' ? spec.frameHex : '#454e56', true);
  if (spec.hammer) {
    const hz = back + fz - 0.004, hy = fy + fHalf + 0.013;
    frame.plate([[-0.004, -0.018], [0.006, -0.018], [0.007, 0.004], [0.002, 0.012], [-0.008, 0.014], [-0.012, 0.008], [-0.006, 0.002]], 0.0105, { at: [0, hy, hz], bevel: 0.0014, tint: F('#333b41') });
    for (let i = 0; i < 4; i++) frame.box([0, hy + 0.0128 - i * 0.0016, hz - 0.0072 - i * 0.0012], [0.0092, 0.0007, 0.0012], { bevel: 0.0003, tint: F('#15191c') });
  }
  // Guide rod and bushing under the muzzle
  frame.lathe([0, sy - hh * 0.46, sz + hd - 0.004], [0, 0, 1], [[0.0060, 0], [0.0060, 0.0060], [0.0038, 0.0072], [0.0030, 0.0064]], { segs: 12, tint: F('#20262a') });

  // --- Grip: swelled backstrap, finger grooves, textured panels, magazine base ---
  const grip = new Sculpt(), hy = gh / 2, hz = gd / 2, G = metal;
  grip.plate([[hz * 0.98, hy * 0.96], [hz * 0.90, hy * 0.62], [hz * 1.02, hy * 0.40], [hz * 0.89, hy * 0.16], [hz * 1.00, -hy * 0.06], [hz * 0.88, -hy * 0.30], [hz * 0.98, -hy * 0.52], [hz * 0.92, -hy * 0.82], [hz * 1.06, -hy * 0.97], [-hz * 1.04, -hy * 0.97], [-hz * 0.96, -hy * 0.72], [-hz * 1.06, -hy * 0.30], [-hz * 1.02, hy * 0.12], [-hz * 0.84, hy * 0.52], [-hz * 0.90, hy * 0.82], [-hz * 1.05, hy * 0.98]], gw * 0.92, {
    bevel: 0.0075, tint: G(spec.gripHex), taper: (z) => 1 - 0.16 * smooth01((z - hz * 0.2) / (hz * 0.9)) + 0.03 * bumpAt(z, -hz * 0.2, hz),
  });
  for (const side of [-1, 1]) {
    const x = side * gw * 0.46;
    grip.plate([[hz * 0.72, hy * 0.50], [hz * 0.66, -hy * 0.78], [-hz * 0.70, -hy * 0.80], [-hz * 0.74, -hy * 0.20], [-hz * 0.56, hy * 0.42], [hz * 0.10, hy * 0.62]], 0.0050, { at: [x - side * 0.0008, 0, 0], bevel: 0.0014, tint: G(spec.gripHex, spec.wood ? 1.12 : 0.82) });
    const px = x + side * 0.0018;
    if (spec.panels === 'checker') {
      for (const dir of [-1, 1]) for (let i = -5; i <= 5; i++) grip.box([px, -hy * 0.16 + i * 0.0086, 0], [0.0011, 0.0016, gd * 0.60], { bevel: 0.0004, rot: [dir * 0.62, 0, 0], tint: G(spec.gripHex, 1.28) });
    } else {
      for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) grip.lathe([px - side * 0.0006, hy * 0.30 - r * 0.0098, -hz * 0.44 + c * hz * 0.31 + (r % 2 ? hz * 0.12 : 0)], [side, 0, 0], [[0.0022, 0], [0.0011, 0.0014]], { segs: 5, tint: G(spec.gripHex, 1.30) });
    }
    if (spec.hammer) for (const y of [hy * 0.34, -hy * 0.66]) {
      grip.lathe([px - side * 0.0004, y, -hz * 0.04], [side, 0, 0], [[0.0044, -0.001], [0.0044, 0.0012], [0.0032, 0.0020]], { segs: 10, tint: G('#8f99a1') });
      grip.box([px + side * 0.0016, y, -hz * 0.04], [0.0008, 0.0010, 0.0058], { bevel: 0.0002, rot: [0.5, 0, 0], tint: G('#15191c') });
    }
    if (weapon === 'deagle') grip.lathe([px, -hy * 0.14, -hz * 0.04], [side, 0, 0], [[0.0078, -0.001], [0.0078, 0.0010], [0.0064, 0.0020], [0.0030, 0.0024]], { segs: 16, tint: (r) => (r === 1 ? G('#8a6a2c') : G('#d1aa52')) });
  }
  // The spare magazine this one wears as a foregrip.
  if (weapon === 'cz75') frame.box([0, -0.048, 0.11], [0.028, 0.11, 0.038], { bevel: 0.0034, rot: [0.16, 0, 0], tint: F('#262b31') }).box([0, -0.1025, 0.1015], [0.030, 0.0080, 0.041], { bevel: 0.0022, rot: [0.16, 0, 0], tint: F('#1a1f23') });
  // Frame and grip share one mesh, so a handgun costs no more draw calls than before.
  put('frame', frame.place(grip, [0, gy, gz], [spec.rake, 0, 0]), METAL);
  }));
  ctx.add(buildWeaponMagazine(ctx, weapon)!, 0, 0, 0);
}

// ---------------------------------------------------------------------------
// Receivers
// ---------------------------------------------------------------------------
/** Weapons whose body is sculpted here: an upper and a lower half with a seam, a worked rear and front, and controls. */
export const SCULPTED_RECEIVERS: ReadonlySet<LiveEquippedWeapon> = new Set<LiveEquippedWeapon>(['mp9', 'mac10', 'mag7', 'nova', 'budget_t', 'budget_ct', 'scout', 'negev']);
/**
 * One mesh, in the same metal as the fittings, so a carried weapon merges the two into one draw. Its sides stay where the
 * old blocks had them: the pins, slots and ports in `addLongGunDetail` sit on them.
 */
export function buildReceiver({ id, scene, getMat }: Omit<Ctx, 'add'>, weapon: LiveEquippedWeapon): Mesh {
  const [part] = sculptParts(`receiver:${weapon}`, (put) => put('rec', sculptReceiver(weapon), METAL));
  return buildBaked(part.baked, `${id}-rec`, scene, equipmentFinish(getMat(METAL), 'paint'));
}
function sculptReceiver(weapon: LiveEquippedWeapon): Sculpt {
  const s = new Sculpt(), M = (hex: string, shade = 1) => metal(hex, shade);
  type Outline = readonly (readonly [z: number, y: number])[];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, hex: string, shade = 1, rot: Vec = [0, 0, 0], bevel = 0.0012) => s.box([x, y, z], [w, h, d], { bevel: Math.min(bevel, Math.min(w, h, d) * 0.4), rot, tint: M(hex, shade) });
  const both = (f: (side: number) => void) => { f(-1); f(1); };
  const half = (outline: Outline, width: number, hex: string, bevel: number, taper?: (z: number, y: number) => number) => s.plate(outline, width, { bevel, tint: M(hex), taper });
  /** Rounds the top over from `from`, losing `amount` of its width by `to`. */
  const crown = (from: number, to: number, amount: number) => (_z: number, y: number) => 1 - amount * smooth01((y - from) / (to - from));
  const screw = (at: Vec, axis: Vec, r = 0.0034, hex = '#6d7780') => {
    s.lathe(at, axis, [[r, -0.0010], [r, 0.0010], [r * 0.72, 0.0016], [r * 0.2, 0.0016]], { segs: 10, tint: M(hex) });
    const along = 0.0018;
    s.box([at[0] + axis[0] * along, at[1] + axis[1] * along, at[2] + axis[2] * along], axis[0] ? [0.0006, r * 1.3, 0.0008] : axis[1] ? [r * 1.3, 0.0006, 0.0008] : [r * 1.3, 0.0008, 0.0006], { bevel: 0.0002, tint: M('#12161a') });
  };
  /** A lever on a round boss, on the left or right of the body. */
  const lever = (x: number, y: number, z: number, length: number, tilt: number, hex = '#59636b') => {
    const side = Math.sign(x);
    s.lathe([x, y, z], [side, 0, 0], [[0.0058, -0.0008], [0.0058, 0.0024], [0.0044, 0.0034]], { segs: 12, tint: M(hex) });
    s.plate([[0, -0.0030], [length, -0.0024], [length + 0.0030, 0], [length, 0.0026], [0, 0.0032]], 0.0032, { at: [x + side * 0.0026, y, z], rot: [tilt, 0, 0], bevel: 0.0008, tint: M(hex, 1.08) });
  };
  /** Grooves moulded or pressed along a side. */
  const groove = (x: number, y: number, z: number, d: number, h = 0.0022, hex = '#14181c') => both((side) => box(side * x, y, z, 0.0012, h, d, hex, 1, [0, 0, 0], 0.0004));
  /** A knurled ring where the barrel leaves the body. */
  const barrelNut = (y: number, z: number, r: number, hex: string, teeth: number) => {
    s.lathe([0, y, z], [0, 0, 1], [[r * 0.94, -0.004], [r, -0.001], [r, 0.0095], [r * 0.88, 0.0125], [r * 0.74, 0.0150]], { segs: 20, tint: M(hex) });
    for (let i = 0; i < teeth; i++) { const a = ((i + 0.5) / teeth) * Math.PI * 2; s.box([Math.cos(a) * r, y + Math.sin(a) * r, z + 0.0042], [0.0024, 0.0036, 0.0086], { bevel: 0.0005, rot: [0, 0, a], tint: M('#1a1f23') }); }
  };
  const sling = (z: number, y: number, x = 0, r = 0.0085) => s.tube(Array.from({ length: 9 }, (_, i) => { const a = -0.3 + (i / 8) * (Math.PI + 0.6); return [x, y - Math.sin(a) * r * 1.5, z + Math.cos(a) * r] as Vec; }), 0.0018, { segs: 6, tint: M('#717b84') });

  if (weapon === 'mp9') {
    const upper = '#343c43', lower = '#262c31';
    half([[-0.094, 0.0215], [-0.101, 0.0300], [-0.099, 0.0470], [-0.086, 0.0590], [0.148, 0.0590], [0.168, 0.0520], [0.1795, 0.0400], [0.1795, 0.0215]], 0.0468, upper, 0.0045, crown(0.047, 0.059, 0.24));
    half([[-0.095, 0.0200], [0.1745, 0.0200], [0.1790, 0.0120], [0.1720, 0.0000], [0.1600, -0.0058], [0.1180, -0.0085], [0.0680, -0.0085], [0.0600, -0.0095], [-0.0400, -0.0095], [-0.0820, -0.0095], [-0.0980, 0.0040]], 0.0450, lower, 0.0045);
    groove(0.0227, 0.0207, 0.038, 0.262);
    // Moulded flutes forward, a raised panel behind the port
    for (let i = 0; i < 4; i++) both((side) => box(side * 0.0229, 0.0345 + i * 0.0048, 0.146, 0.0014, 0.0020, 0.046, '#15191c', 1, [0, 0, 0], 0.0004));
    both((side) => s.plate([[-0.078, 0.0285], [-0.028, 0.0285], [-0.020, 0.0365], [-0.028, 0.0430], [-0.080, 0.0430], [-0.086, 0.0360]], 0.0016, { at: [side * 0.0236, 0, 0], bevel: 0.0005, tint: M(upper, 1.14) }));
    // Rear: cap, bolt end, screws and the hinge of the folded stock
    box(0, 0.0345, -0.1010, 0.0400, 0.0430, 0.0080, '#1d2226', 1, [0, 0, 0], 0.0024);
    s.lathe([0, 0.0400, -0.1045], [0, 0, -1], [[0.0108, 0], [0.0118, 0.0010], [0.0118, 0.0034], [0.0092, 0.0046], [0.0046, 0.0046], [0.0040, 0.0030]], { segs: 18, tint: M('#59636b') });
    for (const x of [-0.0150, 0.0150]) screw([x, 0.0205, -0.1050], [0, 0, -1], 0.0028);
    s.lathe([-0.0245, -0.0010, -0.0960], [0, 1, 0], [[0.0058, 0], [0.0066, 0.0020], [0.0066, 0.0430], [0.0058, 0.0450]], { segs: 12, tint: M('#2b3237') });
    // The stock lies folded along the left side.
    for (const y of [0.0060, 0.0345]) s.tube([[-0.0245, y, -0.094], [-0.0285, y, -0.082], [-0.0285, y, 0.010], [-0.0285, y, 0.034]], 0.0030, { segs: 8, tint: M('#4a535b') });
    s.plate([[0.028, 0.0020], [0.037, -0.0010], [0.041, 0.0060], [0.040, 0.0360], [0.035, 0.0400], [0.028, 0.0380]], 0.0072, { at: [-0.0290, 0, 0], bevel: 0.0018, tint: M('#15191c') });
    // Foregrip, with finger grooves
    s.plate([[0.1600, -0.002], [0.1585, -0.0240], [0.1630, -0.0360], [0.1580, -0.0480], [0.1625, -0.0600], [0.1575, -0.0720], [0.1605, -0.0850], [0.1560, -0.0970], [0.1500, -0.1015], [0.1300, -0.1015], [0.1235, -0.0950], [0.1200, -0.0500], [0.1215, -0.002]], 0.0335, { bevel: 0.0080, tint: M(lower) });
    both((side) => { for (let i = 0; i < 6; i++) box(side * 0.0166, -0.0300 - i * 0.0098, 0.1400, 0.0012, 0.0026, 0.0230, '#14181c', 1, [0, 0, 0], 0.0004); });
    barrelNut(0.035, 0.1795, 0.0178, '#3a424a', 10);
    // Iron sights, controls
    both((side) => box(side * 0.0086, 0.0750, -0.0820, 0.0040, 0.0110, 0.0110, '#1b2024'));
    box(0, 0.0655, 0.1600, 0.0090, 0.0120, 0.0110, '#1b2024'); both((side) => box(side * 0.0072, 0.0690, 0.1600, 0.0020, 0.0130, 0.0100, '#23292e'));
    lever(-0.0226, 0.0060, -0.0560, 0.0170, 0.35); lever(0.0226, 0.0060, -0.0560, 0.0170, 0.35);
    box(-0.0230, -0.0030, 0.0040, 0.0034, 0.0080, 0.0130, '#59636b');
    for (const z of [-0.0850, 0.1640]) both((side) => screw([side * 0.0224, 0.0060, z], [side, 0, 0], 0.0030));
  } else if (weapon === 'mac10') {
    const upper = '#3d464d', lower = '#2c3339';
    // Pressed steel: an upper shell folded over a narrower lower one
    half([[-0.1060, 0.0230], [-0.1085, 0.0300], [-0.1085, 0.0540], [-0.1020, 0.0610], [0.1410, 0.0610], [0.1490, 0.0550], [0.1500, 0.0300], [0.1490, 0.0230]], 0.0484, upper, 0.0064);
    half([[-0.1030, 0.0240], [0.1460, 0.0240], [0.1465, 0.0060], [0.1380, -0.0060], [0.0700, -0.0115], [-0.0880, -0.0115], [-0.1010, -0.0030]], 0.0468, lower, 0.0050);
    // The rolled edge and its spot welds
    both((side) => {
      s.tube([[side * 0.0236, 0.0226, -0.100], [side * 0.0240, 0.0226, 0.020], [side * 0.0236, 0.0226, 0.143]], 0.0016, { segs: 7, tint: M(upper, 0.78) });
      for (let i = 0; i < 7; i++) s.lathe([side * 0.0232, 0.0165, -0.086 + i * 0.0360], [side, 0, 0], [[0.0026, -0.0006], [0.0022, 0.0006], [0.0006, 0.0009]], { segs: 8, tint: M(lower, 1.22) });
      // Pressed stiffening ribs: a frame behind the port and two bars before it
      for (const y of [0.0310, 0.0500]) box(side * 0.0244, y, -0.0560, 0.0018, 0.0030, 0.0640, upper, 1.16, [0, 0, 0], 0.0007);
      for (const z of [-0.0870, -0.0250]) box(side * 0.0244, 0.0405, z, 0.0018, 0.0190, 0.0030, upper, 1.16, [0, 0, 0], 0.0007);
      for (let i = 0; i < 5; i++) box(side * 0.0243, 0.0410, 0.0720 + i * 0.0150, 0.0016, 0.0170, 0.0062, '#101417', 1, [0.25, 0, 0], 0.0005);
    });
    // Rear plate, its dimple and the wire stock
    box(0, 0.0245, -0.1090, 0.0430, 0.0640, 0.0042, '#20262b', 1, [0, 0, 0], 0.0014);
    s.lathe([0, 0.0380, -0.1108], [0, 0, -1], [[0.0095, 0], [0.0095, 0.0014], [0.0070, 0.0020], [0.0056, 0.0008]], { segs: 16, tint: M('#4a535b') });
    for (const [x, y] of [[-0.016, 0.0500], [0.016, 0.0500], [-0.016, 0.0020], [0.016, 0.0020]] as const) screw([x, y, -0.1108], [0, 0, -1], 0.0024);
    both((side) => s.lathe([side * 0.0185, 0.0110, -0.1090], [0, 0, -1], [[0.0052, 0], [0.0052, 0.0070], [0.0042, 0.0082]], { segs: 10, tint: M('#59636b') }));
    s.tube([[-0.0185, 0.0110, -0.112], [-0.0185, 0.0105, -0.134], [-0.0185, 0.0020, -0.1430], [-0.0185, -0.0340, -0.1460], [-0.0130, -0.0400, -0.1465], [0.0130, -0.0400, -0.1465], [0.0185, -0.0340, -0.1460], [0.0185, 0.0020, -0.1430], [0.0185, 0.0105, -0.134], [0.0185, 0.0110, -0.112]], 0.0031, { segs: 8, tint: M('#6d7780') });
    box(0, 0.0225, 0.1500, 0.0420, 0.0560, 0.0040, '#252b30', 1, [0, 0, 0], 0.0014);
    barrelNut(0.030, 0.1520, 0.0182, '#4a535b', 12);
    // Plate sights and controls
    box(0, 0.0700, -0.0980, 0.0240, 0.0190, 0.0030, '#23292e'); s.lathe([0, 0.0740, -0.0990], [0, 0, -1], [[0.0034, -0.0016], [0.0034, 0.0012], [0.0012, 0.0012]], { segs: 10, tint: M('#0f1315') });
    box(0, 0.0680, 0.1380, 0.0034, 0.0150, 0.0080, '#23292e'); both((side) => box(side * 0.0080, 0.0660, 0.1380, 0.0022, 0.0130, 0.0080, '#23292e'));
    lever(-0.0236, 0.0030, 0.0240, 0.0150, -0.30); box(-0.0240, -0.0050, -0.0250, 0.0034, 0.0070, 0.0120, '#59636b');
    sling(-0.1060, -0.0020, -0.0245, 0.0070);
  } else if (weapon === 'mag7') {
    const upper = '#313940', lower = '#252b30';
    half([[-0.1240, 0.0315], [-0.1310, 0.0420], [-0.1290, 0.0600], [-0.1180, 0.0720], [-0.1000, 0.0765], [0.1480, 0.0765], [0.1840, 0.0715], [0.2050, 0.0640], [0.2120, 0.0520], [0.2110, 0.0390], [0.1980, 0.0315]], 0.0520, upper, 0.0060, crown(0.058, 0.0765, 0.30));
    half([[-0.1230, 0.0300], [0.1640, 0.0300], [0.1640, 0.0080], [0.1560, -0.0030], [0.1380, -0.0105], [0.0900, -0.0155], [-0.0500, -0.0155], [-0.1080, -0.0155], [-0.1240, -0.0020]], 0.0502, lower, 0.0055);
    groove(0.0252, 0.0307, 0.018, 0.278);
    // A cooling shroud over the barrel, clear of the pump
    s.plate([[0.2050, 0.0580], [0.3060, 0.0580], [0.3100, 0.0620], [0.3060, 0.0665], [0.2050, 0.0665]], 0.0270, { bevel: 0.0028, tint: M('#2b3237') });
    for (let i = 0; i < 6; i++) { box(0, 0.0667, 0.2190 + i * 0.0145, 0.0130, 0.0016, 0.0080, '#0f1315'); both((side) => box(side * 0.0136, 0.0622, 0.2190 + i * 0.0145, 0.0014, 0.0044, 0.0080, '#0f1315')); }
    // Cheek panels and the rubber butt
    both((side) => {
      s.plate([[-0.1080, 0.0365], [-0.0300, 0.0365], [-0.0200, 0.0455], [-0.0300, 0.0545], [-0.1060, 0.0545], [-0.1140, 0.0455]], 0.0020, { at: [side * 0.0262, 0, 0], bevel: 0.0007, tint: M(lower, 0.92) });
      for (let i = 0; i < 4; i++) box(side * 0.0274, 0.0400 + i * 0.0038, -0.0680, 0.0010, 0.0016, 0.0600, upper, 1.15, [0, 0, 0], 0.0004);
      box(side * 0.0252, 0.0020, 0.1080, 0.0014, 0.0120, 0.0700, upper, 0.82, [0, 0, 0], 0.0005);
      for (let i = 0; i < 5; i++) box(side * 0.0262, 0.0500, 0.1300 + i * 0.0130, 0.0016, 0.0160, 0.0060, '#101417', 1, [0.35, 0, 0], 0.0005);
    });
    s.plate([[-0.1400, -0.0060], [-0.1270, -0.0120], [-0.1230, 0.0000], [-0.1230, 0.0660], [-0.1290, 0.0690], [-0.1390, 0.0600], [-0.1420, 0.0300]], 0.0440, { bevel: 0.0060, tint: M('#181c20') });
    for (let i = 0; i < 6; i++) box(0, 0.0040 + i * 0.0098, -0.1408, 0.0330, 0.0036, 0.0024, '#0d1012', 1, [0, 0, 0], 0.0006);
    sling(-0.1180, -0.0160, 0, 0.0075);
    barrelNut(0.045, 0.2110, 0.0215, '#3a424a', 12);
    lever(-0.0254, 0.0090, -0.0600, 0.0190, 0.30); box(-0.0258, -0.0070, -0.0180, 0.0036, 0.0080, 0.0140, '#59636b'); lever(-0.0262, 0.0400, 0.0740, 0.0240, 0.05, '#4a535b');
    for (const z of [-0.1060, 0.1440]) both((side) => screw([side * 0.0252, 0.0180, z], [side, 0, 0], 0.0034));
    box(0, 0.0850, -0.0880, 0.0230, 0.0100, 0.0110, '#1b2024'); both((side) => box(side * 0.0086, 0.0910, -0.0880, 0.0050, 0.0080, 0.0100, '#1b2024'));
  } else if (weapon === 'budget_t') {
    // Talon R3, pressed steel: a flat top cover with pressed ribs over a lower with a flanged magazine well, a short
    // ribbed polymer handguard under a steel heat shield, a hooded front sight and a skeleton stock folded out on a hinge.
    const steel = '#3c444a', top = '#4a535a', olive = '#56603f', dark = '#2a3035';
    const rivet = (x: number, y: number, z: number) => s.lathe([x, y, z], [Math.sign(x), 0, 0], [[0.0029, -0.0008], [0.0029, 0.0004], [0.0018, 0.0013], [0.0006, 0.0015]], { segs: 8, tint: M('#6a747c') });
    half([[-0.136, 0.000], [-0.136, 0.031], [0.130, 0.031], [0.130, 0.000], [0.118, -0.008], [0.112, -0.017], [0.050, -0.017], [0.044, -0.008], [-0.118, -0.008]], 0.0460, steel, 0.0030);
    half([[-0.138, 0.031], [-0.138, 0.057], [-0.130, 0.0645], [0.122, 0.0645], [0.130, 0.058], [0.132, 0.031]], 0.0480, top, 0.0040, crown(0.050, 0.0645, 0.22));
    groove(0.0242, 0.0310, -0.003, 0.262);
    for (const z of [-0.096, -0.058, -0.020]) box(0, 0.0652, z, 0.0320, 0.0024, 0.0060, top, 1.25, [0, 0, 0], 0);
    both((side) => {
      box(side * 0.0236, 0.0150, -0.040, 0.0016, 0.0040, 0.160, steel, 1.22, [0, 0, 0], 0);
      box(side * 0.0234, 0.0045, 0.081, 0.0016, 0.0130, 0.052, steel, 0.78, [0, 0, 0], 0);
      for (const [y, z] of [[0.008, 0.104], [0.022, 0.104], [0.008, 0.120], [0.010, -0.112], [0.022, -0.112]] as const) rivet(side * 0.0236, y, z);
    });
    // Ejection port with the carrier in it, and the slot the charging handle runs in
    box(0.0246, 0.0450, 0.012, 0.0014, 0.0190, 0.060, '#0e1215', 1, [0, 0, 0], 0);
    box(0.0249, 0.0450, 0.010, 0.0014, 0.0110, 0.044, '#8a949c', 1, [0, 0, 0], 0);
    box(0.0246, 0.0465, 0.068, 0.0014, 0.0050, 0.052, '#0e1215', 1, [0, 0, 0], 0);
    // Selector on the left, magazine catch ahead of the guard, rear sight on the cover
    lever(-0.0236, 0.0200, -0.050, 0.0200, 0.30);
    box(0, -0.0200, 0.0460, 0.0120, 0.0140, 0.0060, '#4a535b', 1, [-0.30, 0, 0], 0.0010);
    box(0, 0.0690, -0.110, 0.0220, 0.0080, 0.0180, dark, 1, [0, 0, 0], 0.0020);
    both((side) => box(side * 0.0080, 0.0775, -0.112, 0.0040, 0.0110, 0.0100, dark, 1, [0, 0, 0], 0.0010));
    // Ribbed handguard: ridges round its lower half where the hand closes, a heat shield with vents along its top.
    const ring = (z: number, ridge: number, end: number): Vec[] => Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), k = sn < 0.35 ? ridge : 1;
      return [Math.sign(c) * Math.abs(c) ** 0.6 * 0.0270 * k * end, 0.0285 + Math.sign(sn) * Math.abs(sn) ** 0.6 * 0.0325 * (sn < 0 ? k : 1) * end, z] as Vec;
    });
    const zs = [0.131, 0.137, ...Array.from({ length: 13 }, (_, i) => 0.146 + i * 0.0122), 0.300, 0.305];
    s.loft(zs.map((z, i) => ring(z, i > 1 && i < zs.length - 2 && i % 2 ? 1.05 : 1, i === 0 || i === zs.length - 1 ? 0.93 : 1)), (r) => M(olive, r > 1 && r < zs.length - 2 && r % 2 ? 1.10 : 0.94));
    box(0, 0.0640, 0.218, 0.0340, 0.0050, 0.160, dark, 1, [0, 0, 0], 0.0015);
    for (let i = 0; i < 5; i++) box(0, 0.0667, 0.164 + i * 0.027, 0.0180, 0.0010, 0.0060, '#0b0e10', 1, [0, 0, 0], 0);
    for (const z of [0.124, 0.301]) s.lathe([0, 0.0285, z], [0, 0, 1], [[0.0300, 0], [0.0312, 0.0015], [0.0312, 0.0065], [0.0300, 0.0080]], { segs: 16, tint: M(dark) });
    // Gas block and a hooded front sight
    box(0, 0.0420, 0.331, 0.0240, 0.0300, 0.0260, dark, 1, [0, 0, 0], 0.0030);
    box(0, 0.0640, 0.331, 0.0100, 0.0200, 0.0160, dark, 1, [0, 0, 0], 0.0020);
    box(0, 0.0800, 0.331, 0.0030, 0.0140, 0.0040, '#15191c', 1, [0, 0, 0], 0);
    s.tube(Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (i / 6); return [Math.cos(a) * 0.0110, 0.0730 + Math.sin(a) * 0.0150, 0.331] as Vec; }), Array.from({ length: 7 }, () => [0.0018, 0.0060] as const), { segs: 6, up: [0, 0, 1], tint: M(dark) });
    // Folding stock: a hinge block on the rear of the receiver, a knuckle on the right, the skeleton and its butt plate.
    box(0, 0.0260, -0.1445, 0.0420, 0.0560, 0.0150, dark, 1, [0, 0, 0], 0.0030);
    s.lathe([0.0225, 0.0260, -0.1470], [0, 1, 0], [[0.0080, -0.0280], [0.0090, -0.0260], [0.0090, 0.0260], [0.0080, 0.0280]], { segs: 12, tint: M('#3a4249') });
    s.lathe([0.0225, 0.0545, -0.1470], [0, 1, 0], [[0.0050, 0], [0.0050, 0.0030], [0.0020, 0.0040]], { segs: 10, tint: M('#717b84') });
    const strut = '#4a535b';
    s.tube([[0, 0.0420, -0.150], [0, 0.0425, -0.250], [0, 0.0420, -0.336]], 0.0056, { segs: 8, tint: M(strut) });
    s.tube([[0, 0.0040, -0.150], [0, -0.0200, -0.240], [0, -0.0470, -0.336]], 0.0056, { segs: 8, tint: M(strut) });
    s.tube([[0, 0.0390, -0.172], [0, -0.0120, -0.300]], 0.0042, { segs: 7, tint: M(strut) });
    // A canvas cheek wrap round the top strut, with its straps
    s.tube([[0, 0.0425, -0.212], [0, 0.0425, -0.290]], 0.0092, { segs: 10, tint: M('#4b5238') });
    for (const z of [-0.222, -0.280]) s.lathe([0, 0.0425, z], [0, 0, 1], [[0.0099, -0.0035], [0.0099, 0.0035]], { segs: 10, tint: M('#2a2e24') });
    s.plate([[-0.3335, 0.0520], [-0.3440, 0.0560], [-0.3505, 0.0300], [-0.3520, -0.0100], [-0.3490, -0.0500], [-0.3420, -0.0680], [-0.3335, -0.0620], [-0.3375, -0.0200], [-0.3380, 0.0250]], 0.0420, { bevel: 0.0050, tint: M('#24292d') });
    for (let i = 0; i < 6; i++) box(0, -0.0480 + i * 0.0180, -0.3512, 0.0320, 0.0030, 0.0030, '#0d1012', 1, [0, 0, 0], 0);
    sling(-0.300, -0.0369, 0, 0.0065);
  } else if (weapon === 'budget_ct') {
    // Halberd B3, a bullpup: one angular polymer shell from butt to nose with the magazine behind the grip, a handle
    // carrying a long rail and its own sight, a short barrel and a paddle for the bolt catch where the thumb finds it.
    const shell = '#8a7b5d', dark = '#2a2f33', rubber = '#1c1f22';
    half([[-0.338, 0.058], [-0.300, 0.068], [-0.060, 0.068], [0.150, 0.066], [0.200, 0.060], [0.212, 0.044], [0.209, 0.012], [0.192, -0.006], [0.150, -0.012], [0.050, -0.012], [0.036, -0.008], [-0.098, -0.008], [-0.140, -0.010], [-0.146, -0.031], [-0.214, -0.031], [-0.222, -0.024], [-0.300, -0.050], [-0.338, -0.056]], 0.0520, shell, 0.0060, crown(0.048, 0.068, 0.22));
    both((side) => {
      // Facets: a raised fore-end panel with vents, a cheek panel and the panel lines between them
      s.plate([[0.040, 0.004], [0.180, 0.004], [0.196, 0.022], [0.180, 0.044], [0.040, 0.044], [0.030, 0.024]], 0.0020, { at: [side * 0.0262, 0, 0], bevel: 0.0007, tint: M(shell, 0.84) });
      for (let i = 0; i < 4; i++) box(side * 0.0274, 0.0240, 0.072 + i * 0.026, 0.0012, 0.0200, 0.0080, '#15181a', 1, [0.30, 0, 0], 0);
      s.plate([[-0.322, 0.008], [-0.160, 0.014], [-0.150, 0.030], [-0.160, 0.046], [-0.318, 0.044]], 0.0020, { at: [side * 0.0262, 0, 0], bevel: 0.0007, tint: M(shell, 0.90) });
      box(side * 0.0262, 0.0010, -0.120, 0.0012, 0.0180, 0.0020, '#15181a', 1, [0, 0, 0], 0);
      box(side * 0.0262, 0.0500, 0.020, 0.0012, 0.0020, 0.200, '#15181a', 1, [0, 0, 0], 0);
    });
    // Butt pad, cheek rest, the ejection port by the cheek and its deflector
    box(0, 0.0010, -0.3460, 0.0560, 0.1180, 0.0160, rubber, 1, [0, 0, 0], 0.0050);
    for (let i = 0; i < 5; i++) box(0, -0.0400 + i * 0.0200, -0.3545, 0.0440, 0.0035, 0.0015, '#0c0e10', 1, [0, 0, 0], 0);
    box(0, 0.0690, -0.225, 0.0360, 0.0040, 0.1700, rubber, 1, [0, 0, 0], 0.0015);
    box(0.0262, 0.0360, -0.172, 0.0014, 0.0180, 0.0560, '#0e1113', 1, [0, 0, 0], 0);
    box(0.0268, 0.0360, -0.172, 0.0012, 0.0110, 0.0420, '#8a949c', 1, [0, 0, 0], 0);
    box(0.0290, 0.0460, -0.136, 0.0060, 0.0120, 0.0180, shell, 0.80, [0, 0.4, 0], 0.0020);
    // The handle: two legs, a long bar with a rail along its top, and a prism sight at its rear
    s.plate([[-0.236, 0.066], [-0.196, 0.066], [-0.204, 0.099], [-0.226, 0.099]], 0.0200, { bevel: 0.0030, tint: M(dark) });
    s.plate([[0.118, 0.064], [0.160, 0.064], [0.148, 0.099], [0.128, 0.099]], 0.0200, { bevel: 0.0030, tint: M(dark) });
    box(0, 0.1030, -0.040, 0.0240, 0.0110, 0.3800, dark, 1, [0, 0, 0], 0.0025);
    for (let i = 0; i < 17; i++) box(0, 0.1100, -0.222 + i * 0.0230, 0.0240, 0.0034, 0.0100, '#353c42', 1, [0, 0, 0], 0);
    box(0, 0.1250, -0.150, 0.0280, 0.0260, 0.0600, '#23282c', 1, [0, 0, 0], 0.0040);
    s.lathe([0, 0.1270, -0.1205], [0, 0, 1], [[0.0090, 0], [0.0090, 0.0015]], { segs: 14, tint: M('#1d3140') });
    s.lathe([0, 0.1270, -0.1795], [0, 0, -1], [[0.0080, 0], [0.0085, 0.0040], [0.0060, 0.0050]], { segs: 14, tint: M('#15191c') });
    s.lathe([0.0140, 0.1260, -0.150], [1, 0, 0], [[0.0060, 0], [0.0060, 0.0040], [0.0050, 0.0050]], { segs: 12, tint: M(dark) });
    // A non-reciprocating charging handle forward on the left, the bolt-catch paddle above the grip
    box(-0.0262, 0.0540, 0.060, 0.0012, 0.0040, 0.1100, '#121416', 1, [0, 0, 0], 0);
    box(-0.0300, 0.0540, 0.104, 0.0080, 0.0090, 0.0200, dark, 1, [0, 0, 0], 0.0020);
    s.plate([[-0.046, -0.004], [-0.014, -0.005], [-0.008, 0.003], [-0.012, 0.009], [-0.042, 0.007]], 0.0040, { at: [-0.0282, 0.0160, 0], bevel: 0.0012, tint: M(dark) });
    lever(-0.0262, 0.0000, -0.078, 0.0150, 0.10);
    box(0, -0.0345, -0.2185, 0.0160, 0.0070, 0.0090, dark, 1, [0.30, 0, 0], 0.0015);
    // Where the barrel leaves the nose; sling points
    s.lathe([0, 0.035, 0.205], [0, 0, 1], [[0.0150, 0], [0.0160, 0.003], [0.0160, 0.010], [0.0130, 0.012]], { segs: 16, tint: M(dark) });
    s.lathe([-0.0262, 0.0100, -0.320], [-1, 0, 0], [[0.0060, 0], [0.0060, 0.0030], [0.0040, 0.0040]], { segs: 12, tint: M('#59636b') });
    sling(0.176, -0.0090, 0, 0.0060);
  } else if (weapon === 'scout') {
    // Trailfinder S8, a light bolt gun: a round action bedded in a slim thumbhole stock cut away to a skeleton, a fluted
    // barrel floated over the fore-end, and a compact scope on two rings with its caps flipped open.
    const stock = '#56604f', action = '#2b3136', glass = '#1d2f3d', sc = '#20262a';
    s.lathe([0, 0.036, -0.124], [0, 0, 1], [[0.0115, 0], [0.0145, 0.005], [0.0145, 0.204], [0.0130, 0.210]], { segs: 18, tint: M(action) });
    s.lathe([0, 0.036, -0.146], [0, 0, 1], [[0.0045, 0], [0.0110, 0.004], [0.0120, 0.012], [0.0120, 0.022]], { segs: 14, tint: M('#20262a') });
    box(0.0140, 0.0420, 0.010, 0.0040, 0.0120, 0.0500, '#0c0f11', 1, [0, 0, 0], 0);
    const fluted = (z: number, flute: number, r: number): Vec[] => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, rr = r - (i % 2 ? flute : 0); return [Math.cos(a) * rr, 0.036 + Math.sin(a) * rr, z] as Vec; });
    s.loft([fluted(0.082, 0, 0.0135), fluted(0.098, 0, 0.0120), fluted(0.190, 0, 0.0108), fluted(0.202, 0.0021, 0.0106), fluted(0.578, 0.0021, 0.0100), fluted(0.590, 0, 0.0100), fluted(0.646, 0, 0.0098)], (r, i) => M('#30363b', i % 2 && r >= 3 && r <= 4 ? 0.55 : 1));
    // Fore-end clear of the barrel, the bedding, and the skeleton: comb, lower beam from the foot of the grip, brace, butt.
    s.plate([[0.086, 0.0230], [0.300, 0.0230], [0.314, 0.0150], [0.312, 0.0010], [0.298, -0.0100], [0.086, -0.0120]], 0.0360, { bevel: 0.0060, tint: M(stock), taper: (_z, y) => 1 - 0.12 * smooth01((y - 0.010) / 0.013) });
    both((side) => { for (let i = 0; i < 4; i++) box(side * 0.0181, 0.0060, 0.150 + i * 0.034, 0.0012, 0.0100, 0.0200, '#15191b', 1, [0, 0, 0], 0); });
    s.plate([[-0.128, 0.0300], [0.090, 0.0300], [0.090, -0.0130], [0.040, -0.0130], [0.032, -0.0080], [-0.100, -0.0080], [-0.128, 0.0000]], 0.0380, { bevel: 0.0060, tint: M(stock) });
    s.plate([[-0.126, 0.0300], [-0.180, 0.0360], [-0.356, 0.0440], [-0.356, 0.0160], [-0.180, 0.0100], [-0.134, 0.0040], [-0.112, -0.0060]], 0.0340, { bevel: 0.0060, tint: M(stock) });
    s.plate([[-0.074, -0.0980], [-0.088, -0.1160], [-0.356, -0.0800], [-0.356, -0.0560], [-0.110, -0.0920]], 0.0300, { bevel: 0.0060, tint: M(stock) });
    s.plate([[-0.196, 0.0140], [-0.182, 0.0120], [-0.276, -0.0640], [-0.294, -0.0620]], 0.0280, { bevel: 0.0050, tint: M(stock) });
    s.plate([[-0.312, 0.0440], [-0.356, 0.0460], [-0.356, -0.0800], [-0.312, -0.0700], [-0.324, -0.0150]], 0.0340, { bevel: 0.0060, tint: M(stock) });
    // Cheek riser on two posts, butt pad, sling studs
    box(0, 0.0520, -0.270, 0.0280, 0.0100, 0.1000, '#444c42', 1, [0, 0, 0], 0.0030);
    for (const z of [-0.245, -0.300]) box(0, 0.0450, z, 0.0060, 0.0100, 0.0060, sc, 1, [0, 0, 0], 0.0010);
    box(0, -0.0170, -0.3630, 0.0360, 0.1320, 0.0140, '#1b1f22', 1, [0, 0, 0], 0.0045);
    for (let i = 0; i < 6; i++) box(0, -0.0700 + i * 0.0210, -0.3702, 0.0280, 0.0030, 0.0012, '#0c0e10', 1, [0, 0, 0], 0);
    for (const [y, z] of [[-0.0105, 0.270], [-0.0780, -0.320]] as const) s.lathe([0, y, z], [0, -1, 0], [[0.0040, 0], [0.0040, 0.0040], [0.0052, 0.0060], [0.0030, 0.0080]], { segs: 10, tint: M('#59636b') });
    // Scope: eyepiece, tube and objective in one turned piece, turrets, two rings on their bases, caps open on hinges
    const sy = 0.0940;
    s.lathe([0, sy, -0.128], [0, 0, 1], [[0.0120, 0], [0.0168, 0.004], [0.0170, 0.028], [0.0135, 0.040], [0.0122, 0.046], [0.0122, 0.224], [0.0150, 0.236], [0.0182, 0.262], [0.0186, 0.282], [0.0176, 0.286], [0.0150, 0.287]], { segs: 18, tint: (r) => M(r === 0 || r === 10 ? glass : sc) });
    s.lathe([0, sy + 0.0120, 0.010], [0, 1, 0], [[0.0085, 0], [0.0085, 0.0110], [0.0075, 0.0130], [0.0040, 0.0135]], { segs: 14, tint: M(sc) });
    s.lathe([0.0120, sy, 0.010], [1, 0, 0], [[0.0085, 0], [0.0085, 0.0100], [0.0075, 0.0120], [0.0040, 0.0125]], { segs: 14, tint: M(sc) });
    for (const z of [-0.040, 0.062]) {
      s.lathe([0, sy, z - 0.007], [0, 0, 1], [[0.0136, 0], [0.0142, 0.002], [0.0142, 0.012], [0.0136, 0.014]], { segs: 18, tint: M('#2a3035') });
      box(0, (sy - 0.0136 + 0.0500) / 2, z, 0.0120, sy - 0.0136 - 0.0500 + 0.004, 0.0140, '#2a3035', 1, [0, 0, 0], 0.0015);
    }
    for (const [z, back] of [[0.159, 1], [-0.128, -1]] as const) {
      const hingeY = sy + (back > 0 ? 0.0186 : 0.0170);
      box(0, hingeY + 0.0010, z, 0.0080, 0.0040, 0.0050, sc, 1, [0, 0, 0], 0.0010);
      s.lathe([0, hingeY + 0.0180, z + back * 0.0065], [0, -0.34 * back, 0.94], [[0.0185, -0.0030], [0.0192, -0.0020], [0.0192, 0.0030], [0.0150, 0.0040]], { segs: 16, tint: M('#33393e') });
    }
  } else if (weapon === 'negev') {
    // Bulwark N100, belt fed: a deep receiver under a hinged feed cover, a perforated shroud carrying the handle and
    // the folded bipod, and a skeleton stock with a shoulder rest.
    const body = '#2d3338', cover = '#363d43', poly = '#25292c';
    half([[-0.150, 0.040], [0.172, 0.040], [0.172, 0.004], [0.160, -0.012], [0.036, -0.012], [0.030, -0.010], [-0.104, -0.010], [-0.150, 0.004]], 0.0560, body, 0.0050);
    half([[-0.152, 0.040], [-0.152, 0.068], [-0.144, 0.074], [-0.026, 0.074], [-0.018, 0.086], [0.136, 0.088], [0.150, 0.082], [0.160, 0.062], [0.166, 0.040]], 0.0540, cover, 0.0050, crown(0.074, 0.088, 0.18));
    groove(0.0272, 0.0745, 0.062, 0.168);
    groove(0.0282, 0.0400, 0.010, 0.300);
    s.lathe([-0.0250, 0.0800, 0.146], [1, 0, 0], [[0.0055, 0], [0.0055, 0.0500]], { segs: 10, tint: M('#4a535b') });
    box(0, 0.0800, -0.012, 0.0140, 0.0100, 0.0120, '#1b2024', 1, [0, 0, 0], 0.0015);
    both((side) => box(side * 0.0055, 0.0880, -0.012, 0.0030, 0.0080, 0.0100, '#1b2024', 1, [0, 0, 0], 0.0008));
    // Feed tray window on the left, dust cover and charging handle on the right, pins
    box(-0.0277, 0.0540, 0.050, 0.0020, 0.0220, 0.0780, '#0c0f11', 1, [0, 0, 0], 0);
    box(0.0285, 0.0060, 0.070, 0.0012, 0.0140, 0.0640, body, 1.18, [0, 0, 0], 0);
    box(0.0282, 0.0420, 0.040, 0.0012, 0.0040, 0.1700, '#0c0f11', 1, [0, 0, 0], 0);
    box(0.0320, 0.0420, 0.118, 0.0080, 0.0100, 0.0220, '#4a535b', 1, [0, 0, 0], 0.0015);
    for (const [y, z] of [[0.010, -0.120], [0.010, 0.140], [0.030, 0.140]] as const) both((side) => screw([side * 0.0282, y, z], [side, 0, 0], 0.0034));
    s.lathe([0, 0.030, -0.150], [0, 0, -1], [[0.0200, 0], [0.0210, 0.002], [0.0210, 0.024], [0.0170, 0.030]], { segs: 16, tint: M(cover) });
    // Perforated shroud, the handle on its clamp, front sight, folded bipod
    s.lathe([0, 0.040, 0.168], [0, 0, 1], [[0.0215, 0], [0.0245, 0.004], [0.0245, 0.232], [0.0215, 0.240]], { segs: 18, tint: M(cover) });
    for (let i = 0; i < 7; i++) for (const a of [0.15, 0.95, 2.19, 2.99]) {
      const z = 0.188 + i * 0.030 + (a > 0.5 && a < 2.5 ? 0.015 : 0);
      if (z > 0.244 && z < 0.336) continue;
      s.lathe([Math.cos(a) * 0.0246, 0.040 + Math.sin(a) * 0.0246, z], [Math.cos(a), Math.sin(a), 0], [[0.0042, -0.0010], [0.0042, 0.0004]], { segs: 7, tint: M('#0a0c0e') });
    }
    s.lathe([0, 0.040, 0.252], [0, 0, 1], [[0.0262, 0], [0.0268, 0.002], [0.0268, 0.074], [0.0262, 0.076]], { segs: 18, tint: M('#30363b') });
    s.tube([[0, 0.0640, 0.262], [0, 0.0900, 0.266], [0, 0.1010, 0.290], [0, 0.0900, 0.314], [0, 0.0640, 0.318]], [0.0060, 0.0068, 0.0070, 0.0068, 0.0060], { segs: 10, tint: M(poly) });
    box(0, 0.0400, 0.414, 0.0300, 0.0340, 0.0180, cover, 1, [0, 0, 0], 0.0030);
    box(0, 0.0680, 0.414, 0.0040, 0.0200, 0.0060, '#15191c', 1, [0, 0, 0], 0);
    both((side) => box(side * 0.0085, 0.0640, 0.414, 0.0030, 0.0220, 0.0100, cover, 1, [0, 0, 0], 0.0008));
    box(0, 0.0130, 0.392, 0.0300, 0.0160, 0.0200, '#23282c', 1, [0, 0, 0], 0.0025);
    both((side) => {
      s.tube([[side * 0.0090, 0.0060, 0.388], [side * 0.0110, -0.0010, 0.330], [side * 0.0120, -0.0030, 0.210]], 0.0042, { segs: 8, tint: M('#3a4249') });
      s.lathe([side * 0.0120, -0.0030, 0.214], [0, 0, -1], [[0.0058, 0], [0.0058, 0.0100], [0.0030, 0.0140]], { segs: 10, tint: M('#1a1e21') });
    });
    // Skeleton stock: a front block, top and bottom beams and the rear post, then the pad and a shoulder rest
    s.plate([[-0.176, 0.064], [-0.214, 0.064], [-0.214, -0.022], [-0.176, -0.012]], 0.0480, { bevel: 0.0050, tint: M(poly) });
    s.plate([[-0.212, 0.064], [-0.336, 0.062], [-0.336, 0.038], [-0.212, 0.042]], 0.0440, { bevel: 0.0050, tint: M(poly) });
    s.plate([[-0.212, -0.004], [-0.336, -0.044], [-0.336, -0.068], [-0.212, -0.024]], 0.0420, { bevel: 0.0050, tint: M(poly) });
    s.plate([[-0.300, 0.050], [-0.336, 0.050], [-0.336, -0.056], [-0.300, -0.048]], 0.0460, { bevel: 0.0050, tint: M(poly) });
    box(0, -0.0020, -0.3430, 0.0480, 0.1260, 0.0140, '#15181a', 1, [0, 0, 0], 0.0045);
    s.plate([[-0.338, 0.058], [-0.356, 0.060], [-0.360, 0.078], [-0.352, 0.082], [-0.344, 0.070], [-0.338, 0.068]], 0.0360, { bevel: 0.0030, tint: M('#3a4249') });
  } else {
    // A pump gun's body is one forging, rounded over the top and swept into the wrist.
    const body = '#2f363c';
    half([[-0.1580, -0.0040], [-0.1800, 0.0120], [-0.1900, 0.0320], [-0.1860, 0.0510], [-0.1720, 0.0640], [-0.1480, 0.0705], [-0.0900, 0.0725], [0.1480, 0.0725], [0.1740, 0.0680], [0.1880, 0.0580], [0.1905, 0.0300], [0.1895, 0.0060], [0.1780, -0.0040], [0.1400, -0.0088], [0.0500, -0.0115], [-0.0900, -0.0115], [-0.1350, -0.0100]], 0.0506, body, 0.0078, (z, y) => (1 - 0.34 * smooth01((y - 0.054) / 0.0185)) * (1 - 0.12 * smooth01((-z - 0.130) / 0.060)));
    // Machined flats and lines
    groove(0.0250, 0.0330, -0.010, 0.300, 0.0016);
    both((side) => {
      s.plate([[-0.1200, 0.0385], [-0.0420, 0.0385], [-0.0320, 0.0440], [-0.0420, 0.0495], [-0.1180, 0.0495], [-0.1270, 0.0440]], 0.0014, { at: [side * 0.0254, 0, 0], bevel: 0.0005, tint: M(body, 1.16) });
      s.plate([[-0.1160, 0.0020], [0.0560, 0.0020], [0.0480, -0.0090], [-0.1060, -0.0090]], 0.0012, { at: [side * 0.0250, 0, 0], bevel: 0.0005, tint: M(body, 0.74) });
      for (let i = 0; i < 4; i++) box(side * 0.0253, 0.0200, 0.1200 + i * 0.0130, 0.0014, 0.0150, 0.0056, '#14181c', 1, [0.35, 0, 0], 0.0004);
      screw([side * 0.0252, -0.0030, -0.0880], [side, 0, 0], 0.0032); screw([side * 0.0252, -0.0030, 0.0280], [side, 0, 0], 0.0032);
    });
    // Loading gate and lifter, cross-bolt safety, slide release
    box(0, -0.0108, 0.1010, 0.0330, 0.0030, 0.0860, '#0f1315'); box(0, -0.0118, 0.1030, 0.0260, 0.0026, 0.0720, '#848e96', 1, [0.03, 0, 0]);
    s.lathe([-0.0300, 0.0020, -0.1040], [1, 0, 0], [[0.0040, 0], [0.0048, 0.0016], [0.0048, 0.0584], [0.0040, 0.0600]], { segs: 12, tint: M('#717b84') });
    s.lathe([-0.0312, 0.0020, -0.1040], [1, 0, 0], [[0.0032, 0], [0.0034, 0.0012]], { segs: 10, tint: M('#b3402f') });
    box(-0.0262, -0.0050, 0.0440, 0.0036, 0.0070, 0.0150, '#59636b', 1, [0.2, 0, 0]);
    // Collars where the barrel and the tube enter, and the ventilated rib
    barrelNut(0.042, 0.1890, 0.0182, '#3a424a', 10);
    s.lathe([0, 0.014, 0.1870], [0, 0, 1], [[0.0170, 0], [0.0178, 0.0020], [0.0178, 0.0120], [0.0160, 0.0150]], { segs: 18, tint: M('#3a424a') });
    box(0, 0.0600, 0.3500, 0.0086, 0.0030, 0.3300, '#262c31', 1, [0, 0, 0], 0.0008);
    for (let i = 0; i < 9; i++) box(0, 0.0574, 0.2000 + i * 0.0375, 0.0056, 0.0044, 0.0100, '#262c31');
    box(0, 0.0745, -0.1200, 0.0110, 0.0060, 0.0240, '#1b2024'); for (let i = 0; i < 5; i++) box(0, 0.0728, -0.0880 + i * 0.0440, 0.0120, 0.0012, 0.0300, body, 0.80, [0, 0, 0], 0.0004);
  }
  return s;
}

// ---------------------------------------------------------------------------
// Long guns
// ---------------------------------------------------------------------------
/** Stocks fall away from the receiver to a deep butt; `top` keeps the comb line straight. */
export const stockShape = (h: number, d: number, neck: number) => (p: Vec): Vec => {
  const t = smooth01(p[2] / d + 0.5);
  const scale = 1 + (neck - 1) * t;
  return [p[0] * (1 - 0.10 * t), h / 2 - (h / 2 - p[1]) * scale, p[2]];
};

/** Rounded walnut with continuous grain across the comb, sides and underside. */
export function woodFurniture(ctx: Ctx, close: boolean): void {
  addParts(ctx, sculptParts(`walnut:${close}`, put => {
    const timber = new Sculpt(), walnut = over('#4e3725');
    const piece = (y: number, z: number, w: number, h: number, depth: number, stock = false) => {
      const count = close ? 32 : 12, steps = close ? 20 : 7;
      const taper = stockShape(h, depth, .52);
      const power = (v: number) => Math.sign(v) * Math.abs(v) ** (stock ? .58 : .72);
      const rows = Array.from({ length: steps + 1 }, (_, j) => {
        const t = j / steps, edge = j === 0 || j === steps ? .92 : 1;
        return Array.from({ length: count }, (_, k): Vec => {
          const a = Math.PI * 2 * k / count;
          const blank: Vec = [w / 2 * power(Math.cos(a)) * edge, h / 2 * power(Math.sin(a)) * edge, depth * (t - .5)];
          const p = stock ? taper(blank) : blank;
          return [p[0], y + p[1], z + p[2]];
        });
      });
      timber.loft(rows, (j, k) => {
        const a = k * Math.PI * 2 / count, t = j / steps;
        const grain = Math.sin(11 * a + 2 * Math.sin(5 * t + a) + .4 * Math.sin(12 * t + 4 * a));
        const edge = j === 0 || j === steps;
        return walnut('#744129', (.92 + .19 * grain + .09 * Math.cos(7 * a - 3 * t)) * (edge ? .73 : 1));
      }, 60);
    };
    piece(.025, .24, .056, .058, .21);
    piece(.055, .23, .048, .034, .185);
    piece(-.002, -.24, .044, .112, .20, true);
    put('stock', timber, '#4e3725');
  }));
}

/** How far back the bolt, pump or charging handle of a long gun is drawn. */
export const ACTION_TRAVEL: Partial<Record<LiveEquippedWeapon, number>> = { ak47: .072, rifle: .072, budget_t: .072, sniper: .078, scout: .070, nova: .062, mag7: .050, smg: .060, mp9: .050, mac10: .050, tec9: .050 };
/**
 * Fittings no long gun should lack: trigger, pins, sling points, magazine ribs, rails, vents and a worked muzzle.
 * With `moving`, the bolt, pump or charging handle is a piece of its own, so a hand can work it. A carried weapon keeps
 * it in the one mesh, where it costs no draw.
 */
export function addLongGunDetail(ctx: Ctx, weapon: LiveEquippedWeapon, muzzle?: { y: number; z: number; radius: number }, moving = false): void {
  const ak = weapon === 'ak47' || weapon === 'rifle', m4 = weapon === 'm4a1_s', talon = weapon === 'budget_t', halberd = weapon === 'budget_ct';
  const awp = weapon === 'sniper', scout = weapon === 'scout', nova = weapon === 'nova', mag7 = weapon === 'mag7', negev = weapon === 'negev';
  const smg = weapon === 'smg' || weapon === 'mp9' || weapon === 'mac10', tec = weapon === 'tec9';
  if (!(ak || m4 || talon || halberd || awp || scout || nova || mag7 || negev || smg || tec)) return;
  addParts(ctx, sculptParts(`long:${weapon}:${moving}:${muzzle && [muzzle.y, muzzle.z, muzzle.radius]}`, (put) => {
  const s = new Sculpt(), M = (hex: string, shade = 1) => metal(hex, shade), act = moving ? new Sculpt() : s;
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, hex: string, shade = 1, rot: Vec = [0, 0, 0], bevel = 0.0012) => s.box([x, y, z], [w, h, d], { bevel: Math.min(bevel, Math.min(w, h, d) * 0.4), rot, tint: M(hex, shade) });
  const both = (f: (side: number) => void) => { f(-1); f(1); };
  const pin = (x: number, y: number, z: number, r = 0.0030, hex = '#6d7780') => s.lathe([x, y, z], [Math.sign(x), 0, 0], [[r, -0.001], [r, 0.0012], [r * 0.65, 0.0020], [r * 0.3, 0.0014]], { segs: 9, tint: M(hex) });
  const rail = (y: number, from: number, to: number, w = 0.0200) => {
    box(0, y, (from + to) / 2, w * 0.86, 0.0050, to - from, '#2b3237');
    for (let z = from + 0.005; z < to - 0.003; z += 0.0105) box(0, y + 0.0042, z, w, 0.0042, 0.0056, '#363e44', 1, [0, 0, 0], 0.0008);
  };
  const sling = (z: number, y: number, r = 0.0085) => s.tube(Array.from({ length: 9 }, (_, i) => { const a = -0.3 + (i / 8) * (Math.PI + 0.6); return [0, y - Math.sin(a) * r * 1.5, z + Math.cos(a) * r] as Vec; }), 0.0018, { segs: 6, tint: M('#717b84') });
  /** Slots cut around a round barrel part. */
  const slots = (z0: number, n: number, step: number, y: number, r: number, hex = '#0f1315') => { for (let i = 0; i < n; i++) for (const a of [0.5, 1.6, 2.7, 3.8, 4.9, 6.0]) s.box([Math.cos(a) * r, y + Math.sin(a) * r, z0 + i * step], [0.0030, 0.0062, step * 0.55], { bevel: 0.0006, rot: [0, 0, a], tint: M(hex) }); };

  // Rack inlay and inspection punches on the near wall, legible during a reload.
  if ((ak || m4) && moving) {
    const x = ak ? -.026 : -.025;
    box(x - .00045, .027, -.059, .0014, .021, .073, '#1c2226');
    for (let i = 0; i < 18; i++) {
      const tall = i % 5 === 0 || i % 7 === 0;
      box(x - .00125, .029, -.087 + i * .0023, .00055, tall ? .007 : .004, i % 3 ? .0008 : .0014,
        '#92988f', 1, [0, 0, 0], 0);
    }
    for (const z of [-.12, -.098, .098]) {
      pin(x, .043, z, .004, '#43484b');
      box(x - .0021, .043, z, .0006, .0011, .005, '#111718', 1, [.46, 0, 0], 0);
    }
    box(x, .055, -.008, .003, .003, .25, '#50575b');
  }
  addTrigger(s, weapon, '#4a535b', false);
  addLongGrip(s, weapon);
  if (ak) {
    both((side) => {
      for (const [y, z] of [[0.044, -0.118], [0.010, -0.118], [0.012, 0.028], [0.044, 0.122], [0.008, 0.122]] as const) pin(side * 0.0262, y, z, 0.0034);
      box(side * 0.0266, 0.030, 0.050, 0.0014, 0.0220, 0.062, '#14181b', 0.9);
      box(side * 0.0265, 0.0025, -0.002, 0.0016, 0.0018, 0.270, '#14181b');
      for (let i = 0; i < 4; i++) box(side * 0.0286, 0.014, 0.170 + i * 0.044, 0.0016, 0.0120, 0.026, '#12100c');
      box(side * 0.0236, 0.010, -0.315, 0.0014, 0.030, 0.016, '#1a1c20');
    });
    // Rear trunnion, scalloped cover latch and the folded seam over the stock.
    box(0, .045, -.155, .046, .038, .011, '#252e34');
    box(0, .058, -.162, .021, .016, .011, '#515a5d');
    for (let j = -1; j <= 1; j++) box(0, .058 + .0035 * j, -.168, .016, .0013, .0015, '#242a30');
    box(0, .053, -.178, .014, .003, .048, '#3b4347');
    s.lathe([0, .054, -.187], [0, 1, 0], [[.004, 0], [.004, .001], [.002, .002]], { segs: 10, tint: M('#828785') });
    // Selector lever, charging handle and bolt
    s.plate([[-0.058, -0.0045], [0.030, -0.0065], [0.046, 0.0020], [0.030, 0.0065], [-0.050, 0.0050], [-0.066, 0.0005]], 0.0030, { at: [0.0282, 0.030, -0.048], bevel: 0.0009, tint: M('#4a535b') });
    box(0.0300, 0.030, -0.106, 0.0070, 0.0070, 0.0090, '#59636b');
    act.lathe([0.026, 0.046, 0.072], [1, 0, 0], [[0.0046, 0], [0.0046, 0.0120], [0.0058, 0.0150], [0.0052, 0.0240], [0.0030, 0.0265]], { segs: 12, tint: M('#8a949c') });
    act.box([0.0245, 0.046, 0.040], [0.0050, 0.0130, 0.072], { bevel: 0.0012, tint: M('#9aa4ac') });
    for (let i = 0; i < 7; i++) s.tube(Array.from({ length: 9 }, (_, j) => { const q = (j / 8 - 0.5) * 2.1; return [Math.sin(q) * 0.0236, 0.054 + Math.cos(q) * 0.0236, -0.110 + i * 0.036] as Vec; }), [0.0012, 0.0016, 0.0020, 0.0020, 0.0020, 0.0020, 0.0020, 0.0016, 0.0012].map((r) => [0.0034, r] as const), { segs: 6, up: [0, 1, 0], tint: M('#3a424a') });
    for (const z of [0.150, 0.340]) s.lathe([0, 0.060, z], [0, 0, 1], [[0.0185, 0], [0.0195, 0.003], [0.0195, 0.010], [0.0185, 0.013]], { segs: 16, tint: M('#2a3036') });
    sling(0.372, 0.012); sling(-0.330, -0.034);
    slots(0.546, 2, 0.013, 0.035, 0.0148);
    box(0, 0.010, -0.3425, 0.0440, 0.104, 0.0050, '#20262b');
    for (let i = 0; i < 6; i++) box(0, -0.030 + i * 0.016, -0.3455, 0.0400, 0.0030, 0.0020, '#12161a');
    box(0, 0.024, 0.052, 0.034, 0.018, 0.010, '#2a3036');
    box(0, -0.014, 0.108, 0.022, 0.028, 0.007, '#4a535b', 1, [-0.3, 0, 0]);
  } else if (m4) {
    for (let i = 0; i < 10; i++) {
      const z = .157 + .014 * i;
      s.lathe([0, .035, z], [0, 0, 1], [[.0228, 0], [.0243, .002], [.0243, .006], [.0228, .008]],
        { segs: moving ? 20 : 12, tint: i => M(i === 2 ? '#394047' : '#242a2d') });
    }
    // Ribbed rear collar catches the light along the stock.
    for (let j = 0; j < 3; j++) s.lathe([0, .042, -.154 - .005 * j], [0, 0, 1],
      [[.024, 0], [.026, .001], [.026, .003], [.024, .004]], { segs: 16, tint: M(j === 1 ? '#202429' : '#424a50') });
    // Carry handle: two legs and an arched bar, with daylight between them
    for (const [z, lean] of [[-0.040, 0.25], [0.074, -0.35]] as const) box(0, 0.083, z, 0.0200, 0.0320, 0.0150, '#2b3237', 1, [lean, 0, 0], 0.0030);
    s.tube([[0, 0.090, -0.052], [0, 0.1010, -0.030], [0, 0.1030, 0.020], [0, 0.0990, 0.066], [0, 0.088, 0.082]], [[0.0060, 0.0100], [0.0068, 0.0112], [0.0068, 0.0112], [0.0064, 0.0106], [0.0056, 0.0092]], { segs: 12, up: [1, 0, 0], tint: M('#30373d') });
    rail(0.0715, -0.135, 0.128, 0.0195);
    both((side) => {
      for (const [y, z] of [[0.030, 0.118], [0.004, -0.100], [0.006, 0.020], [0.006, -0.046]] as const) pin(side * 0.0252, y, z, 0.0032);
      box(side * 0.0254, 0.0165, -0.004, 0.0014, 0.0016, 0.260, '#101417');
      for (let i = 0; i < 6; i++) for (const y of [0.026, 0.044]) box(side * 0.0226, y, 0.150 + i * 0.026, 0.0030, 0.0085, 0.0165, '#101417');
      for (let i = 0; i < 3; i++) box(side * 0.0214, 0.010, -0.262 + i * 0.022, 0.0016, 0.048, 0.0070, '#12161a', 1, [0.35, 0, 0]);
    });
    for (let i = 0; i < 9; i++) box(0, 0.0115, 0.146 + i * 0.0185, 0.0300, 0.0048, 0.0110, '#22282d');
    box(0.0262, 0.046, 0.030, 0.0020, 0.0215, 0.062, '#0f1315');
    box(0.0258, 0.046, 0.028, 0.0018, 0.0160, 0.046, '#8d979f');
    s.plate([[-0.030, -0.011], [0.030, -0.011], [0.030, -0.002], [-0.030, -0.002]], 0.0022, { at: [0.0275, 0.034, 0.030], bevel: 0.0006, rot: [0, 0, -0.5], tint: M('#2b3237') });
    s.lathe([-0.0252, 0.012, -0.036], [-1, 0, 0], [[0.0056, 0], [0.0056, 0.0026], [0.0042, 0.0034]], { segs: 12, tint: M('#59636b') });
    box(-0.0290, 0.0135, -0.026, 0.0026, 0.0052, 0.0220, '#59636b', 1, [0.2, 0, 0]);
    box(0.0262, -0.002, 0.046, 0.0034, 0.0100, 0.0140, '#59636b');
    s.lathe([0, 0.042, -0.082], [0, 0, -1], [[0.0220, 0], [0.0232, 0.003], [0.0232, 0.011], [0.0215, 0.014]], { segs: 18, tint: M('#4a535b') });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.box([Math.cos(a) * 0.0230, 0.042 + Math.sin(a) * 0.0230, -0.089], [0.0026, 0.0056, 0.0090], { bevel: 0.0005, rot: [0, 0, a], tint: M('#20262b') }); }
    sling(0.262, 0.006); sling(-0.268, -0.040);
    // Knurled suppressor collar and end cap
    for (const [z, r] of [[0.302, 0.0222], [0.522, 0.0214]] as const) s.lathe([0, 0.035, z], [0, 0, 1], [[r - 0.002, 0], [r, 0.003], [r, 0.013], [r - 0.002, 0.016]], { segs: 18, tint: M('#2b3237') });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; s.box([Math.cos(a) * 0.0220, 0.035 + Math.sin(a) * 0.0220, 0.310], [0.0018, 0.0030, 0.0100], { bevel: 0.0004, rot: [0, 0, a], tint: M('#59636b') }); }
  } else if (talon) {
    // The charging handle rides the carrier in its slot: a flat paddle bent up and out for the thumb.
    act.box([0.0255, 0.0465, 0.048], [0.0045, 0.0100, 0.058], { bevel: 0.0012, tint: M('#9aa4ac') });
    act.tube([[0.0260, 0.0465, 0.072], [0.0350, 0.0480, 0.073], [0.0430, 0.0510, 0.074]], [0.0040, 0.0038, 0.0036], { segs: 8, tint: M('#8a949c') });
    act.box([0.0470, 0.0530, 0.0740], [0.0090, 0.0140, 0.0180], { bevel: 0.0025, rot: [0, 0, 0.35], tint: M('#8a949c') });
    for (let i = 0; i < 3; i++) act.box([0.0505, 0.0545, 0.0680 + i * 0.006], [0.0012, 0.0110, 0.0020], { bevel: 0.0003, rot: [0, 0, 0.35], tint: M('#4a535b') });
    // Three slots each side of the brake and two ports over it
    if (muzzle) for (let i = 0; i < 3; i++) {
      const z = muzzle.z - 0.045 + i * 0.016;
      both((side) => box(side * 0.0150, muzzle.y, z, 0.0026, 0.0090, 0.0080, '#0e1215', 1, [0, 0, 0], 0));
      if (i < 2) box(0, muzzle.y + 0.0150, z + 0.008, 0.0060, 0.0026, 0.0060, '#0e1215', 1, [0, 0, 0], 0);
    }
    sling(0.331, 0.026);
  } else if (halberd) {
    // Prong slots in the flash hider
    if (muzzle) for (const a of [0.39, 1.96, 3.53, 5.11]) s.box([Math.cos(a) * 0.0128, muzzle.y + Math.sin(a) * 0.0128, muzzle.z - 0.020], [0.0030, 0.0050, 0.0300], { bevel: 0, rot: [0, 0, a], tint: M('#0c0f11') });
  } else if (awp) {
    for (let i = 0; i < 24; i++) {
      const a = Math.PI * i / 12;
      box(.011 * Math.cos(a), .14, .040 + .011 * Math.sin(a), .0014, i % 4 ? .006 : .011, .001,
        i % 4 ? '#1c2225' : '#d6d1b9', 1, [0, -a, 0], 0);
    }
    both((side) => {
      const x = side * 0.0312;
      for (let i = 0; i < 5; i++) box(x, 0.018, 0.080 + i * 0.036, 0.0022, 0.0150, 0.0220, '#141a14');
      for (const z of [-0.150, -0.060, 0.050]) pin(x, 0.020, z, 0.0038);
      box(x, 0.052, 0.010, 0.0018, 0.0024, 0.300, '#10140f');
    });
    const bx = 0.032, by = 0.042, bz = -0.040;
    act.lathe([bx * 0.6, by, bz], [1, -0.55, 0], [[0.0042, 0], [0.0040, 0.0320], [0.0090, 0.0390], [0.0105, 0.0470], [0.0085, 0.0550], [0.0030, 0.0580]], { segs: 14, tint: M('#a0aab2') });
    act.lathe([0, by + 0.008, bz - 0.080], [0, 0, 1], [[0.0110, 0], [0.0120, 0.003], [0.0120, 0.150], [0.0105, 0.153]], { segs: 14, tint: M('#8f99a1') });
    const sy = 0.11, r = 0.0225;
    for (const z of [-0.030, 0.105]) { s.lathe([0, sy, z], [0, 0, 1], [[r, 0], [r + 0.0034, 0.0020], [r + 0.0034, 0.0180], [r, 0.0200]], { segs: 18, tint: M('#23292e') }); box(0, sy - r - 0.006, z + 0.010, 0.0220, 0.0160, 0.0180, '#2b3237'); both((side) => { pin(side * (r + 0.0034), sy, z + 0.010, 0.0030); }); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; s.box([Math.cos(a) * 0.0112, sy + 0.028, 0.040 + Math.sin(a) * 0.0112], [0.0022, 0.0130, 0.0032], { bevel: 0.0005, rot: [0, -a, 0], tint: M('#4a535b') }); }
    s.lathe([0, sy, -0.076], [0, 0, -1], [[r, 0], [r + 0.003, 0.003], [r + 0.003, 0.018], [r, 0.021]], { segs: 18, tint: M('#14181b') });
    both((side) => { for (let i = 0; i < 3; i++) box(side * 0.0230, 0.038, 0.762 + i * 0.020, 0.0030, 0.0240, 0.0110, '#0c0f11'); });
    box(0, 0.015, -0.4395, 0.0500, 0.116, 0.0080, '#15191c'); for (let i = 0; i < 7; i++) box(0, -0.032 + i * 0.016, -0.4440, 0.0440, 0.0034, 0.0020, '#0c0f11');
    both((side) => { for (let i = 0; i < 2; i++) pin(side * 0.0262, 0.022 - i * 0.026, -0.300, 0.0044); });
    sling(0.300, -0.014); sling(-0.400, -0.046);
  } else if (scout) {
    // The bolt: its body above the action and a straight handle swept down to a big fluted knob.
    act.lathe([0.0040, 0.0450, -0.114], [0, 0, 1], [[0.0080, 0], [0.0092, 0.003], [0.0092, 0.128], [0.0080, 0.132]], { segs: 12, tint: M('#9aa4ac') });
    act.tube([[0.0090, 0.0440, -0.031], [0.0300, 0.0360, -0.032], [0.0440, 0.0250, -0.033]], [0.0040, 0.0036, 0.0034], { segs: 8, tint: M('#8a949c') });
    act.lathe([0.0430, 0.0258, -0.033], [0.80, -0.60, 0], [[0.0050, 0], [0.0085, 0.004], [0.0090, 0.010], [0.0090, 0.020], [0.0075, 0.024], [0.0030, 0.026]], { segs: 12, tint: M('#2b3136') });
    // Safety behind the bolt on the right, the bolt release on the left
    box(0.0120, 0.0440, -0.136, 0.0040, 0.0060, 0.0100, '#59636b', 1, [0, 0, 0], 0.0010);
    box(-0.0140, 0.0400, -0.100, 0.0030, 0.0070, 0.0120, '#59636b', 1, [0, 0, 0], 0.0010);
    if (muzzle) s.lathe([0, muzzle.y, muzzle.z - 0.020], [0, 0, 1], [[0.0102, 0], [0.0102, 0.002]], { segs: 14, tint: M('#14181b') });
  } else if (nova || mag7) {
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
      box(side * .0255, .022, -.105 + .007 * i, .0013, .016, .002, '#454c50', 1, [.28, 0, 0], .0004);
    }
    const pz = nova ? 0.28 : 0.22, pr = nova ? 0.0222 : 0.0212, len = nova ? 0.14 : 0.10;
    for (let i = 0; i < Math.round(len / 0.0115); i++) act.lathe([0, 0.015, pz - len / 2 + 0.006 + i * 0.0115], [0, 0, 1], [[pr, 0], [pr + 0.0016, 0.0016], [pr + 0.0016, 0.0056], [pr, 0.0072]], { segs: 16, tint: M('#1e2428') });
    both((side) => {
      for (const z of [-0.120, -0.040, 0.090]) pin(side * 0.0256, 0.012, z, 0.0034);
      box(side * 0.0254, 0.052, 0.030, 0.0016, 0.0016, 0.260, '#0f1315');
    });
    box(0.0256, 0.044, 0.020, 0.0020, 0.0230, 0.072, '#0f1315'); box(0.0262, 0.044, 0.018, 0.0018, 0.0180, 0.058, '#99a3ab');
    box(0.0300, 0.036, 0.052, 0.0110, 0.0080, 0.0120, '#8a949c');
    s.lathe([0, nova ? 0.060 : 0.066, nova ? 0.520 : 0.318], [0, 1, 0], [[0.0034, -0.004], [0.0034, 0.004], [0.0026, 0.0070]], { segs: 10, tint: M('#d0b070') });
    if (nova) { s.lathe([0, 0.014, 0.350], [0, 0, 1], [[0.0130, 0], [0.0130, 0.130], [0.0150, 0.134], [0.0150, 0.146], [0.0110, 0.150]], { segs: 16, tint: M('#2b3237') }); box(0, 0.030, 0.480, 0.0180, 0.042, 0.0120, '#23292e'); box(0, 0.010, -0.3725, 0.0440, 0.096, 0.0080, '#15191c'); sling(0.500, 0.004); for (let i = 0; i < 5; i++) both((side) => box(side * 0.0226, -0.002 + i * 0.010, -0.270, 0.0012, 0.0026, 0.090, '#101417')); }
    else { rail(0.0790, -0.080, 0.140); for (let i = 0; i < 4; i++) box(0, -0.030 - i * 0.026, -0.046 - i * 0.007, 0.0220, 0.0120, 0.0020, '#12161a', 1, [0.25, 0, 0]); }
  } else if (negev) {
    // Slots round the flash hider; sling loops on the shroud clamp and under the stock
    if (muzzle) for (const a of [0.0, 1.26, 2.51, 3.77, 5.03]) s.box([Math.cos(a) * 0.0138, muzzle.y + Math.sin(a) * 0.0138, muzzle.z - 0.022], [0.0030, 0.0050, 0.0300], { bevel: 0, rot: [0, 0, a], tint: M('#0c0f11') });
    sling(0.290, 0.0120); sling(-0.274, -0.0440);
  } else {
    // Submachine guns and the TEC
    if (!tec) rail(weapon === 'mac10' ? 0.0630 : 0.0635, weapon === 'smg' ? -0.090 : -0.080, weapon === 'smg' ? 0.210 : 0.120, 0.0185);
    both((side) => {
      const x = side * (weapon === 'smg' ? 0.0252 : weapon === 'mp9' ? 0.0232 : weapon === 'mac10' ? 0.0242 : 0.0232);
      for (const z of weapon === 'smg' ? [-0.080, 0.020, 0.180] : [-0.060, 0.010, 0.110]) pin(x, 0.012, z, 0.0030);
      for (let i = 0; i < 4; i++) box(x, .027, -.044 + i * .006, .0016, .009, .0025, '#59636b', 1, [.22, 0, 0], .0004);
      box(x, 0.044, 0.020, 0.0016, 0.0018, weapon === 'smg' ? 0.300 : 0.190, '#0f1315');
      if (!SCULPTED_RECEIVERS.has(weapon)) for (let i = 0; i < 5; i++) box(x, 0.026, (weapon === 'smg' ? 0.110 : 0.050) + i * 0.0150, 0.0018, 0.0180, 0.0080, '#101417', 1, [0.25, 0, 0]);
    });
    const px = weapon === 'smg' ? 0.0256 : 0.0240;
    box(px, 0.040, 0.030, 0.0020, 0.0190, 0.048, '#0f1315'); box(px + 0.0004, 0.040, 0.028, 0.0018, 0.0140, 0.036, '#8d979f');
    act.lathe([0, weapon === 'mac10' ? 0.0600 : 0.0600, weapon === 'mac10' ? 0.020 : 0.150], [0, 1, 0], [[0.0050, 0], [0.0050, 0.010], [0.0066, 0.012], [0.0066, 0.018], [0.0040, 0.020]], { segs: 12, tint: M('#59636b') });
    if (weapon === 'smg') { for (let i = 0; i < 4; i++) for (const a of [0.5, 2.6, 3.7, 5.8]) s.box([Math.cos(a) * 0.0172, 0.03 + Math.sin(a) * 0.0172, 0.240 + i * 0.026], [0.0026, 0.0080, 0.0140], { bevel: 0.0005, rot: [0, 0, a], tint: M('#0f1315') }); box(0, 0.015, -0.2560, 0.0340, 0.070, 0.0070, '#15191c'); }
    if (tec) { for (let i = 0; i < 5; i++) for (const a of [0.4, 1.6, 2.7, 3.9, 5.1]) s.lathe([Math.cos(a) * 0.0182, 0.036 + Math.sin(a) * 0.0182, 0.134 + i * 0.024], [Math.cos(a), Math.sin(a), 0], [[0.0052, 0], [0.0052, 0.0014]], { segs: 8, tint: M('#0f1315') }); }
    if (weapon === 'mac10') s.tube(Array.from({ length: 8 }, (_, i) => [Math.sin(i * 0.45) * 0.004, 0.018 - i * 0.012, 0.150 + Math.sin(i * 0.4) * 0.010] as Vec), [[0.010, 0.0020], [0.010, 0.0020], [0.010, 0.0020], [0.011, 0.0020], [0.011, 0.0020], [0.010, 0.0020], [0.009, 0.0020], [0.007, 0.0020]], { segs: 8, tint: M('#4a4436') });
  }
  // The bore, in this mesh so it costs no draw of its own.
  if (muzzle) s.lathe([0, muzzle.y, muzzle.z - 0.0012], [0, 0, 1], [[muzzle.radius, 0], [muzzle.radius, 0.0018], [muzzle.radius * 0.3, 0.0019]], { segs: 16, tint: M('#0c1114') });
  put('hardware', s, METAL);
  if (moving && ACTION_TRAVEL[weapon] !== undefined) put('action', act, METAL);
  }));
  const separateBelt = negev && moving;
  if (separateBelt) addParts(ctx, sculptParts('feed-belt', put => {
    const rounds = new Sculpt();
    addBelt(rounds);
    put('feed-belt', rounds, METAL);
  }));
  const magazine = buildWeaponMagazine(ctx, weapon, undefined, undefined, separateBelt);
  if (magazine) ctx.add(magazine, 0, 0, 0);
}
