// Isolated CS2 reference-scenario validation harness (Fontessa active map scope).
// Runs controlled isolated fixtures, single-variable counterfactual sweeps, multi-seed diversity/determinism checks,
// and full-match autonomous evaluations without modifying production simulation behavior.
//
// Usage (from EsportsClash.Web):
//   node scripts/validate-reference-scenarios.mjs [--json=OUT_PATH]

import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from '../src/fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from '../src/fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from '../src/fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from '../src/fps/fpsSkillProfile.ts';
import { getLiveMapRuntime } from '../src/fps/fpsLiveMapRegistry.ts';
import { LIVE_BOOST_SPOTS, distance } from '../src/fps/fpsLiveMap.ts';
import { generatedTacticalProfile } from '../src/fps/fpsLiveMapCandidates.ts';
import { prepareLiveMapKnowledge } from '../src/fps/fpsLiveTacticalMind.ts';
import { selectSmartDefenseHold } from '../src/fps/fpsSpatialAwareness.ts';
import { LIVE_WEAPONS } from '../src/fps/fpsLiveWeapons.ts';
import { LIVE_RUN_SPEED } from '../src/fps/fpsLiveMovement.ts';
import { assessLiveIntel, rememberLiveIntel } from '../src/fps/fpsLiveIntel.ts';
import { resolveMatchWinTarget } from '../src/fps/fpsLiveSimulationCore.ts';

const jsonOut = process.argv.find(a => a.startsWith('--json='))?.split('=')[1] ?? '';
const MAP_ID = 'fontessa';

const basePlan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const baseCoach = { ...basePlan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const baseChem = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function makeSim(seed, opts = {}) {
  const personalityOverride = opts.personalityOverride;
  const statBase = opts.statBase ?? 70;
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `ref-${seed}-${i}`,
    name: `Operative ${i}`,
    stats: {
      rifling: statBase,
      sniping: statBase,
      entry: statBase,
      utility: statBase,
      positioning: statBase,
      shotcalling: statBase,
    },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [
      p.id,
      {
        id: p.id,
        assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
        personality: personalityOverride
          ? personalityOverride(i, p.id)
          : FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
        dna: generatePlayerDNA(p.id),
        intensity: 0.6,
        roleSuitability: 0.6,
        familiarity: 0.5,
      },
    ])),
    teams: { blue: { coach: baseCoach, plan: basePlan, chemistry: baseChem }, red: { coach: baseCoach, plan: basePlan, chemistry: baseChem } },
  };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: MAP_ID, skillProfiles: profiles });
}

function advanceToLive(sim, maxSteps = 2000, fullFreeze = false) {
  if (!fullFreeze && sim.phase === 'freeze') sim.remaining = Math.min(sim.remaining, 0.04);
  for (let i = 0; i < maxSteps && sim.phase !== 'live'; i++) {
    sim.step();
    sim.drainAudioCues?.();
  }
  return sim.phase === 'live';
}

function placeAt(sim, actor, point, extra = {}) {
  const safe = sim.map.safePoint(point);
  const floor = sim.map.terrain.groundHeight(safe);
  Object.assign(actor, safe, {
    groundY: floor,
    jumpY: floor,
    jumpVy: 0,
    jump: false,
    vx: 0,
    vz: 0,
    speed: 0,
    path: [],
    goal: undefined,
    tacticalChoice: undefined,
    commitmentEnd: undefined,
    target: undefined,
    contact: undefined,
    peek: undefined,
    channel: 0,
    hp: 100,
    ...extra,
  });
}

function equipRifle(actor, weapon = 'ak47') {
  const spec = LIVE_WEAPONS[weapon];
  actor.weapon = weapon;
  actor.equipped = weapon;
  actor.ammo = spec.magazine;
  actor.reserve = spec.reserve;
  actor.weaponReady = 0;
  actor.armor = 100;
}

function runUntilRoundEnds(sim, round, maxSteps = 2400) {
  const events = [];
  for (let i = 0; i < maxSteps && sim.round === round && sim.phase === 'live'; i++) {
    sim.step();
    sim.drainAudioCues?.();
    events.push(i);
  }
  return events.length;
}

function round1Summary(sim) {
  return {
    winner: sim.roundWinner ?? null,
    reason: sim.roundReason ?? null,
    planted: sim.bomb.status === 'planted' || sim.roundReason === 'Device detonated' || sim.roundReason === 'Device defused',
    liveElapsed: Number(sim.liveElapsed.toFixed(2)),
  };
}

