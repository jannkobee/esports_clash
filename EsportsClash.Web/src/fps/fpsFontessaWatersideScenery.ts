import { MeshBuilder, type Mesh, type Scene } from '@babylonjs/core';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import type { buildFontessaCraft } from './fpsFontessaCraft.ts';
import { craftNoise } from './fpsFontessaCraft.ts';
import { MeshDraft, type DraftPoint } from './fpsVillageMeshDraft.ts';
import {
  WATERSIDE_ARCHES, WATERSIDE_COUNTRY_CANAL, WATERSIDE_CULVERT, WATERSIDE_PERGOLA_BRIDGE, WATERSIDE_PERGOLA_RAFTERS,
  WATERSIDE_SHED, WATERSIDE_SHOP, WATERSIDE_SHOP_GATE_LEAVES, WATERSIDE_SLUICE, WATERSIDE_SLUICE_CHIMNEY, watersideGateTop,
} from './fpsFontessaWaterside.ts';

type Craft = ReturnType<typeof buildFontessaCraft>;
interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }

const PLASTER = '#d3bf9f', STONE = '#c7b494', DRESSED = '#dccbaa', TILE = '#a6654a', TIMBER = '#7b5a3e', IRON = '#3f4a43';
const ROSES = ['#c2465c', '#d9737f', '#e9a5a8', '#f0d7c4'];
const WATER_Y = -1.6, BED_Y = -2.5;

/**
 * Draws the garden waterside from `fpsFontessaWaterside.ts`: arch masonry, tiled gables, the sluice mechanism, the
 * Flower Shop's fittings and stock, roses on the bridge pergola, the culvert faces, the canal's run into the
 * countryside and the potting shed. Walls, piers and furniture with colliders are drawn by the viewer from their solids.
 */
export function buildFontessaWaterside(scene: Scene, b: VillageBuilder, craft: Craft): void {
  for (const a of WATERSIDE_ARCHES) {
    const wet = a.top <= 0;
    craft.arch(`waterside-${a.id}-arch`, a.along, a.from, a.to, a.face, a.depth, a.spring, a.rise, a.top,
      wet ? '#b4a283' : PLASTER, true, wet ? 'stone' : 'plaster');
  }
  buildSluiceHouse(scene, b, craft);
  buildFlowerShop(scene, b, craft);
  buildPergolaRoses(scene, b, craft);
  buildCountryCanal(scene, b, craft);
  buildPottingShed(scene, b, craft);
}

/** A tiled gable over `roof`, ridge along `along`, with plastered gable ends on the wall faces of `walls`. */
function gable(scene: Scene, b: VillageBuilder, craft: Craft, name: string, roof: Rect, walls: Rect, eave: number, ridge: number,
  along: 'x' | 'z', wallColor = PLASTER): Mesh[] {
  const t = .12, tiles = new MeshDraft(), ends = new MeshDraft();
  const P = (u: number, y: number, v: number): DraftPoint => along === 'z' ? { x: u, y, z: v } : { x: v, y, z: u };
  const [u0, u1] = along === 'z' ? [roof.minX, roof.maxX] : [roof.minZ, roof.maxZ];
  const [v0, v1] = along === 'z' ? [roof.minZ, roof.maxZ] : [roof.minX, roof.maxX];
  const [w0, w1] = along === 'z' ? [walls.minX, walls.maxX] : [walls.minZ, walls.maxZ];
  const [e0, e1] = along === 'z' ? [walls.minZ, walls.maxZ] : [walls.minX, walls.maxX];
  const uc = (u0 + u1) / 2, half = (u1 - u0) / 2, rise = ridge - eave - t, slope = Math.hypot(half, rise), m = 3.2;
  const span = (v1 - v0) / m;
  for (const s of [-1, 1]) {
    const ue = s < 0 ? u0 : u1, ny = half / slope, nu = s * rise / slope;
    tiles.quad([P(ue, eave + t, v0), P(uc, ridge, v0), P(uc, ridge, v1), P(ue, eave + t, v1)], P(nu, ny, 0),
      [[0, 0], [slope / m, 0], [slope / m, span], [0, span]]);
    tiles.quad([P(ue, eave, v0), P(uc, ridge - t, v0), P(uc, ridge - t, v1), P(ue, eave, v1)], P(-nu, -ny, 0),
      [[0, 0], [slope / m, 0], [slope / m, span], [0, span]]);
    tiles.quad([P(ue, eave, v0), P(ue, eave + t, v0), P(ue, eave + t, v1), P(ue, eave, v1)], P(s, 0, 0),
      [[0, 0], [.04, 0], [.04, span], [0, span]]);
    for (const [v, d] of [[v0, -1], [v1, 1]] as const) tiles.quad([P(ue, eave, v), P(ue, eave + t, v), P(uc, ridge, v), P(uc, ridge - t, v)],
      P(0, 0, d), [[0, 0], [0, .04], [slope / m, .04], [slope / m, 0]]);
  }
  // Gable ends: the wall continues up to the underside of the roof.
  const wc = (w0 + w1) / 2, gableTop = ridge - t - (half - (w1 - w0) / 2) * rise / half;
  for (const [v, d] of [[e0, -1], [e1, 1]] as const) for (const side of [-1, 1]) ends.tri([P(w0, eave, v), P(w1, eave, v), P(wc, gableTop, v)],
    P(0, 0, d * side), [[0, 0], [(w1 - w0) / m, 0], [(w1 - w0) / 2 / m, (gableTop - eave) / m]]);
  const meshes = [craft.surface(tiles.build(`${name}-tiles`, scene), 'clay', TILE), craft.surface(ends.build(`${name}-gable`, scene), 'plaster', wallColor)];
  const ridgeLength = v1 - v0 + .1;
  meshes.push(along === 'z' ? b.box(`${name}-ridge-cap`, uc, ridge - .02, (v0 + v1) / 2, .2, .1, ridgeLength, '#9a5a42')
    : b.box(`${name}-ridge-cap`, (v0 + v1) / 2, ridge - .02, uc, ridgeLength, .1, .2, '#9a5a42'));
  for (const mesh of meshes) mesh.metadata = { ...(mesh.metadata ?? {}), cutawayRoof: true };
  return meshes;
}

