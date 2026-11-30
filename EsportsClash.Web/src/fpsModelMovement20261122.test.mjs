// Model movement & character motion (2026-11-22):
// CS2-style upper/lower body yaw separation, turn-in-place footwork, weighted acceleration/counter-strafe inertia,
// stair/slope stride continuity at 30/60/144 Hz, combat burst-strafe rhythm, and stuck-free corner/contact traversal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, StandardMaterial, Vector3, FreeCamera } from '@babylonjs/core';
import {
  OPERATIVE_TORSO_TWIST_LIMIT,
  OPERATIVE_MOVE_TWIST_LIMIT,
  operativeGaitPose,
  stepOperativeLowerBody,
  stepOperativeVelocityInertia,
  wrapOperativeAngle,
} from './fps/fpsOperativeMotion.ts';
import {
  createTacticalOperativeMesh,
  create3DWeaponMesh,
  applyOperativeAnimation,
  captureOperativeRagdollPose,
} from './fps/fpsLiveViewer.ts';
import {
  LIVE_CROUCH_SPEED,
  LIVE_RUN_SPEED,
  advanceLiveVelocity,
  planLiveDuelStrafe,
  steerAroundStaticCorner,
} from './fps/fpsLiveMovement.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { LIVE_FPS_MAP, LIVE_ACTOR_RADIUS, distance, findLivePath } from './fps/fpsLiveMap.ts';
import { segmentHitsWall } from './fps/fpsSpatialWorld.ts';

function sceneFixture() {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const materials = new Map();
  const getMat = (hex) => {
    if (!materials.has(hex)) materials.set(hex, new StandardMaterial(hex, scene));
    return materials.get(hex);
  };
  return { scene, getMat, dispose() { scene.dispose(); engine.dispose(); } };
}

const basePlayer = {
  id: 'motion-op',
  name: 'Motion Op',
  team: 'blue',
  attacking: false,
  role: 'anchor',
  x: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  hp: 100,
  armor: 100,
  cash: 4000,
  weapon: 'm4a1_s',
  equipped: 'm4a1_s',
  ammo: 20,
  reserve: 40,
  reload: 0,
  reloadDuration: 2.5,
  reloadSilent: false,
  kills: 0,
  deaths: 0,
  action: 'Holding',
  bomb: false,
  kit: true,
  flash: 1,
  smoke: 1,
  incendiary: 0,
  he: 0,
  blinded: 0,
  channel: 0,
  personality: 'calm',
  lastShot: -100,
  callout: 'Mid',
  intent: 'Hold angle',
  skills: { mechanics: 0.8, gameSense: 0.8, utility: 0.8, clutch: 0.8 },
  exertion: 0,
  impact: { damage: 0, shots: 0, hits: 0, headshots: 0, kills: 0, assists: 0, deaths: 0, entryKills: 0, tradeKills: 0, clutches: 0, plants: 0, defuses: 0, utilityDamage: 0, enemiesBlinded: 0, teammatesBlinded: 0, unusedUtilityOnDeath: 0 },
  speed: 0,
  stance: 'hold',
  crouch: false,
  jump: false,
  jumpY: 0,
  jumpVy: 0,
  groundY: 0,
  weaponReady: 0,
  lastSwing: -100,
  information: '',
};

