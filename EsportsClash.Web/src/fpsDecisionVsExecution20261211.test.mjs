// P16 (Wave 5): the pro review separates the quality of a player's choices from the quality of their execution and
// from the round's outcome; utility grades separate execution from conversion, and learners read execution only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createProRoundTracker, recordProCrosshairSample, recordProShotSample, recordProDuelSample, recordProTradeSample,
  recordProUtilitySample, recordProTradePosition, recordProDecisionSample, evaluateProRound, formatProCoachingCue,
} from './fps/fpsLiveProEvaluator.ts';
import { gradeFpsFlashOutcome, gradeFpsHeOutcome, gradeFpsSmokeOutcome, judgeFpsUtilityOutcome } from './fps/fpsUtilityPurpose.ts';

const roster = [{ id: 'b1', name: 'Zypoo', team: 'blue' }, { id: 'b2', name: 'd4nk', team: 'blue' }, { id: 'r1', name: 'flopz', team: 'red' }];

function playedRound() {
  const t = createProRoundTracker(4, roster);
  for (const id of ['b1', 'b2', 'r1']) {
    recordProCrosshairSample(t, id, .05, .02);
    recordProCrosshairSample(t, id, .3, .1);
    recordProShotSample(t, id, true, id !== 'b2', true);
    recordProDuelSample(t, id, true, false);
  }
  recordProTradeSample(t, 'b1', true);
  recordProUtilitySample(t, 'b2', true, 0, 71);
  recordProTradePosition(t, 'b2', .4);
  recordProDecisionSample(t, 'b1', 0);
  recordProDecisionSample(t, 'b2', .8);
  return t;
}
const cs2 = (score100, kills, kast) => ({ cs2: { score100, rating: score100 / 100, kastPct: kast ? 100 : 0, adr: 80, utilAdr: 4 }, roundKast: kast, roundKills: kills });
const context = { b1: cs2(70, 2, true), b2: cs2(40, 0, false), r1: cs2(55, 1, true) };
const fidelity = { blue: .6, red: .6 };

test('the same round with a different winner keeps decision and execution quality; impact moves', () => {
  const won = evaluateProRound(playedRound(), 'blue', fidelity, context);
  const lost = evaluateProRound(playedRound(), 'red', fidelity, context);
  for (const id of ['b1', 'b2', 'r1']) {
    const a = won.find((r) => r.playerId === id), b = lost.find((r) => r.playerId === id);
    assert.equal(typeof a.decisionQuality, 'number');
    assert.equal(a.decisionQuality, b.decisionQuality, `${id} decision quality depends on the winner`);
    assert.equal(a.executionQuality, b.executionQuality, `${id} execution quality depends on the winner`);
    assert.notEqual(a.impact, b.impact, `${id} impact ignores the winner`);
  }
  // Kills and KAST move impact, never the two process scores.
  const stat = evaluateProRound(playedRound(), 'blue', fidelity, { ...context, b2: cs2(95, 4, true) }).find((r) => r.playerId === 'b2');
  const base = won.find((r) => r.playerId === 'b2');
  assert.equal(stat.decisionQuality, base.decisionQuality);
  assert.equal(stat.executionQuality, base.executionQuality);
  assert.ok(stat.impact > base.impact);
});

test('decision quality reads choice regret and trade spacing; execution reads aim, strafing and utility execution', () => {
  const review = (mutate) => {
    const t = playedRound();
    mutate(t);
    return evaluateProRound(t, 'blue', fidelity, context).find((r) => r.playerId === 'b2');
  };
  const base = review(() => {});
  const regret = review((t) => { recordProDecisionSample(t, 'b2', 2.5); recordProDecisionSample(t, 'b2', 1.5); });
  assert.ok(regret.decisionQuality < base.decisionQuality, 'worse committed options must lower decision quality');
  assert.equal(regret.executionQuality, base.executionQuality);
  const spaced = review((t) => { recordProTradePosition(t, 'b2', 1); recordProTradePosition(t, 'b2', 1); });
  assert.ok(spaced.decisionQuality > base.decisionQuality, 'trade spacing must raise decision quality');
  assert.equal(spaced.executionQuality, base.executionQuality);
  const cleanUtility = review((t) => recordProUtilitySample(t, 'b2', true, 0, 100));
  assert.ok(cleanUtility.executionQuality > base.executionQuality, 'utility execution must raise execution quality');
  assert.equal(cleanUtility.decisionQuality, base.decisionQuality);
});

const flashIntent = { grenade: 'flash', primary: 'ENTRY_SUPPORT', secondary: [] };
const heIntent = { grenade: 'he', primary: 'ENEMY_DAMAGE', secondary: [] };
const smokeIntent = { grenade: 'smoke', primary: 'CROSSING_PROTECTION', secondary: [] };

