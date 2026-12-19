import assert from 'node:assert/strict';
import test from 'node:test';
import { NullEngine, Scene, StandardMaterial, Vector3, VertexBuffer } from '@babylonjs/core';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { liveActorHeadY } from './fps/fpsLiveBallistics.ts';
import { FONTESSA_MAP_RUNTIME as map } from './fps/fpsLiveMap.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { castPlayerShadow } from './fps/fpsLiveSimulationCore.ts';
import { applyOperativeAnimation, create3DWeaponMesh, createTacticalOperativeMesh, createViewmodelMesh } from './fps/fpsLiveViewer.ts';
import { LIVE_WEAPONS } from './fps/fpsLiveWeapons.ts';
import { liveFiringPose, liveViewmodelKick, previewFiringShots } from './fps/fpsOperativeMotion.ts';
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
    const weapons = Object.keys(LIVE_WEAPONS);
    assert.equal(new Set(weapons.map(w => JSON.stringify(liveViewmodelKick(w)))).size, weapons.length);
    for (const weapon of weapons) {
      const gun = create3DWeaponMesh(weapon, weapon + '-burst-gun', scene, material, true);
      const actor = { operative, force: 't', gunNode: gun, gunWeapon: weapon };
      const fp = createViewmodelMesh(weapon, 'red', weapon + '-burst-fp', scene, material, true);
      const sway = { right: 0, up: 0, forward: 0, pitch: 0, yaw: 0, roll: 0 };
      const shots = [1, 1.096, 1.192].map((time, id) => ({ time, id, actorId: player.id, weapon }));
      const grab = (root) => {
        root.computeWorldMatrix(true);
        const mesh = root.getChildMeshes().find(item => item.getTotalVertices() > 0 && item.isEnabled());
        mesh.computeWorldMatrix(true);
        const vertices = mesh.getVerticesData(VertexBuffer.PositionKind);
        return Vector3.TransformCoordinates(Vector3.FromArray(vertices), mesh.getWorldMatrix());
      };
      const sample = (time, history = shots) => {
        const lastShot = history.filter(shot => shot.time <= time).at(-1)?.time ?? -100;
        const state = { ...player, weapon, equipped: weapon, lastShot };
        poseViewmodel(fp, { player: state, time, view: { show: weapon, pose: SWITCH_HELD, switching: false, empty: false },
          sway, pinAt: -100, shots: history });
        applyOperativeAnimation(actor, state, time, 0, undefined, history);
        return [grab(fp.metadata.weaponRoot), grab(gun)];
      };
      const preview = previewFiringShots({ ...player, weapon, equipped: weapon }, 1, 1.028);
      const fired = sample(1.028, preview), idle = sample(1.028, []);
      const recovered = sample(2.1, preview), rested = sample(2.1, []);
      for (let view = 0; view < 2; view++) {
        assert.ok(Vector3.Distance(fired[view], idle[view]) > .003, weapon + ' kicks in view ' + view);
        assert.ok(Vector3.Distance(recovered[view], rested[view]) < 1e-5, weapon + ' settles in view ' + view);
      }
      if (weapon !== 'ak47') continue;
      const turn = index => sample(1.028, [{ ...shots[0], sprayIndex: index }]);
      const left = turn(10), right = turn(17);
      for (let view = 0; view < 2; view++) {
        assert.ok(Vector3.Distance(left[view], right[view]) > .001, 'pattern direction reaches drawn weapon in view ' + view);
      }
      const before = sample(1.096 - .0001), after = sample(1.096 + .0001);
      const noShots = sample(1.096, []);
      const future = sample(.999), quiet = sample(.999, []);
      for (let view = 0; view < 2; view++) {
        assert.ok(Vector3.Distance(before[view], after[view]) < .002, `continuous motion in view ${view}`);
        assert.ok(Vector3.Distance(after[view], noShots[view]) > .003, `previous shot still contributes in view ${view}`);
        assert.ok(Vector3.Distance(future[view], quiet[view]) < 1e-6, `no pose before the shot in view ${view}`);
      }
    }
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

