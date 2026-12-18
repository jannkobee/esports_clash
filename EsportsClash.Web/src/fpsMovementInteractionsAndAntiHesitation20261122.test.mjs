import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIVE_MOVEMENT_INTERACTION_RULES,
  LIVE_RUN_SPEED,
  LIVE_WALK_SPEED,
  LIVE_CROUCH_SPEED,
  LIVE_JUMP_VELOCITY,
  LIVE_SCOPED_WALK_SPEED,
  LIVE_RELOAD_MOVE_SPEED,
  LIVE_CROUCH_BASE_COOLDOWN,
  LIVE_CROUCH_FATIGUE_COOLDOWN_SCALE,
  LIVE_CROUCH_FATIGUE_STEP,
  LIVE_CROUCH_FATIGUE_DECAY,
  LIVE_CROUCH_MIN_SPEED_SCALE,
  LIVE_AIR_CROUCH_CLEARANCE_BONUS,
  LIVE_LAND_RECOVERY_STAND,
  LIVE_LAND_RECOVERY_CROUCH,
  LIVE_LAND_SPEED_DAMPING,
  liveCrouchCooldownSeconds,
  liveEffectiveCrouchSpeed,
  stepLiveCrouchState,
  clampAirborneWishVelocity,
  liveActorCollisionSpan,
  canInitiateLiveJump,
  applyLiveMovementInteractions,
  advanceLiveVelocity,
  scoreLiveBotJump,
  evaluateLiveDuelFootwork,
} from './fps/fpsLiveMovement.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createLiveRagdoll, stepLiveRagdoll } from './fps/fpsLiveRagdoll.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { emptyLiveIntel } from './fps/fpsLiveIntel.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
const cards = Array.from({ length: 10 }, (_, i) => ({
  id: `miah-${i}`,
  name: `Player ${i}`,
  stats: { rifling: 80, positioning: 80, entry: 80, sniping: 80, utility: 80, shotcalling: 80 },
}));
const identity = {
  players: Object.fromEntries(
    cards.map((p, i) => [
      p.id,
      {
        id: p.id,
        assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
        personality: FPS_IDENTITY_PERSONALITIES[i],
        dna: generatePlayerDNA(p.id),
        intensity: 0.6,
        roleSuitability: 0.6,
        familiarity: 0.5,
      },
    ]),
  ),
  teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
};

function makeLiveSim(mapId = 'fontessa') {
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 1337, identity, { mapId });
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 15, liveElapsed: 5, remaining: 110, site: 'A' });
  sim.pendingBuys.clear();
  for (const p of sim.actors) {
    Object.assign(p, {
      hp: 100,
      bomb: false,
      target: undefined,
      contact: undefined,
      contactAt: -100,
      damageAt: -100,
      lastShot: -100,
      reload: 0,
      weaponReady: 0,
      channel: 0,
      crouch: false,
      wasCrouched: false,
      crouchFatigue: 0,
      crouchCooldownUntil: 0,
      crouchTransition: 0,
      lastCrouchToggleAt: -100,
      jump: false,
      jumpY: sim.map.terrain.groundHeight(p),
      jumpVy: 0,
      airLaunchVx: undefined,
      airLaunchVz: undefined,
      airCrouchTuck: false,
      landRecoveryUntil: 0,
      vx: 0,
      vz: 0,
      speed: 0,
      freezeDelay: 0,
      nextThink: Infinity,
      nextSense: Infinity,
      nextJump: Infinity,
      nextPeek: Infinity,
      path: [],
      goal: undefined,
      peek: undefined,
      utilityPreparation: undefined,
      intel: emptyLiveIntel(),
    });
  }
  return sim;
}

test('a fatal shot ends takeoff at the death height and the corpse starts falling', () => {
  const sim = makeLiveSim();
  const victim = sim.actors[0];
  const shooter = sim.actors.find(actor => actor.team !== victim.team);
  victim.hp = 1;
  victim.jump = true;
  victim.jumpY += .28;
  victim.jumpVy = 3.4;
  victim.airLaunchVx = 3.6;
  const deathHeight = victim.jumpY;
  sim.damage(shooter, victim, 100, false, 'ak47');
  const frame = sim.snapshot();
  const dead = frame.players.find(player => player.id === victim.id);
  const corpse = frame.corpses.find(body => body.playerId === victim.id);
  assert.equal(dead.jump, false);
  assert.equal(dead.jumpVy, 0);
  assert.equal(dead.jumpY, deathHeight, 'the death camera starts at the last eye height');
  assert.equal(corpse.y, deathHeight);
  assert.equal(sim.tryStartJump(victim), false);
  const rag = createLiveRagdoll(corpse, sim.map);
  const start = rag.points.chest.y;
  stepLiveRagdoll(rag, .08);
  assert.ok(rag.points.chest.y < start, 'a killed player must not continue rising');
});

