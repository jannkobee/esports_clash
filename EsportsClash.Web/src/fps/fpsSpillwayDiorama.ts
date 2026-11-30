import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial, Texture, type Scene } from '@babylonjs/core';
import { liveBoxSurfaceUV, LIVE_SURFACE_BOX_WRAP, LIVE_SURFACE_METRES, type LiveSurface, type LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { MeshDraft } from './fpsVillageMeshDraft.ts';

export interface SpillwayDioramaContext {
  scene: Scene;
  material: (color: string) => StandardMaterial;
  surfaces?: LiveSurfaceLibrary;
  register: <T extends Mesh>(mesh: T, cutaway?: boolean) => T;
  detailMesh: <T extends Mesh>(mesh: T, color: string, surface?: LiveSurface, cutaway?: boolean) => T;
  box: (
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    surface?: LiveSurface,
    cutaway?: boolean,
  ) => Mesh;
  waterTextures: Texture[];
   addDisposableMaterial: (mat: StandardMaterial) => void;
  addDisposableTexture: (tex: Texture) => void;
}

/**
 * Helper to create a tilted/rotated box in world space for curved pathways, angled walls, and rock strata.
 */
export function angledBox(
  ctx: SpillwayDioramaContext,
  name: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  yaw: number,
  color: string,
  surface?: LiveSurface,
  cutaway = false,
  pitch = 0,
  roll = 0,
): Mesh {
  const m = ctx.box(name, x, y, z, w, h, d, color, surface, cutaway);
  if (pitch || yaw || roll) m.rotation.set(pitch, yaw, roll);
  return m;
}

/**
 * Helper to create an extruded polygon slab (e.g. irregularly shaped diorama platforms, lawns, and sandy mounds)
 * with top face and vertical side skirts.
 */
export function buildPolygonPlatform(
  ctx: SpillwayDioramaContext,
  name: string,
  points: readonly [number, number][],
  topY: number,
  bottomY: number,
  topColor: string,
  topSurface: LiveSurface,
  sideColor?: string,
  sideSurface: LiveSurface = 'concrete',
  castShadow = true,
): void {
  if (points.length < 3) return;
  const topDraft = new MeshDraft();
  let cx = 0;
  let cz = 0;
  for (const [px, pz] of points) {
    cx += px;
    cz += pz;
  }
  cx /= points.length;
  cz /= points.length;
  const topScale = LIVE_SURFACE_METRES[topSurface] || 4;

  for (let i = 0; i < points.length; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[(i + 1) % points.length];
    topDraft.tri(
      [
        { x: cx, y: topY, z: cz },
        { x: x0, y: topY, z: z0 },
        { x: x1, y: topY, z: z1 },
      ],
      { x: 0, y: 1, z: 0 },
      [
        [cx / topScale, cz / topScale],
        [x0 / topScale, z0 / topScale],
        [x1 / topScale, z1 / topScale],
      ],
    );
  }
  const topMesh = ctx.detailMesh(topDraft.build(`${name}-top`, ctx.scene), topColor, topSurface);
  topMesh.metadata = { castShadow };

  if (topY > bottomY + 0.02 && sideColor) {
    const sideDraft = new MeshDraft();
    const sideScale = LIVE_SURFACE_METRES[sideSurface] || 4;
    let uAcc = 0;
    for (let i = 0; i < points.length; i++) {
      const [x0, z0] = points[i];
      const [x1, z1] = points[(i + 1) % points.length];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 1e-3) continue;
      // Outward normal for clockwise/counterclockwise polygon around (cx, cz)
      let nx = dz / segLen;
      let nz = -dx / segLen;
      const midX = (x0 + x1) / 2 - cx;
      const midZ = (z0 + z1) / 2 - cz;
      if (nx * midX + nz * midZ < 0) {
        nx = -nx;
        nz = -nz;
      }
      const u0 = uAcc / sideScale;
      const u1 = (uAcc + segLen) / sideScale;
      const v0 = bottomY / sideScale;
      const v1 = topY / sideScale;
      sideDraft.quad(
        [
          { x: x0, y: bottomY, z: z0 },
          { x: x1, y: bottomY, z: z1 },
          { x: x1, y: topY, z: z1 },
          { x: x0, y: topY, z: z0 },
        ],
        { x: nx, y: 0, z: nz },
        [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
        ],
      );
      uAcc += segLen;
    }
    const sideMesh = ctx.detailMesh(sideDraft.build(`${name}-skirt`, ctx.scene), sideColor, sideSurface);
    sideMesh.metadata = { castShadow };
  }
}

/**
 * Builds the Spillway Diorama Cutaway Base, Outer Retaining Cliff Skirt, District Pavements,
 * Curved Park Pathways, Main Municipal Roadway with Lane Markings, Canal Water Basin,
 * and Bombsite A & B Ground Stencils.
 */
