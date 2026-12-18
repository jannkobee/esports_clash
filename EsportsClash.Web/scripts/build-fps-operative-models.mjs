#!/usr/bin/env node
/**
 * Deterministic glTF 2.0 (.glb) Generator for 3D Bone-Rigged CT & T FPS Operatives.
 *
 * Pure Node.js/ESM — no Blender or external dependencies required.
 * Outputs:
 *   - public/models/fps-operatives/ct-operative.glb
 *   - public/models/fps-operatives/t-operative.glb
 *   - public/models/fps-operatives/manifest.json
 *   - public/models/fps-operatives/README.md
 *
 * Coordinate convention: glTF 2.0 standard right-handed (+Y up, +Z front, +X character left, -X character right).
 * Babylon.js's glTF loader imports this under its __root__ (rotY=180°, scale=(1,1,-1)), mapping directly to
 * FpsLiveViewer's left-handed frame (+Y up, +Z front, +X character right, -X character left) with exact hitbox scale.
 *
 * Proportions match LIVE_HITBOX (`src/fps/fpsLiveBallistics.ts`):
 *   - Standing height: 1.72 m (boot sole y = 0.00 m, helmet/hood crown y = 1.72 m)
 *   - Head center: y = 1.54 m
 *   - Pelvis (Hips): y = 0.88 m
 *   - Shoulders (LeftUpperArm / RightUpperArm): x = ±0.205 m, y = 1.33 m
 *   - Legs (LeftUpLeg / RightUpLeg): x = ±0.105 m, y = 0.84 m
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gaitAnkleOffset, gaitFootAlong, gaitFootPitch, gaitPelvis, GAIT_FOOT, operativeGaitParams } from '../src/fps/fpsOperativeGait.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.argv[2] ? resolve(process.argv[2]) : resolve(__dirname, '../public/models/fps-operatives');

// ---------------------------------------------------------------------------
// 22-Bone Humanoid Skeleton (exact hierarchy & proportions)
// ---------------------------------------------------------------------------
export const BONES = [
  { name: 'Root',              parent: -1, pos: [ 0.000, 0.000,  0.000] },
  { name: 'Hips',              parent:  0, pos: [ 0.000, 0.880,  0.000] },
  { name: 'Spine',             parent:  1, pos: [ 0.000, 1.000,  0.000] },
  { name: 'Spine1',            parent:  2, pos: [ 0.000, 1.150,  0.000] },
  { name: 'Chest',             parent:  3, pos: [ 0.000, 1.300,  0.000] },
  { name: 'Neck',              parent:  4, pos: [ 0.000, 1.410,  0.000] },
  { name: 'Head',              parent:  5, pos: [ 0.000, 1.540,  0.000] },
  { name: 'LeftShoulder',      parent:  4, pos: [ 0.075, 1.335,  0.000] },
  { name: 'LeftUpperArm',      parent:  7, pos: [ 0.205, 1.330,  0.000] },
  { name: 'LeftForearm',       parent:  8, pos: [ 0.228, 1.070, -0.010] },
  { name: 'LeftHand',          parent:  9, pos: [ 0.238, 0.820,  0.015] },
  { name: 'RightShoulder',     parent:  4, pos: [-0.075, 1.335,  0.000] },
  { name: 'RightUpperArm',     parent: 11, pos: [-0.205, 1.330,  0.000] },
  { name: 'RightForearm',      parent: 12, pos: [-0.228, 1.070, -0.010] },
  { name: 'RightHand',         parent: 13, pos: [-0.238, 0.820,  0.015] },
  { name: 'RightWeaponSocket', parent: 14, pos: [-0.238, 0.770,  0.045] },
  { name: 'LeftUpLeg',         parent:  1, pos: [ 0.105, 0.840,  0.000] },
  { name: 'LeftLeg',           parent: 16, pos: [ 0.105, 0.450,  0.000] },
  { name: 'LeftFoot',          parent: 17, pos: [ 0.105, 0.090,  0.000] },
  { name: 'RightUpLeg',        parent:  1, pos: [-0.105, 0.840,  0.000] },
  { name: 'RightLeg',          parent: 19, pos: [-0.105, 0.450,  0.000] },
  { name: 'RightFoot',         parent: 20, pos: [-0.105, 0.090,  0.000] },
];

const BONE_INDEX = Object.fromEntries(BONES.map((b, i) => [b.name, i]));
const BONE_LOCAL_POS = BONES.map((b) => {
  if (b.parent < 0) return [...b.pos];
  const p = BONES[b.parent].pos;
  return [b.pos[0] - p[0], b.pos[1] - p[1], b.pos[2] - p[2]];
});

// ---------------------------------------------------------------------------
// Math Helpers
// ---------------------------------------------------------------------------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
/** Smooth 0..1 ramp from e0 to e1. The edges may run downward (e0 > e1) for a falling ramp. */
const smoothstep = (e0, e1, x) => {
  const span = e1 - e0;
  const t = Math.abs(span) < 1e-9 ? (x < e0 ? 0 : 1) : clamp01((x - e0) / span);
  return t * t * (3 - 2 * t);
};
const bump = (t, c, w) => {
  const u = (t - c) / Math.max(1e-4, w);
  return Math.abs(u) >= 1 ? 0 : (1 - u * u) * (1 - u * u);
};

function srgbChannelToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToLinear(hex, shade = 1) {
  const h = hex.startsWith('#') ? hex.slice(1) : hex;
  const r = srgbChannelToLinear(parseInt(h.slice(0, 2), 16) / 255) * shade;
  const g = srgbChannelToLinear(parseInt(h.slice(2, 4), 16) / 255) * shade;
  const b = srgbChannelToLinear(parseInt(h.slice(4, 6), 16) / 255) * shade;
  return [clamp01(r), clamp01(g), clamp01(b)];
}

function mixRgb(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function scaleRgb(c, s) {
  return [clamp01(c[0] * s), clamp01(c[1] * s), clamp01(c[2] * s)];
}

// Quaternion helpers: [x, y, z, w]
function quatIdentity() {
  return [0, 0, 0, 1];
}

function quatNormalize(q) {
  const len = Math.hypot(q[0], q[1], q[2], q[3]);
  if (len < 1e-10) return [0, 0, 0, 1];
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

function quatMul(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

function quatFromEulerXYZ(rx, ry, rz) {
  // Intrinsic Y * X * Z (matches intuitive yaw -> pitch -> roll)
  const cx = Math.cos(rx * 0.5), sx = Math.sin(rx * 0.5);
  const cy = Math.cos(ry * 0.5), sy = Math.sin(ry * 0.5);
  const cz = Math.cos(rz * 0.5), sz = Math.sin(rz * 0.5);
  // q = qY * qX * qZ
  const qy = [0, sy, 0, cy];
  const qx = [sx, 0, 0, cx];
  const qz = [0, 0, sz, cz];
  return quatNormalize(quatMul(quatMul(qy, qx), qz));
}

function quatRotateVec(q, v) {
  const [qx, qy, qz, qw] = q;
  const [vx, vy, vz] = v;
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  return [
    vx + qw * tx + (qy * tz - qz * ty),
    vy + qw * ty + (qz * tx - qx * tz),
    vz + qw * tz + (qx * ty - qy * tx),
  ];
}

function quatDot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
}

function vec3Add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function vec3Sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function vec3Cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function vec3Dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function vec3Norm(a) {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-10 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
}

function rotatePointEuler(p, rx, ry, rz) {
  if (!rx && !ry && !rz) return p;
  return quatRotateVec(quatFromEulerXYZ(rx, ry, rz), p);
}

// Normalize up to 4 [jointIdx, weight] pairs to exact sum 1.0
function packSkinWeights(pairs) {
  const accum = new Map();
  for (const [j, w] of pairs) {
    if (w > 1e-6 && j >= 0 && j < BONES.length) {
      accum.set(j, (accum.get(j) ?? 0) + w);
    }
  }
  const sorted = [...accum.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (sorted.length === 0) return { joints: [0, 0, 0, 0], weights: [1, 0, 0, 0] };
  let sum = 0;
  for (const [, w] of sorted) sum += w;
  const joints = [0, 0, 0, 0];
  const weights = [0, 0, 0, 0];
  let running = 0;
  for (let i = 0; i < sorted.length; i++) {
    joints[i] = sorted[i][0];
    const w = i === sorted.length - 1 ? Math.max(0, 1 - running) : sorted[i][1] / sum;
    weights[i] = w;
    running += w;
  }
  return { joints, weights };
}

// ---------------------------------------------------------------------------
// Skinning Weights (bind pose)
// ---------------------------------------------------------------------------
const SPINE_CHAIN = [
  { idx: BONE_INDEX.Hips,   y: 0.86, sigma: 0.105 },
  { idx: BONE_INDEX.Spine,  y: 1.00, sigma: 0.095 },
  { idx: BONE_INDEX.Spine1, y: 1.15, sigma: 0.095 },
  { idx: BONE_INDEX.Chest,  y: 1.30, sigma: 0.090 },
  { idx: BONE_INDEX.Neck,   y: 1.41, sigma: 0.050 },
  { idx: BONE_INDEX.Head,   y: 1.54, sigma: 0.075 },
];

function skinTorso(x, y, _z) {
  if (y >= 1.425) return skinHead(x, y);
  const pairs = [];
  for (const b of SPINE_CHAIN) {
    const d = (y - b.y) / b.sigma;
    const w = Math.exp(-0.5 * d * d);
    if (w > 0.01) pairs.push([b.idx, w]);
  }
  const absX = Math.abs(x);
  if (y > 1.17 && absX > 0.085) {
    // The deltoid edge follows the shoulder and upper arm so a raised arm does not tear away from the chest.
    const left = x >= 0;
    const band = smoothstep(1.17, 1.27, y) * smoothstep(1.395, 1.345, y);
    pairs.push([left ? BONE_INDEX.LeftShoulder : BONE_INDEX.RightShoulder, band * smoothstep(0.085, 0.165, absX) * 0.95]);
    pairs.push([left ? BONE_INDEX.LeftUpperArm : BONE_INDEX.RightUpperArm, band * smoothstep(0.14, 0.20, absX) * 0.60]);
  }
  if (y < 0.90 && absX > 0.02) {
    const hip = smoothstep(0.90, 0.76, y) * smoothstep(0.02, 0.10, absX);
    pairs.push([x >= 0 ? BONE_INDEX.LeftUpLeg : BONE_INDEX.RightUpLeg, hip * 1.1]);
  }
  return packSkinWeights(pairs);
}

function skinHead(_x, y) {
  const w = smoothstep(1.385, 1.445, y);
  const chest = smoothstep(1.395, 1.345, y) * 0.7;
  return packSkinWeights([[BONE_INDEX.Head, w], [BONE_INDEX.Neck, (1 - w) * (1 - chest)], [BONE_INDEX.Chest, (1 - w) * chest]]);
}

/** Arm weights by bind height: shoulder cap, upper arm, a four-ring elbow, forearm, wrist, hand. */
function skinArm(side, x, y) {
  const sh = side > 0 ? BONE_INDEX.LeftShoulder : BONE_INDEX.RightShoulder;
  const ua = side > 0 ? BONE_INDEX.LeftUpperArm : BONE_INDEX.RightUpperArm;
  const fa = side > 0 ? BONE_INDEX.LeftForearm : BONE_INDEX.RightForearm;
  const ha = side > 0 ? BONE_INDEX.LeftHand : BONE_INDEX.RightHand;
  if (y > 1.13) {
    const cap = smoothstep(1.27, 1.375, y) * 0.42 + smoothstep(0.185, 0.135, Math.abs(x)) * smoothstep(1.20, 1.30, y) * 0.40;
    const c = Math.min(0.62, cap);
    return packSkinWeights([[ua, 1 - c], [sh, c]]);
  }
  if (y > 0.90) {
    const t = smoothstep(1.125, 1.018, y);
    return packSkinWeights([[ua, 1 - t], [fa, t]]);
  }
  const t = smoothstep(0.862, 0.806, y);
  return packSkinWeights([[fa, 1 - t], [ha, t]]);
}

function skinLeg(side, y) {
  const hips = BONE_INDEX.Hips;
  const up = side > 0 ? BONE_INDEX.LeftUpLeg : BONE_INDEX.RightUpLeg;
  const lo = side > 0 ? BONE_INDEX.LeftLeg : BONE_INDEX.RightLeg;
  const ft = side > 0 ? BONE_INDEX.LeftFoot : BONE_INDEX.RightFoot;
  if (y > 0.70) {
    const h = smoothstep(0.72, 0.89, y) * 0.60;
    return packSkinWeights([[hips, h], [up, 1 - h]]);
  }
  if (y > 0.36) {
    const t = smoothstep(0.525, 0.385, y);
    return packSkinWeights([[up, 1 - t], [lo, t]]);
  }
  const t = smoothstep(0.170, 0.098, y);
  return packSkinWeights([[lo, 1 - t], [ft, t]]);
}

const rigidTo = (name) => { const s = packSkinWeights([[BONE_INDEX[name], 1]]); return () => s; };
const skinArmOf = (side) => (x, y) => skinArm(side, x, y);
const skinLegOf = (side) => (_x, y) => skinLeg(side, y);
/** One weight set for a whole rigid part, sampled at its anchor, so a hard pouch never bends. */
const rigidAt = (skin, p) => { const s = skin(p[0], p[1], p[2]); return () => s; };

// ---------------------------------------------------------------------------
// Parts, Crease-Aware Normals and the Skinned Geometry Accumulator
// ---------------------------------------------------------------------------
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  let out = 0;
  for (let i = 0; i < 8; i++) {
    const a = i & 1, b = (i >> 1) & 1, c = (i >> 2) & 1;
    out += hash3(xi + a, yi + b, zi + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }
  return out;
}

class Part {
  constructor() { this.p = []; this.c = []; this.tris = []; }
  v(p, c) { this.p.push(p); this.c.push(c); return this.p.length - 1; }
  tri(a, b, c) { this.tris.push([a, b, c]); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  /** Rows of vertices joined into quads; `closed` wraps each row. */
  grid(rows, closed) {
    for (let r = 0; r < rows.length - 1; r++) {
      const n = rows[r].length;
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const j = (i + 1) % n;
        this.quad(rows[r][i], rows[r + 1][i], rows[r + 1][j], rows[r][j]);
      }
    }
  }
  fan(center, ring, reverse) {
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      if (reverse) this.tri(center, ring[i], ring[j]);
      else this.tri(center, ring[j], ring[i]);
    }
  }
}

class SkinnedMeshBuilder {
  constructor(name, materialIndex) {
    this.name = name;
    this.materialIndex = materialIndex;
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = [];
    this.joints = [];
    this.weights = [];
    this.indices = [];
    /** Body region of each vertex and triangle: occlusion is baked only between regions that move together. */
    this.vertexGroup = [];
    this.triGroup = [];
  }

  vertexCount() {
    return this.positions.length / 3;
  }

  /** Welds by position, splits normals at creases sharper than `crease` degrees, and faces the part outward. */
  addPart(part, { skin, group = 'torso', crease = 52, orient = true }) {
    const P = part.p;
    let tris = part.tris.filter(([a, b, c]) => {
      const n = vec3Cross(vec3Sub(P[b], P[a]), vec3Sub(P[c], P[a]));
      return Math.hypot(n[0], n[1], n[2]) > 1e-10;
    });
    if (tris.length === 0) return;
    if (orient) {
      const o = [0, 0, 0];
      for (const p of P) { o[0] += p[0] / P.length; o[1] += p[1] / P.length; o[2] += p[2] / P.length; }
      let volume = 0;
      for (const [a, b, c] of tris) volume += vec3Dot(vec3Sub(P[a], o), vec3Cross(vec3Sub(P[b], o), vec3Sub(P[c], o)));
      if (volume < 0) tris = tris.map(([a, b, c]) => [a, c, b]);
    }
    const weld = new Map();
    const weldOf = P.map((p) => {
      const key = `${Math.round(p[0] * 2e4)},${Math.round(p[1] * 2e4)},${Math.round(p[2] * 2e4)}`;
      if (!weld.has(key)) weld.set(key, weld.size);
      return weld.get(key);
    });
    const faceN = tris.map(([a, b, c]) => vec3Cross(vec3Sub(P[b], P[a]), vec3Sub(P[c], P[a])));
    const faceU = faceN.map((n) => vec3Norm(n));
    const facesAt = Array.from({ length: weld.size }, () => []);
    tris.forEach((t, fi) => { for (const vi of t) facesAt[weldOf[vi]].push(fi); });
    const limit = Math.cos((crease * Math.PI) / 180);
    const out = new Map();
    const emit = (vi, fi) => {
      let nx = 0, ny = 0, nz = 0;
      for (const fj of facesAt[weldOf[vi]]) {
        if (vec3Dot(faceU[fi], faceU[fj]) < limit) continue;
        nx += faceN[fj][0]; ny += faceN[fj][1]; nz += faceN[fj][2];
      }
      const n = vec3Norm([nx, ny, nz]);
      const c = part.c[vi];
      const key = `${weldOf[vi]}|${Math.round(n[0] * 40)},${Math.round(n[1] * 40)},${Math.round(n[2] * 40)}|${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)}`;
      let idx = out.get(key);
      if (idx === undefined) {
        idx = this.vertexCount();
        out.set(key, idx);
        const p = P[vi];
        this.positions.push(p[0], p[1], p[2]);
        this.normals.push(n[0], n[1], n[2]);
        this.uvs.push((p[0] + .62 * p[2]) * 3 + .5, (p[1] + .28 * p[2]) * 3);
        this.colors.push(c[0], c[1], c[2]);
        const s = skin(p[0], p[1], p[2]);
        this.joints.push(...s.joints);
        this.weights.push(...s.weights);
        this.vertexGroup.push(group);
      }
      return idx;
    };
    tris.forEach((t, fi) => {
      this.indices.push(emit(t[0], fi), emit(t[1], fi), emit(t[2], fi));
      this.triGroup.push(group);
    });
  }
}

// ---------------------------------------------------------------------------
// Parametric Surfaces (a = angle: 0 left, 90 degrees front, 180 right, 270 back; y = height)
// ---------------------------------------------------------------------------
const DEG = Math.PI / 180;
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

/** Smooth interpolation through rows sorted by their first column. */
function rowCurve(rows) {
  const n = rows.length, cols = rows[0].length;
  const slope = rows.map((_, i) => {
    const a = rows[Math.max(0, i - 1)], b = rows[Math.min(n - 1, i + 1)];
    return Array.from({ length: cols }, (_x, c) => (b[c] - a[c]) / Math.max(1e-9, b[0] - a[0]));
  });
  return (y) => {
    if (y <= rows[0][0]) return rows[0];
    if (y >= rows[n - 1][0]) return rows[n - 1];
    let i = 0;
    while (rows[i + 1][0] < y) i++;
    const h = rows[i + 1][0] - rows[i][0], t = (y - rows[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return rows[i].map((v, c) =>
      (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * slope[i][c]
      + (-2 * t3 + 3 * t2) * rows[i + 1][c] + (t3 - t2) * h * slope[i + 1][c]);
  };
}

const surfaceNormal = (surf, a, v, ev = 0.004) => {
  const du = vec3Sub(surf(a + 0.02, v), surf(a - 0.02, v));
  const dv = vec3Sub(surf(a, v + ev), surf(a, v - ev));
  return vec3Norm(vec3Cross(dv, du));
};
const offsetSurface = (surf, d, ev) => (a, v) => {
  const n = surfaceNormal(surf, a, v, ev), p = surf(a, v);
  return [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d];
};
/** Angle reached by walking `s` metres around a surface from angle `a` (squared sections crowd their angles). */
function arcWalker(surf, a, v) {
  const STEP = 1.5 * DEG, sides = { 1: [[0, a]], [-1]: [[0, a]] };
  for (const dir of [1, -1]) {
    let len = 0, prev = surf(a, v);
    for (let i = 1; i <= 110; i++) {
      const ang = a + dir * STEP * i, p = surf(ang, v);
      len += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
      sides[dir].push([len, ang]);
      prev = p;
    }
  }
  return (s) => {
    const list = sides[s < 0 ? -1 : 1], d = Math.abs(s);
    let i = 1;
    while (i < list.length - 1 && list[i][0] < d) i++;
    const [l0, a0] = list[i - 1], [l1, a1] = list[i];
    return lerp(a0, a1, clamp01((d - l0) / Math.max(1e-9, l1 - l0)));
  };
}
/** Metres per unit of each parameter at a point. */
const surfaceScale = (surf, a, v, ev = 0.004) => {
  const du = vec3Sub(surf(a + 0.02, v), surf(a - 0.02, v)), dv = vec3Sub(surf(a, v + ev), surf(a, v - ev));
  return [Math.max(1e-4, Math.hypot(...du) / 0.04), Math.max(1e-4, Math.hypot(...dv) / (2 * ev))];
};

const TORSO_ROWS = rowCurve([
  // y, half width, half depth, z offset, squareness
  [0.765, 0.098, 0.078, -0.006, 2.2],
  [0.790, 0.138, 0.102, -0.006, 2.3],
  [0.825, 0.161, 0.113, -0.006, 2.3],
  [0.865, 0.167, 0.116, -0.004, 2.3],
  [0.905, 0.164, 0.113, -0.001, 2.3],
  [0.945, 0.157, 0.108, 0.002, 2.3],
  [0.990, 0.154, 0.106, 0.004, 2.35],
  [1.045, 0.160, 0.111, 0.006, 2.4],
  [1.100, 0.172, 0.118, 0.008, 2.4],
  [1.160, 0.183, 0.125, 0.009, 2.4],
  [1.220, 0.191, 0.127, 0.008, 2.35],
  [1.270, 0.193, 0.122, 0.005, 2.3],
  [1.310, 0.188, 0.112, 0.001, 2.2],
  [1.340, 0.174, 0.102, -0.004, 2.1],
  [1.364, 0.143, 0.091, -0.008, 2.0],
  [1.384, 0.102, 0.082, -0.009, 2.0],
  [1.402, 0.081, 0.074, -0.007, 2.0],
  [1.425, 0.069, 0.069, -0.003, 2.0],
  [1.460, 0.066, 0.068, 0.004, 2.0],
]);
function torsoSurf(a, y) {
  const [, hw, hd, fz, n] = TORSO_ROWS(y);
  const c = Math.cos(a), s = Math.sin(a), e = 2 / n;
  const front = Math.max(0, s), back = Math.max(0, -s), ax = Math.abs(c);
  const pec = 0.010 * bump(y, 1.215, 0.11) * front * bump(ax, 0.42, 0.45);
  const blades = 0.010 * bump(y, 1.24, 0.12) * back * bump(ax, 0.50, 0.42);
  const spine = -0.009 * bump(y, 1.12, 0.24) * back * bump(ax, 0, 0.24);
  const seat = 0.012 * bump(y, 0.845, 0.085) * back * bump(ax, 0.45, 0.42);
  return [spow(c, e) * hw, y, fz + spow(s, e) * hd + (s >= 0 ? pec : -(blades + spine + seat))];
}

const HEAD_ROWS = rowCurve([
  [1.418, 0.046, 0.052, 0.004],
  [1.434, 0.061, 0.076, 0.010],
  [1.452, 0.071, 0.091, 0.013],
  [1.478, 0.080, 0.099, 0.011],
  [1.508, 0.087, 0.103, 0.007],
  [1.540, 0.092, 0.105, 0.003],
  [1.572, 0.095, 0.107, -0.001],
  [1.600, 0.093, 0.105, -0.005],
  [1.624, 0.086, 0.097, -0.007],
  [1.645, 0.071, 0.082, -0.008],
  [1.659, 0.049, 0.058, -0.007],
  [1.667, 0.020, 0.024, -0.006],
]);
function headSurf(a, y) {
  const [, hw, hd, fz] = HEAD_ROWS(y);
  const c = Math.cos(a), s = Math.sin(a);
  const front = Math.max(0, s), back = Math.max(0, -s), ax = Math.abs(c);
  const brow = 0.006 * bump(y, 1.578, 0.026) * front * bump(ax, 0.25, 0.5);
  const socket = -0.009 * bump(y, 1.552, 0.022) * front * bump(ax, 0.36, 0.26);
  const cheek = 0.005 * bump(y, 1.520, 0.030) * front * bump(ax, 0.55, 0.34);
  const nose = 0.020 * bump(y, 1.515, 0.040) * front * bump(ax, 0, 0.20);
  const chin = 0.006 * bump(y, 1.452, 0.024) * front * bump(ax, 0, 0.45);
  const occiput = 0.007 * bump(y, 1.575, 0.07) * back;
  return [c * hw * (1 + cheek * 2), y, fz + s * hd + (s >= 0 ? brow + socket + cheek + nose + chin : -occiput)];
}

/** The head's plain form, without brow, eye sockets or nose: eyewear and masks lie on it. */
const faceForm = (a, y) => {
  const [, hw, hd, fz] = HEAD_ROWS(y);
  const s = Math.sin(a);
  return [Math.cos(a) * hw * 1.02, y, fz + s * (hd + (s > 0 ? 0.0035 : 0))];
};

const ARM_ROWS = rowCurve([
  // y, half width, half depth, centre x, centre z
  [0.800, 0.016, 0.017, 0.2385, 0.016],
  [0.822, 0.0240, 0.025, 0.2378, 0.014],
  [0.850, 0.0335, 0.034, 0.2366, 0.011],
  [0.885, 0.038, 0.039, 0.2350, 0.007],
  [0.925, 0.0435, 0.044, 0.2334, 0.003],
  [0.970, 0.0480, 0.049, 0.2314, -0.002],
  [1.020, 0.0495, 0.052, 0.2296, -0.007],
  [1.070, 0.0495, 0.0535, 0.2276, -0.009],
  [1.115, 0.0520, 0.0555, 0.2240, -0.008],
  [1.160, 0.0555, 0.0590, 0.2200, -0.006],
  [1.210, 0.0600, 0.0630, 0.2155, -0.004],
  [1.260, 0.0645, 0.0665, 0.2105, -0.002],
  [1.300, 0.0670, 0.0680, 0.2060, -0.001],
  [1.328, 0.0650, 0.0660, 0.2030, -0.001],
  [1.350, 0.0590, 0.0600, 0.1990, -0.002],
  [1.367, 0.0470, 0.0490, 0.1945, -0.003],
  [1.379, 0.0300, 0.0320, 0.1905, -0.004],
  [1.384, 0.0120, 0.0130, 0.1880, -0.005],
]);
const armSurf = (side, sleeve) => (a, y) => {
  const [, rx, rz, cx, cz] = ARM_ROWS(y);
  const c = Math.cos(a), s = Math.sin(a);
  // Elbow crooks and sleeve folds that run around the arm, deeper where the cloth bunches.
  const bunch = 0.35 + bump(y, 1.07, 0.11) + 0.55 * bump(y, 0.89, 0.06);
  const f = sleeve(y) * 0.0042 * bunch * Math.sin(y * 118 + 1.9 * Math.sin(a + side) + 3.1 * noise3(c * 2 + 5, y * 11, s * 2 + side * 3));
  const elbow = 0.006 * bump(y, 1.065, 0.045) * Math.max(0, -s);
  return [side * cx + c * (rx + f), y, cz + s * (rz + f) - elbow];
};

const LEG_ROWS = rowCurve([
  // y, half width, half depth, inward shift, z offset
  [0.135, 0.0490, 0.0540, 0, -0.004],
  [0.152, 0.0600, 0.0640, 0, -0.004],
  [0.176, 0.0665, 0.0700, 0, -0.005],
  [0.205, 0.0650, 0.0690, 0, -0.006],
  [0.245, 0.0650, 0.0715, 0, -0.009],
  [0.295, 0.0680, 0.0765, 0, -0.011],
  [0.345, 0.0695, 0.0770, 0, -0.008],
  [0.395, 0.0670, 0.0720, 0, -0.002],
  [0.440, 0.0670, 0.0730, 0, 0.003],
  [0.485, 0.0695, 0.0765, 0, 0.005],
  [0.540, 0.0745, 0.0815, 0, 0.005],
  [0.600, 0.0815, 0.0890, 0, 0.005],
  [0.665, 0.0880, 0.0960, 0, 0.004],
  [0.730, 0.0920, 0.1010, 0.002, 0.002],
  [0.790, 0.0920, 0.1030, 0.008, -0.001],
  [0.835, 0.0860, 0.0990, 0.017, -0.003],
  [0.870, 0.0740, 0.0880, 0.026, -0.004],
  [0.888, 0.0560, 0.0700, 0.032, -0.004],
]);
const legSurf = (side) => (a, y) => {
  const [, hw, hd, inward, oz] = LEG_ROWS(y);
  const c = Math.cos(a), s = Math.sin(a);
  const front = Math.max(0, s), back = Math.max(0, -s), outer = Math.max(0, c * side);
  const calf = 0.006 * bump(y, 0.315, 0.09) * back;
  const quad = 0.005 * bump(y, 0.64, 0.13) * (front * 0.8 + outer * 0.5);
  // Cloth folds: bunched at the knee and the boot, long and shallow on the thigh.
  const amp = 0.0016 + 0.0040 * bump(y, 0.43, 0.10) * (0.35 + back) + 0.0048 * bump(y, 0.205, 0.075) + 0.0026 * bump(y, 0.77, 0.08);
  const fold = amp * Math.sin(y * 96 + 2.2 * Math.sin(a * 1 + side * 1.3) + 3.4 * noise3(c * 2.2 + 9, y * 9, s * 2.2 + side * 4));
  return [side * (0.105 - inward) + c * (hw + fold) , y, oz + s * (hd + fold) + (s >= 0 ? quad * front : -(calf * back))];
};

// ---------------------------------------------------------------------------
// Modelling Kit
// ---------------------------------------------------------------------------
const ringAngles = (n) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2);

/** Closed loft up a surface from y list (ascending), optionally capped. `color(a, y, p)` in linear RGB. */
function addSkinSurface(b, surf, ys, segs, color, opts) {
  const part = new Part();
  const rows = ys.map((y) => ringAngles(segs).map((a) => { const p = surf(a, y); return part.v(p, color(a, y, p)); }));
  part.grid(rows, true);
  const cap = (row, y, dy) => {
    let cx = 0, cz = 0;
    for (const i of row) { cx += part.p[i][0] / segs; cz += part.p[i][2] / segs; }
    const p = [cx, y + dy, cz];
    return part.v(p, color(0, y, p));
  };
  if (opts.capBottom !== undefined) part.fan(cap(rows[0], ys[0], opts.capBottom), rows[0], true);
  if (opts.capTop !== undefined) part.fan(cap(rows[rows.length - 1], ys[ys.length - 1], opts.capTop), rows[rows.length - 1], false);
  b.addPart(part, opts);
}

/**
 * A panel laid on a surface: raised by `t`, bevelled, with its edges sunk below the surface so it never shows a gap.
 * `map(u, v)` returns [sideways metres, upward metres, extra height] for shaping.
 */
function addPatch(b, surf, o) {
  const { a, y, w, h, t, color, skin, group, sink = 0.005, nu = 3, nv = 3, map, colorAt, crease, ev } = o;
  const bevel = Math.min(o.bevel ?? 0.006, t * 0.9, w * 0.3, h * 0.3);
  const rv = surfaceScale(surf, a, y, ev)[1], walk = arcWalker(surf, a, y);
  const bu = (2 * bevel) / w, bv = (2 * bevel) / h;
  // Thin pieces (webbing, flaps) go straight from the sunk edge to the face; thick ones get a bevel between.
  const thin = t <= 0.0045;
  const line = (n, e) => (thin
    ? [-1, ...Array.from({ length: n + 1 }, (_, i) => lerp(-1 + e, 1 - e, i / n)), 1]
    : [-1, -1, ...Array.from({ length: n + 1 }, (_, i) => lerp(-1 + e, 1 - e, i / n)), 1, 1]);
  const us = line(nu, bu), vs = line(nv, bv);
  const height = (i, n) => (i === 0 || i === n - 1 ? -sink : !thin && (i === 1 || i === n - 2) ? t - bevel : t);
  const part = new Part();
  const col = typeof color === 'string' ? hexToLinear(color) : color;
  const rows = vs.map((v, iv) => us.map((u, iu) => {
    const m = map ? map(u, v) : null;
    const ang = walk((u * w) / 2 + (m ? m[0] : 0));
    const yy = y + ((v * h) / 2 + (m ? m[1] : 0)) / rv;
    let d = Math.min(height(iu, us.length), height(iv, vs.length));
    if (m && m[2] && d > 0) d += m[2];
    const p = surf(ang, yy), n = surfaceNormal(surf, ang, yy, ev);
    return part.v([p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d], colorAt ? colorAt(u, v, col) : col);
  }));
  part.grid(rows, false);
  b.addPart(part, { skin, group, crease: crease ?? 72 });
}

/** A strap wrapped all the way round a surface at height `y` (number or function of the angle). */
function addBand(b, surf, { y, h, t, color, skin, group, segs = 22, bevel = 0.004, crease = 72, ev }) {
  const part = new Part();
  const col = typeof color === 'string' ? hexToLinear(color) : color;
  const at = typeof y === 'function' ? y : () => y;
  const profile = t <= 0.006
    ? [[-1, -0.004], [-1 + (2 * bevel) / h, t], [1 - (2 * bevel) / h, t], [1, -0.004]]
    : [[-1, -0.004], [-1, t - bevel], [-1 + (2 * bevel) / h, t], [1 - (2 * bevel) / h, t], [1, t - bevel], [1, -0.004]];
  const rows = profile.map(([v, d]) => ringAngles(segs).map((a) => {
    const yy = at(a) + (v * h) / 2, p = surf(a, yy), n = surfaceNormal(surf, a, yy, ev);
    return part.v([p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d], col);
  }));
  part.grid(rows, true);
  b.addPart(part, { skin, group, crease });
}

/** A flat strap along surface points [{p, n, w?, t?}]. */
function addStrap(b, pts, { w, t, color, skin, group, crease = 72 }) {
  const part = new Part();
  const col = typeof color === 'string' ? hexToLinear(color) : color;
  const rows = pts.map((pt, i) => {
    const prev = pts[Math.max(0, i - 1)].p, next = pts[Math.min(pts.length - 1, i + 1)].p;
    const tangent = vec3Norm(vec3Sub(next, prev)), side = vec3Norm(vec3Cross(pt.n, tangent));
    const hw = (pt.w ?? w) / 2, th = pt.t ?? t, e = Math.min(0.004, th * 0.5);
    const section = th <= 0.0075
      ? [[1, -0.006, hw], [1, th, hw - e * 0.5], [-1, th, hw - e * 0.5], [-1, -0.006, hw]]
      : [[1, -0.006, hw], [1, th - e, hw], [1, th, hw - e], [-1, th, hw - e], [-1, th - e, hw], [-1, -0.006, hw]];
    return section.map(([sgn, d, half]) =>
      part.v([0, 1, 2].map((k) => pt.p[k] + side[k] * sgn * half + pt.n[k] * d), col));
  });
  part.grid(rows, false);
  b.addPart(part, { skin, group, crease });
}
const surfPoint = (surf, a, y, lift = 0, extra = {}) => {
  const n = surfaceNormal(surf, a, y), p = surf(a, y);
  return { p: [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift], n, ...extra };
};

/** Angle on the front (or back) of the torso at height y where the surface reaches |x|. */
function torsoAngleAtX(x, y, back) {
  let lo = 0, hi = Math.PI / 2;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (Math.abs(torsoSurf(m, y)[0]) > Math.abs(x)) lo = m; else hi = m; }
  const a = x >= 0 ? lo : Math.PI - lo;
  return back ? -a : a;
}
/** Over-the-shoulder path at a constant |x| from a front height to a back height. */
function shoulderPath(x, yFront, yBack, steps, lift, shape = () => ({})) {
  let top = 1.30;
  while (Math.abs(torsoSurf(0, top)[0]) > Math.abs(x) && top < 1.44) top += 0.0005;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const k = i / steps, y = lerp(yFront, top - 0.0012, Math.sin(k * Math.PI * 0.5));
    pts.push(surfPoint(torsoSurf, torsoAngleAtX(x, y, false), y, typeof lift === 'function' ? lift(k * 0.5) : lift, shape(k * 0.5)));
  }
  for (let i = steps - 1; i >= 0; i--) {
    const k = i / steps, y = lerp(yBack, top - 0.0012, Math.sin(k * Math.PI * 0.5));
    pts.push(surfPoint(torsoSurf, torsoAngleAtX(x, y, true), y, typeof lift === 'function' ? lift(1 - k * 0.5) : lift, shape(1 - k * 0.5)));
  }
  return pts;
}

/** Box with bevelled edges; `map(p)` shapes it in its own frame before rotation and placement. */
function addBox(b, center, half, { color, skin, group, bevel = 0.004, rot = [0, 0, 0], map, crease = 80, shadeTop = 0 }) {
  const e = Math.min(bevel, half[0] * 0.6, half[1] * 0.6, half[2] * 0.6);
  const part = new Part();
  const base = typeof color === 'string' ? hexToLinear(color) : color;
  const place = (p) => {
    const q = map ? map(p) : p;
    return vec3Add(rotatePointEuler(q, rot[0], rot[1], rot[2]), center);
  };
  const verts = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    for (let ax = 0; ax < 3; ax++) {
      const p = [sx, sy, sz].map((s, i) => s * (half[i] - (i === ax ? 0 : e)));
      verts[`${sx},${sy},${sz},${ax}`] = part.v(p, shadeTop ? scaleRgb(base, 1 + shadeTop * sy) : base);
    }
  }
  const id = (s, ax) => verts[`${s[0]},${s[1]},${s[2]},${ax}`];
  const face = (list) => {
    const c = [0, 0, 0];
    for (const i of list) for (let k = 0; k < 3; k++) c[k] += part.p[i][k] / list.length;
    const n = vec3Cross(vec3Sub(part.p[list[1]], part.p[list[0]]), vec3Sub(part.p[list[2]], part.p[list[0]]));
    const l = vec3Dot(n, c) < 0 ? [...list].reverse() : list;
    for (let i = 1; i < l.length - 1; i++) part.tri(l[0], l[i], l[i + 1]);
  };
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3;
    for (const s of [-1, 1]) {
      const at = (su, sv) => { const c = [0, 0, 0]; c[ax] = s; c[u] = su; c[v] = sv; return id(c, ax); };
      face([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]);
      for (const su of [-1, 1]) {
        const c1 = [0, 0, 0], c2 = [0, 0, 0];
        c1[ax] = s; c1[u] = su; c1[v] = -1; c2[ax] = s; c2[u] = su; c2[v] = 1;
        face([id(c1, ax), id(c2, ax), id(c2, u), id(c1, u)]);
      }
    }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) face([0, 1, 2].map((ax) => id([sx, sy, sz], ax)));
  part.p = part.p.map(place);
  b.addPart(part, { skin, group, crease });
}

