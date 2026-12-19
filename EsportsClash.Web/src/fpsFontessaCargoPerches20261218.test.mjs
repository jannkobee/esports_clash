import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation, LIVE_FPS_STEP } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { shortestPerchApproach } from './fps/fpsLiveSimulationCore.ts';

test('perch approach selection ignores disconnected or longer routes', () => {
  const from = { x: 0, z: 0 };
  const blocked = { x: 1, z: 0 };
  const detour = { x: 2, z: 0 };
  const open = { x: 3, z: 0 };
  const routes = new Map([[blocked, Infinity], [detour, 20], [open, 3]]);
  const map = { pathLength: (_, to) => routes.get(to) };
  assert.deepEqual(shortestPerchApproach(map, from, [blocked, detour, open]), { point: open, metres: 3 });
  assert.equal(shortestPerchApproach(map, from, [blocked]), undefined);
});

test('bots can land on the lowered cargo and resume walking after descending', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: 'cargo-' + i, name: 'Player ' + i,
    stats: { rifling: 78, sniping: 78, entry: 78, utility: 78, positioning: 78, shotcalling: 78 },
  }));
  const blue = cards.slice(0, 5), red = cards.slice(5);
  for (const [seed, id] of [[101, 'a-crate-east-site'], [202, 'a-crate-arcade-delivery']]) {
    const sim = new FpsLiveSimulation(blue, red, seed, createFpsIdentityContext(blue, red), { mapId: 'fontessa' });
    const perch = sim.map.jumpablePerches.find(p => p.id === id);
    assert.ok(perch, id + ' was not discovered');
    const actor = sim.actors.find(p => !p.bomb);
    sim.phase = 'live';
    sim.time = 30;
    sim.roundLiveAt = 0;
    const approach = perch.approaches[0];
    const watch = sim.map.navNodes.find(point =>
      Math.hypot(point.x - perch.top.x, point.z - perch.top.z) > 3
      && sim.perchOpensWatch(actor, perch, approach, point, [actor]));
    assert.ok(watch);
    Object.assign(actor, approach, { level: approach.level, jumpY: sim.map.terrain.groundHeight(approach),
      jump: false, landRecoveryUntil: 0, goal: approach, path: [], perchGoal: { ...perch, watch, ground: approach, gain: .4 } });
    const tick = () => {
      sim.time += LIVE_FPS_STEP;
      sim.advanceElevation(actor, LIVE_FPS_STEP);
      sim.move(actor, LIVE_FPS_STEP);
    };
    for (let frame = 0; frame < 60; frame++) tick();
    assert.equal(actor.jump, false, id + ' did not finish landing');
    assert.ok(Math.abs(actor.jumpY - perch.height) < .01, id + ' ended at ' + actor.jumpY);
    assert.ok(Math.hypot(actor.x - perch.top.x, actor.z - perch.top.z) < .45, id + ' missed its landing');
    actor.perchGoal = undefined;
    actor.goal = approach;
    actor.path = [approach];
    for (let frame = 0; frame < 60; frame++) tick();
    assert.ok(Math.abs(actor.jumpY - sim.map.terrain.groundHeight(approach)) < .01, id + ' did not descend');
  }
});

