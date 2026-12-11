// Wave 1 increment 1 (P1, docs/fps-ai-wave1-gapcheck-20261210.md §2): one lawful reading of route uncertainty and
// objective urgency, and decide() as the one writer of the approach context.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { influenceCellIndex, sampleInfluenceUncertainty } from './fps/fpsLiveInfluenceMap.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `ac-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}
const toLive = (sim, seconds) => { for (let i = 0; i < 20000 && !(sim.phase === 'live' && sim.liveElapsed >= seconds); i++) { sim.step(); sim.drainAudioCues?.(); } };
const probePoints = sim => [sim.map.definition.sites.A, sim.map.definition.sites.B, authoredTactics(sim.map).mid.control, ...sim.map.definition.tactical.chokes.map(c => c.center)]
  .map(p => ({ x: p.x, z: p.z, level: p.level }));

/** Lines of fpsLiveSimulation.ts grouped by the class method they sit in. */
function methodBodies() {
  const bodies = new Map();
  let method = '?';
  for (const [i, line] of readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8').split('\n').entries()) {
    const head = line.match(/^ {2}(?:(?:private|public|protected|static|async) )*(\w+) ?\(/);
    if (head) method = head[1];
    if (!bodies.has(method)) bodies.set(method, []);
    bodies.get(method).push({ n: i + 1, line });
  }
  return bodies;
}

test('1. the three route-uncertainty consumers read one helper, with no local copy', () => {
  const bodies = methodBodies();
  for (const method of ['decide', 'chooseEquipment', 'shouldCreep']) {
    const lines = bodies.get(method) ?? [];
    assert.ok(lines.some(l => l.line.includes('this.routeUncertaintyAt(')), `${method} does not read routeUncertaintyAt`);
    const local = lines.filter(l => /sampleInfluenceUncertainty\(|gap_danger|evaluateSidePhaseBrief\(/.test(l.line) && method !== 'decide'
      || method === 'decide' && /sampleInfluenceUncertainty\(/.test(l.line));
    assert.deepEqual(local.map(l => l.n), [], `${method} computes its own uncertainty or objective brief at lines ${local.map(l => l.n).join(', ')}`);
  }
});

test('2. a cell not cleared since the round went live adds the gap term; a cell cleared now reads the bare sample', () => {
  let checked = 0;
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    toLive(sim, 20);
    for (const p of sim.actors.filter(a => a.hp > 0)) {
      const grid = sim.influenceGrid(p.team);
      for (const point of probePoints(sim)) {
        const cell = influenceCellIndex(grid, point), saved = grid.lastClearedAt[cell];
        grid.lastClearedAt[cell] = sim.roundLiveAt;
        const never = sim.routeUncertaintyAt(p, point), neverSample = sampleInfluenceUncertainty(grid, point, sim.time);
        grid.lastClearedAt[cell] = sim.time;
        const fresh = sim.routeUncertaintyAt(p, point), freshSample = sampleInfluenceUncertainty(grid, point, sim.time);
        grid.lastClearedAt[cell] = saved;
        assert.ok(Math.abs(never - (neverSample + .45)) < 1e-9, `seed ${seed} ${p.id}: never-cleared ${never.toFixed(3)}, sample ${neverSample.toFixed(3)}`);
        // The bare sample, or zero when enough opponents are confirmed elsewhere.
        assert.ok(Math.abs(fresh - freshSample) < 1e-9 || fresh === 0, `seed ${seed} ${p.id}: just-cleared ${fresh.toFixed(3)}, sample ${freshSample.toFixed(3)}`);
        assert.ok(never > fresh, `seed ${seed} ${p.id}: never-cleared ${never.toFixed(3)} is not above just-cleared ${fresh.toFixed(3)}`);
        checked++;
      }
    }
  }
  assert.ok(checked >= 100, `only ${checked} points checked`);
});

test('3. hidden opponent positions do not change anyone\'s route uncertainty (twins, same knowledge)', () => {
  for (const seed of [101, 202]) {
    const a = makeSim(seed), b = makeSim(seed);
    toLive(a, 18); toLive(b, 18);
    for (const enemy of b.actors) { enemy.x += 2.5; enemy.z -= 2.5; }   // moved without a step: nobody perceives it
    for (const team of ['blue', 'red']) for (const pa of a.actors.filter(x => x.team === team && x.hp > 0)) {
      const pb = b.actors.find(x => x.id === pa.id);
      for (const point of probePoints(a))
        assert.equal(b.routeUncertaintyAt(pb, point), a.routeUncertaintyAt(pa, point), `seed ${seed} ${pa.id}: uncertainty read the opponents' true positions`);
    }
  }
});

test('4. only decide() and the round reset write the approach context; an escape still reads as urgent', () => {
  const writers = [];
  for (const [method, lines] of methodBodies())
    for (const { n, line } of lines) if (/approachContext\s*=(?!=)/.test(line) && !['decide', 'startRound'].includes(method)) writers.push(`${method}:${n}`);
  assert.deepEqual(writers, [], `the approach context is written outside decide(): ${writers.join(', ')}`);
  const sim = makeSim(101);
  toLive(sim, 5);
  const p = sim.actors.find(a => a.hp > 0);
  p.approachContext = { expectedThreat: 0, timePressure: .2, uncheckedUncertainty: 0 };
  p.bombEscape = { point: { x: p.x, z: p.z } };
  sim.bomb.status = 'planted';
  assert.equal(sim.objectiveTimePressure(p), 1);
  sim.updateBombEscape(p, 1 / 30);
  assert.equal(p.approachContext.timePressure, .2, 'escaping rewrote the approach context');
});
