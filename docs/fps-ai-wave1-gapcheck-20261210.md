# Wave 1 gap check: P1, P2 and the rest of P10 (2026-12-10)

This is a gap check only. Nothing in the source was changed for it, and no simulation was run (§5).

**Source.** The working tree on `main` at `d64798c`, plus the uncommitted increment 4 edits in `fpsLiveSimulation.ts` and `fpsLivePlanning.ts`. Line numbers refer to that tree and will move when increment 4 is committed.

**Statuses** use CHECK §19's vocabulary.

**Sources read.** CHECK P1, P2, P10, §9, §19, §20 and §24; the audit record §2, §4, §8, §10–§12 and §17–§19; the proposal index; and AGENTS.md.

## 1. Verdicts

| Proposal | Status | Short reason |
|---|---|---|
| P1 Unified approach context | gap confirmed | Three consumers each work out the same situation in a different way: route uncertainty, objective urgency and nearest threat. Two interfaces share one name. |
| P2 Evidence-driven reassessment | gap confirmed | The evaluator skips its 1.25 s cadence only when a count rises. Evidence that keeps or lowers a count, and several kinds CHECK lists, wait for the cadence. |
| P10, the rest (RC6 and quiet-round intent) | gap confirmed | Goal choices are still re-ranked on every think over inputs that move every tick. The T approach and follow commitments end on timers. T-spawn circling is still not reproduced. |

## 2. P1: unified approach context

**What CHECK asks.**
- Every subsystem reads one lawful interpretation of the situation. That covers threat, unchecked uncertainty, time pressure, exposure, support, freshness, utility protection and route progress.
- Protocols are considerations inside the existing scores, not a checklist.
- Skill changes how well a protocol is done, not whether it is allowed.
- Reuse the forecasts and influence maps; do not duplicate state.

**What the source does.**
- `decide()` sets `p.approachContext = {expectedThreat, timePressure, uncheckedUncertainty}` once per think (`fpsLiveSimulation.ts:8219–8230`). About 14 sites read it:
  - `scoreContactPosition :4014`;
  - `stepDuelMovement :4110`;
  - `updateBombEscape :4396`, which writes it outside `decide()` (a second writer);
  - `decide :8393`;
  - `tryInformationFire :8994`;
  - `chooseEquipment :9260/9268`;
  - `botJumpValue :9935`;
  - `shouldCreep :10352/10366`;
  - `move :10530/10895/11082`;
  - `reactToIncomingFire :12037`.
- Three places work out route uncertainty for a point, each in its own way:
  - `decide :8222`: raw `sampleInfluenceUncertainty` at `path[0]`.
  - `chooseEquipment :9247–9252`: zero in the own deep half for the first 6 s, and ×0.40 in a "safe retake knife zone".
  - `shouldCreep :10322–10327`: +0.45 when the next cell was never cleared (`gap_danger`), and 0 when enough enemies are confirmed on the other site.

  Each consumer then takes `max(local, shared)`. The same point can therefore read as safe to one subsystem and dangerous to another in the same tick.
- Objective urgency is built three times, with `evaluateSidePhaseBrief`:
  - `decide :7346` (`sideBrief`);
  - `chooseEquipment :9233` (`objBrief`, plus a retake clock term `:9251`);
  - `shouldCreep :10332` (`brief`, plus paired catch-up and carrier terms `:10345`).
- The nearest-threat distance uses different belief filters in different places:
  - `shouldCreep :10329`: certainty > 0.3, age < 6 s;
  - `decide :8226`: age < 8 s within 18 m of the route.
- Friendly support is computed separately in at least four places:
  - the evaluator `support` (allies within 12 m, `:5439`);
  - `teammateActivity` (increment 1);
  - `nearestSupport` in the T play scoring (`:7808`);
  - `nearMate` in `chooseLiveApproach` (`fpsLiveBrain.ts:150`).
- Information freshness is a different age cut in each consumer (1.25 s in the evaluator, 6 s, 8 s).
- Route progress is already shared: `stuckFor` feeds every commitment decay.
- Two interfaces are named `LiveApproachContext`: the actor state at `fpsLiveActorTypes.ts:204` and the planner input at `fpsLiveBrain.ts:33`.

**Evidence.** Source reading only. No measurement shows which interpretation is right; the gap is the inconsistency.

**Lawful inputs available.**
- The team influence grid, with its cleared times and zone timing gaps.
- `liveIntelBeliefs` (source, age, certainty, radius).
- The team forecast (`tacticalBeliefFor`).
- `perceivedBombRemaining`.
- The side brief.
- `teammateActivity`.
- Known smokes.
- `stuckFor` and `pathLength`.

