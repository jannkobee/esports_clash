# Root Cause Analysis, System Interactions & Decision Infrastructure

**Baseline:** `HEAD` `563ff463` + staged workspace on `main` | **Active Map Scope:** Fontessa only  
**Date:** 2026-12-14

---

## Executive Diagnosis

The simulation does **not** suffer from a shortage of tactical concepts or subsystems—**28 of 68** unique capabilities required by the 123 reference rounds are already `SUPPORTED` end-to-end, and another **28** exist in `PARTIAL` form. Yet live matches still look stale, repetitive, and overly deterministic because of **five compounding root causes**:

1. **Argmax collapse & fixed rollouts** at the exact entry points that govern match variety (`chooseLiveApproach` `tacticalScores` bypassing Gumbel sampling, `chooseDefensePosition` & `selectSmartDefenseHold` & `evaluateLiveTacticalOpportunities` deterministic argmax, deterministic slot-indexed spawns & `freezeDelay`).
2. **A monolithic 1,780-line sequential override waterfall in `decide()`** (`8890–10670`) colliding with `executeGoal()`'s own `tacticalChoice` writer (`3064 -> 3349`) and leaving `p.decision` softmax largely decorative (`344` T approach replacements vs. `14` arrivals; `30.75` goal reversals/round; `27` T coop abandonments in 8 rounds).
3. **Psychological and personality homogenization**: `fpsSkillProfile.ts:35,42` pins 5 execution/mental channels (`composure`, `resilience`, `concentration`, `stamina`, `adaptability`) to constant **`0.5`**; `tickFpsMentalState` decays `setback` to **`0.0`** during 22 s of post+freeze before every round; `winStreak: 0` is hardcoded (`8969`); and 5 invalid tendency keys silently evaluate to `0.5`.
4. **Disconnected tactical & cooperative consumers**: T-side `fake`/`probe` movement is never read by attacker `decide()`; CT own-economy stacking does not exist (`startRound` selects `defenseSetup` before `buyLiveTeam`); 4 of 5 `fpsOpponentExpectations` outputs are unread; CT 5v3/4v2 discipline guard is bypassed whenever `ctx.forecast` is passed; non-utility coop tasks (`flank_pinch`, `trade_support`, `retake_corridor`, `defuse_stick`, `defuse_cover`) never transition past `accepted` (`75%` CT retake trickle, `0%` retake coordination, `2,967 ms` flash-to-entry lag).
5. **Over-gated gunplay & under-utilized Fontessa verticality**: profiled bots have `reactionVariation = 1` (`8614`), `liveAccurateShotReady` hard-blocks unsettled precision fire `> 8 m` (`whiffRatePct: 0.31%`, `hsKillPct: 60%`), intentional wallbangs are gated behind `if (!smoke && !peeking)` (`10891`), `damage()` leaks kill-tick state before `killCues`, `perchGoal` zeros `stuckFor` without abandonment (`4/7` failed jumps in 10 rounds), and teammate boosting is `MISSING`.

---

## Part 1 — Empirical Baseline Snapshot (Fontessa)

### 1.1 `probe-decision-lifecycle.mjs` (Fontessa, Seeds `101, 202`, 4 Rounds Each = 8 Rounds)

| Metric | Observed T | Observed CT | Implication |
|---|---:|---:|---|
| `decidesPerActorSecond` | `2.04` | `2.01` | Moderate think rate, but `noEvidenceShare` is `65.5%` (T) / `58.9%` (CT) |
| `goalChangesPerActorMinute` / `quietGoalChangesPerActorMinute` | `17.88` / `9.67` | `14.53` / `7.21` | Over half of T goal changes (`54%`) happen with **no new combat evidence** |
| `goalReversalsPerActorMinute` / `quietReversals` | `3.06` / `1.71` | `3.54` / `1.40` | Frequent physical reversals (`T quiet same-plan: 40`, `CT evidence choice: 43`) |
| `commitEnds` — `T approach: replaced` vs `arrived` | `344` vs `14` | — | Attackers replace committed approaches **24.6×** more often than arriving at them |
| `commitEnds` — `CT defense: outscored` | — | `159` | Top CT commit breaker is local outscoring |
| `coopPlan` (`uniquePlans: 68`) | `32` executes, `27` abandonments | `21` hold, `16` reinforce, `13` rotate, `5` abandonments | `27/32` T execute plans ended in abandonment (`11` regroup incomplete, `11` reassessing) |
| `coopPlan` task states (`accepted: 119`, `rejected: 1`) | `physicallyVerifiedTasks: 3`, `failedTasks: 10` | `CT completed: 0.27s` | Non-utility tasks (`retake_corridor`, `flank_pinch`, `defuse_stick`) never transition |
| `earlyDecidesBySource` (`stepJobs:4346` delivered comms) | `863` wakes (`1,114` wake writes) | Combined | Staggered comms wakes dominate early `decide()` calls (`decide` p95 `37.1 ms`, max `304.1 ms`) |
| `stepMsLive` (`17,411` live steps) | `p50: 5.19 ms`, `p95: 41.36 ms`, `max: 310.28 ms` | Combined | Heavy `decide()` + `chooseDefensePosition` (`p50: 10.69 ms`) + `reassess` (`p95: 43.49 ms`) tails |