export function buildSpillwayDioramaBase(ctx: SpillwayDioramaContext): { canalWaterMat: StandardMaterial } {
  const { scene, material, surfaces, register, detailMesh, box, waterTextures, addDisposableMaterial, addDisposableTexture } = ctx;
  const DIORAMA_BASE_Y = -6.2;

  // ===========================================================================
  // 1. Sculpted Diorama Cutaway Cliff Skirt & Platform Foundations
  // ===========================================================================
  // Instead of a 240x240 flat ground plane and 11.5m outer walls, Spillway sits on an architectural
  // cutaway diorama island with weathered dark concrete and rocky earth retaining walls descending to y = -6.2m.

  // 1A. Mid-Left Rounded Rock & Concrete Cliff Bastion under Pergola Gardens (x: -44..-20, z: -42..-16, top y = 2.8m)
  const pergolaBastionPts: [number, number][] = [
    [-36, -42.5],
    [-40.5, -40.5],
    [-43.2, -36.5],
    [-44.0, -31.0],
    [-43.2, -25.0],
    [-41.2, -20.0],
    [-41.0, -14.0],
    [-20.0, -14.0],
    [-20.0, -42.0],
  ];
  buildPolygonPlatform(ctx, 'sw-diorama-pergola-bastion', pergolaBastionPts, 2.8, DIORAMA_BASE_Y, '#5b7c42', 'grass', '#54534e', 'stone');

  // Sculpted dark rock strata & weathered cliff face details on the outer southwest bastion wall
  for (const [ri, [rx, ry, rz, rw, rh, rd, yaw, col]] of ([
    [-41.5, -1.8, -36.5, 4.2, 7.6, 2.2, 0.52, '#4c4b46'],
    [-43.3, -1.6, -31.0, 2.4, 7.8, 6.2, 0.08, '#53514b'],
    [-42.2, -1.7, -24.5, 2.4, 7.6, 5.8, -0.34, '#4a4944'],
    [-37.5, -2.0, -41.2, 5.6, 7.2, 2.2, 0.22, '#504e49'],
    [-33.0, -2.2, -42.4, 6.4, 6.8, 1.8, 0.04, '#5a5852'],
  ] as [number, number, number, number, number, number, number, string][]).entries()) {
    angledBox(ctx, `sw-cliff-rock-strata-${ri}`, rx, ry, rz, rw, rh, rd, yaw, col, 'stone');
  }
  // Upper stone coping along the curved pergola cliff rim
  const pergolaRimPts: [number, number][] = [
    [-32.0, -42.2],
    [-37.5, -41.5],
    [-41.2, -38.8],
    [-43.4, -34.2],
    [-43.6, -28.5],
    [-42.0, -22.5],
    [-40.8, -17.0],
  ];
  for (let i = 0; i < pergolaRimPts.length - 1; i++) {
    const [x0, z0] = pergolaRimPts[i];
    const [x1, z1] = pergolaRimPts[i + 1];
    const seg = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    angledBox(ctx, `sw-pergola-cliff-coping-${i}`, (x0 + x1) / 2, 2.96, (z0 + z1) / 2, 0.55, 0.36, seg + 0.25, yaw, '#948e82', 'stone');
  }

  // 1B. Upper-Left Curved Public Park & Promenade Platform (convex West Park polygon x: -43..-9.6, z: -14..45, top y = 5.6m)
  // Keeping this polygon strictly west of x = -9.6 leaves the Sunken Upper-West Canal Gorge (x: -9.6..4.5, z: 4.5..24.0) 100% open!
  const upperParkPts: [number, number][] = [
    [-41.0, -14.0],
    [-43.2, -7.0],
    [-43.5, 2.0],
    [-42.0, 12.0],
    [-39.2, 21.0],
    [-34.8, 29.5],
    [-29.2, 37.5],
    [-22.5, 44.5],
    [-9.6, 44.5],
    [-9.6, -14.0],
  ];
  buildPolygonPlatform(ctx, 'sw-diorama-upper-park', upperParkPts, 5.58, DIORAMA_BASE_Y, '#5b7c42', 'grass', '#5e5d58', 'concrete');
  // Solid concrete deck for Mid East & Squeaky Service Terrace (x: -9.6..10.6, z: -14.0..4.5, y = 5.6m)
  box('sw-mid-squeaky-terrace-slab', 0.5, 2.8, -4.75, 20.2, 5.6, 18.5, '#7c7e7b', 'concrete');
  box('sw-mid-squeaky-terrace-top', 0.5, 5.59, -4.75, 20.2, 0.04, 18.5, '#b8ada0', 'paving').metadata = { castShadow: false };

  // Stone perimeter coping & low retaining parapet along the curved north-west park edge
  const upperRimPts: [number, number][] = [
    [-41.0, -14.0],
    [-43.2, -7.0],
    [-43.5, 2.0],
    [-42.0, 12.0],
    [-39.2, 21.0],
    [-34.8, 29.5],
    [-29.2, 37.5],
    [-22.5, 44.5],
    [-14.0, 49.0],
  ];
  for (let i = 0; i < upperRimPts.length - 1; i++) {
    const [x0, z0] = upperRimPts[i];
    const [x1, z1] = upperRimPts[i + 1];
    const seg = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    angledBox(ctx, `sw-upper-park-coping-${i}`, mx, 5.84, mz, 0.58, 0.52, seg + 0.3, yaw, '#9d978c', 'stone');
    // White/galvanized park perimeter safety railing on top of the stone coping
    angledBox(ctx, `sw-upper-park-rail-top-${i}`, mx, 6.48, mz, 0.07, 0.06, seg + 0.1, yaw, '#d5dad8', 'metal');
    angledBox(ctx, `sw-upper-park-rail-mid-${i}`, mx, 6.24, mz, 0.05, 0.05, seg + 0.1, yaw, '#c2c8c6', 'metal');
  }

  // 1C. Upper-Center & Upper-Right Roadway + Municipal Service Compound Platform (y = 5.6m)
  const northCompoundPts: [number, number][] = [
    [-22.5, 44.5],
    [-12.0, 49.5],
    [4.0, 53.8],
    [16.0, 54.5],
    [28.5, 54.0],
    [33.8, 49.5],
    [34.2, 37.0],
    [29.5, 31.0],
    [4.5, 31.0],
    [4.5, 24.0],
    [-28.0, 24.0],
  ];
  buildPolygonPlatform(ctx, 'sw-diorama-north-compound', northCompoundPts, 5.58, DIORAMA_BASE_Y, '#989792', 'concrete', '#5f615e', 'concrete');

  // 1D. Lower-Left T Spawn Service Yard & Fountain Plaza Platform (y = 2.8m)
  const lowerLeftPts: [number, number][] = [
    [-21.0, -53.8],
    [-21.0, -43.0],
    [-24.0, -42.0],
    [-24.0, -14.0],
    [11.0, -14.0],
    [11.0, -35.5],
    [16.5, -35.5],
    [16.5, -51.5],
    [6.0, -54.5],
    [-8.0, -54.5],
  ];
  buildPolygonPlatform(ctx, 'sw-diorama-service-yard', lowerLeftPts, 2.78, DIORAMA_BASE_Y, '#9b968c', 'concrete', '#595853', 'concrete');

  // Stepped jagged diorama front cutaway edge along the bottom of T Service Yard (matching reference bottom edge!)
  for (const [si, [sx, sz, sw, sd, topH]] of ([
    [-14.5, -51.5, 13.0, 6.5, 2.8],
    [-3.0, -52.8, 11.0, 5.8, 2.8],
    [6.5, -53.6, 9.5, 5.5, 2.8],
    [14.5, -51.8, 7.5, 6.2, 2.5],
    [20.5, -49.2, 6.8, 6.8, 1.4],
  ] as [number, number, number, number, number][]).entries()) {
    const h = topH - DIORAMA_BASE_Y;
    box(`sw-diorama-front-step-${si}`, sx, DIORAMA_BASE_Y + h / 2, sz, sw, h, sd, si % 2 ? '#5d5b55' : '#67655e', 'concrete');
    box(`sw-diorama-front-coping-${si}`, sx, topH + 0.14, sz - sd / 2 + 0.22, sw, 0.28, 0.44, '#928e84', 'concrete');
  }

  // 1E. Lower-Right & Right-Center Level 0 Platform: Canal Surround, Pumping Station (Site B) & Drainage Area (top y = -0.35m under water, dry embankments at y = 0.02m)
  const lowerEastPts: [number, number][] = [
    [-10.0, -48.0],
    [19.5, -50.8],
    [25.5, -45.5],
    [32.5, -47.2],
    [40.5, -37.0],
    [39.5, -24.0],
    [47.2, -16.5],
    [47.2, -5.0],
    [45.8, 36.5],
    [32.0, 42.0],
    [-10.0, 42.0],
  ];
  buildPolygonPlatform(ctx, 'sw-diorama-lower-east', lowerEastPts, -0.36, DIORAMA_BASE_Y, '#3a4642', 'stone', '#585a58', 'concrete');

  // Dry Level-0 concrete embankments & drainage aprons above the recessed -0.36m canal bed
  box('sw-east-canal-quay-south', 28.5, -0.16, -34.5, 22.5, 0.38, 22.0, '#888a86', 'concrete');
  box('sw-east-canal-quay-east', 39.5, -0.14, -6.0, 15.0, 0.42, 36.0, '#848683', 'concrete');
  box('sw-b-yard-subbase', 30.5, -0.16, 26.0, 30.0, 0.36, 26.0, '#868884', 'concrete');

  // Two Rust-Orange Drainage Outflow Pipes protruding from the far-right cutaway wall (x = 47.2, z = -13..-10)
  for (const [pi, pz] of [-12.2, -10.6].entries()) {
    const pipe = detailMesh(
      MeshBuilder.CreateCylinder(`sw-cutaway-outflow-pipe-${pi}`, { height: 3.4, diameter: 0.92, tessellation: 16 }, scene),
      '#c46432',
      'metal',
    );
    pipe.rotation.z = Math.PI / 2 - 0.12;
    pipe.position.set(47.6, -1.5, pz);
    const collar = detailMesh(
      MeshBuilder.CreateTorus(`sw-cutaway-outflow-collar-${pi}`, { diameter: 1.02, thickness: 0.12, tessellation: 16 }, scene),
      '#8f4622',
      'metal',
    );
    collar.rotation.z = Math.PI / 2;
    collar.position.set(47.2, -1.42, pz);
    // Foaming water spill emerging from the pipe mouth
    const spill = detailMesh(
      MeshBuilder.CreateCylinder(`sw-cutaway-outflow-spill-${pi}`, { height: 2.6, diameterTop: 0.56, diameterBottom: 1.15, tessellation: 12 }, scene),
      '#d5e4e2',
    );
    spill.position.set(48.8, -2.85, pz);
    spill.metadata = { castShadow: false };
  }

  // ===========================================================================
  // 2. Central Canal Basin, Sunken Water Gorges & Animated Water Surfaces
  // ===========================================================================
  const flowTex = new DynamicTexture('spillway-canal-flow', { width: 512, height: 256 }, scene, false);
  addDisposableTexture(flowTex);
  const fCtx = flowTex.getContext() as unknown as CanvasRenderingContext2D;
  fCtx.fillStyle = '#2b4740';
  fCtx.fillRect(0, 0, 512, 256);
  // Subtle dark olive-teal water depth mottling and surface current ripples
  for (let i = 0; i < 64; i++) {
    fCtx.fillStyle = i % 2 ? 'rgba(34, 60, 53, 0.38)' : 'rgba(58, 94, 84, 0.28)';
    fCtx.beginPath();
    fCtx.ellipse((i * 83) % 512, (i * 47) % 256, 36 + (i % 5) * 10, 10 + (i % 3) * 4, 0.2, 0, Math.PI * 2);
    fCtx.fill();
  }
  for (let i = 0; i < 48; i++) {
    fCtx.strokeStyle = i % 4 === 0 ? 'rgba(205, 226, 220, 0.55)' : i % 2 ? 'rgba(95, 138, 126, 0.48)' : 'rgba(148, 184, 174, 0.42)';
    fCtx.lineWidth = i % 4 === 0 ? 2.4 : 1.5;
    fCtx.beginPath();
    const sx = (i * 73) % 460;
    const sy = (i * 41) % 240;
    fCtx.moveTo(sx, sy);
    fCtx.bezierCurveTo(sx + 18, sy + 6, sx + 36, sy - 6, sx + 56, sy + 2);
    fCtx.stroke();
  }
  flowTex.update();
  flowTex.wrapU = flowTex.wrapV = Texture.WRAP_ADDRESSMODE;
  flowTex.uScale = 5;
  flowTex.vScale = 4;
  waterTextures.push(flowTex);

  const canalWaterMat = surfaces ? surfaces.water('#2d4c45') : new StandardMaterial('spillway-water-mat', scene);
  canalWaterMat.diffuseTexture = flowTex;
  canalWaterMat.alpha = 0.94;
  canalWaterMat.specularColor = new Color3(0.48, 0.62, 0.58);
  canalWaterMat.specularPower = 84;

  // Canal basins sitting cleanly above the -0.36m canal bed with zero Z-fighting:
  // 1) Main lower canal basin (x: 9.5..33.5, z: -26.5..-3.5)
  // 2) Upper connector & B-west canal channel (x: 11.5..21.5, z: -5.0..15.5)
  // 3) Sunken upper-west gorge below Bombsite A bridge (x: -9.8..4.5, z: 4.5..24.2)
  // 4) Northeast canal gorge between Bombsite A and Control Deck (x: 4.5..15.8, z: 13.5..29.5)
  const waterBasins: { id: string; minX: number; maxX: number; minZ: number; maxZ: number; waterY: number; bedY: number }[] = [
    { id: 'canal-main-water', minX: 9.5, maxX: 32.5, minZ: -26.5, maxZ: -3.5, waterY: 0.04, bedY: -0.30 },
    { id: 'canal-short-gutter', minX: 11.5, maxX: 21.5, minZ: -4.5, maxZ: 15.5, waterY: 0.04, bedY: -0.28 },
    { id: 'canal-a-west-gorge', minX: -9.6, maxX: 4.4, minZ: 4.6, maxZ: 24.0, waterY: 0.35, bedY: 0.02 },
    { id: 'canal-ab-east-gorge', minX: 4.5, maxX: 15.6, minZ: 13.5, maxZ: 29.2, waterY: 0.25, bedY: -0.10 },
  ];

  for (const vol of waterBasins) {
    const w = vol.maxX - vol.minX;
    const d = vol.maxZ - vol.minZ;
    const cx = (vol.minX + vol.maxX) / 2;
    const cz = (vol.minZ + vol.maxZ) / 2;
    const bed = MeshBuilder.CreateGround(`${vol.id}-bed`, { width: w + 0.4, height: d + 0.4 }, scene);
    bed.position.set(cx, vol.bedY, cz);
    bed.material = surfaces ? surfaces.material('stone', '#384642') : material('#384642');
    bed.metadata = { castShadow: false };
    register(bed);

    const water = MeshBuilder.CreateGround(`${vol.id}-plane`, { width: w, height: d }, scene);
    water.position.set(cx, vol.waterY, cz);
    water.material = canalWaterMat;
    water.metadata = { castShadow: false };
    register(water);
  }

  // Whitewater turbulent foam plumes below the culvert arches (matching the white water splashes in the reference!)
  const foamTex = new DynamicTexture('sw-canal-foam-tex', { width: 256, height: 256 }, scene, false);
  addDisposableTexture(foamTex);
  const fmCtx = foamTex.getContext() as unknown as CanvasRenderingContext2D;
  fmCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 45; i++) {
    const rad = 8 + (i % 6) * 7;
    const gx = 45 + ((i * 37) % 166);
    const gy = 45 + ((i * 53) % 166);
    const grad = fmCtx.createRadialGradient(gx, gy, 1, gx, gy, rad);
    grad.addColorStop(0, 'rgba(235, 246, 242, 0.72)');
    grad.addColorStop(0.6, 'rgba(182, 212, 204, 0.35)');
    grad.addColorStop(1, 'rgba(70, 110, 100, 0)');
    fmCtx.fillStyle = grad;
    fmCtx.beginPath();
    fmCtx.arc(gx, gy, rad, 0, Math.PI * 2);
    fmCtx.fill();
  }
  foamTex.update();
  foamTex.hasAlpha = true;
  const foamMat = new StandardMaterial('sw-canal-foam-mat', scene);
  addDisposableMaterial(foamMat);
  foamMat.diffuseTexture = foamTex;
  foamMat.useAlphaFromDiffuseTexture = true;
  foamMat.specularColor = Color3.Black();
  foamMat.zOffset = -1.2;

  for (const [fi, [fx, fy, fz, fw, fd]] of ([
    [20.5, 0.065, -7.8, 8.2, 6.8],
    [15.5, 0.065, -18.0, 7.2, 6.2],
    [-2.5, 0.38, 14.2, 8.5, 8.5],
    [10.2, 0.28, 21.0, 6.2, 6.8],
  ] as [number, number, number, number, number][]).entries()) {
    const foam = MeshBuilder.CreateGround(`sw-canal-foam-${fi}`, { width: fw, height: fd }, scene);
    foam.position.set(fx, fy, fz);
    foam.material = foamMat;
    foam.metadata = { castShadow: false };
    register(foam);
  }

  // Submerged & emergent river rocks in the main canal basin
  for (const [ri, [rx, rz, rw, rh]] of ([
    [14.2, -21.5, 1.1, 0.32],
    [16.8, -16.2, 0.85, 0.28],
    [24.5, -19.8, 1.25, 0.35],
    [27.2, -16.0, 0.95, 0.30],
    [12.4, -11.5, 0.9, 0.26],
  ] as [number, number, number, number][]).entries()) {
    const rock = detailMesh(
      MeshBuilder.CreateCylinder(`sw-canal-stone-${ri}`, { height: rh, diameterTop: rw * 0.7, diameterBottom: rw, tessellation: 7 }, scene),
      ri % 2 ? '#59635e' : '#4a544f',
      'stone',
    );
    rock.position.set(rx, -0.12 + rh / 2, rz);
  }

  // ===========================================================================
  // 3. Curved Park Pathways, Concentric Fountain Plaza & Stone Courtyards
  // ===========================================================================
  // 3A. Concentric Circular Fountain Plaza at (-15.5, -29.5, y = 2.8m)
  const plazaTex = new DynamicTexture('sw-fountain-plaza-tex', { width: 512, height: 512 }, scene, false);
  addDisposableTexture(plazaTex);
  const pCtx = plazaTex.getContext() as unknown as CanvasRenderingContext2D;
  pCtx.fillStyle = '#c2b6a4';
  pCtx.fillRect(0, 0, 512, 512);
  // Radial cobble rings around center (256, 256)
  for (const [rad, col, lw] of [
    [242, '#9e9282', 8],
    [224, '#d2c8b8', 18],
    [194, '#b5a896', 24],
    [156, '#cfc4b4', 16],
    [122, '#9c9080', 10],
  ] as [number, string, number][]) {
    pCtx.strokeStyle = col;
    pCtx.lineWidth = lw;
    pCtx.beginPath();
    pCtx.arc(256, 256, rad, 0, Math.PI * 2);
    pCtx.stroke();
  }
  // Radial spoke joints
  pCtx.strokeStyle = 'rgba(110, 98, 84, 0.45)';
  pCtx.lineWidth = 2;
  for (let a = 0; a < 24; a++) {
    const th = (a * Math.PI) / 12;
    pCtx.beginPath();
    pCtx.moveTo(256 + Math.cos(th) * 85, 256 + Math.sin(th) * 85);
    pCtx.lineTo(256 + Math.cos(th) * 246, 256 + Math.sin(th) * 246);
    pCtx.stroke();
  }
  plazaTex.update();
  const plazaMat = new StandardMaterial('sw-fountain-plaza-mat', scene);
  addDisposableMaterial(plazaMat);
  plazaMat.diffuseTexture = plazaTex;
  plazaMat.specularColor = new Color3(0.05, 0.05, 0.04);
  plazaMat.zOffset = -0.8;
  const fountainPlazaDisc = MeshBuilder.CreateDisc('sw-fountain-plaza-disc', { radius: 6.8, tessellation: 36 }, scene);
  fountainPlazaDisc.rotation.x = Math.PI / 2;
  fountainPlazaDisc.position.set(-15.5, 2.818, -29.5);
  fountainPlazaDisc.material = plazaMat;
  fountainPlazaDisc.metadata = { castShadow: false };
  register(fountainPlazaDisc);

  // 3B. Curved Sand/Brick Park Pathways with Raised Stone Curbs (Lower Gardens & Upper Promenade)
  const buildCurvedPath = (id: string, pts: readonly [number, number][], y: number, width: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      const mx = (x0 + x1) / 2;
      const mz = (z0 + z1) / 2;
      // Warm sand-brick paving ribbon
      const seg = angledBox(ctx, `${id}-seg-${i}`, mx, y + 0.015, mz, width, 0.04, len + 0.65, yaw, '#c6b7a3', 'paving');
      seg.metadata = { castShadow: false };
      // Raised stone edge curbs on both sides of the curved path
      const nx = Math.cos(yaw) * (width / 2 + 0.14);
      const nz = -Math.sin(yaw) * (width / 2 + 0.14);
      angledBox(ctx, `${id}-curb-l-${i}`, mx - nx, y + 0.055, mz - nz, 0.26, 0.11, len + 0.5, yaw, '#a29a8e', 'stone').metadata = { castShadow: false };
      angledBox(ctx, `${id}-curb-r-${i}`, mx + nx, y + 0.055, mz + nz, 0.26, 0.11, len + 0.5, yaw, '#a29a8e', 'stone').metadata = { castShadow: false };
    }
  };

  // Lower garden path winding from T-stairs around the Pergola lawn into the Circular Fountain Plaza
  buildCurvedPath(
    'sw-lower-garden-path',
    [
      [-14.5, -42.0],
      [-15.2, -35.5],
      [-15.5, -29.5],
      [-13.0, -21.0],
    ],
    2.8,
    4.2,
  );
  buildCurvedPath(
    'sw-pergola-loop-path',
    [
      [-18.5, -33.5],
      [-23.5, -36.5],
      [-29.5, -37.2],
      [-35.5, -34.0],
      [-36.2, -26.5],
      [-34.8, -20.5],
    ],
    2.8,
    3.1,
  );

  // Upper Promenade curved pathway winding along the lush upper-left park up to the Main Roadway
  buildCurvedPath(
    'sw-upper-promenade-path',
    [
      [-35.0, -14.0],
      [-37.5, -6.5],
      [-38.2, 2.5],
      [-36.5, 11.5],
      [-32.8, 20.5],
      [-27.5, 29.0],
      [-21.5, 36.8],
      [-15.5, 42.5],
    ],
    5.6,
    4.6,
  );

  // Mid Cobblestone Courtyard Plaza (x: -22..4.2, z: -14..4.5, y = 5.6m)
  const midPlaza = box('sw-mid-cobble-plaza', -9.2, 5.605, -4.75, 25.5, 0.04, 18.5, '#c4b8a5', 'paving');
  midPlaza.metadata = { castShadow: false };
  // Decorative stone border bands framing Mid Courtyard
  for (const [bi, [bx, bz, bw, bd]] of ([
    [-9.2, -13.4, 25.5, 0.45],
    [-9.2, -5.0, 25.5, 0.38],
    [-9.2, 3.8, 25.5, 0.45],
    [-21.5, -4.75, 0.45, 18.5],
    [-10.0, -4.75, 0.38, 18.5],
    [3.5, -4.75, 0.45, 18.5],
  ] as [number, number, number, number][]).entries()) {
    box(`sw-mid-plaza-inlay-${bi}`, bx, 5.622, bz, bw, 0.03, bd, '#9e9588', 'stone').metadata = { castShadow: false };
  }

  // ===========================================================================
  // 4. Upper-Center Main Municipal Asphalt Roadway, Sidewalks & Road Markings
  // ===========================================================================
  const roadTex = new DynamicTexture('sw-municipal-road-tex', { width: 1024, height: 256 }, scene, false);
  addDisposableTexture(roadTex);
  const rCtx = roadTex.getContext() as unknown as CanvasRenderingContext2D;
  // Weathered dark gray asphalt base
  rCtx.fillStyle = '#4e5257';
  rCtx.fillRect(0, 0, 1024, 256);
  // Subtle asphalt wear tracks & aggregate mottling
  for (let i = 0; i < 120; i++) {
    rCtx.fillStyle = i % 2 ? 'rgba(64, 68, 73, 0.35)' : 'rgba(92, 96, 102, 0.25)';
    rCtx.fillRect((i * 79) % 1000, (i * 37) % 240, 38, 12);
  }
  // Top & bottom curb gutter lines
  rCtx.fillStyle = '#3d4044';
  rCtx.fillRect(0, 0, 1024, 12);
  rCtx.fillRect(0, 244, 1024, 12);
  // Continuous white edge lines and bicycle lane divider
  rCtx.strokeStyle = 'rgba(232, 234, 236, 0.82)';
  rCtx.lineWidth = 4;
  rCtx.beginPath();
  rCtx.moveTo(20, 22);
  rCtx.lineTo(960, 22);
  rCtx.moveTo(20, 234);
  rCtx.lineTo(960, 234);
  rCtx.stroke();

  // Dashed center lane line
  rCtx.setLineDash([36, 28]);
  rCtx.lineWidth = 5;
  rCtx.beginPath();
  rCtx.moveTo(40, 128);
  rCtx.lineTo(740, 128);
  rCtx.stroke();
  rCtx.setLineDash([]);

  // White directional straight-ahead arrow in lane (x ~ 540, y ~ 175)
  rCtx.fillStyle = 'rgba(236, 238, 240, 0.88)';
  rCtx.fillRect(510, 174, 68, 10);
  rCtx.beginPath();
  rCtx.moveTo(612, 179);
  rCtx.lineTo(574, 158);
  rCtx.lineTo(574, 200);
  rCtx.closePath();
  rCtx.fill();

  // White bicycle lane stencil icon (x ~ 310, y ~ 180)
  rCtx.strokeStyle = 'rgba(236, 238, 240, 0.86)';
  rCtx.lineWidth = 4.5;
  rCtx.beginPath();
  rCtx.arc(292, 188, 15, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.beginPath();
  rCtx.arc(338, 188, 15, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.beginPath();
  rCtx.moveTo(292, 188);
  rCtx.lineTo(310, 168);
  rCtx.lineTo(334, 168);
  rCtx.lineTo(315, 188);
  rCtx.closePath();
  rCtx.moveTo(338, 188);
  rCtx.lineTo(330, 158);
  rCtx.lineTo(340, 158);
  rCtx.stroke();

  // Bold 7-stripe Pedestrian Zebra Crossing on the right side of the road (x: 775..865)
  rCtx.fillStyle = 'rgba(238, 240, 242, 0.90)';
  for (let s = 0; s < 7; s++) {
    rCtx.fillRect(778 + s * 11, 30 + s * 29, 78, 18);
  }
  // Yellow/orange construction & service compound turn markings on far right (x: 895..1005)
  rCtx.strokeStyle = 'rgba(225, 168, 56, 0.85)';
  rCtx.lineWidth = 4;
  rCtx.setLineDash([16, 12]);
  rCtx.beginPath();
  rCtx.moveTo(890, 24);
  rCtx.lineTo(985, 232);
  rCtx.moveTo(925, 24);
  rCtx.lineTo(1015, 210);
  rCtx.stroke();
  rCtx.setLineDash([]);

  roadTex.update();
  roadTex.anisotropicFilteringLevel = 8;
  const roadMat = new StandardMaterial('sw-municipal-road-mat', scene);
  addDisposableMaterial(roadMat);
  roadMat.diffuseTexture = roadTex;
  roadMat.specularColor = new Color3(0.08, 0.08, 0.09);
  roadMat.zOffset = -1.0;

  // Main Roadway Carriageway angled along the upper edge of the diorama (matching the reference!)
  const roadYaw = -0.14; // gentle natural municipal road angle across the top
  const roadPlane = MeshBuilder.CreateGround('sw-main-road-surface', { width: 38.5, height: 8.6 }, scene);
  roadPlane.position.set(-4.5, 5.622, 44.8);
  roadPlane.rotation.y = roadYaw;
  roadPlane.material = roadMat;
  roadPlane.metadata = { castShadow: false };
  register(roadPlane);

  // North & South Concrete Sidewalks with Raised Curbs along the Main Roadway
  angledBox(ctx, 'sw-road-sidewalk-north', -4.0, 5.69, 50.1, 39.2, 0.16, 2.4, roadYaw, '#9fa19c', 'concrete');
  angledBox(ctx, 'sw-road-curb-north', -4.2, 5.71, 48.95, 39.2, 0.18, 0.32, roadYaw, '#b5b4ac', 'stone');
  angledBox(ctx, 'sw-road-sidewalk-south', -5.1, 5.69, 39.6, 37.5, 0.16, 2.2, roadYaw, '#9fa19c', 'concrete');
  angledBox(ctx, 'sw-road-curb-south', -4.9, 5.71, 40.65, 37.5, 0.18, 0.32, roadYaw, '#b5b4ac', 'stone');

  // Cast-iron storm drainage grates along the roadway curb gutters
  for (const gx of [-18, -9, 0, 8]) {
    const gz = 40.9 - gx * Math.sin(roadYaw);
    angledBox(ctx, `sw-road-drain-grate-${gx}`, gx, 5.635, gz, 0.9, 0.03, 0.48, roadYaw, '#2e3336', 'metal').metadata = { castShadow: false };
  }

  // Service Access Road branching south-east from Main Roadway into CT Compound (x: 8..16, z: 32..46)
  const accessRoad = angledBox(ctx, 'sw-ct-service-driveway', 12.2, 5.615, 38.5, 5.4, 0.04, 16.5, 0.08, '#959189', 'paving');
  accessRoad.metadata = { castShadow: false };
  angledBox(ctx, 'sw-ct-driveway-curb-w', 9.3, 5.74, 38.5, 0.42, 0.28, 16.5, 0.08, '#8a8983', 'concrete');
  angledBox(ctx, 'sw-ct-driveway-curb-e', 15.1, 5.74, 38.5, 0.42, 0.28, 16.5, 0.08, '#8a8983', 'concrete');

  // ===========================================================================
  // 5. Bombsite A Terrace, Bombsite B Yard, T Service Yard & Drainage Grounds
  // ===========================================================================
  // Helper for circular orange bombsite ground stencil (`(A)` and `(B)`) matching the reference image!
  const createCircularSiteMarker = (site: 'A' | 'B', cx: number, y: number, cz: number, diameter: number) => {
    const tex = new DynamicTexture(`sw-circle-site-${site}`, { width: 512, height: 512 }, scene, false);
    addDisposableTexture(tex);
    const sCtx = tex.getContext() as unknown as CanvasRenderingContext2D;
    sCtx.clearRect(0, 0, 512, 512);
    // Outer rust-orange ring
    sCtx.strokeStyle = 'rgba(218, 96, 52, 0.88)';
    sCtx.lineWidth = 24;
    sCtx.beginPath();
    sCtx.arc(256, 256, 206, 0, Math.PI * 2);
    sCtx.stroke();
    // Subtle inner ring accent
    sCtx.strokeStyle = 'rgba(218, 96, 52, 0.35)';
    sCtx.lineWidth = 6;
    sCtx.beginPath();
    sCtx.arc(256, 256, 178, 0, Math.PI * 2);
    sCtx.stroke();
    // Bold stencil letter A or B
    sCtx.fillStyle = 'rgba(218, 96, 52, 0.90)';
    sCtx.font = 'bold 260px Arial';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillText(site, 256, 268);
    tex.update();
    tex.hasAlpha = true;
    tex.anisotropicFilteringLevel = 8;

    const mat = new StandardMaterial(`sw-circle-site-mat-${site}`, scene);
    addDisposableMaterial(mat);
    mat.diffuseTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.specularColor = Color3.Black();
    mat.zOffset = -1.6;
    const disc = MeshBuilder.CreateGround(`sw-site-marker-disc-${site}`, { width: diameter, height: diameter }, scene);
    disc.position.set(cx, y, cz);
    disc.material = mat;
    disc.metadata = { castShadow: false };
    register(disc);
  };

  // 5A. Bombsite A Elevated Administrative Terrace Paving & Marker (x: -22..4, z: 24..39, y = 5.6m)
  const aTerraceFloor = box('sw-a-terrace-paving', -9.5, 5.608, 31.2, 24.5, 0.04, 15.2, '#c5b8a4', 'paving');
  aTerraceFloor.metadata = { castShadow: false };
  createCircularSiteMarker('A', -12.5, 5.635, 31.0, 5.2);

  // Yellow painted tactical plant-zone framing lines on A terrace
  for (const [ai, [ax, az, aw, ad]] of ([
    [-12.5, 26.2, 11.5, 0.14],
    [-12.5, 35.8, 11.5, 0.14],
    [-18.2, 31.0, 0.14, 9.6],
    [-6.8, 31.0, 0.14, 9.6],
  ] as [number, number, number, number][]).entries()) {
    box(`sw-a-hazard-line-${ai}`, ax, 5.631, az, aw, 0.015, ad, '#d9a438').metadata = { castShadow: false };
  }

  // 5B. Bombsite B Pumping Station Concrete Service Yard & Hazard Markings (x: 19..44, z: 14..35, y = 0.0m)
  const bYardFloor = box('sw-b-pumping-yard-floor', 31.5, 0.008, 23.5, 25.5, 0.04, 22.0, '#9c988e', 'concrete');
  bYardFloor.metadata = { castShadow: false };
  createCircularSiteMarker('B', 30.8, 0.036, 19.8, 4.3);

  // Yellow hazard box & diagonal warning stripes on Bombsite B floor (matching the reference!)
  for (const [bi, [bx, bz, bw, bd]] of ([
    [30.0, 16.5, 11.2, 0.16],
    [30.0, 26.5, 11.2, 0.16],
    [24.4, 21.5, 0.16, 10.0],
    [35.6, 21.5, 0.16, 10.0],
    [25.5, 28.8, 8.2, 0.14],
    [25.5, 32.6, 8.2, 0.14],
  ] as [number, number, number, number][]).entries()) {
    box(`sw-b-hazard-line-${bi}`, bx, 0.032, bz, bw, 0.015, bd, '#d7a538').metadata = { castShadow: false };
  }

  // 5C. T Spawn Service Yard Dark Asphalt Loading Bay & Yellow Cross-Hatching (x: -18..6, z: -53..-44, y = 2.8m)
  const tYardAsphaltTex = new DynamicTexture('sw-t-yard-asphalt-tex', { width: 512, height: 256 }, scene, false);
  addDisposableTexture(tYardAsphaltTex);
  const tCtx = tYardAsphaltTex.getContext() as unknown as CanvasRenderingContext2D;
  tCtx.fillStyle = '#4a4e53';
  tCtx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 70; i++) {
    tCtx.fillStyle = i % 2 ? 'rgba(58, 62, 68, 0.4)' : 'rgba(82, 86, 92, 0.25)';
    tCtx.fillRect((i * 67) % 490, (i * 43) % 235, 34, 16);
  }
  // Yellow hazard loading boxes along the north wall of T Yard
  tCtx.strokeStyle = 'rgba(218, 168, 52, 0.82)';
  tCtx.lineWidth = 5;
  for (const bx of [190, 310]) {
    tCtx.strokeRect(bx, 18, 96, 52);
    tCtx.beginPath();
    tCtx.moveTo(bx, 18);
    tCtx.lineTo(bx + 96, 70);
    tCtx.moveTo(bx + 96, 18);
    tCtx.lineTo(bx, 70);
    tCtx.stroke();
  }
  // Yellow service lane border lines
  tCtx.beginPath();
  tCtx.moveTo(20, 228);
  tCtx.lineTo(480, 228);
  tCtx.stroke();
  tYardAsphaltTex.update();

  const tYardMat = new StandardMaterial('sw-t-yard-asphalt-mat', scene);
  addDisposableMaterial(tYardMat);
  tYardMat.diffuseTexture = tYardAsphaltTex;
  tYardMat.specularColor = new Color3(0.07, 0.07, 0.08);
  tYardMat.zOffset = -1.0;

  const tYardBay = MeshBuilder.CreateGround('sw-t-yard-loading-asphalt', { width: 19.5, height: 8.4 }, scene);
  tYardBay.position.set(-4.5, 2.816, -48.6);
  tYardBay.rotation.y = -0.16;
  tYardBay.material = tYardMat;
  tYardBay.metadata = { castShadow: false };
  register(tYardBay);

  // 5D. Lower-Right Exposed Drainage Maintenance Sandy/Rocky Mound & East Gravel Apron (y = 0.0m)
  const sandyMoundPts: [number, number][] = [
    [22.5, -42.5],
    [32.0, -45.2],
    [39.2, -36.5],
    [38.2, -23.5],
    [30.5, -20.5],
    [23.0, -25.5],
  ];
  buildPolygonPlatform(ctx, 'sw-drainage-sandy-mound', sandyMoundPts, 0.16, -0.02, '#bfa582', 'plaster', '#8c785c', 'stone', false);

  // Exposed soil/eroded sand ridges and rocky patches on the drainage mound
  for (const [si, [sx, sz, sw, sd, yaw, col]] of ([
    [29.5, -35.0, 8.5, 5.5, 0.35, '#cbb18d'],
    [33.5, -29.5, 7.2, 4.8, -0.25, '#a89070'],
    [26.8, -30.5, 5.6, 4.2, 0.18, '#b59c7b'],
    [34.2, -38.2, 6.2, 3.8, 0.52, '#9e886b'],
  ] as [number, number, number, number, number, string][]).entries()) {
    angledBox(ctx, `sw-drainage-sand-layer-${si}`, sx, 0.19 + si * 0.02, sz, sw, 0.08, sd, yaw, col, 'plaster').metadata = { castShadow: false };
  }

  // Far-Right Dark Gravel & Broken Concrete Outflow Maintenance Apron (x: 34..46.8, z: -18..-5, y = 0.0m)
  const eastApronPts: [number, number][] = [
    [33.5, -18.5],
    [46.6, -16.2],
    [46.6, -5.5],
    [36.5, -4.5],
    [32.5, -10.5],
  ];
  buildPolygonPlatform(ctx, 'sw-drainage-east-gravel-apron', eastApronPts, 0.12, -0.02, '#626668', 'concrete', '#505456', 'concrete', false);

  return { canalWaterMat };
}
