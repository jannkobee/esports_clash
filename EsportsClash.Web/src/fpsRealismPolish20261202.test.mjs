import assert from 'node:assert/strict';
import test from 'node:test';
import { scoreCs2MatchRealism } from './fps/fpsCs2Scoring.ts';
import { buyLiveTeam } from './fps/fpsLiveEconomy.ts';
import { LIVE_HE_RULES, LIVE_UTILITY_RULES } from './fps/fpsLiveGrenades.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { distance, FONTESSA_MAP_RUNTIME as map } from './fps/fpsLiveMap.ts';
import { recordLiveMotion } from './fps/fpsLiveAnticipation.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { evaluateFollowVsSpread, evaluateTradeResponse } from './fps/fpsLiveSidePriorities.ts';
import { rankLiveTacticalPlays } from './fps/fpsLiveTacticalMind.ts';
import { evaluateRetakeCohesion, scoreLiveTeamCoverage } from './fps/fpsSpatialAwareness.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

function makeSim(mapId = 'fontessa', seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `pol-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 74, sniping: 74, entry: 74, utility: 74, positioning: 74, shotcalling: 74 },
  }));
  const blue = cards.slice(0, 5);
  const red = cards.slice(5);
  return new FpsLiveSimulation(blue, red, seed, createFpsIdentityContext(blue, red), { mapId });
}

test('1. Upgraded 8-pillar CS2 reality scorecard keeps 7-pillar compatibility and flags traffic/spacing/utility gaps', () => {
  const base7 = {
    tWinPct: 49,
    plantRatePct: 58,
    avgRoundSeconds: 64,
    postPlantTWinPct: 62,
    detonationShareOfPlantsPct: 45,
    manDownCtDefusePct: 0,
    carrierMedAllyDistM: 5.0,
    carrierIsolatedDeathRatePct: 8,
    tTradedPct: 24,
    ctTradedPct: 21,
    avgPlayerKastPct: 71,
    ctEmpty4PlusOnPlantPct: 0,
    ctRetakeTrickleRatePct: 12,
    ctPostPlantSavePct: 24,
    evenOrUpCtSavePct: 0,
    avgPlayerAdr: 81,
    killsPerRound: 6.7,
    staresPer100Engagements: 0.3,
    timeToFirstDamageP50Ms: 390,
    whiffRatePct: 1.0,
    hsKillPct: 46,
    counterStrafePct: 84,
    smokeAchievedPct: 86,
    incendiaryAchievedPct: 90,
    flashAchievedPct: 40,
    teamFlashPct: 0.5,
    heAchievedPct: 55,
    utilAdrPerPlayer: 10.5,
    ctFarRetakeSprintPct: 88,
    ctFarRetakeKnifePct: 24,
    stuckEpisodes: 0,
    teamKills: 0,
    postRoundKills: 0,
    stepMsP50: 0.85,
  };
  const legacy = scoreCs2MatchRealism(base7);
  assert.equal(legacy.pillars.length, 7);
  assert.ok(legacy.overall >= 98, `expected legacy Tier-1 >= 98, got ${legacy.overall}`);

  const full8 = scoreCs2MatchRealism({
    ...base7,
    utilityThrownPerRound: 12.5,
    blockedMovePct: 3.2,
    goalReversalsPerRound: 12,
    sameLaneClusteringPct: 5.5,
    quietTripleRatePct: 0.0,
    meanMapSpreadZones: 3.2,
    tacticalOptionDiversity: 24,
    forecastAnticipationPct: 38,
    macroVarietyCount: 8,
  });
  assert.equal(full8.pillars.length, 8);
  assert.equal(full8.pillars[7].id, 'tactical');
  assert.ok(full8.overall >= 98, `expected upgraded 8-pillar Tier-1 >= 98, got ${full8.overall}`);

  const degraded = scoreCs2MatchRealism({
    ...base7,
    utilityThrownPerRound: 1.5,
    blockedMovePct: 18,
    goalReversalsPerRound: 105,
    sameLaneClusteringPct: 26,
    quietTripleRatePct: 8,
    meanMapSpreadZones: 1.4,
    tacticalOptionDiversity: 3,
    forecastAnticipationPct: 2,
    macroVarietyCount: 2,
  });
  assert.ok(degraded.overall < full8.overall - 15, `expected degraded traffic/macro/spacing to drop score sharply (${degraded.overall} vs ${full8.overall})`);
  assert.ok(degraded.pillars[7].score < 15, `expected degraded tactical pillar < 15, got ${degraded.pillars[7].score}`);
  assert.ok(degraded.weakestMetrics.some((w) => w.key === 'goalReversalsPerRound' && w.score < 20));
});

test('2. Authentic CS2 HE armored damage, unmitigated fire DPS, and balanced full-buy HE/incendiary access', () => {
  const sim = makeSim('fontessa', 101);
  Object.assign(sim, { phase: 'live', time: 20, remaining: 90 });
  const attacker = sim.actors[5];
  const victim = sim.actors[0];
  Object.assign(attacker, { hp: 100, armor: 100 });
  Object.assign(victim, { hp: 100, armor: 100 });

  // Point-blank CS2 HE against armored enemy should deal ~57 damage (single 0.62 armor scale, never double-discounted to ~45).
  sim.damage(attacker, victim, LIVE_HE_RULES.maxDamage, false, 'he', false);
  const heDealt = 100 - victim.hp;
  assert.ok(heDealt >= 54 && heDealt <= 61, `expected CS2 armored HE ~57 dmg, got ${heDealt}`);

  // CS2 fire ignores Kevlar armor (40 DPS * 0.25s = 10 dmg per tick).
  victim.hp = 100;
  sim.damage(attacker, victim, LIVE_UTILITY_RULES.fireDamagePerSecond * 0.25, false, 'incendiary', false);
  const fireTick = 100 - victim.hp;
  assert.equal(fireTick, 10, `expected unmitigated 10 dmg fire tick, got ${fireTick}`);

  // Full-buy CT squad buys HEs across riflers, callers, and snipers while funding defuse kits.
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const squad = ['entry', 'trade', 'sniper', 'support', 'caller'].map((role, i) => ({
    id: `ct-${i}`,
    role,
    cash: 5800,
    weapon: 'usp_s',
    sidearm: 'usp_s',
    armor: 0,
    kit: false,
    flash: 0,
    smoke: 0,
    incendiary: 0,
    he: 0,
    attacking: false,
  }));
  const buy = buyLiveTeam(squad, plan, 5, 0, false);
  const heCount = buy.players.reduce((s, p) => s + p.he, 0);
  assert.ok(heCount >= 3, `expected >= 3 HEs on full-buy CT squad, got ${heCount}`);
  assert.ok(buy.players.some((p) => p.kit), 'expected CT kit funded');
});

test('3. Lawful motion-led utility targeting leads moving contacts and prepareFlashTeam turns teammates away cleanly', () => {
  const sim = makeSim('fontessa', 101);
  Object.assign(sim, { phase: 'live', time: 20, remaining: 90 });
  const thrower = sim.actors[0];
  const ally = sim.actors[1];
  const origin = map.safePoint(authoredTactics(map).mid.control);
  Object.assign(thrower, { ...origin, hp: 100, yaw: 0 });
  Object.assign(ally, { x: origin.x + 2.5, z: origin.z, level: origin.level, hp: 100, yaw: 0, watchPoint: { x: 0, z: -20 } });

  const c1 = {
    key: 'enemy:pol-5', enemyId: 'pol-5', observerId: thrower.id, source: 'sight',
    x: origin.x, z: origin.z - 6, level: origin.level, observed: 19.3, confidence: 0.96, uncertainty: 0.5,
  };
  const c2 = {
    key: 'enemy:pol-5', enemyId: 'pol-5', observerId: thrower.id, source: 'sight',
    x: origin.x, z: origin.z - 4.2, level: origin.level, observed: 19.8, confidence: 0.96, uncertainty: 0.5,
  };
  recordLiveMotion(thrower.motionSamples, c1, thrower.id);
  recordLiveMotion(thrower.motionSamples, c2, thrower.id);
  const predicted = sim.predictUtilityLanding(thrower, c2, 1.0);
  assert.ok(predicted.z > c2.z + 0.5, `expected HE lead ahead of moving contact (z=${predicted.z} vs ${c2.z})`);

  // prepareFlashTeam opens flashWindow strictly AFTER detonation and preserves pre-pop watchPoint.
  const pop = { x: origin.x, y: map.terrain.groundHeight(origin) + 1.6, z: origin.z + 8, detonateAt: sim.time + 1.5 };
  const oldWatch = { ...ally.watchPoint };
  sim.prepareFlashTeam(thrower, pop);
  assert.ok(ally.lookAwayStarts !== undefined && ally.lookAwayStarts <= pop.detonateAt - 0.65);
  assert.ok(ally.flashWindow && ally.flashWindow.opens > pop.detonateAt, 'flashWindow must open strictly after pop');
  assert.deepEqual(ally.watchPoint, oldWatch, 'prepareFlashTeam must not point ally watchPoint into the pop before detonation');
  const safeYaw = sim.flashSafeYaw(ally);
  const bearing = Math.atan2(pop.x - ally.x, pop.z - ally.z);
  const delta = Math.abs(Math.atan2(Math.sin(safeYaw - bearing), Math.cos(safeYaw - bearing)));
  assert.ok(delta >= Math.PI * 0.70, `expected flashSafeYaw >= 126 deg away, got ${(delta * 180 / Math.PI).toFixed(1)} deg`);
});

test('4. Trade-ring geometry, death-call refrags, and retake staging cohesion favor supported pairs over solo trickling', () => {
  const watch = { x: 0, z: 0 };
  const mate = { id: 'ct-1', x: 0, z: 10, goal: { x: 0, z: 10 }, watchPoint: watch };
  const tradeSpot = { x: 7.5, z: 10 };
  const isolatedSpot = { x: 24, z: 10 };
  const tradeCov = scoreLiveTeamCoverage(tradeSpot, watch, [mate]);
  const isoCov = scoreLiveTeamCoverage(isolatedSpot, watch, [mate]);
  assert.ok(tradeCov.trade > isoCov.trade + 0.35, `expected 7.5m partner to have strong trade ring (${tradeCov.trade} vs ${isoCov.trade})`);
  assert.equal(tradeCov.crowding, 0, '7.5m trade ring must not register crowding');

  const belief = { remaining: 2, pockets: [], area: { A: 0, B: 0, Mid: 0 }, signal: { A: 0, B: 0, Mid: 0 }, pressureAt: () => 0 };
  const ranked = rankLiveTacticalPlays(
    [
      { key: 'trade-cross', kind: 'hold', point: tradeSpot, watch, area: 'A', intent: '' },
      { key: 'far-iso', kind: 'hold', point: isolatedSpot, watch, area: 'A', intent: '' },
    ],
    {
      actor: { x: 15, z: 10, hp: 100, weapon: 'm4a1_s' },
      allies: [mate],
      belief,
      routeTo: (pt) => ({ path: [pt], distance: 8, seconds: 2, exposure: 0 }),
      baseValue: () => 0.5,
      remaining: 70,
      initiative: 0.5,
      discipline: 0.7,
      crossfire: 0.6,
    },
    { sightline: () => true, walkable: () => true, movementSegmentClear: () => true },
  );
  assert.equal(ranked[0].play.key, 'trade-cross');

  // Same-sector death refrag responds at 2.4s ETA, while >3.6s wall-blocked sprint stays rejected.
  const refrag = evaluateTradeResponse({
    etaSeconds: 2.4, hasDirectSightline: false, weaponRangeFit: 0.85, hp: 80,
    pairedWithVictim: false, sameSector: true, isAnchorHoldingOtherThreat: false,
    tradingSkill: 0.65, synchronizedPeek: 0.6, aggression: 0.5, playDiscipline: 0.6, victimDied: true,
  });
  assert.equal(refrag.shouldRespond, true);
  const tooFar = evaluateTradeResponse({
    etaSeconds: 4.0, hasDirectSightline: false, weaponRangeFit: 0.9, hp: 100,
    pairedWithVictim: true, sameSector: true, isAnchorHoldingOtherThreat: false,
    tradingSkill: 0.8, synchronizedPeek: 0.8, aggression: 0.8, playDiscipline: 0.2, victimDied: true,
  });
  assert.equal(tooFar.shouldRespond, false);

  // Solo CT reaching planted site with ample clock stages for rotating teammates.
  const bomb = { ...map.definition.sites.A, remaining: 30, site: 'A' };
  const near = { id: 'ct-near', slot: 0, ...map.safePoint({ x: bomb.x + 12, z: bomb.z - 2 }), kit: false };
  const rot1 = { id: 'ct-rot1', slot: 1, ...map.safePoint({ x: bomb.x + 28, z: bomb.z }), kit: true };
  const rot2 = { id: 'ct-rot2', slot: 2, ...map.safePoint({ x: bomb.x + 32, z: bomb.z - 4 }), kit: false };
  const stage = evaluateRetakeCohesion({
    actor: near, allies: [near, rot1, rot2], defuserId: rot1.id, bomb, livingEnemies: 3,
    stagingPoints: authoredTactics(map).A.retakeStaging,
    traits: { teamCoordination: 0.65, teamStructure: 0.65, callerRegroupPreference: 0.55, playDiscipline: 0.6, soloInitiative: 0.45 },
  }, map);
  assert.equal(stage.shouldStage, true, 'solo CT with ample bomb slack should stage for rotating teammates');
});

test('5. Defense commitment retains active plays cleanly and follow-vs-spread continuity reduces flip-flopping', () => {
  const sim = makeSim('fontessa', 101);
  Object.assign(sim, { phase: 'live', time: 40, roundLiveAt: 10, remaining: 75 });
  const defenders = sim.actors.filter((a) => !a.attacking);
  for (const a of sim.actors) Object.assign(a, { hp: a.attacking ? 0 : 100, target: undefined, damageAt: -100, stuckFor: 0 });
  sim.actors.find((a) => a.attacking).hp = 100;
  const p = defenders[0];
  const hold = map.safePoint(authoredTactics(map).A.holds[0]);
  Object.assign(p, hold, { tacticalChoice: undefined });
  const free = sim.chooseDefensePosition(p, 'A', defenders, hold, hold, 'Hold A')?.key;
  assert.ok(free, 'a defender on site always has a play');
  // Property, not a pinned hold: commitment can only pull the choice toward the retained play; it keeps at least one
  // other play over the unretained best (a near-tie), and a prolonged physical stall releases every retained play.
  const keys = authoredTactics(map).A.holds.map((_, i) => `hold:A:${i}`).filter(k => k !== free);
  const choose = (key, stuckFor) => {
    const i = Number(key.split(':')[2]);
    Object.assign(p, hold, { stuckFor, tacticalChoice: { key, phase: 'defense', point: map.safePoint(authoredTactics(map).A.holds[i]), until: sim.time + 3 } });
    return sim.chooseDefensePosition(p, 'A', defenders, hold, hold, 'Hold A')?.key;
  };
  const kept = keys.map(k => [k, choose(k, 0)]);
  for (const [k, chosen] of kept) assert.ok([free, k].includes(chosen), `retaining ${k} moved the choice to unrelated ${chosen}`);
  assert.ok(kept.some(([k, chosen]) => chosen === k), `no retained play survived against ${free}: ${JSON.stringify(kept)}`);
  for (const k of keys) assert.equal(choose(k, 6), free, `a 6 s stall should release ${k}`);

  const baseCtx = {
    isPairedEntry: false, isTradeDuty: true, frontActive: true, sameLaneAlignment: 0.85,
    routeGapSeconds: 2.4, crowdingAtFront: 1, selectedIsSplitOrFlank: false, executing: false,
    tradingSkill: 0.6, packSpacing: 0.6, coordination: 0.6, soloInitiative: 0.72, freedom: 0.6,
  };
  const fresh = evaluateFollowVsSpread({ ...baseCtx, currentlyFollowing: false });
  const continuing = evaluateFollowVsSpread({ ...baseCtx, currentlyFollowing: true });
  assert.ok(continuing.followScore > fresh.followScore + 0.25, 'active follow should carry smooth continuity hysteresis');
});

test('6. Proactive bot traffic resolution glides around a stationary teammate ahead without freezing', () => {
  const sim = makeSim('fontessa', 101);
  const [p, mate] = sim.actors;
  const origin = map.safePoint(authoredTactics(map).mid.control);
  Object.assign(sim, { phase: 'live', time: 30, remaining: 80 });
  for (const a of sim.actors) a.hp = 0;
  Object.assign(p, origin, { hp: 100, target: undefined, peek: undefined, channel: 0, jump: false, utilityPreparation: undefined, speed: 3.8, vx: 0, vz: 3.8, jumpY: map.terrain.groundHeight(origin) });
  Object.assign(mate, origin, { x: origin.x, z: origin.z + 1.32, hp: 100, speed: 0, vx: 0, vz: 0, jumpY: p.jumpY, path: [] });

  let startedTraffic = false;
  let maxForward = 0;
  let deadTicks = 0;
  for (let tick = 0; tick < 60; tick++) {
    sim.time += 1 / 30;
    const wish = sim.learnedContactMotion(p, { x: 0, z: 4.2 }, [mate]);
    if (p.trafficChoice) startedTraffic = true;
    sim.applyMotion(p, wish, 1 / 30, 'run');
    maxForward = Math.max(maxForward, p.z - origin.z);
    if (p.speed < 0.03) deadTicks++;
  }
  assert.equal(startedTraffic, true, 'approaching a stationary teammate at 1.32m should proactively engage traffic resolution');
  assert.ok(maxForward > 0.6, `expected forward passing progress around teammate, got ${maxForward.toFixed(2)}m`);
  assert.ok(deadTicks < 10, `expected smooth pass without long dead-stop tail, got ${deadTicks} dead ticks`);
  assert.ok(distance(p, mate) >= 0.90, 'solid teammate separation must remain enforced');
});
