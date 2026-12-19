import {
  FONTESSA_A_ALLEY_DOOR, FONTESSA_A_GALLERY_BAYS, FONTESSA_A_PLANTER,
  FONTESSA_HEAVEN_CLOCK, FONTESSA_HEAVEN_PATCHES, FONTESSA_HEAVEN_SOLIDS, FONTESSA_PORTA_CIVICA,
} from './fpsFontessaAHeaven.ts';
import { FONTESSA_GARDEN_PATCHES, FONTESSA_GARDEN_SOLIDS, GARDEN_PERGOLA } from './fpsFontessaGardenLayout.ts';
import { FONTESSA_MID_BRIDGE_MASONRY } from './fpsFontessaMidBridge.ts';
import { FONTESSA_WATERSIDE_FLOORS, FONTESSA_WATERSIDE_PATCHES, FONTESSA_WATERSIDE_SOLIDS, WATERSIDE_ARCHES,
  WATERSIDE_COUNTRY_CANAL, WATERSIDE_QUAY_OPENING } from './fpsFontessaWaterside.ts';
import { FONTESSA_FORNO_MURDER_HOLE, FONTESSA_SEWER_SOLIDS } from './fpsFontessaSewer.ts';
import {
  FONTESSA_MARKET_BARREL_HEIGHT, FONTESSA_MARKET_BARREL_RADIUS, FONTESSA_MARKET_BARRELS, FONTESSA_MARKET_CITRUS,
  FONTESSA_MARKET_CITRUS_HEIGHT, FONTESSA_MARKET_CITRUS_RADIUS, FONTESSA_MARKET_CORNER_POTS, FONTESSA_MARKET_HOUSE_FACE,
  FONTESSA_MARKET_PROPS, FONTESSA_MARKET_STALL_DEPTH, FONTESSA_MARKET_STALL_HEIGHT, FONTESSA_MARKET_STALLS,
} from './fpsVillageMarketLayout.ts';
import type { LiveSolid, LiveMapBounds } from './fpsLiveMapTypes.ts';
import type { GroundPatch, LiveGroundRect } from './fpsLiveTerrain.ts';
import type { LiveSurface } from './fpsLiveGraphics.ts';

/** Physical layout shared by the exhibition's floor, scenery, navigation and ballistics. */
export const FONTESSA_EXPANDED_BOUNDS: LiveMapBounds = {
  minX: -42, maxX: 42, minZ: -58, maxZ: 46,
  clampMinX: -40, clampMaxX: 40, clampMinZ: -56, clampMaxZ: 43,
  navMinX: -40, navMaxX: 40, navMinZ: -56, navMaxZ: 42,
};
// The covered culvert passes under the Bakery, then opens along Oven Lane. In the west the canal runs on under the
// west lane and out into the countryside.
export const FONTESSA_EXHIBITION_CANAL = { minX: WATERSIDE_COUNTRY_CANAL.minX, maxX: 42.45 };
export const FONTESSA_EXHIBITION_OPEN_WATER = [
  { minX: WATERSIDE_COUNTRY_CANAL.minX, maxX: 3 },
  { minX: 30.35, maxX: 42.45 },
] as const;
export const FONTESSA_BAKERY_CULVERT = { minX: 3, maxX: 30.35, minZ: -2.2, maxZ: 2.8 };
export const FONTESSA_EXHIBITION_CANAL_WATER_SURFACES = [
  { name: 'fontessa-canal', bedName: 'canal-stone-bed', ...FONTESSA_EXHIBITION_OPEN_WATER[0] },
  { name: 'fontessa-canal-bakery-culvert', bedName: 'canal-stone-bed-bakery-culvert',
    minX: FONTESSA_BAKERY_CULVERT.minX, maxX: FONTESSA_BAKERY_CULVERT.maxX },
  { name: 'fontessa-canal-oven-lane', bedName: 'canal-stone-bed-oven-lane', ...FONTESSA_EXHIBITION_OPEN_WATER[1] },
] as const;
const bakeryCulvertWallDepth = .35;
export const FONTESSA_BAKERY_CULVERT_PORTALS = [
  { id: 'west', face: FONTESSA_BAKERY_CULVERT.minX - bakeryCulvertWallDepth, outside: -1 },
  { id: 'east', face: FONTESSA_BAKERY_CULVERT.maxX - bakeryCulvertWallDepth, outside: 1 },
].map(portal => ({ ...portal, along: 'z' as const, from: FONTESSA_BAKERY_CULVERT.minZ, to: FONTESSA_BAKERY_CULVERT.maxZ,
  depth: bakeryCulvertWallDepth, spring: -1.48, rise: 1.06, top: 0 }));
export const FONTESSA_BAKERY_RACKS = [
  { id: 'north', x: 9, z: 12.1, alongX: true, length: 5 },
  { id: 'west', x: 3.75, z: 3.8, alongX: false, length: 4.5 },
] as const;
export const FONTESSA_CULVERT_END_X = 30.35;
export const FONTESSA_CULVERT_VAULT = { startX: 3.08, minZ: -2.2, maxZ: 2.8, spring: -1.66, rise: 1.29 };
export const FONTESSA_OVEN_LANE_BRIDGE = { minX: 30.5, maxX: 34.3, minZ: -2.2, maxZ: 2.8 };
export const FONTESSA_OVEN_LANE_BRIDGE_RAIL_X = [30.56, 34.24] as const;
export const FONTESSA_OVEN_LANE_BRIDGE_BALUSTER_Z = [-2, -1.2, -.4, .4, 1.2, 2, 2.6] as const;
export const FONTESSA_OVEN_LANE_BRIDGE_CHEEKS = [
  { id: 'south-west', x: 30.82, z: -2.08 }, { id: 'south-east', x: 33.98, z: -2.08 },
  { id: 'north-west', x: 30.82, z: 2.68 }, { id: 'north-east', x: 33.98, z: 2.68 },
] as const;
export const FONTESSA_OVEN_LANE_BRIDGE_PATCHES: GroundPatch[] = [
  { id: 'oven-lane-bridge-approach-south', minX: 30.5, maxX: 34.3, minZ: -2.6, maxZ: -2.2, height: 0, surface: 'stone' },
  { id: 'oven-lane-bridge-tread-south', minX: 30.5, maxX: 34.3, minZ: -2.2, maxZ: -1.8, height: .06, solidBaseY: 0, surface: 'stone' },
  { id: 'oven-lane-bridge-tread-rise', minX: 30.5, maxX: 34.3, minZ: -1.8, maxZ: -1.4, height: .12, solidBaseY: 0, surface: 'stone' },
  { id: 'oven-lane-bridge-deck', minX: 30.5, maxX: 34.3, minZ: -1.4, maxZ: 2, height: .18, solidBaseY: 0, surface: 'wood', solidColor: '#805f40' },
  { id: 'oven-lane-bridge-tread-fall', minX: 30.5, maxX: 34.3, minZ: 2, maxZ: 2.4, height: .12, solidBaseY: 0, surface: 'stone' },
  { id: 'oven-lane-bridge-tread-north', minX: 30.5, maxX: 34.3, minZ: 2.4, maxZ: 2.8, height: .06, solidBaseY: 0, surface: 'stone' },
  { id: 'oven-lane-bridge-approach-north', minX: 30.5, maxX: 34.3, minZ: 2.8, maxZ: 3.2, height: 0, surface: 'stone' },
];
export const FONTESSA_BAKERY_OVEN_CENTER = { x: 14.6, z: 5.25 };
export const FONTESSA_WEST_LANE = { minX: -41.2, maxX: -36.65, minZ: -6.7, maxZ: 11.8 };
export const FONTESSA_GARDEN_BRIDGE = { minX: -21, maxX: -16 };
export const FONTESSA_QUAY_RAILS = [
  { id: 'garden-west', along: 'x', from: -36.04, to: -30.1, face: -2.41, base: 1.02 },
  { id: 'garden-east', along: 'x', from: -25.25, to: -22.85, face: -2.41, base: 1.02 },
  { id: 'south-mid', along: 'x', from: -15.83, to: -2.84, face: -2.41, base: 1.02 },
  { id: 'north-west', along: 'x', from: -36.07, to: -30.25, face: 3.0, base: .98 },
  { id: 'north-garden', along: 'x', from: -25.25, to: -21.24, face: 3.0, base: .98 },
  { id: 'north-mid', along: 'x', from: -4.52, to: -2.83, face: 3.0, base: .98 },
  { id: 'basin-end', along: 'z', from: -2.17, to: 2.76, face: -36.47, base: 1.05 },
] as const;

/** The B market balcony was lowered from 1.8 m (owner, 2026-12-19). Ts climb it by a slim stair from Oven Lane on its
 * south front, or boost up its west face at the north end: a crate against the next house, a stone ledge along the
 * balcony's base, then a jump over the iron fence. */
export const FONTESSA_BALCONY_Y = 1.3;
export const FONTESSA_BALCONY_FRONT = 14.8;
/** Treads rise north, from Oven Lane up to the balcony front; the lane beside them stays open to the market arch. */
export const FONTESSA_BALCONY_STAIRS = { minX: 32.2, maxX: 33.4, minZ: 12.6, maxZ: FONTESSA_BALCONY_FRONT,
  height: FONTESSA_BALCONY_Y, steps: 6 };
/**
 * Open iron fence on the balcony's west and south edges. It stops a body but not sight or bullets, and at 0.9 m above
 * the floor it is low enough to jump over from the ledge (`LIVE_MAX_RAIL_VAULT_STEP`).
 */
export const FONTESSA_BALCONY_FENCE = {
  height: .9,
  west: { minX: 30.3, maxX: 30.4, minZ: FONTESSA_BALCONY_FRONT, maxZ: 21.68 },
  south: { minX: 30.4, maxX: FONTESSA_BALCONY_STAIRS.minX, minZ: FONTESSA_BALCONY_FRONT, maxZ: FONTESSA_BALCONY_FRONT + .1 },
} as const;
/** The boost at the north end: a crate against the next house, then a stone ledge along the balcony's base. The ledge
 * is deep enough that a body standing on it clears the fence. */
export const FONTESSA_BALCONY_BOOST = {
  crate: { minX: 28.7, maxX: 29.5, minZ: 21.15, maxZ: 22.45, height: .45 },
  ledge: { minX: 29.5, maxX: 30.4, minZ: 19.4, maxZ: 21.8, height: .9 },
} as const;
export const FONTESSA_BALCONY_FENCE_SOLIDS: LiveSolid[] = (['west', 'south'] as const).map(side => ({
  id: `b-market-balcony-fence-${side}`, ...FONTESSA_BALCONY_FENCE[side],
  baseY: FONTESSA_BALCONY_Y, height: FONTESSA_BALCONY_Y + FONTESSA_BALCONY_FENCE.height,
  color: '#3e554c', surface: 'metal' as const,
}));

