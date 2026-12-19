import type { LiveSolid } from './fpsLiveMapTypes.ts';
import type { GroundPatch, LiveGroundRect } from './fpsLiveTerrain.ts';

/**
 * The garden waterside (owner sketches, 2026-12-18): a covered Sluice House crossing west of the garden bridge,
 * a walk-through Flower Shop on the bridge's garden landing with a pergola over the bridge, a culvert that carries
 * the canal under the west lane into the countryside, and a potting shed in place of the gate conservatory.
 * Collision, floors and navigation read these numbers; `fpsFontessaWatersideScenery.ts` draws the same shapes.
 */
const solid = (id: string, minX: number, maxX: number, minZ: number, maxZ: number, height: number,
  color = '#d3bf9f', baseY = 0, surface: LiveSolid['surface'] = 'stone'): LiveSolid =>
  ({ id, minX, maxX, minZ, maxZ, height, baseY, color, surface });

export interface WatersideArch {
  id: string; along: 'x' | 'z'; from: number; to: number; face: number; depth: number; spring: number; rise: number; top: number;
}
/** Canal edges and levels, as `LIVE_CANAL` has them. */
const CANAL = { minZ: -2.2, maxZ: 2.8, bed: -2.5 };

// ── Sluice House: a covered crossing. Solid walls face the garden; the arcade looks out west over the water. ──────
export const WATERSIDE_SLUICE = {
  minX: -30, maxX: -25.4, minZ: -3, maxZ: 4.4, wall: .4, eave: 3, ridge: 4.35, overhang: .3,
  southDoor: { from: -29.6, to: -28 }, northDoor: { from: -27.4, to: -25.8 },
  arcade: [[-1.85, -.55], [-.2, 1.1], [1.45, 2.75]] as const, arcadeSill: 1, arcadeSpring: 2.05, arcadeRise: .5,
  waterArch: { from: -1.5, to: 2.1, spring: -1.55, rise: .85 },
  alcove: { from: -.6, to: 1.2, back: -25.2, spring: 1.9, rise: .45 },
  /** The sluice tower stands in the water east of the alcove and holds the gate. */
  tower: { minX: -25.4, maxX: -24.85, minZ: -.9, maxZ: 1.5, top: 3 },
  westStub: { minX: -29.6, maxX: -27, minZ: 1.1, maxZ: 1.45 },
  eastStub: { minX: -28.4, maxX: -25.8, minZ: -1.2, maxZ: -.9 },
  /** Keeper's fittings in the two dead-end corners, clear of the dog-leg walk. */
  workbench: { minX: -27.3, maxX: -25.8, minZ: -2.6, maxZ: -2.12, height: .9 },
  crates: { minX: -29.6, maxX: -28.92, minZ: 3.28, maxZ: 4, height: .74 },
  barrel: { minX: -28.86, maxX: -28.3, minZ: 3.44, maxZ: 4, height: .82 },
} as const;
const sl = WATERSIDE_SLUICE;
export const WATERSIDE_SLUICE_CHIMNEY = { x: -26.6, z: 3.3, top: 5.05 } as const;
const slInner = { minX: sl.minX + sl.wall, maxX: sl.maxX - sl.wall, minZ: sl.minZ + sl.wall, maxZ: sl.maxZ - sl.wall };