test('a corpse arriving during takeoff inherits no upward motion from a shot, while a blast can lift it', () => {
  const sim = makeLiveSim();
  const actor = sim.actors[0];
  const corpse = { id: 1, playerId: actor.id, attacking: actor.attacking, at: sim.time,
    x: actor.x, z: actor.z, y: actor.jumpY + .3, level: actor.level, yaw: actor.yaw,
    vx: 1.5, vz: 0, vy: 3.4, crouch: false };
  const impact = { point: { x: corpse.x, y: corpse.y + 1, z: corpse.z }, direction: { x: 1, y: .3, z: 0 }, strength: .9 };
  const shot = createLiveRagdoll({ ...corpse, impact: { ...impact, region: 'torso' } }, sim.map);
  const blast = createLiveRagdoll({ ...corpse, impact: { ...impact, region: 'blast' } }, sim.map);
  assert.ok(shot.points.chest.y <= shot.points.chest.py);
  assert.ok(blast.points.chest.y > blast.points.chest.py);
});

test('movement value weighs fresh information, aim and repetition before selecting an optional jump', () => {
  const situation = {gain:.8, urgency:.1, control:.7, preference:.6, noiseCost:.2, aimCost:.2, exposureCost:.3, taskCost:0, sinceJump:Infinity};
  assert.ok(scoreLiveBotJump(situation)>0, 'a worthwhile jump beats the grounded motion');
  assert.ok(scoreLiveBotJump({...situation,gain:0})<0, 'flat-ground hopping without a gain loses');
  assert.ok(scoreLiveBotJump({...situation,aimCost:1,noiseCost:.9})<0, 'holding the angle or staying quiet can be worth more');
  assert.ok(scoreLiveBotJump({...situation,sinceJump:.2})<scoreLiveBotJump(situation), 'recent jumping has a cost');
});

function escapeFixture({ runsIntoCover = false, flooded = false, exposedLanding = false } = {}) {
  const sim = makeLiveSim();
  const player = sim.actors[0], floor = player.jumpY;
  const startX = player.x;
  const retreat = { x: startX + 3.5, z: player.z, level: player.level };
  const cover = { id: 'escape-corner' };
  const coverStart = startX + (runsIntoCover ? .5 : 1.9);
  for (const other of sim.actors.slice(1)) other.hp = 0;
  sim.map = {
    ...sim.map,
    walkable: () => true,
    actorSolids: () => [],
    movementSegmentClear: () => true,
    sightBlocker: (_from, to) => !exposedLanding && to.x >= coverStart ? cover : undefined,
    terrain: { ...sim.map.terrain, groundHeight: () => floor, riverWater: () => flooded },
  };
  Object.assign(player, {
    hp: 26, goal: retreat, path: [retreat], retreatUntil: sim.time + 1,
    underFireFrom: { x: startX - 8, z: player.z + 7 },
    underFireAt: sim.time - .03, underFireKind: 'near-miss', underFireGun: true, underFireCount: 4,
    contactAt: sim.time - .2,
  });
  return { sim, player };
}

test('a bot can jump into cover during a sustained burst it heard without seeing the shooter', () => {
  const { sim, player } = escapeFixture();
  assert.equal(player.target, undefined);
  // Owner, 2026-12-18: a worthwhile jump is a per-tick chance (like run hops), not certain on the first tick.
  let tries = 1;
  while (!sim.tryBotEvasiveJump(player, 1 / 30) && tries < 45) tries++;
  assert.ok(tries < 45, `jumped within 1.5 s of ticks (${tries})`);
  assert.equal(player.action, 'Jumping for cover');
  assert.ok(player.jumpVy > 0 && player.airLaunchVx > 0);
  assert.equal(player.lastBotJumpAt, sim.time);
});

