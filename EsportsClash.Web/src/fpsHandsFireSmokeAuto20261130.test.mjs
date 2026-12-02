// Straight arms and visible triggers, magazines that leave the gun, fire, smoke in every view, and AUTO's third person (2026-11-30).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Color3, Constants, FreeCamera, Mesh, MeshBuilder, NullEngine, PointLight, Scene, StandardMaterial, TransformNode, Vector3, VertexBuffer, Viewport } from '@babylonjs/core';
import { applyOperativeAnimation, create3DWeaponMesh, createTacticalOperativeMesh, createViewmodelMesh, FIRST_PERSON_HOLD, VIEWMODEL_LENS } from './fps/fpsLiveViewer.ts';
import { MAX_WRIST_BEND, solveViewmodelHand } from './fps/fpsViewmodelArms.ts';
import { weaponHandling } from './fps/fpsWeaponDetail.ts';
import { compactLiveRig, LiveTintMaterials } from './fps/fpsLiveRenderOptimization.ts';
import { LiveFireEffects, LIVE_GROUND_ALPHA_INDEX } from './fps/fpsFireRendering.ts';
import { createLiveSmokeRenderVolume, disposeLiveSmokeRenderVolume, updateLiveSmokeRenderVolume } from './fps/fpsSmokeRendering.ts';
import { LiveVolumeDepth } from './fps/fpsVolumeDepth.ts';
import { computeThirdPersonCameraPose, createDirectorState, evaluateBroadcastDirector } from './fps/fpsBroadcastDirector.ts';
import { FONTESSA_MAP_RUNTIME } from './fps/fpsLiveMap.ts';

const fixture = () => {
  const engine = new NullEngine(), scene = new Scene(engine), materials = new Map();
  const getMat = (hex) => {
    if (!materials.has(hex)) { const m = new StandardMaterial(hex, scene); m.diffuseColor = Color3.FromHexString(hex); materials.set(hex, m); }
    return materials.get(hex);
  };
  return { engine, scene, getMat, dispose: () => { scene.dispose(); engine.dispose(); } };
};
const FIREARMS = ['pistol', 'usp_s', 'glock', 'deagle', 'p250', 'fiveseven', 'tec9', 'cz75', 'smg', 'mp9', 'mac10', 'rifle', 'ak47', 'm4a1_s', 'budget_ct', 'budget_t', 'sniper', 'scout', 'nova', 'mag7', 'negev'];
const HELD = [...FIREARMS, 'knife', 'flash', 'smoke', 'he', 'incendiary', 'bomb'];
const worldPoints = (mesh) => {
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind), w = mesh.computeWorldMatrix(true), out = [];
  for (let i = 0; i < pos.length; i += 3) out.push(Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), w));
  return out;
};

// --- Arms and handling ---------------------------------------------------------------------------------------------

test('Arms 1: no wrist bends further than a wrist can, in any hold or on any weapon', () => {
  for (const hold of ['grip', 'pistol', 'support', 'foregrip', 'can', 'knife', 'side', 'magazine', 'lighter', 'relaxed']) for (const side of ['r', 'l']) {
    const pose = solveViewmodelHand({ side, hold, target: [0, 0, 0] });
    assert.ok(pose.bend <= MAX_WRIST_BEND, `${hold} ${side} bends ${(pose.bend * 57.3).toFixed(0)} degrees`);
  }
  for (const weapon of FIREARMS) {
    const pose = solveViewmodelHand({ side: 'r', hold: 'grip', target: [0, 0, 0], handling: weaponHandling(weapon) });
    assert.ok(pose.bend <= MAX_WRIST_BEND, `${weapon} bends ${(pose.bend * 57.3).toFixed(0)} degrees`);
  }
});

