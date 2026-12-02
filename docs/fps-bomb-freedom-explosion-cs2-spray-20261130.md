# Late-Bomb Freedom, 30 m C4 Blast Explosion & CS2 Spray Realism (2026-11-30)

## Summary

Fixed bots freezing outside the C4 blast radius, expanded the C4 explosion to a realistic `30 m` lethal blast (`32 m` safe perimeter) with a multi-stage zero-light GPU explosion, camera shake, and layered detonation audio, upgraded weapon spray/viewpunch/crosshair/impact feedback to feel closer to CS2, polished post-plant & utility decisions on Fontessa, removed dead recoil helpers, and added dead-code removal and per-prompt baseline rules to `AGENTS.md`.

---

## 1. Why Bots Were Standing Frozen Outside the Bomb Blast Radius

**Root cause in `EsportsClash.Web/src/fps/fpsLiveSimulation.ts` and `fpsLivePlanning.ts`:**
- `step()` short-circuited on `if (this.updateBombEscape(p, dt)) continue;`.
- `planLiveBombEscape()` sorted routes to points just past `safeDistance` (`17.5 m`), so surviving attackers and saving defenders clustered at the blast perimeter.
- Inside `updateBombEscape()`, once `distance(p, this.bomb) >= safeDistance` (`clear === true`), the simulation cleared `p.path = []`, called `this.applyMotion(p, { x: 0, z: 0 }, dt, 'hold')`, set `p.action = 'Holding outside blast'`, and suppressed normal AI thinking/movement until the round ended.

**Fix:**
- **Escape release & safe-zone free play (`fpsLiveSimulation.ts`):** When `distance(p, this.bomb) >= LIVE_C4_RULES.safeDistance`, `updateBombEscape()` now clears `p.bombEscape` and returns `false` so actors immediately re-enter `decide()` and movement.
- **T post-plant commitment (`retakeActivityNearBomb`):** Ts only trigger `canEvacuate` early when `p.enemyRemaining === 0` or when `!retakeActivityNearBomb` within `34 m` and `!this.heardBombDefuseActive(p)` (or forced at `bomb.remaining <= 4.8`), preventing Ts from abandoning live retakes too early.
- **Safe-zone objectives (`lateBombFree`):** Actors outside `safeDistance` who are `cannotDefuse` (keeping `p.decision = 'save'`) or evacuating Ts actively hunt exit frags on escape/sight lines (`exitFrag` personality-weighted), scavenge dropped upgraded weapons or defuse kits outside the blast, or reposition to low-exposure cover (`<= 5` `sharedRouteTo` candidates capped per think, and `candidates.slice(0, 6)` in `planLiveBombEscape()`).
- **Wider escape geometry (`fpsLivePlanning.ts`):** `planLiveBombEscape()` now evaluates `baseEscapes` plus two outer rings (`safeDistance + 1.2` and `safeDistance + 6.5`, reach `< 64 m` Fontessa / `< 86 m` Spillway) with slot spread so teammates do not stack at one exit corner.

---

## 2. Realistic 30 m C4 Blast, GPU Explosion Effect, Camera Shake & Audio

- **Physics & damage (`EsportsClash.Web/src/fps/fpsLiveBomb.ts`, `fpsLiveActorTypes.ts`, `fpsBridgeBombAndBuy.test.mjs`):**
  - Updated `LIVE_C4_RULES` to `{ radius: 30, safeDistance: 32, maxDamage: 540, coverScale: .44, armorScale: .86 }`.
  - Updated `liveC4Damage()` to use `Math.pow(1 - range / LIVE_C4_RULES.radius, 1.35)` attenuation.
  - Added `kind?: 'he' | 'c4'` to `LiveBlast`; `explodeBomb()` now emits `kind: 'c4'` with `endsAt: this.time + 4.4` and stronger blast ragdoll impulse (`y: .68`, `strength: 2.8`).
