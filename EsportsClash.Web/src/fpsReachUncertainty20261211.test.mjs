// Wave 2 remainder (P11 step 2, P8.1 step 4, audit §61): map-control uncertainty grows sooner where a believed enemy
// could re-enter, never later than the fixed prior, and is kept per floor off the street. Lawful: the viewer's beliefs only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { rememberLiveIntel } from './fps/fpsLiveIntel.ts';
import { createLiveInfluenceGrid, influenceCellIndex, sampleInfluenceUncertainty } from './fps/fpsLiveInfluenceMap.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `ru-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}
/** A sim 15 s into round 1's live phase, so the round-start clear is past the 8 s prior. */
function liveSim(seed) {
  const sim = makeSim(seed);
  for (let i = 0; i < 20000 && !(sim.phase === 'live' && sim.liveElapsed > 15); i++) { sim.step(); sim.drainAudioCues?.(); }
  return sim;
}

test('1. the grace shortens with reach, never lengthens, and the fixed ramp remains without a context (strict)', () => {
  const grid = createLiveInfluenceGrid(0), point = { x: 2, z: 2 };
  assert.equal(sampleInfluenceUncertainty(grid, point, 5), 0, 'the fixed ramp was not 0 inside its 8 s grace');
  assert.ok(sampleInfluenceUncertainty(grid, point, 5, { reach: 2 }) > 0, 'an enemy 2 s away left the cell certain for 5 s');
  assert.equal(sampleInfluenceUncertainty(grid, point, 5, { reach: 30 }), 0, 'a far enemy changed the grace inside the prior');
  assert.equal(sampleInfluenceUncertainty(grid, point, 10, { reach: 30 }), sampleInfluenceUncertainty(grid, point, 10),
    'a far enemy lengthened the grace past the 8 s prior');
  assert.ok(sampleInfluenceUncertainty(grid, point, 1.5, { reach: 0 }) === 0, 'the grace fell under its 2 s floor');
});

test('2. a street clear leaves the upper floor above it uncertain; each floor reads its own clear time', () => {
  const sim = liveSim(101), p = sim.actors.find(a => !a.attacking && a.hp > 0);
  const grid = sim.influenceGrid(p.team), street = { x: 4, z: 6, level: 'street' }, upper = { x: 4, z: 6, level: 'upper' };
  p.intel.contacts = [];
  grid.lastClearedAt[influenceCellIndex(grid, street)] = sim.time;
  sim.tacticalClears[p.team].delete('upper');
  const at = sim.uncertaintySampler(p);
  assert.equal(at(street), 0, 'the street cell just cleared is uncertain');
  assert.ok(at(upper) > 0, 'the street look cleared the floor above it');
  const upperClears = new Float32Array(grid.lastClearedAt.length);
  upperClears[influenceCellIndex(grid, upper)] = sim.time;
  sim.tacticalClears[p.team].set('upper', upperClears);
  assert.equal(sim.uncertaintySampler(p)(upper), 0, 'a look from the upper floor did not clear it');
});

test('3. a believed enemy near a cleared point makes it uncertain sooner; hidden enemy positions change nothing', () => {
  const [a, b] = [liveSim(202), liveSim(202)];
  const [pa, pb] = [a, b].map(sim => sim.actors.find(x => !x.attacking && x.hp > 0));
  const point = { x: pa.x + 6, z: pa.z, level: pa.level };
  for (const [sim, p] of [[a, pa], [b, pb]]) {
    const grid = sim.influenceGrid(p.team);
    grid.lastClearedAt[influenceCellIndex(grid, point)] = sim.time - 4;
    p.intel.contacts = [];
  }
  // Twin b's hidden enemies stand at the point; nothing the viewer knows differs.
  for (const e of b.actors.filter(x => x.team !== pb.team)) Object.assign(e, { x: point.x, z: point.z });
  assert.equal(b.uncertaintySampler(pb)(point), a.uncertaintySampler(pa)(point), 'unseen enemies changed the uncertainty');
  assert.equal(a.uncertaintySampler(pa)(point), 0, 'with no belief the 4 s-old clear was already uncertain');
  rememberLiveIntel(pa.intel, { x: point.x + 3, z: point.z, key: 'test:near', enemyId: 'ghost', observerId: pa.id, source: 'sight',
    observed: a.time, confidence: 1, uncertainty: 1 }, a.time);
  assert.ok(a.uncertaintySampler(pa)(point) > 0, 'a believed enemy 3 m away left a 4 s-old clear certain');
});
