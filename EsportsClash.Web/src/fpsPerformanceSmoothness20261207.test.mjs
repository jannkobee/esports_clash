import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { NullEngine, Scene, StandardMaterial, MeshBuilder } from '@babylonjs/core';
import { createLiveMapRuntime, FONTESSA_MAP_RUNTIME } from './fps/fpsLiveMap.ts';
import { discoverSiteCorridors, prepareSiteCorridors, liveCoverRoute } from './fps/fpsLivePlanning.ts';
import { buildLiveScenery } from './fps/fpsLiveScenery.ts';
import { LiveSurfaceLibrary } from './fps/fpsLiveGraphics.ts';
import { LiveVolumeDepth } from './fps/fpsVolumeDepth.ts';
import { advanceLiveRenderQuality, createLiveRenderQualityState } from './fps/fpsLiveRenderQuality.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

function mockScene() {
  const engine = new NullEngine();
  engine.createCanvas = (width, height) => ({
    width, height,
    getContext: () => ({
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      putImageData() {}, fillRect() {}, clearRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
      bezierCurveTo() {}, arc() {}, closePath() {}, fill() {}, stroke() {}, save() {}, restore() {}, translate() {}, scale() {}, fillText() {},
      measureText: t => ({ width: t.length * 20 }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
    }),
  });
  const scene = new Scene(engine);
  const mats = new Map();
  const getMat = (hex) => {
    if (!mats.has(hex)) mats.set(hex, new StandardMaterial(hex, scene));
    return mats.get(hex);
  };
  return { engine, scene, getMat, dispose() { scene.dispose(); engine.dispose(); } };
}

test('1. Play / human-control UI and viewer localView path are completely removed', () => {
  assert.equal(existsSync(new URL('./components/FpsHumanControl.tsx', import.meta.url)), false);
  assert.equal(existsSync(new URL('./components/fpsHumanInput.ts', import.meta.url)), false);
  assert.equal(existsSync(new URL('./components/fps-human-control.css', import.meta.url)), false);
  const broadcast = readFileSync(new URL('./components/FpsLiveBroadcast.tsx', import.meta.url), 'utf8');
  assert.ok(!broadcast.includes('FpsHumanControl'), 'Broadcast must not import FpsHumanControl');
  assert.ok(!broadcast.includes('fpsHumanInput'), 'Broadcast must not import fpsHumanInput');
  assert.ok(!broadcast.includes('takeHumanControl'), 'Broadcast must not wire takeHumanControl');
  assert.ok(!broadcast.includes('setLocalView'), 'Broadcast must not wire setLocalView');
  const viewer = readFileSync(new URL('./fps/fpsLiveViewer.ts', import.meta.url), 'utf8');
  assert.ok(!viewer.includes('setLocalView('), 'Viewer must not expose setLocalView');
});

test('2. Incremental corridor pre-warm completes during freeze time and matches cold discovery', () => {
  const freshIncremental = createLiveMapRuntime(FONTESSA_MAP_RUNTIME.definition);
  const freshCold = createLiveMapRuntime(FONTESSA_MAP_RUNTIME.definition);
  let steps = 0;
  while (!prepareSiteCorridors(freshIncremental, 16) && steps < 200) steps++;
  assert.ok(steps > 1 && steps < 120, `expected incremental pre-warm over multiple ticks, got ${steps}`);
  assert.deepEqual(discoverSiteCorridors(freshIncremental, 'A'), discoverSiteCorridors(freshCold, 'A'));
  assert.deepEqual(discoverSiteCorridors(freshIncremental, 'B'), discoverSiteCorridors(freshCold, 'B'));

  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `perf-${i}`, name: `Perf${i}`,
    stats: { rifling: 78, positioning: 78, entry: 78, sniping: 78, utility: 78, shotcalling: 78 },
  }));
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 1337, identity, { mapId: 'fontessa', exhibitionMap: true });
  for (let i = 0; i < 450 && sim.phase === 'freeze'; i++) sim.step();
  assert.equal(sim.phase, 'live');
  const t0 = performance.now();
  sim.step();
  const firstLiveMs = performance.now() - t0;
  assert.ok(firstLiveMs < 400, `first live tick should not stall (>400 ms), took ${firstLiveMs.toFixed(1)} ms`);

  // Cover route refinement keeps near-horizon waypoints clear and valid.
  const start = freshIncremental.definition.spawns.attackers;
  const dest = freshIncremental.definition.sites.A;
  const basePath = freshIncremental.findPath(start, dest);
  const covered = liveCoverRoute(start, basePath, freshIncremental, 0.85, freshIncremental.definition.spawns.defenders, 0.4);
  assert.ok(covered.length >= basePath.length);
  for (let i = 0; i < covered.length; i++) {
    const prev = i === 0 ? start : covered[i - 1];
    assert.ok(freshIncremental.movementSegmentClear(prev, covered[i]), `cover segment ${i} must stay clear`);
  }
});

