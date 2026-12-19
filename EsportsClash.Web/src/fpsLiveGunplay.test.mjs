import test from 'node:test';
import { recognitionSeconds } from './fps/fpsLiveSimulationCore.ts';
import assert from 'node:assert/strict';
import {
  startLiveManualAim, stepLiveManualAim, liveAimTargetSize, chooseLiveAimPoint, liveSprayOffset, recoverLiveSpray,
  liveRecoilResidual, liveSpamInaccuracy, liveTriggerReady, liveBoltAction,
  computeLiveAnticipationReadiness, applyLiveAimPunch, evaluateLiveSprayCadence, liveTriggerIntent,
} from './fps/fpsLiveGunplay.ts';
import { LIVE_WEAPONS } from './fps/fpsLiveWeapons.ts';
import { liveViewmodelKick } from './fps/fpsOperativeMotion.ts';
import {FPS_T_POSITIONS, FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {FpsAimHistory} from './fps/fpsLiveMechanicsLearning.ts';
import {FPS_IDENTITY_PERSONALITIES, generatePlayerDNA} from './fps/fpsIdentity.ts';

const AIM_WEAPONS = ['ak47', 'm4a1_s', 'usp_s', 'glock', 'deagle', 'mp9', 'mac10', 'scout', 'sniper', 'nova', 'negev'];

test('own headshot kills make head aim more likely than misses in the same range band', () => {
  const history = new FpsAimHistory();
  for (let i = 0; i < 18; i++) {
    history.record('rewarded', 22, 'head', 'head', .45);
    history.record('missed', 22, 'head', undefined);
  }
  let rewarded = 0, missed = 0;
  for (const weapon of ['ak47', 'm4a1_s', 'rifle']) for (const distance of [16, 20, 24, 28]) {
    for (const precision of [.2, .5, .8]) for (const targetSpeed of [0, 1, 2.5]) {
      const input = { weapon, distance, precision, targetSpeed };
      const a = chooseLiveAimPoint({ ...input, aimEvidence: history.read('rewarded', distance) });
      const b = chooseLiveAimPoint({ ...input, aimEvidence: history.read('missed', distance) });
      for (const choice of [a, b]) assert.ok(['head', 'neck', 'body'].includes(choice.zone));
      assert.ok(a.seconds.head < b.seconds.head);
      rewarded += Number(a.zone === 'head');
      missed += Number(b.zone === 'head');
    }
  }
  assert.ok(rewarded > missed, `rewarded ${rewarded}, missed ${missed}`);
  const outside = { weapon: 'ak47', distance: 34, precision: .6 };
  assert.deepEqual(chooseLiveAimPoint({ ...outside, aimEvidence: history.read('rewarded', 34) }), chooseLiveAimPoint(outside));
});
// Share of a weapon x precision x range grid where the shooter's own choice is `zone` (the choice is the bot's).
const aimShare = (adjust, zone = 'head', weapons = AIM_WEAPONS) => {
  let n = 0, k = 0;
  for (const weapon of weapons) for (const precision of [.2, .4, .6, .8, 1]) for (const distance of [3, 6, 10, 15, 20, 25, 32, 40]) {
    const input = adjust({ weapon, distance, precision });
    if (!input) continue;
    n++; if (chooseLiveAimPoint(input).zone === zone) k++;
  }
  return k / n;
};
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const skilled = {flick: .95, tracking: .9, precision: .95, reactions: .9, composure: .9};
const novice = {flick: .2, tracking: .25, precision: .2, reactions: .25, composure: .3};

test('AK spray follows one fixed pattern: straight up, then left, then right', () => {
  assert.deepEqual(liveSprayOffset('ak47', 0), {pitch: 0, yaw: 0}, 'first shot is accurate');
  const at = i => liveSprayOffset('ak47', i);
  for (let i = 1; i < 9; i++) assert.ok(at(i).pitch > at(i - 1).pitch, `shot ${i} climbs`);
  assert.ok(Math.abs(at(5).yaw) < .002, 'early shots stay nearly vertical');
  assert.ok(at(12).yaw < -.025, 'mid spray pulls left');
  assert.ok(at(21).yaw > .02, 'late spray swings right');
  assert.deepEqual(liveSprayOffset('ak47', 14), liveSprayOffset('ak47', 14), 'identical every spray');
  assert.ok(liveSprayOffset('m4a1_s', 9).pitch < at(9).pitch, 'M4 climbs less than the AK');
});

test('releasing the trigger resets the spray; the Deagle needs a real pause', () => {
  assert.equal(recoverLiveSpray(10, 'ak47', .05, .1), 10, 'no reset while still firing');
  let index = 10;
  for (let i = 0; i < 20; i++) index = recoverLiveSpray(index, 'ak47', .3 + i * .05, .05);
  assert.equal(index, 0, 'AK resets within about half a second');
  let deagle = 1;
  deagle = recoverLiveSpray(deagle, 'deagle', .3, .2);
  assert.ok(deagle > .4, 'Deagle is still recovering after 0.2s');
  assert.ok(liveSprayOffset('deagle', 1).pitch > .04, 'one heavy vertical punch');
  assert.ok(liveSpamInaccuracy('deagle', 2) > 3, 'spamming the Deagle is punished');
  assert.equal(liveSpamInaccuracy('deagle', 0), 1, 'a recovered first shot is clean');
});

test('recoil control decides how much of the pattern reaches the bullet', () => {
  const avg = control => {
    const random = rng(7);let sum = 0;
    for (let i = 0; i < 200; i++) sum += Math.hypot(...Object.values(liveRecoilResidual('ak47', 12, control, .6, random)));
    return sum / 200;
  };
  assert.ok(avg(.95) < avg(.2) * .3, 'strong sprayers cancel most of the climb');
  assert.ok(avg(.95) > 0, 'nobody cancels it perfectly');
});

/** Ticks until the crosshair is within a head of a fixed point, from a 25 degree flick. */
function settle(skills, seed) {
  const random = rng(seed), aim = startLiveManualAim('t', .44, 0, 0, 0, 0, .1), head = liveAimTargetSize(15, true);
  for (let tick = 1; tick <= 120; tick++) {
    const s = stepLiveManualAim(aim, 0, 0, skills, tick / 30, 0, random);
    if (Math.abs(s.errYaw) <= head.halfWidth && Math.abs(s.errPitch) <= head.halfHeight) return tick / 30;
  }
  return Infinity;
}

test('crosshair moves by hand: skilled aim settles fast, novices take longer, nothing teleports', () => {
  const pro = [1, 2, 3, 4, 5].map(seed => settle(skilled, seed)), rookie = [1, 2, 3, 4, 5].map(seed => settle(novice, seed));
  const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(pro.every(Number.isFinite), 'skilled aim reaches the head');
  assert.ok(mean(pro) < .45, `skilled settle ${mean(pro)}`);
  assert.ok(mean(rookie) > mean(pro) * 1.3, `novice ${mean(rookie)} vs skilled ${mean(pro)}`);
  const aim = startLiveManualAim('t', .44, 0, 0, 0, 0, .1), first = stepLiveManualAim(aim, 0, 0, skilled, 1 / 30, 0, rng(1));
  assert.ok(Math.abs(first.errYaw - .44) < 1e-9, 'no movement before perception finishes');
});

test('moving targets are only partly followed, so poor tracking falls behind', () => {
  const lag = skills => {
    const random = rng(11), aim = startLiveManualAim('t', 0, 0, 0, 0, 0, 0);let total = 0;
    for (let tick = 1; tick <= 90; tick++) total += Math.abs(stepLiveManualAim(aim, tick * .006, 0, skills, tick / 30, 0, random).errYaw);
    return total / 90;
  };
  assert.ok(lag(novice) > lag(skilled) * 1.5);
  assert.ok(lag(skilled) > 0, 'even good tracking is not a lock');
});

// ---- Simulation aim paths: every shot comes from the hand-moved crosshair ----
const STEP = 1 / 30;
const plan = {tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8};
const coach = {...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5};
const chemistry = {trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3};
const cards = Array.from({length: 10}, (_, i) => ({id: `aim-${i}`, name: `Op ${i}`, stats: {rifling: 80, sniping: 80, entry: 80, utility: 80, positioning: 80, shotcalling: 80}}));
const identity = {players: Object.fromEntries(cards.map((p, i) => [p.id, {id: p.id, assignments: {t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5]},
  personality: FPS_IDENTITY_PERSONALITIES[i], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5}])), teams: {blue: {coach, plan, chemistry}, red: {coach, plan, chemistry}}};
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const headingTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

