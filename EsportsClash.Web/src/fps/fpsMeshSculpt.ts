import { Mesh, VertexData, type Scene, type StandardMaterial } from '@babylonjs/core';

/** Point or direction in a part's own frame (Babylon left-handed: x right, y up, z forward). */
export type Vec = readonly [number, number, number];
/** Linear tint multiplied onto the part's material colour. */
export type Tint = readonly [number, number, number];

export const vAdd = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const vSub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vScale = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s];
export const vDot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vCross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const vLen = (a: Vec): number => Math.hypot(a[0], a[1], a[2]);
export const vNorm = (a: Vec): Vec => { const l = vLen(a); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; };
export const vMix = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
export const smooth01 = (v: number): number => { const t = clamp01(v); return t * t * (3 - 2 * t); };
export const bumpAt = (t: number, centre: number, width: number): number => { const u = (t - centre) / Math.max(1e-5, width); return Math.abs(u) >= 1 ? 0 : (1 - u * u) ** 2; };
/** Rotates by Babylon's order: roll (z), then pitch (x), then yaw (y). */
export const vRotate = (v: Vec, rx: number, ry: number, rz: number): Vec => {
  const cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  const x1 = v[0] * cz - v[1] * sz, y1 = v[0] * sz + v[1] * cz;
  const y2 = y1 * cx - v[2] * sx, z2 = y1 * sx + v[2] * cx;
  return [x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy];
};
export const hexTint = (hex: string, shade = 1): Tint => [
  (parseInt(hex.slice(1, 3), 16) / 255) * shade,
  (parseInt(hex.slice(3, 5), 16) / 255) * shade,
  (parseInt(hex.slice(5, 7), 16) / 255) * shade,
];
const WHITE: Tint = [1, 1, 1];

/**
 * Builds small sculpted props. Shapes are added as closed pieces; `build` welds each piece, splits normals at creases,
 * faces every piece outward and writes one mesh with per-vertex tint.
 */
export class Sculpt {
  private pieces: { p: Vec[]; c: Tint[]; tris: [number, number, number][]; crease: number }[] = [];

  private piece(crease: number) {
    const piece = { p: [] as Vec[], c: [] as Tint[], tris: [] as [number, number, number][], crease };
    this.pieces.push(piece);
    return piece;
  }

  /** Adds another sculpt's pieces, turned and moved into this one's frame. */
  place(other: Sculpt, at: Vec, rot: Vec = [0, 0, 0]): this {
    for (const piece of other.pieces) this.pieces.push({ ...piece, p: piece.p.map((p) => vAdd(vRotate(p, rot[0], rot[1], rot[2]), at)) });
    return this;
  }