// ── Flower Shop: a shop room, a covered passage to the bridge and a potting store. ─────────────────────────────────
export const WATERSIDE_SHOP = {
  minX: -22.6, maxX: -15.08, minZ: -8, maxZ: -2.63, wall: .35, eave: 3.4, ridge: 4.7, overhang: .35,
  passage: { minX: -19.7, maxX: -17.3, spring: 2.5, rise: .45 },
  sideDoor: { from: -5.2, to: -4 }, roomDoor: { from: -6.3, to: -5.1 }, storeOpening: { from: -6.3, to: -4 },
  counter: { minX: -21.85, maxX: -20.45, minZ: -3.53, maxZ: -2.98, height: .92 },
  stand: { minX: -21.85, maxX: -20.45, minZ: -7.65, maxZ: -7.17, height: .78 },
  bench: { minX: -15.83, maxX: -15.43, minZ: -7.3, maxZ: -3.4, height: .88 },
} as const;
const sh = WATERSIDE_SHOP;
const shIn = { minX: sh.minX + sh.wall, maxX: sh.maxX - sh.wall, minZ: sh.minZ + sh.wall, maxZ: sh.maxZ - sh.wall };
const passageWest = { minX: sh.passage.minX - sh.wall, maxX: sh.passage.minX };
const passageEast = { minX: sh.passage.maxX, maxX: sh.passage.maxX + sh.wall };

/** Where the bridge pergola's rafters rest on its beams. */
const PERGOLA_RAFTER_BOTTOM = 2.78;
/** Double gates of studded planks in both passage arches, left mostly closed. Seen from outside, the left leaf swings
 * out (to the garden, or to the bridge) and the right leaf swings into the passage. A leaf that swings out hangs on the
 * arch's outer face, one that swings in on the inner face; `inward` points into the passage. Each leaf is `overlap`
 * wider than half the arch, so the two overlap in front of each other: no line runs straight down the passage, and
 * the gap between them is a staggered slot one player walks through. */
export const WATERSIDE_SHOP_GATE = { inset: .045, thickness: .1, bottom: .026, clearance: .03, hingeGap: .06, overlap: .165, gates: [
  { id: 'south', outerZ: sh.minZ, innerZ: sh.minZ + sh.wall, inward: 1, out: 'west', angles: { west: 25, east: 25 }, outTop: 3 },
  // The bridge pergola's rafters start just beyond the arch: the outward leaf's head stops under them.
  { id: 'north', outerZ: sh.maxZ, innerZ: sh.maxZ - sh.wall, inward: -1, out: 'east', angles: { west: 25, east: 25 }, outTop: PERGOLA_RAFTER_BOTTOM - .05 },
] } as const;
const gt = WATERSIDE_SHOP_GATE;
const gateHalf = (sh.passage.maxX - sh.passage.minX) / 2;
const gateRadius = (gateHalf * gateHalf + sh.passage.rise * sh.passage.rise) / (2 * sh.passage.rise);
/** Top of a gate leaf `u` metres from its hinge: each leaf is cut to the segmental arch it closes, under `maxTop`. */
export function watersideGateTop(u: number, maxTop = Infinity): number {
  const fromCentre = Math.max(0, gateHalf - gt.inset - u);
  return Math.min(maxTop,
    sh.passage.spring + Math.sqrt(gateRadius * gateRadius - fromCentre * fromCentre) - (gateRadius - sh.passage.rise) - gt.clearance);
}
export const WATERSIDE_SHOP_GATE_LEAVES = gt.gates.flatMap(gate => (['west', 'east'] as const).map(side => {
  const angle = gate.angles[side] * Math.PI / 180, along = side === 'west' ? 1 : -1, out = gate.out === side;
  const swing = out ? -gate.inward : gate.inward;
  return { id: `waterside-shop-gate-leaf-${gate.id}-${side}`, x: side === 'west' ? sh.passage.minX + gt.inset : sh.passage.maxX - gt.inset,
    z: (out ? gate.outerZ : gate.innerZ) + swing * gt.hingeGap, dx: Math.cos(angle) * along, dz: Math.sin(angle) * swing,
    length: gateHalf - gt.inset + gt.overlap, thickness: gt.thickness, bottom: gt.bottom, maxTop: out ? gate.outTop : Infinity };
}));

