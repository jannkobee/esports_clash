// Planted-foot walking, and first-person arms, weapons and bob (2026-11-30).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Color3, NullEngine, PointLight, Scene, StandardMaterial, TransformNode, Vector3, VertexBuffer } from '@babylonjs/core';
import { applyOperativeAnimation, create3DWeaponMesh, createTacticalOperativeMesh, createViewmodelMesh, WEAPON_GRIP_PROFILES } from './fps/fpsLiveViewer.ts';
import { compactLiveRig, LiveTintMaterials } from './fps/fpsLiveRenderOptimization.ts';
import { createOperativeFeet, GAIT_FOOT, operativeAnkle, operativeGaitParams, stepOperativeFeet } from './fps/fpsOperativeGait.ts';
import { createViewmodelMotion, stepViewmodelMotion } from './fps/fpsOperativeMotion.ts';
import { OperativeRigLibrary } from './fps/fpsOperativeRig.ts';
import { Sculpt } from './fps/fpsMeshSculpt.ts';
import { FONTESSA_TERRAIN_RUNTIME } from './fps/fpsLiveTerrain.ts';
import { SPILLWAY_TERRAIN_RUNTIME } from './fps/fpsSpillwayTerrain.ts';

const MODELS_DIR = resolve('public/models/fps-operatives');
const WEAPONS = Object.keys(WEAPON_GRIP_PROFILES);
function fixture() {
  const engine = new NullEngine(), scene = new Scene(engine), mats = new Map();
  const getMat = (hex) => {
    if (!mats.has(hex)) { const m = new StandardMaterial(hex, scene); m.diffuseColor = Color3.FromHexString(hex); mats.set(hex, m); }
    return mats.get(hex);
  };
  return { scene, getMat, dispose: () => { scene.dispose(); engine.dispose(); } };
}
async function withRig(run) {
  const f = fixture(), lib = new OperativeRigLibrary(f.scene);
  let n = 0;
  try {
    await lib.loadFromBuffer('ct', readFileSync(resolve(MODELS_DIR, 'ct-operative.glb')));
    await run(() => {
      const id = `walk-${n++}`, operative = createTacticalOperativeMesh('ct', id, f.scene, f.getMat, 0), rig = lib.instantiate('ct', id);
      rig.root.parent = operative.root;
      operative.rigged = rig;
      return { operative, force: 'ct', gunNode: new TransformNode(`gun-${id}`, f.scene), rig };
    });
  } finally { lib.dispose(); f.dispose(); }
}
const player = (over = {}) => ({
  id: 'walk', hp: 100, x: 0, z: 0, yaw: 0, pitch: 0, weapon: 'm4a1_s', equipped: 'm4a1_s', speed: 0, crouch: false, channel: 0, reload: 0, reloadDuration: 2,
  weaponReady: 0, lastShot: -100, lastSwing: -100, blinded: 0, attacking: false, jump: false, jumpY: 0, groundY: 0, jumpVy: 0, ...over,
});
const SOLE = [[0, -GAIT_FOOT.ankle, GAIT_FOOT.heel], [0, -GAIT_FOOT.ankle, 0.06], [0, -GAIT_FOOT.ankle, GAIT_FOOT.toe]];
const soles = (view) => {
  view.operative.root.computeWorldMatrix(true);
  view.rig.root.computeWorldMatrix(true);
  for (const b of view.rig.boneList) b.computeWorldMatrix(true);
  return ['LeftFoot', 'RightFoot'].map((f) => SOLE.map((s) => Vector3.TransformCoordinates(new Vector3(...s), view.rig.bones[f].getWorldMatrix())));
};

