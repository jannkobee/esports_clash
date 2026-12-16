import type { LiveRadialShape, LiveSolid } from './fpsLiveMapTypes.ts';
import type { GroundPatch, LiveGroundRect } from './fpsLiveTerrain.ts';

/**
 * The tactical garden on the A approach: a sunken court with a gazebo on the old dead corner, a central bed with
 * boulders, hedges round the cottages, a pergola to the garden bridge and a wisteria gate from the T market.
 * The scenery in `fpsFontessaGarden.ts` draws the curves exported here, and the solids below follow the same curves.
 */
export interface GardenPoint { x: number; z: number }

const solid = (id: string, minX: number, maxX: number, minZ: number, maxZ: number, height: number,
  color = '#c5b394', baseY = 0, surface: LiveSolid['surface'] = 'stone'): LiveSolid =>
  ({ id, minX, maxX, minZ, maxZ, height, baseY, color, surface });

/** Rows across a closed outline, each as wide as the outline at its middle, or (`cover`) wide enough to contain it. Row edges follow equal turns of the curve. */
function outlineRows(outline: readonly GardenPoint[], rows: number, cover = false): LiveGroundRect[] {
  const zs = outline.map(p => p.z), low = Math.min(...zs), high = Math.max(...zs), middle = (low + high) / 2, half = (high - low) / 2;
  return Array.from({ length: rows }, (_, i) => {
    const minZ = middle - half * Math.cos(Math.PI * i / rows), maxZ = middle - half * Math.cos(Math.PI * (i + 1) / rows);
    const crossings = (cover ? [.02, .5, .98] : [.5]).flatMap(t => {
      const z = middle - half * Math.cos(Math.PI * (i + t) / rows);
      return outline.flatMap((p, j) => {
        const q = outline[(j + 1) % outline.length];
        return (p.z <= z) === (q.z <= z) ? [] : [p.x + (q.x - p.x) * (z - p.z) / (q.z - p.z)];
      });
    });
    return { minX: Math.min(...crossings), maxX: Math.max(...crossings), minZ, maxZ };
  }).filter(r => r.maxX - r.minX > .05);
}
/** Square blocks along a curve, sized so that their union stays within a few centimetres of the drawn band. */
function bandSolids(id: string, path: readonly GardenPoint[], thickness: number, height: number, baseY: number,
  color: string, surface: LiveSolid['surface'] = 'stone'): LiveSolid[] {
  const reach = [0];
  for (let i = 1; i < path.length; i++) reach.push(reach[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
  const total = reach[reach.length - 1], count = Math.max(1, Math.round(total / .3));
  const at = (along: number) => {
    let i = 1;
    while (i < reach.length - 1 && reach[i] < along) i++;
    const t = (along - reach[i - 1]) / Math.max(1e-6, reach[i] - reach[i - 1]);
    return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, z: path[i - 1].z + (path[i].z - path[i - 1].z) * t };
  };
  return Array.from({ length: count }, (_, i) => {
    const a = at(total * i / count), b = at(total * (i + 1) / count), length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const cos = Math.abs(b.x - a.x) / length, sin = Math.abs(b.z - a.z) / length, trim = 1 - .36 * cos * sin;
    const halfX = (length / 2 * cos + thickness / 2 * sin) * trim, halfZ = (length / 2 * sin + thickness / 2 * cos) * trim;
    const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    return solid(`${id}-${i}`, x - halfX, x + halfX, z - halfZ, z + halfZ, height, color, baseY, surface);
  });
}
const circle = (x: number, z: number, radius: number, from = 0, to = Math.PI * 2, steps = 64): GardenPoint[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (to - from) * i / steps;
    return { x: x + Math.cos(a) * radius, z: z + Math.sin(a) * radius };
  });

// ── Lower garden: a round court sunk below the lawn, with two curving flights of steps. ─────────────────────────
export const GARDEN_COURT = { x: -33.6, z: -42.6, radius: 5, wall: .44, floor: -.9, parapet: .42, base: -1.3 } as const;
const court = GARDEN_COURT, courtLine = court.radius + court.wall / 2;

