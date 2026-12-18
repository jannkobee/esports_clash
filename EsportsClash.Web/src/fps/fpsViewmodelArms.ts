import { equipmentFinish } from './fpsEquipmentFinish.ts';
import { Quaternion, Vector3, type Mesh, type Scene, type StandardMaterial, type TransformNode } from '@babylonjs/core';
import { buildBaked, bumpAt, clamp01, hexTint, Sculpt, sculptParts, smooth01, vAdd, vCross, vDot, vMix, vNorm, vScale, vSub, type Tint, type Vec } from './fpsMeshSculpt.ts';
import type { OperativeStyleProfile } from './fpsOperativeDesign.ts';
import type { WeaponHandling } from './fpsWeaponDetail.ts';

/**
 * First-person hands and forearms. One hand is sculpted in its own frame (wrist at the origin, fingers along -y, thumb
 * toward +z, palm toward -x for a right hand) and laid on its weapon by where its fingers point and its palm faces. The
 * forearm runs straight back from that, so a wrist never bends further than a wrist can (MAX_WRIST_BEND, tested).
 */
export type ViewmodelHold = 'grip' | 'pistol' | 'support' | 'foregrip' | 'can' | 'knife' | 'side' | 'magazine' | 'lighter' | 'relaxed';
/** Largest angle between a hand and its forearm, in radians (25 degrees). */
export const MAX_WRIST_BEND = 25 * Math.PI / 180;

interface HoldSpec {
  /** For a right hand, in the parent's frame: where the knuckles point, where the palm faces, and the way to the elbow. */
  fingers: Vec; palmTo: Vec; forearm: Vec;
  /** The point of the closed hand that meets the target. */
  palm: Vec;
  /** Finger bends at knuckle, middle and end joints, in degrees. */
  curl: Vec;
  thumb: readonly Vec[];
}
const WRAP_THUMB: readonly Vec[] = [[-0.011, -0.013, 0.025], [-0.034, -0.022, 0.032], [-0.055, -0.041, 0.021], [-0.061, -0.064, 0.004]];
const HOLDS: Record<ViewmodelHold, HoldSpec> = {
  // Web of the hand high on the backstrap, three fingers round the front strap, thumb along the far side.
  grip: { fingers: [0, -0.15, 0.99], palmTo: [-1, 0, 0], forearm: [0.24, -0.13, -0.96], palm: [-0.041, -0.066, 0], curl: [44, 58, 66], thumb: WRAP_THUMB },
  // The free hand wraps the fingers of the one that holds the grip.
  pistol: { fingers: [-0.30, -0.06, 0.95], palmTo: [-1, 0, -0.1], forearm: [0.50, -0.16, -0.85], palm: [-0.050, -0.048, 0], curl: [30, 60, 52], thumb: [[-0.010, -0.014, 0.027], [-0.020, -0.036, 0.039], [-0.026, -0.060, 0.040], [-0.030, -0.084, 0.036]] },
  // Cradles a handguard from below, across it, with the thumb up its near side.
  support: { fingers: [-.70, .15, .70], palmTo: [-.28, 1, -.10], forearm: [.62, -.37, -.73], palm: [-.022, -.056, .001], curl: [39, 65, 64], thumb: [[-.010, -.010, .022], [-.027, -.016, .038], [-.050, -.030, .048], [-.066, -.053, .053]] },
  // Fist round an upright magazine or foregrip.
  foregrip: { fingers: [-0.38, 0.06, 0.92], palmTo: [-1, 0, -0.3], forearm: [0.46, -0.38, -0.80], palm: [-0.037, -0.060, 0], curl: [40, 58, 54], thumb: WRAP_THUMB },
  can: { fingers: [-0.16, 0.05, 0.98], palmTo: [-1, 0, -0.14], forearm: [0.32, -0.24, -0.92], palm: [-0.053, -0.070, 0], curl: [30, 54, 46], thumb: [[-0.010, -0.014, 0.027], [-0.032, -0.026, 0.044], [-0.060, -0.040, 0.047], [-0.084, -0.056, 0.044]] },
  // The handle crosses the palm on a slant, with the thumb along its spine.
  knife: { fingers: [-0.30, 0.16, 0.94], palmTo: [-0.715, -0.318, -0.174], forearm: [0.36, -0.36, -0.86], palm: [-0.031, -0.070, 0], curl: [44, 64, 56], thumb: [[-0.010, -0.014, 0.027], [-0.026, -0.034, 0.046], [-0.040, -0.062, 0.056], [-0.043, -0.090, 0.060]] },
  side: { fingers: [-0.16, 0.10, 0.98], palmTo: [-1, 0, 0.1], forearm: [0.34, -0.36, -0.87], palm: [-0.018, -0.070, 0], curl: [16, 24, 22], thumb: [[-0.008, -0.013, 0.027], [-0.016, -0.034, 0.046], [-0.026, -0.056, 0.054], [-0.032, -0.078, 0.055]] },
  magazine: { fingers: [-0.34, 0.50, 0.80], palmTo: [-0.90, 0.02, -0.40], forearm: [0.44, -0.62, -0.65], palm: [-0.036, -0.060, 0], curl: [40, 56, 50], thumb: WRAP_THUMB },
  // Closed round a small upright case, thumb on its wheel.
  lighter: { fingers: [-0.42, 0.14, 0.90], palmTo: [-0.90, 0.05, -0.42], forearm: [0.52, -0.42, -0.74], palm: [-0.030, -0.066, 0.004], curl: [50, 66, 56], thumb: [[-0.010, -0.014, 0.027], [-0.022, -0.032, 0.048], [-0.030, -0.054, 0.062], [-0.034, -0.074, 0.064]] },
  relaxed: { fingers: [-0.44, 0.20, 0.87], palmTo: [-0.45, -0.85, 0.15], forearm: [0.52, -0.42, -0.74], palm: [-0.020, -0.070, 0], curl: [30, 40, 30], thumb: [[-0.010, -0.013, 0.027], [-0.020, -0.034, 0.045], [-0.032, -0.056, 0.052], [-0.040, -0.077, 0.052]] },
};

