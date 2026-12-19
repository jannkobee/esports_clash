import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, StandardMaterial } from '@babylonjs/core';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { FONTESSA_GROUND_FINISHES, FONTESSA_TRATTORIA_PASSAGE } from './fps/fpsFontessaExpansion.ts';
import { GARDEN_CONSERVATORIES } from './fps/fpsFontessaGardenLayout.ts';
import { buildLiveScenery } from './fps/fpsLiveScenery.ts';
import { LiveSurfaceLibrary } from './fps/fpsLiveGraphics.ts';
import { auditVisualCollision } from './fps/fpsVisualCollisionAudit.ts';

const map = getLiveMapRuntime('fontessa');

test('1. T-Spawn West Arch stair rises smoothly into South Garden and cuts approach length', () => {
  const p = FONTESSA_TRATTORIA_PASSAGE;
  const midZ = (p.minZ + p.maxZ) / 2;
  const lowY = map.terrain.groundHeight({ x: p.maxX - .1, z: midZ });
  const highY = map.terrain.groundHeight({ x: p.stairMinX - .1, z: midZ });
  assert.ok(lowY < -.8, `expected lower west stair landing near -1.12, got ${lowY}`);
  assert.ok(Math.abs(highY) < .05, `expected street-grade exit near 0, got ${highY}`);
  for (const x of [-10.0, -12.0, -14.2, -16.2, -18.5]) {
    assert.equal(map.walkable({ x, z: midZ }), true, `west arch point (${x}, ${midZ}) must be walkable`);
  }
  assert.equal(map.movementSegmentClear({ x: -9.4, z: midZ }, { x: -18.5, z: midZ }), true, 'west arch corridor must be segment-clear');
  assert.equal(map.sightline({ x: -10.5, z: midZ }, { x: -18.2, z: midZ }), true, 'eye-level sightline under arch must be open');
  assert.ok(
    map.wallIntersections({ x: -10.5, z: midZ, y: 3.50 }, { x: -18.2, z: midZ, y: 3.50 })
      .some(h => h.wall.id === 'arrival-trattoria-sottoportego'),
    'upper sottoportego bridge must block high shots at 3.5m',
  );
  const tToSouthGarden = map.pathLength({ x: 0, z: -47 }, { x: -19, z: -45 });
  assert.ok(tToSouthGarden < 24, `T spawn -> South Garden should route directly under 24 m (was 43.68 m), got ${tToSouthGarden.toFixed(2)}`);
});

test('2. Greenhouse A West Promenade opens a clear corridor into West Basin Lane with side garden access', () => {
  assert.equal(GARDEN_CONSERVATORIES[0].id, 'west');
  for (const z of [-31, -26, -21, -16, -11, -7, -4, 0.3, 6, 8]) {
    assert.equal(map.walkable({ x: -38.8, z }), true, `West Promenade (-38.8, ${z}) must be walkable`);
  }
  assert.equal(
    map.movementSegmentClear({ x: -38.8, z: -32 }, { x: -38.9, z: 8 }),
    true,
    'West Promenade through Greenhouse A into West Basin Lane must be straight-line clear',
  );
  // Open east bays at z=-29, -21, -13.5 allow side entry/exit to the Garden while closed bays provide waist cover.
  for (const [zOpen, xOutside] of [[-29, -35.2], [-21, -35.8], [-13.5, -34.0]]) {
    assert.equal(map.movementSegmentClear({ x: -38.2, z: zOpen }, { x: xOutside, z: zOpen }), true, `open garden bay at z=${zOpen}`);
  }
  assert.ok(
    map.wallIntersections({ x: -38.0, z: -25, y: .50 }, { x: -35.2, z: -25, y: .50 }).length > 0,
    'closed dwarf wall must stop waist shots at 0.5m',
  );
  assert.equal(
    map.wallIntersections({ x: -38.0, z: -25, y: 1.55 }, { x: -35.2, z: -25, y: 1.55 }).length,
    0,
    'glass upper bay must keep standing sightline open at 1.55m',
  );
  const westApproach = map.pathLength({ x: -8, z: -47 }, { x: -38.9, z: 8 });
  assert.ok(westApproach < 77, `T west wing -> West Basin North must route directly under 77 m, got ${westApproach.toFixed(2)}`);
  const westPath = map.findPath({ x: -8, z: -47 }, { x: -38.9, z: 8 });
  assert.ok(westPath.some(p => p.z < -42 && p.x < -14), 'west wing path uses T-Spawn West Arch');
  assert.ok(westPath.some(p => p.x <= -36.5 && p.z >= -32 && p.z <= -6), 'west wing path uses Greenhouse A West Promenade');
  const midPromenade = map.pathLength({ x: 0, z: -47 }, { x: -38.8, z: -10 });
  assert.ok(midPromenade < 68, `T spawn -> Greenhouse A mid-north exit must stay under 68 m, got ${midPromenade.toFixed(2)}`);
});