test('the escape hop loses to running or holding when evidence is weak or the landing is exposed or unsafe', () => {
  for (const options of [{ runsIntoCover: true }, { flooded: true }, { exposedLanding: true }]) {
    const { sim, player } = escapeFixture(options);
    assert.equal(sim.tryBotEvasiveJump(player, 1 / 30), false, JSON.stringify(options));
    assert.equal(player.jump, false);
  }
  const { sim, player } = escapeFixture();
  for (const state of [
    { underFireCount: 1 },
    { underFireGun: false },
    { underFireAt: sim.time - 2 },
    { retreatUntil: sim.time },
    { hp: 0 },
  ]) {
    const before = Object.fromEntries(Object.keys(state).map(key => [key, player[key]]));
    Object.assign(player, state);
    assert.equal(sim.tryBotEvasiveJump(player, 1 / 30), false, JSON.stringify(state));
    Object.assign(player, before);
  }
});

test('duel footwork gives an accurate opening shot and sustained crouch spray different values', () => {
  const input = {range:12,firstShotValue:0,firingCommitment:0,scopedAim:0,followupAim:0,danger:.7,
    initiative:.8,control:.8,crouchPreference:.9,spray:0,fatigue:0,swingCommitment:0};
  assert.ok(evaluateLiveDuelFootwork(input).strafe>0);
  assert.ok(evaluateLiveDuelFootwork({...input,firstShotValue:1}).strafe<0);
  assert.ok(evaluateLiveDuelFootwork({...input,spray:.95}).crouch>0);
  assert.ok(evaluateLiveDuelFootwork({...input,spray:.95,fatigue:.8,swingCommitment:1}).crouch<0);
});

test('a learned hold remains a movement preference when combat pressure favors strafing', () => {
  const input = {range:12,firstShotValue:0,firingCommitment:0,scopedAim:0,followupAim:0,danger:.7,
    initiative:.8,control:.8,crouchPreference:.9,spray:0,fatigue:0,swingCommitment:0};
  const moving = evaluateLiveDuelFootwork(input).strafe;
  const held = evaluateLiveDuelFootwork({...input,movementBias:-.18}).strafe;
  const opening = evaluateLiveDuelFootwork({...input,firstShotValue:1,movementBias:-.18}).strafe;
  assert.ok(held < moving);
  assert.ok(held > 0, 'a hold preference should not suppress a positive movement score');
  assert.ok(opening < 0, 'first-shot readiness should still favor settling');
});

test('Movement Interaction Rule 0: LIVE_MOVEMENT_INTERACTION_RULES exports all 8 state-interaction specifications', () => {
  assert.equal(LIVE_MOVEMENT_INTERACTION_RULES.length, 8);
  const ids = LIVE_MOVEMENT_INTERACTION_RULES.map(r => r.id);
  assert.deepEqual(ids, [
    'airborne-horizontal-momentum-lock',
    'airborne-crouch-leg-tuck',
    'landing-compression-bunnyhop-prevention',
    'crouch-sprint-cancellation-and-clearance',
    'scope-movement-and-jump-break',
    'objective-channel-movement-lock',
    'reload-equip-movement-cap',
    'utility-prep-movement-interaction',
  ]);
});

test('Movement Interaction Rule 1: airborne left-jump cannot move or reverse right while in the air', () => {
  const launch = { vx: -3.8, vz: 0 };
  const clamped = clampAirborneWishVelocity(launch, { x: 4.1, z: 0 }, launch);
  assert.ok(clamped.x <= -3.79, `opposing rightward wish must be clamped to leftward launch momentum (got ${clamped.x})`);

  const sim = makeLiveSim();
  const p = sim.actors[0];
  const open = sim.map.safePoint({ x: 0, z: -20 });
  Object.assign(p, { x: open.x, z: open.z, vx: -3.6, vz: 0, speed: 3.6 });
  assert.equal(sim.tryStartJump(p, LIVE_JUMP_VELOCITY, false), true);
  assert.equal(p.jump, true);
  assert.equal(p.airLaunchVx, -3.6);

  // While airborne, attempt to move right (+X) for 8 ticks.
  for (let i = 0; i < 8; i++) {
    sim.time += 1 / 30;
    sim.advanceElevation(p, 1 / 30);
    if (!p.jump) break;
    sim.applyMotion(p, { x: LIVE_RUN_SPEED, z: 0 }, 1 / 30, 'run');
    assert.ok(p.vx < -0.5, `actor jumping left must continue moving left in mid-air, never reverse right (tick ${i}, vx=${p.vx})`);
  }
});

