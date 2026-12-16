import { Mesh, MeshBuilder, Vector3, type Scene } from '@babylonjs/core';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import type { LiveSolid } from './fpsLiveMapTypes.ts';
import { FONTESSA_EXHIBITION_TERRAIN } from './fpsLiveTerrain.ts';
import { LIVE_SURFACE_METRES, type LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { FONTESSA_COURT_PLANTERS, FONTESSA_COURT_TABLES, FONTESSA_EAST_GARAGE, FONTESSA_GROUND_FINISHES,
  FONTESSA_OVEN_LANE_BRIDGE, FONTESSA_OVEN_LANE_BRIDGE_BALUSTER_Z, FONTESSA_OVEN_LANE_BRIDGE_CHEEKS,
  FONTESSA_OVEN_LANE_BRIDGE_PATCHES, FONTESSA_OVEN_LANE_BRIDGE_RAIL_X, FONTESSA_OVEN_LANE_PORTAL,
  FONTESSA_SPAWN_FLOOR_Y, FONTESSA_SPAWN_RESTAURANTS, FONTESSA_SPAWN_SHOPS, FONTESSA_SPAWN_STAIRS,
  FONTESSA_TRATTORIA_PASSAGE, fontessaShopFloor } from './fpsFontessaExpansion.ts';
import { buildFontessaCraft, craftNoise } from './fpsFontessaCraft.ts';
import { buildFontessaGarden } from './fpsFontessaGarden.ts';
import { buildFontessaBakery } from './fpsFontessaBakery.ts';
import { buildFontessaBridgeScenery } from './fpsFontessaBridgeScenery.ts';
import { buildFontessaMidScenery } from './fpsFontessaMidScenery.ts';
import { buildFontessaSewerScenery } from './fpsFontessaSewerScenery.ts';

/** The approved reference's modeled masonry, planting and carpentry are built into static batches. */
export function buildFontessaExpansionScenery(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary, solids: readonly LiveSolid[] = []): void {
  const { box, detail } = b, craft = buildFontessaCraft(scene, b, surfaces);
  for (const [i, region] of FONTESSA_GROUND_FINISHES.entries()) for (const [part, rect] of FONTESSA_EXHIBITION_TERRAIN.cutPavingRect(region).entries()) {
    const width = rect.maxX - rect.minX, depth = rect.maxZ - rect.minZ;
    const floor = craft.surface(MeshBuilder.CreateGround(`${region.id}-${part}`, { width, height: depth }, scene), region.kind, region.color);
    floor.position.set((rect.minX + rect.maxX) / 2, .012, (rect.minZ + rect.maxZ) / 2);
    const metres = region.kind === 'paving' ? 1.8 : LIVE_SURFACE_METRES[region.kind];
    floor.setVerticesData('uv', [0, 0, width / metres, 0, 0, depth / metres, width / metres, depth / metres]);
    if (surfaces) floor.material = surfaces.material(region.kind, region.color, -1.3 - i * .2);
    floor.metadata = { castShadow: false };
  }

  for (const shop of FONTESSA_SPAWN_SHOPS) {
    const { id, x, face, timber, awning } = shop;
    const floor = fontessaShopFloor(id);
    const box: VillageBuilder['box'] = (name, x, y, z, w, h, d, color) => b.box(name, x, y + floor, z, w, h, d, color);
    const bay = shop.width - 1.35, entry = x - bay * .28;
    const display = x + bay * .15, displayWidth = bay * .51;
    const recess = face + .024, trim = '#d5c09b';
    box(`arrival-${id}-threshold`, x, .047, face + .17, bay, .094, .46, trim);
    box(`arrival-${id}-door-case`, entry, 1.16, recess, 1.52, 2.32, .105, trim);
    box(`arrival-${id}-door-leaf`, entry, 1.13, recess + .052, 1.31, 2.18, .085, timber);
    box(`arrival-${id}-door-glass`, entry, 1.53, recess + .1, .96, .9, .027, '#384a43');
    box(`arrival-${id}-door-kickplate`, entry, .37, recess + .1, .94, .42, .027, timber);
    box(`arrival-${id}-door-handle`, entry + .43, 1.06, recess + .153, .09, .13, .07, '#b79963');
    box(`arrival-${id}-window-case`, display, 1.57, recess, displayWidth + .16, 1.54, .105, trim);
    box(`arrival-${id}-window-dark`, display, 1.57, recess + .065, displayWidth, 1.34, .061, '#384b49');
    box(`arrival-${id}-window-shelf`, display, .95, recess + .12, displayWidth + .12, .1, .2, timber);
    for (let i = 1; i < 4; i++) box(`arrival-${id}-window-mullion-${i}`, display + (i - 2) * displayWidth / 4,
      1.58, recess + .115, .061, 1.34, .059, timber);
    if (id === 'ceramics') {
      for (let i = 0; i < 6; i++) {
        const jar = detail(MeshBuilder.CreateLathe(`arrival-showcase-pot-${i}`, {
          shape: [new Vector3(.07, 0, 0), new Vector3(.12, .07, 0), new Vector3(.105, .22 + i % 3 * .045, 0),
            new Vector3(.055, .27 + i % 3 * .045, 0), new Vector3(.065, .31 + i % 3 * .045, 0)],
          tessellation: 12,
        }, scene), ['#b27b5e', '#8b9d98', '#d2bb90'][i % 3]);
        jar.position.set(display - 1.03 + i * .38, 1, recess + .126);
      }
    } else if (id === 'grocer') {
      for (let i = 0; i < 8; i++) {
        const fruit = detail(MeshBuilder.CreateSphere(`arrival-grocer-produce-${i}`, { diameter: .155, segments: 8 },
          scene), ['#b99452', '#8b8e51', '#a66451'][i % 3]);
        fruit.position.set(display - 1.23 + i * .35, floor + 1.1 + i % 2 * .046, recess + .144);
      }
    } else if (id === 'tailor') {
      for (let i = 0; i < 5; i++) box(`arrival-tailor-fabric-${i}`, display - .9 + i * .4, 1.17 + i % 2 * .06, recess + .137,
        .26, .34 + i % 2 * .12, .13, ['#a87668', '#b9a477', '#698577', '#9a7d82'][i % 4]);
    } else {
      for (let i = 0; i < 5; i++) {
        const cup = detail(MeshBuilder.CreateCylinder(`arrival-cafe-cup-${i}`, { height: .13, diameterTop: .14,
          diameterBottom: .088, tessellation: 10 }, scene), '#d7cbbb');
        cup.position.set(display - .9 + i * .43, 1.08, recess + .147);
      }
    }
    const n = 13, rise = id === 'ceramics' ? .2 : .29, reach = id === 'cafe' ? 1.15 : .86;
    for (let stripe = 0; stripe < n; stripe++) {
      const a = x - bay / 2 + stripe * bay / n, shade = stripe % 2 ? '#ded2b4' : awning;
      const pathArray = [a, a + bay / n].map(sx => Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return new Vector3(sx, floor + 2.83 - t * rise + .06 * Math.sin(Math.PI * t), face + .045 + t * reach);
      }));
      detail(MeshBuilder.CreateRibbon(`arrival-${id}-canvas-${stripe}`, { pathArray, sideOrientation: Mesh.DOUBLESIDE }, scene), shade);
      box(`arrival-${id}-valance-${stripe}`, a + bay / n / 2, 2.80 - rise, face + reach + .049,
        bay / n, .10, .025, shade);
    }
    for (const side of [-1, 1]) craft.beam(`arrival-${id}-awning-arm-${side}`,
      new Vector3(x + side * (bay / 2 - .1), floor + 2.41, face + .06),
      new Vector3(x + side * (bay / 2 - .1), floor + 2.83 - rise, face + reach), .04, .04, '#5d5f4c');
    craft.pot(`arrival-${id}-entrance-planter`, x + shop.width / 2 - .53, floor, face + .44, .24, .45, id !== 'ceramics');
  }

  for (const restaurant of FONTESSA_SPAWN_RESTAURANTS) {
    if (restaurant.id === 'trattoria') continue;
    const { id, facing, minX, maxX, minZ, maxZ } = restaurant;
    const longitudinal = facing === 'south';
    const x = longitudinal ? (minX + maxX) / 2 : minX;
    const z = longitudinal ? minZ : (minZ + maxZ) / 2;
    const frameWidth = longitudinal ? 3.6 : 4.68, display = -frameWidth * .16, door = frameWidth * .32;
    const tint = id === 'pasticceria' ? '#8b6250' : '#527064';
    const place = (key: string, u: number, y: number, v: number, w: number, h: number, d: number, color: string) =>
      box(`arrival-${id}-${key}`, x + (longitudinal ? u : -v), y + FONTESSA_SPAWN_FLOOR_Y, z + (longitudinal ? -v : u),
        longitudinal ? w : d, h, longitudinal ? d : w, color);
    place('shop-case', 0, 1.195, .045, frameWidth, 2.35, .102, '#c9b293');
    place('shop-display', display, 1.35, .105, frameWidth * .54, 1.64, .025, '#3d5049');
    place('shop-wood-panel', display, .33, .115, frameWidth * .54, .4, .065, tint);
    place('shop-shelf', display, .78, .171, frameWidth * .54 + .085, .09, .2, '#a18c68');
    place('restaurant-door', door, 1.165, .116, 1.056, 2.24, .084, tint);
    place('restaurant-door-pane', door, 1.57, .171, .79, 1.13, .035, '#445550');
    place('restaurant-door-handle', door - .365, 1.045, .22, .062, .15, .06, '#b29a66');
    for (let i = -1; i <= 1; i++) place(`shop-mullion-${i}`, display + i * frameWidth * .177,
      1.35, .13, .061, 1.66, .062, tint);
    place('shop-transom', display, 1.943, .152, frameWidth * .54, .055, .055, tint);
    for (let i = 0; i < 6; i++) {
      const dx = display - frameWidth * .222 + i * frameWidth * .088;
      const cup = detail(MeshBuilder.CreateCylinder(`arrival-${id}-display-pot-${i}`, {
        height: .125 + (i % 2) * .08, diameterTop: .15, diameterBottom: .105, tessellation: 10,
      }, scene), ['#cbbf9e', '#9d8865', '#839188'][i % 3]);
      cup.position.set(x + (longitudinal ? dx : -.212), FONTESSA_SPAWN_FLOOR_Y + .91 + (i % 2) * .04, z + (longitudinal ? -.212 : dx));
    }
    if (longitudinal) {
      for (let stripe = 0; stripe < 11; stripe++) {
        const mesh = place(`shop-awning-${stripe}`, -frameWidth / 2 + (stripe + .5) * frameWidth / 11,
          2.758, .43, frameWidth / 11 - .002, .033, .81, stripe % 2 ? '#dcd0b3' : tint);
        mesh.rotation.x = -.21;
      }
    }
  }

  for (const planter of FONTESSA_COURT_PLANTERS) {
    const { id, x, z, width, depth } = planter;
    const height = planter.height + FONTESSA_SPAWN_FLOOR_Y;
    const outer = id === 'trattoria' ? -1 : 1;
    box(`arrival-court-planter-${id}-cap`, x, height - .045, z, width + .065, .12, depth + .065, '#d1bb97');
    box(`arrival-court-planter-${id}-soil`, x, height + .017, z, width - .24, .026, depth - .22, '#6e6146');
    craft.planting(id, x, height + .025, z, width - .24, depth - .23, 110);
    const bx = x + outer * 1.06, tileZ = id === 'trattoria' ? z - 1.25 : z - 1.75;
    for (let i = 0; i < 3; i++) box(`arrival-${id}-stacked-service-box-${i}`, bx, FONTESSA_SPAWN_FLOOR_Y + .16 + i * .276, tileZ,
      .5 - i * .035, .27, .6 - i * .035, ['#9d7953', '#a6895e', '#ae8d68'][i]);
    const postRange = id === 'trattoria' ? [z - .91, z + .91] : [z - 1.37, z + 1.37];
    for (const [j, lampZ] of postRange.entries()) {
      const px = outer * 8.22;
      box(`arrival-${id}-canopy-post-boot-${j}`, px, FONTESSA_SPAWN_FLOOR_Y + .15, lampZ, .28, .3, .27, '#b4a486');
      box(`arrival-${id}-canopy-lantern-glass-${j}`, px + outer * .11, 2.42, lampZ, .15, .232, .16, '#d6b076');
      box(`arrival-${id}-canopy-lantern-cap-${j}`, px + outer * .11, 2.57, lampZ, .22, .078, .23, '#535a49');
      box(`arrival-${id}-canopy-lantern-base-${j}`, px + outer * .11, 2.285, lampZ, .22, .052, .23, '#535a49');
    }
  }
  for (const stair of FONTESSA_SPAWN_STAIRS) {
    const w = stair.maxX - stair.minX, x = (stair.minX + stair.maxX) / 2;
    const treads = FONTESSA_EXHIBITION_TERRAIN.groundPatches.filter(p => p.id?.startsWith(`${stair.id}-stair-`));
    for (const tread of treads) {
      box(`${tread.id}-nosing`, x, tread.height - .031, tread.minZ + .025,
        w, .06, .07, '#d0bda1').metadata = { castShadow: false };
    }
    for (const side of [-1, 1]) {
      const railX = x + side * (w / 2 - .075), startZ = stair.minZ + .22, endZ = stair.maxZ - .19;
      const startY = FONTESSA_EXHIBITION_TERRAIN.groundHeight({ x: railX, z: startZ }) + .91;
      craft.beam(`${stair.id}-bronze-handrail-${side}`, new Vector3(railX, startY, startZ),
        new Vector3(railX, .91, endZ), .068, .066, '#536756');
      for (const [i, z] of [startZ, endZ - 1.22, endZ].entries()) {
        const floor = FONTESSA_EXHIBITION_TERRAIN.groundHeight({ x: railX, z });
        box(`${stair.id}-handrail-newel-${side}-${i}`, railX, floor + .434, z, .075, .868, .075, '#536756');
      }
    }
  }
  {
    const p = FONTESSA_TRATTORIA_PASSAGE, depth = p.maxZ - p.minZ, spanZ = (p.minZ + p.maxZ) / 2;
    const westTreads = FONTESSA_EXHIBITION_TERRAIN.groundPatches.filter(g => g.id?.startsWith('arrival-garden-west-stair-'));
    for (const tread of westTreads) {
      box(`${tread.id}-nosing`, tread.maxX - .025, tread.height - .031, spanZ,
        .07, .06, depth, '#d0bda1').metadata = { castShadow: false };
    }
    for (const side of [-1, 1]) {
      const railZ = spanZ + side * (depth / 2 - .08), startX = p.maxX - .18, endX = p.stairMinX + .18;
      const startY = FONTESSA_EXHIBITION_TERRAIN.groundHeight({ x: startX, z: railZ }) + .91;
      craft.beam(`arrival-garden-west-handrail-rail-${side}`, new Vector3(startX, startY, railZ),
        new Vector3(endX, .91, railZ), .068, .066, '#536756');
      for (const [i, x] of [startX, (startX + endX) / 2, endX].entries()) {
        const floor = FONTESSA_EXHIBITION_TERRAIN.groundHeight({ x, z: railZ });
        box(`arrival-garden-west-handrail-rail-post-${side}-${i}`, x, floor + .434, railZ, .075, .868, .075, '#536756');
      }
    }
    // Dressed stone portal fasciae, ceiling rafters, wall lanterns & parapet coping on the Trattoria West Arch.
    box('arrival-trattoria-sottoportego-kerb-top', (p.minX + p.maxX) / 2, p.top + .03, spanZ,
      p.maxX - p.minX + .06, .06, depth + .06, '#d6c6a6');
    for (const [tag, px] of [['east', p.maxX + .018], ['west', p.minX - .018]] as const) {
      box(`arrival-trattoria-sottoportego-kerb-lintel-${tag}`, px, p.clearHeight + .09, spanZ,
        .036, .18, depth + .24, '#d8c9aa');
    }
    for (const x of [-16.7, -15.3, -13.9, -12.5, -11.1]) {
      box(`arrival-trattoria-sottoportego-rafter-${x}`, x, p.clearHeight - .05, spanZ, .14, .10, depth - .04, '#725239')
        .metadata = { castShadow: false, cutawayRoof: true };
    }
    for (const side of [-1, 1]) {
      craft.lantern(`arrival-trattoria-arch-lantern-${side}`, -13.8, 2.25, side < 0 ? p.minZ + .02 : p.maxZ - .02, 0, -side);
    }
  }
  for (const { id, x, z } of FONTESSA_COURT_TABLES) {
    box(`arrival-court-${id}-linen`, x, FONTESSA_SPAWN_FLOOR_Y + .818, z, .31, .019, .66, id === 'west' ? '#b77763' : '#788b77');
    for (const side of [-1, 1]) {
      const saucer = detail(MeshBuilder.CreateCylinder(`arrival-court-${id}-saucer-${side}`,
        { height: .023, diameter: .175, tessellation: 16 }, scene), '#e2d7bd');
      saucer.position.set(x, FONTESSA_SPAWN_FLOOR_Y + .842, z + side * .187);
      const cup = detail(MeshBuilder.CreateCylinder(`arrival-court-${id}-cup-${side}`,
        { height: .075, diameterTop: .092, diameterBottom: .06, tessellation: 12 }, scene), '#d0c0a1');
      cup.position.set(x, FONTESSA_SPAWN_FLOOR_Y + .882, z + side * .187);
    }
  }
  // The delivery yard becomes a working covered shelter, with a handcart, coopered barrels and stacked goods.
  for (const x of [23.2, 27.8]) {
    const brace = craft.beam(`delivery-shelter-brace-${x}`, new Vector3(x, 2.2, -22.8), new Vector3(x, 3.25, -21.6), .13, .14, '#8d6c48');
    brace.metadata = { cutawayRoof: true };
  }
  for (const [x, z] of [[24, -19], [25.1, -19.1], [27.2, -19.5]]) {
    const barrel = craft.surface(MeshBuilder.CreateLathe(`delivery-coopered-barrel-${x}`, {
      shape: [new Vector3(.34, 0, 0), new Vector3(.4, .2, 0), new Vector3(.44, .55, 0), new Vector3(.4, .9, 0), new Vector3(.34, 1.05, 0)],
      tessellation: 18, cap: Mesh.CAP_ALL,
    }, scene), 'timber', '#9b784c');
    barrel.position.set(x, 0, z);
    for (const y of [.12, .32, .8, .98]) {
      const hoop = detail(MeshBuilder.CreateTorus(`delivery-barrel-hoop-${x}-${y}`, { diameter: y < .2 || y > .9 ? .74 : .84, thickness: .045, tessellation: 20 }, scene), '#555b48');
      hoop.position.set(x, y, z);
    }
  }
  box('market-olive-bin-cap', 27.45, 1.265, 25.8, 1.53, .079, 1.94, '#a78a63');
  for (let i = 0; i < 5; i++) box(`market-olive-bin-front-board-${i}`,
    26.86 + i * .295, .68, 24.833, .278, .92, .042, i % 2 ? '#886c50' : '#997a55');
  for (let i = 0; i < 3; i++) craft.pot(`market-olive-bin-urn-${i}`,
    27.17 + i % 2 * .46, 1.31, 25.29 + i * .49, .19 + i % 2 * .055, .34 + i * .04, i === 1);
  for (const side of [-1, 1]) {
    const wheel = detail(MeshBuilder.CreateTorus(`delivery-cart-wheel-${side}`, { diameter: 1.05, thickness: .08, tessellation: 24 }, scene), '#5b4b36');
    wheel.rotation.z = Math.PI / 2; wheel.position.set(20.1 + side * 1.25, .55, -21.65);
    for (let spoke = 0; spoke < 10; spoke++) {
      const a = spoke * Math.PI / 5;
      craft.beam(`delivery-cart-spoke-${side}-${spoke}`, wheel.position,
        new Vector3(wheel.position.x, .55 + Math.cos(a) * .47, -21.65 + Math.sin(a) * .47), .045, .045, '#96774b');
    }
    craft.beam(`delivery-cart-shaft-${side}`, new Vector3(20.1 + side * .8, .8, -22.5), new Vector3(20.1 + side * .8, .6, -24), .08, .09, '#876744');
  }
  for (let slat = 0; slat < 5; slat++) box(`delivery-cart-side-board-${slat}`, 20.1, .7 + slat * .12, -20.76, 2.2, .1, .08, slat % 2 ? '#a28256' : '#947148');
  craft.pot('delivery-yard-olive-urn', 28.8, 0, -23.4, .4, .65, false);
  // Non-accessible Mediterranean Carriage House / Cooperage Garage ("Rimessa") filling the east dead spot.
  {
    const g = FONTESSA_EAST_GARAGE;
    const face = g.minX;
    const midZ = (g.minZ + g.maxZ) / 2;
    const spanZ = g.maxZ - g.minZ;
    box('east-garage-plinth', face - .04, .42, midZ, .14, .84, spanZ + .08, '#b5a388');
    box('east-garage-cornice', face - .07, g.height - .14, midZ, .22, .22, spanZ + .18, '#d4c09e');
    for (const z of [g.minZ + .22, g.maxZ - .22]) {
      for (let row = 0; row < 12; row++) {
        box(`east-garage-quoin-${z}-${row}`, face - .045, .22 + row * .43, z, .12, .40, row % 2 ? .36 : .52,
          row % 2 ? '#cbb696' : '#d8c5a5');
      }
    }
    // Two large arched closed double carriage-house doors with iron strap hinges & stone wheel-guards.
    for (const [di, dz] of [-19.4, -14.4].entries()) {
      const doorW = 3.1;
      craft.arch(`east-garage-door-arch-${di}`, 'z', dz - doorW / 2, dz + doorW / 2, face - .16, .16,
        2.35, .58, 3.25, '#ceb99a', true, 'stone');
      box(`east-garage-door-recess-${di}`, face - .035, 1.48, dz, .09, 2.9, doorW - .06, '#5c422e');
      for (let p = 0; p < 10; p++) {
        const pz = dz - doorW / 2 + .18 + p * (doorW - .36) / 9;
        box(`east-garage-door-plank-${di}-${p}`, face - .085, 1.32, pz, .04, 2.6, .27, p % 2 ? '#73533a' : '#684a33');
      }
      box(`east-garage-door-seam-${di}`, face - .105, 1.32, dz, .035, 2.62, .055, '#3b2c20');
      for (const y of [.62, 1.95]) {
        box(`east-garage-strap-${di}-${y}`, face - .112, y, dz, .03, .095, doorW - .24, '#3e463f');
      }
      for (const side of [-1, 1]) {
        const pull = detail(MeshBuilder.CreateTorus(`east-garage-ring-${di}-${side}`, {
          diameter: .16, thickness: .028, tessellation: 14,
        }, scene), '#b6975d');
        pull.rotation.y = Math.PI / 2;
        pull.position.set(face - .13, 1.24, dz + side * .22);
        // Carved stone wheel-guard bollards (paracarro) flanking each carriage-house jamb.
        const guard = detail(MeshBuilder.CreateCylinder(`east-garage-wheelguard-${di}-${side}`, {
          height: .72, diameterTop: .26, diameterBottom: .42, tessellation: 12,
        }, scene), '#c3b296');
        guard.position.set(face - .24, .36, dz + side * (doorW / 2 + .24));
      }
    }
    // Upper hayloft shuttered loading hatch with projecting oak hoist beam & iron pulley wheel.
    box('east-garage-hayloft-frame', face - .05, 4.18, midZ, .14, 1.44, 1.56, '#d3bf9e');
    box('east-garage-hayloft-door', face - .10, 4.18, midZ, .07, 1.24, 1.34, '#566d5e');
    box('east-garage-hayloft-sill', face - .09, 3.44, midZ, .24, .12, 1.72, '#d8c5a4');
    craft.beam('east-garage-hoist-beam', new Vector3(face + .1, 5.12, midZ), new Vector3(face - 1.15, 5.12, midZ), .14, .14, '#735339');
    craft.beam('east-garage-hoist-brace', new Vector3(face - .02, 4.45, midZ), new Vector3(face - .78, 5.08, midZ), .09, .09, '#735339');
    const pulley = detail(MeshBuilder.CreateTorus('east-garage-hoist-pulley', {
      diameter: .32, thickness: .05, tessellation: 16,
    }, scene), '#444c44');
    pulley.position.set(face - .98, 4.92, midZ);
    // Painted civic plaque & coopered oak wine barrels tucked by the south corner.
    box('east-garage-sign-board', face - .07, 3.32, -19.4, .06, .34, 2.2, '#41574e');
    box('east-garage-sign-trim', face - .05, 3.32, -19.4, .05, .42, 2.3, '#cbb693');
    for (const [bi, bz] of [-22.1, -21.25].entries()) {
      const barrel = craft.surface(MeshBuilder.CreateLathe(`east-garage-barrel-${bi}`, {
        shape: [new Vector3(.32, 0, 0), new Vector3(.38, .22, 0), new Vector3(.41, .52, 0), new Vector3(.38, .85, 0), new Vector3(.32, .98, 0)],
        tessellation: 16, cap: Mesh.CAP_ALL,
      }, scene), 'timber', '#926f47');
      barrel.position.set(face - .52, 0, bz);
    }
  }
  for (const [i, trunk] of solids.filter(w => w.id.startsWith('village-tree-')).entries()) {
    craft.tree(trunk.id, (trunk.minX + trunk.maxX) / 2, (trunk.minZ + trunk.maxZ) / 2,
      trunk.height, 3.4, i * 73 + 21);
  }
  for (const bank of solids.filter(w => /^(south-quay-|north-quay-|west-canal-end)/.test(w.id))) {
    const width = bank.maxX - bank.minX, depth = bank.maxZ - bank.minZ;
    for (let i = 0, count = Math.ceil(Math.max(width, depth) / .82); i < count; i++) {
      const offset = (i + .5) / count, alongX = width > depth;
      box(`quay-dressed-cap-${bank.id}-${i}`, alongX ? bank.minX + offset * width : (bank.minX + bank.maxX) / 2,
        bank.height - .04, alongX ? (bank.minZ + bank.maxZ) / 2 : bank.minZ + offset * depth,
        (alongX ? width / count - .012 : width + .07), .095, (alongX ? depth + .07 : depth / count - .012),
        i % 4 ? '#c6b698' : '#d3c2a4');
    }
  }
  const portal = FONTESSA_OVEN_LANE_PORTAL;
  const centre = (portal.from + portal.to) / 2;
  craft.arch('oven-lane-market-portal', portal.along, portal.from, portal.to, portal.face, portal.depth,
    portal.spring, portal.rise, portal.top, '#c3aa87', true);
  for (const z of [portal.from - .14, portal.to + .14]) {
    box(`oven-lane-portal-base-${z}`, portal.face + portal.depth / 2, .2, z, .43, .38, .32, '#b6a283');
    box(`oven-lane-portal-capital-${z}`, portal.face + portal.depth / 2, 2.27, z, .47, .13, .36, '#d0bb96');
  }
  box('oven-lane-portal-capstone', portal.face + portal.depth / 2, portal.top - .025, centre, .48, .13, 2.75, '#c7b291');
  // Keep the lanes clear and put street furniture against the walls and quay.
  for (const [name, x, z, side] of [
    ['bake-south', 30.35, -5.25, 1], ['bake-turn', 30.35, 10.95, 1],
    ['oven-store', 35.8, 4.4, -1], ['oven-house', 33.52, 8.28, -1],
    ['garden-bank', -34.8, -7.55, -1], ['garden-workshop', -35.25, -19.2, -1],
    ['civic-return', -4.58, 14.6, 1],
  ] as const) {
    const px = x + side * .27;
    box(`fontessa-lantern-plate-${name}`, x + side * .025, 2.71, z, .075, .32, .16, '#425245');
    craft.beam(`fontessa-lantern-brace-${name}`, new Vector3(x + side * .04, 2.57, z),
      new Vector3(px, 2.8, z), .048, .052, '#45564a');
    box(`fontessa-lantern-arm-${name}`, x + side * .16, 2.88, z, .31, .055, .052, '#435447');
    box(`fontessa-lantern-glass-${name}`, px, 2.64, z, .128, .22, .14, '#d4ab68');
    box(`fontessa-lantern-sill-${name}`, px, 2.51, z, .21, .07, .22, '#435447');
    for (const xx of [-1, 1]) for (const zz of [-1, 1]) box(`fontessa-lantern-rib-${name}-${xx}-${zz}`,
      px + xx * .076, 2.65, z + zz * .08, .024, .235, .024, '#435447');
    const hood = detail(MeshBuilder.CreateCylinder(`fontessa-lantern-hood-${name}`,
      { height: .115, diameterTop: .056, diameterBottom: .29, tessellation: 4 }, scene), '#435447');
    hood.rotation.y = Math.PI / 4;
    hood.position.set(px, 2.816, z);
  }
  for (const [i, z] of [-5.45, -2.85, -.25, 2.35, 4.95, 7.55, 10.15].entries()) {
    box(`oven-lane-gutter-${i}`, 30.6, .023, z, .17, .028, 2.58, '#8f8871');
    if (i % 2 === 0) for (let j = 0; j < 5; j++) box(`oven-lane-drain-grate-${i}-${j}`,
      30.6, .046, z + (j - 2) * .092, .18, .017, .043, '#656853');
  }
  for (let i = 0; i < 7; i++) box(`oven-lane-bench-slat-${i}`, 30.74, .5, -3.8 + i * .207,
    .61, .06, .185, i % 2 ? '#997954' : '#8a6e4d');
  for (let i = 0; i < 6; i++) box(`oven-lane-delivery-bin-stave-${i}`, 35.145 + i * .18, .52, 11.66,
    .166, .79, .048, i % 2 ? '#b18f67' : '#9e7d59');
  box('oven-lane-delivery-bin-lid', 35.59, .994, 11.27, 1.13, .077, .79, '#a58a65');
  for (const x of [35.25, 35.89]) box(`oven-lane-delivery-bin-band-${x}`, x, .515, 11.69, .042, .75, .025, '#646857');
  for (const [x, z, r] of [[30.7, 7.3, .24], [30.8, 11.88, .28], [34.18, 11.31, .32],
    [-34.87, -8.85, .28], [-29.22, -4.98, .23]] as const) {
    craft.pot(`fontessa-lane-planter-${x}-${z}`, x, 0, z, r, .49);
  }
  for (const [x, z, width, depth] of [[-39.1, 6.5, 1.6, 5.5], [-39, 30, 2.6, 4],
    [37, 11.6, 3.7, 3.6], [39, 22.7, 2.1, 5.5], [-32, 40, 1.1, 5.6], [28, 38, 4.5, 2.2]]) {
    craft.planting('quayside-and-courtyard-planting', x, .015, z, width, depth, Math.round(width * depth * 23));
  }

  // Low planting frames the arrival street without narrowing its exits.
  for (const [x, z, width, depth] of [
    [26.8, -40.5, 1.8, 14], [24.5, -48, 1.3, 5], [-34.8, 19, 1.2, 12],
    [10, 40, 2, 1.5], [32.5, 31, 2, 3],
  ]) craft.planting('village-flowering-margin', x, .015, z, width, depth, Math.round(width * depth * 17));
  for (const [x, z] of [[26.5, -33.4], [25, -40]]) {
    craft.pot(`arrival-cypress-pot-${x}`, x, 0, z, .4, .6, false);
    craft.cypress(`arrival-cypress-${x}`, x, z);
  }
  for (let stone = 0; stone < 18; stone++) {
    const x = 18 + stone * .55, z = -31 + Math.sin(stone / 17 * Math.PI) * .4;
    const pad = box(`arrival-path-stone-${stone}`, x, .035, z, .52, .07, 1.5, stone % 3 ? '#b8ac8e' : '#c8bba0');
    pad.rotation.y = Math.sin(stone * .7) * .08;
  }
  // Option A sealed Mid-West courtyard cosmetics: tile copings, closed Mid carriage gate, olive tree, cypresses, fountain & lean-tos.
  const tileCoping = (id: string, minX: number, maxX: number, minZ: number, maxZ: number, baseY: number) => {
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, w = maxX - minX, d = maxZ - minZ;
    const base = box(`mid-courtyard-coping-base-${id}`, cx, baseY + .045, cz, w, .09, d, '#b36a48');
    if (surfaces) base.material = surfaces.material('clay', '#b36a48');
    const ridgeW = w > d ? w - .04 : w * .52, ridgeD = d > w ? d - .04 : d * .52;
    const ridge = box(`mid-courtyard-coping-ridge-${id}`, cx, baseY + .115, cz, ridgeW, .06, ridgeD, '#a35d3f');
    if (surfaces) ridge.material = surfaces.material('clay', '#a35d3f');
  };
  tileCoping('east', -2.45, -1.97, -11.98, -8.02, 3.60);
  tileCoping('south-east', -4.95, -4.47, -20.48, -18.02, 3.60);
  tileCoping('south-west', -15.10, -12.55, -20.95, -20.47, 3.60);
  tileCoping('sw-return', -15.10, -14.63, -20.95, -18.02, 3.60);
  tileCoping('north', -15.10, -7.52, -3.08, -2.60, 3.40);
  tileCoping('northwest', -15.10, -14.63, -6.28, -2.60, 3.40);
  tileCoping('divider', -9.98, -7.52, -12.17, -11.75, 2.35);

  // Closed arched timber carriage gate set flush into the Mid-street face of mid-courtyard-east-wall.
  box('mid-courtyard-gate-sill', -1.98, .05, -10.0, .08, .10, 2.10, '#d5c5a7');
  for (const dz of [-1.00, 1.00]) box(`mid-courtyard-gate-jamb-${dz}`, -1.98, 1.24, -10.0 + dz, .08, 2.38, .22, '#d8c9ac');
  box('mid-courtyard-gate-lintel', -1.98, 2.52, -10.0, .09, .22, 2.22, '#d8c9ac');
  const gateLeaf = box('mid-courtyard-gate-leaf', -1.99, 1.24, -10.0, .04, 2.30, 1.76, '#5c4330');
  if (surfaces) gateLeaf.material = surfaces.material('timber', '#5c4330');
  box('mid-courtyard-gate-mullion', -1.975, 1.24, -10.0, .04, 2.30, .07, '#453224');
  for (const hy of [.52, 1.82]) box(`mid-courtyard-gate-hinge-${hy}`, -1.97, hy, -10.0, .03, .05, 1.66, '#39403c');

  // Interior greenery & courtyard props inside the inaccessible walled block.
  craft.cypress('mid-courtyard-cypress-south', -8.8, -18.6);
  craft.cypress('mid-courtyard-cypress-mid', -8.8, -13.9);
  box('mid-courtyard-olive-planter-kerb', -7.8, .21, -9.8, 1.55, .42, 1.55, '#cbb998');
  box('mid-courtyard-olive-planter-soil', -7.8, .38, -9.8, 1.32, .10, 1.32, '#65513b');
  craft.tree('mid-courtyard-olive-tree', -7.8, -9.8, 2.3, 1.85, 41);

  const basin = detail(MeshBuilder.CreateCylinder('mid-courtyard-fountain-planter-basin', { diameter: 1.65, height: .58, tessellation: 14 }, scene), '#c8b89b');
  basin.position.set(-5.2, .29, -10.1);
  if (surfaces) basin.material = surfaces.material('stone', '#c8b89b');
  const water = detail(MeshBuilder.CreateDisc('mid-courtyard-fountain-water', { radius: .66, tessellation: 14 }, scene), '#4c8a88');
  water.rotation.x = Math.PI / 2; water.position.set(-5.2, .59, -10.1);
  const fountStem = detail(MeshBuilder.CreateCylinder('mid-courtyard-fountain-stem', { diameter: .32, height: .92, tessellation: 10 }, scene), '#d5c6a7');
  fountStem.position.set(-5.2, .46, -10.1);
  const fountBowl = detail(MeshBuilder.CreateCylinder('mid-courtyard-fountain-bowl', { diameterTop: .72, diameterBottom: .28, height: .20, tessellation: 12 }, scene), '#d5c6a7');
  fountBowl.position.set(-5.2, .94, -10.1);

  for (const [tag, z] of [['south', -16.1], ['north', -7.6]] as const) {
    const roof = box(`mid-courtyard-eave-roof-${tag}`, -9.45, 2.74, z, 1.12, .12, 2.2, '#b36a48');
    roof.rotation.z = -.24;
    if (surfaces) roof.material = surfaces.material('clay', '#b36a48');
    for (const dz of [-.92, .92]) box(`mid-courtyard-eave-post-${tag}-${dz}`, -8.98, 1.34, z + dz, .10, 2.68, .10, '#7a5b3f');
  }
  box('mid-courtyard-bench', -12.2, .24, -5.55, 1.75, .48, .50, '#8b6a48');
  for (const [x, z, r] of [[-3.2, -11.4, .26], [-3.8, -8.6, .24], [-7.0, -11.4, .25],
    [-9.4, -18.0, .28], [-10.8, -5.4, .24], [-13.8, -5.2, .27], [-13.6, -3.7, .25]] as const) {
    craft.pot(`mid-courtyard-pot-${x}-${z}`, x, 0, z, r, .48);
  }
  box('arrival-forecourt-planter-kerb', -10.1, .69, -30.625, 3.66, .06, 1.11, '#d5c5a5');
  box('arrival-forecourt-planter-soil', -10.1, .70, -30.625, 3.36, .02, .84, '#68583e');
  craft.planting('forecourt', -10.1, .71, -30.625, 3.2, .75, 90);
  craft.cypress('arrival-forecourt-cypress', -11.3, -30.62, .70);
  craft.pot('arrival-wing-pot-w', -15.75, 0, -27.25, .25, .45);
  craft.pot('arrival-wing-pot-e', -12.85, 0, -27.25, .25, .45);
  craft.flush();
  buildFontessaMidScenery(scene, b, surfaces);
  buildFontessaSewerScenery(scene, b, surfaces);
  buildFontessaBridgeScenery(scene, b, surfaces);
  buildFontessaGarden(scene, b, surfaces);
  buildFontessaBakery(scene, b, surfaces);
  const bridgeX = (FONTESSA_OVEN_LANE_BRIDGE.minX + FONTESSA_OVEN_LANE_BRIDGE.maxX) / 2;
  for (const patch of FONTESSA_OVEN_LANE_BRIDGE_PATCHES) {
    if (patch.height <= 0) continue;
    const tread = box(patch.id!, bridgeX, patch.height / 2, (patch.minZ + patch.maxZ) / 2,
      patch.maxX - patch.minX, patch.height, patch.maxZ - patch.minZ,
      patch.surface === 'wood' ? '#805f40' : '#c1b194');
    if (surfaces) tread.material = surfaces.material(patch.surface === 'wood' ? 'timber' : 'stone',
      patch.solidColor ?? (patch.surface === 'wood' ? '#805f40' : '#c1b194'));
    tread.metadata = { castShadow: false };
  }
  for (const x of FONTESSA_OVEN_LANE_BRIDGE_RAIL_X) {
    const rail = box(`oven-lane-bridge-rail-${x}`, x, 1.31,
      (FONTESSA_OVEN_LANE_BRIDGE.minZ + FONTESSA_OVEN_LANE_BRIDGE.maxZ) / 2,
      .09, .08, FONTESSA_OVEN_LANE_BRIDGE.maxZ - FONTESSA_OVEN_LANE_BRIDGE.minZ, '#536854');
    if (surfaces) rail.material = surfaces.material('metal', '#536854');
    for (const z of FONTESSA_OVEN_LANE_BRIDGE_BALUSTER_Z) {
      const post = box(`oven-lane-bridge-baluster-${x}-${z}`, x, .73, z, .07, 1.1, .07, '#536854');
      if (surfaces) post.material = surfaces.material('metal', '#536854');
    }
  }
  for (const cheek of FONTESSA_OVEN_LANE_BRIDGE_CHEEKS) {
    const stone = box(`oven-lane-bridge-quay-cheek-${cheek.id}`, cheek.x, .18, cheek.z, .42, .36, .24, '#bca98b');
    if (surfaces) stone.material = surfaces.material('stone', '#bca98b');
  }
}