export const FONTESSA_SPAWN_SHOPS = [
  { id: 'ceramics', x: -16.2, width: 8, depth: 5.3, face: -50.4, height: 5.55, plaster: '#ceaa7e', timber: '#49756f', awning: '#407b72' },
  { id: 'grocer', x: -5.6, width: 9.65, depth: 6.3, face: -51.15, height: 6.65, plaster: '#d9bd95', timber: '#52684c', awning: '#a45d48' },
  { id: 'tailor', x: 5.15, width: 8.65, depth: 5.7, face: -50.78, height: 5.95, plaster: '#ca937b', timber: '#456966', awning: '#b38555' },
  { id: 'cafe', x: 15.46, width: 9, depth: 6.2, face: -50.3, height: 5.47, plaster: '#d8b681', timber: '#765948', awning: '#5b725c' },
] as const;
export const FONTESSA_SPAWN_RESTAURANTS = [
  { id: 'trattoria', name: 'TRATTORIA DELLA CORTE', minX: -17.5, maxX: -10.25, minZ: -49.6, maxZ: -41.75,
    height: 6.05, color: '#c58e74', facing: 'east' },
  { id: 'osteria', name: 'OSTERIA DEL PONTE', minX: 10.25, maxX: 17.8, minZ: -49.64, maxZ: -41.95,
    height: 6.34, color: '#d3af81', facing: 'west' },
  { id: 'pasticceria', name: 'PASTICCERIA', minX: -5.91, maxX: -1.47, minZ: -43.9, maxZ: -39.85,
    height: 4.45, color: '#dbb68b', facing: 'south' },
  { id: 'gelateria', name: 'GELATERIA', minX: 1.47, maxX: 5.92, minZ: -43.7, maxZ: -39.68,
    height: 4.2, color: '#bcbda1', facing: 'south' },
] as const;
export const FONTESSA_TRATTORIA_PASSAGE = {
  minX: -17.5, maxX: -10.25, minZ: -47.4, maxZ: -44.6,
  stairMinX: -14.1, clearHeight: 2.85, top: 4.35, steps: 7,
} as const;
export const FONTESSA_SPAWN_EXIT_GAPS = [
  { minX: -8.71, maxX: -5.91, z: -42.66, toward: 'A' },
  { minX: -1.47, maxX: 1.47, z: -42.66, toward: 'Mid' },
  { minX: 5.92, maxX: 8.71, z: -42.66, toward: 'B' },
] as const;
export const FONTESSA_SPAWN_FLOOR_Y = -1.12;
export const FONTESSA_SPAWN_COURT = { minX: -10.25, maxX: 10.25, minZ: -51.3, maxZ: -44.2 };
export const FONTESSA_SPAWN_STAIRS = FONTESSA_SPAWN_EXIT_GAPS.map(({ minX, maxX, toward }) => ({
  id: `arrival-${toward.toLowerCase()}`, minX, maxX, minZ: FONTESSA_SPAWN_COURT.maxZ, maxZ: -39.65,
}));
export const FONTESSA_NORTH_LANES = [
  { id: 'civic', minX: -12.45, maxX: -8.45, minZ: 38.4, maxZ: 54 },
  { id: 'market', minX: 8.45, maxX: 12.45, minZ: 38.4, maxZ: 54 },
];
export const fontessaShopFloor = (id: string) => id === 'grocer' || id === 'tailor' ? FONTESSA_SPAWN_FLOOR_Y : 0;
export const FONTESSA_COURT_PLANTERS = [
  { id: 'trattoria', x: -8.8, z: -49.1, width: 1.9, depth: 1.05, height: 1.04 },
  { id: 'osteria', x: 8.45, z: -47.25, width: 2.08, depth: 1.16, height: 1.04 },
] as const;
export const FONTESSA_COURT_TABLES = [
  { id: 'west', x: -9.48, z: -50.35 }, { id: 'east', x: 9.45, z: -46.15 },
] as const;
export const FONTESSA_DELIVERY_HOUSE = { minX: 18.75, maxX: 25.85, minZ: -16.9, maxZ: -11.55 };
export const FONTESSA_BAKERY = { minX: 3, maxX: 27.65, minZ: -6, maxZ: 13, height: 5.2 };
export const FONTESSA_BAKERY_OVEN_WING = { minX: 3, maxX: 10.3, minZ: -9.45, maxZ: -6, height: 4.04 };
export const FONTESSA_BAKERY_SERVICE = { minX: 27.65, maxX: 30, minZ: -7.6, maxZ: 12.14, height: 4.36 };
export const FONTESSA_BAKERY_WEST_NAVE = { minX: 2.65, maxX: 10.61, minZ: -6.3, maxZ: 13.35, height: 4.63 };
const bakeryPantry = { minX: 23.1, maxX: FONTESSA_BAKERY_SERVICE.minX, minZ: -7.6, maxZ: -6, height: 4.36 };
export const FONTESSA_BAKERY_ENTRY_RETURNS = [
  { id: 'west', from: { x: 13.25, z: -6.01 }, to: { x: 14.73, z: -8.16 } },
  { id: 'east', from: { x: 22.55, z: -6.01 }, to: { x: 20.87, z: -8.16 } },
] as const;
export const FONTESSA_BAKERY_ENTRY_EAVES = 4.04;
const bakeryEntry = { minX: 14.66, maxX: 21, minZ: -8.35, maxZ: -6, height: FONTESSA_BAKERY_ENTRY_EAVES };
const ovenWing = FONTESSA_BAKERY_OVEN_WING, service = FONTESSA_BAKERY_SERVICE, mainHall = FONTESSA_BAKERY;
const westNave = FONTESSA_BAKERY_WEST_NAVE;
export const FONTESSA_BAKERY_VENTS = [
  ...FONTESSA_BAKERY_CULVERT_PORTALS.map(({ id, along, from, to, face, depth, outside }) => ({
    id, along, face, depth, outside, wallFrom: from, wallTo: to,
    from: from + .68, to: to - .68, sill: 2.78, lintel: 4.08,
    wallTop: id === 'west' ? westNave.height : service.height,
  })),
  { id: 'market', along: 'x', face: 13, depth: .35, outside: 1, wallFrom: 21.6, wallTo: mainHall.maxX,
    from: 24.85, to: 27.02, sill: 2.78, lintel: 4.58, wallTop: mainHall.height },
] as const;
/** The oven's back wall between the hall and the north aisle; east of it the hall stays open to the aisle. */
export const FONTESSA_BAKERY_PARTITION = { minX: 9.6, maxX: 18, minZ: 6.6, maxZ: 7.28, height: 3.15 };
/**
 * The open middle of the hall (owner, 2026-12-19): a 2.6 m pass beside the oven wall, then a glazed bread counter under
 * a timber beam carried on one post, and a 1.8 m gap to the east store. The counter is chest-high cover with sight over
 * it; the trolley, the sack pile and the kneading table give the floor scattered cover instead of parallel walls.
 */
export const FONTESSA_BAKERY_PASS = {
  counter: { minX: 20.6, maxX: 23.05, minZ: 6.6, maxZ: 7.28, height: 1.05 },
  post: { minX: 23.05, maxX: 23.2, minZ: 6.6, maxZ: 7.28, height: 3.15 },
  beam: { minX: 18, maxX: 23.2, minZ: 6.76, maxZ: 7.12, baseY: 2.93, height: 3.15 },
  glassTop: 1.42,
} as const;
export const FONTESSA_BAKERY_FLOOR_PROPS = {
  kneadingTable: { minX: 15.6, maxX: 17.7, minZ: -.36, maxZ: .86, height: .89 },
  sacks: { minX: 17.1, maxX: 17.85, minZ: 3.2, maxZ: 4.75, height: .74 },
  trolley: { minX: 18.3, maxX: 18.92, minZ: 3.1, maxZ: 4.3, height: 1.82 },
  /** The baker's bread shelf behind the counter (owner, 2026-12-19), built off the oven's east flank and facing the shop.
   * Every line between the two doors crossed the hall here, inside x 17.8-21.1, so the shelf closes them; the pass becomes
   * a bend through the 1.3 m baker's lane between the shelf and the counter, entered round the shelf's east end. */
  breadShelf: { minX: 17.1, maxX: 21.3, minZ: 4.8, maxZ: 5.3, height: 2.1 },
} as const;
/**
 * Closed storerooms that take the open corners out of the hall (owner, 2026-12-19). The west store fills the oven wing
 * and the south of the west nave; the east store fills the service bay and leaves a 1.3 m passage beside the kiln
 * screen as the east link between the hall and its north aisle. Each is a solid block with a closed door on its hall face.
 */
export const FONTESSA_BAKERY_STOREROOMS = [
  { id: 'west-oven', minX: 3, maxX: 10.3, minZ: -9.45, maxZ: -6, height: FONTESSA_BAKERY_OVEN_WING.height },
  { id: 'west-nave', minX: 3, maxX: 10.3, minZ: -6, maxZ: 1.5, height: FONTESSA_BAKERY_WEST_NAVE.height },
  { id: 'east-hall', minX: 25, maxX: 27.65, minZ: -6, maxZ: 13, height: FONTESSA_BAKERY.height },
  { id: 'east-service', minX: 27.65, maxX: 30, minZ: -7.6, maxZ: 12.14, height: FONTESSA_BAKERY_SERVICE.height },
] as const;
/** Closed store doors on the blocks' hall faces: x of the face, door centre z, and the side the hall is on. */
export const FONTESSA_BAKERY_STORE_DOORS = [
  { id: 'west', face: 10.3, z: -2.6, hall: 1 },
  { id: 'east', face: 25, z: 9.6, hall: -1 },
] as const;
/** The storerooms' faces seen from the hall, dressed like the hall's own walls. `door` is the centre of a store door. */
export const FONTESSA_BAKERY_STORE_FACES = [
  { id: 'west-east', alongX: false, face: 10.3, from: -6, to: 1.5, hall: 1, top: FONTESSA_BAKERY_WEST_NAVE.height, door: -2.6 },
  { id: 'west-north', alongX: true, face: 1.5, from: 3, to: 10.3, hall: 1, top: FONTESSA_BAKERY_WEST_NAVE.height },
  { id: 'east-west', alongX: false, face: 25, from: -6, to: 13, hall: -1, top: FONTESSA_BAKERY.height, door: 9.6 },
  { id: 'east-south', alongX: true, face: -6, from: 25, to: 27.65, hall: -1, top: FONTESSA_BAKERY.height },
] as const;
/** Stacked firewood for the ovens against the west store, and a bench against the east store. */
export const FONTESSA_BAKERY_FIREWOOD = { minX: 5, maxX: 7.2, minZ: 1.5, maxZ: 1.95, height: .95 } as const;
export const FONTESSA_BAKERY_WALL_BENCH = { minX: 24.62, maxX: 25, minZ: -2.4, maxZ: -.9, height: .46 } as const;
// The Exhibition loggia column is centred at x=30.4, z=14.9. End the portal
// into its west face and meet its south face so the arch reads as the gate to the house.
export const FONTESSA_OVEN_LANE_PORTAL = { along: 'z', from: 12.56, to: 14.72, face: 29.86,
  spring: 2.24, rise: .53, top: 3.38, depth: .36 } as const;
export const FONTESSA_B_MARKET_GATE_COLUMN = { x: 30.4, z: 14.9, width: .36, depth: .36 } as const;
export const FONTESSA_GARDEN = { minX: -42, maxX: -16, minZ: -50, maxZ: -4 };

function solid(id: string, minX: number, maxX: number, minZ: number, maxZ: number,
  height: number, color = '#c5b394', baseY = 0, surface: LiveSolid['surface'] = 'stone'): LiveSolid {
  return { id, minX, maxX, minZ, maxZ, height, baseY, color, surface };
}

export const FONTESSA_ARCADE = {
  minX: -16.4, maxX: -4.7, face: 2.8, frontDepth: .4, back: 11.35, backDepth: .4, top: 3.65, sill: 2.22,
};
export const FONTESSA_OFFICE_FLOOR_Y = 1.8;
export const FONTESSA_CT_STAIR_TREADS = [
  { minZ: 20.5, maxZ: 21.32, height: FONTESSA_OFFICE_FLOOR_Y },
  ...Array.from({ length: 6 }, (_, i) => ({
    minZ: i === 0 ? 21.32 : 21 + i * .5, maxZ: 21.5 + i * .5, height: (11 - i) * .15,
  })),
  ...[.68, .46, .24, .12].map((height, i) => ({ minZ: 24 + i * .175, maxZ: 24 + (i + 1) * .175, height })),
];

