// P3 step 5 (2026-12-11): spots in map-generated lists are chosen by what the player lawfully values, not by
// roster slot; teammates spread through crowding and a stable per-round draw instead of an assigned index.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';

const cards = Array.from({ length: 10 }, (_, i) => ({ id: `spot-${i}`, name: `Alias ${i}`, stats: { rifling: 60, sniping: 50, entry: 60, utility: 60, positioning: 60, shotcalling: 60 } }));
const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 6262, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)));
sim.step();
const team = sim.actors.filter((a) => !a.attacking);
const [p, ...mates] = team;
const park = () => mates.forEach((m, i) => { m.x = 200 + i * 40; m.z = 200; m.intentLog = []; });
const spots = [{ x: 10, z: 0 }, { x: -10, z: 0 }, { x: 0, z: 10 }, { x: 0, z: -10 }];

test('the ranking is a permutation, stable within a round, and varies across rounds', () => {
  park(); p.x = 0; p.z = 0;
  const ranked = sim.rankGeneratedSpots(p, spots);
  assert.deepEqual([...ranked].sort((a, b) => a.x - b.x || a.z - b.z), [...spots].sort((a, b) => a.x - b.x || a.z - b.z));
  assert.deepEqual(sim.rankGeneratedSpots(p, spots), ranked, 'the same round gives the same order');
  const firsts = new Set();
  const saved = sim.round;
  for (let r = 1; r <= 24; r++) { sim.round = r; firsts.add(JSON.stringify(sim.rankGeneratedSpots(p, spots)[0])); }
  sim.round = saved;
  assert.ok(firsts.size >= 2, 'equidistant spots are not always taken in the same order');
});

test('nearer spots rank first, and a spot by a teammate\'s position or told goal ranks lower', () => {
  park(); p.x = 0; p.z = 0;
  const near = { x: 4, z: 0 }, far = { x: -34, z: 0 };
  for (let r = 1; r <= 12; r++) { sim.round = r; assert.deepEqual(sim.rankGeneratedSpots(p, [far, near])[0], near); }
  const a = { x: 8, z: 0 }, b = { x: -8, z: 0 };
  let byA = 0;
  for (let r = 1; r <= 40; r++) { sim.round = r; if (sim.rankGeneratedSpots(p, [a, b])[0] === a) byA++; }
  mates[0].x = 8.5; mates[0].z = 0.5;
  let byACrowded = 0;
  for (let r = 1; r <= 40; r++) { sim.round = r; if (sim.rankGeneratedSpots(p, [a, b])[0] === a) byACrowded++; }
  assert.ok(byACrowded < byA, `a teammate standing at the spot makes it less chosen (${byA} -> ${byACrowded})`);
  park();
});

test('teammates spread over one generated list instead of all taking its first spot', () => {
  const list = [{ x: 20, z: 0 }, { x: 20, z: 6 }, { x: 20, z: -6 }, { x: 26, z: 0 }];
  let distinct = 0;
  for (let r = 1; r <= 20; r++) {
    sim.round = r;
    team.forEach((m, i) => { m.x = 0; m.z = i * .5; m.intentLog = []; });
    const picks = team.map((m) => JSON.stringify(sim.rankGeneratedSpots(m, list)[0]));
    distinct += new Set(picks).size;
  }
  assert.ok(distinct / 20 > 1.5, `average distinct first picks among five teammates: ${distinct / 20}`);
});

test('no generated-list pick is indexed by roster slot (source scan)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  for (const pattern of [/entries\[p\.slot ?%/, /postPlant\[p\.slot ?%/, /holds\[p\.slot ?%/, /postPlant\[mate\.slot ?%/, /\(this\.round\*3\+p\.slot\)%/, /pool\[\(this\.round\+p\.slot\)%/]) {
    assert.ok(!pattern.test(src), `slot-indexed pick remains: ${pattern}`);
  }
});

test('taking a post-plant perch is a scored comparison with the ground spot, not a slot rotation', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/\(this\.round\+p\.slot\)%4===1/.test(src), 'perch rotation gate remains');
  const perch = sim.map.jumpablePerches[0];
  assert.ok(perch, 'the map has a perch');
  const ground = { x: perch.top.x + 6, z: perch.top.z + 4 }, watch = { x: perch.top.x + 14, z: perch.top.z };
  p.x = perch.top.x + 3; p.z = perch.top.z;
  const rate = (retained, decision) => {
    let taken = 0; const saved = p.decision; p.decision = decision;
    for (let r = 1; r <= 60; r++) { sim.round = r; if (sim.perchBeatsGround(p, perch, ground, watch, retained)) taken++; }
    p.decision = saved; return taken;
  };
  assert.ok(rate(true, 'prepare') >= rate(false, 'prepare'), 'a perch already held is kept at least as often');
  assert.ok(rate(false, 'improvise') >= rate(false, 'prepare'), 'an improvising player leans to the perch');
  assert.ok(rate(true, 'improvise') > rate(false, 'prepare') || rate(false, 'prepare') === 60, 'retention and improvisation move the choice');
});