/**
 * The passage's open double gate: weathered vertical planks under an arched head, three iron straps with rivets,
 * hinge pintles and a ring pull on the meeting edge. The layout's leaves give the hinge, swing and arched top.
 */
function buildShopGate(scene: Scene, b: VillageBuilder, craft: Craft) {
  const PLANKS = ['#8c6a4a', '#7d5d40', '#977354', '#86664a', '#7a5a3f', '#916f4f'];
  for (const leaf of WATERSIDE_SHOP_GATE_LEAVES) {
    const yaw = -Math.atan2(leaf.dz, leaf.dx), nx = -leaf.dz, nz = leaf.dx, half = leaf.thickness / 2;
    const at = (u: number, offset: number, y: number): DraftPoint => ({ x: leaf.x + leaf.dx * u + nx * offset, y, z: leaf.z + leaf.dz * u + nz * offset });
    const local = (part: string, u: number, y: number, offset: number, w: number, h: number, d: number, color: string) => {
      const p = at(u, offset, y), mesh = b.box(`${leaf.id}-${part}`, p.x, p.y, p.z, w, h, d, color);
      mesh.rotation.y = yaw;
      return mesh;
    };
    // The leaf body: a slab whose head follows the arch.
    const body = new MeshDraft(), steps = 12, m = 2;
    for (let i = 0; i < steps; i++) {
      const u0 = leaf.length * i / steps, u1 = leaf.length * (i + 1) / steps, t0 = watersideGateTop(u0, leaf.maxTop), t1 = watersideGateTop(u1, leaf.maxTop);
      for (const side of [-1, 1]) body.quad([at(u0, side * half, leaf.bottom), at(u1, side * half, leaf.bottom), at(u1, side * half, t1),
        at(u0, side * half, t0)], { x: nx * side, y: 0, z: nz * side }, [[u0 / m, 0], [u1 / m, 0], [u1 / m, t1 / m], [u0 / m, t0 / m]]);
      const slope = Math.atan2(t1 - t0, u1 - u0);
      body.quad([at(u0, -half, t0), at(u1, -half, t1), at(u1, half, t1), at(u0, half, t0)],
        { x: -leaf.dx * Math.sin(slope), y: Math.cos(slope), z: -leaf.dz * Math.sin(slope) }, [[u0 / m, 0], [u1 / m, 0], [u1 / m, .05], [u0 / m, .05]]);
      body.quad([at(u0, -half, leaf.bottom), at(u1, -half, leaf.bottom), at(u1, half, leaf.bottom), at(u0, half, leaf.bottom)],
        { x: 0, y: -1, z: 0 }, [[u0 / m, 0], [u1 / m, 0], [u1 / m, .05], [u0 / m, .05]]);
    }
    for (const [u, d] of [[0, -1], [leaf.length, 1]] as const) {
      const top = watersideGateTop(u, leaf.maxTop);
      body.quad([at(u, -half, leaf.bottom), at(u, half, leaf.bottom), at(u, half, top), at(u, -half, top)],
        { x: leaf.dx * d, y: 0, z: leaf.dz * d }, [[0, 0], [.05, 0], [.05, top / m], [0, top / m]]);
    }
    craft.surface(body.build(`${leaf.id}-body`, scene), 'timber', '#7a5a3e');
    // Planks on both faces, cut square just under the arched head.
    const planks = 6, width = leaf.length / planks;
    for (const side of [-1, 1]) {
      const face = side * (half + .006);
      for (let i = 0; i < planks; i++) {
        const top = watersideGateTop(i * width, leaf.maxTop) - .05, h = top - leaf.bottom - .04;
        local(`plank-${side}-${i}`, (i + .5) * width, leaf.bottom + .02 + h / 2, face, width - .012, h, .012, PLANKS[(i + (side > 0 ? 0 : 3)) % PLANKS.length]);
      }
      for (const y of [.42, 1.32, 2.2]) {
        local(`strap-${side}-${y}`, leaf.length * .45, y, side * (half + .02), leaf.length * .86, .07, .026, '#3b3a35');
        for (let k = 0; k < 4; k++) local(`strap-rivet-${side}-${y}-${k}`, .1 + k * leaf.length * .26, y, side * (half + .036), .03, .03, .012, '#6d6a5f');
      }
      const ring = b.detail(MeshBuilder.CreateTorus(`${leaf.id}-ring-pull-${side}`, { diameter: .14, thickness: .022, tessellation: 14 }, scene), '#57544b');
      const p = at(leaf.length - .14, side * (half + .045), 1.1);
      ring.position.set(p.x, p.y, p.z);
      ring.rotation.set(Math.PI / 2, yaw, 0);
    }
    for (const y of [.42, 1.32, 2.2]) local(`pintle-${y}`, -.02, y, 0, .05, .1, .05, '#2f2f2b');
  }
}

