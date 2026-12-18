// Owner, 2026-12-17: bots move and shoot like people (CS2 running inaccuracy, a scored choice to fire on the move,
// strafe-shooting), a jump for cover is drawn rather than certain, and losing sight of an opponent no longer snaps the
// crosshair to the horizon: it stays where they left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { LIVE_RUN_SPEED, liveMovingInaccuracy, liveMovingFireFit, evaluateLiveDuelFootwork } from './fps/fpsLiveMovement.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

const STEP = 1 / 64;
const make = seed => {
  const f = fixture(seed, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), seed, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 0, liveElapsed: 5, remaining: 90 });
  return sim;
};
const duel = (sim, weapon, near, far) => {
  const shooter = sim.actors[0], enemy = sim.actors.find(a => a.team !== shooter.team);
  for (const p of sim.actors) Object.assign(p, { hp: 0, nextSense: Infinity, nextThink: Infinity });
  let spot;
  for (let r = near; r <= far && !spot; r += 1) for (let k = 0; k < 16 && !spot; k++) {
    const c = { x: shooter.x + Math.sin(k / 16 * Math.PI * 2) * r, z: shooter.z + Math.cos(k / 16 * Math.PI * 2) * r };
    if (sim.map.walkable(c) && sim.map.sightline(shooter, c)) spot = c;
  }
  assert.ok(spot);
  Object.assign(shooter, { hp: 100, weapon, equipped: weapon, ammo: 30, reserve: 90, reload: 0, weaponReady: 0, speed: 0, vx: 0, vz: 0,
    jump: false, crouch: false, stillSince: 0, nextShot: 0, lastShot: -100, blinded: 0, channel: 0, target: undefined,
    manualAim: undefined, sprayIndex: 0, pitch: 0, utilityPreparation: undefined, bomb: false, decision: 'pressure' });
  Object.assign(enemy, { hp: 1e5, armor: 100, helmet: true, x: spot.x, z: spot.z, level: undefined,
    jumpY: sim.map.terrain.groundHeight(spot), crouch: false, speed: 0, vx: 0, vz: 0 });
  shooter.yaw = Math.atan2(enemy.x - shooter.x, enemy.z - shooter.z);
  enemy.yaw = Math.atan2(shooter.x - enemy.x, shooter.z - enemy.z);
  return { shooter, enemy };
};

test('CS2 running inaccuracy: accurate to 34% of run speed, then a per-weapon ramp; crouch-walk stays accurate', () => {
  for (const w of ['ak47', 'm4a1_s', 'mac10', 'mp9', 'glock', 'usp_s', 'deagle', 'nova', 'sniper']) {
    assert.equal(liveMovingInaccuracy(w, LIVE_RUN_SPEED * 0.33), 0, `${w} under the line`);
    const half = liveMovingInaccuracy(w, LIVE_RUN_SPEED * 0.6), full = liveMovingInaccuracy(w, LIVE_RUN_SPEED);
    assert.ok(half > 0 && full > half, `${w} ramps`);
    assert.equal(liveMovingInaccuracy(w, LIVE_RUN_SPEED * 1.2), full, `${w} saturates`);
  }
  assert.equal(liveMovingInaccuracy('ak47', 1.5, true), 0);
  const run = w => liveMovingInaccuracy(w, LIVE_RUN_SPEED);
  assert.ok(run('ak47') > run('mp9') && run('mp9') > run('mac10') && run('mac10') > run('glock'));
  assert.ok(run('deagle') > run('usp_s') && run('sniper') > run('nova'));
});

test('the duel spread a shot leaves with is wide on a running rifle and close to standing on a running Glock', () => {
  const sim = make(3);
  const p = sim.actors[0];
  const spread = (weapon, speed) => { Object.assign(p, { weapon, equipped: weapon, speed, jump: false, crouch: false, stillSince: -10 }); return sim.shotSpread(p, 0, 0).spread; };
  assert.ok(spread('ak47', LIVE_RUN_SPEED) > spread('ak47', 0) * 10);
  assert.ok(spread('glock', LIVE_RUN_SPEED) < spread('glock', 0) + 0.02);
});

test('strafing wins more footwork where the weapon still hits on the move', () => {
  assert.ok(liveMovingFireFit('mac10', 5) > 0.5 && liveMovingFireFit('ak47', 25) < 0.05);
  const base = { range: 6, firstShotValue: 0.4, firingCommitment: 0, scopedAim: 0, followupAim: 0, danger: 0.3, initiative: 0.5,
    control: 0.6, crouchPreference: 0.3, spray: 0, fatigue: 0, swingCommitment: 0 };
  assert.ok(evaluateLiveDuelFootwork({ ...base, movingFire: 0.8 }).strafe > evaluateLiveDuelFootwork({ ...base, movingFire: 0 }).strafe + 0.2);
});