### 1.2 `score-cs2-realism.mjs` (Fontessa, Seeds `101, 202`, 6 Rounds Each = 12 Rounds)

| Metric | Observed | Ideal / Band | Diagnosis |
|---|---:|---:|---|
| `overall` / `8-pillar` | `73.1 (B)` / `77.9` | — | Strong `economy` (`95.3`), `gunplay` (`85.2`), `tactical` (`83.0`), weak `execution` (`53.2`) & `cohesion` (`55.2`) |
| `tWinPct` / `postPlantTWinPct` / `ctPostPlantSavePct` | `33.3%` / `40.0%` / `40.0%` | `42–56%` / `50–60%` / `5–10%` | CT-leaning small sample, excessive CT post-plant saves (`40%`) |
| `ctRetakeTrickleRatePct` / `retakeCoordinationPct` / `retakeMultiEntryPct` | `75.0%` / `0.0%` / `0.0%` | `0–22%` / `45–100%` / `20–100%` | Severe CT retake desync despite `updateRetake()` staging |
| `executeUtilityPct` / `flashToEntryMs` / `takeCoordinationPct` | `11.1%` / `2,966.7 ms` / `16.7%` | `60–100%` / `0–900 ms` | Entry arrives nearly 3 s after flash or executes dry before utility sync |
| `smokeAchievedPct` / `incendiaryAchievedPct` / `heAchievedPct` | `34.7%` / `21.1%` / `36.0%` | `72–100%` / `80–100%` | Low achieved sightline/denial impact (`earlyCtDelaySmokePct: 10%`) |
| `whiffRatePct` / `hsKillPct` / `timeToFirstDamageP50Ms` | `0.31%` / `60.0%` / `500 ms` | — | Near-zero missed-spray whiffs and 60% HS share reflect `>8 m` settled gate + `reactionVariation=1` |
| `goalReversalsPerRound` / `tTradedPct` / `ctTradedPct` | `30.75` / `12.2%` / `10.3%` | — | High route churn degrades trading (`manDownIsolatedDeathPct: 75%`) |

### 1.3 `validate-reference-scenarios.mjs` (Isolated Fixtures, Counterfactuals, Multi-Seed & 10-Round Match, Fontessa)

