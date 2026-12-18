# Cooperative Tactical Planning Architecture Contract

**Status:** Owner-approved architectural milestone (2026-12-13), executed between Stage B (Core Architecture Review) and Stage C (Movement Intelligence P25–P35).

This document defines the **Hybrid Emergent Intelligence Policy** and the cooperative multi-agent planning contract for `EsportsClash.Web/src/fps/`.

---

## 1. Governing Principle: Hybrid Emergent Intelligence Policy

> **Programmed fundamentals. Dynamic tactical decisions. Emergent team strategies.**

This policy supersedes the former absolute "no-hardcoding" requirement in `AGENTS.md` (which previously forced every behavioral decision through continuous scoring alone). Our goal is not to eliminate explicit code; it is to eliminate **predetermined tactical decisions, scripted strategies, and artificial outcomes** while establishing reliable fundamentals and coordination protocols.

### 1.1. Explicitly Programmed Mechanics and Capabilities
World physics, movement/traversal capabilities, weapon handling, utility mechanics/effects, perception and information-access constraints, action primitives, navigation/collision, objective interaction mechanics, and physical/temporal feasibility constraints may be explicitly programmed and enforced.

### 1.2. Explicitly Programmed Tactical Fundamentals
Generalized tactical fundamentals and behavioral protocols may be explicitly implemented as reliable, reusable capabilities (context-sensitively, without prescribing fixed tactical destinations, sequences, or outcomes):
- Spatial awareness, crosshair placement, corner inspection/clearance, movement discipline.
- Teammate assistance, trading awareness, utility awareness, communication discipline.
- Positional awareness, commitment management, objective awareness, resource management.
- Threat recognition, reaction and interruption handling, team coordination, readiness acknowledgment, and recovery from failed actions.

### 1.3. Explicitly Enforceable Cooperation Protocols
- Exclusive resource ownership and reservations (preventing double-claiming one grenade or conflicting task assignments).
- Runtime-generated, revisable task dependencies (`required` vs `optional`, bounded acyclic graphs).
- Communication delivery (`readyAt` / `heardAt`) and meaningful acknowledgment / acceptance / rejection semantics.
- Task and commitment lifecycle state machines (`proposed → acknowledged → accepted → executing → completed | interrupted | failed | released`).
- Plan identity (`planId`), monotonic `revision`, stale-revision rejection, task failure reporting, and partial plan repair.

### 1.4. Dynamic and Context-Sensitive Decisions
Strategic objectives, tactical priorities, risk assessment, utility selection and targeting, position/route/watch-angle selection, task allocation, cooperation opportunities, engagement and commitment decisions, execution timing, resource expenditure, strategic adaptation, and replanning remain dynamically evaluated over lawful information, v4 attributes (6), v4 personality dimensions (4), team identity, and uncertainty.

### 1.5. Strictly Prohibited Implementations
- Predetermined team executes or predetermined CT retakes.
- Map-specific tactical scripts or authored tactical destinations controlling bot behavior.
- Fixed movement triggers intended to prescribe tactical behavior.
- Unconditional tactical responses based solely on player count, role, equipment, or location.
- Fixed role-based tactical assignments that ignore circumstances (`duty(p)` stays dynamic over fixed manager-assigned roster positions).
- Mandatory tactical sequences or arbitrary forced waiting periods.
- Omniscient information, guaranteed tactical success, predetermined round outcomes, or artificial competitive balance manipulation.

---

## 2. Source-Level Audit of Former Absolute Policy Consequences (2026-12-13)

