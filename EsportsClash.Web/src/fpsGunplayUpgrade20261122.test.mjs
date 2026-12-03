import test from 'node:test';
import assert from 'node:assert/strict';
import {
  liveSprayOffset,
  liveRecoilResidual,
  liveSpamInaccuracy,
  chooseLiveAimPoint,
  liveTriggerReady,
  liveAimTargetSize,
  liveBoltAction,
} from './fps/fpsLiveGunplay.ts';
import {
  LIVE_RUN_SPEED,
  LIVE_TAG_MIN_SCALE,
  liveBulletTagging,
  liveTagSpeedScale,
  applyLiveBulletTag,
  advanceLiveVelocity,
  liveShotSpeedLimit,
  liveAccuracySettleTime,
  liveAccurateShotReady,
} from './fps/fpsLiveMovement.ts';
import { idleLiveHumanCommand } from './fps/fpsLiveHumanControl.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function makeSim(seed = 20261122, mapId = 'fontessa', stats = 80) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `gp22-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: stats, sniping: stats, entry: stats, utility: stats, positioning: stats, shotcalling: stats },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.6,
      familiarity: 0.5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId });
}

test('Bullet tagging physics: caliber & armor weighting, smooth decay, and 38% speed floor', () => {
  const sniperUnarmored = liveBulletTagging('sniper', 0, 105);
  const rifleArmored = liveBulletTagging('ak47', 100, 23);
  const rifleUnarmored = liveBulletTagging('ak47', 0, 29);
  const smgArmored = liveBulletTagging('mp9', 100, 16);
  const pistolArmored = liveBulletTagging('usp_s', 100, 19);

  assert.ok(rifleUnarmored.slow < rifleArmored.slow, 'unarmored hit tags harder than armored hit');
  assert.ok(rifleArmored.slow < pistolArmored.slow, 'rifle tags harder than light pistol');
  assert.ok(sniperUnarmored.slow <= rifleUnarmored.slow, 'sniper tags at least as hard as rifle');
  assert.ok(smgArmored.slow < pistolArmored.slow || smgArmored.duration >= pistolArmored.duration, 'SMG tags at least as much as light pistol');
  for (const tag of [sniperUnarmored, rifleArmored, rifleUnarmored, smgArmored, pistolArmored]) {
    assert.ok(tag.slow >= LIVE_TAG_MIN_SCALE && tag.slow < 1, `tag slow bounded in [0.38, 1): ${tag.slow}`);
    assert.ok(tag.duration >= 0.32 && tag.duration <= 0.42, `tag duration in 0.32–0.42s: ${tag.duration}`);
  }

  // Repeated stacked hits never freeze a player below 38% speed.
  let state;
  for (let i = 0; i < 6; i++) state = applyLiveBulletTag(state, 'ak47', 0, 29, 10 + i * 0.05);
  assert.ok(state.slow >= LIVE_TAG_MIN_SCALE, `stacked tag must respect floor (${state.slow})`);

  // Smooth monotonic recovery back to 1.0 over duration.
  const s0 = liveTagSpeedScale(state.slow, state.at, state.until, state.at);
  const sMid = liveTagSpeedScale(state.slow, state.at, state.until, (state.at + state.until) / 2);
  const sEnd = liveTagSpeedScale(state.slow, state.at, state.until, state.until);
  assert.ok(Math.abs(s0 - state.slow) < 1e-9);
  assert.ok(sMid > s0 && sMid < 1, `midpoint scale decays smoothly (${s0} -> ${sMid} -> ${sEnd})`);
  assert.equal(sEnd, 1);
});

