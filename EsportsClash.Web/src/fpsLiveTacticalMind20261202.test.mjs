import test from 'node:test';
import assert from 'node:assert/strict';
import { anticipateLiveContact, recordLiveMotion } from './fps/fpsLiveAnticipation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { idleLiveHumanCommand } from './fps/fpsLiveHumanControl.ts';
import { assessLiveIntel, emptyLiveIntel, rememberLiveIntel } from './fps/fpsLiveIntel.ts';
import { distance } from './fps/fpsLiveMap.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import {
  buildLiveTacticalBelief,
  liveTacticalPlays,
  projectLiveMotionRoute,
  rankLiveTacticalPlays,
} from './fps/fpsLiveTacticalMind.ts';
import { scoreLiveTeamCoverage } from './fps/fpsSpatialAwareness.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

function quietRound(mapId) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `mind-${i}`, name: `Operative ${i}`,
    stats: { rifling: 72, sniping: 72, entry: 72, utility: 72, positioning: 72, shotcalling: 72 },
  }));
  const blue = cards.slice(0, 5), red = cards.slice(5);
  const sim = new FpsLiveSimulation(blue, red, 101, createFpsIdentityContext(blue, red), { mapId });
  Object.assign(sim, { phase: 'live', time: 36, roundLiveAt: 8, remaining: 84 });
  const defenders = sim.actors.filter(a => !a.attacking);
  const attackers = sim.actors.filter(a => a.attacking);
  for (const player of sim.actors) {
    Object.assign(player, { nextSense: Infinity, nextThink: Infinity, tradeFor: undefined, watchPoint: undefined,
      goal: undefined, territoryTask: undefined, flankTiming: undefined, hp: 100 });
  }
  for (const eliminated of attackers.slice(2)) {
    eliminated.hp = 0;
    sim.confirmedDeaths.add(eliminated.id);
  }
  return { sim, defenders, attackers };
}

function lostContactRound() {
  const { sim, defenders, attackers } = quietRound('fontessa');
  const group = defenders.slice(0, 3);
  for (const eliminated of [...defenders.slice(3), ...attackers.slice(1)]) {
    eliminated.hp = 0;
    sim.confirmedDeaths.add(eliminated.id);
  }
  const { tactical, sites } = sim.map.definition;
  group.forEach((defender, i) => {
    const point = sim.map.safePoint(tactical.A.holds[i] ?? sites.A);
    const y = sim.map.terrain.groundHeight(point);
    Object.assign(defender, point, { groundY: y, jumpY: y, roundDuty: undefined,
      weaponReady: 0, equipped: defender.weapon, vx: 0, vz: 0, speed: 0,
      nextThink: Infinity, ammo: 20, reload: 0, channel: 0, lastShot: -100, damageAt: -100 });
  });
  const enemy = attackers[0], caller = group[0];
  Object.assign(enemy, sim.map.safePoint(tactical.B.entries[0]), { nextThink: Infinity });
  const at = sim.time - 1.9;
  const contact = { x: -13.5, z: 4.5, level: 'canal', key: `enemy:${enemy.id}`, enemyId: enemy.id, observerId: caller.id,
    observed: at, source: 'sight', confidence: 1, uncertainty: .45, carryingBomb: true };
  recordLiveMotion(sim.tacticalMotion[caller.team], { ...contact, x: -15.3, observed: at - .4 }, caller.id);
  recordLiveMotion(sim.tacticalMotion[caller.team], contact, caller.id);
  rememberLiveIntel(sim.tacticalIntel[caller.team], contact, sim.time);
  for (const defender of group) rememberLiveIntel(defender.intel, contact, sim.time);
  sim.nextOpportunityAt[caller.team] = 0;
  return { sim, group, caller, enemy, contact };
}

