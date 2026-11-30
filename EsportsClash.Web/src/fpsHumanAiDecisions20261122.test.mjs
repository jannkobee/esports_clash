import test from 'node:test';
import assert from 'node:assert/strict';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {FPS_T_POSITIONS, FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES, generatePlayerDNA} from './fps/fpsIdentity.ts';
import {emptyLiveIntel, rememberLiveIntel} from './fps/fpsLiveIntel.ts';
import {calculateLiveThrow} from './fps/fpsUtilityBrain.ts';
import {selectSmartDefenseHold} from './fps/fpsSpatialAwareness.ts';
import {planLivePostPlant} from './fps/fpsLivePlanning.ts';
import {getLiveMapRuntime} from './fps/fpsLiveMapRegistry.ts';
import {LIVE_UTILITY_FUSES} from './fps/fpsLiveGrenades.ts';

const plan = {tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8};
const coach = {...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5};
const chemistry = {trust: .65, communication: .7, understanding: .65, leadershipAcceptance: .7, roleCompetition: .25};

function makeSim(mapId = 'fontessa', seed = 20261122) {
  const cards = Array.from({length: 10}, (_, i) => ({
    id: `hd-${seed}-${i}`,
    name: `Agent ${i}`,
    stats: {rifling: 80, sniping: 78, entry: 80, utility: 82, positioning: 80, shotcalling: 80},
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: {t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5]},
      personality: FPS_IDENTITY_PERSONALITIES[i % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: .6,
      roleSuitability: .7,
      familiarity: .6,
    }])),
    teams: {blue: {coach, plan, chemistry}, red: {coach, plan, chemistry}},
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, {mapId});
  Object.assign(sim, {phase: 'live', time: 25, roundLiveAt: 5, liveElapsed: 20, remaining: 85, site: 'B', fakeSite: undefined});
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
      retreatUntil: 0, tradeSwing: undefined, tradeContext: undefined, tradeFor: undefined,
      peek: undefined, clearUntil: 0, flashWindow: undefined, knownSmokes: [],
      nextSense: Infinity, nextThink: Infinity, nextPeek: Infinity, nextJump: Infinity,
      vx: 0, vz: 0, speed: 0, crouch: false, jump: false, path: [], goal: undefined,
      ammo: 25, reserve: 75, equipped: a.weapon, blinded: 0,
    });
  }
}

test('T entry + paired trader keep tight ready-weapon spacing and snap/swing onto lawful death callouts', () => {
  const sim = makeSim('spillway', 1011);
  const ts = sim.actors.filter(a => a.attacking);
  const cts = sim.actors.filter(a => !a.attacking);
  sim.refreshRoundDuties(sim.attackTeam, true);
  const entry = ts.find(a => sim.duty(a) === 'entry');
  const trader = ts.find(a => a.tradeFor === entry?.id);
  assert.ok(entry && trader, 'entry and paired trader must be linked from round start');

  // Trader near the entry keeps primary weapon out instead of running with knife.
  const rt = getLiveMapRuntime('spillway');
  const bEntry = rt.definition.tactical.B.entries[0];
  Object.assign(entry, {hp: 100, x: bEntry.x, z: bEntry.z - 6, equipped: entry.weapon, weaponReady: 0, reload: 0});
  Object.assign(trader, {hp: 100, x: bEntry.x, z: bEntry.z - 10, equipped: trader.weapon, weaponReady: 0, reload: 0, goal: {x: bEntry.x, z: bEntry.z}});
  sim.chooseEquipment(trader, undefined);
  assert.equal(trader.equipped, trader.weapon, 'paired trader near entry must keep primary weapon ready');

  // Support with flash is preferred over the close paired trader so the trader keeps rifle up.
  const support = ts.find(a => a !== entry && a !== trader && !a.bomb);
  if (support) {
    Object.assign(support, {hp: 100, x: bEntry.x - 2, z: bEntry.z - 11, flash: 1, bomb: false});
    trader.flash = 1;
    const chosen = sim.supportFlasher(entry, ts.filter(a => a.hp > 0));
    assert.equal(chosen?.id, support.id, 'support should throw entry flash while close paired trader keeps rifle up');
  }

  // When entry dies to a sighted enemy, paired trader clears stale retreat and receives lawful tradeSwing/tradeContext.
  const killer = cts[0];
  Object.assign(killer, {hp: 100, x: bEntry.x, z: bEntry.z + 2, yaw: Math.PI});
  Object.assign(entry, {hp: 10, yaw: 0, target: killer.id, seenAt: sim.time, aimPoint: {x: killer.x, z: killer.z}});
  rememberLiveIntel(entry.intel, {key: `enemy:${killer.id}`, enemyId: killer.id, observerId: entry.id, source: 'sight', x: killer.x, z: killer.z, observed: sim.time, confidence: .95, uncertainty: .5}, sim.time);
  trader.retreatUntil = sim.time + 2;
  trader.hp = 70;
  sim.damage(killer, entry, 80, true, 'rifle');
  assert.equal(trader.retreatUntil, 0, 'paired trader cancels stale retreat on entry death');
  assert.ok(trader.tradeContext || trader.target === killer.id, 'paired trader commits to trading the sighted killer');
});

