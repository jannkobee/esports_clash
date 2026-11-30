# Free Movement, Vaultable Railings, Ideal Playbook Rewards, Pro Mechanics Evaluator & Interactive Team Comms (2026-11-30)

## Summary
Removed robotic movement and wait gates across both forces, enabled smoothly vaultable low railings on Fontessa while keeping deep canal water, outer walls, and bridge ceilings blocked, refactored IGL playbooks into rewarded ideal blueprints, added interactive multi-turn `COMMS` huddles and mid-round negotiation, and introduced a per-player pro mechanics evaluator (crosshair placement, counter-strafing, isolation, trades, utility, and objective discipline).

---

## 1. Free Movement, Any-Angle Flow & Vaultable Railings
- **Vaultable Fontessa railings ([`fpsLiveMap.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveMap.ts), [`fpsLiveSimulation.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveSimulation.ts)).**
  - Added `LIVE_MAX_RAIL_VAULT_STEP = 0.92` and `isVaultableRailing(wall, floor)` matching low parapets, bridge cheeks, sills, and benches while excluding perimeter boundary walls (`west-wall`, `east-wall`, `south-wall`, `port-quay`, `port-landing-head`).
  - Updated `actorSolids()` with `refFloor` (grounded against `w.baseY` when `<= feetY - 0.16`) so elevated balcony/gallery parapets stay vaultable mid-air while bridge ceilings (`baseY > feetY`) remain 100% solid.
  - Added `railVaultActive = p.jump && (p.crouch || p.airCrouchTuck || p.jumpY >= floorHere + .24)` + `riverWater(moved)` slide guard + `airborneDropOver` in `applyMotion()` so both human-controlled players and bots (`"Vaulting railing"` in `move()`) clear low railings safely.
  - Expanded `LIVE_ELEVATION_DROPS` (`b-apartments-west-drop-north`, `market-gallery-drop-south`, `market-gallery-drop-mid`, `market-gallery-drop-north`, `bridge-canal-drop-west`).
- **Any-angle path flow & human movement gates ([`fpsLiveMap.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveMap.ts), [`fpsLiveSimulation.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveSimulation.ts)).**
  - Widened guarded shortcut leg limit in `smoothPath()` (`4 m -> 8 m`), added `35%` corner-relaxation on non-stair same-level triplets (skipped during `findPathsFrom()` multi-candidate scoring to preserve frame budget), and added throttled early corner-cutting in `consumePath()` (`dNext < 1.8`, clear next leg).
  - Updated `learnedContactMotion()` to allow early close at `>= 0.85 s` once the blocker clears (`> 1.75 m` or out of forward cone) while keeping physical body blocking intact.
  - Added `microShiftGoal()` with cover preservation (`!anchorExposed` checks `cand` stays unexposed) to eliminate robotic freezes on holds/timings; added `loudPlay` check (`lastShot < 1.6 s && < 12 m`) in `shouldCreep()`; added `momentumJumpSafe` forward/landing guard on route hops.

