// 3D Bone-Rigged CT & T glTF 2.0 (.glb) Models + Skeletal Animation Runtime Tests (2026-11-22).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Color3,
  NullEngine,
  Scene,
  StandardMaterial,
  TransformNode,
} from '@babylonjs/core';
import { LIVE_HITBOX } from './fps/fpsLiveBallistics.ts';
import { createLiveRagdoll, stepLiveRagdoll } from './fps/fpsLiveRagdoll.ts';
import {
  applyOperativeAnimation,
  captureOperativeRagdollPose,
  createTacticalOperativeMesh,
} from './fps/fpsLiveViewer.ts';
import {
  applyRagdollToRiggedOperative,
  OPERATIVE_ANIMATION_CLIPS,
  OPERATIVE_RIG_BONES,
  OperativeRigLibrary,
  resetRiggedOperativeTransform,
  syncWeaponNodeToRightSocket,
} from './fps/fpsOperativeRig.ts';

const MODELS_DIR = resolve('public/models/fps-operatives');

/** Parse a binary glTF 2.0 (.glb) buffer into its JSON descriptor and BIN payload. */
function parseGlb(buffer) {
  assert.ok(buffer.byteLength >= 28, 'GLB too small');
  const magic = buffer.readUInt32LE(0);
  const version = buffer.readUInt32LE(4);
  const totalLen = buffer.readUInt32LE(8);
  assert.equal(magic, 0x46546C67, 'GLB magic must be "glTF"');
  assert.equal(version, 2, 'GLB version must be 2');
  assert.equal(totalLen, buffer.byteLength, 'GLB header length must match file byte length');

  const jsonLen = buffer.readUInt32LE(12);
  const jsonType = buffer.readUInt32LE(16);
  assert.equal(jsonType, 0x4E4F534A, 'Chunk 0 must be JSON');
  assert.equal(jsonLen % 4, 0, 'JSON chunk length must be 4-byte aligned');
  const jsonText = buffer.subarray(20, 20 + jsonLen).toString('utf8');
  const gltf = JSON.parse(jsonText);

  const binStart = 20 + jsonLen;
  const binLen = buffer.readUInt32LE(binStart);
  const binType = buffer.readUInt32LE(binStart + 4);
  assert.equal(binType, 0x004E4942, 'Chunk 1 must be BIN');
  assert.equal(binLen % 4, 0, 'BIN chunk length must be 4-byte aligned');
  const bin = buffer.subarray(binStart + 8, binStart + 8 + binLen);
  return { gltf, bin };
}

