# Real-CS2 Match Scoring, HLTV-Calibrated Player Rating & Gate-Free Polish (2026-12-02)

## Purpose & Reference Grounding

Built directly on top of the locked 2026-12-01 gate-free **Freedom + Lawful Information** baseline (`docs/fps-side-priorities-20261201.md`), this pass adds an actual-CS2-grounded scoring system and targeted gate-free polish calibrated against:

1. **Parsed Tier-1 CS2 pro demo (`C:\Users\User\Documents\Code Projects\cs2-demo-analysis\demos\match.dem`, PARIVISION vs. FlyQuest, `de_inferno`, 30 live rounds):**
   - `6.3` kills/round, `44.4%` HS kills, `92.3` ADR/player, `8.9` utility ADR/player, `56.7%` plant rate, `64.7%` post-plant T win (`11/17`), `0/10` man-down CT defuses, `29.4%` CT post-plant saves (`5/17`), `87.8%` CT far-retake sprint, `22.9%` far-retake knife, `26.9% / 20.8%` T/CT traded deaths, `4.97 m` median carrier-to-ally distance, `0` isolated carrier deaths.
2. **Tier-1 CS2 LAN multi-match distributions (HLTV Rating 2.1/3.0 & Leetify/Scope.gg):**
   - `46–50%` T win, `55–65%+` post-plant T win, `68–74%` KAST, `76–82` ADR (`85–95+` stars), `0.68–0.74` KPR, `0.65–0.70` DPR, `1.00` Rating anchor (5 sub-ratings: Kill, anti-save-farming Survival, Damage, KAST, Impact), `42–52%` HS%, `12–18` utility ADR, `20–27%` trade rate, `260–500 ms` time to damage.

All scoring is strictly **pure measurement** — zero situational behavioral gates were added.

---

## Changes Shipped

1. **CS2 Rating & 7-Pillar Match Realism Scorecard (`EsportsClash.Web/src/fps/fpsCs2Scoring.ts`, `EsportsClash.Web/scripts/score-cs2-realism.mjs`):**
   - `computeCs2PlayerRating(input)` — HLTV 2.1/3.0-calibrated rating anchored at `1.00` for Tier-1 pro averages (`KAST=70%, KPR=0.68, DPR=0.67, Impact=1.00, ADR=78`), with anti-save-farming `savedLostRounds` survival discounting, `score100`, and `S/A/B/C/D` grades.
   - `CS2_PRO_BENCHMARKS` & `scoreCs2MatchRealism(metrics)` — 7-pillar `0–100` scorecard (`Side & Round Balance 15%`, `Post-Plant & Objectives 15%`, `Trading, KAST & Cohesion 15%`, `Economy & Retake/Save EV 15%`, `Gunplay & Engagements 15%`, `Utility Impact & Safety 15%`, `Movement, Pace & Stability 10%`) with smooth `cs2BandScore()` and ranked `weakestMetrics` polish targets.
   - Automated benchmark CLI: `node --experimental-strip-types scripts/score-cs2-realism.mjs --maps=fontessa,spillway --seeds=101,202 --rounds=8`.
2. **Real CS2 Stats Wired Into Simulation, Evaluator & Broadcast HUD (`fpsLiveImpact.ts`, `fpsLiveSimulation.ts`, `fpsLiveProEvaluator.ts`, `FpsLiveBroadcast.tsx`):**
   - Extended `LiveImpact` with `kastRounds`, `multiKillRounds`, `clutchesWon`, `utilityDamage`, `enemiesBlinded`, and `savedLostRounds` (defaulted safely to `0` for older replays).
   - Tracked HE/incendiary damage in `damage()`, enemy flashes `>= 0.5 s` in `stepGrenades()`, 3 s KAST trades, multi-kills, `1vX` clutches, and lost-round saves in `finishRound()` before `evaluateProRound()`.
   - Upgraded `evaluateProRound()` with optional 4th argument `cs2StatsByPlayer` (preserving full 3-arg compatibility) to attach `cs2Rating`, `kastPct`, `adr`, and `utilAdr` on `LivePlayerProReview` and blend mechanical craft (72%) with CS2 round impact (28%).
   - Surfaced **CS2 Rating**, **KAST**, **ADR**, and **Util Dmg** inside the lazy collapsible `"Player impact beyond kills"` table in `FpsLiveBroadcast.tsx` (zero cost while collapsed).
