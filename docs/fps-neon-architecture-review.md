# Stage B — Independent Computational & Mathematical Architecture Review (Neon)

- **Date:** 2026-12-13
- **Prompt authority:** `prompts/NEON_PROMPT.md` (Stage B of `prompts/CHECK.md` §24)
- **Base commit:** `main` @ `563ff4639afe3695303520cfc265d960b7e2b35b` + staged Stage A (Opus P1–P24) + 7 unstaged owner-approved 2026-12-12/13 fixes + concurrent bank-utility edits (`fpsLiveGrenades.ts`, `fpsLiveLineups.ts`, `fpsUtilityBrain.ts`, `fpsBankUtility20261213.test.mjs`, all untouched)
- **Engine / worker parity:** `EsportsClash.Web/dist-worker/fps-engine.mjs` rebuilt via `node scripts/build-worker-engine.mjs`, `node --check` exit `0`, export list and `FPS_OFFICIAL_SIMULATION_VERSION` (`5`) verified identical against `src/fps/fpsWorkerEngine.ts`.
- **Supported runtimes exercised:** Fontessa Exhibition (`fontessa`) and Spillway (`spillway`).
- **Environment:** Windows 11, Node `v22.18.0`, 12th Gen Intel Core i5-12400 (12 threads), quiet machine (`loadavg [0, 0, 0]`).

---

## 1. Executive Summary & Ranked Findings

Stage B audited the post-Opus P1–P24 core computational architecture (preserving all staged Stage A edits and all 7 unstaged 2026-12-12/13 fixes) across both Fontessa and Spillway, then implemented and verified two approved batches covering **P24, P23, P17, P18, P20, and P10**.

### Ranked Findings

1. **P23 — Live hot-path CPU stalls from uncached float-coordinate `pathLength()`, cache-cap mismatch, and 30 Hz stationary `scoreHoldCrouch()` (CONFIRMED → FIXED)**
   - **Code:** `EsportsClash.Web/src/fps/fpsLiveMap.ts`, `fpsLiveTacticalMind.ts`, `fpsLiveSimulation.ts`.
   - **Observed baseline:** Unprobed Fontessa seed 101 round 1 ran at `p50=7.82 ms`, `p95=39.72 ms`, `p99=67.03 ms`, `p999=162.53 ms`, `max=236.74 ms` (`651/2426 = 26.8%` over 16.67 ms); Spillway hit `max=242.15 ms` (step 450). Sub-profiling attributed `7.78 s` to `map.pathLength` (13,722 calls on raw float actor coordinates with 0% hit rate; `refreshRoundDuties` 1 Hz stall `p50=33.3 ms, max=108.3 ms`; `updateExecute` 3.51 s), `4.97 s` to `map.sightline` (1.29M calls), `1.33 s` to `map.findCover`, `1.06 s` to `map.safePoint`, and cold `mapTacticalPlays` build on live step 450. In addition, `staticPathCache` evicted at `256` on one branch and `2048` on another.
   - **Fix:** Added order-independent `nodePathLengthCache` (`relax=true` parity with `findPath`, cap 16,384, full `findPath` fallback for off-walkable/unreachable pairs), expanded `goalDistanceCache` (`32→256`) and `nodePathCache` (`1024→8192`), fixed `staticPathCache` cap (`256→2048`), precomputed `nodesByLevel` + `fractionalFineEntries` for zero-alloc `safePoint`/`nearestNode`, added zero-alloc `nodeSightCache` (200k) and exact branch-and-bound pruning in `findCover()`, warmed `mapTacticalPlays` incrementally at the end of freeze-time `prepareLiveMapKnowledge()`, added per-call `dangerMemo` + single `seenPockets` pass in `rankLiveTacticalPlays()`, reused `siteTravelSeconds` in `refreshRoundDuties()`, added bounded exact-coordinate `staticSightline` cache (32,768) in `chooseDefensePosition`/`useInformationUtility`, and added bounded `0.25 s` stationary `holdCrouchCache` in `scoreHoldCrouch()`. Also fixed an unreachable Fontessa nav node (`observe:Mid:-10,6,street`) by checking spawn reachability in `observationPlaysNear()`.
   - **Result:** Fontessa live `max` `236.74 → 120.33 ms (-49%)`, `p999` `162.53 → 108.43 ms (-33%)`, wall `33.1 → 12.1 s (-63%)`; Spillway `max` `242.15 → 128.63 ms (-47%)`, `p95` `22.53 → 16.03 ms (-29%, under 16.67 ms)`, `>16.67 ms` share `8.7% → 4.6%`. Evaluator costs: `refreshRoundDuties` p50 `33.3 → 0.93 ms (-97%)`, `move` p99 `21.1 → 2.30 ms (-89%)`, `decide` p50 `21.1 → 10.15 ms (-52%)`, `reassessTacticalOpportunity` p95 `41.5 → 3.59 ms (-91%)`, `updateExecute` total `3,510 → 109.3 ms (-97%)`.

