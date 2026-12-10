import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, StandardMaterial, Texture } from '@babylonjs/core';
import { buildLiveSky, liveBoxSurfaceUV, LIVE_SURFACE_METRES, LiveSurfaceLibrary } from './fps/fpsLiveGraphics.ts';
import { buildLiveScenery, LIVE_FESTOON_SPANS, liveFestoonCablePoint } from './fps/fpsLiveScenery.ts';
import { FONTESSA_HEAVEN_REAR_DOOR } from './fps/fpsFontessaAHeaven.ts';
import { buildFontessaMidScenery } from './fps/fpsFontessaMidScenery.ts';
import { buildVillageArchitecture } from './fps/fpsVillageArchitecture.ts';
import { FONTESSA_B_MARKET_GATE_COLUMN, FONTESSA_EXPANDED_SOLIDS, FONTESSA_OVEN_LANE_PORTAL } from './fps/fpsFontessaExpansion.ts';
import { buildFontessaExpansionScenery } from './fps/fpsFontessaExpansionScenery.ts';
import { MeshBuilder } from '@babylonjs/core';
import { createTacticalOperativeMesh } from './fps/fpsLiveViewer.ts';
import { getFontessaExhibitionRuntime, LIVE_FPS_MAP } from './fps/fpsLiveMap.ts';
import { FONTESSA_MARKET_HOUSE, FONTESSA_MARKET_HOUSE_DOOR } from './fps/fpsFontessaExpansion.ts';

// CPU canvas stand-in verifies texture data and scene structure; it does not claim GPU/visual acceptance.
function fixture() {
  const engine = new NullEngine();
  engine.createCanvas = (width, height) => {
    const context = {
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      putImageData(image) { this.pixels = image.data; },
      fillRect() {}, clearRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
      bezierCurveTo() {}, closePath() {}, fill() {}, stroke() {}, save() {}, restore() {}, translate() {}, scale() {}, fillText() {},
      measureText: text => ({ width: text.length * 20 }),
      createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
    };
    return { width, height, getContext: () => context };
  };
  const scene = new Scene(engine), library = new LiveSurfaceLibrary(scene);
  return { scene, library, dispose: () => { scene.dispose(); engine.dispose(); } };
}

test('environment UVs preserve metre scale on all six faces without changing solid dimensions', () => {
  const f = fixture();
  try {
    for (const wall of LIVE_FPS_MAP.solids) {
      const width = wall.maxX - wall.minX, depth = wall.maxZ - wall.minZ;
      const metres = LIVE_SURFACE_METRES.stone, uv = liveBoxSurfaceUV(width, wall.height, depth, metres);
      assert.equal(uv.length, 6);
      assert.deepEqual(uv.map(v => [v.z * metres, v.w * metres]),
        [[width, wall.height], [width, wall.height], [depth, wall.height], [depth, wall.height], [width, depth], [width, depth]]);
      assert.ok(uv.every(v => v.asArray().every(Number.isFinite)));
    }
  } finally { f.dispose(); }
});

test('surface maps repeat, share GPU resources across colors, and reproduce deterministic unit normals', () => {
  const a = fixture(), b = fixture();
  try {
    for (const kind of Object.keys(LIVE_SURFACE_METRES)) {
      const first = a.library.material(kind, '#c4b79b'), tinted = a.library.material(kind, '#a89d87');
      const repeated = b.library.material(kind, '#c4b79b');
      assert.equal(first, a.library.material(kind, '#c4b79b'));
      assert.equal(first.diffuseTexture, tinted.diffuseTexture); assert.equal(first.bumpTexture, tinted.bumpTexture);
      for (const texture of [first.diffuseTexture, first.bumpTexture]) {
        assert.equal(texture.wrapU, Texture.WRAP_ADDRESSMODE); assert.equal(texture.wrapV, Texture.WRAP_ADDRESSMODE);
      }
      assert.equal(first.bumpTexture.gammaSpace, false);
      const pixels = first.bumpTexture.getContext().pixels;
      assert.deepEqual(pixels, repeated.bumpTexture.getContext().pixels);
      assert.deepEqual(first.diffuseTexture.getContext().pixels, repeated.diffuseTexture.getContext().pixels);
      for (let at = 0; at < pixels.length; at += 4 * 127) {
        const length = Math.hypot(...Array.from(pixels.subarray(at, at + 3), value => value / 255 * 2 - 1));
        assert.ok(Math.abs(length - 1) < .015); assert.equal(pixels[at + 3], 255);
      }
    }
    assert.equal(a.scene.textures.length, Object.keys(LIVE_SURFACE_METRES).length * 2, 'Each surface owns one shared albedo and one shared normal map');
  } finally { a.dispose(); b.dispose(); }
});