3. **Gate-Free Combat, Flash & Retake Polish (`fpsLiveSimulation.ts`):**
   - **Stare fixes:** Removed the `< 45 m` cap on visible targets in `inImmediateFight()` (cancels Spillway long-range grenade pin pulls); extended `precisionOpening` first-shot brake to all firearms (stops pistol/SMG opening strafes above `liveShotSpeedLimit`); added `allyBlockingShot()` lateral-offset sidestepping at combat speed (`Clearing the firing lane`); cleared stalled/exposed `p.peek` returns when `p.peek.home` is no longer cover.
   - **Flash EV & safety:** Weighted `recon_flash`, `entry_pop_flash`, `support_entry_flash`, and execute flashes by lawful sight/habit/danger evidence; aligned ally pre-checks to `LIVE_UTILITY_RULES.flashRadius` (`13 m`); removed premature `entryTeammate.watchPoint = burst` before flash release; tightened moving/peeking ally safety clearance (`6.5 m`) while preserving stationary warned entry pop-flashes (`3.2 m`).
   - **CT Trading, HE reach & retake grouping:** Allowed post-plant CT retakers to share `sameCtSite` trade-swing eligibility across pre-plant `defenseHome` sites; raised CT double-swing spacing/range to match real Fontessa/Spillway lanes (`14.5 m` duo, `30–42 m` contact); widened HE throw candidate reach (`24–24.5 m`) to match HE flight physics; anchored defuser `retakeWaitUntil` to entering the `< 22 m` staging perimeter instead of across the map.

---

## Baseline vs. Final Scorecard (`score-cs2-realism.mjs`, `seeds=101,202`, `rounds=8`)

| Pillar / Metric | Fontessa Baseline → **After** | Spillway Baseline → **After** |
|---|---:|---:|
| **Overall CS2 Realism Score** | `82.5/100 (A)` → **`88.4/100 (S)`** | `76.5/100 (A)` → **`78.9/100 (A)`** |
| **Combined 2-Map Score** | `79.5/100` → **`83.7/100`** (`+4.2`) | — |
| **Avg HLTV-style Rating** | `0.96` → **`1.06`** | `0.99` → **`1.04`** |
| **Side & Round Balance** | `65.0` → **`67.7`** | `66.7` → **`66.7`** |
| **Post-Plant & Objectives** | `73.2` → **`98.8`** | `53.0` → **`70.4`** |
| **Trading, KAST & Cohesion** | `82.4` → **`92.0`** | `79.0` → **`78.4`** |
| **Economy & Retake/Save EV** | `100.0` → **`100.0`** | `100.0` → **`91.3`** |
| **Gunplay & Engagements** | `99.0` → **`100.0`** | `93.2` → **`93.6`** |
| **Utility Impact & Safety** | `69.7` → **`67.3`** (`flash 9.1% -> 21.7%`) | `51.3` → **`63.7`** |
| **Movement, Pace & Stability** | `91.5` → **`95.2`** | `100.0` → **`92.8`** |
| **Top Stares** | Eliminated `Counter-strafing` (`32 -> 0`) | Eliminated `Clearing lane` (`38 -> 0`) & `Incendiary pin` (`29 -> 0`) |

---

## Verification

- **Unit & break-tested regression suite:** `EsportsClash.Web/src/fpsCs2Scoring20261202.test.mjs` (`6/6` pass; break-tested against disabled `saveFarmDiscount` — confirmed test 2 fails — and strengthened `inImmediateFight` long-sightline check to `68 m`).
- **Full FPS test verification:** `149 / 149` pass across all 16 FPS suites (`fpsCs2Scoring20261202`, `fpsSidePriorities20261201`, `fpsLiveBrain`, `fpsLiveOpportunityScenarios`, `fpsLiveOpportunityDefense`, `fpsLiveExecuteOpportunity`, `fpsLiveFlankOpportunity`, `fpsSpatialAwareness`, `fpsRoundResponsibilities`, `fpsFontessaMidroundAndBridge20261130`, `fpsEngineUpgrades20261119`, `fpsHumanAiDecisions20261122`, `fpsBombFreedomAndSpray20261130`, `fpsFreeMovementPlaybookComms20261130`, `fpsPathSearch`, `fpsTacticalEmergence`).
- **Builds (post-final-edit):** `npx tsc -b`, `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, and root `npm run build` (`vite build`) all pass cleanly.
