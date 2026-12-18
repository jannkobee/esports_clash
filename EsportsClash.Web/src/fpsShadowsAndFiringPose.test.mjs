import assert from 'node:assert/strict';
import test from 'node:test';
import { NullEngine, Scene, StandardMaterial, Vector3, VertexBuffer } from '@babylonjs/core';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { liveActorHeadY } from './fps/fpsLiveBallistics.ts';
import { FONTESSA_MAP_RUNTIME as map } from './fps/fpsLiveMap.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { castPlayerShadow } from './fps/fpsLiveSimulationCore.ts';
import { applyOperativeAnimation, create3DWeaponMesh, createTacticalOperativeMesh, createViewmodelMesh } from './fps/fpsLiveViewer.ts';
import { poseViewmodel } from './fps/fpsViewmodelPose.ts';
import { SWITCH_HELD } from './fps/fpsViewmodelSwitch.ts';

const corners = [
  { caster: [-26, 18], eye: [-23.85, 14.72], name: 'A Heaven' },
  { caster: [20.2, 16], eye: [23.21, 17.08], name: 'Bakery market arch' },
  { caster: [-18, -4], eye: [-18.68, -8.45], name: 'Garden bridge' },
];

const at = ([x, z]) => ({ x, z, level: 'street' });
const heading = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

function match() {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `shadow-${i}`, name: `Player ${i}`,
    stats: { rifling: 70, sniping: 70, positioning: 70, entry: 70, utility: 70, shotcalling: 70 },
  }));
  const blue = cards.slice(0, 5), red = cards.slice(5);
  return new FpsLiveSimulation(blue, red, 101, createFpsIdentityContext(blue, red), { mapId: 'fontessa' });
}

test('A visible shadow draws attention at Fontessa corners without identifying or targeting its caster', () => {
  const sim = match();
  const observer = sim.actors[0], caster = sim.actors.find(actor => actor.team !== observer.team);
  for (const actor of sim.actors) if (actor !== observer && actor !== caster) actor.hp = 0;
  Object.assign(sim, { phase: 'live', time: 30 });
  for (const corner of corners) {
    const from = at(corner.eye), to = at(corner.caster);
    Object.assign(observer, from, { jumpY: map.terrain.groundHeight(from), pitch: 0, crouch: false, aimFocus: undefined });
    Object.assign(caster, to, { jumpY: map.terrain.groundHeight(to), yaw: 0, crouch: false });
    const patch = castPlayerShadow(map, [], { ...to, y: liveActorHeadY(caster) });
    assert.ok(patch, corner.name);
    const bearing = heading(observer, patch);
    observer.yaw = bearing + .32;
    assert.equal(sim.visiblePoint(observer, caster, false), undefined, corner.name);
    sim.perceive(observer);
    assert.deepEqual(observer.noticedEnemies, [], corner.name);
    assert.equal(observer.target, undefined);
    assert.ok(sim.shadowObservations.get(observer), corner.name);
    sim.preAim(observer, true);
    assert.ok(Math.abs(observer.yaw - bearing) < .32, corner.name);
    assert.equal(observer.target, undefined);
    observer.blinded = 1;
    sim.perceive(observer);
    assert.equal(sim.shadowObservations.get(observer), undefined);
    observer.blinded = 0;
    observer.yaw = bearing + Math.PI;
    sim.perceive(observer);
    assert.equal(sim.shadowObservations.get(observer), undefined);
    observer.yaw = bearing;
    sim.smokes = [{ ...patch, y: patch.y + .3, id: 1, radius: 4, startedAt: 29, expires: 45 }];
    sim.perceive(observer);
    assert.equal(sim.shadowObservations.get(observer), undefined);
    sim.smokes = [];
  }
});

test('The floor patch moves with stance and height, and an intact panel can cut off sunlight', () => {
  const caster = at(corners[0].caster);
  const sample = { ...caster, y: map.terrain.groundHeight(caster) + 1.54 };
  const standing = castPlayerShadow(map, [], sample);
  const crouching = castPlayerShadow(map, [], { ...sample, y: sample.y - .37 });
  const jumping = castPlayerShadow(map, [], { ...sample, y: sample.y + .3 });
  assert.ok(standing && crouching && jumping);
  assert.ok(jumping.x < standing.x && standing.x < crouching.x);
  const solid = { id: 'shadow-panel-fixture', minX: sample.x + .16, maxX: sample.x + .5,
    minZ: sample.z - .2, maxZ: sample.z + .6, baseY: sample.y + .2, height: sample.y + 1.2 };
  const panel = { spec: { solid }, broken: false };
  assert.equal(castPlayerShadow(map, [panel], sample), undefined);
  panel.broken = true;
  assert.deepEqual(castPlayerShadow(map, [panel], sample), standing);
});

