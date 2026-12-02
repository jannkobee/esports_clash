import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, PointLight, Scene, Vector3 } from '@babylonjs/core';
import { LIVE_C4_RULES, liveC4Damage } from './fps/fpsLiveBomb.ts';
import { planLiveBombEscape } from './fps/fpsLivePlanning.ts';
import { SPILLWAY_MAP_RUNTIME } from './fps/fpsSpillwayMap.ts';
import { distance } from './fps/fpsLiveMap.ts';
import { LiveC4ExplosionEffect, LIVE_GROUND_ALPHA_INDEX } from './fps/fpsFireRendering.ts';
import { liveRecoilResidual, liveSprayDelta, liveSprayOffset, liveViewPunchScale } from './fps/fpsLiveGunplay.ts';
import { liveHumanSprayKick } from './fps/fpsLiveHumanControl.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.55, preparation: 0.65, freedom: 0.6, economy: 0.8 };
const coach = { ...plan, rigidity: 0.6, communication: 0.75, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.65, communication: 0.7, understanding: 0.65, leadershipAcceptance: 0.65, roleCompetition: 0.25 };
const cards = Array.from({ length: 10 }, (_, i) => ({
  id: `bfs-${i}`,
  name: `Pro ${i}`,
  stats: { rifling: 82, positioning: 80, entry: 80, sniping: 80, utility: 80, shotcalling: 80 },
}));
const identity = {
  players: Object.fromEntries(cards.map((p, i) => [p.id, {
    id: p.id,
    assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
    personality: FPS_IDENTITY_PERSONALITIES[i],
    dna: generatePlayerDNA(p.id),
    intensity: 0.65,
    roleSuitability: 0.65,
    familiarity: 0.6,
  }])),
  teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
};

const makeSim = (seed = 404, mapId = 'fontessa') => new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId });

test('C4 blast uses realistic 30 m radius, smooth attenuation, and reachable escapes on Fontessa & Spillway', () => {
  assert.equal(LIVE_C4_RULES.radius, 30);
  assert.equal(LIVE_C4_RULES.safeDistance, 32);
  const center = { x: -23, z: 18.1 };
  const close = liveC4Damage(center, { x: -23, z: 20 }, 100);
  const mid = liveC4Damage(center, { x: -5, z: 18.1 }, 100);
  const edge = liveC4Damage(center, { x: 8, z: 18.1 }, 100);
  assert.ok(close > 350, `close blast must be lethal (got ${close})`);
  assert.ok(mid > 30 && mid < close, `18 m must deal substantial non-zero blast damage (got ${mid})`);
  assert.equal(edge, 0, '31 m is beyond blast radius');

  for (const site of ['A', 'B']) {
    const at = site === 'A' ? { x: -23, z: 18.1 } : { x: 23, z: 18.1 };
    const escFontessa = planLiveBombEscape(at, at);
    assert.ok(escFontessa && distance(escFontessa.point, at) >= LIVE_C4_RULES.safeDistance, `Fontessa ${site} escape`);
    const swAt = SPILLWAY_MAP_RUNTIME.definition.sites[site];
    const escSpillway = planLiveBombEscape(swAt, swAt, 0, SPILLWAY_MAP_RUNTIME);
    assert.ok(escSpillway && distance(escSpillway.point, swAt) >= LIVE_C4_RULES.safeDistance, `Spillway ${site} escape`);
  }
});

test('Late-bomb behavior outside safeDistance is free (no freeze lock, active exit-frag/scavenge/reposition)', () => {
  const sim = makeSim(512, 'fontessa');
  Object.assign(sim, { phase: 'live', time: 60, roundLiveAt: 10, liveElapsed: 50, site: 'B', attackTeam: 'red' });
  sim.pendingBuys.clear();
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity, nextShot: Infinity });
  const bomb = { x: 23, z: 18.1, status: 'planted', site: 'B', remaining: 7.5 };
  sim.bomb = bomb;

  const ct = sim.actors.find((a) => !a.attacking);
  const t = sim.actors.find((a) => a.attacking);
  // CT already outside 32m blast radius with dropped AK nearby at x=-18,z=-14 (>40m from B bomb)
  Object.assign(ct, {
    hp: 100, armor: 100, x: -16, z: -12, yaw: 0, pitch: 0, vx: 0, vz: 0, speed: 0,
    weapon: 'usp_s', equipped: 'usp_s', kit: false, bombEscape: { point: { x: -16, z: -12 } },
    goal: undefined, path: [], nextThink: 60, nextSense: Infinity,
  });
  Object.assign(t, {
    hp: 100, x: 20, z: 22, weapon: 'ak47', equipped: 'ak47', nextThink: Infinity,
  });
  sim.droppedWeapons.push({ id: 9999, weapon: 'ak47', ammo: 30, reserve: 90, x: -18, z: -15 });

  // Stepping once releases p.bombEscape instead of holding at 0 velocity.
  sim.step();
  assert.equal(ct.bombEscape, undefined, 'bombEscape must clear once safely outside blast radius');
  assert.notEqual(ct.action, 'Holding outside blast', 'must not hard-freeze with Holding outside blast');

  sim.decide(ct);
  assert.ok(ct.goal && distance(ct.goal, bomb) >= LIVE_C4_RULES.safeDistance, 'goal must remain outside lethal blast radius');
  assert.ok(ct.intent.includes('Scavenge') || ct.intent.includes('exit') || ct.intent.includes('Reposition'), `got free late-bomb intent: ${ct.intent}`);
});

