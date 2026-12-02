import { CreateSphereVertexData, Mesh, MeshBuilder, Vector3, VertexBuffer, VertexData, type FloatArray, type IndicesArray, type Scene } from '@babylonjs/core';

/**
 * Shared first-person arm/hand geometry and carried equipment shapes.
 * Hit volumes and ballistics remain strictly simulation-side (`fpsLiveBallistics.ts`).
 */

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const bump = (t: number, centre: number, width: number) => {
  const u = (t - centre) / Math.max(1e-4, width);
  return Math.abs(u) >= 1 ? 0 : (1 - u * u) * (1 - u * u);
};

function recomputeNormalsAndRefresh(mesh: Mesh, positions: FloatArray, indices: IndicesArray): void {
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
  mesh.updateVerticesData(VertexBuffer.NormalKind, normals);
  mesh.refreshBoundingInfo();
}

const roundedTemplates = new Map<string, { positions: Float32Array; indices: Uint32Array; normals: Float32Array; uvs: Float32Array }>();

/**
 * A unit box (1 x 1 x 1) with rounded edges and corners: a sphere pushed toward the box faces
 * (superellipsoid). `squareness` near 0 is a sphere, near 1 a sharp box.
 */
function roundedBoxTemplate(segments: number, squareness: number) {
  const key = `${segments}:${squareness}`;
  const cached = roundedTemplates.get(key);
  if (cached) return cached;
  const sphere = CreateSphereVertexData({ diameter: 1, segments });
  const source = sphere.positions!, positions = new Float32Array(source.length);
  const exponent = 1 - squareness;
  for (let i = 0; i < source.length; i++) {
    const u = source[i] * 2;
    positions[i] = Math.sign(u) * Math.pow(Math.abs(u), exponent) * .5;
  }
  const indices = Uint32Array.from(sphere.indices!);
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const template = { positions, indices, normals: Float32Array.from(normals), uvs: Float32Array.from(sphere.uvs ?? []) };
  roundedTemplates.set(key, template);
  return template;
}

/**
 * Human build shared by the operative mesh, its animation and the hit volumes in `fpsLiveBallistics.ts`.
 * The torso pivot is scaled wider and deeper than the original lathe (a real chest with a vest is about
 * 0.4 m across and 0.26 m deep), the shoulder joints sit out at the deltoids, and the hit volumes are
 * sized to stay inside this silhouette.
 */
export const OPERATIVE_BUILD = {
  /** Shoulder joint distance from the body centre line (m). */ shoulderX: .205,
  /** Torso pivot scale: across, up, front-to-back. */ torsoScale: [1.1, 1, 1.28] as const,
} as const;

/** A rounded box of unit size (scale it like `CreateBox({width:1,height:1,depth:1})`). */
export function createRoundedOperativeBox(name: string, scene: Scene, small = false, large = false): Mesh {
  const template = roundedBoxTemplate(small ? 2 : large ? 4 : 3, .72);
  const data = new VertexData();
  data.positions = template.positions.slice();
  data.indices = template.indices.slice();
  data.normals = template.normals.slice();
  if (template.uvs.length) data.uvs = template.uvs.slice();
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh, true);
  return mesh;
}

const roundedCylinderTemplates = new Map<string, { positions: Float32Array; indices: Uint32Array; normals: Float32Array; uvs: Float32Array }>();

/**
 * A unit cylinder (height 1, bottom diameter 1, top diameter `topScale`) whose rims are rolled instead of
 * cut: a superquadric that stays round around the axis and flattens toward the caps.
 */