test('Movement Interaction Rule 2: airborne crouch is allowed even during ground crouch cooldown and raises leg-tuck clearance without altering horizontal flight', () => {
  const sim = makeLiveSim();
  const pA = sim.actors[0];
  const pB = sim.actors[1];
  const openA = sim.map.safePoint({ x: -2, z: -20 });
  const openB = sim.map.safePoint({ x: 4, z: -20 });
  Object.assign(pA, {
    x: openA.x,
    z: openA.z,
    vx: 0,
    vz: 3.5,
    speed: 3.5,
    crouchCooldownUntil: sim.time + 0.5, // active ground crouch cooldown!
  });
  Object.assign(pB, {
    x: openB.x,
    z: openB.z,
    vx: 0,
    vz: 3.5,
    speed: 3.5,
    crouchCooldownUntil: sim.time + 0.5,
  });

  sim.tryStartJump(pA, LIVE_JUMP_VELOCITY, false);
  sim.tryStartJump(pB, LIVE_JUMP_VELOCITY, false);

  // Mid-air: pA crouches while pB stays uncrouched.
  pA.crouch = true;
  pB.crouch = false;
  sim.applyMotion(pA, { x: 0, z: 3.5 }, 1 / 30, 'jump');
  sim.applyMotion(pB, { x: 0, z: 3.5 }, 1 / 30, 'jump');

  assert.equal(pA.crouch, true, 'airborne crouch must be allowed even when ground crouchCooldownUntil is active');
  assert.equal(pA.airCrouchTuck, true, 'airborne crouch must enable leg-tuck');
  const spanA = liveActorCollisionSpan(pA.jumpY, pA.crouch, pA.jump);
  const spanB = liveActorCollisionSpan(pB.jumpY, pB.crouch, pB.jump);
  assert.ok(
    Math.abs((spanA.footY - spanB.footY) - LIVE_AIR_CROUCH_CLEARANCE_BONUS) < 1e-6,
    'airborne crouch leg-tuck must raise lower-body obstacle clearance by +0.18 m',
  );
  assert.ok(Math.abs(pA.vz - pB.vz) < 1e-6, 'airborne crouch must not alter horizontal flight trajectory');
});

test('Movement Interaction Rule 3: landing applies recovery window, dampens horizontal speed (0.72x), and blocks instant bunny-hop re-jump', () => {
  const sim = makeLiveSim();
  const p = sim.actors[0];
  const open = sim.map.safePoint({ x: 0, z: -20 });
  const ground = sim.map.terrain.groundHeight(open);
  Object.assign(p, {
    x: open.x,
    z: open.z,
    groundY: ground,
    jump: true,
    jumpY: ground + 0.02,
    jumpVy: -2.5,
    vx: 3.5,
    vz: 0,
    speed: 3.5,
    crouch: true,
    airCrouchTuck: true,
  });

  sim.advanceElevation(p, 1 / 30);
  assert.equal(p.jump, false, 'actor should land on ground');
  assert.ok(
    Math.abs((p.landRecoveryUntil ?? 0) - (sim.time + LIVE_LAND_RECOVERY_CROUCH)) < 1e-6,
    'air-crouched landing must set 0.22s landRecoveryUntil',
  );
  assert.ok(Math.abs(p.speed - 3.5 * LIVE_LAND_SPEED_DAMPING) < 1e-5, 'landing must immediately compress horizontal speed by 0.72x');

  // Attempting to jump immediately during landing recovery must be blocked.
  assert.equal(canInitiateLiveJump(p, sim.time + 0.05), false);
  assert.equal(sim.tryStartJump(p, LIVE_JUMP_VELOCITY, false), false, 're-jump during landing recovery window must be blocked');
  assert.equal(p.jump, false);

  // Once recovery expires, jumping is allowed again.
  sim.time = (p.landRecoveryUntil ?? 0) + 0.01;
  assert.equal(canInitiateLiveJump(p, sim.time), true);
  assert.equal(sim.tryStartJump(p, LIVE_JUMP_VELOCITY, false), true);
});