A source audit prior to Step 1 confirmed four concrete architectural weaknesses where pure continuous scoring or missing coordination protocols undermined team cooperation:
1. **Cosmetic acknowledgments & zero participation state:** `acknowledge()` (`fpsLiveSimulation.ts:5570`) only emitted radio chatter; neither `updateExecute()` nor `updateRetake()` read actor acceptance, rejection (`pursue_independent`), or failure.
2. **Retake utility lacked task ownership:** `updateRetake()` relied on a blind `1.65–2.2 s` phase timer (`retakeHitAt`) plus an unowned `+0.45` bonus in `usePostPlantUtility()` (`fpsLiveSimulation.ts:6745`), without assigning utility tasks, verifying thrower lines, or coupling utility completion/failure to breach/defuse tasks.
3. **Serial execute waterfall & premature dry-breach shortcut causing 0/16 smoke floods:** `reassessTacticalOpportunity()` scored `contact`/`execute`/`split` from aggregate point-in-time scalars; `updateExecute()` ran `evaluateLiveExecuteOpportunity()` every tick, often setting `releaseNow = true` and `skipSmokes = true` immediately on `contact`/`fast`, or otherwise assigning smokes one-at-a-time sequentially (`lineups.find(...)`) before burns and flashes, and firing `callSmokeWave()` only after breach release.
4. **Fragmented order writers & unbound blackboard reservations:** Six non-legacy methods wrote/mutated `this.informationOrders[team]`; `reassessTacticalOpportunity()` wiped actor commitments (`endTacticalChoice(ally, 'order')`) at `this.time` before `readyAt` comms delivery; `throw_utility` and `postDecisionClaim` omitted `heardAt` and `planId`/`taskId` bindings; and four separate T-side utility paths could compete for the same grenades.

---

## 3. Authoritative Plan Architecture & Ownership Contract

