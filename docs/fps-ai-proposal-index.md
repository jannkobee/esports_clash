# FPS AI proposals P1–P45: master disposition index

The single status index that CHECK.md §19 and §24 require. Detailed evidence lives in the linked records; this file holds only the current status of each proposal and where to find its evidence.

- **Specification:** `prompts/CHECK.md` (stage order in §24, wave order in §19).
- **Baseline revision:** `2ee3c8b` on `main` (Wave 0A audit).
- **Current working revision:** branch `fps-ai-wave0b`. Wave 0B increment 1 is commit `ae93d9c`; increment 2 (audit §18) is `05f625d`; increment 3 (audit §19) is `d64798c`; all three are on local `main` (owner, not pushed). From increment 4 (audit §20) on, finished increments are staged on `main` and the owner commits them (owner, 2026-12-10).
- **Accepted (frozen) core revision:** none yet. Stage A is in progress.
- **Records:**
  - The audit and Wave 0B record is [docs/fps-ai-audit-wave0a-progress-20261210.md](fps-ai-audit-wave0a-progress-20261210.md), cited below as "audit". Its §10 is the P1–P24 matrix, §13 covers P25–P45 prerequisites, and §17 covers increment 1.
  - Measured data is in `docs/data/fps-ai-wave0a-20261210/` and `docs/data/fps-ai-wave0b-20261210/`.

**Workflow (owner, 2026-12-10).** Each increment gets a light check (tsc, worker build, focused and break-tested tests, a 16-round determinism probe). Full verification is left to the reviewing agents of stages B, D and F, so nothing here is marked `implemented and verified` until a reviewer qualifies it. Work continues from wave to wave without stopping for a report until Stage A is finished or about 5 hours or the token limit is reached (owner, 2026-12-10); finished increments are staged, not committed.

**Status vocabulary (CHECK §19).** `not inspected`, `already satisfied`, `gap confirmed`, `approved`, `implemented and verified`, `blocked`, `deferred by owner`. A proposal that is approved and partly built but whose acceptance checks are not all met stays `approved`, with the open checks named.

## Stage A — core P1–P24 (Opus; waves per CHECK §19)

