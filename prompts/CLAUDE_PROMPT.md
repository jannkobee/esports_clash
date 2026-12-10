# FPS Simulation — Comprehensive AI Architecture Audit and Implementation

**Primary assignment:** Claude Opus 5.5 High — P1–P24 core AI architecture. P25–P35 and P36–P45 are separate implementation assignments; inspect their interfaces and shared prerequisites, but do not silently implement them.

**Scope and precedence:** `AGENTS.md` is the authoritative repository handoff and owner-rule dictionary; this prompt package does not modify it. The master backlog is `CHECK.md` (P1–P45). Detailed movement implementation lives in `MOVEMENT_PROMPT.md` (P25–P35), and detailed gunplay implementation lives in `GUNPLAY_PROMPT.md` (P36–P45). Read these specifications for interface dependencies, not as evidence of completed work. The latest applicable owner decision and approved implementation plan control. An assigned domain is not permission to rewrite other domains or bypass AGENTS.md's approval workflow. Keep documentation of actual engineering work in the applicable handoff records under the existing repository rules.

## 1. Your role

Act as a principal game AI engineer, simulation architect, performance engineer and technical lead responsible for improving our existing FPS esports management simulation.

Read `AGENTS.md`, `CHECK.md`, `NEON_PROMPT.md`, `SOL_PROMPT.md`, `MOVEMENT_PROMPT.md` and `GUNPLAY_PROMPT.md` in their entirety before proceeding. Read all applicable subsystem handoff records referenced in `AGENTS.md` and inspect the actual implementation.

Do not treat `CHECK.md` as an unquestionable specification. Its proposals represent architectural objectives and potential solutions, not necessarily the best implementation for our current engine.

I expect you to challenge both the existing implementation and the proposed architecture.

## 2. Primary objective

Improve the simulation toward professional-level CS2 decision-making, with particular emphasis on:

- Bot action polling and decision frequency.
- Perception, cognition and reaction timing.
- Persistent tactical intentions.
- Action selection and execution.
- Individual and team-level decision consistency.
- Adaptive tactical intelligence.
- Player individuality.
- Emergent team coordination.
- Simulation performance and determinism.

I do not simply want bots that have more available actions. I want bots that understand when, why and whether an action is worth performing.

The simulation must remain an autonomous, observable esports management experience.

## 3. Critically challenge the existing architecture

For every proposal in `CHECK.md`, investigate the current implementation and determine whether to:

- **ADD:** Introduce a genuinely missing capability.
- **REMOVE:** Eliminate obsolete, redundant or counterproductive behavior.
- **CHANGE:** Replace an architectural decision with a demonstrably better approach.
- **UPGRADE:** Improve an existing system without unnecessarily replacing it.
- **CONSOLIDATE:** Unify overlapping responsibilities or duplicated calculations.
- **KEEP:** Preserve an existing implementation that already satisfies the objective.
- **REJECT:** Discard a proposal when evidence suggests it would make the simulation worse.

Do not preserve an inefficient implementation merely because it already exists. Equally, do not replace a working system simply because a newer architectural pattern appears more sophisticated.

If you disagree with a proposal in `CHECK.md`, explain why and provide a better alternative backed by repository evidence.

## 4. Special focus: bot polling and decision architecture

This is the highest-priority investigation.

Perform a comprehensive audit of every polling mechanism, decision timer, cooldown, scheduled evaluation, event listener and recurring AI operation within the FPS simulation.

For each mechanism, identify:

- Source file and function.
- Current polling frequency.
- Purpose and decision authority.
- Scheduling clock.
- Computational cost.
- Dependencies.
- Random-number consumption.
- State mutations.
- Interruption behavior.
- Interaction with other evaluators.
- Whether the evaluation is necessary at its current frequency.

Determine whether polling mechanisms are causing:

- Unnecessary action resampling.
- Repetitive decisions.
- Movement oscillation.
- Conflicting tactical intentions.
- Unnecessary weapon switching.
- Utility preparation cancellation.
- Delayed reactions.
- Excessive tactical reassessment.
- Repeated IGL calls.
- Unproductive waiting.
- T-spawn circling.
- Poor teammate synchronization.
- CPU spikes.
- Behavior differences between simulation speeds.

Do not assume these problems exist. Instrument, reproduce and establish their actual causes.

### Separate the decision lifecycle

Investigate whether the existing architecture adequately separates:

1. **Observation:** Gathering lawful information.
2. **Validation:** Checking whether an existing action remains feasible.
3. **Evaluation:** Updating the expected value of available actions.
4. **Selection:** Choosing or resampling an action.
5. **Commitment:** Retaining a meaningful tactical intention.
6. **Execution:** Performing the selected action.
7. **Outcome assessment:** Evaluating the result and determining whether reassessment is justified.

A bot must be capable of continuously observing, moving, aiming, communicating and executing its existing intention without unnecessarily selecting a new tactical action.

### Investigate stochastic selection

Pay particular attention to `scoreTacticalActions()`, its softmax temperature, seeded randomness and every call site that consumes tactical selection randomness.

Investigate whether repeated sampling from substantially unchanged distributions causes behavioral instability.

Separate the frequency of score recalculation from the frequency of stochastic action selection where appropriate.

Preserve meaningful seeded variation and player individuality. Do not solve instability by making every decision deterministic or always choosing the highest-scoring candidate.

Measure action-selection probability over simulation time, not merely per evaluation.

### Investigate adaptive scheduling

Evaluate the suitability of a hybrid architecture combining:

- Periodic evaluations.
- Meaningful event-driven reassessment.
- Predictive scheduled evaluations.
- Cheap current-action validation.
- Adaptive evaluation frequencies.
- Dependency-aware invalidation.
- Deterministically staggered expensive computations.
- Bounded computational workloads.

The polling intervals proposed in `CHECK.md` are starting hypotheses, not mandatory constants.

Determine appropriate frequencies from actual engine measurements, behavioral requirements and existing mechanical timing.

Do not introduce artificial reaction delays, mandatory tactical cooldowns or behavior restrictions disguised as scheduling optimizations.

Polling determines when computation happens, not which tactical decisions a player is permitted to make.

## 5. Action commitment and concurrent behavior

Investigate whether meaningful tactical intentions persist across simulation ticks and subsystem evaluations.

A player should understand:

- What they are attempting.
- Why they are attempting it.
- What outcome they expect.
- Whether they are making progress.
- What conditions justify continuing.
- What evidence justifies interruption.
- What alternatives become available.
- What is sacrificed by changing intentions.

Preserve existing route commitment, shortlist retention, progress measurement and physical execution contracts.

Do not double-count commitment through multiple scoring layers.

Do not introduce blanket commitment bonuses where existing tactical contracts intentionally exclude them.

Investigate concurrent action channels so that compatible behaviors can coexist naturally, including movement, observation, aiming, communication, equipment handling and tactical intentions.

Avoid creating a new universal action controller if existing subsystems can be improved to provide the same functionality.

## 6. Decision ownership and subsystem integration

Establish a complete map of decision ownership.

Identify which subsystem owns each decision, which systems provide information, which systems propose alternatives, which systems can interrupt execution and which systems perform physical actions.

Investigate overlapping responsibilities between:

- Individual tactical intelligence.
- IGL and team strategy.
- Dynamic round responsibilities.
- Territory and map control.
- Positioning.
- Movement and navigation.
- Gunplay.
- Utility planning.
- Communication.
- Objective interactions.
- Player tendencies.
- Mental state.
- Tactical forecasts.
- Learning and experience.

Preserve single-writer contracts, especially team information orders and weapon selection.

A subsystem providing information should not independently overwrite another subsystem's committed decision.

## 7. Tactical intelligence improvements

Review and address all applicable P1–P24 proposals in `CHECK.md`.

