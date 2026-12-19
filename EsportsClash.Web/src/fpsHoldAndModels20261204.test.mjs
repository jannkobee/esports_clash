// Worker A pass of 2026-12-04/05: hold, feet, equipment draws, handoffs, the defuse, freeze-time jumps, shot timing on
// the display clock, the utility trail, knives and sounds. Physics, rendering and rules are tested strictly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Color3, NullEngine, Scene, StandardMaterial, Vector3, VertexBuffer } from '@babylonjs/core';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { FpsLiveViewer, GRENADE_TRAIL_SECONDS, applyOperativeAnimation, create3DWeaponMesh, createTacticalOperativeMesh, createViewmodelMesh } from './fps/fpsLiveViewer.ts';
import { launchLiveGrenade, stepLiveGrenade } from './fps/fpsLiveGrenades.ts';
import { LIVE_WEAPONS, liveDrawTime } from './fps/fpsLiveWeapons.ts';
import { operativeDrawPose } from './fps/fpsOperativeMotion.ts';
import { interpolateLivePlayer } from './fps/fpsLiveRenderOptimization.ts';
import { TRIGGER_LEAD, viewmodelTriggerSqueeze } from './fps/fpsViewmodelPose.ts';
import { squeezeTriggerFinger } from './fps/fpsViewmodelArms.ts';
import { createOperativeFeet, stepOperativeFeet } from './fps/fpsOperativeGait.ts';
import { stepOperativeLowerBody } from './fps/fpsOperativeMotion.ts';
import { OperativeRigLibrary } from './fps/fpsOperativeRig.ts';
import { FpsBroadcastAudio, GUNSHOT_SIGNATURES } from './fps/fpsBroadcastAudio.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
const cards = Array.from({ length: 10 }, (_, i) => ({ id: `wa-${i}`, name: `Player ${i}`, stats: { rifling: 80, positioning: 80, entry: 80, sniping: 80, utility: 80, shotcalling: 80 } }));
const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[i], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .6 }])), teams: { blue: { plan, coach, chemistry }, red: { plan, coach, chemistry } } };
const game = () => new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 1337, identity, { mapId: 'fontessa' });
const scene = () => { const engine = new NullEngine(), s = new Scene(engine), mats = new Map(); return { engine, scene: s, getMat: (hex) => { if (!mats.has(hex)) { const m = new StandardMaterial(hex, s); m.diffuseColor = Color3.FromHexString(hex); mats.set(hex, m); } return mats.get(hex); }, dispose: () => { s.dispose(); engine.dispose(); } }; };

test('nobody leaves the ground during the buy phase', () => {
  const sim = game();
  assert.equal(sim.phase, 'freeze');
  for (const p of sim.actors) assert.equal(sim.tryStartJump(p), false, `${p.id} cannot start a jump in freeze`);
  for (let i = 0; i < 300 && sim.phase === 'freeze'; i++) { sim.step(); for (const p of sim.actors) assert.ok(!p.jump, `${p.id} jumped during the buy phase`); }
});

const defuseSetup = () => {
  const sim = game();
  Object.assign(sim, { phase: 'live', remaining: 90, time: 30, roundLiveAt: 10 });
  for (const a of sim.actors) Object.assign(a, { hp: 0, bomb: false, nextSense: Infinity, nextThink: Infinity, nextShot: Infinity });
  sim.bomb = { status: 'planted', site: 'B', x: 20, z: 24, remaining: 30 };
  const ct = sim.actors.find((a) => !a.attacking);
  Object.assign(ct, { hp: 100, kit: false, x: 20.3, z: 24, jumpY: sim.map.terrain.groundHeight({ x: 20.3, z: 24 }), jump: false, crouch: false, speed: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, channel: 0, goal: { x: 20.3, z: 24 }, path: [], nextThink: Infinity, nextSense: Infinity });
  return { sim, ct };
};

test('a defuse needs the defuser to look down at the device, and looking away loses it', () => {
  const { sim, ct } = defuseSetup();
  let started = -1;
  for (let i = 0; i < 90 && started < 0; i++) { sim.step(); if (ct.channel > 0) started = i; }
  assert.ok(started > 0, 'the defuse does not start on the first tick: the view has to come down first');
  assert.ok(ct.pitch < -.8 && ct.crouch, `defusing crouched, looking down (pitch ${ct.pitch.toFixed(2)})`);
  assert.equal(sim.bomb.defusing, true, 'the HUD flag is set while someone defuses');
  for (let i = 0; i < 10; i++) { sim.step(); assert.ok(ct.channel > 0, 'kept while the view stays on the device'); }
  const progress = ct.channel;
  ct.yaw += Math.PI; ct.pitch = 0;
  sim.pullOffDefuse = ((pull) => function (p) { pulled = true; return pull.call(this, p); })(sim.pullOffDefuse);
  let pulled = false;
  sim.step();
  assert.ok(pulled, 'looking away pulled the defuser off');
  assert.ok(ct.channel <= 1 / 30 + 1e-9 && ct.channel < progress, `the progress is lost (${progress.toFixed(2)} -> ${ct.channel.toFixed(2)}); a new defuse starts from zero`);
});