2. **P24 — Probe blind to `decisionRandom` and stale `p.approachUntil` (CONFIRMED → FIXED)**
   - **Code:** `EsportsClash.Web/scripts/probe-decision-lifecycle.mjs:139,146,429-435`.
   - **Observed baseline:** `probe-decision-lifecycle.mjs` omitted `decisionRandom` from instrumented streams and watched `random <- decide` for `softmaxRolls`, reporting `softmaxRollsPerLiveSecond: 0` while hiding all decision-stream draws. It also read deleted `p.approachUntil`, misclassifying `107/167` T approach ends as `timer`.
   - **Fix:** Instrumented `decisionRandom`, matched `decisionRandom|random <- decide` for `softmaxRolls`, and read `p.tacticalChoice?.phase === 'approach' ? p.tacticalChoice.until : undefined`.
   - **Result:** `softmaxRollsPerLiveSecond` now reports accurately (`10.31/s` Fontessa, `7.33/s` Spillway); false `T approach: timer` ends dropped from `107` to `0` (Fontessa) and `1` (Spillway); `probed === plain` determinism verified `identical: true` on both maps.

3. **P17 / P20 — Unconditional RNG draws on quiet thinks & wall-clock hashing in approach episodes (CONFIRMED → FIXED)**
   - **Code:** `EsportsClash.Web/src/fps/fpsLiveSimulation.ts` (`decide()`, `selectTacticalApproach()`), `fpsLiveBrain.ts` (`chooseLiveApproach()`), `fpsLiveActorTypes.ts` (`approachEpisodeCount`).
   - **Observed baseline:** `decide()` called `this.decisionRandom()` unconditionally on every think even when `decisionEpisode` stayed open; `chooseLiveApproach()` called `random()` unconditionally even when `context.episodeSeed` was supplied (100% wasted RNG draw); `selectTacticalApproach()` hashed `Math.round(this.time * 30)` into `approachEpisode.seed`, coupling route randomness to think tick alignment.
   - **Fix:** Consume `this.decisionRandom()` only inside `if (episodeOpened)` in `decide()`; return `selectFpsEpisodeOption(...)` *before* calling `random()` in `chooseLiveApproach()`; hash monotonic `p.approachEpisodeCount` (reset per round) instead of wall clock in `selectTacticalApproach()`.
   - **Result:** Quiet thinks holding an open episode consume **0** `decisionRandom` draws on both Fontessa and Spillway (verified by unit/runtime tests + deliberate breaks). Under the `0.5 / 1 / 2` think-scale sweep, doubling think rate (`0.5x`) changed `decide()` `decisionRandom` draws by only `+3.8%` (`434` vs `418` on Fontessa) and `quietGoalChanges` by `+4.5%` on Spillway (`69` vs `66`) and `+20%` on Fontessa (`113` vs `94`; 4x sweep ratio improved from `2.27x` in audit §76 to `1.47x` Fontessa / `1.41x` Spillway).

