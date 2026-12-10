# GUNPLAY_PROMPT.md — Combat perception, trigger control and organic gunplay

**Primary implementation agent:** GPT-6.2 High (Sol). **Independent calibration reviewer:** Gemini Neon High, in a separately approved review batch. **Scope:** P36–P45 of `CHECK.md`, integrated with P1–P35. **Execution:** after the accepted core decision, Neon infrastructure and movement baselines and Sol's general behavioral review, or earlier only if an approved prerequisite requires it. Do not assume any preceding stage has finished.

**Scope and precedence:** `AGENTS.md` is the authoritative repository handoff and owner-rule dictionary; this prompt package does not modify it. The master backlog is `CHECK.md` (P1–P45). Detailed movement implementation lives in `MOVEMENT_PROMPT.md` (P25–P35), and detailed gunplay implementation lives in `GUNPLAY_PROMPT.md` (P36–P45). Read these specifications for interface dependencies, not as evidence of completed work. The latest applicable owner decision and approved implementation plan control. An assigned domain is not permission to rewrite other domains or bypass AGENTS.md's approval workflow. Keep documentation of actual engineering work in the applicable handoff records under the existing repository rules.

## 1. Mission and authority

Act as a principal game AI, combat simulation, motor-control and verification engineer. The owner observes that bots frequently appear to use a single tap and immediately know their opponent has died. The goal is to remove apparent scripted certainty and make firing, aiming, confirmation, target transitions and disengagement feel like autonomous competitive FPS game behavior. Preserve the spectator-only esports manager. Use CS2 as the primary game reference, not an excuse to import unrelated mechanics.

Read `AGENTS.md`, `CHECK.md`, `CLAUDE_PROMPT.md`, `NEON_PROMPT.md`, `MOVEMENT_PROMPT.md`, `SOL_PROMPT.md`, this file and the applicable current handoffs, source and tests. Identify the exact current revision and the accepted changes from prior agents. The prompts are not evidence of completed work. Do not overwrite concurrent changes, change protected contracts, deploy or promote learning artifacts. Before application edits, follow AGENTS.md: propose at most five steps, exact files, likely breakage and checks, then wait for owner approval for each coherent batch. After approval implement and verify confirmed gaps, not just a report. Classify each proposal KEEP / ADD / REMOVE / CHANGE / UPGRADE / CONSOLIDATE / REJECT. Challenge this specification and previous implementations; justify alternatives by evidence.

**Key distinction:** the engine can resolve a shot, HP and death immediately, but the bot's subsequent decisions must be conditioned on the information actually available to that player. Do not delay real damage or death, falsify public information, add arbitrary accuracy penalties, enforce extra bullets after kills, prescribe firing distributions or force a mandatory tactical sequence. A legitimate one-tap kill must remain possible.

## 2. Repository-specific safeguards and historical leads

Read the latest applicable records in AGENTS.md before changing the named systems. In particular:
- `docs/fps-fontessa-and-tactical-ai-20261207.md` — organic cadence, moving crosshair, post-kill unlock.
- `docs/fps-polish-xray-barrel-and-comms-20261207.md` — reaction/anticipation, held-object intel and truthful communication.
- `docs/fps-headshot-recording-20261206.md` and `docs/fps-feel-and-models-20261205.md` — lethal/nonlethal audio, shot/display clock, draw timing.
- `docs/fps-rotation-hold-vision-camera-20261205.md`, `docs/fps-bot-decisions-20261205.md` — anatomical visibility, punishing unaware opponents, turn-away reaction and lawful comms.
- `docs/fps-adaptation-and-bot-choice-20261203.md` — chosen aim point, calibrated hit estimates, actual trace volumes and current player-choice contracts.
- `docs/fps-free-movement-playbook-comms-evaluator-20261130.md`, `docs/fps-gameplay-gunplay-aim-polish-20261120.md`, `docs/fps-aim-utility-server-scale10-20261117.md`, `docs/fps-fontessa-gunplay-signs-hud-20261116.md` and the current movement, official engine and player architecture records referenced in AGENTS.md. Resolve actual paths and latest decisions, not just the historical filenames.

