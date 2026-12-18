// Owner, 2026-12-17: holding bots place the crosshair where an enemy first walks into view, and sprays pull down
// smoothly through the fire cycle instead of stepping per bullet, without losing accuracy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { stepLiveManualAim, startLiveManualAim } from './fps/fpsLiveGunplay.ts';
import { querySimulationSightline, watchHeight } from './fps/fpsLiveSimulationCore.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

const make = (seed = 42) => {
  const f = fixture(seed, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), seed, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 75, roundLiveAt: 20 });
  return sim;
};
const seenFrom = (sim, from, eye, pt) => querySimulationSightline(sim.map, sim.destructibles.values(), from, pt, eye, watchHeight(sim.map, pt));

test('a hold aims where the enemy route first comes into view, a body past the edge', () => {
  const sim = make();
  const ct = sim.actors.find(a => !a.attacking);
  const spawn = sim.map.definition.spawns.attackers;
  const nodes = sim.map.navNodes;
  let edges = 0, checked = 0;
  for (let i = 0; i < nodes.length && checked < 400; i += 3) {
    const at = nodes[i];
    Object.assign(ct, { x: at.x, z: at.z, level: at.level, jumpY: sim.map.terrain.groundHeight(at), crouch: false });
    const eye = ct.jumpY + 1.6;
    for (let j = (i * 13) % nodes.length, k = 0; k < 3; k++, j = (j + 97) % nodes.length) {
      const watched = nodes[j];
      const d = Math.hypot(watched.x - at.x, watched.z - at.z);
      if (d < 6 || d > 35 || !seenFrom(sim, at, eye, watched)) continue;
      checked++;
      const edge = sim.holdEdgeAim(ct, watched, eye, undefined);
      if (!edge) continue;
      edges++;
      assert.ok(Math.hypot(edge.x - at.x, edge.z - at.z) >= 3, 'never stares at a lip under its nose');
      assert.ok(seenFrom(sim, at, eye, edge), 'the aim point is in view at head height');
      // Just before it along the enemy route, the enemy is still hidden: this is where they appear.
      const route = sim.map.findPath(spawn, watched);
      let back;
      for (let r = 1; r < route.length && !back; r++) {
        const a = route[r - 1], b = route[r];
        const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const t = ((edge.x - a.x) * (b.x - a.x) + (edge.z - a.z) * (b.z - a.z)) / (len * len);
        const px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t;
        if (t >= -0.01 && t <= 1.01 && Math.hypot(px - edge.x, pz - edge.z) < 0.05) {
          const s = Math.max(0, t - 1 / len);
          back = { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s, level: b.level ?? a.level };
        }
      }
      assert.ok(back, 'the aim point lies on the enemy route');
      if (Math.hypot(back.x - edge.x, back.z - edge.z) > 0.5)
        assert.equal(seenFrom(sim, at, eye, back), false, 'a step earlier on the route they are hidden');
    }
  }
  assert.ok(checked > 30 && edges > checked * 0.3, `edges found for ${edges} of ${checked} holds`);
});

test('a lane in view all the way from the enemy side keeps the watched point', () => {
  const sim = make();
  const ct = sim.actors.find(a => !a.attacking);
  const { findPath, sightline } = sim.map; // the runtime is shared by every simulation: restore it
  try {
    sim.map.findPath = (from, to) => [{ ...from }, { ...to }];
    sim.map.sightline = () => true;
    assert.equal(sim.holdEdgeAim(ct, { x: ct.x + 10, z: ct.z, level: ct.level }, 1.6, undefined), undefined);
  } finally {
    Object.assign(sim.map, { findPath, sightline });
  }
});

test('the spraying hand drags through its own recoil pull instead of leaving it as error', () => {
  const skills = { flick: .6, tracking: .6, precision: .6, reactions: .6, composure: .6 };
  const run = gain => {
    let seed = 7;
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const aim = startLiveManualAim('t', 0, 0, 0, 0, 0, 0);
    let pitch = 0, worst = 0;
    for (let i = 1; i <= 60; i++) {
      const before = pitch;
      pitch = -0.004 * i; // a steady pull-down of the desired angle
      const step = stepLiveManualAim(aim, 0, pitch, skills, i / 64, 0, random,
        { spraying: true, sprayFeedforward: gain === undefined ? undefined : { yaw: 0, pitch: pitch - before, gain } });
      worst = Math.max(worst, Math.abs(step.errPitch));
    }
    return worst;
  };
  assert.ok(run(0.95) < run(undefined) * 0.5, 'feeding the pull forward keeps the crosshair on the pull');
});

test('a real spray moves smoothly and keeps its accuracy', () => {
  const STEP = 1 / 64;
  let jerk = 0, motion = 0, shots = 0, hits = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) for (const weapon of ['ak47', 'm4a1_s']) {
    const sim = make(seed);
    Object.assign(sim, { time: 20, roundLiveAt: 0, liveElapsed: 5, remaining: 90 });
    const shooter = sim.actors[0], enemy = sim.actors.find(a => a.team !== shooter.team);
    for (const p of sim.actors) Object.assign(p, { hp: 0, nextSense: Infinity, nextThink: Infinity });
    let spot;
    for (let r = 22; r <= 30 && !spot; r += 2) for (let k = 0; k < 16 && !spot; k++) {
      const c = { x: shooter.x + Math.sin(k / 16 * Math.PI * 2) * r, z: shooter.z + Math.cos(k / 16 * Math.PI * 2) * r };
      if (sim.map.walkable(c) && sim.map.sightline(shooter, c)) spot = c;
    }
    assert.ok(spot);
    Object.assign(shooter, { hp: 100, weapon, equipped: weapon, ammo: 30, reserve: 90, reload: 0, weaponReady: 0, speed: 0, vx: 0, vz: 0,
      jump: false, crouch: false, stillSince: 0, nextShot: 0, lastShot: -100, blinded: 0, channel: 0, target: undefined,
      manualAim: undefined, sprayIndex: 0, pitch: 0, utilityPreparation: undefined, bomb: false, decision: 'pressure' });
    Object.assign(enemy, { hp: 1e5, armor: 100, helmet: true, x: spot.x, z: spot.z, level: undefined,
      jumpY: sim.map.terrain.groundHeight(spot), crouch: false, speed: 0, vx: 0, vz: 0 });
    shooter.yaw = Math.atan2(enemy.x - shooter.x, enemy.z - shooter.z);
    const view = [];
    const first = sim.shots.length;
    for (let i = 0; i < 200; i++) {
      sim.time += STEP;
      sim.recoverSpray(shooter, STEP);
      sim.perceive(shooter);
      sim.updateDuelAimAndFire(shooter, enemy, STEP, true);
      if ((shooter.sprayIndex ?? 0) >= 2) view.push([shooter.yaw, shooter.pitch]);
    }
    for (const s of sim.shots.slice(first)) if (s.actorId === shooter.id) { shots++; if (s.hitRegion) hits++; }
    const mag = view.slice(1).map((v, i) => Math.hypot(v[0] - view[i][0], v[1] - view[i][1]));
    for (let i = 1; i < mag.length; i++) { jerk += Math.abs(mag[i] - mag[i - 1]); motion += mag[i]; }
  }
  assert.ok(shots > 100);
  assert.ok(jerk / motion < 1.25, `crosshair motion changes smoothly (jerk ratio ${(jerk / motion).toFixed(2)}; stepped pull was ~1.9)`);
  assert.ok(hits / shots > 0.7, `accuracy holds (${(100 * hits / shots).toFixed(1)}% at 22–30 m)`);
});