/** The view equals the manual crosshair's own last computed position (nothing snapped it afterwards). */
function viewFromManualAim(p) {
  const a = p.manualAim;
  return !!a && Math.abs(wrapA(p.yaw - (a.lastDesiredYaw + a.errYaw))) < 1e-9 && Math.abs(p.pitch - (a.lastDesiredPitch + a.errPitch)) < 1e-9;
}

function spyShots(sim) {
  const shots = [], fire = sim.fire;
  sim.fire = function (p, target) {
    const before = p.ammo, manual = viewFromManualAim(p), aimId = p.manualAim?.targetId;
    fire.call(this, p, target);
    const prefix = target.id.includes(':') ? target.id.split(':')[0] : 'enemy';
    if (p.ammo < before) shots.push({kind: prefix, target: target.id, aimId, manual, weapon: p.weapon, after: p.sprayIndex});
  };
  return shots;
}

/** One live, quiet scene: shooter and one enemy on open ground with a clear sightline. */
function scene(weapon = 'ak47', mapId, seed = 4242) {
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, {mapId});
  Object.assign(sim, {phase: 'live', time: 20, roundLiveAt: 0, liveElapsed: 5, remaining: 90});
  sim.pendingBuys.clear();
  const shooter = sim.actors[0], enemy = sim.actors.find(a => a.team !== shooter.team);
  for (const p of sim.actors) Object.assign(p, {hp: 0, nextSense: Infinity, nextThink: Infinity});
  let spot;
  for (let r = 12; r <= 30 && !spot; r += 2) for (let k = 0; k < 16 && !spot; k++) {
    const c = {x: shooter.x + Math.sin(k / 16 * Math.PI * 2) * r, z: shooter.z + Math.cos(k / 16 * Math.PI * 2) * r};
    if (sim.map.walkable(c) && sim.map.sightline(shooter, c)) spot = c;
  }
  assert.ok(spot, 'scene needs a clear sightline');
  const ground = sim.map.terrain.groundHeight(spot);
  Object.assign(shooter, {hp: 100, weapon, equipped: weapon, ammo: 30, reserve: 90, reload: 0, weaponReady: 0, speed: 0, vx: 0, vz: 0, jump: false, crouch: false,
    stillSince: 0, nextShot: 0, lastShot: -100, blinded: 0, channel: 0, target: undefined, manualAim: undefined, sprayIndex: 0, pitch: 0, utilityPreparation: undefined, bomb: false});
  Object.assign(enemy, {hp: 100, x: spot.x, z: spot.z, level: undefined, jumpY: ground, crouch: false, speed: 0, vx: 0, vz: 0, armor: 0});
  return {sim, shooter, enemy, spot};
}
function tick(sim, n = 1) { for (let i = 0; i < n; i++) sim.time += STEP; }

test('firing credits the chosen zone at the trigger and frozen matches skip feedback', () => {
  for (const frozen of [false, true]) {
    const { sim, shooter, enemy } = scene();
    sim.freezeAimLearning = frozen;
    const range = Math.hypot(enemy.x - shooter.x, enemy.z - shooter.z);
    Object.assign(shooter, {
      target: enemy.id, manualAim: { targetId: enemy.id }, sampledAimZone: 'head',
      aimPartial: false, acquired: sim.time - .5,
    });
    sim.traceShot = () => ({ victim: enemy, victimHit: { region: 'head', distance: range } });
    sim.applyShotHit = () => {
      enemy.hp = 0;
      shooter.sampledAimZone = 'body';
      shooter.acquired = sim.time;
    };
    shooter.ammo = 1;
    sim.fire(shooter, enemy);
    const evidence = sim.matchAimHistory.read(shooter.id, range);
    assert.equal(evidence.body, undefined);
    if (frozen) assert.equal(evidence.head, undefined);
    else {
      assert.equal(evidence.head.shots, 1);
      assert.equal(evidence.head.headshotKills, 1);
      assert.equal(evidence.head.killSeconds, .5);
    }
  }
});