test('Bullet tagging applies identically in applyMotion for both bots and human-controlled exhibition players', () => {
  const sim = makeSim(701, 'fontessa', 80);
  Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 10, liveElapsed: 10, remaining: 90 });
  sim.pendingBuys.clear();
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity });

  const attacker = sim.actors[5];
  const botVictim = sim.actors[0];
  const humanVictim = sim.actors[1];
  Object.assign(attacker, { hp: 100, x: -21, z: 2, weapon: 'ak47', equipped: 'ak47', ammo: 30, yaw: 0, jumpY: 0 });
  Object.assign(botVictim, { hp: 100, armor: 100, x: -21, z: 10, vx: 0, vz: LIVE_RUN_SPEED, speed: LIVE_RUN_SPEED, jump: false, jumpY: 0, crouch: false, weapon: 'm4a1_s', equipped: 'm4a1_s' });
  Object.assign(humanVictim, { hp: 100, armor: 100, x: -19, z: 10, vx: 0, vz: LIVE_RUN_SPEED, speed: LIVE_RUN_SPEED, jump: false, jumpY: 0, crouch: false, weapon: 'm4a1_s', equipped: 'm4a1_s' });

  // Bot victim hit by AK bullet via damage()
  sim.damage(attacker, botVictim, 29, false, 'ak47', true, botVictim.id);
  assert.ok(botVictim.tagSlow !== undefined && botVictim.tagSlow >= LIVE_TAG_MIN_SCALE && botVictim.tagSlow < 0.85, `bot tagged slow=${botVictim.tagSlow}`);
  assert.ok(botVictim.speed < LIVE_RUN_SPEED * 0.9, `bot speed slowed on impact (${botVictim.speed.toFixed(2)})`);
  sim.applyMotion(botVictim, { x: 0, z: LIVE_RUN_SPEED }, 1 / 30, 'run');
  assert.ok(botVictim.speed < LIVE_RUN_SPEED * 0.88 && botVictim.speed >= LIVE_RUN_SPEED * LIVE_TAG_MIN_SCALE * 0.9, `bot stays tagged in applyMotion (${botVictim.speed.toFixed(2)})`);

  // Human-controlled victim hit by AK bullet obeys exact same applyMotion tagging
  sim.takeHumanControl(humanVictim.id);
  sim.damage(attacker, humanVictim, 29, false, 'ak47', true, humanVictim.id);
  assert.ok(humanVictim.tagSlow !== undefined && Math.abs(humanVictim.tagSlow - botVictim.tagSlow) < 1e-6, 'human and bot share identical tagging slow');
  const view = sim.humanControl();
  sim.setHumanCommand({ ...idleLiveHumanCommand(0, 0, view.viewSeq), forward: 1, yaw: 0 });
  sim.stepControlled(humanVictim, 1 / 30);
  assert.ok(humanVictim.speed < LIVE_RUN_SPEED * 0.88 && humanVictim.speed >= LIVE_RUN_SPEED * LIVE_TAG_MIN_SCALE * 0.9, `human obeys identical tagging (${humanVictim.speed.toFixed(2)})`);

  // After tag expiry, full run speed returns
  sim.time = (botVictim.tagUntil ?? sim.time) + 0.05;
  for (let i = 0; i < 12; i++) {
    sim.time += 1 / 30;
    sim.applyMotion(botVictim, { x: 0, z: LIVE_RUN_SPEED }, 1 / 30, 'run');
  }
  assert.ok(botVictim.speed > LIVE_RUN_SPEED * 0.95, `tagged speed fully recovers after expiry (${botVictim.speed.toFixed(2)})`);
});

test('Distinct per-family spray patterns: AK vs M4A1-S vs Budget T vs SMG vs Negev laser beam', () => {
  const ak = i => liveSprayOffset('ak47', i);
  const m4 = i => liveSprayOffset('m4a1_s', i);
  const bt = i => liveSprayOffset('budget_t', i);
  const mp9 = i => liveSprayOffset('mp9', i);
  const negev = i => liveSprayOffset('negev', i);

  // AK vs M4A1-S: opposite initial horizontal direction and much tighter M4A1-S climb & width.
  assert.ok(ak(9).yaw < -0.01 && m4(8).yaw > 0.005, 'M4A1-S curves right first while AK pulls left first');
  assert.ok(m4(15).yaw < -0.008 && m4(21).yaw > 0.004, 'M4A1-S traces a gentle predictable S-curve');
  assert.ok(m4(15).pitch < ak(15).pitch * 0.72, 'M4A1-S climbs substantially lower than AK');
  const maxYaw = fn => Math.max(...Array.from({ length: 25 }, (_, i) => Math.abs(fn(i).yaw)));
  assert.ok(maxYaw(m4) < maxYaw(ak) * 0.5, 'M4A1-S horizontal sway is much tighter than AK');

  // Budget T: wider early horizontal sway on shots 2-5 than AK's vertical opening.
  assert.ok(Math.abs(bt(4).yaw) > Math.abs(ak(4).yaw) * 3, `Budget T early sway (${bt(4).yaw}) exceeds AK (${ak(4).yaw})`);

  // SMG: fast compact low climb + high run-and-gun speed limit.
  assert.ok(mp9(12).pitch < m4(12).pitch * 0.75, 'MP9 has compact low vertical climb');
  assert.ok(maxYaw(mp9) < maxYaw(ak) * 0.45, 'MP9 keeps tight horizontal weave');
  assert.ok(liveShotSpeedLimit('mp9', 0.5) >= 2.4 && liveShotSpeedLimit('mp9', 0.5) === liveShotSpeedLimit('mac10', 0.5));

  // Negev: wide wild bloom on early shots (1-7) converging into a tight suppressive laser beam on shots 8+.
  assert.ok(liveSpamInaccuracy('negev', 0) === 1, 'Negev shot 0 starts clean');
  assert.ok(liveSpamInaccuracy('negev', 3) > 2.0, `Negev early bloom spikes wide (${liveSpamInaccuracy('negev', 3)})`);
  assert.ok(liveSpamInaccuracy('negev', 10) < 0.5, `Negev converges into tight laser beam on shots 8+ (${liveSpamInaccuracy('negev', 10)})`);
  assert.ok(Math.abs(negev(3).yaw) > 0.018 && Math.abs(negev(10).yaw) < 0.0015, 'Negev yaw kicks wildly early then collapses into laser');

  const avgYawResidual = (shotIdx) => {
    const r = rng(99);
    let sum = 0;
    for (let k = 0; k < 200; k++) sum += Math.abs(liveRecoilResidual('negev', shotIdx, 0.7, 0.7, r).yaw);
    return sum / 200;
  };
  assert.ok(avgYawResidual(12) < avgYawResidual(3) * 0.15, 'Negev converged laser beam has dramatically tighter horizontal residual than shot 3');
});

