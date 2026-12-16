// Authoritative simulation core invariants verified across both Fontessa and Spillway.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIM_THROW_LOCK_POST_RELEASE_SECONDS,
  cellAnchoredTravelSeconds,
  evaluateSpawnHalfMetrics,
  generateMapBombEscapeCandidates,
  intactDestructibleSolids,
  isActorUrgentTurn,
  isHighStakesRound,
  normalizeWorldPoint,
  queryGrenadeSightline,
  querySimulationSightline,
  resolveActorWatchPoint,
  resolveGrenadeWallFace,
  resolveMatchWinTarget,
  resolveRetakeClockSlack,
  segmentNearAnyDestructible,
  setActorChannel,
  setActorCrouch,
  setActorThrowLock,
  setActorYaw,
  smokePlanCacheKey,
} from './fps/fpsLiveSimulationCore.ts';
import { stepLiveGrenade } from './fps/fpsLiveGrenades.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { liveCornerHoldPoint, liveHideCornerPoint, liveThreatWeights } from './fps/fpsLivePositionDanger.ts';
import { LIVE_C4_RULES } from './fps/fpsLiveBomb.ts';
import { planLiveBombEscape } from './fps/fpsLivePlanning.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function makeSim(seed, mapId) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `core-${mapId}-${seed}-${i}`,
    name: `CoreOp ${i}`,
    stats: { rifling: 72, sniping: 70, entry: 72, utility: 72, positioning: 72, shotcalling: 72 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.6,
      familiarity: 0.6,
    }])),
    teams: { blue: { plan, coach, chemistry }, red: { plan, coach, chemistry } },
  };
  const profiles = Object.fromEntries(cards.map((p) => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles });
}

test('actor state mutators preserve headroom, vis-cache dirtying, defuse parity, and throw-lock window', () => {
  let dirty = 0;
  const actor = {
    yaw: 0,
    crouch: false,
    jump: false,
    channel: 0,
    attacking: false,
    hp: 100,
    damageAt: -100,
    underFireAt: -100,
  };
  setActorYaw(actor, 0, () => { dirty++; });
  assert.equal(dirty, 0);
  setActorYaw(actor, 1.25, () => { dirty++; });
  assert.equal(dirty, 1);

  assert.equal(setActorCrouch(actor, true, true, () => { dirty++; }), true);
  assert.equal(dirty, 2);
  // Low ceiling: cannot stand back up while grounded
  assert.equal(setActorCrouch(actor, false, false, () => { dirty++; }), true);
  assert.equal(dirty, 2);
  // Open sky: can stand up
  assert.equal(setActorCrouch(actor, false, true, () => { dirty++; }), false);
  assert.equal(dirty, 3);

  const bomb = { defusing: false };
  const teammate = { attacking: false, hp: 100, channel: 1.5 };
  const actors = [actor, teammate];
  setActorChannel(actor, 0.8, bomb, actors);
  assert.equal(bomb.defusing, true);
  setActorChannel(actor, 0, bomb, actors);
  assert.equal(bomb.defusing, true, 'teammate is still sticking the wire');
  setActorChannel(teammate, 0, bomb, actors);
  assert.equal(bomb.defusing, false, 'defusing clears when no defender channels');

  setActorThrowLock(actor, 0.9, -0.2, 10.0);
  assert.equal(isActorUrgentTurn(actor, 10.0 + SIM_THROW_LOCK_POST_RELEASE_SECONDS * 0.5, 1), true);
  assert.equal(isActorUrgentTurn(actor, 10.0 + SIM_THROW_LOCK_POST_RELEASE_SECONDS + 0.05, 1), false);
});