- **`failedEntryMolly` (6 seeds):** `callerSawFire: 0/6`, `executeCancelledOrRotated: 0/6`, `keptAttackingA: 6/6` (confirms caller-only `observablePoint` blindness + zero direct `s.delayed` execute penalty).
- **`lowBuyDef` (12 CT eco rounds across 4 seeds):** `ctEcoBuyModes: 12/12`, yet `defenseSetups = { retake_setup: 4, mid_push: 3, standard: 2, stack_a: 1, stack_b: 1, aggressive_banana: 1 }` (confirms `defenseSetup` ignores CT own economy).
- **`wallbangGate`:** `solidId: "mid-window-furniture-bench"`, `intentionalWallbangFired: false` (confirms `:10891` `if (!smoke && !peeking)` blocks intentional LKP wallbangs).
- **`temperament` (`ICE_COLD` vs `VOLATILE`, 4 seeds each):** `composureValues = [0.5, 0.5, 0.5, 0.5]` for both; after injecting `setback = 0.6` at end of R1, `round2StartSetback = [0, 0, 0, 0]` for all 8 trials (`maxRoundStartSetback = 0` across all 10 autonomous rounds).
- **`equipmentSweep` (4 seeds on A holds):** `ak47`, `mp9`, `glock` all selected identical `17.11 m` entry-distance hold on A (`LIVE_RUN_SPEED = 4.1 m/s` shared).
- **`spawnCheck` (5 rounds):** `identicalSpawnCoords: true`, `identicalFreezeDelays: true`.
- **`multiSeedDiversity` (10 independent RNG seeds, fixed roster):** `uniqueOpeningTApproachesAcrossAllSlots: 11/50`, `uniqueOpeningCTHoldsAcrossAllSlots: 15/50`; `determinismSeed101`: `a708e2349e515cb8 === a708e2349e515cb8`.
- **`verticalityAudit` & 10-round match:** `climbablePatches: 0`, `jumpShortcuts: 1`, `totalPerches: 9`, `brokenApproach0: 2`, `allApproachesInfinite: 1`, `midDeskBuggyPerchEyeM: 5.93 m`, `liveBoostSpots: 0`; `perchJumpsAttempted: 7`, `perchJumpsLanded: 3` (`4` failed).
- **10-round match (seed 101):** `rulesetCheck` confirms MR15 (`16` to win, OT `19`/`22`), `roundDurationsSec` `{ min: 43.1, p50: 66.5, p90: 94.2, max: 130.3 }`, `siteCounts` `{ A: 3, B: 7 }`, `fakeCalls: 0`, `saveToRetake: 0`, `clutch1vXAttempts: 10`, `clutch1vXWins: 0`, `rifleStrings` `{ one: 54, twoToFour: 89, fivePlus: 11 }`.

---

## Part 2 — Confirmed Defects (Code + Runtime Verified)

### Defect Cluster 1 — Argmax Collapse & Deterministic Rollouts
- **T `tacticalScores` early return bypasses stochastic sampling** (`fpsLiveBrain.ts:133–161` vs `248–253`): When `tacticalScores` is defined (always true in non-static T defaults), `chooseLiveApproach()` takes `if (tacticalScores) return selectLivePosition(...)`, which runs pure deterministic `argmax` and **never executes** the Gumbel-max `selectFpsEpisodeOption(..., context.episodeSeed)` at lines `248–253`. Consequently `approachEpisode` (`fpsLiveSimulation.ts:9594–9599`) is opened and incremented without ever injecting calibrated variation.
- **CT `chooseDefensePosition()` & `selectSmartDefenseHold()` deterministic argmax** (`fpsLiveSimulation.ts:6117–6122`; `fpsSpatialAwareness.ts:243–342`): No episode-seeded stochastic draw; `selectSmartDefenseHold` adds only `0.12` deterministic hash jitter (`:333`).
- **`evaluateLiveTacticalOpportunities()` deterministic argmax** (`fpsLiveOpportunities.ts:377–388`): Pure `eligible.sort((a,b) => b.score - a.score)` + inertia.
- **Deterministic spawns & stagger** (`fpsLiveSimulation.ts:1156–1167`): Fixed `slot`-indexed offsets and `freezeDelay = p.slot * 0.08` ensure identical opening rollout geometry every round (`spawnCheck: true`).
- **Deterministic setup non-repeat ban** (`fpsLiveTactics.ts:208`): `LIVE_DEFENSE_CHOICES.filter(s => s !== previous)` hard-excludes repeating a setup rather than weighting predictability.

