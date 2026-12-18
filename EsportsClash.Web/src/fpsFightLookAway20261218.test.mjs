// Owner, 2026-12-18: bots looked away in a fight when their target became unavailable to shoot. A target kept through a
// short occlusion now keeps the view on its last sighting, and a grenade draw, a handoff or an angle clear no longer
// pulls the view off the spot a living opponent just left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { tickBt } from './fps/fpsBehaviorTree.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

const STEP = 1 / 64;
const make = seed => {
  const f = fixture(seed, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), seed, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 0, liveElapsed: 5, remaining: 90 });
  return sim;
};
const off = (p, pt) => {
  const d = Math.atan2(pt.x - p.x, pt.z - p.z) - p.yaw;
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
};
// A player with one opponent, a sighting on one side and a route ahead on the opposite side.
const scene = seed => {
  const sim = make(seed);
  const p = sim.actors[0], enemy = sim.actors.find(a => a.team !== p.team);
  for (const a of sim.actors) if (a !== p && a !== enemy) a.hp = 0;
  const sight = { x: p.x + 8, z: p.z, level: p.level };
  const ahead = { x: p.x - 8, z: p.z, level: p.level };
  Object.assign(p, { yaw: Math.PI / 2, pitch: 0, path: [ahead], watchPoint: undefined, aimFocus: undefined,
    lostSight: undefined, utilityPreparation: undefined, throwLock: undefined, blinded: 0 });
  Object.assign(enemy, { hp: 100, x: p.x + 60, z: p.z + 60 });
  return { sim, p, enemy, sight, ahead };
};

test('a target kept through a short occlusion keeps the view on its last sighting, not the route', () => {
  for (const seed of [1, 2, 3]) {
    const { sim, p, enemy, sight } = scene(seed);
    p.target = enemy.id;
    p.previousSight = { ...sight, at: sim.time, id: enemy.id };
    p.sampledHeadY = 1.55;
    for (let t = 0; t < 0.4; t += STEP) { sim.time += STEP; sim.preAim(p, false); }
    assert.ok(off(p, sight) < 0.05, `seed ${seed}: view stays on the sighting (${off(p, sight).toFixed(3)} rad off)`);
    assert.equal(p.aimFocus?.source, 'contact');
    // A public death frees the view for the route.
    sim.confirmedDeaths.add(enemy.id);
    sim.preAim(p, false);
    assert.ok(!(p.aimFocus?.source === 'contact' && Math.abs(p.aimFocus.point.x - sight.x) < 1e-6), 'death releases it');
  }
});

test('a grenade comes out with the eyes on the lost spot and turns to the throw once in hand', () => {
  const { sim, p, enemy, sight, ahead } = scene(4);
  p.target = undefined;
  p.lostSight = { id: enemy.id, point: sight, eyeY: 1.55, at: sim.time, until: sim.time + 3 };
  p.utilityPreparation = { kind: 'he', target: ahead, startedAt: sim.time, equipAt: sim.time + 0.5, readyAt: sim.time + 5,
    throwStyle: 'stand', launchYaw: Math.atan2(ahead.x - p.x, ahead.z - p.z), launchPitch: 0.3 };
  for (let t = 0; t < 0.45; t += STEP) { sim.time += STEP; tickBt(sim.getUtilityPrepBt(), { actor: p }); }
  assert.ok(off(p, sight) < 0.05, `still watching the lost spot while equipping (${off(p, sight).toFixed(3)})`);
  for (let t = 0; t < 1; t += STEP) { sim.time += STEP; tickBt(sim.getUtilityPrepBt(), { actor: p }); }
  assert.ok(off(p, ahead) < 0.15, `turned to the throw once equipped (${off(p, ahead).toFixed(3)})`);
});

test('a handoff waits while a living opponent is still being watched', () => {
  const { sim, p, enemy, sight, ahead } = scene(5);
  const handoff = () => ({ point: ahead, item: 'flash', readyAt: sim.time + 5, giveUpAt: sim.time + 10, label: 'Dropping flash', release() {} });
  p.handoff = handoff();
  assert.equal(sim.stepHandoff(p, STEP), true, 'control: the handoff runs without a hold');
  p.handoff = handoff();
  p.lostSight = { id: enemy.id, point: sight, eyeY: 1.55, at: sim.time, until: sim.time + 3 };
  assert.equal(sim.stepHandoff(p, STEP), false);
  assert.equal(p.handoff, undefined);
});

test('the angle-clearing slice defers to the lost-sight hold', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const clear = src.indexOf('p.action = p.crouch ? "Crouch-clearing" : "Clearing an angle";');
  const branch = src.slice(src.lastIndexOf('p.clearUntil > this.time', clear), clear);
  assert.match(branch, /else if \(this\.watchingLostContact\(p\)\) this\.preAim\(p, false\);/);
});