| Existing documented rule | Treatment |
|---|---|
| Manual crosshair and real shot traces | Keep actual hand-moved aim and calibrated spread/hit geometry; no hit-result aim correction, head-lock or snapped aim. Latest chosen head/collar/chest evaluation supersedes older `liveAimZone`/`HEAD_REACH` rules. |
| `handleReactionWait`, `updateDuelAimAndFire`, `p.acquired`, `p.reaction`, `passiveCrosshairHit` | Preserve ready-held-angle behavior; do not double-count acquisition/manual aim/recognition delays or let `decide()` reset active engagement reaction. |
| Physical recoil, `liveSprayOffset`, `sprayAnchor`, learned pull-down | Preserve existing weapon-specific physical mechanics and active-spray manual control; do not restore continuous automatic tracking or recoil compensation. Preserve aim punch and recovery. |
| Active firing string vs nonzero `sprayIndex` | Transfer only a genuinely active spray; recovery after release is not a live spray. Neither target switch nor target death grants a free recoil reset. |
| Weapon equip, draw, reload, bolt/scope and ammo clocks | One weapon owner, actual readiness and game rules. Preserve handoff, utility preparation/release and channel constraints. |
| Existing cadence and distance preferences | Audit actual latest organic cadence, historical mid-range learner, pistol/SMG pacing and post-kill unlock. No blind replacement; challenge rigid tactical overrides where evidence supports continuous evaluation. Physical weapon limits remain hard. |
| Headshot impact sound | Owner-approved distinct lethal/nonlethal sound and recipient routing remain intact. A lawfully heard distinctive lethal cue may legitimately confirm death after modeled recognition; do not hide it or pass its internal `lethal` flag directly to a decision. Verify source identity, audibility, temporal delivery and ambiguity. |
| Public kill feed and confirmed deaths | Preserve legitimate public roster/death counts, score, round progression and display. Determine current game information policy; do not invent concealment or withhold real game-visible information. Model consumption/attention where justified, not a false global death delay. |
| Movement and crouch mechanics | Keep actual velocity, stance, `stillSince`, `liveShotSpeedLimit`, `moveSkill(p)`, airborne/landing rules and movement-prompt integration. Crouching into a spray does not reset settled state under the documented contract. |
| Display-clock and hit feedback | Keep `lastShot`, `sprayIndex`, tracers, trigger animation, death poses, audio and snapshots synchronized. Public observer knowledge can be richer than bot knowledge; do not use observer-only data for AI decisions. |
| Identity, learning and determinism | Preserve six attributes, four personality dimensions, 54 combinations, 540 descriptive identities, fixed roster positions/dynamic jobs, decision-only tendencies, private DNA, frozen official learners, append-only lineages and report/replay/version compatibility. No new gunplay attribute or specialty. |

**Historical leads, not current findings:** A November 21, 2026 snapshot of `fpsLiveSimulation.ts` had `confirmedDeaths.add(victim.id)` inside damage resolution, target retention consulting that set, and per-shot `fire()` logic recomputing cadence with distance overrides (`d < 16` sustain, `d > 30` burst, a middle-range learner). It also had code paths using exact enemy HP in some decision/report logic. These are audit targets only: December 7 organic cadence and post-kill changes may have superseded them. A global death set or a trace ignoring dead hitboxes is not intrinsically a bug; investigate its readers and timing, and distinguish public truth, physical simulation, statistics and private bot cognition. Do not delete correct physical filters or public information. The source snapshot and handoff review did not establish the current root cause.

## 3. Stage G0 — Diagnose the actual tap-dominated behavior

