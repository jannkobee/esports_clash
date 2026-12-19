// 2026-12-06: CS2 utility buy limits & purposeful drops, safe map-derived smoke staging,
// relocated lineup release, smoke-occluded routing/play scoring, concealment smokes for any
// weapon class, and attribute/tendency-driven early aggression vs utility play.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buyLiveTeam, liveUtilityCount, LIVE_UTILITY_ROUND_BUY_LIMIT } from './fps/fpsLiveEconomy.ts';
import { planLiveSmokes, liveSmokeRequest } from './fps/fpsSmokePlanner.ts';
import { FONTESSA_MAP_RUNTIME, getFontessaExhibitionRuntime, distance } from './fps/fpsLiveMap.ts';
import { createLiveRoutePlanner } from './fps/fpsLivePlanning.ts';
import { buildLiveTacticalBelief, rankLiveTacticalPlays } from './fps/fpsLiveTacticalMind.ts';
import { emptyLiveIntel, rememberLiveIntel } from './fps/fpsLiveIntel.ts';
import { evaluateConcealmentSmokeScore } from './fps/fpsLiveSidePriorities.ts';
import { buildMapControlZones, composeFreeDefenseTerritory, createTeamTerritoryState } from './fps/fpsLiveTerritory.ts';
import { LIVE_SEED_DEFENSE_PLAYS } from './fps/fpsLivePlays.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';

const basePlan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };

test('1. buyLiveTeam obeys CS2 per-round purchase caps and never dumps surplus grenades on a full buy', () => {
  const mk = (i, role, cash, attacking, pre = {}) => ({
    id: `p-${i}`, role, cash, weapon: attacking ? 'ak47' : 'm4a1_s', armor: 100, kit: !attacking,
    flash: pre.flash ?? 0, smoke: pre.smoke ?? 0, incendiary: pre.incendiary ?? 0, he: pre.he ?? 0, attacking,
  });
  for (const attacking of [true, false]) {
    const rich = [mk(0, 'caller', 10000, attacking), mk(1, 'entry', 10000, attacking), mk(2, 'trade', 10000, attacking), mk(3, 'support', 10000, attacking), mk(4, 'lurker', 10000, attacking)];
    const res = buyLiveTeam(rich, basePlan, 5, 0, false);
    assert.equal(res.mode, 'full');
    for (const p of res.players) {
      assert.equal(p.utilityStock?.length ?? 0, 0, `${p.role}: full 4/4 squad must not dump surplus stock on the floor`);
      assert.ok(liveUtilityCount(p) <= 4);
      assert.ok(p.smoke <= LIVE_UTILITY_ROUND_BUY_LIMIT.smoke);
      assert.ok(p.he <= LIVE_UTILITY_ROUND_BUY_LIMIT.he);
      assert.ok(p.incendiary <= LIVE_UTILITY_ROUND_BUY_LIMIT.incendiary);
      assert.ok(p.flash <= LIVE_UTILITY_ROUND_BUY_LIMIT.flash);
    }

    // Survivor carrying a smoke (0 smokes bought this round) can buy 1 smoke for a broke teammate within CS2 limits.
    const mixed = [
      mk(0, 'caller', 9000, attacking, { smoke: 1 }),
      mk(1, 'entry', 200, attacking),
      mk(2, 'trade', 9000, attacking),
      mk(3, 'support', 9000, attacking),
      mk(4, 'lurker', 9000, attacking),
    ];
    const mixedRes = buyLiveTeam(mixed, basePlan, 5, 0, false);
    const totalStock = mixedRes.players.flatMap(p => p.utilityStock ?? []);
    assert.ok(totalStock.includes('smoke'), 'survivor with unspent smoke buy quota shares a smoke with broke entry');
    assert.ok(totalStock.length <= 4 - liveUtilityCount(mixedRes.players[1]), 'never buys more stock than teammates can carry');
    for (let i = 0; i < mixedRes.players.length; i++) {
      const before = mixed[i], after = mixedRes.players[i];
      for (const kind of ['smoke', 'he', 'incendiary', 'flash']) {
        const bought = (after[kind] - before[kind]) + (after.utilityStock ?? []).filter(k => k === kind).length;
        assert.ok(bought <= LIVE_UTILITY_ROUND_BUY_LIMIT[kind], `${after.role} exceeded CS2 round buy limit for ${kind}: ${bought}`);
      }
    }
  }
});

