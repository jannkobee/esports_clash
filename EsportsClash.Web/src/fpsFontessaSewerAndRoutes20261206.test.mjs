// 2026-12-06: Sealed Mid-B ground alley + underground Chiavica storm sewer, destructible
// Mirage-style Forno/Piazza murder hole with sound-intel reveal, culverted Bakery & Oven Lane bridge,
// A-site civic cover, East Garage, and map-derived multi-corridor executes & retakes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { getFontessaExhibitionRuntime, FONTESSA_MAP_RUNTIME, distance } from './fps/fpsLiveMap.ts';
import { SPILLWAY_MAP_RUNTIME } from './fps/fpsSpillwayMap.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { discoverSiteCorridors, createLiveRoutePlanner } from './fps/fpsLivePlanning.ts';
import { chooseLiveApproach, liveAssaultApproaches, liveRetakeApproaches } from './fps/fpsLiveBrain.ts';
import { emptyLiveIntel, liveIntelBeliefs } from './fps/fpsLiveIntel.ts';
import { FONTESSA_FORNO_MURDER_HOLE, FONTESSA_SEWER_SHAFTS, FONTESSA_SEWER_Y } from './fps/fpsFontessaSewer.ts';
import { FONTESSA_A_CIVIC_PLANTER, FONTESSA_EAST_GARAGE, FONTESSA_OVEN_LANE_BRIDGE } from './fps/fpsFontessaExpansion.ts';

const map = getFontessaExhibitionRuntime();
const cards = Array.from({ length: 10 }, (_, i) => ({
  id: `sewer-route-${i}`, name: `Op ${i}`,
  stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 },
}));

function makeExhibitionSim(seed = 101) {
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed,
    createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), { exhibitionMap: true });
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 0, liveElapsed: 20, remaining: 85 });
  return sim;
}

test('1. Chiavica storm sewer connects Mid and B below street grade while keeping Public Services above intact', () => {
  const mid = { x: 0, z: 14 }, market = { x: 20, z: 18 };
  const p1 = map.findPath(mid, market);
  const p2 = map.findPath(market, mid);
  assert.ok(p1.some(p => p.level === 'canal') && p2.some(p => p.level === 'canal'), 'Both directions traverse canal sewer');
  assert.equal(map.terrain.groundHeight({ x: 9, z: 17.2, level: 'canal' }), FONTESSA_SEWER_Y);
  assert.equal(map.terrain.groundHeight({ x: 9, z: 18.0 }), 0, 'Street/Public Services floor above sewer stays at street grade');
  // Both manhole pits cut street paving so no flat slab covers the descent.
  assert.equal(map.terrain.cutPavingRect({
    minX: FONTESSA_SEWER_SHAFTS.mid.minX + .5, maxX: FONTESSA_SEWER_SHAFTS.mid.maxX - .5,
    minZ: FONTESSA_SEWER_SHAFTS.mid.minZ + .3, maxZ: FONTESSA_SEWER_SHAFTS.mid.maxZ - .3,
  }).length, 0, 'Mid manhole pit cuts street paving');
  assert.equal(map.terrain.cutPavingRect({
    minX: FONTESSA_SEWER_SHAFTS.market.minX + .5, maxX: FONTESSA_SEWER_SHAFTS.market.maxX - .5,
    minZ: FONTESSA_SEWER_SHAFTS.market.minZ + .3, maxZ: FONTESSA_SEWER_SHAFTS.market.maxZ - .3,
  }).length, 0, 'B Market manhole pit cuts street paving');
  // Unified Fontessa carries the Chiavica sewer and destructible shutter directly.
  assert.equal(FONTESSA_MAP_RUNTIME, map);
  assert.ok((FONTESSA_MAP_RUNTIME.definition.destructibles?.length ?? 0) >= 1);
});

