// CT & T model polish (2026-11-29): hands on the weapon, upper body on the aim, planted feet, sound meshes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Color3, NullEngine, Quaternion, Scene, StandardMaterial, TransformNode, Vector3, VertexBuffer } from '@babylonjs/core';
import {
  applyOperativeAnimation,
  captureOperativeRagdollPose,
  create3DWeaponMesh,
  createTacticalOperativeMesh,
  WEAPON_GRIP_PROFILES,
} from './fps/fpsLiveViewer.ts';
import { attachCarriedUtilityToRig, OPERATIVE_PALM_POINT, OPERATIVE_RIG_BONES, OperativeRigLibrary } from './fps/fpsOperativeRig.ts';

const MODELS_DIR = resolve('public/models/fps-operatives');
const FORCES = ['ct', 't'];

async function withRigs(run) {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const mats = new Map();
  const getMat = (hex) => {
    if (!mats.has(hex)) {
      const m = new StandardMaterial(hex, scene);
      m.diffuseColor = Color3.FromHexString(hex);
      mats.set(hex, m);
    }
    return mats.get(hex);
  };
  const lib = new OperativeRigLibrary(scene);
  let serial = 0;
  try {
    for (const force of FORCES) await lib.loadFromBuffer(force, readFileSync(resolve(MODELS_DIR, `${force}-operative.glb`)));
    const spawn = (force) => {
      const id = `polish-${force}-${serial++}`;
      const operative = createTacticalOperativeMesh(force, id, scene, getMat, 0);
      const rig = lib.instantiate(force, id);
      rig.root.parent = operative.root;
      attachCarriedUtilityToRig(rig, operative.utilityCarry);
      operative.rigged = rig;
      return { operative, force, gunNode: new TransformNode(`gun-${id}`, scene), rig };
    };
    await run({ scene, getMat, spawn });
  } finally {
    lib.dispose();
    scene.dispose();
    engine.dispose();
  }
}

const player = (over = {}) => ({
  id: 'polish', hp: 100, x: 0, z: 0, yaw: 0, pitch: 0, weapon: 'ak47', equipped: 'ak47', speed: 0, crouch: false,
  channel: 0, reload: 0, reloadDuration: 2.4, weaponReady: 0, lastShot: -100, lastSwing: -100, blinded: 0, attacking: true,
  jump: false, jumpY: 0, groundY: 0, jumpVy: 0, ...over,
});
/** Plays a pose until it settles; `from` is the yaw the feet are planted at first. */
function settle(view, p, frames = 60, from = p.yaw, t0 = 10) {
  view.operative.root.position.set(p.x, p.jumpY, p.z);
  for (let i = 0; i < 30; i++) applyOperativeAnimation(view, { ...p, yaw: from }, t0 + i / 60, 1 / 60);
  for (let i = 0; i < frames; i++) applyOperativeAnimation(view, p, t0 + 0.5 + i / 60, 1 / 60);
  view.operative.root.computeWorldMatrix(true);
  view.rig.root.computeWorldMatrix(true);
  for (const bone of view.rig.boneList) bone.computeWorldMatrix(true);
  view.gunNode.computeWorldMatrix(true);
}
const palmOf = (rig, side, hold) => {
  const [inward, down, thumb] = OPERATIVE_PALM_POINT[hold];
  return Vector3.TransformCoordinates(new Vector3(side === 'Left' ? -inward : inward, down, thumb), rig.bones[`${side}Hand`].getWorldMatrix());
};
const leftHoldOf = (profile) => profile.leftHold ?? (profile.pistol ? 'pistol' : 'support');
const chestYaw = (rig) => {
  const m = rig.bones.Chest.getWorldMatrix().m;
  return Math.atan2(m[8], m[10]);
};

