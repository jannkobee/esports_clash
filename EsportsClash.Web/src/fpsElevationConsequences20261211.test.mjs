// Wave 2 remainder (P8.1 steps 3 and 5, audit §63): height is priced by its consequences — vertical aim and grenade
// reach — the same way for perches, the ground and upper floors, with the level checked before its height is read.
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
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `ec-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}
const sim = makeSim(101);
for (let i = 0; i < 20000 && sim.phase !== 'live'; i++) { sim.step(); sim.drainAudioCues?.(); }
const p = sim.actors.find(a => !a.attacking && a.hp > 0);
const site = sim.map.definition.sites.A;
const watch = { x: site.x + 12, z: site.z, level: site.level };
const floor = sim.floorAt(watch);

test('1. an upper-floor height is read only where the terrain allows that level (strict)', () => {
  const blocked = sim.map.navNodes.map(n => ({ x: n.x, z: n.z, level: 'upper' })).find(q => !sim.map.terrain.levelAllowed(q));
  assert.ok(blocked, 'no point without an upper floor was found');
  assert.equal(sim.floorAt(blocked), sim.map.terrain.groundHeight({ x: blocked.x, z: blocked.z, level: 'street' }));
});

test('2. height costs nothing for itself: no pitch, no cost; the cost grows with the pitch, not the floor', () => {
  // A stand whose eye is level with the watched head has no vertical aim cost, at any absolute height.
  assert.equal(sim.elevationCost(p, site, watch, floor - .05), 0);
  const costs = [0, 1, 2, 3].map(h => sim.elevationCost(p, site, watch, floor + h));
  for (let i = 1; i < costs.length; i++) assert.ok(costs[i] >= costs[i - 1], `cost fell as the pitch grew: ${costs.join(', ')}`);
  assert.ok(costs[3] > 0, 'a 3 m height difference over 12 m cost nothing');
  // The same height looking down from far away (small pitch) costs less than from close up.
  const far = { x: site.x + 30, z: site.z, level: site.level };
  assert.ok(sim.elevationCost(p, site, far, sim.floorAt(far) + 3) < costs[3], 'a distant watch cost as much as a close one');
});

test('3. a less precise player pays more for the same pitch', () => {
  const skill = sim.skill;
  sim.skill = function (a, key, fallback) { return key === 'precision' ? .9 : skill.call(this, a, key, fallback); };
  const sharp = sim.elevationCost(p, site, watch, floor + 3);
  sim.skill = function (a, key, fallback) { return key === 'precision' ? .2 : skill.call(this, a, key, fallback); };
  const loose = sim.elevationCost(p, site, watch, floor + 3);
  sim.skill = skill;
  assert.ok(loose > sharp, `precision .2 cost ${loose}, precision .9 cost ${sharp}`);
});

test('4. a threat pocket with a grenade line to the body adds a utility cost; no pocket, none', () => {
  const belief = sim.tacticalBeliefFor;
  const spot = sim.map.navNodes.find(n => Math.hypot(n.x - site.x, n.z - site.z) < 6) ?? site;
  const pocket = sim.map.navNodes.find(n => {
    const d = Math.hypot(n.x - spot.x, n.z - spot.z);
    return d > 8 && d < 20 && sim.map.grenadeSightline({ ...n, y: sim.floorAt(n) + 1.5 }, { ...spot, y: sim.floorAt(spot) + 1 });
  });
  assert.ok(pocket, 'no pocket with a grenade line was found');
  sim.tacticalBeliefFor = () => ({ pockets: [] });
  const none = sim.elevationCost(p, spot, watch, undefined, true);
  sim.tacticalBeliefFor = () => ({ pockets: [{ point: pocket, likelihood: 1 }] });
  const reached = sim.elevationCost(p, spot, watch, undefined, true);
  sim.tacticalBeliefFor = belief;
  assert.ok(reached > none, `a reaching pocket cost ${reached} against ${none}`);
});

test('5. source: perches, their ground alternative and the CT selector all read the same elevation cost', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const body = name => src.slice(src.indexOf(`private ${name}(`), src.indexOf('\n  private ', src.indexOf(`private ${name}(`) + 10));
  assert.ok(body('selectPerchForHold').includes('elevationCost('), 'the perch score ignores elevation consequences');
  assert.equal((body('perchBeatsGround').match(/elevationCost\(/g) ?? []).length, 2, 'perch and ground are not priced alike');
  assert.ok(body('chooseDefensePosition').replace(/\s/g, '').includes('elevationCost(p,play.point,play.watch)'), 'the CT selector ignores vertical aim');
});
