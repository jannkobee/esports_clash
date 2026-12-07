# Broadcast smoothness, Web Worker offload & Play-UI removal (2026-12-07)

## Owner request
Remove the user-facing **Play** / human-control mechanism (spectator experience only) and make the live 3D simulation significantly smoother on weaker/other machines without reducing bot intelligence.

## Measured Baseline vs. After

### Simulation CPU (Fontessa exhibition, seed `1337`, 30 Hz ticks)
| Metric | Pre-change Baseline | After | Delta |
|---|---:|---:|---:|
| Live tick mean | `17.69 ms` | `10.34 ms` | **-42%** |
| Live tick p50 | `7.69 ms` | `6.26 ms` | **-19%** |
| Live tick p95 | `54.77 ms` | `33.20 ms` | **-39%** |
| Live tick p99 | `113.40 ms` | `60.25 ms` | **-47%** |
| Live tick max (live start `t=15 s`) | `1,333.79 ms` | `121.62 ms` | **11× faster** |
| Freeze-time max (with corridor pre-warm) | `8.74 ms` | `10.77 ms` | smooth |
| Main-thread sim work in browser broadcast | 100% on UI thread | **0 ms (Web Worker)** | fully decoupled |

### Fontessa 3D Static Geometry & Shadows (NullEngine)
| Metric | Pre-change Baseline | After | Delta |
|---|---:|---:|---:|
| Static vertices | `1,382,613` | `928,403` | **-33%** |
| Static triangles | `1,094,131` | `765,655` | **-30%** |
| Shadow-casting triangles | `662,385` | `339,113` | **-49%** |
| Adaptive weak-GPU shadows | stuck at `1024` + PCF + `refreshRate=1` | `512` + PCF off + `refreshRate=2` | ~8× lower fillrate |
| Adaptive weak-GPU smoke depth pass | full-res `1.0×` + foliage included | `0.5×` half-res, foliage/decor excluded | ~4×+ lower fillrate |

## Changes

1. **Play / Human-Control UI Removed**
   - Deleted `EsportsClash.Web/src/components/FpsHumanControl.tsx`, `EsportsClash.Web/src/components/fpsHumanInput.ts`, and `EsportsClash.Web/src/components/fps-human-control.css`.
   - Removed all Play menu, pointer-lock, sensitivity, `controlledId`, `humanPlayed`, `takeControl`/`releaseControl`, and `localView` / `setLocalView` branches from `FpsLiveBroadcast.tsx` and `fpsLiveViewer.ts`.
   - Retained `fpsLiveHumanControl.ts` strictly as an internal helper referenced by existing gunplay/bot unit-test fixtures (`fpsLiveHumanControl.test.mjs`, `fpsBombFreedomAndSpray20261130.test.mjs`, `fpsFreeMovementPlaybookComms20261130.test.mjs`, `fpsGunplayUpgrade20261122.test.mjs`, `fpsLiveTacticalMind20261202.test.mjs`).

2. **Simulation CPU Optimization (Zero AI Behavior Downgrade)**
   - `fpsLivePlanning.ts` & `fpsLiveSimulation.ts`: added `prepareSiteCorridors(runtime, 12)` incremental freeze-time pre-warm (eliminating the `1.33 s` first-live-tick stall), cached static `nearbyCoverGap` per `0.5 m` cell, and bounded `liveCoverRoute()` lateral refinement to the active `24 m` near horizon.
   - `fpsLiveMap.ts`: added `O(1)` exact-node fast path in `nearestNode()`, checked local cell + 3×3 neighbors before scanning `fractionalFineNodes`, expanded `endpointCache` (`1024 → 8192`) and `staticPathCache` (`256 → 2048`), and added bounded `pathLengthCache` (`4096`).
   - `fpsLiveTerrain.ts`: eliminated per-call `cuts[]`, `new Set()`, and sample point allocations in `terrainPathClear()` using dense `Int32Array` generation stamps and insertion sort.
   - `fpsStaticGeometry.ts`: replaced string-keyed `Map` lookups in `createLiveGeometryIndex()` with dense 2D array + packed integer region keys (`4096` cache) and `Int32Array` dedupe stamps.
   - `fpsLivePositionDanger.ts`: squared-distance rejection before `Math.hypot` / `atan2`, cached `d2` before sector sorting, and avoided re-raycasting `points[0]` when `sightBlocker` is clear.

3. **Fontessa Geometry, Shadow & Smoke-Depth Relief**
   - `fpsFontessaCraft.ts`: reduced tree foliage density (`9×7×90` tiny leaves → `7×5×24` fuller leaves, lower tube/pot/arch tessellation) and tagged `fontessa-leaves-*` with `{ castShadow: false, skipVolumeDepth: true }`.
   - `fpsFontessaBakery.ts`, `fpsVillageArchitecture.ts`, `fpsLiveScenery.ts`: simplified bread loaves (`segments: 10 → 4`, removed microscopic score boxes), rolls, flour sacks, off-map olives/hills, and disabled shadow casting on small indoor/decorative props (`fontessa-leaves`, `festoon-bulb`, `bakery-basket`, `bakery-chandelier`, `market-fruit`).
   - `fpsVolumeDepth.ts`: excluded `skipVolumeDepth` / `fontessa-leaves` from the static smoke depth proxy and added `setResolutionScale(0.5..1.0)`.

4. **Adaptive Render Quality Upgrade (`fpsLiveRenderQuality.ts`, `fpsLiveViewer.ts`)**
   - Lowered `MIN_SHADOW_RESOLUTION` from `1024` to `512` (fixing the previous no-op when `baseShadowResolution = 1024`).
   - Added `shadowPcf`, `shadowRefreshRate`, and `volumeDepthScale` to `LiveRenderQualityState`, stepping down under sustained `<38 fps` load (`512`, PCF off, `refreshRate = 2`, `0.5×` depth) and recovering under sustained `>58 fps` headroom.

5. **Web Worker Broadcast Simulation Offload (`fpsLiveBroadcastWorker.ts`, `FpsLiveBroadcast.tsx`)**
   - Created `EsportsClash.Web/src/fps/fpsLiveBroadcastWorker.ts` to run `FpsLiveSimulation` on a background thread and stream `30 Hz` snapshots, audio cues, and learning round updates into the existing `0.9 s` broadcast interpolation buffer.
   - Kept automatic main-thread fallback for recorded replays and environments without `Worker`.

## Verification
- New suite `EsportsClash.Web/src/fpsPerformanceSmoothness20261207.test.mjs` (5/5 pass; in-place deliberate break tests verified 3/3 targeted guard failures and clean revert).
- Affected suites (47/47 pass across `fpsPerformanceSmoothness20261207`, `fpsLiveRenderQuality`, `fpsLiveRenderBatching20261122`, `fpsPolishXrayBarrelAndComms20261207`, `fpsXrayAudioAndBurstVfx20261207`, `frontendLoading20261203`, `fpsLiveHumanControl`).
- Full checks: `tsc -b`, `build-worker-engine.mjs` + `node --check`, `sync-fps-player-architecture.mjs --check`, `validate-design.js`, and root `npm run build` (Vite bundles the Web Worker cleanly with zero landing-page preload regression).
