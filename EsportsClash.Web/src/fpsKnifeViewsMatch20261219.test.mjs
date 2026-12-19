// Knife carry (2026-12-19): first person held as CS2 does, and third person showing the same hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Color3, FreeCamera, NullEngine, Scene, StandardMaterial, TransformNode, Vector3, VertexBuffer } from '@babylonjs/core';
import { applyOperativeAnimation, createTacticalOperativeMesh, createViewmodelMesh, FIRST_PERSON_HOLD, VIEWMODEL_LENS } from './fps/fpsLiveViewer.ts';
import { attachCarriedUtilityToRig, OperativeRigLibrary } from './fps/fpsOperativeRig.ts';

const FORCES = ['ct', 't'];
const FOV = 1.12, ASPECT = 16 / 9;

function scene() {
  const engine = new NullEngine(), s = new Scene(engine), mats = new Map();
  const getMat = (hex) => {
    if (!mats.has(hex)) { const m = new StandardMaterial(hex, s); m.diffuseColor = Color3.FromHexString(hex); mats.set(hex, m); }
    return mats.get(hex);
  };
  return { engine, scene: s, getMat };
}
/** Screen position (0..1, y down) of a camera-space point in the broadcast's first-person view. */
const screen = (p) => ({ x: .5 + p.x / p.z / Math.tan(FOV / 2) / ASPECT / 2, y: .5 - p.y / p.z / Math.tan(FOV / 2) / 2 });
/** The first-person knife from the eye: its blade direction with the lens stretch undone, and the drawn hands. */
function firstPersonKnife(f, attacking) {
  const camera = new FreeCamera(`cam-${attacking}`, Vector3.Zero(), f.scene);
  camera.computeWorldMatrix(true);
  const vm = createViewmodelMesh('knife', attacking ? 'red' : 'blue', `fp-${attacking}`, f.scene, f.getMat, attacking, undefined, camera);
  vm.position.set(...FIRST_PERSON_HOLD);
  vm.computeWorldMatrix(true);
  const m = vm.metadata.weaponRoot.computeWorldMatrix(true);
  const blade = Vector3.TransformNormal(Vector3.Forward(), m);
  const handle = Vector3.TransformCoordinates(Vector3.Zero(), m);
  /** The drawn hand: the arm's vertices within 8 cm of its front. */
  const hand = (meshes) => {
    const points = [];
    for (const mesh of meshes) {
      const pos = mesh.getVerticesData(VertexBuffer.PositionKind), w = mesh.computeWorldMatrix(true);
      for (let i = 0; i < pos.length; i += 3) points.push(Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), w));
    }
    const front = Math.max(...points.map((p) => p.z)), near = points.filter((p) => p.z > front - .08);
    return near.reduce((a, p) => a.addInPlace(p), new Vector3()).scale(1 / near.length);
  };
  const left = hand(vm.metadata.reloadParts.leftArmMeshes);
  return { blade: new Vector3(blade.x / VIEWMODEL_LENS, blade.y / VIEWMODEL_LENS, blade.z).normalize(), handle, left, vm };
}

test('first-person knife is held as the CS2 reference: fist low right, blade forward and left, free hand open on the left', () => {
  const f = scene();
  try {
    for (const attacking of [false, true]) {
      const { blade, handle, left } = firstPersonKnife(f, attacking);
      assert.ok(blade.x < -.35 && blade.y > .1 && blade.z > .6, `blade ${blade}`);
      const h = screen(handle), l = screen(left);
      assert.ok(h.x > .58 && h.x < .80 && h.y > .5 && h.y < .8, `handle at ${JSON.stringify(h)}`);
      // The tip crosses toward the crosshair; the free hand shows in the lower left.
      assert.ok(l.x > .1 && l.x < .42 && l.y > .55 && l.y < .98, `free hand at ${JSON.stringify(l)}`);
    }
  } finally { f.scene.dispose(); f.engine.dispose(); }
});

test('third-person knife points where the first-person one does, from both teams, stances and facings', async () => {
  const f = scene(), lib = new OperativeRigLibrary(f.scene);
  try {
    const reference = firstPersonKnife(f, false).blade;
    for (const force of FORCES) {
      await lib.loadFromBuffer(force, readFileSync(resolve('public/models/fps-operatives', `${force}-operative.glb`)));
      const operative = createTacticalOperativeMesh(force, `k-${force}`, f.scene, f.getMat, 0);
      const rig = lib.instantiate(force, `k-${force}`);
      rig.root.parent = operative.root; attachCarriedUtilityToRig(rig, operative.utilityCarry); operative.rigged = rig;
      const view = { operative, force, gunNode: new TransformNode(`gun-${force}`, f.scene), rig };
      for (const crouch of [false, true]) for (const yaw of [0, 1.1, -2.4]) {
        const p = { id: 'k', hp: 100, x: 3, z: -2, yaw, pitch: 0, weapon: 'ak47', equipped: 'knife', speed: 0, crouch, channel: 0, reload: 0,
          reloadDuration: 2.4, weaponReady: 0, lastShot: -100, lastSwing: -100, blinded: 0, attacking: force === 't', jump: false, jumpY: 0, groundY: 0, jumpVy: 0 };
        operative.root.position.set(p.x, 0, p.z);
        for (let i = 0; i < 90; i++) applyOperativeAnimation(view, p, 10 + i / 60, 1 / 60);
        for (const bone of rig.boneList) bone.computeWorldMatrix(true);
        // Into the aim frame: +x right, +z along the facing.
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const aim = (v) => new Vector3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
        const m = view.gunNode.computeWorldMatrix(true);
        const blade = aim(Vector3.TransformNormal(Vector3.Forward(), m)).normalize();
        const off = Math.acos(Math.min(1, Vector3.Dot(blade, reference))) * 180 / Math.PI;
        const label = `${force} crouch=${crouch} yaw=${yaw}`;
        assert.ok(off < 12, `${label}: blade ${off.toFixed(1)} degrees from first person`);
        const eye = rig.bones.Head.getAbsolutePosition().add(new Vector3(0, .07, 0));
        const right = aim(rig.bones.RightHand.getAbsolutePosition().subtract(eye));
        const left = aim(rig.bones.LeftHand.getAbsolutePosition().subtract(eye));
        assert.ok(right.x > .1 && left.x < -.1, `${label}: hands on their sides (${right.x.toFixed(2)}, ${left.x.toFixed(2)})`);
        assert.ok(right.y < -.15 && left.y < -.15, `${label}: hands below the face`);
        // The blade runs ahead of the face, never across it.
        const face = eye.add(new Vector3(s * .09, -.10, c * .09));
        for (let t = .08; t <= .345; t += .02) {
          const d = Vector3.Distance(Vector3.TransformCoordinates(new Vector3(0, 0, t), m), face);
          assert.ok(d > .25, `${label}: blade ${d.toFixed(3)} m from the face`);
        }
      }
    }
  } finally { lib.dispose(); f.scene.dispose(); f.engine.dispose(); }
});