test('CT site partner trades contested site death while opposite site anchor remains anchored', () => {
  const sim = makeSim('fontessa', 2022);
  resetActors(sim);
  const rt = getLiveMapRuntime('fontessa');
  const cts = sim.actors.filter(a => !a.attacking);
  const ts = sim.actors.filter(a => a.attacking);
  const bHold0 = rt.definition.tactical.B.holds[0];
  const bHold1 = rt.definition.tactical.B.holds[1] ?? {x: bHold0.x + 6, z: bHold0.z - 4};
  const aHold = rt.definition.tactical.A.holds[0];
  const bEntry = rt.definition.tactical.B.entries[0];

  const bPartner1 = cts[0];
  const bPartner2 = cts[1];
  const aAnchor = cts[2];
  const attacker = ts[0];

  Object.assign(bPartner1, {hp: 15, x: bHold0.x, z: bHold0.z, yaw: Math.PI, position: 'ANCHOR_B', role: 'anchor'});
  Object.assign(bPartner2, {hp: 100, x: bHold1.x, z: bHold1.z, yaw: Math.PI, position: 'ROTATOR', role: 'support', retreatUntil: sim.time + 1.5});
  Object.assign(aAnchor, {hp: 100, x: aHold.x, z: aHold.z, yaw: Math.PI, position: 'ANCHOR_A', role: 'anchor'});
  aAnchor.roundDuty = {duty: 'anchor', base: 'anchor', since: 0, reason: 'hold A'};
  bPartner1.roundDuty = {duty: 'anchor', base: 'anchor', since: 0, reason: 'hold B'};
  bPartner2.roundDuty = {duty: 'support', base: 'support', since: 0, reason: 'support B'};
  Object.assign(attacker, {hp: 100, x: bEntry.x, z: bEntry.z, yaw: 0});

  rememberLiveIntel(bPartner1.intel, {key: `enemy:${attacker.id}`, enemyId: attacker.id, observerId: bPartner1.id, source: 'sight', x: attacker.x, z: attacker.z, observed: sim.time, confidence: .95, uncertainty: .5}, sim.time);
  bPartner1.target = attacker.id;
  bPartner1.seenAt = sim.time;
  bPartner1.aimPoint = {x: attacker.x, z: attacker.z};

  sim.damage(attacker, bPartner1, 60, true, 'rifle');
  assert.ok(bPartner2.tradeContext || bPartner2.tradeSwing || bPartner2.target === attacker.id, 'same-site CT partner must swing/snap to trade');
  assert.equal(bPartner2.retreatUntil, 0, 'same-site CT partner clears stale retreat to refrag');
  assert.equal(aAnchor.tradeSwing, undefined, 'opposite-site CT anchor must NOT be pulled into a B trade swing');
  assert.equal(aAnchor.tradeContext, undefined, 'opposite-site CT anchor keeps A anchored');
});

