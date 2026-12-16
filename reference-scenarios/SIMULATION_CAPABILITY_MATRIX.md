# Simulation Capability Matrix

**Baseline:** `HEAD` `563ff463` + staged workspace on `main` | **Active Map Scope:** Fontessa only  
**Sources:** Cross-domain source audit (`EsportsClash.Web/src/fps/`), `probe-decision-lifecycle.mjs` (8 rounds), `score-cs2-realism.mjs` (12 rounds), `validate-reference-scenarios.mjs` (isolated fixtures, counterfactuals, 10-seed diversity, 10-round match).

---

## Domain Summary Tally (68 Unique Capabilities)

| Domain | Total | `SUPPORTED` (incl. S/Det) | `PARTIAL` (incl. P/Disc) | `GATED` (incl. G/Part) | `DISCONNECTED` (incl. D/Part) | `DETERMINISTIC` | `MISSING` |
|---|---:|---:|---:|---:|---:|---:|---:|
| **A. Macro Decision-Making** | 11 | 4 | 5 | 0 | 1 | 0 | 1 |
| **B. Micro Decision-Making** | 9 | 2 | 6 | 1 | 0 | 0 | 0 |
| **C. Movement & Environment** | 9 | 1 | 6 (5 + 1 P/Disc) | 0 | 0 | 1 | 1 |
| **D. Gunplay & Mechanics** | 10 | 5 (4 + 1 S/Det) | 3 | 2 (1 + 1 G/Part) | 0 | 0 | 0 |
| **E. Utility Intelligence** | 8 | 5 | 2 | 0 | 0 | 0 | 1 |
| **F. Information & Comms** | 3 | 1 | 1 | 0 | 0 | 0 | 1 |
| **G. Personalities & Psychology** | 3 | 1 | 1 (`P/Disc`) | 0 | 1 (`D/Part`) | 0 | 0 |
| **H. Economy & Resources** | 6 | 4 | 1 | 0 | 0 | 0 | 1 |
| **I. Objective Intelligence** | 6 | 4 | 2 | 0 | 0 | 0 | 0 |
| **J. Ruleset & Economy Format** | 3 | 1 | 1 | 0 | 0 | 0 | 1 |
| **Total** | **68** | **28** | **28** | **3** | **2** | **1** | **6** |

---

## Domain A — Macro Decision-Making

