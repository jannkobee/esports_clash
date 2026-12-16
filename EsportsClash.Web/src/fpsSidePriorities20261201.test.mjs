import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { evaluateLiveTacticalOpportunities } from './fps/fpsLiveOpportunities.ts';
import { buildMapControlZones, createTeamTerritoryState, evaluateEmptySpaceExpansion } from './fps/fpsLiveTerritory.ts';
import { planLivePostPlant } from './fps/fpsLivePlanning.ts';
import { evaluateCarrierAdvanceDecision, evaluateSidePhaseBrief, evaluateActionSaveValue, evaluateCombatCoverTradeoff, evaluateLiveLanePosition, evaluateLiveContactPosition, evaluateMovementUrgency, selectBestUtilityCandidate } from './fps/fpsLiveSidePriorities.ts';
import { canInvestigateLiveContact } from './fps/fpsLiveBrain.ts';
import { createProRoundTracker, evaluateProRound, recordProSideGoalOutcome } from './fps/fpsLiveProEvaluator.ts';
import { FONTESSA_MAP_RUNTIME, distance } from './fps/fpsLiveMap.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { emptyLiveIntel, rememberLiveIntel } from './fps/fpsLiveIntel.ts';
import { LIVE_RUN_SPEED } from './fps/fpsLiveMovement.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function makeSim(seed = 20261201, mapId = 'fontessa') {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `sp-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.6,
      familiarity: 0.6,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId });
  Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 5, liveElapsed: 25, remaining: 60, site: 'A' });
  sim.pendingBuys.clear();
  return sim;
}

test('lane coverage stays valuable under uncertainty and loses to stronger information elsewhere', () => {
  const quiet={localPressure:0,otherPressure:0,clearConfidence:0,coverage:.1,commitment:0,
    discipline:.7,initiative:.5,support:.3,orderWeight:0,travelCost:.6};
  const unknown=evaluateLiveLanePosition(quiet);
  assert.ok(unknown.hold>Math.max(unknown.check,unknown.rotate));
  const checked=evaluateLiveLanePosition({...quiet,clearConfidence:.8,coverage:.5});
  assert.ok(checked.check>checked.hold);
  const action=evaluateLiveLanePosition({...quiet,clearConfidence:.8,otherPressure:.9,support:.8});
  assert.ok(action.rotate>Math.max(action.hold,action.check));
  const contested=evaluateLiveLanePosition({...quiet,localPressure:.9,otherPressure:.5});
  assert.ok(contested.hold>contested.rotate);
});

test('a defender changes position from received evidence without using opponents behind the wall', () => {
  for(const map of ['fontessa']){
    const sim=makeSim(48,map);
    const defender=sim.actors.find(p=>!p.attacking);
    const sites=sim.map.definition.sites,hold=authoredTactics(sim.map).A.holds[0];
    Object.assign(defender,{...hold,hp:100,intel:emptyLiveIntel(),target:undefined});
    const choose=()=>sim.chooseDefensePosition(defender,'A',[defender],hold,hold,'Hold A');
    assert.equal(choose().kind,'hold');
    for(const enemy of sim.actors.filter(p=>p.attacking))Object.assign(enemy,sites.B);
    assert.equal(choose().kind,'hold','enemy movement alone gives the defender no information');
    sim.territory[defender.team].zones.A_FORWARD.clearedAt=sim.time;
    for(let i=0;i<3;i++)rememberLiveIntel(defender.intel,{...sites.B,key:`report-${i}`,enemyId:`reported-${i}`,
      observerId:'teammate',via:'teammate',source:'sight',observed:sim.time,confidence:.94,uncertainty:.8},sim.time);
    assert.equal(sim.map.intelArea(choose().point),'B',`${map}: the clear lane and fresh reports are enough to shift toward B`);
  }
});