test('firing on the move is chosen in close SMG fights under fire and almost never with a running rifle at range', () => {
  const movingShots = (weapon, near, far, underFire) => {
    let fired = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const sim = make(seed);
      const { shooter, enemy } = duel(sim, weapon, near, far);
      const perp = shooter.yaw + Math.PI / 2;
      const before = sim.shots.length;
      for (let i = 0; i < 90; i++) {
        sim.time += STEP;
        if (underFire) Object.assign(shooter, { underFireAt: sim.time, underFireFrom: { x: enemy.x, z: enemy.z } });
        Object.assign(shooter, { speed: 3.4, vx: Math.sin(perp) * 3.4, vz: Math.cos(perp) * 3.4, stillSince: sim.time });
        sim.recoverSpray(shooter, STEP);
        sim.perceive(shooter);
        sim.updateDuelAimAndFire(shooter, enemy, STEP, true);
      }
      fired += sim.shots.slice(before).filter(s => s.actorId === shooter.id).length;
    }
    return fired;
  };
  const smg = movingShots('mac10', 4, 7, true);
  const rifle = movingShots('ak47', 22, 28, false);
  assert.ok(smg >= 12, `close SMG fights shoot on the move (${smg} shots)`);
  assert.ok(rifle <= smg * 0.1, `running rifles at range hold fire (${rifle} vs ${smg})`);
});

test('a strafe tap on the reversal starts the next strafe at once', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('  private stepDuelMovement('), src.indexOf('  private aimSkills('));
  assert.match(body, /p\.lastShot >= p\.strafeUntil[\s\S]{0,200}p\.strafeSettleUntil = this\.time;/);
});

test('a worthwhile jump for cover is a drawn chance, not a certainty', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('  private tryBotEvasiveJump('), src.indexOf('  private applyMotion('));
  assert.match(body, /this\.decisionRandom\(\) >= 1 - Math\.exp\(-jumpValue \* 5 \* dt\)/);
});

test('losing sight keeps the crosshair where the opponent left instead of snapping to the horizon', () => {
  let held = 0, cases = 0;
  for (const seed of [1, 2, 3, 4]) {
    const sim = make(seed);
    const { shooter, enemy } = duel(sim, 'ak47', 10, 16);
    for (let i = 0; i < 30; i++) { sim.time += STEP; sim.perceive(shooter); sim.updateDuelAimAndFire(shooter, enemy, STEP, false); }
    if (shooter.target !== enemy.id) continue;
    const vanish = { x: enemy.x, z: enemy.z };
    shooter.pitch = -0.08; // a pulled-down spray
    // The opponent steps out of sight: the nearest walkable spot the shooter cannot see.
    let hidden;
    for (let r = 2; r <= 8 && !hidden; r += 0.5) for (let k = 0; k < 24 && !hidden; k++) {
      const c = { x: enemy.x + Math.sin(k / 24 * Math.PI * 2) * r, z: enemy.z + Math.cos(k / 24 * Math.PI * 2) * r };
      if (sim.map.walkable(c) && !sim.map.sightline(shooter, c) && !sim.map.sightline(shooter, c, undefined, 0.6)) hidden = c;
    }
    if (!hidden) continue;
    Object.assign(enemy, { x: hidden.x, z: hidden.z, jumpY: sim.map.terrain.groundHeight(hidden) });
    // Sense until the loss lands (target commitment and the last sighting keep it a few ticks).
    let before = shooter.pitch;
    for (let i = 0; i < 128 && shooter.target; i++) {
      sim.time += STEP;
      shooter.nextSense = 0;
      before = shooter.pitch;
      sim.perceive(shooter);
    }
    if (shooter.target) continue;
    cases++;
    assert.ok(Math.abs(shooter.pitch - before) < 1e-9, 'the view is not reset on the losing tick');
    assert.ok(shooter.lostSight && shooter.lostSight.id === enemy.id);
    let worst = 0;
    for (let t = 0; t < 0.5; t += STEP) {
      sim.time += STEP;
      sim.preAim(shooter, true);
      worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(shooter.yaw - Math.atan2(vanish.x - shooter.x, vanish.z - shooter.z)),
        Math.cos(shooter.yaw - Math.atan2(vanish.x - shooter.x, vanish.z - shooter.z)))));
    }
    if (worst < 0.06) held++;
    sim.time = shooter.lostSight ? shooter.lostSight.until + 0.01 : sim.time;
    sim.preAim(shooter, true);
    assert.equal(shooter.lostSight, undefined, 'the hold ends');
  }
  assert.ok(cases >= 2 && held === cases, `held the vanish point in ${held} of ${cases}`);
});

test('a public death ends the hold at once', () => {
  const sim = make(5);
  const p = sim.actors[0], gone = sim.actors.find(a => a.team !== p.team);
  p.lostSight = { id: gone.id, point: { x: gone.x, z: gone.z }, eyeY: 1.6, at: sim.time, until: sim.time + 2 };
  sim.confirmedDeaths.add(gone.id);
  sim.preAim(p, true);
  assert.equal(p.lostSight, undefined);
});