/** Corner quoins and a plinth course, just proud of the plaster. */
function dressing(b: VillageBuilder, name: string, r: Rect, top: number) {
  for (const [i, [x, z]] of [[r.minX, r.minZ], [r.maxX, r.minZ], [r.minX, r.maxZ], [r.maxX, r.maxZ]].entries())
    for (let k = 0; k * .42 < top - .3; k++) {
      const long = k % 2 === 0, y = .35 + k * .42 + .19;
      const dx = Math.sign(x - (r.minX + r.maxX) / 2), dz = Math.sign(z - (r.minZ + r.maxZ) / 2);
      b.box(`${name}-quoin-${i}-${k}`, x - dx * (long ? .2 : .14) + dx * .015, y, z - dz * (long ? .14 : .2) + dz * .015,
        long ? .43 : .31, .38, long ? .31 : .43, DRESSED);
    }
  const course = (side: string, along: 'x' | 'z', a: number, c: number, at: number) => {
    if (c - a < .05) return;
    if (along === 'x') {
      b.box(`${name}-plinth-${side}-${a.toFixed(2)}`, (a + c) / 2, .175, at, c - a, .35, .05, STONE);
      b.box(`${name}-cornice-${side}-${a.toFixed(2)}`, (a + c) / 2, top - .06, at, c - a + .06, .12, .08, DRESSED);
    } else {
      b.box(`${name}-plinth-${side}-${a.toFixed(2)}`, at, .175, (a + c) / 2, .05, .35, c - a, STONE);
      b.box(`${name}-cornice-${side}-${a.toFixed(2)}`, at, top - .06, (a + c) / 2, .08, .12, c - a + .06, DRESSED);
    }
  };
  return course;
}

