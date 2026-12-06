import test from 'node:test';
import assert from 'node:assert/strict';
import { getFontessaExhibitionRuntime, FONTESSA_MAP_RUNTIME, distance } from './fps/fpsLiveMap.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { stepLiveGrenade } from './fps/fpsLiveGrenades.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FONTESSA_A_CRATES, FONTESSA_ANNEX_DOORS, FONTESSA_BAKERY_CULVERT, FONTESSA_EXHIBITION_CANAL_WATER_SURFACES, FONTESSA_MARKET_ANNEX, FONTESSA_MARKET_SERVICE_PASSAGE, FONTESSA_OVEN_LANE_BRIDGE, FONTESSA_OVEN_LANE_BRIDGE_PATCHES, FONTESSA_SPAWN_EXIT_GAPS, FONTESSA_SPAWN_FLOOR_Y, FONTESSA_SPAWN_STAIRS } from './fps/fpsFontessaExpansion.ts';
import {
  FONTESSA_A_ALLEY_DOOR, FONTESSA_A_CIVIC_SHIFT_X, FONTESSA_A_CLOSED_LANE, FONTESSA_A_GALLERY_BAYS, FONTESSA_HEAVEN_CLOCK, FONTESSA_HEAVEN_HOUSE, FONTESSA_HEAVEN_REAR_DOOR,
  FONTESSA_HEAVEN_SILL, FONTESSA_HEAVEN_Y,
} from './fps/fpsFontessaAHeaven.ts';
import { fontessaSlabRoofs } from './fps/fpsVillageLayout.ts';

const map = getFontessaExhibitionRuntime();
const cards = Array.from({ length: 10 }, (_, i) => ({ id: `expansion-${i}`, name: `Player ${i}`,
  stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));

function walkingFixture() {
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 101,
    createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), { exhibitionMap: true });
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 0, liveElapsed: 20, remaining: 80 });
  for (const p of sim.actors) Object.assign(p, { hp: 0, bomb: false });
  return sim;
}

function walk(sim, from, to, allowDrops = false) {
  const p = sim.actors.find(a => a.attacking);
  const floor = map.terrain.groundHeight(from);
  Object.assign(p, { ...from, level: from.level, hp: 100, goal: to, path: map.findPath(from, to),
    vx: 0, vz: 0, speed: 0, jump: false, jumpY: floor, groundY: floor, jumpVy: 0,
    landRecoveryUntil: Infinity, crouch: false, target: undefined, contact: undefined, freezeDelay: 0,
    objectiveUrgent: true, utilityPreparation: undefined, trafficChoice: undefined, stuckFor: 0 });
  assert.ok(p.path.length, `No route ${JSON.stringify({ from, to })}`);
  for (let i = 0; i < 1500 && distance(p, to) > .4; i++) {
    sim.time += 1 / 30;
    sim.advanceElevation(p, 1 / 30);
    sim.move(p, 1 / 30);
    if (allowDrops && p.jump) assert.ok(p.jumpVy <= 0, 'Route descents use gravity');
    else assert.equal(p.jump, false, JSON.stringify({from,to,x:p.x,z:p.z,y:p.jumpY,path:p.path}));
    if (!p.jump) assert.ok(Math.abs(p.jumpY - map.terrain.groundHeight(p)) < .25, 'Boots follow the physical stair floor');
  }
  assert.ok(distance(p, to) < .45, JSON.stringify({ from, to, x: p.x, z: p.z, path: p.path }));
}

