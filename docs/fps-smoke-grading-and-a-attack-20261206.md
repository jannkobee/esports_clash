# 5-Factor Smoke Grading, Throwability Verification, Anti-Self-Block & Smoke-Sync Entry (2026-12-06)

## Problem Reported
On Fontessa Exhibition's A approach (Garden → Canal → Garden Bridge → A-site courtyard/portico), T players repeatedly got caught in early dry gunfights and could not advance or take A site. Investigation revealed four coupled root causes:

1. **Accuracy-only binary smoke grading (`fpsUtilityPurpose.ts`)**: `judgeFpsUtilityOutcome()` marked any smoke with `landingError <= 3.8 m` as achieved regardless of thrower exposure, real sightlines cut, self-blocking T's own entry corridor, or whether teammates actually crossed behind it.
2. **Self-smoking T's own bridge/entry (`fpsSmokePlanner.ts`)**: `liveSmokeRequest()` placed T's own `site.entries` in `watchers` for T opening smokes and included T-side `retakeEntrances` (`(-19, 9)`, 1 m from `entries[0]`) in execute `watchers`, causing planned A smokes to land directly on Garden Bridge (`(-20.2, 5.2)`) and A entry mouth (`(-22.3, 8.4)`). Meanwhile, `site.holds` alone missed real CT angles discovered by `liveSiteHolds()`.
3. **Unthrowable roof-blocked staging spots (`fpsSmokePlanner.ts`)**: `liveSmokeStagingSpot()` selected nav nodes without checking overhead ceiling/roof clearance or wall bands, picking covered spots like `A backsite passage (-34, 11)` (`calculateLiveThrow() === undefined`) and Bakery Hall on Exhibition B.
4. **No entry wait for incoming site smokes (`fpsLiveSidePriorities.ts`, `fpsLiveSimulation.ts`)**: `evaluateEntryWaitTradeoff()` only considered trader spacing, so entry Ts dry-swung across the open bridge while a teammate's A smoke was prepping or in flight (and a subsequent `advanceValue > holdValue` check could overwrite a chosen hold).

## Key Changes

