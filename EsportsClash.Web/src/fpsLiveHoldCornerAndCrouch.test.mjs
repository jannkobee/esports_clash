import assert from 'node:assert/strict';
import test from 'node:test';
import { getFontessaExhibitionRuntime } from './fps/fpsLiveMap.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { liveCornerHoldPoint, livePositionDanger, shouldLiveCrouchHold } from './fps/fpsLivePositionDanger.ts';

const map = getFontessaExhibitionRuntime();
const cards = Array.from({ length: 10 }, (_, i) => ({
  id: `hold-corner-${i}`, name: `Op ${i}`,
  stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 },
}));
const identity = createFpsIdentityContext(cards.slice(0, 5), cards.slice(5));

test('crouch holds respond to exposure reduction, cover, player tendencies and crouched-eye sight', () => {
  const base = {
    standingDanger: .35, crouchedDanger: .35, crouchedWatchClear: true,
    coverProximity: 0, coverStep: false, positionConcealment: .2, angleIsolation: .2,
    offAnglePreference: .2, sniperOffAngle: .2, positioning: .2, weaponCategory: 'rifle',
    crouchFatigue: 0, canReCrouch: true, currentlyCrouched: false,
  };
  assert.equal(shouldLiveCrouchHold(base), false, 'an exposed, uncovered hold with low concealment does not crouch by default');
  assert.equal(shouldLiveCrouchHold({ ...base, standingDanger: .7, crouchedDanger: .3 }), true,
    'a real reduction in visible body exposure makes crouching more valuable');
  assert.equal(shouldLiveCrouchHold({ ...base, positionConcealment: 1, angleIsolation: 1,
    offAnglePreference: 1, positioning: 1, coverProximity: .35 }), true,
  'concealment, isolation, off-angle preference and positioning jointly influence a covered hold');
  assert.equal(shouldLiveCrouchHold({ ...base, crouchedWatchClear: false, positionConcealment: 1,
    angleIsolation: 1, offAnglePreference: 1, positioning: 1 }), false,
  'without waist-high cover a blocked crouched-eye view outweighs the profile preference');
  assert.equal(shouldLiveCrouchHold({ ...base, crouchedWatchClear: false, positionConcealment: 1,
    angleIsolation: 1, offAnglePreference: 1, positioning: 1, coverProximity: .9 }), true,
  'strong concealment beside real cover can intentionally hide the watched lane');
  assert.equal(shouldLiveCrouchHold({ ...base, canReCrouch: false }), false,
    'grounded re-crouch respects the movement cooldown');
  assert.equal(shouldLiveCrouchHold({ ...base, currentlyCrouched: true, crouchFatigue: .9 }), false,
    'fatigue eventually releases an existing hold crouch instead of trapping the actor');
});

test('corner anchors stay walkable, preserve the watched lane and improve exposure or a nearby cover step', () => {
  const origin = map.definition.spawns.attackers;
  let fixture;
  for (let i = 0; i < map.navNodes.length && !fixture; i += 9) {
    const point = map.navNodes[i], danger = livePositionDanger(map, point, origin);
    if (!danger.watch) continue;
    const corner = liveCornerHoldPoint(map, point, danger.watch, origin);
    if (corner) fixture = { point, watch: danger.watch, corner, before: danger };
  }
  assert.ok(fixture, 'map geometry contains a useful local corner hold');
  const { point, watch, corner, before } = fixture;
  const after = livePositionDanger(map, corner, origin);
  assert.ok(Math.hypot(corner.x - point.x, corner.z - point.z) >= .8
    && Math.hypot(corner.x - point.x, corner.z - point.z) <= 1.5);
  assert.ok(map.walkable(corner) && map.movementSegmentClear(point, corner));
  assert.ok(map.sightline(corner, watch, map.terrain.groundHeight(corner) + 1.6,
    map.terrain.groundHeight(watch) + 1.55), 'the corner keeps clear sight to its selected watch angle');
  assert.ok(after.danger < before.danger - .02 || after.coverStep && !before.coverStep,
    'the local move lowers exposure or adds an immediate retreat to cover');
  assert.ok(Math.abs(corner.x - Math.round(corner.x)) > .1 || Math.abs(corner.z - Math.round(corner.z)) > .1,
    'the chosen anchor is refined between coarse nav-grid centres');
});

test('tight 0.95-1.45 m cover retreats occur on the map rather than requiring an open 1.6 m step', () => {
  const origin = map.definition.spawns.attackers;
  const covered = map.navNodes.filter((_, i) => i % 9 === 0)
    .filter(point => livePositionDanger(map, point, origin).coverStep);
  assert.ok(covered.length > 0, 'some real wall/cover corners have an immediate cover step');
});

test('a moving actor and cancelled objective channels release a hold-owned crouch immediately', () => {
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 101, identity, { exhibitionMap: true });
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 0, remaining: 80 });
  const p = sim.actors[0];
  const from = map.navNodes.find(point => map.neighbors[map.navNodes.indexOf(point)].length > 0);
  const to = map.neighbors[map.navNodes.indexOf(from)].map(i => map.navNodes[i])
    .find(point => map.movementSegmentClear(from, point));
  assert.ok(from && to, 'fixture has an adjacent walkable route');
  const floor = map.terrain.groundHeight(from);
  Object.assign(p, from, { jumpY: floor, groundY: floor, speed: 0, path: [to], goal: to,
    target: undefined, channel: 0, utilityPreparation: undefined, peek: undefined, tradeSwing: undefined,
    tradeContext: undefined, retreatUntil: 0, holdCrouch: true, crouch: true });
  sim.move(p, 1 / 30);
  assert.equal(p.holdCrouch, false);
  assert.equal(p.crouch, false, 'starting to move uncrouches before movement is applied');

  Object.assign(p, { holdCrouch: true, crouch: true, channel: 1 });
  sim.pullOffDefuse(p);
  assert.equal(p.channel, 0);
  assert.equal(p.holdCrouch, false);
  assert.equal(p.crouch, false, 'cancelling a defuse clears the hold crouch');

  Object.assign(p, { holdCrouch: true, crouch: true, channel: 1 });
  sim.cancelObjectiveChannel(p);
  assert.equal(p.holdCrouch, false);
  assert.equal(p.crouch, false, 'cancelling a plant clears the hold crouch');

  Object.assign(p, { holdCrouch: true, crouch: true, channel: 0, path: [], goal: undefined,
    flashWindow: { point: { x: p.x, z: p.z }, opens: sim.time + .2, expires: sim.time + 1 } });
  sim.move(p, 1 / 30);
  assert.equal(p.holdCrouch, false);
  assert.equal(p.crouch, false, 'reacting to a utility flash clears the hold crouch');
});