// ── Pergola over the garden bridge, standing on its parapets. ───────────────────────────────────────────────────
export const WATERSIDE_PERGOLA_BRIDGE = {
  postX: [-21.12, -15.88] as const, postZ: [-1.95, -.35, 1.25, 2.6] as const, post: .16,
  postBase: .85, beamBottom: 2.6, beamTop: PERGOLA_RAFTER_BOTTOM, rafterTop: 2.9, rafterFrom: -21.5, rafterTo: -15.5,
} as const;
const pb = WATERSIDE_PERGOLA_BRIDGE;
export const WATERSIDE_PERGOLA_RAFTERS = Array.from({ length: 10 }, (_, i) => -2.15 + i * (4.95 / 9));

// ── Culvert: the canal runs on under the west lane and out of the village. ─────────────────────────────────────
export const WATERSIDE_CULVERT = { minX: -42.5, maxX: -36.3, parapet: { minX: -36.65, maxX: -36.3, top: 1.05 },
  arch: { from: -1.75, to: 2.35, spring: -1.5, rise: .9 }, faceDepth: .35 } as const;
/** Water continues this far west, out of bounds, to an end basin behind a country bridge. */
export const WATERSIDE_COUNTRY_CANAL = { minX: -72, bridgeMinX: -65.5, bridgeMaxX: -62 } as const;

// ── Potting shed and its open pot rack, where the gate conservatory stood. ─────────────────────────────────────
export const WATERSIDE_SHED = {
  minX: -21.6, maxX: -19.1, minZ: -34.3, maxZ: -31.7, eave: 2.4, ridge: 3.25, overhang: .25,
  door: { from: -33.55, to: -32.55 }, window: { from: -21.1, to: -20.2 },
  rack: { minX: -21.6, maxX: -19.1, minZ: -35.15, maxZ: -34.3, bench: .85, roofLow: 2.05, roofHigh: 2.3 },
} as const;
const sd = WATERSIDE_SHED;

/** Every arched opening: collision fills the masonry above each curve, and the scenery draws the same curve. */
export const WATERSIDE_ARCHES: readonly WatersideArch[] = [
  ...sl.arcade.map(([from, to], i) => ({ id: `sluice-arcade-${i}`, along: 'z' as const, from, to, face: sl.minX, depth: sl.wall,
    spring: sl.arcadeSpring, rise: sl.arcadeRise, top: sl.eave })),
  { id: 'sluice-water', along: 'z', from: sl.waterArch.from, to: sl.waterArch.to, face: sl.minX, depth: sl.wall,
    spring: sl.waterArch.spring, rise: sl.waterArch.rise, top: 0 },
  { id: 'sluice-alcove', along: 'z', from: sl.alcove.from, to: sl.alcove.to, face: sl.maxX - sl.wall, depth: sl.wall,
    spring: sl.alcove.spring, rise: sl.alcove.rise, top: sl.eave },
  { id: 'sluice-south-door', along: 'x', from: sl.southDoor.from, to: sl.southDoor.to, face: sl.minZ, depth: sl.wall,
    spring: 2, rise: .35, top: sl.eave },
  { id: 'sluice-north-door', along: 'x', from: sl.northDoor.from, to: sl.northDoor.to, face: sl.maxZ - sl.wall, depth: sl.wall,
    spring: 2, rise: .35, top: sl.eave },
  ...[sh.minZ, sh.maxZ - sh.wall].map((face, i) => ({ id: `shop-passage-${i ? 'north' : 'south'}`, along: 'x' as const,
    from: sh.passage.minX, to: sh.passage.maxX, face, depth: sh.wall, spring: sh.passage.spring, rise: sh.passage.rise, top: sh.eave })),
  ...[WATERSIDE_CULVERT.parapet.minX, WATERSIDE_CULVERT.minX].map((face, i) => ({ id: `culvert-${i ? 'west' : 'east'}`,
    along: 'z' as const, from: WATERSIDE_CULVERT.arch.from, to: WATERSIDE_CULVERT.arch.to, face, depth: WATERSIDE_CULVERT.faceDepth,
    spring: WATERSIDE_CULVERT.arch.spring, rise: WATERSIDE_CULVERT.arch.rise, top: 0 })),
];
/** Rectangular door and window heads: a flat lintel over a straight opening. */
const lintel = (id: string, along: 'x' | 'z', from: number, to: number, face: number, depth: number, bottom: number, top: number) =>
  along === 'x' ? solid(id, from, to, face, face + depth, top, '#d3bf9f', bottom) : solid(id, face, face + depth, from, to, top, '#d3bf9f', bottom);

