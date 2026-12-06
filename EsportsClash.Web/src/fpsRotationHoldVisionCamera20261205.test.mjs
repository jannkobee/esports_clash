// 2026-12-05: CT rotations that turned back, site holds read from the map (position danger), sight of every body
// part, and AUTO's camera (death cams, less third person, the headshot rattle).
// Physics, geometry and camera timing are tested strictly; decisions as directions and multi-seed distributions.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { FpsLiveSimulation, LIVE_FPS_STEP } from './fps/fpsLiveSimulation.ts';
import { LIVE_ACTOR_RADIUS } from './fps/fpsLiveMap.ts';
import { segmentHitsWall } from './fps/fpsSpatialWorld.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { evaluateLiveTacticalOpportunities } from './fps/fpsLiveOpportunities.ts';
import { liveBodyVisionPoints, liveRayDirection, traceLiveActorHit } from './fps/fpsLiveBallistics.ts';
import { livePositionDanger, liveSiteHolds } from './fps/fpsLivePositionDanger.ts';
import { LIVE_DEATH_CAM_SECONDS, LIVE_HEADSHOT_RATTLE_SECONDS, liveDeathCamPose, liveHeadshotRattle, liveShotSide, setLiveViewRoll } from './fps/fpsCameraKick.ts';
import { FreeCamera, Matrix, NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { createDirectorState, evaluateBroadcastDirector } from './fps/fpsBroadcastDirector.ts';

const fontessa = getLiveMapRuntime('fontessa');
const planar = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function seededMatch(seed, prefix) {
  const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
  const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
  const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `${prefix}-${seed}-${i}`, name: `Op ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}

// ---------------------------------------------------------------------------------------------------------------
// Sight of every body part (strict geometry)

test('1. each of the ten sight points lies inside the hit volume a bullet would strike (stances, facings, jumps)', () => {
  for (const crouch of [false, true]) for (const yaw of [0, .7, 2.4, -1.9]) for (const jumpY of [0, .35]) {
    const target = { x: 3, z: -2, crouch, yaw, jumpY };
    const points = liveBodyVisionPoints(target);
    assert.equal(points.length, 10);
    assert.equal(new Set(points.map(p => p.part)).size, 10, 'one point per body part');
    for (const point of points) for (const bearing of [0, 1.3, 2.9, -2.2]) {
      // From 12 m away, at the point's height, straight at it: the body is struck no later than the point itself.
      const from = { x: point.x + Math.sin(bearing) * 12, y: point.y, z: point.z + Math.cos(bearing) * 12 };
      const dx = point.x - from.x, dz = point.z - from.z, range = Math.hypot(dx, dz);
      const hit = traceLiveActorHit(from, liveRayDirection(Math.atan2(dx, dz), 0), 40, target);
      assert.ok(hit && hit.distance <= range + 1e-6, `${point.part} (crouch ${crouch}, yaw ${yaw}, from ${bearing}) is outside the hit volumes`);
      assert.equal(hit.region, point.part === 'head' ? 'head' : 'body', `${point.part} is struck as ${hit.region}`);
    }
  }
});

test('2. a player whose head is hidden but whose body shows is seen, at a point a bullet reaches', () => {
  // Find, from the map itself, an eye and a standing body where the head line is blocked and a lower part is not.
  const nodes = fontessa.navNodes;
  let pair;
  for (let i = 0; i < nodes.length && !pair; i += 7) for (let j = 3; j < nodes.length && !pair; j += 11) {
    const a = nodes[i], b = nodes[j], range = planar(a, b);
    if (range < 6 || range > 28 || (a.level ?? 'street') !== (b.level ?? 'street')) continue;
    const eye = fontessa.terrain.groundHeight(a) + 1.6, floor = fontessa.terrain.groundHeight(b);
    const yaw = Math.atan2(a.x - b.x, a.z - b.z);
    const points = liveBodyVisionPoints({ x: b.x, z: b.z, yaw, jumpY: floor });
    if (fontessa.sightline(a, b, eye, points[0].y)) continue;
    const seen = points.slice(1).find(p => fontessa.sightline(a, { x: p.x, z: p.z, level: b.level }, eye, p.y));
    if (seen) pair = { a, b, yaw, floor, eyeFloor: fontessa.terrain.groundHeight(a) };
  }
  assert.ok(pair, 'the map has a spot where only part of a body shows');
  const sim = seededMatch(101, 'vis');
  const [p] = sim.actors.filter(x => !x.attacking), [target] = sim.actors.filter(x => x.attacking);
  Object.assign(p, pair.a, { crouch: false, jumpY: pair.eyeFloor, groundY: pair.eyeFloor, yaw: Math.atan2(pair.b.x - pair.a.x, pair.b.z - pair.a.z), pitch: 0 });
  Object.assign(target, pair.b, { crouch: false, jumpY: pair.floor, groundY: pair.floor, yaw: pair.yaw, hp: 100 });
  sim.smokes = [];
  const seen = sim.visiblePoint(p, target, false);
  assert.ok(seen, 'the visible body is seen');
  assert.notEqual(seen.part, 'head');
  const eye = { x: p.x, y: pair.eyeFloor + 1.6, z: p.z };
  const dx = seen.x - eye.x, dz = seen.z - eye.z, flat = Math.hypot(dx, dz);
  const hit = traceLiveActorHit(eye, liveRayDirection(Math.atan2(dx, dz), Math.atan2(seen.y - eye.y, flat)), 60, target);
  assert.ok(hit && hit.distance <= Math.hypot(flat, seen.y - eye.y) + 1e-6, 'a shot at the seen point strikes the body');
});

// ---------------------------------------------------------------------------------------------------------------
// Position danger and generated holds (strict geometry)

test('3. generated site holds watch an approach and most of the plant area from beside it, apart, no more exposed than the centre', () => {
  for (const mapId of ['fontessa', 'spillway']) {
    const map = getLiveMapRuntime(mapId), origin = map.definition.spawns.attackers;
    for (const site of ['A', 'B']) {
      const holds = liveSiteHolds(map, site, origin), centre = map.safePoint(map.definition.sites[site]);
      assert.ok(holds.length >= 3, `${mapId} ${site}: ${holds.length} holds`);
      const centreDanger = livePositionDanger(map, centre, origin).danger, siteAt = map.definition.sites[site];
      // Measured here, not read back: the nav nodes within 7 m of the centre are where the device goes down.
      const plantArea = map.navNodes.filter(n => planar(n, siteAt) <= 7 && (n.level ?? 'street') === (siteAt.level ?? 'street'));
      for (const [i, hold] of holds.entries()) {
        const seen = plantArea.filter(n => map.sightline(hold.point, n)).length / plantArea.length;
        assert.ok(seen >= .25, `${mapId} ${site} ${i} sees ${(seen * 100).toFixed(0)}% of the plant area`);
        assert.ok(Math.abs(seen - hold.plantShare) < 1e-9, `${mapId} ${site} ${i}: reported plant share matches`);
        assert.ok(planar(hold.point, siteAt) >= 5, `${mapId} ${site} ${i} stands off the plant spot (${planar(hold.point, siteAt).toFixed(1)} m)`);
        assert.ok(hold.watched >= .5 && hold.watch, `${mapId} ${site} ${i} watches an approach`);
        assert.ok(map.walkable(hold.point), `${mapId} ${site} ${i} is walkable`);
        assert.equal(map.definition.tactical.intelClassify(hold.point), site);
        assert.ok(hold.danger <= centreDanger + 1e-9, `${mapId} ${site} ${i}: danger ${hold.danger.toFixed(2)} vs centre ${centreDanger.toFixed(2)}`);
        for (const other of holds.slice(i + 1)) if ((other.point.level ?? 'street') === (hold.point.level ?? 'street'))
          assert.ok(planar(hold.point, other.point) >= 4, `${mapId} ${site}: holds ${i} too close`);
      }
      // Ranked by what they watch and guard against their exposure.
      const value = h => .6 * Math.min(1.5, h.watched) + 1.2 * h.plantShare - h.danger;
      for (let i = 1; i < holds.length; i++) assert.ok(value(holds[i - 1]) >= value(holds[i]) - 1e-9, `${mapId} ${site}: ranked`);
    }
  }
});

test('4. danger is zero where no approach sees the spot, and the step-to-cover discount applies only with a hiding step', () => {
  const origin = fontessa.definition.spawns.attackers;
  // The attackers' own spawn is reached before any other node: nothing can be "ahead" of it.
  const spawn = livePositionDanger(fontessa, fontessa.safePoint(origin), origin);
  assert.equal(spawn.angles, 0);
  assert.equal(spawn.danger, 0);
  for (const node of fontessa.navNodes.filter((_, i) => i % 97 === 0)) {
    const d = livePositionDanger(fontessa, node, origin);
    const raw = .25 * Math.min(1.5, d.watched) + .9 * Math.max(0, d.exposure - d.watched);
    assert.ok(Math.abs(d.danger - raw * (d.coverStep ? .65 : 1)) < 1e-9);
    assert.ok(d.watched <= d.exposure + 1e-9 && d.exposure <= d.angles + 1e-9);
  }
});

test('danger and generated holds are independent of the order nearby threat origins are scored', () => {
  // These origins round to the same tenth of a metre but are on opposite sides of a nav-node boundary.
  const west = { x: 16.99, z: -12 };
  const east = { x: 17.01, z: -12 };
  const spot = { x: -30, z: -38 };
  const assess = (map, origin) => ({
    danger: livePositionDanger(map, spot, origin),
    holds: liveSiteHolds(map, 'A', origin),
  });
  // Separate runtime identities keep each control's danger and hold survey caches cold.
  const expectedWest = assess({ ...fontessa }, west);
  const expectedEast = assess({ ...fontessa }, east);
  assert.notDeepEqual(expectedEast.danger, expectedWest.danger);
  assert.notDeepEqual(expectedEast.holds, expectedWest.holds);
  const westFirst = { ...fontessa };
  assert.deepEqual(assess(westFirst, west), expectedWest);
  assert.deepEqual(assess(westFirst, east), expectedEast);
  const eastFirst = { ...fontessa };
  assert.deepEqual(assess(eastFirst, east), expectedEast);
  assert.deepEqual(assess(eastFirst, west), expectedWest);
});

// ---------------------------------------------------------------------------------------------------------------
// Rotations (decisions as directions; the reported sequence physically, across seeds)

const quiet = { strength: 0, confirmed: 0, identified: 0, corroborated: false };
const site = (key, extra = {}) => ({ site: key, near: 0, supported: false, ready: 0, travelSeconds: 12, carrierSeconds: 12,
  splitReady: false, utility: 0, uncertainty: .5, delayed: false, defenders: 1, availableResponders: 2, probeResponders: 2, ...extra });
const defendCtx = over => ({
  attacking: false, planted: false, bombCarried: true, currentSite: 'B', remaining: 70, alive: 3, enemies: 1,
  assessment: { A: { ...quiet }, B: { ...quiet }, Mid: { ...quiet } }, sites: [site('A', { defenders: 0 }), site('B', { defenders: 2 })], midControlled: false,
  recentLosses: 0, activeDefuse: false,
  identity: { aggression: .5, structure: .7, adaptation: .5, information: .5, patience: .5, economy: .8 }, ...over,
});
const margin = ctx => {
  const c = evaluateLiveTacticalOpportunities(ctx).candidates, get = id => c.find(x => x.id === id && x.eligible)?.score ?? -Infinity;
  return get('contain') - Math.max(get('rotate:A'), get('reinforce:A'));
};

test('5. holding the old setup loses to answering A as A\'s losses grow and as the last sighting there is fresher', () => {
  const byLoss = [0, .25, .5, 1].map(loss => margin(defendCtx({ siteLosses: { A: loss, B: 0 } })));
  for (let i = 1; i < byLoss.length; i++) assert.ok(byLoss[i] < byLoss[i - 1], `losses: ${byLoss.map(m => m.toFixed(2))}`);
  const byRecency = [0, .3, .6, .9].map(r => margin(defendCtx({ siteLosses: { A: .5, B: 0 }, locatedRecency: { A: r, B: 0 } })));
  for (let i = 1; i < byRecency.length; i++) assert.ok(byRecency[i] < byRecency[i - 1], `recency: ${byRecency.map(m => m.toFixed(2))}`);
  // A defended site does not pull the same way: the gap is the missing defender, not the loss alone.
  assert.ok(margin(defendCtx({ siteLosses: { A: 1, B: 0 }, sites: [site('A', { defenders: 2 }), site('B', { defenders: 1 })] })) > byLoss[3]);
});

test('6. 1 CT on A and 2 on B, A falls: the rotator reaches A without turning back, across seeds', () => {
  for (const seed of [101, 202, 303, 404, 505, 606]) {
    const sim = seededMatch(seed, 'rot');
    Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 75, roundLiveAt: 20 });
    const map = sim.map, { sites, tactical, spawns } = map.definition;
    const cts = sim.actors.filter(a => !a.attacking), ts = sim.actors.filter(a => a.attacking);
    const [onA, b1, b2, ...gone] = cts;
    for (const a of [...gone, ...ts.slice(1)]) { a.hp = 0; sim.confirmedDeaths.add(a.id); }
    // The attacker who took A waits out of sight: the only news is the fallen site.
    Object.assign(ts[0], map.safePoint(spawns.attackers), { nextThink: Infinity, nextSense: Infinity, nextShot: Infinity });
    Object.assign(onA, map.safePoint(tactical.A.holds[0]), { hp: 0 });
    sim.confirmedDeaths.add(onA.id);
    sim.corpses.push({ id: 990, playerId: onA.id, attacking: false, at: sim.time - .5, x: onA.x, z: onA.z, y: 0, yaw: 0, vx: 0, vz: 0, crouch: false });
    for (const [i, d] of [b1, b2].entries()) {
      const p = map.safePoint(tactical.B.holds[i] ?? sites.B), y = map.terrain.groundHeight(p);
      Object.assign(d, p, { hp: 100, groundY: y, jumpY: y, nextThink: sim.time, nextSense: sim.time, roundDuty: undefined, goal: undefined });
    }
    let rotators, best = new Map(), back = new Map();
    for (let i = 0; i < 900 && sim.phase === 'live'; i++) {
      sim.step();
      const order = sim.informationOrders[b1.team];
      rotators ??= order?.mode === 'rotate' && order.site === 'A' ? [b1, b2].filter(d => order.responders.includes(d.id)) : undefined;
      if (!rotators || i % 15) continue;
      for (const d of rotators) {
        // After arriving, a new call may send the player elsewhere: that is a fresh choice, not the cancel.
        if (best.get(d.id) < 15) continue;
        const left = map.pathLength(d, sites.A);
        best.set(d.id, Math.min(best.get(d.id) ?? Infinity, left));
        back.set(d.id, Math.max(back.get(d.id) ?? 0, left - best.get(d.id)));
      }
    }
    assert.ok(rotators?.length, `seed ${seed}: A's loss is answered with a rotation`);
    for (const d of rotators) {
      assert.ok(best.get(d.id) < 15, `seed ${seed}: ${d.id} reaches A (closest ${best.get(d.id).toFixed(1)} m)`);
      // Walking back toward B before arriving is the reported cancel.
      assert.ok(back.get(d.id) < 8, `seed ${seed}: ${d.id} turned back ${back.get(d.id).toFixed(1)} m before reaching A`);
    }
  }
});