test('Arms 2: every forearm is straight from the wrist to its end', () => {
  const f = fixture();
  try {
    for (const weapon of HELD) {
      const vm = createViewmodelMesh(weapon, 'blue', `s-${weapon}`, f.scene, f.getMat, false);
      for (const side of ['r', 'l']) {
        const arm = vm.getChildMeshes().find((m) => m.name === `s-${weapon}-${side}-forearm`);
        // The arm's own frame, so the lens over the whole view does not count as a bend.
        const pos = arm.getVerticesData(VertexBuffer.PositionKind), pts = [];
        for (let i = 0; i < pos.length; i += 3) pts.push(new Vector3(pos[i], pos[i + 1], pos[i + 2]));
        // The arm's own line: from the middle of its near end to the middle of its far end.
        const mean = (list) => list.reduce((m, p) => m.add(p), Vector3.Zero()).scale(1 / list.length);
        let axis = mean(pts).normalize();
        for (let pass = 0; pass < 6; pass++) { const d = pts.map((p) => Vector3.Dot(p, axis)), top = Math.max(...d); axis = mean(pts.filter((_, i) => d[i] > top * 0.86)).subtract(mean(pts.filter((_, i) => d[i] > top * 0.14 && d[i] < top * 0.28))).normalize(); }
        const length = Math.max(...pts.map((p) => Vector3.Dot(p, axis)));
        // Middles of slices down the arm, past the wrist.
        const middles = [];
        for (let k = 0; k < 8; k++) {
          const from = length * (0.18 + k * 0.10), slice = pts.filter((p) => { const d = Vector3.Dot(p, axis); return d >= from && d < from + length * 0.10; });
          if (slice.length < 10) continue;
          middles.push(mean(slice));
        }
        assert.ok(middles.length >= 4, `${weapon} ${side} forearm is long enough to measure`);
        const a = middles[0], line = middles[middles.length - 1].subtract(a).normalize();
        for (const m of middles) {
          const d = m.subtract(a), off = d.subtract(line.scale(Vector3.Dot(d, line))).length();
          assert.ok(off < 0.008, `${weapon} ${side} forearm strays ${(off * 1000).toFixed(0)} mm from a line`);
        }
      }
    }
  } finally { f.dispose(); }
});

test('Arms 3: nobody wears a watch', () => {
  const f = fixture();
  try {
    for (const weapon of ['ak47', 'm4a1_s', 'glock', 'knife', 'flash', 'bomb']) for (const attacking of [true, false]) {
      const vm = createViewmodelMesh(weapon, attacking ? 'red' : 'blue', `w-${weapon}-${attacking}`, f.scene, f.getMat, attacking);
      assert.equal(vm.getChildMeshes().some((m) => /watch/.test(m.name)), false, `${weapon}`);
    }
  } finally { f.dispose(); }
});

test('Arms 4: the trigger finger is on the trigger of every firearm', () => {
  for (const weapon of FIREARMS) {
    const handling = weaponHandling(weapon), pose = solveViewmodelHand({ side: 'r', hold: 'grip', target: [0, 0, 0], handling });
    const miss = Math.hypot(...pose.pad.map((v, i) => v - handling.trigger[i]));
    assert.ok(miss < 0.003, `${weapon} finger misses by ${(miss * 1000).toFixed(1)} mm`);
    assert.ok(pose.index[1] > 25, `${weapon} finger is bent round the trigger, not straight past it`);
  }
});

// The owner asked for CS2's view (2026-11-30): a long gun's trigger and firing hand are below the screen, as they are there.
test('Arms 5: the trigger of every handgun is on screen and in plain sight', () => {
  const f = fixture();
  try {
    const lens = Math.tan(1.12 / 2);
    for (const weapon of FIREARMS.slice(0, 8)) {
      const vm = createViewmodelMesh(weapon, 'blue', `t-${weapon}`, f.scene, f.getMat, false);
      // Where the viewer puts it: the eye is the origin, looking along +z.
      vm.position.set(...FIRST_PERSON_HOLD);
      vm.computeWorldMatrix(true);
      for (const n of vm.getDescendants()) n.computeWorldMatrix(true);
      const handling = weaponHandling(weapon), gun = vm.metadata.weaponRoot.computeWorldMatrix(true), tris = [];
      for (const m of vm.getChildMeshes()) {
        if (!m.isEnabled() || !m.getTotalVertices() || m.name.includes('-reload-')) continue;
        const pts = worldPoints(m), idx = m.getIndices();
        for (const i of idx) tris.push(pts[i]);
      }
      const hidden = (p) => {
        const dist = p.length(), dir = p.scale(1 / dist);
        for (let t = 0; t < tris.length; t += 3) {
          const e1 = tris[t + 1].subtract(tris[t]), e2 = tris[t + 2].subtract(tris[t]), q = Vector3.Cross(dir, e2), det = Vector3.Dot(e1, q);
          if (Math.abs(det) < 1e-12) continue;
          const s = tris[t].scale(-1), u = Vector3.Dot(s, q) / det;
          if (u < 0 || u > 1) continue;
          const r = Vector3.Cross(s, e1), v = Vector3.Dot(dir, r) / det;
          if (v < 0 || u + v > 1) continue;
          const k = Vector3.Dot(e2, r) / det;
          // The last few millimetres are the blade itself.
          if (k > .01 && k < dist - .004) return true;
        }
        return false;
      };
      let seen = 0, total = 0;
      for (let drop = .001; drop <= .031; drop += .0025) for (const x of [-.0045, -.002, .002]) {
        total++;
        if (!hidden(Vector3.TransformCoordinates(new Vector3(x, handling.guardTop - drop, handling.pivotZ + .002), gun))) seen++;
      }
      assert.ok(seen / total >= 0.3, `${weapon} shows ${seen} of ${total} points on its trigger`);
      const at = Vector3.TransformCoordinates(new Vector3(0, handling.guardTop - .015, handling.pivotZ), gun);
      assert.ok(at.y / at.z / lens > -0.72, `${weapon} trigger is above the bottom of the screen`);
      assert.ok(at.x / at.z / lens / (16 / 9) < 0.6, `${weapon} trigger is clear of the right edge`);
    }
    assert.ok(VIEWMODEL_LENS > 1.1 && VIEWMODEL_LENS < 1.35);
  } finally { f.dispose(); }
});

