// P8.3 (Wave 4): opponent habits are confidence-weighted expectations, the counter prior has no cut-offs, and the
// caller prices what the opponent can expect of us from what we lawfully showed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFpsObservedOpponentHabits, recordFpsObservedOpponentRound, fpsOpponentExpectations } from './fps/fpsOpponentPatterns.ts';
import { fpsCounterPrior, createFpsOpponentModel, recordFpsOpponentRound, loadFpsOpponentModel } from './fps/fpsLivePlaybook.ts';
import { liveTacticWeights, liveOwnPredictability, LIVE_TACTIC_CHOICES } from './fps/fpsLiveTactics.ts';
import { LIVE_SEED_ATTACK_PLAYS, LIVE_SEED_DEFENSE_PLAYS } from './fps/fpsLivePlays.ts';

const weightOf = (habits, round, kind) => fpsOpponentExpectations(habits, [], round).find(e => e.kind === kind).weight;

test('1. more observed rounds of a habit never weaken its expectation (direction, every count and round)', () => {
  for (const round of [4, 7, 10]) {
    let previous = -Infinity;
    for (let count = 0; count <= 6; count++) {
      const habits = createFpsObservedOpponentHabits();
      // The most recent `count` rounds before `round` showed a rush.
      for (let r = round - 1; r >= Math.max(0, round - count); r--) recordFpsObservedOpponentRound(habits, r, { earlyRush: true });
      const w = weightOf(habits, round, 'anti_rush');
      assert.ok(w >= previous - 1e-12, `round ${round}: ${count} observations weigh ${w} < ${previous}`);
      previous = w;
    }
  }
  const recent = createFpsObservedOpponentHabits(), old = createFpsObservedOpponentHabits();
  recordFpsObservedOpponentRound(recent, 6, { savedOnLoss: true });
  recordFpsObservedOpponentRound(old, 2, { savedOnLoss: true });
  assert.ok(weightOf(recent, 7, 'hunt_saves') > weightOf(old, 7, 'hunt_saves'), 'a recent observation outweighs an old one');
});

test('2. every habit is returned, none is cut off, and an empty record is the prior', () => {
  const kinds = fpsOpponentExpectations(undefined, [], 5).map(e => e.kind).sort();
  assert.deepEqual(kinds, ['anti_rush', 'hunt_saves', 'sniper_smoke', 'sniper_smoke', 'sniper_smoke', 'take_early_space', 'wait_out_utility']);
  const once = createFpsObservedOpponentHabits();
  recordFpsObservedOpponentRound(once, 4, { heavyEarlyUtility: true });
  assert.ok(weightOf(once, 5, 'wait_out_utility') > weightOf(createFpsObservedOpponentHabits(), 5, 'wait_out_utility'), 'one observation counts a little');
});

const round = (attackTeam, attackSite, winner, extra = {}) => ({ round: 0, attackTeam, attackSite, tactic: 'default_pick', bombPlanted: true, winner, ...extra });
const weightsFor = history => Object.fromEntries(LIVE_TACTIC_CHOICES.map((t, i) => [t, liveTacticWeights(history, 'blue', false)[i]]));

test('3. breaking a shown pattern gains only when the opponent answered it (direction)', () => {
  const lostAtB = Array.from({ length: 5 }, () => round('blue', 'B', 'red', { tactic: 'rush_b' }));
  const wonAtB = Array.from({ length: 5 }, () => round('blue', 'B', 'blue', { tactic: 'rush_b' }));
  const neutral = weightsFor([]);
  const lost = weightsFor(lostAtB), won = weightsFor(wonAtB);
  assert.ok(lost.rush_a > won.rush_a && lost.split_a > won.split_a, 'answered at B: going A gains');
  assert.ok(lost.rush_b < won.rush_b, 'answered at B: repeating B loses');
  assert.ok(Math.abs(won.rush_b - neutral.rush_b) < 1e-9 && Math.abs(won.rush_a - neutral.rush_a) < 1e-9, 'a pattern that keeps winning carries no counter-evidence');
  // More predictability with the same counter-evidence raises the value of the break.
  const someB = [round('blue', 'A', 'blue', { tactic: 'rush_a' }), round('blue', 'Mid', 'blue', { bombPlanted: false, firstBloodSite: 'Mid' }), ...lostAtB.slice(0, 3)];
  assert.ok(weightsFor(lostAtB).split_a >= weightsFor(someB).split_a, 'a more predictable answered pattern makes breaking it worth more');
});

test('4. conditioning reads only what the opponent could see (invariant)', () => {
  const shown = [round('blue', 'B', 'red', { tactic: 'rush_b', defenseSetup: 'stack_b' }), round('blue', 'A', 'red', { tactic: 'split_a', defenseSetup: 'standard' })];
  const hiddenChanged = [round('blue', 'B', 'red', { tactic: 'split_b', defenseSetup: 'retake_setup' }), round('blue', 'A', 'red', { tactic: 'rush_a', defenseSetup: 'stack_a' })];
  assert.deepEqual(liveOwnPredictability(shown, 'blue'), liveOwnPredictability(hiddenChanged, 'blue'), 'archetype and defense setup are never seen');
  const unplanted = [round('blue', 'B', 'red', { bombPlanted: false })];
  assert.equal(liveOwnPredictability(unplanted, 'blue').predictability.B, 0, 'an unplanted round with no first blood shows no area');
});

test('5. the counter prior moves with observed rounds, with no five-round step', () => {
  const profile = rounds => ({ rounds, attackRounds: rounds, plants: { A: 0, B: rounds }, firstBlood: { A: 0, B: 0, Mid: 0 }, earlyRush: Math.round(rounds / 2), slowDefault: 0, heavyUtility: 0, saves: 0, passiveAnchors: 0 });
  let previous = 0;
  for (const n of [1, 2, 3, 4, 5, 6, 8, 12]) {
    const lift = fpsCounterPrior(profile(n), 'defense', LIVE_SEED_DEFENSE_PLAYS.stack_b) - 1;
    assert.ok(lift > 0 && lift >= previous - 1e-9, `${n} rounds: lift ${lift} after ${previous}`);
    previous = lift;
  }
  assert.ok(fpsCounterPrior(profile(4), 'defense', LIVE_SEED_DEFENSE_PLAYS.stack_b) !== 1, 'four rounds already inform the prior');
  assert.equal(fpsCounterPrior(undefined, 'attack', LIVE_SEED_ATTACK_PLAYS.rush_a), 1);
});

test('6. a version-1 opponent model loads unchanged (serialisation)', () => {
  const model = createFpsOpponentModel();
  recordFpsOpponentRound(model, 'rival', { opponentAttacked: true, plantSite: 'A', firstBlood: 'Mid', earlyRush: true, slowDefault: false, heavyUtility: true, saved: false, passiveAnchors: false });
  const loaded = loadFpsOpponentModel(JSON.parse(JSON.stringify(model)));
  assert.deepEqual(loaded, model);
});

test('7. the thresholded readers are gone (source)', () => {
  const patterns = readFileSync(new URL('./fps/fpsOpponentPatterns.ts', import.meta.url), 'utf8');
  const playbook = readFileSync(new URL('./fps/fpsLivePlaybook.ts', import.meta.url), 'utf8');
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/knownFpsOpponentExploit/.test(patterns + sim), 'the top-one exploit picker is gone');
  assert.ok(!/rounds<5|rushRate>=0\.35|slowRate>=0\.40|midFbRate>=0\.25/.test(playbook), 'the counter prior has no cut-offs');
  assert.ok(!/saveHunting'\)>\.55/.test(sim), 'hunting saves is weighted, not gated');
});
