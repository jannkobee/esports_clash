import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { liveExpectedEngagement } from './fps/fpsLiveGunplay.ts';
// Range fit is the calibrated duel forecast (P5, 2026-12-11) against a rifle: 1 at parity or better.
const liveWeaponRangeFit = (weapon, range) => Math.min(1, 2 * liveExpectedEngagement(range, { weapon, hp: 100, armored: true, precision: .5 }, [{ weapon: 'ak47', weight: 1 }]).win);
import {
  evaluateLiveContactPosition,
  evaluateLiveLanePosition,
  evaluateSmokeEdgeTradeoff,
  evaluateFlankReleaseScore,
  evaluateTradeResponse,
  evaluateContactUtilityChoice,
  evaluateFollowVsSpread,
} from './fps/fpsLiveSidePriorities.ts';
import { LIVE_UTILITY_RULES } from './fps/fpsLiveGrenades.ts';
import { FLASH_USEFUL_RANGE } from './fps/fpsLiveSimHelpers.ts';
import { emptyLiveIntel, rememberLiveIntel } from './fps/fpsLiveIntel.ts';
import {
  deriveBotMouseSensitivity,
  advanceLiveAimYaw,
  mouseSensitivityFromFactor,
} from './fps/fpsLiveAim.ts';
import {
  startLiveManualAim,
  stepLiveManualAim,
  livePredictedSprayPull,
  liveSprayOffset,
} from './fps/fpsLiveGunplay.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

function makeSim(seed = 20261202, mapId = 'fontessa') {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `fq-${i}`,
    name: `Bot ${i}`,
    stats: { rifling: 78, sniping: 72, entry: 76, utility: 82, positioning: 78, shotcalling: 75 },
  }));
  const identity = createFpsIdentityContext(cards.slice(0, 5), cards.slice(5));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId });
  Object.assign(sim, { phase: 'live', time: 28, roundLiveAt: 5, liveElapsed: 23, remaining: 68, site: 'A' });
  sim.pendingBuys.clear();
  for (const a of sim.actors) {
    Object.assign(a, {
      hp: 0,
      weaponReady: 0,
      reload: 0,
      channel: 0,
      utilityAt: 0,
      utilityPreparation: undefined,
      smokeLineupId: undefined,
      smokeLineupGoal: undefined,
      nextSense: Infinity,
      nextThink: Infinity,
    });
  }
  return sim;
}

test('1. Fight quality: out-ranged pistol whiff with nearby cover resets instead of staying exposed, while favorable mid-range rifle stays committed', () => {
  // The engine's own lethality separates rifles from pistols/SMGs/shotguns at long range.
  assert.ok(liveWeaponRangeFit('ak47', 44) >= 0.9, 'rifle holds parity at 44m');
  assert.ok(liveWeaponRangeFit('glock', 44) < liveWeaponRangeFit('ak47', 44) - .3, 'glock is out-ranged at 44m');
  assert.ok(liveWeaponRangeFit('mp9', 44) < liveWeaponRangeFit('ak47', 44), 'smg is out-ranged at 44m');
  assert.ok(liveWeaponRangeFit('nova', 24) < liveWeaponRangeFit('nova', 6) * .3, 'shotgun drops sharply by 24m');

  // Continuous contact evaluator keeps mid-range rifle fighting and flips out-ranged fading pistol to reset.
  const base = {
    visibleContact: 1,
    confidence: 0.9,
    readiness: 1,
    support: 0.4,
    danger: 0.25,
    health: 0.78,
    commitment: 0.2,
    initiative: 0.5,
    repeatCost: 0,
    taskCost: 0,
    returnMomentum: 0,
  };
  const goodRifle = evaluateLiveContactPosition({
    ...base,
    rangeFit: liveWeaponRangeFit('ak47', 16),
    dwellFade: 0.05,
    multiEnemy: 0,
    coverAvailability: 0.8,
  });
  assert.ok(goodRifle.fight > goodRifle.reset, 'favorable mid-range rifle keeps fighting');

  const whiffingGlock = evaluateLiveContactPosition({
    ...base,
    support: 0,
    rangeFit: liveWeaponRangeFit('glock', 46),
    dwellFade: 0.85,
    multiEnemy: 0.65,
    coverAvailability: 0.95,
  });
  assert.ok(whiffingGlock.reset > whiffingGlock.fight, 'out-ranged fading pistol with nearby cover resets');

  // Live simulation: stepDuelMovement respects cover reset on an out-ranged Glock whiff instead of cancelling retreatUntil.
  const sim = makeSim(101, 'fontessa');
  const attacker = sim.actors.find(a => a.attacking);
  const enemy = sim.actors.find(a => !a.attacking);
  Object.assign(attacker, {
    hp: 64,
    weapon: 'glock',
    equipped: 'glock',
    ammo: 12,
    x: -18.5,
    z: -16,
    yaw: 0,
    jumpY: 0,
    target: enemy.id,
    acquired: sim.time - 2.6,
    seenAt: sim.time,
    reaction: 0.2,
    engagementShots: 6,
    engagementDamaged: false,
    damageAt: sim.time - 0.35,
    underFireAt: sim.time - 0.2,
    retreatUntil: 0,
    noticedEnemies: [{ id: enemy.id, x: -18.5, z: 26, hp: 100, reload: 0, blinded: 0, lastShot: sim.time, channel: 0 }],
  });
  Object.assign(enemy, {
    hp: 100,
    weapon: 'm4a1_s',
    equipped: 'm4a1_s',
    ammo: 25,
    x: -18.5,
    z: 26,
    yaw: Math.PI,
    jumpY: 0,
  });
  // Pre-seed a cover reset from decide() and ensure stepDuelMovement does not wipe it out.
  attacker.retreatUntil = sim.time + 1.0;
  attacker.goal = { x: -14.5, z: -17 };
  attacker.path = [{ x: -14.5, z: -17 }];
  sim.stepDuelMovement(attacker, enemy, 1 / 30);
  assert.ok(
    attacker.retreatUntil > sim.time,
    `stepDuelMovement must preserve cover reset on out-ranged 42m Glock whiff (retreatUntil=${attacker.retreatUntil}, time=${sim.time})`,
  );
  assert.equal(attacker.action, 'Disengaging');

  // Verify ready trade support requires a gun-ready teammate with sightline, not a reloading/blinded body behind cover.
  const mate = sim.actors.find(a => a.attacking && a !== attacker);
  Object.assign(mate, { hp: 100, x: -17.5, z: -17, jumpY: 0, weapon: 'ak47', equipped: 'ak47', ammo: 30, reload: 1.5, blinded: 0 });
  const withReloadingMate = sim.scoreContactPosition(attacker, 1, 1, 0, enemy);
  mate.reload = 0;
  const withReadyMate = sim.scoreContactPosition(attacker, 1, 1, 0, enemy);
  assert.ok(withReadyMate.fight > withReloadingMate.fight, 'ready gun-up teammate increases trade-fight value over reloading teammate');
});