Inspect the actual gunplay pipeline, not just documentation. Start with `fpsLiveSimulation.ts`, `fpsLiveGunplay.ts`, `fpsLiveBrain.ts`, `fpsLiveTiming.ts`, `fpsLiveActorTypes.ts`, aim, perception, communication, equipment, movement and weapon definitions, official worker, replay, learner and renderer paths. Locate `fire()`, `damage()`, `confirmedDeaths`, target acquisition/retention, `shotCommitUntil`, `targetCommitUntil`, `nextShot`, `lastShot`, `sprayIndex`, `p.burst`, `learnedCadence`, `computeDuelCommitment`, trigger/release behavior and any renamed equivalents.

Build an ownership and data-flow map: observation → target hypothesis → aim/settle → firing policy → motor input → shot eligibility → trace → damage/death → cues → player observation/recognition → motor adjustment → target change. Inventory per-tick/per-shot/per-poll operations, cache/clock ownership, RNG draws and state writers. Trace hidden HP, exact damage, armor, death flags, target list filters, actor references, learner inputs, kill counts, public feeds and emitted cues to every decision consumer. Separate physical collision and scoring/statistics from what the AI knows.

Establish paired reproducible seeds, map/engine/worker version, settings and baseline tests. Record full engagement traces including first shot, trigger press/release (or current proxy), cadence choices, weapon eligibility, actual hits, legal feedback availability, recognition, target switches, movement and cancellation reasons. Capture spectator first-person and third-person examples. Determine how much apparent tap fire is from genuine first-shot lethality, weapon mix, aim/accuracy, target duration, short burst cancellation, per-shot reselection, immediate death state consumption, weapon constraints, legitimate feedback, round-end cleanup, movement interruption or display artifact. Report denominators and separate mechanisms. Do not reduce accuracy, increase lethality or inflate shots to disguise the actual cause.

## 4. P36 — Perceived combat state versus actual combat state (Critical)

Establish the boundary between authoritative world truth and player knowledge. Reuse the existing lawful intelligence/perception framework, not a duplicate combat brain.

| Data | Correct ownership |
|---|---|
| Actual HP, exact damage and armor, resolved hits/death, physical body and weapon state | Simulation truth; physical resolution, game rules, stats and privileged diagnostics. Not automatically available to opponent decisions. |
| Own ammo, equipment and physically available feedback | Player knowledge according to the rules. |
| Visible target, impact, disappearance, death pose and audible cues | Observations with source, simulation timestamp, uncertainty and lawful availability. |
| Public kill feed, roster events and scoreboard | Public information according to actual game rules; preserve the feed and official outcome. |
| Teammate reports | Available after existing communication delivery. |
| Estimated remaining opponent condition and elimination confidence | Inference, never exact privileged state unless legally disclosed. |

Audit AI code for direct or indirect leakage through lists, target-object references, exact HP-based scoring, cached target data, damage reports, `confirmedDeaths`, learner inputs and event timing. The absence of a target from a live-actor search is not itself perceptual confirmation. Do not keep dead hitboxes active or fabricate a surviving actor. Store or reuse a lawful last observation when needed. Maintain consistent round reset, identity and provenance; do not duplicate P11 memory.

## 5. P37 — Kill confirmation and uncertainty (Critical)

Physical hit and elimination resolve immediately. Player recognition and motor response are separate from that truth and should reflect available evidence and existing timing mechanisms. Evaluate visible death cues, distinctive lawful audio, public feed, teammate reports, ambiguous impact, occlusion and loss of contact. Some clear confirmations can be recognized promptly; uncertain cases may retain an existing firing intention, stop without confirmation, or reevaluate. False assumptions and later correction should be possible through perception rather than a forced mistake system.

Do not implement a global post-kill fire timer, mandatory extra bullet count, hidden-state-triggered random release delay or fixed probability of overfire. When an automatic trigger is already held, later eligible shots may naturally occur before a stop command becomes effective. With a released trigger, a semiautomatic single press, immediate legal confirmation, no ammo, a weapon cooldown or round termination, there may be no additional shots. Apply actual game/weapon constraints. No continued tracking of an unseen or dead body using privileged coordinates.