test('expanded exhibition has a recessed outdoor spawn and three walkable stair exits', () => {
  assert.equal(map.definition.width, 84);
  assert.equal(map.definition.depth, 104);
  const spawn = map.definition.spawns.attackers;
  assert.equal(map.terrain.groundHeight(spawn), FONTESSA_SPAWN_FLOOR_Y);
  assert.ok(map.walkable(spawn));
  assert.equal(map.wallIntersections({ ...spawn, y: 4 }, { ...spawn, y: 20 }).length, 0, 'Spawn is open to the sky');
  const sim = walkingFixture();
  assert.equal(map.terrain.cutPavingRect({ minX: -.2, maxX: .2, minZ: -47.2, maxZ: -46.8 }).length, 0);
  assert.equal(map.sightline(spawn, { x: 0, z: -35.5 }), false);
  for (const [i, gap] of FONTESSA_SPAWN_EXIT_GAPS.entries()) {
    const x = (gap.minX + gap.maxX) / 2;
    const stair = FONTESSA_SPAWN_STAIRS[i];
    const inside = { x, z: stair.minZ - .45 }, outside = { x, z: stair.maxZ + .8 };
    assert.ok(map.terrain.groundHeight({ x, z: gap.z }) < 0);
    assert.equal(map.terrain.groundHeight(outside), 0);
    walk(sim, spawn, inside);
    walk(sim, inside, outside);
    walk(sim, outside, spawn);
  }
});

test('Bakery covers the canal under its floor and Oven Lane bridges the open eastern channel', () => {
  assert.deepEqual(FONTESSA_BAKERY_CULVERT, { minX: 3, maxX: 30.35, minZ: -2.2, maxZ: 2.8 });
  const [westWater, culvertWater, eastWater] = FONTESSA_EXHIBITION_CANAL_WATER_SURFACES;
  assert.equal(culvertWater.name, 'fontessa-canal-bakery-culvert');
  assert.equal(culvertWater.bedName, 'canal-stone-bed-bakery-culvert');
  assert.equal(westWater.maxX, culvertWater.minX, 'Water meets the west mouth without a gap');
  assert.equal(culvertWater.maxX, eastWater.minX, 'Water meets the east mouth without a gap');
  for (const x of [5, 14, 25]) {
    const floor = { x, z: 0 };
    assert.equal(map.terrain.riverWater(floor), false, `x=${x}: canal is culverted beneath Bakery Hall`);
    assert.ok(map.walkable(floor), `x=${x}: the Bakery floor remains walkable`);
    assert.equal(map.terrain.groundHeight(floor), 0, `x=${x}: Bakery floor stays at street grade`);
  }
  assert.equal(map.terrain.riverWater({ x: -10, z: 0 }), true);
  assert.equal(map.terrain.riverWater({ x: 30.1, z: 0 }), false, 'Covered culvert reaches the Bakery east arch');
  assert.equal(map.terrain.riverWater({ x: 30.4, z: 0 }), true, 'Open canal begins outside the east arch');
  assert.equal(map.terrain.riverWater({ x: 36, z: 0 }), true, 'Open canal continues east beyond Oven Lane');
  assert.equal(map.definition.solids.some(s => s.id.startsWith('bakery-indoor-quay-rail-')
    || s.id.startsWith('bakery-west-water-grate-') || s.id.startsWith('bakery-east-water-grate-')), false,
  'Bakery culvert mouths and covered floor have no indoor quay barriers');
  assert.equal(map.definition.solids.find(s => s.id === 'market-south-east-house')?.maxZ, -2.55,
    'The south-east house leaves the full Oven Lane channel clear');
  assert.equal(map.terrain.cutPavingRect({ minX: 35, maxX: 36, minZ: -2.2, maxZ: 2.8 }).length, 0,
    'Decorative lane paving is cut away over the open eastern channel');
  assert.ok(map.definition.solids.some(s => s.id === 'oven-lane-bridge-rail-0'));
  assert.ok(map.definition.solids.some(s => s.id === 'oven-lane-bridge-baluster-0-3'));
  const bridgePoint = { x: (FONTESSA_OVEN_LANE_BRIDGE.minX + FONTESSA_OVEN_LANE_BRIDGE.maxX) / 2, z: 0 };
  assert.equal(map.terrain.riverWater(bridgePoint), false, 'Bridge deck clears water at the crossing');
  assert.ok(map.walkable(bridgePoint));
  assert.ok(Math.abs(map.terrain.groundHeight(bridgePoint) - .18) < .02);
  assert.ok(FONTESSA_OVEN_LANE_BRIDGE_PATCHES.some(p => p.id === 'oven-lane-bridge-deck'));
  for (const z of [-2.4, -1.6, 0, 2.2, 3]) {
    assert.ok(map.walkable({ x: 32.4, z }), `Oven Lane bridge approach/deck is walkable at z=${z}`);
  }
  const roofs = fontessaSlabRoofs(id => map.definition.solids.find(s => s.id === id));
  const main = roofs.find(roof => roof.id === 'bakery-hall');
  const wing = roofs.find(roof => roof.id === 'bakery-oven-wing');
  const clerestory = roofs.find(roof => roof.id === 'bakery-clerestory');
  assert.ok(wing.y < main.y && wing.z - wing.d / 2 < main.z - main.d / 2);
  assert.ok(clerestory && clerestory.y > main.y, 'Clerestory cupola rises above main bakery roof');
  assert.ok(map.walkable({ x: 11.74, z: -7.3 }), 'Former front wall is now an outdoor setback');
  assert.ok(map.sightline({ x: 11.74, z: -8.3 }, { x: 11.74, z: -6.55 }));
  assert.ok(map.wallIntersections({ x: 10, z: 0, y: 2 }, { x: 10, z: 0, y: 7 })
    .some(h => h.wall.id === 'bakery-west-nave-roof'));
  assert.equal(map.sightline({ x: 15, z: -3.5 }, { x: 15, z: 8 }, 1.6, 1.6), false, 'Relocated oven and partition block straight sightline');
  assert.equal(map.movementSegmentClear({ x: 1.5, z: 11.25 }, { x: 4.0, z: 11.25 }), false, 'Forno murder hole replaces walk-through Mid door');
  const sim = walkingFixture();
  for (const [a, b] of [
    [{ x: 17.8, z: -10 }, { x: 20, z: 11 }],
    [{ x: 9, z: -5 }, { x: 9, z: 9 }],
    [{ x: 20, z: 11 }, { x: 20, z: 15 }],
    [{ x: 32.1, z: 8.2 }, { x: 26, z: 13.96 }],
    [{ x: 32.4, z: -4 }, { x: 32.4, z: 4 }],
  ]) { walk(sim, a, b); walk(sim, b, a); }
});

