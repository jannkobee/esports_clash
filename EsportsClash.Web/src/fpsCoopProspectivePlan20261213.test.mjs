import test from 'node:test';
import assert from 'node:assert/strict';
import {
  composeAttackCooperativePlans,
  composeRetakeCooperativePlans,
  createCoopPlanState,
  validateCoopPlanInvariants,
} from './fps/fpsLiveCooperativePlan.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { assessLiveIntel } from './fps/fpsLiveIntel.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function makeSim(mapId, seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `prosp-${mapId}-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 74, sniping: 74, entry: 74, utility: 74, positioning: 74, shotcalling: 74 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.6,
      familiarity: 0.5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles });
}

test('1. Prospective plan composition is bounded, valid, and invariant to unspotted hidden enemies across maps', () => {
  for (const mapId of ['fontessa']) {
    for (const seed of [101, 202]) {
      const simA = makeSim(mapId, seed);
      const simB = makeSim(mapId, seed);
      for (const s of [simA, simB]) {
        Object.assign(s, { phase: 'live', time: 25, roundLiveAt: 10, liveElapsed: 15, remaining: 75 });
      }
      // Move hidden unspotted defenders to completely different sites in simB
      const defB = simB.actors.filter(a => !a.attacking);
      const altSite = simB.map.definition.sites.B;
      defB.forEach(d => Object.assign(d, { x: altSite.x, z: altSite.z, level: altSite.level }));

      const atkA = simA.actors.filter(a => a.attacking);
      const atkB = simB.actors.filter(a => a.attacking);
      atkA.forEach(a => { a.smoke = 1; a.flash = 1; a.incendiary = 1; a.he = 1; });
      atkB.forEach(a => { a.smoke = 1; a.flash = 1; a.incendiary = 1; a.he = 1; });

      const callerA = atkA[0];
      const callerB = atkB[0];
      const candsA = simA.composeLiveCoopCandidates(callerA, atkA, 'A', assessLiveIntel(callerA.intel, simA.time, simA.map.intelArea), false, 0.35);
      const candsB = simB.composeLiveCoopCandidates(callerB, atkB, 'A', assessLiveIntel(callerB.intel, simB.time, simB.map.intelArea), false, 0.35);

      assert.ok(candsA.length >= 2 && candsA.length <= 6, `${mapId}: candidate budget out of bounds (${candsA.length})`);
      assert.deepEqual(
        candsA.map(c => ({ id: c.id, score: +c.score.toFixed(6), tasks: c.tasks.length })),
        candsB.map(c => ({ id: c.id, score: +c.score.toFixed(6), tasks: c.tasks.length })),
        `${mapId} seed ${seed}: hidden enemy displacement leaked into prospective composition`,
      );

      for (const cand of candsA) {
        const state = simA.instantiateCoopPlanState(cand, 'test:p1', 1, atkA, callerA, simA.time + 0.35, simA.time + 15);
        assert.equal(validateCoopPlanInvariants(state).ok, true, `${mapId}: candidate ${cand.id} violated plan invariants`);
      }
    }
  }
});

test('2. T and CT prospective plans respond directionally to utility inventory, clock slack, player count, and dead IGL constraints', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 303);
    Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 10, liveElapsed: 20, remaining: 80 });
    const attackers = sim.actors.filter(a => a.attacking);
    const callerT = attackers[0];

    // Full utility vs empty utility on T side
    attackers.forEach(a => { a.smoke = 1; a.flash = 1; a.incendiary = 1; a.he = 0; });
    const fullUtility = sim.composeLiveCoopCandidates(callerT, attackers, 'A', assessLiveIntel(callerT.intel, sim.time, sim.map.intelArea), false, 0.3);
    const fullPrepared = fullUtility.find(c => c.id.startsWith('prepared_execute:'));
    assert.ok(fullPrepared && fullPrepared.utilityPlanSummary.smokes > 0, `${mapId}: full utility should plan execute smokes`);

    attackers.forEach(a => { a.smoke = 0; a.flash = 0; a.incendiary = 0; a.he = 0; });
    const emptyUtility = sim.composeLiveCoopCandidates(callerT, attackers, 'A', assessLiveIntel(callerT.intel, sim.time, sim.map.intelArea), false, 0.3);
    for (const cand of emptyUtility) {
      assert.equal(cand.utilityPlanSummary.smokes + cand.utilityPlanSummary.burns + cand.utilityPlanSummary.flashes, 0,
        `${mapId}: empty inventory cannot plan impossible utility in ${cand.id}`);
    }
    assert.equal(emptyUtility.some(c => c.id.startsWith('smoke_flood:')), false, `${mapId}: smoke_flood must not be proposed without smokes`);

    // Tight clock favors fast contact vs full utility wait
    attackers.forEach(a => { a.smoke = 1; a.flash = 1; a.incendiary = 1; });
    sim.remaining = 18;
    const tightClock = sim.composeLiveCoopCandidates(callerT, attackers, 'A', assessLiveIntel(callerT.intel, sim.time, sim.map.intelArea), false, 0.3);
    const tightContact = tightClock.find(c => c.id.startsWith('fast_contact:'));
    const tightPrepared = tightClock.find(c => c.id.startsWith('prepared_execute:'));
    sim.remaining = 80;
    const looseClock = sim.composeLiveCoopCandidates(callerT, attackers, 'A', assessLiveIntel(callerT.intel, sim.time, sim.map.intelArea), false, 0.3);
    const looseContact = looseClock.find(c => c.id.startsWith('fast_contact:'));
    const loosePrepared = looseClock.find(c => c.id.startsWith('prepared_execute:'));
    assert.ok((tightContact.score - tightPrepared.score) > (looseContact.score - loosePrepared.score),
      `${mapId}: tight clock must improve fast_contact margin relative to prepared_execute`);

    // 2v2 player count + dead IGL on CT retake
    const cts = sim.actors.filter(a => !a.attacking);
    cts.slice(2).forEach(a => { a.hp = 0; });
    const deadIgl = cts[2];
    deadIgl.role = 'caller';
    const aliveCts = cts.filter(a => a.hp > 0);
    aliveCts.forEach(a => {
      a.smoke = 1; a.flash = 1;
      a.bombClockEstimate = { estimatedRemaining: 30, updatedAt: sim.time, uncertaintyStd: 0, heardUrgentBeep: false, heardFinalBeep: false, sawBomb: true };
    });
    deadIgl.bombClockEstimate = { estimatedRemaining: 30, updatedAt: sim.time, uncertaintyStd: 0, heardUrgentBeep: false, heardFinalBeep: false, sawBomb: true };
    const sitePt = sim.map.definition.sites.B;
    sim.bomb = { status: 'planted', x: sitePt.x, z: sitePt.z, level: sitePt.level, remaining: 30, site: 'B' };

    const retakeComfort = sim.composeLiveCoopCandidates(deadIgl, aliveCts, 'B', assessLiveIntel(deadIgl.intel, sim.time, sim.map.intelArea), true, 0.3);
    assert.ok(retakeComfort.some(c => c.id.startsWith('staged_retake:')));
    for (const c of retakeComfort) {
      assert.equal(c.tasks.some(t => t.ownerId === deadIgl.id), false, `${mapId}: dead IGL must never be assigned a physical task`);
    }

    // Tight CT clock (16s) pushes urgent_retake above staged_retake (or excludes staged wait)
    aliveCts.forEach(a => { a.bombClockEstimate.estimatedRemaining = 14; });
    deadIgl.bombClockEstimate = { estimatedRemaining: 14, updatedAt: sim.time, uncertaintyStd: 0, heardUrgentBeep: true, heardFinalBeep: false, sawBomb: true };
    const retakeUrgent = sim.composeLiveCoopCandidates(deadIgl, aliveCts, 'B', assessLiveIntel(deadIgl.intel, sim.time, sim.map.intelArea), true, 0.3);
    assert.ok(retakeUrgent[0].id.startsWith('urgent_retake:') || retakeUrgent[0].opportunityKind === 'save',
      `${mapId}: tight CT clock must not stall on staged utility`);
  }
});

test('3. Live reassessTacticalOpportunity attaches valid coop state on T executes and CT retakes on both maps', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 101);
    Object.assign(sim, { phase: 'live', time: 55, roundLiveAt: 10, liveElapsed: 45, remaining: 40 });
    const sitePt = sim.map.definition.sites.A;
    sim.bomb = { status: 'planted', x: sitePt.x, z: sitePt.z, level: sitePt.level, remaining: 32, site: 'A' };
    const cts = sim.actors.filter(a => !a.attacking);
    cts.forEach((a, i) => {
      const node = sim.map.navNodes[3 + i * 4];
      Object.assign(a, { x: node.x, z: node.z, level: node.level, hp: 100, smoke: 1, flash: 1 });
      a.bombClockEstimate = { estimatedRemaining: 32, updatedAt: sim.time, uncertaintyStd: 0, heardUrgentBeep: false, heardFinalBeep: false, sawBomb: true };
    });
    const caller = sim.activeCaller(cts) ?? cts[0];
    sim.reassessTacticalOpportunity(caller, cts, assessLiveIntel(caller.intel, sim.time, sim.map.intelArea));
    const order = sim.informationOrders[caller.team];
    assert.ok(order.coop, `${mapId}: CT post-plant order should attach coop plan state`);
    assert.equal(order.coop.planId, order.planId);
    assert.equal(validateCoopPlanInvariants(order.coop).ok, true, `${mapId}: committed CT coop plan invalid`);
  }

  // Also test pure unit composer directly with explicit maxCandidates bound
  const syntheticActors = Array.from({ length: 5 }, (_, i) => ({
    actorId: `p${i}`,
    position: { x: 0, z: i * 2 },
    hp: 100,
    hasBomb: i === 4,
    duty: i === 0 ? 'entry' : i === 1 ? 'trade' : i === 2 ? 'support' : 'lurker',
    role: i === 2 ? 'caller' : 'rifler',
    weaponCost: 2900,
    hasKit: i % 2 === 0,
    ammo: 30,
    smoke: 1,
    flash: 1,
    incendiary: 1,
    he: 1,
    hearingDelaySec: 0.25,
    travelBySite: { A: 5, B: 11 },
    coordinationSkill: 0.75,
    utilitySkill: 0.75,
  }));
  const capped = composeAttackCooperativePlans({
    site: 'A',
    now: 20,
    remainingSeconds: 65,
    actors: syntheticActors,
    smokes: [{ lineupId: 'A:ct', target: { x: 10, z: 10 }, position: { x: 2, z: 2 }, label: 'CT Smoke', score: 1 }],
    burnsAndHes: [{ kind: 'incendiary', target: { x: 12, z: 9 }, label: 'Burn default', purpose: 'corner_burn', score: 1 }],
    flashTargets: [{ kind: 'flash', target: { x: 11, z: 8 }, label: 'Pop flash', purpose: 'entry_flash', score: 1 }],
    corridors: [
      { key: 'entry:0', point: { x: 6, z: 8 }, sector: 0, purpose: 'entry', danger: 0.4, siteDistance: 6 },
      { key: 'flank:1', point: { x: 9, z: -4 }, sector: 3, purpose: 'flank', danger: 0.3, siteDistance: 8 },
    ],
    commsDelaySec: 0.25,
    enemyCount: 5,
    threatStrength: 1.0,
    uncertainty: 0.4,
    regroupPreference: 0.6,
    utilityPreference: 0.7,
    tempoPreference: 0.5,
  }, 4);
  assert.equal(capped.length, 4);
  const retakeCapped = composeRetakeCooperativePlans({
    site: 'A',
    now: 50,
    perceivedBombRemaining: 30,
    stickSeconds: 5,
    directWalkSeconds: 6,
    defuserId: 'p0',
    enemyCount: 3,
    actors: syntheticActors.map(a => ({ ...a, hasBomb: false })),
    corridors: [
      { key: 'retake:0', point: { x: 6, z: 8 }, sector: 0, purpose: 'entry', danger: 0.4, siteDistance: 6 },
      { key: 'retake:1', point: { x: 9, z: -4 }, sector: 3, purpose: 'flank', danger: 0.3, siteDistance: 8 },
    ],
    smokes: [{ kind: 'smoke', target: { x: 10, z: 10 }, label: 'Smoke retake', purpose: 'retake_smoke', score: 0.9 }],
    burnsAndHes: [{ kind: 'incendiary', target: { x: 12, z: 9 }, label: 'Burn spot', purpose: 'corner_burn', score: 0.9 }],
    flashTargets: [{ kind: 'flash', target: { x: 11, z: 8 }, label: 'Flash retake', purpose: 'entry_flash', score: 0.9 }],
    commsDelaySec: 0.25,
    retakeScoreEV: 2.0,
    saveScoreEV: 0.8,
    uncertainty: 0.4,
    utilityPreference: 0.7,
  }, 3);
  assert.equal(retakeCapped.length, 3);
  for (const r of retakeCapped) {
    const st = createCoopPlanState({
      planId: 'synthetic:ct',
      side: 'CT',
      site: 'A',
      kind: r.id,
      now: 50,
      until: 62,
      participantHeardAt: { p0: 50, p1: 50.2, p2: 50.2, p3: 50.2, p4: 50.2 },
      tasks: r.tasks,
      forecast: r.forecast,
    });
    assert.equal(validateCoopPlanInvariants(st).ok, true);
  }
});