| ID | Capability | Status | Reference Rounds | Source Evidence (`EsportsClash.Web/src/fps/`) | Fontessa Runtime Validation | Primary Gap / Bottleneck | Roadmap |
|---|---|---|---|---|---|---|---|
| `CAP-A01` | Dynamic executes & site selection | **PARTIAL** | M1-R1, M1-R6, M3-R12, M5-R29 | `fpsLiveSimulation.ts:2354-2792, 6683-7211`; `fpsLiveCooperativePlan.ts:786-1159` | `T execute: 28` (`orderToFirstResponse` p50 `0.47s`), `executeToPlantPct: 55.6%`, `takeCoordinationPct: 16.7%`, `T abandonments: 27` in 8 rounds | `flank_pinch` & `trade_support` coop tasks never transition past `accepted`; `tacticalScores` argmax narrows defaults | `RM-P0-2`, `RM-P0-3` |
| `CAP-A02` | Split-group shared readiness signals | **PARTIAL** | M1-R1, M1-R6, M3-R12, M5-R29 | `fpsLiveSimulation.ts:2470-2506, 2528-2529, 3038-3051`; `fpsLiveCooperativePlan.ts:1020-1057` | `takeMultiEntryPct: 33.3%`, `takeCoordinationPct: 16.7%` | `updateExecute` skips non-utility tasks (`:2528-2529`); `midSplitId` uses 1-way timer (`:2500`) | `RM-P0-3` |
| `CAP-A03` | Mid-round execute cancellation & restructuring | **PARTIAL** | M1-R2, M1-R6, M2-R12, M2-R19, M3-R11, M5-R9, M5-R29 | `fpsLiveSimulation.ts:196-219, 6799-6800, 7055-7138`; `fpsLiveOpportunities.ts:218-226` | `failedEntryMolly`: `callerSawFire: 0/6`, `keptAttackingA: 6/6`; `probe` `abandonments: 27` in 8 rounds | `s.delayed` fire check uses caller-only `observablePoint`; `s.delayed` charges `0` direct penalty on `execute`/`split` | `RM-P1-1`, `RM-P0-1` |
| `CAP-A04` | Cleared-zone inference ("inference from absence") | **SUPPORTED** | M1-R6, M1-R10, M2-R5, M3-R17, M5-R6 | `fpsLiveInfluenceMap.ts:118-191`; `fpsLiveTacticalMind.ts:229-342`; `fpsLiveOpportunities.ts:197-236, 339-349`; `fpsLiveTerritory.ts:505-606` | `intelConfSweep`: `freshSight 2/4`, `staleSound 2/4` reinforce/rotate | Minor: `refreshTeamTerritoryZones` reads ticking actor `p.intel` instead of `tacticalIntel` | `RM-P2-1` |
| `CAP-A05` | T-side fake executes (movement & utility) | **DISCONNECTED** | M1-R5, M1-R19, S36 | `fpsLiveOpportunities.ts:244-257`; `fpsLiveSimulation.ts:6847-6854, 7090-7111, 8006-8038, 9332-9789` | `10-round match`: `fakeCalls: 0`; `fakeExecute` inspection confirms `decide()` ignores `mode:'probe'`/`order.point` | Attacker `decide()` never routes `responders` to `fakeSite`; `fake_*` utility fires only if already `<28 m` | `RM-P1-1` |
| `CAP-A06` | CT fake interpretation & anchor restraint | **SUPPORTED** | M1-R5, M1-R19, M2-R17, M3-R17, M5-R23 | `fpsLiveOpportunities.ts:325-363`; `fpsLiveSimulation.ts:5746-5863, 6784-6792` | `ctStaleCallLockPct: 0%` in scorecard | Non-firm rotations check `rotationHesitation` & anchor guard (`responderPool`) cleanly | `RM-P0-2` |
| `CAP-A07` | Defensive rotations & fallen-site response | **SUPPORTED** | M1-R1, M1-R13, M2-R11, M5-R15 | `fpsLiveSimulation.ts:6292-6347, 5818-5822, 6251-6260` | `ctRotationResponsePct: 27.3%`; `orderToFirstResponse` CT rotate p50 `0.57s` | Works end-to-end with `fallenAnswered` anti-loop guard | `RM-P0-3` |
| `CAP-A08` | CT own-economy site stacking (eco/force) | **MISSING** | M1-R3 | `fpsLiveSimulation.ts:1128-1139, 1221-1223`; `fpsLiveTactics.ts:202-233`; `fpsLivePlays.ts:68-75` | `lowBuyDef`: `12/12` CT eco/force rounds gave `retake_setup: 4, mid_push: 3, standard: 2, stack_a: 1, stack_b: 1, aggressive_banana: 1` | `startRound` picks `defenseSetup` before `buyLiveTeam`; `liveDefenseWeights` reads enemy eco, never own CT eco | `RM-P1-2` |
| `CAP-A09` | Cross-round opponent adaptation & setup variety | **PARTIAL** | M1-R15, M1-R20, M2-R6, M3-R9, M3-R15, M3-R20, M5-R25 | `fpsOpponentPatterns.ts:120-197`; `fpsLiveTactics.ts:109-233`; `fpsLiveSimulation.ts:8986-8990` | `macroVarietyCount: 10`, `tacticalOptionDiversity: 86` | `4/5` `fpsOpponentExpectations` dead; `tacticalPatterns`/`opponentHabits` leak past R16 swap; setup argmax & no-repeat ban; playbooks frozen | `RM-P2-1`, `RM-P0-2` |
| `CAP-A10` | Numerical advantage management (5v3 / 4v2) | **PARTIAL** | M1-R9, M1-R21, M1-R23, M2-R11, M2-R22, M5-R22, S21 | `fpsLiveOpportunities.ts:319-320`; `fpsLiveSimulation.ts:8990-8991, 9030`; `fpsLiveSidePriorities.ts:356-360, 590-602` | `manAdv5v3`: `containCalls: 6/6` (0 contacts); `manDownIsolatedDeathPct: 75%` in scorecard | `!(advantage>=2 && enemies>=2)` guard bypassed whenever `ctx.forecast` is passed (`fpsLiveOpportunities.ts:319-320`) | `RM-P1-2` |
| `CAP-A11` | Dynamic mid-round role reassignment | **SUPPORTED** | M2-R10, M4-R9, M4-R17, S35 | `fpsRoundResponsibilities.ts:107-292`; `fpsLiveSimulation.ts:936-1040, 14808-14815` | `refreshRoundDuties` ran `1,184` times in 8 rounds (`p50: 0.40ms`); `escortId` & `hp<60` handoffs live | SMG vs rifle role differentiation in `scoreFpsDuty` is mild (`+0.15` only) | `RM-P2-3` |

---

## Domain B — Micro Decision-Making