test('Bakery vents block player-height fire and the canal mouths stay open below the floor', () => {
  for (const [side, outsideX, insideX] of [['west', 1.9, 3.6], ['east', 31, 29.7]]) {
    const wallId = `bakery-wall-${side}-vent-sill`;
    for (const [z, y] of [[-1.85, 1.08], [.3, .55], [.3, 1.08], [.3, 1.6], [.3, 2.4], [2.5, 1.6]]) {
      const outside = { x: outsideX, y, z }, inside = { x: insideX, y, z };
      for (const [from, to] of [[outside, inside], [inside, outside]]) {
        assert.equal(map.sightline(from, to, y, y), false, `${side} z=${z} y=${y} blocks vision`);
        assert.ok(map.wallIntersections(from, to).some(({ wall }) => wall.id === wallId && !wall.bulletPenetration),
          `${side} z=${z} y=${y} stops bullets`);
      }
    }
    assert.deepEqual(map.wallIntersections({ x: outsideX, y: -1.42, z: .3 }, { x: insideX, y: -1.42, z: .3 }), [],
      `${side} water mouth is open below grade`);
    assert.equal(map.sightline({ x: outsideX, z: .3 }, { x: insideX, z: .3 }, 3.4, 3.4), true,
      `${side} raised vent is physically open`);
    assert.ok(!FONTESSA_MAP_RUNTIME.definition.solids.some(wall => wall.id === wallId));
  }
  for (const x of [3.6, 16.65, 29.7]) {
    assert.ok(map.wallIntersections({ x, y: -1.42, z: .3 }, { x, y: .1, z: .3 })
      .some(({ wall }) => wall.id === 'bakery-culvert-ceiling'), `Culvert ceiling covers the canal at x=${x}`);
  }
});

