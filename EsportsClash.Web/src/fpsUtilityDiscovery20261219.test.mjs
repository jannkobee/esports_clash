import test from 'node:test';
import assert from 'node:assert/strict';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { SIM_FLIGHT_STEP, throwOpeningFloors, utilityHandPoint } from './fps/fpsLiveSimulationCore.ts';
import { FpsUtilityLearner, findFpsThrowSpot, fpsThrowClearsOverhead } from './fps/fpsUtilityBrain.ts';
import { previewUtilityFlight, launchLiveGrenade, stepLiveGrenade } from './fps/fpsLiveGrenades.ts';
import { liveSmokeRequest, liveSmokeDangerLines, scoreLiveSmokeCandidates } from './fps/fpsSmokePlanner.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

const map = getLiveMapRuntime('fontessa');
const range = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Actual jump releases from the opening-round audit. The hand exits the
// collider's horizontal footprint during the same tick it reaches the underside.
for (const [face, from, aim, flight, body, target] of [
  ['mid-window-t-door-lintel', {x:-3.171307,z:16.84355}, {x:-1.532629,z:-13.312112}, 2.250987,
    {x:-3.0224,z:17.05194}, {x:-1.48,z:-14.28}],
  ['garden-pergola-rafter-0', {x:-17.747533,z:-23.380188}, {x:-17.729497,z:5.056487}, 2.915801,
    {x:-17.9074,z:-23.58}, {x:-17.725,z:12.514}],
]) {
  test(`release clearance accounts for the whole first step at ${face}`, () => {
    const g = launchLiveGrenade(1, 'smoke', 'p', 'red', from, aim, 0, false, 'jump', 1.55, undefined, flight, map);
    assert.equal(stepLiveGrenade(g, SIM_FLIGHT_STEP, map)?.id, face);
    assert.equal(fpsThrowClearsOverhead('smoke', 'jump', flight, from, aim, 1.55, map), false);
    const alt = findFpsThrowSpot('smoke', body, target, map);
    assert.ok(alt && map.walkable(alt.spot) && map.movementSegmentClear(body, alt.spot));
    const {spot, plan} = alt;
    const altHand = utilityHandPoint(spot, plan.aimTarget);
    const next = launchLiveGrenade(2, 'smoke', 'p', 'red', altHand, plan.aimTarget, 0, false,
      plan.style, map.terrain.groundHeight(spot) + 1.55, undefined, plan.flightTime, map);
    assert.equal(stepLiveGrenade(next, SIM_FLIGHT_STEP, map), undefined);
    for (let t = SIM_FLIGHT_STEP; t < next.detonateAt - 1e-8; t += SIM_FLIGHT_STEP)
      stepLiveGrenade(next, Math.min(SIM_FLIGHT_STEP, next.detonateAt - t), map);
    assert.ok(range(next, plan.estimate) < .001);
  });
}

test('opening discovery supplies supported, shared lines of sight on both sides', () => {
  for (const [attack, area] of [[true, 'A'], [false, 'B']]) {
    const q = liveSmokeRequest(map, attack, 'opening', area);
    const lines = liveSmokeDangerLines(map, q.watchers, q.exposures);
    const floors = lines.flatMap(l => throwOpeningFloors(map, l.from, l.to));
    assert.ok(floors.length && floors.length <= 6 * lines.length);
    assert.ok(floors.every(p => map.terrain.levelAllowed(p) && map.walkable(p)));
    const scored = scoreLiveSmokeCandidates(map, lines, q.exposures, q.corridor);
    assert.ok(scored.some(c => c.blocks.length > 1 && floors.some(p => range(p, c.target) < .001)), area);
  }
});

test('sampled skill error reaches the projectile exactly once and leaves the call unchanged', () => {
  const cards = Array.from({length:10}, (_, i) => ({id:`u-101-${i}`, name:`Op ${i}`,
    stats:{rifling:70,sniping:70,entry:70,utility:70,positioning:70,shotcalling:70}}));
  const teams = [cards.slice(0, 5), cards.slice(5)];
  const sim = new FpsLiveSimulation(...teams, 101, createFpsIdentityContext(...teams), {mapId:'fontessa'});
  sim.phase = 'live';
  const p = sim.actors.find(a => !a.attacking);
  for (const a of sim.actors) if (a !== p) a.hp = 0;
  p.profile = generateFpsSkillProfile(p.id, 101, '2026-11-16T00:00:00.000Z');
  for (const kind of ['smoke', 'flash', 'he', 'incendiary']) {
    const bank = kind === 'flash';
    const origin = bank ? {x:-40,z:0} : {x:0,z:-18};
    const target = bank ? {x:-34,z:12} : {x:0,z:-3};
    const velocities = [];
    for (const roll of [.1, .8]) {
      sim.time = 25;
      sim.grenades = [];
      const y = map.terrain.groundHeight(origin);
      Object.assign(p, {...origin, level:undefined, groundY:y, jumpY:y, hp:100, utilityPreparation:undefined,
        throwAt:undefined, contactAt:24.4, damageAt:-10, utilityAt:0, weaponReady:0, reload:0, [kind]:1});
      sim.executionRandom = () => roll;
      const before = p.motor.throwErrorSum;
      assert.ok(sim.throwUtility(p, kind, target, undefined, undefined, false), kind);
      const prep = p.utilityPreparation;
      assert.deepEqual(prep.target, target);
      assert.ok(Math.abs(range(prep.aimTarget, prep.throwPlan.aimTarget) - (p.motor.throwErrorSum - before)) < 1e-8);
      sim.time = prep.readyAt;
      sim.releaseUtilityPreparation(p);
      const [g] = sim.grenades;
      assert.ok(g && g.releaseAt > sim.time);
      velocities.push([g.vx, g.vy, g.vz]);
    }
    assert.notDeepEqual(...velocities, kind);
  }
});
test('shortening a long smoke skip improves placement across nearby releases', () => {
  const learner = new FpsUtilityLearner();
  const target = {x:-38.767, z:-4.197};
  const errors = [0, 0];
  for (const body of [{x:-17,z:26}, {x:-17.3,z:25.9}, {x:-17,z:25.976}]) {
    const releaseFrom = aim => utilityHandPoint(body, aim);
    const options = {releaseFrom, compareFlight:true};
    const hand = releaseFrom(target);
    for (const i of [0, 1]) {
      const plan = learner.plan('smoke', hand, target, 1.55, map, undefined, undefined, 0, i ? options : undefined);
      const pop = previewUtilityFlight('smoke', releaseFrom(plan.aimTarget), plan.aimTarget, plan.style, 1.55, plan.flightTime, map);
      errors[i] += range(pop, target);
    }
  }
  assert.ok(errors[1] < errors[0] * .7, JSON.stringify(errors));
});
