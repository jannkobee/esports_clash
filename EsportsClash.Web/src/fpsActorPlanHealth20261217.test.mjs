// ActorBrain Phases 6-7 (owner, 2026-12-17): plan health and personal experience.
// Phase 6: an overdue step triggers one replan, not a loop; quiet thinks never replan; a replan that drops a held
// commitment ends it through endTacticalChoice with a reason; teammates lost at a spot this round make that spot's
// task less attractive. Phase 7: experience comes only from what the player itself lived, its effect is bounded,
// and nothing reaches playbooks or learning reports.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createCoopPlanState } from './fps/fpsLiveCooperativePlan.ts';
import { assessActorPlanHealth, spotFailurePenalty } from './fps/fpsActorPlanHealth.ts';
import { actorExperienceBias, recordActorEpisode, ACTOR_EXPERIENCE_MAX_SHIFT } from './fps/fpsActorBrain.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

function live(seed = 42) {
  const f = fixture(seed, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), seed, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 75, roundLiveAt: 20 });
  const team = sim.actors.find(a => a.attacking).team;
  const owner = sim.actors.find(a => a.team === team);
  Object.assign(owner, { flash: 0, smoke: 0, incendiary: 0, channel: 0, target: undefined, brain: undefined });
  sim.inImmediateFight = () => false;
  return { sim, team, owner };
}
function task(sim, team, owner, target, kind = 'entry_breach') {
  const order = sim.commitTeamPlan(team, { mode: 'execute', site: 'A', responders: [owner.id], until: sim.time + 30,
    strength: 1, reason: 't', readyAt: sim.time, lifecycle: 'communicated' }, 't');
  order.coop = createCoopPlanState({ planId: order.planId, revision: order.revision, side: 'T', site: 'A', kind: 't',
    now: sim.time, until: order.until, participantHeardAt: { [owner.id]: sim.time },
    tasks: [{ id: 'go', kind, target, ownerId: owner.id, label: 't' }] });
  order.coop.tasks[0].status = 'accepted';
  owner.heardPlanId = order.planId;
  owner.heardPlanRevision = order.revision;
  return order;
}

test('an overdue step triggers one replan, not a loop', () => {
  const { sim, team, owner } = live();
  const order = task(sim, team, owner, { x: owner.x + 25, z: owner.z, level: owner.level });
  sim.stepActorPlan(owner, order.coop);
  const first = owner.brain.plan;
  assert.ok(first && first.replans === 0);
  owner.tacticalChoice = { key: 'k', phase: 'hold', until: sim.time + 60 };
  let replans = 0, last = first;
  // The player never moves: the travel step goes overdue once, then is marked and left to the team.
  for (let t = 0; t < 40; t += 0.5) {
    sim.time += 0.5;
    sim.stepActorPlan(owner, order.coop);
    if (owner.brain.plan !== last) { replans++; last = owner.brain.plan; }
  }
  assert.equal(replans, 1, 'one replan for the overdue step');
  assert.equal(owner.commitmentEnd?.reason, 'overdue', 'the held commitment ends with a reason');
});

test('quiet thinks with no new evidence never replan', () => {
  const { sim, team, owner } = live();
  const order = task(sim, team, owner, { x: owner.x + 25, z: owner.z, level: owner.level });
  sim.stepActorPlan(owner, order.coop);
  const plan = owner.brain.plan;
  for (let i = 0; i < 10; i++) { sim.time += 0.3; sim.stepActorPlan(owner, order.coop); }
  assert.equal(owner.brain.plan, plan);
  owner.evidenceRevision = (owner.evidenceRevision ?? 0) + 1;
  sim.time += 0.3;
  sim.stepActorPlan(owner, order.coop);
  assert.notEqual(owner.brain.plan, plan, 'new evidence does reopen the plan');
});

test('teammates lost at a spot this round make that spot\'s task less attractive', () => {
  const { sim, team, owner } = live();
  const target = { x: owner.x + 12, z: owner.z, level: owner.level };
  const order = task(sim, team, owner, target, 'stage_corridor');
  const chance = () => sim.taskOfferAnswer(owner, order.coop.tasks[0], order.coop, order.revision).chance;
  const before = chance();
  sim.roundDeathSpots[team].push({ x: target.x + 1, z: target.z, level: target.level });
  const once = chance();
  sim.roundDeathSpots[team].push({ x: target.x - 1, z: target.z + 1, level: target.level });
  const twice = chance();
  assert.ok(once < before && twice < once, `${before.toFixed(3)} > ${once.toFixed(3)} > ${twice.toFixed(3)}`);
  assert.ok(twice >= 0.15, 'never to zero');
  assert.equal(spotFailurePenalty(Array(9).fill(target), target), 0.9, 'bounded');
  assert.equal(spotFailurePenalty([{ x: target.x + 20, z: target.z }], target), 0, 'only near the spot');
  sim.roundDeathSpots[team].length = 0;
});

