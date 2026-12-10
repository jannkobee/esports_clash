import { Curve3, Mesh, MeshBuilder, Vector3, VertexData, type Scene } from '@babylonjs/core';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import type { LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { buildFontessaCraft, craftNoise } from './fpsFontessaCraft.ts';
import { FONTESSA_GARDEN_BOULDER, FONTESSA_GARDEN_OLIVE } from './fpsFontessaExpansion.ts';

export const FONTESSA_GARDEN_PATHS = [
  { id: 'west', width: 1.85, points: [[-18, -30], [-27, -31.2], [-36.8, -32], [-37.65, -26], [-37.45, -19],
    [-37.5, -10], [-37.25, -5.3], [-35.65, -3.85], [-30, -3.85], [-26, -4], [-22, -4.5], [-19.6, -3.6], [-18.5, -2.2]] },
  { id: 'inner', width: 2.3, points: [[-18, -30], [-21, -26], [-22, -21], [-20.8, -16], [-23.5, -12.5], [-25, -7.2], [-22.8, -5.2], [-20.5, -2.65]] },
  { id: 'west-basin', width: 1.6, points: [[-37.57, -9], [-38.39, -5.15], [-38.9, -1.3], [-39, 5.1], [-38.95, 8.4]] },
  { id: 'cross', width: 2, points: [[-37.55, -13.05], [-35.7, -13.65], [-32.1, -13.73], [-28.8, -13.7], [-24.3, -14.5], [-21, -16]] },
] as const;

export function buildFontessaGarden(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary): void {
  const craft = buildFontessaCraft(scene, b, surfaces), { box, detail } = b;
  const paths: { points: Vector3[]; width: number }[] = [];
  for (const [layer, path] of FONTESSA_GARDEN_PATHS.entries()) {
    const points = Curve3.CreateCatmullRomSpline(path.points.map(([x, z]) => new Vector3(x, .018 + layer * .003, z)), 14, false).getPoints();
    paths.push({ points, width: path.width });
    const edges = [-1, 1].map(side => points.map((p, i) => {
      const a = points[Math.max(0, i - 1)], c = points[Math.min(points.length - 1, i + 1)];
      const dx = c.x - a.x, dz = c.z - a.z, length = Math.hypot(dx, dz);
      return new Vector3(p.x - dz / length * path.width / 2 * side, p.y, p.z + dx / length * path.width / 2 * side);
    }));
    const ribbon = craft.surface(MeshBuilder.CreateRibbon(`garden-winding-${path.id}`,
      { pathArray: edges, sideOrientation: Mesh.DOUBLESIDE }, scene), 'gravel', '#bba986');
    if (surfaces) ribbon.material = surfaces.material('gravel', '#bba986', -4);
    const vertices = ribbon.getVerticesData('position')!;
    ribbon.setVerticesData('uv', Array.from({ length: vertices.length / 3 }, (_, i) => [vertices[i * 3] / 1.8, vertices[i * 3 + 2] / 1.8]).flat());
    ribbon.metadata = { castShadow: false };
    for (const [side, edge] of edges.entries()) for (let i = 1; i < edge.length; i += 3) {
      const p = edge[i], a = edge[i - 1], c = edge[Math.min(edge.length - 1, i + 1)];
      const stone = box(`garden-path-edge-${path.id}-${side}-${i}`, p.x, .03, p.z, .19, .06, .55,
        i % 2 ? '#a39679' : '#b1a187');
      stone.rotation.y = Math.atan2(c.x - a.x, c.z - a.z);
    }
  }

  const rock = FONTESSA_GARDEN_BOULDER;
  const boulder = craft.surface(MeshBuilder.CreateSphere('garden-rounded-boulder', { diameter: 2, segments: 14 }, scene), 'concrete', '#8f897a');
  const vertices = boulder.getVerticesData('position')!;
  const indices = boulder.getIndices()!;
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i], y = vertices[i + 1], z = vertices[i + 2];
    const roughness = 1 + .045 * Math.sin(x * 7 + z * 4) * Math.cos(y * 6 - z * 3);
    vertices[i] = x * roughness;
    vertices[i + 1] = y * roughness;
    vertices[i + 2] = z * roughness;
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(vertices, indices, normals);
  boulder.setVerticesData('position', vertices);
  boulder.setVerticesData('normal', normals);
  boulder.position.set(rock.x, rock.height * .45, rock.z);
  boulder.scaling.set(rock.radius, rock.height * .55, rock.radius);
  boulder.rotation.y = .36;

  // A gnarled, spreading olive with thousands of small silver-green leaves.
  const { x: tx, z: tz } = FONTESSA_GARDEN_OLIVE;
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

  const planters = [
    { id: 'west', x: -33.5, z: -11.65, width: 5, depth: 1.7 },
    { id: 'east', x: -19.5, z: -9.65, width: 5, depth: 1.7 },
    { id: 'south', x: -32.5, z: -24.15, width: 5, depth: 1.7 },
  ];
  for (const p of planters) {
    box(`garden-planter-${p.id}-coping`, p.x, .88, p.z, p.width + .08, .1, p.depth + .08, '#d4c4a5');
    box(`garden-planter-${p.id}-soil`, p.x, .935, p.z, p.width - .25, .02, p.depth - .25, '#68583e');
    craft.planting(p.id, p.x, .93, p.z, p.width - .3, p.depth - .3, 210);
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const h = .1 + craftNoise(i * 5 + p.x) * .18;
      craft.flower(p.x - 2.1 + i * .7, 1.02 + h, p.z + side * .67, .1, side < 0 ? '#b86b88' : '#d5c28c', i);
    }
  }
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

  // Irregular grass tufts stop at the paths, so their pale curves remain clear in the overview.
  for (let i = 0; i < 950; i++) {
    const x = -39.5 + craftNoise(i * 3 + 2) * 23, z = -28.5 + craftNoise(i * 3 + 3) * 24;
    if (paths.some(path => path.points.some(p => Math.hypot(p.x - x, p.z - z) < path.width / 2 + .15))) continue;
    if (x > -29 && x < -23 && z > -20.5 && z < -15.5) continue;
    const h = .08 + craftNoise(i + 21) * .16;
    for (let blade = 0; blade < 3; blade++) craft.leaf(x, h / 2, z, h, .025,
      blade * 2.1 + i, 1.2, ['#77854d', '#8e9562', '#647c47'][i % 3]);
  }
  for (const [x, z, w, d] of [[-39, -14, 1.2, 15], [-24, -4.6, 7, 1.2], [-19, -27.8, 2, 1]]) {
    craft.planting('garden-border', x, .015, z, w, d, Math.round(w * d * 13));
  }
  craft.flush();
}
