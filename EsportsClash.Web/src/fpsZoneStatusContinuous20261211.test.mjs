// Wave 2 remainder (P11 step 4, audit §62): zone status is derived from continuous evidence (belief contact and the
// reach-aware uncertainty), not fixed age windows. The record keeps its shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildMapControlZones, createTeamTerritoryState, refreshTeamTerritoryZones } from './fps/fpsLiveTerritory.ts';
import { createLiveInfluenceGrid, influenceCellIndex } from './fps/fpsLiveInfluenceMap.ts';
import { liveIntelBeliefs } from './fps/fpsLiveIntel.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';

const rt = getLiveMapRuntime('fontessa');
const zones = buildMapControlZones(rt);
const anchor = zones.A_FORWARD.anchor;
const sighting = (at, dx = 0) => ({ contacts: [{ x: anchor.x + dx, z: anchor.z, key: 'test', enemyId: 'ghost', observerId: 'ct-0', source: 'sight', observed: at, confidence: 1, uncertainty: 1 }] });

test('1. source: no fixed age window decides a zone status', () => {
  const src = readFileSync(new URL('./fps/fpsLiveTerritory.ts', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('export function refreshTeamTerritoryZones'), src.indexOf('export function', src.indexOf('export function refreshTeamTerritoryZones') + 10));
  for (const window of ['b.age < 4.5', 'now - cellClearedAt < 5.5', 'now - rec.lastContestedAt > 4', 'now - rec.clearedAt > 14'])
    assert.ok(!body.includes(window), `refresh still uses "${window}"`);
});

test('2. contact fades continuously as a sighting ages: no step at the old 4.5 s window, and it ends', () => {
  const state = createTeamTerritoryState(0), grid = createLiveInfluenceGrid(0), memory = sighting(10);
  let last, endedAt;
  for (let t = 10; t <= 24; t += .1) {
    refreshTeamTerritoryZones(state, zones, grid, liveIntelBeliefs(memory, t), [], t, 0);
    const c = state.zones.A_FORWARD.contact;
    if (last !== undefined) {
      // The belief store forgets a belief under certainty 0.12 (liveIntelBeliefs), far below the 0.35 contest line.
      if (last >= .125) assert.ok(Math.abs(c - last) < .06, `contact jumped ${last.toFixed(3)} → ${c.toFixed(3)} at ${t.toFixed(1)} s`);
      assert.ok(c <= last + 1e-9, `contact rose with nothing new at ${t.toFixed(1)} s`);
    }
    // The label stays until someone clears the zone (as before); the contact stops renewing it.
    if (endedAt === undefined && state.zones.A_FORWARD.lastContestedAt < t - 1e-9) endedAt = t - 10;
    last = c;
  }
  console.log(`a certain sighting contests the zone for ${endedAt?.toFixed(1)} s`);
  assert.ok(endedAt !== undefined, 'the sighting contested the zone for its whole life');
});

test('3. distance fades contact smoothly; the zone is contested only near the anchor', () => {
  const at = dx => {
    const state = createTeamTerritoryState(0);
    refreshTeamTerritoryZones(state, zones, createLiveInfluenceGrid(0), liveIntelBeliefs(sighting(5, dx), 5), [], 5, 0);
    return state.zones.A_FORWARD;
  };
  assert.equal(at(2).status, 'contested');
  assert.notEqual(at(30).status, 'contested');
  assert.ok(at(13).contact > at(16).contact && at(16).contact > at(20).contact, 'contact does not fall with distance');
});

test('4. a cleared zone goes stale when its uncertainty grows: sooner where the reader expects enemies', () => {
  const grid = createLiveInfluenceGrid(0), idx = influenceCellIndex(grid, anchor);
  const run = uncertaintyAt => {
    const state = createTeamTerritoryState(0);
    grid.lastClearedAt[idx] = 2;
    refreshTeamTerritoryZones(state, zones, grid, [], [], 2.2, 0, uncertaintyAt(2.2));
    assert.equal(state.zones.A_FORWARD.status, 'cleared', 'a fresh clear did not mark the zone cleared');
    for (let t = 2.5; t <= 30; t += .5) {
      refreshTeamTerritoryZones(state, zones, grid, [], [], t, 0, uncertaintyAt(t));
      if (state.zones.A_FORWARD.status === 'stale') return t;
    }
    return Infinity;
  };
  // Readers' samplers: the fixed ramp, and one where a believed enemy is 2 s away (grace 2 s instead of 8 s).
  const ramp = (grace, now) => () => Math.min(1, Math.max(0, (now - 2 - grace) / 12));
  const prior = run(now => ramp(8, now)), near = run(now => ramp(2, now));
  console.log(`stale after: prior ${prior} s, enemy near ${near} s`);
  assert.ok(Number.isFinite(prior), 'the zone never went stale');
  assert.ok(near < prior, `an expected enemy did not shorten the clear (${near} vs ${prior})`);
});