The influence grid's "confirmed elsewhere" zeroing reads `assessLiveIntel` over the player's own intel, so it is lawful.

**Plan (5 steps).**
1. Rename the planner input in `fpsLiveBrain.ts:33` to `LiveApproachPlanInput`, and update its one importer (`fpsLiveBrain.ts:108`).
2. Add one helper, `routeUncertaintyAt(p, point)`, holding the agreed set of lawful terms:
   - the influence sample;
   - `gap_danger`;
   - "confirmed elsewhere";
   - the early own-half term.

   Use it in `decide`, `chooseEquipment` and `shouldCreep`, and delete their local copies in the same change. Keep per-point queries: the consumers ask about different points (`path[0]` against the next step), so the context cannot hold one number for all of them.
3. Store `decide`'s `sideBrief` urgency once. Have `chooseEquipment` and `shouldCreep` add only their own lawful extras (retake clock, paired catch-up, carrier order) to it, instead of rebuilding the brief.
4. Make `updateBombEscape :4396` raise the context's time pressure through a field `decide()` reads, instead of writing `approachContext`. This leaves one writer, as P19 did for the decision.
5. Add shared fields (support, freshness) only where two consumers compute the same quantity with the same meaning. Different age cuts may mean different things, so list each one and keep it unless it is the same concept.

**Files.** `fpsLiveBrain.ts`, `fpsLiveActorTypes.ts`, `fpsLiveSimulation.ts`, and a new import-free helper module (or a private method). Rebuild the worker.

**Likely breakage.**
- Changing the uncertainty terms changes per-tick creep, knife and gun choices. Tests that pin them may move: `fpsFightQualityUtilAndSens20261202`, `fpsUtilityUnderstanding20261206`, and the AGENTS rule "feed lawful uncertainty into gun readiness".
- Double counting, if a consumer keeps its local term next to the shared one (CHECK §18.1).

**Property tests and the break each must catch.**
1. *Invariant (strict).* For the same actor, point and knowledge, `decide`, `chooseEquipment` and `shouldCreep` read the same uncertainty. Break: restore one consumer's local `sampleInfluenceUncertainty`.
2. *Direction (multi-seed twins).* Twins differ only in whether the route's next cells were cleared. Over at least 3 seeds, the uncleared twin draws the gun earlier and walks more often. Break: drop `gap_danger` from the helper.
3. *Lawfulness.* Twins have the same knowledge but different hidden enemy positions. The context values are identical. Break: feed an engine-truth enemy distance.
4. *Single writer.* A source scan, like ownership test 7, finds no `approachContext =` assignment outside `decide()` and the round reset. Break: restore the write at `:4396`.

**Probe metric.**
- Per-tick disagreement between consumers on route uncertainty (target 0).
- Gun-ready share before an uncleared choke.
- Creep share in the own half.
- Goal churn should stay within noise.

## 3. P2: evidence-driven tactical reassessment

**What CHECK asks.**
- Events update knowledge and ask for a reassessment. They never write orders.
- Merge related observations, recheck delayed evidence when it arrives, and let new evidence from the same place trigger a reassessment.
- Keep route commitments and the dead IGL's calling.
- `evaluateLiveTacticalOpportunities()` stays the only order writer.
- Measure the observation → call latency separately from the call → physical response latency.

**What the source does.**
- The evaluator runs inside the active caller's `decide()` (`:7262`), or a dead caller's own think (`:3463–3470`), through `callFromInformation → reassessTacticalOpportunity` (`:5794–5801`, `:5414`).
- Fallen sites are answered before the cadence (`:5416`), once per death count (`fallenAnswered`, `:5232–5261`).
- The bypass (`:5419–5426`) fires only when one of these happens:
  - an area's identified count rises: `seen[i] > previous.seen[i]`;
  - a defender sees the device for the first time: `device && !previous.device`;
  - the opponent utility count rises while pressure is at least 0.6.
- These wait up to the 1.25 s cadence (`:5429–5430`):
  - new corroboration that keeps the count;
  - a contact moving to a new spot;
  - enemies lost from sight or leaving an area (the count falls);
  - a T teammate's death (fallen-site handling is CT only, before the plant);
  - for Ts, the bomb dropping or being recovered (`device` is defender-only);
  - a heard defuse, at team level;
  - a teammate asking for help;
  - a route becoming unavailable.