test('Walk 1: planted feet hold the ground in every direction and at 30, 60 and 144 Hz', async () => {
  await withRig((spawn) => {
    for (const [label, speed, heading, crouch] of [['walk', 1.65, 0], ['jog', 2.8, 0], ['run', 4.1, 0], ['back', 2.2, Math.PI], ['strafe left', 2.5, -Math.PI / 2], ['strafe right', 2.5, Math.PI / 2], ['diagonal', 3.5, Math.PI / 4], ['crouch-walk', 1.55, 0, true]]) {
      for (const hz of [30, 60, 144]) {
        const view = spawn(), dt = 1 / hz, p = player({ speed, crouch: !!crouch });
        let prev, planted = 0, slide = 0, sink = 0, steps = 0, frames = 0;
        const down = [true, true];
        for (let i = 0; i < hz * 5; i++) {
          p.x += Math.sin(heading) * speed * dt; p.z += Math.cos(heading) * speed * dt;
          view.operative.root.position.set(p.x, 0, p.z);
          applyOperativeAnimation(view, p, 10 + i * dt, dt);
          const now = soles(view);
          if (i > hz * 1.5) {
            frames++;
            now.forEach((foot, k) => {
              const low = Math.min(...foot.map((q) => q.y));
              sink = Math.max(sink, -low);
              if (low < 0.02 && !down[k]) steps++;
              down[k] = low < 0.02;
              foot.forEach((q, j) => { const o = prev[k][j]; if (q.y < 0.012 && o.y < 0.012) { planted++; slide += Math.hypot(q.x - o.x, q.z - o.z) / dt; } });
            });
          }
          prev = now;
        }
        const rate = steps / (frames * dt), mean = slide / Math.max(1, planted);
        assert.ok(mean < 0.08, `${label} at ${hz} Hz slides ${mean.toFixed(3)} m/s`);
        assert.ok(sink < 0.016, `${label} at ${hz} Hz sinks ${(sink * 100).toFixed(1)} cm`);
        assert.ok(rate > 2.4 && rate < 4.6, `${label} at ${hz} Hz takes ${rate.toFixed(1)} steps a second`);
      }
    }
  });
});

test('Walk 2: starts, stops, reversals and turns never snap a foot, and a stop ends squared up', () => {
  const feet = createOperativeFeet(), dt = 1 / 60;
  const at = { x: 0, z: 0, floorY: 0, feetYaw: 0, crouch: 0, time: 0 };
  let prev;
  const play = (seconds, speed, heading, turn = 0) => {
    for (let i = 0; i < seconds * 60; i++) {
      at.time += dt; at.feetYaw += turn * dt; at.x += Math.sin(heading) * speed * dt; at.z += Math.cos(heading) * speed * dt;
      stepOperativeFeet(feet, at);
      const now = feet.feet.map((f) => [f.x, f.z]);
      if (prev) now.forEach(([x, z], k) => { const v = Math.hypot(x - prev[k][0], z - prev[k][1]) / dt; assert.ok(v < 13, `foot moved ${v.toFixed(1)} m/s (speed ${speed}, heading ${heading.toFixed(1)})`); });
      prev = now;
      feet.feet.forEach((f) => { const a = operativeAnkle(f); assert.ok(Number.isFinite(a.x + a.y + a.z) && a.y > 0.05, 'ankle finite and above the sole'); });
    }
  };
  play(0.3, 0, 0); play(1, 4.1, 0); play(0.4, 0, 0); play(0.5, 4.1, Math.PI); play(0.5, 4.1, 0.3); play(0.4, 3, -Math.PI / 2); play(0.4, 3, Math.PI / 2); play(0.8, 0, 0, 2.2); play(1, 1.65, 1.2, 1.5); play(1.2, 0, 0);
  assert.equal(feet.moving, false);
  feet.feet.forEach((f) => assert.equal(f.swinging, false, 'both feet are down after a stop'));
  const gap = Math.hypot(feet.feet[0].x - feet.feet[1].x, feet.feet[0].z - feet.feet[1].z);
  assert.ok(gap > 0.18 && gap < 0.46, `standing feet are shoulder-width (${gap.toFixed(2)} m)`);
  const before = JSON.stringify(feet);
  stepOperativeFeet(feet, { ...at });
  assert.equal(JSON.stringify(feet), before, 'a paused clock moves nothing');
});

