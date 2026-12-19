import type { LiveSolid } from './fpsLiveMapTypes.ts';
import type { GroundPatch, LiveGroundRect } from './fpsLiveTerrain.ts';

export const FONTESSA_HEAVEN_Y = .75;
export const FONTESSA_A_CIVIC_SHIFT_X = -3.25;

export function shiftFontessaCivicRect<T extends Pick<LiveGroundRect, 'minX' | 'maxX'>>(rect: T): T {
  return { ...rect, minX: rect.minX + FONTESSA_A_CIVIC_SHIFT_X, maxX: rect.maxX + FONTESSA_A_CIVIC_SHIFT_X };
}

export const FONTESSA_HEAVEN_HOUSE = shiftFontessaCivicRect({ minX: -30.1, maxX: -22.1, minZ: 9.55, maxZ: 15.28, height: 5.78 });
export const FONTESSA_HEAVEN_SILL = shiftFontessaCivicRect({ minX: -26.38, maxX: -22.68, minZ: 14.93, maxZ: 15.28 });
export const FONTESSA_HEAVEN_PARAPET_Y = 1.55;
export const FONTESSA_HEAVEN_REAR_WING = shiftFontessaCivicRect({ minX: -27.35, maxX: -22.56, minZ: 8.45, maxZ: 9.55 });
export const FONTESSA_HEAVEN_REAR_DOOR = shiftFontessaCivicRect({ minX: -25.7, maxX: -24, minZ: 8.45, maxZ: 8.74 });
export const FONTESSA_HEAVEN_CLOCK = shiftFontessaCivicRect({ minX: -30.5, maxX: -25.5, minZ: 17.5, maxZ: 22.5 });
export const FONTESSA_TOWN_HALL_OUTER = {
  minX: -27.8 + FONTESSA_A_CIVIC_SHIFT_X,
  // Widened over the former Arco del Palazzo (owner, 2026-12-11): the hall's east wall meets `a-screen` at x -18.2.
  maxX: -14.95 + FONTESSA_A_CIVIC_SHIFT_X,
  minZ: 26.4,
  maxZ: 37.0,
} as const;
export const FONTESSA_HEAVEN_TOWN_HALL = {
  minX: FONTESSA_TOWN_HALL_OUTER.minX,
  maxX: -24.6,
  minZ: FONTESSA_TOWN_HALL_OUTER.minZ,
  maxZ: FONTESSA_TOWN_HALL_OUTER.maxZ,
} as const;
export const FONTESSA_HEAVEN_LINKS = [
  shiftFontessaCivicRect({ minX: -29.91, maxX: -27.38, minZ: 15.28, maxZ: 17.5 }),
  shiftFontessaCivicRect({ minX: -27.8, maxX: -25.5, minZ: 22.5, maxZ: 26.4 }),
] as const;
export const FONTESSA_A_PLANTER = {
  minX: FONTESSA_HEAVEN_CLOCK.maxX, maxX: FONTESSA_HEAVEN_CLOCK.maxX + .91, minZ: 18.95, maxZ: 21.05, height: .91,
};
const house = FONTESSA_HEAVEN_HOUSE, sill = FONTESSA_HEAVEN_SILL;
const wing = FONTESSA_HEAVEN_REAR_WING, door = FONTESSA_HEAVEN_REAR_DOOR;
const tower = FONTESSA_HEAVEN_CLOCK, hall = FONTESSA_HEAVEN_TOWN_HALL;
export const FONTESSA_TOWN_HALL_MOUTH = { minX: hall.minX + .36, maxX: hall.minX + 2.99, minZ: hall.maxZ - .31, maxZ: hall.maxZ };
export const FONTESSA_PORTA_CIVICA = {
  id: 'porta-civica', along: 'z' as const, face: -15.3, depth: .7,
  from: 26.89, to: 29.26, minZ: 26.65, maxZ: 29.5,
  spring: 2.5, rise: .55, top: 4.2,
} as const;
/** Wrought-iron double gate of the Porta Civica, standing open toward A: each leaf hangs on the west (site-side) face of
 * its pier and lies square to the wall, so the passage keeps its width. The bars stop bodies, not sight or bullets. */