test('drawn cargo decks match landing height and the Town Hall chest stays clear', async () => {
  const { NullEngine, Scene, MeshBuilder } = await import('@babylonjs/core');
  const { FONTESSA_A_CRATES } = await import('./fps/fpsFontessaExpansion.ts');
  const { buildFontessaMidScenery } = await import('./fps/fpsFontessaMidScenery.ts');
  const engine = new NullEngine();
  const scene = new Scene(engine);
  try {
    buildFontessaMidScenery(scene, {
      box(name, x, y, z, width, height, depth) {
        const mesh = MeshBuilder.CreateBox(name, { width, height, depth }, scene);
        mesh.position.set(x, y, z);
        return mesh;
      },
      detail: mesh => mesh,
    });
    for (const [id, suffix] of [['a-crate-east-site', 'olive-tarp'], ['a-crate-town-hall-low', 'oak-bench-top']]) {
      const deck = scene.getMeshByName(id + '-' + suffix);
      assert.ok(deck);
      deck.computeWorldMatrix(true);
      const height = FONTESSA_A_CRATES.find(crate => crate.id === id).height;
      assert.ok(Math.abs(deck.getBoundingInfo().boundingBox.maximumWorld.y - height) < .001);
      for (const mesh of scene.meshes.filter(mesh => mesh.name.startsWith(id + '-'))) {
        mesh.computeWorldMatrix(true);
        assert.ok(mesh.getBoundingInfo().boundingBox.maximumWorld.y <= height + .02, mesh.name + ' crosses the landing surface');
      }
    }
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

test('upper window trim fits a short façade', async () => {
  const { NullEngine, Scene, MeshBuilder, StandardMaterial } = await import('@babylonjs/core');
  const { buildVillageArchitecture } = await import('./fps/fpsVillageArchitecture.ts');
  const engine = new NullEngine();
  const scene = new Scene(engine);
  try {
    const material = new StandardMaterial('fixture', scene);
    const wall = { id: 'b-screen', minX: 0, maxX: 7.4, minZ: 0, maxZ: 7.4, height: 6.35 };
    buildVillageArchitecture(scene, {
      box(name, x, y, z, width, height, depth) {
        const mesh = MeshBuilder.CreateBox(name, { width, height, depth }, scene);
        mesh.position.set(x, y, z);
        return mesh;
      },
      detail: mesh => mesh,
    }, () => material, undefined, true, [wall]);
    const trim = scene.meshes.filter(mesh => /^b-screen-(?:side-)?-?1-(?:3\.5|5\.75)-.+(?:window-|shutter-)/.test(mesh.name));
    assert.ok(trim.some(mesh => mesh.name.endsWith('-window-lintel')));
    for (const mesh of trim) {
      mesh.computeWorldMatrix(true);
      const bounds = mesh.getBoundingInfo().boundingBox;
      assert.ok(bounds.maximumWorld.y < wall.height, mesh.name + ' above the eave');
      if (bounds.centerWorld.x < wall.minX || bounds.centerWorld.x > wall.maxX) {
        assert.ok(bounds.minimumWorld.z >= wall.minZ && bounds.maximumWorld.z <= wall.maxZ, mesh.name + ' beyond facade');
      } else {
        assert.ok(bounds.minimumWorld.x >= wall.minX && bounds.maximumWorld.x <= wall.maxX, mesh.name + ' beyond facade');
      }
    }
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

test('the Arcade cargo opens an angle unavailable from its launch approaches', async () => {
  const { FONTESSA_MAP_RUNTIME: map, distance } = await import('./fps/fpsLiveMap.ts');
  const perch = map.jumpablePerches.find(p => p.id === 'a-crate-arcade-delivery');
  assert.ok(perch);
  assert.ok(map.navNodes.some(point => {
    const range = distance(perch.top, point);
    const targetY = map.terrain.groundHeight(point) + 1.2;
    return point.level === perch.top.level && range >= 3 && range <= 16
      && map.sightline(perch.top, point, perch.height + 1.55, targetY)
      && perch.approaches.every(approach =>
        !map.sightline(approach, point, map.terrain.groundHeight(approach) + 1.55, targetY));
  }));
});

test('a useful perch loses its value when a grounded teammate already watches the opening', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: 'cargo-' + i, name: 'Player ' + i,
    stats: { rifling: 78, sniping: 78, entry: 78, utility: 78, positioning: 78, shotcalling: 78 },
  }));
  const blue = cards.slice(0, 5), red = cards.slice(5);
  const sim = new FpsLiveSimulation(blue, red, 101, createFpsIdentityContext(blue, red), { mapId: 'fontessa' });
  Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 0 });
  const [p, mate] = sim.actors.filter(a => !a.attacking);
  const map = sim.map;
  const site = map.definition.sites.A;
  const cargo = map.jumpablePerches.find(c => c.id === 'a-crate-arcade-delivery');
  const ground = cargo.approach;
  Object.assign(p, ground, { jumpY: map.terrain.groundHeight(ground), jump: false, path: [], goal: ground });
  const choice = sim.selectPerchForHold(p, site, [p], ground, sim.tactics.A.entries);
  assert.ok(choice && choice.gain > 0);
  const watch = choice.watch;
  assert.ok(sim.perchOpensWatch(p, choice, ground, watch, [p]));
  const visibleGround = map.navNodes.find(n => {
    const range = Math.hypot(n.x - watch.x, n.z - watch.z);
    return range > 4 && range < 10 && map.walkable(n)
      && map.sightline(n, watch, map.terrain.groundHeight(n) + 1.6, map.terrain.groundHeight(watch) + 1.55);
  });
  assert.ok(visibleGround);
  assert.equal(sim.perchOpensWatch(p, choice, visibleGround, watch, [p]), false);
  Object.assign(mate, visibleGround, { jump: false, jumpY: map.terrain.groundHeight(visibleGround),
    crouch: false, blinded: 0, channel: 0, watchPoint: watch,
    yaw: Math.atan2(watch.x - visibleGround.x, watch.z - visibleGround.z),
    pitch: Math.atan2(map.terrain.groundHeight(watch) + 1.55 - map.terrain.groundHeight(visibleGround) - 1.6,
      Math.hypot(watch.x - visibleGround.x, watch.z - visibleGround.z)) });
  assert.equal(sim.perchOpensWatch(p, choice, ground, watch, [p, mate]), false);
  Object.assign(p, { perchGoal: choice, watchPoint: watch });
  sim.move(p, LIVE_FPS_STEP);
  assert.equal(p.jump, false);
  assert.equal(p.perchGoal, undefined, 'new coverage should cancel takeoff');
  mate.blinded = 1;
  assert.ok(sim.perchOpensWatch(p, choice, ground, watch, [p, mate]));
  mate.blinded = 0;
  mate.yaw += Math.PI;
  p.knownSmokes.push({
    id: 99, startedAt: sim.time - 4, expires: sim.time + 10, radius: 3,
    x: (choice.top.x + watch.x) / 2, z: (choice.top.z + watch.z) / 2, y: 1.6,
  });
  assert.equal(sim.perchOpensWatch(p, choice, ground, watch, [p, mate]), false);
  p.knownSmokes.pop();
  assert.equal(sim.perchOpensWatch(p, choice, ground, watch, [p, mate]), true);
  Object.assign(p, { perchGoal: choice, watchPoint: watch });
  for (let frame = 0; frame < 85; frame++) {
    sim.time += LIVE_FPS_STEP;
    sim.advanceElevation(p, LIVE_FPS_STEP);
    sim.move(p, LIVE_FPS_STEP);
  }
  assert.equal(sim.perchUnder(p)?.id, choice.id);
  assert.ok(sim.watchVisible(p, watch, sim.smokes));
  assert.ok(sim.facingWatch(p, watch), 'the landed bot covers the opening it climbed for');
});