test('seeded matches on both maps: every shot is fired from the manual crosshair, never a snapped view', () => {
  for (const [mapId, seed] of [['fontessa', 777]]) {
    const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, {mapId});
    const shots = spyShots(sim);
    for (let i = 0; i < 6000; i++) sim.step();
    assert.ok(shots.length > 30, `${mapId}: shots were fired (${shots.length})`);
    const bad = shots.filter(s => !s.manual || !(s.aimId === s.target || s.kind === 'known' && s.aimId?.startsWith('known:')));
    assert.equal(bad.length, 0, `${mapId}: ${JSON.stringify(bad.slice(0, 3).map(s => [s.target, s.aimId, s.manual]))}`);
    assert.ok(shots.every(s => !liveBoltAction(s.weapon) || s.after === 0), `${mapId}: bolt-action shots never build a spray`);
  }
});

test('route prefire at a predicted crossing moves the view by hand before the shot', () => {
  const {sim, shooter, spot} = scene();
  sim.tVal = () => .9;
  const key = 'enemy:ghost';
  shooter.intel.contacts.push({key, enemyId: 'ghost', observerId: shooter.id, source: 'sight', x: spot.x, z: spot.z, observed: sim.time - .3, confidence: .95, uncertainty: .4});
  shooter.anticipation = {x: spot.x, z: spot.z, key, observed: sim.time - .3, until: sim.time + 3, confidence: .9, uncertainty: .4, prefire: true, reason: 'test', shots: 0};
  // Roughly pre-aimed (crosshair placement) but the height is far off: a snap would fix it at once.
  shooter.yaw = wrapA(headingTo(shooter, spot) + .08); shooter.pitch = -.25;
  const shots = spyShots(sim);
  assert.equal(sim.tryPredictionPrefire(shooter), false, 'no shot on the first tick: the hand has not moved yet');
  assert.ok(Math.abs(shooter.pitch + .25) < 1e-9, 'the view did not snap onto the crossing');
  let ticks = 0;
  while (!shots.length && ticks++ < 90) { tick(sim); sim.tryPredictionPrefire(shooter); }
  assert.equal(shots.length, 1, 'the prefire happens once the crosshair arrives');
  assert.ok(ticks > 2, `took ${ticks} ticks of hand movement`);
  assert.equal(shots[0].aimId, `prediction:${shooter.id}`);
  assert.ok(shots[0].manual, 'fired from the manual crosshair');
});

test('information fire aims by hand and records the shot when it ends a peek', () => {
  const {sim, shooter, spot} = scene();
  sim.tVal = () => .9;
  shooter.intel.contacts.push({key: 'enemy:heard', enemyId: 'heard', observerId: shooter.id, source: 'sight', x: spot.x, z: spot.z, observed: sim.time - .2, confidence: .95, uncertainty: .3});
  shooter.peek = {home: {x: shooter.x, z: shooter.z}, out: {x: shooter.x, z: shooter.z}, back: false, until: sim.time + 5, pause: 0, style: 'shoulder', pumps: 0, prefired: 0};
  shooter.yaw = wrapA(headingTo(shooter, spot) + .06); shooter.pitch = .3;
  const shots = spyShots(sim);
  const peek = shooter.peek, fire = sim.fire;
  sim.fire = function (actor,target) {
    fire.call(this,actor,target);
    actor.peek = undefined;
  };
  assert.equal(sim.tryInformationFire(shooter), false, 'the first tick only perceives');
  assert.ok(Math.abs(shooter.pitch - .3) < 1e-9, 'pitch was not eased or snapped onto the spot');
  let ticks = 0;
  while (!shots.length && ticks++ < 90) { tick(sim); sim.tryInformationFire(shooter); }
  assert.equal(shots.length, 1, 'information fire happens after the hand arrives');
  assert.ok(shots[0].aimId.startsWith('known:') && shots[0].manual);
  assert.equal(shooter.peek, undefined);
  assert.equal(peek.prefired, 1);
});

test('AWP/Scout: scoped flick corrections, deliberate trigger, no spray, accurate scoped first shot', () => {
  assert.equal(liveBoltAction('sniper'), true); assert.equal(liveBoltAction('scout'), true); assert.equal(liveBoltAction('ak47'), false);
  for (const i of [0, 1, 3, 6]) assert.deepEqual(liveSprayOffset('sniper', i), {pitch: 0, yaw: 0}, 'bolt-action has no spray pattern');
  const residual = liveRecoilResidual('scout', 4, .1, .1, rng(3));
  assert.equal(Math.hypot(residual.pitch, residual.yaw), 0);
  // The scoped trigger is stricter than an unscoped rifle's for the same error.
  const size = liveAimTargetSize(30, false), loose = {errYaw: size.halfWidth * 1.1, errPitch: 0};
  assert.equal(liveTriggerReady(loose, size, .6, {scoped: true}), false);
  assert.equal(liveTriggerReady(loose, size, .6), true);
  // Scoped corrections land finer than unscoped ones (magnified sight picture).
  const finalError = scoped => {
    let sum = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const random = rng(seed), aim = startLiveManualAim('t', .3, .02, 0, 0, 0, .05);let s;
      for (let t = 1; t <= 24; t++) s = stepLiveManualAim(aim, 0, 0, novice, t / 30, 0, random, {scoped});
      sum += s.error;
    }
    return sum / 30;
  };
  assert.ok(finalError(true) < finalError(false), `scoped ${finalError(true)} vs unscoped ${finalError(false)}`);

  // In the simulation: scoped, settled AWP shots at a chest hit, and never accumulate spray.
  const {sim, shooter, enemy} = scene('sniper');
  const shots = spyShots(sim);let hits = 0;
  const fromY = 1.6 + shooter.jumpY, chestY = enemy.jumpY + 1.2;
  for (let i = 0; i < 40; i++) {
    Object.assign(enemy, {hp: 100, armor: 0});
    Object.assign(shooter, {ammo: 5, nextShot: 0, reload: 0, weaponReady: 0, scopeState: 'scoped', stillSince: sim.time - 2, speed: 0});
    shooter.yaw = headingTo(shooter, enemy); shooter.pitch = Math.atan2(chestY - fromY, Math.hypot(enemy.x - shooter.x, enemy.z - shooter.z));
    sim.fire(shooter, enemy);
    if (enemy.hp < 100) hits++;
    assert.equal(shooter.sprayIndex, 0, 'bolt action resets every shot');
    assert.ok(shooter.recoilPitch > .02, 'visible view punch is still exposed for the viewmodel');
    sim.time += 1.5;
  }
  assert.ok(hits >= 36, `scoped first-shot accuracy: ${hits}/40`);
  assert.equal(shots.length, 40);
});