test('Fontessa resolves an elevated bridge surface and rejects covered interiors', () => {
  const bridge = { x: 0, z: 4, level: 'street' };
  const y = map.terrain.groundHeight(bridge) + 1.54;
  const patch = castPlayerShadow(map, [], { ...bridge, y });
  assert.ok(patch);
  assert.ok(patch.y > map.terrain.groundHeight(bridge) + .15, 'the ray lands on the raised bridge deck');
  assert.equal(patch.y, map.terrain.groundHeight(patch) + .025);

  for (const point of [{ x: -27.7, z: 30.8, level: 'street' }, { x: 9, z: 16, level: 'canal' }]) {
    assert.ok(map.terrain.levelAllowed(point));
    assert.equal(castPlayerShadow(map, [], { ...point, y: map.terrain.groundHeight(point) + 1.54 }), undefined);
  }
});

test('The posed first- and third-person gun retains recoil across the next round of a burst', () => {
  const engine = new NullEngine(), scene = new Scene(engine), materials = new Map();
  const material = (key) => {
    if (!materials.has(key)) materials.set(key, new StandardMaterial(key, scene));
    return materials.get(key);
  };
  try {
    const player = { ...match().snapshot().players[0], id: 'shooter', weapon: 'ak47', equipped: 'ak47',
      weaponReady: 0, lastShot: -100, lastSwing: -100, recoilYaw: 0, recoilPitch: 0, speed: 0,
      x: 0, z: 0, pitch: 0, yaw: 0, jumpY: 0, groundY: 0, ammo: 20 };
    const operative = createTacticalOperativeMesh('t', 'burst-op', scene, material);
    const gun = create3DWeaponMesh('ak47', 'burst-gun', scene, material, true);
    const actor = { operative, force: 't', gunNode: gun, gunWeapon: 'ak47' };
    const fp = createViewmodelMesh('ak47', 'red', 'burst-fp', scene, material, true);
    const sway = { right: 0, up: 0, forward: 0, pitch: 0, yaw: 0, roll: 0 };
    const shots = [1, 1.096, 1.192].map((time, id) => ({ time, id, actorId: player.id, weapon: 'ak47' }));
    const grab = (root) => {
      root.computeWorldMatrix(true);
      const mesh = root.getChildMeshes().find(item => item.getTotalVertices() > 0 && item.isEnabled());
      mesh.computeWorldMatrix(true);
      const vertices = mesh.getVerticesData(VertexBuffer.PositionKind);
      return Vector3.TransformCoordinates(Vector3.FromArray(vertices), mesh.getWorldMatrix());
    };
    const sample = (time, history = shots) => {
      const lastShot = history.filter(shot => shot.time <= time).at(-1)?.time ?? -100;
      const state = { ...player, lastShot };
      poseViewmodel(fp, { player: state, time, view: { show: 'ak47', pose: SWITCH_HELD, switching: false, empty: false },
        sway, pinAt: -100, shots: history });
      applyOperativeAnimation(actor, state, time, 0, undefined, history);
      return [grab(fp.metadata.weaponRoot), grab(gun)];
    };
    const before = sample(1.096 - .0001), after = sample(1.096 + .0001);
    const noShots = sample(1.096, []);
    const future = sample(.999), quiet = sample(.999, []);
    for (let view = 0; view < 2; view++) {
      assert.ok(Vector3.Distance(before[view], after[view]) < .002, `continuous motion in view ${view}`);
      assert.ok(Vector3.Distance(after[view], noShots[view]) > .003, `previous shot still contributes in view ${view}`);
      assert.ok(Vector3.Distance(future[view], quiet[view]) < 1e-6, `no pose before the shot in view ${view}`);
    }
  } finally {
    scene.dispose();
    engine.dispose();
  }
});