export const FONTESSA_EXPANDED_PATCHES: GroundPatch[] = [
  { ...FONTESSA_SPAWN_COURT, id: 'arrival-court-low-floor', height: FONTESSA_SPAWN_FLOOR_Y,
    belowGrade: true, solidBaseY: -1.55, solidColor: '#b7a78d', surface: 'stone' },
  ...FONTESSA_SPAWN_STAIRS.flatMap(stair => Array.from({ length: 7 }, (_, i) => {
    const depth = (stair.maxZ - stair.minZ) / 7;
    return { ...stair, id: `${stair.id}-stair-${i}`, minZ: stair.minZ + i * depth, maxZ: stair.minZ + (i + 1) * depth,
      height: FONTESSA_SPAWN_FLOOR_Y * (6 - i) / 7, belowGrade: true, stair: true,
      solidBaseY: -1.55, solidColor: '#c6b89d', surface: 'stone' as const };
  })),
  ...Array.from({ length: FONTESSA_TRATTORIA_PASSAGE.steps }, (_, i) => {
    const p = FONTESSA_TRATTORIA_PASSAGE;
    const run = (p.maxX - p.stairMinX) / p.steps;
    return {
      id: `arrival-garden-west-stair-${i}`,
      minX: p.maxX - (i + 1) * run, maxX: p.maxX - i * run,
      minZ: p.minZ, maxZ: p.maxZ,
      height: FONTESSA_SPAWN_FLOOR_Y * (p.steps - 1 - i) / p.steps,
      belowGrade: true, stair: true,
      solidBaseY: -1.55, solidColor: '#c6b89d', surface: 'stone' as const,
    };
  }),
  ...FONTESSA_CT_STAIR_TREADS.map((tread, i) => ({ ...tread, minX: 1.2, maxX: 4.5,
    id: `mid-window-ct-interior-stair-${i}`, stair: true, surface: 'stone' as const })),
  ...FONTESSA_HEAVEN_PATCHES,
  ...Array.from({ length: FONTESSA_BALCONY_STAIRS.steps }, (_, i) => {
    const stair = FONTESSA_BALCONY_STAIRS;
    const run = (stair.maxZ - stair.minZ) / stair.steps;
    return { id: `b-market-balcony-stair-${i}`, minX: stair.minX, maxX: stair.maxX,
      minZ: stair.minZ + i * run, maxZ: stair.minZ + (i + 1) * run, height: (i + 1) * stair.height / stair.steps, stair: true, surface: 'stone' as const };
  }),
  { ...FONTESSA_BALCONY_BOOST.crate, id: 'b-market-balcony-boost-crate', climbable: true, surface: 'wood' as const, solidColor: '#a07e55' },
  { ...FONTESSA_BALCONY_BOOST.ledge, id: 'b-market-balcony-boost-ledge', climbable: true, surface: 'stone' as const, solidColor: '#c9b493' },
  ...FONTESSA_OVEN_LANE_BRIDGE_PATCHES,
  ...FONTESSA_GARDEN_PATCHES,
  ...FONTESSA_WATERSIDE_PATCHES,
];

export const FONTESSA_BAKERY_DOORS = [
  { id: 'south', along: 'x', from: 16, to: 19.6, face: -8.35, spring: 2.35, rise: .75 },
  { id: 'north', along: 'x', from: 18, to: 21.6, face: 13, spring: 2.35, rise: .75 },
] as const;
const [bakeryStreetDoor, bakeryMarketDoor] = FONTESSA_BAKERY_DOORS;
/** The bakery's double doors are hung like the Flower Shop gate (owner, 2026-12-19). Seen from outside, the left leaf
 * swings out and hangs on the outer face, the right leaf swings in and hangs on the inner face. Both stand 30 degrees off
 * closed, so they lie parallel and overlap across the centre: no line runs straight through the door, and the only way
 * in is a slanted slot about two metres wide between them, wide enough for a team to file through or pass head-on. Each leaf is cut to the arch it closes. */
export const FONTESSA_BAKERY_GATE = { inset: .045, hingeGap: .06, cover: .12, angle: 30, thickness: .11, bottom: .026,
  clearance: .04, doors: [
    // Outside the street door is south (-z): its west leaf is on the left. Outside the market door is north (+z): east is left.
    { ...bakeryStreetDoor, outward: -1, outerZ: bakeryStreetDoor.face, innerZ: bakeryStreetDoor.face + .35, outSide: 'from' },
    { ...bakeryMarketDoor, outward: 1, outerZ: bakeryMarketDoor.face + .35, innerZ: bakeryMarketDoor.face, outSide: 'to' },
  ] } as const;
const bg = FONTESSA_BAKERY_GATE;
/** Height of a bakery leaf's top where it crosses `offset` metres from its door's centre line, under the arch. */
export function fontessaBakeryLeafTop(door: typeof bg.doors[number], offset: number): number {
  const half = (door.to - door.from) / 2, radius = (half * half + door.rise * door.rise) / (2 * door.rise);
  const o = Math.min(Math.abs(offset), half - .01);
  return door.spring + Math.sqrt(radius * radius - o * o) - (radius - door.rise) - bg.clearance;
}
export interface FontessaTimberLeaf {
  id: string; x: number; z: number; dx: number; dz: number; length: number; top: number; bottom: number; thickness: number;
  side: number; door?: typeof bg.doors[number];
}
const bakeryGateLeaves: FontessaTimberLeaf[] = bg.doors.flatMap(door => ([1, -1] as const).map(side => {
  const angle = bg.angle * Math.PI / 180, jamb = side === 1 ? door.from + bg.inset : door.to - bg.inset;
  const out = (side === 1 ? 'from' : 'to') === door.outSide;
  const z = out ? door.outerZ + door.outward * bg.hingeGap : door.innerZ - door.outward * bg.hingeGap;
  return { id: `bakery-timber-leaf-${door.id}-${side}`, x: jamb, z, dx: Math.cos(angle) * side,
    dz: Math.sin(angle) * (out ? door.outward : -door.outward), length: ((door.to - door.from) - 2 * bg.inset + bg.cover) / (2 * Math.cos(angle)),
    top: fontessaBakeryLeafTop(door, (door.to - door.from) / 2 - bg.inset), bottom: bg.bottom, thickness: bg.thickness, side, door };
}));
/** Where a bakery leaf's top stands `u` metres from its hinge. Other timber leaves are square-topped. */
export function fontessaTimberLeafTop(leaf: FontessaTimberLeaf, u: number): number {
  if (!leaf.door) return leaf.top;
  return fontessaBakeryLeafTop(leaf.door, (leaf.door.to - leaf.door.from) / 2 - bg.inset - u * Math.abs(leaf.dx));
}
/** The slanted slot through each bakery door, outside point first, for the navigation runs. */
export const FONTESSA_BAKERY_GATE_LANES = bg.doors.map(door => {
  const leaf = bakeryGateLeaves.find(l => l.door === door && l.side === 1)!;
  const c = { x: (door.from + door.to) / 2, z: (door.outerZ + door.innerZ) / 2 };
  const a = { x: c.x + leaf.dx * .75, z: c.z + leaf.dz * .75 }, b = { x: c.x - leaf.dx * .75, z: c.z - leaf.dz * .75 };
  const [outer, inner] = (a.z - c.z) * door.outward > 0 ? [a, b] : [b, a];
  return [{ x: outer.x, z: outer.z + door.outward * 1.3 }, outer, inner, { x: inner.x, z: inner.z - door.outward * 1.3 }];
});
/** The Oven Lane gate's two leaves each close half the arch and stand open square to the wall, on its market face. */
export const FONTESSA_TIMBER_DOOR_LEAVES: FontessaTimberLeaf[] = [
  ...bakeryGateLeaves,
  ...[{ ...FONTESSA_OVEN_LANE_PORTAL, id: 'oven-lane', length: (FONTESSA_OVEN_LANE_PORTAL.to - FONTESSA_OVEN_LANE_PORTAL.from) / 2 - .045,
    angle: 90, inside: -1, top: 2.14, hingeFace: FONTESSA_OVEN_LANE_PORTAL.face - .04 }].flatMap(door => [1, -1].map(side => {
    const angle = door.angle * Math.PI / 180;
    const jamb = side === 1 ? door.from + .045 : door.to - .045;
    const along = Math.cos(angle) * side, normal = Math.sin(angle) * door.inside;
    return { id: `bakery-timber-leaf-${door.id}-${side}`, x: door.hingeFace, z: jamb, dx: normal, dz: along, length: door.length,
      top: door.top, bottom: .026, thickness: .11, side };
  })),
];

const timberDoorSolids = FONTESSA_TIMBER_DOOR_LEAVES.flatMap(leaf => {
  const slices = Math.ceil(leaf.length / .08);
  const sideX = Math.abs(leaf.dz) * leaf.thickness / 2, sideZ = Math.abs(leaf.dx) * leaf.thickness / 2;
  return Array.from({ length: slices }, (_, i) => {
    const a = leaf.length * i / slices, b = leaf.length * (i + 1) / slices;
    const x0 = leaf.x + leaf.dx * a, z0 = leaf.z + leaf.dz * a;
    const x1 = leaf.x + leaf.dx * b, z1 = leaf.z + leaf.dz * b;
    return { ...solid(`${leaf.id}-slice-${i}`, Math.min(x0, x1) - sideX, Math.max(x0, x1) + sideX,
      Math.min(z0, z1) - sideZ, Math.max(z0, z1) + sideZ, fontessaTimberLeafTop(leaf, a), '#73533b', leaf.bottom, 'wood'), bulletPenetration: .32 };
  });
});

export const FONTESSA_EXCHANGE = { minX: -1.98, maxX: 7.28, minZ: -36.04, maxZ: -26.28, height: 8.2 };
export const FONTESSA_CUSTOMS_BOOTH = { minX: -1.51, maxX: .39, minZ: 9.22, maxZ: 11.53, height: 2.26 };
export const FONTESSA_ARCADE_WINDOWS = [
  { id: 'west', from: -15.9, to: -12.78 },
  { id: 'centre', from: -12.28, to: -9.16 },
  { id: 'east', from: -8.66, to: -5.54 },
].map(window => ({ ...window, along: 'x' as const, face: FONTESSA_ARCADE.face, spring: 2.71, rise: .72 }));
export const FONTESSA_ARCADE_PIERS = [
  [FONTESSA_ARCADE.minX, FONTESSA_ARCADE_WINDOWS[0].from],
  ...FONTESSA_ARCADE_WINDOWS.slice(1).map((window, i) => [FONTESSA_ARCADE_WINDOWS[i].to, window.from]),
  [FONTESSA_ARCADE_WINDOWS[2].to, FONTESSA_ARCADE.maxX],
];
export const FONTESSA_ARCADE_FURNITURE = [
  { id: 'west-bench', minX: -15.54, maxX: -13.07, minZ: 3.2, maxZ: 3.79, height: .49, color: '#8e7556' },
  { id: 'ledger-cabinet', minX: -11.93, maxX: -9.47, minZ: 3.2, maxZ: 3.69, height: 1.14, color: '#7a6148' },
  { id: 'east-bench', minX: -8.34, maxX: -5.91, minZ: 3.2, maxZ: 3.79, height: .49, color: '#92765a' },
] as const;

/** Three columns carry the arcade's middle beam, evenly spaced between its end walls. */
const arcadeColumn = (id: string, x: number) =>
  ({ id, minX: x - .34, maxX: x + .34, minZ: 6.36, maxZ: 7.04, height: FONTESSA_ARCADE.top });
export const FONTESSA_ARCADE_COLONNADE = {
  piers: [arcadeColumn('west', -13.275), arcadeColumn('centre', -10.55), arcadeColumn('east', -7.825)],
  westCaskPallet: { id: 'a-arcade-west-cask-pallet', minX: -15.20, maxX: -13.90, minZ: 5.75, maxZ: 6.95, height: 1.28, color: '#8f6c47' },
} as const;
/** The arcade is closed at both ends (owner, 2026-12-19): a wall toward Mid and one toward A, each with a single
 * arched doorway on the arcade's centre line, so neither side sees down the walk. */
const arcadeInner = { minZ: FONTESSA_ARCADE.face + FONTESSA_ARCADE.frontDepth, maxZ: FONTESSA_ARCADE.back - FONTESSA_ARCADE.backDepth };
const arcadeDoorZ = (arcadeInner.minZ + arcadeInner.maxZ) / 2;
export const FONTESSA_ARCADE_END_ARCHES = [
  { id: 'mid', face: FONTESSA_ARCADE.maxX - .4 },
  { id: 'a', face: FONTESSA_ARCADE.minX },
].map(end => ({ ...end, along: 'z' as const, depth: .4, from: arcadeDoorZ - .9, to: arcadeDoorZ + .9,
  spring: 2.3, rise: .5, top: FONTESSA_ARCADE.top, wallFrom: arcadeInner.minZ, wallTo: arcadeInner.maxZ }));

export interface FontessaSteppedCrateCluster {
  id: string;
  tall: { minX: number; maxX: number; minZ: number; maxZ: number; height: number };
  step: { minX: number; maxX: number; minZ: number; maxZ: number; height: number };
  tarpColor: string;
  stepTarpColor: string;
  caskOffset?: { x: number; z: number };
}

