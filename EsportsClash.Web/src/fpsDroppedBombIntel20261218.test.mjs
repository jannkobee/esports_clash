import test from 'node:test';
import assert from 'node:assert/strict';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';

// Owner report (2026-12-18): with the bomb on the ground, the Ts crowded it and threw utility at it. Seeing their own
// dropped device was recorded as an enemy sighting, which became every attacker's strongest contact.
function makeSim(seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `dbi-${i}`, name: `Op ${i}`,
    stats: { rifling: 74, sniping: 74, entry: 74, utility: 74, positioning: 74, shotcalling: 74 },
  }));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), { mapId: 'fontessa' });
}

test('a dropped device is a defender\'s sighting, never an attacker\'s contact', () => {
  const sim = makeSim();
  Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 75, roundLiveAt: 20 });
  const site = sim.map.definition.sites.A;
  const bomb = { x: site.x, z: site.z };
  const t = sim.actors.find(a => a.attacking), ct = sim.actors.find(a => !a.attacking);
  for (const a of sim.actors) a.bomb = false;
  sim.bomb = { ...sim.bomb, status: 'dropped', x: bomb.x, z: bomb.z, level: undefined, parked: true };
  // Both stand three metres away, facing the device, with no opponent in sight.
  for (const [a, dx] of [[t, 3], [ct, -3]]) {
    Object.assign(a, { x: bomb.x + dx, z: bomb.z, level: undefined, jumpY: 0, blinded: 0 });
    a.yaw = Math.atan2(bomb.x - a.x, bomb.z - a.z);
  }
  for (const a of sim.actors) if (a !== t && a !== ct) Object.assign(a, { x: a.x, z: a.z - 200, hp: 0 });
  assert.ok(sim.observablePoint(ct, sim.bomb) && sim.observablePoint(t, sim.bomb), 'both can see the device');
  const knows = a => JSON.stringify(a.intel).includes('"dropped-bomb"');
  sim.perceive(ct);
  sim.perceive(t);
  assert.equal(knows(ct), true, 'the defender records the sighting');
  assert.equal(knows(t), false, 'the attacker does not treat its own device as an enemy sighting');
  const near = c => c && Math.hypot(c.x - bomb.x, c.z - bomb.z) < 1;
  assert.ok(!near(t.contact), 'the attacker\'s contact is not the device');
  assert.equal(sim.knowsBombDown(t), true, 'the attacker still knows its device is down (radar)');
});
