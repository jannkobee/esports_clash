// 2026-12-03: crouched gait, crouch-jump weapon hold and weapons kept out of the body, measured on the drawn
// CT/T rigs (physics and rendering: strict).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Color3, NullEngine, Scene, StandardMaterial, TransformNode, Vector3, VertexBuffer } from '@babylonjs/core';
import { applyOperativeAnimation, create3DWeaponMesh, createTacticalOperativeMesh } from './fps/fpsLiveViewer.ts';
import { OperativeRigLibrary } from './fps/fpsOperativeRig.ts';

const MODELS_DIR = resolve('public/models/fps-operatives');
async function withRigs(run) {
  const engine = new NullEngine(), scene = new Scene(engine), mats = new Map();
  const getMat = hex => { if (!mats.has(hex)) { const m = new StandardMaterial(hex, scene); m.diffuseColor = Color3.FromHexString(hex); mats.set(hex, m); } return mats.get(hex); };
  const lib = new OperativeRigLibrary(scene);
  let n = 0;
  try {
    for (const force of ['ct', 't']) await lib.loadFromBuffer(force, readFileSync(resolve(MODELS_DIR, `${force}-operative.glb`)));
    await run((force, weapon) => {
      const id = `fit-${n++}`, operative = createTacticalOperativeMesh(force, id, scene, getMat, 0), rig = lib.instantiate(force, id);
      rig.root.parent = operative.root; operative.rigged = rig;
      const gunNode = weapon ? create3DWeaponMesh(weapon, `${id}-gun`, scene, getMat, force === 't', true) : new TransformNode(`${id}-gun`, scene);
      return { operative, force, gunNode, gunWeapon: weapon, rig };
    });
  } finally { lib.dispose(); scene.dispose(); engine.dispose(); }
}
const player = (over = {}) => ({
  id: 'fit', hp: 100, x: 0, z: 0, yaw: 0, pitch: 0, weapon: 'm4a1_s', equipped: 'm4a1_s', speed: 0, crouch: false, channel: 0, reload: 0, reloadDuration: 2,
  weaponReady: 0, lastShot: -100, lastSwing: -100, blinded: 0, attacking: false, jump: false, jumpY: 0, groundY: 0, jumpVy: 0, ...over,
});
const refresh = view => { view.operative.root.computeWorldMatrix(true); view.rig.root.computeWorldMatrix(true); for (const b of view.rig.boneList) b.computeWorldMatrix(true); };
const bone = (view, name) => Vector3.TransformCoordinates(Vector3.Zero(), view.rig.bones[name].getWorldMatrix());

test('crouched strafes keep the knees apart and the boots on their own side through reversals', async () => {
  await withRigs(async spawn => {
    for (const force of ['ct', 't']) {
      const view = spawn(force), p = player({ speed: 1.55, crouch: true }), dt = 1 / 60;
      let minKnee = Infinity, crossed = 0, sign;
      for (let i = 0; i < 360; i++) {
        p.x += (i % 140 < 70 ? 1 : -1) * p.speed * dt;
        view.operative.root.position.set(p.x, 0, p.z);
        applyOperativeAnimation(view, p, 10 + i * dt, dt);
        refresh(view);
        if (i < 30) continue;
        const yaw = view.operative.feetYaw ?? 0, right = v => v.x * Math.cos(yaw) - v.z * Math.sin(yaw);
        const knees = right(bone(view, 'RightLeg')) - right(bone(view, 'LeftLeg')), boots = right(bone(view, 'RightFoot')) - right(bone(view, 'LeftFoot'));
        sign ??= Math.sign(boots) || 1;
        minKnee = Math.min(minKnee, knees * sign);
        if (boots * sign < 0) crossed++;
      }
      assert.equal(crossed, 0, `${force}: boots never cross`);
      assert.ok(minKnee > .12, `${force}: knees stay apart in a crouched side-step (closest ${(minKnee * 1000).toFixed(0)} mm)`);
    }
  });
});

test('a crouch-jump keeps both hands on the gun and the gun at the shoulder from take-off to landing', async () => {
  await withRigs(async spawn => {
    for (const [force, weapon] of [['ct', 'm4a1_s'], ['t', 'ak47']]) {
      const view = spawn(force, weapon), p = player({ weapon, equipped: weapon, attacking: force === 't', speed: 4.1 }), dt = 1 / 60;
      const vy0 = 4.2 * 1.15, g = 12.5, start = .6, rows = [];
      for (let i = 0; i < 120; i++) {
        const t = i * dt, air = t - start;
        if (air >= 0 && air <= 2 * vy0 / g) Object.assign(p, { jump: true, crouch: air > .05, jumpY: vy0 * air - .5 * g * air * air, jumpVy: vy0 - g * air });
        else Object.assign(p, { jump: false, crouch: false, jumpY: 0, jumpVy: 0 });
        p.z += p.speed * dt;
        view.operative.root.position.set(p.x, p.jumpY, p.z);
        applyOperativeAnimation(view, p, 10 + t, dt);
        refresh(view); view.gunNode.computeWorldMatrix(true);
        const gun = view.gunNode.getAbsolutePosition();
        rows.push({ hands: Math.max(Vector3.Distance(bone(view, 'RightHand'), gun), Vector3.Distance(bone(view, 'LeftHand'), gun)),
          shoulder: gun.y - bone(view, 'RightUpperArm').y });
      }
      const mean = (a, k) => a.reduce((s, r) => s + r[k], 0) / a.length;
      const ground = rows.slice(10, 30), airborne = rows.slice(50, 80);
      assert.ok(Math.max(...airborne.map(r => r.hands)) < Math.max(...ground.map(r => r.hands)) + .05, `${force}: hands stay on the gun in the air`);
      assert.ok(Math.abs(mean(airborne, 'shoulder') - mean(ground, 'shoulder')) < .08,
        `${force}: the gun stays at the shoulder (moved ${(Math.abs(mean(airborne, 'shoulder') - mean(ground, 'shoulder')) * 1000).toFixed(0)} mm)`);
    }
  });
});