test('Movement Interaction Rule 4 & Objective 2: CS crouch cooldown, fatigue speed penalty, sprint cancellation, and 1.72m overhead clearance on uncrouch', () => {
  // 1. Test crouch transition fatigue, re-crouch cooldown, and speed scaling.
  let state = stepLiveCrouchState({
    wantCrouch: true,
    wasCrouched: false,
    airborne: false,
    now: 10,
    dt: 1 / 30,
  });
  assert.equal(state.crouch, true);
  assert.ok(Math.abs(state.crouchFatigue - LIVE_CROUCH_FATIGUE_STEP) < 1e-6);

  // Stand up at t = 10.1s -> sets re-crouch cooldown = 0.22 + fatigue * 0.38.
  state = stepLiveCrouchState({
    wantCrouch: false,
    wasCrouched: true,
    airborne: false,
    crouchFatigue: state.crouchFatigue,
    crouchCooldownUntil: state.crouchCooldownUntil,
    crouchTransition: state.crouchTransition,
    lastCrouchToggleAt: state.lastCrouchToggleAt,
    now: 10.1,
    dt: 1 / 30,
  });
  assert.equal(state.crouch, false);
  const expectedCooldown = 10.1 + (LIVE_CROUCH_BASE_COOLDOWN + state.crouchFatigue * LIVE_CROUCH_FATIGUE_COOLDOWN_SCALE);
  assert.ok(Math.abs(state.crouchCooldownUntil - expectedCooldown) < 1e-6);

  // Immediate re-crouch attempt at t = 10.18s (before cooldown expires) is blocked!
  const blocked = stepLiveCrouchState({
    wantCrouch: true,
    wasCrouched: false,
    airborne: false,
    crouchFatigue: state.crouchFatigue,
    crouchCooldownUntil: state.crouchCooldownUntil,
    crouchTransition: state.crouchTransition,
    lastCrouchToggleAt: state.lastCrouchToggleAt,
    now: 10.18,
    dt: 1 / 30,
  });
  assert.equal(blocked.crouch, false, 'instant re-crouch on the ground must be blocked by CS crouch cooldown');
  assert.equal(blocked.blockedByCooldown, true);

  // At full fatigue (1.0), crouch speed drops to 0.55 * LIVE_CROUCH_SPEED, and decays at 0.45/s when not toggling.
  assert.ok(Math.abs(liveEffectiveCrouchSpeed(1) - LIVE_CROUCH_SPEED * LIVE_CROUCH_MIN_SPEED_SCALE) < 1e-6);
  const decayed = stepLiveCrouchState({
    wantCrouch: false,
    wasCrouched: false,
    airborne: false,
    crouchFatigue: 1.0,
    now: 12,
    dt: 1.0,
  });
  assert.ok(Math.abs(decayed.crouchFatigue - (1.0 - LIVE_CROUCH_FATIGUE_DECAY)) < 1e-6);

  // 2. Overhead clearance check prevents uncrouching under a low ceiling (< 1.72m).
  const underCeiling = stepLiveCrouchState({
    wantCrouch: false,
    wasCrouched: true,
    airborne: false,
    overheadClear: false,
    now: 15,
    dt: 1 / 30,
  });
  assert.equal(underCeiling.crouch, true, 'actor under <1.72m overhead obstacle must stay crouched');
  assert.equal(underCeiling.blockedByCeiling, true);

  // 3. Ground crouch cancels run stance and clamps wish speed to fatigue-adjusted crouch speed.
  const actor = {
    vx: 0, vz: 0, speed: 0, crouch: true, wasCrouched: false, jump: false, jumpY: 0, jumpVy: 0,
    channel: 0, reload: 0, weaponReady: 0, crouchFatigue: 0.8,
  };
  const interaction = applyLiveMovementInteractions(actor, { x: LIVE_RUN_SPEED, z: 0 }, 'run', 20, 1 / 30, true);
  assert.equal(interaction.stance, 'crouch');
  assert.ok(Math.abs(Math.hypot(interaction.wish.x, interaction.wish.z) - LIVE_CROUCH_SPEED * LIVE_CROUCH_MIN_SPEED_SCALE) < 1e-5);
});