/** A gable as stacked slabs that enclose the drawn slope, so no tile can be shot through. */
function gableBands(id: string, minX: number, maxX: number, minZ: number, maxZ: number, eave: number, ridge: number,
  ridgeAlong: 'x' | 'z', bands = 5): LiveSolid[] {
  return Array.from({ length: bands }, (_, i) => {
    const t = i / bands, bottom = eave + (ridge - eave) * t, top = eave + (ridge - eave) * (i + 1) / bands;
    if (ridgeAlong === 'z') {
      const half = Math.min((maxX - minX) / 2, (maxX - minX) / 2 * (1 - t) + .08), mid = (minX + maxX) / 2;
      return { ...solid(`${id}-${i}`, mid - half, mid + half, minZ, maxZ, top, '#a96b4c', bottom, 'stone'), cutawayGroup: 'roof' as const };
    }
    const half = Math.min((maxZ - minZ) / 2, (maxZ - minZ) / 2 * (1 - t) + .08), mid = (minZ + maxZ) / 2;
    return { ...solid(`${id}-${i}`, minX, maxX, mid - half, mid + half, top, '#a96b4c', bottom, 'stone'), cutawayGroup: 'roof' as const };
  });
}

const sluiceSolids: LiveSolid[] = [
  // West arcade: piers between the openings, sills under them and the arch masonry above (in WATERSIDE_ARCHES).
  ...[[sl.minZ, sl.arcade[0][0]], [sl.arcade[0][1], sl.arcade[1][0]], [sl.arcade[1][1], sl.arcade[2][0]], [sl.arcade[2][1], sl.maxZ]]
    .map(([a, b], i) => solid(`waterside-sluice-west-pier-${i}`, sl.minX, sl.minX + sl.wall, a, b, sl.eave)),
  ...sl.arcade.map(([a, b], i) => solid(`waterside-sluice-west-parapet-${i}`, sl.minX, sl.minX + sl.wall, a, b, sl.arcadeSill)),
  // Below the floor the west wall stands in the canal on two piers either side of the water arch.
  solid('waterside-sluice-west-footing-south', sl.minX, sl.minX + sl.wall, CANAL.minZ, sl.waterArch.from, 0, '#b4a283', CANAL.bed),
  solid('waterside-sluice-west-footing-north', sl.minX, sl.minX + sl.wall, sl.waterArch.to, CANAL.maxZ, 0, '#b4a283', CANAL.bed),
  // East wall with the maintenance alcove; the sluice tower closes the alcove and stands down into the water.
  solid('waterside-sluice-east-wall-south', sl.maxX - sl.wall, sl.maxX, sl.minZ, sl.alcove.from, sl.eave),
  solid('waterside-sluice-east-wall-north', sl.maxX - sl.wall, sl.maxX, sl.alcove.to, sl.maxZ, sl.eave),
  solid('waterside-sluice-tower-back', sl.alcove.back, sl.tower.maxX, sl.tower.minZ, sl.tower.maxZ, sl.tower.top, '#c7b494', CANAL.bed),
  solid('waterside-sluice-tower-cheek-south', sl.tower.minX, sl.alcove.back, sl.tower.minZ, sl.alcove.from, sl.tower.top, '#c7b494', CANAL.bed),
  solid('waterside-sluice-tower-cheek-north', sl.tower.minX, sl.alcove.back, sl.alcove.to, sl.tower.maxZ, sl.tower.top, '#c7b494', CANAL.bed),
  // Offset doors: the garden door at the west end of the south wall, the quay door at the east end of the north wall.
  solid('waterside-sluice-south-wall', sl.southDoor.to, sl.maxX - sl.wall, sl.minZ, sl.minZ + sl.wall, sl.eave),
  solid('waterside-sluice-north-wall', sl.minX + sl.wall, sl.northDoor.from, sl.maxZ - sl.wall, sl.maxZ, sl.eave),
  // Two short cross walls make the walk through the house a dog-leg, so neither door sees the other.
  solid('waterside-sluice-stub-west', sl.westStub.minX, sl.westStub.maxX, sl.westStub.minZ, sl.westStub.maxZ, sl.eave),
  solid('waterside-sluice-stub-east', sl.eastStub.minX, sl.eastStub.maxX, sl.eastStub.minZ, sl.eastStub.maxZ, sl.eave),
  { ...solid('waterside-sluice-workbench', sl.workbench.minX, sl.workbench.maxX, sl.workbench.minZ, sl.workbench.maxZ,
    sl.workbench.height, '#7c5d41', 0, 'wood'), bulletPenetration: .36 },
  { ...solid('waterside-sluice-crates', sl.crates.minX, sl.crates.maxX, sl.crates.minZ, sl.crates.maxZ,
    sl.crates.height, '#9a7852', 0, 'wood'), bulletPenetration: .36 },
  { ...solid('waterside-sluice-barrel', sl.barrel.minX, sl.barrel.maxX, sl.barrel.minZ, sl.barrel.maxZ,
    sl.barrel.height, '#6f5236', 0, 'wood'), bulletPenetration: .36 },
  { ...solid('waterside-sluice-ceiling', slInner.minX, slInner.maxX, slInner.minZ, slInner.maxZ, sl.eave, '#9d7a58', sl.eave - .12, 'wood'),
    cutawayGroup: 'ceiling' as const },
  solid('waterside-sluice-chimney', WATERSIDE_SLUICE_CHIMNEY.x - .25, WATERSIDE_SLUICE_CHIMNEY.x + .25,
    WATERSIDE_SLUICE_CHIMNEY.z - .25, WATERSIDE_SLUICE_CHIMNEY.z + .25, WATERSIDE_SLUICE_CHIMNEY.top, '#c7b494', sl.eave),
  ...gableBands('waterside-sluice-roof', sl.minX - sl.overhang, sl.maxX + sl.overhang, sl.minZ - sl.overhang, sl.maxZ + sl.overhang,
    sl.eave, sl.ridge, 'z'),
];

