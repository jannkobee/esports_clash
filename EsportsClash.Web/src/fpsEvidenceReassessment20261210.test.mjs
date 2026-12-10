// Wave 1 increment 2 (P2, docs/fps-ai-wave1-gapcheck-20261210.md §3): the tactical evaluator answers any change in the
// caller's lawful team evidence before its 1.25 s cadence, never its own order, and keeps evidence that arrived in a pause.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { assessLiveIntel, rememberLiveIntel } from './fps/fpsLiveIntel.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `er-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}
const toLive = (sim, seconds) => { for (let i = 0; i < 20000 && !(sim.phase === 'live' && sim.liveElapsed >= seconds); i++) { sim.step(); sim.drainAudioCues?.(); } };
const team = (sim, attacking) => sim.actors.filter(a => a.attacking === attacking && a.hp > 0);
/** Run one evaluator call for the side's active caller with the cadence not due; true when a pass ran. */
function call(sim, attacking) {
  const allies = team(sim, attacking), caller = sim.activeCaller(allies);
  sim.nextOpportunityAt[caller.team] = sim.time + 1;   // cadence not due; a pass moves it to time + 1.25
  sim.callFromInformation(caller, allies);
  return sim.nextOpportunityAt[caller.team] !== sim.time + 1;
}
/** Run a pass with the cadence due (setup), and close the reassessment pause it may open. */
function forcePass(sim, caller) {
  sim.nextOpportunityAt[caller.team] = -1;
  sim.callFromInformation(caller, team(sim, caller.attacking));
  assert.ok(sim.nextOpportunityAt[caller.team] > sim.time, 'the forced pass did not run');
  caller.planAssessmentAt = undefined;
}
/** A sim at `seconds` of live play with the attackers' caller just past a pass, so the cadence is not due. */
function justPassed(seed, seconds) {
  const sim = makeSim(seed);
  toLive(sim, seconds);
  const allies = team(sim, true), caller = sim.activeCaller(allies);
  caller.planAssessmentAt = undefined;
  forcePass(sim, caller);   // a pass that changes the plan opens the caller's reassessment pause (tested in 3); closed here
  return { sim, caller };
}

test('1. a public kill answers before the cadence; nothing new waits for it', () => {
  for (const seed of [101, 202, 303]) {
    const quiet = justPassed(seed, 16);
    assert.equal(call(quiet.sim, true), false, `seed ${seed}: a pass ran with no new evidence`);
    const kill = justPassed(seed, 16);
    const victim = team(kill.sim, false)[0];
    kill.sim.confirmedDeaths.add(victim.id);   // the kill feed is public (owner, 2026-12-10)
    assert.equal(call(kill.sim, true), true, `seed ${seed}: a kill on the feed waited for the cadence`);
  }
});

test('1b. a re-sighting at the same place answers; a duplicate report does not', () => {
  let checked = 0;
  for (const seed of [101, 202, 303]) {
    const { sim, caller } = justPassed(seed, 16);
    const enemy = team(sim, false).find(e => !caller.intel.contacts.some(c => c.enemyId === e.id && sim.time - c.observed < 5));
    if (!enemy) continue;
    const sighting = observed => ({ key: `enemy:${enemy.id}`, enemyId: enemy.id, observerId: caller.id, source: 'sight', x: enemy.x, z: enemy.z, level: enemy.level, observed, confidence: .98, uncertainty: .45 });
    rememberLiveIntel(caller.intel, sighting(sim.time - 5), sim.time);   // an older sighting of this opponent, already answered
    forcePass(sim, caller);
    rememberLiveIntel(caller.intel, sighting(sim.time - 5), sim.time);   // the same report again
    assert.equal(call(sim, true), false, `seed ${seed}: a duplicate report caused a pass`);
    rememberLiveIntel(caller.intel, sighting(sim.time), sim.time);       // seen again, same place, same count
    assert.equal(call(sim, true), true, `seed ${seed}: a fresh sighting at the same place waited for the cadence`);
    checked++;
  }
  assert.ok(checked >= 2, `only ${checked} seeds had an unseen opponent to use`);
});

test('2. the evaluator\'s own order never counts as evidence', () => {
  const body = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const start = body.indexOf('private teamEvidenceSignature(');
  const end = body.indexOf('\n  }\n', start);
  assert.ok(start > 0 && end > start, 'teamEvidenceSignature not found');
  const signature = body.slice(start, end);
  assert.ok(!/informationOrders|\.order\b|opportunityPending|callerId/.test(signature), 'the team evidence signature reads the team order');
  for (const seed of [101, 202]) {
    const { sim } = justPassed(seed, 16);
    let passes = 0;
    for (let i = 0; i < 6; i++) passes += call(sim, true) ? 1 : 0;   // no time passes, nothing is observed
    assert.equal(passes, 0, `seed ${seed}: the evaluator re-ran ${passes} times on its own order`);
  }
});

test('3. evidence that arrives during a reassessment pause still answers once the pause ends', () => {
  for (const seed of [101, 202, 303]) {
    const { sim, caller } = justPassed(seed, 16);
    caller.planAssessmentAt = sim.time + 5;
    sim.confirmedDeaths.add(team(sim, false)[0].id);
    assert.equal(call(sim, true), false, `seed ${seed}: a pass ran inside the pause`);
    caller.planAssessmentAt = undefined;
    assert.equal(call(sim, true), true, `seed ${seed}: the evidence from the pause was lost`);
  }
});

test('4. defenders\' team evidence reads what they know, not the device or opponents they have not seen (twins)', () => {
  for (const seed of [101, 202, 303]) {
    const a = makeSim(seed), b = makeSim(seed);
    toLive(a, 16); toLive(b, 16);
    const sig = sim => {
      const allies = team(sim, false), caller = sim.activeCaller(allies);
      return sim.teamEvidenceSignature(caller, allies, assessLiveIntel(caller.intel, sim.time, sim.map.intelArea));
    };
    const before = sig(b);
    assert.equal(before, sig(a));
    if (b.bomb.status === 'carried') { b.bomb.status = 'dropped'; for (const t of b.actors) t.bomb = false; }
    for (const t of team(b, true)) { t.x += 3; t.z += 3; }   // moved without a step: nobody perceives it
    assert.equal(sig(b), before, `seed ${seed}: the defenders' evidence read hidden truth`);
  }
});
