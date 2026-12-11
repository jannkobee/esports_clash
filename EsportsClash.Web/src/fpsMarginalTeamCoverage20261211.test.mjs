// P3 step 4: a held CT play earns the share of the site's approaches and plant area it would watch beyond what
// teammates already watch. Properties of the coverage arithmetic, the selector still choosing, and the wiring.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liveMarginalCoverage, liveWatchShare } from './fps/fpsLiveTacticalMind.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
const open = () => true;

test('1. a teammate watching an approach never raises a spot\'s marginal coverage, and lowers it where the spot watched (direction, 500 fixtures)', () => {
  let lowered = 0;
  for (let s = 1; s <= 500; s++) {
    const r = rng(s);
    const approaches = Array.from({ length: 4 }, () => ({ point: { x: r() * 40 - 20, z: r() * 40 - 20 }, weight: .25 + r() * .75, mateWatch: 0 }));
    const spot = { x: 0, z: 0 }, facing = (r() * 2 - 1) * Math.PI;
    const before = liveMarginalCoverage(approaches, spot, facing, open);
    const k = Math.floor(r() * 4);
    const covered = approaches.map((a, i) => i === k ? { ...a, mateWatch: .5 + r() * .5 } : a);
    const after = liveMarginalCoverage(covered, spot, facing, open);
    assert.ok(after <= before + 1e-12, `fixture ${s}: a teammate's watch raised the coverage`);
    assert.ok(before >= 0 && before <= 1 + 1e-12, `fixture ${s}: coverage out of 0..1`);
    if (liveWatchShare(spot, facing, approaches[k].point, open) > .55 && after < before) lowered++;
  }
  assert.ok(lowered > 0, 'a teammate never lowered a spot that watched the same approach');
});

test('2. facing an approach watches more of it than facing away, and a blocked line watches none (direction and invariant)', () => {
  const c = { x: 0, z: 20 }, spot = { x: 0, z: 0 };
  const toward = liveWatchShare(spot, 0, c, open), away = liveWatchShare(spot, Math.PI, c, open), side = liveWatchShare(spot, Math.PI / 2, c, open);
  assert.ok(toward > side && side > away, `toward ${toward}, side ${side}, away ${away}`);
  assert.equal(liveWatchShare(spot, 0, c, () => false), 0);
});

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
test('3. the CT selector still chooses a play for every defender with the term in place (invariant, 3 seeds x 5 CTs)', () => {
  for (const seed of [101, 202, 303]) {
    const cards = Array.from({ length: 10 }, (_, i) => ({ id: `mc-${seed}-${i}`, name: `Op ${i}`,
      stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
    const identity = {
      players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
        personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id),
        intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
      teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
    };
    const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
    Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 10, liveElapsed: 20, remaining: 95 });
    const cts = sim.actors.filter(a => !a.attacking);
    for (const p of cts) {
      const home = sim.defenseHome(p), site = sim.map.definition.sites[home];
      const position = sim.chooseDefensePosition(p, home, cts, site, site, 'Hold the site');
      assert.ok(position && Number.isFinite(position.point.x), `seed ${seed}: ${p.id} got no play`);
    }
  }
});

test('4. the selector supplies the term, the ranker weighs it for held plays only, and P13\'s leave cost stays out of the selector (source)', () => {
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const mind = readFileSync(new URL('./fps/fpsLiveTacticalMind.ts', import.meta.url), 'utf8');
  assert.match(sim, /baseValue,teamCoverage,/);
  assert.match(mind, /ctx\.teamCoverage && LIVE_STATIONARY_PLAYS\.has\(play\.kind\)/);
  const chooser = sim.match(/private chooseDefensePosition\([\s\S]*?\n  }\n/)[0];
  assert.ok(!/responsibilityLoss/.test(chooser), 'the selector also charges the lane left: counted twice');
});