test('water animation follows simulation time and the sky stays noninteractive', () => {
  const f = fixture();
  try {
    const fountain = f.library.water('#477d81'), harbor = f.library.water('#427c88');
    assert.equal(fountain.bumpTexture, harbor.bumpTexture);
    f.library.update(10); const pose = [fountain.bumpTexture.uOffset, fountain.bumpTexture.vOffset];
    f.library.update(10); assert.deepEqual([fountain.bumpTexture.uOffset, fountain.bumpTexture.vOffset], pose);
    f.library.update(20); assert.notEqual(fountain.bumpTexture.uOffset, pose[0]);
    buildLiveSky(f.scene);
    const dome = f.scene.getMeshByName('harbor-atmosphere-dome');
    assert.equal(dome.isPickable, false); assert.equal(dome.infiniteDistance, true);
    assert.equal(dome.material.disableDepthWrite, true); assert.equal(dome.material.disableLighting, true);
    assert.deepEqual(dome.material.emissiveColor.asArray(),[0,0,0],'The sky texture must not be clipped by additive white emission');
  } finally { f.dispose(); }
});

test('scenery preserves the map and keeps the fountain rim horizontal inside its movement footprint', () => {
  const f = fixture(), before = JSON.stringify(LIVE_FPS_MAP), materials = new Map();
  const material = hex => {
    if (!materials.has(hex)) materials.set(hex, new StandardMaterial(hex, f.scene));
    return materials.get(hex);
  };
  try {
    const casters = buildLiveScenery(f.scene, material, f.library);
    const rim = f.scene.meshes.find(mesh => mesh.name.startsWith('fountain-scalloped-rim'));
    assert.ok(rim); rim.computeWorldMatrix(true);
    const bounds = rim.getBoundingInfo().boundingBox;
    assert.ok(bounds.minimumWorld.y > .83 && bounds.maximumWorld.y < 1);
    assert.ok(bounds.minimumWorld.x > 20.7 && bounds.maximumWorld.x < 25.3);
    assert.ok(bounds.minimumWorld.z > 18.7 && bounds.maximumWorld.z < 23.3);
    assert.ok(casters.every(mesh => mesh.receiveShadows && !mesh.isPickable));
    assert.ok(!f.scene.meshes.some(mesh => mesh.name.startsWith('b-fountain-base-')));
    for (const expected of ['pizzeria-rusticanella-sign', 'mercato-arch-sign', 'casa-dolce-vigna-sign']) {
      const mesh = f.scene.meshes.find(m => m.name.startsWith(expected));
      assert.ok(mesh, `Expected sign mesh ${expected}`);
      assert.ok(mesh.getVerticesData('position').every(Number.isFinite));
    }
    assert.ok(f.scene.meshes.every(mesh => !mesh.getVerticesData('position') || mesh.getVerticesData('position').every(Number.isFinite)));
    assert.equal(JSON.stringify(LIVE_FPS_MAP), before);
  } finally { f.dispose(); }
});