| ID | Wave | Status | Evidence | Open / next | Depends on |
|---|---|---|---|---|---|
| P1 Unified approach context | 1 | implemented and verified (light check, staged; audit §21) | audit §10 P1, §21; [Wave 1 gap check](fps-ai-wave1-gapcheck-20261210.md) | Done: one `routeUncertaintyAt`, one `objectiveTimePressure`, `decide()` the only context writer, planner input renamed. Open: support and freshness reads kept separate (different concepts); reviewers (CHECK §24 B) to qualify. | P10, P11, P14 |
| P2 Evidence-driven reassessment | 1 | implemented (minimal check, staged; audit §22) | audit §10 P2, §4.2.6; [Wave 1 gap check](fps-ai-wave1-gapcheck-20261210.md) | The evaluator bypass should read the evidence revision instead of comparing counts. | P22 |
| P3 Dynamic positional intelligence | 2 | implemented in part (minimal check, staged; audit §28): owner-decided guards and pusher cap scored; steps 2–5 open | audit §10 P3, §2.6; [Wave 2 gap check](fps-ai-wave2-gapcheck-20261210.md) | Replace the `contactRisk > pushDrive` threshold with a continuous term. Replace slot rotations with scored choice. | P4 |
| P4 Probabilistic threat origins | 2 | implemented in part (minimal check, staged; audit §26): weighted danger for the CT hold selectors; other callers open | audit §10 P4; [Wave 2 gap check](fps-ai-wave2-gapcheck-20261210.md) | Weight a fixed set of origins per map by the team's lawful belief. | P11 |
| P5 Weapon-aware positioning | 4 | gap confirmed | audit §10 P5 | Score positions through the calibrated shot model. | Sol P38–P45 |
| P6 Adaptive fakes | 4 | gap confirmed (fixed fake windows) | audit §10 P6 | Add one scored evaluator option. | P2, P8.3 |
| P7 Mental adaptation | 5 (owner, 2026-12-10) | gap confirmed (losses counted twice in confidence); the owner kept it in Wave 5 | audit §10 P7, §18.5 | One-line fix, then a later expansion. | – |
| P8.1 Elevation | 2 | implemented in part (minimal check, staged; audit §27): stand-height danger, scored perch choice; steps 3–5 open | audit §10 P8.1; [Wave 2 gap check](fps-ai-wave2-gapcheck-20261210.md) | Score elevation through P4's weighted exposure. | P4 |
| P8.2 Multi-vector retakes | 3 | implemented in part (minimal check, staged; audit §29): cohesion and the defuser wait read the perceived fuse, continuous wait value; step 1 (one team decision under the owner bands) open | audit §10 P8.2, §17.7 | Keep the retake phases (owner contract) and score approach combinations. | P4, P12 |
| P8.3 Opponent conditioning | 4 | gap confirmed; owner added the learned map-knowledge layer (2026-12-10) | audit §10 P8.3 | Weight observed exploits by count and recency. Learned map knowledge (owner, 2026-12-10): which generated spots are "common", learned from self-play (a committed per-map seed, as `fps-utility-brain.json` is for grenades) and from team and player experience, never typed in. Conditioning reads it both ways: what the opponent usually does, and what they can expect of us from what we showed. Wave 2 generated holds leave a score slot for it. | P2, P6 |
| P9 Team utility packages | 3 | implemented in part (minimal check, staged; audit §34): generated targets in call plans and the execute burn, inventory checked in every mode, no stacking on planned smokes, marginal burn value replaces `maxBurns`; mixed packages, timing windows and reactive complementarity open | audit §10 P9 | Extend marginal coverage to mixed packages. | P14 |
| P10 Persistent movement intent | 0B/1 | implemented in part (minimal check, staged; audit §23): held T approach and recorded follow ends; RC6 and CT-hold relevance open | audit §14 step 2, §17.3–17.6; [Wave 1 gap check](fps-ai-wave1-gapcheck-20261210.md) | Carrier flip, and goal churn that still follows think rate (RC6). A carrier commitment ending on arrival is planned for increment 3. | P18, P22 |
| P11 Information lifecycle | 2 | implemented in part (minimal check, staged; audit §25): angles reopen by reach, continuous sight mass; grid reach, zone status open | audit §10 P11, §13, §18.5; [Wave 2 gap check](fps-ai-wave2-gapcheck-20261210.md) | Consumers should read beliefs with their age and certainty. Team-level death facts stay public. | – |
| P12 Responsibility redistribution | 3 | implemented in part (minimal check, staged; audit §32): scored CT duty coverage from lawful site evidence (home-borrow rule deleted), duty travel as route time to generated corridors; recovery scored with no distance or plant gates (audit §33); loss already triggers reassessment through the ally count; scoring of the lost duty and step-1 measurements open | audit §10 P12; [Wave 3 gap check](fps-ai-wave3-gapcheck-20261210.md) | Measure churn before any change. | P14 |
| P13 Opportunity cost | 4 | gap confirmed | audit §10 P13 | Inside existing evaluators only. | P3, P14 |
| P14 Teammate forecasting | 3 | implemented in part (minimal check, staged; audit §30): destinations known only from comms with the speaker's delay, one reader (`knownGoal`) for all 16 sites and the scorers; `forecastTeammate` (ETA with visible hold-ups) feeds the entry wait (audit §31); other timing consumers open | audit §10 P14 | Give each teammate an ETA to their committed goal. | P10 |
| P15 Human-like imperfections | 5 | already satisfied (mechanism); calibration not inspected | audit §10 P15 | Re-measure diversity per personality after P17. | P17 |
| P16 Decision vs execution quality | 5 | gap confirmed (process and outcome mixed) | audit §10 P16 | Score decision and execution separately. | P24 |
| P17 Multi-frequency decisions | 0B | approved; implemented in increment 1 (`ae93d9c`), not verified | audit §14 step 1, §17 | Label churn is met. Not met: balance (T wins 50% → 75% over 64 rounds) and step p99. | P22 |
| P18 Commitment and interruption | 0B | approved; carrier advance and team-call ends implemented in increment 3 (audit §19), light-checked; replaced held choices (CT defense, retake/execute, bomb guard, carrier) record a reason (audit §29, minimal check) | audit §10 P18, §17, §19; test `fpsCommitment20261210` | Every end goes through `endTacticalChoice()` with a reason. Open: evidence-relevant ends, the `decisionRetention` check, the other commitment forms. | P17, P10 |
| P19 Decision ownership | 0B | approved; implemented in increment 2 (audit §18), light-checked; increment 4 found and moved two writers its runs never reached (heard defuse, fake defuse; audit §20.2); full verification left to the reviewers | audit §6, §10 P19, §18; test `fpsEvidenceOwnership20261210` 5–6 | `decide()` is the only writer of `decision`. Teammates' calls arrive as `teamRequest` evidence. | P22, P17 |
| P20 Adaptive attention | 0B (re-measure in 5) | gap confirmed (skill changes how often bots re-select) | audit §10 P20, §17.4 | Keep the cadence. Re-measure the think-scale sweep after P10. | P17, P10 |
| P21 Predictive wakes | 5 | gap confirmed (low) | audit §10 P21 | CPU optimization only, once quiet thinks don't change behaviour. | P17, P10, P24 |
| P22 Event priority and dedup | 0B | approved; evidence revision (increment 1) plus dedup and narrowed wakes (increment 2, audit §18), light-checked; full verification left to the reviewers | audit §10 P22, §17.1, §18; test `fpsEvidenceOwnership20261210` 1–4 | Repeated reports neither count as evidence nor wake anyone. The carrier-death and fight-entry wakes go only to players who perceive the event. The device term is lawful for defenders. | – |
| P23 Deterministic scheduling and cost | 0B | already satisfied (scheduling); the stale worker bundle is fixed (rebuilt, plus an AGENTS rule); increment 4 implemented the approved decision RNG stream, staggered report wakes and fixed a cross-match cache leak (audit §20), light-checked; full verification left to the reviewers | audit §10 P23, §17.6, §18.5 | Step cost still rises with `decide()` calls per tick (about 8–9 ms each); team-wide wakes (carrier death, team calls) stay synchronous by CHECK. | – |
| P24 Decision telemetry | 0A, incremental | gap confirmed; the probe is extended with each increment (goal attribution; `--ownership` in increment 2) | audit §3–§4, `scripts/probe-decision-lifecycle.mjs` | Reasons commitments end; observation → call → response latency. | – |

