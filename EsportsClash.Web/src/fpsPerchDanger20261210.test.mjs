// Wave 2 increment 4, step 1 (P8.1, docs/data/fps-ai-wave1-20261210/bands/README.md): a perch's danger is measured where
// the body stands, on the crate top, not at the nearest floor node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { livePositionDanger } from './fps/fpsLivePositionDanger.ts';

const map = getLiveMapRuntime('fontessa');
const origin = map.definition.spawns.attackers;

test('1. on walkable floor, giving the floor height changes nothing', () => {
  const site = map.definition.sites.A;
  const floorPoints = map.navNodes.filter(n => Math.hypot(n.x - site.x, n.z - site.z) < 9 && map.walkable(n)).slice(0, 6);
  assert.ok(floorPoints.length >= 3);
  for (const n of floorPoints) {
    const c = { x: Math.round(n.x / .25) * .25, z: Math.round(n.z / .25) * .25, level: n.level };
    if (!map.walkable(c)) continue;
    assert.equal(livePositionDanger(map, c, origin, false, map.terrain.groundHeight(c)).danger, livePositionDanger(map, c, origin).danger);
  }
});

test('2. a crate-top perch is scored on its top, not at the floor node beside it', () => {
  const perches = map.jumpablePerches.filter(perch => !map.walkable(perch.top));
  assert.ok(perches.length >= 3, `only ${perches.length} perch tops are off the walkable floor`);
  let differ = 0;
  for (const perch of perches) {
    const top = livePositionDanger(map, perch.top, origin, false, perch.height);
    const snapped = livePositionDanger(map, perch.top, origin);
    assert.ok(Number.isFinite(top.danger));
    if (Math.abs(top.danger - snapped.danger) > 1e-9) differ++;
  }
  assert.ok(differ >= Math.ceil(perches.length / 2), `only ${differ} of ${perches.length} perches changed when scored on the top`);
});

test('3. perch choice is scored, not rotated by round and slot (source)', async () => {
  const { readFileSync } = await import('node:fs');
  const body = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const start = body.indexOf('private selectPerchForHold('), end = body.indexOf('\n  private ', start + 1);
  const fn = body.slice(start, end);
  assert.ok(!/this\.round\s*\+\s*p\.slot/.test(fn), 'the perch is still picked by (round + slot)');
  assert.match(fn, /this\.threatDanger\(p, perch\.top, false, perch\.height\)/, 'perch danger is not measured at the perch height');
});
