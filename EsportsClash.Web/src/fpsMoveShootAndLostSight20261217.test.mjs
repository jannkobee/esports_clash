// Owner, 2026-12-17: bots move and shoot like people (CS2 running inaccuracy, a scored choice to fire on the move,
// strafe-shooting), a jump for cover is drawn rather than certain, and losing sight of an opponent no longer snaps the
// crosshair to the horizon: it stays where they left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tickBt } from './fps/fpsBehaviorTree.ts';
import { FpsLiveSimulation, LIVE_FPS_STEP } from './fps/fpsLiveSimulation.ts';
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

test('moving into contact keeps close weapons mobile while distant precision shots still settle', () => {
  const sample = (weapon, near, far) => {
    let paused = 0, movingShots = 0, shots = 0, stops = 0, travel = 0;
    for (const seed of [1, 2, 3, 4]) {
      const sim = make(seed);
      const { shooter: p, enemy } = duel(sim, weapon, near, far);
      const dt = LIVE_FPS_STEP;
      const side = p.yaw + Math.PI / 2;
      Object.assign(p, { speed: 3.4, vx: Math.sin(side) * 3.4, vz: Math.cos(side) * 3.4, stance: 'strafe' });
      let still = 0;
      for (let i = 0; i < 36; i++) {
        sim.time += dt;
        p.underFireAt = sim.time;
        sim.recoverSpray(p, dt);
        sim.perceive(p);
        if (p.target !== enemy.id) break;
        const { x, z, lastShot } = p;
        tickBt(sim.getDuelMicroBt(), { actor: p, target: enemy, dt });
        const displacement = Math.hypot(p.x - x, p.z - z);
        travel += displacement;
        still = displacement < dt * .2 ? still + 1 : 0;
        if (still === 3) stops++;
        if (still >= 3) paused++;
        if (lastShot !== p.lastShot) {
          shots++;
          if (displacement > dt * 1.4) movingShots++;
        }
      }
    }
    return { paused, movingShots, shots, stops, travel };
  };
  const close = sample('mac10', 4, 7);
  const pistol = sample('glock', 4, 7);
  const far = sample('ak47', 22, 28);

  for (const mobile of [close, pistol]) {
    // Count a pause after three consecutive still frames (100 ms), including frames with shots.
    // A reversal may cross zero for a frame while the bot fires.
    assert.ok(mobile.stops < far.stops, JSON.stringify({ mobile, far }));
    assert.ok(mobile.movingShots * far.shots > far.movingShots * mobile.shots);
    assert.ok(mobile.travel > far.travel && mobile.paused < far.paused);
  }
  assert.ok(far.shots > 0 && far.movingShots < far.shots / 2);
});

// The first navigation row has an open line past the playable boundary.
test('a blocked active strafe changes direction before the movement clamp can pin the player', () => {
  for (const seed of [1, 2, 3]) {
    const sim = make(seed);
    const { shooter: p, enemy } = duel(sim, 'mac10', 4, 7);
    Object.assign(p, { x: 22, z: -56, jumpY: 0, groundY: 0, yaw: Math.PI / 2, target: enemy.id,
      acquired: sim.time - 1, underFireAt: sim.time, strafeDirection: -1, strafeSpeed: 3.65,
      strafeUntil: sim.time + .22, stance: 'strafe' });
    Object.assign(enemy, { x: 28, z: -56, jumpY: 0, yaw: -Math.PI / 2 });
    assert.ok(sim.map.walkable(p) && !sim.map.walkable({ x: p.x, z: p.z - .5 }));
    for (let i = 0; i < 5; i++) {
      sim.time += LIVE_FPS_STEP;
      sim.stepDuelMovement(p, enemy, LIVE_FPS_STEP);
    }
    assert.ok(p.z > -55.9, 'body leaves the boundary on the open side');
  }
});

test('momentum survives the loss of a target only through the remaining clear step', () => {
  for (const seed of [1, 2, 3]) {
    const sim = make(seed);
    const { shooter: p, enemy } = duel(sim, 'mac10', 4, 7);
    const another = sim.actors.find(a => a.team === enemy.team && a !== enemy);
    another.hp = 100;
    Object.assign(p, { x: 4, z: 0, groundY: 0, jumpY: 0, speed: 3, vx: 3, vz: 0, target: enemy.id,
      path: [], goal: undefined, stance: 'strafe', strafeUntil: sim.time + .2, nextThink: Infinity });
    Object.assign(enemy, { x: 6, z: 4, hp: 50 });
    sim.damage(p, enemy, 200, false, 'mac10');
    assert.equal(p.target, undefined);
    const cue = p.killCues[0].at;
    for (let i = 0; i < 4; i++) {
      sim.time += LIVE_FPS_STEP;
      sim.move(p, LIVE_FPS_STEP, true);
    }
    assert.ok(p.x > 4.32, 'an in-progress swing survives the shot');
    assert.equal(p.killCues[0].at, cue);
    for (let i = 0; i < 14; i++) {
      sim.time += LIVE_FPS_STEP;
      sim.move(p, LIVE_FPS_STEP, true);
    }
    assert.ok(p.speed < .1 && p.x < 5, 'no extra step without a new decision');
  }
});