export interface GardenStair { id: string; along: 'x' | 'z'; width: number; treads: { from: number; to: number; centre: number; front: number; height: number; slices: { from: number; to: number; centre: number }[] }[]; cheeks: [GardenPoint[], GardenPoint[]] }
const STAIR_TREADS = 5, TREAD_DEPTH = .6, STAIR_WIDTH = 2.6;
/** A flight that climbs out of the court while its centre line sweeps sideways. */
function sweepingStair(id: string, along: 'x' | 'z', start: number, centreFrom: number, sweep: number): GardenStair {
  const centre = (t: number) => centreFrom + sweep * (t * .45 + t * t * .55), run = STAIR_TREADS * TREAD_DEPTH;
  const cheek = (side: number) => Array.from({ length: 19 }, (_, i) => {
    const t = i / 18, along0 = start - .12 + (run + .12) * t, across = centre(t) + side * (STAIR_WIDTH / 2 + .16);
    return along === 'z' ? { x: across, z: along0 } : { x: along0, z: across };
  });
  return { id, along, width: STAIR_WIDTH, cheeks: [cheek(-1), cheek(1)],
    treads: Array.from({ length: STAIR_TREADS }, (_, i) => ({
      from: start + i * TREAD_DEPTH, to: start + (i + 1) * TREAD_DEPTH, centre: centre((i + .5) / STAIR_TREADS), front: centre(i / STAIR_TREADS),
      height: court.floor * (STAIR_TREADS - i) / (STAIR_TREADS + 1),
      // Each tread follows the sweep in three slices, so its ends stay inside the cheek walls.
      slices: [0, 1, 2].map(k => ({ from: start + (i + k / 3) * TREAD_DEPTH, to: start + (i + (k + 1) / 3) * TREAD_DEPTH, centre: centre((i + (k + .5) / 3) / STAIR_TREADS) })),
    })) };
}
export const GARDEN_STAIRS = [
  sweepingStair('lane', 'z', -37.95, -34.35, -2.05),
  sweepingStair('market', 'x', -28.95, -43.1, 1.7),
] as const;
const stairRect = (stair: GardenStair, tread: { from: number; to: number; centre: number }, margin = .16): LiveGroundRect => stair.along === 'z'
  ? { minX: tread.centre - stair.width / 2 - margin, maxX: tread.centre + stair.width / 2 + margin, minZ: tread.from, maxZ: tread.to }
  : { minX: tread.from, maxX: tread.to, minZ: tread.centre - stair.width / 2 - margin, maxZ: tread.centre + stair.width / 2 + margin };

// The ring wall opens where each flight meets it.
const angleOf = (x: number, z: number) => Math.atan2(z - court.z, x - court.x);
const laneCheeks = GARDEN_STAIRS[0].cheeks.map(c => c[0]), marketCheeks = GARDEN_STAIRS[1].cheeks.map(c => c[0]);
const laneOpening = [angleOf(laneCheeks[1].x, laneCheeks[1].z), angleOf(laneCheeks[0].x, laneCheeks[0].z)];
const marketOpening = [angleOf(marketCheeks[0].x, marketCheeks[0].z), angleOf(marketCheeks[1].x, marketCheeks[1].z)];
export const GARDEN_COURT_WALLS: readonly GardenPoint[][] = [
  circle(court.x, court.z, courtLine, marketOpening[1], laneOpening[0], 26),
  circle(court.x, court.z, courtLine, laneOpening[1], marketOpening[0] + Math.PI * 2, 72),
];
// The floor and the hole in the lawn end under the ring wall: past its inner face everywhere, and short of its outer face.
const courtRows = outlineRows(circle(court.x, court.z, court.radius + .16).slice(0, -1), 36, true);

// ── Gazebo: eight columns on a low round step, under a conical roof. ────────────────────────────────────────────
export const GARDEN_GAZEBO = { x: court.x, z: court.z, platform: 2.55, floor: -.72, ring: 2.12, column: .17,
  columnTop: 1.78, beamTop: 2.08, eave: 3.05, eaveY: 2, apexY: 4.05 } as const;