/** Solid of revolution about `axis`: profile of [radius, height] from bottom to top. */
function addLathe(b, origin, axis, profile, { segs = 12, color, skin, group, crease = 60, colorAt, squash = 1 }) {
  const part = new Part();
  const col = typeof color === 'string' ? hexToLinear(color) : color;
  const up = vec3Norm(axis), ref = Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
  const ux = vec3Norm(vec3Cross(ref, up)), uz = vec3Norm(vec3Cross(up, ux));
  const at = (r, h, a) => [0, 1, 2].map((k) => origin[k] + up[k] * h + (ux[k] * Math.cos(a) * squash + uz[k] * Math.sin(a)) * r);
  const rows = profile.map(([r, h], i) => ringAngles(segs).map((a) => part.v(at(Math.max(r, 1e-5), h, a), colorAt ? colorAt(i, col) : col)));
  part.grid(rows, true);
  const first = profile[0], last = profile[profile.length - 1];
  part.fan(part.v(at(0, first[1], 0), colorAt ? colorAt(0, col) : col), rows[0], true);
  part.fan(part.v(at(0, last[1], 0), colorAt ? colorAt(profile.length - 1, col) : col), rows[rows.length - 1], false);
  b.addPart(part, { skin, group, crease });
}

/** Round tube along points with per-point radii (parallel-transported frame, rounded ends). */
function addTube(b, pts, radii, { segs = 7, color, skin, group, crease = 70, colorAt, flat = 1, closed = false }) {
  const part = new Part();
  const col = typeof color === 'string' ? hexToLinear(color) : color;
  const n = pts.length;
  let nrm = null;
  const rows = pts.map((p, i) => {
    const prev = closed ? pts[(i + n - 1) % n] : pts[Math.max(0, i - 1)], next = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
    const tan = vec3Norm(vec3Sub(next, prev));
    if (!nrm) nrm = Math.abs(tan[1]) < 0.85 ? [0, 1, 0] : [0, 0, 1];
    const d = vec3Dot(nrm, tan);
    nrm = vec3Norm([nrm[0] - tan[0] * d, nrm[1] - tan[1] * d, nrm[2] - tan[2] * d]);
    const bin = vec3Cross(tan, nrm);
    const r = Array.isArray(radii) ? radii[i] : radii;
    return ringAngles(segs).map((a) => part.v([0, 1, 2].map((k) => p[k] + (nrm[k] * Math.cos(a) * flat + bin[k] * Math.sin(a)) * r), colorAt ? colorAt(i / (n - 1), col) : col));
  });
  if (closed) rows.push(rows[0]);
  part.grid(rows, true);
  if (!closed) {
    const r0 = Array.isArray(radii) ? radii[0] : radii, r1 = Array.isArray(radii) ? radii[n - 1] : radii;
    const d0 = vec3Norm(vec3Sub(pts[0], pts[1])), d1 = vec3Norm(vec3Sub(pts[n - 1], pts[n - 2]));
    part.fan(part.v([0, 1, 2].map((k) => pts[0][k] + d0[k] * r0 * 0.5), colorAt ? colorAt(0, col) : col), rows[0], true);
    part.fan(part.v([0, 1, 2].map((k) => pts[n - 1][k] + d1[k] * r1 * 0.5), colorAt ? colorAt(1, col) : col), rows[n - 1], false);
  }
  b.addPart(part, { skin, group, crease });
}

// ---------------------------------------------------------------------------
// Baked Ambient Occlusion (bind pose, short range, between parts that move together)
// ---------------------------------------------------------------------------
function bakeAmbientOcclusion(builders) {
  const CELL = 0.04, REACH = 0.11, RAYS = 36;
  const tris = [], cells = new Map();
  const key = (x, y, z) => (x + 64) * 65536 + (y + 64) * 256 + (z + 64);
  for (const b of builders) {
    for (let t = 0; t < b.indices.length; t += 3) {
      const v = [0, 1, 2].map((k) => { const i = b.indices[t + k] * 3; return [b.positions[i], b.positions[i + 1], b.positions[i + 2]]; });
      const id = tris.length;
      tris.push({ a: v[0], e1: vec3Sub(v[1], v[0]), e2: vec3Sub(v[2], v[0]), group: b.triGroup[t / 3] });
      const lo = [0, 1, 2].map((k) => Math.floor(Math.min(v[0][k], v[1][k], v[2][k]) / CELL));
      const hi = [0, 1, 2].map((k) => Math.floor(Math.max(v[0][k], v[1][k], v[2][k]) / CELL));
      for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
        const k = key(x, y, z);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(id);
      }
    }
  }
  const arms = (g) => g === 'armL' || g === 'armR';
  const meets = (p, q) => p === q || (!arms(p) && !arms(q));
  const dirs = Array.from({ length: RAYS }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / RAYS), phi = i * 2.399963229728653;
    return [r * Math.cos(phi), r * Math.sin(phi), Math.sqrt(Math.max(0, 1 - r * r))];
  });
  const stamp = new Int32Array(tris.length);
  let ray = 0;
  for (const b of builders) {
    for (let v = 0; v < b.vertexCount(); v++) {
      const n = [b.normals[v * 3], b.normals[v * 3 + 1], b.normals[v * 3 + 2]];
      const o = [0, 1, 2].map((k) => b.positions[v * 3 + k] + n[k] * 0.0025);
      const tx = vec3Norm(vec3Cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), ty = vec3Cross(n, tx);
      const g = b.vertexGroup[v];
      let blocked = 0;
      for (const d of dirs) {
        const dir = [0, 1, 2].map((k) => tx[k] * d[0] + ty[k] * d[1] + n[k] * d[2]);
        ray++;
        let best = REACH;
        for (let s = 0; s <= REACH; s += CELL * 0.5) {
          if (s > best) break;
          const list = cells.get(key(Math.floor((o[0] + dir[0] * s) / CELL), Math.floor((o[1] + dir[1] * s) / CELL), Math.floor((o[2] + dir[2] * s) / CELL)));
          if (!list) continue;
          for (const id of list) {
            if (stamp[id] === ray) continue;
            stamp[id] = ray;
            const t = tris[id];
            if (!meets(g, t.group)) continue;
            const pv = vec3Cross(dir, t.e2), det = vec3Dot(t.e1, pv);
            if (Math.abs(det) < 1e-12) continue;
            const inv = 1 / det, tv = vec3Sub(o, t.a), u = vec3Dot(tv, pv) * inv;
            if (u < 0 || u > 1) continue;
            const qv = vec3Cross(tv, t.e1), w = vec3Dot(dir, qv) * inv;
            if (w < 0 || u + w > 1) continue;
            const hit = vec3Dot(t.e2, qv) * inv;
            if (hit > 1e-5 && hit < best) best = hit;
          }
        }
        if (best < REACH) blocked += 1 - (best / REACH) * 0.75;
      }
      let ao = Math.max(0.42, 1 - 0.78 * (blocked / RAYS));
      const height = b.positions[v * 3 + 1];
      // Trousers are one garment at the hip even though pelvis and thighs are separate lofts.
      if (b.name === 'Operative_Body' && height > 0.74 && height < 0.90 && (g === 'legL' || g === 'legR' || g === 'torso')) ao = lerp(ao, 1, 0.65);
      for (let k = 0; k < 3; k++) b.colors[v * 3 + k] *= ao;
    }
  }
}