test('players can use a long recovery to move and still brake for the next precise shot', () => {
  const travel = seconds => {
    let moved = 0;
    for (const seed of [1, 2, 3, 4]) {
      const sim = make(seed);
      const { shooter: p, enemy } = duel(sim, 'p250', 22, 28);
      Object.assign(p, { target: enemy.id, acquired: sim.time - 1, engagementShots: 2,
        strafeSettleUntil: sim.time + .5, strafeUntil: sim.time - .1,
        lastShot: sim.time - .15, nextShot: sim.time + seconds });
      for (let i = 0; i < 5; i++) {
        const { x, z } = p;
        sim.stepDuelMovement(p, enemy, LIVE_FPS_STEP);
        moved += Math.hypot(p.x - x, p.z - z);
        sim.time += LIVE_FPS_STEP;
      }
      if (seconds > .2) {
        // Continue to the next permitted shot. A recovery step cannot consume the shot itself.
        while (sim.time < p.nextShot - 1e-6) {
          sim.stepDuelMovement(p, enemy, LIVE_FPS_STEP);
          sim.time += LIVE_FPS_STEP;
        }
        sim.stepDuelMovement(p, enemy, LIVE_FPS_STEP);
        assert.ok(p.speed <= 1.35, "P250 has returned to its accurate speed");
      }
    }
    return moved;
  };
  assert.ok(travel(.4) > travel(.02) + .2);
});

test('wide swings cover more ground and a live spray extends the step only while held', () => {
  function steps(wide, held, spray) {
    let total = 0;
    for (const seed of [1, 2, 3, 4]) {
      const sim = make(seed);
      const { shooter: p, enemy } = duel(sim, 'mac10', 4, 7);
      Object.assign(p.tendencies, { wideSwing: wide, sprayCommitment: spray });
      Object.assign(p, { acquired: sim.time - .5, target: enemy.id, underFireAt: sim.time,
        engagementShots: 2, burst: 2, shotCommitUntil: sim.time + .2, lastShot: sim.time,
        heldInput: { id: enemy.id, weapon: p.weapon, releaseAt: sim.time + held, range: 5, yaw: p.yaw, pitch: p.pitch } });
      sim.stepDuelMovement(p, enemy, LIVE_FPS_STEP);
      total += Math.max(0, p.strafeUntil - sim.time);
    }
    return total;
  }
  assert.ok(steps(95, .1, 50) > steps(5, .1, 50));
  assert.ok(steps(50, .1, 95) > steps(50, .1, 5));
  assert.equal(steps(50, -.1, 95), steps(50, -.1, 5));
});

// Owner, 2026-12-19: no gates, just human motion. A step in progress is finished when the opponent leaves view, a
// hidden opponent does not swing the legs onto a route mid-stride, and the same opponent returning continues the fight.
const hiddenFrom = (sim, from, around) => {
  for (let r = 2; r <= 8; r += 0.5) for (let k = 0; k < 24; k++) {
    const c = { x: around.x + Math.sin(k / 24 * Math.PI * 2) * r, z: around.z + Math.cos(k / 24 * Math.PI * 2) * r };
    if (sim.map.walkable(c) && !sim.map.sightline(from, c) && !sim.map.sightline(from, c, undefined, 0.6)) return c;
  }
};
// A lateral strafe the map lets the player take for a few ticks.
const lateral = (sim, p, enemy) => {
  const h = Math.atan2(enemy.x - p.x, enemy.z - p.z);
  for (const side of [1, -1]) {
    const vx = Math.cos(h) * 3 * side, vz = -Math.sin(h) * 3 * side;
    const to = { x: p.x + vx * 0.2, z: p.z + vz * 0.2, level: p.level };
    if (sim.map.walkable(to) && sim.map.movementSegmentClear(p, to)) return { vx, vz };
  }
};