| ID | Capability | Status | Reference Rounds | Source Evidence (`EsportsClash.Web/src/fps/`) | Fontessa Runtime Validation | Primary Gap / Bottleneck | Roadmap |
|---|---|---|---|---|---|---|---|
| `CAP-B01` | Corner-checking & common/off-angle prioritization | **PARTIAL** | M1-R2, M1-R14, M3-R2, M5-R1 | `fpsLiveSimulation.ts:10216-10246, 12908-12927`; `fpsLiveMap.ts:914-930` | `UNVERIFIED` (corner-skip rate not isolated separately) | `12908` gated to `decision === 'prepare'`; `10216` gated to `entry`; `clearAngles` lacks common vs rat-corner priority | `RM-P2-2` |
| `CAP-B02` | Trading, trade distance & trade swings | **SUPPORTED** | M1-R1, M1-R7, M2-R1, M2-R8, M2-R21, S33 | `fpsLiveSidePriorities.ts:782-815, 918-954, 1028-1071`; `fpsLiveSimulation.ts:4984-5014, 9664-9775, 14696-14765` | `tTradedPct: 12.2%`, `ctTradedPct: 10.3%`, `T follow` p50 `1.53s` | Works via real ETA/sightline scoring; choke jams & `executeGoal` goal jumps degrade conversion | `RM-P0-1`, `RM-P2-3` |
| `CAP-B03` | Double peeking (reactive vs synchronized) | **PARTIAL** | M5-R24, S32 | `fpsLiveSimulation.ts:5696-5708, 10304-10345, 14334-14388` | Reactive `Double-swing` observed in `probe` (`10304`) | Reactive off ally shot/damage works; proactive 2-man countdown double-peek missing | `RM-P3-2` |
| `CAP-B04` | Crossfire setup & bait-and-switch | **PARTIAL** | M1-R11, M2-R1, M2-R17, M3-R5, M5-R1 | `fpsSpatialAwareness.ts:33-67`; `fpsLiveSimulation.ts:5041-5049, 10064-10079, 10303-10345` | `Bait-and-switch crossfire swing` reversals observed (`probe`) | Crossfire (`~82°`) supported; reactive `<62 HP` `baitSwitch` works, proactive `baitAndSwitch` tendency unused | `RM-P3-2`, `RM-P0-2` |
| `CAP-B05` | Post-engagement / post-kill repositioning | **PARTIAL** | M1-R4, M1-R22, M2-R4, M3-R16, M5-R3 | `fpsLiveSimulation.ts:6081-6092, 10084-10105, 10545-10568, 13912-13927` | Observed in live play (`10084` one-and-done, `13912` bolt duck) | Post-kill one-and-done (`>=4.2 m`) & smoked-AWP swap work; AWP *miss* only ducks `0.55–1.25s`, then `quietHoldKeep` can re-hold same angle | `RM-P0-2`, `RM-P2-2` |
| `CAP-B06` | Disengagement & low-HP survival | **SUPPORTED** | M1-R22, M2-R10, M3-R1, M3-R6, M5-R2, S26, S39 | `fpsLiveSidePriorities.ts:61-107, 725-774`; `fpsLiveSimulation.ts:5019-5052, 5839-5863, 10037-10081` | `lowHpDisengage`: `4/4` triggers; `Disengaging` top-stare bucket (`16/15`) | Works across cover retreats, `anchorFallback`, and `keepAimOnRetreat` | `RM-P2-2` |
| `CAP-B07` | Lurker activation & hold-fire trigger discipline | **GATED** | M1-R17, M2-R7, S30, S38 | `fpsLiveSimulation.ts:3250-3312, 4968-4982, 9951-9978`; `fpsLiveTiming.ts:115-137`; `fpsLivePunish.ts:63-82` | `UNVERIFIED` in live match; confirmed by inspection | `checkTriggerDiscipline` only holds `0.05–0.35s` for headshot lineup — cannot let unaware enemy walk past unshot; CT flank reads invalid `'lurkTiming'` key (`:9964`) | `RM-P2-2`, `RM-P1-3` |
| `CAP-B08` | Flank awareness & counter-flank watching | **PARTIAL** | M5-R5, M5-R20, S31 | `fpsLiveTacticalMind.ts:481-482`; `fpsLiveTiming.ts:254-264`; `fpsLiveSimulation.ts:3053-3056, 9141-9220` | `UNVERIFIED` | `zoneTimingGapCaution()` is disconnected; no post-plant rear-flank timer/watcher | `RM-P2-1`, `RM-P2-2` |
| `CAP-B09` | Teammate assistance (plant/defuse vs reload/fallback cover) | **PARTIAL** | M1-R24, M3-R16, M5-R4, M5-R21 | `fpsLiveSimulation.ts:9083, 9310-9318, 9358, 9433-9439, 10064-10079` | `droppedBomb` guards `238` ticks; plant/defuse cover verified | Plant/defuse/bomb-pickup cover supported; **covering a reloading teammate & full-HP fallback lane cover MISSING** | `RM-P2-2` |

---

## Domain C — Movement and Environmental Interaction

