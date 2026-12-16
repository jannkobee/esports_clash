import test from 'node:test';
import assert from 'node:assert/strict';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { liveTacticalPlays, rankLiveTacticalPlays } from './fps/fpsLiveTacticalMind.ts';

const map = getLiveMapRuntime('fontessa');
const { sites, spawns } = map.definition;
const eye = p => map.terrain.groundHeight(p) + 1.55;
const plays = side => liveTacticalPlays(map, spawns.defenders, { pockets: [] }, side);

test('a defender sees the point each hold and approach check watches, and attackers pass it first', () => {
  const held = plays('defend').filter(p => p.kind === 'hold' || p.key.startsWith('info:'));
  for (const site of ['A', 'B']) for (const kind of ['hold', 'information']) {
    assert.ok(held.some(p => p.kind === kind && p.key.includes(`:${site}:`)), `${site} has ${kind} plays`);
  }
  for (const p of held) {
    assert.ok(map.sightline(p.point, p.watch, map.terrain.groundHeight(p.point) + 1.6, eye(p.watch)), `${p.key} faces something solid`);
    assert.ok(map.pathLength(spawns.attackers, p.watch) < map.pathLength(spawns.attackers, p.point),
      `${p.key} looks away from where attackers arrive`);
  }
});

test('attackers checking the same approach look into the site', () => {
  const checks = plays('attack').filter(p => p.key.startsWith('info:'));
  assert.ok(checks.length);
  for (const p of checks) assert.deepEqual(p.watch, sites[p.key.split(':')[1]], p.key);
});

for (const mapId of ['fontessa']) {
  test(`${mapId} site and Mid observations score reachable positions and change visible angles with evidence`, () => {
    const runtime = getLiveMapRuntime(mapId);
    const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const eyeHeight = point => runtime.terrain.groundHeight(point) + 1.55;
    const origin = runtime.definition.spawns.attackers;
    const belief = { pockets: [], pressureAt: () => 0 };
    for (const area of ['A', 'Mid', 'B']) {
      const candidates = liveTacticalPlays(runtime, origin, belief, 'attack').filter(play => play.area === area && play.observationWatches);
      assert.ok(candidates.length > 1, `${area} has competing observation positions`);
      for (const { point, observationWatches } of candidates) {
        assert.ok(Number.isFinite(runtime.pathLength(origin, point)), 'observation position is reachable');
        for (const watch of observationWatches) assert.ok(runtime.sightline(point, watch, runtime.terrain.groundHeight(point) + 1.6, eyeHeight(watch)));
      }
      const play = candidates.find(candidate => candidate.observationWatches.some(watch => distance(watch, candidate.watch) > 10));
      assert.ok(play);
      const [first, second] = [play.watch, play.observationWatches.find(watch => distance(watch, play.watch) > 10)];
      const select = toward => rankLiveTacticalPlays([play], {
        actor: { ...play.point, hp: 100, weapon: 'ak47' }, allies: [], belief: { ...belief, pressureAt: point => distance(point, toward) < 1 ? 1 : 0 },
        routeTo: () => ({ path: [], seconds: 0, exposure: 0 }), baseValue: () => 0, remaining: 60, initiative: .5, discipline: .5, crossfire: .5,
      }, runtime)[0].play.watch;
      assert.ok(distance(select(first), first) < distance(select(first), second), `${area} looks toward the first credible lane`);
      assert.ok(distance(select(second), second) < distance(select(second), first), `${area} reselects when evidence shifts lanes`);
    }
  });
}