test('2. planned smokes on Fontessa and Exhibition stage strictly on the team own side of each target', () => {
  const purposes = [
    [true, 'opening', 'A'], [true, 'opening', 'B'], [true, 'control', 'Mid'],
    [true, 'execute', 'A'], [true, 'execute', 'B'],
    [false, 'opening', 'A'], [false, 'opening', 'B'], [false, 'control', 'Mid'],
  ];
  for (const rt of [FONTESSA_MAP_RUNTIME, getFontessaExhibitionRuntime()]) {
    for (const [attacking, purpose, area] of purposes) {
      const req = liveSmokeRequest(rt, attacking, purpose, area);
      const lineups = planLiveSmokes(rt, req);
      assert.ok(lineups.length >= 1, `${rt.id} ${attacking ? 'T' : 'CT'} ${purpose} ${area} planned at least one smoke`);
      const home = attacking ? rt.definition.spawns.attackers : rt.definition.spawns.defenders;
      const enemy = attacking ? rt.definition.spawns.defenders : rt.definition.spawns.attackers;
      const ax = enemy.x - home.x, az = enemy.z - home.z, alen = Math.hypot(ax, az) || 1;
      const proj = pt => ((pt.x - home.x) * ax + (pt.z - home.z) * az) / alen;
      for (const l of lineups) {
        assert.ok(distance(enemy, l.position) >= distance(enemy, l.target) + 1.4,
          `${rt.id} ${l.id}: staging (${l.position.x},${l.position.z}) must stay farther from enemy spawn than target (${l.target.x},${l.target.z})`);
        assert.ok(proj(l.position) <= proj(l.target) - 1.9,
          `${rt.id} ${l.id}: staging must stay behind target along spawn-to-spawn axis`);
        if (purpose === 'opening' || purpose === 'control') {
          assert.ok(distance(home, l.position) <= distance(enemy, l.position) + 4.1,
            `${rt.id} ${l.id}: ${purpose} smoke must stage on own half of map`);
        }
      }
    }
  }
});