export interface ViewmodelArmOptions {
  id: string;
  scene: Scene;
  getMat: (hex: string) => StandardMaterial;
  style: OperativeStyleProfile;
  side: 'r' | 'l';
  hold: ViewmodelHold;
  /** Where the hand closes, in the parent's frame. A hand on a pistol grip finds its own place from `handling`. */
  target: Vec;
  parent: TransformNode;
  /** The weapon in this hand: fits the fingers to its grip and the index to its trigger. */
  handling?: WeaponHandling;
  /** Overrides of the hold, for a right hand. */
  fingers?: Vec; palmTo?: Vec; forearm?: Vec;
  /** Outside radius of a round fore-end or canister, in metres. */
  radius?: number;
  /** Length of forearm to draw. */
  reach?: number;
}

const shadeTint = (v: number): Tint => [v, v, v];
/** Tint that turns one material colour into another, so differently coloured pieces can share a mesh. */
const relative = (hex: string, base: string, shade = 1): Tint => {
  const c = hexTint(hex, shade), b = hexTint(base);
  return [c[0] / Math.max(0.03, b[0]), c[1] / Math.max(0.03, b[1]), c[2] / Math.max(0.03, b[2])];
};

/** Knuckle of the trigger finger and the lengths of its first two bones, in the hand's frame. */
const INDEX_ROOT: Vec = [0.0010, -0.0743, 0.0301], INDEX_BONES = [0.041 * 0.97, 0.029 * 0.97] as const;

