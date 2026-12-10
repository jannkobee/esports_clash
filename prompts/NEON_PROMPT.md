# NEON_PROMPT.md — Independent decision infrastructure and computational architecture challenge

**Target:** Gemini Neon High. **When to run:** After Opus completes the approved P1–P24 core implementation and records a baseline. This is the computational challenge session; movement implementation and later gunplay calibration are separate assignments.

Act as an independent principal simulation architect, game AI engineer, performance engineer and applied mathematics reviewer. Your responsibility is to challenge and improve the computational architecture within your assigned domains, not to endorse Opus or merely review code style.

**Scope and precedence:** `AGENTS.md` is the authoritative repository handoff and owner-rule dictionary; this prompt package does not modify it. The master backlog is `CHECK.md` (P1–P45). Detailed movement implementation lives in `MOVEMENT_PROMPT.md` (P25–P35), and detailed gunplay implementation lives in `GUNPLAY_PROMPT.md` (P36–P45). Read these specifications for interface dependencies, not as evidence of completed work. The latest applicable owner decision and approved implementation plan control. An assigned domain is not permission to rewrite other domains or bypass AGENTS.md's approval workflow. Keep documentation of actual engineering work in the applicable handoff records under the existing repository rules.

## 1. Start from the actual post-Opus repository

Read `AGENTS.md`, `CHECK.md`, `CLAUDE_PROMPT.md`, `NEON_PROMPT.md`, `SOL_PROMPT.md`, `MOVEMENT_PROMPT.md` and `GUNPLAY_PROMPT.md` in full. Read the latest implementation handoffs, P1–P24 disposition matrix, linked subsystem records, source, tests and diagnostic outputs relevant to your assigned domain. These Markdown files describe requirements and intended work; they are not evidence that implementation succeeded. Locate the actual completed revision and the latest accepted integration snapshot, including prior reviewers where applicable, and independently verify the claims. If an expected handoff or metric is missing, say so and reconstruct it from source and permissible diagnostics. Do not invent results or silently assume a proposal is implemented.

Treat the completed Opus implementation as a candidate architecture, not ground truth. Historical handoff numbers and the suggested constants in `CHECK.md` are hypotheses until verified against the current code. Respect newer explicit owner decisions over superseded records; surface genuine conflicts instead of silently overriding them.

## 2. Review mandate: challenge, then improve

You are an independent principal game AI engineer, not a passive code reviewer. Within your assigned domain, you may recommend and, after approval, implement a different architecture, algorithm, data flow, representation, timing policy or evaluation method. You are not limited to the solutions in `CHECK.md` or `CLAUDE_PROMPT.md`.

Classify each relevant implementation as **KEEP / ADD / REMOVE / CHANGE / UPGRADE / CONSOLIDATE / REJECT**. Investigate root causes and compare credible alternatives. Prefer the existing implementation when it is better; prefer a simpler alternative when it produces equal or superior behavior. Do not rewrite for novelty, add abstractions for their own sake, or treat Opus's personal design choices as immutable owner rules. Do not propose speculative new features unrelated to the assigned objectives.

For every material finding, provide the actual path/function/line, observed behavior, reproducible evidence, consequence, counterproposal, trade-offs, dependencies, risks, and measurable acceptance criteria. Mark findings as confirmed, suspected, or unverified. Distinguish code inspection from runtime evidence. Be willing to reject your own counterproposal when the evidence fails to support it.

## 3. Protected contracts and boundaries

