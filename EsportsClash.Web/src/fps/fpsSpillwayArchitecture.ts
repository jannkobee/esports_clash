import { Color3, DynamicTexture, Mesh, MeshBuilder, PointLight, StandardMaterial, Vector3, VertexBuffer } from '@babylonjs/core';
import { LIVE_SURFACE_METRES } from './fpsLiveGraphics.ts';
import { SPILLWAY_GROUND_PATCHES } from './fpsSpillwayTerrain.ts';
import { addArchedWall, MeshDraft } from './fpsVillageMeshDraft.ts';
import { angledBox, type SpillwayDioramaContext } from './fpsSpillwayDiorama.ts';

export interface SpillwayArchContext extends SpillwayDioramaContext {
  lights: PointLight[];
  paintedSign: (
    name: string,
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg: string,
    fg: string,
    horizontal?: boolean,
  ) => Mesh;
}

/**
 * Helper to build a yellow or dark-metal tubular safety railing segment between two 3D points (x0,y0,z0) and (x1,y1,z1).
 */
export function buildRailingRun(
  ctx: SpillwayDioramaContext,
  id: string,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  railColor = '#d7b239',
  postColor = '#464d52',
  height = 0.92,
  postSpacing = 2.4,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const horizLen = Math.hypot(dx, dz);
  const fullLen = Math.hypot(horizLen, dy);
  if (horizLen < 0.2) return;
  const yaw = Math.atan2(dx, dz);
  const pitch = -Math.atan2(dy, horizLen);
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const mz = (z0 + z1) / 2;

  const topBar = angledBox(ctx, `${id}-top`, mx, my + height, mz, 0.065, 0.065, fullLen + 0.06, yaw, railColor, 'metal', false, pitch);
  topBar.metadata = { castShadow: false };
  const midBar = angledBox(ctx, `${id}-mid`, mx, my + height * 0.54, mz, 0.048, 0.048, fullLen + 0.04, yaw, railColor, 'metal', false, pitch);
  midBar.metadata = { castShadow: false };

  const steps = Math.max(1, Math.round(horizLen / postSpacing));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x0 + dx * t;
    const py = y0 + dy * t;
    const pz = z0 + dz * t;
    const post = ctx.box(`${id}-post-${i}`, px, py + height / 2, pz, 0.07, height, 0.07, postColor, 'metal');
    post.metadata = { castShadow: false };
  }
}

/**
 * Builds all Spillway staircases, retaining walls, arched bridges, culvert tunnels, graffiti murals,
 * the Central Connector multi-level service building, the Bombsite B two-story Control Building & Water Silo,
 * the Main Roadway Glass Bus Shelter, the CT Municipal Service Compound & HVAC units, and the Drainage Utility Shed.
 */