test('first-person weapon cant and muzzle position stay consistent with the rendered camera', () => {
  const f = fixture();
  try {
    const camera = new FreeCamera('player-eye', Vector3.Zero(), f.scene);
    camera.fov = 1.12;
    const halfHeight = Math.tan(camera.fov * .5);
    for (const weapon of FIREARMS) {
      const vm = createViewmodelMesh(weapon, 'red', `pose-${weapon}`, f.scene, f.getMat, true, undefined, camera);
      vm.position.set(...FIRST_PERSON_HOLD);
      camera.position.set(0, 0, 0);
      camera.setTarget(new Vector3(0, 0, 1));
      const { muzzle, weaponRoot } = vm.metadata;
      const inView = () => Vector3.TransformCoordinates(muzzle.computeWorldMatrix(true).getTranslation(), camera.getViewMatrix(true));
      const rest = inView();
      const screenX = rest.x / rest.z / (halfHeight * 16 / 9), screenY = rest.y / rest.z / halfHeight;
      assert.ok(screenX > 0 && screenX < .32 && screenY > -.45 && screenY < 0,
        `${weapon} is held just right and below the crosshair: ${screenX}, ${screenY}`);
      const up = Vector3.TransformNormal(Vector3.Up(), weaponRoot.getWorldMatrix());
      assert.ok(Math.abs(Math.atan2(up.x, up.y)) < .24, `${weapon} is excessively canted`);
      camera.position.set(8, 2.4, -4);
      camera.setTarget(new Vector3(1, 6.6, -2));
      assert.ok(Vector3.Distance(rest, inView()) < 1e-5, `${weapon} drifts across the viewport when aiming`);

      // A handling pose still changes the flash/socket in the same local frame.
      vm.rotation.set(-.14, .045, -.2);
      const handling = inView();
      assert.ok(Vector3.Distance(rest, handling) > .02, `${weapon} loses its handling animation`);
      camera.setTarget(new Vector3(11, .7, -9));
      assert.ok(Vector3.Distance(handling, inView()) < 1e-5, `${weapon} handling drifts on a camera cut`);
      vm.dispose();
    }
  } finally { f.dispose(); }
});

// --- Magazines -----------------------------------------------------------------------------------------------------

test('Reload 1: a magazine is its own piece, and compaction leaves it free to leave the gun', () => {
  const f = fixture(), tints = new LiveTintMaterials(f.scene, 'mag-test');
  try {
    for (const weapon of FIREARMS) {
      const gun = create3DWeaponMesh(weapon, `m-${weapon}`, f.scene, f.getMat, true), magazine = gun.metadata?.magazine;
      if (weapon === 'nova') { assert.equal(magazine, undefined, 'a tube-fed gun has none'); continue; }
      assert.ok(magazine, `${weapon} has a magazine`);
      const slide = gun.metadata.slide;
      compactLiveRig(gun, tints, (m) => m === slide);
      assert.equal(magazine.isDisposed(), false, `${weapon} magazine survives compaction`);
      const vm = createViewmodelMesh(weapon, 'blue', `mv-${weapon}`, f.scene, f.getMat, true), twin = vm.metadata.reloadParts.magazine;
      assert.equal(twin.getTotalVertices(), magazine.getTotalVertices(), `${weapon}: the hand carries the same magazine`);
      // Put back at its home, the twin fills the space the gun's own magazine left.
      const home = vm.metadata.reloadParts.magHome;
      twin.position.set(...home); twin.rotation.set(0, 0, 0);
      const a = worldPoints(twin), b = worldPoints(vm.metadata.magazine);
      assert.ok(Math.max(...a.map((p, i) => Vector3.Distance(p, b[i]))) < 1e-4, `${weapon}: seated exactly`);
    }
  } finally { f.dispose(); }
});

