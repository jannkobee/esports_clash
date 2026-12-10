# FPS AI architecture audit — Wave 0A (2026-12-10)

Status: **Wave 0A audit complete. Wave 0B increment 1 (the first plan, §14) is implemented and measured in §17. Increment 2 (P19 ownership, P22 evidence wakes) is implemented and light-checked in §18, increment 3 (P18) in §19, increment 4 (P23) in §20. Wave 1 increment 1 (P1) is in §21.** The status of every proposal is in [the master index](fps-ai-proposal-index.md). §1–§16 describe the source before that change. This record extends the progress record of the same name and date; its earlier findings are kept where they still hold and corrected where the measurements disagree (§15).

Assignment: `prompts/CLAUDE_PROMPT.md` (P1–P24, Waves 0A–5; deliverables §12) with backlog `prompts/CHECK.md`. P25–P45 are recorded as prerequisites only (§13). The gunplay-stage leads (P36–P45) are recorded, not fixed.

Added files (diagnostics only, outside the engine):

- `EsportsClash.Web/scripts/probe-decision-lifecycle.mjs` (committed in `a6fc630`): wraps instance methods and RNG streams by pure delegation. This pass added an observation-only `--goal-attribution` flag (§4.3).
- `EsportsClash.Web/scripts/time-live-steps.mjs` (new): times `sim.step()` only, with no wrapping (§9.1).
- `docs/data/fps-ai-wave0a-20261210/`: every run's JSON, the run log, the timing and benchmark output and the test-suite baseline.

## 1. Source snapshot and method

- Revision `2ee3c8b` (HEAD, 10 Dec 08:18), clean apart from the files above. `fpsLiveSimulation.ts` is 13,787 lines; line numbers below refer to it unless another file is named. Nobody else edited the tree during the runs (checked with `git status` and file times before and after).
- Machine: 16 hardware threads, Node v24.13.0. Runs were serial, one at a time, in the background.
- Fixture (all probe and timing runs): Fontessa, the `audit-live-calls` roster (every stat 70, rotating personalities), first-half rounds only (red attacks rounds 1–15). Seeds 101 and 202 for the controlled runs; 303 and 404 held out.
- "Quiet" means a think with no new **material** evidence since the actor's previous think. The probe's evidence signature is: contact time, damage time, the team order (`mode:site:opportunityId`), the set of noticed enemy ids, the current target, the round job, the count of delivered non-sight intel, and the device status. It does not include ally deaths, new smokes, teammates' moved goals or the bomb clock, so a few "quiet" thinks may carry evidence of those kinds. The quiet figures are therefore an upper bound on evidence-free churn.
- "Goal change" is a move of `p.goal` by more than 3 m inside one `decide` call. A "reversal" is a goal change where both old and new goals are away from the actor (old > 2.2 m, new > 0.5 m) and point in directions whose cosine is below 0.25. "Oscillation" is a 4 s window (sampled every 0.5 s) whose path exceeds 4 m with net displacement below 30% of the path; "near-spawn" counts the same within 22 m of the actor's own spawn after 12 s of live time.

## 2. Confirmed findings

1. **The checked-in worker bundle is stale (P23 parity).** A fresh build of `dist-worker/fps-engine.mjs` (`node scripts/build-worker-engine.mjs <tmp>`) differs from the checked-in bundle by 54 lines: the source uses `p.approachContext` (22 occurrences in the diff), the bundle still uses `p.objectiveUrgent` (16). Both files were last committed in `a6fc630`, so that commit did not rebuild the bundle. No runtime path loads the checked-in file: the match-worker images build their own bundle from source at image build (`infrastructure/online/Dockerfile:10`, `Dockerfile.identities:13`), and the dev compose pins the frozen image `teamfight-online-worker:fps-live-v5-20261120` (owner decision, 2026-12-01). The staleness breaks the AGENTS verification workflow (`node --check` on the bundle, `load-test-match-worker.mjs --bundle`) and misleads anyone who reads the bundle as the engine; it does not change a running match. Dev official matches run the 20 Nov engine whatever this file contains.
2. **Every `decide()` re-rolls the tactical action, and this is the measured cause of label churn (P17).** `decide` calls `evaluatePlayerAction(..., this.random)` (`:7342`) on every think: a full rescore plus a new softmax draw (temperature 0.42). The only stability term is `decisionRetention = .62*(1-exp(-t/1.2))` (`:7341`). Holding the draw fixed while evidence is unchanged removes 91–93% of quiet label changes on both seed sets (§4).
3. **Goals are re-selected on every think, and that, not the softmax, drives goal churn and reversals (P10/P18).** The sticky roll leaves goal changes, reversals and oscillation unchanged; halving or doubling the think rate moves them (§4). Commitment exists only in two places: the T approach (`approachUntil` `:7807`, momentum in `chooseLiveApproach`, `fpsLiveBrain.ts`) and the CT defence choice (`retainedKey`, `:5070`; selector bonus `:5086`). Both lapse on a timer. The attribution run (§4.3) locates the re-selections.
4. **Think cadence and wakes.** `nextThinkInterval` (`:1450`) clamps to 0.16–1.45 s with urgency scaling and a seeded ±28% jitter. The `decisionMaking` channel sets the base interval (`:1452`), so a stronger decision-maker re-rolls and re-selects more often (findings 2 and 3 turn cadence into an identity effect). About 58 sites pull `nextThink` earlier. The largest early-wake source is report delivery (`stepJobs:3436`), which wakes every living ally (and a dead caller) to +0.15 s on every delivered report: 1,706–1,748 of about 4,300 early thinks per run. Carrier death wakes all ten actors (`:12657`), and entering combat wakes allies within 18 m without comms (`:7092`).
5. **Shared RNG stream.** `this.random` is shared by the think jitter, the softmax roll, `perceivedBombRemaining`, `hearBombTick`, `damage`, `completePlant` and `stepPostRound` (§7). Any change in think count shifts every later draw of those systems.
6. **Territory: corrected.** The progress record called territory a second movement authority. The territory block does write `goal` (`:8074–8115`), but in every normal run `chooseDefensePosition` runs afterwards (`:8125`) and replaces it; the territory point survives only as the scored candidate `assigned:territory` (+1.15 prior, `:5021–5023`). The remaining problem is the threshold `contactRisk > pushDrive` (`:8073`), which deletes the task (the candidate disappears instead of losing value), plus dead `goal`/`intent` writes (P3).
7. **Static threat origin (P4).** CT hold generation and play danger use `this.map.definition.spawns.attackers` (`:5009`, `:5083`, `:7939`, `:7943`). Other callers already pass dynamic origins (`:6267`, `:8248`, `:8823`). Danger caches key on origin, floor and 1 m cell (`fpsLivePositionDanger.ts:45–143`).
8. **Three external writers of `p.decision` (P19).** `:2745` (flash window), `:3087` (every non-dueling ally within 18 m of an HE-disturbed smoke is set to `pressure`, a scripted response) and `:4759` (the trade partner is set to `coordinate`) bypass the selector.
9. **Mental confidence is double counted (P7).** The softmax confidence subtracts both `losses·.04` and `.16·scorePressure`, and `scorePressure` is built from `losses/5` (`fpsDetailedExecution.ts:23`).
10. **P16.** `evaluateProRound` mixes process and outcome (`wonTeam` +10, `fpsLiveProEvaluator.ts:239`), and its `rewardDelta` lowers live `setback` (`:12796`). There is no decision/execution split.
11. **Two interfaces named `LiveApproachContext`** (`fpsLiveActorTypes.ts:186` actor state; `fpsLiveBrain.ts:32` planner input).
12. **Gunplay-stage leads (P36/P37; recorded, not fixed).** `perceive` drops a dead target at once through engine-truth `confirmedDeaths` (`:7074`), skipping the 0.2 s occlusion retention; delivered reports about dead enemies are discarded through it (`:3426`). Whether kill-feed knowledge is public information is an owner ruling (§13).

Existing pieces to keep and build on: `preAim` renews `aimFocus` without resampling; the team belief cache (`tacticalBeliefFor` `:5276`, 0.35 s, invalidated by deaths and plant); the IGL evaluator inside the caller's `decide` with its 1.25 s cadence, evidence bypass and fallen-site answered state (`:5390–5406`); intel lifetimes, decay and `via` provenance (`fpsLiveIntel.ts`); greedy marginal smoke coverage (`fpsSmokePlanner.ts:144`); deterministic duty election (`updateRoundDuties`).

## 3. Baseline (run 1, this machine)

Command (from `EsportsClash.Web`): `node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --seeds=101,202 --rounds=8 --check-determinism --json=…`.

- **Determinism.** A probed run is hash-identical to an unprobed run on this machine (101: `2ade8a001cb5f54e`, 202: `e3c507a9ce232237`). The old machine's hashes differ (`33a09fec…`, `2277e0ba…`) while every behavioural counter the progress record lists is identical (decides, changes, episodes, goals, IGL counts, transitions, switch kinds). The hash input changed when the probe was committed, so cross-machine bit identity is not verified; behavioural identity is.
- Scores (CT–T): 101 0–8, 202 2–6.

| Metric (outside fights unless stated) | T | CT |
|---|---|---|
| `decide()` per actor-second | 2.07 | 1.95 |
| share woken early by events | 24.7% | 24.5% |
| share with no new material evidence | 64.1% | 65.8% |
| `p.decision` changes per actor-minute | 54.0 | 56.3 |
| …of which with no new evidence | 30.4 (56%) | 33.4 (59%) |
| decision episode p50 / mean | 0.63 / 1.08 s | 0.63 / 1.00 s |
| goal changes > 3 m per actor-minute (quiet) | 20.6 (11.6) | 14.2 (6.8) |
| goal reversals per actor-minute (quiet) | 4.5 (2.5) | 4.2 (1.6) |
| `tacticalChoice` key changes per actor-minute | 2.8 | 10.1 |
| weapon switches per actor-minute | 8.0 | 5.6 |
| oscillation, share of quiet time | 6.1% | 5.0% |
| IGL evaluator calls / cadence passes / order changes | 2657 / 873 / 104 | 2788 / 890 / 128 |
| order duration p50 | 4.3 s | 4.5 s |
| report delivered → recipient decide, p50 / p95 | 0.17 / 0.33 s | 0.17 / 0.37 s |

- Decision transitions are nearly symmetric (coordinate→pressure 482 / pressure→coordinate 434; pressure→probe 374 / probe→pressure 371): the signature of re-sampling near-equal options, not of trending scores.
- Report comms delay: observed → delivered p50 0.60 s, max 0.94 s.
- Utility: 72 preparation cancels (36 in `cancelPrep` `:3821`, 31 in `releaseUtilityPreparation`, 4 in `decide` `:8484`, 1 in `damage`). The progress record's "6,821 releases" was a mislabel: 6,821 is the number of ticks with a pending preparation (§15).
- Weapon switch kinds: 329 to utility, 325 from utility, 247 knife, 89 gun to gun. No draw-reset loop is evident.
- Stationary quiet time by action: CT "Holding" 846 s, CT "Crouch-holding" 350 s, T "Crouch-holding" 202 s, T "Holding" 163 s.
- Probed costs (probe overhead and nested inclusive timing; not comparable with §9): `decide` 141 ms per live second (p99 40 ms, max 408 ms), `move` 32 ms/s, `chooseDefensePosition`, `useInformationUtility`, `callFromInformation`, `updateExecute` 10–19 ms/s each; `chooseSaveSpot` p99 211–230 ms, max 378–398 ms in single calls.

## 4. Ablations and held-out runs

Each run is the base command with one change, run serially (`docs/data/fps-ai-wave0a-20261210/run-log.txt`). `--sticky-roll` reuses the actor's previous softmax roll when no material evidence arrived since its last think; the stream is still advanced, so every other draw keeps its position. `--think-scale=k` multiplies every scheduled think interval by k (early wakes are unchanged). Neither flag exists in the engine; the probe applies them by delegation.

### 4.1 Results

Per actor-minute unless stated; "quiet" as defined in §1. T / CT.

| Metric | 1 base 101/202 | 2 sticky | 3 think ×0.5 | 4 think ×2 | 5 base 303/404 | 6 sticky 303/404 |
|---|---|---|---|---|---|---|
| `decide()` per actor-second | 2.07 / 1.95 | 1.99 / 2.03 | 3.72 / 3.66 | 1.21 / 1.35 | 1.90 / 2.07 | 2.03 / 2.31 |
| share woken early | 25% / 25% | 22% / 26% | 8% / 11% | 43% / 57% | 21% / 24% | 25% / 28% |
| quiet `p.decision` changes | 30.4 / 33.4 | **2.6 / 1.9** | 64.5 / 67.4 | 13.9 / 14.2 | 27.0 / 32.3 | **2.5 / 2.3** |
| all `p.decision` changes | 54.0 / 56.3 | 21.4 / 30.2 | 92.8 / 101.5 | 30.3 / 42.4 | 45.9 / 58.0 | 25.8 / 32.0 |
| decision episode mean (s) | 1.08 / 1.00 | 2.68 / 1.85 | 0.63 / 0.54 | 1.94 / 1.34 | 1.28 / 0.96 | 2.26 / 1.71 |
| quiet goal changes > 3 m | 11.6 / 6.8 | 11.7 / 6.7 | **14.7 / 8.8** | **7.7 / 3.9** | 10.6 / 6.1 | 10.7 / 6.5 |
| all goal changes | 20.6 / 14.2 | 19.7 / 14.5 | 22.9 / 15.5 | 15.1 / 9.4 | 18.5 / 13.2 | 19.7 / 13.7 |
| quiet goal reversals | 2.50 / 1.60 | 2.56 / 1.72 | **3.35 / 2.63** | **1.65 / 0.93** | 2.20 / 1.61 | 2.07 / 1.77 |
| `tacticalChoice` changes | 2.8 / 10.1 | 3.4 / 11.0 | 3.6 / **12.3** | 1.8 / **6.9** | 2.2 / 9.5 | 2.3 / 9.4 |
| weapon switches | 8.0 / 5.6 | 7.7 / 5.3 | 8.1 / 4.2 | 7.2 / 4.2 | 6.0 / 5.6 | 6.7 / 4.7 |
| oscillation, share of quiet time | 6.1% / 5.0% | 5.3% / 5.1% | 6.5% / 5.9% | 5.9% / 4.1% | 6.0% / 6.1% | 5.9% / 6.9% |
| near-spawn oscillation (s, whole run) | 19.5 / 67 | 9 / 58.5 | 33.5 / 74 | 28.5 / 36 | 14 / 96 | 7.5 / 84.5 |
| stationary share of quiet time | 18% / 37% | 22% / 38% | 18% / 43% | 23% / 45% | 20% / 43% | 17% / 43% |
| IGL calls / passes / order changes (T) | 2657/873/104 | 2641/899/118 | 5231/1054/130 | 1566/801/93 | 2628/943/122 | 2885/943/125 |
| IGL calls / passes / order changes (CT) | 2788/890/128 | 2863/910/124 | 5360/1054/114 | 1683/831/111 | 3106/1000/110 | 3221/976/127 |
| report delivered → decide p50 | 0.17 s | 0.17 s | 0.13 s | 0.17 s | 0.17 s | 0.17 s |
| softmax rolls per live second | 13.8 | 13.6 | 24.3 | 8.8 | 12.9 | 13.6 |
| probed `decide` ms per live second | 141 | 133 | 214 | 99 | 137 | 144 |
| CT–T per seed | 0–8, 2–6 | 2–6, 1–7 | 5–3, 0–8 | 2–6, 3–5 | 3–5, 3–5 | 3–5, 3–5 |

### 4.2 What the ablations show

1. **Re-rolling causes the label churn.** Fixing the roll while evidence is unchanged removes 92% (T) and 94% (CT) of quiet label changes on the controlled seeds and 91% / 93% on the held-out seeds. Without the fix, every quiet think changes the label with about the same probability (T 0.34–0.38, CT 0.41–0.43 per quiet think) across a threefold range of think rates, so label churn per minute is proportional to think rate.
2. **Re-rolling does not cause goal churn, reversals or oscillation.** With the roll fixed, quiet goal changes (11.6 → 11.7 T, 6.8 → 6.7 CT; held-out 10.6 → 10.7, 6.1 → 6.5), reversals and oscillation are unchanged within noise. Label changes evidently rarely move the goal by more than 3 m.
3. **Goal churn follows think rate.** From think ×2 to think ×0.5 (a 3.1× change in T thinks, 2.7× in CT) quiet goal changes rise 1.9× (T) and 2.3× (CT); reversals rise 2.0× and 2.8×. As log-log elasticities: T goal changes 0.57, T reversals 0.63, CT goal changes 0.82, CT reversals 1.04. Nearly all CT quiet goal churn, and most of T's, comes from re-selecting the goal on a think rather than from new information. CT `tacticalChoice` changes follow the same pattern (6.9 → 10.1 → 12.3) and do not respond to the sticky roll.
4. **Oscillation is mostly something else.** The 4 s oscillation share barely moves with think rate (T 5.9–6.5%) or the roll. It is probably physical (hold micro-shifts below the 3 m threshold, traffic resolution, jiggle peeks) and belongs to the movement stage (P33), not to decision selection.
5. **T-spawn circling (P10) is not reproduced at scale in this fixture.** Near-spawn oscillation is 7.5–33.5 s per run against about 4,500–5,100 T actor-seconds (under 0.8%), and it is noisy across runs. The owner's observation may need another map, roster or a better detector; no fix should target it until it is reproduced.
6. **The IGL evaluator's cadence holds.** Calls track the caller's think rate (1,566 → 5,231), cadence passes move little (801 → 1,054) and order changes not at all (93–130).
7. **Balance.** T won 69 of 96 first-half rounds across runs 1–6 (72%). Every run is T-sided; the cause is not investigated here (§12, open items).
8. **Confound.** Because the think jitter and the softmax share `random` with the damage, plant and bomb-clock draws (§7), the think-scale runs also realign those draws. This does not affect findings 1–3 (they are per-think and within-run ratios), but it is why scores move between runs that change nothing about combat.

### 4.3 Where goal changes come from (run 7, observation only)

Run 7 repeats run 1 with `--goal-attribution`, which records, for every goal change, the first plan field that changed in the same `decide` (in this order: team order, round job, territory task, `tacticalChoice` key, approach key `probeGoal`, perch, smoke lineup, `p.decision`), or "same-plan" when none changed and the plan's point moved; it also records the intent text before and after. Its hashes equal run 1's (`2ade8a001cb5f54e`, `e3c507a9ce232237`), so the flag does not change the simulation.

| Quiet goal changes by first changed field | T (871) | CT (466) |
|---|---|---|
| same plan, point moved | 366 (42%) | 107 (23%) |
| `p.decision` label also changed | 236 (27%) | 68 (15%) |
| `tacticalChoice` key | 144 (17%) | 266 (57%) |
| approach key | 84 (10%) | – |
| smoke lineup / perch / order / territory | 41 (5%) | 25 (5%) |

| Quiet reversals by first changed field | T (188) | CT (110) |
|---|---|---|
| same plan | 84 (45%) | 19 (17%) |
| `p.decision` also changed | 64 (34%) | 11 (10%) |
| `tacticalChoice` key | 25 (13%) | 75 (68%) |
| other | 15 (8%) | 5 (5%) |

The "`p.decision` also changed" rows are coincidence, not cause: the label flips on 35–43% of quiet thinks, and fixing the roll leaves goal churn unchanged (§4.2.2).

The intent transitions name the mechanisms. Counts are from the 40 most frequent quiet transitions, so they are lower bounds:

1. **Carrier advance ⇄ pack (T).** "Advance to a reachable A/B plant position" ⇄ "Carry the device behind X's entry pack": at least 115 quiet goal changes (13% of T) and at least 60 quiet reversals (**32% of all T quiet reversals**). Source (`:7631–7670`, `fpsLiveSidePriorities.ts` `evaluateCarrierAdvanceDecision`): the carrier's mode is the larger of an advance score and a pack score recomputed on every think. The pack score jumps when the binary `leadMoving` flips (lead speed > 0.25 m/s, a target, a peek, a utility preparation or a shot within 2 s): `packFlow` 0.15 ↔ 0.9 and `entryJustAhead` +0.55. The 3.5 s `carrier-advance` commitment applies only when allies have cleared ahead, the site is entered, there is no lead or under 28 s remain. In the state that flips (the lead stops and starts while nobody has cleared ahead), nothing holds the choice, so the carrier runs past the lead toward the plant spot and back behind it.
2. **Own approach ⇄ follow the entry (T).** "Open a reachable approach" / "Check an approach" ⇄ "Keep trade spacing behind the teammate taking space": at least 21 quiet goal changes and 18 quiet reversals (about 10%). The follow choice (`evaluateFollowVsSpread`, `:7829`) has a retention input (`currentlyFollowing`), but it also reads the same kind of binary input (`frontActive`, `:7828`: front speed > 0.3 m/s, a target, a peek or a shot within 2 s), recomputed on every think.
3. **Following a moving teammate (T, legitimate).** "Keep trade spacing behind …", "Trade X: keep spacing behind the entry", "Carry the device behind …" with an unchanged plan: about 96 goal changes and few reversals. The goal tracks a teammate who moves, which is intended.
4. **Retake corridor re-sampling (CT).** "IGL retake GO — swing B together through retake:B:corridor:…" changing corridor key, including street ⇄ elevated: at least 63 quiet goal changes (14% of CT) and 15 quiet reversals (14%). Source: during a retake every CT think calls `selectTacticalApproach` (`:7588`), which runs the planner's weighted draw on `worldRandom` (`fpsLiveBrain.ts:228–233`) on every call. The incumbent gets +0.4, plus 1.35 only while committed and while no fresh certain belief makes another corridor safer by 0.5 (`:164–166`). At the planner's temperatures (0.45–1.25) a less deliberate player keeps an equal-valued corridor only about two times in three per think. This is a second per-think re-roll that the sticky-roll ablation did not cover (it fixes only the `random` draw in `decide`).
5. **CT hold re-ranking.** "Hold a crossfire at A" ⇄ "Hold the A angle with the fewest open sides" ⇄ "Check an approach to A", and A ⇄ B staging swings: at least 38 quiet goal changes (8%) and about 10 reversals (9%). `chooseDefensePosition` is a deterministic argmax whose inputs move every tick (the actor's current view and facing, holding time, teammates' positions and goals). Its commitment (`retainedKey` `:5070`, bonus 0.88 `:5086`) lapses once `until` has passed and the actor stands within 2.5 m of the point, so near-equal holds swap on later thinks.
6. **Same intent, new key.** "Pre-aim the last seen hold before re-peeking it" (CT 13, T 8) and "Join the attack from the lurk route" (T 17) change their key but not their intent: candidate keys that include moving coordinates.
7. **Legitimate transitions.** Bomb escape to hiding cover (CT 19, T 8) and retake staging → GO.

## 5. Polling and decision-frequency inventory

Clock: every entry runs on the simulation clock (`this.time`, fixed step `LIVE_FPS_STEP` = 1/30 s). No engine path reads `Date.now()`, `performance.now()` or `Math.random()` (repo-wide grep of non-render `src/fps`). The broadcast worker (`fpsLiveBroadcastWorker.ts:97–118`) uses wall-clock only to decide how many *whole* steps to run per pump; `advance()` (`fpsLiveSimulation.ts:3148`) always completes a step, so speed and frame budget cannot change gameplay (P23: KEEP).

Lifecycle column: O = observe, V = validate, S = score, R = resample (consumes RNG), C = commit/write intent, X = execute. Calls/s and ms/s are run-1 probe figures (all ten actors, live phase, probe overhead included; nested timings are inclusive).

| # | Mechanism (file:line) | Cadence / trigger | Lifecycle | RNG | Writes | Measured | Disposition |
|---|---|---|---|---|---|---|---|
| 1 | `stepJobs` per-actor block (`fpsLiveSimulation.ts:3471–3545`) | every tick, actor order rotated by `tickNumber` | X | – | mental tick, spray, clocks, reload, equip revert | – | KEEP (physical clocks must stay per tick) |
| 2 | visible-enemy scan for `visualCueAt` (`:3479`) | every tick × 5 enemies per living actor | O | – | `visualCueAt` | not isolated | AUDIT cost (cache is cleared per actor job, `:3475`) |
| 3 | `perceive` (`:6988`) via `senseInterval` (`:696`) | `.08+(1−awareness)·.24+attentionDebt·.18+setback·.14+exertion·.08` s, ×(1−.78·held), ≥1 tick | O, writes target/contact | `random` only for non-profile actors (`:7123`) | target, contact, noticedEnemies; wakes (`:7089–7092`) | see run table | KEEP; wake fan-out to allies within 18 m is unconditional (P22) |
| 4 | `decide` (`:7200`) via `nextThinkInterval` (`:1450`) | `clamp(base·mental·urgency·jitter, .16, 1.45)`; base `.52+(1−decisionMaking)·.52+(1−aggression)·.10`; urgency ×.42 combat / ×.68 phase / ×1.15 quiet hold; jitter U[.72,1.28]; plus 58 `nextThink` wake writers | O+V+S+**R**+C every call | `random` ×2 per think (jitter + softmax roll); `worldRandom` via `selectTacticalApproach` during executes, released lurks and retakes | `p.decision`, goal, path, tacticalChoice, reaction, intent | 2.0 thinks/actor-s | **CHANGE** (P17, P10): rescoring every think is fine; re-rolling (RC1) and re-selecting goals without commitment (RC3–RC5) are not |
| 5 | dead designated IGL (`:3441–3452`) | caller's own `nextThink` | S, C (team order) | `random` (jitter) | `informationOrders` via evaluator | – | KEEP (owner contract 2026-12-07) |
| 6 | IGL evaluator `reassessTacticalOpportunity` (`:5390`) | inside caller `decide` (`:7216`); gated by `nextOpportunityAt` +1.25 s (`:5406`); bypass on more identified enemies, device sighting, utility pressure ≥.6 (`:5401`); `planAssessmentAt` pause (`:5404`); fallen site answered first (`:5392`) | S, C | none (deterministic ranking) | `informationOrders` (`:5759`) | ~2,700 calls → ~880 passes per side (run 1) | KEEP cadence; UPGRADE evidence test (counts only, P22) |
| 7 | team tactical belief `tacticalBeliefFor` (`:5276`) | per team, `LIVE_TACTICAL_BELIEF_INTERVAL` = .35 s (`fpsLiveTacticalMind.ts:16`), invalidated by deaths and plant | O/S cache | – | `tacticalBeliefs` | – | KEEP |
| 8 | duty election `refreshRoundDuties` (`:598`, `:693`) | per team every 1 s; immediate on death (`:12601`) and phase changes | S, C (pending) | none (allocator is deterministic) | `roundDuty.pending` | – | KEEP |
| 9 | `updateRoundDuties` (`:675`) | every tick | C (apply pending handovers) | – | `roundDuty` | – | KEEP |
| 10 | `updateExecute` (`:1921`), `updateRetake` (`:2200`), `updateProtocol` (`:2537`) | every tick | V, C (order sub-state) | – | execute stage, `retakePhase` | updateExecute ~13–18 ms/s | KEEP; measure tail cost (P23) |
| 11 | `funnelTeamSmokes` (`:1733`) | every tick | V | – | smoke lineup assignment | – | KEEP |
| 12 | `stepLiveDrops` (`:3707`) | every 4 ticks | X | – | drops, pickups | – | KEEP |
| 13 | playbook milestones, comms conversation (`:3309–3335`) | every 15 ticks (.5 s) | O | – | playbook, comms | – | KEEP |
| 14 | report delivery in `stepJobs` (`:3420–3437`) | each queued report at its delivery time (observed→delivered p50 .60 s) | O | – | ally intel; **wakes every living ally (and dead caller) to +.15 s** | report→decide p50 .17 s | UPGRADE (P22): wake on material change only |
| 15 | `reactToIncomingFire` (`:11898`) | on being shot at | O, wake | – | `underFireFrom`, `nextThink` | top-3 wake source | KEEP (P0 event) |
| 16 | `damage` (`:11969`) carrier death | event | wake **all ten actors** (`:12657`) | – | `nextThink` | – | CHANGE (P22): wake only actors with lawful knowledge of the drop |
| 17 | `chooseEquipment` + `updateAiming` (`:3515`) | every tick when not preparing utility / in a handoff | V, C, X | – | equipped weapon, view | – | KEEP; 43 `equip()` call sites, single-owner rule audited for post-round only |
| 18 | `preAim` `aimFocus` (`:9416`, renewal `:9624–9654`) | every tick; re-picks point on pass, expiry with change, or source transition | V; resample aim error only on new point | `executionRandom` (13.6/s run-1 record) | `aimFocus` | – | KEEP (AGENTS rule "renew retained aim caches") |
| 19 | utility preparation BT (`getUtilityPrepBt` `:3816`, `releaseUtilityPreparation` `:2872`) | every tick while a preparation exists | V, X | – | release / cancel | 72 cancels (run 1) | KEEP |
| 20 | duel BT (`getDuelMicroBt` `:3844` → `updateDuelAimAndFire` `:4347` → `fire` `:11590`) | every tick with a visible target | X | `executionRandom` (`manualAimPoint` 30/s, `fire` 6/s) | aim, shots | – | P38–P45 scope; record only |
| 21 | `move` (`:10446`), route repair, `learnedContactMotion` (`:9673`) | every tick; repair/contact on stall | X; wake on failed repair (`:10673`) | `movementRandom` (learner) | path, velocity | move ~32 ms/s | KEEP; P33 scope |
| 22 | bomb tick audio → `hearBombTick` (`:1496`) | .9/.5/.28/.14 s by remaining (`:3461`) | O | `random` (estimate redraws `:1507–1516`) | `bombClockEstimate` | – | KEEP (lawful clock) |
| 23 | bomb escape check (`:7228`) | `escapeCheckAt` +.8 s, inside `decide` | S | – | `escapePlan` | – | KEEP |
| 24 | territory: `refreshTeamTerritoryZones` (in `perceive`, `:7059`); `evaluateEmptySpaceExpansion` (in CT `decide`, `:8041`) | sense cadence; re-evaluated in decide when task expired/cleared | S, C (writes `goal`, superseded by `chooseDefensePosition` `:8125`; a threshold deletes the task, `:8073`) | – | `territoryTask`, `goal` (superseded) | – | CHANGE (P3): continuous value instead of deletion |
| 25 | round-start stagger (`:3248–3249`) | `nextThink` = slot·2+side ticks, `nextSense` = slot+side ticks at freeze end | schedule | – | – | – | KEEP (already a deterministic stagger) |
| 26 | `selectTacticalApproach` (`:2502`) from `executeGoal` (`:2293`), `attackLurkGoal` (`:2483`, `:2493`), CT retake (`:7588`) | every think in those phases (2.2 calls per live second, run 1) | S+**R**+C | `worldRandom`, 1 per call | `tacticalChoice` (`:2532`) | 3.4 ms/s, p99 9 ms | CHANGE (RC2): episode treatment |
| 27 | `chooseDefensePosition` (`:4940`) → `rankLiveTacticalPlays` | every CT think without a visible enemy (4.9 calls/s) | S+C | – (deterministic argmax) | `tacticalChoice`, `goal` (`:8125–8133`) | 17 ms/s, p99 8.5 ms | CHANGE (RC5): retention ends on evidence, not on a timer at the point |
| 28 | carrier mode (`evaluateCarrierAdvanceDecision`, `:7641`) and follow choice (`evaluateFollowVsSpread`, `:7829`) | every think of the carrier / a non-carrier T outside fights | S+C | – (deterministic) | `goal`, `follow`, `tacticalChoice` (`carrier:advance`) | not isolated | CHANGE (RC3, RC4): continuous inputs, selector retention |
| 29 | `chooseSaveSpot` | on a save decision (0.38 calls/s) | S+C | – | `goal` | p99 230 ms, max 399 ms | KEEP; largest single-call tail (P23) |

Not polled at all (event-only): kills, plant/defuse completion (`completePlant` `:11254`), item handoffs, grenade detonations, comms acknowledgements.

## 6. Decision-ownership map

"Owner" is the code that is supposed to decide. "Other writers" are every other code path found writing the same state. Line numbers are `fpsLiveSimulation.ts` unless stated.

| Channel / state | Owner (selector) | Evidence providers | Other writers found | Physical executor | Verdict |
|---|---|---|---|---|---|
| Team information order `informationOrders[team]` | `evaluateLiveTacticalOpportunities` via `reassessTacticalOpportunity` (`:5759`) | caller's `interpretFpsInformation` / `assessLiveIntel`, utility signals, tactical belief, opportunity memory | round reset (`:898`); fallen-site call (`:5266`, carries the evaluator id by contract); legacy rule chain `:5834–6008` runs only under `diagnostics.staticRoles/fixedTactics` | responders' `decide` | KEEP — single writer holds in normal runs |
| Order sub-state (execute stage, `retakePhase`) | `updateExecute` (`:1921`), `updateRetake` (`:2200`) | arrivals, utility readiness, perceived clock | – | responders | KEEP |
| Round job `roundDuty` | `assignFpsRoundDuties` (`fpsRoundResponsibilities.ts:230`) via `refreshRoundDuties` | lawful team state, tendencies | `updateRoundDuties` applies pending (same owner) | consumers read `duty(p)` | KEEP |
| Individual tactical action `p.decision` | softmax in `decide` (`:7342–7351`) | ~25 inputs: side brief, save value, duty bias, triggers, partner fighting, identity | in-`decide` situational overrides (`:7247, 7397, 7401, 7407, 7443, 7447, 7467, 7471, 8350, 8382, 8418, 8465`); **outside `decide`**: `:2745`, `:3087` (set `pressure`), `:4759` (partner set to `coordinate`) | read by ~30 consumers (goal, creep, crouch, equipment, utility, duel movement) | CHANGE (P17/P19): re-rolled every think; three external writers bypass the selector |
| CT position `tacticalChoice` / hold | `chooseDefensePosition` (`:4940`) → `rankLiveTacticalPlays` (`fpsLiveTacticalMind.ts:464`), deterministic, commitment via `committedTravel` and `taskRelease` | danger (`livePositionDanger`, static attacker-spawn origin), coverage, belief pockets territory task writes `goal` before the choice (`:8074–8115`); superseded by the choice in normal runs, but a threshold (`:8073`) deletes the candidate | `move` | CHANGE (P3): continuous value, delete dead writes; CT choice churn §8 |
| T approach `probeGoal` / tacticalChoice | in `decide`: `chooseLiveApproach` over `rankLiveTacticalPlays` scores, deterministic argmax (`:7783`); in executes, released lurks and CT retakes: `selectTacticalApproach` (`:2502`), a weighted draw on `worldRandom` | plays, danger, crowding, allied goals and blackboard claims | – | `move` | CHANGE (RC2): the weighted draw repeats on every think in those phases; episode treatment in the first plan. Commitment: `approachUntil` momentum (`:7807`) and `.4+1.35` retention |
| Goal `p.goal` | the branch of `decide` that runs last, recomputed from scratch on every think | the above | bomb escape (`:7238`), fire escape (`:7262`), territory (`:8074–8115`, superseded by the CT choice), post-round roam (`:4583`), traffic and route repair in `move` | `move`, `applyMotion` | CHANGE (P10/P18): no goal-level commitment outside the T approach (`approachUntil`) and the CT `retainedKey`; §8 |
| Path `p.path` | `findPath` / `findPathsFrom` at goal selection | nav graph, fires | route repair (`move` `:10670`), escapes, `consumePath` | `move` | KEEP (P26/P33 scope) |
| View `aimFocus`, `watchPoint` | `preAim` (`:9416`) | anticipation, intel, route corners | lineup setup (`:1895`), fake contact point (`:6563`), territory pair task (`:8083`) | `updateAiming`, manual aim | KEEP |
| Equipment | `chooseEquipment` (`:9088`) every tick | target, contact, readiness | utility preparation, handoff (`beginHandoff`), knife strike, buy, post-round (sole owner while an opponent lives) — 43 `equip()` sites | `equip` (`:9027`), draw clock `weaponReady` | KEEP; P19 trace of draw resets still owed (run 1 shows 89 gun↔gun switches, no draw-reset loop evident) |
| Trigger | duel BT → `updateDuelAimAndFire` (`:4347`) → `fire` | target, reaction clocks | `tryInformationFire` (`:8915`), `tryPredictionPrefire` (`:8886`), knife `strikeKnife` | `fire`, `traceShot` | P38 scope; record only |
| Utility | `useInformationUtility` (`:6239`), `usePostPlantUtility` (`:6061`), round smoke plan (`fpsSmokePlanner.ts`), `prepareFlashTeam` | utility brain, purposes, team signals | – | preparation BT, `releaseUtilityPreparation` (`:2872`) | KEEP |
| Objective | `objective()` plant/defuse; defuser election `designatedDefuser` (`:1540`, cached per tick) | perceived clock, view | `pullOffDefuse` (rule), bomb escape cancels | channel clocks | KEEP |
| Comms | `radio()`, report queue (`stepJobs`), `fpsLiveComms.ts` huddles/proposals | observations | – | delivery with delay | KEEP; P22 dedup of wakes |
| Mental state | `tickFpsMentalState` each tick (`fpsDetailedExecution.ts:27`) | – | `damage` setback (`:12249`), pro review relief (`:12796`), `:12893` | consumers: sense interval, think interval, reaction, aim input error, softmax confidence | UPGRADE (P7) — see double count below |
| Learning | route learner, utility brain, movement learner, playbook, opponent patterns | outcomes | – | – | KEEP (frozen in official matches) |

Conflicts confirmed by source: external `p.decision` writers (P19), per-think resampling of `p.decision` (P17), per-think re-selection of `goal` without commitment (§8). The territory write is superseded rather than conflicting (P3). No duplicate `informationOrders` writer and no post-round weapon-owner conflict exist in normal runs.

## 7. Stochastic selection and RNG audit

### Streams (constructed `fpsLiveSimulation.ts:473–478`)

| Stream | Seeded as | Live consumers (run 1, draws per live second, all ten actors) |
|---|---|---|
| `random` | match seed | `nextThinkInterval` jitter 15.62; `decide` softmax roll 13.78; `perceivedBombRemaining` 1.31; `damage` .085; `completePlant` .045; `hearBombTick` .004; `stepPostRound` (post-round only). Non-profile actors also draw reaction variation in `perceive` (`:7123`). |
| `executionRandom` | `fpsSkillRandom(seed,'execution-v1')` when skill profiles exist, otherwise **the same object as `random`** | `manualAimPoint` 30.09; `preAim` 13.56; `fire` 6.32; `throwUtility` 4.95; `decide` .70; `stepDuelMovement` .19 |
| `worldRandom` | `'world-v1'` (or `random`) | `selectTacticalApproach` 1.0–1.9 (runs 1–6); `executeGoal` .15 |
| `observationRandom` | `'observation-v1'` (or `random`) | `hear` .67; `reactToIncomingFire` .26; `damage` .19 |
| `movementRandom` | `'movement-choice-learning-v1'` | `learnedContactMotion` 1.54 |
| `learningRandom`, `mechanicsRandom` | own seeds | navigation / combat-mechanics learners |

Total 91.4 draws per live second. In the probe fixture every actor has a skill profile, so the streams are separate. Without profiles (`this.detailed` false) observation, execution and world draws share `random`, and every change anywhere reshuffles everything.

### Selection call sites

| Call site | Selector | Draws | Persistence today | Finding |
|---|---|---|---|---|
| `decide` `:7342` → `evaluatePlayerAction` (`fpsIdentity.ts:75`) | softmax, temperature .42, scores clamped to ±4 (`fpsIdentity.ts:70–72`), inverse-CDF with one uniform | 1 per think, unconditionally | `decisionRetention` ≤ .62 added to the incumbent (`:7341`), reset to 0 by any new contact, damage or call | **Re-rolled every think.** 64% of thinks have no new material evidence; 56–59% of decision changes happen without new evidence (§3). |
| `selectTacticalApproach` `:2502` → `chooseLiveApproach` (`fpsLiveBrain.ts:228–233`) | weighted draw over a "plausible" set, temperature .45–1.25 by deliberation | 1 per call | +.4 to the incumbent, +1.35 more while committed and no fresh certain belief makes another option safer by .5 (`fpsLiveBrain.ts:164–166`) | **Called on every think** during T executes (`executeGoal` `:2293`), released lurks (`attackLurkGoal` `:2483`, `:2493`) and CT retakes (`:7588`): a second per-think re-roll (RC2). The scored in-`decide` T path (`:7783`) is a deterministic argmax (`selectLivePosition`). |
| `nextThinkInterval` `:1460` | uniform jitter ×[.72,1.28] | 1 per think | none needed | Scheduling randomness on the **same stream** as the softmax. |
| `perceivedBombRemaining` / `hearBombTick` | estimate noise | per estimate | cached in `bombClockEstimate` | Fine; but on the shared stream. |
| Other engines: `fpsRoundSimulation.ts`, `fpsSimulationEngine.ts`, `fpsSetPieceRules.ts`, `fpsEconomy.ts` | same `evaluatePlayerAction` | – | – | Recorded 2D / version-4 engine; must not change. |