export const FONTESSA_PORTA_CIVICA_GATE = {
  hingeX: FONTESSA_PORTA_CIVICA.face - .035, length: 1.12, bottom: .05, top: 2.26, finial: .12, thickness: .06,
  bars: 8, leaves: [
    { id: 'south', z: FONTESSA_PORTA_CIVICA.from + .06 },
    { id: 'north', z: FONTESSA_PORTA_CIVICA.to - .06 },
  ],
} as const;
export const FONTESSA_PORTA_CIVICA_GATE_SOLIDS: LiveSolid[] = FONTESSA_PORTA_CIVICA_GATE.leaves.map(leaf => ({
  id: `porta-civica-gate-leaf-${leaf.id}`, minX: FONTESSA_PORTA_CIVICA_GATE.hingeX - FONTESSA_PORTA_CIVICA_GATE.length,
  maxX: FONTESSA_PORTA_CIVICA_GATE.hingeX, minZ: leaf.z - FONTESSA_PORTA_CIVICA_GATE.thickness / 2,
  maxZ: leaf.z + FONTESSA_PORTA_CIVICA_GATE.thickness / 2, height: FONTESSA_PORTA_CIVICA_GATE.top, baseY: 0,
  color: '#3b433c', surface: 'metal',
}));
export const FONTESSA_TOWN_HALL_REAR_BAFFLE = {
  minX: -24.8, maxX: -22.8, minZ: hall.maxZ, maxZ: 39.8, height: 3.2,
} as const;
export const FONTESSA_RETAKE_CRACK_SEAL = {
  minX: -14.2, maxX: -13.0, minZ: 33.4, maxZ: 34.4, height: 2.5,
} as const;
export const FONTESSA_TOWN_HALL_VESTIBULE_SCREEN = {
  minX: hall.minX + .26, maxX: -27.55, minZ: 34.95, maxZ: 35.45, height: 2.65,
} as const;
export const FONTESSA_TOWN_HALL_INTERIOR = {
  desk: { minX: -27.25, maxX: -25.95, minZ: 28.9, maxZ: 30.8, baseY: FONTESSA_HEAVEN_Y, height: FONTESSA_HEAVEN_Y + .80 },
  shelves: { minX: -25.3, maxX: hall.maxX, minZ: 28.0, maxZ: 32.6, baseY: FONTESSA_HEAVEN_Y, height: FONTESSA_HEAVEN_Y + 2.30 },
  bench: { minX: -27.6, maxX: -25.1, minZ: 26.76, maxZ: 27.32, baseY: FONTESSA_HEAVEN_Y, height: FONTESSA_HEAVEN_Y + .49 },
} as const;
export const FONTESSA_CLOCK_TOWER_INTERIOR = {
  workbench: { minX: tower.minX + .38, maxX: tower.minX + 1.12, minZ: tower.minZ + .45, maxZ: tower.minZ + 1.25, baseY: FONTESSA_HEAVEN_Y, height: FONTESSA_HEAVEN_Y + .85 },
  maintenanceCrate: { minX: tower.minX + .38, maxX: tower.minX + 1.26, minZ: tower.maxZ - 1.28, maxZ: tower.maxZ - .40, baseY: FONTESSA_HEAVEN_Y, height: FONTESSA_HEAVEN_Y + .78 },
  weightBox: { minX: tower.minX + .38, maxX: tower.minX + .92, minZ: 19.45, maxZ: 20.55, baseY: FONTESSA_HEAVEN_Y, height: FONTESSA_HEAVEN_Y + .80 },
} as const;
const [houseLink, hallLink] = FONTESSA_HEAVEN_LINKS;
export const FONTESSA_HEAVEN_TOP_OF_PORTAL = 3.26;
export const FONTESSA_A_ALLEY_DOOR = {
  id: 'alley', face: house.minX, from: 10.45, to: 12.48, depth: .29,
  along: 'z', spring: 2.28, rise: .45, top: FONTESSA_HEAVEN_TOP_OF_PORTAL,
} as const;