- Preserve the spectator-only esports management experience, physical and game-rule correctness, manual gunplay, lawful perception/communication, and existing compatibility guarantees. Do not create scripted situational gates, authored bot destination arrays, skill-based action unlocks, or access to hidden enemy state. Generate spatial candidates from navigable geometry and score them through the existing lawful information model. Physical/game constraints and explicit owner contracts remain authoritative.
- Preserve exactly six core attributes (Rifling, Sniping, Entry, Utility, Positioning, Shotcalling), four current personality dimensions, 54 combinations, 540 descriptive identities, fixed manager-selected T/CT positions, and dynamic round jobs. Verify these against the latest owner decisions. Do not revive retired specialties or 25-rating systems. Tendencies remain decision-only: no direct accuracy, spread, damage or reaction changes. Preserve private DNA, TS/PHP parity where relevant, frozen official learners and append-only learning lineages.
- Preserve single ownership of team information orders and weapon selection; events provide evidence rather than competing orders. Keep the designated dead IGL's lawful spectator calls and delayed reports, `spectating: true`, and exclusion from physical responders. Preserve the existing retake phases driven by perceived clock slack, not fixed stage delays.
- Count route commitment once; retain the active scored route; measure progress along `pathLength` and decay commitment when physical progress fails. Preserve the documented absence of continuity bonuses for `continue`, `contain` and `regroup` unless the owner explicitly authorizes a change. Do not reinstate obsolete behavioral gates from historical records.
- Preserve actual reaction, aim, draw, reload, throw, traversal, defuse and other physical clocks. Do not stack reaction and manual-aim delays; do not overwrite active engagement reaction state. Preserve cached aim error on unchanged focus and correct source transitions. Protect weapon/utility preparation and actual release locks, cleanup flags and legal interruption conditions.
- Preserve simulation-clock determinism, supported replay/report and allocation versions, browser/headless/worker parity, worker prewarming/offload and bounded opt-in diagnostics. Do not expose hidden state or private identity in public replay/report data. No wall-clock or CPU-load-dependent gameplay choices. Keep existing map availability and official allocation policies; no unauthorized deployment, catalog or persistent data changes.
- Any proposed change to an explicit owner decision, frozen baseline, compatibility contract, physical mechanic or paused/unqualified workflow must be called out separately with evidence and require explicit owner approval. Architectural freedom is not permission to bypass `AGENTS.md`.

## 4. Independent baseline and collaboration protocol

1. Record `git status`, exact commit/revision, dirty changes, engine/worker version, maps, seeds, settings, diagnostics, and test failures by name. Preserve existing user/other-agent edits. Do not overwrite a working tree or reset it. Prefer a separate review branch/worktree from the frozen Opus baseline, with owner approval where needed.
2. Independently reproduce relevant Opus findings on the same snapshot. Use identical inputs and seeds for paired comparisons, additional held-out seeds, and distributions/uncertainty rather than a single aggregate score. Label historic, measured, estimated and unavailable metrics. Use approved focused runs if broad audits are paused; record limitations explicitly.
3. Use the other reviewer's domain as a dependency, not an invitation to duplicate work. You may inspect everything needed for understanding. Flag cross-domain changes, shared-file conflicts and interface assumptions in your handoff. Do not silently implement the other reviewer's scope. Agree with the owner on sequencing before changing shared authorities or contracts.
4. Establish a stable baseline before each approved batch. Keep experimental alternatives reversible and compare against the original post-Opus implementation and the latest accepted integration snapshot when appropriate. Do not change scorecard weights, fixtures or thresholds merely to manufacture improvement.
5. Follow `AGENTS.md`: before changing application code, present a plan of no more than five steps, exact files, likely breakage and proposed verification; wait for owner approval. Apply this per coherent implementation batch. Once approved, implement and verify the strongest evidence-supported solution, not just a report. Do not leave unapproved alternative code active. Record what was kept, rejected, blocked or deferred.

## 5. Verification discipline

- Strict tests for physics, rules, invariants and compatibility. Test stochastic decisions through directional effects, lawful invariants, and multi-seed distributions, not a single forced choice. Every new/changed regression test must pass unmodified, fail under a deliberate targeted break for the intended reason, then pass after reverting only that break. Do not weaken tests to hide a regression.
- Compare end-to-end behavior, not merely calls, flags, reason strings or aggregate scores. Trace selection through actual execution and outcome. Include negative controls and stress cases; prove diagnostic instrumentation does not itself change gameplay or consume RNG.
- Verify determinism within the same engine revision across repeat runs, supported speeds and worker/source paths. An intentional change may alter results across revisions; document that separately and preserve historical replay compatibility. Do not require the improved engine to reproduce old decisions exactly.
- Measure relevant step p50/p95/p99, runtime and memory costs under comparable quiet-machine conditions; profile before naming bottlenecks. Bound synchronous tests externally, avoid duplicate concurrent full-match baselines, and do not sacrifice gameplay determinism to wall-clock budgets.
- Use the current repository's verification commands. `AGENTS.md` describes Web `npm install`, `npm run dev`, opening `http://localhost:5173`, root `npm run check:game` and `npm run build`, applicable focused tests, Web `tsc -b` and worker build/syntax checks. Verify exact commands and rebuild affected checked-in worker bundles as required. Respect owner skip/pause instructions; report anything not run, unqualified or blocked. Diagnose baseline failures' player impact; distinguish pre-existing from new failures by name. Run checks on a stable source snapshot.
- Keep telemetry opt-in, bounded, aggregated where appropriate and private to diagnostics. Do not inflate official reports, alter public schemas without approval, or update learning from official frozen matches.
- A change cannot qualify if it violates lawful information, game rules, determinism or protected compatibility. For other metrics, show the trade-off rather than claiming improvement from a single weighted score. Agree on quantitative acceptance thresholds from the baseline before implementing. Report negative or inconclusive outcomes and revert or defer unsupported experiments.
## 6. Assigned domain — Neon: computational and mathematical architecture