test('bots can release grenades through all three elevated Bakery vents', () => {
  const cases = [
    { from: { x: .65, z: -.6 }, target: { x: 5.65, z: -.6 }, axis: 'x', inner: 3, direction: 1, kinds: ['smoke'] },
    { from: { x: 32.35, z: -.6 }, target: { x: 27.35, z: -.6 }, axis: 'x', inner: 30, direction: -1, kinds: ['smoke'] },
    { from: { x: 25.92, z: 17.35 }, target: { x: 25.92, z: 10.35 }, axis: 'z', inner: 13, direction: -1,
      kinds: ['smoke', 'flash', 'he', 'incendiary'] },
  ];
  for (const { from, target, axis, inner, direction, kinds } of cases) {
    assert.ok(map.walkable(from) && map.walkable(target));
    for (const height of [1.08, 1.6, 2.4]) {
      const outside = { ...from, y: height }, inside = { ...target, y: height };
      for (const [a, b] of [[outside, inside], [inside, outside]]) {
        assert.equal(map.sightline(a, b, height, height), false);
        assert.ok(map.wallIntersections(a, b).some(({ wall }) => wall.id.endsWith('-vent-sill') && !wall.bulletPenetration));
      }
    }
    for (const kind of kinds) {
      const sim = walkingFixture(), bot = sim.actors.find(actor => actor.attacking === (direction > 0));
      const groundY = map.terrain.groundHeight(from);
      Object.assign(bot, { ...from, groundY, jumpY: groundY, hp: 100, profile: undefined,
        weaponReady: 0, utilityAt: 0, reload: 0, channel: 0, [kind]: 1 });
      assert.equal(sim.throwUtility(bot, kind, target, undefined, undefined, false), true, `${kind} is planned`);
      sim.time = bot.utilityPreparation.readyAt;
      sim.releaseUtilityPreparation(bot);
      const grenade = sim.grenades.at(-1);
      assert.equal(grenade?.kind, kind, `${kind} is released`);
      let crossedAt;
      for (let at = grenade.releaseAt; at < grenade.detonateAt - 1e-8; at += 1 / 30) {
        const previous = grenade[axis];
        stepLiveGrenade(grenade, Math.min(1 / 30, grenade.detonateAt - at), map);
        if ((previous - inner) * direction <= 0 && (grenade[axis] - inner) * direction > 0) crossedAt ??= grenade.y;
      }
      assert.ok(crossedAt > 2.78 && crossedAt < 4.58, `${kind} enters through the raised vent at y=${crossedAt}`);
      assert.ok(distance(grenade, target) < 3 && (grenade[axis] - inner) * direction > 0, `${kind} reaches the Bakery floor area`);
    }
  }
});

test('CT reaches B through Public Services while the street wall still closes the Mid entrance', () => {
  const [link, market] = FONTESSA_ANNEX_DOORS;
  const ct = { x: 2.775, z: 27.5 }, b = { x: 14.2, z: 21 };
  assert.deepEqual(FONTESSA_ANNEX_DOORS.map(door => door.id), ['office', 'east']);
  const ctLobby = { x: 3.4, z: (link.from + link.to) / 2 };
  const exit = { x: market.face - .9, z: (market.from + market.to) / 2 };
  assert.ok(map.walkable(ctLobby) && map.walkable(exit));
  assert.equal(map.sightline(ctLobby, exit), false);
  assert.equal(map.movementSegmentClear({ x: 6.2, z: FONTESSA_MARKET_ANNEX.minZ - .6 },
    { x: 6.2, z: FONTESSA_MARKET_ANNEX.minZ + .7 }), false, 'The former direct Mid door is solid masonry');
  assert.ok(map.findPath(ct, b).some(p => p.x > link.face && p.x < market.face && p.z < FONTESSA_MARKET_ANNEX.maxZ));
  const sim = walkingFixture();
  walk(sim, ct, b);
  walk(sim, b, ct);
  walk(sim, { x: -3.1, z: 16 }, { x: -.5, z: 23 });
  const replayBin = FONTESSA_MAP_RUNTIME.definition.solids.find(s => s.id === 'village-bin-market');
  const exhibitionBin = map.definition.solids.find(s => s.id === 'village-bin-market');
  assert.deepEqual([replayBin.minX, replayBin.maxX, replayBin.minZ, replayBin.maxZ], [26.9, 27.5, 15.7, 16.3]);
  assert.deepEqual([exhibitionBin.minX, exhibitionBin.maxX, exhibitionBin.minZ, exhibitionBin.maxZ], [30.68, 31.28, 10, 10.6]);
  assert.ok(map.movementSegmentClear({ x: 27.4, z: 16.2 }, { x: 28.2, z: 16.2 }),
    'The Exhibition stair approach must be clear of the relocated bin');
  const roof = fontessaSlabRoofs(id => map.definition.solids.find(s => s.id === id)).find(spec => spec.id === 'market-annex');
  assert.equal(roof.shape, 'hipped');
  assert.ok(map.collisionSolids.filter(s => s.id.startsWith('visual-market-annex-hip-roof-')).length >= 100,
    'The hipped roof needs matching collision bands');
  assert.ok(!FONTESSA_MAP_RUNTIME.definition.solids.some(s => s.id.startsWith('market-annex-wall-')),
    'The Public Services redesign must remain Exhibition-only');
});

