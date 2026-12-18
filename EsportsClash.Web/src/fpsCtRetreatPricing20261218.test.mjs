// 2026-12-18 (owner: make the CT side smarter): a player under fire chose to "reset behind cover" as if cover were a
// step away, then ran up to 12.5 m in the opponent's sight with no return fire. A quarter of CT deaths in a seeded
// run happened that way. The run the route actually takes is now priced against the opponent's time to kill.
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLiveContactPosition } from './fps/fpsLiveSidePriorities.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { LIVE_RUN_SPEED } from './fps/fpsLiveMovement.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

const base = {
  visibleContact: 1, confidence: .8, readiness: .9, support: 0, danger: .8, health: .3, commitment: 0,
  initiative: .5, repeatCost: 0, taskCost: 0, returnMomentum: 0, coverAvailability: .3,
};

test('a longer run in the opponent\'s sight makes the reset worse, never the fight', () => {
  for (const theirs of [.25, .6, 1.4]) {
    const engagement = { ours: .5, theirs, win: .45 };
    const unpriced = evaluateLiveContactPosition({ ...base, engagement });
    assert.deepEqual(evaluateLiveContactPosition({ ...base, engagement, retreatExposedSeconds: 0 }), unpriced,
      'a route that breaks the line at once costs nothing');
    let last = unpriced.reset;
    for (const run of [.2, .6, 1.2, 2.4]) {
      const r = evaluateLiveContactPosition({ ...base, engagement, retreatExposedSeconds: run });
      assert.ok(r.reset < last, `theirs ${theirs}: ${run} s exposed must cost more than less`);
      assert.equal(r.fight, unpriced.fight);
      last = r.reset;
    }
  }
  // A faster opponent makes the same run more dangerous.
  const slow = evaluateLiveContactPosition({ ...base, engagement: { ours: .5, theirs: 1.4, win: .45 }, retreatExposedSeconds: .8 });
  const fast = evaluateLiveContactPosition({ ...base, engagement: { ours: .5, theirs: .3, win: .45 }, retreatExposedSeconds: .8 });
  const slowBase = evaluateLiveContactPosition({ ...base, engagement: { ours: .5, theirs: 1.4, win: .45 } });
  const fastBase = evaluateLiveContactPosition({ ...base, engagement: { ours: .5, theirs: .3, win: .45 } });
  assert.ok(fastBase.reset - fast.reset > slowBase.reset - slow.reset);
  // An unseen player is not shot while running.
  const unseen = { ...base, visibleContact: 0, engagement: { ours: .5, theirs: .3, win: .45 } };
  assert.deepEqual(evaluateLiveContactPosition({ ...unseen, retreatExposedSeconds: 2 }), evaluateLiveContactPosition(unseen));
});

function duel(seed, coverOffset) {
  const f = fixture(seed, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), seed, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 40, roundLiveAt: 20 });
  const ct = sim.actors.find(a => !a.attacking), t = sim.actors.find(a => a.attacking);
  for (const a of sim.actors) if (a !== ct && a !== t) a.hp = 0;
  const home = sim.map.safePoint(sim.map.definition.sites.A);
  Object.assign(ct, { x: home.x, z: home.z, level: home.level, hp: 30, ammo: 20, reload: 0, weaponReady: 0, retreatUntil: 0, tradeContext: undefined, peek: undefined, decision: 'hold' });
  Object.assign(t, { x: home.x, z: home.z + 10, level: home.level, hp: 100, ammo: 20 });
  const cover = { x: home.x + coverOffset.x, z: home.z + coverOffset.z, level: home.level };
  return { sim, ct, t, cover };
}
/**
 * Geometry is stubbed so only the cover point hides from the opponent; the first-pass choice is made to prefer the
 * reset by a fixed margin. What is tested is the second, route-priced check that decides whether the run happens.
 */
function stepWith({ sim, ct, t, cover }) {
  const map = sim.map, sightline = map.sightline, findCover = map.findCover;
  const hidden = q => Math.hypot(q.x - cover.x, q.z - cover.z) < .4;
  try {
    map.sightline = (a, b, ...r) => (hidden(a) || hidden(b) ? false : true);
    map.findCover = () => cover;
    sim.routeGoalPath = () => [cover];
    sim.computeDuelCommitment = () => ({ score: 0, targetExposed: false });
    sim.objectiveTimePressure = () => 0;
    const real = sim.scoreContactPosition.bind(sim);
    sim.scoreContactPosition = (...args) => {
      const unpriced = real(...args.slice(0, 6));
      const r = real(...args);
      return { ...r, reset: r.reset + (unpriced.fight + .5 - unpriced.reset) };
    };
    sim.stepDuelMovement(ct, t, 1 / 64);
    return ct.intent;
  } finally {
    map.sightline = sightline;
    map.findCover = findCover;
  }
}

test('a hurt player runs to cover a step away, but keeps fighting rather than run 11 m in the opponent\'s sight', () => {
  for (const seed of [42, 7, 1337]) {
    assert.equal(stepWith(duel(seed, { x: 1.2, z: 0 })), 'Reset behind cover — unfavorable fight', `seed ${seed}: near cover`);
    assert.notEqual(stepWith(duel(seed, { x: 0, z: -11 })), 'Reset behind cover — unfavorable fight', `seed ${seed}: far cover in sight`);
  }
});

test('the exposed part of a retreat ends where the route first breaks the line', () => {
  const { sim } = duel(42, { x: 0, z: 0 });
  const map = sim.map, sightline = map.sightline;
  try {
    map.sightline = a => a.x < 5;
    const from = { x: 0, z: 0, level: 'street' }, threat = { x: 0, z: 20, level: 'street' };
    const s = sim.retreatExposedSeconds(from, [{ x: 10, z: 0, level: 'street' }], threat);
    assert.ok(Math.abs(s * LIVE_RUN_SPEED - 5) <= 1, `about 5 m of the run is exposed (${s.toFixed(2)} s)`);
    map.sightline = () => false;
    assert.equal(sim.retreatExposedSeconds(from, [{ x: 10, z: 0, level: 'street' }], threat), 0);
    map.sightline = () => true;
    const all = sim.retreatExposedSeconds(from, [{ x: 4, z: 0, level: 'street' }, { x: 4, z: 6, level: 'street' }], threat);
    assert.ok(Math.abs(all * LIVE_RUN_SPEED - 10) < .01, 'a route never out of sight is exposed end to end');
  } finally {
    map.sightline = sightline;
  }
});
