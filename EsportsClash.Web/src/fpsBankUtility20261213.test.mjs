import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation, LIVE_FPS_STEP } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsUtilityLearner, fpsUtilityThrowKey } from './fps/fpsUtilityBrain.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';

const cards = Array.from({ length: 10 }, (_, i) => ({ id: `bank-${i}`, name: `Op ${i}`,
  stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
const teams = [cards.slice(0, 5), cards.slice(5)];
const identity = createFpsIdentityContext(...teams);
const fixtures = [
  ['fontessa', 'flash', { x: -40, z: 0 }, { x: -34, z: 12 }],
  ['fontessa', 'he', { x: -36, z: -6 }, { x: -25.1, z: 7 }],
  ['fontessa', 'incendiary', { x: -36, z: -6 }, { x: -25.1, z: 7 }],
  ['fontessa', 'smoke', { x: -40, z: 6 }, { x: -34, z: 12 }],
];

for (const [mapId, kind, origin, target] of fixtures) {
  test(`${mapId} ${kind} can bank off a real wall during the bot release`, () => {
    const sim = new FpsLiveSimulation(...teams, 101, identity, { mapId, utilityLearning: { mode: 'learn' } });
    const p = sim.actors.find(a => a.attacking === (kind === 'flash' || kind === 'smoke'));
    for (const a of sim.actors) if (a !== p) a.hp = 0;
    sim.phase = 'live';
    sim.time = 25;
    const floor = sim.map.terrain.groundHeight(origin);
    Object.assign(p, { ...origin, level: origin.level, groundY: floor, jumpY: floor,
      contactAt: sim.time - .6, damageAt: -10, utilityAt: 0, profile: undefined,
      weaponReady: 0, reload: 0, [kind]: 1 });

    assert.ok(sim.throwUtility(p, kind, target, undefined, undefined, false), 'could not prepare a game throw');
    const prep = p.utilityPreparation;
    const bank = prep?.throwPlan?.bank;
    assert.ok(bank, 'the launch should select a bank candidate');
    assert.equal(sim.grenades.length, 0);
    sim.time = prep.readyAt;
    sim.releaseUtilityPreparation(p);
    const [grenade] = sim.grenades;
    assert.ok(grenade && grenade.releaseAt > sim.time && grenade.throwStyle === 'banked');
    assert.equal(p[kind], 0);
    const lesson = sim.throwPlans.get(grenade.id);

    for (let tick = 0; tick < 300 && sim.grenades.includes(grenade); tick++) {
      sim.time += LIVE_FPS_STEP;
      sim.stepGrenades(LIVE_FPS_STEP);
    }
    assert.ok(!sim.grenades.includes(grenade), 'the grenade should take effect on its normal fuse');
    assert.equal(lesson.firstWall?.axis, bank.axis);
    assert.ok(Math.abs(lesson.firstWall.face - bank.face) <= .22, 'the game must hit the chosen face or its adjacent trim');
    assert.ok(Math.hypot(grenade.x - target.x, grenade.z - target.z) < 3.2);
    assert.equal(grenade.level ?? 'street', target.level ?? 'street');
    sim.time += 10;
    sim.stepActiveUtilityGrades();
    const brain = sim.utilityFor(p.team).checkpoint();
    assert.equal(brain.entries[lesson.plan.key]?.attempts, 1, 'record a real outcome for the bank');
    const directKey = fpsUtilityThrowKey(mapId, kind, sim.utilityHandPoint(p, target), target);
    assert.equal(brain.entries[directKey], undefined, 'the bank lesson must not overwrite direct aim');
  });
}

test('open throws still favor direct aim and the bank option respects the safety filter', () => {
  const map = getLiveMapRuntime('fontessa');
  const learner = new FpsUtilityLearner();
  const [,, origin, target] = fixtures[0];
  const height = 1.55 + map.terrain.groundHeight(origin);
  const options = { releaseFrom: () => origin };
  const bank = learner.plan('flash', origin, target, height, map, undefined, undefined, .8, options);
  assert.ok(bank?.bank);
  const direct = learner.plan('flash', origin, target, height, map, undefined, undefined, .8);
  assert.deepEqual(learner.plan('flash', origin, target, height, map, undefined, undefined, .8,
    { ...options, accepts: () => false }), direct);

  const nearby = map.navNodes.find(p => {
    const range = Math.hypot(p.x - origin.x, p.z - origin.z);
    return range >= 4 && range <= 7 && map.sightline(origin, p, height, map.terrain.groundHeight(p) + 1.55);
  });
  assert.ok(nearby);
  const chosen = learner.plan('flash', origin, nearby, height, map, undefined, undefined, .8, options);
  assert.ok(chosen && !chosen.bank);
});

test('a bank learns a reflected correction and recalls it without changing the direct throw record', () => {
  const learner = new FpsUtilityLearner({ mode: 'learn' });
  const [mapId,, origin, target] = fixtures[0];
  const map = getLiveMapRuntime(mapId);
  const height = 1.55 + map.terrain.groundHeight(origin);
  const targetFloor = map.terrain.groundHeight(target);
  const options = { releaseFrom: () => origin };
  const choose = () => learner.plan('flash', origin, target, height, map, undefined, undefined, .8, options);
  const plan = choose();
  assert.ok(plan?.bank);
  const axis = plan.bank.axis;
  const miss = { ...target, [axis]: target[axis] + 4, y: targetFloor + 1.6 };
  learner.record({ key: plan.key, plan, intended: target, landing: miss, targetFloor, bankHit: true });
  const entry = learner.brain.entries[plan.key];
  assert.ok((axis === 'x' ? entry.aimDx : entry.aimDz) > 0, 'movement after reflection reverses on the normal axis');
  learner.record({ key: plan.key, plan, intended: target, landing: { ...target, y: targetFloor + 1.6 }, targetFloor, bankHit: true });
  const remembered = choose();
  assert.equal(remembered?.source, 'remembered');
  assert.equal(remembered?.key, plan.key);
  assert.deepEqual(remembered?.aimTarget, plan.aimTarget);
  assert.equal(learner.brain.entries[fpsUtilityThrowKey(mapId, 'flash', origin, target)], undefined);

  const missedWall = new FpsUtilityLearner({ mode: 'learn' });
  const lesson = missedWall.record({ key: plan.key, plan, intended: target, landing: { ...target, y: targetFloor + 1.6 },
    targetFloor, bankHit: false, tacticalAchieved: true });
  assert.equal(lesson.success, false, 'a good effect without the planned wall contact does not confirm a bank');
  assert.equal(missedWall.brain.entries[plan.key].successes, 0);
});
