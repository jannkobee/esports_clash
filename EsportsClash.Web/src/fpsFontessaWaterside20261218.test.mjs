import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, StandardMaterial, Vector3, VertexBuffer } from '@babylonjs/core';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { FONTESSA_EXPANDED_SOLIDS } from './fps/fpsFontessaExpansion.ts';
import { GARDEN_CONSERVATORIES } from './fps/fpsFontessaGardenLayout.ts';
import {
  WATERSIDE_COUNTRY_CANAL, WATERSIDE_CULVERT, WATERSIDE_SHED, WATERSIDE_SHOP, WATERSIDE_SHOP_GATE_LEAVES, WATERSIDE_SLUICE,
} from './fps/fpsFontessaWaterside.ts';
import { buildLiveScenery } from './fps/fpsLiveScenery.ts';
import { LiveSurfaceLibrary } from './fps/fpsLiveGraphics.ts';
import { auditVisualCollision } from './fps/fpsVisualCollisionAudit.ts';

// Garden and canal redesign (owner, 2026-12-18): the Sluice House replaces the leftmost bridge,
// a walk-through flower shop opens onto the pergola bridge, a potting shed replaces the gate
// conservatory and the canal runs on west out of bounds.
const map = getLiveMapRuntime('fontessa');
const P = (x, z) => ({ x, z });
const sl = WATERSIDE_SLUICE;
const hitsWaterside = (a, b) => map.wallIntersections(a, b).filter((h) => h.wall.id.startsWith('waterside-'));

test('Sluice House: the crossing goes through the house by its offset doors', () => {
  for (const [x, z] of [[-28.8, -2], [-27.7, 0.1], [-26.6, 3.3]]) {
    assert.equal(map.walkable(P(x, z)), true, `inside the Sluice House (${x}, ${z}) is walkable`);
    assert.equal(map.terrain.riverWater(P(x, z)), false, `the Sluice House deck at (${x}, ${z}) is not water`);
    assert.ok(Math.abs(map.terrain.groundHeight(P(x, z))) < 0.05, 'the deck is level with the quays');
  }
  for (const z of [0.3]) for (const x of [sl.minX - 3, sl.maxX + 2]) assert.equal(map.terrain.riverWater(P(x, z)), true, `the canal continues at x ${x}`);
  const from = P(-28.8, -5), to = P(-26.6, 6), length = map.pathLength(from, to);
  assert.ok(Number.isFinite(length) && length < 16, `garden to north quay through the house: ${length}`);
  const path = map.findPath(from, to);
  assert.ok(path.some((p) => p.x > sl.minX && p.x < sl.maxX && p.z > sl.minZ && p.z < sl.maxZ), 'the route enters the house');
  assert.equal(map.movementSegmentClear(from, to), false, 'the offset doors do not line up');
});

test('Sluice House: offset doors and walls stop a straight sightline, the outward arcade stays open', () => {
  assert.equal(map.sightline(P(-28.8, -3.6), P(-26.6, 5)), false, 'garden door to quay door');
  assert.equal(map.sightline(P(-28.8, -2.3), P(-26.6, 3.7)), false, 'door to door from inside');
  assert.ok(hitsWaterside({ x: -27.7, z: -6, y: 1.4 }, { x: -27.7, z: 0, y: 1.4 }).length > 0, 'the garden-facing wall blocks a shot');
  assert.equal(map.sightline(P(-37.5, 1.1), P(-28.5, 0.5)), true, 'the west arcade is open at eye level');
  assert.ok(hitsWaterside({ x: -33, z: 1.1, y: 0.6 }, { x: -28.5, z: 0.5, y: 0.6 }).length > 0, 'the arcade sill blocks a low shot');
  assert.equal(map.walkable(P(-25.6, 0.3)), false, 'the maintenance alcove is filled by the mechanism');
});

