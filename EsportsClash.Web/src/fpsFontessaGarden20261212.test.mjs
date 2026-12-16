import test from 'node:test';
import assert from 'node:assert/strict';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import {
  FONTESSA_GARDEN_CUT_HOLES, FONTESSA_GARDEN_NAV_RUNS, FONTESSA_GARDEN_RADIAL_SHAPES, GARDEN_COURT, GARDEN_COURT_WALLS, GARDEN_GATE, GARDEN_PERGOLA, GARDEN_STAIRS,
} from './fps/fpsFontessaGardenLayout.ts';

const map = getLiveMapRuntime('fontessa');
const within = (p, r) => p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ;

test('both flights, the gate and the pergola walk are open in both directions', () => {
  const middle = (GARDEN_GATE.from + GARDEN_GATE.to) / 2, walk = (GARDEN_PERGOLA.westX + GARDEN_PERGOLA.eastX) / 2;
  const runs = [...FONTESSA_GARDEN_NAV_RUNS, [{ x: -16.8, z: middle }, { x: -19.2, z: middle }], [{ x: walk, z: -23.8 }, { x: walk, z: -11.2 }]];
  for (const run of runs) for (let i = 1; i < run.length; i++) {
    for (const [a, b] of [[run[i - 1], run[i]], [run[i], run[i - 1]]]) {
      assert.ok(map.movementSegmentClear(a, b), `${JSON.stringify(a)} to ${JSON.stringify(b)}`);
    }
  }
  assert.ok(map.terrain.groundHeight({ x: GARDEN_COURT.x - 4, z: GARDEN_COURT.z }) < -.8, 'the court is sunk');
});

test('the drawn ring wall and cheeks stop a shot below their coping, and the lawn is cut inside them', () => {
  for (const path of [...GARDEN_COURT_WALLS, ...GARDEN_STAIRS.flatMap(s => s.cheeks)]) for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], length = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / length, nz = (b.x - a.x) / length;
    const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    const from = { x: x - nx * .5, z: z - nz * .5, y: .3 }, to = { x: x + nx * .5, z: z + nz * .5, y: .3 };
    assert.ok(map.wallIntersections(from, to).length, `gap in the wall at ${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
  // The lawn's depth bias draws it through a wall face that it reaches, so it must end behind that face.
  for (let i = 0; i < 360; i++) {
    const a = i * Math.PI / 180, p = { x: GARDEN_COURT.x + Math.cos(a) * (GARDEN_COURT.radius + .1), z: GARDEN_COURT.z + Math.sin(a) * (GARDEN_COURT.radius + .1) };
    assert.ok(FONTESSA_GARDEN_CUT_HOLES.some(r => within(p, r)), `lawn inside the court wall at ${i} degrees`);
  }
});

test('the eye-level index finds the same walls as a full search', () => {
  const boxes = map.collisionSolids.filter(w => !map.definition.radialShapesById[w.id]);
  const radial = new Set(Object.keys(map.definition.radialShapesById));
  for (const id of Object.keys(FONTESSA_GARDEN_RADIAL_SHAPES)) assert.ok(radial.has(id), id);
  let seed = 7, lines = 0, met = 0;
  const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  for (; lines < 400; lines++) {
    const a = { x: -40 + random() * 78, z: -49 + random() * 95, y: 1.02 + random() * 1.3 }, b = { x: a.x + (random() - .5) * 40, z: a.z + (random() - .5) * 40, y: 1.02 + random() * 1.3 };
    const hit = w => {
      let enter = 0, exit = 1;
      for (const [o, d, min, max] of [[a.x, b.x - a.x, w.minX, w.maxX], [a.z, b.z - a.z, w.minZ, w.maxZ], [a.y, b.y - a.y, w.baseY ?? 0, w.height]]) {
        const s = (min - o) / d, t = (max - o) / d;
        enter = Math.max(enter, Math.min(s, t)); exit = Math.min(exit, Math.max(s, t));
      }
      return enter < exit;
    };
    const full = boxes.filter(hit).map(w => w.id).sort(), found = map.wallIntersections(a, b).map(h => h.wall.id).filter(id => !radial.has(id)).sort();
    assert.deepEqual(found, full); met += full.length;
  }
  assert.ok(met > 400, 'the lines must meet walls');
});
