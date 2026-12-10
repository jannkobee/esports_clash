// Wave 1 increment 3 (P10, docs/fps-ai-wave1-gapcheck-20261210.md §4): a T approach is a held commitment, not a timer,
// and approach and follow commitments end for a recorded reason.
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
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `ac-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}

test('1. the approach timer is gone and a held approach stays on the shortlist (source)', () => {
  const body = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/approachUntil/.test(body), 'approachUntil is still read or written');
  assert.match(body, /heldApproach&&heldApproach\.key===p\.tacticalChoice!\.key&&!plays\.some\(play=>play\.key===heldApproach\.key\)\)plays\.push\(heldApproach\)/);
});

test('2. every end of a T approach or follow commitment in live play records a reason (2 seeds, first round)', () => {
  const ends = { approach: {}, follow: {} };
  let silent = [];
  for (const seed of [101, 202]) {
    const sim = makeSim(seed);
    let round = sim.round, prev = new Map(), wasLive = false;
    for (let i = 0; i < 20000 && !(wasLive && sim.phase !== 'live'); i++) {
      const before = sim.time;
      sim.step(); sim.drainAudioCues?.();
      if (sim.phase !== 'live') { prev = new Map(); continue; }
      wasLive = true;
      for (const p of sim.actors.filter(a => a.attacking)) {
        const was = prev.get(p.id), approach = p.tacticalChoice?.phase === 'approach' ? p.tacticalChoice.key : undefined, follow = p.follow?.id;
        if (was && p.hp > 0) {
          const recorded = kind => p.commitmentEnd?.kind === kind && p.commitmentEnd.at > before - 1e-9;
          if (was.approach && approach !== was.approach) {
            if (recorded('approach')) ends.approach[p.commitmentEnd.reason] = (ends.approach[p.commitmentEnd.reason] ?? 0) + 1;
            else if (!(p.tacticalChoice && p.tacticalChoice.phase !== 'approach')) silent.push(`seed ${seed} t=${sim.time.toFixed(2)} ${p.id} approach ${was.approach}`);
          }
          if (was.follow && follow !== was.follow) {
            if (recorded('follow')) ends.follow[p.commitmentEnd.reason] = (ends.follow[p.commitmentEnd.reason] ?? 0) + 1;
            // commitmentEnd holds one entry: a second end in the same tick (an approach ended by a redirect) replaces it.
            else if (!(p.commitmentEnd && p.commitmentEnd.at > before - 1e-9)) silent.push(`seed ${seed} t=${sim.time.toFixed(2)} ${p.id} follow ${was.follow}`);
          }
        }
        prev.set(p.id, { approach, follow });
      }
    }
  }
  console.log('# commitment ends', JSON.stringify(ends));
  assert.ok(Object.values(ends.approach).reduce((a, b) => a + b, 0) > 0, 'no approach commitment ended in two seeds');
  assert.deepEqual(silent.slice(0, 8), [], `${silent.length} commitments ended without a reason`);
});