test('2. Quiet angle loses value when actually checked while an unchecked lane stays uncertain', () => {
  const base = {
    localPressure: 0,
    otherPressure: 0,
    clearConfidence: 0,
    coverage: 0.2,
    commitment: 0,
    discipline: 0.65,
    initiative: 0.55,
    support: 0.35,
    orderWeight: 0,
    travelCost: 0.5,
  };
  const uncheckedLane = evaluateLiveLanePosition({ ...base, uncheckedUncertainty: 0.95, watchedQuietSeconds: 0 });
  assert.ok(uncheckedLane.hold > Math.max(uncheckedLane.check, uncheckedLane.rotate), 'unchecked quiet lane retains hold value');

  const checkedQuietAngle = evaluateLiveLanePosition({
    ...base,
    clearConfidence: 0.72,
    uncheckedUncertainty: 0.2,
    watchedQuietSeconds: 12,
    coverage: 0.45,
  });
  assert.ok(checkedQuietAngle.check > checkedQuietAngle.hold, 'actually checked quiet angle decays so checking/repositioning beats holding');
  assert.ok(checkedQuietAngle.hold < uncheckedLane.hold - 0.35, 'checked quiet hold drops meaningfully below unchecked lane hold');

  // Live simulation on Fontessa: a defender actively watching a clear A lane shifts off static hold once checked quiet.
  const sim = makeSim(202, 'fontessa');
  const defender = sim.actors.find(a => !a.attacking);
  const hold = authoredTactics(sim.map).A.holds[0];
  const entry = authoredTactics(sim.map).A.entries[0];
  Object.assign(defender, {
    ...hold,
    hp: 100,
    intel: emptyLiveIntel(),
    target: undefined,
    holdingSince: sim.time,
    aimFocus: { point: { ...entry }, source: 'hold', until: sim.time + 2, from: { x: hold.x, z: hold.z } },
    yaw: Math.atan2(entry.x - hold.x, entry.z - hold.z),
  });
  const freshChoice = sim.chooseDefensePosition(defender, 'A', [defender], hold, hold, 'Hold A');
  assert.equal(freshChoice.kind, 'hold', 'fresh unchecked A lane holds initially');

  // After actively watching quiet for 16s with cleared influence, hold value drops cleanly vs checking/repositioning.
  defender.holdingSince = sim.time - 16;
  sim.territory[defender.team].zones.A_FORWARD.clearedAt = sim.time;
  const checkedChoice = sim.chooseDefensePosition(defender, 'A', [defender], hold, entry, 'Check A');
  assert.notEqual(checkedChoice.kind, 'hold', 'defender leaves stale checked quiet angle to take info/reposition');
});