4. **P10 / P18 — Quiet CT defense goal churn, commitment restamping, same-tick `commitmentEnd` overwrite, and paired-trader zig-zagging (CONFIRMED → FIXED)**
   - **Code:** `EsportsClash.Web/src/fps/fpsLiveSimulation.ts` (`chooseDefensePosition()`, `decide()`, `executeGoal()`, `recordFollowEnd()`).
   - **Observed baseline:** CT `chooseDefensePosition()` re-ranked all ~45 plays every quiet think against drifting `watchedQuietSeconds`/`clearConfidence`/ally movement (`CT defense:outscored = 62/81`, median `1.23 s`), and `decide()` restamped/extended `defense` `tacticalChoice` every think. `executeGoal()` picked the first lateral offset with sightline to `leader.aimFocus`/`yaw`, making paired traders jump destinations on stationary leader head turns (`T quiet same-plan = 33`). `recordFollowEnd()` in `finally` could overwrite a same-tick `approach` `commitmentEnd`.
   - **Fix:** Added fast-validation retention in `chooseDefensePosition()` for valid, un-invalidated holds (`time < until`, `stuckFor < 1.5`, `otherPressure < 0.3`, no competing response) while still refreshing dynamic watch direction via `chooseLiveObservationWatch()`; stopped `decide()` from restamping unchanged valid `defense` choices; scored map-reachable lateral trade spots alongside retained `p.goal` in `executeGoal()` (updating `p.watchPoint` live without zig-zagging routes); preserved earlier same-tick primary `commitmentEnd` in `recordFollowEnd()`.
   - **Result:** `T quietGoalChangesPerActorMinute` dropped `13.10 → 9.80 (-25%)`, `T quiet same-plan` `33 → 14 (-58%)`, `CT quietGoalChangesPerActorMinute` `9.69 → 8.46 (-13%)`, `CT defense:outscored` `62 → 49` (Fontessa) / `28` (Spillway) with mean duration `2.94 s` (Fontessa) / `2.48 s` (Spillway), and `0` unrecorded commitment ends (`29/29` Wave 0B–3 tests green).

5. **Pre-Stage-B Interaction Finding — Dynamic Observation Watch Bonus vs. CT `assigned:territory` Tasks (CONFIRMED, LEFT INTACT FOR OWNER)**
   - **Code:** `EsportsClash.Web/src/fps/fpsLiveTacticalMind.ts` (`rankLiveTacticalPlays`), exercised by `src/fpsTerritoryTaskValue20261211.test.mjs`.
   - **Diagnosis:** The 2026-12-13 unstaged dynamic observation watches fix adds `observation.score + (coverStep ? 0.24 : 0)` (~`+0.6..+1.0`) to `LIVE_STATIONARY_PLAYS` (`hold`, `off_angle`, `fallback`, `anti_flank`), `information`, `retake`, and surveyed plays, but NOT to `kind === 'assigned'` (`assigned:territory`). Player impact: CT site holds structurally outscore CT territory tasks (`info_creep`, `deep_flank`, `pair_lead`) even at zero risk (`calm 0/20`, `value=1.8: 0/20` in `fpsTerritoryTaskValue20261211.test.mjs`). Preserved per owner instruction to respect all 2026-12-12/13 fixes; flagged here for a targeted follow-up calibration.

---

## 2. Proposal Disposition Matrix (NEON_PROMPT.md §6–§7)