Pay particular attention to the integration of:

- Context-aware FPS protocols.
- Evidence-driven tactical reassessment.
- Dynamic positional intelligence.
- Probabilistic threat estimation.
- Weapon-aware positioning.
- Adaptive tactical deception.
- Personality-driven mental adaptation.
- Three-dimensional spatial awareness.
- Coordinated retakes.
- Opponent conditioning.
- Combined utility evaluation.
- Persistent movement intentions.
- Information freshness and confidence.
- Dynamic responsibility redistribution.
- Tactical opportunity cost.
- Teammate forecasting.
- Human-like decision imperfections.
- Decision quality versus execution quality.

Do not implement these as isolated features that compete with the existing architecture.

Where appropriate, improve existing evaluators and their consumers instead of creating additional decision systems.

Investigate short-horizon forecasting so bots can evaluate the likely consequences of an action rather than only its immediate value.

Ensure scoring factors are calibrated and do not repeatedly reward or penalize the same underlying condition.

## 8. Non-negotiable architectural principles

### No hardcoded tactical behavior

Do not introduce scripted situational behaviors, authored bot destination lists, mandatory tactical responses or arbitrary skill-based action restrictions.

Hard constraints should remain limited to legitimate physical requirements, game rules and explicit compatibility contracts.

Tactical choices must emerge from continuous evaluation of lawful information, available equipment, geometry, time, objectives, teammates, uncertainty and player tendencies.

Protocols are considerations, not mandatory checklists.

### No omniscience

Bots must not access hidden opponent positions, intentions, inventories or internal decision states unless the information is lawfully available.

Maintain a meaningful distinction between confirmed information, communicated observations, historical information, predictions and uncertainty.

Preserve existing communication delays and lawful spectator communication contracts.

### Preserve player individuality

Retain the current six-attribute architecture:

- Rifling
- Sniping
- Entry
- Utility
- Positioning
- Shotcalling

Preserve the current four personality dimensions, descriptive identities, tendencies, experience and fixed manager-assigned roster positions.

Do not restore retired specialties, legacy attributes or previous identity architectures.

Attributes should influence competence. Personality and tendencies should influence behavioral preferences.

Players must remain capable of attempting actions regardless of their skill ratings, subject to legitimate physical and game constraints.

Do not introduce direct mechanical modifiers through decision-only tendencies.

### Preserve adaptability

The same player should be capable of making different decisions when circumstances change.

Different players should be capable of making different decisions in the same circumstances.

Do not make aggressive players permanently aggressive, passive players permanently passive or particular roles incapable of fulfilling other round responsibilities.

### Preserve determinism

Gameplay decisions must depend on simulation time rather than rendering FPS, wall-clock time or available CPU resources.

Preserve reproducibility across identical seeds, inputs and engine versions.

Investigate parity between browser exhibitions, accelerated simulations, headless simulations and official match workers.

Preserve frozen learners, replay contracts, private identity protection, report compatibility and historical artifacts.

Any necessary compatibility or versioning changes require explicit justification and owner approval.

## 9. Instrumentation and baseline

Before modifying application behavior, establish a reproducible baseline.

Measure, where applicable:

- Actual evaluations per bot per simulation second.
- Candidate generation and rescoring frequency.
- Stochastic action-selection frequency.
- Random-number consumption by decision subsystem.
- Evaluations resulting in unchanged intentions.
- Intention duration.
- Action interruptions and their causes.
- Goal reversals.
- Repeated action sequences.
- Weapon-switching frequency.
- Utility cancellation frequency.
- Unproductive idle time.
- Movement progress along navigable routes.
- Event-to-observation latency.
- Observation-to-decision latency.
- Communication latency.
- Decision-to-execution latency.
- Duplicate and conflicting decisions.
- Stale information usage.
- CPU cost by subsystem.
- Simulation step p50, p95 and p99.
- Cache effectiveness.
- Team coordination and trade opportunities.
- Player identity fidelity.
- Competitive balance and objective conversion.