// ---------------------------------------------------------------------------
// CT & T Color Palettes
// ---------------------------------------------------------------------------
const PALETTES = {
  ct: {
    fabric: '#365472',        // navy combat shirt
    fabricDark: '#203449',
    trousers: '#303f51',      // dark slate trousers
    rig: '#4b5c53',           // ranger-green plate carrier
    pouch: '#637363',         // lighter cordura pouches
    webbing: '#35463f',
    trim: '#191f27',          // polymer, straps, holster, pads
    boot: '#20252c',
    sole: '#14171b',
    glove: '#1e252e',
    knuckle: '#465568',
    skin: '#c99772',
    balaclava: '#222b36',
    helmet: '#536f89',        // slate-blue helmet cover, clearly lighter than the hood under it
    helmetTrim: '#26313d',
    hardware: '#8794a3',
    lens: '#3689a6',
    accent: '#a9bac9',
    secondaryAccent: '#c8393c',
  },
  t: {
    fabric: '#994632',        // russet field jacket
    fabricDark: '#612f27',
    trousers: '#68624e',      // olive-khaki cargo trousers
    rig: '#715438',           // coyote chest rig
    pouch: '#93714c',
    webbing: '#51442f',
    trim: '#26282c',
    boot: '#9a7f58',
    sole: '#3b3126',
    glove: '#4a3729',
    knuckle: '#6a5038',
    skin: '#c99772',
    balaclava: '#33373d',
    helmet: '#3a3f46',        // knit cap
    helmetTrim: '#2b2f35',
    shemagh: '#a33428',
    shemaghAccent: '#d9ccb0',
    hardware: '#a09684',
    lens: '#514039',
    accent: '#b32f2c',
    secondaryAccent: '#d2cbbb',
  },
};

// ---------------------------------------------------------------------------
// Body: torso, head, arms, gloves, trousers, boots
// ---------------------------------------------------------------------------
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
/** Woven cloth: tactile mottling and weave contrast so uniforms read as fabric rather than clay. */
const cloth = (col, p, amount = 0.16) => scaleRgb(col, 1 - amount * 0.5 + amount * (0.58 * noise3(p[0] * 24 + 3, p[1] * 24, p[2] * 24 + 7) + 0.42 * noise3(p[0] * 68, p[1] * 68, p[2] * 68)));
const HAND_AT = (side) => BONES[side > 0 ? BONE_INDEX.LeftHand : BONE_INDEX.RightHand].pos;

function buildHand(body, side, force, pal) {
  const isCT = force === 'ct';
  const group = side > 0 ? 'armL' : 'armR';
  const W = HAND_AT(side);
  const at = (inward, y, z) => [W[0] - side * inward, W[1] + y, W[2] + z];
  const skin = rigidTo(side > 0 ? 'LeftHand' : 'RightHand');
  const glove = hexToLinear(pal.glove), knuckle = hexToLinear(pal.knuckle), flesh = hexToLinear(pal.skin), trim = hexToLinear(pal.trim);

  // Cuff, heel of the hand and palm
  const rows = [
    // y, half thickness, half width, inward shift, forward shift
    [-0.0950, 0.0070, 0.0330, 0.000, 0.0010],
    [-0.0860, 0.0135, 0.0400, 0.000, 0.0010],
    [-0.0670, 0.0165, 0.0410, 0.002, 0.0020],
    [-0.0440, 0.0185, 0.0385, 0.003, 0.0030],
    [-0.0220, 0.0205, 0.0335, 0.002, 0.0020],
    [-0.0040, 0.0265, 0.0300, 0.000, 0.0010],
    [0.0050, 0.0335, 0.0345, 0.000, 0.0000],
    [0.0240, 0.0350, 0.0360, 0.000, -0.0015],
    [0.0320, 0.0330, 0.0340, 0.000, -0.0025],
  ];
  const palm = new Part();
  const rings = rows.map(([y, hx, hz, ix, fz], r) => ringAngles(12).map((a) => {
    const c = spow(Math.cos(a), 0.74), s = spow(Math.sin(a), 0.74);
    const pad = bump(y, -.036, .044) * Math.max(0, -c) * (.003 + .007 * Math.max(s, 0));
    const curl = bump(y, -.078, .036) * s * s;
    const panel = r >= 6 ? (isCT ? trim : scaleRgb(glove, .72)) : glove;
    return palm.v(at(ix - c * hx + pad + .005 * curl, y + .006 * curl, fz + s * hz),
      scaleRgb(panel, .91 + .16 * c - .22 * bump(y, -.004, .01) + .08 * Math.sin(5 * a)));
  }));
  palm.grid(rings, true);
  palm.fan(palm.v(at(0, -0.0975, 0.001), glove), rings[0], true);
  body.addPart(palm, { skin: (x, y, z) => (y > W[1] - 0.012 ? skinArm(side, x, y) : skin(x, y, z)), group, crease: 60 });

  // Fingers: the right hand closes tight on a pistol grip with the index along the trigger, the left cradles a handguard.
  const tight = side < 0;
  // Stagger the knuckles. The proximal, middle and distal phalanges fold at different angles.
  const digits = [[.029, .0093, 1], [.0095, .0100, 1.05], [-.010, .0094, .98], [-.028, .0081, .81]];
  digits.forEach(([z, r, scale], i) => {
    const trigger = tight && i === 0;
    const y = -.079 + .004 * Math.abs(i - 1);
    const path = trigger
      ? [[0, 0], [.005, -.025], [.016, -.050], [.028, -.057]]
      : tight ? [[0, 0], [.018, -.027], [.047, -.024], [.059, -.005]]
        : [[0, 0], [.017, -.031], [.047, -.039], [.067, -.025]];
    const joints = path.map(([x, dy], j) => at(x * scale + .004 * (z / .03) ** 2, y + dy * scale, z * (1 - .024 * j)));
    const pts = [at(.002, y + .013, z), joints[0]];
    for (let j = 1; j < 4; j++) {
      pts.push(joints[j].map((v, k) => lerp(joints[j - 1][k], v, .56)), joints[j]);
    }
    const radii = [1, 1.08, .94, 1, .85, .87, .76, .55].map(v => v * r);
    addTube(body, pts, radii, { segs: 7, color: glove, colorAt: t => {
      const bare = !isCT && t > .38;
      return scaleRgb(bare ? flesh : glove, .98 - .23 * bump(t, .43, .09) - .16 * bump(t, .71, .08));
    }, skin, group, crease: 85 });
    const back = -.014 + .005 * (z / .03) ** 2;
    addTube(body, [at(back + .005, y + .027, z * .81), at(back, y + .012, z * .95), at(back, y + .003, z), at(back + .004, y - .005, z)],
      [.004, r * .96, r, .005], { segs: 7, flat: .68, color: knuckle, skin, group, crease: 85 });
  });
  const thumb = tight
    ? [at(0.006, -0.016, 0.026), at(0.015, -0.038, 0.044), at(0.029, -0.058, 0.048), at(0.044, -0.073, 0.042)]
    : [at(0.006, -0.016, 0.026), at(0.014, -0.040, 0.045), at(0.024, -0.063, 0.054), at(0.035, -0.083, 0.056)];
  const heel = [at(.004, -.003, .015), at(.010, -.019, .022), at(.013, -.034, .027), at(.009, -.052, .026)];
  addTube(body, heel, [.011, .018, .016, .008], { segs: 8, color: glove, skin, group, crease: 88 });
  addTube(body, thumb, [0.0150, 0.0130, 0.0112, 0.0074], { segs: 8, color: glove, colorAt: (k) => (!isCT && k > 0.7 ? flesh : glove), skin, group, crease: 75 });
  // Wrist closure follows the cuff.
  addBox(body, at(-0.0345, 0.019, 0), [0.0040, 0.0090, 0.0180], { color: isCT ? knuckle : trim, skin: rigidAt(skinArmOf(side), at(0, 0.014, 0)), group, bevel: 0.003 });
}

function buildBoot(body, gear, side, pal) {
  const group = side > 0 ? 'legL' : 'legR';
  const lx = side * 0.105;
  const boot = hexToLinear(pal.boot), sole = hexToLinear(pal.sole), dark = scaleRgb(boot, 0.72);
  // y, heel z, toe z, half width
  const rows = [
    [0.0000, -0.0800, 0.1640, 0.0455, sole],
    [0.0060, -0.0850, 0.1710, 0.0500, sole],
    [0.0215, -0.0860, 0.1730, 0.0515, sole],
    [0.0285, -0.0835, 0.1690, 0.0490, dark],
    [0.0440, -0.0845, 0.1680, 0.0505, boot],
    [0.0580, -0.0840, 0.1600, 0.0500, boot],
    [0.0700, -0.0825, 0.1450, 0.0482, boot],
    [0.0820, -0.0805, 0.1200, 0.0465, boot],
    [0.0950, -0.0790, 0.0950, 0.0455, boot],
    [0.1100, -0.0765, 0.0760, 0.0450, boot],
    [0.1300, -0.0735, 0.0660, 0.0460, boot],
    [0.1550, -0.0705, 0.0610, 0.0490, boot],
    [0.1700, -0.0700, 0.0600, 0.0500, dark],
    [0.1760, -0.0660, 0.0560, 0.0465, dark],
  ];
  const part = new Part();
  const rings = rows.map(([y, zb, zf, hw, col]) => ringAngles(18).map((a) => {
    const c = spow(Math.cos(a), 0.86), s = spow(Math.sin(a), 0.86);
    const z = (zb + zf) / 2 + (s * (zf - zb)) / 2;
    // Foot outline: wide ball, narrow waist, rounded heel, and the toe swept toward the big toe.
    const wide = 1 - 0.16 * bump(z, 0.010, 0.075) - 0.08 * smoothstep(-0.02, -0.085, z) - 0.10 * smoothstep(0.13, 0.172, z);
    const toe = smoothstep(0.05, 0.17, z) * 0.010;
    const spring = y < 0.04 ? 0.007 * smoothstep(0.115, 0.172, z) : 0;
    // Sole tread lugs around the base and reinforced heel counter / padded ankle collar.
    const lug = y < 0.018 ? 0.0022 * Math.sin(z * 165) : 0;
    const p = [lx + c * (hw * wide + lug) - side * toe, y + spring, z];
    const toeCap = z > 0.114 && y > 0.028 && y < 0.078;
    const heelCounter = z < -0.040 && y > 0.026 && y < 0.102;
    const anklePad = y > 0.152;
    const shade = toeCap || heelCounter ? dark : anklePad ? scaleRgb(boot, 0.64) : col;
    return part.v(p, shade);
  }));
  part.grid(rings, true);
  part.fan(part.v([lx, 0, 0.03], sole), rings[0], true);
  part.fan(part.v([lx, 0.178, -0.004], dark), rings[rings.length - 1], false);
  const skin = skinLegOf(side);
  body.addPart(part, { skin, group, crease: 62 });
  // Tongue, laces, and rear pull-loop on the boot collar
  const lace = scaleRgb(boot, 0.45);
  for (const [y, z, w, tilt] of [[0.0800, 0.1225, 0.026, -0.72], [0.0930, 0.0985, 0.0265, -0.80], [0.1065, 0.0810, 0.027, -1.0], [0.1230, 0.0705, 0.028, -1.28], [0.1420, 0.0655, 0.029, -1.40]]) {
    addBox(gear, [lx - side * 0.002, y, z], [w, 0.0032, 0.0055], { color: lace, skin, group, bevel: 0.002, rot: [tilt + Math.PI / 2, 0, 0] });
  }
  addBox(gear, [lx, 0.168, -0.072], [0.007, 0.015, 0.0045], { color: lace, skin, group, bevel: 0.002 });
}

// Follow the outside of each upper arm with the same skin weights as the sleeve.
function buildShoulderPanel(gear, side, pal, isCT) {
  const arm = armSurf(side, () => 0);
  const a = side > 0 ? 0 : Math.PI;
  const skin = skinArmOf(side);
  const group = side > 0 ? 'armL' : 'armR';
  const panel = { a, skin, group };
  if (isCT) {
    // Stacked blue-grey shoulder cap with a recessed double-chevron flash.
    const cut = (u, v) => [-.019 * u * v * v, .010 * u * u, .003 * (1 - u * u)];
    addPatch(gear, arm, { ...panel, y: 1.297, w: .144, h: .115, t: .010, bevel: .005,
      nu: 6, nv: 4, color: pal.helmetTrim, map: cut });
    addPatch(gear, offsetSurface(arm, .010), { ...panel, y: 1.306, w: .134, h: .082,
      t: .007, bevel: .004, nu: 6, nv: 3, color: pal.helmet, map: cut,
      colorAt: (u, v, c) => scaleRgb(c, .86 + .15 * v + .11 * (1 - u * u)) });
    // Overlapping lames leave a dark joint between the shoulder shell and sleeve.
    for (const y of [1.246, 1.267]) {
      addPatch(gear, offsetSurface(arm, y > 1.25 ? .017 : .010), { ...panel,
        y, w: y > 1.25 ? .127 : .109, h: .023, t: .006, bevel: .003, nu: 6, nv: 2,
        color: pal.helmet, map: (u, v) => [-.005 * u * (1 - v), .012 * u * u, .003 * (1 - u * u)],
        colorAt: (u, v, c) => scaleRgb(c, .82 + .34 * v - .12 * Math.abs(u)) });
    }
    addPatch(gear, arm, { ...panel, y: 1.202, w: .080, h: .074, t: .005, bevel: .002,
      nu: 4, nv: 4, color: pal.trim, map: (u, v) => [-.009 * u * Math.max(0, -v), .009 * Math.abs(u), 0] });
    for (const y of [1.194, 1.213]) {
      addPatch(gear, offsetSurface(arm, .005), { ...panel, y, w: .057, h: .009, t: .0024,
        nu: 4, nv: 1, color: pal.accent, map: u => [0, .008 - .014 * Math.abs(u), 0] });
    }
  } else {
    // Reinforced canvas yoke with scalloped channels, raised piping and stitched edging.
    addPatch(gear, arm, { ...panel, y: 1.302, w: .156, h: .104, t: .007, bevel: .003,
      nu: 8, nv: 8, color: pal.fabricDark,
      map: (u, v) => [-.018 * u * v * v, .012 * u * u, .003 * Math.cos(v * Math.PI * 4)],
      colorAt: (u, v, c) => scaleRgb(c, 1 + .17 * Math.cos(v * Math.PI * 4) - .12 * Math.abs(u)) });
    addPatch(gear, offsetSurface(arm, .006), { ...panel, y: 1.257, w: .121, h: .007, t: .0035,
      nu: 6, nv: 1, color: '#c28558', map: u => [0, .011 * u * u, 0] });
  }
}

// A dark lower half, sky band and narrow rim glint give the curved glass depth
// even in the shade. All tones bake into the existing hardware primitive.
function lensTint(u, v, base, sky) {
  const edge = smoothstep(.70, 1, Math.max(Math.abs(u), Math.abs(v)));
  const horizon = v + .32 * u - .16 * u * u;
  const band = bump(horizon, .24, .24) * (.42 + .58 * bump(u, -.28, .55));
  const tint = scaleRgb(base, .25 + .72 * smoothstep(-.44, .45, horizon));
  return scaleRgb(mixRgb(tint, sky, .59 * band + .17 * bump(horizon, .58, .095)), 1 - .62 * edge);
}

function buildBody(body, gear, force, pal) {
  const isCT = force === 'ct';
  const cFabric = hexToLinear(pal.fabric), cDark = hexToLinear(pal.fabricDark), cTrousers = hexToLinear(pal.trousers);
  const cSkin = hexToLinear(pal.skin), cHood = hexToLinear(pal.balaclava), cWrap = hexToLinear(pal.secondaryAccent);

  // Torso and neck. Cloth gathers above the belt, pulls across the ribs, and carries stitched jacket/shirt seams.
  const torsoCloth = (a, y) => {
    const p = torsoSurf(a, y);
    const amp = 0.0036 * bump(y, 0.98, 0.10) + 0.0024 * bump(y, 1.12, 0.12) + 0.0020 * bump(y, 1.24, 0.08);
    const f = amp * Math.sin(y * 88 + 1.8 * Math.sin(a * 2) + 4 * noise3(Math.cos(a) * 2 + 4, y * 10, Math.sin(a) * 2));
    return [p[0] + Math.cos(a) * f, y, p[2] + Math.sin(a) * f];
  };
  const torsoYs = [0.765, 0.785, 0.815, 0.855, 0.895, 0.925, 0.948, 0.970, 0.992, 1.014, 1.042, 1.080, 1.122, 1.166, 1.210, 1.250, 1.284, 1.310, 1.330, 1.347, 1.362, 1.376, 1.392, 1.412, 1.444];
  addSkinSurface(body, torsoCloth, torsoYs, isCT ? 24 : 28, (a, y, p) => {
    if (y > 1.395) return isCT ? cHood : cSkin;
    if (y < 0.90 && isCT) return cloth(cTrousers, p);
    if (y < 0.80) return cloth(cTrousers, p);
    const frontCenter = Math.sin(a) > 0.982 && y > 0.90 && y < 1.36;
    const backCenter = Math.sin(a) < -0.978 && y > 0.92 && y < 1.34;
    const sideSeam = Math.abs(Math.sin(a)) < 0.075 && y > 0.90 && y < 1.26;
    const backYoke = !isCT && Math.sin(a) < -0.25 && y > 1.275 && y < 1.375;
    const ctKnitTorso = isCT && Math.abs(Math.cos(a)) < 0.86 && y > 0.91 && y < 1.33;
    const base = backYoke ? cDark : ctKnitTorso ? scaleRgb(cFabric, 0.88) : cFabric;
    const seamDark = frontCenter || backCenter || sideSeam ? 0.76 : 1;
    return cloth(scaleRgb(base, seamDark), p);
  }, { skin: skinTorso, group: 'torso', crease: 80, capBottom: -0.006 });

  // Head
  const headYs = [1.418, 1.434, 1.452, 1.474, 1.496, 1.514, 1.530, 1.546, 1.562, 1.580, 1.604, 1.634, 1.656, 1.667];
  const cHair = hexToLinear('#2c231d');
  // Under the cap the T keeps short hair at the sides and nape.
  const hairline = (a) => 1.474 + 0.052 * smoothstep(-0.55, 0.10, Math.sin(a));
  addSkinSurface(body, (a, y) => {
    const p = headSurf(a, y);
    if (isCT || Math.sin(a) > 0.16 || y < hairline(a)) return p;
    return [p[0] * 1.03, p[1], p[2] - 0.003];
  }, isCT ? headYs.filter((_, i) => i % 2 === 0 || i === 13) : headYs, isCT ? 14 : 26, (a, y) => {
    if (isCT) return cHood;
    const hair = smoothstep(0.34, 0.02, Math.sin(a)) * smoothstep(hairline(a) - 0.012, hairline(a) + 0.006, y);
    if (hair > 0) return mixRgb(cSkin, scaleRgb(cHair, 0.85 + 0.3 * noise3(Math.cos(a) * 12, y * 130, Math.sin(a) * 12)), hair);
    return scaleRgb(cSkin, 1 - 0.14 * bump(y, 1.552, 0.02) * Math.max(0, Math.sin(a)) * bump(Math.abs(Math.cos(a)), 0.36, 0.3));
  }, { skin: rigidTo('Head'), group: 'torso', crease: 80, capTop: 0.001, capBottom: 0 });
  if (!isCT) {
    for (const side of [1, -1]) {
      addLathe(body, [side * 0.0935, 1.536, -0.006], [side, 0.02, -0.35], [[0.013, -0.006], [0.021, 0], [0.0205, 0.005], [0.012, 0.0065]], { segs: 10, squash: 0.62, color: cSkin, skin: rigidTo('Head'), group: 'torso', crease: 75 });
    }
  }

  for (const side of [1, -1]) {
    const group = side > 0 ? 'armL' : 'armR';
    // Sleeves: long and fitted on the CT, rolled above a bare forearm on the T.
    const sleeve = (y) => (isCT ? smoothstep(0.83, 0.88, y) * smoothstep(1.34, 1.27, y) : smoothstep(1.05, 1.075, y) * smoothstep(1.34, 1.27, y));
    const sleeveBase = armSurf(side, sleeve);
    const surf = (a, y) => {
      const p = sleeveBase(a, y);
      const fold = sleeve(y) * (.002 + .003 * bump(y, 1.09, .10)) * Math.sin(92 * y + 2.3 * Math.sin(a + side));
      return [p[0] + fold * Math.cos(a), y, p[2] + fold * Math.sin(a)];
    };
    const ys = [0.812, 0.830, 0.848, 0.868, 0.889, 0.912, 0.940, 0.972, 1.002, 1.024, 1.042, 1.058, 1.074, 1.090, 1.108, 1.132, 1.162, 1.196, 1.232, 1.268, 1.300, 1.328, 1.350, 1.366, 1.377, 1.383];
    addSkinSurface(body, surf, ys, 14, (a, y, p) => {
      const pleat = .96 + .12 * Math.sin(92 * y + 2.3 * Math.sin(a + side));
      const piping = Math.cos(a) * side > .96 ? .74 : 1;
      if (isCT) {
        const panel = smoothstep(.96, 1.12, y) * smoothstep(1.30, 1.18, y);
        return scaleRgb(cloth(mixRgb(cFabric, cDark, panel * .73), p), pleat * piping);
      }
      if (y > 0.858 && y < 0.905) return cWrap;
      return y < 1.062 ? scaleRgb(cSkin, 0.97 + 0.05 * noise3(p[0] * 40, p[1] * 40, p[2] * 40)) : scaleRgb(cloth(cFabric, p), pleat * piping);
    }, { skin: skinArmOf(side), group, crease: 80, capTop: 0.001, capBottom: -0.001 });
    buildShoulderPanel(gear, side, pal, isCT);
    buildHand(body, side, force, pal);

    const lgroup = side > 0 ? 'legL' : 'legR';
    const leg = legSurf(side);
    const legYs = [0.135, 0.150, 0.166, 0.182, 0.199, 0.217, 0.238, 0.266, 0.302, 0.340, 0.370, 0.394, 0.416, 0.438, 0.460, 0.486, 0.522, 0.570, 0.624, 0.680, 0.728, 0.766, 0.800, 0.832, 0.860, 0.880];
    // Subtle trouser outseam/inseam, knee-fold darkening, and ankle blousing over the boot collar.
    addSkinSurface(body, (a, y) => {
      const p = leg(a, y);
      const crease = .004 * bump(y, .43, .115) * Math.sin(83 * y + side * Math.cos(a) * 2.6)
        + .003 * bump(y, .235, .10) * Math.sin(y * 93 + 3 * Math.sin(a));
      const blouse = crease + 0.0045 * bump(y, 0.198, 0.042) + 0.0022 * bump(y, 0.425, 0.060) * Math.max(0, -Math.sin(a));
      return [p[0] + Math.cos(a) * blouse, y, p[2] + Math.sin(a) * blouse];
    }, legYs, 18, (a, y, p) => {
      const seam = Math.abs(Math.sin(a)) < 0.08 && y > 0.19 && y < 0.84;
      const rearCrease = Math.sin(a) < -0.55 && (bump(y, 0.43, 0.045) > 0.35 || bump(y, 0.20, 0.03) > 0.35);
      const reinforce = y > 0.76 && Math.sin(a) < -0.35;
      const outer = Math.max(0, Math.cos(a) * side);
      const knee = bump(y, .455, .135) * (.65 + .35 * Math.sin(a));
      const fold = bump(y, .24, .13) * Math.sin(y * 87 + side * Math.sin(a) * 2.5);
      const fade = outer * .17 + .10 * fold - .29 * knee;
      return cloth(scaleRgb(cTrousers, (1 + fade) * (seam ? .70 : rearCrease ? .72 : reinforce ? .83 : 1)), p);
    }, { skin: skinLegOf(side), group: lgroup, crease: 80, capTop: 0.002, capBottom: 0.004 });
    buildBoot(body, gear, side, pal);
  }

  if (!isCT) {
    // Jacket skirt below the belt: flared, folded, and following the thighs.
    const skirt = (a, y) => {
      const p = torsoSurf(a, Math.max(0.80, y)), k = smoothstep(0.905, 0.795, y);
      const n = surfaceNormal(torsoSurf, a, 0.89);
      const d = 0.006 + 0.016 * k + 0.0055 * k * Math.sin(a * 9 + 1.2);
      const hip = TORSO_ROWS(0.865);
      const q = [spow(Math.cos(a), 0.87) * lerp(Math.abs(p[0]) > 0 ? TORSO_ROWS(Math.max(0.865, y))[1] : 0, hip[1] + 0.006, k), y, lerp(p[2], hip[3] + spow(Math.sin(a), 0.87) * (hip[2] + 0.002), k)];
      return [q[0] + n[0] * d, y, q[2] + n[2] * d];
    };
    const skin = (x, y, z) => {
      const k = smoothstep(0.90, 0.80, y) * smoothstep(0.015, 0.10, Math.abs(x)) * (0.45 + 0.35 * Math.min(1, Math.abs(z) / 0.10));
      return packSkinWeights([[BONE_INDEX.Hips, 1 - k], [x >= 0 ? BONE_INDEX.LeftUpLeg : BONE_INDEX.RightUpLeg, k]]);
    };
    const part = new Part();
    const ys = [0.790, 0.790, 0.796, 0.820, 0.845, 0.870, 0.895, 0.912];
    const rows = ys.map((y, r) => ringAngles(36).map((a) => {
      const p = skirt(a, y), n = surfaceNormal(torsoSurf, a, 0.87);
      const q = r === 0 ? [p[0] - n[0] * 0.014, y + 0.010, p[2] - n[2] * 0.014] : p;
      return part.v(q, cloth(r < 3 ? cDark : cFabric, q));
    }));
    part.grid(rows, true);
    body.addPart(part, { skin, group: 'torso', crease: 62, orient: true });
  }
}

