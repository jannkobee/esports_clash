# ActorBrain for Teamfight: explanation and implementation proposal (2026-12-17)

**Status.** Approved by the owner on 2026-12-17 with every recommendation in §9 (Q2 radar option (a), Q3 option (c), Q4 yes, Q5 (a) now and (b) later, Q6 per-phase checks). Phase 0 started the same day. Phases 1–7 were implemented that day with per-phase checks only. Phase 3 is slice (a) only: one writer, with the interrupt conversion deferred. Phase 8 (qualification) is open for the reviewers. Progress is recorded in [the prompt record](prompt-records.md).

**Source.** [`docs/ideas/Teamfight_ActorBrain_Full_Conversation.pdf`](ideas/Teamfight_ActorBrain_Full_Conversation.pdf) (44 pages, five exchanges), checked against the source on 2026-12-17 (local `main` with the staged working tree). Fontessa is the only active map; nothing here references another map.

**Short version.** The PDF says Teamfight should simulate ten players, not a match: each player owns what it believes, what it wants and how it will get there, and the engine only enforces what is physically possible. Most of the parts already exist. The real gaps are narrower than the PDF says, and they are specific:

1. Players share one team belief instead of each having their own.
2. Players choose an action label and a destination, but never a multi-step plan.
3. The team's execute and retake controllers still act *through* players: they assign smoke lineups and start throws on a player's behalf, and accept tasks for them.
4. Non-utility team tasks (trade support, flank pinch, defuse stick and cover, retake corridor) are accepted and then never progress.
5. Five of the mental channels are a constant 0.5 for every profiled player, so ten brains would still share one temperament.

The proposal is to close those five gaps in eight phases. It reuses the existing modules, routes everything through the two contracts, and treats the implementation roadmap's `RM-P0-1`, `RM-P0-2`, `RM-P0-3`, `RM-P1-3` and `RM-P2-1` as parts of this work, not as parallel efforts.

---

## 1. What the conversation proposes

### 1.1 The idea

Give every player its own brain: one shared architecture (`ActorBrain`), ten independent instances. Each instance keeps its own memory, beliefs, goal, plan and experience. The engine stops deciding for players and only:

- delivers what each player may lawfully see and hear;
- applies physics, damage and game rules;
- checks that what a player tries to do is possible.

Its closing principle is: *the world determines what is possible, the brain what is desirable, the mechanics what is achievable, and the interaction of ten players what actually happens.*

### 1.2 The brain's cycle

Each brain runs a persistent cycle, not a per-tick reset:

| Step | Question the player answers |
|---|---|
| Observe | What can I see and hear? |
| Interpret, remember | What does it mean? What do I remember? |
| Believe | Where do I think the enemies are, and how sure am I? |
| Reason, decide | What are my options, and which goal do I take? |
| Plan | Which sequence of actions gets me there? |
| Act | Submit an intent; the mechanics carry it out. |
| Evaluate, adapt | Is it working? Continue, change or abandon? |

The parts run at different rates: motor control every tick, perception at 10–30 Hz, quick decisions at 5–10 Hz, goal planning at 1–2 Hz or on events, learning at round end.

### 1.3 What it adds on top of a normal bot

- **Subjective reality.** Teammates can hold different beliefs about the same enemy, because they saw, heard or were told different things at different times. The blackboard distributes information; it does not synchronise minds.
- **Multi-step planning (GOAP).** The PDF defines a capability as `{ preconditions, expectedEffects, estimateCost, estimateRisk, canExecute, execute }`. The planner chains capabilities toward a goal, so a sequence such as "smoke the cross, wait for the bloom, flash, swing" is *found*, not authored.
- **Metacognition.** A player notices that its information is stale, its prediction was wrong, its plan is failing, a teammate has stopped supporting it, or it keeps repeating something that does not work.
- **Social intelligence.** The IGL is an actor that *proposes*; others accept, negotiate, delay or abandon.
- **Individual learning.** Memory is layered (sensory, working, tactical, episodic, opponent, procedural). Two identical players can drift apart through different experience, within the limits of their attributes.

### 1.4 What it says it will and will not fix

It should help decisions most: teamwork, executes, retakes, clutches, mid-round adaptation and round variety. It improves movement and gunplay *decisions*, but not raw mechanics. Recoil, counter-strafing, traversal and reaction physics need their own work: "the brain cannot compensate for an unrealistic gunplay engine." In this repository those are Stage C (P25–P35) and Stage E (P36–P45).

### 1.5 What it forbids

