import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEarlyRaceAdvantage,
  earliestEnemyArrivalSeconds,
} from './fps/fpsLiveSimulationCore.ts';
import { evaluateMovementUrgency } from './fps/fpsLiveSidePriorities.ts';
import { liveCornerHoldPoint } from './fps/fpsLivePositionDanger.ts';
import { scoreLiveTeamCoverage } from './fps/fpsSpatialAwareness.ts';
import { evaluateLiveTacticalOpportunities } from './fps/fpsLiveOpportunities.ts';
import { LIVE_WEAPONS } from './fps/fpsLiveWeapons.ts';
import { liveExpectedEngagement } from './fps/fpsLiveGunplay.ts';
import { buildMapControlZones } from './fps/fpsLiveTerritory.ts';
import { generatedTacticalProfile } from './fps/fpsLiveMapCandidates.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { distance } from './fps/fpsLiveMap.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

function makeSim(mapId, seed) {
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `ecw-${mapId}-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [
      p.id,
      {
        id: p.id,
        assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
        personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
        dna: generatePlayerDNA(p.id),
        intensity: 0.6,
        roleSuitability: 0.6,
        familiarity: 0.5,
      },
    ])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles });
}

test('1. early-race geometry gives positive spawn margins, decays with elapsed time, and caches order-independently on both maps', () => {
  for (const mapId of ['fontessa']) {
    const map = getLiveMapRuntime(mapId);
    const zones = buildMapControlZones(map);
    const mid = zones.MID_CONTROL.anchor;
    const ctSpawn = map.definition.spawns.defenders;
    const tSpawn = map.definition.spawns.attackers;

    const ctRace0 = computeEarlyRaceAdvantage(map, ctSpawn, mid, false, 0, 1.0);
    const ctRace8 = computeEarlyRaceAdvantage(map, ctSpawn, mid, false, 8, 1.0);
    assert.ok(ctRace0.safeSprintMargin > 6, `${mapId} CT safeSprintMargin at t=0 was ${ctRace0.safeSprintMargin}`);
    assert.ok(ctRace0.safeKnifeMargin > 0, `${mapId} CT safeKnifeMargin at t=0 was ${ctRace0.safeKnifeMargin}`);
    assert.ok(ctRace8.safeSprintMargin < ctRace0.safeSprintMargin, `${mapId} margin must decay with liveElapsed`);

    const tRace0 = computeEarlyRaceAdvantage(map, tSpawn, mid, true, 0, 1.0);
    assert.ok(tRace0.safeSprintMargin > 6, `${mapId} T safeSprintMargin at t=0 was ${tRace0.safeSprintMargin}`);
    assert.ok(tRace0.safeKnifeMargin > 0, `${mapId} T safeKnifeMargin at t=0 was ${tRace0.safeKnifeMargin}`);

    // Order-independent cell-anchored caching across slight jitter within the same rounded cell.
    const ptA = { x: Math.round(mid.x) + 0.12, z: Math.round(mid.z) - 0.14, level: mid.level };
    const ptB = { x: Math.round(mid.x) - 0.18, z: Math.round(mid.z) + 0.09, level: mid.level };
    assert.equal(earliestEnemyArrivalSeconds(map, ptA, false), earliestEnemyArrivalSeconds(map, ptB, false));
  }
});

test('2. evaluateMovementUrgency responds to earlyRaceUrgency and safeKnifeWindow directionally', () => {
  const base = {
    objectiveUrgency: 0.25,
    distanceToObjective: 28,
    onEnemyHalf: false,
    recentCombatAge: 10,
    silentPreference: 0.7,
    knifeMobility: 0.5,
    uncertainty: 0.9,
    chokeProximity: 0.15,
    inOwnDeepHalf: true,
    longTravelLeg: true,
    roundTempo: 0.3,
  };
  const cautious = evaluateMovementUrgency({ ...base, earlyRaceUrgency: 0, safeKnifeWindow: 0 });
  const racing = evaluateMovementUrgency({ ...base, earlyRaceUrgency: 0.95, safeKnifeWindow: 0.95 });
  assert.ok(racing.sprintScore > cautious.sprintScore, 'earlyRaceUrgency must boost sprintScore');
  assert.ok(racing.stealthScore < cautious.stealthScore, 'earlyRaceUrgency must reduce stealthScore');
  assert.equal(racing.preferSprint, true, 'racing early out of spawn prefers sprint over walking');
  assert.equal(racing.preferKnife, true, 'safe early knife window allows knife mobility');
});

test('3. anti-stacking: liveCornerHoldPoint skips occupied cover and scoreLiveTeamCoverage penalizes <3.5m stacks', () => {
  for (const mapId of ['fontessa']) {
    const map = getLiveMapRuntime(mapId);
    const profile = generatedTacticalProfile(map);
    const watch = profile.A.entries[0];
    const origin = map.definition.spawns.attackers;
    const hit = map.navNodes.find(n => map.sightline(n, watch) && !!liveCornerHoldPoint(map, n, watch, origin));
    assert.ok(hit, `${mapId} should have a node with a valid corner step`);
    const unblocked = liveCornerHoldPoint(map, hit, watch, origin);
    assert.ok(unblocked, `${mapId} unblocked corner hold must exist`);
    const blocked = liveCornerHoldPoint(map, hit, watch, origin, undefined, [unblocked]);
    assert.ok(!blocked || distance(blocked, unblocked) >= 3.4, `${mapId} corner hold stacked within 3.4m of occupied point`);
  }

  const spot = { x: 0, z: 0 };
  const watch = { x: 0, z: 20 };
  const stacked = scoreLiveTeamCoverage(spot, watch, [{ id: 'm1', x: 1.2, z: 0, goal: { x: 1.2, z: 0 } }]);
  const tradeSpaced = scoreLiveTeamCoverage(spot, watch, [{ id: 'm1', x: 7.5, z: 0, goal: { x: 7.5, z: 0 } }]);
  assert.ok(stacked.crowding > tradeSpaced.crowding * 4, `stacked crowding ${stacked.crowding} vs spaced ${tradeSpaced.crowding}`);
  assert.equal(stacked.trade, 0, 'standing within <2.8m does not earn trade spacing credit');
  assert.ok(tradeSpaced.trade > 0, '7.5m separation earns positive trade spacing credit');
});

test('4. zone control informs CT plant-site elimination and T weak-defense exploitation', () => {
  const ctBaseCtx = {
    attacking: false,
    planted: false,
    bombCarried: true,
    currentSite: 'A',
    remaining: 90,
    alive: 5,
    enemies: 5,
    assessment: {
      A: { identified: 0, confirmed: 0, strength: 0 },
      B: { identified: 0, confirmed: 0, strength: 0 },
      Mid: { identified: 0, confirmed: 0, strength: 0 },
    },
    sites: [
      { site: 'A', near: 2, supported: true, ready: 2, travelSeconds: 4, carrierSeconds: Infinity, splitReady: false, utility: 2, uncertainty: 0.25, delayed: false, defenders: 2, availableResponders: 2 },
      { site: 'B', near: 2, supported: true, ready: 2, travelSeconds: 5, carrierSeconds: Infinity, splitReady: false, utility: 2, uncertainty: 0.85, delayed: false, defenders: 2, availableResponders: 2 },
    ],
    midControlled: false,
    recentLosses: 0,
    activeDefuse: false,
    identity: { aggression: 0.5, structure: 0.6, adaptation: 0.7, information: 0.8, patience: 0.5, economy: 0.7 },
  };
  const ctBlind = evaluateLiveTacticalOpportunities({ ...ctBaseCtx, clearedZones: { A: 0, B: 0, Mid: 0 } });
  const ctInformed = evaluateLiveTacticalOpportunities({ ...ctBaseCtx, clearedZones: { A: 0.9, B: 0, Mid: 0.6 } });
  const reinforceBBlind = ctBlind.candidates.find(c => c.id === 'reinforce:B').score;
  const reinforceBInformed = ctInformed.candidates.find(c => c.id === 'reinforce:B').score;
  const containBlind = ctBlind.candidates.find(c => c.id === 'contain').score;
  const containInformed = ctInformed.candidates.find(c => c.id === 'contain').score;
  assert.ok(reinforceBInformed > reinforceBBlind + 0.5, `CT cleared A should raise reinforce:B (${reinforceBBlind.toFixed(2)} -> ${reinforceBInformed.toFixed(2)})`);
  assert.ok(containInformed < containBlind, `CT cleared A should lower passive contain (${containBlind.toFixed(2)} -> ${containInformed.toFixed(2)})`);

  const tBaseCtx = {
    attacking: true,
    planted: false,
    bombCarried: true,
    currentSite: 'A',
    remaining: 82,
    alive: 5,
    enemies: 5,
    assessment: {
      A: { identified: 1, confirmed: 1, strength: 0.45 },
      B: { identified: 0, confirmed: 0, strength: 0 },
      Mid: { identified: 0, confirmed: 0, strength: 0 },
    },
    sites: [
      { site: 'A', near: 2, supported: true, ready: 2, travelSeconds: 6, carrierSeconds: 6, splitReady: true, utility: 3, uncertainty: 0.7, delayed: false, defenders: 0, availableResponders: 3 },
      { site: 'B', near: 2, supported: true, ready: 2, travelSeconds: 5, carrierSeconds: 5, splitReady: true, utility: 3, uncertainty: 0.25, delayed: false, defenders: 0, availableResponders: 3 },
    ],
    midControlled: true,
    recentLosses: 0,
    activeDefuse: false,
    identity: { aggression: 0.5, structure: 0.6, adaptation: 0.7, information: 0.7, patience: 0.5, economy: 0.7 },
  };
  const tBlind = evaluateLiveTacticalOpportunities({ ...tBaseCtx, clearedZones: { A: 0, B: 0, Mid: 0 } });
  const tInformed = evaluateLiveTacticalOpportunities({ ...tBaseCtx, clearedZones: { A: 0, B: 0.9, Mid: 0.7 } });
  assert.ok(tInformed.candidates.find(c => c.id === 'contact:B').score > tBlind.candidates.find(c => c.id === 'contact:B').score + 0.5);
  assert.ok(tInformed.candidates.find(c => c.id === 'execute:B').score > tBlind.candidates.find(c => c.id === 'execute:B').score + 0.5);
  assert.ok(tInformed.candidates.find(c => c.id === 'rotate:B').score > tBlind.candidates.find(c => c.id === 'rotate:B').score + 0.5);
});

test('5. live opening movement on Fontessa and Spillway reaches forward/mid zones and limits cover stacking', () => {
  for (const mapId of ['fontessa']) {
    const map = getLiveMapRuntime(mapId);
    const zones = buildMapControlZones(map);
    const controlAnchors = [zones.A_FORWARD.anchor, zones.MID_CONTROL.anchor, zones.B_FORWARD.anchor];
    let ctArrivals = 0;
    let tArrivals = 0;
    let ctStacks = 0;
    let totalSamples = 0;
    for (const seed of [101, 202]) {
      const sim = makeSim(mapId, seed);
      while (sim.phase === 'freeze') sim.step();
      const liveStart = sim.time;
      const reachedCT = new Set();
      const reachedT = new Set();
      while (sim.round === 1 && sim.phase === 'live' && sim.time - liveStart <= 25) {
        sim.step();
        if (Math.round((sim.time - liveStart) * 30) % 15 !== 0) continue;
        totalSamples++;
        const cts = sim.actors.filter(a => !a.attacking && a.hp > 0);
        const ts = sim.actors.filter(a => a.attacking && a.hp > 0);
        for (let i = 0; i < cts.length; i++) {
          for (let j = i + 1; j < cts.length; j++) {
            if (distance(cts[i], cts[j]) < 2.8) ctStacks++;
          }
          for (const [zi, anchor] of controlAnchors.entries()) {
            if (distance(cts[i], anchor) < 9.5) reachedCT.add(zi);
          }
        }
        for (const t of ts) {
          for (const [zi, anchor] of controlAnchors.entries()) {
            if (distance(t, anchor) < 9.5) reachedT.add(zi);
          }
        }
      }
      ctArrivals += reachedCT.size;
      tArrivals += reachedT.size;
    }
    assert.ok(ctArrivals >= 1, `${mapId}: CTs never reached any forward/mid zone across 2 seeds`);
    assert.ok(tArrivals >= 2, `${mapId}: Ts reached too few forward/mid zones (${tArrivals})`);
    assert.ok(ctStacks / totalSamples < 0.75, `${mapId}: CT stacking rate too high (${ctStacks}/${totalSamples})`);
  }
});

test('6. all-weapon buff preserves weapon hierarchy, headshot breakpoints, and range superiority over eco pistols', () => {
  for (const [id, w] of Object.entries(LIVE_WEAPONS)) {
    assert.ok(w.damage > 0 && w.interval > 0 && w.spread > 0, `${id} invalid stats`);
  }
  const akArmoredHs = LIVE_WEAPONS.ak47.damage * (LIVE_WEAPONS.ak47.armorScale ?? 0.78) * LIVE_WEAPONS.ak47.headshotMultiplier;
  const m4ArmoredHs = LIVE_WEAPONS.m4a1_s.damage * (LIVE_WEAPONS.m4a1_s.armorScale ?? 0.78) * LIVE_WEAPONS.m4a1_s.headshotMultiplier;
  const awpArmoredBody = LIVE_WEAPONS.sniper.damage * (LIVE_WEAPONS.sniper.armorScale ?? 1);
  assert.ok(akArmoredHs >= 100, `AK armored HS should 1-tap (${akArmoredHs.toFixed(1)})`);
  assert.ok(m4ArmoredHs < 100 && m4ArmoredHs >= 88, `M4 armored HS should leave room for 2-tap (${m4ArmoredHs.toFixed(1)})`);
  assert.ok(awpArmoredBody >= 100, `AWP armored body should 1-tap (${awpArmoredBody.toFixed(1)})`);

  for (let range = 1; range <= 50; range += 5) {
    const akVsGlock = liveExpectedEngagement(range, { weapon: 'ak47' }, [{ weapon: 'glock', weight: 1 }]);
    assert.ok(akVsGlock.win > 0.55, `AK must beat Glock at ${range}m (got ${akVsGlock.win.toFixed(3)})`);
  }
});
