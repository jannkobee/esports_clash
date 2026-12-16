import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, MeshBuilder, StandardMaterial } from '@babylonjs/core';
import { liveBoxSurfaceUV, LIVE_SURFACE_BOX_WRAP, LiveSurfaceLibrary } from './fps/fpsLiveGraphics.ts';
import { liveSmokeCloudLobes, liveSmokeDepth, liveSmokeSettle, LIVE_SMOKE_FLOOR_DROP } from './fps/fpsLiveBrain.ts';
import { buildCanalWaterfront } from './fps/fpsCanalWaterfront.ts';
import { buildLiveScenery } from './fps/fpsLiveScenery.ts';
import { LIVE_CANAL_STAIRWELLS, MERCATO_GATE } from './fps/fpsVillageMercato.ts';
import { LIVE_LAUNDRY_LINES } from './fps/fpsVillageDetails.ts';
import { LIVE_FPS_MAP, LIVE_ACTOR_RADIUS, FONTESSA_MAP_RUNTIME, FONTESSA_MAP_DEFINITION } from './fps/fpsLiveMap.ts';
import { Matrix, Ray, Vector3 } from '@babylonjs/core';
import { auditVisualCollision } from './fps/fpsVisualCollisionAudit.ts';
import { liveVillageAsset } from './fps/fpsVillageDesign.ts';
import { fontessaSlabRoofs, villageRoofShape } from './fps/fpsVillageLayout.ts';
import { LIVE_JUMP_GRAVITY, LIVE_JUMP_VELOCITY } from './fps/fpsLiveMovement.ts';
import { FONTESSA_TERRAIN_RUNTIME, LIVE_MID_WINDOW, liveGroundHeight } from './fps/fpsLiveTerrain.ts';
import { FONTESSA_OFFICE_ARCHES, FONTESSA_OFFICE_FLOOR_Y } from './fps/fpsFontessaExpansion.ts';
import { buildFontessaMidScenery } from './fps/fpsFontessaMidScenery.ts';
import { buildMidWindowScenery } from './fps/fpsMidWindowScenery.ts';
import { buildVillageArchitecture } from './fps/fpsVillageArchitecture.ts';

// CPU stand-ins verify geometry and data; they do not claim GPU or visual acceptance.
function fixture() {
  const engine = new NullEngine();
  engine.createCanvas = (width, height) => ({ width, height, getContext: () => ({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), putImageData() {},
    fillRect() {}, clearRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {},
    save() {}, restore() {}, translate() {}, scale() {}, fillText() {}, measureText: text => ({ width: text.length * 20 }),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
  }) });
  const scene = new Scene(engine), materials = new Map();
  const material = hex => { if (!materials.has(hex)) materials.set(hex, new StandardMaterial(hex, scene)); return materials.get(hex); };
  const detail = (mesh, color) => { mesh.material = material(color); mesh.isPickable = false; return mesh; };
  const box = (name, x, y, z, w, h, d, color) => { const mesh = detail(MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene), color); mesh.position.set(x, y, z); return mesh; };
  return { scene, material, box, detail, dispose: () => { scene.dispose(); engine.dispose(); } };
}
const bounds = mesh => { mesh.computeWorldMatrix(true); const b = mesh.getBoundingInfo().boundingBox; return { min: b.minimumWorld, max: b.maximumWorld }; };

test('the Doganale drawings keep the door and firing window open to their masonry edges', () => {
  const f = fixture(), w = LIVE_MID_WINDOW;
  try {
    buildMidWindowScenery(f.scene, f, true);
    const leaf = f.scene.getMeshByName('mid-window-t-open-door-board');
    assert.ok(bounds(leaf).max.x < w.doorMinX, 'The held-open leaf rests behind the jamb');
    for (const mesh of f.scene.meshes) mesh.computeWorldMatrix(true);

    for (const opening of [
      { from: w.doorMinX, to: w.doorMaxX, bottom: 0, top: w.doorTopY },
      { from: w.windowMinX, to: w.windowMaxX, bottom: w.sillY, top: w.lintelY },
    ]) {
      for (const x of [opening.from + .04, (opening.from + opening.to) / 2, opening.to - .04]) {
        for (const y of [opening.bottom + .014, (opening.bottom + opening.top) / 2, opening.top - .014]) {
          for (const side of [-1, 1]) {
            const ray = new Ray(new Vector3(x, y, w.frontZ + side * .81), new Vector3(0, 0, -side), 1.62);
            const obstruction = f.scene.meshes.find(mesh => ray.intersectsMesh(mesh).hit);
            assert.equal(obstruction?.name, undefined, `Opening blocked at ${x}, ${y} from side ${side}`);
          }
        }
      }
    }
    const ceiling = f.scene.meshes.filter(mesh => mesh.name.startsWith('mid-window-house-timber-'));
    assert.ok(ceiling.length > 8 && ceiling.every(mesh => mesh.metadata?.cutawayRoof));
  } finally { f.dispose(); }
});