test('lawful HE discipline rejects blind/noisy throws and spends HEs on lit callouts, choke smokes, and bomb defuse', () => {
  const sim = makeSim('fontessa', 3033);
  resetActors(sim);
  const rt = getLiveMapRuntime('fontessa');
  const ts = sim.actors.filter(a => a.attacking);
  const p = ts[0];
  const mate = ts[1];
  const bEntry = rt.definition.tactical.B.entries[0];
  Object.assign(p, {hp: 100, x: bEntry.x, z: bEntry.z - 12, yaw: 0, he: 1});
  const calls = [];
  const origThrow = sim.throwUtility.bind(sim);
  sim.throwUtility = (actor, kind, target, ...rest) => {
    calls.push({kind, target});
    return true;
  };

  // 1. No live intel + previous-round danger spot only -> must NOT blind-HE.
  p.patterns = [{key: 'old-b', area: 'B', x: bEntry.x, z: bEntry.z, rounds: [1, 2], earlyRounds: [], count: 3, lastObserved: 1, lethal: true, danger: 3}];
  sim.round = 3;
  sim.useInformationUtility(p, [p]);
  assert.equal(calls.filter(c => c.kind === 'he').length, 0, 'must not throw blind HE at previous-round dangerSpot');

  // 2. Noisy unseen near-miss damage cue (uncertainty 3.8) -> must NOT throw HE.
  rememberLiveIntel(p.intel, {key: 'damage:noisy', observerId: p.id, source: 'damage', x: bEntry.x, z: bEntry.z, observed: sim.time - .3, confidence: .75, uncertainty: 3.8}, sim.time);
  sim.useInformationUtility(p, [p]);
  assert.equal(calls.filter(c => c.kind === 'he').length, 0, 'must reject noisy unseen near-miss damage cue for HE');

  // 3. Lawful lit callout behind cover -> throws HE, and open-lane HE flight time stays close to the 1.5s fuse.
  p.intel = emptyLiveIntel();
  rememberLiveIntel(p.intel, {key: 'enemy:lit1', enemyId: 'lit1', observerId: mate.id, via: mate.id, source: 'sight', lit: true, x: bEntry.x, z: bEntry.z, observed: sim.time - .6, confidence: .9, uncertainty: 1.0}, sim.time);
  const litMsg = sim.useInformationUtility(p, [p]);
  assert.ok(litMsg && /Finish lit enemy/i.test(litMsg), `lit enemy behind cover should trigger HE: ${litMsg}`);
  assert.equal(calls.filter(c => c.kind === 'he').length, 1);

  const openPlan = calculateLiveThrow('he', {x: 0, z: -15}, {x: 0, z: -3}, 1.55 + rt.terrain.groundHeight({x: 0, z: -15}), rt);
  assert.ok(openPlan && openPlan.flightTime <= LIVE_UTILITY_FUSES.heFuse + .1, `open HE flight should land near fuse (${openPlan?.flightTime})`);

  // 4. Choke smoke-clearing HE fires even with empty intel when a ready teammate faces the smoke, and conserves without one.
  calls.length = 0;
  p.intel = emptyLiveIntel();
  p.knownSmokes = [{id: 901, x: bEntry.x, z: bEntry.z, y: 1.4, radius: 4.5, startedAt: sim.time - 2, expires: sim.time + 14}];
  Object.assign(mate, {hp: 100, x: bEntry.x, z: bEntry.z - 9, yaw: 0, ammo: 25, reload: 0, weaponReady: 0, blinded: 0, equipped: mate.weapon});
  sim.useInformationUtility(p, [p]); // no teammate ready
  assert.equal(calls.filter(c => c.kind === 'he').length, 0, 'choke smoke HE requires a ready teammate');
  const clearMsg = sim.useInformationUtility(p, [p, mate]);
  assert.ok(clearMsg && /smoke/i.test(clearMsg), `ready teammate enables choke smoke-clearing HE: ${clearMsg}`);

  // 5. Post-plant bomb smoke HE when bomb is smoked and clock < 26s.
  calls.length = 0;
  sim.bomb = {status: 'planted', x: bEntry.x, z: bEntry.z + 2, remaining: 18, site: 'B'};
  p.knownSmokes = [{id: 902, x: bEntry.x, z: bEntry.z + 2, y: 1.4, radius: 4.5, startedAt: sim.time - 2, expires: sim.time + 14}];
  const postMsg = sim.usePostPlantUtility(p, [p]);
  assert.ok(postMsg && /HE/i.test(postMsg), `post-plant attacker HEs bomb smoke: ${postMsg}`);
  sim.throwUtility = origThrow;
});