Illustrative timing only: at 100 ms between shots, a lethal shot at 200 ms and recognition plus motor release totaling 220 ms would release at 420 ms; an uninterrupted automatic sequence could emit at 300 and 400 ms. If release occurs before the next eligible shot, no extra shot occurs. Define equal-timestamp ordering explicitly. Do not hardcode these numbers, add a second human reaction model, or make extra shots the objective. Compare distributions and actual confirmation pathways.

## 6. P38 — Persistent trigger control (Critical)

Audit current firing strings and trigger ownership before introducing state. Prefer extending existing execution fields. Distinguish combat intent, fire-policy selection, motor press/hold/release, physical weapon cadence, hit resolution, perceived feedback and motor adjustment. A rescore or a hit callback must not automatically choose another firing mode or reset the trigger. The physical weapon should emit only eligible shots according to its actual action and cadence. Semi-auto requires legitimate presses; automatic held input and genuine burst mechanisms use their own rules.

One authoritative trigger writer (or a clearly owned input interface); tactical and movement systems propose changes and physical rules can invalidate input. Damage resolution must not directly rewrite a shooter's intention using privileged outcomes. Keep game progression, equipment, reload, scope/cycle, ammo, utility, defuse, death and reset authoritative. Preserve or suspend higher tactical intention separately from the motor action. Do not create a competing controller or add latency to shot generation merely to simulate thinking.

Trace every press, eligible shot, suppressed shot and release with reason. Retain real recoil and active firing history. If an existing firing string already satisfies these goals, prove it and repair the deficient consumers instead of replacing it.

## 7. P39 — Organic firing cadence (Critical)

Evaluate single tap, repeated taps, short/repeated bursts, extended bursts, sustained automatic fire and interrupted sprays where supported by the weapon. Distinguish cadence chosen at the start of a firing episode from actual duration truncated by physical constraints, lost contact, feedback or changed intention. A one-shot engagement is not necessarily a one-tap policy. Audit per-shot cadence recomputation and RNG consumption against P17–P24. Do not reroll substantially unchanged choices every shot unless this is an intentionally calibrated part of execution.

Consider current equipment, ammo, actual recoil/recovery, movement/stance, perceived target conditions, confidence, individual preferences, pressure, current commitment and perceived previous-shot effects. Reuse existing scoring and learned cadence; avoid duplicate costs, rigid distance overrides or new skill gates unless a legitimate physical rule. Compare alternatives in context. Do not make all rifle bots spray, all pistols tap at one arbitrary distance, or prescribe a target percentage of each cadence. Legitimate precision taps and short strings must remain.

## 8. P40 — Natural combat imperfections (High)

Audit existing manual motor, attention, uncertainty, pressure and decision models for premature kill assumptions, delayed recognition, over/undercommitment, recoil misjudgment, overshoot/undershoot, tracking error, delayed attention, premature trigger press, excessive settling and mistaken damage assessment. These are possible emergent outcomes, not a mandatory list of mistakes. No forced random miss, hidden-state-dependent mistake injection, artificial jitter or accuracy reduction to manufacture realism. High skill improves competence and consistency without eliminating all uncertainty. Use bounded existing channels and calibration; do not count pressure or error twice.

## 9. P41 — Continuous recoil and spray individuality (High)

Preserve the physical weapon recoil, spread and trace model. Audit individual compensation, active spray anchor, motor correction, press/release and recovery, interrupted strings, target transitions, actual firing history and movement/aim integration. Distinguish camera view punch from physical shot direction, and avoid double compensation or per-shot hidden corrections. Reuse existing learned pull-down/derived execution channels; decision-only tendencies do not directly change spread/damage/recoil/reaction. Test continuity across release, reacquisition, switch, missed shot, occlusion and physical weapon reset. Preserve the documented active-spray versus recovering-index distinction and no continuous tracking during active spray unless an explicitly approved physical-policy change is supported by evidence.

## 10. P42 — Target transitions and combat attention (Critical)

