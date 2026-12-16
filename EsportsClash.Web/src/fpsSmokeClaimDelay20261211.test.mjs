// P14 (audit §69): a smoke-lineup claim reaches teammates after the speaker's call delay, not at once. Two players who
// claim the same lineup before hearing each other settle it by a conflict rule: yield to a rival already preparing the
// throw, else to the higher-ranked claim (priority, then the earlier claim, then the actor id).
import test from 'node:test';
import assert from 'node:assert/strict';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { createTacticalBlackboard, postBlackboardClaim, hasBlackboardClaim, blackboardClaimedPoints, countBlackboardClaims, heardBlackboardRivals, blackboardClaimOutranks } from './fps/fpsLiveBlackboard.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `sc-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}
const claim = (actorId, over = {}) => ({ actorId, kind: 'smoke_lineup', key: 'L1', point: { x: 0, z: 0 }, until: 20, priority: 2, ...over });

test('1. an unheard claim is invisible to teammates and does not block theirs; it is seen once heard', () => {
  const board = createTacticalBlackboard();
  assert.ok(postBlackboardClaim(board, claim('a', { at: 1, heardAt: 1.6 }), 1));
  assert.equal(hasBlackboardClaim(board, 'smoke_lineup', 'L1', 1.2, 'b'), false);
  assert.equal(blackboardClaimedPoints(board, 1.2, 'b').length, 0);
  assert.equal(countBlackboardClaims(board, 'smoke_lineup', 'L', 1.2, 'b'), 0);
  assert.ok(postBlackboardClaim(board, claim('b', { at: 1.2, heardAt: 1.9 }), 1.2), 'an unheard rival blocked a new claim');
  assert.equal(hasBlackboardClaim(board, 'smoke_lineup', 'L1', 1.6, 'b'), true);
  assert.deepEqual(heardBlackboardRivals(board, 'smoke_lineup', 'L1', 1.7, 'b').map(c => c.actorId), ['a']);
  assert.deepEqual(heardBlackboardRivals(board, 'smoke_lineup', 'L1', 1.7, 'a').map(c => c.actorId), [], 'b was heard before its delay');
  // A refresh by the same actor keeps when the claim was made and heard.
  postBlackboardClaim(board, claim('a', { until: 25 }), 3, false);
  const a = board.claims.get('a:smoke_lineup');
  assert.equal(a.at, 1); assert.equal(a.heardAt, 1.6);
  // Claims without a delay (other kinds) are seen at once, as before.
  postBlackboardClaim(board, { actorId: 'c', kind: 'throw_utility', key: 'he:1:1', point: { x: 1, z: 1 }, until: 9, priority: 1 }, 3);
  assert.equal(hasBlackboardClaim(board, 'throw_utility', 'he:1:1', 3, 'b'), true);
});

test('2. the rank: priority, then the earlier claim, then the actor id; it is a strict order', () => {
  assert.ok(blackboardClaimOutranks(claim('z', { priority: 3, at: 5 }), claim('a', { priority: 2, at: 1 })));
  assert.ok(blackboardClaimOutranks(claim('z', { at: 1 }), claim('a', { at: 2 })));
  assert.ok(blackboardClaimOutranks(claim('a', { at: 1 }), claim('b', { at: 1 })));
  for (const [x, y] of [[claim('a', { at: 1 }), claim('b', { at: 1 })], [claim('a', { at: 2 }), claim('b', { at: 1 })], [claim('a', { priority: 3 }), claim('b')]])
    assert.notEqual(blackboardClaimOutranks(x, y), blackboardClaimOutranks(y, x), 'the rank is not antisymmetric');
});

