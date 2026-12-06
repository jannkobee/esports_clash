import type { LiveDestructibleSpec, LiveSolid } from './fpsLiveMapTypes.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { GroundPatch, LiveGroundRect } from './fpsLiveTerrain.ts';

/**
 * Exhibition Mid-to-B underground storm sewer ("Chiavica") and Forno / Piazza murder hole.
 * Kept modular behind the map definition/runtime contract so Exhibition can promote cleanly
 * to official matches without simulation hacks.
 */
export const FONTESSA_SEWER_Y = -2.20;
export const FONTESSA_SEWER_CEILING_Y = -.22;

export const FONTESSA_SEWER_SHAFTS = {
  mid: { minX: 1.4, maxX: 4.8, minZ: 14.0, maxZ: 15.6, steps: 10 },
  market: { minX: 15.4, maxX: 18.8, minZ: 16.4, maxZ: 18.0, steps: 10 },
} as const;

export const FONTESSA_SEWER_CHAMBERS = {
  west: { minX: 4.8, maxX: 10.4, minZ: 13.9, maxZ: 15.7 },
  bend: { minX: 7.8, maxX: 10.4, minZ: 13.9, maxZ: 18.1 },
  east: { minX: 7.8, maxX: 15.4, minZ: 16.3, maxZ: 18.1 },
} as const;

export const FONTESSA_SEWER_CUT_HOLES: readonly LiveGroundRect[] = [
  { minX: FONTESSA_SEWER_SHAFTS.mid.minX, maxX: FONTESSA_SEWER_SHAFTS.mid.maxX,
    minZ: FONTESSA_SEWER_SHAFTS.mid.minZ, maxZ: FONTESSA_SEWER_SHAFTS.mid.maxZ },
  { minX: FONTESSA_SEWER_SHAFTS.market.minX, maxX: FONTESSA_SEWER_SHAFTS.market.maxX,
    minZ: FONTESSA_SEWER_SHAFTS.market.minZ, maxZ: FONTESSA_SEWER_SHAFTS.market.maxZ },
];

export const FONTESSA_SEWER_FOOTPRINT: readonly LiveGroundRect[] = [
  { minX: 4.1, maxX: 10.6, minZ: 13.8, maxZ: 15.8 },
  { minX: 7.6, maxX: 10.6, minZ: 13.8, maxZ: 18.2 },
  { minX: 7.6, maxX: 16.1, minZ: 16.2, maxZ: 18.2 },
];

export const FONTESSA_SEWER_TERRACE_BOUNDS: readonly LiveGroundRect[] = [
  { minX: 1.0, maxX: 19.2, minZ: 13.4, maxZ: 18.6 },
];

const midShaft = FONTESSA_SEWER_SHAFTS.mid;
const marketShaft = FONTESSA_SEWER_SHAFTS.market;
const { west, bend, east } = FONTESSA_SEWER_CHAMBERS;