test('defense decisions retain useful elevated coverage through launch and landing', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: 'cargo-' + i, name: 'Player ' + i,
    stats: { rifling: 78, sniping: 78, entry: 78, utility: 78, positioning: 78, shotcalling: 78 },
  }));
  const blue = cards.slice(0, 5), red = cards.slice(5);
  let held = 0;
  let stayedDown = 0;
  for (const seed of [101, 202, 303]) {
    const sim = new FpsLiveSimulation(blue, red, seed, createFpsIdentityContext(blue, red), { mapId: 'fontessa' });
    Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 25, remaining: 95 });
    const cargo = sim.map.jumpablePerches.find(c => c.id === 'a-crate-arcade-delivery');
    for (const actor of sim.actors.filter(a => !a.attacking)) {
      const start = { x: actor.x, z: actor.z, level: actor.level, jumpY: actor.jumpY };
      const launch = cargo.approach;
      Object.assign(actor, launch, { jumpY: sim.map.terrain.groundHeight(launch), goal: undefined,
        path: [], nextThink: 0, freezeDelay: 0 });
      sim.decide(actor);
      if (actor.perchGoal?.id !== cargo.id) {
        Object.assign(actor, start);
        stayedDown++;
        continue;
      }
      let launches = 0;
      for (let frame = 0; frame < 75; frame++) {
        sim.time += LIVE_FPS_STEP;
        sim.advanceElevation(actor, LIVE_FPS_STEP);
        if (frame % 9 === 8) sim.decide(actor);
        const airborne = actor.jump;
        sim.move(actor, LIVE_FPS_STEP);
        if (!airborne && actor.jump) launches++;
      }
      assert.ok(launches <= 1, 'replanning sent the bot off the crate to jump again');
      if (actor.perchGoal && sim.perchUnder(actor)?.id === cargo.id
        && sim.watchVisible(actor, actor.perchGoal.watch, sim.smokes)
        && sim.facingWatch(actor, actor.perchGoal.watch)) held++;
      break;
    }
  }
  assert.ok(held > 0 && stayedDown > 0, 'expected both deliberate holds and ground alternatives');
});