  /** Rings of points joined into a closed skin with capped ends. */
  loft(rings: readonly (readonly Vec[])[], tint: Tint | ((ring: number, i: number) => Tint) = WHITE, crease = 60, capDepth = 0): this {
    const piece = this.piece(crease);
    const n = rings[0].length, colour = typeof tint === 'function' ? tint : () => tint;
    rings.forEach((ring, r) => ring.forEach((p, i) => { piece.p.push(p); piece.c.push(colour(r, i)); }));
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < n; i++) {
        const a = r * n + i, b = r * n + ((i + 1) % n);
        piece.tris.push([a, a + n, b + n], [a, b + n, b]);
      }
    }
    for (const [r, inner] of [[0, 1], [rings.length - 1, rings.length - 2]] as const) {
      const centre = rings[r].reduce((s, p) => vAdd(s, p), [0, 0, 0] as Vec).map((v) => v / n) as unknown as Vec;
      const from = rings[inner].reduce((s, p) => vAdd(s, p), [0, 0, 0] as Vec).map((v) => v / n) as unknown as Vec;
      piece.p.push(capDepth ? vAdd(centre, vScale(vNorm(vSub(centre, from)), capDepth)) : centre);
      piece.c.push(colour(r, 0));
      const c = piece.p.length - 1;
      for (let i = 0; i < n; i++) {
        const a = r * n + i, b = r * n + ((i + 1) % n);
        piece.tris.push(r === 0 ? [c, a, b] : [c, b, a]);
      }
    }
    return this;
  }

  /** Tube along points: per-point radius or [across, along] pair, with rounded ends. */
  tube(pts: readonly Vec[], radius: number | readonly (number | readonly [number, number])[], o: { segs?: number; tint?: Tint | ((t: number, a: number) => Tint); up?: Vec; crease?: number; round?: number } = {}): this {
    const segs = o.segs ?? 8, last = pts.length - 1;
    let normal: Vec = o.up ?? [0, 1, 0];
    const rings = pts.map((p, i) => {
      const tangent = vNorm(vSub(pts[Math.min(last, i + 1)], pts[Math.max(0, i - 1)]));
      const d = vDot(normal, tangent);
      let nrm = vSub(normal, vScale(tangent, d));
      if (vLen(nrm) < 1e-4) nrm = vCross(tangent, Math.abs(tangent[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]);
      normal = vNorm(nrm);
      const side = vCross(tangent, normal);
      const r = Array.isArray(radius) ? radius[i] as number | readonly [number, number] : radius as number;
      const [ra, rb] = typeof r === 'number' ? [r, r] : r;
      return Array.from({ length: segs }, (_, k) => {
        const a = (k / segs) * Math.PI * 2;
        return vAdd(p, vAdd(vScale(side, Math.cos(a) * ra), vScale(normal, Math.sin(a) * rb)));
      });
    });
    const tint = typeof o.tint === 'function' ? (r: number, i: number) => (o.tint as (t: number, a: number) => Tint)(r / last, (i / segs) * Math.PI * 2) : o.tint ?? WHITE;
    const end = Array.isArray(radius) ? radius[last] : radius as number;
    return this.loft(rings, tint, o.crease ?? 70, (typeof end === 'number' ? end : (end as readonly [number, number])[0]) * (o.round ?? 0.45));
  }

  /** Box with a bevel on every edge. `shape` reshapes points in the box's own frame before it is turned and placed. */
  box(at: Vec, size: Vec, o: { bevel?: number; rot?: Vec; tint?: Tint; shape?: (p: Vec) => Vec; crease?: number } = {}): this {
    const half = vScale(size, 0.5), e = Math.min(o.bevel ?? 0.003, Math.min(half[0], half[1], half[2]) * 0.7);
    const piece = this.piece(o.crease ?? 62);
    const id = new Map<string, number>();
    const tint = o.tint ?? WHITE, rot = o.rot ?? [0, 0, 0];
    const place = (p: Vec) => vAdd(vRotate(o.shape ? o.shape(p) : p, rot[0], rot[1], rot[2]), at);
    const signs = [-1, 1] as const;
    for (const sx of signs) for (const sy of signs) for (const sz of signs) for (let ax = 0; ax < 3; ax++) {
      const p = [sx, sy, sz].map((s, i) => s * (half[i] - (i === ax ? 0 : e))) as unknown as Vec;
      id.set(`${sx},${sy},${sz},${ax}`, piece.p.length);
      piece.p.push(place(p)); piece.c.push(tint);
    }
    const get = (s: readonly number[], ax: number) => id.get(`${s[0]},${s[1]},${s[2]},${ax}`)!;
    const local = (s: readonly number[], ax: number): Vec => [0, 1, 2].map((i) => s[i] * (half[i] - (i === ax ? 0 : e))) as unknown as Vec;
    const face = (corners: [readonly number[], number][]) => {
      const pts = corners.map(([s, ax]) => local(s, ax));
      const centre = vScale(pts.reduce((a, b) => vAdd(a, b), [0, 0, 0] as Vec), 1 / pts.length);
      const flip = vDot(vCross(vSub(pts[1], pts[0]), vSub(pts[2], pts[0])), centre) < 0;
      const ids = corners.map(([s, ax]) => get(s, ax));
      if (flip) ids.reverse();
      for (let i = 1; i < ids.length - 1; i++) piece.tris.push([ids[0], ids[i], ids[i + 1]]);
    };
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3, w = (ax + 2) % 3;
      for (const s of signs) {
        const at3 = (su: number, sw: number) => { const c = [0, 0, 0]; c[ax] = s; c[u] = su; c[w] = sw; return c; };
        face([[at3(-1, -1), ax], [at3(1, -1), ax], [at3(1, 1), ax], [at3(-1, 1), ax]]);
        for (const su of signs) face([[at3(su, -1), ax], [at3(su, 1), ax], [at3(su, 1), u], [at3(su, -1), u]]);
      }
    }
    for (const sx of signs) for (const sy of signs) for (const sz of signs) face([0, 1, 2].map((ax) => [[sx, sy, sz], ax] as [number[], number]));
    return this;
  }

  /** Solid of revolution along `axis` from profile points [radius, distance]. */
  lathe(at: Vec, axis: Vec, profile: readonly (readonly [number, number])[], o: { segs?: number; tint?: Tint | ((ring: number) => Tint); crease?: number } = {}): this {
    const up = vNorm(axis), ref: Vec = Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
    const ux = vNorm(vCross(ref, up)), uz = vCross(up, ux), segs = o.segs ?? 16;
    const rings = profile.map(([r, d]) => Array.from({ length: segs }, (_, k) => {
      const a = (k / segs) * Math.PI * 2, rr = Math.max(r, 1e-5);
      return vAdd(at, vAdd(vScale(up, d), vAdd(vScale(ux, Math.cos(a) * rr), vScale(uz, Math.sin(a) * rr))));
    }));
    const tint = typeof o.tint === 'function' ? (r: number) => (o.tint as (ring: number) => Tint)(r) : o.tint ?? WHITE;
    return this.loft(rings, tint, o.crease ?? 40);
  }

  /** A flat outline (z forward, y up) extruded across x, its edges bevelled. Points run around the outline. */
  plate(outline: readonly (readonly [number, number])[], width: number, o: { at?: Vec; bevel?: number; tint?: Tint; crease?: number; rot?: Vec; taper?: (z: number, y: number) => number } = {}): this {
    const n = outline.length, e = Math.min(o.bevel ?? 0.002, width * 0.45), at = o.at ?? [0, 0, 0], rot = o.rot ?? [0, 0, 0];
    const area = outline.reduce((s, [z, y], i) => { const [z2, y2] = outline[(i + 1) % n]; return s + z * y2 - z2 * y; }, 0);
    const pts = area < 0 ? [...outline].reverse() : outline;
    const inset = pts.map(([z, y], i) => {
      const [pz, py] = pts[(i + n - 1) % n], [nz, ny] = pts[(i + 1) % n];
      const d1 = Math.hypot(z - pz, y - py) || 1, d2 = Math.hypot(nz - z, ny - y) || 1;
      // Outward normals of both edges of a counter-clockwise outline.
      const a: [number, number] = [(y - py) / d1, -(z - pz) / d1], b: [number, number] = [(ny - y) / d2, -(nz - z) / d2];
      const mz = a[0] + b[0], my = a[1] + b[1], l = Math.hypot(mz, my) || 1, k = Math.min(2, 1 / Math.max(0.35, (a[0] * mz + a[1] * my) / l));
      return [z - (mz / l) * e * k, y - (my / l) * e * k] as const;
    });
    const half = width / 2, place = (x: number, [z, y]: readonly [number, number]): Vec => vAdd(vRotate([x * (o.taper ? o.taper(z, y) : 1), y, z], rot[0], rot[1], rot[2]), at);
    const piece = this.piece(o.crease ?? 50), tint = o.tint ?? WHITE;
    const rows = [[-half, inset], [-half + e, pts], [half - e, pts], [half, inset]] as const;
    for (const [x, ring] of rows) for (const p of ring) { piece.p.push(place(x, p)); piece.c.push(tint); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) {
      const a = r * n + i, b = r * n + ((i + 1) % n);
      piece.tris.push([a, a + n, b + n], [a, b + n, b]);
    }
    for (const r of [0, 3]) for (const [a, b, c] of earClip(r === 0 ? rows[0][1] : rows[3][1])) piece.tris.push(r === 0 ? [a, b, c] : [3 * n + a, 3 * n + c, 3 * n + b]);
    return this;
  }

  /** Welds, creases and faces every piece outward. The costly half of a build, and the same for every copy of a part. */
  bake(): BakedSculpt {
    const tinted = this.pieces.some((piece) => piece.c.some((c) => c !== WHITE && (c[0] !== 1 || c[1] !== 1 || c[2] !== 1)));
    const positions: number[] = [], normals: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = [];
    for (const { p, c, tris: all, crease } of this.pieces) {
      // Corners of the triangles that have any area, with the normal each would have.
      const corner: number[] = [], face: number[] = [];
      for (const [i, j, k] of all) {
        const a = p[i], b = p[j], d = p[k];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        if (Math.hypot(x, y, z) > 1e-12) { corner.push(i, j, k); face.push(x, y, z); }
      }
      const count = corner.length / 3;
      if (!count) continue;
      let cx = 0, cy = 0, cz = 0;
      for (const q of p) { cx += q[0]; cy += q[1]; cz += q[2]; }
      const share = 1 / p.length;
      cx *= share; cy *= share; cz *= share;
      let volume = 0;
      for (let t = 0; t < corner.length; t += 3) {
        const a = p[corner[t]], b = p[corner[t + 1]], d = p[corner[t + 2]];
        const bx = b[0] - cx, by = b[1] - cy, bz = b[2] - cz, dx = d[0] - cx, dy = d[1] - cy, dz = d[2] - cz;
        volume += (a[0] - cx) * (by * dz - bz * dy) + (a[1] - cy) * (bz * dx - bx * dz) + (a[2] - cz) * (bx * dy - by * dx);
      }
      if (volume < 0) for (let t = 0; t < corner.length; t += 3) {
        const swap = corner[t + 1]; corner[t + 1] = corner[t + 2]; corner[t + 2] = swap;
        face[t] = -face[t]; face[t + 1] = -face[t + 1]; face[t + 2] = -face[t + 2];
      }
      const weld = new Map<number | string, number>(), at = new Int32Array(p.length);
      for (let i = 0; i < p.length; i++) {
        const x = Math.round(p[i][0] * 4e4), y = Math.round(p[i][1] * 4e4), z = Math.round(p[i][2] * 4e4);
        // Seventeen bits an axis: every part within 1.6 m of its own origin.
        const near = x > -65536 && x < 65536 && y > -65536 && y < 65536 && z > -65536 && z < 65536;
        const key = near ? ((x + 65536) * 131072 + (y + 65536)) * 131072 + (z + 65536) : `${x},${y},${z}`;
        let w = weld.get(key);
        if (w === undefined) { w = weld.size; weld.set(key, w); }
        at[i] = w;
      }
      const unit = new Float64Array(face.length);
      for (let f = 0; f < face.length; f += 3) {
        const l = Math.hypot(face[f], face[f + 1], face[f + 2]);
        if (l > 1e-9) { unit[f] = face[f] / l; unit[f + 1] = face[f + 1] / l; unit[f + 2] = face[f + 2] / l; } else unit[f + 1] = 1;
      }
      const around: number[][] = Array.from({ length: weld.size }, () => []);
      for (let t = 0; t < corner.length; t++) around[at[corner[t]]].push((t / 3 | 0) * 3);
      const limit = Math.cos((crease * Math.PI) / 180);
      // Vertices already made at each welded point: index, then rounded normal and tint.
      const made: number[][] = Array.from({ length: weld.size }, () => []);
      for (let t = 0; t < count; t++) for (let k = 0; k < 3; k++) {
        // Babylon draws the reverse of the right-handed winding these pieces are built with.
        const v = corner[t * 3 + (k === 0 ? 0 : 3 - k)], f = t * 3, w = at[v];
        let nx = 0, ny = 0, nz = 0;
        for (const g of around[w]) if (unit[f] * unit[g] + unit[f + 1] * unit[g + 1] + unit[f + 2] * unit[g + 2] >= limit) { nx += face[g]; ny += face[g + 1]; nz += face[g + 2]; }
        const l = Math.hypot(nx, ny, nz);
        if (l > 1e-9) { nx /= l; ny /= l; nz /= l; } else { nx = 0; ny = 1; nz = 0; }
        const tint = c[v], slots = made[w];
        const a = Math.round(nx * 40), b = Math.round(ny * 40), d = Math.round(nz * 40), r = Math.round(tint[0] * 250), g = Math.round(tint[1] * 250), u = Math.round(tint[2] * 250);
        let index = -1;
        for (let s = 0; s < slots.length; s += 7) if (slots[s + 1] === a && slots[s + 2] === b && slots[s + 3] === d && slots[s + 4] === r && slots[s + 5] === g && slots[s + 6] === u) { index = slots[s]; break; }
        if (index < 0) {
          index = positions.length / 3;
          slots.push(index, a, b, d, r, g, u);
          positions.push(p[v][0], p[v][1], p[v][2]); normals.push(nx, ny, nz); colors.push(tint[0], tint[1], tint[2], 1); uvs.push((p[v][0] + .68 * p[v][1]) * 4, (p[v][2] + .31 * p[v][1]) * 4);
        }
        indices.push(index);
      }
    }
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), colors: tinted ? new Float32Array(colors) : undefined, uvs: new Float32Array(uvs), indices: new Uint32Array(indices) };
  }

  /** One mesh. Vertex colours are written only when something is tinted, so plain parts still batch. */
  build(name: string, scene: Scene, material?: StandardMaterial): Mesh {
    return buildBaked(this.bake(), name, scene, material);
  }
}

