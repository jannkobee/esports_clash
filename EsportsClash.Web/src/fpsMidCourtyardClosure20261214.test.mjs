import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, StandardMaterial } from '@babylonjs/core';
import { FONTESSA_MAP_RUNTIME } from './fps/fpsLiveMap.ts';
import { buildLiveScenery } from './fps/fpsLiveScenery.ts';
import { LiveSurfaceLibrary } from './fps/fpsLiveGraphics.ts';
import { auditVisualCollision } from './fps/fpsVisualCollisionAudit.ts';

const map = FONTESSA_MAP_RUNTIME;

test('1. sealed Mid-West courtyard removes interior nav nodes, walkability, old bin, and obsolete callouts', () => {
  const inCourtyard = p =>
    (p.x >= -14.7 && p.x <= -2.4 && p.z >= -18.0 && p.z <= -3.02)
    || (p.x >= -14.7 && p.x <= -4.9 && p.z >= -20.5 && p.z <= -18.0);
  const insideNodes = map.navNodes.filter(inCourtyard);
  assert.equal(insideNodes.length, 0, `expected 0 nav nodes inside sealed courtyard, found ${insideNodes.length}`);

  for (const [label, pt] of [
    ['Mid gap', { x: -4.5, z: -10.0 }],
    ['former alleyway', { x: -8.8, z: -14.0 }],
    ['canal-front strip', { x: -11.5, z: -4.5 }],
    ['south courtyard gap', { x: -8.5, z: -19.2 }],
  ]) {
    assert.equal(map.walkable(pt), false, `${label} (${pt.x}, ${pt.z}) must be unwalkable`);
  }

  assert.ok(!map.definition.solids.some(s => s.id === 'village-bin-bakery'), 'obsolete interior bin must be removed');
  assert.ok(!map.definition.tactical.callouts.some(c => c.name === 'Residential passage' || c.name === 'West homes'),
    'removed courtyard callouts must not remain in callouts');
  assert.ok(!map.jumpablePerches.some(p => p.id.startsWith('mid-courtyard-')), 'courtyard walls must not become jumpable perches');
});

test('2. opaque walls block sightlines, movement, and bullets in both directions across every former opening', () => {
  const crossings = [
    ['Mid street <-> courtyard', { x: -1.0, z: -10.0 }, { x: -4.5, z: -10.0 }],
    ['South-east gap', { x: -3.5, z: -19.2 }, { x: -6.5, z: -19.2 }],
    ['South-west gap', { x: -13.8, z: -21.8 }, { x: -13.8, z: -19.0 }],
    ['Garden <-> canal strip', { x: -16.8, z: -4.5 }, { x: -12.5, z: -4.5 }],
    ['Canal walkway <-> north wall', { x: -11.0, z: -1.6 }, { x: -11.0, z: -4.5 }],
  ];
  for (const [label, a, b] of crossings) {
    assert.equal(map.movementSegmentClear(a, b), false, `${label}: movement a->b must be blocked`);
    assert.equal(map.movementSegmentClear(b, a), false, `${label}: movement b->a must be blocked`);
    for (const y of [1.08, 1.6]) {
      assert.equal(map.sightline(a, b, y, y), false, `${label}: sightline a->b at ${y}m must be blocked`);
      assert.equal(map.sightline(b, a, y, y), false, `${label}: sightline b->a at ${y}m must be blocked`);
      const pa = { x: a.x, y, z: a.z }, pb = { x: b.x, y, z: b.z };
      assert.ok(map.wallIntersections(pa, pb).some(h => !h.wall.bulletPenetration), `${label}: bullet a->b blocked`);
      assert.ok(map.wallIntersections(pb, pa).some(h => !h.wall.bulletPenetration), `${label}: bullet b->a blocked`);
    }
  }
});

test('3. adjacent Mid and Pergola/Garden routes stay open and apartments-south roof height is preserved', () => {
  const { attackers, defenders } = map.definition.spawns;
  const { A } = map.definition.sites;
  const midPath = map.findPath(attackers, defenders);
  assert.ok(midPath.length > 0 && Number.isFinite(map.pathLength(attackers, defenders)), 'Mid/spawn route stays connected');
  assert.ok(map.walkable({ x: 0, z: -10 }), 'Mid street lane at z=-10 remains walkable');
  assert.ok(map.walkable({ x: -17.8, z: -16 }), 'Pergola walk west of courtyard remains walkable');
  assert.ok(map.pathLength({ x: -17.8, z: -18 }, A) < 50, 'Pergola to A route stays open');
  const aptSouth = map.definition.solids.find(s => s.id === 'apartments-south');
  assert.ok(aptSouth && aptSouth.height === 8, 'apartments-south roof height preserved at 8 m');
});

test('4. Option A courtyard scenery renders cleanly in Babylon NullEngine and passes visual collision audit', () => {
  const engine = new NullEngine();
  engine.createCanvas = (width, height) => ({
    width,
    height,
    getContext: () => new Proxy({}, {
      get: (_, key) => key === 'createImageData'
        ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h })
        : key === 'measureText' ? t => ({ width: t.length * 20 })
        : key === 'createLinearGradient' || key === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {},
    }),
  });
  const scene = new Scene(engine);
  const mats = new Map();
  const material = hex => {
    if (!mats.has(hex)) mats.set(hex, new StandardMaterial(hex, scene));
    return mats.get(hex);
  };
  try {
    buildLiveScenery(scene, material, new LiveSurfaceLibrary(scene), { batch: false, exhibition: true });
    for (const expectedName of [
      'mid-courtyard-coping-base-east',
      'mid-courtyard-gate-leaf',
      'mid-courtyard-cypress-south-trunk',
      'mid-courtyard-olive-tree-bark',
      'mid-courtyard-fountain-planter-basin',
      'mid-courtyard-eave-roof-south',
    ]) {
      const mesh = scene.getMeshByName(expectedName);
      assert.ok(mesh && mesh.getTotalVertices() > 0, `expected cosmetic courtyard mesh "${expectedName}" with geometry`);
    }
    const audit = auditVisualCollision(scene, map, { rays: 2500, lobs: 0, seed: 7 });
    const courtyardFindings = audit.findings.filter(f => f.mesh.startsWith('mid-courtyard-'));
    const courtyardPhantoms = audit.phantoms.filter(p => p.collider.includes('mid-courtyard-'));
    assert.deepEqual(courtyardFindings, [], `unexpected courtyard visual findings: ${JSON.stringify(courtyardFindings)}`);
    assert.deepEqual(courtyardPhantoms, [], `unexpected courtyard phantom colliders: ${JSON.stringify(courtyardPhantoms)}`);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});
