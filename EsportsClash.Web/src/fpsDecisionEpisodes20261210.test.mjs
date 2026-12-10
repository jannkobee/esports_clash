// Decision episodes (Wave 0A, docs/fps-ai-audit-wave0a-progress-20261210.md, RC1/RC2).
// Strict tests for the sampling maths; the engine tests are properties over seeds and think rates,
// never one pinned bot choice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fpsEpisodeExpired, fpsEpisodeSeedFromDraw, selectFpsEpisodeOption } from './fps/fpsDecisionEpisode.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { evaluateCarrierAdvanceDecision } from './fps/fpsLiveSidePriorities.ts';

const T = .42;
const OPTIONS = [{ key: 'pressure', score: .3 }, { key: 'prepare', score: 0 }, { key: 'coordinate', score: -.2 }, { key: 'save', score: -.9 }];
const pick = (options, seed) => selectFpsEpisodeOption(options, o => o.score, o => o.key, T, seed).key;

test('1. a fresh episode draws from the same softmax distribution as the old per-think roll', () => {
  const n = 20000, counts = Object.fromEntries(OPTIONS.map(o => [o.key, 0]));
  for (let i = 0; i < n; i++) counts[pick(OPTIONS, fpsEpisodeSeedFromDraw((i + .5) / n))]++;
  const max = Math.max(...OPTIONS.map(o => o.score)), w = OPTIONS.map(o => Math.exp((o.score - max) / T)), sum = w.reduce((a, b) => a + b, 0);
  const chi2 = OPTIONS.reduce((acc, o, i) => { const e = n * w[i] / sum; return acc + (counts[o.key] - e) ** 2 / e; }, 0);
  assert.ok(chi2 < 16.27, `chi-square ${chi2.toFixed(2)} over df=3 exceeds the p=0.001 bound; counts ${JSON.stringify(counts)}`);
});

test('2. the choice does not depend on option order, and a new option can only win or leave the old choice', () => {
  const extra = { key: 'probe', score: .1 };
  for (let i = 0; i < 2000; i++) {
    const seed = fpsEpisodeSeedFromDraw((i * 7919 % 2000 + .5) / 2000);
    const chosen = pick(OPTIONS, seed);
    assert.equal(pick([...OPTIONS].reverse(), seed), chosen);
    assert.ok([chosen, 'probe'].includes(pick([...OPTIONS, extra], seed)));
  }
});

test('3. an episode reopens on new evidence or when its window ends, and only then', () => {
  const ep = { seed: 1, revision: 4, until: 10 };
  assert.equal(fpsEpisodeExpired(undefined, 4, 0), true);
  assert.equal(fpsEpisodeExpired(ep, 4, 9.99), false);
  assert.equal(fpsEpisodeExpired(ep, 5, 9.99), true);
  assert.equal(fpsEpisodeExpired(ep, 4, 10), true);
});

// ---- engine properties ----
const DT = 1 / 30;
const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `ep-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}

/** Decision-label changes made while the actor's evidence revision stayed the same, per live actor-minute. */
function quietLabelChurn(seed, thinkScale, liveSeconds) {
  const sim = makeSim(seed);
  if (thinkScale !== 1) { const orig = sim.nextThinkInterval; sim.nextThinkInterval = function (p) { return orig.call(this, p) * thinkScale; }; }
  let quiet = 0, actorSeconds = 0;
  const lastRevision = new Map(), decideOrig = sim.decide;
  sim.decide = function (p) {
    const before = p.decision;
    const result = decideOrig.call(this, p);
    if (sim.phase === 'live' && lastRevision.get(p.id) === p.evidenceRevision && before !== undefined && before !== p.decision) quiet++;
    lastRevision.set(p.id, p.evidenceRevision);
    return result;
  };
  let live = 0;
  for (let i = 0; i < 30 * 200 && live < liveSeconds; i++) {
    sim.step(); sim.drainAudioCues?.();
    if (sim.phase === 'live') { live += DT; actorSeconds += sim.actors.filter(a => a.hp > 0).length * DT; }
  }
  return { quiet, perActorMinute: quiet / Math.max(1e-9, actorSeconds / 60) };
}

test('4. quiet decision churn stays low and does not grow when players think twice as often (seeds 101, 202, 303)', () => {
  const seeds = [101, 202, 303], live = 30;
  const fast = seeds.map(s => quietLabelChurn(s, .5, live)), slow = seeds.map(s => quietLabelChurn(s, 2, live));
  const mean = rs => rs.reduce((a, r) => a + r.perActorMinute, 0) / rs.length;
  const f = mean(fast), s = mean(slow);
  // A per-think re-roll makes churn grow with think rate: 70.1 vs 15.2 per actor-minute over eight seeds (2026-12-10,
  // increment 4 record §20), against 3.65 vs 1.95 with episodes. Seed-to-seed spread is about 1.0 (fast) and 0.6 (slow),
  // so the bounds sit between the two with room for three seeds of noise.
  assert.ok(f <= s * 2.5 + 1, `quiet churn ${f.toFixed(2)}/actor-min at 0.5x think interval vs ${s.toFixed(2)} at 2x`);
  assert.ok(f < 8, `quiet churn ${f.toFixed(2)} per actor-minute at the fast think rate`);
});

test('5. the same seed replays identically', () => {
  const run = () => {
    const sim = makeSim(404);
    for (let i = 0; i < 30 * 45; i++) { sim.step(); sim.drainAudioCues?.(); }
    return JSON.stringify(sim.actors.map(a => [a.id, a.x.toFixed(4), a.z.toFixed(4), a.hp, a.decision, a.evidenceRevision]));
  };
  assert.equal(run(), run());
});

test('6. carrier retention holds a movement in progress but never parks a carrier at its rally', () => {
  const base = { remaining: 60, distanceToSite: 18, siteTravelSeconds: 6, siteAlreadyEntered: false, alliesClearedAhead: false,
    packAvailable: true, leadMoving: false, leadDistanceToSite: 14, rotating: false, breaching: false, bombProtection: .5, aggression: .5 };
  let rallyCases = 0, retainedFlips = 0;
  for (let i = 0; i <= 40; i++) for (const activity of [0, .2, .45, .7, 1]) {
    const ctx = { ...base, remaining: 20 + i * 2, leadActivity: activity };
    const fresh = evaluateCarrierAdvanceDecision(ctx);
    // A waiting rally gets no retention: the choice is exactly the fresh one.
    assert.equal(evaluateCarrierAdvanceDecision({ ...ctx, previousMode: 'rally', retention: .9 }).mode, fresh.mode);
    if (fresh.mode === 'rally') rallyCases++;
    // Retention only pulls toward the previous movement mode.
    for (const prev of ['advance', 'pack']) {
      const held = evaluateCarrierAdvanceDecision({ ...ctx, previousMode: prev, retention: .9 }).mode;
      assert.ok(held === fresh.mode || (prev === 'advance' ? held === 'advance' : held !== 'advance'), `${prev} retention moved ${fresh.mode} to ${held}`);
      if (held !== fresh.mode) retainedFlips++;
    }
  }
  assert.ok(rallyCases > 0, 'the sweep must reach rally choices');
  assert.ok(retainedFlips > 0, 'retention must hold some near-tied movement choices');
});
