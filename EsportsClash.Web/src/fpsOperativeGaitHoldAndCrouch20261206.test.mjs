// 2026-12-06: CT/T gait fixes (stairs, strafing, crouch-strafing, forward/back walk & crouch-walk),
// third-person weapon/equipment chest clearance, upgraded CT/T model detail, and crouch-spam restrictions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Color3, NullEngine, Scene, StandardMaterial, Vector3, VertexBuffer } from '@babylonjs/core';
import { applyOperativeAnimation, create3DWeaponMesh, createTacticalOperativeMesh } from './fps/fpsLiveViewer.ts';
import { OperativeRigLibrary } from './fps/fpsOperativeRig.ts';
import { FONTESSA_TERRAIN_RUNTIME } from './fps/fpsLiveTerrain.ts';
import {
  LIVE_CROUCH_BASE_COOLDOWN,
  LIVE_CROUCH_FATIGUE_COOLDOWN_SCALE,
  stepLiveCrouchState,
} from './fps/fpsLiveMovement.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const MODELS_DIR = resolve('public/models/fps-operatives');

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
  let n = 0;
  try {
    for (const force of ['ct', 't']) {
      await lib.loadFromBuffer(force, readFileSync(resolve(MODELS_DIR, `${force}-operative.glb`)));
    }
    await run((force, weapon = 'glock') => {
      const id = `gait-${n++}`;
      const operative = createTacticalOperativeMesh(force, id, scene, getMat, 0);
      const rig = lib.instantiate(force, id);
      rig.root.parent = operative.root;
      operative.rigged = rig;
      const gunNode = create3DWeaponMesh(weapon, `${id}-gun`, scene, getMat, force === 't', true);
      return { operative, force, gunNode, gunWeapon: weapon, rig };
    });
  } finally {
    lib.dispose();
    scene.dispose();
    engine.dispose();
  }
}

const makePlayer = (over = {}) => ({
  id: 'gait-test', hp: 100, x: 0, z: 0, yaw: 0, pitch: 0, weapon: 'glock', equipped: 'glock', speed: 0, crouch: false,
  channel: 0, reload: 0, reloadDuration: 2, weaponReady: 0, lastShot: -100, lastSwing: -100, blinded: 0,
  attacking: true, jump: false, jumpY: 0, groundY: 0, jumpVy: 0, ...over,
});
const refresh = (view) => {
  view.operative.root.computeWorldMatrix(true);
  view.rig.root.computeWorldMatrix(true);
  for (const b of view.rig.boneList) b.computeWorldMatrix(true);
};
const bonePos = (view, name) => Vector3.TransformCoordinates(Vector3.Zero(), view.rig.bones[name].getWorldMatrix());