/** Vertex data of a finished part. Shared by every copy, so it is never written to. */
export interface BakedSculpt { readonly positions: Float32Array; readonly normals: Float32Array; readonly colors?: Float32Array; readonly uvs: Float32Array; readonly indices: Uint32Array }
export function buildBaked(baked: BakedSculpt, name: string, scene: Scene, material?: StandardMaterial): Mesh {
  const mesh = new Mesh(name, scene), data = new VertexData();
  // Merging and baking transforms write into a mesh's arrays, so each copy has its own.
  data.positions = baked.positions.slice(); data.normals = baked.normals.slice(); data.uvs = baked.uvs.slice(); data.indices = Array.from(baked.indices);
  if (baked.colors) data.colors = baked.colors.slice();
  data.applyToMesh(mesh);
  if (material) mesh.material = material;
  mesh.isPickable = false;
  mesh.hasVertexAlpha = false;
  return mesh;
}

/** A finished part, what it is made of and where it sits. */
export interface SculptedPart { readonly name: string; readonly baked: BakedSculpt; readonly hex: string; readonly at: Vec }
const PARTS = new Map<string, readonly SculptedPart[]>(), MOST_PARTS = 192;
/**
 * The parts of one thing, sculpted the first time they are asked for and kept: ten players carrying the same rifle share
 * one sculpting. `key` must name everything `make` reads. The least recently used are let go.
 */
