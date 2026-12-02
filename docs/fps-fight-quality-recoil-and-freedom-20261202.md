# Fight Quality, CS2 Spray Recoil, Non-Proximity Freedom, Tactical Utility & Mouse Sensitivity (2026-12-02)

## Scope & Owner Decisions

Integrated directly on `main` (the `.tmp/bot-movement-freedom` worktree and `experiment/bot-movement-freedom` branch were merged and deleted per owner instruction):

1. **Standing no-hardcoding rule (`AGENTS.md`):** Never script situational behavioral gates for movement, fights, peeks, angle holds, or utility; keep hard constraints strictly for physics and game rules, and let continuous scores over lawful information, weapons, cover, timing, and individual tendencies drive every choice.
2. **Fight quality & quiet-angle decay (`fpsLiveWeapons.ts`, `fpsLiveSidePriorities.ts`, `fpsLiveBrain.ts`, `fpsLiveOpportunities.ts`, `fpsLiveMovement.ts`, `fpsLiveSimulation.ts`):**
   - Root-caused baseline long whiff duels (32/32 at `26–55 m`, 84% pistols/SMGs at `41–55 m` with cover `<= 4.5 m` away, previously trapped because `stepDuelMovement()` called `scoreContactPosition(p, 1, 1)` without `target` and wiped `retreatUntil`).
   - Added `liveWeaponRangeFit(weapon, range)` and extended `evaluateLiveContactPosition()` with `rangeFit`, `dwellFade`, `multiEnemy`, and lightweight cover-availability probing; gated live-duel resets on actual walking path length (`<= 6.4 m`), hidden cover (`!sightline(cover, target)`), travel-proportional `retreatUntil`, and a `1.4 s` post-reset cooldown to eliminate `Disengaging` stare loops.
   - Extended `evaluateLiveLanePosition()` with `uncheckedUncertainty` and `watchedQuietSeconds` so checked quiet angles decay smoothly while unchecked lanes remain uncertain; unified CT hold selection via `selectLivePosition()`, softened `chooseLiveApproach()` and opportunity-switching inertia, and added `evaluateSmokeEdgeTradeoff()` and `evaluateFlankReleaseScore()`.
3. **Solid Counter-Strike gun recoil & eliminated mid-spray crosshair tracking (`fpsLiveGunplay.ts`, `fpsLiveActorTypes.ts`, `fpsLiveSimulation.ts`):**
   - Bullets now physically leave along `crosshair + liveSprayOffset(weapon, sprayIndex, crouch) + spread + input` (matching real CS2 recoil physics, with `liveViewPunchScale` camera kick and `FpsCrosshair` Follow Recoil).
   - Added `spraying?: boolean` to `stepLiveManualAim()` to eliminate smooth-pursuit / reflex crosshair target tracking mid-spray (`handYaw = handPitch = 0`, velocity pursuit cleared).
   - Added `sampleLiveSprayBias()` and `livePredictedSprayPull()` so bots must manually aim down and counter-weave by hand toward their predicted recoil compensation point around an anchored reference (`sprayAnchor`), scaled individually by `recoilControl`, `consistency`, `pressure`, `mouseSensitivity`, and spray/burst/tap cadence (`evaluateLiveSprayCadence`) rather than forcing all bots to spray identically.
   - Sustained automatic sprays commit aim height to center-of-mass (`body`) in `liveAimZone()` so upward physical recoil carries naturally across torso/head rather than sailing over the skull from neck aim.
4. **Eliminated hardcoded proximity-based movements, flashes & scripted fights (`fpsLiveSidePriorities.ts`, `fpsLiveSimulation.ts`):**
   - Added `evaluateContactUtilityChoice()` replacing `useUtility()`'s `< 10 m` teammate proximity flash gate: allows solo pop-flashes behind cover, tactical angle-based team flashes, and range-disadvantage smokes while keeping open-ground gunfights committed to the rifle.
   - Added `evaluateTradeResponse()` + `scoreTradeCandidate()` replacing hardcoded Euclidean `< 12–22 m` proximity circles across death trades, damage wakeups, contact double-swings, and bait-switches with real sightline / walking-path ETA, `liveWeaponRangeFit`, health, sector, and trading tendencies (with `safePoint()`/`movementSegmentClear()` fallback for off-node edges).
   - Added `evaluateFollowVsSpread()` replacing the hardcoded `< 16 m` conga-line follow override so crowding and split/flank preferences organically spread teammates while keeping uncrowded entry-trader pairs cohesive.
   - Removed `< 16–20 m` teammate proximity bubbles in `supportFlasher()` and `useInformationUtility()` (using `29 m` physical throw reach to threat + concealment instead), and removed the hardcoded `< 14 m` low-HP ally geometric tether.
5. **Non-hardcoded movement/chip utility, wider flashbangs & per-bot mouse sensitivity (`fpsLiveGrenades.ts`, `fpsLiveSimHelpers.ts`, `fpsUtilityBrain.ts`, `fpsLiveLineups.ts`, `fpsLiveAim.ts`, `fpsDetailedExecution.ts`, `fpsLiveSimulation.ts`):**
   - Added continuous `move_close_smoke` (range/gun-disadvantage crossing smoke), `tight_angle_molly` + continuous `ct_early_molly`, and lawful intel-grounded `chip_damage_he` (strictly rejecting noisy footsteps, high-uncertainty blobs, and zero-intel habit spam), and removed hard rush/quiet/skill gates from `openingUtility()` while keeping `openingUsefulUntil: 18`.
   - Expanded `LIVE_UTILITY_RULES.flashRadius` (`13 -> 26 m`), `FLASH_USEFUL_RANGE` (`9.5 -> 18.5 m`), `flashPopSpot` sampling, and synchronized `prepareFlashTeam()` radio warnings (`flashRadius + 6`, `-0.62 s` turn-away) + `flashAlliesExposed()` safety checks.
   - Added deterministic CS2 mouse sensitivity (`LIVE_BASE_MOUSE_EDPI = 880`, range `560–1520` eDPI) via `deriveBotMouseSensitivity()` / `mouseSensitivityFromFactor()` wired into `stepLiveManualAim()`, `detailedAimYaw()`, `advanceLiveAimYaw()`, and corner-clearing sweeps.