test('every item has a draw time and a third-person draw that ends exactly when it can be used', () => {
  const items = [...Object.keys(LIVE_WEAPONS), 'knife', 'bomb', 'smoke', 'flash', 'he', 'incendiary'];
  for (const item of items) {
    const draw = liveDrawTime(item), pistol = LIVE_WEAPONS[item]?.category === 'pistol';
    assert.ok(draw >= .55 && draw <= 1.4, `${item} draw ${draw}`);
    const start = operativeDrawPose(draw, item, pistol), done = operativeDrawPose(0, item, pistol);
    assert.ok(Math.hypot(start.drop, start.out, start.back) > .05 && Math.abs(start.cant) + Math.abs(start.yaw) + Math.abs(start.tilt) > .1, `${item} moves while it is drawn`);
    for (const k of ['drop', 'out', 'back', 'cant', 'tilt', 'yaw', 'progress']) assert.equal(Math.abs(done[k]), 0, `${item} ${k} settles exactly at use`);
  }
  assert.ok(liveDrawTime('sniper') > liveDrawTime('ak47') && liveDrawTime('ak47') > liveDrawTime('glock') && liveDrawTime('negev') >= liveDrawTime('sniper'), 'heavier guns take longer to bring up');
});

test('a handed-over gun is drawn first and leaves the hand only once it is in use', () => {
  const sim = game();
  Object.assign(sim, { phase: 'live', time: 30, liveElapsed: 10, remaining: 80 });
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity });
  const [donor, mate] = sim.actors.filter((a) => a.attacking);
  Object.assign(donor, { hp: 100, x: -19, z: -12, yaw: 0, weapon: 'ak47', primaryWeapon: 'ak47', equipped: 'glock', weaponReady: 0, lastDropAt: -100, damageAt: -100, seenAt: -100, lastShot: -100 });
  Object.assign(mate, { hp: 100, x: -19, z: -8 });
  let released = -1;
  assert.equal(sim.beginHandoff(donor, mate, 'Dropping rifle', 'ak47', () => { released = sim.time; }, mate.id), true);
  assert.equal(donor.equipped, 'ak47', 'the rifle comes out before it is dropped');
  assert.ok(Math.abs(donor.weaponReady - liveDrawTime('ak47')) < 1e-9);
  const t0 = sim.time;
  for (let i = 0; i < 150 && released < 0; i++) { sim.time += 1 / 30; donor.weaponReady = Math.max(0, donor.weaponReady - 1 / 30); sim.stepHandoff(donor, 1 / 30); }
  assert.ok(released > 0 && released - t0 >= liveDrawTime('ak47') - 1e-6, `released ${(released - t0).toFixed(2)} s after the start`);
});