const shopSolids: LiveSolid[] = [
  // Outer walls. The passage arches open in the south and north walls; the shop room has a side door to the garden.
  solid('waterside-shop-south-wall-west', sh.minX, passageWest.maxX, sh.minZ, sh.minZ + sh.wall, sh.eave),
  solid('waterside-shop-south-wall-east', passageEast.minX, sh.maxX, sh.minZ, sh.minZ + sh.wall, sh.eave),
  solid('waterside-shop-north-wall-west', sh.minX, passageWest.maxX, sh.maxZ - sh.wall, sh.maxZ, sh.eave),
  solid('waterside-shop-north-wall-east', passageEast.minX, sh.maxX, sh.maxZ - sh.wall, sh.maxZ, sh.eave),
  solid('waterside-shop-west-wall-south', sh.minX, sh.minX + sh.wall, shIn.minZ, sh.sideDoor.from, sh.eave),
  solid('waterside-shop-west-wall-north', sh.minX, sh.minX + sh.wall, sh.sideDoor.to, shIn.maxZ, sh.eave),
  lintel('waterside-shop-side-door-head', 'z', sh.sideDoor.from, sh.sideDoor.to, sh.minX, sh.wall, 2.15, sh.eave),
  solid('waterside-shop-east-wall', sh.maxX - sh.wall, sh.maxX, shIn.minZ, shIn.maxZ, sh.eave),
  // Passage walls: a door into the shop room, a wide opening into the potting store.
  solid('waterside-shop-passage-west-south', passageWest.minX, passageWest.maxX, shIn.minZ, sh.roomDoor.from, sh.eave),
  solid('waterside-shop-passage-west-north', passageWest.minX, passageWest.maxX, sh.roomDoor.to, shIn.maxZ, sh.eave),
  lintel('waterside-shop-room-door-head', 'z', sh.roomDoor.from, sh.roomDoor.to, passageWest.minX, sh.wall, 2.15, sh.eave),
  solid('waterside-shop-passage-east-south', passageEast.minX, passageEast.maxX, shIn.minZ, sh.storeOpening.from, sh.eave),
  solid('waterside-shop-passage-east-north', passageEast.minX, passageEast.maxX, sh.storeOpening.to, shIn.maxZ, sh.eave),
  lintel('waterside-shop-store-opening-head', 'z', sh.storeOpening.from, sh.storeOpening.to, passageEast.minX, sh.wall, 2.3, sh.eave),
  // The gate leaves, in slices that follow each leaf's angle and arched top. Planks stop rifle fire only partly.
  ...WATERSIDE_SHOP_GATE_LEAVES.flatMap(leaf => {
    const slices = Math.ceil(leaf.length / .08);
    const sideX = Math.abs(leaf.dz) * leaf.thickness / 2, sideZ = Math.abs(leaf.dx) * leaf.thickness / 2;
    return Array.from({ length: slices }, (_, i) => {
      const a = leaf.length * i / slices, b = leaf.length * (i + 1) / slices;
      const x0 = leaf.x + leaf.dx * a, z0 = leaf.z + leaf.dz * a, x1 = leaf.x + leaf.dx * b, z1 = leaf.z + leaf.dz * b;
      return { ...solid(`${leaf.id}-slice-${i}`, Math.min(x0, x1) - sideX, Math.max(x0, x1) + sideX,
        Math.min(z0, z1) - sideZ, Math.max(z0, z1) + sideZ, watersideGateTop(b, leaf.maxTop), '#6f4f37', leaf.bottom, 'wood'), bulletPenetration: .32 };
    });
  }),
  // Furniture: the sales counter, the flower stand and the potting bench.
  { ...solid('waterside-shop-counter', sh.counter.minX, sh.counter.maxX, sh.counter.minZ, sh.counter.maxZ, sh.counter.height, '#8a6a49', 0, 'wood') },
  { ...solid('waterside-shop-flower-stand', sh.stand.minX, sh.stand.maxX, sh.stand.minZ, sh.stand.maxZ, sh.stand.height, '#7d6044', 0, 'wood') },
  { ...solid('waterside-shop-potting-bench', sh.bench.minX, sh.bench.maxX, sh.bench.minZ, sh.bench.maxZ, sh.bench.height, '#86684a', 0, 'wood') },
  { ...solid('waterside-shop-ceiling', sh.minX + sh.wall, sh.maxX - sh.wall, shIn.minZ, shIn.maxZ, sh.eave, '#9d7a58', sh.eave - .12, 'wood'),
    cutawayGroup: 'ceiling' as const },
  ...gableBands('waterside-shop-roof', sh.minX - sh.overhang, sh.maxX + sh.overhang, sh.minZ - sh.overhang, sh.maxZ + sh.overhang,
    sh.eave, sh.ridge, 'x'),
];

