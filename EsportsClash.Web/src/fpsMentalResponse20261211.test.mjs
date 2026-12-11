// P7 (Wave 5): losses reach confidence once, and the response to strain has a personality-specific direction:
// frustration presses, anxiety holds, composure damps both. Biases act on scores; attributes never change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { scoreTacticalActions, fpsMentalResponse, validateFpsPersonality, fpsBehaviorPreferences } from './fps/fpsIdentity.ts';
import { createFpsPrng } from './fps/fpsSimulationEngine.ts';
import { liveTacticWeights, LIVE_TACTIC_CHOICES } from './fps/fpsLiveTactics.ts';

const cards = Array.from({ length: 10 }, (_, i) => ({ id: `mental-${i}`, name: `Alias ${i}`, stats: { rifling: 55, sniping: 50, entry: 60, utility: 60, positioning: 60, shotcalling: 60 } }));
const ctx = createFpsIdentityContext(cards.slice(0, 5), cards.slice(5));
const team = ctx.teams.blue, base = ctx.players[cards[0].id];
const personality = (overrides) => validateFpsPersonality({ temperament: 'VOLATILE', playstyle: 'AGGRESSIVE', mindset: 'INDIVIDUALIST', decisionStyle: 'INSTINCTIVE', ...overrides });
const frustrated = personality({});
const anxious = personality({ playstyle: 'PASSIVE', decisionStyle: 'METHODICAL' });
const ACTIONS = ['pressure', 'prepare', 'coordinate', 'improvise', 'react', 'probe', 'save'];

function shares(persona, state, values) {
  const candidates = ACTIONS.map((action, i) => ({ action, legal: true, tacticalValue: values[i], instruction: .5 }));
  const scored = scoreTacticalActions({ ...base, personality: persona }, { triggers: new Set(), confidence: .5, fatigue: 0, ...state }, team.coach, team.plan, team.chemistry, candidates);
  return Object.fromEntries(scored.map((s) => [s.action, s.probability]));
}

test('losses enter confidence once: the decide and caller confidences read the score, never the loss streak (source)', () => {
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const confidences = sim.match(/confidence:clamp\([^\n]*?\.1,\.9\)/g) ?? [];
  assert.equal(confidences.length, 2, 'decide and the caller each build one confidence');
  for (const c of confidences) {
    assert.ok(!/losses/.test(c), `confidence still reads the loss streak: ${c}`);
    assert.match(c, /scorePressure/);
  }
  // The scorer itself has no second loss channel: the same confidence gives the same scores whatever the streak is called.
  const values = [.4, .2, .3, 0, .1, .2, -.5];
  assert.deepEqual(shares(frustrated, { confidence: .3 }, values), shares(frustrated, { confidence: .3, losses: 4 }, values));
});

test('after the same setback, frustration raises pressure and anxiety raises holding (multi-seed)', () => {
  const random = createFpsPrng(7211);
  let checked = 0;
  for (let seed = 0; seed < 60; seed++) {
    const values = ACTIONS.map(() => (random() - .5) * 1.4);
    const calm = { setback: 0, confidence: .5, triggers: new Set() };
    const struck = { setback: .8, confidence: .35, triggers: new Set() }; // same evidence: only the strain differs
    const f0 = shares(frustrated, calm, values), f1 = shares(frustrated, struck, values);
    const a0 = shares(anxious, calm, values), a1 = shares(anxious, struck, values);
    assert.ok(f1.pressure > f0.pressure, `seed ${seed}: frustrated pressure ${f0.pressure} -> ${f1.pressure}`);
    assert.ok(a1.pressure < a0.pressure, `seed ${seed}: anxious pressure ${a0.pressure} -> ${a1.pressure}`);
    assert.ok(a1.prepare + a1.save > a0.prepare + a0.save, `seed ${seed}: anxious holding did not rise`);
    assert.ok(f1.prepare + f1.save < f0.prepare + f0.save, `seed ${seed}: frustrated holding did not fall`);
    checked++;
  }
  assert.equal(checked, 60);
});