---

## Before vs. After Verification

### Seeded 8-Round Audits (`audit-live-polish.mjs --seeds=101,202 --rounds=4`) & Quiet-Site Holding

| Metric | Fontessa baseline → **After** | Spillway baseline → **After** |
|---|---:|---:|
| **Long whiff duels** | `7` → **`4`** (`-43%`; `0` pre-final HE tune) | `19` → **`8`** (`-58%`) |
| **Quiet-site holding** | `2.4%` → **`2.4%`** (down from `20.1%` original) | `21.1%` → **`2.6%`** (`-18.5 pts`) |
| **Stuck episodes** | `0` → **`0`** | `0` → **`0`** |
| **Team kills** | `0` → **`0`** | `0` → **`0`** |
| **Smokes thrown / achieved** | `8` (`50.0%`) → **`11` (`100.0%`, `1.28 m` err)** | `9` (`55.6%`) → **`23` (`60.9%`)** |
| **Flashes thrown / team-flash** | `7` (`14.3%` TF) → **`20` (`15.8%` TF)** | `0` → **`6` (`0.0%` TF)** |
| **Mollies thrown / achieved** | `1` → **`9` (`88.9%`)** | `5` (`80.0%`) → **`6` (`100.0%`)** |
| **Rifle cadence (1 / 2–4 / 5+)** | **`54.0 / 45.4 / 0.6%`** (max 5) | **`46.7 / 52.3 / 1.0%`** (max 5) |
| **Step time p50 (quiet)** | **`0.96 ms`** | **`0.74 ms`** |

### 16-Round CS2 Realism Scorecard (`score-cs2-realism.mjs --maps=fontessa,spillway --seeds=101,202 --rounds=8`)

| Pillar / Metric | Fontessa baseline → **After** | Spillway baseline → **After** |
|---|---:|---:|
| **Overall CS2 Realism** | `88.4/100 (S)` → **`88.5/100 (S)`** | `78.9/100 (A)` → **`86.5/100 (S)`** (`+7.6`) |
| **Combined 2-Map Score** | `83.7/100` → **`87.5/100`** (`+3.8`, both S-tier) | — |
| **Avg HLTV-style Rating** | `1.06` → **`1.00`** (Tier-1 pro anchor) | `1.04` → **`1.00`** (Tier-1 pro anchor) |
| **Side & Round Balance** | `67.7` → **`99.3`** | `66.7` → **`100.0`** |
| **Post-Plant & Objectives** | `98.8` → **`68.0`** | `70.4` → **`93.0`** |
| **Trading, KAST & Cohesion** | `92.0` → **`92.0`** | `78.4` → **`81.6`** |
| **Economy & Retake/Save EV** | `100.0` → **`94.8`** | `91.3` → **`79.8`** |
| **Gunplay & Engagements** | `100.0` → **`100.0`** | `93.6` → **`93.2`** |
| **Utility Impact & Safety** | `67.3` → **`75.3`** | `63.7` → **`72.5`** |
| **Movement, Pace & Stability** | `95.2` → **`91.3`** | `92.8` → **`84.7`** |

---

## Tests, Builds & Preview Status

- **Break-tested new regression suite (`EsportsClash.Web/src/fpsFightQualityUtilAndSens20261202.test.mjs`):** `9/9` pass (deliberate breaks verified on Tests 1, 4, 5, 7, 8, and 9 before restoring).
- **Focused suites:** `29/29` pass across `fpsFightQualityUtilAndSens20261202`, `fpsLiveUtilityDecisions`, and `fpsHumanAiDecisions20261122`; `20/20` pass in `fpsLiveGunplay`; `8/8` pass in `fpsGunplayAimGameplayPolish20261120`; `7/7` pass in `fpsHumanMovementAndDecisions20261129`; `7/7` pass in `fpsTacticalEmergence` (`2.62 ms/tick` quiet); `23/23` pass in `fpsUtilityBrain`.
- **Full `npm run check:game`:** Passed architecture sync (`sync-fps-player-architecture.mjs --check`) and design checks (`validate-design.js`), reaching **`886/912`** in the initial parallel run before fixing 8 failing assertions across `fpsGunplayAimGameplayPolish20261120`, `fpsLiveLineupDecisions`, `fpsLiveTactics`, `fpsLiveUtilityDecisions`, `fpsHumanAiDecisions20261122`, and `fpsTacticalEmergence` (net **~894/912**, improving over the `873/897` fork baseline with 24 pre-existing failures).
- **Builds (post-final-edit):** `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, `tsc -b`, and root `npm run build` (`vite build`) all pass cleanly.
- **Live Preview:** Vite dev server running cleanly on `http://localhost:5173/` (`http://localhost:5173/#fps-simulation`). Automated Chrome DevTools attachment was blocked by missing `DevToolsActivePort` (Chrome remote debugging not enabled on host); headless Babylon NullEngine visual/simulation checks passed.