| ID | Capability | Status | Reference Rounds | Source Evidence (`EsportsClash.Web/src/fps/`) | Fontessa Runtime Validation | Primary Gap / Bottleneck | Roadmap |
|---|---|---|---|---|---|---|---|
| `CAP-C01` | Accel, decel, friction & weapon-weight run speeds | **PARTIAL** | M1-R18, M3-R1 | `fpsLiveMovement.ts:4-9, 717-730`; `fpsLiveSimulation.ts:13100` | `equipmentSweep`: `LIVE_RUN_SPEED = 4.1` shared across `ak47`, `mp9`, `glock` | Linear velocity ramps without friction curve; all firearms run at identical `4.1 m/s`; `LIVE_JUMP_SPEED` dead | `RM-P2-3` |
| `CAP-C02` | Counter-strafing & movement-accuracy coupling | **PARTIAL** | M1-R18, M5-R3 | `fpsLiveSimulation.ts:5164-5188, 12010-12044, 12166, 13652-13676`; `fpsLiveMovement.ts:717-750` | `counterStrafePct: 80.45%` in scorecard | Braking is a synthetic decel boost (`34..76 m/s²`) on `wish={0,0}` when `p.target` live—no opposing-key drift/overshoot | `RM-P2-3`, `RM-P1-4` |
| `CAP-C03` | Walk, run, crouch (fatigue/headroom) & jump physics | **SUPPORTED** | M1-R17, M5-R6, S37 | `fpsLiveMovement.ts:239-379, 445-551`; `fpsLiveSimulation.ts:5368-5412, 11830-11877, 12226-12336` | `blockedMovePct: 1.47%` | Sound threshold `>2.5 m/s`, crouch fatigue/dwell, headroom, air-tuck, anti-bhop recovery all wired | `RM-P1-5` |
| `CAP-C04` | Fontessa verticality (perches, crates, shortcuts, drops) | **PARTIAL / DISCONNECTED** | M2-R8, M5-R17 | `fpsLiveMap.ts:60-129, 216-232, 944-977, 1604-1610`; `fpsLiveSimulation.ts:9214, 9825, 11914-11968, 12756-12792` | `verticalityAudit`: `0` climbable patches, `1` shortcut, `2/9` broken `approach[0]`, `1` unreachable perch, `midDesk` `5.93m` eye bug; 10-round match: `3/7` perches landed | `actorSolids`/`supportHeight` block multi-tier `1.72m` crates; `perchGoal` zeros `stuckFor` (`:12789`) causing retry loops | `RM-P1-5` |
| `CAP-C05` | Two-player physical teammate boosting | **MISSING** | M3-R7, S05, S06 | `fpsLiveMap.ts:223-232, 1234-1245`; `fpsPlayerTendencies.ts:210`; `fpsLiveSimulation.ts:5368-5412` | `verticalityAudit`: `liveBoostSpots: 0` | Zero actor-on-actor vertical support, zero boost tasks/reservations/retries, `boostSeeking` unused | `RM-P3-1` |
| `CAP-C06` | Failed movement / jump detection & abandonment | **PARTIAL** | M5-R17 | `fpsLiveSimulation.ts:12168-12197, 12369-12393, 12558-12574, 12756-12792` | 10-round match: `perchJumpsAttempted: 7, perchJumpsLanded: 3` (`4` failed) | `travelShortcut` & `vaultDrop` recover/abort, **but `perchGoal` has no timeout/retry cap & zeroes `stuckFor`** | `RM-P1-5` |
| `CAP-C07` | Dynamic navigation & trajectory smoothness | **PARTIAL** | M1-R23, M3-R11, S25 | `fpsLiveMap.ts:541-803`; `fpsLivePlanning.ts:404-441`; `fpsLiveSimulation.ts:5414-5432, 13106-13117` | `goalReversalsPerRound: 30.75`, `T quietGoalChanges/min: 9.67`, `stuckEpisodes: 0` | `findPathsFrom` disables relaxation (`:797`); `liveCoverRoute` re-kinks corridors; abrupt `{0,0}` stops | `RM-P2-3`, `RM-P0-1` |
| `CAP-C08` | Choke congestion, collision avoidance & trade blocking | **PARTIAL** | M1-R15, M2-R21, S33 | `fpsLiveSimulation.ts:5053-5096, 11683-11829, 12024, 12121-12157, 12883-12893` | `ctRetakeTrickleRatePct: 75%`; `Resolving teammate traffic`: `9.1s` in 8 rounds | `learnedContactMotion` `<1.52m` reactive-only and bypassed in peek/combat/util (`:11685`); no predictive flow separation | `RM-P2-3` |
| `CAP-C09` | Spawn slot variation & rollout timing | **DETERMINISTIC** | M3-R4, S34 | `fpsLiveSimulation.ts:1156-1167`; `fpsLiveSimulationCore.ts:461-532` | `spawnCheck`: `identicalSpawnCoords: true, identicalFreezeDelays: true` over 5 rounds | Fixed `slot`-based spawn coordinates & `freezeDelay = slot * 0.08` every round | `RM-P0-2` |

---

## Domain D — Gunplay and Mechanical Uncertainty