### 1. Multi-factor Smoke Grading (0–100 + S/A/B/C/D/F) & Closed-Loop Utility Brain
- **`EsportsClash.Web/src/fps/fpsUtilityPurpose.ts`** (kept runtime-import-free so `frontendLoading20261203.test.mjs` stays clean):
  - Added `FpsSmokeGrade`, `FpsSmokeGradeInput`, `FpsSmokeGradeBreakdown`, `fpsSmokeGradeFromScore()`, and `gradeFpsSmokeOutcome()` scoring five axes:
    - **Accuracy & floor match** (`0–25`, capped at `6` if wrong floor/canal)
    - **Thrower safety at prep/release** (`0–20`, `0` if eliminated holding smoke)
    - **Real opponent→ally sightlines cut** (`0–25`)
    - **Own-corridor clearance / anti-self-block** (`0–15`, exempting close-purpose smokes like `DEFUSE_PROTECTION`, `PLANT_PROTECTION`, `RETREAT_PROTECTION`, `FIRE_EXTINGUISHING`)
    - **Conversion / timing payoff** (`0–15`, updated live over the smoke's 10.5 s window as teammates advance `>= 2.5 m` under cover or opponents stall `>= 1.8 s`, plus fire extinguish / objective cover)
  - Updated `judgeFpsUtilityOutcome()` so smokes evaluated with a `smokeGrade` must pass tactical quality (`score >= 56`, not `selfBlocking`, real sightlines cut unless close-purpose exempt), while preserving backward compatibility when `smokeGrade` is omitted.
- **`EsportsClash.Web/src/fps/fpsUtilityBrain.ts`**:
  - Extended `FpsThrowOutcome` with optional `smokeScore`.
  - `learnFpsThrowOutcome()` refuses to remember spots when `tacticalAchieved === false`, decrements/unlearns remembered spots that fail tactically, increments `stale`, and `fpsThrowSpotFailing()` triggers relocation for chronically failing spots.

### 2. Throwable Staging, Deep CT Targeting & Smoke-Synchronized Entry Pacing
- **`EsportsClash.Web/src/fps/fpsSmokePlanner.ts`**:
  - Added `canStageSmokeThrow()` using `runtime.collisionSolidsAt` + `LIVE_THROW_PHYSICS` / `liveGrenadeLaunchMotion` so `liveSmokeStagingSpot()` verifies overhead & wall arc clearance across shortlisted nodes (with `maxRange = 28` for open-sky throws).
  - Removed T's own `site.entries` from attacking opening `watchers`, filtered `retakeEntrances` within `4.5 m` of `site.entries`, added map-derived `liveSiteHolds()` defender angles, sampled deeper (`t` in `[0.50..0.92]`), and penalized/rejected candidates landing within `3.8 m` of T's walkable approach corridor or sunken below sightline floors.
- **`EsportsClash.Web/src/fps/fpsLiveSidePriorities.ts` & `EsportsClash.Web/src/fps/fpsLiveSimulation.ts`**:
  - Extended `evaluateEntryWaitTradeoff()` with continuous `smokeIncomingSec` and `earlyAggression` terms so disciplined entries hold cover briefly while a teammate's site smoke prepares or flies, while aggressive entries or tight clocks push freely.
  - Wired `smokeIncomingSec` in `fpsLiveSimulation.ts` and guarded the trailing `advanceValue > holdValue` override with `!waitedForSync`.
  - Wired bloom grading (`evaluateSmokeBloomInput`) and 2 Hz conversion tracking (`stepActiveSmokeGrades`) into `fpsLiveSimulation.ts`, emitting `LiveSmokeGradeRecord` into `LiveSnapshot.smokeGrades`, updating `LivePlayer.impact.smokesGraded`/`smokeGradeSum`, and carrying `smokeGrade` into `utilityPurposeLog()` and `OpeningCounts` (`fpsEarlySpaceScoring.ts`, `fpsSetPieceScoring.ts`).

### 3. Broadcast & Debrief UI Surfacing
- **`EsportsClash.Web/src/components/FpsLiveBroadcast.tsx` & `fps-live-broadcast.css`**:
  - Added a toggleable live **Smoke Grades** HUD panel below the minimap (hidden on narrow viewports `<= 768px`, anchored by `top` only) showing the current round's graded smokes with color-coded `S–F` badges, score `/100`, target callout, tactical summary, and full 5-axis hover tooltip.
  - Added a **Smoke Grade** column to the `Player impact beyond kills` debrief table and a **Smoke throw grades** breakdown table listing every graded smoke in the match with all 5 axis scores.
- **`EsportsClash.Web/src/components/FixtureReport.tsx`**:
  - Added a **Smoke grade** column (`S–F` + average `/100` + count) to the `Opening utility and space` table inside `.cm-table-wrap`.

## Verification & Before/After Baseline (Fontessa Exhibition, Seeds `[1337, 2026, 4242]` × 4 Rounds = 12 Rounds)

| Metric | Before | After |
|---|---:|---:|
| Unthrowable planned smokes (Fontessa + Exhibition + Spillway, 32 lineups) | 3 (incl. Exhibition T Execute A #1) | **0 / 32** |
| Exhibition T A planned smokes | Opening: Garden bridge `(-20.2, 5.2)`; Execute: unthrowable + entry mouth `(-22.3, 8.4)` | Opening: deep A balcony `(-21, 12.3)`; Execute: 2 deep Town-hall/courtyard smokes (`(-24.3, 18.4)`, `(-18, 24)`) |
| T Wins (12 Exhibition rounds) | 2 / 12 (16.7%) | **5 / 12 (41.7%)** |
| T Smokes Thrown | 7 | **14** |
| T Self-Blocked Smokes | n/a (untracked) | **0** |
| A-Site Takes / A-Site Plants | 0 / 0 | **1 / 2** |
| Graded Smokes Avg & Spread | binary only | **69/100 (B)** overall (`S:3, A:11, B:9, C:1, D:7, F:0`), **61/100** T-side |

### Tests & Builds
- `src/fpsSmokeGradingAndAttackSync20261206.test.mjs` (5/5 pass; all 3 core guards break-tested in place and reverted).
- `src/fpsUtilityUnderstanding20261206.test.mjs` (7/7 pass), `src/frontendLoading20261203.test.mjs` (5/5 pass), `src/fpsUtilityBrain.test.mjs`, `src/fpsSmokeLineupIntegration.test.mjs`, `src/fpsSidePriorities20261201.test.mjs`, `src/fpsEngineUpgrades20261119.test.mjs`, `src/fpsLiveCorrections20261117.test.mjs` all pass.
- Note: `src/fpsLiveUtilityDecisions.test.mjs` test 8 (`HE smoke clearance requires a ready teammate`) fails pre-existing because `chip_damage_he` outscores `choke_smoke_he` on a fresh footstep behind smoke (`{ x: 20, z: 10 }` vs `{ x: 20, z: 0 }`); untouched by this change.
- `npx tsc -b`, `node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`, CLI `scripts/score-cs2-realism.mjs --seeds=1337 --rounds=2 --json` (emits `earlyTSmokeGradeAvg` & `earlyCtSmokeGradeAvg`), and root `npm run build` all pass.

## Follow-up: Dynamic Spawn/Execute Jump-Throw Lineups, Throw Facing Alignment & AK-47 Buff (2026-12-06)

### Root Causes & Changes
1. **Dynamic early/spawn & execute lineups (`fpsSmokePlanner.ts`, `fpsLiveLineupDecisions.ts`) — zero scripted coordinates:**
   - `liveSmokeStagingSpot()` previously capped throws at `28 m` and didn't evaluate `jump` / `walk-jump` / `run-jump` arcs or verify finite `pathLength(home, node)`. Early/opening smokes therefore staged 44–63 m from spawn (failing `canReachLiveOpeningLineup()` for 6/6 on Exhibition and 5/6 on legacy Fontessa) and `CT opening B` on Exhibition staged on an unreachable nav island (`pathLength = Infinity`).
   - Added `stageSmokeArcPenalty()` supporting up to `40 m` (leaving 3 m of adjustment margin inside `walk-jump` `42 m` maxRange), preferring clean open/over-cover arcs, rejecting unreachable nav nodes, weighting spawn proximity for early `opening`/`control` smokes, weighting walkable approach corridor proximity for `execute` smokes, and penalizing early targets placed >44 m into enemy spawn.
   - Adjusted `LIVE_LINEUP_DECISION_RULES` (`openingUsefulUntil: 21`, `assignmentSeconds: 18`) so expanded Exhibition spawn throws pass `canReachLiveOpeningLineup()` cleanly at round start.
2. **Utility throw facing physics (`fpsLiveActorTypes.ts`, `fpsLiveSimulation.ts`):**
   - Bots previously fired `releaseUtilityPreparation()` before finishing their turn to `launchYaw`, unguarded `this.preAim()` calls inside `move(..., keepAim=true)` overwrote throw yaw, and clearing `p.utilityPreparation` while `grenade.releaseAt` was still `0.12–0.20 s` in the future caused `preAim()` to spin bots 45–70° away before the grenade physically left the hand.
   - Gated live release on `Math.abs(angle(prep.launchYaw - p.yaw)) <= 0.14` (bounded by `+0.85 s`), aligned `p.yaw`/`p.pitch`/`handPoint` to `finalLaunchYaw`, added `p.throwLock = { yaw, pitch, until: releaseAt + 0.14 }` respected by `preAim()` (cleared immediately on visible duel target/cancel/round start), and guarded every `preAim()` call inside `move()` with `if (!keepAim)`.
   - Live Fontessa Exhibition probe (`seed=1337`, 5400 ticks): throws >15° off bot facing dropped from **6/9 (4 >45°, max 70.5°)** to **0/12 (max 0.9°)**.
3. **AK-47 buff (`fpsLiveWeapons.ts`, `fpsLiveGunplay.ts`):**
   - `LIVE_WEAPONS.ak47`: `cost: 2850 → 2700`, `damage: 29 → 34` (armored chest `22.6 → 26.9`, true 4-shot armored body kill + 1-tap armored headshot at all ranges), `interval: 0.105 → 0.100` (600 RPM; armored body DPS `215 → 269`), `armorScale: .78 → .79`, `rangeLoss: .17 → .14`, `reload: 2.55 → 2.45`, `SPRAY_PATTERNS.ak47.scale: 1 → 0.94`, preserving Valve's CS2 `weapons.vdata` standing cone `[.00641, .0006]` checked by `fpsLiveGunplay.test.mjs`.
4. **Tests & Break-Tests:**
   - Added tests 6–8 in `src/fpsSmokeGradingAndAttackSync20261206.test.mjs` (all 8/8 pass; tests 6, 7, 8 individually break-tested in place and reverted).