test('an armed peek stays on a visible opportunity and can reset when the opportunity fades', () => {
  const context={visibleContact:1,confidence:.8,readiness:1,support:.6,danger:.1,health:.86,
    commitment:.7,initiative:.6,repeatCost:0,taskCost:0,returnMomentum:0};
  const visible=evaluateLiveContactPosition(context);
  assert.ok(visible.fight>Math.max(visible.peek,visible.reset));
  const unseen=evaluateLiveContactPosition({...context,visibleContact:0,commitment:0});
  assert.ok(unseen.peek>Math.max(unseen.fight,unseen.reset));
  const hurt=evaluateLiveContactPosition({...context,visibleContact:0,readiness:.1,danger:.9,health:.24,commitment:0});
  assert.ok(hurt.reset>Math.max(hurt.fight,hurt.peek));

  const sim=makeSim(49),player=sim.actors[0];
  Object.assign(player,{target:'visible-contact',seenAt:sim.time,contactAt:sim.time,hp:90,ammo:12,reload:0,
    equipped:player.weapon,weaponReady:0,damageAt:-100,underFireAt:-100,nextPeek:sim.time,
    peek:{home:{x:player.x,z:player.z},out:{x:player.x+1,z:player.z},back:false,until:sim.time+3,pause:sim.time,style:'shoulder'}});
  assert.equal(sim.peekShouldReturn(player),false,'the peek style does not force an immediate retreat');
  Object.assign(player,{seenAt:sim.time-3,damageAt:sim.time,hp:28,reload:1});
  assert.equal(sim.peekShouldReturn(player),true);
});

test('a contact check accounts for distance and forward progress on the current route', () => {
  const sim = makeSim(51);
  const player = sim.actors.find(actor => actor.attacking);
  for (const other of sim.actors) if (other !== player) other.hp = 0;
  sim.map = { ...sim.map, sightline: () => false };
  const offset = metres => ({ x: player.x, z: player.z + metres, level: player.level });
  const goal = offset(12);
  Object.assign(player, { goal, path: [offset(4), goal], vx: 0, vz: 0, weapon: 'ak47', equipped: 'ak47', ammo: 30,
    reload: 0, weaponReady: 0, underFireAt: -100, damageAt: -100, nextPeek: sim.time });
  const check = (metres, routeValue = .53) => {
    player.contact = offset(metres);
    return sim.shouldCheckRouteContact(player, player.contact, goal, 0, .95, routeValue);
  };

  assert.ok(check(24), 'a paused player can investigate the reported contact');
  assert.equal(check(52, .64), false, 'a distant report does not outweigh the route');
  player.vz = LIVE_RUN_SPEED;
  assert.equal(check(24), false, 'forward progress increases the cost of interrupting the route');
  assert.ok(check(8), 'a nearby contact can still interrupt forward movement');
});

test('rescoring a held angle renews the sightline cache without rerolling the aim', () => {
  const sim=makeSim(50),player=sim.actors[0];
  for(const other of sim.actors.slice(1))other.hp=0;
  let sightQueries=0;
  sim.map={...sim.map,sightline:()=>{sightQueries++;return true;}};
  Object.assign(player,{aimFocus:undefined,contact:undefined,watchPoint:{x:player.x+6,z:player.z},path:[]});
  sim.preAim(player,true);
  const focus=player.aimFocus, firstQueries=sightQueries;
  assert.ok(focus&&firstQueries>0);
  sim.time=focus.until+.03;
  sim.preAim(player,true);
  assert.equal(player.aimFocus,focus);
  assert.ok(sightQueries>firstQueries);
  const refreshedQueries=sightQueries;
  sim.time+=1/30;
  sim.preAim(player,true);
  assert.equal(sightQueries,refreshedQueries,'geometry gets reused within the renewed aim interval');
});