const gazebo = GARDEN_GAZEBO;
export const GARDEN_GAZEBO_COLUMNS = Array.from({ length: 8 }, (_, i) => {
  const a = Math.PI / 8 + i * Math.PI / 4;
  return { id: `garden-round-gazebo-column-${i}`, angle: a, x: gazebo.x + Math.cos(a) * gazebo.ring, z: gazebo.z + Math.sin(a) * gazebo.ring };
});
/** Seat walls close three of the eight bays, on the sides away from the steps. */
export const GARDEN_GAZEBO_SEATS = [3, 4, 5].map(bay => {
  const a = GARDEN_GAZEBO_COLUMNS[bay], b = GARDEN_GAZEBO_COLUMNS[(bay + 1) % 8];
  return { id: `garden-round-wall-gazebo-seat-${bay}`, top: .1, thickness: .26, path: [a, b].map(({ x, z }) => ({ x, z })) };
});
const platformRows = outlineRows(circle(gazebo.x, gazebo.z, gazebo.platform).slice(0, -1), 12);
const roofBands = Array.from({ length: 6 }, (_, i) => {
  const a = i / 6, b = (i + 1) / 6, y = (t: number) => gazebo.eaveY + .12 + (gazebo.apexY - gazebo.eaveY - .12) * t;
  return { minY: i ? y(a) : gazebo.eaveY, maxY: y(b), radius: gazebo.eave * (1 - (a + b) / 2) };
});

// ── Raised beds. ────────────────────────────────────────────────────────────────────────────────────────────────
export interface GardenBed { id: string; top: number; outline: GardenPoint[]; hedge?: { top: number; outline: GardenPoint[] } }
const blob = (x: number, z: number, radius: (a: number) => number, from = 0, to = Math.PI * 2, steps = 44): GardenPoint[] =>
  Array.from({ length: to - from < 6.28 ? steps + 1 : steps }, (_, i) => {
    const a = from + (to - from) * i / steps;
    return { x: x + Math.cos(a) * radius(a), z: z + Math.sin(a) * radius(a) };
  });
const ellipse = (x: number, z: number, a: number, b: number, turn: number) => blob(x, z, angle => {
  const u = Math.cos(angle - turn) / a, v = Math.sin(angle - turn) / b;
  return 1 / Math.hypot(u, v);
});
const cottage = { x: -33.3, z: -22.2 }, shed = { x: -23.5, z: -18 };
export const GARDEN_BEDS: readonly GardenBed[] = [
  { id: 'central', top: .76, outline: blob(-24.2, -29.4, a => 3.15 + .32 * Math.sin(2 * a + .7)) },
  { id: 'cottage', top: .8, outline: blob(cottage.x, cottage.z, a => 3.05 + .2 * Math.sin(3 * a), Math.PI, Math.PI * 2, 26),
    hedge: { top: 1.75, outline: blob(cottage.x - .1, cottage.z - .12, a => 2.5 + .16 * Math.sin(3 * a), Math.PI * 1.08, Math.PI * 1.92, 22) } },
  { id: 'shed', top: .8, outline: blob(shed.x, shed.z, a => 1.75 + .12 * Math.cos(2 * a), -Math.PI / 2, Math.PI / 2, 20) },
  { id: 'crescent', top: .8, outline: ellipse(-31.1, -32.1, 2.5, 1.02, .34),
    hedge: { top: 1.8, outline: ellipse(-31.1, -32.1, 1.98, .56, .34) } },
  { id: 'market', top: .86, outline: ellipse(-21.4, -47.9, 1.15, 1.15, 0) },
  { id: 'quay', top: .86, outline: ellipse(-23, -10.35, 1.5, .95, -.06) },
];
const bedSolids = GARDEN_BEDS.flatMap(bed => [
  ...outlineRows(bed.outline, bed.id === 'central' ? 16 : 10).map((r, i) =>
    solid(`garden-round-wall-bed-${bed.id}-${i}`, r.minX, r.maxX, r.minZ, r.maxZ, bed.top, '#c5b99b')),
  // Leaves stop the eye, not a rifle round.
  ...(bed.hedge ? outlineRows(bed.hedge.outline, 8).map((r, i) => ({
    ...solid(`garden-round-wall-hedge-${bed.id}-${i}`, r.minX, r.maxX, r.minZ, r.maxZ, bed.hedge!.top, '#4f6b45', bed.top, 'grass'),
    bulletPenetration: .7 })) : []),
]);

// ── Boulders. ───────────────────────────────────────────────────────────────────────────────────────────────────
export const GARDEN_BOULDERS = [
  { id: 'garden-boulder', x: -26.7, z: -6.7, radius: 1.22, base: 0, height: 1.95, turn: .36 },
  { id: 'garden-boulder-central', x: -23.35, z: -29, radius: 1.5, base: .7, height: 2.75, turn: 1.1 },
  { id: 'garden-boulder-central-low', x: -25.35, z: -30.75, radius: .86, base: .7, height: 1.72, turn: 2.3 },
] as const;
const boulderBands = [
  { from: 0, to: .14, radius: .84 }, { from: .14, to: .69, radius: 1 }, { from: .69, to: .887, radius: .8 }, { from: .887, to: 1, radius: .49 },
];
export const GARDEN_OLIVES = [{ id: 'garden-tree-trunk', x: -29.65, z: -15, base: 0 }, { id: 'garden-tree-trunk-central', x: -25.65, z: -28.1, base: .74 }] as const;

