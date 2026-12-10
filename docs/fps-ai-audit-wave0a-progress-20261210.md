# FPS AI architecture audit — Wave 0A progress (2026-12-10, paused)

Status: **Wave 0A in progress, paused by the owner to switch machines.** No application code, test, worker bundle or `AGENTS.md` rule has been changed. Nothing has been approved. The only added file is the diagnostic probe `EsportsClash.Web/scripts/probe-decision-lifecycle.mjs` (no engine edits; it wraps instance methods and RNG streams by pure delegation).

Assignment: `prompts/CLAUDE_PROMPT.md` (P1–P24, Waves 0A–5) with backlog `prompts/CHECK.md`. Required next deliverable before any engine edit: the full P1–P24 audit (CLAUDE_PROMPT §12) and a first plan of ≤5 steps, then wait for the owner's OK (AGENTS.md).

## Source snapshot

- HEAD `e12565c9` plus the 8 Dec uncommitted integration work (57 modified files; record `docs/fps-broadcast-market-and-bot-decisions-20261207.md`, untracked until this push). The tree was not being edited by anyone during the audit.
- Line numbers below refer to that snapshot's `EsportsClash.Web/src/fps/fpsLiveSimulation.ts` (13,787 lines). Re-check them if the file has moved.

## Confirmed findings

1. **The checked-in worker bundle is stale (P23 parity).** `fpsLiveSimulation.ts` changed at 12:44 on 8 Dec, after `dist-worker/fps-engine.mjs` was rebuilt at 11:05. A fresh build (`node scripts/build-worker-engine.mjs <tmp>`) differs by 54 lines: the source uses `p.approachContext` (expectedThreat / timePressure / uncheckedUncertainty), the bundle still uses `p.objectiveUrgent`. Official version-5 matches (bundle) and browser exhibitions (source) currently run different engines. Proposed fix: rebuild and verify a zero diff; candidate AGENTS.md rule: rebuild the worker after any engine source change, not only geometry.
2. **Every `decide()` re-rolls the tactical action (P17 "rescoring is resampling").** `decide()` (L7200) calls `evaluatePlayerAction(..., this.random)` (L7342) on every think, so each think is a full rescore plus a new softmax draw (temperature 0.42, `fpsIdentity.ts`). The only stability term is `decisionRetention = .62*(1-exp(-t/1.2))` (L7341), worth about 4.4× weight to the incumbent. `p.decision` has about 20 writers (softmax at L7351 plus situational overrides) and about 30 readers: goal selection in `decide`, `move`, `shouldCreep`, `settleHoldCorner`, `scoreHoldCrouch`, `chooseEquipment`, utility and duel movement. Not yet proven causal; ablation runs 2–4 below were designed to test it.
3. **Think cadence and wakes.** `nextThinkInterval` (L1450) clamps to 0.16–1.45 s with urgency scaling and a seeded ±28% jitter (organic cadence, 7 Dec record; an implementation choice, not an owner rule). About 55 sites pull `nextThink` earlier. The top measured wake sources are:
   - `stepJobs:3436`: every delivered team report wakes all allies at +0.15 s.
   - `perceive:7092`: entering combat wakes allies within 18 m.
   - `reactToIncomingFire:11939`.
   - `move:10673`.
   - `perceive:7089`: losing a target.

   `damage` L12657 wakes all ten actors when the carrier dies. That includes defenders who have not observed the drop: their decisions read no hidden state (the dropped-bomb branch at L7601 is attacker-only), but their decision timing becomes correlated with an unobserved event (minor P22/P36).
4. **Shared RNG stream.** `this.random` (L529) is shared by the `nextThinkInterval` jitter, the softmax roll in `decide`, `perceive`, `damage`, `perceivedBombRemaining`, `hearBombTick`, `completePlant` and `stepPostRound`. Any change in think count reshuffles every later draw in those systems. Separate seeded streams already exist via `fpsSkillRandom(seed, …)`: world, observation, execution, movement, learning and mechanics.
5. **Territory is a second movement authority (P3).**
   - A `territoryTask` enters `chooseDefensePosition` as the scored play `assigned:territory` (+1.15, L5021–5023).
   - `decide()` L8031–8085 also re-evaluates it through `evaluateEmptySpaceExpansion`, then overwrites `goal` directly.
   - `composeFreeDefenseTerritory` assigns the tasks at round start (L3266).