const pergolaSolids: LiveSolid[] = [
  ...pb.postX.flatMap((x, side) => pb.postZ.map((z, i) => solid(`waterside-pergola-post-${side}-${i}`,
    x - pb.post / 2, x + pb.post / 2, z - pb.post / 2, z + pb.post / 2, pb.beamBottom, '#7b5a3e', pb.postBase, 'wood'))),
  ...pb.postX.map((x, side) => solid(`waterside-pergola-beam-${side}`, x - .11, x + .11, pb.postZ[0] - .3, pb.postZ[3] + .3,
    pb.beamTop, '#7b5a3e', pb.beamBottom, 'wood')),
  ...WATERSIDE_PERGOLA_RAFTERS.map((z, i) => solid(`waterside-pergola-rafter-${i}`, pb.rafterFrom, pb.rafterTo, z - .05, z + .05,
    pb.rafterTop, '#7b5a3e', pb.beamTop, 'wood')),
];

const cu = WATERSIDE_CULVERT;
const culvertSolids: LiveSolid[] = [
  // The basin end becomes the culvert's parapet: street level and up. The canal runs on beneath it.
  solid('waterside-culvert-parapet', cu.parapet.minX, cu.parapet.maxX, -2.65, 3.18, cu.parapet.top, '#ae9a7d'),
  ...[[cu.parapet.minX, cu.parapet.maxX], [cu.minX, cu.minX + cu.faceDepth]].flatMap(([a, b], i) => [
    solid(`waterside-culvert-${i ? 'west' : 'east'}-footing-south`, a, b, CANAL.minZ, cu.arch.from, 0, '#a99a7d', CANAL.bed),
    solid(`waterside-culvert-${i ? 'west' : 'east'}-footing-north`, a, b, cu.arch.to, CANAL.maxZ, 0, '#a99a7d', CANAL.bed),
  ]),
];