test('standing upper/lower body yaw separation keeps pelvis planted within twist limit and locks weapon IK world-space', () => {
  const f = sceneFixture();
  new FreeCamera('twist-cam', new Vector3(0, 2, -5), f.scene);
  try {
    const op = createTacticalOperativeMesh('ct', 'twist-ct', f.scene, f.getMat, 0);
    const gun = create3DWeaponMesh('m4a1_s', 'twist-m4', f.scene, f.getMat, false);
    const view = { operative: op, force: 'ct', gunNode: gun, gunWeapon: 'm4a1_s' };

    // Initialize facing yaw = 0
    applyOperativeAnimation(view, { ...basePlayer, yaw: 0 }, 1.0, 1 / 60);
    assert.equal(op.feetYaw, 0);
    assert.equal(op.torsoTwist, 0);

    // Turn view by +0.42 rad (~24°, inside OPERATIVE_TORSO_TWIST_LIMIT = 0.58 rad): feet stay planted!
    for (let i = 1; i <= 15; i++) {
      applyOperativeAnimation(view, { ...basePlayer, yaw: 0.42 }, 1.0 + i / 60, 1 / 60);
    }
    assert.ok(Math.abs(op.feetYaw) < 0.02, `Pelvis should stay planted below twist limit (feetYaw=${op.feetYaw})`);
    assert.ok(Math.abs(op.torsoTwist - 0.42) < 0.02, `Torso counter-twist should hold +0.42 rad (got ${op.torsoTwist})`);
    assert.ok(Math.abs(op.root.rotation.y - op.feetYaw) < 1e-6, 'Root yaw drives lower-body orientation');

    // Verify world-space weapon IK still seats both palms within 15 mm while torso is twisted!
    op.root.computeWorldMatrix(true);
    op.leftElbowPivot.computeWorldMatrix(true);
    op.rightElbowPivot.computeWorldMatrix(true);
    gun.computeWorldMatrix(true);
    const palmOffset = new Vector3(0, -0.24, 0);
    const rightPalm = Vector3.TransformCoordinates(palmOffset, op.rightElbowPivot.getWorldMatrix());
    const leftPalm = Vector3.TransformCoordinates(palmOffset, op.leftElbowPivot.getWorldMatrix());
    const rightSocket = Vector3.TransformCoordinates(new Vector3(0, -0.055, -0.055), gun.getWorldMatrix());
    const leftSocket = Vector3.TransformCoordinates(new Vector3(0, -0.010, 0.185), gun.getWorldMatrix());
    assert.ok(Vector3.Distance(rightPalm, rightSocket) < 0.015, `Twisted right palm IK err=${Vector3.Distance(rightPalm, rightSocket).toFixed(4)}`);
    assert.ok(Vector3.Distance(leftPalm, leftSocket) < 0.015, `Twisted left palm IK err=${Vector3.Distance(leftPalm, leftSocket).toFixed(4)}`);

    // Ragdoll pose capture transforms twisted feetYaw-local pose back into aim-yaw space cleanly.
    const pose = captureOperativeRagdollPose(op);
    assert.ok(Math.abs(pose.head[0]) < 0.08, `Captured ragdoll head X should align to aim frame (got ${pose.head[0]})`);
  } finally {
    f.dispose();
  }
});

test('turning past anatomical twist limit triggers smooth turn-in-place foot pivot with knee lift', () => {
  const f = sceneFixture();
  try {
    const op = createTacticalOperativeMesh('t', 'pivot-t', f.scene, f.getMat, 1);
    const gun = create3DWeaponMesh('ak47', 'pivot-ak', f.scene, f.getMat, true);
    const view = { operative: op, force: 't', gunNode: gun, gunWeapon: 'ak47' };

    applyOperativeAnimation(view, { ...basePlayer, attacking: true, equipped: 'ak47', weapon: 'ak47', yaw: 0 }, 2.0, 1 / 60);

    // Sweep aim past OPERATIVE_TORSO_TWIST_LIMIT to +1.15 rad (~66°)
    let maxKneeLift = 0;
    for (let i = 1; i <= 45; i++) {
      const targetYaw = Math.min(1.15, (i / 18) * 1.15);
      applyOperativeAnimation(view, { ...basePlayer, attacking: true, equipped: 'ak47', weapon: 'ak47', yaw: targetYaw }, 2.0 + i / 60, 1 / 60);
      maxKneeLift = Math.max(maxKneeLift, op.leftKneePivot.rotation.x, op.rightKneePivot.rotation.x);
    }
    assert.ok(maxKneeLift > 0.14, `Turn-in-place pivot should produce a subtle knee lift (max=${maxKneeLift.toFixed(3)})`);
    assert.ok(op.feetYaw > 0.85, `Feet should smoothly pivot into alignment (feetYaw=${op.feetYaw.toFixed(3)})`);
    assert.ok(Math.abs(op.torsoTwist) < 0.35, `Torso twist should unwind once feet pivot (twist=${op.torsoTwist.toFixed(3)})`);
  } finally {
    f.dispose();
  }
});