- `opportunityEvidence` is stored before the `planAssessmentAt` pause returns (`:5427–5428`). Evidence that arrives during a pause is consumed without a bypass. This does no harm today, because `:5709` schedules an evaluation at the end of the pause.
- The evaluator is deterministic (no RNG in `fpsLiveOpportunities.ts`, `fpsLiveExecuteOpportunity.ts` or `fpsLiveFlankOpportunity.ts`). Extra passes do not re-roll anything, but they can change the timing of orders.

**Evidence.** Source, and audit §4.2.6: evaluator passes stay at 801–1,054 per run while caller thinks vary threefold, and order changes stay at 93–130. Measured latency so far:
- observed → delivered p50 0.60 s (`reportDelaySeconds`);
- delivered → decide p50 0.13–0.17 s (`reportDeliveredToDecideSeconds`, increment 4 probe).

Delivered → evaluation → order, and order → first physical response, are not measured.

**Lawful inputs available.**
- The caller's `assessLiveIntel` / `interpretFpsInformation` per area (identified, confirmed, strength).
- The public kill feed and alive counts (owner decision, audit §18.5): `knownEnemyCount` and living allies.
- `hasObservedBomb` for defenders. Attackers know their own device's status.
- The public plant announcement.
- `readLiveUtilityPressure`.
- `teamRequest` (P19).
- Team reports with `via` provenance.
- The caller's `evidenceRevision`. This counter includes the caller's own order and fight terms, so it is too broad to use as a team trigger as it stands.

**Plan (5 steps).**
1. Replace the count comparisons with a team evidence signature, built in `reassessTacticalOpportunity` from the caller's lawful assessment:
   - per-area identified and confirmed counts;
   - bucketed strength;
   - a device term, with the full status for Ts and public facts only for CTs;
   - living allies and the public enemy count;
   - bucketed utility pressure;
   - planted, and a defuse heard;
   - pending team requests.

   Any change counts as new evidence. The signature never includes the order the evaluator writes, so a call cannot trigger itself.
2. Merge evidence within one tick: one bypass per tick per team. Store the signature only after a pass actually runs, so evidence that arrives during the `planAssessmentAt` pause still triggers once the pause ends.
3. Keep the 1.25 s cadence as the fallback, as documented. Keep `fallenAnswered`, the same-call extension, the reassessment pause, and no continuity bonus for `continue`, `contain` or `regroup`.
4. Extend the probe (observation only) to record three latencies per order (observed → delivered → evaluated → order written) and the order → first physical response latency (the first responder moving along its new route). Keep probed and unprobed hashes identical.
5. Rebuild the worker, then add tests and the probe comparison.

**Files.** `fpsLiveSimulation.ts` (the evaluator gate), `scripts/probe-decision-lifecycle.mjs`, new test `src/fpsEvidenceReassessment<date>.test.mjs`, and the worker bundle.

**Likely breakage.**
- More passes mean orders change at different times. Watch for regressions of the call loop (`fpsBotDecisions20261205` call-loop tests) and the rotations turned back by `contain` (AGENTS "Test a call fix against every option…").
- Repeated radio lines may rise. `fpsLiveCallerDecisions` and `fpsLiveOpportunityIntegration` may move.
- The bypass gets slower if a real kind of evidence is missing from the signature.

**Property tests and the break each must catch.**
1. *Duplicate against corroboration (twins).* A repeated report causes no bypass. A newer observation at the same spot with the same count causes one. Break: restore the `>` count comparison; the corroboration case then fails.
2. *Falling evidence.* A public kill (the count falls) or enemies leaving an area triggers a reassessment before the cadence. Break: count rises only.
3. *No self-trigger.* With evidence unchanged, the number of passes over 30 live seconds stays at most the cadence rate (about 1 per 1.25 s). Break: put the order mode in the signature.
4. *Evidence during a pause.* Evidence that arrives during `planAssessmentAt` triggers a pass when the pause ends. Break: store the signature before the pause return, as now.
5. *Lawfulness (twins).* The same caller knowledge with different hidden truth gives identical pass times and orders. Break: read engine `bomb.status` for CTs.
6. *Regressions kept.* A call replaced before anyone arrives, including by `contain`, and a dead IGL who keeps calling and never moves. These are existing fixtures.

**Probe metric.**
- Passes per caller-minute, split into cadence and bypass.
- Observation → order latency p50/p95.
- Order → first physical response p50/p95.
- Order changes per round.
- Repeated radio lines per round.
- Calls replaced before anyone arrives.

## 4. P10, the rest: persistent intent, RC6 and quiet-round play

**What CHECK asks.**
- Tell productive waiting apart from indecision.
- An active goal has a reason, an expected outcome and a commitment value, using the existing tactical-choice and progress fields.
- A commitment ends on arrival, contact, obstruction or changed evidence.
- Quiet-round options compete on their merits, with no spawn-distance or elapsed-time push.
- Keep the AGENTS rules: retain a scored route in the shortlist, decay commitment with failed progress, and count commitment once.

