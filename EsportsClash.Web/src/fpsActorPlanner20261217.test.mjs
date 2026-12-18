// ActorBrain Phase 5 (owner, 2026-12-17): the multi-step planner. Plans are found from capability effects, not
// written down; different inventory, belief or teammates give different plans; an impossible goal gives none and the
// task goes back to the team; planning stays inside a fixed budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { ACTOR_CAPABILITIES, actorGoalMet } from './fps/fpsActorCapabilities.ts';
import { planActorGoal, ACTOR_PLAN_BUDGET, ACTOR_PLAN_MAX_DEPTH } from './fps/fpsActorPlanner.ts';
import { createCoopPlanState } from './fps/fpsLiveCooperativePlan.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

const state = (over = {}) => ({ atStaging: false, atTarget: false, cover: 0, smoke: 0, flash: 0, incendiary: 0,
  teammateUtilityPending: false, defused: false, ...over });
const world = (over = {}) => ({ goal: 'take_space', travelSeconds: 6, entrySeconds: 1.4, contested: 0.8,
  throwExposure: 0.35, dependencyWaitSeconds: Infinity, teammateCover: 0, clock: 60, defuseSeconds: 10,
  riskWeight: 6, ...over });
const opts = (seed = 1) => ({ goalKey: 'g', revision: 1, now: 0, seed, temperature: 0.42 });
const ids = plan => plan.steps.map(s => s.capability);
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];

test('every plan replays through the capabilities\' own preconditions and effects to the goal', () => {
  const cases = [
    [state({ flash: 1 }), world()], [state({ smoke: 1, flash: 2 }), world({ contested: 1.4 })],
    [state({ teammateUtilityPending: true }), world({ dependencyWaitSeconds: 2, teammateCover: .6 })],
    [state({ atStaging: true }), world({ goal: 'defuse', clock: 20 })],
  ];
  for (const [s0, w] of cases) for (const seed of SEEDS) {
    const { plan } = planActorGoal(s0, w, opts(seed));
    assert.ok(plan, 'a reachable goal is planned');
    assert.ok(plan.steps.length <= ACTOR_PLAN_MAX_DEPTH);
    let s = s0, seconds = 0;
    for (const step of plan.steps) {
      const cap = ACTOR_CAPABILITIES.find(c => c.id === step.capability);
      assert.ok(cap.applicable(s, w), `${step.capability} is applicable where the plan uses it`);
      seconds += cap.cost(s, w).seconds;
      s = cap.apply(s, w);
    }
    assert.ok(actorGoalMet(s, w), 'the plan ends at its goal');
    assert.ok(seconds <= w.clock, 'within the clock');
  }
});

test('the same goal gives different plans for different inventory, belief and teammates', () => {
  const plans = (s0, w) => SEEDS.map(seed => ids(planActorGoal(s0, w, opts(seed)).plan).join('>'));
  const careful = plans(state({ flash: 1 }), world({ contested: 1.2, riskWeight: 9 }));
  assert.ok(careful.every(p => p.includes('throw_flash')), 'a careful player who believes the space is held flashes first');
  const quiet = plans(state({ flash: 1 }), world({ contested: 0.05 }));
  assert.ok(quiet.every(p => !p.includes('throw_')), 'nobody spends utility on space believed empty');
  const empty = plans(state(), world({ contested: 1.2, riskWeight: 9 }));
  assert.ok(empty.every(p => p === 'travel_staging>entry_peek'), 'without utility or help the player goes in');
  const helped = plans(state({ teammateUtilityPending: true }),
    world({ contested: 1.2, riskWeight: 9, dependencyWaitSeconds: 1.5, teammateCover: .65 }));
  assert.ok(helped.every(p => p.includes('wait_for_team')), 'a teammate\'s flash on the way is worth waiting for');
  assert.ok(new Set([...careful, ...quiet, ...empty, ...helped]).size >= 3, 'the situations give distinct plans');
});

test('near-equal plans vary with the episode draw; clear winners do not', () => {
  // Smoke and flash cover nearly the same here, so the draw decides which a player uses.
  const s0 = state({ smoke: 1, flash: 1 }), w = world({ contested: 1, riskWeight: 6 });
  const seen = new Set(SEEDS.concat([55, 89, 144, 233]).map(seed => ids(planActorGoal(s0, w, opts(seed)).plan).join('>')));
  assert.ok(seen.size > 1, `near-equal plans differ across episodes (${[...seen].join(' | ')})`);
});