function buildSluiceHouse(scene: Scene, b: VillageBuilder, craft: Craft) {
  const s = WATERSIDE_SLUICE;
  const walls = { minX: s.minX, maxX: s.maxX, minZ: s.minZ, maxZ: s.maxZ };
  gable(scene, b, craft, 'waterside-sluice-roof', { minX: s.minX - s.overhang, maxX: s.maxX + s.overhang,
    minZ: s.minZ - s.overhang, maxZ: s.maxZ + s.overhang }, walls, s.eave, s.ridge, 'z');
  const chimney = b.box('waterside-sluice-chimney-stack', WATERSIDE_SLUICE_CHIMNEY.x, (s.eave + WATERSIDE_SLUICE_CHIMNEY.top) / 2,
    WATERSIDE_SLUICE_CHIMNEY.z, .5, WATERSIDE_SLUICE_CHIMNEY.top - s.eave, .5, PLASTER);
  const pot = b.box('waterside-sluice-chimney-cap', WATERSIDE_SLUICE_CHIMNEY.x, WATERSIDE_SLUICE_CHIMNEY.top - .04,
    WATERSIDE_SLUICE_CHIMNEY.z, .54, .08, .54, '#9a5a42');
  for (const mesh of [chimney, pot]) mesh.metadata = { cutawayRoof: true };

  const course = dressing(b, 'waterside-sluice', walls, s.eave);
  course('south', 'x', s.southDoor.to, s.maxX, s.minZ - .02);
  course('south', 'x', s.minX, s.southDoor.from, s.minZ - .02);
  course('north', 'x', s.minX, s.northDoor.from, s.maxZ + .02);
  course('north', 'x', s.northDoor.to, s.maxX, s.maxZ + .02);
  course('east', 'z', s.minZ, s.tower.minZ, s.maxX + .02);
  course('east', 'z', s.tower.maxZ, s.maxZ, s.maxX + .02);
  course('west', 'z', s.minZ, s.maxZ, s.minX - .02);

  // West arcade: stone sills, three iron bars per bay and geraniums along the sills.
  for (const [i, [from, to]] of s.arcade.entries()) {
    const zc = (from + to) / 2;
    b.box(`waterside-sluice-arcade-${i}-sill`, s.minX + s.wall / 2, s.arcadeSill + .03, zc, s.wall + .08, .06, to - from + .1, DRESSED);
    for (const k of [-1, 0, 1]) b.box(`waterside-sluice-arcade-${i}-bar-${k}`, s.minX + .08, (s.arcadeSill + s.arcadeSpring) / 2 + .2,
      zc + k * (to - from) / 4, .03, s.arcadeSpring - s.arcadeSill + .3, .03, IRON);
    craft.planting(`waterside-sluice-arcade-${i}`, s.minX + s.wall - .1, s.arcadeSill + .06, zc, .16, to - from - .2, 10);
  }
  // Door leaves stand open against the inside walls: planked, with iron straps and a ring pull. Lanterns mark both doors.
  const inner = { minX: s.minX + s.wall, maxX: s.maxX - s.wall, minZ: s.minZ + s.wall, maxZ: s.maxZ - s.wall };
  for (const [id, x, z, dir] of [['south', inner.minX + .04, inner.minZ + .8, 1], ['north', inner.maxX - .04, inner.maxZ - .8, -1]] as const) {
    b.box(`waterside-sluice-door-leaf-${id}`, x, 1.03, z, .05, 2.02, 1.5, '#5a4632');
    for (let i = 0; i < 5; i++) b.box(`waterside-sluice-door-${id}-plank-${i}`, x + dir * .03, 1.03, z - .6 + i * .3, .012, 1.96, .285,
      ['#7a5a3e', '#6f5137', '#83613f'][i % 3]);
    for (const y of [.35, 1.7]) b.box(`waterside-sluice-door-${id}-strap-${y}`, x + dir * .045, y, z + .3, .02, .07, .9, IRON);
    const ring = b.detail(MeshBuilder.CreateTorus(`waterside-sluice-door-${id}-ring`, { diameter: .12, thickness: .02, tessellation: 12 }, scene), '#57544b');
    ring.position.set(x + dir * .06, 1.05, z + .62); ring.rotation.z = Math.PI / 2;
  }
  // Stone thresholds under both doors, so the paving outside and the boards inside meet a step, not a seam.
  for (const [id, from, to, z] of [['south', s.southDoor.from, s.southDoor.to, s.minZ + s.wall / 2],
    ['north', s.northDoor.from, s.northDoor.to, s.maxZ - s.wall / 2]] as const)
    b.box(`waterside-sluice-threshold-${id}`, (from + to) / 2, .018, z, to - from + .1, .036, s.wall + .3, DRESSED);
  // One plank floor across the whole room: deck over the water and the landward ends alike.
  const floor = craft.surface(MeshBuilder.CreateGround('waterside-sluice-plank-floor',
    { width: inner.maxX - inner.minX, height: inner.maxZ - inner.minZ }, scene), 'timber', '#8a6c4c');
  floor.position.set((inner.minX + inner.maxX) / 2, .014, (inner.minZ + inner.maxZ) / 2);
  floor.isPickable = false;
  for (let i = 1; i < 6; i++) b.box(`waterside-sluice-floor-joint-${i}`, inner.minX + i * (inner.maxX - inner.minX) / 6, .02,
    (inner.minZ + inner.maxZ) / 2, .012, .006, inner.maxZ - inner.minZ, '#5d4632');
  // Boarded dado round the room and a dark rail on top of it, broken at the doors, the alcove and the arcade sills.
  const dado = (id: string, along: 'x' | 'z', a: number, c: number, at: number) => {
    if (c - a < .1) return;
    const mid = (a + c) / 2, len = c - a;
    if (along === 'x') {
      b.box(`waterside-sluice-dado-${id}`, mid, .47, at, len, .94, .02, '#8f6f4d');
      b.box(`waterside-sluice-dado-rail-${id}`, mid, .96, at, len, .05, .04, '#5a4430');
    } else {
      b.box(`waterside-sluice-dado-${id}`, at, .47, mid, .02, .94, len, '#8f6f4d');
      b.box(`waterside-sluice-dado-rail-${id}`, at, .96, mid, .04, .05, len, '#5a4430');
    }
  };
  dado('south', 'x', s.southDoor.to + .05, inner.maxX, inner.minZ + .011);
  dado('north', 'x', inner.minX, s.northDoor.from - .05, inner.maxZ - .011);
  dado('east-south', 'z', inner.minZ, s.alcove.from, inner.maxX - .011);
  dado('east-north', 'z', s.alcove.to, inner.maxZ, inner.maxX - .011);
  dado('west', 'z', inner.minZ, inner.maxZ, inner.minX + .011);
  // Oak joists under the ceiling boards.
  for (const z of [-1.9, -.5, .9, 2.3, 3.6]) {
    const joist = b.box(`waterside-sluice-joist-${z}`, (inner.minX + inner.maxX) / 2, s.eave - .2, z, inner.maxX - inner.minX, .16, .14, '#5f4630');
    joist.metadata = { cutawayRoof: true };
  }
  // Keeper's workbench in the south-east corner: a scarred top, legs, a vice, a tool board and a water-level ledger.
  const wb = s.workbench, wx = (wb.minX + wb.maxX) / 2, wz = (wb.minZ + wb.maxZ) / 2;
  b.box('waterside-sluice-workbench-top', wx, wb.height + .025, wz, wb.maxX - wb.minX + .04, .05, wb.maxZ - wb.minZ + .04, '#9a7650');
  b.box('waterside-sluice-workbench-shelf', wx, .2, wz, wb.maxX - wb.minX - .08, .04, wb.maxZ - wb.minZ - .06, '#6f5338');
  b.box('waterside-sluice-workbench-vice', wb.minX + .14, wb.height + .1, wb.maxZ - .06, .14, .14, .12, IRON);
  b.box('waterside-sluice-workbench-ledger', wx + .2, wb.height + .07, wz, .3, .04, .22, '#5a3f32');
  b.box('waterside-sluice-workbench-ledger-pages', wx + .2, wb.height + .093, wz, .28, .01, .2, '#ddcfae');
  b.box('waterside-sluice-tool-board', wx, 1.55, inner.minZ + .02, wb.maxX - wb.minX - .1, .7, .03, '#6f5338');
  for (const [i, h] of [.42, .3, .5, .36, .26].entries()) b.box(`waterside-sluice-tool-${i}`, wb.minX + .2 + i * .27, 1.62 - h / 2,
    inner.minZ + .05, i % 2 ? .05 : .03, h, .03, i % 2 ? '#5a5f52' : '#7a5d41');
  const coil = b.detail(MeshBuilder.CreateTorus('waterside-sluice-rope-coil', { diameter: .34, thickness: .06, tessellation: 16 }, scene), '#a88f63');
  coil.position.set(wb.maxX - .25, wb.height + .08, wz);
  // Water-level staff gauge beside the alcove: painted board with decimetre marks.
  b.box('waterside-sluice-gauge-board', inner.maxX - .02, 1.55, s.alcove.from - .3, .025, 1.1, .16, '#e6dcc4');
  for (let i = 0; i < 10; i++) b.box(`waterside-sluice-gauge-mark-${i}`, inner.maxX - .036, 1.05 + i * .1, s.alcove.from - .33,
    .008, .018, i % 5 ? .06 : .1, i % 5 ? '#3b3a35' : '#9a3a2e');
  // Stores in the north-west corner: a crate stack with its lid and bands, an oil barrel, sacks and a spare paddle.
  const cr = s.crates, cx = (cr.minX + cr.maxX) / 2, cz = (cr.minZ + cr.maxZ) / 2;
  b.box('waterside-sluice-crates-lid', cx, cr.height + .015, cz, cr.maxX - cr.minX + .03, .03, cr.maxZ - cr.minZ + .03, '#a8845b');
  for (const dz of [-.22, .22]) b.box(`waterside-sluice-crates-band-${dz}`, cx, cr.height / 2, cz + dz, cr.maxX - cr.minX + .02, cr.height - .04, .03, '#5a4430');
  b.box('waterside-sluice-crate-top', cx + .02, cr.height + .2, cz + .05, .44, .34, .42, '#9a7852');
  const br = s.barrel, barrel = b.detail(MeshBuilder.CreateCylinder('waterside-sluice-oil-barrel', { height: br.height, diameterTop: .5, diameterBottom: .5, tessellation: 16 }, scene), '#6f5236');
  barrel.position.set((br.minX + br.maxX) / 2, br.height / 2, (br.minZ + br.maxZ) / 2);
  for (const y of [.15, .67]) {
    const hoop = b.detail(MeshBuilder.CreateTorus(`waterside-sluice-oil-barrel-hoop-${y}`, { diameter: .52, thickness: .025, tessellation: 18 }, scene), IRON);
    hoop.position.set((br.minX + br.maxX) / 2, y, (br.minZ + br.maxZ) / 2);
  }
  for (const [i, dz] of [-.25, .1].entries()) {
    const sack = b.detail(MeshBuilder.CreateSphere(`waterside-sluice-sack-${i}`, { diameter: .42, segments: 8 }, scene), '#b9a57c');
    sack.scaling.y = .62; sack.position.set(inner.minX + .3, .14, s.westStub.maxZ + .45 + dz);
  }
  b.box('waterside-sluice-spare-paddle', inner.minX + .05, 1.25, s.westStub.maxZ + 1.65, .04, 1.4, .3, '#5d4a35').rotation.x = .08;
  craft.lantern('waterside-sluice-lantern-south', s.southDoor.to + .45, 2.25, s.minZ, 0, -1);
  craft.lantern('waterside-sluice-lantern-north', s.northDoor.from - .45, 2.25, s.maxZ, 0, 1);
  craft.lantern('waterside-sluice-lantern-stub-west', s.westStub.maxX - .5, 2.25, s.westStub.minZ, 0, -1);
  craft.lantern('waterside-sluice-lantern-stub-east', s.eastStub.minX + .5, 2.25, s.eastStub.maxZ, 0, 1);

  // Maintenance alcove: the gate's hand wheel on its spindle, a gear and a tool shelf, lit from above.
  const ax = s.alcove.back, az = (s.alcove.from + s.alcove.to) / 2;
  b.detail(MeshBuilder.CreateCylinder('waterside-sluice-spindle-rod', { height: 2.3, diameter: .07, tessellation: 10 }, scene), IRON)
    .position.set(ax - .22, 1.15, az);
  const wheel = b.detail(MeshBuilder.CreateTorus('waterside-sluice-handwheel-ring', { diameter: .78, thickness: .05, tessellation: 24 }, scene), '#5a5f52');
  wheel.position.set(ax - .32, 1.25, az); wheel.rotation.z = Math.PI / 2;
  for (let i = 0; i < 4; i++) b.box(`waterside-sluice-handwheel-spoke-rod-${i}`, ax - .32, 1.25, az, .03, .76, .03, '#5a5f52').rotation.x = i * Math.PI / 4;
  const gear = b.detail(MeshBuilder.CreateCylinder('waterside-sluice-gear-hub', { height: .08, diameter: .5, tessellation: 18 }, scene), '#6b6a58');
  gear.position.set(ax - .1, 2.1, az); gear.rotation.z = Math.PI / 2;
  b.box('waterside-sluice-alcove-shelf', ax - .14, 1.75, az + .6, .26, .04, .5, '#7a5d41');
  craft.pot('waterside-sluice-alcove-oil-pot', ax - .14, 1.77, az + .6, .1, .2, false);
  craft.lantern('waterside-sluice-alcove-lantern', ax, 2.45, az - .55, -1, 0);

  // The sluice gate in the tower's canal face: oak paddle between iron guides, raised by a screw and wheel.
  const gx = s.tower.maxX + .04, gz = (s.tower.minZ + s.tower.maxZ) / 2;
  for (const dz of [-.95, .95]) b.box(`waterside-sluice-gate-guide-bar-${dz}`, gx + .02, (BED_Y + 1) / 2, gz + dz, .06, 1 - BED_Y, .07, IRON);
  b.box('waterside-sluice-gate-paddle-plate', gx, WATER_Y + .25, gz, .08, 1.1, 1.85, '#5d4a35');
  for (let i = 0; i < 4; i++) b.box(`waterside-sluice-gate-paddle-slat-${i}`, gx + .045, WATER_Y - .15 + i * .26, gz, .02, .05, 1.85, '#463728');
  b.box('waterside-sluice-gate-head-bar', gx + .03, 1.02, gz, .1, .12, 2.1, IRON);
  b.detail(MeshBuilder.CreateCylinder('waterside-sluice-gate-screw-rod', { height: 1.9, diameter: .05, tessellation: 8 }, scene), IRON)
    .position.set(gx + .05, .4, gz);
  const outer = b.detail(MeshBuilder.CreateTorus('waterside-sluice-gate-wheel-ring', { diameter: .6, thickness: .045, tessellation: 22 }, scene), '#5a5f52');
  outer.position.set(gx + .1, 1.42, gz); outer.rotation.z = Math.PI / 2;
  b.box('waterside-sluice-tower-coping-plate', (s.tower.minX + s.tower.maxX) / 2 + .01, s.tower.top + .02, gz,
    s.tower.maxX - s.tower.minX + .03, .04, s.tower.maxZ - s.tower.minZ + .03, DRESSED);
  // Water spilling through the gate's lower edge.
  for (let i = 0; i < 60; i++) craft.leaf(gx + .12 + craftNoise(i) * craftNoise(i + 2) * 1.8, WATER_Y + .015, gz + (craftNoise(i + 9) - .5) * 1.7,
    .1, .04, craftNoise(i + 4) * 6, 0, i % 2 ? '#8fb9ac' : '#b3d1c7');
}