// ============================================================================
// 1. ISOLATED CONTROLLED FIXTURES (Fontessa)
// ============================================================================
function runIsolatedFixtures() {
  const seeds = [101, 102, 103, 104, 105, 106];
  const heavySeeds = [101, 102, 103, 104];
  const map = getLiveMapRuntime(MAP_ID);
  while (!prepareLiveMapKnowledge(map, 5000)) { /* finish static survey */ }
  const profile = generatedTacticalProfile(map);
  const midNode = map.navNodes.find(n => map.intelArea(n) === 'Mid' && Number.isFinite(map.pathLength(map.definition.spawns.attackers, n))) ?? map.definition.spawns.attackers;

  // 1a. clutch_1v3: 1 T (with bomb) vs 3 CTs, 55s left
  const clutch1v3 = { seeds: heavySeeds.length, tWins: 0, ctWins: 0, plants: 0, killsByClutch: 0, saveIntentTicks: 0, distinctReasons: new Set() };
  for (const seed of heavySeeds) {
    const sim = makeSim(seed);
    advanceToLive(sim);
    const ts = sim.actors.filter(a => a.attacking);
    const cts = sim.actors.filter(a => !a.attacking);
    for (let i = 0; i < ts.length; i++) {
      if (i === 0) {
        equipRifle(ts[i], 'ak47');
        ts[i].bomb = true;
        placeAt(sim, ts[i], midNode);
      } else {
        ts[i].hp = 0;
        ts[i].bomb = false;
      }
    }
    for (let i = 0; i < cts.length; i++) {
      if (i < 3) {
        equipRifle(cts[i], 'm4a1_s');
        const spot = i === 0 ? profile.A.holds[0] : i === 1 ? profile.B.holds[0] : map.definition.spawns.defenders;
        placeAt(sim, cts[i], spot);
      } else {
        cts[i].hp = 0;
      }
    }
    sim.remaining = 55;
    sim.bomb = { status: 'carried', carrierId: ts[0].id, x: ts[0].x, z: ts[0].z, level: ts[0].level, remaining: 40 };
    const startCtAlive = 3;
    let plantedSeen = false;
    for (let s = 0; s < 2200 && sim.round === 1 && sim.phase === 'live'; s++) {
      sim.step();
      sim.drainAudioCues?.();
      if (sim.bomb.status === 'planted') plantedSeen = true;
      if (ts[0].decision === 'save') clutch1v3.saveIntentTicks++;
    }
    const ctAliveEnd = cts.filter(c => c.hp > 0).length;
    clutch1v3.killsByClutch += startCtAlive - ctAliveEnd;
    if (plantedSeen) clutch1v3.plants++;
    if (sim.roundWinner === ts[0].team) clutch1v3.tWins++;
    else if (sim.roundWinner) clutch1v3.ctWins++;
    if (sim.roundReason) clutch1v3.distinctReasons.add(sim.roundReason);
  }
  clutch1v3.distinctReasons = [...clutch1v3.distinctReasons];

  // 1b. retake_2v3: 2 CTs (1 kit + utility) vs 3 Ts, bomb planted at A (35s)
  const retake2v3 = { seeds: heavySeeds.length, initialRetake: 0, initialSave: 0, saveToRetakeFlips: 0, retakeToSaveFlips: 0, ctWins: 0, defuses: 0, trickleGapsGt5m: 0 };
  for (const seed of heavySeeds) {
    const sim = makeSim(seed);
    advanceToLive(sim);
    const ts = sim.actors.filter(a => a.attacking);
    const cts = sim.actors.filter(a => !a.attacking);
    const plantPt = map.safePoint(map.definition.sites.A);
    sim.site = 'A';
    sim.bomb = { status: 'planted', x: plantPt.x, z: plantPt.z, level: plantPt.level, remaining: 35, site: 'A' };
    sim.remaining = 0;
    for (let i = 0; i < ts.length; i++) {
      ts[i].bomb = false;
      if (i < 3) {
        equipRifle(ts[i], 'ak47');
        placeAt(sim, ts[i], profile.A.holds[i % profile.A.holds.length] ?? plantPt);
      } else ts[i].hp = 0;
    }
    for (let i = 0; i < cts.length; i++) {
      if (i < 2) {
        equipRifle(cts[i], 'm4a1_s');
        cts[i].kit = i === 0;
        cts[i].smoke = 1;
        cts[i].flash = 1;
        placeAt(sim, cts[i], profile.A.retakeStaging[i % profile.A.retakeStaging.length] ?? map.definition.spawns.defenders);
      } else cts[i].hp = 0;
    }
    const ctTeam = cts[0].team;
    const caller = sim.activeCaller(cts.slice(0, 2)) ?? cts[0];
    sim.reassessTacticalOpportunity(caller, cts.slice(0, 2), assessLiveIntel(caller.intel, sim.time, map.intelArea));
    const initKind = sim.informationOrders[ctTeam]?.opportunityId?.split(':')[0] ?? 'none';
    if (initKind === 'retake') retake2v3.initialRetake++;
    if (initKind === 'save') retake2v3.initialSave++;
    let prevKind = initKind;
    let firstCtSiteEntry = null;
    let trickleCounted = false;
    for (let s = 0; s < 1600 && sim.round === 1 && sim.phase === 'live'; s++) {
      sim.step();
      sim.drainAudioCues?.();
      const curKind = sim.informationOrders[ctTeam]?.opportunityId?.split(':')[0] ?? prevKind;
      if (prevKind === 'save' && curKind === 'retake') retake2v3.saveToRetakeFlips++;
      if (prevKind === 'retake' && curKind === 'save') retake2v3.retakeToSaveFlips++;
      prevKind = curKind;
      const aliveCts = cts.slice(0, 2).filter(c => c.hp > 0);
      if (!trickleCounted && aliveCts.length === 2) {
        const d0 = distance(aliveCts[0], plantPt);
        const d1 = distance(aliveCts[1], plantPt);
        if (Math.min(d0, d1) < 9 && Math.abs(d0 - d1) > 5) {
          retake2v3.trickleGapsGt5m++;
          trickleCounted = true;
        }
      }
      if (!firstCtSiteEntry && aliveCts.some(c => distance(c, plantPt) < 9)) firstCtSiteEntry = sim.time;
    }
    if (sim.roundReason === 'Device defused') retake2v3.defuses++;
    if (sim.roundWinner === ctTeam) retake2v3.ctWins++;
  }

  // 1c. failed_entry_molotov: 5v5, entry dies at A + CT fire on A entry while IGL is in T spawn
  const failedEntryMolly = { seeds: seeds.length, callerSawFire: 0, executeCancelledOrRotated: 0, keptAttackingA: 0 };
  for (const seed of seeds) {
    const sim = makeSim(seed);
    advanceToLive(sim);
    const ts = sim.actors.filter(a => a.attacking);
    const tTeam = ts[0].team;
    const caller = sim.activeCaller(ts) ?? ts[0];
    const aEntry = map.safePoint(profile.A.entries[0] ?? map.definition.sites.A);
    sim.site = 'A';
    // Put caller back near T spawn out of LOS, put entry dead at A entry, and spawn CT fire on A entry.
    placeAt(sim, caller, map.definition.spawns.attackers);
    ts[1].hp = 0;
    sim.fires.push({
      id: `test-fire-${seed}`,
      team: ts[0].team === 'red' ? 'blue' : 'red',
      x: aEntry.x,
      z: aEntry.z,
      level: aEntry.level,
      radius: 3.4,
      expires: sim.time + 7,
    });
    sim.informationOrders[tTeam] = {
      mode: 'execute',
      site: 'A',
      entryId: ts[2].id,
      executePhase: 'regroup',
      phaseAt: sim.time,
      responders: ts.filter(a => a.hp > 0).map(a => a.id),
      readyAt: sim.time - 0.1,
      issuedAt: sim.time - 1,
      until: sim.time + 20,
      strength: 0.4,
      opportunityId: 'execute:A',
      reason: 'Execute A',
    };
    const callerCanSeeFire = sim.observablePoint(caller, aEntry);
    if (callerCanSeeFire) failedEntryMolly.callerSawFire++;
    sim.nextOpportunityAt[tTeam] = 0;
    sim.reassessTacticalOpportunity(caller, ts.filter(a => a.hp > 0), assessLiveIntel(caller.intel, sim.time, map.intelArea));
    const nextOrder = sim.informationOrders[tTeam];
    if (nextOrder.site !== 'A' || nextOrder.mode !== 'execute') failedEntryMolly.executeCancelledOrRotated++;
    else failedEntryMolly.keptAttackingA++;
  }

  // 1d. dropped_bomb_recovery: 4v4, bomb dropped in Mid
  const droppedBomb = { seeds: heavySeeds.length, pickedUp: 0, plantedAfterRecovery: 0, guardAssignedTicks: 0 };
  for (const seed of heavySeeds) {
    const sim = makeSim(seed);
    advanceToLive(sim);
    const ts = sim.actors.filter(a => a.attacking);
    const cts = sim.actors.filter(a => !a.attacking);
    ts[4].hp = 0;
    cts[4].hp = 0;
    const midDrop = map.safePoint(midNode);
    for (let i = 0; i < 4; i++) {
      equipRifle(ts[i], 'ak47');
      ts[i].bomb = false;
      placeAt(sim, ts[i], { x: midDrop.x + (i - 1.5) * 3.5, z: midDrop.z - 8, level: midDrop.level });
      equipRifle(cts[i], 'm4a1_s');
    }
    sim.bomb = { status: 'dropped', x: midDrop.x, z: midDrop.z, level: midDrop.level, remaining: 40 };
    let wasPickedUp = false;
    let wasPlanted = false;
    for (let s = 0; s < 1800 && sim.round === 1 && sim.phase === 'live'; s++) {
      sim.step();
      sim.drainAudioCues?.();
      if (sim.bomb.status === 'carried') wasPickedUp = true;
      if (sim.bomb.status === 'planted') wasPlanted = true;
      if (ts.slice(0, 4).some(a => a.hp > 0 && a.intent?.toLowerCase().includes('bomb') && a.intent?.toLowerCase().includes('perimeter'))) {
        droppedBomb.guardAssignedTicks++;
      }
    }
    if (wasPickedUp) droppedBomb.pickedUp++;
    if (wasPlanted) droppedBomb.plantedAfterRecovery++;
  }

  // 1e. utility_exhaustion: 5v5 full utility vs 0 utility
  const utilExhaust = { fullUtil: { plants: 0, tWins: 0, executeContacts: 0, executePrepared: 0 }, zeroUtil: { plants: 0, tWins: 0, executeContacts: 0, executePrepared: 0 } };
  for (const mode of ['fullUtil', 'zeroUtil']) {
    for (const seed of heavySeeds) {
      const sim = makeSim(seed);
      advanceToLive(sim);
      for (const a of sim.actors) {
        equipRifle(a, a.attacking ? 'ak47' : 'm4a1_s');
        if (mode === 'zeroUtil' && a.attacking) {
          a.smoke = 0; a.flash = 0; a.incendiary = 0; a.he = 0;
        } else if (mode === 'fullUtil' && a.attacking) {
          a.smoke = 1; a.flash = 2; a.incendiary = 1; a.he = 1;
        }
      }
      const seenStyles = new Set();
      let planted = false;
      for (let s = 0; s < 1400 && sim.round === 1 && sim.phase === 'live'; s++) {
        sim.step();
        sim.drainAudioCues?.();
        const tTeam = sim.attackTeam;
        const style = sim.informationOrders[tTeam]?.executeStyle;
        if (style) seenStyles.add(style);
        if (sim.bomb.status === 'planted') planted = true;
      }
      if (planted) utilExhaust[mode].plants++;
      if (sim.roundWinner === sim.attackTeam) utilExhaust[mode].tWins++;
      if (seenStyles.has('contact') || seenStyles.has('partial')) utilExhaust[mode].executeContacts++;
      if (seenStyles.has('prepared')) utilExhaust[mode].executePrepared++;
    }
  }

  // 1f. low_buy_defense: CT set to low cash ($400) & starter pistols before startRound() across R2-R4
  const lowBuyDef = { roundsTested: 0, defenseSetups: {}, ctEcoBuyModes: 0 };
  for (const seed of seeds.slice(0, 4)) {
    const sim = makeSim(seed);
    for (let r = 0; r < 3; r++) {
      const curR = sim.round;
      let expired = false;
      let stripped = false;
      for (let s = 0; s < 1200 && sim.round === curR && sim.phase !== 'finished'; s++) {
        if (sim.phase === 'live' && !expired) {
          sim.remaining = 0.04;
          expired = true;
        }
        if (sim.phase === 'post' && !stripped) {
          for (const a of sim.actors) {
            if (!a.attacking) { a.cash = 400; a.weapon = 'usp_s'; a.armor = 0; a.kit = false; a.hp = 0; }
          }
          stripped = true;
        }
        sim.step();
        sim.drainAudioCues?.();
      }
      if (sim.phase === 'finished') break;
      const ctTeam = sim.attackTeam === 'red' ? 'blue' : 'red';
      lowBuyDef.roundsTested++;
      const setup = sim.defenseSetup ?? 'unknown';
      lowBuyDef.defenseSetups[setup] = (lowBuyDef.defenseSetups[setup] ?? 0) + 1;
      if (sim.teamBuys?.[ctTeam]?.mode === 'eco' || sim.teamBuys?.[ctTeam]?.mode === 'force') lowBuyDef.ctEcoBuyModes++;
    }
  }

  // 1g. t_fake_execute: issue fake:B while site is A, check whether responders move toward B vs A
  const fakeExecute = { seeds: seeds.length, respondersMovedCloserToFakeSite: 0, respondersMovedCloserToRealSite: 0, meanDistToFakeStart: 0, meanDistToFakeEnd: 0 };
  let startSum = 0, endSum = 0, respSamples = 0;
  for (const seed of seeds) {
    const sim = makeSim(seed);
    advanceToLive(sim);
    const ts = sim.actors.filter(a => a.attacking);
    const tTeam = ts[0].team;
    sim.site = 'A';
    const fakeTarget = profile.B.entries[0] ?? map.definition.sites.B;
    const realTarget = map.definition.sites.A;
    // Place Ts in Mid / T approach with full utility
    for (let i = 0; i < ts.length; i++) {
      equipRifle(ts[i], 'ak47');
      ts[i].flash = 1; ts[i].smoke = 1;
      placeAt(sim, ts[i], midNode);
    }
    const responders = [ts[1].id, ts[2].id];
    sim.informationOrders[tTeam] = {
      mode: 'probe',
      site: 'B',
      point: fakeTarget,
      responders,
      readyAt: sim.time - 0.1,
      issuedAt: sim.time,
      until: sim.time + 15,
      strength: 0.3,
      opportunityId: 'fake:B',
      reason: 'Fake B for A',
    };
    if (sim.playbookExecution) sim.playbookExecution.fakeSite = 'B';
    const startDistFake = responders.map(id => distance(ts.find(a => a.id === id), fakeTarget));
    const startDistReal = responders.map(id => distance(ts.find(a => a.id === id), realTarget));
    for (let s = 0; s < 240 && sim.phase === 'live'; s++) {
      sim.step();
      sim.drainAudioCues?.();
    }
    responders.forEach((id, idx) => {
      const actor = ts.find(a => a.id === id);
      if (!actor || actor.hp <= 0) return;
      const dFakeEnd = distance(actor, fakeTarget);
      const dRealEnd = distance(actor, realTarget);
      startSum += startDistFake[idx];
      endSum += dFakeEnd;
      respSamples++;
      if (dFakeEnd < startDistFake[idx] - 3) fakeExecute.respondersMovedCloserToFakeSite++;
      if (dRealEnd < startDistReal[idx] - 3) fakeExecute.respondersMovedCloserToRealSite++;
    });
  }
  fakeExecute.meanDistToFakeStart = respSamples ? Number((startSum / respSamples).toFixed(2)) : 0;
  fakeExecute.meanDistToFakeEnd = respSamples ? Number((endSum / respSamples).toFixed(2)) : 0;

  // 1h. lost_visual_contact_smoke: 1v1 across smoke with fresh LKP
  const smokeSpam = { seeds: seeds.length, ticksChecked: 0, smokeSpamCalls: 0, shotsFiredIntoSmoke: 0 };
  for (const seed of seeds) {
    const sim = makeSim(seed);
    advanceToLive(sim);
    const ts = sim.actors.filter(a => a.attacking);
    const cts = sim.actors.filter(a => !a.attacking);
    for (let i = 1; i < 5; i++) { ts[i].hp = 0; cts[i].hp = 0; }
    const p = ts[0], enemy = cts[0];
    equipRifle(p, 'ak47');
    equipRifle(enemy, 'm4a1_s');
    const aSpot = map.safePoint(midNode);
    const bSpot = map.safePoint({ x: aSpot.x, z: aSpot.z + 10, level: aSpot.level });
    if (map.sightline(aSpot, bSpot, 1.55, 1.55)) {
      placeAt(sim, p, aSpot);
      placeAt(sim, enemy, bSpot);
      const midPt = { x: (aSpot.x + bSpot.x) / 2, z: (aSpot.z + bSpot.z) / 2, level: aSpot.level };
      const smokeObj = { id: `test-smoke-${seed}`, x: midPt.x, y: 0, z: midPt.z, level: midPt.level, radius: 4.8, expires: sim.time + 15, deployedAt: sim.time - 2, blastUntil: -1, blastStrength: 0 };
      sim.smokes.push(smokeObj);
      p.knownSmokes.push(smokeObj);
      rememberLiveIntel(p.intel, { key: enemy.id, enemyId: enemy.id, x: bSpot.x, z: bSpot.z, level: bSpot.level, source: 'sight', age: 0.4, observed: sim.time - 0.4, certainty: 0.92, radius: 0.8 }, sim.time);
      const beforeAmmo = p.ammo;
      for (let s = 0; s < 150 && sim.phase === 'live' && p.hp > 0; s++) {
        smokeSpam.ticksChecked++;
        sim.step();
        sim.drainAudioCues?.();
        if (p.suppression && p.suppression.shots > 0) smokeSpam.smokeSpamCalls++;
      }
      smokeSpam.shotsFiredIntoSmoke += Math.max(0, beforeAmmo - p.ammo);
    }
  }

  // 1i. low_health_disengagement: 2v2 with T entry at 22 HP vs 100 HP
  const lowHpDisengage = { highHp: { entryKeptByInitial: 0, retreatTriggers: 0 }, lowHp: { entryKeptByInitial: 0, retreatTriggers: 0 } };
  for (const hpCase of [{ key: 'highHp', hp: 100 }, { key: 'lowHp', hp: 22 }]) {
    for (const seed of seeds) {
      const sim = makeSim(seed);
      advanceToLive(sim);
      const ts = sim.actors.filter(a => a.attacking);
      const cts = sim.actors.filter(a => !a.attacking);
      for (let i = 2; i < 5; i++) { ts[i].hp = 0; cts[i].hp = 0; }
      equipRifle(ts[0], 'ak47');
      equipRifle(ts[1], 'ak47');
      ts[0].hp = hpCase.hp;
      ts[1].hp = 100;
      sim.dutyRefreshAt[ts[0].team] = 0;
      sim.updateRoundDuties();
      for (let s = 0; s < 45; s++) { sim.step(); sim.drainAudioCues?.(); }
      const duty0 = sim.duty(ts[0]);
      if (duty0 === 'entry') lowHpDisengage[hpCase.key].entryKeptByInitial++;
      if ((ts[0].retreatUntil ?? 0) > sim.time || ts[0].intent?.toLowerCase().includes('cover') || ts[0].intent?.toLowerCase().includes('retreat')) {
        lowHpDisengage[hpCase.key].retreatTriggers++;
      }
    }
  }

  // 1j. perch_and_verticality_audit (direct Fontessa geometry inspection)
  const climbablePatches = map.definition.terrainSpec.groundPatches.filter(gp => gp.climbable).length;
  const jumpShortcuts = map.definition.jumpShortcuts.length;
  const perches = map.jumpablePerches ?? [];
  let brokenApproach0 = 0;
  let allApproachesInfinite = 0;
  for (const perch of perches) {
    const d0Atk = map.pathLength(map.definition.spawns.attackers, perch.approach);
    const d0Def = map.pathLength(map.definition.spawns.defenders, perch.approach);
    if (!Number.isFinite(d0Atk) || !Number.isFinite(d0Def)) brokenApproach0++;
    const anyReachable = (perch.approaches ?? [perch.approach]).some(ap =>
      Number.isFinite(map.pathLength(map.definition.spawns.attackers, ap)) &&
      Number.isFinite(map.pathLength(map.definition.spawns.defenders, ap)),
    );
    if (!anyReachable) allApproachesInfinite++;
  }
  const midDesk = perches.find(p => p.id.includes('mid-window-furniture-desk'));
  const midDeskBuggyEye = midDesk ? Number((map.terrain.groundHeight(midDesk.top) + midDesk.height + 1.55).toFixed(2)) : null;
  const verticalityAudit = {
    climbablePatches,
    jumpShortcuts,
    totalPerches: perches.length,
    brokenApproach0,
    allApproachesInfinite,
    midDeskBuggyPerchEyeM: midDeskBuggyEye,
    liveBoostSpots: LIVE_BOOST_SPOTS.length,
    navLevels: map.definition.nav?.levels ?? [],
  };

  // 1k. man_advantage_5v3: CT 5v3 pre-plant probe vs contain
  const manAdv5v3 = { seeds: seeds.length, probeCalls: 0, containCalls: 0, otherCalls: 0 };
  for (const seed of seeds) {
    const sim = makeSim(seed);
    advanceToLive(sim);
    const ts = sim.actors.filter(a => a.attacking);
    const cts = sim.actors.filter(a => !a.attacking);
    ts[3].hp = 0; ts[4].hp = 0;
    for (const a of [...ts.slice(0, 3), ...cts]) equipRifle(a, a.attacking ? 'ak47' : 'm4a1_s');
    const ctTeam = cts[0].team;
    const caller = sim.activeCaller(cts) ?? cts[0];
    sim.confirmedDeaths.add(ts[3].id);
    sim.confirmedDeaths.add(ts[4].id);
    sim.nextOpportunityAt[ctTeam] = 0;
    sim.reassessTacticalOpportunity(caller, cts, assessLiveIntel(caller.intel, sim.time, map.intelArea));
    const kind = sim.informationOrders[ctTeam]?.opportunityId?.split(':')[0] ?? 'none';
    if (kind === 'probe') manAdv5v3.probeCalls++;
    else if (kind === 'contain') manAdv5v3.containCalls++;
    else manAdv5v3.otherCalls++;
  }

  // 1l. wallbang_gate: penetrable solid between bot and fresh LKP without smoke or peek
  const penetrableSolid = map.definition.solids.find(s => (s.bulletPenetration ?? 0) > 0 && s.height - (s.base ?? 0) >= 1.2 && s.height - (s.base ?? 0) <= 2.4);
  let wallbangGateTested = false;
  let intentionalWallbangFired = false;
  if (penetrableSolid) {
    const sim = makeSim(101);
    advanceToLive(sim);
    const p = sim.actors.find(a => a.attacking);
    const enemy = sim.actors.find(a => !a.attacking);
    equipRifle(p, 'ak47');
    equipRifle(enemy, 'm4a1_s');
    const cx = (penetrableSolid.minX + penetrableSolid.maxX) / 2;
    const cz = (penetrableSolid.minZ + penetrableSolid.maxZ) / 2;
    const lvl = penetrableSolid.level ?? 'street';
    const sideA = map.safePoint({ x: cx, z: penetrableSolid.minZ - 2.0, level: lvl });
    const sideB = map.safePoint({ x: cx, z: penetrableSolid.maxZ + 2.0, level: lvl });
    if (map.walkable(sideA) && map.walkable(sideB)) {
      placeAt(sim, p, sideA);
      placeAt(sim, enemy, sideB);
      p.peek = undefined;
      p.knownSmokes = [];
      rememberLiveIntel(p.intel, { key: enemy.id, enemyId: enemy.id, x: sideB.x, z: sideB.z, level: sideB.level, source: 'sight', age: 0.2, observed: sim.time - 0.2, certainty: 0.95, radius: 0.5 }, sim.time);
      wallbangGateTested = true;
      intentionalWallbangFired = Boolean(sim.tryInformationFire?.(p));
    }
  }

  return {
    clutch1v3,
    retake2v3,
    failedEntryMolly,
    droppedBomb,
    utilExhaust,
    lowBuyDef,
    fakeExecute,
    smokeSpam,
    lowHpDisengage,
    verticalityAudit,
    manAdv5v3,
    wallbangGate: { tested: wallbangGateTested, solidId: penetrableSolid?.id ?? null, intentionalWallbangFired },
  };
}