const shedSolids: LiveSolid[] = [
  // A closed store: its door stays shut, so the body is one block to walk round and shoot at.
  solid('waterside-shed', sd.minX, sd.maxX, sd.minZ, sd.maxZ, sd.eave, '#cdb894'),
  ...gableBands('waterside-shed-roof', sd.minX - sd.overhang, sd.maxX + sd.overhang, sd.minZ - sd.overhang, sd.maxZ + sd.overhang,
    sd.eave, sd.ridge, 'x', 4),
  { ...solid('waterside-shed-rack-bench', sd.rack.minX + .1, sd.rack.maxX - .1, sd.rack.minZ + .08, sd.rack.maxZ, sd.rack.bench, '#7f6246', 0, 'wood') },
  ...[sd.rack.minX + .06, sd.rack.maxX - .06].map((x, i) => solid(`waterside-shed-rack-post-${i}`, x - .05, x + .05,
    sd.rack.minZ - .02, sd.rack.minZ + .08, sd.rack.roofLow, '#7f6246', 0, 'wood')),
  { ...solid('waterside-shed-rack-roof', sd.rack.minX - .1, sd.rack.maxX + .1, sd.rack.minZ - .15, sd.rack.maxZ, sd.rack.roofHigh, '#a96b4c', sd.rack.roofLow), cutawayGroup: 'roof' as const },
];

export const FONTESSA_WATERSIDE_SOLIDS: LiveSolid[] = [...sluiceSolids, ...shopSolids, ...pergolaSolids, ...culvertSolids, ...shedSolids];

/** Decks over the canal: the Sluice House floor and the west-lane culvert. */
export const FONTESSA_WATERSIDE_PATCHES: GroundPatch[] = [
  { id: 'waterside-sluice-deck', minX: sl.minX, maxX: sl.maxX, minZ: CANAL.minZ, maxZ: CANAL.maxZ, height: 0, suspended: true, surface: 'wood', solidColor: '#8c6f4f' },
  { id: 'waterside-culvert-deck', minX: cu.minX, maxX: cu.parapet.minX, minZ: CANAL.minZ, maxZ: CANAL.maxZ, height: 0, suspended: true, surface: 'stone', solidColor: '#b5a589' },
];
/** Where the canal is crossed: walking there is the deck's business, not the water's. */
export const FONTESSA_WATERSIDE_CROSSINGS = [
  { minX: sl.minX, maxX: sl.maxX },
  { minX: cu.minX, maxX: cu.parapet.minX },
] as const;
/** Floors finished inside the two buildings. */
export const FONTESSA_WATERSIDE_FLOORS: (LiveGroundRect & { id: string })[] = [
  { id: 'waterside-shop-floor', minX: sh.minX, maxX: sh.maxX, minZ: sh.minZ, maxZ: sh.maxZ },
  { id: 'waterside-shop-forecourt', minX: -20.2, maxX: -16.8, minZ: -10.7, maxZ: sh.minZ },
];
/** Quay walls under the Sluice House drop to floor level: inside, they are part of the floor. */
export const WATERSIDE_QUAY_OPENING = { minX: sl.minX, maxX: sl.maxX } as const;

