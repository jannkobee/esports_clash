# Implementation Roadmap (Dependency-Aware, P0–P4)

**Baseline:** `HEAD` `563ff463` + staged workspace on `main` | **Active Map Scope:** Fontessa only  
**Governing Policy:** Hybrid Emergent Intelligence (`AGENTS.md`, `docs/fps-cooperative-planning-contract.md`, `docs/fps-simulation-core-contract.md`) — program physical/coordination fundamentals, keep tactical decisions dynamic over lawful info, zero scripted round sequences or outcome manipulation.

---

## Dependency Graph

```mermaid
flowchart TD
    P01["RM-P0-1: Decide Spatial Arbitration & Single tacticalChoice Writer"] --> P03["RM-P0-3: Complete Coop Task Lifecycle & Retake/Split Sync"]
    P01 --> P11["RM-P1-1: T-Fake/Probe Movement & Molotov Cancel"]
    P01 --> P22["RM-P2-2: Trigger Discipline, Reload/Fallback Cover & CT Util Layering"]
    P02["RM-P0-2: Restore Gumbel Episode Sampling & Spawn Variation"] --> P12["RM-P1-2: CT Eco-Stacking & Un-gate 5v3/4v2 Discipline"]
    P02 --> P21["RM-P2-1: Connect Adaptation Habits, Halftime Reset & Belief Merge"]
    P04["RM-P0-4: Close Remaining Combat Info-Isolation Leaks"] --> P14["RM-P1-4: Gunplay Uncertainty & Intentional Wallbangs"]
    P13["RM-P1-3: Un-homogenize Mental Channels, Setback & Tendencies"] --> P41["RM-P4-1: Multi-Match Balance & Pro-Demo Calibration"]
    P03 --> P23["RM-P2-3: Trajectory Smoothness, Gun Speeds & Wake Throttling"]
    P15["RM-P1-5: Fontessa Verticality Physics, Perches & Recovery"] --> P31["RM-P3-1: Two-Player Physical Teammate Boosting"]
    P11 --> P41
    P12 --> P41
    P14 --> P32["RM-P3-2: Edge-Case Combat/Util Depth"]
    P21 --> P41
    P22 --> P32
    P23 --> P41
    P31 --> P41
    P32 --> P41
    P33["RM-P3-3: Configurable CS2 MR12 & Economy Parity"] --> P41
```

---

## P0 — Critical Architectural Blockers

### `RM-P0-1`: Consolidate `decide()` Spatial Goal Arbitration & Eliminate `tacticalChoice` Overwrite Collisions
- **Problem:** Attackers replace committed approaches **24.6×** more often than arriving (`344` replaced vs. `14` arrived in 8 rounds), generating `30.75` goal reversals/round and `27/32` abandoned T executes, while `p.decision` softmax is overridden downstream.
- **Root cause:** `decide()` (`fpsLiveSimulation.ts:8890–10670`) runs 15+ sequential `if` blocks overwriting `goal` and colliding with `executeGoal()` (`:3064`, `:3349`), which overwrites `p.tacticalChoice` (`phase: 'approach'` -> `'regroup'|'breach'`). `evaluateCallResponse()` (`:3076–3104`) leaves `'delay_or_report'` and `'follow_adjusted'` as no-ops.
- **Source-code evidence:** `fpsLiveSimulation.ts:3064–3159, 3349, 8890–10670`.
- **Affected systems:** `fpsLiveSimulation.ts`, `fpsLiveBrain.ts`, `fpsLiveCooperativePlan.ts`.
- **Proposed architectural improvement:** Separate `decide()` into (1) candidate/intention arbitration where `executeGoal`, `chooseLiveApproach`, `chooseDefensePosition`, and micro overrides (`retreat`, `tradeSwing`, `scavenge`, `reposition`) emit scored spatial candidates or explicit interruption states with `commitmentEnd` reasons rather than blindly overwriting `goal` late in the waterfall; (2) let `executeGoal()` respect `approach` vs `execute` phases without double-writing `tacticalChoice`; (3) complete `evaluateCallResponse()` `'delay_or_report'` (return nearest cover point + report) and `'follow_adjusted'` (score offset spacing); and (4) update coop plan task status whenever a responder legally aborts for a local micro override.
- **Existing functionality to preserve:** `endTacticalChoice()`, `tacticalChoice` anchor invalidation, `stepDuelMovement`, and dead-IGL calling (`spectating: true`).
- **Dependencies:** None (root P0 prerequisite).
- **Regression risks:** Over-retention delaying urgent trade swings or C4 escapes; guard with explicit `duelCommitted` / `bombEscape` / fire-escape preempts.
- **Acceptance criteria:** `T approach: replaced / arrived` ratio drops sharply across multi-seed Fontessa runs without suppressing valid trade swings; `'delay_or_report'` moves the responder to cover rather than `selected.point`; zero unrecorded `commitmentEnd` drops.
- **Validation approach:** `probe-decision-lifecycle.mjs --goal-attribution --commit-ends --coop-plan --check-determinism`, `fpsCoopExecutionRepair20261213.test.mjs`, and `FX-03` / `FX-10`.