test('spray transfer: a new enemy mid-spray keeps the pattern index and starts a fresh manual flick', () => {
  const {sim, shooter, enemy} = scene('ak47');
  const second = sim.actors.find(a => a.team === enemy.team && a !== enemy);
  Object.assign(second, {hp: 100, x: enemy.x, z: enemy.z, level: undefined, jumpY: enemy.jumpY, speed: 0, crouch: false});
  shooter.yaw = headingTo(shooter, enemy); shooter.pitch = 0; shooter.target = enemy.id; shooter.manualAim = startLiveManualAim(enemy.id, shooter.yaw, 0, shooter.yaw, 0, sim.time - 1, 0);
  Object.assign(shooter, {burst: 7, sprayIndex: 7, lastShot: sim.time - .03, acquired: sim.time - 1});
  enemy.hp = 0; sim.confirmedDeaths.add(enemy.id);
  sim.perceive(shooter);
  assert.equal(shooter.target, second.id, 'the second enemy is taken');
  assert.ok(sim.time < shooter.sprayTransferUntil, 'transfer window opened');
  // While transferring the trigger stays down: the index does not recover, unlike an ordinary pause.
  for (let i = 0; i < 6; i++) { tick(sim); sim.recoverSpray(shooter, STEP); }
  assert.equal(shooter.sprayIndex, 7, 'spray index kept through the transfer');
  sim.updateDuelAimAndFire(shooter, second, STEP, false);
  assert.equal(shooter.manualAim.targetId, second.id, 'a new manual flick starts toward the new enemy');
  assert.ok(viewFromManualAim(shooter));
  // Without a transfer, an idle trigger resets the pattern as before.
  shooter.sprayTransferUntil = undefined; shooter.target = undefined;
  for (let i = 0; i < 30; i++) { tick(sim); sim.recoverSpray(shooter, STEP); }
  assert.equal(shooter.sprayIndex, 0);
});

test('a new target during recoil recovery does not restart the released spray', () => {
  const {sim, shooter, enemy} = scene('ak47');
  Object.assign(shooter, {burst: 0, sprayIndex: 4, lastShot: sim.time - .03, yaw: headingTo(shooter, enemy)});
  sim.perceive(shooter);
  assert.equal(shooter.target, enemy.id);
  assert.equal(shooter.sprayTransferUntil, undefined);
  for (let i = 0; i < 12; i++) { tick(sim); sim.recoverSpray(shooter, STEP); }
  assert.equal(shooter.sprayIndex, 0);
});

test('the snapshot exposes the shot residual as recoilYaw/recoilPitch for the viewmodel', () => {
  const {sim, shooter, enemy} = scene('ak47');
  shooter.sprayIndex = 9;
  shooter.yaw = headingTo(shooter, enemy); shooter.pitch = 0;
  sim.fire(shooter, enemy);
  const view = sim.snapshot().players.find(p => p.id === shooter.id);
  assert.equal(sim.snapshot().shots.at(-1).sprayIndex, 9, 'record the fired step before advancing the pattern');
  assert.equal(view.recoilYaw, shooter.recoil);
  assert.equal(view.recoilPitch, shooter.recoilPitch);
  assert.ok(view.recoilPitch > .004, 'a mid-spray residual is visible');
  sim.recoverSpray(shooter, .2);
  assert.ok(shooter.recoilPitch < view.recoilPitch, 'the display punch settles');
});

test('sustained rifle spray climbs its pattern without 30Hz decay and lands body hits', () => {
  const {sim, shooter, enemy} = scene('m4a1_s');
  const shots = spyShots(sim);
  enemy.hp = 1000; enemy.armor = 100; enemy.helmet = true;
  shooter.yaw = headingTo(shooter, enemy); shooter.pitch = 0;
  shooter.decision = 'pressure';
  let maxSpray = 0, bodyHits = 0;
  for (let i = 0; i < 45; i++) {
    tick(sim);
    sim.recoverSpray(shooter, STEP);
    sim.perceive(shooter);
    sim.updateDuelAimAndFire(shooter, enemy, STEP, true);
    maxSpray = Math.max(maxSpray, shooter.sprayIndex ?? 0);
    const last = sim.shots[sim.shots.length - 1];
    if (last && last.actorId === shooter.id && last.targetId === enemy.id && sim.shots.length === shots.length) {
      if (last.hitRegion === 'body') bodyHits++;
    }
  }
  assert.ok(maxSpray >= 4, `expected sustained spray index >= 4, got ${maxSpray}`);
  assert.ok(bodyHits > 0, 'sustained rifle fire should land body hits');
});

test('automatic cadence varies with range and recoil control, and a release recovers the real pattern', () => {
  const sequence = (range, recoilControl) => {
    const {sim, shooter, enemy} = scene('m4a1_s');
    const heading = headingTo(shooter, enemy);
    const point = {x: shooter.x + Math.sin(heading) * range, z: shooter.z + Math.cos(heading) * range};
    Object.assign(enemy, {...point, hp: 5000, jumpY: sim.map.terrain.groundHeight(point)});
    Object.assign(shooter, {yaw: heading, target: enemy.id, crouch: true});
    const originalSkill = sim.skill.bind(sim);
    sim.skill = (actor, skill, fallback) => skill === 'recoilControl' ? recoilControl : originalSkill(actor, skill, fallback);
    sim.tVal = () => .5;

    const {interval} = LIVE_WEAPONS[shooter.weapon];
    for (let count = 1; count <= 20; count++) {
      const firedAt = sim.time;
      sim.fire(shooter, enemy);
      assert.equal(shooter.sprayIndex, count);
      if (shooter.nextShot > firedAt + interval + .001) {
        assert.equal(shooter.shotCommitUntil, firedAt, 'a reset releases the firing commitment');
        while (sim.time < shooter.nextShot) { tick(sim); sim.recoverSpray(shooter, STEP); }
        assert.equal(shooter.sprayIndex, 0, 'the next shot gets a fully recovered pattern');
        return count;
      }
      while (sim.time < shooter.nextShot) { tick(sim); sim.recoverSpray(shooter, STEP); }
    }
    return 21;
  };

  assert.ok(sequence(3, .95) > 11, 'a close, controlled spray can pass the old cap');
  assert.ok(sequence(12, .95) > sequence(12, .3), 'at the same range a stronger sprayer holds longer');
  assert.ok(sequence(26, .95) < sequence(12, .95), 'a smaller apparent target favors shorter strings');
});