test('Reload 2: in third person the gun is empty while its magazine is in the hand', () => {
  const f = fixture();
  try {
    const operative = createTacticalOperativeMesh('t', 'reload-3p', f.scene, f.getMat, 0), gunNode = create3DWeaponMesh('ak47', 'reload-gun', f.scene, f.getMat, true);
    const view = { operative, force: 't', gunNode, gunWeapon: 'ak47' };
    const base = { id: 'p', team: 'red', attacking: true, hp: 100, x: 0, z: 0, yaw: 0, pitch: 0, equipped: 'ak47', weapon: 'ak47', weaponReady: 0, reload: 0, reloadDuration: 2, channel: 0, lastShot: -9, lastSwing: -9, speed: 0, stance: 'stand', crouch: false, action: 'Holding', bomb: false, flash: 0, smoke: 0, he: 0, incendiary: 0, jumpY: 0, skills: {}, impact: {} };
    const at = (progress) => { applyOperativeAnimation(view, { ...base, reload: 2 * (1 - progress) }, 5 + progress * 2, 1 / 60); return gunNode.metadata.magazine.isEnabled(false); };
    assert.equal(at(0.03), true);
    for (const p of [0.2, 0.4, 0.6, 0.75]) { assert.equal(at(p), false, `gun is empty at ${p}`); assert.equal(operative.magazine.isEnabled(false), true); }
    assert.equal(at(0.9), true, 'and full again once it is seated');
    applyOperativeAnimation(view, base, 9, 1 / 60);
    assert.equal(gunNode.metadata.magazine.isEnabled(false), true);
  } finally { f.dispose(); }
});

// --- Fire ----------------------------------------------------------------------------------------------------------

const fire = (over = {}) => ({ id: 1, x: 0, z: 0, radius: 4.2, startedAt: 0, expires: 7, molotov: true, ...over });
const flat = () => 0;

test('Fire 1: a fire costs two draws, writes no depth and adds no light', () => {
  const f = fixture(), fx = new LiveFireEffects(f.scene);
  try {
    new PointLight('lamp', Vector3.Zero(), f.scene);
    const lights = f.scene.lights.length, before = new Set(f.scene.meshes);
    fx.updateFires([fire()], 2, 4.2, flat, flat);
    const drawn = f.scene.meshes.filter((m) => !before.has(m) && m.getTotalVertices() > 0);
    assert.equal(drawn.length, 2);
    for (const m of drawn) { assert.equal(m.material.disableDepthWrite, true); assert.equal(m.isPickable, false); }
    assert.equal(drawn.find((m) => m.name.startsWith('fire-ground')).alphaIndex, LIVE_GROUND_ALPHA_INDEX, 'burning ground draws before smoke');
    // Spillway is already at the limit of lights its materials can compile with.
    assert.equal(f.scene.lights.length, lights);
  } finally { fx.dispose(); f.dispose(); }
});

test('Fire 2: it leaves a scorch for the round, dies when put out, and rewinds', () => {
  const f = fixture(), fx = new LiveFireEffects(f.scene);
  try {
    fx.updateFires([fire()], 2, 4.2, flat, flat);
    assert.deepEqual([fx.counts.fires, fx.counts.burning], [1, 1]);
    fx.updateFires([], 2.2, 4.2, flat, flat);
    assert.equal(fx.counts.burning, 1, 'flames die down; they do not vanish');
    fx.updateFires([], 3, 4.2, flat, flat);
    assert.deepEqual([fx.counts.fires, fx.counts.burning], [1, 0], 'only the scorch is left');
    fx.updateFires([], 60, 4.2, flat, flat);
    assert.equal(fx.counts.fires, 1);
    fx.updateFires([], -1, 4.2, flat, flat);
    assert.equal(fx.counts.fires, 0, 'rewound to before it was thrown');
    fx.updateFires([fire({ id: 2 })], 2, 4.2, flat, flat);
    fx.clear();
    assert.equal(fx.counts.fires, 0, 'a new round has clean ground');
  } finally { fx.dispose(); f.dispose(); }
});