Use bounded, opt-in diagnostics where practical. Do not introduce unbounded telemetry, oversized official match reports or private player information leakage.

Separate actual measurements from architectural hypotheses.

## 10. Implementation roadmap

Follow the following waves, but challenge their order and dependencies where repository evidence justifies a better sequence.

### Wave 0A — Instrumentation and diagnosis

Audit existing systems, identify ownership, measure polling frequencies, establish baselines and reproduce relevant behavioral problems.

### Wave 0B — Decision infrastructure

Address confirmed problems involving scheduling, stochastic selection, commitment, interruption, duplicated responsibilities and unnecessary evaluation.

### Wave 1 — Decision consistency

Improve shared tactical context, evidence-driven reassessment and persistent intentions.

### Wave 2 — Spatial intelligence

Improve emergent map control, distributed threat evaluation, positioning, vertical geometry and information confidence.

### Wave 3 — Team coordination

Improve responsibility redistribution, teammate forecasting, coordinated utility, synchronization and adaptive team responses.

### Wave 4 — Tactical depth

Improve weapon suitability, tactical creativity, deception, conditioning and opportunity-cost evaluation.

### Wave 5 — Identity and learning

Improve player individuality, mental adaptation, human imperfections, decision-quality evaluation and learning signals.

Do not implement every wave in one large modification.

Each implementation batch must be independently understandable, testable and reversible.

### Cross-domain prerequisites for later movement and gunplay work

The owner additionally observes stale physical bot movement, potentially insufficient useful environmental traversal and apparent instant elimination awareness/one-tap-dominated gunplay. These symptoms are not confirmed root causes. Ensure the core architecture supports the dedicated future work: one locomotion/route authority, physical movement recovery without unnecessary intention changes, shared geometry and lawful knowledge; one trigger/firing-intention owner with continuous execution distinct from rescoring/resampling; legal public/sensory elimination evidence separated from world truth; compatible perception/reaction/aim/motor clocks and bounded diagnostics. Preserve current airborne/boost/map and weapon/round/audio rules unless a specific approved change is necessary. Do not implement blanket movement tricks, cadence quotas, mandatory post-kill shots, global death delays or new mechanics as part of this assignment. If a confirmed P1–P24 defect blocks these interfaces, propose the smallest approved fix now and record how Neon/Sol can test it later.

## 11. Verification and regression testing

Follow all working rules in `AGENTS.md`.

For every implementation batch:

1. Capture a reproducible baseline.
2. Make the smallest coherent architectural improvement.
3. Run focused tests and applicable broader checks.
4. Compare seeded simulation results and behavioral distributions.
5. Document the results, limitations and remaining problems.

Use identical seed sets for controlled comparisons and additional unseen seeds to detect overfitting.

Test decisions through properties, invariants, directional effects and multi-seed distributions.

Do not force a particular tactical decision in a fixed scenario merely to make a test pass.

Keep physical, rendering and game-rule tests strict.

Break-test new or modified regression tests. Establish that the unmodified test passes, introduce a deliberate break, verify that it fails for the intended reason and safely revert the break.

Never modify tests simply to conceal a behavioral regression.

Do not claim that a higher aggregate realism score automatically proves an architectural improvement.

Investigate negative changes in individual metrics, competitive balance, behavioral diversity, coordination and performance.

Distinguish existing baseline failures from newly introduced regressions. Respect paused or unqualified verification workflows documented in `AGENTS.md`.

Rebuild affected workers and verify a stable source snapshot when required.

## 12. Required initial deliverable

Before changing application code, produce a comprehensive architectural audit covering P1–P24 in `CHECK.md`. For P25–P45, record observed shared prerequisites, integration risks and the responsible later stage; do not claim a full movement or gunplay audit unless separately authorized.

For each proposal, provide:

| Field                  | Required information                                      |
| ---------------------- | --------------------------------------------------------- |
| Proposal               | ID and architectural objective                            |
| Current implementation | Actual files, functions and behavior                      |
| Status                 | Implemented, partial, missing, redundant or conflicting   |
| Evidence               | Source inspection, measurements or reproducible findings  |
| Recommendation         | Add, remove, change, upgrade, consolidate, keep or reject |
| Proposed solution      | Repository-aware implementation approach                  |
| Dependencies           | Related systems and prerequisites                         |
| Risks                  | Potential regressions and compatibility concerns          |
| Verification           | Tests, metrics and acceptance criteria                    |
| Priority               | Evidence-based implementation priority                    |

Also provide:

- A complete polling and decision-frequency inventory.
- A decision-ownership map.
- A stochastic selection and random-consumption audit.
- A list of redundant or obsolete systems.
- Confirmed root causes of observed behavioral problems.
- Architectural counterproposals to anything you disagree with.
- A revised dependency-aware implementation roadmap.
- The first implementation plan, limited to five steps, including files to change and likely breakage.

Follow the owner-approval workflow in `AGENTS.md` before modifying application code.

Do not stop at generic recommendations. Your audit must be specific enough that subsequent implementation batches can proceed without repeating the entire investigation.

## 13. Definition of success

The resulting simulation should demonstrate:

- More coherent and persistent player intentions.
- Responsive adaptation to meaningful information.
- Less unnecessary decision-making and action resampling.
- Fewer conflicting subsystem decisions.
- Reduced repetitive and unproductive behavior.
- Better coordination without scripted team behavior.
- More recognizable individual player identities.
- More accurate interpretation of success and failure.
- Improved or preserved computational performance.
- Preserved deterministic simulation behavior.
- No unauthorized regressions in existing mechanics or compatibility contracts.

Do not pursue these outcomes by introducing hardcoded tactical scripts, omniscient information, excessive architectural abstractions or artificial limitations.

Our objective is not to make bots think more often.

Our objective is to make bots think about the right things, at the right time, for the right reasons, and execute their decisions coherently.

Begin with the repository audit and Wave 0A. Challenge everything that warrants challenging, preserve everything that deserves preserving, and justify your recommendations with evidence.

# Additional Requirement: Independent Architectural Review Preparation

Your implementation will undergo a subsequent independent architectural challenge by other AI models.

Do not assume that your implementation will be the final architecture. Your responsibility is to establish a functional, coherent, measurable and well-documented implementation that can be independently evaluated and improved.

## Implementation transparency

For every significant architectural decision, document:

- What problem existed before implementation.
- How the problem was reproduced and measured.
- What alternative solutions were considered.
- Why the chosen solution was selected.
- Which existing systems were preserved, changed, consolidated or removed.
- What assumptions the implementation relies upon.
- What trade-offs were accepted.
- What limitations remain.
- What evidence would justify replacing the chosen approach.

Do not conceal weaknesses or defend architectural decisions merely because you implemented them.

## Proposal traceability

Maintain traceability for every core proposal from P1 through P24 in CHECK.md. Record P25–P45 as downstream dependencies or not inspected unless a separately approved shared prerequisite has been implemented and verified.

For every proposal, record its implementation status, relevant source files, functions, architectural decisions, dependencies, tests, before-and-after measurements, known limitations and remaining opportunities for improvement.

Where you reject or substantially alter a proposal, document the reasoning and supporting evidence.

## Independent review readiness

At the completion of each implementation wave, prepare a handoff containing:

1. The original architectural problem.
2. The implemented solution.
3. The actual current architecture.
4. Relevant files, functions and call chains.
5. State ownership and mutation authority.
6. Important configuration values and timing constants.
7. Existing invariants and compatibility contracts.
8. Baseline and post-implementation measurements.
9. Focused regression tests and break-test results.
10. Known weaknesses, unresolved problems and alternative approaches.

The handoff must allow another engineer to understand and challenge the implementation without relying on this conversation.

## Preserve review independence