test('7. CT site holders rarely stand in the open site centre (seeded matches)', () => {
  let samples = 0, centre = 0;
  for (const seed of [101, 202]) {
    const sim = seededMatch(seed, 'hold'), sites = sim.map.definition.sites;
    let next = 0;
    for (let i = 0; i < 40000 && sim.round <= 3 && sim.phase !== 'finished'; i++) {
      sim.step(); sim.drainAudioCues();
      if (sim.phase !== 'live' || sim.bomb.status === 'planted' || sim.time < next) continue;
      next = sim.time + .5;
      for (const a of sim.actors) {
        if (a.attacking || a.hp <= 0 || a.target || sim.time - (a.lastShot ?? -99) < 2 || a.channel > 0 || a.speed > .5) continue;
        const key = ['A', 'B'].find(s => planar(a, sites[s]) < 22);
        if (!key) continue;
        samples++;
        if (planar(a, sites[key]) < 5) centre++;
      }
    }
  }
  assert.ok(samples > 200, `${samples} hold samples`);
  // Before the danger score 23% of still site holders stood within 5 m of the centre.
  assert.ok(centre / samples < .1, `${(100 * centre / samples).toFixed(1)}% in the site centre`);
});

// ---------------------------------------------------------------------------------------------------------------
// Camera (strict timing; AUTO as a distribution with the look-ahead the broadcast always passes)