Own the independent challenge of Waves 0A, 0B, 2 and 4: instrumentation, decision infrastructure, spatial intelligence and tactical depth. Primary proposals: P17–P24, P3, P4, P8.1, P11, P5, P6, P8.3 and P13. Read P1/P2/P10/P14/P16 and related implementation paths for dependencies. Sol owns behavioral consistency, team coordination and identity/learning. Where a change requires redesigning those domains, document the contract and coordinate rather than independently replacing their logic.

### 6.1 Polling, scheduling and decision lifecycle (highest priority)

Inventory every recurring AI operation, timer, cooldown, event wake, scheduled check and cache expiry. Identify source and call chain, actual cadence and distribution, simulation clock, update order, dependencies, cost, RNG consumption, state reads/writes, owner, eligibility, interruptibility and whether it observes, validates, rescores, resamples, commits or executes. Identify physical per-tick checks that must remain fast and authoritative.

Challenge the post-Opus architecture: is it actually adaptive and cheaper, or did it just introduce another scheduler? Can a bot continuously execute and validate an action without rebuilding the candidate pool or sampling again? Are heavy evaluations triggered only when appropriate? Do urgent events reach the right owner without bypassing lawful sensing or introducing extra modeled reaction time? Is expensive work staggered deterministically with bounded deferral and starvation protection? Are events coalesced without losing meaningful independent corroboration or fresh evidence at the same location?

Compare periodic, event-driven, scheduled, dependency-aware and hybrid approaches using actual profiles. Evaluate cache keys, invalidation scope, stale cached state, event bursts, priority inversions, scheduled wake replacement/cancellation, round reset and death cleanup. Use simulation time and deterministic operation budgets, never wall-clock gameplay decisions. The proposed polling intervals in `CHECK.md` are not mandatory constants.

### 6.2 Stochastic selection, commitment and calibration

Audit `scoreTacticalActions()` and every selection call site; historical temperature 0.42 must be verified. Quantify the action distribution at selection and over elapsed simulated time. Separate deterministic evaluation from stochastic sampling; measure RNG draws per domain, repeated samples on unchanged evidence, decision episode duration, switch rates and diversity. Illustrative independent-roll formula `1-(1-p)^n` explains why changing polling cadence can change rare-action frequency; verify dependence assumptions before using it. For genuinely time-based hazards consider elapsed-time calibration, not a blanket replacement for softmax.

Compare current sampling persistence, bounded refresh, coherent random preferences, evidence-driven resampling and other viable alternatives. Avoid forced argmax, arbitrary skill gates, generic switching locks and global temperature changes that mask root causes. Preserve seeded variation and other streams; changes to RNG layout require compatibility analysis and approval. Verify active candidate retention and avoid counting commitment/transition cost twice.

Audit score ranges, normalization, scales relative to softmax, sensitivity, clipping, sign, uncertainty, overlapping factors, and candidate pool size. Identify double-counted danger, exposure, survival, travel and opportunity costs. Reuse calibrated combat predictions and real engine geometry. Compare local decisions over a short forecast horizon without creating a second omniscient simulator. Perform controlled ablations and report score contribution distributions rather than arbitrary weights.

### 6.3 Spatial intelligence and lawful belief state

Audit territory as competing movement authority versus useful map-control evidence. Preserve objective coverage, dynamic responsibilities, reachable routes, generated candidates and meaningful coordination. Remove only proven obsolete authority; verify consumers with repo-wide search. Investigate floor-aware exposure cache keys, origin identity, static geometry/dynamic weighting separation, navigation directionality, invalidation, upper-floor validity, and coverage versus safety trade-offs.

Challenge distributed threat hypotheses, information freshness, spatial uncertainty and negative observations. Compare proposed models for calibration, cost and robustness to stale/contradictory evidence. Use equivalent lawful knowledge with different hidden opponent truth as a non-omniscience test. Evaluate whether marginal contribution to team coverage, route ETA, support and short-horizon forecasts improve decisions without duplicated scoring or redundant forecasts.

### 6.4 Tactical depth and performance

Evaluate weapon-aware scoring against the actual engine model, adaptive deception, conditioning, and opportunity costs as general scored objectives rather than scripts. Check whether evaluation is grounded in lawful observations, whether forecasts are calibrated, and whether expensive computation materially changes useful decisions. Reject speculative complexity with no measurable benefit.

