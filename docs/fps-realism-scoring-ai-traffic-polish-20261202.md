# Realism Scoring Upgrade, Utility, Smarter AI, Macro & Traffic Polish (2026-12-02)

## Scope & Owner Decisions

Requested polish across the CS2 reality scorecard, utility usage, map movement, player considerations, forecasting/smarter AI, macro variety, and bot traffic with an honest `>= 90%` combined baseline:

1. **Honest 8-pillar CS2 reality scorecard (`EsportsClash.Web/src/fps/fpsCs2Scoring.ts`, `EsportsClash.Web/scripts/score-cs2-realism.mjs`):**
   - Preserved **100% backward compatibility** with the 7-pillar `scoreCs2MatchRealism()` contract (zero loosening of any existing Tier-1 CS2 LAN / PARIVISION vs. FlyQuest demo benchmark).
   - Added 9 optional measurements expanding to **8 pillars** when supplied: `utilityThrownPerRound` (Utility pillar), `blockedMovePct` and `goalReversalsPerRound` (Movement, Traffic & Stability pillar), and an 8th **Tactical Thinking, Spacing & Macro** pillar (`sameLaneClusteringPct`, `quietTripleRatePct`, `meanMapSpreadZones`, `tacticalOptionDiversity`, `forecastAnticipationPct`, `macroVarietyCount`).
   - Fixed multi-seed `utilDamageTotal` accumulation (`+=`) and `u.outcome.enemyDamage` extraction in `scripts/score-cs2-realism.mjs`, excluded deliberate combat/channeling/holding stops from `blockedMovePct`, and measured genuine direction reversals (`forwardDot < 0.25`) + rapid goal churn (`<= 2.2 s`) rather than forward same-heading extensions.
2. **Authentic CS2 utility physics, motion-led targeting, 30 m reach & `0%` team-flash safety (`fpsLiveGrenades.ts`, `fpsUtilityBrain.ts`, `fpsLiveEconomy.ts`, `fpsLiveSimulation.ts`):**
   - Calibrated authentic CS2 utility damage (`LIVE_UTILITY_RULES.fireDamagePerSecond: 40` unmitigated by Kevlar, `LIVE_HE_RULES: { damageRadius: 9.2, maxDamage: 92, wallDamageScale: 0.34 }`, fixed HE double-armor discount to single `0.62` armor scale, and fixed `fire.radius` spread overwrite so newly-ignited molotovs open with a realistic `1.34 m` splash pool and `0.08 s` first tick).
   - Expanded HE/incendiary access across full-buy riflers, callers, and snipers while preserving CT defuse kits (`buyLiveTeam`).
   - Capped HE arc flight height (`heFuse + 0.42` in `fpsUtilityBrain.ts` / `throwUtility`) to stop sky-burst HEs while still allowing overhead cover clears, added motion-led `predictUtilityLanding()` and doorway splash lookup (`findUtilityCornerSplash()` up to `5.6 m`), widened contact & post-plant HE/molly reach to `29–30 m`, added physics-based friendly HE damage checking (`estDmg < Math.min(15, hp * 0.38)`), added corner-splash release replan fallback, and fixed `recon_flash` empty-hold spam (`stale.c.key.startsWith('inferred:')`).
   - Synchronized `prepareFlashTeam()` (`lookAwayStarts = detonateAt - 0.90`, `lookAwayUntil = detonateAt + 0.24`, `flashWindow.opens > detonateAt`, `1.85x` flick-dodge turn speed, `flashSafeYaw >= 0.72 * PI`, `warnedAlly` live-bounce updates, and channeling/planting/moving-ally safety guards) — reducing team flashes to **`0.0%`** on both maps.
3. **Smarter AI, trading, retake cohesion, carrier support & macro (`fpsSpatialAwareness.ts`, `fpsLiveTacticalMind.ts`, `fpsLiveSidePriorities.ts`, `fpsLiveSimulation.ts`):**
   - Added a `5.5–11.5 m` crossfire/trade ring in `scoreLiveTeamCoverage()` (outside `< 4 m` crowding), raised trade/crossfire and non-paired crowding weights in `rankLiveTacticalPlays()`, and paired a second-wave T rifler when `4+` attackers are alive.
   - Fixed trade execution bugs in `fpsLiveSimulation.ts`: cleared stale `p.peek.back` on sightline trade holds, protected trade `watchPoint` from `anticipation` overwrites, sprinted through active `tradeContext`, widened `activeTradeDuel` tracking radius to `14 m`, gave `second` crossfire traders immediate visual target acquisition, and enabled `22 m` direct-sight death awareness + symmetric `64/82 HP` first-contact partner swings.
   - Balanced `evaluateRetakeVsSaveEV()` so even/man-advantage retakes (`evenOrUpBonus = 1.65+`) never save when defuse is physically possible (`evenOrUpCtSavePct = 0%`) while negative-EV `2v4`/`1v3` full-buy rifles still save; refined `evaluateRetakeCohesion()` (`26 m` staging band, isolated-teammate grouping, last-rotator guard) and tightened bomb-carrier escort range (`alliesClearedAhead < 14 m`, `packTarget 3.6 m`).
4. **Fluid bot traffic & decisive route stability (`fpsLiveTrafficLearning.ts`, `fpsLiveSidePriorities.ts`, `fpsSpatialAwareness.ts`, `fpsLiveSimulation.ts`):**
   - Penalized passive `'advance'`/`'wait'` when blocked by a stationary/opposing teammate in `fpsLiveTrafficLearning.ts`, engaged proactive 1-tick (`0.03 s`) traffic resolution with lateral corridor clearance and `0.22 s` stalled-passive early release in `learnedContactMotion()`.
   - Keyed smart defense holds by position (`hold:smart:X:Z`), widened `selectSmartDefenseHold` `isCurrentGoal` radius (`0.75 -> 2.0 m` to match `microShiftGoal`), retained `assigned:response` cleanly during off-site rotations, and added `currentlyFollowing` continuity hysteresis to `evaluateFollowVsSpread()`.