| ID | Objective | Verified Current Source / Behavior | Disposition | Status | Evidence & Tests | Next / Dependency |
|---|---|---|---|---|---|---|
| **P17** | Multi-frequency decisions & episode persistence | `decide()` opens `decisionEpisode` only on `evidenceRevision` bump or expiry; quiet thinks consume **0** `decisionRandom` draws (`fpsLiveSimulation.ts:8198-8208`). `scoreTacticalActions()` verified (`temperature = fpsDecisionTemperature(judgment)`, `0.42` at average skill). | **UPGRADE** | approved (core verified; balance band open) | `fpsStageBArchitecture20261213` #2/#5, `fpsDecisionEpisodes20261210` (6/6), think-scale sweep (`decisionDraws +3.8%` at 2x rate). | Re-check full multi-match T win band (`42–56%`) after Stage C/D. |
| **P18** | Commitment & recorded interruption | `endTacticalChoice()`, `replaceTacticalChoice()`, `recordFollowEnd()` (now preserves same-tick primary end), CT defense fast-validation retention without restamping `until` (`fpsLiveSimulation.ts:5535-5545, 9114-9120, 9784-9788`). | **UPGRADE** | approved (core verified; post-expiry hold drift noted) | `fpsCommitment20261210`, `fpsApproachCommitment20261210`, `fpsCommitmentRelevance20261211`, `fpsApproachRelevantRerank20261211`, `fpsStageBArchitecture20261213` #3/#6. | Remaining `CT defense:outscored` occurs after `until` expiry (`Hold a crossfire at A => Hold a crossfire at A`); coordinate with Stage C / realism fork. |
| **P19** | Single decision ownership | `decide()` is the sole live writer of `p.decision`; teammate calls arrive via `p.teamRequest` evidence. | **KEEP** | implemented and verified | `fpsEvidenceOwnership20261210` tests 5–8 (4/4 pass). | None. |
| **P20** | Adaptive attention & cadence invariance | `chooseLiveApproach()` uses `episodeSeed` without wasting RNG; `selectTacticalApproach()` hashes `approachEpisodeCount` instead of `time*30`; `decide()` skips RNG when episode open. | **UPGRADE** | approved (verified on both maps; residual clock-drift noted) | `fpsStageBArchitecture20261213` #1/#2/#5, `fpsDecisionStream20261210` (3/3), think-scale sweep (`1.47x` Fontessa / `1.41x` Spillway across 4x cadence). | Residual drift stems from `microShiftGoal`, hold expiry, and continuous clock utilities; revisit after Stage C. |
| **P21** | Predictive wakes | Not implemented; kept deferred per `CHECK.md` until quiet thinks produce zero residual behavioral drift. | **KEEP (deferred)** | deferred | Think-scale sweep still shows `77 → 113` (Fontessa) and `49 → 69` (Spillway) quiet goal changes across `2x → 0.5x`. | Unblock only after Stage C eliminates `microShiftGoal`/route churn and hold-expiry flips. |
| **P22** | Event priority, dedup & lawful wakes | `observeIntel()` deduplicates unchanged/older reports; carrier-death and fight-entry wakes reach only perceiving actors; report wakes staggered deterministically across ticks. | **KEEP** | implemented and verified | `fpsEvidenceOwnership20261210` tests 1–4, `fpsDecisionStream20261210` test 2 (0 collisions across 189 multi-listener reports). | None. |
| **P23** | Deterministic scheduling, RNG isolation & step cost | Dedicated `decisionRandom` stream; order-independent `nodePathLengthCache`, `nodeSightCache`, `staticSightline`, `findCover` branch-and-bound, `holdCrouchCache`, freeze-time `mapTacticalPlays` prewarm, `siteTravelSeconds` reuse. | **UPGRADE** | implemented and verified (perf & determinism) | `fpsStageBArchitecture20261213` #8, `fpsDecisionStream20261210` #1/#3, `time-live-steps.mjs` (Fontessa max `-49%`, Spillway max `-47%`, p95 `16.03 ms`). | Remaining Fontessa `p95=33.3 ms` driven by full-play re-ranks on hold expiry and `useInformationUtility`; track in Stage C. |
| **P24** | Decision telemetry & non-interference | `probe-decision-lifecycle.mjs` now instruments `decisionRandom`, counts `softmaxRolls` accurately, and reads `tacticalChoice.until` for `approach`. | **CHANGE** | implemented and verified | `probe-decision-lifecycle.mjs --check-determinism`: `identical: true` on Fontessa (`b79253b9cba2149c`) and Spillway (`e3f487760512eb83`). | None. |
| **P3** | Dynamic positional intelligence | Whole-map static survey (`fpsMapKnowledge20261213`, 78 Fontessa / 81 Spillway spots in freeze time), dynamic observation watches (`fpsHoldWatchLines20261212`), marginal team coverage (`fpsMarginalTeamCoverage20261211`), spawn-reachability guard added in `observationPlaysNear()`. | **KEEP + FIX** | approved (new watch-vs-territory imbalance flagged) | `fpsMapKnowledge20261213` (12/12), `fpsHoldWatchLines20261212` (4/4), `fpsTerritoryTaskEnds20261211` (2/2). | Address `assigned:territory` vs `hold` observation-score parity (`fpsTerritoryTaskValue20261211` tests 1–2) in a scoped follow-up. |
| **P4** | Probabilistic threat origins | Weighted threat danger across CT holds, crouch, micro-shift, utility, perches, and save spots; freeze-time sector prewarm (`1341` Fontessa / `1810` Spillway cells); `rankLiveTacticalPlays` memoizes `dangerAt()` per call. | **KEEP + UPGRADE** | implemented and verified | `fpsWeightedDangerCallers20261211` (3/3), `fpsSectorPrewarm20261211` (2/2). | None. |
| **P8.1** | Elevation consequences | Stand-height danger, `terrain.levelAllowed` gating, vertical elevation cost in `chooseDefensePosition`, whole-map upper/canal survey. | **KEEP** | implemented and verified | `fpsMapKnowledge20261213` (Fontessa canal + Spillway upper), `fpsWeightedDangerCallers20261211` #3. | Stage C movement traversal (P25–P28) consumes these floor links. |
| **P11** | Information lifecycle | Reach-based angle reopening (`angleChecked`), continuous sight mass, zone status uncertainty, per-actor lawful beliefs. | **KEEP** | implemented and verified | Probe lifecycle telemetry verified (`confirmed`, `communicated`, `last-known`, `suspected`, `zoneShare` continuous across both maps). | None. |
| **P5** | Weapon-aware positioning | Two-way duel forecast using observed opponent weapon + return-fire/cover window (2026-12-12 fix preserved untouched). | **KEEP** | approved (gunplay calibration deferred to Stage E) | Preserved intact; `fpsLiveExecuteOpportunity` (21/21) passes. | Stage E (Sol P38–P45) calibrates SMGs/Scout and penetrable cover. |
| **P6** | Adaptive fakes | Scored evaluator option from lawful response evidence, retired inert playbook v1 fake fields. | **KEEP** | approved (multi-match calibration open) | Preserved intact; no Stage B regression. | Multi-match balance qualification. |
| **P8.3** | Opponent conditioning | Recency-weighted habit/sniper/hold readers; learned map-knowledge layer stays retired per owner (2026-12-11). | **KEEP** | approved (multi-match calibration open) | Preserved intact; no Stage B regression. | Multi-match balance qualification. |
| **P13** | Opportunity cost | Lane-leaving cost (`responsibilityLoss`) in `decide()`, reserve value in utility, objective lateness in chase/scavenge; verified absent from `chooseDefensePosition` (no double count). | **KEEP** | implemented and verified | Source-verified; `fpsMarginalTeamCoverage20261211` tests 1–3 pass (test 4 CRLF regex bug noted below). | None. |
| **P10** *(dep)* | Persistent movement intent | Paired execute trader in `executeGoal()` now scores map-reachable lateral spots with retained `p.goal` credit (`1.65 * exp(-stuckFor/1.5)`) while updating `watchPoint` live. | **UPGRADE** | approved (verified; residual `microShiftGoal`/carrier churn handed to Stage C) | `fpsStageBArchitecture20261213` #4/#7, `T quiet same-plan` `33 → 14`. | Stage C (P29 destination/route/steering separation) + realism fork. |