// ── Pergola: stone piers and timber beams over the walk to the garden bridge. ───────────────────────────────────
export const GARDEN_PERGOLA = { westX: -19.45, eastX: -16.25, pier: .5, pierTop: 2.5, beamTop: 2.72, rafterTop: 2.88,
  z: [-23.2, -20.35, -17.5, -14.65, -11.8], lowWall: .74 } as const;
const pergola = GARDEN_PERGOLA;
/** Low walls close alternate bays, so the walk has cover and still opens onto the garden. */
export const GARDEN_PERGOLA_BAYS = [{ x: pergola.westX, bay: 0 }, { x: pergola.westX, bay: 2 }, { x: pergola.eastX, bay: 1 }, { x: pergola.eastX, bay: 3 }] as const;
export const GARDEN_PERGOLA_RAFTERS = Array.from({ length: 17 }, (_, i) => pergola.z[0] - .25 + i * (pergola.z[4] - pergola.z[0] + .5) / 16);
const pergolaSolids: LiveSolid[] = [
  ...[pergola.westX, pergola.eastX].flatMap((x, side) => [
    ...pergola.z.map((z, i) => solid(`garden-pergola-pier-${side}-${i}`, x - pergola.pier / 2, x + pergola.pier / 2,
      z - pergola.pier / 2, z + pergola.pier / 2, pergola.pierTop, '#cbbb9c')),
    solid(`garden-pergola-beam-${side}`, x - .11, x + .11, pergola.z[0] - .55, pergola.z[4] + .55, pergola.beamTop, '#805f40', pergola.pierTop, 'wood'),
  ]),
  ...GARDEN_PERGOLA_RAFTERS.map((z, i) => solid(`garden-pergola-rafter-${i}`, pergola.westX - .55, pergola.eastX + .55,
    z - .055, z + .055, pergola.rafterTop, '#8d6a48', pergola.beamTop, 'wood')),
  ...GARDEN_PERGOLA_BAYS.map(({ x, bay }, i) => solid(`garden-pergola-low-wall-${i}`, x - .15, x + .15,
    pergola.z[bay] + pergola.pier / 2, pergola.z[bay + 1] - pergola.pier / 2, pergola.lowWall, '#c2b192')),
];

export interface GardenConservatory {
  id: 'west' | 'gate';
  westX: number;
  eastX: number;
  z: readonly number[];
  pier: number;
  pierH: number;
  dwarfH: number;
  dwarfThick: number;
  eaveY: number;
  ridgeY: number;
  westClosedBays: readonly number[];
  eastClosedBays: readonly number[];
}
export const GARDEN_CONSERVATORIES: readonly GardenConservatory[] = [
  {
    id: 'west',
    westX: -41.05, eastX: -36.55,
    z: [-31, -27, -23, -19, -15, -11, -7],
    pier: .34, pierH: .84, dwarfH: .78, dwarfThick: .26,
    eaveY: 2.85, ridgeY: 4.10,
    westClosedBays: [0, 1, 2, 3, 4, 5],
    eastClosedBays: [1, 3, 5],
  },
  {
    id: 'gate',
    westX: -19.45, eastX: -16.35,
    z: [-39.6, -36.6, -33.6, -30.6, -27.6, -24.6],
    pier: .34, pierH: .84, dwarfH: .78, dwarfThick: .26,
    eaveY: 2.75, ridgeY: 3.85,
    westClosedBays: [1, 3, 4],
    eastClosedBays: [1, 2, 4],
  },
] as const;

// ── Wisteria gate reference box + Conservatory solids (replaces brick wall stub). ──────────────────────────────
export const GARDEN_GATE = { id: 'market', along: 'z', face: -17.95, depth: .45, from: -39.5, to: -35.9,
  spring: 2.3, rise: .95, top: 3.75, wallFrom: -41.75, wallTo: -33.3 } as const;