test('Movement Interaction Rules 5, 6, 7, 8: scope+jump break, channel lock, reload speed cap, and utilityPrep vector lock', () => {
  // Rule 5: Scoped ground speed cap (1.1 m/s) and jump unscope.
  const scopedActor = {
    vx: 0, vz: 0, speed: 0, crouch: false, wasCrouched: false, jump: false, jumpY: 0, jumpVy: 0,
    channel: 0, reload: 0, weaponReady: 0, scopeState: 'scoped', scopeLevel: 2,
  };
  const scopedGround = applyLiveMovementInteractions(scopedActor, { x: LIVE_RUN_SPEED, z: 0 }, 'run', 20, 1 / 30, true);
  assert.equal(scopedGround.stance, 'walk');
  assert.ok(Math.abs(scopedGround.wish.x - LIVE_SCOPED_WALK_SPEED) < 1e-6);

  scopedActor.jump = true;
  applyLiveMovementInteractions(scopedActor, { x: LIVE_RUN_SPEED, z: 0 }, 'jump', 20.1, 1 / 30, true);
  assert.equal(scopedActor.scopeState, 'hip', 'jumping while scoped must break scope back to hip');
  assert.equal(scopedActor.scopeLevel, 0);

  // Rule 6: Objective channel forces grounded crouch & zero wish; jumping cancels channel.
  const channelActor = {
    vx: 0, vz: 0, speed: 0, crouch: false, wasCrouched: false, jump: false, jumpY: 0, jumpVy: 0,
    channel: 1.2, reload: 0, weaponReady: 0,
  };
  const channeled = applyLiveMovementInteractions(channelActor, { x: 3, z: 2 }, 'run', 20, 1 / 30, true);
  assert.equal(channelActor.crouch, true);
  assert.deepEqual(channeled.wish, { x: 0, z: 0 });
  channelActor.jump = true;
  applyLiveMovementInteractions(channelActor, { x: 0, z: 0 }, 'jump', 20.1, 1 / 30, true);
  assert.equal(channelActor.channel, 0, 'jumping must cancel an active plant/defuse channel');

  // Rule 7: Reloading caps ground speed to 3.3 m/s and prevents initiating wide peeks.
  const reloadActor = {
    vx: 0, vz: 0, speed: 0, crouch: false, wasCrouched: false, jump: false, jumpY: 0, jumpVy: 0,
    channel: 0, reload: 1.5, weaponReady: 0,
  };
  const reloading = applyLiveMovementInteractions(reloadActor, { x: LIVE_RUN_SPEED, z: 0 }, 'run', 20, 1 / 30, true);
  assert.ok(Math.abs(reloading.wish.x - LIVE_RELOAD_MOVE_SPEED) < 1e-6);

  // Rule 8: Utility prep locks stationary lineups to zero horizontal wish and mobile throws along launchYaw.
  const lineupActor = {
    vx: 0, vz: 0, speed: 0, crouch: false, wasCrouched: false, jump: false, jumpY: 0, jumpVy: 0,
    channel: 0, reload: 0, weaponReady: 0,
    utilityPreparation: { lineupId: 'a-main-smoke', throwStyle: 'standard', launchYaw: 0 },
  };
  const lineupMove = applyLiveMovementInteractions(lineupActor, { x: 3, z: 3 }, 'run', 20, 1 / 30, true);
  assert.deepEqual(lineupMove.wish, { x: 0, z: 0 });

  const mobileThrowActor = {
    vx: 0, vz: 0, speed: 0, crouch: false, wasCrouched: false, jump: false, jumpY: 0, jumpVy: 0,
    channel: 0, reload: 0, weaponReady: 0,
    utilityPreparation: { throwStyle: 'run-jump', launchYaw: Math.PI / 2 }, // facing +X
  };
  const mobileMove = applyLiveMovementInteractions(mobileThrowActor, { x: 0, z: 3 }, 'run', 20, 1 / 30, true);
  assert.ok(mobileMove.wish.x > 2.9 && Math.abs(mobileMove.wish.z) < 1e-5, 'mobile throw must lock horizontal wish along launchYaw');
});