test('Fire 3: flames stand on the floor they burn, and nowhere fire cannot lie', () => {
  const f = fixture(), fx = new LiveFireEffects(f.scene);
  try {
    // A step up at x > 1, a wall at x < -2, and the fire on ground 0.4 m above zero.
    const floor = (x) => (x < -2 ? undefined : x > 1 ? 0.8 : 0.4);
    fx.updateFires([fire()], 2, 4.2, (x) => floor(x), () => 0.4);
    const sprites = f.scene.getMeshByName('fire-flames-1'), ground = f.scene.getMeshByName('fire-ground-1');
    const pos = sprites.getVerticesData(VertexBuffer.PositionKind), kind = sprites.getVerticesData('sprite');
    let flames = 0;
    for (let i = 0; i < pos.length / 3; i++) {
      if (kind[i * 4 + 3] !== 0) continue;
      flames++;
      assert.ok(pos[i * 3] >= -2, 'no flame in the wall');
      assert.ok(Math.abs(pos[i * 3 + 1] - (pos[i * 3] > 1 ? 0.4 : 0)) < 1e-5, 'a flame stands on its step');
    }
    assert.ok(flames > 200);
    assert.equal(sprites.parent.position.y, 0.4);
    const g = ground.getVerticesData(VertexBuffer.PositionKind), ok = ground.getVerticesData('floorOk'), used = new Set(ground.getIndices());
    for (const i of used) if (g[i * 3] < -2.6) assert.equal(ok[i], 0, 'burning fuel stops at the wall');
  } finally { fx.dispose(); f.dispose(); }
});

test('Fire 4: a rag burns upright at its own anchor, and goes out when nobody lists it', () => {
  const f = fixture(), fx = new LiveFireEffects(f.scene);
  try {
    const bottle = create3DWeaponMesh('incendiary', 'molotov', f.scene, f.getMat, true), can = create3DWeaponMesh('incendiary', 'canister', f.scene, f.getMat, false);
    assert.ok(bottle.metadata.flame instanceof TransformNode && can.metadata.flame instanceof TransformNode);
    assert.deepEqual([bottle.metadata.force, can.metadata.force], ['t', 'ct']);
    assert.ok(bottle.getChildMeshes().some((m) => m.name.endsWith('-molotov-rag')));
    assert.ok(can.getChildMeshes().some((m) => m.name.endsWith('-grenade-pull-ring')), 'the pin still comes out');
    assert.equal(bottle.getChildMeshes().some((m) => m.name.endsWith('-grenade-pull-ring')), false, 'a bottle has none');
    fx.updateTorches([{ key: 'a', anchor: bottle.metadata.flame, kind: 'rag', lit: false }], 1 / 60);
    assert.equal(fx.counts.torches, 0, 'not until it is lit');
    fx.updateTorches([{ key: 'a', anchor: bottle.metadata.flame, kind: 'rag', lit: true }, { key: 'b', anchor: can.metadata.flame, kind: 'sparks', lit: true, foreground: true }], 1 / 60);
    assert.equal(fx.counts.torches, 2);
    assert.equal(f.scene.getMeshByName('torch-a').renderingGroupId, 0);
    assert.equal(f.scene.getMeshByName('torch-b').renderingGroupId, 1, 'a first-person flame draws with the arms');
    // The bottle is thrown away with its flame and equipped again.
    bottle.dispose();
    const next = create3DWeaponMesh('incendiary', 'molotov-2', f.scene, f.getMat, true);
    fx.updateTorches([{ key: 'a', anchor: next.metadata.flame, kind: 'rag', lit: true }], 1 / 60);
    assert.equal(fx.counts.torches, 1);
    fx.updateTorches([], 1 / 60);
    assert.equal(fx.counts.torches, 0);
  } finally { fx.dispose(); f.dispose(); }
});

test('Fire 5: players burn while the fire burns them and a moment after', () => {
  const f = fixture(), fx = new LiveFireEffects(f.scene);
  try {
    const p = { id: 'p', x: 1, y: 0, z: 1, crouch: false, close: false };
    fx.updateBurning([{ ...p, burning: false }], 1 / 60);
    assert.equal(fx.counts.players, 0);
    for (let i = 0; i < 30; i++) fx.updateBurning([{ ...p, burning: true }], 1 / 60);
    fx.updateBurning([{ ...p, burning: false }], 1 / 60);
    assert.equal(fx.counts.players, 1);
    for (let i = 0; i < 60; i++) fx.updateBurning([{ ...p, burning: false }], 1 / 60);
    assert.equal(fx.counts.players, 0);
  } finally { fx.dispose(); f.dispose(); }
});

// --- Smoke ---------------------------------------------------------------------------------------------------------