### What per-think re-rolling does

With an unchanged distribution, the chance of leaving action *a* at least once over *n* rolls is `1-(1-p)^n`. At 2.07 thinks per second the same evidence produces about 124 independent draws per minute, so even an option with a 2% chance is visited within about 25 s on average. The softmax is flat in practice — observed transitions are almost symmetric (coordinate→pressure 482, pressure→coordinate 434; pressure→probe 374, probe→pressure 371) — which is the signature of re-sampling near-equal options, not of scores trending. The ablations in §4 confirm it: a fixed roll removes 91–94% of quiet label changes (§4.2.1).

Three consequences that do not depend on any tuning:
1. **Think rate is a behavioral parameter.** Anything that changes how often an actor thinks (wakes, urgency scaling, skill-based base interval, mental slowdown) changes how often it re-rolls, and so changes its decision distribution over time. The `decisionMaking` channel sets the base interval (`:1452`), so a more skilled decision-maker currently re-rolls *more* often.
2. **Order dependence.** Inverse-CDF selection with one uniform makes the chosen option depend on option order and every other option's probability.
3. **Stream coupling.** Because jitter and softmax share `random` with the bomb-clock estimate, damage and plant draws, an extra or missing think shifts those systems' draws too.

### Recommendation (P17, first plan §14)

Keep the score refresh on every think. Replace the per-think draw with a **persistent Gumbel perturbation per option**: choose `argmax(score/T + g)`, where each `g ~ Gumbel(0,1)` is drawn when an episode opens and kept until (a) the actor's lawful evidence revision changes, (b) a legality change removes or adds an option, or (c) a bounded maximum episode age passes. For one fresh draw this is exactly the current softmax distribution; while evidence is unchanged the choice only moves when scores genuinely re-order. Temperature, candidate scores and the other engines stay untouched.

