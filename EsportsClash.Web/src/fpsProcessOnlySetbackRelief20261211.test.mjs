// P16 step 2 / P7 step 5 (owner, 2026-12-11): setback is relieved by decision quality only. The round outcome no
// longer relieves winners or burdens losers; the public score reaches the mind through confidence and scorePressure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
const writers = [...src.matchAll(/mentalState\.setback\s*=(?!=)[^;]*;/g)].map((m) => m[0]);

test('setback has exactly two writers: a perceived death and the process review', () => {
  assert.equal(writers.length, 2, writers.join('\n'));
  assert.ok(writers.some((w) => /ally === victim \? \.3 : \.08/.test(w)), 'death writer');
  assert.ok(writers.some((w) => /processDelta \* \.12/.test(w)), 'process relief writer');
});

test('no setback writer reads the round outcome', () => {
  for (const w of writers) {
    assert.ok(!/rewardDelta|setPieceWin|roundClutchWon|wonTeam|p\.team === team/.test(w), w);
  }
  assert.ok(!/setPieceWin \? \.12/.test(src), 'the round-win relief block remains');
});

test('the review relief reads decisionQuality, not overall', () => {
  assert.match(src, /const processDelta = Math\.max\(-\.3, Math\.min\(\.4, \(\(rev\.decisionQuality \?\? 62\) - 62\) \/ 100\)\);/);
});
