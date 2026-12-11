// P6 (Wave 4): a fake is one scored option of the caller's evaluator. Its value reads lawful response evidence, its
// conversion follows a rotation the team actually reads, and it is graded by that response.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateLiveTacticalOpportunities } from './fps/fpsLiveOpportunities.ts';
import { evaluatePlaybookExecution, createPlaybookExecutionState, noteAttackMilestone } from './fps/fpsLivePlaybookExecution.ts';
import { LIVE_SEED_ATTACK_PLAYS, LIVE_SEED_DEFENSE_PLAYS } from './fps/fpsLivePlays.ts';

const quiet = { strength: 0, confirmed: 0, identified: 0, corroborated: false };
const site = (key, extra = {}) => ({ site: key, near: 0, supported: false, ready: 0, travelSeconds: 12, carrierSeconds: 12,
  splitReady: false, utility: 0, uncertainty: .5, delayed: false, defenders: 1, availableResponders: 3, ...extra });
const attackCtx = (over = {}) => ({
  attacking: true, planted: false, bombCarried: true, currentSite: 'A', remaining: 80, alive: 5, enemies: 5,
  assessment: { A: { ...quiet, strength: .6 }, B: { ...quiet }, Mid: { ...quiet } }, midControlled: false, recentLosses: 0, activeDefuse: false,
  sites: [site('A', { near: 3, supported: true, ready: 3, carrierSeconds: 7, utility: 4 }), site('B', { near: 1, ready: 2, travelSeconds: 10 })],
  forecast: { area: { A: 2, B: 1, Mid: 1 }, signal: { A: .7, B: .2, Mid: .1 }, rotations: [] },
  gearValueRatio: .9, roundStakes: 1,
  identity: { aggression: .5, structure: .6, adaptation: .5, information: .5, patience: .5, economy: .7 }, ...over,
});
const scoreOf = (ctx, id) => evaluateLiveTacticalOpportunities(ctx).candidates.find(c => c.id === id)?.score ?? NaN;
const rotationTo = (area, confidence) => ({ point: { x: 0, z: 0 }, fromPoint: { x: 0, z: 0 }, area, fromArea: 'A', lane: 'mid', fromLane: 'A', confidence, arrivalSeconds: 4 });

test('1. a fake option exists for the site not being taken, and only there', () => {
  const ids = evaluateLiveTacticalOpportunities(attackCtx()).candidates.map(c => c.id);
  assert.ok(ids.includes('fake:B') && !ids.includes('fake:A'));
  const late = evaluateLiveTacticalOpportunities(attackCtx({ remaining: 15 })).candidates.find(c => c.id === 'fake:B');
  assert.ok(late && !late.eligible, 'no time to sell and still hit');
});

test('2. a read rotation toward the sold site raises the real site\'s execute; no read does not (direction)', () => {
  const current = { id: 'fake:B', age: 4, active: true, participantsAvailable: true };
  const base = { current, sites: attackCtx().sites };
  const none = attackCtx(base);
  for (const confidence of [.3, .6, .9]) {
    const read = attackCtx({ ...base, forecast: { ...none.forecast, rotations: [rotationTo('B', confidence)] } });
    assert.ok(scoreOf(read, 'execute:A') > scoreOf(none, 'execute:A'), `a ${confidence} read lifts the hit`);
    assert.ok(scoreOf(read, 'contact:A') > scoreOf(none, 'contact:A'));
  }
  const noFake = attackCtx({ forecast: { ...none.forecast, rotations: [rotationTo('B', .9)] } });
  const plain = attackCtx();
  assert.ok(Math.abs((scoreOf(noFake, 'execute:A') - scoreOf(plain, 'execute:A')) - (scoreOf(attackCtx({ ...base, forecast: { ...none.forecast, rotations: [rotationTo('B', .9)] } }), 'execute:A') - scoreOf(none, 'execute:A'))) > 1e-6,
    'the conversion term belongs to a running fake');
  const stronger = attackCtx({ ...base, forecast: { ...none.forecast, rotations: [rotationTo('B', .9)] } });
  const weaker = attackCtx({ ...base, forecast: { ...none.forecast, rotations: [rotationTo('B', .3)] } });
  assert.ok(scoreOf(stronger, 'execute:A') > scoreOf(weaker, 'execute:A'), 'a firmer read converts harder');
});