| ID | Capability | Status | Reference Rounds | Source Evidence (`EsportsClash.Web/src/fps/`) | Fontessa Runtime Validation | Primary Gap / Bottleneck | Roadmap |
|---|---|---|---|---|---|---|---|
| `CAP-D01` | Reaction time, acquisition, turn latency & sensitivity | **SUPPORTED / DETERMINISTIC** | M5-R16, S25 | `fpsLiveSimulation.ts:8565-8617`; `fpsLiveAim.ts:24-95`; `fpsLivePunish.ts:89-92` | `timeToFirstDamageP50Ms: 500ms`, `staresPer100Engagements: 3.36` | Profiled bots have `reactionVariation = 1` (`:8614`); `0.50x * 0.62x = 0.31x` stacked discount on passive holds | `RM-P1-4` |
| `CAP-D02` | Manual crosshair motor aim, tracking & overshoot | **SUPPORTED** | M1-R18, M5-R24 | `fpsLiveGunplay.ts:79-180, 770-787`; `fpsLiveSimulation.ts:5199-5274` | `whiffRatePct: 0.31%`, `hsKillPct: 60%` | `p.flickOvershoot` / `detailedAimYaw` disconnected from gun duels (active via `stepLiveManualAim`) | `RM-P1-4` |
| `CAP-D03` | First-shot accuracy, spread & unsettled movement errors | **GATED** | M1-R18, M5-R3 | `fpsLiveSimulation.ts:5289-5307, 13652-13676, 13839-13844`; `fpsLiveMovement.ts:743-750` | `whiffRatePct: 0.31%`, `hsKillPct: 60%`, `rifleStrings`: `54` 1-shot / `89` 2–4 / `11` 5+ | `liveAccurateShotReady` hard-blocks moving/unsettled precision shots `>8 m`; `input` jitter is yaw-only (`:13844`) | `RM-P1-4` |
| `CAP-D04` | Recoil, spray control, cadence & persistent trigger | **SUPPORTED** | M1-R18, M5-R3 | `fpsLiveGunplay.ts:474-723`; `fpsLiveSimulation.ts:5220-5282, 13738-13906` | `rifleStrings` (10 rounds): `54 / 89 / 11` (35% single, 58% burst, 7% spray) | 2026-12-14 `heldInput` + Q-learned cadence wired | `RM-P4-1` |
| `CAP-D05` | Smoke occlusion, target loss & LKP smoke spam | **SUPPORTED** | M1-R18, M3-R10, M5-R19, S11 | `fpsLiveBrain.ts:297-385`; `fpsLiveSimulation.ts:8561-8585, 10858-10965` | `smokeSpam`: `7` shots into smoke in 6 seeds (`isDefuseProbe` + LKP spam) | `flags.throughSmoke` never passed by `applyShotHit` (indirectly guarded by `visible()`) | `RM-P1-4` |
| `CAP-D06` | Surface penetration & intentional wallbangs | **GATED / PARTIAL** | M5-R7, S03 | `fpsLiveSimulation.ts:10891, 10906, 13959-13981`; `fpsLiveMap.ts:382-386` | `wallbangGate`: `solidId: "mid-window-furniture-bench"`, `intentionalWallbangFired: false` | Ballistics penetrate `bulletPenetration > 0`, but `:10891` blocks LKP wallbangs without smoke/peek; no multi-wall or caliber scaling | `RM-P1-4` |
| `CAP-D07` | Lawful kill recognition vs hidden state leakage | **PARTIAL** | M1-R18, M3-R10, M5-R7 | `fpsLiveSimulation.ts:8526, 13678-13765, 14182, 14519, 14626, 14784-14834` | Verified by source trace (`damage()` + `perceive()`) | `damage()` wipes targets/focus/intel/counts immediately before `killCues`; `perceive()` reads true `t.hp < 40` (`:8526`); `tradeRefPoint` leaks unseen killer pos; `followUpKills` bug (`:14182`) | `RM-P0-4` |
| `CAP-D08` | Flash blindness, dodge & partial-blindness degradation | **PARTIAL** | M1-R18, M5-R8, S08 | `fpsLiveSimulation.ts:1349-1360, 3926-3943, 4274-4302, 4400, 4457-4468` | `teamFlashPct: 6.25%`, `flashAchievedPct: 56.25%` | Binary `blinded >= 0.2` cutoff — no continuous partial-blindness aim/vision degradation | `RM-P1-4` |
| `CAP-D09` | Weapon switching, reload vulnerability & punishment | **SUPPORTED** | M5-R21, S24 | `fpsLiveSimulation.ts:3858-3870, 5097-5132, 6174-6182, 10275-10300, 11032-11143` | `weaponSwitches/min: T 8.91, CT 5.66`; `Drawing weapon` top-stare `46` | `reloadSilent` unused; holstered sidearm auto-refills silently out of combat (`:4450`) | `RM-P2-2` |
| `CAP-D10` | Weapon-specific combat (AWP no-scope, shotgun, knife) | **PARTIAL** | S22, S23 | `fpsLiveSimulation.ts:4832-4850, 11159-11236, 13771-13835, 13966, 14062` | `UNVERIFIED` in 10-round sample (`noScope`/`knife` rare events) | Snipers/SMGs/pistols/knife well differentiated; shotguns fire single ray (`:14062`); **collateral multi-body trace MISSING** (`:13966`) | `RM-P3-2` |

---

## Domain E — Utility Intelligence