test('crouch strafes keep skinned boots on their own side through a direction reversal', async (t) => {
  await withRig((spawn) => {
    for (const landing of [false, true]) {
      const view = spawn(), dt = 1 / 60, p = player({ x: -.92, z: landing ? -2.28 : 0, speed: 1.55, crouch: true });
      if (landing) {
        const terrain = FONTESSA_TERRAIN_RUNTIME;
        view.stairsAt = at => terrain.onStairs(at);
        view.floorAt = (x, z) => terrain.groundHeight({ x, z });
        p.jumpY = p.groundY = terrain.groundHeight(p);
      }
      let narrowest = Infinity;
      for (let i = 0; i < 280; i++) {
        p.x += (i % 140 < 70 ? 1 : -1) * p.speed * dt;
        view.operative.root.position.set(p.x, p.jumpY, p.z);
        applyOperativeAnimation(view, p, 10 + dt * i, dt);
        const [left, right] = soles(view);
        const yaw = view.operative.feetYaw ?? 0;
        const gap = (right[1].x - left[1].x) * Math.cos(yaw) - (right[1].z - left[1].z) * Math.sin(yaw);
        if (i >= 30) narrowest = Math.min(narrowest, gap);
      }
      t.diagnostic(`${landing ? 'stair landing' : 'flat'} narrowest boot separation ${(narrowest * 1000).toFixed(1)} mm`);
      assert.ok(narrowest > .065, 'both boots have space in a crouched shuffle');
    }
  });
});

test('rigged walk, run and crouch negotiate real stair risers in both directions', async (t) => {
  await withRig((spawn) => {
    for (const [map, terrain, x, bottom, top] of [
      ['Fontessa', FONTESSA_TERRAIN_RUNTIME, 0, -6.6, -1.9],
      ['Spillway', SPILLWAY_TERRAIN_RUNTIME, -35, -21.5, -13.6],
    ]) for (const [label, speed, crouch] of [['walk', 1.6, false], ['run', 3.8, false], ['crouch', 1.45, true]]) {
      for (const direction of [1, -1]) {
        const view = spawn(), dt = 1 / 60;
        const p = player({ x, z: direction > 0 ? bottom : top, speed, crouch, yaw: direction < 0 ? Math.PI : 0 });
        view.stairsAt = at => terrain.onStairs(at);
        view.floorAt = (x, z) => terrain.groundHeight({ x, z });
        let priorBody, bodyStep = 0, solesBelow = 0, plants = 0, onTreads = 0;
        for (let i = 0; i < Math.ceil((top - bottom) / (speed * dt)); i++) {
          p.z += direction * speed * dt;
          p.groundY = p.jumpY = terrain.groundHeight(p);
          view.operative.root.position.set(p.x, p.jumpY, p.z);
          applyOperativeAnimation(view, p, 10 + i * dt, dt);
          const y = view.operative.root.position.y;
          if (i > 1 && terrain.onStairs(p)) {
            onTreads++;
            bodyStep = Math.max(bodyStep, Math.abs(y - priorBody));
            for (const points of soles(view)) {
              const lowest = Math.min(...points.map(point => point.y - terrain.groundHeight(point)));
              if (lowest < -.045) solesBelow++;
              if (Math.abs(lowest) < .032) plants++;
            }
          }
          priorBody = y;
        }
        const name = `${map} ${label} ${direction > 0 ? 'up' : 'down'}`;
        t.diagnostic(`${name}: peak body step ${(bodyStep * 1000).toFixed(1)} mm, ${solesBelow} low sole samples, ${plants}/${onTreads * 2} soles in contact`);
        assert.ok(onTreads > 20, `${name}: actual treads sampled`);
        assert.ok(bodyStep < .14, `${name}: body eases from one tread to the next`);
        assert.ok(plants > onTreads * .65, `${name}: drawn boots plant on the treads`);
        assert.ok(solesBelow < onTreads * .11, `${name}: the swing clears the risers`);
      }
    }
  });
});