test('a lost 3v1 sighting sends a defender to check the crossing while the sites keep coverage', (t) => {
  const { sim, group, caller, enemy } = lostContactRound();
  const evaluate = () => sim.reassessTacticalOpportunity(caller, group, assessLiveIntel(caller.intel, sim.time, sim.map.intelArea));
  evaluate();
  const order = sim.informationOrders[caller.team];
  t.diagnostic(JSON.stringify({ kind: order.mode, site: order.site, reason: order.reason, responders: order.responders, point: order.point }));
  assert.match(order.opportunityId, /^probe:crossing:/);
  assert.match(order.reason, /last seen.*possible/i);
  assert.ok(order.responders.length > 0 && order.responders.length < group.length);
  assert.notEqual(sim.map.intelArea(order.point), 'A');
  const responder = group.find(p => p.id === order.responders[0]);
  const cover = group.find(p => p.id === order.crossing.coverId);
  const before = { ...responder }, coverBefore = { ...cover };
  const zone = sim.mapZones.A_FORWARD;
  responder.territoryTask = {actorId:responder.id,zoneId:zone.id,role:'info_creep',point:zone.anchor,
    watch:zone.watch,until:sim.time+15,creep:true,reason:'Old A territory assignment'};
  sim.territory[caller.team].assignments.set(responder.id,responder.territoryTask);
  for (let i = 0; i < 120; i++) sim.step();
  t.diagnostic(JSON.stringify({ crossingMeters:distance(responder,before), coverMeters:distance(cover,coverBefore),
    coverGoal:cover.goal&&sim.map.callout(cover.goal), order:sim.informationOrders[caller.team].opportunityId }));
  assert.ok(distance(responder, before) > 2, 'the assigned defender physically moves');
  assert.ok(distance(responder, order.point) < distance(before, order.point), 'the defender closes on the crossing');
  assert.ok(cover.goal && sim.map.intelArea(cover.goal)===order.site && distance(cover,coverBefore)>2, 'a second defender moves to cover the plant route');
  assert.ok(group.some(p => !order.responders.includes(p.id) && sim.map.intelArea(p) === 'A'), 'the old site keeps a guard');
  assert.equal(sim.informationOrders[caller.team].issuedAt,order.issuedAt,'the call survives several reassessments');
  assert.ok(enemy.hp > 0, 'checking the crossing does not require getting a kill');
  sim.completePlant(enemy,'B');
  assert.equal(sim.informationOrders[caller.team].crossing,undefined,'the plant releases pre-plant coverage assignments');
});

test('the 3v1 rotation can stop a live cross-map plant attempt', (t) => {
  const { sim, caller, group, enemy } = lostContactRound();
  const map = sim.map;
  const start = map.safePoint({ x: -4.5, z: 4.5, level: 'canal' });
  const plant = authoredTactics(map).B.plantChoices.find(point => map.walkable(point) && point.style === 'for main');
  assert.ok(plant);
  const groundY = map.terrain.groundHeight(start);
  Object.assign(enemy, start, { jumpY: groundY, groundY, hp: 45, bomb: true, weaponReady: 0 });
  for (const defender of group) defender.nextSense = sim.time;
  sim.bomb.status = 'carried';
  assert.ok(sim.takeHumanControl(enemy.id));
  const route = map.findPath(start, plant);
  assert.ok(route.length > 0);
  sim.reassessTacticalOpportunity(caller, group, assessLiveIntel(caller.intel, sim.time, map.intelArea));
  let waypoint = 0;
  for (let tick = 0; tick < 600 && enemy.hp > 0 && sim.bomb.status !== 'planted' && sim.phase === 'live'; tick++) {
    while (waypoint < route.length && distance(enemy, route[waypoint]) < .38) waypoint++;
    const target = route[waypoint] ?? plant;
    const command = idleLiveHumanCommand(Math.atan2(target.x - enemy.x, target.z - enemy.z), 0, sim.humanControl().viewSeq);
    command.use = waypoint === route.length && distance(enemy, plant) < .6;
    command.forward = command.use ? 0 : 1;
    sim.setHumanCommand(command);
    sim.step();
  }
  t.diagnostic(JSON.stringify({ arrived: waypoint === route.length, carrierHp: enemy.hp, bomb: sim.bomb.status }));
  assert.equal(enemy.hp, 0, 'the defenders reach the planting route in time');
  assert.notEqual(sim.bomb.status, 'planted');
});

test('three non-trading defenders on a quiet site reserve distinct arrival positions', () => {
  for (const mapId of ['fontessa', 'spillway']) {
    const { sim, defenders } = quietRound(mapId);
    const home = 'A';
    const hold = sim.map.safePoint(authoredTactics(sim.map).A.holds[0]);
    const lane = authoredTactics(sim.map).A.entries[0];
    const group = defenders.slice(0, 3);
    for (const defender of group) Object.assign(defender, hold, { watchPoint: lane, goal: hold });
    const plans = group.map(defender => {
      const plan = sim.chooseDefensePosition(defender, home, group, hold, hold, 'Hold the quiet entry');
      assert.ok(plan);
      defender.goal = plan.point;
      defender.watchPoint = plan.watch;
      return plan;
    });
    const sharesLane = (a, b) => distance(a.point, b.point) < 4
      && (a.point.level ?? 'street') === (b.point.level ?? 'street')
      && distance(a.watch, b.watch) < 7;
    assert.ok(!plans.every((a, i) => plans.slice(i + 1).every(b => sharesLane(a, b))),
      `${mapId}: clustered plans ${JSON.stringify(plans)}`);
  }
});

