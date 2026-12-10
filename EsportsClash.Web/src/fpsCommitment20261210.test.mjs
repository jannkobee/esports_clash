// Wave 0B increment 3 (docs/fps-ai-audit-wave0a-progress-20261210.md, P18): commitments end for a recorded reason.
// Engine properties over seeds; the stall rule is checked on twin simulations that differ only in the stall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `cm-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}
const isAdvance = c => c?.phase === 'carrier-advance';

test('1. a committed carrier advance never ends inside decide() without a recorded reason', () => {
  let ended = 0, commitments = 0;
  const reasons = {};
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    const decide = sim.decide;
    sim.decide = function (p) {
      const before = isAdvance(p.tacticalChoice) ? p.tacticalChoice : undefined;
      const result = decide.call(this, p);
      if (sim.phase !== 'live') return result;
      if (!before && isAdvance(p.tacticalChoice)) commitments++;
      if (before && p.tacticalChoice !== before) {
        ended++;
        assert.ok(p.commitmentEnd?.kind === 'carrier-advance' && p.commitmentEnd.at === sim.time,
          `seed ${seed}: ${p.id}'s carrier advance ended at ${sim.time.toFixed(2)} s with no reason recorded (now ${p.tacticalChoice?.phase ?? 'none'})`);
        reasons[p.commitmentEnd.reason] = (reasons[p.commitmentEnd.reason] ?? 0) + 1;
      }
      return result;
    };
    for (let i = 0; i < 60000 && sim.round < 3; i++) { sim.step(); sim.drainAudioCues?.(); }
  }
  console.log(`carrier advance commitments ${commitments}, ended ${ended}: ${JSON.stringify(reasons)}`);
  assert.ok(commitments >= 5, `only ${commitments} carrier advances were committed; the test checked too little`);
});

/** Steps a seed until its carrier holds a committed advance with no enemy in view, then returns the sim. */
function simWithCommittedAdvance(seed) {
  const sim = makeSim(seed);
  for (let i = 0; i < 60000; i++) {
    sim.step(); sim.drainAudioCues?.();
    const c = sim.actors.find(a => a.bomb && a.hp > 0);
    if (sim.phase === 'live' && c && isAdvance(c.tacticalChoice) && !c.noticedEnemies.length && c.stuckFor < .5
      && Math.hypot(c.x - c.tacticalChoice.point.x, c.z - c.tacticalChoice.point.z) > 4) return sim;
  }
  return undefined;
}

test('2. a physical stall ends the carrier\'s advance with reason "stall"; without the stall the commitment holds', () => {
  let checked = 0;
  for (const seed of [101, 202, 303, 404]) {
    const arms = [simWithCommittedAdvance(seed), simWithCommittedAdvance(seed)];
    if (!arms[0]) continue;
    const [a, b] = arms.map(sim => sim.actors.find(x => x.bomb && x.hp > 0));
    for (const [sim, c] of [[arms[0], a], [arms[1], b]]) { sim.refreshEvidenceRevision(c); c.tacticalChoice.revision = c.evidenceRevision; }
    const heldBefore = b.tacticalChoice;
    a.stuckFor = 2;
    arms[0].decide(a); arms[1].decide(b);
    if (b.noticedEnemies.length) continue;
    checked++;
    assert.equal(a.commitmentEnd?.reason, 'stall', `seed ${seed}: a 2 s stall ended the advance with ${a.commitmentEnd?.reason ?? 'no reason'}`);
    assert.equal(b.tacticalChoice, heldBefore, `seed ${seed}: with nothing changed the advance was dropped (${b.commitmentEnd?.reason ?? 'no reason'})`);
  }
  assert.ok(checked >= 2, `only ${checked} seeds reached a committed advance`);
});