test('the annex party wall presents a plain interior face to the Doganale stair and archive', () => {
  const f = fixture();
  try {
    const annex = FONTESSA_MAP_DEFINITION.solids.find(solid => solid.id === 'civic-annex-upper');
    assert.ok(annex);
    buildVillageArchitecture(f.scene, f, f.material, undefined, true, [annex], FONTESSA_MAP_RUNTIME.terrain);
    assert.ok(f.scene.meshes.some(mesh => mesh.position.x < annex.minX + .12 && mesh.name.startsWith('civic-annex-upper--1-3.5-')),
      'The exterior window bays still have their trim');
    const interior = f.scene.meshes.filter(mesh => mesh.position.x > annex.maxX - .12
      && /^(civic-annex-upper-1-3\.5-|civic-annex-upper-side-footing-1|civic-annex-upper-rain-(pipe|hopper)-1)/.test(mesh.name));
    assert.deepEqual(interior.map(mesh => mesh.name), [], 'Outside fixtures must stay off the party wall');
  } finally { f.dispose(); }
});

test('the rendered Uffici arches match the standing aperture and the canopy supports roof cutaway', () => {
  const f = fixture();
  try {
    buildFontessaMidScenery(f.scene, f, new LiveSurfaceLibrary(f.scene));
    for (const arch of FONTESSA_OFFICE_ARCHES) {
      const trim = f.scene.meshes.filter(mesh => mesh.name.startsWith(`uffici-${arch.id}-arch`)
        || mesh.name.startsWith(`uffici-${arch.id}-jamb-`));
      assert.ok(trim.length > 3, `${arch.id} needs a drawn arch and jambs`);
      for (const mesh of trim) mesh.computeWorldMatrix(true);
      const center = (arch.from + arch.to) / 2;
      for (const side of [-1, 1]) for (const [y, blocked] of [[FONTESSA_OFFICE_FLOOR_Y + 1.6, false], [arch.spring + arch.rise + .25, true]]) {
        const approach = side < 0 ? arch.face - .55 : arch.face + arch.depth + .55;
        const origin = arch.along === 'x' ? new Vector3(center, y, approach) : new Vector3(approach, y, center);
        const direction = arch.along === 'x' ? new Vector3(0, 0, -side) : new Vector3(-side, 0, 0);
        const ray = new Ray(origin, direction, arch.depth + 1.1);
        assert.equal(trim.some(mesh => ray.intersectsMesh(mesh).hit), blocked, `${arch.id} y=${y} side=${side}`);
      }
    }
    const canopy = f.scene.meshes.filter(mesh => /^(uffici-canopy-|uffici-rafter-)/.test(mesh.name));
    assert.ok(canopy.length > 4 && canopy.every(mesh => mesh.metadata?.cutawayRoof));
  } finally { f.dispose(); }
});