function buildFlowerShop(scene: Scene, b: VillageBuilder, craft: Craft) {
  const s = WATERSIDE_SHOP, walls = { minX: s.minX, maxX: s.maxX, minZ: s.minZ, maxZ: s.maxZ };
  gable(scene, b, craft, 'waterside-shop-roof', { minX: s.minX - s.overhang, maxX: s.maxX + s.overhang,
    minZ: s.minZ - s.overhang, maxZ: s.maxZ + s.overhang }, walls, s.eave, s.ridge, 'x', '#d6b48e');
  const course = dressing(b, 'waterside-shop', walls, s.eave);
  const pw = s.passage.minX - s.wall, pe = s.passage.maxX + s.wall;
  for (const [side, at] of [['south', s.minZ - .02], ['north', s.maxZ + .02]] as const) {
    course(side, 'x', s.minX, s.passage.minX, at);
    course(side, 'x', s.passage.maxX, s.maxX, at);
  }
  course('west', 'z', s.minZ, s.sideDoor.from, s.minX - .02);
  course('west', 'z', s.sideDoor.to, s.maxZ, s.minX - .02);

  // Shopfront: a dressed frame round the shop window, open shutters, a striped awning and buckets of flowers.
  const wx = (s.minX + pw) / 2, fz = s.minZ - .02;
  b.box('waterside-shop-window-frame-head', wx, 2.25, fz, 1.9, .14, .05, DRESSED);
  b.box('waterside-shop-window-frame-sill', wx, .78, fz - .03, 1.95, .08, .12, DRESSED);
  for (const dx of [-.92, .92]) b.box(`waterside-shop-window-frame-jamb-${dx}`, wx + dx, 1.5, fz, .12, 1.45, .05, DRESSED);
  b.box('waterside-shop-window-glass', wx, 1.5, fz - .005, 1.72, 1.36, .02, '#5d7672');
  for (const dx of [-1, 1]) for (let k = 0; k < 6; k++) b.box(`waterside-shop-window-shutter-${dx}-${k}`, wx + dx * (1.22 + .03),
    1.5 - .55 + k * .22, fz - .03, .55, .17, .03, k % 2 ? '#4f7257' : '#5d8366');
  const awning = b.box('waterside-shop-awning', wx, 2.55, fz - .45, 2.3, .04, .95, '#b4584f');
  awning.rotation.x = -.32; awning.metadata = { castShadow: false };
  for (let i = 0; i < 5; i++) {
    const x = wx - 1.1 + i * .55;
    craft.pot(`waterside-shop-bucket-pot-${i}`, x, 0, fz - .45, .19, .36);
  }
  craft.pot('waterside-shop-olive-pot', s.passage.minX - .55, 0, s.minZ - .55, .34, .62, false);
  // Hanging sign by the side door and lanterns in the passage.
  b.box('waterside-shop-sign-bracket', s.minX - .3, 2.62, s.sideDoor.to + .25, .6, .04, .04, IRON);
  b.box('waterside-shop-hanging-sign', s.minX - .48, 2.3, s.sideDoor.to + .25, .05, .48, .62, '#3f5b49');
  for (const dz of [-.04, .04]) b.box(`waterside-shop-hanging-sign-paint-${dz}`, s.minX - .48 + dz * .7, 2.3, s.sideDoor.to + .25,
    .01, .32, .46, '#e0c27a');
  for (const [i, z] of [s.minZ + 1.6, s.maxZ - 1.6].entries()) craft.lantern(`waterside-shop-passage-lantern-${i}`, s.passage.maxX, 2.35, z, -1, 0);
  buildShopGate(scene, b, craft);
  // Canal side: closed shutters over two windows and flower boxes, looking at the water.
  for (const x of [(s.minX + pw) / 2, (pe + s.maxX) / 2]) {
    b.box(`waterside-shop-canal-window-frame-${x.toFixed(1)}`, x, 2, s.maxZ + .02, 1.1, 1.3, .04, DRESSED);
    for (const dx of [-.26, .26]) b.box(`waterside-shop-canal-shutter-${x.toFixed(1)}-${dx}`, x + dx, 2, s.maxZ + .045, .5, 1.18, .03, '#4f7257');
    b.box(`waterside-shop-canal-flowerbox-${x.toFixed(1)}`, x, 1.31, s.maxZ + .12, 1.05, .18, .2, '#8a5a3e');
    craft.planting(`waterside-shop-canal-${x.toFixed(1)}`, x, 1.42, s.maxZ + .12, .95, .16, 14);
  }

  // Shop room: counter top and till, buckets on the flower stand, shelves of pots and dried flowers.
  const c = s.counter;
  b.box('waterside-shop-counter-top-board', (c.minX + c.maxX) / 2, c.height + .02, (c.minZ + c.maxZ) / 2, c.maxX - c.minX + .06, .04, c.maxZ - c.minZ + .04, '#a3825c');
  b.box('waterside-shop-counter-till', c.maxX - .3, c.height + .14, (c.minZ + c.maxZ) / 2, .3, .2, .26, '#6d6a5a');
  craft.pot('waterside-shop-counter-posy-pot', c.minX + .35, c.height + .04, (c.minZ + c.maxZ) / 2, .14, .22);
  const st = s.stand;
  for (let i = 0; i < 4; i++) craft.pot(`waterside-shop-stand-bucket-pot-${i}`, st.minX + .2 + i * .34, st.height, (st.minZ + st.maxZ) / 2, .15, .3);
  for (const [k, y] of [1.2, 1.75].entries()) {
    b.box(`waterside-shop-wall-shelf-${k}`, s.minX + s.wall + .14, y, -6.3, .26, .04, 1.1, '#7a5d41');
    for (let i = 0; i < 3; i++) craft.pot(`waterside-shop-shelf-pot-${k}-${i}`, s.minX + s.wall + .14, y + .02, -6.7 + i * .38, .09, .16, i !== 1);
  }
  for (let i = 0; i < 6; i++) for (let k = 0; k < 7; k++) craft.leaf(-21.9 + i * .3, s.eave - .35 - k * .05, -5.1 + craftNoise(i + k) * .1,
    .12, .05, i + k, -1.2, k % 3 ? '#a58a5d' : '#c47f74');

  // Potting store: stacked pots, soil baskets and seedlings on the bench.
  const p = s.bench;
  for (let i = 0; i < 5; i++) craft.pot(`waterside-shop-store-seedling-pot-${i}`, (p.minX + p.maxX) / 2, p.height, p.minZ + .3 + i * .78, .12, .2, i % 2 === 0);
  b.detail(MeshBuilder.CreateCylinder('waterside-shop-store-soil-basket', { height: .4, diameterTop: .5, diameterBottom: .4, tessellation: 12 }, scene), '#8f7448')
    .position.set(-16.2, .2, -7.2);
  for (let i = 0; i < 4; i++) {
    const stack = b.detail(MeshBuilder.CreateCylinder(`waterside-shop-store-stack-pot-${i}`, { height: .14, diameterTop: .34, diameterBottom: .26, tessellation: 12 }, scene), '#a96c4c');
    stack.position.set(-16.3, .07 + i * .1, -3.5);
  }
  // Roses climb the passage arch on both sides.
  for (const [k, z] of [s.minZ - .03, s.maxZ + .03].entries()) climbingRose(craft, `waterside-shop-rose-${k}`, s.passage.minX - .25, z, 2.9, k);
}