test('italian village architecture builds distinct landmarks without facade collisions', () => {
  const f = fixture(), materials = new Map();
  const material = hex => {
    if (!materials.has(hex)) materials.set(hex, new StandardMaterial(hex, f.scene));
    return materials.get(hex);
  };
  const detail = (mesh, color) => { mesh.material = material(color); mesh.isPickable = false; return mesh; };
  const box = (name, x, y, z, w, h, d, color) => {
    const m = detail(MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, f.scene), color);
    m.position.set(x, y, z);
    return m;
  };
  try {
    buildVillageArchitecture(f.scene, { box, detail }, material, f.library, true);
    for (const landmark of ['a-crates-campanile-spire', 'village-fontanella-column', 'a-loggia-arch-ring-0-0', 'b-car-kiosk-rolling-slat-0']) {
      const mesh = f.scene.getMeshByName(landmark);
      assert.ok(mesh, `Expected landmark mesh ${landmark}`);
      assert.ok(mesh.getVerticesData('position').every(Number.isFinite));
    }
    assert.equal(f.scene.getMeshByName('a-loggia-wall--1-door-jamb--1'), null);
    assert.equal(f.scene.getMeshByName('b-apartments-back--1-3.5-15.1-window-frame'), null);
    assert.equal(f.scene.getMeshByName('mid-approach-screen--1-door-jamb--1'), null);
    assert.equal(f.scene.getMeshByName('market-gallery-tiled-promenade'), null);
    assert.equal(f.scene.getMeshByName('market-gallery-door--24'), null);
    const door = f.scene.meshes.find(mesh => mesh.name.includes('-store-door-board--1'));
    assert.ok(door, 'A store should have a real timber leaf');
    const jamb = f.scene.getMeshByName(door.name.replace('door-board','door-jamb'));
    assert.ok(jamb);
    for (const mesh of [door, jamb]) mesh.computeWorldMatrix(true);
    const leafBounds = door.getBoundingInfo().boundingBox, jambBounds = jamb.getBoundingInfo().boundingBox;
    assert.ok(leafBounds.minimumWorld.x > jambBounds.maximumWorld.x || leafBounds.minimumWorld.z > jambBounds.maximumWorld.z,
      'The store leaf and stone jamb must have separate faces');
    const pumpDoor = f.scene.getMeshByName('pump-house--1-door-board--1');
    const pumpFootings = f.scene.meshes.filter(mesh => mesh.name.startsWith('pump-house-footing--1-'));
    assert.ok(pumpDoor && pumpFootings.length === 2);
    for(const footing of pumpFootings){
      footing.computeWorldMatrix(true);
      const bounds=footing.getBoundingInfo().boundingBox;
      assert.ok(pumpDoor.position.x<bounds.minimumWorld.x || pumpDoor.position.x>bounds.maximumWorld.x,
        'The house footing must stop at the doorway');
    }
    assert.ok(f.scene.meshes.every(mesh => mesh.position.asArray().every(Number.isFinite) && mesh.rotation.asArray().every(Number.isFinite) && (!mesh.getVerticesData('position') || mesh.getVerticesData('position').every(Number.isFinite))));
  } finally { f.dispose(); }
});

test('B-site screen entrance is centred on the current market-house facade', () => {
  const f = fixture(), materials = new Map();
  const material = hex => {
    if (!materials.has(hex)) materials.set(hex, new StandardMaterial(hex, f.scene));
    return materials.get(hex);
  };
  const detail = (mesh, color) => { mesh.material = material(color); mesh.isPickable = false; return mesh; };
  const box = (name, x, y, z, w, h, d, color) => {
    const mesh = detail(MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, f.scene), color);
    mesh.position.set(x, y, z);
    return mesh;
  };
  try {
    buildVillageArchitecture(f.scene, { box, detail }, material, f.library, true, FONTESSA_EXPANDED_SOLIDS);
    const wall = FONTESSA_EXPANDED_SOLIDS.find(solid => solid.id === 'b-screen');
    assert.ok(wall, 'The market-house footprint is present');
    const expected = (wall.minX + wall.maxX) / 2;
    const { halfWidth, height } = FONTESSA_MARKET_HOUSE_DOOR;
    for (const face of [-1, 1]) {
      const prefix = `b-screen-${face}-door-`;
      for (const side of [-1, 1]) {
        const jamb = f.scene.getMeshByName(`${prefix}jamb-${side}`);
        assert.ok(jamb, 'Each end of the passage has two jambs');
        jamb.computeWorldMatrix(true);
        const bounds = jamb.getBoundingInfo().boundingBox;
        const innerEdge = side < 0 ? bounds.maximumWorld.x : bounds.minimumWorld.x;
        assert.ok(Math.abs(innerEdge - (expected + side * halfWidth)) < .01);
        assert.ok(!f.scene.getMeshByName(`${prefix}board-${side}`), 'No door leaf closes the passage');
      }
    }
    const map = getFontessaExhibitionRuntime(), z = FONTESSA_MARKET_HOUSE;
    assert.ok(map.movementSegmentClear({ x: expected, z: z.minZ - .8 }, { x: expected, z: z.maxZ + .8 }, .42),
      'The collision passage runs through the rendered B entrance');
    assert.ok(map.movementSegmentClear({ x: expected, z: z.maxZ + .8 }, { x: expected, z: z.minZ - .8 }, .42),
      'The passage is traversable from the courtyard side too');
    assert.ok(!map.movementSegmentClear({ x: expected + 1.3, z: z.minZ - .8 }, { x: expected + 1.3, z: z.maxZ + .8 }, .42),
      'The wall beside the entrance remains solid');
    assert.ok(map.sightline({ x: expected, z: z.minZ - .8 }, { x: expected, z: z.maxZ + .8 }),
      'The rendered passage is also open to traces');
    assert.ok(map.sightline({ x: expected, z: z.maxZ + .8 }, { x: expected, z: z.minZ - .8 }),
      'The opening remains clear to traces in the return direction');
    assert.ok(!map.sightline({ x: expected + 1.3, z: z.minZ - .8 }, { x: expected + 1.3, z: z.maxZ + .8 }),
      'The wall beside the entrance still blocks traces');
    for (const y of [height + .1, z.height - .1]) {
      assert.ok(!map.sightline({ x: expected, z: z.minZ - .8 }, { x: expected, z: z.maxZ + .8 }, y, y),
        'Masonry above the doorway still blocks traces');
    }
  } finally { f.dispose(); }
});