Distinguish detection, recognition, attention reallocation, manual motor adjustment, evaluation and execution. They may overlap and reuse existing clocks; do not add six serial delays. A target change cannot grant perfect awareness of a second hidden actor or reset recoil/aim without cause. Use lawful observations and memory, proper visibility/occlusion, actual aim and legitimate feedback. Review selection and engagement exit around kills, ambiguous disappearances, multiple visible contacts, target reacquisition and disengagement. Preserve passive held crosshair readiness, existing reaction policies and moving/stationary aim focus contracts. Delayed recognition does not imply the bot should always keep firing or always wait before responding to a different visible contact.

## 11. P43 — Weapon-specific gunplay identity (High)

Inventory every enabled weapon's physical trigger/cycle and existing simulation rules. Audit rifles, SMGs, semi-auto pistols, automatic pistols, burst-fire modes, bolt-action/scoped rifles, shotguns and machine guns where present. Verify supported firing patterns, actual ammo/cycle/reload/draw/scope eligibility, recoil recovery, movement and stance compatibility and physical hit resolution, including multiple pellets where modeled. Do not assume all weapon types support all inputs or silently redesign damage, rate, armor, penetration or accuracy. Where a weapon contract is deficient, present the measured evidence and seek approval for a mechanical change. Behavior should respect the actual equipment rather than generic fire logic with different damage numbers.

## 12. P44 — Individual gunplay expression (High)

Preserve the current identity system. Seek emergent differences in precision-oriented, burst-oriented, sustained-fire-oriented, composed, impatient, mechanically fluid, hesitant, economical, adaptive or uncertain behavior. These are descriptive observations, not new specialties, player classes or manager-facing attributes. Existing attributes and derived execution channels govern competence; tendencies/preferences and context influence choices. Two players with equivalent Rifling can differ in timing and firing choices without directly modifying physical damage or spread through personality. Analyze matched contexts, not raw kill totals or role labels. Preserve frozen official learning; no unauthorized persistent updates or promotions.

## 13. P45 — Gunplay telemetry and professional calibration (Critical)

Extend existing bounded opt-in diagnostics and scorecard without changing decisions or RNG draws. Keep privileged trace truth private and official reports aggregated. Report exact numerators, denominators, sampling windows, contexts, seeds and definitions. Suggested metrics:

| Metric | Interpretation |
|---|---|
| Single-shot engagements and selected tap share | Separate actual shots from selected cadence and forced truncation. |
| First-shot lethal share and first-shot hit share | Distinguish accurate one-taps from premature releases. |
| Firing-string length, shots per engagement, inter-shot and inter-string intervals | Distribution by weapon, context and interruption reason. |
| Shots after lethal impact | Conditional on already active trigger, legal next-shot opportunity, remaining ammo and round state; never target a minimum. |
| Death-to-cue availability, cue-to-recognition and recognition-to-release | Measure separate intervals including unconfirmed/censored cases; no double counting. |
| False kill assumptions, mistaken releases, reacquisition | Observable inference errors and subsequent correction; not necessarily failed decisions. |
| Release reasons, eligible/suppressed shots and reselections | Find accidental cancellations and per-shot policy churn. |
| Target transition and aim acquisition latency | Differentiate legal knowledge, cognition and motor execution. |
| Spray transfer/continuation, recovery duration and residual recoil | Mechanical continuity. |
| Crosshair overshoot/undershoot, alignment and manual aim error | Execution quality. |
| Time to first damage and elimination, survival and objective outcomes | Contextual performance, not sole optimization target. |
| Cadence diversity by player, attribute and weapon; movement/stance at shot | Identity, competence and movement integration. |
| Information-isolation failures, RNG and step p50/p95/p99 | Mandatory integrity plus runtime impact. |

Where pro demos are available and approved, use the existing demo workflow (including `@laihoe/demoparser2` if supported). Compare context-stratified shot timestamps, firing strings, recoil/aim proxies, view movement, hit/kill times, velocity and stance. Distinguish directly observable data from inferred trigger input, attention and subjective intent. Do not infer that every shot after death is intentional, or compare unlike weapons and engagement definitions. Use multiple matches, held-out samples and uncertainty; do not copy exact coordinates, target a fabricated pro distribution, train on private opponent state, or automatically promote new learner weights. If data is unavailable, label professional calibration open and use approved controlled fixtures. Keep outcome truth for evaluation separate from the decision-time information and do not leak evaluation labels into live policy.

