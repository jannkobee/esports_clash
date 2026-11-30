# Live broadcast lag: draw calls, shadow pass and HUD re-renders (22 November 2026)

The owner asked why the game lags and to fix it. The lag was rendering, not the simulation: the 3D view issued about 1,000–1,650 draw calls per frame, and on the dev server the HUD's React re-renders added a 40–50 ms stall about five times a second. Bot behaviour, simulation code and the look of the game are unchanged.

## What was measured

All numbers come from headless Chrome on this machine (i5-12400, RTX 3060 through ANGLE/D3D11) running the real broadcast loop (fixed steps under the 5 ms budget, 0.9 s playback delay, `viewer.render`). "Before" is the working tree at the start of this pass.

| Per frame, 60 s broadcast | Before | After |
|---|---|---|
| Render CPU p50 / p95 | 12.2 / 23.0 ms | 4.5 / 8.4 ms |
| Draw calls p50 / p95 | 938 / 1,497 | 316 / 622 |
| Shadow pass p50 | 3.4 ms | 1.0 ms |
| Frames over 33 ms | 38 | 2 |

Real exhibition page (`#fps-simulation`), 60 s, frame intervals only:

| Page | Before | After |
|---|---|---|
| Dev server (`vite`, React development build) | 80 fps, p95 54 ms, 304 frames over 50 ms | 120 fps, p95 21 ms, 2 frames over 50 ms |
| Production build (renderer change only) | — | 116 fps, p95 16.6 ms, 6 frames over 50 ms |

The local Docker setup serves the frontend through `frontend-dev` (Vite development mode), so React runs its development build with StrictMode there. That build captures an owner stack for every JSX element; it was 27% of the main thread on its own.

Where the frame went before (CPU profile of the broadcast loop): about 80% Babylon rendering, 9% simulation. Of the rendering: per-mesh binding about 40%, active-mesh selection 17%, the shadow pass 11%, and recomputing the sun's shadow extents from all 586 casters every frame 5%.

## Changes

**Tinted batches** (`fpsLiveRenderOptimization.ts`).
- `liveTintSignature(material)` describes everything about a StandardMaterial except its diffuse colour, from Babylon's own list of serialisable properties, so a new property is never ignored. Materials with an enabled plugin, fresnel terms, custom shader hooks, stencil or their own image processing return `undefined` and are never tinted.
- `LiveDiffuseTintPlugin` multiplies a per-vertex `liveTint` attribute into `diffuseColor` at `CUSTOM_FRAGMENT_UPDATE_DIFFUSE`, before the lighting clamp. Plain vertex colours would not match: StandardMaterial multiplies them after the clamp, which darkened sunlit Fontessa paving by about 27% in a check.
- `LiveTintMaterials` keeps one tinted copy per look; copies reference the source textures and never dispose them.
- `mergeLiveTinted` gives cloned pieces their own geometry first, pre-multiplies normals by (M⁻¹)ᵀM⁻¹ so Babylon's merge bakes the inverse-transpose (its plain transform tilts normals on non-uniformly scaled pieces), and restores the pieces if a merge fails.
- `batchStaticLiveGeometry(meshes, shadows, tints?)` merges by signature when given `tints`. Pieces with vertex colours of their own keep batching by exact material. **A mesh with children is never merged**: merging disposes it, and painted signs carry their lettering planes as children.

**Viewer** (`fpsLiveViewer.ts`).
- The map batches with a per-map `LiveTintMaterials` (disposed with the map). Fontessa's enabled meshes fall from 1,251 to 395 (with players) and Spillway's from 786 to 426.
- `compactOperative` merges each operative's pieces per pivot and material look (51 → 22–23 meshes). Limbs and kit merge separately, and only the limb meshes cast shadows, exactly as before: thin straps and pouches would draw dashed lines in the map-wide shadow map. The reload magazine and the inventory-driven grenade pouches stay separate.
- `compactEquipment` does the same for held, dropped and thrown equipment; the pistol slide, the grenade pull ring and the muzzle socket stay separate. The first-person viewmodel and the objective device are not compacted.
- `fitSunShadowFrustum` fits the sun's shadow frustum once per map to the casters' vertices plus the playable bounds, and turns off `autoUpdateExtends`. Babylon never clears its projection flag, so it had re-walked every caster's bounding box each frame. Fitting vertices rather than boxes matters: a merged batch's box is far larger than its pieces and coarsened every shadow texel. Shadows are now slightly sharper than before.

**HUD** (`FpsLiveBroadcast.tsx`).
- `BroadcastPlayerCard` is memoised with `sameBroadcastCard`, which compares the fields the card shows (`BROADCAST_CARD_FIELDS`); every snapshot is a new player object, so the default check never matched. `observe` reads only the player id, so an older object in the click handler is equivalent. `TacticalAvatar` is memoised.
- The impact table builds its rows only while its `<details>` panel is open (it is collapsed by default and held 231 of the 1,048 HUD elements).

## Keep these rules

- New static scenery can use any material colour freely; same-look materials share a batch automatically. Give a piece a genuinely different look (another texture, specular, `zOffset`) only when it should look different.
- Never parent visible geometry under a mesh that is meant to batch, and never batch a mesh that has children.
- Add any new field the player card displays to `BROADCAST_CARD_FIELDS`, or the card will not update.
- If a later Babylon upgrade moves `CUSTOM_FRAGMENT_UPDATE_DIFFUSE` after the lighting clamp, tinted surfaces darken; a test guards this.
- When you move the sun or add casters outside the map, the frustum fit covers them only if they are shadow casters at map build.

## Verification

- Visual equivalence, legacy versus compacted drawing of identical frames (Fontessa third-person and freeze-time cinematic, Spillway third-person): 99.99%+ of pixels identical with the same shadow frustum on both. The only remaining difference is the tighter shadow fit, judged by eye on zoomed crops (less jagged shadows under sills and signs).
- New `src/fpsLiveRenderBatching20261122.test.mjs` (7/7): signatures ignore only colour, the tint applies before the clamp (and the shader still has that order), per-piece colours survive a merge, sign lettering survives batching, operatives keep pivots, toggled parts and the limb shadow set with no geometry lost, merged normals match the inverse-transpose, and equipment keeps its moving parts.
- `npm run check:game` 716/716 (architecture sync, design validation, all tests and `tsc -b`), run after the renderer change and again after the HUD change; `tsc -p tsconfig.app.json` clean; HUD checked in the running page (cards update cash/HP, impact rows appear when opened, no exceptions).

## Open

- **Simulation spikes** remain: occasional 20–80 ms steps from `decide()`, `siteTravelSeconds` cache misses (memoised per 1 m cell, so each new cell runs a full path query), round-start smoke planning and flash spot search. A precomputed distance field would remove the travel misses but would change estimates slightly and therefore bot decisions; it was left alone because bot-only matches must stay identical.
- **Dev-server React** is still about 18% of the main thread (development runtime plus StrictMode double render); production is negligible.
- Only this machine's GPU was measured. A production check after the HUD change was invalidated by another game using about three cores, so the production row above reflects the renderer change only.
- When profiling, starting and stopping the V8 CPU profiler freezes the page for up to about 1 s; measure frame intervals in a separate run.