### Defect Cluster 2 — `decide()` Override Waterfall & Cooperative Plan Gaps
- **1,780-line sequential override waterfall** (`fpsLiveSimulation.ts:8890–10670`): `decide()` computes `rankLiveTacticalPlays -> chooseLiveApproach -> tacticalChoice ('approach') -> follow -> entryWaited`, then `attackLurkGoal() ?? regroupGoal() ?? executeGoal()` (`:10010`) overwrites `goal` and `executeGoal()` overwrites `p.tacticalChoice` (`:3064 -> :3349`) with `'regroup'|'breach'`, before 9 more post-goal overrides (`10037–10602`) can overwrite `goal` again without cancelling active coop tasks.
- **No-op `evaluateCallResponse` branches** (`fpsLiveSimulation.ts:3076–3104`): `'delay_or_report'` sets `p.intent` only and falls through to `return selected.point` (`:3159`); `'follow_adjusted'` has no handler; CT orders never call `evaluateCallResponse()`.
- **Non-utility cooperative tasks never transition** (`fpsLiveSimulation.ts:2528–2529, 2886–2887`): Both `updateExecute()` and `updateRetake()` skip all tasks lacking `utilityKind`, leaving `flank_pinch`, `trade_support`, `retake_corridor`, `defuse_stick`, and `defuse_cover` permanently at `accepted`. Combined with `midSplitId`'s 1-way timer (`:2500`), split readiness and retake sync degrade (`ctRetakeTrickleRatePct: 75%`, `retakeCoordinationPct: 0%`).
- **Uniform `readyAt` & zero-delay `reviseTeamPlan()`** (`fpsLiveSimulation.ts:177–195, 6669, 8910–8911`): Every non-caller shares one `readyAt`, `reviseTeamPlan()` doesn't update `readyAt`, and `syncHeardTeamPlan` updates `heardPlanRevision` immediately before `syncPlanParticipation()`, preventing `stale_revision` rejection.

### Defect Cluster 3 — Psychological & Tendency Homogenization
- **5 channels hardcoded to `0.5`** (`fpsSkillProfile.ts:35, 42`): `composure`, `resilience`, `concentration`, `stamina`, and `adaptability` are excluded from attribute mapping and always return `0.5` (`FpsLiveSimulation.skill()` at `fpsLiveSimulation.ts:881–884` overrides only `consistency`).
- **`setback` wiped to `0.0` every freeze phase** (`fpsLiveSimulation.ts:4136`, `fpsDetailedExecution.ts:27–35`): `tickFpsMentalState` runs across 7 s `post` + 15 s `freeze` (`22 * 0.0555/s = 1.22 > 1.0` max), erasing all death/loss `setback` before `startRound()` calls `callerMental()` (`round2StartSetback = 0`, `maxRoundStartSetback = 0`).
- **Hardcoded/omitted personality triggers** (`fpsLiveSimulation.ts:8968–8970`): `winStreak: 0` is hardcoded; `earlyDeath`, `economicTrouble`, `planCompromised` are omitted.
- **5 invalid tendency keys & 50 dead catalog keys**: `tVal()` silently returns `0.5` for `'lurkTiming'` (`:4174, 9907, 9964`), `'tempoControl'` (`:7301, 12251`, `fpsLiveTactics.ts:145–146`), `'tradeSupport'` (`:617, 9503`), `'retakeCommitment'` (`:9296`), and `'aggression'` (`:1822`). `fpsPersonality.ts` chemistry/familiarity evolution is disconnected from `fpsLiveSimulation.ts`.

### Defect Cluster 4 — Disconnected Macro Capabilities
- **T-side `fake`/`probe` movement missing** (`fpsLiveSimulation.ts:9332–9789`): Attacker `decide()` never reads `order.mode === 'probe'`, `order.point`, or `fakeSite`; `baseValue` still pulls responders to `this.site` (`:9520–9543`).
- **CT own-eco stacking missing** (`fpsLiveSimulation.ts:1130–1139, 1221–1223`; `fpsLiveTactics.ts:202–233`): `defenseSetup` is selected *before* `buyLiveTeam()`, and `liveDefenseWeights()` only inspects *opponent* economy.
- **Molotov `s.delayed` caller-LOS bug** (`fpsLiveSimulation.ts:6799–6800`; `fpsLiveOpportunities.ts:218–226`): Checks `this.observablePoint(p, f)` from the caller's own eyes only (`failedEntryMolly: 0/6` seen) and applies `0` direct penalty to `execute`/`split`.
- **4 of 5 `fpsOpponentExpectations` dead + halftime pattern leak** (`fpsLiveSimulation.ts:1178, 8986–8990`): Only `hunt_saves` is read; `anti_rush`, `wait_out_utility`, `take_early_space`, `sniper_smoke` are dead; `tacticalPatterns` & `opponentHabits` aren't cleared on side swap.
- **CT 5v3/4v2 discipline guard bypassed** (`fpsLiveOpportunities.ts:319–320`): `!(advantage >= 2 && enemies >= 2)` sits only in the unused `!ctx.forecast` branch.
- **Delayed retake flank wiped on plant** (`fpsLiveSimulation.ts:2989, 13389`): `completePlant()` clears `flankTiming` and `planRetakeStructure()` penalizes arrival spread.