// ============================================================================
// 2. COUNTERFACTUAL SINGLE-VARIABLE SWEEPS (6 seeds each)
// ============================================================================
function runCounterfactuals() {
  const seeds = [101, 202, 303, 404];
  const map = getLiveMapRuntime(MAP_ID);
  while (!prepareLiveMapKnowledge(map, 5000)) {}
  const profile = generatedTacticalProfile(map);
  const midNode = map.navNodes.find(n => map.intelArea(n) === 'Mid' && Number.isFinite(map.pathLength(map.definition.spawns.attackers, n))) ?? map.definition.spawns.attackers;

  // 2a. Temperament (ICE_COLD vs VOLATILE) + composure & round-start setback audit
  const temperament = { ICE_COLD: { actions: {}, composureValues: [], round2StartSetback: [] }, VOLATILE: { actions: {}, composureValues: [], round2StartSetback: [] } };
  for (const temp of ['ICE_COLD', 'VOLATILE']) {
    for (const seed of seeds) {
      const sim = makeSim(seed, {
        personalityOverride: (i) => ({
          playstyle: 'BALANCED',
          mindset: 'TEAM_FIRST',
          decisionStyle: 'ADAPTIVE',
          temperament: temp,
        }),
      });
      advanceToLive(sim);
      const actor = sim.actors[0];
      temperament[temp].composureValues.push(sim.skill(actor, 'composure', actor.skills.clutch));
      for (let s = 0; s < 240 && sim.phase === 'live' && sim.round === 1; s++) {
        sim.step();
        sim.drainAudioCues?.();
        if (s % 15 === 0) {
          const dec = actor.decision ?? 'none';
          temperament[temp].actions[dec] = (temperament[temp].actions[dec] ?? 0) + 1;
        }
      }
      // Inject setback = 0.6 at end of R1 live, force fast clock expiry, step through post+freeze into R2 live, measure setback
      actor.mentalState = { ...actor.mentalState, setback: 0.6 };
      if (sim.phase === 'live') sim.remaining = 0.04;
      const r1 = sim.round;
      for (let s = 0; s < 1500 && (sim.round === r1 || sim.phase !== 'live'); s++) {
        sim.step();
        sim.drainAudioCues?.();
      }
      temperament[temp].round2StartSetback.push(Number((actor.mentalState?.setback ?? 0).toFixed(4)));
    }
  }

  // 2b. Equipment (ak47 vs mp9 vs glock) -> hold distance & LIVE_RUN_SPEED
  const equipmentSweep = { ak47: [], mp9: [], glock: [] };
  const holds = profile.A.holds;
  const entries = profile.A.entries;
  for (const weapon of ['ak47', 'mp9', 'glock']) {
    for (const seed of seeds) {
      const sim = makeSim(seed);
      advanceToLive(sim);
      const ct = sim.actors.find(a => !a.attacking);
      equipRifle(ct, weapon);
      const chosen = selectSmartDefenseHold({
        actor: ct,
        round: sim.round,
        holds,
        entries,
        mates: [],
        rangeAdvantage: r => sim.rangeAdvantage(ct, r),
      }, map);
      const minEntryDist = Math.min(...entries.map(e => distance(chosen, e)));
      equipmentSweep[weapon].push(Number(minEntryDist.toFixed(2)));
    }
  }

  // 2c. Remaining time (55s vs 14s) in 2v2 T attack
  const timeSweep = { time55: { saveActions: 0, plants: 0 }, time14: { saveActions: 0, plants: 0 } };
  for (const rem of [55, 14]) {
    const key = rem === 55 ? 'time55' : 'time14';
    for (const seed of seeds) {
      const sim = makeSim(seed);
      advanceToLive(sim);
      const ts = sim.actors.filter(a => a.attacking);
      const cts = sim.actors.filter(a => !a.attacking);
      for (let i = 2; i < 5; i++) { ts[i].hp = 0; cts[i].hp = 0; }
      equipRifle(ts[0], 'ak47'); equipRifle(ts[1], 'ak47');
      ts[0].bomb = true;
      placeAt(sim, ts[0], midNode);
      placeAt(sim, ts[1], midNode);
      sim.remaining = rem;
      let planted = false;
      for (let s = 0; s < 1600 && sim.round === 1 && sim.phase === 'live'; s++) {
        sim.step();
        sim.drainAudioCues?.();
        if (ts.slice(0, 2).some(a => a.hp > 0 && a.decision === 'save')) timeSweep[key].saveActions++;
        if (sim.bomb.status === 'planted') planted = true;
      }
      if (planted) timeSweep[key].plants++;
    }
  }

  // 2d. Information confidence (fresh <0.5s sight vs stale 12s sound) -> CT rotate/reinforce calls
  const intelConfSweep = { freshSight: { reinforceOrRotate: 0 }, staleSound: { reinforceOrRotate: 0 } };
  for (const mode of ['freshSight', 'staleSound']) {
    for (const seed of seeds) {
      const sim = makeSim(seed);
      advanceToLive(sim);
      const cts = sim.actors.filter(a => !a.attacking);
      const ctTeam = cts[0].team;
      const caller = sim.activeCaller(cts) ?? cts[0];
      const aSpot = profile.A.entries[0] ?? map.definition.sites.A;
      if (mode === 'freshSight') {
        rememberLiveIntel(caller.intel, { key: 't0', enemyId: 't0', x: aSpot.x, z: aSpot.z, level: aSpot.level, source: 'sight', age: 0.3, observed: sim.time - 0.3, certainty: 0.96, radius: 0.5 }, sim.time);
        rememberLiveIntel(caller.intel, { key: 't1', enemyId: 't1', x: aSpot.x + 1, z: aSpot.z, level: aSpot.level, source: 'sight', age: 0.4, observed: sim.time - 0.4, certainty: 0.94, radius: 0.6 }, sim.time);
      } else {
        rememberLiveIntel(caller.intel, { key: 'anon:A', x: aSpot.x, z: aSpot.z, level: aSpot.level, source: 'footstep', age: 12, observed: sim.time - 12, certainty: 0.25, radius: 6.5 }, sim.time);
      }
      sim.nextOpportunityAt[ctTeam] = 0;
      sim.reassessTacticalOpportunity(caller, cts, assessLiveIntel(caller.intel, sim.time, map.intelArea));
      const kind = sim.informationOrders[ctTeam]?.opportunityId?.split(':')[0] ?? 'contain';
      if (kind === 'reinforce' || kind === 'rotate') intelConfSweep[mode].reinforceOrRotate++;
    }
  }

  // 2e. Spawn slot determinism across 5 consecutive rounds (fast round advance)
  const spawnCheck = { rounds: 5, identicalSpawnCoords: true, identicalFreezeDelays: true };
  const simSpawn = makeSim(101);
  const firstRoundSpawns = [];
  for (let r = 1; r <= 5; r++) {
    while (simSpawn.phase !== 'live' && simSpawn.round === r) { simSpawn.step(); simSpawn.drainAudioCues?.(); }
    const snap = simSpawn.actors.map(a => `${a.slot}:${a.attacking ? 'T' : 'CT'}:${a.x.toFixed(2)},${a.z.toFixed(2)}:${a.freezeDelay.toFixed(2)}`);
    if (r === 1) firstRoundSpawns.push(...snap);
    else if (JSON.stringify(snap) !== JSON.stringify(firstRoundSpawns)) {
      spawnCheck.identicalSpawnCoords = false;
      spawnCheck.identicalFreezeDelays = false;
    }
    simSpawn.remaining = 0.04;
    while (simSpawn.round === r && simSpawn.phase !== 'finished') { simSpawn.step(); simSpawn.drainAudioCues?.(); }
  }

  return {
    temperament,
    equipmentSweep: {
      meanDistToEntry: {
        ak47: Number((equipmentSweep.ak47.reduce((a, b) => a + b, 0) / equipmentSweep.ak47.length).toFixed(2)),
        mp9: Number((equipmentSweep.mp9.reduce((a, b) => a + b, 0) / equipmentSweep.mp9.length).toFixed(2)),
        glock: Number((equipmentSweep.glock.reduce((a, b) => a + b, 0) / equipmentSweep.glock.length).toFixed(2)),
      },
      liveRunSpeedConstant: LIVE_RUN_SPEED,
    },
    timeSweep,
    intelConfSweep,
    spawnCheck,
  };
}

