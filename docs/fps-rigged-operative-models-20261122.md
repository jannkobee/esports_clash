# 3D Bone-Rigged CT & T Operative Models + Skeletal Animations (2026-11-22)

**Updated 2026-12-02:** the owner removed the procedural CT/T fallback bodies. See [rigged models only](fps-rig-only-models-20261202.md). Body instances are staged before broadcast readiness; shared handling anchors, first-person geometry and the rigged assets remain. The fallback behavior described below is historical.

Replaced the visual appearance of live broadcast operatives with real, portable **glTF 2.0 binary (`.glb`) 3D skinned humanoid models** carrying a 22-bone skeleton and 15 embedded skeletal animation clips, while keeping the synchronous procedural rig (`createTacticalOperativeMesh`) intact as an instant first-frame and headless/`NullEngine` fallback.

Hitboxes, ballistics, and movement physics remain strictly simulation-side (`fpsLiveBallistics.ts` / `fpsLiveSimulation.ts`).

## Assets & Generator

- **Generator:** `EsportsClash.Web/scripts/build-fps-operative-models.mjs` (`npm run build:fps-models`) — pure Node.js ESM binary `.glb` builder with zero external dependencies (no Blender required).
- **Outputs:**
  - `EsportsClash.Web/public/models/fps-operatives/ct-operative.glb` — 716.8 KB, 22 bones, 4 skinned sub-meshes, 5,165 vertices, 9,340 triangles, standing height `1.720 m` (boots resting at `y = 0.000 m`).
  - `EsportsClash.Web/public/models/fps-operatives/t-operative.glb` — 679.5 KB, 22 bones, 4 skinned sub-meshes, 4,687 vertices, 8,540 triangles, standing height `1.718 m` (boots resting at `y = 0.000 m`).
  - `EsportsClash.Web/public/models/fps-operatives/manifest.json` — SHA-256 digests, bone hierarchy, proportions, vertex/triangle counts, and clip metadata.
  - `EsportsClash.Web/public/models/fps-operatives/README.md` — asset documentation and regeneration command.

### 22-Bone Skeleton (Aligned to `LIVE_HITBOX`)

`Root -> Hips (y=0.88) -> Spine -> Spine1 -> Chest -> Neck -> Head (y=1.54)`,
`Chest -> LeftShoulder -> LeftUpperArm (±0.205, 1.33) -> LeftForearm -> LeftHand`,
`Chest -> RightShoulder -> RightUpperArm (±0.205, 1.33) -> RightForearm -> RightHand -> RightWeaponSocket`,
`Hips -> LeftUpLeg (±0.105, 0.84) -> LeftLeg -> LeftFoot`,
`Hips -> RightUpLeg (±0.105, 0.84) -> RightLeg -> RightFoot`.

- Continuous lofted skinning across shoulders, elbows, waist/spine, hips, knees, ankles, and neck (over 1,200 multi-bone blended vertices per model; all `WEIGHTS_0` sum to 1.0, `JOINTS_0` `UNSIGNED_SHORT` vec4).
- **CT silhouette:** tactical navy/slate combat uniform, contoured olive ballistic plate carrier with shoulder straps & cummerbund, front triple mag pouches, rear hydration pack & PRC radio/antenna, drop-leg holster, knee pads, combat boots, tactical gloves, FAST high-cut ballistic helmet with ARC rails, NVG shroud, Peltor comms headset + boom mic, dual goggles, and SAS respirator/filter silhouette.
- **T silhouette:** warm desert/russet field jacket with rolled sleeves & exposed forearms, weathered crimson left armband, open chest rig + diagonal X-harness + bandolier pouches, rear-hip canvas satchel with cross-body sling, olive cargo trousers, laced desert combat boots, leather gloves, knit hood/balaclava + wrapped crimson shemagh + wrap-around dark tactical shades.

### 15 Embedded Skeletal Animation Clips (30 fps)

`Idle`, `WalkForward`, `RunForward`, `WalkBack`, `StrafeLeft`, `StrafeRight`, `CrouchIdle` (~0.37 m head drop matching `LIVE_CROUCH_HEAD_DROP`), `CrouchWalk`, `Jump`, `Reload`, `ThrowGrenade`, `PlantBomb`, `DefuseBomb`, `HitFlinch`, and `Death` (grounded rest clearance).

## Babylon.js Runtime Integration

- **`EsportsClash.Web/src/fps/fpsOperativeRig.ts`:**
  - Registers `@babylonjs/loaders/glTF/index.js` and caches one `AssetContainer` per force (`OperativeRigLibrary`), instantiating independent `Skeleton` and `AnimationGroup` trees per operative while sharing GPU vertex buffers and 4 PBR materials per force (`cloneMaterials: false`, `doNotInstantiate: true`).
  - **Layered Skeletal Blender (`applyRiggedOperativeAnimation`):** zero-allocation per-frame evaluation blending the 9 locomotion clips synchronized to grounded travel `stridePhase` (zero foot-skating; world-elevation `jumpY - groundY` airborne check), action clip overrides (`Reload`, `ThrowGrenade`, `PlantBomb`, `DefuseBomb`, `HitFlinch`), additive aim pitch/yaw on `Spine1`/`Chest`/`Neck`/`Head`, 2-bone analytical weapon-grip arm IK, and handedness-safe `RightWeaponSocket` syncing (`syncWeaponNodeToRightSocket`).
  - **Ragdoll Support:** `captureRiggedOperativeRagdollPose` starts Verlet ragdolls from the rigged skeleton's live bone world positions; `applyRagdollToRiggedOperative` drives all 22 skeleton bones directly from `LiveRagdoll` particles while centering `rig.root` on the pelvis for accurate frustum culling.
- **`EsportsClash.Web/src/fps/fpsLiveViewer.ts`:**
  - Preloads both `.glb` assets asynchronously in browser sessions while keeping `createTacticalOperativeMesh` + `compactOperative` as an instant synchronous fallback (zero flicker, full compatibility with `NullEngine` unit tests).
  - Upgrades live operatives and corpses in-place once cached, reducing each operative to **4 skinned draw calls** and **2 shadow casters** (`Operative_Body`, `Operative_Headgear`) vs. 22–23 compacted rigid meshes.

## Verification

- **Tests:** `EsportsClash.Web/src/fpsRiggedOperativeModels20261122.test.mjs` validates binary glTF 2.0 chunks, manifest SHA-256 hashes, 22 bones, `inverseBindMatrices`, normalized `WEIGHTS_0`/`JOINTS_0`, unit normals, `LIVE_HITBOX` standing/head bounds, seamless looping across all 15 clips, Babylon `OperativeRigLibrary` loading & instancing, elevated-floor grounded locomotion, ~0.37 m crouch drop, action overrides, `RightWeaponSocket` sync, `Death` ground clearance, and Verlet ragdoll driving.
- **Visual preview:** Rendered multi-angle and multi-pose WebGL showcase (CT/T front, back, held M4A1-S/AK-47, `CrouchIdle`, `RunForward`, `Reload`, `ThrowGrenade`, `PlantBomb`, `DefuseBomb`) in headless Chrome to verify continuous joint skinning, outward normals, material contrast, grounded shadows, and weapon grip alignment.
- **Full checks:** `npm run check:game`, `npm run build`, and `node scripts/build-worker-engine.mjs && node --check dist-worker/fps-engine.mjs` run cleanly after the final edit.