test('moving diagonally orients pelvis toward travel heading while keeping upper torso and weapon locked on aim yaw', () => {
  const state = { initialized: false, feetYaw: 0, turnStepPhase: 0, turnStepDir: 0, turnStepWeight: 0 };
  // Initialize at yaw = 0
  stepOperativeLowerBody(state, 0, 0, 0, 0, false, 0, 1 / 60, true);
  // Run 45° forward-right (+x, +z) while aiming straight north (yaw = 0)
  let res;
  for (let i = 0; i < 40; i++) {
    res = stepOperativeLowerBody(state, 0, 2.5 / 60, 2.5 / 60, 3.5, false, 0, 1 / 60, false);
  }
  assert.ok(res.feetYaw > 0.55 && res.feetYaw <= OPERATIVE_MOVE_TWIST_LIMIT + 1e-4, `Pelvis should turn toward travel heading within waist limit (${res.feetYaw})`);
  assert.ok(Math.abs(wrapOperativeAngle(res.feetYaw + res.torsoTwist - 0)) < 1e-6, 'Upper body counter-twist keeps world yaw locked to aimYaw');

  // Backpedaling straight backward (-z) while aiming north (yaw = 0) keeps pelvis aligned forward instead of twisting 180°
  for (let i = 0; i < 60; i++) {
    res = stepOperativeLowerBody(state, 0, 0, -2.2 / 60, 2.2, false, 0, 1 / 60, false);
  }
  assert.ok(Math.abs(res.feetYaw) < 0.08, `Backpedaling must mirror stance instead of spinning pelvis 180° (feetYaw=${res.feetYaw})`);
});

test('weighted locomotion produces sprint acceleration lean, counter-strafe braking pitch, and reversal roll consistently at 30/60/144 Hz', () => {
  const runScenario = (hz) => {
    const dt = 1 / hz;
    const state = { initialized: false, velFastX: 0, velFastZ: 0, velSlowX: 0, velSlowZ: 0, lastGroundY: 0, slopeGrade: 0 };
    stepOperativeVelocityInertia(state, 0, 0, 0, 0, false, dt, true);

    // Phase 1: Sprint takeoff forward (+z at 4.1 m/s) for 0.15s -> positive accelFwd
    let takeoffPeak = 0;
    for (let i = 0; i < Math.round(0.15 * hz); i++) {
      const r = stepOperativeVelocityInertia(state, 0, 0, 4.1 * dt, 0, false, dt, false);
      takeoffPeak = Math.max(takeoffPeak, r.accelFwd);
    }
    // Settle into steady sprint for 0.45s
    for (let i = 0; i < Math.round(0.45 * hz); i++) {
      stepOperativeVelocityInertia(state, 0, 0, 4.1 * dt, 0, false, dt, false);
    }
    // Phase 2: Hard counter-strafe stop (0 velocity) for 0.15s -> negative accelFwd
    let brakeMin = 0;
    for (let i = 0; i < Math.round(0.15 * hz); i++) {
      const r = stepOperativeVelocityInertia(state, 0, 0, 0, 0, false, dt, false);
      brakeMin = Math.min(brakeMin, r.accelFwd);
    }
    // Phase 3: Strafe right (+x) then hard reverse left (-x) -> strong negative accelLat
    for (let i = 0; i < Math.round(0.35 * hz); i++) {
      stepOperativeVelocityInertia(state, 0, 3.2 * dt, 0, 0, false, dt, false);
    }
    let reverseMin = 0;
    for (let i = 0; i < Math.round(0.15 * hz); i++) {
      const r = stepOperativeVelocityInertia(state, 0, -3.2 * dt, 0, 0, false, dt, false);
      reverseMin = Math.min(reverseMin, r.accelLat);
    }
    return { takeoffPeak, brakeMin, reverseMin };
  };

  const r30 = runScenario(30);
  const r60 = runScenario(60);
  const r144 = runScenario(144);
  for (const [label, r] of [['30Hz', r30], ['60Hz', r60], ['144Hz', r144]]) {
    assert.ok(r.takeoffPeak > 0.65, `${label} sprint takeoff accelFwd (${r.takeoffPeak})`);
    assert.ok(r.brakeMin < -0.65, `${label} hard counter-strafe stop accelFwd (${r.brakeMin})`);
    assert.ok(r.reverseMin < -0.85, `${label} strafe reversal accelLat (${r.reverseMin})`);
  }
  assert.ok(Math.abs(r30.takeoffPeak - r144.takeoffPeak) < 0.12, 'Takeoff impulse stays frame-rate consistent');
  assert.ok(Math.abs(r60.brakeMin - r144.brakeMin) < 0.08, 'Counter-strafe braking impulse stays frame-rate consistent');
});

