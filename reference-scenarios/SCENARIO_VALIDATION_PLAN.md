# Scenario Validation Plan

**Active Map Scope:** Fontessa only (`AGENTS.md`, 2026-12-14)  
**Primary Harness:** `EsportsClash.Web/scripts/validate-reference-scenarios.mjs` (isolated diagnostic harness; zero production edits)  
**Companion Tools:** `EsportsClash.Web/scripts/probe-decision-lifecycle.mjs`, `EsportsClash.Web/scripts/score-cs2-realism.mjs`

---

## 1. Validation Principles & No-Hardcoding Guardrails

1. **Test physics strictly; test decisions as properties and distributions (`AGENTS.md`):** Never assert a single forced outcome (`"CT must win retake"`, `"bot must save on seed 101"`). Assert legal invariants, monotonic directional shifts across counterfactuals, and multi-seed outcome variety.
2. **Lawful information parity:** Isolation tests verify identical pre-cue behavior across different hidden opponent states (`hp = 1` vs `100`, unseen death vs alive).
3. **No score-matching or highlight quotas:** Full-match evaluation checks emergent distributions (round duration variance, site variety, mid-round adaptation, utility impact, trade rates, save/retake ratios, absence of degenerate loops)—never whether simulated scores reproduce `13–11` or `16–14`.
4. **Determinism & zero probe interference:** Any telemetry extension must reproduce un-instrumented seed hashes bit-for-bit (`--check-determinism`).

---

## 2. Repeatable CLI Commands (from `EsportsClash.Web/`)

```powershell
# 1. Fast isolated fixtures + counterfactuals + 10-seed diversity + 10-round sample (~10 min)
node scripts/validate-reference-scenarios.mjs

# 2. Full-match autonomous evaluation (MR15 / MR12 runs across seeds 101 & 202)
node scripts/validate-reference-scenarios.mjs --full

# 3. Decision lifecycle, churn, comms latency, coop tasks & determinism
node scripts/probe-decision-lifecycle.mjs --map=fontessa --seeds=101,202 --rounds=4 --goal-attribution --commitment --reassessment --commit-ends --lifecycle --forecast --coop-plan --opportunity --check-determinism --json

# 4. Competitive realism scorecard (scale --seeds to >=30 for stage qualification)
node scripts/score-cs2-realism.mjs --maps=fontessa --seeds=101,202 --rounds=6 --json
```

---

## 3. Isolated Controlled Fixtures (`FX-01` – `FX-12`)

Every fixture initializes only legal state on Fontessa, preserves normal simulation clocks and perception rules, and leaves outcomes unprescribed.

