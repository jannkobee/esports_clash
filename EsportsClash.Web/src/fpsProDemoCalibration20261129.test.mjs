import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { emptyLiveIntel, rememberLiveIntel } from './fps/fpsLiveIntel.ts';
import { startLiveManualAim, stepLiveManualAim } from './fps/fpsLiveGunplay.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.55, preparation: 0.75, freedom: 0.5, economy: 0.85 };
const coach = { ...plan, rigidity: 0.7, communication: 0.75, leadership: 0.75, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.7, communication: 0.75, understanding: 0.7, leadershipAcceptance: 0.7, roleCompetition: 0.25 };

function makeSim(mapId = 'fontessa', seed = 20261130) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `pro-${seed}-${i}`,
    name: `Pro ${i}`,
    stats: { rifling: 86, sniping: 82, entry: 86, utility: 85, positioning: 84, shotcalling: 82 },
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
      peek: undefined, clearUntil: 0, flashWindow: undefined, knownSmokes: [], suppression: undefined,
      nextSense: Infinity, nextThink: Infinity, nextPeek: Infinity, nextJump: Infinity,
      nextShot: 0, burst: 0, shotCommitUntil: 0,
      vx: 0, vz: 0, speed: 0, crouch: false, jump: false, path: [], goal: undefined,
      ammo: 25, reserve: 75, equipped: a.weapon, blinded: 0,
    });
  }
}

test('Track 1: nearby attacker without explicit tradeFor wakes for refrag on ally hit, and paired trader sprints to close >5m gaps', () => {
  const sim = makeSim('fontessa', 11);
  resetActors(sim);
  const shooter = sim.actors[0];
  const victim = sim.actors[5];
  const nearbyMate = sim.actors[6];

  // Open mid sightline on Fontessa: (0, -15) looking toward (0, -3)
  Object.assign(shooter, { hp: 100, attacking: false, weapon: 'm4a1_s', equipped: 'm4a1_s', x: 0, z: -3, yaw: Math.PI });
  Object.assign(victim, { hp: 100, armor: 100, attacking: true, weapon: 'ak47', equipped: 'ak47', x: 0, z: -15, yaw: 0 });
  // Nearby teammate within 12 m without explicit tradeFor link
  Object.assign(nearbyMate, {
    hp: 100, armor: 100, attacking: true, weapon: 'ak47', equipped: 'ak47', ammo: 25,
    x: -2.5, z: -17.5, yaw: 0, tradeFor: undefined,
  });

  sim.damage(shooter, victim, 50, false, 'm4a1_s', false);
  assert.ok(nearbyMate.tradeContext, 'nearby unlinked attacker within 12 m must receive live-duel tradeContext on heavy hit');
  assert.equal(nearbyMate.tradeContext.victim, victim.id);

  // Paired trader > 5.0 m behind advancing entry sprints instead of creeping
  const entry = sim.actors[7];
  const bMain = sim.map.definition.tactical.B.entries[0];
  Object.assign(entry, { hp: 100, attacking: true, speed: 4.0, x: bMain.x, z: bMain.z - 2 });
  Object.assign(nearbyMate, { tradeFor: entry.id, x: bMain.x, z: bMain.z - 7.8 });
  const creep = sim.shouldCreep(nearbyMate, bMain, 3, true, false, false, false, false, false, false);
  assert.equal(creep, false, 'paired trader > 5.0 m behind moving entry should sprint to preserve pro refrag timing');
});