test('3. Non-hardcoded movement smoke (gun disadvantage), tight-angle molly, and chip-damage HE work outside executes', () => {
  // A) Movement smoke for short-range gun approaching a long sightline (no execute active).
  const simSmoke = makeSim(301, 'fontessa');
  const tSmg = simSmoke.actors.find(a => a.attacking);
  const ctAlive = simSmoke.actors.find(a => !a.attacking);
  ctAlive.hp = 100;
  const aEntry = authoredTactics(simSmoke.map).A.entries[0];
  Object.assign(tSmg, {
    hp: 100,
    x: aEntry.x,
    z: aEntry.z - 8,
    yaw: 0,
    jumpY: 0,
    weapon: 'mac10',
    equipped: 'mac10',
    ammo: 30,
    smoke: 1,
    flash: 0,
    incendiary: 0,
    he: 0,
    bomb: false,
    decision: 'prepare',
    goal: { ...simSmoke.map.definition.sites.A },
    intel: emptyLiveIntel(),
  });
  simSmoke.informationOrders[tSmg.team] = { mode: 'hold', responders: [], until: 0, strength: 0, reason: 'Default' };
  const smokeReason = simSmoke.useInformationUtility(tSmg, [tSmg]);
  assert.ok(
    tSmg.utilityPreparation?.kind === 'smoke' || !!tSmg.smokeLineupId,
    `short-range SMG approaching long sightline should choose movement/lineup smoke without execute (got: ${smokeReason ?? 'none'})`,
  );

  // B) Tight-angle clearing molly on unchecked site hold.
  const simMolly = makeSim(302, 'fontessa');
  const tMolly = simMolly.actors.find(a => a.attacking);
  simMolly.actors.find(a => !a.attacking).hp = 100;
  const hold = authoredTactics(simMolly.map).A.holds[0];
  Object.assign(tMolly, {
    hp: 100,
    x: aEntry.x,
    z: aEntry.z - 3,
    yaw: 0,
    jumpY: 0,
    weapon: 'ak47',
    equipped: 'ak47',
    ammo: 30,
    smoke: 0,
    flash: 0,
    incendiary: 1,
    he: 0,
    bomb: false,
    decision: 'pressure',
    goal: { ...hold },
    intel: emptyLiveIntel(),
  });
  simMolly.informationOrders[tMolly.team] = { mode: 'hold', responders: [], until: 0, strength: 0, reason: 'Default' };
  const mollyReason = simMolly.useInformationUtility(tMolly, [tMolly]);
  assert.equal(
    tMolly.utilityPreparation?.kind,
    'incendiary',
    `advancing player with molly should clear unchecked tight angle (got: ${mollyReason ?? 'none'})`,
  );

  // C) Chip-damage HE onto recent known/heard enemy angle (outside narrow 2.2s window).
  const simHe = makeSim(303, 'fontessa');
  const tHe = simHe.actors.find(a => a.attacking);
  const ctRef = simHe.actors.find(a => !a.attacking);
  ctRef.hp = 100;
  Object.assign(tHe, {
    hp: 100,
    x: aEntry.x,
    z: aEntry.z - 4,
    yaw: 0,
    jumpY: 0,
    weapon: 'ak47',
    equipped: 'ak47',
    ammo: 30,
    smoke: 0,
    flash: 0,
    incendiary: 0,
    he: 1,
    bomb: false,
    decision: 'pressure',
    intel: emptyLiveIntel(),
  });
  rememberLiveIntel(
    tHe.intel,
    {
      key: 'known-angle',
      enemyId: ctRef.id,
      observerId: tHe.id,
      source: 'gunfire',
      x: hold.x,
      z: hold.z,
      observed: simHe.time - 2.9,
      confidence: 0.78,
      uncertainty: 2.5,
    },
    simHe.time,
  );
  simHe.informationOrders[tHe.team] = { mode: 'hold', responders: [], until: 0, strength: 0, reason: 'Default' };
  const heReason = simHe.useInformationUtility(tHe, [tHe]);
  assert.equal(
    tHe.utilityPreparation?.kind,
    'he',
    `operative with HE should throw chip damage at recent known angle (got: ${heReason ?? 'none'})`,
  );
});