const HELD = /Hand|ForeArm|Forearm|Thumb|Index|Middle|Ring|Pinky/;
function torsoSurface(rig) {
  const pts = [], nrm = [], grid = new Map(), cell = .04, key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (const mesh of rig.meshes.filter(m => /Body|Gear/.test(m.name))) {
    // Skinned here, never with applySkeleton: a clone shares the model's geometry, so applySkeleton would rewrite
    // the vertices of every rig made from it and each later measurement would skin an already skinned body.
    const skel = mesh.skeleton; skel.prepare(true);
    const mats = skel.getTransformMatrices(mesh), pos = mesh.getVerticesData(VertexBuffer.PositionKind), nor = mesh.getVerticesData(VertexBuffer.NormalKind);
    const idx = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind), wts = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
    mesh.computeWorldMatrix(true); const w = mesh.getWorldMatrix().m;
    for (let v = 0; v < pos.length / 3; v++) {
      let best = 0; for (let k = 1; k < 4; k++) if (wts[v * 4 + k] > wts[v * 4 + best]) best = k;
      if (HELD.test(skel.bones[idx[v * 4 + best]]?.name ?? '')) continue;
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], a = nor[v * 3], b = nor[v * 3 + 1], c = nor[v * 3 + 2];
      let sx = 0, sy = 0, sz = 0, nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < 4; k++) {
        const wt = wts[v * 4 + k]; if (!wt) continue; const o = idx[v * 4 + k] * 16;
        sx += wt * (x * mats[o] + y * mats[o + 4] + z * mats[o + 8] + mats[o + 12]); sy += wt * (x * mats[o + 1] + y * mats[o + 5] + z * mats[o + 9] + mats[o + 13]); sz += wt * (x * mats[o + 2] + y * mats[o + 6] + z * mats[o + 10] + mats[o + 14]);
        nx += wt * (a * mats[o] + b * mats[o + 4] + c * mats[o + 8]); ny += wt * (a * mats[o + 1] + b * mats[o + 5] + c * mats[o + 9]); nz += wt * (a * mats[o + 2] + b * mats[o + 6] + c * mats[o + 10]);
      }
      const q = new Vector3(sx * w[0] + sy * w[4] + sz * w[8] + w[12], sx * w[1] + sy * w[5] + sz * w[9] + w[13], sx * w[2] + sy * w[6] + sz * w[10] + w[14]);
      const k = key(q.x, q.y, q.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(pts.length);
      pts.push(q); nrm.push(new Vector3(nx * w[0] + ny * w[4] + nz * w[8], nx * w[1] + ny * w[5] + nz * w[9], nx * w[2] + ny * w[6] + nz * w[10]).normalize());
    }
  }
  return q => { let best = -1, bd = Infinity; const cx = Math.floor(q.x / cell), cy = Math.floor(q.y / cell), cz = Math.floor(q.z / cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const i of grid.get(`${cx + a},${cy + b},${cz + c}`) ?? []) { const d = Vector3.DistanceSquared(q, pts[i]); if (d < bd) { bd = d; best = i; } }
    if (best < 0) return 0; const d = q.subtract(pts[best]); return d.length() < .05 ? Math.max(0, -Vector3.Dot(d, nrm[best])) : 0; };
}

test('rifles, the AWP and SMGs are held in front of the body and vest, standing and crouched, on both models', async () => {
  await withRigs(async spawn => {
    for (const force of ['ct', 't']) for (const weapon of ['ak47', 'm4a1_s', 'mp9', 'sniper']) for (const crouch of [false, true]) {
      const view = spawn(force, weapon), p = player({ weapon, equipped: weapon, attacking: force === 't', crouch, speed: crouch ? 1.55 : 0 });
      for (let i = 0; i < 70; i++) { p.z += p.speed / 60; view.operative.root.position.set(p.x, 0, p.z); applyOperativeAnimation(view, p, 10 + i / 60, 1 / 60); }
      refresh(view);
      const inside = torsoSurface(view.rig);
      let deepest = 0, count = 0;
      for (const m of view.gunNode.getChildMeshes()) {
        m.computeWorldMatrix(true); const wm = m.getWorldMatrix(), pos = m.getVerticesData(VertexBuffer.PositionKind); if (!pos) continue;
        for (let v = 0; v < pos.length / 3; v++) { const depth = inside(Vector3.TransformCoordinates(new Vector3(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]), wm)); if (depth > .004) { count++; deepest = Math.max(deepest, depth); } }
      }
      assert.ok(deepest < .016, `${force} ${weapon}${crouch ? ' crouched' : ''}: ${count} gun points up to ${(deepest * 1000).toFixed(0)} mm inside the body`);
    }
  });
});