const cloud = { id: 3, x: 0, z: 0, y: 1.42, radius: 4.8, startedAt: 0, expires: 18 };
const smokeFixture = (depth) => {
  const f = fixture();
  f.engine.getCaps().fragmentDepthSupported = true;
  f.engine.getCaps().maxFragmentUniformVectors = 256;
  const view = createLiveSmokeRenderVolume(f.scene, 3, depth);
  updateLiveSmokeRenderVolume(view, cloud, 5);
  return { ...f, view };
};
/** Runs a material's bind observers against a program that only records what it is given. */
const bound = (material, scene, camera) => {
  scene.activeCamera = camera;
  camera.computeWorldMatrix();
  scene.setTransformMatrix(camera.getViewMatrix(true), camera.getProjectionMatrix(true));
  const seen = {}, effect = {};
  for (const name of ['setVector3', 'setMatrix', 'setFloat', 'setFloat4', 'setTexture']) effect[name] = (key, ...v) => { seen[key] = name === 'setVector3' ? v[0].clone() : name === 'setMatrix' ? v[0].clone() : v; return effect; };
  const real = material.getEffect;
  material.getEffect = () => effect;
  material.onBindObservable.notifyObservers(new Mesh('any', scene));
  material.getEffect = real;
  return seen;
};

test('Smoke 1: each camera draws the cloud from its own eye, whichever drew before it', () => {
  const s = smokeFixture();
  try {
    const main = new FreeCamera('main', new Vector3(3, 1.6, -9), s.scene), inset = new FreeCamera('inset', new Vector3(-20, 4, 12), s.scene);
    main.setTarget(new Vector3(0, 1.4, 0)); inset.setTarget(new Vector3(-20, 0, 18));
    inset.viewport = new Viewport(0.7, 0.68, 0.28, 0.3);
    for (const material of [s.view.material, s.view.coreMaterial]) {
      for (const camera of [main, inset, main, inset]) {
        const seen = bound(material, s.scene, camera);
        assert.ok(seen.eyePosition.equalsWithEpsilon(camera.globalPosition, 1e-5), `${material.name} uses ${camera.name}'s eye`);
        assert.ok(seen.eyeForward.equalsWithEpsilon(camera.getForwardRay().direction, 1e-4), `${material.name} looks where ${camera.name} looks`);
        assert.deepEqual(seen.viewProjection.asArray(), s.scene.getTransformMatrix().asArray());
        const [x, y, w, h] = seen.depthRect, width = s.engine.getRenderWidth(true), height = s.engine.getRenderHeight(true);
        assert.ok(Math.abs(x - camera.viewport.x * width) < 1e-6 && Math.abs(w - camera.viewport.width * width) < 1e-6 && Math.abs(y - camera.viewport.y * height) < 1e-6 && Math.abs(h - camera.viewport.height * height) < 1e-6);
      }
      // A value kept on the material is uploaded before the observers run, so it would be the last camera's.
      assert.equal(Object.hasOwn(material._vectors3, 'eyePosition'), false);
      assert.equal(Object.hasOwn(material._matrices, 'viewProjection'), false);
    }
  } finally { disposeLiveSmokeRenderVolume(s.view); s.dispose(); }
});

test('Smoke 2: what lies on the map draws first, and the dense core hides effects behind it', () => {
  const s = smokeFixture();
  try {
    assert.ok(LIVE_GROUND_ALPHA_INDEX < s.view.core.alphaIndex, 'water, blood and scorch draw before smoke');
    assert.ok(s.view.core.alphaIndex < s.view.mesh.alphaIndex, 'the core goes down before the cloud');
    const spark = MeshBuilder.CreateBox('effect', {}, s.scene);
    assert.ok(spark.alphaIndex > s.view.mesh.alphaIndex, 'effects draw after, against the core');
    assert.equal(s.view.coreMaterial.disableColorWrite, true); assert.equal(s.view.coreMaterial.forceDepthWrite, true);
    assert.equal(s.view.material.disableDepthWrite, true);
    assert.ok(s.view.core.scaling.equalsWithEpsilon(s.view.mesh.scaling));
  } finally { disposeLiveSmokeRenderVolume(s.view); s.dispose(); }
});