test('Anti-Hesitation 1: bots never freeze movement to acknowledge a call, and angle clearing slices on the move at walk speed', () => {
  const sim = makeLiveSim();
  const t = sim.actors.find(a => a.attacking);
  const start = sim.map.safePoint({ x: 0, z: -22 });
  const dest = sim.map.safePoint({ x: 0, z: -12 });
  Object.assign(t, {
    x: start.x,
    z: start.z,
    path: [dest],
    goal: dest,
  });

  // Issue a rotate order that is still in its communication readyAt window.
  sim.informationOrders[t.team] = {
    mode: 'rotate',
    site: 'B',
    responders: [t.id],
    until: sim.time + 6,
    readyAt: sim.time + 0.6,
    issuedAt: sim.time,
    strength: 1,
    reason: 'Redirect to B',
  };

  sim.move(t, 1 / 30);
  assert.notEqual(t.action, 'Acknowledging the new call', 'bots must not freeze in Acknowledging the new call');
  assert.ok(t.speed > 0.2, `bot must keep advancing while a call propagates (speed=${t.speed})`);

  // Trigger an angle-clearing slice while advancing along a path.
  t.clearPoint = { x: start.x + 8, z: start.z + 4 };
  t.clearUntil = sim.time + 0.4;
  const zBefore = t.z;
  for (let i = 0; i < 6; i++) {
    sim.time += 1 / 30;
    sim.move(t, 1 / 30);
  }
  assert.equal(t.action, 'Clearing an angle');
  assert.ok(t.z > zBefore + 0.15, 'angle clearing must slice on the move at walk speed instead of freezing at 0 m/s');
  assert.ok(t.speed <= LIVE_WALK_SPEED + 0.05, `moving slice-clear must stay controlled at walk speed (speed=${t.speed})`);
});

test('Anti-Hesitation 2: caller reassessment delay is trimmed by ~65%, CTs do not casually crouch-hold sites, and combat events wake nextThink immediately', () => {
  const sim = makeLiveSim();
  const attackers = sim.actors.filter(a => a.attacking);
  const caller = sim.activeCaller(attackers);
  attackers[0].bomb = true;
  sim.bomb.status = 'carried';
  sim.informationOrders[caller.team] = {
    mode: 'execute',
    site: 'A',
    opportunityId: 'execute:A',
    responders: attackers.map(a => a.id),
    until: sim.time + 12,
    issuedAt: sim.time - 2,
    readyAt: sim.time - 1.5,
    strength: 1,
    reason: 'Execute A',
    callerId: caller.id,
  };
  // Sight 3 defenders stacking A so caller abandons A and reassesses toward B.
  const defenders = sim.actors.filter(a => !a.attacking);
  const siteA = sim.map.definition.sites.A;
  for (const enemy of defenders.slice(0, 3)) {
    sim.observeIntel(
      caller,
      {
        key: `enemy:${enemy.id}`,
        enemyId: enemy.id,
        observerId: caller.id,
        source: 'sight',
        x: siteA.x,
        z: siteA.z,
        observed: sim.time,
        confidence: 0.98,
        uncertainty: 0.4,
      },
      false,
    );
  }
  sim.nextOpportunityAt[caller.team] = 0;
  sim.callFromInformation(caller, attackers);
  assert.ok(caller.planAssessmentAt !== undefined, 'caller sets a personal reassessment timestamp');
  const delay = caller.planAssessmentAt - sim.time;
  assert.ok(delay <= 0.65, `planAssessmentDelay must be trimmed by ~65% (got ${delay.toFixed(3)}s)`);

  // Verify CTs holding within 14m of site A/B do not casually auto-crouch.
  const ct = defenders[0];
  const holdPt = sim.map.safePoint(siteA);
  Object.assign(ct, { x: holdPt.x, z: holdPt.z, path: [], goal: holdPt, crouch: false, action: 'Holding' });
  sim.move(ct, 1 / 30);
  assert.equal(ct.crouch, false, 'holding defender near a site must not casually auto-crouch');

  // Verify immediate wakeup when a target disappears behind cover.
  ct.target = attackers[0].id;
  ct.seenAt = sim.time - 0.5;
  ct.nextThink = sim.time + 0.9;
  // Move attacker out of sight so perceive() loses sight of target.
  Object.assign(attackers[0], { x: 0, z: -38 });
  sim.perceive(ct);
  assert.equal(ct.target, undefined);
  assert.equal(ct.nextThink, sim.time, 'losing sight of a target behind cover must wake nextThink immediately');
});