test('Track 1b: tryInformationFire shoots 3-round smoke bursts with shorter 0.38s pause on fresh gunfire intel', () => {
  const sim = makeSim('fontessa', 12);
  resetActors(sim);
  const attacker = sim.actors[5];
  const enemy = sim.actors[0];
  Object.assign(attacker, {
    hp: 100, attacking: true, weapon: 'ak47', equipped: 'ak47', ammo: 30,
    x: 0, z: -16, yaw: 0, stillSince: sim.time - 2,
    tendencies: { ...attacker.tendencies, smokeSpam: 20 },
  });
  Object.assign(enemy, { hp: 500, attacking: false, x: 2, z: -4 });
  const smoke = { id: 9101, x: 0, y: 0, z: -10, radius: 3.8, startedAt: sim.time - 3, expires: sim.time + 14 };
  attacker.knownSmokes = [smoke];
  rememberLiveIntel(attacker.intel, {
    key: 'enemy:smoke-fire',
    enemyId: enemy.id,
    observerId: attacker.id,
    source: 'gunfire',
    x: 0,
    z: -4,
    observed: sim.time - 0.3,
    confidence: 0.72,
    uncertainty: 1.8,
  }, sim.time);

  // Fire 3 rapid shots through smoke
  let shotsFired = 0;
  for (let t = 0; t < 20 && shotsFired < 3; t++) {
    sim.time += 0.1;
    if (sim.tryInformationFire(attacker)) shotsFired++;
  }
  assert.equal(shotsFired, 3, 'rifle should fire 3 rounds per smoke-spam burst');
  assert.ok(attacker.suppression, 'suppression tracking must be active');
  assert.ok(Math.abs((attacker.suppression.nextBurstAt - sim.time) - 0.38) < 0.08, `pause after 3rd burst shot should be ~0.38s (got ${(attacker.suppression.nextBurstAt - sim.time).toFixed(2)})`);
});

test('Track 2: faster personal utility cooldown (3.6s live / 2.4s post-plant) and lawful mid-round contact HE vs blind rejection', () => {
  const sim = makeSim('fontessa', 13);
  resetActors(sim);
  const caller = sim.actors[5];
  const entry = sim.actors[6];
  const defender = sim.actors[0];

  // Open mid lane: caller at (0, -19), defender visible at (0, -2) => 17 m (> 15.5 m cover HE branch)
  Object.assign(caller, {
    hp: 100, attacking: true, x: 0, z: -19, yaw: 0,
    he: 1, incendiary: 1, flash: 0, smoke: 0, retreatUntil: 0,
  });
  Object.assign(entry, { hp: 100, attacking: true, x: -2, z: -19, yaw: 0 });
  Object.assign(defender, { hp: 100, attacking: false, x: 0, z: -2 });

  // Blind/stale intel must NOT trigger mid-round contact HE
  rememberLiveIntel(caller.intel, {
    key: 'old-noise', observerId: caller.id, source: 'footstep',
    x: defender.x, z: defender.z, observed: sim.time - 4.0, confidence: 0.4, uncertainty: 4.5,
  }, sim.time);
  const blindReason = sim.useInformationUtility(caller, [caller, entry]);
  assert.equal(caller.utilityPreparation, undefined, `stale imprecise intel must not throw blind HE (got ${blindReason})`);

  // Unconcealed open-sightline contact must NOT pull a grenade pin right in enemy LOS
  caller.intel = emptyLiveIntel();
  rememberLiveIntel(caller.intel, {
    key: `enemy:${defender.id}`, enemyId: defender.id, observerId: caller.id, source: 'sight',
    x: defender.x, z: defender.z, observed: sim.time - 0.2, confidence: 0.92, uncertainty: 0.8,
  }, sim.time);
  const openSightReason = sim.useInformationUtility(caller, [caller, entry]);
  assert.equal(caller.utilityPreparation, undefined, `unconcealed open-LOS contact must not pull pin (got ${openSightReason})`);

  // Fresh high-certainty sight contact at 17 m (behind smoke occlusion) triggers lawful HE follow-up
  sim.smokes = [{ id: 9102, x: 0, y: 0, z: -10, radius: 3.8, startedAt: sim.time - 2, expires: sim.time + 14 }];
  caller.knownSmokes = sim.smokes;
  const heReason = sim.useInformationUtility(caller, [caller, entry]);
  assert.equal(heReason, 'HE confirmed mid-round contact');
  assert.ok(caller.utilityPreparation && caller.utilityPreparation.kind === 'he');

  // Verify live cooldown is 4.5s on release
  sim.time = caller.utilityPreparation.readyAt;
  sim.releaseUtilityPreparation(caller);
  assert.ok(Math.abs((caller.utilityAt - sim.time) - 4.5) < 0.05, `live cooldown should be 4.5s (got ${caller.utilityAt - sim.time})`);

  // Post-plant cooldown is 2.4s (wait 4.6s for prior 4.5s live cooldown to expire)
  sim.bomb = { status: 'planted', site: 'B', x: 0, z: -2, remaining: 25 };
  sim.time += 4.6;
  caller.incendiary = 1;
  caller.weaponReady = 0;
  caller.equipped = caller.weapon;
  sim.throwUtility(caller, 'incendiary', { x: defender.x, z: defender.z });
  assert.ok(caller.utilityPreparation);
  sim.time = caller.utilityPreparation.readyAt;
  sim.releaseUtilityPreparation(caller);
  assert.ok(Math.abs((caller.utilityAt - sim.time) - 2.4) < 0.05, `post-plant cooldown should be 2.4s (got ${caller.utilityAt - sim.time})`);
});

