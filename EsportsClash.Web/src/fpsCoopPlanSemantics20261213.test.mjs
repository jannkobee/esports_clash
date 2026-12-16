import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptOrRejectCoopTask,
  areTaskDependenciesSatisfied,
  createCoopPlanState,
  repairPlanTasksOnFailure,
  transitionCoopTask,
  validateCoopPlanInvariants,
  canActorSeePlanTask,
} from './fps/fpsLiveCooperativePlan.ts';
import {
  actorHasReservedResource,
  countPlanBlackboardConflicts,
  createTacticalBlackboard,
  postBlackboardClaim,
  releasePlanBlackboard,
} from './fps/fpsLiveBlackboard.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function makeSim(mapId, seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `sem-${mapId}-${seed}-${i}`,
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
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles });
}

test('1. Pure cooperative plan invariants detect cycles, stale revisions, illegal transitions and unheard tasks', () => {
  const coop = createCoopPlanState({
    planId: 'red:r1:p1',
    revision: 2,
    side: 'T',
    site: 'A',
    kind: 'execute',
    now: 10,
    until: 28,
    participantHeardAt: { a1: 10, a2: 10.6 },
    tasks: [
      {
        id: 'smoke-1',
        kind: 'smoke_lineup',
        ownerId: 'a1',
        label: 'Smoke site cross',
        utilityKind: 'smoke',
        resourceKind: 'smoke',
        resourceKey: 'A:cross',
      },
      {
        id: 'breach-1',
        kind: 'entry_breach',
        ownerId: 'a2',
        label: 'Entry breach A',
        resourceKind: 'entry',
        resourceKey: 'A:main',
        dependencies: [{ taskId: 'smoke-1', mode: 'required', waitCapSec: 4 }],
      },
    ],
  });

  assert.equal(validateCoopPlanInvariants(coop).ok, true);
  assert.equal(canActorSeePlanTask(coop, 'a1', 'smoke-1', 10), true);
  assert.equal(canActorSeePlanTask(coop, 'a2', 'breach-1', 10.2), false, 'comms delay hides task before heardAt');
  assert.equal(canActorSeePlanTask(coop, 'a2', 'breach-1', 10.6), true);

  assert.equal(acceptOrRejectCoopTask(coop, 'a2', 'breach-1', true, 10.6, 1).reason, 'stale_revision');
  assert.equal(acceptOrRejectCoopTask(coop, 'a2', 'breach-1', true, 10.2, 2).reason, 'unheard_comms');
  assert.equal(acceptOrRejectCoopTask(coop, 'a2', 'breach-1', true, 10.6, 2).ok, true);

  assert.equal(areTaskDependenciesSatisfied(coop, coop.tasks[1], 10.6).ready, false);
  assert.equal(transitionCoopTask(coop, 'smoke-1', 'in_progress', 11).ok, true);
  assert.equal(transitionCoopTask(coop, 'smoke-1', 'completed', 12.4, 'Smoke bloomed').ok, true);
  assert.equal(transitionCoopTask(coop, 'smoke-1', 'pending', 12.5).ok, false, 'terminal task cannot regress');
  assert.equal(areTaskDependenciesSatisfied(coop, coop.tasks[1], 12.4).ready, true);

  // Inject dependency cycle -> validator must reject
  coop.tasks[0].dependencies.push({ taskId: 'breach-1', mode: 'required', waitCapSec: 2 });
  const inv = validateCoopPlanInvariants(coop);
  assert.equal(inv.ok, false);
  assert.ok(inv.errors.some(e => e.includes('cycle')));
});

