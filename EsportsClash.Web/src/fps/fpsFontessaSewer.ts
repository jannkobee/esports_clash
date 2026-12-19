import type { LiveDestructibleSpec, LiveSolid } from './fpsLiveMapTypes.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { GroundPatch, LiveGroundRect } from './fpsLiveTerrain.ts';

/**
 * Exhibition Mid-to-B underground storm sewer ("Chiavica") and Forno / Piazza murder hole.
 * Kept modular behind the map definition/runtime contract so Exhibition can promote cleanly
 * to official matches without simulation hacks.
 *
 * Rebuilt 2026-12-11 (owner): 3 m clear tunnels and shafts, a brick barrel vault in each straight run, a flat
 * ribbed chamber at the bend with a valve-room cubby, and collision cut from the same curves the scenery draws.
 */
export const FONTESSA_SEWER_Y = -2.45;
/** Underside of the street slab: the vault crown and the bend chamber's flat ceiling. */
export const FONTESSA_SEWER_CEILING_Y = -.24;
/** Barrel vault of the straight runs: springs from the side walls, rises to the ceiling. */
export const FONTESSA_SEWER_VAULT = { springY: -.85, rise: .61 } as const;
const WALL = .25;

export const FONTESSA_SEWER_SHAFTS = {
  mid: { minX: 1.4, maxX: 4.8, minZ: 13.6, maxZ: 16.6, steps: 11, parapet: .68 },
  // The B piazza pit has a waist-high masonry parapet with newels at its street end (owner, 2026-12-19).
  market: { minX: 15.4, maxX: 18.8, minZ: 16.1, maxZ: 19.1, steps: 11, parapet: .98, newel: 1.18 },
} as const;

/** West and east runs are vaulted along x; the bend is a flat-ceiled chamber; the cubby opens off the bend. */
export const FONTESSA_SEWER_CHAMBERS = {
  west: { minX: 4.8, maxX: 7.6, minZ: 13.6, maxZ: 16.6 },
  bend: { minX: 7.6, maxX: 10.6, minZ: 13.6, maxZ: 19.1 },
  east: { minX: 10.6, maxX: 15.4, minZ: 16.1, maxZ: 19.1 },
  cubby: { minX: 10.6, maxX: 11.9, minZ: 13.9, maxZ: 15.7 },
} as const;

/** The valve station in the cubby: a cast-iron pump on a stone plinth, with its hand wheel facing the bend. */
export const FONTESSA_SEWER_PUMP = { minX: 11.27, maxX: 11.85, minZ: 14.52, maxZ: 15.08, height: 1.02 } as const;

/** Transverse brick ribs (on wall pilasters) along each vaulted run, x positions. */
export const FONTESSA_SEWER_RIBS = { west: [6.2], east: [12.2, 13.8] } as const;
const PILASTER = { depth: .12, width: .3 } as const;
/** Two stone beams under the bend chamber's flat ceiling, running north-south onto the end walls. */
export const FONTESSA_SEWER_BEND_BEAMS = [8.56, 9.64].map(x => ({ minX: x - .11, maxX: x + .11 }));

export const FONTESSA_SEWER_CUT_HOLES: readonly LiveGroundRect[] = [
  { minX: FONTESSA_SEWER_SHAFTS.mid.minX, maxX: FONTESSA_SEWER_SHAFTS.mid.maxX,
    minZ: FONTESSA_SEWER_SHAFTS.mid.minZ, maxZ: FONTESSA_SEWER_SHAFTS.mid.maxZ },
  { minX: FONTESSA_SEWER_SHAFTS.market.minX, maxX: FONTESSA_SEWER_SHAFTS.market.maxX,
    minZ: FONTESSA_SEWER_SHAFTS.market.minZ, maxZ: FONTESSA_SEWER_SHAFTS.market.maxZ },
];

export const FONTESSA_SEWER_FOOTPRINT: readonly LiveGroundRect[] = [
  { minX: 4.1, maxX: 7.8, minZ: 13.4, maxZ: 16.8 },
  { minX: 7.4, maxX: 10.8, minZ: 13.4, maxZ: 19.3 },
  { minX: 10.4, maxX: 16.1, minZ: 15.9, maxZ: 19.3 },
  { minX: 10.4, maxX: 12.1, minZ: 13.7, maxZ: 15.9 },
];

