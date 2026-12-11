// P8.3 remainder (2026-12-11): the area, sniper-lane and hold readers weigh observed rounds by recency instead of
// switching on at a sample count, and their readers scale by that weight instead of gating on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recordFpsOpponentPattern, knownFpsTendency, knownFpsSniperTendency, knownFpsPattern, fpsPatternRecencyWeight } from './fps/fpsOpponentPatterns.ts';

const sighting = (round, over = {}) => ({ key: 'enemy:k', enemyId: 'k', observerId: 'o', source: 'sight', x: 20, z: 10, observed: round * 100, confidence: .9, uncertainty: .5, ...over });

test('confidence rises with distinct rounds, falls with their age, and ignores repeats within a round', () => {
  const build = (rounds) => { const p = []; for (const r of rounds) for (let k = 0; k < 5; k++) recordFpsOpponentPattern(p, sighting(r), r, 12); return p; };
  const at = (rounds, now) => knownFpsTendency(build(rounds), now)?.confidence ?? 0;
  assert.ok(at([5], 6) > 0, 'one shown round is weak evidence, not nothing');
  assert.ok(at([4, 5], 6) > at([5], 6));
  assert.ok(at([3, 4, 5], 6) > at([4, 5], 6));
  assert.ok(at([5], 6) > at([2], 6), 'an older round weighs less');
  assert.equal(at([5], 13), 0, 'outside the window it is forgotten');
  assert.ok(at([1, 2, 3, 4, 5], 6) <= .8);
  assert.equal(fpsPatternRecencyWeight([5, 5, 5], 6), fpsPatternRecencyWeight([5], 6));
});

test('sniper-lane and hold readers are continuous: more rounds and nearer holds score higher, with no count or radius cut-off', () => {
  const lane = (rounds) => {
    const p = [];
    for (const r of rounds) recordFpsOpponentPattern(p, sighting(r, { weaponHint: 'sniper', x: -24, z: 18 }), r, 14, () => 'A', true);
    return knownFpsSniperTendency(p, 6, () => 'A');
  };
  assert.ok(lane([5])?.point, 'one shown round already names the lane');
  assert.ok(lane([4, 5]).confidence > lane([5]).confidence);
  const holds = []; for (const r of [3, 4, 5]) recordFpsOpponentPattern(holds, sighting(r), r, 12);
  const near = knownFpsPattern(holds, { x: 20, z: 0 }, 6), far = knownFpsPattern(holds, { x: 20, z: -30 }, 6);
  assert.ok(near && far, 'a hold 40 m away is still known, only weaker');
  assert.ok(near.confidence > far.confidence);
  const fewer = []; recordFpsOpponentPattern(fewer, sighting(5), 5, 12);
  assert.ok(knownFpsPattern(fewer, { x: 20, z: 0 }, 6).confidence < near.confidence);
});

test('readers scale by the weight instead of gating on counts, skill or a fixed clock (source scan)', () => {
  const patterns = readFileSync(new URL('./fps/fpsOpponentPatterns.ts', import.meta.url), 'utf8');
  assert.ok(!/samples>=2|length>=3|\)<25\)/.test(patterns), 'a count or radius cut-off remains in a reader');
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/tendency\.early>=2/.test(sim), 'early-tendency count gates remain');
  assert.ok(!/informationReading", 0\) > \.5 && this\.map\.sightline\(p, pattern\)/.test(sim), 'skill gate on the observed hold remains');
  assert.ok(!/sniperTendency\?\.point&&p\.smoke&&this\.liveElapsed<28/.test(sim), 'fixed clock gate on the anti-sniper smoke remains');
  assert.match(sim, /sniperTendency\.confidence/);
});
