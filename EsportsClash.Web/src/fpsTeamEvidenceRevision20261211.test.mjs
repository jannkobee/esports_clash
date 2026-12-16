// P2 (audit §66): the evaluator's bypass reads a team evidence revision driven by what is new to the caller (a contact
// gained, lost, seen again after a gap, moved to another area or floor, or seen by another observer), not by comparing
// per-area counts that fall as a sighting ages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { assessLiveIntel, liveIntelArea, rememberLiveIntel } from './fps/fpsLiveIntel.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `tr-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}
const toLive = (sim, seconds) => { for (let i = 0; i < 20000 && !(sim.phase === 'live' && sim.liveElapsed >= seconds); i++) { sim.step(); sim.drainAudioCues?.(); } };
const team = (sim, attacking) => sim.actors.filter(a => a.attacking === attacking && a.hp > 0);

/** The attackers' caller with only the contacts the test gives it; `revision()` runs one check. */
function setup(seed) {
  const sim = makeSim(seed);
  toLive(sim, 16);
  const allies = team(sim, true), caller = sim.activeCaller(allies);
  caller.intel.contacts = [];
  sim.teamEvidenceRevision(caller);   // the team record forgets what play left in it
  const enemy = team(sim, false)[0];
  const sight = (over = {}) => ({ key: `enemy:${enemy.id}`, enemyId: enemy.id, observerId: caller.id, source: 'sight', x: enemy.x, z: enemy.z, level: enemy.level, observed: sim.time, confidence: .98, uncertainty: .45, ...over });
  const revision = () => sim.teamEvidenceRevision(caller);
  return { sim, caller, allies, enemy, sight, revision };
}
const SEEDS = [101, 202, 303];

test('1. source: the team signature reads the contact revision, not per-area counts', () => {
  const body = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const start = body.indexOf('private teamEvidenceSignature(');
  const signature = body.slice(start, start + body.slice(start).search(/\r?\n  \}\r?\n/));
  assert.ok(start > 0, 'teamEvidenceSignature not found');
  assert.ok(!/\.confirmed|\.identified|sightMass|assessment/.test(signature), 'the team signature still compares area counts');
  assert.match(signature, /this\.teamEvidenceRevision\(p\)/);
});

test('2. a sighting that ages (its confirmed count falls to 0) is not new evidence', () => {
  for (const seed of SEEDS) {
    const { sim, caller, sight, revision } = setup(seed);
    rememberLiveIntel(caller.intel, sight(), sim.time);
    const area = liveIntelArea(sight(), sim.map.intelArea);
    const r0 = revision();
    const before = assessLiveIntel(caller.intel, sim.time, sim.map.intelArea)[area].confirmed;
    sim.time += 3.5;
    const after = assessLiveIntel(caller.intel, sim.time, sim.map.intelArea)[area].confirmed;
    assert.ok(before === 1 && after === 0, `seed ${seed}: the fixture did not age the count (${before} -> ${after})`);
    assert.equal(revision(), r0, `seed ${seed}: an aging sighting advanced the revision`);
  }
});

test('3. a reappearance, a move to another area and a second observer advance it; continuous sight and a duplicate do not', () => {
  for (const seed of SEEDS) {
    const { sim, caller, allies, enemy, sight, revision } = setup(seed);
    rememberLiveIntel(caller.intel, sight(), sim.time);
    let r = revision();
    // Continuous sight: a new observation every 0.5 s at the same place.
    for (let i = 0; i < 4; i++) { sim.time += .5; rememberLiveIntel(caller.intel, sight({ observed: sim.time }), sim.time); assert.equal(revision(), r, `seed ${seed}: continuous sight advanced the revision`); }
    rememberLiveIntel(caller.intel, sight({ observed: sim.time }), sim.time);
    assert.equal(revision(), r, `seed ${seed}: a duplicate report advanced the revision`);
    // Lost for 3 s (still remembered), then seen again at the same place.
    sim.time += 3; revision();
    rememberLiveIntel(caller.intel, sight({ observed: sim.time }), sim.time);
    assert.equal(revision(), ++r, `seed ${seed}: a reappearance did not advance the revision`);
    // Another observer sees the same opponent: corroboration, once.
    const other = allies.find(a => a !== caller);
    sim.time += .4; rememberLiveIntel(caller.intel, sight({ observed: sim.time, observerId: other.id }), sim.time);
    assert.equal(revision(), ++r, `seed ${seed}: a second observer did not advance the revision`);
    sim.time += .4; rememberLiveIntel(caller.intel, sight({ observed: sim.time, observerId: other.id }), sim.time);
    assert.equal(revision(), r, `seed ${seed}: the same second observer advanced it again`);
    // Seen in another area.
    const here = liveIntelArea(enemy, sim.map.intelArea);
    const node = sim.map.navNodes.find(n => liveIntelArea(n, sim.map.intelArea) !== here);
    sim.time += .4; rememberLiveIntel(caller.intel, sight({ observed: sim.time, x: node.x, z: node.z, level: node.level }), sim.time);
    assert.equal(revision(), ++r, `seed ${seed}: a move to another area did not advance the revision`);
  }
});

test('4. the bypass follows the revision: an aged count waits for the cadence, a reappearance answers', () => {
  for (const seed of SEEDS) {
    const { sim, caller, allies, sight } = setup(seed);
    rememberLiveIntel(caller.intel, sight(), sim.time);
    sim.nextOpportunityAt[caller.team] = -1; sim.callFromInformation(caller, allies); caller.planAssessmentAt = undefined;
    const pass = () => { sim.nextOpportunityAt[caller.team] = sim.time + 1; sim.callFromInformation(caller, allies); return sim.nextOpportunityAt[caller.team] !== sim.time + 1; };
    sim.time += 3.5;
    // Only the aging differs from the pass: hold every other signature term where the pass left it.
    sim.utilitySignals[caller.team] = sim.utilitySignals[caller.team].filter(s => s.at <= sim.time - 3.5);
    assert.equal(pass(), false, `seed ${seed}: an aged sighting caused a pass`);
    rememberLiveIntel(caller.intel, sight({ observed: sim.time }), sim.time);
    assert.equal(pass(), true, `seed ${seed}: a reappearance waited for the cadence`);
  }
});