test('8. the headshot rattle kicks up and away from the shooter at once, swings back, and is gone by its end', () => {
  for (const side of [1, -1]) {
    const early = liveHeadshotRattle(.03, side);
    assert.ok(early.pitch > .07, `the head snaps up (${early.pitch.toFixed(3)})`);
    assert.ok(Math.sign(early.yaw) === -side && Math.sign(early.roll) === -side, 'away from the shooter');
    const swing = [...Array(30)].map((_, i) => liveHeadshotRattle(.03 + i * .01, side).yaw);
    assert.ok(swing.some(y => Math.sign(y) === side), 'it swings back past centre');
  }
  for (const age of [-.01, LIVE_HEADSHOT_RATTLE_SECONDS, 1]) assert.deepEqual(liveHeadshotRattle(age, 1), { pitch: 0, yaw: 0, roll: 0 });
  const end = liveHeadshotRattle(LIVE_HEADSHOT_RATTLE_SECONDS - .005, 1);
  assert.ok(Math.abs(end.pitch) + Math.abs(end.yaw) + Math.abs(end.roll) < .002, 'no jump at the end');
  assert.ok(liveHeadshotRattle(.04, 1, true).pitch > liveHeadshotRattle(.04, 1).pitch, 'a killing headshot kicks harder');
  assert.equal(liveShotSide({ x: 0, z: 0, yaw: 0 }, { x: 3, z: 1 }), 1, 'facing +z, +x is to the right');
  assert.equal(liveShotSide({ x: 0, z: 0, yaw: Math.PI / 2 }, { x: 1, z: 3 }), -1, 'facing +x, +z is to the left');
});

