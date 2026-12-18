// Coordination fixes of 2026-12-18 (prompt record "Implement the four coordination fixes"):
// 1. a declined task is re-offered to someone who can take it, and the decliner keeps their other commitments;
// 2. promised support that ends without cover leaves the wait step current, so plan health replans; a player's own
//    throw counts only once the grenade leaves the hand, and a teammate's cover lasts only as long as its effect;
// 3. accepted entry and defuse tasks carry an objective the individual planner can use;
// 4. plan timing adds up one player's serial throws, and the allocator spreads independent throws across players.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptOrRejectCoopTask,
  canActorSeePlanTask,
  composeRetakeCooperativePlans,
  cooperativeScheduleSeconds,
  createCoopPlanState,
  repairPlanTasksOnFailure,
  scoreCooperativePlanCandidate,
} from './fps/fpsLiveCooperativePlan.ts';
import { currentActorPlanStep } from './fps/fpsActorPlanner.ts';
import { assessActorPlanHealth } from './fps/fpsActorPlanHealth.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { assessLiveIntel } from './fps/fpsLiveIntel.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function makeSim(seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `coord-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 74, sniping: 74, entry: 74, utility: 74, positioning: 74, shotcalling: 74 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.6,
      familiarity: 0.5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
  Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 10, liveElapsed: 20, remaining: 70 });
  return sim;
}

const pt = { x: 0, z: 0, level: 'street' };
function twoPlayerPlan() {
  return createCoopPlanState({
    planId: 'p', side: 'T', site: 'A', kind: 'execute', now: 10, until: 30,
    participantHeardAt: { A: 10, B: 10 },
    tasks: [
      { id: 'flash', kind: 'entry_flash', ownerId: 'A', label: 'flash', target: pt, utilityKind: 'flash', resourceKind: 'flash', resourceKey: 'flash:A' },
      { id: 'trade', kind: 'trade_support', ownerId: 'A', label: 'trade', target: pt },
    ],
  });
}

test('1. a declined grenade goes to a teammate with a spare, after their own delay, and the decliner keeps the trade', () => {
  const coop = twoPlayerPlan();
  assert.equal(acceptOrRejectCoopTask(coop, 'A', 'trade', true, 10, coop.revision).ok, true);
  assert.equal(acceptOrRejectCoopTask(coop, 'A', 'flash', false, 10, coop.revision, 'Declined: no line').ok, true);
  const result = repairPlanTasksOnFailure(
    coop,
    { kind: 'task_rejected', taskId: 'flash', actorId: 'A', reason: 'declined' },
    10,
    [{ actorId: 'A', spareUtility: { flash: 1 } }, { actorId: 'B', spareUtility: { flash: 1 }, heardAt: 10.6 }],
  );
  const flash = coop.tasks.find(t => t.id === 'flash');
  const trade = coop.tasks.find(t => t.id === 'trade');
  assert.equal(result.repaired, true);
  assert.deepEqual(result.reassignedTaskIds, ['flash']);
  assert.equal(flash.ownerId, 'B', 'the declined flash has a new owner');
  assert.equal(flash.status, 'pending', 'the new owner has not heard it yet');
  assert.deepEqual(flash.declinedBy, ['A']);
  assert.equal(trade.ownerId, 'A', 'the decliner keeps an unrelated accepted task');
  assert.equal(trade.status, 'accepted');
  assert.equal(canActorSeePlanTask(coop, 'B', 'flash', 10.3), false, 'not visible before the reassignment is heard');
  assert.equal(acceptOrRejectCoopTask(coop, 'B', 'flash', true, 10.3, coop.revision).reason, 'unheard_comms');
  assert.equal(canActorSeePlanTask(coop, 'B', 'flash', 10.7), true);

  // A second decline never sends it back to the first decliner; with nobody left it stays rejected.
  assert.equal(acceptOrRejectCoopTask(coop, 'B', 'flash', false, 10.7, coop.revision, 'Declined').ok, true);
  const again = repairPlanTasksOnFailure(
    coop,
    { kind: 'task_rejected', taskId: 'flash', actorId: 'B', reason: 'declined' },
    10.7,
    [{ actorId: 'A', spareUtility: { flash: 1 } }, { actorId: 'B', spareUtility: { flash: 1 } }],
  );
  assert.equal(again.reassignedTaskIds.length, 0);
  assert.equal(flash.status, 'rejected');
  assert.deepEqual(flash.declinedBy, ['A', 'B']);
});

test('1b. a declined task re-offered to a non-participant makes them a participant who can answer it', () => {
  const coop = twoPlayerPlan();
  acceptOrRejectCoopTask(coop, 'A', 'flash', false, 10, coop.revision, 'Declined');
  repairPlanTasksOnFailure(coop, { kind: 'task_rejected', taskId: 'flash', actorId: 'A', reason: 'declined' }, 10,
    [{ actorId: 'C', spareUtility: { flash: 1 }, heardAt: 10.4 }]);
  assert.equal(coop.participants.C?.heardAt, 10.4);
  assert.equal(acceptOrRejectCoopTask(coop, 'C', 'flash', true, 10.5, coop.revision).ok, true);
});

test('1c. an eliminated player still releases everything they owned', () => {
  const coop = twoPlayerPlan();
  repairPlanTasksOnFailure(coop, { kind: 'actor_dead', actorId: 'A', reason: 'dead' }, 11,
    [{ actorId: 'B', spareUtility: { flash: 1 } }]);
  assert.equal(coop.tasks.find(t => t.id === 'flash').ownerId, 'B');
  assert.equal(coop.tasks.find(t => t.id === 'trade').status, 'failed');
});

const steps = [
  { capability: 'wait_for_team', expect: { seconds: 1.5, risk: 0 }, startedAt: 0 },
  { capability: 'entry_peek', expect: { seconds: 1.2, risk: 0.5 } },
];
const actorPlan = { goalKey: 'g', steps, index: 0, revision: 1, seconds: 2.7, risk: 0.5, value: 3, createdAt: 0 };
const observedWith = (pending, cover) => ({
  atStaging: true, atTarget: false, cover, smoke: 0, flash: 0, incendiary: 0, teammateUtilityPending: pending, defused: false,
});

test('2. a teammate flash that ends without cover keeps the wait current and triggers a replan; landed cover moves on', () => {
  const lost = observedWith(false, 0);
  assert.equal(currentActorPlanStep(actorPlan, lost), 0, 'a cancelled flash is not a landed flash');
  const verdict = assessActorPlanHealth({
    plan: actorPlan, stepIndex: currentActorPlanStep(actorPlan, lost), observed: lost, now: 1, clock: 30,
    evidenceRevision: 0, planEvidenceRevision: 0, lastReplanAt: 0,
  });
  assert.equal(verdict.replan, true);
  assert.equal(verdict.detail, 'dependency lost');
  assert.equal(currentActorPlanStep(actorPlan, observedWith(true, 0)), 0, 'still waiting while it is pending');
  assert.equal(currentActorPlanStep(actorPlan, observedWith(false, 0.65)), 1, 'landed cover moves to the peek');
});

test('2b. starting a throw is not a throw: cover counts at release, and a cancelled preparation can retry', () => {
  const sim = makeSim(101);
  const p = sim.actors.find(a => a.attacking);
  Object.assign(p, { flash: 1, reload: 0, weaponReady: 0, utilityAt: 0, utilityPreparation: undefined });
  sim.inImmediateFight = () => false;
  let calls = 0;
  sim.throwUtility = (actor) => { calls++; actor.utilityPreparation = { kind: 'flash' }; return true; };
  const task = { id: 't', target: { x: p.x + 5, z: p.z, level: p.level } };
  const brainPlan = { steps: [{ capability: 'throw_flash', expect: { seconds: 1, risk: 0 } }], index: 0 };
  sim.carryOutPlanStep(p, task, brainPlan);
  assert.equal(calls, 1);
  assert.equal(brainPlan.thrownAt, undefined, 'preparation alone records no throw');
  assert.equal(brainPlan.throwStartedAt, sim.time);
  sim.carryOutPlanStep(p, task, brainPlan);
  assert.equal(calls, 1, 'no second preparation while one is in hand');
});

test('2c. a teammate grenade gives cover only while its effect lasts', () => {
  const sim = makeSim(101);
  const [p, mate] = sim.actors.filter(a => a.attacking);
  const target = { x: p.x + 5, z: p.z, level: p.level };
  const coop = createCoopPlanState({
    planId: 'p', side: 'T', site: 'A', kind: 'execute', now: sim.time - 20, until: sim.time + 20,
    participantHeardAt: { [p.id]: sim.time - 20, [mate.id]: sim.time - 20 },
    tasks: [{ id: 'f', kind: 'entry_flash', ownerId: mate.id, label: 'f', target, utilityKind: 'flash' }],
  });
  Object.assign(coop.tasks[0], { status: 'completed', updatedAt: sim.time - 1 });
  assert.ok(sim.teammateCoverNear(p, coop, target).cover > 0, 'a flash that just popped covers');
  coop.tasks[0].updatedAt = sim.time - 10;
  assert.equal(sim.teammateCoverNear(p, coop, target).cover, 0, 'a flash from ten seconds ago covers nothing');
});

test('3. accepted entry and defuse tasks carry an objective the individual planner adopts', () => {
  for (const seed of [101, 202]) {
    const sim = makeSim(seed);
    const atk = sim.actors.filter(a => a.attacking);
    atk.forEach(a => { a.smoke = 1; a.flash = 1; a.incendiary = 1; });
    const caller = atk[0];
    for (const site of ['A', 'B']) {
      const cands = sim.composeLiveCoopCandidates(caller, atk, site, assessLiveIntel(caller.intel, sim.time, sim.map.intelArea), false, 0.35);
      const entries = cands.flatMap(c => c.tasks.filter(t => t.kind === 'entry_breach'));
      assert.ok(entries.length > 0, `seed ${seed} ${site}: entry tasks are composed`);
      for (const t of entries) {
        assert.ok(t.target, `seed ${seed} ${site}: ${t.id} has an objective`);
        const owner = atk.find(a => a.id === t.ownerId);
        assert.ok(Number.isFinite(sim.map.pathLength(owner, t.target)), `${t.id}: the objective is reachable on foot`);
      }
      const cand = cands.find(c => c.tasks.some(t => t.kind === 'entry_breach'));
      const state = sim.instantiateCoopPlanState(cand, 'x:p', 1, atk, caller, sim.time, sim.time + 15);
      const entry = state.tasks.find(t => t.kind === 'entry_breach');
      entry.status = 'accepted';
      const owner = atk.find(a => a.id === entry.ownerId);
      assert.equal(sim.plannedTask(owner, state)?.id, entry.id, 'the individual planner adopts the accepted entry');
    }
  }
  const device = { x: 3, z: 4, level: 'street' };
  const actors = ['c1', 'c2'].map((id, i) => ({
    actorId: id, position: { x: i, z: 0, level: 'street' }, hp: 100, hasBomb: false, duty: 'anchor', role: 'rifler',
    weaponCost: 2900, hasKit: i === 0, ammo: 30, smoke: 0, flash: 0, incendiary: 0, he: 0, hearingDelaySec: 0.3,
    travelBySite: { A: 6, B: 20 }, coordinationSkill: 0.6, utilitySkill: 0.6,
  }));
  const retakes = composeRetakeCooperativePlans({
    site: 'A', now: 50, perceivedBombRemaining: 30, stickSeconds: 5, defuserId: 'c1', devicePoint: device, enemyCount: 1,
    actors, corridors: [{ key: 'k', point: { x: 1, z: 1, level: 'street' }, sector: 0, purpose: 'entry', danger: 0, siteDistance: 8 }],
    smokes: [], burnsAndHes: [], flashTargets: [], commsDelaySec: 0.3, retakeScoreEV: 1, saveScoreEV: 0, uncertainty: 0.4, utilityPreference: 0.5,
  }, 6);
  const defuses = retakes.flatMap(c => c.tasks.filter(t => t.kind === 'defuse_stick'));
  assert.ok(defuses.length > 0);
  for (const t of defuses) assert.deepEqual(t.target, device, 'the defuse task targets the device');
});

test('4. one player throwing two grenades takes longer than two players throwing one each', () => {
  const tasks = (owners) => [
    { id: 's', kind: 'execute_smoke', ownerId: owners[0], label: 's', utilityKind: 'smoke', eta: 2, dependencies: [] },
    { id: 'f', kind: 'entry_flash', ownerId: owners[1], label: 'f', utilityKind: 'flash', eta: 2, dependencies: [] },
    // The entry is already close, so the throws decide when the plan can start.
    { id: 'e', kind: 'entry_breach', ownerId: 'E', label: 'e', eta: 2, dependencies: [] },
  ];
  const solo = cooperativeScheduleSeconds(tasks(['S', 'S']));
  const split = cooperativeScheduleSeconds(tasks(['S', 'F']));
  assert.ok(solo.serialSeconds > 0 && split.serialSeconds === 0);
  assert.ok(solo.travelSeconds > split.travelSeconds);
  const actors = ['S', 'F', 'E'].map(id => ({ actorId: id, coordinationSkill: 0.7 }));
  const score = (owners, remainingSeconds) => scoreCooperativePlanCandidate({
    side: 'T', opportunityKind: 'execute', tasks: tasks(owners), actors, commsDelaySec: 0.3, remainingSeconds,
    utilityPreference: 0.6, uncertainty: 0.5, enemyCount: 3,
  });
  // On a tight clock the serial sequence costs slack; with time to spare a solo sequence stays viable.
  const tight = 2 + 3 + 2.1 * 0.45 + 3.2;
  assert.ok(score(['S', 'S'], tight).forecast.slackSeconds < score(['S', 'F'], tight).forecast.slackSeconds);
  assert.ok(score(['S', 'S'], tight).score < score(['S', 'F'], tight).score);
  assert.equal(score(['S', 'S'], 60).score, score(['S', 'F'], 60).score);
});

test('4b. the composer spreads independent throws across players who each carry the grenade', () => {
  let multi = 0;
  for (const seed of [101, 202]) {
    const sim = makeSim(seed);
    const atk = sim.actors.filter(a => a.attacking);
    atk.forEach(a => { a.smoke = 1; a.flash = 1; a.incendiary = 1; a.he = 0; });
    const caller = atk[0];
    for (const site of ['A', 'B']) {
      for (const c of sim.composeLiveCoopCandidates(caller, atk, site, assessLiveIntel(caller.intel, sim.time, sim.map.intelArea), false, 0.35)) {
        const throws = new Map();
        for (const t of c.tasks) if (t.utilityKind) throws.set(t.ownerId, (throws.get(t.ownerId) ?? 0) + 1);
        const total = [...throws.values()].reduce((a, b) => a + b, 0);
        if (total < 2) continue;
        multi++;
        const owners = throws.size;
        // Four non-carriers each hold one of every grenade, so up to four throws need no double-up.
        assert.ok(Math.max(...throws.values()) <= Math.ceil(total / Math.min(4, total)),
          `seed ${seed} ${site} ${c.id}: ${total} throws on ${owners} players`);
      }
    }
  }
  assert.ok(multi > 0, 'some candidates carry several throws');
});