test('Walk 3: feet land on the stair they are over, ignore ledges, and re-plant after a respawn', () => {
  const stair = (_x, z) => Math.floor(z / 0.3) * 0.17;
  const feet = createOperativeFeet(), dt = 1 / 60, at = { x: 0, z: 0.05, floorY: 0, feetYaw: 0, crouch: 0, time: 0, floorAt: stair };
  let checked = 0;
  for (let i = 0; i < 150; i++) {
    at.time += dt; at.z += 2.0 * dt; at.floorY = stair(0, at.z);
    stepOperativeFeet(feet, at);
    for (const f of feet.feet) if (!f.swinging && i > 20) { checked++; assert.ok(Math.abs(f.y - stair(f.x, f.z)) < 0.18, `foot stands on a tread (${f.y.toFixed(2)} over ${stair(f.x, f.z).toFixed(2)})`); }
  }
  assert.ok(checked > 80);
  const ledge = createOperativeFeet();
  stepOperativeFeet(ledge, { x: 0, z: 0, floorY: 1, feetYaw: 0, crouch: 0, time: 0, floorAt: () => -4 });
  for (const f of ledge.feet) assert.equal(f.y, 1, 'a drop is not a step');
  stepOperativeFeet(feet, { ...at, x: 40, z: -30, floorY: 2, floorAt: () => 2, time: at.time + dt });
  for (const f of feet.feet) assert.ok(Math.hypot(f.x - 40, f.z + 30) < 0.4 && f.y === 2, 'feet follow a respawn at once');
});

test('Walk 4: step length and time on the ground follow speed, and running leaves the ground', () => {
  let last = 0;
  for (const speed of [0.8, 1.65, 2.8, 4.1]) {
    const p = operativeGaitParams(speed, 0, 1, 0);
    assert.ok(p.stride > last, 'stride lengthens with speed');
    last = p.stride;
  }
  assert.ok(operativeGaitParams(1.65, 0, 1, 0).duty > 0.55, 'a walk always has a foot down');
  assert.ok(operativeGaitParams(4.1, 0, 1, 0).duty < 0.38, 'a run has flight');
  assert.ok(operativeGaitParams(1.55, 1, 1, 0).lift < operativeGaitParams(1.65, 0, 1, 0).lift, 'a crouch walk keeps its feet low');
});

const motionInput = (over = {}) => ({ dt: 1 / 60, time: 0, x: 0, z: 0, yaw: 0, pitch: 0, speed: 0, jumpY: 0, groundY: 0, crouch: false, scoped: 0, sinceShot: 99, busy: false, ...over });
/** Peak-to-peak viewmodel travel in centimetres. */
function bob(over, hz = 60) {
  const s = createViewmodelMotion(), seen = { right: [], up: [], roll: [] };
  for (let i = 0; i < hz * 4; i++) {
    const time = i / hz, m = stepViewmodelMotion(s, motionInput({ ...over, dt: 1 / hz, time, z: (over.speed ?? 0) * time }));
    if (i > hz * 1.5) for (const k of Object.keys(seen)) seen[k].push(m[k]);
  }
  return Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, (Math.max(...v) - Math.min(...v)) * 100]));
}