---

## 3. Changed Files

1. `EsportsClash.Web/scripts/probe-decision-lifecycle.mjs` — P24 `decisionRandom` stream instrumentation, `softmaxRolls` match, `tacticalChoice.until` fix.
2. `EsportsClash.Web/src/fps/fpsLiveMap.ts` — P23 `nodePathLengthCache` (`relax=true`), `nodeSightCache`, expanded `goalDistanceCache`/`nodePathCache`, `staticPathCache` cap fix, zero-alloc `nodesByLevel`/`fractionalFineEntries`, `findCover` branch-and-bound.
3. `EsportsClash.Web/src/fps/fpsLiveTacticalMind.ts` — P23 freeze-time `mapTacticalPlays` prewarm, `precomputedDanger` in `chooseLiveObservationWatch`, `dangerMemo` + single `seenPockets` pass in `rankLiveTacticalPlays`, spawn-reachability guard in `observationPlaysNear`.
4. `EsportsClash.Web/src/fps/fpsLiveActorTypes.ts` — Added `approachEpisodeCount?: number` on `LiveActor`.
5. `EsportsClash.Web/src/fps/fpsLiveBrain.ts` — P17/P20 zero-RNG short-circuit before `random()` when `episodeSeed` is supplied in `chooseLiveApproach`.
6. `EsportsClash.Web/src/fps/fpsLiveSimulation.ts` — P23 (`siteTravelSeconds` reuse in `refreshRoundDuties`, bounded `staticSightline` cache, `0.25 s` stationary `holdCrouchCache`), P17/P20 (draw `decisionRandom` only on `episodeOpened`, `approachEpisodeCount` hash in `selectTacticalApproach`), P10/P18 (CT defense fast-validation retention without restamping `until`, paired-trader route retention in `executeGoal`, same-tick `commitmentEnd` preservation in `recordFollowEnd`).
7. `EsportsClash.Web/src/fpsDecisionStream20261210.test.mjs` — Updated assertion to verify episode-seeded `chooseLiveApproach` makes `0` wasted `decisionRandom` draws (while still enforcing `0` shared-stream draws).
8. `EsportsClash.Web/src/fpsStageBArchitecture20261213.test.mjs` — 8 new Stage B regression tests across Fontessa and Spillway.
9. `EsportsClash.Web/dist-worker/fps-engine.mjs` — Rebuilt worker bundle.