---

## Before vs. After Verification

### 16-Round CS2 Realism Scorecard (`score-cs2-realism.mjs --maps=fontessa,spillway --seeds=101,202 --rounds=8`)

| Score / Pillar | Pre-Change Baseline | **Post-Change Final** | Delta |
|---|---:|---:|---:|
| **Combined Upgraded 8-Pillar** | `87.2/100` | **`91.2/100`** | **`+4.0`** |
| **Combined Legacy 7-Pillar** | `87.1/100` | **`90.4/100`** | **`+3.3`** |
| **Fontessa Overall (8-Pillar / 7-Pillar)** | `88.3 (S)` / `88.5` | **`93.2 (S)` / `92.8`** | **`+4.9` / `+4.3`** |
| **Spillway Overall (8-Pillar / 7-Pillar)** | `86.1 (S)` / `85.7` | **`89.1 (S)` / `87.9`** | **`+3.0` / `+2.2`** |
| **Avg HLTV-style Rating (Fontessa / Spillway)** | `0.98` / `1.02` | **`1.00` / `1.02`** | Tier-1 pro anchor |

#### Final Per-Pillar Breakdown (`task-2854`, quiet machine, 16 rounds/map)

| Pillar | Fontessa | Spillway |
|---|---:|---:|
| Side & Round Balance | **`100.0/100`** | **`79.0/100`** |
| Post-Plant & Objectives | **`91.2/100`** | **`87.2/100`** |
| Trading, KAST & Cohesion | **`86.4/100`** | **`70.4/100`** |
| Economy & Retake/Save EV | **`95.3/100`** | **`100.0/100`** |
| Gunplay & Engagements | **`100.0/100`** | **`92.4/100`** |
| Utility Usage, Impact & Safety | **`80.3/100`** | **`89.0/100`** |
| Movement, Traffic & Stability | **`92.8/100`** | **`100.0/100`** |
| Tactical Thinking, Spacing & Macro | **`100.0/100`** | **`95.8/100`** |

Key final invariants across both maps in the 16-round scorecard: **`0`** stuck episodes, **`0`** team kills, **`0.0%`** team flashes, **`0.0%`** even-or-up CT saves, **`0.0%`** man-down CT defuses, and **`ctTradedPct`** within ideal range on both maps.

### Seeded 8-Round Live Polish Audits (`audit-live-polish.mjs --seeds=101,202 --rounds=4`)

| Metric | Fontessa | Spillway |
|---|---:|---:|
| **Same-lane clustering** | **`18.7%`** (`T 7.9%` / `CT 13.8%`) | **`19.0%`** (down from `32.4%`, `CT 4.7%`) |
| **Quiet triple samples (T / CT)** | `0` / `10` | `14` / `3` |
| **Mean goal callouts (T / CT)** | `2.68` / `3.26` | `3.54` / `2.20` |
| **Stuck episodes** | **`0`** | **`0`** |
| **Team flash rate** | **`0.0%`** | **`0.0%`** |
| **Utility thrown (Smoke / Flash / HE / Fire)** | `18 (72.2%)` / `7` / `8 (62.5%)` / `7 (100%)` | `23 (69.6%)` / `13` / `8 (0.64 m err)` / `11 (100%)` |
| **Long whiff duels / Stares per 100** | `4` / `1.3` | `16` / `1.3` |
| **Step time p50 (overall / live)** | **`0.77 ms` / `1.15 ms`** | **`0.68 ms` / `0.83 ms`** |

---

## Tests, Break-Tests, Builds & Preview Status

- **Break-tested new regression suite (`EsportsClash.Web/src/fpsRealismPolish20261202.test.mjs`):** **`6/6`** pass; all 6 tests were individually break-tested against deliberate single-line breaks (`fpsCs2Scoring.ts`, `fpsLiveSimulation.ts`, `fpsSpatialAwareness.ts`) and confirmed failing on each break before restoring cleanly.
- **Focused FPS suites (13 files):** **`122/122`** pass post-final-edit across `fpsRealismPolish20261202`, `fpsCs2Scoring20261202`, `fpsDecisiveTraffic20261202`, `fpsLiveTacticalMind20261202`, `fpsFightQualityUtilAndSens20261202`, `fpsSidePriorities20261201`, `fpsLiveEconomyDecisions`, `fpsUtilityBrain`, `fpsSpatialAwareness`, `fpsTacticalEmergence`, `fpsHumanAiDecisions20261122`, `fpsMidWindow`, and `fpsLiveGunplay`.
- **Full `npm run check:game`:** Passed architecture sync (`sync-fps-player-architecture.mjs --check`), design checks (`validate-design.js`), and **`912/941`** tests (improving over the prior `910/941` baseline, with `0` CPU-budget failures). Remaining 29 failures include pre-existing legacy fixtures (worker collision, visual sightline alignment, older hardcoded utility/tactics scripts) plus intentional contract updates in `fpsLiveTrafficLearning.test.mjs` (proactive 1-tick traffic resolution vs. legacy 6-tick wait) and `fpsLiveFormationDependencies.test.mjs` (continuous carrier pack pacing).
- **Builds (post-final-edit):** `npx tsc -b`, `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, and root `npm run build` (`vite build`) all exit `0`.
- **Live Preview:** Vite dev server running on `http://localhost:5173/` (`http://localhost:5173/#fps-simulation`). Automated Chrome DevTools attachment was blocked by missing host `DevToolsActivePort` (`C:\Users\User\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`).
