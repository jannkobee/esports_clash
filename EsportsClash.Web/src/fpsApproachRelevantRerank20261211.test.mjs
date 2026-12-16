// P10 RC6 (audit §67): a held T approach is re-ranked only when something relevant to it changes (evidence near its
// point, a teammate heading there, a stall, its bounded age, or the route no longer offered), not when scores drift.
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
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `rr-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}

test('1. source: a held approach is kept unless a relevant end applies, and its end carries that reason', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.match(src, /if\(heldCandidate&&!approachEnd&&selected&&selected\.key!==heldCandidate\.key\)selected=heldCandidate;/);
  assert.match(src, /if\(held&&\(held\.key!==selected\.key\|\|approachEnd\)\)this\.endTacticalChoice\(p,approachEnd\?\?'outscored'\);/);
  assert.ok(!/if\(held&&held\.key!==selected\.key\)this\.endTacticalChoice\(p,'outscored'\);/.test(src), 'the unconditional outscored end is still there');
});

test('2. in play, no T approach is replaced by another approach for drifting scores (3 seeds, first round)', () => {
  const reasons = {};
  const drift = [];
  let approaches = 0;
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    let wasLive = false;
    const prev = new Map();
    for (let i = 0; i < 20000 && !(wasLive && sim.phase !== 'live'); i++) {
      const before = sim.time;
      sim.step(); sim.drainAudioCues?.();
      if (sim.phase !== 'live') continue;
      wasLive = true;
      for (const p of sim.actors.filter(a => a.attacking && a.hp > 0)) {
        const was = prev.get(p.id), now = p.tacticalChoice;
        if (now?.phase === 'approach' && now !== was) approaches++;
        if (was?.phase === 'approach' && now !== was) {
          const end = p.commitmentEnd;
          if (end && end.kind === 'approach' && end.at > before - 1e-9) {
            reasons[end.reason] = (reasons[end.reason] ?? 0) + 1;
            if (end.reason === 'outscored' && (!now || now.phase === 'approach'))
              drift.push(`seed ${seed} t=${sim.time.toFixed(2)} ${p.id} ${was.key} -> ${now?.key ?? 'none'}`);
          }
        }
        prev.set(p.id, now);
      }
    }
  }
  console.log('approach commitments', approaches, 'ends by reason', reasons);
  assert.deepEqual(drift, [], `approaches replaced by drifting scores:\n${drift.slice(0, 8).join('\n')}`);
  assert.ok(approaches >= 6, `too few approach commitments to test (${approaches})`);
  assert.ok((reasons.arrived ?? 0) + (reasons.evidence ?? 0) + (reasons.order ?? 0) > 0, `no approach ended for a reason that should occur (${JSON.stringify(reasons)})`);
});

test('3. a teammate who has told the team they are going near the held point reopens it; one going elsewhere does not (twins)', () => {
  let checked = 0;
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    for (let i = 0; i < 20000 && !(sim.phase === 'live' && sim.liveElapsed >= 8); i++) { sim.step(); sim.drainAudioCues?.(); }
    const ts = sim.actors.filter(a => a.attacking && a.hp > 0);
    const p = ts[0], mate = ts[1];
    const point = { x: p.x + 10, z: p.z, level: p.level };
    mate.intentLog = [];
    const held = sim.relevantChoice(p, { key: 'test:approach', phase: 'approach', until: sim.time + 20, point }, [point]);
    p.tacticalChoice = held;
    assert.equal(sim.commitmentInvalidated(p, held), false, `seed ${seed}: a fresh approach was already invalidated`);
    mate.intentLog = [{ point: { x: point.x + 40, z: point.z + 40 }, heardAt: sim.time }];
    assert.equal(sim.commitmentInvalidated(p, held), false, `seed ${seed}: a teammate going elsewhere reopened the approach`);
    mate.intentLog = [{ point: { x: point.x + 2, z: point.z + 1 }, heardAt: sim.time + 5 }];
    assert.equal(sim.commitmentInvalidated(p, held), false, `seed ${seed}: a call not yet heard reopened the approach`);
    mate.intentLog = [{ point: { x: point.x + 2, z: point.z + 1 }, heardAt: sim.time }];
    assert.equal(sim.commitmentInvalidated(p, held), true, `seed ${seed}: a teammate heading to the same point left the approach held`);
    checked++;
  }
  assert.equal(checked, 3);
});