export const FONTESSA_SEWER_TERRACE_BOUNDS: readonly LiveGroundRect[] = [
  { minX: 1.0, maxX: 19.2, minZ: 13.2, maxZ: 19.6 },
];

const midShaft = FONTESSA_SEWER_SHAFTS.mid;
const marketShaft = FONTESSA_SEWER_SHAFTS.market;
const { west, bend, east, cubby } = FONTESSA_SEWER_CHAMBERS;

const floor = (id: string, rect: LiveGroundRect, solidColor: string): GroundPatch => ({
  id, ...rect, height: FONTESSA_SEWER_Y, canal: true, layer: 'canal',
  solidBaseY: FONTESSA_SEWER_Y - .35, solidColor, surface: 'stone',
});

export const FONTESSA_SEWER_PATCHES: GroundPatch[] = [
  // Mid manhole stepped descent (street <-> canal): 11 treads of 0.22 m descending east into the sewer.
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
  // B Market manhole stepped ascent (canal <-> street): 11 treads of 0.22 m ascending east out to B Market; the first
  // tread is level with the tunnel floor, mirroring the Mid stair, so the climb keeps head room under the vault mouth.
  ...Array.from({ length: marketShaft.steps }, (_, i) => {
    const run = (marketShaft.maxX - marketShaft.minX) / marketShaft.steps;
    return {
      id: `sewer-market-stair-${i}`,
      minX: marketShaft.minX + i * run,
      maxX: marketShaft.minX + (i + 1) * run,
      minZ: marketShaft.minZ,
      maxZ: marketShaft.maxZ,
      height: FONTESSA_SEWER_Y * (marketShaft.steps - i) / marketShaft.steps,
      belowGrade: true,
      canal: true,
      stair: true,
      solidBaseY: FONTESSA_SEWER_Y - .35,
      solidColor: '#8d8776',
      surface: 'stone' as const,
    };
  }),
  // Underground floor slabs (canal layer only: street and Public Services above stay intact at y = 0).
  floor('sewer-floor-west', west, '#78776b'),
  floor('sewer-floor-bend', bend, '#727368'),
  floor('sewer-floor-east', east, '#78776b'),
  floor('sewer-floor-cubby', cubby, '#6d6c62'),
];

const wall = (id: string, minX: number, maxX: number, minZ: number, maxZ: number,
  height: number, baseY: number, color = '#7e7667', surface: LiveSolid['surface'] = 'brick'): LiveSolid => ({
  id, minX, maxX, minZ, maxZ, height, baseY, color, surface,
});
const DEEP = FONTESSA_SEWER_Y - .2, TOP = 0;

/**
 * Collision for a barrel vault drawn with `addArchedWall` (span across z, run along x from faceA to faceB): thin
 * slices whose undersides follow the same circle up to street grade. The viewer skips `sewer-vault-fill-` slices;
 * the scenery draws the vault. The 0.105 m overhang covers the voussoir rings on both end faces.
 */
function vaultFill(id: string, from: number, to: number, faceA: number, faceB: number): LiveSolid[] {
  const { springY, rise } = FONTESSA_SEWER_VAULT, slices = 24;
  const half = (to - from) / 2, radius = (half * half + rise * rise) / (2 * rise);
  return Array.from({ length: slices }, (_, i) => {
    const a = from + (to - from) * i / slices, b = a + (to - from) / slices;
    const offset = (a + b - from - to) / 2;
    const base = springY + rise - radius + Math.sqrt(radius * radius - offset * offset);
    return wall(`sewer-vault-fill-${id}-${i}`, faceA - .105, faceB + .105, a, b, 0, base, '#8b735f');
  });
}
const pilasters = (id: string, xs: readonly number[], minZ: number, maxZ: number): LiveSolid[] => xs.flatMap((x, i) => [
  wall(`sewer-pilaster-${id}-${i}-s`, x - PILASTER.width / 2, x + PILASTER.width / 2, minZ, minZ + PILASTER.depth,
    FONTESSA_SEWER_VAULT.springY, FONTESSA_SEWER_Y, '#8a7a64', 'stone'),
  wall(`sewer-pilaster-${id}-${i}-n`, x - PILASTER.width / 2, x + PILASTER.width / 2, maxZ - PILASTER.depth, maxZ,
    FONTESSA_SEWER_VAULT.springY, FONTESSA_SEWER_Y, '#8a7a64', 'stone'),
]);