test('stair/slope stride adapts knee lift uphill and stays grounded & continuous at 30/60/144 Hz', () => {
  const flatGait = operativeGaitPose(Math.PI, 1, 0.5, 0, 0, 1, 0);
  const climbGait = operativeGaitPose(Math.PI, 1, 0.5, 0, 0, 1, 0.55);
  const descendGait = operativeGaitPose(Math.PI * 1.4, 1, 0.2, 0, 0, 1, -0.55);
  assert.ok(climbGait.leftKnee > flatGait.leftKnee + 0.12, `Climbing stairs lifts swing knee higher (${climbGait.leftKnee} vs ${flatGait.leftKnee})`);
  assert.ok(climbGait.leftHip < flatGait.leftHip - 0.05, 'Climbing lifts forward thigh cleanly');
  assert.ok(descendGait.pelvisBob < 0, 'Descending carries grounded heel-strike weight absorption');

  const f = sceneFixture();
  try {
    const grades = [];
    const phases = [];
    for (const hz of [30, 60, 144]) {
      const dt = 1 / hz;
      const op = createTacticalOperativeMesh('ct', `stairs-${hz}`, f.scene, f.getMat, 0);
      const gun = create3DWeaponMesh('m4a1_s', `stairs-gun-${hz}`, f.scene, f.getMat, false);
      const view = { operative: op, force: 'ct', gunNode: gun, gunWeapon: 'm4a1_s' };
      const startPhase = op.stridePhase;
      for (let i = 0; i <= hz; i++) {
        const t = i * dt;
        const z = t * 3.0;
        const y = 1.2 + z * 0.4; // Walking smoothly up stairs raised above map zero!
        applyOperativeAnimation(view, { ...basePlayer, z, jump: false, jumpY: y, groundY: y, speed: 3.0 }, 10 + t, dt);
        assert.equal(op.wasAirborne, false, `${hz}Hz stair climb must stay grounded (never airborne tuck on raised floor)`);
      }
      grades.push(op.inertia.slopeGrade);
      phases.push(op.stridePhase - startPhase);
    }
    assert.ok(grades.every(g => g > 0.34 && g < 0.46), `Slope grade converges near 0.4 across refresh rates (${grades.map(g => g.toFixed(3))})`);
    assert.ok(Math.max(...grades) - Math.min(...grades) < 0.03, 'Slope grade is refresh-rate independent');
    assert.ok(Math.max(...phases) - Math.min(...phases) < 1e-5, 'Stair stride phase is refresh-rate independent');
  } finally {
    f.dispose();
  }
});

test('holding breathing sway keeps standing operatives alive without bouncing weapon height during steady walk', () => {
  const f = sceneFixture();
  try {
    const op = createTacticalOperativeMesh('ct', 'sway-ct', f.scene, f.getMat, 0);
    const gun = create3DWeaponMesh('m4a1_s', 'sway-m4', f.scene, f.getMat, false);
    const view = { operative: op, force: 'ct', gunNode: gun, gunWeapon: 'm4a1_s' };

    // Stationary holding: subtle breathing micro-sway in pitch/roll
    const holdRotX = [];
    for (let i = 0; i < 60; i++) {
      applyOperativeAnimation(view, { ...basePlayer, speed: 0 }, 5 + i / 20, 1 / 20);
      holdRotX.push(gun.rotation.x);
    }
    const holdRange = Math.max(...holdRotX) - Math.min(...holdRotX);
    assert.ok(holdRange > 0.005 && holdRange < 0.025, `Holding breathing micro-sway stays subtle and readable (range=${holdRange.toFixed(4)})`);

    // Steady forward walk: gun Y height stays rock-steady while stride roll adds subtle kinetic feel
    const walkGunY = [];
    const walkGunRoll = [];
    for (let i = 0; i < 30; i++) {
      const t = i / 60;
      applyOperativeAnimation(view, { ...basePlayer, z: t * 3.1, speed: 3.1 }, 10 + t, 1 / 60);
      if (i > 5) {
        walkGunY.push(gun.position.y);
        walkGunRoll.push(gun.rotation.z);
      }
    }
    assert.ok(Math.max(...walkGunY) - Math.min(...walkGunY) < 1e-4, 'Walking gun Y stays CS2-steady');
    assert.ok(Math.max(...walkGunRoll) - Math.min(...walkGunRoll) > 0.004, 'Walking adds subtle stride-coupled weapon roll');
  } finally {
    f.dispose();
  }
});

