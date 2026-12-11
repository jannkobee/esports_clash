// 2026-12-06: 5-factor smoke grading (S/A/B/C/D/F), utility-brain closed-loop unlearning,
// throwable non-self-blocking smoke staging & deep CT-sightline targeting across maps,
// continuous smoke-synchronized entry waiting, and LiveSnapshot smoke grade emission.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyFpsUtilityThrow,
  fpsSmokeGradeFromScore,
  gradeFpsSmokeOutcome,
  judgeFpsUtilityOutcome,
} from './fps/fpsUtilityPurpose.ts';
import {
  canStageSmokeThrow,
  liveSmokeRequest,
  planLiveSmokes,
} from './fps/fpsSmokePlanner.ts';
import {
  calculateLiveThrow,
  createFpsUtilityBrain,
  fpsUtilitySpot,
  fpsUtilitySpotKey,
  learnFpsThrowOutcome,
} from './fps/fpsUtilityBrain.ts';
import { evaluateEntryWaitTradeoff } from './fps/fpsLiveSidePriorities.ts';
import { canReachLiveOpeningLineup } from './fps/fpsLiveLineupDecisions.ts';
import { LIVE_WEAPONS } from './fps/fpsLiveWeapons.ts';
import { FONTESSA_MAP_RUNTIME, getFontessaExhibitionRuntime, distance } from './fps/fpsLiveMap.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

test('1. 5-factor smoke grading rewards deep sightline cuts and penalizes self-blocks, exposure and wrong floors', () => {
  const execIntent = classifyFpsUtilityThrow({
    kind: 'smoke', attacking: true, phase: 'execute', plannedSmoke: 'execute',
    enemyAtTarget: true, sniperAtTarget: false, lowHpEnemyAtTarget: false,
    teammateEngaging: true, retreating: false, fireAtTarget: false,
    enemySmokeAtTarget: false, bombNearTarget: false, opponentOnObjective: false, ownTeamOnObjective: false,
  });

  const cleanDeep = gradeFpsSmokeOutcome(execIntent, {
    landingError: 0.9, onTargetFloor: true, sightlinesCut: 3, sightlinesRelevant: 3,
    selfBlocking: false, ownCorridorClearance: 9.5, exposedEnemiesAtThrow: 0,
    throwerDamaged: false, throwerKilled: false, teammatesProtected: 2, conversionMeasured: true,
  });
  assert.ok(cleanDeep.score >= 88 && cleanDeep.grade === 'S', `clean converted deep smoke should grade S (got ${cleanDeep.grade} ${cleanDeep.score})`);
  assert.equal(judgeFpsUtilityOutcome(execIntent, { landingError: 0.9, smokeGrade: cleanDeep }).achieved, true);

  const selfBlocked = gradeFpsSmokeOutcome(execIntent, {
    landingError: 0.8, onTargetFloor: true, sightlinesCut: 1, sightlinesRelevant: 3,
    selfBlocking: true, ownCorridorClearance: 1.8, exposedEnemiesAtThrow: 0,
    throwerDamaged: false, throwerKilled: false, teammatesProtected: 0, conversionMeasured: true,
  });
  assert.ok(selfBlocked.score < cleanDeep.score - 25, `self-blocking smoke must score far below clean smoke (${selfBlocked.score} vs ${cleanDeep.score})`);
  assert.ok(selfBlocked.score <= 58, `self-blocking smoke capped at <=58 (got ${selfBlocked.score})`);
  assert.equal(judgeFpsUtilityOutcome(execIntent, { landingError: 0.8, smokeGrade: selfBlocked }).achieved, false, 'self-blocking smoke must not be credited as achieved');

  const caughtExposed = gradeFpsSmokeOutcome(execIntent, {
    landingError: 1.4, onTargetFloor: true, sightlinesCut: 2, sightlinesRelevant: 3,
    selfBlocking: false, ownCorridorClearance: 8, exposedEnemiesAtThrow: 2,
    throwerDamaged: true, throwerKilled: true, teammatesProtected: 0, conversionMeasured: true,
  });
  assert.ok(caughtExposed.safety === 0 && caughtExposed.score <= 45, `killed thrower should score <=45 (got ${caughtExposed.score})`);
  assert.ok(['D', 'F'].includes(caughtExposed.grade));

  const wrongFloor = gradeFpsSmokeOutcome(execIntent, {
    landingError: 1.1, onTargetFloor: false, sightlinesCut: 0, sightlinesRelevant: 3,
    selfBlocking: false, ownCorridorClearance: 8, exposedEnemiesAtThrow: 0, conversionMeasured: true,
  });
  assert.ok(wrongFloor.accuracy <= 6 && wrongFloor.score <= 48, `wrong-floor smoke must be penalized (got ${wrongFloor.score})`);

  // Close-purpose smokes (defuse/plant/fire) are intentionally close and exempt from self-blocking penalty.
  const defuseIntent = classifyFpsUtilityThrow({
    kind: 'smoke', attacking: false, phase: 'post-plant',
    enemyAtTarget: false, sniperAtTarget: false, lowHpEnemyAtTarget: false,
    teammateEngaging: false, retreating: false, fireAtTarget: false,
    enemySmokeAtTarget: false, bombNearTarget: true, opponentOnObjective: false, ownTeamOnObjective: true,
  });
  const defuseSmoke = gradeFpsSmokeOutcome(defuseIntent, {
    landingError: 1.0, onTargetFloor: true, sightlinesCut: 1, selfBlocking: true, ownCorridorClearance: 1.2,
    exposedEnemiesAtThrow: 0, coveredObjective: true, conversionMeasured: true,
  });
  assert.equal(defuseSmoke.selfBlocking, false, 'defuse cover smoke must not be flagged as self-blocking');
  assert.ok(defuseSmoke.score >= 80, `defuse cover smoke should score A/S (got ${defuseSmoke.score})`);
  assert.equal(fpsSmokeGradeFromScore(90), 'S');
  assert.equal(fpsSmokeGradeFromScore(30), 'F');
});

