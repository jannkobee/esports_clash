import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Constants, MeshBuilder, NullEngine, Scene, Skeleton, StandardMaterial } from '@babylonjs/core';
import { FONTESSA_MAP_RUNTIME } from './fps/fpsLiveMap.ts';
import {
  createLiveXrayMaterial,
  createLiveXrayMeshes,
  isLiveXrayOccludedByWalls,
  markOperativeXrayStencil,
  setLiveXrayVisibility,
} from './fps/fpsLiveViewer.ts';
import { LiveGrenadeBurstEffects } from './fps/fpsFireRendering.ts';
import { computeAcousticProximity, FpsBroadcastAudio } from './fps/fpsBroadcastAudio.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';

test('1. X-Ray stays disabled on visible unblocked bots and masks visible limbs via stencil', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const xrayMat = createLiveXrayMaterial(scene, 'ct');
  assert.equal(xrayMat.depthFunction, Constants.GREATER);
  assert.equal(xrayMat.stencil.enabled, true);
  assert.equal(xrayMat.stencil.func, Constants.NOTEQUAL);
  assert.equal(xrayMat.stencil.funcRef, 1);

  const body = MeshBuilder.CreateBox('body', { size: 1 }, scene);
  const gear = MeshBuilder.CreateBox('gear', { size: 1 }, scene);
  body.material = new StandardMaterial('body-mat', scene);
  gear.material = new StandardMaterial('gear-mat', scene);
  const rig = { meshes: [body, gear], shadowCasters: [body], skeleton: new Skeleton('sk', 'sk', scene) };
  markOperativeXrayStencil(rig);
  assert.equal(body.material.stencil.enabled, true);
  assert.equal(body.material.stencil.func, Constants.ALWAYS);
  assert.equal(body.material.stencil.funcRef, 1);
  assert.equal(body.material.stencil.opStencilDepthPass, Constants.REPLACE);
  assert.equal(gear.material.stencil.opStencilDepthPass, Constants.REPLACE);

  const clones = createLiveXrayMeshes(rig, xrayMat);
  // Visible bot in flat open CT customs street: NOT wall-occluded -> X-Ray disabled.
  const camOpen = { x: 0, y: FONTESSA_MAP_RUNTIME.terrain.groundHeight({ x: 0, z: 41 }) + 1.6, z: 41 };
  const visibleBot = { x: 6, z: 41, jumpY: FONTESSA_MAP_RUNTIME.terrain.groundHeight({ x: 6, z: 41 }), crouch: false };
  const openOccluded = isLiveXrayOccludedByWalls(camOpen, visibleBot, FONTESSA_MAP_RUNTIME);
  assert.equal(openOccluded, false, 'Fully visible unblocked bot must not count as wall-occluded');
  setLiveXrayVisibility(clones, true, false, false, 100, false, openOccluded);
  assert.equal(clones[0].isEnabled(), false, 'Visible unblocked bot must keep X-Ray disabled');

  // Bot behind Town Hall masonry wall from CT street: wall-occluded -> X-Ray enabled.
  const camWall = { x: -16, y: 1.6, z: 32 };
  const hiddenBot = { x: -27, z: 31, jumpY: FONTESSA_MAP_RUNTIME.terrain.groundHeight({ x: -27, z: 31 }), crouch: false };
  const wallOccluded = isLiveXrayOccludedByWalls(camWall, hiddenBot, FONTESSA_MAP_RUNTIME);
  assert.equal(wallOccluded, true, 'Bot behind Town Hall wall must count as wall-occluded');
  setLiveXrayVisibility(clones, true, false, false, 100, false, wallOccluded);
  assert.equal(clones[0].isEnabled(), true, 'Wall-occluded bot shows X-Ray when enabled');

  // Human play / clean environment still suppresses X-Ray even when occluded.
  setLiveXrayVisibility(clones, true, true, false, 100, false, true);
  assert.equal(clones[0].isEnabled(), false);

  xrayMat.dispose();
  scene.dispose();
  engine.dispose();
});