test('9. the death cam falls and tilts in half a second, then turns the short way to the killer and holds', () => {
  const start = { yaw: 3, pitch: .05 }, killer = { yaw: -3, pitch: .1 };
  const fallen = liveDeathCamPose(.5, start, killer);
  assert.ok(Math.abs(fallen.drop - .62) < 1e-9 && fallen.roll > .3);
  const turned = liveDeathCamPose(1.2, start, killer);
  assert.ok(Math.abs(Math.atan2(Math.sin(turned.yaw - killer.yaw), Math.cos(turned.yaw - killer.yaw))) < 1e-9, 'faces the killer');
  assert.ok(turned.yaw > 3, 'turned through pi, the short way');
  assert.ok(Math.abs(turned.pitch - killer.pitch) < 1e-9);
  assert.equal(liveDeathCamPose(.1, start).yaw, start.yaw, 'no killer: no turn');
  assert.ok(LIVE_DEATH_CAM_SECONDS >= 1.2, 'the death cam lasts long enough to finish the turn');
});

test('10. AUTO shows kills from both sides, holds death cams, and keeps third person to quiet spells', () => {
  const t = { live: 0, third: 0, flips: 0, byKiller: 0, byVictim: 0, deathCams: 0 };
  for (const seed of [11, 22]) {
    const sim = seededMatch(seed, 'cam'), frames = [];
    for (let i = 0; i < 9000 && sim.phase !== 'finished'; i++) { sim.step(); sim.drainAudioCues(); if (i % 2 === 0) frames.push(sim.snapshot()); }
    const state = createDirectorState();
    let lastMode, lastDeath = false;
    for (let i = 0; i < frames.length; i++) {
      // A 1 s look-ahead buffer, as the broadcast always passes.
      const s = frames[i], d = evaluateBroadcastDirector(s, state, 'director', '', frames[Math.min(frames.length - 1, i + 15)]);
      const death = !!d.deathCam;
      if (death) {
        const f = s.players.find(p => p.id === d.followedId);
        assert.ok(f.hp <= 0 && d.effectiveMode === 'first', 'a death cam is the dead player, in first person');
        assert.ok(s.time - d.deathCam.diedAt < LIVE_DEATH_CAM_SECONDS + 1e-9);
      }
      if (s.phase === 'live') {
        if (death && !lastDeath) t.deathCams++;
        if (lastMode && d.effectiveMode !== lastMode && ['first', 'third'].includes(d.effectiveMode) && ['first', 'third'].includes(lastMode)) t.flips++;
        t.live++; if (d.effectiveMode === 'third') t.third++;
        for (const e of s.events) if (e.kind === 'kill' && Math.abs(e.time - s.time) < 1 / 30) {
          if (e.actorId === d.followedId) t.byKiller++; else if (e.targetId === d.followedId) t.byVictim++;
        }
      }
      lastMode = d.effectiveMode; lastDeath = death;
    }
  }
  const minutes = t.live / 15 / 60, third = t.third / t.live;
  assert.ok(t.byVictim > 0 && t.deathCams > 0, `kills from the victim: ${t.byVictim}, death cams: ${t.deathCams}`);
  assert.ok(t.byKiller > t.byVictim, `most kills still from the shooter (${t.byKiller} vs ${t.byVictim})`);
  // Before: 27% third person and 13.9 first/third flips a minute.
  assert.ok(third > .04 && third < .22, `third person ${(100 * third).toFixed(1)}%`);
  assert.ok(t.flips / minutes < 9, `${(t.flips / minutes).toFixed(1)} view flips a minute`);
});