/** Venetian mercantile stepped tactical crate clusters ("Tripla / Firebox" functional silhouette). */
export const FONTESSA_STEPPED_CRATES: readonly FontessaSteppedCrateCluster[] = [
  {
    id: 'a-tripla',
    tall: { minX: -25.0, maxX: -23.78, minZ: 16.25, maxZ: 17.75, height: 1.72 },
    step: { minX: -23.78, maxX: -22.80, minZ: 16.40, maxZ: 17.55, height: .78 },
    tarpColor: '#b56c50', stepTarpColor: '#58715c', caskOffset: { x: -.76, z: -.48 },
  },
  {
    id: 'a-firebox',
    // 1.2 m south of its first spot (owner, 2026-12-11): the Porta Civica pocket drains past it onto A.
    tall: { minX: -17.15, maxX: -15.95, minZ: 23.25, maxZ: 24.65, height: 1.72 },
    step: { minX: -17.15, maxX: -16.10, minZ: 22.32, maxZ: 23.25, height: .78 },
    tarpColor: '#58715c', stepTarpColor: '#b56c50',
  },
  {
    id: 'arcade-tripla',
    tall: { minX: -10.65, maxX: -9.55, minZ: 7.20, maxZ: 8.70, height: 1.72 },
    step: { minX: -11.60, maxX: -10.65, minZ: 7.35, maxZ: 8.45, height: .78 },
    tarpColor: '#b56c50', stepTarpColor: '#6b7d64',
  },
  {
    id: 'mid-north-tripla',
    tall: { minX: -3.50, maxX: -2.42, minZ: 12.65, maxZ: 14.25, height: 1.72 },
    step: { minX: -2.42, maxX: -1.50, minZ: 12.85, maxZ: 13.95, height: .78 },
    tarpColor: '#b56c50', stepTarpColor: '#58715c',
  },
  {
    id: 'mid-south-tripla',
    tall: { minX: -2.60, maxX: -1.55, minZ: -23.75, maxZ: -22.15, height: 1.72 },
    step: { minX: -1.55, maxX: -.62, minZ: -23.55, maxZ: -22.45, height: .78 },
    tarpColor: '#58715c', stepTarpColor: '#b56c50',
  },
  {
    id: 'b-firebox',
    // Stacked flush against the annex podium (owner, 2026-12-19) instead of standing in the piazza's west walkway.
    tall: { minX: 13.02, maxX: 14.12, minZ: 21.7, maxZ: 23.3, height: 1.72 },
    step: { minX: 14.12, maxX: 15.0, minZ: 21.9, maxZ: 23.1, height: .78 },
    tarpColor: '#b56c50', stepTarpColor: '#6f7d58',
  },
];

export const FONTESSA_A_CRATES = [
  { id: 'a-crate-town-hall-stack', minX: -25.52, maxX: -24.17, minZ: 22.96, maxZ: 24.15, height: 1.42, color: '#9c7d56' },
  { id: 'a-crate-town-hall-low', minX: -24.17, maxX: -23.19, minZ: 23.2, maxZ: 24.18, height: .78, color: '#a98559' },
  { id: 'a-crate-east-site', minX: -18.72, maxX: -17.14, minZ: 17.98, maxZ: 19.08, height: .82, color: '#9a7953' },
  { id: 'a-crate-arcade-delivery', minX: -13.25, maxX: -11.94, minZ: 9.22, maxZ: 10.43, height: .74, color: '#a2835a' },
] as const;
export const FONTESSA_A_CIVIC_PLANTER = {
  id: 'a-civic-south-planter', minX: -18.3, maxX: -17.15, minZ: 21.6, maxZ: 23.5, height: .90, color: '#c4b394',
} as const;
export const FONTESSA_EAST_GARAGE = {
  minX: 34.4, maxX: 41.8, minZ: -22.6, maxZ: -11.4, height: 5.5,
} as const;

export const FONTESSA_MARKET_ANNEX = {
  minX: 4.62, maxX: 13.02, minZ: 16.88, maxZ: 26.62, wall: .36, height: 5.4,
};
const annex = FONTESSA_MARKET_ANNEX;
// The house abuts the north end of Public Services and closes its CT-side lane.
export const FONTESSA_MARKET_HOUSE = { minX: annex.maxX - .02, maxX: annex.maxX + 3.87, minZ: 25.75, maxZ: 32.27, height: 7.8 };
export const FONTESSA_OFFICE_VERANDA = {
  minX: 9.95, maxX: annex.maxX, minZ: annex.minZ + annex.wall, maxZ: 23.54,
};
export const FONTESSA_OFFICE_ROOM = {
  ...FONTESSA_OFFICE_VERANDA, minZ: FONTESSA_OFFICE_VERANDA.maxZ + annex.wall, maxZ: annex.maxZ - annex.wall,
};
export const FONTESSA_OFFICE_ARCHES = [
  { id: 'stairs', along: 'z', from: 20.04, to: 21.68, face: 4.38,
    spring: FONTESSA_OFFICE_FLOOR_Y + 1.94, rise: .36, depth: annex.minX - 4.38, top: annex.height },
  { id: 'office', along: 'x', from: 10.25, to: 12.58, face: FONTESSA_OFFICE_VERANDA.maxZ,
    spring: FONTESSA_OFFICE_FLOOR_Y + 1.94, rise: .62, depth: annex.wall, top: annex.height },
] as const;
const [stairArch, officeArch] = FONTESSA_OFFICE_ARCHES;
const veranda = FONTESSA_OFFICE_VERANDA, upperOffice = FONTESSA_OFFICE_ROOM;
const officeFloorY = FONTESSA_OFFICE_FLOOR_Y;
const officePassage = { minX: stairArch.face, maxX: veranda.minX, minZ: stairArch.from - .18, maxZ: stairArch.to + .46 };
// Leave room for the actor's radius to clear the ironwork on the upper floor before the drop.
const verandaRailX = veranda.maxX - .48;
const verandaRailHeight = .86;
export const FONTESSA_OFFICE_PIERS = [veranda.minZ + .13, 19.28, 21.48, veranda.maxZ - .14].map(z => ({ x: verandaRailX, z }));
export const FONTESSA_OFFICE_DESK = { minX: 10.54, maxX: 12.38, minZ: 25.66, maxZ: 26.24, height: officeFloorY + .85 };
export const FONTESSA_OFFICE_FLOORS: GroundPatch[] = [
  { id: 'market-annex-upper-passage', ...officePassage },
  { id: 'market-annex-veranda-floor', ...veranda },
  { id: 'market-annex-office-threshold', minX: officeArch.from, maxX: officeArch.to, minZ: veranda.maxZ, maxZ: upperOffice.minZ },
  { id: 'market-annex-office-floor', ...upperOffice, maxX: annex.maxX - annex.wall },
].map(patch => ({ ...patch, height: officeFloorY, surface: 'stone', noSolid: true }));

export const FONTESSA_MARKET_SERVICE_PASSAGE = {
  minX: 5.22, maxX: 14.66, minZ: 13.35, maxZ: annex.minZ, top: 3.28, wallDepth: .34,
};
const passage = FONTESSA_MARKET_SERVICE_PASSAGE;
export const FONTESSA_MARKET_SERVICE_DOORS = [
  { id: 'mid', face: passage.minX, from: 14.61, to: 16.49 },
  { id: 'market', face: passage.maxX - passage.wallDepth, from: 14.03, to: 15.85 },
].map(door => ({ ...door, along: 'z' as const, depth: passage.wallDepth, spring: 2.26, rise: .43, top: passage.top }));

export const FONTESSA_MARKET_SERVICE_RETURNS = [
  { id: 'bakery', minX: 8.58, maxX: 8.9, minZ: passage.minZ, maxZ: 15.36 },
  { id: 'office', minX: 11.12, maxX: 11.44, minZ: 15, maxZ: passage.maxZ },
] as const;

const archPatches = [
  ...[FONTESSA_A_ALLEY_DOOR, ...FONTESSA_A_GALLERY_BAYS].map(opening => ({ ...opening, id: `a-civic-arch-fill-${opening.id}` })),
  ...FONTESSA_BAKERY_DOORS.map(door => ({ ...door, id: `bakery-arch-fill-${door.id}`, top: door.spring + door.rise, depth: .35 })),
  ...FONTESSA_BAKERY_CULVERT_PORTALS.map(portal => ({ ...portal, id: `bakery-culvert-arch-fill-${portal.id}` })),
  ...FONTESSA_ARCADE_WINDOWS.map(window => ({ ...window, id: `a-arcade-arch-fill-${window.id}`, top: FONTESSA_ARCADE.top, depth: FONTESSA_ARCADE.frontDepth })),
  ...FONTESSA_ARCADE_END_ARCHES.map(end => ({ ...end, id: `a-arcade-arch-fill-end-${end.id}` })),
  ...FONTESSA_OFFICE_ARCHES.map(door => ({ ...door, id: `market-annex-arch-fill-${door.id}` })),
  { ...FONTESSA_OVEN_LANE_PORTAL, id: 'oven-lane-arch-fill' },
  { ...FONTESSA_PORTA_CIVICA, id: 'porta-civica-arch-fill' },
  ...WATERSIDE_ARCHES.map(opening => ({ ...opening, id: `waterside-arch-fill-${opening.id}` })),
].flatMap(opening => Array.from({ length: 32 }, (_, i) => {
  const a = opening.from + (opening.to - opening.from) * i / 32;
  const b = a + (opening.to - opening.from) / 32;
  const half = (opening.to - opening.from) / 2;
  const radius = (half * half + opening.rise * opening.rise) / (2 * opening.rise);
  const offset = (a + b - opening.from - opening.to) / 2;
  const base = opening.spring + opening.rise - radius + Math.sqrt(radius * radius - offset * offset);
  return opening.along === 'x'
    ? solid(`${opening.id}-${i}`, a, b, opening.face, opening.face + opening.depth, opening.top, '#d5c6a5', base)
    : solid(`${opening.id}-${i}`, opening.face, opening.face + opening.depth, a, b, opening.top, '#d5c6a5', base);
}));

