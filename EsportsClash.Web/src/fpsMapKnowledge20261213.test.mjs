// Every bot knows usable ground across the whole map: spots with cover and a lane to watch in every area, surveyed
// during freeze time and offered beside the existing plays (docs/prompt-records.md, 2026-12-13).
import test from 'node:test';
import assert from 'node:assert/strict';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { liveMapSpots, livePositionDangerWeighted, liveSectorCacheSize } from './fps/fpsLivePositionDanger.ts';
import { liveTacticalPlays, prepareLiveMapKnowledge, rankLiveTacticalPlays } from './fps/fpsLiveTacticalMind.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed, mapId) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `mk-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .6 }])),
    teams: { blue: { plan, coach, chemistry }, red: { plan, coach, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles });
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const belief = { pockets: [], pressureAt: () => 0 };
const context = (actor, extra = {}) => ({ actor: { ...actor, hp: 100, weapon: 'ak47' }, allies: [], belief, remaining: 90, initiative: .5,
  discipline: .5, crossfire: .5, baseValue: () => 0, routeTo: () => ({ path: [], seconds: 0, exposure: 0 }), ...extra });

for (const mapId of ['fontessa']) {
  // Runs first on each map: it needs the survey untouched by the on-demand path.
  test(`${mapId}: the whole-map survey finishes inside the first freeze time`, () => {
    const sim = makeSim(101, mapId);
    for (let i = 0; i < 20000 && sim.phase !== 'live'; i++) { sim.step(); sim.drainAudioCues?.(); }
    assert.equal(sim.phase, 'live');
    assert.ok(sim.mapKnowledgeReady, 'the round went live before the survey finished');
    assert.equal(prepareLiveMapKnowledge(sim.map, 0), true);
    const before = liveSectorCacheSize(sim.map);
    for (const node of sim.map.navNodes) livePositionDangerWeighted(sim.map, node, []);
    assert.equal(liveSectorCacheSize(sim.map), before, 'opening play still had a cold navigation cell');
  });

  test(`${mapId}: spots cover every area and are standable, reachable, watching a visible lane with cover a step away`, () => {
    const map = getLiveMapRuntime(mapId), spots = liveMapSpots(map), { attackers, defenders } = map.definition.spawns;
    const eye = p => map.terrain.groundHeight(p) + 1.6;
    for (const area of ['A', 'B', 'Mid']) assert.ok(spots.filter(s => map.intelArea(s.point) === area).length >= 5, `${area} has few spots`);
    assert.deepEqual(new Set(spots.map(s => s.point.level ?? 'street')), new Set(map.navNodes.map(p => p.level ?? 'street')),
      'the survey missed an elevation present in the navigation graph');
    for (const { point, watch, escape, watches } of spots) {
      assert.ok(map.walkable(point));
      assert.ok(Number.isFinite(map.pathLength(attackers, point)) && Number.isFinite(map.pathLength(defenders, point)));
      assert.ok(map.walkable(escape) && distance(point, escape) <= 1.46 && map.movementSegmentClear(point, escape));
      assert.ok(watches.includes(watch));
      for (const direction of watches) {
        assert.ok(distance(point, direction) >= 4 && map.sightline(point, direction, eye(point), map.terrain.groundHeight(direction) + 1.55), 'the watched lane is walled off');
        assert.ok(!map.sightline(direction, escape, eye(direction), eye(escape)), 'the escape leaves the bot in view of the lane');
      }
    }
    for (const side of ['attack', 'defend']) {
      const offered = new Set(map.navNodes.filter((_, i) => i % 25 === 0).flatMap(from => liveTacticalPlays(map, from, belief, side)
        .filter(p => p.key.startsWith('spot:')).map(p => p.area)));
      assert.deepEqual([...offered].sort(), ['A', 'B', 'Mid'], `${side} is offered spots in every area`);
    }
  });

  test(`${mapId}: a surveyed route stays available when it leaves the local shortlist`, () => {
    const map = getLiveMapRuntime(mapId), from = map.definition.spawns.attackers;
    for (const side of ['attack', 'defend']) {
      const local = liveTacticalPlays(map, from, belief, side);
      const far = liveTacticalPlays(map, map.definition.spawns.defenders, belief, side)
        .find(p => p.key.startsWith('spot:') && !local.some(candidate => candidate.key === p.key));
      assert.ok(far, 'the route must be outside the local shortlist');
      const retained = liveTacticalPlays(map, from, belief, side, far.key);
      assert.ok(retained.some(play => play.key === far.key));
      const ranked = rankLiveTacticalPlays(retained, context(from, { retainedKey: far.key, baseValue: p => p.key === far.key ? -10 : 0 }), map);
      assert.ok(ranked.some(row => row.play.key === far.key), 'retention did not survive scoring');
    }
  });

  test(`${mapId}: spots never push an existing play off the shortlist`, () => {
    const map = getLiveMapRuntime(mapId);
    for (const from of [map.definition.spawns.attackers, map.definition.spawns.defenders, map.definition.sites.A, map.definition.sites.B]) {
      const plays = liveTacticalPlays(map, from, belief, 'attack'), ctx = context(from, { baseValue: p => p.contested === undefined ? 0 : 5 });
      const before = rankLiveTacticalPlays(plays.filter(p => p.contested === undefined), ctx, map).map(r => r.play.key);
      const after = rankLiveTacticalPlays(plays, ctx, map).map(r => r.play.key);
      assert.ok(before.length);
      for (const key of before) assert.ok(after.includes(key), `${key} was crowded out`);
      assert.ok(after.some(key => key.startsWith('spot:')), 'a valuable spot is considered');
    }
  });

  test(`${mapId}: contested ground is worth more than ground only one side reaches`, () => {
    const map = getLiveMapRuntime(mapId), from = map.definition.spawns.attackers;
    const play = liveTacticalPlays(map, from, belief, 'attack').find(p => p.key.startsWith('spot:'));
    const score = contested => rankLiveTacticalPlays([{ ...play, contested }], context(from), map)[0].score;
    assert.ok(score(.9) > score(.1));
  });
}

test('an unfinished survey leaves the usual plays available and does no live survey work', () => {
  const map = Object.create(getLiveMapRuntime('fontessa'));
  assert.equal(prepareLiveMapKnowledge(map, 3), false);
  const before = liveSectorCacheSize(map);
  assert.ok(before > 0 && before <= 3);
  const plays = liveTacticalPlays(map, map.definition.spawns.attackers, belief, 'attack');
  assert.ok(plays.some(play => play.kind === 'objective'));
  assert.ok(plays.every(play => !play.key.startsWith('spot:')));
  assert.equal(liveSectorCacheSize(map), before);
});

test('warming every sector leaves sparse lawful threat scores unchanged', () => {
  const runtime = getLiveMapRuntime('fontessa');
  const warm = Object.create(runtime), cold = Object.create(runtime);
  while (!prepareLiveMapKnowledge(warm, 30)) { /* deterministic batches */ }
  for (const node of runtime.navNodes.filter((_, index) => index % 13 === 0)) {
    const weights = Array.from({ length: 12 }, (_, index) => index % 3 === 1 ? 1 : 0);
    assert.deepEqual(livePositionDangerWeighted(warm, node, weights), livePositionDangerWeighted(cold, node, weights));
  }
});