test('geometry-derived crate route lands on each actual top before reaching the balcony', () => {
  const route = map.definition.jumpShortcuts.find(candidate => candidate.action === 'Climbing a map-derived crate route');
  assert.ok(route);
  assert.deepEqual(route.landings.map(landing => landing.height), [.6, 1.2, 1.8]);
  for (const landing of route.landings) {
    assert.ok(map.walkable(landing));
    assert.ok(Math.abs(map.terrain.groundHeight(landing) - landing.height) < .02);
  }
  assert.ok(map.definition.jumpShortcuts.some(candidate => candidate.action === 'Vaulting the customs stair railing'),
    'Keep the existing Customs stair railing shortcut');

  const sim = walkingFixture();
  const p = sim.actors.find(actor => actor.attacking);
  const goal = { x: 32, z: 18.7 };
  const dt = 1 / 30;
  Object.assign(p, {
    ...route.start, level: undefined, hp: 100, goal, path: map.findPath(route.start, goal),
    vx: 0, vz: 0, speed: 0, jump: false, jumpY: 0, groundY: 0, jumpVy: 0,
    landRecoveryUntil: 0, crouch: false, target: undefined, contact: undefined, freezeDelay: 0,
    objectiveUrgent: true, utilityPreparation: undefined, trafficChoice: undefined, stuckFor: 0,
    travelJump: { route, stage: 0, airborne: false, until: sim.time + 18 },
  });
  let completedLandings = 0;
  for (let i = 0; i < 900 && p.travelJump; i++) {
    const stage = p.travelJump.stage;
    sim.time += dt;
    sim.advanceElevation(p, dt);
    sim.move(p, dt);
    if (!p.travelJump || p.travelJump.stage > stage) {
      const expected = route.landings[stage];
      assert.equal(p.jump, false);
      assert.ok(distance(p, expected) < .62, `Missed landing ${stage}: ${JSON.stringify(p)}`);
      assert.ok(Math.abs(p.jumpY - expected.height) < .23);
      completedLandings++;
    }
  }
  assert.equal(p.travelJump, undefined, `The physical route should complete instead of aborting: ${JSON.stringify({
    completedLandings, position: { x: p.x, z: p.z, jumpY: p.jumpY, jump: p.jump },
  })}`);
  assert.equal(completedLandings, route.landings.length, JSON.stringify({
    position: { x: p.x, z: p.z, jumpY: p.jumpY, jump: p.jump },
    lastExpected: route.landings[completedLandings],
  }));
  assert.ok(Math.abs(p.jumpY - 1.8) < .02);
});

test('B Market apartments can be reached by the front stair in both directions', () => {
  const sim = walkingFixture();
  const market = { x: 26.15, z: 16.35 }, balcony = { x: 32, z: 16.35 };
  assert.ok(map.pathLength(market, balcony) < 8);
  walk(sim, market, balcony);
  walk(sim, balcony, market);
});