test('2. Overhead bubbles omit radio reports, render mood on every alive player above nametags, and keep HUD translucent', () => {
  const tsx = readFileSync(resolve('src/components/FpsLiveBroadcast.tsx'), 'utf8');
  const css = readFileSync(resolve('src/components/fps-live-broadcast.css'), 'utf8');
  const markerFn = tsx.slice(tsx.indexOf('const WorldPlayerMarker='), tsx.indexOf('interface BroadcastHudOptions'));
  assert.ok(!markerFn.includes('radioMessage'), 'Overhead WorldPlayerMarker must not render radio report text');
  assert.ok(!markerFn.includes('bubbles&&focused'), 'Overhead mood pill must render for all alive players, not only the focused bot');
  assert.ok(markerFn.includes('const alive=p.hp>0') && markerFn.includes('bubbles&&(!!moodGlyph||!!cueGlyph)'), 'Overhead mood pill must gate on alive + bubbles');
  assert.ok(tsx.includes('focused={p.id===followed}'), 'WorldPlayerMarker must receive focused={p.id===followed}');
  assert.match(css, /\.broadcast-callout-feed__item[\s\S]*?background:\s*rgba\(6,\s*13,\s*23,\s*0\.3/, 'Callout report items must use translucent backdrop');
  assert.match(css, /\.broadcast-world-marker__tag\s*\{[^}]*background:\s*rgba\(8,\s*17,\s*30,\s*\.26\)/, 'Overhead nametags must use the light translucent backdrop');
});

test('3. Pooled HE and Flashbang 3D VFX allocate zero meshes during play and simulation emits flash blasts', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const bursts = new LiveGrenadeBurstEffects(scene, undefined, 4, 4);
  assert.deepEqual(bursts.poolCounts, { he: 4, flash: 4 });
  const baselineMeshes = scene.meshes.length;
  const baselineMats = scene.materials.length;

  const heBlast = { id: 101, x: 0, z: 8, y: 0.4, startedAt: 10, endsAt: 11.35, radius: 5.5, kind: 'he' };
  const flashBlast = { id: 102, x: 2, z: 9, y: 2.2, startedAt: 10, endsAt: 10.42, radius: 14, kind: 'flash' };
  bursts.update([heBlast, flashBlast], 10.08, () => 0);
  assert.equal(scene.meshes.length, baselineMeshes, 'Active HE/Flash bursts must allocate zero meshes during play');
  assert.equal(scene.materials.length, baselineMats, 'Active HE/Flash bursts must allocate zero materials during play');
  assert.ok(scene.meshes.some(m => m.name.startsWith('he-burst-sprites-') && m.isEnabled()), 'HE burst sprites must enable on detonation');
  assert.ok(scene.meshes.some(m => m.name.startsWith('he-burst-ground-') && m.isEnabled()), 'HE ground shock/scorch must enable on detonation');
  assert.ok(scene.meshes.some(m => m.name.startsWith('flash-burst-sprites-') && m.isEnabled()), 'Flashbang starburst must enable on detonation');

  // After expiration, pooled slots cleanly disable without disposing or reallocating.
  bursts.update([], 17.5, () => 0);
  assert.equal(scene.meshes.some(m => (m.name.startsWith('he-burst-') || m.name.startsWith('flash-burst-')) && m.isEnabled()), false);
  bursts.dispose();
  scene.dispose();
  engine.dispose();

  // Simulation emits both kind:'flash' and kind:'he' LiveBlast records with height y.
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `bx-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 82, positioning: 75, shotcalling: 75 },
  }));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 551, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), { mapId: 'fontessa' });
  while (sim.phase === 'freeze') sim.step();
  const actor = sim.actors.find(a => a.attacking && a.hp > 0);
  sim.grenades.push(
    { id: 9001, kind: 'flash', actorId: actor.id, team: actor.team, x: 0, y: 2.1, z: 6, vx: 0, vy: 0, vz: 0, releaseAt: sim.time - 1, detonateAt: sim.time + 0.01, style: 'standard', bounces: 0 },
    { id: 9002, kind: 'he', actorId: actor.id, team: actor.team, x: 2, y: 0.4, z: 8, vx: 0, vy: 0, vz: 0, releaseAt: sim.time - 1, detonateAt: sim.time + 0.01, style: 'standard', bounces: 0 },
  );
  sim.step();
  const snap = sim.snapshot();
  const fBlast = (snap.blasts ?? []).find(b => b.id === 9001);
  const hBlast = (snap.blasts ?? []).find(b => b.id === 9002);
  assert.equal(fBlast?.kind, 'flash');
  assert.ok(typeof fBlast?.y === 'number' && fBlast.y > 1.5);
  assert.equal(hBlast?.kind, 'he');
  assert.ok(typeof hBlast?.y === 'number');
});

test('4. 3D sound proximity models inverse-distance rolloff, wall occlusion, vertical level muffling, and front/back cues', () => {
  const map = FONTESSA_MAP_RUNTIME;
  const listener = { x: 0, z: 4, y: 1.6, yaw: 0 };

  // Distance rolloff: closer is louder, brighter, and drier; farther is quieter, softer, and wetter.
  const near = computeAcousticProximity({ x: 0, z: 8, y: 1.2 }, listener, map, 76, 12);
  const mid = computeAcousticProximity({ x: 0, z: 16, y: 1.2 }, listener, map, 76, 12);
  const far = computeAcousticProximity({ x: 0, z: 32, y: 1.2 }, listener, map, 76, 12);
  assert.ok(near.gain > mid.gain && mid.gain > far.gain, 'Gain must fall monotonically with distance');
  assert.ok(near.lowpassHz > mid.lowpassHz && mid.lowpassHz > far.lowpassHz, 'High frequencies must roll off with distance');
  assert.ok(far.wetBoost > near.wetBoost, 'Distant sounds must pick up more courtyard reflection');

  // Wall occlusion: source behind Town Hall masonry wall vs open courtyard at identical ~11m distance.
  const wallListener = { x: -16, z: 31, y: 1.6, yaw: -Math.PI / 2 };
  const behindWall = computeAcousticProximity({ x: -27, z: 31, y: 1.2 }, wallListener, map, 76, 12);
  const openSameDist = computeAcousticProximity({ x: 0, z: 15, y: 1.2 }, { x: 0, z: 4, y: 1.6, yaw: 0 }, map, 76, 12);
  assert.ok(behindWall.occludedWalls >= 1, `Expected wall occlusion behind Town Hall wall, got ${behindWall.occludedWalls}`);
  assert.ok(behindWall.gain < openSameDist.gain * 0.72, `Wall-occluded gain (${behindWall.gain.toFixed(3)}) must be quieter than open (${openSameDist.gain.toFixed(3)})`);
  assert.ok(behindWall.lowpassHz <= 1550 && behindWall.lowpassHz < openSameDist.lowpassHz * 0.4, 'Wall occlusion must muffle high frequencies');

  // Vertical floor separation (Chiavica underground sewer vs street above).
  const streetListener = { x: 9, z: 18, y: 1.6, level: undefined, yaw: 0 };
  const sameFloor = computeAcousticProximity({ x: 9, z: 22, y: 1.0, level: undefined }, streetListener, map, 21, 6.8);
  const inSewer = computeAcousticProximity({ x: 9, z: 22, y: -1.8, level: 'canal' }, streetListener, map, 21, 6.8);
  assert.ok(inSewer.gain < sameFloor.gain * 0.65, 'Underground sewer sound must be noticeably quieter from street above');
  assert.ok(inSewer.lowpassHz < sameFloor.lowpassHz, 'Underground sewer sound must be muffled from street above');

  // Front vs behind directional pinna shadow at identical 8m range.
  const front = computeAcousticProximity({ x: 0, z: 12, y: 1.5 }, { x: 0, z: 4, y: 1.6, yaw: 0 }, undefined, 76, 12);
  const back = computeAcousticProximity({ x: 0, z: -4, y: 1.5 }, { x: 0, z: 4, y: 1.6, yaw: 0 }, undefined, 76, 12);
  assert.ok(back.behind > 0.8 && front.behind < 0.2);
  assert.ok(back.lowpassHz < front.lowpassHz && back.gain < front.gain, 'Sounds behind listener must be slightly softer and darker');
});

test('5. Footsteps respect tactical proximity cutoffs and HE/Flash cues synthesize layered audio + blind high-cut ducking', () => {
  const param = (v = 0) => ({
    value: v,
    calls: [],
    setValueAtTime(val, t) { this.value = val; this.calls.push(['set', val, t]); },
    linearRampToValueAtTime(val, t) { this.value = val; this.calls.push(['lin', val, t]); },
    exponentialRampToValueAtTime(val, t) { this.value = val; this.calls.push(['exp', val, t]); },
    setTargetAtTime(val, t) { this.value = val; this.calls.push(['target', val, t]); },
    cancelScheduledValues(t) { this.calls.push(['cancel', t]); },
  });
  const node = () => ({ connect(dst) { return dst; } });
  const created = { sources: 0, oscs: 0, filters: [] };
  const fakeCtx = {
    state: 'running',
    sampleRate: 44100,
    currentTime: 10,
    destination: node(),
    createGain: () => ({ ...node(), gain: param(1) }),
    createWaveShaper: () => ({ ...node(), curve: null, oversample: 'none' }),
    createDynamicsCompressor: () => ({ ...node(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createConvolver: () => ({ ...node(), buffer: null }),
    createStereoPanner: () => ({ ...node(), pan: param(0) }),
    createBiquadFilter: () => { const f = { ...node(), type: 'lowpass', frequency: param(18000), Q: param(1) }; created.filters.push(f); return f; },
    createBuffer: (ch, len) => ({ numberOfChannels: ch, length: len, duration: len / 44100, getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => { created.sources++; return { ...node(), buffer: null, playbackRate: param(1), start() {}, stop() {}, onended: null }; },
    createOscillator: () => { created.oscs++; return { ...node(), type: 'sine', frequency: param(440), start() {}, stop() {}, onended: null }; },
    close: async () => {},
  };
  const prevWin = globalThis.window;
  globalThis.window = { AudioContext: function FakeAudioContext() { return fakeCtx; } };
  try {
    const audio = new FpsBroadcastAudio();
    audio.setAcousticMap(FONTESSA_MAP_RUNTIME);
    const listener = { id: 'p0', x: 0, z: 4, y: 1.6, yaw: 0, blinded: 0 };

    // Walk step at 12 m is silent (past 9.8 m tactical walk cutoff); walk step at 5 m plays.
    audio.play({ kind: 'footstep', stance: 'walk', x: 0, z: 16, y: 0 }, listener);
    assert.equal(created.sources + created.oscs, 0, 'Slow-walk footstep beyond 9.8 m must be silent');
    audio.play({ kind: 'footstep', stance: 'walk', x: 0, z: 9, y: 0 }, listener);
    assert.ok(created.sources + created.oscs > 0, 'Slow-walk footstep at 5 m must play');

    // Run step at 24 m is silent (past 21 m cutoff); run step at 14 m plays.
    const beforeRun = created.sources + created.oscs;
    audio.play({ kind: 'footstep', stance: 'run', x: 0, z: 28, y: 0 }, listener);
    assert.equal(created.sources + created.oscs, beforeRun, 'Running footstep beyond 21 m must be silent');
    audio.play({ kind: 'footstep', stance: 'run', x: 0, z: 18, y: 0 }, listener);
    assert.ok(created.sources + created.oscs > beforeRun, 'Running footstep at 14 m must play');

    // HE explosion close up spawns multi-layered crack + sub-bass + roar + staggered debris ticks.
    const beforeHe = created.sources + created.oscs;
    audio.play({ kind: 'heExplode', x: 0, z: 10, y: 0.5 }, listener);
    assert.ok((created.sources + created.oscs) - beforeHe >= 8, 'Close HE blast must trigger multi-layered crack, sub-bass, roar and debris');

    // Direct flashbang on blinded 1P listener ducks the dryPresenceFilter lowpass and plays tinnitus tones.
    const dryFilter = created.filters.find(f => f.type === 'lowpass' && f.frequency.value === 18000);
    assert.ok(dryFilter, 'Expected dry presence filter on audio graph');
    const beforeFlashOscs = created.oscs;
    audio.play({ kind: 'flashPop', x: 0, z: 9, y: 1.8 }, { ...listener, blinded: 2.0 });
    assert.ok(created.oscs - beforeFlashOscs >= 3, 'Blinded 1P flashPop must layer thump + dual tinnitus harmonics');
    assert.ok(dryFilter.frequency.calls.some(c => c[0] === 'exp' && c[1] < 2000), 'Blinded 1P flashPop must duck dry high frequencies');

    audio.dispose();
  } finally {
    globalThis.window = prevWin;
  }
});