// The owner asked for a strong bob (2026-11-29), then found it overdramatic and had it cut to about 40% (2026-11-30).
test('Viewmodel 1: the bob is gentle, grows with speed, and steadies for scopes and shots', () => {
  const still = bob({}), walk = bob({ speed: 1.65 }), run = bob({ speed: 4.1 });
  assert.ok(run.right > 1.2 && run.right < 2.2 && run.up > 0.8 && run.up < 1.6, `run bob ${run.right.toFixed(1)} x ${run.up.toFixed(1)} cm`);
  assert.ok(walk.right > 0.7 && walk.right < 1.3 && walk.right < run.right, `walk bob ${walk.right.toFixed(1)} cm`);
  assert.ok(still.right < 0.4 && still.up < 0.5, 'standing only breathes');
  const scoped = bob({ speed: 1.65, scoped: 1 }), firing = bob({ speed: 1.65, sinceShot: 0.1 });
  assert.ok(scoped.right < walk.right * 0.2, 'a scope is steady');
  assert.ok(firing.right < walk.right * 0.45, 'firing steadies the arms');
  for (const hz of [30, 144]) { const other = bob({ speed: 4.1 }, hz); assert.ok(Math.abs(other.right - run.right) < run.right * 0.08 && Math.abs(other.up - run.up) < run.up * 0.12, `same bob at ${hz} Hz`); }
});

test('Viewmodel 2: it lags a turn, leans with a strafe, dips on landing and always comes back', () => {
  const s = createViewmodelMotion();
  let t = 0, yaw = 0, m;
  const go = (n, over = {}, spin = 0) => { for (let i = 0; i < n; i++) { t += 1 / 60; yaw += spin / 60; m = stepViewmodelMotion(s, motionInput({ time: t, yaw, ...over })); } return m; };
  go(2);
  assert.ok(go(12, {}, 4).yaw < -0.01, 'turning right, the weapon trails left');
  assert.ok(Math.abs(go(60).yaw) < 0.002, 'and catches up');
  // Jump and land
  for (let i = 0; i < 24; i++) go(1, { jumpY: 0.6 * Math.sin((i / 24) * Math.PI) + 0.07 });
  let low = 0;
  for (let i = 0; i < 18; i++) low = Math.min(low, go(1).up);
  assert.ok(low < -0.007 && low > -0.020, `landing dips the weapon (${(low * 100).toFixed(1)} cm)`);
  assert.ok(Math.abs(go(70).up) < 0.003, 'and it settles');
  const side = createViewmodelMotion();
  let lean;
  for (let i = 0; i < 40; i++) lean = stepViewmodelMotion(side, motionInput({ time: i / 60, x: i * 2.5 / 60, speed: 2.5, stridePhase: 0.25 }));
  assert.ok(lean.roll > 0.009 && lean.roll < 0.03, 'a strafe leans the weapon');
});

test('Viewmodel 3: the dip lands with the operative\'s own footfall', () => {
  const feet = createOperativeFeet(), s = createViewmodelMotion(), samples = [];
  let wasDown = [true, true];
  for (let i = 0; i < 300; i++) {
    const time = i / 60, z = 4.1 * time;
    stepOperativeFeet(feet, { x: 0, z, floorY: 0, feetYaw: 0, crouch: 0, time });
    const m = stepViewmodelMotion(s, motionInput({ time, z, speed: 4.1, stridePhase: feet.phase }));
    const down = feet.feet.map((f) => !f.swinging);
    samples.push({ up: m.up, strike: down.some((d, k) => d && !wasDown[k]) });
    wasDown = down;
  }
  let matched = 0, strikes = 0;
  for (let i = 120; i < 285; i++) if (samples[i].strike) {
    strikes++;
    const near = samples.slice(i - 8, i + 12), low = near.indexOf(near.reduce((a, b) => (b.up < a.up ? b : a)));
    if (Math.abs(low - 8) <= 4) matched++;
  }
  assert.ok(strikes >= 8 && matched / strikes > 0.9, `${matched}/${strikes} footfalls carry the dip`);
});

const facing = (mesh) => {
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind), nrm = mesh.getVerticesData(VertexBuffer.NormalKind), idx = mesh.getIndices();
  let against = 0, total = 0;
  const at = (a, i) => new Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [at(pos, idx[t]), at(pos, idx[t + 1]), at(pos, idx[t + 2])];
    const face = Vector3.Cross(a.subtract(b), c.subtract(b)), size = face.length();
    total += size;
    if (Vector3.Dot(face, at(nrm, idx[t]).add(at(nrm, idx[t + 1])).add(at(nrm, idx[t + 2]))) < 0) against += size;
  }
  return total ? against / total : 0;
};

