// Owner, 2026-12-11: the Arco del Palazzo between the Town Hall and the clerks' wing is gone, the Town Hall is one
// solid block over the arch's width, and the house behind it (port-customs-west) is removed. Porta Civica is the CT
// way onto A, past the A firebox crates (moved 1.2 m south so the gate's pocket opens onto the site).
import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, StandardMaterial } from '@babylonjs/core';
import { getFontessaExhibitionRuntime } from './fps/fpsLiveMap.ts';
import { FONTESSA_PORTA_CIVICA } from './fps/fpsFontessaAHeaven.ts';
import { buildLiveScenery } from './fps/fpsLiveScenery.ts';
import { LiveSurfaceLibrary } from './fps/fpsLiveGraphics.ts';

const map = getFontessaExhibitionRuntime();
const { spawns, sites } = map.definition;
/** The former lane between the hall (old east wall x -21.25) and `a-screen` (x -18.2), z 26.4..37. */
const LANE = { minX: -21.25, maxX: -18.2, minZ: 26.4, maxZ: 37 };
/** The removed house's footprint. */
const HOUSE = { minX: -20.5, maxX: -15.5, minZ: 38.5, maxZ: 43.5 };
const laneX = (LANE.minX + LANE.maxX) / 2;
const north = { x: laneX, z: 39.2 }, south = { x: laneX, z: 24.6 };
const at = (p, y) => ({ x: p.x, y, z: p.z });

test('1. The old arch lane is solid, drawn and closed from both sides', () => {
  for (const z of [27.5, 31, 34.5]) assert.equal(map.walkable({ x: laneX, z }), false, `lane at z=${z} is not walkable`);
  assert.ok(map.walkable(north) && map.walkable(south), 'both approaches to the old lane are walkable');
  assert.equal(map.movementSegmentClear(north, south), false, 'no walk through north to south');
  assert.equal(map.movementSegmentClear(south, north), false, 'no walk through south to north');
  for (const y of [1.08, 1.6]) {
    assert.equal(map.sightline(at(north, y), at(south, y), 0, 0), false, `no sight north to south at ${y} m`);
    assert.equal(map.sightline(at(south, y), at(north, y), 0, 0), false, `no sight south to north at ${y} m`);
    for (const [a, b] of [[north, south], [south, north]]) {
      const opaque = map.wallIntersections(at(a, y), at(b, y)).filter(h => !h.wall.bulletPenetration);
      assert.ok(opaque.length > 0, `a bullet at ${y} m is stopped from ${a.z} to ${b.z}`);
    }
  }
  // The block that fills the lane is a drawn solid (the viewer draws definition.solids) covering the whole width.
  const block = map.definition.solids.find(s => s.id === 'a-heaven-hall-main-block');
  assert.ok(block && block.minX <= LANE.minX && block.maxX >= LANE.maxX - .01 && block.minZ <= LANE.minZ && block.maxZ >= LANE.maxZ,
    'the hall block spans the old lane');
  const ids = [...map.definition.solids, ...map.collisionSolids].map(s => s.id);
  assert.ok(!ids.some(id => /arco-palazzo/.test(id)), 'no arch solid or arch fill remains');
  assert.ok(!map.definition.tactical.chokes.some(c => /Arco/.test(c.name)), 'no Arco choke remains');
});

test('2. Porta Civica carries the CT route onto A in both directions', () => {
  const gate = { x: FONTESSA_PORTA_CIVICA.face + FONTESSA_PORTA_CIVICA.depth / 2, z: (FONTESSA_PORTA_CIVICA.from + FONTESSA_PORTA_CIVICA.to) / 2 };
  for (const [from, to] of [[spawns.defenders, sites.A], [sites.A, spawns.defenders]]) {
    const length = map.pathLength(from, to);
    assert.ok(length < 36, `CT spawn and A are ${length.toFixed(1)} m apart (was 31.1 m through the arch)`);
    const path = [from, ...map.findPath(from, to)];
    const nearGate = path.some((p, i) => i > 0 && segmentDistance(gate, path[i - 1], p) < 1.2);
    assert.ok(nearGate, `the route ${JSON.stringify(from)} -> ${JSON.stringify(to)} passes through Porta Civica`);
  }
  // Inside the gate, the pocket drains south past the firebox crates into the courtyard.
  const pocket = { x: -16.8, z: 28.1 }, courtyard = { x: -19.5, z: 25.1 };
  assert.ok(map.walkable({ x: -16.9, z: 25.6 }), 'the lane between the hall corner and the crates is walkable');
  assert.ok(map.pathLength(pocket, courtyard) < 6 && map.pathLength(courtyard, pocket) < 6, 'pocket and courtyard connect directly');
});

test('3. The house behind the hall is gone in collision and in the drawn scenery', () => {
  const inner = { minX: HOUSE.minX + .3, maxX: HOUSE.maxX - .3, minZ: HOUSE.minZ + .3, maxZ: HOUSE.maxZ - .3 };
  const blocking = map.collisionSolids.filter(s => s.minX < inner.maxX && s.maxX > inner.minX && s.minZ < inner.maxZ
    && s.maxZ > inner.minZ && (s.baseY ?? 0) < 5 && s.height > .3);
  assert.deepEqual(blocking.map(s => s.id), [], 'no collision solid stands on the old footprint');
  for (let x = inner.minX; x <= inner.maxX; x += 1) for (let z = inner.minZ; z <= inner.maxZ; z += 1) {
    assert.ok(map.walkable({ x, z }) && Math.abs(map.terrain.groundHeight({ x, z })) < .01, `old footprint walkable at street grade (${x}, ${z})`);
  }
  const engine = new NullEngine();
  engine.createCanvas = (width, height) => ({ width, height, getContext: () => new Proxy({}, {
    get: (_, key) => key === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h })
      : key === 'measureText' ? t => ({ width: t.length * 20 })
      : key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {},
  }) });
  const scene = new Scene(engine), materials = new Map();
  const material = hex => { if (!materials.has(hex)) materials.set(hex, new StandardMaterial(hex, scene)); return materials.get(hex); };
  buildLiveScenery(scene, material, new LiveSurfaceLibrary(scene), { batch: false, exhibition: true });
  // Vertices, not bounding boxes: merged map-wide batches (the foliage) have boxes that span the whole map.
  const standing = scene.meshes.filter(mesh => {
    if (!mesh.isEnabled() || mesh.getTotalVertices() === 0) return false;
    mesh.computeWorldMatrix(true);
    const b = mesh.getBoundingInfo().boundingBox;
    if (b.minimumWorld.x >= inner.maxX || b.maximumWorld.x <= inner.minX || b.minimumWorld.z >= inner.maxZ || b.maximumWorld.z <= inner.minZ
      || b.maximumWorld.y <= .3 || b.minimumWorld.y >= 5) return false;
    const positions = mesh.getVerticesData('position'), world = mesh.getWorldMatrix().asArray();
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
      const wx = world[0] * x + world[4] * y + world[8] * z + world[12];
      const wy = world[1] * x + world[5] * y + world[9] * z + world[13];
      const wz = world[2] * x + world[6] * y + world[10] * z + world[14];
      if (wx > inner.minX && wx < inner.maxX && wz > inner.minZ && wz < inner.maxZ && wy > .3 && wy < 5) return true;
    }
    return false;
  }).map(mesh => mesh.name);
  scene.dispose(); engine.dispose();
  assert.deepEqual(standing, [], 'no scenery mesh stands on the old footprint');
});

function segmentDistance(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2)) : 0;
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
}