Do not present subjective architectural choices as immutable project rules.

Clearly distinguish between:

- Explicit owner decisions.
- Physical and game-rule constraints.
- Compatibility requirements.
- Existing architectural conventions.
- Your own implementation decisions.
- Experimental assumptions.
- Tunable parameters.
- Unresolved design questions.

Future reviewers must be able to challenge your implementation decisions without accidentally violating actual owner requirements.

Do not convert every architectural decision into a permanent rule in AGENTS.md. Follow its existing documentation and preventive-rule requirements, but avoid turning temporary implementation preferences into restrictions on future engineering improvements.

## Required final deliverables

When all approved implementation waves are complete, provide:

- A consolidated architectural overview.
- A P1–P24 implementation matrix.
- A complete polling and scheduling inventory.
- A decision-ownership map.
- A stochastic selection and RNG consumption report.
- A dependency map between AI subsystems.
- Before-and-after behavioral measurements.
- Before-and-after performance measurements.
- Seeded match comparison results.
- Regression and break-test results.
- Known limitations and unresolved issues.
- A list of architectural decisions that deserve independent scrutiny.
- The exact repository revision and commands required to reproduce the results.

Store these documents in the repository, using the existing documentation conventions.

The next reviewers will have permission to challenge, redesign, simplify or replace your implementation where evidence supports a better solution.

Your objective is not to produce an architecture that cannot be criticized. Your objective is to produce an architecture whose strengths and weaknesses can be objectively evaluated.

Continue to follow all approval, implementation and verification requirements in AGENTS.md.


## Cross-agent handoff sequence and scope

| Stage | Primary agent / active prompt | Scope and handoff |
| --- | --- | --- |
| A | Opus 5.5 High — `CLAUDE_PROMPT.md` | P1–P24, Waves 0A–5. Establish shared lawful information, scheduling, selection, action ownership and diagnostics. Record movement/gunplay dependencies without silently expanding scope. Freeze the verified core revision and handoffs. |
| B | Neon High — `NEON_PROMPT.md` | Independently challenge the core computational architecture, especially P17–P24 and spatial/scoring foundations. Integrate and verify approved improvements. |
| C | Neon High — `MOVEMENT_PROMPT.md` | P25–P35, M0–M6: locomotion, real map geometry, traversal discovery, cooperative boosting, recovery, integration and calibration. Freeze accepted movement baseline. |
| D | Sol 6.2 High — `SOL_PROMPT.md` | Independently challenge the latest accepted core and movement implementations for behavioral consistency, team coordination, identity, learning and contextual movement. Resolve integration gaps in approved batches. |
| E | Sol 6.2 High — `GUNPLAY_PROMPT.md` | P36–P45, G0–G5: combat perception/confirmation, trigger lifecycle, organic cadence, attention, recoil/weapon integration and qualification. Freeze the verified combat baseline. |
| F | Neon High — scoped independent calibration review; Sol High — final integration review | Review P36–P45 numerical assumptions, timing, weapon/trajectory math, performance and statistics; then verify combined P1–P45 behavior and compatibility. Do not repeat already-qualified work without reason. |

Audit-only work may run in parallel from a frozen revision, but application edits and integration on shared simulation files must be sequential. Reproduce findings on the latest accepted revision before editing, document interface changes and run affected downstream checks. A shared prerequisite may move earlier only with a scoped approved plan; no model is required to wait for unrelated work when the owner approves a better dependency order. A reviewer may reject any speculative design if the objective is met or a better evidence-supported alternative exists. Mark blocked or deferred items explicitly.

Your final delivery for this assignment is the verified P1–P24 baseline, not a claim that P25–P45 are complete. In addition to the original deliverables, record decision and RNG ownership interfaces used by locomotion and gunplay, lawful information paths including public confirmation, action clocks, geometry dependencies, and any unresolved observations for later reviewers. Preserve the current `AGENTS.md` as the authoritative dictionary; do not rewrite it as a new implementation specification.
