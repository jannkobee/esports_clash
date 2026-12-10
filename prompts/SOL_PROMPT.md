# SOL_PROMPT.md — Independent behavioral consistency and integration challenge

**Target:** GPT-6.2 Sol High. **When to run:** After Opus P1–P24, Neon computational review and Neon P25–P35 movement changes are accepted (or an approved dependency order is recorded). This is the general behavioral review; use GUNPLAY_PROMPT.md in a separate combat implementation session.

Act as an independent principal game AI engineer, behavioral simulation architect, integration engineer and regression investigator. Your responsibility is to challenge and improve how the implemented intelligence actually behaves, not to endorse Opus or merely review code style.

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
## 6. Assigned domain — Sol: behavioral consistency and subsystem integration

Own the independent challenge of Waves 1, 3 and 5: decision consistency, team coordination, player identity and learning. Primary proposals: P1, P2, P10, P8.2, P9, P12, P14, P7, P15 and P16. Review P17–P24 and P11 as consumer/behavioral dependencies, especially P18/P19/P20/P22. Neon owns computational infrastructure, mathematical calibration, spatial intelligence and tactical-depth algorithms. Where improvements require changing Neon's scheduler, scoring contracts or shared authority, document a cross-domain request and coordinate instead of independently replacing those systems.

### 6.1 Intentional behavior and action ownership (highest priority)

Trace actual player behavior from lawful observation to decision, selection, preparation, execution, suspension, completion or abandonment. Establish an ownership map for every action channel: who provides evidence, proposes choices, decides, writes state, interrupts and executes. Inspect how IGL plans, jobs, territory, positioning, individual decisions, navigation, aiming, equipment, communication, objectives and utility interact. Find duplicated writers, mismatched clocks, stale commands, partial transitions and actions competing unnecessarily. Challenge whether Opus created a second controller that duplicates existing systems.

Evaluate whether bots retain a coherent reason, expected outcome, route and meaningful progress, yet can adapt when evidence changes. Ensure multiple compatible action channels can coexist without fake atomic actions; incompatible physical states must be resolved by the authoritative subsystem. Distinguish intentional waiting, coordinated setup and legitimate holding from navigation failure, obstruction, indecision and stale instructions. Do not force motion just because a player is near spawn or stationary. Preserve route progress/commitment exactly once, and identify whether interruptions are justified rather than merely frequent.

Investigate the effect of actual scheduler behavior on the player's experience: evidence delivery, missed/late decisions, action resampling, reissued orders and mechanical timing. Verify that a cheap validation does not automatically reset a draw, reroll a decision or cancel preparation. If the scheduler is the root cause, provide Neon a reproducible trace and required behavioral contract; implement the consumer-side fix only where supported. Do not hide scheduling defects by adding tactical cooldowns.

### 6.2 Shared approach context and evidence-driven reassessment

Determine whether existing protocols are contextually evaluated instead of executed as scripts. Inspect the consistency of movement, attention, weapon readiness, cover/position choice, information gathering, and objectives across phases. Audit context freshness, lawful provenance, observation age, contradictory evidence, confidence and perceived time. A protocol should inform the value of choices rather than impose a mandatory sequence.

Test new observations, lost contacts, delivered reports, outdated evidence and repeated messages. Verify that evidence reaches the correct evaluator and that an IGL call produces a meaningful physical response, not merely a radio line. Preserve the sole information-order writer, answered-state semantics, same-call extension, existing continuity exceptions and dead-IGL spectator contract. Challenge unnecessary tactical reversals and stale responder goals. Distinguish latency caused by perception, delivery, cognition, assignment and physical execution.

### 6.3 Team coordination and dynamic responsibilities

Audit `assignFpsRoundDuties`, duty handovers, communicated delays, allocator determinism, fixed manager positions versus dynamic jobs, and current evidence-based response selection. Detect duplicated roles, oscillating assignments, abandoned obligations, stale teammate intentions and incompatible movement goals. Preserve the documented role/position schema and lawful team knowledge; do not hardcode role-specific actions or bypass existing owner exceptions.

Review teammate forecasting and synchronization as actual coordinated execution, not a static pairing rule. Compare projected versus actual arrival and readiness, marginal team contribution, interruption and fallback when the expected teammate cannot act. Test retake coordination using perceived time and existing `updateRetake()` semantics, without adding fixed phase delays. Check utility planning/physical release, preparation retention, multi-utility evaluation and teammate dependencies for interference, redundant requests and failed handoffs. Preserve the current utility brain, actual release, staging/arc and game-rule limits; do not invent perfect knowledge or guaranteed successful coordination.

### 6.4 Identity, mental adaptation and learning integrity