test('a five-player squad has reachable choices across the sites and connectors', () => {
  for (const mapId of ['fontessa', 'spillway']) {
    const { sim, defenders } = quietRound(mapId);
    const { tactical, sites } = sim.map.definition;
    const stations = [sites.A, sites.B, tactical.mid.control, tactical.mid.window.hold, tactical.B.retakeStaging[0]];
    const belief = sim.tacticalBeliefFor(defenders[0]);
    const pool = liveTacticalPlays(sim.map, sim.map.safePoint(tactical.mid.control), belief);
    const reachable = pool.filter(play => sim.map.findPath(sim.map.safePoint(tactical.mid.control), play.point).length);
    const spots = new Set(reachable.map(({ point }) => `${Math.round(point.x)},${Math.round(point.z)},${point.level}`));
    assert.ok(spots.size >= 14, `${mapId}: only ${spots.size} reachable choices`);
    for (const kind of ['hold', 'off_angle', 'control', 'information', 'split', 'fake', 'anti_flank', 'fallback', 'objective', 'retake', 'save']) {
      assert.ok(reachable.some(p => p.kind === kind), `${mapId}: missing ${kind}`);
    }
    const plans = defenders.map((defender, i) => {
      const point = sim.map.safePoint(stations[i]), home = i % 2 ? 'B' : 'A';
      Object.assign(defender, point);
      const plan = sim.chooseDefensePosition(defender, home, defenders, point, point, 'Hold for information');
      defender.goal = plan.point;
      defender.watchPoint = plan.watch;
      return plan;
    });
    assert.ok(new Set(plans.map(p => p.area)).size >= 3, `${mapId}: ${plans.map(p => p.area)}`);
    assert.ok(new Set(plans.map(p => `${Math.round(p.point.x)},${Math.round(p.point.z)},${p.point.level}`)).size >= 4);
  }
});

const cornerNodes = [
  { x: 0, z: 0 }, { x: 6, z: 0 }, { x: 12, z: 0 }, { x: 12, z: 7 }, { x: 12, z: 14 },
  { x: 0, z: 9 }, { x: 6, z: 9 },
];
const sameWalk = (a, b) =>
  (a.z === 0 && b.z === 0 && Math.min(a.x, b.x) >= 0 && Math.max(a.x, b.x) <= 12)
  || (a.x === 12 && b.x === 12 && Math.min(a.z, b.z) >= 0 && Math.max(a.z, b.z) <= 14)
  || (a.z === 9 && b.z === 9 && Math.min(a.x, b.x) >= 0 && Math.max(a.x, b.x) <= 6);
const cornerMap = {
  navNodes: cornerNodes, neighbors: [[1], [0, 2], [1, 3], [2, 4], [3], [6], [5]],
  walkable: p => sameWalk(p, p), sightline: sameWalk, movementSegmentClear: sameWalk,
  intelArea: p => p.x === 12 ? 'B' : p.z === 9 ? 'A' : 'Mid',
  callout: p => p.z === 9 ? 'Disconnected deck' : p.x === 12 ? 'Elbow' : 'Entry',
  definition: { sites: { A: cornerNodes[5], B: cornerNodes[4] }, spawns: { attackers: cornerNodes[0], defenders: cornerNodes[4] } },
};

test('a sighted route predicts a corner several seconds later and never crosses a disconnected lane', () => {
  const memory = emptyLiveIntel(), motion = new Map();
  const contact = { ...cornerNodes[0], key: 'enemy:e', enemyId: 'e', observerId: 'watch',
    observed: 10, source: 'sight', confidence: .98, uncertainty: .45 };
  recordLiveMotion(motion, { ...contact, x: -1, observed: 9.75 }, 'watch');
  recordLiveMotion(motion, contact, 'watch');
  rememberLiveIntel(memory, contact, 10);
  const path = projectLiveMotionRoute(cornerMap, contact, motion.get('e'), 4.3);
  assert.ok(path.at(-1).z > 3, JSON.stringify(path));
  assert.ok(path.every((point, i) => sameWalk(path[i - 1] ?? contact, point)));
  const prediction = anticipateLiveContact(memory, motion, cornerNodes[4], 13.8, .9, .9, .9, cornerMap);
  assert.ok(prediction?.z > 3, JSON.stringify(prediction));
  assert.equal(prediction.prefire, false);
  assert.ok(prediction.uncertainty > 2);

  const options = { now: 13.8, remaining: 1, roundElapsed: 30, clock: 80, attackers: false,
    memory, motion, confirmedDeaths: new Set(), clearedAt: () => -Infinity };
  const belief = buildLiveTacticalBelief(cornerMap, options);
  assert.ok(belief.signal.B > 0);
  assert.equal(belief.signal.A, 0);
  assert.equal(belief.rotations.some(read=>read.area==='A'),false,'a disconnected route produces no rotation read');
  assert.ok(belief.rotations.some(read=>read.area==='B'&&read.fromArea==='Mid'));
  assert.ok(Math.abs(Object.values(belief.area).reduce((sum, mass) => sum + mass, 0) - 1) < 1e-6);
  const cleared = buildLiveTacticalBelief(cornerMap, { ...options, clearedAt: p => p.x === 12 ? 13.8 : -Infinity });
  assert.ok(cleared.pressureAt(cornerNodes[3], 0) < belief.pressureAt(cornerNodes[3], 0));
  assert.ok(cleared.rotations.find(read=>read.area==='B').confidence < belief.rotations.find(read=>read.area==='B').confidence);
  const dead = buildLiveTacticalBelief(cornerMap, { ...options, confirmedDeaths: new Set(['e']) });
  assert.ok(Object.values(dead.signal).every(value => value === 0));
  assert.deepEqual(dead.rotations,[]);
});