test('stair shoulders connect to the street routes on both sides of the Chiavica', () => {
  const { mid, market } = FONTESSA_SEWER_SHAFTS;
  const cases = [
    { shaft: mid, x: 2.9, targets: [{ x: .65, z: 15.1 }, { x: 0, z: 14 }] },
    { shaft: market, x: 17.28, targets: [{ x: 23, z: 18.25 }, { x: 20.2, z: 22 }] },
  ];
  for (const { shaft, x, targets } of cases) {
    for (const z of [shaft.minZ + .45, (shaft.minZ + shaft.maxZ) / 2, shaft.maxZ - .45]) {
      const step = { x, z };
      assert.ok(map.walkable(step), `Stair fixture ${JSON.stringify(step)} must be walkable`);
      for (const street of targets) for (const [from, to] of [[step, street], [street, step]]) {
        const label = `${JSON.stringify(from)} → ${JSON.stringify(to)}`;
        const allowance = distance(from, to) + 5;
        assert.ok(map.pathLength(from, to) < allowance, `Expected a local travel estimate: ${label}`);
        for (const path of [map.findPath(from, to), map.findPathsFrom(from)(to)]) {
          assert.deepEqual(path.at(-1), to, `Route reaches its destination: ${label}`);
          let previous = from, length = 0;
          for (const next of path) {
            assert.ok(!next.level && map.movementSegmentClear(previous, next), `Blocked or wrong-floor leg: ${label}`);
            length += distance(previous, next);
            previous = next;
          }
          assert.ok(length < allowance, `Local route turned into a detour (${length} m): ${label}`);
        }
      }
    }
  }
});

test('a lone CT with a street retake goal walks out of the Market sewer stair', () => {
  const start = { x: 17.28, z: 18.65 }, plant = { x: 23, z: 18.25 };
  const sim = makeExhibitionSim(202);
  const ct = sim.actors.find(actor => !actor.attacking), opponent = sim.actors.find(actor => actor.attacking);
  for (const kit of [false, true]) {
    Object.assign(sim, { phase: 'live', time: sim.time + 30, round: 2, roundLiveAt: 10, liveElapsed: 50 });
    for (const actor of sim.actors) {
      actor.hp = 0;
      actor.bomb = false;
      if (actor !== ct && actor !== opponent) sim.confirmedDeaths.add(actor.id);
    }
    const groundY = map.terrain.groundHeight(start);
    Object.assign(ct, { ...start, hp: 100, kit, level: undefined, goal: undefined, path: [], vx: 0, vz: 0, speed: 0,
      jump: false, jumpY: groundY, groundY, jumpVy: 0, crouch: false, landRecoveryUntil: Infinity,
      target: undefined, contact: undefined, contactAt: -100, utilityPreparation: undefined, peek: undefined,
      stuckFor: 0, progressAnchor: start, progressAt: sim.time, routeRepairAt: 0, bombEscape: undefined, escapePlan: undefined,
      tacticalChoice: undefined, watchPoint: undefined, retreatUntil: 0, channel: 0,
      bombClockEstimate: { estimatedRemaining: 11.25, updatedAt: sim.time, uncertaintyStd: .1, heardUrgentBeep: true,
        heardFinalBeep: false, sawBomb: false } });
    Object.assign(opponent, { ...map.safePoint({ x: 26, z: 23 }), hp: 100 });
    sim.bomb = { ...plant, status: 'planted', site: 'B', remaining: 12 };
    Object.assign(sim.informationOrders[ct.team], { opportunityId: 'retake:B:stairs', retakePhase: 'breach', mode: 'retake',
      site: 'B', until: sim.time + 8 });

    sim.decide(ct);
    for (let frame = 0; frame < 120 && ct.x < FONTESSA_SEWER_SHAFTS.market.maxX; frame++) {
      sim.time += 1 / 30;
      sim.advanceElevation(ct, 1 / 30);
      sim.move(ct, 1 / 30);
      assert.equal(ct.jump, false, 'The route leaves by the treads');
    }
    assert.ok(ct.x >= FONTESSA_SEWER_SHAFTS.market.maxX, `Kit ${kit}: still on the stairs at (${ct.x}, ${ct.z}), ${ct.action}`);
    assert.equal(ct.groundY, 0);
  }
});

