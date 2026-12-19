import { MeshBuilder, Vector3, type Scene } from '@babylonjs/core';
import {
  FONTESSA_A_CIVIC_PLANTER, FONTESSA_A_CRATES, FONTESSA_ARCADE, FONTESSA_ARCADE_COLONNADE, FONTESSA_ARCADE_END_ARCHES,
  FONTESSA_ARCADE_FURNITURE, FONTESSA_ARCADE_PIERS, FONTESSA_ARCADE_WINDOWS, FONTESSA_CUSTOMS_BOOTH,
  FONTESSA_EXCHANGE, FONTESSA_MARKET_ANNEX, FONTESSA_MARKET_SERVICE_DOORS, FONTESSA_OFFICE_ARCHES,
  FONTESSA_OFFICE_DESK, FONTESSA_OFFICE_FLOOR_Y, FONTESSA_OFFICE_PIERS, FONTESSA_OFFICE_VERANDA, FONTESSA_QUAY_RAILS,
  FONTESSA_STEPPED_CRATES,
} from './fpsFontessaExpansion.ts';
import { buildFontessaCraft } from './fpsFontessaCraft.ts';
import type { LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import {
  FONTESSA_A_ALLEY_DOOR, FONTESSA_A_CLOSED_LANE, FONTESSA_A_GALLERY_BAYS, FONTESSA_A_PLANTER as planter,
  FONTESSA_CLOCK_TOWER_INTERIOR, FONTESSA_HEAVEN_CLOCK as clockTower,
  FONTESSA_HEAVEN_HOUSE as lookout, FONTESSA_HEAVEN_LINKS, FONTESSA_HEAVEN_PARAPET_Y as parapetY,
  FONTESSA_HEAVEN_REAR_DOOR as rearDoor, FONTESSA_HEAVEN_REAR_WING as rearWing, FONTESSA_HEAVEN_SILL as sill,
  FONTESSA_HEAVEN_TOP_OF_PORTAL as header, FONTESSA_HEAVEN_TOWN_HALL as hall, FONTESSA_HEAVEN_Y,
  FONTESSA_PORTA_CIVICA, FONTESSA_PORTA_CIVICA_GATE, FONTESSA_RETAKE_CRACK_SEAL, FONTESSA_TOWN_HALL_INTERIOR,
  FONTESSA_TOWN_HALL_REAR_BAFFLE, FONTESSA_TOWN_HALL_VESTIBULE_SCREEN,
} from './fpsFontessaAHeaven.ts';

export function buildFontessaMidScenery(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary): void {
  const { box, detail } = b, craft = buildFontessaCraft(scene, b, surfaces);
  const { lantern } = craft;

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
  // Venetian interior colonnade inside Arcade: moulded pier plinths/capitals, transverse ceiling ribs, west cask pallet & east arch cheek.
  for (const pier of FONTESSA_ARCADE_COLONNADE.piers) {
    const px = (pier.minX + pier.maxX) / 2, pz = (pier.minZ + pier.maxZ) / 2;
    const pw = pier.maxX - pier.minX, pd = pier.maxZ - pier.minZ;
    box(`a-arcade-colonnade-${pier.id}-plinth`, px, .22, pz, pw + .14, .44, pd + .14, '#bca98c');
    box(`a-arcade-colonnade-${pier.id}-cap`, px, pier.height - .34, pz, pw + .18, .18, pd + .18, '#d9c7a6');
    const rib = box(`a-arcade-colonnade-${pier.id}-rib`, px, pier.height - .16, (arcade.face + arcade.back) / 2,
      .34, .32, arcade.back - arcade.face - .4, '#cbb99b');
    rib.metadata = { cutawayRoof: true };
  }
  {
    const pallet = FONTESSA_ARCADE_COLONNADE.westCaskPallet;
    const px = (pallet.minX + pallet.maxX) / 2, pz = (pallet.minZ + pallet.maxZ) / 2;
    const pw = pallet.maxX - pallet.minX, pd = pallet.maxZ - pallet.minZ;
    box('a-arcade-west-pallet-cap', px, pallet.height + .018, pz, pw + .06, .065, pd + .06, '#a9845c');
    for (const side of [-1, 1]) {
      box(`a-arcade-west-pallet-band-${side}`, px + side * pw * .3, pallet.height * .52, pz, .05, pallet.height * .9, pd + .05, '#4c544b');
      const barrel = detail(MeshBuilder.CreateCylinder(`a-arcade-west-cask-${side}`, {
        height: .54, diameterTop: .38, diameterBottom: .42, tessellation: 14,
      }, scene), '#7f5c3d');
      barrel.position.set(px + side * .26, pallet.height + .29, pz);
    }
  }
  // End walls toward Mid and A: a single arched doorway each, dressed like the Mirage-style connector arches.
  for (const end of FONTESSA_ARCADE_END_ARCHES) {
    const { id, along, from, to, face, depth, spring, rise, top } = end;
    craft.arch(`a-arcade-end-${id}-arch`, along, from, to, face, depth, spring, rise, top, '#cdb999', true, 'stone');
    const midZ = (from + to) / 2, mx = face + depth / 2;
    for (const [side, z] of [[-1, from - .07], [1, to + .07]] as const) {
      for (let i = 0; i < 5; i++) box(`a-arcade-end-${id}-jamb-${side}-${i}`, mx, (i + .5) * spring / 5, z,
        depth + .06, spring / 5 - .012, i % 2 ? .2 : .14, i % 2 ? '#d6c4a4' : '#c9b695');
    }
    box(`a-arcade-end-${id}-keystone`, mx, spring + rise + .1, midZ, depth + .08, .3, .24, '#ddcdb0');
    box(`a-arcade-end-${id}-threshold`, mx, .015, midZ, depth + .2, .03, to - from, '#c8b99c');
    for (const x of [face - .02, face + depth + .02]) {
      box(`a-arcade-end-${id}-plinth-s-${x}`, x, .17, (end.wallFrom + from) / 2, .05, .34, from - end.wallFrom, '#b8a587');
      box(`a-arcade-end-${id}-plinth-n-${x}`, x, .17, (to + end.wallTo) / 2, .05, .34, end.wallTo - to, '#b8a587');
      box(`a-arcade-end-${id}-cornice-${x}`, x, top - .16, (end.wallFrom + end.wallTo) / 2, .07, .12, end.wallTo - end.wallFrom, '#d9c8a8');
    }
  }
  // Venetian stepped tactical crate clusters ("Tripla / Firebox" functional silhouette with Italian freight craft).
  for (const cluster of FONTESSA_STEPPED_CRATES) {
    for (const [tier, rect, tarp] of [
      ['tall', cluster.tall, cluster.tarpColor],
      ['step', cluster.step, cluster.stepTarpColor],
    ] as const) {
      const id = `stepped-${cluster.id}-${tier}`;
      const cx = (rect.minX + rect.maxX) / 2, cz = (rect.minZ + rect.maxZ) / 2;
      const cw = rect.maxX - rect.minX, cd = rect.maxZ - rect.minZ, ch = rect.height;
      // Timber pallet runners
      for (const offset of [-.34, 0, .34]) {
        box(`${id}-skid-${offset}`, cx + offset * cw, .055, cz, .10, .11, cd + .04, '#6b4e34');
      }
      // Corner iron brackets & slatted oak bands
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        box(`${id}-corner-${sx}-${sz}`, cx + sx * (cw / 2 + .008), ch * .52, cz + sz * (cd / 2 + .008), .055, ch * .94, .055, '#465047');
      }
      const planks = tier === 'tall' ? 6 : 3;
      for (let p = 0; p < planks; p++) {
        const y = .12 + (p + .5) * (ch - .18) / planks;
        const timber = ['#94724e', '#aa865d', '#8c6947', '#a27e56', '#98754f', '#ab875f'][p % 6];
        box(`${id}-slat-${p}`, cx, y, cz, cw + .018, (ch - .18) / planks - .018, cd + .018, timber);
      }
      if (tier === 'tall') {
        // Horizontal tier seam showing 2-high stacked crate structure
        box(`${id}-mid-seam`, cx, ch * .5, cz, cw + .06, .07, cd + .06, '#5f4630');
      }
      // Folded Venetian canvas tarp & iron strapping
      box(`${id}-tarp-top`, cx, ch + .016, cz, cw + .07, .048, cd + .07, tarp);
      for (const side of [-1, 1]) {
        box(`${id}-tarp-flap-${side}`, cx, ch - .13, cz + side * (cd / 2 + .035), cw * .86, .28, .026, tarp);
        box(`${id}-strap-${side}`, cx + side * cw * .28, ch * .52, cz, .042, ch + .03, cd + .08, '#4e554a');
      }
      // Customs stencil plate
      box(`${id}-stencil`, cx, ch * .68, cz + cd / 2 + .022, Math.min(.42, cw * .4), .24, .016, '#dfd2b3');
    }
    if (cluster.caskOffset) {
      const cx = (cluster.tall.minX + cluster.tall.maxX) / 2 + cluster.caskOffset.x;
      const cz = (cluster.tall.minZ + cluster.tall.maxZ) / 2 + cluster.caskOffset.z;
      const cask = detail(MeshBuilder.CreateCylinder(`stepped-${cluster.id}-cask`, {
        height: .68, diameterTop: .42, diameterBottom: .46, tessellation: 14,
      }, scene), '#835e3e');
      cask.position.set(cx, .34, cz);
    }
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
      box(`${id}-oak-bench-top`, x, height - .0425, z, w, .085, d, '#95704a');
      for (const side of [-1, 1]) {
        box(`${id}-iron-band-${side}`, x + side * (w * .32), height * .55, z, .045, height * .82, d + .06, '#465047');
      }
    } else if (id === 'a-crate-east-site') {
      // Wheeled stone-mason's handcart & olive-canvas-draped limestone cargo block on the east side of A site.
      box(`${id}-cart-bed`, x, .33, z, w, .12, d, '#77583a');
      box(`${id}-stone-cargo`, x, (height + .33) / 2, z, w - .08, height - .45, d - .12, '#cbbba0');
      box(`${id}-olive-tarp`, x, height - .03, z, w, .06, d, '#58715c');
      for (const side of [-1, 1]) {
        box(`${id}-tarp-flap-${side}`, x, height - .15, z + side * (d / 2 + .035), w + .05, .32, .028, '#4e6653');
        const wheel = detail(MeshBuilder.CreateTorus(`${id}-cart-wheel-${side}`, {
          diameter: .56, thickness: .07, tessellation: 20,
        }, scene), '#59422e');
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x + side * (w / 2 + .04), .315, z);
        for (let sp = 0; sp < 6; sp++) {
          const a = sp * Math.PI / 3;
          craft.beam(`${id}-wheel-spoke-${side}-${sp}`, wheel.position,
            new Vector3(wheel.position.x, .315 + Math.cos(a) * .25, z + Math.sin(a) * .25), .035, .035, '#866544');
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

  {
    const annex = FONTESSA_MARKET_ANNEX, veranda = FONTESSA_OFFICE_VERANDA, floor = FONTESSA_OFFICE_FLOOR_Y;
    const timber = '#805338', stone = '#d5be9c', face = veranda.maxX;
    const midZ = (veranda.minZ + veranda.maxZ) / 2, length = veranda.maxZ - veranda.minZ;
    for (const arch of FONTESSA_OFFICE_ARCHES) {
      const name = `uffici-${arch.id}`;
      craft.arch(`${name}-arch`, arch.along, arch.from, arch.to, arch.face, arch.depth,
        arch.spring, arch.rise, arch.top, '#ba8068', true);
      const course = (arch.spring - floor) / 5;
      // Stand the dressed edge just proud of the masonry reveal so their side faces do not overlap.
      for (const at of [arch.from - .098, arch.to + .098]) for (let row = 0; row < 5; row++) {
        const y = floor + (row + .5) * course, centre = arch.face + arch.depth / 2;
        const depth = arch.depth + .21;
        const color = row % 2 ? '#c9b28d' : stone;
        if (arch.along === 'x') box(`${name}-jamb-${at}-${row}`, at, y, centre, .21, course - .012, depth, color);
        else box(`${name}-jamb-${at}-${row}`, centre, y, at, depth, course - .012, .21, color);
      }
    }

    // The two horizontal timber members frame the balcony. The upper one and its joists hide with the roof.
    box('uffici-balcony-fascia', face + .07, floor - .1, midZ, .21, .18, length + .22, timber);
    box('uffici-market-plinth', face + .025, .13, (annex.minZ + annex.maxZ) / 2, .08, .26, annex.maxZ - annex.minZ, '#baaa92');
    const eaveY = annex.height - .20, beamX = face + .04, rafters = Math.ceil(length / .48);
    box('uffici-canopy-beam', beamX, eaveY, midZ, .20, .24, length + .34, timber).metadata = { cutawayRoof: true };
    for (let i = 0; i <= rafters; i++) {
      const z = veranda.minZ + i * length / rafters;
      const minX = veranda.minX - .13, maxX = face + .31;
      box(`uffici-rafter-${i}`, (minX + maxX) / 2, eaveY + .15, z, maxX - minX, .17, .15,
        i % 2 ? '#8a5d3c' : timber).metadata = { cutawayRoof: true };
    }
    for (const [i, { x, z }] of FONTESSA_OFFICE_PIERS.entries()) {
      box(`uffici-bracket-backer-${i}`, face + .045, floor - .5, z, .12, .78, .24, '#704b33');
      craft.beam(`uffici-balcony-bracket-${i}`, new Vector3(face + .09, floor - .78, z),
        new Vector3(face + .25, floor - .12, z), .18, .17, timber);
      const side = i === FONTESSA_OFFICE_PIERS.length - 1 ? -1 : 1;
      craft.beam(`uffici-canopy-brace-${i}`, new Vector3(x, eaveY - .53, z),
        new Vector3(x, eaveY - .05, z + side * .50), .13, .14, timber).metadata = { cutawayRoof: true };
      lantern(`uffici-veranda-lantern-${i}`, x, floor + 2.1, z, 1, 0);
      for (let leaf = 0; leaf < 37; leaf++) {
        const u = leaf / 36, fall = i % 2 ? 1.55 : .7;
        const d = Math.sin(u * 5) * .25 + (side * u * .38);
        craft.leaf(face + .20 + Math.cos(leaf * 2.4) * .12, eaveY + .16 - u * fall,
          z + d + Math.sin(leaf * 2.4) * .15, .20, .11, leaf * 2.4, -.35, ['#637b42', '#869354', '#a2a05f'][leaf % 3]);
      }
    }
    for (const [i, z] of [18.30, 22.43].entries()) {
      const x = FONTESSA_OFFICE_PIERS[0].x + .17;
      box(`uffici-flower-box-${i}`, x, floor + .35, z, .32, .32, 1.13, timber);
      box(`uffici-flower-box-rim-${i}`, x, floor + .51, z, .35, .065, 1.18, '#9e754f');
      craft.planting(`uffici-flowers-${i}`, x, floor + .52, z, .28, 1.06, 15);
    }
    for (const [i, z] of [18.42, 22.90].entries()) {
      box(`uffici-shutter-stone-${i}`, veranda.minX + .025, floor + 1.65, z, .08, 1.35, 1.13, stone);
      box(`uffici-shutter-panel-${i}`, veranda.minX + .073, floor + 1.65, z, .045, 1.15, .91, '#53654f');
      for (let row = 0; row < 9; row++) box(`uffici-shutter-louver-${i}-${row}`, veranda.minX + .103,
        floor + 1.14 + row * .125, z, .038, .053, .86, '#687658');
    }
    const desk = FONTESSA_OFFICE_DESK, deskX = (desk.minX + desk.maxX) / 2;
    const deskZ = (desk.minZ + desk.maxZ) / 2;
    const desktopWidth = desk.maxX - desk.minX, desktopDepth = desk.maxZ - desk.minZ;
    const backWall = annex.maxZ - annex.wall, sideWall = annex.maxX - annex.wall;
    const backPanelWidth = (sideWall - veranda.minX) / 5;
    for (let i = 0; i < 5; i++) {
      const x = veranda.minX + backPanelWidth * (i + .5);
      box(`uffici-office-timber-wainscot-${i}`, x, floor + .421, backWall - .015,
        backPanelWidth - .007, .842, .046, '#806149');
      box(`uffici-office-timber-wainscot-inset-${i}`, x, floor + .427, backWall - .043,
        backPanelWidth - .099, .666, .015, '#947454');
    }
    box('uffici-office-timber-dado-back', (veranda.minX + sideWall) / 2, floor + .866, backWall - .024,
      sideWall - veranda.minX, .061, .064, '#684e39');
    const sidePanelStart = veranda.maxZ + annex.wall;
    const panelDepth = (backWall - sidePanelStart) / 4;
    for (let i = 0; i < 4; i++) {
      const z = sidePanelStart + (i + .5) * panelDepth;
      box(`uffici-office-timber-return-${i}`, sideWall - .015, floor + .421, z,
        .046, .842, panelDepth - .009, '#806149');
      box(`uffici-office-timber-return-inset-${i}`, sideWall - .043, floor + .427, z,
        .015, .666, panelDepth - .099, '#947454');
    }
    box('uffici-office-timber-dado-return', sideWall - .024, floor + .866, (sidePanelStart + backWall) / 2,
      .064, .061, backWall - sidePanelStart, '#684e39');

    box('uffici-desk-timber-top', deskX, desk.height + .014, deskZ, desktopWidth - .018, .028, desktopDepth - .018, '#946e50');
    box('uffici-desk-timber-edge', deskX, desk.height - .011, desk.minZ - .012, desktopWidth, .070, .036, '#aa825c');
    for (let i = 0; i < 4; i++) {
      const x = desk.minX + desktopWidth * (i + .5) / 4;
      box(`uffici-desk-timber-panel-${i}`, x, floor + .414, desk.minZ - .012, .38, .642, .034, '#947052');
      box(`uffici-desk-timber-panel-inset-${i}`, x, floor + .408, desk.minZ - .034, .303, .544, .015, '#7c5e47');
      box(`uffici-desk-handle-${i}`, x, floor + .612, desk.minZ - .049, .112, .029, .023, '#b69b63');
    }
    box('uffici-office-desk-pad', deskX -.163, desk.height + .036, deskZ - .08, .61, .016, .282, '#53695d');
    box('uffici-office-ledger-cover', deskX -.224, desk.height + .057, deskZ - .075, .334, .029, .23, '#77514a');
    box('uffici-office-ledger-pages', deskX -.224, desk.height + .072, deskZ - .075, .296, .027, .207, '#e4d2ad');
    box('uffici-office-ledger-strap', deskX -.273, desk.height + .09, deskZ - .075, .038, .012, .236, '#987a56');
    const trayX = deskX -.66, trayZ = deskZ + .091;
    box('uffici-office-timber-in-tray', trayX, desk.height + .056, trayZ, .27, .055, .214, timber);
    box('uffici-office-in-tray-papers', trayX, desk.height + .088, trayZ, .227, .025, .173, '#e0d0b0');
    const lampX = deskX + .62, lampZ = deskZ + desktopDepth * .12;
    box('uffici-desk-lamp-base', lampX, desk.height + .053, lampZ, .163, .05, .135, '#af945d');
    box('uffici-desk-lamp-stem', lampX, desk.height + .194, lampZ, .033, .254, .033, '#a28654');
    const shade = detail(MeshBuilder.CreateCylinder('uffici-desk-lamp-green-shade',
      { diameterTop: .106, diameterBottom: .31, height: .148, tessellation: 12 }, scene), '#507665');
    shade.position.set(lampX, desk.height + .341, lampZ);
    box('uffici-desk-lamp-reflector', lampX, desk.height + .264, lampZ, .181, .014, .123, '#ddbf7c');

    const mapY = floor + 1.86;
    box('uffici-office-timber-map-frame', deskX, mapY, backWall - .02, 1.42, .892, .061, '#73543d');
    box('uffici-office-map-paper', deskX, mapY, backWall - .057, 1.286, .746, .02, '#e0cfaa');
    box('uffici-office-map-canal', deskX, mapY + .03, backWall - .071, 1.112, .082, .013, '#779590');
    box('uffici-office-map-berth', deskX + .388, mapY + .144, backWall - .071, .336, .226, .013, '#779590');
    for (let i = 0; i < 6; i++) for (const row of [-1, 1]) {
      const width = i % 2 ? .123 : .149;
      box(`uffici-office-map-block-${i}-${row}`, deskX - .50 + i * .18,
        mapY + row * .168 + (i % 3) * .017, backWall - .076, width, row > 0 && i > 3 ? .067 : .149,
        .009, i % 3 ? '#aa9071' : '#87916b');
    }
    for (const x of [deskX - .262, deskX + .120]) box(`uffici-office-map-bridge-${x}`, x, mapY + .03,
      backWall - .082, .032, .114, .011, '#eaddbd');
    lantern('uffici-office-lantern', sideWall, floor + 2.14, deskZ - .92, -1, 0);
  }

  // =========================================================================
  // CT-TO-A CIVIC GATES (PORTA CIVICA & ARCO DEL PALAZZO) + BACKSIDE BAFFLES
  // =========================================================================
  {
    const g = FONTESSA_PORTA_CIVICA;
    const midZ = (g.from + g.to) / 2, midX = g.face + g.depth / 2;
    craft.arch('porta-civica-arch', g.along, g.from, g.to, g.face, g.depth, g.spring, g.rise, g.top, '#d4c2a3', true, 'stone');
    box('porta-civica-cornice', midX, g.top + .09, (g.minZ + g.maxZ) / 2, g.depth + .26, .18, g.maxZ - g.minZ + .12, '#dfd0b3');
    box('porta-civica-keystone', midX, g.spring + g.rise + .12, midZ, g.depth + .22, .38, .26, '#e3d4b8');
    // Wrought-iron transom crossbar & radial grille ribs
    box('porta-civica-transom-bar', midX, g.spring - .02, midZ, .08, .08, g.to - g.from, '#3e463f');
    for (let i = -3; i <= 3; i++) {
      const gz = midZ + i * .28;
      const barH = Math.max(.14, g.rise - Math.abs(i) * .09);
      box(`porta-civica-transom-rib-${i}`, midX, g.spring + barH / 2, gz, .04, barH, .04, '#3e463f');
    }
    // Wrought-iron double gate standing open toward A: a framed leaf of round bars with spear finials, a scroll band,
    // pintle hinges on the pier and a drop bolt, drawn on the movement collider's footprint.
    const gate = FONTESSA_PORTA_CIVICA_GATE, IRON = '#2f3631', IRON_LIGHT = '#454e47';
    for (const leaf of gate.leaves) {
      const x0 = gate.hingeX, x1 = gate.hingeX - gate.length, cx = (x0 + x1) / 2, z = leaf.z;
      const h = gate.top - gate.bottom;
      box(`porta-civica-gate-${leaf.id}-hinge-stile`, x0 - .025, gate.bottom + h / 2, z, .05, h, .05, IRON);
      box(`porta-civica-gate-${leaf.id}-latch-stile`, x1 + .025, gate.bottom + h / 2, z, .05, h, .05, IRON);
      for (const [rail, y] of [['bottom', gate.bottom + .06], ['lock', 1.02], ['band', 1.78], ['top', gate.top - .2]] as const)
        box(`porta-civica-gate-${leaf.id}-rail-${rail}`, cx, y, z, gate.length, .045, .045, IRON);
      const span = gate.length - .1;
      for (let i = 0; i < gate.bars; i++) {
        const bx = x0 - .05 - (i + .5) * span / gate.bars;
        const bar = detail(MeshBuilder.CreateCylinder(`porta-civica-gate-${leaf.id}-bar-${i}`,
          { height: h - .02, diameter: .022, tessellation: 6 }, scene), IRON_LIGHT);
        bar.position.set(bx, gate.bottom + h / 2 + .03, z);
        const spear = detail(MeshBuilder.CreateCylinder(`porta-civica-gate-${leaf.id}-finial-${i}`,
          { height: gate.finial, diameterTop: 0, diameterBottom: .055, tessellation: 4 }, scene), IRON);
        spear.position.set(bx, gate.top + gate.finial / 2, z);
        // Scroll band between the band and top rails: one C-scroll per bay.
        if (i < gate.bars - 1) {
          const scroll = detail(MeshBuilder.CreateTorus(`porta-civica-gate-${leaf.id}-scroll-${i}`,
            { diameter: span / gate.bars * .82, thickness: .014, tessellation: 12 }, scene), IRON);
          scroll.position.set(bx - span / gate.bars / 2, 1.93, z);
          scroll.rotation.x = Math.PI / 2;
        }
      }
      for (const y of [.42, 1.92]) {
        box(`porta-civica-gate-${leaf.id}-pintle-${y}`, x0 + .02, y, z, .06, .12, .07, IRON);
        box(`porta-civica-gate-${leaf.id}-hinge-strap-${y}`, x0 - .2, y, z, .36, .05, .065, IRON);
      }
      box(`porta-civica-gate-${leaf.id}-drop-bolt`, x1 + .07, .32, z, .025, .5, .025, IRON_LIGHT);
    }
    lantern('porta-civica-lantern-east', g.face + g.depth, 2.75, g.to + .08, 1, 0);
    lantern('porta-civica-lantern-west', g.face, 2.75, g.from - .08, -1, 0);
  }
  {
    const rb = FONTESSA_TOWN_HALL_REAR_BAFFLE;
    const rx = (rb.minX + rb.maxX) / 2, rz = (rb.minZ + rb.maxZ) / 2;
    box('hall-rear-baffle-coping', rx, rb.height + .06, rz, rb.maxX - rb.minX + .16, .14, rb.maxZ - rb.minZ + .16, '#dfd0b3');
    box('hall-rear-baffle-plinth', rx, .24, rz, rb.maxX - rb.minX + .10, .48, rb.maxZ - rb.minZ + .10, '#b5a285');
    const cs = FONTESSA_RETAKE_CRACK_SEAL;
    box('retake-crack-seal-coping', (cs.minX + cs.maxX) / 2, cs.height + .05, (cs.minZ + cs.maxZ) / 2,
      cs.maxX - cs.minX + .08, .12, cs.maxZ - cs.minZ + .14, '#d8c6a6');
  }

  // =========================================================================
  // TOWN HALL (PALAZZO COMUNALE) DETAILED INTERIOR
  // =========================================================================
  {
    // Oak ceiling joists across expanded Council Hall (cutaway-aware)
    for (const z of [27.8, 29.6, 31.4, 33.2, 35.8]) {
      const joist = box(`town-hall-ceiling-beam-${z}`, (hall.minX + hall.maxX) / 2, header - .11, z,
        hall.maxX - hall.minX - .35, .18, .18, '#694e36');
      joist.metadata = { cutawayRoof: true };
    }
    // North Vestibule Clerk's Counter trim, brass scales & stacked parchment ledgers
    const scr = FONTESSA_TOWN_HALL_VESTIBULE_SCREEN;
    const sx = (scr.minX + scr.maxX) / 2, sz = (scr.minZ + scr.maxZ) / 2;
    const sw = scr.maxX - scr.minX, sd = scr.maxZ - scr.minZ;
    box('town-hall-clerk-cornice', sx, scr.height + .04, sz, sw + .10, .10, sd + .12, '#cbb899');
    box('town-hall-clerk-counter-ledge', sx, 1.12, scr.maxZ + .12, sw - .25, .08, .28, '#8d6947');
    box('town-hall-clerk-ledger-1', sx - .35, 1.19, scr.maxZ + .12, .36, .06, .26, '#5a3f32');
    box('town-hall-clerk-ledger-2', sx + .28, 1.18, scr.maxZ + .11, .30, .04, .22, '#dfd2b1');
    // East Archive Bookcases with rows of leatherbound ledgers & scrolls
    const sh = FONTESSA_TOWN_HALL_INTERIOR.shelves;
    const shX = sh.minX - .02;
    for (let row = 0; row < 4; row++) {
      const ry = sh.baseY + .45 + row * .48;
      box(`town-hall-shelf-plank-${row}`, (sh.minX + sh.maxX) / 2, ry, (sh.minZ + sh.maxZ) / 2,
        sh.maxX - sh.minX + .06, .05, sh.maxZ - sh.minZ - .08, '#95704c');
      for (let b = 0; b < 8; b++) {
        const bz = sh.minZ + .35 + b * .52;
        const col = ['#6f3b31', '#3b544c', '#82643d', '#4c4f61', '#7b4938'][((row * 5) + b) % 5];
        box(`town-hall-book-group-${row}-${b}`, shX + .12, ry + .17, bz, .22, .29, .34, col);
      }
    }
    // Magistrate's Desk top trim, blotter, candelabra & high-back council chair
    const dsk = FONTESSA_TOWN_HALL_INTERIOR.desk;
    const dx = (dsk.minX + dsk.maxX) / 2, dz = (dsk.minZ + dsk.maxZ) / 2;
    box('town-hall-desk-top', dx, dsk.height + .02, dz, dsk.maxX - dsk.minX + .12, .07, dsk.maxZ - dsk.minZ + .12, '#a37b52');
    box('town-hall-desk-map-scroll', dx, dsk.height + .065, dz + .15, .58, .02, .42, '#e2d5b5');
    box('town-hall-desk-inkstand', dx + .34, dsk.height + .08, dz - .42, .16, .06, .16, '#485049');
    box('town-hall-chair-seat', dsk.maxX + .26, dsk.baseY + .46, dz, .42, .06, .44, '#7d5a3b');
    box('town-hall-chair-back', dsk.maxX + .44, dsk.baseY + .88, dz, .06, .84, .44, '#6d4c31');
    // Council Bench cushion/backrest & civic wall banners + interior sconces
    const bn = FONTESSA_TOWN_HALL_INTERIOR.bench;
    box('town-hall-bench-top', (bn.minX + bn.maxX) / 2, bn.height + .02, (bn.minZ + bn.maxZ) / 2,
      bn.maxX - bn.minX + .06, .06, bn.maxZ - bn.minZ + .06, '#a4815a');
    box('town-hall-civic-banner-west', hall.minX + .30, 2.28, 29.2, .04, 1.15, .56, '#7b3e33');
    box('town-hall-civic-banner-gold', hall.minX + .32, 2.28, 29.2, .02, .22, .54, '#d9ba74');
    lantern('town-hall-interior-sconce-east', hall.maxX, 2.48, 33.8, -1, 0);
    lantern('town-hall-interior-sconce-south', -28.0, 2.48, hall.minZ + .38, 0, 1);
  }

  // =========================================================================
  // CLOCK TOWER (CAMPANILE) DETAILED INTERIOR — GEARS, COUNTERWEIGHTS & BENCH
  // =========================================================================
  {
    const ctFloor = FONTESSA_HEAVEN_Y;
    // Timber ceiling joists framing the bell-rope shaft
    for (const z of [18.9, 20.0, 21.1]) {
      const beam = box(`clock-tower-joist-${z}`, (clockTower.minX + clockTower.maxX) / 2, header - .10, z,
        clockTower.maxX - clockTower.minX - .72, .16, .16, '#654c35');
      beam.metadata = { cutawayRoof: true };
    }
    // Exposed Patinated Brass Clockwork Gear Assembly in a timber wall frame on the west interior wall
    const wb = FONTESSA_CLOCK_TOWER_INTERIOR.weightBox;
    const gx = wb.minX + .24, gz = (wb.minZ + wb.maxZ) / 2;
    for (const zOff of [-.52, .52]) {
      box(`clockwork-frame-post-${zOff}`, gx + .12, ctFloor + 1.55, gz + zOff, .10, 1.35, .10, '#6a4d34');
    }
    for (const yOff of [.92, 2.18]) {
      box(`clockwork-frame-bar-${yOff}`, gx + .12, ctFloor + yOff, gz, .10, .10, 1.18, '#6a4d34');
    }
    for (const [idx, [dy, dz, dia, col]] of [
      [1.56, 0, .74, '#a6894b'],
      [1.88, .36, .42, '#8b733e'],
      [1.24, -.34, .48, '#9b7f45'],
    ].entries() as IterableIterator<[number, [number, number, number, string]]>) {
      const gear = detail(MeshBuilder.CreateCylinder(`clockwork-brass-gear-${idx}`, {
        height: .07, diameter: dia, tessellation: 14,
      }, scene), col);
      gear.rotation.z = Math.PI / 2;
      gear.position.set(gx + .12, ctFloor + dy, gz + dz);
    }
    // Hanging bronze counterweight cylinder & chain descending into the timber weight-box
    const weight = detail(MeshBuilder.CreateCylinder('clockwork-counterweight', {
      height: .44, diameter: .18, tessellation: 12,
    }, scene), '#7b6840');
    weight.position.set(gx + .22, ctFloor + 1.06, gz + .24);
    craft.beam('clockwork-weight-chain', new Vector3(gx + .22, ctFloor + 1.28, gz + .24),
      new Vector3(gx + .22, header - .12, gz + .24), .032, .032, '#485047');
    box('clockwork-weight-box-lip', (wb.minX + wb.maxX) / 2, wb.height + .02, gz, wb.maxX - wb.minX + .06, .06, wb.maxZ - wb.minZ + .06, '#876646');

    // Clockmaker's Workbench trim, spare gear & oil lamp (SW corner)
    const bench = FONTESSA_CLOCK_TOWER_INTERIOR.workbench;
    const bx = (bench.minX + bench.maxX) / 2, bz = (bench.minZ + bench.maxZ) / 2;
    box('clock-workbench-top', bx, bench.height + .02, bz, bench.maxX - bench.minX + .08, .065, bench.maxZ - bench.minZ + .08, '#9e7850');
    const spareGear = detail(MeshBuilder.CreateCylinder('clock-workbench-spare-gear', {
      height: .035, diameter: .28, tessellation: 12,
    }, scene), '#ad8f4d');
    spareGear.position.set(bx + .14, bench.height + .07, bz - .12);
    box('clock-workbench-toolbox', bx - .22, bench.height + .14, bz + .18, .38, .22, .24, '#5f4632');

    // Maintenance Crate trim (NW corner — jumpable perch!)
    const mc = FONTESSA_CLOCK_TOWER_INTERIOR.maintenanceCrate;
    box('clock-maint-crate-lid', (mc.minX + mc.maxX) / 2, mc.height + .018, (mc.minZ + mc.maxZ) / 2,
      mc.maxX - mc.minX + .05, .05, mc.maxZ - mc.minZ + .05, '#b08b60');

    // Coiled bell-rope beside the turn baffle & warm tower lantern
    const ropeCoil = detail(MeshBuilder.CreateTorus('clock-tower-bell-rope-coil', {
      diameter: .44, thickness: .075, tessellation: 16,
    }, scene), '#b89f72');
    ropeCoil.position.set(-30.92, ctFloor + .04, 19.82);
    craft.beam('clock-tower-bell-rope-drop', new Vector3(-30.92, ctFloor + .08, 19.82),
      new Vector3(-30.92, header - .08, 19.82), .036, .036, '#b89f72');
    lantern('clock-tower-interior-lantern', clockTower.maxX - .36, 2.52, 21.55, -1, 0);
  }
  craft.flush();
}