| Fixture ID | Harness Name | Initial State | Observed Properties & Acceptance Signal | Recorded Baseline (`2026-12-14`) |
|---|---|---|---|---|
| **`FX-01`** | `clutch_1v3` | 1 T (bomb, AK-47) at Mid vs 3 CTs (A/B/spawn, M4A1-S), `55 s` left | Multiple distinct end reasons across seeds; plants & kills occur organically without forced win | `4 seeds`: `1/4` T win, `2/4` plants, `1` kill, `3` distinct reasons |
| **`FX-02`** | `retake_2v3` (+ `save_2v3_pick`) | 2 CTs (1 kit, smoke+flash) at staging vs 3 Ts at A, `35 s` bomb fuse | Initial retake vs save rates; save-to-retake reversal when 1 T falls (`SV-02`); trickle gap `< 5 m` (`ctRetakeTrickleRatePct < 22%`) | `4 seeds`: `4/4` initial retake, `0/4` CT wins, `0/4` defuses (`scorecard`: `75%` trickle, `0%` retake coord) |
| **`FX-03`** | `failed_entry_molotov` | 5v5, T entry dead at A entry, CT molotov blocking A entry, caller in T spawn | Caller detects delayed entry via teammate/fire intel (`RM-P1-1`) and increases execute cancellation / site rotation rate vs no-fire control | `6 seeds`: `callerSawFire: 0/6`, `keptAttackingA: 6/6`, `0/6` cancellations |
| **`FX-04`** | `dropped_bomb_recovery` | 4v4, bomb dropped in Mid, Ts 8 m behind drop | Single recoverer elected, perimeter guards assigned off recovery lane, pickups & post-recovery plants occur | `4 seeds`: `4/4` pickups, `238` guard ticks, `2/4` post-recovery plants |
| **`FX-05`** | `utility_exhaustion` | 5v5 full T utility vs 0 T utility | Zero-utility Ts pivot to `'contact'`/`'partial'` executes instead of stalling on missing smokes | `fullUtil`: `4` prepared, `0` contact; `zeroUtil`: `1` contact, `3/4` plants |
| **`FX-06`** | `low_buy_defense` | CT forced to `$400` & `usp_s` before `startRound()` across R2–R4 | After `RM-P1-2`, CT eco/force rounds elevate `stack_a` / `stack_b` / `retake_setup` frequency vs full-buy control | `12 eco rounds`: `retake_setup: 4, mid_push: 3, standard: 2, stack_a: 1, stack_b: 1, aggressive_banana: 1` |
| **`FX-07`** | `t_fake_execute` | `fake:B` order (`mode: 'probe'`, 2 responders, `point = B entry`) while `this.site = 'A'` | Responders close walkable distance toward `B` (`fakeSite`) rather than `A`, throw `fake_*` utility, and `fakeCalls > 0` in autonomous matches | `10-round match`: `fakeCalls: 0` (source confirms `decide()` ignores `mode:'probe'`/`order.point`) |
| **`FX-08`** | `lost_visual_contact_smoke` | 1v1 across active smoke with fresh LKP (`0.4 s` sight) | Speculative shots fired into smoke toward LKP without hidden hit guarantees | `6 seeds`: `7` shots fired into smoke across `149` ticks |
| **`FX-09`** | `low_health_disengagement` | 2v2 with T entry at `22 HP` vs `100 HP` | Low-HP entry hands off `entry` duty (`scoreFpsDuty`), retreats/covers more often than `100 HP` | `4/4` triggers observed; refine fixture to start with live enemy sight & verify duty handoff |
| **`FX-10`** | `perch_and_verticality_audit` (+ `split`, `boost`) | Direct inspection of `FONTESSA_MAP_RUNTIME` + failed-perch recovery + 2-way split + 2-man boost | `0` broken `perch.approach`; valid `perchEye`; `perchGoal` aborts after failed tries; multi-tier crates climbable; `flank_pinch` syncs split; boost succeeds & recovers on misalign | `0` climbable patches, `1` shortcut, `2/9` broken `approach[0]`, `midDesk` `5.93 m` eye bug, `0` boost spots, `3/7` perch landings in 10 rounds |
| **`FX-11`** | `man_advantage_5v3` | 5 CTs vs 3 Ts pre-plant | `RM-P1-2`: CT `probe` hunting respects `!(advantage >= 2 && enemies >= 2)` multi-enemy guard in forecast path | `6 seeds`: `containCalls: 6/6` at opening (need mid-round contact state to trigger `probe` guard check) |
| **`FX-12`** | `wallbang_gate` (+ plant/defuse/smoke-defuse) | Fresh LKP (`0.2 s` sight) behind penetrable wooden solid (`bulletPenetration > 0`), no smoke/peek | `RM-P1-4`: `tryInformationFire()` fires penetrable LKP wallbang without smoke/peek; separately test interrupted plant, fake defuse, and smoke defuse | `solidId: "mid-window-furniture-bench"`, `intentionalWallbangFired: false` |

---

## 4. Multi-Seed & Counterfactual Methodology

### 4.1 Multi-Seed Protocol (`MS-01`)
- **Iteration runs:** `10` seeds (`101..110`) with fixed roster profiles to measure opening route/hold entropy (`uniqueOpeningTApproachesAcrossAllSlots`, `uniqueOpeningCTHoldsAcrossAllSlots`), plus `seed 101` repeat determinism hash.
- **Stage qualification runs:** **`>= 30` unseen held-out seeds** (`201..230` or `1001..1030`) on Fontessa before signing off competitive balance or P0–P4 completion.
- **Recorded baseline (`10` seeds):** `11/50` unique `(slot, T approach)`, `15/50` unique `(slot, CT hold)`, determinism hash `a708e2349e515cb8` identical across repeats.

### 4.2 Counterfactual Single-Variable Matrix (`CF-01` – `CF-08`)