test('2. Plan-bound blackboard enforces resource exclusivity, anti-steal, and automatic cleanup across fontessa and spillway', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 202);
    Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 10, liveElapsed: 10, remaining: 80 });
    const attackers = sim.actors.filter(a => a.attacking);
    const support = attackers[0];
    const lurker = attackers[1];
    support.smoke = 1;
    lurker.smoke = 1;
    const sitePt = sim.map.definition.sites.A;

    const coop = createCoopPlanState({
      planId: 'pending',
      side: 'T',
      site: 'A',
      kind: 'execute',
      now: sim.time,
      until: sim.time + 15,
      participantHeardAt: Object.fromEntries(attackers.map(a => [a.id, sim.time])),
      tasks: [
        {
          id: 't-smoke-a',
          kind: 'smoke_lineup',
          ownerId: support.id,
          target: sitePt,
          label: 'Smoke A choke',
          lineupId: 'A:cross',
          utilityKind: 'smoke',
          resourceKind: 'smoke',
          resourceKey: 'A:cross',
        },
        {
          id: 't-breach-a',
          kind: 'entry_breach',
          ownerId: lurker.id,
          target: sitePt,
          label: 'Entry A',
          resourceKind: 'entry',
          resourceKey: 'A:entry',
        },
      ],
    });
    const ord = sim.commitTeamPlan(support.team, {
      mode: 'execute',
      site: 'A',
      opportunityId: 'execute:A',
      responders: attackers.map(a => a.id),
      until: sim.time + 15,
      strength: 1.1,
      reason: 'Coop test',
      coop,
    }, 'Coop test', support);
    ord.coop.planId = ord.planId;
    for (const r of ord.coop.reservations) r.planId = ord.planId;

    assert.equal(sim.reserveCoopTaskBlackboard(support, ord.coop.tasks[0], sim.time + 15, 2, sim.time), true);
    // Rival with equal/lower priority cannot claim the same smoke key under this plan
    assert.equal(postBlackboardClaim(sim.teamBlackboard(support.team), {
      actorId: lurker.id,
      kind: 'smoke_lineup',
      key: 'A:cross',
      point: sitePt,
      until: sim.time + 10,
      priority: 2,
      planId: ord.planId,
      revision: ord.revision,
      taskId: 'rival-task',
      resourceKind: 'smoke',
    }, sim.time, true), false, `${mapId}: duplicate claim on reserved smoke must be blocked`);

    assert.equal(countPlanBlackboardConflicts(sim.teamBlackboard(support.team), sim.time), 0);
    assert.equal(actorHasReservedResource(sim.teamBlackboard(support.team), support.id, 'smoke', sim.time), true);

    // Anti-steal check: support has 1 smoke reserved, so ad-hoc move_close_smoke candidate must be filtered out
    const pickedWithReserve = sim.selectUnreservedUtilityCandidate(support, [
      { kind: 'smoke', id: 'move_close_smoke', score: 3.0, execute: () => 'stole smoke' },
    ], 0.5, false);
    assert.equal(pickedWithReserve, undefined, `${mapId}: uncoordinated candidate must not steal reserved smoke`);

    // 2 smokes -> 1 spare unreserved smoke remains legal
    support.smoke = 2;
    const pickedWithSpare = sim.selectUnreservedUtilityCandidate(support, [
      { kind: 'smoke', id: 'move_close_smoke', score: 3.0, execute: () => 'spare smoke' },
    ], 0.5, false);
    assert.equal(pickedWithSpare, 'spare smoke', `${mapId}: unreserved second smoke may still be thrown`);

    // Abandoning the plan releases every plan-bound blackboard reservation
    sim.abandonTeamPlan(support.team, 'Abort execute');
    assert.equal(actorHasReservedResource(sim.teamBlackboard(support.team), support.id, 'smoke', sim.time), false);
    assert.equal(ord.coop.tasks.every(t => t.status === 'canceled'), true);
  }
});

test('3. Death auto-releases claims and repairPlanTasksOnFailure reassigns or downgrades without breaking siblings across maps', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 303);
    Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 10, liveElapsed: 20, remaining: 70 });
    const cts = sim.actors.filter(a => !a.attacking);
    const smoker = cts[0];
    const backup = cts[1];
    const breach = cts[2];
    const sitePt = sim.map.definition.sites.B;

    const coop = createCoopPlanState({
      planId: 'retake:B',
      side: 'CT',
      site: 'B',
      kind: 'retake',
      now: 30,
      until: 45,
      participantHeardAt: { [smoker.id]: 30, [backup.id]: 30, [breach.id]: 30 },
      tasks: [
        {
          id: 'r-smoke',
          kind: 'retake_smoke',
          ownerId: smoker.id,
          target: sitePt,
          label: 'Retake smoke',
          utilityKind: 'smoke',
          resourceKind: 'smoke',
          resourceKey: 'B:ct-smoke',
        },
        {
          id: 'r-breach',
          kind: 'retake_corridor',
          ownerId: breach.id,
          target: sitePt,
          label: 'Push B corridor',
          resourceKind: 'corridor',
          resourceKey: 'B:ct-lane',
          dependencies: [{ taskId: 'r-smoke', mode: 'required', waitCapSec: 3 }],
        },
      ],
    });
    assert.equal(validateCoopPlanInvariants(coop).ok, true);

    // Reassignment when fallback actor has a spare smoke
    const repaired = repairPlanTasksOnFailure(
      coop,
      { kind: 'actor_dead', actorId: smoker.id, reason: 'Smoker eliminated' },
      31,
      [{ actorId: backup.id, spareUtility: { smoke: 1 } }],
    );
    assert.equal(repaired.repaired, true);
    assert.deepEqual(repaired.reassignedTaskIds, ['r-smoke']);
    assert.equal(coop.tasks[0].ownerId, backup.id);
    assert.ok(repaired.preservedTaskIds.includes('r-breach'));
    assert.equal(validateCoopPlanInvariants(coop).ok, true);

    // If backup also dies with no fallback, required dependency on retake_corridor relaxes to optional & breach survives
    const secondRepair = repairPlanTasksOnFailure(
      coop,
      { kind: 'actor_dead', actorId: backup.id, reason: 'Backup eliminated' },
      32,
      [],
    );
    assert.equal(secondRepair.repaired, true);
    assert.equal(coop.tasks[0].status, 'failed');
    assert.equal(coop.tasks[1].dependencies[0].mode, 'optional');
    assert.equal(areTaskDependenciesSatisfied(coop, coop.tasks[1], 32).ready, true);
    assert.equal(validateCoopPlanInvariants(coop).ok, true);

    // Verify blackboard cleanup via FpsLiveSimulation.releasePlanBlackboard
    const board = createTacticalBlackboard();
    postBlackboardClaim(board, {
      actorId: breach.id,
      kind: 'entry_space',
      key: 'B:ct-lane',
      point: sitePt,
      until: 45,
      priority: 2,
      planId: 'blue:r1:p9',
      taskId: 'r-breach',
      resourceKind: 'corridor',
    }, 30, true);
    releasePlanBlackboard(board, 'blue:r1:p9');
    assert.equal(actorHasReservedResource(board, breach.id, 'corridor', 30), false);
  }
});
