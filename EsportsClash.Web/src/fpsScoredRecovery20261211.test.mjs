// Wave 3 (P12 step 4): weapon recovery is a scored option over every dropped weapon the player can see. No 5.5 m,
// 7.5–12.5 m or post-plant gates; route, weighted danger, fire, tempo and the clock are costs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `sr-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
}
/** A lone defender with a pistol and a visible AWP `d` metres along a clear line; one attacker alive far away. */
function scavenges(seed, d, heading) {
  const sim = makeSim(seed);
  Object.assign(sim, { phase: 'live', time: 40, roundLiveAt: 10, liveElapsed: 30, remaining: 85 });
  sim.pendingBuys.clear();
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity });
  const p = sim.actors.find(a => !a.attacking), enemy = sim.actors.find(a => a.attacking);
  const spawn = sim.map.definition.spawns.defenders;
  Object.assign(p, { hp: 100, x: spawn.x, z: spawn.z, level: spawn.level, weapon: 'usp_s', equipped: 'usp_s', ammo: 12, reserve: 24,
    contact: undefined, retreatUntil: 0, utilityPreparation: undefined, smokeLineupGoal: undefined, holsteredPrimary: undefined });
  const far = sim.map.definition.spawns.attackers;
  Object.assign(enemy, { hp: 100, x: far.x, z: far.z, level: far.level });
  const spot = { x: p.x + Math.sin(heading) * d, z: p.z + Math.cos(heading) * d, level: p.level };
  if (!sim.map.sightline(p, spot) || !Number.isFinite(sim.map.pathLength(p, spot))) return undefined;
  sim.droppedWeapons = [{ id: 1, weapon: 'sniper', ammo: 5, reserve: 20, ...spot, at: 0 }];
  sim.decide(p);
  return /Scavenge dropped/.test(p.intent ?? '');
}

test('1. a visible AWP is recovered less often the further away it is, and sometimes beyond the old 12.5 m gate (direction, 3 seeds x 8 headings)', () => {
  const distances = [3, 6, 9, 12, 15, 18, 24, 32];
  const counts = distances.map(() => 0), tried = distances.map(() => 0);
  for (const seed of [101, 202, 303]) for (let h = 0; h < 8; h++) {
    const row = distances.map(d => scavenges(seed, d, h * Math.PI / 4));
    if (row.some(r => r === undefined)) continue;
    row.forEach((r, i) => { tried[i]++; counts[i] += r ? 1 : 0; });
  }
  assert.ok(tried[0] >= 3, `too few clear lines to test (${tried[0]})`);
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i] <= counts[i - 1], `recovery rose with distance: ${counts} of ${tried}`);
  assert.ok(counts[0] > 0, `never recovered even at 3 m: ${counts}`);
  assert.ok(counts.slice(distances.indexOf(15)).some(c => c > 0), `never recovered beyond 12.5 m: ${counts}`);
});

test('2. no distance or post-plant gate remains in recovery (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/executing \? 5\.5 : 7\.5 \+ this\.tVal\(p, "weaponScavenge"\) \* 5/.test(src), 'the 5.5 / 7.5–12.5 m gate is still present');
  assert.ok(!/canScavengePlanted/.test(src), 'the post-plant gate is still present');
  assert.match(src, /const recoveryValue = /);
});
