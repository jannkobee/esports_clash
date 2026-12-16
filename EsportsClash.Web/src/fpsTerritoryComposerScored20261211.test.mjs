// Wave 2 remainder (P3, audit §59): the opening CT plan is scored. A pair push when its value is positive, else a single
// creep, else nobody forward; HP, headcount and an AWP threat are costs, not gates. Decisions are tested as directions over round seeds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEnemyEconomyTracker } from './fps/fpsLiveEconomyRead.ts';
import { buildMapControlZones, composeFreeDefenseTerritory, createTeamTerritoryState } from './fps/fpsLiveTerritory.ts';
import { LIVE_SEED_DEFENSE_PLAYS } from './fps/fpsLivePlays.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';

const zones = buildMapControlZones(getLiveMapRuntime('fontessa'));
const caller = level => ({ mapControlCalling: level, informationDemand: level, riskCalling: level, leadFromFront: level });
const compose = (allies, roundSeed, extra = {}) => composeFreeDefenseTerritory({
  zones, state: createTeamTerritoryState(0), allies, defensePlay: LIVE_SEED_DEFENSE_PLAYS.standard,
  enemyRead: createEnemyEconomyTracker(5).read, callerTendencies: caller(75), liveElapsed: 0, now: 0, roundSeed, ...extra,
});
const squad = (drive = .75, hp = () => 100) => FPS_CT_POSITIONS.map((position, i) => ({
  id: `ct-${i}`, slot: i, position, duty: 'support', home: i < 2 ? 'A' : 'B', hp: hp(i), weaponCategory: 'rifle',
  forward: drive, aggression: drive, lurking: .6, earlyAggression: drive, openingPick: drive, x: 0, z: 35,
}));
const SEEDS = Array.from({ length: 60 }, (_, i) => (i + 1) * 131);
const tally = (allies, extra) => {
  let tasks = 0, pairs = 0;
  const byActor = {};
  for (const seed of SEEDS) for (const t of compose(allies, seed, extra)) {
    tasks++; if (t.role === 'pair_lead') pairs++;
    byActor[t.actorId] = (byActor[t.actorId] ?? 0) + 1;
  }
  return { tasks, pairs, byActor };
};

test('1. source: no pair, creep, HP, headcount or AWP gate remains in the composer', () => {
  const src = readFileSync(new URL('./fps/fpsLiveTerritory.ts', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('export function composeFreeDefenseTerritory'), src.indexOf('export function evaluateEmptySpaceExpansion'));
  for (const gate of ['wantsPairPush', '>= 1.0 &&', '>= 1.04', 'a.hp >= 60', 'a.hp >= 65', 'allies.length < 4', '>= 0.92 && !awpThreat', 'infoDemand >= 0.55)'])
    assert.ok(!body.includes(gate), `composer still contains the gate "${gate}"`);
});

test('2. a hurt CT is sent forward less often, smoothly: no step between 64 and 59 HP', () => {
  // ct-0 is the CT this squad sends forward most at full HP.
  const at = hp => tally(squad(.75, i => (i === 0 ? hp : 100))).byActor['ct-0'] ?? 0;
  const healthy = at(100), mid = at(64), justBelow = at(59), hurt = at(25);
  console.log(`ct-0 tasks over ${SEEDS.length} rounds at HP 100/64/59/25: ${healthy}/${mid}/${justBelow}/${hurt}`);
  assert.ok(healthy > 0, 'the healthy CT was never sent forward; the test checked nothing');
  assert.ok(hurt < healthy, `a 25 HP CT went forward ${hurt} times against ${healthy} at full HP`);
  assert.ok(justBelow >= hurt && mid >= justBelow, `not monotone in HP: ${mid} (64) / ${justBelow} (59) / ${hurt} (25)`);
  assert.ok(justBelow > 0, 'a 59 HP CT was never sent: the old HP gate is still acting');
});

test('3. three living CTs can still send someone forward, but less often than five', () => {
  const five = tally(squad(.85)), three = tally(squad(.85).slice(0, 3));
  console.log(`tasks with 5 / 3 CTs: ${five.tasks} / ${three.tasks}`);
  assert.ok(three.tasks > 0, 'three CTs never sent anyone forward: the headcount gate is still acting');
  assert.ok(three.tasks / 3 < five.tasks / 5, `per player, three CTs pushed ${three.tasks / 3} against ${five.tasks / 5} for five`);
});

test('4. a forward-minded caller pairs more often than a passive one, and nobody is paired when every lean is low', () => {
  const bold = tally(squad(.85), { callerTendencies: caller(90) }), timid = tally(squad(.2), { callerTendencies: caller(15) });
  console.log(`pairs bold / timid: ${bold.pairs} / ${timid.pairs}`);
  assert.ok(bold.pairs > timid.pairs, `bold ${bold.pairs} vs timid ${timid.pairs}`);
  assert.equal(timid.pairs, 0, 'a passive squad with a passive caller still paired');
});
