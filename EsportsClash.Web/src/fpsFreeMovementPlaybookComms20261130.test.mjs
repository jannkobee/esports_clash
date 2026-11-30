import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FONTESSA_MAP_RUNTIME, LIVE_FPS_MAP, distance, isVaultableRailing } from './fps/fpsLiveMap.ts';
import { LIVE_STEP_HEIGHT, liveGroundHeight } from './fps/fpsLiveTerrain.ts';
import { idleLiveHumanCommand } from './fps/fpsLiveHumanControl.ts';
import { segmentHitsWall } from './fps/fpsSpatialWorld.ts';
import { createPlaybookExecutionState, noteAttackMilestone, evaluatePlaybookExecution } from './fps/fpsLivePlaybookExecution.ts';
import { liveSeedAttackPlay, liveSeedDefensePlay } from './fps/fpsLivePlays.ts';
import { createFpsTeamPlaybook, loadFpsTeamPlaybook, applyFpsPlaybookRound } from './fps/fpsLivePlaybook.ts';
import {
  createProRoundTracker,
  recordProCrosshairSample,
  recordProShotSample,
  recordProDuelSample,
  recordProTradeSample,
  recordProUtilitySample,
  recordProObjectivePlay,
  evaluateProRound,
} from './fps/fpsLiveProEvaluator.ts';
import { createLiveCommsState, buildFreezeHuddleTurn, evaluateMidRoundComms } from './fps/fpsLiveComms.ts';

function makeSim(seed = 77) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `fm-${i}`,
    name: `Bot ${i}`,
    stats: { rifling: 78, sniping: 74, entry: 76, utility: 75, positioning: 76, shotcalling: 78 },
  }));
  const identity = createFpsIdentityContext(cards.slice(0, 5), cards.slice(5));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
}

test('Fontessa railings are vaultable for both human players and bots while deep river water and boundary walls remain blocked', () => {
  // 1. B apartments parapet at y=1.8 -> 2.52 (+0.72) is classified as a vaultable railing, while west-wall is not.
  const bRail = LIVE_FPS_MAP.solids.find((w) => w.id === 'b-apartments-parapet');
  const westWall = LIVE_FPS_MAP.solids.find((w) => w.id === 'west-wall-0');
  assert.ok(bRail && isVaultableRailing(bRail, 1.8), 'B apartments parapet should be vaultable from 1.8 m floor');
  assert.ok(westWall && !isVaultableRailing(westWall, 0), 'Outer boundary walls remain non-vaultable');

  // 2. Human-controlled player on B apartments gallery jumps over b-apartments-parapet onto lower yard safely.
  const sim = makeSim(101);
  Object.assign(sim, { phase: 'live', time: 15, roundLiveAt: 0, liveElapsed: 15, remaining: 95 });
  for (const a of sim.actors) Object.assign(a, { hp: a === sim.actors[0] ? 100 : 0, bomb: false });
  const human = sim.actors[0];
  assert.equal(sim.takeHumanControl(human.id), true);
  Object.assign(human, {
    x: 31.1,
    z: 18.0,
    level: undefined,
    jump: false,
    jumpY: 1.8,
    jumpVy: 0,
    crouch: false,
    vx: 0,
    vz: 0,
    speed: 0,
    yaw: -Math.PI / 2, // Facing west over x = 30.4 parapet
    equipped: 'knife',
    weaponReady: 0,
  });

  // Trigger jump + hold forward west over the parapet
  for (let i = 0; i < 40; i++) {
    const cmd = idleLiveHumanCommand(-Math.PI / 2, 0, 1);
    cmd.forward = 1;
    cmd.jumpSeq = i >= 1 ? 1 : 0;
    sim.setHumanCommand(cmd);
    sim.step();
  }
  assert.ok(human.x < 30.0, `Human player should vault over B apartments parapet x<30.0, got x=${human.x.toFixed(2)}`);

  // 2b. Bot on B apartments also vaults cleanly over b-apartments-parapet toward lower yard.
  const simBot = makeSim(104);
  Object.assign(simBot, { phase: 'live', time: 15, roundLiveAt: 0, liveElapsed: 15, remaining: 95 });
  for (const a of simBot.actors) Object.assign(a, { hp: a === simBot.actors[0] ? 100 : 0, bomb: false });
  const bot = simBot.actors[0];
  Object.assign(bot, {
    x: 31.1,
    z: 18.0,
    level: undefined,
    jump: false,
    jumpY: 1.8,
    jumpVy: 0,
    crouch: false,
    vx: 0,
    vz: 0,
    speed: 0,
    yaw: -Math.PI / 2,
    equipped: 'knife',
    weaponReady: 0,
    freezeDelay: 0,
    nextJump: 0,
    routeRepairAt: 999,
    goal: { x: 28.0, z: 19.6 },
    path: [{ x: 28.0, z: 19.6 }],
  });
  for (let i = 0; i < 45; i++) {
    simBot.time += 1 / 30;
    simBot.advanceElevation(bot, 1 / 30);
    simBot.move(bot, 1 / 30);
  }
  assert.ok(bot.x < 30.0, `Bot should vault over B apartments parapet x<30.0, got x=${bot.x.toFixed(2)}`);

  // 3. Jumping sideways at bridge-parapet-1-river never drops into deep canal river water.
  const sim2 = makeSim(102);
  Object.assign(sim2, { phase: 'live', time: 15, roundLiveAt: 0, liveElapsed: 15, remaining: 95 });
  for (const a of sim2.actors) Object.assign(a, { hp: a === sim2.actors[0] ? 100 : 0, bomb: false });
  const pRiver = sim2.actors[0];
  assert.equal(sim2.takeHumanControl(pRiver.id), true);
  Object.assign(pRiver, {
    x: 1.1,
    z: 0.0,
    level: undefined,
    jump: false,
    jumpY: 1.0,
    jumpVy: 0,
    crouch: true,
    vx: 0,
    vz: 0,
    speed: 0,
    yaw: Math.PI / 2, // Facing east toward deep river water
    equipped: 'knife',
  });
  for (let i = 0; i < 35; i++) {
    const cmd = idleLiveHumanCommand(Math.PI / 2, 0, 1);
    cmd.forward = 1;
    cmd.crouch = true;
    cmd.jumpSeq = i >= 1 ? 1 : 0;
    sim2.setHumanCommand(cmd);
    sim2.step();
    assert.equal(FONTESSA_MAP_RUNTIME.terrain.riverWater(pRiver), false, 'Player must never land inside deep river water');
  }

  // 4. Bridge vault ceiling below the deck STILL blocks jumping from beneath the bridge.
  const underBridge = { x: 0, z: 4, level: 'canal', jumpY: -0.9 };
  const ceilingBlocked = FONTESSA_MAP_RUNTIME.actorSolids(underBridge, -0.9, 1.72, true).some((w) => segmentHitsWall(underBridge, underBridge, w, 0.349));
  assert.equal(ceilingBlocked, true, 'Bridge vault ceiling under bridge must remain solid even when crouch-jumping');
});