export const FONTESSA_BAKERY_WALLS: LiveSolid[] = [
  solid('bakery-wall-entry-west', bakeryEntry.minX, 16, -8.35, -8, bakeryEntry.height),
  solid('bakery-wall-entry-east', 19.6, bakeryEntry.maxX, -8.35, -8, bakeryEntry.height),
  solid('bakery-wall-south-west-corner', ovenWing.maxX, 13.25, -6.35, -6, mainHall.height),
  solid('bakery-wall-south-service-corner', 22.55, bakeryPantry.minX, -6.35, -6, mainHall.height),
  solid('bakery-wall-oven-front', 2.65, ovenWing.maxX + .31, ovenWing.minZ - .31, ovenWing.minZ, ovenWing.height, '#c49d7f'),
  solid('bakery-wall-oven-west', 2.65, 3, ovenWing.minZ, -6, ovenWing.height, '#c49d7f'),
  solid('bakery-wall-oven-east', ovenWing.maxX, ovenWing.maxX + .31, ovenWing.minZ, -6, ovenWing.height, '#c49d7f'),
  solid('bakery-wall-service-front', bakeryPantry.minX - .32, 30.35, service.minZ - .32, service.minZ, service.height, '#c4a789'),
  solid('bakery-wall-pantry-return', bakeryPantry.minX - .32, bakeryPantry.minX, service.minZ, -6, service.height),
  solid('bakery-wall-north-west', 2.65, westNave.maxX, 13, 13.35, westNave.height),
  solid('bakery-wall-north-centre', westNave.maxX, 18, 13, 13.35, mainHall.height),
  solid('bakery-wall-north-return', 27.3, mainHall.maxX, 12.14, 13, mainHall.height),
  solid('bakery-wall-north-recess', mainHall.maxX, 30.35, 12.14, 12.49, service.height),
  solid('bakery-wall-west-south-below', 2.65, 3, -6, -2.2, westNave.height),
  solid('bakery-wall-west-south', 2.65, 3, 2.8, FONTESSA_FORNO_MURDER_HOLE.minZ, westNave.height),
  solid('bakery-wall-west-north', 2.65, 3, FONTESSA_FORNO_MURDER_HOLE.maxZ, 13, westNave.height),
  solid('bakery-murder-hole-header', 2.65, 3, FONTESSA_FORNO_MURDER_HOLE.minZ, FONTESSA_FORNO_MURDER_HOLE.maxZ, westNave.height, '#c5b394', FONTESSA_FORNO_MURDER_HOLE.top),
  solid('bakery-wall-east-south', 30, 30.35, service.minZ, -2.2, service.height),
  solid('bakery-wall-east', 30, 30.35, 2.8, 12.14, service.height),
  ...FONTESSA_BAKERY_VENTS.flatMap(({ id, along, face, depth, wallFrom, wallTo, from, to, sill, lintel, wallTop }) =>
    ([['sill', wallFrom, wallTo, 0, sill], ['lintel', wallFrom, wallTo, lintel, wallTop],
      ['left', wallFrom, from, sill, lintel], ['right', to, wallTo, sill, lintel]] as const).map(([part, a, b, base, top]) =>
      along === 'x'
        ? solid(`bakery-wall-${id}-vent-${part}`, a, b, face, face + depth, top, '#c5b394', base)
        : solid(`bakery-wall-${id}-vent-${part}`, face, face + depth, a, b, top, '#c5b394', base))),
  // Close the clerestory where the main nave meets the lower wings, leaving the rooms connected underneath.
  solid('bakery-oven-clerestory', 2.65, 10.61, -6.34, -6, westNave.height, '#c5b394', ovenWing.height),
  solid('bakery-west-clerestory', westNave.maxX - .18, westNave.maxX, -6.2, 13, mainHall.height, '#c5b394', westNave.height),
  solid('bakery-entry-clerestory', 13.25, 22.55, -6.34, -6, mainHall.height, '#c5b394', bakeryEntry.height),
  solid('bakery-pantry-clerestory', bakeryPantry.minX, mainHall.maxX, -6.34, -6, mainHall.height, '#c5b394', service.height),
  solid('bakery-east-clerestory', 27.44, 27.65, -6, 12.15, mainHall.height, '#c5b394', service.height),
];
const bakeryEntryReturns = FONTESSA_BAKERY_ENTRY_RETURNS.flatMap(({ id, from, to }) => {
  const length = Math.hypot(to.x - from.x, to.z - from.z), cells = Math.ceil(length / .12);
  const nx = (to.z - from.z) / length * .16, nz = (from.x - to.x) / length * .16;
  return Array.from({ length: cells }, (_, i) => {
    const xa = from.x + (to.x - from.x) * i / cells, xb = from.x + (to.x - from.x) * (i + 1) / cells;
    const za = from.z + (to.z - from.z) * i / cells, zb = from.z + (to.z - from.z) * (i + 1) / cells;
    return solid(`bakery-entry-return-slice-${id}-${i}`, Math.min(xa, xb) - Math.abs(nx),
      Math.max(xa, xb) + Math.abs(nx), Math.min(za, zb) - Math.abs(nz), Math.max(za, zb) + Math.abs(nz), bakeryEntry.height);
  });
});
const bakeryRoofSolids = [
  ['bakery-roof', { minX: westNave.maxX, maxX: 27.65, minZ: -6.34, maxZ: 13.35, height: mainHall.height }],
  ['bakery-west-nave-roof', westNave],
  ['bakery-oven-wing-roof', { minX: 2.65, maxX: 10.61, minZ: -9.76, maxZ: -6.26, height: ovenWing.height }],
  ['bakery-service-wing-roof', { minX: 27.65, maxX: 30.35, minZ: -7.92, maxZ: 12.49, height: service.height }],
  ['bakery-pantry-roof', { minX: 22.78, maxX: 27.65, minZ: -7.92, maxZ: -6.32, height: bakeryPantry.height }],
  ['bakery-porch-roof', { minX: 13.14, maxX: 22.69, minZ: -8.54, maxZ: -6.29, height: bakeryEntry.height }],
] as const;

const bakeryWalls: LiveSolid[] = [
  ...FONTESSA_BAKERY_WALLS, ...bakeryEntryReturns,
  solid('bakery-door-south-header', 16, 19.6, -8.35, -8, bakeryEntry.height, '#c5b394', 3.1),
  solid('bakery-door-north-header', 18, 21.6, 13, 13.35, mainHall.height, '#c5b394', 3.1),
  solid('bakery-oven', 12.1, 17.1, 3.15, 7.35, 3.1, '#bfa489', 0, 'brick'),
  { id: 'bakery-kiln-screen', ...FONTESSA_BAKERY_PARTITION, color: '#b5a080', surface: 'stone' },
  ...(['counter', 'post', 'beam'] as const).map(part => {
    const p = FONTESSA_BAKERY_PASS[part];
    return { ...solid(`bakery-drawn-pass-${part}`, p.minX, p.maxX, p.minZ, p.maxZ, p.height, '#8a6646', 'baseY' in p ? p.baseY : 0, 'wood'),
      bulletPenetration: part === 'counter' ? .55 : .35 };
  }),
  ...(Object.entries(FONTESSA_BAKERY_FLOOR_PROPS)).map(([id, p]) => ({
    ...solid(`bakery-drawn-${id}`, p.minX, p.maxX, p.minZ, p.maxZ, p.height, '#8a6646', 0, id === 'trolley' ? 'metal' : 'wood'),
    bulletPenetration: id === 'sacks' ? .3 : .6,
  })),
  solid('bakery-mixing-island', 21.3, 24.9, -4.8, -3.05, 1.05, '#95724f', 0, 'wood'),
  solid('bakery-sacks-rack', 24.1, 27.8, -7.53, -6.51, 1.35, '#886f53', 0, 'wood'),
  solid('bakery-kiln-sideboard', 10.35, 14.45, 7.55, 8.15, 1.17, '#957655', 0, 'wood'),
  solid('bakery-flour-cabinet', 7, 11, 11.4, 12.8, 2.3, '#947653', 0, 'wood'),
  ...FONTESSA_BAKERY_STOREROOMS.map(room => solid(`bakery-wall-store-${room.id}`, room.minX, room.maxX, room.minZ, room.maxZ,
    room.height, '#d5c6a5')),
  solid('bakery-workbench', 10.35, 12.25, -5.95, -4.6, .99, '#896343', 0, 'wood'),
  { ...solid('bakery-firewood-stack', FONTESSA_BAKERY_FIREWOOD.minX, FONTESSA_BAKERY_FIREWOOD.maxX, FONTESSA_BAKERY_FIREWOOD.minZ,
    FONTESSA_BAKERY_FIREWOOD.maxZ, FONTESSA_BAKERY_FIREWOOD.height, '#7a5a3c', 0, 'wood'), bulletPenetration: .5 },
  { ...solid('bakery-store-bench', FONTESSA_BAKERY_WALL_BENCH.minX, FONTESSA_BAKERY_WALL_BENCH.maxX, FONTESSA_BAKERY_WALL_BENCH.minZ,
    FONTESSA_BAKERY_WALL_BENCH.maxZ, FONTESSA_BAKERY_WALL_BENCH.height, '#7d5d40', 0, 'wood'), bulletPenetration: .6 },
  ...bakeryRoofSolids.map(([id, roof]) => ({
    ...solid(id, roof.minX, roof.maxX, roof.minZ, roof.maxZ, roof.height + .18, '#b06d50', roof.height),
    cutawayGroup: 'roof' as const,
  })),
  { ...solid('bakery-clerestory-roof', 12.2, 25.6, -1.6, 3.8, 7.02, '#a76447', 6.72), cutawayGroup: 'roof' as const },
];

const gardenWallPath = [{ x: -39.7, z: -35.2 }, { x: -41.8, z: -32.8 }];
export const FONTESSA_GARDEN_WALLS: LiveSolid[] = gardenWallPath.slice(0, -1).flatMap((a, i) => {
  const b = gardenWallPath[i + 1], count = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .7);
  return Array.from({ length: count }, (_, j) => {
    const p = { x: a.x + (b.x - a.x) * j / count, z: a.z + (b.z - a.z) * j / count };
    const q = { x: a.x + (b.x - a.x) * (j + 1) / count, z: a.z + (b.z - a.z) * (j + 1) / count };
    return solid(`garden-perimeter-wall-${i}-${j}`, Math.min(p.x, q.x) - .17, Math.max(p.x, q.x) + .17,
      Math.min(p.z, q.z) - .17, Math.max(p.z, q.z) + .17, .74, '#c2b192');
  });
});