export function createRoundedOperativeCylinder(name: string, scene: Scene, topScale = 1, small = false): Mesh {
  const segments = small ? 3 : 4, key = `${segments}:${Math.round(topScale * 1000)}`;
  let template = roundedCylinderTemplates.get(key);
  if (!template) {
    const sphere = CreateSphereVertexData({ diameter: 1, segments });
    const source = sphere.positions!, positions = new Float32Array(source.length);
    const exponent = .22;
    for (let i = 0; i < source.length; i += 3) {
      const x = source[i] * 2, y = source[i + 1] * 2, z = source[i + 2] * 2;
      const r = Math.hypot(x, z), radial = r > 1e-6 ? Math.pow(r, exponent) / r : 0;
      const ny = Math.sign(y) * Math.pow(Math.abs(y), exponent);
      const taper = 1 + (topScale - 1) * (ny * .5 + .5);
      positions[i] = x * radial * .5 * taper;
      positions[i + 1] = ny * .5;
      positions[i + 2] = z * radial * .5 * taper;
    }
    const indices = Uint32Array.from(sphere.indices!);
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    template = { positions, indices, normals: Float32Array.from(normals), uvs: Float32Array.from(sphere.uvs ?? []) };
    roundedCylinderTemplates.set(key, template);
  }
  const data = new VertexData();
  data.positions = template.positions.slice();
  data.indices = template.indices.slice();
  data.normals = template.normals.slice();
  if (template.uvs.length) data.uvs = template.uvs.slice();
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh, true);
  return mesh;
}



function bakeScale(mesh: Mesh, sx: number, sy: number, sz: number): void {
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  const indices = mesh.getIndices();
  if (!positions || !indices) return;
  for (let i = 0; i < positions.length; i += 3) { positions[i] *= sx; positions[i + 1] *= sy; positions[i + 2] *= sz; }
  recomputeNormalsAndRefresh(mesh, positions, indices);
}



/**
 * Anatomically sculpted 3D hand/palm: tapered wrist, dorsal metacarpal arch, cupped palm interior,
 * and slight ulnar slope across the pinky edge.
 */
export function createOperativeHand(name: string, scene: Scene, width: number, height: number, depth: number, side: number): Mesh {
  const mesh = createRoundedOperativeBox(name, scene, false, false);
  bakeScale(mesh, width, height, depth);
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  const indices = mesh.getIndices();
  if (!positions || !indices) return mesh;
  const hw = width * .5, hh = height * .5;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    const yn = y / Math.max(1e-4, hh); // -1 knuckles .. +1 wrist
    const xn = (x * side) / Math.max(1e-4, hw); // -1 inner/thumb .. +1 outer/pinky
    const wristTaper = 1 - .14 * clamp01((yn - .25) / .75);
    // Slight ulnar drop on pinky edge toward distal knuckles
    const ulnarDrop = xn > 0 && yn < -.1 ? .0045 * xn * clamp01((-yn - .1) / .9) : 0;
    // Slight dorsal arch (convex back z > 0, gentle palm cup z < 0)
    const archZ = (.0035 - .0025 * bump(xn, 0, 1)) * (1 - Math.abs(yn) * .5);
    positions[i] = x * wristTaper;
    positions[i + 1] = y + ulnarDrop;
    positions[i + 2] = z + archZ;
  }
  recomputeNormalsAndRefresh(mesh, positions, indices);
  return mesh;
}

/**
 * A limb segment centred on its origin: tapered from `topDiameter` to `bottomDiameter` over `height`, with
 * rounded (half-ellipsoid) ends so joints read as flesh rather than cut tubes. Built updatable so the
 * existing muscle profiles can sculpt it.
 */
export function createCapsuleLimb(name: string, scene: Scene, topDiameter: number, bottomDiameter: number, height: number, tessellation = 18, rings = 10): Mesh {
  const rt = topDiameter / 2, rb = bottomDiameter / 2, half = height / 2;
  const capTop = rt * .55, capBottom = rb * .55;
  const shape: Vector3[] = [];
  const capSteps = 4;
  // Bottom cap: from the pole up to the bottom rim.
  for (let i = 0; i <= capSteps; i++) {
    const a = (i / capSteps) * Math.PI / 2;
    shape.push(new Vector3(Math.max(1e-4, Math.sin(a) * rb), -half - Math.cos(a) * capBottom + capBottom * .35, 0));
  }
  for (let i = 1; i < rings; i++) {
    const t = i / rings;
    shape.push(new Vector3(rb + (rt - rb) * t, -half + capBottom * .35 + (height - (capBottom + capTop) * .35) * t, 0));
  }
  for (let i = capSteps; i >= 0; i--) {
    const a = (i / capSteps) * Math.PI / 2;
    shape.push(new Vector3(Math.max(1e-4, Math.sin(a) * rt), half + Math.cos(a) * capTop - capTop * .35, 0));
  }
  return MeshBuilder.CreateLathe(name, { shape, tessellation, updatable: true, closed: true }, scene);
}