test('combat duel burst-strafe rhythm and counter-strafe reversal inertia replace metronomic walk-speed toggling', () => {
  // Direction reversal inertia: reversing direction in combat accelerates snappier for higher mechanics
  const hiRev = advanceLiveVelocity({ vx: 3.2, vz: 0 }, { x: -3.2, z: 0 }, 1 / 30, 0.9, false, true);
  const loRev = advanceLiveVelocity({ vx: 3.2, vz: 0 }, { x: -3.2, z: 0 }, 1 / 30, 0.2, false, true);
  assert.ok(hiRev.vx < loRev.vx, `Higher mechanics reverses strafe sharper (${hiRev.vx.toFixed(3)} vs ${loRev.vx.toFixed(3)})`);
  assert.ok(hiRev.vx > 0, 'Reversal still carries real momentum inertia across frames (no instant teleport)');

  // Duel strafe plans scale speed above slow walk speed for rifles/SMGs, mix directions, and respect wall clearance
  let seed = 42;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let flips = 0, repeats = 0, dir = 1;
  for (let i = 0; i < 60; i++) {
    const plan = planLiveDuelStrafe('ak47', 12, 0.8, dir, false, rng, true, true);
    assert.ok(plan.speed > 2.5 && plan.speed <= 3.5, `Rifle burst-strafe uses combat speed (${plan.speed})`);
    assert.ok(plan.duration >= 0.10 && plan.duration <= 0.30, `Micro-step duration stays crisp (${plan.duration})`);
    if (plan.direction === dir) repeats++; else flips++;
    dir = plan.direction;
  }
  assert.ok(flips > 25 && repeats > 5, `Mixes AD-AD reversals (${flips}) and occasional double-steps (${repeats})`);

  // Wall-aware side choice avoids strafing face-first into a wall when the opposite side is open
  const wallPlan = planLiveDuelStrafe('ak47', 12, 0.8, -1, false, () => 0.1, false, true);
  assert.equal(wallPlan.direction, -1, 'Picks open side when preferred reversal side is blocked by cover');
  const crouchPlan = planLiveDuelStrafe('ak47', 10, 0.8, 1, true, () => 0.1, true, true);
  assert.equal(crouchPlan.speed, LIVE_CROUCH_SPEED, 'Crouch-strafe keeps crouch speed');
});

test('static corner-tangent steering routes cleanly around corner lips without teammate separation forces', () => {
  // Wall corner directly clipping the straight line from (0,0) toward (2, 1.2)
  const wall = { minX: 0.4, maxX: 1.4, minZ: -0.4, maxZ: 0.4 };
  const from = { x: 0.04, z: 0.0 };
  const target = { x: 2.0, z: 1.2 };
  const isClear = (cand) => !segmentHitsWall(from, cand, wall, LIVE_ACTOR_RADIUS);
  const directBlocked = !isClear({ x: from.x + 0.3 * (target.x / Math.hypot(target.x, target.z)), z: from.z + 0.3 * (target.z / Math.hypot(target.x, target.z)) });
  assert.equal(directBlocked, true, 'Direct diagonal line clips the static corner');

  const steered = steerAroundStaticCorner(from, target, 0.35, isClear, { x: 2.0, z: 3.0 });
  assert.ok(Math.abs(Math.hypot(steered.x, steered.z) - 1) < 1e-6, 'Steered direction is normalized');
  assert.equal(isClear({ x: from.x + steered.x * 0.35, z: from.z + steered.z * 0.35 }), true, 'Steered tangent clears the static corner');
});