test('3. two attackers who claim one lineup before hearing each other: once heard, exactly the outranking one keeps it (3 seeds)', () => {
  let checked = 0;
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    for (let i = 0; i < 20000 && !(sim.phase === 'live' && sim.liveElapsed >= 3); i++) { sim.step(); sim.drainAudioCues?.(); }
    const lineup = sim.roundSmokes.find(l => l.attacking);
    if (!lineup || sim.bomb.status !== 'carried') continue;
    const ts = sim.actors.filter(a => a.attacking && a.hp > 0 && !a.bomb).slice(0, 2);
    for (const a of ts) { sim.clearSmokeLineup(a); a.smoke = 1; a.utilityPreparation = undefined; a.smokeLineupRetryAt = 0; }
    const fight = sim.inImmediateFight, duel = sim.duelCommitted;
    sim.inImmediateFight = () => false; sim.duelCommitted = () => false;
    sim.assignSmokeLineup(ts[0], lineup);
    sim.assignSmokeLineup(ts[1], lineup);   // same tick: the first claim is not yet heard
    assert.ok(ts.every(a => a.smokeLineupId === lineup.id), `seed ${seed}: both did not claim before hearing each other`);
    const board = sim.teamBlackboard(ts[0].team);
    const [c0, c1] = ts.map(a => board.claims.get(`${a.id}:smoke_lineup`));
    const winner = blackboardClaimOutranks(c0, c1) ? ts[0] : ts[1], loser = winner === ts[0] ? ts[1] : ts[0];
    sim.time = Math.max(c0.heardAt, c1.heardAt) + .01;
    sim.workSmokeLineup(loser, lineup); sim.workSmokeLineup(winner, lineup);
    sim.inImmediateFight = fight; sim.duelCommitted = duel;
    assert.equal(winner.smokeLineupId, lineup.id, `seed ${seed}: the outranking claimant gave the lineup up`);
    assert.equal(loser.smokeLineupId, undefined, `seed ${seed}: the outranked claimant kept the lineup`);
    checked++;
  }
  assert.ok(checked >= 2, `only ${checked} seeds had an attacking lineup with the device carried`);
});

test('4. a claimant already preparing the throw keeps it, and the other yields even if it outranks (3 seeds)', () => {
  let checked = 0;
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    for (let i = 0; i < 20000 && !(sim.phase === 'live' && sim.liveElapsed >= 3); i++) { sim.step(); sim.drainAudioCues?.(); }
    const lineup = sim.roundSmokes.find(l => l.attacking);
    if (!lineup || sim.bomb.status !== 'carried') continue;
    const ts = sim.actors.filter(a => a.attacking && a.hp > 0 && !a.bomb).slice(0, 2);
    for (const a of ts) { sim.clearSmokeLineup(a); a.smoke = 1; a.utilityPreparation = undefined; a.smokeLineupRetryAt = 0; }
    const fight = sim.inImmediateFight, duel = sim.duelCommitted;
    sim.inImmediateFight = () => false; sim.duelCommitted = () => false;
    sim.assignSmokeLineup(ts[0], lineup); sim.assignSmokeLineup(ts[1], lineup);
    const board = sim.teamBlackboard(ts[0].team);
    const [c0, c1] = ts.map(a => board.claims.get(`${a.id}:smoke_lineup`));
    const ranked = blackboardClaimOutranks(c0, c1) ? ts[0] : ts[1], other = ranked === ts[0] ? ts[1] : ts[0];
    other.utilityPreparation = { kind: 'smoke', lineupId: lineup.id, readyAt: sim.time + 1 };
    sim.time = Math.max(c0.heardAt, c1.heardAt) + .01;
    assert.equal(sim.smokeLineupYields(other, lineup), false, `seed ${seed}: the preparing claimant yielded`);
    assert.equal(sim.smokeLineupYields(ranked, lineup), true, `seed ${seed}: the claimant not preparing kept a lineup a teammate is throwing`);
    sim.inImmediateFight = fight; sim.duelCommitted = duel;
    checked++;
  }
  assert.ok(checked >= 2, `only ${checked} seeds had an attacking lineup with the device carried`);
});