export const FONTESSA_EXPANDED_SOLIDS: LiveSolid[] = [
  ...FONTESSA_GARDEN_WALLS,
  ...FONTESSA_GARDEN_SOLIDS,
  ...FONTESSA_WATERSIDE_SOLIDS,
  ...FONTESSA_MID_BRIDGE_MASONRY,
  ...bakeryWalls,
  ...archPatches,
  ...timberDoorSolids,
  // The loggia's columns and north rail stand on the lowered balcony floor.
  ...[14.9, 21.6].map((z, i) => solid(`b-apartments-column-${i ? 'n' : 's'}`, 30.26, 30.54, z - .14, z + .14, 4.35, '#d4c6a7', FONTESSA_BALCONY_Y)),
  solid('b-apartments-north-rail', 30.28, 33.52, 21.68, 21.92, FONTESSA_BALCONY_Y + .72, '#cfbea0', FONTESSA_BALCONY_Y),
  ...FONTESSA_SPAWN_SHOPS.map(shop => solid(`arrival-shop-${shop.id}`, shop.x - shop.width / 2,
    shop.x + shop.width / 2, shop.face - shop.depth, shop.face, shop.height, shop.plaster, fontessaShopFloor(shop.id))),
  ...FONTESSA_SPAWN_RESTAURANTS.filter(({ id }) => id !== 'trattoria').map(({ id, minX, maxX, minZ, maxZ, height, color }) =>
    solid(`arrival-restaurant-${id}`, minX, maxX, minZ, maxZ, height, color, FONTESSA_SPAWN_FLOOR_Y)),
  solid('arrival-restaurant-trattoria-south', FONTESSA_TRATTORIA_PASSAGE.minX, FONTESSA_TRATTORIA_PASSAGE.maxX,
    -49.6, FONTESSA_TRATTORIA_PASSAGE.minZ, 6.05, '#c58e74', FONTESSA_SPAWN_FLOOR_Y),
  solid('arrival-restaurant-trattoria-north', FONTESSA_TRATTORIA_PASSAGE.minX, FONTESSA_TRATTORIA_PASSAGE.maxX,
    FONTESSA_TRATTORIA_PASSAGE.maxZ, -41.75, 6.05, '#c58e74', FONTESSA_SPAWN_FLOOR_Y),
  { ...solid('arrival-trattoria-sottoportego', FONTESSA_TRATTORIA_PASSAGE.minX, FONTESSA_TRATTORIA_PASSAGE.maxX,
    FONTESSA_TRATTORIA_PASSAGE.minZ, FONTESSA_TRATTORIA_PASSAGE.maxZ, FONTESSA_TRATTORIA_PASSAGE.top,
    '#c58e74', FONTESSA_TRATTORIA_PASSAGE.clearHeight), cutawayGroup: 'overpass' as const },
  ...[FONTESSA_SPAWN_COURT.minX, ...FONTESSA_SPAWN_STAIRS.map(stair => stair.maxX)].map((x, i) =>
    solid(`arrival-stair-retaining-shoulder-${i}`, x, FONTESSA_SPAWN_STAIRS[i]?.minX ?? FONTESSA_SPAWN_COURT.maxX,
      FONTESSA_SPAWN_COURT.maxZ, FONTESSA_SPAWN_STAIRS[0].maxZ, 0, '#aa9578', FONTESSA_SPAWN_FLOOR_Y)),
  solid('arrival-court-back-foundation', -10.25, 10.25, -51.5, -51.29, .02, '#b09d83', -1.55),
  solid('arrival-court-side-foundation--1-south', -10.49, -10.25, -51.3, FONTESSA_TRATTORIA_PASSAGE.minZ, 0, '#b09d83', -1.55),
  solid('arrival-court-side-foundation--1-north', -10.49, -10.25, FONTESSA_TRATTORIA_PASSAGE.maxZ, -44.2, 0, '#b09d83', -1.55),
  solid('arrival-court-side-foundation-1', 10.25, 10.49, -51.3, -44.2, 0, '#b09d83', -1.55),
  solid('arrival-court-left-pier', -10.28, FONTESSA_SPAWN_EXIT_GAPS[0].minX, -43.24, -41.66, 3.04, '#c8b69a'),
  solid('arrival-court-right-pier', FONTESSA_SPAWN_EXIT_GAPS[2].maxX, 10.28, -43.26, -41.85, 3.04, '#c8b69a'),
  solid('arrival-court-west-return', -13.09, -12.7, -50.47, -49.54, 2.45, '#c8b69a'),
  solid('arrival-court-east-return', 13.11, 13.5, -50.36, -49.57, 2.45, '#c8b69a'),
  solid('arrival-shop-rear-boundary', -21, 21, -56.52, -56.18, 2.65, '#bdab8f'),
  ...FONTESSA_COURT_PLANTERS.map(p => solid(`arrival-court-planter-${p.id}`,
    p.x - p.width / 2, p.x + p.width / 2, p.z - p.depth / 2, p.z + p.depth / 2,
    p.height + FONTESSA_SPAWN_FLOOR_Y, '#b9a485', FONTESSA_SPAWN_FLOOR_Y)),
  ...FONTESSA_COURT_PLANTERS.flatMap((p, i) => {
    const edge = i === 0 ? -10.25 : 10.25, nose = i === 0 ? -8.22 : 8.22;
    const minX = Math.min(edge, nose), maxX = Math.max(edge, nose);
    const halfZ = i === 0 ? 1.0 : 1.46;
    const minZ = p.z - halfZ, maxZ = p.z + halfZ;
    return [
      { ...solid(`arrival-court-canopy-${p.id}`, minX, maxX, minZ, maxZ, 2.87, '#a27854', 2.68, 'wood'), cutawayGroup: 'overpass' as const },
      ...[minZ + .09, maxZ - .09].map((z, j) => solid(`arrival-court-post-${p.id}-${j}`,
        nose - .12, nose + .12, z - .12, z + .12, 2.72, '#7c5e46', FONTESSA_SPAWN_FLOOR_Y, 'wood')),
    ];
  }),
  ...FONTESSA_COURT_TABLES.flatMap(table => [
    solid(`arrival-court-table-top-${table.id}`, table.x - .33, table.x + .33, table.z - .35, table.z + .35,
      .81 + FONTESSA_SPAWN_FLOOR_Y, '#997f60', .724 + FONTESSA_SPAWN_FLOOR_Y, 'wood'),
    solid(`arrival-court-table-stand-${table.id}`, table.x - .115, table.x + .115, table.z - .115, table.z + .115,
      .725 + FONTESSA_SPAWN_FLOOR_Y, '#625c4c', FONTESSA_SPAWN_FLOOR_Y, 'metal'),
  ]),
  ...FONTESSA_MARKET_STALLS.map(stall => ({
    ...solid(`market-drawn-stall-${stall.id}`, FONTESSA_MARKET_HOUSE_FACE, FONTESSA_MARKET_HOUSE_FACE + FONTESSA_MARKET_STALL_DEPTH,
      stall.minZ, stall.maxZ, FONTESSA_MARKET_STALL_HEIGHT, '#8e6950', 0, 'wood'), bulletPenetration: .4 })),
  ...Object.entries(FONTESSA_MARKET_PROPS).map(([id, p]) => ({
    ...solid(`market-drawn-${id}`, p.minX, p.maxX, p.minZ, p.maxZ, p.height, '#8e6950', 0,
      id === 'planter' || id === 'bench' ? 'stone' : 'wood'),
    ...(id === 'cart' || id === 'cartLoad' || id === 'display' ? { bulletPenetration: .45 } : {}),
  })),
  ...FONTESSA_MARKET_CITRUS.map(({ id, x, z }) => solid(`market-drawn-citrus-${id}`, x - FONTESSA_MARKET_CITRUS_RADIUS,
    x + FONTESSA_MARKET_CITRUS_RADIUS, z - FONTESSA_MARKET_CITRUS_RADIUS, z + FONTESSA_MARKET_CITRUS_RADIUS, FONTESSA_MARKET_CITRUS_HEIGHT, '#a96c4c')),
  ...FONTESSA_MARKET_BARRELS.map(({ id, x, z }) => ({ ...solid(`market-drawn-barrel-${id}`, x - FONTESSA_MARKET_BARREL_RADIUS,
    x + FONTESSA_MARKET_BARREL_RADIUS, z - FONTESSA_MARKET_BARREL_RADIUS, z + FONTESSA_MARKET_BARREL_RADIUS, FONTESSA_MARKET_BARREL_HEIGHT,
    '#9b784c', 0, 'wood'), bulletPenetration: .5 })),
  ...FONTESSA_MARKET_CORNER_POTS.map(({ id, x, z, radius, height }) =>
    solid(`market-drawn-pot-${id}`, x - radius, x + radius, z - radius, z + radius, height, '#a96c4c')),
  solid('garden-shed', -28.5, -23.5, -20, -16, 3.3, '#c9b58d'),
  solid('garden-planter-west', -35.2, -31, -12.5, -10.8, .88, '#c5b99b'),
  solid('garden-bench-west', -35.0, -31.2, -13.05, -12.6, .48, '#987c52', 0, 'wood'),
  solid('arrival-forecourt-planter', -11.9, -8.3, -31.15, -30.1, .68, '#c5b99b'),
  solid('arrival-forecourt-bench', -7.8, -5.6, -30.72, -30.18, .48, '#8d6c49', 0, 'wood'),
  solid('village-bin-inn', -15.5, -14.9, -27.62, -27.02, 1.05, '#536d65', 0, 'metal'),
  // The window sills are the canal wall through this stretch. The galleries open at both ends.
  solid('a-arcade-screen', FONTESSA_ARCADE.minX, FONTESSA_ARCADE.maxX, FONTESSA_ARCADE.back - FONTESSA_ARCADE.backDepth,
    FONTESSA_ARCADE.back, FONTESSA_ARCADE.top),
  solid('a-arcade-waterfront-sill', FONTESSA_ARCADE.minX, FONTESSA_ARCADE.maxX, FONTESSA_ARCADE.face,
    FONTESSA_ARCADE.face + FONTESSA_ARCADE.frontDepth, FONTESSA_ARCADE.sill, '#bca889', -2.5),
  ...FONTESSA_ARCADE_PIERS.map(([a, b], i) => solid(`a-arcade-pier-${i}`,
    a, b, FONTESSA_ARCADE.face, FONTESSA_ARCADE.face + FONTESSA_ARCADE.frontDepth, FONTESSA_ARCADE.top, '#c6b394', FONTESSA_ARCADE.sill)),
  ...FONTESSA_ARCADE_COLONNADE.piers.map(p => solid(`a-arcade-colonnade-pier-${p.id}`, p.minX, p.maxX, p.minZ, p.maxZ, p.height, '#cbb99b')),
  { ...FONTESSA_ARCADE_COLONNADE.westCaskPallet, surface: 'wood' as const, bulletPenetration: .36 },
  ...FONTESSA_ARCADE_END_ARCHES.flatMap(end => [
    solid(`a-arcade-end-${end.id}-south`, end.face, end.face + end.depth, end.wallFrom, end.from, end.top),
    solid(`a-arcade-end-${end.id}-north`, end.face, end.face + end.depth, end.to, end.wallTo, end.top),
  ]),
  ...FONTESSA_ARCADE_FURNITURE.map(p => ({ ...p, id: `a-arcade-${p.id}`, surface: 'wood' as const })),
  { ...solid('a-arcade-roof', FONTESSA_ARCADE.minX - .08, FONTESSA_ARCADE.maxX + .08,
    FONTESSA_ARCADE.face - .13, FONTESSA_ARCADE.back + .06, 3.87, '#b07454', FONTESSA_ARCADE.top), cutawayGroup: 'roof' },
  ...FONTESSA_HEAVEN_SOLIDS,
  ...FONTESSA_A_CRATES.map(crate => ({ ...crate, surface: 'wood' as const, bulletPenetration: .36 })),
  ...FONTESSA_STEPPED_CRATES.flatMap(cluster => [
    { ...solid(`crate-stepped-${cluster.id}-tall`, cluster.tall.minX, cluster.tall.maxX, cluster.tall.minZ, cluster.tall.maxZ, cluster.tall.height, '#9a7852', 0, 'wood'), bulletPenetration: .36 },
    { ...solid(`crate-stepped-${cluster.id}-step`, cluster.step.minX, cluster.step.maxX, cluster.step.minZ, cluster.step.maxZ, cluster.step.height, '#a8845b', 0, 'wood'), bulletPenetration: .36 },
  ]),
  { ...FONTESSA_A_CIVIC_PLANTER, surface: 'stone' as const },
  { id: 'a-quartiere-planter', ...FONTESSA_A_PLANTER, surface: 'stone', color: '#c1af92' },
  solid('civic-tower-west-party-wall', -34, FONTESSA_HEAVEN_CLOCK.minX,
    FONTESSA_HEAVEN_CLOCK.minZ + .06, FONTESSA_HEAVEN_CLOCK.maxZ - .06, 4.76, '#b8a98e'),
  { id: 'arrival-exchange-hall', ...FONTESSA_EXCHANGE, surface: 'stone', color: '#c9a183' },
  { id: 'mid-customs-booth-body', ...FONTESSA_CUSTOMS_BOOTH, surface: 'stone', color: '#b6a484' },
  { ...solid('mid-customs-booth-roof', FONTESSA_CUSTOMS_BOOTH.minX - .12, FONTESSA_CUSTOMS_BOOTH.maxX + .12,
    FONTESSA_CUSTOMS_BOOTH.minZ - .14, FONTESSA_CUSTOMS_BOOTH.maxZ + .14, 2.43, '#8a7a61', FONTESSA_CUSTOMS_BOOTH.height),
    cutawayGroup: 'roof' },
  solid('market-annex-podium', annex.minX, annex.maxX, annex.minZ, annex.maxZ, officeFloorY - .16, '#ba8068', 0, 'brick'),
  solid('market-annex-deck', annex.minX, annex.maxX, annex.minZ, annex.maxZ, officeFloorY, '#c9b597', officeFloorY - .16),
  solid('market-annex-stair-sill', stairArch.face, annex.minX, stairArch.from, stairArch.to, officeFloorY, '#c9b597'),
  solid('market-annex-wall-west-south', stairArch.face, annex.minX, annex.minZ, stairArch.from, annex.height, '#ba8068', 0, 'brick'),
  solid('market-annex-wall-west-north', stairArch.face, annex.minX, stairArch.to, annex.maxZ, annex.height, '#ba8068', 0, 'brick'),
  solid('market-annex-wall-south-backing', annex.minX, veranda.minX, annex.minZ, officePassage.minZ, annex.height, '#ba8068', officeFloorY, 'brick'),
  solid('market-annex-wall-north-backing', annex.minX, veranda.minX, officePassage.maxZ, annex.maxZ, annex.height, '#ba8068', officeFloorY, 'brick'),
  solid('market-annex-wall-south', veranda.minX, annex.maxX, annex.minZ, veranda.minZ, annex.height, '#ba8068', officeFloorY, 'brick'),
  solid('market-annex-wall-north', veranda.minX, annex.maxX, upperOffice.maxZ, annex.maxZ, annex.height, '#ba8068', officeFloorY, 'brick'),
  // Keep the office's independent side enclosed. The veranda bays look onto Market.
  solid('market-annex-wall-office-return', annex.maxX - annex.wall, annex.maxX, veranda.maxZ, upperOffice.maxZ, annex.height, '#ba8068', officeFloorY, 'brick'),
  ...[[veranda.minX, officeArch.from], [officeArch.to, annex.maxX - annex.wall]].map(([from, to], i) =>
    solid(`market-annex-wall-arch-jamb-${i}`, from, to, officeArch.face, upperOffice.minZ, annex.height, '#ba8068', officeFloorY, 'brick')),
  ...FONTESSA_OFFICE_PIERS.flatMap(({ x, z }, i) => [
    solid(`market-annex-pier-${i}`, x - .16, x + .16, z - .16, z + .16, officeFloorY + .88, '#c9b494', officeFloorY),
    solid(`market-annex-pier-cap-${i}`, x - .185, x + .185, z - .185, z + .185, officeFloorY + .99, '#d9c6a5', officeFloorY + .88),
    solid(`market-annex-post-${i}`, x - .084, x + .084, z - .084, z + .084, annex.height, '#775137', officeFloorY + .99, 'wood'),
  ]),
  ...FONTESSA_OFFICE_PIERS.slice(1).flatMap(({ z }, i) => {
    const from = FONTESSA_OFFICE_PIERS[i].z + .16, to = z - .16;
    const count = Math.ceil((to - from) / .16);
    const rail = (id: string, a: number, b: number, halfWidth: number, low: number, high: number) =>
      solid(`market-annex-rail-${i}-${id}`, verandaRailX - halfWidth, verandaRailX + halfWidth,
        a, b, officeFloorY + high, '#454e46', officeFloorY + low, 'metal');
    return [rail('bottom', from, to, .029, .14, .19), rail('top', from, to, .041, verandaRailHeight - .07, verandaRailHeight),
      ...Array.from({ length: count - 1 }, (_, j) => {
        const at = from + (to - from) * (j + 1) / count;
        return rail(`picket-${j}`, at - .014, at + .014, .015, .18, verandaRailHeight - .056);
      })];
  }),
  { id: 'market-annex-furniture-desk', ...FONTESSA_OFFICE_DESK, baseY: officeFloorY, color: '#8c6443', surface: 'wood' },
  // Sealed ground-level Mid-to-B service passage (replaced by the underground Chiavica storm sewer below).
  solid('market-annex-service-mid-seal', passage.minX, passage.minX + passage.wallDepth,
    passage.minZ, passage.maxZ, passage.top, '#c5b298'),
  solid('market-annex-service-market-seal', passage.maxX - passage.wallDepth, passage.maxX,
    passage.minZ, passage.maxZ, passage.top, '#c5b298'),
  solid('market-annex-service-north-infill', annex.maxX, passage.maxX,
    passage.maxZ - .29, passage.maxZ, passage.top, '#c5b298'),
  solid('market-annex-service-south-seal', passage.minX, passage.maxX,
    passage.minZ, passage.minZ + .3, passage.top, '#c5b298'),
  { ...solid('market-annex-service-passage-roof', passage.minX - .06, passage.maxX + .06,
    passage.minZ, passage.maxZ, passage.top + .2, '#a78365', passage.top), cutawayGroup: 'roof' },
  ...FONTESSA_SEWER_SOLIDS,
  solid('customs-forecourt-east-closure', annex.maxX, 17.08, 13.2, 13.56, 2.8, '#ba8068', 0, 'brick'),
  { ...solid('village-bin-market', 30.68, 31.28, 10, 10.6, 1.05, '#536d65', 0, 'metal') },
  { ...solid('market-annex-roof', annex.minX - .11, annex.maxX + .12, annex.minZ - .08,
    annex.maxZ + .08, annex.height + .22, '#a86c4e', annex.height), cutawayGroup: 'roof' },
  { id: 'b-screen', ...FONTESSA_MARKET_HOUSE, surface: 'stone', color: '#cfc4ae' },

  // Finish the edges as buildings and masonry, so the streets do not open into perimeter shortcuts.
  solid('civic-waterfront-house', FONTESSA_WEST_LANE.maxX + .1, -30.55, 3.2, 10.05, 5.65, '#cfb092'),
  solid('civic-west-terrace', -42.4, -34, 13, 28, 6.8, '#c7a182'),
  solid('civic-northwest-house', -40.8, -32.7, 34, 43.5, 7.6, '#ceae88'),
  solid('garden-bank-cottage', -34.8, -29.2, -9.5, -5.1, 4.5, '#d2b690'),
  solid('garden-lane-cottage', -35.25, -31.35, -22.2, -14.05, 5.05, '#c9a783'),
  solid('garden-east-wall', -15.5, -15.08, -24, -8, 1.6, '#c1b197'),
  // Sealed Mid-West residential courtyard walls enclosing apartments-south, mid-west-lower, mid-west-upper & arrival-mid-house.
  solid('mid-courtyard-east-wall', -2.42, -2.00, -12.00, -8.00, 3.60, '#c9b89c'),
  solid('mid-courtyard-south-east-wall', -4.92, -4.50, -20.50, -18.00, 3.60, '#c9b89c'),
  solid('mid-courtyard-south-west-wall', -15.08, -12.55, -20.92, -20.50, 3.60, '#c9b89c'),
  solid('mid-courtyard-southwest-return', -15.08, -14.66, -20.92, -18.00, 3.60, '#c9b89c'),
  solid('mid-courtyard-north-wall', -15.08, -7.50, -3.05, -2.63, 3.40, '#c9b89c'),
  solid('mid-courtyard-northwest-wall', -15.08, -14.66, -6.30, -2.63, 3.40, '#c9b89c'),
  solid('mid-courtyard-divider-wall', -10.00, -7.50, -12.14, -11.78, 2.35, '#c9b89c'),
  // Under the Sluice House the quay walls stop at its floor.
  solid('south-quay-west', -36.3, WATERSIDE_QUAY_OPENING.minX, -2.63, -2.2, 1.02, '#bca889', -2.5),
  solid('south-quay-sluice', WATERSIDE_QUAY_OPENING.minX, WATERSIDE_QUAY_OPENING.maxX, -2.63, -2.2, 0, '#bca889', -2.5),
  solid('south-quay-garden', WATERSIDE_QUAY_OPENING.maxX, -21, -2.63, -2.2, 1.02, '#bca889', -2.5),
  ...FONTESSA_QUAY_RAILS.flatMap(run => {
    const count = Math.round((run.to - run.from) / .39);
    const rail = (id: string, a: number, b: number, halfDepth: number, top: number, bottom: number) => {
      const near = run.face - halfDepth, far = run.face + halfDepth;
      return run.along === 'x'
        ? solid(id, a, b, near, far, top, '#536854', bottom, 'metal')
        : solid(id, near, far, a, b, top, '#536854', bottom, 'metal');
    };
    return [
      ...[.23, .52].map(y => rail(`quay-rail-core-${run.id}-${y}`, run.from, run.to, .026, run.base + y + .024, run.base + y - .024)),
      ...Array.from({ length: count + 1 }, (_, i) => {
        const along = run.from + (run.to - run.from) * i / count, radius = i % 5 === 0 ? .037 : .016;
        return rail(`quay-rail-core-${run.id}-post-${i}`, along - radius, along + radius, radius, run.base + .55, run.base - .01);
      }),
    ];
  }),
  solid('south-quay-mid', -16, -2.66, -2.63, -2.2, 1.02, '#bca889', -2.5),
  solid('north-quay-west', -36.3, WATERSIDE_QUAY_OPENING.minX, 2.8, 3.2, .98, '#bca889', -2.5),
  solid('north-quay-sluice', WATERSIDE_QUAY_OPENING.minX, WATERSIDE_QUAY_OPENING.maxX, 2.8, 3.2, 0, '#bca889', -2.5),
  solid('north-quay-garden', WATERSIDE_QUAY_OPENING.maxX, -21, 2.8, 3.2, .98, '#bca889', -2.5),
  solid('north-quay-mid', FONTESSA_ARCADE.maxX, -2.66, 2.8, 3.2, .98, '#bca889', -2.5),
  solid('mid-bridge-spring-north', -2.68, 2.67, 2.8, 3.18, 0, '#ac997c', -2.5),
  solid('mid-bridge-spring-south', -2.68, 2.67, -2.62, -2.2, 0, '#ac997c', -2.5),
  solid('bakery-culvert-north-wall', 1.8, FONTESSA_EXHIBITION_CANAL.maxX, 2.8, 3.05, 0, '#a99d81', -2.5),
  solid('bakery-culvert-south-wall', 1.8, FONTESSA_EXHIBITION_CANAL.maxX, -2.45, -2.2, 0, '#a99d81', -2.5),
  solid('bakery-culvert-ceiling', FONTESSA_BAKERY_CULVERT.minX, FONTESSA_BAKERY_CULVERT.maxX - bakeryCulvertWallDepth,
    FONTESSA_BAKERY_CULVERT.minZ, FONTESSA_BAKERY_CULVERT.maxZ, 0, '#aa9879', -.34),
  solid('mid-civic-return', -7.05, -4.58, 11.35, 17.13, 5.55, '#ccab89'),
  solid('mid-west-link-wall', -7.15, -6.95, 17, 22.5, 4.3, '#bea78b'),
  solid('market-east-bakery-annex', 35.8, 42.45, 3.15, 7.35, 6.75, '#ca987a'),
  solid('market-oven-alley-house', 33.52, 37.8, 6.8, 10.85, 4.85, '#d4b288'),
  solid('market-oven-alley-crates', 35.04, 36.15, 10.89, 11.65, .98, '#8b6c4e', 0, 'wood'),
  solid('market-oven-alley-bench', 30.46, 31, -3.9, -2.46, .5, '#88704f', 0, 'wood'),
  solid('oven-lane-portal-south-jamb', FONTESSA_OVEN_LANE_PORTAL.face,
    FONTESSA_OVEN_LANE_PORTAL.face + FONTESSA_OVEN_LANE_PORTAL.depth,
    FONTESSA_OVEN_LANE_PORTAL.from - .32, FONTESSA_OVEN_LANE_PORTAL.from, FONTESSA_OVEN_LANE_PORTAL.top),
  solid('oven-lane-portal-north-jamb', FONTESSA_OVEN_LANE_PORTAL.face,
    FONTESSA_OVEN_LANE_PORTAL.face + FONTESSA_OVEN_LANE_PORTAL.depth,
    FONTESSA_OVEN_LANE_PORTAL.to, FONTESSA_OVEN_LANE_PORTAL.to + .34, FONTESSA_OVEN_LANE_PORTAL.top),
  solid('market-south-east-house', 34.65, 42.45, -10, -2.55, 6.7, '#c9ae88'),
  { id: 'east-carriage-garage', ...FONTESSA_EAST_GARAGE, surface: 'stone' as const, color: '#c6a280' },
  { ...solid('east-carriage-garage-roof', FONTESSA_EAST_GARAGE.minX - .14, FONTESSA_EAST_GARAGE.maxX + .14,
    FONTESSA_EAST_GARAGE.minZ - .14, FONTESSA_EAST_GARAGE.maxZ + .14, FONTESSA_EAST_GARAGE.height + .22, '#a96c4c', FONTESSA_EAST_GARAGE.height),
    cutawayGroup: 'roof' as const },
  solid('market-northeast-house', 34.2, 42.45, 26, 36.5, 7.55, '#c7a488'),
  solid('arrival-market-inn', 29, 37, -30, -24, 4.8, '#ce9c79'),
  solid('arrival-east-residence', 29, 40, -49, -35, 7.1, '#c98f73'),
  solid('arrival-mid-house', -12.6, -4.5, -30.1, -20.5, 6.25, '#cf9b73'),
  solid('arrival-mid-house-wing', -16, -12.55, -27, -22, 4.1, '#d7b78f'),
  { id: 'arrival-delivery-house', ...FONTESSA_DELIVERY_HOUSE, height: 5.06, color: '#c99b76', surface: 'stone' },
  solid('east-approach-house', 5, 13, -22, -11, 6.2, '#d6a662'),
  solid('civic-annex-north', -16, -7, 11.35, 22, 7, '#d4c3a3'),
  solid('civic-annex-upper', -15.6, -4.43, 22.12, 26.65, 5.52, '#bd9672'),
  solid('delivery-yard-store-back', 23, 28, -18.4, -18, 3.5, '#cbbb9a'),
  ...[23.2, 27.8].flatMap((x, i) => [-22.8, -18.5].map((z, j) =>
    solid(`delivery-yard-store-post-${i}-${j}`, x - .14, x + .14, z - .14, z + .14, 3.3, '#816247', 0, 'wood'))),
  { ...solid('delivery-yard-store-roof', 22.8, 28.2, -23.2, -17.8, 3.5, '#b57551', 3.3), cutawayGroup: 'roof' },
  solid('delivery-handcart-body', 19, 21.2, -22.5, -20.8, 1.1, '#96714b', .5, 'wood'),
  ...[-1, 1].map(side => solid(`expanded-boundary-${side}`, side < 0 ? -42.5 : 42,
    side < 0 ? -42 : 42.5, -58, 44.5, 1.4)),
  ...FONTESSA_NORTH_LANES.flatMap(lane => {
    const [a, b] = lane.id === 'civic' ? [-34, -7] : [7, 34];
    return [
      solid(`port-quay-${lane.id}-west`, a, lane.minX, 44, 44.4, .85),
      solid(`port-quay-${lane.id}-east`, lane.maxX, b, 44, 44.4, .85),
      ...[lane.minX, lane.maxX].map((x, i) => solid(`north-lane-${lane.id}-gate-pier-${i}`,
        x - .29, x + .29, 43.84, 44.5, 2.6, '#b9a98b')),
      ...Array.from({ length: 19 }, (_, i) => {
        const x = lane.minX + .25 + i * (lane.maxX - lane.minX - .5) / 18;
        return solid(`north-lane-${lane.id}-gate-picket-${i}`, x - .024, x + .024, 44.13, 44.20,
          2.25 - Math.abs(i - 9) * .022, '#526354', .13, 'metal');
      }),
      ...[.48, 1.7].map((y, i) => solid(`north-lane-${lane.id}-gate-crossbar-${i}`,
        lane.minX, lane.maxX, 44.095, 44.23, y + .038, '#526354', y - .038, 'metal')),
    ];
  }),
  solid('expanded-south-boundary', -42, 42, -58.5, -58, 1.4),
  ...FONTESSA_OVEN_LANE_BRIDGE_RAIL_X.flatMap((x, side) => [
    solid(`oven-lane-bridge-rail-${side}`, x - .045, x + .045, -2.2, 2.8, 1.35, '#536854', 1.27, 'metal'),
    ...FONTESSA_OVEN_LANE_BRIDGE_BALUSTER_Z.map((z, i) =>
      solid(`oven-lane-bridge-baluster-${side}-${i}`, x - .035, x + .035, z - .035, z + .035, 1.28, '#536854', .18, 'metal')),
  ]),
  ...FONTESSA_OVEN_LANE_BRIDGE_CHEEKS.map(({ id, x, z }) =>
    solid(`oven-lane-bridge-quay-cheek-${id}`, x - .21, x + .21, z - .12, z + .12, .36, '#bca98b')),
];

