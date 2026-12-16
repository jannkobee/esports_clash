# Fontessa Map Upgrade, Legacy Split Removal & Tactical AI Refinements (2026-12-07)

## Owner Decisions Preserved
- **Zero hardcoding for bot behavior.** No authored bot destination lists, fixed-spot movement triggers, or situational behavior gates were added. All stepped crate perches, hiding corners, threat apertures, multi-vector corridors, and utility grades are derived from map geometry, lawful sensory intel, and continuous scoring.
- **Single unified Fontessa layout.** The unused legacy `fontessa-village-v12` replay layout fallback has been removed; `FONTESSA_MAP_RUNTIME`, `getFontessaExhibitionRuntime()`, and `getLiveMapRuntime('fontessa')` all resolve to the single current 84×104 m Fontessa runtime.

## Summary of Changes

### 1. Unified Fontessa Architecture, Cover & Interiors
- **Arcade colonnade (`fpsFontessaExpansion.ts`, `fpsFontessaMidScenery.ts`)**: Added two central limestone colonnade piers, a west cask pallet, and an east arch cheek inside A Canal Arcade to structure sightlines and break the open Mid-Bridge-to-A-Quay lane while preserving walkable movement aisles.
- **Six Venetian stepped tactical box clusters (`fpsFontessaExpansion.ts`, `fpsFontessaMidScenery.ts`)**: Added `a-tripla`, `a-firebox`, `arcade-tripla`, `mid-north-tripla`, `mid-south-tripla`, and `b-firebox` (2-high `1.72 m` cover + 1-high `0.78 m` jumpable step, `bulletPenetration: 0.36`), rendered with timber pallet skids, slatted oak panels, corner iron brackets, tarps, and stencils. All six step boxes are automatically discovered as `jumpablePerches`.
- **Enlarged Town Hall, Porta Civica & Arco del Palazzo (`fpsFontessaAHeaven.ts`, `fpsFontessaExpansion.ts`, `fpsLiveMap.ts`, `fpsFontessaMidScenery.ts`)**: Expanded `FONTESSA_TOWN_HALL_OUTER` (`minX: -31.05, maxX: -21.25, minZ: 26.4, maxZ: 37.0`) and ground-floor Council Chamber, added the CT-to-A **Porta Civica** iron gate (`face: -15.3, z: [26.89, 29.26]`) and **Arco del Palazzo** (`x: [-21.25, -18.2], face: 31.0`), sealed backside sightlines via the North Vestibule Screen (`FONTESSA_TOWN_HALL_VESTIBULE_SCREEN`), Rear Courtyard Baffle (`FONTESSA_TOWN_HALL_REAR_BAFFLE`), and 1.2 m Retake Crack Seal (`FONTESSA_RETAKE_CRACK_SEAL`), and updated `tactical.A` holds/retake entrances to walkable coordinates.
  - **Superseded (owner, 2026-12-11).** The Arco del Palazzo is removed and the Town Hall is one solid block out to `a-screen` (`FONTESSA_TOWN_HALL_OUTER.maxX` = -18.2). The house behind it (`port-customs-west`) is removed. Porta Civica is the CT route onto A: the A firebox crates moved 1.2 m south, and its nav run continues through the pocket to the courtyard grid node (-20, 24). CT spawn to A is 31.0 m (31.1 m through the arch). T routes are unchanged. Test: `fpsTownHallArchClosed20261211` 3/3. Not run: other suites, the visual-collision audit, balance.
- **Town Hall & Clock Tower interiors (`fpsFontessaAHeaven.ts`, `fpsFontessaMidScenery.ts`)**: Added physical and decorative furnishings — magistrate desk, archive shelves with ledger books, oak bench, timber beams, clerk's counter, and sconces in Town Hall; brass interlocking gears, timber gear frame, hanging bronze counterweight & chain, workbench, maintenance crate, bell-rope coil, and lantern in the Clock Tower.
- **Legacy v12 removal (`fpsLiveMap.ts`, `fpsLiveMapRegistry.ts`, `fpsOfficialLiveMatch.ts`, `fpsLiveViewer.ts`, `fpsLiveScenery.ts`, `FpsLiveBroadcast.tsx`)**: Unified Fontessa onto a single runtime and removed obsolete legacy v12 replay fallback branches.

### 2. Per-Bot Timing, Post-Kill Freeze Fix & Proactive Moving Crosshair Placement
- **Organic per-bot decision cadence (`fpsLiveSimulation.ts`)**: Replaced uniform decision intervals with `nextThinkInterval(p)` combining player tempo, combat/phase urgency compression, and deterministic seeded `±28%` jitter.
- **Post-kill unlock (`fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`)**: `damage()` immediately clears stale `target`, `tradeContext`, `contact`, `peek`, and `shotCommitUntil` on kill, shortens lingering `crouchUntil`/`retreatUntil`, clears stale `aimFocus`, refreshes `nextSense`, and schedules `nextThink` with personal reaction delay (`0.08–0.28 s`). Added a stale `tradeContext` clear guard in `decide()`.
- **Proactive moving crosshair placement (`fpsLiveSimulation.ts`)**: Upgraded moving `preAim(p, false)` to scan `livePositionDanger` exposure cones, `map.clearAngles(p, ahead)`, uncleared chokes/holds/Mid Window, and lawful belief pockets within `±1.44 rad` of `routeYaw`, with tightened moving focus refresh (`1.45 m / 0.42 s`) and vertical head-level pitch tracking while keeping moving trade-swingers unprojected.