// ============================================================================
// 3. MULTI-SEED OPENING DIVERSITY & DETERMINISM (10 seeds + repeat)
// ============================================================================
function runMultiSeedDiversity() {
  const seeds = [101, 102, 103, 104, 105, 106, 107, 108, 109, 110];
  const sameProfileSeeds = [101, 102, 103, 104, 105, 106, 107, 108, 109, 110];
  const openingTApproaches = new Set();
  const openingCTHolds = new Set();
  const openingOrdersT = new Set();

  // Hold roster/profiles constant at seed 101 while varying simulation RNG seed across 10 runs
  const fixedTemplate = makeSim(101);
  for (const simSeed of sameProfileSeeds) {
    const sim = new FpsLiveSimulation(
      fixedTemplate.actors.slice(0, 5).map(a => ({ id: a.id, name: a.name, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } })),
      fixedTemplate.actors.slice(5).map(a => ({ id: a.id, name: a.name, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } })),
      simSeed,
      fixedTemplate.identity,
      { mapId: MAP_ID, skillProfiles: Object.fromEntries(fixedTemplate.actors.map(a => [a.id, a.profile])) },
    );
    advanceToLive(sim);
    for (let s = 0; s < 120 && sim.phase === 'live'; s++) { sim.step(); sim.drainAudioCues?.(); }
    openingOrdersT.add(sim.informationOrders[sim.attackTeam]?.opportunityId ?? 'none');
    for (const a of sim.actors) {
      if (a.attacking) openingTApproaches.add(`${a.slot}:${a.tacticalChoice?.key ?? 'none'}`);
      else openingCTHolds.add(`${a.slot}:${a.tacticalChoice?.key ?? 'none'}`);
    }
  }

  // Determinism check: seed 101 run twice
  const hashSim = (seed) => {
    const sim = makeSim(seed);
    const h = createHash('sha256');
    for (let s = 0; s < 1500; s++) {
      sim.step();
      sim.drainAudioCues?.();
      if (s % 30 === 0) h.update(sim.actors.map(a => `${a.x.toFixed(2)},${a.z.toFixed(2)},${a.hp},${a.decision}`).join('|'));
    }
    return h.digest('hex').slice(0, 16);
  };
  const h1 = hashSim(101);
  const h2 = hashSim(101);

  return {
    trialsWithIdenticalRoster: sameProfileSeeds.length,
    uniqueOpeningTApproachesAcrossAllSlots: openingTApproaches.size,
    uniqueOpeningCTHoldsAcrossAllSlots: openingCTHolds.size,
    uniqueOpeningTOrders: [...openingOrdersT],
    determinismSeed101HashA: h1,
    determinismSeed101HashB: h2,
    deterministic: h1 === h2,
  };
}