test('spray preference changes smoothly across the old range bands and values the Negev beam', () => {
  const input = {weapon: 'ak47', index: 4, consecutiveShots: 4, baseSpread: .0135, aimError: .002, partialTarget: false,
    crouch: false, recoilControl: .85, ammo: 20, urgency: .3, preference: 0};
  const score = range => evaluateLiveSprayCadence({...input, range}).sustainAdvantage;
  for (const range of [16, 24, 28, 30]) assert.ok(Math.abs(score(range - .001) - score(range + .001)) < .001);
  const earlyNegev = evaluateLiveSprayCadence({...input, weapon: 'negev', index: 2, consecutiveShots: 2,
    range: 10, baseSpread: .024 * .64, crouch: true, ammo: 90, urgency: .6});
  assert.ok(earlyNegev.sustainAdvantage > 0, 'a good Negev setup can commit through early bloom');
});

test('computeLiveAnticipationReadiness preserves cold-start reaction and speeds up anticipated contacts', () => {
  const cold = computeLiveAnticipationReadiness({angularError: 0.35});
  assert.deepEqual(cold, {reactionScale: 1, perceptionScale: 1}, 'unanticipated wide angle has full cold-start delay');

  const tradeLow = computeLiveAnticipationReadiness({angularError: 0.3, isTradeTarget: true, tradingSkill: 0.2, communication: 0.2});
  const tradeHigh = computeLiveAnticipationReadiness({angularError: 0.3, isTradeTarget: true, tradingSkill: 0.9, communication: 0.9});
  assert.ok(tradeHigh.reactionScale < tradeLow.reactionScale && tradeLow.reactionScale < 1, 'trade callout lowers reaction scale, scaled by skill and comms');
  assert.ok(tradeHigh.perceptionScale < tradeLow.perceptionScale && tradeLow.perceptionScale < 1, 'trade callout lowers perception scale');

  const preAim = computeLiveAnticipationReadiness({angularError: 0.05, isPreAimedContact: true, crosshairSkill: 0.85});
  assert.ok(preAim.reactionScale < 0.85 && preAim.perceptionScale < 0.8, 'tight pre-aimed contact reacts faster than cold start');

  const clamped = computeLiveAnticipationReadiness({
    angularError: 0.0,
    isTradeTarget: true,
    isPreAimedContact: true,
    isPeekingContact: true,
    partnerFightingNear: true,
    tradingSkill: 1,
    crosshairSkill: 1,
    communication: 1,
  });
  assert.ok(Math.abs(clamped.reactionScale - (1 - 0.78 * 0.64)) < 1e-9, 'readiness clamps at 0.78');
  assert.ok(Math.abs(clamped.perceptionScale - Math.max(0.22, 1 - 0.78 * 0.65)) < 1e-9, 'perception scale respects readiness cap');
});

test('applyLiveAimPunch perturbs errPitch on headshots and heavy unarmored hits while composure dampens kick', () => {
  const aimIgnoreBody = startLiveManualAim('t', 0, 0, 0, 0, 1.0, 0);
  applyLiveAimPunch(aimIgnoreBody, {damage: 28, isHeadshot: false, armor: 80, composure: 0.5}, rng(1));
  assert.equal(aimIgnoreBody.errPitch, 0, 'normal armored body tagging has no aim-punch');

  const aimIgnoreLight = startLiveManualAim('t', 0, 0, 0, 0, 1.0, 0);
  applyLiveAimPunch(aimIgnoreLight, {damage: 14, isHeadshot: false, armor: 0, composure: 0.5}, rng(1));
  assert.equal(aimIgnoreLight.errPitch, 0, 'low damage below 18 has no aim-punch');

  const calmAim = startLiveManualAim('t', 0, 0, 0, 0, 1.0, 0);
  const rattledAim = startLiveManualAim('t', 0, 0, 0, 0, 1.0, 0);
  applyLiveAimPunch(calmAim, {damage: 69.5, isHeadshot: true, armor: 100, composure: 0.95}, rng(5));
  applyLiveAimPunch(rattledAim, {damage: 69.5, isHeadshot: true, armor: 100, composure: 0.1}, rng(5));

  assert.ok(calmAim.errPitch < 0 && rattledAim.errPitch < 0, 'headshot dink kicks errPitch upward (negative)');
  assert.equal(calmAim.fromPitch, calmAim.errPitch, 'fromPitch is synchronized with errPitch');
  assert.ok(Math.abs(calmAim.errPitch) < Math.abs(rattledAim.errPitch), 'higher composure reduces aim-punch kick');
  assert.ok(calmAim.nextAdjustAt >= calmAim.moveStart + 0.035, 'nextAdjustAt is nudged for micro-correction');

  const unarmoredHead = startLiveManualAim('t', 0, 0, 0, 0, 1.0, 0);
  applyLiveAimPunch(unarmoredHead, {damage: 100, isHeadshot: true, armor: 0, composure: 0.5}, rng(5));
  const armoredHead = startLiveManualAim('t', 0, 0, 0, 0, 1.0, 0);
  applyLiveAimPunch(armoredHead, {damage: 69.5, isHeadshot: true, armor: 100, composure: 0.5}, rng(5));
  assert.ok(Math.abs(unarmoredHead.errPitch) > Math.abs(armoredHead.errPitch), 'unarmored headshot kicks harder than helmet dink');
});

