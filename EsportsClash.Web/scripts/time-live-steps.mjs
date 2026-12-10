// Unprobed step-time percentiles for the live 3D simulation (diagnostic only; no engine hooks).
//
// Runs the same fixture and seeds as scripts/probe-decision-lifecycle.mjs (Fontessa, all stats 70, rotating
// personalities) and times only sim.step(). It also prints the same observable hash as the probe's unprobed
// determinism run, so a timing run can be matched to the probed baseline. Run it serially on a quiet machine;
// parallel runs are not comparable.
//
// Usage (from EsportsClash.Web):
//   node --experimental-strip-types scripts/time-live-steps.mjs [--map=fontessa] [--seeds=101,202] [--rounds=8] [--json=FILE]
import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cpus, loadavg } from 'node:os';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from '../src/fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from '../src/fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from '../src/fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from '../src/fps/fpsSkillProfile.ts';

const arg = (k, f) => process.argv.find(v => v.startsWith(`--${k}=`))?.split('=')[1] ?? f;
const mapId = arg('map', 'fontessa');
const seeds = arg('seeds', '101,202').split(',').map(Number);
const roundsPerSeed = Number(arg('rounds', '8'));
const jsonOut = arg('json', '');

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };

// Identical to makeSim() in probe-decision-lifecycle.mjs.
function makeSim(seed, onRound) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `probe-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles, onRoundComplete: onRound });
}

const stats = values => {
  const a = Float64Array.from(values).sort();
  const q = p => a.length ? a[Math.min(a.length - 1, Math.floor(p * (a.length - 1) + .5))] : NaN;
  const r = v => +v.toFixed(4);
  return { count: a.length, totalMs: r(values.reduce((n, v) => n + v, 0)), p50: r(q(.5)), p95: r(q(.95)), p99: r(q(.99)), p999: r(q(.999)), max: r(a.length ? a[a.length - 1] : NaN),
    over8ms: values.filter(v => v > 8).length, over16ms: values.filter(v => v > 16.667).length };
};

const results = [], pooled = [];
for (const seed of seeds) {
  const rounds = [];
  const sim = makeSim(seed, r => rounds.push(r));
  const h = createHash('sha256');
  const live = [], other = [], slow = [];
  const wall0 = performance.now();
  for (let step = 0; step < 600000 && sim.phase !== 'finished' && rounds.length < roundsPerSeed; step++) {
    const phase = sim.phase;
    const t0 = performance.now();
    sim.step();
    const ms = performance.now() - t0;
    sim.drainAudioCues?.();
    (phase === 'live' ? live : other).push(ms);
    if (phase === 'live') pooled.push(ms);
    if (ms > 16.667) slow.push({ step, round: sim.round, phase, ms: +ms.toFixed(2) });
    if (step % 15 === 0) for (const p of sim.actors) h.update(`${p.x.toFixed(4)},${p.z.toFixed(4)},${p.hp},${p.decision};`);
  }
  h.update(JSON.stringify(sim.score));
  results.push({ seed, rounds: rounds.length, score: { ...sim.score }, hash: h.digest('hex').slice(0, 16), wallSeconds: +((performance.now() - wall0) / 1000).toFixed(1),
    live: stats(live), other: stats(other), worst: slow.sort((a, b) => b.ms - a.ms).slice(0, 10) });
}
const report = { config: { mapId, seeds, roundsPerSeed, node: process.version, cpu: cpus()[0]?.model, cpus: cpus().length, loadavgAtEnd: loadavg() }, pooledLive: stats(pooled), results };
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