test('Exhibition oven-lane arch meets the B loggia column in render and collision', () => {
  const f = fixture(), materials = new Map();
  const material = hex => {
    if (!materials.has(hex)) materials.set(hex, new StandardMaterial(hex, f.scene));
    return materials.get(hex);
  };
  try {
    const detail = (mesh, color) => { mesh.material = material(color); mesh.isPickable = false; return mesh; };
    const box = (name, x, y, z, w, h, d, color) => {
      const mesh = detail(MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, f.scene), color);
      mesh.position.set(x, y, z);
      return mesh;
    };
    buildFontessaExpansionScenery(f.scene, { box, detail }, f.library, FONTESSA_EXPANDED_SOLIDS);
    box('b-apartments-column-plinth-14.9', FONTESSA_B_MARKET_GATE_COLUMN.x, 1.9,
      FONTESSA_B_MARKET_GATE_COLUMN.z, FONTESSA_B_MARKET_GATE_COLUMN.width, .2,
      FONTESSA_B_MARKET_GATE_COLUMN.depth, '#d7c8a9');
    const renderedArch = f.scene.getMeshByName('oven-lane-market-portal');
    const renderedColumn = f.scene.getMeshByName('b-apartments-column-plinth-14.9');
    assert.ok(renderedArch && renderedColumn, 'The Exhibition arch and B loggia column are both rendered');
    renderedArch.computeWorldMatrix(true);
    renderedColumn.computeWorldMatrix(true);
    const archBounds = renderedArch.getBoundingInfo().boundingBox;
    const columnBounds = renderedColumn.getBoundingInfo().boundingBox;
    assert.ok(Math.abs(archBounds.maximumWorld.x - columnBounds.minimumWorld.x) < .001,
      `rendered arch edge ${archBounds.maximumWorld.x.toFixed(3)} should meet column face ${columnBounds.minimumWorld.x.toFixed(3)}`);
    assert.ok(Math.abs(archBounds.maximumWorld.z - columnBounds.minimumWorld.z) < .001,
      `rendered arch end ${archBounds.maximumWorld.z.toFixed(3)} should meet column side ${columnBounds.minimumWorld.z.toFixed(3)}`);
    const fills = FONTESSA_EXPANDED_SOLIDS.filter(solid => solid.id.startsWith('oven-lane-arch-fill'));
    assert.ok(fills.length, 'The portal has matching collision fill segments');
    const fillBounds = {
      minX: Math.min(...fills.map(fill => fill.minX)), maxX: Math.max(...fills.map(fill => fill.maxX)),
      minZ: Math.min(...fills.map(fill => fill.minZ)), maxZ: Math.max(...fills.map(fill => fill.maxZ)),
    };
    assert.ok(Math.abs(fillBounds.minX - FONTESSA_OVEN_LANE_PORTAL.face) < .001);
    assert.ok(Math.abs(fillBounds.maxX - (FONTESSA_OVEN_LANE_PORTAL.face + FONTESSA_OVEN_LANE_PORTAL.depth)) < .001);
    assert.ok(Math.abs(fillBounds.maxZ - FONTESSA_OVEN_LANE_PORTAL.to) < .001);
    assert.ok(Math.abs(fillBounds.maxX - columnBounds.minimumWorld.x) < .001,
      `collision arch edge ${fillBounds.maxX.toFixed(3)} should meet column face ${columnBounds.minimumWorld.x.toFixed(3)}`);
    assert.ok(Math.abs(fillBounds.maxZ - columnBounds.minimumWorld.z) < .001,
      `collision arch end ${fillBounds.maxZ.toFixed(3)} should meet column side ${columnBounds.minimumWorld.z.toFixed(3)}`);
  } finally { f.dispose(); }
});