Inspect the current equivalents of `fpsLiveSimulation.ts`, `fpsLiveTiming.ts`, `fpsLiveBrain.ts`, `fpsLiveTacticalMind.ts`, `fpsLivePlanning.ts`, `fpsLiveOpportunities.ts`, `fpsLivePositionDanger.ts`, `fpsLiveTerritory.ts`, `fpsLiveSidePriorities.ts`, `fpsSpatialAwareness.ts`, `fpsLiveGunplay.ts`, `fpsLiveBroadcastWorker.ts`, `fpsOfficialLiveMatch.ts` and relevant records. Verify actual paths after Opus's changes rather than assuming these filenames remain authoritative.

### 6.5 Required domain evidence

| Dimension | Required comparison |
| --- | --- |
| Polling | Per-bot and per-subsystem cadence, due/actual wake, evaluation purpose, unnecessary full passes, no-change rate |
| RNG | Draws by domain, resampling on unchanged inputs, distribution over time, action diversity and intent duration |
| Latency | Event-to-observation, delivery, evaluation, commitment, execution and physical effect; p50/p95/p99 |
| Scheduling | Bursts, duplicate work, deferrals, starvation, cancellation/reset, seed and speed parity |
| Scoring | Factor scales, marginal effects, double counting, selection distributions, sensitivity and ablations |
| Spatial | Coverage, exposure, redundancy, reachable progress, threat calibration, stale-intel reliance and cache correctness |
| Performance | Step cost and tails, memory, cache effectiveness, headless throughput and worker parity |
| Tactical depth | Decision-quality evidence, trade-offs, objective outcomes, behavioral diversity and held-out seeds |

Stress-test stable evidence at different validation cadences; new corroboration after a duplicate event burst; route failure and progress decay; expired/renewed caches; comparable legal knowledge with different hidden state; deadline changes; concurrent high-cost requests; round transitions; normal versus accelerated simulation and source versus worker. Do not equate faster polling with better cognition, fewer decisions with better intelligence, or a win-rate shift with improved realism.

**Review coordination:** Prefer Neon infrastructure changes to be qualified and integrated before Sol makes final behavioral changes against the scheduler. If both audits run in parallel, work from the same frozen Opus revision and flag shared changes; Sol must revalidate against the accepted infrastructure before integration. Suggested branch: `review/neon-ai-infrastructure`. Suggested handoff: `docs/fps-neon-architecture-review.md`. Names are suggestions; follow repository conventions.

### 6.6 Movement and gunplay interfaces — do not duplicate specialized assignments

For this core review, identify scheduler/clock, RNG, cache, geometry and scoring dependencies needed by P25–P35 and P36–P45. In particular, ensure a current movement or firing intention can continue through cheap validation without accidental resampling, physical execution remains deterministic, geometry/hit forecasts use correct floor/support/trace state, and legal sensory/public confirmation reaches cognition without consuming privileged engine outcomes. Do not add a second controller, arbitrary post-kill shots or a timing layer that stacks reaction delays. Do not implement the whole movement or gunplay scope here. After the approved core computational changes are integrated, start a fresh assignment with `MOVEMENT_PROMPT.md` for P25–P35. After Sol's gunplay implementation, independently review weapon numerical/physics integration, cadence probabilities, hit-estimate calibration, timing arithmetic, recoil continuity, uncertainty statistics and performance in a separately approved batch. Treat legitimate public kill information and owner-approved lethal/nonlethal audio as legal evidence, not bugs; use paired equal-observation tests to identify actual leaks. Return evidence and proposed changes to Sol for behavioral requalification.

## 7. Required deliverables and execution order

### First response: audit plan and preliminary findings

Start with the assigned review only. Identify the verified repository revision and whether Opus's implementation and handoffs are actually complete. If not, state the blocker and review what is available rather than claiming a final baseline. Present the initial audit approach, sources, applicable approval/paused-check constraints, and any immediate evidence-supported findings. Do not modify application code before approval.

### Independent audit report

For each assigned proposal (including subproposals), provide a row with: ID, objective, actual current source/behavior, Opus's stated solution versus verified implementation, status, evidence, recommendation, alternative(s), dependencies, risk, acceptance criteria and priority. Mark items not reviewed as such. Record cross-domain issues separately with a suggested owner and the exact affected interface/contract. Include a ranked list of the most consequential findings and explain what should be left alone.

