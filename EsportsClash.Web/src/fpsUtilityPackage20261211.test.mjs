// Wave 3 (P9 steps 2–3 in part): call utility plans use map-generated targets, never plan what nobody carries,
// do not stack a burn or HE on a planned smoke, and the execute's burn count is a marginal value, not a gate.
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
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `up-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
}
const KINDS = ['smoke', 'flash', 'incendiary', 'he'];
const MODES = ['execute', 'probe', 'rotate', 'reinforce', 'hold'];

test('1. no plan item of a kind nobody carries, in any mode or side (invariant, 3 seeds x 2 sites x 16 inventories)', () => {
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 10, liveElapsed: 20, remaining: 95 });
    for (const team of ['blue', 'red']) {
      const squad = sim.actors.filter(a => a.team === team);
      for (let mask = 0; mask < 16; mask++) {
        for (const a of squad) KINDS.forEach((k, i) => { a[k] = mask & (1 << i) ? 1 : 0; });
        for (const site of ['A', 'B']) for (const mode of MODES) {
          const { utilityPlan } = sim.buildCallUtilityPlan(team, mode, site, squad);
          for (const item of utilityPlan) assert.ok(squad.some(a => a[item.kind] > 0),
            `seed ${seed} ${team} ${mode} ${site} mask ${mask}: planned a ${item.kind} nobody carries`);
        }
      }
    }
  }
});

test('2. a burn or HE is never planned on a hold a planned smoke already covers (invariant, 3 seeds x 2 sites)', () => {
  let burns = 0;
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 10, liveElapsed: 20, remaining: 95 });
    const team = sim.attackTeam, squad = sim.actors.filter(a => a.team === team);
    for (const a of squad) Object.assign(a, { smoke: 1, flash: 2, incendiary: 1, he: 1 });
    for (const site of ['A', 'B']) {
      const { utilityPlan } = sim.buildCallUtilityPlan(team, 'execute', site, squad);
      const smokes = utilityPlan.filter(u => u.kind === 'smoke');
      burns += utilityPlan.filter(u => u.kind === 'incendiary').length;
      for (const u of utilityPlan.filter(u => u.kind === 'incendiary' || u.kind === 'he'))
        assert.ok(smokes.every(sm => Math.hypot(sm.target.x - u.target.x, sm.target.z - u.target.z) >= 4.5),
          `seed ${seed} ${site}: ${u.kind} planned inside a planned smoke`);
    }
  }
  assert.ok(burns > 0, 'no burn was ever planned, so the check proved nothing');
});

test('3. plans and the execute burn read generated targets, and no burn-count gate remains (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const planBody = src.match(/private buildCallUtilityPlan\([\s\S]*?\n  }\n/)[0];
  assert.ok(!/tactical\.(holds|entries|flash)/.test(planBody), 'the call plan still reads authored holds, entries or flash points');
  assert.match(planBody, /generatedSitePoints/);
  assert.ok(!/maxBurns/.test(src), 'the burn count gate is still present');
  const burnBlock = src.match(/const plannedBurns=[\s\S]*?order\.mollySent=true;/)[0];
  assert.ok(!/positions\.(holds|entries)/.test(burnBlock), 'the execute burn and HE still read authored points');
});
