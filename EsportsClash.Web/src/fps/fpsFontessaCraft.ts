import { Mesh, MeshBuilder, Vector3, type Scene } from '@babylonjs/core';
import { MeshDraft, addArchedWall, type DraftPoint } from './fpsVillageMeshDraft.ts';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import { LIVE_SURFACE_METRES, type LiveSurface, type LiveSurfaceLibrary } from './fpsLiveGraphics.ts';

export const craftNoise = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export function buildFontessaCraft(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary) {
  const foliage = new Map<string, MeshDraft>();
  const draftFor = (color: string) => {
    let draft = foliage.get(color);
    if (!draft) { draft = new MeshDraft(); foliage.set(color, draft); }
    return draft;
  };
  const surface = (mesh: Mesh, kind: LiveSurface, color: string) => {
    b.detail(mesh, color);
    if (surfaces) mesh.material = surfaces.material(kind, color);
    return mesh;
  };
  const beam = (name: string, a: Vector3, c: Vector3, width: number, depth: number, color: string) => {
    const part = b.box(name, (a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2,
      width, Vector3.Distance(a, c), depth, color);
    part.rotationQuaternion = null;
    const direction = c.subtract(a).normalize();
    part.rotation.x = Math.acos(Math.max(-1, Math.min(1, direction.y)));
    part.rotation.y = Math.atan2(direction.x, direction.z);
    return part;
  };
  const leaf = (x: number, y: number, z: number, length: number, width: number, yaw: number, tilt: number, color: string) => {
    const ct = Math.cos(tilt), st = Math.sin(tilt), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const roll = craftNoise(x * 13 + y * 19 + z * 7) * Math.PI * 2, cr = Math.cos(roll), sr = Math.sin(roll);
    const dx = cy * ct * length / 2, dy = st * length / 2, dz = sy * ct * length / 2;
    const ax = -sy, az = cy, nx = -cy * st, ny = ct, nz = -sy * st;
    const px = (ax * cr + nx * sr) * width / 2, py = ny * sr * width / 2, pz = (az * cr + nz * sr) * width / 2;
    const normal = { x: nx * cr - ax * sr, y: ny * cr, z: nz * cr - az * sr };
    const points: [DraftPoint, DraftPoint, DraftPoint, DraftPoint] = [
      { x: x - dx, y: y - dy, z: z - dz }, { x: x + px, y: y + py, z: z + pz },
      { x: x + dx, y: y + dy, z: z + dz }, { x: x - px, y: y - py, z: z - pz },
    ];
    const uv: [number, number][] = [[0, .5], [.5, 0], [1, .5], [.5, 1]];
    const draft = draftFor(color);
    draft.quad(points, normal, uv);
    draft.quad(points, { x: -normal.x, y: -normal.y, z: -normal.z }, uv);
  };
  const flower = (x: number, y: number, z: number, radius: number, color: string, seed: number) => {
    for (let petal = 0; petal < 3; petal++) {
      const a = petal * Math.PI * 2 / 3 + seed;
      leaf(x + Math.cos(a) * radius * .48, y, z + Math.sin(a) * radius * .48,
        radius * 1.25, radius * .82, a, .15, color);
    }
    leaf(x, y + .009, z, radius * .52, radius * .52, 0, 0, '#d6b46c');
  };
  const planting = (_name: string, x: number, y: number, z: number, w: number, d: number, count: number, blossoms = true) => {
    const tufts = Math.max(2, Math.ceil(count * .55));
    for (let i = 0; i < tufts; i++) {
      const seed = i + x * 31 + z * 17;
      const px = x + (craftNoise(seed) - .5) * w, pz = z + (craftNoise(seed + 1) - .5) * d;
      const h = .12 + craftNoise(seed + 2) * .28, angle = craftNoise(seed + 3) * Math.PI * 2;
      for (let k = 0; k < 3; k++) leaf(px, y + h * k / 3, pz, .22 + h * .52, .09,
        angle + k * 2.399, .35, ['#57704a', '#7b8955', '#91a06b'][i % 3]);
      if (blossoms && i % 3 !== 0) flower(px, y + h + .03, pz, .072 + h * .09,
        ['#c17a88', '#d9b9af', '#e5d6ad', '#b75f87'][i % 4], angle);
    }
  };
  const pot = (name: string, x: number, y: number, z: number, radius: number, h: number, blossoms = true) => {
    const profile = [new Vector3(radius * .55, 0, 0), new Vector3(radius * .62, .08 * h, 0),
      new Vector3(radius * .91, h * .85, 0), new Vector3(radius, h * .88, 0), new Vector3(radius, h, 0),
      new Vector3(radius * .84, h, 0), new Vector3(radius * .82, h * .87, 0)];
    const mesh = surface(MeshBuilder.CreateLathe(name, { shape: profile, tessellation: 10, sideOrientation: Mesh.DOUBLESIDE }, scene), 'clay', '#a96c4c');
    mesh.position.set(x, y, z);
    const soil = b.detail(MeshBuilder.CreateDisc(`${name}-soil`, { radius: radius * .82, tessellation: 10 }, scene), '#65513b');
    soil.rotation.x = Math.PI / 2; soil.position.set(x, y + h * .9, z);
    planting(name, x, y + h * .9, z, radius * 1.6, radius * 1.6, Math.ceil(radius * 30), blossoms);
  };
  const tree = (name: string, x: number, z: number, height: number, width: number, seed: number) => {
    const trunk = [new Vector3(x, 0, z), new Vector3(x - .12, height * .4, z + .08),
      new Vector3(x + .08, height * .75, z - .1), new Vector3(x, height, z)];
    b.detail(MeshBuilder.CreateTube(`${name}-bark`, { path: trunk, radius: .23, tessellation: 8 }, scene), '#776448');
    for (let branch = 0; branch < 7; branch++) {
      const a = branch * 2.399, reach = width * (.3 + craftNoise(seed + branch) * .2);
      const end = new Vector3(x + Math.cos(a) * reach, height + craftNoise(seed + branch + 8), z + Math.sin(a) * reach);
      b.detail(MeshBuilder.CreateTube(`${name}-branch-${branch}`, { path: [trunk[2], end], radius: .065, tessellation: 5 }, scene), '#887553');
      for (let twig = 0; twig < 5; twig++) {
        const ta = twig * 2.399 + a, tip = end.add(new Vector3(Math.cos(ta) * .8, Math.sin(twig) * .4, Math.sin(ta) * .8));
        b.detail(MeshBuilder.CreateTube(`${name}-twig-${branch}-${twig}`, { path: [end, tip], radius: .018, tessellation: 4 }, scene), '#8c7b57');
        for (let n = 0; n < 24; n++) {
          const key = seed + branch * 211 + twig * 23 + n, t = craftNoise(key);
          const p = Vector3.Lerp(end, tip, t);
          leaf(p.x + (craftNoise(key + 1) - .5) * .56, p.y + (craftNoise(key + 2) - .5) * .52,
            p.z + (craftNoise(key + 3) - .5) * .56, .38 + craftNoise(key + 4) * .16, .185,
            ta + n % 2, .4, ['#6a7f54', '#819363', '#9ba57d'][n % 3]);
        }
      }
    }
  };
  const prism = (name: string, outline: readonly { x: number; z: number }[], bottom: number, top: number, color: string, kind: LiveSurface = 'stone') => {
    const draft = new MeshDraft(), m = LIVE_SURFACE_METRES[kind];
    const at = (p: { x: number; z: number }, y: number) => ({ ...p, y });
    for (let i = 1; i < outline.length - 1; i++) {
      const points = [outline[0], outline[i], outline[i + 1]] as const;
      draft.tri(points.map(p => at(p, top)) as [DraftPoint, DraftPoint, DraftPoint], { x: 0, y: 1, z: 0 }, points.map(p => [p.x / m, p.z / m]) as [number, number][]);
      draft.tri(points.map(p => at(p, bottom)) as [DraftPoint, DraftPoint, DraftPoint], { x: 0, y: -1, z: 0 }, points.map(p => [p.x / m, p.z / m]) as [number, number][]);
    }
    const signedArea = outline.reduce((sum, p, i) => { const q = outline[(i + 1) % outline.length]; return sum + p.x * q.z - q.x * p.z; }, 0);
    for (let i = 0; i < outline.length; i++) {
      const p = outline[i], q = outline[(i + 1) % outline.length], dx = q.x - p.x, dz = q.z - p.z, length = Math.hypot(dx, dz);
      const sign = signedArea >= 0 ? 1 : -1;
      draft.quad([at(p, bottom), at(q, bottom), at(q, top), at(p, top)],
        { x: sign * dz / length, y: 0, z: -sign * dx / length }, [[0, 0], [length / m, 0], [length / m, top / m], [0, top / m]]);
    }
    return surface(draft.build(name, scene), kind, color);
  };
  const arch = (name: string, along: 'x' | 'z', from: number, to: number, face: number, depth: number,
    springY: number, rise: number, topY: number, color = '#d5c5a5', bothFaces = false, kind: LiveSurface = 'plaster') => {
    const draft = new MeshDraft();
    addArchedWall(draft, { along, from, to, openFrom: from, openTo: to, springY, rise, topY,
      faceA: face, faceB: face + depth, metres: 3, steps: 18 });
    surface(draft.build(name, scene), kind, color);
    const half = (to - from) / 2, centre = (to + from) / 2;
    const radius = (half * half + rise * rise) / (2 * rise);
    const limit = Math.asin(half / radius), springCentre = springY + rise - radius;
    const intervals = 2 * Math.max(4, Math.floor(limit * radius / .24)) + 1;
    const uv: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const normal = (u: number, y: number, v: number) => along === 'x' ? { x: u, y, z: v } : { x: v, y, z: u };
    for (const side of (bothFaces ? [-1, 1] : [-1])) {
      const plane = side < 0 ? face : face + depth, outer = plane + side * .105;
      const point = (angle: number, r: number, v: number) =>
        normal(centre + Math.sin(angle) * r, springCentre + Math.cos(angle) * r, v);
      const inner = radius + .004;
      for (let i = 0; i < intervals; i++) {
        const segment = 2 * limit / intervals, mortar = .006 / radius;
        const a = -limit + i * segment + mortar, c = a + segment - mortar * 2, middle = (a + c) / 2;
        const key = i === (intervals - 1) / 2, rim = inner + (key ? .235 : .172);
        const wedge = new MeshDraft();
        for (const [v, sign] of [[outer, side], [plane, -side]]) {
          wedge.quad([point(a, inner, v), point(c, inner, v), point(c, rim, v), point(a, rim, v)], normal(0, 0, sign), uv);
        }
        for (const [r, sign] of [[inner, -1], [rim, 1]]) {
          wedge.quad([point(a, r, plane), point(c, r, plane), point(c, r, outer), point(a, r, outer)],
            normal(Math.sin(middle) * sign, Math.cos(middle) * sign, 0), uv);
        }
        for (const [angle, sign] of [[a, -1], [c, 1]]) {
          wedge.quad([point(angle, inner, plane), point(angle, rim, plane), point(angle, rim, outer), point(angle, inner, outer)],
            normal(Math.cos(angle) * sign, -Math.sin(angle) * sign, 0), uv);
        }
        surface(wedge.build(`${name}-voussoir-${side}-${i}`, scene), 'stone', key ? '#decaab' : i % 3 ? '#c2ad88' : '#cfba98');
      }
    }
  };
  const flush = () => {
    for (const [color, draft] of foliage) {
      const m = b.detail(draft.build(`fontessa-leaves-${color}`, scene), color);
      m.metadata = { ...(m.metadata ?? {}), castShadow: false, skipVolumeDepth: true };
    }
    foliage.clear();
  };
  return { leaf, flower, planting, pot, tree, prism, arch, beam, surface, flush };
}