test('surface boxes map metre-scale UVs on all six faces, so treads and decks are not stretched into planks', () => {
  const f = fixture();
  try {
    const [w, h, d, m] = [3, 1.4, 7, 4];
    const mesh = MeshBuilder.CreateBox('uv-probe', { width: w, height: h, depth: d, faceUV: liveBoxSurfaceUV(w, h, d, m), wrap: LIVE_SURFACE_BOX_WRAP }, f.scene);
    const p = mesh.getVerticesData('position'), n = mesh.getVerticesData('normal'), uv = mesh.getVerticesData('uv');
    const extent = { x: w, y: h, z: d };
    // Expected texture axes per face normal: U along the face's width direction, V along its height direction.
    const axes = { x: ['z', 'y'], y: ['x', 'z'], z: ['x', 'y'] };
    for (let face = 0; face < 6; face++) {
      const vertices = [0, 1, 2, 3].map(i => face * 4 + i).map(i => ({ x: p[i * 3], y: p[i * 3 + 1], z: p[i * 3 + 2], u: uv[i * 2], v: uv[i * 2 + 1], n: [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]] }));
      const normalAxis = ['x', 'y', 'z'][vertices[0].n.findIndex(c => Math.abs(c) > .5)], [uAxis, vAxis] = axes[normalAxis];
      for (const a of vertices) for (const b of vertices) {
        if (Math.abs(a[uAxis] - b[uAxis]) < 1e-6) assert.ok(Math.abs(a.u - b.u) < 1e-6, `face ${face}: U must not change along ${vAxis}`);
        if (Math.abs(a[vAxis] - b[vAxis]) < 1e-6) assert.ok(Math.abs(a.v - b.v) < 1e-6, `face ${face}: V must not change along ${uAxis}`);
      }
      const span = (key) => Math.max(...vertices.map(v => v[key])) - Math.min(...vertices.map(v => v[key]));
      assert.ok(Math.abs(span('u') - extent[uAxis] / m) < 1e-6 && Math.abs(span('v') - extent[vAxis] / m) < 1e-6, `face ${face} keeps metre scale`);
    }
  } finally { f.dispose(); }
});

test('blooming, dissipating and HE-cut smokes rest on their floor instead of floating; a bloomed smoke is unchanged', () => {
  const smoke = radius => ({ id: 7, x: 0, z: 0, y: 1.4, radius, startedAt: 0, expires: 20 });
  assert.equal(liveSmokeSettle(4.8), 0, 'A full-size cloud keeps its authored shape');
  for (const radius of [.3, .9, 1.8, 2.8]) {
    const lowest = Math.min(...liveSmokeCloudLobes(smoke(radius), 5).map(l => l.y - l.scaleY / 2));
    assert.ok(lowest <= -LIVE_SMOKE_FLOOR_DROP + .1, `radius ${radius}: cloud bottom ${lowest.toFixed(2)} must reach the floor`);
  }
  // Sight tests use the same settled volume: low lines through a small cloud are blocked, the old floating
  // chest-height position above it is clear.
  const floor = 1.4 - LIVE_SMOKE_FLOOR_DROP;
  assert.ok(liveSmokeDepth({ x: -3, z: 0 }, { x: 3, z: 0 }, floor + .35, floor + .35, smoke(1.8), 5) > .48);
  assert.equal(liveSmokeDepth({ x: -3, z: 0 }, { x: 3, z: 0 }, 1.4, 1.4, smoke(.9), 5), 0);
  assert.ok(liveSmokeDepth({ x: -3, z: 0 }, { x: 3, z: 0 }, floor + .3, floor + .3, smoke(.9), 5) > 0);
});

test('Mercato gate dressing never stands where an actor centre can be, and the gate keeps its named frieze', () => {
  const f = fixture();
  try {
    assert.ok(MERCATO_GATE);
    buildCanalWaterfront(f.scene, { box: f.box, detail: f.detail }, new LiveSurfaceLibrary(f.scene));
    for (const name of ['b-passage-lintel-7.87', 'b-passage-lintel-11.13', 'b-passage-spandrel-south', 'b-passage-spandrel-north', 'b-passage-lantern-glass', 'b-passage-shrine-halo', 'b-passage-terrace-cotto'])
      assert.ok(f.scene.getMeshByName(name), name);
    const walls = [MERCATO_GATE.minX, MERCATO_GATE.maxX];
    for (const mesh of f.scene.meshes.filter(m => m.name.startsWith('b-passage-'))) {
      const { min, max } = bounds(mesh);
      assert.ok([min.x, min.y, min.z, max.x, max.y, max.z].every(Number.isFinite), mesh.name);
      const floor = Math.max(...[[min.x, min.z], [max.x, max.z], [min.x, max.z], [max.x, min.z]].map(([x, z]) => liveGroundHeight({ x, z })));
      const overhead = min.y >= 2.2, flush = max.y <= floor + .03;
      const wallMounted = walls.some(w => Math.max(Math.abs(min.x - w), Math.abs(max.x - w)) <= LIVE_ACTOR_RADIUS + .001);
      assert.ok(overhead || flush || wallMounted, `${mesh.name} occupies walkable space (${min.x.toFixed(2)}..${max.x.toFixed(2)}, y ${min.y.toFixed(2)}..${max.y.toFixed(2)})`);
    }
  } finally { f.dispose(); }
});