## 14. Acceptance tests and cross-domain integration

Use strict physical and information-boundary invariants; stochastic behavior is tested through directional properties and distributions across seeds. Before each approved change establish tolerances and baseline metrics. Include:
- **Information isolation:** paired cases with identical bot observations, available public information, own state and RNG but different hidden opponent HP/death/armor; before a lawful distinguishing cue, compare the decision/trigger commands, not world outcomes. Mask or match legitimately different feedback for this controlled test. Verify behavior may diverge after the cue. Do not disable real death resolution or public feed in live gameplay.
- **Nonlethal vs lethal feedback:** legal visible/audible distinctions, obscured impact, lost contact, delayed report, independently observed death, public confirmation and mistaken perception. No direct hidden truth access and no blanket delayed public roster.
- **Ongoing automatic input:** controlled legal held-trigger fixture; verify eligible shots follow mechanical timing even if resolution changes the hidden target state, subject to actual interruption and round rules. Compare with single press/released trigger, immediate confirmation, no ammo, reload, weapon change and round end. Never require stochastic bots to fire a fixed post-kill bullet count.
- **Cadence:** paired full-match/engagement distributions, including genuine one-taps, sustained and interrupted strings. Detect same-policy rerolls, draw/aim resets and changes to weapon mix that distort aggregate metrics.
- **Aim/recoil:** actual traced hit region and calibrated spread, parked crosshair, target transition, strafe/crouch/air/landing, active vs recovering spray, recoil continuity and legitimate reset. Use the actual command and drawn result, not a copied expected point.
- **Ownership:** duplicate event deliveries, simultaneous movement/weapon/utility/target changes, death cleanup, next round, legitimate round progression and post-round policy. No stale trigger or prepare flag and no conflicting writer.
- **Render/audio:** first/third-person and observer view show actual shots, trigger movement, tracers, recoil and death in the correct display-clock order; preserve existing lethal/nonlethal cue and routing. Diagnostics may expose truth to the owner but not the bot.
- **Determinism:** same revision/seed/inputs across supported speeds and source/worker/headless paths; instrumentation on/off identical gameplay. New revisions may legitimately differ; preserve historical replay/report contracts.

Integration: P11/P22 lawful information and evidence delivery; P17/P18/P19/P20/P21/P23 action lifecycle, attention, scheduling, commitment, single ownership and RNG; P16/P24 outcome evaluation and telemetry; P5 weapon suitability; P25–P35 movement/physics, route and animation. Use shared contracts rather than separate duplicated state. If Neon must alter geometry, scheduler or physical numerical model, document the required interface and coordinate an approved separate batch; Sol owns combat behavior and trigger/perception integration. No concurrent writers to large files.

## 15. Implementation stages

| Stage | Coverage | Exit condition |
|---|---|---|
| G0 | All, P45 baseline | Actual source/ownership audit; reproduce symptom; distinguish true one-tap, selection, confirmation and render causes. |
| G1 | P36, P37 | Lawful perception/confirmation boundary with matched-observation tests and real cue handling. |
| G2 | P38, P39, P42 | Persistent trigger/cadence/attention, no competing owners or accidental resampling, weapon timing preserved. |
| G3 | P41, P43 | Recoil and weapon-specific integration; validate existing physical constraints and propose any necessary mechanical changes separately. |
| G4 | P40, P44, P45 | Calibrated imperfections, identity and context-stratified telemetry; professional data where available. |
| G5 | All | Cross-domain source/worker/browser integration, independent numerical review, regressions and final qualification. |

These are dependency suggestions, not fixed behavior gates. Move a shared prerequisite earlier only through the approved implementation plan. Keep each batch reversible and independently verified. Compare accepted revisions, not moving targets.

## 16. Required deliverables and verification