/** Leaves and roses climbing a post or a wall up to `top`. */
function climbingRose(craft: Craft, _name: string, x: number, z: number, top: number, seed: number) {
  for (let i = 0; i < 60; i++) {
    const y = .3 + (i / 60) * (top - .3), a = i * 2.4 + seed;
    craft.leaf(x + Math.cos(a) * .14, y, z + Math.sin(a) * .14, .16, .08, a, .4, ['#4d6a43', '#5f7d4c', '#76905a'][i % 3]);
    if (i % 5 === 2) craft.flower(x + Math.cos(a) * .17, y, z + Math.sin(a) * .17, .06, ROSES[(i + seed) % ROSES.length], a);
  }
}

function buildPergolaRoses(_scene: Scene, b: VillageBuilder, craft: Craft) {
  const p = WATERSIDE_PERGOLA_BRIDGE;
  for (const [side, x] of p.postX.entries()) for (const [i, z] of p.postZ.entries()) {
    climbingRose(craft, `waterside-pergola-rose-${side}-${i}`, x, z, p.beamBottom, side * 7 + i);
    b.box(`waterside-pergola-post-shoe-plate-${side}-${i}`, x, p.postBase + .03, z, p.post + .06, .06, p.post + .06, IRON);
  }
  // Roses spread over the rafters and hang a little between them.
  const width = p.rafterTo - p.rafterFrom, first = WATERSIDE_PERGOLA_RAFTERS[0], last = WATERSIDE_PERGOLA_RAFTERS[WATERSIDE_PERGOLA_RAFTERS.length - 1];
  for (let i = 0; i < 900; i++) {
    const edge = i % 3 === 0, x = edge ? p.postX[i % 2] + (craftNoise(i) - .5) * .8 : p.rafterFrom + craftNoise(i) * width;
    const z = first - .3 + craftNoise(i + 400) * (last - first + .6);
    craft.leaf(x, p.rafterTop + craftNoise(i + 900) * .14, z, .2, .1, i * 2.4, .3, ['#4d6a43', '#5f7d4c', '#76905a'][i % 3]);
    if (i % 6 === 0) craft.flower(x, p.rafterTop + .1 + craftNoise(i + 3) * .08, z, .07, ROSES[i % ROSES.length], i);
  }
  for (let i = 0; i < 26; i++) {
    const x = p.rafterFrom + .4 + craftNoise(i + 70) * (width - .8), z = first + craftNoise(i + 71) * (last - first);
    for (let k = 0; k < 4; k++) craft.flower(x, p.beamTop - .06 - k * .09, z + k * .02, .055, ROSES[(i + k) % ROSES.length], i + k);
  }
  for (const [i, z] of [p.postZ[1], p.postZ[2]].entries()) {
    b.box(`waterside-pergola-lantern-hanger-${i}`, (p.postX[0] + p.postX[1]) / 2, p.beamTop - .2, z + .4, .02, .4, .02, IRON);
    b.box(`waterside-pergola-lantern-${i}`, (p.postX[0] + p.postX[1]) / 2, p.beamTop - .5, z + .4, .16, .22, .16, '#d2aa68');
  }
}