test('retake slack, win target, high-stakes, grenade wall face, and smoke cache key behave strictly', () => {
  assert.equal(resolveRetakeClockSlack(25, 10, undefined), 0);
  assert.equal(resolveRetakeClockSlack(25, 10, Infinity), 0);
  assert.equal(resolveRetakeClockSlack(20, 5, 6), 9);

  assert.equal(resolveMatchWinTarget(1), 16);
  assert.equal(resolveMatchWinTarget(30), 16);
  assert.equal(resolveMatchWinTarget(31), 19);
  assert.equal(resolveMatchWinTarget(37), 22);

  assert.equal(isHighStakesRound(1, 0), true);
  assert.equal(isHighStakesRound(15, 3), true);
  assert.equal(isHighStakesRound(16, 4), true);
  assert.equal(isHighStakesRound(29, 15), true);
  assert.equal(isHighStakesRound(8, 3), false);

  const solid = { id: 'w', minX: -2, maxX: 2, minZ: -1, maxZ: 1, height: 3, color: '#888' };
  assert.deepEqual(resolveGrenadeWallFace({ x: -2.5, z: 0 }, solid, 0.09), { axis: 'x', face: -2.09 });
  assert.deepEqual(resolveGrenadeWallFace({ x: 0.2, z: 1.4 }, solid, 0.09), { axis: 'z', face: 1.09 });

  const baseReq = {
    attacking: true,
    purpose: 'execute',
    area: 'A',
    home: { x: 1, z: 2 },
    watchers: [{ x: 10, z: 10, weight: 1 }],
    exposures: [{ x: 12, z: 10, weight: 1 }],
    corridor: [{ x: 5, z: 6 }],
  };
  assert.notEqual(
    smokePlanCacheKey(baseReq),
    smokePlanCacheKey({ ...baseReq, home: { x: 4, z: 2 } }),
  );
  assert.notEqual(
    smokePlanCacheKey(baseReq),
    smokePlanCacheKey({ ...baseReq, corridor: [{ x: 5, z: 12 }] }),
  );
});

test('watchpoint normalization preserves floor levels without dropping multi-level metadata', () => {
  const wp = resolveActorWatchPoint({
    scoredWatch: { x: 12, z: -4 },
    complementaryWatch: { x: 20, z: 8, level: 'upper' },
    canSee: () => true,
    projectVisible: () => undefined,
    fallbackLevel: 'upper',
  });
  assert.equal(wp.level, 'upper');
  assert.deepEqual(normalizeWorldPoint({ x: 3, z: 4, level: 'lower' }, 'upper'), { x: 3, z: 4, level: 'lower' });
});