test('3. the fake is called less when the defenders have not answered our fakes (property, 200 contexts)', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shares = [.05, .5, .95].map(responsiveness => {
    let picked = 0;
    seed = 7;
    for (let i = 0; i < 200; i++) {
      const ctx = attackCtx({
        remaining: 50 + rnd() * 40, enemies: 2 + Math.floor(rnd() * 4),
        sites: (near => [site('A', { near, supported: near >= 2, ready: near, carrierSeconds: 6 + rnd() * 10, travelSeconds: 6 + rnd() * 10, utility: Math.floor(rnd() * 6) }),
          site('B', { near: Math.floor(rnd() * 2), ready: 1 + Math.floor(rnd() * 2), travelSeconds: 6 + rnd() * 10 })])(Math.floor(rnd() * 4)),
        assessment: { A: { ...quiet, strength: rnd() }, B: { ...quiet, strength: rnd() * .4 }, Mid: { ...quiet } },
        forecast: { area: { A: rnd() * 3, B: rnd() * 2, Mid: 1 }, signal: { A: rnd(), B: rnd() * .5, Mid: .1 }, rotations: [] },
        identity: { aggression: rnd(), structure: rnd(), adaptation: rnd(), information: rnd(), patience: rnd(), economy: .7, deception: rnd() },
        fakeResponsiveness: responsiveness,
      });
      if (evaluateLiveTacticalOpportunities(ctx).selected.kind === 'fake') picked++;
    }
    return picked;
  });
  assert.ok(shares[0] <= shares[1] && shares[1] <= shares[2], `fake picks by responsiveness ${shares}`);
  assert.ok(shares[2] > shares[0], `responsiveness must matter: ${shares}`);
  assert.ok(scoreOf(attackCtx({ fakeUtilityCost: 1 }), 'fake:B') < scoreOf(attackCtx({ fakeUtilityCost: 0 }), 'fake:B'), 'needed grenades make it dearer');
  assert.ok(scoreOf(attackCtx({ identity: { ...attackCtx().identity, deception: .9 } }), 'fake:B') > scoreOf(attackCtx({ identity: { ...attackCtx().identity, deception: .1 } }), 'fake:B'), 'the caller\'s fake calling is a preference');
});

test('4. a fake is graded by the response it drew, not by utility thrown', () => {
  const state = () => createPlaybookExecutionState(3, LIVE_SEED_ATTACK_PLAYS.fake_execute ?? Object.values(LIVE_SEED_ATTACK_PLAYS).find(p => p.family === 'fake_execute'),
    Object.values(LIVE_SEED_DEFENSE_PLAYS)[0], 'A', 'B');
  const ctx = { planted: false, roundSeconds: 80, aliveAtEnd: 2 };
  const sold = state(); noteAttackMilestone(sold, 'fake_sold', 10);
  const answered = state(); noteAttackMilestone(answered, 'fake_response', 12);
  const grade = s => evaluatePlaybookExecution(s, 'attack', false, ctx).fidelity;
  assert.ok(grade(answered) > grade(sold), 'a drawn rotation outgrades thrown utility');
  assert.equal(grade(sold), grade(state()), 'utility thrown alone earns nothing');
});

test('5. the round-start schedule is gone and the response is read from the team\'s own forecast (source)', () => {
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/fakeOpenBelow/.test(sim), 'no opening fake roll');
  assert.ok(!/this\.attackPlay\.fakeWindow/.test(sim) && !/fakeSmokeAbove/.test(sim), 'no fake window or smoke roll');
  assert.ok(!/fakeSoldAt!==undefined\)priorBonus/.test(sim), 'no unconditional pivot after selling');
  assert.ok(/const read=forecast\.rotations\.find\(r=>r\.area===soldSite\)/.test(sim), 'the response is a lawful rotation read');
  assert.ok(!/this\.fakeSite=/.test(sim), 'the fake site is never set at round start');
});