test('pop-flash discipline blocks CT self-site waste, noisy retreat flashes, and multi-ally blindings while warning nearby entries', () => {
  const sim = makeSim('spillway', 4044);
  resetActors(sim);
  const rt = getLiveMapRuntime('spillway');
  const cts = sim.actors.filter(a => !a.attacking);
  const ts = sim.actors.filter(a => a.attacking);

  // 1. CT holding own site with 2 flashes and no probe/territoryTask must NOT recon-flash their own empty site.
  const ct = cts[0];
  const bHold = rt.definition.tactical.B.holds[0];
  Object.assign(ct, {hp: 100, x: bHold.x, z: bHold.z, yaw: Math.PI, flash: 2, decision: 'hold', territoryTask: undefined});
  const ctRes = sim.useInformationUtility(ct, [ct]);
  assert.equal(ctRes, undefined, 'CT holding own site must not waste spare flash on empty recon');

  // 2. Retreating player with noisy damage cue (not close direct sight) must NOT waste a retreat flash.
  const t0 = ts[0];
  const bEntry = rt.definition.tactical.B.entries[0];
  Object.assign(t0, {hp: 30, x: bEntry.x, z: bEntry.z - 8, yaw: 0, flash: 1, retreatUntil: sim.time + 2, damageAt: sim.time - .5});
  rememberLiveIntel(t0.intel, {key: 'damage:far', observerId: t0.id, source: 'damage', x: bEntry.x, z: bEntry.z + 18, observed: sim.time - .3, confidence: .75, uncertainty: 3.5}, sim.time);
  const escRes = sim.useInformationUtility(t0, [t0]);
  assert.equal(escRes, undefined, 'retreating player must not throw escape flash on noisy/distant cue');

  // 3. Multi-ally face-exposure blocks throwUtility('flash', ...), while prepareFlashTeam arms lookAway for nearby warned entry.
  const t1 = ts[1];
  const t2 = ts[2];
  const popSpot = {x: bEntry.x, z: bEntry.z + 2};
  Object.assign(t0, {hp: 100, x: bEntry.x, z: bEntry.z - 10, yaw: 0, flash: 1, retreatUntil: 0, utilityPreparation: undefined, utilityAt: 0});
  Object.assign(t1, {hp: 100, x: bEntry.x - 1, z: bEntry.z - 4, yaw: 0});
  Object.assign(t2, {hp: 100, x: bEntry.x + 1, z: bEntry.z - 4, yaw: 0});
  const blocked = sim.throwUtility(t0, 'flash', popSpot, undefined, undefined, false);
  assert.equal(blocked, false, 'non-lineup flash must be refused when 2+ allies stare directly into the pop');

  // Warned entry behind/near thrower gets lookAwayStarts/lookAwayPoint set by prepareFlashTeam so they dodge on round-corner.
  t1.lookAwayStarts = undefined;
  t1.lookAwayPoint = undefined;
  sim.prepareFlashTeam(t0, {id: 777, kind: 'flash', actorId: t0.id, team: t0.team, x: popSpot.x, y: rt.terrain.groundHeight(popSpot) + 1.6, z: popSpot.z, vx: 0, vy: 0, vz: 0, releaseAt: sim.time, detonateAt: sim.time + 1.5, coordinated: true});
  assert.ok(t1.lookAwayStarts !== undefined && t1.lookAwayPoint !== undefined, 'prepareFlashTeam warns nearby teammates so they can turn away before detonation');
});

