import test from 'node:test';
import assert from 'node:assert/strict';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { distance } from './fps/fpsLiveMap.ts';
import { sameWatchDirection, visibleWatchOffset, watchHeight, querySimulationSightline } from './fps/fpsLiveSimulationCore.ts';
import { selectComplementaryWatchPoint } from './fps/fpsSpatialAwareness.ts';

function setup(mapId, seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `angle-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 72, sniping: 72, entry: 72, utility: 72, positioning: 72, shotcalling: 72 } }));
  const blue = cards.slice(0, 5), red = cards.slice(5);
  const sim = new FpsLiveSimulation(blue, red, seed, createFpsIdentityContext(blue, red), { mapId });
  Object.assign(sim, { phase: 'live', time: 25, remaining: 90 });
  return sim;
}
const yaw = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const delta = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function place(sim, p, at, toward) {
  const ground = sim.map.terrain.groundHeight(at);
  Object.assign(p, { ...at, level: at.level, groundY: ground, jumpY: ground, crouch: false, speed: 0, path: [],
    yaw: yaw(at, toward), pitch: Math.atan2(watchHeight(sim.map, toward) - ground - 1.6, distance(at, toward)),
    aimFocus: undefined, anticipation: undefined, underFireAt: -100, contactAt: -100, blinded: 0, hp: 100 });
}

test('level, pitch and bearing distinguish views even when planar coordinates match', () => {
  const from = { x: 0, z: 0 }, a = { x: 0, z: 5 };
  assert.ok(sameWatchDirection(from, 1.6, a, 1.55, { ...a, x: .04 }, 1.55));
  assert.ok(!sameWatchDirection(from, 1.6, a, 1.55, { ...a, level: 'upper' }, 1.55));
  assert.ok(!sameWatchDirection(from, 1.6, a, 1.55, a, 2.8));
  assert.ok(!sameWatchDirection(from, 1.6, a, 1.55, { ...a, x: 1 }, 1.55));
});

test('a prepared ray stays put in open space and moves only to a visible side of a narrow opening', () => {
  assert.equal(visibleWatchOffset(8, .7, () => true), 0);
  for (const sign of [-1, 1]) {
    const open = angle => sign * Math.tan(angle) * 8 > .12;
    assert.ok(open(visibleWatchOffset(8, .7, open)));
  }
  assert.equal(visibleWatchOffset(8, .7, () => false), 0);
  const distantOpening = offset => Math.abs(.035 + offset) < .01;
  assert.ok(distantOpening(visibleWatchOffset(36, .7, distantOpening)));
});

for (const mapId of ['fontessa']) {
  test(`${mapId} close contact updates replace a stale direction without disturbing small corrections`, () => {
    const sim = setup(mapId, 101), map = sim.map;
    const p = sim.actors.find(a => !a.attacking);
    for (const a of sim.actors) a.hp = 0;
    for (const area of ['A', 'Mid', 'B']) {
      let tested = false;
      for (const at of map.navNodes.filter(n => map.intelArea(n) === area)) {
        const near = map.navNodes.filter(n => distance(at, n) > 2 && distance(at, n) < 4 &&
          querySimulationSightline(map, sim.destructibles.values(), at, n, map.terrain.groundHeight(at) + 1.6, watchHeight(map, n)));
        const pair = a => near.find(b => distance(a, b) <= 1.5 && delta(yaw(at, a), yaw(at, b)) > Math.PI / 12);
        const a = near.find(pair);
        if (!a) continue;
        const b = pair(a);
        place(sim, p, at, a);
        p.contact = a;
        p.contactAt = sim.time;
        sim.preAim(p, true);
        const before = p.aimFocus;
        assert.equal(before.source, 'contact');
        sim.time += 1;
        p.contact = b;
        p.contactAt = sim.time;
        sim.preAim(p, true);
        assert.notEqual(p.aimFocus, before);
        assert.ok(delta(yaw(at, b), yaw(at, p.aimFocus.point)) < .001);
        const stable = p.aimFocus;
        const error = p.preparedError;
        sim.time += 1;
        sim.preAim(p, true);
        assert.equal(p.aimFocus, stable);
        assert.equal(p.preparedError, error);
        assert.ok(stable.until > sim.time);
        tested = true;
        break;
      }
      assert.ok(tested, area);
    }
  });

  test(`${mapId} only visible, attended checks count and coverage expires on interruption`, () => {
    const sim = setup(mapId, 202), map = sim.map;
    const [p, viewer] = sim.actors;
    for (const level of new Set(map.navNodes.map(n => n.level ?? 'street'))) {
      const at = map.navNodes.find(n => (n.level ?? 'street') === level &&
        map.navNodes.some(b => distance(n, b) > 4 && distance(n, b) < 9 &&
          querySimulationSightline(map, sim.destructibles.values(), n, b, map.terrain.groundHeight(n) + 1.6, watchHeight(map, b))));
      const w = map.navNodes.find(b => distance(at, b) > 4 && distance(at, b) < 9 &&
        querySimulationSightline(map, sim.destructibles.values(), at, b, map.terrain.groundHeight(at) + 1.6, watchHeight(map, b)));
      place(sim, p, at, w);
      const id = 'check-' + level;
      Object.assign(p, { clearPoint: w, clearId: id, clearUntil: sim.time + 1, watchPoint: w, observedWatch: undefined });
      const coverage = () => sim.toldMates(viewer, [p])[0].coverage;
      assert.equal(coverage(), 0);
      const original = p.pitch;
      p.pitch += .5;
      sim.sampleWatch(p);
      assert.ok(!p.cleared.has(id));
      p.pitch = original;
      p.blinded = 1;
      sim.sampleWatch(p);
      assert.ok(!p.cleared.has(id));
      p.blinded = 0;
      sim.smokes = [{ id: 1, x: (at.x + w.x) / 2, z: (at.z + w.z) / 2, y: p.jumpY + 1.5, radius: 4, startedAt: 20, expires: 40 }];
      sim.sampleWatch(p);
      assert.ok(!p.cleared.has(id));
      sim.smokes = [];
      p.clearUntil = 0;
      sim.sampleWatch(p);
      assert.ok(!p.cleared.has(id));
      Object.assign(p, { clearId: id, clearUntil: sim.time + 1 });
      sim.sampleWatch(p);
      assert.equal(p.cleared.get(id), sim.time);
      assert.ok(coverage() > .9);
      p.yaw += Math.PI;
      assert.equal(coverage(), 0);
      p.yaw -= Math.PI;
      sim.time += 2;
      assert.equal(coverage(), 0);
    }
  });
}

test('the planned lane alone cannot displace an incumbent while actual coverage can', () => {
  const actor = { id: 'a', x: 26, z: -46, slot: 0 };
  const main = { x: 22, z: -54 }, other = { x: 31, z: -55 };
  const mate = { id: 'b', x: 28, z: -46, watchPoint: main };
  const choose = patch => selectComplementaryWatchPoint({ actor, site: 'A', entries: [main, other], mates: [{ ...mate, ...patch }] });
  assert.deepEqual(choose({}), main);
  assert.deepEqual(choose({ coverage: 1, yaw: yaw(mate, main) }), other);
  assert.deepEqual(choose({ coverage: 1, yaw: yaw(mate, main) + Math.PI }), main);
});
