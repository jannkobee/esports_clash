# FPS Model Movement & Character Motion (2026-11-22)

Upgrades both display-only third-person operative locomotion (`fpsOperativeMotion.ts`, `fpsLiveViewer.ts`) and simulation locomotion smoothness (`fpsLiveMovement.ts`, `fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`) while preserving physical body blocking, `learnedContactMotion`, `compactOperative` draw-call batching, limb-only shadow casters, and world-space `jumpY` semantics.

## Visual Character Motion (display-only)

- **CS2-style upper/lower body yaw separation & turn-in-place footwork** (`stepOperativeLowerBody` in `fpsOperativeMotion.ts`, wired in `applyOperativeAnimation` in `fpsLiveViewer.ts`):
  - Tracks display-only `feetYaw` and `torsoTwist` on `OperativeView` (`root.rotation.y = feetYaw`).
  - While standing or holding an angle, the pelvis and legs remain planted up to `OPERATIVE_TORSO_TWIST_LIMIT` (`0.58 rad`, ~33°), then pivot smoothly into alignment with an alternating turn-in-place knee lift instead of rotating rigidly.
  - While moving, the pelvis orients smoothly toward the grounded travel heading within `OPERATIVE_MOVE_TWIST_LIMIT` (`0.68 rad`, ~39°), smoothly mirroring on backpedal so legs never spin 180°, while grounded stride forward/lateral projection runs in the `feetYaw` frame.
  - Upper-body pivots (`spine`, `headPivot`, `leftArmPivot`, `rightArmPivot`, `magazine`) counter-rotate by `+torsoTwist` **after** `poseMemory` local action blending, with shoulder, head, and magazine local positions rotated into `feetYaw` root space. World-space two-handed weapon IK stays locked within `< 15 mm` even at full torso twist, and `captureOperativeRagdollPose` un-rotates by `-torsoTwist` so death ragdolls match `corpse.yaw`.
- **Weighted locomotion, slope stride & directional flinch** (`stepOperativeVelocityInertia`, `operativeGaitPose` in `fpsOperativeMotion.ts`, `fpsLiveViewer.ts`):
  - Two-stage exponential velocity filter `(velFast - velSlow) * k` drives sprint takeoff forward lean, counter-strafe braking pitch, and strafe-reversal lateral weight roll with consistent impulse across 30 / 60 / 144 Hz (immune to `1/dt` derivative noise).
  - Smoothed `slopeGrade` (dimensionless `dGroundY / travel`) adapts stair/ramp stride with higher uphill swing knee tuck/thigh lift and deeper downhill stance loading, plus grounded double-frequency `pelvisBob` kept strictly on pelvis/legs so weapon height stays CS2-steady during walks (`gunBobRange < 1e-4`).
  - Adds subtle holding breathing pitch/roll micro-sway and stride-coupled weapon roll without vertical walk bounce.
  - Adds alternating directional hit flinch (`flinchDir`) and impact-speed-scaled landing compression, both frame-rate independent.

## Simulation Locomotion Smoothness & Stuck-Episode Fixes

Diagnosing the baseline stuck episodes (`Market entrance: 2`, `Squeaky: 1`, `Bins: 1`) exposed four distinct root causes fixed cleanly without adding any teammate separation force, forced give-way, queue slowdown, or player-id priority:

1. **Blocked peek abort** (`fpsLiveSimulation.ts`, `move()`): an active `p.peek` previously bypassed both `learnedContactMotion` and route repair, ramming into an obstruction for the full peek timer (the `Bins` stuck and 10 total 0.7 s+ stalls). When `p.stuckFor >= 0.35`, the peek now pulls back to cover or aborts cleanly into normal movement.
2. **Oblique grazing cylinder-tangent slide** (`fpsLiveSimulation.ts`, `applyMotion()`): when `occupied(moved)` triggered on a grazing tangential pass (e.g., `Squeaky`), velocity froze to zero. It now projects only the actor's own wall-resolved displacement onto the blocker tangent when strictly oblique (`|tang| > 0.35 * stepLen`), keeping `distance >= 0.92 m` and zero separation push. Head-on / near-head-on contact still stops dead and feeds `learnedContactMotion`.
3. **Smoke-edge staging behind a watching teammate** (`fpsLiveSimulation.ts`, `move()`): when an ally directly ahead (`< 1.8 m`) is already `Watching smoke edge` or `Timing smoke fade` for the same occluding smoke, the stop margin expands from `s.radius + 2.0` to `s.radius + 3.4` so the trailing player holds the smoke edge instead of walking into their teammate's back (eliminating both `Market entrance` stucks).
4. **Static corner-tangent steering** (`steerAroundStaticCorner` in `fpsLiveMovement.ts`, wired in `move()`): when near a turn or slowed against static geometry, probes angular deflections against static `actorSolids` and `terrainPathClear` only (never inspecting actors) to round wall lips cleanly.
5. **Combat duel footwork upgrade** (`planLiveDuelStrafe`, `advanceLiveVelocity` in `fpsLiveMovement.ts`, `stepDuelMovement` in `fpsLiveSimulation.ts`): replaces metronomic walk-speed L/R toggling with weapon- and range-tuned combat burst-strafe speeds, non-metronomic AD-AD / double-step rhythm with static wall-clearance probes, opening counter-strafe priority before initiating a new strafe burst, and smooth skill-scaled direction-reversal inertia.

## Measurements (`audit-live-polish.mjs --seeds=101,202 --rounds=8`)

| Metric (16 rounds per map) | Fontessa Before | Fontessa After | Spillway Before | Spillway After |
|---|---:|---:|---:|---:|
| `stuckEpisodes` | 2 (`Market entrance: 2`) | **0** | 2 (`Squeaky: 1`, `Bins: 1`) | **0** |
| `stuckSeconds` | 0.6 s | **0.0 s** | 0.5 s | **0.0 s** |
| `stares` (`staresPer100`) | 19 (3.6) | 21 (3.9) | 18 (3.3) | **10 (2.7)** |
| `longWhiffDuels` | 11 | **10** | 22 | 22 |
| `avgLiveRoundSeconds` | 64.7 s | 69.6 s | 81.6 s | **67.9 s** |
| `timeToFirstDamageMs` p50 | 500 ms | 500 ms | 570 ms | **530 ms** |
| Rifle hit% / HS% of hits | 43.5% / 18.3% | **45.1% / 22.5%** | 43.3% / 17.4% | 40.9% / **20.2%** |
| `stepMs` p50 / `liveStepMs` p50 | 0.82 / 1.11 ms | 1.08 / 1.45 ms | 0.62 / 0.80 ms | 0.65 / 0.91 ms |

## Files Changed

- `EsportsClash.Web/src/fps/fpsOperativeMotion.ts`
- `EsportsClash.Web/src/fps/fpsLiveViewer.ts`
- `EsportsClash.Web/src/fps/fpsLiveMovement.ts`
- `EsportsClash.Web/src/fps/fpsLiveActorTypes.ts`
- `EsportsClash.Web/src/fps/fpsLiveSimulation.ts`
- `EsportsClash.Web/src/fpsModelMovement20261122.test.mjs` (new, 10/10 tests)
- `EsportsClash.Web/dist-worker/fps-engine.mjs` (rebuilt worker bundle)
- `docs/fps-model-movement-20261122.md`

## Verification

- `src/fpsModelMovement20261122.test.mjs`: 10/10 passed.
- `src/fpsLiveTrafficLearning.test.mjs`, `src/fpsLiveRouting.test.mjs`, `src/fpsLiveRenderBatching20261122.test.mjs`, `src/fpsLiveRenderPerformance.test.mjs`, `src/fpsOperativeVisuals.test.mjs`: all passed.
- Full suite (`validate-design.js` + `node --experimental-strip-types --test src/*.test.mjs` + `tsc -b`): **726/726 passed**, 0 TypeScript errors.
  - Note: `sync-fps-player-architecture.mjs --check` failed solely on pre-existing CRLF vs LF line-ending differences (`normEq: true`) in the untouched `fps-player-*-v4.json` files in this Windows worktree checkout.
- `npm run build`: passed (10.04 s).
- `node scripts/build-worker-engine.mjs && node --check dist-worker/fps-engine.mjs`: passed.