test('low-HP players recover dropped bomb without cover-looping and play human off-angle/support roles after surviving a fight', () => {
  const sim = makeSim('spillway', 5055);
  resetActors(sim);
  const rt = getLiveMapRuntime('spillway');
  const ts = sim.actors.filter(a => a.attacking);
  const cts = sim.actors.filter(a => !a.attacking);
  const bEntry = rt.definition.tactical.B.entries[0];
  const bHold = rt.definition.tactical.B.holds[0];

  const hurtT = ts[0];
  const healthyT = ts[1];
  const farCt = cts[0];
  Object.assign(farCt, {hp: 100, x: bHold.x, z: bHold.z});

  // 1. Dropped bomb: lone low-HP recoverer (survived damage > 3s ago, stale team report) advances to recover bomb instead of looping behind cover.
  sim.bomb = {status: 'dropped', x: bEntry.x, z: bEntry.z - 4};
  Object.assign(hurtT, {hp: 20, x: bEntry.x, z: bEntry.z - 12, yaw: 0, damageAt: sim.time - 4, retreatUntil: sim.time + 1.2, goal: {x: bEntry.x - 4, z: bEntry.z - 14}});
  rememberLiveIntel(hurtT.intel, {key: 'rep:ct', observerId: healthyT.id, via: healthyT.id, source: 'sight', x: bHold.x, z: bHold.z, observed: sim.time - 1.0, confidence: .7, uncertainty: 2.0}, sim.time);
  sim.decide(hurtT);
  assert.equal(hurtT.intent, 'Recover the dropped device', 'recoverer keeps bomb recovery intent');
  assert.ok(Math.hypot(hurtT.goal.x - sim.bomb.x, hurtT.goal.z - sim.bomb.z) < 2, 'low-HP recoverer must move to dropped bomb instead of being overwritten by stale retreatUntil cover');

  // 2. When a healthy teammate is also nearby, healthy teammate is preferred as recoverer over severely hurt teammate.
  Object.assign(healthyT, {hp: 100, x: bEntry.x + 1, z: bEntry.z - 12, yaw: 0});
  sim.decide(healthyT);
  assert.equal(healthyT.intent, 'Recover the dropped device', 'healthy teammate should be preferred to recover dropped bomb');

  // 3. Low-HP non-carrier after surviving a duel plays bait crossfire off-angle with healthy teammate (not prolonged cover hide).
  sim.bomb = {status: 'carried', x: healthyT.x, z: healthyT.z};
  healthyT.bomb = false;
  ts[2].hp = 100; ts[2].bomb = true; ts[2].x = bEntry.x; ts[2].z = bEntry.z - 16;
  Object.assign(hurtT, {hp: 24, x: bEntry.x - 1, z: bEntry.z - 10, damageAt: sim.time - 3.5, retreatUntil: 0, flash: 0, smoke: 0, he: 0, incendiary: 0, contact: {x: bHold.x, z: bHold.z}, contactAt: sim.time - 1.0});
  Object.assign(healthyT, {hp: 95, x: bEntry.x + 2, z: bEntry.z - 10});
  sim.decide(hurtT);
  assert.ok(!/fall back behind cover/i.test(hurtT.intent), `low-HP player should not freeze in cover hide after surviving duel (got: ${hurtT.intent})`);
});