test('2. planned smokes across Fontessa, Exhibition and Spillway are physically throwable and Exhibition T A smokes land deep past Garden bridge', () => {
  const runtimes = [
    FONTESSA_MAP_RUNTIME,
    getFontessaExhibitionRuntime(),
    getLiveMapRuntime('spillway'),
  ];
  const purposes = [
    [true, 'opening', 'A'], [true, 'execute', 'A'],
    [true, 'opening', 'B'], [true, 'execute', 'B'],
    [true, 'control', 'Mid'],
    [false, 'opening', 'A'], [false, 'opening', 'B'], [false, 'control', 'Mid'],
  ];
  const brain = createFpsUtilityBrain();
  for (const rt of runtimes) {
    for (const [attacking, purpose, area] of purposes) {
      const plan = planLiveSmokes(rt, liveSmokeRequest(rt, attacking, purpose, area));
      assert.ok(plan.length >= 1, `${rt.id} ${attacking ? 'T' : 'CT'} ${purpose} ${area} must plan >=1 smoke`);
      for (const l of plan) {
        assert.ok(canStageSmokeThrow(rt, l.position, l.target), `${rt.id} ${l.id}: staging spot must pass throw-arc clearance`);
        const yaw = Math.atan2(l.target.x - l.position.x, l.target.z - l.position.z);
        const hand = { level: l.position.level, x: l.position.x + Math.sin(yaw) * 0.2 + Math.cos(yaw) * 0.16, z: l.position.z + Math.cos(yaw) * 0.2 - Math.sin(yaw) * 0.16 };
        const sol = calculateLiveThrow('smoke', hand, l.target, rt.terrain.groundHeight(l.position) + 1.55, rt, brain);
        assert.ok(sol, `${rt.id} ${l.id}: calculateLiveThrow must find a real throw from staging spot (${l.position.x},${l.position.z})`);
      }
    }
  }

  // Fontessa Exhibition T A smokes: deep past T's Garden Bridge / entry mouths, never self-smoking own entries.
  const ex = getFontessaExhibitionRuntime();
  const aEntries = authoredTactics(ex).A.entries;
  for (const purpose of ['opening', 'execute']) {
    const lineups = planLiveSmokes(ex, liveSmokeRequest(ex, true, purpose, 'A'));
    if (purpose === 'execute') assert.ok(lineups.length >= 2, `Exhibition T execute A should plan >=2 non-overlapping smokes (got ${lineups.length})`);
    for (const l of lineups) {
      const minEntryDist = Math.min(...aEntries.map(e => distance(e, l.target)));
      assert.ok(minEntryDist >= 4.0, `Exhibition T ${purpose} A smoke (${l.target.x},${l.target.z}) must not land on T entry mouth (dist=${minEntryDist.toFixed(2)})`);
      assert.ok(l.target.z >= 11, `Exhibition T ${purpose} A smoke must land deep on CT side past Garden bridge (z=${l.target.z.toFixed(2)})`);
    }
  }
});