test('Draw-under-contact evasion: caught mid-draw evades instead of freezing, then counter-strafes right before ready', () => {
  const sim = makeSim(702, 'fontessa', 80);
  Object.assign(sim, { phase: 'live', time: 25, roundLiveAt: 10, liveElapsed: 15, remaining: 85 });
  sim.pendingBuys.clear();
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity });

  const p = sim.actors[0];
  const enemy = sim.actors[5];
  Object.assign(p, {
    hp: 100, attacking: false, x: -19, z: -2, yaw: Math.PI, pitch: 0, jump: false, jumpY: 0, crouch: false,
    speed: 0, vx: 0, vz: 0, weapon: 'm4a1_s', equipped: 'm4a1_s', weaponReady: 0.55, ammo: 25, reload: 0,
    target: enemy.id, acquired: 24.5, seenAt: 25, reaction: 0.15, retreatUntil: 0, peek: undefined,
  });
  Object.assign(enemy, {
    hp: 100, attacking: true, x: -19, z: -14, yaw: 0, pitch: 0, jump: false, jumpY: 0, crouch: false,
  });

  // While weaponReady > 0.12, bot must actively evade rather than standing frozen at speed 0.
  for (let i = 0; i < 6; i++) {
    sim.time += 1 / 30;
    p.weaponReady = Math.max(0.2, p.weaponReady - 1 / 30);
    sim.stepDuelMovement(p, enemy, 1 / 30);
  }
  assert.ok(p.speed > 1.5, `caught mid-draw must evade instead of standing frozen (speed=${p.speed.toFixed(2)})`);
  assert.equal(p.action, 'Drawing weapon');

  // In the final 0.12s of draw, bot brakes so accuracy is settled when weaponReady reaches 0.
  p.weaponReady = 0.10;
  for (let i = 0; i < 5; i++) {
    sim.time += 1 / 30;
    p.weaponReady = Math.max(0.01, p.weaponReady - 1 / 30);
    sim.stepDuelMovement(p, enemy, 1 / 30);
  }
  assert.ok(p.speed < 0.5, `final 0.12s of draw must counter-strafe cleanly (speed=${p.speed.toFixed(2)})`);

  // Unsafe mid-lane utility guard: visible enemy at 26m in open lane cancels utility prep, while rear unobserved enemy does not.
  Object.assign(p, { x: -19, z: 10, yaw: Math.PI, target: undefined, jumpY: 0, crouch: false, damageAt: -100 });
  Object.assign(enemy, { x: -19, z: -16, yaw: 0, jumpY: 0, crouch: false });
  assert.ok(sim.map.sightline(p, enemy), 'open 26m A-main lane must have clear sightline');
  assert.equal(sim.inImmediateFight(p), true, 'visible enemy 26m in FOV must trigger inImmediateFight');
  p.yaw = 0; // turn back on enemy
  assert.equal(sim.inImmediateFight(p), false, 'unobserved enemy behind player must still not trigger inImmediateFight');
});

