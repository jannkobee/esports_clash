import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSmokeEdgeTradeoff, evaluateSmokeFloodValue } from './fps/fpsLiveSidePriorities.ts';

const flood = change => evaluateSmokeFloodValue({ drive: .6, cover: .8, wave: .5, health: 1, ready: true, smokePushTendency: .5, ...change });

test('a flood is worth more with the team, with cover and with drive, and less when hurt or unready', () => {
  for (const [key, low, high] of [['wave', 0, 1], ['cover', .1, 1], ['drive', 0, 1], ['health', .2, 1], ['ready', false, true], ['smokePushTendency', .1, .9]]) {
    assert.ok(flood({ [key]: high }) > flood({ [key]: low }), key);
  }
  assert.ok(flood({ wave: 0 }) < 0.1, 'going alone rarely pays');
  assert.ok(flood({ wave: 1, drive: .9, cover: 1 }) > 0, 'a wanted, covered team push beats the other approaches');
});

test('teammates going through a smoke raise the pull to cross it', () => {
  const base = { expiringSoon: false, urgent: false, heardDefuseCharge: false, flashGo: false, freshBreachWindow: false, readyAllyForBreach: true, hp: 100,
    ammoReady: true, blinded: 0, isCarrier: false, smokePushTendency: .5, decision: 'site', closeRangeAdvantage: .3, waitAge: .5, remaining: 60 };
  const score = extra => evaluateSmokeEdgeTradeoff({ ...base, ...extra }).crossScore;
  assert.ok(score({ teamFlood: .7, matesCrossing: 1 }) > score({ teamFlood: .7, matesCrossing: 0 }));
  assert.ok(score({ teamFlood: .7, matesCrossing: 0 }) > score({}));
});