test('3. Fontessa trims geometry & shadow-caster triangles and LiveVolumeDepth supports half-res scaling', () => {
  const f = mockScene();
  try {
    const surfaces = new LiveSurfaceLibrary(f.scene);
    const casters = buildLiveScenery(f.scene, f.getMat, surfaces, { exhibition: true });
    const casterSet = new Set(casters);
    let totalTris = 0, shadowTris = 0;
    for (const m of f.scene.meshes) {
      const tris = m.getTotalIndices() / 3;
      totalTris += tris;
      if (casterSet.has(m)) shadowTris += tris;
    }
    assert.ok(totalTris < 850_000, `Fontessa total triangles ${Math.round(totalTris)} exceeded 850k budget`);
    assert.ok(shadowTris < 400_000, `Fontessa shadow triangles ${Math.round(shadowTris)} exceeded 400k budget`);

    const depth = new LiveVolumeDepth(f.scene);
    assert.equal(depth.getResolutionScale(), 1);
    depth.setResolutionScale(0.5);
    assert.equal(depth.getResolutionScale(), 0.5);
    depth.setResolutionScale(0.1);
    assert.equal(depth.getResolutionScale(), 0.5, 'depth scale clamps at 0.5 minimum');
    depth.setResolutionScale(2.0);
    assert.equal(depth.getResolutionScale(), 1, 'depth scale clamps at 1.0 maximum');

    const leaves = MeshBuilder.CreateBox('fontessa-leaves-#6a7f54', { size: 1 }, f.scene);
    leaves.material = f.getMat('#6a7f54');
    leaves.metadata = { skipVolumeDepth: true };
    const src = readFileSync(new URL('./fps/fpsVolumeDepth.ts', import.meta.url), 'utf8');
    assert.match(src, /skipVolumeDepth/, 'LiveVolumeDepth must exclude skipVolumeDepth foliage/props');
    depth.dispose();
  } finally {
    f.dispose();
  }
});

test('4. Adaptive quality degrades 1024 shadows to 512, disables PCF, throttles refreshRate, and halves depth scale', () => {
  let state = createLiveRenderQualityState(1024), scale = 1;
  for (let i = 0; i < 8; i++) {
    const next = advanceLiveRenderQuality(state, scale, 1, 1 / 30, 0.25, 1024);
    state = next.state; scale = next.scale;
  }
  assert.equal(state.shadowResolution, 512);
  assert.equal(state.shadowPcf, false);
  assert.equal(state.shadowRefreshRate, 2);
  assert.equal(state.volumeDepthScale, 0.5);
});

test('5. Live broadcast offloads simulation to Web Worker with main-thread replay fallback', () => {
  const broadcast = readFileSync(new URL('./components/FpsLiveBroadcast.tsx', import.meta.url), 'utf8');
  assert.match(broadcast, /new Worker\(new URL\('\.\.\/fps\/fpsLiveBroadcastWorker\.ts',\s*import\.meta\.url\)/);
  assert.match(broadcast, /simWorker\.terminate\(\)/);
  const workerSrc = readFileSync(new URL('./fps/fpsLiveBroadcastWorker.ts', import.meta.url), 'utf8');
  assert.match(workerSrc, /new FpsLiveSimulation\(/);
  assert.match(workerSrc, /type:\s*'frame'/);
  assert.match(workerSrc, /type:\s*'learning'/);
});

test('6. Post-throw crosshair pitch lowers briskly and smoothly from sky lineups without losing release lock', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `pitch-${i}`, name: `Pitch${i}`,
    stats: { rifling: 80, positioning: 80, entry: 80, sniping: 80, utility: 80, shotcalling: 80 },
  }));
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 1337, identity, { mapId: 'fontessa', exhibitionMap: true });
  for (let i = 0; i < 460 && sim.phase !== 'live'; i++) sim.step();
  const p = sim.actors.find(a => a.attacking);
  p.pitch = 0.82;
  p.throwLock = { yaw: p.yaw, pitch: 0.82, until: sim.time + 0.05 };
  // During throwLock, pitch stays locked at release angle.
  sim.preAim(p, true);
  assert.ok(p.pitch > 0.8, `pitch must stay locked during release window, got ${p.pitch}`);
  // After throwLock expires, pitch recovers smoothly (not 1-tick teleport) and settles within ~0.35 s.
  sim.time += 0.06;
  sim.preAim(p, true);
  assert.ok(p.pitch < 0.80 && p.pitch > 0.35, `first recovery tick should move smoothly, got ${p.pitch}`);
  for (let i = 0; i < 9; i++) {
    sim.time += 1 / 30;
    sim.preAim(p, true);
  }
  assert.ok(p.pitch < 0.16, `pitch should recover near head height within ~0.35 s after release, got ${p.pitch}`);
});