test('3. move() aims and releases a relocated smoke lineup spot without stalling in Holding', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `reloc-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 85, positioning: 80, shotcalling: 75 },
  }));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 101, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), { mapId: 'fontessa' });
  Object.assign(sim, { phase: 'live', time: 25, roundLiveAt: 15, liveElapsed: 10, remaining: 105 });
  const p = sim.actors.find(a => a.attacking);
  const lineup = sim.roundSmokes.find(l => l.attacking && l.phase === 'opening') ?? sim.roundSmokes[0];
  const relocated = sim.map.navNodes.find(q => q.level === lineup.position.level &&
    distance(q, lineup.position) > 1 && distance(q, lineup.position) < 4 &&
    sim.map.movementSegmentClear(lineup.position, q) &&
    sim.utilityFor(p.team).plan('smoke', sim.utilityHandPoint(q, lineup.target), lineup.target,
      sim.map.terrain.groundHeight(q) + 1.55, sim.map));
  assert.ok(relocated, 'nearby reachable launch spot');
  assert.ok(distance(relocated, lineup.position) > 1.0, 'relocated launch spot differs from original lineup.position');
  Object.assign(p, {
    hp: 100, smoke: 1, x: relocated.x, z: relocated.z, level: relocated.level,
    groundY: sim.map.terrain.groundHeight(relocated), jumpY: sim.map.terrain.groundHeight(relocated),
    speed: 0, vx: 0, vz: 0, path: [], goal: relocated,
    smokeLineupId: lineup.id, smokeLineupSpot: relocated, smokeLineupGoal: relocated, smokeLineupUntil: sim.time + 10,
    smokeLineupRetryAt: 0, utilityAt: 0, utilityPreparation: undefined, reload: 0, weaponReady: 0, channel: 0,
    action: 'Holding',
  });
  sim.move(p, 1 / 30, false);
  assert.notEqual(p.action, 'Holding', 'arriving at relocated smokeLineupSpot must call aimSmokeLineup instead of stalling');
  assert.match(p.action, /smoke|Setting up|Finding/i);
});

test('4. active known smokes reduce perceived route exposure and raise crossing play safety', () => {
  const rt = FONTESSA_MAP_RUNTIME;
  const from = rt.safePoint({ x: -5, z: 8 });
  const dest = rt.safePoint({ x: 5, z: 8 });
  const watcher = rt.safePoint({ x: 0, z: 18 });
  const intel = emptyLiveIntel();
  rememberLiveIntel(intel, { key: 'mid-watcher', observerId: 'p0', source: 'sight', x: watcher.x, z: watcher.z, observed: 19.5, confidence: .95, uncertainty: 1.0 }, 20);
  const beliefs = [{ key: 'mid-watcher', observerId: 'p0', source: 'sight', x: watcher.x, z: watcher.z, observed: 19.5, confidence: .95, uncertainty: 1.0, certainty: .92, age: .5, radius: 1.5 }];
  const dryPlan = createLiveRoutePlanner(from, beliefs, 0, undefined, rt)(dest);
  const cloud = { id: 1, x: 0, z: 12.5, y: rt.terrain.groundHeight({ x: 0, z: 12.5 }) + 1.35, radius: 4.8, startedAt: 16, expires: 34 };
  const smokedPlan = createLiveRoutePlanner(from, beliefs, 0, undefined, rt, undefined, [cloud], 20)(dest);
  assert.ok(dryPlan.exposure > 0, `dry Mid crossing should register watcher exposure (got ${dryPlan.exposure})`);
  assert.ok(smokedPlan.exposure < dryPlan.exposure * .5, `smoke between watcher and Mid crossing must cut exposure (${smokedPlan.exposure.toFixed(2)} vs ${dryPlan.exposure.toFixed(2)})`);

  const belief = buildLiveTacticalBelief(rt, {
    now: 20, remaining: 5, attackers: true, roundElapsed: 8, clock: 100, memory: intel, confirmedDeaths: new Set(), clearedAt: () => -100,
  });
  const play = { key: 'cross:mid', kind: 'control', point: { x: 0, z: 8 }, watch: watcher, area: 'Mid', intent: 'Cross Mid' };
  const scoreFor = smokes => rankLiveTacticalPlays([play], {
    actor: { x: from.x, z: from.z, hp: 100, weapon: 'ak47' }, allies: [], belief,
    routeTo: createLiveRoutePlanner(from, beliefs, 0, undefined, rt, undefined, smokes, 20),
    baseValue: () => 1, remaining: 100, initiative: .5, discipline: .7, crossfire: .5, positioning: .8,
    knownSmokes: smokes, now: 20, earlyCaution: .6,
  }, rt)[0].score;
  assert.ok(scoreFor([cloud]) > scoreFor([]), 'active smoke occluding the watcher makes the crossing play more attractive');
});

test('5. concealment smoke scoring responds continuously to movement, attributes and tendencies for riflers', () => {
  const base = {
    moving: true, attacking: true, liveElapsed: 8, laneRange: 24, rangeDisadvantage: 0, enemyLongThreat: 0,
    uncheckedUncertainty: .85, crossingExposure: .75, teammatesCrossing: 1,
    utilitySkill: .5, positioningSkill: .5, visionDenial: .5, intentConcealment: .5, exposureMinimization: .5,
    openingUtility: .5, earlyAggression: .5, conservationPull: 0,
  };
  assert.equal(evaluateConcealmentSmokeScore({ ...base, moving: false }).shouldSmoke, false, 'stationary defender does not throw a movement smoke');
  const tactical = evaluateConcealmentSmokeScore({
    ...base, utilitySkill: .92, positioningSkill: .9, visionDenial: .85, intentConcealment: .85, exposureMinimization: .82, openingUtility: .8, earlyAggression: .25,
  });
  const aggressive = evaluateConcealmentSmokeScore({
    ...base, utilitySkill: .25, positioningSkill: .3, visionDenial: .25, intentConcealment: .2, exposureMinimization: .2, openingUtility: .2, earlyAggression: .9,
  });
  assert.ok(tactical.score > aggressive.score + .6, `tactical rifler (${tactical.score.toFixed(2)}) must value concealment smoke far above aggressive rifler (${aggressive.score.toFixed(2)})`);
  assert.equal(tactical.shouldSmoke, true, 'high-utility tactical rifler chooses to smoke exposed crossing');
  assert.equal(aggressive.shouldSmoke, false, 'low-utility aggressive rifler keeps rifle up for dry duel');
});

test('6. early CT territory pushes scale across seeds with aggression vs positioning/utility caution', () => {
  const zones = buildMapControlZones(FONTESSA_MAP_RUNTIME);
  const makeAllies = (agg, posUtil) => ['A', 'A', 'B', 'B', 'A'].map((home, i) => ({
    id: `ct-${i}`, slot: i, home, hp: 100, weaponCategory: 'rifle', duty: i === 0 || i === 2 ? 'anchor' : 'trade',
    position: ['CT_ANCHOR_A', 'CT_FLEX', 'CT_ANCHOR_B', 'CT_ROTATOR', 'CT_IGL'][i],
    forward: agg, aggression: agg, lurking: .5,
    earlyAggression: agg, openingPick: agg, exposureMinimization: posUtil, utilitySkill: posUtil, positioningSkill: posUtil,
    hasSmoke: true, x: 0, z: 38,
  }));
  let aggPairs = 0, passivePairs = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const aTasks = composeFreeDefenseTerritory({
      zones, state: createTeamTerritoryState(0), allies: makeAllies(.85, .25),
      defensePlay: LIVE_SEED_DEFENSE_PLAYS.standard, enemyRead: { tier: 'full_buy', awpLikely: false, antiEcoWindow: false, lowUtilityLikely: false, stackLikely: false, estimatedAvgCash: 4500 },
      callerTendencies: { mapControlCalling: 55, informationDemand: 55, riskCalling: 55, leadFromFront: 55 },
      liveElapsed: 0, now: 0, roundSeed: seed * 37,
    });
    const pTasks = composeFreeDefenseTerritory({
      zones, state: createTeamTerritoryState(0), allies: makeAllies(.2, .9),
      defensePlay: LIVE_SEED_DEFENSE_PLAYS.standard, enemyRead: { tier: 'full_buy', awpLikely: false, antiEcoWindow: false, lowUtilityLikely: false, stackLikely: false, estimatedAvgCash: 4500 },
      callerTendencies: { mapControlCalling: 55, informationDemand: 55, riskCalling: 55, leadFromFront: 55 },
      liveElapsed: 0, now: 0, roundSeed: seed * 37,
    });
    if (aTasks.some(t => t.role === 'pair_lead')) aggPairs++;
    if (pTasks.some(t => t.role === 'pair_lead')) passivePairs++;
  }
  assert.ok(aggPairs > passivePairs, `aggressive CT squads (${aggPairs}/20) must launch more early crunches than methodical high-Utility/Positioning squads (${passivePairs}/20)`);
});

test('7. stepLiveDrops does not strip the bomb carrier of their smoke', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `carrier-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 },
  }));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 101, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), { mapId: 'fontessa' });
  Object.assign(sim, { phase: 'live', time: 25, roundLiveAt: 15, liveElapsed: 10, remaining: 95 });
  const ts = sim.actors.filter(a => a.attacking);
  const carrier = ts[0], mate = ts[1];
  for (const a of sim.actors) Object.assign(a, { hp: a === carrier || a === mate ? 100 : 0, nextSense: Infinity, nextThink: Infinity });
  const pos = sim.map.safePoint({ x: -18, z: -12 });
  const matePos = sim.map.safePoint({ x: -18, z: -9.5 });
  Object.assign(carrier, { ...pos, bomb: true, smoke: 1, flash: 0, he: 0, incendiary: 0, reload: 0, weaponReady: 0, channel: 0, lastDropAt: -100, damageAt: -100, seenAt: -100, lastShot: -100, utilityPreparation: undefined, handoff: undefined });
  Object.assign(mate, { ...matePos, bomb: false, smoke: 0, flash: 0, he: 0, incendiary: 0, reload: 0, weaponReady: 0, channel: 0, utilityPreparation: undefined, handoff: undefined });
  sim.stepLiveDrops();
  assert.equal(carrier.handoff, undefined, 'bomb carrier must keep their own smoke instead of handing it away');
  assert.equal(carrier.smoke, 1);
});