const conservatorySolids: LiveSolid[] = GARDEN_CONSERVATORIES.flatMap(c => {
  const halfPier = c.pier / 2, halfDwarf = c.dwarfThick / 2;
  const piers = [c.westX, c.eastX].flatMap((x, side) =>
    c.z.map((z, i) => solid(`garden-conservatory-${c.id}-pier-${side}-${i}`,
      x - halfPier, x + halfPier, z - halfPier, z + halfPier, c.pierH, '#c9ba9c')));
  const dwarfWalls = [
    ...c.westClosedBays.map(bay => solid(`garden-conservatory-${c.id}-dwarf-wall-w-${bay}`,
      c.westX - halfDwarf, c.westX + halfDwarf, c.z[bay] + halfPier, c.z[bay + 1] - halfPier, c.dwarfH, '#c2b192')),
    ...c.eastClosedBays.map(bay => solid(`garden-conservatory-${c.id}-dwarf-wall-e-${bay}`,
      c.eastX - halfDwarf, c.eastX + halfDwarf, c.z[bay] + halfPier, c.z[bay + 1] - halfPier, c.dwarfH, '#c2b192')),
  ];
  return [...piers, ...dwarfWalls];
});

// ── Edges. The south terrace is a planted bank, so the garden ends in a wall rather than at the map limit. ──────
const perimeter = {
  west: { minX: -39.87, maxX: -39.53, minZ: -46.4, maxZ: -35.2 },
  corner: Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI + i * Math.PI / 24;
    return { x: -36.1 + Math.cos(a) * 3.6, z: -46.4 + Math.sin(a) * 3.6 };
  }),
  terrace: { minX: -42, maxX: -20.2, minZ: -58, maxZ: -49.83, top: .95 },
};
export const GARDEN_PERIMETER = perimeter;
const edgeSolids: LiveSolid[] = [
  solid('garden-perimeter-wall-west', perimeter.west.minX, perimeter.west.maxX, perimeter.west.minZ, perimeter.west.maxZ, .74, '#c2b192'),
  ...bandSolids('garden-round-wall-corner', perimeter.corner, .34, .74, 0, '#c2b192'),
  solid('garden-south-wall-terrace', perimeter.terrace.minX, perimeter.terrace.maxX, perimeter.terrace.minZ, perimeter.terrace.maxZ, perimeter.terrace.top, '#c2b192'),
];

const courtSolids: LiveSolid[] = [
  ...GARDEN_COURT_WALLS.flatMap((path, i) => bandSolids(`garden-round-wall-court-${i}`, path, court.wall, court.parapet, court.base, '#c2b192')),
  ...GARDEN_STAIRS.flatMap(stair => stair.cheeks.flatMap((path, i) =>
    bandSolids(`garden-round-wall-${stair.id}-cheek-${i}`, path, .32, court.parapet, court.base, '#c2b192'))),
  ...GARDEN_GAZEBO_COLUMNS.map(c => solid(c.id, c.x - gazebo.column, c.x + gazebo.column, c.z - gazebo.column, c.z + gazebo.column,
    gazebo.columnTop, '#cbbb9c', gazebo.floor)),
  ...GARDEN_GAZEBO_SEATS.flatMap(seat => bandSolids(seat.id, seat.path, seat.thickness, seat.top, gazebo.floor, '#c6b697')),
  { ...solid('garden-round-gazebo-beam', gazebo.x - 2.35, gazebo.x + 2.35, gazebo.z - 2.35, gazebo.z + 2.35, gazebo.beamTop, '#cbb995', gazebo.columnTop), cutawayGroup: 'roof' as const },
  { ...solid('garden-round-gazebo-roof', gazebo.x - gazebo.eave, gazebo.x + gazebo.eave, gazebo.z - gazebo.eave, gazebo.z + gazebo.eave,
    gazebo.apexY, '#94694b', gazebo.eaveY), cutawayGroup: 'roof' as const },
];

