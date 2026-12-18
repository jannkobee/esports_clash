// ActorBrain Phase 2 (owner, 2026-12-17): personal beliefs and the radar. Teammates share spotted enemies at once
// (CS2 radar) and delivered reports; a player's own unshared evidence and a defender's own bomb clock make its belief
// its own. The result never depends on which teammate asks first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

function live(seed = 42) {
  const f = fixture(seed, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), seed, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 75, roundLiveAt: 20 });
  const team = sim.actors.find(a => a.attacking).team;
  const [p, q] = sim.actors.filter(a => a.team === team);
  return { sim, p, q, enemy: sim.actors.find(a => a.team !== team) };
}
const footstep = (sim, observer, at) => ({ key: `step:${observer.id}`, observerId: observer.id, source: 'footstep',
  observed: sim.time, confidence: .9, uncertainty: 1.5, x: at.x, z: at.z, level: at.level });
const snapshot = belief => JSON.stringify({ pockets: belief.pockets, area: belief.area, signal: belief.signal });

test('a player\'s own unshared sound makes its belief differ from a teammate\'s', () => {
  const { sim, p, q, enemy } = live();
  const before = snapshot(sim.tacticalBeliefFor(p));
  assert.equal(before, snapshot(sim.tacticalBeliefFor(q)), 'with no private evidence teammates share the team layer');
  p.intel.contacts.push(footstep(sim, p, enemy));
  const mine = sim.tacticalBeliefFor(p), theirs = sim.tacticalBeliefFor(q);
  assert.notEqual(snapshot(mine), snapshot(theirs), 'the hearer believes something its teammate has not been told');
  assert.ok(mine.pressureAt(enemy, 0) >= theirs.pressureAt(enemy, 0), 'the hearer expects more near what it heard');
  assert.equal(snapshot(theirs), before, 'the teammate who did not hear it is unchanged');
});

test('an event nobody perceived changes no belief', () => {
  const { sim, p, q, enemy } = live();
  const a = snapshot(sim.tacticalBeliefFor(p)), b = snapshot(sim.tacticalBeliefFor(q));
  Object.assign(enemy, { x: enemy.x + 9, z: enemy.z - 7 });
  sim.time += .5;
  // Same lawful evidence, later clock: compare against a fresh sim at the same time without the move.
  const control = live();
  control.sim.time += .5;
  assert.equal(snapshot(sim.tacticalBeliefFor(p)), snapshot(control.sim.tacticalBeliefFor(control.p)));
  assert.equal(snapshot(sim.tacticalBeliefFor(q)), snapshot(control.sim.tacticalBeliefFor(control.q)));
  assert.ok(a && b);
});

test('beliefs do not depend on which teammate asks first', () => {
  const first = live(), second = live();
  for (const { sim, p, enemy } of [first, second]) p.intel.contacts.push(footstep(sim, p, enemy));
  const pq = [first.sim.tacticalBeliefFor(first.p), first.sim.tacticalBeliefFor(first.q)].map(snapshot);
  const qp = [second.sim.tacticalBeliefFor(second.q), second.sim.tacticalBeliefFor(second.p)].map(snapshot).reverse();
  assert.deepEqual(pq, qp);
});

test('radar: a sighting reaches teammates at once and in full; a sound waits for comms', () => {
  const { sim, p, enemy } = live();
  sim.reports.length = 0;
  const sight = { key: `seen:${enemy.id}`, enemyId: enemy.id, observerId: p.id, source: 'sight', observed: sim.time,
    confidence: .95, uncertainty: .3, x: enemy.x, z: enemy.z, level: enemy.level };
  sim.observeIntel(p, sight, true);
  const radar = sim.reports.find(r => r.contact.source === 'sight');
  assert.ok(radar, 'the sighting is shared');
  assert.equal(radar.at, sim.time, 'no comms delay on the radar');
  assert.equal(radar.contact.uncertainty, sight.uncertainty, 'the radar dot is where the enemy was seen');
  sim.time += 3;
  sim.observeIntel(p, footstep(sim, p, enemy), true);
  const voice = sim.reports.find(r => r.contact.source === 'footstep');
  assert.ok(voice && voice.at > sim.time, 'a sound is called over comms with the caller\'s delay');
});