test('post-plant clock discipline plays time under 10s without defuse sound, contests immediately on defuse, and varies angles via recentDeathSpots', () => {
  const sim = makeSim('fontessa', 6066);
  resetActors(sim);
  const rt = getLiveMapRuntime('fontessa');
  const ts = sim.actors.filter(a => a.attacking);
  const cts = sim.actors.filter(a => !a.attacking);
  const t = ts[0];
  const ct = cts[0];
  const bSite = rt.definition.sites.B;
  const bPost = rt.definition.tactical.B.postPlant[0];
  const bRetake = rt.definition.tactical.B.retakeStaging[0];

  // 1. Post-plant 1v1 with bomb.remaining = 7.5s and NO defuse heard -> play time in cover instead of hunting CT.
  sim.bomb = {status: 'planted', x: bSite.x, z: bSite.z, remaining: 7.5, site: 'B'};
  Object.assign(t, {hp: 85, x: bPost.x, z: bPost.z, yaw: 0, heardDefuseAt: undefined});
  Object.assign(ct, {hp: 100, x: bRetake.x, z: bRetake.z, yaw: Math.PI});
  rememberLiveIntel(t.intel, {key: `enemy:${ct.id}`, enemyId: ct.id, observerId: t.id, source: 'footstep', x: bRetake.x, z: bRetake.z, observed: sim.time - .5, confidence: .75, uncertainty: 1.8}, sim.time);
  sim.decide(t);
  assert.ok(/clock discipline|play time/i.test(t.intent), `1v1 under 10s without defuse sound must play time, got: ${t.intent}`);

  // 2. As soon as a defuse is heard, T immediately abandons hiding to contest the bomb!
  t.heardDefuseAt = sim.time;
  sim.decide(t);
  assert.ok(/defuse/i.test(t.intent), `heard defuse sound must override clock-hiding and contest immediately, got: ${t.intent}`);

  // 3. Anti-repeat off-angle memory via recentDeathSpots: CT hold and T post-plant avoid spots died at recently.
  const bHolds = rt.definition.tactical.B.holds;
  const bEntries = rt.definition.tactical.B.entries;
  const baseHold = selectSmartDefenseHold({
    actor: {id: ct.id, slot: ct.slot, x: bHolds[0].x, z: bHolds[0].z, weaponCategory: 'rifle'},
    site: 'B', round: 4, holds: bHolds, entries: bEntries, mates: [], claimedHolds: [],
    beliefs: [], patterns: [], recentDeathPoints: [],
    traits: {forwardPositioning: .5, crossfirePreference: .5, angleIsolation: .5, opponentAdaptation: .6, positionConcealment: .5, positioningSkill: .7, teamUnderstanding: .6},
  }, rt);
  const adaptedHold = selectSmartDefenseHold({
    actor: {id: ct.id, slot: ct.slot, x: baseHold.x, z: baseHold.z, weaponCategory: 'rifle'},
    site: 'B', round: 4, holds: bHolds, entries: bEntries, mates: [], claimedHolds: [],
    beliefs: [], patterns: [], recentDeathPoints: [{x: baseHold.x, z: baseHold.z, round: 3}],
    traits: {forwardPositioning: .5, crossfirePreference: .5, angleIsolation: .5, opponentAdaptation: .6, positionConcealment: .5, positioningSkill: .7, teamUnderstanding: .6},
  }, rt);
  assert.ok(Math.hypot(adaptedHold.x - baseHold.x, adaptedHold.z - baseHold.z) > 2.5, 'CT must shift off a hold where they just died last round');

  const safePlant = rt.safePoint(bSite);
  const basePost = planLivePostPlant(safePlant, 'B', safePlant, 0, [], [], .7, false, rt, undefined, []);
  const adaptedPost = planLivePostPlant(safePlant, 'B', safePlant, 0, [], [], .7, false, rt, undefined, [{x: basePost.point.x, z: basePost.point.z}]);
  assert.ok(Math.hypot(adaptedPost.point.x - basePost.point.x, adaptedPost.point.z - basePost.point.z) > 2.5, 'T post-plant must vary off-angle away from recentDeathSpots');
});
