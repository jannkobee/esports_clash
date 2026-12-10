// Wave 2 increment 1 (P11, docs/fps-ai-wave2-gapcheck-20261210.md §5): cleared angles reopen by lawful reach, and area
// evidence has a continuous sight mass next to its thresholded count.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { assessLiveIntel, emptyLiveIntel, rememberLiveIntel } from './fps/fpsLiveIntel.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `il-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}

test('1. a cleared angle reopens by reach: sooner near a believed enemy, and not never with no evidence', () => {
  const sim = makeSim(101), p = sim.actors.find(a => a.attacking);
  const angle = { x: p.x + 20, z: p.z, level: p.level };
  p.intel = emptyLiveIntel(); p.cleared = new Map([['far', sim.time], ['near', sim.time]]);
  assert.equal(sim.angleChecked(p, 'far', angle), true, 'a fresh clear counts as checked');
  const t0 = sim.time;
  sim.time = t0 + 5; assert.equal(sim.angleChecked(p, 'far', angle), true, 'no evidence: still checked after 5 s');
  sim.time = t0 + 21; assert.equal(sim.angleChecked(p, 'far', angle), false, 'no evidence: reopened after the 20 s reach');
  sim.time = t0;
  rememberLiveIntel(p.intel, { key: 'enemy:x', enemyId: 'x', observerId: p.id, source: 'sight', x: angle.x + 10, z: angle.z, level: angle.level, observed: t0, confidence: .98, uncertainty: .45 }, t0);
  sim.time = t0 + 5; assert.equal(sim.angleChecked(p, 'near', angle), false, 'an enemy seen 10 m away could have reached it in 5 s');
  assert.equal(p.cleared.has('near'), false, 'a lapsed clear is dropped');
});

test('2. reopening reads only what the player knows (hidden enemies moved)', () => {
  const sim = makeSim(202), p = sim.actors.find(a => a.attacking);
  const angle = { x: p.x + 20, z: p.z, level: p.level };
  p.intel = emptyLiveIntel(); p.cleared = new Map([['a', sim.time]]);
  for (const e of sim.actors.filter(a => !a.attacking)) Object.assign(e, { x: angle.x + 1, z: angle.z + 1, level: angle.level });
  sim.time += 5;
  assert.equal(sim.angleChecked(p, 'a', angle), true, 'an unseen enemy next to the angle reopened it');
});

test('3. sight mass is continuous where the confirmed count steps', () => {
  const memory = emptyLiveIntel();
  rememberLiveIntel(memory, { key: 'enemy:y', enemyId: 'y', observerId: 'o', source: 'sight', x: 0, z: 0, observed: 0, confidence: .98, uncertainty: .45 }, 0);
  const at = t => Object.values(assessLiveIntel(memory, t, () => 'A')).find(e => e.identified > 0) ?? { confirmed: 0, sightMass: 0 };
  let step = 0;
  for (let t = 0; t < 3.2; t += .005) if (at(t).confirmed > at(t + .005).confirmed) { step = t; break; }
  assert.ok(step > 0, 'the confirmed count never stepped');
  const before = at(step), after = at(step + .005);
  assert.equal(before.confirmed - after.confirmed, 1, `the count steps at ${step.toFixed(3)} s`);
  assert.ok(Math.abs(before.sightMass - after.sightMass) < .02, `sight mass jumped ${before.sightMass} → ${after.sightMass}`);
  assert.ok(at(0).sightMass > at(6).sightMass && at(6).sightMass > 0, 'sight mass fades with age');
});
