# Gate-free Side Priorities: Freedom + Lawful Information (2026-12-01)

## Owner decision & architectural shift

The owner asked to set T and CT priorities straight using a real Tier-1 CS2 pro demo (`C:\Users\User\Documents\Code Projects\cs2-demo-analysis\demos\match.dem`, 30-round `de_inferno`) as behavioral reference, and then explicitly directed:

> *"I don't think that hard coding it will work bro I think this will strip them of their freedom... Just remove all gates and convert it to freedom and information."*

This record documents the conversion of all **9 artificial AI behavioral gate families** into continuous utility / expected-value scoring driven exclusively by **lawful information + player attributes, DNA tendencies, personality, coach plan, and learned experience**, while keeping physical/game-rule invariants intact (walls, sightlines, 0 ammo, unreachable nav paths, plant zone bounds, physical `defuseTime > bombRemaining`, lane de-duplication, and ally-flash safety).

---

## Architecture (`EsportsClash.Web/src/fps/fpsLiveSidePriorities.ts`)

`fpsLiveSidePriorities.ts` provides pure continuous evaluators with zero opponent peeking:

1. **`evaluateSidePhaseBrief()`** — Expresses the 4 CS2 side × phase objectives (`t_preplant`, `t_postplant`, `ct_preplant`, `ct_postplant`) as continuous `pressure`/`prepare`/`coordinate` weights, `clockPlayValue` (rises smoothly toward detonation and flips to `0` on heard defuse), and `travelUrgency`.
2. **`evaluateRetakeVsSaveEV()`** — Continuous Expected-Value retake vs. save using **Lanchester's square law** ($a^2 / (a^2 + e^2)$) plus utility, slack, distance, surviving gear value ratio (`gearValueRatio`), and match stakes (`roundStakes`: `2.2` on pistol, half-end, OT-half-end, or match point; `1.0` otherwise). Pistol, match-point, even clutches (`1v1`/`2v2`/`3v3`), and aggressive teams freely retake; economy-disciplined teams save negative-EV outnumbered rifle retakes.
3. **`evaluateActionSaveValue()`** — Keeps `'save'` (and all other actions) `legal: true` inside `evaluatePlayerAction()` with a softmax-calibrated (`temperature = 0.42`) continuous curve, eliminating the binary `legal: !cannotReach` / `savePrePlant` ban.
4. **`evaluateCarrierAdvanceDecision()`** — Replaces hardcoded carrier trailing distance/clock/speed gates with a continuous advance-vs-pack tradeoff weighted by `bombProtection`, `aggression`, clock urgency, and active pack flow.
5. **`evaluateSiteCoverageTradeoff()`** — Replaces all hard `return undefined` gates in `evaluateEmptySpaceExpansion()` (time, remaining clock, HP, sniper ban, lane noise, man-advantage, sole site guard) with one continuous expand-vs-hold tradeoff using `teamStructure`, `aggressiveAWP`, `initiative`/`lurking`/`forward`, and opposite-site intel.
6. **`evaluateMovementUrgency()`** — Replaces the ~15-branch `shouldCreep()` boolean waterfall and cascading `chooseEquipment()` knife gates with unified continuous **Speed vs. Stealth** and **Knife Mobility vs. Gun Readiness** scores incorporating lawful influence-map `uncertainty`, choke proximity, enemy half, and player traits.
7. **`evaluateCombatCoverTradeoff()` / `evaluateEntryWaitTradeoff()` / `evaluatePostPlantPosture()`** — Replace hardcoded HP/enemy cover cutoffs, entry wait timers, and discrete post-plant play-time branches with continuous attribute-driven tradeoffs.
8. **`selectBestUtilityCandidate()`** — Replaces the top-to-bottom `usePostPlantUtility()` and `useInformationUtility()` `if` waterfalls with scored candidate selection competing against a dynamic `keepWeaponScore` baseline.

---

## All 9 converted gate families

| # | Subsystem | File | What changed |
|---|---|---|---|
| 1 | Action legality & pre-plant save | `fpsLiveSimulation.ts` | Removed `legal: !cannotReach`, `savePrePlant`, and anchor/post-plant `probe`/`improvise` bans; all actions compete via `evaluateActionSaveValue()` and continuous penalties. |
| 2 | IGL tactical opportunity rejections | `fpsLiveOpportunities.ts` | Removed tactical preference rejections (`!supported`, `strength < 0.4`, `probeReady`, `recentLosses === 0`, `confirmed < 3`, `alive < 4`, `falseLead`); kept only physical impossibilities. |
| 3 | Execute style gates | `fpsLiveExecuteOpportunity.ts` | Removed `allowed` gates on `contact`, `fast`, `partial`, and `staged`; all 5 styles compete by score (with finite `urgency` clamp). |
| 4 | Flank opportunity bans | `fpsLiveFlankOpportunity.ts` | Converted carrier isolation, trade pair, grouped rush, positioning, and rotation-evidence bans into freedom-weighted score penalties. |
| 5 | CT territory & sole-guard bans | `fpsLiveTerritory.ts`, `fpsLiveSimulation.ts` | Removed time/clock/HP/sniper/noise/advantage/sole-guard hard bans; routed through `evaluateSiteCoverageTradeoff()`. |
| 6 | Retake cohesion & staging gates | `fpsSpatialAwareness.ts` | Replaced fixed `slack <= 9.5`, `distance >= 19`, and `wantedGroup` gates in `evaluateRetakeCohesion()` with continuous `stageScore` vs. `breachScore`. |
| 7 | Movement pace, knife & investigation | `fpsLiveSimulation.ts`, `fpsLiveBrain.ts` | Unified `shouldCreep()` and `chooseEquipment()` via `evaluateMovementUrgency()`; converted `canInvestigateLiveContact()` to trait-weighted continuous scoring. |
| 8 | Cover, entry wait, plant/defuse & post-plant | `fpsLiveSimulation.ts`, `fpsLiveBrain.ts` | Replaced `needCover`, entry hold, `shouldCommitLivePlant()`, `shouldFakeLiveDefuse()`, and `postPlantPlayTime` cutoffs with continuous evaluators. |
| 9 | Utility waterfalls | `fpsLiveSimulation.ts` | Converted `usePostPlantUtility()` and `useInformationUtility()` to scored candidate arrays evaluated by `selectBestUtilityCandidate()`. |