test('Flower shop: walk-through to the pergola bridge, with reachable room and store', () => {
  const pergola = P(-17.85, -15), bridge = P(-18.5, 5);
  const route = map.findPath(pergola, bridge), length = map.pathLength(pergola, bridge);
  assert.ok(length < 24, `the pergola bridge is a direct route through the shop: ${length}`);
  assert.ok(route.some((p) => p.z > WATERSIDE_SHOP.minZ && p.z < WATERSIDE_SHOP.maxZ && Math.abs(p.x - (WATERSIDE_SHOP.passage.minX + WATERSIDE_SHOP.passage.maxX) / 2) < 1),
    'the route uses the passage');
  assert.equal(map.sightline(P(-18.5, 0), P(-18.5, -12)), true, 'the passage gives a sightline');
  assert.ok(map.pathLength(P(-24, -4.6), P(-21.2, -5)) < 6, 'the shop room is reachable from the garden');
  assert.ok(map.pathLength(P(-18.5, -5.3), P(-16.4, -5)) < 4, 'the store is reachable from the passage');
  assert.equal(map.sightline(P(-24, -6.5), P(-21, -6.5)), false, 'the shop wall hides the room from the garden');
  for (const z of [-1.95, 0, 2.6]) assert.equal(map.walkable(P(-18.5, z)), true, `the pergola keeps the deck clear at z ${z}`);
  assert.ok(WATERSIDE_SHOP.maxX > WATERSIDE_SHOP.minX);
});

test('Flower shop gates: four timber leaves, mostly closed, cut the A site to garden sightlines', () => {
  assert.equal(WATERSIDE_SHOP_GATE_LEAVES.length, 4, 'two leaves at each entrance');
  const inShop = (z) => z > WATERSIDE_SHOP.minZ && z < WATERSIDE_SHOP.maxZ;
  for (const leaf of WATERSIDE_SHOP_GATE_LEAVES) {
    const mid = { x: leaf.x + leaf.dx * leaf.length / 2, z: leaf.z + leaf.dz * leaf.length / 2 };
    const across = (d) => ({ x: mid.x - leaf.dz * d, z: mid.z + leaf.dx * d });
    assert.equal(map.movementSegmentClear(across(-0.45), across(0.45)), false, `${leaf.id} blocks movement`);
    const shot = map.wallIntersections({ ...across(-1), y: 1.3 }, { ...across(1), y: 1.3 }).filter((h) => h.wall.id.startsWith(leaf.id));
    assert.ok(shot.length > 0 && shot.every((h) => h.wall.surface === 'wood' && h.wall.bulletPenetration > 0), `${leaf.id}: a shot meets penetrable timber`);
    const tip = { x: leaf.x + leaf.dx * leaf.length, z: leaf.z + leaf.dz * leaf.length };
    if (inShop(tip.z)) for (const open of [WATERSIDE_SHOP.roomDoor, WATERSIDE_SHOP.storeOpening])
      assert.ok(tip.z < open.from - 0.05 || tip.z > open.to + 0.05, `${leaf.id} clears the side opening at z ${open.from}..${open.to}`);
  }
  const x = (WATERSIDE_SHOP.passage.minX + WATERSIDE_SHOP.passage.maxX) / 2;
  assert.equal(map.movementSegmentClear(P(x, WATERSIDE_SHOP.minZ - 2), P(x, WATERSIDE_SHOP.maxZ + 1)), false, 'no straight walk through the slots');
  assert.equal(map.sightline(P(x, -12), P(x, 0)), false, 'no straight view down the passage');
  // Owner goal: no line of sight from A site into the garden through the shop (eye height, 1 m grid).
  const a = map.definition.sites.A, fromA = [], garden = [];
  for (let dx = -7; dx <= 7; dx++) for (let dz = -7; dz <= 7; dz++) {
    const p = P(a.x + dx, a.z + dz);
    if (Math.hypot(dx, dz) <= 7 && map.walkable(p)) fromA.push(p);
  }
  for (let gx = -26; gx <= -14; gx++) for (let gz = -22; gz <= -9; gz++) if (map.walkable(P(gx, gz))) garden.push(P(gx, gz));
  // Only lines that cross the shop through its passage (lines elsewhere are other buildings' business).
  const midZ = (WATERSIDE_SHOP.minZ + WATERSIDE_SHOP.maxZ) / 2, open = [];
  const viaPassage = (p, q) => {
    const t = (midZ - q.z) / (p.z - q.z), cx = q.x + (p.x - q.x) * t;
    return t > 0 && t < 1 && cx > WATERSIDE_SHOP.passage.minX && cx < WATERSIDE_SHOP.passage.maxX;
  };
  let through = 0;
  for (const p of fromA) for (const q of garden) if (viaPassage(p, q)) {
    through++;
    if (map.sightline(p, q)) open.push(`${p.x},${p.z}->${q.x},${q.z}`);
  }
  assert.ok(through > 100, `the sample has lines through the passage: ${through}`);
  assert.ok(fromA.length > 20 && garden.length > 40, 'the sample covers both areas');
  assert.deepEqual(open.slice(0, 5), [], `${open.length} A site to garden sightlines`);
});