test('garden gives real cover and soft ground, and the A arcade is physically connected', () => {
  assert.equal(map.terrain.surfaceAt({ x: -28, z: -8 }), 'grass');
  assert.equal(map.terrain.surfaceAt({ x: -37, z: -20 }), 'grass');
  assert.equal(map.sightline({ x: -26, z: -23 }, { x: -26, z: -13 }, 1.6, 1.6), false, 'Shed blocks a standing view');
  assert.equal(map.sightline({ x: -34, z: -13.5 }, { x: -35.9, z: -10.3 }, .65, .65), false, 'Planter gives crouched cover');
  assert.equal(map.sightline({ x: -34, z: -13.5 }, { x: -35.9, z: -10.3 }, 1.6, 1.6), true, 'Planter permits a standing peek');
  const sim = walkingFixture();
  for (const [a, b] of [
    [{ x: -37.5, z: -27 }, { x: -31, z: -4 }],
    [{ x: 0, z: 7.5 }, { x: -10.1, z: 5.48 }],
    [{ x: -3.65, z: 5.28 }, { x: -17.15, z: 5.28 }],
    [{ x: -38.45, z: -5.3 }, { x: -38.65, z: 7 }],
  ]) { walk(sim, a, b); walk(sim, b, a); }
});

test('replay Fontessa retains its geometry while exhibition navigation reaches both sites from expanded spawn', () => {
  assert.equal(FONTESSA_MAP_RUNTIME.definition.width, 72);
  assert.equal(FONTESSA_MAP_RUNTIME.definition.spawns.attackers.z, -30.5);
  const sim = walkingFixture();
  for (const target of [{ x: -23, z: 18.1 }, { x: 22, z: 17.95 }]) {
    walk(sim, map.definition.spawns.attackers, target, true);
  }
  assert.ok(map.navNodes.some(p => p.x < -36));
  assert.ok(map.navNodes.some(p => p.z < -46));
});

test('A Heaven has rear-alley and Town Hall access with a low view over the wider A courtyard', () => {
  const ct = { x: -26.5 + FONTESSA_A_CIVIC_SHIFT_X, z: 36.65 };
  const x = (FONTESSA_HEAVEN_SILL.minX + FONTESSA_HEAVEN_SILL.maxX) / 2;
  const overlook = { x, z: 14.2 };
  const rear = { x: (FONTESSA_HEAVEN_REAR_DOOR.minX + FONTESSA_HEAVEN_REAR_DOOR.maxX) / 2, z: 7.15 };
  const plant = map.definition.sites.A;
  const ctPath = map.findPath(ct, overlook);
  const tower = FONTESSA_HEAVEN_CLOCK;
  assert.ok(ctPath.some(p => p.x > tower.minX && p.x < tower.maxX && p.z > tower.minZ && p.z < tower.maxZ),
    'The indoor route goes through the clock tower');
  assert.ok(map.findPath(map.definition.spawns.defenders, overlook).length, 'CT spawn can reach the overlook');
  assert.equal(map.terrain.groundHeight(overlook), FONTESSA_HEAVEN_Y);
  assert.ok(map.sightline(overlook, plant), 'A player at the overlook can see the plant area');
  assert.ok(map.walkable(plant));
  for (const approach of [{ x: -21.2, z: 12.5 }, { x: -19.35, z: 29.5 }, { x: -26.5, z: 17.5 }]) {
    assert.equal(map.terrain.groundHeight(approach), 0);
    assert.ok(map.walkable(approach) && map.sightline(plant, approach), 'A plaza approach is open and exposed');
    assert.ok(map.movementSegmentClear(approach, plant), `Room to cross from ${JSON.stringify(approach)} to the plant`);
  }
  const formerStairs = { x: -21.34, z: 12.54 };
  assert.equal(map.terrain.groundHeight(formerStairs), 0);
  assert.ok(map.walkable(formerStairs));
  const oldTownHallStep = { x: -23, z: 25.8 };
  assert.equal(map.terrain.groundHeight(oldTownHallStep), 0);
  assert.ok(FONTESSA_MAP_RUNTIME.terrain.groundHeight(oldTownHallStep) > 0);
  assert.equal(map.wallIntersections({ ...oldTownHallStep, y: .05 }, { ...oldTownHallStep, y: .4 }).length, 0);
  assert.ok(map.findPath(plant, overlook).some(p => p.z < FONTESSA_HEAVEN_REAR_DOOR.minZ));
  assert.equal(map.terrain.levelAllowed({ x: -10, z: 7, level: 'upper' }), false);
  assert.equal(FONTESSA_MAP_RUNTIME.definition.solids.find(w => w.id === 'a-crates').minX, -30.5);
  assert.equal(FONTESSA_MAP_RUNTIME.definition.solids.find(w => w.id === 'a-loggia-wall').minX, -27.8);
  const sim = walkingFixture();
  walk(sim, ct, overlook);
  walk(sim, overlook, ct);
  walk(sim, rear, overlook);
  walk(sim, overlook, rear);
});