test('weapon kick precedes lift, follows the spray and is independent of the round clock', () => {
  const pose = (weapon, age, sprayIndex = 0, at = 1) => {
    const p = { id: 's', equipped: weapon, lastShot: at };
    return liveFiringPose(p, at + age, liveViewmodelKick(weapon), [{ actorId: p.id, weapon, time: at, sprayIndex }]);
  };
  const peak = (weapon, field) => {
    const values = Array.from({ length: 50 }, (_, i) => pose(weapon, i / 1000)[field]);
    return values.indexOf(Math.max(...values));
  };
  for (const weapon of Object.keys(LIVE_WEAPONS)) {
    assert.ok(peak(weapon, 'forward') < peak(weapon, 'lift'), weapon);
    for (const value of Object.values(pose(weapon, .171))) assert.equal(value, 0);
    const a = pose(weapon, .028, 10), b = pose(weapon, .028, 10, 2);
    for (const key of Object.keys(a)) assert.ok(Math.abs(a[key] - b[key]) < 1e-9, weapon);
  }
  assert.ok(peak('mp9', 'forward') < peak('ak47', 'forward'));
  assert.ok(peak('ak47', 'forward') < peak('deagle', 'forward'));
  assert.ok(pose('ak47', .028, 10).lateral < -.25);
  assert.ok(pose('ak47', .028, 17).lateral > .5);
  assert.ok(pose('ak47', .028, 10).lift > pose('ak47', .028).lift);
});

test('Shoot preview reproduces overlapping shots when stepping backward and bounds a full magazine', () => {
  for (const weapon of Object.keys(LIVE_WEAPONS)) {
    const p = { id: 's', equipped: weapon, weapon };
    const { interval, magazine } = LIVE_WEAPONS[weapon];
    const kick = liveViewmodelKick(weapon);
    assert.deepEqual(previewFiringShots(p, 1, .99), []);
    for (let i = magazine; i >= 0; i--) {
      const time = 1 + i * interval + .025;
      const history = previewFiringShots(p, 1, time);
      assert.equal(history.at(-1).sprayIndex, i % magazine);
      if (i && interval < .14) assert.ok(history.length >= 2, weapon);
      const pose = liveFiringPose(p, time, kick, history);
      assert.ok(pose.forward > .5 && pose.forward <= 1.45 && pose.lift <= 1.45, weapon);
      const braced = liveFiringPose({ ...p, crouch: true }, time, kick, history);
      assert.ok(braced.forward < pose.forward);
    }
  }
});

test('handling follows reload progress and cancellation on every firearm', () => {
  const sim = match();
  Object.assign(sim, { phase: 'live', time: 20, remaining: 90, roundLiveAt: 10 });
  sim.pendingBuys.clear();
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity, nextShot: Infinity });
  const p = sim.actors[0], enemy = sim.actors.find(a => a.team !== p.team);
  enemy.hp = 100;
  const phases = () => sim.drainAudioCues().filter(c => c.kind === 'handling' && c.weapon === p.weapon).map(c => c.phase);
  for (const weapon of Object.keys(LIVE_WEAPONS)) {
    Object.assign(p, { hp: 100, weapon, equipped: weapon, ammo: 0, reserve: 100, reload: 0, weaponReady: .01 });
    sim.drainAudioCues();
    sim.advanceDraw(p, .04);
    sim.advanceDraw(p, .04);
    assert.deepEqual(phases(), ['draw']);
    sim.beginReload(p);
    assert.ok(sim.drainAudioCues().some(c => c.kind === 'reload' && c.weapon === weapon));
    for (const at of weapon === 'nova' ? [.221, .455, .688, .925] : [.775, .925]) {
      p.reload = p.reloadDuration * (1 - at) + .03;
      sim.step();
      const expected = at > .9 ? 'rack' : weapon === 'nova' ? 'feed' : 'seat';
      assert.deepEqual(phases(), [expected], weapon + ' at ' + at);
    }
    sim.cancelReload(p);
    sim.beginReload(p);
    p.reload = .09 * p.reloadDuration;
    sim.cancelReload(p);
    sim.step();
    assert.deepEqual(phases(), [], 'a cancelled reload cannot rack');
  }
});

test('wall cue and mark use the same traced face across Fontessa', () => {
  const sim = match(), p = sim.actors[0];
  for (const other of sim.actors) if (other !== p) other.hp = 0;
  for (const point of [...corners.map(c => at(c.caster)), { x: 9, z: 16, level: 'canal' }]) {
    Object.assign(p, point);
    const y = map.terrain.groundHeight(point) + 1.5;
    let walls = 0;
    for (let i = 0; i < 12; i++) {
      sim.drainAudioCues();
      sim.traceShot(p, i * Math.PI / 6, 0, y, 'ak47');
      const shot = sim.shots.at(-1);
      const cues = sim.drainAudioCues().filter(c => c.kind === 'wallImpact');
      if (!shot.wallHit) { assert.equal(cues.length, 0); continue; }
      walls++;
      const { normal, surface } = shot.wallHit;
      assert.ok(Math.abs(Math.hypot(normal.x, normal.y, normal.z) - 1) < 1e-6);
      assert.ok((shot.to.x - p.x) * normal.x + (shot.to.z - p.z) * normal.z <= .0001);
      assert.deepEqual(cues, [{ kind: 'wallImpact', ...shot.to, y: shot.toY, surface }]);
    }
    assert.ok(walls > 0);
  }
});