test('1. completePlant updates phase state cleanly (clears stale CT territoryTask/flankTiming and T smokeLineupId/flankTiming)', () => {
  const sim = makeSim(1);
  const ct = sim.actors.find(a => !a.attacking);
  const planter = sim.actors.find(a => a.attacking && a.bomb) ?? sim.actors.find(a => a.attacking);
  const mateT = sim.actors.find(a => a.attacking && a !== planter);
  Object.assign(planter, { bomb: true, x: -23, z: 20, hp: 100 });
  ct.territoryTask = {
    zoneId: 'B_DEEP', role: 'deep_flank', point: { x: 20, z: -10 },
    watch: { x: 0, z: -12 }, until: sim.time + 20, creep: true, reason: 'Deep flank',
  };
  sim.territory[ct.team].assignments.set(ct.id, ct.territoryTask);
  ct.flankTiming = { holdPoint: { x: 20, z: 0 }, targetPoint: { x: 0, z: -10 }, armedAt: 20, releaseUntil: 0, triggered: false, reason: 'flank' };
  mateT.smokeLineupId = 'opening-smoke-1';
  mateT.smokeLineupGoal = { x: -10, z: -10 };
  mateT.flankTiming = { holdPoint: { x: 10, z: -5 }, targetPoint: { x: 15, z: 10 }, armedAt: 20, releaseUntil: 0, triggered: false, reason: 'lurk' };

  sim.completePlant(planter, 'A');

  assert.equal(sim.bomb.status, 'planted');
  assert.equal(ct.territoryTask, undefined, 'CT territoryTask must clear on plant so retakers re-orient to the bomb');
  assert.equal(sim.territory[ct.team].assignments.has(ct.id), false);
  assert.equal(ct.flankTiming, undefined, 'CT flankTiming must clear on plant');
  assert.equal(mateT.smokeLineupId, undefined, 'T opening smoke lineup must clear on plant');
  assert.equal(mateT.flankTiming, undefined, 'T flankTiming must clear on plant');
});

test('2. Carrier advance decision preserves freedom: cautious carrier flows with pack, bold carrier or urgent clock advances directly', () => {
  const base = {
    remaining: 38, distanceToSite: 16, siteTravelSeconds: 4, siteAlreadyEntered: false,
    alliesClearedAhead: false, packAvailable: true, leadMoving: true, leadDistanceToSite: 12.5,
    rotating: false, breaching: false, bombProtection: 0.72, aggression: 0.4,
  };
  assert.equal(evaluateCarrierAdvanceDecision(base).mode, 'pack', 'disciplined carrier flows behind moving entry pack');
  const preferPack = evaluateCarrierAdvanceDecision({ ...base, packDetourSeconds: .2 });
  const detour = evaluateCarrierAdvanceDecision({ ...base, packDetourSeconds: 4 });
  assert.ok(preferPack.packScore > detour.packScore, 'cover from the pack is less valuable when it means backtracking');
  assert.equal(preferPack.mode, 'pack', 'nearby cover can still win');
  assert.equal(detour.mode, 'advance', 'an expensive detour can lose to the shorter plant route');
  assert.equal(
    evaluateCarrierAdvanceDecision({ ...base, bombProtection: 0.15, aggression: 0.95 }).mode,
    'advance',
    'bold/aggressive carrier retains freedom to advance directly',
  );
  assert.equal(
    evaluateCarrierAdvanceDecision({ ...base, remaining: 16 }).mode,
    'advance',
    'tight clock naturally shifts priority to planting directly',
  );
  assert.equal(
    evaluateCarrierAdvanceDecision({ ...base, leadMoving: false }).mode,
    'advance',
    'stalled teammate does not freeze the carrier',
  );
});

test('3. planLivePostPlant brings far off-site Ts within bomb defense range (<24m) and side phase brief shifts smoothly with clock', () => {
  const bomb = { x: -23, z: 21 };
  const farT = { x: 20, z: -18 };
  const res = planLivePostPlant(farT, 'A', bomb, 2, [], [{ x: -18, z: 16 }], 0.8, false, FONTESSA_MAP_RUNTIME);
  assert.ok(distance(res.point, bomb) < 24, `far T converges to post-plant defense <24m from bomb (got ${distance(res.point, bomb).toFixed(1)}m)`);
  assert.ok(distance(res.point, bomb) >= 3.5, 'post-plant hold stays off the bomb footprint');

  const earlyPost = evaluateSidePhaseBrief({ attacking: true, planted: true, remaining: 36, alive: 3, enemies: 3, heardDefuse: false, saving: false, distanceToObjective: 8, travelSeconds: 2 });
  const latePost = evaluateSidePhaseBrief({ attacking: true, planted: true, remaining: 10, alive: 3, enemies: 3, heardDefuse: false, saving: false, distanceToObjective: 8, travelSeconds: 2 });
  const defusePost = evaluateSidePhaseBrief({ attacking: true, planted: true, remaining: 10, alive: 3, enemies: 3, heardDefuse: true, saving: false, distanceToObjective: 8, travelSeconds: 2 });
  assert.ok(latePost.clockPlayValue > earlyPost.clockPlayValue + 0.3, 'T clock-play value rises smoothly as detonation approaches');
  assert.ok(defusePost.pressure > latePost.pressure + 0.3, 'hearing a defuse flips T priority back to contesting');
});

