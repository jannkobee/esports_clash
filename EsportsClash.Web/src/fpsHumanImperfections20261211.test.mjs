// P15 (Wave 5, steps 3–4): no decision is cancelled or made by a flat coin. The fake plant is a scored choice drawn
// from the planter's decision episode; a comms flash request is a scored choice; probe coin flips are evidence argmaxes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createLiveCommsState, evaluateMidRoundComms } from './fps/fpsLiveComms.ts';
import { createFpsPrng } from './fps/fpsSimulationEngine.ts';

const cards = Array.from({ length: 10 }, (_, i) => ({ id: `imperfect-${i}`, name: `Alias ${i}`, stats: { rifling: 60, sniping: 50, entry: 60, utility: 60, positioning: 60, shotcalling: 60 } }));
const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 4157, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)));
sim.step();
const planter = sim.actors.find((a) => a.attacking);

function fakeRate(reportAt, remaining = 60) {
  const saved = { remaining: sim.remaining, channel: planter.channel, episode: planter.decisionEpisode };
  sim.remaining = remaining;
  planter.channel = .5;
  let fakes = 0;
  for (let seed = 1; seed <= 400; seed++) {
    planter.decisionEpisode = { seed: seed * 2654435761 >>> 0, revision: 0, until: 1e9 };
    const reported = reportAt && { x: planter.x + reportAt.d, z: planter.z, level: planter.level, age: reportAt.age, source: reportAt.source ?? 'sight' };
    if (sim.fakePlantChoice(planter, reported)) fakes++;
  }
  Object.assign(planter, { channel: saved.channel, decisionEpisode: saved.episode });
  sim.remaining = saved.remaining;
  return fakes / 400;
}

test('fake plants rise with bait value: a fresh close sighting baits more than a stale far one or none (400 seeds)', () => {
  const none = fakeRate(undefined), far = fakeRate({ d: 18, age: 1.6 }), close = fakeRate({ d: 5, age: .2 });
  const heard = fakeRate({ d: 5, age: .2, source: 'sound' });
  assert.ok(close > far && far >= none, `none ${none}, far ${far}, close ${close}`);
  assert.ok(close > heard, `a sighting baits more than a sound: ${close} vs ${heard}`);
  assert.ok(close > .3 && close < 1, `a good bait is likely but not certain: ${close}`);
  assert.ok(none < .1, `no known opponent rarely fakes: ${none}`);
  // The clock is the one rule: no time for the hold and a restarted plant means no fake.
  assert.equal(fakeRate({ d: 5, age: .2 }, 4), 0);
  // A tighter clock prices the fake down.
  assert.ok(fakeRate({ d: 5, age: .2 }, 9) < close);
});

test('the fake plant choice is held by the decision episode: the same seed and evidence give the same choice', () => {
  planter.channel = .5;
  const reported = { x: planter.x + 6, z: planter.z, level: planter.level, age: .3, source: 'sight' };
  for (let seed = 1; seed < 40; seed++) {
    planter.decisionEpisode = { seed, revision: 0, until: 1e9 };
    const first = sim.fakePlantChoice(planter, reported);
    for (let k = 0; k < 4; k++) assert.equal(sim.fakePlantChoice(planter, reported), first);
  }
});

function commsRun(helperDistance, seeds = 300) {
  let asked = 0, chosenFar = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const state = createLiveCommsState();
    const ally = (id, duty, x, flash) => ({ id, name: id, team: 'red', attacking: true, duty, role: id === 'igl' ? 'caller' : 'player', hp: 100, flash, smoke: 0, bomb: false, callout: 'A main', x, z: 0 });
    const allies = [ally('entry', 'entry', 0, 0), ally('igl', 'support', 30, 1), ally('near', 'support', helperDistance, 1)];
    const result = evaluateMidRoundComms({
      state, now: 100, liveElapsed: 30, remaining: 60, team: 'red', attacking: true, site: 'A', planted: false, allies,
      assessment: { A: { identified: 1, confirmed: 0, strength: .6, point: { x: 6, z: 0 } }, B: { identified: 0, confirmed: 0, strength: 0 }, Mid: { identified: 0, confirmed: 0, strength: 0 } },
      clearedLanes: new Set(), orderMode: 'execute', random: createFpsPrng(seed),
    });
    if (result.flashHelperId) { asked++; if (result.flashHelperId === 'igl') chosenFar++; }
  }
  return { asked: asked / seeds, chosenFar };
}

test('a flash request is a scored choice: better-placed helpers are asked more, and the best-placed one is chosen', () => {
  const close = commsRun(4), mid = commsRun(16), far = commsRun(28);
  assert.ok(close.asked > mid.asked && mid.asked > far.asked, `ask rate ${close.asked} / ${mid.asked} / ${far.asked}`);
  assert.ok(close.asked < 1 && far.asked >= 0);
  // Beyond the old 15 m cut-off a request is still possible, only less likely.
  assert.ok(mid.asked > 0, 'a helper past 15 m can still be asked');
  assert.equal(close.chosenFar, 0, 'the closer flash carrier is asked, not the first one listed');
});

test('no decision path in these sites rolls a flat coin (source scan)', () => {
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const plantLine = sim.split('\n').find((l) => l.includes('!p.fakePlantDone && p.channel >= .45'));
  assert.ok(plantLine);
  assert.ok(!/Random\(\)/.test(plantLine) && !/decisionMaking"?\s*,[^)]*\)\s*>\s*\.\d/.test(plantLine), 'fake plant gate or roll remains');
  assert.ok(!/worldRandom\(\)<\.5\?'A':'B';\n\s*let point/.test(sim), 'probe area coin flip remains');
  assert.ok(!/entries\[this\.worldRandom\(\)<\.5\?0:1\]/.test(sim), 'probe entry coin flip remains');
  const comms = readFileSync(new URL('./fps/fpsLiveComms.ts', import.meta.url), 'utf8');
  assert.ok(!/random\(\)\s*<\s*0?\.\d+\)/.test(comms), 'flat-probability comms roll remains');
  assert.ok(!/< 15,?\s*\n?\s*\)/.test(comms), 'fixed 15 m helper radius remains');
});

test('probe areas and entries follow lawful evidence; a seeded draw breaks only exact ties', () => {
  const probe = (values) => sim.probeArgmax(planter, ['A', 'B'], (x) => values[x]);
  for (let i = 0; i < 20; i++) assert.equal(probe({ A: .3, B: .1 }), 'A');
  const tied = new Set(Array.from({ length: 60 }, () => probe({ A: 0, B: 0 })));
  assert.deepEqual([...tied].sort(), ['A', 'B']);
});

test('a play open to either site takes the less-answered one; no world coin picks the site (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/this\.site=this\.worldRandom\(\)<\.5/.test(src), 'round-start site coin remains');
  assert.match(src, /this\.site=this\.probeArgmax\(caller,\['A','B'\] as const,x=>-answered\(x\)\)/);
  // The argmax prefers the site with less answered evidence, whatever its order.
  const answered = { A: .6, B: .1 };
  for (let i = 0; i < 10; i++) assert.equal(sim.probeArgmax(planter, ['A', 'B'], (x) => -answered[x]), 'B');
});
