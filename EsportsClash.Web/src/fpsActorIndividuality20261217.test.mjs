// ActorBrain Phase 1 (owner, 2026-12-17): individuality. Scored choices are drawn from each player's round-stable
// preference noise instead of taken by argmax (RM-P0-2), the mental execution channels come from each player's temperament and attributes
// (RM-P1-3), and every tendency the simulation reads exists in the v4 catalog. Decision tests are properties.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chooseLiveApproach } from './fps/fpsLiveBrain.ts';
import { selectSmartDefenseHold } from './fps/fpsSpatialAwareness.ts';
import { evaluateLiveTacticalOpportunities } from './fps/fpsLiveOpportunities.ts';
import { fpsMentalChannels } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FONTESSA_MAP_RUNTIME as map } from './fps/fpsLiveMap.ts';
import { generatedTacticalProfile } from './fps/fpsLiveMapCandidates.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';
import catalog from './fps/fps-player-tendencies-v4.json' with { type: 'json' };

const SEEDS = Array.from({ length: 60 }, (_, i) => 1000 + i * 7919);
const site = map.definition.sites.A;

// Four plays with close scores, as the tactical ranker produces them.
const candidates = [
  { key: 'p:a', point: { x: site.x + 9, z: site.z + 4 }, purpose: 'entry' },
  { key: 'p:b', point: { x: site.x - 9, z: site.z + 4 }, purpose: 'clear' },
  { key: 'p:c', point: { x: site.x + 3, z: site.z - 8 }, purpose: 'control' },
  { key: 'p:d', point: { x: site.x - 4, z: site.z - 9 }, purpose: 'flank' },
];
const scores = new Map([['p:a', 2.0], ['p:b', 1.8], ['p:c', 1.6], ['p:d', 0.4]]);
const approachContext = extra => ({
  position: { x: site.x, z: site.z + 30 }, role: 'support', remaining: 90, judgment: .5,
  allies: [], beliefs: [], committed: false, visited: new Set(), execute: true,
  tacticalScores: scores, ...extra,
});
const noRandom = () => { throw new Error('the scored branch must not consume the RNG'); };
const share = (picks, key) => picks.filter(k => k === key).length / picks.length;

test('T approaches: a scored play is drawn per player and round, stable on quiet thinks, and argmax without one', () => {
  const pick = extra => chooseLiveApproach(candidates, approachContext(extra), noRandom).key;
  assert.equal(pick({}), 'p:a', 'no preference draw keeps the best play');
  const drawn = SEEDS.map(seed => pick({ preference: { seed, temperature: .42 } }));
  assert.ok(new Set(drawn).size >= 3, `plays vary across episodes (${[...new Set(drawn)]})`);
  assert.ok(share(drawn, 'p:a') > share(drawn, 'p:c'), 'better plays stay more likely');
  assert.ok(share(drawn, 'p:d') < .05, 'a clearly worse play is rare');
  for (const seed of SEEDS.slice(0, 10))
    assert.equal(pick({ preference: { seed, temperature: .42 } }), pick({ preference: { seed, temperature: .42 } }),
      'a quiet think in the same episode keeps the play');
  // Sharper decision-makers vary less.
  const sharp = SEEDS.map(seed => pick({ preference: { seed, temperature: .2 } }));
  const loose = SEEDS.map(seed => pick({ preference: { seed, temperature: .8 } }));
  assert.ok(share(sharp, 'p:a') > share(loose, 'p:a'), 'lower temperature concentrates on the best play');
});

test('CT holds: drawn per episode when one is given, unchanged without one', () => {
  const holds = [
    { x: site.x + 6, z: site.z + 2 }, { x: site.x - 6, z: site.z + 2 }, { x: site.x + 2, z: site.z - 6 },
    { x: site.x - 3, z: site.z + 7 }, { x: site.x + 7, z: site.z - 4 },
  ];
  const ctx = extra => ({
    actor: { id: 'ct-1', slot: 0, x: site.x, z: site.z }, site: 'A', round: 3, holds,
    entries: generatedTacticalProfile(map).A.entries, mates: [], ...extra,
  });
  const key = point => `${point.x.toFixed(2)}:${point.z.toFixed(2)}`;
  const argmax = key(selectSmartDefenseHold(ctx({}), map));
  assert.equal(key(selectSmartDefenseHold(ctx({ episode: { seed: 1, temperature: 1e-4 } }), map)), argmax,
    'a near-zero temperature reproduces the best hold');
  const warm = SEEDS.map(seed => key(selectSmartDefenseHold(ctx({ episode: { seed, temperature: 3 } }), map)));
  const cold = SEEDS.map(seed => key(selectSmartDefenseHold(ctx({ episode: { seed, temperature: .05 } }), map)));
  assert.ok(new Set(warm).size >= 2, 'holds vary across episodes');
  assert.ok(share(cold, argmax) >= share(warm, argmax), 'lower temperature concentrates on the best hold');
});