test('utility execution ignores conversion: follow-up kills, HE finishes and team crossings', () => {
  const flash = { landingError: 1, enemiesBlinded: 1, maxBlindDuration: 1.4, conversionMeasured: true };
  const quietFlash = gradeFpsFlashOutcome(flashIntent, flash);
  const convertedFlash = gradeFpsFlashOutcome(flashIntent, { ...flash, followUpKills: 2, teammateUsedOpening: true });
  assert.ok(convertedFlash.score > quietFlash.score, 'conversion is still reported in the score');
  assert.ok(convertedFlash.conversion > quietFlash.conversion);
  assert.equal(convertedFlash.execution, quietFlash.execution);

  const he = { landingError: 1, enemyDamage: 52, enemiesHit: 1, conversionMeasured: true };
  const tag = gradeFpsHeOutcome(heIntent, he);
  const finish = gradeFpsHeOutcome(heIntent, { ...he, enemyKills: 1 });
  assert.ok(finish.score > tag.score);
  assert.equal(finish.execution, tag.execution, 'the same damage executes the same, whatever the victim\'s health');

  const smoke = { landingError: .8, onTargetFloor: true, sightlinesCut: 2, conversionMeasured: true };
  const plain = gradeFpsSmokeOutcome(smokeIntent, smoke);
  const crossed = gradeFpsSmokeOutcome(smokeIntent, { ...smoke, teammatesProtected: 2 });
  assert.ok(crossed.conversion > plain.conversion);
  assert.equal(crossed.execution, plain.execution);
});

test('the purpose test on execution does not change with a teammate\'s conversion', () => {
  // A weak but landed flash: the full score passes only with the follow-up; the execution test is the same either way.
  const flash = { landingError: 3.6, enemiesBlinded: 0, enemiesTurnedAway: 1, conversionMeasured: true, exposedEnemiesAtThrow: 2 };
  const grade = (extra) => gradeFpsFlashOutcome(flashIntent, { ...flash, ...extra });
  const judge = (g) => judgeFpsUtilityOutcome(flashIntent, { enemiesBlinded: 0, enemiesTurnedAway: 1, utilityGrade: g });
  const without = judge(grade({})), withKill = judge(grade({ followUpKills: 2, teammateUsedOpening: true }));
  assert.equal(without.executionAchieved, withKill.executionAchieved);
  assert.equal(typeof without.executionAchieved, 'boolean');
  // Re-judging a stored outcome recomputes both flags.
  const again = judgeFpsUtilityOutcome(flashIntent, { ...withKill });
  assert.equal(again.executionAchieved, withKill.executionAchieved);
  assert.equal(again.achieved, withKill.achieved);
});

test('learners read execution, and the process scores carry no outcome term (source scan)', () => {
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const learnCalls = sim.match(/this\.learnUtilityOutcome\([^;]*;/g) ?? [];
  assert.equal(learnCalls.length, 3);
  for (const call of learnCalls) {
    assert.match(call, /executionAchieved/);
    assert.match(call, /\.execution\?\?/);
  }
  const evaluator = readFileSync(new URL('./fps/fpsLiveProEvaluator.ts', import.meta.url), 'utf8');
  const processBlock = evaluator.slice(evaluator.indexOf('const tradePositioning'), evaluator.indexOf('const metrics: LivePlayerProMetrics'));
  assert.ok(processBlock.length > 0);
  for (const outcome of ['wonTeam', 'cs2Ctx', 'roundKills', 'roundKast', 'clutch', 'playbookExecution', 'refrags']) {
    assert.ok(!processBlock.includes(outcome), `process scores read ${outcome}`);
  }
  // The utility module stays free of runtime imports (it is loaded by the fixture report).
  const purpose = readFileSync(new URL('./fps/fpsUtilityPurpose.ts', import.meta.url), 'utf8');
  for (const line of purpose.split('\n').filter((l) => l.startsWith('import '))) assert.match(line, /^import type /);
});

test('reviews without the new fields still load and format; new fields survive serialisation', () => {
  const [fresh] = evaluateProRound(playedRound(), 'blue', fidelity, context);
  const { decisionQuality, executionQuality, impact, ...old } = fresh;
  assert.equal(typeof formatProCoachingCue([old], old.team), typeof formatProCoachingCue([fresh], fresh.team));
  const round = JSON.parse(JSON.stringify(fresh));
  assert.equal(round.decisionQuality, decisionQuality);
  assert.equal(round.executionQuality, executionQuality);
  assert.equal(round.impact, impact);
});