test('Viewmodel 4: sculpted pieces are closed and face outward', () => {
  const f = fixture();
  try {
    const shapes = {
      box: new Sculpt().box([0, 0, 0], [0.1, 0.2, 0.3], { bevel: 0.02, rot: [0.3, 0.2, 0.1] }),
      plate: new Sculpt().plate([[0, 0], [0.1, 0], [0.1, 0.02], [0.05, 0.02], [0.05, 0.08], [0, 0.08]], 0.03),
      lathe: new Sculpt().lathe([0, 0, 0], [1, 0.2, 0], [[0.02, 0], [0.04, 0.02], [0.02, 0.05]]),
      tube: new Sculpt().tube([[0, 0, 0], [0.1, 0.02, 0], [0.16, 0.1, 0.05]], [0.02, 0.018, 0.01]),
    };
    for (const [name, sculpt] of Object.entries(shapes)) {
      const mesh = sculpt.build(name, f.scene, f.getMat('#808080')), pos = mesh.getVerticesData(VertexBuffer.PositionKind), idx = mesh.getIndices();
      assert.equal(mesh.isVerticesDataPresent(VertexBuffer.ColorKind), false, 'an untinted piece stays batchable');
      assert.ok(facing(mesh) < 1e-6, `${name} faces outward`);
      const key = (i) => `${Math.round(pos[i * 3] * 4e4)},${Math.round(pos[i * 3 + 1] * 4e4)},${Math.round(pos[i * 3 + 2] * 4e4)}`, edges = new Map();
      for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = key(idx[t + k]), b = key(idx[t + (k + 1) % 3]); edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) ?? 0) + 1); }
      for (const [edge, n] of edges) { const [a, b] = edge.split('|'); assert.equal(edges.get(`${b}|${a}`) ?? 0, n, `${name} edge is shared`); }
      // Outward means away from the middle, not merely consistent.
      let cx = 0, cy = 0, cz = 0; const n = pos.length / 3;
      for (let i = 0; i < n; i++) { cx += pos[i * 3] / n; cy += pos[i * 3 + 1] / n; cz += pos[i * 3 + 2] / n; }
      const nrm = mesh.getVerticesData(VertexBuffer.NormalKind);
      let out = 0;
      for (let i = 0; i < n; i++) if (nrm[i * 3] * (pos[i * 3] - cx) + nrm[i * 3 + 1] * (pos[i * 3 + 1] - cy) + nrm[i * 3 + 2] * (pos[i * 3 + 2] - cz) > 0) out++;
      assert.ok(out / n > 0.75, `${name} normals point away from its middle`);
    }
  } finally { f.dispose(); }
});

