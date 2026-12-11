// P4 remainder (2026-12-11): a saver's exposure is measured against every lawful threat (the danger point, the
// team's belief pockets and fresh enemy reads) instead of one origin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createLiveRoutePlanner } from './fps/fpsLivePlanning.ts';

const cards = Array.from({ length: 10 }, (_, i) => ({ id: `save-${i}`, name: `Alias ${i}`, stats: { rifling: 60, sniping: 50, entry: 60, utility: 60, positioning: 60, shotcalling: 60 } }));
const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 4343, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)));
sim.step();
const allies = sim.actors.filter((a) => a.attacking);
const p = allies[0];
const danger = sim.map.definition.sites.A;
const pick = (beliefs) => {
  sim.saveSpots.delete(p.id);
  return sim.chooseSaveSpot(p, danger, 18, beliefs, allies, createLiveRoutePlanner(p, beliefs, 0, undefined, sim.map, undefined, [], sim.time));
};

test('a save spot is outside the danger radius and repeatable for the same evidence', () => {
  const a = pick([]);
  assert.ok(a, 'a spot is found');
  assert.ok(Math.hypot(a.point.x - danger.x, a.point.z - danger.z) >= 18 - 1e-6 || a.hiding, 'outside the danger radius');
  const b = pick([]);
  assert.deepEqual(b.point, a.point, 'same evidence, same spot');
});

test('a fresh enemy read beside the chosen spot moves the saver away from it', () => {
  const first = pick([]);
  const read = { x: first.point.x + 3, z: first.point.z, level: first.point.level, certainty: .95, age: .5, radius: 3 };
  const moved = pick([read]);
  const d0 = Math.hypot(first.point.x - read.x, first.point.z - read.z);
  const d1 = Math.hypot(moved.point.x - read.x, moved.point.z - read.z);
  assert.ok(d1 > d0, `the new spot is farther from the read (${d0.toFixed(1)} -> ${d1.toFixed(1)})`);
});

test('source: save-spot danger reads weighted threats, not one origin', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/\blivePositionDanger\(/.test(src), 'a single-origin danger call remains in the simulation');
  assert.match(src, /const threats=\[\{point:danger,likelihood:1\},\.\.\.belief\.pockets,\.\.\.known\.map/);
});