test('Smoke 3: a trailing camera sees its player; no other camera sees any deeper', () => {
  const f = fixture();
  try {
    const depth = new LiveVolumeDepth(f.scene);
    f.engine.getCaps().fragmentDepthSupported = true; f.engine.getCaps().maxFragmentUniformVectors = 256;
    const view = createLiveSmokeRenderVolume(f.scene, 4, depth);
    updateLiveSmokeRenderVolume(view, cloud, 5);
    const main = new FreeCamera('main', new Vector3(0, 1.6, -2), f.scene), other = new FreeCamera('other', new Vector3(0, 1.6, 6), f.scene);
    depth.clearNear.set(main, 2);
    assert.deepEqual(bound(view.material, f.scene, main).clearNear, [2]);
    assert.deepEqual(bound(view.coreMaterial, f.scene, main).clearNear, [2]);
    assert.deepEqual(bound(view.material, f.scene, other).clearNear, [0]);
    disposeLiveSmokeRenderVolume(view);
  } finally { f.dispose(); }
});

test('Smoke 4: the depth pass is one unseen mesh, without see-through or hidden pieces', () => {
  const f = fixture();
  try {
    Object.defineProperty(f.engine, 'webGLVersion', { value: 2 });
    f.engine.getCaps().textureHalfFloatRender = true;
    const depth = new LiveVolumeDepth(f.scene);
    assert.equal(depth.supported, true);
    const box = (name, over = {}) => { const m = MeshBuilder.CreateBox(name, { size: 1 }, f.scene); m.material = f.getMat(over.hex ?? '#808080'); m.position.set(over.x ?? 0, 0, 0); return m; };
    const wall = box('wall', { x: 5 }), glass = box('glass', { hex: '#123456' }), roof = box('roof'), dome = box('harbor-atmosphere-dome');
    glass.material.alpha = 0.4;
    depth.setStatic([wall, glass, roof, dome], [roof]);
    assert.equal(depth.vertices, wall.getTotalVertices(), 'the wall alone: roofs toggle, glass and sky are not solid');
    const proxy = f.scene.getMeshByName('volume-depth-proxy');
    assert.equal(proxy.layerMask, 0, 'no camera draws it');
    const xs = proxy.getVerticesData(VertexBuffer.PositionKind).filter((_, i) => i % 3 === 0);
    assert.ok(Math.min(...xs) > 4 && Math.max(...xs) < 6, 'pieces are merged where they stand');
    const camera = new FreeCamera('c', new Vector3(0, 1, -5), f.scene);
    assert.equal(depth.texture(camera), undefined, 'and it costs nothing until a camera has smoke in view');
    // Scenery beyond the play area is left out; ground that reaches across it is not.
    const far = box('far', { x: 60 }), ground = MeshBuilder.CreateGround('ground', { width: 200, height: 200 }, f.scene);
    ground.material = f.getMat('#808080');
    depth.setStatic([wall, far, ground], [], { minX: -20, maxX: 20, minZ: -20, maxZ: 20 });
    assert.equal(depth.vertices, wall.getTotalVertices() + ground.getTotalVertices());
    depth.clearStatic();
    assert.equal(f.scene.getMeshByName('volume-depth-proxy'), null);
  } finally { f.dispose(); }
});

// --- AUTO ----------------------------------------------------------------------------------------------------------

const player = (i, over = {}) => ({
  id: `p${i}`, name: `P${i}`, team: i < 5 ? 'blue' : 'red', attacking: i >= 5, hp: 100, x: i < 5 ? -20 + i : 20 - i, z: i < 5 ? 38 : -38, yaw: i < 5 ? Math.PI : 0, pitch: 0, speed: 2, weapon: 'ak47', equipped: 'ak47', lastShot: -100, lastSwing: -100,
  kills: 0, deaths: 0, action: 'Taking space', channel: 0, blinded: 0, bomb: i === 5, kit: false, jumpY: 0, crouch: false, scopeState: 'hip', skills: {}, impact: {}, ...over,
});
const snapshot = (time, over = {}) => ({
  version: 'hexatrick-live-exhibition-v19', mapId: 'fontessa', mapName: 'Fontessa', time, round: 1, phase: 'live', remaining: 90, score: { blue: 0, red: 0 }, roundReason: '', attackTeam: 'red',
  players: Array.from({ length: 10 }, (_, i) => player(i, over.player)), events: [], shots: [], smokes: [], fires: [], blasts: [], bloodMarks: [], grenades: [], teams: { blue: {}, red: {} }, droppedWeapons: [],
  bomb: { status: 'carried', x: 0, z: 0, remaining: 40 }, ...over.snap,
});
/** The broadcast always passes the look-ahead; these must too. */
const direct = (state, snap, ahead) => evaluateBroadcastDirector(snap, state, 'director', 'p0', ahead ?? { ...snap, time: snap.time + 0.9 });