test('Viewmodel 5: every weapon is held by connected arms with real hands, within budget', () => {
  const f = fixture();
  try {
    const points = (meshes) => meshes.flatMap((m) => {
      m.computeWorldMatrix(true);
      const pos = m.getVerticesData(VertexBuffer.PositionKind) ?? [], w = m.getWorldMatrix(), out = [];
      for (let i = 0; i < pos.length; i += 3) out.push(Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), w));
      return out;
    });
    const nearest = (a, b) => a.reduce((best, p) => Math.min(best, b.reduce((m, q) => Math.min(m, Vector3.DistanceSquared(p, q)), Infinity)), Infinity) ** 0.5;
    for (const weapon of [...WEAPONS, 'flash', 'smoke', 'he', 'incendiary']) {
      const vm = createViewmodelMesh(weapon, 'blue', `fp-${weapon}`, f.scene, f.getMat, false);
      const meshes = vm.getChildMeshes(), gun = meshes.filter((m) => m.name.startsWith(`fp-${weapon}-gun`));
      for (const m of meshes) if (m.name.startsWith(`fp-${weapon}-r-`) || m.name.startsWith(`fp-${weapon}-l-`)) assert.ok(facing(m) < 0.02, `${m.name} faces outward`);
      for (const side of ['r', 'l']) {
        const part = (name) => meshes.find((m) => m.name === `fp-${weapon}-${side}-${name}`);
        for (const name of ['palm', 'fingers', 'digit-0', 'digit-1', 'thumb', 'knuckle', 'seams', 'forearm']) assert.ok(part(name), `${weapon} ${side} has ${name}`);
        const palm = points([part('palm')]), forearm = points([part('forearm')]);
        assert.ok(nearest(palm, forearm) < 0.014, `${weapon} ${side} forearm meets the hand`);
        const free = side === 'l' && (weapon === 'knife' || ['flash', 'smoke', 'he', 'incendiary'].includes(weapon));
        if (!free) assert.ok(nearest(points([part('palm'), part('digit-1'), part('fingers')]), points(gun)) < 0.02, `${weapon} ${side} hand touches the weapon`);
      }
      const drawn = meshes.filter((m) => m.getTotalVertices() > 0), reload = drawn.filter((m) => m.name.includes('-reload-'));
      assert.ok(drawn.length - reload.length <= 50, `${weapon} draws ${drawn.length - reload.length} pieces`);
      assert.ok(drawn.reduce((s, m) => s + m.getTotalVertices(), 0) < 20000, `${weapon} viewmodel vertices`);
      assert.ok(meshes.every((m) => m.renderingGroupId === 1), 'arms draw in the foreground group');
    }
  } finally { f.dispose(); }
});

test('Viewmodel 6: loading operatives on a many-lamp map leaves weapon materials compilable', async () => {
  const f = fixture(), lib = new OperativeRigLibrary(f.scene);
  try {
    for (let i = 0; i < 11; i++) new PointLight(`lamp-${i}`, new Vector3(i, 2, 0), f.scene);
    const gun = f.getMat('#8a9199'), special = new StandardMaterial('special', f.scene);
    special.maxSimultaneousLights = 6;
    // Both models load at once, as they do in a match, with a material made in between.
    const loads = ['ct', 't'].map((force) => lib.loadFromBuffer(force, readFileSync(resolve(MODELS_DIR, `${force}-operative.glb`))));
    const late = f.getMat('#23292e');
    const containers = await Promise.all(loads);
    assert.equal(gun.maxSimultaneousLights, 4, 'an existing weapon material keeps its light limit');
    assert.equal(late.maxSimultaneousLights, 4, 'so does one made during the load');
    assert.equal(special.maxSimultaneousLights, 6, 'a deliberate limit is kept');
    for (const c of containers) for (const m of c.materials) assert.ok(m.maxSimultaneousLights <= 4, `${m.name} stays within the limit`);
  } finally { lib.dispose(); f.dispose(); }
});

test('Weapons: modelled detail costs the carried gun no extra draw calls', () => {
  const f = fixture(), tints = new LiveTintMaterials(f.scene, 'walk-test');
  try {
    for (const weapon of WEAPONS) {
      const root = create3DWeaponMesh(weapon, `carried-${weapon}`, f.scene, f.getMat, true), slide = root.metadata?.slide;
      compactLiveRig(root, tints, (m) => m === slide);
      const drawn = root.getChildMeshes().filter((m) => m.isEnabled() && m.getTotalVertices() > 0);
      assert.ok(drawn.length <= 4, `${weapon} draws ${drawn.length}`);
      assert.ok(drawn.reduce((s, m) => s + m.getTotalVertices(), 0) < 7500, `${weapon} vertices`);
      for (const m of drawn) assert.ok(facing(m) < 0.02, `${weapon} ${m.name} faces outward`);
      if (Object.hasOwn(WEAPON_GRIP_PROFILES[weapon], 'pistol') && weapon !== 'tec9') assert.ok(slide?.isVerticesDataPresent(VertexBuffer.ColorKind), `${weapon} slide carries its own detail`);
    }
  } finally { f.dispose(); }
});