// ---------------------------------------------------------------------------
// Shared Kit
// ---------------------------------------------------------------------------
function buildBelt(gear, hw, pal, color) {
  addBand(gear, torsoSurf, { y: 0.906, h: 0.042, t: 0.0125, color, skin: skinTorso, group: 'torso', segs: 30 });
  addBox(hw, [0, 0.906, 0.1285], [0.026, 0.019, 0.0065], { color: pal.hardware, skin: rigidAt(skinTorso, [0, 0.906, 0.12]), group: 'torso', bevel: 0.004 });
  addBox(gear, [0, 0.906, 0.1345], [0.015, 0.010, 0.0035], { color: pal.trim, skin: rigidAt(skinTorso, [0, 0.906, 0.12]), group: 'torso', bevel: 0.002 });
  for (const deg of [42, 138, 222, 318]) {
    addPatch(gear, offsetSurface(torsoSurf, 0.0125), { a: deg * DEG, y: 0.906, w: 0.016, h: 0.050, t: 0.0035, bevel: 0.002, nu: 1, nv: 1, color: scaleRgb(hexToLinear(color), 0.82), skin: skinTorso, group: 'torso' });
  }
}

/** Open belt pouches that the carried grenades stand in (positions match CARRY_SOCKETS in fpsOperativeRig.ts). */
function buildGrenadePouches(gear, color) {
  for (const a of [40, 12, 140, 168]) {
    addPatch(gear, offsetSurface(torsoSurf, 0.004), { a: a * DEG, y: 0.926, w: 0.060, h: 0.062, t: 0.044, bevel: 0.011, nu: 2, nv: 1, color, skin: skinTorso, group: 'torso' });
  }
}

function buildCargoPocket(gear, side, pal, { y, h, w, color, flap }) {
  const skin = skinLegOf(side), group = side > 0 ? 'legL' : 'legR', a = side > 0 ? 4 * DEG : 176 * DEG;
  const surf = legSurf(side);
  addPatch(gear, surf, { a, y, w, h, t: 0.015, bevel: 0.008, color, skin, group, nu: 2, nv: 2, map: (u, v) => [0, 0, 0.004 * (1 - u * u) * (1 - v * v)] });
  addPatch(gear, offsetSurface(surf, 0.013), { a, y: y + h * 0.40, w: w * 1.04, h: h * 0.30, t: 0.0065, bevel: 0.0035, sink: 0.016, color: flap, skin, group, nu: 2, nv: 1, map: (u, v) => [0, v < 0 ? -0.008 * (1 - u * u) : 0, 0] });
}

/** A holstered sidearm: one shell, the pistol's slide and grip rising out of it. `frame` maps local (out, up, forward) to space. */
function buildHolster(gear, hw, pal, frame, skin, group) {
  const boxAt = (b, c, half, color, rot, map) => addBox(b, frame(c), half, { color, skin, group, bevel: 0.005, rot, map });
  boxAt(gear, [0.013, -0.010, 0.006], [0.0155, 0.072, 0.034], pal.trim, [0, 0, 0], (p) => [p[0], p[1], p[2] * (p[1] < 0 ? 0.74 : 1) + (p[1] < 0 ? 0.004 : 0)]);
  boxAt(gear, [0.027, 0.020, 0.004], [0.0035, 0.018, 0.026], '#2f3640', [0, 0, 0]);
  boxAt(hw, [0.013, 0.068, 0.010], [0.0105, 0.020, 0.030], '#59626d', [0, 0, 0]);
  boxAt(gear, [0.013, 0.083, -0.020], [0.0120, 0.030, 0.0165], '#1d2126', [0.42, 0, 0]);
}

/** A knee pad bends with the knee but leads it slightly toward the shin. */
const skinKneePad = (side) => (_x, y) => {
  const t = smoothstep(0.545, 0.385, y);
  return packSkinWeights([[side > 0 ? BONE_INDEX.LeftUpLeg : BONE_INDEX.RightUpLeg, 1 - t], [side > 0 ? BONE_INDEX.LeftLeg : BONE_INDEX.RightLeg, t]]);
};

function buildLegStrap(gear, side, y, color, h = 0.020) {
  addBand(gear, legSurf(side), { y, h, t: 0.005, bevel: 0.0025, color, skin: skinLegOf(side), group: side > 0 ? 'legL' : 'legR', segs: 20 });
}

// ---------------------------------------------------------------------------
// CT: plate carrier, comms, drop-leg holster, hard pads
// ---------------------------------------------------------------------------
function buildCtGear(gear, hw, pal) {
  const skin = skinTorso, group = 'torso', front = 90 * DEG, back = -90 * DEG;
  const rig = hexToLinear(pal.rig), pouch = hexToLinear(pal.pouch), web = hexToLinear(pal.webbing);
  buildBelt(gear, hw, pal, pal.trim);
  buildGrenadePouches(gear, scaleRgb(pouch, 0.82));

  // Front and back plate bags with cut-away shooter's corners
  const corners = (w) => (u, v) => [-Math.sign(u) * Math.abs(u) * w * smoothstep(0.30, 1, v) ** 1.4, 0, 0.005 * (1 - u * u) * (1 - v * v)];
  addPatch(gear, torsoSurf, { a: front, y: 1.172, w: 0.268, h: 0.272, t: 0.030, bevel: 0.012, nu: 6, nv: 5, color: rig, skin, group, map: corners(0.045), sink: 0.010 });
  addPatch(gear, torsoSurf, { a: back, y: 1.172, w: 0.262, h: 0.290, t: 0.030, bevel: 0.012, nu: 6, nv: 5, color: rig, skin, group, map: corners(0.045), sink: 0.010 });
  const frontFace = offsetSurface(torsoSurf, 0.0315), backFace = offsetSurface(torsoSurf, 0.0315);

  // Triple magazine placard: pouch, elastic, and the magazine itself standing out of the top
  for (const k of [-1, 0, 1]) {
    const a = torsoAngleAtX(k * 0.079, 1.085, false);
    addPatch(gear, frontFace, { a, y: 1.085, w: 0.070, h: 0.118, t: 0.025, bevel: 0.008, nu: 2, nv: 2, color: pouch, skin, group, map: (u, v) => [0, 0, 0.003 * (1 - u * u)] });
    const m = surfPoint(frontFace, a, 1.150, 0.0125), yaw = Math.atan2(m.n[0], m.n[2]);
    addBox(hw, m.p, [0.0265, 0.024, 0.0085], { color: '#2b3138', skin: rigidAt(skin, m.p), group, bevel: 0.003, rot: [0.02, yaw, 0] });
    addPatch(gear, offsetSurface(torsoSurf, 0.0575), { a, y: 1.120, w: 0.071, h: 0.016, t: 0.0035, bevel: 0.002, nu: 2, nv: 1, color: web, skin, group });
    // Elastic retention cords wrap over each magazine and meet the front pull tab.
    for (const side of [-1, 1]) {
      const cord = [[.022, .022, -.008], [.018, .027, .006], [.014, .023, .012],
        [.009, -.006, .016], [.006, -.027, .048]].map(([x, y, z]) => [
          m.p[0] + side * x * Math.cos(yaw) + z * Math.sin(yaw), m.p[1] + y,
          m.p[2] - side * x * Math.sin(yaw) + z * Math.cos(yaw),
        ]);
      addTube(gear, cord, .0028, { segs: 4, color: pal.trim, skin, group });
    }
    const tab = surfPoint(offsetSurface(torsoSurf, 0.059), a, 1.104);
    addBox(gear, tab.p, [0.0085, 0.020, 0.0035], { color: pal.webbing, skin: rigidAt(skin, tab.p), group, bevel: 0.002, rot: [0, yaw, 0] });
  }
  // Upper chest: webbing rows, admin pouch, name panel, radio press-to-talk
  for (const y of [1.272, 1.246]) addPatch(gear, frontFace, { a: front, y, w: 0.196 - (y - 1.246) * 1.0, h: 0.0145, t: 0.003, bevel: 0.0015, nu: 4, nv: 1, color: web, skin, group });
  addPatch(gear, frontFace, { a: 97 * DEG, y: 1.212, w: 0.125, h: 0.050, t: 0.014, bevel: 0.006, nu: 3, nv: 1, color: pouch, skin, group });
  addPatch(gear, offsetSurface(torsoSurf, 0.044), { a: 97 * DEG, y: 1.214, w: 0.080, h: 0.026, t: 0.003, bevel: 0.0015, nu: 2, nv: 1, color: pal.accent, skin, group, colorAt: (u, v, c) => (Math.abs(u) > 0.97 || Math.abs(v) > 0.97 ? scaleRgb(c, 0.45) : c) });
  const ptt = surfPoint(frontFace, 60 * DEG, 1.225, 0.008);
  addBox(gear, ptt.p, [0.016, 0.022, 0.009], { color: pal.trim, skin: rigidAt(skin, ptt.p), group, bevel: 0.004, rot: [0, Math.atan2(ptt.n[0], ptt.n[2]), 0] });

  // Padded shoulder straps with buckles
  for (const x of [0.100, -0.100]) {
    const path = shoulderPath(x, 1.268, 1.270, 7, (k) => (k < 0.12 || k > 0.88 ? 0.026 : 0.004 + 0.010 * Math.abs(k - 0.5)), (k) => ({ w: 0.056 + 0.018 * bump(k, 0.5, 0.36), t: 0.014 + 0.007 * bump(k, 0.5, 0.36) }));
    addStrap(gear, path, { w: 0.056, t: 0.014, color: rig, skin, group });
    const bk = surfPoint(torsoSurf, torsoAngleAtX(x, 1.288, false), 1.288, 0.036);
    addBox(hw, bk.p, [0.0235, 0.0125, 0.005], { color: '#3c444e', skin: rigidAt(skin, bk.p), group, bevel: 0.003, rot: [-0.30, Math.atan2(bk.n[0], bk.n[2]), 0] });
  }

  for (const side of [1, -1]) {
    const a = side > 0 ? 0 : 180 * DEG;
    // Cummerbund with three webbing rows
    addPatch(gear, torsoSurf, { a, y: 1.108, w: 0.215, h: 0.142, t: 0.016, bevel: 0.006, nu: 4, nv: 1, color: scaleRgb(rig, 0.92), skin, group });
    for (const y of [1.150, 1.110, 1.070]) addPatch(gear, offsetSurface(torsoSurf, 0.0155), { a, y, w: 0.190, h: 0.015, t: 0.003, bevel: 0.0015, nu: 3, nv: 1, color: web, skin, group });
    // Elbow pad
    const armGroup = side > 0 ? 'armL' : 'armR';
    addPatch(gear, armSurf(side, () => 0), { a: back, y: 1.062, w: 0.074, h: 0.112, t: 0.012, bevel: 0.007, nu: 2, nv: 3, color: pal.trim, skin: skinArmOf(side), group: armGroup, map: (u, v) => [-u * 0.012 * v * v, 0, 0.004 * (1 - u * u) * (1 - v * v)] });
    for (const y of [1.122, 0.996]) addBand(gear, armSurf(side, () => 0), { y, h: 0.018, t: 0.0042, bevel: 0.002, color: pal.trim, skin: skinArmOf(side), group: armGroup, segs: 16 });
    // Trousers: cargo pocket, knee pad with cap and straps
    const legGroup = side > 0 ? 'legL' : 'legR', leg = legSurf(side);
    buildCargoPocket(gear, side, pal, { y: side > 0 ? 0.625 : 0.560, h: side > 0 ? 0.135 : 0.100, w: 0.118, color: scaleRgb(hexToLinear(pal.trousers), 1.14), flap: scaleRgb(hexToLinear(pal.trousers), 0.95) });
    addPatch(gear, leg, { a: front, y: 0.452, w: 0.122, h: 0.150, t: 0.020, bevel: 0.010, nu: 4, nv: 3, color: pal.trim, skin: skinKneePad(side), group: legGroup, map: (u, v) => [-u * 0.016 * v * v, -v * 0.010 * u * u, 0.006 * (1 - u * u) * (1 - v * v)] });
    addPatch(gear, offsetSurface(leg, 0.021), { a: front, y: 0.456, w: 0.078, h: 0.096, t: 0.0135, bevel: 0.007, sink: 0.012, nu: 4, nv: 3, color: '#3d4856', skin: skinKneePad(side), group: legGroup, map: (u, v) => [-u * 0.010 * v * v, 0, 0.004 * (1 - u * u) * (1 - v * v)] });
    for (const y of [0.496, 0.392]) buildLegStrap(gear, side, y, pal.trim, 0.018);
  }

  // Back: hydration carrier, webbing, drag handle, morale patch, chem-lights, drink tube, radio with whip antenna & comms cable
  addPatch(gear, backFace, { a: back, y: 1.168, w: 0.168, h: 0.238, t: 0.034, bevel: 0.016, nu: 3, nv: 4, color: pouch, skin, group, map: (u, v) => [-u * 0.014 * smoothstep(0.35, 1, v), 0, 0.008 * (1 - u * u) * (1 - v * v)] });
  for (const y of [1.222, 1.180, 1.138]) addPatch(gear, offsetSurface(torsoSurf, 0.0705), { a: back, y, w: 0.122, h: 0.014, t: 0.004, bevel: 0.0015, nu: 3, nv: 1, color: web, skin, group });
  // Rear callsign patch & twin chem-lights on hydration pack
  addPatch(gear, offsetSurface(torsoSurf, .071), { a: back, y: 1.258, w: .100, h: .041,
    t: .0035, bevel: .0015, nu: 4, nv: 2, color: pal.helmetTrim, skin, group });
  for (const x of [-.025, 0, .025]) {
    addPatch(gear, offsetSurface(torsoSurf, .0745), { a: torsoAngleAtX(x, 1.258, true),
      y: 1.258, w: .015, h: .024, t: .0018, nu: 1, nv: 2, color: pal.accent,
      skin, group, map: (_u, v) => [.004 * v, 0, 0] });
  }
  for (const [cx, col] of [[0.056, '#4fa36b'], [0.072, '#3d8fa8']]) {
    const cl = surfPoint(offsetSurface(torsoSurf, 0.070), torsoAngleAtX(cx, 1.158, true), 1.158, 0.006);
    addTube(hw, [vec3Add(cl.p, [0, -0.044, 0]), vec3Add(cl.p, [0, 0.044, 0])], 0.0048, { segs: 5, color: col, skin: rigidAt(skin, cl.p), group });
  }
  // Hydration tube routed from pack top over the right shoulder strap to the chest
  addTube(gear, [[-0.045, 1.286, -0.156], [-0.078, 1.335, -0.132], [-0.102, 1.372, -0.042], [-0.104, 1.348, 0.056], [-0.096, 1.275, 0.128]], 0.0068, { segs: 6, color: '#262d35', skin, group });
  addTube(gear, [[-0.030, 1.300, -0.128], [-0.026, 1.322, -0.140], [0, 1.331, -0.144], [0.026, 1.322, -0.140], [0.030, 1.300, -0.128]], 0.007, { segs: 6, color: pal.webbing, skin, group });
  const radio = surfPoint(offsetSurface(torsoSurf, 0.016), -38 * DEG, 1.140, 0.020), radioSkin = rigidAt(skin, [0.13, 1.16, -0.1]);
  const radioYaw = Math.atan2(radio.n[0], radio.n[2]);
  addBox(gear, radio.p, [0.032, 0.060, 0.021], { color: pal.pouch, skin: radioSkin, group, bevel: 0.008, rot: [0, radioYaw, 0] });
  addBox(gear, vec3Add(radio.p, [0, 0.066, 0]), [0.024, 0.016, 0.014], { color: pal.trim, skin: radioSkin, group, bevel: 0.004, rot: [0, radioYaw, 0] });
  addTube(gear, [0, 0.05, 0.11, 0.17, 0.215].map((d) => vec3Add(radio.p, [0.014 + d * 0.10, 0.074 + d, -d * 0.16])), [0.0058, 0.0046, 0.0040, 0.0036, 0.0032], { segs: 5, color: pal.trim, skin: radioSkin, group });
  // Comms cable running from radio up into left shoulder strap
  addTube(gear, [vec3Add(radio.p, [-0.014, 0.072, 0.002]), [0.122, 1.258, -0.108], [0.110, 1.335, -0.068], [0.102, 1.356, 0.018]], 0.0042, { segs: 5, color: '#1b2026', skin, group });
  const util = surfPoint(offsetSurface(torsoSurf, 0.016), 218 * DEG, 1.112, 0.018);
  addBox(gear, util.p, [0.040, 0.048, 0.019], { color: pal.pouch, skin: rigidAt(skin, util.p), group, bevel: 0.008, rot: [0, Math.atan2(util.n[0], util.n[2]), 0] });

  // Belt line: medical pouch, dump pouch, defuse kit, flex-cuff loop & carabiner
  const beltFace = offsetSurface(torsoSurf, 0.004);
  addPatch(gear, beltFace, { a: -8 * DEG, y: 0.868, w: 0.088, h: 0.098, t: 0.038, bevel: 0.012, nu: 2, nv: 2, color: pouch, skin, group, map: (u, v) => [-u * 0.004 * v * v, 0, 0.004 * (1 - u * u)] });
  addPatch(gear, offsetSurface(torsoSurf, 0.043), { a: -8 * DEG, y: 0.884, w: 0.030, h: 0.030, t: 0.0035, bevel: 0.0015, nu: 1, nv: 1, color: pal.secondaryAccent, skin, group });
  addPatch(gear, beltFace, { a: -68 * DEG, y: 0.862, w: 0.125, h: 0.112, t: 0.030, bevel: 0.012, nu: 3, nv: 2, color: scaleRgb(pouch, 0.9), skin, group });
  addPatch(gear, beltFace, { a: -122 * DEG, y: 0.866, w: 0.090, h: 0.104, t: 0.036, bevel: 0.010, nu: 2, nv: 2, color: rig, skin, group });
  addPatch(gear, offsetSurface(torsoSurf, 0.040), { a: -122 * DEG, y: 0.890, w: 0.094, h: 0.046, t: 0.006, bevel: 0.003, sink: 0.022, nu: 2, nv: 1, color: web, skin, group });
  // Carabiner clipped on rear-right belt & flex-cuff loop across rear center
  const biner = surfPoint(offsetSurface(torsoSurf, 0.016), -146 * DEG, 0.892, 0.014);
  addTube(hw, [[-0.012, 0.016, 0], [0.010, 0.016, 0], [0.013, -0.022, 0], [-0.010, -0.022, 0]].map((o) => vec3Add(biner.p, o)), 0.0038, { segs: 5, color: pal.hardware, skin: rigidAt(skin, biner.p), group, closed: true });
  addTube(gear, [[-0.045, 0.928, -0.118], [-0.018, 0.955, -0.132], [0.018, 0.955, -0.132], [0.045, 0.928, -0.118]], 0.0042, { segs: 5, color: '#cbd1d6', skin, group });

  // Drop-leg holster on one rigid platform
  const rleg = legSurf(-1), legSkin = skinLegOf(-1);
  addPatch(gear, rleg, { a: 178 * DEG, y: 0.705, w: 0.112, h: 0.150, t: 0.010, bevel: 0.005, nu: 3, nv: 3, color: pal.trim, skin: legSkin, group: 'legR', map: (u, v) => [-u * 0.014 * smoothstep(0, 1, v), 0, 0] });
  addPatch(gear, rleg, { a: 178 * DEG, y: 0.815, w: 0.034, h: 0.110, t: 0.008, bevel: 0.004, nu: 1, nv: 3, color: pal.trim, skin: skinTorsoLeg(-1), group: 'legR' });
  const h = surfPoint(rleg, 178 * DEG, 0.705, 0.011);
  buildHolster(gear, hw, pal, ([o, u, f]) => [h.p[0] - o, h.p[1] + u, h.p[2] + f], rigidAt(legSkin, [0, 0.69, 0]), 'legR');
  for (const y of [0.735, 0.668]) buildLegStrap(gear, -1, y, pal.trim, 0.020);

  // Left side of the carrier, clear of the gun: the black tanto in a sheath, handle up, and a tourniquet on the strap.
  const sheath = surfPoint(offsetSurface(torsoSurf, 0.031), 30 * DEG, 1.080, 0.010), sheathYaw = Math.atan2(sheath.n[0], sheath.n[2]), sheathSkin = rigidAt(skin, sheath.p);
  addBox(gear, sheath.p, [0.017, 0.064, 0.009], { color: '#22272c', skin: sheathSkin, group, bevel: 0.005, rot: [0, sheathYaw, 0] });
  addBox(gear, vec3Add(sheath.p, [0, 0.040, 0]), [0.019, 0.010, 0.011], { color: pal.webbing, skin: sheathSkin, group, bevel: 0.003, rot: [0, sheathYaw, 0] });
  addBox(hw, vec3Add(sheath.p, [0, 0.074, 0]), [0.024, 0.005, 0.009], { color: '#30363b', skin: sheathSkin, group, bevel: 0.002, rot: [0, sheathYaw, 0] });
  addBox(hw, vec3Add(sheath.p, [0, 0.104, 0]), [0.0105, 0.026, 0.0105], { color: '#1d2125', skin: sheathSkin, group, bevel: 0.004, rot: [0, sheathYaw, 0] });
  const tq = surfPoint(torsoSurf, torsoAngleAtX(0.100, 1.232, false), 1.232, 0.034), tqYaw = Math.atan2(tq.n[0], tq.n[2]), tqSkin = rigidAt(skin, tq.p);
  addBox(gear, tq.p, [0.024, 0.034, 0.013], { color: '#1b1e21', skin: tqSkin, group, bevel: 0.006, rot: [0, tqYaw, 0] });
  addBox(gear, vec3Add(tq.p, [0, -0.038, 0]), [0.012, 0.008, 0.006], { color: '#b8322c', skin: tqSkin, group, bevel: 0.002, rot: [0, tqYaw, 0] });
}
/** Straps that bridge belt and thigh. */
function skinTorsoLeg(side) {
  return (_x, y) => {
    const k = smoothstep(0.87, 0.76, y);
    return packSkinWeights([[BONE_INDEX.Hips, 1 - k], [side > 0 ? BONE_INDEX.LeftUpLeg : BONE_INDEX.RightUpLeg, k]]);
  };
}