- **GPU multi-stage explosion (`EsportsClash.Web/src/fps/fpsFireRendering.ts`):**
  - Exposed `sharedNoise` on `LiveFireEffects` and exported `LiveC4ExplosionEffect` using custom GLSL shaders (`c4BlastSprites`, `c4BlastRings`, `c4BlastGround`) with **0 scene lights** (preserving Spillway's light budget), `<= 3` draw meshes, and `LIVE_GROUND_ALPHA_INDEX` (`disableDepthWrite = true`) so smoke and ground scorch layer properly.
  - Stages a flash core, fireball mushroom plume, dual expanding ground shockwave rings, and a persistent ground crater.
- **Viewer camera shake, blast overlay & audio (`fpsLiveViewer.ts`, `FpsLiveBroadcast.tsx`, `fps-live-broadcast.css`, `fpsBroadcastAudio.ts`):**
  - Replaced legacy C4 blast sphere/ring/materials with `LiveC4ExplosionEffect` + distance/flash camera shake in `fpsLiveViewer.ts` and `.live-fps__blast-flash` in HUD CSS/TSX.
  - `playBombExplode()` layers a sharp crack, sub-bass punch, and detonation roar with a `.32` spatial gain floor while preserving `explosionBuffer` separation from HE audio.

---

## 3. CS2 Spray Realism, Dynamic Follow-Recoil Crosshair & Impact Decals

- **Simulation & gunplay (`fpsLiveGunplay.ts`, `fpsLiveHumanControl.ts`, `fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`):**
  - Added crouch parameter (`0.85x` recoil/punch tightening) to `liveHumanSprayKick()` and crouch `liveRecoilResidual` + `stepDelta` viewpunch (`fire()`, `fireHuman()`, `applyHumanLook()`) with crisp `exp(-13 * dt)` / `exp(-14 * dt)` settle. Preserved calibrated `AK_PATTERN`, `M4A1S_PATTERN`, and rifle `burst`/`sustain` cadence limits.
  - Exported `sprayIndex` and `spreadEstimate` in `LivePlayer` snapshot.
  - Note: User's YouTube Short reference (`yxhxhSIzxuU`) was not inspectable live because headless Chrome `DevToolsActivePort` was unavailable and no web index existed for the short ID; implemented mechanics from standard CS2 spray, viewpunch, Follow Recoil, crouch accuracy, and impact behavior.
- **Viewmodel, decals & HUD (`fpsViewmodelPose.ts`, `fpsLiveViewer.ts`, `FpsLiveBroadcast.tsx`, `fps-live-broadcast.css`):**
  - Synchronized recoil sign (`--- Shots ---` section only of `fpsViewmodelPose.ts`; concurrent session's `FRAMING`/reload sections untouched) using `liveSprayDelta` and `p.crouch ? .85 : 1`.
  - Upgraded `updateShotTracers()` with brass/gold tracers and a 64-cap pool of wall bullet-hole decals & impact sparks at `LIVE_GROUND_ALPHA_INDEX` (zero scene lights, `firstOrigin` kept authoritative).
  - Added 4-pip dynamic CS2 crosshair (`--xh-gap`, `--xh-x`, `--xh-y`) driven by `spreadEstimate` plus an `Options` toggle for **Follow Recoil** (`followRecoil: true` default).

---

## 4. AI Polish, Dead-Code Cleanup & `AGENTS.md` Rules

- **AI polish (`fpsLiveSimulation.ts`):**
  - `flashPopSpot()` uses `-Math.abs(along - 3.2)` proximity bias while keeping strict ally-flash safety guards intact (`0%` `teamFlashPct`).
  - `heardDefuse` T push tunes `defuseStick` to `>= 2.2 s` or `<= 8.5 s` remaining (`bombRank === 0`, `<= 15 m`) so nearest T contests committed defuses while preserving man-advantage post-plant crossfires.
  - `stepDuelMovement()` releases stale `retreatUntil` holds once the escape goal is reached (`distance(p, p.goal) < .65`) to curb passive `Disengaging` stares.
- **Dead-code removal & rules (`AGENTS.md`, `fpsLiveWeapons.ts`, `fpsVillage.test.mjs`):**
  - Added **Remove unused code and files** and **Record a baseline for each prompt** to `AGENTS.md`.
  - Verified repo-wide via `git grep`: kept `fpsUtilityLearningExperience.ts` (used by `infrastructure/automatic-learning/*`), removed unused `liveWeaponRecoilKick` and `advanceLiveRecoil` from `fpsLiveWeapons.ts`, and updated `fpsVillage.test.mjs` to test `liveSprayOffset`, `liveRecoilResidual`, and `recoverLiveSpray`.

---

## 5. Fontessa Baseline Comparison (`seeds=101,202`, `rounds=8`)

| Metric | Pre-Change Baseline | Post-Change Final |
| --- | --- | --- |
| T Win % (`tWinPct`) | `31.3%` (12 plants, 7 defuses, 2 explosions) | `43.8%` (12 plants, 5 defuses, 2 explosions) |
| Traded Deaths (T / CT) | `19.7% / 11.1%` | `25.0% / 3.8%` |
| Team Flash % (`teamFlashPct`) | `0%` (`0/7`, `0%` achieved) | `0%` (`2/10`, `20%` achieved, 2 enemies blinded) |
| Team Kills / Post-Round Kills | `0 / 0` | `0 / 0` |
| Rifle Accuracy (Hit / HS) | `42.5% / 16.2%` | `43.2% / 20.6%` |
| Long Whiff Duels | `6` | `3` |
| Smoke (Achieved / Mean Error) | `75%` / `2.445 m` | `80%` / `2.086 m` |
| Incendiary (Achieved / Mean Error) | `100%` / `0.654 m` | `100%` / `0.424 m` |
| Stuck Episodes / Seconds | `1` / `0.1 s` | `0` / `0 s` |
| Step Latency p50 / Live p50 | `1.10 ms` / `1.58 ms` | `1.86 ms` / `2.65 ms` (9 external concurrent `node.exe` processes on host) |
| T Still (`trace-live-loitering`) | `430/3965 (10.8%)` (`mean wait 25.5 s`) | `411/4176 (9.8%)` (`mean wait 20.4 s`) |

---

## 6. Verification Scope

- **After final edits (latest run):**
  - `npx tsc -b`, `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, `npm run build` (`vite build`, built in `10.65s`): exit `0`.
  - `node --experimental-strip-types --test src/fpsBombFreedomAndSpray20261130.test.mjs src/fpsBridgeBombAndBuy.test.mjs src/fpsProDemoCalibration20261129.test.mjs src/fpsFreeMovementPlaybookComms20261130.test.mjs`: `35/35` passed.
  - Serial Fontessa audits (`audit-live-polish.mjs --map=fontessa --seeds=101,202 --rounds=8` and `trace-live-loitering.mjs fontessa opp 101,202 8`): passed all behavioral/safety gates above.
- **Earlier runs (before final `facingAway` revert & pathfind cap tweaks):**
  - `72/72` across 8 test files (`fpsBombFreedomAndSpray20261130`, `fpsBridgeBombAndBuy`, `fpsVillage`, `fpsGunplayUpgrade20261122`, `fpsLiveGunplay`, `fpsLiveHumanControl`, `fpsHumanMovementAndDecisions20261129`, `fpsLiveMuzzle`), `52/52` across 6 test files (adding `fpsLiveOpportunityIntegration`, `fpsOperativeVisuals`), and `10/10` on `fpsEngineUpgrades20261119`.
  - Pre-surgical-fix 32-file sweep recorded 4 pre-existing failures outside this scope: `fpsHandsFireSmokeAuto20261130.test.mjs` (`Arms 5` `deagle` trigger from concurrent uncommitted `fpsWeaponDetail.ts` edits), `fpsLiveCombatDecisions.test.mjs:72`, `fpsLiveTactics.test.mjs:432`, and `fpsRoleInteraction20261117.test.mjs:103`.