## Stage C — movement P25–P35 (Neon, M0–M6)

All are **not inspected** by their owning stage. The core-side prerequisites recorded in audit §13 are: one locomotion and route authority, a committed goal (P10), execution choices that do not re-open tactical selection (P17), and a stall signal shared with commitment decay (P33).

| ID | Status | Core prerequisite |
|---|---|---|
| P25 Environment affordances | not inspected | – |
| P26 Directional traversal candidates | not inspected | P10 committed goal |
| P27 Two-player boosts | not inspected | P14 teammate availability |
| P28 Ground and air movement audit | not inspected | – |
| P29 Destination / route / steering separation | not inspected | P10, P18 |
| P30 Technique choice | not inspected | P17 (episodes, done in increment 1) |
| P31 Player-specific movement | not inspected | – |
| P32 Physical/animation synchronization | not inspected | – |
| P33 Recovery | not inspected | P18 stall-based decay |
| P34 Traversal richness metrics | not inspected | P24 probe pattern |
| P35 Demo calibration | not inspected | – |

## Stage E — gunplay P36–P45 (Sol, G0–G5)

All are **not inspected** by their owning stage. CHECK says to record the leads, not fix them, in Stage A.

| ID | Status | Note |
|---|---|---|
| P36 Truth / public / private separation | not inspected; unblocked by the owner's ruling (2026-12-10) | The kill feed and alive counts are public. What the shooter believes about a kill must come from a cue they perceive (audit §18.5). |
| P37 Legal elimination recognition | not inspected; unblocked (same ruling) | Cues: the body falling in view, the killing-headshot sound, a glance at the feed, a teammate's call. Recognition time comes from the cue and the player's attention, never a global timer. |
| P38 Trigger owner | not inspected | audit §13: several firing paths share `executionRandom` |
| P39 Cadence | not inspected | – |
| P40 Believable imperfections | not inspected | – |
| P41 Recoil and compensation | not inspected | – |
| P42 Perception and recognition clocks | not inspected | Increment 1 does not touch `p.reaction` (audit §13) |
| P43 Weapon-specific input | not inspected | – |
| P44 Individual trigger preferences | not inspected | – |
| P45 Context-stratified telemetry | not inspected | Reuse the probe's per-stream RNG attribution |