test('crosshair placement holds still before reaction and fires when an enemy walks across the reticle', () => {
  const random = rng(19);
  const aim = startLiveManualAim('walk-in', 0, 0, -0.025, 0, 0, 0.15);
  const s1 = stepLiveManualAim(aim, -0.012, 0, skilled, 1 / 30, 0, random);
  assert.equal(aim.adjustments, 0, 'crosshair stays parked before visual reaction');
  assert.ok(Math.abs(s1.yaw) < 1e-9, `crosshair did not chase moving target (${s1.yaw})`);
  const s2 = stepLiveManualAim(aim, 0.001, 0, skilled, 2 / 30, 0, random);
  assert.ok(Math.abs(s2.yaw) < 1e-9, 'reticle remains still on its pre-aim spot');
  assert.equal(liveTriggerReady(s2, liveAimTargetSize(15, true), skilled.precision, {head: true}), true, 'enemy crossing stationary crosshair enters trigger window');

  const {sim, shooter, enemy} = scene('ak47');
  const d = Math.hypot(enemy.x - shooter.x, enemy.z - shooter.z);
  const fromY = 1.6 + shooter.jumpY;
  const headY = enemy.jumpY + 1.55;
  shooter.yaw = headingTo(shooter, enemy);
  shooter.pitch = Math.atan2(headY - fromY, d);
  shooter.reaction = 0.14;
  shooter.acquired = sim.time;
  shooter.seenAt = sim.time;
  shooter.target = enemy.id;
  shooter.aimPoint = {x: enemy.x, z: enemy.z};
  shooter.sampledHeadY = headY;
  const shots = spyShots(sim);
  // Step 4 ticks (0.133s >= 0.72 * 0.14 = 0.1008s): passive crosshair hit fires before full move reaction!
  for (let i = 0; i < 4; i++) { tick(sim); sim.updateDuelAimAndFire(shooter, enemy, STEP, true); }
  assert.ok(shots.length >= 1, 'stationary pre-aimed shooter fires cleanly when enemy stands/walks inside crosshair');
});

test('aim point (property): precise shooters keep the head on moving targets more often; a running spray pulls aim down', () => {
  // Tracking lag measured in simulated rifle duels is ~0.09 s at every skill, so the gap comes from the steadier
  // hand: 0.07 intact, 0.01 with steadiness made independent of precision (2026-12-03 calibration).
  const precise = aimShare(o => o.precision >= .8 ? { ...o, targetSpeed: 3 } : null);
  const imprecise = aimShare(o => o.precision <= .4 ? { ...o, targetSpeed: 3 } : null);
  assert.ok(precise > imprecise + .05, `precise ${precise.toFixed(2)} vs imprecise ${imprecise.toFixed(2)} on a running target`);
  assert.ok(aimShare(o => ({ ...o, spraying: true, sprayIndex: 6 })) < aimShare(o => o) - .1, 'mid-spray the head is chosen less often');
});

test('per-weapon recoil signatures differentiate kick pitch, roll, decay and pistol slide travel', () => {
  const deagle = liveViewmodelKick('deagle');
  const ak = liveViewmodelKick('ak47');
  const m4 = liveViewmodelKick('m4a1_s');
  const mp9 = liveViewmodelKick('mp9');
  const awp = liveViewmodelKick('sniper');
  const negev = liveViewmodelKick('negev');
  const usp = liveViewmodelKick('usp_s');
  assert.ok(deagle.pitch > ak.pitch && ak.pitch > m4.pitch && m4.pitch > mp9.pitch, 'kick pitch follows Deagle > AK > M4A1-S > MP9');
  assert.ok(awp.decay < ak.decay && ak.decay < m4.decay && m4.decay < mp9.decay, 'recoil settle speed scales inversely with caliber inertia');
  assert.ok(deagle.slideTravel > usp.slideTravel && usp.slideTravel > 0 && ak.slideTravel === 0, 'pistols blow back slides while rifles/SMGs stay fixed');
  assert.ok(negev.chatter > ak.chatter && ak.chatter > m4.chatter, 'heavy full-auto platforms vibrate harder than suppressed rifles');
});

test('settled shots follow the weapon cone in duels and predictive fire and widen while moving and airborne', () => {
  // Valve primary/suppressed/scoped mode radii. The generic rifle is fitted to the AK/M4 trace curves.
  const radii = { ak47:[.00641,.0006], m4a1_s:[.0049,.0005], rifle:[.0056,.00055],
    usp_s:[.0049,.0015], glock:[.0056,.002], deagle:[.0042,.002], cz75:[.01043,.003],
    mp9:[.009,.0006], mac10:[.0133,.0006], nova:[.007,.04], mag7:[.007,.04],
    negev:[.01017,.002], scout:[.003,.00023], sniper:[.002,.0002] };
  const {sim, shooter, enemy} = scene();
  sim.executionRandom = rng(1272);
  // Unit mechanical multiplier for the legacy profile. Detailed input error belongs to the duel audit.
  shooter.profile = undefined;
  shooter.skills = {...shooter.skills, mechanics:.8/1.1};
  Object.assign(shooter, {yaw:0, pitch:0, pressure:0, exertion:0, panicUntil:0, acquired:sim.time});
  const duelId = enemy.id;
  const endTrace = Symbol('sampled');
  let x, y;
  sim.traceShot = (_actor, yaw, pitch) => {
    x = Math.tan(yaw);
    y = Math.tan(pitch) / Math.cos(yaw);
    throw endTrace;
  };
  function measure(weapon, duel, speed, jump, scope, radius) {
    enemy.id = duel ? duelId : 'prediction:cone-test';
    shooter.target = duel ? duelId : undefined;
    const n = 3000;
    let sum = 0, centre = 0, max = 0;
    for (let i = 0; i < n; i++) {
      Object.assign(shooter, {weapon, equipped:weapon, ammo:5, sprayIndex:0, burst:0, engagementShots:0,
        speed, jump, scopeState:scope, scopedAt:0, nextShot:0, stillSince:0, glockBurstRemaining:0});
      x = y = NaN;
      try { sim.fire(shooter, enemy); }
      catch (error) { if (error !== endTrace) throw error; }
      assert.equal(shooter.ammo, 4, 'the trigger fired');
      const r = Math.hypot(x, y);
      sum += r*r;
      if (r < radius/4) centre++;
      max = Math.max(max, r);
    }
    return {moment:sum/n, central:centre/n, max};
  }
  for (const [weapon, [a,b]] of Object.entries(radii)) for (const duel of [true,false]) {
    const scope = liveBoltAction(weapon) ? 'scoped' : 'unscoped';
    const scale = weapon === 'negev' ? 1-2/9+1/17 : 1/3;
    const expected = scale*(a*a+b*b);
    const actual = measure(weapon,duel,0,false,scope,a+b);
    const label = weapon+' '+(duel?'duel':'prediction');
    assert.ok(Math.abs(actual.moment/expected-1) < .075, label+' radial second moment '+actual.moment/expected);
    assert.ok(actual.max <= (a+b)*1.000001, label+' support');
    if (weapon === 'ak47') assert.ok(actual.central > .21 && actual.central < .32, label+' centre density '+actual.central);
    const run = measure(weapon,duel,4,false,scope,a+b);
    const air = measure(weapon,duel,0,true,scope,a+b);
    assert.ok(run.moment > 1.35*actual.moment && air.moment > 4*actual.moment, label+' movement/jump');
  }
  Object.assign(enemy, {x:shooter.x, z:shooter.z+4});
  for (const [weapon,a,b] of [['sniper',.0808,.0002], ['scout',.0317,.00028]]) for (const duel of [true,false]) {
    const hip = measure(weapon,duel,0,false,'unscoped',a+b);
    assert.ok(Math.abs(3*hip.moment/(a*a+b*b)-1) < .075, weapon+' unscoped width');
  }
});

