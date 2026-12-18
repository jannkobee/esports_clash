# FPS Bone-Rigged CT & T Operative Models

Deterministic, industry-standard **glTF 2.0 binary (`.glb`)** humanoid characters built by `EsportsClash.Web/scripts/build-fps-operative-models.mjs` (`npm run build:fps-models`).

## Models

| File | Force | Bones | Sub-meshes (Draw Calls) | Vertices | Triangles | Size | Standing Height |
|---|---|---:|---:|---:|---:|---:|---:|
| `ct-operative.glb` | Counter-Terrorist | 22 | 4 | 15851 | 20256 | 1474.0 KB | 1.7213 m |
| `t-operative.glb` | Terrorist | 22 | 4 | 15603 | 22276 | 1469.3 KB | 1.7198 m |

## 22-Bone Humanoid Skeleton (Matches `LIVE_HITBOX`)

```
Root (0, 0, 0)
└─ Hips (0, 0.88, 0)
   ├─ Spine (0, 1.00, 0)
   │  └─ Spine1 (0, 1.15, 0)
   │     └─ Chest (0, 1.30, 0)
   │        ├─ Neck (0, 1.41, 0)
   │        │  └─ Head (0, 1.54, 0)
   │        ├─ LeftShoulder (+0.075, 1.335, 0)
   │        │  └─ LeftUpperArm (+0.205, 1.33, 0)
   │        │     └─ LeftForearm (+0.228, 1.07, -0.01)
   │        │        └─ LeftHand (+0.238, 0.82, +0.015)
   │        └─ RightShoulder (-0.075, 1.335, 0)
   │           └─ RightUpperArm (-0.205, 1.33, 0)
   │              └─ RightForearm (-0.228, 1.07, -0.01)
   │                 └─ RightHand (-0.238, 0.82, +0.015)
   │                    └─ RightWeaponSocket (-0.238, 0.77, +0.045)
   ├─ LeftUpLeg (+0.105, 0.84, 0)
   │  └─ LeftLeg (+0.105, 0.45, 0)
   │     └─ LeftFoot (+0.105, 0.09, 0)
   └─ RightUpLeg (-0.105, 0.84, 0)
      └─ RightLeg (-0.105, 0.45, 0)
         └─ RightFoot (-0.105, 0.09, 0)
```

## Embedded Skeletal Animation Clips (30 fps)

1. **`Idle`** — 2.40 s (73 keyframes, loop)
2. **`WalkForward`** — 1.00 s (31 keyframes, loop)
3. **`RunForward`** — 0.67 s (21 keyframes, loop)
4. **`WalkBack`** — 1.00 s (31 keyframes, loop)
5. **`StrafeLeft`** — 0.80 s (25 keyframes, loop)
6. **`StrafeRight`** — 0.80 s (25 keyframes, loop)
7. **`CrouchIdle`** — 2.00 s (61 keyframes, loop)
8. **`CrouchWalk`** — 0.90 s (28 keyframes, loop)
9. **`Jump`** — 0.80 s (25 keyframes, one-shot)
10. **`Reload`** — 2.20 s (67 keyframes, one-shot)
11. **`ThrowGrenade`** — 1.00 s (31 keyframes, one-shot)
12. **`PlantBomb`** — 3.20 s (97 keyframes, loop)
13. **`DefuseBomb`** — 2.40 s (73 keyframes, loop)
14. **`HitFlinch`** — 0.40 s (13 keyframes, one-shot)
15. **`Death`** — 1.20 s (37 keyframes, one-shot)

## Regenerating

```bash
cd EsportsClash.Web
npm run build:fps-models
```