export function buildSpillwayArchitecture(ctx: SpillwayArchContext): void {
  const { scene, material, surfaces, register, detailMesh, box, lights, paintedSign, addDisposableMaterial, addDisposableTexture } = ctx;

  const addWarmFixture = (id: string, x: number, y: number, z: number, addLight = false, range = 14, intensity = 0.62) => {
    box(`${id}-housing`, x, y, z, 0.92, 0.14, 0.28, '#383e42', 'metal').metadata = { castShadow: false };
    const tube = box(`${id}-tube`, x, y - 0.07, z, 0.78, 0.08, 0.18, '#ffd98e');
    tube.metadata = { castShadow: false };
    if (addLight) {
      const pt = new PointLight(`${id}-light`, new Vector3(x, y - 0.3, z), scene);
      pt.diffuse = new Color3(1.0, 0.84, 0.56);
      pt.intensity = intensity;
      pt.range = range;
      lights.push(pt);
    }
  };

  // ===========================================================================
  // 1. All Staircases: Individual Stone/Concrete Treads, Cheek Walls & Safety Bands
  // ===========================================================================
  const stairPatches = SPILLWAY_GROUND_PATCHES.filter(p => p.stair);
  for (const [index, patch] of stairPatches.entries()) {
    const width = patch.maxX - patch.minX;
    const depth = patch.maxZ - patch.minZ;
    const cx = (patch.minX + patch.maxX) / 2;
    const cz = (patch.minZ + patch.maxZ) / 2;
    const baseY = patch.solidBaseY ?? Math.max(0, patch.height - 0.35);
    const stepH = Math.max(0.18, patch.height - baseY);
    const surf = patch.surface === 'stone' ? 'stone' : 'concrete';
    const col = patch.surface === 'stone' ? '#b5aca0' : '#969894';

    // Physical 3D stair tread block
    box(`sw-stair-step-${patch.id ?? index}`, cx, patch.height - stepH / 2, cz, width, stepH, depth, col, surf);

    // Batched yellow tread nosing safety band (keeps white VertexBuffer.ColorKind so batchStaticLiveGeometry
    // always groups all #d7b239 stair bands into their own exact-material batch with material.name === '#d7b239').
    const acrossX = width >= depth;
    const stripe = MeshBuilder.CreateGround(
      `sw-stair-tread-band-${patch.id ?? index}`,
      {
        width: acrossX ? Math.max(0.08, width - 0.16) : 0.055,
        height: acrossX ? 0.055 : Math.max(0.08, depth - 0.16),
      },
      scene,
    );
    stripe.position.set(cx, patch.height + 0.016, cz);
    stripe.material = material('#d7b239');
    const vCount = stripe.getTotalVertices();
    const vColors = new Float32Array(vCount * 4);
    vColors.fill(1);
    stripe.setVerticesData(VertexBuffer.ColorKind, vColors, false, 4);
    stripe.metadata = { castShadow: false };
    register(stripe);
  }

  // Staircase Masonry Cheek Walls & Handrails for all major elevation transitions
  const addStairCheeksZ = (id: string, minX: number, maxX: number, z0: number, z1: number, y0: number, y1: number, col = '#8c8a84', railCol = '#454c50') => {
    const cz = (z0 + z1) / 2;
    const len = Math.abs(z1 - z0);
    const topY = Math.max(y0, y1) + 0.45;
    const baseY = Math.min(y0, y1);
    for (const [side, sx] of [['w', minX - 0.18], ['e', maxX + 0.18]] as const) {
      box(`${id}-cheek-${side}`, sx, (baseY + topY) / 2, cz, 0.36, topY - baseY, len + 0.3, col, 'concrete');
      buildRailingRun(ctx, `${id}-rail-${side}`, sx, y0 + 0.15, z0, sx, y1 + 0.15, z1, railCol, '#383e42', 0.82, 2.5);
    }
  };
  const addStairCheeksX = (id: string, x0: number, x1: number, minZ: number, maxZ: number, y0: number, y1: number, col = '#8c8a84', railCol = '#454c50') => {
    const cx = (x0 + x1) / 2;
    const len = Math.abs(x1 - x0);
    const topY = Math.max(y0, y1) + 0.45;
    const baseY = Math.min(y0, y1);
    for (const [side, sz] of [['s', minZ - 0.18], ['n', maxZ + 0.18]] as const) {
      box(`${id}-cheek-${side}`, cx, (baseY + topY) / 2, sz, len + 0.3, topY - baseY, 0.36, col, 'concrete');
      buildRailingRun(ctx, `${id}-rail-${side}`, x0, y0 + 0.15, sz, x1, y1 + 0.15, sz, railCol, '#383e42', 0.82, 2.5);
    }
  };

  addStairCheeksZ('sw-promenade-stair', -38, -32, -21, -14, 2.8, 5.6, '#9c9488');
  addStairCheeksZ('sw-party-stair', -21, -16, -21, -14, 2.8, 5.6, '#9c9488');
  addStairCheeksZ('sw-plaza-grand-stair', -14, -8, -21, -14, 2.8, 5.6, '#9c9488');
  addStairCheeksZ('sw-central-canal-stair', 4.6, 10.6, -21, -14, 2.8, 5.6, '#767978');
  addStairCheeksX('sw-lower-tunnel-stair', 11.0, 17.0, -34.5, -29.5, 2.8, 0.0, '#787b7a', '#d7b239');
  addStairCheeksX('sw-t-drainage-stair', 16.0, 26.5, -48.5, -43.5, 2.8, 0.0, '#85847e', '#d7b239');
  addStairCheeksX('sw-conn-upper-stair', 4.5, 11.5, 1.4, 6.6, 5.6, 2.8, '#777b7c');
  addStairCheeksZ('sw-conn-lower-stair', 11.5, 16.2, 1.4, -5.6, 2.8, 0.0, '#777b7c', '#d7b239');
  addStairCheeksZ('sw-ct-b-service-stair', 32.9, 39.6, 44, 30, 5.6, 0.0, '#7e8180', '#d7b239');
  addStairCheeksZ('sw-control-b-stair', 16.0, 19.6, 26, 17, 3.6, 0.0, '#7a7e7e', '#d7b239');

  // ===========================================================================
  // 2. Terraced Park Retaining Walls, Garden Pavilions & Sunken A-West Canal Bridge
  // ===========================================================================
  // 2A. Retaining walls between Level 1 (2.8m) Fountain Plaza and Level 2 (5.6m) Upper Park (z in [-21..-14])
  for (const [wi, [minX, maxX]] of [[-41, -38], [-32, -21], [-16, -14], [-8, 4.5]].entries()) {
    const w = maxX - minX;
    const cx = (minX + maxX) / 2;
    // Lower masonry retaining wall face (y = 2.8..5.6m)
    box(`sw-l1-l2-retaining-${wi}`, cx, 4.2, -17.5, w, 2.8, 7.0, '#8e887e', 'stone');
    // Molded stone cornice coping at y = 5.65m
    box(`sw-l1-l2-coping-${wi}`, cx, 5.72, -17.5, w + 0.24, 0.24, 7.2, '#b0a79a', 'stone');
    // Raised stone planter box on the terrace rim (y = 5.8..6.55m) with lush boxwood hedge top (y = 6.55..7.45m)
    box(`sw-l1-l2-planter-${wi}`, cx, 6.18, -17.5, Math.max(1.2, w - 0.5), 0.72, 5.8, '#9b9386', 'stone');
    box(`sw-l1-l2-hedge-${wi}`, cx, 6.92, -17.5, Math.max(1.0, w - 0.8), 0.82, 5.3, wi % 2 ? '#4d6e38' : '#587a40', 'grass');
  }

  // 2B. Park Restroom & Info Pavilion (`parkhouse-south` at x: -30..-22.5, z: -11.5..-4.0, y = 5.6..8.5m)
  // Plus Terraced Garden Planter Walls (`parkhouse-west/east/north` at x: -30..-22.5, z: 1.5..15.5)
  box('sw-parkhouse-pavilion-body', -26.25, 6.85, -7.75, 6.8, 2.5, 6.8, '#c2b4a0', 'stone');
  box('sw-parkhouse-pavilion-plinth', -26.25, 5.8, -7.75, 7.2, 0.4, 7.2, '#8a8277', 'stone');
  box('sw-parkhouse-pavilion-cornice', -26.25, 8.18, -7.75, 7.4, 0.22, 7.4, '#9e9588', 'stone');
  box('sw-parkhouse-pavilion-roof-low', -26.25, 8.42, -7.75, 6.6, 0.26, 6.6, '#5c665e', 'metal');
  box('sw-parkhouse-pavilion-roof-cap', -26.25, 8.66, -7.75, 4.4, 0.24, 4.4, '#4e5850', 'metal');
  box('sw-parkhouse-door-w', -29.68, 6.68, -7.75, 0.12, 2.05, 1.45, '#4b5658', 'metal');
  box('sw-parkhouse-door-e', -22.82, 6.68, -7.75, 0.12, 2.05, 1.45, '#4b5658', 'metal');
  paintedSign('sw-parkhouse-map-board', 'RIVERSIDE PARK // PROMENADE', -26.25, 7.05, -11.18, 3.6, 1.1, '#254258', '#e6edf2');

  // Stone paving inside the Parkhouse Garden Walk (x: -30..-22.5, z: -4..15.5)
  box('sw-ph-courtyard-paving', -26.25, 5.608, 5.8, 7.6, 0.04, 19.6, '#c2b6a3', 'paving').metadata = { castShadow: false };
  // North of the pavilion (z: 1.5..15.5): Sculpted stone garden walls & raised boxwood hedge planters matching the exact collision blocks
  for (const [id, minX, maxX, minZ, maxZ] of [
    ['sw-ph-wall-ws', -30.0, -29.2, 1.5, 6.2],
    ['sw-ph-wall-wn', -30.0, -29.2, 8.8, 15.5],
    ['sw-ph-wall-es', -23.3, -22.5, 1.5, 6.2],
    ['sw-ph-wall-en', -23.3, -22.5, 8.8, 15.5],
    ['sw-ph-wall-sw', -29.2, -27.4, 1.5, 2.3],
    ['sw-ph-wall-se', -24.8, -23.3, 1.5, 2.3],
    ['sw-ph-wall-nw', -29.2, -27.4, 14.7, 15.5],
    ['sw-ph-wall-ne', -24.8, -23.3, 14.7, 15.5],
  ] as const) {
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const w = maxX - minX;
    const d = maxZ - minZ;
    box(`${id}-stone`, cx, 6.22, cz, w + 0.14, 1.24, d + 0.14, '#a69d90', 'stone');
    box(`${id}-coping`, cx, 6.9, cz, w + 0.24, 0.14, d + 0.24, '#c2b8a8', 'stone');
    box(`${id}-hedge`, cx, 7.36, cz, w + 0.06, 0.78, d + 0.06, '#567840', 'grass');
  }
  // Central stone garden planter/fountain divider (`parkhouse-sink-divider` at -26.8..-25.6, 10.6..12.8)
  box('sw-ph-center-planter', -26.2, 6.18, 11.7, 1.28, 1.15, 2.28, '#a49b8e', 'stone');
  box('sw-ph-center-shrub', -26.2, 6.95, 11.7, 1.05, 0.55, 1.95, '#5b7f45', 'grass');
  // Subtle cutaway pergola beam resting directly on the garden stone piers (`parkhouse-roof`, hidden when cutawayRoofs is active)
  box('sw-ph-portal-lintel-s', -26.25, 7.12, 1.9, 6.8, 0.22, 0.42, '#9e9588', 'stone', true);
  box('sw-ph-portal-lintel-n', -26.25, 7.12, 15.1, 6.8, 0.22, 0.42, '#9e9588', 'stone', true);

  // 2C. Mid Courtyard Dividers & Planters (`party-mid-divider`, `mid-utility-island`, `a-main-baffle`)
  // Sculpted as double-tiered stone retaining balustrades & raised hedge planters (matching reference mid terrace!)
  box('sw-party-divider-wall', -15.3, 6.45, -9.5, 1.4, 1.7, 9.0, '#968e82', 'stone');
  box('sw-party-divider-hedge', -15.3, 7.65, -9.5, 1.2, 0.85, 8.6, '#4d6f39', 'grass');
  box('sw-mid-island-base', -8.0, 6.28, -1.5, 5.0, 1.36, 5.0, '#8d887e', 'stone');
  box('sw-mid-island-coping', -8.0, 7.04, -1.5, 5.26, 0.18, 5.26, '#b2a99b', 'stone');
  box('sw-mid-island-hedge', -8.0, 7.42, -1.5, 4.4, 0.65, 4.4, '#52743d', 'grass');
  box('sw-a-baffle-base', -21.35, 6.55, 17.25, 2.3, 1.9, 2.5, '#8c867c', 'stone');
  box('sw-a-baffle-hedge', -21.35, 7.85, 17.25, 2.0, 0.78, 2.2, '#4b6c37', 'grass');

  // 2D. Sunken Upper-West Canal Gorge & Arched Stone Bridge into Bombsite A (`kiosk-*` at x: -18..-3.8, z: 14.5..23.9)
  // Look at the reference image just below-left of Bombsite (A):
  // A deep concrete retaining basin with dark foaming water, spanned by an arched concrete & stone bridge into Site A!
  const aWestArchDraft = new MeshDraft();
  addArchedWall(aWestArchDraft, {
    along: 'z',
    from: 14.2,
    to: 24.2,
    openFrom: 15.8,
    openTo: 22.6,
    springY: 2.2,
    rise: 2.4,
    topY: 5.62,
    faceA: -14.2,
    faceB: -9.6,
    metres: LIVE_SURFACE_METRES.concrete,
    steps: 18,
  });
  detailMesh(aWestArchDraft.build('sw-a-west-bridge-arch', scene), '#7b7d7a', 'concrete');
  // Bridge stone deck & parapets over the walkable A-Short bridge corridor (x: -14.2..-9.6, z: 14.2..24.2, y = 5.6m)
  box('sw-a-west-bridge-deck', -11.9, 5.56, 19.2, 4.8, 0.18, 10.2, '#bfb39f', 'paving');
  box('sw-a-west-bridge-parapet-w', -14.0, 6.22, 19.2, 0.48, 1.25, 10.0, '#968f83', 'stone');
  box('sw-a-west-bridge-parapet-e', -9.7, 6.22, 19.2, 0.48, 1.25, 10.0, '#968f83', 'stone');
  // Bridge tactical crate barrier (`kiosk-counter` at x: -12.6..-8.6, z: 18.6..19.6)
  box('sw-a-bridge-crate-cover', -10.9, 6.14, 19.1, 3.6, 1.08, 0.96, '#8f6e48', 'timber');
  // Sunken canal gorge retaining walls framing `x: -9.6..4.5, z: 4.5..24.2` (y = 0.0..5.6m + parapet up to 6.5m)
  box('sw-a-gorge-wall-south', -2.5, 3.1, 4.5, 14.2, 6.2, 0.9, '#6e7170', 'concrete');
  box('sw-a-gorge-wall-north', -2.5, 3.1, 24.0, 14.2, 6.2, 0.9, '#6e7170', 'concrete');
  box('sw-a-gorge-wall-east', 4.1, 3.1, 14.2, 0.9, 6.2, 19.8, '#666a69', 'concrete');
  box('sw-a-gorge-wall-west', -9.6, 2.8, 9.5, 0.85, 5.6, 10.2, '#6c706e', 'concrete');
  box('sw-a-gorge-parapet-s', -2.5, 6.32, 4.5, 14.4, 0.26, 1.1, '#98948a', 'stone');
  box('sw-a-gorge-hedge-s', -2.5, 6.72, 4.5, 12.8, 0.55, 0.85, '#52733c', 'grass');
  // West park kiosk booth beside the bridge (`x: -18.0..-14.2, z: 14.5..23.9`)
  box('sw-kiosk-booth-body', -16.1, 6.95, 19.2, 3.6, 2.7, 8.8, '#8d8980', 'concrete');
  box('sw-kiosk-booth-roof', -16.1, 8.45, 19.2, 4.0, 0.3, 9.2, '#5c6366', 'metal', true);
  box('sw-kiosk-booth-hedge', -16.1, 6.35, 14.3, 3.6, 1.45, 0.8, '#4e703a', 'grass');
  paintedSign('sw-kiosk-sign', 'CANAL BRIDGE // SECTOR A', -16.1, 7.85, 14.72, 3.1, 0.52, '#283634', '#eedcaa');

  // ===========================================================================
  // 3. Bombsite A Terrace Perimeter Walls, Glass Bus Shelter & CT Compound
  // ===========================================================================
  // 3A. Bombsite A Terrace Retaining Walls & Roadway Step-down (`a-terrace-wall-*`, `a-hq-wall-*`, `a-east-road-divider`)
  box('sw-a-terrace-retaining-ws', -28.9, 6.55, 19.75, 1.8, 1.9, 7.5, '#8c877d', 'stone');
  box('sw-a-terrace-hedge-ws', -28.9, 7.8, 19.75, 1.5, 0.7, 7.1, '#4f713b', 'grass');
  box('sw-a-terrace-retaining-wn', -28.9, 6.55, 35.0, 1.8, 1.9, 3.0, '#8c877d', 'stone');

  // North Retaining Curb Wall between Bombsite A Terrace and Main Asphalt Roadway (`a-hq-wall-west` & `a-hq-wall-east`)
  box('sw-a-road-retaining-w', -22.15, 6.42, 44.5, 15.3, 1.65, 1.4, '#7d7f7c', 'concrete');
  box('sw-a-road-coping-w', -22.15, 7.32, 44.5, 15.6, 0.18, 1.62, '#9fa19c', 'stone');
  box('sw-a-road-retaining-e', -7.5, 6.42, 44.5, 6.0, 1.65, 1.4, '#7d7f7c', 'concrete');
  box('sw-a-road-coping-e', -7.5, 7.32, 44.5, 6.3, 0.18, 1.62, '#9fa19c', 'stone');
  // Timber & steel industrial hoarding accent under the roadway ledge facing Site A (matching reference!)
  box('sw-a-road-timber-bay', -17.8, 6.35, 43.72, 5.8, 1.45, 0.18, '#7a5c3e', 'timber');
  paintedSign('sw-hq-sign', 'FLOOD CONTROL TERRACE // A', -23.5, 6.65, 43.72, 4.8, 0.54, '#243542', '#e8ecf0');

  // East Terrace Parapet & Yellow Safety Railings overlooking the Northeast Canal Gorge
  box('sw-a-east-parapet', 4.1, 6.05, 28.4, 0.9, 0.9, 9.2, '#848683', 'concrete');
  buildRailingRun(ctx, 'sw-a-east-canal-rail', 4.1, 6.5, 23.8, 4.1, 6.5, 33.0, '#d7b239', '#464d52', 0.85, 2.3);
  buildRailingRun(ctx, 'sw-a-south-canal-rail', -9.2, 5.6, 24.1, 3.8, 5.6, 24.1, '#d7b239', '#464d52', 0.92, 2.4);

  // 3B. Glass & Steel Bus Stop / Covered Pedestrian Shelter on North Sidewalk (`x: -11..-3.5, z: 49.5..52.4, y = 5.6m`)
  // Aligns with `a-bank-north-wall` and `a-bank-roof`!
  const busX = -7.2;
  const busZ = 50.8;
  const busYaw = -0.14;
  // Dark steel frame posts & cantilevered flat canopy roof
  for (const dx of [-3.4, -1.1, 1.1, 3.4]) {
    const px = busX + dx * Math.cos(busYaw);
    const pz = busZ - dx * Math.sin(busYaw);
    angledBox(ctx, `sw-bus-post-${dx}`, px, 6.95, pz + 0.8, 0.12, 2.65, 0.12, busYaw, '#2a3035', 'metal');
  }
  angledBox(ctx, 'sw-bus-roof-canopy', busX, 8.32, busZ + 0.15, 7.6, 0.16, 2.45, busYaw, '#32383e', 'metal', true);
  angledBox(ctx, 'sw-bus-roof-glass', busX, 8.35, busZ + 0.15, 7.1, 0.06, 2.05, busYaw, '#627a88', 'metal', true);
  // Translucent glass windscreens
  const glassMat = new StandardMaterial('sw-bus-glass-mat', scene);
  addDisposableMaterial(glassMat);
  glassMat.diffuseColor = new Color3(0.52, 0.68, 0.76);
  glassMat.specularColor = new Color3(0.75, 0.85, 0.9);
  glassMat.alpha = 0.42;
  const backGlass = MeshBuilder.CreateBox('sw-bus-back-glass', { width: 6.8, height: 2.35, depth: 0.06 }, scene);
  backGlass.position.set(busX, 6.92, busZ + 0.8);
  backGlass.rotation.y = busYaw;
  backGlass.material = glassMat;
  backGlass.metadata = { castShadow: false };
  register(backGlass);
  // Wooden wait bench inside bus shelter
  angledBox(ctx, 'sw-bus-bench', busX - 0.5, 6.12, busZ + 0.45, 4.2, 0.1, 0.52, busYaw, '#8f6944', 'timber');
  // Illuminated orange/white municipal transit poster panel on east end of bus shelter (matching reference!)
  angledBox(ctx, 'sw-bus-poster-frame', busX + 3.35, 6.92, busZ + 0.15, 0.16, 2.35, 1.55, busYaw, '#262c30', 'metal');
  angledBox(ctx, 'sw-bus-poster-art', busX + 3.25, 6.92, busZ + 0.15, 0.04, 1.95, 1.25, busYaw, '#df7a3e');
  // Roadside concrete barrier block (`a-bank-counter` at -16.5..-14.2, 48.2..49.6) & west wall (`a-bank-west-wall`)
  box('sw-road-jersey-barrier', -15.35, 6.18, 48.9, 2.3, 1.15, 1.4, '#9a9c97', 'concrete');
  box('sw-road-west-pillar', -20.0, 6.65, 48.8, 1.0, 2.1, 7.2, '#8b8e8a', 'concrete');

  // 3C. Upper-Right Municipal Service Compound, Security Gatehouse & Rooftop HVAC Units (`x: -0.5..34, z: 36..54, y = 5.6m`)
  // Security Checkpoint Booth (`ct-barrier-hut` at x: -0.5..3.2, z: 46.8..49.8) & Automatic Boom Gate
  box('sw-ct-booth-base', 1.35, 6.92, 48.3, 3.7, 2.65, 3.0, '#7c8184', 'concrete');
  box('sw-ct-booth-roof', 1.35, 8.36, 48.3, 4.1, 0.24, 3.4, '#4c5256', 'metal');
  box('sw-ct-booth-window-s', 1.35, 7.12, 46.76, 2.5, 1.1, 0.08, '#283c48');
  box('sw-ct-booth-window-w', -0.54, 7.12, 48.3, 0.08, 1.1, 1.8, '#283c48');
  // Orange-and-white striped security boom arm spanning the driveway (`sw-ct-boom-arm`)
  box('sw-ct-boom-pedestal', 3.4, 6.22, 44.2, 0.48, 1.24, 0.48, '#d99b2e', 'metal');
  angledBox(ctx, 'sw-ct-boom-bar', 7.2, 6.62, 44.2, 7.4, 0.12, 0.12, 0.06, '#e06534', 'metal');
  for (let s = 0; s < 4; s++) {
    angledBox(ctx, `sw-ct-boom-stripe-${s}`, 4.6 + s * 1.6, 6.62, 44.18, 0.72, 0.13, 0.14, 0.06, '#f2f4f5');
  }

  // Low-Rise Municipal Compound Perimeter Building & Rooftop HVAC Chillers (`x: 10..33.5, z: 48..54, y = 5.6..8.6m`)
  box('sw-ct-admin-wing-n', 21.5, 7.05, 51.8, 23.0, 2.9, 4.2, '#7d8182', 'concrete');
  box('sw-ct-admin-roof-n', 21.5, 8.58, 51.8, 23.4, 0.22, 4.5, '#5f6466', 'concrete');
  box('sw-ct-admin-wing-w', 8.2, 7.15, 51.5, 4.2, 3.1, 4.8, '#73787a', 'concrete');
  box('sw-ct-admin-east-wall', 33.4, 6.95, 44.5, 1.1, 2.7, 16.5, '#7c8081', 'concrete');

  // Three Prominent White Industrial HVAC Chiller Units on the Compound Roof (matching top-right of reference image!)
  for (const [hi, hx] of [17.5, 22.0, 26.5].entries()) {
    box(`sw-ct-hvac-unit-${hi}`, hx, 9.32, 51.6, 2.8, 1.25, 2.2, '#d8dcd8', 'metal');
    box(`sw-ct-hvac-plinth-${hi}`, hx, 8.78, 51.6, 2.95, 0.2, 2.35, '#4e5458', 'metal');
    const fan = detailMesh(
      MeshBuilder.CreateCylinder(`sw-ct-hvac-fan-${hi}`, { height: 0.14, diameter: 1.35, tessellation: 16 }, scene),
      '#2c3236',
      'metal',
    );
    fan.position.set(hx, 9.96, 51.6);
    // Galvanized ducting run connecting the chillers
    box(`sw-ct-hvac-duct-${hi}`, hx, 9.15, 50.2, 0.65, 0.55, 0.85, '#9ea6aa', 'metal');
  }
  // Green chain-link / steel mesh security enclosure inside the compound yard (`x: 16..28, z: 43.5..48.5`)
  box('sw-ct-fence-curb', 22.0, 5.76, 44.2, 11.5, 0.32, 0.28, '#8a8d8a', 'concrete');
  for (let fx = 16.5; fx <= 27.5; fx += 2.2) {
    box(`sw-ct-fence-post-${fx}`, fx, 6.65, 44.2, 0.09, 1.8, 0.09, '#3e5446', 'metal').metadata = { castShadow: false };
  }
  box('sw-ct-fence-rail-top', 22.0, 7.52, 44.2, 11.2, 0.07, 0.07, '#3e5446', 'metal').metadata = { castShadow: false };
  box('sw-ct-fence-rail-mid', 22.0, 6.75, 44.2, 11.2, 0.05, 0.05, '#3e5446', 'metal').metadata = { castShadow: false };

  // ===========================================================================
  // 4. Central Canal Retaining Walls, Arched Bridges, Graffiti Murals & Central Connector
  // ===========================================================================
  // 4A. Tall Weathered Concrete Canal Retaining Walls (`x = 4.5..10.6`, `z = -35..29`)
  // West canal retaining cliff wall (`upper-tunnel-east-wall` at x: 9.8..10.6, z: -21..1.4, y = 0..5.6m)
  box('sw-canal-west-retaining-wall', 10.2, 2.85, -9.8, 0.85, 5.7, 22.4, '#6d706e', 'concrete');
  // Damp dark waterline band & recessed structural pilasters along the west canal wall
  box('sw-canal-west-waterline', 10.64, 0.48, -9.8, 0.06, 1.05, 22.2, '#434a46', 'concrete');
  for (let pz = -19.5; pz <= 0.5; pz += 4.0) {
    box(`sw-canal-west-pilaster-${pz}`, 10.55, 2.85, pz, 0.28, 5.6, 0.52, '#5e6260', 'concrete');
  }
  // Upper canal parapet & planter ledge above the west canal wall (y = 5.6..6.5m)
  box('sw-canal-west-parapet', 10.1, 6.08, -9.8, 0.95, 0.96, 22.0, '#858884', 'concrete');
  box('sw-canal-west-hedge', 10.1, 6.72, -11.5, 0.75, 0.55, 9.5, '#52723c', 'grass');

  // West Canal Wall Urban Graffiti Tag Mural (`x = 10.68, z = -14.5, y = 2.1m`) matching reference!
  const westGrafTex = new DynamicTexture('sw-west-canal-graffiti-tex', { width: 512, height: 256 }, scene, false);
  addDisposableTexture(westGrafTex);
  const wgCtx = westGrafTex.getContext() as unknown as CanvasRenderingContext2D;
  wgCtx.clearRect(0, 0, 512, 256);
  // Distressed spray-paint background splash
  wgCtx.fillStyle = 'rgba(72, 58, 96, 0.55)';
  wgCtx.beginPath();
  wgCtx.ellipse(256, 134, 210, 72, -0.05, 0, Math.PI * 2);
  wgCtx.fill();
  // Bold white/lavender/cyan stylized throw-up graffiti letters
  wgCtx.font = 'italic bold 118px Impact, Arial Black, sans-serif';
  wgCtx.textAlign = 'center';
  wgCtx.textBaseline = 'middle';
  wgCtx.lineWidth = 14;
  wgCtx.strokeStyle = 'rgba(34, 28, 46, 0.88)';
  wgCtx.strokeText('SPILL', 256, 132);
  wgCtx.fillStyle = 'rgba(218, 210, 232, 0.82)';
  wgCtx.fillText('SPILL', 256, 132);
  wgCtx.lineWidth = 4;
  wgCtx.strokeStyle = 'rgba(196, 92, 168, 0.85)';
  wgCtx.strokeText('SPILL', 256, 132);
  westGrafTex.update();
  westGrafTex.hasAlpha = true;

  const westGrafMat = new StandardMaterial('sw-west-canal-graffiti-mat', scene);
  addDisposableMaterial(westGrafMat);
  westGrafMat.diffuseTexture = westGrafTex;
  westGrafMat.useAlphaFromDiffuseTexture = true;
  westGrafMat.specularColor = Color3.Black();
  const westGrafPlane = MeshBuilder.CreatePlane('sw-west-canal-graffiti-plane', { width: 9.2, height: 3.6 }, scene);
  westGrafPlane.position.set(10.68, 2.15, -13.5);
  westGrafPlane.rotation.y = -Math.PI / 2;
  westGrafPlane.material = westGrafMat;
  westGrafPlane.metadata = { castShadow: false };
  register(westGrafPlane);

  // 4B. Mid-Level Canal Stairhouse & Cantilevered Walkway (`x: 4.5..11.0, z: -35..-14, y = 2.8m`)
  // Switch room at the base of the central staircase (x: 4.5..10.5, z: -22.5..-17.5, y = 2.8..5.5m)
  box('sw-canal-stairhouse-body', 7.5, 4.15, -20.2, 5.8, 2.7, 4.6, '#7a7e7d', 'concrete');
  box('sw-canal-stairhouse-roof', 7.5, 5.62, -20.2, 6.2, 0.26, 5.0, '#626668', 'concrete', true);
  box('sw-canal-stairhouse-door-frame', 7.5, 3.9, -22.55, 2.2, 2.2, 0.24, '#444a4e', 'metal');
  addWarmFixture('sw-stairhouse-entry-lamp', 7.5, 5.1, -22.65, true, 12, 0.65);

  // Cantilevered Concrete & Steel Canal Walkway (`upper-tunnel-floor` at x: 4.5..11.0, z: -35..-21, y = 2.8m)
  // Supported by a concrete arch vault underneath (`y = 0..2.8m`)!
  const swArchDraft = new MeshDraft();
  addArchedWall(swArchDraft, {
    along: 'z',
    from: -35.5,
    to: -22.0,
    openFrom: -33.2,
    openTo: -24.5,
    springY: 0.4,
    rise: 1.85,
    topY: 2.82,
    faceA: 4.5,
    faceB: 10.8,
    metres: LIVE_SURFACE_METRES.concrete,
    steps: 18,
  });
  detailMesh(swArchDraft.build('sw-sw-walkway-arch', scene), '#6a6d6b', 'concrete');
  box('sw-sw-walkway-deck', 7.65, 2.76, -28.5, 6.5, 0.22, 14.2, '#7d8284', 'concrete');
  // West retaining wall along the walkway (`upper-tunnel-west-s` & `upper-tunnel-west-n`)
  box('sw-sw-walkway-wall-s', 4.95, 4.1, -33.75, 0.9, 2.6, 2.5, '#727574', 'concrete');
  box('sw-sw-walkway-wall-n', 4.95, 4.1, -24.25, 0.9, 2.6, 6.5, '#727574', 'concrete');
  // Yellow safety railings along the eastern canal drop of the walkway
  buildRailingRun(ctx, 'sw-sw-walkway-rail-e', 10.7, 2.8, -29.5, 10.7, 2.8, -22.0, '#d7b239', '#444a4e', 0.92, 2.2);
  buildRailingRun(ctx, 'sw-sw-walkway-rail-s', 4.8, 2.8, -35.2, 10.7, 2.8, -35.2, '#d7b239', '#444a4e', 0.92, 2.2);

  // 4C. Central Connector Multi-Level Service Building & Exterior Catwalk (`x: 4.5..24, z: -5.5..15.5, y = 0..6.4m`)
  // Look at the reference image right in the center above the main canal arch:
  // 1) An arched concrete culvert bridge base (`y = 0..2.8m`) spanning the canal between `z = -5.5` and `z = 6.5`!
  const centerCulvertDraft = new MeshDraft();
  addArchedWall(centerCulvertDraft, {
    along: 'x',
    from: 11.2,
    to: 22.8,
    openFrom: 13.0,
    openTo: 20.8,
    springY: 0.35,
    rise: 1.95,
    topY: 2.82,
    faceA: -5.5,
    faceB: 1.5,
    metres: LIVE_SURFACE_METRES.concrete,
    steps: 18,
  });
  detailMesh(centerCulvertDraft.build('sw-center-culvert-arch', scene), '#6e716f', 'concrete');

  // 2) The Central Connector Industrial Service Building (`x: 4.5..17.5, z: -4.5..14.0, y = 2.8m..6.3m`)
  // Sculpted with industrial concrete walls, recessed window bays, metal doors, warm wall lights, and rooftop exhaust units!
  box('sw-conn-building-core', 10.2, 4.65, 5.2, 11.2, 3.4, 17.5, '#7e8281', 'concrete', true);
  // Non-cutaway lower exterior facade & structural piers matching `connector-north-wall`, `connector-west-lower-wall`, `connector-east-wall`
  box('sw-conn-facade-north', 11.15, 4.55, 7.25, 13.3, 3.3, 1.1, '#7c807f', 'concrete');
  box('sw-conn-facade-west', 10.6, 4.35, -2.25, 1.6, 3.1, 7.1, '#767a79', 'concrete');
  box('sw-conn-facade-east', 17.05, 4.35, 2.65, 1.5, 3.1, 8.3, '#7a7e7d', 'concrete');
  // Flat industrial roof slab (`overpass-viaduct-roof`, y = 6.25m, cutaway) with parapet curb and twin dark circular HVAC exhaust fans!
  box('sw-conn-roof-slab', 10.8, 6.32, 4.5, 12.6, 0.28, 18.2, '#63686a', 'concrete', true);
  for (const [fi, fz] of [-1.8, 0.2].entries()) {
    const fan = detailMesh(
      MeshBuilder.CreateCylinder(`sw-conn-roof-fan-${fi}`, { height: 0.68, diameter: 1.25, tessellation: 16 }, scene),
      '#3f464a',
      'metal',
      true,
    );
    fan.position.set(8.5 + fi * 1.6, 6.78, fz);
  }
  for (const sz of [4.2, 8.8, 12.2]) {
    box(`sw-conn-roof-skylight-${sz}`, 10.8, 6.62, sz, 2.2, 0.36, 2.6, '#50585c', 'metal', true);
  }
  // Industrial doors, clerestory windows & warm glowing sconces along the Central Connector exterior catwalk
  for (const wz of [-1.5, 2.2, 5.8]) {
    box(`sw-conn-east-window-${wz}`, 17.82, 4.85, wz, 0.08, 0.92, 1.65, '#2b383e', 'metal');
    addWarmFixture(`sw-conn-east-sconce-${wz}`, 17.92, 5.45, wz, wz === 2.2, 14, 0.65);
  }
  // Exterior Cantilevered Catwalk (`connector-mid-landing` at x: 11.5..19.5, z: -4.5..12.5, y = 2.8m) with yellow safety railings
  box('sw-conn-catwalk-deck', 15.8, 2.72, 3.5, 7.6, 0.24, 15.8, '#8d8c86', 'concrete');
  buildRailingRun(ctx, 'sw-conn-catwalk-rail-e', 19.4, 2.8, -4.2, 19.4, 2.8, 11.2, '#d7b239', '#454c50', 0.92, 2.4);
  buildRailingRun(ctx, 'sw-conn-catwalk-rail-s', 11.5, 2.8, -4.2, 19.4, 2.8, -4.2, '#d7b239', '#454c50', 0.92, 2.2);

  // Squeaky Service Doorway Frame (`mid-east-frame-*` at x = 4.15, y = 5.6..8.4m)
  box('sw-mid-east-wall-s1', 4.15, 7.05, -11.0, 0.9, 2.9, 6.0, '#858884', 'concrete');
  box('sw-mid-east-wall-s2', 4.15, 7.05, -1.6, 0.9, 2.9, 5.8, '#858884', 'concrete');
  box('sw-mid-east-wall-n', 4.15, 6.45, 15.35, 0.9, 1.7, 17.3, '#858884', 'concrete');
  box('sw-squeaky-lintel', 4.15, 8.2, -6.25, 0.92, 0.42, 3.6, '#d7b239', 'metal');
  box('sw-squeaky-jamb-s', 4.15, 6.95, -7.9, 0.92, 2.5, 0.22, '#394044', 'metal');
  box('sw-squeaky-jamb-n', 4.15, 6.95, -4.6, 0.92, 2.5, 0.22, '#394044', 'metal');

  // 4D. Lower Central Concrete Arch Bridge over the Main Canal (`b-canal-bridge-*`, x: 18.6..28.9, z: -15.5..-8.5, y = 0..1.4m)
  const mainBridgeDraft = new MeshDraft();
  addArchedWall(mainBridgeDraft, {
    along: 'x',
    from: 19.2,
    to: 28.2,
    openFrom: 20.6,
    openTo: 26.8,
    springY: 0.15,
    rise: 1.12,
    topY: 1.42,
    faceA: -14.6,
    faceB: -9.4,
    metres: LIVE_SURFACE_METRES.concrete,
    steps: 18,
  });
  detailMesh(mainBridgeDraft.build('sw-main-canal-bridge-arch', scene), '#767978', 'concrete');
  box('sw-main-bridge-deck', 23.75, 1.35, -12.0, 5.7, 0.16, 5.2, '#697175', 'metal');
  for (let gx = 21.2; gx <= 26.3; gx += 0.85) {
    box(`sw-bridge-grate-${gx.toFixed(1)}`, gx, 1.42, -12.0, 0.14, 0.03, 4.8, '#4e585d', 'metal').metadata = { castShadow: false };
  }
  // Bridge stone/concrete side copings and metal safety railings (`b-canal-bridge-rail-s/n`)
  box('sw-main-bridge-curb-s', 23.75, 1.48, -14.4, 7.2, 0.22, 0.36, '#888a86', 'concrete');
  box('sw-main-bridge-curb-n', 23.75, 1.48, -9.6, 7.2, 0.22, 0.36, '#888a86', 'concrete');
  buildRailingRun(ctx, 'sw-main-bridge-rail-s', 19.0, 1.4, -14.4, 28.5, 1.4, -14.4, '#5a6266', '#3a4044', 0.86, 1.9);
  buildRailingRun(ctx, 'sw-main-bridge-rail-n', 19.0, 1.4, -9.6, 28.5, 1.4, -9.6, '#5a6266', '#3a4044', 0.86, 1.9);
  // Western concrete bridge abutment causeway & jetty pier supporting the west canal embankment and sandbag crate (x: 10.6..19.0, z: -17.5..-9.5)
  box('sw-main-bridge-west-causeway', 14.8, -0.08, -13.2, 8.4, 0.38, 7.8, '#7a7d7b', 'concrete');
  box('sw-main-bridge-west-curb', 14.8, 0.16, -9.4, 8.4, 0.22, 0.38, '#8d8f8b', 'stone');

  // Canal Divider Piers & Sluice Embankments (`canal-tracks-divider` at 24..28.5, -24..-16.5; `canal-divider-pillar` at 28..31, -15.5..-12.5)
  box('sw-canal-south-embankment', 26.25, 1.35, -20.25, 4.5, 2.7, 7.5, '#7c7e7a', 'concrete');
  box('sw-canal-south-embankment-top', 26.25, 2.78, -20.25, 4.8, 0.2, 7.8, '#9e9b93', 'paving');
  buildRailingRun(ctx, 'sw-canal-embank-rail-w', 24.1, 2.8, -23.8, 24.1, 2.8, -16.6, '#485054', '#383e42', 0.85, 2.4);
  box('sw-canal-bridge-east-pier', 29.5, 1.35, -14.0, 3.0, 2.7, 3.0, '#787b78', 'concrete');
  box('sw-canal-bridge-east-pier-cap', 29.5, 2.78, -14.0, 3.25, 0.2, 3.25, '#9c9991', 'stone');

  // 4E. East Colorful Graffiti Culvert Arch & Storm Pipe Embankment (`b-divider-west`, `b-divider-east`, `b-pipe-roof`, x: 22.8..34.5, z: -2..15.5)
  // Look at the reference image just to the right of the central bridge:
  // A concrete retaining wall with a semicircular culvert tunnel mouth (`x = 25.6..30.0`), covered in a vibrant
  // colorful street-art mural (orange, red, yellow, green, blue bubble shapes) around the arch!
  const graffitiArchDraft = new MeshDraft();
  addArchedWall(graffitiArchDraft, {
    along: 'x',
    from: 22.8,
    to: 33.5,
    openFrom: 25.4,
    openTo: 30.2,
    springY: 0.35,
    rise: 2.05,
    topY: 3.45,
    faceA: 1.4,
    faceB: 3.2,
    metres: LIVE_SURFACE_METRES.concrete,
    steps: 20,
  });
  detailMesh(graffitiArchDraft.build('sw-graffiti-culvert-arch-front', scene), '#757774', 'concrete');

  // Vibrant Colorful Graffiti Mural painted over the Culvert Arch facade (`z = 1.36`)!
  const eastGrafTex = new DynamicTexture('sw-east-arch-graffiti-tex', { width: 512, height: 256 }, scene, false);
  addDisposableTexture(eastGrafTex);
  const egCtx = eastGrafTex.getContext() as unknown as CanvasRenderingContext2D;
  egCtx.clearRect(0, 0, 512, 256);
  // Colorful street-art mural bands & bubble shapes around the semicircular arch cutout
  const muralBubbles: [number, number, number, string][] = [
    [90, 140, 68, '#5bb450'],
    [150, 95, 64, '#e69d32'],
    [220, 72, 62, '#dc4c3e'],
    [295, 76, 64, '#e8c438'],
    [365, 105, 62, '#d9534f'],
    [425, 148, 66, '#3b94d4'],
    [120, 185, 48, '#8cc63f'],
    [395, 190, 50, '#46b8da'],
  ];
  for (const [bx, by, br, bcol] of muralBubbles) {
    egCtx.fillStyle = bcol;
    egCtx.beginPath();
    egCtx.arc(bx, by, br, 0, Math.PI * 2);
    egCtx.fill();
    egCtx.lineWidth = 5;
    egCtx.strokeStyle = 'rgba(38, 32, 28, 0.78)';
    egCtx.stroke();
  }
  // Accent street-art stars/dots
  for (let i = 0; i < 18; i++) {
    egCtx.fillStyle = i % 2 ? '#fff4d2' : '#282422';
    egCtx.beginPath();
    egCtx.arc(70 + ((i * 43) % 370), 50 + ((i * 29) % 140), 6 + (i % 4) * 3, 0, Math.PI * 2);
    egCtx.fill();
  }
  // Cut out the semicircular tunnel opening at the bottom center of the texture so the dark culvert opening stays clear!
  egCtx.globalCompositeOperation = 'destination-out';
  egCtx.beginPath();
  egCtx.arc(256, 256, 128, Math.PI, 0, false);
  egCtx.closePath();
  egCtx.fill();
  egCtx.globalCompositeOperation = 'source-over';
  // Dark concrete arch ring border
  egCtx.strokeStyle = 'rgba(65, 62, 58, 0.9)';
  egCtx.lineWidth = 10;
  egCtx.beginPath();
  egCtx.arc(256, 256, 130, Math.PI, 0, false);
  egCtx.stroke();
  eastGrafTex.update();
  eastGrafTex.hasAlpha = true;

  const eastGrafMat = new StandardMaterial('sw-east-arch-graffiti-mat', scene);
  addDisposableMaterial(eastGrafMat);
  eastGrafMat.diffuseTexture = eastGrafTex;
  eastGrafMat.useAlphaFromDiffuseTexture = true;
  eastGrafMat.specularColor = Color3.Black();
  const eastGrafPlane = MeshBuilder.CreatePlane('sw-east-arch-graffiti-plane', { width: 10.6, height: 3.3 }, scene);
  eastGrafPlane.position.set(28.15, 1.72, 1.34);
  eastGrafPlane.material = eastGrafMat;
  eastGrafPlane.metadata = { castShadow: false };
  register(eastGrafPlane);

  // Culvert sidewalls (`b-divider-west` at 22.8..25.6, 1.5..12.0; `b-divider-east` at 30.0..33.5, 1.5..15.5)
  // Topped with a stone-paved upper terrace deck (`y = 3.45m`) and timber/steel industrial partition fence on the B-site edge!
  box('sw-culvert-wall-west', 24.2, 1.72, 6.75, 2.8, 3.44, 10.5, '#787a77', 'concrete');
  box('sw-culvert-wall-east', 31.75, 1.72, 8.5, 3.5, 3.44, 14.0, '#787a77', 'concrete');
  box('sw-culvert-vault-ceiling', 27.8, 3.1, 8.5, 4.6, 0.7, 14.0, '#6a6e70', 'concrete', true);
  box('sw-culvert-upper-terrace', 28.15, 3.48, 8.5, 10.8, 0.14, 13.8, '#aba396', 'paving', true);
  // Timber & steel industrial hoarding wall along the B-site north face of the culvert terrace (matching reference!)
  box('sw-b-south-timber-screen', 24.2, 4.25, 12.1, 3.2, 1.45, 0.28, '#8b6844', 'timber');
  box('sw-b-south-timber-cap-w', 24.2, 5.02, 12.1, 3.35, 0.14, 0.36, '#485054', 'metal');
  for (const px of [22.7, 24.2, 25.7]) {
    box(`sw-b-timber-post-w-${px}`, px, 4.28, 12.1, 0.18, 1.56, 0.34, '#3e454a', 'metal');
  }
  box('sw-b-south-timber-screen-e', 31.75, 4.25, 15.4, 3.6, 1.45, 0.28, '#8b6844', 'timber');
  box('sw-b-south-timber-cap-e', 31.75, 5.02, 15.4, 3.75, 0.14, 0.36, '#485054', 'metal');
  for (const px of [30.05, 31.75, 33.45]) {
    box(`sw-b-timber-post-e-${px}`, px, 4.28, 15.4, 0.18, 1.56, 0.34, '#3e454a', 'metal');
  }
  buildRailingRun(ctx, 'sw-culvert-terrace-rail-w', 22.9, 3.5, 1.6, 22.9, 3.5, 12.0, '#d7b239', '#454c50', 0.88, 2.5);
  buildRailingRun(ctx, 'sw-culvert-terrace-rail-s', 22.9, 3.5, 1.5, 33.4, 3.5, 1.5, '#d7b239', '#454c50', 0.88, 2.5);
  addWarmFixture('sw-pipe-culvert-lamp', 27.8, 2.55, 8.0, true, 12, 0.55);

  // 4F. Eastern Main Tunnel Underpass (`b-tunnel-baffle`, `b-tunnel-east-pocket`, `b-main-tunnel-roof` at x: 33.5..46, z: -4..15.8)
  box('sw-main-tunnel-baffle-wall', 35.55, 1.7, 6.0, 4.1, 3.4, 3.0, '#707474', 'concrete');
  box('sw-main-tunnel-east-wall', 44.2, 1.7, 7.0, 3.6, 3.4, 21.5, '#686c6c', 'concrete');
  box('sw-main-tunnel-roof-slab', 39.8, 3.55, 6.0, 12.4, 0.35, 19.8, '#7c7e7c', 'concrete', true);
  box('sw-main-tunnel-roof-paving', 39.8, 3.74, 6.0, 12.2, 0.08, 19.4, '#9e9b93', 'paving', true);
  buildRailingRun(ctx, 'sw-main-tunnel-south-rail', 34.0, 3.75, -3.8, 45.2, 3.75, -3.8, '#d7b239', '#454c50', 0.88, 2.5);
  addWarmFixture('sw-main-tun-lamp-1', 40.0, 3.28, 0.0, true, 15, 0.65);
  addWarmFixture('sw-main-tun-lamp-2', 40.0, 3.28, 10.5, true, 15, 0.65);

  // ===========================================================================
  // 5. Bombsite B Pumping Station, Two-Story Control Building & Cylindrical Silo
  // ===========================================================================
  // 5A. Two-Story Industrial Control Building (`Control Deck`, x: 15.8..29.0, z: 25.8..37.5, y = 0.0m..7.8m)
  // Ground-floor heavy concrete base (`b-control-stair-underfill`, `b-west-perimeter`, `b-north-retaining`)
  box('sw-b-west-retaining-wall', 14.7, 2.8, 26.1, 2.4, 5.6, 21.2, '#737776', 'concrete');
  box('sw-b-control-lower-hall', 22.4, 1.8, 31.2, 12.8, 3.6, 10.6, '#787b7a', 'concrete');
  // Recessed dark industrial pump-bay doors & structural pilasters along the B-facing ground floor (`z = 25.9`)
  for (const px of [16.5, 20.2, 24.5, 28.6]) {
    box(`sw-b-control-pier-${px}`, px, 1.8, 25.85, 0.65, 3.6, 0.45, '#868988', 'concrete');
  }
  box('sw-b-control-lower-door-w', 18.3, 1.35, 25.88, 2.2, 2.6, 0.14, '#3d454a', 'metal');
  box('sw-b-control-lower-door-e', 26.5, 1.35, 25.88, 2.4, 2.6, 0.14, '#3d454a', 'metal');
  addWarmFixture('sw-b-hall-sconce-w', 22.3, 3.15, 25.72, true, 16, 0.78);
  addWarmFixture('sw-b-hall-sconce-e', 26.5, 3.15, 25.72, true, 16, 0.78);

  // Second-floor Control Deck Observation Room (`y = 3.6..6.7m`, matching walkable 'upper' balcony & `control-deck-booth`)
  box('sw-control-deck-floor-slab', 22.5, 3.52, 31.0, 13.2, 0.28, 10.4, '#6e7376', 'concrete');
  // Structural concrete corner piers & window Mullions around the second-floor observation deck
  for (const [px, pz] of [
    [16.4, 26.3],
    [20.4, 26.3],
    [24.4, 26.3],
    [28.6, 26.3],
    [28.6, 30.8],
    [28.6, 35.6],
    [16.4, 35.6],
  ]) {
    box(`sw-control-upper-pier-${px}-${pz}`, px, 5.15, pz, 0.62, 3.1, 0.62, '#84888a', 'concrete');
  }
  // Upper window spandrel sills & dark observation window frames (matches `control-deck-front-rail`, `control-deck-east-rail`, `control-deck-booth`)
  box('sw-control-spandrel-s', 22.5, 4.05, 26.1, 12.6, 0.9, 0.36, '#75797b', 'concrete');
  box('sw-control-spandrel-e', 28.75, 4.05, 31.0, 0.36, 0.9, 10.0, '#75797b', 'concrete');
  box('sw-control-booth-rear', 22.5, 5.15, 35.7, 12.6, 3.1, 0.55, '#727678', 'concrete');
  box('sw-control-booth-cabin', 26.75, 5.05, 34.3, 4.4, 2.9, 3.3, '#676e72', 'metal');
  // Interior telemetry desk & glowing monitors inside the Control Deck
  box('sw-booth-desk', 26.8, 4.12, 33.4, 2.2, 1.0, 0.65, '#4a5358', 'metal');
  box('sw-booth-screen-a', 26.2, 4.82, 33.3, 0.62, 0.4, 0.06, '#71c6df').metadata = { castShadow: false };
  box('sw-booth-screen-b', 27.1, 4.82, 33.3, 0.62, 0.4, 0.06, '#5bc48a').metadata = { castShadow: false };
  addWarmFixture('sw-control-interior-lamp', 22.5, 6.45, 30.5, true, 14, 0.65);

  // Sloped Dark Slate-Metal Industrial Roof over the Two-Story Control Building (`control-deck-hood`, cutaway = true)
  // Matches the distinctive two-story grey metallic roof overlooking Site B in the reference image!
  box('sw-control-roof-eave', 22.5, 6.72, 31.0, 13.8, 0.24, 11.2, '#4d545a', 'metal', true);
  angledBox(ctx, 'sw-control-roof-slope-s', 22.5, 7.18, 28.4, 13.6, 0.24, 5.8, 0, '#5a626a', 'metal', true, -0.18);
  angledBox(ctx, 'sw-control-roof-slope-n', 22.5, 7.18, 33.6, 13.6, 0.24, 5.8, 0, '#525a62', 'metal', true, 0.18);
  box('sw-control-roof-ridge', 22.5, 7.72, 31.0, 13.7, 0.34, 1.25, '#3e454a', 'metal', true);
  // Rooftop exhaust chimney & dormer hatch on the Control Building roof
  const roofFlue = detailMesh(
    MeshBuilder.CreateCylinder('sw-control-roof-flue', { height: 1.15, diameter: 0.68, tessellation: 14 }, scene),
    '#444b50',
    'metal',
    true,
  );
  roofFlue.position.set(25.2, 8.15, 29.8);
  box('sw-control-roof-hatch', 20.2, 7.82, 32.0, 1.8, 0.48, 1.5, '#485056', 'metal', true);

  // 5B. Tall Cylindrical Concrete Water Silo / Pressure Tower (`b-silo-pillar` at x = 29, z = 25, y = 0..5.6m)
  const siloPlinth = detailMesh(
    MeshBuilder.CreateCylinder('sw-silo-plinth', { height: 0.48, diameter: 3.18, tessellation: 24 }, scene),
    '#5e6364',
    'concrete',
  );
  siloPlinth.position.set(29.0, 0.24, 25.0);
  const siloBody = detailMesh(
    MeshBuilder.CreateCylinder('sw-silo-core', { height: 5.15, diameter: 2.96, tessellation: 24 }, scene),
    '#878a88',
    'concrete',
  );
  siloBody.position.set(29.0, 2.8, 25.0);
  const siloCap = detailMesh(
    MeshBuilder.CreateCylinder('sw-silo-cap', { height: 0.42, diameterTop: 2.25, diameterBottom: 3.04, tessellation: 24 }, scene),
    '#6c7173',
    'concrete',
  );
  siloCap.position.set(29.0, 5.52, 25.0);
  for (const [bi, by] of [1.4, 2.8, 4.2, 5.15].entries()) {
    const band = detailMesh(
      MeshBuilder.CreateTorus(`sw-silo-band-${bi}`, { diameter: 3.0, thickness: 0.075, tessellation: 24 }, scene),
      '#4d5356',
      'metal',
    );
    band.position.set(29.0, by, 25.0);
  }
  // Vertical steel inspection ladder on the silo
  for (const lx of [28.72, 29.28]) {
    box(`sw-silo-ladder-rail-${lx}`, lx, 2.8, 23.46, 0.05, 5.1, 0.05, '#42484c', 'metal').metadata = { castShadow: false };
  }
  for (let ly = 0.6; ly <= 5.0; ly += 0.45) {
    box(`sw-silo-ladder-rung-${ly.toFixed(2)}`, 29.0, ly, 23.46, 0.56, 0.04, 0.04, '#42484c', 'metal').metadata = { castShadow: false };
  }

  // 5C. Twin Blue Turbine Pumps (`b-pump-west` at 25.6, 25; `b-pump-east` at 32.4, 25) & Overhead Pipe Bridge (`b-site-bridge-beam`)
  for (const [label, px] of [['west', 25.6], ['east', 32.4]] as const) {
    box(`sw-pump-plinth-${label}`, px, 0.16, 25.0, 2.38, 0.32, 1.95, '#64696a', 'concrete');
    const drum = detailMesh(
      MeshBuilder.CreateCylinder(`sw-pump-drum-${label}`, { height: 2.08, diameter: 1.18, tessellation: 16 }, scene),
      '#34688e',
      'metal',
    );
    drum.rotation.z = Math.PI / 2;
    drum.position.set(px, 0.94, 25.0);
    const motor = detailMesh(
      MeshBuilder.CreateCylinder(`sw-pump-motor-${label}`, { height: 0.88, diameter: 0.68, tessellation: 14 }, scene),
      '#d7b239',
      'metal',
    );
    motor.position.set(px, 1.34, 25.0);
    const riser = detailMesh(
      MeshBuilder.CreateCylinder(`sw-pump-riser-${label}`, { height: 2.35, diameter: 0.26, tessellation: 10 }, scene),
      '#3d769e',
      'metal',
    );
    riser.position.set(px, 3.12, 25.0);
    const headerX = (px + 29.0) / 2;
    const header = detailMesh(
      MeshBuilder.CreateCylinder(`sw-pump-header-${label}`, { height: Math.abs(px - 29.0), diameter: 0.24, tessellation: 10 }, scene),
      '#3d769e',
      'metal',
    );
    header.rotation.z = Math.PI / 2;
    header.position.set(headerX, 4.18, 25.0);
  }
  // Overhead steel pipe truss bridge (`b-site-bridge-beam` at x: 22.8..34.0, z: 16.0..17.6, y = 2.8..3.6m, cutaway)
  box('sw-b-pipe-bridge-truss', 28.4, 3.2, 16.8, 11.2, 0.72, 1.5, '#545c60', 'metal', true);

  // 5D. Bombsite B East Retaining Walls, Service Corridor & Valve Cage (`ct-service-*`, `b-east-cabinet`, `b-jail-*`)
  box('sw-ct-service-divider-wall', 28.5, 2.8, 41.0, 8.6, 5.6, 10.0, '#787b7a', 'concrete');
  box('sw-ct-service-outer-east', 42.8, 2.4, 36.9, 6.4, 4.8, 14.2, '#747877', 'concrete');
  box('sw-ct-service-roof', 36.25, 6.2, 37.2, 7.5, 0.35, 14.5, '#686d70', 'concrete', true);
  // East perimeter retaining wall framing Bombsite B yard (matching reference right-side wall with orange piping & lamp!)
  box('sw-b-east-retaining-wall', 45.2, 2.1, 26.5, 1.2, 4.2, 22.5, '#7c7e7b', 'concrete');
  box('sw-b-east-retaining-coping', 45.2, 4.3, 26.5, 1.45, 0.22, 22.8, '#9a9b96', 'stone');
  addWarmFixture('sw-b-east-wall-lamp', 44.45, 3.45, 25.0, true, 14, 0.65);

  // East Hydro-Valve Steel Control Cabinet (`b-east-cabinet` at 40.2..43.2, 23.5..26.8)
  box('sw-b-east-cabinet-body', 41.7, 1.08, 25.15, 3.0, 2.15, 3.3, '#436478', 'metal');
  box('sw-b-cabinet-trim', 40.17, 1.25, 25.15, 0.06, 1.45, 2.2, '#2d3f48', 'metal');
  box('sw-b-cabinet-warn', 40.13, 1.72, 25.15, 0.04, 0.22, 0.65, '#d7b239');

  // East Maintenance Valve Cage (`b-jail-wall-s`, `b-jail-wall-n`, `b-jail-pillar` at x: 42.2..46.0, z: 18.2..22.6)
  box('sw-b-jail-wall-s', 44.3, 1.28, 18.5, 3.4, 2.55, 0.6, '#767b7d', 'concrete');
  box('sw-b-jail-wall-n', 44.1, 1.28, 22.3, 3.8, 2.55, 0.6, '#767b7d', 'concrete');
  box('sw-b-jail-pillar', 44.35, 0.78, 20.5, 1.7, 1.55, 1.4, '#646c70', 'concrete');
  for (let jz = 19.1; jz <= 21.7; jz += 0.65) {
    box(`sw-jail-post-${jz.toFixed(1)}`, 42.3, 1.25, jz, 0.06, 2.5, 0.06, '#485256', 'metal').metadata = { castShadow: false };
  }
  paintedSign('sw-jail-sign', 'VALVE CAGE // B', 44.3, 2.1, 21.95, 2.4, 0.4, '#363c3e', '#e7c152');

  // A-Under Stairs & Balcony (`a-under-south-rail`, `a-under-west-rail`, x: 10.6..16.2, z: 29.5..42, y = 3.6..5.6m)
  box('sw-a-under-balcony-slab', 13.4, 3.45, 31.2, 5.6, 0.3, 3.6, '#6e7478', 'concrete');
  buildRailingRun(ctx, 'sw-a-under-rail-s', 10.7, 3.6, 29.7, 16.0, 3.6, 29.7, '#d7b239', '#454c50', 0.92, 2.2);
  buildRailingRun(ctx, 'sw-a-under-rail-w', 10.75, 3.6, 29.7, 10.75, 3.6, 41.0, '#d7b239', '#454c50', 0.92, 2.5);

  // ===========================================================================
  // 6. Lower-Left T Service Yard Retaining Walls & Lower-Right Drainage Utility Shed
  // ===========================================================================
  // T Service Yard North Retaining Wall (`t-yard-north-wall` at 3..16, -44..-42.6; `spine-drainage-cliff-s` at 4.5..16, -42.6..-35)
  box('sw-t-yard-north-retaining', 9.5, 4.3, -43.3, 13.0, 3.0, 1.4, '#797b78', 'concrete');
  box('sw-t-yard-north-coping', 9.5, 5.88, -43.3, 13.3, 0.2, 1.65, '#9b9c96', 'stone');
  box('sw-t-yard-west-step-wall', -10.0, 4.2, -43.2, 16.0, 2.8, 1.2, '#7d7f7b', 'concrete');
  // Drainage ramp side retaining walls (`drainage-ramp-north-wall`, `drainage-ramp-south-wall` at x: 16..26.5)
  box('sw-drainage-ramp-wall-n', 21.25, 1.65, -42.5, 10.5, 3.3, 1.8, '#787a77', 'concrete');
  box('sw-drainage-ramp-wall-s', 21.25, 1.45, -49.15, 10.5, 2.9, 1.3, '#787a77', 'concrete');
  buildRailingRun(ctx, 'sw-drainage-ramp-rail-n', 16.2, 2.8, -43.4, 26.3, 0.0, -43.4, '#d7b239', '#454c50', 0.85, 2.5);

  // Lower-Right Drainage Maintenance Utility Outbuilding (`drainage-booth` at x: 23.5..27.0, z: -29.5..-26.0, y = 0..2.8m)
  // Plus the southern drainage checkpoint shed at (x: 18..22.5, z: -45..-40.5) visible in the bottom-right of the reference!
  for (const [si, [sx, sz, sw, sd, sh, yaw]] of ([
    [25.25, -27.75, 3.5, 3.5, 2.75, 0],
    [19.2, -45.5, 3.8, 3.6, 2.65, 0.25],
  ] as [number, number, number, number, number, number][]).entries()) {
    angledBox(ctx, `sw-drainage-shed-body-${si}`, sx, sh / 2, sz, sw, sh, sd, yaw, '#8b8d86', 'concrete');
    angledBox(ctx, `sw-drainage-shed-roof-${si}`, sx, sh + 0.14, sz, sw + 0.42, 0.28, sd + 0.42, yaw, '#727c6e', 'concrete');
    angledBox(ctx, `sw-drainage-shed-moss-${si}`, sx, sh + 0.29, sz, sw - 0.3, 0.03, sd - 0.3, yaw, '#5d6e52', 'grass');
    angledBox(ctx, `sw-drainage-shed-door-${si}`, sx, 1.1, sz - sd / 2 - 0.04, 1.15, 2.1, 0.1, yaw, '#42584c', 'metal');
  }
}