test('Operative polish 1: both palms close on every weapon, standing, crouched, turned and pitched', async () => {
  await withRigs(({ spawn }) => {
    const worst = { mm: 0, label: '' };
    for (const [weapon, profile] of Object.entries(WEAPON_GRIP_PROFILES)) {
      const view = spawn(weapon.startsWith('m4') || weapon === 'usp_s' ? 'ct' : 't');
      for (const pose of [{}, { crouch: true }, { yaw: 0.5 }, { yaw: -0.5 }, { yaw: 0.5, crouch: true }, { pitch: 0.35 }, { pitch: -0.35 }]) {
        settle(view, player({ equipped: weapon, weapon: ['knife', 'bomb'].includes(weapon) ? 'ak47' : weapon, ...pose }), 90, 0);
        for (const side of weapon === 'knife' ? ['Right'] : ['Right', 'Left']) {
          const anchor = side === 'Right' ? profile.rightHand : profile.leftHand;
          const grip = Vector3.TransformCoordinates(new Vector3(...anchor), view.gunNode.getWorldMatrix());
          const mm = Vector3.Distance(grip, palmOf(view.rig, side, side === 'Right' ? 'grip' : leftHoldOf(profile))) * 1000;
          if (mm > worst.mm) Object.assign(worst, { mm, label: `${weapon} ${side} ${JSON.stringify(pose)}` });
        }
      }
    }
    assert.ok(worst.mm < 15, `palms stay within 15 mm of their grips (worst ${worst.mm.toFixed(1)} mm: ${worst.label})`);
  });
});

test('Operative polish 2: the skinned chest turns onto the aim while the feet stay planted', async () => {
  await withRigs(({ spawn }) => {
    for (const force of FORCES) {
      const view = spawn(force);
      settle(view, player({ attacking: force === 't' }), 60, 0);
      const rest = chestYaw(view.rig);
      for (const yaw of [0.5, -0.5]) {
        settle(view, player({ attacking: force === 't', yaw }), 60, 0);
        const turned = chestYaw(view.rig) - rest;
        assert.ok(Math.abs(view.operative.feetYaw ?? 0) < 0.1, `${force} feet stay planted (${view.operative.feetYaw})`);
        assert.ok(Math.abs(turned - yaw) < 0.1, `${force} chest follows aim ${yaw} (turned ${turned.toFixed(3)})`);
      }
    }
  });
});

test('Operative polish 3: the arm solver keeps the skeleton\'s segment lengths', async () => {
  await withRigs(({ spawn }) => {
    const view = spawn('t');
    const span = (a, b) => Vector3.Distance(view.rig.bones[a].getAbsolutePosition(), view.rig.bones[b].getAbsolutePosition());
    const bind = (a, b) => Vector3.Distance(view.rig.bindWorldPos[a], view.rig.bindWorldPos[b]);
    for (const pose of [{}, { crouch: true, yaw: 0.5 }, { reload: 1.2 }, { blinded: 2 }, { channel: 1.4, equipped: 'bomb', crouch: true }]) {
      settle(view, player(pose), 60, 0);
      for (const side of ['Left', 'Right']) {
        for (const [a, b] of [['UpperArm', 'Forearm'], ['Forearm', 'Hand']]) {
          assert.ok(Math.abs(span(side + a, side + b) - bind(side + a, side + b)) < 1e-3, `${side} ${a} length in ${JSON.stringify(pose)}`);
        }
      }
      for (const bone of view.rig.boneList) assert.ok(Math.abs(Quaternion.Dot(bone.rotationQuaternion, bone.rotationQuaternion) - 1) < 1e-3, `${bone.name} unit rotation`);
    }
  });
});

