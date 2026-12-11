// Waves 2–3 (W2-3, W2-5/6 swap; owner, 2026-12-10): bots read a map-generated tactical profile, never authored
// go-here lists. Strict checks on the generated points; a source scan for authored reads; one seeded round.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { generatedTacticalProfile } from './fps/fpsLiveMapCandidates.ts';
import { livePlantSite } from './fps/fpsLivePlanning.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const MAPS = ['fontessa', 'spillway'];
const points = g => ['A', 'B'].flatMap(k => ['entries', 'staging', 'rally', 'holds', 'postPlant', 'retakeStaging', 'plantChoices'].flatMap(f => g[k][f].map(p => [`${k}.${f}`, p])))
  .concat([['mid.control', g.mid.control], ['mid.approach', g.mid.approach], ['mid.window.hold', g.mid.window.hold], ['mid.splits.A', g.mid.splits.A], ['mid.splits.B', g.mid.splits.B],
    ['mid.underpass.west', g.mid.underpass.west], ['mid.underpass.east', g.mid.underpass.east]]);

test('1. every generated point is walkable and reachable from both spawns; each site has holds, entries and plant spots (strict, both maps)', () => {
  for (const id of MAPS) {
    const rt = getLiveMapRuntime(id), g = generatedTacticalProfile(rt), { attackers, defenders } = rt.definition.spawns;
    for (const k of ['A', 'B']) for (const f of ['holds', 'entries', 'postPlant', 'retakeStaging', 'plantChoices']) assert.ok(g[k][f].length > 0, `${id} ${k}.${f} is empty`);
    for (const [name, p] of points(g)) {
      assert.ok(rt.walkable(rt.safePoint(p)), `${id} ${name} not walkable`);
      assert.ok(Number.isFinite(rt.pathLength(attackers, p)) && Number.isFinite(rt.pathLength(defenders, p)), `${id} ${name} unreachable`);
    }
    for (const k of ['A', 'B']) for (const c of g[k].plantChoices) assert.equal(livePlantSite(c, rt), k, `${id} plant spot outside ${k}`);
  }
});

test('2. the profile depends only on the map: identical in two fresh processes (strict)', () => {
  const script = `import { getLiveMapRuntime } from '${new URL('./fps/fpsLiveMapRegistry.ts', import.meta.url).pathname}';
import { generatedTacticalProfile } from '${new URL('./fps/fpsLiveMapCandidates.ts', import.meta.url).pathname}';
const g = generatedTacticalProfile(getLiveMapRuntime('fontessa'));
console.log(JSON.stringify({ A: g.A, B: g.B, mid: g.mid, anchor: g.anchorPoints, lurk: g.lurkPoints }));`;
  const run = () => execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8', maxBuffer: 1 << 24 });
  assert.equal(run(), run());
});

test('3. bot behaviour reads no authored go-here lists (source scan, both quote styles)', () => {
  const allowed = {
    'fpsLiveSimulation.ts': [/const underpass = this\.map\.definition\.tactical\.underpassRegion;/],
    'fpsLivePlanning.ts': [/runtime\.definition\.tactical\.chokes\.entries\(\)/],
    'fpsLiveTacticalMind.ts': [/map\.definition\.tactical\.chokes\.forEach/],
    'fpsSpatialAwareness.ts': [/definition\.tactical\.spawnDirection/],
    'fpsLivePositionDanger.ts': [/definition\.tactical\.intelClassify/],
    'fpsBroadcastPresentation.ts': [/definition\.tactical\.callouts/],
  };
  const files = ['fpsLiveSimulation.ts', 'fpsLiveBrain.ts', 'fpsLivePlanning.ts', 'fpsLiveTerritory.ts', 'fpsSmokePlanner.ts', 'fpsLiveAnticipation.ts', 'fpsLiveTacticalMind.ts', 'fpsSpatialAwareness.ts', 'fpsLivePositionDanger.ts', 'fpsLiveOpportunities.ts', 'fpsLiveSidePriorities.ts', 'fpsUtilityBrain.ts'];
  for (const f of files) {
    const lines = readFileSync(new URL(`./fps/${f}`, import.meta.url), 'utf8').split('\n');
    for (const line of lines) if (/definition\.tactical|definition\[['"]tactical['"]\]/.test(line))
      assert.ok((allowed[f] ?? []).some(r => r.test(line)), `${f}: authored read: ${line.trim().slice(0, 120)}`);
  }
});

test('4. a seeded round plays to its end on generated tactics (crash guard, both maps)', () => {
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  for (const mapId of MAPS) {
    const cards = Array.from({ length: 10 }, (_, i) => ({ id: `gt-${mapId}-${i}`, name: `Op ${i}`, stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
    const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
      teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
    const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 101, identity, { mapId });
    let wasLive = false, i = 0;
    for (; i < 20000 && !(wasLive && sim.phase !== 'live'); i++) { sim.step(); sim.drainAudioCues?.(); if (sim.phase === 'live') wasLive = true; }
    assert.ok(wasLive && sim.phase !== 'live', `${mapId}: the round never ended (${i} steps)`);
  }
});
