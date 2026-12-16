// P18 (audit §65): a CT territory task ends only through `endTerritoryTask()`, which records why (arrived, overdue,
// evidence, order) in `territoryEnd`, kept apart from `commitmentEnd` so a held choice ending in the same think cannot hide it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `te-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}

test('1. source: only the helper and the round reset clear a territory task', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const clears = [...src.matchAll(/territoryTask\s*=\s*undefined/g)].map(m => src.lastIndexOf('\n', m.index));
  const helper = src.indexOf('private endTerritoryTask(');
  assert.ok(helper > 0, 'endTerritoryTask() is missing');
  const helperBody = src.slice(helper, src.indexOf('\n  }', helper));
  assert.match(helperBody, /p\.territoryEnd=\{role:task\.role,zoneId:task\.zoneId,reason,at:this\.time\}/);
  const outside = clears.filter(lineStart => !(lineStart > helper && lineStart < helper + helperBody.length)
    && !src.slice(lineStart, src.indexOf('\n', lineStart + 1)).includes('p.lastExposedAt=-100'));
  assert.equal(outside.length, 0, `${outside.length} territory-task clear(s) bypass endTerritoryTask()`);
});

test('2. every end of a living CT\'s territory task in play records a reason (3 seeds, two rounds each)', () => {
  const reasons = {};
  const silent = [];
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    const startRound = sim.round;
    let round = sim.round, prev = new Map();
    for (let i = 0; i < 40000 && sim.round < startRound + 2 && sim.phase !== 'ended'; i++) {
      const before = sim.time;
      sim.step(); sim.drainAudioCues?.();
      if (sim.round !== round) { round = sim.round; prev = new Map(); continue; }
      for (const p of sim.actors.filter(a => !a.attacking)) {
        const was = prev.get(p.id);
        if (was && p.hp > 0 && p.territoryTask !== was) {
          const end = p.territoryEnd;
          if (end && end.at > before - 1e-9 && end.role === was.role && end.zoneId === was.zoneId) reasons[end.reason] = (reasons[end.reason] ?? 0) + 1;
          else silent.push(`seed ${seed} round ${round} t=${sim.time.toFixed(2)} ${p.id} ${was.role}@${was.zoneId}`);
        }
        prev.set(p.id, p.territoryTask);
      }
    }
  }
  assert.deepEqual(silent, [], `territory tasks ended without a recorded reason:\n${silent.slice(0, 8).join('\n')}`);
  const total = Object.values(reasons).reduce((a, b) => a + b, 0);
  assert.ok(total >= 3, `too few territory-task ends to test (${JSON.stringify(reasons)})`);
  console.log('territory-task ends by reason', reasons);
});