test('Culvert and country canal: the west lane stays dry and the water runs on out of bounds', () => {
  const lane = P((WATERSIDE_CULVERT.minX + WATERSIDE_CULVERT.parapet.minX) / 2, 0.3);
  assert.equal(map.walkable(lane), true, 'the culvert deck is walkable');
  assert.equal(map.terrain.riverWater(lane), false, 'the culvert deck is dry');
  assert.ok(map.pathLength(P(-38.45, -5.3), P(-38.65, 7)) < 14, 'the west lane crosses the culvert');
  assert.equal(map.terrain.riverWater(P(WATERSIDE_COUNTRY_CANAL.minX + 4, 0.3)), true, 'the canal reaches the countryside');
});

test('Potting shed replaces the gate conservatory', () => {
  assert.deepEqual(GARDEN_CONSERVATORIES.map((c) => c.id), ['west']);
  const ids = FONTESSA_EXPANDED_SOLIDS.map((s) => s.id);
  assert.ok(!ids.some((id) => /conservatory-gate|greenhouse-gate/.test(id)), 'no gate conservatory solids remain');
  assert.ok(ids.includes('waterside-shed'), 'the shed is solid');
  const c = P((WATERSIDE_SHED.minX + WATERSIDE_SHED.maxX) / 2, (WATERSIDE_SHED.minZ + WATERSIDE_SHED.maxZ) / 2);
  assert.equal(map.walkable(c), false, 'the shed blocks movement');
  assert.ok(map.pathLength(P(-15.5, -38.1), P(-20.2, -38.1)) < 6, 'the forecourt still opens into the garden');
});

test('Scenery: roofs face outward and close, cut away, and the audit finds nothing at the waterside', () => {
  const engine = new NullEngine();
  engine.createCanvas = (width, height) => ({ width, height, getContext: () => new Proxy({}, { get: (_, key) => key === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : key === 'measureText' ? (t) => ({ width: t.length * 20 }) : key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {} }) });
  const scene = new Scene(engine), mats = new Map();
  const material = (hex) => { if (!mats.has(hex)) mats.set(hex, new StandardMaterial(hex, scene)); return mats.get(hex); };
  buildLiveScenery(scene, material, new LiveSurfaceLibrary(scene), { batch: false, exhibition: true });
  const roofs = scene.meshes.filter((m) => /^waterside-(sluice|shop|shed)-roof-tiles$/.test(m.name));
  assert.equal(roofs.length, 3, `three tiled roofs: ${roofs.map((m) => m.name)}`);
  for (const mesh of roofs) {
    assert.equal(mesh.metadata?.cutawayRoof, true, `${mesh.name} hides with the cutaway`);
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind), nrm = mesh.getVerticesData(VertexBuffer.NormalKind), idx = mesh.getIndices();
    const at = (arr, i) => new Vector3(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]), key = (i) => [0, 1, 2].map((k) => Math.round(pos[i * 3 + k] * 1e3)).join();
    let against = 0, total = 0, up = 0; const edges = new Map();
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
      const face = Vector3.Cross(at(pos, b).subtract(at(pos, a)), at(pos, c).subtract(at(pos, a))).scale(-1), size = face.length();
      const n = at(nrm, a).add(at(nrm, b)).add(at(nrm, c));
      total += size; if (Vector3.Dot(face, n) < 0) against += size; if (n.y > 0.5) up += size;
      for (const [u, v] of [[a, b], [b, c], [c, a]]) { const e = `${key(u)}|${key(v)}`; edges.set(e, (edges.get(e) ?? 0) + 1); }
    }
    assert.ok(against / total < 0.02, `${mesh.name} faces outward (${(against / total).toFixed(3)})`);
    assert.ok(up / total > 0.3, `${mesh.name} has a sloped top`);
    let open = 0; for (const [e, n] of edges) { const [u, v] = e.split('|'); if ((edges.get(`${v}|${u}`) ?? 0) !== n) open++; }
    assert.equal(open, 0, `${mesh.name} is closed`);
  }
  const audit = auditVisualCollision(scene, map, { rays: 3000, lobs: 1500, seed: 20261218 });
  const near = (p) => p.x < -14 && p.x > -45 && p.z > -36 && p.z < 6;
  const findings = audit.findings.filter((f) => f.mesh.startsWith('waterside') || (near(f.point) && /waterside/.test(f.mesh)));
  assert.deepEqual(findings.map((f) => f.mesh), [], 'no waterside shoot-throughs');
  assert.deepEqual(audit.phantoms.filter((p) => p.collider.includes('waterside')).map((p) => p.collider), [], 'no waterside phantom colliders');
  engine.dispose();
});
