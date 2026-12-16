// P18 / P10 (docs/fps-ai-audit-wave0a-progress-20261210.md §58): a held choice ends only on evidence relevant to it.
// Twin simulations differ only in where a fresh sighting lands: far from every anchor of the held choice, or at it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { rememberLiveIntel } from './fps/fpsLiveIntel.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `cr-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const RELEVANT = new Set(['carrier-advance', 'defense', 'approach']);

/** A fresh, certain sighting of a made-up enemy at `point`, as if a teammate had just called it. */
function sight(sim, p, point, tag) {
  rememberLiveIntel(p.intel, { x: point.x, z: point.z, level: point.level, key: `test:${tag}`, enemyId: `ghost-${tag}`, observerId: p.id,
    source: 'sight', observed: sim.time, confidence: 1, uncertainty: 1 }, sim.time);
}
/** The map point farthest from every anchor: spawns and sites. */
function farFrom(sim, anchors) {
  const d = sim.map.definition;
  const options = [d.spawns.attackers, d.spawns.defenders, d.sites.A, d.sites.B];
  return options.map(o => ({ o, gap: Math.min(...anchors.map(a => dist(a, o))) })).sort((a, b) => b.gap - a.gap)[0];
}
/** Steps a seed until `pick` finds an actor holding a choice of `phase` with no enemy in view, outside a fight. */
function simWithHeld(seed, phase, pick) {
  const sim = makeSim(seed);
  for (let i = 0; i < 60000 && sim.round < 3; i++) {
    sim.step(); sim.drainAudioCues?.();
    if (sim.phase !== 'live') continue;
    const p = sim.actors.find(a => a.hp > 0 && pick(a) && a.tacticalChoice?.phase === phase && a.tacticalChoice.anchors && sim.time > a.tacticalChoice.at
      && !a.noticedEnemies.length && !a.target && a.stuckFor < .5 && sim.time - a.damageAt > 2
      && a.tacticalChoice.point && dist(a, a.tacticalChoice.point) > 4);
    if (p) return { sim, id: p.id };
  }
  return undefined;
}

test('1. every held carrier advance, defender hold and T approach is stamped with its anchors and relevance', () => {
  const counts = {};
  for (const seed of [101, 202]) {
    const sim = makeSim(seed);
    const decide = sim.decide;
    sim.decide = function (p) {
      const result = decide.call(this, p);
      const c = p.tacticalChoice;
      if (sim.phase === 'live' && c && RELEVANT.has(c.phase) && c.at === sim.time) {
        counts[c.phase] = (counts[c.phase] ?? 0) + 1;
        assert.ok(Array.isArray(c.anchors) && c.anchors.length && typeof c.relevance === 'string',
          `seed ${seed}: ${p.id}'s new ${c.phase} choice ${c.key} carries no anchors or relevance`);
      }
      return result;
    };
    for (let i = 0; i < 60000 && sim.round < 2; i++) { sim.step(); sim.drainAudioCues?.(); }
  }
  console.log(`stamped choices: ${JSON.stringify(counts)}`);
  for (const phase of RELEVANT) assert.ok((counts[phase] ?? 0) >= 3, `only ${counts[phase] ?? 0} ${phase} choices were made; the test checked too little`);
});

for (const [phase, pick, label] of [
  ['defense', a => !a.attacking, 'a defender\'s hold'],
  ['carrier-advance', a => a.bomb, 'the carrier\'s advance'],
  ['approach', a => a.attacking, 'a T approach'],
]) {
  test(`2. ${label} survives a fresh sighting far from it (and a bumped revision) and ends on one at its point`, () => {
    let checked = 0;
    for (const seed of [101, 202, 303, 404]) {
      const arms = [simWithHeld(seed, phase, pick), simWithHeld(seed, phase, pick)];
      if (!arms[0] || !arms[1]) continue;
      const [far, near] = arms.map(({ sim, id }) => ({ sim, p: sim.actors.find(a => a.id === id) }));
      const choice = far.p.tacticalChoice;
      if (far.sim.commitmentInvalidated(far.p, choice)) continue; // evidence already arrived before the twin was found
      const away = farFrom(far.sim, choice.anchors);
      if (away.gap < 30) continue;
      // The far twin's evidence revision moves too: under the old rule any change reopened the choice.
      sight(far.sim, far.p, away.o, 'far'); far.p.evidenceRevision = (far.p.evidenceRevision ?? 0) + 1;
      sight(near.sim, near.p, near.p.tacticalChoice.point, 'near');
      assert.equal(far.sim.commitmentInvalidated(far.p, far.p.tacticalChoice), false,
        `seed ${seed}: ${label} was invalidated by a sighting ${away.gap.toFixed(0)} m from every anchor`);
      assert.equal(near.sim.commitmentInvalidated(near.p, near.p.tacticalChoice), true,
        `seed ${seed}: ${label} ignored a fresh sighting at its own point`);
      checked++;
    }
    assert.ok(checked >= 2, `only ${checked} seeds reached ${label} with a far point to test`);
  });
}

test('3. a teammate\'s death is relevant to a defender\'s hold; a far sighting alone is not', () => {
  let checked = 0;
  for (const seed of [101, 202, 303, 404]) {
    const held = simWithHeld(seed, 'defense', a => !a.attacking);
    if (!held) continue;
    const p = held.sim.actors.find(a => a.id === held.id);
    const mate = held.sim.actors.find(a => a.team === p.team && a !== p && a.hp > 0);
    if (!mate) continue;
    if (held.sim.commitmentInvalidated(p, p.tacticalChoice)) continue; // evidence already arrived before the hold was found
    mate.hp = 0;
    assert.equal(held.sim.commitmentInvalidated(p, p.tacticalChoice), true, `seed ${seed}: a teammate's death left the hold's evidence unchanged`);
    checked++;
  }
  assert.ok(checked >= 2, `only ${checked} seeds reached a held defender`);
});