test('3. evaluateEntryWaitTradeoff continuously synchronizes disciplined entries with incoming site smokes while letting aggressive or low-clock entries push', () => {
  const disciplinedWait = evaluateEntryWaitTradeoff({
    remaining: 75, partnerSeconds: .75, entryWaited: 0,
    synchronizedPeek: 0.78, playDiscipline: 0.82, sacrificialEntry: 0.2,
    executing: true, smokeIncomingSec: 1.5, earlyAggression: 0.28,
  });
  assert.equal(disciplinedWait.shouldWait, true, 'disciplined entry should hold cover briefly while site smoke is 1.5s from blooming');
  assert.equal(disciplinedWait.waitingForSmoke, true);

  const aggressivePush = evaluateEntryWaitTradeoff({
    remaining: 75, partnerSeconds: .75, entryWaited: 0,
    synchronizedPeek: 0.2, playDiscipline: 0.2, sacrificialEntry: 0.9,
    executing: true, smokeIncomingSec: 4.5, earlyAggression: 0.92,
  });
  assert.ok(aggressivePush.waitScore < disciplinedWait.waitScore, 'aggressive/distant-smoke entry must have lower wait drive than disciplined/imminent-smoke entry');
  assert.equal(aggressivePush.shouldWait, false, 'hyper-aggressive sacrificial entry can still dry-swing');

  const lowClockPush = evaluateEntryWaitTradeoff({
    remaining: 15, partnerSeconds: .75, entryWaited: 0,
    synchronizedPeek: 0.78, playDiscipline: 0.82, sacrificialEntry: 0.2,
    executing: true, smokeIncomingSec: 1.5, earlyAggression: 0.28,
  });
  assert.equal(lowClockPush.shouldWait, false, 'urgent low round clock must override smoke wait');

  const waitedLong = evaluateEntryWaitTradeoff({
    remaining: 75, partnerSeconds: .75, entryWaited: 5.0,
    synchronizedPeek: 0.78, playDiscipline: 0.82, sacrificialEntry: 0.2,
    executing: true, smokeIncomingSec: 1.5, earlyAggression: 0.28,
  });
  assert.ok(waitedLong.waitScore < disciplinedWait.waitScore, 'wait drive must decay continuously with entryWaited so entries never stall');
});

test('4. utility brain remembers high-grade smoke spots and unlearns low-grade tactically failed spots', () => {
  const rt = getFontessaExhibitionRuntime();
  const brain = createFpsUtilityBrain();
  const [lineup] = planLiveSmokes(rt, liveSmokeRequest(rt, true, 'opening', 'A'));
  const yaw = Math.atan2(lineup.target.x - lineup.position.x, lineup.target.z - lineup.position.z);
  const hand = { level: lineup.position.level, x: lineup.position.x + Math.sin(yaw) * 0.2 + Math.cos(yaw) * 0.16, z: lineup.position.z + Math.cos(yaw) * 0.2 - Math.sin(yaw) * 0.16 };
  const plan = calculateLiveThrow('smoke', hand, lineup.target, rt.terrain.groundHeight(lineup.position) + 1.55, rt, brain);
  assert.ok(plan);
  const floor = rt.terrain.groundHeight(lineup.target) + 0.09;
  const spotKey = fpsUtilitySpotKey(rt.id, 'smoke', lineup.id, lineup.target);

  // Good smoke gets remembered.
  learnFpsThrowOutcome(brain, {
    key: plan.key, plan, intended: lineup.target,
    landing: { x: lineup.target.x + 0.4, z: lineup.target.z, y: floor, level: lineup.target.level },
    targetFloor: floor, spot: lineup.position, spotKey, tacticalAchieved: true, smokeScore: 86,
  });
  assert.ok(fpsUtilitySpot(brain, spotKey), 'high-grade smoke spot must be remembered');

  // Bad smoke (e.g., exposed/self-blocking tactical failure) decrements & removes the spot.
  learnFpsThrowOutcome(brain, {
    key: plan.key, plan, intended: lineup.target,
    landing: { x: lineup.target.x + 0.4, z: lineup.target.z, y: floor, level: lineup.target.level },
    targetFloor: floor, spot: lineup.position, spotKey, tacticalAchieved: false, smokeScore: 34,
  });
  assert.equal(fpsUtilitySpot(brain, spotKey), undefined, 'tactically failed low-grade smoke must unlearn the remembered spot');
});