function buildCountryCanal(scene: Scene, b: VillageBuilder, craft: Craft) {
  const c = WATERSIDE_COUNTRY_CANAL, start = WATERSIDE_CULVERT.minX;
  // Stone quay walls and copings continue the canal past the village edge to an end basin.
  for (const [side, [z0, z1]] of [[-2.63, -2.2], [2.8, 3.2]].entries()) {
    b.box(`waterside-country-quay-wall-${side}`, (c.minX + start) / 2, (BED_Y + .02) / 2, (z0 + z1) / 2, start - c.minX, .02 - BED_Y, z1 - z0, '#b3a284');
    b.box(`waterside-country-quay-coping-${side}`, (c.minX + start) / 2, .06, (z0 + z1) / 2, start - c.minX, .1, z1 - z0 + .1, DRESSED);
  }
  b.box('waterside-country-basin-end', c.minX - .2, (BED_Y + .08) / 2, .3, .4, .08 - BED_Y, 5.9, '#b3a284');
  // A humped country bridge carries a farm track over the canal.
  const bridge = { x0: c.bridgeMinX, x1: c.bridgeMaxX, deck: .7 };
  craft.arch('waterside-country-bridge-arch', 'z', -2.2, 2.8, bridge.x0, bridge.x1 - bridge.x0, -1.62, 1.55, bridge.deck, '#c2ae8c', true, 'stone');
  b.box('waterside-country-bridge-deck', (bridge.x0 + bridge.x1) / 2, bridge.deck + .05, .3, bridge.x1 - bridge.x0, .1, 6.4, '#b9ab8e');
  for (const x of [bridge.x0 + .15, bridge.x1 - .15]) {
    b.box(`waterside-country-bridge-parapet-${x}`, x, bridge.deck + .45, .3, .3, .8, 6.4, '#c8b593');
    b.box(`waterside-country-bridge-parapet-coping-${x}`, x, bridge.deck + .88, .3, .38, .08, 6.5, DRESSED);
  }
  for (const [i, dir] of [-1, 1].entries()) {
    const ramp = b.box(`waterside-country-bridge-ramp-${i}`, (bridge.x0 + bridge.x1) / 2, bridge.deck / 2 - .1, .3 + dir * (3.2 + 1.6),
      bridge.x1 - bridge.x0, .22, 3.3, '#b9ab8e');
    ramp.rotation.x = dir * Math.atan2(bridge.deck + .1, 3.2);
  }
  // Cypresses and a moored skiff along the banks.
  for (const [x, z] of [[-46.5, -5.2], [-50.5, 6.2], [-55, -5.6], [-59.5, 6.4], [-68.5, -5.4], [-70.2, 6]]) craft.cypress(`waterside-country-cypress-${x}`, x, z, -.12);
  const hull = b.detail(MeshBuilder.CreateCylinder('waterside-country-skiff-hull', { height: .4, diameterTop: 1, diameterBottom: .68, tessellation: 8 }, scene), '#2f4542');
  hull.scaling.set(3.6, 1, 1.05); hull.position.set(-53, WATER_Y + .16, 1.7);
  for (const side of [-1, 1]) b.box(`waterside-country-skiff-gunwale-${side}`, -53, WATER_Y + .38, 1.7 + side * .46, 2.9, .07, .08, '#a68c5d');
  b.box('waterside-country-skiff-seat', -53, WATER_Y + .3, 1.7, .22, .06, .88, '#a78d60');
  // Mooring rings set into the culvert face.
  for (const z of [-1.95, 2.55]) b.detail(MeshBuilder.CreateTorus(`waterside-culvert-mooring-ring-${z}`, { diameter: .18, thickness: .025, tessellation: 12 }, scene), IRON)
    .position.set(WATERSIDE_CULVERT.parapet.maxX + .03, -.5, z);
}