export const FONTESSA_GARDEN_SOLIDS: LiveSolid[] = [
  ...courtSolids, ...bedSolids, ...pergolaSolids, ...conservatorySolids, ...edgeSolids,
  ...GARDEN_BOULDERS.map(b => solid(b.id, b.x - b.radius, b.x + b.radius, b.z - b.radius, b.z + b.radius, b.height, '#8d8879', b.base)),
  ...GARDEN_OLIVES.map(t => solid(t.id, t.x - .32, t.x + .32, t.z - .32, t.z + .32, 3.5 + t.base, '#6c5c43', t.base, 'wood')),
];
/** Floors the bullets and grenades meet. Movement reads their height from the patches. */
export const FONTESSA_GARDEN_FLOOR_SOLIDS = [
  { id: 'garden-round-court-floor', minX: court.x - courtLine, maxX: court.x + courtLine, minZ: court.z - courtLine, maxZ: court.z + courtLine,
    height: court.floor, baseY: court.base, color: '#b9ad94', surface: 'stone' as const },
  { id: 'garden-round-gazebo-platform', minX: gazebo.x - gazebo.platform, maxX: gazebo.x + gazebo.platform, minZ: gazebo.z - gazebo.platform,
    maxZ: gazebo.z + gazebo.platform, height: gazebo.floor, baseY: court.base, color: '#c9ba9b', surface: 'stone' as const },
];
export const FONTESSA_GARDEN_PATCHES: GroundPatch[] = [
  ...courtRows.map((r, i) => ({ ...r, id: `garden-court-floor-${i}`, height: court.floor, belowGrade: true, noSolid: true, surface: 'stone' as const })),
  ...platformRows.map((r, i) => ({ ...r, id: `garden-gazebo-floor-${i}`, height: gazebo.floor, belowGrade: true, noSolid: true, surface: 'stone' as const })),
  ...GARDEN_STAIRS.flatMap(stair => stair.treads.flatMap((tread, i) => tread.slices.map((slice, k) => ({ ...stairRect(stair, slice), id: `garden-${stair.id}-stair-${i}-${k}`,
    height: tread.height, belowGrade: true, stair: true, solidBaseY: court.base, solidColor: '#c6b89d', surface: 'stone' as const })))),
];
/** What the street paving and the lawns leave open. */
export const FONTESSA_GARDEN_CUT_HOLES: LiveGroundRect[] = [
  ...courtRows.map(({ minX, maxX, minZ, maxZ }) => ({ minX, maxX, minZ, maxZ })),
  ...GARDEN_STAIRS.flatMap(stair => stair.treads.flatMap(tread => tread.slices.map(slice => stairRect(stair, slice)))),
];
const radial = (x: number, z: number, maxHeight: number, bands: readonly { minY: number; maxY: number; radius: number; innerRadius?: number }[]): { maxHeight: number; shapes: LiveRadialShape[] } =>
  ({ maxHeight, shapes: bands.map(band => ({ ...band, x, z })) });
export const FONTESSA_GARDEN_RADIAL_SHAPES: Record<string, { maxHeight: number; shapes: LiveRadialShape[] }> = {
  ...Object.fromEntries(GARDEN_BOULDERS.map(b => [b.id, radial(b.x, b.z, b.height, boulderBands.map(band => ({
    minY: b.base + (b.height - b.base) * band.from, maxY: b.base + (b.height - b.base) * band.to, radius: band.radius * b.radius })))])),
  ...Object.fromEntries(GARDEN_GAZEBO_COLUMNS.map(c => [c.id, radial(c.x, c.z, gazebo.columnTop, [{ minY: gazebo.floor, maxY: gazebo.columnTop, radius: gazebo.column }])])),
  'garden-round-gazebo-platform': radial(gazebo.x, gazebo.z, gazebo.floor, [{ minY: court.base, maxY: gazebo.floor, radius: gazebo.platform }]),
  'garden-round-gazebo-beam': radial(gazebo.x, gazebo.z, gazebo.beamTop, [{ minY: gazebo.columnTop, maxY: gazebo.beamTop, radius: 2.32, innerRadius: 1.92 }]),
  'garden-round-gazebo-roof': radial(gazebo.x, gazebo.z, gazebo.apexY, roofBands),
};
/** The flights fall between grid lines: link their centre lines to the court and to the lawn. */
export const FONTESSA_GARDEN_NAV_RUNS: GardenPoint[][] = GARDEN_STAIRS.map(stair => {
  const point = (along: number, centre: number) => stair.along === 'z' ? { x: centre, z: along } : { x: along, z: centre };
  const [first, , middle, , last] = stair.treads;
  return [...(stair.id === 'lane' ? [{ x: -32, z: -40 }, { x: -34.3, z: -38.9 }] : [{ x: -30, z: -44 }]),
    point(first.from + .1, first.centre), point((middle.from + middle.to) / 2, middle.centre), point(last.to + .45, last.centre - (stair.id === 'lane' ? .1 : -.1)),
    ...(stair.id === 'lane' ? [{ x: -36, z: -32 }] : [{ x: -24, z: -42 }])];
});