test('an impossible goal gives no plan, and a player with no plan hands the task back', () => {
  assert.equal(planActorGoal(state(), world({ goal: 'defuse', clock: 4 }), opts()).plan, undefined);
  const f = fixture(42, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), 42, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 0.5, roundLiveAt: 20 });
  const team = sim.actors.find(a => a.attacking).team, owner = sim.actors.find(a => a.team === team);
  const target = { x: owner.x + 30, z: owner.z, level: owner.level };
  const order = sim.commitTeamPlan(team, { mode: 'execute', site: 'A', responders: [owner.id], until: 80, strength: 1,
    reason: 't', readyAt: 60, lifecycle: 'communicated' }, 't');
  order.coop = createCoopPlanState({ planId: order.planId, revision: order.revision, side: 'T', site: 'A', kind: 't',
    now: 60, until: 80, participantHeardAt: { [owner.id]: 60 },
    tasks: [{ id: 'go', kind: 'entry_breach', target, ownerId: owner.id, label: 't' }] });
  order.coop.tasks[0].status = 'accepted';
  const repairs = [];
  const repair = sim.repairTeamPlan.bind(sim);
  sim.repairTeamPlan = (t, e) => { repairs.push(e); return repair(t, e); };
  sim.stepActorPlan(owner, order.coop);
  assert.equal(owner.brain?.plan, undefined);
  assert.ok(repairs.some(e => e.kind === 'task_failed' && e.taskId === 'go'), 'the task goes back to the team');
});

test('planning stays inside a fixed budget', () => {
  const s0 = state({ smoke: 2, flash: 2, incendiary: 2, teammateUtilityPending: true });
  const w = world({ goal: 'defuse', contested: 1.5, dependencyWaitSeconds: 2, teammateCover: .65, clock: 90 });
  const r = planActorGoal(s0, w, opts());
  assert.ok(r.expansions <= ACTOR_PLAN_BUDGET, `${r.expansions} expansions`);
  const started = performance.now();
  for (let i = 0; i < 300; i++) planActorGoal(s0, w, opts(i));
  const each = (performance.now() - started) / 300;
  assert.ok(each < 2, `a worst-case plan takes ${each.toFixed(3)} ms`);
});

test('a player carries out the utility step of its own plan', () => {
  const f = fixture(42, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), 42, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 75, roundLiveAt: 20 });
  const team = sim.actors.find(a => a.attacking).team;
  const owner = sim.actors.find(a => a.team === team && a.hp > 0);
  const run = (pressure) => {
    Object.assign(owner, { flash: 1, smoke: 0, incendiary: 0, utilityPreparation: undefined, reload: 0, weaponReady: 0,
      utilityAt: 0, brain: undefined, channel: 0, target: undefined });
    sim.tacticalBeliefFor = () => ({ pressureAt: () => pressure, pockets: [] });
    sim.inImmediateFight = () => false;
    sim.tVal = () => 0.1;
    const target = { x: owner.x + 6, z: owner.z, level: owner.level };
    const order = sim.commitTeamPlan(team, { mode: 'execute', site: 'A', responders: [owner.id], until: 80, strength: 1,
      reason: 't', readyAt: 60, lifecycle: 'communicated' }, 't');
    order.coop = createCoopPlanState({ planId: order.planId, revision: order.revision, side: 'T', site: 'A', kind: 't',
      now: 60, until: 80, participantHeardAt: { [owner.id]: 60 },
      tasks: [{ id: 'go', kind: 'entry_breach', target, ownerId: owner.id, label: 't' }] });
    order.coop.tasks[0].status = 'accepted';
    let thrown;
    sim.throwUtility = (_p, kind) => { thrown = kind; return true; };
    sim.stepActorPlan(owner, order.coop);
    return { plan: owner.brain?.plan, thrown };
  };
  const held = run(1.4);
  assert.ok(held.plan && ids(held.plan).includes('throw_flash'));
  assert.equal(held.thrown, 'flash', 'the player throws its own flash before going in');
  const empty = run(0);
  assert.ok(empty.plan && !ids(empty.plan).some(id => id.startsWith('throw_')));
  assert.equal(empty.thrown, undefined);
});