// ============================================================================
// 4. MULTI-ROUND AUTONOMOUS EVALUATION (Fontessa, seed 101, 10 rounds; --full for full match)
// ============================================================================
function runFullMatches() {
  const fullMatchMode = process.argv.includes('--full');
  const maxRounds = fullMatchMode ? 40 : 10;
  const matchSeeds = fullMatchMode ? [101, 202] : [101];
  const matches = [];
  for (const seed of matchSeeds) {
    const sim = makeSim(seed);
    const roundDurations = [];
    const siteCounts = { A: 0, B: 0 };
    const buyModes = { T: {}, CT: {} };
    let orderChanges = 0;
    let fakeCalls = 0;
    let executeAbandons = 0;
    let clutch1vXAttempts = 0;
    let clutch1vXWins = 0;
    let saveToRetake = 0;
    let maxRoundStartSetback = 0;
    let perchJumpsAttempted = 0;
    let perchJumpsLanded = 0;
    let prevOrders = { blue: '', red: '' };
    let prevClutchRound = 0;
    let activeClutchSide = null;
    let lastRoundSeen = 0;
    let roundLiveStartAt = 0;
    let rifleStrings = { one: 0, twoToFour: 0, fivePlus: 0 };
    const actorShotState = new Map();

    // Observe fire strings lightly via actor lastShot delta
    for (let step = 0; step < 180000 && sim.phase !== 'finished' && sim.roundHistory.length < maxRounds; step++) {
      const prevPhase = sim.phase;
      const curRound = sim.round;
      if (curRound !== lastRoundSeen && sim.phase === 'live') {
        lastRoundSeen = curRound;
        roundLiveStartAt = sim.time;
        for (const a of sim.actors) {
          maxRoundStartSetback = Math.max(maxRoundStartSetback, a.mentalState?.setback ?? 0);
        }
        const tTeam = sim.attackTeam;
        const ctTeam = tTeam === 'red' ? 'blue' : 'red';
        const tm = sim.teamBuys?.[tTeam]?.mode ?? 'unknown';
        const ctm = sim.teamBuys?.[ctTeam]?.mode ?? 'unknown';
        buyModes.T[tm] = (buyModes.T[tm] ?? 0) + 1;
        buyModes.CT[ctm] = (buyModes.CT[ctm] ?? 0) + 1;
      }

      const prevOrderT = sim.informationOrders[sim.attackTeam]?.opportunityId ?? '';
      const prevOrderCT = sim.informationOrders[sim.attackTeam === 'red' ? 'blue' : 'red']?.opportunityId ?? '';
      const prevPlanT = sim.informationOrders[sim.attackTeam]?.coopPlan?.status;

      sim.step();
      sim.drainAudioCues?.();

      // Track rifle firing strings
      for (const a of sim.actors) {
        if (LIVE_WEAPONS[a.weapon]?.category !== 'rifle') continue;
        const st = actorShotState.get(a.id) ?? { lastShot: -10, len: 0 };
        if (a.lastShot > st.lastShot + 1e-4) {
          if (a.lastShot - st.lastShot <= 0.25) st.len++;
          else {
            if (st.len === 1) rifleStrings.one++;
            else if (st.len >= 2 && st.len <= 4) rifleStrings.twoToFour++;
            else if (st.len >= 5) rifleStrings.fivePlus++;
            st.len = 1;
          }
          st.lastShot = a.lastShot;
          actorShotState.set(a.id, st);
        }
        if (a.perchGoal && !a._countedPerch) { perchJumpsAttempted++; a._countedPerch = a.perchGoal.id; }
        if (a._countedPerch && !a.perchGoal && a.groundY > 0.3) { perchJumpsLanded++; a._countedPerch = undefined; }
        else if (!a.perchGoal) a._countedPerch = undefined;
      }

      const tTeam = sim.attackTeam;
      const ctTeam = tTeam === 'red' ? 'blue' : 'red';
      const curOrderT = sim.informationOrders[tTeam]?.opportunityId ?? '';
      const curOrderCT = sim.informationOrders[ctTeam]?.opportunityId ?? '';
      if (curOrderT !== prevOrders[tTeam] && curOrderT) {
        orderChanges++;
        if (curOrderT.startsWith('fake:')) fakeCalls++;
        prevOrders[tTeam] = curOrderT;
      }
      if (curOrderCT !== prevOrders[ctTeam] && curOrderCT) {
        orderChanges++;
        if (prevOrderCT.startsWith('save:') && curOrderCT.startsWith('retake:')) saveToRetake++;
        prevOrders[ctTeam] = curOrderCT;
      }
      if (prevPlanT === 'active' && sim.informationOrders[tTeam]?.coopPlan?.status === 'abandoned') {
        executeAbandons++;
      }

      if (sim.phase === 'live') {
        const aliveRed = sim.actors.filter(a => a.team === 'red' && a.hp > 0).length;
        const aliveBlue = sim.actors.filter(a => a.team === 'blue' && a.hp > 0).length;
        if (prevClutchRound !== sim.round && ((aliveRed === 1 && aliveBlue >= 2) || (aliveBlue === 1 && aliveRed >= 2))) {
          prevClutchRound = sim.round;
          activeClutchSide = aliveRed === 1 ? 'red' : 'blue';
          clutch1vXAttempts++;
        }
      }

      if (prevPhase === 'live' && sim.phase !== 'live') {
        roundDurations.push(Number((sim.time - roundLiveStartAt).toFixed(1)));
        const s = sim.site;
        if (s === 'A' || s === 'B') siteCounts[s]++;
        if (activeClutchSide && sim.roundWinner === activeClutchSide) clutch1vXWins++;
        activeClutchSide = null;
      }
    }

    for (const st of actorShotState.values()) {
      if (st.len === 1) rifleStrings.one++;
      else if (st.len >= 2 && st.len <= 4) rifleStrings.twoToFour++;
      else if (st.len >= 5) rifleStrings.fivePlus++;
    }
    roundDurations.sort((a, b) => a - b);
    const pct = p => roundDurations.length ? roundDurations[Math.min(roundDurations.length - 1, Math.floor(p * (roundDurations.length - 1)))] : 0;

    matches.push({
      seed,
      finalPhase: sim.phase,
      roundsPlayed: sim.roundHistory.length,
      winTargetAtFinish: resolveMatchWinTarget(sim.round),
      score: { ...sim.score },
      roundDurationsSec: { min: roundDurations[0] ?? 0, p50: pct(0.5), p90: pct(0.9), max: roundDurations[roundDurations.length - 1] ?? 0 },
      siteCounts,
      buyModes,
      orderChanges,
      fakeCalls,
      executeAbandons,
      saveToRetake,
      clutch1vXAttempts,
      clutch1vXWins,
      rifleStrings,
      perchJumpsAttempted,
      perchJumpsLanded,
      maxRoundStartSetback: Number(maxRoundStartSetback.toFixed(4)),
    });
  }
  return {
    matches,
    rulesetCheck: {
      regulationWinTargetR1: resolveMatchWinTarget(1),
      regulationWinTargetR30: resolveMatchWinTarget(30),
      otWinTargetR31: resolveMatchWinTarget(31),
      otWinTargetR37: resolveMatchWinTarget(37),
    },
  };
}

const t0 = performance.now();
console.error('[validate-reference] running isolated fixtures...');
const isolatedFixtures = runIsolatedFixtures();
console.error('[validate-reference] running counterfactuals...');
const counterfactuals = runCounterfactuals();
console.error('[validate-reference] running multi-seed diversity...');
const multiSeedDiversity = runMultiSeedDiversity();
console.error('[validate-reference] running multi-round autonomous match...');
const fullMatches = runFullMatches();
const report = {
  mapId: MAP_ID,
  timestamp: new Date().toISOString(),
  isolatedFixtures,
  counterfactuals,
  multiSeedDiversity,
  fullMatches,
  elapsedSec: Number(((performance.now() - t0) / 1000).toFixed(2)),
};

const outStr = JSON.stringify(report, null, 2);
if (jsonOut) writeFileSync(jsonOut, outStr, 'utf8');
else console.log(outStr);