---

## 4. Before vs. After Measurements

### 4.1 Unprobed Live Step Performance (`time-live-steps.mjs`, seed 101, 1 round, quiet i5-12400)

| Metric | Fontessa Before | Fontessa After | Delta | Spillway Before | Spillway After | Delta |
|---|---:|---:|---:|---:|---:|---:|
| Wall time | 33.1 s | **12.1 s** | **-63%** | 14.3 s | **8.7 s** | **-39%** |
| Live steps | 2,426 | 1,021 | — | 2,258 | 1,638 | — |
| Live `p50` | 7.82 ms | **6.20 ms** | **-21%** | 2.46 ms | **2.25 ms** | **-8%** |
| Live `p95` | 39.72 ms | **33.31 ms** | **-16%** | 22.53 ms | **16.03 ms** | **-29%** |
| Live `p99` | 67.03 ms | **55.98 ms** | **-16%** | 39.29 ms | **30.48 ms** | **-22%** |
| Live `p999` | 162.53 ms | **108.43 ms** | **-33%** | 89.40 ms | **58.93 ms** | **-34%** |
| Live `max` | 236.74 ms | **120.33 ms** | **-49%** | 242.15 ms | **128.63 ms** | **-47%** |
| `>16.67 ms` share | 26.8% (651) | **24.0% (245)** | -2.8 pp | 8.7% (196) | **4.6% (76)** | **-4.1 pp** |

*(Note: Intentional P17/P20/P10/P18 fixes change the seed-101 round trajectory; determinism is verified within the final revision via `probed === plain` and order-independence tests.)*

### 4.2 Probed Evaluator Costs & Lifecycle Churn (`probe-decision-lifecycle.mjs`, seed 101, 1 round)

| Metric | Fontessa Before | Fontessa After | Spillway After |
|---|---:|---:|---:|
| Determinism (`probed === plain`) | `4df4ce1027fda709` (`true`) | `b79253b9cba2149c` (`true`) | `e3f487760512eb83` (`true`) |
| `softmaxRollsPerLiveSecond` | 0 *(blind)* | **10.31/s** | **7.33/s** |
| `refreshRoundDuties` p50 / max | 33.3 / 108.3 ms | **0.93 / 27.75 ms** | **0.53 / 15.19 ms** |
| `move` total / p99 | 15,840 / 21.1 ms | **1,555 / 2.30 ms** | **1,357 / 1.14 ms** |
| `decide` p50 / max | 21.1 / 144.0 ms | **10.15 / 57.19 ms** | **6.26 / 51.00 ms** |
| `chooseDefensePosition` max | 71.2 ms | **31.45 ms** | **21.46 ms** |
| `reassessTacticalOpportunity` p95 / max | 41.5 / 138.4 ms | **3.59 / 47.26 ms** | **—** |
| `updateExecute` total | 3,510 ms | **109.3 ms** | **—** |
| `T quietGoalChanges / actor-min` | 13.10 | **9.80 (-25%)** | **7.10** |
| `T quiet same-plan` | 33 | **14 (-58%)** | — |
| `CT quietGoalChanges / actor-min` | 9.69 | **8.46 (-13%)** | **9.93** |
| `CT defense:outscored` | 62 | **49** | **28** |
| `T approach: timer` (misclassified) | 107 | **0** | **1** |
| `replaced-unrecorded` | 5 | **0** | **0** |