export const FONTESSA_SEWER_SOLIDS: LiveSolid[] = [
  // Tunnel enclosure walls (strictly below street grade, so street actors above never collide).
  wall('sewer-wall-south', west.minX - WALL, bend.maxX + WALL, west.minZ - WALL, west.minZ, TOP, DEEP),
  wall('sewer-wall-west-north', west.minX - WALL, bend.minX, west.maxZ, west.maxZ + WALL, TOP, DEEP),
  wall('sewer-wall-bend-west', bend.minX - WALL, bend.minX, west.maxZ, bend.maxZ + WALL, TOP, DEEP),
  wall('sewer-wall-north', bend.minX - WALL, east.maxX + WALL, east.maxZ, east.maxZ + WALL, TOP, DEEP),
  wall('sewer-wall-east-south', bend.maxX, east.maxX + WALL, east.minZ - WALL, east.minZ, TOP, DEEP),
  wall('sewer-wall-cubby-south', bend.maxX, cubby.maxX + WALL, west.minZ - WALL, cubby.minZ, TOP, DEEP),
  wall('sewer-wall-cubby-north', bend.maxX, cubby.maxX + WALL, cubby.maxZ, east.minZ, TOP, DEEP),
  wall('sewer-wall-cubby-back', cubby.maxX, cubby.maxX + WALL, cubby.minZ - WALL, cubby.maxZ + WALL, TOP, DEEP),
  // Street-slab undersides: vault slices over the straight runs, flat slabs over the bend chamber and the cubby.
  ...vaultFill('west', west.minZ, west.maxZ, west.minX, west.maxX),
  ...vaultFill('east', east.minZ, east.maxZ, east.minX, east.maxX),
  { ...wall('sewer-ceiling-bend', bend.minX - WALL, bend.maxX + WALL, bend.minZ - WALL, bend.maxZ + WALL, 0,
    FONTESSA_SEWER_CEILING_Y, '#8b8373', 'stone'), cutawayGroup: 'ceiling' },
  { ...wall('sewer-ceiling-cubby', bend.maxX, cubby.maxX + WALL, cubby.minZ - WALL, east.minZ, 0,
    FONTESSA_SEWER_CEILING_Y, '#8b8373', 'stone'), cutawayGroup: 'ceiling' },
  ...FONTESSA_SEWER_BEND_BEAMS.map((beam, i) => wall(`sewer-bend-beam-${i}`, beam.minX, beam.maxX, bend.minZ, bend.maxZ,
    FONTESSA_SEWER_CEILING_Y, FONTESSA_SEWER_CEILING_Y - .16, '#9a8c74', 'stone')),
  ...pilasters('west', FONTESSA_SEWER_RIBS.west, west.minZ, west.maxZ),
  ...pilasters('east', FONTESSA_SEWER_RIBS.east, east.minZ, east.maxZ),
  // Valve station: cast-iron pump body against the cubby's back wall (drawn by the sewer scenery, not as a box).
  wall('sewer-cubby-pump', FONTESSA_SEWER_PUMP.minX, FONTESSA_SEWER_PUMP.maxX, FONTESSA_SEWER_PUMP.minZ, FONTESSA_SEWER_PUMP.maxZ,
    FONTESSA_SEWER_Y + FONTESSA_SEWER_PUMP.height, FONTESSA_SEWER_Y, '#3f4741', 'metal'),
  // Manhole pit cheeks: parapets up to the drawn coping and down to the tunnel footing.
  wall('sewer-mid-cheek-south', midShaft.minX - .14, midShaft.maxX + .14, midShaft.minZ - WALL, midShaft.minZ, midShaft.parapet, DEEP, '#a79a82', 'stone'),
  wall('sewer-mid-cheek-north', midShaft.minX - .14, midShaft.maxX + .14, midShaft.maxZ, midShaft.maxZ + WALL, midShaft.parapet, DEEP, '#a79a82', 'stone'),
  wall('sewer-market-cheek-south', marketShaft.minX - .14, marketShaft.maxX + .14, marketShaft.minZ - WALL, marketShaft.minZ, marketShaft.parapet, DEEP, '#a79a82', 'stone'),
  wall('sewer-market-cheek-north', marketShaft.minX - .14, marketShaft.maxX + .14, marketShaft.maxZ, marketShaft.maxZ + WALL, marketShaft.parapet, DEEP, '#a79a82', 'stone'),
  ...[[marketShaft.minZ - WALL - .11, marketShaft.minZ], [marketShaft.maxZ, marketShaft.maxZ + WALL + .11]].map(([a, c], i) =>
    wall(`sewer-market-newel-${i}`, marketShaft.maxX - .2, marketShaft.maxX + .16, a, c, marketShaft.newel, 0, '#bfae8f', 'stone')),
];