test('3. The potting shed replaces the gate conservatory and the forecourt links stay open', () => {
  assert.deepEqual(GARDEN_CONSERVATORIES.map(c => c.id), ['west'], 'only the West Promenade conservatory remains (owner, 2026-12-18)');
  assert.ok(!map.definition.solids.some(s => s.id.startsWith('garden-conservatory-gate-')), 'no gate conservatory solids remain');
  assert.ok(map.definition.solids.some(s => s.id === 'waterside-shed'), 'the potting shed stands beside the lane');
  assert.equal(map.movementSegmentClear({ x: -15.5, z: -38.1 }, { x: -20.2, z: -38.1 }), true, 'Forecourt -> Garden stays open');
  assert.equal(map.movementSegmentClear({ x: -17.9, z: -40.5 }, { x: -17.9, z: -23.0 }), true, 'The lane links cleanly north into the Pergola');
  assert.ok(FONTESSA_GROUND_FINISHES.some(g => g.id === 'garden-west-promenade'), 'West Promenade paving finish must exist');
  assert.ok(FONTESSA_GROUND_FINISHES.some(g => g.id === 'arrival-west-forecourt-paving'), 'Forecourt paving finish must exist');
  assert.ok(map.definition.solids.some(s => s.id === 'arrival-forecourt-planter'), 'Forecourt planter solid must exist');
  assert.ok(map.movementSegmentClear({ x: -15.5, z: -29.1 }, { x: -17.9, z: -29.1 }), 'Forecourt opens onto the lane');
  assert.equal(map.walkable({ x: -17.5, z: -28 }), true, 'Center conservatory lane opposite old bin spot must be clear');
  const relocatedBin = map.definition.solids.find(s => s.id === 'village-bin-inn');
  assert.ok(relocatedBin && relocatedBin.minX > -16.0, 'village-bin-inn moved cleanly out of the middle of the lane');
});

test('4. The glass conservatory, potting shed & Trattoria West Arch render cleanly in Babylon NullEngine and pass visual audit', () => {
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
      'garden-conservatory-west-glass-roof--1',
      'garden-conservatory-west-glass-roof-1',
      'waterside-shed-roof-tiles',
      'arrival-garden-west-stair-0-nosing',
      'arrival-forecourt-planter-kerb',
    ]) {
      const mesh = scene.getMeshByName(expectedName);
      assert.ok(mesh && mesh.getTotalVertices() > 0, `expected conservatory/arch mesh "${expectedName}" with geometry`);
      if (expectedName.includes('glass-roof') || expectedName.includes('roof-tiles')) {
        assert.equal(mesh.metadata?.cutawayRoof, true, `${expectedName} must have cutawayRoof: true`);
      }
    }
    const audit = auditVisualCollision(scene, map, { rays: 2500, lobs: 1500, seed: 20261214 });
    const badFindings = audit.findings.filter(f => f.mesh.includes('conservatory') || f.mesh.includes('trattoria') || f.mesh.includes('forecourt') || f.mesh.includes('west-stair'));
    const badPhantoms = audit.phantoms.filter(p => p.collider.includes('conservatory') || p.collider.includes('trattoria') || p.collider.includes('forecourt') || p.collider.includes('west-stair'));
    assert.deepEqual(badFindings, [], `unexpected conservatory/arch shoot-through findings: ${JSON.stringify(badFindings)}`);
    assert.deepEqual(badPhantoms, [], `unexpected conservatory/arch phantom colliders: ${JSON.stringify(badPhantoms)}`);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});