### Defect Cluster 5 — Gunplay Determinism, Gates & Hidden-State Leaks
- **Profiled bots lack per-duel reaction variance**: `p.reactionVariation = p.profile ? 1 : ...` (`fpsLiveSimulation.ts:8614`), stacking with `0.50x * 0.62x = 0.31x` passive hold discount.
- **Hard `>8 m` settled precision trigger gate** (`fpsLiveMovement.ts:743–750`; `fpsLiveSimulation.ts:5307`): Blocks moving/unsettled rifle, sniper, heavy, and Deagle shots beyond 8 m; trigger `input` jitter is yaw-only (`:13844`).
- **Intentional wallbangs gated** (`fpsLiveSimulation.ts:10891`): `if (!smoke && !peeking) return false` blocks shooting LKP through penetrable solids (`wallbangGate: false`); no multi-wall attenuation or caliber scaling (`:13969–13973`).
- **Remaining kill-tick hidden-state leaks** (`fpsLiveSimulation.ts:8526, 14182, 14519, 14626, 14784–14834`): `damage()` wipes `actor.target`, `peek`, `crouch`, `aimFocus`, `intel`, and `confirmedDeaths` immediately before `killCue` recognition; `perceive()` scores raw `t.hp < 40` (`:8526`); unseen-death `tradeRefPoint` leaks true killer position (`:14626`); `followUpKills` checks `victim.hp <= 0` before decrement (`:14182`).
- **Binary `0.2 s` flash cutoff, single-ray shotguns & missing collaterals** (`:4400, 13966, 14062`).

### Defect Cluster 6 — Fontessa Verticality & Movement Defects
- **`0` climbable patches, `1` shortcut, `0` boost spots** (`fpsLiveMap.ts:66–129, 1234–1245, 1604–1610`): Multi-tier `1.72 m` stepped crates are blocked because `actorSolids`/`supportHeight` (`:216, 228`) compare against terrain floor `0` instead of current standing height (`jumpY`).
- **3/9 broken/bugged perches** (`fpsLiveMap.ts:944–977`; `fpsLiveSimulation.ts:9214, 9825, 10745, 12756–12792`): `a-firebox-step` & `arcade-tripla-step` have `Infinity` `approaches[0]`; `mid-window-furniture-desk` double-adds `groundHeight` (`perchEye = 5.93 m`); `perchGoal` clears `stuckFor = 0` (`:12789`) with zero retry cap or timeout (`4/7` failed perch jumps in 10 rounds).
- **Uniform `4.1 m/s` firearm speed & synthetic counter-strafing** (`fpsLiveSimulation.ts:12010–12044, 13100`).

### Defect Cluster 7 — Missing Micro-Tactical Primitives
- No lurker hold-fire trigger discipline (`checkTriggerDiscipline` only knows `{shoot, line-up, knife}`, `:4968–4982`).
- No teammate reload cover (`:9083` observes reload for stats only) or full-HP fallback cover (`teammateRescue`/`jointDisengagement` unused).
- No deliberate utility baiting (`fpsUtilityPurpose.ts:23`), no fallen-weapon denial (`:25`), no remote fallen-weapon callout (`:10139`), no pre-plant stealth ninja defuse, `zoneTimingGapCaution()` unused (`fpsLiveTiming.ts:254–264`).

### Defect Cluster 8 — MR15 & Economy Parity Gaps
- Engine runs **MR15** (`16` to win, R16 halftime, R31+ OT, `fpsLiveSimulationCore.ts:333–335`) vs CS2 **MR12** (`13`, R13, R25+), plus `$10k` cash cap, `$1,900` first-loss payout, `$450` plant-loss bonus, single armor value (no helmet), and all-nade combat drop (`:13374, 14501–14518, 15131–15137`).

---

## Part 3 — Architectural Concerns

