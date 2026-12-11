# FPS AI Stage A: what is still open (2026-12-11)

This is the handoff for the next session on `prompts/CHECK.md`. It lists:

- what is staged and not yet committed;
- what was never checked;
- the questions only the owner can answer;
- every open item by proposal, in suggested order.

The evidence for each item is in [the audit](fps-ai-audit-wave0a-progress-20261210.md), cited as §N. Current status is in [the proposal index](fps-ai-proposal-index.md).

## 0. State of the tree

- **Implemented:** Stage A waves 0A–5 (P1–P24), plus these remainders: P16, P7, P15, P5, P8.3, P3 step 5, P4 callers, P14 timing, and P4 save spots (§42–§51).
- **Git:** everything is staged on local `main` and nothing is committed (65 files, about +4.9k/−0.8k lines). The owner commits; never push. The last commits are `0b0196c` and the ones before it.
- **Checks:** each increment had only the owner's minimal check: `tsc -b`, the worker build with `node --check`, and one run of its new test. Every new test passed on its final run.
- **Accepted core revision:** none. Nothing is marked "implemented and verified" until a reviewer (CHECK §24 stages B, D and F) qualifies it.

## 1. Owner decisions (answered 2026-12-11)

All seven questions are answered. Q1–Q4 are implemented, Q7 is measured, and all of it is staged (audit §52). Q5 and Q6 need no code.

| # | Question | Owner's answer | State |
|---|---|---|---|
| Q1 | P15 step 2: skill-scaled noise in the episode draw? | Yes, normalised so average skill keeps 0.42 | Done: `fpsDecisionTemperature` (§52.1) |
| Q2 | P16 step 2: should the round outcome stop relieving `setback`? | Yes. Both the win relief and the loss penalty were removed (§52.2 has the correction). | Done. P7 step 5 is done with it. |
| Q3 | P16 step 4: a process term in playbook learning? | Yes, local learning books only | Done: optional `process` record (§52.3) |
| Q4 | P6: inert fake fields? | Retire them with a version bump, including `fakeSmokeAbove` | Done: playbook version 2; version-1 books migrate (§52.4) |
| Q5 | P5 step 4: penetrable cover as partial cover? | Defer to the gunplay stage (P38–P45) | Deferred |
| Q6 | T-spawn circling example? | No longer seen; treated as fixed | Closed |
| Q7 | P12: price a dead T's lost duty? | Measure duty churn first | Measured (§52.5): churn is low, and core jobs refill within about 1 s. No term was added. Possible gap: after 8 of 15 lurker deaths the order stayed the same. |

**New items from these changes:**
- ~~Rebuild the match-worker image~~ **Done (owner, 2026-12-11).** The running stack uses `.local-tools/docker/Dockerfile.online`, not `Dockerfile.identities`. It was rebuilt from the staged source as `hexafrags-online-worker:local-20261211`, and the match and history workers were recreated on it with no match running. The old `local-20261203` image is kept for rollback. The exported catalog matched the database (`edf4b474…`), so no re-export was needed. Not checked: an official match, or a version-2 book through the worker.
- **Setback over a match (corrected 2026-12-11).** The earlier line here said setback may sit at its cap. That was wrong. It missed a third writer: `tickFpsMentalState` (`fpsDetailedExecution.ts`) runs every tick and lowers setback by `0.018 + 0.075 × resilience` per second (about 1.1–5.6 per minute). The death bumps (0.3 to the victim, 0.08 to each teammate) therefore fade within seconds to tens of seconds, without reference to the outcome. Recommendation: no change. Measure it in the balance run.
- **One outcome term is left in the playbook prior.** `playExecutionBonuses` adds 0.1 for a won play executed with fidelity of at least 0.65. It feeds the in-match play choice in every book mode, frozen and official included, through a ×0.7–1.45 factor. In learning books the same win is also counted by the Thompson update, so it is counted twice. **Done (owner, 2026-12-11):** the 0.1 is removed from both sides in `fpsLivePlaybookExecution.ts`. Fidelity itself still scores some outcome milestones (attack: "Closed off Mid advantage" on a plant or a win; defence: +0.22 for a won round), and these are unchanged. Not checked.

## 2. Never checked (the reviewers' work, CHECK §24 B, D and F)

