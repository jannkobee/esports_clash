import { MeshBuilder, Vector3, type Scene } from '@babylonjs/core';
import {
  FONTESSA_A_CIVIC_PLANTER, FONTESSA_A_CRATES, FONTESSA_ANNEX_DOORS, FONTESSA_ARCADE, FONTESSA_ARCADE_FURNITURE,
  FONTESSA_ARCADE_PIERS, FONTESSA_ARCADE_WINDOWS, FONTESSA_CUSTOMS_BOOTH, FONTESSA_EXCHANGE,
  FONTESSA_MARKET_ANNEX, FONTESSA_MARKET_SERVICE_DOORS, FONTESSA_QUAY_RAILS,
} from './fpsFontessaExpansion.ts';
import { buildFontessaCraft } from './fpsFontessaCraft.ts';
import type { LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import {
  FONTESSA_A_ALLEY_DOOR, FONTESSA_A_CLOSED_LANE, FONTESSA_A_GALLERY_BAYS, FONTESSA_A_PLANTER as planter, FONTESSA_HEAVEN_HOUSE as lookout, FONTESSA_HEAVEN_LINKS,
  FONTESSA_HEAVEN_PARAPET_Y as parapetY, FONTESSA_HEAVEN_REAR_DOOR as rearDoor, FONTESSA_HEAVEN_REAR_WING as rearWing,
  FONTESSA_HEAVEN_SILL as sill,
  FONTESSA_HEAVEN_TOP_OF_PORTAL as header, FONTESSA_HEAVEN_TOWN_HALL as hall,
} from './fpsFontessaAHeaven.ts';

export function buildFontessaMidScenery(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary): void {
  const { box, detail } = b, craft = buildFontessaCraft(scene, b, surfaces);

  const lantern = (id: string, x: number, y: number, z: number, dx: number, dz: number) => {
    const frontX = x + dx * .245, frontZ = z + dz * .245;
    box(`${id}-backplate`, x + dx * .02, y + .15, z + dz * .02,
      dx ? .07 : .18, .34, dz ? .07 : .18, '#4a5044');
    craft.beam(`${id}-wrought-brace`, new Vector3(x + dx * .045, y + .05, z + dz * .045),
      new Vector3(frontX, y + .28, frontZ), .049, .049, '#4e5848');
    box(`${id}-base`, frontX, y - .095, frontZ, .202, .059, .202, '#444a3f');
    box(`${id}-amber-pane`, frontX, y + .024, frontZ, .164, .205, .164, '#d2aa68');
    for (const a of [-1, 1]) for (const c of [-1, 1]) box(`${id}-rib-${a}-${c}`,
      frontX + a * .088, y + .03, frontZ + c * .088, .024, .227, .024, '#444b40');
    const hood = detail(MeshBuilder.CreateCylinder(`${id}-cap`,
      { height: .125, diameterTop: .066, diameterBottom: .31, tessellation: 4 }, scene), '#465044');
    hood.rotation.y = Math.PI / 4;
    hood.position.set(frontX, y + .187, frontZ);
  };

  // Sealed ground-level Mid-to-B alley reads as dressed blind arches with recessed stonework & iron grilles.
  for (const door of FONTESSA_MARKET_SERVICE_DOORS) {
    const { id, along, from, to, face, depth, spring, rise, top } = door;
    craft.arch(`market-service-${id}-blind-arch`, along, from, to, face, depth, spring, rise, top, '#d0bca0', true, 'stone');
    const side = id === 'mid' ? -1 : 1, exterior = side < 0 ? face : face + depth;
    const centerZ = (from + to) / 2, span = to - from;
    box(`market-service-${id}-blind-recess`, exterior + side * .018, 1.3, centerZ, .06, 2.38, span - .08, '#9f907a');
    box(`market-service-${id}-blind-plinth`, exterior + side * .038, .36, centerZ, .09, .72, span + .12, '#b6a58a');
    box(`market-service-${id}-blind-sill`, exterior + side * .05, 1.48, centerZ, .13, .09, span - .12, '#cbb89b');
    for (let g = 0; g < 5; g++) {
      const gz = from + .25 + (span - .5) * g / 4;
      box(`market-service-${id}-blind-grille-${g}`, exterior + side * .055, 1.94, gz, .03, .84, .03, '#465249');
    }
    for (const [end, z] of [[-1, from - .08], [1, to + .08]]) {
      for (let row = 0; row < 5; row++) box(`market-service-${id}-jamb-${end}-${row}`,
        exterior + side * .035, (row + .5) * spring / 5, z, .108, spring / 5 - .012, .185,
        row % 2 ? '#cbb89b' : '#d6c4a8');
    }
    lantern(`market-service-${id}-lantern`, exterior, 2.43, to + .19, side, 0);
  }

  const exchange = FONTESSA_EXCHANGE, entry = (exchange.minX + exchange.maxX) / 2, south = exchange.minZ;
  box('exchange-goods-door-recess', entry, 1.58, south - .055, 3.12, 3.16, .06, '#54473a');
  craft.arch('exchange-goods-arch', 'x', entry - 1.54, entry + 1.54, south - .155, .155, 2.45, .6, 3.42, '#c9b49a');
  for (const sign of [-1, 1]) {
    box(`exchange-door-reveal-${sign}`, entry + sign * 1.63, 1.24, south - .095, .21, 2.48, .172, '#d7c1a2');
    box(`exchange-door-pedestal-${sign}`, entry + sign * 1.64, .2, south - .105, .31, .4, .22, '#c3af90');
    for (let i = 0; i < 6; i++) box(`exchange-timber-gate-${sign}-${i}`,
      entry + sign * (.12 + i * .226), 1.248, south - .101, .214, 2.4, .043,
      ['#896848', '#997552', '#8e694d'][i % 3]);
    for (const y of [.47, 1.87]) box(`exchange-timber-gate-strap-${sign}-${y}`,
      entry + sign * .78, y, south - .136, 1.28, .069, .03, '#53584c');
    box(`exchange-gate-handle-${sign}`, entry + sign * .18, 1.09, south - .148, .13, .095, .062, '#a28c61');
    const x = entry + sign * 2.56;
    lantern(`exchange-gate-lantern-${sign}`, x, 2.92, south, 0, -1);
  }
  box('exchange-gate-threshold', entry, .037, south - .17, 3.42, .086, .39, '#c7b699');
  box('exchange-transom-crossbar', entry, 2.474, south - .117, 2.93, .093, .053, '#785d46');
  for (const offset of [-1.15, -.77, -.38, 0, .38, .77, 1.15]) {
    const height = Math.max(.18, .56 - offset * offset * .14);
    box(`exchange-transom-grille-${offset}`, entry + offset, 2.54 + height / 2, south - .139,
      .042, height, .038, '#6a6c5b');
  }
  for (const y of [4.58, 7.28]) box(`exchange-front-belt-${y}`, entry, y, south - .055,
    exchange.maxX - exchange.minX + .04, .145, .154, '#d4b99a');
  for (const side of [-1, 1]) {
    const x = side < 0 ? exchange.minX : exchange.maxX;
    for (const z of [-33.2, -29]) {
      box(`exchange-side-stone-plinth-${side}-${z}`, x + .031 * side, .62, z,
        .075, .98, 2.02, '#bda587');
      box(`exchange-side-plinth-cap-${side}-${z}`, x + .043 * side, 1.14, z, .118, .086, 2.08, '#cfb99b');
    }
  }

  const arcade = FONTESSA_ARCADE;
  for (const window of FONTESSA_ARCADE_WINDOWS) {
    craft.arch(`a-arcade-window-${window.id}`, window.along, window.from, window.to,
      window.face, arcade.frontDepth, window.spring, window.rise, arcade.top, '#ccbc9f', true);
    const x = (window.from + window.to) / 2;
    box(`a-arcade-cut-sill-${window.id}`, x, arcade.sill - .035, arcade.face + arcade.frontDepth / 2,
      window.to - window.from, .105, arcade.frontDepth + .14, '#d2c1a1');
    box(`a-arcade-sill-inlaid-border-${window.id}`, x, 1.18, arcade.face + arcade.frontDepth + .013,
      window.to - window.from - .14, .115, .038, '#afa98c');
    for (let i = 0; i < 8; i++) box(`a-arcade-glazed-inlay-${window.id}-${i}`, x - 1.12 + i * .32, 1.18,
      arcade.face + arcade.frontDepth + .035, .16, .094, .018, i % 3 ? '#8d9b84' : '#7b5c51');
  }
  for (const [i, [from, to]] of FONTESSA_ARCADE_PIERS.entries()) {
    const x = (from + to) / 2, w = to - from;
    box(`a-arcade-pier-capital-${i}`, x, 2.452, arcade.face + arcade.frontDepth / 2, w + .14, .13, .52, '#d5c3a1');
    box(`a-arcade-pier-foot-${i}`, x, arcade.sill + .085, arcade.face + arcade.frontDepth / 2,
      w + .07, .15, .49, '#bca98c');
    const beam = box(`a-arcade-ceiling-joist-${i}`, x, arcade.top - .138, (arcade.face + arcade.back) / 2,
      .188, .22, arcade.back - arcade.face, '#7a6249');
    beam.metadata = { cutawayRoof: true };
    if (i === 1 || i === 2) lantern(`a-arcade-inner-lantern-${i}`, x, 2.34, arcade.face + arcade.frontDepth, 0, 1);
  }
  for (const furniture of FONTESSA_ARCADE_FURNITURE) {
    const x = (furniture.minX + furniture.maxX) / 2, z = (furniture.minZ + furniture.maxZ) / 2;
    const w = furniture.maxX - furniture.minX, d = furniture.maxZ - furniture.minZ;
    box(`a-arcade-${furniture.id}-timber-cap`, x, furniture.height + .014, z, w + .07, .082, d + .05,
      furniture.id === 'ledger-cabinet' ? '#a7845d' : '#a58d68');
    for (let i = 0; i < (furniture.id === 'ledger-cabinet' ? 4 : 3); i++) {
      const px = furniture.minX + (i + .5) * w / (furniture.id === 'ledger-cabinet' ? 4 : 3);
      box(`a-arcade-${furniture.id}-carved-panel-${i}`, px, furniture.height * .54, furniture.maxZ + .012,
        furniture.id === 'ledger-cabinet' ? .51 : .48, furniture.height * .58, .039, '#775d47');
      if (furniture.id === 'ledger-cabinet') box(`a-arcade-cabinet-ring-${i}`, px, .77, furniture.maxZ + .041,
        .077, .06, .033, '#ad925f');
    }
  }
  box('a-arcade-ledger-stack', -10.84, 1.223, 3.45, .36, .118, .25, '#526b60');
  box('a-arcade-ledger-pages', -10.83, 1.233, 3.475, .334, .057, .223, '#d9caac');
  box('a-arcade-maritime-rescue-plaque', -13.36, 1.75, arcade.back - arcade.backDepth - .036,
    1.42, .59, .082, '#947650');
  for (let i = 0; i < 4; i++) box(`a-arcade-notice-paper-${i}`, -13.87 + i * .33, 1.75 + (i % 2) * .066,
    arcade.back - arcade.backDepth - .082, .23, .39, .02, i % 2 ? '#d6c6a4' : '#e2d6b6');
  for (const z of [4.7, 6.7, 8.7, 10.7]) {
    const beam = box(`a-arcade-crossbeam-${z}`, (arcade.minX + arcade.maxX) / 2, arcade.top - .105, z,
      arcade.maxX - arcade.minX, .19, .15, '#7c6247');
    beam.metadata = { cutawayRoof: true };
  }
  // Natural Mediterranean civic tactical cover inside A Courtyard (draped pallets, wheeled mason cart, stone planter).
  for (const crate of FONTESSA_A_CRATES) {
    const { id, minX, maxX, minZ, maxZ, height } = crate;
    const x = (minX + maxX) / 2, z = (minZ + maxZ) / 2, w = maxX - minX, d = maxZ - minZ;
    // Base timber pallet runners lifting freight cleanly off the limestone paving.
    for (const offset of [-.34, 0, .34]) {
      box(`${id}-pallet-skid-${offset}`, x + offset * w, .055, z, .11, .11, d + .04, '#6e5237');
    }
    if (id === 'a-crate-town-hall-stack') {
      // Town Hall olive-oil & wine supply pallet draped in terracotta canvas with iron-bound slats & amphora jar.
      for (let plank = 0; plank < 5; plank++) {
        const y = .14 + (plank + .5) * (height - .22) / 5;
        const timber = ['#94724e', '#a9855c', '#8e6c49', '#a37f57', '#997752'][plank];
        box(`${id}-slat-z-${plank}`, x, y, z, w + .02, (height - .22) / 5 - .02, d + .02, timber);
      }
      box(`${id}-canvas-cap`, x, height + .018, z, w + .09, .065, d + .09, '#b56c50');
      for (const side of [-1, 1]) {
        box(`${id}-canvas-skirt-z-${side}`, x, height - .16, z + side * (d / 2 + .042), w + .08, .36, .032, '#a75f45');
        box(`${id}-canvas-skirt-x-${side}`, x + side * (w / 2 + .042), height - .14, z, .032, .32, d + .06, '#a75f45');
        box(`${id}-strap-${side}`, x + side * (w * .3), height * .52, z, .05, height + .04, d + .11, '#584836');
      }
      craft.pot(`${id}-amphora`, x - .28, height + .04, z + .15, .17, .34, false);
    } else if (id === 'a-crate-town-hall-low') {
      // Carved stone-and-timber supply chest / low civic step bench beside the Town Hall pallet.
      box(`${id}-stone-plinth`, x, .22, z, w + .05, .44, d + .05, '#c4b396');
      box(`${id}-oak-bench-top`, x, height + .01, z, w + .08, .085, d + .08, '#95704a');
      for (const side of [-1, 1]) {
        box(`${id}-iron-band-${side}`, x + side * (w * .32), height * .55, z, .045, height * .82, d + .06, '#465047');
      }
      const cask = detail(MeshBuilder.CreateCylinder(`${id}-olive-cask`, {
        height: .42, diameterTop: .34, diameterBottom: .36, tessellation: 14,
      }, scene), '#876342');
      cask.position.set(x + .18, height + .24, z - .14);
    } else if (id === 'a-crate-east-site') {
      // Wheeled stone-mason's handcart & olive-canvas-draped limestone cargo block on the east side of A site.
      box(`${id}-cart-bed`, x, .42, z, w + .08, .12, d + .08, '#77583a');
      box(`${id}-stone-cargo`, x, .78, z, w - .08, .66, d - .12, '#cbbba0');
      box(`${id}-olive-tarp`, x, height + .015, z, w + .07, .06, d + .07, '#58715c');
      for (const side of [-1, 1]) {
        box(`${id}-tarp-flap-${side}`, x, height - .15, z + side * (d / 2 + .035), w + .05, .32, .028, '#4e6653');
        const wheel = detail(MeshBuilder.CreateTorus(`${id}-cart-wheel-${side}`, {
          diameter: .78, thickness: .07, tessellation: 20,
        }, scene), '#59422e');
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(x + side * (w / 2 + .08), .40, z);
        for (let sp = 0; sp < 6; sp++) {
          const a = sp * Math.PI / 3;
          craft.beam(`${id}-wheel-spoke-${side}-${sp}`, wheel.position,
            new Vector3(wheel.position.x, .40 + Math.cos(a) * .35, z + Math.sin(a) * .35), .035, .035, '#866544');
        }
        craft.beam(`${id}-cart-handle-${side}`,
          new Vector3(x + side * .38, .44, minZ),
          new Vector3(x + side * .38, .36, minZ - .58), .06, .06, '#7a5a3c');
      }
    } else {
      // Arcade delivery freight crate with oak staves, canvas strap & iron corner brackets.
      for (let plank = 0; plank < 5; plank++) {
        const y = (plank + .5) * height / 5, h = height / 5 - .014;
        const timber = ['#987650', '#ae895f', '#a17e55', '#93714f', '#a7845c'][plank];
        for (const face of [-1, 1]) {
          box(`${id}-stave-x-${face}-${plank}`, x + face * (w / 2 + .006), y, z, .012, h, d - .025, timber);
          box(`${id}-stave-z-${face}-${plank}`, x, y, z + face * (d / 2 + .006), w - .025, h, .012, timber);
        }
        box(`${id}-lid-stave-${plank}`, minX + (plank + .5) * w / 5, height + .003, z,
          w / 5 - .014, .008, d - .03, timber);
      }
      box(`${id}-cloth-runner`, x, height + .016, z, w * .52, .026, d + .04, '#b87659');
    }
  }
  // Carved Istrian-stone civic planter bench at the southern edge of A Plaza + plaza paving accents.
  {
    const pl = FONTESSA_A_CIVIC_PLANTER;
    const px = (pl.minX + pl.maxX) / 2, pz = (pl.minZ + pl.maxZ) / 2;
    const pw = pl.maxX - pl.minX, pd = pl.maxZ - pl.minZ;
    box('a-civic-south-planter-coping', px, pl.height - .04, pz, pw + .08, .095, pd + .08, '#d7c5a5');
    box('a-civic-south-planter-plinth', px, .14, pz, pw + .06, .28, pd + .06, '#b7a68a');
    box('a-civic-south-planter-soil', px, pl.height + .006, pz, pw - .18, .024, pd - .18, '#6a5d43');
    craft.planting('a-civic-south-planter-herbs', px, pl.height + .02, pz, pw - .22, pd - .22, 34);
    for (const [bx, bz] of [[-25.1, 16.0], [-20.9, 16.0], [-25.1, 24.4], [-18.2, 24.4]]) {
      const bollard = detail(MeshBuilder.CreateCylinder(`a-plaza-bollard-${bx}-${bz}`, {
        height: .62, diameterTop: .22, diameterBottom: .28, tessellation: 12,
      }, scene), '#cbb99b');
      bollard.position.set(bx, .31, bz);
    }
  }

  for (const bay of FONTESSA_A_GALLERY_BAYS) {
    const { id, along, from, to, face, depth, spring, rise, top } = bay;
    craft.arch(`a-civic-${id}-gallery-arch`, along, from, to, face, depth,
      spring, rise, top, '#cab799', true, 'stone');
    for (const z of [from - .055, to + .055]) {
      box(`a-civic-${id}-jamb-${z}`, face + depth + .036, (bay.sill + spring) / 2, z,
        .092, spring - bay.sill, .107, '#d8c5a6');
    }
  }

  {
    const { id, along, from, to, face, depth, spring, rise, top } = FONTESSA_A_ALLEY_DOOR;
    craft.arch(`a-backsite-door-${id}-arch`, along, from, to, face, depth, spring, rise, top, '#c5b497', true, 'stone');
    const side = -1, exterior = face;
    for (const [end, z] of [[-1, from - .09], [1, to + .09]]) {
      for (let i = 0; i < 6; i++) box(`a-backsite-door-${id}-jamb-${end}-${i}`,
        exterior + side * .039, (i + .5) * spring / 6, z, .123, spring / 6 - .01, i % 2 ? .232 : .179,
        i % 2 ? '#ccb99b' : '#dac8a9');
    }
    const centerZ = (from + to) / 2;
    box(`a-backsite-door-${id}-threshold`, face + depth / 2, .019, centerZ, depth + .24, .036, to - from, '#cbbca0');
    lantern(`a-backsite-door-${id}-lantern`, exterior, 2.35, to + .38, side, 0);
    const hingeZ = to + .016;
    // The old timber leaf is held flat against its return.
    box(`a-backsite-door-${id}-open-leaf`, exterior + side * .032, 1.088, hingeZ + .34, .065, 2.12, .68, '#7a5b43');
    for (const y of [.51, 1.71]) box(`a-backsite-door-${id}-strap-${y}`,
      exterior + side * .074, y, hingeZ + .34, .02, .058, .65, '#53564b');
  }

  const closure = FONTESSA_A_CLOSED_LANE;
  const closureX = (closure.minX + closure.maxX) / 2, closureWidth = closure.maxX - closure.minX;
  box('a-closed-service-lane-coping', closureX, closure.height - .051, (closure.minZ + closure.maxZ) / 2,
    closureWidth + .044, .102, closure.maxZ - closure.minZ + .12, '#c5b294');
  box('a-closed-service-lane-blind-niche', closureX, 1.58, closure.maxZ + .016,
    .8, 1.35, .038, '#6b6050');
  for (const x of [closureX - .28, closureX - .094, closureX + .094, closureX + .28])
    box(`a-closed-service-lane-grille-${x}`, x, 1.58, closure.maxZ + .047, .034, 1.11, .025, '#545d50');
  box('a-closed-service-lane-niche-sill', closureX, .879, closure.maxZ + .043, .94, .12, .19, '#cabc9f');

  const planterX = (planter.minX + planter.maxX) / 2, planterZ = (planter.minZ + planter.maxZ) / 2;
  const planterWidth = planter.maxX - planter.minX, planterDepth = planter.maxZ - planter.minZ;
  box('a-tower-planter-cap', planterX, planter.height - .044, planterZ,
    planterWidth + .048, .081, planterDepth + .045, '#d2c09f');
  box('a-tower-planter-soil', planterX, planter.height + .006, planterZ,
    planterWidth - .13, .02, planterDepth - .14, '#75694c');
  craft.planting('a-tower-planter', planterX, planter.height + .016, planterZ, planterWidth - .15, planterDepth - .16, 24);

  const lookCentre = (sill.minX + sill.maxX) / 2, lookWidth = sill.maxX - sill.minX;
  const courtFace = lookout.maxZ;
  for (const [side, x] of [[-1, sill.minX - .123], [1, sill.maxX + .123]]) {
    for (let i = 0; i < 7; i++) box(`a-heaven-lookout-jamb-${side}-${i}`, x,
      .22 + i * .435, courtFace + .033, i % 2 ? .32 : .25, .41, .125,
      i % 2 ? '#d8c4a5' : '#c6af90');
  }
  box('a-heaven-lookout-oak-header', lookCentre, header + .108, courtFace + .055, lookWidth + .44, .22, .20, '#81644b');
  box('a-heaven-lookout-dripstone', lookCentre, header + .255, courtFace + .086, lookWidth + .56, .10, .25, '#ddc8a6');
  box('a-heaven-parapet-recess', lookCentre, parapetY - .56, courtFace + .018,
    lookWidth - .45, .47, .036, '#b4a185');
  for (const [sign, colour] of [[-1, '#8e9a80'], [1, '#a87959']] as const) {
    box(`a-heaven-parapet-tile-${sign}`, lookCentre + sign * .14, parapetY - .55,
      courtFace + .043, .16, .16, .033, colour).rotation.z = Math.PI / 4;
  }
  lantern('a-heaven-court-lantern', sill.minX - .58, 2.61, courtFace, 0, 1);

  const rearX = (rearDoor.minX + rearDoor.maxX) / 2, rearWidth = rearDoor.maxX - rearDoor.minX;
  box('a-heaven-back-door-lintel', rearX, 2.495, rearDoor.minZ - .056,
    rearWidth + .49, .21, .24, '#cdbc9e');
  for (const [side, x] of [[-1, rearDoor.minX - .11], [1, rearDoor.maxX + .11]]) {
    for (let row = 0; row < 6; row++) box(`a-heaven-rear-dressed-stone-${side}-${row}`, x,
      .206 + row * .4, rearDoor.minZ - .043, row % 2 ? .29 : .24, .38, .132, '#c6b493');
    box(`a-heaven-rear-door-oak-jamb-${side}`, x + side * -.095, 1.205,
      rearDoor.minZ + .127, .046, 2.4, .21, '#705544');
  }
  box('a-heaven-rear-threshold', rearX, .021, rearDoor.minZ - .01, rearWidth, .04, .44, '#c3b698');
  box('a-heaven-rear-house-number', rearDoor.maxX + .49, 1.96, rearWing.minZ - .032,
    .26, .22, .065, '#e2d0aa');
  lantern('a-heaven-rear-door-lantern', rearDoor.minX - .41, 2.31, rearDoor.minZ, 0, -1);

  for (const [i, distanceFromWest] of [1.26, 4.03, 6.69].entries()) {
    const x = lookout.minX + distanceFromWest, z = courtFace + .054, y = 4.75;
    box(`a-heaven-upper-surround-${i}`, x, y, z, 1.13, 1.39, .12, '#d8c1a0');
    box(`a-heaven-upper-glazing-${i}`, x, y, z + .067, .83, 1.14, .036, '#46534f');
    box(`a-heaven-upper-mullion-${i}`, x, y, z + .098, .058, 1.14, .045, '#9f8d6b');
    for (const side of [-1, 1]) {
      box(`a-heaven-upper-shutter-${i}-${side}`, x + side * .587, y, z + .036, .301, 1.23, .085, '#627867');
      for (let slat = 0; slat < 8; slat++) box(`a-heaven-upper-louver-${i}-${side}-${slat}`,
        x + side * .587, y - .475 + slat * .137, z + .082, .249, .045, .027,
        slat % 2 ? '#708573' : '#687d6d');
    }
    box(`a-heaven-upper-sill-${i}`, x, y - .744, z + .047, 1.29, .105, .23, '#ddc6a3');
  }
  for (const z of [lookout.minZ + 1.65, lookout.maxZ - 1.53]) {
    const x = lookout.maxX + .042;
    box(`a-heaven-lane-window-surround-${z}`, x, 4.65, z, .13, 1.47, 1.16, '#d6bd98');
    box(`a-heaven-lane-window-glass-${z}`, x + .07, 4.65, z, .042, 1.18, .85, '#435551');
    box(`a-heaven-lane-window-sill-${z}`, x + .074, 3.885, z, .25, .12, 1.29, '#d4bc98');
    for (const dz of [-.23, 0, .23]) box(`a-heaven-lane-window-grille-${z}-${dz}`,
      x + .105, 4.65, z + dz, .035, 1.16, .031, '#637064');
  }
  for (const [i, rect] of FONTESSA_HEAVEN_LINKS.entries()) {
    const x = rect.maxX - .24, z = (rect.minZ + rect.maxZ) / 2;
    lantern(`a-heaven-link-bracket-${i}`, x, 2.56, z, -1, 0);
  }
  lantern('a-heaven-town-hall-lantern', hall.minX + .26, 2.6, 30.92, 1, 0);
  lantern('a-heaven-stair-lantern', lookout.maxX - .29, 2.55, 10.57, -1, 0);
  const register = box('a-heaven-notice-counter-ledger', lookout.minX + .55, 1.696, 14.03, .28, .065, .39, '#ddd0ab');
  register.rotation.y = .14;

  // The gallery and entrance share the same painted joinery as the hall.
  const pipeX = lookout.maxX + .095, pipeZ = lookout.maxZ - .23;
  craft.beam('a-heaven-patinated-drain', new Vector3(pipeX, .38, pipeZ), new Vector3(pipeX, 5.71, pipeZ),
    .067, .067, '#637367');
  for (const y of [1.02, 2.91, 4.77]) box(`a-heaven-drain-clamp-${y}`, pipeX - .026, y, pipeZ,
    .128, .043, .097, '#747c6c');
  const boardZ = lookout.maxZ - 2.16, boardX = lookout.maxX + .048;
  box('a-heaven-iron-notice-frame', boardX, 1.74, boardZ, .087, .75, .92, '#625b46');
  box('a-heaven-notice-backing', boardX + .043, 1.74, boardZ, .013, .64, .81, '#a49573');
  for (const [i, z] of [boardZ - .23, boardZ + .04, boardZ + .27].entries())
    box(`a-heaven-public-notice-${i}`, boardX + .054, 1.75 + (i % 2) * .067, z,
      .011, i === 1 ? .42 : .32, .176, i === 1 ? '#e1d6b9' : '#cdbd99');
  for (const z of [11.91, 13.41, 14.63]) {
    const beam = box(`a-heaven-ledger-room-joist-${z}`, (lookout.minX + lookout.maxX) / 2,
      header - .054, z, lookout.maxX - lookout.minX - .42, .108, .112, '#786048');
    beam.metadata = { cutawayRoof: true };
  }

  const facadeCentre = (lookout.minX + lookout.maxX) / 2;
  box('a-heaven-plaster-frieze', facadeCentre, 3.65, courtFace + .035,
    lookout.maxX - lookout.minX, .145, .09, '#e0c7a0');
  box('a-heaven-lane-plinth', lookout.maxX + .038, .244, (lookout.minZ + lookout.maxZ) / 2,
    .095, .475, lookout.maxZ - lookout.minZ, '#b4a084');
  for (const x of [lookout.minX + .21, lookout.maxX - .21]) for (let row = 0; row < 13; row++) {
    const y = .226 + row * .435;
    box(`a-heaven-corner-stone-${x}-${row}`, x, y, courtFace + .035,
      row % 2 ? .38 : .56, .402, .09, row % 3 ? '#c9b394' : '#d5c1a2');
  }
  const plantMark = { x: -23, z: 21, y: .039 };
  for (const side of [-1, 1]) {
    box(`a-plant-inlay-horizontal-${side}`, plantMark.x, plantMark.y, plantMark.z + side * 1.13,
      2.78, .008, .065, '#ae7c66');
    box(`a-plant-inlay-vertical-${side}`, plantMark.x + side * 1.36, plantMark.y, plantMark.z,
      .065, .008, 2.19, '#ae7c66');
    craft.beam(`a-plant-inlay-letter-leg-${side}`, new Vector3(plantMark.x + side * .52, plantMark.y, plantMark.z - .64),
      new Vector3(plantMark.x, plantMark.y, plantMark.z + .61), .108, .008, '#ae7c66');
  }
  box('a-plant-inlay-letter-crossbar', plantMark.x, plantMark.y, plantMark.z - .22, .66, .008, .104, '#ae7c66');

  for (const run of FONTESSA_QUAY_RAILS) {
    const count = Math.round((run.to - run.from) / .39), alongX = run.along === 'x';
    for (let i = 0; i <= count; i++) {
      const along = run.from + (run.to - run.from) * i / count;
      const x = alongX ? along : run.face, z = alongX ? run.face : along;
      if (i % 5 !== 0) {
        const leaf = box(`quay-rail-lozenge-${run.id}-${i}`, x, run.base + .35, z,
          alongX ? .142 : .028, .142, alongX ? .028 : .142, '#627662');
        if (alongX) leaf.rotation.z = Math.PI / 4;
        else leaf.rotation.x = Math.PI / 4;
      } else {
        box(`quay-rail-post-collar-${run.id}-${i}`, x, run.base + .095, z, .104, .058, .104, '#566952');
      }
    }
  }

  const booth = FONTESSA_CUSTOMS_BOOTH, boothX = (booth.minX + booth.maxX) / 2;
  const boothZ = (booth.minZ + booth.maxZ) / 2, boothW = booth.maxX - booth.minX, boothD = booth.maxZ - booth.minZ;
  box('bridge-customs-booth-roof-edge', boothX, booth.height + .11, boothZ, boothW + .29, .1, boothD + .31, '#766f58');
  const front = booth.minZ;
  for (const y of [.18, 1.05, 2.12]) box(`bridge-customs-booth-stone-course-${y}`, boothX, y, front - .042,
    boothW + .035, y === .18 ? .28 : .113, .095, '#c5b294');
  box('bridge-customs-booth-shutter-frame', boothX, 1.57, front - .051, 1.21, .85, .1, '#cdbb9d');
  box('bridge-customs-booth-recess', boothX, 1.57, front - .11, 1.02, .68, .027, '#394b46');
  for (let i = 0; i < 6; i++) box(`bridge-customs-booth-grille-${i}`, boothX - .407 + i * .162,
    1.57, front - .144, .032, .657, .032, '#536659');
  box('bridge-customs-booth-counter', boothX, 1.176, front - .13, 1.38, .087, .31, '#9b8060');
  box('bridge-customs-booth-notice', booth.minX - .028, 1.45, boothZ + .24, .081, .9, .64, '#987d58');
  for (let i = 0; i < 3; i++) box(`bridge-customs-booth-paper-${i}`, booth.minX - .078, 1.65 - i * .26,
    boothZ + .26 + (i % 2) * .07, .024, .222, .42, i % 2 ? '#c7b48e' : '#e2d2ad');

  const annex = FONTESSA_MARKET_ANNEX;
  for (const door of FONTESSA_ANNEX_DOORS) {
    const exterior = door.id === 'office' ? -1 : 1;
    const face = door.face + (exterior > 0 ? door.depth : 0);
    const centre = (door.from + door.to) / 2;
    craft.arch(`market-annex-${door.id}-portal`, door.along, door.from, door.to, door.face, door.depth,
      door.spring, door.rise, door.top, '#ba8068', true);
    box(`market-annex-${door.id}-threshold`, face - exterior * .04, .018,
      centre, .28, .041, door.to - door.from + .28, '#c5b496');
    for (const [side, along] of [[-1, door.from - .11], [1, door.to + .11]]) {
      for (let i = 0; i < 6; i++) {
        box(`market-annex-${door.id}-jamb-${side}-${i}`, face + exterior * .036, .195 + i * .367, along,
          .18, .353, .24, i % 3 ? '#d1b898' : '#dec6a4');
      }
      box(`market-annex-${door.id}-jamb-base-${side}`, face + exterior * .049, .162, along,
        .22, .316, .27, '#c3ac8b');
    }
    lantern(`market-annex-${door.id}-lantern`, face, 2.77, centre, exterior, 0);
  }
  const eastFace = annex.maxX;
  box('market-annex-east-cornice', eastFace + .055, 5.26, (annex.minZ + annex.maxZ) / 2,
    .18, .16, annex.maxZ - annex.minZ, '#d4b798');
  for (let i = 0; i < 4; i++) {
    box(`market-annex-interior-return-cap-${i}`, 7.41 + i * 1.02, 3.17, 19.675, .96, .12, .43, '#d2b898');
  }
  for (const [i, x] of [6.15, 8.85, 11.55].entries()) {
    box(`public-office-south-blind-${i}-surround`, x, 3.79, annex.minZ - .045, 1.46, 1.38, .12, '#d8bd9f');
    box(`public-office-south-blind-${i}-panel`, x, 3.79, annex.minZ - .113, 1.19, 1.13, .058, '#5e6b59');
    for (let j = 0; j < 8; j++) box(`public-office-blind-slat-${i}-${j}`, x, 3.31 + j * .137,
      annex.minZ - .15, 1.15, .062, .041, '#6d7965');
  }
  box('public-office-reception-countertop', 7.64, 1.147, 22.6, 1.93, .078, .66, '#ad8b64');
  box('public-office-visitor-ledger', 7.29, 1.204, 22.55, .39, .037, .27, '#d5c6a3');
  box('public-office-ledger-spine', 7.28, 1.225, 22.55, .03, .017, .27, '#806c54');
  for (let i = 0; i < 5; i++) {
    const x = 6.88 + i * .327;
    box(`public-office-reception-panel-${i}`, x, .63, 22.898, .248, .68, .043, '#9a7751');
  }
  box('public-office-waiting-seat', 7.075, .516, 26.01, 2.22, .089, .59, '#a68963');
  box('public-office-waiting-backrest', 7.075, .785, 26.233, 2.06, .28, .06, '#927650');
  for (let i = 0; i < 12; i++) {
    const z = 20.03 + i * .305;
    box(`public-office-catalogue-drawer-${i}`, 5.578, 1.41, z, .085, .37, .26, '#a4825f');
    box(`public-office-catalogue-pull-${i}`, 5.63, 1.397, z, .044, .068, .115, '#c0a475');
  }
  box('public-office-catalogue-cornice', 5.33, 2.105, 21.74, .62, .088, 3.84, '#ac9068');
  box('public-office-notice-board', 8.535, 1.72, 24.05, .075, .93, 1.52, '#806b51');
  for (let i = 0; i < 4; i++) box(`public-office-notice-${i}`, 8.485, 1.71 + .1 * (i % 2),
    23.51 + i * .35, .024, .53, .25, i % 2 ? '#d9cba6' : '#e6d6b2');
  lantern('public-office-reception-lantern', 8.54, 2.69, 23.23, -1, 0);
  lantern('public-office-exit-lantern', 8.89, 2.51, 22.64, 1, 0);
  craft.flush();
}