1. **Split-Brain Belief Freshness (`tacticalBeliefFor` vs `p.intel`):** `tacticalBeliefFor(p)` (`fpsLiveSimulation.ts:6350–6368`, cached `0.35 s`) reads `this.tacticalIntel[team]` (populated only *after* `0.12–1.27 s` comms delay), so a player's own tactical play ranking and `preAim` lag behind their firsthand `p.intel` sighting.
2. **`evidenceRevision` Churn vs `quietHoldKeep` Rigidity:** `refreshEvidenceRevision()` (`8867–8875`) bumps on every delivered footstep/gunfire report (`deliveredIntel`), prematurely expiring `decisionEpisode` during skirmishes, while `quietHoldKeep` (`6081–6092`) locks CT holds rigidly during quiet intervals.
3. **Piecewise-Linear 2 m Grid + Reactive `<1.52 m` Traffic:** `findPathsFrom` disables relaxation (`fpsLiveMap.ts:797`), `liveCoverRoute` re-kinks paths (`fpsLivePlanning.ts:404–441`), `move()` has 8 abrupt `{0,0}` stop gates, and `learnedContactMotion` (`11683–11829`) triggers only within `1.52 m` (and shuts off in combat/peeks/utility), driving choke accordion jams and `75%` retake trickle.
4. **Comms Wake Storms (`stepJobs:4346`):** Delivered reports wrote `1,114` wakeups and caused `863` early `decide()` calls in 8 rounds (`decide()` `p95: 37.1 ms`, `max: 304.1 ms`; `stepMsLive` `p95: 41.4 ms`, `max: 310.3 ms`).

---

## Part 4 — Unverified Hypotheses

The following require post-fix runtime testing and are explicitly **not** claimed as confirmed defects yet:
- **Competitive balance after P0/P1 fixes:** Whether fixing CT retake coordination (`75%` trickle -> `<22%`) and relaxing `>8 m` settled precision gates moves `tWinPct` (`33.3%` in 12-round sample) cleanly into `42–56%` and `ctPostPlantSavePct` (`40%`) into `5–10%` across `>=30` seeds.
- **Cross-match playbook learning divergence:** Both `fpsLiveBroadcastWorker.ts:81` and `fpsOfficialLiveMatch.ts:96` pin playbooks to `mode: 'frozen'`; whether `'learn'` mode produces healthy anti-strat convergence over 20+ matches is unverified here.
- **Visual 1P/3P spectator feel after movement/aim fixes:** Headless telemetry cannot directly verify Babylon render smoothness during `perchGoal` or spline corner transitions.
- **Pro-demo distribution calibration:** Comparing Fontessa cadence, `flashToEntryMs`, and trade-time histograms against `@laihoe/demoparser2` CS2 pro benchmarks remains unverified here.

---

## Part 5 — System Interaction & Feedback Loop Audit (Prompt §6)