function buildPottingShed(scene: Scene, b: VillageBuilder, craft: Craft) {
  const s = WATERSIDE_SHED, walls = { minX: s.minX, maxX: s.maxX, minZ: s.minZ, maxZ: s.maxZ };
  gable(scene, b, craft, 'waterside-shed-roof', { minX: s.minX - s.overhang, maxX: s.maxX + s.overhang,
    minZ: s.minZ - s.overhang, maxZ: s.maxZ + s.overhang }, walls, s.eave, s.ridge, 'x', '#cdb894');
  // A boarded green door facing the lane, with strap hinges, and a small shuttered window on the north wall.
  const dz = (s.door.from + s.door.to) / 2, dx = s.maxX + .02;
  b.box('waterside-shed-door-frame', dx, 1, dz, .05, 2, s.door.to - s.door.from + .16, DRESSED);
  for (let i = 0; i < 5; i++) b.box(`waterside-shed-door-board-${i}`, dx + .02, .96, s.door.from + .1 + i * .2, .03, 1.9, .19, i % 2 ? '#4f6a4f' : '#5b7a5b');
  for (const y of [.45, 1.5]) b.box(`waterside-shed-door-hinge-${y}`, dx + .045, y, dz, .02, .06, .8, IRON);
  const wz = s.maxZ + .02, wx = (s.window.from + s.window.to) / 2;
  b.box('waterside-shed-window-frame', wx, 1.55, wz, s.window.to - s.window.from + .12, .9, .04, DRESSED);
  b.box('waterside-shed-window-glass', wx, 1.55, wz + .005, s.window.to - s.window.from - .08, .72, .02, '#5d7672');
  for (const side of [-1, 1]) b.box(`waterside-shed-window-shutter-${side}`, wx + side * ((s.window.to - s.window.from) / 2 + .27), 1.55, wz + .02, .46, .8, .03, '#4f7257');
  b.box('waterside-shed-window-flowerbox', wx, 1.06, wz + .1, s.window.to - s.window.from + .1, .14, .18, '#8a5a3e');
  craft.planting('waterside-shed-window', wx, 1.14, wz + .1, .9, .14, 10);
  climbingRose(craft, 'waterside-shed-rose', s.minX - .03, s.maxZ - .4, 2.3, 3);
  // The open pot rack: two shelves of pots above the bench, stacked pots and a basket of bulbs on it.
  const r = s.rack, rz = (r.minZ + r.maxZ) / 2;
  for (const [k, y] of [1.25, 1.7].entries()) {
    b.box(`waterside-shed-rack-shelf-${k}`, (r.minX + r.maxX) / 2, y, rz + .15, r.maxX - r.minX - .2, .035, .4, '#7f6246');
    for (let i = 0; i < 5; i++) craft.pot(`waterside-shed-rack-pot-${k}-${i}`, r.minX + .35 + i * .45, y + .02, rz + .15, .1, .17, (i + k) % 2 === 0);
  }
  for (let i = 0; i < 3; i++) craft.pot(`waterside-shed-bench-pot-${i}`, r.minX + .5 + i * .7, r.bench, rz, .16, .26, i !== 1);
  b.detail(MeshBuilder.CreateCylinder('waterside-shed-bulb-basket', { height: .22, diameterTop: .4, diameterBottom: .32, tessellation: 12 }, scene), '#9a7e4f')
    .position.set(r.maxX - .3, r.bench + .11, rz);
  for (let i = 0; i < 3; i++) {
    const stack = b.detail(MeshBuilder.CreateCylinder(`waterside-shed-stack-pot-${i}`, { height: .16, diameterTop: .36, diameterBottom: .27, tessellation: 12 }, scene), '#a96c4c');
    stack.position.set(r.minX - .3, .08 + i * .11, r.minZ + .3);
  }
  const roof = b.box('waterside-shed-rack-roof-tiles', (r.minX + r.maxX) / 2, (r.roofLow + r.roofHigh) / 2 + .02, (r.minZ + r.maxZ) / 2 - .07,
    r.maxX - r.minX + .2, .05, r.maxZ - r.minZ + .15, TILE);
  roof.rotation.x = Math.atan2(r.roofHigh - r.roofLow, r.maxZ - r.minZ + .15);
  roof.metadata = { cutawayRoof: true };
}