test('blocked peek aborts cleanly and oblique grazing slides past solid teammates without overlap or head-on repulsion', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `mv-${i}`, name: `Mv ${i}`,
    stats: { rifling: 80, sniping: 80, entry: 80, utility: 80, positioning: 80, shotcalling: 80 },
  }));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 2026, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)));
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 0, liveElapsed: 20, remaining: 80 });
  for (const a of sim.actors) Object.assign(a, { hp: 0, bomb: false, vx: 0, vz: 0, speed: 0, jump: false, jumpY: 0, groundY: 0, stuckFor: 0 });

  // 1. Blocked peek aborts cleanly well before 1.5s stuck threshold instead of freezing in place
  const [peeker, blocker] = sim.actors.filter(a => a.attacking);
  Object.assign(peeker, {
    x: -6, z: -34, hp: 100, path: [{ x: -6, z: -28 }], goal: { x: -6, z: -28 },
    peek: { home: { x: -6, z: -34 }, out: { x: -6, z: -32.6 }, back: false, until: 23, pause: 0, style: 'double-pump', pumps: 0, prefired: 0 },
  });
  Object.assign(blocker, { x: -6, z: -33.07, hp: 100, path: [], goal: undefined });
  for (let i = 0; i < 40; i++) {
    sim.time += 1 / 30;
    sim.move(peeker, 1 / 30, false);
    assert.ok(distance(peeker, blocker) >= 0.919, 'Physical body blocking strictly maintained');
  }
  assert.equal(peeker.peek, undefined, 'Obstructed jiggle-peek aborts instead of deadlocking for >1.5s');
  assert.ok(peeker.stuckFor < 1.2, `Blocked peek never reaches 1.5s stuck (stuckFor=${peeker.stuckFor.toFixed(2)})`);

  // 2. Oblique grazing slide: moving north while teammate grazes on the east-northeast side slides smoothly without penetrating 0.92m
  Object.assign(peeker, { x: -6.0, z: -34.0, vx: 0, vz: 0, speed: 0, stuckFor: 0, peek: undefined, trafficChoice: undefined, trafficBlockedAt: undefined });
  Object.assign(blocker, { x: -5.11, z: -33.76, vx: 0, vz: 0, speed: 0 }); // d = 0.922m at ~75° to the right
  const startZ = peeker.z;
  for (let i = 0; i < 15; i++) {
    sim.time += 1 / 30;
    sim.applyMotion(peeker, { x: 0, z: LIVE_RUN_SPEED }, 1 / 30, 'run');
    assert.ok(distance(peeker, blocker) >= 0.919, 'Tangent graze slide strictly preserves 0.92m solid body radius');
  }
  assert.ok(peeker.z > startZ + 0.8, `Oblique grazing motion slides smoothly forward instead of freezing (dz=${(peeker.z - startZ).toFixed(2)})`);

  // 3. Corner traversal through Fontessa Market entrance remains stuck-free
  Object.assign(blocker, { hp: 0 });
  const from = { x: 20, z: 4 }, to = { x: 23, z: 18.1 };
  Object.assign(peeker, { ...from, hp: 100, goal: to, path: findLivePath(from, to), vx: 0, vz: 0, speed: 0, jump: false, jumpY: LIVE_FPS_MAP ? sim.map.terrain.groundHeight(from) : 0, stuckFor: 0 });
  let maxStuck = 0;
  for (let i = 0; i < 240 && distance(peeker, to) > 0.45; i++) {
    sim.time += 1 / 30;
    sim.advanceElevation(peeker, 1 / 30);
    sim.move(peeker, 1 / 30, false);
    maxStuck = Math.max(maxStuck, peeker.stuckFor);
  }
  assert.ok(distance(peeker, to) < 0.45, `Market entrance traversal reaches B cleanly (rem=${distance(peeker, to).toFixed(2)})`);
  assert.equal(maxStuck, 0, 'Market entrance corner traversal has zero stalls');
});