test('Operative polish 4: boots belong to the foot bones and stay flat in a crouch', async () => {
  for (const force of FORCES) {
    const { gltf, bin } = parseGlb(readFileSync(resolve(MODELS_DIR, `${force}-operative.glb`)));
    const prim = gltf.meshes.find((m) => m.name === 'Operative_Body').primitives[0];
    const pos = readAccessor(gltf, bin, prim.attributes.POSITION), jnt = readAccessor(gltf, bin, prim.attributes.JOINTS_0), wgt = readAccessor(gltf, bin, prim.attributes.WEIGHTS_0);
    const feet = ['LeftFoot', 'RightFoot'].map((n) => OPERATIVE_RIG_BONES.indexOf(n));
    let checked = 0, kneeBlends = 0;
    for (let v = 0; v < pos.length / 3; v++) {
      let foot = 0, strongest = 0;
      for (let k = 0; k < 4; k++) {
        if (feet.includes(jnt[v * 4 + k])) foot += wgt[v * 4 + k];
        strongest = Math.max(strongest, wgt[v * 4 + k]);
      }
      if (pos[v * 3 + 1] < 0.07) { checked++; assert.ok(foot > 0.97, `${force} boot vertex at y=${pos[v * 3 + 1].toFixed(3)} follows the foot (${foot.toFixed(2)})`); }
      if (pos[v * 3 + 1] > 0.40 && pos[v * 3 + 1] < 0.50 && strongest < 0.9) kneeBlends++;
    }
    assert.ok(checked > 150, `${force} has a modelled boot (${checked})`);
    assert.ok(kneeBlends > 40, `${force} knee bends over several rings (${kneeBlends})`);
  }
  await withRigs(({ spawn }) => {
    const view = spawn('ct');
    settle(view, player({ equipped: 'm4a1_s', weapon: 'm4a1_s', attacking: false, crouch: true }), 60, 0);
    for (const foot of ['LeftFoot', 'RightFoot']) {
      const m = view.rig.bones[foot].getWorldMatrix().m;
      assert.ok(m[5] > 0.93, `${foot} sole stays near level in a crouch (up.y ${m[5].toFixed(2)})`);
    }
  });
});

test('Operative polish 5: a death pose is captured in the aim frame, and grenades ride the torso', async () => {
  await withRigs(({ spawn }) => {
    const view = spawn('t');
    settle(view, player({ yaw: 0.5 }), 60, 0);
    const twist = view.operative.torsoTwist;
    assert.ok(Math.abs(twist) > 0.3, 'the pose is twisted');
    const pose = captureOperativeRagdollPose(view.operative);
    // Shoulders face the aim, so in the aim frame the shoulder line runs across, not diagonally.
    const across = [pose.rs[0] - pose.ls[0], pose.rs[2] - pose.ls[2]];
    const angle = Math.atan2(-across[1], across[0]);
    assert.ok(Math.abs(angle) < 0.2, `captured shoulders face the aim yaw (off by ${angle.toFixed(2)})`);
    // The same capture in the feet frame would be rotated by the twist.
    const world = view.rig.bones.Chest.getAbsolutePosition();
    const c = Math.cos(0.5), s = Math.sin(0.5);
    assert.ok(Math.abs(pose.chest[0] - (world.x * c - world.z * s)) < 1e-3 && Math.abs(pose.chest[2] - (world.x * s + world.z * c)) < 1e-3, 'chest captured at the aim yaw');

    for (const { kind, mesh } of view.operative.utilityCarry) {
      assert.equal(mesh.parent, view.rig.bones.Spine, `${kind} hangs from the skinned torso`);
      mesh.computeWorldMatrix(true);
      const spine = view.rig.bones.Spine.getAbsolutePosition();
      const at = mesh.getAbsolutePosition();
      const reach = Math.hypot(at.x - spine.x, at.z - spine.z);
      assert.ok(reach > 0.12 && reach < 0.22 && Math.abs(at.y - spine.y) < 0.09, `${kind} stands in its belt pouch (reach ${reach.toFixed(3)}, dy ${(at.y - spine.y).toFixed(3)})`);
    }
  });
});