6. **Static threat origin (P4).** CT hold generation and play danger use `this.map.definition.spawns.attackers` at L5009, L5083, L7939 and L7943. Other callers already pass dynamic origins (L6267, L8248, L8823). Caches are keyed by origin, floor and 1 m cell (`fpsLivePositionDanger.ts` L45–143); keep those keys.
7. **Two interfaces named `LiveApproachContext`**: one for actor state in `fpsLiveActorTypes.ts:186`, one for approach-planner input in `fpsLiveBrain.ts:32`. P1 has a partial implementation through `p.approachContext` (computed in `decide` around L8155, read by about 10 consumers).
8. **Existing pieces to KEEP and extend:**
   - `preAim` renews `aimFocus` without resampling error; it resamples only on a source transition or a moved point.
   - The team belief is cached per team and invalidated by deaths and plant (`tacticalBeliefFor` L5276, `LIVE_TACTICAL_BELIEF_INTERVAL = .35`).
   - The IGL runs inside the caller's `decide` and is gated by `nextOpportunityAt` 1.25 s, with new-evidence and fallen-site bypasses (L5390–5406).
   - Intel beliefs have per-source lifetimes, certainty decay, radius growth and `via` provenance (`fpsLiveIntel.ts`).
   - Smoke sets use greedy marginal coverage (`chooseLiveSmokeSet`, `fpsSmokePlanner.ts:144`); this is the P9 foundation.
   - Duties are re-elected deterministically every 1 s (`updateRoundDuties`).
9. **Mental state can stack (P7, to verify).** One `setback` value lengthens the sense interval (`detailedSenseInterval`, +0.14 s), the think interval (+16%), and separately feeds loss-based `scorePressure` into reaction delay (+22%).
10. **P16.** `evaluateProRound` mixes process and outcome (`wonTeam` +10, utility success). Its `rewardDelta` lowers `setback`. There is no decision/execution split.
11. **Gunplay-stage leads (P36/P37; record them, do not fix in this assignment):**
    - `perceive` L7074 drops a dead target at once through engine-truth `confirmedDeaths`, skipping the 0.2 s occlusion retention.
    - Delivered reports about dead enemies are discarded through `confirmedDeaths` (L3426).
    - Decide whether kill-feed knowledge counts as public information before calling either one a leak.

## Baseline measurements (run 1 of 6 completed)

Command (from `EsportsClash.Web`): `node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --seeds=101,202 --rounds=8 --check-determinism`.

Setup: Fontessa map, audit-live-calls fixture (all stats 70, rotating personalities), first-half rounds only. Seed 101 ended 8–0 to T and seed 202 6–2 to T: a T-sided first half that has not been investigated.

- **Determinism.** A probed run is hash-identical to an unprobed run (101: `33a09fec59c4c4bf`, 202: `2277e0ba767ef897`).

| Metric (outside-fight unless stated) | T | CT |
|---|---|---|
| decide() per actor-second | 2.07 | 1.95 |
| share woken early by events | 24.7% | 24.5% |
| share with no new material evidence | 64.1% | 65.8% |
| `p.decision` changes per actor-minute | 54.0 | 56.3 |
| …of which with no new evidence | 30.4 (56%) | 33.4 (59%) |
| decision episode p50 | 0.63 s | 0.63 s |
| goal changes >3 m per actor-minute (quiet) | 20.6 (11.6) | 14.2 (6.8) |
| goal reversals per actor-minute, no new evidence | 2.5 | 1.6 |
| `tacticalChoice` key changes per actor-minute | 2.8 | 10.1 |
| weapon switches per actor-minute | 8.0 | 5.6 |
| oscillation (path > 3.3× displacement, 4 s window) share of quiet time | 6.1% | 5.0% |
| IGL evaluator calls / cadence passes / order changes | 2657 / 873 / 104 | 2788 / 890 / 128 |
| order duration p50 | 4.3 s | 4.5 s |
| report delivered → recipient decide, p50 / p95 | 0.17 / 0.33 s | 0.17 / 0.37 s |

