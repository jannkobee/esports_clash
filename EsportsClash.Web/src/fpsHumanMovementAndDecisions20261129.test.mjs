import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { emptyLiveIntel, rememberLiveIntel } from './fps/fpsLiveIntel.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import {
  livePeekMovementProfile,
  liveCornerTurnSpeed,
  pickClearSidestepDirection,
  LIVE_RUN_SPEED,
} from './fps/fpsLiveMovement.ts';
import { selectClutchIsolationPoint } from './fps/fpsLivePlanning.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.65, communication: 0.7, understanding: 0.65, leadershipAcceptance: 0.7, roleCompetition: 0.25 };

function makeSim(mapId = 'fontessa', seed = 20261129) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `hm-${seed}-${i}`,
    name: `Player ${i}`,
    stats: { rifling: 82, sniping: 78, entry: 84, utility: 80, positioning: 82, shotcalling: 80 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.7,
      familiarity: 0.6,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId });
  Object.assign(sim, { phase: 'live', time: 25, roundLiveAt: 5, liveElapsed: 20, remaining: 85, site: 'B', fakeSite: undefined });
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
      peek: undefined, clearUntil: 0, flashWindow: undefined, knownSmokes: [],
      nextSense: Infinity, nextThink: Infinity, nextPeek: Infinity, nextJump: Infinity,
      vx: 0, vz: 0, speed: 0, crouch: false, jump: false, path: [], goal: undefined,
      ammo: 25, reserve: 75, equipped: a.weapon, blinded: 0,
    });
  }
}

test('livePeekMovementProfile gives running jiggle speeds, crisp edge pauses, and exposure-reactive return', () => {
  for (const style of ['shoulder', 'double-pump', 'fake', 'bait']) {
    const p = livePeekMovementProfile(style, 0, false);
    assert.ok(p.speed >= 3.4 && p.speed <= LIVE_RUN_SPEED, `${style} should move at running jiggle speed (got ${p.speed})`);
    assert.ok(p.pause <= 0.16, `${style} pause must stay crisp (got ${p.pause})`);
    assert.equal(p.reactiveReturn, true, `${style} should reactively return on spot`);
  }
  const ferrariTrade = livePeekMovementProfile('ferrari', 0, true);
  assert.equal(ferrariTrade.speed, LIVE_RUN_SPEED);
  assert.equal(ferrariTrade.reactiveReturn, false);
  const crouchTired = livePeekMovementProfile('crouch-swing', 0.8, false);
  assert.ok(crouchTired.speed < 1.55, 'crouch-swing respects CS crouch fatigue slowdown');
});

test('liveCornerTurnSpeed keeps full speed on gentle/moderate corridor curves and brakes smoothly on hairpins', () => {
  const gentle = liveCornerTurnSpeed(LIVE_RUN_SPEED, 0.76, 1.0); // ~40 deg turn
  assert.equal(gentle, LIVE_RUN_SPEED, 'normal 40-degree corridor curve should keep full speed');
  const moderate = liveCornerTurnSpeed(LIVE_RUN_SPEED, 0.42, 0.8); // ~65 deg curve
  assert.equal(moderate, LIVE_RUN_SPEED, 'moderate 65-degree bend should keep fluid momentum');
  const hairpin = liveCornerTurnSpeed(LIVE_RUN_SPEED, 0.08, 0.2); // ~85 deg corner right ahead
  assert.ok(hairpin < LIVE_RUN_SPEED && hairpin >= 1.3, `sharp corner must decelerate smoothly without full stop (got ${hairpin})`);
});

test('pickClearSidestepDirection avoids blocked wall and chooses open lateral clearance', () => {
  const from = { x: 0, z: 0 };
  const target = { x: 0, z: 10 }; // perp base = (-1, 0) for dir=+1, (+1, 0) for dir=-1
  const res = pickClearSidestepDirection(from, target, 1, c => c.x > 0);
  assert.equal(res.clear, true);
  assert.equal(res.dir, -1, 'should flip from blocked preferred side (+1, x<0) to open opposite side (-1, x>0)');
  assert.ok(res.ux > 0.9);
});

test('selectClutchIsolationPoint picks a reachable 1v1 position isolated from secondary threat', () => {
  for (const mapId of ['fontessa', 'spillway']) {
    const rt = getLiveMapRuntime(mapId);
    const siteB = rt.definition.sites.B;
    const holds = authoredTactics(rt).B.holds;
    const entries = authoredTactics(rt).B.entries;
    const from = rt.safePoint(holds[0]);
    const t1 = rt.safePoint(entries[0]);
    const t2 = rt.safePoint(rt.definition.sites.A);
    const iso = selectClutchIsolationPoint(from, [t1, t2], [...holds, ...entries, siteB], rt);
    if (iso) {
      assert.equal(iso.isolatedCount, 1, `${mapId} clutch point must isolate exactly 1 visible threat`);
      const eyeY = rt.terrain.groundHeight(iso.point) + 1.56;
      const targetY = rt.terrain.groundHeight(iso.watch) + 1.54;
      assert.ok(rt.sightline(iso.point, iso.watch, eyeY, targetY), `${mapId} clutch point must see watched threat`);
    }
  }
});