test('4. Expanded flashbang ground coverage blinds facing enemies across 16m while warning allies safely', () => {
  assert.ok(LIVE_UTILITY_RULES.flashRadius >= 24, `flashRadius should cover >=24m (got ${LIVE_UTILITY_RULES.flashRadius})`);
  assert.ok(FLASH_USEFUL_RANGE >= 16, `FLASH_USEFUL_RANGE should be >=16m (got ${FLASH_USEFUL_RANGE})`);

  const sim = makeSim(401, 'fontessa');
  const thrower = sim.actors.find(a => a.attacking);
  const ally = sim.actors.find(a => a.attacking && a !== thrower);
  const enemy = sim.actors.find(a => !a.attacking);
  // Open sightline along Fontessa A lane (x = -19): pop at z = -2, enemy 16m away at z = 14 staring south (Math.PI).
  Object.assign(thrower, { hp: 100, x: -19, z: -12, yaw: 0, jumpY: 0, flash: 1 });
  Object.assign(ally, { hp: 100, x: -19, z: -16, yaw: 0, jumpY: 0 });
  Object.assign(enemy, { hp: 100, x: -19, z: 14, yaw: Math.PI, jumpY: 0, blinded: 0 });

  const pop = {
    id: 9001,
    kind: 'flash',
    actorId: thrower.id,
    team: thrower.team,
    x: -19,
    y: 1.8,
    z: -2,
    vx: 0,
    vy: 0,
    vz: 0,
    releaseAt: sim.time - 1.5,
    detonateAt: sim.time,
    coordinated: false,
  };
  // Verify prepareFlashTeam warns the ally 14m from the pop inside the expanded radius.
  sim.prepareFlashTeam(thrower, { ...pop, detonateAt: sim.time + 1.4 });
  assert.ok(ally.lookAwayStarts > 0 && ally.lookAwayUntil > sim.time, 'teammate within expanded flash radius receives turn-away warning');

  // Detonate flash and verify 16m facing defender suffers a meaningful blind (>= 1.0s) and counts as enemiesBlinded.
  sim.grenades.push(pop);
  sim.stepGrenades(1 / 30);
  assert.ok(enemy.blinded >= 1.0, `facing enemy 16m from flash should suffer >=1.0s blind (got ${enemy.blinded.toFixed(2)}s)`);
  assert.equal(thrower.impact.enemiesBlinded, 1, 'thrower receives enemiesBlinded credit');

  // Verify busy channeling ally within expanded 16m radius still vetoes an unsafe flash throw.
  Object.assign(ally, { hp: 100, x: -19, z: 12, yaw: Math.PI, channel: 2 });
  assert.equal(sim.throwUtility(thrower, 'flash', { x: -19, z: -2 }), false, 'busy channeling ally facing pop within 14m vetoes flash');
});

test('5. Per-bot mouse sensitivity (eDPI) differentiates wide flick speed vs fine micro-precision', () => {
  const sniperSens = deriveBotMouseSensitivity({ id: 'player-sniper-1', role: 'sniper', sniping: 90, entry: 40 });
  const entrySens = deriveBotMouseSensitivity({ id: 'player-sniper-1', role: 'entry', sniping: 40, entry: 90 });
  assert.ok(sniperSens.edpi >= 560 && sniperSens.edpi <= 1520);
  assert.ok(entrySens.edpi >= 560 && entrySens.edpi <= 1520);
  assert.ok(entrySens.edpi > sniperSens.edpi, `aggressive entry (${entrySens.edpi}) should lean higher eDPI than sniper (${sniperSens.edpi})`);
  assert.ok(entrySens.turnScale > sniperSens.turnScale && sniperSens.microNoiseScale < entrySens.microNoiseScale);

  // Camera sweep turn rate: high-sens bot turns farther in one tick than low-sens bot.
  const lowFactor = mouseSensitivityFromFactor(0.68).factor;
  const highFactor = mouseSensitivityFromFactor(1.52).factor;
  const yawLow = advanceLiveAimYaw(0, 1.4, 0.7, 1 / 30, lowFactor);
  const yawHigh = advanceLiveAimYaw(0, 1.4, 0.7, 1 / 30, highFactor);
  assert.ok(yawHigh > yawLow * 1.15, `high-sens yaw step (${yawHigh.toFixed(4)}) should exceed low-sens (${yawLow.toFixed(4)})`);

  // Ballistic flick completion: high sens finishes a 0.9 rad flick faster.
  const skills = { flick: 0.7, tracking: 0.7, precision: 0.7, reactions: 0.7, composure: 0.7 };
  const aimLow = startLiveManualAim('t', 0, 0, 0.9, 0, 0, 0);
  const aimHigh = startLiveManualAim('t', 0, 0, 0.9, 0, 0, 0);
  stepLiveManualAim(aimLow, 0.9, 0, skills, 0.03, 0, () => 0.5, { mouseSensitivity: lowFactor });
  stepLiveManualAim(aimHigh, 0.9, 0, skills, 0.03, 0, () => 0.5, { mouseSensitivity: highFactor });
  assert.ok(aimHigh.moveEnd < aimLow.moveEnd, `high-sens ballistic flick (${aimHigh.moveEnd.toFixed(3)}s) must finish faster than low-sens (${aimLow.moveEnd.toFixed(3)}s)`);

  // Fine micro-correction under pressure: low sens yields tighter RMS error across seeded trials.
  let seed = 1337;
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let errLowSq = 0;
  let errHighSq = 0;
  const trials = 160;
  for (let i = 0; i < trials; i++) {
    const aL = startLiveManualAim('t', 0, 0, 0.045, 0, 0, 0);
    const aH = startLiveManualAim('t', 0, 0, 0.045, 0, 0, 0);
    const rVals = [rng(), rng(), rng(), rng(), rng(), rng(), rng(), rng(), rng(), rng(), rng()];
    let k1 = 0, k2 = 0;
    stepLiveManualAim(aL, 0.045, 0, skills, 0.03, 0.8, () => rVals[k1++ % rVals.length], { mouseSensitivity: lowFactor });
    stepLiveManualAim(aH, 0.045, 0, skills, 0.03, 0.8, () => rVals[k2++ % rVals.length], { mouseSensitivity: highFactor });
    errLowSq += aL.toYaw * aL.toYaw + aL.toPitch * aL.toPitch;
    errHighSq += aH.toYaw * aH.toYaw + aH.toPitch * aH.toPitch;
  }
  const rmsLow = Math.sqrt(errLowSq / trials);
  const rmsHigh = Math.sqrt(errHighSq / trials);
  assert.ok(rmsLow < rmsHigh, `low-sens fine RMS error (${rmsLow.toFixed(5)}) must be tighter than high-sens (${rmsHigh.toFixed(5)})`);

  // Live simulation populates per-bot mouse sensitivity on every actor.
  const sim = makeSim(501, 'fontessa');
  for (const a of sim.actors) {
    assert.ok(a.mouseEdpi >= 560 && a.mouseEdpi <= 1520, `actor ${a.id} has valid mouseEdpi=${a.mouseEdpi}`);
    assert.ok(a.mouseSensFactor > 0.5 && a.mouseSensFactor < 2.0, `actor ${a.id} has valid mouseSensFactor`);
  }
});