test('4. CT site coverage uses risk-vs-gain tradeoff: disciplined sole guard holds on mild noise, bold loose-team CT with strong read can gamble', () => {
  const zones = buildMapControlZones(FONTESSA_MAP_RUNTIME);
  const state1 = createTeamTerritoryState(5);
  const mildNoise = {
    A: { strength: 0, confirmed: 0, identified: 0, corroborated: false },
    B: { strength: 0.5, confirmed: 1, identified: 1, corroborated: false },
    Mid: { strength: 0, confirmed: 0, identified: 0, corroborated: false },
  };
  const disciplined = evaluateEmptySpaceExpansion({
    zones, state: state1,
    actor: { id: 'ct-a', home: 'A', position: 'CT_ANCHOR_A', duty: 'anchor', hp: 100, weaponCategory: 'rifle', x: -22, z: 24, forward: 0.5, lurking: 0.4, initiative: 0.5 },
    allies: [{ id: 'ct-a', home: 'A', x: -22, z: 24 }, { id: 'ct-b1', home: 'B', x: 22, z: 24 }, { id: 'ct-b2', home: 'B', x: 20, z: 20 }],
    assessment: mildNoise, advantage: 0, liveElapsed: 20, remaining: 75, now: 25, teamStructure: 0.75,
  });
  assert.equal(disciplined, undefined, 'disciplined sole site anchor keeps site covered on mild opposite noise');

  // Freedom check: a bold non-anchor on a loose team with strong corroborated opposite intel CAN gamble an expansion.
  const state2 = createTeamTerritoryState(5);
  const strongCommit = {
    A: { strength: 0, confirmed: 0, identified: 0, corroborated: false },
    B: { strength: 0.85, confirmed: 2, identified: 2, corroborated: true },
    Mid: { strength: 0.2, confirmed: 0, identified: 0, corroborated: false },
  };
  const gambler = evaluateEmptySpaceExpansion({
    zones, state: state2,
    actor: { id: 'ct-flex', home: 'A', position: 'CT_FLEX', duty: 'trade', hp: 100, weaponCategory: 'rifle', x: -22, z: 24, forward: 0.9, lurking: 0.85, initiative: 0.9 },
    allies: [{ id: 'ct-flex', home: 'A', x: -22, z: 24 }, { id: 'ct-b1', home: 'B', x: 22, z: 24 }, { id: 'ct-b2', home: 'B', x: 20, z: 20 }, { id: 'ct-b3', home: 'B', x: 18, z: 22 }],
    assessment: strongCommit, advantage: 0, liveElapsed: 20, remaining: 75, now: 25, teamStructure: 0.25,
  });
  assert.ok(gambler, 'bold loose-team flex with strong opposite commit retains freedom to gamble expansion');
});

test('5. CT retake vs. save uses continuous EV: saves negative-EV rifle 2v4, but pistol/match-point/even/aggressive teams freely retake', () => {
  const empty = () => ({ strength: 0, confirmed: 0, identified: 0, corroborated: false });
  const site = key => ({ site: key, near: 0, supported: false, ready: 2, travelSeconds: 5, carrierSeconds: 5, splitReady: false, utility: 1, uncertainty: 0.5, delayed: false, defenders: 1, availableResponders: 2 });
  const base = {
    attacking: false, planted: true, bombCarried: false, bombSite: 'A', currentSite: 'A',
    remaining: 32, defuseSeconds: 10, alive: 2, enemies: 4,
    assessment: { A: empty(), B: empty(), Mid: empty() }, sites: [site('A'), site('B')],
    midControlled: false, recentLosses: 0, activeDefuse: false,
    gearValueRatio: 0.98, roundStakes: 1.0,
    identity: { aggression: 0.45, structure: 0.7, adaptation: 0.5, information: 0.5, patience: 0.5, economy: 0.78 },
  };

  assert.equal(evaluateLiveTacticalOpportunities(base).selected.kind, 'save', 'disciplined rifle team saves a negative-EV 2v4');
  assert.equal(evaluateLiveTacticalOpportunities({ ...base, gearValueRatio: 0.1 }).selected.kind, 'retake', 'pistol round retakes because gear at risk is minimal');
  assert.equal(evaluateLiveTacticalOpportunities({ ...base, roundStakes: 2.2 }).selected.kind, 'retake', 'match-point / half-end stakes naturally override saving');
  assert.equal(evaluateLiveTacticalOpportunities({ ...base, alive: 2, enemies: 2 }).selected.kind, 'retake', 'even 2v2 retakes');
  assert.equal(evaluateLiveTacticalOpportunities({ ...base, activeDefuse: true }).selected.kind, 'retake', 'active defuse never saves');
  assert.equal(
    evaluateLiveTacticalOpportunities({ ...base, identity: { ...base.identity, aggression: 0.92, economy: 0.18 } }).selected.kind,
    'retake',
    'aggressive low-economy-care team retains freedom to attempt heroic 2v4 retake',
  );
});