test('Operative polish 6: meshes are outward-facing, in budget, and occlusion-shaded', () => {
  for (const force of FORCES) {
    const { gltf, bin } = parseGlb(readFileSync(resolve(MODELS_DIR, `${force}-operative.glb`)));
    assert.equal(gltf.meshes.length, 4);
    let vertices = 0, darkest = 1, brightest = 0;
    for (const mesh of gltf.meshes) {
      const prim = mesh.primitives[0];
      const pos = readAccessor(gltf, bin, prim.attributes.POSITION), nrm = readAccessor(gltf, bin, prim.attributes.NORMAL), col = readAccessor(gltf, bin, prim.attributes.COLOR_0), idx = readAccessor(gltf, bin, prim.indices);
      vertices += pos.length / 3;
      for (const c of col) { assert.ok(c >= 0 && c <= 1, `${force} colour in range`); darkest = Math.min(darkest, c); brightest = Math.max(brightest, c); }
      let against = 0, area = 0;
      const at = (a, i) => new Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
      for (let t = 0; t < idx.length; t += 3) {
        const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
        const face = Vector3.Cross(at(pos, b).subtract(at(pos, a)), at(pos, c).subtract(at(pos, a)));
        const size = face.length();
        area += size;
        if (Vector3.Dot(face, at(nrm, a).add(at(nrm, b)).add(at(nrm, c))) < 0) against += size;
      }
      assert.ok(against / area < 0.004, `${force} ${mesh.name} normals agree with the winding (${((against / area) * 100).toFixed(2)}% against)`);
    }
    assert.ok(vertices < 14000, `${force} stays within 14,000 vertices (${vertices})`);
    assert.ok(darkest < 0.02 && brightest > 0.4, `${force} keeps shading range (${darkest.toFixed(3)}..${brightest.toFixed(3)})`);
  }
});

test('Operative polish 7: the curved rifle magazine is closed, outward-facing and its own piece', async () => {
  await withRigs(({ scene, getMat }) => {
    for (const weapon of ['ak47', 'rifle', 'budget_t']) {
      const root = create3DWeaponMesh(weapon, `mag-${weapon}`, scene, getMat, true);
      const mags = root.getChildMeshes().filter((m) => /-mag(-\d)?$/.test(m.name));
      assert.equal(mags.length, 1, `${weapon} has one magazine piece`);
      const pos = mags[0].getVerticesData(VertexBuffer.PositionKind), nrm = mags[0].getVerticesData(VertexBuffer.NormalKind), idx = mags[0].getIndices();
      // Every piece of it is closed: ribs, floor plate and top round are sunk into the body.
      const key = (i) => [0, 1, 2].map((k) => Math.round(pos[i * 3 + k] * 4e4)).join(), edges = new Map();
      for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const e = `${key(idx[t + k])}|${key(idx[t + (k + 1) % 3])}`; edges.set(e, (edges.get(e) ?? 0) + 1); }
      for (const [e, n] of edges) { const [p, q] = e.split('|'); assert.equal(edges.get(`${q}|${p}`) ?? 0, n, `${weapon} magazine is closed`); }
      // Faces agree with their normals and enclose a positive volume, so nothing is inside out.
      const at = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], sub = (a, b) => a.map((v, k) => v - b[k]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a.reduce((n, v, k) => n + v * b[k], 0);
      let against = 0, area = 0, volume = 0;
      for (let t = 0; t < idx.length; t += 3) {
        const [a, b, c] = [at(pos, idx[t]), at(pos, idx[t + 1]), at(pos, idx[t + 2])], face = cross(sub(a, b), sub(c, b)), size = Math.hypot(...face);
        area += size; volume += dot(a, face);
        if (dot(face, at(nrm, idx[t]).map((v, k) => v + at(nrm, idx[t + 1])[k] + at(nrm, idx[t + 2])[k])) < 0) against += size;
      }
      assert.ok(against / area < 0.02 && volume > 0, `${weapon} magazine faces outward`);
    }
  });
});

function parseGlb(buffer) {
  const jsonLen = buffer.readUInt32LE(12);
  const gltf = JSON.parse(buffer.subarray(20, 20 + jsonLen).toString('utf8'));
  const start = 20 + jsonLen;
  return { gltf, bin: buffer.subarray(start + 8, start + 8 + buffer.readUInt32LE(start)) };
}
function readAccessor(gltf, bin, index) {
  const acc = gltf.accessors[index], view = gltf.bufferViews[acc.bufferView];
  const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type];
  const bytes = new Uint8Array(bin.subarray((view.byteOffset ?? 0) + (acc.byteOffset ?? 0), (view.byteOffset ?? 0) + (acc.byteOffset ?? 0) + view.byteLength));
  const Kind = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[acc.componentType];
  return new Kind(bytes.buffer, 0, acc.count * size);
}