test('team calls: the caller draws among eligible calls per episode', () => {
  const empty = () => ({ strength: 0, confirmed: 0, identified: 0, corroborated: false });
  const siteRow = s => ({ site: s, near: 0, supported: false, ready: 2, travelSeconds: 4, carrierSeconds: 4,
    splitReady: false, utility: 2, uncertainty: .7, delayed: false, defenders: 1, availableResponders: 2 });
  const ctx = extra => ({ attacking: true, planted: false, bombCarried: true, currentSite: 'A', remaining: 70,
    alive: 5, enemies: 5, assessment: { A: empty(), B: empty(), Mid: empty() }, sites: [siteRow('A'), siteRow('B')],
    midControlled: false, recentLosses: 0, activeDefuse: false,
    identity: { aggression: .5, structure: .5, adaptation: .5, information: .5, patience: .5, economy: .5 }, ...extra });
  const best = evaluateLiveTacticalOpportunities(ctx({})).selected.id;
  const drawn = SEEDS.map(seed => evaluateLiveTacticalOpportunities(ctx({ episode: { seed, temperature: .9 } })).selected);
  assert.ok(new Set(drawn.map(o => o.id)).size >= 2, 'calls vary across caller episodes');
  assert.ok(drawn.every(o => o.eligible), 'a drawn call is always eligible');
  const sharp = SEEDS.map(seed => evaluateLiveTacticalOpportunities(ctx({ episode: { seed, temperature: .05 } })).selected.id);
  assert.ok(share(sharp, best) >= share(drawn.map(o => o.id), best), 'sharper callers vary less');
});

test('mental channels come from temperament and attributes, and the simulation reads them', () => {
  const base = { playstyle: 'BALANCED', mindset: 'TEAM_FIRST', decisionStyle: 'ADAPTIVE', id: 'x', name: 'x' };
  const values = { positioning: 5.5, entry: 5.5 };
  const at = (temperament, extra = {}) => fpsMentalChannels({ ...base, temperament, ...extra }, values);
  assert.ok(at('ICE_COLD').composure > at('STEADY').composure && at('STEADY').composure > at('VOLATILE').composure);
  assert.ok(at('ICE_COLD').resilience > at('VOLATILE').resilience);
  const sharp = fpsMentalChannels({ ...base, temperament: 'STEADY' }, { positioning: 9, entry: 9 });
  const slow = fpsMentalChannels({ ...base, temperament: 'STEADY' }, { positioning: 2, entry: 2 });
  assert.ok(sharp.concentration > slow.concentration && sharp.stamina > slow.stamina);
  assert.ok(at('STEADY').adaptability > at('STEADY', { decisionStyle: 'METHODICAL' }).adaptability);

  const f = fixture(42, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), 42, f.identity, { skillProfiles: f.profiles });
  const seen = { composure: new Set(), concentration: new Set() };
  for (const actor of sim.actors) {
    const expected = fpsMentalChannels(f.identity.players[actor.id].personality, actor.profile.values);
    for (const channel of ['composure', 'resilience', 'concentration', 'stamina', 'adaptability'])
      assert.equal(sim.skill(actor, channel, .5), expected[channel], `${channel} reaches the simulation`);
    seen.composure.add(expected.composure);
    seen.concentration.add(expected.concentration.toFixed(3));
  }
  assert.ok(seen.concentration.size >= 3, 'players differ in concentration');
});

test('every tendency the simulation reads is defined in the v4 catalog', () => {
  const defined = new Set([...catalog.individualCategories, ...catalog.iglCategories]
    .flatMap(c => c.tendencies.map(t => t.key ?? t)));
  const sim = fs.readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const read = [...sim.matchAll(/this\.tVal\(\s*[\w.]+\s*,\s*"(\w+)"/g)].map(m => m[1]);
  const tactics = fs.readFileSync(new URL('./fps/fpsLiveTactics.ts', import.meta.url), 'utf8');
  read.push(...[...tactics.matchAll(/tUnit\('(\w+)'\)/g)].map(m => m[1]));
  assert.ok(read.length > 100, 'the scan finds the reads');
  const missing = [...new Set(read)].filter(key => !defined.has(key));
  assert.deepEqual(missing, [], 'unknown keys silently read as 0.5');
});