| ID | Capability | Status | Reference Rounds | Source Evidence (`EsportsClash.Web/src/fps/`) | Fontessa Runtime Validation | Primary Gap / Bottleneck | Roadmap |
|---|---|---|---|---|---|---|---|
| `CAP-E01` | Dynamic utility selection, physics & conservation | **SUPPORTED** | M3-R8, M4-R8, M4-R19, M5-R27 | `fpsSmokePlanner.ts:362-431`; `fpsUtilityBrain.ts:400-504`; `fpsUtilityPackage.ts:82-174`; `fpsLiveSimulation.ts:1766-1788, 7698-8448` | `utilityThrownPerRound: 9.08`, `earlyTSmokeGradeAvg: 72.4` | `LIVE_AUTHORED_SMOKE_LINEUPS` disconnected; `smokeRandom` deterministic per `(round, score, mapId)` | `RM-P0-3`, `RM-P4-1` |
| `CAP-E02` | Flash assistance, pop-flash sync & accidental team flash | **SUPPORTED** | M1-R1, M2-R9, M4-R5, M5-R8, S07, S08 | `fpsLiveSimulation.ts:3384-3574, 3926-3943, 8453-8467, 12995-13048`; `fpsUtilityBrain.ts:873-940` | `flashAchievedPct: 56.25%`, `teamFlashPct: 6.25%`, `flashToEntryMs: 2,967 ms` | Flash sync timing works but `flashToEntryMs` (`2,967 ms` vs `<=900 ms` ideal) lags entry arrival | `RM-P0-3`, `RM-P2-3` |
| `CAP-E03` | Smoke deployment, volumetric occlusion & smoke pushes | **SUPPORTED** | M1-R18, M3-R10, M5-R16, S12, S13 | `fpsLiveBrain.ts:297-385`; `fpsLiveSidePriorities.ts:113-169`; `fpsLiveSimulation.ts:578-615, 9575-9592, 13060-13097` | `smokeAchievedPct: 34.7%` (`earlyTProtectedSmokePct: 31.6%`, `earlyCtDelaySmokePct: 10%`) | Physics & pushes work; `smokeAchievedPct` (`34.7%` vs `72%` ideal) & `executeUtilityPct` (`11.1%`) low | `RM-P0-3`, `RM-P4-1` |
| `CAP-E04` | Defensive utility layering (molly + smoke + flash) | **PARTIAL** | M1-R15 | `fpsLiveSimulation.ts:7837-8423` | `incendiaryAchievedPct: 21.1%` | Single-actor deconfliction (`!fireAt`, `!smokeAt`) exists; no multi-actor CT pre-plant cooperative utility sequencer | `RM-P2-2` |
| `CAP-E05` | Utility reactions (escape molly, wait fade, dodge flash) | **SUPPORTED** | M1-R6, M2-R16, M3-R8, M4-R19 | `fpsLiveSimulation.ts:2093-2112, 4262-4302, 8951-8966, 10265-10272, 12970-13097` | `T Waiting out incendiary: 6.83s` (`probe`) | Escape fire, wait-out barrier, and visual flash-dodge all run live | `RM-P1-1` |
| `CAP-E06` | Deliberate utility baiting (drain enemy grenades) | **MISSING** | S10 | `fpsUtilityPurpose.ts:23` (`'UTILITY_BAITING'` literal only) | `0` occurrences | Unused enum literal; no deliberate grenade-baiting play exists | `RM-P3-2` |
| `CAP-E07` | Counter-utility, utility kills & exhaustion improvisation | **SUPPORTED** | M1-R4, M4-R8, M5-R19, S09, S40 | `fpsLiveSimulation.ts:3848-3975, 7650-7657, 8096-8423`; `fpsLiveExecuteOpportunity.ts:40-74` | `utilExhaust`: `0 -> 1` contact execute, `0 -> 3` plants; `heAchievedPct: 36%` | Smoke-on-fire, HE-on-smoke, counter-flash, and `damage_he` finishing work cleanly | `RM-P4-1` |
| `CAP-E08` | Cancellation of utility prep on changing conditions | **PARTIAL** | M1-R6, M5-R4 | `fpsLiveSimulation.ts:3672-3769, 4736-4737, 8937, 8953, 10382, 14642` | `utilityCancelBy`: `34` cancels across 8 rounds (`cancelPrep: 8`, `releaseUtilityPreparation: 21`, `decide: 5`) | Cancels on combat/fire/ally hazard/blast/trade, **not** when targeted enemy dies/moves or `abandonTeamPlan` cancels order | `RM-P2-2` |

---

## Domain F — Information and Communication

| ID | Capability | Status | Reference Rounds | Source Evidence (`EsportsClash.Web/src/fps/`) | Fontessa Runtime Validation | Primary Gap / Bottleneck | Roadmap |
|---|---|---|---|---|---|---|---|
| `CAP-F01` | Individual vs shared knowledge, confidence & decay | **SUPPORTED** | M1-R7, M1-R10, M2-R5, M3-R13, M5-R6 | `fpsLiveIntel.ts:46-152`; `fpsLiveSimulation.ts:4329-4349, 6156-6203, 8468-8560` | `872` reports delivered in 8 rounds; `mean: 0.62s`, `p95: 0.83s` | Source-specific decay, growing uncertainty radius, and negative-evidence shifting work; `tacticalBeliefFor` lags actor's own firsthand sight | `RM-P2-1` |
| `CAP-F02` | Comms delays, skill-based misinterpretation & conflicting calls | **PARTIAL** | M1-R5, M1-R7, M1-R19, M2-R19 | `fpsLiveSimulation.ts:5746-5766, 6669, 6873-6874, 8705-8709`; `fpsOpponentPatterns.ts:109-116` | `reportDeliveredToDecideSeconds` p50 `0.13s–0.17s`; `preCommsCommitmentWipes: 0` | `order.readyAt` uniform for all allies (no lurker lag); `reviseTeamPlan` adds zero delay (`stale_revision` bypassed); no false/missed site callouts | `RM-P0-3` |
| `CAP-F03` | Remote fallen-weapon / dropped-resource team callout | **MISSING** | M4-R4 | `fpsLiveSimulation.ts:10139-10168` | `UNVERIFIED` | `decide()` only scavenges personally `visiblePoint` dropped guns, never teammate-reported rifles | `RM-P2-1`, `RM-P3-2` |

---

## Domain G — Personalities, Specialties, and Psychology