**Already done (increments 1 and 3; record §17 and §19).**
- Carrier and follow read continuous teammate activity.
- The carrier's advance ends for a recorded reason (`endTacticalChoice`, `:7701–7712`).
- CT hold retention holds while the evidence revision is unchanged (`:5088–5090`).

**What the source still does.**
- **The T approach (default probe path, `decide :7756–7884`)** is a deterministic argmax through `chooseLiveApproach`'s `tacticalScores` branch (`fpsLiveBrain.ts:130–151`).
  - Its momentum (+0.9, decaying with stall) applies only while `approachUntil` holds. That is a timer: `2 + adaptability + travel` (at most 10 s), or +1.5 s on re-selection (`:7881–7882`). It ends on the timer, not on evidence.
  - The inputs move every tick: allies' sectors and nearby teammates (`fpsLiveBrain.ts:136–147`), `routeTo` seconds, and `carrierGap`.
  - So when the timer lapses, each think re-ranks and can switch. This is the think-rate dependence (RC6).
  - The branch draws no random number, which is why increment 4's stream test saw no draws from `:7853`. The path is live, not dead code.
- **The candidate set depends on where the actor stands.** `liveAssaultApproaches` filters entries by `z >= from.z + 2` and drops far corridors once within 14 m of the site (`fpsLiveBrain.ts:67`, `:76`); `assaultExtras(site, from)` also depends on position. A committed key can therefore leave the shortlist only because the player moved. That breaks AGENTS "Retain a scored route in the shortlist". The audit's "same plan, point moved" row (42% of T quiet goal changes, §4.3) is consistent with candidates whose points depend on the actor.
- **Follow commitment** is `p.follow.until = now + 8 s` (`:7728`, `:7922`). It ends on that timer, with no recorded reason.
- **CT holds.** The +0.88 retention is a bonus against inputs that move every tick (`:5104`). The evidence revision is broad: any change reopens the hold (P18 open item). "Stage a supported approach to B ⇄ Hold a crossfire at A" was the largest remaining CT quiet reversal (§17.4).
- **Quiet-round options** already compete as kinds in T play scoring (`:7814–7818`): information, control, hold, off angle, split, fake, anti-flank, fallback, objective, save, assigned. They are continuous and gate-free. There is no spawn-distance push, so that part of CHECK is already satisfied.
- **No productive-waiting signal.** Nothing classifies a stationary actor as holding, waiting for utility or a teammate, or stuck.
- **T-spawn circling.** Not reproduced at scale (§4.2.5: under 0.8% of T actor-seconds), and not re-measured since.

**Evidence.**
- Audit §4.2.3: goal churn elasticity to think rate is T 0.57, CT 0.82.
- §17.4, on the increment 1 source: quiet goals 12.3 / 7.4 at 0.5× think interval, 8.4 / 6.1 at 1×, 6.1 / 4.4 at 2× (T / CT).
- Increment 3 → 4 probe: T quiet goal changes 11.1 → 10.3 per actor-minute, CT 5.8 → 6.1.
- The think-scale sweep was **not repeated** after increments 2–4. RC6 is confirmed on the increment 1 source only.

**Lawful inputs available.**
- `evidenceRevision`, and the term-level signature behind it (`refreshEvidenceRevision`).
- `stuckFor` and `pathLength` progress.
- `teammateActivity`.
- `probeVisited`.
- The `tacticalChoice` record and `endTacticalChoice` reasons.
- The influence grid's cleared cells.