export const FONTESSA_SEWER_PATCHES: GroundPatch[] = [
  // Mid manhole stepped descent (street <-> canal): 10 smooth 0.22 m treads descending east into the sewer.
  ...Array.from({ length: midShaft.steps }, (_, i) => {
    const run = (midShaft.maxX - midShaft.minX) / midShaft.steps;
    return {
      id: `sewer-mid-stair-${i}`,
      minX: midShaft.minX + i * run,
      maxX: midShaft.minX + (i + 1) * run,
      minZ: midShaft.minZ,
      maxZ: midShaft.maxZ,
      height: FONTESSA_SEWER_Y * (i + 1) / midShaft.steps,
      belowGrade: true,
      canal: true,
      stair: true,
      solidBaseY: FONTESSA_SEWER_Y - .35,
      solidColor: '#8d8776',
      surface: 'stone' as const,
    };
  }),
  // B Market manhole stepped ascent (canal <-> street): 10 smooth 0.22 m treads ascending east out to B Market.
  ...Array.from({ length: marketShaft.steps }, (_, i) => {
    const run = (marketShaft.maxX - marketShaft.minX) / marketShaft.steps;
    return {
      id: `sewer-market-stair-${i}`,
      minX: marketShaft.minX + i * run,
      maxX: marketShaft.minX + (i + 1) * run,
      minZ: marketShaft.minZ,
      maxZ: marketShaft.maxZ,
      height: FONTESSA_SEWER_Y * (marketShaft.steps - 1 - i) / marketShaft.steps,
      belowGrade: true,
      canal: true,
      stair: true,
      solidBaseY: FONTESSA_SEWER_Y - .35,
      solidColor: '#8d8776',
      surface: 'stone' as const,
    };
  }),
  // Underground tunnel floor slabs (canal layer only — leaves street & Public Services above intact at y = 0).
  { id: 'sewer-floor-west', ...west, height: FONTESSA_SEWER_Y, canal: true, layer: 'canal',
    solidBaseY: FONTESSA_SEWER_Y - .35, solidColor: '#78776b', surface: 'stone' },
  { id: 'sewer-floor-bend', ...bend, height: FONTESSA_SEWER_Y, canal: true, layer: 'canal',
    solidBaseY: FONTESSA_SEWER_Y - .35, solidColor: '#727368', surface: 'stone' },
  { id: 'sewer-floor-east', ...east, height: FONTESSA_SEWER_Y, canal: true, layer: 'canal',
    solidBaseY: FONTESSA_SEWER_Y - .35, solidColor: '#78776b', surface: 'stone' },
];

const wall = (id: string, minX: number, maxX: number, minZ: number, maxZ: number,
  height: number, baseY: number, color = '#7e7667', surface: LiveSolid['surface'] = 'brick'): LiveSolid => ({
  id, minX, maxX, minZ, maxZ, height, baseY, color, surface,
});

export const FONTESSA_SEWER_SOLIDS: LiveSolid[] = [
  // Subterranean tunnel enclosure walls (strictly below y = 0 so street actors above never collide).
  wall('sewer-wall-west-south', 4.6, 10.65, 13.62, west.minZ, -.08, FONTESSA_SEWER_Y - .2),
  wall('sewer-wall-west-north', 4.6, bend.minX, west.maxZ, 16.05, -.08, FONTESSA_SEWER_Y - .2),
  wall('sewer-wall-bend-east', bend.maxX, 10.68, 13.62, east.minZ, -.08, FONTESSA_SEWER_Y - .2),
  wall('sewer-wall-bend-west', 7.52, bend.minX, west.maxZ, 18.38, -.08, FONTESSA_SEWER_Y - .2),
  wall('sewer-wall-east-south', bend.maxX, 15.55, 16.02, east.minZ, -.08, FONTESSA_SEWER_Y - .2),
  wall('sewer-wall-east-north', 7.52, 15.55, east.maxZ, 18.38, -.08, FONTESSA_SEWER_Y - .2),
  // Tunnel ceiling slab separating underground sewer from street / Public Services above.
  { ...wall('sewer-ceiling-west', 5.10, 10.55, 13.75, 15.85, 0, FONTESSA_SEWER_CEILING_Y, '#8b8373', 'stone'),
    cutawayGroup: 'ceiling' },
  { ...wall('sewer-ceiling-bend', 7.65, 10.55, 15.65, 18.25, 0, FONTESSA_SEWER_CEILING_Y, '#8b8373', 'stone'),
    cutawayGroup: 'ceiling' },
  { ...wall('sewer-ceiling-east', 10.35, 15.10, 16.15, 18.25, 0, FONTESSA_SEWER_CEILING_Y, '#8b8373', 'stone'),
    cutawayGroup: 'ceiling' },
  // Mid manhole pit retaining cheeks & low stone safety curbs on north/south flanks (west entry stays wide open).
  wall('sewer-mid-cheek-south', midShaft.minX - .14, midShaft.maxX + .14, midShaft.minZ - .24, midShaft.minZ, .62, FONTESSA_SEWER_Y - .2, '#a79a82', 'stone'),
  wall('sewer-mid-cheek-north', midShaft.minX - .14, midShaft.maxX + .14, midShaft.maxZ, midShaft.maxZ + .24, .62, FONTESSA_SEWER_Y - .2, '#a79a82', 'stone'),
  // B Market manhole pit retaining cheeks & low stone safety curbs on north/south flanks (east exit stays wide open).
  wall('sewer-market-cheek-south', marketShaft.minX - .14, marketShaft.maxX + .14, marketShaft.minZ - .24, marketShaft.minZ, .62, FONTESSA_SEWER_Y - .2, '#a79a82', 'stone'),
  wall('sewer-market-cheek-north', marketShaft.minX - .14, marketShaft.maxX + .14, marketShaft.maxZ, marketShaft.maxZ + .24, .62, FONTESSA_SEWER_Y - .2, '#a79a82', 'stone'),
];

