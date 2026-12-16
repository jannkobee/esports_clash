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

## 35. Wave 3 increment 7: the retake is one team structure on generated corridors (P8.2 steps 3–4 in part) (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed. Owner decision (2026-12-10): a retake is one team decision everyone follows. A split is a rare, low-prior option scored from the caller's tendencies. The bands are post-plant T win 50–60% and CT post-plant saves 5–10%. Gap: [Wave 3 gap check §2](fps-ai-wave3-gapcheck-20261210.md).

**What changed.**
- **The structure is chosen once.** When the caller's retake call is made or changes, `planRetakeStructure(caller, allies, site, defuseSeconds)` picks a structure and stores it on the order as `retakePlan` (`concentrated` or `two-way`, its points and each member's assignment). A save call clears it.
- **Candidates and assignment.** The candidates are every corridor of the site's generated set, singly and in pairs (at most 6 corridors, skipping burning points). Each member goes to the corridor in the set with their smallest route ETA (deterministic argmax, no draws). A set where a corridor gets nobody is invalid.
- **Value.**
  - Mean weighted danger of the assigned approaches (P4, from the caller's pockets) × 1.2.
  - Less the arrival spread × 0.18.
  - Less the slowest member's lateness against the caller's perceived fuse (slowest ETA + defuse + 1 s) × 1.5.
  - Plus, for two corridors, a crossfire term: 0.35 × the angular separation × the belief weight.
  - A second corridor gains only through lower danger or that crossfire. There is no per-vector bonus.
- **Staging follows the structure.** `retakeStagePoint(p, order)` returns the member's assigned point, and a late joiner takes the nearest one. It replaces the nearest authored `retakeStaging` point in both the defuser's wait and the IGL staging. `evaluateRetakeCohesion` receives the structure points.
- **`updateRetake`:** a member counts as staged when at or past their structure point by walkable path. "Everyone close" means within 2 s of it. These replace the 28 m and 32 m radii. Release conditions are unchanged.

**Test** (`src/fpsRetakeStructure20261211.test.mjs`, 4/4, one run):
- Plans use only generated corridor points and assign every member (3 seeds × 2 sites × 5 placements).
- A team standing together always goes through one corridor.
- Twins that differ only in the true fuse make the same structure.
- The source check finds no authored staging and no fixed radii.

In those 30 fixture placements, 15 plans were concentrated and 15 two-way (scratch count, not a test).

**Open (P8.2).**
- Partial disengagement: the owner's rare, low-prior split, scored from the caller's tendencies.
- Utility readiness per vector, and a delayed supporter.
- Structure switches ending members' commitments through `endTacticalChoice`.
- Other authored retake readers: CT rotation staging `:4972`, the post-plant support at `:8250`, `retakeEntrances` at `:8836`, and post-plant candidates at `:9732`.
- The step-1 measurements and the owner's bands. Fork (b) measured post-plant T win at 85% on W1-1, against a band of 50–60%.

**Not checked:**
- break tests;
- regression suites (the dead-IGL retake record's tests, `fpsLiveTactics` post-plant fixtures, `fpsRealismPolish20261202`);
- the retake trace;
- post-plant balance.

## 36. Wave 3 increment 8: the rare split and critical-path lateness in the retake structure (P8.2) (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed. This increment adds the owner's split (2026-12-10): "a split is a rare, low-prior scored option from the caller's tendencies". In the gap check's terms, that split is partial disengagement.

**What changed in `planRetakeStructure`.**
- **Split.** With three or more defenders, the caller also scores leaving out one member (never the designated defuser) to save. That option is worth:
  - the best structure for the rest;
  - plus the gun the saver keeps, `0.5 × tier/5`;
  - less a low prior, `2.2 − 1.2 × saveCalling`;
  - less `0.35/(n − 1)` for the numbers given up.

  The plan records `saving`. A saving member takes the existing save path (`savingRetake`, which already drove whole-team save calls).
- **Lateness** now counts on the critical path: the second-fastest arrival, since the stick needs the defuser and one trader. It used to count on the slowest member.
- **Arrival spread** is capped at 5 s.
- **Late members.** Each member who would arrive after the stick must start (`clock − defuse`) costs up to 0.5. The first version, which priced the slowest member's lateness, split 15 of 30 fixture retakes, not rare.

**Test** (`src/fpsRetakeStructure20261211.test.mjs`, now 5/5, one run):
- *Test 1* now allows a member either a point or a save.
- *New test 5.* Splits are rare (under half at a neutral caller) and never include the defuser. They do not fall when the caller's save calling rises or the clock tightens, and some split is chosen.

**Scratch counts** (30 fixture retakes per row, not a test):

| Caller | Splits | Two-way |
|---|---|---|
| Neutral (`saveCalling` 0.5), 30 s perceived | 0 | 9 |
| `saveCalling` 0.95 | 3 | 6 |
| `saveCalling` 0.05 | 0 | 9 |
| Neutral, 13 s perceived | 0 | 9 |

A tight clock alone does not produce splits in these fixtures.

**Not checked:** break tests, regression suites, the retake trace, and the owner's post-plant bands.

## 37. Waves 2–3: bots read a map-generated tactical profile (W2-3, W2-5/6/7 swap, W3-5 except deletion) (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed.

Owner decisions (2026-12-10):
- Authored per-map go-here lists leave bot behaviour.
- Holds, entries and flash points used as utility targets and job lanes are generated too.
- Fixed points remain only as test fixtures.

Plan: [conversion map](fps-ai-wave2-3-conversion-map-20261210.md) §1 and §4.

**New module `fpsLiveMapCandidates.ts` (`generatedTacticalProfile(runtime)`).** It returns a profile with the authored `LiveTacticalProfile` shape. The profile is built once per runtime from geometry and the nav graph, is deterministic, and is cached in a `WeakMap`.
- **Per site:**
  - **entries:** generated corridors meant as entries, plus every corridor the attackers reach first.
  - **staging and rally:** points 14 m and 9 m back from each entry along the attackers' route.
  - **holds:** `liveSiteHolds` from the attackers' spawn.
  - **postPlant:** `liveSiteHolds` from the defenders' spawn; `postPlantCheeky` is its tail.
  - **retakeEntrances and retakeStaging:** corridors the defenders reach first.
  - **flash:** the top hold.
  - **plantChoices:** the centre and rings of 2.5 m and 4.5 m inside the engine's own plant area. Each is styled "main" (open) when an attacker entry sees it at standing height, otherwise "covered".
- **Mid** (nav nodes the map classes as Mid):
  - **control:** where both spawns arrive at the same time.
  - **approach:** about 60% of the attackers' way to control.
  - **splits:** the Mid node nearest each site by route, penalised when the defenders reach it first.
  - **underpass:** the two lateral extremes within 16 m of control.
  - **window.hold:** the highest floor near control that sees it. On Fontessa it lands at (0, 18) against the authored (0, 18.6).
- **anchorPoints:** the three deepest holds by the attackers' route. **lurkPoints:** flank corridors.
- **`assaultExtras`** returns nothing; corridors already supply flank approaches.
- **Kept from the map:** callouts, `intelClassify`, chokes (physical openings), spawn direction and surfaces. None of them sends a bot anywhere.
- **Short lists** repeat their own points up to five entries. Several readers still index by slot (`entries[p.slot%2]`, `postPlant[slot%5]`, `holds[3]`), and one generated site has a single entry. Converting those rotations to scored picks is P3 step 5.
- **Build cost:** about 2.5 s on Fontessa and 1.6 s on Spillway, once per process, before play.

**Readers swapped.**
- `fpsLiveSimulation.ts`: 33 reads, through a `tactics` getter.
- `fpsLiveBrain.ts`: assault and retake approaches.
- `fpsLivePlanning.ts`: the plant, post-plant and bomb-escape pools.
- `fpsLiveTacticalMind.ts`: the play pool.
- `fpsLiveTerritory.ts`: zone seeds.
- `fpsSmokePlanner.ts`: watchers.
- `fpsLiveAnticipation.ts`: the contact gate.

**Deliberately left on the map definition:**
- Smoke grading's hypothetical watchers (`evaluateSmokeBloomInput`). CHECK keeps five-factor grading authoritative; conversion map §5.2 asks for a reviewer re-baseline.
- The underpass movement-region test. It is geometry and belongs to Stage C.
- Corridor discovery's choke seed, which is physical openings.
- The offline seed-brain trainer (`fpsUtilityPracticeTargets`), a frozen artifact (§5.3).

**Not done (W3-5 remainder).** Deleting the authored fields from the types and both maps, and moving their values to `testSupport/` fixtures. About 30 test files read them as fixture positions, so they are unchanged and still pass their fixtures through the definition.

**Test** (`src/fpsGeneratedTactics20261211.test.mjs`, 4/4, one run):
- *Strict, both maps.* Every generated point is walkable and reachable from both spawns, each site has holds, entries, post-plant spots, retake points and plant spots, and every plant spot lies inside its site.
- *Determinism.* Two fresh processes produce identical profiles.
- *Source scan.* No behaviour file reads `definition.tactical` outside the allowed lines.
- *Crash guard.* A seeded round plays to its end on each map. Writing this test first caught an out-of-range `entries[p.slot%2]`, which led to the padding above.

**Not checked:**
- break tests;
- regression suites (many fixture tests assert authored-point behaviour; the conversion map §3 lists their property rewrites);
- the probe;
- scorecards, and T win and post-plant bands. This changes where every bot goes, so the reviewers' balance runs matter most here.

## 38. Wave 4: positions scored through the calibrated shot model (P5 steps 1–3) (2026-12-11)

Plan: [Wave 4–5 gap check §2](fps-ai-wave4-5-gapcheck-20261210.md#2-p5-weapon-aware-tactical-positioning). Before this, positioning used three hand-written weapon models: the `liveWeaponRangeFit` curve, two `preferredRange` constant tables, and step thresholds in `selectSmartDefenseHold`. None of them was the model the shooter aims with.

**The forecast (`liveExpectedEngagement`, `fpsLiveGunplay.ts`).**
- It runs `chooseLiveAimPoint` both ways at a range: our weapon against each believed enemy weapon, and each enemy weapon against our health and armour. `win` is the belief-weighted share `theirs / (ours + theirs)`.
- An empty magazine adds the weapon's reload.
- **Geometry, the same for both shooters.** The target crosses at the engine's transverse running speed (`LIVE_RUN_SPEED·√½`, as the punish estimate already assumes). The crosshair starts as far behind as the target moved during one reaction (the player's own `reactionDelay`, which also stands for the unknown enemy's).
- **Why the geometry is needed.** With the aim model's default 0.04 rad start error, the AWP's kill time grew faster with range than the AK's, so the model said snipers should hold close. In metres the start error is the same at every range, so tracking lag and spread are what grow with distance, as in the engine's duels.
- **Cache.** The inputs are rounded before the estimate is computed (1 m, 0.05 precision, 10 HP, 0.02 s reaction), so the key determines the value.
- **Resulting shares against an AK** (the reviewers calibrate the numbers, CHECK §24 E):

  | Weapon | 3 m | 40 m |
  |---|---|---|
  | AWP | 0.28 | 0.39 |
  | Shotguns | 0.17 | 0.01 |

  Rifles are flat.

**The enemy mix (`liveEnemyWeaponMix`, `fpsLiveIntel.ts`).**
- The prior is one pseudo-observation of the best loadout the public economy estimate affords. When the read expects an AWP, one sniper in five is added.
- Every remembered contact with a weapon hint adds its current certainty, which already fades with age.
- `inferEnemyWeaponProfile`'s 8.5 s and 0.25 cut-offs no longer drive positioning. The function remains for two intel tests and can be retired by the reviewers.

**Consumers moved** (one helper, `rangeAdvantage(p)`):
- **Play ranker** (`rankLiveTacticalPlays`): the watch-range term reads the share in place of the curve.
- **Approach chooser** (`chooseLiveApproach`): the `preferredRange` field and both constant tables, including the fixed eco, shotgun, heavy and sniper offsets, are deleted. A clear candidate pays the duel share it gives up against the best clearing range on offer, scaled by judgement as before.
- **CT hold selector** (`selectSmartDefenseHold`):
  - The sniper, shotgun and SMG step thresholds and the `weaponCategory` field are deleted.
  - A hold scores the mean log-odds of the share at its watched entries, centred on the mean over the holds that see any entry. Centring keeps a weak weapon from preferring blind holds. Sightlines are computed once per hold.
- **Perch score**: reads the share in place of the curve.
- **Not moved yet:** the duel, trade and utility consumers of `liveWeaponRangeFit` (lines 1858, 4089, 4202, 6498, 6833, 11772 at the time of writing). Deleting the curve (step 5) waits for them. Penetrable cover (step 4) waits for the owner's answer to gap-check §10 item 5.

**Tests touched.** `fpsSpatialAwareness` and `fpsHumanAiDecisions20261122` now pass `rangeAdvantage` instead of `weaponCategory`. Their sniper and shotgun picks depend on the new model, and neither was run.

**Test** (`src/fpsWeaponAwarePositioning20261211.test.mjs`, 6/6, one run; TAP in `docs/data/fps-ai-wave4-20261211/inc1/`):
- *Strict:* the forecast equals the aim model's best zone both ways at the same geometry. Armour never speeds a kill, and an empty magazine and low health lower the share.
- *Direction:* AWP gain with range > rifle > shotgun.
- *Invariant:* an eco mix never lowers the share against a full buy, for seven weapons at 1–50 m.
- *Property:* the enemy mix is weighted by certainty. A faint sighting still counts. A confident AWP read makes long lanes worse for a rifler, and a broke economy expects pistols.
- *Hold choice:* a sniper's hold watches at least as long a lane as a shotgun's on three fixtures.
- *Source scan:* no `preferredRange`, no curve in the ranker, no weapon thresholds in the hold selector.

**Not checked:**
- break tests;
- regression suites, including the two edited tests;
- the probe;
- scorecards and balance;
- the plan's traced-shot calibration (it belongs to stage E).

## 39. Wave 4: opportunity cost inside the existing evaluators (P13 steps 1–3) (2026-12-11)

Plan: [Wave 4–5 gap check §5](fps-ai-wave4-5-gapcheck-20261210.md#5-p13-tactical-opportunity-cost). Already priced, and left as they were: CT `homeDuty`/`siteProtection`, `contain`'s `setupGap`, approach travel against the clock, and scavenging's route, danger and fire.

**1. The lane a player leaves (`responsibilityLoss`).**
- It is the share of the player's watched approach that no teammate covers, times the forecast pressure there (`pressureAt`, capped at 1).
- A teammate covers it with a clear line of sight, weighted by facing: `0.5 + 0.5·cos` of the angle off the lane. Positions and facing are seen, so the input is lawful.
- `decide()` charges `loss × (0.6 + 0.8·playDiscipline)` to `pressure`, `probe` and `improvise`. This replaces the anchor's flat 0.55 probe penalty.
- `chooseDefensePosition` does not read it. `siteProtection` stays the only price of leaving home there, so the cost is not counted twice.

**2. A grenade the plan still needs (`utilityReserveValue`).**
- **Demand:** the call's open `utilityPlan` items of that kind. Before any call, for attackers' smokes, it is the planned execute smokes for the chosen site.
- **Shortage:** `clamp(demand − (team stock − 1), 0, 1)`. Only the grenade that would leave the plan short is worth keeping.
- **Weight:** the value fades with the clock (round clock before the plant, perceived fuse after) and scales with `0.6 + 0.8·utilityStockpiling`.
- **Where it is charged:** `selectBestUtilityCandidate` takes an optional `reserve(kind)` and charges candidates that declare a `kind`.
- **Candidates covered:** the information-utility and contact-utility candidates were annotated by script, 38 with a kind. Lineup assignments serve the plan and carry none, and neither does the decoy shot.
- **Exempt:** post-plant retake candidates are the retake's own utility, so that call site passes no reserve.

**3. Time against the objective clock (`objectiveLateness`).**
- Lateness is the seconds a detour makes the player late on the clock it can lawfully read:
  - **Defender after the plant:** the perceived fuse, less the walk back to the device and the defuse (5 s with a kit, 10 s without).
  - **Attacker before the plant:** the round clock, less the walk to the site and the plant time.
  - **Planted attacker:** zero. They are on no defuse clock; their walk from the device is priced separately (below).
- **Scavenging** pays 10 per second late, because past the slack the round is lost.
- **Planted attackers** pay `0.25` per metre beyond 8 m from the device, for utility as well as weapons. This moved out of `recoveryValue` into the shared `scavengeValue`, so it is counted once.
- **The utility-stock gate is deleted.** That was the `liveElapsed < 12 || reserved || CT || not planted || within 18 m of the bomb` condition.
- **The defender's post-plant `route·0.3`** in `recoveryValue` is replaced by the clock term. The fixed cost of leaving the retake while enemies live (3, or 1 with only a pistol) stays.
- **Chasing a memory** (`react`, `improvise`) pays its lateness to the remembered contact, capped at 3.

**Not done:** step 4, the probe decomposition flag. It belongs outside the engine, in the reviewers' probe.

**Test** (`src/fpsOpportunityCost20261211.test.mjs`, 5/5, one run; TAP in `docs/data/fps-ai-wave4-20261211/inc2/`):
- *Direction:* a facing teammate with a clear line lowers the loss on every lane under forecast pressure (3 seeds, both sites).
- *Direction:* the plan's last smoke has reserve value and a spare one has none. The selector throws the same candidate when spare, keeps it when needed, and never charges a plan candidate.
- *Strict:* a planted-bomb defender at least 1 s short never scavenges a 16 m AWP (3 seeds × 8 headings).
- *Lateness arithmetic:* zero with slack, exactly the shortfall past it, zero for planted attackers.
- *Source:* the costs sit in the existing options, the flat anchor penalty and the stock gate are gone, and the CT position chooser does not read the loss.

**Not checked:**
- break tests;
- regression suites (`fpsSidePriorities20261201` and `fpsUtilityBrain` candidate-order assertions are the likely breaks);
- the probe;
- scorecards (`utilityThrownPerRound` may fall);
- balance.

## 40. Wave 4: opponent habits as weighted expectations, and conditioning (P8.3 steps 1–4) (2026-12-11)

Plan: [Wave 4–5 gap check §4](fps-ai-wave4-5-gapcheck-20261210.md#4-p83-opponent-conditioning-and-adaptation). Observation is unchanged: sight at confidence 0.55 or more, one count per round, the six-round window, and version-1 opponent-model storage.

**1. Expectations (`fpsOpponentExpectations`, `fpsOpponentPatterns.ts`).**
- Every habit is returned:
  - sniper lanes per area;
  - rush;
  - heavy utility;
  - saves;
  - slow default or passive anchors.
- Each is `{rate, confidence, weight}`:
  - `rate` is a recency-decayed Jeffreys posterior over the six rounds before this one. Each older round counts 0.8 of the next.
  - `confidence` grows with the rounds observed.
  - `weight = rate × confidence`.
- `knownFpsOpponentExploit` and its "two or more rounds, keep the top one" rule are deleted. Its two tests in `fpsPlayerTendencies` now assert the same properties on the expectations (more rounds weigh more, the window expires, the current round never counts).
- `knownFpsTendency`, `knownFpsSniperTendency` and `knownFpsPattern` keep their counts. Moving their four sim callers is open.

**2. Own predictability (`liveOwnPredictability`, `fpsLiveTactics.ts`).** This is what the opponent could lawfully have learned of our last five attack rounds.
- A round shows an area through its public plant, or else its first blood. The archetype and the defence setup are never read.
- `predictability` is the recency-weighted share of rounds that showed each area.
- `counter` is the share of those rounds we lost there. The result is public, and it is the evidence that they answered.

**3. Conditioning in `liveTacticWeights`.**
- Site archetypes (rushes and splits at A or B, and mid control) are weighted by `exp(1.6·variation·(break − answered))`:
  - `answered` = predictability × counter for the archetype's own area;
  - `break` = the largest answered value among the other areas.
- A pattern that keeps winning carries no counter-evidence, so it keeps its value. Before, every repeat was discounted, wins included.
- Defaults and fakes show no area. They keep the old discount on their own repetition.
- **Hunting saves.** The `saveHunting > 0.55` gate on the top exploit is replaced by `clamp(3 × save-habit weight × saveHunting, 0, 1)` in the hunt drive.
- **The `opponentAdjustment` behaviour observation** now fires when any habit's posterior rate exceeds 0.5. That is a measurement definition, not a decision gate.

**4. Counter prior (`fpsCounterPrior`).**
- The `rounds < 5` neutral return and the rate cut-offs are gone. They were `rushRate ≥ 0.35`, `slow/util ≥ 0.40`, `midFbRate ≥ 0.25`, and site aggression needing at least 2 first bloods.
- Each term is proportional to its rate. Each multiplier equals the old value at the old threshold.
- **Site lead:** `|a − b| / (a + b + 2)`.
- **Stack:** trusted by `plants / (plants + 3)`.
- **Overall pull:** the whole prior is pulled toward neutral by `rounds / (rounds + 3)`. The playbook test's "neutral below five rounds" assertion is now "fewer rounds pull toward neutral".

**Not done:**
- The **learned map-knowledge layer** the owner added to P8.3: common generated spots from a committed per-map self-play seed, plus team and player experience. It needs a seed artifact and a trainer, like `fps-utility-brain.json`. It is the next P8.3 increment.
- The four `knownFpsTendency` / `knownFpsSniperTendency` / `knownFpsPattern` callers.
- Feeding expectations into `evaluateLiveTacticalOpportunities` beyond the hunt drive.

**Test** (`src/fpsOpponentConditioning20261211.test.mjs`, 7/7, one run; TAP in `docs/data/fps-ai-wave4-20261211/inc3/`):
- *Direction:* more observed rounds never weaken an expectation (counts 0–6 at three rounds), and recent observations outweigh old ones.
- *No cut-off:* all habits are returned, one observation counts, and an empty record is the prior.
- *Direction:* breaking a shown pattern gains only when it was answered. A winning pattern equals the neutral weights exactly, and more predictability raises the break.
- *Invariant:* changing the archetype and defence setup (unseen) leaves predictability identical. An unplanted round with no first blood shows nothing.
- *Counter prior:* the lift is monotone in rounds from 1 to 12, with no five-round step.
- *Serialisation:* a version-1 opponent model round-trips unchanged.
- *Source:* the top-one picker, the cut-offs and the hunt gate are gone.

**Not checked:**
- break tests;
- regression suites: the edited `fpsPlayerTendencies` and `fpsLivePlaybook` tests, and `fpsLivePlaybook`'s magnitude assertions (`> 1.2`, `> 1.15`, `> 1.1`), which now depend on the confidence pull;
- the probe (archetype entropy, counter latency);
- scorecards and the side band.

## 41. Wave 4: a fake is one scored evaluator option (P6 steps 1–5) (2026-12-11)

Plan: [Wave 4–5 gap check §3](fps-ai-wave4-5-gapcheck-20261210.md#3-p6-adaptive-fakes-and-tactical-deception). Before this, a fake was a play flag set at round start. It was sold in a fixed window behind `roundVariant` rolls, and the pivot got a flat +0.28 once utility was thrown, whether or not anyone answered.

**1. The option (`evaluateLiveTacticalOpportunities`, attackers before the plant).**
- `fake:<site>` is offered for the site not being taken.
- **Value:**
  - `1.4`;
  - plus `2.4 × response`, where response = (defenders believed at the real site, from the forecast signal and the area evidence, capped at 1.5) × the team's fake responsiveness × whether someone is free to rotate;
  - plus the real site's utility (up to 1);
  - plus the caller's `fakeCalling` lean;
  - minus the grenades it spends (P13 reserve value for a smoke and a flash);
  - minus the time to sell and still hit;
  - minus the sellers' isolation;
  - minus the man-down split cost.
- **Ineligible** with no device, no time to sell and still hit, or no armed seller.
- High Shotcalling unlocks nothing.

**2. Conversion on evidence.**
- While `fake:X` is the active call, a rotation the team reads toward X (`forecast.rotations`) lifts `contact` and `execute` at the real site by `2.6 × confidence`.
- With no read there is no lift, and the fake decays through the ordinary call lifetime.
- The unconditional `fakeSoldAt` pivot prior is deleted. Our own utility never enters the forecast, so it cannot count as a response.

**3. Plumbing (`fpsLiveSimulation.ts`).**
- **Where the fake site comes from.** `fakeSite` is now a getter on the attackers' active `fake:` order. Round start no longer sets it, and the opening smoke and opening lane no longer roll `fakeOpenBelow`.
- **The order.** A fake call is a two-player `probe`-mode order to the sold site. The team's own lineups and `this.site` stay with the real site. Its value is stored as the order's `strength`.
- **Fake utility.** Fake flash, smoke and decoy shot exist only for that order's sellers and are scored from that value. The `fakeWindow`, `fakeSmokeAbove`, lurker/caller and archetype conditions are gone. Rotation-exploit windows still open on fake throws, as evidence (preserved).
- **Responsiveness.** Each team keeps `fakeHistory`: one try per closed fake, plus the strongest rotation read toward the sold site while it ran. Responsiveness is `(answered + 0.5) / (tries + 1)`. A read at confidence 0.3 or more also records the `fake_response` milestone.
- **The archetype.** `fake_execute` now adds a 0.25 prior to the `fake` option. It is a prior, not a schedule.

**4. Grading (`fpsLivePlaybookExecution.ts`).** A fake earns its +0.3 for `fake_response` (a drawn rotation) instead of `fakeSoldAt` (utility thrown). Pivot and plant credit are unchanged.

**Owner question left open** (gap check §10 item 4). `fakeWindow`, `fakeOpenBelow` and `fakeSmokeAbove` stay in the play schema and lineage. They are now inert. Nothing was retired, and the schema version was not bumped.

**Test** (`src/fpsAdaptiveFakes20261211.test.mjs`, 5/5, one run; TAP in `docs/data/fps-ai-wave4-20261211/inc4/`):
- *Existence:* the option is offered only for the other site, and is ineligible without time.
- *Direction:* under an active fake, a read rotation toward the sold site raises the real site's execute and contact. A firmer read converts harder, and the term belongs to a running fake only.
- *Property:* over 200 seeded contexts the fake is picked no more often as responsiveness falls (0.95 → 0.5 → 0.05), and strictly more at 0.95 than at 0.05. Needed grenades make it dearer, and `fakeCalling` is a preference.
- *Grading:* a drawn rotation outgrades thrown utility, and thrown utility alone earns nothing.
- *Source:* no fake roll, window or smoke roll, no unconditional pivot, a rotation read as the response, and no round-start fake site.

**Not checked:**
- the plan's simulation-level invariant (identical lawful knowledge, different hidden CT positions). The evaluator takes no actor state, and the inputs are the team's forecast and its own history;
- break tests;
- regression suites (`fpsLiveOpportunityIntegration` and `fpsLiveCallerDecisions` option counts, playbook fidelity);
- the probe (fakes per T round, response share, conversion latency);
- scorecards and T balance. Fakes now need response evidence, so they will be rarer and later than the old round-start ones.

## 42. Wave 5: decision quality, execution quality and impact are scored apart (P16 steps 1, 3 and 5) (2026-12-11)

Plan: [Wave 4–5 gap check §8](fps-ai-wave4-5-gapcheck-20261210.md#8-p16-decision-quality-versus-execution-quality). Before this, the pro review folded the round result, kills, KAST and clutches into one `overall`, and utility grades and their learners counted a teammate's follow-up kill as the thrower's success.

**1. The review (`fpsLiveProEvaluator.ts`).** `LivePlayerProReview` gains three optional fields. `overall`, `grade`, `metrics` and `rewardDelta` are unchanged.
- **`decisionQuality`** (0–100) = angle isolation × 0.3 + trade positioning × 0.3 + option choice × 0.4.
  - *Trade positioning:* each time a teammate dies, every living teammate is scored. Sight of the killer scores 1; otherwise `exp(−max(0, d − 6)/8)` by distance to the victim (`recordProTradePosition`). Refrags no longer count here.
  - *Option choice:* when a decision episode opens in `decide`, the committed action's situational `tacticalValue` is compared with the best one, before personality, orders and retention. The sample is `exp(−regret)` (`recordProDecisionSample`). `decide` now builds its candidates once (`tacticalCandidates`) and adds retention when scoring; the scores are unchanged.
- **`executionQuality`** (0–100) = crosshair × 0.4 + counter-strafe × 0.3 + utility execution × 0.3. Utility execution is the mean grade `execution` of the player's throws.
- **`impact`** (0–100) = rating, KAST, kills, a +15 round-win term and the clutch bonus. It is reported only.

Neither process score reads `wonTeam`, the CS2 context, refrags or `playbookExecution` (which still carries the +10 win term inside `overall`).

**3. Utility grades (`fpsUtilityPurpose.ts`).**
- Every breakdown gains an optional `execution`: the score with conversion held at its neutral value (smoke 7, flash 8, HE 7, incendiary 6). The same execution-based caps apply.
- **HE.** Its execution prices a kill as the damage dealt; a kill depends on the victim's health, not the throw.
- **Incendiary.** Its empty-fire cap reads direct effects only, not a teammate's follow-up.
- **`judgeFpsUtilityOutcome`** returns `executionAchieved`, the same purpose test read on the execution score, beside `achieved`.
- **Learners.** All three `learnUtilityOutcome` calls feed the utility brain `executionAchieved` and `execution`, so conversion feeds no learner.
- **What stays on the full score.** Conversion stays in `score`, `achieved`, the HUD tables and the HE cold-streak read.
- The module still has type imports only.

**5. Strict regression.** The same tracked round, evaluated with either winner, gives identical `decisionQuality` and `executionQuality`, while `impact` differs.

**Owner questions left open** (gap check §10, items 2 and 3):
- **Setback relief (step 2).** Relief still comes from `rewardDelta` (which includes outcome) and from the round-win boost. Moving relief to `decisionQuality` waits for that decision; P7 step 5 depends on it.
- **Local playbook learning (step 4).** It still counts trials and wins only, and no process term was added.

**Test** (`src/fpsDecisionVsExecution20261211.test.mjs`, 6/6, one run; TAP in `docs/data/fps-ai-wave5-20261211/inc1/`):
- *Strict, winner:* either winner gives the same process scores and a different impact; kills and KAST move impact only.
- *Direction:* regret lowers decision quality and spacing raises it, leaving execution unchanged; utility execution raises execution quality, leaving decision unchanged.
- *Strict, grades:* follow-up kills, an HE finish and protected crossings leave `execution` unchanged while `score` and `conversion` move.
- *Strict, judgment:* `executionAchieved` ignores a teammate's conversion, and re-judging a stored outcome recomputes both flags.
- *Source:* the learners read execution; the process block names no outcome input; `fpsUtilityPurpose.ts` keeps type-only imports.
- *Serialisation:* reviews without the new fields still format, and the new fields survive JSON.

**Not checked:**
- break tests;
- regression suites (`fpsLiveProEvaluator`, utility-brain and utility-grading tests, `frontendLoading20261203`);
- the probe metric (correlation of `decisionQuality` with round wins, share of good-decision/poor-execution rounds);
- utility-brain learning curves, now that learners read execution;
- scorecards.

## 43. Wave 5: losses counted once, and a personality-directed mental response (P7 steps 1–4) (2026-12-11)

Plan: [Wave 4–5 gap check §6](fps-ai-wave4-5-gapcheck-20261210.md). Before this, a loss reached decision confidence twice: once through `scorePressure` and once through `− losses·.04`. Every player then moved the same way after setbacks, with only `momentum`'s size differing.

**1. The double count (owner-approved).** `− this.losses[p.team]·.04` is removed from `decide`'s confidence. Losses reach it once, through `scorePressure`.

**2. `fpsMentalResponse(preferences, {setback, confidence, pressure, composure})` (`fpsIdentity.ts`).** This replaces `momentum` inside `scoreTacticalActions`; nothing was added beside it.
- **Inputs:**
  - stress = `setback·.8 + max(0, .5 − confidence)·.8`;
  - buoyancy = `max(0, confidence − .5)·.8 − setback·.4`;
  - gain = `pressureSensitivity × (pressure ? .7 : .35) × (1 − .6·composure)`;
  - lean = `(initiative − .5) − (deliberation − .5)`.
- **Under stress:**
  - a positive lean (frustration) raises `pressure` and `probe` and lowers `prepare` and `save`;
  - a negative lean (anxiety) does the reverse;
  - reassessment moves `improvise`/`react`, and coordination moves `coordinate`.
- **Unstrained winning players** lean forward, as `momentum` did.
- **Bounds.** Every bias is bounded to ±0.6. They act on scores only, so the episode draw is unchanged.
- **Plumbing.** `MatchStateContext` gains optional `setback` and `composure`; `decide` passes `p.mentalState.setback` and the composure channel.

**3. Trust.** Call acceptance reads `leadershipAcceptance × (1 − .35·setback)`. Teammate deaths already raise `setback` (+0.08 each), so trust dips transiently. Nothing is written back to chemistry.

**4. IGL.** `liveTacticWeights` and `chooseLiveTactic` take an optional `LiveCallerMental` (`variation`, `caution`) from the caller's `fpsMentalResponse`, computed between rounds with `pressure: false`.
- **Variation.** It scales the existing strategy variation by `exp(variation)`: improvisational callers (low deliberation, high reassessment) vary more under strain, and structured callers less.
- **Caution.** It weights `default_pick` and `mid_control` by `exp(.6·caution)` and the rushes by `exp(−.6·caution)`. Anxious callers turn economical; frustrated callers turn fast.

**Left open: step 5 (relief).** Relief from decision quality only waits for the owner's P16 step 2 decision (gap check §10 item 2). Relief still comes from `rewardDelta` and the round-win boost.

**Test** (`src/fpsMentalResponse20261211.test.mjs`, 6/6; TAP in `docs/data/fps-ai-wave5-20261211/inc2/`):
- *Strict (source and unit):* both confidences, in `decide` and for the caller, read `scorePressure` and never `losses`.
- *Direction, 60 seeds:* under the same evidence, the same setback raises a frustrated player's pressure share and lowers their holding share, and the reverse for an anxious player.
- *Direction:* composure shrinks the response without flipping its sign; a steady temperament responds less than a volatile one. Winning without strain leans forward.
- *Invariant:* 50 strained scorings leave the player record and team chemistry byte-identical.
- *Caller:* an anxious caller under strain raises `default_pick` and lowers a rush. An improvisational caller moves further off an answered area than a structured one.
- *Source:* trust reads setback, and acceptance is never written.

**Run note.** The first run failed one test because of a fixture mistake: the strained case also added the `setback` evidence trigger, which lifts `react` through the existing evidence term. The fixture now holds evidence equal, and the second run passed.

**Not checked:**
- break tests;
- regression suites (`fpsIdentity` and `fpsHumanAiDecisions20261122`, which may pin `momentum`-era scores; `fpsLiveStrategy` and `fpsTacticalEmergence` tactic shares);
- the probe (per-personality action share after 2+ lost rounds; save and force rates by score state);
- identity fidelity;
- scorecards.

## 44. Wave 5: no flat coins in the fake plant, flash requests or probe fallbacks (P15 steps 3–4) (2026-12-11)

Plan: [Wave 4–5 gap check §7](fps-ai-wave4-5-gapcheck-20261210.md#7-p15-human-like-decision-imperfections). Before this, three decision sites were either a skill gate plus a roll, or a flat coin:
- the fake plant: `decisionMaking > .48` plus `executionRandom() < …`;
- the comms flash request: `random() < .65` and a 15 m helper radius;
- the CT probe area and entry fallbacks: `worldRandom() < .5`.

**3. Fake plant (`fakePlantChoice`).** A two-option choice (`fake-plant` against `plant`, at score 0), drawn from the planter's decision episode at the decision temperature.
- **Bait value:** `−1.6 + threat × (1.6 + 1.2·judgment) + (fakePlant lean)·.9 + (informationReading − .5)·.5 − 3·exp(−slack/6)`.
  - Threat = `exp(−age/1.2) × exp(−max(0, d − 6)/8) × (sight 1, sound .6)` from the planter's strongest lawful report.
  - Slack = `remaining − plant time − 1.4 s hold − progress lost`.
- **The only rule:** no fake when the clock cannot fit the hold and a restarted plant (slack ≤ 0).
- **Removed:** the skill gate (judgment is a weight), the 14 m and 1.8 s cut-offs (continuous decay), and the `remaining > plant + 10` cut-off (priced).
- **Kept:** one fake per round, and the 0.45 s of plant sound before a fake makes sense.

**4a. Comms flash request (`fpsLiveComms.ts`).**
- **The helper.** It is the flash carrier with the best reach: `exp(−max(0, d(contact) − 0.6·FLASH_USEFUL_RANGE)/6) × exp(−max(0, d(entry) − 8)/10)`, not the first one listed within 15 m.
- **The request.** It is a scored choice against staying quiet: `P = σ((1.4·reach·(.6 + .4·strength) − .6)/temperature)`.
- **Kept.** The simulation's physical checks on the throw (22 m, pop spot, exposure) are unchanged.
- **Diverges from the plan.** The plan asked for a helper-side think-scheduled decision. This is a scored draw inside the comms step; the helper's own think was not wired.

**4b. Probe fallbacks (`probeArgmax`).**
- **Area.** With no inference and no tendency, the probe area is the argmax of `assessment strength + .5·forecast signal`.
- **Entry.** It is the one nearest the caller.
- **Ties.** A draw from the decision stream breaks only exact ties.
- **The round-start site (added later the same day).** When a play's site is `any`, the site is no longer a world coin. It is the site the opponents have answered less (`−predictability × counter` from `liveOwnPredictability`, as in P8.3 conditioning), and exact ties go to the decision stream. Test 6 in the same file covers it (6/6 on the rerun).

**Steps not taken:**
- **Step 1 (measurement).** This is a probe; it is left to the reviewers.
- **Step 2 (skill-scaled noise).** An owner question (gap check §10 item 1); nothing was changed.

**Test** (`src/fpsHumanImperfections20261211.test.mjs`, 5/5, one run; TAP in `docs/data/fps-ai-wave5-20261211/inc3/`):
- *Property, 400 episode seeds:* fake rate rises from no report to a stale far report to a fresh close sighting, and a sighting baits more than a sound. A good bait is likely but not certain. A clock that cannot fit the fake gives 0, and a tighter clock gives fewer.
- *Episode:* the same seed and evidence give the same choice on repeated calls.
- *Property, 300 seeds:* better-placed helpers are asked more (4 m > 16 m > 28 m). A helper past the old 15 m line can still be asked, and the closer carrier is chosen over the first listed.
- *Source:* no roll or skill gate in the fake-plant line, no probe coin flips, and no flat-probability comms roll or 15 m radius.
- *Argmax:* evidence decides, and exact ties split across both outcomes.

**Not checked:**
- break tests;
- regression suites (comms tests that count flash-request radio, `fpsLiveTactics` probe tests, plant and fake-plant tests);
- the probe (fake-plant rate, request volume, per-personality entropy);
- scorecards.

## 45. Wave 4 remainder: one combat model; the range curve is deleted (P5) (2026-12-11)

Follows §38. Six consumers still read the hand-tuned `liveWeaponRangeFit` curve. All six now read the calibrated duel forecast (`liveExpectedEngagement` over the believed enemy mix, through `rangeAdvantage`), and the curve is deleted.
- **The fit.** `rangeFit(p, range) = clamp(2·win, 0, 1)`: 1 at parity or better against the enemies the player believes they face.
- **Consumers that read the fit:**
  - the contact-position evaluator;
  - the trade response (`weaponRangeFit` of the trader);
  - the lane-smoke range disadvantage;
  - the duel-cover tradeoff.
- **Consumers that read a continuous short-range weight `clamp(2 − 4·win, 0, 1)`, replacing the thresholds `< .55` and `< .62`:**
  - the opening-lineup drive;
  - the recon-flash boost.
- **Removed.** `liveWeaponRangeFit` is gone from `fpsLiveWeapons.ts`. `fpsFightQualityUtilAndSens20261202.test.mjs` now uses the forecast fit against a rifle. Its curve assertions became direction checks (a rifle holds parity at 44 m, a Glock and an MP9 are out-ranged there, and a Nova drops sharply by 24 m). The contact-evaluator cases keep their meaning: rifle at 16 m fights 1.05 vs reset 0.32; Glock at 46 m resets 1.15 vs fight 0.16 (checked by a scratch call, not by running that suite).

**Calibration finding (for gunplay P38–P45, not changed here).** Against rifles, the engine's own lethality keeps SMG win shares roughly flat with range: the MAC-10 is 0.67 at 6 m and 0.72 at 44 m, and the MP9 is 0.80–0.85 from 3 to 44 m.
- **Why.** Damage falloff is floored at 0.4, and aim error grows for both sides.
- **The Scout.** Its share is about 0.16 at every range, which also looks off.

The old curve had hidden these. Bots now read the engine as it is; if SMGs should lose at range, the engine must make them lose.

**Test** (`src/fpsRangeFitForecast20261211.test.mjs`, 2/2; TAP in `docs/data/fps-ai-wave4-20261211/inc5/`):
- *Source:* no engine file names the old curve; four score sites read `this.rangeFit`; no threshold on the advantage remains.
- *Direction (sim actor with a full-buy economy read):* the fit falls with range for the Nova, MAG-7 and Glock, a rifle out-ranges a Glock at 44 m, and the fit stays within [0, 1].

**Run notes:**
- The first run failed: at round one the believed enemy mix is pistols, so every weapon sat at or above parity. The fixture now sets a full-buy economy read.
- The second run failed on the SMG falloff, which the engine does not have (finding above). SMGs were dropped from that property.
- The third run passed.

**Not checked:**
- break tests;
- the edited `fpsFightQualityUtilAndSens20261202` suite;
- regression suites;
- the probe;
- scorecards;
- cost: the forecast is cached by quantised inputs, but the per-call enemy mix is rebuilt.

## 46. Wave 4 remainder: area, sniper-lane and hold habits as recency-weighted evidence (P8.3) (2026-12-11)

Follows §40. Before this, the remaining top-one readers switched on at a sample count:
- `knownFpsTendency`: 2 rounds;
- `knownFpsSniperTendency`: 2 rounds;
- `knownFpsPattern`: 3 rounds within 25 m.

Their readers gated on `early >= 2`, an information-reading skill > 0.5, or a fixed clock.

**Readers (`fpsOpponentPatterns.ts`).**
- **Shared weighting.** `fpsPatternRecencyWeight` sums `0.8^(age)` over distinct prior rounds in the 6-round window. Each round counts once, so repeated sightings and echoed reports cannot add. Confidence is `min(.8, w/(w+2))`.
- **`knownFpsTendency`.** Returns the heaviest area with `weight`, `earlyWeight` and `confidence`; `samples` and `early` stay as counts.
- **`knownFpsSniperTendency`.** Returns the heaviest lane with `confidence`. Its anchor is the most recently shown spot.
- **`knownFpsPattern`.** Returns the best hold by `confidence × exp(−max(0, d − 15)/10)`, with no count or radius cut-off.
- **Deleted.** `knownFpsElevatedTendency` had no engine reader. Elevated sightings still feed `knownFpsDangerSpots`.

**Consumers (`fpsLiveSimulation.ts`).**
- **Observed hold.** A previously shown hold replaces the watch when `confidence × (.5 + reading) × 2 > .5`, a comparison with the neutral value of the current watch, not a skill gate. The sightline and watch-cone checks stay.
- **Anti-sniper smoke.** Its score is scaled by `(.5 + 1.25·confidence)` and fades `.06/s` after 20 s, replacing `liveElapsed < 28`.
- **CT tendency delay smoke.** Its score is scaled by `(.4 + .9·earlyRead)` and fades after 18 s, replacing `early >= 2` and `liveElapsed < 25`.
- **Early molly and HE choke reads.** These use `earlyRead = clamp(earlyWeight/1.8)` in place of `early >= 2`. The surrounding `liveElapsed` windows and `entries[p.slot % 2]` are untouched (listed for the P4/P9 remainder).
- **Tests.**
  - `fpsLiveBrain.test.mjs`: the tendency test now checks properties (one round is weak but present, repeats add nothing, a second round raises confidence, age lowers it, and the window forgets).
  - `fpsPlayerTendencies.test.mjs`: the `knownFpsElevatedTendency` lines are dropped.

**Not done:** the learned map-knowledge layer (owner, 2026-12-10) remains open.

**Test** (`src/fpsTendencyWeights20261211.test.mjs`, 3/3; TAP in `docs/data/fps-ai-wave4-20261211/inc6/`):
- *Properties:* confidence rises with distinct rounds, falls with age, ignores repeats and is bounded. One round names a sniper lane, and more rounds raise it. A hold 40 m away is still known but weaker, and fewer rounds give less.
- *Source:* no count or radius cut-off in the readers, and no `early >= 2`, skill gate or fixed anti-sniper clock in the consumers.

**Run notes.** Two runs failed on the source scan before it passed:
- the first found the unused elevated reader's cut-off, which was then deleted;
- the second found the CT tendency smoke's `early >= 2`, which was then converted.

**Not checked:**
- break tests;
- the edited `fpsLiveBrain` and `fpsPlayerTendencies` suites;
- regression suites;
- the probe (how often tendency utility fires now that one round is weak evidence instead of none);
- scorecards.

## 47. Wave 2 remainder: generated-list picks by value, not roster slot (P3 step 5) (2026-12-11)

Follows §28 and §37. After the go-here lists were generated from the map, nine sites still picked from them by roster slot:
- `entries[p.slot % 2]` (three utility gates);
- `entries[p.slot % n]` (the exhausted-probe advance);
- `pool[(round + slot) % n]` (the deep anchor hold);
- the `(round·3 + slot)` rotation of CT holds;
- the fallback watch over `postPlant` / `holds` / `entries`;
- the post-plant mate watch.

**`rankGeneratedSpots(p, spots)`** orders a list by what the player values:
- `−distance/12`;
- `+0.6·certainty·exp(−d/8)` for each fresh lawful belief near a spot;
- `−0.8·exp(−d/5)` for each teammate's seen position or told destination (`toldMates`, so P14's delays apply);
- a stable `±0.25` draw per player, round and spot (`fpsEpisodeUniform`), which separates near-equal spots so teammates spread without an index.

All nine sites read its first entry. The CT hold list reads the whole order, and the existing keep-current and blackboard-claim logic runs over it unchanged.

**Left as is:**
- slot uses that are not destination picks: tick staggering for corner cuts, strafe phase, and the `staticRoles` ablation;

**The post-plant perch gate.** The rotation gate `(round + slot) % 4 === 1` (or improvising within 11 m) is replaced by `perchBeatsGround`. The perch is taken when its value beats the ground assignment's.
- Each value is `−danger where the body stands + 0.8·range advantage to the watch − walk/30`.
- The perch adds `+0.3` for a perch already held, `+0.2` for an improvising player, and a `±0.15` draw per player, round and perch.

**Test** (`src/fpsGeneratedSpotRanking20261211.test.mjs`, 5/5; the perch test was added after the first 4/4 run, then the file was run once more; TAP in `docs/data/fps-ai-wave2-20261211/p3-step5/`):
- *Invariant:* a permutation, stable within a round.
- *Property:* equidistant spots vary across 24 rounds; nearer spots rank first in every round; a teammate standing at a spot makes it less chosen (40 rounds); five teammates on one list average more than 1.5 distinct first picks over 20 rounds.
- *Source:* none of the slot-indexed picks remain.
- *Perch:* the rotation gate is gone, and over 60 rounds a held perch is kept at least as often and an improvising player leans to the perch.

**Not checked:**
- break tests;
- regression suites (the CT hold rotation and post-plant watch tests may pin slot order);
- the probe (hold spread, clustering);
- scorecards;
- per-think cost (beliefs × spots and mates × spots per call).

## 48. Wave 2 remainder: more danger callers read lawful threat pockets (P4) (2026-12-11)

Follows §26, which moved the CT hold selectors to `livePositionDangerWeighted`. Four live callers still measured danger from a single origin: the enemy spawn, or the bomb after the plant. They now read the team's tactical-belief pockets through `liveThreatWeights`.
- **Hold micro-shift.** A defender's shift must not be more exposed than the anchor, via a new `threatDanger(p, point)`.
- **Utility selector.** Position exposure feeds the selector's caution.
- **Moving pre-aim.** `dangerHere` reads the weighted danger. The block already holds the belief; under `staticRoles` the pockets are empty and the weights are uniform.
- **Hold crouch.** Standing against crouched danger now uses the weighted value.
- **Removed.** The now-unused `threatOrigin` locals in the last two are deleted.

**Perches (added after the first run).** `livePositionDangerWeighted` and its sector cache take an optional `standY`, which is now part of the sector cache key, following the cache-key rule. `threatDanger` passes it through, and `selectPerchForHold` (watch danger, validity and score) and `perchBeatsGround` now read the weighted danger at the perch's stand height.

**Still on a fixed origin:**
- the escape-route scoring (`livePositionDanger(this.map, n, danger, true)`, whose origin is the bomb);
- `fpsLivePlanning` and `fpsSmokePlanner`. These are static planners with no belief.

**Test** (`src/fpsWeightedDangerCallers20261211.test.mjs`, 3/3 after the perch test was added; TAP in `docs/data/fps-ai-wave2-20261211/p4-callers/`):
- *Source:* none of the four sites reads a spawn origin, and the helper exists.
- *Property:* with one pocket at each of 8 bearings around site A, `threatDanger` varies with the pocket's bearing and stays finite and non-negative.
- *Perch:* no spawn-origin danger for perches or the watch point, stand height is in the sector cache key, and a perch value is finite and repeatable.

**Run notes:**
- The first run failed on a wrong upper bound of 1 in the test; the weighted danger sums sector values and reached 1.65. The bound was dropped.
- After the perch change, the helper-signature regex was updated, and the file passed 3/3.

**Not checked:**
- break tests;
- regression suites (hold-crouch and micro-shift tests);
- the probe (crouch use, shift rates);
- scorecards;
- cost (a cached belief per team, and a sector pass per call).

## 49. Wave 3 remainder: execute utility timed to the entry's forecast arrival (P14 step 4) (2026-12-11)

Follows §31, where `forecastTeammate` fed the entry wait. The execute support block in `fpsLiveSimulation.ts` used distance bands on the entry's position:
- the molly and the lane HE needed `distance(entry, nearChoke) < 18`;
- the pop flash needed `entryPushingChoke`.

These bands are replaced by a timing score against the entry's forecast arrival at the choke. The forecast is `forecastTeammate(p, entry, nearChoke).eta`: route time plus visible hold-ups such as reload, draw, blind, channel and a committed duel.
- **New helper.** `liveArrivalFit(eta, lead, after, soft)` in `fpsLiveSimHelpers.ts` returns 1 when the arrival falls in the window from `lead` to `lead + after`. Outside the window it decays exponentially at the rate `soft`.
- **Lead.** The grenade's draw time plus 1.5 s of flight.
- **Windows:**
  - molly: 5 s after it lands, soft 1.5;
  - HE: 2.5 s, soft 1.2;
  - flash: 0.6 s, soft 1.2. Fresh lawful site contact still counts as fully timed.
- **Score term.** Each term is `fit * 0.9 - 0.45` and is added to the candidate's score. A badly timed throw loses value continuously; nothing is gated off.

**Test** (`src/fpsEntryUtilityTiming20261211.test.mjs`, 3/3; TAP in `docs/data/fps-ai-wave3-20261211/p14-step4/`):
- *Strict unit tests of `liveArrivalFit`:* it is 1 inside the window, smaller on both sides, monotone with distance from the window, and a softer window forgives more.
- *Forecast property:* a farther choke gives a later arrival, and a visible reload delays it.
- *Source scan:* both distance bands are gone, the forecast feeds the block, and all three timing terms reach the scores.

**Not checked:**
- break tests;
- regression suites (execute and utility tests);
- probes of utility timing relative to entry contact;
- scorecards and the T win band.

**Other open timing consumers:** trader catch-up and retake synchronisation.

## 50. Wave 3 remainder: trader catch-up and retake wait read arrival forecasts (P14) (2026-12-11)

These are the two remaining P14 timing consumers named in §49.
- **Trader catch-up** (`shouldCreep`).
  - *Before:* a boolean, true when the entry was 5–26 m away and running, fighting or recently shooting.
  - *Now:* `traderCatchUp(p)` is the trader's run time behind the entry along the route, beyond a one-second refrag window, saturating after 1.5 s more. It is scaled by `teammateActivity(entry)`. Its `.55` weight on the movement urgency is unchanged.
  - *Behaviour change:* the 26 m upper bound is gone, so a trader far behind an active entry now hurries.
- **Retake wait.**
  - *Before:* teammates' catch-up times were bare path time to the bomb.
  - *Now:* they come from `forecastTeammate(p, a, bomb).eta`, which includes visible hold-ups such as a reload, a blind, a utility preparation or a committed duel. The defuser's own time is still their own route.
- **Unchanged.** `pairedNearEntry` (< 14 m) in the knife-versus-gun readiness still uses distance. It is a readiness input, not a timing consumer, and was left alone.

**Test** (`src/fpsTraderRetakeForecast20261211.test.mjs`, 3/3; TAP in `docs/data/fps-ai-wave3-20261211/p14-timing/`):
- *Catch-up:* zero without a partner, bounded in [0, 1], zero beside the entry, and larger for a trader farther back along the spawn line.
- *Activity:* an idle entry asks for less catch-up than a moving one.
- *Source scan:* the band is gone, and the retake wait reads forecasts.

**Not checked:**
- break tests;
- regression suites (retake staging, trade and movement-urgency tests);
- probes (trade rate, retake arrival spread);
- scorecards, the T win band and the post-plant bands.

## 51. Wave 2 remainder: save spots weigh every lawful threat (P4) (2026-12-11)

This follows §48, which listed the escape-route scoring as still using a fixed origin.

**The change.** `chooseSaveSpot` scored exposure at the shortlist (`posDanger`) and at the final tucked point with `livePositionDanger(map, n, danger, true)`. The only origin was the bomb or site being avoided. Both scores now read `livePositionDangerWeighted` with `liveThreatWeights` over three sets of threats:
- the danger point, at likelihood 1;
- the team's belief pockets, at their likelihood;
- fresh enemy reads (certainty ≥ .3, age < 8 s), at their certainty.

The weights, the crouch flag and the score coefficients are unchanged. The simulation no longer calls `livePositionDanger`, so its import was removed.

**Still on a fixed origin.** `fpsLivePlanning` (route caution, enemy origin) and `fpsSmokePlanner` (`enemyHome`). Both are static planners with no team belief.

**Test** (`src/fpsSaveSpotWeightedDanger20261211.test.mjs`, 3/3; TAP in `docs/data/fps-ai-wave2-20261211/p4-savespot/`):
- *Invariant:* the spot lies outside the danger radius and is the same for the same evidence.
- *Direction:* a fresh enemy read 3 m from the chosen spot moves the saver farther from it.
- *Source scan:* the simulation has no single-origin danger call.

**Not checked:**
- break tests;
- regression suites (save-spot and man-down tests);
- probes (save survival);
- scorecards and the CT save band;
- cost, which is one weighted-danger pass per shortlisted node.

The direction test cannot tell the danger change apart from the existing `threatAt` term, which also pushes away from reads.

## 52. Owner decisions of 2026-12-11 (Q1–Q7) and their implementation (Q1–Q4)

The owner answered the seven questions in [the open-items record §1](fps-ai-open-items-20261211.md#1-owner-questions-answer-before-the-work-they-block). Q1–Q4 are implemented below; Q5–Q7 are recorded and need no code now.

| # | Decision | Result |
|---|---|---|
| Q1 | P15 step 2: scale estimation noise in the episode draw by decision-making | Done (§52.1) |
| Q2 | P16 step 2: setback relief comes from decision quality, not the round outcome | Done (§52.2), which also completes P7 step 5 |
| Q3 | P16 step 4: a process term in local playbook learning | Done (§52.3) |
| Q4 | P6: retire the inert fake fields with a schema version bump. The owner chose to include `fakeSmokeAbove`, which was also inert. | Done (§52.4) |
| Q5 | P5 step 4: defer penetrable cover to the gunplay stage (P38–P45) | Deferred |
| Q6 | T-spawn circling is no longer seen and is treated as fixed | Closed |
| Q7 | P12: measure duty churn (`diagnose-role-duties.mjs`) before adding any lost-duty term | Open, measure first |

**Not checked for any of the four:**
- break tests;
- regression suites;
- probes;
- scorecards and the owner's balance bands;
- timing.

### 52.1 Q1: skill-scaled decision temperature

**The change.**
- New `fpsDecisionTemperature(decisionMaking)` in `fpsIdentity.ts`: `0.42 × (1 + 0.6 × (0.5 − dm))`, clamped. It gives exactly 0.42 at average skill and 0.294–0.546 across the range.
- Scaling the Gumbel noise by `s` is the same as drawing at temperature `T·s`.
- Both live 0.42 draws use it: the tactical-action episode in `decide()` and the fake-plant choice.
- `FPS_IDENTITY_BALANCE.temperature` is unchanged.
- **Untouched:** the approach chooser, which has its own deliberation- and judgment-based temperature, and the recorded 2D engine's `evaluatePlayerAction`, which keeps the flat probabilities.

**Test** (`src/fpsSkillScaledDecisionNoise20261211.test.mjs`, 3/3; TAP in `docs/data/fps-ai-owner-20261211/q1/`):
- *Strict:* 0.42 at 0.5, strictly decreasing with skill, bounded and clamped.
- *Distribution:* over 2,000 episode seeds per skill level, the best-option rate rises from weak to average to sharp, and stays between 0.1 and 0.95.
- *Source scan:* no draw uses the flat temperature, and both use the skill-scaled one.

### 52.2 Q2: setback relief is process-only

**The change.**
- The round-end block that relieved winners (0.15, plus 0.12 for a set piece and 0.13 for a clutch) and added 0.12 to every loser is deleted.
- The review's relief now reads `decisionQuality`, through `processDelta = clamp((dq − 62)/100, −0.3, 0.4)` times 0.12, instead of `rewardDelta`, which mixes in the outcome.
- The public score still reaches the mind through confidence and `scorePressure`.
- `setback` now has exactly two writers: a perceived death (0.3 for the victim, 0.08 for each teammate) and the process review.

**Correction.** The explanation given to the owner said losing added no penalty beyond the score. That was wrong: the same block added 0.12 to the losers. Both halves were removed, which keeps the owner's choice symmetric. AGENTS.md gains a rule for it.

**Risk, unmeasured.** Deaths add roughly 0.4 setback per player per round (0.3 for one's own death, 0.08 per teammate's), and relief is now at most 0.048 per round. Setback may sit near its cap of 1 for most of a match. It probably did before as well, since the old ±0.13 outcome term was smaller than the death term. A probe of setback over rounds should decide whether it needs an outcome-free recovery (owner decision).

**Test** (`src/fpsProcessOnlySetbackRelief20261211.test.mjs`, 3/3; TAP in `q2/`), a source scan:
- exactly two writers;
- no writer reads the outcome;
- the relief reads `decisionQuality`.

### 52.3 Q3: process term in local playbook learning

**The change.**
- `FpsPlayRecord.process?: {trials, sum}` is optional. `FpsPlaybookRound.processQuality?` (0..1) is recorded into it without touching `trials` or `wins`.
- `fpsPlayProcessFactor(record, weight)` returns `1 + weight·(mean − 0.5)·t/(t+4)`.
- `chooseFpsPlay` gains a `processWeight` argument, default 0. The simulation passes `FPS_PLAYBOOK_PROCESS_WEIGHT = 0.6` only for books in `learn` mode; frozen and official books pass 0 and never write the record.
- The simulation's process quality is execution fidelity times the team's mean `decisionQuality`/100.
- Both loaders validate the record, requiring `0 ≤ sum ≤ trials`: the TypeScript loader and the PHP `FpsPlaybookValidator`.
- **Untouched:** the round worker (`infrastructure/automatic-learning/model.mjs`) does not pass `processQuality`, so lineages it learns carry no process record.
- **Finding, unchanged:** `playExecutionBonuses` (fpsLivePlaybookExecution) still adds 0.1 for a won, faithful play, so some outcome remains in that prior.

**Test** (`src/fpsPlaybookProcessTerm20261211.test.mjs`, 5/5; rerun after Q4; TAP in `q3/`):
- *Strict:* the record never changes trials or wins.
- *Serialisation:* books with and without the record load, and an inconsistent record is rejected.
- *Factor:* neutral without a record or weight, with confidence growing in rounds.
- *Direction:* with equal outcomes, a learning book calls the well-run play more often, and weight 0 gives choices identical to a book without the record.
- *Source scan:* only `learn` books pass a weight.

### 52.4 Q4: playbook version 2 retires the inert fake fields

**The change.**
- `fakeOpenBelow`, `fakeSmokeAbove` and `fakeWindow` are removed from `LiveAttackPlay`, the seed plays, the mutation ranges and the variant labels. `FpsTeamPlaybook.version` is now 2.
- **Loading.** A version-1 book still loads: its retired fields must be present and in range, as before, and are then dropped. A version-2 book must not carry them. Variant specs in round ledgers are accepted either way, so old ledgers replay.
- **Variant ids.** New variant ids hash the spec without the retired fields; old ids are kept.
- **PHP.** `FpsPlaybookValidator` accepts version 1 (fields required) and version 2 (fields refused), plus the optional process record.
- **Fixture.** The API's learned version-1 fixture is unchanged and still valid.

**Tests:**
- `src/fpsPlaybookV2RetiredFakeFields20261211.test.mjs`, 4/4 (TAP in `q4/`):
  - new books are version 2 and reload byte-for-byte;
  - version 1 migrates, and missing, out-of-range or stale fields reject;
  - the shared API fixture loads with its stats;
  - old ledger variants replay, and 400 rounds of innovation never produce a retired field.
- `FpsPlaybookValidatorTest` in the API container, 4/4: the new version-2 case plus the 3 existing cases (`q4/FpsPlaybookValidatorTest.txt`).

**Deployment note.** The running match-worker image predates this change, and its loader rejects version-2 books. An official match given one would fall back to the approved lineage book. Rebuild the worker image (`Dockerfile.identities`) before version-2 books reach it.

**Existing tests not rerun:** `fpsLivePlaybook.test.mjs` (its range check skips absent fields) and `fpsFreeMovementPlaybookComms20261130.test.mjs` (asserts the loader accepts a created book; the title still says version 1).

### 52.5 Q7: what happens to a dead T's job (measurement, no code)

The owner chose to measure before adding a lost-duty term. The measurement script is `docs/data/fps-ai-owner-20261211/q7/lost-duty.mjs`; it is read-only.
- **Sample:** four seeds (11, 22, 33, 44) of 20,000 steps on Fontessa, all cards rated 70, giving 26 rounds.
- **Counted:** pre-plant T deaths with at least one T teammate alive.
- **Data:** per seed in `seed-*.json` and merged in `merged.json`.

| Job lost | Deaths | Taken over ≤ 2 s | ≤ 5 s | Never | Caller's order changed ≤ 5 s |
|---|---|---|---|---|---|
| entry | 25 | 19 | 20 | 5 | 0 |
| trade | 23 | 20 | 21 | 0 | 1 |
| lurker | 15 | 3 | 3 | 12 | 7 |
| support | 13 | 6 | 6 | 7 | 5 |
| sniper | 5 | 0 | 0 | 5 | 3 |

Job churn is 0.31–0.69 changes per T player-minute across seeds.

**Reading.**
- **Churn is low.** About one job change per player every two minutes, so there is no churn problem to fix (P12 step 1).
- **Core jobs refill at once.** The entry and the trader are replaced within about a second (median 0–1.2 s), and the call usually continues. That is the expected execute behaviour.
- **Optional jobs are not refilled.** That goes for the lurker (12 of 15), support (7 of 13) and sniper (5 of 5). A sniper needs the AWP, which is equipment and not a job choice. Not sending a second lurker after the first dies is ordinary CS play.
- **Possible gap.** In 8 of the 15 lurker deaths, nobody took the job and the caller kept the same order for at least 5 s. The death is lawful evidence of a defender on the flank, and P2's evidence wake already makes the caller reassess. Whether the unchanged order was a missed reaction or a correct "keep the plan" cannot be told from these counts.

**Decision basis.** The data shows no deficit that a dedicated lost-duty term would fix. No term is added. If more evidence is wanted, the next measurement is the lurker-death rounds: the order's value before and after, from the probe, over more seeds.

**Limits:**
- 26 rounds;
- one map;
- uniform card ratings;
- T won 57–71% per seed, which is out of the owner's 42–56% band and the known open balance issue (§17), not a new finding;
- the order-change check compares mode, site and opportunity id only.

## 53. P9 increment: the execute's molotovs and HEs are one scored package (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed. CHECK P9's value is PackageValue = coverage + timing + team benefit − inventory − redundancy − friendly interference − execution risk.

**New module `fpsUtilityPackage.ts`** (pure, imports only a type). `nextPackageItem` returns the best next grenade of either kind, or nothing once no grenade adds value. Its value is:

- **Own value.**
  - **Burn:** `0.45 + 0.5 if planned + the caller's pocket confidence near it`, the same as §34.
  - **HE:** `1.3 × cue strength + 0.3 × pocket + 0.15 if planned`. Cue strength is a continuous function of a lawful belief's certainty, age (e^−age/1.8), distance (e^−d/4) and precision. Beliefs heard only from grenades are not cues.
  - Both decay with the execute's age (e^−age/6).
- **Less redundancy** with this package, live fires and the team's grenades in the air: 1 × e^−d/6 for the same kind, 0.35 for the other kind, since a burn and an HE complement each other.
- **Less friendly interference:** fire within the fire radius of a generated own entry costs up to 0.9; an HE costs up to 0.15.
- **Less execution risk:** 0.35 × (throw distance / reach)², using the nearest thrower who carries the kind.
- **Less the keep value:** §34's for burns, and `(0.2 + 0.3 × clock) × (1 + 0.5/carriers)` for HEs.

Physics stays hard: reach (26 m for a molotov, 21 m for an HE), one throw per thrower per pass, and no fire into a smoke (smoke puts it out).

**Deleted from `updateExecute`:**
- the separate burn loop;
- the HE's `burnCount < 2` condition;
- the HE evidence threshold `age < 2.4 && certainty ≥ 0.5 && radius < 4.5 && within 5.5 m`;
- the `!burning` exclusions, now a redundancy cost;
- the odd `burnThrown && burnCount > 0` break.

The trader is still excluded as a thrower, now for HEs too. The HE that clears a smoke blocking the entry is unchanged.

**Test** (`src/fpsUtilityPackageMixed20261211.test.mjs`, 5/5, one run; TAP in `docs/data/fps-ai-wave3-20261211/p9-package/`):
1. A fresher, more certain cue raises the HE value, and 200 fixtures with a cue choose more HEs than without.
2. Each pick adds no more than the one before it, and package sizes vary.
3. Fire costs more the closer it lands to the team's own entry, and an HE costs less than fire.
4. Physics holds over 300 fixtures: reach, carrier, one throw per thrower, no fire into smoke.
5. Source: the execute calls `nextPackageItem`, and no `burnCount` or HE threshold remains.

The earlier §34 test's source regex still covers the same block.

**Not checked:**
- break tests;
- regression suites (`fpsUtilityPackage20261211`, `fpsUtilityBrain`, `fpsUtilityUnderstanding20261206` and others);
- the probe;
- execute HE and molotov rates, team-damage rate, plant rate and balance.

The HE now needs no fixed threshold, so its use rate may change; the reviewers should measure it.

**Second step: the call plan uses the same package.** `buildCallUtilityPlan`'s "burn the first uncovered hold, HE the first threat or hold" recipe is replaced by `planUtilityPackage`, which calls `choosePackage` with throwers placed at the entry they will throw from. It covers both the execute and the T lane-control plans; lane control still plans burns only.
- **Occupancy prior** (`packageRankOccupancy`, e^−rank/2): the map's own hold ranking (geometry, lawful) gives each hold a prior that a defender is there. It adds 0.5 × prior to a burn's value and 0.2 × prior to an HE's.
- **Ranking among open holds:** the prior ranks the holds left open by planned or live smokes, because a defender who would hold a smoked spot must move. The first version ranked all holds, and since execute smokes cover the top ones, no burn was ever planned in the test fixtures.
- **Planned HEs:** an HE is now planned only with lawful cues or a strong pocket. Before, one was always planned if carried, but the execute threw it only on a fresh cue.

The test now has 8 cases (8/8, one run). It adds:
6. The occupancy prior falls with rank, and a likelier hold is worth more fire.
7. Over 3 seeds × 2 sites × execute/probe, burns are planned, never more than the molotovs carried, and never inside a planned smoke.
8. Source: the plan calls `planUtilityPackage`, and no first-uncovered-hold recipe remains.

The §34 test `fpsUtilityPackage20261211` was not rerun. Its test 2 expects burns in full-inventory plans.

**Third step: flashes, reactive utility and timing.**
- **Flashes are sized by value** (`nextPackageFlash`).
  - **Before:** `maxFlashes` (2 for a prepared execute, 1 otherwise) and `maxForEvidence` (1 without site evidence).
  - **Now** each flash is thrown while `(0.5 + 0.3 × site evidence) × rank prior + cue strength` exceeds its other terms:
    - redundancy with flashes up, popping or being prepared;
    - 0.35 × the package's molotovs and HEs nearby, so flash + HE complement each other;
    - throw risk: 0.35 × (distance / 29 m)²;
    - the keep value: `(0.12 + 0.2 × clock) × (1 + 0.5/carriers)`;
    - for each flash after the first, the swing's wait. The opportunity's `flashDelayCost` (0 when prepared, 0.3 otherwise) replaces `maxFlashes`.
  - Calibrated so a fast or no-evidence execute still throws its first flash. Over 300 fixtures a prepared execute with evidence throws more.
  - The 2.5 s flash window, the 29 m reach and the entry-sightline filter for threats without site evidence are kept.
  - Busy carriers are handled as before. One who will be ready before the window closes is waited for. One who cannot throw now is skipped in favour of the next-best flash in the same pass.
- **Reactive (step 5).** The package counts molotovs and HEs that teammates are preparing as covering their targets, as the information and post-plant choices already do (`reserved`). Flashes count teammates' prepared flashes the same way.
- **Timing (step 4).** Each molotov or HE is scaled by `0.55 + 0.45 × fit`, where:
  - fit = `liveArrivalFit` of the entry's forecast arrival at the target, using §49's leads and windows (molly 5 s, soft 1.5; HE 2.5 s, soft 1.2);
  - the arrival is `forecastTeammate`'s ETA plus the swing's wait: the remaining 0.55 s release delay, plus an estimated 1.2 s while flashes are still to come.
  
  Call plans, made before anyone moves, are not timed. Execute flashes get no timing term, because the swing already waits for the flash phase.

**Fixture move (W3-5, one file).** `fpsLiveExecuteOpportunity.test.mjs` had 4 tests failing on the staged source. The cause was §37, not this increment: the fixture stood the players on the map's old authored B entry, which the bots no longer treat as an entry, so the execute never committed and stayed in `regroup`. The fixture now stands on `generatedTacticalProfile(map)[site].entries[0]`, and its `maxFlashes` assertions read `flashDelayCost > 0`. It passes 16/16 (one run, TAP `executeOpportunity.tap`). The other fixture files that read authored points are still W3-5.

**Test** `fpsUtilityPackageMixed20261211`: 13/13 (one run). It adds:
9. Flashes are sized by value: evidence and a prepared execute bring more, and a flash already up brings fewer.
10. Every flash is within reach of a carrier.
11. Source: no flash count cap remains, and the package reads teammates' prepared grenades.
12. Bad timing lowers HE and molotov use but never gates it off.
13. Source: the execute package is timed from the entry's forecast.

**P9 state.** Steps 2–5 are implemented. Left for the reviewers:
- utility outcome grades and team-flash rate across seeds (CHECK's P9 verification);
- the execute flash, HE and molotov counts per round against the pre-P9 source;
- plant rate and balance.

## 54. P8.2 remainder: a changed post-plant call ends held choices; rotation staging by value (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed.

**What changed (`fpsLiveSimulation.ts`):**
- **Structure switches end commitments.**
  - **Before:** when the caller's post-plant call changed (retake ↔ save, or a new retake id, which rebuilds `retakePlan`), every defender kept its held `tacticalChoice` and no end was recorded.
  - **Now** each member not in a committed duel ends it through `endTacticalChoice(ally, 'order')` and thinks at once. This matches the abandoned-execute path (AGENTS: end a held choice through `endTacticalChoice()`).
  - A repeated, unchanged call ends nothing.
- **Rotation staging by value.** A rotate or reinforce responder's staging spot was `retakeStaging[responders.indexOf(p.id) % n]`, a roster-index rotation. It is now `rankGeneratedSpots(p, retakeStaging)[0]`, as in P3 step 5: distance, lawful beliefs, and teammates' told goals.

**Re-grepped "authored retake readers"** (§35's list, whose line numbers had moved). Every one reads `this.tactics`, which has been the generated profile since §37. The engine still reads the map definition directly in only two places:
- **smoke grading's watcher and exposure points**, kept because CHECK makes grading authoritative;
- **the underpass movement region**, which is geometry and sends no bot anywhere.

**Per-route utility readiness: no code.** Each member already stages at their own route's point (§35), and the utility phase releases only when nobody is still preparing (`!prepping`). So a route whose utility is not ready holds the hit, up to the phase's 2.2 s cap.

**Delayed supporter: not built.** No measurement shows retakes lose from the lack of one. Measure the bands first.

**Test** (`src/fpsRetakeCommitmentEnds20261211.test.mjs`, 3/3, one run; TAP in `docs/data/fps-ai-wave3-20261211/p82-commitment/`):
1. Over 3 seeds × 2 sites, a changed post-plant call ends every held choice with reason `order`.
2. The same call repeated leaves held choices alone.
3. Source: no responder-index staging, and the planted branch ends choices through `endTacticalChoice`.

**Not checked:**
- break tests;
- regression suites (the dead-IGL retake tests, `fpsLiveTactics` post-plant fixtures, `fpsRetakeStructure20261211`);
- the retake trace;
- the owner's post-plant bands (T win 50–60%, CT post-plant saves 5–10%), last measured at 85% (fork b).

**P8.2 state.** The code items are done. What remains is the bands, a measurement that belongs to the reviewers.

## 55. P3 steps 2–3: territory tasks priced in the selector; the fall-back switch is gone (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed.

**What changed:**
- **The task carries its value** (`LiveTerritoryAssignment.value`, `fpsLiveTerritory.ts`).
  - Composer tasks carry their zone's score. Pair lead, pair trade and the primary info-creep carry the primary zone's score; the secondary creep carries the secondary zone's.
  - Expansion tasks (`evaluateEmptySpaceExpansion`) carry their check or wrap value.
- **The selector prices it** (`chooseDefensePosition`).
  - **Before:** `scores.check + 1.15 + timing`.
  - **Now:** `scores.check + 0.6 + 0.5 × clamp(value, 0, 2) − 1.5 × max(0, contactRisk − pushDrive) + timing`.
  - Zone tasks (scores 0.85–1.6) get 1.03–1.4, and opportunistic expansions (about 0.1–0.8) get 0.65–1.0. A task without a value gets 1.15, as before.
- **The hard switch is deleted.**
  - **Before:** `if (contactRisk > pushDrive)` deleted the task and sent the player to `task.fallback`.
  - **Now** the same two quantities, unchanged, feed the task's value as `territoryRisk` (a new `chooseDefensePosition` argument). Where risk exceeds drive, the site holds outscore the task. Nothing is switched off.
- **Removed unused code.** With the switch gone, `fallback` was read nowhere, so it is deleted from `LiveTerritoryAssignment`, from `LiveControlZone` and from the zone builder. The three test fixtures that copied it are trimmed: `fpsLiveAutonomy`, `fpsLiveTacticalMind20261202` and `fpsSidePriorities20261201` (none asserted on it; they were not rerun).

**Test** (`src/fpsTerritoryTaskValue20261211.test.mjs`, 3/3, one run; TAP in `docs/data/fps-ai-wave2-20261211/p3-territory/`). It calls the real selector over 4 seeds × 5 CTs:
1. A contact-risk excess of 1.2 makes the territory task less likely than none, and it is still chosen somewhere.
2. A task valued 1.8 is chosen at least as often as one valued 0.2.
3. Source: no `+1.15`, no `contactRisk>pushDrive`, and no fallback field.

**Second step: no forced trade offset** (gap check step 3, second half).
- **Before:** a `pair_trade` CT was placed 2.8 m behind the partner (`(pdx/pd)*2.8`).
- **Now** the free-flow block offers up to four nav-graph spots on the partner's floor in trading range (about 4–11 m, sorted toward 7.5 m) as `assigned:territory:trade:i` candidates with the task's value.
- The selector ranks them with the partner as `tradeFor`, which CTs never had. The existing `scoreLiveTeamCoverage` trade ring (5.5–11.5 m, paired mate weighted 1.0) picks the spot. The trader can still prefer a site hold.
- The shortlist budget grows by the number of offered spots (AGENTS: grow the shortlist with the pool).
- The two `assigned:territory` equality checks, the task release and committed travel, now match by prefix.

The test grows to 5/5 (one run):
4. Given an equal task value, the trader picks spots in the partner's trade ring over a decoy 24 m or more away.
5. Source: no fixed offset, the trade spots exist, and `tradeFor` comes from the pair.

**Not done (P3):**
- **The pair decision itself.** The composer's `wantsPairPush` still compares team scores against 1.0 and 1.04 before assigning a lead and a trader. Whether each member takes the job is now the selector's choice.
- **Marginal team coverage** (gap check step 4), which P13 must read and not duplicate.

**Not checked:**
- break tests;
- regression suites (`fpsScoredSiteGuards20261211`, `fpsLiveAutonomy`, `fpsLiveTacticalMind20261202`, `fpsSidePriorities20261201`, `fpsAdaptationAndChoice20261203` and others);
- CT lock and rotation probes;
- T win band.

**Balance risk.** Pushers who meet contact now fall back through the selector, not at once. The 79% lesson applies, so the reviewers should measure it.

## 56. P3 step 4: marginal team coverage in the CT selector (2026-12-11)

Owner workflow, latest: minimal check. Staged, not committed. Plan: [Wave 2 gap check](fps-ai-wave2-gapcheck-20261210.md), step 4.

**What changed:**
- **Two pure helpers** (`fpsLiveTacticalMind.ts`):
  - `liveWatchShare(spot, facing, c, sightline)` is how much of approach `c` a body watches: a clear line, weighted `0.5 + 0.5·cos` by facing. This is the form P13 uses.
  - `liveMarginalCoverage` is the weighted share of the approaches a spot would watch beyond what teammates already watch, from 0 to 1.
- **A new ranker term.** `rankLiveTacticalPlays` takes an optional `teamCoverage(play)` and adds `0.45 × coverage` in the first-pass score, for plays held in place only. Team-assigned plays are not second-guessed. The pairwise crowding, redundancy, crossfire and trade terms are unchanged, as the gap check says.
- **What the CT selector supplies** (`chooseDefensePosition`):
  - **Approaches:** the home site's generated corridors plus the site centre (the plant area).
  - **Weight per approach:** `0.25 + 0.75 × min(1, forecast pressure)`, so quiet approaches still count.
  - **Teammates' watch:** each teammate watches from their communicated goal (`knownGoal`), or their seen position, with their seen facing. These are lawful inputs.
  - Computed once per decision.
- **No double count with P13.** P13's `responsibilityLoss` prices the lane a player *leaves* and is still not read by the selector. This term prices the lane a held play *adds*.

**Test** (`src/fpsMarginalTeamCoverage20261211.test.mjs`, 4/4, one run; TAP in `docs/data/fps-ai-wave2-20261211/p3-coverage/`):
1. Over 500 fixtures, a teammate's watch never raises a spot's coverage, stays within 0–1, and lowers it where the spot watched the same approach.
2. Facing an approach beats facing sideways, which beats facing away, and a blocked line watches nothing.
3. Over 3 seeds × 5 CTs, the real selector still returns a play for every defender.
4. Source: the selector supplies the term, the ranker weighs held plays only, and the selector does not read `responsibilityLoss`.

**Not checked:**
- break tests;
- regression suites (`fpsLiveTacticalMind20261202`, `fpsRotationHoldVisionCamera20261205`, `fpsAdaptationAndChoice20261203`, `fpsScoredSiteGuards20261211` and others);
- the CT lock and hold-coverage probes;
- T win band;
- step cost.

**Step-cost risk.** Each CT position decision now runs roughly (approaches × teammates) + (approaches × plays) extra sightline queries, about 100–150. It needs a quiet-machine timing run.

**P3 state.** Steps 2–5 are implemented (§28, §47, §54–§56). Left:
- the composer's `wantsPairPush` score thresholds (1.0 and 1.04);
- deleting the dead territory `goal`/`intent` writes after a `git grep` and probe confirm nothing reads them (gap check step 5);
- the reviewers' measurements.

## 57. W3-5: authored go-here points leave the maps; grading and drills read the generated profile (2026-12-11)

**Owner decision (2026-12-11): Option A.** Smoke grading and utility-brain training read the generated profile. The committed `fps-utility-brain.json` is kept as it is: no retrain. The authored point lists are deleted from both maps, and their values move to a test fixture.

**What changed.**
- **Map type.** `definition.tactical` is now `LiveMapLabels` (`fpsLiveMapTypes.ts`). It holds only labels and physical facts that send no bot anywhere:
  - `chokes`, `callouts`, `intelClassify`, `spawnDirection`, `surfaceRegions`;
  - a new `underpassRegion`.

  `LiveTacticalProfile`, the shape the generated profile returns, is unchanged.
- **Both maps lose their go-here lists.** Fontessa (`fpsLiveMap.ts`) and Spillway (`fpsSpillwayMap.ts`) no longer carry:
  - the per-site lists (`staging`, `rally`, `entries`, `flash`, `holds`, `postPlant`, `retakeEntrances`, `postPlantCheeky`, `retakeExtras`, `retakeStaging`, `plantChoices`);
  - `mid`, `assaultExtras`, `anchorPoints` and `lurkPoints`.

  The exports `LIVE_TACTICAL`, `LIVE_MID` and `LIVE_MARKET_PASSAGE` are deleted. A `git grep` found no source reader left; only tests used them.
- **Smoke grading** (`fpsLiveSimulation.ts`, the sightline-cut evaluation) reads `this.tactics[site]` and `this.tactics.mid`. These are the generated holds, entries and staging. The grading formula is unchanged.
- **Utility-brain drills.** `fpsUtilityPracticeTargets` builds its flash, fire and HE drills from `generatedTacticalProfile(runtime)`. Smoke drills already came from the smoke planner. `scripts/train-utility-brain.mjs` therefore practises the points bots play from. It was not run, so the committed brain is unchanged.
- **Underpass label.** The creep score's `inUnderpass` used to be a `map.id === "fontessa"` branch with a fixed box, and the authored underpass points ±3 m on other maps. Each map now states the region as an area label (`underpassRegion`), with the same bounds as before:
  - Fontessa: x −9..1, z −13..−7;
  - Spillway: x −27..−13, z −4..2.

  The creep score's use of the label is unchanged.
- **Diagnostic script.** `scripts/trace-live-loitering.mjs` reads the generated entries.
- **Test fixture.** `src/testSupport/fpsAuthoredTactics.mjs` holds the old values verbatim:
  - `LIVE_TACTICAL`, `LIVE_MID` and `LIVE_MARKET_PASSAGE`;
  - `authoredTactics(runtime)`, which returns the runtime's labels plus the old points for Fontessa (the unified runtime's variant) and Spillway.

  32 test and test-support files were rewritten mechanically: `X.definition.tactical` became `authoredTactics(X)`, and the three constants are imported from the fixture. Reads of labels pass through unchanged.
- **Allowlist test.** `fpsGeneratedTactics20261211` test 3 now allows only the `underpassRegion` read in `fpsLiveSimulation.ts`, and scans `fpsUtilityBrain.ts` too.

**Behaviour change.** Only three things changed: what smoke grading counts as a watcher or an exposure, and the drill set the trainer would practise. Live decisions already read generated points (§37). The underpass region is the same box.

**Tests that may now fail.** Tests that assert a bot lands on an authored point already compared generated choices with authored lists after §37, for example `fpsLiveAutonomy`'s lurk-point check. The move does not change those outcomes. `fpsUtilityBrain.test.mjs` looks up the drill id `A:staging0>flash1`. That id still exists if the generated profile has a staging point and two entries, but the drill's coordinates differ.

**Test** (`src/fpsAuthoredPointsRetired20261211.test.mjs`, 5/5, one run; TAP in `docs/data/fps-ai-wave3-20261211/w35-authored-retired/`):
1. Both maps' `definition.tactical` holds labels only.
2. The underpass labels equal the old regions (strict).
3. Every flash, fire and HE drill on both maps starts and lands on a generated point (strict).
4. Smoke grading reads `this.tactics`, and the only `definition.tactical` read left in the simulation is the underpass label (source scan).
5. `fps-utility-brain.json` is unchanged from the last commit.

The edited allowlist test (`fpsGeneratedTactics20261211` test 3) was run once and passed.

**Checks run.** `tsc -b` is clean. The worker bundle was rebuilt and passes `node --check`.

**Not checked:**
- break tests;
- the 32 rewritten test files: they pass `node --check` but were not run;
- `fpsUtilityBrain.test.mjs`;
- smoke-grade distributions before and after;
- the scorecard;
- a retrain.

## 58. P18 / P10: a held choice ends only on evidence relevant to it (2026-12-11)

Owner workflow: minimal check only. Built on commit `563ff463`; staged, not committed.

**Gap.** Three held choices ended on any change of the actor's evidence revision. That revision changes on any changed belief anywhere on the map, a duty change, a delivered report, a smoke or a team request.
- **The carrier's advance** (§19.4). `evidence` was its largest end reason (147 of 357), and the carrier then flipped back to the pack.
- **CT holds** (`retainedKey`). Retention past the hold window lapsed on any revision change, so a sighting at the other site reopened a hold at this one (§23 "Open").
- **Replacement reasons.** `replaceTacticalChoice` labelled every replacement after a revision change `evidence`, even when the change was irrelevant and the choice was simply outscored.

The T approach already used per-kind relevance, inline: beliefs observed since the choice near its point.

**What changed (`fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`).**
- `tacticalChoice` gains optional `anchors` and `relevance`. `relevantChoice()` stamps them with `at`.
- `commitmentInvalidated(p, choice)` is the one relevance test. A choice is invalidated by either:
  - a belief observed after `at` within its radius + 8 m of an anchor (the approach's old rule);
  - a change in its kind's signature (`commitmentSignature`).

  Choices without anchors (bomb guard, the live approach in `selectTacticalApproach`) keep the revision rule.
- **Anchors and signatures per kind:**

  | Kind | Anchors | Signature |
  |---|---|---|
  | Carrier advance | its point, the site | living teammates; being hit |
  | CT hold | its point, its watched lane, the home site | living teammates; being hit; the round job; the plant as defenders learn it; known smokes near the anchors |
  | T approach | its point | spatial only (as before) |
- **Users.** The carrier's `evidence` end, the CT `retainedKey` past-window clause and `replaceTacticalChoice`'s reason all read `commitmentInvalidated`. The approach's inline belief scan is replaced by it.
- **Unchanged.** Commitment is still counted once (the selector's `commitBonus` and pack retention are untouched). Team calls still end choices with `order`, and enemy, arrival, stall, range and age ends are unchanged.

**Test** (`src/fpsCommitmentRelevance20261211.test.mjs`, 5/5, one run):
1. Every new carrier advance, CT hold and T approach in live play carries anchors and a signature. Seeds 101/202, 2 rounds: 773 holds, 100 approaches, 10 advances.
2. Twins for each kind. A fresh certain sighting at least 30 m from every anchor, with the revision bumped too, leaves the choice valid. One at its point invalidates it.
3. A teammate's death invalidates a CT hold.

The first run failed in the fixture: it picked a choice made in the same tick, so the injected sighting was not newer than it. The fixture now waits for an older choice. The engine keeps "observed after the choice".

**Checks run.** `tsc -b` is clean. The worker bundle was rebuilt and passes `node --check`.

**Not checked:**
- break tests;
- regression suites: `fpsCommitment20261210`, `fpsApproachCommitment20261210`, `fpsDecisionEpisodes20261210`, `fpsEvidenceOwnership20261210`, `fpsSidePriorities20261201`, `fpsLiveRouting`;
- the probe (`--commitment`): end-reason mix, carrier flips per carrier-minute, quiet goal changes;
- plants and balance.

**Risk.** A choice now survives evidence far from it, so a CT may hold a little longer after a call elsewhere. Team calls still end held choices with `order`.

**Open for P18.** Measure `decisionRetention` against the episodes. Record ends for the territory task.

## 59. P3 remainder: the opening CT plan is scored; the task's intent is no longer a dead write (2026-12-11)

Owner workflow: minimal check. Staged, not committed.

**Gap.** `composeFreeDefenseTerritory` still decided by gates:
- a pair push only if the zone score ≥ 1.0 and the team lean ≥ 1.04;
- otherwise an info-creep only if the zone score ≥ 0.9 or information demand ≥ 0.55, and the scout's lean > −0.35 (or demand ≥ 0.62, or a play call);
- no tasks below four living CTs;
- HP filters of 60 (pushers) and 65 (the second creep);
- no second creep at all against a likely AWP.

The territory block also wrote `p.intent` seven times, and the chosen position overwrote every one of them.

**What changed (`fpsLiveTerritory.ts`, `fpsLiveSimulation.ts`).**
- **Each option has a value.** The pair's value is `min(zone margin, team-lean margin)`, plus 0.8 when the play calls a pair, minus the short-handed cost and the pair's mean HP cost. The creep's value is `max(zone margin, information-demand margin)`, plus a non-positive scout-lean term, minus the same costs.
- **The choice.** The pair goes when its value is positive, otherwise the creep when its value is positive, otherwise nobody.
  - The pair keeps its priority, and its margins are unchanged. A first version took the higher of the two values, which let the creep win every time: no squad paired over 60 seeds. That would have dropped paired pushes, so it was not kept.
- **Costs instead of gates:**
  - HP: `clamp((65 − hp) / 25, 0, 2)`, also in each player's drive;
  - headcount: `max(0, 4.5 − alive) × 0.5`;
  - a likely AWP: 0.45 on the second creep.
  - The second creep's role filter (flex, rotator or forward > 0.58) is now a fit term, and the best-valued spare goes if its value is positive.
- **Intent.** The territory block writes a local `taskIntent`, which reaches the selector as the task candidate's label. If the selector returns no position, the intent is written as before.
- **Writes that stay.** The block's `goal` writes are the task candidate's point, so they are not dead. Its `p.watchPoint` writes are read by the later `!p.watchPoint` fallback, so they stay.

**Test** (`src/fpsTerritoryComposerScored20261211.test.mjs`, 4/4; the run that recorded the final numbers is after the fixes below):
1. Source scan: none of the old gates remain.
2. Over 60 seeds, a CT is sent forward 60 / 24 / 24 / 0 times at HP 100 / 64 / 59 / 25: monotone, with no step at the old 60 HP line.
3. Three CTs still send someone forward (86 tasks against 180 for five), fewer per player.
4. A bold caller and squad pair 60 times, a timid one 0.

**First run, failures in the test.** The source scan matched a comment, and test 2 watched a CT the plan never sends forward; both were fixed in the test. The pair-priority failure above was in the engine and was fixed there.

**Not checked:**
- break tests;
- the existing composer tests (`fpsScoredSiteGuards20261211`, `fpsUtilityUnderstanding20261206`, `fpsGunplayAimGameplayPolish20261120`, `fpsEngineUpgrades20261119`);
- the probe;
- balance.

The composer runs at round start, when every CT is normally alive at full HP, so the HP and headcount costs rarely act there.

## 60. P4 budget: the site sector exposure is prewarmed in freeze time (2026-12-11)

Owner workflow: minimal check. Staged, not committed.

**Gap.** The weighted danger's sector cache (§26) was filled on demand, so the first CT hold choice of a map paid for it mid-match. One sector pass is about 0.8 ms per node on Fontessa.

**What changed (`fpsLivePositionDanger.ts`, `fpsLiveSimulation.ts`).**
- `prepareLiveSectorExposure(map, origin, nodes)` advances a standing sector-exposure survey over the same site-node queue as the hold survey, a fixed count per step.
- The simulation runs it at 4 nodes per freeze step after the hold survey completes, so the two surveys do not stack.
- `liveSectorCacheSize(map)` gives the probe a budget count; the probe itself is not wired yet.
- Sector exposure is geometry measured at the cell centre named by the key, so a prewarmed entry equals the on-demand one, and no choice changes.

**Test** (`src/fpsSectorPrewarm20261211.test.mjs`, 2/2):
1. Seed 101: the survey is complete before round 1 goes live, with 371 cells cached.
2. Danger at every 17th site node with uneven weights is identical with and without prewarming, in fresh child processes.

The first run failed on a guessed minimum of 400 cells. The survey covers the site nodes within the survey radius, not all 631 site nodes, so the bound was replaced with a non-empty check.

**Not checked:** step timing on a quiet machine (the first CT decide before and after), and the probe count.

## 61. P11 step 2 and P8.1 step 4: reach- and floor-aware map-control uncertainty (2026-12-11)

Owner workflow: minimal check. Staged, not committed.

**Gap.**
- A cleared cell grew uncertain on a fixed clock: 0 for 8 s, then 1 at 20 s, wherever the enemies were believed to be.
- The grid was two-dimensional, so a look from the street cleared the balcony above it and the sewer below it.

**What changed (`fpsLiveInfluenceMap.ts`, `fpsLiveSimulation.ts`).**
- `sampleInfluenceUncertainty(grid, point, now, {reach, clearedAt})`.
  - `reach` shortens the 8 s grace to no less than 2 s. It never lengthens it, because enemies nobody accounted for can come from anywhere.
  - The 12 s ramp after the grace is unchanged.
  - Without a context, the result is the old fixed ramp.
  - The grid gains `resetAt`, the floor for clear times kept elsewhere.
- `uncertaintySampler(viewer)` replaces `uncertaintySampler(team)`.
  - **Reach:** the nearest edge of a belief the viewer holds (`distance − radius`), at running speed. The viewer's own beliefs only.
  - **Floors:** off the street, the clear time is the one on the point's own floor (`tacticalClears`), floored at the grid reset.
- **Callers.** All nine direct callers in the simulation read it through `uncertaintyFor(p, point)`. The two route-planner samplers pass the actor. The two `preAim` loops build the sampler once. Two `grid` locals left unused by the migration were deleted.
- **Not migrated:** the territory and timing modules' own calls (`zoneTimingGapCaution`, the territory refresh's fallback). The refresh takes the sampler since §62.

**Test** (`src/fpsReachUncertainty20261211.test.mjs`, 3/3, one run):
1. Strict unit: reach shortens the grace, a far reach changes nothing, the fixed ramp holds without a context, and the floor is 2 s.
2. A street clear leaves the upper floor above it uncertain, and an upper-floor look clears it.
3. Twins: unseen enemies standing at the point leave the result unchanged; a believed enemy 3 m away makes a 4 s-old clear uncertain.

**Not checked:** break tests; the suites that read uncertainty (`fpsLiveInfluenceBlackboardBt`, `fpsLiveTacticalMind20261202`, the hold-angle and pre-aim tests); the probe; re-checks late in rounds.

## 62. P11 step 4 and the score readers of `confirmed`: zone status from continuous evidence (2026-12-11)

Owner workflow: minimal check. Staged, not committed.

**Zone status (`refreshTeamTerritoryZones`).**
- `LiveZoneRecord` gains `contact` and `uncertainty` (0..1), updated on every refresh.
  - **Contact:** a belief's certainty, which already fades by age and source, at full weight within 10 m of the anchor beyond its spread and fading to 0 at 18 m; or the damage heat scaled so heat 0.45 is the old cut-off.
  - **Uncertainty:** the refreshing player's sampler from §61.
- **Contested** when contact is at least 0.35.
  - The old 4.5 s age window is gone: a certain sighting now renews the contest for about 6.3 s, until its certainty passes 0.35.
  - As before, the label stays until someone clears the zone.
- **Cleared** when the team looked this round and uncertainty is under 0.08 (was also a 5.5 s window), or an ally stands there with contact under 0.2 (was 4 s since the last contest).
- **Stale** when uncertainty reaches 0.5. On the fixed ramp that is the old 14 s; it comes sooner where enemies are believed near.
- **Reader migrated:** the opportunities evaluator's forward-zone uncertainty reads `0.2 + 0.6 × uncertainty` (was 0.2 if cleared, else 0.8).

**Score readers of `confirmed`** (sight, age < 3 s, certainty ≥ 0.6) moved to `sightMass`, with the count as the fixture fallback:
- execute resistance;
- the rotate value and its evidence cost, which now fades between two and three sighted attackers instead of stepping at three;
- the expansion trade-off's opposite-site input;
- the CT selector's opposite-site term.

**Count readers kept** (they mean a count or an observation): the comms text (`fpsLiveComms`), the evidence signature, `readyConvert`, and the call-chain comparisons in `fpsLiveSimulation` (sighted/firm, the alternate-site checks, the stack pattern, the decoy and called-evidence checks).

**Tests** (one run each):
- `src/fpsZoneStatusContinuous20261211.test.mjs`, 4/4:
  1. No fixed window remains (source).
  2. Contact fades without steps and stops renewing the contest after 6.3 s.
  3. Contact falls with distance and contests only near the anchor.
  4. A cleared zone goes stale at 16 s on the prior and at 10 s with an enemy believed near.
- `src/fpsSightMassReaders20261211.test.mjs`, 1/1: source scan of the four readers. A second test that could not fail was deleted before staging.

**First runs.** The test pinned "under 0.35 at 6 s", and then measured the label (which, as before, stays contested until a clear). It also checked continuity below the belief store's 0.12 forgetting floor. All three were corrected in the test; the engine was unchanged.

**Not checked:** break tests; `fpsEngineUpgrades20261119` (its fake-clear guard), `fpsLiveOpportunityIntegration`, `fpsLiveCallerDecisions`; the probe; balance. CTs contest zones about 1.8 s longer after a sighting.

## 63. P8.1 steps 3 and 5: height priced by its consequences (2026-12-11)

Owner workflow: minimal check. Staged, not committed.

**What changed (`fpsLiveSimulation.ts`).**
- `floorAt(point)` reads an upper or canal height only where `terrain.levelAllowed` holds, and the street height otherwise (the AGENTS rule).
- `elevationCost(p, point, watch, standY?, grenades?)`:
  - **Vertical aim:** `clamp((pitch − 0.1) / 0.45, 0, 1) × (0.15 + 0.25 × (1 − precision))`, where the pitch runs from the stand eye to a head at the watched point.
  - **With `grenades`:** the team's two likeliest threat pockets within 28 m, by likelihood × 0.2 where a grenade line reaches the body, capped at 0.4.
- **Users.**
  - The perch score and both sides of `perchBeatsGround` (perch and ground) use both terms, so height earns nothing for itself.
  - The CT selector's `baseValue` uses the aim term for every play, upper-floor holds included. It skips the grenade traces, which would mean about 50 per decision; that cost is unmeasured.

**Test** (`src/fpsElevationConsequences20261211.test.mjs`, 5/5, one run):
1. Strict: `floorAt` of a disallowed upper point is the street height.
2. No pitch costs nothing at any height, and the cost grows with the pitch.
3. A less precise player pays more for the same pitch.
4. A pocket with a grenade line adds cost, and no pocket adds none.
5. Source: the perch, both sides of perch-vs-ground and the selector read it.

**Not checked:** break tests; perch and AWP off-angle suites (`fpsOperativeGaitHoldAndCrouch20261206`, `fpsPerchDanger20261210`, `fpsWeightedDangerCallers20261211`); perch use by tendency; upper-floor hold share.

## 64. P11 step 5: a lifecycle view in the probe (2026-12-11)

`scripts/probe-decision-lifecycle.mjs --lifecycle` (observation only) records, per live actor-second:
- beliefs by information type: confirmed (own sight under 3 s), communicated (`via`), last-known (older own sight), suspected (other sources);
- live angle clears;
- zone status seconds per team with their mean uncertainty;
- per seed, the sector-exposure cache size (the P4 budget count).

**Smoke run** (seed 101, 2 rounds): per actor, confirmed 0.21, communicated 1.55, last-known 0.21, suspected 0.12; angle clears 0.26. Zones: contested 1,201 s (mean uncertainty 0.69), cleared 812 s (0.05), unknown 342 s, stale 278 s (0.93). Sector cache: 3,388 entries, under its 20,000 bound.

**Not run:** `--check-determinism` with the flag.

## 65. P18: the territory task's ends carry a reason (2026-12-11)

A CT territory task (the opening forward, deep or flank zone job) ended in four places with no record. All four now go through `endTerritoryTask(p, reason)` in `fpsLiveSimulation.ts`, which writes `p.territoryEnd = {role, zoneId, reason, at}` and frees the zone assignment:

| Where | Reason |
|---|---|
| The task's zone is cleared on arrival and a new zone task replaces it | `arrived` |
| The task's time runs out (replaced by an expansion or dropped) | `overdue` |
| The device is planted (public announcement) | `evidence` |
| The freeze-time composer replaces an existing task | `order` |

When an expansion replaces a cleared or expired task, the end does not free the assignment, because the expansion has just written its own. A cleared zone whose task still has time and gets no expansion keeps its task, so nothing ends. The round reset still clears the task without a record; `territoryEnd` is reset there too.

`territoryEnd` is a separate field from `commitmentEnd`. In one think the territory block runs before the CT selector, so a held choice ending afterwards would overwrite a shared slot. The probe counts these ends as `territory:<reason>` in `commitmentEnds`.

**Test:** `fpsTerritoryTaskEnds20261211` 2/2. (1) The source scan finds no clear outside the helper and the round reset. (2) Over 3 seeds × 2 rounds, every change of a living CT's task records an end with the old task's role and zone in the same tick: 19 overdue, 2 arrived, 2 evidence, none silent.

**Not run:** break tests, suites, the probe, balance.

## 66. P2: the evaluator bypass reads a team evidence revision, not area counts (2026-12-11)

**Gap.** The team signature (§22) held each area's `confirmed` count: opponents seen within 3 s. The count falls when a sighting ages, so the evaluator ran an early pass with nothing new observed. CHECK §15 says not to deduplicate solely by count or position.

**What changed (`fpsLiveSimulation.ts`).** `teamEvidenceRevision(p)` keeps, per team, the caller's contacts as last checked: last observation, intel area and floor, and the observers. The revision advances when a contact is:
- gained or lost (expiry or clear);
- seen again after `LIVE_REAPPEAR_GAP` (2 s, longer than any report delay plus a think, so continuous sight or its relays stay one observation);
- seen in another area or on another floor;
- seen by an observer who had not reported it.

A duplicate report and unchanged continuous sight change nothing. A new caller starts from an empty record. `teamEvidenceSignature(p, allies)` now carries this revision in place of the per-area keys and counts. Its other terms are unchanged: the device as the team knows it, public counts, utility, a heard defuse and requests. As before, the answered signature is stored only when a pass runs, so evidence that arrives in a pause still answers.

**Test:** `fpsTeamEvidenceRevision20261211` 4/4 (3 seeds each):
1. Source: the signature reads no area count.
2. A sighting aged past 3 s (count 1 → 0) leaves the revision unchanged.
3. Continuous sight and a duplicate leave it unchanged; a reappearance, a second observer (once) and a move to another area each advance it.
4. Through `callFromInformation`: the aged count waits for the cadence and a reappearance answers.

The first run of test 3 failed on its fixture: it emptied the caller's contacts without a check, so the record still held a teammate's sighting from play.

**Not run:** `fpsEvidenceReassessment20261210` (its test 4 passes a now-unused third argument), break tests, suites, the probe, pass counts per caller-minute.

## 67. P10 RC6: a held T approach is re-ranked only on a relevant change (2026-12-11)

**Gap.** With tactical scores, the T default path took the top-scoring approach each think (`selectLivePosition`, an argmax). Its terms drift with every think: teammates' sectors, fading uncertainty, route exposure. A held approach was ended as `outscored` whenever another candidate edged past it, with nothing new observed. "Outscored" was the largest approach end (§23).

**What changed (`fpsLiveSimulation.ts`).**
- After `chooseLiveApproach` runs, a held approach is kept in place of its pick unless one of these ends applies, checked in this order:
  - `overdue`: its bounded age;
  - `stall`: stuck 1.5 s or more;
  - `evidence`: `commitmentInvalidated`, meaning a belief observed near its point since it was made, or a signature change;
  - `target-lost`: the route is no longer offered, or was already visited.

  The selector still runs, so the decision stream draws as before.
- The approach's commitment signature, which was empty, now lists the teammates who have told the team they are going within 6 m of its point (`knownGoal`, as heard). A teammate heading to the same spot is relevant crowding; one going elsewhere is not.
- When a relevant end applies and the re-rank picks the same approach again, the commitment is ended and re-stamped from now, so the same evidence does not keep reopening it.
- `outscored` now marks only an approach replaced by another kind of choice (for example the carrier's advance through `replaceTacticalChoice`), and any re-rank the old path still reaches.

**Test:** `fpsApproachRelevantRerank20261211` 3/3:
1. Source scan.
2. Live play, 3 seeds, first round: no approach was replaced by another approach, or dropped, as `outscored`. There were 213 approach commitments, ending enemy 118, order 31, evidence 30, overdue 4 and outscored 14; the 14 are replacements by another kind of choice.
3. Twins: a teammate's call to a point 2 m away reopens the approach once heard; a call not yet heard, or one 57 m away, does not.

**Seen, not investigated:** no approach ended `arrived` in these first rounds; nearly all ended on enemy contact or a call. Whether the arrival end in the probe block is reached belongs with the reviewers' probe.

**Not run:** `fpsApproachCommitment20261210`, `fpsCommitmentRelevance20261211` and the other commitment suites, break tests, the probe (`decisionRetention`, goal reversals per minute), balance.

## 68. P14: forecast confidence (2026-12-11)

**Gap.** `forecastTeammate` (§31) returned an ETA with no measure of how far the viewer can rely on it. A teammate who called the destination a moment ago, one who called nothing, and one fighting a duel of unknown length were all timed with the same certainty.

**What changed.**
- `forecastTeammate(viewer, mate, point)` also returns `confidence` in (0, 1], the product of:
  - intent: 1 if the latest heard call is within 8 m of the point, 0.7 with no heard call, 0.45 if the call names somewhere else;
  - freshness of that call: `.55 + .45·exp(−age/8)`;
  - a committed duel: × 0.6;
  - spread: `.6 + .4·exp(−eta/8)`.

  The ETA itself is unchanged. A call not yet heard counts as no call.
- The two utility timing fits widen their softness by 1/confidence (confidence floored at 0.2):
  - the execute package (§53, P9 step 4);
  - the entry support grenades.

  An unreliable forecast flattens the timing term; it neither forbids nor forces a throw.
- `evaluateEntryWaitTradeoff` takes an optional `partnerConfidence` (default 1) and scales the trader-wait value by it. Waiting for a trader whose arrival cannot be predicted is worth less. Fixtures without it are unchanged.
- The bomb-recovery ETA comparison (`etaTo`) does not read the confidence.

**Test:** `fpsForecastConfidence20261211` 3/3:
1. On 3 seeds, confidence ranks: told here > no call > told elsewhere. An old call scores below a fresh one, an unheard call equals no call, a farther point and a fight both lower it, and the call never moves the ETA.
2. The entry wait value is monotone in `partnerConfidence`, and the default equals 1.
3. Source scan of the three consumers.

**Not run:** `fpsSmokeGradingAndAttackSync20261206`, `fpsTeammateIntent20261211`, other suites, break tests, the probe, balance.

## 69. P14: smoke-lineup claims are heard after a delay, with a conflict rule (2026-12-11)

**Gap.** Blackboard claims were visible to every teammate the moment they were posted (§30, open). A smoke-lineup claim is an exclusive coordination lock, so delaying it needs a rule for two players who claim the same lineup before hearing each other.

**What changed.**
- `fpsLiveBlackboard.ts`:
  - A claim gains `at` (when it was made) and an optional `heardAt`. Readers other than the claimant see it only from `heardAt`: `hasBlackboardClaim`, `countBlackboardClaims` and `blackboardClaimedPoints` all filter on it.
  - An unheard rival does not block a new exclusive claim.
  - A refresh by the same actor on the same key keeps its `at` and `heardAt`, as in the thrower's preparation claim.
  - New `heardBlackboardRivals(...)` returns the rival claims an actor has heard.
  - New `blackboardClaimOutranks(a, b)` ranks claims by higher priority, then the earlier claim, then the actor id. This is a strict, antisymmetric order.
  - Claims without `heardAt` behave as before. Only the smoke-lineup assignment sets it.
- `fpsLiveSimulation.ts`:
  - `assignSmokeLineup` posts its claim with `heardAt = now + teamCallDelay(p)` (the speaker's comms delay, §30).
  - `smokeLineupYields(p, lineup)` is the conflict rule, checked at the start of `workSmokeLineup`. A player not yet preparing the throw yields to a heard rival who is preparing (a visible state, §31) or whose claim outranks theirs. A player already preparing keeps the lineup.
  - The one who yields clears the lineup, retries after 2 s and records why in its intent.

**Test:** `fpsSmokeClaimDelay20261211` 4/4:
1. Blackboard unit: an unheard claim is invisible to readers and counts, does not block a rival, and is seen once heard. A refresh keeps `at`/`heardAt`. Other kinds are seen at once.
2. The rank is strict and antisymmetric.
3. On 3 seeds, two attackers claim one lineup in the same tick. Once both are heard, exactly the outranking one keeps it.
4. A claimant already preparing keeps the lineup, and the outranking rival yields to them.

**Not run:** smoke-planning and utility suites (`fpsUtilityUnderstanding20261206`, `fpsSmokeLineupIntegration` and others), break tests, the probe (duplicate smokes per round), balance.

## 70. P13 step 4: the opportunity-cost decomposition in the probe (2026-12-11)

`scripts/probe-decision-lifecycle.mjs --opportunity` is observation only; the engine is unchanged. It wraps the three opportunity-cost terms of §39 by pure delegation: `responsibilityLoss`, `objectiveLateness` and `utilityReserveValue`. For every live call it records the side and the consumer line that charged it (`method:line` in `fpsLiveSimulation.ts`, the same stack helper as the wake sources). Per term × side × consumer it reports calls, the share non-zero, the mean when non-zero and the maximum.

**Smoke run** (seed 101, 1 round; no missing hooks):

| Term | Side | Consumer | Calls | Non-zero | Mean non-zero | Max |
|---|---|---|---|---|---|---|
| responsibilityLoss | T | `decide` | 615 | 99.2% | 0.13 | 1 |
| responsibilityLoss | CT | `decide` | 440 | 98.6% | 0.28 | 1 |
| objectiveLateness | T | `decide` | 518 | 0% | — | 0 |
| objectiveLateness | CT | `decide` | 384 | 6.3% | 2.22 s | 6.97 s |
| utilityReserveValue | T | `reassessTacticalOpportunity` | 98 | 83.7% | 1.18 | 1.18 |

Other consumers had one or two calls each. One round is not a measurement. The responsibility loss is non-zero on almost every T think, at a low mean, which the reviewers may want to compare with the options it is charged to.

**Not run:** `--check-determinism` with the flag, more seeds and rounds.

## 71. P24: teammate ETA error in the probe; the listed P24 items were already present (2026-12-11)

**Already present.** The record's P24 items exist in the probe from earlier increments:
- commitment-end reasons: `--commitment` and `--commit-ends`, now also counting territory ends (§65);
- observation → order → first response latency: `--reassessment` (Wave 1).

The open-items row is closed on that basis.

**Added: `--forecast`** (observation only; the engine is unchanged). This is CHECK §17's "teammate ETA error" coordination metric, and now measurable with §68's confidence.
- Every live `forecastTeammate()` call is wrapped by pure delegation. The forecast is then followed until the teammate is within 2.5 m of the forecast point. The error is actual minus forecast seconds.
- Other outcomes: the teammate dies, the round ends, or the teammate has not arrived by 2 × ETA + 6 s.
- Results are reported per side and confidence band: forecasts, reached share, died share, and error and absolute-error summaries.
- Bounded: one pending forecast per teammate and rounded point, at most 300 pending (`dropped` counts the overflow), and `pendingAtEnd`.

**Smoke run** (seed 101, 3 rounds; no missing hooks, none dropped):

| Band (T) | Forecasts | Reached | Mean error | Median absolute error |
|---|---|---|---|---|
| 0.75–1 | 12 | 92% | −0.00 s | 0.41 s |
| 0.50–0.75 | 4 | 50% | −1.08 s | 1.63 s |
| 0.30–0.50 | 11 | 27% | −0.56 s | 0.47 s |
| under 0.30 | 2 | 0% | — | — |

CT had 2 forecasts, under 0.30, and neither was reached. The reached share rises with confidence, a first sign that §68's confidence is calibrated. 31 forecasts are not a measurement.

**Not run:** `--check-determinism` with the flag, more seeds and rounds.

## 72. Enemy memory that lasts past the fight (owner, 2026-12-11)

**Report.** Bots fought someone and a few seconds later walked out as if nobody was there.

**Cause (`fpsLiveIntel.ts`).**
- Sightings faded on a 6 s time constant (gunfire 3.6 s, damage 3.5 s) and everything was dropped at 14 s.
- `clearLiveIntel` cut confidence to 20% as soon as the bot could see the empty spot. An enemy who stepped back behind the corner was therefore "cleared".
- Same scenario on HEAD: certainty 0.14 at 2 s, forgotten by 5 s, at every skill level.

**Change.**
- Presence fades slowly. Time constants: sight 24 s, damage 16 s, gunfire 14 s, melee 10 s, reload 8 s, footstep 6 s, utility 6 s. Hard limit 45 s.
- The believed area spreads at walking pace and levels off at about 12–14 m (`liveIntelSpread`).
- Each player's memory span is `0.75 + 0.55 × informationReading` (`LiveIntelMemory.span`).
- Seeing the spot empty moves the belief to the nearest walkable point within reach that the player's sight does not cover (`hiddenIntelSpot`: blocked line of sight or smoke, not merely outside the view cone), keeping 90% of its confidence. Only when no such point exists does confidence fall to 35%.
- Dead enemies still leave every memory at once (public kill feed).

**Measured (scratch probe, same scenario).** Certainty at average memory: 0.81 at 2 s, 0.58 at 10 s, 0.38 at 20 s, with the belief behind the corner.

**Checks.** `tsc -b`, the worker build and `node --check`. No suites, match probes or balance runs; the owner asked to skip tests.

**Risk to measure (reviewers).**
- Bots play slower and more carefully around recent fights.
- Area evidence lasts longer, so team calls react to older information. Watch T timing and side balance.

## 73. CT holds and approach checks face where attackers arrive (owner, 2026-12-12)

**Report.** CTs held angles facing the wrong way or a wall.

**Cause (`fpsLiveTacticalMind.ts`).** `liveSiteHolds` generates each hold with a watch point it can see. `mapTacticalPlays` dropped it and paired hold `i` with entry `i`. `chooseDefensePosition` then skipped its own copies with the right watch point (`hold:gen:*`), because a play already stood at each spot. Approach checks (`info:*`) used the attackers' view, into the site, for both sides.

**Change.**
- A hold keeps its generated watch, moved to the deepest point in sight within 15 degrees (at most 30 m) that attackers walk through before they reach the hold (`laneWatch`).
- A defender checking an approach looks at the place where walking attackers first come into view (`approachWatch`). Attackers still look into the site. Plays are cached per map and side.
- The `hold:gen` block in `chooseDefensePosition` could no longer add a play and is deleted.

**Measured (Fontessa, defenders).**

| | Before | After |
|---|---|---|
| Holds that see their watch point | 3 of 10 | 10 of 10 |
| Approach checks that see their watch point | 1 of 8 | 8 of 8 |

Attackers reach all 18 watch points before the hold or check itself. Building the plays takes about 11 ms, once per map.

**Checks.** `fpsHoldWatchLines20261212` 2/2, `tsc -b`, the worker build and `node --check`. No deliberate break, suites, match probes or balance runs. Other plays that watch the first entry (`fallback`, `retake`, `split`, `anti_flank`) were not changed or measured.

**Risk to measure (reviewers).** CT holds should win more first duels, so T win rate may fall.

## 74. Teams flooding through smoke (owner, 2026-12-12)

**Request.** A group of teammates should go through a smoke together and flood what they attack. Before the change, players walked round smokes near the site: 7% of sampled paths and 6% of goals lay in one (seed 202).

**Change.**
- Going through a smoke near the site is one more scored approach (`flood:<smoke>`): the point behind the cloud, worth what `evaluateSmokeFloodValue` adds over the best other approach. Cover on the walk, the team's flood drive, teammates known to be going, health and gun readiness all count.
- At the breach the caller names the smoke that best covers the entry's walk (`callSmokeWave`). Teammates hear it with their own comms delay and weigh it once. It is not an order.
- At the edge of a smoke, the pull to cross grows with teammates going through (`evaluateSmokeEdgeTradeoff`).

**Measured (Fontessa, 8 rounds a seed).**

| | Seed 202 before | Seed 202 after | Seed 101 after |
|---|---|---|---|
| Paths through a smoke near the site | 7% | 23% | 15% |
| Goals in a smoke near the site | 6% | 35% | 20% |
| T players who crossed a smoke | 0 | 1 | 2 |
| Waves called / flood approaches chosen | - | 2 / 2 | 20 / 3 |
| Two or more crossing together | 0 | 0 | 0 |

**Not achieved yet.** No team flood happened in 16 rounds. Breaches often start with no smoke near the site (4 of 8 on seed 202, 4 of 14 on seed 101) and with attackers 5 to 66 m away, so there is nothing to flood and nobody beside the entry. The release timing in `evaluateLiveExecuteOpportunity` and `updateExecute` would have to weigh the smoke's remaining life against the group's arrival. That changes when every execute starts, so it waits for the owner.

**Checks.** `fpsSmokeFlood20261212` 2/2 (directions only), `tsc -b`, the worker build and `node --check`. No suites, deliberate breaks or balance runs. These counts were taken before the final garden edits.

## 75. Weapon matchups at live contact (2026-12-12)

The P5 positioning pass already used `liveExpectedEngagement` for holds and approaches. Live contact compressed the team-wide forecast to a range penalty, and duel commitment still gave generic bonuses at short distances. With the neutral MP9 and AK forecast, the MP9's expected time to kill rose from 1.16 s at 6 m to 2.11 s at 44 m. Its relative share rose from 0.356 to 0.388 because the AK's forecast also slowed.

- Personal sight records the gun actually visible in the opponent's hands. An identified weapon carries its own observation clock through memory and delayed reports. A fresh read dominates that matchup and fades into the team estimate as it ages.
- The contact evaluator uses the same forecast's relative share and the amount of work the shooter can do before expected return fire ends the fight or the bot can reach cover. A cover probe contributes only with a clear movement segment and a broken sightline. Duel commitment uses the forecast to value a visible opening.
- Objective urgency and live trade timing contribute to the fight-versus-reset comparison. In the 34 m Fontessa fixture on seeds 101, 202 and 303, the original MP9 bots stayed in the open. The updated bots move toward reachable cover more often with the MP9 than with an AK, and more often with time to spare than during an urgent objective or live trade.

**Baseline.** Initial snapshot was `563ff4639afe3695303520cfc265d960b7e2b35b` with the owner's staged changes. The three engine inputs were frozen before editing. From `EsportsClash.Web`, run `node --experimental-strip-types scripts/audit-live-polish.mjs --map=fontessa --seeds=101,202 --rounds=4`. Before the fix, T won 5/8 rounds, planted in 4/8, and recorded 317 engagements, zero long whiff duels, and zero stuck episodes.

An initial comparison under concurrent load reached a 15-minute wall limit. The isolated rerun completed all eight rounds with the baseline command.

| Fontessa, seeds 101 and 202 | Before | After |
| --- | ---: | ---: |
| T wins | 5/8 | 5/8 |
| Plants | 4/8 | 6/8 |
| Defuses | 0 | 1 |
| Engagements | 317 | 303 |
| Long whiff duels | 0 | 2 |
| T deaths traded | 5/28 | 1/20 |
| CT deaths traded | 0/21 | 1/28 |
| Stuck episodes | 0 | 0 |
| Live step p50 / p99 | 7.69 / 62.00 ms | 6.63 / 51.63 ms |

Both versions also completed a two-round pilot with `--rounds=1 --max-steps=9000` on the same seeds. The larger run gives the available paired data. The observed change in trade count and whiff count merits a larger sample before any conclusion about those rates or competitive balance.

**Focused checks.** `fpsFightQualityUtilAndSens20261202`, `fpsRangeFitForecast20261211`, `fpsWeaponAwarePositioning20261211`, `fpsLiveCombatDecisions`, and `fpsLiveIntel` went from 42/54 to 45/57. The same twelve test names failed on both snapshots. The three new tests all passed. Deliberately removing the focused opponent read, safe exposure duration, objective urgency, or live trade value triggered the corresponding test. Each source hash matched after restoration. The worker bundle was rebuilt and passed `node --check`.

## 76. Stage B core review (2026-12-12)

The review used the pre-change snapshot from §75 on Windows with Node 22.18.0. The production build, architecture and design checks, worker syntax, and Chrome page render passed on the updated tree.

**Regression suite.** The architecture and design checks passed on the frozen snapshot. The root `npm run check:game` reached its external 20-minute limit with 19 reported failure entries. Seventeen matched the owner's list of 140 by filename and test name. The incomplete run cannot account for the remaining names. The two other entries were the retired utility brain check and the synchronized CT retake staging test. The utility brain check passed a Windows file URL pathname as the subprocess working directory and failed with `spawnSync git ENOENT`. The normal repository comparison confirmed the tracked brain equals HEAD.

The retake fixture put one CT 36.74 m from the device by walking path. Their generated staging point was 33.44 m away, so the CT missed the 2 m arrival tolerance and the group kept regrouping. Both CTs had routes to their assigned staging points. A scratch rerun placed both CTs at those points and passed the utility, breach and tight-clock assertions. Seven later-listed suites ran separately on the frozen source and passed 82/88. One failure expects the retired CT home-borrow rule.

The updated root suite reached its external eight-minute limit with 18 reported failure entries. Seventeen also appeared in the partial frozen run. The other worker utility-learning check failed to emit a completed utility record during its 120 s match budget in the concurrent suite. The isolated rerun passed in 55 s. The focused failures in §75 remained the same by name.

**Decision frequency and determinism.** The existing three-seed quiet decision churn test and the same-seed replay test passed. A separate opening probe observed 540 live ticks per seed at each think scale. It wrapped the existing think interval and counted goal or label changes after consecutive decisions on the same evidence revision. A fresh process ran the same seeds in reverse order. Each seed reproduced its trace hash at scale 1.

| Think interval scale | Decisions | Quiet label changes | Quiet goal changes |
| --- | ---: | ---: | ---: |
| 0.5 | 1,113 | 25 | 102 |
| 1 | 652 | 22 | 81 |
| 2 | 437 | 11 | 45 |

The opening probe covered seeds 101 and 202. Quiet goal changes still responded to think frequency, so this sample does not clear P21's condition. The updated P5 source also produced identical per-seed opening traces across fresh processes with reversed seed order. The full lifecycle probe with same-seed replay and the longer think-scale run reached their external limits. The eight-round baseline in §75 had 7.69 ms live step time at p50 and 62 ms at p99.

**Balance.** The official scorecard run with 16 rounds reached a 25-minute wall limit. A two-round scorecard smoke check on the same seeds completed. T won 2/2 rounds and the one planted round, and CT saved in 0/1 planted rounds. This confirms the CLI and its counters run on the frozen source. The owner bands and the full core revision remain unqualified.