function readAccessor(gltf, bin, accessorIndex) {
  const acc = gltf.accessors[accessorIndex];
  const bv = gltf.bufferViews[acc.bufferView];
  const comps = acc.type === 'SCALAR' ? 1 : acc.type === 'VEC2' ? 2 : acc.type === 'VEC3' ? 3 : acc.type === 'VEC4' ? 4 : 16;
  const count = acc.count * comps;
  const offset = bin.byteOffset + (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  if (acc.componentType === 5126) return new Float32Array(bin.buffer, offset, count);
  if (acc.componentType === 5123) return new Uint16Array(bin.buffer, offset, count);
  if (acc.componentType === 5125) return new Uint32Array(bin.buffer, offset, count);
  throw new Error(`Unsupported componentType ${acc.componentType}`);
}

const LOOPING_CLIPS = new Set([
  'Idle', 'WalkForward', 'RunForward', 'WalkBack',
  'StrafeLeft', 'StrafeRight', 'CrouchIdle', 'CrouchWalk',
  'PlantBomb', 'DefuseBomb',
]);

test('CT and T binary .glb files are spec-compliant glTF 2.0 with 22 bones, smooth skinning, LIVE_HITBOX bounds and 15 clips', () => {
  const manifest = JSON.parse(readFileSync(resolve(MODELS_DIR, 'manifest.json'), 'utf8'));
  assert.equal(manifest.skeleton.boneCount, 22);
  assert.equal(manifest.animations.length, 15);

  for (const force of ['ct', 't']) {
    const filePath = resolve(MODELS_DIR, `${force}-operative.glb`);
    const raw = readFileSync(filePath);
    const sha256 = createHash('sha256').update(raw).digest('hex');
    assert.equal(sha256, manifest.models[force].sha256, `${force} manifest SHA-256 matches .glb bytes`);

    const { gltf, bin } = parseGlb(raw);
    assert.equal(gltf.asset.version, '2.0');
    assert.equal(gltf.skins.length, 1, `${force} has 1 shared humanoid skin`);

    const skin = gltf.skins[0];
    assert.equal(skin.joints.length, 22, `${force} has 22 skeleton joints`);
    const jointNames = skin.joints.map((ni) => gltf.nodes[ni].name);
    assert.deepEqual(jointNames, [...OPERATIVE_RIG_BONES], `${force} bone names match canonical 22-bone skeleton`);

    // Verify inverseBindMatrices match exact bind proportions
    const ibm = readAccessor(gltf, bin, skin.inverseBindMatrices);
    assert.equal(ibm.length, 22 * 16);
    for (let i = 0; i < ibm.length; i++) assert.ok(Number.isFinite(ibm[i]), `${force} IBM[${i}] finite`);
    const bindPosOf = (name) => {
      const bi = OPERATIVE_RIG_BONES.indexOf(name);
      return [-ibm[bi * 16 + 12], -ibm[bi * 16 + 13], -ibm[bi * 16 + 14]];
    };
    assert.ok(Math.abs(bindPosOf('Hips')[1] - 0.88) < 1e-4, `${force} pelvis at y=0.88`);
    assert.ok(Math.abs(bindPosOf('Head')[1] - 1.54) < 1e-4, `${force} head center at y=1.54`);
    assert.ok(Math.abs(Math.abs(bindPosOf('LeftUpperArm')[0]) - 0.205) < 1e-4, `${force} shoulder X=±0.205`);
    assert.ok(Math.abs(bindPosOf('LeftUpperArm')[1] - 1.33) < 1e-4, `${force} shoulder Y=1.33`);

    // Verify meshes, materials, normals, smooth blended skinning weights & hitbox proportions
    assert.equal(gltf.meshes.length, 4, `${force} stays compact at 4 skinned sub-meshes`);
    assert.equal(gltf.materials.length, 4);

    let minY = Infinity, maxY = -Infinity;
    let headMinX = Infinity, headMaxX = -Infinity, headMinY = Infinity, headMaxY = -Infinity, headMinZ = Infinity, headMaxZ = -Infinity;
    let blendedVertexCount = 0;
    let totalVertices = 0;

    for (const mesh of gltf.meshes) {
      for (const prim of mesh.primitives) {
        assert.ok(prim.attributes.POSITION !== undefined);
        assert.ok(prim.attributes.NORMAL !== undefined);
        assert.ok(prim.attributes.TEXCOORD_0 !== undefined);
        assert.ok(prim.attributes.JOINTS_0 !== undefined);
        assert.ok(prim.attributes.WEIGHTS_0 !== undefined);
        assert.equal(gltf.accessors[prim.attributes.JOINTS_0].componentType, 5123, 'JOINTS_0 is UNSIGNED_SHORT');
        assert.equal(gltf.accessors[prim.attributes.WEIGHTS_0].componentType, 5126, 'WEIGHTS_0 is FLOAT');

        const pos = readAccessor(gltf, bin, prim.attributes.POSITION);
        const nrm = readAccessor(gltf, bin, prim.attributes.NORMAL);
        const jnt = readAccessor(gltf, bin, prim.attributes.JOINTS_0);
        const wgt = readAccessor(gltf, bin, prim.attributes.WEIGHTS_0);
        const vCount = pos.length / 3;
        totalVertices += vCount;

        for (let v = 0; v < vCount; v++) {
          const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
          assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${force} finite position`);
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;

          const nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
          const nLen = Math.hypot(nx, ny, nz);
          assert.ok(Number.isFinite(nLen) && Math.abs(nLen - 1) < 2e-3, `${force} unit normal len=${nLen}`);

          let wSum = 0;
          let activeInfluences = 0;
          let headInfluence = 0;
          for (let k = 0; k < 4; k++) {
            const j = jnt[v * 4 + k];
            const w = wgt[v * 4 + k];
            assert.ok(j < 22, `${force} joint index ${j} in range`);
            assert.ok(Number.isFinite(w) && w >= -1e-6 && w <= 1 + 1e-6, `${force} valid weight ${w}`);
            wSum += w;
            if (w > 0.05) activeInfluences++;
            if (j === OPERATIVE_RIG_BONES.indexOf('Head')) headInfluence += w;
          }
          assert.ok(Math.abs(wSum - 1) < 1e-4, `${force} vertex ${v} weights sum to 1 (got ${wSum})`);
          if (activeInfluences >= 2) blendedVertexCount++;
          if (headInfluence > 0.5) {
            headMinX = Math.min(headMinX, x); headMaxX = Math.max(headMaxX, x);
            headMinY = Math.min(headMinY, y); headMaxY = Math.max(headMaxY, y);
            headMinZ = Math.min(headMinZ, z); headMaxZ = Math.max(headMaxZ, z);
          }
        }
      }
    }

    assert.ok(blendedVertexCount > 1200, `${force} uses genuine smooth multi-bone skinning (${blendedVertexCount}/${totalVertices} blended verts)`);
    assert.ok(Math.abs(minY) < 0.005, `${force} boots rest cleanly at y=0 (minY=${minY.toFixed(4)})`);
    assert.ok(maxY >= 1.70 && maxY <= 1.74, `${force} standing height ~1.72 m (got ${maxY.toFixed(4)} m)`);

    // Head meshes must cover LIVE_HITBOX.head volume around y = 1.54 + 0.01
    const h = LIVE_HITBOX.head;
    const headCenterY = 1.54 + h.centreOffset;
    assert.ok(headMaxX - headMinX >= h.halfWidth * 2, `${force} head width covers LIVE_HITBOX.head`);
    assert.ok(headMinY <= headCenterY - h.halfHeight && headMaxY >= headCenterY + h.halfHeight, `${force} head height covers LIVE_HITBOX.head`);
    assert.ok(headMaxZ - headMinZ >= h.halfDepth * 2, `${force} head depth covers LIVE_HITBOX.head`);

    // Verify all 15 embedded skeletal animation clips
    const animNames = gltf.animations.map((a) => a.name);
    assert.deepEqual(animNames, [...OPERATIVE_ANIMATION_CLIPS], `${force} contains all 15 clips`);
    for (const anim of gltf.animations) {
      assert.ok(anim.channels.length >= 20, `${force} clip ${anim.name} animates skeleton`);
      for (const ch of anim.channels) {
        const sampler = anim.samplers[ch.sampler];
        const times = readAccessor(gltf, bin, sampler.input);
        const vals = readAccessor(gltf, bin, sampler.output);
        assert.ok(times.length >= 10, `${force} ${anim.name} has dense 30 fps keyframes`);
        for (let i = 1; i < times.length; i++) {
          assert.ok(times[i] > times[i - 1], `${force} ${anim.name} strictly increasing keyframe times`);
        }
        if (ch.target.path === 'rotation') {
          for (let i = 0; i < vals.length; i += 4) {
            const len = Math.hypot(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
            assert.ok(Number.isFinite(len) && Math.abs(len - 1) < 2e-3, `${force} ${anim.name} unit quaternion`);
          }
          if (LOOPING_CLIPS.has(anim.name)) {
            const last = vals.length - 4;
            const dot = Math.abs(
              vals[0] * vals[last] + vals[1] * vals[last + 1] + vals[2] * vals[last + 2] + vals[3] * vals[last + 3],
            );
            assert.ok(dot > 0.999, `${force} looping clip ${anim.name} wraps seamlessly (dot=${dot})`);
          }
        } else {
          for (let i = 0; i < vals.length; i++) assert.ok(Number.isFinite(vals[i]), `${force} ${anim.name} finite translation`);
        }
      }
    }
  }
});

test('Babylon OperativeRigLibrary loads .glb assets, blends locomotion/actions/aim, syncs weapon socket, and drives Verlet ragdoll', async () => {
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
  try {
    await lib.loadFromBuffer('ct', readFileSync(resolve(MODELS_DIR, 'ct-operative.glb')));
    await lib.loadFromBuffer('t', readFileSync(resolve(MODELS_DIR, 't-operative.glb')));
    assert.equal(lib.isReady('ct'), true);
    assert.equal(lib.isReady('t'), true);

    const ctRigA = lib.instantiate('ct', 'ct-a');
    const ctRigB = lib.instantiate('ct', 'ct-b');
    const tRig = lib.instantiate('t', 't-a');
    assert.ok(ctRigA && ctRigB && tRig);
    assert.notEqual(ctRigA.skeleton, ctRigB.skeleton, 'each operative gets an independent skeleton');
    assert.equal(ctRigA.meshes.length, 4, '4 skinned draw calls per operative');
    assert.equal(ctRigA.shadowCasters.length, 2, '2 shadow casters per operative');
    assert.equal(ctRigA.boneList.length, 22);
    assert.equal(ctRigA.clips.size, 15);

    const updateWorld = (rig) => {
      rig.root.computeWorldMatrix(true);
      for (const bone of rig.boneList) bone.computeWorldMatrix(true);
    };

    // Attach rigged CT to an OperativeView & run applyOperativeAnimation across locomotion + actions
    const op = createTacticalOperativeMesh('ct', 'ct-live', scene, getMat, 0);
    ctRigA.root.parent = op.root;
    op.rigged = ctRigA;
    const gunNode = new TransformNode('gun-ct', scene);
    const view = { operative: op, force: 'ct', gunNode };

    const basePlayer = {
      id: 'ct-live', hp: 100, x: 0, z: 0, yaw: 0, pitch: 0,
      weapon: 'm4a1_s', equipped: 'm4a1_s', speed: 0, crouch: false,
      channel: 0, reload: 0, reloadDuration: 2.5, weaponReady: 0,
      lastShot: -100, lastSwing: -100, blinded: 0, attacking: false,
      jump: false, jumpY: 0, groundY: 0, jumpVy: 0,
    };

    // 1. Standing Idle
    for (let i = 0; i < 30; i++) applyOperativeAnimation(view, basePlayer, 10 + i / 60, 1 / 60);
    updateWorld(ctRigA);
    const standHeadY = ctRigA.bones.Head.getAbsolutePosition().y;
    assert.ok(standHeadY > 1.48 && standHeadY < 1.58, `standing head Y=${standHeadY.toFixed(3)}`);
    assert.ok(ctRigA.locomotionWeights.Idle > 0.85, 'Idle weight dominates when still');

    // 2. Elevated grounded walk (jumpY === groundY === 2.8) must stay grounded, NOT Jump!
    for (let i = 0; i < 45; i++) {
      applyOperativeAnimation(
        view,
        { ...basePlayer, z: (i / 45) * 3.0, speed: 3.1, jump: false, jumpY: 2.8, groundY: 2.8 },
        11 + i / 60,
        1 / 60,
      );
    }
    assert.ok(ctRigA.locomotionWeights.RunForward + ctRigA.locomotionWeights.WalkForward > 0.8, 'elevated floor stays in grounded run/walk');
    assert.ok(ctRigA.locomotionWeights.Jump < 0.05, 'elevated floor never triggers Jump clip');

    // 3. True jump triggers Jump clip
    for (let i = 0; i < 20; i++) {
      applyOperativeAnimation(
        view,
        { ...basePlayer, jump: true, jumpY: 3.25, groundY: 2.8, jumpVy: 2.5 },
        12 + i / 60,
        1 / 60,
      );
    }
    assert.ok(ctRigA.locomotionWeights.Jump > 0.85, 'true airborne state blends into Jump');

    // 4. CrouchIdle drops rigged head ~0.37 m (matching LIVE_CROUCH_HEAD_DROP)
    for (let i = 0; i < 45; i++) {
      applyOperativeAnimation(view, { ...basePlayer, crouch: true }, 13 + i / 60, 1 / 60);
    }
    updateWorld(ctRigA);
    const crouchHeadY = ctRigA.bones.Head.getAbsolutePosition().y;
    const headDrop = standHeadY - crouchHeadY;
    assert.ok(headDrop >= 0.32 && headDrop <= 0.42, `crouch head drop ~0.37 m (got ${headDrop.toFixed(3)} m)`);

    // 5. Action overrides: Reload, ThrowGrenade (with RightWeaponSocket sync), PlantBomb, DefuseBomb, HitFlinch
    applyOperativeAnimation(view, { ...basePlayer, reload: 1.4, reloadDuration: 2.2 }, 14, 1 / 60);
    const throwPlayer = {
      ...basePlayer,
      equipped: 'flash',
      utilityPrep: { phase: 'ready', kind: 'flash', releaseAt: 15, throwStyle: 'full' },
    };
    // Hands ease off the previous weapon over about 0.15 s rather than snapping.
    for (let i = 0; i < 20; i++) applyOperativeAnimation(view, throwPlayer, 14.5 + i / 60, 1 / 60);
    syncWeaponNodeToRightSocket(ctRigA, gunNode);
    assert.ok(Number.isFinite(gunNode.position.x) && Number.isFinite(gunNode.position.y) && Number.isFinite(gunNode.position.z));
    assert.ok(gunNode.position.y > 1.25, 'overhand grenade windup raises RightWeaponSocket high');

    // Aim pitch up vs down noticeably moves Head orientation
    applyOperativeAnimation(view, { ...basePlayer, pitch: 0.55 }, 15.0, 1 / 60);
    const qUp = ctRigA.bones.Head.rotationQuaternion.clone();
    applyOperativeAnimation(view, { ...basePlayer, pitch: -0.55 }, 15.1, 1 / 60);
    const qDown = ctRigA.bones.Head.rotationQuaternion.clone();
    assert.ok(Math.abs(qUp.x - qDown.x) > 0.10, 'aim pitch drives Head bone rotation');

    // 6. Verify Death clip in .glb never drives bones underground
    const deathClip = tRig.clips.get('Death');
    assert.ok(deathClip);
    tRig.bones.Hips.position.copyFrom(deathClip.hipPosTrack.evaluate(deathClip.to));
    for (let bi = 0; bi < tRig.boneList.length; bi++) {
      const tr = deathClip.rotTracks[bi];
      if (tr) tRig.boneList[bi].rotationQuaternion.copyFrom(tr.evaluate(deathClip.to));
    }
    updateWorld(tRig);
    for (const boneName of ['Hips', 'Chest', 'Head', 'LeftFoot', 'RightFoot']) {
      const y = tRig.bones[boneName].getAbsolutePosition().y;
      assert.ok(y >= 0.04, `Death end bone ${boneName} stays above ground (y=${y.toFixed(3)})`);
    }

    // 7. Capture ragdoll pose from rigged skeleton & drive skeleton from Verlet LiveRagdoll
    op.root.position.set(4, 0, -2);
    const captured = captureOperativeRagdollPose(op);
    assert.ok(captured.head && captured.pelvis && captured.ls && captured.rs);
    const rag = createLiveRagdoll(
      { id: 1, playerId: 'ct-live', attacking: false, x: 4, y: 0, z: -2, yaw: 0, vx: 0, vy: 0, vz: -1.5, crouch: false },
      undefined,
      captured,
    );
    for (let i = 0; i < 40; i++) stepLiveRagdoll(rag, 1 / 60);
    op.root.position.setAll(0);
    applyRagdollToRiggedOperative(ctRigA, rag);
    assert.equal(ctRigA.ragdollActive, true);
    assert.ok(Math.abs(ctRigA.root.position.x - rag.points.pelvis.x) < 1e-4, 'rig root tracks ragdoll pelvis for accurate bounds');
    for (const b of ctRigA.boneList) {
      const q = b.rotationQuaternion;
      assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z) && Number.isFinite(q.w), 'ragdoll bone quaternion finite');
    }
    resetRiggedOperativeTransform(ctRigA);
    assert.equal(ctRigA.ragdollActive, false);
    assert.equal(ctRigA.root.position.length(), 0);

    // 8. Invisible handling anchors can animate before body attachment without displaying legacy geometry
    const anchors = createTacticalOperativeMesh('t', 't-anchors', scene, getMat, 1);
    assert.equal(anchors.rigged, undefined);
    applyOperativeAnimation({ operative: anchors, force: 't' }, { ...basePlayer, id: 't-anchors', attacking: true }, 16, 1 / 60);

    ctRigA.dispose();
    ctRigB.dispose();
    tRig.dispose();
  } finally {
    lib.dispose();
    scene.dispose();
    engine.dispose();
  }
});