### 3. Uncertain CT Bomb Clock & Concealed CT Saving
- **Subjective CT bomb-clock estimation (`fpsLiveActorTypes.ts`, `fpsLivePlanning.ts`, `fpsLiveSimulation.ts`)**: Replaced exact CT `bomb.remaining` omniscience with per-CT `bombClockEstimate`, audio beep cues (`hearBombTick` within `24 m`), and `ctDefuseFeasibleClock()` so solo/borderline CTs can take tense guesses, run/save when certain there is no time (e.g., `< 4 s` panic beep without kit), and still hand off immediately to a nearby kit teammate who finishes faster.
- **Concealed CT saving (`fpsLivePositionDanger.ts`, `fpsLiveSimulation.ts`)**: Added `liveConcealmentEnclosure()`, `liveHideCornerPoint()`, and `savingHide` support in `shouldLiveCrouchHold()` so saving CTs actively pick tucked cover/corners and crouch-hide out of sight rather than standing in open lanes.

### 4. 5-Factor Utility Grading (Flash/HE/Incendiary) & Throw Discipline
- **Unified 5-factor grading (`fpsUtilityPurpose.ts`, `fpsUtilityBrain.ts`, `fpsLiveImpact.ts`, `fpsLiveSimulation.ts`, `FpsLiveBroadcast.tsx`)**: Added `gradeFpsFlashOutcome`, `gradeFpsHeOutcome`, and `gradeFpsIncendiaryOutcome` (`0–100 / S–F`) inside import-free `fpsUtilityPurpose.ts`, wired live post-detonation conversion/burn windows (`utilityGrades` in `LiveSnapshot`), enabled low-grade HE/incendiary spot unlearning in `learnFpsThrowOutcome()`, calibrated `keepWeaponScore` & speculative HE/molly thresholds, and expanded live/debrief HUD panels to show unified Utility Grades for Smoke, Flash, HE, and Fire.
- **Smoke planner alignment (`fpsSmokePlanner.ts`)**: Raised staging watcher-visibility range from `45 m` to `68 m` (matching `inImmediateFight`'s `65 m` visibility check) and added a continuous opening travel penalty ramp past `35 m`.

### 5. Execute Creativity Scoring, Flooding, Scaling & Micro Tactics
- **Execute & retake creativity (`fpsSetPieceScoring.ts`)**: Added `scoreSetPieceCreativity()` and exposed `takeCreativityScore`, `retakeCreativityScore`, and `executeCreativityScore` in `summarizeSetPieceMatch().metrics`.
- **Flooding, Scaling & Micro tactics (`fpsLiveBrain.ts`, `fpsLivePlanning.ts`, `fpsLiveTiming.ts`, `fpsLiveSimulation.ts`)**: Fixed duplicate `(sector, band)` corridor discovery, removed the `tacticalScores` short-circuit in `chooseLiveApproach()`, added continuous `recentCorridors`, `floodDrive`, `scalingDrive`, multi-vector `splitReady`/breach ETA sync, proactive `ct_execute_counter_flash`, continuous flank release (`patienceScale`), and one-and-done post-kill reposition.
- **Crouch & hold stability (`fpsLiveMovement.ts`, `fpsLiveSimulation.ts`)**: Raised `LIVE_CROUCH_BASE_COOLDOWN` (`0.65 -> 0.78 s`) with a `0.12 s` physical minimum grounded crouch dwell so long hold/save crouches never cause rapid re-crouches or 1-tick bobs; filtered `selectPerchForHold` with `livePositionDanger` and pre-plant off-centre clearance.

## Baseline vs. Final Verification

| Check | Pre-Change Baseline | Final Post-Change |
| --- | --- | --- |
| 8 baseline focused suites (+1 new upgrade suite = 9 suites) | 68/69 passed (1 pre-existing failure in `discoverSiteCorridors`) | **75/75 passed** (0 failures; `discoverSiteCorridors` fixed + 6/6 new upgrade tests passing) |
| `fpsOfficialLiveMatch.test.mjs` (incl. full 30-round MR15 live 3D match) | — | **6/6 passed** |
| `fpsLiveHoldCornerAndCrouch`, `fpsLiveLineupDecisions`, `fpsLiveExecuteOpportunity`, `fpsLiveFlankOpportunity` | — | **All passed** |
| `fpsLiveBrain.test.mjs` kit-defuser handoff guard | — | **Passed** |
| In-place break tests (`fpsFontessaAndTacticsUpgrade20261207.test.mjs` Tests 1–6) | — | **6/6 failed on deliberate breaks and passed after revert** |
| `npx tsc -b` & `build-worker-engine.mjs` & `node --check dist-worker/fps-engine.mjs` | — | **Passed (0 errors)** |
| Root `npm run build` (`vite build`) | — | **Passed (5,511 modules)** |
| `sync-fps-player-architecture.mjs --check` & `validate-design.js` | — | **Passed** |
| `diagnose-visual-collision.mjs` (new architecture & interiors) | — | **0 phantom/shoot-through hits on new masonry/interiors** |

## Flash awareness and duel movement (2026-12-07)

- Teammates receive advance turn-away and swing windows only when the forecast pop is within the actual 3D flash radius and visible. The live-flight sight check still lets players react if the real grenade deviates into view.
- Execute flash staging counts only currently selectable throwers within range and releases the execute after a failed current attempt instead of waiting out the 2.5-second flash window.
- Supported trade duels no longer force a stationary brake after the initial overlap sidestep. Learned `hold` is a modest score penalty rather than an absolute stop; first-shot settling can still outweigh movement when its score is stronger.
- **Seeded Fontessa diagnostic** (`seeds=101,202`, 4 rounds each; not a test):

  | Metric | Before | After |
  | --- | ---: | ---: |
  | T / CT blocked-move samples | 9.0% / 8.1% | 8.0% / 6.3% |
  | Long whiff duels | 8 | 3 |
  | Stuck episodes | 0 | 0 |
  | Flash achieved / enemies blinded per flash | 61.1% / 0.78 | 50.0% / 0.61 |
  | Team flash / no-effect flash | 0% / 38.9% | 0% / 50.0% |

  This small sample does not show better flash efficacy; it does show fewer long whiff duels and slightly fewer blocked-move samples. No team flashes occurred in either run. Tests were skipped at the owner's request. `npm run build`, the worker bundle build, and `node --check dist-worker/fps-engine.mjs` passed.

## Utility sharing priorities and B-market entrance (2026-12-08)

- **Baseline:** `fpsLiveUtilityDecisions.test.mjs` was 10/15 before the sharing-priority regression tests; after the change it is 12/17 with the same five unrelated failures. The base B facade's old hardcoded door point (`x=18.1`) was 1.1 m off the facade centre (`x=17`). After centering the render, the runtime still blocked a straight movement and trace through the exhibition doorway because `b-screen` remained one solid collision box.
- Utility handoffs now score donor/recipient need, execute pressure, site distance, role and teammate traffic, and can be interrupted when urgency changes. The two focused tests pass; the full utility decision file retains its five baseline failures.
- `b-screen` render and collision now share `FONTESSA_MARKET_HOUSE_DOOR`. The aperture is passable and trace-clear in both directions; the adjacent wall stays blocked. The focused graphics regression passes (1/1), and fails when the collision aperture is deliberately removed.
- **Correction:** the earlier arch adjustment targeted a legacy Mercato gate that is not shown in the owner's Exhibition screen. The actual feature is `oven-lane-market-portal`. Its previous bounds were x=29.06–29.42 and z=12.56–14.62, leaving it separated from the B loggia column at x=30.4, z=14.9. The Exhibition portal now ends at the column's west/south faces (x=30.22, z=14.72); its visible arch, jambs, door leaf hinge and collision fill share `FONTESSA_OVEN_LANE_PORTAL`. A focused geometry regression checks rendered and collision bounds against the column.
- The targeted geometry test passes and failed as intended after a deliberate 10 cm portal offset. `npm run build` passes (`tsc -b`, 5,509 Vite modules). The long game suite was skipped at the owner's request.

## Approach context, Phase 1 (2026-12-08)

- Replaced `LiveActor.objectiveUrgent` with optional `LiveApproachContext` (`expectedThreat`, `timePressure`, `uncheckedUncertainty`), reset it in `startRound()`, and compute it in `decide()` from route-local lawful intel, choke proximity, influence uncertainty, side-phase urgency and bomb-recovery pressure.
- Corner clearing now follows expected threat and route uncertainty, while movement readiness and combat-cover scoring use continuous context values. Test fixtures now express approach pressure through the new context.
- **Pre-change baseline:** `npx tsc -b` passed; focused opportunity/side-priority tests were 42/43 (the pinned knife-choice case failed); realism scorecard Fontessa was 71.2/100 (8-pillar 80.3); polish audit on seeds 101/202, eight rounds each: T wins 43.8%, plants 10/16, stuck episodes 0, step p50 2.31 ms / p99 40.55 ms.
- **Phase 1 gate:** `npx tsc -b` passed; focused opportunity/side-priority tests are 43/43. The movement test now checks continuous score direction and the high-threat rifle-readiness invariant instead of a pinned knife decision.
