// ActorBrain Phase 4 (owner, 2026-12-17, Q4): a caller's task reaches each player as an offer. The player hears it
// at their own pace, weighs it on their own belief and preferences, and may accept, defer or decline. The caller's
// leadership and the player's coordination raise acceptance; disagreement lowers it but never to zero. Execute and
// retake dispatch act only on accepted tasks, and positional tasks progress from physical arrival.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createCoopPlanState, isTerminalCoopTaskStatus } from './fps/fpsLiveCooperativePlan.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

function live(seed = 42) {
  const f = fixture(seed, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), seed, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 75, roundLiveAt: 20 });
  const team = sim.actors.find(a => a.attacking).team;
  const allies = sim.actors.filter(a => a.team === team);
  return { sim, team, allies };
}

/** A committed T plan with one task for `owner`, heard by the owner at `heardAt`. */
function offer(sim, team, owner, task, heardAt = sim.time) {
  const order = sim.commitTeamPlan(team, { mode: 'execute', site: 'A', responders: [owner.id], until: sim.time + 20,
    strength: 1, reason: 'test', readyAt: sim.time, lifecycle: 'communicated' }, 'test');
  order.coop = createCoopPlanState({ planId: order.planId, revision: order.revision, side: 'T', site: 'A', kind: 'test',
    now: sim.time, until: order.until, participantHeardAt: { [owner.id]: heardAt },
    tasks: [{ label: 'test', ownerId: owner.id, ...task }] });
  owner.heardPlanId = order.planId;
  owner.heardPlanRevision = order.revision;
  Object.assign(owner, { hp: 100, channel: 0, bomb: false, target: undefined, damageAt: -100, lastShot: -100 });
  owner.tacticalChoice = undefined;
  return order;
}

test('each listener hears a call at their own time, after it is spoken; better coordination hears sooner', () => {
  const { sim, allies } = live();
  const [caller, ...rest] = allies;
  const candidate = { id: 'probe', side: 'T', site: 'A', tasks: [], forecast: undefined };
  const coop = sim.instantiateCoopPlanState(candidate, 'x:p1', 1, allies, caller, sim.time + .4, sim.time + 10);
  assert.equal(coop.participants[caller.id].heardAt, sim.time, 'the caller knows the call at once');
  for (const a of rest) assert.ok(coop.participants[a.id].heardAt > sim.time + .4, `${a.id} hears after the call is spoken`);
  const orig = sim.skill.bind(sim);
  const delayAt = level => { sim.skill = (p, k, f) => (k === 'coordination' ? level : orig(p, k, f)); return sim.listenerDelay(rest[0]); };
  assert.ok(delayAt(.9) < delayAt(.2), 'a well coordinated listener takes the call in sooner');
});

test('disagreement lowers acceptance and leadership raises it, but acceptance never falls to zero', () => {
  const { sim, team, allies } = live();
  const [caller, owner] = allies;
  const order = offer(sim, team, owner, { id: 'stage', kind: 'stage_corridor', target: { x: owner.x + 8, z: owner.z, level: owner.level } });
  const task = order.coop.tasks[0];
  const orig = sim.skill.bind(sim);
  sim.activeCaller = () => caller;
  const chance = (pressure, leadership, coordination) => {
    sim.tacticalBeliefFor = () => ({ pressureAt: () => pressure, pockets: [] });
    sim.skill = (p, k, f) => (k === 'calling' ? leadership : k === 'coordination' ? coordination : orig(p, k, f));
    return sim.taskOfferAnswer(owner, task, order.coop, order.revision).chance;
  };
  assert.ok(chance(1.5, .5, .5) < chance(0, .5, .5), 'a player who reads the space as held is less willing');
  assert.ok(chance(.3, .9, .5) > chance(.3, .1, .5), 'a stronger caller is followed more');
  assert.ok(chance(.3, .5, .9) > chance(.3, .5, .1), 'a more coordinated player follows more');
  assert.ok(chance(1.5, 0, 0) >= .15, 'acceptance never falls to zero');
});