test('losing sight of a living opponent finishes the step instead of stopping dead', () => {
  let cases = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const sim = make(seed);
    const { shooter: p, enemy } = duel(sim, 'ak47', 6, 16);
    for (let i = 0; i < 30; i++) { sim.time += STEP; sim.perceive(p); sim.updateDuelAimAndFire(p, enemy, STEP, false); }
    if (p.target !== enemy.id) continue;
    const step = lateral(sim, p, enemy);
    const hidden = hiddenFrom(sim, p, enemy);
    if (!step || !hidden) continue;
    Object.assign(enemy, { x: hidden.x, z: hidden.z, jumpY: sim.map.terrain.groundHeight(hidden) });
    p.strafeUntil = sim.time + 10;
    for (let i = 0; i < 128 && p.target; i++) { sim.time += STEP; p.nextSense = 0; sim.perceive(p); }
    if (p.target) continue;
    cases++;
    assert.ok(p.strafeUntil > sim.time, 'the loss does not cancel the step in progress');
    Object.assign(p, { ...step, speed: 3, stance: 'strafe', strafeUntil: sim.time + 0.2, path: [], goal: undefined,
      jump: false, peek: undefined, tradeSwing: undefined, reload: 0, retreatUntil: 0, nextThink: Infinity });
    const start = { x: p.x, z: p.z };
    for (let i = 0; i < 4; i++) { sim.time += LIVE_FPS_STEP; sim.move(p, LIVE_FPS_STEP, false); }
    const moved = Math.hypot(p.x - start.x, p.z - start.z);
    assert.ok(moved > 0.3 && p.speed > 2, `kept moving through the step (moved ${moved.toFixed(2)} m, ${p.speed.toFixed(2)} m/s)`);
    for (let i = 0; i < 14; i++) { sim.time += LIVE_FPS_STEP; sim.move(p, LIVE_FPS_STEP, false); }
    assert.ok(p.speed < 0.1, 'no extra step once it ends without a new decision');
  }
  assert.ok(cases >= 2, `exercised ${cases} losses`);
});

test('an opponent hidden for a moment does not turn the legs onto a route mid-step', () => {
  let cases = 0;
  for (const seed of [1, 2, 3, 4]) {
    const sim = make(seed);
    const { shooter: p, enemy } = duel(sim, 'mac10', 4, 7);
    const step = lateral(sim, p, enemy);
    if (!step) continue;
    // A route straight back, away from the strafe.
    const back = { x: p.x - step.vx * 0.6, z: p.z - step.vz * 0.6, level: p.level };
    if (!sim.map.walkable(back) || !sim.map.movementSegmentClear(p, back)) continue;
    cases++;
    Object.assign(p, { ...step, speed: 3, stance: 'strafe', strafeUntil: sim.time + 0.15, target: enemy.id,
      path: [back], goal: back, nextThink: Infinity });
    const dir = { x: step.vx / 3, z: step.vz / 3 };
    for (let i = 0; i < 3; i++) {
      sim.time += LIVE_FPS_STEP;
      sim.move(p, LIVE_FPS_STEP, false, true);
      assert.ok(p.vx * dir.x + p.vz * dir.z > 2.5, `the strafe carries on while the target is unseen (${p.speed.toFixed(2)} m/s)`);
    }
    for (let i = 0; i < 12; i++) { sim.time += LIVE_FPS_STEP; sim.move(p, LIVE_FPS_STEP, false, true); }
    assert.ok(p.vx * dir.x + p.vz * dir.z < 0, 'the route takes over once the step ends');
  }
  assert.ok(cases >= 2, `exercised ${cases} cases`);
});

test('the same opponent stepping back into view continues the footwork; a new opponent restarts it', () => {
  let same = 0, other = 0;
  for (const seed of [1, 2, 3, 4]) {
    for (const returning of [true, false]) {
      const sim = make(seed);
      const { shooter: p, enemy } = duel(sim, 'mac10', 4, 7);
      const elsewhere = sim.actors.find(a => a.team === enemy.team && a !== enemy);
      const until = sim.time + 0.3;
      Object.assign(p, { target: undefined, strafeUntil: until, nextSense: 0, seenAt: sim.time - 1,
        lostSight: { id: returning ? enemy.id : elsewhere.id, point: { x: enemy.x, z: enemy.z }, eyeY: 1.6, at: sim.time - 0.2, until: sim.time + 1 } });
      sim.time += STEP;
      sim.perceive(p);
      if (p.target !== enemy.id) continue;
      if (returning) { same++; assert.equal(p.strafeUntil, until, 'the same fight keeps its step'); }
      else { other++; assert.equal(p.strafeUntil, 0, 'a different opponent restarts footwork'); }
      assert.ok(p.acquired === sim.time, 'the reaction clock still runs either way');
    }
  }
  assert.ok(same >= 2 && other >= 2, `same ${same}, other ${other}`);
});
