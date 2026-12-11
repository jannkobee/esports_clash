// P14 step 4 (2026-12-11): execute utility around an entry is timed against the entry's forecast arrival at the
// choke (route time plus visible hold-ups), replacing distance bands on the entry's position.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liveArrivalFit } from './fps/fpsLiveSimHelpers.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';

test('arrival fit is 1 inside the useful window and decays on both sides', () => {
  assert.equal(liveArrivalFit(3, 2, 4, 1.5), 1);
  assert.equal(liveArrivalFit(2, 2, 0, 1), 1);
  assert.ok(liveArrivalFit(1, 2, 4, 1.5) < 1, 'arriving before the utility lands');
  assert.ok(liveArrivalFit(9, 2, 4, 1.5) < 1, 'arriving after the window');
  assert.ok(liveArrivalFit(0, 2, 4, 1.5) < liveArrivalFit(1, 2, 4, 1.5), 'earlier is worse');
  assert.ok(liveArrivalFit(12, 2, 4, 1.5) < liveArrivalFit(9, 2, 4, 1.5), 'later is worse');
  assert.ok(liveArrivalFit(9, 2, 4, 3) > liveArrivalFit(9, 2, 4, 1.5), 'a softer window forgives more');
});

test('the entry forecast grows with route distance and visible hold-ups', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `timing-${i}`, name: `Alias ${i}`, stats: { rifling: 60, sniping: 50, entry: 60, utility: 60, positioning: 60, shotcalling: 60 } }));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 8484, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)));
  sim.step();
  const [viewer, entry] = sim.actors.filter((a) => a.attacking);
  const site = sim.map.definition.sites.A;
  const near = sim.forecastTeammate(viewer, entry, entry).eta;
  const far = sim.forecastTeammate(viewer, entry, site).eta;
  assert.ok(far > near, 'a farther choke is a later arrival');
  const before = sim.forecastTeammate(viewer, entry, site);
  const saved = entry.reload; entry.reload = before.held + 2.2;
  const after = sim.forecastTeammate(viewer, entry, site);
  assert.ok(after.held >= before.held + 2.2 - 1e-9 && after.eta > before.eta, 'a visible reload delays the arrival');
  entry.reload = saved;
});

test('the execute molly, lane HE and entry flash read the forecast, not distance bands (source scan)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/distance\(entry,nearChoke\)<18/.test(src), 'distance band on the entry remains');
  assert.ok(!/entryPushingChoke/.test(src), 'flash push band remains');
  assert.match(src, /const entryEta=this\.forecastTeammate\(p,entry,nearChoke\)\.eta;/);
  for (const name of ['mollyTiming', 'heTiming', 'flashTiming']) assert.match(src, new RegExp(`\\+${name},execute`));
});
