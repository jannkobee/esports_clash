// Wave 3 (P12 steps 2–3; owner, 2026-12-10): the duty allocator's CT home-borrow rule is a scored value, and duty
// travel is walkable route time to generated corridors, not straight-line distance to authored entries.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FPS_CT_POSITIONS, fpsBehaviorPreferences, validateFpsPersonality } from './fps/fpsPlayerArchitecture.ts';
import { assignFpsRoundDuties } from './fps/fpsRoundResponsibilities.ts';

const prefs = () => fpsBehaviorPreferences(validateFpsPersonality({ temperament: 'STEADY', playstyle: 'BALANCED', mindset: 'TEAM_FIRST', decisionStyle: 'ADAPTIVE' }));
const attrs = (v = .6) => ({ rifling: v, sniping: v, entry: v, utility: v, positioning: v, shotcalling: v });
const ctPlayer = (i, home, rotation) => ({ id: `c${i}`, slot: i, position: FPS_CT_POSITIONS[i], isIgl: FPS_CT_POSITIONS[i] === 'CT_IGL', hp: 100,
  weapon: 'rifle', bomb: false, smoke: 1, flash: 1, incendiary: 0, he: 0, home, attributes: attrs(),
  tendency: k => k === 'rotationProactivity' ? rotation : .5, preferences: prefs() });
/** Three defenders all homed on B; A has nobody. */
const onlyB = rotation => [0, 1, 2].map(i => ctPlayer(i + 1, 'B', rotation));
const coversA = (team, siteThreat) => assignFpsRoundDuties(team, { side: 'ct', phase: 'opening', leader: () => .5, leaderIsIgl: true, structure: .5, freedom: .5, siteThreat })
  .some(r => r.duty === 'anchor' && r.home === 'A');

test('1. the more lawful evidence on the empty site, the more often it is covered (direction over 11 rotation tendencies)', () => {
  const rate = threatA => Array.from({ length: 11 }, (_, k) => coversA(onlyB(k / 10), { A: threatA, B: 1 })).filter(Boolean).length;
  const rates = [0, .5, 1, 1.5, 2].map(rate);
  for (let i = 1; i < rates.length; i++) assert.ok(rates[i] >= rates[i - 1], `coverage fell as evidence on A grew: ${rates}`);
  assert.ok(rates.at(-1) > rates[0], `coverage did not respond to evidence: ${rates}`);
});

test('2. no forced anchor: with every attacker seen at the home site, the empty site is left for some players (direction)', () => {
  const left = Array.from({ length: 11 }, (_, k) => !coversA(onlyB(k / 10), { A: 0, B: 2.5 })).filter(Boolean).length;
  assert.ok(left > 0, 'an empty site is still always covered, whatever the evidence');
  const neutral = Array.from({ length: 11 }, (_, k) => coversA(onlyB(k / 10), { A: 0, B: 0 })).filter(Boolean).length;
  assert.ok(neutral > 5, `with no evidence the empty site should be covered in most cases (${neutral}/11)`);
});

test('3. no borrow block remains; duty travel is route time to generated corridors (source)', () => {
  const alloc = readFileSync(new URL('./fps/fpsRoundResponsibilities.ts', import.meta.url), 'utf8');
  assert.ok(!/never strips|pool\.length < 2|homes\.set\(/.test(alloc), 'the home-borrow rule is still present');
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const duties = sim.match(/private refreshRoundDuties[\s\S]*?\n  }\n/)[0];
  assert.ok(!/tactical\[this\.site\]\.entries/.test(duties), 'duties still read authored entries');
  assert.ok(!/lane\.map\(pt=>distance\(p,pt\)\)/.test(duties), 'duty travel is still straight-line distance');
  assert.match(duties, /discoverSiteCorridors/);
  assert.match(duties, /pathLength\(p,pt\)\/LIVE_RUN_SPEED/);
  assert.match(duties, /siteThreat:/);
});