test('6. Continuous smoke-edge and flank-release tradeoffs stay free without breaking wait/fade contracts', () => {
  const baseSmoke = {
    expiringSoon: false,
    urgent: false,
    heardDefuseCharge: false,
    flashGo: false,
    freshBreachWindow: false,
    readyAllyForBreach: false,
    hp: 100,
    ammoReady: true,
    blinded: 0,
    isCarrier: false,
    smokePushTendency: 0.45,
    decision: 'prepare',
    closeRangeAdvantage: 0.15,
    waitAge: 0,
    remaining: 70,
  };
  assert.equal(evaluateSmokeEdgeTradeoff(baseSmoke).action, 'watch', 'isolated passive player watches fresh smoke edge');
  assert.equal(evaluateSmokeEdgeTradeoff({ ...baseSmoke, expiringSoon: true }).action, 'fade', 'expiring smoke times the fade');
  assert.equal(
    evaluateSmokeEdgeTradeoff({ ...baseSmoke, freshBreachWindow: true, readyAllyForBreach: true }).breachSupported,
    true,
    'fresh breach with ready ally crosses smoke',
  );
  assert.equal(
    evaluateSmokeEdgeTradeoff({ ...baseSmoke, smokePushTendency: 0.85, closeRangeAdvantage: 0.9, decision: 'pressure', waitAge: 4, readyAllyForBreach: true }).action,
    'cross',
    'aggressive close-range player with support can push through smoke instead of freezing',
  );

  const quietFlank = evaluateFlankReleaseScore({
    alreadyTriggered: false,
    bombPlanted: false,
    remaining: 70,
    freshOppositeChaos: false,
    armedAge: 1.0,
    oppositePressure: 0,
    lurkPatience: 0.8,
    aggression: 0.3,
  });
  assert.equal(quietFlank.release, false, 'patient lurker holds briefly early on quiet flank');
  const chaosFlank = evaluateFlankReleaseScore({
    alreadyTriggered: false,
    bombPlanted: false,
    remaining: 70,
    freshOppositeChaos: true,
    armedAge: 1.5,
    oppositePressure: 0.6,
    lurkPatience: 0.8,
    aggression: 0.3,
  });
  assert.equal(chaosFlank.release, true, 'fresh opposite-site chaos releases the flank immediately');
});

