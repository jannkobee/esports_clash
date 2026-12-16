// Wave 0B increment 4 (docs/fps-ai-audit-wave0a-progress-20261210.md, P23): decision draws have their own stream,
// and one teammate report no longer lines every listener's decide() up in the same tick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation, LIVE_FPS_STEP } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `ds-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}
// The method that called the stream: the first frame after the generator itself.
const callerOf = () => (new Error().stack.split('\n')[3] ?? '').trim().match(/at (?:FpsLiveSimulation\.)?(\w+)/)?.[1] ?? '?';
const DECISION_CALLERS = new Set(['decide', 'nextThinkInterval', 'chooseLiveApproach']);

test('1. decision draws come only from the decision stream, and only decisions draw from it', () => {
  const shared = {}, decision = {};
  for (const seed of [101, 202]) {
    const sim = makeSim(seed);
    const random = sim.random, worldRandom = sim.worldRandom, decisionRandom = sim.decisionRandom;
    sim.random = () => { const c = callerOf(); shared[c] = (shared[c] ?? 0) + 1; return random(); };
    sim.worldRandom = () => { const c = callerOf(); shared[c] = (shared[c] ?? 0) + 1; return worldRandom(); };
    sim.decisionRandom = () => { const c = callerOf(); decision[c] = (decision[c] ?? 0) + 1; return decisionRandom(); };
    for (let i = 0; i < 60000 && sim.round < 2; i++) { sim.step(); sim.drainAudioCues?.(); }
  }
  console.log(`shared stream callers ${JSON.stringify(shared)}; decision stream callers ${JSON.stringify(decision)}`);
  for (const c of DECISION_CALLERS) assert.equal(shared[c] ?? 0, 0, `${c} still draws from the shared stream`);
  for (const c of Object.keys(decision)) assert.ok(DECISION_CALLERS.has(c), `${c} draws from the decision stream`);
  assert.ok((decision.decide ?? 0) > 200 && (decision.nextThinkInterval ?? 0) > 200,
    'the run made too few decisions to check');
  // Episode-seeded chooseLiveApproach uses deterministic Gumbel hashing without consuming decisionRandom draws.
  assert.equal(decision.chooseLiveApproach ?? 0, 0, 'episode-seeded chooseLiveApproach drew unnecessarily from decisionRandom');
});

test('2. a report wakes its listeners on separate ticks, rotating order, mean delay unchanged', () => {
  const offsets = [0, 0, 0, 0, 0];
  let batches = 0, collisions = 0, firstBySlot = [0, 0, 0, 0, 0];
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    const observe = sim.observeIntel;
    let pending;   // the ally whose next nextThink write is this report's wake
    const batch = new Map();
    sim.observeIntel = function (ally, contact, share = true) {
      const changed = observe.call(this, ally, contact, share);
      if (!share && changed && contact.via && (ally.hp > 0 || ally.role === 'caller')) pending = { ally, at: sim.time, key: `${ally.team}:${sim.reportWakeSerial}` };
      return changed;
    };
    for (const a of sim.actors) {
      let value = a.nextThink;
      // For the report's own Math.min read the getter answers Infinity, so the write is the delay the report
      // proposes; the stored value is still the earlier of the two, as the engine wrote it.
      const proposing = () => pending?.ally === a && pending.at === sim.time;
      Object.defineProperty(a, 'nextThink', { get: () => (proposing() ? Infinity : value), set: n => {
        if (proposing()) {
          const delay = n - sim.time;
          n = Math.min(n, value);
          {
            const k = Math.round((delay - .15) / LIVE_FPS_STEP) + 2;
            assert.ok(k >= 0 && k <= 4 && Math.abs(delay - (.15 + (k - 2) * LIVE_FPS_STEP)) < 1e-6, `report wake delay ${delay.toFixed(4)} s`);
            offsets[k]++;
            if (!batch.has(pending.key)) batch.set(pending.key, []);
            batch.get(pending.key).push({ k, slot: a.slot });
          }
          pending = undefined;
        }
        value = n;
      } });
    }
    for (let i = 0; i < 60000 && sim.round < 2; i++) { sim.step(); sim.drainAudioCues?.(); }
    for (const woken of batch.values()) {
      if (woken.length < 2) continue;
      batches++;
      if (new Set(woken.map(w => w.k)).size < woken.length) collisions++;
      firstBySlot[woken.reduce((a, b) => (b.k < a.k ? b : a)).slot]++;
    }
  }
  const total = offsets.reduce((a, b) => a + b, 0);
  const meanDelay = offsets.reduce((s, n, k) => s + n * (.15 + (k - 2) * LIVE_FPS_STEP), 0) / total;
  console.log(`report wakes ${total} by tick offset ${JSON.stringify(offsets)}; mean ${meanDelay.toFixed(4)} s; multi-listener reports ${batches}, first listener by slot ${JSON.stringify(firstBySlot)}`);
  assert.ok(total >= 200 && batches >= 40, `only ${total} wakes / ${batches} multi-listener reports; the test checked too little`);
  assert.equal(collisions, 0, `${collisions} reports woke two listeners in the same tick`);
  assert.ok(Math.abs(meanDelay - .15) < .012, `mean report wake ${meanDelay.toFixed(4)} s, was .15 s`);
  for (const [slot, n] of firstBySlot.entries()) assert.ok(n < batches * .45, `slot ${slot} heard first in ${n} of ${batches} reports`);
});

// The cover-gap cell cache kept the first caller's exact-point value, so a match depended on matches run before it
// on the same map runtime (tests, probes, scorecards, back-to-back exhibitions in one worker). Each order runs in a
// fresh process, because earlier tests in this file have already filled the module caches.
test('3. a match plays the same whether or not another match ran before it in the process', async () => {
  const { execFileSync } = await import('node:child_process');
  const here = new URL('.', import.meta.url).pathname;
  const script = seeds => `
    import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from '${here}fps/fpsPlayerArchitecture.ts';
    import { FpsLiveSimulation } from '${here}fps/fpsLiveSimulation.ts';
    import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from '${here}fps/fpsIdentity.ts';
    import { generateFpsSkillProfile } from '${here}fps/fpsSkillProfile.ts';
    const plan = ${JSON.stringify(plan)}, coach = ${JSON.stringify(coach)}, chemistry = ${JSON.stringify(chemistry)};
    const play = seed => {
      const cards = Array.from({ length: 10 }, (_, i) => ({ id: 'ds-' + seed + '-' + i, name: 'Operative ' + i, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
      const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
      const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
      const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
      const think = sim.nextThinkInterval; sim.nextThinkInterval = function (p) { return think.call(this, p) * .5; };
      let live = 0;
      for (let i = 0; i < 30 * 150 && live < 45; i++) { sim.step(); sim.drainAudioCues?.(); if (sim.phase === 'live') live += 1 / 30; }
      return JSON.stringify(sim.actors.map(a => [a.id, a.x.toFixed(4), a.z.toFixed(4), a.hp, a.decision]));
    };
    let last; for (const seed of ${JSON.stringify(seeds)}) last = play(seed);
    console.log(last);`;
  const run = seeds => execFileSync(process.execPath, ['--input-type=module', '-e', script(seeds)], { encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
  const alone = run([202]);
  assert.equal(run([101, 202]), alone, 'seed 202 played differently after seed 101 ran in the same process');
  assert.equal(run([303, 202]), alone, 'seed 202 played differently after seed 303 ran in the same process');
});
