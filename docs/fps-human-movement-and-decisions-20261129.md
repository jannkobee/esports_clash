# FPS Human-Like Movement & Emergent Decision-Making Upgrade (2026-11-29)

## Summary of Changes

Upgraded bot movement profiles, peek/clear footwork, trade execution, saving discipline, and tactical call scoring across `EsportsClash.Web/src/fps/` to reduce scripted/robotic rails and improve CS-like coordination and responsiveness.

### 1. Movement & Peek Footwork (`fpsLiveMovement.ts`, `fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`)
- **`livePeekMovementProfile` (`fpsLiveMovement.ts`)**: Computes dynamic `approachSpeed`, `peekSpeed`, `cornerHoldPause`, and `pullbackSpeed` scaled by peek style (`jiggle`, `shoulder`, `wide`, `ferrari`) and operative skills/tendencies (`movementControl`, `discipline`, `counterStrafeDiscipline`, `patience`).
- **`pickClearSidestepDirection` (`fpsLiveMovement.ts`)**: Picks lateral wall-aware clearance when sidestepping past a teammate so bots clear around obstacles without separation forces or body-block pinning.
- **`liveCornerTurnSpeed` (`fpsLiveMovement.ts`)**: Adds smooth corner-rounding turn-rate modulation during corridor/navigation turns alongside corner-lip pre-aim (`preAim`).
- **Dynamic angle clearing (`fpsLiveSimulation.ts`)**: Replaced hardcoded Fontessa `Car`/`Sandbags`/`Dark` angle-clear string literals with `this.map.clearAngles(p, lookAhead)` gated on an active path and `p.cleared.size < 14`.
- **Wall-aware dual-peek & statue-spray breaker (`fpsLiveSimulation.ts`)**: Added `blockedByAlly` sidestep resolution using `pickClearSidestepDirection`, fixed disengage `keepAim` escape stalls, and added a 4+-whiff or low-HP spray break to force human micro-repositioning instead of turret sprays.

### 2. Emergent Tactics, Trading, Clutches & Saving (`fpsLiveSimulation.ts`, `fpsLivePlanning.ts`, `fpsLiveOpportunities.ts`, `fpsLiveExecuteOpportunity.ts`)
- **Spawn-timed opening peeks (`fpsLiveSimulation.ts`)**: Allows the closest non-carrier, non-smoke-lineup CT/T with high `aggressiveAWP` or `earlyAggression` to take an opening mid control peek in the first `7.5 s` while `bomb.status === 'carried'` and no ally is planting.
- **Contact double-swing & bait-and-switch crossfire (`fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`)**: Added optional `LiveActor.baitSwitch` (`{ partnerId, point, until, role }`). When a player under fire (`hp < 62`) pulls behind cover, an unengaged nearby healthy teammate (`< 13 m`) immediately receives a `baitSwitch` swing assignment onto the threat vector; unengaged teammates within `< 12 m` (T) / `< 9.5 m` (CT) of an actively firing ally execute a direct commit swing without creating a reverse-out `p.peek`.
- **1vX clutch sightline isolation (`fpsLivePlanning.ts`, `fpsLiveSimulation.ts`)**: Added `selectClutchIsolationPoint` to score cover/hold candidates that expose the clutcher to at most one known threat (`<= 1` sightline) while staying near the objective.
- **Active saving & bomb-escape cleanup (`fpsLiveSimulation.ts`)**: Saving players keep an active watch lane toward likely hunters instead of freezing against a wall, and clear `p.bombEscape` stare loops during `save` states.
- **Faster site conversion & execute triggers (`fpsLiveOpportunities.ts`, `fpsLiveExecuteOpportunity.ts`)**: Added a bounded `readyConvert` bonus when the carrier is supported near site with time left, lowered stale `continue` stickiness (`2.8` vs `3.5` after `5 s`), and allowed `partial`/`fast` executes to launch immediately when utility is exhausted or cover is staged (`utilityAge >= 2.2 && coverCount > 0`).
- **Pre-existing bug fixes**:
  - `fpsVisualCollisionAudit.ts`: wrapped `visualMeshFilter` default as `(mesh: AbstractMesh) => isHardVisual(mesh.name)` so `tsc -b` compiles cleanly.
  - `components/FpsLiveBroadcast.tsx`: restored the `defuseSoundAlert` badge (`🔊 DEFUSE SOUND ALERT`) in `BroadcastScoreboard` and the dashed acoustic `<circle>` around the planted C4 on the radar.