test('7. Real CS spray recoil eliminates mid-spray crosshair tracking and requires manual recoil pull-down prediction', () => {
  const mkRng = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
  const skills = { flick: 0.78, tracking: 0.85, precision: 0.78, reactions: 0.78, composure: 0.78, mouseSensitivity: 1 };

  // A) Compare smooth pursuit tracking during non-spray vs active spray (`spraying: true`).
  const aimTrack = startLiveManualAim('target', 0, 0, 0, 0, 0, 0);
  const aimSpray = startLiveManualAim('target', 0, 0, 0, 0, 0, 0);
  const rngA = mkRng(701), rngB = mkRng(701);
  // Seed initial adjustment so tracking would normally be active.
  stepLiveManualAim(aimTrack, 0.02, 0, skills, 1 / 30, 0, rngA, { spraying: false });
  stepLiveManualAim(aimSpray, 0.02, 0, skills, 1 / 30, 0, rngB, { spraying: true });
  for (let i = 2; i <= 10; i++) {
    const t = i / 30;
    const movingTargetYaw = i * 0.014;
    stepLiveManualAim(aimTrack, movingTargetYaw, 0, skills, t, 0, rngA, { spraying: false });
    stepLiveManualAim(aimSpray, movingTargetYaw, 0, skills, t, 0, rngB, { spraying: true });
  }
  assert.ok(Math.abs(aimTrack.velYaw ?? 0) > 0.08, `non-spray tracking builds smooth pursuit velocity (got ${aimTrack.velYaw})`);
  assert.ok(Math.abs(aimSpray.velYaw ?? 0) < 0.01, `active spray eliminates crosshair pursuit velocity (got ${aimSpray.velYaw})`);

  // B) Higher recoilControl predicts more of the real AK-47 pattern; lower control under-pulls and lags horizontal flip.
  const trueOffset = liveSprayOffset('ak47', 10, false);
  const proPull = livePredictedSprayPull('ak47', 10, 0.9, 0.85, 0, false);
  const novicePull = livePredictedSprayPull('ak47', 10, 0.25, 0.35, 0.4, false);
  assert.ok(proPull.pitch > novicePull.pitch + 0.025, `pro vertical pull (${proPull.pitch.toFixed(4)}) must exceed novice (${novicePull.pitch.toFixed(4)})`);
  assert.ok(Math.abs(trueOffset.pitch - proPull.pitch) < Math.abs(trueOffset.pitch - novicePull.pitch), 'pro pull leaves smaller real bullet climb residual');

  // C) In live simulation, a spraying AK-47 bot physically pulls p.pitch DOWN below target eye level instead of keeping crosshair glued to head/chest.
  const sim = makeSim(702, 'fontessa');
  const shooter = sim.actors.find(a => a.attacking);
  const enemy = sim.actors.find(a => !a.attacking);
  const aEntry = authoredTactics(sim.map).A.entries[0];
  Object.assign(shooter, {
    hp: 100, weapon: 'ak47', equipped: 'ak47', ammo: 30,
    x: aEntry.x, z: aEntry.z - 5, jumpY: 0, yaw: 0, pitch: 0,
    target: enemy.id, acquired: sim.time - 1, seenAt: sim.time, reaction: 0.1,
    burst: 6, sprayIndex: 7, decision: 'pressure',
    aimPoint: { x: aEntry.x, z: aEntry.z + 9 }, sampledHeadY: 1.5, sampledAimZone: 'body',
  });
  Object.assign(enemy, { hp: 1000, x: aEntry.x, z: aEntry.z + 9, jumpY: 0, yaw: Math.PI });
  for (let k = 0; k < 10; k++) {
    sim.time += 1 / 30;
    sim.manualAimAt(shooter, enemy, shooter.aimPoint);
  }
  assert.ok(shooter.sprayAnchor, 'active spray anchors target reference instead of magnetically chasing');
  assert.ok((shooter.pitch ?? 0) < -0.025, `spraying AK bot must physically pull crosshair down (got pitch=${shooter.pitch})`);
});

test('8. Non-proximity utility & trades: solo pop-flash works behind cover, distant crossfire beats wall-blocked proximity, and supportFlasher uses throw reach', () => {
  // A) Solo player behind cover with gun disadvantage chooses flash WITHOUT needing a teammate < 10m away.
  const soloCoverFlash = evaluateContactUtilityChoice({
    hasFlash: true, hasSmoke: false, exposedToTarget: false, coverNearby: true,
    targetDistance: 16, weaponRangeFit: 0.35, hp: 85, targetHp: 100, targetBlinded: false,
    carryingBomb: false, postPlantRetake: false, allyCanCapitalize: false,
    selfFlash: 0.8, popFlashPreference: 0.75, visionDenial: 0.5, utilityExecution: 0.75, duelCommitment: 0.25,
  });
  assert.equal(soloCoverFlash.choice, 'flash', 'solo cover player can self pop-flash without a nearby teammate');

  // Exposed open-ground rifler does NOT flash just because a teammate is nearby.
  const exposedRifler = evaluateContactUtilityChoice({
    hasFlash: true, hasSmoke: false, exposedToTarget: true, coverNearby: false,
    targetDistance: 16, weaponRangeFit: 0.92, hp: 90, targetHp: 100, targetBlinded: false,
    carryingBomb: false, postPlantRetake: false, allyCanCapitalize: true,
    selfFlash: 0.5, popFlashPreference: 0.5, visionDenial: 0.5, utilityExecution: 0.6, duelCommitment: 0.6,
  });
  assert.equal(exposedRifler.choice, 'fight', 'exposed open-ground rifler fights instead of flashing because an ally is nearby');

  // B) Direct crossfire angle beats a closer teammate blocked by a long wall route (`etaSeconds: 3.8`).
  const directCrossfire = evaluateTradeResponse({
    etaSeconds: 0, hasDirectSightline: true, weaponRangeFit: 0.85, hp: 85,
    pairedWithVictim: false, sameSector: true, isAnchorHoldingOtherThreat: false,
    tradingSkill: 0.65, synchronizedPeek: 0.6, aggression: 0.55, playDiscipline: 0.6, victimDied: true,
  });
  const wallBlockedClose = evaluateTradeResponse({
    etaSeconds: 3.8, hasDirectSightline: false, weaponRangeFit: 0.85, hp: 100,
    pairedWithVictim: false, sameSector: true, isAnchorHoldingOtherThreat: false,
    tradingSkill: 0.65, synchronizedPeek: 0.6, aggression: 0.55, playDiscipline: 0.6, victimDied: true,
  });
  assert.equal(directCrossfire.shouldRespond, true, 'direct crossfire angle responds to trade');
  assert.equal(wallBlockedClose.shouldRespond, false, 'wall-blocked teammate with >3.6s route ETA does not suicide-sprint');

  // C) supportFlasher selects a teammate 21m from the entry (beyond old 16m bubble) when within 29m physical throw reach of the threat.
  const sim = makeSim(801, 'fontessa');
  const ts = sim.actors.filter(a => a.attacking);
  const entry = ts[0], support = ts[1];
  const threat = authoredTactics(sim.map).A.holds[0];
  Object.assign(entry, { hp: 100, x: threat.x - 10, z: threat.z - 6, jumpY: 0, flash: 0, bomb: false });
  Object.assign(support, { hp: 100, x: threat.x + 11, z: threat.z - 14, jumpY: 0, flash: 1, bomb: false });
  assert.ok(Math.hypot(entry.x - support.x, entry.z - support.z) > 18, 'support starts >18m away from entry');
  const picked = sim.supportFlasher(entry, [entry, support], threat);
  assert.equal(picked?.id, support.id, 'supportFlasher uses physical throw reach to threat rather than <16m proximity to entry');
});