// ---------------------------------------------------------------------------
// T: chest rig over a field jacket, scarf, satchel, rolled sleeves, soft pads
// ---------------------------------------------------------------------------
function buildTGear(gear, hw, pal) {
  const skin = skinTorso, group = 'torso', front = 90 * DEG, back = -90 * DEG;
  const rig = hexToLinear(pal.rig), pouch = hexToLinear(pal.pouch), web = hexToLinear(pal.webbing);
  buildBelt(gear, hw, pal, pal.webbing);
  buildGrenadePouches(gear, scaleRgb(pouch, 0.82));

  // Chest rig panel, four curved magazine pouches with flaps, two side pouches
  addPatch(gear, torsoSurf, { a: front, y: 1.108, w: 0.312, h: 0.178, t: 0.015, bevel: 0.006, nu: 8, nv: 3, color: rig, skin, group, sink: 0.008 });
  const face = offsetSurface(torsoSurf, 0.015);
  for (const x of [-0.111, -0.037, 0.037, 0.111]) {
    const a = torsoAngleAtX(x, 1.10, false);
    addPatch(gear, face, { a, y: 1.098, w: 0.065, h: 0.158, t: 0.028, bevel: 0.008, nu: 2, nv: 3, color: pouch, skin, group, map: (u, v) => [0, 0, 0.004 * (1 - u * u) + 0.004 * (1 - v)] });
    addPatch(gear, offsetSurface(torsoSurf, 0.0445), { a, y: 1.158, w: 0.067, h: 0.056, t: 0.007, bevel: 0.0035, sink: 0.022, nu: 2, nv: 2, color: rig, skin, group, map: (u, v) => [0, v < 0 ? -0.010 * (1 - u * u) : 0, 0] });
    // Folded leather keeper and a pressed seam across the canvas pocket.
    addPatch(gear, offsetSurface(torsoSurf, .050), { a, y: 1.112, w: .019, h: .073,
      t: .004, bevel: .002, nu: 3, nv: 4, color: '#895334', skin, group,
      map: (u, v) => [0, .005 * u * u, .002 * (1 - v)],
      colorAt: (u, v, c) => scaleRgb(c, Math.abs(u) > .72 ? .48 : 1.12) });
    addPatch(gear, offsetSurface(torsoSurf, .051), { a, y: 1.055, w: .056, h: .008,
      t: .003, nu: 4, nv: 1, color: web, skin, group, map: u => [0, .004 * u * u, .002 * (1 - u * u)] });
    const toggle = surfPoint(offsetSurface(torsoSurf, 0.054), a, 1.137);
    addBox(hw, toggle.p, [0.0075, 0.0045, 0.004], { color: pal.hardware, skin: rigidAt(skin, toggle.p), group, bevel: 0.002, rot: [0, Math.atan2(toggle.n[0], toggle.n[2]), 0] });
  }
  for (const side of [1, -1]) {
    const a = side > 0 ? 12 * DEG : 168 * DEG;
    addPatch(gear, offsetSurface(torsoSurf, 0.004), { a, y: 1.098, w: 0.082, h: 0.104, t: 0.030, bevel: 0.010, nu: 2, nv: 2, color: scaleRgb(pouch, 0.92), skin, group });
    addPatch(gear, offsetSurface(torsoSurf, 0.034), { a, y: 1.132, w: 0.086, h: 0.040, t: 0.006, bevel: 0.003, sink: 0.022, nu: 2, nv: 1, color: rig, skin, group });
    // Harness: over the shoulder, crossing between the blades to the far side of the rig
    const x = side * 0.104;
    const over = shoulderPath(x, 1.190, 1.318, 8, (k) => (k < 0.08 ? 0.014 : 0.004), (k) => ({ w: 0.034 + 0.012 * bump(k, 0.5, 0.3) }));
    const aBack = torsoAngleAtX(x, 1.318, true), aEnd = (side > 0 ? -160 : -20) * DEG;
    const start = side > 0 ? aBack : aBack < -Math.PI ? aBack + 2 * Math.PI : aBack;
    for (let i = 1; i <= 8; i++) over.push(surfPoint(torsoSurf, lerp(start, aEnd, i / 8), lerp(1.318, 1.085, i / 8), 0.004 + (side > 0 ? 0.0035 : 0), { w: 0.034 }));
    addStrap(gear, over, { w: 0.034, t: 0.0065, color: web, skin, group });
    const bk = surfPoint(torsoSurf, torsoAngleAtX(x, 1.236, false), 1.236, 0.0115);
    addBox(hw, bk.p, [0.0195, 0.0105, 0.004], { color: pal.hardware, skin: rigidAt(skin, bk.p), group, bevel: 0.0025, rot: [-0.12, Math.atan2(bk.n[0], bk.n[2]), 0] });
  }
  // Waist strap closing the rig across the back + compact weathered tactical day-pack with cinch straps & buckles
  addStrap(gear, range(8, -188, 14).map((d) => surfPoint(torsoSurf, d * DEG, 1.078, 0.002)), { w: 0.034, t: 0.006, color: web, skin, group });
  addPatch(gear, offsetSurface(torsoSurf, 0.006), { a: back, y: 1.175, w: 0.188, h: 0.218, t: 0.044, bevel: 0.018, nu: 4, nv: 4, color: scaleRgb(rig, 0.95), skin, group, map: (u, v) => [-u * 0.012 * smoothstep(0.25, 1, v), 0, 0.010 * (1 - u * u) * (1 - v * v)] });
  addPatch(gear, offsetSurface(torsoSurf, 0.050), { a: back, y: 1.242, w: 0.186, h: 0.088, t: 0.010, bevel: 0.005, sink: 0.026, nu: 4, nv: 2, color: pouch, skin, group, map: (u, v) => [0, v < 0 ? -0.010 * (1 - u * u) : 0, 0.004 * (1 - u * u)] });
  addPatch(gear, offsetSurface(torsoSurf, 0.052), { a: back, y: 1.116, w: 0.126, h: 0.072, t: 0.016, bevel: 0.007, nu: 3, nv: 2, color: scaleRgb(pouch, 0.88), skin, group });
  for (const dx of [-0.052, 0.052]) {
    const a = torsoAngleAtX(dx, 1.185, true);
    addPatch(gear, offsetSurface(torsoSurf, 0.060), { a, y: 1.182, w: 0.018, h: 0.184, t: 0.0045, bevel: 0.002, nu: 1, nv: 3, color: web, skin, group });
    const bk = surfPoint(offsetSurface(torsoSurf, 0.066), a, 1.196);
    addBox(hw, bk.p, [0.012, 0.009, 0.0045], { color: pal.hardware, skin: rigidAt(skin, bk.p), group, bevel: 0.002, rot: [0, Math.atan2(bk.n[0], bk.n[2]), 0] });
  }
  // Leather lash tab between the two straps, with two inset slots.
  addPatch(gear, offsetSurface(torsoSurf, .064), { a: back, y: 1.241, w: .054, h: .052,
    t: .004, bevel: .0015, nu: 6, nv: 4, color: '#b37948', skin, group,
    map: (u, v) => [-.022 * u * Math.abs(v), 0, 0] });
  for (const x of [-.007, .007]) {
    addPatch(gear, offsetSurface(torsoSurf, .068), { a: torsoAngleAtX(x, 1.241, true),
      y: 1.241, w: .005, h: .022, t: .0012, nu: 1, nv: 1, color: '#36251e', skin, group });
  }
  // Rolled bedroll / cordage under the pack & rear harness cross-ring
  addTube(gear, [[-0.082, 1.050, -0.140], [0, 1.046, -0.148], [0.082, 1.050, -0.140]], [0.020, 0.022, 0.020], { segs: 8, color: scaleRgb(hexToLinear(pal.trousers), 0.85), skin, group });
  // Stitched shoulder epaulets on the field jacket
  for (const side of [1, -1]) {
    const ep = shoulderPath(side * 0.135, 1.320, 1.332, 4, () => 0.006, () => ({ w: 0.032 }));
    addStrap(gear, ep, { w: 0.032, t: 0.0045, color: pal.fabricDark, skin, group });
  }
  // Tactical field watch on the left forearm above the cloth wrap
  addBand(gear, armSurf(1, () => 0), { y: 0.916, h: 0.018, t: 0.0042, bevel: 0.002, color: pal.trim, skin: skinArmOf(1), group: 'armL', segs: 14 });
  const watchP = surfPoint(armSurf(1, () => 0), 15 * DEG, 0.916, 0.006);
  addBox(hw, watchP.p, [0.008, 0.014, 0.014], { color: '#3b4249', skin: rigidAt(skinArmOf(1), watchP.p), group: 'armL', bevel: 0.003 });

  // Satchel on the left-rear hip
  const beltFace = offsetSurface(torsoSurf, 0.006);
  addPatch(gear, beltFace, { a: -52 * DEG, y: 0.872, w: 0.170, h: 0.146, t: 0.062, bevel: 0.018, nu: 4, nv: 3, color: pouch, skin, group, map: (u, v) => [-u * 0.006 * v * v, 0, 0.006 * (1 - u * u)] });
  addPatch(gear, offsetSurface(torsoSurf, 0.067), { a: -52 * DEG, y: 0.912, w: 0.178, h: 0.086, t: 0.0085, bevel: 0.004, sink: 0.030, nu: 4, nv: 2, color: rig, skin, group, map: (u, v) => [0, v < 0 ? -0.010 * (1 - u * u) : 0, 0] });
  for (const d of [-66, -38]) {
    const s = surfPoint(offsetSurface(torsoSurf, 0.0785), d * DEG, 0.888), yaw = Math.atan2(s.n[0], s.n[2]);
    addBox(gear, s.p, [0.0095, 0.044, 0.003], { color: pal.webbing, skin: rigidAt(skin, s.p), group, bevel: 0.0015, rot: [0, yaw, 0] });
    addBox(hw, vec3Add(s.p, [s.n[0] * 0.002, -0.012, s.n[2] * 0.002]), [0.0115, 0.0075, 0.004], { color: pal.hardware, skin: rigidAt(skin, s.p), group, bevel: 0.002, rot: [0, yaw, 0] });
  }
  addPatch(gear, beltFace, { a: -112 * DEG, y: 0.880, w: 0.085, h: 0.088, t: 0.032, bevel: 0.012, nu: 2, nv: 2, color: scaleRgb(pouch, 0.88), skin, group });

  // Belt holster on the right hip, sheath knife on the left
  const hip = surfPoint(torsoSurf, 183 * DEG, 0.858, 0.020);
  buildHolster(gear, hw, pal, ([o, u, f]) => [hip.p[0] - o, hip.p[1] + u, hip.p[2] + f], rigidAt(skin, [-0.14, 0.885, 0]), group);
  addBox(gear, [0.196, 0.846, -0.020], [0.009, 0.072, 0.017], { color: '#3a2c20', skin: rigidAt(skin, [0.14, 0.885, 0.05]), group, bevel: 0.005, rot: [0.10, 0, 0.04], map: (p) => [p[0], p[1], p[2] * (p[1] < 0 ? 0.7 : 1)] });
  addBox(hw, [0.192, 0.944, -0.011], [0.0085, 0.026, 0.0115], { color: '#5d4630', skin: rigidAt(skin, [0.14, 0.885, 0.0]), group, bevel: 0.005, rot: [0.10, 0, 0.04] });

  for (const side of [1, -1]) {
    const armGroup = side > 0 ? 'armL' : 'armR', arm = armSurf(side, () => 0);
    // Rolled cuff in two turns
    for (const [y, h, t] of [[1.092, 0.032, 0.0085], [1.066, 0.030, 0.0115]]) {
      addBand(gear, arm, { y: (a) => y + 0.004 * Math.sin(a * 2 + y * 50), h, t, bevel: 0.006, color: scaleRgb(hexToLinear(pal.fabric), y > 1.08 ? 0.92 : 1.02), skin: skinArmOf(side), group: armGroup, segs: 18 });
    }
    // Contrast piping and buttons finish the rolled placket.
    const outside = side > 0 ? 0 : Math.PI;
    addPatch(gear, offsetSurface(arm, .009), { a: outside, y: 1.121, w: .029, h: .104,
      t: .004, bevel: .0015, nu: 3, nv: 5, skin: skinArmOf(side), group: armGroup,
      color: pal.fabricDark, map: (u, v) => [0, .011 * Math.abs(u), .004 * (1 - v) * .5] });
    const stud = surfPoint(arm, outside, 1.146, .014);
    addLathe(hw, stud.p, stud.n, [[.008, -.003], [.008, .002], [.005, .003], [.003, .002]],
      { segs: 10, color: '#b18a51', skin: skinArmOf(side), group: armGroup });
    // Wrist wrap turns
    for (const y of [0.893, 0.876]) addBand(gear, arm, { y: (a) => y + 0.003 * Math.sin(a + y * 300), h: 0.019, t: 0.0040, bevel: 0.002, color: pal.secondaryAccent, skin: skinArmOf(side), group: armGroup, segs: 14 });

    const legGroup = side > 0 ? 'legL' : 'legR', leg = legSurf(side);
    buildCargoPocket(gear, side, pal, { y: 0.618, h: 0.140, w: 0.124, color: scaleRgb(hexToLinear(pal.trousers), 1.10), flap: scaleRgb(hexToLinear(pal.trousers), 0.88) });
    addPatch(gear, leg, { a: front, y: 0.452, w: 0.112, h: 0.134, t: 0.018, bevel: 0.009, nu: 3, nv: 3, color: pal.rig, skin: skinKneePad(side), group: legGroup, map: (u, v) => [-u * 0.016 * v * v, -v * 0.012 * u * u, 0.006 * (1 - u * u) * (1 - v * v)] });
    buildLegStrap(gear, side, 0.398, pal.webbing, 0.020);
  }
  // Crimson armband on the left sleeve
  addBand(gear, armSurf(1, () => 0), { y: (a) => 1.212 + 0.004 * Math.sin(a), h: 0.054, t: 0.0055, bevel: 0.003, color: pal.accent, skin: skinArmOf(1), group: 'armL', segs: 18 });
  addBox(gear, [0.286, 1.212, -0.006], [0.007, 0.014, 0.010], { color: scaleRgb(hexToLinear(pal.accent), 0.82), skin: rigidAt(skinArmOf(1), [0.28, 1.21, 0]), group: 'armL', bevel: 0.004, rot: [0.2, 0, 0.3] });
  for (const z of [-0.016, 0.004]) addBox(gear, [0.290, 1.184, z - 0.004], [0.0035, 0.024, 0.008], { color: pal.accent, skin: rigidAt(skinArmOf(1), [0.28, 1.21, 0]), group: 'armL', bevel: 0.002, rot: [z * 12, 0, 0.12] });

  // Hood folded down behind the neck
  addTube(gear, range(8, 172, 10).map((d) => {
    const a = -d * DEG, p = torsoSurf(a, 1.364), n = surfaceNormal(torsoSurf, a, 1.364), mid = Math.sin(d * DEG);
    return [p[0] + n[0] * 0.010, p[1] + 0.006 + 0.020 * mid, p[2] + n[2] * 0.010 - 0.016 * mid];
  }), range(8, 172, 10).map((d) => 0.010 + 0.025 * Math.sin(d * DEG) ** 0.8 + 0.003 * Math.sin(d * 0.21)), { segs: 9, color: hexToLinear(pal.fabricDark), colorAt: (k, c) => cloth(scaleRgb(c, 0.92 + 0.16 * Math.sin(k * 40) ** 2), [k * 3, 0, 0]), skin: skinTorso, group, flat: 0.64, crease: 85 });
  // A radio clipped to the left harness strap, a canteen on the right rear of the belt and a cloth tied round the right thigh.
  const radio = surfPoint(torsoSurf, torsoAngleAtX(0.104, 1.205, false), 1.205, 0.026), radioYaw = Math.atan2(radio.n[0], radio.n[2]), radioSkin = rigidAt(skin, radio.p);
  addBox(gear, radio.p, [0.022, 0.046, 0.014], { color: '#2e3134', skin: radioSkin, group, bevel: 0.005, rot: [0, radioYaw, 0] });
  addBox(hw, vec3Add(radio.p, [radio.n[0] * 0.0145, 0.012, radio.n[2] * 0.0145]), [0.014, 0.012, 0.002], { color: '#4b5157', skin: radioSkin, group, bevel: 0.001, rot: [0, radioYaw, 0] });
  addTube(hw, [vec3Add(radio.p, [-0.012, 0.046, 0]), vec3Add(radio.p, [-0.013, 0.094, -0.004])], [0.0050, 0.0036], { segs: 6, color: '#1e2124', skin: radioSkin, group });
  const canteen = surfPoint(offsetSurface(torsoSurf, 0.006), -148 * DEG, 0.872, 0.040), canteenSkin = rigidAt(skin, canteen.p);
  addLathe(gear, vec3Add(canteen.p, [0, -0.066, 0]), [0, 1, 0], [[0.030, 0], [0.040, 0.010], [0.042, 0.050], [0.041, 0.100], [0.030, 0.124], [0.013, 0.130], [0.013, 0.142]], { segs: 12, color: '#5a5b3d', skin: canteenSkin, group, squash: 0.62 });
  addLathe(hw, vec3Add(canteen.p, [0, 0.074, 0]), [0, 1, 0], [[0.016, 0], [0.016, 0.014], [0.011, 0.018]], { segs: 10, color: '#2b2d2f', skin: canteenSkin, group });
  addBand(gear, legSurf(-1), { y: (a) => 0.700 + 0.006 * Math.sin(a * 2), h: 0.030, t: 0.0050, bevel: 0.003, color: '#6b5a3c', skin: skinLegOf(-1), group: 'legR', segs: 16 });
  addTube(gear, [[-0.172, 0.704, 0.040], [-0.190, 0.676, 0.052], [-0.196, 0.640, 0.058]], [0.0060, 0.0052, 0.0040], { segs: 5, color: '#6b5a3c', skin: rigidAt(skinLegOf(-1), [-0.17, 0.70, 0.04]), group: 'legR', flat: 0.4 });
}

// ---------------------------------------------------------------------------
// Headgear
// ---------------------------------------------------------------------------
/** Domed shell: s = 0 at the rim, 1 at the crown. */
function domeSurface({ cy, ry, rx, rzFront, rzBack, cz, rim, shape = 0.92, lump }) {
  return (a, s) => {
    const sn = Math.sin(a), phi0 = Math.asin(clamp((rim(a) - cy) / ry, -0.95, 0.95));
    const phi = lerp(phi0, Math.PI * 0.5, clamp(s, -0.2, 1));
    const r = Math.pow(Math.max(0, Math.cos(phi)), shape), l = lump ? lump(a, s) : 0;
    return [Math.cos(a) * (rx * r + l * r), cy + ry * Math.sin(phi), cz + sn * ((sn > 0 ? rzFront : rzBack) * r + l * r)];
  };
}
function addDome(b, surf, { segs, rows, color, colorAt, skin, group, lip = 0.010 }) {
  const part = new Part();
  const col = hexToLinear(color);
  const c = (a, s) => (colorAt ? colorAt(a, s, col) : col);
  const ring = (f) => ringAngles(segs).map(f);
  const inner = ring((a) => { const p = surf(a, 0), n = surfaceNormal(surf, a, 0.02, 0.02); return part.v([p[0] - n[0] * lip, p[1] + 0.012, p[2] - n[2] * lip], scaleRgb(c(a, 0), 0.5)); });
  const under = ring((a) => { const p = surf(a, 0), n = surfaceNormal(surf, a, 0.02, 0.02); return part.v([p[0] - n[0] * lip, p[1], p[2] - n[2] * lip], scaleRgb(c(a, 0), 0.6)); });
  const body = range(0, 1, rows).map((s) => ring((a) => part.v(surf(a, s), c(a, s))));
  part.grid([inner, under, ...body], true);
  b.addPart(part, { skin, group, crease: 58 });
}