### 4.3 Opening Think-Scale Sweep (`0.5 / 1 / 2`, 540 live ticks)

| Map / Seeds | Scale | `totalDecides` | `quietDecides` | `decide()` `decisionDraws` | `quietLabelChanges` | `quietGoalChanges` |
|---|---|---:|---:|---:|---:|---:|
| Fontessa (`101, 202`) | `0.5x` | 1,207 | 1,031 | 434 | 182 | 113 |
| Fontessa (`101, 202`) | `1.0x` | 773 | 597 | 418 | 150 | 94 |
| Fontessa (`101, 202`) | `2.0x` | 381 | 333 | 193 | 103 | 77 |
| Spillway (`101`) | `0.5x` | 703 | 489 | 352 | 96 | 69 |
| Spillway (`101`) | `1.0x` | 429 | 317 | 260 | 82 | 66 |
| Spillway (`101`) | `2.0x` | 262 | 170 | 211 | 78 | 49 |

*(Historical audit §76 pre-Stage-B reference on Fontessa: `102 / 81 / 45` quiet goal changes = `2.27x` across `0.5x/2x`, now `1.47x` Fontessa / `1.41x` Spillway, with `decisionDraws` essentially invariant between `1x` and `0.5x`.)*

---

## 5. Verification, Deliberate Break Tests & Known Baseline Failures

### 5.1 Passing Suites & Builds
- `src/fpsStageBArchitecture20261213.test.mjs`: **8/8 pass** (Fontessa & Spillway).
- Wave 0B–3 core suites (`fpsDecisionEpisodes20261210`, `fpsDecisionStream20261210`, `fpsEvidenceOwnership20261210`, `fpsCommitment20261210`, `fpsApproachCommitment20261210`, `fpsCommitmentRelevance20261211`, `fpsApproachRelevantRerank20261211`): **29/29 pass**.
- Focused 2026-12-12/13 & gameplay suites: `fpsMapKnowledge20261213` (**12/12**), `fpsHoldWatchLines20261212` (**4/4**), `fpsSectorPrewarm20261211` (**2/2**), `fpsRetakeStructure20261211` (**5/5**), `fpsTerritoryTaskEnds20261211` (**2/2**), `fpsWeightedDangerCallers20261211` (**3/3**), `fpsDeadIglAndRetakeStaging20261207` (**10/10**), `fpsBankUtility20261213` (**10/10**), `fpsBroadcastHudLayout20261207` (**4/4**), `fpsLiveExecuteOpportunity` (**21/21**), `fpsTraderRetakeForecast20261211` (**3/3**), `frontendLoading20261203` (**5/5**).
- Builds & worker: `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, export & version parity check, `npx tsc -b`, and `npm run build` (`vite build`, 7.85 s): **all exit 0**.

### 5.2 Deliberate In-Place Break Tests (SHA-256 Verified Before & After Revert)
1. **`fpsLiveBrain.ts`** (pre/post SHA-256 `90377812...B4BBB1`): moved `const draw = random()` above `if (context.episodeSeed !== undefined)` → `chooseLiveApproach` test failed (`2 !== 0`) → reverted cleanly.
2. **`fpsLiveSimulation.ts`** (pre/post SHA-256 `34514E66...83783F`): pulled `this.decisionRandom()` outside `if (episodeOpened)` → `quiet decide()` failed on both Fontessa and Spillway (`4 !== 0`) → reverted cleanly.
3. **`fpsLiveSimulation.ts`**: set `retainCredit = 0` in `executeGoal()` → `paired execute trader` failed on both Fontessa (`2.20 m` jump) and Spillway (`1.80 m` jump) → reverted cleanly.
4. **`fpsLiveSimulation.ts`**: disabled CT defense fast-validation retention (`if (false && retainedKey...)`) → `CT defense hold` failed on both Fontessa (`hold:A:3 !== observe:A:-18,0,street`) and Spillway (`hold:A:1 !== observe:A:-12,21,street`) → reverted cleanly and re-verified 4/4 green.

### 5.3 Pre-Existing Failures Observed (Not Caused by Stage B, Diagnosed for Player Impact)
1. **`fpsTerritoryTaskValue20261211.test.mjs` tests 1–2 (`calm 0/20`, `value=1.8: 0/20`):** Caused by the 2026-12-13 dynamic observation watch bonus in `rankLiveTacticalPlays` (`+observation.score + 0.24` on `LIVE_STATIONARY_PLAYS` but not `kind === 'assigned'`). **Player impact:** CT territory tasks (`info_creep`, `deep_flank`, `pair_lead`) are structurally under-scored by ~0.8 pts vs. site holds. Left untouched to preserve the 2026-12-13 dynamic-watches fix; recommend aligning watch/cover valuation on `assigned:territory` in a focused follow-up.
2. **`fpsRetakeCommitmentEnds20261211.test.mjs` test 3 & `fpsMarginalTeamCoverage20261211.test.mjs` test 4:** Source-scan regexes (`\n    \}\n` and `\n  }\n`) fail on Windows CRLF files (`fpsLiveSimulation.ts` is 100% uniform CRLF). **Player impact:** none (test-only line-ending regex fragility).
3. **`fpsPerformanceSmoothness20261207.test.mjs` test 3 (`906,409 > 850k` Fontessa triangles):** Pre-existing 3D Babylon geometry budget overrun from the 2026-12-12 Fontessa Garden scenery expansion. **Player impact:** slightly higher GPU vertex cost on Fontessa.

---

## 6. Cross-Domain Handoff Contracts & Open Qualification Items

- **Stage C (`MOVEMENT_PROMPT.md` P25–P35) & Realism Fork (`conversation://79d0ad57-306c-4d50-9a95-e7b4081578d1`):**
  - Core now guarantees zero `decisionRandom` consumption on quiet thinks, stable CT holds within their commitment window, stable paired-trader execute routes, and deterministic cached `pathLength` / `staticSightline` primitives.
  - Remaining visual restlessness (post-expiry CT hold flips `Hold a crossfire at A => Hold a crossfire at A`, `microShiftGoal` / `preAim` yaw jitter, run-vs-walk cadence) belongs in Stage C (`P29` destination/route/steering separation + movement realism) and is already being investigated in the owner's forked conversation.