test('9. Dynamic follow vs. spread prevents 5-man proximity conga lines while keeping uncrowded entry-trade pairing', () => {
  const pairedUncrowded = evaluateFollowVsSpread({
    isPairedEntry: true, frontActive: true, sameLaneAlignment: 0.9, routeGapSeconds: 0.9,
    crowdingAtFront: 0, selectedIsSplitOrFlank: false, executing: true,
    tradingSkill: 0.75, packSpacing: 0.7, coordination: 0.7, soloInitiative: 0.45, freedom: 0.5,
  });
  assert.equal(pairedUncrowded.follow, true, 'uncrowded paired trader stays spaced behind active entry');

  const crowdedSplit = evaluateFollowVsSpread({
    isPairedEntry: false, frontActive: true, sameLaneAlignment: 0.5, routeGapSeconds: 1.4,
    crowdingAtFront: 2, selectedIsSplitOrFlank: true, executing: false,
    tradingSkill: 0.55, packSpacing: 0.5, coordination: 0.55, soloInitiative: 0.75, freedom: 0.7,
  });
  assert.equal(crowdedSplit.follow, false, 'crowded front + split/flank approach spreads dynamically instead of forming a proximity train');
});

test('personal perception forecasts the held gun, and new body sightings do not refresh an old weapon read', () => {
  const sim = makeSim(303);
  const shooter = sim.actors.find(a => a.attacking);
  const opponent = sim.actors.find(a => !a.attacking);
  Object.assign(shooter, { hp: 100, armor: 100, ammo: 20, weapon: 'mp9', equipped: 'mp9', x: -18, z: -16, jumpY: 0, yaw: 0 });
  Object.assign(opponent, { hp: 100, x: -18, z: 14, jumpY: 0, weapon: 'sniper', equipped: 'knife' });
  sim.enemyEconomy[shooter.team].read = { ...sim.enemyEconomy[shooter.team].read, estimatedAvgCash: 6000, awpLikely: false };

  // Control body and weapon visibility independently, as when a wall hides the gun but leaves the head showing.
  sim.visible = (viewer, target) => viewer === shooter && target === opponent;
  let gunVisible = true;
  sim.visibleHeldObject = () => gunVisible ? { x: opponent.x, y: 1.3, z: opponent.z } : undefined;
  const book = () => shooter.intel.contacts.find(c => c.enemyId === opponent.id);
  const matchup = () => sim.engagementForecast(shooter, opponent.id)(30);

  sim.perceive(shooter);
  assert.equal(book()?.weaponSight, undefined, 'a visible knife never identifies a stowed sniper');
  const prior = matchup();
  sim.time += .2;
  opponent.equipped = 'nova';
  gunVisible = false;
  sim.perceive(shooter);
  assert.equal(book()?.weaponSight, undefined, 'a body sighting with an occluded gun carries no gun read');
  assert.deepEqual(matchup(), prior, 'engine truth cannot affect the forecast until the gun is observed');

  sim.time += .2;
  gunVisible = true;
  sim.perceive(shooter);
  const observed = book()?.weaponSight;
  assert.deepEqual(observed, { weapon: 'nova', observed: sim.time });
  const fresh = matchup();
  assert.ok(fresh.win > prior.win, 'the visible shotgun matters more to this long duel than the full-buy prior');

  sim.time += 12;
  gunVisible = false;
  opponent.equipped = 'ak47';
  sim.perceive(shooter);
  assert.deepEqual(book()?.weaponSight, observed, 'later body sightings preserve the weapon clock');
  assert.ok(matchup().win < fresh.win, 'stale weapon certainty gives way to the team estimate');
});