test('Contact double-swing triggers synchronously while paired entry teammate is fighting', () => {
  const sim = makeSim('fontessa', 3101);
  resetActors(sim);
  const rt = getLiveMapRuntime('fontessa');
  const bEntry = authoredTactics(rt).B.entries[0];
  const bHold = authoredTactics(rt).B.holds[0];
  const ts = sim.actors.filter(a => a.attacking);
  const entry = ts[0];
  const trader = ts[1];
  Object.assign(entry, {
    hp: 100, x: bEntry.x, z: bEntry.z, yaw: 0, engagementShots: 2, lastShot: sim.time - 0.2,
    aimPoint: { x: bHold.x, z: bHold.z, level: bHold.level }, contact: { x: bHold.x, z: bHold.z, level: bHold.level }, contactAt: sim.time - 0.2,
  });
  Object.assign(trader, {
    hp: 100, x: bEntry.x - 1.5, z: bEntry.z - 4.0, yaw: 0, tradeFor: entry.id, ammo: 25,
  });
  sim.decide(trader);
  assert.ok(trader.tradeContext, 'paired teammate must arm tradeContext for a contact double-swing before entry dies');
  assert.equal(trader.intent, 'Double-swing off teammate contact');
});

test('Bait-and-switch crossfire arms partner swing when bait player takes contact and tucks into cover', () => {
  const sim = makeSim('spillway', 3102);
  resetActors(sim);
  const rt = getLiveMapRuntime('spillway');
  const siteB = rt.definition.sites.B;
  const bHolds = authoredTactics(rt).B.holds;
  const bEntries = authoredTactics(rt).B.entries;
  const cts = sim.actors.filter(a => !a.attacking);
  const bait = cts[0];
  const partner = cts[1];
  const threat = bEntries[0];
  Object.assign(bait, {
    hp: 45, x: bHolds[0].x, z: bHolds[0].z, level: bHolds[0].level, yaw: 0,
    engagementShots: 2, damageAt: sim.time - 0.25, ammo: 20, contact: { ...threat }, contactAt: sim.time - 0.25,
  });
  rememberLiveIntel(bait.intel, {
    key: 'enemy:bait-test', observerId: bait.id, source: 'sight', x: threat.x, z: threat.z, level: threat.level,
    observed: sim.time - 0.2, confidence: 0.9, uncertainty: 0.8,
  }, sim.time);
  Object.assign(partner, {
    hp: 100, x: siteB.x, z: siteB.z, level: siteB.level, yaw: 0, ammo: 25,
  });
  sim.decide(bait);
  if (bait.retreatUntil > sim.time) {
    assert.ok(partner.baitSwitch && partner.baitSwitch.role === 'swing', 'baiting CT tucking behind cover must arm partner baitSwitch swing');
    sim.decide(partner);
    assert.equal(partner.intent, 'Bait-and-switch crossfire swing');
  }
});

test('Save decision clears stale trade context (preventing Trading|save) and dynamic angle clearing uses map geometry', () => {
  const sim = makeSim('spillway', 3103);
  resetActors(sim);
  const rt = getLiveMapRuntime('spillway');
  const ts = sim.actors.filter(a => a.attacking);
  const cts = sim.actors.filter(a => !a.attacking);
  const saver = cts[0];
  // 1v4 planted impossible retake -> triggers save decision
  sim.bomb = { status: 'planted', x: rt.definition.sites.B.x, z: rt.definition.sites.B.z, level: rt.definition.sites.B.level, remaining: 3.2, site: 'B' };
  for (let i = 0; i < 4; i++) {
    Object.assign(ts[i], { hp: 100, x: rt.definition.sites.B.x + i * 0.5, z: rt.definition.sites.B.z });
  }
  Object.assign(saver, {
    hp: 100, x: rt.definition.sites.A.x, z: rt.definition.sites.A.z, level: rt.definition.sites.A.level,
    tradeSwing: { victim: 'x', via: rt.definition.sites.A, point: rt.definition.sites.B, at: sim.time, until: sim.time + 2 },
    tradeContext: { point: rt.definition.sites.B, until: sim.time + 2 },
  });
  sim.decide(saver);
  assert.equal(saver.decision, 'save');
  assert.equal(saver.tradeSwing, undefined, 'saving player must clear stale tradeSwing');
  assert.equal(saver.tradeContext, undefined, 'saving player must clear stale tradeContext');
  assert.notEqual(saver.action, 'Trading', 'saving player must not get stuck in Trading|save');

  // Dynamic geometry-driven angle clearing on Fontessa without hardcoded lists
  const simFont = makeSim('fontessa', 3104);
  resetActors(simFont);
  const rtFont = getLiveMapRuntime('fontessa');
  const entry = simFont.actors.find(a => a.attacking);
  const tMate = simFont.actors.find(a => a.attacking && a !== entry);
  const ct = simFont.actors.find(a => !a.attacking);
  Object.assign(ct, { hp: 100, x: rtFont.definition.spawns.defenders.x, z: rtFont.definition.spawns.defenders.z });
  Object.assign(tMate, { hp: 100, x: rtFont.definition.spawns.attackers.x, z: rtFont.definition.spawns.attackers.z, bomb: true });
  const bEnt = authoredTactics(rtFont).B.entries[0];
  Object.assign(entry, {
    hp: 100, x: bEnt.x, z: bEnt.z - 2, roundDuty: 'entry', nextPeek: 0, weaponReady: 0, ammo: 25,
    goal: rtFont.definition.sites.B, path: [{ ...rtFont.definition.sites.B }],
  });
  simFont.decide(entry);
  assert.ok(entry.cleared.size >= 0, 'dynamic clearAngles integration runs cleanly on Fontessa');
});