test('the utility trail shows only the last second of flight and wears away from its tail', () => {
  const f = scene(), viewer = Object.create(FpsLiveViewer.prototype);
  Object.assign(viewer, { scene: f.scene, grenadeLineups: new Map(), grenadeOrigins: new Map(), lineupRound: 1, lineupTime: 0, mapRuntime: undefined });
  const grenade = launchLiveGrenade(31, 'smoke', 'thrower', 'red', { x: 0, z: -17 }, { x: 0, z: 6 }, 10, false, 'medium', 1.55);
  const frame = { round: 1, time: 10, attackTeam: 'red', players: [], grenades: [grenade] };
  const at = (t) => { const g = { ...grenade }; for (let s = 10; s < t - 1e-9; s += 1 / 30) stepLiveGrenade(g, Math.min(1 / 30, t - s)); return new Vector3(g.x, g.y, g.z); };
  try {
    const t = 10 + Math.min(1.6, grenade.detonateAt - 10 - .05);
    for (let s = 10.05; s <= t + 1e-9; s += 1 / 30) viewer.updateGrenadeLineups(frame, s);
    viewer.updateGrenadeLineups(frame, t);
    const view = viewer.grenadeLineups.get('grenade:31'), pos = view.line.getVerticesData(VertexBuffer.PositionKind), col = view.line.getVerticesData(VertexBuffer.ColorKind);
    const tail = new Vector3(pos[0], pos[1], pos[2]), head = new Vector3(...pos.slice(-3));
    assert.ok(Vector3.Distance(head, at(t)) < .05, 'the head is at the projectile');
    assert.ok(Vector3.Distance(tail, at(t - GRENADE_TRAIL_SECONDS)) < .08, `the tail is where the projectile was a second ago (${Vector3.Distance(tail, at(t - GRENADE_TRAIL_SECONDS)).toFixed(3)} m)`);
    assert.ok(Vector3.Distance(tail, at(10)) > .5, 'the start of the throw is no longer drawn');
    assert.ok(col[3] < .01 && col.at(-1) > .9, 'clear at the tail, solid at the projectile');
    for (let i = 7; i < col.length; i += 4) assert.ok(col[i] >= col[i - 4] - 1e-6, 'fading only toward the tail');
    frame.grenades = [];
    viewer.updateGrenadeLineups(frame, grenade.detonateAt + .5);
    assert.ok(viewer.grenadeLineups.has('grenade:31'), 'half a second after it lands the end of the trail is still there');
    viewer.updateGrenadeLineups(frame, grenade.detonateAt + GRENADE_TRAIL_SECONDS + .01);
    assert.equal(viewer.grenadeLineups.size, 0, 'and a second after it is gone');
  } finally { f.dispose(); }
});

test('shots are shown on the display clock and the trigger breaks as the bullet leaves', () => {
  const before = { x: 0, z: 0, yaw: 0, speed: 0, reload: 0, weaponReady: 0, channel: 0, equipped: 'ak47', ammo: 1, lastShot: 9.9, sprayIndex: 3, lastSwing: -100 };
  const current = { ...before, ammo: 0, lastShot: 10.03, sprayIndex: 4 };
  const early = interpolateLivePlayer(before, current, .5, 10.015);
  assert.equal(early.lastShot, 9.9, 'a shot the display clock has not reached is not shown yet');
  assert.equal(early.sprayIndex, 3);
  assert.equal(early.ammo, 1, 'do not lock the slide before the last round fires');
  assert.equal(interpolateLivePlayer(before, current, 1, 10.03).ammo, 0);
  assert.equal(interpolateLivePlayer(before, current, 1, 10.03).lastShot, 10.03);
  assert.equal(viewmodelTriggerSqueeze(10.03 - TRIGGER_LEAD - .001, 9, 10.03), 0, 'at rest before the lead');
  assert.ok(viewmodelTriggerSqueeze(10.03 - TRIGGER_LEAD / 2, 9, 10.03) > .2, 'already squeezing before the shot');
  assert.equal(viewmodelTriggerSqueeze(10.03, 10.03), 1, 'fully pressed when the bullet leaves');
  assert.equal(viewmodelTriggerSqueeze(10.2, 10.03), 0, 'let out after the shot');
  // The drawn trigger finger moves back toward the grip when it squeezes.
  const f = scene();
  try {
    const root = createViewmodelMesh('ak47', 'red', 'trig', f.scene, f.getMat, true), finger = root.metadata.trigger;
    assert.ok(finger, 'the viewmodel exposes its trigger finger');
    const tip = () => { finger.computeWorldMatrix(true); const pos = finger.getVerticesData(VertexBuffer.PositionKind), m = finger.getWorldMatrix(), piv = Vector3.TransformCoordinates(finger.getPivotPoint(), m); let best, bd = -1;
      for (let i = 0; i < pos.length; i += 3) { const v = Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), m), d = Vector3.Distance(v, piv); if (d > bd) { bd = d; best = v; } } return best; };
    root.computeWorldMatrix(true);
    const rest = tip(); squeezeTriggerFinger(finger, 1); const pressed = tip();
    assert.ok(pressed.z - rest.z < -.002, `the fingertip comes back ${((rest.z - pressed.z) * 1000).toFixed(1)} mm`);
    assert.ok(Vector3.Distance(rest, pressed) < .015, 'a squeeze, not a grab');
  } finally { f.dispose(); }
});