test('the sealed A courtyard arch has a continuous plinth and the narrower rear door clears its frame', () => {
  const f = fixture();
  try {
    const box = (name, x, y, z, w, h, d) => {
      const mesh = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, f.scene);
      mesh.position.set(x, y, z);
      return mesh;
    };
    buildFontessaMidScenery(f.scene, { box, detail: mesh => mesh }, f.library);
    const door = FONTESSA_HEAVEN_REAR_DOOR;
    const plinth = f.scene.getMeshByName('a-heaven-lane-plinth');
    assert.ok(plinth && !f.scene.getMeshByName('a-backsite-door-court-arch'));
    assert.ok(f.scene.getMeshByName('a-backsite-door-alley-arch'));
    plinth.computeWorldMatrix(true);
    const wall = plinth.getBoundingInfo().boundingBox;
    assert.ok(wall.minimumWorld.z < 10 && wall.maximumWorld.z > 12);
    for (const [side, edge] of [[-1, door.minX], [1, door.maxX]]) {
      const jamb = f.scene.getMeshByName(`a-heaven-rear-door-oak-jamb-${side}`);
      assert.ok(jamb);
      jamb.computeWorldMatrix(true);
      const bounds = jamb.getBoundingInfo().boundingBox;
      assert.ok(side < 0 ? bounds.maximumWorld.x <= edge + .015 : bounds.minimumWorld.x >= edge - .015);
    }
  } finally { f.dispose(); }
});

test('festoon cables attach to their anchors and sag below the endpoint chord',()=>{
  for(const span of LIVE_FESTOON_SPANS){
    const a=liveFestoonCablePoint(span,0),b=liveFestoonCablePoint(span,1),middle=liveFestoonCablePoint(span,.5);
    assert.deepEqual(a.asArray(),[span.from.x,span.from.y,span.from.z]);
    assert.deepEqual(b.asArray(),[span.to.x,span.to.y,span.to.z]);
    assert.ok(Math.abs(middle.y-((a.y+b.y)/2-span.sag))<1e-6);
    for(let i=1;i<=8;i++)assert.ok(liveFestoonCablePoint(span,i/9).y-.32>3.4);
  }
});

test('operative handling anchors retain independently toggled equipment without a fallback body',()=>{
  const f=fixture(),materials=new Map();
  const material=hex=>{if(!materials.has(hex))materials.set(hex,new StandardMaterial(hex,f.scene));return materials.get(hex);};
  try{for(const force of ['ct','t']){
    const op=createTacticalOperativeMesh(force,force,f.scene,material);
    assert.equal(op.root.getChildMeshes().length,5);
    for(const {mesh} of op.utilityCarry){assert.equal(mesh.parent,op.spine);assert.equal(mesh.isEnabled(),false);assert.ok(mesh.getVerticesData('position').every(Number.isFinite));}
    assert.equal(op.magazine.parent,op.root);assert.equal(op.magazine.isEnabled(),false);
  }}finally{f.dispose();}
});