test('AUTO 1: quiet play is third person even though the broadcast always has a look-ahead', () => {
  const state = createDirectorState();
  direct(state, snapshot(0, { snap: { phase: 'freeze' } }));
  let third = 0, total = 0;
  for (let t = 1; t < 12; t += 1 / 20) { const d = direct(state, snapshot(t)); total++; if (d.effectiveMode === 'third') third++; }
  assert.ok(third / total > 0.9, `quiet play is third person ${(third / total * 100).toFixed(0)}% of the time`);
});

test('AUTO 2: it goes to first person before the shot, and for scopes, throws and enemies in view', () => {
  const settle = () => { const state = createDirectorState(); for (let t = 1; t < 4; t += 0.05) direct(state, snapshot(t)); return state; };
  const quiet = settle(), who = direct(quiet, snapshot(4)).followedId;
  assert.equal(direct(quiet, snapshot(4.05)).effectiveMode, 'third');
  const me = (t, over) => { const s = snapshot(t); s.players = s.players.map((p) => (p.id === who ? { ...p, ...over } : p)); return s; };
  const ahead = { ...snapshot(5), shots: [{ actorId: who, time: 4.8 }] };
  assert.equal(direct(quiet, snapshot(4.1), ahead).effectiveMode, 'first', 'a coming shot is seen through the shooter');
  const busy = (over) => { const state = settle(); for (let t = 4; t < 5.4; t += 0.05) direct(state, me(t, {})); const d = direct(state, me(5.4, over)); return d.followedId === who ? d.effectiveMode : 'first'; };
  assert.equal(busy({ scopeState: 'scoped' }), 'first');
  assert.equal(busy({ utilityPrep: { kind: 'flash', phase: 'pin', releaseAt: 6 } }), 'first');
  assert.equal(busy({ lastShot: 5.2 }), 'first');
  assert.equal(busy({ action: 'Peeking' }), 'first');
});

test('AUTO 3: the view does not flicker, and waits for quiet before it pulls back', () => {
  const state = createDirectorState();
  for (let t = 1; t < 4; t += 0.05) direct(state, snapshot(t));
  const who = direct(state, snapshot(4)).followedId;
  const shot = (t, last) => { const s = snapshot(t); s.players = s.players.map((p) => ({ ...p, action: p.id === who ? 'Engaging' : p.action, lastShot: p.id === who ? last : p.lastShot })); return s; };
  const cuts = [];
  let last;
  for (let t = 4; t < 14; t += 0.05) {
    const s = t < 5 ? shot(t, t) : snapshot(t);
    if (t >= 5) s.players = s.players.map((p) => (p.id === who ? { ...p, lastShot: 4.95 } : p));
    const d = direct(state, s);
    if (d.followedId !== who) break;
    if (d.effectiveMode !== last) { cuts.push([t, d.effectiveMode]); last = d.effectiveMode; }
  }
  assert.equal(cuts[0][1], 'first');
  if (cuts.length > 1) { assert.equal(cuts[1][1], 'third'); assert.ok(cuts[1][0] - 4.95 > 1.6, 'not while the fight may go on'); }
  assert.ok(cuts.length <= 2, `cuts: ${JSON.stringify(cuts)}`);
});

test('AUTO 4: it never settles on a chase camera with no room behind the player', () => {
  // A real spot on the map where the wall behind pushes the camera into the player's back.
  let spot;
  for (const node of FONTESSA_MAP_RUNTIME.navNodes) {
    for (let k = 0; k < 16 && !spot; k++) {
      const p = player(0, { ...node, yaw: (k / 16) * Math.PI * 2, jumpY: FONTESSA_MAP_RUNTIME.terrain.groundHeight(node) }), pose = computeThirdPersonCameraPose(p);
      if (Math.hypot(pose.position.x - p.x, pose.position.z - p.z) < 0.6) spot = p;
    }
    if (spot) break;
  }
  assert.ok(spot, 'the map has a cramped corner');
  const state = createDirectorState();
  let cramped = 0, third = 0;
  for (let t = 1; t < 9; t += 1 / 20) {
    const s = snapshot(t);
    s.players = s.players.map((p) => (p.team === 'blue' ? { ...p, x: spot.x, z: spot.z, level: spot.level, yaw: spot.yaw, jumpY: spot.jumpY } : { ...p, hp: 0 }));
    const d = direct(state, s), who = s.players.find((p) => p.id === d.followedId);
    if (who.team !== 'blue') continue;
    cramped++; if (d.effectiveMode === 'third') third++;
  }
  assert.ok(cramped > 20 && third / cramped < 0.1, `${third} of ${cramped} cramped frames are third person`);
});