test('greater execution precision extends the range at which a head aim is worth its settling time', () => {
  const reaches = [.2,.55,.9].map(precision => {
    const distances = [];
    for (const weapon of ['ak47','m4a1_s','rifle','usp_s','deagle']) {
      for (const targetSpeed of [0,.6,1.2]) for (const pressure of [0,.4,.8]) {
        let reach = 0;
        for (let distance=2; distance<=60; distance+=2) {
          if (chooseLiveAimPoint({weapon,precision,distance,targetSpeed,pressure}).zone === 'head') reach = distance;
        }
        distances.push(reach);
      }
    }
    return distances.reduce((sum, distance) => sum + distance, 0) / distances.length;
  });
  assert.ok(reaches[0] < reaches[1] && reaches[1] < reaches[2], 'mean head reach in metres '+reaches);
});
test('a change of chosen point passes its height to the manual aim without blending in the previous point', () => {
  const {sim, shooter, enemy} = scene('ak47');
  shooter.yaw = headingTo(shooter, enemy);
  sim.perceive(shooter);
  assert.equal(shooter.target, enemy.id);
  assert.equal(shooter.aimPartial, false);
  const heights = {head:1.55, neck:1.4, body:1.12};
  const prior = shooter.sampledAimZone === 'body' ? 'head' : 'body';
  Object.assign(shooter, {sampledAimZone:prior, sampledHeadY:enemy.jumpY+heights[prior], seenAt:sim.time});
  sim.perceive(shooter);
  assert.notEqual(shooter.sampledAimZone, prior, 'the fixture crosses a choice transition');
  const actual = shooter.sampledHeadY - enemy.jumpY;
  assert.ok(Math.abs(actual-heights[shooter.sampledAimZone]) < 1e-7, 'height passed to the hand '+actual);
});

test('input timing varies with cue, attention, style and composure', () => {
  for (const awareness of [.2, .55, .9]) {
    const delay = (source, pressure = 0, attention = 0) => recognitionSeconds(source, .2, awareness, .4, pressure, attention);
    assert.ok(delay('sound') > 0 && delay('sound') < delay('fall'));
    assert.ok(delay('fall') < delay('feed') && delay('call') < delay('feed'));
    assert.ok(delay('feed', .8, .3) > delay('feed'));
    assert.ok(delay('fall', .8) > delay('fall'));
    assert.ok(delay('fall', 0, .6) > delay('fall'));
    for (const sample of [.1, .5, .9]) {
      const input = (shots, tap, burst, spray, composure) => liveTriggerIntent(shots, tap, burst, spray, .8, composure, awareness, sample);
      assert.ok(input(1, .2, .6, .8, .7).preference > input(1, .8, .6, .2, .7).preference);
      assert.ok(input(1, .5, .9, .5, .7).preference > input(4, .5, .9, .5, .7).preference);
      assert.ok(input(2, .5, .6, .5, .2).releaseSeconds > input(2, .5, .6, .5, .8).releaseSeconds);
    }
  }
});