None of the following has been run on the staged source.

**Regression suites.** Run `npm run check:game` and compare by name against the accepted baseline of 140 failing test names (owner, 2026-12-10). Three existing tests were edited and have not been rerun since:
- `fpsFightQualityUtilAndSens20261202`: the local range fit is built from `liveExpectedEngagement`, and the 44 m and 24 m checks became direction checks;
- `fpsLiveBrain`: the tendency test is rewritten as properties;
- `fpsPlayerTendencies`: the elevated-reader lines are removed.

Two more existing tests have not been rerun since Q4: `fpsLivePlaybook` and `fpsFreeMovementPlaybookComms20261130`. The new version-2 books touch both.

`fpsRoundResponsibilities` (§32) expects the deleted CT home-borrow rule and has not been run.

**Break tests.** No new test since the start of Wave 1 has been break-tested. AGENTS.md requires that each test fails on a deliberate break of the logic it guards.

**Balance against the owner's bands.** Use `scripts/score-cs2-realism.mjs`:
- T win must be 42–56%;
- post-plant T win must be 50–60%;
- CT saves after a plant must be 5–10%.

The last measurements are out of band: T win was 75% over 64 rounds after P17 (§17), and fork (b) measured post-plant T win at 85% with CT post-plant saves at 80% (§29). Nothing since Wave 1 has been measured.

**Probes.**
- `scripts/probe-decision-lifecycle.mjs`: churn, reasons commitments end, latency.
- The determinism check: 16 rounds, the same seed twice, and order independence in fresh child processes.
- `scripts/diagnose-role-duties.mjs`: duty churn, which is the P12 step 1 measurement.

**Step cost on a quiet machine.** Known risks:
- the P4 sector cache is not prewarmed, so the first CT decide on a map computes it;
- the save-spot shortlist now runs a weighted-danger pass per node (§51);
- `decide()` calls per tick still drive step cost (P23).

**Browser and HUD effects** of the new review fields (`decisionQuality`, `executionQuality`, `impact`).

## 3. Known regressions and risks to investigate first

1. **T-sided balance.** T win was 75% after P17, and the first halves were 72% T over 96 rounds (§17). The Wave 2–5 changes may have moved this in either direction; measure before attributing a cause.
2. **CT post-plant collapse.** Post-plant T win was 93% against 76% at HEAD. The cause traced to the pre-plant fight: CTs arrive outnumbered and with less utility after the T trade rate doubled (§17.7). The retake changes (P8.2, §29, §35, §36) were never measured against the bands.
3. **Behaviour changes worth a probe:**
   - a trader far behind an active entry now hurries; the old 26 m cap is gone (§50);
   - execute utility is no longer gated by the entry's distance (§49);
   - SMG win shares against rifles are flat with range in the engine, so the old falloff assumption is gone (§45). This finding belongs to the gunplay stage, P38–P45.

## 4. Open work by proposal (suggested order)