## 2. Ideal Playbook Execution Tracker & Rewards
- **Soft blueprint rewards ([`fpsLivePlaybookExecution.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLivePlaybookExecution.ts), [`fpsLivePlaybook.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLivePlaybook.ts), [`fpsLiveOpportunities.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveOpportunities.ts)).**
  - Added `createPlaybookExecutionState`, `noteAttackMilestone`, `noteDefenseMilestone`, and `evaluatePlaybookExecution` scoring fidelity (`0..1`) and bounded play/opportunity prior bonuses (`playExecutionBonuses`, `priorBonus`).
  - Preserved strict `version: 1` `loadFpsTeamPlaybook` serialization and integer `wins` contract; added optional `executionQuality` and telemetry `playbookExecution`.

## 3. Per-Player Pro Mechanics Evaluator
- **Advisory coaching & rewards ([`fpsLiveProEvaluator.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveProEvaluator.ts), [`fpsLiveSimulation.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveSimulation.ts)).**
  - Implemented `createProRoundTracker`, `recordProCrosshairSample`, `recordProShotSample`, `recordProDuelSample`, `recordProTradeSample`, `recordProUtilitySample`, `recordProObjectivePlay`, `evaluateProRound`, and `formatProCoachingCue`.
  - Evaluates crosshair placement (avoiding close wall pre-aim via cached `preAim()` focus), counter-strafing (`precisionReady`), isolated 1v1 duels vs multi-angle exposure, trade conversions, utility impact, and bomb plant/defuse objective play—rewarding high scores via `mentalState.setback` recovery and publishing per-round/match reviews via `lastRoundProReviews()` and `matchProReviews()`.

## 4. Multi-Turn Team Comms & Broadcast HUD
- **In-game team dialogue ([`fpsLiveComms.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveComms.ts), [`fpsLiveActorTypes.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveActorTypes.ts), [`FpsLiveBroadcast.tsx`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/components/FpsLiveBroadcast.tsx)).**
  - Added 3-stage freeze-time huddles (`buildFreezeHuddleTurn`), cooldown-gated mid-round negotiation (`evaluateMidRoundComms`: pivot pitches, flash requests guarded by `flashPopSpot` + `exposure === 0` + `< 2.6 m` self-flash guard + `< 9.5 m / 14 m` teammate warning radius, and quiet-lane space sync), and post-round reviews (`buildPostRoundComms`).
  - Extended `LiveTeamReport` with `replyToName` and `intentTag`, updated `FpsLiveBroadcast.tsx` to display `5` recent items (`< 20 s`) per side with `↳ @name` reply tags, and added missing `type AbstractMesh` import in [`fpsLiveViewer.ts`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveViewer.ts#L3).

## 5. Verification
- **Builds (`tsc -b`, worker bundle, Vite):** `npx tsc -b`, `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, and `npm run build` (`vite ✓ built`) all exit `0`.
- **31-file targeted regression suite (`331` tests):** **`328/331` PASS** (`28` files `100%` passing, including [`fpsFreeMovementPlaybookComms20261130.test.mjs`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fpsFreeMovementPlaybookComms20261130.test.mjs), [`fpsBridgeBombAndBuy.test.mjs`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fpsBridgeBombAndBuy.test.mjs), [`fpsLiveBrain.test.mjs`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fpsLiveBrain.test.mjs), [`fpsFontessaMidroundAndBridge20261130.test.mjs`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fpsFontessaMidroundAndBridge20261130.test.mjs), [`fpsUtilityAccuracyAndLayering20261129.test.mjs`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fpsUtilityAccuracyAndLayering20261129.test.mjs), [`fpsOfficialLiveMatch.test.mjs`](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fpsOfficialLiveMatch.test.mjs)).
  - Remaining `3` pre-existing calibration-mismatch assertions (left untouched per project decision protection):
    1. `fpsLiveCombatDecisions.test.mjs:72` — expects old `6`-shot smoke probe burst (`>= 0.64 s` pause), whereas 2026-11-29 pro calibration uses tighter `3`-round bursts up to an `8`-shot budget (`0.38 s` pause).
    2. `fpsRoleInteraction20261117.test.mjs:103` — expects negative `dutyActionBias().pressure` without an adjacent trader, whereas solo entry pressure stays non-negative so isolated entries can still claim space.
    3. `fpsLiveTactics.test.mjs:432` — expects a `> 31 m` support pop-flash when `entry` is `15.03 m` from B choke against a contact `1.41 m` away, whereas 2026-11-29 utility calibration enforces `<= 25 m` throw distance and `< 15 m` choke push to prevent cross-map wasted flashes and `1.4 m` face-flashes.
- **Fontessa serial audits (`seeds=101,202`, `rounds=8`, `16` rounds):**
  - `tWinPct`: **`31.3%`** (`5/16` — `plants: 12`, `explosions: 2`, `defuses: 7`, `seed 101: 6-2`, `seed 202: 5-3`) — PASS (`30–70%`)
  - `teamFlashPct`: **`0%`** (`teamKills: 0`, `postRoundKills: 0`, `smoke: 75%`, `incendiary: 100%`) — PASS (`<= 15%`)
  - `stuckEpisodes`: **`1`** (`0.1 s` total at `Market approach`) — PASS (`<= 2`)
  - `T still`: **`10.8%`** (`430/3965`, `mean wait: 25.5 s`, `stares: 4` / `0.7` per 100 engagements, `tradedPct T/CT: 19.7%/11.1%`) — PASS (`<= 16%`)
  - `stepMs p50`: **`1.15 ms`** (`liveStepMs p50: 1.62 ms`, `wallSeconds: 84 s`) — PASS (`<= 1.5 ms`)