test('a kick tilts only its own frame: the views after it are level, whichever way they face', () => {
  // The owner saw every view rolled, third person and round breaks too, after a headshot or death cam: Babylon had
  // copied the whole camera tilt into upVector when rotation.z changed, and kept it.
  const engine = new NullEngine(), scene = new Scene(engine);
  const camera = new FreeCamera('test-camera', new Vector3(0, 1.6, 0), scene), scratch = new Matrix();
  const frame = (yaw, pitch, roll) => {
    camera.setTarget(new Vector3(Math.sin(yaw) * Math.cos(pitch) * 20, 1.6 + Math.sin(pitch) * 20, Math.cos(yaw) * Math.cos(pitch) * 20));
    setLiveViewRoll(camera, roll, scratch);
    const toWorld = camera.getViewMatrix(true).clone().invert();
    return { right: Vector3.TransformNormal(Vector3.Right(), toWorld), forward: Vector3.TransformNormal(Vector3.Forward(), toWorld) };
  };
  const kicked = frame(.4, .3, .3);
  assert.ok(Math.abs(kicked.right.y) > .2, `the kick rolls its frame (right.y ${kicked.right.y.toFixed(3)})`);
  // Looking down (as in the owner's screenshot), then turning: both must be level and still face where they aim.
  for (const [yaw, pitch] of [[1.9, -.6], [-2.4, .2], [.1, -1.1]]) {
    const view = frame(yaw, pitch, 0);
    assert.ok(Math.abs(view.right.y) < 1e-6, `level after the kick at yaw ${yaw}, pitch ${pitch} (right.y ${view.right.y.toFixed(4)})`);
    assert.ok(Math.abs(Math.asin(view.forward.y) - pitch) < 1e-4, 'the view still aims where it was targeted');
  }
  engine.dispose();
});