- **Single live plan owner:** `LiveInformationOrder` (`this.informationOrders[team]` in `FpsLiveSimulation`, typed in `fpsLiveTactics.ts`) is the single authoritative live team plan. All live non-legacy writes and mutations MUST go through transactional controller methods (`commitTeamPlan`, `reviseTeamPlan`, `abandonTeamPlan`) on `FpsLiveSimulation`.
- **Pure planning module:** `EsportsClash.Web/src/fps/fpsLiveCooperativePlan.ts` houses pure, zero-Babylon, independently testable plan schemas, lifecycle state-machine transitions, dependency checks, resource-claim checks, prospective joint task-set composition, collective scoring, and partial plan repair.
- **Shared kernel invariants:** `EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts` retains single-owner actor state (`yaw`, `crouch`, `channel`, `throwLock`, `watchPoint`), destructible traces, caches, RNG streams, stakes/retake clock (`resolveRetakeClockSlack`), and map-agnostic spatial helpers.
- **Backward compatibility:** `LiveTeamPlan` and `LiveSnapshot` (`version: 'hexatrick-live-exhibition-v19'`) remain read-only HUD projections. `FPS_OFFICIAL_SIMULATION_VERSION = 5`, frozen official learners, v4 identities, dead-IGL spectator calling (`spectating: true`, never physical responders), and `diagnostics.fixedTactics` / `staticRoles` ablations remain preserved.
- **Lawful information & comms delays:** The planner reads only the caller's lawful team knowledge, public facts, delivered comms, permitted teammate state, static map geometry, and lawful forecasts. Non-caller teammates must never react to a new plan or revision before `this.time >= (order.readyAt ?? 0)` (or `claim.heardAt`), and stale-revision acknowledgments cannot mutate or revive newer/canceled plans.
- **Adoption, not dispatch (ActorBrain Phase 4, owner 2026-12-17).** A task reaches its owner as an offer. Each participant has their own `heardAt` (the call's `readyAt` plus a listener delay from coordination); the caller hears at once. In `syncPlanParticipation()` the owner first checks feasibility, then weighs the offer in `taskOfferAnswer()`: the task kind, the owner's coordination, the active caller's leadership, the owner's own belief of pressure at the task target, and any held commitment. The answer is a draw fixed per player, task and revision (`preferenceDraw`). Acceptance never falls below 15%. A player may defer for 1.5–3 s after `heardAt`, then accepts or declines; a decline is `rejected` with a `Declined: …` reason and goes to `repairTeamPlan({kind: 'task_rejected'})`. `updateExecute()` and `updateRetake()` act only on tasks their owner accepted and never accept on a player's behalf.
- **Positional task progress (Phase 4).** `progressPositionalTasks()` completes `stage_corridor`, `retake_corridor` and `entry_breach` when the owner stands within 3 m of the target on its floor (`physicalVerified`); holds and covers move to `in_progress` on arrival and keep their reservation. `defuse_stick` is not completed by arrival.
- **Owner plans (ActorBrain Phases 5–6).** An accepted entry, staging, retake-corridor or defuse task is planned by its owner (`stepActorPlan()`, `fpsActorPlanner.ts`) from capability effects. A goal with no feasible plan returns the task through `repairTeamPlan({kind: 'task_failed'})`, except a defuse. Plan health (`fpsActorPlanHealth.ts`) replans once per overdue step and never on a quiet think.
- **Cross-map generalization:** Both `fontessa` and `spillway` runtimes, varied player counts (1v1–5v5), round types/economies, utility inventories, blocked routes, and objective clocks must be verified without map-ID branches.

## 4. Implemented Modules & Integration Surfaces (Steps 1–5, Completed 2026-12-13)

- **`EsportsClash.Web/src/fps/fpsLiveCooperativePlan.ts`** (pure, zero-Babylon, zero-DOM, zero-`Math.random`):
  - **Lifecycle & Schema:** `LiveCoopPlanState`, `LiveCoopTask`, `LiveCoopTaskKind`, `LiveCoopTaskStatus`, `LiveCoopReservation`, `LiveCoopCandidatePlan`, `createCoopPlanState`, `canTransitionCoopTask`, `transitionCoopTask`, `acceptOrRejectCoopTask`, `canActorSeePlanTask`, `areTaskDependenciesSatisfied`, `hasCyclicCoopDependencies`, `validateCoopPlanInvariants`.
  - **Prospective Composition & Partial Repair:** `composeAttackCooperativePlans`, `composeRetakeCooperativePlans`, `selectBestCoopPlanForOpportunity`, `repairPlanTasksOnFailure`.
- **`EsportsClash.Web/src/fps/fpsLiveBlackboard.ts`**:
  - Plan- and task-bound resource claims (`planId`, `revision`, `taskId`, `resourceKind`), comms-delayed visibility (`heardAt`), `postBlackboardClaim`, `selectUnreservedUtilityCandidate`, `releasePlanBlackboard`, `releaseTaskBlackboard`, `countActorReservedResource`, `actorHasReservedResource`, `countPlanBlackboardConflicts`.
- **`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`**:
  - **Authoritative writes:** `commitTeamPlan`, `reviseTeamPlan`, `abandonTeamPlan`, `appendPlanHistory`, `syncHeardTeamPlan` (`heardPlanId`, `heardPlanRevision`), `syncPlanParticipation`.
  - **Prospective evaluation & dispatch:** `composeLiveCoopCandidates` & `instantiateCoopPlanState` inside `reassessTacticalOpportunity()`, bounded `prospectiveBonus` in `fpsLiveOpportunities.ts`, concurrent cooperative task dispatch inside `updateExecute()` (using `executeSite = order.site ?? this.site` and `task.target` lineup fallback) and `updateRetake()`, in-flight cooperative utility preservation across reassessment (`coopGrenadeTasks`), physical outcome verification + `smoke_flood` wave trigger in `stepGrenades()`, local interruption/cancellation (`damage()`, `cancelUtilityPreparation()`), and `repairTeamPlan()`.
- **Verification & Design Gates:**
  - Purity & invariant gates in `EsportsClash.Web/scripts/validate-design.js`.
  - Automated suites: `fpsCoopPlanAuthority20261213.test.mjs`, `fpsCoopPlanSemantics20261213.test.mjs`, `fpsCoopProspectivePlan20261213.test.mjs`, `fpsCoopExecutionRepair20261213.test.mjs`.
  - Probe telemetry: `EsportsClash.Web/scripts/probe-decision-lifecycle.mjs --coop-plan --check-determinism` (reports `uniquePlans`, `commits`, `revisions`, `abandonments`, `partialRepairs`, `acceptedTasks`, `rejectedTasks`, `physicallyVerifiedTasks`, `maxConcurrentActiveTasks`, `blackboardReservationConflicts`, `preCommsCommitmentWipes`).
