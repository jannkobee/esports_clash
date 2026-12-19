import { MeshDraft } from './fpsVillageMeshDraft.ts';
import {
  FONTESSA_BAKERY as hall, FONTESSA_BAKERY_DOORS, FONTESSA_BAKERY_ENTRY_EAVES, FONTESSA_BAKERY_ENTRY_RETURNS,
  FONTESSA_BAKERY_CULVERT, FONTESSA_BAKERY_CULVERT_PORTALS, FONTESSA_BAKERY_OVEN_CENTER, FONTESSA_BAKERY_OVEN_WING,
  fontessaTimberLeafTop, FONTESSA_BAKERY_PARTITION, FONTESSA_BAKERY_RACKS, FONTESSA_BAKERY_SERVICE, FONTESSA_BAKERY_STORE_DOORS, FONTESSA_BAKERY_STOREROOMS, FONTESSA_BAKERY_VENTS, FONTESSA_BAKERY_WEST_NAVE, FONTESSA_TIMBER_DOOR_LEAVES,
} from './fpsFontessaExpansion.ts';
import { CSG, Color3, DynamicTexture, Material, Mesh, MeshBuilder, PointLight, StandardMaterial, Vector3, type Scene } from '@babylonjs/core';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import type { LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { buildFontessaCraft, craftNoise } from './fpsFontessaCraft.ts';
import { dressFontessaBakeryPass, dressFontessaBakeryStores } from './fpsFontessaBakeryStores.ts';

export function buildFontessaBakery(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary): void {
  const craft = buildFontessaCraft(scene, b, surfaces), { box, detail } = b;
  const ox = FONTESSA_BAKERY_OVEN_CENTER.x, oz = FONTESSA_BAKERY_OVEN_CENTER.z;
  const mouthZ = oz - 2.33;
  // A modern wood-fired oven: dark microcement base, a mosaic-tiled dome, a steel mouth and a steel flue to the roof.
  const base = MeshBuilder.CreateBox('oven-base-source', { width: 5, height: 1.25, depth: 4.2 }, scene);
  base.position.set(ox, .625, oz);
  const dome = MeshBuilder.CreateSphere('oven-dome-source', { diameter: 1, segments: 32, slice: .5 }, scene);
  dome.scaling.set(5, 3.7, 4.2); dome.position.set(ox, 1.23, oz);
  const lowerCut = MeshBuilder.CreateBox('oven-mouth-source', { width: 1.6, height: .7, depth: 2.35 }, scene);
  lowerCut.position.set(ox, 1.0, oz - 1.45);
  const archCut = MeshBuilder.CreateCylinder('oven-arch-source', { diameter: 1.6, height: 2.35, tessellation: 32 }, scene);
  archCut.rotation.x = Math.PI / 2; archCut.position.set(ox, 1.4, oz - 1.45);
  for (const mesh of [base, dome, lowerCut, archCut]) mesh.computeWorldMatrix(true);
  const mouthCut = CSG.FromMesh(lowerCut).union(CSG.FromMesh(archCut));
  const ovenBase = detail(CSG.FromMesh(base).subtract(mouthCut).toMesh('bakery-oven-microcement-base', null, scene), '#4f5356');
  if (surfaces) ovenBase.material = surfaces.material('concrete', '#4f5356');
  const mosaic = new DynamicTexture('bakery-oven-mosaic', { width: 512, height: 512 }, scene, true);
  {
    const tiles = mosaic.getContext() as unknown as CanvasRenderingContext2D;
    tiles.fillStyle = '#2a2624'; tiles.fillRect(0, 0, 512, 512);
    const palette = ['#9c5a36', '#b06a3e', '#7e4630', '#c48a52', '#3b3634', '#4a423d', '#a87447', '#d0a25e'];
    for (let row = 0; row < 16; row++) for (let col = 0; col < 16; col++) {
      const n = craftNoise(row * 31 + col * 7 + 3);
      tiles.fillStyle = palette[Math.floor(n * palette.length) % palette.length];
      tiles.fillRect(col * 32 + 2, row * 32 + 2, 28, 28);
      tiles.fillStyle = `rgba(255,236,200,${.05 + craftNoise(row + col * 13) * .08})`;
      tiles.fillRect(col * 32 + 4, row * 32 + 4, 12, 6);
    }
    mosaic.update();
  }
  mosaic.uScale = 7; mosaic.vScale = 5;
  const mosaicMaterial = new StandardMaterial('bakery-oven-mosaic', scene);
  mosaicMaterial.diffuseTexture = mosaic;
  mosaicMaterial.specularColor = new Color3(.28, .24, .2); mosaicMaterial.specularPower = 48;
  const ovenDome = detail(CSG.FromMesh(dome).subtract(mouthCut).toMesh('bakery-oven-mosaic-dome', null, scene), '#8f5a3c');
  ovenDome.material = mosaicMaterial;
  for (const mesh of [base, dome, lowerCut, archCut]) mesh.dispose();
  const ovenBack = box('bakery-oven-bonded-rear', ox, .61, oz + .9, 4.997, 1.22, 2.3, '#474b4e');
  if (surfaces) ovenBack.material = surfaces.material('concrete', '#474b4e');
  // A blackened oak band where the dome sits on the base.
  box('bakery-oven-oak-band', ox, 1.26, oz - 2.12, 5.06, .07, .07, '#3a2b20');
  for (const x of [ox - 2.53, ox + 2.53]) box(`bakery-oven-oak-band-side-${x}`, x, 1.26, oz, .07, .07, 4.26, '#3a2b20');
  const mouthPath = Array.from({ length: 33 }, (_, i) => {
    const a = Math.PI - i * Math.PI / 32;
    return new Vector3(ox + Math.cos(a) * .9, 1.4 + Math.sin(a) * .9, mouthZ);
  });
  craft.surface(MeshBuilder.CreateTube('bakery-oven-arch-ring', { path: mouthPath, radius: .12, tessellation: 10 }, scene), 'metal', '#2b2d2f');
  for (const x of [ox - .89, ox + .89]) craft.surface(box(`bakery-oven-jamb-${x}`, x, 1.025, mouthZ, .22, .75, .32, '#7f868b'), 'metal', '#7f868b');
  box('bakery-hearth-masonry-support', ox, .31, mouthZ + .48, 2.05, .62, .85, '#55595c');
  box('bakery-oven-hearth-slab', ox, .65, mouthZ + .2, 2.4, .16, .8, '#2e3032');
  // A brushed-steel facing around the mouth.
  for (let i = 0; i < 17; i++) {
    const a = i * Math.PI / 17 + .004, c = (i + 1) * Math.PI / 17 - .004;
    const draft = new MeshDraft();
    const at = (angle: number, radius: number, z: number) => ({ x: ox + Math.cos(angle) * radius,
      y: 1.4 + Math.sin(angle) * radius, z });
    const uv: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]], mid = (a + c) / 2;
    for (const [z, normal] of [[mouthZ - .17, -1], [mouthZ + .2, 1]]) draft.quad([
      at(a,  .78, z), at(c,  .78, z), at(c, 1.02, z), at(a, 1.02, z)], { x: 0, y: 0, z: normal }, uv);
    for (const [r, sign] of [[ .78, -1], [1.02, 1]]) draft.quad([
      at(a, r, mouthZ - .17), at(c, r, mouthZ - .17), at(c, r, mouthZ + .2), at(a, r, mouthZ + .2)],
      { x: Math.cos(mid) * sign, y: Math.sin(mid) * sign, z: 0 }, uv);
    for (const [angle, sign] of [[a, -1], [c, 1]]) draft.quad([
      at(angle,  .78, mouthZ - .17), at(angle, 1.02, mouthZ - .17), at(angle, 1.02, mouthZ + .2), at(angle,  .78, mouthZ + .2)],
      { x: -Math.sin(angle) * sign, y: Math.cos(angle) * sign, z: 0 }, uv);
    craft.surface(draft.build(`bakery-oven-steel-facing-${i}`, scene), 'metal', '#8d9499');
  }
  // A thermometer over the mouth, set into the tiles along the dome's slope.
  const gaugeTilt = .62, gaugeY = 2.42, gaugeZ = oz - 1.62;
  const gauge = detail(MeshBuilder.CreateCylinder('bakery-oven-gauge-face', { height: .04, diameter: .3, tessellation: 28 }, scene), '#efe9dc');
  gauge.rotation.x = Math.PI / 2 - gaugeTilt; gauge.position.set(ox, gaugeY, gaugeZ);
  const bezel = detail(MeshBuilder.CreateTorus('bakery-oven-gauge-bezel', { diameter: .31, thickness: .035, tessellation: 28 }, scene), '#9aa1a6');
  bezel.rotation.x = Math.PI / 2 - gaugeTilt; bezel.position.set(ox, gaugeY, gaugeZ - .005);
  const tilt = new Vector3(0, Math.sin(gaugeTilt), -Math.cos(gaugeTilt));
  const onGauge = (u: number, v: number, out: number) =>
    new Vector3(ox + u, gaugeY + v * Math.cos(gaugeTilt), gaugeZ - v * Math.sin(gaugeTilt)).add(tilt.scale(out));
  craft.beam('bakery-oven-gauge-needle', onGauge(-.03, -.02, .03), onGauge(.085, .08, .03), .012, .006, '#b2322a');
  craft.beam('bakery-oven-gauge-red-zone', onGauge(.07, .07, .025), onGauge(.11, .0, .025), .02, .004, '#c9553d');
  // Embers and burning logs on the hearth; the fire below moves.
  const emberMaterial = new StandardMaterial('bakery-hearth-embers', scene);
  emberMaterial.disableLighting = true; emberMaterial.emissiveColor = new Color3(1, .42, .12);
  const embers = MeshBuilder.CreateBox('bakery-hearth-ember-bed', { width: 1.3, height: .05, depth: .9 }, scene);
  embers.position.set(ox, .75, oz - 1.05); embers.material = emberMaterial; embers.isPickable = false;
  embers.metadata = { castShadow: false };
  const soot = box('bakery-oven-dark-back', ox, 1.1, oz - .25, 1.59, 1.69, .027, '#1f1b18');
  soot.metadata = { castShadow: false };
  for (let i = 0; i < 6; i++) {
    const log = detail(MeshBuilder.CreateCylinder(`bakery-burning-log-${i}`, { height: .9, diameter: .17, tessellation: 8 }, scene), '#3a2820');
    log.rotation.z = Math.PI / 2; log.rotation.y = i % 2 ? .25 : -.2;
    log.position.set(ox - .3 + i % 2 * .5, .84 + Math.floor(i / 2) * .11, oz - 1.0 + i % 3 * .16);
  }
  const flameFrames = Array.from({ length: 6 }, (_, frame) => {
    const texture = new DynamicTexture(`bakery-hearth-flames-${frame}`, { width: 512, height: 512 }, scene, true);
    texture.hasAlpha = true;
    const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 512, 512);
    ctx.filter = 'blur(7px)';
    for (let i = 0; i < 26; i++) {
      // Each tongue breathes on its own phase, so the six frames play as one loop of moving flame.
      const phase = craftNoise(i + 40) * Math.PI * 2 + frame * Math.PI / 3;
      const sway = Math.sin(phase) * 14;
      const x = 100 + craftNoise(i + 2) * 312, h = (110 + craftNoise(i + 8) * 285) * (.78 + .22 * Math.sin(phase + 1.3));
      const gradient = ctx.createLinearGradient(x, 460, x, 460 - h);
      gradient.addColorStop(0, 'rgba(255,239,153,.95)');
      gradient.addColorStop(.3, 'rgba(255,181,50,.9)');
      gradient.addColorStop(.7, 'rgba(236,88,18,.65)');
      gradient.addColorStop(1, 'rgba(191,47,7,0)');
      ctx.fillStyle = gradient; ctx.beginPath();
      ctx.moveTo(x - 24, 460);
      ctx.bezierCurveTo(x - 48 + sway * .3, 410 - h * .2, x + 34 + sway, 460 - h * .7, x + 12 + sway * 1.6, 460 - h);
      ctx.bezierCurveTo(x + 58 + sway, 460 - h * .7, x + 35, 430, x + 24, 460);
      ctx.closePath(); ctx.fill();
    }
    ctx.filter = 'none';
    texture.update();
    const material = new StandardMaterial(`bakery-hearth-fire-${frame}`, scene);
    material.diffuseTexture = texture; material.emissiveTexture = texture;
    material.opacityTexture = texture; material.emissiveColor = new Color3(.9, .65, .3);
    material.disableLighting = true; material.backFaceCulling = false;
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    return material;
  });
  const flames = ([[0, 0, 1, 1.25], [-.3, .55, .78, 1.2], [.32, -.5, .84, 1.22]] as const).map(([dx, turn, size, y], i) => {
    const plane = detail(MeshBuilder.CreatePlane(`bakery-hearth-fire-${i}`, { width: 1.35, height: 1.1 }, scene), '#e7a349');
    plane.material = flameFrames[i * 2]; plane.rotation.y = turn; plane.scaling.set(size, size, 1);
    plane.position.set(ox + dx, y - (1 - size) * .55, oz - 1.18 + Math.abs(dx) * .3); plane.metadata = { castShadow: false };
    return { plane, size, y: plane.position.y };
  });
  const glow = new PointLight('bakery-oven-warm-bounce', new Vector3(ox, 1.3, oz - 1.28), scene);
  glow.diffuse = new Color3(1, .63, .27); glow.intensity = .85; glow.range = 10;
  glow.position.set(ox, 1.2, oz - 1.48);
  scene.onBeforeRenderObservable.add(() => {
    const t = performance.now() / 1000;
    for (const [i, { plane, size, y }] of flames.entries()) {
      plane.material = flameFrames[Math.floor(t * 11 + i * 2) % flameFrames.length];
      const breath = 1 + Math.sin(t * 7.3 + i * 2.1) * .06 + Math.sin(t * 19.7 + i * 1.3) * .035;
      plane.scaling.set(size * (1 - (breath - 1) * .5), size * breath, 1);
      plane.position.y = y + (breath - 1) * size * .55;
    }
    const flicker = Math.sin(t * 9.1) * .07 + Math.sin(t * 23.3) * .04 + Math.sin(t * 3.7) * .03;
    glow.intensity = .85 + flicker;
    emberMaterial.emissiveColor.set(1, .42 + flicker * .6, .12);
  });

  // The flue is steel inside the hall and brick above the roof, with twin pots.
  const flue = detail(MeshBuilder.CreateCylinder('bakery-oven-steel-flue', { height: 2.4, diameter: .52, tessellation: 20 }, scene), '#8d9499');
  if (surfaces) flue.material = surfaces.material('metal', '#8d9499');
  flue.position.set(ox, 4.0, oz + .4);
  for (const y of [3.0, 4.05, 5.0]) {
    const collar = detail(MeshBuilder.CreateTorus(`bakery-oven-flue-collar-${y}`, { diameter: .55, thickness: .05, tessellation: 20 }, scene), '#5d6367');
    collar.position.set(ox, y, oz + .4);
  }
  const chimneyBase = box('bakery-oven-chimney-shaft', ox, 6.505, oz + .4, 1.38, 2.63, 1.38, '#b57b5c');
  if (surfaces) chimneyBase.material = surfaces.material('clay', '#b57b5c');
  chimneyBase.metadata = { cutawayRoof: true };
  const chimneyCap = box('bakery-oven-chimney-crown', ox, 7.92, oz + .4, 1.62, .22, 1.62, '#d1bc9b');
  chimneyCap.metadata = { cutawayRoof: true };
  for (const dx of [-.34, .34]) {
    const pot = detail(MeshBuilder.CreateCylinder(`bakery-chimney-pot-${dx}`, {
      height: .65, diameterTop: .26, diameterBottom: .36, tessellation: 12,
    }, scene), '#a9684a');
    pot.position.set(ox + dx, 8.32, oz + .4);
    pot.metadata = { cutawayRoof: true };
  }

  for (const door of FONTESSA_BAKERY_DOORS) craft.arch(`bakery-${door.id}-arch`, door.along,
    door.from, door.to, door.face, .35, door.spring, door.rise,
    door.id === 'south' ? FONTESSA_BAKERY_ENTRY_EAVES : hall.height, '#c5b394', true);
  for (const { id, from, to } of FONTESSA_BAKERY_ENTRY_RETURNS) {
    const x = (from.x + to.x) / 2, z = (from.z + to.z) / 2;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const angle = Math.atan2(from.z - to.z, to.x - from.x);
    const wall = box(`bakery-porch-angled-wall-${id}`, x, FONTESSA_BAKERY_ENTRY_EAVES / 2, z,
      length + .09, FONTESSA_BAKERY_ENTRY_EAVES, .32, '#c5b394');
    wall.rotation.y = angle;
    const plinth = box(`bakery-porch-angled-plinth-${id}`, x, .38, z, length + .07, .72, .37, '#bca98b');
    plinth.rotation.y = angle;
    const belt = box(`bakery-porch-angled-belt-${id}`, x, 3.51, z, length + .07, .13, .39, '#d4bd97');
    belt.rotation.y = angle;
  }
  // The water mouths sit below the shop floor. Vent frames and parked shutters sit clear of the apertures.
  for (const { id, along, from, to, face, depth, spring, rise, top, outside } of FONTESSA_BAKERY_CULVERT_PORTALS) {
    craft.arch(`bakery-culvert-${id}-arch`, along, from, to, face, depth, spring, rise, top, '#cbb694', true, 'stone');
    const exterior = outside < 0 ? face : face + depth;
    const z = (from + to) / 2;
    box(`bakery-culvert-${id}-stone-course`, exterior + outside * .028, .17, z, .09, .29, to - from, '#c0ad8d');
  }
  for (const { id, along, from, to, face, depth, outside, sill, lintel } of FONTESSA_BAKERY_VENTS) {
    const exterior = outside < 0 ? face : face + depth;
    const place = (part: string, u: number, y: number, width: number, height: number, thickness: number, color: string, offset = .028) =>
      along === 'x'
        ? box(`bakery-${id}-vent-${part}`, u, y, exterior + outside * offset, width, height, thickness, color)
        : box(`bakery-${id}-vent-${part}`, exterior + outside * offset, y, u, thickness, height, width, color);
    const mid = (from + to) / 2, height = lintel - sill;
    place('sill', mid, sill - .065, to - from + .32, .13, .22, '#dfc8a0');
    place('lintel', mid, lintel + .07, to - from + .32, .14, .19, '#d2bc95');
    for (const edge of [-1, 1]) {
      const jamb = edge < 0 ? from : to;
      place(`jamb-${edge}`, jamb + edge * .07, sill + height / 2, .14, height, .15, '#d2bc95');
      const shutter = jamb + edge * .39;
      place(`open-shutter-${edge}`, shutter, sill + height / 2, .47, height - .09, .06, '#3a5248', .105);
      for (let i = 0; i < 7; i++) {
        place(`open-slat-${edge}-${i}`, shutter, sill + height * (i + 1) / 8, .39, .052, .04, '#648073', .146);
      }
    }
  }
  const kneadingTable = box('bakery-kneading-table', 16.65, .76, .25, 2.1, .12, 1.22, '#806344');
  if (surfaces) kneadingTable.material = surfaces.material('timber', '#806344');
  for (const dx of [-.88, .88]) for (const dz of [-.48, .48]) {
    box(`bakery-kneading-table-leg-${dx}-${dz}`, 16.65 + dx, .39, .25 + dz, .13, .74, .13, '#684c35');
  }
  const doughBoard = box('bakery-kneading-board', 16.65, .84, .25, 1.32, .045, .78, '#d4bd96');
  if (surfaces) doughBoard.material = surfaces.material('timber', '#d4bd96');
  for (let i = 0; i < 3; i++) {
    const loaf = detail(MeshBuilder.CreateSphere(`bakery-dough-round-${i}`, { diameter: .28, segments: 10 }, scene), '#d7bd88');
    loaf.scaling.y = .55;
    loaf.position.set(16.2 + i * .42, .91, .21 + (i % 2) * .22);
  }
  // Warm checkerboard terracotta and limestone floor mosaic inlays in the perimeter aisles.
  for (const [id, x0, x1, z0, z1] of [
    ['south-quay', 11.2, 20.6, -5.6, -3.1],
    ['north-quay', 11.6, 25.4, 8.4, 12.2],
  ] as const) {
    const cols = Math.floor((x1 - x0) / 1.15), rows = Math.floor((z1 - z0) / 1.15);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      box(`bakery-mosaic-${id}-${r}-${c}`, x0 + (c + .5) * 1.15, .016, z0 + (r + .5) * 1.15,
        1.11, .012, 1.11, (r + c) % 2 ? '#c9b898' : '#b77f62').metadata = { castShadow: false };
    }
  }
  // Hanging wrought-iron ring chandeliers over the nave.
  for (const [i, cx, cz] of [[0, 9.0, .3], [1, 15.4, .3], [2, 20.0, .3], [3, 19.8, 9.6]] as const) {
    const cy = 3.95;
    const chain = box(`bakery-chandelier-chain-${i}`, cx, 4.55, cz, .04, 1.2, .04, '#3d4741');
    chain.metadata = { cutawayRoof: true };
    const ring = detail(MeshBuilder.CreateTorus(`bakery-chandelier-ring-${i}`, {
      diameter: 1.15, thickness: .06, tessellation: 18,
    }, scene), '#3d4741');
    ring.position.set(cx, cy, cz);
    ring.metadata = { cutawayRoof: true };
    for (let g = 0; g < 4; g++) {
      const a = g * Math.PI / 2;
      const globe = detail(MeshBuilder.CreateSphere(`bakery-chandelier-globe-${i}-${g}`, {
        diameter: .19, segments: 8,
      }, scene), '#f0cf8c');
      globe.position.set(cx + Math.cos(a) * .56, cy + .09, cz + Math.sin(a) * .56);
      globe.metadata = { cutawayRoof: true };
    }
    const lamp = new PointLight(`bakery-chandelier-light-${i}`, new Vector3(cx, cy - .15, cz), scene);
    lamp.diffuse = new Color3(1, .84, .58);
    lamp.intensity = .48;
    lamp.range = 8.5;
  }
  // Raised skylight clerestory cupola above the main bakery roof (breaks up the boxy roofline).
  const clMinX = 12.2, clMaxX = 25.6, clMinZ = -1.6, clMaxZ = 3.8, clBaseY = 5.2, clTopY = 6.72;
  const clCx = (clMinX + clMaxX) / 2, clCz = (clMinZ + clMaxZ) / 2;
  const clW = clMaxX - clMinX, clD = clMaxZ - clMinZ, clH = clTopY - clBaseY;
  for (const [id, x, z, w, d] of [
    ['south', clCx, clMinZ, clW, .18], ['north', clCx, clMaxZ, clW, .18],
    ['west', clMinX, clCz, .18, clD], ['east', clMaxX, clCz, .18, clD],
  ] as const) {
    const wall = box(`bakery-clerestory-wall-${id}`, x, clBaseY + clH / 2, z, w, clH, d, '#d2be9e');
    wall.metadata = { cutawayRoof: true };
  }
  for (const side of [-1, 1]) {
    const gz = side < 0 ? clMinZ - .09 : clMaxZ + .09;
    for (let i = 0; i < 6; i++) {
      const gx = clMinX + 1.15 + i * 2.22;
      const glass = box(`bakery-clerestory-pane-${side}-${i}`, gx, clBaseY + clH * .54, gz, 1.56, .88, .05, '#e8ca89');
      glass.metadata = { cutawayRoof: true };
      const mullion = box(`bakery-clerestory-mullion-${side}-${i}`, gx, clBaseY + clH * .54, gz + side * .03, .06, .92, .05, '#4c574f');
      mullion.metadata = { cutawayRoof: true };
    }
  }
  const clEave = box('bakery-clerestory-eave', clCx, clTopY + .08, clCz, clW + .55, .16, clD + .55, '#b67353');
  clEave.metadata = { cutawayRoof: true };
  const clRidge = box('bakery-clerestory-ridge', clCx, clTopY + .42, clCz, clW + .15, .36, .34, '#a66245');
  clRidge.metadata = { cutawayRoof: true };
  // Exterior striped bakery canvas awnings & copper dough kettle props.
  // The piazza's produce display has its own olive awning beside the terracotta one over the north door.
  for (const [id, ax, az, aw, dir, canvas] of [
    ['south-porch', 17.8, -8.45, 4.4, -1, '#9c5240'],
    ['north-market', 19.8, 13.45, 4.4, 1, '#9c5240'],
    ['north-produce', 23.7, 13.45, 2.9, 1, '#6f7d58'],
    ['east-display', 30.45, 5.6, 3.2, 1, '#9c5240'],
  ] as const) {
    const alongX = id !== 'east-display';
    for (let s = 0; s < 10; s++) {
      const frac = -aw / 2 + (s + .5) * aw / 10;
      const shade = s % 2 ? '#e6d8b9' : canvas;
      const strip = box(`bakery-awning-${id}-${s}`,
        alongX ? ax + frac : ax + dir * .48, 3.35,
        alongX ? az + dir * .48 : az + frac,
        alongX ? aw / 10 - .005 : 1.02, .055, alongX ? 1.02 : aw / 10 - .005, shade);
      if (alongX) strip.rotation.x = dir * .24;
      else strip.rotation.z = -dir * .24;
    }
  }
  for (const [i, kx, kz] of [[0, 11.2, 4.5], [1, 18.0, 5.2]] as const) {
    const kettle = detail(MeshBuilder.CreateCylinder(`bakery-copper-kettle-${i}`, {
      height: .66, diameterTop: .76, diameterBottom: .58, tessellation: 16,
    }, scene), '#b67247');
    kettle.position.set(kx, .33, kz);
    const rim = detail(MeshBuilder.CreateTorus(`bakery-copper-kettle-rim-${i}`, {
      diameter: .78, thickness: .05, tessellation: 18,
    }, scene), '#c88959');
    rim.position.set(kx, .66, kz);
  }

  for (const leaf of FONTESSA_TIMBER_DOOR_LEAVES) {
    const local = (part: string, run: number, y: number, offset: number, w: number, h: number, d: number, color: string) => {
      const mesh = box(`${leaf.id}-${part}`, leaf.x + leaf.dx * run - leaf.dz * offset, y,
        leaf.z + leaf.dz * run + leaf.dx * offset, w, h, d, color);
      mesh.rotation.y = -Math.atan2(leaf.dz, leaf.dx);
      return mesh;
    };
    const h = leaf.top - leaf.bottom, midY = (leaf.top + leaf.bottom) / 2;
    // Full-thickness boards with narrow joints; on the arched bakery leaves each board's head steps up with the arch.
    const boards = Math.max(5, Math.round(leaf.length / .27)), boardW = leaf.length / boards;
    for (let i = 0; i < boards; i++) {
      const top = fontessaTimberLeafTop(leaf, (i + .5) * boardW), bh = top - leaf.bottom;
      const board = local(`board-${i}`, (i + .5) * boardW, leaf.bottom + bh / 2, 0, boardW - .012, bh, leaf.thickness,
        ['#9d7653', '#8f6c4c', '#a7845d', '#9a7453'][i % 4]);
      if (surfaces) board.material = surfaces.material('timber', ['#8a6648', '#7d5c40', '#94704e', '#86644a'][i % 4]);
    }
    for (const side of [-1, 1]) {
      const face = side * leaf.thickness / 2;
      // Ledges and a diagonal brace: the framed-and-braced back of a carriage door.
      for (const y of [leaf.bottom + .2, midY, leaf.top - .2]) local(`ledge-${side}-${y}`, leaf.length / 2, y, face + side * .02,
        leaf.length - .08, .13, .025, '#6a4b33');
      const braceRun = leaf.length - .2, braceRise = (leaf.top - .2) - midY - .1;
      for (const [part, y0] of [['low', leaf.bottom + .2], ['high', midY]] as const) {
        local(`brace-${part}-${side}`, leaf.length / 2, y0 + braceRise / 2, face + side * .02, Math.hypot(braceRun, braceRise), .11, .022,
          '#6a4b33').rotation.z = Math.atan2(braceRise, braceRun);
      }
      for (const y of [leaf.bottom + .2, leaf.top - .2]) for (let k = 0; k < 5; k++) local(`stud-${side}-${y}-${k}`,
        .12 + k * (leaf.length - .24) / 4, y, face + side * .036, .028, .028, .014, '#3f3d36');
      for (const y of [leaf.bottom + .32, leaf.top - .38]) {
        local(`hinge-strap-${side}-${y}`, leaf.length * .31, y, face + side * .026, leaf.length * .59, .071, .032, '#53594f');
        for (const u of [.07, leaf.length * .25, leaf.length * .49]) local(`strap-rivet-${side}-${y}-${u}`,
          u, y, face + side * .05, .034, .032, .025, '#888574');
      }
      const ring = detail(MeshBuilder.CreateTorus(`${leaf.id}-ring-pull-${side}`,
        { diameter: .141, thickness: .023, tessellation: 14 }, scene), '#79766a');
      const u = leaf.length - .116, offset = face + side * .054;
      ring.position.set(leaf.x + leaf.dx * u - leaf.dz * offset, 1.02, leaf.z + leaf.dz * u + leaf.dx * offset);
      ring.rotation.set(Math.PI / 2, -Math.atan2(leaf.dz, leaf.dx), 0);
    }
    // Pintles on the jamb carry the hinge straps.
    for (const y of [leaf.bottom + .32, leaf.top - .38]) local(`pintle-${y}`, -.035, y, 0, .06, .12, .06, '#3b3a35');
  }

  // Stone dado and warm plaster above it give the room the layering in the reference.
  const wallRuns = [
    ['s0', 14.73, 16, -7.98, true], ['s1', 19.6, 20.87, -7.98, true],
    ['pantry', 23.1, 27.65, FONTESSA_BAKERY_SERVICE.minZ + .026, true],
    ['n0', 3, 18, 12.96, true], ['n1', 21.6, 25, 12.96, true],
    ['w0-north', 1.5, 9.75, 3.02, false], ['w1', 12.7, 13, 3.02, false],
  ] as const;
  for (const [id, a, c, face, alongX] of wallRuns) {
    for (let row = 0; row < 4; row++) {
      const cells = Math.ceil((c - a) / 1.05);
      for (let i = 0; i < cells; i++) {
        const from = a + (c - a) * i / cells, to = a + (c - a) * (i + 1) / cells;
        const mid = (from + to) / 2, shade = ['#b6a181', '#c5b18e', '#cdbb9c'][(i + row) % 3];
        const stone = box(`bakery-dado-${id}-${row}-${i}`, alongX ? mid : face, .17 + row * .29, alongX ? face : mid,
          alongX ? to - from - .018 : .055, .27, alongX ? .055 : to - from - .018, shade);
        if (surfaces) stone.material = surfaces.material('stone', shade);
      }
    }
    box(`bakery-dado-coping-${id}`, alongX ? (a + c) / 2 : face, 1.22, alongX ? face : (a + c) / 2,
      alongX ? c - a : .09, .08, alongX ? .09 : c - a, '#cbb99a');
  }

  // The central nave ties into lower timber ceilings at the oven and service wings.
  const westStore = FONTESSA_BAKERY_STOREROOMS.find(room => room.id === 'west-nave')!;
  const eastStore = FONTESSA_BAKERY_STOREROOMS.find(room => room.id === 'east-hall')!;
  const naves = [FONTESSA_BAKERY_WEST_NAVE, { ...hall, minX: FONTESSA_BAKERY_WEST_NAVE.maxX }];
  for (const [i, nave] of naves.entries()) {
    for (const z of [-5.44, -2, 2.5, 7, 11.5]) {
      // Beams over the west store are inside it; the hall's beams bear on the east store's face.
      if (i === 0 && z < westStore.maxZ) continue;
      const y = nave.height - .19;
      const eastEnd = i === 0 ? nave.maxX : eastStore.minX;
      box(`bakery-tie-beam-${i}-${z}`, (nave.minX + eastEnd) / 2, y, z,
        eastEnd - nave.minX, .235, .25, '#65503b').metadata = { cutawayRoof: true };
      const x = i === 0 ? 3.16 : eastEnd - .16;
      craft.beam(`bakery-timber-brace-${i}-${z}`, new Vector3(x, y - .94, z),
        new Vector3(x + (i === 0 ? .85 : -.85), y - .12, z), .145, .16, '#806449').metadata = { cutawayRoof: true };
    }
    for (let x = nave.minX + .85; x < (i === 0 ? nave.maxX : eastStore.minX); x += 1.25) {
      box(`bakery-roof-batten-${x}`, x, nave.height - .055, (nave.minZ + nave.maxZ) / 2,
        .09, .12, nave.maxZ - nave.minZ, '#8e7151').metadata = { cutawayRoof: true };
    }
  }

  // Deep bread racks with upright frames and individually shaped loaves.
  for (const { id: name, x, z, alongX, length } of FONTESSA_BAKERY_RACKS) {
    for (const end of [-1, 1]) box(`bakery-rack-${name}-post-${end}`, alongX ? x + end * length / 2 : x, 1.55,
      alongX ? z : z + end * length / 2, .12, 2.8, .12, '#6b4d32');
    for (let shelf = 0; shelf < 4; shelf++) {
      const y = .55 + shelf * .64;
      box(`bakery-rack-${name}-shelf-${shelf}`, x, y, z, alongX ? length + .2 : .75, .075, alongX ? .75 : length + .2, '#9c7850');
      for (let i = 0; i < Math.floor(length / .45); i++) {
        const along = -length / 2 + .32 + i * .45;
        const loaf = detail(MeshBuilder.CreateSphere(`bakery-rack-${name}-bread-${shelf}-${i}`, { diameter: .26, segments: 4 }, scene), ['#bc8e50', '#d0aa6b', '#ab7842'][i % 3]);
        loaf.scaling.set(alongX ? 1 : 1.65, .65, alongX ? 1.65 : 1);
        loaf.position.set(alongX ? x + along : x, y + .13, alongX ? z : z + along);
        loaf.metadata = { castShadow: false, skipVolumeDepth: true };
      }
    }
  }
  for (const [x, z] of [[7.5, 10.7], [9.2, 10.8]]) {
    const sack = detail(MeshBuilder.CreateSphere(`bakery-flour-sack-${x}`, { diameter: .7, segments: 6 }, scene), '#c3b691');
    sack.scaling.set(.9, 1.35, .8); sack.position.set(x, .47, z);
    box(`bakery-sack-seam-${x}`, x, .91, z, .25, .06, .24, '#a69470');
  }
  for (const x of [5.7, 25.8]) {
    craft.pot(`bakery-entry-pot-${x}`, x, 0, -9.1, .42, .65);
  }
  const wall = FONTESSA_BAKERY_PARTITION;
  const wallLength = wall.maxX - wall.minX, wallCentre = (wall.minX + wall.maxX) / 2;
  for (const [id, z, side] of [['oven', wall.minZ, -1], ['proofing', wall.maxZ, 1]] as const) {
    for (const [band, h, shade] of [
      ['skirting', .13, '#9e8261'], ['ledge', 1.29, '#ccbb9a'], ['upper', 2.94, '#d6c5a5'],
    ] as const) box(`bakery-screen-${id}-${band}`, wallCentre, h, z + side * .012, wallLength, .15, .08, shade);
    // Glazed tiles around the work area, with a hand-set border and intermittent floral insets.
    const tileCount = Math.round(wallLength / .32);
    for (let i = 0; i < tileCount; i++) {
      const x = wall.minX + (i + .5) * wallLength / tileCount;
      box(`bakery-screen-tile-${id}-${i}`, x, 1.48, z + side * .018, .305, .195, .034, i % 4 ? '#cfc6a8' : '#768d7e');
      if (i % 4 === 0) {
        const tile = box(`bakery-screen-inlay-${id}-${i}`, x, 1.48, z + side * .039, .085, .085, .012, '#e5d5ab');
        tile.rotation.z = Math.PI / 4;
      }
    }
    for (const x of [wall.minX + .18, wall.maxX - .18]) {
      for (let row = 0; row < 8; row++) box(`bakery-screen-quoin-${id}-${row}-${x}`, x, .22 + row * .36,
        z + side * .019, row % 2 ? .34 : .52, .345, .105, row % 2 ? '#bea889' : '#c8b697');
    }
  }
  box('bakery-screen-coping', wallCentre, wall.height - .023, (wall.minZ + wall.maxZ) / 2,
    wallLength, .13, wall.maxZ - wall.minZ + .10, '#d1bf9e');
  dressFontessaBakeryPass(scene, b, craft, surfaces);

  // A flour-dusted bench in the hall's south-west corner against the west store, a cooling station on the market side.
  for (const [id, x, z, width, depth, top] of [
    ['bench', 11.3, -5.275, 1.9, 1.35, .99], ['proof', 12.4, 7.85, 4.1, .58, 1.17],
  ] as const) {
    box(`bakery-${id}-timber-top`, x, top + .005, z, width + .06, .075, depth + .06, '#b18d61');
    for (let i = 0; i < (id === 'proof' ? 6 : 3); i++) {
      const px = x - width / 2 + .33 + i * width / (id === 'proof' ? 6 : 3);
      box(`bakery-${id}-drawer-inset-${i}`, px, top - .22, z + depth / 2 + .01, .5, .23, .045, '#755439');
      box(`bakery-${id}-drawer-pull-${i}`, px, top - .22, z + depth / 2 + .044, .14, .028, .03, '#b39869');
    }
  }
  box('bakery-board-with-dough', 11.22, 1.059, -5.24, .94, .045, .62, '#a5845a');
  for (let i = 0; i < 7; i++) {
    const dough = detail(MeshBuilder.CreateSphere(`bakery-fermenting-dough-${i}`, { diameter: .19, segments: 10 }, scene),
      ['#d7c298', '#dcccab', '#dfcfae'][i % 3]);
    dough.position.set(10.91 + i % 4 * .19, 1.119, -5.38 + Math.floor(i / 4) * .22);
    dough.scaling.set(1, .55, .9);
  }
  const roller = detail(MeshBuilder.CreateCylinder('bakery-rolling-pin', { height: .43, diameter: .1, tessellation: 12 }, scene), '#856344');
  roller.rotation.x = Math.PI / 2;
  roller.position.set(11.85, 1.086, -5.25);
  for (const end of [-1, 1]) box(`bakery-rolling-pin-handle-${end}`, 11.85, 1.086, -5.25 + end * .255, .049, .046, .105, '#68503c');
  for (const [i, x] of [10.83, 11.64, 12.46, 13.3, 14.06].entries()) {
    const shade = i % 2 ? '#96724f' : '#b48d60';
    const bowl = detail(MeshBuilder.CreateLathe(`bakery-proofing-basket-${i}`, {
      shape: [new Vector3(.17, 0, 0), new Vector3(.26, .034, 0), new Vector3(.29, .15, 0),
        new Vector3(.265, .15, 0), new Vector3(.231, .049, 0), new Vector3(.17, .025, 0)],
      tessellation: 18, sideOrientation: Mesh.DOUBLESIDE,
    }, scene), shade);
    bowl.position.set(x, 1.217, 7.85);
    for (let turn = 0; turn < 4; turn++) {
      const twine = detail(MeshBuilder.CreateTorus(`bakery-basket-weave-${i}-${turn}`, {
        diameter: .53 + turn * .012, thickness: .017, tessellation: 18,
      }, scene), turn % 2 ? shade : '#c0a176');
      twine.position.set(x, 1.254 + turn * .029, 7.85);
    }
  }
  // At the street threshold the worktable screens the aisle without closing either approach.
  box('bakery-mixing-island-top', 23.1, 1.045, -3.925, 3.66, .11, 1.83, '#bca682');
  for (const z of [-4.812, -3.035]) for (let i = 0; i < 4; i++) {
    const x = 21.76 + i * .89;
    box(`bakery-mixing-island-panel-${z}-${i}`, x, .58, z, .7, .63, .052, '#765a40');
    box(`bakery-mixing-island-handle-${z}-${i}`, x, .81, z + Math.sign(z + 3.925) * .035, .17, .03, .037, '#9f8a68');
  }
  const bowl = craft.surface(MeshBuilder.CreateLathe('bakery-mixing-bowl', {
    shape: [new Vector3(.19, 0, 0), new Vector3(.24, .05, 0), new Vector3(.37, .34, 0),
      new Vector3(.33, .34, 0), new Vector3(.21, .075, 0), new Vector3(.17, .035, 0)],
    tessellation: 24, sideOrientation: Mesh.DOUBLESIDE,
  }, scene), 'clay', '#b18c69');
  bowl.position.set(23.88, 1.10, -3.97);
  box('bakery-mixing-floured-board', 22.6, 1.121, -3.99, 1.37, .044, .91, '#cbb58c');
  for (let i = 0; i < 10; i++) {
    const roll = detail(MeshBuilder.CreateSphere(`bakery-shaped-roll-${i}`, { diameter: .2, segments: 8 }, scene), '#d6c39d');
    roll.scaling.set(1.17, .52, .83);
    roll.position.set(22.11 + i % 5 * .235, 1.185, -4.18 + Math.floor(i / 5) * .35);
  }
  box('bakery-flour-rack-front-rail', 25.95, 1.33, -6.845, 3.7, .14, .105, '#a18762');
  for (let i = 0; i < 5; i++) {
    const x = 24.48 + i * .73, y = 1.55 + i % 2 * .04;
    const sack = detail(MeshBuilder.CreateSphere(`bakery-pantry-flour-sack-${i}`, { diameter: .62, segments: 10 }, scene),
      ['#b4a78a', '#c2b395', '#cabb99'][i % 3]);
    sack.scaling.set(.88, 1.28, .82);
    sack.position.set(x, y, -7.28);
    box(`bakery-pantry-flour-knot-${i}`, x, y + .375, -7.28, .14, .109, .12, '#aa9473');
    box(`bakery-pantry-flour-stamp-${i}`, x, y, -7.01, .24, .15, .015, i % 2 ? '#7d5849' : '#786851');
  }
  // Kiln tools belong on the wall, with the handles raised above the walking zone.
  box('bakery-paddle-hook-board', 25.2, 2.71, -7.535, 2.94, .21, .1, '#84654a');
  for (const [i, x] of [24.3, 25.16, 26.02].entries()) {
    box(`bakery-paddle-handle-${i}`, x, 2.31, -7.47, .064, .92, .047, '#b59868');
    const paddle = detail(MeshBuilder.CreateCylinder(`bakery-paddle-head-${i}`,
      { height: .059, diameterTop: .45, diameterBottom: .46, tessellation: 16 }, scene), '#9d8159');
    paddle.rotation.x = Math.PI / 2;
    paddle.scaling.x = .86;
    paddle.position.set(x, 1.86, -7.47);
  }
  for (let i = 0; i < 4; i++) {
    box(`bakery-oven-log-rack-slat-${i}`, 11.8, .12 + i * .24, 6.53, 1.63, .08, .09, '#594331');
    for (let j = 0; j < 5; j++) {
      const log = detail(MeshBuilder.CreateCylinder(`bakery-stacked-firewood-${i}-${j}`, { height: .39, diameter: .155, tessellation: 7 }, scene),
        ['#886749', '#a68156', '#73583e'][(i + j) % 3]);
      log.rotation.x = Math.PI / 2;
      log.position.set(11.15 + j * .305 + (i % 2) * .08, .22 + i * .225, 6.41);
    }
  }

  // Mortised shutters, flower boxes and downpipes follow the masonry breaks and each wing's own eave line.
  const facades = [
    { id: 'canal', face: 2.65, side: -1, minZ: -6.03, maxZ: 13.34, top: FONTESSA_BAKERY_WEST_NAVE.height, windows: [-3.85, 3.9, 7.4] },
    { id: 'oven', face: 2.65, side: -1, minZ: FONTESSA_BAKERY_OVEN_WING.minZ - .31, maxZ: -6.04,
      top: FONTESSA_BAKERY_OVEN_WING.height, windows: [-8.37] },
    { id: 'service', face: 30.35, side: 1, minZ: FONTESSA_BAKERY_SERVICE.minZ - .32, maxZ: 12.48,
      top: FONTESSA_BAKERY_SERVICE.height, windows: [-5.62, 3.65, 7.95, 10.5] },
  ];
  for (const { id, face, side, minZ, maxZ, top, windows } of facades) {
    const zMid = (minZ + maxZ) / 2;
    const vent = FONTESSA_BAKERY_VENTS.find(opening => opening.along === 'z' && opening.outside === side && id !== 'oven');
    const friezes = vent ? [[minZ, vent.from - .14], [vent.to + .14, maxZ]] : [[minZ, maxZ]];
    for (const [i, [start, end]] of friezes.entries()) {
      box(`bakery-street-plaster-frieze-${id}-${i}`, face + side * .033, top - .76, (start + end) / 2, .13, .26, end - start, '#d5c1a1');
    }
    box(`bakery-roof-cornice-${id}`, face + side * .078, top - .15, zMid, .21, .24, maxZ - minZ, '#cbb08b');
    for (const z of [minZ + .22, maxZ - .22]) {
      const pipe = detail(MeshBuilder.CreateCylinder(`bakery-copper-downpipe-${side}-${z}`,
        { diameter: .095, height: top - .48, tessellation: 12 }, scene), '#65827b');
      pipe.position.set(face + side * .1, top / 2 + .075, z);
      for (const y of [.58, 1.72, 2.95, top - .46]) box(`bakery-downpipe-bracket-${side}-${z}-${y}`,
        face + side * .087, y, z, .18, .054, .14, '#5a665a');
    }
    for (const z of windows) {
      const at = face + side * .045, y = top - 1.86;
      box(`bakery-facade-window-surround-${side}-${z}`, at, y, z, .09, 1.22, 1.24, '#cab896');
      box(`bakery-facade-window-recess-${side}-${z}`, at + side * .05, y, z, .026, .99, 1.02, '#37463d');
      for (const edge of [-1, 1]) box(`bakery-facade-louver-frame-${side}-${z}-${edge}`,
        at + side * .074, y, z + edge * .445, .06, 1.03, .085, '#657464');
      for (let slat = 0; slat < 8; slat++) {
        const louver = box(`bakery-facade-louver-${side}-${z}-${slat}`, at + side * .071, y - .43 + slat * .122,
          z, .08, .078, .91, slat % 2 ? '#738777' : '#697c6e');
        louver.rotation.z = -side * .27;
      }
      box(`bakery-facade-window-sill-${side}-${z}`, at + side * .025, y - .63, z, .23, .115, 1.42, '#d4c2a0');
    }
  }
  for (const [from, to, face, top, side] of [
    [2.67, 10.60, -9.76, FONTESSA_BAKERY_OVEN_WING.height, -1],
    [14.75, 20.86, -8.35, FONTESSA_BAKERY_ENTRY_EAVES, -1],
    [22.79, 30.33, -7.92, FONTESSA_BAKERY_SERVICE.height, -1],
    [2.67, 10.59, 13.35, FONTESSA_BAKERY_WEST_NAVE.height, 1],
    [10.61, 27.63, 13.35, hall.height, 1],
    [27.67, 30.33, 12.49, FONTESSA_BAKERY_SERVICE.height, 1],
  ]) {
    box(`bakery-street-lintel-course-${face}`, (from + to) / 2, top - .35, face + side * .035, to - from, .16, .14, '#cdb693');
    for (const x of [from + .22, to - .22]) for (let row = 0; .43 * (row + 1) < top - .32; row++) {
      box(`bakery-pier-dressed-masonry-${face}-${x}-${row}`, x, .215 + row * .43, face + side * .045,
        row % 2 ? .42 : .58, .41, .12, row % 3 ? '#bfa685' : '#c9b396');
    }
  }
  for (const x of [5.42, 7.79]) {
    const z = FONTESSA_BAKERY_OVEN_WING.minZ - .355;
    box(`bakery-warming-room-case-${x}`, x, 2.45, z, 1.27, 1.31, .155, '#d8c0a0');
    box(`bakery-warming-room-shutter-${x}`, x, 2.45, z - .08, 1.04, 1.09, .065, '#687966');
    for (let j = 0; j < 7; j++) box(`bakery-warming-room-louver-${x}-${j}`, x, 2.01 + j * .142, z - .13,
      .95, .056, .038, j % 3 ? '#738472' : '#566854');
    box(`bakery-warming-room-sill-${x}`, x, 1.78, z - .05, 1.46, .11, .24, '#d9c1a0');
  }
  craft.pot('bakery-porch-herb-pot', 14.78, 0, -8.79, .24, .43, false);
  craft.pot('bakery-service-door-herb-pot', 26.2, 0, -8.3, .28, .47, false);
  // Closed storeroom doors on the blocks that wall off the hall's corners: a planked leaf in a stone frame, ledged
  // and braced, with a hasp and padlock. The leaf sits proud of the block face by its own thickness only.
  for (const door of FONTESSA_BAKERY_STORE_DOORS) {
    const x = door.face + door.hall * .03, out = door.hall;
    for (const side of [-1, 1]) box(`bakery-store-door-jamb-${door.id}-${side}`, door.face + out * .05, 1.12, door.z + side * .62,
      .1, 2.24, .16, '#cdbb98');
    box(`bakery-store-door-lintel-${door.id}`, door.face + out * .05, 2.32, door.z, .12, .18, 1.42, '#cdbb98');
    box(`bakery-store-door-step-${door.id}`, door.face + out * .09, .03, door.z, .18, .06, 1.3, '#bfae8c');
    for (let i = 0; i < 5; i++) box(`bakery-store-door-plank-${door.id}-${i}`, x, 1.08, door.z - .44 + i * .22,
      .045, 2.12, .205, i % 2 ? '#6f5138' : '#7b5b3e');
    for (const y of [.42, 1.74]) box(`bakery-store-door-ledge-${door.id}-${y}`, x + out * .03, y, door.z, .03, .13, 1.0, '#5f4530');
    const brace = box(`bakery-store-door-brace-${door.id}`, x + out * .03, 1.08, door.z, .03, .12, 1.45, '#5f4530');
    brace.rotation.x = Math.atan2(1.32, .9);
    box(`bakery-store-door-hasp-${door.id}`, x + out * .05, 1.08, door.z + .36, .015, .18, .05, '#3a3a36');
    box(`bakery-store-door-padlock-${door.id}`, x + out * .07, .98, door.z + .36, .03, .08, .06, '#4a4436');
  }
  dressFontessaBakeryStores(scene, b, craft, surfaces);
  craft.flush();
}