**Plan (5 steps).**
1. Measure first: run the think-scale sweep (0.5×, 1×, 2×) on the current source, with seeds 101/202 and held-out 303/404 (`--think-scale`, `--goal-attribution`). Confirm RC6 still holds and which branch drives it. Add an observation-only productive-wait classification to the probe: stationary while holding a watch, while a teammate's utility or execute is pending, while blocked, or with no candidate.
2. Turn the T approach timer into a commitment record: `tacticalChoice` phase `approach`, with key, point and revision. Keep the momentum term in the selector (counted once). End it through `endTacticalChoice` on arrival, enemy, relevant evidence, stall or range, with a bounded age as a backstop instead of `approachUntil`.
3. Keep the committed candidate in the shortlist while the commitment lives, even when the actor-relative filters would drop it (AGENTS "Retain a scored route in the shortlist", "Grow the shortlist with the pool").
4. End the follow commitment the same way (target died, the target's activity decayed, arrived, stall), and record the reason. Keep `currentlyFollowing` as the single retention input.
5. Define "relevant evidence" per commitment kind as a subset of the signature terms. For example, an approach reopens on contact or beliefs near its route, on the order or the device, not on a smoke elsewhere. Apply it to the approach, follow and CT hold commitments. This closes P18's open item.

**Files.** `fpsLiveSimulation.ts`, `fpsLiveBrain.ts` (`liveAssaultApproaches`, the `chooseLiveApproach` committed key), `fpsLiveActorTypes.ts` (a new commitment `phase`), the probe, and a new test.

**Likely breakage.**
- Holding approaches longer may slow re-routing or change plant timing. The increment 1 ablation showed carrier commitment changes plants by about 20 points (§17.3).
- `fpsLiveRouting`, `fpsAdaptationAndChoice20261203` and `fpsSidePriorities20261201` may move.
- Stale goals, if a relevant evidence kind is left out.

**Property tests and the break each must catch.**
1. *Think-rate invariance (multi-seed, at least 6 seeds).* Quiet goal changes per actor-minute at the 0.5× interval stay within a ratio band of 2×, the same form as episode test 4. Break: restore the `approachUntil` timer for momentum.
2. *Shortlist retention (strict unit).* A committed approach key stays among the candidates after the actor moves past the entry's `z` filter. Break: remove the retention.
3. *Recorded ends.* No approach or follow commitment ends inside `decide()` without a reason (extend `fpsCommitment20261210` test 1). Break: clear `p.follow` silently.
4. *Relevance (twins).* A smoke landing far from the committed route leaves the approach unchanged. A contact on the route ends it with reason `evidence` or `enemy`. Break: reopen on any change of the revision.
5. *Direction.* Raising the stall raises the share of approach ends with reason `stall`. Break: drop the stall decay.

**Probe metric.**
- Quiet goal changes and reversals per actor-minute at each think scale, with their elasticities.
- Commitment ends by kind and reason.
- Productive-wait share against unexplained idle time.
- Near-spawn oscillation seconds.
- Plants and objective timing, as a check only, not as proof.

## 5. Interactions with Wave 0B, and owner input needed

**Interactions with Wave 0B.**
- **Decision episodes.** Episodes reopen on any change of `evidenceRevision`.
  - P2's team signature must stay separate from the per-actor revision. A caller's new order already bumps every ally's revision (the order term), so a self-triggering evaluator would reopen all ten episodes on every pass.
  - P10 step 5 narrows the reopen triggers only for commitments, not for the decision episode.
- **`evidenceRevision`.** It is broad by design (increment 1). P10 and P18 need a relevance subset per commitment kind. The revision should stay as it is: it is the episode trigger, and the lawfulness tests guard it (AGENTS "Build an evidence signature from what the player lawfully knows").
- **`teamRequest`.** It is the lawful channel for "a teammate asks for help". P2 can read pending requests in the team signature. Requests must still reach the label only through `decide()` (P19, ownership test 7).
- **`endTacticalChoice`.** Every new commitment in P10 ends through it with a reason. P10 may need new reasons, such as `target-lost` for follow; adding one extends `LiveCommitmentEndReason`.
- **Decision RNG stream (increment 4).** The T default approach path is deterministic, so P10 step 2 adds no draws. P1 and P2 add none either. Increment 4's report-wake stagger (0.083–0.217 s) moves the caller's wake. P2's latency baseline must be taken after increment 4.
- **Increment 4's cache fix (`cachedCoverGap`)** made in-process runs order-independent. P1–P10 property tests that run several seeds in one process depend on it.

**Owner input needed (listed, not decided).**
1. **T-spawn circling (P10).** The detector does not reproduce it. A replay, round or seed from the owner is needed before anything targets it. Otherwise the item stays "gap not reproduced".
2. **One uncertainty interpretation (P1, step 2).** Merging the three consumers keeps some terms and drops others:
   - the early own-half zero;
   - the retake knife-zone ×0.40;
   - `gap_danger` +0.45.

   This changes per-tick behaviour. It is a design choice for the reviewers unless the owner wants a say. No owner contract covers these terms.
3. **The 1.25 s cadence (P2).** It stays as the fallback, as documented. A shorter fallback would be a contract change needing owner approval (CHECK §9). None is proposed.

**Outside this directive (one line).** Increment 4's break test C, the decision draw at the probe-goal approach call, could not fail. That call passes `tacticalScores`, and `chooseLiveApproach` returns from the deterministic branch before it draws (`fpsLiveBrain.ts:130`). The call site is reached; it never draws. The draw only happens under `diagnostics.staticRoles`.