### `RM-P0-2`: Restore Calibrated Stochasticity & Break Argmax Collapse
- **Problem:** Opening routes, CT holds, IGL calls, and spawn positions are overly predictable (`11/50` unique T opening slot-approaches and `15/50` CT opening slot-holds across 10 RNG seeds; identical spawn coords/delays every round; `ak47`/`mp9`/`glock` selecting identical `17.11 m` hold on A).
- **Root cause:** `chooseLiveApproach()` early-returns `selectLivePosition(...)` deterministic argmax whenever `tacticalScores` is provided (`fpsLiveBrain.ts:133–161`), bypassing `selectFpsEpisodeOption` (`:248–253`); `chooseDefensePosition()` (`fpsLiveSimulation.ts:6117–6122`), `selectSmartDefenseHold()` (`fpsSpatialAwareness.ts:243–342`), and `evaluateLiveTacticalOpportunities()` (`fpsLiveOpportunities.ts:377–388`) are deterministic argmax; `startRound()` fixes spawns and `freezeDelay` by `slot` (`fpsLiveSimulation.ts:1156–1167`).
- **Source-code evidence:** `fpsLiveBrain.ts:133–161, 248–253`; `fpsLiveSimulation.ts:1156–1167, 6117–6122`; `fpsSpatialAwareness.ts:243–342`; `fpsLiveOpportunities.ts:377–388`.
- **Affected systems:** `fpsLiveBrain.ts`, `fpsSpatialAwareness.ts`, `fpsLiveOpportunities.ts`, `fpsLiveSimulation.ts`.
- **Proposed architectural improvement:** Route the `tacticalScores` branch in `chooseLiveApproach()` through `selectFpsEpisodeOption` (`context.episodeSeed`, `fpsDecisionTemperature`); add episode-gated Gumbel variation to `chooseDefensePosition()` / `selectSmartDefenseHold()` (using `actor.approachEpisode` or a dedicated defense episode seed, preserving `quietHoldKeep` once chosen) and `evaluateLiveTacticalOpportunities()`; permute spawn slots per round from `worldRandom` (preserving spawn bounds and `safePoint`).
- **Existing functionality to preserve:** Episode stability on unchanged evidence (`0` `decisionRandom` draws on quiet ticks), `quietHoldKeep`, and replay/official determinism for a given seed.
- **Dependencies:** `RM-P0-1` (so stochastic approach choices aren't immediately wiped).
- **Regression risks:** Bad defense holds chosen too often if softmax temperature is too high; tune temperature carefully over plausible top candidates (`scored[0].score - spread`).
- **Acceptance criteria:** Multi-seed runs (`10` seeds, identical roster) show substantially higher opening approach/hold entropy; `equipmentSweep` shows directional hold-distance separation (`ak47 > mp9` across seeds); `spawnCheck` shows varied round-to-round spawn positions while preserving determinism on repeated identical seeds.
- **Validation approach:** `MS-01`, `CF-04`, `CF-07`, and `probe-decision-lifecycle.mjs --check-determinism`.

### `RM-P0-3`: Complete Cooperative Plan Execution Lifecycle, Split Sync & Retake Cohesion
- **Problem:** In 12 Fontessa rounds, `ctRetakeTrickleRatePct` is **`75.0%`**, `retakeCoordinationPct` is **`0.0%`**, `executeUtilityPct` is **`11.1%`**, and `flashToEntryMs` is **`2,966.7 ms`**. In `retake2v3`, CTs won **`0/4`** and defused **`0/4`**.
- **Root cause:** `updateExecute()` (`fpsLiveSimulation.ts:2528–2529`) and `updateRetake()` (`:2886–2887`) skip all coop tasks without `utilityKind`, leaving `flank_pinch`, `trade_support`, `retake_corridor`, `defuse_stick`, and `defuse_cover` stuck at `accepted`; `midSplitId` relies on a 1-way timer (`:2500`); `instantiateCoopPlanState` (`:6669`) assigns uniform `readyAt`, and `reviseTeamPlan()` (`:177–195`) omits comms delay (`stale_revision` bypassed by `:8910`).
- **Source-code evidence:** `fpsLiveSimulation.ts:177–195, 2470–2529, 2886–2904, 6669, 8910–8911`; `fpsLiveCooperativePlan.ts:1020–1057, 1186–1499`.
- **Affected systems:** `fpsLiveSimulation.ts`, `fpsLiveCooperativePlan.ts`, `fpsLiveBlackboard.ts`.
- **Proposed architectural improvement:** Transition non-utility coop tasks (`flank_pinch`, `trade_support`, `retake_corridor`, `defuse_stick`, `defuse_cover`) through `in_progress -> completed | failed` from physical arrival/coverage/channel events; replace `midSplitId` 1-way timer with bidirectional split-group readiness (`areTaskDependenciesSatisfied` + `waitForCoopSupport`); model per-listener `heardAt` delays (including combat distraction and lurker distance) plus `reviseTeamPlan` delivery lag; enforce `updateRetake` arrival hold until staged utility pops (`flashToEntryMs` / breach sync).
- **Existing functionality to preserve:** `LiveInformationOrder` sole writer, `resolveRetakeClockSlack`, `readyAt` pre-comms commitment protection, and `repairTeamPlan()`.
- **Dependencies:** `RM-P0-1`.
- **Regression risks:** Excessive waiting causing round-clock or bomb-fuse timeouts; keep existing `waitCapSec` and `stagingSlack` continuous bounds.
- **Acceptance criteria:** `ctRetakeTrickleRatePct` drops significantly (`< 30%` toward `0–22%`), `retakeCoordinationPct` > `0%`, `flashToEntryMs` narrows toward `< 1,200 ms`, split-group executes synchronize entry arrival across seeds, and `stale_revision` rejections exercise cleanly in unit tests.
- **Validation approach:** `FX-02`, `FX-10`, `score-cs2-realism.mjs`, and `fpsCoopExecutionRepair20261213.test.mjs`.

### `RM-P0-4`: Close Remaining Combat Information-Isolation Leaks
- **Problem:** Even after the 2026-12-14 `heldInput` + `killCues` gunplay update, dead targets' true state leaks on the kill tick, allowing instant reaction on unseen kills and HP-based target prioritization.
- **Root cause:** `damage()` (`fpsLiveSimulation.ts:14519, 14626, 14784–14834`) immediately clears `actor.target`, `peek`, `crouch`, `aimFocus`, `intel`, and updates `confirmedDeaths` & unseen-death `tradeRefPoint` before `killCue` recognition; `perceive()` (`:8526`) scores true `(t.hp < 40 ? 0.2 : 0)`; `damage()` (`:14182`) checks `victim.hp <= 0` for `followUpKills` before decrementing HP (`:14249`).
- **Source-code evidence:** `fpsLiveSimulation.ts:4428, 8524–8526, 14182, 14519, 14626, 14784–14834`.
- **Affected systems:** `fpsLiveSimulation.ts`, `fpsLiveSimulationCore.ts`.
- **Proposed architectural improvement:** Keep physical hitbox/death resolution immediate, **but** defer private target/aimFocus/peek/crouch/intel cleanup for the killer and teammates until `recognizeKills()` processes a lawful cue (falling body in FOV, distinctive headshot sound, attended killfeed, or delivered teammate call); replace `t.hp < 40` in `perceive()` with lawful `observedDamage` estimate; use victim's last observed contact (`calledPos ?? victim`) instead of hidden killer `p` in `tradeRefPoint` for unseen deaths; move `followUpKills++` after HP decrement.
- **Existing functionality to preserve:** Immediate physical death (dead actors cannot shoot or block bullets), public killfeed/alive counts, and zero post-kill motor freezes.
- **Dependencies:** None.
- **Regression risks:** Bots shooting slightly longer at an empty spot when smoke/wall occludes death—intended realistic behavior; ensure round-end/empty-mag cleanup still halts immediately.
- **Acceptance criteria:** Matched-observation isolation tests (`hidden target HP = 1` vs `100`) produce identical AI decisions/target/crouch/peek state until a lawful cue arrives; `followUpKills` increments on lethal flash-assisted kills.
- **Validation approach:** `fpsLiveGunplay.test.mjs` information-isolation suite + `FX-08`.

---

## P1 — High-Impact Behavioral Deficiencies

### `RM-P1-1`: Connect T-Side Fake & Probe Movement Consumers + Molotov Execute Cancellation
- **Problem:** T-side `fake` calls produced `0` occurrences in 10 autonomous rounds and `fake` responders never navigate to `fakeSite`; molotovs blocking A entry caused `0/6` execute cancellations when the caller lacked direct LOS.
- **Root cause:** Attacker `decide()` (`fpsLiveSimulation.ts:9332–9789`) has zero consumer for `order.mode === 'probe'`, `order.point`, or `fakeSite`; `s.delayed` (`:6799–6800`) checks `this.observablePoint(p, f)` for caller only and adds `0` penalty to `execute`/`split` (`fpsLiveOpportunities.ts:218–226`).
- **Source-code evidence:** `fpsLiveSimulation.ts:6799–6800, 7090–7111, 8006–8038, 9332–9789`; `fpsLiveOpportunities.ts:218–257`.
- **Affected systems:** `fpsLiveSimulation.ts`, `fpsLiveOpportunities.ts`.
- **Proposed architectural improvement:** Route T `responders` during `order.mode === 'probe'` (`fake:<site>` and `probe:<site>`) toward `order.point` (using `routeGoalPath` + `useInformationUtility` `fake_*` throws + decoy shots), while keeping non-responders staging near `this.site`; compute `s.delayed` using any teammate's lawful observation (`fires` observed by allies / `utilitySignals`) and feed a continuous delay penalty into `execute`/`split` so molotov + lost entry triggers `abandonTeamPlan` + mid-round restructuring.
- **Existing functionality to preserve:** CT `responderPool` anchor discipline and `rotationHesitation`.
- **Dependencies:** `RM-P0-1`.
- **Regression risks:** Over-faking or excessive execute aborts on minor fire; keep continuous EV comparison against `fakeUtilityCost`, `clock`, and `fakeResponsiveness`.
- **Acceptance criteria:** In `FX-07`, `fake:<offSite>` responders physically close walkable distance toward `order.point` and deploy fake utility; in `FX-03`, entry-choke molotov seen by entry/ally raises `executeCancelledOrRotated` rate across seeds.
- **Validation approach:** `FX-07` (`t_fake_execute`), `FX-03` (`failed_entry_molotov`).

### `RM-P1-2`: Implement CT Own-Economy Stacking & Restore CT 5v3/4v2 Discipline Guard
- **Problem:** CTs never eco-stack based on their own low buy (`lowBuyDef`: `12/12` CT eco rounds ignored CT cash), and CTs can monotonically hunt with `probe` in 5v3/4v2 (`fpsLiveOpportunities.ts:319–320`).
- **Root cause:** `startRound()` chooses `defenseSetup` at `:1137` *before* `buyLiveTeam()` at `:1221`; `liveDefenseWeights()` (`fpsLiveTactics.ts:202–233`) reads only opponent economy and deterministically bans repeating prior setup (`:208`); `evaluateLiveTacticalOpportunities` (`fpsLiveOpportunities.ts:319–320`) put `!(advantage >= 2 && enemies >= 2)` only in the `!ctx.forecast` branch.
- **Source-code evidence:** `fpsLiveSimulation.ts:1128–1139, 1221–1223`; `fpsLiveTactics.ts:202–233`; `fpsLiveOpportunities.ts:319–320`.
- **Affected systems:** `fpsLiveSimulation.ts`, `fpsLiveTactics.ts`, `fpsLiveOpportunities.ts`.
- **Proposed architectural improvement:** Run `buyLiveTeam()` (or compute expected CT buy mode) before `chooseLiveDefenseSetup()`, pass CT `ownBuyMode` into `liveDefenseWeights()` to raise `stack_a`/`stack_b`/`retake_setup` probability on `eco`/`force` rounds (conditioned by `riskCalling`, `confirmedPlants`, `recentFirstBloods`), replace the hard `setup !== previous` filter with a continuous predictability penalty, and apply `!(advantage >= 2 && enemies >= 2)` (or continuous multi-enemy caution) inside the active `ctx.forecast` `probe` branch.
- **Existing functionality to preserve:** Dynamic CT holds (no forced static anchors) and scored setup weights.
- **Dependencies:** `RM-P0-2`.
- **Regression risks:** Excessive predictable eco stacking if weight is too strong; keep stochastic softmax over setups.
- **Acceptance criteria:** In `FX-06`, CT `eco` rounds select `stack_a`/`stack_b`/`retake_setup` significantly more often than CT `full` rounds across 30 seeds; in `FX-11`, CT 5v3 `probe` hunting respects multi-enemy caution.
- **Validation approach:** `FX-06` (`low_buy_defense`), `FX-11` (`man_advantage_5v3`).

### `RM-P1-3`: Fix Psychological, Mental-Channel & Tendency Homogenization
- **Problem:** `ICE_COLD` vs `VOLATILE` players share identical `composure = 0.5`; `setback` decays to `0.0` during every freeze phase (`round2StartSetback = 0`); `winStreak` is hardcoded to `0`; 5 tendency keys return constant `0.5`; `team.chemistry` never evolves in live matches.
- **Root cause:** `fpsSkillProfile.ts:35,42` returns `undefined -> 0.5` for `composure`, `resilience`, `concentration`, `stamina`, `adaptability`; `tickFpsMentalState` ticks during `post` + `freeze` (`:4136`); `:8969` hardcodes `winStreak: 0`; typo'd keys `'lurkTiming'`, `'tempoControl'`, `'tradeSupport'`, `'retakeCommitment'`, `'aggression'` bypass catalog; `fpsPersonality.ts` is unused in live sim.
- **Source-code evidence:** `fpsSkillProfile.ts:35, 42`; `fpsLiveSimulation.ts:873–884, 1822, 4136, 4174, 7301, 8968–8970, 9296, 9503, 9907, 9964, 12251`; `fpsDetailedExecution.ts:27–35`; `fpsPersonality.ts`.
- **Affected systems:** `fpsSkillProfile.ts`, `fpsLiveSimulation.ts`, `fpsDetailedExecution.ts`, `fpsPlayerTendencies.ts`, `fpsIdentity.ts`.
- **Proposed architectural improvement:** Without adding any 7th attribute (preserving the 6-attribute contract!), derive `composure`, `resilience`, `concentration`, `stamina`, and `adaptability` cleanly from existing 4D personality (`temperament`, `decisionStyle`, `playstyle`, `mindset`) + DNA + relevant core attributes (`positioning`, `shotcalling`); pause or severely damp `setback` decay during `freeze`/`post` (or persist inter-round psychological momentum separately) so `callerMental` receives real cross-round `setback`; track real `winStreak` & pass `earlyDeath`/`economicTrouble`/`planCompromised` triggers; fix the 5 invalid tendency keys to their catalog equivalents (`lurkFlank`, `fastTempo`/`tempoSwitching`, `tradePriority`, `retakePreference`, `earlyAggression`); wire `developFpsChemistry` / `developFpsFamiliarity` at round boundaries.
- **Existing functionality to preserve:** Exact 6-attribute schema, decision-only tendencies (no direct spread/damage buffs from personality), and frozen official learning.
- **Dependencies:** None (feeds `RM-P4-1`).
- **Regression risks:** `fpsSkillProfile` schema validation or PHP parity tests; check `sync-fps-player-architecture.mjs --check`.
- **Acceptance criteria:** `ICE_COLD` vs `VOLATILE` bots exhibit distinct `composure` (`!= 0.5`) and diverging action distributions under pressure/loss streaks; `round2StartSetback > 0` after R1 losses; zero invalid `tVal()` keys repo-wide.
- **Validation approach:** `CF-01` (`temperament`), `sync-fps-player-architecture.mjs --check`, `fpsIdentity` tests.

### `RM-P1-4`: Unlock Mechanical Gunplay Uncertainty, Reaction Variance & Intentional Wallbangs
- **Problem:** Headshot share is `60.0%` and whiff rate is `0.31%` in Fontessa 12-round scorecard; profiled bots have zero per-duel reaction jitter (`reactionVariation = 1`); precision guns cannot shoot unsettled `> 8 m`; intentional LKP wallbangs are blocked (`wallbangGate: false`).
- **Root cause:** `fpsLiveSimulation.ts:8614` skips `reactionVariation` when `p.profile` exists; `liveAccurateShotReady` (`fpsLiveMovement.ts:743–750`, called `:5307`) hard-gates unsettled shots `> 8 m`; `:13844` applies `input` jitter only to `yaw` (never `pitch`); `:10891` gates `tryInformationFire` with `if (!smoke && !peeking)`; `:13969–13973` skips multi-wall attenuation and caliber scaling; `:4400` uses binary `0.2 s` flash cutoff.
- **Source-code evidence:** `fpsLiveSimulation.ts:4400, 5307, 8614, 10891, 13844, 13969–13973`; `fpsLiveMovement.ts:743–750`.
- **Affected systems:** `fpsLiveSimulation.ts`, `fpsLiveMovement.ts`, `fpsLiveGunplay.ts`, `fpsLiveWeapons.ts`.
- **Proposed architectural improvement:** Restore per-duel `reactionVariation` (`executionRandom`) for profiled bots and audit stacked `0.50x * 0.62x` hold discount; replace the hard `> 8 m` `liveAccurateShotReady` trigger lock with a continuous shot-EV vs settle-wait check (allowing impatient/panicked/lower-precision bots to occasionally fire slightly before full stop and suffer real `shotSpread` movement inaccuracy); add vertical (`pitch`) component to trigger `input` jitter; allow `tryInformationFire` to shoot fresh LKPs through `bulletPenetration > 0` surfaces without requiring smoke; implement compound multi-wall attenuation + weapon caliber penetration tiers; add smooth partial-blindness aim/vision scaling between `0 < blinded < 0.8`.
- **Existing functionality to preserve:** Real physical `shotSpread` curves, manual crosshair movement (`stepLiveManualAim`), active spray anchor, and passive crosshair hit behavior.
- **Dependencies:** `RM-P0-4`.
- **Regression risks:** Over-nerfing rifles or making bots spray wildly while full-running; keep `liveAccurateShotReady` weighting strong for high-precision/calm players.
- **Acceptance criteria:** `wallbangGate` fires through penetrable wooden cover on fresh LKP; `whiffRatePct` and rifle string distributions reflect natural moving/impatient misses without artificial miss injection; partial-blindness duels scale monotonically with `blinded`.
- **Validation approach:** `FX-12b` (`wallbang_gate`), `FX-08`, `fpsLiveGunplay.test.mjs`, `score-cs2-realism.mjs`.

### `RM-P1-5`: Fix Fontessa Verticality Physics, Broken Perches & `perchGoal` Recovery
- **Problem:** Fontessa verticality is severely restricted (`0` climbable patches, `1` shortcut, `4/7` failed perch jumps in 10 rounds, `2/9` broken perch `approaches[0]`, `mid-window-furniture-desk` `5.93 m` eye bug, unclimbable `1.72 m` stepped crates).
- **Root cause:** `actorSolids`/`supportHeight` (`fpsLiveMap.ts:216, 228`) compare `wall.height` to terrain ground `0` rather than current standing elevation (`jumpY`); `fpsLiveSimulation.ts:9214, 9825` double-add `groundHeight + perch.height`; `:10745, 10775` read only `perch.approach` (`approaches[0]`) without checking finite path; `:12789` resets `stuckFor = 0` in `perchGoal` with zero timeout/retry cap; zero Fontessa `groundPatches` carry `climbable: true`.
- **Source-code evidence:** `fpsLiveMap.ts:66–129, 216–232, 944–977, 1604–1610`; `fpsLiveSimulation.ts:9214, 9825, 10745, 10775, 12756–12792`.
- **Affected systems:** `fpsLiveMap.ts`, `fpsLiveSimulation.ts`, `fpsFontessaExpansion.ts`, `fpsFontessaAHeaven.ts`.
- **Proposed architectural improvement:** (1) Compute `actorSolids` and `supportHeight` relative to current standing `groundY` (checking headroom) so stacked step-crates (`0.78 m -> 1.42/1.72 m`) are physically climbable as multi-hop `terrainJumpShortcuts`; (2) filter `jumpablePerches` approaches by finite path from spawns and pick nearest reachable `approach` in `selectPerchForHold`/`perchBeatsGround`; (3) fix `perchEye` (`perch.height + 1.55`, no double `groundHeight`) and check sightline from `perch.top`; (4) add `perchGoal` timeout (`1.6 s`), max retry count (`2`), and failed-perch cooldown (`12 s`) without zeroing `stuckFor`; (5) audit and tag valid climbable crates/ledges on Fontessa.
- **Existing functionality to preserve:** `travelShortcut` abort/cooldown, `hasStandingHeadroom`, boundary wall locks, and visual/collision parity (`auditVisualCollision`).
- **Dependencies:** None (prerequisite for `RM-P3-1`).
- **Regression risks:** Bots climbing onto unintended decorative roofs or falling out of bounds; enforce strict headroom + reachable-exit validation in `jumpablePerches`/`terrainJumpShortcuts`.
- **Acceptance criteria:** `0` broken `perch.approach` entries, `midDesk` `perchEye` matches standing eye on top of desk (`~4.13 m`), `perchGoal` abandons cleanly after failed attempt (no infinite retry loop), and multi-tier stepped crates are traversable on Fontessa.
- **Validation approach:** `FX-10` (`perch_and_verticality_audit` + failed-jump recovery), `fpsVisualCollisionAudit`.

---

## P2 — System Integration Improvements

### `RM-P2-1`: Connect Dead Cross-Round Adaptation, Flank-Gap Awareness & Firsthand Belief Merging
- **Problem:** 4 of 5 `fpsOpponentExpectations` signals are unused; `tacticalPatterns` & `opponentHabits` leak across halftime; `zoneTimingGapCaution()` is dead; `tacticalBeliefFor()` lags the actor's own firsthand `p.intel`; dropped enemy guns are never called out.
- **Root cause:** `fpsLiveSimulation.ts:8986–8990` reads only `hunt_saves`; `:1178` omits `tacticalPatterns`/`opponentHabits` reset on side swap; `fpsLiveTiming.ts:254–264` has zero callers; `tacticalBeliefFor()` (`:6350–6368`) reads only `this.tacticalIntel[team]`; `:10139` filters only personally visible guns.
- **Source-code evidence:** `fpsLiveSimulation.ts:1178, 6350–6368, 8546, 8986–8990, 10139`; `fpsOpponentPatterns.ts:178–197`; `fpsLiveTiming.ts:254–264`.
- **Affected systems:** `fpsLiveSimulation.ts`, `fpsOpponentPatterns.ts`, `fpsLiveTiming.ts`, `fpsLiveTacticalMind.ts`.
- **Proposed architectural improvement:** Wire `anti_rush`, `wait_out_utility`, `take_early_space`, and `sniper_smoke` into `reassessTacticalOpportunity`, `useInformationUtility`, and `chooseLiveApproach`; reset `tacticalPatterns` & `opponentHabits` on halftime side swap (`reset`); merge actor's `p.intel` with `tacticalIntel[team]` for personal tactical scoring (without leaking to teammates before comms delivery); wire `zoneTimingGapCaution()` into rear-flank awareness; allow lawful comms callout of spotted high-tier dropped enemy weapons.
- **Existing functionality to preserve:** Comms delivery delays (`teamCallDelay`) for teammate intel sharing and lawful non-omniscience.
- **Dependencies:** `RM-P0-2`, `RM-P1-2`.
- **Regression risks:** Belief cache thrashing if `tacticalBeliefFor` mixes per-actor state into team cache; keep team grid cached and overlay actor's fresh firsthand contacts in lightweight scoring.
- **Acceptance criteria:** Halftime side swap clears prior-half opponent habits; `anti_rush` / `wait_out_utility` habits measurably shift CT/T opening postures in matches; dropped rifle callouts allow covered teammate retrieval.
- **Validation approach:** `FM-01`, `CF-06`, and unit tests for halftime reset & `zoneTimingGapCaution`.

### `RM-P2-2`: Implement Tactical Trigger Discipline, Reload/Fallback Cover & CT Pre-Plant Utility Layering
- **Problem:** Lurkers cannot hold fire to let an unaware rotating enemy pass; teammates never actively cover a reloading ally or full-HP fallback; CT pre-plant utility lacks multi-actor layering; delayed CT retake flanks are wiped on plant; `utilityPreparation` doesn't cancel when target dies; corner clearing is gated to `prepare`/`entry`.
- **Root cause:** `checkTriggerDiscipline()` (`:4968–4982`) offers only `{shoot, line-up, knife}`; `:9083` observes reload without assigning cover; `completePlant` (`:13389`) wipes `flankTiming` and `planRetakeStructure` penalizes spread; `:12908` gates corner clearing to `decision === 'prepare'`.
- **Source-code evidence:** `fpsLiveSimulation.ts:2989, 3672–3769, 4968–4982, 7837–8423, 9083, 10216–10246, 12908–12927, 13389`.
- **Affected systems:** `fpsLiveSimulation.ts`, `fpsLivePunish.ts`, `fpsLiveCooperativePlan.ts`, `fpsLiveTacticalMind.ts`.
- **Proposed architectural improvement:** Add a tactical `'hold_fire'` option to `checkTriggerDiscipline()` when lurking/flanking an unaware enemy (scaled by `lurkFlank`, `triggerDiscipline`, `allies > 1` support, and distance); add reactive ally cover tasks when a nearby teammate reloads or retreats under fire (`teammateRescue`); compose optional multi-actor CT pre-plant utility sequences (`molly -> fade smoke -> counter-flash`) via `fpsLiveCooperativePlan.ts`; preserve an optional delayed CT `flankTiming` vector in `planRetakeStructure`; cancel target-bound `utilityPreparation` if target dies/relocates; generalize corner clearing beyond `decision === 'prepare'` weighted by time pressure and common-vs-rat angle likelihood.
- **Existing functionality to preserve:** Immediate self-defense firing if the enemy turns toward the lurker (`liveTurnAwayReaction` / facing check), existing `baitSwitch`, and `cancelUtilityPreparation` rollback.
- **Dependencies:** `RM-P0-1`, `RM-P0-3`.
- **Regression risks:** Lurkers letting enemies walk past and shoot them in the back—gate strictly on enemy facing away + stealth posture (`!spotted`).
- **Acceptance criteria:** Lurker facing unaware enemy holds fire significantly more often when concealed & stealthy than when spotted; reloading/falling-back teammates receive angle cover when an ally is nearby; CT retake flank option emerges in 2v3/3v3 post-plants.
- **Validation approach:** `FX-09`, `FX-02`, dedicated `lurker_trigger_hold` & `reload_cover` fixtures.

### `RM-P2-3`: Movement Continuity, Weapon-Weight Run Speeds & Predictive Choke Avoidance
- **Problem:** Bots run at identical `4.1 m/s` with every firearm, accelerate linearly, stop instantaneously via synthetic combat braking, follow jagged `<=3 m` cover-hug legs, jam in chokes `<1.52 m` (`ctRetakeTrickleRatePct: 75%`), and trigger `863` early comms wakes (`stepMsLive` p95 `41.4 ms`, max `310.3 ms`).
- **Root cause:** `LIVE_RUN_SPEED = 4.1` in `move()` (`:13100`); `advanceLiveVelocity` linear steps (`fpsLiveMovement.ts:717–730`); `inCombatBrake` synthetic decel (`:12010–12044`); `findPathsFrom` `relax=false` (`fpsLiveMap.ts:797`) + `liveCoverRoute` (`fpsLivePlanning.ts:404–441`); reactive-only `learnedContactMotion` (`:11683–11829`); unthrottled per-report `nextThink` wakes (`:4346`).
- **Source-code evidence:** `fpsLiveSimulation.ts:4346, 11683–11829, 12010–12044, 13100`; `fpsLiveMovement.ts:717–730`; `fpsLiveMap.ts:797`; `fpsLivePlanning.ts:404–441`.
- **Affected systems:** `fpsLiveMovement.ts`, `fpsLiveWeapons.ts`, `fpsLivePlanning.ts`, `fpsLiveSimulation.ts`.
- **Proposed architectural improvement:** Add CS2 per-weapon mobility speeds (e.g., AWP/Negev slower than rifles, SMGs/pistols faster); replace instant `inCombatBrake` boost with real opposing-wish counter-strafe timing (creating genuine micro-drift risk for low `movementControl`); smooth `findPathsFrom` and replace `liveCoverRoute` 3 m kinks with bounded look-ahead corridor arcs + speed modulation; add predictive `2.5–3.5 m` choke flow separation that stays active during non-firing peeks; coalesce `stepJobs:4346` comms wakeups by actor domain/tick to cut `stepMsLive` p95 below `16 ms`.
- **Existing functionality to preserve:** View-independent `preAim`, `shouldCreep` acoustic threshold (`2.5 m/s`), `applyMotion` headroom & landing recovery, and zero-stall nav clearance.
- **Dependencies:** `RM-P0-3`.
- **Regression risks:** Changing `maxSpeed` changes round arrival timings (re-verify `earliestEnemyArrivalSeconds`); corner arcs must sweep full body radius to prevent wall clipping.
- **Acceptance criteria:** Weapon run speeds follow CS2 hierarchy; `stepMsLive` p95 < `16 ms`; `ctRetakeTrickleRatePct` & choke traffic time decrease while `blockedMovePct` stays low (`<= 1.5%`).
- **Validation approach:** `time-live-steps.mjs`, `probe-decision-lifecycle.mjs --waits`, `CF-04`.

---

## P3 — Additional Realism & Behavioral Depth

### `RM-P3-1`: Two-Player Physical Teammate Boosting (P27)
- **Problem:** Cooperative boosts (`M3-R7`, `S05`, `S06`) are completely `MISSING` (`LIVE_BOOST_SPOTS = []`, `boostSeeking` unused, zero actor-on-actor vertical support).
- **Root cause:** No vertical support physics between actors and no cooperative boost task composition or cancellation.
- **Source-code evidence:** `fpsLiveMap.ts:223–232, 1234–1245`; `fpsPlayerTendencies.ts:210`; `fpsLiveSimulation.ts:5368–5412`.
- **Affected systems:** `fpsLiveMap.ts`, `fpsLiveSimulation.ts`, `fpsLiveCooperativePlan.ts`, `fpsLiveBlackboard.ts`.
- **Proposed architectural improvement:** Implement physically valid 2-player vertical support (`supportHeight` + standing/crouched base actor bounds + headroom checks, no phantom stacking), geometry-discovered candidate boost ledges on Fontessa, cooperative boost tasks with `boostSeeking` weighting, misalignment retry, and clean abort/fall on base movement or death.
- **Existing functionality to preserve:** Horizontal actor separation (`< 0.92 m`), boundary walls, and no teleporting.
- **Dependencies:** `RM-P1-5` (fixes vertical physics & perch recovery first).
- **Regression risks:** Stuck pairs blocking narrow chokes or boosting out of bounds; enforce strict timeout, exit route validation, and ceiling/boundary clamps.
- **Acceptance criteria:** Two bots can physically execute a crouched boost onto valid Fontessa geometry, detect misalignment and retry or abort cleanly on timeout/death without freezing either actor.
- **Validation approach:** Dedicated `boost_execution` & `failed_boost` fixtures (`FX-10` extension).

### `RM-P3-2`: Combat & Utility Edge-Case Realism
- **Problem:** Several CS2 micro-scenarios remain `MISSING` or `PARTIAL`: multi-pellet shotgun spread, collateral multi-body penetration, deliberate utility baiting, fallen-weapon denial, stealth pre-plant ninja defuse, proactive `baitAndSwitch`, and synchronized 2-man countdown double peeks.
- **Root cause:** `traceShot` fires 1 ray for shotguns (`:14062`) and stops at nearest hit (`:13966`); `'UTILITY_BAITING'` (`fpsUtilityPurpose.ts:23`) and `'EQUIPMENT_DENIAL'` (`:25`) are unused literals; `baitAndSwitch` tendency is unused.
- **Source-code evidence:** `fpsLiveSimulation.ts:13966, 14062`; `fpsUtilityPurpose.ts:23, 25`; `fpsLiveSimulation.ts:10304–10345`.
- **Affected systems:** `fpsLiveSimulation.ts`, `fpsLiveWeapons.ts`, `fpsLiveOpportunities.ts`.
- **Proposed architectural improvement:** Multi-pellet cone rays for shotguns; allow high-penetration bullets (`sniper`/`rifle`) to continue with attenuated damage through aligned actors (`flags.collateral = true`); add scored utility-bait probe, fallen-weapon denial/guard, stealth on-site ninja hide option, and optional synchronized 2-man double-peek countdown.
- **Existing functionality to preserve:** Existing knife/no-scope/smoke-defuse mechanics and `damage()` public killfeed semantics.
- **Dependencies:** `RM-P1-4`, `RM-P2-2`.
- **Regression risks:** Shotgun/collateral balance shifts or gimmick frequency; keep low-prior continuous scoring so they emerge rarely and naturally.
- **Acceptance criteria:** Collateral trace can damage two aligned targets in a controlled fixture; shotgun pellet hits scale across partial overlap; deliberate utility bait & weapon denial appear selectively without hurting core round discipline.
- **Validation approach:** Isolated unit fixtures for multi-pellet, collateral, utility bait, and weapon denial.

### `RM-P3-3`: Configurable CS2 MR12 & Economy Ruleset Parity *(Requires Owner Decision)*
- **Problem:** Engine hardcodes **MR15** (`16` wins, R16 halftime, R31+ OT) and non-CS2 economy constants (`$10k` cap, `$1,900` first loss bonus, `$450` plant-loss bonus, no helmet slot, all nades drop on death), whereas all 5 reference scenarios expect **MR12** (`13` wins, R13 halftime, R25+ OT).
- **Root cause:** `resolveMatchWinTarget` (`fpsLiveSimulationCore.ts:333–335`), `startRound` (`fpsLiveSimulation.ts:1074–1076, 1221`), `finishRound` (`:15131–15137`), `fpsLiveEconomy.ts:10, 31`.
- **Source-code evidence:** `fpsLiveSimulationCore.ts:333–335`; `fpsLiveSimulation.ts:1074–1076, 1221, 13374, 14501–14518, 15131–15137`; `fpsOfficialLiveMatch.ts:34, 177`.
- **Affected systems:** `fpsLiveSimulationCore.ts`, `fpsLiveSimulation.ts`, `fpsLiveEconomy.ts`, `fpsLiveEconomyRead.ts`, `fpsOfficialLiveMatch.ts`.
- **Proposed architectural improvement:** Parameterize match format (`ruleset: 'mr12' | 'mr15'`, defaulting cautiously per owner decision while preserving `FPS_OFFICIAL_SIMULATION_VERSION` replay compatibility), plus configurable CS2 economy constants (`$16,000` cap, `$1,400` 1st-loss start, `$800` plant-loss team bonus, optional kevlar+helmet `$650+$350`, 1-highest-nade death drop).
- **Existing functionality to preserve:** Historical MR15 replay playback and official league contract until owner authorizes version bump.
- **Dependencies:** Owner approval required before toggling official/live defaults.
- **Regression risks:** Official match simulation contract (`FPS_OFFICIAL_SIMULATION_VERSION = 5`) and PHP/backend economy expectations (`FpsPlaybookValidator` / match worker).
- **Acceptance criteria:** Under `mr12` config, regulation ends at 13, halftime swap/reset occurs at R13, half-end full spend triggers at R12/R24, and MR3 OT begins at R25; `mr15` preserves bit-identical legacy behavior.
- **Validation approach:** Format boundary tests (R12/R13/R24/R25/R30) + `fpsOfficialLiveMatch` parity check.

---

## P4 — Refinement and Balancing

### `RM-P4-1`: Multi-Match Competitive Balance & Pro-Demo Calibration
- **Problem:** Current 12-round Fontessa scorecard sits outside owner competitive bands (`tWinPct: 33.3%` vs `42–56%`, `postPlantTWinPct: 40.0%` vs `50–60%`, `ctPostPlantSavePct: 40.0%` vs `5–10%`, `executeUtilityPct: 11.1%`, `smokeAchievedPct: 34.7%`).
- **Root cause:** Cumulative effect of P0–P3 gaps (especially `75%` retake trickle, `tacticalScores` argmax, `> 8 m` gunplay gate, and excessive post-plant CT save scoring).
- **Source-code evidence:** `EsportsClash.Web/scripts/score-cs2-realism.mjs`; `docs/fps-ai-open-items-20261211.md:55–60`.
- **Affected systems:** `fpsLiveSidePriorities.ts`, `fpsLiveOpportunities.ts`, `fpsLiveTacticalMind.ts`, `score-cs2-realism.mjs`.
- **Proposed architectural improvement:** Only **after** P0–P2 fixes land, run `>=30`-seed Fontessa full-match sweeps across varied roster identities and economies, calibrate `evaluateRetakeVsSaveEV` / utility smoke grades / cadence priors against pro CS2 distributions without adding scenario scripts or outcome quotas.
- **Existing functionality to preserve:** All P0–P3 lawful emergent behaviors and frozen official learners.
- **Dependencies:** `RM-P0-*`, `RM-P1-*`, `RM-P2-*`.
- **Regression risks:** Over-fitting weights to 2 seeds (`101, 202`); require unseen held-out seeds (`>=30`).
- **Acceptance criteria:** Across `>=30` unseen Fontessa seeds: `tWinPct` in `42–56%`, `postPlantTWinPct` in `50–60%`, `ctPostPlantSavePct` in `5–10%`, `ctRetakeTrickleRatePct < 22%`, `flashToEntryMs < 900 ms`, `stepMsLive` p95 `< 16 ms`, and zero `stuckEpisodes`.
- **Validation approach:** `score-cs2-realism.mjs --maps=fontessa` (`>=30` seeds), `probe-decision-lifecycle.mjs --check-determinism`, and `validate-reference-scenarios.mjs --full`.