| ID | Variable Varied | Test Values | Expected Directional Shift (Post-Fix) | Recorded Baseline (`2026-12-14`) |
|---|---|---|---|---|
| **`CF-01`** | Temperament & Setback | `ICE_COLD` vs `VOLATILE`; `setback = 0.6` at R1 end | Distinct `composure` (`!= 0.5`), distinct stress action shifts, non-zero `round2StartSetback` | `composure = 0.5` for all; `round2StartSetback = 0` for all (`ICE_COLD` `probe=15/coord=39` vs `VOLATILE` `probe=29/coord=25`) |
| **`CF-02`** | Available Utility | Full utility vs `0` utility | `zeroUtil` raises `'contact'`/`'partial'` executes & dry plays | `fullUtil`: `4` prepared; `zeroUtil`: `1` contact, `3/4` plants |
| **`CF-03`** | Remaining Time | `55 s` vs `14 s` (2v2 T attack) | Shorter clock raises urgency/plants-or-saves depending on distance to site | `55s`: `1,702` save ticks, `1/4` plant; `14s`: `1,558` save ticks, `0/4` plants |
| **`CF-04`** | Equipment | `ak47` vs `mp9` vs `glock` | Closer defense hold angles for SMG/pistol vs rifle; distinct gun run speeds (`RM-P2-3`) | `ak47=17.11m`, `mp9=17.11m`, `glock=17.11m` (argmax collapse on A); `LIVE_RUN_SPEED = 4.1` shared |
| **`CF-05`** | Health | `100 HP` vs `22 HP` | Lower HP triggers entry handoff & earlier cover disengagement | `lowHpDisengage` triggered `4/4` retreats (add live-contact check for entry swap rate) |
| **`CF-06`** | Info Confidence | Fresh `<0.5s` 2-man sight vs `12s` anon sound | Higher `rotate`/`reinforce` confidence & lower hesitation on fresh multi-sight | `freshSight`: `2/4`, `staleSound`: `2/4` reinforce/rotate (check site-wide vs single-caller threshold) |
| **`CF-07`** | Starting Spawn Position | Rounds 1–5 spawn slots & `freezeDelay` | Randomized per-round slot permutations produce varied opening timing advantages | `identicalSpawnCoords: true`, `identicalFreezeDelays: true` across all 5 rounds |
| **`CF-08`** | Teammate Availability | Trader within `4 m` vs solo (`>= 20 m`) | Paired entry commits earlier & trades higher % than isolated entry | Covered via `fpsLiveExecuteOpportunity.test.mjs` & `fpsSidePriorities20261201.test.mjs` |

---

## 5. Full-Match Evaluation & Decision Telemetry (`FM-01`)

### 5.1 Full-Match Distribution Targets (No Score Matching)
Across `>= 30` unseen Fontessa seeds (once P0–P2 complete), track:
- **Balance & objective flow:** `tWinPct` (`42–56%`), `postPlantTWinPct` (`50–60%`), `ctPostPlantSavePct` (`5–10%`), `plantRatePct`, round duration `min/p50/p90/max` (avoiding narrow fixed timings).
- **Coordination:** `ctRetakeTrickleRatePct` (`< 22%`), `retakeCoordinationPct` (`> 45%`), `flashToEntryMs` (`< 900 ms`), `executeUtilityPct` (`> 60%`), `tTradedPct` & `ctTradedPct`.
- **Anti-staleness & diversity:** `uniqueOpeningTApproaches` & `uniqueOpeningCTHolds` entropy, `fakeCalls > 0`, `saveToRetake` flips, `goalReversalsPerRound` (`<< 30.75`), `T approach: arrived` vs `replaced`.
- **Gunplay & movement:** `rifleStrings` (1 / 2–4 / 5+ distribution), `whiffRatePct`, `perchJumpsLanded / Attempted`, `stuckEpisodes === 0`, `stepMsLive` p95 (`< 16 ms`).

### 5.2 Decision Telemetry Extensions Needed in `probe-decision-lifecycle.mjs`
Add opt-in (zero-RNG-impact) counters as P0–P3 land:
- `--gunplay-isolation`: track `killCue` latency (`sound`/`fall`/`feed`/`call`), post-kill target-clear delay, unsettled moving shots `> 8 m`, and penetrable wallbang attempts.
- `--verticality`: track `perchGoal` attempts, landings, aborts/timeouts, `travelShortcut`, `chooseLedgeDrop`, and future 2-player boosts.
- `--psychology`: log round-start `setback`, `winStreak`, `composure` range across roster, and invalid `tVal()` key access guard.
- `--fakes`: log `fake:<site>` responder path distances toward `order.point` vs `this.site` and CT rotation deception outcomes.