test('composure shrinks the response; an unstrained winner leans forward whatever the personality', () => {
  for (const persona of [frustrated, anxious]) {
    const prefs = fpsBehaviorPreferences(persona);
    const strain = { setback: .7, confidence: .3, pressure: true };
    const loose = fpsMentalResponse(prefs, { ...strain, composure: .1 }), steady = fpsMentalResponse(prefs, { ...strain, composure: .95 });
    const size = (r) => Object.values(r.actions).reduce((sum, v) => sum + Math.abs(v), 0) + Math.abs(r.variation) + Math.abs(r.caution);
    assert.ok(size(steady) < size(loose) * .6, `composure did not damp ${persona.playstyle}`);
    assert.equal(Math.sign(steady.actions.pressure), Math.sign(loose.actions.pressure), 'composure changes size, not direction');
    const winning = fpsMentalResponse(prefs, { setback: 0, confidence: .85, pressure: false, composure: .5 });
    assert.ok(winning.actions.pressure > 0);
    for (const v of [...Object.values(loose.actions), loose.variation, loose.caution]) assert.ok(Math.abs(v) <= .6);
  }
  // A steady temperament responds less than a volatile one.
  const strain = { setback: .7, confidence: .3, pressure: true, composure: .5 };
  const calm = fpsMentalResponse(fpsBehaviorPreferences(personality({ temperament: 'ICE_COLD' })), strain);
  const hot = fpsMentalResponse(fpsBehaviorPreferences(frustrated), strain);
  assert.ok(Math.abs(calm.actions.pressure) < Math.abs(hot.actions.pressure));
});

test('strain never writes into attributes, personality or the identity record', () => {
  const player = structuredClone({ ...base, personality: frustrated });
  const before = JSON.stringify(player);
  const candidates = ACTIONS.map((action) => ({ action, legal: true, tacticalValue: 0, instruction: .5 }));
  for (let i = 0; i < 50; i++) {
    scoreTacticalActions(player, { triggers: new Set(['setback', 'pressure']), confidence: .1, fatigue: 0, setback: i / 50, composure: .2 }, team.coach, team.plan, team.chemistry, candidates);
  }
  assert.equal(JSON.stringify(player), before);
  assert.equal(JSON.stringify(team.chemistry), JSON.stringify(ctx.teams.blue.chemistry));
});

test('a strained caller\'s archetype weights follow personality: structured narrows, improvisational varies, anxious turns cautious', () => {
  const history = [
    { round: 1, attackTeam: 'red', attackSite: 'A', tactic: 'rush_a', bombPlanted: true, winner: 'blue', firstBloodSite: 'A' },
    { round: 2, attackTeam: 'red', attackSite: 'A', tactic: 'rush_a', bombPlanted: true, winner: 'blue', firstBloodSite: 'A' },
  ];
  const share = (mental, tactic) => { const w = liveTacticWeights(history, 'red', false, undefined, undefined, undefined, undefined, mental); return w[LIVE_TACTIC_CHOICES.indexOf(tactic)] / w.reduce((a, b) => a + b, 0); };
  const strain = { setback: .8, confidence: .3, pressure: false, composure: .3 };
  const anxiousCaller = fpsMentalResponse(fpsBehaviorPreferences(anxious), strain);
  assert.ok(anxiousCaller.caution > 0);
  assert.ok(share(anxiousCaller, 'default_pick') > share(undefined, 'default_pick'));
  assert.ok(share(anxiousCaller, 'rush_b') < share(undefined, 'rush_b'));
  const improvisational = fpsMentalResponse(fpsBehaviorPreferences(personality({ decisionStyle: 'ADAPTIVE', playstyle: 'BALANCED' })), strain);
  const structured = fpsMentalResponse(fpsBehaviorPreferences(personality({ decisionStyle: 'METHODICAL', playstyle: 'BALANCED' })), strain);
  assert.ok(improvisational.variation > 0 && structured.variation < 0);
  // Variation scales the conditioning term: the improvisational caller moves further off the answered area than the structured one.
  assert.ok(share({ ...improvisational, caution: 0 }, 'rush_a') < share({ ...structured, caution: 0 }, 'rush_a'));
});

test('teammate losses lower call acceptance transiently through setback (source)', () => {
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const trust = sim.match(/trustInIgl:[^\n]*/)?.[0] ?? '';
  assert.match(trust, /leadershipAcceptance\*\(1-\.35\*p\.mentalState\.setback\)/);
  assert.ok(!/chemistry\.leadershipAcceptance\s*=/.test(sim), 'acceptance must not be written back');
});