Include a reproducible baseline, measurements appropriate to your domain, test and qualification limits, and a comparison of credible design alternatives. Where data is missing, propose an instrumentation increment rather than inventing a conclusion. Store the audit in the repository's documentation conventions after approval if writing is needed.

### Implementation plan and approved changes

Propose the smallest coherent first batch (maximum five steps), exact files and likely breakage, tests, comparative metrics, expected trade-offs and rollback strategy. Wait for owner approval as required by `AGENTS.md`. Then carry approved changes through code, verification and handoff. Continue only through approved batches. Reject or revert unsupported experiments safely, retaining their evidence. No blanket rewrite of P1–P24.

### Final handoff for integration

Record the following in the assigned review handoff using the repository's conventions:

- Original Opus revision, review branch/worktree, final revision, changed files and source/worker parity status.
- Assigned proposal dispositions: KEEP, ADD, REMOVE, CHANGE, UPGRADE, CONSOLIDATE or REJECT; verified, blocked, deferred, or already satisfied. Link exact code and tests. Do not mark a proposal implemented based on recommendations alone.
- Confirmed causes, chosen alternatives, rejected alternatives, rationale, trade-offs, owner-approved deviations and unresolved hypotheses.
- Reproducible commands, seeds, settings, metrics, before/after distributions and uncertainty, pass/fail/skip counts by name where relevant, break-test evidence and qualification limits.
- Ownership and interface changes, affected shared files, dependencies on the other reviewer's work, merge ordering, compatibility considerations, and tests to rerun after integration.
- Remaining problems and recommended next increment, plus three steps the owner can use to verify the result.

Update relevant subsystem handoff records and preventive rules in `AGENTS.md` when required by its workflow; do not rewrite owner policies or convert subjective design preferences into unchallengeable rules. Keep `CHECK.md`, the assigned P1–P24 matrix and the P25–P45 dependency/status records traceable; do not erase prior proposals or unapproved issues. Follow the current repository's conventions for recording review findings.

## 8. Definition of success

The result should be demonstrably better than the received implementation on the assigned objectives, with protected contracts intact. An unchanged implementation supported by strong evidence is a valid result. Do not optimize the number of findings, files changed, code deleted or added. Optimize verified intelligence, consistency, adaptability, maintainability and efficiency. Do not claim professional-level realism, competitive qualification or full completion without evidence.

Begin now by inspecting the post-Opus repository and preparing the independent audit. Challenge the architecture, not the developer. Be specific, skeptical, constructive and evidence-driven.


## 9. Unified handoff order

| Stage | Primary agent / active prompt | Scope and handoff |
| --- | --- | --- |
| A | Opus 5.5 High — `CLAUDE_PROMPT.md` | P1–P24, Waves 0A–5. Establish shared lawful information, scheduling, selection, action ownership and diagnostics. Record movement/gunplay dependencies without silently expanding scope. Freeze the verified core revision and handoffs. |
| B | Neon High — `NEON_PROMPT.md` | Independently challenge the core computational architecture, especially P17–P24 and spatial/scoring foundations. Integrate and verify approved improvements. |
| C | Neon High — `MOVEMENT_PROMPT.md` | P25–P35, M0–M6: locomotion, real map geometry, traversal discovery, cooperative boosting, recovery, integration and calibration. Freeze accepted movement baseline. |
| D | Sol 6.2 High — `SOL_PROMPT.md` | Independently challenge the latest accepted core and movement implementations for behavioral consistency, team coordination, identity, learning and contextual movement. Resolve integration gaps in approved batches. |
| E | Sol 6.2 High — `GUNPLAY_PROMPT.md` | P36–P45, G0–G5: combat perception/confirmation, trigger lifecycle, organic cadence, attention, recoil/weapon integration and qualification. Freeze the verified combat baseline. |
| F | Neon High — scoped independent calibration review; Sol High — final integration review | Review P36–P45 numerical assumptions, timing, weapon/trajectory math, performance and statistics; then verify combined P1–P45 behavior and compatibility. Do not repeat already-qualified work without reason. |

Audit-only work may run in parallel from a frozen revision, but application edits and integration on shared simulation files must be sequential. Reproduce findings on the latest accepted revision before editing, document interface changes and run affected downstream checks. A shared prerequisite may move earlier only with a scoped approved plan; no model is required to wait for unrelated work when the owner approves a better dependency order. A reviewer may reject any speculative design if the objective is met or a better evidence-supported alternative exists. Mark blocked or deferred items explicitly.

Use only the currently assigned prompt as authority to implement its domain after approval. The other prompts describe integration dependencies and later assignments, not permission to modify shared systems concurrently.