- Scenario branches.
- Hardcoded sequences.
- Omniscience.
- Central overrides of tactical decisions.
- Personality-mandated actions.
- Randomness standing in for reasoning.
- Coordination without communication.
- Learning from unlawful information.
- Duplicate systems.
- GOAP that only disguises fixed sequences.

This matches the Hybrid Emergent Intelligence Policy in `AGENTS.md` and [the Cooperative Planning Contract](fps-cooperative-planning-contract.md).

---

## 2. What the code already has (verified 2026-12-17)

| ActorBrain part | Existing code | State |
|---|---|---|
| Lawful perception | `perceive()` (`fpsLiveSimulation.ts:23865`), `observeIntel()` (`:16871`), `LiveIntelMemory` per player (`p.intel`), `motionSamples`, `knownSmokes`, `cleared` | Per player |
| Multi-rate scheduling | 30 Hz step (`LIVE_FPS_STEP`). Sensing every 0.12–0.30 s, shortened while the player holds still on its focus (`senseInterval`, `:3068`). Thinking every 0.52–1.04 s, scaled by decision-making, exertion and setback, sooner in combat (`nextThinkInterval`, `:5121`). Event wakes deduplicated (P22). | Exists (P17, P20) |
| Commitment, decision inertia | `fpsDecisionEpisode.ts` holds a Gumbel draw until the player's `evidenceRevision` changes; `tacticalChoice` with relevance anchors; `endTacticalChoice()` records every end reason (P18) | Exists |
| Single owner of the action label | `decide()` is the only writer of `p.decision`; team calls arrive as `teamRequest` evidence (P19) | Exists |
| Personality, attributes | `fpsPlayerArchitecture.ts` (4 personality dimensions, 6 attributes), `fpsPlayerTendencies.ts`, `scoreTacticalActions` (`fpsIdentity.ts:96`) | Exists, but see gap 5 |
| Beliefs, prediction | `buildLiveTacticalBelief` (`fpsLiveTacticalMind.ts:230`, pure), `anticipateLiveContact` | Per **team** (gap 1) |
| IGL as an actor | The active caller's call runs inside its own think (`decide()`, `:24933` → `callFromInformation`) | Exists |
| Team plan, comms delay | `LiveInformationOrder` with `planId`, `revision` and `readyAt`; `fpsLiveCooperativePlan.ts` lifecycle, dependencies and repair; plan-bound blackboard claims with `heardAt` | Exists |
| Behaviour trees | `fpsBehaviorTree.ts`: utility preparation and duel micro only | Narrow |
| Learning | `FpsLiveLearner` (76 features) and the movement, route, traffic, mechanics and utility learners | Per team or global (gap 2's sibling) |
| Opponent memory | `p.patterns` per player and `tacticalPatterns[team]` (`fpsOpponentPatterns.ts`) | Both exist |

`decide()` runs from line 24,888 to 29,868 (about 5,000 lines). It has three parts:

1. the caller's team call;
2. `scoreTacticalActions` plus a decision episode, which pick an action label (`pressure`, `prepare`, `react`, `coordinate`, `improvise`, `save`, `invest`, `equip`, `force`, `probe`);
3. a long cascade that turns the label into a destination, followed by post-goal modifiers (trade swing, bait switch, punish window, hold anchor, micro shift).

The whole file is 39,428 lines. The PDF's 15,780 dates from before the 2026-12-13 reformat.

---

## 3. Where the PDF's diagnosis is right, wrong, or out of date

### 3.1 Confirmed

1. **Beliefs are per team.** `tacticalBeliefFor(p)` (`:17374`) caches one belief per team (`tacticalBeliefs[team]`, refreshed every 0.35 s).
   - **New finding.** The cache key is the team, the death count and the plant state, but the value is built with the *first caller's* perceived bomb clock (`this.perceivedBombRemaining(p)`, `:17403`). Every teammate then reads that player's clock estimate. This breaks the "cache only what the key determines" rule in `AGENTS.md`.
2. **No individual multi-step planner.** A player picks a label and a destination each think. The only sequenced behaviour is the two behaviour trees and the utility-preparation phases.
3. **Learners are per team or global** (`routeLearner(team)`, `movementLearner(team)`, `teamLearners[team]`). In-match per-player memory exists only as `p.patterns`, `recentDeathSpots` and `p.intel`.
4. **Team controllers act through players.**
   - `updateExecute()` (`:6410`) assigns lineups and starts throws itself:
     - `assignSmokeLineup` at `:7060` and `:7376`;
     - `workSmokeLineup` at `:7079` and `:7330`;
     - `throwUtility` at `:7116`, `:7152`, `:7583`, `:7608` and `:7775`.
   - `updateRetake()` (`:7813`) does the same at `:8052`.
   - This is the "disguised central controller" the PDF warns about.

### 3.2 Wrong or out of date

- **`goal` is not set by team methods.** Its 21 writes sit in 10 methods, all in the player's own update (`decide`, `move`, `objective`/`completePlant`, the post-round steps, `fire`, `settleHoldCorner`). `updateExecute`, `updateRetake` and `reassessTacticalOpportunity` never write it.
- **`decision` already has one owner**, and **`tacticalChoice` is written only in `decide()`, its helper `selectTacticalApproach`, and round setup.** The roadmap's claim that `executeGoal` also writes it is out of date.
- **Commitment, inertia and multi-rate scheduling exist** (P10, P17, P18, P20, P22). The PDF proposes building them; they only need extending to plans.

### 3.3 Newly found gaps the PDF did not name

5. **Acceptance is a feasibility check, and the dispatcher accepts on the player's behalf.**
   - `syncPlanParticipation` accepts a task when the player is alive, not channelling, not carrying the bomb for a utility task, has a spare grenade and is not in a duel (`:1169–1174`).
   - If the player has not accepted yet, `updateExecute` calls `acceptOrRejectCoopTask(…, true, …, "Accepted on dispatch")` (`:7014–7022`); the retake path does the same (`:8037–8041`).
   - Nothing about the player's beliefs, personality, current commitment or a better opportunity enters the choice.
6. **Non-utility tasks never progress.** Both controllers skip any task without `utilityKind` (`:6969`, `:7985`). `trade_support`, `flank_pinch`, `lurk_hold`, `defuse_stick`, `defuse_cover` and `retake_corridor` are created and accepted, then stay `accepted`. On 2026-12-14 this was measured as 0% retake coordination and 75% retake trickle.
7. **Cleared space is shared instantly; contacts are not.**
   - `perceive()` stamps each player's field of view straight into the team's clearance grid (`tacticalClears[p.team]`, `:23899`).
   - Contacts reach team memory only when a report is delivered (`:11999–12016`, 0.12–1.27 s later).
   - So the team belief mixes two information rules.
8. **The T approach choice skips its episode draw.** When `tacticalScores` is supplied (the T default), `chooseLiveApproach` returns plain argmax (`selectLivePosition`, `fpsLiveBrain.ts:133–160`). The Gumbel draw at `:249` is never reached. This is `RM-P0-2`, still open.
9. **Ten brains, one temperament.** `fpsAbilityUnit` returns 0.5 for `composure`, `concentration`, `resilience`, `stamina` and `adaptability` (`fpsSkillProfile.ts`), and `FpsLiveSimulation.skill()` overrides only `consistency`. This is `RM-P1-3`, still open.
10. **Many writers per field, all inside the player's own update.** A writer inventory over `fpsLiveSimulation.ts` (assignments to actor fields, grouped by enclosing method) finds:

    | Field | Writes | Methods |
    |---|---|---|
    | `watchPoint` | 46 | 9 |
    | `peek` | 35 | 15 |
    | `path` | 28 | 12 |
    | `retreatUntil` | 27 | 11 |
    | `aimFocus` | 22 | 14 |
    | `goal` | 21 | 10 |

    The problem is not a central controller writing positions. It is that no single plan decides which of those writers is in charge at a given moment. That is why the 2026-12-14 baseline saw 344 approach replacements against 14 arrivals and 30.75 goal reversals per round.

**Baseline to re-measure.** The 2026-12-14 numbers come from Fontessa, seeds 101 and 202, 8–12 rounds, before the 2026-12-16 increments:

| Measure | Value |
|---|---|
| T approaches replaced vs arrived | 344 vs 14 |
| Quiet goal changes per minute (T / CT) | 9.67 / 7.21 |
| Goal reversals per round | 30.75 |
| T coop abandonments | 27 of 32 commits |
| Retake coordination | 0% |
| Retake trickle | 75% |
| Flash-to-entry | 2,967 ms |
| Live step time (p50 / p95 / max) | 5.19 / 41.4 / 310 ms |

Phase 0 re-records them.

---

## 4. Design: ActorBrain in this codebase

### 4.1 Rules the design keeps

- **Evolve, don't rewrite.** `reference-scenarios/ROOT_CAUSE_ANALYSIS.md` reaches the same verdict. Existing scorers, episodes, contracts, RNG streams and physics stay.
- **The two contracts stay authoritative.**
  - Actor state with one owner (`yaw`, `crouch`, `channel`, `throwLock`, `watchPoint`) still changes only through `fpsLiveSimulationCore.ts`.
  - Team plans still change only through `commitTeamPlan`, `reviseTeamPlan`, `abandonTeamPlan` and `repairTeamPlan`.
- **Lawful information only.** A brain reads only:
  - its own perception and memory;
  - comms and the blackboard once heard;
  - public facts (kill feed, alive counts, plant announcement);
  - static map geometry;
  - whatever the owner rules is radar-equivalent (Q2).
- **Determinism and order independence.** Draws go only through `SimRngStreams.decision` and decision episodes. Caches are keyed by everything they read.
- **Nothing is built during play.** The planner works on small fixed arrays. Heavy surveys stay in freeze-time jobs.
- **Map-agnostic.** Candidates come from the nav graph and generated spots, never from map IDs.

### 4.2 Who owns what after the change

| Component | Owns | Stops doing |
|---|---|---|
| `FpsLiveSimulation` | Time, physics, damage, rules, perception delivery, comms delivery, validation of intents, plan bookkeeping | Assigning lineups, starting throws and accepting tasks for players |
| `ActorBrain` (per player) | Belief, goal, plan, commitment, task acceptance, plan health, in-match experience | — |
| Caller (an actor) | Proposing team plans through the existing transactional API | Nothing; already an actor |
| Team plan and blackboard | Offers, dependencies, reservations, repair | Dispatching players |
| `fpsLiveSimulationCore.ts` | Actor state with one owner, traces, caches, RNG streams | — |
| Mechanics (move, aim, gunplay, utility physics, BTs) | Carrying out the current plan step | Choosing destinations on their own |

### 4.3 The brain's state

Most of what a brain needs is already on `LiveActor`. The new state is small, lives on the actor (`p.brain`) and is created at round start, never mid-round:

```ts
/** Per-player cognitive state. Pure data; behaviour lives in fpsActorBrain.ts. */
interface ActorBrainState {
  /** Personal belief, rebuilt only when this player's evidence signature changes. */
  belief?: { signature: string; until: number; value: LiveTacticalBelief };
  goal?: ActorGoal;
  plan?: ActorPlan;
  health: ActorPlanHealth;
  /** Bounded in-match experience (this round and earlier rounds of the match). */
  episodes: ActorEpisode[];
}

interface ActorGoal {
  kind: 'take_space' | 'hold_watch' | 'trade' | 'support_task' | 'plant' | 'defuse' | 'retake'
      | 'save' | 'lurk' | 'gather_info' | 'reposition' | 'recover_item';
  point?: FpsPoint;
  /** Set when the goal is an adopted team task. */
  task?: { planId: string; revision: number; taskId: string };
  why: string;
  since: number;
  /** Same semantics as tacticalChoice: ends only on relevant evidence (P18). */
  anchors?: FpsPoint[];
  relevance?: string;
}

interface ActorPlanStep {
  capability: ActorCapabilityId;
  args: ActorCapabilityArgs;
  expect: { seconds: number; risk: number };
  startedAt?: number;
}

interface ActorPlan {
  goalKey: string;
  steps: ActorPlanStep[];
  index: number;
  revision: number;
}

interface ActorPlanHealth {
  overdueSteps: number;
  failuresByKind: Record<string, number>;
  predictionMisses: number;
  lastReplanAt: number;
}
```

`tacticalChoice`, `commitmentEnd`, `decisionEpisode` and `evidenceRevision` remain the commitment machinery. The brain owns them rather than duplicating them.

### 4.4 The cycle, mapped to code that already runs

| Step | Today | After |
|---|---|---|
| Observe | `perceive()` on `senseInterval` | Unchanged |
| Interpret, remember | `observeIntel()`, `refreshEvidenceRevision()` | Plus the personal belief update (§4.6), keyed by the player's evidence signature |
| Reason, decide | `decide()` scoring plus the episode draw | Unchanged scorers. The output is a typed `ActorGoal` (a goal candidate can be an offered team task) |
| Plan | — | New planner. Runs only when the goal changes, the plan fails, or plan health says so |
| Act | The `decide()` cascade plus post-goal modifiers write `goal`, `path`, `watchPoint`, `peek` and so on | One step executor writes them through the core helpers. Modifiers become interrupts or plan steps |
| Evaluate, adapt | `commitmentEnd` reasons, stall detection | Plan health each think, episode recording at round end |

The tick loop keeps its current order: perceive, then decide, then act, with a rotated start. The PDF's "shared snapshot, then resolve all intents" is a larger physics change. It is deferred (§4.9).

### 4.5 Capabilities and the planner

**Capabilities.** These wrap the executors that already exist. Each declares preconditions and effects over a small symbolic state: `atPoint`, `angleCleared`, `utilityUp`, `teammateReady`, `enemyLocated`, `hasItem`, `onSite` and `clockFeasible`. Cost and risk come from the existing scorers: route seconds, `livePositionDanger`, `liveExpectedEngagement` and throw exposure.

| Capability | Existing executor |
|---|---|
| `travel` | `move()`, routes, `consumePath` |
| `clear_angle` | `clearPoint`, `cleared` |
| `hold_watch` | `watchPoint` via `resolveActorWatchPoint`, `holdAnchor` |
| `peek` | `p.peek` styles, `planLiveDuelStrafe` |
| `throw` | `utilityPreparation` plus the utility-preparation BT |
| `wait_for` | A blackboard dependency, bounded by the clock and plan health; never a fixed wait |
| `trade_follow` | `follow`, `tradeSwing` |
| `plant`, `defuse` | `objective()`, `setActorChannel` |
| `pick_up`, `hand_over` | `collectGroundEquipment`, `beginHandoff` |
| `call` | `radio`, blackboard claims |
| `escape` | `planLiveBombEscape`, save spots |

**Planner.**

- A bounded forward search: depth 4 or less, about 12 actions, a fixed array and no allocation in the hot loop.
- Ties break deterministically.
- Among plans of near-equal cost it picks with the player's open decision episode, so variety is calibrated by skill (`fpsDecisionTemperature`) and stays put until evidence changes.

**Guard against disguised scripts.**

- No plan is authored anywhere.
- Tests check that plans are built from effects.
- Two identical goals with different inventories, beliefs or teammate states produce different plans.
- A deliberate break that hardcodes a sequence fails the diversity test.

**Example.** Two Ts, same team call to take B:

- The one with a smoke and a cross-lane belief may plan: travel to a generated lineup, throw, travel to staging, wait for the flash task, peek.
- The one without utility may plan: travel to staging, wait until the blackboard shows the smoke up, entry peek.

Neither sequence exists in the code.

### 4.6 Personal beliefs

A player's evidence is the union of:

- its own memory: `p.intel`, its own sounds, its own clears and its own `p.patterns`;
- delivered team memory: reports it has heard;
- public facts;
- whatever the owner rules is radar-equivalent (Q2).

`buildLiveTacticalBelief` is already pure and takes its memory as input, so this is a change of input and cache key, not a rewrite.

- **Cost control.** Build the team's delivered layer once per 0.35 s as today. Build a personal belief only when the player's private evidence differs from it: the key is the player's evidence signature, and the player's own bomb clock is part of that key. The rest of the time the player reuses the team layer. This also fixes the cache-key bug from §3.1.
- **Interpretation.** The same evidence can be read differently:
  - how fast confidence fades comes from the player's information reading;
  - how much weight its own opponent memory gets comes from its tendencies;
  - how far a contact is projected comes from its game sense.

  These are bounded and documented, never mandatory actions.

This also covers `RM-P2-1` (merging first-hand beliefs) and the "split-brain freshness" concern: a player's own sighting stops lagging behind its team's delayed copy.

### 4.7 Team plans become offers

1. The caller commits or revises a plan through the existing API. Unchanged.
2. Tasks become visible to each player at that player's own `heardAt`. Today one shared `readyAt` is used.
3. Each brain scores the offered task as one goal candidate among its own. The value combines:
   - the task's value from the composition, plus the player's fit for it (coordination tendency, utility skill, agreement between the task's premise and its own belief);
   - minus the cost of dropping its current commitment.

   It accepts, defers ("after this trade"), or rejects with a reason. Feasibility stays a hard precondition (physics and game rules).
4. Rejections and failures go through `repairTeamPlan`, as today.
5. Every task kind completes from the player's plan step outcome: arrived and holding, traded, stuck the defuse, covered the defuse. This includes non-utility tasks.
6. `updateExecute()` and `updateRetake()` shrink to bookkeeping: release dependencies, keep clocks and repair. They stop calling `assignSmokeLineup`, `workSmokeLineup`, `throwUtility` and accept-on-dispatch.

This changes the Cooperative Planning Contract's §3 semantics from dispatch to adoption, which needs the owner's approval (Q4). Single ownership of `informationOrders`, stale-revision rejection and comms delays are unchanged.

### 4.8 Metacognition and experience

**Plan health,** checked each think, built on signals that already exist:

| Signal | Source |
|---|---|
| A step overdue against its expected seconds | `progressAt`, `stuckFor` |
| Repeated failure of the same goal kind or area this round | `commitmentEnd`, `recentDeathSpots` |
| A prediction miss: a believed pocket checked and found empty | The "forget where, not whether" rule already moves that belief |
| A dependency lost | Task rejected, failed or canceled |
| The clock no longer allows the plan | `resolveRetakeClockSlack`, objective lateness |

What it can do:

- trigger a replan;
- widen the belief's uncertainty;
- lower that player's confidence for that kind of play within the round (bounded);
- send a radio call.

Every end is recorded through `endTacticalChoice()` with a reason.

**Experience.**

- **In match:** bounded `episodes` per player (where it died and to what, which plays worked). They feed goal scores the next time a similar situation comes up. This is personal and lawful, and only what the player itself experienced.
- **Across matches:** off by default. Official matches keep frozen learners. Whether local learning books may keep per-player habits is Q5. The retired P8.3 map knowledge stays retired.

### 4.9 Deliberately not done

- **No LLM or external AI.** The PDF agrees.
- **No thread per player.** One brain update costs microseconds to a millisecond; the worker already offloads the simulation.
- **No snapshot-then-resolve tick for now.** Order effects are already mitigated by the rotated start and checked by reverse-seed tests. A full intent and resolution split touches every physics path. Revisit only if a measurement shows order bias.
- **No 30-file `intelligence/` tree.** The repository keeps flat `src/fps/fps*` modules. Five new modules are enough:
  - `fpsActorBrain.ts`: state and lifecycle;
  - `fpsActorBelief.ts`: evidence merge and signature;
  - `fpsActorCapabilities.ts`: wrappers with preconditions and effects;
  - `fpsActorPlanner.ts`: bounded search;
  - `fpsActorPlanHealth.ts`: metacognition.

  All pure (no Babylon, no DOM), like `fpsLiveCooperativePlan.ts`, with gates in `validate-design.js`.
- **No moving code into classes for its own sake.** The PDF itself warns that this changes nothing. Each phase must move authority.

---

## 5. Implementation plan

Each phase is shippable on its own. When approved, each one gets its own plan of five steps or fewer, a prompt-record entry with a baseline, focused property tests that fail on a deliberate break, `tsc -b`, the worker rebuild with `node --check`, and the Fontessa determinism probe. Phases 3–5 edit `decide()`, `updateExecute()` and `updateRetake()`. Make those edits sequentially, never in parallel.

### Phase 0: Baseline and authority map (read-only plus probe counters) · size S

- **What.**
  - Re-record the §3 baseline on the current tree (Fontessa, seeds 101/202/303).
  - Add probe counters for: which method last wrote `goal`/`path` each tick, and task status at round end by kind.
  - Commit the writer-inventory script as a design check.
- **Files.** `scripts/probe-decision-lifecycle.mjs`, `scripts/validate-design.js`.
- **Exit.** A baseline table in the prompt record. Each later phase compares against it.

### Phase 1: Individuality prerequisites · size S–M

Without these, ten brains would still think alike.

- **What.**
  - **`RM-P0-2`.** Route the T `tacticalScores` branch of `chooseLiveApproach` through the episode draw, and give `chooseDefensePosition`, `selectSmartDefenseHold` and `evaluateLiveTacticalOpportunities` the same treatment.
  - **`RM-P1-3`.** Derive `composure`, `concentration`, `resilience`, `stamina` and `adaptability` from each player's existing data. Which data is Q3.
  - Fix the five tendency keys the simulation reads but the v4 catalog does not define: `aggression`, `lurkTiming`, `tempoControl`, `tradeSupport` and `retakeCommitment`. `effectiveTendency` silently returns 0.5 for each (checked 2026-12-17).
- **Files.** `fpsLiveBrain.ts`, `fpsSkillProfile.ts`, `fpsLiveSimulation.ts`, `fpsLiveOpportunities.ts`, `fpsSpatialAwareness.ts`.
- **Tests (properties).** Choices vary across seeds at a fixed situation. Higher skill gives lower spread. Two players with different temperament differ in distribution, not by rule.
- **Risk.** Balance shift. The reviewers measure the bands.

### Phase 2: Personal beliefs · size M

- **What.** §4.6:
  - personal evidence signature and belief cache;
  - the player's own bomb clock in the key;
  - the team layer reused when there is no private evidence;
  - clearance sharing changed per Q2.
- **Files.** New `fpsActorBelief.ts`; `fpsLiveSimulation.ts` (`tacticalBeliefFor`, `perceive`, `inferRemainingOpponentLocations`); `fpsLiveTacticalMind.ts` (no logic change expected).
- **Tests.**
  - Two teammates with different private evidence get different beliefs.
  - An unseen, unheard event changes neither.
  - The cache result does not depend on which teammate asked first (fresh child processes).
- **Measure.** Belief builds per second and live step p95 against Phase 0.

### Phase 3: One writer for movement intent · size L · covers `RM-P0-1`

- **What.**
  - Introduce `ActorGoal` and `ActorPlan` with a single step executor that alone writes `goal`, `path`, `watchPoint` (through the core) and `peek` during live play.
  - The `decide()` cascade becomes the producer of goal candidates.
  - Post-goal modifiers become either interrupts that replan or plan steps.
  - Done in slices:
    1. wrap the existing cascade's output as a one-step plan, which changes no behaviour, to establish the single writer;
    2. convert the trade swing, bait switch and punish window to interrupts;
    3. convert hold anchor and micro shift to `hold_watch` step behaviour.
- **Files.** `fpsActorBrain.ts` (new), `fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`.
- **Tests.** A source-scan test that only the executor writes those fields during live play. Approach "arrived" ends occur. Goal reversals per round fall.
- **Risk.** The largest edit surface. Slice (a) must be behaviour-neutral by seed comparison.

### Phase 4: Team tasks become offers · size M–L · covers `RM-P0-3`

- **What.** §4.7:
  - per-player `heardAt`;
  - tasks scored as goal candidates, with accept, defer or reject plus a reason;
  - non-utility tasks completed from plan-step outcomes;
  - `updateExecute()`/`updateRetake()` stop acting through players.
- **Files.** `fpsLiveSimulation.ts`, `fpsLiveCooperativePlan.ts` (lifecycle helpers if needed), `fpsLiveBlackboard.ts`, plus the contract document.
- **Tests.**
  - Every task kind reaches a terminal status in a fixture.
  - With dispatch code removed (ablation), players still execute the plan.
  - Disagreement: a player whose belief contradicts the task's premise rejects more often, but not always.
  - Stale-revision rejection still holds.
- **Measure.** Retake coordination, retake trickle, flash-to-entry, coop abandonments.

### Phase 5: Multi-step planner · size L

- **What.** §4.5. Capabilities wrapping existing executors, and the bounded planner. Start where coordination is weakest: the T utility-then-entry and the CT retake staging-utility-breach. Then extend to holds, lurks and saves.
- **Files.** New `fpsActorCapabilities.ts`, `fpsActorPlanner.ts`.
- **Tests.**
  - Plans are derived from effects.
  - Different inventory, belief or teammates give different plans.
  - A planner given an impossible goal returns none and the brain picks another.
  - Planning cost per think stays under a fixed budget.
- **Risk.** Disguised scripts. The diversity test and break test guard it.

### Phase 6: Plan health (metacognition) · size M

- **What.** §4.8 signals and responses, all ending through `endTacticalChoice()`.
- **Files.** New `fpsActorPlanHealth.ts`, `fpsLiveSimulation.ts`.
- **Tests.**
  - An overdue step triggers one replan, not a loop.
  - A repeated death at the same spot lowers that play's score within the round (direction test).
  - Quiet thinks with no new evidence never replan.

### Phase 7: Personal experience · size M

- **What.** In-match `episodes`. Cross-match only per Q5.
- **Files.** `fpsActorBrain.ts`, the learning report schema if Q5 allows (versioned, optional field).
- **Tests.** Experience only from lawful events. A bounded effect size. Official frozen books unchanged.

### Phase 8: Qualification · reviewers (CHECK §24 B, D, F)

Full `check:game` against the 140-name baseline, break tests, determinism, step cost on a quiet machine, and the owner's bands:

- T win 42–56%;
- post-plant T win 50–60%;
- CT post-plant saves 5–10%.

---

## 6. How to tell the players are actually smarter

The PDF's validation list, as property tests under the `AGENTS.md` rule (test directions, invariants and distributions, never one pinned decision):

| PDF test | Concrete check |
|---|---|
| Same situation, different personalities | Distributions of goal and plan differ across many seeds; no personality forces an action |
| Different information, same attributes | Two players with different private evidence choose differently; the same evidence gives the same distribution |
| Unexpected teammate death | The dependent plan replans within one think of hearing it; others keep their goals unless relevant |
| Failed cooperative plan | `repairTeamPlan` runs; players adopt the repaired tasks; no orphaned `accepted` tasks |
| Wrong enemy prediction | A checked empty pocket moves the belief; the same pocket is not rechecked in a loop |
| Comms unavailable | With delivery disabled, players still act from personal beliefs |
| Repeated failure | Bounded drop in that play's choice rate within the round |
| Unseen scenario | Reference scenarios run without scenario-specific code (`validate-reference-scenarios.mjs`) |
| Central overrides disabled | Ablation of dispatch code: plans still complete |
| Same seed and inputs | Byte-identical replays; order independence in fresh child processes |
| Long run | Step p95 and memory stable over a full match |

Each new test must fail on a deliberate break of the logic it guards.

---

## 7. Expected effect, honestly

**Should improve, measurably:**

- goal reversals and approach replacements (Phase 3);
- retake coordination, trickle and flash-to-entry (Phases 4–5);
- round variety across seeds (Phase 1);
- coop abandonments (Phases 4 and 6);
- teammates reacting differently to the same call (Phases 1–2).

**Will not improve from this work:** aim, recoil, counter-strafing, traversal, reaction physics and the Fontessa perch and boost defects. Those belong to Stage C and Stage E. The roadmap's `RM-P1-4`, `RM-P1-5` and `RM-P3-1` stay separate.

**Balance.** Expect movement in both directions. The last measured balance was out of band in both directions, depending on the sample (75% T on 2026-12-10, 33% T on 2026-12-14). Treat every phase as balance-relevant.

---

## 8. Risks

| Risk | Mitigation |
|---|---|
| Step cost: ten beliefs and a planner | Signature-gated personal beliefs, planning only on goal change, fixed arrays, measurement in each phase |
| Determinism and RNG streams | Decision stream and episodes only; replay and child-process checks every phase |
| Behaviour reaches official matches | The official engine runs the same simulation. New allocations pick up changes at the next worker image rebuild. Rebuild only after the reviewers qualify a phase |
| Disguised scripts in the planner | Effect-derived plans, diversity tests, break tests |
| Large edits to a 39,428-line file | Sequential edits only, line-count check, `tsc -b` after each |
| Contract drift | Update both contract documents in the same increment that changes semantics |
| Overlap with other in-flight AI work | Treat RM-P0-1/2/3, P1-3 and P2-1 as these phases; do not run them separately |

---

## 9. Decisions only the owner can make

1. **Direction.** Approve ActorBrain as the vehicle for `RM-P0-1`, `RM-P0-2`, `RM-P0-3`, `RM-P1-3` and `RM-P2-1`, in the phase order of §5? Should other `decide()` work pause while Phases 3–5 run?
2. **Teammate sight (radar).** In CS2, enemies a teammate spots appear on everyone's radar at once. Today the engine delays contact reports by 0.12–1.27 s but shares cleared space instantly. Options:
   - (a) treat spotted enemies and cleared space as radar: instant, public within the team;
   - (b) keep reports delayed and make clears delayed too;
   - (c) keep today's mix.

   **Recommendation: (a).** It is the real game rule. Personal beliefs then differ through hearing, memory, attention and interpretation, not through hiding the radar.
3. **Mental channels.** The v4 rule says execution channels derive from the six attributes. Composure, concentration, resilience, stamina and adaptability currently map to none and sit at 0.5. Options:
   - (a) derive them from the four personality dimensions;
   - (b) derive them from attributes;
   - (c) a mix.

   **Recommendation: (c).** Composure and resilience from temperament; concentration and stamina from attributes; adaptability from reassessment.
4. **Task acceptance.** May a player decline or defer a caller's task on preference and belief, not only on feasibility? This changes the Cooperative Planning Contract from dispatch to adoption. **Recommendation: yes,** with the caller's leadership and the player's coordination raising acceptance.
5. **Learning across matches.** Per-player experience:
   - (a) in-match only;
   - (b) also persisted in local learning books;
   - (c) also official.

   **Recommendation: (a) now, (b) later.** Official stays frozen.
6. **Checks per phase.** The recent increments skipped checks at the owner's request. These phases change who decides, so I recommend at least the minimal check plus the focused tests, the determinism probe and the Phase 0 metrics comparison for each phase.

---

## 10. First increment if approved

Phase 0 and the T-approach half of Phase 1 (`RM-P0-2`), in five steps:

1. Record the baseline on the current tree: probe, scorecard and determinism; Fontessa, seeds 101/202/303.
2. Add the goal/path writer and task-terminal counters to the probe; commit the writer-inventory check.
3. Route `chooseLiveApproach`'s `tacticalScores` branch through `selectFpsEpisodeOption` with the existing `episodeSeed`. Keep momentum, saturation and crowding as score terms.
4. Add a property test: at a fixed situation, approach choices vary across seeds; with the episode held, the choice is stable across quiet thinks. Break-test it.
5. `tsc -b`, the worker rebuild with `node --check`, the focused test, the determinism probe, and a before/after comparison in the prompt record.

- **Files:** `scripts/probe-decision-lifecycle.mjs`, `scripts/validate-design.js`, `src/fps/fpsLiveBrain.ts`, one new test, `dist-worker/fps-engine.mjs`.
- **Likely breakage:** seeded fixtures that pin a T approach, and approach-diversity metrics in the scorecard.