test('Any-angle path smoothing relaxes rigid grid turns and consumePath cuts clear corners early', () => {
  // Guarded path smoothing should allow longer smooth legs (>4 m) and corner relaxation.
  const start = { x: -24, z: -20 };
  const dest = { x: -4, z: 12 };
  const threat = [{ x: -12, z: -2 }];
  const path = FONTESSA_MAP_RUNTIME.findPath(start, dest, threat, 0.4);
  assert.ok(path.length >= 1, 'Guarded findPath returns valid smoothed path');
  assert.ok(path.every((pt) => FONTESSA_MAP_RUNTIME.walkable(pt) || pt === path[path.length - 1]), 'Relaxed waypoints stay walkable');

  // Verify consumePath skips ahead when p is within 2.2 m of path[0] and segment to path[1] is clear.
  const sim = makeSim(103);
  const bot = sim.actors[0];
  Object.assign(bot, { x: -20, z: -21.5, level: undefined, jump: false, path: [{ x: -20, z: -20 }, { x: -24, z: -20 }] });
  sim.consumePath(bot, 0.3);
  assert.equal(bot.path.length, 1, 'consumePath should cut the clear corner early instead of walking strictly onto (-20,-20)');
});

test('Playbook execution tracker rewards faithful execution while preserving strict version-1 playbook schema', () => {
  const atkPlay = liveSeedAttackPlay('split_a');
  const defPlay = liveSeedDefensePlay('standard');
  const goodState = createPlaybookExecutionState(3, atkPlay, defPlay, 'A');
  noteAttackMilestone(goodState, 'mid_clear', 14);
  noteAttackMilestone(goodState, 'execute_utility', 22);
  noteAttackMilestone(goodState, 'execute_breach', 25);
  const goodEval = evaluatePlaybookExecution(goodState, 'attack', true, {
    planted: true,
    bombSite: 'A',
    roundSeconds: 38,
    aliveAtEnd: 3,
  });

  const chaoticState = createPlaybookExecutionState(4, atkPlay, defPlay, 'A');
  const messyEval = evaluatePlaybookExecution(chaoticState, 'attack', true, {
    planted: false,
    roundSeconds: 70,
    aliveAtEnd: 1,
  });

  assert.ok(goodEval.fidelity > messyEval.fidelity + 0.3, 'High-fidelity execution earns higher score than messy win');
  assert.ok(goodEval.bonus > 0, 'Faithful execution grants positive bonus');

  // Playbook version-1 strict serialization invariant remains untouched.
  const book = createFpsTeamPlaybook('fontessa');
  applyFpsPlaybookRound(book, { id: 'exec-r1', side: 'attack', playId: atkPlay.id, won: true, executionQuality: goodEval.fidelity });
  assert.equal(book.attack[atkPlay.id].wins, 1);
  assert.ok(loadFpsTeamPlaybook(JSON.parse(JSON.stringify(book))), 'Book stays valid under strict version:1 loader');
});

