import assert from 'node:assert/strict';
import test from 'node:test';
import { liveScorePressure } from './fps/fpsDetailedExecution.ts';
import { evaluateLiveContactPosition } from './fps/fpsLiveSidePriorities.ts';
import { evaluateLiveExecuteOpportunity } from './fps/fpsLiveExecuteOpportunity.ts';
import { createProRoundTracker, evaluateProRound, recordProObjectivePlay } from './fps/fpsLiveProEvaluator.ts';

test('a fresh injury favors cover, with less impact on confident players and supported peeks', () => {
  const contact = {
    visibleContact: 1, confidence: 1, readiness: 1, support: 0, danger: .8, health: 1,
    commitment: 0, initiative: .3, repeatCost: 0, taskCost: 0, returnMomentum: .3, coverAvailability: .85,
  };
  const margin = changes => {
    const { fight, reset } = evaluateLiveContactPosition({ ...contact, ...changes });
    return fight - reset;
  };
  assert.ok(margin({ health: .18 }) < margin({ health: 1 }) - .6);
  assert.ok(margin({ health: .18, support: .85 }) > margin({ health: .18 }) + .35);
  assert.ok(margin({ health: .18, initiative: .85 }) > margin({ health: .18, initiative: .2 }) + .25);
});

test('a fast entry can convert cover and trade support despite a numbers deficit', () => {
  const entry = {
    entryReady: true, entryNear: true, supportCount: 2, grouped: 3, allies: 3, carrierReady: true,
    carrierSeconds: 4, remaining: 70, knownDefenders: 1, pressure: .5, quiet: false, utilityCount: 4,
    smokeCount: 2, coverCount: 1, utilityAge: 3, aggression: .5, utilityPreference: .5, prior: 'prepared',
  };
  assert.equal(evaluateLiveExecuteOpportunity({ ...entry, advantage: -2 }).releaseNow, true);
  assert.equal(evaluateLiveExecuteOpportunity({ ...entry, advantage: -2, coverCount: 0 }).releaseNow, false);
});

test('score pressure depends on match stakes, composure, and resilience', () => {
  assert.ok(liveScorePressure(14, 15, 16, 3, .2, .2) > liveScorePressure(4, 5, 16, 3, .2, .2) + .6);
  assert.ok(liveScorePressure(14, 15, 16, 3, .8, .2) < liveScorePressure(14, 15, 16, 3, .2, .2) - .2);
  assert.ok(liveScorePressure(9, 12, 16, 4, .5, .9) < liveScorePressure(9, 12, 16, 4, .5, .1) - .15);
});

test('a 1v3 has visible round grade value after the kill term caps, and won site plays credit contributors', () => {
  const tracker = createProRoundTracker(9, [{ id: 'entry', name: 'Entry', team: 'blue' }]);
  recordProObjectivePlay(tracker, 'entry');
  const review = changes => evaluateProRound(tracker, 'blue', { blue: .5, red: .5 }, {
    entry: { cs2: { score100: 65 }, roundKast: true, roundKills: 3, ...changes },
  })[0];
  const base = review({});
  const won = review({ setPieceWin: true });
  const clutch = review({ setPieceWin: true, roundClutchWon: true, clutchOpponents: 3 });
  assert.ok(won.metrics.playbookExecution >= base.metrics.playbookExecution + 10);
  assert.ok(clutch.overall >= won.overall + 12);
  assert.equal(clutch.clutchOpponents, 3);
});