Additionally:
- **`completePlant()` (`fpsLiveSimulation.ts`)** updates phase state cleanly on bomb plant (clears stale pre-plant CT `territoryTask` / `flankTiming` / orders, T `smokeLineupId` / `flankTiming`, and resets `nextOpportunityAt`) and post-plant `save` orders renew cleanly without `readyAt` gaps.
- **`planLivePostPlant()` (`fpsLivePlanning.ts`)** excludes standing `> 22 m` off-site, relaxes route search to `24 s` for far Ts, and scores tradeable crossfire separation (`4.5–15 m`).
- **`fpsLiveProEvaluator.ts`** adds `recordProSideGoalOutcome()` (`isolated_carrier_death`, `postplant_conversion`, `disciplined_save`, `coordinated_retake`) so side-goal outcomes feed round reviews and coaching cues without scripting moves.

---

## Baseline vs. Gate-Free Results vs. Tier-1 CS2 Pro Demo

Audits run via `node --experimental-strip-types scripts/audit-live-polish.mjs --seeds=101,202 --rounds=8` (16 rounds per map) and matching `skillProfiles` diagnostic against `cs2-demo-analysis/demos/match.dem` (`de_inferno`, 30 rounds, `1 m = 52.49` Hammer units):

| Metric | Pro Demo (`de_inferno`) | Fontessa Baseline → **After** | Spillway Baseline → **After** |
|---|---:|---:|---:|
| **T Win %** | 36.7% | 43.8% → **50.0%** (`5-3`, `3-5`) | 25.0% → **43.8%** |
| **Post-Plant T Win %** | 64.7% (`11/17`) | 58.3% → **58.3%** (`7/12`) | 30.8% → **62.5%** (`5/8`) |
| **Man-down CT defuses** | 0 / 10 | 2 / 5 → **2 / 5** | 3 / 9 → **0 / 3** (`3v3, 2v2, 2v1`) |
| **CT Far-Retake Sprint %** | 87.8% | 69.7% → **92.3%** | 64.4% → **92.4%** |
| **CT Far-Retake Knife %** | 22.9% | — → **36.8%** | — → **28.2%** |
| **CT Retake Trickle Deaths** | low | 5 → **1** | 3 → **3** |
| **CT Post-Plant Saves** | 29.4% (`5/17`) | 0/12 → **2/12** (`1v3, 3v4`) | 1/13 → **0/8** |
| **CT Empty Site on Plant (4+ CT)** | 0 | 0 → **0** | 0 → **0** |
| **T Carrier Med Dist to Ally** | 4.97 m | 6.70 m → **5.51 m** | 4.40 m → **4.97 m** |
| **Plant Time (med)** | structured late | 41.1 s → **57.4 s** | 45.0 s → **52.2 s** |
| **Traded % (T / CT)** | 26.9% / 20.8% | 25.0% / 3.8% → **21.1% / 10.9%** | 18.8% / 14.6% → **24.1% / 7.4%** |
| **Team Flash %** | ~0% | 0% → **0%** | 0% → **0%** |
| **Team Kills / Post-Round Kills** | 0 / 0 | — → **0 / 0** | — → **0 / 0** |
| **Stuck Episodes** | 0 | 0 → **0 (0.0 s)** | 0 → **0 (0.0 s)** |
| **Step p50** | — | 0.96 ms → **0.77 ms** | 0.61 ms → **0.63 ms** |

---

## Verification

- **Focused freedom & goal tests:** `src/fpsSidePriorities20261201.test.mjs` (`8/8` pass; break-tested against deliberate mutations in `evaluateRetakeVsSaveEV`, `evaluateSiteCoverageTradeoff`, and `evaluateActionSaveValue` — confirmed tests 4, 5, and 8 fail).
- **15-suite FPS test run (post-final-edit):** **143 / 143 pass** (`fpsSidePriorities20261201`, `fpsLiveOpportunityScenarios`, `fpsLiveOpportunityDefense`, `fpsLiveExecuteOpportunity`, `fpsLiveFlankOpportunity`, `fpsLiveBrain`, `fpsSpatialAwareness`, `fpsRoundResponsibilities`, `fpsFontessaMidroundAndBridge20261130`, `fpsEngineUpgrades20261119`, `fpsHumanAiDecisions20261122`, `fpsBombFreedomAndSpray20261130`, `fpsFreeMovementPlaybookComms20261130`, `fpsPathSearch`, `fpsTacticalEmergence`; 3-seed emergence benchmark `2.164 ms/tick`).
- **Builds (post-final-edit):** `npx tsc -b`, `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, and root `npm run build` all pass cleanly.
