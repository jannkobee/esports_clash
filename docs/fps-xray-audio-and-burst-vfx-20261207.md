# Wall-Occluded X-Ray, Non-Blocking Broadcast HUD, Pooled HE/Flash VFX & 3D Audio Proximity (2026-12-07)

## Summary of Changes

1. **Wall-occluded X-Ray without visible-bot bleed (`fpsLiveViewer.ts`)**
   - Added `isLiveXrayOccludedByWalls(cameraPos, player, map)` (3-point head/chest/hips LOS check) so completely visible unblocked operatives keep `xrayMeshes` disabled (`0` draw calls, `0` glow).
   - Added `markOperativeXrayStencil(rig)` (writes `stencil = 1` on visible operative body/gear/headgear/hardware materials) paired with `stencil.func = Constants.NOTEQUAL, funcRef = 1` on `xrayMatCT`/`xrayMatT`, preventing X-Ray from bleeding over visible chests, arms, or vests on half-peeking players.
   - Added proper `xrayMatCT`/`xrayMatT` disposal in `FpsLiveViewer.dispose()`.

2. **Non-blocking broadcast markers, all-player overhead mood badges & translucent reports (`FpsLiveBroadcast.tsx`, `fps-live-broadcast.css`)**
   - Removed radio speech text from overhead `WorldPlayerMarker` bubbles; updated (owner decision 2026-12-07) to show compact mood-tinted badges stacked cleanly above **every alive player's** overhead nameplate (`.broadcast-world-marker__stack`) and removed mood badges/glyphs from `BroadcastCenterFocusCard` and `BroadcastPlayerCard` (keeping `BROADCAST_CARD_FIELDS` synced).
   - Fixed bottom HUD clipping and Comms overlap by moving observer camera buttons (`Auto`, `1P`, `3P`, `Film`, `Free`) out of `BroadcastCenterFocusCard` into a top-right `Cam:` dropdown (+ `Options` panel mirror), adding a minimize/maximize toggle (`Hide ▸` / `◂ Controls`) on `.broadcast-stage-controls`, and lifting `.broadcast-callout-feed--ct` / `.broadcast-right-bottom-stack` above `.broadcast-bottom-dock` (`bottom: 108px` vs `98px` dock height) when `.has-player-dock` is active.
   - Compacted overhead nametags + held-item silhouettes into slim translucent glass pills (`rgba(8, 17, 30, 0.42)`, `92 px` wide, `28×11 px` weapon icon) with 60 fps distance-based scale and opacity fade, and gated `.broadcast-world-marker__slot` on `hudOptions.nametags`.
   - Made corner team callout/report feeds sleek and translucent (`rgba(6, 13, 23, 0.32–0.36)`) with crisp text shadows so reports remain legible without obscuring the 3D scene.

3. **Pooled HE & Flashbang 3D VFX (`fpsFireRendering.ts`, `fpsLiveViewer.ts`, `fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`)**
   - Extended `LiveBlast` with optional `y` and `kind: 'he' | 'flash' | 'c4'` and emitted a short `'flash'` blast on flash detonation plus `y` height on HE detonation.
   - Replaced mid-match `CreateSphere`/`CreateTorus` HE allocation with pre-allocated `LiveGrenadeBurstEffects` (4 HE slots + 4 Flash slots, zero meshes or materials built during play, zero scene lights):
     - **HE:** blinding core flash, expanding turbulent fireball, dense dark charcoal-brown blast smoke cloud, ballistic sparks & shrapnel/dirt clods, ground shockwave dust ring + warm ground flash + lingering scorch decal.
     - **Flashbang:** white-blue 6-point anamorphic starburst flare, crisp expanding shockwave halo, and subtle ionized wisp, paired with a smoother radial 1P blind overlay.

4. **Realistic 3D audio proximity, wall/floor occlusion, footsteps & HE/Flash sound (`fpsBroadcastAudio.ts`, `FpsLiveBroadcast.tsx`)**
   - Added `computeAcousticProximity()` and `FpsBroadcastAudio.setAcousticMap(mapRuntime)` modeling inverse-distance rolloff, 3D vertical/floor separation (sewer / Heaven), ray-tested wall-count occlusion (`occludedWalls`), distance air-absorption lowpass, distance-scaled courtyard reverb wet send, and front/back pinna spectral shaping.
   - Tuned tactical footstep ranges (`run 21 m`, `walk 9.8 m`, `crouch 5.5 m`), distance/wall lowpass muffling, and close-range sprint gear rustle.
   - Upgraded `playHeExplode` (metallic crack + wall-penetrating sub-bass pressure thump + explosive roar + staggered close-range stone/dirt debris ticks + outdoor rumble tail) and `playFlashPop` (sharp canister snap + concussive bang + slapback + 1P blinded tinnitus harmonics & momentary `dryPresenceFilter` high-cut ducking).

## Baseline vs. Final Verification

| Check | Pre-Change Baseline | Final Post-Change |
| --- | --- | --- |
| 4 baseline suites (`fpsHeadshotSound20261206`, `fpsLiveRenderQuality`, `fpsPolishXrayBarrelAndComms20261207`, `frontendLoading20261203`) + new `fpsXrayAudioAndBurstVfx20261207` | 28/28 passed | **33/33 passed** (5/5 new tests passing) |
| In-place break tests (`fpsXrayAudioAndBurstVfx20261207.test.mjs` Tests 1–5) | — | **5/5 failed on deliberate breaks and passed after revert** |
| `npx tsc -b`, `build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs` | — | **Passed** |
| `sync-fps-player-architecture.mjs --check` & `validate-design.js` | — | **Passed** |
| Root `npm run build` (`vite build`) | — | **Passed** |
| Broadcast HUD layout follow-up (`fpsBroadcastHudLayout20261207` + 5 baseline suites + 3/3 in-place break tests + `tsc -b` + `vite build`) | 32/32 passed | **35/35 passed** (3/3 new tests + 3/3 break tests verified) |