| # | Interaction Chain | Status | Traced Mechanism & Breakpoints |
|---|---|---|---|
| 1 | **Movement -> Accuracy** | **GATED / PARTIAL** | `shotSpread` (`13652–13676`) & `stillSince` (`12166`) model real velocity/settle/air penalties, **but** `liveAccurateShotReady` (`fpsLiveMovement.ts:743–750`) blocks precision fire `>8 m` until settled, preventing accidental moving rifle mistakes. |
| 2 | **Accuracy -> Engagement Outcomes** | **SUPPORTED** | `stepLiveManualAim` overshoot/tracking + `liveSprayOffset` vs `livePredictedSprayPull` + `LIVE_HITBOX` slice geometry directly determine hit/miss/headshot outcomes. |
| 3 | **Engagement Outcomes -> Tactical Decisions** | **PARTIAL (LEAKED)** | Deaths & `observedDamage` wake `reassessTacticalOpportunity` (`teamEvidenceSignature`) and `evaluateCombatCoverTradeoff`; **broken boundary:** `damage()` wipes private `target`/focus/intel before `killCue` recognition (`14784–14806`). |
| 4 | **Utility -> Movement & Visibility** | **SUPPORTED** | Smokes (`liveSmokeOccludes`), fires (`escapeFirePoint`, `move` bypass), flashes (`lookAway`, `flashWindow`), and HE smoke-disturbance (`blastUntil`) dynamically reshape movement & LOS. |
| 5 | **Visibility -> Information Confidence** | **SUPPORTED** | `stampInfluenceFov`, `clearLiveIntel` (`hiddenIntelSpot`), and `liveIntelBeliefs` decay/expand spatial certainty over time (`tacticalBeliefFor` lags firsthand sight by `~0.12–1.27 s`). |
| 6 | **Information Confidence -> Rotations** | **SUPPORTED** | `rotateEvidenceCost`, `noiseLean`, `rotationHesitation`, `responderPool` anchor guard, and `clearedZones` `eliminationRead` modulate `reinforce` vs `rotate`. |
| 7 | **Personality -> Risk Tolerance** | **WEAKENED** | `scoreTacticalActions` & `effectiveTendency` shift choices, **but** `composure = resilience = 0.5`, `setback = 0` at round start, `winStreak = 0`, and `tacticalScores` argmax severely compress behavioral spread. |
| 8 | **Economy -> Equipment Selection** | **SUPPORTED** | `buyLiveTeam()` (`fpsLiveEconomy.ts:16–219`) coherently selects full/force/half/eco, donor gun/utility gifts, kit priority, and enemy-eco counters. |
| 9 | **Equipment -> Positioning** | **PARTIAL** | `rangeAdvantage` feeds `selectSmartDefenseHold` & `chooseLiveApproach`, **but** `startRound` chooses `defenseSetup` before `buyLiveTeam` (no CT eco-stacking), `equipmentSweep` collapsed on A holds (`17.11 m`), and `LIVE_RUN_SPEED` is identical across guns. |
| 10 | **Teammate Deaths -> Role Assignments** | **SUPPORTED** | `damage()` sets `dutyLoss` (`14808–14815`), waking `assignFpsRoundDuties()` (`fpsRoundResponsibilities.ts`) with comms-delayed handovers; `repairTeamPlan()` reassigns dead coop utility owners. |
| 11 | **Failed Executes -> Subsequent Decisions** | **PARTIAL** | `abandonTeamPlan` + `planAssessmentAt` + `rotate` pivot mid-round and `liveTacticWeights` decays failed families, **but** `s.delayed` misses caller-unseen molotovs and `setback` is erased before next round. |
| 12 | **Previous Rounds -> Future Tactical Preferences** | **PARTIAL** | `confirmedPlants`, `recentDeathSpots`, `liveOwnPredictability`, and `knownFpsDangerSpots` carry forward, **but** 4/5 `fpsOpponentExpectations` are dead, `tacticalPatterns` leaks past R16 swap, and `fpsPersonality.ts` chemistry is frozen. |
| 13 | **Objective Pressure -> Engagement Priorities** | **SUPPORTED** | `objectiveUrgent`, `objectiveLateness`, `stickingFinalDefuse`, `evaluateSidePhaseBrief`, and `evaluatePostPlantPosture` override duels for plants/defuses/saves cleanly. |

### Conflicting State Ownership Summary
- **`p.tacticalChoice`:** Written by BOTH `decide()` (`9650`, `'approach'`) AND `executeGoal()` (`3349`, `'regroup'|'breach'`) in the same tick.
- **`p.goal`:** Written across 15+ sequential overrides in `decide()` (`8890–10670`) with no post-goal reconciliation against `coopPlan` tasks.
- **`this.informationOrders[team]`:** Properly consolidated via `commitTeamPlan` / `reviseTeamPlan` / `abandonTeamPlan` (`156–219`), though `updateBombEscape` (`5314`) reads live order changes before `readyAt` comms delivery.

---

## Part 6 — Complete Player Decision Infrastructure Trace (Prompt §7)

```mermaid
flowchart TD
    WS["World State (30 Hz fixed stepJobs:4058)"] --> PER["Perception (perceive:8468, senseInterval 0.08-0.72s)"]
    PER --> MEM["Knowledge & Memory (p.intel + tacticalIntel + influenceGrid + tacticalBeliefFor 0.35s)"]
    MEM --> IGL["Team Assessment (reassessTacticalOpportunity 1.25s or teamEvidenceSignature)"]
    IGL --> ACT["Intent / TacticalAction (scoreTacticalActions + decisionEpisode 3.45-5.55s)"]
    ACT --> UTL["Utility Evaluation (selectBestUtilityCandidate vs keepWeaponScore)"]
    UTL --> GOAL["Spatial Goal Waterfall (decide:9107-10602 -> executeGoal / chooseDefensePosition / overrides)"]
    GOAL --> EXEC["Mechanical Execution (4421-4488: bombEscape -> utilPrep -> equip/aim -> continueInput -> duelMicroBt -> move)"]
    EXEC --> OUT["Outcome Observation (fire/damage:13652-14883, killCues, proTracker)"]
    OUT --> REAS["Reassessment (wake nextThink, teamEvidenceSignature, repairTeamPlan, finishRound)"]
    REAS --> WS
```