/** A hand's place and shape on its weapon, in the parent's frame. Exported so tests can measure it. */
export interface ViewmodelHandPose {
  /** Hand frame to parent frame, about the wrist. */
  turn: (p: Vec) => Vec;
  wrist: Vec;
  /** The hand's own line back from the wrist, the forearm's, and the angle between them. */
  heel: Vec; forearm: Vec; bend: number;
  palm: Vec;
  /** Bends of the trigger finger, and the point its pad rests on. */
  index?: Vec; pad?: Vec;
}
export function solveViewmodelHand(o: Pick<ViewmodelArmOptions, 'side' | 'hold' | 'target' | 'handling' | 'fingers' | 'palmTo' | 'forearm'>): ViewmodelHandPose {
  const hold = HOLDS[o.hold], mirror = o.side === 'r' ? 1 : -1;
  const flip = (v: Vec): Vec => [v[0] * mirror, v[1], v[2]];
  const gripping = o.hold === 'grip' ? o.handling : undefined;
  const lean = gripping ? gripping.grip.rake * 0.5 : 0;
  const f = vNorm(o.fingers ?? (gripping ? [0, -Math.sin(lean), Math.cos(lean)] : hold.fingers)), wants = o.palmTo ?? hold.palmTo;
  const pn = vNorm(vSub(wants, vScale(f, vDot(wants, f)))), t = vCross(pn, f);
  // Solved for a right hand, then mirrored for a left one.
  const right = (p: Vec): Vec => vAdd(vAdd(vScale(pn, -p[0]), vScale(f, -p[1])), vScale(t, p[2]));
  const turn = (p: Vec): Vec => flip(right(p));
  let palm = hold.palm, target = o.target, index: Vec | undefined, pad: Vec | undefined;
  if (gripping) {
    const { grip, trigger } = gripping;
    // Palm on the near side of the grip, web against its back; the hand slides along the grip until the index is level
    // with the trigger.
    palm = [-(0.0200 + grip.width / 2), -(0.038 + grip.depth / 2), 0];
    const level = vDot(t, trigger) - INDEX_ROOT[2], rake = Math.tan(grip.rake);
    const y = (level - t[2] * (grip.z - grip.y * rake)) / (t[1] + t[2] * rake);
    target = [0, y, grip.z + (y - grip.y) * rake];
  }
  let wristR = vSub(flip(target), right(palm));
  if (gripping) {
    // Two-bone reach: the end of the middle bone comes to the front of the blade, a finger's thickness ahead of it.
    const [l1, l2] = INDEX_BONES, easy = (l1 + l2) * 0.955;
    let d = vSub(gripping.trigger, wristR);
    const dx = INDEX_ROOT[0] - vDot(d, vScale(pn, -1)) - 0.0010;
    const reach = () => vDot(d, f) + 0.0088 + INDEX_ROOT[1];
    // A long reach takes the hand further round the grip rather than straightening the finger.
    const slide = Math.min(0.016, Math.max(0, reach() - Math.sqrt(Math.max(0, easy * easy - dx * dx))));
    palm = [palm[0], palm[1] + slide, palm[2]];
    wristR = vSub(flip(target), right(palm));
    d = vSub(gripping.trigger, wristR);
    const dy = reach(), r = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, Math.hypot(dx, dy)));
    const first = Math.atan2(dx, dy) - Math.acos((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r));
    const second = Math.PI - Math.acos((l1 * l1 + l2 * l2 - r * r) / (2 * l1 * l2));
    index = [first * 180 / Math.PI, second * 180 / Math.PI, 24];
    // Where the pad really ends up, less the finger's thickness.
    const end: Vec = [INDEX_ROOT[0] - Math.sin(first) * l1 - Math.sin(first + second) * l2, INDEX_ROOT[1] - Math.cos(first) * l1 - Math.cos(first + second) * l2, INDEX_ROOT[2]];
    pad = flip(vAdd(wristR, right([end[0], end[1] + 0.0088, end[2]])));
  }
  const wrist = flip(wristR);
  const heel = turn([0, 1, 0]), forearm = vNorm(flip(o.forearm ?? hold.forearm));
  return { turn, wrist, heel, forearm, bend: Math.acos(Math.max(-1, Math.min(1, vDot(heel, forearm)))), palm, index, pad };
}

interface TriggerFingerMetadata { triggerAxis: Vector3 }
/** How far the trigger finger curls at a full squeeze (radians): about 4 mm of travel at the pad. */
export const TRIGGER_SQUEEZE = .13;
/** Curls a trigger finger made by `buildViewmodelArm` by `amount` (0 resting on the trigger, 1 squeezed). */
export function squeezeTriggerFinger(finger: Mesh, amount: number): void {
  const meta = finger.metadata as TriggerFingerMetadata | undefined;
  if (!meta?.triggerAxis || !finger.rotationQuaternion) return;
  // The hand's bend grows by turning the finger clockwise about the knuckle's axis.
  Quaternion.RotationAxisToRef(meta.triggerAxis, -TRIGGER_SQUEEZE * Math.max(0, Math.min(1, amount)), finger.rotationQuaternion);
}

