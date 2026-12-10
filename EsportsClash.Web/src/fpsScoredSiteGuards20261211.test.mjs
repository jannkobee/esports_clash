// Wave 2 (P3, owner decision 2026-12-10): no reserved site guard and no fixed cap on opening pushers; both are scored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEnemyEconomyTracker } from './fps/fpsLiveEconomyRead.ts';
import { buildMapControlZones, composeFreeDefenseTerritory, createTeamTerritoryState } from './fps/fpsLiveTerritory.ts';
import { LIVE_SEED_DEFENSE_PLAYS } from './fps/fpsLivePlays.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';

const rt = getLiveMapRuntime('fontessa');
const zones = buildMapControlZones(rt);
const compose = (allies, roundSeed, extra = {}) => composeFreeDefenseTerritory({
  zones, state: createTeamTerritoryState(0), allies, defensePlay: LIVE_SEED_DEFENSE_PLAYS.standard,
  enemyRead: createEnemyEconomyTracker(5).read, callerTendencies: { mapControlCalling: 85, informationDemand: 80, riskCalling: 75, leadFromFront: 80 },
  liveElapsed: 0, now: 0, roundSeed, ...extra,
});
const squad = (homes, drive = .75) => FPS_CT_POSITIONS.map((position, i) => ({
  id: `ct-${i}`, slot: i, position, duty: 'support', home: homes[i], hp: 100, weaponCategory: 'rifle',
  forward: drive, aggression: drive, lurking: .6, earlyAggression: drive, openingPick: drive, x: 0, z: 35,
}));

test('1. a site\'s only defender pushes less often than a teammate who shares a site (direction, 40 rounds)', () => {
  const allies = squad(['A', 'B', 'B', 'B', 'B']);
  let sole = 0, shared = 0;
  for (let seed = 1; seed <= 40; seed++) for (const t of compose(allies, seed * 97)) t.actorId === 'ct-0' ? sole++ : shared++;
  assert.ok(shared > 0, 'nobody ever pushed');
  assert.ok(sole < shared / 4, `the sole A defender pushed ${sole} times against ${shared} for four B players`);
});

test('2. pistol rounds send fewer opening pushers than rifle rounds (direction, 40 rounds)', () => {
  const allies = squad(['A', 'A', 'B', 'B', 'B'], .9);
  let rifle = 0, pistol = 0;
  for (let seed = 1; seed <= 40; seed++) { rifle += compose(allies, seed * 97).length; pistol += compose(allies, seed * 97, { isPistol: true }).length; }
  assert.ok(pistol < rifle, `pistol ${pistol} vs rifle ${rifle} pushers`);
});

test('3. no hard guard reservation or pusher cap remains (source)', () => {
  const body = readFileSync(new URL('./fps/fpsLiveTerritory.ts', import.meta.url), 'utf8');
  assert.ok(!/maxAssigned/.test(body), 'the pusher cap is still a count');
  assert.ok(!/used\.add\(siteGuard/.test(body), 'a site guard is still reserved');
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/allies\.length>=3&&assessment\[other\]\.strength>\.35/.test(sim), 'the other-site guard is still a count-and-threshold rule');
  assert.ok(!/others\.length>=3&&assessment\[otherSite\]\.strength>\.35/.test(sim), 'the fallen-site guard is still a count-and-threshold rule');
});