---

## Verification

### Build & Tests
- **Worker bundle**: `cd EsportsClash.Web && node scripts/build-worker-engine.mjs && node --check dist-worker/fps-engine.mjs` — **Pass** (`0` errors).
- **Production build**: Repo-root `npm run build` (`tsc -b && vite build`) — **Pass** (`0` errors).
- **Targeted FPS test suite** (`117` tests across 14 files including new `src/fpsHumanMovementAndDecisions20261129.test.mjs`, `fpsLivePlanting.test.mjs`, `fpsLiveDecisionPolish.test.mjs`, `fpsAudibleReloadAndNinjaDefuse20261122.test.mjs`, `fpsMovementInteractionsAndAntiHesitation20261122.test.mjs`, `fpsModelMovement20261122.test.mjs`, `fpsHumanAiDecisions20261122.test.mjs`, `fpsGunplayUpgrade20261122.test.mjs`, `fpsLiveOpportunityScenarios.test.mjs`, `fpsLiveOpportunityDefense.test.mjs`, `fpsLiveOpportunityIntegration.test.mjs`, `fpsLiveExecuteOpportunity.test.mjs`, `fpsLiveTrafficLearning.test.mjs`, `fpsRotationHesitation20261117.test.mjs`): **117/117 Pass (`0` fail)**.
- **Full `npm run check:game`** (ran prior to the final two `fpsLiveSimulation.ts` line-3389 / line-5521 guards): `sync-fps-player-architecture --check` and `validate-design.js` passed; full suite ran `775` tests (`766` pass, `9` fail: the 2 simulation regressions fixed immediately afterward in `fpsLivePlanting.test.mjs:116` and `fpsLiveDecisionPolish.test.mjs:34`, plus 7 pre-existing unrelated failures in `fpsLiveBrain.test.mjs:176`, `fpsLiveIntel.test.mjs:140`, `fpsLiveTactics.test.mjs:432/536`, `fpsRiggedOperativeModels20261122.test.mjs:212`, `fpsRoleInteraction20261117.test.mjs:103`, and `fpsSpillwayVisualAi.test.mjs:33`).

### Serial Polish & Loitering Audits (16 rounds/map, seeds `101,202`, 8 rounds/seed)

| Metric | Fontessa Before | Fontessa After | Spillway Before | Spillway After |
|---|---:|---:|---:|---:|
| T Win % | 56.3% | 43.8% | 50.0% | 37.5% |
| Avg Live Round (s) | 58.15 | 67.794 | 62.758 | 61.246 |
| Traded Deaths (T / CT) | 9.4% / 8.6% | **15.9% / 13.7%** | 14.8% / 11.1% | 3.4% / 7.8% |
| Stuck Episodes | 1 | **0** | 0 | **0** |
| `Trading\|save` Stares | >0 | **0** | 26 | **0** |
| Long Whiff Duels | 15 | **8** | 26 | **23** |
| Time to 1st Damage (mean) | 579 ms | **494 ms** | 627 ms | **611 ms** |
| Rifle Hit % | 41.8% | **45.6%** | 39.1% | 38.9% |
| T Still Samples (`opp` trace) | 16.2% | 17.2% (`903/5239`) | 16.2% | **12.0%** (`549/4580`) |
| Mean Site Wait (`opp` trace) | 22.5 s | 22.9 s | 17.5 s | **15.8 s** |
| Step CPU `p50` | 0.74 ms | 1.34 ms | 0.69–1.01 ms | 1.15 ms |

---

## Rules & Invariants to Preserve
- Keep `openingDefenseAssignment` allowing `CT_ANCHOR_B` (`this.defensePlay.anchorGallery`) without requiring `diagnostics.staticRoles`, while bounding dynamic opening holds to `8 s`.
- Keep spawn-timed opening peeks strictly gated on `this.bomb.status === 'carried'` and `!allies.some(a => a.bomb && a.channel > 0)` so allies cover active plants and dropped-bomb recoveries.
- Do not replace `p.peek` bounce-backs inside contact double-swings; swingers commit to `goal` directly via `sightline` or `findPeek` / `safePoint`.
- Keep `fpsLiveMovement` physical blocking and `learnedContactMotion` untouched (no artificial separation forces).