test('every canal stairwell drop from street level has a retaining cheek or a building wall', () => {
  const inBuilding = p => LIVE_FPS_MAP.solids.some(s => (s.baseY ?? 0) <= 0 && s.height > 2 && p.x > s.minX && p.x < s.maxX && p.z > s.minZ && p.z < s.maxZ);
  for (const stair of LIVE_CANAL_STAIRWELLS) {
    const treads = FONTESSA_TERRAIN_RUNTIME.groundPatches.filter(p => p.id?.startsWith(`${stair.id}-`));
    assert.ok(treads.length >= 6, stair.id);
    const minX = Math.min(...treads.map(t => t.minX)), maxX = Math.max(...treads.map(t => t.maxX));
    const minZ = Math.min(...treads.map(t => t.minZ)), maxZ = Math.max(...treads.map(t => t.maxZ));
    for (let z = minZ + .1; z < maxZ - .05; z += .25) for (const [edge, dir] of [[minX, -1], [maxX, 1]]) {
      const outside = { x: edge + dir * .15, z }, inside = { x: edge - dir * .15, z };
      if (liveGroundHeight(outside) <= liveGroundHeight(inside) + .05 || inBuilding(outside)) continue;
      assert.ok(stair.cheeks.some(c => c.x === edge && z >= c.minZ - 1e-6 && z <= c.maxZ + 1e-6), `${stair.id} open at x ${edge}, z ${z.toFixed(2)}`);
    }
  }
});

test('village scenery shadow casters stay inside the playable village so the sun shadow map is not stretched', () => {
  const f = fixture();
  try {
    const casters = buildLiveScenery(f.scene, f.material, new LiveSurfaceLibrary(f.scene));
    assert.ok(casters.length > 0);
    for (const mesh of casters) {
      const { min, max } = bounds(mesh);
      assert.ok(min.x >= -40.5 && max.x <= 40.5 && min.z >= -48.5 && max.z <= 48.5, `${mesh.name} x ${min.x.toFixed(1)}..${max.x.toFixed(1)} z ${min.z.toFixed(1)}..${max.z.toFixed(1)}`);
    }
    for (const line of LIVE_LAUNDRY_LINES) assert.ok(line.y - line.sag - .7 > 2.4, `${line.id} laundry hangs above head height`);
  } finally { f.dispose(); }
});

// Collision pass (2026-11-20): drawn masonry and roofs collide as drawn, and nothing collides where the world is open.
const visualColliders = () => FONTESSA_MAP_DEFINITION.collisionSolids.filter(s => s.id.startsWith('visual-'));

test('seeded lines of fire and lobs find no shoot-through and no phantom block on Fontessa', () => {
  const f = fixture();
  try {
    buildLiveScenery(f.scene, f.material, new LiveSurfaceLibrary(f.scene), { batch: false });
    const audit = auditVisualCollision(f.scene, FONTESSA_MAP_RUNTIME, { rays: 3000, lobs: 3000, seed: 3 });
    assert.equal(audit.rays + audit.lobRays, 6000);
    assert.ok(audit.blockedVisual > 2500, `${audit.blockedVisual} lines blocked by scenery: the sample must reach the buildings`);
    const show = list => list.slice(0, 3).map(x => `${x.mesh ?? x.collider} at ${x.point.x.toFixed(2)},${x.point.y.toFixed(2)},${x.point.z.toFixed(2)}`).join('; ');
    assert.equal(audit.findings.length, 0, `shoot-through: ${show(audit.findings)}`);
    assert.equal(audit.phantoms.length, 0, `phantom: ${show(audit.phantoms)}`);
  } finally { f.dispose(); }
});

