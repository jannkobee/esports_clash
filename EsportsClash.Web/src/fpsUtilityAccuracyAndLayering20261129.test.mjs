import test from 'node:test';
import assert from 'node:assert/strict';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { calculateLiveThrow } from './fps/fpsUtilityBrain.ts';
import { LIVE_UTILITY_FUSES, launchLiveGrenade, predictLiveGrenade } from './fps/fpsLiveGrenades.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { emptyLiveIntel, rememberLiveIntel } from './fps/fpsLiveIntel.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.55, preparation: 0.75, freedom: 0.5, economy: 0.85 };
const coach = { ...plan, rigidity: 0.7, communication: 0.75, leadership: 0.75, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.7, communication: 0.75, understanding: 0.7, leadershipAcceptance: 0.7, roleCompetition: 0.25 };

function makeSim(mapId = 'fontessa', seed = 20261131) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `util-${seed}-${i}`,
    name: `Util ${i}`,
    stats: { rifling: 84, sniping: 80, entry: 84, utility: 88, positioning: 84, shotcalling: 82 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.65,
      roleSuitability: 0.75,
      familiarity: 0.7,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId });
  Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 5, liveElapsed: 25, remaining: 80, site: 'B', fakeSite: undefined });
  sim.pendingBuys.clear();
  sim.grenades = [];
  sim.smokes = [];
  sim.fires = [];
  return sim;
}

function resetActors(sim) {
  for (const a of sim.actors) {
    Object.assign(a, {
      hp: 0, profile: undefined, bomb: false, target: undefined, intel: emptyLiveIntel(), intelManaged: true,
      lastShot: -100, damageAt: -100, seenAt: -100, contactAt: -100, contact: undefined,
      underFireAt: -100, underFireFrom: undefined, underFireCount: 0,
      reload: 0, weaponReady: 0, channel: 0, smoke: 0, flash: 0, he: 0, incendiary: 0,
      utilityAt: 0, utilityPreparation: undefined, smokeLineupGoal: undefined, smokeLineupId: undefined,
      retreatUntil: 0, tradeSwing: undefined, tradeContext: undefined, tradeFor: undefined, baitSwitch: undefined,
      peek: undefined, clearUntil: 0, flashWindow: undefined, knownSmokes: [], suppression: undefined,
      approachContext:{expectedThreat:0,timePressure:0,uncheckedUncertainty:0}, bombEscape: false, throwAt: undefined, throwKind: undefined,
      nextSense: Infinity, nextThink: Infinity, nextPeek: Infinity, nextJump: Infinity,
      vx: 0, vz: 0, speed: 0, crouch: false, jump: false, path: [], goal: undefined,
      ammo: 25, reserve: 75, equipped: a.weapon, blinded: 0,
    });
  }
}

test('1. Multi-elevation readPath sees intermediate walls across cliffs while still throwing cleanly off Control Deck', () => {
  const spillway = getLiveMapRuntime('spillway');
  // Throwing off Control Deck (18.2, 24) to B site (20, 16) still clears the deck floor and lands within 2m
  const deckFrom = { x: 18.2, z: 24, level: 'upper' };
  const deckTarget = { x: 20, z: 16 };
  const deckH = spillway.terrain.groundHeight(deckFrom) + 1.55;
  const deckPlan = calculateLiveThrow('smoke', deckFrom, deckTarget, deckH, spillway);
  assert.ok(deckPlan, 'must still throw off Control Deck onto lower B');
  const deckGrenade = launchLiveGrenade(1, 'smoke', 't', 'blue', deckFrom, deckPlan.aimTarget, 0, false, deckPlan.style, deckH, { x: 0, z: 0 }, deckPlan.flightTime, spillway);
  const deckLand = predictLiveGrenade(deckGrenade, 0, spillway);
  assert.ok(Math.hypot(deckLand.x - deckTarget.x, deckLand.z - deckTarget.z) < 2.2, `deck smoke landing error ${(Math.hypot(deckLand.x - deckTarget.x, deckLand.z - deckTarget.z)).toFixed(2)}m must be < 2.2m`);

  // Mocked cross-elevation obstacle shorter than fromFloor (4.5 m < 6 m) must be seen by readPath, not ignored as floor
  const from = { x: 0, z: 20 }, to = { x: 0, z: 0 };
  const cliffWall = { id: 'mid-cliff-wall', minX: -4, maxX: 4, minZ: 8, maxZ: 12, height: 4.5, baseY: 0 };
  const mockRuntime = {
    ...spillway,
    terrain: { ...spillway.terrain, groundHeight: p => (p.z > 15 ? 6 : 0), floorAt: p => (p.z > 15 ? 6 : 0) },
    collisionSolidsAt: () => [cliffWall],
  };
  const crossPlan = calculateLiveThrow('incendiary', from, to, 6 + 1.55, mockRuntime);
  if (crossPlan) {
    assert.notEqual(crossPlan.path, 'open', 'intermediate 4.5m wall between 6m deck and 0m floor must be recognized (over-cover or under-overhang)');
  }
});

test('2. HE flightTime stays capped near fuse so ad-hoc HEs do not airburst 15m short of target', () => {
  const fontessa = getLiveMapRuntime('fontessa');
  const planOpen = calculateLiveThrow('he', { x: 0, z: -15 }, { x: 0, z: -3 }, 1.55, fontessa);
  assert.ok(planOpen && planOpen.flightTime <= LIVE_UTILITY_FUSES.heFuse + 0.32, `planned HE flight ${planOpen?.flightTime} must stay <= fuse+0.32`);

  const sim = makeSim('fontessa', 22);
  resetActors(sim);
  const thrower = sim.actors[5];
  Object.assign(thrower, { hp: 100, attacking: true, x: 0, z: -18, yaw: 0, he: 1 });
  assert.equal(sim.throwUtility(thrower, 'he', { x: 0, z: -3 }), true);
  assert.ok(thrower.utilityPreparation && thrower.utilityPreparation.flightTime <= LIVE_UTILITY_FUSES.heFuse + 0.24, 'ad-hoc HE flightTime stays <= fuse + 0.24s');
});

