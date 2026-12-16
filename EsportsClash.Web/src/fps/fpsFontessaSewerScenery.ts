import { MeshBuilder, PointLight, Color3, Vector3, StandardMaterial, type Mesh, type Scene } from '@babylonjs/core';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import type { LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { buildFontessaCraft } from './fpsFontessaCraft.ts';
import {
  FONTESSA_FORNO_MURDER_HOLE, FONTESSA_SEWER_BEND_BEAMS, FONTESSA_SEWER_CEILING_Y, FONTESSA_SEWER_CHAMBERS,
  FONTESSA_SEWER_PUMP, FONTESSA_SEWER_RIBS, FONTESSA_SEWER_SHAFTS, FONTESSA_SEWER_VAULT, FONTESSA_SEWER_Y,
} from './fpsFontessaSewer.ts';

const IRON = '#3d4942', BRICK = '#8b735f', COPING = '#cbbba0';

/**
 * Brick-vaulted storm sewer ("Chiavica") with its valve-room cubby, plus the Forno murder-hole surround.
 * The side walls, cheeks, pilasters, beams and flat ceilings are drawn by the viewer from their solids; this adds the
 * vaults (whose collision is the `sewer-vault-fill-` slices), the pump (`sewer-cubby-pump`) and uncollided dressing
 * that stays overhead, flush with the floor, or within an actor radius of a wall.
 * All geometry is constructed once during the loading stage (zero runtime mesh creation).
 */
export function buildFontessaSewerScenery(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary): void {
  const { box, detail } = b;
  const craft = buildFontessaCraft(scene, b, surfaces);
  const { mid, market } = FONTESSA_SEWER_SHAFTS;
  const { west, bend, east, cubby } = FONTESSA_SEWER_CHAMBERS;
  const Y = FONTESSA_SEWER_Y, { springY, rise } = FONTESSA_SEWER_VAULT;
  const flat = (mesh: Mesh) => { mesh.metadata = { ...(mesh.metadata ?? {}), castShadow: false }; return mesh; };
  const glow = (name: string, color: Color3, strength: number) => {
    const material = new StandardMaterial(name, scene);
    material.diffuseColor = color; material.emissiveColor = color.scale(strength); material.specularColor = new Color3(.2, .18, .14);
    return material;
  };
  const lampGlass = glow('sewer-lamp-glass-mat', new Color3(1, .78, .46), .95);
  const water = new StandardMaterial('sewer-puddle-mat', scene);
  water.diffuseColor = new Color3(.1, .13, .12); water.specularColor = new Color3(.75, .7, .6); water.specularPower = 96;
  water.alpha = .72;

  // Manhole pits: one dressed coping slab capping each cheek, a kerb across the closed end, iron rails on the coping,
  // a wall handrail following the stair inside each cheek, nosed treads, and the lifted cover lying on the paving.
  for (const [id, shaft, descendsEast] of [['mid', mid, true], ['market', market, false]] as const) {
    const cx = (shaft.minX + shaft.maxX) / 2, cz = (shaft.minZ + shaft.maxZ) / 2, len = shaft.maxX - shaft.minX;
    for (const side of [-1, 1]) {
      const wallZ = side < 0 ? shaft.minZ - .125 : shaft.maxZ + .125;
      box(`sewer-${id}-coping-${side}`, cx, .705, wallZ, len + .4, .05, .33, COPING);
      box(`sewer-${id}-coping-drip-${side}`, cx, .665, wallZ - side * .175, len + .3, .03, .02, '#b4a68c');
      craft.beam(`sewer-${id}-rail-top-${side}`,
        new Vector3(shaft.minX - .1, 1.12, wallZ), new Vector3(shaft.maxX + .1, 1.12, wallZ), .042, .042, IRON);
      craft.beam(`sewer-${id}-rail-mid-${side}`,
        new Vector3(shaft.minX - .1, .93, wallZ), new Vector3(shaft.maxX + .1, .93, wallZ), .026, .026, '#465249');
      for (let i = 0; i <= 5; i++) box(`sewer-${id}-rail-post-${side}-${i}`, shaft.minX - .05 + (len + .1) * i / 5, .92, wallZ, .05, .42, .05, IRON);
      // Handrail on the inner cheek face, descending with the treads.
      const railZ = side < 0 ? shaft.minZ + .07 : shaft.maxZ - .07;
      const top = new Vector3(descendsEast ? shaft.minX + .15 : shaft.maxX - .15, .92, railZ);
      const foot = new Vector3(descendsEast ? shaft.maxX - .1 : shaft.minX + .1, Y + .92, railZ);
      craft.beam(`sewer-${id}-handrail-${side}`, top, foot, .04, .04, '#5a4a3c');
    }
    // Flush kerb along the tunnel end of the pit, level with the paving.
    const endX = descendsEast ? shaft.maxX + .09 : shaft.minX - .09;
    flat(box(`sewer-${id}-end-kerb`, endX, .02, cz, .18, .04, shaft.maxZ - shaft.minZ + .5, COPING));
    const stepRun = len / shaft.steps;
    for (let i = 0; i < shaft.steps; i++) {
      const y = descendsEast ? Y * (i + 1) / shaft.steps : Y * (shaft.steps - i) / shaft.steps;
      const sx = shaft.minX + i * stepRun + (descendsEast ? .04 : stepRun - .04);
      flat(box(`sewer-${id}-nosing-${i}`, sx, y - .02, cz, .08, .05, shaft.maxZ - shaft.minZ - .04, '#ada189'));
    }
    // The lifted cover and its frame ring lie on the paving at the street end of the pit.
    const coverX = descendsEast ? shaft.minX - .75 : shaft.maxX - .55;
    const coverZ = descendsEast ? shaft.minZ + .55 : shaft.maxZ + .8;
    const cover = flat(detail(MeshBuilder.CreateCylinder(`sewer-${id}-manhole-cover`, { height: .05, diameter: .9, tessellation: 24 }, scene), '#444b45'));
    cover.position.set(coverX, .025, coverZ);
    const ring = flat(detail(MeshBuilder.CreateTorus(`sewer-${id}-cover-ring`, { diameter: .2, thickness: .025, tessellation: 12 }, scene), '#63685c'));
    ring.position.set(coverX + .22, .055, coverZ);
  }

  // Brick barrel vaults over the straight runs, springing from the side walls; ribs on pilasters below them.
  const vaultTop = 0;
  craft.arch('sewer-vault-west', 'z', west.minZ, west.maxZ, west.minX, west.maxX - west.minX,
    springY, rise, vaultTop, BRICK, true, 'clay');
  craft.arch('sewer-vault-east', 'z', east.minZ, east.maxZ, east.minX, east.maxX - east.minX,
    springY, rise, vaultTop, BRICK, true, 'clay');
  for (const [run, xs, chamber] of [['west', FONTESSA_SEWER_RIBS.west, west], ['east', FONTESSA_SEWER_RIBS.east, east]] as const) {
    for (const [i, x] of xs.entries()) {
      craft.arch(`sewer-rib-${run}-${i}`, 'z', chamber.minZ + .12, chamber.maxZ - .12, x - .11, .22,
        springY, rise - .09, FONTESSA_SEWER_CEILING_Y, '#a08a6c', false, 'stone');
      for (const z of [chamber.minZ + .06, chamber.maxZ - .06]) {
        box(`sewer-rib-${run}-${i}-capital-${z}`, x, springY - .03, z, .38, .06, .16, '#b3a083');
      }
    }
  }
  // Stone corbels carry the bend chamber's two beams on its end walls.
  for (const [i, beam] of FONTESSA_SEWER_BEND_BEAMS.entries()) {
    const x = (beam.minX + beam.maxX) / 2;
    for (const z of [bend.minZ + .09, bend.maxZ - .09]) box(`sewer-bend-corbel-${i}-${z}`, x, FONTESSA_SEWER_CEILING_Y - .25, z, .28, .18, .18, '#a69678');
  }

  // Wet floor: a dark damp band at the foot of every wall, a grated drain channel down each run and the bend,
  // a round sump grate at the bend and standing puddles.
  for (const [id, x0, x1, z] of [
    ['west-s', west.minX, bend.maxX, west.minZ + .02], ['west-n', west.minX, bend.minX, west.maxZ - .02],
    ['east-s', bend.maxX, east.maxX, east.minZ + .02], ['east-n', bend.minX, east.maxX, east.maxZ - .02],
  ] as const) flat(box(`sewer-damp-${id}`, (x0 + x1) / 2, Y + .14, z, x1 - x0, .28, .03, '#4f4a40'));
  for (const [id, x0, x1, z] of [
    ['west', west.minX + .2, bend.minX + 1.5, (west.minZ + west.maxZ) / 2],
    ['east', bend.minX + 1.5, east.maxX - .2, (east.minZ + east.maxZ) / 2],
  ] as const) {
    flat(box(`sewer-drain-channel-${id}`, (x0 + x1) / 2, Y + .006, z, x1 - x0, .012, .4, '#243d3c'));
    const bars = Math.floor((x1 - x0) / .32);
    for (let i = 0; i < bars; i++) flat(box(`sewer-drain-grate-${id}-${i}`, x0 + .16 + i * .32, Y + .018, z, .045, .012, .42, '#4c524b'));
  }
  flat(box('sewer-drain-channel-bend', bend.minX + 1.5, Y + .006, (west.minZ + west.maxZ + east.minZ + east.maxZ) / 4,
    .4, .012, (east.minZ + east.maxZ - west.minZ - west.maxZ) / 2, '#243d3c'));
  const sump = flat(detail(MeshBuilder.CreateCylinder('sewer-bend-sump-grate', { height: .02, diameter: .7, tessellation: 20 }, scene), '#3b413d'));
  sump.position.set(bend.minX + 1.5, Y + .012, (west.minZ + west.maxZ + east.minZ + east.maxZ) / 4);
  for (const [i, x, z, r] of [[0, 5.6, 15.6, .55], [1, 8.4, 18.2, .7], [2, 11.2, 15.0, .45], [3, 14.2, 16.9, .6], [4, 12.9, 18.4, .35]] as const) {
    const puddle = flat(MeshBuilder.CreateDisc(`sewer-puddle-${i}`, { radius: r, tessellation: 18 }, scene));
    puddle.rotation.x = Math.PI / 2; puddle.scaling.y = .62; puddle.position.set(x, Y + .022, z);
    puddle.material = water; puddle.isPickable = false;
  }

  // Iron water mains on brackets along the side walls, below the springing.
  for (const [id, p0, p1] of [
    ['west-pipe', new Vector3(west.minX + .1, Y + 1.42, west.minZ + .13), new Vector3(bend.maxX - .1, Y + 1.42, west.minZ + .13)],
    ['east-pipe', new Vector3(bend.minX + .1, Y + 1.42, east.maxZ - .13), new Vector3(east.maxX - .1, Y + 1.42, east.maxZ - .13)],
  ] as const) {
    const pipe = craft.beam(`sewer-${id}`, p0, p1, .12, .12, '#5d4a3d');
    if (surfaces) pipe.material = surfaces.material('metal', '#5d4a3d');
    for (let x = p0.x + .5; x < p1.x - .2; x += 1.4) box(`sewer-${id}-bracket-${x.toFixed(1)}`, x, Y + 1.42, p0.z, .06, .2, .2, IRON);
  }

  // Valve station in the cubby: plinth, pump barrel and dome, the hand wheel facing the bend, a gauge, and the
  // rising main into the ceiling. Its outline is the `sewer-cubby-pump` solid.
  const pump = FONTESSA_SEWER_PUMP, pcx = (pump.minX + pump.maxX) / 2, pcz = (pump.minZ + pump.maxZ) / 2;
  box('sewer-pump-plinth', pcx, Y + .06, pcz, pump.maxX - pump.minX, .12, pump.maxZ - pump.minZ, '#9c9079');
  const barrel = detail(MeshBuilder.CreateCylinder('sewer-pump-barrel', { height: .74, diameter: .52, tessellation: 20 }, scene), '#3f4741');
  barrel.position.set(pcx, Y + .49, pcz);
  const dome = detail(MeshBuilder.CreateSphere('sewer-pump-dome', { diameter: .52, slice: .5, segments: 12 }, scene), '#4a544c');
  dome.position.set(pcx, Y + .86, pcz);
  for (const y of [Y + .2, Y + .78]) {
    const band = detail(MeshBuilder.CreateTorus(`sewer-pump-band-${y.toFixed(2)}`, { diameter: .53, thickness: .04, tessellation: 20 }, scene), '#7a5d3c');
    band.position.set(pcx, y, pcz);
  }
  const wheelX = pump.minX - .01, wheelY = Y + .74;
  box('sewer-pump-spindle', pump.minX + .08, wheelY, pcz, .2, .05, .05, '#5c5a52');
  const wheel = detail(MeshBuilder.CreateTorus('sewer-pump-handle-wheel', { diameter: .46, thickness: .045, tessellation: 24 }, scene), '#8a2f24');
  wheel.position.set(wheelX, wheelY, pcz); wheel.rotation.z = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const spoke = box(`sewer-pump-wheel-spoke-${i}`, wheelX, wheelY, pcz, .025, .44, .025, '#8a2f24');
    spoke.rotation.x = i * Math.PI / 3;
  }
  const dial = detail(MeshBuilder.CreateCylinder('sewer-pump-gauge-dial', { height: .04, diameter: .2, tessellation: 18 }, scene), '#2f3430');
  dial.rotation.z = Math.PI / 2; dial.position.set(cubby.maxX - .03, Y + 1.32, pcz - .42);
  const face = MeshBuilder.CreateDisc('sewer-pump-gauge-face', { radius: .082, tessellation: 18 }, scene);
  face.rotation.y = Math.PI / 2; face.position.set(cubby.maxX - .055, Y + 1.32, pcz - .42);
  face.material = glow('sewer-gauge-face-mat', new Color3(.93, .88, .74), .35); face.isPickable = false;
  const needle = box('sewer-pump-gauge-needle', cubby.maxX - .06, Y + 1.34, pcz - .44, .005, .07, .008, '#7a1d18');
  needle.rotation.x = .7;
  craft.beam('sewer-pump-gauge-pipe', new Vector3(cubby.maxX - .05, Y + 1.22, pcz - .42), new Vector3(pump.maxX - .05, Y + .9, pump.minZ + .1), .03, .03, '#6b5a44');
  const main = detail(MeshBuilder.CreateCylinder('sewer-pump-rising-main', { height: FONTESSA_SEWER_CEILING_Y - (Y + .95), diameter: .14, tessellation: 12 }, scene), '#5d4a3d');
  main.position.set(cubby.maxX - .1, (FONTESSA_SEWER_CEILING_Y + Y + .95) / 2, pump.maxZ + .14);
  if (surfaces) { barrel.material = surfaces.material('metal', '#3f4741'); main.material = surfaces.material('metal', '#5d4a3d'); }
  box('sewer-pump-outlet', pcx + .06, Y + .95, pump.maxZ + .07, .12, .12, .2, '#4a544c');

  // Warm caged bulkhead lamps: one per run and one over the valve station (the sewer's three point lights).
  for (const [i, lx, ly, lz, facing] of [
    [0, 5.55, Y + 1.5, west.maxZ, -1],
    [1, cubby.maxX, Y + 1.85, pcz - .75, 0],
    [2, 13.0, Y + 1.5, east.maxZ, -1],
  ] as const) {
    const onBack = facing === 0;
    const out = onBack ? new Vector3(-1, 0, 0) : new Vector3(0, 0, -1);
    const at = (d: number) => new Vector3(lx, ly, lz).add(out.scale(d));
    const base = at(.045);
    box(`sewer-bulkhead-base-${i}`, base.x, base.y, base.z, onBack ? .09 : .24, .28, onBack ? .24 : .09, IRON);
    const bulbAt = at(.13);
    const bulb = MeshBuilder.CreateBox(`sewer-bulkhead-bulb-${i}`, { width: onBack ? .09 : .16, height: .2, depth: onBack ? .16 : .09 }, scene);
    bulb.position.copyFrom(bulbAt); bulb.material = lampGlass; bulb.isPickable = false; flat(bulb);
    for (const dy of [-.07, 0, .07]) {
      const cage = at(.185);
      box(`sewer-bulkhead-cage-${i}-${dy}`, cage.x, ly + dy, cage.z, onBack ? .02 : .2, .018, onBack ? .2 : .02, IRON);
    }
    const light = new PointLight(`sewer-lamp-light-${i}`, at(.5), scene);
    light.diffuse = new Color3(1, .74, .42);
    light.intensity = .62;
    light.range = 7;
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