| Stage | Primary File:Lines | Cadence / Trigger | RNG Stream | Ownership & Bottleneck |
|---|---|---|---|---|
| **World State** | `fpsLiveSimulation.ts:4058–4385` | Every `1/30 s` tick (`LIVE_FPS_STEP`) | `worldRandom` (duties/tactics) | Authoritative physics, grenades, comms delivery (`4329–4349`), dead IGL (`4351–4363`) |
| **Perception** | `fpsLiveSimulation.ts:4386–4411, 8468–8677` | Polled `senseInterval` (`0.08–0.72 s`, `0.033 s` held) | `observationRandom` (audio/clock) | Single writer of `p.target`, `p.acquired`, `p.intel`; reads raw `t.hp < 40` (`8526`) |
| **Knowledge / Memory** | `fpsLiveIntel.ts`; `fpsLiveTacticalMind.ts:229–342` | Instant personal; `0.12–1.27 s` team report delay; `0.35 s` belief cache | None | Split-brain between personal `p.intel` and comms-delayed `tacticalIntel` |
| **Team Assessment** | `fpsLiveSimulation.ts:6683–7211`; `fpsLiveOpportunities.ts` | `1.25 s` periodic OR `teamEvidenceSignature` / `clearedZones` wake | None (`probeArgmax` uses `decisionRandom` on ties) | Single writer via `commitTeamPlan`; argmax selector; `readyAt` uniform for all allies |
| **Intent (`TacticalAction`)** | `fpsLiveSimulation.ts:8968–9074`; `fpsDecisionEpisode.ts` | `nextThinkInterval` (`0.16–1.45 s`) + early wakes; episode `3.45–5.55 s` | `decisionRandom` | `decisionEpisode` prevents quiet rerolls, but `p.decision` is overridden by downstream spatial branches |
| **Candidate Goal Selection** | `fpsLiveSimulation.ts:9107–10602`; `fpsLiveBrain.ts`; `fpsLiveSimulation.ts:5926–6123` | Same `decide()` cadence | `decisionRandom` (`0` when `episodeSeed` set) | **Primary bottleneck:** `tacticalScores` argmax bypass (`fpsLiveBrain.ts:133–161`), `chooseDefensePosition` argmax, 15+ post-goal overrides |
| **Mechanical Execution** | `fpsLiveSimulation.ts:4421–4488, 4736–5342, 11830–13906` | Every `1/30 s` tick | `executionRandom`, `movementRandom` | Clean tick separation (`stepDuelMovement` before `updateDuelAimAndFire`); `perchGoal` zeros `stuckFor` |
| **Outcome & Reassessment** | `fpsLiveSimulation.ts:13678–15185` | Event-driven on shot/hit/kill/round end | `learningRandom`, `mechanicsRandom` | `damage()` leaks kill-tick state before `killCues`; `tickFpsMentalState` wipes `setback` during freeze |

### Architectural Verdict: Evolve & Consolidate — Do NOT Rewrite

The existing 7-layer architecture (`fpsLiveSimulationCore.ts` + `fpsLiveCooperativePlan.ts` + `fpsLiveBlackboard.ts` + `fpsDecisionEpisode.ts` + `fpsLiveIntel.ts` + `fpsLiveBrain.ts` + `fpsLiveGunplay.ts`) **already contains the right abstractions and contracts** (lawful perception, comms delays, episode-gated Gumbel draws, cooperative plan lifecycles, manual crosshair physics, and separated RNG streams). Replacing it with a brand-new AI framework would throw away hundreds of verified physical/optical/economy invariants.

Instead, surgical consolidation within the existing architecture—eliminating the `decide()` waterfall collision (`RM-P0-1`), restoring Gumbel/episode sampling where argmax bypassed it (`RM-P0-2`), completing cooperative task state transitions (`RM-P0-3`), closing remaining `damage()`/`perceive()` leaks (`RM-P0-4`), un-homogenizing mental channels (`RM-P1-3`), and fixing Fontessa verticality/gunplay gates (`RM-P1-4`, `RM-P1-5`)—unlocks emergent CS2 behavior directly from systems that already exist.