const midZ = (midShaft.minZ + midShaft.maxZ) / 2;
const marketZ = (marketShaft.minZ + marketShaft.maxZ) / 2;
const cubbyZ = (cubby.minZ + cubby.maxZ) / 2;

export const FONTESSA_SEWER_NAV_RUNS: FpsPoint[][] = [
  // Street descent into the Mid manhole -> canal level -> dog-leg through the bend -> canal level -> B Market exit.
  [
    { x: 0, z: 14 },
    { x: .8, z: midZ },
    { x: 1.2, z: midZ },
    { x: 2.4, z: midZ },
    { x: 3.6, z: midZ },
    { x: 4.62, z: midZ },
    { x: 4.62, z: midZ, level: 'canal' },
    { x: 6.4, z: midZ, level: 'canal' },
    { x: 9.1, z: midZ, level: 'canal' },
    { x: 9.1, z: marketZ, level: 'canal' },
    { x: 12.2, z: marketZ, level: 'canal' },
    { x: 15.58, z: marketZ, level: 'canal' },
    { x: 15.58, z: marketZ },
    { x: 16.6, z: marketZ },
    { x: 17.8, z: marketZ },
    { x: 19.0, z: marketZ },
    { x: 20, z: 18 },
  ],
  // The bend links to the valve cubby.
  [{ x: 9.1, z: midZ, level: 'canal' }, { x: cubby.minX + .2, z: cubbyZ, level: 'canal' }],
];

/**
 * Forno / Piazza breach (owner, 2026-12-19): a ragged hole knocked through the bakery's west wall at floor level,
 * like Mirage's connector hole. It is lower than a standing body, so players crouch to pass and look through it
 * crouched; a standing eye sees the wall above it.
 */
export const FONTESSA_FORNO_MURDER_HOLE = {
  id: 'forno-murder-hole',
  face: 2.65,
  depth: .35,
  minZ: 10.6,
  maxZ: 11.85,
  /** Underside of the masonry over the hole: above a crouched body (1.3 m), below a standing one. */
  top: 1.4,
  callout: 'Forno / Piazza',
} as const;

const hole = FONTESSA_FORNO_MURDER_HOLE;
/**
 * Planks nailed across the breach from the Mid side. They block sight, bullets (with penetration) and movement while
 * up; any chip of damage (a bullet, a knife, an HE nearby) knocks them out and leaves the crouch hole open.
 */
export const FONTESSA_FORNO_DESTRUCTIBLE: LiveDestructibleSpec = {
  id: 'forno-breach-boards',
  name: 'Forno breach boards',
  hp: 10,
  material: 'wood',
  callout: hole.callout,
  soundRadius: 28,
  blocksMovement: true,
  look: 'boards',
  solid: {
    id: 'forno-breach-boards',
    minX: hole.face + .02,
    maxX: hole.face + .09,
    minZ: hole.minZ,
    maxZ: hole.maxZ,
    baseY: 0,
    height: hole.top,
    color: '#2c231b',
    surface: 'wood',
    bulletPenetration: .6,
  },
};
/** Straight through the breach, from Mid into the bakery's west nave; the middle link is crouch-only. */
export const FONTESSA_FORNO_BREACH_RUN = [hole.face - 1.4, hole.face - .45, hole.face + hole.depth + .45, hole.face + hole.depth + 1.4]
  .map(x => ({ x, z: (hole.minZ + hole.maxZ) / 2 }));