test('5. FpsLiveSimulation emits LiveSmokeGradeRecord into snapshot, player impact, and utilityPurposeLog when a smoke blooms', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `sg-${i}`, name: `Op${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 85, positioning: 80, shotcalling: 75 },
  }));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 2026, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), {
    mapId: 'fontessa', exhibitionMap: true,
  });
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 15, liveElapsed: 5, remaining: 110 });
  const thrower = sim.actors.find(a => a.attacking);
  const [lineup] = planLiveSmokes(sim.map, liveSmokeRequest(sim.map, true, 'opening', 'A'));
  // Place a CT defender on A site so the smoke cuts a real sightline.
  const defender = sim.actors.find(a => !a.attacking);
  const hold = authoredTactics(sim.map).A.holds[0];
  Object.assign(defender, { hp: 100, x: hold.x, z: hold.z, level: hold.level, groundY: sim.map.terrain.groundHeight(hold), jumpY: sim.map.terrain.groundHeight(hold), nextSense: Infinity, nextThink: Infinity });
  Object.assign(thrower, {
    hp: 100, smoke: 1, x: lineup.position.x, z: lineup.position.z, level: lineup.position.level,
    groundY: sim.map.terrain.groundHeight(lineup.position), jumpY: sim.map.terrain.groundHeight(lineup.position),
    speed: 0, vx: 0, vz: 0, path: [], goal: lineup.position, utilityAt: 0, reload: 0, weaponReady: 0, channel: 0,
    damageAt: -100, contactAt: -100, target: undefined, utilityPreparation: undefined,
  });
  const ok = sim.throwUtility(thrower, 'smoke', lineup.target, undefined, lineup.id);
  assert.equal(ok, true, 'throwUtility must accept the planned Exhibition A opening smoke');
  for (let tick = 0; tick < 240; tick++) {
    sim.step();
    if ((sim.snapshot().smokeGrades?.length ?? 0) > 0) break;
  }
  const snap = sim.snapshot();
  assert.ok((snap.smokeGrades?.length ?? 0) >= 1, 'snapshot.smokeGrades must contain the bloomed smoke grade');
  const rec = snap.smokeGrades[0];
  assert.equal(rec.actorId, thrower.id);
  assert.ok(['S', 'A', 'B', 'C', 'D', 'F'].includes(rec.grade));
  assert.ok(rec.score >= 0 && rec.score <= 100);
  const snapThrower = snap.players.find(p => p.id === thrower.id);
  assert.ok((snapThrower.impact.smokesGraded ?? 0) >= 1, 'player.impact.smokesGraded must increment');
  assert.equal(snapThrower.impact.smokeGradeSum, rec.score, 'player.impact.smokeGradeSum must match emitted smoke score');
  const logEntry = sim.utilityPurposeLog().find(e => e.grenadeId === rec.id);
  assert.ok(logEntry?.outcome?.smokeGrade, 'utilityPurposeLog must carry smokeGrade breakdown');
});

test('6. dynamic nav-graph opening smokes launch near spawn with finite paths and pass canReachLiveOpeningLineup', () => {
  for (const rt of [FONTESSA_MAP_RUNTIME, getFontessaExhibitionRuntime(), getLiveMapRuntime('spillway')]) {
    const tSpawn = rt.definition.spawns.attackers;
    const ctSpawn = rt.definition.spawns.defenders;
    for (const [attacking, phase, area] of [
      [true, 'opening', 'A'], [true, 'opening', 'B'], [true, 'control', 'Mid'],
      [false, 'opening', 'A'], [false, 'opening', 'B'], [false, 'control', 'Mid'],
    ]) {
      const plan = planLiveSmokes(rt, liveSmokeRequest(rt, attacking, phase, area));
      assert.ok(plan.length >= 1, `${rt.id} ${attacking ? 'T' : 'CT'} ${phase} ${area} must plan >=1 smoke`);
      const spawn = attacking ? tSpawn : ctSpawn;
      for (const l of plan) {
        const travel = rt.pathLength(spawn, l.position);
        assert.ok(Number.isFinite(travel), `${rt.id} ${l.id}: launch spot must have a finite walkable path from spawn`);
        if (rt.id === 'fontessa') {
          assert.equal(
            canReachLiveOpeningLineup(travel, 0.5, 114.5, 0.78, distance(l.position, l.target)),
            true,
            `${rt.id} ${l.id}: opening/control smoke (travel=${travel.toFixed(1)}m, dist=${distance(l.position, l.target).toFixed(1)}m) must be reachable at round start`,
          );
        }
      }
    }
  }
});

test('7. throwing physics aligns bot facing to launch direction and holds it past grenade.releaseAt', () => {
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `face-${i}`, name: `Op${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 82, positioning: 80, shotcalling: 75 },
  }));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 777, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), {
    mapId: 'fontessa', exhibitionMap: true,
  });
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 15, liveElapsed: 5, remaining: 110 });
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity });
  const thrower = sim.actors.find(a => a.attacking);
  const distantEnemy = sim.actors.find(a => !a.attacking);
  const ctSpawn = sim.map.definition.spawns.defenders;
  Object.assign(distantEnemy, { hp: 100, x: ctSpawn.x, z: ctSpawn.z, level: ctSpawn.level, groundY: sim.map.terrain.groundHeight(ctSpawn), jumpY: sim.map.terrain.groundHeight(ctSpawn), nextSense: Infinity, nextThink: Infinity });
  const [lineup] = planLiveSmokes(sim.map, liveSmokeRequest(sim.map, true, 'opening', 'A'));
  const targetYaw = Math.atan2(lineup.target.x - lineup.position.x, lineup.target.z - lineup.position.z);
  // Start the bot facing 180 degrees AWAY from the throw target and with a different route goal behind it.
  Object.assign(thrower, {
    hp: 100, smoke: 1, x: lineup.position.x, z: lineup.position.z, level: lineup.position.level,
    groundY: sim.map.terrain.groundHeight(lineup.position), jumpY: sim.map.terrain.groundHeight(lineup.position),
    yaw: wrap(targetYaw + Math.PI), pitch: 0, speed: 0, vx: 0, vz: 0,
    path: [{ x: lineup.position.x - Math.sin(targetYaw) * 6, z: lineup.position.z - Math.cos(targetYaw) * 6 }],
    goal: { x: lineup.position.x - Math.sin(targetYaw) * 6, z: lineup.position.z - Math.cos(targetYaw) * 6 },
    utilityAt: 0, reload: 0, weaponReady: 0, channel: 0, damageAt: -100, contactAt: -100, target: undefined,
    utilityPreparation: undefined,
  });
  assert.equal(sim.throwUtility(thrower, 'smoke', lineup.target, undefined, lineup.id), true);
  let checkedAtRelease = false;
  for (let tick = 0; tick < 180; tick++) {
    sim.step();
    const g = sim.grenades.find(gr => gr.actorId === thrower.id && gr.kind === 'smoke');
    if (g && sim.time >= g.releaseAt) {
      const gYaw = Math.atan2(g.vx, g.vz);
      const deg = Math.abs(wrap(gYaw - thrower.yaw)) * 180 / Math.PI;
      assert.ok(deg <= 8, `grenade must launch in the direction the bot is facing at releaseAt (mismatch=${deg.toFixed(1)}°)`);
      checkedAtRelease = true;
      break;
    }
  }
  assert.equal(checkedAtRelease, true, 'grenade must reach releaseAt after bot turns to face target');
});

test('8. buffed AK-47 is a 4-shot armored body kill, 1-tap armored headshot at long range, 600 RPM, $2700', () => {
  const ak = LIVE_WEAPONS.ak47;
  assert.equal(ak.cost, 2700);
  assert.equal(ak.interval, 0.1);
  const armoredBody = ak.damage * (ak.armorScale ?? 1);
  assert.ok(armoredBody * 4 >= 100, `AK-47 must kill armored body in 4 shots (4x=${(armoredBody * 4).toFixed(1)})`);
  const longRangeHeadshot = ak.damage * ak.headshotMultiplier * (ak.armorScale ?? 1) * (1 - (ak.rangeLoss ?? 0));
  assert.ok(longRangeHeadshot >= 100, `AK-47 must 1-tap armored head at long range (got ${longRangeHeadshot.toFixed(1)})`);
  assert.ok((armoredBody / ak.interval) > 250, `AK-47 armored body DPS must exceed 250 (got ${(armoredBody / ak.interval).toFixed(1)})`);
});