| Order | Item | What remains | Where |
|---|---|---|---|
| — | ~~P8.3 learned map knowledge~~ | **Retired by the owner (2026-12-11).** Bots draw among scored generated spots with the skill-scaled episode noise; no self-play seed or experience store. In-match habit reading (§40, §46) stays. Watch round-1 positioning in balance runs. | §40, §46 |
| 2 | **P9 team utility packages** | Implemented (§53): molotovs, HEs and flashes are one scored package in the execute and the call plan, reactive to teammates' prepared grenades and timed to the entry's forecast; `burnCount`, the HE threshold, `maxFlashes` and `maxForEvidence` are gone. Left: measure utility grades, team flashes, utility counts per round and plant rate. | §34, §53 |
| 3 | **P8.2 multi-vector retakes** | Code items done (§54): a changed post-plant call ends held choices through `endTacticalChoice`, rotation staging is scored, and every retake reader uses generated points. Per-route readiness is covered by structure staging plus `!prepping`. The delayed supporter is not built (measure first). Left: the owner's post-plant bands (last 85% T win against 50–60%). | §29, §35, §36, §54 |
| 4 | **P3 positional intelligence** | Steps 2–3 done (§55): the territory task is priced from its zone value less contact risk over drive, and the +1.15 and the `contactRisk > pushDrive` switch are gone. Responder staging is scored (§54). The paired trader's fixed 2.8 m offset is replaced by scored trade-ring spots. Marginal team coverage is in the CT selector (§56). Left: the composer's `wantsPairPush` thresholds (1.0/1.04), the dead territory `goal`/`intent` writes, and step-cost timing. | §28, §47, §54–§56 |
| 5 | ~~W3-5 fixture move~~ | **Done (§57; owner chose Option A, 2026-12-11).** The maps keep labels only. Smoke grading and the utility-brain drills read the generated profile, and the committed brain is kept (no retrain). The old points are in `testSupport/fpsAuthoredTactics.mjs`, and 32 test files read them there. Left: run those files, compare smoke-grade distributions, and decide on a retrain. | §37, §57 |
| 6 | **P8.1 elevation** | Step 3: vertical aim cost and utility exposure. Step 4: floor-aware uncertainty. Step 5: upper-floor holds. | §27 |
| 7 | **P11 information lifecycle** | Step 2: reach-aware grid uncertainty (the 8 s / 20 s ramp stays). Step 4: zone status from continuous evidence. Step 5: lifecycle view in the probe. The remaining `confirmed` readers. | §25 |
| 8 | **P10 / RC6** | Goal churn still follows think rate, and "outscored" is the largest approach end. CT holds reopen on any evidence change; apply per-kind relevance as was done for the approach. | §23 |
| 9 | **P18 commitment** | End a commitment only on evidence relevant to it. Measure `decisionRetention` against episodes. Record ends for T approach momentum, CT `retainedKey` and the territory task. | §19 |
| 10 | **P13 opportunity cost** | Step 4: probe decomposition. | §39 |
| 11 | **P12 responsibilities** | Churn measured and low (owner Q7, §52.5), so no lost-duty term. Optional: probe the lurker-death rounds where the order stayed the same. | §32, §33, §52.5 |
| 12 | **P14 forecasting** | Forecast confidence. Blackboard claims are still visible at once; delaying exclusive smoke-lineup claims needs a conflict rule. Cache per teammate and commitment if step cost needs it. All named timing consumers are done (§49, §50). | §30, §31 |
| 13 | **P4 threat origins** | Only the static planners keep a fixed origin: `fpsLivePlanning` route caution (`liveCoverRoute` and its danger term) and the `fpsSmokePlanner` `enemyHome` (the opponents' spawn, which is public). **Kept static (owner, 2026-12-11).** They plan before contact, the spawn is lawful, and live threats already enter through the beliefs passed to the route planner. Budget the sector cache (prewarm and probe counts). | §26, §48, §51 |
| 14 | **P2 reassessment** | The evaluator bypass should read the evidence revision instead of comparing counts. | §22 |
| 15 | **P15 / P16 / P7 follow-ups** | P15 step 1: measure diversity per personality and per skill band, now that the temperature scales with skill. The setback probe (§1). | §42–§44, §52 |
| 16 | **P5** | Penetration deferred to gunplay (Q5). Calibration numbers belong to stages E and F. | §38, §45 |
| 17 | **P20 / P21 / P24** | P20: re-measure the think-scale sweep. P21: predictive wakes, a CPU-only change for after the others. P24: extend the probe with commitment-end reasons and observation → call → response latency. | index |

## 5. After Stage A

- **Stage B:** the reviewers verify the core, covering everything in §2 above.
- **Stage C (P25–P35, movement):** not inspected.
- **Stage E (P36–P45, gunplay):** not inspected. Its prerequisites:
  - P36 and P37 are unblocked by the owner's ruling: the kill feed is public, and a shooter's kill belief comes from a perceived cue with their own recognition time;
  - P5's `liveExpectedEngagement` is the one combat model, which gunplay recalibrates and must not fork.

## 6. Rules that held this stage (keep them)

- **Owner workflow:** minimal check per increment; no suites, probes or break tests; say in each record what was not checked.
- **Git:** stage only; never commit or push.
- **Engine edits:** sequential, never in parallel. Rebuild the worker after every engine edit.
- **Decisions are scores:** no behavioural gates, no authored go-here points, and decisions tested as properties.
- **Lawful information only:** a teammate's goal comes through comms with their delay, and the kill feed is public.