test('LiveC4ExplosionEffect renders crater, shockwave & plume with zero scene lights and proper smoke layering', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const fx = new LiveC4ExplosionEffect(scene);
  try {
    new PointLight('limit-lamp', Vector3.Zero(), scene);
    const lightsBefore = scene.lights.length;
    const meshesBefore = new Set(scene.meshes);

    fx.update({ id: 77, x: 2, z: -3, startedAt: 10, radius: 30 }, 10.4, () => 0, () => 0);
    assert.equal(scene.lights.length, lightsBefore, 'C4 explosion must add zero scene lights (Spillway GPU limit)');
    assert.equal(fx.active, true);
    assert.ok(fx.drawCount <= 3 && fx.drawCount >= 2, `bounded explosion draw count (got ${fx.drawCount})`);

    const added = scene.meshes.filter((m) => !meshesBefore.has(m) && !m.isDisposed());
    for (const m of added) {
      assert.equal(m.isPickable, false);
      assert.equal(m.material.disableDepthWrite, true);
    }
    const ground = added.find((m) => m.name.startsWith('c4-blast-crater'));
    const rings = added.find((m) => m.name.startsWith('c4-blast-rings'));
    assert.equal(ground.alphaIndex, LIVE_GROUND_ALPHA_INDEX);
    assert.equal(rings.alphaIndex, LIVE_GROUND_ALPHA_INDEX);

    fx.setVisible(false);
    assert.equal(scene.getMeshByName('c4-blast-sprites-77').parent.isEnabled(), false);
    fx.clear();
    assert.equal(fx.active, false);
    assert.equal(fx.drawCount, 0);
  } finally {
    fx.dispose();
    scene.dispose();
    engine.dispose();
  }
});

test('CS2 spray upgrades: crouch 0.85x tightening, view punch delta, and snapshot spreadEstimate', () => {
  const standAk = liveSprayOffset('ak47', 10, false);
  const crouchAk = liveSprayOffset('ak47', 10, true);
  assert.ok(Math.abs(crouchAk.pitch - standAk.pitch * 0.85) < 1e-6);
  assert.ok(Math.abs(crouchAk.yaw - standAk.yaw * 0.85) < 1e-6);

  const steady = () => 0.5;
  const rStand = liveRecoilResidual('ak47', 10, 0.7, 0.7, steady, false);
  const rCrouch = liveRecoilResidual('ak47', 10, 0.7, 0.7, steady, true);
  assert.ok(Math.abs(rCrouch.pitch) < Math.abs(rStand.pitch));

  const delta = liveSprayDelta('ak47', 3, false);
  assert.ok(delta.pitch > 0.008);
  assert.ok(liveViewPunchScale('ak47') > 0 && liveViewPunchScale('sniper') === 0);
  assert.ok(liveHumanSprayKick('m4a1_s', 6, true).pitch < liveHumanSprayKick('m4a1_s', 6, false).pitch);

  const sim = makeSim(618, 'fontessa');
  const p = sim.actors[0];
  Object.assign(p, { speed: 4.1, crouch: false, sprayIndex: 6, jump: false });
  const movingSnap = sim.snapshot().players.find((a) => a.id === p.id);
  Object.assign(p, { speed: 0, crouch: true, sprayIndex: 0, jump: false });
  const crouchedSnap = sim.snapshot().players.find((a) => a.id === p.id);
  assert.ok((movingSnap.spreadEstimate ?? 0) > (crouchedSnap.spreadEstimate ?? 1) + 0.3);
  assert.equal(movingSnap.sprayIndex, 6);
  assert.equal(crouchedSnap.sprayIndex, 0);
});

test('Disengaging anti-stare release & T anti-defuse stick push', () => {
  const sim = makeSim(709, 'fontessa');
  Object.assign(sim, { phase: 'live', time: 45, roundLiveAt: 10, liveElapsed: 35, site: 'A', attackTeam: 'red' });
  sim.pendingBuys.clear();
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity, nextShot: Infinity });

  const [ct1, ct2] = sim.actors.filter((a) => !a.attacking);
  const [t1, t2] = sim.actors.filter((a) => a.attacking);
  Object.assign(ct1, { hp: 100, x: -23, z: 21, weapon: 'm4a1_s', equipped: 'm4a1_s', yaw: Math.PI });
  Object.assign(t1, {
    hp: 90, x: -23, z: 9, weapon: 'ak47', equipped: 'ak47', ammo: 25, reload: 0,
    retreatUntil: 47, path: [], goal: { x: -23, z: 9 }, target: ct1.id, acquired: 44, reaction: 0.1,
  });
  // When already at retreat goal / empty path with loaded ammo, stepDuelMovement releases retreatUntil immediately.
  sim.stepDuelMovement(t1, ct1, 1 / 30);
  assert.ok(t1.retreatUntil <= sim.time, 'Disengaging must release immediately once cover/path ends with ammo');

  // T anti-defuse stick push: 2 Ts alive vs 1 CT sticking defuse for >=2.2s -> nearest T pushes to contest bomb even with man advantage.
  sim.bomb = { status: 'planted', site: 'A', x: -23, z: 21, remaining: 14, defusing: true, defuseStartedAt: 42.5 };
  Object.assign(ct1, { hp: 100, x: -23, z: 21, channel: 2.0 });
  Object.assign(ct2, { hp: 0 });
  Object.assign(t1, {
    hp: 100, x: -30, z: 14, ammo: 25, reload: 0, retreatUntil: 0, heardDefuseAt: 42.5,
    bombEscape: undefined, peek: undefined, utilityPreparation: undefined,
  });
  Object.assign(t2, { hp: 100, x: -13, z: 24, ammo: 25, reload: 0, heardDefuseAt: 43.2 });
  sim.decide(t1);
  assert.equal(t1.decision, 'pressure');
  assert.ok(t1.intent.includes('contest') || t1.intent.includes('Defuse'), `got intent: ${t1.intent}`);
});
