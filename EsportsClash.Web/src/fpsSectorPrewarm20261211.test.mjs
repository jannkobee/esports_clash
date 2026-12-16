// Wave 2 remainder (P4 budget, audit §60): the site nodes' sector exposure is surveyed during freeze time, and a
// prewarmed cache gives the same danger as an on-demand one (checked in fresh child processes, the AGENTS cache rule).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { prepareLiveSectorExposure, liveSectorCacheSize } from './fps/fpsLivePositionDanger.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `sp-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}

test('1. the sector survey of both sites is complete before the first round goes live', () => {
  const sim = makeSim(101);
  for (let i = 0; i < 20000 && sim.phase !== 'live'; i++) { sim.step(); sim.drainAudioCues?.(); }
  assert.equal(sim.phase, 'live');
  assert.ok(sim.sectorsReady, 'the freeze ended before the sector survey finished');
  const origin = sim.map.definition.spawns.attackers;
  assert.equal(prepareLiveSectorExposure(sim.map, origin, 0), true);
  console.log(`sector cache entries after freeze: ${liveSectorCacheSize(sim.map)}`);
  assert.ok(liveSectorCacheSize(sim.map) > 0, 'the survey cached nothing');
});

const probe = prewarm => `
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { livePositionDangerWeighted, prepareLiveSectorExposure } from './fps/fpsLivePositionDanger.ts';
const m = getLiveMapRuntime('fontessa');
${prewarm ? 'while (!prepareLiveSectorExposure(m, m.definition.spawns.attackers, 50));' : ''}
const w = [1, .25, .6, .25, .9, .25, .4, .25, .25, .8, .25, .3];
const site = m.navNodes.filter(n => ['A', 'B'].includes(m.definition.tactical.intelClassify(n)));
const out = [];
for (let i = 0; i < site.length; i += 17) { const d = livePositionDangerWeighted(m, site[i], w); out.push([d.danger, d.exposure, d.angles, d.coverStep].map(String).join(':')); }
console.log(JSON.stringify(out));`;
const run = code => {
  const r = spawnSync(process.execPath, ['--experimental-strip-types', '--input-type=module', '-e', code],
    { cwd: fileURLToPath(new URL('.', import.meta.url)), encoding: 'utf8', timeout: 240000 });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
};

test('2. prewarming changes no danger value (fresh processes, same probe points)', () => {
  const cold = run(probe(false)), warm = run(probe(true));
  assert.ok(cold.length >= 20, `only ${cold.length} probe points`);
  assert.deepEqual(warm, cold);
});