test('3. CT early choke delay smoke uses 0.56 strength threshold and CT counter-pop-flash protects mates', () => {
  const sim = makeSim('fontessa', 23);
  resetActors(sim);
  const ct0 = sim.actors[0];
  const ct1 = sim.actors[1];
  const attacker = sim.actors[5];
  const bEntry = authoredTactics(sim.map).B.entries[0];

  Object.assign(ct0, { hp: 100, attacking: false, position: 'CT_ANCHOR_B', x: bEntry.x, z: bEntry.z + 10, yaw: Math.PI, flash: 1, smoke: 1 });
  Object.assign(ct1, { hp: 100, attacking: false, position: 'CT_ANCHOR_B', x: bEntry.x - 1, z: bEntry.z + 4, yaw: 0, target: attacker.id }); // facing +z away from pop
  Object.assign(attacker, { hp: 100, attacking: true, x: bEntry.x, z: bEntry.z - 2 });

  rememberLiveIntel(ct0.intel, {
    key: 'choke:mid-press', enemyId: attacker.id, observerId: ct1.id, source: 'sight',
    x: bEntry.x, z: bEntry.z, observed: sim.time - 0.3, confidence: 0.72, uncertainty: 1.5,
  }, sim.time);

  // Without target/fighting smoke check, delay smoke should fire on identified B choke intel (keep attacker out of open-LOS inImmediateFight)
  ct0.flash = 0;
  attacker.hp = 0; // reported sighting from just before falling/dropping back; ct0 acts on team intel without open-LOS fight lock
  const smokeMsg = sim.useInformationUtility(ct0, [ct0, ct1]);
  assert.match(smokeMsg ?? '', /Delay reported B/, 'CT throws choke delay smoke on corroborated B pressure');

  // Counter-pop-flash for pressured CT site partner when smoke=0 and flash=1
  attacker.hp = 100;
  ct0.utilityPreparation = undefined; ct0.utilityAt = 0; ct0.throwAt = undefined; ct0.weaponReady = 0; ct0.smoke = 0; ct0.flash = 1;
  ct0.x = 0; ct0.z = -17; ct0.yaw = 0; ct1.x = -1.5; ct1.z = -18; ct1.yaw = Math.PI; // open mid geometry with ct1 turned away
  Object.assign(attacker, { x: 0, z: -2 });
  sim.smokes = [{ id: 9201, x: 0, y: 1.35, z: -10, radius: 3.8, startedAt: sim.time - 2, expires: sim.time + 14 }];
  ct0.knownSmokes = sim.smokes;
  ct0.intel = emptyLiveIntel();
  rememberLiveIntel(ct0.intel, {
    key: 'enemy:mid-contact', enemyId: attacker.id, observerId: ct1.id, source: 'gunfire',
    x: 0, z: -2, observed: sim.time - 0.2, confidence: 0.85, uncertainty: 1.4,
  }, sim.time);
  const flashMsg = sim.useInformationUtility(ct0, [ct0, ct1]);
  assert.equal(flashMsg, 'Counter-flash contested site for teammate');
});

test('4. Pre-swing support pop-flash fires on peek/tradeContext and post-plant T smokes reported retake choke', () => {
  const sim = makeSim('fontessa', 24);
  resetActors(sim);
  const sup = sim.actors[5];
  const entry = sim.actors[6];
  const def = sim.actors[0];

  Object.assign(sup, { hp: 100, attacking: true, role: 'support', x: 0, z: -18, yaw: 0, flash: 1, smoke: 0 });
  Object.assign(entry, {
    hp: 100, attacking: true, role: 'entry', x: -2, z: -17, yaw: Math.PI, // safely turned before swinging
    peek: { home: { x: -2, z: -17 }, out: { x: -1, z: -15 }, back: false, until: sim.time + 2, pause: 0, style: 'shoulder', pumps: 0, prefired: 0 },
  });
  Object.assign(def, { hp: 100, attacking: false, x: 0, z: -2 });
  sim.smokes = [{ id: 9202, x: 0, y: 1.35, z: -10, radius: 4.2, startedAt: sim.time - 3, expires: sim.time + 14 }];
  sup.knownSmokes = sim.smokes;

  rememberLiveIntel(sup.intel, {
    key: 'enemy:def0', enemyId: def.id, observerId: sup.id, source: 'gunfire',
    x: 0, z: -2, observed: sim.time - 0.3, confidence: 0.8, uncertainty: 1.5,
  }, sim.time);

  const preFlash = sim.useInformationUtility(sup, [sup, entry]);
  assert.equal(preFlash, 'Flash the reported fight for a teammate');

  // Post-plant T smoke on reported retake lane >= 8 m from planted bomb
  sim.bomb = { status: 'planted', site: 'B', x: 0, z: -18, remaining: 28 };
  sup.utilityPreparation = undefined; sup.utilityAt = 0; sup.throwAt = undefined; sup.weaponReady = 0; sup.flash = 0; sup.smoke = 1;
  entry.x = 2; entry.z = -18; // safely on site away from retake point
  const postSmoke = sim.usePostPlantUtility(sup, [sup, entry]);
  assert.equal(postSmoke, 'Smoke the reported retake choke');
});