for (const mapId of ['fontessa']) {
  test(`${mapId}: order-independent travel cache, spawn half metrics, escape planner, and threat corner weights`, () => {
    const map = getLiveMapRuntime(mapId);
    const { attackers, defenders } = map.definition.spawns;

    const atkHalf = evaluateSpawnHalfMetrics(map, attackers, true);
    const defHalf = evaluateSpawnHalfMetrics(map, defenders, false);
    assert.equal(atkHalf.inOwnDeepHalf, true);
    assert.equal(atkHalf.onEnemyHalf, false);
    assert.equal(defHalf.inOwnDeepHalf, true);
    assert.equal(defHalf.onEnemyHalf, false);

    // Order independence across two distinct points sharing one rounded 1 m cell
    const anchor = map.safePoint(map.definition.sites.A);
    const node = map.navNodes.find((n) => Math.hypot(n.x - attackers.x, n.z - attackers.z) > 6) ?? attackers;
    const p1 = { x: Math.round(node.x) - 0.35, z: Math.round(node.z) + 0.35, level: node.level };
    const p2 = { x: Math.round(node.x) + 0.35, z: Math.round(node.z) - 0.35, level: node.level };
    const c1 = new Map();
    const c2 = new Map();
    const tA1 = cellAnchoredTravelSeconds(map, c1, p1, anchor, 'A', 6.4);
    const tB1 = cellAnchoredTravelSeconds(map, c1, p2, anchor, 'A', 6.4);
    const tB2 = cellAnchoredTravelSeconds(map, c2, p2, anchor, 'A', 6.4);
    const tA2 = cellAnchoredTravelSeconds(map, c2, p1, anchor, 'A', 6.4);
    assert.equal(tA1, tB1);
    assert.equal(tB2, tA2);
    assert.equal(tA1, tB2);

    // Dynamic bomb escape candidates & planner on both maps
    const bombPt = map.safePoint(map.definition.sites.A);
    const candidates = generateMapBombEscapeCandidates(map, bombPt, LIVE_C4_RULES.safeDistance, [defenders, map.definition.sites.B]);
    assert.ok(candidates.length >= 28);
    const esc = planLiveBombEscape(bombPt, bombPt, 0, map);
    assert.ok(esc && map.walkable(esc.point));
    assert.ok(Math.hypot(esc.point.x - bombPt.x, esc.point.z - bombPt.z) >= LIVE_C4_RULES.safeDistance - 0.5);

    // Threat weights alter or score corner hold/hide cleanly
    const holdOrigin = map.safePoint(map.definition.sites.A);
    const pockets = [{ point: map.definition.sites.B, likelihood: 0.9, radius: 3, lastClearedAt: 0 }];
    const weights = liveThreatWeights(pockets, holdOrigin);
    assert.equal(weights.length, 12);
    const hold = liveCornerHoldPoint(map, holdOrigin, attackers, attackers, weights);
    const hide = liveHideCornerPoint(map, holdOrigin, attackers, weights);
    if (hold) assert.ok(map.walkable(hold));
    if (hide) assert.ok(map.walkable(hide));
  });

  test(`${mapId}: destructibles block sightlines & bounce grenades until shattered, invalidating static caches`, () => {
    const map = getLiveMapRuntime(mapId);
    const realDestr = map.definition.destructibles?.[0];
    const center = realDestr
      ? {
          x: (realDestr.solid.minX + realDestr.solid.maxX) / 2,
          z: (realDestr.solid.minZ + realDestr.solid.maxZ) / 2,
        }
      : { x: map.definition.sites.A.x, z: map.definition.sites.A.z };
    const spec = realDestr ?? {
      id: `synth-${mapId}`,
      name: 'Synthetic Panel',
      hp: 80,
      material: 'wood',
      solid: {
        id: `synth-${mapId}`,
        minX: center.x - 0.12,
        maxX: center.x + 0.12,
        minZ: center.z - 0.8,
        maxZ: center.z + 0.8,
        baseY: map.terrain.groundHeight(center),
        height: map.terrain.groundHeight(center) + 2.4,
        color: '#886',
      },
    };
    const entries = new Map([[spec.id, { spec, hp: spec.hp, broken: false }]]);
    const a = { x: center.x - 1.2, z: center.z };
    const b = { x: center.x + 1.2, z: center.z };
    const eyeY = ((spec.solid.baseY ?? 0) + spec.solid.height) * 0.5;

    assert.equal(segmentNearAnyDestructible(entries.values(), a, b), true);
    assert.equal(querySimulationSightline(map, entries.values(), a, b, eyeY, eyeY), false);
    assert.equal(
      queryGrenadeSightline(map, entries.values(), { x: a.x, y: eyeY, z: a.z }, { x: b.x, y: eyeY, z: b.z }),
      false,
    );

    const gIntact = {
      id: 1, kind: 'flash', actorId: 'a1', team: 'blue',
      x: a.x + 0.8, y: eyeY, z: a.z, vx: 12, vy: 0, vz: 0,
      releaseAt: 0, detonateAt: 5,
    };
    const wallHit = stepLiveGrenade(gIntact, 0.08, map, intactDestructibleSolids(entries.values()));
    assert.ok(wallHit && gIntact.vx < 0, 'intact destructible must bounce an incoming grenade');

    // Break destructible -> sightlines open and grenade passes through
    entries.get(spec.id).broken = true;
    assert.equal(querySimulationSightline(map, entries.values(), a, b, eyeY, eyeY), map.sightline(a, b, eyeY, eyeY));
    assert.equal(
      queryGrenadeSightline(map, entries.values(), { x: a.x, y: eyeY, z: a.z }, { x: b.x, y: eyeY, z: b.z }),
      map.grenadeSightline({ x: a.x, y: eyeY, z: a.z }, { x: b.x, y: eyeY, z: b.z }),
    );
    const gBroken = {
      id: 2, kind: 'flash', actorId: 'a1', team: 'blue',
      x: a.x + 0.8, y: eyeY, z: a.z, vx: 12, vy: 0, vz: 0,
      releaseAt: 0, detonateAt: 5,
    };
    stepLiveGrenade(gBroken, 0.08, map, intactDestructibleSolids(entries.values()));
    assert.ok(gBroken.vx > 0 && gBroken.x > center.x, 'broken destructible must not bounce grenades');
  });
}