| ID | Capability | Status | Reference Rounds | Source Evidence (`EsportsClash.Web/src/fps/`) | Fontessa Runtime Validation | Primary Gap / Bottleneck | Roadmap |
|---|---|---|---|---|---|---|---|
| `CAP-G01` | Personality, 6 attributes & 226 tendencies differentiation | **PARTIAL / DISCONNECTED** | M1-R8, M1-R12, M1-R23, M2-R18 | `fpsSkillProfile.ts:35, 42`; `fpsPlayerTendencies.ts:98-419`; `fpsIdentity.ts:96-111`; `fpsPersonality.ts` | `temperament`: `composure = 0.5` across all `ICE_COLD` & `VOLATILE` actors (`ICE_COLD` `probe=15/coord=39` vs `VOLATILE` `probe=29/coord=25`) | `5` channels (`composure`, `resilience`, `concentration`, `stamina`, `adaptability`) hardcoded to `0.5`; `5` invalid tendency keys (`lurkTiming`, `tempoControl`, `tradeSupport`, `retakeCommitment`, `aggression`) return `0.5`; `50` unused catalog keys; `fpsPersonality.ts` chemistry frozen | `RM-P1-3` |
| `CAP-G02` | Cross-round setback & win/loss streak psychological response | **DISCONNECTED / PARTIAL** | M1-R9, M1-R12, M2-R18, M2-R23, M3-R9 | `fpsLiveSimulation.ts:873-880, 1104, 4136, 8968-8970, 14464, 15017`; `fpsDetailedExecution.ts:27-35` | `temperament`: `round2StartSetback = [0,0,0,0]` after injecting `0.6`; 10-round match: `maxRoundStartSetback = 0` | `tickFpsMentalState` runs in 22s post+freeze (`:4136`), wiping `setback` to `0.0` before `startRound` (`callerMental`); `winStreak: 0` hardcoded (`:8969`); `earlyDeath`/`economicTrouble` triggers missing | `RM-P1-3` |
| `CAP-G03` | Clutch, low-HP, low-clock & match-point pressure | **SUPPORTED** | M1-R12, M1-R24, M2-R23, M5-R26 | `fpsLiveAttributes.ts:14-16`; `fpsDetailedExecution.ts:21-24`; `fpsLiveSimulation.ts:8996, 10193-10215` | `clutch1v3`: `1/4` T win, `2/4` plants; 10-round match: `0/10` 1vX wins | `livePressure`, `liveScorePressure`, and `isHighStakesRound` work; `composure = 0.5` weakens individual contrast | `RM-P1-3` |

---

## Domain H — Economy and Resource Management

| ID | Capability | Status | Reference Rounds | Source Evidence (`EsportsClash.Web/src/fps/`) | Fontessa Runtime Validation | Primary Gap / Bottleneck | Roadmap |
|---|---|---|---|---|---|---|---|
| `CAP-H01` | Full / force / eco / partial buys & utility budgeting | **SUPPORTED** | M1-R2, M2-R3, M4-R1..M4-R22 | `fpsLiveEconomy.ts:16-219`; `fpsLiveEconomyRead.ts:17-238` | `economy` pillar: `95.3/100` in scorecard; `T`: `8 full / 1 eco / 1 pistol`, `CT`: `6 full / 2 half / 1 eco / 1 pistol` | Clean priority order (armor -> 1st kit -> utility -> upgrades -> sidearm) | `RM-P3-3`, `RM-P4-1` |
| `CAP-H02` | Coherent team buy drops & mid-round handoffs | **SUPPORTED** | M4-R5, M4-R12, M4-R22 | `fpsLiveEconomy.ts:102-110, 152-178`; `fpsLiveSimulation.ts:1995-2186, 4094-4126, 4623-4731` | `Dropping flash/smoke` observed in `probe` (`12.8s` + `4.3s`) | Freeze-time buy handoffs & mid-round low-HP/AWP/utility transfers active | `RM-P4-1` |
| `CAP-H03` | Mid-round / post-round weapon recovery & upgrades | **SUPPORTED** | M1-R3, M2-R2, M2-R15, M4-R2, M4-R14, M4-R21, S27 | `fpsLiveSimulation.ts:4551-4593, 5498-5573, 10139-10168` | `UNVERIFIED` separate count | `tryScavengeWeapon` + `recoveryValue` + `stepPostRound` all work | `RM-P2-1` |
| `CAP-H04` | Denying enemy access to fallen weapons | **MISSING** | M2-R20, M4-R6 | `fpsUtilityPurpose.ts:25` (`'EQUIPMENT_DENIAL'` unused) | `0` occurrences | No logic to grab-and-toss, guard, or HE away a fallen enemy gun | `RM-P3-2` |
| `CAP-H05` | Save decisions (T & CT), split-save & save hunting | **SUPPORTED** | M1-R8, M2-R16, M4-R5, M4-R11, M4-R20, S28 | `fpsLiveSidePriorities.ts:314-475`; `fpsLiveSimulation.ts:2936-2958, 3172-3221, 5457-5473, 8986-8991` | `timeSweep`: `1,558` save ticks at 14s; `ctPostPlantSavePct: 40%` | Pre-plant, post-plant, split-save, and save hunting work (`ctPostPlantSavePct` needs tuning toward `5–10%`) | `RM-P4-1` |
| `CAP-H06` | Equipment-dependent positioning & cross-round carryover | **PARTIAL** | M1-R4, M2-R14, M4-R9, M4-R14, M4-R17 | `fpsLiveSimulation.ts:1148-1152, 8773-8784`; `fpsSpatialAwareness.ts:248-275` | `equipmentSweep`: `ak47`/`mp9`/`glock` all picked `17.11m` hold on A | Carryover works (quirks: no separate helmet, `$150` ammo restock, all nades drop on death); argmax hold selection flattens gun differences on A | `RM-P0-2`, `RM-P3-3` |

---

## Domain I — Objective Intelligence