const replaced = new Set([
  'apartments-north', 'customs-warehouse-east', 'freight-office-east', 'b-canal-house', 'east-container', 'b-sottoportego',
  'b-logs', 'b-car', 'b-coffins', 'b-market-west-house', 'b-screen', 'west-lane-dogleg', 'west-staging-cover', 'east-staging-cover',
  'b-apartments-parapet', 'b-apartments-column-s', 'b-apartments-column-n', 'b-apartments-north-rail', 'market-residential-wing', 'west-outer-gate', 'east-outer-gate', 'east-lane-dogleg',
  'canal-crossing-0--1', 'canal-crossing-0-1', 'village-tree-civic',
  'loading-office', 'pump-house', 'village-tree-arrival', 'mid-approach-screen', 'restaurant-menu-stand',
  'village-bin-market', 'village-bin-bakery', 'village-bin-inn', 'mid-window-side-1', 'west-container', 'a-generator', 'a-pit-revetment', 'port-quay--1', 'port-quay-1',
]);
/** Movement-only interior exclusion volumes keeping players, bots, and nav nodes out of the sealed courtyard. */
export const FONTESSA_MID_COURTYARD_EXCLUSION_SOLIDS: readonly LiveSolid[] = [
  solid('mid-courtyard-inaccessible-main', -14.70, -2.40, -18.00, -3.02, 3.40, '#b8aa8f'),
  solid('mid-courtyard-inaccessible-south', -14.70, -4.90, -20.50, -17.95, 3.40, '#b8aa8f'),
];
const fontessaCoveredFloors = [FONTESSA_BAKERY];
export function keepFontessaExpansionSolid(w: LiveSolid): boolean {
  if (replaced.has(w.id) || w.id.startsWith('restaurant-') || w.id.startsWith('spawn-bench-') && w.minZ < 0) return false;
  if (/^(west|east)-wall-|^south-wall-/.test(w.id)) return false;
  if (/^mid-window-(side-door|side-passage|passage-|civic-)/.test(w.id)) return false;
  if (w.id.startsWith('bridge-')) return false;
  if (w.id.startsWith('canal-') && !w.id.startsWith('canal-crossing-')) return false;
  // A crossing whose span lies under a covered floor is floor now; its parapets would stand inside the room.
  if (w.id.startsWith('canal-crossing-') && fontessaCoveredFloors.some(f => w.minX < f.maxX && w.maxX > f.minX && w.minZ < f.maxZ && w.maxZ > f.minZ)) return false;
  if (/^market-(stall|canopy|post)-/.test(w.id)) return false;
  return true;
}

