// Wave 3 (P14 steps 2–3 in part; owner, 2026-12-10): a teammate's destination is known only through what they
// said on comms, after their delay. Positions stay known. One reader (`knownGoal`) serves every consumer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `ti-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
}
/** Steps until the round has been live for `seconds`. */
function liveFor(sim, seconds) {
  for (let i = 0; i < 20000; i++) { sim.step(); sim.drainAudioCues?.(); if (sim.phase === 'live' && sim.liveElapsed >= seconds) return; }
  throw new Error('never went live');
}

test('1. one reader: no method other than knownGoal reads another actor\'s goal; scorers get told mates (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const reads = [...src.matchAll(/\b([A-Za-z_]+)\.goal\b(?!\s*=[^=])/g)].map(m => m[1]).filter(n => n !== 'p' && n !== 'this' && n !== 'player');
  // `player` is the post-round roaming subject's own goal (stepPostRound).
  assert.deepEqual([...new Set(reads)], ['mate'], `raw teammate goal reads: ${[...new Set(reads)].join(', ')}`);
  const own = src.match(/private knownGoal[\s\S]*?\n  }\n/)[0];
  assert.match(own, /mate\.goal/);
  assert.equal((src.match(/\bmate\.goal\b/g) ?? []).length, 1, 'mate.goal is read outside knownGoal');
  assert.equal((src.match(/toldMates\(p,/g) ?? []).length, 3, 'a ranked or hold scorer gets raw teammates');
});

test('2. a destination change reaches teammates only after the speaker\'s comms delay (strict, 3 seeds)', () => {
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    liveFor(sim, 6);
    const [viewer, mate] = sim.actors.filter(a => a.attacking && a.hp > 0);
    const before = sim.knownGoal(viewer, mate);
    mate.goal = { x: mate.x + 20, z: mate.z + 20, level: mate.level };
    sim.announceGoal(mate);
    const call = mate.intentLog.at(-1);
    assert.ok(call.heardAt > sim.time, `seed ${seed}: the call was heard in the tick it was made`);
    assert.deepEqual(sim.knownGoal(viewer, mate), before, `seed ${seed}: the new goal was known before the delay`);
    assert.deepEqual(sim.knownGoal(mate, mate), mate.goal, 'a player knows their own goal');
    sim.time = call.heardAt;
    assert.deepEqual(sim.knownGoal(viewer, mate), call.point, `seed ${seed}: the call never arrived`);
  }
});

test('3. twins that differ only in a teammate\'s uncalled goal make the same choice (lawfulness, 3 seeds x 4 viewers)', () => {
  for (const seed of [101, 202, 303]) {
    const twins = [makeSim(seed), makeSim(seed)];
    for (const sim of twins) liveFor(sim, 8);
    const pick = sim => sim.actors.filter(a => a.attacking && a.hp > 0);
    const mateB = pick(twins[1])[0];
    mateB.goal = { x: mateB.x - 15, z: mateB.z + 12, level: mateB.level };
    for (let v = 1; v < pick(twins[0]).length; v++) {
      const out = twins.map(sim => { const p = pick(sim)[v]; sim.decide(p); return { intent: p.intent, goal: p.goal && [p.goal.x.toFixed(3), p.goal.z.toFixed(3)] }; });
      assert.deepEqual(out[0], out[1], `seed ${seed} viewer ${v}: an uncalled goal leaked`);
    }
  }
});

test('4. the forecast ETA adds what holds a teammate up and follows the walkable route (strict, 3 seeds)', () => {
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    liveFor(sim, 6);
    const [viewer, mate] = sim.actors.filter(a => a.attacking && a.hp > 0);
    Object.assign(mate, { reload: 0, weaponReady: 0, blinded: 0, channel: 0, utilityPreparation: undefined, target: undefined });
    const free = sim.forecastTeammate(viewer, mate, viewer);
    assert.ok(Math.abs(free.eta - sim.map.pathLength(mate, viewer) / 4.1) < 1e-6, `seed ${seed}: ETA is not the route time`);
    mate.reload = 2.5;
    const reloading = sim.forecastTeammate(viewer, mate, viewer);
    assert.ok(Math.abs(reloading.eta - free.eta - 2.5) < 1e-6, `seed ${seed}: a reload did not delay the forecast`);
  }
});

test('5. an entry waits more for a trader who is further away in time (direction), and the call reads the forecast (source)', async () => {
  const { evaluateEntryWaitTradeoff } = await import('./fps/fpsLiveSidePriorities.ts');
  const base = { remaining: 75, entryWaited: 0, synchronizedPeek: .6, playDiscipline: .6, sacrificialEntry: .3, executing: false };
  let last = -Infinity;
  for (const s of [0, 1, 2, 3, 4, 5]) {
    const { waitScore } = evaluateEntryWaitTradeoff({ ...base, partnerSeconds: s });
    assert.ok(waitScore >= last, `wait value fell as the trader got further away (${s} s)`);
    last = waitScore;
  }
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.match(src, /partnerSeconds:partnerAhead\?this\.forecastTeammate\(p,partner!,p\)\.eta:0/);
});
