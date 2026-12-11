// P15 step 2 (owner, 2026-12-11): estimation noise in the episode draw scales with decision-making; the documented
// 0.42 temperature holds at average skill.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FPS_IDENTITY_BALANCE, fpsDecisionTemperature } from './fps/fpsIdentity.ts';
import { selectFpsEpisodeOption } from './fps/fpsDecisionEpisode.ts';

test('the temperature is the documented 0.42 at average skill and falls as skill rises', () => {
  assert.equal(FPS_IDENTITY_BALANCE.temperature, .42);
  assert.ok(Math.abs(fpsDecisionTemperature(.5) - .42) < 1e-12);
  let prev = Infinity;
  for (let dm = 0; dm <= 1.0001; dm += .1) {
    const t = fpsDecisionTemperature(dm);
    assert.ok(t > 0 && t < prev, `strictly decreasing at ${dm.toFixed(1)}`);
    prev = t;
  }
  assert.ok(fpsDecisionTemperature(0) <= .42 * 1.31 && fpsDecisionTemperature(1) >= .42 * .69, 'bounded near 0.7x–1.3x');
  assert.equal(fpsDecisionTemperature(-3), fpsDecisionTemperature(0), 'clamped below');
  assert.equal(fpsDecisionTemperature(4), fpsDecisionTemperature(1), 'clamped above');
});

test('over many episodes a weak decider picks the best option less often than a sharp one, and both pick it sometimes', () => {
  const options = [{ k: 'best', s: .3 }, { k: 'b', s: 0 }, { k: 'c', s: -.1 }, { k: 'd', s: -.25 }];
  const bestRate = (dm) => {
    let n = 0;
    for (let seed = 1; seed <= 2000; seed++) if (selectFpsEpisodeOption(options, (o) => o.s, (o) => o.k, fpsDecisionTemperature(dm), seed * 2654435761 >>> 0).k === 'best') n++;
    return n / 2000;
  };
  const weak = bestRate(.15), avg = bestRate(.5), sharp = bestRate(.85);
  assert.ok(weak < avg && avg < sharp, `best-option rate rises with skill (${weak}, ${avg}, ${sharp})`);
  assert.ok(weak > .1 && sharp < .95, 'no player always or never picks the best option');
});

test('source: both live 0.42 draws use the skill-scaled temperature', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/selectFpsEpisodeOption\([^;]*FPS_IDENTITY_BALANCE\.temperature/.test(src), 'a draw still uses the flat temperature');
  assert.equal((src.match(/fpsDecisionTemperature\(judgment\)/g) ?? []).length, 2);
});