export interface FontessaGroundFinish extends LiveGroundRect { id: string; kind: LiveSurface; color: string }
function subtractGroundRect(rect: LiveGroundRect, cut: LiveGroundRect): LiveGroundRect[] {
  const minX = Math.max(rect.minX, cut.minX), maxX = Math.min(rect.maxX, cut.maxX);
  const minZ = Math.max(rect.minZ, cut.minZ), maxZ = Math.min(rect.maxZ, cut.maxZ);
  if (minX >= maxX || minZ >= maxZ) return [rect];
  return [
    { ...rect, maxX: minX }, { ...rect, minX: maxX },
    { ...rect, minX, maxX, maxZ: minZ }, { ...rect, minX, maxX, minZ: maxZ },
  ].filter(part => part.maxX - part.minX > .001 && part.maxZ - part.minZ > .001);
}
export const FONTESSA_GROUND_FINISHES: FontessaGroundFinish[] = [
  { id: 'north-cobbled-lane', minX: -35, maxX: 35, minZ: 34, maxZ: 40, kind: 'paving', color: '#b9ad92' },
  ...FONTESSA_NORTH_LANES.map(lane => ({ ...lane, id: `north-${lane.id}-street`, kind: 'paving' as const, color: '#b9ad92' })),
  { id: 'a-rear-alley-setts', minX: -30.5, maxX: -22.8, minZ: 5.6, maxZ: 9.55, kind: 'paving', color: '#b0a58b' },
  { id: 'a-backsite-alley-setts', minX: -37.5, maxX: -32, minZ: 10.08, maxZ: 12.84, kind: 'paving', color: '#ad9e88' },
  { id: 'a-backsite-passage-setts', minX: -33.35, maxX: -25.35, minZ: 10.06, maxZ: 11.7, kind: 'paving', color: '#a99c86' },
  { id: 'a-open-court-setts', minX: -25.36, maxX: -17.95, minZ: 15.28, maxZ: 25.1, kind: 'paving', color: '#b9ad95' },
  { id: 'civic-cobbled-lane', minX: -18, maxX: -5, minZ: 12, maxZ: 34, kind: 'paving', color: '#b7ab90' },
  { id: 'market-cobbled-lane', minX: 16.5, maxX: 33.5, minZ: 13.4, maxZ: 34, kind: 'paving', color: '#b4a88e' },
  { id: 'arrival-east-lawn', minX: 16, maxX: 40, minZ: -56, maxZ: -30, kind: 'meadow', color: '#7f8b62' },
  { id: 'exchange-west-setts', minX: -4.48, maxX: FONTESSA_EXCHANGE.minX, minZ: -36.4, maxZ: -26.12, kind: 'paving', color: '#b3a68d' },
  { id: 'exchange-east-setts', minX: FONTESSA_EXCHANGE.maxX, maxX: 10.8, minZ: -36.4, maxZ: -24.8, kind: 'paving', color: '#b7a891' },
  { id: 'mid-cobbled-street', minX: -2.45, maxX: 2.31, minZ: -26.28, maxZ: 16, kind: 'paving', color: '#a6a18e' },
  { id: 'mid-courtyard-flagstone-main', minX: -14.66, maxX: -2.42, minZ: -18.0, maxZ: -3.05, kind: 'paving', color: '#b7ab91' },
  { id: 'mid-courtyard-flagstone-south', minX: -14.66, maxX: -4.92, minZ: -20.5, maxZ: -18.0, kind: 'paving', color: '#b7ab91' },
  { id: 'arcade-covered-walk', minX: FONTESSA_ARCADE.minX, maxX: FONTESSA_ARCADE.maxX,
    minZ: FONTESSA_ARCADE.face + FONTESSA_ARCADE.frontDepth, maxZ: FONTESSA_ARCADE.back - FONTESSA_ARCADE.backDepth,
    kind: 'stone', color: '#b8aa8f' },
  { id: 'customs-market-court', minX: annex.maxX, maxX: 17.08, minZ: 16.4, maxZ: 24.8,
    kind: 'paving', color: '#b5a990' },
  { id: 'customs-mid-forecourt', minX: annex.minX, maxX: annex.maxX, minZ: 13.56, maxZ: annex.minZ,
    kind: 'paving', color: '#b7aa91' },
  { ...FONTESSA_GARDEN, id: 'garden-grass', kind: 'meadow', color: '#77855c' },
  { id: 'garden-west-promenade', minX: -41.9, maxX: -35.6, minZ: -33.2, maxZ: -6.7, kind: 'paving', color: '#b5a589' },
  { id: 'arrival-garden-west-landing', minX: -20.4, maxX: -17.5, minZ: -49.5, maxZ: -41.4, kind: 'paving', color: '#b6a78b' },
  { id: 'garden-pergola-walk', minX: GARDEN_PERGOLA.westX - .5, maxX: -15.5, minZ: GARDEN_PERGOLA.z[0] - 1.1, maxZ: GARDEN_PERGOLA.z[4] + 1.1, kind: 'paving', color: '#b7a27e' },
  { id: 'garden-gate-setts', minX: -20.4, maxX: -15.9, minZ: -41.4, maxZ: -30.5, kind: 'paving', color: '#b6a78b' },
  { id: 'west-quayside-cobbles', minX: -38.4, maxX: -16, minZ: 3.25, maxZ: 9.8, kind: 'paving', color: '#b9a98c' },
  { id: 'east-residential-lane', minX: 30.35, maxX: 41.8, minZ: -24, maxZ: 34, kind: 'paving', color: '#b0a28a' },
  { id: 'delivery-yard-gravel', minX: 15, maxX: 30, minZ: -29, maxZ: -10, kind: 'gravel', color: '#b8a380' },
  { id: 'west-basin-passage-paving', ...FONTESSA_WEST_LANE, kind: 'paving', color: '#b5a589' },
  { id: 'arrival-shop-paving', minX: -21, maxX: 21, minZ: -51.3, maxZ: -39.45, kind: 'paving', color: '#b9ad94' },
  { id: 'arrival-west-forecourt-paving', minX: -16.4, maxX: -4.48, minZ: -39.45, maxZ: -30.1, kind: 'paving', color: '#b7aa90' },
  { id: 'arrival-mid-approach-cobbles', minX: -3.2, maxX: 3.2, minZ: -31, maxZ: -28, kind: 'paving', color: '#bcaf96' },
  { id: 'guild-lane-cobbles', minX: -20.2, maxX: -12.6, minZ: -30.5, maxZ: -21.4, kind: 'paving', color: '#b5a78d' },
  { id: 'delivery-lane-cobbles', minX: 14.4, maxX: 19.4, minZ: -30.6, maxZ: -10.5, kind: 'paving', color: '#b3a48f' },
  { id: 'bakery-front-lane', minX: 13.7, maxX: 28.3, minZ: -14, maxZ: -8.35, kind: 'paving', color: '#bca98d' },
  ...[mainHall, ovenWing, service, bakeryPantry, bakeryEntry].flatMap((rect, i) =>
    subtractGroundRect(rect, FONTESSA_BAKERY_CULVERT).map((part, j) => ({
      id: `bakery-hall-floor-${i}-${j}`, ...part, kind: 'stone' as const, color: '#cabc9e',
    }))),
  { id: 'bakery-culvert-floor', ...FONTESSA_BAKERY_CULVERT, kind: 'stone', color: '#cabc9e' },
  ...FONTESSA_WATERSIDE_FLOORS.map(floor => ({ ...floor, kind: 'paving' as const, color: floor.id.endsWith('floor') ? '#c6a985' : '#b7a27e' })),
  { id: 'a-courtyard-stone', minX: -34, maxX: -13, minZ: 12, maxZ: 33, kind: 'stone', color: '#c2b69b' },
];