function buildCtHeadgear(head, hw, pal) {
  const skin = rigidTo('Head'), group = 'torso', front = 90 * DEG;
  // Neck gaiter: two soft rolls under the jaw
  const gaiter = (a, y) => {
    const base = y > 1.425 ? headSurf(a, y) : torsoSurf(a, y);
    const k = bump(y, 1.405, 0.06), n = [Math.cos(a), 0, Math.sin(a)];
    const d = 0.004 + 0.010 * k + 0.0045 * k * Math.sin(y * 210 + 1.3 * Math.sin(a * 2));
    return [base[0] + n[0] * d, y, base[2] + n[2] * d];
  };
  addSkinSurface(head, gaiter, range(1.358, 1.452, 7), 22, (a, _y, p) => cloth(hexToLinear(pal.balaclava), p), { skin: skinHead, group, crease: 80 });

  // High-cut helmet: a brow line, raised ear cuts and a low nape
  const rim = (a) => { const s = Math.sin(a); return 1.602 + 0.006 * bump(Math.abs(Math.cos(a)), 0.95, 0.35) - 0.062 * smoothstep(0.22, 0.80, -s); };
  const shell = domeSurface({ cy: 1.576, ry: 0.142, rx: 0.1145, rzFront: 0.128, rzBack: 0.126, cz: -0.004, rim, shape: 0.86 });
  addDome(head, shell, { segs: 26, rows: 7, color: pal.helmet, skin, group, lip: 0.011, colorAt: (a, s, c) => cloth(c, shell(a, s), 0.08) });
  // Edge trim and brow lip
  addTube(head, ringAngles(26).map((a) => { const p = shell(a, 0); return [p[0] * 1.004, p[1] + 0.002, p[2] + (Math.sin(a) > 0 ? 0.0015 : -0.0005)]; }), 0.0062, { segs: 5, color: pal.helmetTrim, skin, group, closed: true });
  // Cover seams, top and side velcro, rails, night-vision shroud
  const ev = 0.02;
  for (const a of [90, -90]) addPatch(head, shell, { a: a * DEG, y: 0.46, w: 0.010, h: 0.150, t: 0.0026, bevel: 0.0012, nu: 1, nv: 5, color: pal.helmetTrim, skin, group, ev });
  for (const side of [1, -1]) {
    const a = side > 0 ? 0 : 180 * DEG;
    addPatch(head, shell, { a: a - side * 4 * DEG, y: 0.44, w: 0.086, h: 0.046, t: 0.0034, bevel: 0.0015, nu: 3, nv: 2, color: '#5d6b4c', skin, group, ev });
    addPatch(hw, shell, { a: a + side * 6 * DEG, y: 0.155, w: 0.118, h: 0.024, t: 0.0095, bevel: 0.004, nu: 4, nv: 1, color: '#39434e', skin, group, ev });
    for (const d of [-16, 0, 16]) addPatch(hw, offsetSurface(shell, 0.009, ev), { a: a + side * 6 * DEG + d * DEG, y: 0.155, w: 0.010, h: 0.016, t: 0.0032, bevel: 0.0015, nu: 1, nv: 1, color: '#596674', skin, group, ev, sink: 0.002 });
    // Headset: padded cup, dished shell, strap arm
    const o = [side * 0.089, 1.550, -0.004], ax = [side, 0.03, 0.04];
    addLathe(head, o, ax, [[0.030, -0.004], [0.039, 0.002], [0.039, 0.012], [0.033, 0.016]], { segs: 14, squash: 0.84, color: '#14181d', skin, group });
    addLathe(head, o, ax, [[0.030, 0.015], [0.0345, 0.018], [0.0345, 0.027], [0.029, 0.034], [0.016, 0.0355], [0.014, 0.034]], { segs: 14, squash: 0.84, color: '#46553f', skin, group });
    addBox(hw, [side * 0.1225, 1.592, -0.004], [0.004, 0.020, 0.007], { color: '#39434e', skin, group, bevel: 0.002, rot: [0, 0, side * 0.12] });
    // Chin strap
    addStrap(head, [[8, 1.598], [10, 1.560], [20, 1.505], [40, 1.458], [62, 1.440]].map(([d, y]) => surfPoint(headSurf, side > 0 ? d * DEG : (180 - d) * DEG, y, 0.003)), { w: 0.015, t: 0.0035, color: pal.trim, skin, group });
  }
  const shroud = { a: front, skin, group, ev };
  addPatch(hw, shell, { ...shroud, y: 0.20, w: 0.058, h: 0.056, t: 0.0085, bevel: 0.004, nu: 2, nv: 2, color: '#39434e', map: (u, v) => [-u * 0.007 * smoothstep(0, 1, v), 0, 0] });
  addPatch(hw, offsetSurface(shell, 0.008, ev), { ...shroud, y: 0.205, w: 0.024, h: 0.030, t: 0.0045, bevel: 0.002, nu: 1, nv: 1, color: '#171b20' });
  // Helmet rear battery counterweight pack, crown IR strobe, NVG retention bungees & headset boom mic
  addBox(head, vec3Add(shell(-90 * DEG, 0.26), [0, 0.004, -0.008]), [0.034, 0.026, 0.013], { color: pal.helmetTrim, skin, group, bevel: 0.005, rot: [0.36, 0, 0] });
  addBox(hw, vec3Add(shell(-90 * DEG, 0.72), [0, 0.007, -0.003]), [0.017, 0.009, 0.024], { color: '#2b323a', skin, group, bevel: 0.003, rot: [-0.28, 0, 0] });
  for (const side of [1, -1]) {
    addTube(head, [
      vec3Add(shell(front - side * 14 * DEG, 0.20), [0, 0, 0.009]),
      vec3Add(shell(front - side * 48 * DEG, 0.19), [side * 0.005, 0, 0.005]),
      vec3Add(shell((side > 0 ? 6 : 174) * DEG, 0.16), [side * 0.008, 0, 0]),
    ], 0.0026, { segs: 4, color: '#1c2128', skin, group });
  }
  addTube(hw, [[0.104, 1.536, 0.010], [0.095, 1.500, 0.064], [0.060, 1.484, 0.104], [0.032, 1.480, 0.118]], [0.0034, 0.0032, 0.0032, 0.0052], { segs: 5, color: '#20262e', skin, group });

  const sky = hexToLinear('#aee3f1');
  // Single-lens ballistic goggles on a strap
  const eye = 1.5595;
  const goggle = (w, h) => (u, v) => [0, (v < 0 ? (h / 2) * 0.42 * bump(u, 0, 0.30) : 0) - v * (h / 2) * 0.30 * smoothstep(0.62, 1, Math.abs(u)), 0];
  addBand(head, faceForm, { y: (a) => 1.562 + 0.004 * Math.sin(a), h: 0.026, t: 0.0055, bevel: 0.0025, color: '#39434f', skin, group, segs: 22 });
  addPatch(head, faceForm, { a: front, y: eye, w: 0.172, h: 0.068, t: 0.0185, bevel: 0.008, nu: 8, nv: 3, color: pal.trim, skin, group, map: goggle(0.168, 0.068), sink: 0.010 });
  addPatch(hw, offsetSurface(faceForm, 0.0180), { a: front, y: eye, w: 0.154, h: 0.047, t: 0.0040, bevel: 0.0025, nu: 14, nv: 7, color: pal.lens, skin, group, map: goggle(0.154, 0.047), colorAt: (u, v, c) => lensTint(u, v, c, sky) });

  // Half-face respirator: sealed mask, exhale valve, twin filters
  addPatch(head, faceForm, { a: front, y: 1.484, w: 0.136, h: 0.098, t: 0.0155, bevel: 0.008, nu: 6, nv: 4, color: '#2b323b', skin, group, sink: 0.010, map: (u, v) => [-u * 0.066 * (0.46 * smoothstep(0.0, 1, v) + 0.20 * smoothstep(0, 1, -v)), 0, 0.020 * (1 - u * u) * (1 - v * v * 0.8)] });
  const valve = surfPoint(faceForm, front, 1.472, 0.030);
  addLathe(head, valve.p, [0, -0.22, 1], [[0.021, -0.012], [0.023, 0.000], [0.023, 0.008], [0.0185, 0.0125], [0.0085, 0.0125], [0.0075, 0.0105]], { segs: 14, color: '#39424d', skin, group });
  for (const side of [1, -1]) {
    const a = front - side * 47 * DEG, f = surfPoint(faceForm, a, 1.478, 0.010);
    const axis = [side * 0.80, -0.16, 0.58];
    addLathe(head, f.p, axis, [[0.0235, -0.010], [0.0245, 0.004], [0.0330, 0.007], [0.0345, 0.010], [0.0345, 0.016], [0.0320, 0.0175], [0.0320, 0.0205], [0.0345, 0.022], [0.0345, 0.028], [0.0310, 0.0315]], { segs: 13, color: '#4f5b41', skin, group, colorAt: (i, c) => (i < 3 ? hexToLinear('#262c34') : i === 5 || i === 6 ? scaleRgb(c, 0.55) : c) });
    addLathe(hw, vec3Add(f.p, vec3Norm(axis).map((v) => v * 0.0312)), axis, [[0.0235, 0], [0.0225, 0.0022], [0.006, 0.0026]], { segs: 14, color: '#2c333b', skin, group });
    // Grille ribs sit on the filter face in its own tilted frame.
    const normal = vec3Norm(axis), across = vec3Norm(vec3Cross([0, 1, 0], normal));
    const vertical = vec3Cross(normal, across);
    for (const height of [-.012, -.006, 0, .006, .012]) {
      const half = Math.sqrt(.021 ** 2 - height ** 2);
      const rib = [-half, half].map(offset => f.p.map((v, k) =>
        v + normal[k] * .0341 + vertical[k] * height + across[k] * offset));
      addTube(hw, rib, .00136, { segs: 5, color: '#697367', skin, group });
    }
    addStrap(head, range(40, -90, 9).map((d, i) => surfPoint(headSurf, side > 0 ? d * DEG : (180 - d) * DEG, lerp(1.490, 1.504, i / 9), 0.004)), { w: 0.015, t: 0.004, color: pal.trim, skin, group });
  }
}

function buildTHeadgear(head, hw, pal) {
  const skin = rigidTo('Head'), group = 'torso', front = 90 * DEG;
  // Knit cap with deeper vertical knit ribbing and a folded cuff, slouched at the back
  const rim = (a) => 1.589 - 0.030 * smoothstep(-0.1, 0.8, -Math.sin(a)) - 0.013 * Math.abs(Math.cos(a));
  const cap = domeSurface({ cy: 1.584, ry: 0.134, rx: 0.1005, rzFront: 0.1125, rzBack: 0.1175, cz: -0.004, rim, shape: 0.80, lump: (a, s) => 0.0018 * Math.cos(a * 16) * (1 - s * 0.7) + 0.0024 * Math.sin(a * 3 + s * 9) * s + 0.006 * Math.max(0, -Math.sin(a)) * bump(s, 0.45, 0.4) });
  addDome(head, cap, { segs: 32, rows: 8, color: pal.helmet, skin, group, lip: 0.006, colorAt: (a, s, c) => scaleRgb(c, (0.91 + 0.14 * (0.5 + 0.5 * Math.cos(a * 16))) * (1 - 0.07 * s)) });
  const ev = 0.02;
  addBand(head, cap, { y: (a) => 0.105 + 0.008 * Math.sin(a * 3), h: 0.235, t: 0.0082, bevel: 0.030, color: pal.helmetTrim, skin, group, segs: 32, ev });

  // Two raised welts frame the folded knit cuff.
  for (const v of [.025, .196]) {
    const seam = ringAngles(40).map(a => surfPoint(cap, a, v + .008 * Math.sin(a * 3), .008).p);
    addTube(head, seam, .0019, { segs: 5, color: pal.helmet, skin, group, closed: true });
  }
  // A folded watch cap with raised cable seams crossing the crown.
  for (const a of [0, 1, 2, 3]) {
    const rib = range(.22, .94, 5).map(v => surfPoint(cap, Math.PI * a / 2 + .18 * v, v, .0005).p);
    addTube(head, rib, .0019, { segs: 4, color: '#555653', skin, group, crease: 110 });
  }
  // Stitched leather tab follows the ribbed, folded cuff.
  addPatch(head, offsetSurface(cap, .008, ev), { a: 56 * DEG, y: .117, w: .042, h: .024,
    t: .003, bevel: .0015, nu: 4, nv: 3, color: '#a36d43', skin, group, ev,
    colorAt: (u, v, c) => scaleRgb(c, Math.abs(v) > .75 || Math.abs(u) > .8 ? .55 : 1) });

  // Scarf: one wrapped cloth from the collar up over the nose, in four uneven turns
  const red = hexToLinear(pal.shemagh), cream = hexToLinear(pal.shemaghAccent);
  const scarf = (a, v) => {
    const s = Math.sin(a), f = Math.max(0, s);
    const yb = 1.372 - 0.034 * smoothstep(0.1, 1, s) - 0.016 * smoothstep(0.2, 1, -s);
    const yt = 1.466 + 0.064 * smoothstep(0.12, 0.72, f) + 0.018 * smoothstep(0.2, 1, -s);
    const y = lerp(yb, yt, v);
    const h = faceForm(a, Math.max(1.424, y));
    const neck = [Math.cos(a) * lerp(0.112, 0.088, clamp01((y - 1.35) / 0.08)), y, 0.004 + s * lerp(0.108, 0.094, clamp01((y - 1.35) / 0.08))];
    const k = smoothstep(1.405, 1.455, y);
    const turn = v * 4 + 0.35 * Math.sin(a + 0.6) + 0.12 * Math.sin(a * 3);
    const roll = Math.abs(Math.sin(turn * Math.PI));
    const d = (0.009 + 0.013 * (1 - k)) * roll + 0.005 + 0.004 * noise3(Math.cos(a) * 4, v * 7, s * 4);
    return [lerp(neck[0], h[0], k) + Math.cos(a) * d, y, lerp(neck[2], h[2], k) + s * d];
  };
  const part = new Part(), segs = 40;
  const weave = (a, v) => {
    const column = Math.round(a * segs / (2 * Math.PI));
    const row = Math.round(v * 20);
    const on = (column + row) % 2 === 0;
    const border = row === 2 || row === 18;
    const diamond = (column + row) % 5 === 0 || (column - row) % 5 === 0;
    const turn = v * 4 + 0.35 * Math.sin(a + 0.6) + 0.12 * Math.sin(a * 3);
    const crease = 0.72 + 0.28 * Math.abs(Math.sin(turn * Math.PI));
    const thread = border ? .62 : diamond ? .19 : on ? .045 : 0;
    return scaleRgb(mixRgb(red, cream, thread), crease * (.94 + .12 * noise3(a * 5, v * 20, 2)));
  };
  const rowsV = range(0, 1, 20);
  const rows = rowsV.map((v) => ringAngles(segs).map((a) => part.v(scarf(a, v), weave(a, v))));
  const tuck = ringAngles(segs).map((a) => { const p = scarf(a, 1); return part.v([p[0] - Math.cos(a) * 0.016, p[1] - 0.004, p[2] - Math.sin(a) * 0.016], scaleRgb(red, 0.6)); });
  part.grid([...rows, tuck], true);
  head.addPart(part, { skin: skinHead, group, crease: 75 });

  // Bib of the scarf falling over the chest
  const bib = { a: 94 * DEG, skin: skinTorso, group };
  addPatch(head, torsoSurf, { ...bib, y: 1.283, w: 0.215, h: 0.150, t: 0.012, bevel: 0.005, nu: 16, nv: 12, color: red, sink: 0.002,
    map: (u, v) => [-u * 0.1075 * (1 - v) * 0.44 + 0.006 * Math.sin(v * 4), -0.012 * (1 - Math.abs(u)) * (1 - v), 0.012 * (0.5 + 0.5 * Math.sin(u * 8 + v * 2.2)) * (0.45 + 0.55 * (1 - v) / 2) + 0.012 * smoothstep(-0.2, 1, v)],
    colorAt: (u, v, c) => {
      const x = Math.round(u * 8), y = Math.round(v * 6);
      const diamond = (x + y) % 4 === 0 || (x - y) % 4 === 0;
      const thread = y === -5 || Math.abs(x) === 7 ? .62 : diamond ? .19 : .02;
      return scaleRgb(mixRgb(c, cream, thread), .78 + .22 * Math.sin(u * 8 + v * 2.2));
    } });

  const sky = hexToLinear('#f3ae6c');
  // Wraparound shades: one curved lens under a brow bar, temples to the ears
  const eye = 1.5555;
  const wrap = (h) => (u, v) => [0, (v < 0 ? (h / 2) * 0.55 * bump(u, 0, 0.22) : 0) - v * (h / 2) * 0.45 * smoothstep(0.5, 1, Math.abs(u)), 0];
  addPatch(hw, faceForm, { a: front, y: eye, w: 0.180, h: 0.034, t: 0.0125, bevel: 0.003, nu: 14, nv: 6, color: pal.lens, skin, group, map: wrap(0.034), sink: -0.006, colorAt: (u, v, c) => lensTint(u, v, c, sky) });
  addStrap(head, range(27, 153, 12).map((d) => surfPoint(faceForm, d * DEG, eye + 0.0170, 0.0060)), { w: 0.0085, t: 0.0090, color: pal.trim, skin, group });
  for (const side of [1, -1]) addStrap(head, range(30, -8, 4).map((d, i) => surfPoint(faceForm, side > 0 ? d * DEG : (180 - d) * DEG, lerp(eye + 0.0165, 1.552, i / 4), 0.005)), { w: 0.0085, t: 0.0045, color: pal.trim, skin, group });
}

// ---------------------------------------------------------------------------
// Forward Kinematics & Foot-Grounding Helper for Baked Animations
// ---------------------------------------------------------------------------
function evalSkeletonWorld(rotations, hipOffset) {
  const worldPos = new Array(BONES.length);
  const worldRot = new Array(BONES.length);
  for (let i = 0; i < BONES.length; i++) {
    const localT = i === BONE_INDEX.Hips
      ? vec3Add(BONE_LOCAL_POS[i], hipOffset)
      : BONE_LOCAL_POS[i];
    const localR = rotations[i] ?? quatIdentity();
    const p = BONES[i].parent;
    if (p < 0) {
      worldPos[i] = [...localT];
      worldRot[i] = [...localR];
    } else {
      worldPos[i] = vec3Add(worldPos[p], quatRotateVec(worldRot[p], localT));
      worldRot[i] = quatNormalize(quatMul(worldRot[p], localR));
    }
  }
  return { worldPos, worldRot };
}

function lowestBootSoleY(worldPos, worldRot) {
  let minY = Infinity;
  for (const footIdx of [BONE_INDEX.LeftFoot, BONE_INDEX.RightFoot]) {
    const fp = worldPos[footIdx];
    const fr = worldRot[footIdx];
    // Boot sole check points relative to Foot bone (ankle at y=0.09 -> sole at -0.09, heel z=-0.06, toe z=+0.15)
    for (const pt of [[0, -0.09, -0.055], [0, -0.09, 0.145]]) {
      const w = vec3Add(fp, quatRotateVec(fr, pt));
      if (w[1] < minY) minY = w[1];
    }
  }
  return minY;
}

// Helper to build pose map cleanly: boneName -> [rx, ry, rz] Euler in glTF RH space
function poseFromEulers(eulerMap, hipOffset = [0, 0, 0], groundFeet = true) {
  const rots = BONES.map((b) => {
    const e = eulerMap[b.name];
    return e ? quatFromEulerXYZ(e[0], e[1], e[2]) : quatIdentity();
  });
  let finalHip = [...hipOffset];
  if (groundFeet) {
    const fk = evalSkeletonWorld(rots, finalHip);
    const minY = lowestBootSoleY(fk.worldPos, fk.worldRot);
    // Keep lowest planted boot sole cleanly resting on y = 0.000
    finalHip[1] -= minY;
  }
  return { rots, hipOffset: finalHip };
}

const quatFromAxes = (x, y, z) => {
  // Rotation matrix with columns x, y, z.
  const m00 = x[0], m10 = x[1], m20 = x[2], m01 = y[0], m11 = y[1], m21 = y[2], m02 = z[0], m12 = z[1], m22 = z[2];
  const t = m00 + m11 + m22;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return quatNormalize([(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]); }
  if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; return quatNormalize([s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]); }
  if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; return quatNormalize([(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]); }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
  return quatNormalize([(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s]);
};
const quatUpForward = (up, forward) => {
  const y = vec3Norm(up), d = vec3Dot(forward, y);
  const z = vec3Norm([forward[0] - y[0] * d, forward[1] - y[1] * d, forward[2] - y[2] * d]);
  return quatFromAxes(vec3Cross(y, z), y, z);
};
const quatConj = (q) => [-q[0], -q[1], -q[2], q[3]];

/**
 * Plants both boots of a pose: feet are { x, z, yaw, pitch, lift } in glTF root space (x left, z forward, yaw turns
 * left). Legs are solved with their knees over the toes, and the pelvis sinks if a leg cannot reach.
 */