test('a short safe exposure favors the faster damaging fight, even at the same relative matchup', () => {
  const base = {
    visibleContact: 1, confidence: 1, readiness: 1, support: 0, danger: .2, health: 1,
    commitment: 0, initiative: .5, repeatCost: 0, taskCost: 0, returnMomentum: 0, coverAvailability: .9,
  };
  const margin = (engagement, coverSeconds) => {
    const { fight, reset } = evaluateLiveContactPosition({ ...base, engagement, coverSeconds });
    return fight - reset;
  };
  const short = { ours: .8, theirs: 1.2, win: .6 };
  const slow = { ours: 1.6, theirs: 2.4, win: .6 };
  assert.ok(margin(short, .55) > margin(slow, .55), 'the time limit distinguishes exchanges with equal relative odds');
  assert.ok(margin(slow, undefined) > margin(slow, .55), 'cover opens a reset option before the slow exchange pays off');

  for (const weapon of ['mp9', 'mac10']) {
    const side = { weapon, hp: 100, armored: true, precision: .5 };
    const enemies = [{ weapon: 'ak47', weight: 1 }];
    const near = liveExpectedEngagement(6, side, enemies);
    const far = liveExpectedEngagement(44, side, enemies);
    assert.ok(margin(near, .55) > margin(far, .55), `${weapon} can do more in a short exposure at close range`);
  }
});


test('bots move into reachable cover more often with a bad weapon matchup and time to reset', () => {
  const run = (seed, { weapon = 'mp9', urgency = 0, trade = false } = {}) => {
    const sim = makeSim(seed);
    const shooter = sim.actors.find(a => a.attacking);
    const opponent = sim.actors.find(a => !a.attacking);
    const from = { x: 4, z: -50 };
    const enemy = { x: 20, z: -20 };
    const yaw = Math.atan2(enemy.x - from.x, enemy.z - from.z);
    const shooterFloor = sim.map.terrain.groundHeight(from);
    const opponentFloor = sim.map.terrain.groundHeight(enemy);
    Object.assign(shooter, {
      ...from, groundY: shooterFloor, jumpY: shooterFloor, yaw, hp: 70, armor: 100, weapon, equipped: weapon, ammo: 15,
      target: opponent.id, acquired: sim.time - 1.75, seenAt: sim.time, reaction: .2,
      engagementShots: 3, engagementDamaged: false, damageAt: sim.time - .6, underFireAt: sim.time - .4,
      retreatUntil: 0, decision: 'probe', path: [], goal: undefined, peek: undefined,
      approachContext: { timePressure: urgency, expectedThreat: 1, uncheckedUncertainty: 0 },
      tradeContext: trade ? { point: enemy, until: sim.time + 1 } : undefined,
    });
    Object.assign(opponent, {
      ...enemy, groundY: opponentFloor, jumpY: opponentFloor, yaw: yaw + Math.PI, hp: 100,
      weapon: 'ak47', equipped: 'ak47', speed: 0, lastShot: sim.time,
    });
    assert.ok(sim.visible(shooter, opponent, false), 'fixture has a real opening sightline');
    rememberLiveIntel(shooter.intel, {
      ...enemy, key: `enemy:${opponent.id}`, enemyId: opponent.id, observerId: shooter.id,
      source: 'sight', observed: sim.time, uncertainty: .45, confidence: .98,
      weaponHint: 'rifle', weaponSight: { weapon: 'ak47', observed: sim.time },
    }, sim.time);

    sim.stepDuelMovement(shooter, opponent, 1 / 30);
    if (shooter.retreatUntil <= sim.time) return 0;
    const cover = shooter.goal;
    assert.ok(cover && shooter.path.length && sim.map.walkable(cover));
    assert.equal(sim.map.sightline(cover, opponent), false, 'the selected route leads behind cover');
    const rangeToCover = p => Math.hypot(p.x - cover.x, p.z - cover.z);
    assert.ok(rangeToCover(shooter) < rangeToCover(from), 'the bot physically moves toward its cover goal');
    return 1;
  };
  const seeds = [101, 202, 303];
  const resets = options => seeds.reduce((count, seed) => count + run(seed, options), 0);
  const mismatched = resets();
  assert.ok(mismatched > resets({ weapon: 'ak47' }), 'a competitive weapon keeps the lane more often');
  assert.ok(mismatched > resets({ urgency: 1 }), 'an urgent objective keeps the fight worthwhile more often');
  assert.ok(mismatched > resets({ trade: true }), 'a live trade opportunity keeps the fight worthwhile more often');
});
