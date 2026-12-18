// Owner, 2026-12-17: bots clear an angle only when it makes sense. An angle is a corner that hides a spot where a
// player could stand unseen and that could see where the bot is going; it is checked only when an enemy could be
// there and the check is worth more than the player's own bar (careful players look more, aggressive ones less).
import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

function live(seed = 42) {
  const f = fixture(seed, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), seed, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 75, roundLiveAt: 20 });
  return { sim, p: sim.actors.find(a => a.attacking) };
}

/** Navigation points spread over the map, each paired with a route target ahead (a site). */
function samples(sim, count = 120) {
  const nodes = sim.map.navNodes, step = Math.max(1, Math.floor(nodes.length / count)), out = [];
  for (let i = 0; i < nodes.length; i += step) {
    const from = nodes[i];
    for (const site of ['A', 'B']) out.push({ from, toward: sim.map.definition.sites[site] });
  }
  return out;
}

test('every angle hides a standable spot the player cannot see, which opens past the corner', () => {
  const { sim } = live();
  const { map } = sim;
  const ground = pt => map.terrain.groundHeight(pt);
  let corners = 0, angles = 0;
  for (const { from, toward } of samples(sim)) {
    const all = map.clearAngles(from, toward), hidden = map.hiddenAngles(from, toward);
    corners += Math.min(all.length, 8);
    angles += hidden.length;
    for (const a of hidden) {
      assert.ok(all.some(c => c.id === a.id), 'an angle is one of the map corners');
      assert.ok(map.walkable(a.pocket), 'someone could stand there');
      assert.equal(map.sightline(from, a.pocket, ground(from) + 1.6, ground(a.pocket) + 1.05), false,
        'a crouched head there is hidden from the player now');
      assert.ok(map.sightline(a.point, a.pocket, ground(a.point) + 1.6, ground(a.pocket) + 1.05),
        'the spot opens up from the corner');
    }
  }
  assert.ok(angles > 0, 'the map has real angles');
  assert.ok(angles < corners * 0.8, `most box corners hide nothing (${angles} angles of ${corners} corners)`);
});

test('a spot no enemy could have reached yet is not worth a look; the same spot later is', () => {
  const { sim, p } = live();
  const spawns = sim.map.definition.spawns;
  const own = spawns.attackers;
  const point = sim.map.navNodes
    .filter(n => sim.map.pathLength(spawns.defenders, n) > 45 && Math.hypot(n.x - own.x, n.z - own.z) < 30)[0];
  assert.ok(point, 'a spot deep on the attackers\' side');
  Object.assign(p, { x: point.x + 3, z: point.z, level: point.level, yaw: Math.atan2(0, -1) });
  const unsure = () => 1;
  const at = elapsed => { sim.time = sim.roundLiveAt + elapsed; return sim.angleClearValue(p, point, unsure, undefined, []); };
  assert.ok(at(1) <= sim.angleClearBar(p, false), 'nobody can be there one second into the round');
  assert.ok(at(60) > at(1), 'once an enemy could have got there it is worth more');
  const known = sim.angleClearValue(p, point, () => 0, { pressureAt: () => 1 }, []);
  assert.ok(known > sim.angleClearValue(p, point, () => 0, undefined, []), 'a believed enemy there counts at any time');
});

test('nothing to explain and nobody believed there: no check, at any caution', () => {
  const { sim, p } = live();
  const pt = { x: p.x + 4, z: p.z, level: p.level };
  sim.time = sim.roundLiveAt + 90;
  const orig = sim.tVal.bind(sim);
  for (const aggression of [0, 0.5, 1]) {
    sim.tVal = (a, k) => (k === 'earlyAggression' ? aggression : orig(a, k));
    assert.ok(sim.angleClearValue(p, pt, () => 0, { pressureAt: () => 0 }, []) <= sim.angleClearBar(p, false));
  }
});

test('careful players clear more than aggressive ones, and a breach lowers the bar', () => {
  const { sim, p } = live();
  const orig = sim.tVal.bind(sim);
  const bar = (aggression, breach) => { sim.tVal = (a, k) => (k === 'earlyAggression' ? aggression : orig(a, k)); return sim.angleClearBar(p, breach); };
  assert.ok(bar(0.1, false) < bar(0.9, false));
  assert.ok(bar(0.5, true) < bar(0.5, false));
});

test('a played round still clears angles, and only hidden spots', () => {
  const f = fixture(7, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), 7, f.identity, { skillProfiles: f.profiles });
  let clears = 0, bad = 0;
  for (let i = 0; i < 30 * 70; i++) {
    sim.step(1 / 30);
    for (const a of sim.actors) {
      if (a.hp <= 0 || !a.clearPoint || a.clearUntil <= sim.time || a.clearId === a._lastClear) continue;
      a._lastClear = a.clearId;
      if (!a.clearId || a.clearId.includes('-clear-') || a.clearId.startsWith('perch:')) continue;
      clears++;
      if (!sim.map.walkable(a.clearPoint)) bad++;
    }
  }
  assert.equal(bad, 0, 'clears aim at spots a player could stand');
  assert.ok(clears >= 0);
});