function plantFeet(pose, feet) {
  const L = [BONE_INDEX.LeftUpLeg, BONE_INDEX.LeftLeg, BONE_INDEX.LeftFoot], Rr = [BONE_INDEX.RightUpLeg, BONE_INDEX.RightLeg, BONE_INDEX.RightFoot];
  const ankles = feet.map((f) => {
    const [up, ahead] = gaitAnkleOffset(f.pitch);
    return [f.x + Math.sin(f.yaw) * ahead, GAIT_FOOT.ankle + up + f.lift, f.z + Math.cos(f.yaw) * ahead];
  });
  const thigh = 0.39, shin = 0.36, reach = (thigh + shin) * 0.996;
  let fk = evalSkeletonWorld(pose.rots, pose.hipOffset);
  let drop = 0;
  [L, Rr].forEach((leg, i) => {
    const h = fk.worldPos[leg[0]], a = ankles[i], across = Math.min(reach * 0.98, Math.hypot(h[0] - a[0], h[2] - a[2]));
    drop = Math.max(drop, h[1] - (a[1] + Math.sqrt(reach * reach - across * across)));
  });
  pose.hipOffset[1] -= Math.max(0, drop);
  fk = evalSkeletonWorld(pose.rots, pose.hipOffset);
  [L, Rr].forEach((leg, i) => {
    const hip = fk.worldPos[leg[0]], to = vec3Sub(ankles[i], hip);
    const d = clamp(Math.hypot(...to), 0.05, thigh + shin - 0.0015), dir = vec3Norm(to);
    const cosA = clamp((thigh * thigh + d * d - shin * shin) / (2 * thigh * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    const side = i === 0 ? 1 : -1, yaw = feet[i].yaw * 0.64 + side * 0.08;
    let pole = [Math.sin(yaw), 0, Math.cos(yaw)];
    const k = vec3Dot(pole, dir);
    pole = vec3Norm([pole[0] - dir[0] * k, pole[1] - dir[1] * k, pole[2] - dir[2] * k]);
    const knee = [0, 1, 2].map((n) => hip[n] + dir[n] * thigh * cosA + pole[n] * thigh * sinA);
    const ankle = [0, 1, 2].map((n) => hip[n] + dir[n] * d);
    const qThigh = quatUpForward(vec3Sub(hip, knee), pole), qShin = quatUpForward(vec3Sub(knee, ankle), pole);
    const qFoot = quatFromEulerXYZ(feet[i].pitch, feet[i].yaw, 0);
    pose.rots[leg[0]] = quatNormalize(quatMul(quatConj(fk.worldRot[BONE_INDEX.Hips]), qThigh));
    pose.rots[leg[1]] = quatNormalize(quatMul(quatConj(qThigh), qShin));
    pose.rots[leg[2]] = quatNormalize(quatMul(quatConj(qShin), qFoot));
  });
  return pose;
}

/** One frame of a travelling gait. `fwd`/`right` are the travel direction; `upper` adds the upper-body pose. */
function gaitFrame(u, { speed, crouch = 0, fwd = 1, right = 0, hipY = 0, lean = 0, yaw = -0.06 }, upper) {
  const p = operativeGaitParams(speed, crouch, fwd, right), pelvis = gaitPelvis(u, p, fwd);
  const pose = poseFromEulers({
    Hips: [pelvis.pitch * 0.45 + lean, yaw + pelvis.yaw, pelvis.roll],
    ...upper(pelvis, p),
  }, [pelvis.x, hipY + pelvis.y, 0], false);
  const feet = [0, 1].map((i) => {
    const phase = (u + i * 0.5) % 1, foot = gaitFootAlong(phase, p), side = i === 0 ? 1 : -1;
    return { x: side * p.width - right * foot.along, z: fwd * foot.along, yaw: side * 0.07, pitch: gaitFootPitch(phase, p), lift: foot.lift };
  });
  return plantFeet(pose, feet);
}

// Base tactical weapon-ready upper body pose (rifle two-handed combat stance in glTF RH)
// Remember in glTF RH: Left is +X, Right is -X, Front is +Z, Up is +Y.
// rotX < 0 raises hanging arm forward (+Z); for Left (+X), rotY < 0 turns +Z inward toward centerline (-X);
// for Right (-X), rotY > 0 turns +Z inward toward centerline (+X).
// When crouched, torso pitches forward ~0.42 rad, so shoulders counter-pitch upward by -crouch * 0.42 to stay level!
function readyArmsPose(breath = 0, crouch = 0) {
  const cPitch = -crouch * 0.42;
  return {
    LeftShoulder:      [ 0.04, -0.10,  0.02],
    LeftUpperArm:      [-0.64 + cPitch + breath * 0.015, -0.58,  0.10],
    LeftForearm:       [-0.94 - crouch * 0.04, -0.22,  0.08],
    LeftHand:          [ 0.08, -0.10,  0.04],
    RightShoulder:     [ 0.04,  0.08, -0.02],
    RightUpperArm:     [-0.54 + cPitch + breath * 0.015,  0.46, -0.14],
    RightForearm:      [-1.08 - crouch * 0.04,  0.18, -0.06],
    RightHand:         [ 0.12,  0.10, -0.04],
    RightWeaponSocket: [ 0.56,  0.00,  0.00], // aligns socket +Z forward along barrel
  };
}

// ---------------------------------------------------------------------------
// 15 Baked Skeletal Animation Clips (30 fps keyframes)
// ---------------------------------------------------------------------------
const FPS = 30;

function buildAllAnimationClips() {
  const clips = [];

  const bakeClip = (name, duration, loop, evalFrame) => {
    const frames = Math.max(2, Math.round(duration * FPS));
    const times = new Float32Array(frames + 1);
    for (let i = 0; i <= frames; i++) times[i] = (i / frames) * duration;

    const boneRotFrames = BONES.map(() => new Float32Array((frames + 1) * 4));
    const hipTransFrames = new Float32Array((frames + 1) * 3);
    const prevQ = BONES.map(() => null);

    for (let f = 0; f <= frames; f++) {
      // Exact periodic wrap on last frame for seamless loops
      const u = loop && f === frames ? 0 : f / frames;
      const t = u * duration;
      const { rots, hipOffset } = evalFrame(u, t, duration);

      const ht = vec3Add(BONE_LOCAL_POS[BONE_INDEX.Hips], hipOffset);
      hipTransFrames[f * 3] = ht[0];
      hipTransFrames[f * 3 + 1] = ht[1];
      hipTransFrames[f * 3 + 2] = ht[2];

      for (let bi = 0; bi < BONES.length; bi++) {
        let q = quatNormalize(rots[bi] ?? quatIdentity());
        // Hemisphere continuity: prevent 360-degree slerp flips
        if (prevQ[bi] && quatDot(prevQ[bi], q) < 0) {
          q = [-q[0], -q[1], -q[2], -q[3]];
        }
        prevQ[bi] = q;
        boneRotFrames[bi][f * 4] = q[0];
        boneRotFrames[bi][f * 4 + 1] = q[1];
        boneRotFrames[bi][f * 4 + 2] = q[2];
        boneRotFrames[bi][f * 4 + 3] = q[3];
      }
    }

    // Track only animated bones (non-identity rotation or Hips translation) for clean compact GLB
    const channels = [];
    channels.push({ boneIndex: BONE_INDEX.Hips, path: 'translation', values: hipTransFrames });
    for (let bi = 1; bi < BONES.length; bi++) {
      const arr = boneRotFrames[bi];
      let moved = false;
      for (let i = 0; i < arr.length; i += 4) {
        if (Math.abs(arr[i]) > 1e-5 || Math.abs(arr[i + 1]) > 1e-5 || Math.abs(arr[i + 2]) > 1e-5) {
          moved = true;
          break;
        }
      }
      if (moved) channels.push({ boneIndex: bi, path: 'rotation', values: arr });
    }
    clips.push({ name, duration, loop, frameCount: frames + 1, times, channels });
  };

  // Standing feet match the runtime's bladed stance (fpsOperativeGait.ts): left foot leading, right foot toed out.
  const stand = (crouch) => [
    { x: lerp(0.120, 0.135, crouch), z: lerp(0.075, 0.140, crouch), yaw: lerp(0.09, 0.13, crouch), pitch: 0, lift: 0 },
    { x: -lerp(0.130, 0.140, crouch), z: lerp(-0.085, -0.050, crouch), yaw: -lerp(0.28, 0.22, crouch), pitch: 0.24 * crouch, lift: 0 },
  ];
  // Shoulders counter-turn against the pelvis and the head stays level on the aim.
  const trunk = (lean, u, arms) => (pelvis) => ({
    ...arms,
    Spine:  [lean * 0.36 + pelvis.pitch * 0.18, -pelvis.yaw * 0.50, -pelvis.roll * 0.55],
    Spine1: [lean * 0.36 + pelvis.pitch * 0.18, 0.04 - pelvis.yaw * 0.55, -pelvis.roll * 0.40],
    Chest:  [lean * 0.28 + pelvis.pitch * 0.10, 0.06 - pelvis.yaw * 0.25, -pelvis.roll * 0.15],
    // The shoulder girdle follows the foot strike a fraction of a stride later.
    LeftShoulder:  [.04, -.10 + lean * .4 * Math.sin(ph(u) - .4), .02 + lean * .24 * Math.sin(ph(u) * 2 - .6)],
    RightShoulder: [.04,  .08 + lean * .4 * Math.sin(ph(u) - .4), -.02 - lean * .24 * Math.sin(ph(u) * 2 - .6)],
    Neck:   [-lean * 0.45 - pelvis.pitch * 0.40, -0.02 + pelvis.yaw * 0.10, 0.02 * pelvis.roll],
    Head:   [-lean * 0.50 - pelvis.pitch * 0.40, -0.03 + pelvis.yaw * 0.20, 0.06 * pelvis.roll],
  });
  const ph = (u) => u * Math.PI * 2;

  // A quicker inhale, slower release and delayed shoulder lift. Keep the loop seamless.
  const breathing = u => Math.sin(ph(u) + .23 * Math.sin(ph(u)));
  // 1. Idle (loop, 2.4 s) — tactical ready stance & breathing
  bakeClip('Idle', 2.4, true, (u) => {
    const breath = breathing(u), sway = Math.sin(ph(u) - 1.1);
    return plantFeet(poseFromEulers({
      Hips:   [0.02, -0.12, sway * 0.006],
      Spine:  [0.04 + breath * 0.008, 0.04, -sway * 0.004],
      Spine1: [0.03 + breath * 0.012, 0.05, 0],
      Chest:  [0.02 + breath * 0.012, 0.07, 0],
      Neck:   [-0.03, -0.02, 0],
      Head:   [-0.02 - breath * 0.024, -0.02 + sway * 0.009, 0],
      ...readyArmsPose(breathing(u - .055), 0),
    }, [sway * 0.007, -0.020 + breath * 0.003, 0.004], false), stand(0));
  });

  // 2–6. Travelling gaits: heel strike, flat foot, heel rise, toe-off and swing, from the shared gait.
  bakeClip('WalkForward', 1.0, true, (u) => gaitFrame(u, { speed: 1.65 }, trunk(0.05, u, readyArmsPose(Math.sin(ph(u) * 2) * 0.3, 0))));
  bakeClip('RunForward', 2 / 3, true, (u) => {
    const arms = readyArmsPose(0, 0), pump = Math.sin(ph(u)) * 0.07;
    arms.LeftUpperArm[0] += pump;
    arms.RightUpperArm[0] -= pump * 0.8;
    return gaitFrame(u, { speed: 4.1 }, trunk(0.10, u, arms));
  });
  bakeClip('WalkBack', 1.0, true, (u) => gaitFrame(u, { speed: 2.2, fwd: -1 }, trunk(0.05, u, readyArmsPose(Math.sin(ph(u) * 2) * 0.3, 0))));
  bakeClip('StrafeLeft', 0.8, true, (u) => gaitFrame(u, { speed: 2.5, fwd: 0, right: -1 }, trunk(0.05, u, readyArmsPose(0, 0))));
  bakeClip('StrafeRight', 0.8, true, (u) => gaitFrame(u, { speed: 2.5, fwd: 0, right: 1 }, trunk(0.05, u, readyArmsPose(0, 0))));

  // 7. CrouchIdle (loop, 2.0 s) — compact ~0.37 m head drop ready stance
  const crouchTrunk = (breath, yaw = 0) => ({
    Spine:  [0.14 + breath * 0.008, 0.04 - yaw * 0.5, 0],
    Spine1: [0.14 + breath * 0.010, 0.05 - yaw * 0.5, 0],
    Chest:  [0.10 + breath * 0.010, 0.06, 0],
    Neck:   [-0.22, -0.02, 0],
    Head:   [-0.26 - breath * 0.008, -0.03, 0],
    ...readyArmsPose(breath, 1),
  });
  bakeClip('CrouchIdle', 2.0, true, (u) => {
    const breath = breathing(u);
    return plantFeet(poseFromEulers({ Hips: [0.16, -0.10, 0], ...crouchTrunk(breath) }, [0, -0.372 + breath * 0.004, 0], false), stand(1));
  });

  // 8. CrouchWalk (loop, 0.9 s) — low steps under a level head (~0.37 m head drop)
  bakeClip('CrouchWalk', 0.9, true, (u) => gaitFrame(u, { speed: 1.55, crouch: 1, hipY: -0.358, lean: 0.14 }, (pelvis) => crouchTrunk(Math.sin(ph(u) * 2) * 0.3, pelvis.yaw)));

  // 9. Jump (non-loop, 0.8 s) — takeoff crouch, airborne knee tuck, landing prep
  bakeClip('Jump', 0.8, false, (u) => {
    const takeoff = u < 0.16 ? Math.sin((u / 0.16) * Math.PI) : 0;
    // The root already follows the simulated arc. Coil the legs under the
    // pelvis, then reach with the leading foot before weight transfers.
    const air = smoothstep(.10, .43, u) * (1 - smoothstep(.50, .83, u));
    const lift = smoothstep(.10, .31, u) * (1 - smoothstep(.38, .65, u));
    const reach = smoothstep(.43, .69, u) * (1 - smoothstep(.70, .87, u));
    const land = u > .80 ? Math.sin(((u - .80) / .20) * Math.PI) : 0;
    const arms = readyArmsPose(0, 0);
    arms.LeftUpperArm[0] -= air * 0.16;
    arms.RightUpperArm[0] -= air * 0.14;
    arms.LeftUpperArm[2] += air * 0.14;
    arms.RightUpperArm[2] -= air * 0.14;
    return poseFromEulers({
      Hips:       [ 0.08 * takeoff + 0.06 * air + 0.12 * land, -0.08, 0],
      Spine:      [ 0.06 * takeoff + 0.04 * air + 0.10 * land,  0.04, 0],
      Spine1:     [ 0.06 * takeoff + 0.04 * air + 0.08 * land,  0.04, 0],
      Chest:      [ 0.04 * takeoff + 0.02 * air + 0.06 * land,  0.04, 0],
      Neck:       [-0.06 * air - 0.10 * land, 0, 0],
      Head:       [-0.06 * air - 0.10 * land, 0, 0],
      LeftUpLeg:  [-0.36 * takeoff - .69 * air - .18 * lift - .23 * reach - .52 * land, 0.06,  0.06],
      LeftLeg:    [ 0.68 * takeoff + 1.08 * air + .15 * lift + .21 * reach + .96 * land, 0, 0],
      LeftFoot:   [-0.30 * takeoff + .08 * air - .12 * reach - .42 * land, 0, -0.04],
      RightUpLeg: [-0.30 * takeoff - .52 * air + .14 * lift - .12 * reach - .46 * land, -0.06, -0.06],
      RightLeg:   [ 0.62 * takeoff + 1.08 * air + .16 * lift + .38 * reach + .90 * land, 0, 0],
      RightFoot:  [-0.28 * takeoff + .12 * air + .14 * lift - .16 * reach - .40 * land, 0,  0.04],
      ...arms,
    }, [0, -.08 * takeoff + .018 * air - .10 * land, 0], u < .12 || u > .84);
  });

  // 10. Reload (one-shot, 2.2 s) — mag strip, pouch fetch, mag insert, bolt rack
  bakeClip('Reload', 2.2, false, (u) => {
    const strip = u < 0.22 ? Math.sin((u / 0.22) * Math.PI) : 0;
    const pouch = u >= 0.18 && u < 0.54 ? Math.sin(((u - 0.18) / 0.36) * Math.PI) : 0;
    const insert = u >= 0.50 && u < 0.76 ? Math.sin(((u - 0.50) / 0.26) * Math.PI) : 0;
    const slap = u >= 0.70 && u < 0.80 ? Math.sin(((u - 0.70) / 0.10) * Math.PI) : 0;
    const rack = u >= 0.78 && u < 0.96 ? Math.sin(((u - 0.78) / 0.18) * Math.PI) : 0;
    const weight = Math.sin(u * Math.PI);

    const arms = readyArmsPose(0, 0);
    // Right hand holds weapon canted inward for magazine access
    arms.RightUpperArm = [-0.56 - weight * 0.12 + slap * 0.08, 0.38 + weight * 0.12, -0.22 - weight * 0.12];
    arms.RightForearm  = [-1.24 - weight * 0.10, -0.18, -0.26 * weight];
    arms.RightHand     = [ 0.14, -0.10, -0.34 * weight + slap * 0.12];
    // Left hand: strip -> reach chest/hip pouch -> seat mag -> rack bolt
    arms.LeftUpperArm  = [
      -0.74 + strip * 0.22 + pouch * 0.58 - insert * 0.08 - rack * 0.26,
      -0.44 + pouch * 0.24 - insert * 0.08 - rack * 0.08,
       0.14 + pouch * 0.18 + rack * 0.14,
    ];
    arms.LeftForearm = [
      -1.08 + strip * 0.28 + pouch * 0.52 - insert * 0.22 - rack * 0.32,
       0.10,
       0.06,
    ];
    arms.LeftHand = [0.08 + pouch * 0.25, 0.14, 0.05];

    return poseFromEulers({
      Hips:       [ 0.03, -0.10, 0],
      Spine:      [ 0.05 + weight * 0.05,  0.04 - pouch * 0.06, -weight * 0.04],
      Spine1:     [ 0.05 + weight * 0.05,  0.05 - pouch * 0.08 + rack * 0.06, -weight * 0.04],
      Chest:      [ 0.04 + weight * 0.04,  0.06 - pouch * 0.08 + rack * 0.06, 0],
      Neck:       [ 0.06 * weight, -0.03, 0],
      Head:       [ 0.16 * weight + 0.08 * pouch - 0.04 * rack, -0.05, -0.05 * weight],
      LeftUpLeg:  [-0.08,  0.08,  0.05],
      LeftLeg:    [ 0.16,  0, 0],
      LeftFoot:   [-0.08,  0, -0.04],
      RightUpLeg: [ 0.05, -0.10, -0.05],
      RightLeg:   [ 0.14,  0, 0],
      RightFoot:  [-0.14,  0,  0.04],
      ...arms,
    }, [0, -0.015, 0], true);
  });

  // 11. ThrowGrenade (one-shot, 1.0 s) — pin pull, overhand windup, release whip, follow-through
  bakeClip('ThrowGrenade', 1.0, false, (u) => {
    const pin = u < 0.28 ? Math.sin((u / 0.28) * Math.PI) : 0;
    const wind = smoothstep(0.22, 0.48, u) * (1 - smoothstep(0.50, 0.66, u));
    const whip = smoothstep(0.48, 0.68, u) * (1 - smoothstep(0.76, 1.0, u));
    const recover = smoothstep(0.74, 1.0, u);
    const torsoYaw = -0.34 * wind + 0.36 * whip; // coil right (-Y in glTF), whip left (+Y)
    const torsoPitch = -0.10 * wind + 0.22 * whip;

    return poseFromEulers({
      Hips:          [ 0.04, -0.08 + torsoYaw * 0.35, 0],
      Spine:         [ 0.04 + torsoPitch * 0.35, torsoYaw * 0.35, 0],
      Spine1:        [ 0.04 + torsoPitch * 0.35, torsoYaw * 0.40, 0],
      Chest:         [ 0.02 + torsoPitch * 0.30, torsoYaw * 0.40, 0],
      Neck:          [-torsoPitch * 0.4, -torsoYaw * 0.5, 0],
      Head:          [-torsoPitch * 0.4, -torsoYaw * 0.6, 0],
      LeftShoulder:  [ 0.04,  0.10 * wind,  0.04 * wind],
      LeftUpperArm:  [lerp(-0.74, -0.95, wind) - 0.12 * pin + 0.36 * whip, lerp(-0.44, -0.22, wind) - 0.22 * pin, 0.14 + 0.16 * wind],
      LeftForearm:   [lerp(-1.08, -0.78, wind) - 0.28 * pin - 0.20 * whip, 0.08, 0],
      LeftHand:      [0.06, 0.10, 0],
      RightShoulder: [-0.08 * wind + 0.10 * whip, -0.14 * wind + 0.16 * whip, -0.10 * wind],
      RightUpperArm: [lerp(-0.64, -2.32, wind) + 1.85 * whip * (1 - recover * 0.4) - 0.10 * pin, 0.34 - 0.24 * wind + 0.32 * whip, -0.18 - 0.38 * wind - 0.12 * whip],
      RightForearm:  [lerp(-1.18, -1.36, wind) + 0.92 * whip, -0.10, 0],
      RightHand:     [0.14 - 0.25 * wind + 0.35 * whip, 0, 0],
      RightWeaponSocket: [0.50, 0, 0],
      LeftUpLeg:     [-0.14 - 0.10 * whip,  0.08,  0.06],
      LeftLeg:       [ 0.24 + 0.16 * whip,  0, 0],
      LeftFoot:      [-0.10 - 0.06 * whip,  0, -0.04],
      RightUpLeg:    [ 0.10 + 0.12 * wind, -0.10, -0.06],
      RightLeg:      [ 0.18 + 0.10 * wind,  0, 0],
      RightFoot:     [-0.20,  0,  0.04],
    }, [0, -0.025 - 0.03 * whip, 0], true);
  });

  // 12. PlantBomb (loop/channel, 3.2 s) — kneel/deep crouch & keypad input
  bakeClip('PlantBomb', 3.2, true, (u) => {
    const ph = u * Math.PI * 2;
    const tapL = Math.sin(ph * 6) * 0.07;
    const tapR = Math.sin(ph * 6 + Math.PI) * 0.08;
    const breath = Math.sin(ph * 2) * 0.01;
    return poseFromEulers({
      Hips:          [ 0.18,  0.00, 0],
      Spine:         [ 0.16 + breath, 0, 0],
      Spine1:        [ 0.16 + breath, 0, 0],
      Chest:         [ 0.12, 0, 0],
      Neck:          [ 0.16, 0, 0],
      Head:          [ 0.26, Math.sin(ph) * 0.04, 0],
      LeftShoulder:  [ 0.08,  0.10, 0],
      LeftUpperArm:  [-0.96 + tapL, -0.28,  0.10],
      LeftForearm:   [-0.86 - tapL * 1.4,  0.14, 0],
      LeftHand:      [ 0.20 + tapL,  0.12, 0],
      RightShoulder: [ 0.08, -0.10, 0],
      RightUpperArm: [-0.98 + tapR,  0.28, -0.10],
      RightForearm:  [-0.88 - tapR * 1.4, -0.14, 0],
      RightHand:     [ 0.20 + tapR, -0.12, 0],
      RightWeaponSocket: [0.35, 0, 0],
      LeftUpLeg:     [-1.34,  0.16,  0.10],
      LeftLeg:       [ 2.12,  0, 0],
      LeftFoot:      [-0.78,  0, -0.08],
      RightUpLeg:    [-1.26, -0.16, -0.10],
      RightLeg:      [ 2.08,  0, 0],
      RightFoot:     [-0.82,  0,  0.08],
    }, [0, -0.38, 0], true);
  });

  // 13. DefuseBomb (loop/channel, 2.4 s) — low kneel & steady cable cutting
  bakeClip('DefuseBomb', 2.4, true, (u) => {
    const ph = u * Math.PI * 2;
    const cut = Math.sin(ph * 4);
    return poseFromEulers({
      Hips:          [ 0.22, -0.06, 0],
      Spine:         [ 0.18,  0.03, 0],
      Spine1:        [ 0.18,  0.03, 0],
      Chest:         [ 0.14,  0.04, 0],
      Neck:          [ 0.18,  0, 0],
      Head:          [ 0.30,  Math.sin(ph) * 0.03, 0],
      LeftShoulder:  [ 0.10,  0.12, 0],
      LeftUpperArm:  [-1.02 + cut * 0.07, -0.32,  0.08],
      LeftForearm:   [-0.96 + cut * 0.14,  0.12, 0],
      LeftHand:      [ 0.16,  0.10, 0],
      RightShoulder: [ 0.10, -0.12, 0],
      RightUpperArm: [-0.98 - cut * 0.10,  0.30, -0.08],
      RightForearm:  [-1.00 - cut * 0.20, -0.12, 0],
      RightHand:     [ 0.18 - cut * 0.15, -0.10, 0],
      RightWeaponSocket: [0.30, 0, 0],
      LeftUpLeg:     [-1.36,  0.16,  0.11],
      LeftLeg:       [ 2.15,  0, 0],
      LeftFoot:      [-0.79,  0, -0.08],
      RightUpLeg:    [-1.28, -0.16, -0.11],
      RightLeg:      [ 2.10,  0, 0],
      RightFoot:     [-0.82,  0,  0.08],
    }, [0, -0.39, 0], true);
  });

  // 14. HitFlinch (one-shot, 0.4 s) — sharp upper-body impact recoil & elastic recovery
  bakeClip('HitFlinch', 0.4, false, (u) => {
    const k = u < 0.25 ? smoothstep(0, 0.25, u) : Math.pow(1 - (u - 0.25) / 0.75, 1.6);
    const arms = readyArmsPose(0, 0);
    arms.LeftUpperArm[0] += k * 0.18;
    arms.LeftUpperArm[2] += k * 0.16;
    arms.RightUpperArm[0] += k * 0.14;
    arms.RightUpperArm[2] -= k * 0.14;
    return poseFromEulers({
      Hips:       [-0.04 * k, -0.10 - 0.08 * k,  0.05 * k],
      Spine:      [-0.10 * k,  0.04 - 0.08 * k,  0.06 * k],
      Spine1:     [-0.12 * k,  0.05 - 0.06 * k,  0.06 * k],
      Chest:      [-0.10 * k,  0.06 - 0.05 * k,  0.05 * k],
      Neck:       [-0.14 * k, -0.04 * k,         0.06 * k],
      Head:       [-0.22 * k, -0.10 * k,         0.08 * k],
      LeftUpLeg:  [-0.08 - 0.08 * k,  0.08,  0.05],
      LeftLeg:    [ 0.16 + 0.14 * k,  0, 0],
      LeftFoot:   [-0.08 - 0.06 * k,  0, -0.04],
      RightUpLeg: [ 0.05 - 0.06 * k, -0.10, -0.05],
      RightLeg:   [ 0.14 + 0.12 * k,  0, 0],
      RightFoot:  [-0.14 - 0.06 * k,  0,  0.04],
      ...arms,
    }, [0, -0.025 * k, -0.04 * k], true);
  });

  // 15. Death (one-shot, 1.2 s) — realistic knee buckle & backward-side collapse resting cleanly on ground
  bakeClip('Death', 1.2, false, (u) => {
    const buckle = smoothstep(0.0, 0.34, u);
    const fall = smoothstep(0.16, 0.78, u);
    const settle = smoothstep(0.74, 1.0, u);
    const bounce = Math.sin(clamp01((u - 0.72) / 0.24) * Math.PI) * 0.025 * (u > 0.72 && u < 0.96 ? 1 : 0);

    const hipY = -0.16 * buckle - 0.56 * fall + bounce;
    const hipZ = -0.06 * buckle - 0.40 * fall - 0.03 * settle;
    const pose = poseFromEulers({
      Hips:          [-1.38 * fall - 0.08 * settle,  0.16 * fall,  0.12 * fall],
      Spine:         [-0.12 * buckle + 0.06 * fall,  0.06 * fall,  0.05 * fall],
      Spine1:        [-0.10 * buckle + 0.05 * fall,  0.05 * fall,  0.04 * fall],
      Chest:         [-0.08 * buckle + 0.04 * fall,  0.04 * fall,  0.03 * fall],
      Neck:          [-0.10 * buckle + 0.14 * fall,  0.08 * fall,  0.06 * fall],
      Head:          [-0.14 * buckle + 0.18 * fall + 0.04 * settle, 0.16 * fall, 0.10 * fall],
      LeftShoulder:  [ 0, 0,  0.16 * fall],
      LeftUpperArm:  [lerp(-0.74,  0.10, fall), lerp(-0.44,  0.15, fall), lerp( 0.14,  0.86, fall)],
      LeftForearm:   [lerp(-1.08, -0.32, fall), 0, 0],
      LeftHand:      [ 0.10 * fall, 0, 0],
      RightShoulder: [ 0, 0, -0.14 * fall],
      RightUpperArm: [lerp(-0.64,  0.20, fall), lerp( 0.34, -0.20, fall), lerp(-0.18, -0.78, fall)],
      RightForearm:  [lerp(-1.18, -0.45, fall), 0, 0],
      RightHand:     [ 0.12 * fall, 0, 0],
      RightWeaponSocket: [0.35, 0, 0],
      LeftUpLeg:     [lerp(-0.08, -0.38, buckle) + 0.18 * fall,  0.14 * fall,  0.14 * fall],
      LeftLeg:       [lerp( 0.16,  1.22, buckle) - 0.82 * fall,  0, 0],
      LeftFoot:      [lerp(-0.08,  0.18, fall), 0, -0.06 * fall],
      RightUpLeg:    [lerp( 0.05, -0.26, buckle) + 0.14 * fall, -0.18 * fall, -0.16 * fall],
      RightLeg:      [lerp( 0.14,  1.08, buckle) - 0.68 * fall,  0, 0],
      RightFoot:     [lerp(-0.14,  0.20, fall), 0,  0.06 * fall],
    }, [0, hipY, hipZ], false);
    // Keep every joint resting cleanly at or above ground clearance (y >= 0.06 for bones, boot soles >= 0)
    const fk = evalSkeletonWorld(pose.rots, pose.hipOffset);
    let minClear = lowestBootSoleY(fk.worldPos, fk.worldRot);
    for (let bi = 1; bi < BONES.length; bi++) {
      const clearance = bi === BONE_INDEX.Head ? 0.11 : bi === BONE_INDEX.Hips || bi === BONE_INDEX.Chest ? 0.13 : 0.06;
      minClear = Math.min(minClear, fk.worldPos[bi][1] - clearance);
    }
    if (minClear < 0) pose.hipOffset[1] -= minClear;
    return pose;
  });

  return clips;
}

// ---------------------------------------------------------------------------
// glTF 2.0 Binary (.glb) Serializer
// ---------------------------------------------------------------------------
class GlbWriter {
  constructor() {
    this.chunks = [];
    this.byteLength = 0;
    this.bufferViews = [];
    this.accessors = [];
  }

  appendBuffer(typedArray, target) {
    // 4-byte align
    const pad = (4 - (this.byteLength % 4)) % 4;
    if (pad > 0) {
      this.chunks.push(Buffer.alloc(pad));
      this.byteLength += pad;
    }
    const byteOffset = this.byteLength;
    const buf = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    this.chunks.push(buf);
    this.byteLength += buf.byteLength;
    const viewIndex = this.bufferViews.length;
    const view = { buffer: 0, byteOffset, byteLength: buf.byteLength };
    if (target !== undefined) view.target = target;
    this.bufferViews.push(view);
    return viewIndex;
  }

  addAccessor(typedArray, componentType, type, target, computeMinMax = false) {
    const numComponents = type === 'SCALAR' ? 1 : type === 'VEC2' ? 2 : type === 'VEC3' ? 3 : type === 'VEC4' ? 4 : 16;
    const count = typedArray.length / numComponents;
    const bufferView = this.appendBuffer(typedArray, target);
    const acc = { bufferView, componentType, count, type };
    if (computeMinMax) {
      const min = new Array(numComponents).fill(Infinity);
      const max = new Array(numComponents).fill(-Infinity);
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < numComponents; c++) {
          const v = typedArray[i * numComponents + c];
          if (v < min[c]) min[c] = v;
          if (v > max[c]) max[c] = v;
        }
      }
      acc.min = min;
      acc.max = max;
    }
    const idx = this.accessors.length;
    this.accessors.push(acc);
    return idx;
  }

  toBinaryBuffer() {
    const pad = (4 - (this.byteLength % 4)) % 4;
    if (pad > 0) {
      this.chunks.push(Buffer.alloc(pad));
      this.byteLength += pad;
    }
    return Buffer.concat(this.chunks, this.byteLength);
  }
}