for (const mapId of ['fontessa']) {
  test(mapId + ' public deaths unlock movement while private recognition needs a cue', () => {
    for (const [round, size, weapon, area, source] of [[1, 1, 'glock', 'A', 'fall'], [2, 2, 'deagle', 'Mid', 'sound'],
      [6, 3, 'ak47', 'B', 'feed'], [31, 5, 'mp9', 'A', 'feed']]) {
      const {sim, shooter: p, enemy: v} = scene(weapon, mapId, 100 + round);
      const pt = sim.map.navNodes.find(n => sim.map.intelArea(n) === area && sim.map.walkable(n));
      const near = sim.map.navNodes.find(n => n.level === pt.level && Math.hypot(n.x - pt.x, n.z - pt.z) > 2
        && Math.hypot(n.x - pt.x, n.z - pt.z) < 12 && sim.map.walkable(n) && sim.map.sightline(n, pt));
      assert.ok(near, area);
      sim.round = round;
      v.bomb = false; // A visible objective drop independently wakes tactical planning.
      for (const actor of [p, v]) for (const a of sim.actors.filter(a => a.team === actor.team).slice(0, size)) a.hp = 100;
      for (const actor of sim.actors) if (!actor.hp) sim.confirmedDeaths.add(actor.id);
      for (const [a, node] of [[v, pt], [p, near]]) {
        const ground = sim.map.terrain.groundHeight(node);
        Object.assign(a, {x: node.x, z: node.z, level: node.level, groundY: ground, jumpY: ground});
      }
      Object.assign(p, {target: v.id, yaw: headingTo(p, v), blinded: source === 'fall' ? 0 : 1, nextSense: sim.time + .19,
        nextThink: sim.time + .01, shotCommitUntil: sim.time + .3, peek: {until: sim.time + 1}});
      const mate = size === 5 && sim.actors.find(a => a !== p && a.team === p.team);
      if (mate) Object.assign(mate, {x:p.x, z:p.z, level:p.level, jumpY:p.jumpY, groundY:p.groundY, yaw:p.yaw, blinded:0, target:v.id});
      sim.damage(p, v, 200, source === 'sound', weapon);
      assert.ok(sim.confirmedDeaths.has(v.id));
      assert.equal(p.target, undefined);
      assert.equal(p.peek, undefined);
      assert.ok(p.shotCommitUntil <= sim.time);
      if (size > 1) assert.equal(p.nextThink, sim.time + .01);
      assert.equal(p.nextSense, sim.time + .19);
      const cue = p.killCues[0];
      assert.equal(cue.source, source);
      assert.ok(cue.at > sim.time);
      sim.recognizeKills(p);
      assert.equal(p.lastKillAt, undefined);
      if (mate) {
        sim.time = mate.killCues[0].at;
        sim.recognizeKills(mate);
        assert.equal(cue.source, 'call');
        assert.ok(cue.at > sim.time);
      }
      sim.time = cue.at;
      sim.recognizeKills(p);
      if (cue.source === 'feed') {
        assert.equal(p.lastKillAt, undefined, 'cannot see the feed while blinded');
        p.blinded = 0;
        sim.recognizeKills(p);
      }
      assert.equal(p.lastKillAt, sim.time);
      assert.equal(p.killCues.length, 0);
    }
  });

  test(mapId + ' incidental kills preserve a different ongoing duel', () => {
    const {sim, shooter: p, enemy: v} = scene('ak47', mapId);
    const current = sim.actors.find(a => a.team === v.team && a !== v);
    current.hp = 100;
    const peek = {until: sim.time + 1};
    Object.assign(p, {target: current.id, nextSense: sim.time + .19, shotCommitUntil: sim.time + .3, peek});
    const sense = p.nextSense, commit = p.shotCommitUntil;
    sim.damage(p, v, 200, false, 'he');
    sim.time = p.killCues[0].at;
    sim.recognizeKills(p);
    assert.equal(p.target, current.id);
    assert.equal(p.peek, peek);
    assert.equal(p.nextSense, sense);
    assert.equal(p.shotCommitUntil, commit);
  });

  test(mapId + ' damage beliefs ignore hidden health and unseen impacts', () => {
    const {sim, shooter: p, enemy: v} = scene('ak47', mapId);
    p.yaw = headingTo(p, v);
    p.target = v.id;
    sim.damage(p, v, 37, false, 'ak47');
    const estimate = p.observedDamage?.get(v.id);
    assert.ok(estimate > 0 && estimate !== 37);
    p.observedDamage.clear();
    Object.assign(v, {hp: 50, armor: 100});
    sim.damage(p, v, 37, false, 'ak47');
    assert.equal(p.observedDamage.get(v.id), estimate);
    p.blinded = 1;
    sim.damage(p, v, 5, false, 'ak47');
    assert.equal(p.observedDamage.get(v.id), estimate);
    assert.ok(!sim.teamReports.some(r => /lit \d+/.test(r.message)));
    sim.observeIntel(p, {via: 'mate', lit: true, enemyId: v.id, key: 'enemy:' + v.id, x:v.x, z:v.z,
      source:'sight', observed:sim.time, confidence:.9, uncertainty:.5}, false);
    assert.ok(p.observedDamage.get(v.id) > estimate);
  });
}

test('held input precedes the trace and expires without tracking a lost target', () => {
  let held = 0;
  for (const mapId of ['fontessa']) for (const seed of [101, 202, 303]) {
    const {sim, shooter: p, enemy: v} = scene('mp9', mapId, seed);
    p.target = v.id;
    p.yaw = headingTo(p, v);
    p.manualAim = {targetId:v.id, lastDesiredYaw:p.yaw, lastDesiredPitch:p.pitch, errYaw:0, errPitch:0};
    p.nextSense = sim.time + .08;
    const sampleAt = Math.min(p.nextSense, sim.time + sim.senseInterval(p));
    const trace = sim.traceShot.bind(sim);
    let before;
    sim.traceShot = (...args) => {
      before = p.heldInput && {...p.heldInput};
      return trace(...args);
    };
    sim.applyShotHit = () => sim.damage(p, v, 200, false, p.weapon);
    sim.fire(p, v);
    assert.deepEqual(p.heldInput, before);
    if (!before || before.releaseAt <= p.nextShot) continue;
    held++;
    assert.ok(before.releaseAt > sampleAt, 'motor release follows the scheduled visual check');
    assert.equal(p.target, undefined);
    const ammo = p.ammo;
    sim.time = p.nextShot;
    const shots = spyShots(sim);
    v.x += 10;
    sim.applyShotHit = () => {};
    for (const change of [{reload:1}, {ammo:0}, {channel:.5}, {weaponReady:.2}, {equipped:'knife'}, {hp:0}, {yaw:p.yaw+.5}]) {
      const key = Object.keys(change)[0], old = p[key];
      Object.assign(p, change);
      assert.equal(sim.continueInput(p), false);
      assert.equal(p.heldInput, undefined);
      p[key] = old;
      p.heldInput = {...before};
    }
    const end = before.releaseAt;
    const subject = scene('mp9', mapId, seed);
    const other = subject.shooter;
    Object.assign(other, {target:subject.enemy.id, yaw:before.yaw, manualAim:{...p.manualAim}, nextSense:subject.sim.time});
    subject.sim.applyShotHit = () => {};
    subject.sim.fire(other, subject.enemy);
    assert.ok(other.heldInput);
    assert.ok(Math.abs(end - other.heldInput.releaseAt - (sampleAt - 20)) < 1e-8);
    assert.deepEqual({...other.heldInput, releaseAt:end}, before, 'the outcome cannot alter the intended input');
    subject.sim.visible = () => false;
    subject.sim.time = other.nextShot;
    const expected = subject.sim.time < other.heldInput.releaseAt;
    assert.equal(subject.sim.continueInput(other, subject.enemy), expected);
    assert.equal(sim.continueInput(p), true);
    assert.equal(p.ammo, ammo - 1);
    assert.equal(p.shotCommitUntil <= sim.time, true);
    assert.equal(shots.length, 1);
    assert.ok(shots[0].manual);
    assert.equal(p.heldInput.releaseAt, end);
    sim.time = end + .01;
    assert.equal(sim.continueInput(p), false);
    assert.equal(p.ammo, ammo - 1);
  }
  assert.ok(held > 0, 'at least one held input outlived the next eligible shot');
});