Before editing: P36–P45 disposition matrix (source/function/line, current behavior, evidence, status, recommendation, alternative, dependencies, risks and acceptance criteria); information-provenance/trigger-ownership map; confirmed versus suspected root causes; reproducible baseline and initial plan (maximum five steps, exact files, likely breakage and checks). After approval, implement the agreed gaps. Record intentionally kept, rejected, deferred and blocked items. Do not claim work complete from a plan.

Follow AGENTS.md and current linked records. Use stable source snapshots, matched seeds and held-out seeds, externally bounded synchronous runs, targeted break-tests that pass before and after the mutation and fail for the intended reason during it, relevant root `npm run check:game` and `npm run build`, Web `tsc -b`, checked-in worker rebuild/syntax/source parity and browser verification as applicable. Respect owner pauses/skips; disclose unqualified runs and diagnose actual impact of baseline failures. Do not weaken tests or adjust score weights just to pass. Update the handoff and preventive rule when correcting a confirmed mistake; never fabricate a new completed record.

Final handoff: exact revision, changed files, current architecture, per-proposal status, preserved contracts, before/after distributions and videos/traces, commands/seeds, pass/fail/skip and mutation results, information-isolation and deterministic evidence, performance, rejected alternatives, integration dependencies and remaining limits. Give three practical owner verification steps. Suggested handoff `docs/fps-gunplay-uncertainty-review.md` (create only when work is performed, following repo conventions).

**Definition of success:** gunplay follows actual weapon input and lawful player perception rather than immediate privileged outcome knowledge. Legitimate one-taps remain; organic taps, bursts and sprays differ with context and player identity. Recognition, attention, trigger release, recoil and movement remain coherent. Neither forced overfire nor a higher spray count alone is success. Demonstrate the improvement with evidence and preserve game rules, current owner contracts and determinism.


## 17. Unified project sequencing and integration

| Stage | Primary agent / active prompt | Scope and handoff |
| --- | --- | --- |
| A | Opus 5.5 High — `CLAUDE_PROMPT.md` | P1–P24, Waves 0A–5. Establish shared lawful information, scheduling, selection, action ownership and diagnostics. Record movement/gunplay dependencies without silently expanding scope. Freeze the verified core revision and handoffs. |
| B | Neon High — `NEON_PROMPT.md` | Independently challenge the core computational architecture, especially P17–P24 and spatial/scoring foundations. Integrate and verify approved improvements. |
| C | Neon High — `MOVEMENT_PROMPT.md` | P25–P35, M0–M6: locomotion, real map geometry, traversal discovery, cooperative boosting, recovery, integration and calibration. Freeze accepted movement baseline. |
| D | Sol 6.2 High — `SOL_PROMPT.md` | Independently challenge the latest accepted core and movement implementations for behavioral consistency, team coordination, identity, learning and contextual movement. Resolve integration gaps in approved batches. |
| E | Sol 6.2 High — `GUNPLAY_PROMPT.md` | P36–P45, G0–G5: combat perception/confirmation, trigger lifecycle, organic cadence, attention, recoil/weapon integration and qualification. Freeze the verified combat baseline. |
| F | Neon High — scoped independent calibration review; Sol High — final integration review | Review P36–P45 numerical assumptions, timing, weapon/trajectory math, performance and statistics; then verify combined P1–P45 behavior and compatibility. Do not repeat already-qualified work without reason. |

Audit-only work may run in parallel from a frozen revision, but application edits and integration on shared simulation files must be sequential. Reproduce findings on the latest accepted revision before editing, document interface changes and run affected downstream checks. A shared prerequisite may move earlier only with a scoped approved plan; no model is required to wait for unrelated work when the owner approves a better dependency order. A reviewer may reject any speculative design if the objective is met or a better evidence-supported alternative exists. Mark blocked or deferred items explicitly.

After G5, hand the exact accepted combat baseline to Neon for independent numerical review; revalidate any accepted Neon changes against the behavioral, movement and information-boundary tests. No model may claim all P1–P45 are implemented without disposition evidence and qualified integration.