test('strafes, crouch-walks, crouch-strafes, backpedaling, and stairs keep natural stance width without splits or squats', async () => {
  await withRigs(async (spawn) => {
    const sampleGait = (force, { speed, heading, crouch = false, reverseEvery = 0, stairs = false, yaw = 0 }) => {
      const view = spawn(force, 'glock');
      const p = makePlayer({ attacking: force === 't', speed, crouch, yaw });
      if (stairs) {
        view.stairsAt = (at) => FONTESSA_TERRAIN_RUNTIME.onStairs(at);
        view.floorAt = (x, z) => FONTESSA_TERRAIN_RUNTIME.groundHeight({ x, z });
        p.x = 0; p.z = -6.6;
        p.groundY = p.jumpY = FONTESSA_TERRAIN_RUNTIME.groundHeight(p);
      }
      const dt = 1 / 60;
      let maxLat = 0, maxSpan = 0, minBootSep = Infinity, minKneeSep = Infinity, maxDrop = 0;
      const frames = stairs ? 140 : 240;
      for (let i = 0; i < frames; i++) {
        const h = reverseEvery > 0 && Math.floor(i / reverseEvery) % 2 === 1 ? heading + Math.PI : heading;
        p.x += Math.sin(h) * speed * dt;
        p.z += Math.cos(h) * speed * dt;
        if (stairs) p.groundY = p.jumpY = FONTESSA_TERRAIN_RUNTIME.groundHeight(p);
        view.operative.root.position.set(p.x, p.jumpY, p.z);
        applyOperativeAnimation(view, p, 10 + i * dt, dt);
        refresh(view);
        if (i < 30) continue;
        const fy = view.operative.feetYaw ?? 0;
        const rx = Math.cos(fy), rz = -Math.sin(fy);
        const lf = bonePos(view, 'LeftFoot'), rf = bonePos(view, 'RightFoot');
        const lk = bonePos(view, 'LeftLeg'), rk = bonePos(view, 'RightLeg');
        maxLat = Math.max(maxLat, Math.abs((lf.x - p.x) * rx + (lf.z - p.z) * rz), Math.abs((rf.x - p.x) * rx + (rf.z - p.z) * rz));
        maxSpan = Math.max(maxSpan, Math.hypot(rf.x - lf.x, rf.z - lf.z));
        minBootSep = Math.min(minBootSep, (rf.x - lf.x) * rx + (rf.z - lf.z) * rz);
        minKneeSep = Math.min(minKneeSep, (rk.x - lk.x) * rx + (rk.z - lk.z) * rz);
        maxDrop = Math.max(maxDrop, view.rig.feet.drop);
      }
      return { maxLat, maxSpan, minBootSep, minKneeSep, maxDrop };
    };

    for (const force of ['ct', 't']) {
      const strafe = sampleGait(force, { speed: 2.5, heading: Math.PI / 2, reverseEvery: 60 });
      assert.ok(strafe.maxLat < 0.48, `${force} strafe reversal stays compact (${(strafe.maxLat * 1000).toFixed(0)} mm)`);
      assert.ok(strafe.maxDrop < 0.06, `${force} standing strafe does not squat (${(strafe.maxDrop * 1000).toFixed(0)} mm drop)`);
      assert.ok(strafe.minBootSep > 0, `${force} normal strafe reversal boots do not cross (${(strafe.minBootSep * 1000).toFixed(0)} mm)`);

      const crouchStrafe = sampleGait(force, { speed: 1.55, heading: Math.PI / 2, crouch: true, reverseEvery: 70 });
      assert.ok(crouchStrafe.maxLat < 0.34, `${force} crouch strafe stays compact (${(crouchStrafe.maxLat * 1000).toFixed(0)} mm)`);
      assert.ok(crouchStrafe.minBootSep > 0.10, `${force} crouch strafe boots stay apart (${(crouchStrafe.minBootSep * 1000).toFixed(0)} mm)`);
      assert.ok(crouchStrafe.minKneeSep > 0.12, `${force} crouch strafe knees stay apart (${(crouchStrafe.minKneeSep * 1000).toFixed(0)} mm)`);

      const crouchFwd = sampleGait(force, { speed: 1.55, heading: 0, crouch: true });
      const crouchBack = sampleGait(force, { speed: 1.55, heading: Math.PI, crouch: true });
      assert.ok(crouchFwd.minKneeSep > 0.15 && crouchFwd.minKneeSep < 0.39, `${force} crouch-walk forward avoids bow-legged splay (${(crouchFwd.minKneeSep * 1000).toFixed(0)} mm)`);
      assert.ok(crouchBack.minKneeSep > 0.15 && crouchBack.minKneeSep < 0.39, `${force} crouch-walk backward avoids bow-legged splay (${(crouchBack.minKneeSep * 1000).toFixed(0)} mm)`);

      const stairsStraight = sampleGait(force, { speed: 3.8, heading: 0, stairs: true, yaw: 0 });
      const stairsAngled = sampleGait(force, { speed: 3.8, heading: 0, stairs: true, yaw: -0.55 });
      assert.ok(stairsStraight.maxDrop < 0.05, `${force} running straight up stairs stays upright (${(stairsStraight.maxDrop * 1000).toFixed(0)} mm)`);
      assert.ok(stairsAngled.maxDrop < 0.05, `${force} running angled up stairs stays upright (${(stairsAngled.maxDrop * 1000).toFixed(0)} mm)`);
    }
  });
});

test('held pistols, SMGs, rifles, knife, and bomb are held clearly forward of the chest on both models', async () => {
  await withRigs(async (spawn) => {
    for (const force of ['ct', 't']) {
      const checkWeapon = (weapon, minGunZ, minRearZ) => {
        const view = spawn(force, weapon);
        const p = makePlayer({
          attacking: force === 't',
          weapon: weapon === 'knife' || weapon === 'bomb' ? 'ak47' : weapon,
          equipped: weapon,
        });
        for (let i = 0; i < 60; i++) applyOperativeAnimation(view, p, 10 + i / 60, 1 / 60);
        refresh(view);
        view.gunNode.computeWorldMatrix(true);
        const gunZ = view.gunNode.getAbsolutePosition().z;
        let rearZ = Infinity;
        for (const m of view.gunNode.getChildMeshes()) {
          const pos = m.getVerticesData(VertexBuffer.PositionKind);
          if (!pos) continue;
          m.computeWorldMatrix(true);
          const wm = m.getWorldMatrix();
          for (let i = 0; i < pos.length; i += 3) {
            rearZ = Math.min(rearZ, Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), wm).z);
          }
        }
        assert.ok(gunZ >= minGunZ, `${force} ${weapon}: gunZ ${(gunZ * 1000).toFixed(0)} mm >= ${(minGunZ * 1000).toFixed(0)} mm`);
        if (minRearZ !== undefined) {
          assert.ok(rearZ >= minRearZ, `${force} ${weapon}: rearZ ${(rearZ * 1000).toFixed(0)} mm >= ${(minRearZ * 1000).toFixed(0)} mm`);
        }
      };

      checkWeapon('glock', 0.41, 0.33);
      checkWeapon('deagle', 0.40, 0.30);
      checkWeapon('tec9', 0.36, 0.27);
      checkWeapon('cz75', 0.35, 0.27);
      checkWeapon('mp9', 0.33, 0.22);
      checkWeapon('mac10', 0.35, 0.21);
      checkWeapon('mag7', 0.36, 0.22);
      checkWeapon('ak47', 0.41);
      checkWeapon('m4a1_s', 0.38);
      checkWeapon('knife', 0.34, 0.25);
      checkWeapon('bomb', 0.33, 0.30);
    }
  });
});