test('2. Forno murder-hole shutter blocks sight until shattered, reveals breaker via lawful sound intel, and resets each round', () => {
  const sim = makeExhibitionSim(101);
  const hole = FONTESSA_FORNO_MURDER_HOLE;
  const z = (hole.minZ + hole.maxZ) / 2;
  const attacker = sim.actors.find(a => a.attacking);
  const defender = sim.actors.find(a => !a.attacking);
  for (const a of sim.actors) Object.assign(a, { hp: a === attacker || a === defender ? 100 : 0, nextSense: Infinity, nextThink: Infinity });
  Object.assign(attacker, { x: 1.5, z, yaw: Math.PI / 2, pitch: 0, jumpY: 0, groundY: 0, crouch: false, weapon: 'ak47', ammo: 30, blinded: 0, intel: emptyLiveIntel() });
  Object.assign(defender, { x: 4.6, z, yaw: -Math.PI / 2, pitch: 0, jumpY: 0, groundY: 0, crouch: false, weapon: 'm4a1_s', ammo: 20, blinded: 0, intel: emptyLiveIntel() });

  // Intact shutter blocks vision across the murder hole, even though static geometry has an opening.
  assert.equal(sim.getDestructibles().find(d => d.id === hole.id)?.broken, false);
  assert.equal(sim.visible(attacker, defender, false), false, 'Intact shutter must block sightline');
  assert.equal(sim.visible(defender, attacker, false), false);

  // Shooting the shutter breaks it, emits a destructibleBreak audio cue, reveals the breaker to the defender, and opens vision.
  sim.drainAudioCues();
  sim.traceShot(attacker, Math.PI / 2, 0, 1.6, 'ak47');
  assert.equal(sim.getDestructibles().find(d => d.id === hole.id)?.broken, true, 'Rifle shot shatters the shutter');
  const cues = sim.drainAudioCues();
  assert.ok(cues.some(c => c.kind === 'destructibleBreak'), 'Shattering emits a destructibleBreak audio cue');
  const defIntel = liveIntelBeliefs(defender.intel, sim.time);
  assert.ok(defIntel.some(b => b.key.includes(hole.id) && distance(b, attacker) < 4), 'Breaking shutter lawfully reveals breaker position via sound intel');
  assert.equal(sim.visible(attacker, defender, false), true, 'Broken shutter opens the murder-hole sightline');
  assert.equal(sim.snapshot().destructibles?.find(d => d.id === hole.id)?.broken, true, 'Snapshot syncs broken state for viewer');

  // Next round resets the shutter back to intact.
  sim.startRound();
  assert.equal(sim.getDestructibles().find(d => d.id === hole.id)?.broken, false, 'New round restores shutter intact');
});

test('3. Covered Bakery floor, open Oven Lane canal and walkable crossing preserve clear map lanes', () => {
  for (const x of [5, 14.5, 25]) {
    const floor = { x, z: 0 };
    assert.equal(map.terrain.riverWater(floor), false, `Bakery floor at x=${x} covers the culverted water`);
    assert.ok(map.walkable(floor), `Bakery floor at x=${x} remains walkable`);
  }
  assert.equal(map.terrain.riverWater({ x: 30.1, z: 0 }), false, 'Culvert reaches the Bakery east portal');
  assert.equal(map.terrain.riverWater({ x: 36, z: 0 }), true, 'Canal is open east of the Bakery');
  const crossing = { x: (FONTESSA_OVEN_LANE_BRIDGE.minX + FONTESSA_OVEN_LANE_BRIDGE.maxX) / 2, z: 0 };
  assert.equal(map.terrain.riverWater(crossing), false, 'Bridge deck clears water at Oven Lane');
  assert.ok(map.walkable(crossing));
  assert.ok(Math.abs(map.terrain.groundHeight(crossing) - .18) < .02);
  assert.ok(map.findPath({ x: crossing.x, z: -4 }, { x: crossing.x, z: 4 }).length > 0,
    'Navigation crosses the open channel over the Oven Lane footbridge');
  assert.equal(map.terrain.cutPavingRect({ minX: 35, maxX: 36, minZ: -2.2, maxZ: 2.8 }).length, 0,
    'Decorative paving does not cover the open canal');
  const planter = FONTESSA_A_CIVIC_PLANTER;
  assert.equal(map.walkable({ x: (planter.minX + planter.maxX) / 2, z: (planter.minZ + planter.maxZ) / 2 }), false, 'A civic planter is solid cover');
  assert.ok(map.walkable(map.definition.sites.A), 'A plant mark remains clear');
  const g = FONTESSA_EAST_GARAGE;
  assert.equal(map.walkable({ x: (g.minX + g.maxX) / 2, z: (g.minZ + g.maxZ) / 2 }), false, 'East Garage is solid and non-accessible');
  assert.ok(map.walkable({ x: 32, z: -17 }) && map.findPath({ x: 32, z: -24 }, { x: 32, z: 8 }).length > 0, 'Delivery lane beside East Garage connects cleanly to Oven Lane');
});

