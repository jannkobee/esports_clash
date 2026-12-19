import { Color3, Curve3, Material, Mesh, MeshBuilder, StandardMaterial, Vector3, type Scene } from '@babylonjs/core';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import type { LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { buildFontessaCraft, craftNoise } from './fpsFontessaCraft.ts';
import { buildFontessaWaterside } from './fpsFontessaWatersideScenery.ts';
import {
  GARDEN_BEDS, GARDEN_BOULDERS, GARDEN_CONSERVATORIES, GARDEN_COURT, GARDEN_COURT_WALLS, GARDEN_GAZEBO, GARDEN_GAZEBO_COLUMNS,
  GARDEN_GAZEBO_SEATS, GARDEN_OLIVES, GARDEN_PERGOLA, GARDEN_PERGOLA_BAYS, GARDEN_PERGOLA_RAFTERS, GARDEN_PERIMETER, GARDEN_STAIRS,
  type GardenConservatory, type GardenPoint,
} from './fpsFontessaGardenLayout.ts';

export const FONTESSA_GARDEN_PATHS = [
  { id: 'west', width: 2.1, points: [[-18.1, -37.7], [-22.5, -36.9], [-27.5, -35.3], [-33, -34.6], [-37.0, -33.2], [-38.8, -29.5], [-38.8, -24], [-38.8, -17],
    [-38.8, -10], [-38.5, -6.5], [-36.2, -4.7], [-33.8, -3.9], [-30.4, -3.9], [-28.8, -3.8], [-26, -4.6], [-23.3, -4.6]] },
  { id: 'inner', width: 2.3, points: [[-22.6, -36.7], [-27.4, -34.4], [-28.6, -30.2], [-28.1, -26], [-25.2, -23.4], [-21.6, -22.2], [-20.7, -18],
    [-20.6, -13.2], [-19.6, -10.2], [-18.5, -8.3]] },
  { id: 'lane', width: 2.2, points: [[-17.9, -39.6], [-17.9, -34.0], [-17.9, -28.0], [-17.9, -23.6]] },
  { id: 'court', width: 2.2, points: [[-25.6, -41.65], [-24.1, -40.95], [-23.1, -39.3], [-22.6, -37.2]] },
  { id: 'shops', width: 2.1, points: [[-17.5, -46.0], [-19.4, -45.2], [-21.5, -43.2], [-23.4, -41.6], [-25.6, -41.65]] },
  { id: 'shed', width: 1.7, points: [[-28.3, -25.6], [-30, -22.6], [-30.1, -18.5], [-30.5, -15.6], [-29.2, -13.6]] },
  { id: 'west-basin', width: 1.8, points: [[-38.8, -11], [-38.8, -5.15], [-38.9, -1.3], [-39, 5.1], [-38.95, 8.4]] },
  { id: 'cross', width: 2, points: [[-37.55, -13.05], [-35.7, -13.65], [-32.1, -13.73], [-28.8, -13.4], [-24.3, -13.4], [-20.8, -14.4]] },
] as const;

export function buildFontessaGarden(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary): void {
  const craft = buildFontessaCraft(scene, b, surfaces), { box, detail } = b;
  const paths: { points: Vector3[]; width: number }[] = [], rims: { id: string; edges: Vector3[][] }[] = [];
  for (const [layer, path] of FONTESSA_GARDEN_PATHS.entries()) {
    const points = Curve3.CreateCatmullRomSpline(path.points.map(([x, z]) => new Vector3(x, .018 + layer * .003, z)), 14, false).getPoints();
    paths.push({ points, width: path.width });
    const edges = [-1, 1].map(side => points.map((p, i) => {
      const a = points[Math.max(0, i - 1)], c = points[Math.min(points.length - 1, i + 1)];
      const dx = c.x - a.x, dz = c.z - a.z, length = Math.hypot(dx, dz);
      return new Vector3(p.x - dz / length * path.width / 2 * side, p.y, p.z + dx / length * path.width / 2 * side);
    }));
    const ribbon = craft.surface(MeshBuilder.CreateRibbon(`garden-winding-${path.id}`,
      { pathArray: edges, sideOrientation: Mesh.DOUBLESIDE }, scene), 'paving', '#b7a27e');
    if (surfaces) ribbon.material = surfaces.material('paving', '#b7a27e', -5 - layer * .3);
    const vertices = ribbon.getVerticesData('position')!;
    ribbon.setVerticesData('uv', Array.from({ length: vertices.length / 3 }, (_, i) => [vertices[i * 3] / 1.8, vertices[i * 3 + 2] / 1.8]).flat());
    ribbon.metadata = { castShadow: false };
    rims.push({ id: path.id, edges });
  }
  // Edging stones stop where another path joins.
  for (const [own, { id, edges }] of rims.entries()) {
    for (const [side, edge] of edges.entries()) for (let i = 1; i < edge.length; i += 3) {
      const p = edge[i], a = edge[i - 1], c = edge[Math.min(edge.length - 1, i + 1)];
      if (paths.some((other, k) => k !== own && other.points.some(q => Math.hypot(q.x - p.x, q.z - p.z) < other.width / 2 + .1))) continue;
      const stone = box(`garden-path-edge-${id}-${side}-${i}`, p.x, .03, p.z, .19, .06, .55,
        i % 2 ? '#a39679' : '#b1a187');
      stone.rotation.y = Math.atan2(c.x - a.x, c.z - a.z);
    }
  }

  for (const rock of GARDEN_BOULDERS) {
    // Broken stone: cut the ball with a few planes, then roughen it and shade each facet flat.
    const boulder = b.detail(MeshBuilder.CreateSphere(`${rock.id}-rounded`, { diameter: 2, segments: 7 }, scene), '#8e887a');
    const vertices = boulder.getVerticesData('position')!, height = rock.height - rock.base;
    const cuts = Array.from({ length: 13 }, (_, i) => {
      const a = i * 2.399 + rock.turn, y = -.3 + craftNoise(i + rock.turn) * 1.1, side = Math.sqrt(Math.max(.05, 1 - y * y));
      return { x: Math.cos(a) * side, y, z: Math.sin(a) * side, at: .77 + craftNoise(i + rock.turn * 5) * .12 };
    });
    for (let i = 0; i < vertices.length; i += 3) {
      for (const cut of cuts) {
        const over = vertices[i] * cut.x + vertices[i + 1] * cut.y + vertices[i + 2] * cut.z - cut.at;
        if (over > 0) { vertices[i] -= cut.x * over; vertices[i + 1] -= cut.y * over; vertices[i + 2] -= cut.z * over; }
      }
      const [x, y, z] = [vertices[i], vertices[i + 1], vertices[i + 2]];
      const roughness = 1.04 + .03 * Math.sin(x * 9 + z * 5 + rock.turn) * Math.cos(y * 8 - z * 4);
      for (let k = 0; k < 3; k++) vertices[i + k] *= roughness * 1.06;
    }
    boulder.setVerticesData('position', vertices);
    boulder.convertToFlatShadedMesh();
    boulder.position.set(rock.x, rock.base + height * .45, rock.z);
    boulder.scaling.set(rock.radius, height * .55, rock.radius);
    boulder.rotation.y = rock.turn;
  }

  // A gnarled, spreading olive with thousands of small silver-green leaves.
  const { x: tx, z: tz } = GARDEN_OLIVES[0];
  const trunkPath = [new Vector3(tx, 0, tz), new Vector3(tx - .25, 1.2, tz - .1),
    new Vector3(tx + .14, 2.45, tz + .15), new Vector3(tx - .15, 3.6, tz)];
  detail(MeshBuilder.CreateTube('garden-olive-gnarled-trunk', { path: trunkPath, radius: .32, tessellation: 12 }, scene), '#776348');
  for (let root = 0; root < 7; root++) {
    const a = root * 2.399;
    detail(MeshBuilder.CreateTube(`garden-olive-root-${root}`, { path: [new Vector3(tx, .65, tz),
      new Vector3(tx + Math.cos(a) * .48, .15, tz + Math.sin(a) * .48),
      new Vector3(tx + Math.cos(a) * .95, .025, tz + Math.sin(a) * .95)], radius: .09, tessellation: 7 }, scene), '#807052');
  }
  for (let branch = 0; branch < 13; branch++) {
    const a = branch * 2.399, reach = Math.cos(a) < 0 ? 1.18 : 1.6 + craftNoise(branch + 91) * .68;
    const end = new Vector3(tx + Math.cos(a) * reach, 3.7 + craftNoise(branch + 11) * 1.8, tz + Math.sin(a) * reach);
    detail(MeshBuilder.CreateTube(`garden-olive-bough-${branch}`, { path: [trunkPath[2],
      new Vector3(tx + Math.cos(a) * .9, 3.6, tz + Math.sin(a) * .9), end], radius: .07 + branch % 3 * .02, tessellation: 8 }, scene), '#7a684b');
    for (let twig = 0; twig < 8; twig++) {
      const ta = twig * 2.399 + branch;
      const tip = end.add(new Vector3(Math.cos(ta) * .62, .33 + Math.sin(twig) * .43, Math.sin(ta) * .62));
      detail(MeshBuilder.CreateTube(`garden-olive-twig-${branch}-${twig}`, { path: [end, tip], radius: .018, tessellation: 5 }, scene), '#8a7958');
      for (let leaf = 0; leaf < 105; leaf++) {
        const seed = branch * 230 + twig * 29 + leaf;
        const t = craftNoise(seed + 1), side = leaf % 2 ? -1 : 1;
        const centre = Vector3.Lerp(end, tip, t);
        craft.leaf(centre.x + side * Math.cos(ta + Math.PI / 2) * .16, centre.y + (craftNoise(seed + 3) - .5) * .4,
          centre.z + side * Math.sin(ta + Math.PI / 2) * .16, .24 + craftNoise(seed + 4) * .12, .1,
          ta + side * .8, .3, ['#6f8057', '#87946a', '#a0a987', '#596e4c'][seed % 4]);
      }
    }
  }

  const bed = { x: -33.1, z: -11.65, width: 4.2, depth: 1.7 };
  box('garden-planter-west-coping', bed.x, .88, bed.z, bed.width + .08, .1, bed.depth + .08, '#d4c4a5');
  box('garden-planter-west-soil', bed.x, .935, bed.z, bed.width - .25, .02, bed.depth - .25, '#68583e');
  craft.planting('west', bed.x, .93, bed.z, bed.width - .3, bed.depth - .3, 210);
  buildCourt(scene, b, craft);
  buildBeds(craft);
  buildPergola(b, craft);
  buildConservatories(scene, b, craft);
  buildEdges(scene, b, craft);
  buildFontessaWaterside(scene, b, craft);
  // Boarded tool-shed door, hinge straps, old tap and climbing roses.
  box('garden-shed-door-frame', -26, 1.25, -20.04, 1.6, 2.5, .1, '#bbaa86');
  for (let board = 0; board < 7; board++) box(`garden-shed-door-board-${board}`, -26.64 + board * .215, 1.16, -20.11,
    .2, 2.3, .055, board % 3 ? '#7e6b50' : '#8f7959');
  for (const y of [.5, 1.85]) box(`garden-shed-hinge-${y}`, -26, y, -20.16, 1.35, .07, .035, '#454c3f');
  box('garden-shed-latch', -25.52, 1.2, -20.18, .045, .2, .06, '#5e604c');
  box('garden-shed-tap-plaque', -28.55, 1.07, -18.9, .08, .6, .45, '#cbb99a');
  const basin = craft.surface(MeshBuilder.CreateCylinder('garden-shed-water-basin', { height: .3, diameterTop: .65, diameterBottom: .48, tessellation: 20 }, scene), 'stone', '#b6a88a');
  basin.position.set(-28.84, .25, -18.9);
  detail(MeshBuilder.CreateTube('garden-shed-tap', { path: [new Vector3(-28.57, 1.1, -18.9),
    new Vector3(-28.9, 1.1, -18.9), new Vector3(-28.97, 1.02, -18.9)], radius: .028, tessellation: 8 }, scene), '#8e845e');
  craft.pot('garden-shed-rose-pot', -28.7, 0, -20.5, .35, .58);
  craft.pot('garden-shed-herb-pot', -23.3, 0, -20.4, .28, .42, false);

  // Keep the cottage door cases on the wall faces and the benches and pots outside the lanes.
  for (const [id, x, z, facing, span, paint] of [
    ['bank-cottage', -32, -9.5, 'south', 1.52, '#647b69'],
    ['carpenter-shop', -31.35, -18.25, 'east', 1.95, '#827052'],
  ] as const) {
    const east = facing === 'east';
    const place = (part: string, u: number, y: number, v: number, width: number, height: number, depth: number, tint: string) =>
      box(`garden-${id}-${part}`, east ? x + v : x + u, y, east ? z + u : z - v,
        east ? depth : width, height, east ? width : depth, tint);
    for (const side of [-1, 1]) {
      place(`stone-jamb-${side}`, side * (span / 2 + .071), 1.178, .048, .14, 2.356, .10, '#cbbb9b');
      place(`boarded-leaf-${side}`, side * span * .245, 1.077, .047, span / 2 - .025, 2.12, .057, paint);
      for (const y of [.4, 1.68]) place(`door-hinge-${side}-${y}`, side * (span / 2 - .15), y,
        .086, .25, .056, .035, '#56594c');
      for (let i = 0; i < 3; i++) place(`door-panel-${side}-${i}`, side * span * .245, .44 + i * .535,
        .088, span * .37, .39, .031, id === 'carpenter-shop' ? '#977f5c' : '#758678');
      place(`door-pull-${side}`, side * .083, 1.05, .117, .051, .124, .041, '#a48c5e');
    }
    place('dressed-lintel', 0, 2.25, .062, span + .29, .176, .128, '#d6c5a5');
    place('threshold', 0, .037, .15, span + .25, .075, .3, '#bead8d');
    place('iron-vent', 0, 1.97, .103, span * .58, .18, .026, '#455648');
    for (let i = 0; i < 6; i++) place(`vent-slat-${i}`, span * ((i + .5) / 6 - .5) * .58,
      1.97, .126, .021, .18, .022, '#8b8c75');
  }
  craft.pot('garden-bank-cottage-thyme', -30.69, 0, -9.83, .24, .44, false);
  craft.pot('garden-carpenter-wall-flowers', -31, 0, -19.9, .22, .41);

  // Irregular grass tufts stop at the paths, the beds and the sunken court.
  const inside = (x: number, z: number, outline: readonly GardenPoint[]) => outline.reduce((odd, p, i) => {
    const q = outline[(i + 1) % outline.length];
    return (p.z <= z) !== (q.z <= z) && x < p.x + (q.x - p.x) * (z - p.z) / (q.z - p.z) ? !odd : odd;
  }, false);
  for (const [i, [x, z, r]] of ([[-31.1, -22.9, .34], [-31, -20.8, .3], [-31.1, -16.4, .32], [-28.9, -19.4, .3], [-23.1, -15.7, .36], [-24.6, -15.65, .3], [-29, -7.7, .34],
    [-28.9, -9.1, .3], [-35.2, -9.8, .3], [-33.6, -29.8, .4], [-34.5, -29.3, .32], [-32.7, -29.2, .3], [-30.4, -28.4, .34], [-25.3, -24.9, .36], [-24.3, -24.8, .28],
    [-22.3, -34.2, .38], [-23.2, -34.6, .3], [-20.6, -40.3, .36], [-21.4, -40.9, .3], [-28.6, -6.1, .34], [-23.25, -8.75, .3]] as const).entries())
    craft.shrub(`garden-lawn-shrub-${i}`, x, 0, z, r, [HYDRANGEA, LILAC, [], CREAM][i % 4]);
  for (let i = 0; i < 2000; i++) {
    const x = -39.3 + craftNoise(i * 3 + 2) * 19.4, z = -49.4 + craftNoise(i * 3 + 3) * 45;
    if (paths.some(path => path.points.some(p => Math.hypot(p.x - x, p.z - z) < path.width / 2 + .15))) continue;
    if (x < -36.0 && z > -33.5 && z < -6.5) continue;
    if (x > -22.8 && z > -8.2 || x > -21.9 && x < -18.8 && z > -35.4 && z < -31.4) continue;
    if (x > -29 && x < -23 && z > -20.5 && z < -15.5 || x > -20.4 && z < -30.4) continue;
    if (Math.hypot(x - GARDEN_COURT.x, z - GARDEN_COURT.z) < GARDEN_COURT.radius + .7) continue;
    if (x < -33 && z > -38.5 && z < -34.6 || x > -29.5 && x < -25.4 && z > -45.2 && z < -39.6) continue;
    if (GARDEN_BEDS.some(b => inside(x, z, b.outline))) continue;
    const h = .08 + craftNoise(i + 21) * .16;
    for (let blade = 0; blade < 2; blade++) craft.leaf(x, h / 2, z, h, .025,
      blade * 2.1 + i, 1.2, ['#77854d', '#8e9562', '#647c47'][i % 3]);
  }
  craft.planting('garden-border', -24.3, .015, -7.55, 2.2, .7, Math.round(2.2 * .7 * 13));
  craft.flush();
}

type Craft = ReturnType<typeof buildFontessaCraft>;
const HYDRANGEA = ['#d07fa6', '#c65f90', '#e3a9c3'], LILAC = ['#a98ac9', '#8f74b8', '#c7aede'], CREAM = ['#ead9b4', '#f0e6cf', '#d9a85f'];
const scaled = (outline: readonly GardenPoint[], grow: number): GardenPoint[] => {
  const x = outline.reduce((sum, p) => sum + p.x, 0) / outline.length, z = outline.reduce((sum, p) => sum + p.z, 0) / outline.length;
  return outline.map(p => {
    const length = Math.hypot(p.x - x, p.z - z) || 1;
    return { x: p.x + (p.x - x) / length * grow, z: p.z + (p.z - z) / length * grow };
  });
};
/** A wall lantern: bracket, warm glass and a small hood. */
function lantern(b: VillageBuilder, name: string, x: number, y: number, z: number) {
  b.box(`${name}-glass`, x, y, z, .13, .23, .13, '#e0b671');
  b.box(`${name}-hood`, x, y + .145, z, .22, .06, .22, '#39463c');
  b.box(`${name}-sill`, x, y - .13, z, .18, .045, .18, '#39463c');
}

/** The sunken court: paved floor, ring wall, sweeping steps, and the gazebo that marks it from across the garden. */
function buildCourt(scene: Scene, b: VillageBuilder, craft: Craft) {
  const court = GARDEN_COURT, gazebo = GARDEN_GAZEBO;
  const floor = craft.surface(MeshBuilder.CreateDisc('garden-court-floor', { radius: court.radius + .2, tessellation: 48 }, scene), 'paving', '#b3a081');
  floor.setVerticesData('uv', floor.getVerticesData('uv')!.map(v => v * 5.8));
  floor.rotation.x = Math.PI / 2; floor.position.set(court.x, court.floor + .004, court.z);
  floor.metadata = { castShadow: false };
  const wall = (name: string, path: readonly GardenPoint[], thickness: number, bottom: number, top: number) => {
    craft.band(name, path, thickness, bottom, top - .1, '#b8a787');
    craft.band(`${name}-coping`, path, thickness + .07, top - .1, top, '#d3c4a3');
  };
  GARDEN_COURT_WALLS.forEach((path, i) => wall(`garden-court-ring-${i}`, path, court.wall, court.base, court.parapet));
  for (const stair of GARDEN_STAIRS) {
    stair.cheeks.forEach((path, i) => wall(`garden-court-${stair.id}-cheek-${i}`, path, .32, court.base, court.parapet));
    stair.treads.forEach((tread, i) => {
      const x = stair.along === 'z' ? tread.front : tread.from + .03, z = stair.along === 'z' ? tread.from + .03 : tread.front;
      b.box(`garden-court-${stair.id}-nosing-${i}`, x, tread.height - .024, z, stair.along === 'z' ? stair.width : .07, .05,
        stair.along === 'z' ? .07 : stair.width, '#d8c8a8').metadata = { castShadow: false };
    });
  }
  const step = craft.surface(MeshBuilder.CreateCylinder('garden-gazebo-platform', { height: gazebo.floor - court.base, diameter: gazebo.platform * 2, tessellation: 40 }, scene), 'stone', '#cbbc9d');
  step.position.set(gazebo.x, (gazebo.floor + court.base) / 2, gazebo.z);
  for (const column of GARDEN_GAZEBO_COLUMNS) {
    const r = gazebo.column, height = gazebo.columnTop - gazebo.floor;
    const shaft = craft.surface(MeshBuilder.CreateLathe(column.id, { tessellation: 14, sideOrientation: Mesh.DOUBLESIDE, shape: [[r * 1.45, 0], [r * 1.45, .12], [r * 1.15, .2],
      [r, .3], [r * .88, height - .34], [r * 1.05, height - .28], [r * 1.5, height - .12], [r * 1.5, height]].map(([x, y]) => new Vector3(x, y, 0)) }, scene), 'stone', '#d6c8aa');
    shaft.position.set(column.x, gazebo.floor, column.z);
  }
  GARDEN_GAZEBO_SEATS.forEach((seat, i) => wall(`garden-gazebo-seat-${i}`, seat.path, seat.thickness, gazebo.floor, seat.top));
  const ring = (radius: number) => Array.from({ length: 40 }, (_, i) => ({ x: gazebo.x + Math.cos(i * Math.PI / 20) * radius, z: gazebo.z + Math.sin(i * Math.PI / 20) * radius }));
  const roof = { cutawayRoof: true };
  craft.band('garden-gazebo-beam', ring(2.12), .4, gazebo.columnTop, gazebo.beamTop, '#cfbf9f', 'stone', true).metadata = { ...roof };
  // Overlapping shingle courses, then the rafters seen from inside and the finial.
  const courses = 9, rise = gazebo.apexY - gazebo.eaveY;
  for (let i = 0; i < courses; i++) {
    const low = i / courses, high = (i + 1) / courses, y = gazebo.eaveY + rise * low;
    const course = craft.surface(MeshBuilder.CreateCylinder(`garden-gazebo-shingles-${i}`, { height: rise / courses + .07, tessellation: 28,
      diameterBottom: gazebo.eave * 2 * (1 - low), diameterTop: Math.max(.05, gazebo.eave * 2 * (1 - high) - .09), cap: i ? Mesh.NO_CAP : Mesh.CAP_START }, scene), 'clay', i % 2 ? '#8d6246' : '#9c7052');
    course.position.set(gazebo.x, y + rise / courses / 2 - .02, gazebo.z);
    course.rotation.y = i % 2 * Math.PI / 28;
    course.metadata = { ...roof };
  }
  for (const column of GARDEN_GAZEBO_COLUMNS) {
    craft.beam(`${column.id}-rafter`, new Vector3(column.x + Math.cos(column.angle) * .8, gazebo.eaveY + .02, column.z + Math.sin(column.angle) * .8),
      new Vector3(column.x - Math.cos(column.angle) * .9, gazebo.eaveY + .02, column.z - Math.sin(column.angle) * .9), .1, .12, '#7b5a3e').metadata = { ...roof };
  }
  const finial = b.detail(MeshBuilder.CreateSphere('garden-gazebo-finial', { diameter: .3, segments: 8 }, scene), '#b08a5c');
  finial.position.set(gazebo.x, gazebo.apexY + .06, gazebo.z); finial.metadata = { ...roof };
  for (const i of [1, 6]) lantern(b, `garden-gazebo-lantern-${i}`, GARDEN_GAZEBO_COLUMNS[i].x * .93 + gazebo.x * .07, 1.35, GARDEN_GAZEBO_COLUMNS[i].z * .93 + gazebo.z * .07);
  // Planting round the rim, clear of both flights.
  for (let i = 0; i < 22; i++) {
    const a = i * Math.PI * 2 / 22 + .1, r = court.radius + 1.02 + craftNoise(i) * .22;
    const x = court.x + Math.cos(a) * r, z = court.z + Math.sin(a) * r;
    if (x < -39.1 || z > -38.2 && x < -32.4 || x > -29.6 && z > -45 && z < -40.4) continue;
    craft.shrub(`garden-court-shrub-${i}`, x, 0, z, .42 + craftNoise(i + 40) * .2, [HYDRANGEA, LILAC, [], CREAM][i % 4]);
  }
  for (const [x, z] of [[-37.6, -44.6], [-30.4, -46.2]]) craft.pot(`garden-court-pot-${x}`, x, court.floor, z, .34, .56);
}

/** Dressed stone beds with a coping, earth, flowers and, on two of them, a clipped hedge. */
function buildBeds(craft: Craft) {
  for (const bed of GARDEN_BEDS) {
    craft.prism(`garden-bed-${bed.id}`, bed.outline, 0, bed.top - .1, '#bba98a');
    craft.prism(`garden-bed-${bed.id}-coping`, scaled(bed.outline, .045), bed.top - .1, bed.top, '#d5c6a6');
    craft.prism(`garden-bed-${bed.id}-earth`, scaled(bed.outline, -.24), bed.top, bed.top + .02, '#6c7a4b', 'meadow');
    const xs = bed.outline.map(p => p.x), zs = bed.outline.map(p => p.z);
    const cx = xs.reduce((a, x) => a + x, 0) / xs.length, cz = zs.reduce((a, z) => a + z, 0) / zs.length;
    if (bed.hedge) {
      const { outline, top } = bed.hedge;
      craft.prism(`garden-hedge-${bed.id}`, scaled(outline, -.03), bed.top, top - .04, '#4f6b45', 'meadow');
      outline.forEach((p, i) => {
        const q = outline[(i + 1) % outline.length], length = Math.hypot(q.x - p.x, q.z - p.z), count = Math.ceil(length * 22);
        for (let n = 0; n < count; n++) {
          const seed = i * 97 + n * 7 + cx, t = craftNoise(seed);
          craft.leaf(p.x + (q.x - p.x) * t, bed.top + .04 + craftNoise(seed + 1) * (top - bed.top - .06), p.z + (q.z - p.z) * t,
            .2, .1, seed, .3 + craftNoise(seed + 2) * .8, ['#4d6a43', '#5f7d4c', '#76905a'][n % 3]);
        }
      });
      for (let n = 0; n < 150; n++) {
        const p = outline[Math.floor(craftNoise(n + cz) * outline.length)], t = Math.sqrt(craftNoise(n * 3 + cx));
        craft.leaf(cx + (p.x - cx) * t, top - .02, cz + (p.z - cz) * t, .2, .1, n, .35, ['#5f7d4c', '#76905a', '#8aa268'][n % 3]);
      }
    }
    // Flowers and bushes stand near the edge, where they soften the stone.
    const count = bed.id === 'central' ? 19 : bed.hedge ? 11 : bed.id === 'market' ? 6 : 8;
    for (let i = 0; i < count; i++) {
      const p = bed.outline[Math.floor((i + .5) / count * bed.outline.length)], inset = bed.hedge ? .16 : .3;
      const x = p.x + (cx - p.x) * inset, z = p.z + (cz - p.z) * inset;
      craft.shrub(`garden-bed-${bed.id}-shrub-${i}`, x, bed.top, z, (bed.hedge ? .22 : .34) + craftNoise(i + cx) * .12, [HYDRANGEA, LILAC, CREAM, []][i % 4]);
    }
    craft.planting(`garden-bed-${bed.id}`, cx, bed.top + .01, cz, (Math.max(...xs) - Math.min(...xs)) * .6, (Math.max(...zs) - Math.min(...zs)) * .6, bed.id === 'central' ? 130 : 45);
  }
  craft.tree('garden-central-tree', GARDEN_OLIVES[1].x, GARDEN_OLIVES[1].z, 4.3, 4.2, 71);
}

/** Stone piers, timber beams and hanging wisteria over the walk to the garden bridge. */
function buildPergola(b: VillageBuilder, craft: Craft) {
  const p = GARDEN_PERGOLA;
  for (const [side, x] of [p.westX, p.eastX].entries()) for (const [i, z] of p.z.entries()) {
    b.box(`garden-pergola-plinth-${side}-${i}`, x, .13, z, p.pier + .1, .26, p.pier + .1, '#b6a586');
    b.box(`garden-pergola-capital-${side}-${i}`, x, p.pierTop - .07, z, p.pier + .12, .14, p.pier + .12, '#d8c9aa');
    if (i % 2) lantern(b, `garden-pergola-lantern-${side}-${i}`, x + (side ? -1 : 1) * (p.pier / 2 + .09), 1.95, z);
  }
  GARDEN_PERGOLA_BAYS.forEach(({ x, bay }, i) => {
    const z = (p.z[bay] + p.z[bay + 1]) / 2, length = p.z[bay + 1] - p.z[bay] - p.pier;
    b.box(`garden-pergola-low-wall-${i}-coping`, x, p.lowWall - .03, z, .37, .07, length, '#d3c4a3');
    for (const dz of [-.7, .1, .8]) craft.shrub(`garden-pergola-shrub-${i}-${dz}`, x + (x === p.westX ? -.42 : .42), 0, z + dz, .34, dz > 0 ? LILAC : HYDRANGEA);
  });
  for (const [x, z] of [[p.westX + .5, p.z[1] + .55], [p.eastX - .48, p.z[2] + .55], [p.westX + .5, p.z[3] + .5]]) craft.pot(`garden-pergola-pot-${z}`, x, 0, z, .24, .42);
  // Vines lie on the rafters and the flowers hang between them, above head height.
  const width = p.eastX - p.westX, length = p.z[4] - p.z[0];
  for (let i = 0; i < 1500; i++) {
    const edge = i % 3 === 0, x = edge ? (i % 2 ? p.westX : p.eastX) + (craftNoise(i) - .5) * .7 : p.westX - .5 + craftNoise(i) * (width + 1);
    craft.leaf(x, p.rafterTop + craftNoise(i + 900) * .16, p.z[0] - .5 + craftNoise(i + 400) * (length + 1), .24, .12, i * 2.4, .3, ['#5f7d4c', '#7d9558', '#96a968'][i % 3]);
  }
  for (let i = 0; i < 130; i++) {
    const z = GARDEN_PERGOLA_RAFTERS[i % GARDEN_PERGOLA_RAFTERS.length] + (craftNoise(i + 5) - .5) * .5;
    const x = i % 2 ? (i % 4 === 1 ? p.westX - .28 : p.eastX + .28) : p.westX + .2 + craftNoise(i + 60) * (width - .4);
    craft.wisteria(x, p.pierTop + .18, z, .3 + craftNoise(i + 33) * .3, i);
  }
}

/** The walk-through Venetian wrought-iron and glass conservatory along the West Promenade. */
function buildConservatory(scene: Scene, b: VillageBuilder, craft: Craft, c: GardenConservatory, glassMat: StandardMaterial) {
  const { box, detail } = b;
  const cx = (c.westX + c.eastX) / 2, span = c.eastX - c.westX, halfSpan = span / 2;
  const minZ = c.z[0], maxZ = c.z[c.z.length - 1], len = maxZ - minZ, midZ = (minZ + maxZ) / 2;
  const rise = c.ridgeY - c.eaveY, slopeLen = Math.hypot(halfSpan, rise), slopeAngle = Math.atan2(rise, halfSpan);
  const iron = '#284539', stoneCap = '#d8c9aa', roofMeta = { castShadow: false, cutawayRoof: true };

  // Pier caps, vertical wrought-iron columns, arched trusses & pitched rafters.
  for (const [side, x] of [[0, c.westX], [1, c.eastX]] as const) {
    const beam = box(`garden-conservatory-${c.id}-iron-bar-eave-${side}`, x, c.eaveY, midZ, .09, .10, len + .24, iron);
    beam.metadata = { ...roofMeta };
    for (const [i, z] of c.z.entries()) {
      box(`garden-conservatory-${c.id}-kerb-pier-${side}-${i}`, x, c.pierH + .03, z, c.pier + .06, .06, c.pier + .06, stoneCap);
      box(`garden-conservatory-${c.id}-iron-bar-post-${side}-${i}`, x, (c.pierH + c.eaveY) / 2, z, .08, c.eaveY - c.pierH, .08, iron);
    }
  }
  const ridge = box(`garden-conservatory-${c.id}-iron-bar-ridge`, cx, c.ridgeY, midZ, .10, .11, len + .24, iron);
  ridge.metadata = { ...roofMeta };

  for (const [i, z] of c.z.entries()) {
    for (const [side, x] of [[-1, c.westX], [1, c.eastX]] as const) {
      craft.beam(`garden-conservatory-${c.id}-iron-bar-rafter-${side}-${i}`,
        new Vector3(x, c.eaveY, z), new Vector3(cx, c.ridgeY, z), .06, .07, iron).metadata = { ...roofMeta };
    }
    // Arched inner iron ribs under each bay truss.
    const arcPts = 6;
    for (let s = 0; s < arcPts; s++) {
      const p0 = s / arcPts, p1 = (s + 1) / arcPts;
      const x0 = c.westX + span * p0, x1 = c.westX + span * p1;
      const y0 = c.eaveY - .22 + (rise + .04) * Math.sin(Math.PI * p0);
      const y1 = c.eaveY - .22 + (rise + .04) * Math.sin(Math.PI * p1);
      craft.beam(`garden-conservatory-${c.id}-iron-bar-arch-${i}-${s}`,
        new Vector3(x0, y0, z), new Vector3(x1, y1, z), .045, .05, iron).metadata = { ...roofMeta };
    }
    if (i % 2 === 1) lantern(b, `garden-conservatory-${c.id}-lantern-${i}`, cx, c.eaveY - .22, z);
  }

  // Secondary roof mullion bars and translucent glass skylight panes (cutaway for spectator camera).
  for (let bay = 0; bay < c.z.length - 1; bay++) {
    const zMid = (c.z[bay] + c.z[bay + 1]) / 2;
    for (const [side, x] of [[-1, c.westX], [1, c.eastX]] as const) {
      craft.beam(`garden-conservatory-${c.id}-iron-bar-purlin-mullion-${side}-${bay}`,
        new Vector3(x, c.eaveY, zMid), new Vector3(cx, c.ridgeY, zMid), .035, .035, iron).metadata = { ...roofMeta };
    }
  }
  for (const side of [-1, 1] as const) {
    const glassRoof = detail(MeshBuilder.CreateBox(`garden-conservatory-${c.id}-glass-roof-${side}`,
      { width: slopeLen + .12, height: .025, depth: len + .12 }, scene), '#9cd0c7');
    glassRoof.position.set(cx + side * halfSpan / 2, c.eaveY + rise / 2, midZ);
    glassRoof.rotation.z = -side * slopeAngle;
    glassRoof.material = glassMat;
    glassRoof.metadata = { ...roofMeta };
  }

  // Dwarf wall copings, side iron glazing mullions, side glass panes & interior pots on closed bays.
  const drawSideBays = (sideLabel: string, x: number, sideDir: number, closedBays: readonly number[]) => {
    for (const bay of closedBays) {
      const z0 = c.z[bay] + c.pier / 2, z1 = c.z[bay + 1] - c.pier / 2, zMid = (z0 + z1) / 2, bayLen = z1 - z0;
      box(`garden-conservatory-${c.id}-kerb-dwarf-${sideLabel}-${bay}`, x, c.dwarfH + .03, zMid,
        c.dwarfThick + .06, .06, bayLen, stoneCap);
      const railY = (c.dwarfH + c.eaveY) / 2;
      box(`garden-conservatory-${c.id}-iron-bar-transom-${sideLabel}-${bay}`, x, railY, zMid, .04, .04, bayLen, iron);
      for (const f of [.33, .67]) {
        box(`garden-conservatory-${c.id}-iron-bar-mullion-${sideLabel}-${bay}-${f}`,
          x, railY, z0 + bayLen * f, .035, c.eaveY - c.dwarfH, .035, iron);
      }
      const glassSide = detail(MeshBuilder.CreateBox(`garden-conservatory-${c.id}-glass-side-${sideLabel}-${bay}`,
        { width: .02, height: c.eaveY - c.dwarfH - .08, depth: bayLen - .02 }, scene), '#9cd0c7');
      glassSide.position.set(x, railY, zMid);
      glassSide.material = glassMat;
      glassSide.metadata = { castShadow: false };
      craft.pot(`garden-conservatory-${c.id}-pot-${sideLabel}-${bay}`, x - sideDir * .45, 0, zMid, .24, .44, bay % 2 === 0);
    }
  };
  drawSideBays('w', c.westX, -1, c.westClosedBays);
  drawSideBays('e', c.eastX, 1, c.eastClosedBays);
}

function buildConservatories(scene: Scene, b: VillageBuilder, craft: Craft) {
  const glassMat = new StandardMaterial('garden-conservatory-glass-mat', scene);
  glassMat.diffuseColor = new Color3(.64, .84, .79);
  glassMat.emissiveColor = new Color3(.14, .24, .22);
  glassMat.specularColor = new Color3(.45, .55, .52);
  glassMat.alpha = .32;
  glassMat.backFaceCulling = false;
  glassMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
  for (const conservatory of GARDEN_CONSERVATORIES) buildConservatory(scene, b, craft, conservatory, glassMat);
}

/** The low west wall, its turned corner, and the planted bank that closes the south side. */
function buildEdges(scene: Scene, b: VillageBuilder, craft: Craft) {
  const { west, corner, terrace } = GARDEN_PERIMETER;
  b.box('garden-perimeter-west-coping', (west.minX + west.maxX) / 2, .73, (west.minZ + west.maxZ) / 2, .42, .08, west.maxZ - west.minZ, '#d3c4a3');
  const westReturn = [{ x: -39.7, z: -35.2 }, { x: -41.8, z: -32.8 }];
  craft.band('garden-perimeter-west-return', westReturn, .34, 0, .68, '#c2b192');
  craft.band('garden-perimeter-west-return-coping', westReturn, .42, .68, .75, '#d3c4a3');
  craft.band('garden-perimeter-corner', corner, .34, 0, .68, '#c2b192');
  craft.band('garden-perimeter-corner-coping', corner, .42, .68, .75, '#d3c4a3');
  const bank = craft.surface(MeshBuilder.CreateGround('garden-south-bank-lawn', { width: terrace.maxX - terrace.minX, height: terrace.maxZ - terrace.minZ - .3 }, scene), 'meadow', '#77855c');
  bank.position.set((terrace.minX + terrace.maxX) / 2, terrace.top + .012, (terrace.minZ + terrace.maxZ) / 2 - .15);
  b.box('garden-south-bank-coping', (terrace.minX + terrace.maxX) / 2, terrace.top - .02, terrace.maxZ - .12, terrace.maxX - terrace.minX, .1, .36, '#d3c4a3');
  for (let i = 0; i < 22; i++) craft.shrub(`garden-south-bank-shrub-${i}`, -39.4 + i * .9, terrace.top, -50.8 - craftNoise(i) * 1.1, .5 + craftNoise(i + 9) * .3, [HYDRANGEA, [], LILAC, CREAM][i % 4]);
  for (const [x, z, base] of [[-38.2, -52.4, terrace.top], [-33.4, -53, terrace.top], [-28.6, -52.3, terrace.top], [-23.8, -53, terrace.top], [-39.0, -36.5, 0], [-26.9, -38.4, 0]]) craft.cypress(`garden-cypress-${x}`, x, z, base);
  for (let i = 0; i < 9; i++) craft.shrub(`garden-corner-shrub-${i}`, -38.6 + i * 1.15, 0, -48.6 + Math.sin(i) * .25 - Math.min(0, 1.2 - i * .6) * .1, .38 + craftNoise(i + 3) * .16, [LILAC, HYDRANGEA, []][i % 3]);
}