test('directional hit flinch and landing weight transfer decay consistently at 30/60/144 Hz, and Spillway Squeaky/Bins routes stay stuck-free', () => {
  const f = sceneFixture();
  try {
    const decayedFlinch = [];
    const decayedLand = [];
    for (const hz of [30, 60, 144]) {
      const dt = 1 / hz;
      const op = createTacticalOperativeMesh('t', `flinch-hz-${hz}`, f.scene, f.getMat, 0);
      const gun = create3DWeaponMesh('ak47', `flinch-gun-${hz}`, f.scene, f.getMat, true);
      const view = { operative: op, force: 't', gunNode: gun, gunWeapon: 'ak47' };
      // Airborne -> landing + damage hit
      applyOperativeAnimation(view, { ...basePlayer, attacking: true, equipped: 'ak47', weapon: 'ak47', hp: 100, jump: true, jumpY: 0.55, jumpVy: -3.8, groundY: 0 }, 1.0, dt);
      applyOperativeAnimation(view, { ...basePlayer, attacking: true, equipped: 'ak47', weapon: 'ak47', hp: 65, jump: false, jumpY: 0, jumpVy: 0, groundY: 0 }, 1.0 + dt, dt);
      const firstDir = op.flinchDir;
      assert.ok(firstDir === 1 || firstDir === -1, 'Hit flinch picks a signed direction');
      // Run exactly 0.15s of decay
      const steps = Math.round(0.15 * hz);
      for (let i = 2; i <= steps; i++) {
        applyOperativeAnimation(view, { ...basePlayer, attacking: true, equipped: 'ak47', weapon: 'ak47', hp: 65, jump: false, jumpY: 0, jumpVy: 0, groundY: 0 }, 1.0 + i * dt, dt);
      }
      decayedFlinch.push(op.flinch);
      decayedLand.push(op.landSquash);
      // Second hit alternates flinch direction organically
      applyOperativeAnimation(view, { ...basePlayer, attacking: true, equipped: 'ak47', weapon: 'ak47', hp: 35, jump: false, jumpY: 0, jumpVy: 0, groundY: 0 }, 1.3, dt);
      assert.equal(op.flinchDir, -firstDir, 'Subsequent hits alternate directional flinch roll');
    }
    assert.ok(Math.max(...decayedFlinch) - Math.min(...decayedFlinch) < 0.04, `Flinch decay is refresh-rate independent (${decayedFlinch.map(v => v.toFixed(3))})`);
    assert.ok(Math.max(...decayedLand) - Math.min(...decayedLand) < 0.05, `Landing squash decay is refresh-rate independent (${decayedLand.map(v => v.toFixed(3))})`);
  } finally {
    f.dispose();
  }

  // Spillway Squeaky & Bins corner routes complete cleanly with zero stuck episodes
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `sw-${i}`, name: `Sw ${i}`,
    stats: { rifling: 80, sniping: 80, entry: 80, utility: 80, positioning: 80, shotcalling: 80 },
  }));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 2027, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), { mapId: 'spillway' });
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 0, liveElapsed: 20, remaining: 80 });
  for (const a of sim.actors) Object.assign(a, { hp: 0, bomb: false, vx: 0, vz: 0, speed: 0, jump: false, jumpY: 0, groundY: 0, stuckFor: 0 });
  const runner = sim.actors[0];
  for (const [label, from, to] of [
    ['Squeaky', { x: 8, z: -10 }, { x: 2, z: 2 }],
    ['Bins', { x: -12, z: 38 }, { x: -3, z: 40 }],
  ]) {
    const start = sim.map.safePoint(from), end = sim.map.safePoint(to);
    const y0 = sim.map.terrain.groundHeight(start);
    Object.assign(runner, { ...start, hp: 100, goal: end, path: sim.map.findPath(start, end), vx: 0, vz: 0, speed: 0, jump: false, jumpY: y0, groundY: y0, stuckFor: 0 });
    let maxStuck = 0;
    for (let i = 0; i < 300 && distance(runner, end) > 0.5; i++) {
      sim.time += 1 / 30;
      sim.advanceElevation(runner, 1 / 30);
      sim.move(runner, 1 / 30, false);
      maxStuck = Math.max(maxStuck, runner.stuckFor);
    }
    assert.ok(distance(runner, end) < 0.5, `${label} route reached goal (rem=${distance(runner, end).toFixed(2)})`);
    assert.equal(maxStuck, 0, `${label} route traversed with zero stalls`);
  }
});