test('The A court sill allows a jump down from Heaven and blocks the reverse jump', () => {
  const { minX, maxX, minZ, maxZ } = FONTESSA_HEAVEN_SILL;
  const x = (minX + maxX) / 2;
  const jumpAtSill = (z, direction) => {
    const sim = walkingFixture();
    const actor = sim.actors.find(p => p.attacking);
    const y = map.terrain.groundHeight({ x, z });
    Object.assign(actor, {
      x, z, hp: 100, level: undefined, speed: 4, vx: 0, vz: direction * 4, jump: false,
      jumpY: y, groundY: y, jumpVy: 0, crouch: false, landRecoveryUntil: 0,
    });
    assert.ok(sim.tryStartJump(actor, undefined, true));
    for (let i = 0; i < 65; i++) {
      sim.time += 1 / 30;
      sim.advanceElevation(actor, 1 / 30);
      sim.applyMotion(actor, { x: 0, z: i < 32 ? direction * 4 : 0 }, 1 / 30, i < 32 ? 'run' : 'brake');
    }
    return actor;
  };
  const descending = jumpAtSill(minZ - .66, 1);
  assert.ok(descending.z > maxZ + .35, `Heaven exit stopped at ${descending.z}`);
  assert.equal(descending.jumpY, 0);
  const ascending = jumpAtSill(maxZ + .66, -1);
  assert.ok(ascending.z >= maxZ + .34, `Court player crossed the sill at ${ascending.z}`);
  assert.equal(ascending.jumpY, 0);
});

test('The courtyard arch is sealed and the west alley still reaches the narrowed Heaven entrance', () => {
  const west = { x: -36.5, z: 11.4 };
  const door = FONTESSA_A_ALLEY_DOOR;
  const alleyZ = (door.from + door.to) / 2;
  assert.ok(map.movementSegmentClear({ x: door.face - .53, z: alleyZ }, { x: door.face + door.depth + .53, z: alleyZ }));

  const xEast = FONTESSA_HEAVEN_HOUSE.maxX;
  const court = { x: xEast + .7, z: 10.94 }, inside = { x: xEast - .72, z: 10.94 };
  assert.equal(map.movementSegmentClear(court, inside), false);
  assert.equal(map.sightline(court, inside), false);
  assert.ok(map.wallIntersections({ ...court, y: 1.6 }, { ...inside, y: 1.6 })
    .some(({ wall }) => wall.id === 'a-heaven-house-east'));

  const rear = FONTESSA_HEAVEN_REAR_DOOR;
  const xRear = (rear.minX + rear.maxX) / 2;
  assert.ok(Math.abs(rear.maxX - rear.minX - 1.7) < 1e-6);
  assert.ok(map.movementSegmentClear({ x: xRear, z: rear.minZ - .65 }, { x: xRear, z: rear.maxZ + .55 }));
  assert.equal(map.movementSegmentClear({ x: rear.minX + .22, z: rear.minZ - .65 },
    { x: rear.minX + .22, z: rear.maxZ + .55 }), false);
  assert.ok(map.findPath(map.definition.spawns.attackers, west).length, 'Attackers can reach the west alley');
  const sim = walkingFixture(), overlook = { x: xRear, z: 14.2 };
  walk(sim, west, overlook);
  walk(sim, overlook, west);

  const lane = FONTESSA_A_CLOSED_LANE, x = (lane.minX + lane.maxX) / 2;
  assert.ok(map.wallIntersections({ x, z: lane.maxZ + .8, y: 1.6 }, { x, z: lane.minZ - .8, y: 1.6 })
    .some(({ wall }) => wall.id === 'a-heaven-closed-service-lane'));
  assert.equal(map.movementSegmentClear({ x, z: lane.maxZ + .8 }, { x, z: lane.minZ - .8 }), false);
});