test('Track 3: pro rifle burst cadence (3-round mid / 2-round long / 5-11 sustain) and calmer vertical aim pitch noise', () => {
  const sim = makeSim('fontessa', 14);
  resetActors(sim);
  const shooter = sim.actors[5];
  const target = sim.actors[0];
  Object.assign(shooter, {
    hp: 100, attacking: true, weapon: 'ak47', equipped: 'ak47', ammo: 30,
    x: -24, z: -26, stillSince: sim.time - 2,
    tendencies: { ...shooter.tendencies, burstPreference: 0.95, sprayCommitment: 0.05 },
  });
  Object.assign(target, { hp: 100, attacking: false, x: -24, z: -2 }); // 24 m mid-range (burstPreference => burst cadence)

  // 2 shots should keep burst alive (burst === 2), 3rd shot resets burst with ~0.19s delay
  sim.fire(shooter, target);
  assert.equal(shooter.burst, 1);
  sim.time = shooter.nextShot + 0.001;
  sim.fire(shooter, target);
  assert.equal(shooter.burst, 2, 'mid-range burst (24 m) should hold for a 3rd bullet before resetting');
  sim.time = shooter.nextShot + 0.001;
  sim.fire(shooter, target);
  assert.equal(shooter.burst, 0, '3rd mid-range burst shot must reset burst counter');

  // Verify smooth convergence of micro-adjustment vertical error with balanced RNG
  let state = 1234567;
  const rng = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.min(0.999, Math.max(0.001, state / 4294967296));
  };
  const aim = startLiveManualAim('t', 0.04, 0.04, 0, 0, 0, 0);
  const skills = { precision: 0.85, flick: 0.85, tracking: 0.85, reactions: 0.85, composure: 0.85 };
  let last = stepLiveManualAim(aim, 0, 0, skills, 1 / 30, 0, rng);
  for (let i = 2; i <= 20; i++) {
    last = stepLiveManualAim(aim, 0, 0, skills, i / 30, 0, rng);
  }
  assert.ok(Math.abs(last.errPitch) < 0.008, `micro-adjustment vertical error must settle cleanly (got ${last.errPitch})`);
});

test('Track 4: map-agnostic safeOpeningKnife works on both Fontessa and Spillway up to 6.8s for non-entry roles', () => {
  for (const mapId of ['fontessa', 'spillway']) {
    const sim = makeSim(mapId, mapId === 'fontessa' ? 15 : 16);
    resetActors(sim);
    const support = sim.actors[5];
    const farSite = sim.map.definition.sites.B;
    const tSpawn = sim.map.definition.spawns.attackers;
    Object.assign(sim, { liveElapsed: 5.5, remaining: 109.5 });
    Object.assign(support, {
      hp: 100, attacking: true, weapon: 'ak47', equipped: 'ak47', role: 'support', roundDuty: 'support',
      x: tSpawn.x, z: tSpawn.z, level: tSpawn.level,
      goal: farSite,
      path: [
        { x: tSpawn.x, z: tSpawn.z + (farSite.z - tSpawn.z) * 0.45, level: tSpawn.level },
        farSite,
      ],
    });
    sim.chooseEquipment(support, undefined);
    assert.equal(support.equipped, 'knife', `${mapId}: support player deep in own half at 5.5s should equip knife for long rotation`);

    // Near enemy intel must still pull primary back out immediately
    rememberLiveIntel(support.intel, {
      key: 'close-contact', observerId: support.id, source: 'sight',
      x: support.x + 8, z: support.z + 8, observed: sim.time, confidence: 0.8, uncertainty: 1,
    }, sim.time);
    support.equipUntil = 0;
    support.weaponReady = 0;
    sim.chooseEquipment(support, undefined);
    assert.equal(support.equipped, 'ak47', `${mapId}: fresh intel must immediately pull rifle out over knife`);
  }
});
