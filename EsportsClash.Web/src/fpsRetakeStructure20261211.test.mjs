// Wave 3 (P8.2 steps 3–4; owner, 2026-12-10): a retake is one team decision. The caller scores structures over
// the site's generated corridors; members stage on their assigned corridor point, never on authored staging.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { discoverSiteCorridors } from './fps/fpsLivePlanning.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `rs-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
}
/** A planted site with three defenders at the given nav nodes; `trueFuse` is the engine clock, the caller perceives 30 s. */
function plantedRetake(seed, site, nodeIdx, trueFuse = 30, perceived = 30, saveCalling, defuserId, weapon = 'usp_s') {
  const sim = makeSim(seed);
  if (saveCalling !== undefined) { const tv = sim.tVal.bind(sim); sim.tVal = (p, k) => k === 'saveCalling' ? saveCalling : tv(p, k); }
  Object.assign(sim, { phase: 'live', time: 60, roundLiveAt: 10, liveElapsed: 50, remaining: 0 });
  sim.pendingBuys.clear();
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity });
  const s = sim.map.definition.sites[site];
  sim.bomb = { status: 'planted', x: s.x, z: s.z, level: s.level, remaining: trueFuse, site };
  const cts = sim.actors.filter(a => !a.attacking).slice(0, 3);
  cts.forEach((a, i) => { const n = sim.map.navNodes[nodeIdx[i]]; Object.assign(a, { hp: 100, x: n.x, z: n.z, level: n.level,
    bombClockEstimate: { estimatedRemaining: perceived, updatedAt: sim.time, uncertaintyStd: 2, heardUrgentBeep: false, heardFinalBeep: false, sawBomb: false } }); });
  Object.assign(cts[0], { weapon, equipped: weapon });
  sim.round = 9;
  const t = sim.actors.find(a => a.attacking); Object.assign(t, { hp: 100, x: s.x + 2, z: s.z + 2, level: s.level });
  for (const a of sim.actors.filter(a => a.attacking && a !== t)) {
    if (saveCalling !== undefined) a.hp = 100;
    else sim.confirmedDeaths.add(a.id);
  }
  return { sim, cts, plan: sim.planRetakeStructure(cts[0], cts, site, 10, defuserId?.(cts)) };
}
const nodeSets = sim => { const n = sim.map.navNodes.length; return [[1, 1, 1], [3, n >> 1, n - 4], [n >> 2, (3 * n) >> 2, n >> 3], [7, 11, 13], [n - 9, n - 21, n >> 1]]; };

test('1. plans use only generated corridor points and assign every member (invariant, 3 seeds x 2 sites x 5 placements)', () => {
  let plans = 0;
  for (const seed of [101, 202, 303]) for (const site of ['A', 'B']) for (const nodes of nodeSets(makeSim(seed))) {
    const { sim, cts, plan } = plantedRetake(seed, site, nodes);
    if (!plan) continue;
    plans++;
    const corridors = discoverSiteCorridors(sim.map, site).map(c => c.point);
    for (const pt of plan.points) assert.ok(corridors.some(c => Math.hypot(c.x - pt.x, c.z - pt.z) < .01), `seed ${seed} ${site}: a stage point is not a generated corridor`);
    for (const a of cts) assert.ok(plan.saving?.includes(a.id) !== (plan.assign[a.id] >= 0 && plan.assign[a.id] < plan.points.length), `seed ${seed} ${site}: ${a.id} must either retake on a point or save`);
    assert.equal(plan.points.length, plan.kind === 'two-way' ? 2 : 1);
  }
  assert.ok(plans >= 20, `too few plans (${plans})`);
});

test('2. no built-in multi-vector bias: players standing together always retake through one corridor (3 seeds x 2 sites)', () => {
  for (const seed of [101, 202, 303]) for (const site of ['A', 'B']) {
    const { plan } = plantedRetake(seed, site, [5, 5, 5]);
    if (plan) assert.equal(plan.kind, 'concentrated', `seed ${seed} ${site}: a stacked team split`);
  }
});

test('3. twins that differ only in the true fuse make the same structure (lawfulness, 3 seeds x 2 sites x 5 placements)', () => {
  for (const seed of [101, 202, 303]) for (const site of ['A', 'B']) for (const nodes of nodeSets(makeSim(seed))) {
    const a = plantedRetake(seed, site, nodes, 34).plan, b = plantedRetake(seed, site, nodes, 14).plan;
    assert.deepEqual(a && { ...a, at: 0 }, b && { ...b, at: 0 }, `seed ${seed} ${site}: the true fuse leaked into the structure`);
  }
});

test('4. retake staging reads the structure, not authored staging or fixed radii (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const update = src.match(/private updateRetake\(\):void\s*\{[\s\S]*?\n  }/);
  assert.ok(update, 'could not locate updateRetake');
  assert.doesNotMatch(update[0], /<=28\)|<=32\)/, 'updateRetake still stages by fixed radii');
  const decideRetake = src.match(/const stagePt=wait\?[\s\S]*?IGL retake staging — group up/)[0];
  assert.ok(!/retakeStaging/.test(decideRetake), 'retake staging still reads authored points');
  assert.match(decideRetake, /retakeStagePoint\(p,/);
});

test('5. a split (some save) is rare, rises with the caller\'s save calling and a tight clock, and never drops the defuser (direction, 3 seeds x 2 sites x 5 placements)', () => {
  const splits = (perceived, saveCalling, weapon) => {
    let n = 0, total = 0;
    for (const seed of [101, 202, 303]) for (const site of ['A', 'B']) for (const nodes of nodeSets(makeSim(seed))) {
      const { cts, plan } = plantedRetake(seed, site, nodes, perceived, perceived, saveCalling, cts => cts[1].id, weapon);
      if (!plan) continue;
      total++;
      if (plan.saving?.length) { n++; assert.ok(!plan.saving.includes(cts[1].id), 'the designated defuser was told to save'); }
    }
    return { n, total };
  };
  const neutral = splits(30, .5, 'sniper'), keen = splits(30, .95, 'sniper');
  const shy = splits(30, .05, 'sniper'), tight = splits(13, .5, 'sniper'), cheap = splits(13, .5, 'usp_s');
  assert.ok(neutral.n * 2 < neutral.total, `splits are not rare: ${neutral.n}/${neutral.total}`);
  assert.ok(keen.n >= neutral.n && neutral.n >= shy.n, `save calling did not raise splits: ${shy.n}, ${neutral.n}, ${keen.n}`);
  assert.ok(tight.n >= neutral.n, `a tight clock lowered splits: ${tight.n} vs ${neutral.n}`);
  assert.ok(tight.n > cheap.n, 'expensive gear makes a split more attractive than saving a pistol');
  assert.ok(keen.n + tight.n > 0, 'no split ever chosen');
});