test('a player defers, then accepts or declines; a decline is final for that player, says why, and goes to repair', () => {
  let accepted = 0, declined = 0, deferredFirst = 0;
  for (let s = 1; s <= 24; s++) {
    const { sim, team, allies } = live();
    sim.episodeSeed = s * 7919;
    const [caller, owner] = allies;
    sim.activeCaller = () => caller;
    const repairs = [];
    const repair = sim.repairTeamPlan.bind(sim);
    sim.repairTeamPlan = (t, e) => { repairs.push(e); return repair(t, e); };
    // A contested space with a weak caller makes declines possible without forcing them.
    sim.tacticalBeliefFor = () => ({ pressureAt: () => 1.4, pockets: [] });
    const order = offer(sim, team, owner, { id: 'stage', kind: 'stage_corridor', target: { x: owner.x + 8, z: owner.z, level: owner.level } });
    const task = order.coop.tasks[0];
    sim.syncPlanParticipation(owner);
    if (task.status === 'pending' || task.status === 'communicated') deferredFirst++;
    sim.time += 3.5;
    sim.syncPlanParticipation(owner);
    if (task.status === 'accepted' && task.ownerId === owner.id) accepted++;
    else {
      // The decline is recorded on the player; repair either re-offers the task to someone else or, with nobody able
      // to take it, leaves it rejected.
      assert.ok(task.declinedBy?.includes(owner.id), `seed ${s}: the decline is recorded (${task.status})`);
      assert.match(order.coop.participants[owner.id].reason ?? '', /^Declined:/);
      assert.ok(
        task.status === 'rejected' || (task.ownerId !== owner.id && !isTerminalCoopTaskStatus(task.status)),
        `seed ${s}: a declined offer goes to another player or stays rejected (${task.status}, ${task.ownerId})`,
      );
      assert.ok(repairs.some(e => e.kind === 'task_rejected' && e.taskId === 'stage'), `seed ${s}: a decline goes to plan repair`);
      declined++;
    }
  }
  assert.ok(accepted > 0 && declined > 0, `both answers occur across seeds (accepted ${accepted}, declined ${declined})`);
  assert.ok(deferredFirst > 0, 'some players take a moment before answering');
});

test('an offer heard on a stale revision is not answered', () => {
  const { sim, team, allies } = live();
  const owner = allies[1];
  const order = offer(sim, team, owner, { id: 'stage', kind: 'stage_corridor', target: { x: owner.x + 8, z: owner.z, level: owner.level } });
  owner.heardPlanRevision = order.revision - 1;
  sim.syncPlanParticipation(owner);
  assert.ok(!isTerminalCoopTaskStatus(order.coop.tasks[0].status) && order.coop.tasks[0].status !== 'accepted');
});

test('positional tasks progress from physical arrival only', () => {
  const { sim, team, allies } = live();
  const owner = allies[1];
  const there = { x: owner.x, z: owner.z, level: owner.level };
  for (const [kind, arrived] of [['stage_corridor', 'completed'], ['lurk_hold', 'in_progress']]) {
    const far = offer(sim, team, owner, { id: `${kind}-far`, kind, target: { x: owner.x + 6, z: owner.z, level: owner.level } });
    far.coop.tasks[0].status = 'accepted';
    sim.progressPositionalTasks(owner, far.coop);
    assert.equal(far.coop.tasks[0].status, 'accepted', `${kind}: nothing happens 6 m away`);
    const near = offer(sim, team, owner, { id: kind, kind, target: there });
    near.coop.tasks[0].status = 'accepted';
    sim.progressPositionalTasks(owner, near.coop);
    assert.equal(near.coop.tasks[0].status, arrived, `${kind}: arrival gives ${arrived}`);
    if (arrived === 'completed') assert.equal(near.coop.tasks[0].physicalVerified, true);
  }
});

test('execute and retake dispatch never accept on a player\'s behalf', () => {
  const src = readFileSync(fileURLToPath(new URL('./fps/fpsLiveSimulation.ts', import.meta.url)), 'utf8');
  assert.doesNotMatch(src, /Accepted on dispatch/);
});