const midZ = (midShaft.minZ + midShaft.maxZ) / 2;
const marketZ = (marketShaft.minZ + marketShaft.maxZ) / 2;

export const FONTESSA_SEWER_NAV_RUNS: FpsPoint[][] = [
  // Street descent into Mid manhole shaft -> connector to canal level -> dog-leg tunnel -> connector to street -> B Market exit.
  [
    { x: 0, z: 14 },
    { x: .8, z: midZ },
    { x: 1.2, z: midZ },
    { x: 2.4, z: midZ },
    { x: 3.6, z: midZ },
    { x: 4.62, z: midZ },
    { x: 4.62, z: midZ, level: 'canal' },
    { x: 6.4, z: midZ, level: 'canal' },
    { x: 9.0, z: midZ, level: 'canal' },
    { x: 9.0, z: marketZ, level: 'canal' },
    { x: 12.2, z: marketZ, level: 'canal' },
    { x: 15.58, z: marketZ, level: 'canal' },
    { x: 15.58, z: marketZ },
    { x: 16.6, z: marketZ },
    { x: 17.8, z: marketZ },
    { x: 19.0, z: marketZ },
    { x: 20, z: 18 },
  ],
];

/**
 * Mirage-style Forno / Piazza murder hole replacing the old walk-through Mid bakery door.
 * The sill (0..1.08 m) blocks walking, while the destructible shutter (1.09..2.11 m) starts intact
 * each round and shatters with a loud audible reveal when shot, knifed, or blasted by an HE.
 */
export const FONTESSA_FORNO_MURDER_HOLE = {
  id: 'forno-murder-hole-panel',
  face: 2.65,
  depth: .35,
  minZ: 10.65,
  maxZ: 11.85,
  sill: 1.08,
  top: 2.12,
  hp: 20,
  callout: 'Forno / Piazza',
} as const;

export const FONTESSA_FORNO_DESTRUCTIBLE: LiveDestructibleSpec = {
  id: FONTESSA_FORNO_MURDER_HOLE.id,
  name: 'Forno / Piazza shutter',
  hp: FONTESSA_FORNO_MURDER_HOLE.hp,
  material: 'wood',
  callout: FONTESSA_FORNO_MURDER_HOLE.callout,
  soundRadius: 28,
  solid: {
    id: FONTESSA_FORNO_MURDER_HOLE.id,
    minX: FONTESSA_FORNO_MURDER_HOLE.face + .09,
    maxX: FONTESSA_FORNO_MURDER_HOLE.face + FONTESSA_FORNO_MURDER_HOLE.depth - .09,
    minZ: FONTESSA_FORNO_MURDER_HOLE.minZ + .02,
    maxZ: FONTESSA_FORNO_MURDER_HOLE.maxZ - .02,
    baseY: FONTESSA_FORNO_MURDER_HOLE.sill + .01,
    height: FONTESSA_FORNO_MURDER_HOLE.top - .01,
    color: '#7c5b40',
    surface: 'wood',
    bulletPenetration: .45,
  },
};