/** Makes one arm; meshes are parented to `parent` and share its frame. Where the hand goes does not change its shape. */
export function buildViewmodelArm(o: ViewmodelArmOptions): Mesh[] {
  const { id, scene, getMat, style, side, parent } = o;
  const pose = solveViewmodelHand(o), { wrist } = pose;
  const key = JSON.stringify([side, o.hold, o.hold === 'grip' && o.handling, o.fingers, o.palmTo, o.forearm, o.reach, o.radius, style.sleeveRolled, style.fingerless, style.glove, style.skin, style.fabric, style.trim, style.knuckle, style.secondaryAccent]);
  return sculptParts(`arm:${key}`, (put) => sculptViewmodelArm(o, pose, put)).map((part) => {
    const kind = part.hex === style.skin ? 'skin' : part.hex === style.fabric ? 'cloth'
      : part.name === 'knuckle' || part.name === 'strap' ? 'rubber' : 'leather';
    const mesh = buildBaked(part.baked, `${id}-${side}-${part.name}`, scene, equipmentFinish(getMat(part.hex), kind));
    mesh.parent = parent;
    // The wrist is the mesh's own origin, so a part reports where the hand is.
    mesh.position.set(wrist[0], wrist[1], wrist[2]);
    if (part.name === 'trigger-finger') {
      // The trigger finger turns about its own knuckle, across the hand, to squeeze the trigger.
      const knuckle = pose.turn(INDEX_ROOT), axis = pose.turn([0, 0, 1]);
      mesh.setPivotPoint(new Vector3(knuckle[0], knuckle[1], knuckle[2]));
      mesh.rotationQuaternion = Quaternion.Identity();
      mesh.metadata = { triggerAxis: new Vector3(axis[0], axis[1], axis[2]).normalize() } satisfies TriggerFingerMetadata;
    }
    return mesh;
  });
}
function sculptViewmodelArm(o: ViewmodelArmOptions, pose: ViewmodelHandPose, put: (name: string, sculpt: Sculpt, hex: string) => void): void {
  const { style, side } = o, hold = HOLDS[o.hold];
  const { turn } = pose, index = pose.index;
  // Boxes are turned by angles, read off the hand's axes. A left hand's are mirrored, which a box cannot tell apart.
  const ax: Vec = side === 'r' ? turn([1, 0, 0]) : vScale(turn([1, 0, 0]), -1), ay = turn([0, 1, 0]), az = turn([0, 0, 1]);
  const rot: Vec = [Math.asin(Math.max(-1, Math.min(1, -az[1]))), Math.atan2(az[0], az[2]), Math.atan2(ax[1], ay[1])];
  const add = (sculpt: Sculpt, part: string, hex: string) => put(part, sculpt, hex);
  const H = (x: number, y: number, z: number): Vec => turn([x, y, z]);

  // --- Palm and back of the hand: heel, metacarpal spread, thumb mound, tendons under the glove ---
  const rows: readonly (readonly [number, number, number, number, number])[] = [
    // y, half thickness, half width, inward, toward thumb
    [0.016, 0.0245, 0.0285, 0, -0.001],
    [-0.004, 0.0225, 0.0275, 0, 0],
    [-0.020, 0.0215, 0.0310, -0.001, 0.001],
    [-0.038, 0.0205, 0.0365, -0.002, 0.002],
    [-0.054, 0.0190, 0.0405, -0.003, 0.002],
    [-0.068, 0.0172, 0.0425, -0.003, 0.0015],
    [-0.080, 0.0150, 0.0425, -0.002, 0.001],
    [-0.088, 0.0105, 0.0405, -0.002, 0.001],
  ];
  const SEG = 32;
  const palm = new Sculpt().loft(rows.map(([y, hx, hz, ix, cz]) => Array.from({ length: SEG }, (_, k) => {
    const a = (k / SEG) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const px = Math.sign(c) * Math.abs(c) ** 0.72 * hx, pz = Math.sign(s) * Math.abs(s) ** 0.80 * hz;
    const thenar = c < 0 ? 0.0085 * bumpAt(y, -0.030, 0.036) * smooth01((pz + 0.004) / 0.03) : 0;
    const hypothenar = c < 0 ? 0.0050 * bumpAt(y, -0.036, 0.042) * smooth01((-pz - 0.004) / 0.026) : 0;
    const tendon = c > 0.2 ? 0.0016 * smooth01((-y - 0.02) / 0.04) * [0.031, 0.011, -0.010, -0.030].reduce((m, f) => Math.max(m, bumpAt(pz, f * 0.94, 0.0085)), 0) : 0;
    const arch = smooth01((-y - .035) / .045) * s * s;
    return H(px + ix - thenar - hypothenar + tendon - .004 * arch, y + .005 * arch, pz + cz + thenar * .4);
  })), (r, k) => {
    const s = Math.sin((k / SEG) * Math.PI * 2), c = Math.cos((k / SEG) * Math.PI * 2);
    return shadeTint(0.84 + 0.16 * clamp01(c + 0.4) - 0.12 * bumpAt(r, 1, 1.3) - 0.10 * Math.max(0, -c) * (1 - Math.abs(s)));
  }, 75, 0.002);


  // --- Fingers ---
  const digitZ = [0.0310, 0.0107, -0.0102, -0.0302], size = [0.97, 1.05, 1.0, 0.84];
  const fingerHex = style.fingerless ? style.skin : style.glove;
  const knuckles: Vec[] = [];
  const narrow = o.radius ? clamp01((.040 - o.radius) / .016) : 0;
  const plain = new Sculpt();
  digitZ.forEach((z, d) => {
    // Narrow objects close the middle and distal joints farther, while the knuckles stay seated.
    const bends = d === 0 && index ? index : hold.curl;
    const spread = d === 0 && index ? 0 : (d - 1.5) * (o.hold === 'relaxed' ? .074 : .028);
    const lengths = [0.041, 0.029, 0.0235].map((l) => l * size[d]);
    const joints: Vec[] = [[0.0010, -0.0765 + Math.abs(d - 1.2) * 0.0018, z * 0.97]];
    let bend = 0;
    lengths.forEach((l, i) => {
      const wrap = o.hold === 'support' ? [-4, 17, 12] : [9, 14, 12];
      bend += (bends[i] + narrow * wrap[i] + (i === 0 ? d * 2.2 : 0)) * (Math.PI / 180);
      const p = joints[i];
      joints.push([p[0] - Math.sin(bend) * l, p[1] - Math.cos(bend) * l, p[2] - spread * l]);
    });
    knuckles.push(joints[0]);
    // Two samples a bone, rounded through the joints, fuller at each joint and tapering to the tip.
    const pts: Vec[] = [], radii: number[] = [], place: number[] = [];
    const base = 0.0102 * size[d];
    const root: Vec = [joints[0][0] - 0.001, joints[0][1] + 0.016, joints[0][2]];
    const chain = [root, ...joints];
    for (let i = 0; i < chain.length - 1; i++) {
      for (const t of [0, .25, .5, .75]) {
        const before = chain[Math.max(0, i - 1)], from = chain[i], to = chain[i + 1], after = chain[Math.min(chain.length - 1, i + 2)];
        // Catmull-Rom keeps the bend soft without losing the joint.
        const q = (k: number) => from[k] + t * (to[k] - from[k])
          + .5 * t * (1 - t) * ((1 - t) * (2 * from[k] - before[k] - to[k]) + t * (2 * to[k] - from[k] - after[k]));
        const soft: Vec = [q(0), q(1), q(2)], straight = vMix(from, to, t);
        pts.push(vMix(straight, soft, 0.45));
        const along = i + t;
        place.push(along);
        radii.push(base * (1.06 - along * 0.085 + 0.10 * bumpAt(along, 1, 0.42) + 0.11 * bumpAt(along, 2, 0.34) + 0.08 * bumpAt(along, 3, 0.30)));
      }
    }
    pts.push(vMix(joints[2], joints[3], .91), joints[3]);
    radii.push(base * .62, base * .38);
    place.push(3.91, 4);
    const bare = style.fingerless;
    const trigger = d === 0 && index !== undefined;
    const digit = (d === 0 ? new Sculpt() : plain).tube(pts.map((p) => H(p[0], p[1], p[2])), radii.map((r, i) => [r, r * (.92 + .08 * bumpAt(place[i], 2, .42))] as const), {
      segs: 12, up: H(1, 0, 0), crease: 80, round: .58,
      tint: (t) => {
        const along = place[Math.round(t * (place.length - 1))];
        const crease = 0.20 * bumpAt(along, 2, 0.14) + 0.18 * bumpAt(along, 3, 0.14) + 0.30 * smooth01((1.0 - along) / 0.8);
        const tip = bare && along > 3.5 ? 1.07 : 1;
        return shadeTint((1 - crease) * tip);
      },
    });
    // Glove fingertip seam, or a nail on bare fingers.
    const tip = joints[3], dir = vNorm(vSub(tip, joints[2]));
    const outward = vNorm(vCross([0, 0, 1], dir));
    if (bare) {
      const nail = [.45, .54, .76, .88, .93].map(t =>
        turn(vAdd(vMix(joints[2], tip, t), vScale(outward, base * (.73 - .38 * smooth01((t - .55) / .55))))));
      digit.tube(nail, [[.002, .0007], [.0041, .001], [.0042, .0011], [.0036, .001], [.002, .0008]],
        { up: turn(outward), segs: 10, tint: t => t > .8 ? [1.24, 1.17, 1.1] : [1.08, .93, .92] });
    } else {
      for (const sign of [-1, 1]) {
        const piping = pts.slice(5, -1).map((p, j) => turn(vAdd(p, [0, 0, sign * radii[j + 5] * .96])));
        digit.tube(piping, .00064, { segs: 5, tint: shadeTint(1.32) });
      }
    }
    if (d === 0) add(digit, trigger ? 'trigger-finger' : 'digit-0', fingerHex);
    if (d === 0 && index) add(new Sculpt().tube([H(joints[0][0] + 0.002, joints[0][1] + 0.010, joints[0][2]), H(joints[0][0] + 0.001, joints[0][1] - 0.004, joints[0][2])], 0.0108, { segs: 10, tint: shadeTint(0.82) }), 'digit-0', style.glove);
  });
  add(plain, 'digit-1', fingerHex);
  // The row of finger roots: glove hems where bare fingers emerge, webbing between them.
  const row = new Sculpt();
  knuckles.forEach((k, d) => {
    const hem = style.fingerless ? 1.16 : 1.08, r = 0.0106 * size[d] * hem;
    row.tube([H(k[0] - 0.001, k[1] + 0.014, k[2]), H(k[0], k[1] + 0.002, k[2]), H(k[0] - 0.0012, k[1] - (style.fingerless ? 0.013 : 0.004), k[2])], [r, r * 1.05, r * 0.98], { segs: 12, up: H(1, 0, 0), tint: (t) => shadeTint(0.80 + 0.16 * t) });
    if (d) row.box(H((k[0] + knuckles[d - 1][0]) / 2 - 0.003, k[1] + 0.008, (k[2] + knuckles[d - 1][2]) / 2), [0.012, 0.012, 0.012], { bevel: 0.004, tint: shadeTint(0.66), rot });
  });
  add(row, 'fingers', style.glove);

  // --- Thumb, with its pad and, on gloves, a stitched outer seam ---
  const thumbPts = hold.thumb.map(([x, y, z], i): Vec =>
    [x + (o.hold === 'support' ? .005 : .021) * narrow * (i / 3) ** 2, y, z - .009 * narrow * (i / 3) ** 2]);
  const thumbRings: Vec[] = [], thumbR: number[] = [];
  // Span the web from the heel to the base of the thumb, especially visible under a long gun.
  const web = new Sculpt();
  web.tube([H(-.005, -.005, .012), H(-.009, -.019, .021), H(-.013, -.033, .026), H(-.012, -.051, .026)],
    [[.012, .010], [.019, .015], [.017, .013], [.010, .008]],
    { segs: 16, up: H(1, 0, 0), tint: (t, a) => shadeTint(.86 + .12 * Math.cos(a) + .08 * t) });
  add(palm.place(web, [0, 0, 0]), 'palm', style.glove);
  for (let i = 0; i < thumbPts.length - 1; i++) for (const t of [0, 0.5]) {
    thumbRings.push(vMix(thumbPts[i], thumbPts[i + 1], t));
    const k = i + t;
    thumbR.push(0.0156 - k * 0.0023 + 0.0012 * bumpAt(k, 1, 0.5) + 0.0012 * bumpAt(k, 2, 0.5));
  }
  thumbRings.push(vMix(thumbPts[2], thumbPts[3], .83), thumbPts[3]);
  thumbR.push(.0091, .0054);
  add(new Sculpt().tube(thumbRings.map((p) => H(p[0], p[1], p[2])), thumbR, {
    segs: 11, up: H(1, 0, 0), crease: 80, round: 0.6,
    tint: (t) => shadeTint(0.86 + 0.14 * smooth01(t * 2.5) - 0.14 * bumpAt(t, 0.36, 0.07) - 0.14 * bumpAt(t, 0.70, 0.06)),
  }), 'thumb', style.fingerless ? style.skin : style.glove);
  const cuffs = new Sculpt().tube([thumbPts[0], vMix(thumbPts[0], thumbPts[1], 0.74)].map((p) => H(p[0], p[1], p[2])), [0.0172, 0.0168], { segs: 12, up: H(1, 0, 0), tint: shadeTint(0.9) });

  // Side gusset wraps the thumb base. A bound seam follows the edge that faces the camera.
  const welt = thumbRings.map((p, i) => H(p[0], p[1] + thumbR[i] * .95, p[2]));
  cuffs.tube(welt.slice(0, style.fingerless ? 3 : 8), .00095, { segs: 6, tint: shadeTint(1.55) });
  cuffs.tube([H(.008, -.012, .016), H(.005, -.021, .026), H(-.010, -.026, .037), H(-.021, -.028, .039)],
    [[.006, .003], [.009, .005], [.009, .004], [.004, .002]], { segs: 10, up: H(0, 0, 1), tint: shadeTint(.72) });

  // --- Knuckle armour: a moulded guard over each knuckle on a shared plate ---
  const guard = new Sculpt();
  const dorsal = (y: number) => { const i = rows.findIndex((r) => r[0] <= y); const r = rows[Math.max(0, i)]; return r[1] + r[3]; };
  knuckles.forEach((k, d) => {
    const z = k[2], edge = (z / .031) ** 2;
    const ridge = (dy: number, lift: number) => H(.0118 + lift - .006 * edge, k[1] + dy, z * (1 - 4 * dy));
    guard.tube([ridge(.027, 0), ridge(.018, .002), ridge(.009, .003), ridge(.001, .002), ridge(-.005, -.002)],
      [[.004, .002], [.0084, .004], [.0094, .0058], [.0086, .005], [.005, .003]],
      { up: H(1, 0, 0), segs: 12, tint: (t, a) => shadeTint(.72 + .24 * Math.sin(a) + .19 * bumpAt(t, .5, .4)) });
    guard.tube([H(.019, -.019, z * .47), H(.018 - .003 * edge, -.034, z * .63), ridge(.022, .003)],
      [[.002, .001], [.0048, .0017], [.003, .0013]], { up: H(1, 0, 0), segs: 8, tint: shadeTint(.74) });
  });
  add(guard, 'knuckle', style.knuckle);
  // Stitched seams along the back of the hand, the pull tab and the maker's bar
  const seams = new Sculpt();
  for (const z of [0.021, 0.0005, -0.0205]) seams.tube([-0.026, -0.038, -0.050].map((y) => H(dorsal(y) + 0.0012, y, z * (0.80 - y * 2))), 0.0009, { segs: 5 });
  for (const z of [0.0245, -0.0235]) seams.tube([0.010, -0.006, -0.022].map((y) => H(dorsal(y) * 0.80, y, z)), 0.0009, { segs: 5 });
  seams.box(H(dorsal(0.004) + 0.0022, 0.003, 0.002), [0.0034, 0.0150, 0.0330], { bevel: 0.0015, rot, tint: shadeTint(0.95) });
  seams.box(H(dorsal(-0.024) + 0.0016, -0.0245, 0.0020), [0.0024, 0.0100, 0.0240], { bevel: 0.0010, rot, tint: relative(style.secondaryAccent, style.trim) });

  // --- Forearm: a straight line from the wrist ---
  const axis = pose.forearm, length = o.reach ?? 0.44;
  const thumbDir = H(0, 0, 1);
  const across = vNorm(vSub(thumbDir, vScale(axis, vDot(thumbDir, axis)))), over = vNorm(vCross(axis, across));
  // The wrist takes the whole turn within its own length; from there the arm is straight.
  const turnOver = 0.040;
  const spine = (d: number): Vec => {
    const k = d <= 0 ? d : d >= turnOver ? turnOver / 2 : d - d * d / (2 * turnOver);
    return vAdd(vScale(axis, d), vScale(vSub(pose.heel, axis), k));
  };
  const ringAt = (d: number, rx: number, rz: number, wobble: (a: number) => number = () => 0, SEGS = 20): Vec[] => {
    const c = spine(d);
    return Array.from({ length: SEGS }, (_, k) => {
      const a = (k / SEGS) * Math.PI * 2, w = 1 + wobble(a);
      return vAdd(c, vAdd(vScale(over, Math.cos(a) * rx * w), vScale(across, Math.sin(a) * rz * w)));
    });
  };
  const rx = (t: number) => 0.0225 + 0.0105 * smooth01(t / 0.60) + 0.0050 * bumpAt(t, 0.46, 0.34);
  const rz = (t: number) => 0.0275 + 0.0095 * smooth01(t / 0.60) + 0.0050 * bumpAt(t, 0.50, 0.34);
  if (style.sleeveRolled) {
    const steps = 26;
    add(new Sculpt().loft(Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps; return ringAt(t * length * 0.86 - 0.006, rx(t * 0.86), rz(t * 0.86), (a) => 0.05 * bumpAt(t, 0.50, 0.30) * Math.max(0, Math.sin(a + 0.6))); }),
      (r, k) => shadeTint(0.86 + 0.10 * Math.cos((k / 20) * Math.PI * 2) + 0.04 * Math.sin(r * 1.7 + k) - 0.16 * smooth01((r / steps - .53) / .47)), 85), 'forearm', style.skin);
    // Two turns of rolled sleeve, then the loose cloth above them.
    const sleeve = new Sculpt();
    for (const [from, to, lift] of [[0.60, 0.705, 0.0100], [0.675, 0.80, 0.0135], [0.765, 1.0, 0.0115]] as const) {
      const n = 6;
      sleeve.loft(Array.from({ length: n + 1 }, (_, i) => {
        const t = from + (to - from) * (i / n), edge = Math.min(1, Math.min(i, n - i) / 1.2), l = 0.002 + lift * (0.45 + 0.55 * edge);
        return ringAt(t * length, rx(t) + l, rz(t) + l, (a) => 0.028 * Math.sin(a * 3 + t * 40) + 0.018 * Math.sin(a * 7 + t * 22), 24);
      }), (r, k) => shadeTint(0.80 + 0.20 * Math.min(1, Math.min(r, n - r) / 2) + 0.05 * Math.sin(k * 0.9 + r)), 70);
    }
    add(sleeve, 'sleeve', style.fabric);
    seams.loft([0.020, 0.024, 0.044, 0.048].map((d, i) => ringAt(d, rx(d / length) + (i % 3 ? 0.0036 : 0.0010), rz(d / length) + (i % 3 ? 0.0036 : 0.0010))), shadeTint(0.95), 60);
  } else {
    const steps = 32;
    add(new Sculpt().loft(Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps, d = 0.014 + t * (length - 0.014), ease = smooth01(t / 0.08);
      // Sleeve folds: rings of slack that twist around the arm, tightest at the cuff.
      return ringAt(d, rx(t) + 0.0020 + 0.0035 * ease, rz(t) + 0.0020 + 0.0035 * ease, (a) => ease * (0.068 * Math.sin(t * 34 + 1.7 * Math.sin(a + 0.7)) + 0.038 * Math.sin(t * 21 - 2.2 * Math.sin(a * 2))), 24);
    }), (r, k) => shadeTint(0.84 + 0.10 * Math.cos((k / 24) * Math.PI * 2) + 0.15 * Math.sin((r / steps) * 34 + 1.7 * Math.sin((k / 24) * Math.PI * 2 + 0.7))), 75), 'forearm', style.fabric);
    add(new Sculpt()
      .loft([0.012, 0.015, 0.032, 0.035].map((d, i) => ringAt(d, rx(0.04) + (i % 3 ? 0.0078 : 0.0050), rz(0.04) + (i % 3 ? 0.0078 : 0.0050), undefined, 24)), shadeTint(0.95), 55), 'strap', style.trim);
    cuffs.loft([0.036, 0.039, 0.060, 0.063].map((d, i) => ringAt(d, rx(0.10) + (i % 3 ? 0.0076 : 0.0050), rz(0.10) + (i % 3 ? 0.0076 : 0.0050), undefined, 24)), (r) => relative(style.fabric, style.glove, r % 3 ? 0.92 : 0.72), 55);
  }
  // Raised binding and contrasting bar tacks follow the cuff around the wrist.
  for (const d of style.sleeveRolled ? [.025, .043] : [.016, .031]) {
    const h = style.sleeveRolled ? .0038 : .008;
    const path = ringAt(d, rx(.04) + h, rz(.04) + h, undefined, 36);
    seams.tube([...path, path[0]], .00085, { segs: 5, tint: t => shadeTint(Math.round(t * 36) % 2 ? .72 : 1.4) });
  }
  if (style.sleeveRolled) {
    // A pair of raised edges frames the wrist strap, with a recessed centre.
    for (const d of [.065, .074]) {
      const band = ringAt(d, rx(d / length) + .0012, rz(d / length) + .0012, undefined, 32);
      seams.tube([...band, band[0]], .00175, { segs: 7, tint: relative('#bd8a48', style.trim) });
    }
  }
  // Reinforce the thumb saddle with a curved leather overlay, stitched into the cuff.
  const panel = [H(-.013, -.020, .032), H(-.003, -.013, .030), H(.011, -.007, .025), H(.017, .003, .022)];
  cuffs.tube(panel, [[.005, .002], [.009, .0025], [.011, .003], [.008, .002]],
    { segs: 10, up: H(.45, 0, .89), tint: (t, a) => shadeTint(.7 + .19 * Math.sin(a) + .14 * t) });
  // Glove gauntlet over the wrist joint
  cuffs.loft([-0.016, -0.004, 0.010, 0.019].map((d, i) => ringAt(d, 0.0276 + (i === 0 ? -0.0030 : 0.0006), 0.0326 + (i === 0 ? -0.0030 : 0.0006))), (r) => shadeTint(r === 3 ? 0.78 : 0.92), 60);

  add(cuffs, 'gauntlet', style.glove);
  add(seams, 'seams', style.trim);
}