test('6. Continuous movement urgency: clock pressure speeds safe travel while route threat keeps the rifle ready', () => {
  const base = {
    distanceToObjective: 36, onEnemyHalf: false, recentCombatAge: 20,
    silentPreference: 0.45, knifeMobility: 0.8, weaponReadyTravel: 0.5,
    uncertainty: 0, chokeProximity: 0, inOwnDeepHalf: true, longTravelLeg: true,
  };
  const relaxed = evaluateMovementUrgency({ ...base, objectiveUrgency: 0.1 });
  const pressured = evaluateMovementUrgency({ ...base, objectiveUrgency: 0.9 });
  const pressuredThroughUnknownChoke = evaluateMovementUrgency({
    ...base, objectiveUrgency: 0.9, uncertainty: 1, chokeProximity: 1,
  });
  assert.ok(pressured.sprintScore > relaxed.sprintScore, 'clock pressure continuously raises the sprint preference');
  assert.equal(pressured.preferKnife, true, 'a safe route can trade weapon readiness for urgent travel');
  assert.equal(pressuredThroughUnknownChoke.preferKnife, false, 'high route threat and uncertainty keep the rifle ready despite clock pressure');
});

test('7. Pro evaluator records side-goal outcomes into round feedback without scripting behavior', () => {
  const tracker = createProRoundTracker(4, [
    { id: 't1', name: 'Carrier', team: 'red' },
    { id: 'ct1', name: 'Saver', team: 'blue' },
  ]);
  recordProSideGoalOutcome(tracker, 't1', 'isolated_carrier_death');
  recordProSideGoalOutcome(tracker, 'ct1', 'disciplined_save');
  const reviews = evaluateProRound(tracker, 'red', { blue: 0.6, red: 0.6 });
  const tRev = reviews.find(r => r.playerId === 't1');
  const ctRev = reviews.find(r => r.playerId === 'ct1');
  assert.ok(tRev.advice.some(a => /bomb carrier/i.test(a)), 'isolated carrier death surfaces protective coaching feedback');
  assert.ok(ctRev.strengths.some(s => /rifle preservation/i.test(s)), 'disciplined save surfaces positive reinforcement');
});