test('4. discoverSiteCorridors derives multiple distinct corridors from the nav graph on Exhibition and Fontessa', () => {
  for (const rt of [map, FONTESSA_MAP_RUNTIME]) {
    for (const site of ['A', 'B']) {
      const corridors = discoverSiteCorridors(rt, site);
      assert.ok(corridors.length >= 3, `${rt.definition.runtimeId} ${site}: expected >=3 distinct corridors, got ${corridors.length}`);
      const sectors = new Set(corridors.map(c => `${c.sector}:${c.band}`));
      assert.equal(sectors.size, corridors.length, 'Every discovered corridor occupies a distinct sector/elevation band');
    }
  }
  // On Exhibition B site, map-derived corridors automatically include the subterranean Chiavica sewer.
  const exB = discoverSiteCorridors(map, 'B');
  assert.ok(exB.some(c => c.band === 'subterranean'), 'Exhibition B corridors automatically surface the underground sewer');
});

test('5. Saturated direct lane steers additional executing attackers and retaking CTs onto distinct pinch corridors', () => {
  const siteB = map.definition.sites.B;
  const sectorOf = (pt, obj) => {
    const b = Math.atan2(pt.x - obj.x, pt.z - obj.z);
    const s = ((Math.floor(((b + Math.PI) / (Math.PI * 2)) * 8) % 8) + 8) % 8;
    return pt.level === 'canal' ? s + 16 : pt.level === 'upper' ? s + 8 : s;
  };
  // Place attacker near B south-east entry; saturate that same angular sector from >7m away so only sector saturation
  // (not local 5m crowding) drives spreading onto distinct alternate corridors.
  const fromAtk = { x: 24, z: 10 };
  const atkCands = liveAssaultApproaches('B', fromAtk, map);
  const routeAtk = createLiveRoutePlanner(fromAtk, [], 0, undefined, map);
  const soloPicks = [], satPicks = [];
  const basePick0 = chooseLiveApproach(atkCands, {
    position: fromAtk, role: 'support', remaining: 60, judgment: .7,
    allies: [], alliedGoals: [], beliefs: [], routeTo: routeAtk,
    committed: false, visited: new Set(), execute: true, phase: 'regroup',
    objective: siteB, corridorSplitDrive: .85, groupedRush: false,
  }, () => .5);
  assert.ok(basePick0, 'Unsaturated execute has a valid approach');
  const hotSector = sectorOf(basePick0.point, siteB);
  // Build distant teammates in the exact same sector (>7m from basePick0 so 5m crowding is 0).
  const dirX = basePick0.point.x - siteB.x, dirZ = basePick0.point.z - siteB.z;
  const dirLen = Math.hypot(dirX, dirZ) || 1;
  const sameSectorFar = [24, 26, 28].map(r => ({ x: siteB.x + (dirX / dirLen) * r, z: siteB.z + (dirZ / dirLen) * r }));
  for (let seed = 1; seed <= 36; seed++) {
    let s1 = seed * 1664525 + 1013904223, s2 = s1;
    const rng1 = () => ((s1 = (s1 * 1664525 + 1013904223) >>> 0) / 4294967296);
    const rng2 = () => ((s2 = (s2 * 1664525 + 1013904223) >>> 0) / 4294967296);
    const solo = chooseLiveApproach(atkCands, {
      position: fromAtk, role: 'support', remaining: 60, judgment: .7,
      allies: [], alliedGoals: [], beliefs: [], routeTo: routeAtk,
      committed: false, visited: new Set(), execute: true, phase: 'regroup',
      objective: siteB, corridorSplitDrive: .85, groupedRush: false,
    }, rng1);
    const sat = chooseLiveApproach(atkCands, {
      position: fromAtk, role: 'support', remaining: 60, judgment: .7,
      allies: sameSectorFar, alliedGoals: sameSectorFar, beliefs: [], routeTo: routeAtk,
      committed: false, visited: new Set(), execute: true, phase: 'regroup',
      objective: siteB, corridorSplitDrive: .85, groupedRush: false,
    }, rng2);
    if (solo && sectorOf(solo.point, siteB) !== hotSector) soloPicks.push(solo);
    if (sat && sectorOf(sat.point, siteB) !== hotSector) satPicks.push(sat);
  }
  assert.ok(satPicks.length >= soloPicks.length + 6,
    `Expected saturating direct execute sector to shift picks to alternate corridors (sat=${satPicks.length}/36 vs solo=${soloPicks.length}/36)`);

  // CT Retake: saturating the CT north sector from >7m away pushes additional retaking CTs onto pinch corridors.
  const bomb = { x: 23, z: 21 };
  const fromCt = { x: 18, z: 33 };
  const retakeCands = liveRetakeApproaches('B', bomb, map, fromCt);
  assert.ok(retakeCands.some(c => c.key.includes(':corridor:')), 'Retake approaches include map-derived pinch corridors');
  const routeCt = createLiveRoutePlanner(fromCt, [], 0, undefined, map);
  const baseCt = chooseLiveApproach(retakeCands, {
    position: fromCt, role: 'trade', remaining: 28, judgment: .75,
    allies: [], alliedGoals: [], beliefs: [], routeTo: routeCt,
    committed: false, visited: new Set(), execute: false, phase: 'retake',
    objective: bomb, corridorSplitDrive: .8,
  }, () => .5);
  assert.ok(baseCt, 'Unsaturated retake has a valid approach');
  const hotCtSector = sectorOf(baseCt.point, bomb);
  const cDx = baseCt.point.x - bomb.x, cDz = baseCt.point.z - bomb.z;
  const cLen = Math.hypot(cDx, cDz) || 1;
  const ctSameSectorFar = [24, 26, 28].map(r => ({ x: bomb.x + (cDx / cLen) * r, z: bomb.z + (cDz / cLen) * r }));
  let soloCtAlt = 0, satCtAlt = 0;
  for (let seed = 1; seed <= 36; seed++) {
    let s1 = seed * 1103515245 + 12345, s2 = s1;
    const rng1 = () => ((s1 = (s1 * 1103515245 + 12345) >>> 0) / 4294967296);
    const rng2 = () => ((s2 = (s2 * 1103515245 + 12345) >>> 0) / 4294967296);
    const solo = chooseLiveApproach(retakeCands, {
      position: fromCt, role: 'trade', remaining: 28, judgment: .75,
      allies: [], alliedGoals: [], beliefs: [], routeTo: routeCt,
      committed: false, visited: new Set(), execute: false, phase: 'retake',
      objective: bomb, corridorSplitDrive: .8,
    }, rng1);
    const sat = chooseLiveApproach(retakeCands, {
      position: fromCt, role: 'trade', remaining: 28, judgment: .75,
      allies: ctSameSectorFar, alliedGoals: ctSameSectorFar, beliefs: [], routeTo: routeCt,
      committed: false, visited: new Set(), execute: false, phase: 'retake',
      objective: bomb, corridorSplitDrive: .8,
    }, rng2);
    if (solo && sectorOf(solo.point, bomb) !== hotCtSector) soloCtAlt++;
    if (sat && sectorOf(sat.point, bomb) !== hotCtSector) satCtAlt++;
  }
  assert.ok(satCtAlt >= soloCtAlt + 6,
    `Expected saturating direct retake sector to steer CTs onto pinch corridors (sat=${satCtAlt}/36 vs solo=${soloCtAlt}/36)`);
});