test('the team forecast depends on delivered observations and confirmed deaths, independent of hidden bodies', () => {
  const { sim, defenders, attackers } = quietRound('fontessa');
  const defender = defenders[0], enemy = attackers[0];
  const point = sim.map.safePoint(sim.map.definition.sites.B);
  const contact = { ...point, key: `enemy:${enemy.id}`, enemyId: enemy.id, observerId: defender.id,
    observed: sim.time, source: 'sight', confidence: .98, uncertainty: .45, carryingBomb: true };
  sim.reports = [{ team: defender.team, at: sim.time + .7, source: defender.id, contact }];
  const before = sim.tacticalBeliefFor(defender);
  assert.ok(Object.values(before.signal).every(value => value === 0));
  assert.deepEqual(before.rotations,[]);
  assert.strictEqual(sim.tacticalBeliefFor(defenders[1]), before);
  sim.time += .75;
  sim.step();
  const delivered = sim.tacticalBeliefFor(defender);
  const area = sim.map.intelArea(point);
  assert.ok(delivered.signal[area] > .1);
  Object.assign(enemy, sim.map.definition.spawns.attackers, { hp: 1, carryingBomb: false, weapon: 'knife', yaw: 1.2 });
  sim.tacticalBeliefs = {};
  assert.deepEqual(sim.tacticalBeliefFor(defender).pockets, delivered.pockets);
  assert.deepEqual(sim.tacticalBeliefFor(defender).rotations, delivered.rotations);
  sim.confirmedDeaths.add(enemy.id);
  const deceased = sim.tacticalBeliefFor(defender);
  assert.equal(deceased.remaining, 1);
  assert.ok(Object.values(deceased.signal).every(value => value === 0));
});

test('the same lane rewards a complementary crossfire and penalizes a duplicate reservation', () => {
  const lane = { x: 0, z: 0 };
  const mate = { id: 'rotator', x: 0, z: 12, goal: { x: 0, z: 11 }, watchPoint: lane };
  const inline = scoreLiveTeamCoverage({ x: 0, z: 9 }, lane, [mate]);
  const point = { x: 9, z: 0 };
  const crossfire = scoreLiveTeamCoverage(point, lane, [mate], undefined, () => true);
  const blocked = scoreLiveTeamCoverage(point, lane, [mate], undefined, () => false);
  assert.ok(inline.crowding > .25 && inline.redundancy > .75);
  assert.ok(crossfire.crossfire > inline.crossfire + .35);
  assert.equal(blocked.crossfire, 0);
  assert.ok(crossfire.crowding < inline.crowding && crossfire.redundancy < inline.redundancy);
});

test('38 HP moves to cover instead of taking the same exposed opening as a full-health rifle', () => {
  const threat = { x: 9, z: 0 };
  const flank = { key: 'take', kind: 'intercept', point: { x: 5, z: 0 }, watch: threat, area: 'Mid', intent: '' };
  const shelter = { key: 'cover', kind: 'fallback', point: { x: -5, z: 0 }, watch: threat, area: 'Mid', intent: '' };
  const belief = {
    remaining: 2, pressureAt: p => p.x > 0 ? .6 : 0,
    pockets: [{ point: threat, area: 'Mid', lane: 'Elbow', confidence: .9, likelihood: .6, arrivalSeconds: 1 }],
  };
  const map = { sightline: p => p.x > 0, walkable: () => true, movementSegmentClear: () => true };
  const choose = hp => rankLiveTacticalPlays([flank, shelter], {
    actor: { x: 0, z: 0, hp, weapon: 'ak47' }, allies: [], belief,
    routeTo: point => ({ path: [point], distance: 5, seconds: 1.25, exposure: 0 }),
    baseValue: play => play === flank ? .55 : 0, remaining: 70, initiative: .65, discipline: .7, crossfire: .4,
  }, map)[0].play.key;
  assert.equal(choose(100), 'take');
  assert.equal(choose(38), 'cover');
});