export const FONTESSA_A_GALLERY_BAYS = [
  { id: 'house', face: houseLink.maxX - .24, from: 15.65, to: 17.08, depth: .24 },
  { id: 'clock', face: tower.maxX - .34, from: 19.01, to: 20.93, depth: .34 },
  { id: 'hall', face: hallLink.maxX - .24, from: 22.98, to: 24.79, depth: .24 },
].map(bay => ({ ...bay, along: 'z' as const, sill: 1.66, spring: 2.57, rise: .33, top: FONTESSA_HEAVEN_TOP_OF_PORTAL }));

export const FONTESSA_A_CLOSED_LANE = { minX: -32.7, maxX: hall.minX, minZ: 34.87, maxZ: 35.24, height: 2.85 };

const alleyDoor = FONTESSA_A_ALLEY_DOOR;
const [houseBay, clockBay, hallBay] = FONTESSA_A_GALLERY_BAYS;
const houseFloorStart = 13.42;
const stairs = [
  { id: 'town-hall', minX: hall.minX + .26, maxX: hall.maxX, minZ: 32.9, maxZ: 34.9, fromRear: false },
  { id: 'rear-entry', minX: -29.91, maxX: -26.27, minZ: 11.74, maxZ: houseFloorStart, fromRear: true },
] as const;

export const FONTESSA_HEAVEN_PATCHES: GroundPatch[] = [
  ...[{ ...house, minZ: houseFloorStart }, houseLink, tower, hallLink, { ...hall, maxZ: 32.9 }].map((floor, i) => ({
    ...floor, id: `a-heaven-floor-${i}`, height: FONTESSA_HEAVEN_Y, surface: 'stone' as const, solidColor: '#b8a78c',
  })),
  ...stairs.flatMap(({ id, minX, maxX, minZ, maxZ, fromRear }) => Array.from({ length: 5 }, (_, i) => ({
    id: `a-heaven-${id}-stair-${i}`,
    minX, maxX, minZ: minZ + i * (maxZ - minZ) / 5, maxZ: minZ + (i + 1) * (maxZ - minZ) / 5,
    height: FONTESSA_HEAVEN_Y * (fromRear ? i + 1 : 5 - i) / 5,
    stair: true, surface: 'stone' as const, solidColor: '#c6b89d',
  }))),
];

const portalY = FONTESSA_HEAVEN_TOP_OF_PORTAL;
const ashlar = '#bca98e', plaster = '#ccac86';
function masonry(id: string, minX: number, maxX: number, minZ: number, maxZ: number,
  height = portalY, baseY = 0, color = ashlar): LiveSolid {
  return { id: `a-heaven-${id}`, minX, maxX, minZ, maxZ, height, baseY, color, surface: 'stone' };
}

function flanks(id: string, rect: LiveGroundRect, opening: { face: number; depth: number; from: number; to: number }, start = rect.minZ): LiveSolid[] {
  return [
    masonry(`${id}-south`, opening.face, opening.face + opening.depth, start, opening.from),
    masonry(`${id}-north`, opening.face, opening.face + opening.depth, opening.to, rect.maxZ),
  ];
}

function galleryWall(id: string, rect: LiveGroundRect, bay: typeof clockBay): LiveSolid[] {
  const bars = 4, step = (bay.to - bay.from) / (bars + 1);
  return [
    ...flanks(id, rect, bay),
    masonry(`${id}-sill`, bay.face, bay.face + bay.depth, bay.from, bay.to, bay.sill - .105),
    masonry(`${id}-coping`, bay.face - .045, bay.face + bay.depth + .05, bay.from, bay.to, bay.sill, bay.sill - .105, '#d0bea1'),
    ...Array.from({ length: bars }, (_, i) => {
      const z = bay.from + (i + 1) * step, x = bay.face + bay.depth / 2;
      const half = (bay.to - bay.from) / 2, centre = (bay.to + bay.from) / 2;
      const radius = (half * half + bay.rise * bay.rise) / (2 * bay.rise);
      const top = bay.spring + bay.rise - radius + Math.sqrt(radius * radius - (z - centre) ** 2);
      const bar = masonry(`${id}-grille-${i}`, x - .021, x + .021, z - .023, z + .023, top, bay.sill, '#596154');
      return { ...bar, surface: 'metal' as const };
    }),
  ];
}

