// P14 (audit §68): a teammate forecast carries how far the viewer can rely on it. Its timing consumers flatten their
// fit and the entry values waiting for its trader less when the forecast is unreliable. Tested as directions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { evaluateEntryWaitTradeoff } from './fps/fpsLiveSidePriorities.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `fc-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}

test('1. confidence falls with no call, a call elsewhere, an old call, a fight and a longer forecast; the ETA does not move (3 seeds)', () => {
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    for (let i = 0; i < 20000 && !(sim.phase === 'live' && sim.liveElapsed >= 10); i++) { sim.step(); sim.drainAudioCues?.(); }
    const ts = sim.actors.filter(a => a.attacking && a.hp > 0);
    const viewer = ts[0], mate = ts[1];
    const point = sim.map.navNodes.slice().sort((a, b) => Math.abs(Math.hypot(a.x - mate.x, a.z - mate.z) - 12) - Math.abs(Math.hypot(b.x - mate.x, b.z - mate.z) - 12))[0];
    const at = (log) => { mate.intentLog = log; return sim.forecastTeammate(viewer, mate, point); };
    const toldHere = at([{ point: { x: point.x + 1, z: point.z }, heardAt: sim.time }]);
    const silent = at([]);
    const elsewhere = at([{ point: { x: point.x + 40, z: point.z + 30 }, heardAt: sim.time }]);
    const stale = at([{ point: { x: point.x + 1, z: point.z }, heardAt: sim.time - 20 }]);
    const unheard = at([{ point: { x: point.x + 40, z: point.z + 30 }, heardAt: sim.time + 3 }]);
    for (const f of [toldHere, silent, elsewhere, stale, unheard]) {
      assert.ok(f.confidence > 0 && f.confidence <= 1, `seed ${seed}: confidence ${f.confidence} out of (0, 1]`);
      assert.equal(f.eta, toldHere.eta, `seed ${seed}: the call changed the ETA itself`);
    }
    assert.ok(toldHere.confidence > silent.confidence && silent.confidence > elsewhere.confidence, `seed ${seed}: told ${toldHere.confidence} / silent ${silent.confidence} / elsewhere ${elsewhere.confidence}`);
    assert.ok(stale.confidence < toldHere.confidence, `seed ${seed}: an old call was trusted as much as a fresh one`);
    assert.equal(unheard.confidence, silent.confidence, `seed ${seed}: a call not yet heard changed the confidence`);
    const far = sim.map.navNodes.slice().sort((a, b) => Math.hypot(b.x - mate.x, b.z - mate.z) - Math.hypot(a.x - mate.x, a.z - mate.z))[0];
    mate.intentLog = [];
    const farForecast = sim.forecastTeammate(viewer, mate, far);
    assert.ok(farForecast.eta > silent.eta && farForecast.confidence < silent.confidence, `seed ${seed}: a longer forecast was trusted as much`);
    const duel = sim.duelCommitted;
    sim.duelCommitted = (a) => a === mate || duel.call(sim, a);
    const fighting = sim.forecastTeammate(viewer, mate, point);
    sim.duelCommitted = duel;
    assert.ok(fighting.confidence < silent.confidence, `seed ${seed}: a teammate in a fight was forecast as confidently`);
  }
});

test('2. the entry values waiting for its trader less as the forecast gets less reliable (monotone; default = 1)', () => {
  const base = { remaining: 70, partnerSeconds: 4, entryWaited: 0, synchronizedPeek: .7, playDiscipline: .7, sacrificialEntry: .3, executing: false };
  let last = -Infinity;
  for (const c of [0, .2, .4, .6, .8, 1]) {
    const v = evaluateEntryWaitTradeoff({ ...base, partnerConfidence: c }).waitScore;
    assert.ok(v >= last - 1e-12, `waitScore fell from ${last} to ${v} as confidence rose to ${c}`);
    last = v;
  }
  assert.equal(evaluateEntryWaitTradeoff(base).waitScore, evaluateEntryWaitTradeoff({ ...base, partnerConfidence: 1 }).waitScore);
  assert.ok(evaluateEntryWaitTradeoff({ ...base, partnerConfidence: .3 }).waitScore < evaluateEntryWaitTradeoff(base).waitScore);
});

test('3. source: both utility timing fits widen their softness by the forecast confidence, and the entry wait receives it', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.match(src, /liveArrivalFit\(forecast\.eta,liveDrawTime\(kind\)\+1\.5,5,1\.5\/c\)/);
  assert.match(src, /liveArrivalFit\(entryEta,lead,after,soft\/Math\.max\(\.2,entryForecast\.confidence\)\)/);
  assert.match(src, /partnerConfidence:f\.confidence/);
});
