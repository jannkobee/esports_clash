import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { evaluateLiveTacticalOpportunities } from './fps/fpsLiveOpportunities.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { emptyLiveIntel } from './fps/fpsLiveIntel.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function makeFontessaSim(seed = 20261130) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `fm-${seed}-${i}`,
    name: `Player ${i}`,
    stats: { rifling: 80, sniping: 80, entry: 80, utility: 80, positioning: 80, shotcalling: 80 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.7,
      familiarity: 0.7,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
  Object.assign(sim, { phase: 'live', time: 25, roundLiveAt: 5, liveElapsed: 20, remaining: 75, site: 'B' });
  sim.pendingBuys.clear();
  return sim;
}

function walkHuman(sim, p, waypoints, dt = 0.05) {
  for (const wp of waypoints) {
    for (let step = 0; step < 240; step++) {
      const dx = wp.x - p.x, dz = wp.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.75) break;
      sim.time += dt;
      sim.applyMotion(p, { x: (dx / d) * 4.5, z: (dz / d) * 4.5 }, dt, 'run');
    }
    assert.ok(Math.hypot(wp.x - p.x, wp.z - p.z) < 0.9, `failed to reach waypoint (${wp.x}, ${wp.z}), stopped at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}, lvl=${p.level ?? 'street'})`);
  }
}

test('1. Human player smoothly crosses Fontessa 2nd bridge from A site (N->S and S->N) while deep water remains blocked', () => {
  const sim = makeFontessaSim(1);
  for (const a of sim.actors) a.hp = 0;
  const flaker = sim.actors[0];
  Object.assign(flaker, { hp: 100, humanControlled: true, x: -19.5, z: 11, level: undefined, crouch: false, jump: false, vx: 0, vz: 0 });
  flaker.groundY = flaker.jumpY = sim.map.terrain.groundHeight(flaker);

  // N -> S across the 2nd bridge from A site: down west canal stairs, along bank + east side stair, south over bridge deck.
  walkHuman(sim, flaker, [
    { x: -19.5, z: 4.8 },
    { x: -13, z: 4.8 },
    { x: -13, z: 3.5 },
    { x: -18.5, z: 3.5 },
    { x: -18.5, z: -5 },
  ]);
  assert.equal(flaker.level, undefined);
  assert.ok(flaker.z < -4);

  // S -> N return across the same crossing back toward A street level (clear of canalAccess maxZ=10.4).
  walkHuman(sim, flaker, [
    { x: -18.5, z: 3.5 },
    { x: -18.5, z: 4.8 },
    { x: -19.5, z: 4.8 },
    { x: -19.5, z: 12 },
  ]);
  assert.equal(flaker.level, undefined);
  assert.ok(flaker.z > 10.5);

  // Deep canal water away from bridges remains impassable.
  Object.assign(flaker, { x: -10, z: 4.5, level: 'canal', vx: 0, vz: 0 });
  flaker.groundY = flaker.jumpY = sim.map.terrain.groundHeight(flaker);
  for (let i = 0; i < 20; i++) {
    sim.time += 0.1;
    sim.applyMotion(flaker, { x: 0, z: -4.5 }, 0.1, 'run');
  }
  assert.ok(flaker.z > 2.8, `deep river water must block crossing south; ended at z=${flaker.z}`);
});

test('2. T carrier and escort never deadlock in T Spawn during an active rotate/redirect call', () => {
  const sim = makeFontessaSim(2);
  for (const a of sim.actors) Object.assign(a, { hp: 0, intel: emptyLiveIntel() });
  const carrier = sim.actors[5];
  const escort = sim.actors[6];
  const entry = sim.actors[7];
  const ct0 = sim.actors[0];
  Object.assign(carrier, { hp: 100, attacking: true, bomb: true, x: -1, z: -36, yaw: 0, role: 'support' });
  Object.assign(escort, { hp: 100, attacking: true, escortId: carrier.id, x: 2, z: -26, yaw: 0, role: 'trade' });
  Object.assign(entry, { hp: 100, attacking: true, x: 4, z: -18, yaw: 0, role: 'entry' });
  Object.assign(ct0, { hp: 100, attacking: false, x: 18, z: 22 });
  carrier.roundDuty = { duty: 'support', base: 'support', since: sim.time, reason: 'carrier' };
  escort.roundDuty = { duty: 'trade', base: 'trade', since: sim.time, reason: 'trade' };
  entry.roundDuty = { duty: 'entry', base: 'entry', since: sim.time, reason: 'entry' };

  sim.informationOrders.red = {
    mode: 'rotate', site: 'B', responders: [carrier.id, escort.id, entry.id],
    until: sim.time + 12, strength: 0.8, reason: 'Redirect toward B', issuedAt: sim.time, callerId: entry.id,
  };

  sim.decide(carrier, [carrier, escort, entry]);
  assert.ok(carrier.goal && carrier.goal.z > -20, `carrier must advance toward B instead of waiting in T spawn (goal.z=${carrier.goal?.z})`);
  assert.ok(!carrier.intent.includes('Hold B rally') || carrier.goal.z > -20);

  sim.decide(escort, [carrier, escort, entry]);
  assert.ok(escort.goal && escort.goal.z > carrier.z, `escort must screen ahead toward B instead of pulling backward (escort.goal.z=${escort.goal?.z}, carrier.z=${carrier.z})`);
});