test('8. Action save value, combat cover, contact investigation, and utility scoring adapt freely to player attributes', () => {
  // Action save stays legal without hard gates: 5v5 scores very low, 1v4 rifle shifts sharply with savePreference vs outnumberedRisk.
  const evenSave = evaluateActionSaveValue({
    attacking: true, planted: false, carryingBomb: false, teamCalledSave: false, defuseImpossible: false,
    alive: 5, enemies: 5, remaining: 60, hp: 100, weaponCost: 2950, isSniper: false, roundStakes: 1,
    teamEconomy: 0.7, savePreference: 0.7, sniperPreservation: 0.5, outnumberedRisk: 0.4, exitFrag: 0.5, seenEnemies: 0,
  });
  const cautious1v4 = evaluateActionSaveValue({
    attacking: true, planted: false, carryingBomb: false, teamCalledSave: false, defuseImpossible: false,
    alive: 1, enemies: 4, remaining: 24, hp: 45, weaponCost: 2950, isSniper: false, roundStakes: 1,
    teamEconomy: 0.85, savePreference: 0.85, sniperPreservation: 0.5, outnumberedRisk: 0.2, exitFrag: 0.5, seenEnemies: 0,
  });
  const heroic1v4 = evaluateActionSaveValue({
    attacking: true, planted: false, carryingBomb: false, teamCalledSave: false, defuseImpossible: false,
    alive: 1, enemies: 4, remaining: 24, hp: 45, weaponCost: 2950, isSniper: false, roundStakes: 1,
    teamEconomy: 0.2, savePreference: 0.15, sniperPreservation: 0.5, outnumberedRisk: 0.92, exitFrag: 0.5, seenEnemies: 0,
  });
  assert.ok(evenSave <= -3.4, `5v5 should have negligible save value (got ${evenSave})`);
  assert.ok(cautious1v4 > 0 && cautious1v4 > heroic1v4 + 1.5, 'cautious 1v4 values saving while heroic clutcher stays eager to fight');

  // Combat cover tradeoff: reloading or severely outnumbered retreats, committed duel with high outnumberedRisk fights.
  const reloadCover = evaluateCombatCoverTradeoff({
    hp: 80, ammo: 0, reloading: true, duelOpen: false, duelCommitScore: 0.2, seenCount: 1, knownNearby: 1,
    underFireFresh: true, pinnedUnderFire: false, recentDamageAge: 0.5, directNearThreat: true,
    timePressure: 0, contestingDefuse: false, postPlantDefending: false, decision: 'pressure',
    positioningSkill: 0.7, outnumberedRisk: 0.4, postShotReposition: 0.5, engagementShots: 3, lastShotAge: 0.4, acquiredAge: 1,
  });
  const committedFight = evaluateCombatCoverTradeoff({
    hp: 65, ammo: 20, reloading: false, duelOpen: true, duelCommitScore: 0.85, seenCount: 1, knownNearby: 1,
    underFireFresh: false, pinnedUnderFire: false, recentDamageAge: 5, directNearThreat: false,
    timePressure: 0, contestingDefuse: false, postPlantDefending: true, decision: 'pressure',
    positioningSkill: 0.7, outnumberedRisk: 0.8, postShotReposition: 0.3, engagementShots: 1, lastShotAge: 0.2, acquiredAge: 0.3,
  });
  assert.equal(reloadCover.takeCover, true, 'empty/reloading operative takes cover');
  assert.equal(committedFight.takeCover, false, 'healthy committed duelist stays in the fight');
  const pressuredFight = evaluateCombatCoverTradeoff({
    hp: 65, ammo: 20, reloading: false, duelOpen: true, duelCommitScore: 0.85, seenCount: 1, knownNearby: 1,
    underFireFresh: false, pinnedUnderFire: false, recentDamageAge: 5, directNearThreat: false,
    timePressure: 1, contestingDefuse: false, postPlantDefending: true, decision: 'pressure',
    positioningSkill: 0.7, outnumberedRisk: 0.8, postShotReposition: 0.3, engagementShots: 1, lastShotAge: 0.2, acquiredAge: 0.3,
  });
  assert.ok(pressuredFight.fightScore > committedFight.fightScore, 'clock pressure continuously increases willingness to stay in the fight');

  // Contact investigation adapts to player initiative without fixed 12m wall.
  const midBelief = { x: 14, z: 0, age: 1.2, certainty: 0.85, radius: 1.5 };
  assert.equal(canInvestigateLiveContact({ x: 0, z: 0 }, midBelief, 60, false, { initiative: 0.95, hp: 100, infoReading: 0.9 }), true, 'bold player can investigate a fresh 14m contact');
  assert.equal(canInvestigateLiveContact({ x: 0, z: 0 }, midBelief, 60, false, { initiative: 0.1, hp: 40, infoReading: 0.2 }), false, 'cautious hurt player holds instead of chasing 14m');

  // Utility candidate selector picks highest score above keepWeaponScore and keeps gun ready when no utility beats it.
  const fired = [];
  const best = selectBestUtilityCandidate([
    { id: 'low', score: 0.9, execute: () => { fired.push('low'); return 'low'; } },
    { id: 'high', score: 1.6, execute: () => { fired.push('high'); return 'high'; } },
  ], 1.0);
  assert.equal(best, 'high');
  assert.deepEqual(fired, ['high']);
  assert.equal(selectBestUtilityCandidate([{ id: 'low', score: 0.9, execute: () => 'low' }], 1.0), undefined, 'keeps weapon ready when no utility beats baseline');
});