test('The former Mid to B ground alley is sealed while the underground Chiavica sewer connects both directions', () => {
  const passage = FONTESSA_MARKET_SERVICE_PASSAGE;
  assert.equal(map.movementSegmentClear({ x: passage.minX - .7, z: 15.2 }, { x: passage.minX + .9, z: 15.2 }), false, 'Old Mid service arch is sealed');
  assert.equal(map.movementSegmentClear({ x: passage.maxX - .9, z: 15.0 }, { x: passage.maxX + .7, z: 15.0 }), false, 'Old Market service arch is sealed');
  assert.equal(map.sightline({ x: passage.minX - .7, z: 15.2 }, { x: passage.minX + .9, z: 15.2 }), false);
  const mid = { x: 0, z: 14 }, market = { x: 20, z: 18 };
  for (const [from, to] of [[mid, market], [market, mid]]) {
    const path = map.findPath(from, to);
    assert.ok(path.length && map.pathLength(from, to) < 26, 'Underground sewer provides a direct Mid-to-B connector');
    assert.ok(path.some(p => p.level === 'canal'), 'Route descends into the below-grade storm sewer');
  }
  assert.equal(map.sightline({ x: 5.2, z: 14.8, level: 'canal' }, { x: 14.8, z: 17.2, level: 'canal' }, -.6, -.6), false, 'Sewer S-bend blocks straight sniping');
  assert.ok(map.sightline({ x: .6, z: 14.2 }, { x: .6, z: 17.7 }, 3.05, 3.05), 'Mid window remains open');
  const sim = walkingFixture();
  walk(sim, mid, market);
  walk(sim, market, mid);
  walk(sim, market, { x: 22, z: 18 });
});

test('The civic arches open sightlines and their grilles keep the raised passage enclosed', () => {
  for (const bay of FONTESSA_A_GALLERY_BAYS) {
    const z = (bay.from + bay.to) / 2;
    const from = { x: bay.face + bay.depth + .62, z }, to = { x: bay.face - .44, z };
    assert.ok(map.sightline(from, to, 2.38, 2.38), `${bay.id}: sightline through the middle of the grille`);
    assert.equal(map.movementSegmentClear(from, to), false);
    assert.ok(map.actorSolids({ x: bay.face, z }, 1.24, 1.3, true)
      .some(solid => solid.id.includes('-grille-')), `${bay.id}: a jump still encounters the grille`);
  }
});

test('A site and arcade crates block movement and sight while the bullet trace penetrates the timber', () => {
  const sim = walkingFixture(), shooter = sim.actors.find(p => p.attacking), target = sim.actors.find(p => !p.attacking);
  for (const crate of FONTESSA_A_CRATES) {
    const alongX = crate.id.includes('arcade');
    const x = (crate.minX + crate.maxX) / 2, z = (crate.minZ + crate.maxZ) / 2;
    const from = alongX ? { x: crate.minX - .65, z } : { x, z: crate.minZ - .65 };
    const to = alongX ? { x: crate.maxX + .65, z } : { x, z: crate.maxZ + .65 };
    const waist = Math.min(crate.height - .09, 1);
    assert.ok(map.walkable(from) && map.walkable(to), `${crate.id}: space on both faces`);
    assert.equal(map.movementSegmentClear(from, to), false);
    assert.equal(map.sightline(from, to, waist, waist), false);
    Object.assign(shooter, { ...from, hp: 100 });
    Object.assign(target, { ...to, hp: 100, jumpY: 0, yaw: 0, crouch: true });
    const hit = sim.traceShot(shooter, alongX ? Math.PI / 2 : 0, 0, waist, 'ak47');
    assert.equal(hit.victim?.id, target.id, crate.id);
    assert.ok(hit.victimDamageScale > 0 && hit.victimDamageScale < 1);
  }
  const arcadeStart = { x: -16.8, z: 5.2 }, arcadeEnd = { x: -4.1, z: 7.2 };
  walk(sim, arcadeStart, arcadeEnd);
  walk(sim, arcadeEnd, arcadeStart);
});