## Owner decisions (2026-12-10)

1. **Elimination knowledge (option b).** The kill feed and alive counts are public. Team-level uses of `confirmedDeaths` stay as they are: enemy counts, dropping reports about dead enemies, and the team forecast. The shooter's own belief that their target died must come from a cue they perceive, with their own recognition time and no global timer. The gunplay stage (P36–P37) builds it. Options (a) public and instant, and (c) not public, were rejected.
2. **A separate decision RNG stream (P23, RC7): approved.** It is built in increment 4 and moves think jitter and the episode draws off `this.random`. Every seeded outcome changes once, and the baselines are re-recorded. Recorded replays and official allocations are unaffected.
3. **P7 stays in Wave 5.** The double-count fix is not brought forward.

4. **Wave 2 (2026-12-10, latest).** Follow CHECK.md's rules. CT site guards become scored (no forced anchor), the opening-pusher cap becomes scored, authored per-map go-here point lists leave bot behavior (test fixtures only), and a T win rate outside 42–56% is a balance regression.

5. **Wave 3 (2026-12-10, latest).** Removing authored go-here lists also covers authored holds, entries and flash points used as utility targets and job lanes; they are generated from the map. A retake stays one team decision that everyone follows; a split (some retake, some save) is a rare, low-prior scored option driven by the caller's tendencies. The job allocator's CT home-borrow rule becomes scored (no forced anchor). A teammate's goal is known only through comms or the blackboard, with their delay, never read directly (teammate positions stay known, as on the radar). Retake changes must keep post-plant T win at 50–60% and CT saves after a plant at 5–10%; these are measured bands, not rules, and each CT still decides from their own information and money. The scorecard's benchmarks are unchanged. See the [Wave 3 gap check](fps-ai-wave3-gapcheck-20261210.md).

6. **Learned map knowledge (2026-12-10, latest).** Added to P8.3 (Wave 4): common spots come from self-play and experience, stored as data, never authored; conditioning uses it in both directions with lawful information only. Wave 2's generated holds keep a score slot for it.

Open for the owner (not blocking):
- A replay or seed showing T-spawn circling (Wave 1 gap check).
- Waves 4–5: the five questions in the [Waves 4–5 gap check](fps-ai-wave4-5-gapcheck-20261210.md).

## Order note

The audit's §12.2 had moved P19 and P22's wakes into Wave 1. CHECK §19 keeps P17–P23 in Wave 0B, and §24 allows reordering only with an approved plan. This index follows CHECK: Wave 0B finishes P18, P19, P22 and P23, and Wave 1 then covers P1, P2 and P10.