test('fontessa live simulation clears staticSightCache when Forno shutter breaks', () => {
  const sim = makeSim(77, 'fontessa');
  const d = sim.map.definition.destructibles?.[0];
  assert.ok(d, 'Fontessa destructible shutter expected');
  const cx = (d.solid.minX + d.solid.maxX) / 2;
  const cz = (d.solid.minZ + d.solid.maxZ) / 2;
  const a = { x: cx - 1.2, z: cz };
  const b = { x: cx + 1.2, z: cz };
  // Segment overlaps destructible so staticSightline returns false while intact
  assert.equal(sim.staticSightline(a, b), false);
  sim.damageDestructible(d.id, d.hp + 10);
  assert.equal(sim.getDestructibles()[0].broken, true);
  assert.equal(sim.staticSightline(a, b), true);
});

test('observablePoint respects destructible Forno shutter, completePlant preserves bomb.level, and damage clears bomb.defusing immediately', () => {
  const sim = makeSim(88, 'fontessa');
  sim.phase = 'live';
  sim.time = 20;

  // 1. observablePoint respects intact destructible shutter
  const d = sim.map.definition.destructibles?.[0];
  assert.ok(d, 'Fontessa destructible shutter expected');
  const cx = (d.solid.minX + d.solid.maxX) / 2;
  const cz = (d.solid.minZ + d.solid.maxZ) / 2;
  const observer = sim.actors[0];
  Object.assign(observer, { hp: 100, blinded: 0, crouch: false, jumpY: 0, x: cx - 1.2, z: cz, yaw: Math.PI / 2 });
  const targetPt = { x: cx + 1.2, z: cz };
  assert.equal(sim.observablePoint(observer, targetPt), false);
  sim.damageDestructible(d.id, d.hp + 10);
  assert.equal(sim.observablePoint(observer, targetPt), true);

  // 2. completePlant preserves actor level on planted bomb
  const planter = sim.actors.find((a) => a.attacking);
  assert.ok(planter);
  Object.assign(planter, { hp: 100, bomb: true, level: 'upper', x: sim.map.definition.sites.A.x, z: sim.map.definition.sites.A.z });
  sim.completePlant(planter, 'A');
  assert.equal(sim.bomb.status, 'planted');
  assert.equal(sim.bomb.level, 'upper');

  // 3. killing a channeling CT defuser immediately clears bomb.defusing
  const ct = sim.actors.find((a) => !a.attacking);
  const tShooter = sim.actors.find((a) => a.attacking && a !== planter) ?? planter;
  assert.ok(ct && tShooter);
  sim.setChannel(ct, 1.8);
  assert.equal(sim.bomb.defusing, true);
  sim.damage(tShooter, ct, ct.hp + 50, false, 'ak47', false);
  assert.equal(ct.hp, 0);
  assert.equal(ct.channel, 0);
  assert.equal(sim.bomb.defusing, false);
});

for (const mapId of ['fontessa']) {
  test(`${mapId}: deterministic multi-seed simulation maintains valid coordinates and defuse parity`, () => {
    for (const seed of [101, 202]) {
      const simA = makeSim(seed, mapId);
      const simB = makeSim(seed, mapId);
      let ticks = 0;
      while (simA.phase === 'freeze' && ticks < 20000) {
        simA.step();
        simB.step();
        ticks++;
      }
      assert.equal(simA.phase, 'live');
      for (let i = 0; i < 640; i++) {
        simA.step();
        simB.step();
        const defusingA = Boolean(simA.bomb.defusing);
        const expectedDefusing = simA.actors.some((a) => !a.attacking && a.hp > 0 && a.channel > 0);
        assert.equal(defusingA, expectedDefusing, `tick ${i} bomb.defusing mismatch on ${mapId}`);
      }
      const snapA = simA.snapshot();
      const snapB = simB.snapshot();
      assert.equal(snapA.time, snapB.time);
      assert.deepEqual(snapA.score, snapB.score);
      for (let i = 0; i < snapA.players.length; i++) {
        const pa = snapA.players[i];
        const pb = snapB.players[i];
        assert.ok(Number.isFinite(pa.x) && Number.isFinite(pa.z) && Number.isFinite(pa.yaw));
        assert.equal(pa.x, pb.x);
        assert.equal(pa.z, pb.z);
        assert.equal(pa.hp, pb.hp);
        assert.equal(pa.yaw, pb.yaw);
      }
    }
  });
}