test('Counter-strafe responsiveness: no brakeAt + settle double-delay while preserving non-combat braking', () => {
  assert.ok(liveAccuracySettleTime(false) <= 0.06, `crisp standing settle time (${liveAccuracySettleTime(false)})`);
  const fastBrake = advanceLiveVelocity({ vx: LIVE_RUN_SPEED, vz: 0 }, { x: 0, z: 0 }, 1 / 30, 0.7, false, true);
  const passiveBrake = advanceLiveVelocity({ vx: LIVE_RUN_SPEED, vz: 0 }, { x: 0, z: 0 }, 1 / 30, 0.7, false, false);
  assert.ok(fastBrake.vx < passiveBrake.vx, 'active counter-strafe decelerates faster than passive coasting');

  const sim = makeSim(703, 'fontessa', 60);
  Object.assign(sim, { phase: 'live', time: 25, roundLiveAt: 10, liveElapsed: 15, remaining: 85 });
  sim.pendingBuys.clear();
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity });
  const p = sim.actors[0];
  const enemy = sim.actors[5];
  Object.assign(p, {
    hp: 100, x: -19, z: -2, yaw: Math.PI, speed: LIVE_RUN_SPEED, vx: 0, vz: LIVE_RUN_SPEED,
    jump: false, jumpY: 0, crouch: false, stillSince: 25, brakeAt: undefined,
    weapon: 'ak47', equipped: 'ak47', target: undefined, seenAt: -100,
  });
  Object.assign(enemy, { hp: 100, x: -19, z: -12, jumpY: 0 });

  // Measure non-combat brakeDelay vs combat brakeDelay
  sim.applyMotion(p, { x: 0, z: 0 }, 1 / 30, 'brake');
  const nonCombatDelay = p.motor.brakeDelay;

  Object.assign(p, { speed: LIVE_RUN_SPEED, vx: 0, vz: LIVE_RUN_SPEED, brakeAt: undefined, target: enemy.id, seenAt: sim.time });
  sim.applyMotion(p, { x: 0, z: 0 }, 1 / 30, 'brake');
  const combatDelay = p.motor.brakeDelay;
  assert.ok(combatDelay < nonCombatDelay, `combat brakeDelay (${combatDelay.toFixed(3)}s) must not double-delay like non-combat (${nonCombatDelay.toFixed(3)}s)`);

  // From full run speed, combat counter-strafe must reach accurate-shot ready within <= 7 ticks (0.23s)
  let ticks = 1;
  while (ticks < 15 && !liveAccurateShotReady('ak47', p.speed, p.jump, sim.time - p.stillSince, p.crouch, 20)) {
    sim.time += 1 / 30;
    sim.applyMotion(p, { x: 0, z: 0 }, 1 / 30, 'brake');
    ticks++;
  }
  assert.ok(ticks <= 7, `running rifler should counter-strafe to accurate shot within <= 7 ticks (took ${ticks})`);
});

test('Pistol head-level discipline & zero snapping on both maps with all gunplay upgrades active', () => {
  // Pistols (a 2-3 shot body kill, 1-2 to the head) choose the head across most of the close and mid range.
  let pistolHead = 0, pistolCases = 0;
  for (const weapon of ['usp_s', 'p250', 'glock']) for (const precision of [.5, .75, 1]) for (const distance of [4, 8, 11, 15]) {
    pistolCases++; if (chooseLiveAimPoint({ weapon, distance, precision }).zone === 'head') pistolHead++;
  }
  assert.ok(pistolHead / pistolCases >= .8, `pistols chose the head in ${pistolHead}/${pistolCases} close and mid-range cases`);
  const head = liveAimTargetSize(20, 'head');
  // Way outside skull (1.45x halfWidth) must NOT fire at competitive 0.70 precision.
  assert.equal(liveTriggerReady({ errYaw: head.halfWidth * 1.45, errPitch: 0 }, head, 0.70, { head: true }), false);

  // Live simulation zero-snapping & determinism check on both maps.
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  for (const [mapId, seed] of [['fontessa', 919], ['spillway', 929]]) {
    const sim = makeSim(seed, mapId, 75);
    let totalShots = 0;
    let snapped = 0;
    const origFire = sim.fire;
    sim.fire = function (p, target) {
      const before = p.ammo;
      const a = p.manualAim;
      const fromManual = !!a
        && Math.abs(wrapA(p.yaw - (a.lastDesiredYaw + a.errYaw))) < 1e-9
        && Math.abs(p.pitch - (a.lastDesiredPitch + a.errPitch)) < 1e-9;
      origFire.call(this, p, target);
      if (p.ammo < before) {
        totalShots++;
        if (!fromManual) snapped++;
        assert.ok(!liveBoltAction(p.weapon) || p.sprayIndex === 0, 'bolt-action never builds spray');
      }
    };
    for (let i = 0; i < 4500; i++) sim.step();
    assert.ok(totalShots > 25, `${mapId}: fired ${totalShots} live shots`);
    assert.equal(snapped, 0, `${mapId}: zero snapped shots allowed`);
  }
});