Alternatives considered:
- *Sticky uniform* (reuse the inverse-CDF roll; the probe's `--sticky-roll`). Simplest, but order-dependent: a probability change in one option shifts every later option's interval. Good as an ablation, not as the design.
- *Argmax / lower temperature.* Rejected by CHECK §10.5 and the owner rule; it removes individuality.
- *Hazard-rate switching* `p(dt)=1-exp(-λdt)`. Makes switching independent of think rate but needs a new tuned λ per option pair; the Gumbel episode gets think-rate independence without a new parameter.
- *Longer think intervals.* Hides the symptom and slows reactions.

Draw source for the perturbations: drawing seven fresh uniforms from `random` per episode would shift every later draw of that stream for an unrelated reason. Recommended: keep exactly today's single `random()` draw per think (same count, same order, so other `random` consumers are not realigned by this change alone); when an episode opens, derive the seven per-option Gumbel values from that draw through a fixed hash of `(draw, option)`; between openings the draw is taken but unused. The unused draw is a deliberate compatibility cost: this change alone does not move other consumers' stream positions (match trajectories still diverge once any decision differs). The planner's `worldRandom` draw (RC2) gets the same treatment. Moving the jitter and the episode draw to a dedicated decision stream is a separate owner decision (§14).

## 8. Confirmed root causes

Measured on Fontessa with one roster; held-out seeds reproduce every effect below. "Confirmed" means an ablation or an observation-only attribution ties the symptom to the mechanism, and the source shows how.

| # | Symptom | Root cause | Evidence | Fix direction |
|---|---|---|---|---|
| RC1 | Tactical label (`p.decision`) changes about 30 times per actor-minute with no new evidence | The softmax in `decide` is re-drawn on every think (`:7342`); every quiet think flips the label with probability 0.34–0.43 | Sticky roll −91% to −94% on both seed sets; flips per quiet think constant across a threefold think-rate range (§4.2.1) | Decision episodes (§7, §14 step 1) |
| RC2 | Approach and retake corridors swap without new information | `selectTacticalApproach` runs the planner's weighted draw on `worldRandom` on every think during T executes (`executeGoal` `:2293`), released lurks (`attackLurkGoal` `:2483`, `:2493`) and CT retakes (`:7588`); retention +0.4, plus 1.35 only while committed and no fresh belief makes another corridor safer | Retake corridor changes ≥ 14% of CT quiet goal changes and reversals (§4.3 item 4); source | Same episode mechanism on the planner's draw (§14 step 1) |
| RC3 | Bomb carrier runs past the entry toward the plant spot and back behind it | Carrier mode is an argmax recomputed every think over scores that jump on a binary `leadMoving` (`:7639`); the 3.5 s advance commitment does not apply in that state | ≥ 32% of T quiet reversals (§4.3 item 1) | Continuous lead-activity input; commitment applied in the selector for both modes (§14 step 2) |
| RC4 | Ts switch between their own approach and following the entry | `evaluateFollowVsSpread` reads a binary `frontActive` (`:7828`) on every think | ≈ 10% of T quiet reversals (§4.3 item 2) | Same continuous input (§14 step 2) |
| RC5 | CT holds swap between near-equal spots | Deterministic re-ranking over inputs that move every tick; `retainedKey` lapses at the point once `until` passes (`:5070`) | CT `tacticalChoice` changes follow think rate (6.9 / 10.1 / 12.3) and ignore the roll; ≥ 8% of CT quiet goal changes are hold swaps (§4.2.3, §4.3 item 5) | Retention that ends on evidence, stall or bounded age instead of a timer at the point (§14 step 2) |
| RC6 | Every effect above scales with think rate; skill changes it | The think base depends on `decisionMaking` (`:1452`); 58 wake sites, the largest (report delivery, `:3436`) waking every ally on every report | Think-scale ablations (§4.2.1, §4.2.3); 1,706–1,748 report wakes per run | Make quiet thinks behaviour-neutral first (RC1–RC5); then narrow wakes (P22, Wave 1) |
| RC7 | A/B comparisons move combat outcomes | `this.random` is shared by think jitter, the softmax, damage, plant and bomb-clock draws | Source (§7); scores change between runs that change nothing about combat (§4.2.8) | Owner decision: a dedicated decision stream (§14) |

Not root causes of a measured symptom, but confirmed defects: the stale checked-in worker bundle (§2.1, workflow only), the mental confidence double count (§2.9), three external `p.decision` writers (§2.8), the territory deletion threshold (§2.6), process/outcome mixing in the pro review (§2.10).

Not reproduced: T-spawn circling at scale (§4.2.5). Not explained: the T-sided first halves (72% T over 96 rounds, §4.2.7); the 4 s oscillation share (§4.2.4), which does not respond to decision-layer ablations.

## 9. Unprobed step timing and the test-suite baseline

### 9.1 Step timing (no probe)

Machine state: Ryzen 7 PRO 5850U (16 threads), 24 Docker containers running, load average 1.8–2.2 during the runs. Not a quiet machine in the AGENTS sense; treat the tails as upper bounds.

| Run | live steps | p50 | p95 | p99 | p99.9 | max | > 8 ms | > 16.7 ms | > 33.3 ms |
|---|---|---|---|---|---|---|---|---|---|
| `time-live-steps.mjs`, 101 + 202, 16 rounds (`sim.step()` only) | 37,018 | 4.7 ms | 23.9 ms | 44.5 ms | 111 ms | 310 ms | 36% | 11.2% | – |
| `benchmark-live-fps.mjs` seed 1337, 3,600 steps (step + snapshot) | 2,491 | 4.0 ms | 24.0 ms | 48.3 ms | – | 169 ms | – | 10.3% | 2.6% |
| same, seed 9127 | 2,544 | 4.3 ms | 24.6 ms | 46.3 ms | – | 291 ms | – | 12.5% | 2.5% |

- The timing run's hashes equal run 1's: the same matches, measured without the probe. The probe adds about 37% at p50 (6.5 ms probed).
- Mean live step 7.9 ms, so the simulation runs about four times faster than real time on average. About 1% of steps exceed the 33.3 ms real-time budget of one tick; the broadcast worker then catches up with whole steps, which cannot change play.
- Non-live steps (freeze, post-round): p50 0.09–0.14 ms; one post-round step took 169 ms.
- Compared with the 7 Dec record (seed 1337: p50 6.26, p95 33.2, p99 60.3 ms on its machine), today's figures are similar or lower.
- The probed runs locate the cost: `decide` is about 99–214 ms per live second depending on think rate (§4.1), the largest single evaluator, and the slowest steps coincide with single heavy calls (`chooseSaveSpot` up to 378–398 ms, `decide` up to 408–435 ms, `reassessTacticalOpportunity` up to 141 ms). The first plan does not change the number of thinks, so it should not change CPU; narrowing wakes (Wave 1) is the CPU lever.

### 9.2 Test-suite baseline (`check:game`, split into its four commands)

Run from `EsportsClash.Web` on the unchanged `2ee3c8b` snapshot, after the probe runs (a first attempt was cut off when the session ended and is discarded; the log records it).

| Command | Result |
|---|---|
| `node scripts/sync-fps-player-architecture.mjs --check` | pass |
| `node scripts/validate-design.js` | pass |
| `node --test src/*.test.mjs` (TAP, 947 s) | **1,124 tests: 974 passed, 140 failed, 10 skipped** |
| `npx tsc -b` | pass |

- Every failure is an assertion (135 `ERR_ASSERTION`, 5 subtest failures); none is a timeout. The 140 are spread over 51 files; the largest are `fpsLiveTactics` 13, `fpsLiveRouting` 10, `fpsLiveAutonomy` 7, `fpsProTacticsRegression` 7, `fpsBridgeBombAndBuy` 6, and `fpsFontessaVisual20261120`, `fpsLiveIntel`, `fpsLiveUtilityDecisions`, `fpsUtilityBrain` 5 each. Names, files and first error lines are in `docs/data/fps-ai-wave0a-20261210/check-tests-failures.tsv`.
- **They are deterministic, not load artifacts.** Rerunning five of the files serially (`--test-concurrency=1`: `fpsLiveTactics`, `fpsLiveRouting`, `fpsLivePerformance`, `fpsPathSearch`, `fpsLiveRenderPerformance`) gives the same 28 failures as the parallel run.
- **This is far above the last recorded baselines** (17–22 failures on 5–6 Dec, AGENTS.md). Since then the 7 Dec unified-Fontessa work changed the map and removed the legacy runtime, the 8 Dec integration skipped post-change tests at the owner's request, and three commits (`e12565c`, `a6fc630`, `2ee3c8b`) have no test record. Which change broke which test is **not diagnosed here**. Following AGENTS ("It predates this change" is not a diagnosis), these are not yet classified as stale fixtures or player-facing regressions.
- Several failing tests guard exactly what this audit found or what the first plan changes:
  - `fpsRealismPolish20261202` 5, "Defense commitment retains active plays cleanly and follow-vs-spread continuity reduces flip-flopping" (expected `hold:A:1`, got `hold:A:0`): the guard for RC4/RC5 already fails.
  - `fpsAdaptationAndChoice20261203` 9 (stranded bot drops off a platform), whose fixture can no longer build "a raised spot with no route out".
  - `fpsLiveRouting`, "restaurant spawns have routes out from under their overhead roof" and "all 80 valid restaurant start/exit combinations physically reach their routes": candidates for the owner's stale-movement observation.
  - `fpsLiveTacticalMind20261202` (3v1 crossing check and rotation), `fpsFontessaMidroundAndBridge20261130` 3 (CT calls allow travel time) and `fpsLiveAutonomy` (market gap, Mid split, CT covering the device).
- Consequence for the first plan: "no new failing test names" is a weak acceptance criterion against 140 failures, several of them in the subsystems the plan touches. See the triage decision in §14.

## 10. P1–P24 matrix

Status uses CLAUDE_PROMPT §12 (implemented, partial, missing, redundant, conflicting); the CHECK §19 state follows in brackets. Nothing is `approved` or `implemented and verified`. "Measured" refers to §3–§4 and §9; everything else is source inspection at `2ee3c8b`. Recommendation verbs: add, remove, change, upgrade, consolidate, keep, reject.

### P1 — Unified approach context and protocol awareness (Wave 1)
- **Current:** `p.approachContext = {expectedThreat, timePressure, uncheckedUncertainty}` is computed once per think in `decide` (`:8155`) from the influence grid (`sampleInfluenceUncertainty`), the nearest choke and the side brief. About 14 consumers read it: duel fight/reset options (`:3996`, `:4092`), equipment readiness (`:8318`, `:8919`), creep and movement urgency (`:9185`, `:10274`, `:10288`, `:10452`), crouch (`:11004`), sustained-fire cover (`:11959`).
- **Status:** partial [gap confirmed]. Threat, uncertainty and time pressure are shared; exposure, friendly support, information freshness and route progress are recomputed locally by consumers.
- **Evidence:** source; the stale checked-in bundle still carries the older `objectiveUrgent` field (§2.1).
- **Recommendation:** upgrade.
- **Proposed solution:** rename the planner input in `fpsLiveBrain.ts:32` to `LiveApproachPlanInput`; add a context field only when two or more consumers already compute it, and delete their local copies in the same change.
- **Dependencies:** P11 freshness, P14 support, P10 progress.
- **Risks:** double counting when a consumer keeps its local term next to the shared one (CHECK §18.1).
- **Verification:** per-field consumer inventory; multi-seed directional tests (more unchecked uncertainty → gun drawn earlier).
- **Priority:** medium, after Wave 0B.

### P2 — Evidence-driven tactical reassessment (Wave 1)
- **Current:** individual: about 58 `nextThink` wake writers; delivered reports wake every living ally to +0.15 s (`:3436`). Team: the evaluator bypasses its 1.25 s cadence when an area's identified count rises, on a first device sighting or on utility pressure ≥ 0.6 (`:5401`); fallen sites are answered at once (`:5392`), once per death count.
- **Status:** partial [gap confirmed]. What counts as evidence is a count comparison; nothing records whether evidence was new.
- **Evidence:** measured report → decide p50 0.17 s; observed → delivered p50 0.60 s; evaluator passes stay at 801–1,054 per run across a threefold change in caller thinks (§4.2.6).
- **Recommendation:** upgrade.
- **Proposed solution:** once P22's evidence revision exists, the evaluator bypass reads "revision advanced with a team-relevant kind" instead of count comparisons; the 1.25 s cadence stays as the fallback; the evaluator stays the sole order writer.
- **Dependencies:** P22; the 5 Dec call-loop fix (`fallenAnswered`); `contain` priced as a default.
- **Risks:** call-loop regression; slower response if a real evidence kind is missing from the revision.
- **Verification:** CHECK §20 fixtures (duplicate burst vs new corroboration; call replaced before arrival, including `contain`); observation → call → first physical response latency p50/p95 per stage (not yet measured).
- **Priority:** high (Wave 1).

### P3 — Dynamic positional intelligence (Wave 2)
- **Current:** territory tasks come from `composeFreeDefenseTerritory` at round start (`:3266`) and `evaluateEmptySpaceExpansion` in CT `decide` (`:8041`). The territory block's `goal` write (`:8074–8115`) is superseded by `chooseDefensePosition` (`:8125`) in every normal run; the task survives as the candidate `assigned:territory` (+1.15, `:5021–5023`). The threshold `contactRisk > pushDrive` (`:8073`) deletes the task. Positions also use authored per-map lists (`.holds` 53 references, `.retakeStaging` 9, `.postPlant` 10, `.rally` 5, `.anchorPoints` 2) and four `(round+slot)%n` rotations (e.g. `:7491`, `:7975`).
- **Status:** partial [gap confirmed]: a scripted threshold, a flat task prior, slot rotations; not a second final authority (§2.6 correction).
- **Evidence:** source; CT `tacticalChoice` churn is think-rate driven (6.9 / 10.1 / 12.3, §4.2.3).
- **Recommendation:** change.
- **Proposed solution:** fold `contactRisk` into the candidate's value as a continuous term (the candidate loses value as risk rises instead of vanishing); delete the dead `goal`/`intent` writes; replace slot rotations with scored choice among the same lists; later generate staging and post-plant points from the nav graph (owner rule of 2026-12-03).
- **Dependencies:** P4 danger; the CT commitment fix of the first plan (§14).
- **Risks:** the 5 Dec regression (holds ranked by danger alone → T win 79%); T/CT balance shifts.
- **Verification:** objective coverage, CT spread, T win and plant rates on matched and held-out seeds; a directional test (higher contact risk → lower chance of keeping the forward task).
- **Priority:** high (Wave 2).

### P4 — Probabilistic threat origins (Wave 2)
- **Current:** CT hold generation and play danger use the attackers' spawn as the only origin (`:5009`, `:5083`, `:7939`, `:7943`); other callers pass dynamic origins (`:6267`, `:8248`, `:8823`); caches key on origin coordinates, floor and 1 m cell (`fpsLivePositionDanger.ts:45–143`).
- **Status:** partial [gap confirmed].
- **Evidence:** source.
- **Recommendation:** change.
- **Proposed solution:** a fixed, prewarmable origin set per map (corridor mouths from `discoverSiteCorridors()`), weighted by the team's lawful belief (`tacticalBeliefFor`, influence grid). Exposure stays cached per (origin, floor, cell); only the weighted sum is new.
- **Dependencies:** P11, `prepareSiteCorridors` freeze-time prewarm.
- **Risks:** cache size × origins; step-time tails; post-plant use (danger is unused after the plant today).
- **Verification:** identical lawful knowledge with different hidden truth → identical danger; cache hit rate; step p99 (§9).
- **Priority:** high (Wave 2).

### P5 — Weapon-aware tactical positioning (Wave 4)
- **Current:** `liveWeaponRangeFit` is used 7× in the simulation and 2× in `fpsLiveTacticalMind.ts`; approach planning takes `preferredRange` (`:7767`) and enemy profiles from `inferEnemyWeaponProfile`.
- **Status:** partial [gap confirmed].
- **Evidence:** source.
- **Recommendation:** upgrade.
- **Proposed solution:** route position scoring through the calibrated shot model (AGENTS: a self-estimate must use the engine's own volumes and measured error), not a new combat model.
- **Dependencies:** Sol P38–P45 calibration.
- **Risks:** miscalibrated self-estimates reversing gradients (the 3 Dec headshot lesson).
- **Verification:** directional tests (sniper → longer engagement distances) across seeds.
- **Priority:** medium.

### P6 — Adaptive fakes and deception (Wave 4)
- **Current:** fakes are seed-play flags with fixed windows and thresholds (`fpsLivePlays.ts:19–35`, `fakeWindow`, `fakeOpenBelow`) and a `fake` play kind in T individual scoring (`:7743`); the team evaluator has no deception option (`fpsLiveOpportunities.ts:5`).
- **Status:** conflicting [gap confirmed]: fixed windows are the scripted pattern CHECK rejects.
- **Evidence:** source.
- **Recommendation:** change (later).
- **Proposed solution:** one scored evaluator option fed by lawful opponent-response evidence; remove the fixed windows when it lands.
- **Dependencies:** P2, P8.3.
- **Risks:** new call loops; T balance.
- **Verification:** rotation-response metrics with and without the option; no fake when no opponent responds.
- **Priority:** low.

### P7 — Personality-driven mental adaptation (Wave 5; one fix earlier)
- **Current:** one `setback` scalar (raised by ally deaths `:12249`, lowered by pro review `:12796`, `:12893`) lengthens sensing (+0.14 s at 1.0) and thinking (+16%). Loss-based `scorePressure` (`:703`) raises reaction time (+22%) and aim input error (`:11660`) and lowers softmax confidence. Confidence subtracts both `losses·.04` and `.16·scorePressure`, and `scorePressure` is built from `losses/5` (`fpsDetailedExecution.ts:23`). Personality enters only through `pressureSensitivity` in the softmax momentum (`fpsIdentity.ts:62`).
- **Status:** partial [gap confirmed]: double count.
- **Evidence:** source.
- **Recommendation:** change (fix), upgrade (expansion).
- **Proposed solution:** remove `losses·.04` from the confidence (keep `scorePressure`, which already carries losses); later derive differentiated transient responses from the four personality dimensions.
- **Dependencies:** none for the fix.
- **Risks:** confidence shifts change late-half decisions; small.
- **Verification:** unit check that losses enter confidence once; multi-seed save and force rates unchanged in sign.
- **Priority:** medium (fix, Wave 1), low (expansion).

### P8.1 — Three-dimensional positional intelligence (Wave 2)
- **Current:** perches (`selectPerchForHold` `:8820`) are scored with `elevationSeeking`/`offAnglePreference` tendencies plus retention (`:7962`) and filtered for exposure against the watch point; `levelAllowed` is checked 12× in the simulation.
- **Status:** partial [gap confirmed]: elevation is rewarded by preference, its consequences only through the exposure filter.
- **Evidence:** source.
- **Recommendation:** upgrade.
- **Proposed solution:** score elevation through P4's weighted exposure (consequence) and keep the tendency as preference; keep `levelAllowed` gating.
- **Dependencies:** P4.
- **Risks:** perches that cannot see the site (5 Dec lesson).
- **Verification:** coverage of the objective from chosen perches; perch use by tendency across seeds.
- **Priority:** medium.

### P8.2 — Adaptive multi-vector retakes (Wave 3)
- **Current:** `updateRetake` phases `regroup → utility → breach` from perceived clock, living count, staging arrival and utility (`:2200`); `evaluateRetakeCohesion` (`fpsSpatialAwareness.ts:581`); corridors from `discoverSiteCorridors()`; staging from authored `retakeStaging`; `retake` approach choice through `selectTacticalApproach` (`:7588`).
- **Status:** partial [gap confirmed].
- **Evidence:** source.
- **Recommendation:** keep the phases (owner contract 2026-12-07); upgrade approach combinations.
- **Proposed solution:** score retake approach combinations over generated corridors with the team's lawful belief; replace authored staging later (owner rule).
- **Dependencies:** P4, P12.
- **Risks:** bomb expiry; retake balance (open since 5 Dec).
- **Verification:** retake trace (`--retake-trace`); post-plant conversion bands on matched and held-out seeds.
- **Priority:** medium.

### P8.3 — Opponent conditioning (Wave 4)
- **Current:** `recordFpsOpponentPattern` / `knownFpsOpponentExploit` (`fpsOpponentPatterns.ts:15`, `:145`); playbook Thompson choice with per-opponent counters (`fpsLivePlaybook.ts`).
- **Status:** partial [gap confirmed]: confidence weighting of expectations is thin.
- **Evidence:** source.
- **Recommendation:** upgrade (later).
- **Proposed solution:** weight exploits by observation count and recency; feed them to the evaluator as score inputs only.
- **Dependencies:** P2, P6.
- **Risks:** over-fitting to one opponent; frozen learner compatibility.
- **Verification:** multi-match direction tests (more repeats → stronger counter).
- **Priority:** low.

### P9 — Team utility coordination (Wave 3)
- **Current:** smoke sets use greedy marginal coverage (`chooseLiveSmokeSet`, `fpsSmokePlanner.ts:144`); flashes timed through `prepareFlashTeam`; 5-factor grading judges outcomes.
- **Status:** partial [gap confirmed] (smokes only).
- **Evidence:** source.
- **Recommendation:** upgrade.
- **Proposed solution:** extend marginal coverage to mixed packages (smoke + flash + molotov) over the same candidates; keep arcs, staging, release locks and buy caps authoritative.
- **Dependencies:** P14 (teammate timing).
- **Risks:** team flashes; execute timing.
- **Verification:** utility outcome grades and team-flash rate across seeds.
- **Priority:** medium.

### P10 — Persistent movement intent and T-spawn circling (Wave 0B/1)
- **Current:** T approach commitment is `approachUntil` (2 s + travel, renewed by 1.5 s when re-selected, `:7807–7808`) with momentum decaying by `stuckFor` in `chooseLiveApproach`; CT uses `retainedKey` (`:5070`) with a selector bonus (`:5086`) that lapses when `until` passes at the point; every other `goal` branch is recomputed from scratch on each think.
- **Status:** partial [gap confirmed]: goal re-selection without commitment; T-spawn circling not reproduced at scale (§4.2.5).
- **Evidence:** measured: goal churn and reversals follow think rate, not the roll (§4.2.2–3); attribution in §4.3.
- **Recommendation:** change.
- **Proposed solution:** first plan step 2 (§14): continuous teammate-activity inputs for the carrier and follow choices, the previous mode as a retention term in the selector, and CT hold retention that ends on an evidence revision instead of a timer; decay with stall as today; count commitment once, in the selector.
- **Dependencies:** P22 (minimal evidence revision); P18.
- **Risks:** stale goals after evidence the revision misses; slower re-routing in fights (commitment applies outside fights only, as today).
- **Verification:** quiet goal changes and reversals no longer scale with think rate (rerun the think-scale ablations); multi-seed objective timing and T/CT balance within bands.
- **Priority:** critical.

### P11 — Information lifecycle and confidence (Wave 2)
- **Current:** `fpsLiveIntel.ts`: per-source lifetimes, certainty decay, radius growth, `via` provenance, negative evidence (`clearLiveIntel`), device memory; influence-grid uncertainty; per-team tactical belief.
- **Status:** implemented in the store; partial in consumers [already satisfied / gap confirmed].
- **Evidence:** source; consumer issues are P22's count-based tests and the `confirmedDeaths` question (§13).
- **Recommendation:** keep the store; upgrade consumers.
- **Proposed solution:** consumers read beliefs with age and certainty instead of counts; owner ruling on kill-feed knowledge before touching `confirmedDeaths`.
- **Dependencies:** owner ruling (gates P36/P37).
- **Risks:** leaking hidden state if a consumer reads engine truth.
- **Verification:** "same lawful knowledge, different hidden truth → same decision" fixtures.
- **Priority:** high for the owner ruling.

### P12 — Dynamic responsibility redistribution (Wave 3)
- **Current:** `assignFpsRoundDuties` (deterministic, no RNG) re-elected every 1 s and at once on death, with a communicated handover delay and single-holder release (`:675–692`).
- **Status:** implemented [already satisfied].
- **Evidence:** source; duty changes are part of the probe's evidence signature.
- **Recommendation:** keep.
- **Proposed solution:** none now; measure churn with `scripts/diagnose-role-duties.mjs` before any change.
- **Dependencies:** –
- **Risks:** –
- **Verification:** duty churn per round across seeds.
- **Priority:** low.

### P13 — Tactical opportunity cost (Wave 4)
- **Current:** priced in places (`contain` pays for the gap it leaves, task costs `:3996`, travel in plays); absent from the individual softmax.
- **Status:** partial [gap confirmed].
- **Evidence:** source.
- **Recommendation:** upgrade inside existing evaluators only.
- **Proposed solution:** add the cost of the abandoned responsibility to options that leave it (e.g. leaving a solo-held lane), from the same coverage terms the CT chooser already computes.
- **Dependencies:** P3, P14.
- **Risks:** double counting with `siteProtection` and `homeDuty`.
- **Verification:** directional test (sole guard → lower value of leaving).
- **Priority:** medium.

### P14 — Teammate action forecasting (Wave 3)
- **Current:** allied goals and blackboard claims feed crowding and reservations (`chooseLiveApproach`, `blackboardClaimedPoints`); trade partners position off the lead's goal (`cover:trade`, `:7725`); flash support uses forecast detonation. No explicit teammate ETA or readiness estimate.
- **Status:** partial [gap confirmed].
- **Evidence:** source. Teammates' current goals are read with no delay; whether that counts as lawful team comms is undecided.
- **Recommendation:** upgrade.
- **Proposed solution:** route projections from `fpsLiveTacticalMind.ts` give each teammate an ETA to its committed goal; with goal commitment (P10) these forecasts become stable enough to use.
- **Dependencies:** P10 (forecasts of uncommitted goals are noise).
- **Risks:** coupling: everybody's choice depends on everybody's goal; ordering effects within a tick.
- **Verification:** trade-window hit rate; entry/trade timing across seeds.
- **Priority:** medium.

### P15 — Human-like decision imperfections (Wave 5)
- **Current:** sense interval, attention debt, comms delay, softmax temperature 0.42, motor error and reaction.
- **Status:** implemented in mechanism; calibration not measured [already satisfied / not inspected].
- **Evidence:** today most decision noise comes from per-think re-rolling (§4.2.1), which is not a human mechanism.
- **Recommendation:** keep; re-measure after P17.
- **Proposed solution:** none until episodes land; then compare decision diversity across personalities.
- **Dependencies:** P17.
- **Risks:** over-stable bots after P17 if temperature is left too low; check identity metrics.
- **Verification:** per-personality action distributions over seeds before and after.
- **Priority:** low.

### P16 — Decision quality vs execution quality (Wave 5)
- **Current:** `evaluateProRound` (`fpsLiveProEvaluator.ts:203`) mixes process and outcome (`wonTeam` +10, `:239`); its `rewardDelta` (`:301`) lowers live `setback` (`:12796`).
- **Status:** conflicting [gap confirmed].
- **Evidence:** source.
- **Recommendation:** change.
- **Proposed solution:** score decisions from pre-decision lawful evidence and execution separately; only the decision score relieves `setback`; frozen official learners untouched.
- **Dependencies:** P24 telemetry for pre-decision snapshots.
- **Risks:** mental-state shifts in later rounds.
- **Verification:** the same decision scores the same in a won and a lost round.
- **Priority:** medium.

### P17 — Multi-frequency decision-making and polling
- **Current:** §3–§5, §7.
- **Status:** conflicting [gap confirmed]: every think re-rolls `p.decision` (13.8 rolls per live second). `selectTacticalApproach` re-rolls too (`worldRandom`, 1.0–1.9 draws per live second), on every think during T executes, released lurks and CT retakes (RC2); the scored in-`decide` T path is a deterministic argmax.
- **Evidence:** §4.2.1: 91–94% of quiet label changes vanish with a fixed roll, on both seed sets; retake-corridor re-rolls are ≥ 14% of CT quiet goal changes (§4.3).
- **Recommendation:** change.
- **Proposed solution:** decision episodes (first plan step 1, §14; design in §7): keep the rescore every think; select by `argmax(score/T + g)` with per-option Gumbel values kept until a material evidence revision, a legality change or a bounded episode age.
- **Dependencies:** P22 (minimal revision).
- **Risks:** missing evidence kinds make bots stale; decision-pinning tests will shift.
- **Verification:** quiet label changes per minute no longer scale with think rate; a fresh episode reproduces the softmax distribution (statistical test); determinism.
- **Priority:** critical.

### P18 — Action commitment and interruption
- **Current:** three separate retention forms: `decisionRetention` (`:7341`, ≤ 0.62, reset by contact, damage or a new call), T approach momentum and retention (`chooseLiveApproach`), CT `retainedKey` and `committedTravel`. No stored expected outcome or interruption reason.
- **Status:** partial [gap confirmed].
- **Evidence:** source; §4.2.3.
- **Recommendation:** upgrade.
- **Proposed solution:** with episodes, each commitment records why it ended (evidence kind, legality, age, arrival, stall); retire `decisionRetention` only if measurement shows it double-counts with the episode.
- **Dependencies:** P17, P10.
- **Risks:** double commitment (AGENTS "count commitment once").
- **Verification:** episode-end reasons distribution; no rise in stuck or stall time.
- **Priority:** critical (rides with P17/P10).

### P19 — Decision ownership and concurrent channels
- **Current:** §6. Three external `p.decision` writers (`:2745`, `:3087`, `:4759`).
- **Status:** conflicting [gap confirmed].
- **Evidence:** source.
- **Recommendation:** consolidate.
- **Proposed solution:** external writers become evidence inputs (flash window, smoke disturbance, trade request) that bump the actor's revision and enter the selector's scores; `:3087`'s scripted "everyone within 18 m pressures" becomes a lawful observation.
- **Dependencies:** P22, P17.
- **Risks:** slower trade and flash responses if the scored value is too weak.
- **Verification:** trade-response latency and flash follow-up rates across seeds; no external writes left (grep).
- **Priority:** high (Wave 1).

### P20 — Adaptive attention and information processing
- **Current:** sensing adapts (focused-hold shortcut `:696–701`); thinking adapts by urgency; the think base depends on `decisionMaking` (`:1452`).
- **Status:** partial [gap confirmed]: today skill changes the re-roll and re-selection rate, a hidden identity effect.
- **Evidence:** source; §4.2.1–3.
- **Recommendation:** keep the cadence; re-measure after P17/P10.
- **Proposed solution:** once think rate is behaviour-neutral in quiet periods, skill→cadence only changes responsiveness; keep it unless identity metrics show otherwise.
- **Dependencies:** P17, P10.
- **Risks:** –
- **Verification:** the think-scale ablation after the first plan.
- **Priority:** medium.

### P21 — Predictive scheduled decisions
- **Current:** a few predictive wakes (`tradeSwing.at` `:3505`, flash windows `:2746`, `planAssessmentAt`, retake phases).
- **Status:** partial [gap confirmed].
- **Evidence:** source.
- **Recommendation:** upgrade later; no new clock.
- **Proposed solution:** after P17/P10, predictive wakes are a CPU optimization (extra thinks no longer change behaviour); add them only where latency is measured to matter.
- **Dependencies:** P17, P10, P24.
- **Risks:** –
- **Verification:** latency per stage.
- **Priority:** low.

### P22 — Event priority, provenance, deduplication
- **Current:** intel carries `via`/source/observed time; reports are delayed; the IGL evidence test is count-based; report delivery wakes all allies regardless of novelty; carrier death wakes all ten actors (`:12657`); combat entry wakes allies within 18 m without comms (`:7092`).
- **Status:** missing (no evidence revision) [gap confirmed].
- **Evidence:** 64–68% of thinks carry no material evidence by the probe's signature; report delivery is the largest wake source (§2.4).
- **Recommendation:** add.
- **Proposed solution:** a per-actor `evidenceRevision` bumped at the existing lawful-evidence sites (new sighting or loss, damage, delivered report that changes a belief, order change, duty change, device status, observed utility) — the minimal version in the first plan; later, wakes fire only on a revision bump.
- **Dependencies:** none; P17, P10, P2 build on it.
- **Risks:** a missed evidence kind makes bots ignore it until the episode ages out (bounded).
- **Verification:** a fixture per evidence kind shows a bump; duplicate reports do not bump.
- **Priority:** critical (minimal version in the first plan).

### P23 — Deterministic scheduling and performance
- **Current:** fixed step, simulation clock, whole-step worker pumps, rotated actor order, round-start stagger, per-tick caches. Probed runs are hash-identical to unprobed. The checked-in worker bundle is stale (§2.1); no runtime path loads it. `this.random` is shared by think jitter, the softmax and five other systems.
- **Status:** implemented [already satisfied for scheduling; gap confirmed for the stale artifact and the shared stream].
- **Evidence:** §3 determinism; §9 unprobed timing.
- **Recommendation:** keep the scheduler; change the artifact workflow; owner decision on a dedicated decision stream.
- **Proposed solution:** rebuild the worker and add the rule "rebuild after any engine source change"; optionally move think jitter and the episode draw to `fpsSkillRandom(seed,'decision-v1')`.
- **Dependencies:** –
- **Risks:** a dedicated stream changes every seeded outcome once.
- **Verification:** zero diff between a fresh and the checked-in bundle; hash identity of probed vs unprobed runs.
- **Priority:** medium (artifact, first plan step 5); the stream is an owner decision.

### P24 — Bot decision telemetry
- **Current:** `probe-decision-lifecycle.mjs` (opt-in, outside the engine, hash-identical) and `time-live-steps.mjs`; existing audits `audit-live-polish`, `audit-live-calls`, `audit-live-opportunities`, `trace-live-loitering`, `score-cs2-realism`, `diagnose-role-duties`.
- **Status:** partial [gap confirmed]: no causal latency chain (observation → call → physical response), no per-option score decomposition.
- **Evidence:** §3–§4.
- **Recommendation:** upgrade incrementally, outside the engine.
- **Proposed solution:** extend the probe with episode-end reasons and the latency chain as each batch needs them; ask before adding engine fields.
- **Dependencies:** –
- **Risks:** probe drift from engine internals (it wraps private methods by name; it reports missing hooks).
- **Verification:** probed = unprobed hashes on every run.
- **Priority:** high, incremental.

## 11. Counterproposals to CHECK.md

| CHECK item | Counterproposal | Evidence |
|---|---|---|
| §10.1 multi-frequency polling table (micro 50–150 ms, local 150–350 ms, …) | Do not introduce new polling layers first. The measured problem is not how often bots think but what a think does: it re-rolls two draws (RC1, RC2) and re-selects goals without commitment (RC3–RC5). Fix those, then re-measure cadence. The existing organic think interval (.16–1.45 s) and per-tick physical execution already separate the layers the table describes. | §3–§4: no-evidence decision changes, symmetric transitions; think gap p50 .40–.43 s |
| §10.2 dependency-aware invalidation as a general framework | Start with one per-actor evidence revision counter bumped at the existing lawful-evidence sites. A per-domain dependency graph is premature until a second consumer needs it. | P22 row |
| §16 / P23 "stagger expensive evaluations" | Already present at round start (`:3248–3249`); thereafter the seeded jitter decorrelates thinks. Probed tails come from single heavy calls (`chooseSaveSpot` p99 230 ms probed, `decide` max 408 ms probed), not alignment. Unprobed, the live step is p99 44 ms and max 310 ms (§9.1), with the worst steps on single heavy calls; staggering would not remove them. | run 1 evaluator cost |
| P3 "retire territory" | Nothing to retire as an authority: in normal runs the territory goal is already only a candidate (`assigned:territory`). Convert the deletion threshold (`:8073`) into a continuous value and delete the dead `goal`/`intent` writes; keep zone control, clearing and the candidate. | §6, P3 |
| P10 persistent movement intent as its own mechanism | No new movement-intent layer: put commitment in the existing selectors that flip goals (carrier, follow, CT holds, approach draws), ending on evidence, stall or bounded age. T-spawn circling was not reproduced at scale, so no spawn-specific fix. | §4.2.5, §4.3, RC3–RC5 |
| P4 "distributed threat hypotheses" | Use a fixed, prewarmed origin set per map (corridor mouths from `discoverSiteCorridors()`) with belief-weighted sums, so cache keys stay finite and origin identity stays exact. | cache contract (AGENTS "Key position-danger origins…") |
| P6 deception as a new set of behaviors | One scored evaluator option fed by lawful response evidence; delete the fixed fake windows in `fpsLivePlays.ts` when it lands. | `fpsLivePlays.ts:19–35` |
| P8.1 "score elevation by consequences" | Agreed; implement through P4's weighted exposure instead of a separate elevation model. | – |
| P20 "same scheduler for all players" | Keep the skill-dependent think base for responsiveness once P17 and P10 make quiet thinks behaviour-neutral; revisit only if identity metrics show cadence still drives choices. | `:1452` |
| P21 predictive wakes | Low value until P17 and P10 land: once extra thinks no longer change choices, predictive scheduling is a CPU optimization, not a behavior fix. | – |
| P24 engine-side decision telemetry | Keep diagnostics outside the engine (owner instruction for this assignment); the probe already achieves hash-identical observation by delegation. Ask the owner before adding engine fields. | §3 determinism |

## 12. Redundant or obsolete systems, revised roadmap

### 12.1 Redundant or obsolete

| System | Why | Disposition |
|---|---|---|
| Territory `goal`/`intent`/`watchPoint` writes in CT `decide` (`:8074–8115`) | Superseded by `chooseDefensePosition` in every normal run; only the point survives as `planned` | Delete the writes in Wave 2 (P3); keep the task as a candidate |
| Six commitment forms with different semantics: `decisionRetention` (`:7341`), approach momentum and retain bonus (`fpsLiveBrain.ts`), CT `retainedKey`/`keepUntil` and the re-added `hold:smart` key (`:5015–5019`, `:8130`), carrier `carrier-advance` 3.5 s (`:7640`), follow `until` 8 s (`:7654`, `:7847`) | Each lapses on its own timer or condition; none ends on evidence | Consolidate behind one episode/commitment helper once the first plan proves it (Wave 1) |
| Two selection semantics in `chooseLiveApproach` (deterministic argmax with `tacticalScores`; weighted draw without) | The same planner both samples and maximises, depending on the caller | One semantics after step 1 (episodes make the draw stable) |
| Fixed fake windows (`fpsLivePlays.ts:19–35`) next to the `fake` play kind (`:7743`) | Two deception mechanisms, one scripted | Replace with one evaluator option (P6, Wave 4) |
| `losses·.04` in the softmax confidence | Duplicates `scorePressure` | Remove (P7, Wave 1) |
| Two `LiveApproachContext` interfaces | Name clash | Rename the planner input (P1) |
| Unconditional wakes: report delivery (`:3436`), carrier death (`:12657`), combat entry (`:7092`) | Wake on events that carry no new evidence for most recipients | Wake on an evidence-revision bump only (P22, Wave 1) |
| Legacy rule chain (`:5834–6008`), static opening assignments | Run only under `diagnostics.staticRoles` / `fixedTactics` | Keep as ablation controls; they are used by `--fixed-tactics` audits |
| Checked-in `dist-worker/fps-engine.mjs` | No runtime consumer (§2.1); stale | Keep it rebuilt as the AGENTS verification artifact, or stop checking it in (owner decision) |

### 12.2 Revised roadmap

Changes to CLAUDE_PROMPT §10's order, from the measurements:

- The minimal P22 evidence revision moves into Wave 0B: episodes (P17) and goal commitment (P10/P18) need it.
- P10 goal commitment moves into Wave 0B: it is the measured cause of goal churn and reversals, and the selection fix alone does not touch it.
- P14 (teammate forecasting) waits for P10: forecasts of goals that change every think are noise.
- P21 (predictive wakes) drops to a CPU optimization once quiet thinks are behaviour-neutral.

| Wave | Content | Depends on |
|---|---|---|
| 0B (first plan, §14) | Evidence revision (minimal); decision episodes for both draws (RC1, RC2); selector-level commitment for carrier, follow and CT holds (RC3–RC5); property tests; before/after measurement; worker rebuild and records | – |
| 1 | P19 external `p.decision` writers → evidence inputs; P2 evaluator bypass on revision; P22 wakes only on revision bumps; P7 double count; P1 rename; one commitment helper for the six forms; owner ruling on `confirmedDeaths` | 0B |
| 2 | P3 continuous territory risk, scored instead of slot rotations, generated staging/post-plant points; P4 belief-weighted threat origins; P8.1 elevation by exposure; P11 consumers | 0B; P4 before P3/P8.1 |
| 3 | P14 teammate ETA from committed goals; P9 mixed utility packages; P8.2 retake combinations; P12 keep | 0B, 2 |
| 4 | P5 through the calibrated shot model; P13; P6 deception as an evaluator option; P8.3 | 1, Sol calibration |
| 5 | P16 decision/execution split; P7 expansion; P15 and P20 re-measured; P21 | 1–4 |

Open, not scheduled: the T-sided first halves (72% over 96 rounds; compare against `score-cs2-realism.mjs` bands before attributing a cause); the 4 s oscillation share (movement stage, P33); T-spawn circling (needs the owner's example round or another fixture).

## 13. P25–P45 prerequisites (record only; not implemented, not fully audited)

| Later stage | Shared prerequisite observed | Current state | Integration risk | Responsible stage |
|---|---|---|---|---|
| P25–P29 locomotion, traversal (Neon, M0–M6) | One locomotion/route authority and a committed goal | `goal` has several writers and is re-selected from scratch on every think (§8); path writers are `findPath`, route repair in `move`, escapes | A traversal planner fed by an uncommitted goal re-plans whenever `decide` re-selects; one that writes goals adds an authority | Core Wave 0B/1 goal commitment first |
| P30 technique choice | Execution choices must not re-open tactical selection | Today any think re-rolls `p.decision`; with episodes, technique choice can live in execution | Technique scoring inside `decide` would inherit per-think re-rolling unless it uses the episode | Core Wave 0B (episode) |
| P33 recovery | Stall signal shared with commitment decay | `p.stuckFor` feeds approach momentum decay (`fpsLiveBrain.ts:131`); route repair wakes `decide` (`:10673`, 366 early thinks in run 1) | Recovery wakes currently re-roll intent; with episodes they will only rescore | Core Wave 0B; Neon P33 |
| P34–P35 traversal metrics, demo calibration | Bounded diagnostics outside the engine | Probe pattern (pure delegation, hash check) is reusable | – | Neon |
| P36–P37 legal elimination knowledge (Sol) | Public vs private death information | `confirmedDeaths` is engine truth written at kill time (`:12301`, `:4414`) and read by target retention (`:7074`), report filtering (`:3426`, `:5126`), enemy counts (`:943`) and the team belief (`:5284`). If the kill feed is public information (CS2 behavior), counts and belief are lawful; dropping a target's occlusion retention at once (`:7074`) is the questionable read. | Needs an owner ruling before either is called a leak | Owner decision → Sol G0 |
| P38 trigger owner | One firing-intention owner, continuous execution | Duel BT → `updateDuelAimAndFire` → `fire`; plus `tryInformationFire`, `tryPredictionPrefire`, knife | Per-shot cadence choices draw `executionRandom` shared with aim and pre-aim | Sol G1 |
| P42 perception/recognition clocks | No stacked reaction delays | `p.reaction` written in `decide` only when there is no target (`:7220`); `handleReactionWait` anchored to `p.acquired` (AGENTS) | A scheduler change must not let `decide` overwrite `p.reaction` mid-duel | Preserved by the first plan (does not touch `:7220`) |
| P45 telemetry | Per-domain RNG and timing attribution | Probe reports draws per stream × method | – | Reuse |
| All | Worker/source parity | The checked-in bundle is stale, but no runtime path loads it: images build their own bundle from source and the dev worker runs the frozen 20 Nov image (§2.1) | Downstream measurements must state which engine they ran (source, image tag or bundle) | Core, first plan step 5 |
| All | Unflagged per-actor wakes on unobserved events | Carrier death wakes all ten actors (`:12657`); combat entry wakes allies within 18 m without comms (`:7092`) | Timing correlated with hidden events (minor; decisions read no hidden state) | Core P22 |

## 14. First implementation plan (approved 2026-12-10; implemented in §17)

Revised from the progress record's draft by the ablations: the worker rebuild moves to the end (it changes no running engine, §2.1), and goal commitment joins the batch (the selection fix alone leaves goal churn and reversals unchanged, §4.2.2).

1. **Evidence revision and decision episodes (RC1, RC2).** A per-actor `evidenceRevision` bumped at the existing lawful-evidence sites: a new or lost sighting or noticed enemy, damage taken, a delivered report that changes a belief, a team order change, a duty handover and a device status change; reset at round start. `decide` (`:7342`) and the planner's weighted draw (`fpsLiveBrain.ts:228–233`) select `argmax(score/T + g)` with per-option Gumbel values held for an episode. An episode ends on a revision change, when its option leaves the candidate set, or after the existing tactical-choice window `1.5 + deliberation·2` s (no new constant). Draw counts per think and per call stay as they are today; the perturbations are hashed from the draw taken when an episode opens. Scores, temperatures and `fpsIdentity.ts`'s softmax for the 2D and version-4 engines are unchanged. `decisionRetention` stays in this batch; step 4 measures it with and without, so commitment is counted once.
2. **Commitment in the selectors that flip goals (RC3–RC5).** `evaluateCarrierAdvanceDecision` and `evaluateFollowVsSpread` take a continuous teammate-activity value (decaying with time since the lead or front last moved, shot, peeked or prepared utility) instead of the binary `leadMoving` / `frontActive`, and the previous mode with a retention term that decays with physical stall (the pattern `chooseLiveApproach` already uses). The conditional 3.5 s `committedAdvance` override (`:7640–7641`) is removed so the commitment is not counted twice. The CT `retainedKey` (`:5070`) keeps the incumbent while the evidence revision is unchanged since it was chosen, instead of lapsing on `until` at the point; stall and off-site decay stay. No new gates and no fixed points.
3. **Tests**, in a new `src/fpsDecisionEpisodes20261210.test.mjs`, each passing first and then break-tested in place:
   - strict: fresh episodes reproduce the softmax distribution (χ² over many hashed draws) and do not depend on option order;
   - invariant: with an unchanged revision and unchanged scores, the action and the approach choice stay; a revision bump reopens them;
   - multi-seed property (bounded run): quiet label changes, quiet goal changes and quiet reversals per actor-minute no longer rise with think rate between think-scale 0.5 and 1;
   - same seed, same result hash.
4. **Measure** on the new source: probe runs 1, 3, 4, 5 and 7 (serial, background), `audit-live-calls.mjs`, unprobed step timing and `check:game` by name against §9. Acceptance:
   - quiet label changes below 5 per actor-minute at every think scale;
   - quiet goal changes and reversals within noise between think-scale 0.5 and 2;
   - carrier and retake-corridor flips gone from the top quiet transitions;
   - no new failing test names against §9.2, and the RC4/RC5 guard in `fpsRealismPolish20261202` passing or rewritten as a property;
   - T win, plant rate and trade share within the run-to-run spread of runs 1–6;
   - live step p99 not worse.
5. **Records and parity.** Rebuild `dist-worker/fps-engine.mjs` and verify a zero diff against a fresh build plus `node --check`. Update this record with before and after. Add the AGENTS.md pointer and three rules:
   - rebuild the checked-in worker after any engine source change;
   - a selector that draws must hold its draw until evidence changes;
   - a per-think selector must not switch goals on a binary teammate-state threshold.

**Files:** `src/fps/fpsLiveSimulation.ts`, `src/fps/fpsLiveActorTypes.ts`, `src/fps/fpsLiveBrain.ts`, `src/fps/fpsLiveSidePriorities.ts`, new `src/fps/fpsDecisionEpisode.ts` (import-free helper), new `src/fpsDecisionEpisodes20261210.test.mjs`, `dist-worker/fps-engine.mjs` (generated), this record, `AGENTS.md`.

**Likely breakage:**
- Every seeded outcome changes: decisions and the order of random draws diverge.
- Unit tests of the exported `evaluateCarrierAdvanceDecision` / `evaluateFollowVsSpread` signatures, and single-seed decision tests. Per AGENTS these become property tests; they are not relaxed. Names are checked against §9.2.
- Bots can react late to an evidence kind the revision misses; the episode window bounds the delay.
- CT holds become stickier and carriers advance on different timing, so balance and plant rate can move either way.
- Negligible CPU: no new searches.

**Decisions for the owner:**
- **Test baseline triage first (recommended).** 140 tests fail on the unchanged source (§9.2), including the commitment guard for RC4/RC5 and spawn-route tests. Before step 1, spend one bounded pass with no application changes classifying each failure as a stale fixture (the map moved) or a player-facing regression, starting with the suites the plan touches (`fpsRealismPolish20261202`, `fpsLiveTactics`, `fpsLiveRouting`, `fpsLiveAutonomy`, `fpsAdaptationAndChoice20261203`, `fpsLiveTacticalMind20261202`, `fpsSidePriorities20261201`). Fixing any of them would be a separate plan. The alternative is to accept the 140 names as the baseline and compare by name.
- Approve or change steps 1–5.
- Random streams. The default keeps today's draws on today's streams. The alternative moves the think jitter and the episode draws to `fpsSkillRandom(seed, 'decision-v1')`, which decouples damage, plant and bomb-clock noise from decision timing, at the cost of changing every seeded outcome once more.
- Whether the checked-in worker bundle stays in the repository.
- The `confirmedDeaths` ruling (§13), needed before Wave 1's P11 work and Sol's G0.

## 15. Corrections to earlier records

1. Progress record finding 1 said official matches and exhibitions run different engines. Withdrawn: nothing loads the checked-in bundle (§2.1). The 54-line staleness is confirmed. The 8 Dec record rebuilt the bundle and then skipped post-change tests at the owner's request; the `approachContext` change came after that rebuild.
2. Progress record finding 5 said territory is a second movement authority. Corrected: its goal write is superseded in normal runs (§2.6).
3. "6,821 utility releases" counted ticks with a pending preparation, not releases.
4. An earlier draft of this audit said the T approach chooser re-rolls on every T think. Corrected: the in-`decide` scored path is a deterministic argmax; the weighted draw runs on every think only inside executes, released lurks and retakes (RC2).
5. The progress record's determinism hashes come from an older probe hash format; only behavioural identity across machines is verified (§3).
6. Progress record finding 9 (mental stacking, "to verify") is confirmed as a confidence double count (§2.9).

## 16. Reproduce

From `EsportsClash.Web`, serially, one at a time:

```
node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --seeds=101,202 --rounds=8 --check-determinism --json=OUT   # run 1
node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --seeds=101,202 --rounds=8 --sticky-roll --json=OUT       # run 2
node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --seeds=101,202 --rounds=8 --think-scale=0.5 --json=OUT    # run 3
node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --seeds=101,202 --rounds=8 --think-scale=2 --json=OUT      # run 4
node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --seeds=303,404 --rounds=8 --json=OUT                      # run 5
node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --seeds=303,404 --rounds=8 --sticky-roll --json=OUT        # run 6
node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --seeds=101,202 --rounds=8 --goal-attribution --json=OUT   # run 7
node --experimental-strip-types scripts/time-live-steps.mjs --seeds=101,202 --rounds=8 --json=OUT                               # §9.1
```

Each probe run takes 8–14 minutes on this machine. Bound them externally (`timeout 45m`); never run two at once. Outputs are in `docs/data/fps-ai-wave0a-20261210/` with the run log.

## 17. Implementation of the first plan (2026-12-10)

The owner approved §14 with these defaults: no separate test triage (the 140 failing names are the baseline, compared by name), today's random streams kept, the checked-in worker bundle kept and rebuilt, the `confirmedDeaths` ruling deferred. Outputs are in `docs/data/fps-ai-wave0b-20261210/` with the run log. The final source is `fpsLiveSimulation.ts` sha1 `e64aa5dc4fc9…` and `fpsLiveSidePriorities.ts` `33cddf016a5c…` (run log, "FINAL snapshot").

### 17.1 What changed

- **New `src/fps/fpsDecisionEpisode.ts`** (import-free). Gumbel-max selection `argmax(score/T + g)`. Each option's `g` is hashed from the episode seed and the option key, so option order and other options do not change it. `fpsEpisodeExpired` reopens an episode on a new evidence revision or after its window.
- **Evidence revision** (`refreshEvidenceRevision`, called at the start of `decide`). A per-actor counter that changes when any of these change:
  - contact time and damage time;
  - the team order (mode, site, opportunity id);
  - the noticed enemy ids and the current target;
  - the round job;
  - the number of delivered non-sight reports (counted in `observeIntel`);
  - the device status;
  - the living teammate count and the number of known smokes.
- **Tactical action (RC1).** `decide` scores with `scoreTacticalActions` (same scores and temperature as before) and still takes one `this.random` draw per think. That draw seeds a new episode only when the episode reopens. The window is `3 + deliberation·3` s.
- **Approach chooser (RC2).** `selectTacticalApproach` keeps one approach episode per phase. `chooseLiveApproach` still takes its `worldRandom` draw, then picks by episode Gumbel values instead of a weighted roll.
- **Carrier (RC3).**
  - `evaluateCarrierAdvanceDecision` reads `leadActivity`, which is 1 while the lead moves, fights, peeks or prepares utility, and then decays with a 2 s time constant (`teammateActivity`). This replaces the `leadMoving` boolean.
  - Retention of 0.9·exp(−stall/1.5) applies to trailing a moving pack only.
  - The 3.5 s committed advance stays, as the advance's own commitment (§17.3).
- **Follow (RC4).** `evaluateFollowVsSpread` reads `frontActivity` the same way.
- **CT hold (RC5).** `retainedKey` also keeps the incumbent while the evidence revision is unchanged since it was chosen. The revision is stored on `tacticalChoice`.
- **Stale aim focus.** `preAim()` drops a `route` focus while a throw drives the view (§17.5).
- **Round reset** clears the carrier mode and both episodes.
- **Tests and tooling.**
  - New `src/fpsDecisionEpisodes20261210.test.mjs`.
  - `fpsRealismPolish20261202` test 5 rewritten as a property.
  - Worker bundle rebuilt; the probe's comment on the `decide` draw updated.

### 17.2 Deviations from §14

1. **Episode window `3 + deliberation·3` s, not `1.5 + deliberation·2`.** With the shorter window, quiet label changes were 6.2 per actor-minute at the 0.5× think interval (the property test), above the target of 5.
2. **The revision adds living teammates and known smokes**, both lawful and both missing from the probe's signature (§1).
3. **No explicit "option left the candidate set" reopen.** With per-key Gumbel values a removed option simply drops out, and the others keep their values.
4. **The carrier's committed advance is kept** (§17.3). §14 removed it; that cut plants from 72% to 53%.
5. **`decisionRetention` was not measured with and without.** It stays.
6. **`audit-live-calls.mjs` was replaced by the realism scorecard.** HEAD runs from a temporary worktree and the new source in place, so plants, trades and balance are compared like for like.
7. **One extra fix** (stale route focus, §17.5).

### 17.3 Carrier ablation (Fontessa scorecard, seeds 101/202/303/404, 32 rounds each)

| | HEAD | §14 carrier (no committed advance) | same, rally not retained | carrier reverted, rest kept | **final** |
|---|---|---|---|---|---|
| T wins / plants | 17 / 23 | 16 / 17 | 16 / 17 | 22 / 23 | **27 / 22** |
| plant rate | 71.9% | 53.1% | 53.1% | 71.9% | **68.8%** |
| post-plant T win | 73.9% | 88.2% | 88.2% | 87.0% | **90.9%** |
| carrier isolated deaths | 32.3% | 41.5% | 41.5% | 18.8% | **33.3%** |
| carrier median ally distance | 7.1 m | 8.0 m | 8.0 m | 7.5 m | **6.0 m** |
| T deaths traded | 10.4% | 12.5% | 12.5% | 9.8% | **21.4%** |
| CT deaths traded | 3.4% | 8.7% | 8.7% | 8.1% | **3.8%** |
| goal reversals per round | 34.2 | 28.8 | 28.8 | 30.2 | **31.8** |
| overall (10 / 8 pillars) | 70.3 / 77.6 | 67.8 / 75.2 | 67.7 / 75.1 | 65.8 / 70.0 | **67.0 / 72.7** |

The rally retention made no difference: columns 2 and 3 are identical, so they are one sample. The evidence against removing the committed advance is one sample with it removed (17 plants) against three with it (23, 23, 22). HEAD's own plant rate on another seed set was 47% (§17.6), so this is suggestive rather than conclusive. The mechanism fits: without the committed advance, a carrier trails an active pack instead of finishing the walk to the plant. The flip between advancing and trailing that §8 counted as RC3 may therefore be doing part of that work. The final source keeps the committed advance as the safer choice.

The final source keeps plants and keeps carriers closer to the pack (7.1 → 6.0 m), but carrier reversals stay at baseline (§17.4). T wins across these five 32-round samples range from 16 to 27, so one sample does not settle balance (§17.6).

### 17.4 Decision churn (probe, Fontessa, first halves, per actor-minute, T / CT)

Think-scale sweep on seeds 101/202. These runs used the source before the carrier and focus revisions; the label mechanism is the same in the final source (final row).

| quiet changes | 0.5× interval | 1× | 2× |
|---|---|---|---|
| labels, HEAD | 64.5 / 67.4 | 30.4 / 33.4 | 13.9 / 14.2 |
| labels, new | 4.6 / 4.1 | 3.7 / 2.8 | 3.0 / 2.6 |
| goals > 3 m, HEAD | 14.7 / 8.8 | 11.6 / 6.8 | 7.7 / 3.9 |
| goals > 3 m, new | 12.3 / 7.4 | 8.4 / 6.1 | 6.1 / 4.4 |

- **Labels.** Quiet label changes fall by 88–94% and no longer scale with think rate (4.6 → 3.0 across a fourfold range, against 64.5 → 13.9). Held-out seeds 303/404: T 27.0 → 3.9, CT 32.3 → 3.4.
- **Goals.** Quiet goal changes still scale with think rate (RC6 is untouched; §14 did not address it).
- **Final source** (seeds 101/202, `final-run1`): quiet labels T 30.4 → 3.6, CT 33.4 → 3.7. Quiet goal changes T 11.6 → 10.6, CT 6.8 → 6.2. Quiet reversals T 2.50 → 2.56, CT 1.60 → 1.61. Probed and unprobed hashes are identical (`cc8e04316a1dc624`, `a3792d01dc723fcc`).
- **Attribution.**
  - With the committed advance removed, T quiet goal changes caused by the decision label fell from 236 to 64 (run 7). The carrier pairs "Advance to a reachable plant position ⇄ Carry the device behind the entry pack" left the top quiet reversals, and so did the retake-corridor re-rolls.
  - On held-out seeds 303/404 (run 8, same source), quiet goal changes and reversals did not move: T 10.6 → 10.4 and 2.20 → 2.10, CT 6.1 → 6.3 and 1.61 → 1.59. The rise in run 5 (CT 6.1 → 7.5) was match-to-match variation.
  - The largest remaining CT quiet reversal is "Stage a supported approach to B ⇄ Hold a crossfire at A" (8 in 16 rounds).
  - Final source: the carrier pairs are back at the top of the T quiet reversals: advance to a plant position ⇄ carry behind the entry pack, 14 + 13 + 10 + 9 in 16 rounds. T quiet same-plan reversals rose from 84 to 132 and decision-caused ones fell from 64 to 16 (`final-run7`, hashes match `final-run1`). The committed advance lapses after 3.5 s, and continuous activity alone does not stop the flip.

### 17.5 Tests and checks

- **New `fpsDecisionEpisodes20261210`, 6 tests.** Each passed first and failed on a deliberate in-place break, then passed again once reverted:
  1. A fresh episode reproduces the softmax distribution (χ², df 3, p 0.001). Broken by a non-Gumbel perturbation.
  2. Order independence, and an added option either wins or leaves the old choice. Broken by index-keyed perturbations.
  3. Reopening on revision or window only. Broken by ignoring the revision.
  4. Quiet label churn at 0.5× vs 2× think interval over three seeds, under 1.6× + 0.5 and under 5 per actor-minute. Broken by reopening every think: 86.5 vs 16.5.
  5. Same seed, same state. Broken by a `Math.random` seed.
  6. Carrier retention holds a movement and never a rally. Broken by retaining rally, and by zero retention.
- **`fpsRealismPolish20261202` test 5** now passes as a property. Retaining a play can only pull the choice toward it, at least one near play survives against the unretained best, and a 6 s stall releases all of them. The old fixture asked the selector to keep a play scoring 1.01 below the spot the defender stood on, more than the 0.88 commitment. Broken by zero commitment, and by removing the stall decay.
- **Stale route focus.** `fpsHoldAngleQuality20261202` test 4 failed on the first new source with 1 of 2,918 holding samples in route focus. A T player had cancelled a flash and was "Waiting for lane utility" with a route focus that expired a second earlier: `preAim()` returned early for the throw without touching it. Its flash-turn branch already cleared the focus. The fix drops a route focus while a throw drives the view, and the suite then passed 5/5. The unfixed source is the failing case.
- **Full suite**, per file, final source: 1,130 tests, 982 pass, 138 fail, 10 skipped (136 files, `tests-final/`). No failure name is new against §9.2. Two baseline failures now pass: the rewritten `fpsRealismPolish20261202` test 5, and the load-sensitive `fpsEngineUpgrades20261119` Track 1 timing test
- `tsc -b`, `sync-fps-player-architecture --check` and `validate-design`: all pass.
- **Worker and build.** `node scripts/build-worker-engine.mjs` twice produces identical bytes, `node --check` passes, and the root `npm run build` passes.

### 17.6 Balance, timing and open items

- **Balance** (scorecard, 32 rounds per sample):
  - Seeds 101–404: HEAD 17/32 T wins, final 27/32.
  - Seeds 505–808: HEAD 15/32 T wins (15 plants, post-plant T win 80%), final 21/32 (22 plants, 95.5%). Pooled over 64 rounds: HEAD 32/64 (50%), final 48/64 (75%); post-plant T wins HEAD 29/38 (76%), final 41/44 (93%). That difference is about three standard errors and is real
  - Probe first halves, seeds 101/202: HEAD 14/16, final 6/16.
  - The samples disagree in direction. Single-seed matches are chaotic, and changing any decision reorders every later draw. Balance needs hundreds of rounds per arm before a cause can be named. The post-plant T win share rose in every new variant (74% → 87–91%); the CT post-plant play should be traced before a retake change.
- **Step time.** HEAD and the final source alternated on seeds 101/202, four rounds each:
  - HEAD runs: mean 9.3 and 10.4 ms, p99 56.4 and 63.0 ms.
  - Final run 1: mean 11.1 ms, p99 68.3 ms.
  - Final run 2 is excluded: a diagnostic of mine overlapped it (load 22).
  - The new bookkeeping itself costs 0.02 ms per live step (`refreshEvidenceRevision` 0.041 ms per call, `teammateActivity` 0.008 ms). The extra time is behavioural: per-call costs of `decide`, `useInformationUtility`, `chooseDefensePosition` and `callFromInformation` rose. "Live step p99 not worse" is **not met**, and the cause is not yet found.
- **Acceptance against §14 step 4:**
  - quiet labels < 5 at every scale: **met**.
  - goal changes within noise between scales: **not met** (RC6).
  - carrier and retake flips out of the top quiet transitions: met with the committed advance removed, **not met** on the final source (the carrier pairs are back on top).
  - no new failing test names: **met** (0 new names).
  - RC4/RC5 guard: **met** (rewritten as a property).
  - balance, plants and trades within spread: plants and trades **met**; balance undetermined.
  - p99: **not met**.
- **Open, in order:**
  0. **CT post-plant collapse.** Post-plant T wins are 93% on the final source against 76% at HEAD (64 rounds each). This is the main regression of this change.
     - **Not saving.** CT post-plant save rounds are 77% (34/44) against 71% (27/38) at HEAD. An earlier draft blamed the caller's `save:` order; that used the variants without the committed advance (88%), not the final source.
     - **Not the CT hold retention.** Reverting the revision clause in `retainedKey` reproduces the final scorecard exactly (`scorecard-ablate-ct-hold.json`).
     - **Utility.** CT retake utility fell from 35% to 12% (seeds 101–404) and from 29% to 24% (505–808).
     - **Cause (§17.7).** Mostly the pre-plant fight. CTs reach the bomb as fast as before, but more often outnumbered and with less utility, after the T side's trade rate doubled. No retake-specific fault was found.
  1. The behavioural step-cost rise.
  2. CT post-plant play.
  3. Carrier commitment that keeps plants without the flip (for example, an advance commitment that ends on arrival at the plant point instead of after 3.5 s).
  4. RC6 think-rate sensitivity of goals.
  5. The CT site-to-site choice flip.

### 17.7 Retake trace (seeds 101/202/303/404, `retake-trace-{before,final}.jsonl`)

| per planted round | HEAD (23 plants) | final (22 plants) |
|---|---|---|
| T alive at plant | 3.70 | 4.05 |
| CT alive at plant | 2.35 | 2.09 |
| rounds with CT even or up | 7 | 4 |
| CT utility left at plant | 3.96 | 2.77 |
| CT mean distance to the bomb | 34.0 m | 34.2 m |
| rounds with a CT within 8 m / median first arrival | 10 / 18.4 s | 13 / 16.9 s |
| rounds with a defuse attempt | 8 | 2 |
| CT utility releases per round | 0.43 | 0.27 |
| outcome: defused / detonated / CTs eliminated | 6 / 14 / 3 | 2 / 13 / 7 |

- **CTs are not slower.** They arrive at least as quickly and as often.
- **They are fewer and short of utility.** At the plant there are fewer CTs (four even-or-up rounds against seven) and less utility, so they arrive outnumbered and die before starting a defuse.
- **Fits the pre-plant fight.** This matches the T trade rate doubling (10.4% → 21.4%) and CT retake utility falling.
- **Next.** The next step is the pre-plant CT side (why defenders lose more players and spend more utility before the plant), not the retake. The sample is 22–23 plants; treat the direction as likely, not measured precisely.

### 17.8 Reproduce

From `EsportsClash.Web`, serially:

```
node --experimental-strip-types --test src/fpsDecisionEpisodes20261210.test.mjs
node --experimental-strip-types scripts/probe-decision-lifecycle.mjs --seeds=101,202 --rounds=8 --check-determinism --json=OUT
node --experimental-strip-types scripts/score-cs2-realism.mjs --maps=fontessa --seeds=101,202,303,404 --rounds=8 --json > OUT
node --experimental-strip-types scripts/time-live-steps.mjs --seeds=101,202 --rounds=4 --json=OUT   # alternate with HEAD in a worktree
```

## 18. Wave 0B increment 2: decision ownership (P19) and evidence wakes (P22) (2026-12-10)

Branch `fps-ai-wave0b`. Increment 1 is commit `ae93d9c`, and this increment is on top of it. The status of every proposal is in [the master index](fps-ai-proposal-index.md). Data is in `docs/data/fps-ai-wave0b-20261210/inc2/`.

### 18.1 Gap check (probe `--ownership`, Fontessa, seeds 101/202, 8 rounds each, observation only)

The probe gained an observation-only `--ownership` option. For every `p.decision` write made outside the actor's own `decide()`, it records the source line and whether the next think keeps or replaces the write. It also tallies early wakes by source against whether that think carried new evidence. Probed and unprobed runs hash identically (`cc8e04316a1dc624`, `a3792d01dc723fcc`).

| | HEAD `2ee3c8b` | increment 1 `ae93d9c` |
|---|---|---|
| `p.decision` writes outside `decide()` (trade partner / flash window / HE-cleared smoke) | 119 (98 / 11 / 10) | 59 (39 / 12 / 11) |
| of those, label kept by the next think | 50 (42%) | 25 (42%) |
| write → next think, p50 / max | 0.07 / 0.63 s | 0.07 / 0.57 s |
| fight-entry ally wakes / with no new evidence | 532 / 395 (74%) | 274 / 224 (82%) |
| report-delivery wakes | 1,748 | 1,669 |
| carrier-death wakes (all ten actors per death) | 17 | 82 |

- **P19.** The outside writers are rare (about 4–7 per round), and their label lasts about one think. Most replacements happened with the evidence revision unchanged, so a teammate's call was not new evidence for the held episode. The gap is ownership: three writers of one label. A correction to what I said during the session: increment 1 did not make this worse, since the label survives 42% of the time in both.
- **P22, duplicates.** `observeIntel` raised `deliveredIntel` (an evidence-signature term) on every delivery, even when `rememberLiveIntel` rejected it as older or a duplicate. A repeated report therefore counted as new evidence and woke every teammate. The probe's own signature has the same blind spot, so the counts above cannot separate duplicates; the increment 2 probe can, through the engine revision.
- **P22, broad wakes.** Joining a fight woke every ally within 18 m before any shot, and 74–82% of those thinks brought nothing new. The carrier's death woke all ten actors, including defenders who saw nothing.
- **Increment 1 bug (lawfulness).** The evidence signature included the engine's `bomb.status`. A defender's revision moved, and a held choice could reopen, when the bomb dropped out of sight. AGENTS rule added: build an evidence signature from what the player lawfully knows.

### 18.2 What changed

- **`rememberLiveIntel`** (`fpsLiveIntel.ts`) returns whether the memory changed. An older or duplicate observation changes nothing.
- **`observeIntel`** returns the same flag. It raises `deliveredIntel` only for a delivery that changed the player's memory.
- **Report delivery** wakes a teammate (or a dead caller) only when the report told them something new.
- **The carrier's death** wakes the carrier's team (their radar shows the drop) and opponents who can see the body. Before, it woke all ten actors.
- **Joining a fight** wakes teammates who can see the player who turned to fight. Before, it woke every ally within 18 m. Everyone else learns of the fight from the shots or the delayed report.
- **Decision ownership.** The three outside writers set `teamRequest = {action, at}` instead of `decision`. A request is new evidence (it is in the signature). The next `decide()` gives the requested action the `decisionRetention` term the written label used to receive, then consumes the request. `decide()` (and the round reset) is now the only writer of `decision`.
- **The HE-cleared-smoke call** goes to the thrower and to teammates who can see the cloud (`observablePoint`), instead of everyone within 18 m.
- **Device term in the signature.** Attackers keep the full device status. Defenders get only the public plant announcement: `carried` and `dropped` read as `unplanted`.

### 18.3 Tests (`src/fpsEvidenceOwnership20261210.test.mjs`)

Every test passed on the unmodified source and failed for its intended reason on an in-place break, which was then reverted.

| Test | Deliberate break | Failure on the break |
|---|---|---|
| 1. memory reports whether a contact changed it | – (strict unit) | – |
| 2. a repeated report neither counts as evidence nor wakes; a newer one does both (twin sims, seeds 101/202/303) | wake without the `changed` guard; evidence counter without it | "a repeated report woke teammates"; "a repeated report counted as new evidence" |
| 3. the carrier's death wakes the carrier's team and only opponents who see the body; an unseen drop leaves a defender's revision unchanged | all-actors wake; engine `bomb.status` in the signature | "could not see the body but woke"; "evidence revision moved on an unseen drop" |
| 4. joining a fight wakes no teammate who cannot see the fighter (45 s live × 3 seeds) | 18 m radius restored | "woke when … entered a fight without seeing" |
| 5. only the player's own `decide()` writes the label during live play (3 rounds × 2 seeds) | trade-partner label write restored | "decision set to coordinate outside its decide()" |
| 6. a teammate's pressure call makes pressure more likely at the next think (twin sims, 4 seeds × 3 times, every living player) | retention ignores the request | unmodified: 46/108 with the call against 25/108 without; with the break, 24/111 against 28/111 |

### 18.4 Light check (owner workflow, 2026-12-10)

The owner set a light check per increment. Full suites, scorecards, timing and balance qualification are left to the reviewing agents (CHECK §24 stages B, D and F). The full queue started for this increment was stopped when the owner decided this. One paired timing sample had finished; the rest were not run.

| Check | Result |
|---|---|
| `tsc -b` | pass |
| Worker build (`node scripts/build-worker-engine.mjs`), two builds byte-identical, `node --check` | pass |
| Focused tests (`fpsEvidenceOwnership20261210`, `fpsDecisionEpisodes20261210`, `fpsLiveFlashAndPush20261117`, `fpsTradeConversion20261117`, `fpsLiveCallerDecisions`, `fpsLiveIntel`) | all pass except 5 `fpsLiveIntel` failures, which are the same 5 baseline names (§9.2) |
| New tests break-tested in place (§18.3) | 6/6 fail for their intended reason |
| Probe, seeds 101/202, 16 rounds, `--ownership --check-determinism` | probed = unprobed (`22abd7d7931c71b5`, `f8085d7e1e47a56a`) |

Probe, increment 1 → increment 2:
- `p.decision` writes outside `decide()`: 59 → 0.
- Report-delivery wakes: 1,669 (91 without a revision change) → 1,481 (all with one).
- Fight-entry ally wakes: 274 → 122.
- Early-wake share, T / CT: 0.23 / 0.26 → 0.18 / 0.21. Thinks per actor-second: 2.03 / 1.96 → 1.92 / 1.92.
- Quiet label changes per actor-minute, T / CT: 3.6 / 3.7 → 4.0 / 3.7. Quiet goal changes: 10.6 / 6.2 → 11.0 / 5.7. One seed pair, so within noise.

Not qualified:
- **Balance.** This seed pair's first halves went T 15/16. HEAD went 14/16 and increment 1 went 6/16 on the same pair, so it does not measure balance. Increment 1's 64-round T-sided shift (§17.6) is unresolved.
- **Step time.** One unprobed paired sample: pooled live p50 3.58 → 3.88 ms and p99 45.6 → 41.9 ms (increment 1 → 2). The probed step times are higher (p50 3.4 → 8.3 ms), which comes from probe overhead under load, not the engine.
- **Not run:** the full suite, both scorecards and the retake trace.

### 18.5 Owner decisions (2026-12-10)

1. **Elimination knowledge: option (b).**
   - The kill feed and alive counts are public. The team-level reads of `confirmedDeaths` are lawful and stay: `knownEnemyCount`, report filtering, the `observeIntel` early return and the team forecast.
   - The shooter-level reads are not: perception dropping a dead body in the same tick, and the target-holding exception at the `p.target` occlusion check. They are to become recognition from a perceived cue: the body falling in view, the killing-headshot sound, a glance at the feed or a teammate's call. Recognition time comes from the cue and the player's attention, with no global timer (CHECK P37).
   - Implementation belongs to the gunplay stage (P36–P37, Sol G0–G1). Options (a) public and instant, and (c) not public, were rejected.
2. **A separate decision RNG stream: approved for increment 4** (P23, RC7). Think jitter and the episode draws move to their own stream, so a behaviour change no longer reshuffles combat draws. Every seeded outcome changes once and baselines are re-recorded; recorded replays and official allocations are unaffected.
3. **P7 stays in Wave 5,** as CHECK orders it.

## 19. Wave 0B increment 3: commitment ends for a recorded reason (P18) (2026-12-10)

Owner workflow: implemented without per-plan approval, light check only (§18.4). It is on local `main`, uncommitted until the light check passes. Data is in `docs/data/fps-ai-wave0b-20261210/inc3/`.

### 19.1 Gap

- **The carrier's advance.** It held only while a binary teammate-position condition stayed true (`alliesClearedAhead`: a teammate 5 m nearer the site and within 14 m, or the site entered, no lead, or under 28 s). Each advance think also renewed its 3.5 s timer. The commitment therefore ended whenever a teammate crossed a threshold: the carrier flip that is back on top of T quiet reversals (§17.6 item 3).
- **No end reasons.** No commitment recorded why it ended (CHECK P18).
- **A silent wipe.** Test 1 found that a new team call cleared every ally's `tacticalChoice` (`reassessTacticalOpportunity`, three sites), including the IGL's own while it was inside its `decide()`, with no record.

### 19.2 What changed

- **`endTacticalChoice(p, reason)`.** The single way to end a held tactical choice. It records `p.commitmentEnd = {kind: phase, reason, at}`. The reasons are `arrived`, `enemy`, `evidence`, `order`, `stall`, `range` and `overdue`. It is used by the carrier rule, the three team-call clears (`order`) and the failed route repair (`stall`).
- **The carrier's advance commitment.** It is set once when the advance is chosen inside plant range (26 m, as before) and stores the evidence revision and the point. It holds until one of:
  - the carrier is within 1.5 m of the point (`arrived`);
  - an enemy is in view (`enemy`);
  - the evidence revision changes (`evidence`);
  - `stuckFor` reaches 1.5 s (`stall`);
  - the carrier is 26 m or more from the site (`range`);
  - its bounded age runs out (`overdue`). The age is `1 + 2 × siteTravelSeconds`, measured from the moment of choosing.

  The binary teammate-position gate and the renewing 3.5 s timer are gone. Pack retention (§17.1) is unchanged, so commitment is still counted once.
- **Probe `--commitment`** (observation only): plants, carrier-mode changes per carrier-minute, and commitment end reasons.

### 19.3 Tests (`src/fpsCommitment20261210.test.mjs`)

1. **No unrecorded ends.** A committed carrier advance never ends inside `decide()` without a recorded reason (seeds 101/202/303). In a 5-round run: 181 ends — evidence 96, enemy 37, arrived 30, order 16, range 2.
2. **The stall rule** (twin sims, seeds 101–404). A 2 s stall ends the advance with `stall`, while the twin with nothing changed keeps the same commitment object.

### 19.4 Light check

| Check | Result |
|---|---|
| `tsc -b`, worker build, `node --check` | pass |
| New tests break-tested in place (file hash checked after each revert) | helper without the record → test 1 fails ("ended … with no reason recorded"); no stall clause → test 2 fails; silent team-call clears restored → test 1 fails |
| Focused suites (`fpsCommitment20261210`, `fpsDecisionEpisodes20261210`, `fpsEvidenceOwnership20261210`, `fpsRealismPolish20261202`, `fpsSidePriorities20261201`, `fpsLiveCallerDecisions`, `fpsLiveOpportunityIntegration`) | all pass except `fpsRealismPolish20261202` 4, a baseline name (§9.2) |
| Probe `--commitment --check-determinism`, seeds 101/202, 16 rounds | probed = unprobed (`4506cbff7322be28`, `9f44ef4845796c23`) on source `f3d53fe5d863` |

Probe, increment 2 → increment 3 (same seeds):
- Carrier-mode changes per carrier-minute: 11.5 → 7.5. Advance↔pack flips went from 84 to 54 each way.
- Commitment ends recorded: carrier advance 147 evidence, 87 arrived, 63 order, 59 enemy, 1 range. Team calls (`order`) also ended other kinds: regroup 96, defense 72, breach 45, bomb guard 17.
- Quiet goal changes per actor-minute, T / CT: 11.0 / 5.7 → 11.1 / 5.8. Quiet reversals: 2.8 / 1.4 → 2.6 / 1.4.
- Not qualified: plants 12 → 9 and T wins 15 → 9 on this one volatile seed pair. Balance and plants are left to the reviewers (owner workflow).

Open for P18:
- The carrier still flips mostly after `evidence` ends, then a fresh evaluator pass picks the pack. The evidence revision is broad (any changed belief), so a later increment could end a commitment only on evidence relevant to the advance.
- `decisionRetention` was not measured against the episodes; that check is still open.
- The other commitment forms (T approach momentum, CT `retainedKey`, the territory task) still end without a record.

## 20. Wave 0B increment 4: decision RNG stream, report-wake stagger, cross-match cache leak (P23) (2026-12-10)

Owner workflow: implemented without per-plan approval, light check only. Staged on local `main`, not committed (owner commits). Full verification, timing and balance are left to the reviewers (CHECK §24 stages B, D, F).

### 20.1 Gap

- **Step cost follows `decide()` calls per tick.** Seed 101, 8 rounds: about 8–9 ms per `decide()` in a tick. Ticks with 3 or more decides ran well above chance (4 decides: 0.3% of ticks against 0.04% for a Poisson draw at the same mean), and ticks with 2 or more decides made 205 of the 275 slowest 1%.
- **What lines them up.** Waking each of the 358 ticks with 3 or more decides to its source: 643 periodic thinks, 314 report deliveries (`stepJobs`, all woken at the same `time+.15`), then grenade, team-call and incoming-fire wakes. Report delivery is a per-player response to a radio call, not a team-wide decision, so CHECK P23 allows a stagger. Flash, fire, carrier-death and team-call wakes stay synchronous.
- **Shared random stream.** The decide episode draw and think jitter came from `this.random`, which also feeds the bomb-clock estimate, stress drift, reaction variation and post-kill timing; every approach evaluation drew from `worldRandom`, which picks sites and plays. An extra think shifted all of them.
- **Increment 2 missed two `decision` writers** (found by this probe, not by increment 2's): a heard defuse (`announceDefuseStart`) and a fake defuse (`objective`). Increment 2's inventory searched `.decision='`; these are written `decision = "pressure"` and its runs never reached a defuse. AGENTS rule added.
- **Cross-match cache leak (older than Wave 0B).** `cachedCoverGap` keyed 0.5 m cells but measured at the first caller's exact point. The cache lives on the shared map runtime, so a match played differently after other matches in the same process: seed 202 at the fast think rate gave quiet churn 5.80 after seed 101 and 4.03 alone. Bisected by sharing one runtime-keyed cache at a time across fresh runtimes: only `coverGapCellCache` carried the difference. Official matches run one per process and were not affected; tests, probes, scorecards and back-to-back exhibitions in one worker were.

### 20.2 What changed

- `decisionRandom = fpsSkillRandom(seed,'decision-v1')` takes think jitter, the `decide()` episode draw and both `chooseLiveApproach` draws. Every seeded outcome changes once (owner-approved, §18.5).
- Report wakes: each listener's delay is `.15 + ((slot + reportSerial) mod 5 − 2)` ticks: 0.083–0.217 s, mean unchanged at 0.15 s, order rotating per report.
- The heard-defuse and fake-defuse calls set `teamRequest = {action:'pressure'}` instead of writing `decision`.
- `cachedCoverGap` measures at the cell centre the key names.
- `fpsDecisionEpisodes20261210` test 4 bounds reset from measurement (below).

### 20.3 Tests

`src/fpsDecisionStream20261210.test.mjs` (new), `src/fpsEvidenceOwnership20261210.test.mjs` 7–8 (new), `src/fpsDecisionEpisodes20261210.test.mjs` 4 (bounds). Every break was made in place and the file hash checked after each revert.

| Test | Break | Result |
|---|---|---|
| Stream 1: decision draws only from the decision stream, and only decisions draw from it | decide draw on `this.random`; think jitter on `this.random`; probe-goal approach on `worldRandom` | first two fail; the third cannot fail: that call passes `tacticalScores` and returns before drawing unless `diagnostics.staticRoles` (Wave 1 gap check) |
| Stream 2: a report wakes listeners on separate ticks, rotating, mean .15 s | constant .15 s; no rotation | fail ("290 reports woke two listeners in the same tick"; "slot 0 heard first in 257 of 377") |
| Stream 3: a match plays the same after other matches in its process (fresh child processes) | cover gap measured at the caller's point | fail |
| Ownership 7: no method but `decide()` and the round reset writes `.decision` (source scan, any style) | each old writer restored | fail |
| Ownership 8: a heard defuse sets a pressure request and leaves the label | old writer restored | fail |
| Episodes 4: quiet churn bounds `f ≤ 2.5s + 1`, `f < 8` | per-think re-roll | fail |

Episodes 4 had bounds `f ≤ 1.6s + .5`, `f < 5` on three seeds. On order-free runs (each seed in its own process) it sat inside seed noise: eight seeds give fast/slow quiet churn 3.47/2.33 on increment 3 with the cache fix and 3.65/1.95 on increment 4 (spread about 1.0 / 0.6). A per-think re-roll gives 70.1/15.2. The new bounds sit between and still fail the break by about 9×.

### 20.4 Light check

| Check | Result |
|---|---|
| `tsc -b`, worker build, `node --check` | pass |
| Focused suites (`fpsDecisionStream20261210` 3/3, `fpsEvidenceOwnership20261210` 8/8, `fpsCommitment20261210` 2/2, `fpsDecisionEpisodes20261210` 6/6, `fpsSidePriorities20261201`, `fpsLiveCallerDecisions`, `fpsLiveOpportunityIntegration`, `fpsLiveIntel`, `fpsRealismPolish20261202`, `fpsBridgeBombAndBuy`, `fpsLiveRouting`) | every failure is a baseline name (`check-tests-failures.tsv`): `fpsLiveIntel` 5, `fpsRealismPolish20261202` 1, `fpsBridgeBombAndBuy` 6, `fpsLiveRouting` 10 |
| Probe `--ownership --commitment --check-determinism`, seeds 101/202, 16 rounds | probed = plain (`c90025c913525eb3`, `dac541f05cafd83f`) on sources `b13ac9ce70e9` / `4f75f44dd5e3`; external `decision` writes 0 |

Decide calls per tick, seed 101, 8 rounds (deterministic counts): ticks with 4+ decides 109 → 57 (4: 72 → 44, 5: 28 → 10, 6: 9 → 3); 3 decides 249 → 249. Wall-clock step times were taken on a busier machine (empty ticks 1.17 → 1.67 ms p50) and are not compared.

Probe, increment 3 → increment 4 (seeds differ in every draw, so these are new samples, not a qualified comparison): T / CT quiet goal changes per actor-minute 11.1 / 5.8 → 10.7 / 5.7; carrier mode changes per carrier-minute 7.5 → 8.8; plants 9 → 9; T wins 9 → 11.

Open for P23:
- Team-wide synchronous wakes remain by design; step cost still scales with decides per tick.
- Timing under a quiet machine is for the reviewers (CHECK §24 B).
## 21. Wave 1 increment 1: one lawful approach context (P1) (2026-12-10)

Owner workflow: implemented without per-plan approval, light check only. Staged on local `main`, not committed (owner commits). Full verification, timing and balance are left to the reviewers (CHECK §24 stages B, D, F). Gap and plan: [Wave 1 gap check §2](fps-ai-wave1-gapcheck-20261210.md).

### 21.1 Gap

- **Three readings of route uncertainty.** `decide` sampled the influence grid at `path[0]`; `chooseEquipment` zeroed the own deep half for 6 s and scaled a "retake knife zone" by 0.40; `shouldCreep` added 0.45 for a never-cleared cell (`gap_danger`) and zeroed a cell when enough enemies were confirmed on the other site. Each then took `max(local, shared)`, so one point could read safe to one subsystem and dangerous to another in the same tick.
- **Three objective briefs.** `decide`, `chooseEquipment` and `shouldCreep` each rebuilt `evaluateSidePhaseBrief` for urgency; `chooseEquipment` also capped a retake clock term.
- **A second writer.** `updateBombEscape` wrote `approachContext` outside `decide()`.
- **Two interfaces named `LiveApproachContext`** (actor state and planner input).

### 21.2 What changed

- `routeUncertaintyAt(p, point)` holds the one set of lawful terms: the team influence sample, +0.45 for a cell never cleared this round or a timing gap (`gap_danger`), 0 for a fresh cell when enough enemies are confirmed elsewhere (the player's own `assessLiveIntel`), and 0 in the own deep half during the first 6 s. `decide` (at `path[0]`), `chooseEquipment` and `shouldCreep` (at the next step) call it; their local copies and `max(local, shared)` are deleted. Queries stay per point because the consumers ask about different points.
- `objectiveTimePressure(p)` is the one time-pressure read: the context's `timePressure`, or 1 while escaping a planted device. `decide()` folds the escape into the context it writes; `updateBombEscape` no longer writes it. All six other time-pressure readers use the helper. `chooseEquipment` keeps only its own extra (+0.55 in the own deep half early, and the knife-zone ×0.40, which is an equipment choice, not a reading of the route); `shouldCreep` keeps its paired catch-up and carrier terms.
- The planner input is renamed `LiveApproachPlanInput` (`fpsLiveBrain.ts`).
- Not unified (gap check step 5): friendly support and information freshness. The four support reads measure different things (area strength within 12 m, teammate motion, spacing in play scoring, spacing in the planner), and the age cuts (1.25 s, 6 s, 8 s) belong to different decisions. Each was kept; none was re-measured.

### 21.3 Tests (`src/fpsApproachContext20261210.test.mjs`)

Every break was made in place and the file hash checked after each revert.

| Test | Break | Result |
|---|---|---|
| 1. `decide`, `chooseEquipment` and `shouldCreep` read route uncertainty only through `routeUncertaintyAt` (source scan: no local `sampleInfluenceUncertainty` or `gap_danger`; no rebuilt brief outside `decide`) | restore `shouldCreep`'s local sample | fail |
| 2. Strict components: a never-cleared cell reads `sample + 0.45`; a cell cleared now reads the bare sample, or 0 when confirmed elsewhere | drop the gap term | fail |
| 3. Lawfulness: twins differing only in hidden enemy positions read identical uncertainty | add an engine-truth term (a hidden enemy near the point) | fail |
| 4. One writer: no `approachContext =` outside `decide()` and the round reset; time pressure is 1 during an escape with the context unchanged | restore a write in `updateBombEscape` | fail |

The gap check proposed a multi-seed direction test (uncleared twin draws the gun earlier). It did not catch the "no gap term" break: the influence sample alone moves the same way, and `zoneTimingGapCaution` also reports `gap_danger` for old cells. Test 2 checks the components strictly instead.

### 21.4 Light check

| Check | Result |
|---|---|
| `tsc -b`, worker build, `node --check` | pass |
| Focused suites (`fpsApproachContext20261210` 4/4, `fpsDecisionStream20261210` 3/3 (rerun on the final source: 3/3), `fpsEvidenceOwnership20261210` 8/8, `fpsCommitment20261210` 2/2, `fpsDecisionEpisodes20261210` 6/6, `fpsUtilityUnderstanding20261206` 7/7, `fpsSidePriorities20261201` 12/12, `fpsLiveCallerDecisions` 7/7, `fpsLiveOpportunityIntegration` 6/6, `fpsFightQualityUtilAndSens20261202`, `fpsRealismPolish20261202`, `fpsLiveIntel`, `fpsBridgeBombAndBuy`) | every failure is a baseline name (`check-tests-failures.tsv`): `fpsFightQualityUtilAndSens20261202` 1, `fpsRealismPolish20261202` 1, `fpsLiveIntel` 5, `fpsBridgeBombAndBuy` 6 |
| Probe `--ownership --commitment --check-determinism`, seeds 101/202, 8 rounds each | probed = plain (`0978fd4f7527abd5`, `778d12fbd04825d2`) on source `726c1d798570`; external `decision` writes 0 |

Probe, increment 4 → W1-1 (same seeds; every per-tick creep, knife and gun choice can change, so these are new samples, not a qualified comparison): T / CT quiet goal changes per actor-minute 10.7 / 5.7 → 10.9 / 6.2; carrier mode changes per carrier-minute 8.8 → 9.7; plants 9 → 11; T wins 11 → 10 of 16.

Not checked: `fpsLiveRouting` (geometry, not touched), full suites, scorecards, timing, balance, and the gun-ready share before an uncleared choke that the gap check proposed as a probe metric.

## 22. Wave 1 increment 2: evidence-driven reassessment (P2) (2026-12-10)

Owner workflow, latest: minimal check only (`tsc -b`, worker build with `node --check`, one run of the new test). Staged, not committed. Gap and plan: [Wave 1 gap check §3](fps-ai-wave1-gapcheck-20261210.md).

**Gap.** The evaluator skipped its 1.25 s cadence only when an area's identified count rose, a defender first saw the device, or opponent utility rose with pressure ≥ 0.6. A public kill, corroboration at the same place, a contact moving, a T teammate's death, the device dropping (for Ts), a heard defuse and a teammate's request all waited for the cadence. The stored evidence was overwritten during the reassessment pause.

**What changed (`reassessTacticalOpportunity`, `teamEvidenceSignature`).**
- A team evidence signature from what the caller lawfully holds, as observations, not decaying values: per area the belief keys held and the opponents confirmed by fresh sight; the device as the team knows it (attackers: its status; defenders: a public plant or a device they saw); living allies and the public enemy count; opponent utility signals; a heard defuse; pending teammate requests. Any change answers before the cadence.
- Strength and utility pressure were left out on purpose: they decay with age, so a bucketed value would cross a bucket and trigger a pass with nothing new observed. The gap check's plan had proposed them.
- The signature never reads the evaluator's own order, so a call cannot trigger itself.
- The signature is stored only when a pass runs, so evidence that arrives during the pause still counts afterwards. The 1.25 s cadence stays as the fallback; `fallenAnswered`, call extension and the pause are unchanged.

**Test** (`src/fpsEvidenceReassessment20261210.test.mjs`, 5/5, one run): a public kill answers before the cadence and a quiet call does not; a fresh re-sighting at the same place answers and a duplicate report does not; the signature reads no order (source scan) and six repeated calls make no pass; evidence during the pause answers after it; defenders' signature is unchanged by an unseen device drop or unseen attacker moves (twins).

**Not checked (owner: minimal checks):** break tests, regression suites (call loop `fpsBotDecisions20261205`, `fpsLiveCallerDecisions`, `fpsLiveOpportunityIntegration`, dead-IGL fixtures), the probe and determinism check, pass counts per caller-minute, observation → order and order → response latency, repeated radio lines. Passes can now be more frequent while contacts move between areas; that cost and the order churn are for the reviewers (CHECK §24 B).

## 23. Wave 1 increment 3: held approaches and recorded follow ends (P10) (2026-12-10)

Owner workflow, latest: minimal check only (`tsc -b`, worker build with `node --check`, one run of the new test). Staged, not committed. Gap and plan: [Wave 1 gap check §4](fps-ai-wave1-gapcheck-20261210.md).

**Gap.** The T approach held its momentum only while a timer (`approachUntil`, up to 10 s, renewed +1.5 s on re-selection) ran, and ended on that timer, not on evidence. Its candidates depend on where the actor stands, so a held key could leave the shortlist only because the player moved. Follow ended on an 8 s timer with no reason recorded.

**What changed.**
- The T approach is a `tacticalChoice` with phase `approach` (key, point, revision, start time). It ends through `endTacticalChoice` on arrival, a seen enemy, new beliefs near its point since it started (`evidence`), a stall, a team redirect or the plant (`order` / `evidence`), being outscored by another approach, or a bounded age (the old timer formula) as a backstop. `approachUntil` is deleted.
- The selector's momentum term is unchanged and counted once; `committed` now means "this key is the held approach".
- The held play is kept on the shortlist when the position-dependent candidates no longer generate it (`approachPlays`).
- Follow: held while the lead keeps moving (`teammateActivity ≥ 0.5` renews the 8 s backstop); every end is recorded (`target-lost`, `overdue`, `stall`, `outscored`, `order`), on every exit of `decide()` through a `try/finally`, and on a team site redirect.
- Two reasons added to `LiveCommitmentEndReason`: `outscored`, `target-lost`.

**Test** (`src/fpsApproachCommitment20261210.test.mjs`, 2/2, one run): no `approachUntil` remains and the retention push exists (source); every end of a T approach or follow commitment in live play records a reason (seeds 101/202, first round). Ends in that run: approach outscored 30, order 28, enemy 17, overdue 1, evidence 1; follow outscored 22.

**Found.** `commitmentEnd` holds one entry: when two commitments end in the same tick, the second replaces the first. The test allows that; a probe that counts ends from this field undercounts by those.

**Open.** "Outscored" is the largest approach end: the selector still re-ranks against inputs that move every tick, so RC6 (think-rate dependence) is probably reduced only in part. CT holds still reopen on any evidence change (P10 step 5's per-kind relevance was applied to the approach only). Not checked (owner: minimal checks): break tests, regression suites (`fpsLiveRouting`, `fpsAdaptationAndChoice20261203`, `fpsSidePriorities20261201`), the probe and determinism check, the think-scale sweep after the change, plants and objective timing.

## 24. Wave 2 increment 0: delete unused authored map entries (2026-12-10)

Owner workflow, latest: minimal check (`tsc -b`, worker build with `node --check`). Staged, not committed. Plan: [conversion map](fps-ai-wave2-3-conversion-map-20261210.md) §2 and §4 (W2-0). Owner rule (Wave 2): unused authored points are deleted.

**Deleted** (each verified unread with `git grep` over `EsportsClash.Web` without `dist-worker`, `scripts` and `infrastructure`): the per-site `smoke` point (type, both maps); `lurkPoints.stealthBounds`; `spawnDirection.attackForwardSign` and `spawnSpreadAxis` (`defendForwardSign` stays); `runtime.openingLineups` and `runtime.smokeLineups`; `LIVE_OPENING_LINEUPS` and `LIVE_SMOKE_LINEUPS`; the unreachable `plantChoices` fallback in `fpsLivePlanning.ts` and its two unused imports.

**Kept for now.** The Mid window approach points in the tactical profile (`fpsLiveGrenadeIndex.test.mjs` reads `LIVE_MID.window.rearApproach`); the fixture move to `testSupport/` (about 30 test files, no behaviour change) is deferred to the final deletion (W3-5).

**Not checked:** a probe-hash comparison proving no behaviour change. No reader existed, and the deleted fallback was unreachable because both maps define `plantChoices`.

## 25. Wave 2 increment 1: information lifecycle in the consumers (P11, steps 1 and 3) (2026-12-10)

Owner workflow, latest: minimal check (`tsc -b`, worker build with `node --check`, one run of the new test). Staged, not committed. Gap and plan: [Wave 2 gap check §5](fps-ai-wave2-gapcheck-20261210.md).

**Gap.** The store already models confirmed, communicated, last-known, suspected, cleared, unknown and habit information. Two consumers did not: a cleared angle stayed checked for the rest of the round (`p.cleared` was a round-long `Set`), and area evidence stepped at thresholds (`confirmed`: sight, age < 3 s, certainty ≥ 0.6) in decisions that weigh it.

**What changed.**
- `p.cleared` maps angle id → clear time. `angleChecked(p, id, point)` keeps an angle checked until an enemy the player could not account for could have reached it: the nearest edge of a believed position (`distance − radius`) at running speed, floored at 2 s and at most 20 s with no belief. Lapsed clears are dropped, so the 14-angle work bound counts live clears only.
- `LiveAreaEvidence.sightMass`: identified sight certainty fading over about 3 s, a continuous value next to the `confirmed` count. The T territory `contactRisk` and the opportunities evaluator's anti-stack term (which stepped at three seen defenders) read it; the stack term now ramps between two and three. Fixtures that build evidence by hand fall back to `confirmed`. HUD, comms and the other count readers keep `confirmed`.

**Test** (`src/fpsInformationLifecycle20261210.test.mjs`, 3/3, one run): an angle reopens sooner near a believed enemy and after 20 s with no evidence; an unseen enemy moved next to the angle does not reopen it; sight mass changes by under 0.02 where the count steps by one.

**Open (P11).** Step 2 (reach-aware grid uncertainty; the 8 s / 20 s ramp stays), step 4 (zone status from continuous evidence), step 5 (lifecycle view in the probe), and the remaining `confirmed` readers. Not checked (owner: minimal checks): break tests, regression suites (`fpsLiveTactics`, `fpsLiveIntel`, `fpsLiveOpportunityIntegration`), the probe, re-checks per actor-minute late in rounds, goal churn.

## 26. Wave 2 increment 2: weighted threat origins (P4, steps 1–3 and batch (a) in part) (2026-12-10)

Owner workflow, latest: minimal check (`tsc -b`, worker build with `node --check`, one run of the new test). Staged, not committed. Gap and plan: [Wave 2 gap check §3](fps-ai-wave2-gapcheck-20261210.md).

**Gap.** Every danger caller measured against one fixed origin (the attackers' spawn, or the device after the plant). The team's lawful forecast (`buildLiveTacticalBelief` pockets) was computed but never reached danger.

**What changed (`fpsLivePositionDanger.ts`).**
- `sectorExposure`: per 0.25 m cell, level and stance, the most of a body each of the 12 bearing sectors' approach nodes (4–32 m) can see. Geometry only, cached at the cell centre (the AGENTS cache rule), with the cover-step result cached per watched sector.
- `liveThreatWeights(pockets, spot)`: per-sector weight from the forecast pockets' likelihood, plus a 0.25 prior on every sector so unaccounted enemies stay a threat, normalised to a strongest sector of 1 (the legacy scale).
- `livePositionDangerWeighted`: `Σ wᵢ · exposureᵢ`, reduced as before (watched ±40° cone, exposure outside it weighs most, a step to cover softens).
- Migrated: the CT selector's play danger (`chooseDefensePosition`) and `selectSmartDefenseHold`, both with the CT team belief. The legacy single-origin `livePositionDanger` stays for the other callers (perches, post-plant hide and crouch holds, cover routes, utility, scavenging, smoke planner, micro-shift) and for hold generation (`liveSiteHolds`, prewarmed in freeze time).

**Test** (`src/fpsWeightedThreat20261210.test.mjs`, 3/3, one run): a pocket down a lane that sees the spot raises its exposure, one in a blind sector does not (both sites); weights normalise to 1 with a prior in every sector; results are order-independent in fresh processes.

**Open (P4).** Migration batch (b) and the rest of batch (a) (perch filter, post-plant holds, after P8.1's height fix); the step 5 budget (cache counts in the probe); the sector cache is not prewarmed, so the first CT decide of a map computes it (a cost spike for reviewers to time). Owner band risk: CT hold choice changes; T win 42–56% is for the reviewers to measure. Not checked: break tests, regression suites (`fpsRotationHoldVisionCamera20261205`, `fpsLiveHoldCornerAndCrouch`, `fpsSpatialAwareness`, `fpsHumanAiDecisions20261122`), the probe, timing.

## 27. Wave 2 increment 4: perch danger at the stand height, scored perch choice (P8.1, steps 1–2) (2026-12-11)

Owner workflow, latest: minimal check (`tsc -b`, worker build with `node --check`, one run of the new test). Staged, not committed. Gap and plan: [Wave 2 gap check §4](fps-ai-wave2-gapcheck-20261210.md); defect measured in [the band baselines](data/fps-ai-wave1-20261210/bands/README.md).

**Gap (confirmed by measurement).** `livePositionDanger` snapped a non-walkable point to the nearest nav node at floor height. All 8 Fontessa perch tops sit inside their crate, so perch danger was measured 1.05–1.71 m away on the floor, while the sightline check used the crate top. B's site centre is not walkable either, so the perch filter's `watchDanger` there was measured at a snapped node and let every perch through. The pick among valid perches was `(round + slot) mod n`, a rotation, not a choice.

**What changed.**
- `livePositionDanger(..., standY)` scores a body standing at that height on the point itself, with no snap; the stand height is in the cache key. Walkable floor points with their floor height give identical results.
- `selectPerchForHold` measures the perch at `perch.height` and the watch point at its own floor height.
- The perch is the argmax of: minus its danger at the top, weapon range fit to the watched point (`liveWeaponRangeFit`), minus the walk to its approach, and the player's `forwardPositioning` tendency.

**Test** (`src/fpsPerchDanger20261210.test.mjs`, 3/3, one run): floor height on walkable points changes nothing; at least half the crate-top perches score differently on the top than at the snapped node; the perch choice has no `(round + slot)` rotation and measures at the perch height (source).

**Open (P8.1).** Steps 3–5 (vertical aim cost and utility exposure, floor-aware uncertainty, upper-floor holds); weighted (P4) danger at stand height. Not checked: break tests, regression suites, the probe, perch-selection rates in matches.

## 28. Wave 2: scored site guards and opening-pusher cost (P3, owner decisions) (2026-12-11)

Owner workflow, latest: minimal check (`tsc -b`, worker build with `node --check`, one run of the new test). Staged, not committed. Owner decision (2026-12-10): CT site guards are not forced; the per-site reservation, "the other site keeps a guard" and `soleSiteGuard` become scored values, and so does the cap on opening pushers. Gap: [Wave 2 gap check §2](fps-ai-wave2-gapcheck-20261210.md).

**What changed.**
- `composeFreeDefenseTerritory` (`fpsLiveTerritory.ts`): no site guard is reserved. Every healthy CT is in the pusher pool; leaving a site costs drive (1.6 when the player is the site's only defender and the play does not stack the other site, 0.55 for an anchor job). The cap of 2 pushers (1 on pistol) is a crowding cost: the second pusher is free on rifle rounds, each further one costs 0.6, and pistol rounds add 0.7 per pusher after the first unless the play calls a forward pair. A further pusher pays that marginal cost and its own leave cost.
- The responder pool's "other site keeps a guard" and the fallen-site call's `keepGuard`: a keep value `(not located on the called site ? 0.55 : 0) + 1.2 × other-site evidence strength + 0.15 × (team − 2)` against 0.45, in place of count and strength thresholds. It matches the old rule at the old breakpoints and trades strength off continuously between them. Two or more living defenders remain a physical condition (one to keep, one to send). The information-pair guards on a probe call are unchanged.
- `soleSiteGuard`: no longer in the source (already satisfied).
- `fpsGunplayAimGameplayPolish20261120` "Gameplay Polish 7" pinned the cap; its pusher part is now a property (rifle sends some, not all; pistol sends no more than rifle). The test still fails on its retake-defuser part, as in the baseline.

**Test** (`src/fpsScoredSiteGuards20261211.test.mjs`, 3/3, one run): over 40 rounds a site's only defender pushes far less than teammates who share a site; pistol rounds send fewer pushers than rifle rounds; no count cap or reserved guard remains (source).

**Open (P3).** Steps 2–5: territory tasks as scored candidates in the selector (the +1.15 override), the `contactRisk > pushDrive` deletion, forced pairs, marginal team coverage, slot rotations for the deep anchor and responder staging. Balance risk (owner band T win 42–56%, the 79% lesson): for the reviewers. Not checked: break tests, regression suites, the probe.

## 29. Wave 3 increment 1: the retake reads the perceived fuse; replaced holds record why (P8.2 step 2, P18) (2026-12-11)

Owner workflow, latest: minimal check (`tsc -b`, worker build with `node --check`, one run of the new test). Staged, not committed. Gap: [Wave 3 gap check §2 step 2](fps-ai-wave3-gapcheck-20261210.md); fork (a)'s probe sweep for P18.

**Gap.**
- `evaluateRetakeCohesion` received `bomb:{...this.bomb,site}`. That is the engine's true fuse, which a defender cannot know.
- The defuser waited for teammates on a fixed rule: a 4.5 s timer (`retakeWaitUntil`) that started inside a 5–22 m band.
- Fork (a)'s `--commit-ends` probe (W1-1 snapshot, 3 seeds × 16 rounds) found that the CT defense hold was the most common commitment end, and it never recorded a reason. At think scale 1 there were 1,353 such ends with the evidence revision moved and 549 with it unchanged, against 179 for `order`. `chooseDefensePosition`'s result overwrote `p.tacticalChoice` with a new key without going through `endTacticalChoice`. The retake and execute choice in `selectTacticalApproach`, the bomb guard and the carrier advance had the same overwrite.

**What changed.**
- The cohesion call passes `this.perceivedBombRemaining(p).remaining`.
- The defuser's wait is a continuous value, the same form as `evaluateRetakeCohesion`: `exp(−catch-up/4) × clamp((perceived slack − own ETA − catch-up − 2)/8, 0, 1)`. Catch-up is the nearest teammate's extra travel time. The player waits while that value exceeds `0.55 − 0.3 × playDiscipline`. `retakeWaitUntil` and the distance band are deleted (field, writers, round reset and a test fixture's assignment).
- New `replaceTacticalChoice(p, next)`. When it replaces a held choice with a different key or phase, it ends the old one through `endTacticalChoice`. The reason is `overdue` if the window had passed, `evidence` if the evidence revision moved since it was chosen, and `outscored` otherwise. All four overwriting writers use it. The approach writer already ended with `outscored` and is unchanged.

**Test** (`src/fpsRetakeLawfulClock20261211.test.mjs`, 3/3, one run):
- Twins that differ only in the true fuse (38 s against 16 s, the same perceived 30 s) make identical defuser choices on 4 seeds × 2 teammate spacings.
- A source check confirms that no wait timer or staging band remains and that cohesion gets the perceived fuse.
- In live play on 2 seeds (first round), every replaced held choice records an end in that tick.

**Open (P8.2).**
- Step 1, the retake as one team decision under the owner's bands.
- Approach combinations.
- The bands themselves. Fork (b) measured post-plant T win at 85% and CT post-plant saves at 80% on W1-1, against owner bands of 50–60% and 5–10%. This increment was not measured against them.

**Not checked:** break tests, regression suites, the probe, and balance against the owner's bands.

## 30. Wave 3 increment 2: teammates' destinations are known only from comms (P14 steps 2–3 in part) (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed. Owner decision (2026-12-10): a teammate's goal is known only through comms or the blackboard with their delay; positions stay known. Gap: [Wave 3 gap check §5](fps-ai-wave3-gapcheck-20261210.md).

**Gap.**
- The gap check counted fourteen sites that read another actor's raw `goal` with no delay. Writing the source test found two more: the execute caller's grouping check and the utility-handoff priority.
- Two module scorers read `mate.goal` from the actor objects they were passed: `scoreLiveTeamCoverage`, and the route congestion in `rankLiveTacticalPlays`.

**What changed.**
- `announceGoal(p)` runs at the end of every `decide()`. A destination change of 3 m or more, a new floor, or a cleared goal is "called". It is logged in `p.intentLog` with `heardAt = now + teamCallDelay(p)`; at most 4 calls are kept, and the log is reset each round. The 3 m figure models what a player bothers to call; it does not gate a choice.
- `teamCallDelay(p)` is the existing contact-report delay (speaker skill and team communication), extracted so that reports and intents share it. Its minimum is 0.12 s, so a call made this tick is never heard this tick. That keeps reads independent of think order.
- `knownGoal(viewer, mate)` returns the latest call the viewer has heard, or the viewer's own goal. It is the only reader of another actor's goal. `toldNear(...)` is a small distance helper.
- `toldMates(viewer, mates)` passes the told destinations to the three scorer calls: the CT and T `rankLiveTacticalPlays` calls and `selectSmartDefenseHold`. Positions, facing, `watchPoint` and `tradeFor` stay visible.
- All 16 raw reads are routed through `knownGoal`:
  - crowding inputs;
  - CT guard intent;
  - pocket coverage;
  - crossing and choke-advance checks;
  - entry advancing;
  - weapon pickup;
  - retake staging;
  - trade cover lead;
  - support and carrier gaps;
  - hold keep and choice;
  - execute grouping;
  - handoff advancing.

**Test** (`src/fpsTeammateIntent20261211.test.mjs`, 3/3, one run):
- *Source.* `knownGoal` is the only place that reads another actor's goal, and every scorer gets told mates. The first run of this test found the two extra reads.
- *Delay, strict, 3 seeds.* A destination change reaches a teammate exactly at the speaker's delay, not before.
- *Lawfulness twins, 3 seeds × 4 viewers.* Twins that differ only in a teammate's uncalled goal make identical choices.

**Open (P14).**
- `forecastTeammate`: ETA, readiness, utility in hand, blocking responsibilities and confidence.
- Its timing consumers: trade, entry flash, `evaluateEntryWaitTradeoff`, P9 windows and P8.2 synchronisation.
- Blackboard claims are still visible at once. Exclusive claims (smoke lineups) are coordination locks, and delaying them needs a conflict rule.
- The step-1 probe metrics.

**Not checked:** break tests, regression suites, the probe, step cost, or the effect on trades and spacing.

## 31. Wave 3 increment 3: `forecastTeammate` and the entry wait reads it (P14 steps 2 and 4 in part) (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed.

**What changed.**
- `forecastTeammate(viewer, mate, point)` returns `{destination, held, eta}`.
  - The destination is the told one (`knownGoal`, §30).
  - `held` is the longest of the visible hold-ups: reload, draw (`weaponReady`), flash, plant or defuse channel, and a grenade being prepared (time to ready + 0.3 s). A committed duel adds 1.5 s; that figure is an estimate.
  - `eta` = `held` + walkable route time (`pathLength / LIVE_RUN_SPEED`).
- `evaluateEntryWaitTradeoff` takes `partnerSeconds` (the trader's forecast ETA to the entry) in place of `partnerDistance`. Its ramp is the old 6–12 m at run speed (1.5–4.5 s). A trader who is reloading or flashed now counts as further away.
- The four `partnerDistance: 3` fixtures in `fpsSmokeGradingAndAttackSync20261206` became `partnerSeconds: .75`, the same separation (0). That suite was not run.

**Test** (`src/fpsTeammateIntent20261211.test.mjs` tests 4–5, 2/2, one run):
- On 3 seeds, the ETA equals route time and a 2.5 s reload adds exactly 2.5 s.
- The entry's wait value rises as the trader's ETA grows.
- The call reads the forecast (source check).

**Open (P14).** Other timing consumers: trade swings, the entry flash window, P9's flash and molotov windows, and P8.2 synchronisation. Forecast confidence. Caching per teammate and commitment, if step cost requires it.

**Not checked:** break tests, regression suites (including the edited smoke-sync suite), the probe, and step cost.

## 32. Wave 3 increment 4: scored CT duty coverage and route-time duty travel (P12 steps 2–3) (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed.

The owner decided (2026-12-10) that the duty allocator's CT home-borrow rule becomes scored, and that authored entries used as job lanes are generated from the map. Gap: [Wave 3 gap check §4](fps-ai-wave3-gapcheck-20261210.md), items 1 and 2.

**What changed.**
- **The home-borrow block is deleted** from `assignFpsRoundDuties`. It used to move a defender to an empty site whenever the other site had two or more, and it never left a site with nobody.
- **Anchor slots.** A site with a home defender keeps its anchor slot. An uncovered site offers an optional anchor slot when three or more defenders live, and the slot falls back to trade.
- **Who can anchor a site that isn't their home.** Anyone, at a move cost of `0.9 − 0.6 × rotationProactivity − 0.2 × positioning + 0.6 × anchor prior + 0.2` for an AWP. This uses the same terms as the old chooser.
- **What an uncovered site's slot is worth.** It adds `1 + 1.2 × (evidence at that site − evidence at the player's home)`. The evidence is `FpsDutyContext.siteThreat`, the acting caller's lawful intel strength per site (`assessLiveIntel`).
- **Leaving a site empty** is priced by the structure: the site's own required slot must then be filled by another mover.
- The result carries the new `home`. The reason reads "Covers X — site left empty" for an optional slot and "Covers X" for a swap.
- **Duty travel** is now the walkable route time in seconds: `pathLength / LIVE_RUN_SPEED`.
  - Ts measure it to the target site's generated `entry` corridors (`discoverSiteCorridors`, or all corridors if none is an entry). This replaces the authored `tactical[site].entries`.
  - CTs measure it to their home site.
  - The spawn term's 11 m ramp becomes 2.7 s.
  - The recorded 2D engine passes no travel and is unaffected.

**Test** (`src/fpsScoredDutyCoverage20261211.test.mjs`, 3/3, one run):
- Coverage of an empty site rises with lawful evidence there, across 11 rotation tendencies.
- With every attacker seen at the home site, some players leave the empty site uncovered. With no evidence, most still cover it.
- The source check finds no borrow block and no authored entries or straight-line travel in duties.

**Open (P12).**
- Step 4: recovery as a scored option, removing the 5.5 m, 7.5–12.5 m and planted gates.
- Step 5: a duty loss enters P2's signature.
- The step-1 measurements.
- CT travel to generated holds (P3 step 5).
- Not run: `fpsRoundResponsibilities.test.mjs`, whose CT-coverage case expects a borrow under neutral evidence and whose fixture travels are in metres. They still clamp the same way, but the suite was not run.

**Not checked:** break tests, regression suites, the probe, step cost, and T win against the owner's 42–56% band.

## 33. Wave 3 increment 5: weapon recovery is scored (P12 steps 4–5) (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed.

**What changed.**
- **Candidates.** Recovery considers every dropped weapon the player can see that is an upgrade (or a pistol backup). The old distance gates are gone: 12 m for a reserved weapon, 5.5 m when executing, and 7.5 m + 5 m × `weaponScavenge` otherwise. The post-plant `canScavengePlanted` gate is gone as well.
- **Choice.** The pick is the highest positive `scavengeValue(w, value)`. `scavengeValue` already charged route, danger, fire and recent damage.
- **Value.**
  - The tier gain (pistol backup 1, otherwise `2 + 0.8 × tier gain`).
  - `2 × (weaponScavenge − 0.5)`.
  - +2 for a weapon reserved for this player.
  - +0.8 for an AWP when no teammate has one.
- **Costs.**
  - When executing, route × 0.3 (at most 6).
  - After a plant, an attacker pays 0.25 per metre the weapon lies beyond 8 m from the device.
  - A defender with attackers alive pays 3 (1 if a pistol is the only gun) + route × 0.3.
- **Danger** in `scavengeValue` is P4's weighted danger from the player's belief pockets, in place of the fixed enemy-spawn origin.
- **Step 5 (loss as evidence) was already satisfied as a trigger.** Any ally's death changes the living-ally count in P2's team evidence signature, so the evaluator reassesses at once. What the evaluator does with the specific lost duty (an uncovered flank) is not yet scored.

**Test** (`src/fpsScoredRecovery20261211.test.mjs`, 2/2, one run):
- A visible AWP at 3–32 m along clear lines (3 seeds × 8 headings) is recovered no more often as distance grows. It is recovered at 3 m, and sometimes beyond the old 12.5 m gate.
- The source check finds no distance or post-plant gate.

**Not checked:**
- break tests;
- regression suites;
- the probe;
- AWP recovery rates in matches;
- the effect on the owner's bands.

## 34. Wave 3 increment 6: generated utility targets, inventory checks, marginal burns (P9 steps 2–3 in part) (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed. Owner decision (2026-12-10): authored holds, entries and flash points used as utility targets are generated from the map too. Gap: [Wave 3 gap check §3](fps-ai-wave3-gapcheck-20261210.md).

**What changed.**
- **`generatedSitePoints(site)`** supplies the targets:
  - holds: the defender holds surveyed from the attackers' spawn (`liveSiteHolds`);
  - entries: the site's generated entry corridors (`discoverSiteCorridors`, or all corridors if none is an entry).
- **`buildCallUtilityPlan`** now:
  - reads only those generated points, with the caller's believed threats and pockets;
  - checks inventory in every mode, where before the T lane-control, CT rotate/reinforce and CT default recipes planned smokes, burns and flashes whether or not anyone carried them;
  - never stacks a burn or HE on a hold within 4.5 m of a planned smoke, burn or HE;
  - falls back, for an execute flash without a flash threat, to the first hold no smoke covers, instead of the authored `tactical.flash`.
- **`updateExecute`'s burn and HE block** reads generated holds and entries, and `maxBurns` is deleted.
  - Before: `age < 3.5 && throwers ≥ 2 && candidates ≥ 4 ? 2 : 1`.
  - Now each burn target has a marginal value: `(0.45 + 0.5 if planned + the caller's pocket confidence near it) × exp(−age/6)`, less the burns already thrown nearby, less the value of keeping the grenade, `(0.25 + 0.35 × clock share) × (1 + 0.5/carriers)`.
  - Burns are thrown while the best value is positive, and only thrown burns count as redundancy.

**Test** (`src/fpsUtilityPackage20261211.test.mjs`, 3/3, one run):
- No plan item of a kind nobody carries: 3 seeds × both sides × 5 modes × 2 sites × 16 inventories.
- No burn or HE inside a planned smoke, with a guard that burns are planned at all.
- The source check finds no authored targets in the plan or the burn block, and no `maxBurns`.

**Open (P9).**
- Mixed-kind marginal packages in `chooseLiveSmokeSet` (flash and HE values on the same danger lines).
- Friendly-interference and execution-risk terms.
- Timing windows (step 4, with P14's ETA).
- Reactive utility that reads teammates' pending grenades (step 5).
- Authored `holds`, `entries`, `rally` and `flash` reads elsewhere in `updateExecute` and in hold selection, which belong to W2-5/W2-6 and W3-5.
- The HE's `burnCount < 2` condition.

**Not checked:**
- break tests;
- regression suites (`fpsUtilityBrain`, `fpsUtilityUnderstanding20261206`, `fpsSmokeLineupIntegration` and others);
- the probe;
- plant rate and team-flash rate.