test('no bullet-only visual collider holds a reachable actor centre line (Mercato piers and the fontanella block movement)', () => {
  // Standing body height plus the apex of a jump: the arch near the Mercato piers is drawn just above it.
  const map = FONTESSA_MAP_RUNTIME, reach = 1.72 + LIVE_JUMP_VELOCITY ** 2 / (2 * LIVE_JUMP_GRAVITY);
  const blockers = visualColliders().filter(c => c.blocksMovement).map(c => c.id);
  assert.deepEqual(blockers.filter(id => id.startsWith('visual-mercato')).sort(), ['north-east', 'north-west', 'south-east', 'south-west'].map(t => `visual-mercato-pier-${t}`).sort());
  assert.ok(blockers.every(id => /^visual-(mercato-pier-(north|south)-(east|west)|village-fontanella-)/.test(id)), blockers.join(' '));
  for (const c of visualColliders().filter(c => !c.blocksMovement && (c.baseY ?? 0) < 6)) {
    const step = Math.max(.05, Math.min(.25, (c.maxX - c.minX) / 4, (c.maxZ - c.minZ) / 4));
    for (let x = c.minX + step / 2; x < c.maxX; x += step) for (let z = c.minZ + step / 2; z < c.maxZ; z += step) {
      for (const level of FONTESSA_MAP_DEFINITION.nav.levels) {
        const p = level === 'street' ? { x, z } : { x, z, level };
        if (!map.movementSegmentClear(p, p)) continue;
        const floor = map.terrain.groundHeight(p);
        assert.ok(c.height <= floor + .01 || (c.baseY ?? 0) >= floor + reach,
          `${c.id} (y ${(c.baseY ?? 0).toFixed(2)}..${c.height.toFixed(2)}) holds an actor standing at ${x.toFixed(2)},${z.toFixed(2)} (floor ${floor.toFixed(2)})`);
      }
    }
  }
});

test('the log pile, west container and coffin maker stop bullets like the solid blocks they look like', () => {
  for (const id of ['b-logs', 'west-container', 'b-coffins']) {
    const solid = FONTESSA_MAP_DEFINITION.collisionSolids.find(s => s.id === id);
    assert.ok(solid, id);
    assert.ok(!solid.bulletPenetration, `${id} must be opaque`);
  }
});

test('roof bands follow the drawn tile surface within 4.5 cm across every pitched roof', () => {
  const f = fixture();
  try {
    buildLiveScenery(f.scene, f.material, new LiveSurfaceLibrary(f.scene), { batch: false });
    const roofs = LIVE_FPS_MAP.solids.filter(s => !s.id.startsWith('mid-window-furniture-') && ['house', 'shop', 'civic'].includes(liveVillageAsset(s.id).kind))
      .map(s => ({ id: s.id, x: (s.minX + s.maxX) / 2, z: (s.minZ + s.maxZ) / 2, w: s.maxX - s.minX, d: s.maxZ - s.minZ, y: s.height }));
    roofs.push(...fontessaSlabRoofs(id => LIVE_FPS_MAP.solids.find(s => s.id === id)));
    assert.ok(roofs.length >= 30, `${roofs.length} roofs`);
    const colliders = visualColliders();
    let checked = 0;
    for (const roof of roofs) {
      const r = villageRoofShape(roof.w, roof.d), half = r.span / 2 + r.overhang;
      const bands = colliders.filter(c => c.id.startsWith(`visual-${roof.id}-roof-`));
      assert.ok(bands.length >= 3, `${roof.id} bands`);
      const tiles = [-1, 1].map(side => f.scene.getMeshByName(`${roof.id}-tile-roof-${side}`));
      assert.ok(tiles.every(Boolean), `${roof.id} tile panels`);
      for (let k = 0; k < 24; k++) {
        const across = (k % 2 ? 1 : -1) * half * (Math.floor(k / 2) + .5) / 12.5, along = (k % 3 - 1) * r.run / 4;
        const x = r.alongX ? roof.x + along : roof.x + across, z = r.alongX ? roof.z + across : roof.z + along;
        // The drawn tile top, picked straight down through the actual panel meshes.
        const ray = new Ray(new Vector3(x, roof.y + 4, z), new Vector3(0, -1, 0), 6, 0);
        let drawn = -Infinity;
        for (const mesh of tiles) {
          mesh.computeWorldMatrix(true);
          const world = mesh.getWorldMatrix(), hit = mesh.intersects(Ray.Transform(ray, Matrix.Invert(world)), false, undefined, false, world);
          if (hit.hit && hit.pickedPoint) drawn = Math.max(drawn, hit.pickedPoint.y);
        }
        const top = Math.max(...bands.filter(b => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ).map(b => b.height));
        assert.ok(Number.isFinite(drawn) && Math.abs(top - drawn) <= .045,
          `${roof.id} at ${x.toFixed(2)},${z.toFixed(2)}: bands top ${top.toFixed(3)}, drawn tiles ${drawn.toFixed(3)}`);
        checked++;
      }
    }
    assert.ok(checked >= 720, `${checked} roof samples`);
  } finally { f.dispose(); }
});