test('the two sides carry different knives: a flat-spined tanto and a clip-point bowie', () => {
  const f = scene();
  try {
    const spineAt = (attacking) => {
      const root = create3DWeaponMesh('knife', `k-${attacking}`, f.scene, f.getMat, attacking), blade = root.getChildMeshes().find((m) => /knife-blade$/.test(m.name));
      const pos = blade.getVerticesData(VertexBuffer.PositionKind); let top = -1;
      for (let i = 0; i < pos.length; i += 3) if (pos[i + 2] > .29 && pos[i + 2] < .31) top = Math.max(top, pos[i + 1]);
      return top;
    };
    const ct = spineAt(false), t = spineAt(true);
    assert.ok(ct > .015, `CT spine runs flat to the tip (${ct.toFixed(4)})`);
    assert.ok(t < .012, `T spine falls along the clip (${t.toFixed(4)})`);
  } finally { f.dispose(); }
});

test('every gun has its own report, and headshots crack or gush, unlike any body hit', () => {
  const sigs = Object.entries(GUNSHOT_SIGNATURES), keys = new Set(sigs.map(([, s]) => JSON.stringify(s)));
  assert.deepEqual(new Set(Object.keys(GUNSHOT_SIGNATURES)), new Set(Object.keys(LIVE_WEAPONS)));
  assert.equal(keys.size, sigs.length, 'no two weapons share a synthesized report');
  const hit = (region, lethal) => {
    const audio = new FpsBroadcastAudio(), tones = [], bursts = [];
    Object.assign(audio, { playTone: (_c, _w, _at, dur, from, _to, level) => tones.push({ dur, from, level }), playNoiseBurst: (_c, _at, dur, _p, level, _t, freq) => bursts.push({ dur, freq, level }) });
    audio.playImpact({ currentTime: 0 }, region, lethal, 1, 0);
    return { tones, bursts };
  };
  // Owner decisions: no metallic helmet ping (5 December 2026); a survived headshot cracks, a kill gushes (6 December).
  const head = hit('head', false), body = hit('body', false), kill = hit('head', true);
  for (const shot of [head, kill]) {
    assert.ok(!shot.tones.some((t) => t.from >= 1000), 'no headshot rings like metal');
    assert.ok(shot.bursts.some((b) => b.freq >= 3000), 'a headshot snaps above the body thud');
  }
  assert.ok(!body.tones.some((t) => t.from > 1000) && !body.bursts.some((b) => b.freq > 1000), 'body hits stay low');
  assert.notDeepEqual(kill, head, 'a killing headshot sounds different from one the target survives');
});

const feetRun = (legs) => {
  const feet = createOperativeFeet(), dt = 1 / 60, at = { x: 0, z: 0, floorY: 0, feetYaw: 0, crouch: 0, time: 0 }, lower = { initialized: false, feetYaw: 0, turnStepPhase: 0, turnStepDir: 0, turnStepWeight: 0 };
  stepOperativeFeet(feet, at);
  let widest = 0, hang = 0, hangMax = 0;
  for (const [sec, speed, heading, crouch, measure] of legs) for (let i = 0; i < sec * 60; i++) {
    const dx = Math.sin(heading) * speed * dt, dz = Math.cos(heading) * speed * dt;
    at.time += dt; at.x += dx; at.z += dz; at.crouch = Math.min(1, Math.max(0, at.crouch + (crouch ? 1 : -1) * dt / .2));
    at.feetYaw = stepOperativeLowerBody(lower, 0, dx, dz, speed, false, at.crouch, dt).feetYaw;
    stepOperativeFeet(feet, at);
    if (measure) for (const f of feet.feet) if (!f.swinging) widest = Math.max(widest, Math.abs((f.x - at.x) * Math.cos(at.feetYaw) - (f.z - at.z) * Math.sin(at.feetYaw)));
    hang = speed === 0 && feet.feet.some((f) => f.swinging) ? hang + dt : 0; hangMax = Math.max(hangMax, hang);
  }
  return { widest, hangMax };
};

test('crouching out of a fast strafe keeps the boots under the body, and a stop sets a lifted foot down promptly', () => {
  const L = -Math.PI / 2, R = Math.PI / 2;
  const crouched = feetRun([[.8, 4.1, L, 0, 0], [.4, 1.55, L, 1, 0], [.6, 1.55, R, 1, 1], [.6, 1.55, L, 1, 1], [.6, 1.55, R, 1, 1]]);
  assert.ok(crouched.widest <= .43, `widest planted boot ${crouched.widest.toFixed(3)} m to the side while crouched`);
  const stop = feetRun([[.8, 4.1, L, 0, 0], [1.2, 0, 0, 0, 0]]);
  assert.ok(stop.hangMax <= .35, `a foot hangs ${stop.hangMax.toFixed(2)} s after a stop`);
});

