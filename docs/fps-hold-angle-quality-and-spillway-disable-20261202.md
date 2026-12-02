# Holding-Angle Quality Fix & Temporary Spillway Disable (2026-12-02)

## Scope & Owner Decisions

1. **Temporary Spillway disable (owner requested disabling Spillway and skipping Spillway tests first):**
   - Added `ENABLED_LIVE_MAP_IDS = Object.freeze(['fontessa'])` and `isLiveMapEnabled()` in `EsportsClash.Web/src/fps/fpsLiveMapRegistry.ts`, and updated `listLiveMaps()` to return only enabled live maps (`['fontessa']`) while keeping `LIVE_MAP_DEFINITIONS` / `LIVE_MAP_RUNTIMES` intact for TypeScript compatibility and historical replay support.
   - Updated official live match map pools to `['fontessa']` across `EsportsClash.Web/src/fps/fpsOfficialLiveMatch.ts` (`FPS_OFFICIAL_LIVE_MAPS`), `EsportsClash.Api/app/Services/OnlineService.php` (`FPS_LIVE_MAPS`, keeping `FPS_MAP_NAMES['spillway']` for historical fixture display), `infrastructure/online/server.py` (`LIVE_MAPS`), `infrastructure/automatic-learning/coordinator.mjs` (`learningMapForIndex` via `ENABLED_LIVE_MAP_IDS`), `EsportsClash.Web/src/components/FpsSimulationLab.tsx`, and `EsportsClash.Web/scripts/score-cs2-realism.mjs` default `--maps=fontessa`.
   - Updated `EsportsClash.Api/tests/Feature/FpsLiveEngineTest.php` to use `count(OnlineService::FPS_LIVE_MAPS)` instead of hardcoded `% 2`, updated `fpsOfficialLiveMatch.test.mjs`, `fpsReference.test.mjs`, and `fpsTeamLineage.test.mjs` to test Fontessa, and marked `fpsSpillway.test.mjs` (9 tests) and `fpsSpillwayVisualAi.test.mjs` (1 test) with `{ skip: 'Spillway temporarily disabled' }`.