export function sculptParts(key: string, make: (put: (name: string, sculpt: Sculpt, hex: string, at?: Vec) => void) => void, finish?: (data: BakedSculpt) => void): readonly SculptedPart[] {
  let parts = PARTS.get(key);
  if (!parts) {
    const made: SculptedPart[] = [];
    make((name, sculpt, hex, at = [0, 0, 0]) => {
      const baked = sculpt.bake();
      finish?.(baked);
      made.push({ name, baked, hex, at });
    });
    parts = made;
  } else PARTS.delete(key);
  PARTS.set(key, parts);
  if (PARTS.size > MOST_PARTS) PARTS.delete(PARTS.keys().next().value!);
  return parts;
}

/** Triangulates a simple counter-clockwise outline (concave allowed). */
function earClip(outline: readonly (readonly [number, number])[]): [number, number, number][] {
  const ids = outline.map((_, i) => i), tris: [number, number, number][] = [];
  const cross = (a: number, b: number, c: number) =>
    (outline[b][0] - outline[a][0]) * (outline[c][1] - outline[a][1]) - (outline[b][1] - outline[a][1]) * (outline[c][0] - outline[a][0]);
  let guard = 0;
  while (ids.length > 3 && guard++ < 400) {
    let clipped = false;
    for (let i = 0; i < ids.length; i++) {
      const a = ids[(i + ids.length - 1) % ids.length], b = ids[i], c = ids[(i + 1) % ids.length];
      if (cross(a, b, c) <= 1e-14) continue;
      if (ids.some((k) => k !== a && k !== b && k !== c && cross(a, b, k) >= 0 && cross(b, c, k) >= 0 && cross(c, a, k) >= 0)) continue;
      tris.push([a, b, c]);
      ids.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  for (let i = 1; i < ids.length - 1; i++) tris.push([ids[0], ids[i], ids[i + 1]]);
  return tris;
}