const ARRAY_BUFFER = 34962;
const ELEMENT_ARRAY_BUFFER = 34963;
const UNSIGNED_SHORT = 5123;
const UNSIGNED_INT = 5125;
const FLOAT = 5126;

function buildOperativeGlb(force, clips) {
  const pal = PALETTES[force];
  const bodyMesh = new SkinnedMeshBuilder('Operative_Body', 0);
  const gearMesh = new SkinnedMeshBuilder('Operative_Gear', 1);
  const headMesh = new SkinnedMeshBuilder('Operative_Headgear', 2);
  const hwMesh = new SkinnedMeshBuilder('Operative_Hardware', 3);

  buildBody(bodyMesh, gearMesh, force, pal);
  if (force === 'ct') {
    buildCtGear(gearMesh, hwMesh, pal);
    buildCtHeadgear(headMesh, hwMesh, pal);
  } else {
    buildTGear(gearMesh, hwMesh, pal);
    buildTHeadgear(headMesh, hwMesh, pal);
  }

  const meshBuilders = [bodyMesh, gearMesh, headMesh, hwMesh];
  bakeAmbientOcclusion(meshBuilders);
  const writer = new GlbWriter();

  // Materials (4 PBR metallicRoughness materials, vertex COLOR_0 carries rich multi-part albedo + AO)
  const materials = [
    {
      name: `${force.toUpperCase()}_UniformFabric`,
      pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 },
      doubleSided: false,
    },
    {
      name: `${force.toUpperCase()}_TacticalGear`,
      pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.72 },
      doubleSided: false,
    },
    {
      name: `${force.toUpperCase()}_HeadgearComposite`,
      pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.09, roughnessFactor: force === 'ct' ? 0.46 : 0.78 },
      doubleSided: false,
    },
    {
      name: `${force.toUpperCase()}_OpticsHardware`,
      pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.36, roughnessFactor: 0.26 },
      doubleSided: false,
    },
  ];

  // Build meshes
  let totalVertices = 0;
  let totalTriangles = 0;
  const boundsMin = [Infinity, Infinity, Infinity];
  const boundsMax = [-Infinity, -Infinity, -Infinity];
  const gltfMeshes = [];

  for (const mb of meshBuilders) {
    const posArr = new Float32Array(mb.positions);
    const nrmArr = new Float32Array(mb.normals);
    const uvArr = new Float32Array(mb.uvs);
    const colArr = new Float32Array(mb.colors);
    const jntArr = new Uint16Array(mb.joints);
    const wgtArr = new Float32Array(mb.weights);
    const useUint32 = mb.vertexCount() > 65535;
    const idxArr = useUint32 ? new Uint32Array(mb.indices) : new Uint16Array(mb.indices);

    totalVertices += mb.vertexCount();
    totalTriangles += mb.indices.length / 3;
    for (let i = 0; i < posArr.length; i += 3) {
      for (let c = 0; c < 3; c++) {
        if (posArr[i + c] < boundsMin[c]) boundsMin[c] = posArr[i + c];
        if (posArr[i + c] > boundsMax[c]) boundsMax[c] = posArr[i + c];
      }
    }

    const posAcc = writer.addAccessor(posArr, FLOAT, 'VEC3', ARRAY_BUFFER, true);
    const nrmAcc = writer.addAccessor(nrmArr, FLOAT, 'VEC3', ARRAY_BUFFER, false);
    const uvAcc = writer.addAccessor(uvArr, FLOAT, 'VEC2', ARRAY_BUFFER, false);
    const colAcc = writer.addAccessor(colArr, FLOAT, 'VEC3', ARRAY_BUFFER, false);
    const jntAcc = writer.addAccessor(jntArr, UNSIGNED_SHORT, 'VEC4', ARRAY_BUFFER, false);
    const wgtAcc = writer.addAccessor(wgtArr, FLOAT, 'VEC4', ARRAY_BUFFER, false);
    const idxAcc = writer.addAccessor(idxArr, useUint32 ? UNSIGNED_INT : UNSIGNED_SHORT, 'SCALAR', ELEMENT_ARRAY_BUFFER, false);

    gltfMeshes.push({
      name: mb.name,
      primitives: [{
        attributes: {
          POSITION: posAcc,
          NORMAL: nrmAcc,
          TEXCOORD_0: uvAcc,
          COLOR_0: colAcc,
          JOINTS_0: jntAcc,
          WEIGHTS_0: wgtAcc,
        },
        indices: idxAcc,
        material: mb.materialIndex,
        mode: 4, // TRIANGLES
      }],
    });
  }

  // Inverse Bind Matrices (column-major 4x4 float matrices)
  const ibmArr = new Float32Array(BONES.length * 16);
  for (let i = 0; i < BONES.length; i++) {
    const [wx, wy, wz] = BONES[i].pos;
    const o = i * 16;
    ibmArr[o + 0] = 1; ibmArr[o + 5] = 1; ibmArr[o + 10] = 1; ibmArr[o + 15] = 1;
    ibmArr[o + 12] = -wx;
    ibmArr[o + 13] = -wy;
    ibmArr[o + 14] = -wz;
  }
  const ibmAcc = writer.addAccessor(ibmArr, FLOAT, 'MAT4', undefined, false);

  // Skeleton Nodes (0..21)
  const childrenOf = BONES.map(() => []);
  for (let i = 0; i < BONES.length; i++) {
    if (BONES[i].parent >= 0) childrenOf[BONES[i].parent].push(i);
  }
  const nodes = BONES.map((b, i) => {
    const node = {
      name: b.name,
      translation: BONE_LOCAL_POS[i].map((v) => +v.toFixed(6)),
      rotation: [0, 0, 0, 1],
    };
    if (childrenOf[i].length > 0) node.children = childrenOf[i];
    return node;
  });

  // Skinned Mesh Nodes (22..25)
  const meshNodeIndices = [];
  for (let m = 0; m < gltfMeshes.length; m++) {
    const nodeIdx = nodes.length;
    nodes.push({
      name: gltfMeshes[m].name,
      mesh: m,
      skin: 0,
    });
    meshNodeIndices.push(nodeIdx);
  }

  // Animations (15 embedded clips)
  const gltfAnimations = [];
  for (const clip of clips) {
    const inputAcc = writer.addAccessor(clip.times, FLOAT, 'SCALAR', undefined, true);
    const samplers = [];
    const channels = [];
    for (const ch of clip.channels) {
      const outputAcc = writer.addAccessor(
        ch.values,
        FLOAT,
        ch.path === 'rotation' ? 'VEC4' : 'VEC3',
        undefined,
        false,
      );
      const samplerIdx = samplers.length;
      samplers.push({ input: inputAcc, interpolation: 'LINEAR', output: outputAcc });
      channels.push({ sampler: samplerIdx, target: { node: ch.boneIndex, path: ch.path } });
    }
    gltfAnimations.push({ name: clip.name, channels, samplers });
  }

  const binBuf = writer.toBinaryBuffer();
  const gltf = {
    asset: {
      version: '2.0',
      generator: 'Teamfight FPS Operative GLB Builder (build-fps-operative-models.mjs)',
    },
    scene: 0,
    scenes: [{ name: `${force.toUpperCase()}_Operative_Scene`, nodes: [0, ...meshNodeIndices] }],
    nodes,
    meshes: gltfMeshes,
    materials,
    skins: [{
      name: `${force.toUpperCase()}_Humanoid_Skeleton`,
      skeleton: 0,
      joints: BONES.map((_, i) => i),
      inverseBindMatrices: ibmAcc,
    }],
    animations: gltfAnimations,
    accessors: writer.accessors,
    bufferViews: writer.bufferViews,
    buffers: [{ byteLength: binBuf.byteLength }],
  };

  // Encode JSON chunk (4-byte space padded)
  let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = (4 - (jsonBuf.byteLength % 4)) % 4;
  if (jsonPad > 0) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

  // Assemble binary GLB container
  const totalBytes = 12 + 8 + jsonBuf.byteLength + 8 + binBuf.byteLength;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546C67, 0); // "glTF"
  header.writeUInt32LE(2, 4);          // version 2
  header.writeUInt32LE(totalBytes, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.byteLength, 0);
  jsonHeader.writeUInt32LE(0x4E4F534A, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuf.byteLength, 0);
  binHeader.writeUInt32LE(0x004E4942, 4); // "BIN\0"

  const glb = Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]);
  const sha256 = createHash('sha256').update(glb).digest('hex');

  return {
    glb,
    meta: {
      force,
      file: `${force}-operative.glb`,
      sha256,
      bytes: glb.byteLength,
      bones: BONES.length,
      meshes: meshBuilders.map((mb) => ({
        name: mb.name,
        vertices: mb.vertexCount(),
        triangles: mb.indices.length / 3,
        material: materials[mb.materialIndex].name,
      })),
      totalVertices,
      totalTriangles,
      bounds: {
        min: boundsMin.map((v) => +v.toFixed(4)),
        max: boundsMax.map((v) => +v.toFixed(4)),
        height: +(boundsMax[1] - boundsMin[1]).toFixed(4),
      },
      proportions: {
        standingHeight: +(boundsMax[1] - boundsMin[1]).toFixed(4),
        headCenterY: BONES[BONE_INDEX.Head].pos[1],
        pelvisY: BONES[BONE_INDEX.Hips].pos[1],
        shoulderX: Math.abs(BONES[BONE_INDEX.LeftUpperArm].pos[0]),
        shoulderY: BONES[BONE_INDEX.LeftUpperArm].pos[1],
        feetMinY: +boundsMin[1].toFixed(4),
      },
    },
  };
}

function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const clips = buildAllAnimationClips();

  const ct = buildOperativeGlb('ct', clips);
  const t = buildOperativeGlb('t', clips);

  writeFileSync(resolve(OUT_DIR, ct.meta.file), ct.glb);
  writeFileSync(resolve(OUT_DIR, t.meta.file), t.glb);

  const manifest = {
    version: 1,
    generator: 'EsportsClash.Web/scripts/build-fps-operative-models.mjs',
    coordinateSystem: 'glTF 2.0 right-handed (+Y up, +Z front, +X left, -X right)',
    skeleton: {
      boneCount: BONES.length,
      bones: BONES.map((b, i) => ({
        index: i,
        name: b.name,
        parent: b.parent >= 0 ? BONES[b.parent].name : null,
        bindWorldPos: b.pos,
      })),
    },
    animations: clips.map((c) => ({
      name: c.name,
      duration: +c.duration.toFixed(4),
      fps: FPS,
      keyframes: c.frameCount,
      loop: c.loop,
      channelCount: c.channels.length,
    })),
    models: {
      ct: ct.meta,
      t: t.meta,
    },
  };
  writeFileSync(resolve(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  const readme = `# FPS Bone-Rigged CT & T Operative Models

Deterministic, industry-standard **glTF 2.0 binary (\`.glb\`)** humanoid characters built by \`EsportsClash.Web/scripts/build-fps-operative-models.mjs\` (\`npm run build:fps-models\`).

## Models

| File | Force | Bones | Sub-meshes (Draw Calls) | Vertices | Triangles | Size | Standing Height |
|---|---|---:|---:|---:|---:|---:|---:|
| \`ct-operative.glb\` | Counter-Terrorist | ${ct.meta.bones} | ${ct.meta.meshes.length} | ${ct.meta.totalVertices} | ${ct.meta.totalTriangles} | ${(ct.meta.bytes / 1024).toFixed(1)} KB | ${ct.meta.proportions.standingHeight} m |
| \`t-operative.glb\` | Terrorist | ${t.meta.bones} | ${t.meta.meshes.length} | ${t.meta.totalVertices} | ${t.meta.totalTriangles} | ${(t.meta.bytes / 1024).toFixed(1)} KB | ${t.meta.proportions.standingHeight} m |

## 22-Bone Humanoid Skeleton (Matches \`LIVE_HITBOX\`)

\`\`\`
Root (0, 0, 0)
└─ Hips (0, 0.88, 0)
   ├─ Spine (0, 1.00, 0)
   │  └─ Spine1 (0, 1.15, 0)
   │     └─ Chest (0, 1.30, 0)
   │        ├─ Neck (0, 1.41, 0)
   │        │  └─ Head (0, 1.54, 0)
   │        ├─ LeftShoulder (+0.075, 1.335, 0)
   │        │  └─ LeftUpperArm (+0.205, 1.33, 0)
   │        │     └─ LeftForearm (+0.228, 1.07, -0.01)
   │        │        └─ LeftHand (+0.238, 0.82, +0.015)
   │        └─ RightShoulder (-0.075, 1.335, 0)
   │           └─ RightUpperArm (-0.205, 1.33, 0)
   │              └─ RightForearm (-0.228, 1.07, -0.01)
   │                 └─ RightHand (-0.238, 0.82, +0.015)
   │                    └─ RightWeaponSocket (-0.238, 0.77, +0.045)
   ├─ LeftUpLeg (+0.105, 0.84, 0)
   │  └─ LeftLeg (+0.105, 0.45, 0)
   │     └─ LeftFoot (+0.105, 0.09, 0)
   └─ RightUpLeg (-0.105, 0.84, 0)
      └─ RightLeg (-0.105, 0.45, 0)
         └─ RightFoot (-0.105, 0.09, 0)
\`\`\`

## Embedded Skeletal Animation Clips (30 fps)

${clips.map((c, idx) => `${idx + 1}. **\`${c.name}\`** — ${c.duration.toFixed(2)} s (${c.frameCount} keyframes, ${c.loop ? 'loop' : 'one-shot'})`).join('\n')}

## Regenerating

\`\`\`bash
cd EsportsClash.Web
npm run build:fps-models
\`\`\`
`;
  writeFileSync(resolve(OUT_DIR, 'README.md'), readme, 'utf8');

  console.log(JSON.stringify({
    outDir: OUT_DIR,
    ct: { bytes: ct.meta.bytes, vertices: ct.meta.totalVertices, triangles: ct.meta.totalTriangles, height: ct.meta.proportions.standingHeight, sha256: ct.meta.sha256.slice(0, 12) },
    t: { bytes: t.meta.bytes, vertices: t.meta.totalVertices, triangles: t.meta.totalTriangles, height: t.meta.proportions.standingHeight, sha256: t.meta.sha256.slice(0, 12) },
    clips: clips.length,
    bones: BONES.length,
  }, null, 2));
}

main();