2. **Root-cause fixes for CT and T holding empty angles / staring at walls (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`):**
   - **Fixed infinite `"route"` aim-cache deadlock in `preAim()`:** Previously, transitioning from moving (`source = "route"`) to holding (`source = "hold"`) before `focus.until` expired hit `else if (needPoint) focus.until = this.time + 0.9` on every 30 Hz tick forever, freezing **59.9%** of holding CTs and **74.0%** of holding Ts in `src="route"` staring at their own arrival feet (`0.1–0.3 m`). Now `preAim()` replaces `p.aimFocus` immediately on any `focus.source !== source` transition, when `distance(p, focus.point) < 1.5`, or when a stationary holder stepped `> 1.2 m` (`> 3 m` when moving) from `focus.from`, while preserving in-place `focus.until` cache renewal when rescoring keeps the same held angle (`focus.source === source && !changed`).
   - **Projected wall-blocked `contact` & heard sounds onto visible emergence corners (`resolveVisibleContactAim()`):** Added lawful nav-path corner projection with 3-step binary search along the first wall-occluded segment so stationary holders (`preAim(p, true)`), sound-triggered flank checks, fake-plant/half-defuse holds, incoming-fire cover holds, and retake staging hold the visible doorway/corner lip where the enemy will emerge instead of staring X-ray style into solid buildings. Direct-sight contacts and active moving trade swings (`tradeSwing`, double-swings, second crossfire traders) stay aimed directly at the live contact, and direct `this.turn()` calls respect `shouldTurnFromFlash(p)`.
   - **Expanded side/phase-aware hold candidates, smoke avoidance, open-corridor fallback & corner crosshair bias (`preAim()`, `pickOpenCorridorPoint()`):** Expanded `preAim(p, true)` with side- and phase-appropriate threat angles (CT pre-plant: `entries`, `staging`, `mid`, `chokes`; T pre-plant: `holds`, `entries`, `retakeEntrances`, `mid.control/window/splits`, `chokes` without rear T-spawn `mid.approach`/`underpass`; T post-plant: `retakeEntrances`, `retakeStaging`, `entries`, `bomb`; CT post-plant: `postPlant`, `holds`, `postPlantCheeky`, `bomb`), deprioritized bare pre-plant `sites.A/B` and own-side holds (`-0.18..-0.20`), penalized ungrounded backward own-spawn gaze, raised smoke occlusion penalty (`-0.88`) above `isWatch` (`+0.62`) so smoked holds yield to open doorways when unpressured, upgraded the fallback ray search to 16 rays biased toward the lawful threat/escape path and clamped on the visible side of walls (`clearD - 0.35`), and biased `preparedError`'s sign (preserving exact `|preparedError|` magnitude) toward the open side of nearby door jambs/cover.
   - **Fixed wall-blocked T, post-plant, perch, and `Play time` `watchPoint` selection:** Routed T pre-plant and T/CT post-plant `watchPoint` assignment through `selectComplementaryWatchPoint()` using near-goal side/phase candidate pools (instead of blind `holds[slot]` / `postPlant[slot]` indexing), guarded wall-blocked `scoredWatch` / `anticipation` / CT retake `watchPoint` assignments, fixed elevated defense perches to watch visible site entries instead of bare site floors, and updated `Play time` cover holders to watch a visible retake lane or open cover edge rather than staring into a `< 2.5 m` cover box toward an occluded bomb.

---

## Before vs. After Verification (Fontessa Only — Spillway Disabled)

### Fontessa Holding-Angle Audit (6 live rounds, `seed=101`, `scratch/audit-holding-angles.mjs`)

| Metric | CT Before | **CT After** | T Before | **T After** |
|---|---:|---:|---:|---:|
| **`src="route"` while holding** | `59.9%` (`573/956`) | **`0.0%` (`0/1000`)** | `74.0%` (`557/753`) | **`0.0%` (`0/597`)** |
| **`wall < 2.5 m` (close wall)** | `11.8%` (`113`) | **`2.5%` (`25`)** | `23.2%` (`175`) | **`4.0%` (`24`)** |
| **`wall < 4.5 m`** | `3.5%` (`33`) | **`1.8%` (`18`)** | `15.3%` (`115`) | **`1.7%` (`10`)** |
| **`focusThruWall`** | `19.5%` (`186`) | **`1.7%` (`17`)** | `14.7%` (`111`) | **`4.5%` (`27`)** |
| **`watchThruWall`** | `34.8%` (`333`) | **`2.3%` (`23`)** | `28.7%` (`216`) | **`7.2%` (`43`)** |
| **`staringNothing`** | `16.2%` (`155`) | **`7.5%` (`75`)** | `31.9%` (`240`) | **`16.8%` (`100`)** |
| **`facingOwnSpawn`** | `0.7%` (`7`) | **`0.1%` (`1`)** | `1.2%` (`9`) | **`0.8%` (`5`)** |

### Fontessa 16-Round CS2 Realism Scorecard (`score-cs2-realism.mjs --maps=fontessa --seeds=101,202 --rounds=8`)

- **Overall Upgraded 8-Pillar:** **`90.8/100 (S)`** (`Legacy 7-Pillar: 89.5/100`, Avg HLTV-style Rating **`0.98`**; baseline was `93.2/100 (S)`).
  - Side & Round Balance: `91.3/100`
  - Post-Plant & Objectives: `83.4/100`
  - Trading, KAST & Cohesion: `81.0/100`
  - Economy & Retake/Save EV: `92.8/100`
  - Gunplay & Engagements: `98.2/100`
  - Utility Usage, Impact & Safety: `84.1/100`
  - Movement, Traffic & Stability: `95.3/100`
  - Tactical Thinking, Spacing & Macro: `99.8/100`

### Fontessa 8-Round Live Polish Audit (`audit-live-polish.mjs --map=fontessa --seeds=101,202 --rounds=4`, quiet machine)

- **`tWinPct`: `50.0%`**, **`clusteringPct`: `16.8%`** (down from `18.7%`, T quiet triples `0`), **`0`** stuck episodes, **`0`** team kills, **`0`** post-round kills, **`0.0%`** team flashes (`53.8%` flash achieved, `60.0%` HE achieved, `100.0%` incendiary achieved), **`longWhiffDuels`: `1`**, **`stepMs.p50`: `0.87 ms`** (`liveStepMs.p50`: `1.18 ms`).

### Tests & Builds

- **Break-tested new regressions (`EsportsClash.Web/src/fpsHoldAngleQuality20261202.test.mjs`):** **`5/5`** pass; all 5 confirmed failing under deliberate source breaks (`Break 1..5: true`, exact originals restored).
- **Focused FPS suites (13 files):** **`87/88`** passed with **`10`** Spillway tests skipped (`fpsSpillway.test.mjs` + `fpsSpillwayVisualAi.test.mjs`), `fpsTacticalEmergence` CPU tick budget passed at **`2.538 ms/tick`**; sole failure was pre-existing `Emergence 4` fixture where the AWP shot kills the listener (`pendingCues` already contains `weaponHint: 'sniper'`).
- **Official & reference checks:** `fpsOfficialLiveMatch.test.mjs`, `fpsReference.test.mjs`, `fpsTeamLineage.test.mjs` passed **`14/14`** (`10` Spillway skipped).
- **Builds:** `npx tsc -b`, `node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`, and root `npm run build` (`3.81 s`) all passed with zero errors.
- **Full `npm run check:game`:** Passed **`908/948`** (`10` Spillway tests skipped, `30` pre-existing failures matching the prior `903/943` run with `0` new regressions; `Emergence 7` CPU tick budget passes in isolation at `2.538 ms/tick`).