/** The dog-leg through the Sluice House and the rooms of the Flower Shop fall between the navigation grid's lines:
 * these runs follow the clear centres from door to door, derived from the walls above. */
const slDoorS = (sl.southDoor.from + sl.southDoor.to) / 2, slDoorN = (sl.northDoor.from + sl.northDoor.to) / 2;
const slLaneW = (slInner.minX + sl.eastStub.minX) / 2, slLaneE = (sl.westStub.maxX + slInner.maxX) / 2;
const slTurnZ = (sl.eastStub.maxZ + sl.westStub.minZ) / 2;
const passageX = (sh.passage.minX + sh.passage.maxX) / 2, roomX = (shIn.minX + passageWest.minX) / 2;
const sideDoorZ = (sh.sideDoor.from + sh.sideDoor.to) / 2, roomDoorZ = (sh.roomDoor.from + sh.roomDoor.to) / 2;
const storeZ = (sh.storeOpening.from + sh.storeOpening.to) / 2;
/** One leaf swings out and one in, so each gate's leaves lie parallel and leave a slanted lane through the arch's
 * centre: the route follows it, outside point first. */
const gateLane = (gate: typeof gt.gates[number]) => {
  const leaf = WATERSIDE_SHOP_GATE_LEAVES.find(l => l.id.endsWith(`${gate.id}-west`))!, c = { x: passageX, z: (gate.outerZ + gate.innerZ) / 2 };
  const a = { x: c.x + leaf.dx * .6, z: c.z + leaf.dz * .6 }, b = { x: c.x - leaf.dx * .6, z: c.z - leaf.dz * .6 };
  const [out, inner] = (a.z - c.z) * gate.inward < 0 ? [a, b] : [b, a];
  // Line up straight with the slot on each side before turning through it.
  return [{ x: out.x, z: out.z - gate.inward }, out, inner, { x: inner.x, z: inner.z + gate.inward }];
};
export const FONTESSA_WATERSIDE_NAV_RUNS: { x: number; z: number }[][] = [
  [{ x: slDoorS, z: sl.minZ - 1.6 }, { x: slDoorS, z: sl.minZ - .5 }, { x: slLaneW, z: slInner.minZ + .4 }, { x: slLaneW, z: slTurnZ },
    { x: slLaneE, z: slTurnZ }, { x: slLaneE, z: slInner.maxZ - .4 }, { x: slDoorN, z: sl.maxZ + .5 }, { x: slDoorN, z: sl.maxZ + 1.6 }],
  [{ x: passageX, z: sh.minZ - 2.2 }, ...gateLane(gt.gates[0]), { x: passageX, z: roomDoorZ }, { x: passageX, z: storeZ },
    ...gateLane(gt.gates[1]).reverse(), { x: passageX, z: .3 }],
  [{ x: sh.minX - 1.6, z: sideDoorZ }, { x: sh.minX - .5, z: sideDoorZ }, { x: roomX, z: sideDoorZ }, { x: roomX, z: roomDoorZ },
    { x: passageWest.maxX + .5, z: roomDoorZ }, { x: passageX, z: roomDoorZ }],
  [{ x: passageX, z: storeZ }, { x: passageEast.maxX + .55, z: storeZ }],
];