| ID | Capability | Status | Reference Rounds | Source Evidence (`EsportsClash.Web/src/fps/`) | Fontessa Runtime Validation | Primary Gap / Bottleneck | Roadmap |
|---|---|---|---|---|---|---|---|
| `CAP-I01` | Bomb carrier protection, escort & advance vs pack | **SUPPORTED** | M3-R3, M4-R16 | `fpsLiveSimulation.ts:1003-1017, 1259-1263, 9360-9439`; `fpsLiveSidePriorities.ts:482-544` | `carrierMedAllyDistM: 7.43 m`, `carrierIsolatedDeathRatePct: 30.8%` | Works continuously; carrier deaths stem from high-tempo pushes & escort travel | `RM-P0-1` |
| `CAP-I02` | Dropped bomb recovery & perimeter cover | **SUPPORTED** | M2-R7, M5-R10, M5-R22, S14, S15 | `fpsLiveSimulation.ts:9333-9356, 13134-13138, 14859-14872`; `fpsLivePlanning.ts:187-213` | `droppedBomb`: `4/4` pickups, `238` guard ticks, `2/4` post-recovery plants | Works end-to-end | `RM-P4-1` |
| `CAP-I03` | Plant location, interrupted plant retry & fake plant | **SUPPORTED** | M2-R12, M5-R4, M5-R12, S17, S18 | `fpsLivePlanning.ts:24-40`; `fpsLiveSimulation.ts:811-819, 13127-13238`; `fpsLiveBrain.ts:13-27` | `T Planting: 17.8s`, `plantRatePct: 41.7%` | Plant cover, threat interrupt, retry, and `0.45s` fake plant all wired | `RM-P4-1` |
| `CAP-I04` | Fake defuses (tap & hear-movement stop), smoke defuse & ninja | **PARTIAL** | M5-R11, M5-R19, S01, S02, S19 | `fpsLiveSimulation.ts:13251-13341, 13432-13481`; `fpsLiveBrain.ts:271-285` | `CT Defusing: 10.0s` (`probe`) | Tap-fake, hear-movement stop, and smoke defuse work; **pre-plant stealth on-site ninja hide MISSING** | `RM-P3-2` |
| `CAP-I05` | Retake feasibility, defuse coverage & save/retake flips | **PARTIAL** | M1-R16, M1-R24, M4-R18, M5-R18, S29 | `fpsLiveSimulation.ts:1834-1934, 2797-3006, 5311-5320, 6965-7012, 9223-9327` | `retake2v3`: `4/4` initial retake, `0/4` CT wins; scorecard: `75%` trickle, `0%` retake coord; `saveToRetake: 0` in 10 rounds | Feasibility math & save<->retake state machine work (`updateBombEscape` clears slightly before `readyAt`), **but multi-CT retake synchronization fails heavily in live execution**; delayed retake flank wiped on plant (`:13389`) | `RM-P0-3`, `RM-P2-2` |
| `CAP-I06` | Post-plant discipline, time expiry & objective-over-chase | **SUPPORTED** | M1-R11, M3-R1, M4-R20, M5-R30, S16 | `fpsLiveSidePriorities.ts:238-267, 823-875`; `fpsLiveSimulation.ts:4375, 4432-4435, 8739-8751, 9141-9220` | `objectives` pillar: `80.8/100`; `Play time`: `7` transitions | Plant/defuse urgency overrides duels & suppresses late chases cleanly | `RM-P4-1` |

---

## Domain J — Match Ruleset & Economy Format Parity

| ID | Capability | Status | Reference Rounds | Source Evidence (`EsportsClash.Web/src/fps/`) | Fontessa Runtime Validation | Primary Gap / Bottleneck | Roadmap |
|---|---|---|---|---|---|---|---|
| `CAP-J01` | CS2 MR12 format (13 wins, R13 halftime, R25+ OT) | **MISSING** | M1-R13/24, M2-R12/13, M4-R12/13/22/23, M5-R12/13/23..30 | `fpsLiveSimulationCore.ts:333-335`; `fpsLiveSimulation.ts:1074-1076, 1221`; `fpsLiveEconomy.ts:31`; `fpsOfficialLiveMatch.ts:34, 177` | `rulesetCheck`: `regulationWinTargetR1: 16`, `otWinTargetR31: 19` | Engine hardcodes MR15 (`16` to win, R16 swap, R31+ OT) | `RM-P3-3` |
| `CAP-J02` | MR3 overtime resets & 3-round half carryover | **SUPPORTED** | M5-R25..M5-R30 | `fpsLiveSimulation.ts:1075-1076, 1146-1152, 15139`; `fpsLiveSimulationCore.ts:333-335` | `rulesetCheck`: `otWinTargetR31: 19, R37: 22` | Works cleanly for MR3 OT (`$10,000` reset every 3 rounds) on R31+ | `RM-P3-3` |
| `CAP-J03` | CS2 economy constants (`$16k` cap, `$1400` loss 1, `$800` plant, helmet, 1-nade drop) | **PARTIAL** | M4-R1, M4-R3, M4-R6, M4-R16 | `fpsLiveSimulation.ts:13374, 14402, 14501-14518, 15131-15137`; `fpsLiveEconomy.ts:10, 116` | Verified in source | `$10k` cap, loss bonus starts at `$1,900`, `$450` plant-loss bonus, single armor value (no separate helmet), all nades drop on combat death | `RM-P3-3` |