Challenge whether identity genuinely emerges from context-sensitive choices instead of labels, permanent stereotypes, hard action gates or arbitrary speed multipliers. The same player should vary with context; different players should show meaningful behavioral differences under equivalent lawful evidence. Preserve the current attribute/personality schema and existing tendency semantics. Evaluate mental effects for double-counting, temporary versus permanent state, and consistency with measured mechanics. Do not introduce mechanical modifiers through decision-only tendencies.

Investigate P16: separate the quality of a decision given the information available at selection from the quality of its execution and the actual outcome. A sound decision may fail; a weak decision may succeed. Distinguish perception, knowledge, scheduling, navigation, coordination, choice, physical execution and outcome failures. Audit how those signals feed existing evaluation and learning consumers. Preserve frozen official learners, append-only lineages, report aggregation, identity privacy and existing promotion/rollback contracts. No live training on official results unless separately authorized under the repository's established learning policies.

### 6.5 Required domain evidence

| Dimension | Required comparison |
| --- | --- |
| Intent consistency | Duration, justified vs unjustified switches, reversals, completion, blocked progress, productive vs unproductive idle |
| Ownership | Duplicate writes, conflict traces, stale commands, action-channel compatibility, interruption causes |
| Reaction and context | Lawful evidence-to-physical-effect latency; missed updates, stale context, actual reaction and aim clocks |
| Team calls | Repeated calls, canceled/replaced orders, actual responder movement, dead-IGL delivery and cleanup |
| Coordination | Duty churn, handover correctness, ETA/readiness errors, coordinated arrivals, utility outcome and friendly interference |
| Identity | Within-player contextual adaptation, between-player variation, attribute correlations, tendency fidelity, mechanical invariants |
| Learning | Pre-decision evidence, decision/execution failure attribution, frozen official state, report and lineage compatibility |
| Gameplay quality | Seeded match distributions, objective and coordination outcomes, held-out cases and performance trade-offs |

Inspect current equivalents of `fpsLiveSimulation.ts`, `LiveApproachContext`, `fpsLiveTactics.ts`, `fpsLiveOpportunities.ts`, `fpsLiveComms.ts`, `fpsRoundResponsibilities.ts`, `fpsLiveActorTypes.ts`, `fpsLiveMovement.ts`, `fpsLiveGunplay.ts`, `fpsLiveTacticalMind.ts`, `fpsSmokePlanner.ts`, `fpsUtilityBrain.ts`, `fpsUtilityPurpose.ts`, `fpsLiveProEvaluator.ts` and relevant identity/learning records. Verify exact paths and authority after the implementation; these names are inspection leads, not mandatory modules.

Stress-test call replacement before arrival (including `contain`), stale or duplicate evidence, independent corroboration, reached route goals, unreachable/blocked movement, stable intentional holds, interruption while equipment is preparing, death and round cleanup, teammate unavailability, perceived objective deadlines, changing jobs, equivalent lawful knowledge with different hidden truth, and identity under comparable contexts. Measure actual actions and consequences. Do not treat fewer switches, higher win rates, prettier reason strings or uniform coordination as automatic proof of better behavior.

**Review coordination:** You may audit the frozen Opus baseline while Neon audits infrastructure. Before final implementation or integration, inspect the accepted Neon changes (if any) and reproduce your findings on that revision. Do not rely on old cadence assumptions or overwrite Neon's changes. If Neon has not finished, record the dependency and revalidation requirements. Suggested branch: `review/sol-ai-behavior`. Suggested handoff: `docs/fps-sol-behavior-review.md`. Names are suggestions; follow repository conventions.

### 6.6 Movement behavior and gunplay integration — dedicated combat assignment follows

On the accepted P25–P35 movement revision, independently challenge movement expression, contextual technique choice, persistent tactical goals, obstruction recovery, teammate boost cooperation, dynamic duties and movement/weapon/aim/gait coherence. Verify actual bot use of physically validated affordances rather than jump counts, graph labels or aesthetic animations. Preserve approved physical limits, geometry and movement ownership; raise needed numerical or map-policy changes with Neon and the owner. In this session identify and document shared combat-perception, trigger, cadence, reaction, ownership, movement and telemetry defects as dependencies. Do not implement a parallel gunplay system. Then, in a distinct session using `GUNPLAY_PROMPT.md`, lead P36–P45: reproduce apparent one-tap behavior, audit world truth versus player knowledge, preserve legal public/visual/audio confirmation, separate trigger intention from shot resolution, improve organic cadence/attention and natural imperfections, and verify actual gunplay. Never force extra bullets after death, hide lawful kill confirmation or nerf accuracy to manufacture uncertainty. Coordinate independent numerical calibration with Neon and perform the final cross-domain behavioral qualification on the combined accepted revision.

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