test('plan health is pure and signals each reason once', () => {
  const plan = { steps: [{ capability: 'travel_staging', expect: { seconds: 2, risk: 0 }, startedAt: 0 }],
    index: 0, revision: 1, goalKey: 'g', seconds: 2, risk: 0, value: 2, createdAt: 0 };
  const observed = { atStaging: false, atTarget: false, cover: 0, smoke: 0, flash: 0, incendiary: 0,
    teammateUtilityPending: false, defused: false };
  const base = { plan, stepIndex: 0, observed, clock: 60, evidenceRevision: 1, planEvidenceRevision: 1, lastReplanAt: 0 };
  assert.equal(assessActorPlanHealth({ ...base, now: 1 }).replan, false);
  assert.equal(assessActorPlanHealth({ ...base, now: 10 }).reason, 'overdue');
  plan.steps[0].replanned = true;
  assert.equal(assessActorPlanHealth({ ...base, now: 10 }).replan, false, 'a marked step does not replan again');
  assert.equal(assessActorPlanHealth({ ...base, now: 10, evidenceRevision: 2 }).reason, 'evidence');
});

test('experience is bounded and shifts a player\'s own offers in the direction it lived', () => {
  const at = { x: 3, z: 4, level: 'street' };
  const brain = { intent: {} };
  for (let i = 0; i < 20; i++) recordActorEpisode(brain, { round: 2, at: i, kind: 'died', ...at });
  assert.equal(actorExperienceBias(brain.experience, at, 2), -ACTOR_EXPERIENCE_MAX_SHIFT);
  assert.ok(brain.experience.episodes.length <= 24, 'bounded memory');
  const won = { intent: {} };
  for (let i = 0; i < 20; i++) recordActorEpisode(won, { round: 2, at: i, kind: 'won_duel', ...at });
  assert.equal(actorExperienceBias(won.experience, at, 2), ACTOR_EXPERIENCE_MAX_SHIFT);
  const one = { intent: {} };
  recordActorEpisode(one, { round: 2, at: 0, kind: 'died', ...at });
  assert.ok(Math.abs(actorExperienceBias(one.experience, at, 9)) < Math.abs(actorExperienceBias(one.experience, at, 2)),
    'older rounds count less');
  assert.equal(actorExperienceBias(brain.experience, { x: 40, z: 4, level: 'street' }, 2), 0, 'only near where it happened');

  const { sim, team, owner } = live();
  const target = { x: owner.x + 12, z: owner.z, level: owner.level };
  const order = task(sim, team, owner, target, 'stage_corridor');
  const chance = () => sim.taskOfferAnswer(owner, order.coop.tasks[0], order.coop, order.revision).chance;
  const before = chance();
  owner.brain = { intent: {} };
  recordActorEpisode(owner.brain, { round: sim.round, at: 1, kind: 'died', ...target });
  assert.ok(chance() < before, 'a player who died there is less willing to go back');
});

test('experience comes only from events the player lived, and stays out of playbooks and reports', () => {
  const f = fixture(7, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), 7, f.identity, { skillProfiles: f.profiles });
  for (let i = 0; i < 30 * 90; i++) sim.step(1 / 30);
  for (const a of sim.actors) {
    const episodes = a.brain?.experience?.episodes ?? [];
    const died = episodes.filter(e => e.kind === 'died').length;
    const won = episodes.filter(e => e.kind === 'won_duel').length;
    assert.ok(died <= a.deaths, `${a.id}: a death episode for each own death`);
    assert.ok(won <= a.kills, `${a.id}: a duel episode only for own kills`);
    if (a.deaths && episodes.length < 24) assert.equal(died, a.deaths);
  }
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fps');
  const readers = fs.readdirSync(dir).filter(n => n.endsWith('.ts') &&
    /recordActorEpisode|actorExperienceBias|\.experience\b/.test(fs.readFileSync(path.join(dir, n), 'utf8')));
  assert.deepEqual(readers.sort(), ['fpsActorBrain.ts', 'fpsLiveSimulation.ts'],
    'only the brain and the live simulation touch experience: no playbook, report or official path');
});