test('Pro mechanics evaluator scores crosshair placement, counter-strafe, isolation, trades, and utility cleanly', () => {
  const tracker = createProRoundTracker(2, [
    { id: 'pro', name: 'ProBot', team: 'blue' },
    { id: 'sloppy', name: 'SloppyBot', team: 'blue' },
  ]);

  // ProBot: tight pre-aim, counter-strafed shots, isolated 1v1, trade refrag, useful utility, plant play
  recordProCrosshairSample(tracker, 'pro', 0.04, 0.02, false);
  recordProCrosshairSample(tracker, 'pro', 0.05, 0.03, false);
  recordProShotSample(tracker, 'pro', true, true, true);
  recordProShotSample(tracker, 'pro', true, true, true);
  recordProDuelSample(tracker, 'pro', true, false);
  recordProTradeSample(tracker, 'pro', true);
  recordProUtilitySample(tracker, 'pro', true, 0);
  recordProObjectivePlay(tracker, 'pro');

  // SloppyBot: staring at wall, running rifle spray, exposed multi-angle, team flash
  recordProCrosshairSample(tracker, 'sloppy', 0.65, 0.35, true);
  recordProShotSample(tracker, 'sloppy', true, false, false);
  recordProShotSample(tracker, 'sloppy', true, false, false);
  recordProDuelSample(tracker, 'sloppy', false, true);
  recordProUtilitySample(tracker, 'sloppy', false, 1);

  const reviews = evaluateProRound(tracker, 'blue', { blue: 0.85, red: 0.4 });
  const proRev = reviews.find((r) => r.playerId === 'pro');
  const sloppyRev = reviews.find((r) => r.playerId === 'sloppy');
  assert.ok(proRev && sloppyRev);

  assert.ok(proRev.overall > sloppyRev.overall + 30, `Pro score ${proRev.overall} should far exceed sloppy ${sloppyRev.overall}`);
  assert.ok(['S', 'A'].includes(proRev.grade), `Expected S/A grade for clean mechanics, got ${proRev.grade}`);
  assert.ok(proRev.rewardDelta > 0 && sloppyRev.rewardDelta < 0, 'Rewards clean mechanics and advises sloppy mechanics');
  assert.ok(sloppyRev.advice.length > 0, 'Evaluator outputs actionable coaching advice');
});

test('Team comms conduct multi-turn freeze huddles and live mid-round tactical negotiation', () => {
  const sim = makeSim(204);
  for (let i = 0; i < 360; i++) {
    sim.step();
    sim.drainAudioCues();
  }
  const reports = sim.snapshot().teamReports ?? [];
  const huddleReplies = reports.filter((r) => r.intentTag === 'huddle' && !!r.replyToName);
  assert.ok(huddleReplies.length >= 1, 'Freeze-time huddle generates multi-turn teammate replies with replyToName');

  // Direct unit check on mid-round pivot negotiation & flash request
  const commsState = createLiveCommsState();
  const allies = [
    { id: 'igl', name: 'Caller', team: 'red', attacking: true, duty: 'caller', role: 'caller', hp: 100, flash: 1, smoke: 1, bomb: false, callout: 'Mid', x: 0, z: -8 },
    { id: 'lurk', name: 'Lurker', team: 'red', attacking: true, duty: 'lurker', role: 'lurker', hp: 100, flash: 1, smoke: 0, bomb: false, callout: 'B', x: 20, z: -2 },
    { id: 'entry', name: 'Entry', team: 'red', attacking: true, duty: 'entry', role: 'entry', hp: 100, flash: 0, smoke: 0, bomb: false, callout: 'A main', x: -18, z: 2 },
  ];
  const pivotComm = evaluateMidRoundComms({
    state: commsState,
    now: 25,
    liveElapsed: 25,
    remaining: 90,
    team: 'red',
    attacking: true,
    site: 'A',
    planted: false,
    allies,
    assessment: {
      A: { identified: 2, confirmed: 2, strength: 1.5, point: { x: -20, z: 20 } },
      B: { identified: 0, confirmed: 0, strength: 0.1 },
      Mid: { identified: 0, confirmed: 0, strength: 0 },
    },
    clearedLanes: new Set(),
    orderMode: 'execute',
    random: () => 0.3,
  });
  assert.equal(pivotComm.pivotNudgeSite, 'B', 'Teammate resistance read triggers pivot proposal toward B');
  assert.equal(pivotComm.messages.length, 2, 'Proposal generates both teammate pitch and IGL response');
  assert.ok(pivotComm.messages[1].replyToName === 'Lurker', 'IGL replies directly to proposing teammate');

  // Freeze huddle turn helper check with prior pro cue
  const hTurn = buildFreezeHuddleTurn({
    state: createLiveCommsState(),
    team: 'blue',
    freezeRemaining: 9.2,
    allies,
    attacking: false,
    site: 'A',
    attackPlay: liveSeedAttackPlay('default_pick'),
    defensePlay: liveSeedDefensePlay('standard'),
    prevReviews: [],
  });
  assert.ok(hTurn && hTurn.intentTag === 'huddle', 'Freeze huddle produces opening IGL prompt');
  void LIVE_STEP_HEIGHT;
  void liveGroundHeight;
  void distance;
});