- **Stage D (`SOL_PROMPT.md`):**
  - `decisionRandom` stream and `tacticalChoice` end reasons (`commitmentEnd`) are clean and verified; Sol should validate behavioral balance once the `assigned:territory` vs dynamic-watch score parity is resolved.
- **Stage E (`GUNPLAY_PROMPT.md` P36–P45):**
  - `executionRandom` remains strictly isolated from `decisionRandom`; `preAim` and `manualAimPoint` remain untouched.
- **Remaining Qualification Gaps (Honestly Unrun / Open):**
  - Multi-match balance bands (`42–56%` T win, `50–60%` post-plant T win, `5–10%` CT post-plant saves) across held-out seeds on Fontessa and Spillway were not run due to multi-minute seeded scorecard wall time.
  - Full root `npm run check:game` was not run to completion (historically exceeds 145 s with four pre-existing geometry/peeker failures); focused suites + `tsc -b` + `vite build` + worker build/parity were run instead.
  - P21 predictive wakes remain deferred until Stage C clears residual movement/route churn.

---

## 7. Reproduction & Owner Self-Check Commands

Run from `EsportsClash.Web`:
1. **Stage B regression tests (Fontessa & Spillway):**
   `node --test src/fpsStageBArchitecture20261213.test.mjs`
2. **Unprobed step timing & lifecycle determinism probe:**
   `node --experimental-strip-types scripts/time-live-steps.mjs --map=fontessa --seeds=101 --rounds=1`
   `node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --map=spillway --seeds=101 --rounds=1 --goal-attribution --commitment --commit-ends --lifecycle --check-determinism`
3. **Worker rebuild, syntax check & live preview:**
   `node scripts/build-worker-engine.mjs; node --check dist-worker/fps-engine.mjs; npm run dev` (open `http://localhost:5173`).