test('a shouldered gun stays out of the drawn chest', async () => {
  const f = scene(), lib = new OperativeRigLibrary(f.scene);
  try {
    for (const force of ['ct', 't']) await lib.loadFromBuffer(force, readFileSync(resolve('public/models/fps-operatives', `${force}-operative.glb`)));
    let n = 0, worst = 0, where = '';
    for (const weapon of ['ak47', 'sniper', 'nova']) for (const force of ['ct', 't']) for (const crouch of [false, true]) {
      const id = `g-${n++}`, operative = createTacticalOperativeMesh(force, id, f.scene, f.getMat, 0), rig = lib.instantiate(force, id);
      rig.root.parent = operative.root; operative.rigged = rig;
      const gunNode = create3DWeaponMesh(weapon, `${id}-gun`, f.scene, f.getMat, force === 't', true), view = { operative, force, gunNode, gunWeapon: weapon, rig };
      const p = { id, hp: 100, x: 0, z: 0, yaw: 0, pitch: 0, weapon, equipped: weapon, speed: 0, crouch, channel: 0, reload: 0, reloadDuration: 2, weaponReady: 0, lastShot: -100, lastSwing: -100, blinded: 0, attacking: force === 't', jump: false, jumpY: 0, groundY: 0, jumpVy: 0 };
      for (let i = 0; i < 90; i++) applyOperativeAnimation(view, p, 10 + i / 60, 1 / 60);
      operative.root.computeWorldMatrix(true); rig.root.computeWorldMatrix(true); for (const b of rig.boneList) b.computeWorldMatrix(true);
      // Skinned torso surface (hands and forearms left out) and how deep any gun vertex sits beneath it.
      const pts = [], nrm = [];
      for (const mesh of rig.meshes.filter((m) => /Body|Gear/.test(m.name))) {
        const skel = mesh.skeleton; skel.prepare(true);
        const ms = skel.getTransformMatrices(mesh), pos = mesh.getVerticesData(VertexBuffer.PositionKind), nor = mesh.getVerticesData(VertexBuffer.NormalKind), idx = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind), wts = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
        mesh.computeWorldMatrix(true); const w = mesh.getWorldMatrix();
        for (let v = 0; v < pos.length / 3; v++) {
          let best = 0; for (let k = 1; k < 4; k++) if (wts[v * 4 + k] > wts[v * 4 + best]) best = k;
          if (/Hand|Fore/.test(skel.bones[idx[v * 4 + best]]?.name ?? '')) continue;
          const q = new Vector3(), nn = new Vector3();
          for (let k = 0; k < 4; k++) { const wt = wts[v * 4 + k]; if (!wt) continue; const o = idx[v * 4 + k] * 16, x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], a = nor[v * 3], b = nor[v * 3 + 1], c = nor[v * 3 + 2];
            q.addInPlaceFromFloats(wt * (x * ms[o] + y * ms[o + 4] + z * ms[o + 8] + ms[o + 12]), wt * (x * ms[o + 1] + y * ms[o + 5] + z * ms[o + 9] + ms[o + 13]), wt * (x * ms[o + 2] + y * ms[o + 6] + z * ms[o + 10] + ms[o + 14]));
            nn.addInPlaceFromFloats(wt * (a * ms[o] + b * ms[o + 4] + c * ms[o + 8]), wt * (a * ms[o + 1] + b * ms[o + 5] + c * ms[o + 9]), wt * (a * ms[o + 2] + b * ms[o + 6] + c * ms[o + 10])); }
          pts.push(Vector3.TransformCoordinates(q, w)); nrm.push(Vector3.TransformNormal(nn, w).normalize());
        }
      }
      for (const m of gunNode.getChildMeshes()) {
        const pos = m.getVerticesData(VertexBuffer.PositionKind); if (!pos) continue; m.computeWorldMatrix(true); const mw = m.getWorldMatrix();
        for (let i = 0; i < pos.length; i += 6) {
          const g = Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), mw); let bi = -1, bd = .05 * .05;
          for (let j = 0; j < pts.length; j++) { const d = Vector3.DistanceSquared(g, pts[j]); if (d < bd) { bd = d; bi = j; } }
          if (bi >= 0) { const depth = -Vector3.Dot(g.subtract(pts[bi]), nrm[bi]); if (depth > worst) { worst = depth; where = `${weapon} ${force} crouch=${crouch}`; } }
        }
      }
      operative.root.dispose(); rig.root.dispose(); for (const m of rig.meshes) m.dispose(); gunNode.dispose();
    }
    assert.ok(worst < .012, `deepest gun point ${(worst * 1000).toFixed(1)} mm inside the drawn torso (${where})`);
  } finally { lib.dispose(); f.dispose(); }
});