test('a crouch-jump that carries the body over the edge of a low solid lands on it, never inside it', () => {
  // A learning match aborted on a player inside a street table: crouching late in a jump let him slide over its edge
  // (the climb allowance), and the landing then dropped him to the floor inside it.
  const sim = seededMatch(5, 'landing'), p = sim.actors[0];
  const tables = fontessa.definition.movementSolids.filter(w => w.id.startsWith('restaurant-outside-table-'));
  assert.ok(tables.length >= 2, 'the street tables are movement solids');
  const inside = () => fontessa.actorSolids(p, p.jumpY, p.crouch ? 1.3 : 1.72).filter(w => segmentHitsWall(p, p, w, LIVE_ACTOR_RADIUS - .001));
  let landings = 0, onTop = 0;
  for (const table of tables) for (const side of [-1, 1]) for (const speed of [.6, 1, 1.4]) for (const startY of [.3, .45, .6, .75]) {
    const cx = (table.minX + table.maxX) / 2, half = (table.maxX - table.minX) / 2;
    Object.assign(p, { hp: 100, level: undefined, x: cx - side * (half + LIVE_ACTOR_RADIUS + .05), z: (table.minZ + table.maxZ) / 2, jump: true, jumpY: startY, jumpVy: 0,
      crouch: true, airCrouchTuck: true, vx: side * speed, vz: 0, airLaunchVx: side * speed, airLaunchVz: 0, vaultDrop: undefined, path: [], channel: 0 });
    for (let tick = 0; tick < 90 && p.jump; tick++) {
      sim.advanceElevation(p, LIVE_FPS_STEP);
      sim.applyMotion(p, { x: side * speed, z: 0 }, LIVE_FPS_STEP, 'crouch');
    }
    assert.equal(p.jump, false, 'the jump ends');
    landings++;
    if (p.jumpY > table.height - .02) onTop++;
    assert.deepEqual(inside().map(w => w.id), [], `landed clear of every solid (start y ${startY}, ${speed} m/s; feet ${p.jumpY.toFixed(2)}, x ${p.x.toFixed(3)})`);
  }
  assert.ok(onTop > 0, `the approaches reach the climb case, landing on the table (${onTop}/${landings})`);
});