function passageWalls(id: string, rect: LiveGroundRect, bay: typeof hallBay, roofEnd = rect.maxZ): LiveSolid[] {
  const { minX, maxX, minZ, maxZ } = rect;
  return [
    masonry(`${id}-west`, minX, minX + .24, minZ, maxZ),
    ...galleryWall(`${id}-east`, rect, bay),
    { ...masonry(`${id}-ceiling`, minX - .04, maxX + .04, minZ, roofEnd, 3.43, portalY, '#aa8469'), cutawayGroup: 'roof' },
  ];
}

export const FONTESSA_HEAVEN_SOLIDS: LiveSolid[] = [
  { ...masonry('house-upper', house.minX, house.maxX, house.minZ, house.maxZ, house.height, portalY, plaster), cutawayGroup: 'roof' },
  { ...masonry('rear-wing-roof', wing.minX, wing.maxX, wing.minZ, wing.maxZ, 3.1, 2.91, '#aa8469'), cutawayGroup: 'roof' },
  masonry('rear-wing-west-wall', wing.minX, wing.minX + .26, wing.minZ, wing.maxZ, 2.91),
  masonry('rear-wing-east-wall', wing.maxX - .24, wing.maxX, wing.minZ, wing.maxZ, 2.91),
  masonry('rear-wing-west-jamb', wing.minX + .26, door.minX, wing.minZ, door.maxZ, 2.91),
  masonry('rear-wing-east-jamb', door.maxX, wing.maxX - .24, wing.minZ, door.maxZ, 2.91),
  masonry('rear-wing-door-header', door.minX, door.maxX, wing.minZ, door.maxZ, 2.91, 2.47),
  masonry('house-south-west-return', house.minX, wing.minX + .26, house.minZ, house.minZ + .29, portalY, 0, plaster),
  masonry('house-south-east-return', wing.maxX - .24, house.maxX, house.minZ, house.minZ + .29, portalY, 0, plaster),
  ...flanks('house-west', house, alleyDoor, house.minZ + .29),
  masonry('house-east', house.maxX - .29, house.maxX, house.minZ + .29, house.maxZ, portalY, 0, plaster),
  masonry('house-rear-upper-return', house.minX + .29, -30.0, 12.68, 13.04),
  masonry('house-rear-stair-west-cheek', stairs[1].minX - .23, stairs[1].minX, stairs[1].minZ, houseFloorStart, 1.16),
  masonry('house-rear-stair-east-cheek', -26.27, -25.64, 11.92, houseFloorStart, 1.16),
  masonry('house-court-west-return', house.minX + .29, houseLink.minX + .24, sill.minZ, sill.maxZ, portalY, 0, plaster),
  masonry('house-court-pier', houseLink.maxX - .24, sill.minX, sill.minZ, sill.maxZ, portalY, 0, plaster),
  masonry('house-court-jamb', sill.maxX, house.maxX - .29, sill.minZ, sill.maxZ, portalY, 0, plaster),
  masonry('court-parapet', sill.minX, sill.maxX, sill.minZ, sill.maxZ, FONTESSA_HEAVEN_PARAPET_Y - .11),
  masonry('court-parapet-coping', sill.minX, sill.maxX, sill.minZ - .06, sill.maxZ + .06, FONTESSA_HEAVEN_PARAPET_Y, FONTESSA_HEAVEN_PARAPET_Y - .11, '#d4c1a5'),
  masonry('house-notice-counter', house.minX + .29, house.minX + .79, 13.63, 14.68, 1.66, FONTESSA_HEAVEN_Y, '#8c6f51'),
  ...passageWalls('house-link', houseLink, houseBay),
  masonry('tower-west', tower.minX, tower.minX + .38, tower.minZ, tower.maxZ),
  ...galleryWall('tower-east', tower, clockBay),
  masonry('tower-south-west-jamb', tower.minX + .38, houseLink.minX + .24, tower.minZ, tower.minZ + .38),
  masonry('tower-south-east-jamb', houseLink.maxX - .24, tower.maxX - .34, tower.minZ, tower.minZ + .38),
  masonry('tower-north-return', tower.minX + .38, hallLink.minX + .24, tower.maxZ - .38, tower.maxZ),
  masonry('tower-interior-turn', -27.42 + FONTESSA_A_CIVIC_SHIFT_X, tower.maxX - 1.28, 19.65, 20.01, portalY, FONTESSA_HEAVEN_Y),
  { ...masonry('tower-workbench', FONTESSA_CLOCK_TOWER_INTERIOR.workbench.minX, FONTESSA_CLOCK_TOWER_INTERIOR.workbench.maxX,
    FONTESSA_CLOCK_TOWER_INTERIOR.workbench.minZ, FONTESSA_CLOCK_TOWER_INTERIOR.workbench.maxZ,
    FONTESSA_CLOCK_TOWER_INTERIOR.workbench.height, FONTESSA_CLOCK_TOWER_INTERIOR.workbench.baseY, '#8b6a48'), surface: 'wood' },
  { ...masonry('tower-maintenance-crate', FONTESSA_CLOCK_TOWER_INTERIOR.maintenanceCrate.minX, FONTESSA_CLOCK_TOWER_INTERIOR.maintenanceCrate.maxX,
    FONTESSA_CLOCK_TOWER_INTERIOR.maintenanceCrate.minZ, FONTESSA_CLOCK_TOWER_INTERIOR.maintenanceCrate.maxZ,
    FONTESSA_CLOCK_TOWER_INTERIOR.maintenanceCrate.height, FONTESSA_CLOCK_TOWER_INTERIOR.maintenanceCrate.baseY, '#9a7852'), surface: 'wood', bulletPenetration: .36 },
  { ...masonry('tower-weight-box', FONTESSA_CLOCK_TOWER_INTERIOR.weightBox.minX, FONTESSA_CLOCK_TOWER_INTERIOR.weightBox.maxX,
    FONTESSA_CLOCK_TOWER_INTERIOR.weightBox.minZ, FONTESSA_CLOCK_TOWER_INTERIOR.weightBox.maxZ,
    FONTESSA_CLOCK_TOWER_INTERIOR.weightBox.height, FONTESSA_CLOCK_TOWER_INTERIOR.weightBox.baseY, '#6e563d'), surface: 'wood' },
  ...passageWalls('hall-link', hallLink, hallBay, 24.61),
  masonry('closed-service-lane', FONTESSA_A_CLOSED_LANE.minX, FONTESSA_A_CLOSED_LANE.maxX,
    FONTESSA_A_CLOSED_LANE.minZ, FONTESSA_A_CLOSED_LANE.maxZ, FONTESSA_A_CLOSED_LANE.height),
  masonry('hall-west-wall', hall.minX, hall.minX + .26, hall.minZ, hall.maxZ),
  masonry('hall-main-block', hall.maxX, FONTESSA_TOWN_HALL_OUTER.maxX, hall.minZ, hall.maxZ),
  masonry('hall-front-east-jamb', hallLink.maxX - .24, hall.maxX, hall.minZ, hall.minZ + .36),
  masonry('hall-ct-west-jamb', hall.minX + .26, FONTESSA_TOWN_HALL_MOUTH.minX, FONTESSA_TOWN_HALL_MOUTH.minZ, hall.maxZ),
  masonry('hall-ct-east-jamb', FONTESSA_TOWN_HALL_MOUTH.maxX, hall.maxX, FONTESSA_TOWN_HALL_MOUTH.minZ, hall.maxZ),
  masonry('hall-vestibule-screen', FONTESSA_TOWN_HALL_VESTIBULE_SCREEN.minX, FONTESSA_TOWN_HALL_VESTIBULE_SCREEN.maxX,
    FONTESSA_TOWN_HALL_VESTIBULE_SCREEN.minZ, FONTESSA_TOWN_HALL_VESTIBULE_SCREEN.maxZ,
    FONTESSA_TOWN_HALL_VESTIBULE_SCREEN.height, 0, '#967652'),
  { ...masonry('hall-magistrate-desk', FONTESSA_TOWN_HALL_INTERIOR.desk.minX, FONTESSA_TOWN_HALL_INTERIOR.desk.maxX,
    FONTESSA_TOWN_HALL_INTERIOR.desk.minZ, FONTESSA_TOWN_HALL_INTERIOR.desk.maxZ,
    FONTESSA_TOWN_HALL_INTERIOR.desk.height, FONTESSA_TOWN_HALL_INTERIOR.desk.baseY, '#8b6847'), surface: 'wood', bulletPenetration: .36 },
  { ...masonry('hall-archive-shelves', FONTESSA_TOWN_HALL_INTERIOR.shelves.minX, FONTESSA_TOWN_HALL_INTERIOR.shelves.maxX,
    FONTESSA_TOWN_HALL_INTERIOR.shelves.minZ, FONTESSA_TOWN_HALL_INTERIOR.shelves.maxZ,
    FONTESSA_TOWN_HALL_INTERIOR.shelves.height, FONTESSA_TOWN_HALL_INTERIOR.shelves.baseY, '#7c5d41'), surface: 'wood' },
  { ...masonry('hall-council-bench', FONTESSA_TOWN_HALL_INTERIOR.bench.minX, FONTESSA_TOWN_HALL_INTERIOR.bench.maxX,
    FONTESSA_TOWN_HALL_INTERIOR.bench.minZ, FONTESSA_TOWN_HALL_INTERIOR.bench.maxZ,
    FONTESSA_TOWN_HALL_INTERIOR.bench.height, FONTESSA_TOWN_HALL_INTERIOR.bench.baseY, '#8f6e4d'), surface: 'wood' },
  masonry('hall-rear-baffle', FONTESSA_TOWN_HALL_REAR_BAFFLE.minX, FONTESSA_TOWN_HALL_REAR_BAFFLE.maxX,
    FONTESSA_TOWN_HALL_REAR_BAFFLE.minZ, FONTESSA_TOWN_HALL_REAR_BAFFLE.maxZ, FONTESSA_TOWN_HALL_REAR_BAFFLE.height, 0, '#c8b698'),
  masonry('retake-crack-seal', FONTESSA_RETAKE_CRACK_SEAL.minX, FONTESSA_RETAKE_CRACK_SEAL.maxX,
    FONTESSA_RETAKE_CRACK_SEAL.minZ, FONTESSA_RETAKE_CRACK_SEAL.maxZ, FONTESSA_RETAKE_CRACK_SEAL.height, 0, '#c2b092'),
  masonry('porta-civica-pier-south', FONTESSA_PORTA_CIVICA.face, FONTESSA_PORTA_CIVICA.face + FONTESSA_PORTA_CIVICA.depth,
    FONTESSA_PORTA_CIVICA.minZ, FONTESSA_PORTA_CIVICA.from, FONTESSA_PORTA_CIVICA.top, 0, '#cab798'),
  masonry('porta-civica-pier-north', FONTESSA_PORTA_CIVICA.face, FONTESSA_PORTA_CIVICA.face + FONTESSA_PORTA_CIVICA.depth,
    FONTESSA_PORTA_CIVICA.to, FONTESSA_PORTA_CIVICA.maxZ, FONTESSA_PORTA_CIVICA.top, 0, '#cab798'),
];