test('3. CT calls allow time to travel and bots weigh their existing position after the call arrives', () => {
  const sim = makeFontessaSim(3);
  const allies = sim.actors.slice(0, 5);
  const enemies = sim.actors.slice(5);
  for (const a of allies) {
    Object.assign(a, { hp: 100, attacking: false, intel: emptyLiveIntel() });
    a.roundDuty = { duty: a.slot === 3 ? 'anchor' : a.slot === 2 ? 'anchor' : 'support', base: a.role, since: 5, reason: 'defend', home: a.slot >= 3 ? 'B' : 'A' };
  }
  const caller = allies[0];
  const rotator = allies[1];
  const soleB = allies[3];
  allies[4].hp = 0; // only soleB remains at B

  // Simulate 3 confirmed attackers on A to trigger CT rotate:A
  for (let i = 0; i < enemies.length; i++) {
    Object.assign(enemies[i], { hp: i < 3 ? 100 : 0, attacking: true, x: -24 + i, z: 10 + i });
    if (i < 3) {
      caller.intel.contacts.push({
        key: `enemy:${enemies[i].id}`, enemyId: enemies[i].id, observerId: caller.id, source: 'sight',
        x: -24 + i, z: 10 + i, observed: sim.time - 0.1, confidence: 0.95, uncertainty: 0.6,
      });
    }
  }
  caller.nextThink = 0;
  rotator.territoryTask = {
    zoneId: 'MID_CONTROL', role: 'forward', point: { x: 0, z: -2 }, watch: { x: 0, z: -12 },
    fallback: { x: 0, z: 18 }, until: sim.time + 15, creep: false, reason: 'Take mid control',
  };
  sim.territory.blue.assignments.set(rotator.id, rotator.territoryTask);

  const liveAllies = [allies[0], allies[1], allies[2], allies[3]];
  sim.callFromInformation(caller, liveAllies);
  const order = sim.informationOrders.blue;
  assert.ok(order.mode === 'rotate' || order.mode === 'reinforce', `expected rotate/reinforce order, got ${order.mode}`);
  assert.ok(order.until - sim.time >= 8, `CT ${order.mode} duration must scale >= 8s (got ${(order.until - sim.time).toFixed(2)}s)`);
  if (order.responders.includes(rotator.id)) {
    assert.equal(rotator.territoryTask?.role, 'forward', 'the call itself still leaves the current plan available to the bot');
  }

  // Advance past order.readyAt communication delay so the order is live-active, then verify soleB holds B coverage.
  sim.time += 1.0;
  soleB.territoryTask = {
    zoneId: 'B_FORWARD', role: 'forward', point: { x: 18, z: -10 }, watch: { x: 18, z: -18 },
    fallback: { x: 18, z: 14 }, until: sim.time + 15, creep: false, reason: 'Push B forward',
  };
  sim.decide(soleB);
  assert.equal(sim.map.intelArea(soleB.goal), 'B', 'the sole defender keeps a goal in the lane they cover');
  assert.ok(soleB.goal.z > soleB.territoryTask.point.z + 5, 'the forward route remains available while the defender covers B');
});

test('4. Mid-round T continue decays smoothly with elapsed round clock to prevent mid-round loitering', () => {
  const empty = () => ({ strength: 0, confirmed: 0, identified: 0, corroborated: false });
  const baseCtx = {
    attacking: true,
    planted: false,
    bombCarried: true,
    currentSite: 'B',
    alive: 5,
    enemies: 5,
    assessment: { A: empty(), B: empty(), Mid: empty() },
    sites: [
      { site: 'A', near: 0, supported: false, ready: 1, travelSeconds: 10, carrierSeconds: 10, splitReady: false, utility: 2, uncertainty: 0.7, delayed: false, defenders: 1, availableResponders: 1 },
      { site: 'B', near: 3, supported: true, ready: 3, travelSeconds: 4, carrierSeconds: 4, splitReady: false, utility: 4, uncertainty: 0.4, delayed: false, defenders: 1, availableResponders: 2 },
    ],
    midControlled: false,
    recentLosses: 0,
    activeDefuse: false,
    current: { id: 'continue:B', age: 6, active: true, participantsAvailable: true },
    identity: { aggression: 0.5, structure: 0.6, adaptation: 0.6, information: 0.5, patience: 0.5, economy: 0.7 },
  };
  const late = evaluateLiveTacticalOpportunities({ ...baseCtx, remaining: 38 });
  assert.notEqual(late.selected.kind, 'continue', 'mid-round urgency must push grouped T squad out of passive continue into an attack call');
});
