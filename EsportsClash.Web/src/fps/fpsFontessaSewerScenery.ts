import { MeshBuilder, PointLight, Color3, Vector3, type Scene } from '@babylonjs/core';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import type { LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { buildFontessaCraft } from './fpsFontessaCraft.ts';
import {
  FONTESSA_FORNO_MURDER_HOLE, FONTESSA_SEWER_CEILING_Y, FONTESSA_SEWER_CHAMBERS,
  FONTESSA_SEWER_SHAFTS, FONTESSA_SEWER_Y,
} from './fpsFontessaSewer.ts';

/**
 * Detailed Mediterranean cistern & storm-sewer ("Chiavica") architecture + Forno murder-hole surround.
 * All geometry is constructed once during the loading stage (zero runtime mesh creation).
 */
export function buildFontessaSewerScenery(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary): void {
  const { box, detail } = b;
  const craft = buildFontessaCraft(scene, b, surfaces);
  const { mid, market } = FONTESSA_SEWER_SHAFTS;
  const { west, bend, east } = FONTESSA_SEWER_CHAMBERS;

  // Cast-iron manhole portals, propped circular covers, iron guardrails and warning stone curbs at both ends.
  for (const [id, shaft, openWest] of [['mid', mid, true], ['market', market, false]] as const) {
    const cx = (shaft.minX + shaft.maxX) / 2;
    const cz = (shaft.minZ + shaft.maxZ) / 2;
    const len = shaft.maxX - shaft.minX;
    const mouthX = openWest ? shaft.maxX - .45 : shaft.minX + .45;

    // Dressed stone curb coping + wrought-iron guardrails on both side cheeks.
    for (const side of [-1, 1]) {
      const railZ = side < 0 ? shaft.minZ - .12 : shaft.maxZ + .12;
      box(`sewer-${id}-curb-cap-${side}`, cx, .635, railZ, len + .32, .085, .31, '#cbbba0');
      craft.beam(`sewer-${id}-rail-top-${side}`,
        new Vector3(shaft.minX - .06, .98, railZ), new Vector3(shaft.maxX + .06, .98, railZ), .044, .044, '#3d4942');
      craft.beam(`sewer-${id}-rail-mid-${side}`,
        new Vector3(shaft.minX - .06, .79, railZ), new Vector3(shaft.maxX + .06, .79, railZ), .028, .028, '#465249');
      for (let i = 0; i <= 4; i++) {
        const px = shaft.minX + (len * i) / 4;
        box(`sewer-${id}-rail-post-${side}-${i}`, px, .81, railZ, .052, .38, .052, '#3d4942');
      }
    }

    // Cast-iron manhole rim ring + heavy propped circular manhole cover resting against the curb.
    const rim = detail(MeshBuilder.CreateTorus(`sewer-${id}-manhole-rim`, {
      diameter: 1.06, thickness: .11, tessellation: 24,
    }, scene), '#3b413d');
    rim.position.set(mouthX, .67, shaft.maxZ + .22);
    rim.rotation.x = Math.PI / 2;

    const cover = detail(MeshBuilder.CreateCylinder(`sewer-${id}-manhole-cover`, {
      height: .075, diameter: .96, tessellation: 24,
    }, scene), '#444b45');
    cover.position.set(mouthX + (openWest ? .14 : -.14), .52, shaft.maxZ + .34);
    cover.rotation.x = 1.24;
    cover.rotation.z = openWest ? -.16 : .16;
    const handle = detail(MeshBuilder.CreateTorus(`sewer-${id}-cover-ring`, {
      diameter: .22, thickness: .03, tessellation: 14,
    }, scene), '#63685c');
    handle.position.set(mouthX + (openWest ? .14 : -.14), .72, shaft.maxZ + .40);

    // Stone tread nosings + recessed wall iron handrail descending into the tunnel.
    const stepRun = len / shaft.steps;
    for (let i = 0; i < shaft.steps; i++) {
      const y = openWest
        ? FONTESSA_SEWER_Y * (i + 1) / shaft.steps
        : FONTESSA_SEWER_Y * (shaft.steps - 1 - i) / shaft.steps;
      const sx = shaft.minX + i * stepRun + (openWest ? .04 : stepRun - .04);
      box(`sewer-${id}-nosing-${i}`, sx, y - .025, cz, .08, .055, shaft.maxZ - shaft.minZ - .04, '#ada189')
        .metadata = { castShadow: false };
    }

    // Stone lintel arch marking the tunnel mouth at the bottom of the stairs.
    const mouthFace = openWest ? shaft.maxX : shaft.minX - .34;
    craft.arch(`sewer-${id}-mouth-arch`, 'z', shaft.minZ, shaft.maxZ, mouthFace, .34,
      FONTESSA_SEWER_Y + 1.48, .38, -.16, '#958975', false, 'stone');
  }

  // Underground vaulted brick arch ribs, drainage grates, rusted water pipes & warm bulkhead lanterns.
  const ribSpots: { x: number; z: number; alongZ: boolean }[] = [
    { x: 5.7, z: (west.minZ + west.maxZ) / 2, alongZ: true },
    { x: 7.2, z: (west.minZ + west.maxZ) / 2, alongZ: true },
    { x: 9.1, z: 15.85, alongZ: false },
    { x: 11.4, z: (east.minZ + east.maxZ) / 2, alongZ: true },
    { x: 13.4, z: (east.minZ + east.maxZ) / 2, alongZ: true },
  ];
  for (const [i, rib] of ribSpots.entries()) {
    const span = 1.78;
    const min = (rib.alongZ ? rib.z : rib.x) - span / 2;
    const max = (rib.alongZ ? rib.z : rib.x) + span / 2;
    const face = (rib.alongZ ? rib.x : rib.z) - .14;
    craft.arch(`sewer-vault-rib-${i}`, rib.alongZ ? 'z' : 'x', min, max, face, .28,
      FONTESSA_SEWER_Y + 1.42, .42, FONTESSA_SEWER_CEILING_Y, '#8b735f', false, 'clay');
  }

  // Shallow central drainage channel & iron grates running the length of the tunnel floor.
  for (const [id, x0, x1, z] of [
    ['west', west.minX + .2, bend.maxX - .4, (west.minZ + west.maxZ) / 2],
    ['east', bend.minX + .4, east.maxX - .2, (east.minZ + east.maxZ) / 2],
  ] as const) {
    box(`sewer-drain-channel-${id}`, (x0 + x1) / 2, FONTESSA_SEWER_Y + .008, z, x1 - x0, .016, .42, '#2d4b4a')
      .metadata = { castShadow: false };
    const bars = Math.floor((x1 - x0) / .35);
    for (let i = 0; i < bars; i++) {
      box(`sewer-drain-grate-${id}-${i}`, x0 + .2 + i * .35, FONTESSA_SEWER_Y + .02, z, .05, .014, .44, '#4c524b')
        .metadata = { castShadow: false };
    }
  }
  box('sewer-drain-channel-bend', (bend.minX + bend.maxX) / 2, FONTESSA_SEWER_Y + .008,
    (west.maxZ + east.minZ) / 2, .42, .016, east.maxZ - west.minZ - 1.1, '#2d4b4a').metadata = { castShadow: false };

  // Overhead rusted iron municipal water pipes along the tunnel side walls.
  for (const [id, p0, p1] of [
    ['west-pipe', new Vector3(4.9, FONTESSA_SEWER_Y + 1.62, west.minZ + .12), new Vector3(10.2, FONTESSA_SEWER_Y + 1.62, west.minZ + .12)],
    ['east-pipe', new Vector3(8.0, FONTESSA_SEWER_Y + 1.62, east.maxZ - .12), new Vector3(15.2, FONTESSA_SEWER_Y + 1.62, east.maxZ - .12)],
  ] as const) {
    const pipe = craft.beam(`sewer-${id}`, p0, p1, .11, .11, '#5d4a3d');
    if (surfaces) pipe.material = surfaces.material('metal', '#5d4a3d');
  }

  // Warm caged sewer bulkhead lamps illuminating the subterranean bend and both approaches.
  for (const [i, lx, lz] of [
    [0, 6.2, west.minZ + .14],
    [1, 9.1, 16.0],
    [2, 12.6, east.maxZ - .14],
  ] as const) {
    const ly = FONTESSA_SEWER_Y + 1.56;
    box(`sewer-bulkhead-base-${i}`, lx, ly, lz, .22, .26, .09, '#3e453f');
    box(`sewer-bulkhead-bulb-${i}`, lx, ly, lz + (i === 2 ? -.055 : .055), .14, .18, .07, '#e8bc73');
    const glow = new PointLight(`sewer-lamp-light-${i}`, new Vector3(lx, ly - .05, lz + (i === 2 ? -.35 : .35)), scene);
    glow.diffuse = new Color3(1, .76, .45);
    glow.intensity = .55;
    glow.range = 6.5;
  }

  // Forno / Piazza murder-hole permanent dressed-stone window surround, sill & splintered wood frame edge
  // (the breakable shutter panel itself is built and toggled dynamically by fpsLiveViewer).
  const hole = FONTESSA_FORNO_MURDER_HOLE;
  const hCenterZ = (hole.minZ + hole.maxZ) / 2;
  const hWidth = hole.maxZ - hole.minZ;
  const hHeight = hole.top - hole.sill;
  box('forno-murder-hole-sill-ledge', hole.face + hole.depth / 2, hole.sill - .04, hCenterZ,
    hole.depth + .18, .095, hWidth + .26, '#d6c3a4');
  box('forno-murder-hole-lintel-stone', hole.face + hole.depth / 2, hole.top + .06, hCenterZ,
    hole.depth + .16, .13, hWidth + .28, '#d4c0a0');
  for (const z of [hole.minZ - .06, hole.maxZ + .06]) {
    box(`forno-murder-hole-jamb-${z}`, hole.face + hole.depth / 2, (hole.sill + hole.top) / 2, z,
      hole.depth + .1, hHeight + .06, .11, '#cbb697');
  }
  // Splintered perimeter frame stubs left inside the opening after the shutter breaks.
  for (const [side, z] of [[-1, hole.minZ + .025], [1, hole.maxZ - .025]] as const) {
    box(`forno-murder-hole-frame-stub-${side}`, hole.face + hole.depth / 2, (hole.sill + hole.top) / 2, z,
      .14, hHeight - .02, .045, '#5f4632');
  }
  box('forno-murder-hole-frame-top-stub', hole.face + hole.depth / 2, hole.top - .02, hCenterZ,
    .14, .045, hWidth - .02, '#5f4632');
  box('forno-murder-hole-frame-bot-stub', hole.face + hole.depth / 2, hole.sill + .02, hCenterZ,
    .14, .045, hWidth - .02, '#5f4632');
}