test('upgraded CT and T GLBs preserve 4 draw calls and add kit detail within budget', () => {
  const manifest = JSON.parse(readFileSync(resolve(MODELS_DIR, 'manifest.json'), 'utf8'));
  assert.equal(manifest.models.ct.meshes.length, 4);
  assert.equal(manifest.models.t.meshes.length, 4);
  assert.ok(manifest.models.ct.totalVertices > 13500 && manifest.models.ct.totalVertices < 16000, `CT vertices ${manifest.models.ct.totalVertices}`);
  assert.ok(manifest.models.t.totalVertices > 11800 && manifest.models.t.totalVertices < 16000, `T vertices ${manifest.models.t.totalVertices}`);
});

test('crouch fatigue cooldown blocks rapid re-crouching in physics and across seeded bot rounds', () => {
  // Physics contract: a ground crouch + uncrouch imposes a meaningful anti-spam cooldown (>= 1.2 s).
  assert.ok(LIVE_CROUCH_BASE_COOLDOWN >= 0.55, 'base ground crouch cooldown discourages bobbing');
  const down = stepLiveCrouchState({ wantCrouch: true, wasCrouched: false, airborne: false, now: 10, dt: 1 / 30 });
  const up = stepLiveCrouchState({
    wantCrouch: false, wasCrouched: true, airborne: false,
    crouchFatigue: down.crouchFatigue, crouchCooldownUntil: down.crouchCooldownUntil,
    crouchTransition: down.crouchTransition, lastCrouchToggleAt: down.lastCrouchToggleAt,
    now: 10.5, dt: 1 / 30,
  });
  const cooldownSpan = up.crouchCooldownUntil - 10.5;
  assert.ok(cooldownSpan >= 1.2, `ground uncrouch cooldown is ${cooldownSpan.toFixed(2)} s (>= 1.2 s)`);
  assert.ok(
    Math.abs(cooldownSpan - (LIVE_CROUCH_BASE_COOLDOWN + up.crouchFatigue * LIVE_CROUCH_FATIGUE_COOLDOWN_SCALE)) < 1e-6,
    'cooldown follows base + fatigue scale formula',
  );
  const blocked = stepLiveCrouchState({
    wantCrouch: true, wasCrouched: false, airborne: false,
    crouchFatigue: up.crouchFatigue, crouchCooldownUntil: up.crouchCooldownUntil,
    crouchTransition: up.crouchTransition, lastCrouchToggleAt: up.lastCrouchToggleAt,
    now: 11.4, dt: 1 / 30,
  });
  assert.equal(blocked.crouch, false);
  assert.equal(blocked.blockedByCooldown, true);

  // Multi-seed bot property: bots never spam rapid ground re-crouches (< 1.1 s) or 1-tick ground bobs.
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `cs-${i}`, name: `P${i}`,
    stats: { rifling: 80, positioning: 80, entry: 80, sniping: 80, utility: 80, shotcalling: 80 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.6,
    }])),
    teams: { blue: { plan, coach, chemistry }, red: { plan, coach, chemistry } },
  };
  let rapidGroundReCrouches = 0;
  let oneTickGroundBobs = 0;
  for (const seed of [1337, 2026, 4242]) {
    const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
    const prev = new Map(), lastDown = new Map(), lastUp = new Map(), downAir = new Map();
    for (let i = 0; i < 1500; i++) {
      sim.step();
      if (sim.phase !== 'live') continue;
      for (const a of sim.actors) {
        if (a.hp <= 0) continue;
        const was = prev.get(a.id) ?? false;
        if (a.crouch && !was) {
          const prevUp = lastUp.get(a.id);
          if (!a.jump && a.channel === 0 && prevUp !== undefined && sim.time - prevUp < 1.1) {
            rapidGroundReCrouches++;
          }
          lastDown.set(a.id, sim.time);
          downAir.set(a.id, !!a.jump);
        } else if (!a.crouch && was) {
          const prevDown = lastDown.get(a.id);
          if (!downAir.get(a.id) && !a.jump && prevDown !== undefined && sim.time - prevDown <= 0.05) {
            oneTickGroundBobs++;
          }
          if (!a.jump) lastUp.set(a.id, sim.time);
        }
        prev.set(a.id, a.crouch);
      }
    }
  }
  assert.equal(rapidGroundReCrouches, 0, `expected 0 rapid ground re-crouches across 3 seeds, got ${rapidGroundReCrouches}`);
  assert.equal(oneTickGroundBobs, 0, `expected 0 one-tick ground crouch bobs across 3 seeds, got ${oneTickGroundBobs}`);
});
