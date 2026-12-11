import assert from 'node:assert/strict';
import test from 'node:test';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { liveSmokeOccludes } from './fps/fpsLiveBrain.ts';
import { distance, FONTESSA_MAP_RUNTIME as map } from './fps/fpsLiveMap.ts';
import { ENABLED_LIVE_MAP_IDS, isLiveMapEnabled, listLiveMaps } from './fps/fpsLiveMapRegistry.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_OFFICIAL_LIVE_MAPS, officialLiveMapForSeed } from './fps/fpsOfficialLiveMatch.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

function makeSim(seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `ha-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 72, sniping: 72, entry: 72, utility: 72, positioning: 72, shotcalling: 72 },
  }));
  const blue = cards.slice(0, 5);
  const red = cards.slice(5);
  return new FpsLiveSimulation(blue, red, seed, createFpsIdentityContext(blue, red), { mapId: 'fontessa' });
}

const heading = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const angleDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test('1. preAim immediately leaves stale route focus when holding while renewing unchanged hold focus', () => {
  const sim = makeSim(101);
  Object.assign(sim, { phase: 'live', time: 25, remaining: 90 });
  for (const a of sim.actors) a.hp = 0;
  const ct = sim.actors.find(a => !a.attacking);
  const holdPos = map.safePoint(authoredTactics(map).A.holds[0]);
  const aEntry = authoredTactics(map).A.entries[0];
  Object.assign(ct, holdPos, {
    hp: 100,
    target: undefined,
    contact: undefined,
    contactAt: -100,
    underFireAt: -100,
    anticipation: undefined,
    path: [],
    watchPoint: { ...aEntry },
    jumpY: map.terrain.groundHeight(holdPos),
    crouch: false,
    blinded: 0,
    aimFocus: {
      point: { x: holdPos.x - 0.1, z: holdPos.z - 0.1 },
      source: 'route',
      until: sim.time + 0.9,
      from: { x: holdPos.x, z: holdPos.z },
    },
  });

  // Even before focus.until expires, switching to holding must break out of 'route' immediately.
  sim.preAim(ct, true);
  assert.ok(ct.aimFocus, 'aimFocus should be populated');
  assert.equal(ct.aimFocus.source, 'hold', 'holding must immediately transition aimFocus out of route');
  assert.ok(distance(ct, ct.aimFocus.point) > 3, `hold focus must not stay at player feet (${distance(ct, ct.aimFocus.point).toFixed(2)}m)`);
  const eyeY = 1.6 + ct.jumpY;
  assert.equal(
    map.sightline(ct, ct.aimFocus.point, eyeY, map.terrain.groundHeight(ct.aimFocus.point) + 1.55),
    true,
    'resolved hold aimFocus must have a clear sightline',
  );

  // Rescoring the same unchanged held angle after expiry still renews the existing focus object in-place.
  const stableFocus = ct.aimFocus;
  sim.time = stableFocus.until + 0.03;
  sim.preAim(ct, true);
  assert.equal(ct.aimFocus, stableFocus, 'rescoring the same held angle should renew aimFocus without reallocating');
  assert.ok(ct.aimFocus.until > sim.time + 0.5, 'renewed focus interval should extend forward');
});

test('2. Wall-blocked contact projects onto a visible emergence corner while direct-sight contact stays exact', () => {
  const sim = makeSim(102);
  Object.assign(sim, { phase: 'live', time: 30, remaining: 85 });
  for (const a of sim.actors) a.hp = 0;
  const ct = sim.actors.find(a => !a.attacking);
  const pos = map.safePoint({ x: 24.6, z: 28.2 });
  const hiddenContact = { x: 12.0, z: 18.0 };
  const eyeY = 1.6 + map.terrain.groundHeight(pos);
  assert.ok(distance(pos, hiddenContact) < 24, 'fixture sanity: hiddenContact must be within preAim contact range (<24m)');
  assert.equal(
    map.sightline(pos, hiddenContact, eyeY, map.terrain.groundHeight(hiddenContact) + 1.55),
    false,
    'fixture sanity: hiddenContact must be occluded by buildings from Grocer corner',
  );

  Object.assign(ct, pos, {
    hp: 100,
    target: undefined,
    path: [],
    watchPoint: undefined,
    aimFocus: undefined,
    contact: { ...hiddenContact },
    contactAt: sim.time,
    underFireAt: -100,
    anticipation: undefined,
    jumpY: map.terrain.groundHeight(pos),
    crouch: false,
    blinded: 0,
  });

  sim.preAim(ct, true);
  assert.ok(ct.aimFocus, 'wall-blocked contact should still produce a valid aimFocus');
  assert.equal(ct.aimFocus.source, 'contact');
  assert.ok(distance(ct, ct.aimFocus.point) >= 1.5, 'projected corner must not sit on top of the actor');
  assert.equal(
    map.sightline(ct, ct.aimFocus.point, eyeY, map.terrain.groundHeight(ct.aimFocus.point) + 1.55),
    true,
    'wall-blocked contact must project onto a visible emergence corner instead of staring through buildings',
  );
  assert.ok(
    distance(ct.aimFocus.point, hiddenContact) > 2,
    'projected corner should differ from the occluded point behind the building',
  );

  // Direct-sight contact must remain exact.
  const visibleContact = { x: 24.6, z: 23.0 };
  assert.equal(
    map.sightline(pos, visibleContact, eyeY, map.terrain.groundHeight(visibleContact) + 1.55),
    true,
    'fixture sanity: visibleContact must have direct sightline',
  );
  sim.time += 1.0;
  ct.contact = { ...visibleContact };
  ct.contactAt = sim.time;
  sim.preAim(ct, true);
  assert.deepEqual(
    { x: ct.aimFocus.point.x, z: ct.aimFocus.point.z },
    visibleContact,
    'direct-sight contact must still be aimed at directly',
  );
});

test('3. Side-aware hold selection and hidden cover holders avoid close walls and own-spawn back-staring', () => {
  const sim = makeSim(103);
  Object.assign(sim, { phase: 'live', time: 28, remaining: 85 });
  for (const a of sim.actors) a.hp = 0;

  // Subcheck A: T mid/alley lurker should aim forward toward CT angles, not back toward T spawn (z = -30.5).
  const tLurk = sim.actors.find(a => a.attacking);
  const lurkPos = map.safePoint({ x: -12.5, z: -4 });
  Object.assign(tLurk, lurkPos, {
    hp: 100,
    target: undefined,
    contact: undefined,
    contactAt: -100,
    underFireAt: -100,
    anticipation: undefined,
    path: [],
    watchPoint: undefined,
    aimFocus: undefined,
    jumpY: map.terrain.groundHeight(lurkPos),
    crouch: false,
    blinded: 0,
    yaw: Math.PI, // deliberately start facing backward toward T spawn
  });
  sim.preAim(tLurk, true);
  assert.ok(tLurk.aimFocus, 'lurking T must pick a hold focus');
  const lurkEye = 1.6 + tLurk.jumpY;
  assert.equal(
    map.sightline(tLurk, tLurk.aimFocus.point, lurkEye, map.terrain.groundHeight(tLurk.aimFocus.point) + 1.55),
    true,
    'lurk focus must be visible',
  );
  assert.ok(
    tLurk.aimFocus.point.z > lurkPos.z - 2,
    `lurking T should hold forward toward enemy lanes, not back toward T spawn (aimed at z=${tLurk.aimFocus.point.z.toFixed(1)})`,
  );

  // Subcheck B: Post-plant hidden T whose bomb is blocked by cover must aim into an open corridor, not into a <2.5m wall.
  sim.bomb = { status: 'planted', x: -23, z: 21, site: 'A', remaining: 22 };
  const hiddenSpot = map.navNodes.find(
    n => distance(n, sim.bomb) >= 4.5 && distance(n, sim.bomb) <= 10 && !map.sightline(n, sim.bomb),
  );
  assert.ok(hiddenSpot, 'fixture sanity: Fontessa A site should have a cover spot occluded from bomb');
  Object.assign(tLurk, hiddenSpot, {
    watchPoint: { x: sim.bomb.x, z: sim.bomb.z },
    aimFocus: undefined,
    contact: undefined,
    contactAt: -100,
    jumpY: map.terrain.groundHeight(hiddenSpot),
  });
  sim.preAim(tLurk, true);
  assert.ok(tLurk.aimFocus, 'hidden cover holder must still choose an aimFocus');
  const hideEye = 1.6 + tLurk.jumpY;
  assert.equal(
    map.sightline(tLurk, tLurk.aimFocus.point, hideEye, map.terrain.groundHeight(tLurk.aimFocus.point) + 1.55),
    true,
    'hidden cover holder must not aim through a solid wall at the bomb',
  );
  const a = heading(tLurk, tLurk.aimFocus.point);
  const hits = map.wallIntersections(
    { x: tLurk.x, y: hideEye, z: tLurk.z },
    { x: tLurk.x + Math.sin(a) * 15, y: hideEye, z: tLurk.z + Math.cos(a) * 15 },
  );
  const clearD = hits.length ? hits[0].t * 15 : 15;
  assert.ok(clearD >= 2.8, `hidden cover holder should aim down an open edge/corridor, got clearD=${clearD.toFixed(2)}m`);
});

test('4. Seeded Fontessa live rounds eliminate route-focus deadlock and keep wall-staring low', () => {
  // Two seeds pooled (2026-12-03): one seed's four rounds swung from 0% to 5.8% smoke stares on unrelated
  // changes, because one round with a smoke in view dominates the count. Thresholds are unchanged.
  const HOLD_ACTIONS = new Set([
    'Holding', 'Crouch-holding', 'Settling', 'Holding flank timing', 'Holding trade spacing',
    'Watching smoke edge', 'Timing smoke fade', 'Waiting for support flash', 'Waiting for lane utility',
  ]);
  const tac = authoredTactics(map);
  const threatNodes = [
    ...tac.A.entries, ...tac.B.entries, ...tac.A.holds, ...tac.B.holds,
    ...tac.A.retakeEntrances, ...tac.B.retakeEntrances,
    ...tac.chokes.map(c => c.center),
    tac.mid.control, tac.mid.window.hold, tac.mid.splits.A, tac.mid.splits.B,
  ];

  let holdSamples = 0;
  let routeWhileHolding = 0;
  let focusThruWall = 0;
  let wallClose = 0;
  let smokeWhenOpen = 0;
  for (const seed of [101, 202]) {
  const sim = makeSim(seed);
  let roundsDone = 0;
  let prevRound = sim.round;
  let tick = 0;

  while (roundsDone < 4 && tick < 22000) {
    sim.step();
    if (sim.round !== prevRound) {
      roundsDone++;
      prevRound = sim.round;
    }
    if (sim.phase !== 'live' || sim.liveElapsed < 4) continue;
    if (++tick % 10 !== 0) continue;

    for (const p of sim.actors) {
      if (p.hp <= 0 || p.target || p.channel > 0 || p.utilityPreparation || p.blinded > 0.2) continue;
      if (!HOLD_ACTIONS.has(p.action)) continue;
      holdSamples++;
      const eyeY = (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? 0);
      const hits = map.wallIntersections(
        { x: p.x, y: eyeY, z: p.z },
        { x: p.x + Math.sin(p.yaw) * 20, y: eyeY, z: p.z + Math.cos(p.yaw) * 20 },
      );
      const clearD = hits.length ? hits[0].t * 20 : 20;
      if (clearD < 2.5) wallClose++;

      if (p.aimFocus?.source === 'route') routeWhileHolding++;
      if (
        p.aimFocus &&
        distance(p, p.aimFocus.point) > 1.5 &&
        !map.sightline(p, p.aimFocus.point, eyeY, map.terrain.groundHeight(p.aimFocus.point) + 1.55)
      ) {
        focusThruWall++;
      }

      const visibleThreats = [];
      for (const n of threatNodes) {
        const d = distance(p, n);
        if (d < 2.2 || d > 48) continue;
        const ny = map.terrain.groundHeight(n) + 1.55;
        if (!map.sightline(p, n, eyeY, ny)) continue;
        const smoked = p.knownSmokes.some(s => liveSmokeOccludes(p, n, eyeY, ny, s, sim.time));
        visibleThreats.push({ ang: angleDiff(p.yaw, heading(p, n)), d, smoked });
      }
      const inGaze = visibleThreats.filter(t => t.ang <= 0.56);
      const openElsewhere = visibleThreats.some(t => !t.smoked && t.ang > 0.75 && t.d >= 4);
      if (inGaze.length > 0 && inGaze.every(t => t.smoked) && openElsewhere) smokeWhenOpen++;
    }
  }
  }

  assert.ok(holdSamples >= 300, `expected >= 300 hold samples across 2x4 Fontessa rounds, got ${holdSamples}`);
  assert.equal(routeWhileHolding, 0, `holding actors must never stay locked in route focus (got ${routeWhileHolding}/${holdSamples})`);
  assert.ok(
    focusThruWall / holdSamples < 0.06,
    `aimFocus through wall must stay < 6% (got ${focusThruWall}/${holdSamples} = ${(focusThruWall / holdSamples * 100).toFixed(1)}%)`,
  );
  assert.ok(
    wallClose / holdSamples < 0.08,
    `close-wall staring (<2.5m) must stay < 8% (got ${wallClose}/${holdSamples} = ${(wallClose / holdSamples * 100).toFixed(1)}%)`,
  );
  assert.ok(
    smokeWhenOpen / holdSamples < 0.03,
    `staring into smoke when an open angle exists must stay < 3% (got ${smokeWhenOpen}/${holdSamples})`,
  );
});

test('5. Spillway is disabled across active map listings and official map selection while Fontessa stays enabled', () => {
  assert.deepEqual([...ENABLED_LIVE_MAP_IDS], ['fontessa']);
  assert.deepEqual(listLiveMaps().map(m => m.id), ['fontessa']);
  assert.equal(isLiveMapEnabled('fontessa'), true);
  assert.equal(isLiveMapEnabled('spillway'), false);
  assert.deepEqual([...FPS_OFFICIAL_LIVE_MAPS], ['fontessa']);
  for (let seed = 0; seed < 12; seed++) {
    assert.equal(officialLiveMapForSeed(seed), 'fontessa', `seed ${seed} must select Fontessa while Spillway is disabled`);
  }
});