- **Decision transitions.** The most common are coordinate↔pressure (482/434), prepare→coordinate (378), pressure↔probe (374/371) and coordinate→prepare (364).
- **Report comms delay.** Observed → delivered p50 0.60 s, max 0.94 s.
- **Softmax rolls.** 13.8 per live second (all actors).
- **RNG draws per live second:**
  - `executionRandom` from `manualAimPoint`: 30.1
  - `random` from `nextThinkInterval`: 15.6
  - `random` from `decide`: 13.8
  - `executionRandom` from `preAim`: 13.6
  - `executionRandom` from `fire`: 6.3
- **Utility preparation.** 6,821 releases. Cancellations: 36 from `cancelPrep` (L3821, inside `getUtilityPrepBt`) and 31 inside `releaseUtilityPreparation`.
- **Weapon switch kinds.** 329 to utility, 325 from utility, 247 involving the knife, 89 gun to gun.
- **Stationary time by action.** CT "Holding" 846 s, CT "Crouch-holding" 350 s, T "Crouch-holding" 202 s, T "Holding" 163 s.
- **Evaluator cost.** These figures carry probe overhead and nested inclusive timing; do not compare them with unprobed step times.
  - `decide` costs 150 ms per live second (14.1 calls/s, p99 46 ms, max 265 ms).
  - `move` costs 32 ms/s.
  - `updateExecute`, `chooseDefensePosition`, `useInformationUtility` and `callFromInformation` each cost about 13–18 ms/s.

  Unprobed step-time percentiles are still to be measured.

## Remaining Wave 0A work

1. Rerun run 1 if the numbers are needed on the new machine. The JSON stayed on the old machine.
2. Ablation runs. Each command takes the base command above with `--check-determinism` removed, run serially, about 9 min each:
   - (2) `--sticky-roll`: reuses the previous softmax roll when no material evidence arrived. Does it collapse no-evidence decision changes?
   - (3) `--think-scale=0.5` and (4) `--think-scale=2`: do decision changes per actor-minute scale with think rate under unchanged scores?
   - (5) the base command on held-out `--seeds=303,404`.
   - (6) `--sticky-roll` on held-out `--seeds=303,404`.
3. Measure unprobed step p50/p95/p99 serially on a quiet machine (`scripts/benchmark-live-fps.mjs` or a timing-only run).
4. Run the test-suite baseline by name (`npm run check:game` from the repo root, bounded externally; the 8 Dec record notes it stalls and reports existing failures). Do this after the probe runs, not in parallel.
5. Write the full audit record. It covers the per-proposal matrix for P1–P24, the polling inventory, the ownership map, the RNG report, root causes, counterproposals, the revised roadmap and the P25–P45 prerequisites.

## Proposed first implementation batch (not approved; confirm with the ablations first)

1. Rebuild `dist-worker/fps-engine.mjs` from source, check `node --check`, and verify a zero diff against a fresh build.
2. **Decision episodes.** Keep the full rescore on every think, but select with persistent per-option Gumbel perturbations: argmax(score/T + g). This is equivalent to one softmax draw, but order-independent and stable while scores are unchanged.
   - Redraw g only on a material lawful-evidence revision, on a bounded maximum episode age, or on a legality change.
   - Keep drawing `this.random()` once per decide, so other consumers' streams stay aligned. A dedicated stream needs a separate compatibility decision.
   - Leave `scoreTacticalActions`, `evaluatePlayerAction` and the temperature unchanged for the other callers.
   - Measure with and without `decisionRetention` to avoid double-counted commitment.
   - Files: `fpsIdentity.ts` (new helper only), `fpsLiveSimulation.ts` (L7342 call site and per-round reset), `fpsLiveActorTypes.ts` (episode field).
3. Add property tests, multi-seed and bounded, each break-tested:
   - no-evidence flips do not scale with think rate;
   - material evidence still re-opens the choice;
   - determinism holds on the same seed.
4. Compare before and after on matched and held-out seeds, plus `audit-live-calls.mjs` and the scorecard.
5. Update this record into the full audit and handoff, rebuild the worker again, and add the AGENTS.md pointer and rule.

Likely breakage: single-seed decision-pinning tests and scorecard numbers will shift, because decision timing and RNG alignment diverge once behavior changes. AGENTS.md says such tests should become property tests rather than be relaxed.
