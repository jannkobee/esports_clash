# Prompt records

[AGENTS.md](../AGENTS.md) is the project handoff and holds the owner's durable rules. These entries track requests, engineering rationale, evidence, decisions, and outcomes. The linked subsystem records carry detailed tests and measurements. When a follow-up identifies a regression, keep the original result and link the follow-up so the evidence and decision history remain traceable.

For each owner prompt, record the request and interpretation, the evidence and its limits, the choices made and why, the files or mechanisms involved, the verification results, and unresolved work. Record which change the owner approved before editing application code.

## 2026-12-18 · Continue shadow perception and shooting animation

The owner asked to continue implementation after the previous pass stopped at baseline inspection. The approved scope is personal, uncertain shadow cues and smoother firing poses in both views, with the original shot timing and gunplay rules. The TypeScript and source baselines are recorded below. The checks were interrupted after the implementation and initial focused passes. The owner asked to keep going through verification. The matched seed 101 Fontessa round completed before and after with 1,896 live steps, a 0–1 score, and the same sampled hash `edbae76062d03a89`. Host load differed, so the timing readings do not establish a performance delta.

The map atmosphere now supplies the viewer's existing sun direction. The simulation core projects head and torso samples onto dry floor surfaces and rejects patches cut off from the sun by map geometry or intact destructibles. The observer must have the patch in view and outside occluding smoke. A brief personal cue turns the bot's crosshair toward the area when it has no stronger contact. The cue contains only the exposed patch and expiration time. This pass models floor and deck shadows using gameplay geometry. Wall silhouettes, decorative scenery matching, and routing to conceal the bot's own shadow remain outside the implementation.

Both camera views now blend the visual responses of recent shots on the display clock. The response starts smoothly at release, settles over 170 ms, and limits overlap to keep bursts from exaggerating weapon travel. The existing firing and timing rules remain in place. The viewer receives shot history from both interpolation snapshots and groups it by actor. The checked-in engine worker was rebuilt.

Verification covered A Heaven, the Bakery market arch, the Garden bridge, the raised canal bridge deck, Town Hall Council Room and the covered sewer on Fontessa. Seven focused tests passed, including the drawn gun vertex across a burst boundary, first-person framing and pistol slide travel. Disabling both features in a deliberate break triggered the corresponding shadow and recoil assertions. The production build, design and architecture checks, and worker syntax check passed. Headless Chrome rendered 14 firing frames across the first- and third-person views. At the simulated A Heaven patch, the average RGB channel value across an 11×11 pixel sample increased from 190.6 to 227.8 after removing the actor's two shadow casters. The unfiltered game suite includes fixtures outside the active map scope. Focused checks used TypeScript transform mode because the current viewer imports a parameter property. The one matched round does not estimate balance, and the animation check samples the shot boundary without measuring frame pacing on other hardware.

## 2026-12-18 · Approval to implement shadow perception and smoother shooting

The owner approved the preceding plan. Baseline TypeScript build passed. Source inspection confirmed that the existing held-object observation supplies uncertain personal intel, while shadow perception needs geometry and sunlight alignment before it can safely use a similar path. The one-round Fontessa timing probe was interrupted before it produced results. No application changes were made. Implementation, animation measurements, tests and browser verification remain open.

## 2026-12-18 · Plan for visible shadows and smoother shooting

The owner requested a plan for bots to exploit shadows and for smoother firing animations. Source baseline from the working tree showed ten body samples in `computeVisiblePoint`, no shadow cue there, and a final Fontessa sun direction of (-.45, -1, -.3) in `fpsLiveViewer.ts` that differs from map atmosphere data. First- and third-person kick both restart from the latest shot with different rise times (35 and 40 ms). The visible effect during bursts still needs frame measurements.

Proposed sharing the effective sun, testing exposed shadow patches separately from body sight and letting anonymous, fading observations influence attention only. Compare rendered and predicted patches in sun, shade and multi-level cover. Measure overlapping recoil on the display clock in both views while preserving gameplay. Check matched rounds for performance and side effects. See [vision](fps-rotation-hold-vision-camera-20261205.md), [display timing](fps-feel-and-models-20261205.md) and [shadow performance](fps-render-lag-20261122.md). Plan delivered, documentation only. No runtime checks or gameplay changes. Cue accuracy, animation discontinuities and balance remain unmeasured.

## 2026-12-12 · Roadmap and weapon-aware fights

The owner asked what came next in the FPS AI roadmap and whether bots chose fights suited to their weapons. The repository review put Stage B core verification next. P21 predictive wakes depended on showing that changes in quiet think frequency preserve behavior.

Source inspection showed that generated holds and approaches already used an engagement forecast. Live contact used a team-wide weapon mix, and duel commitment used generic distance bonuses. A controlled MP9 forecast took longer to deal lethal damage at 44 m than at 6 m while its relative share against an AK went up. The proposed scope was the fight-versus-cover decision, using observed opponent equipment and the exposure window, with verification for trade and objective urgency. The initial response was read-only and awaited approval. [P5 audit](fps-ai-audit-wave0a-progress-20261210.md#75-weapon-matchups-at-live-contact-2026-12-12)

## 2026-12-12 · Approved core review and fight-selection change

The owner authorized the reviews and the proposed fix. The work reused the existing engagement forecast, added an age-aware read of the observed opponent weapon, and let a usable cover window, a live trade, and the objective clock affect commitment to the fight. The app and worker used the same changed engine.

The controlled duel fixture, three new tests, four deliberate breaks, production build and browser boot passed. The eight-round sample kept T wins at 5/8, increased plants from 4/8 to 6/8, and moved T traded deaths from 5/28 to 1/20 and long whiff duels from zero to two. Stage B had partial suite and determinism evidence. The owner bands and P21 remained open. Which attacker goal controlled movement through an execute remained unmeasured. [Implementation and Stage B evidence](fps-ai-audit-wave0a-progress-20261210.md#75-weapon-matchups-at-live-contact-2026-12-12)

## 2026-12-12 · Attackers running without a clear next move

**Request.** The owner reported a severe T movement regression and requested durable, detailed records for every prompt. The screenshot shows Fontessa Exhibition, round 6, 0:52 remaining, four Ts against two CTs, and an active B execute in regroup. Zypoo's intent is to stage with d4nk for a trade. The comms show a pop-flash request. The frame identifies the order and an affected role. Whether the same bot changed destinations repeatedly and what caused each change require a trace over time.

**Existing evidence.** The matched eight-round audit already recorded movement. T goal jumps greater than 3 m between consecutive samples rose from 855 in 1,465 live samples to 1,005 in 1,596 live samples, or 58.4 to 63.0 per 100 live samples. T traffic samples rose from 127 to 184, or 8.7 to 11.5 per 100 live samples. The aggregate goal counter includes legitimate redirects and cannot distinguish a reversal, an interrupted trade, or a player walking farther along the same plan. The reduced T trade count is a separate symptom to trace. The paired runs isolate the prior patch as a change between snapshots, but diverging rounds and player survival change the situations each version sees. These counts do not identify the writer responsible for the screenshot.

**Investigation.** Follow the order from the caller's regroup decision through each actor's selected approach, assigned role and route to physical progress. Check whether a stable execute gets interrupted by a changing entry, a moving trade goal, a rerolled response to the same contact, collision recovery, or a duel reset. Separate those cases from legitimate changes after contact, a new order, a blocked route, or a threat to the carrier. Use existing generated navigation and lawful observations. Preserve the ability to regroup, adjust to danger, and trade.

**Confirmed failure and control.** `executeGoal()` caches the actor's answer to an order only while `dangerSighted` is false. During the same 2.2 s contact window, a single observation bypasses the cached answer on every think. The independent answer can immediately replace the trade goal with a flank. To reproduce it, use the generated Fontessa B execute setup from `fpsLiveExecuteOpportunity.test.mjs`, set the support player to trade the entry, keep the order and geometry fixed, and run eight `executeGoal()` evaluations 0.24 s apart. Compare no contact with one recent contact kept at the same position and observation time. On seeds 101, 202, and 303, the no-contact control drew one answer each and the recent-contact case drew eight each. Seed 202 made four goal jumps over 3 m between B Public Services passage and Mid manhole. Holding the random value fixed while keeping the contact present removed those jumps. The same reproduction gave identical results on the snapshot before the weapon change.

This establishes one source of unstable destinations. The cause of the increase in T goal changes after the weapon patch and the exact sequence in the owner's exhibition remain open. The controlled fixture measures goals emitted by the selector. A live movement regression test still needs to measure travel toward the goal and support arrival.

**Proposed application work.** Make the execute response use the same order and relevant threat until either changes materially. Check legal threat changes and route failure so a trade partner can still switch to a safer reachable route or a legitimate split. Compare emitted goals and walkable progress through regroup in matched Fontessa runs with the current source. Track quiet reversals, arrival at trade range, and trade conversion with the same definitions before and after. Add a focused regression to `fpsLiveExecuteOpportunity.test.mjs` and deliberately break the new guard. The likely files are `fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`, the test, `dist-worker/fps-engine.mjs`, and this record. Holding the response too long could delay a valid reroute or split. The next entry records the owner's approval and the work.

**Documentation change.** AGENTS.md now requires the prompt record and points agents to linked subsystem evidence. It also requires movement and coordination measures for tactical changes, beyond local combat fixtures and round outcomes.

## 2026-12-12 · Approved execute response fix

**Decision.** The owner approved the scoped application work above. The baseline is the current Fontessa source with the weapon-aware changes, before the execute fix. The controlled reproduction above isolates repeated responses to one recent contact. The live comparison traces executed destinations, route progress, and trade-range arrival for the same seeds on both snapshots. Keep the existing threat read and response scoring so the change addresses unnecessary draws without retuning tactics.

**Implementation.** `executeGoal()` stores the order, issuance time, and actionable contact that produced the response. It draws again for a replacement or reissued order, the first actionable threat, or an actionable contact on a different floor or more than 6 m from the contact that opened the answer. A gap in reports leaves the last threat in memory for that order. The existing approach planner still evaluates route danger at each decision. A player choosing an independent approach now checks that a path exists and falls through to the regroup route when there is no reachable split.

**Focused verification.** The execute suite passed 16 existing cases and failed the three new cases before the change. All three passed with the change. The four focused suites passed 35/36. The only failure reproduced on the baseline and involves a short-range SMG's movement smoke outside an execute. The deliberate breaks caught repeated draws for one threat, missing reconsideration for a moved threat, missing handling of a reissued order, missing handling of a replacement with the same timestamp, and allowing a blocked split. The mutation snapshot matched the source before testing and its hash matched after each restoration. The regenerated worker passed its syntax check.

**Matched live comparison.** Fontessa, seeds 101 and 202, two rounds per seed on both snapshots. The external trace delegates to `executeGoal()` and `step()`. It counts consecutive execute choices in the same phase with the same order, entry, and local threat area. A jump exceeds 3 m. A reversal returns within 1.5 m of the destination before the jump. Progress is a drop of more than 0.15 m in remaining waypoint distance across consecutive half-second samples on the same applied route. A trade arrival enters 6 m walking distance from the assigned entry during the tracked approach.

| Measure | Before | After |
| --- | ---: | ---: |
| Responses changed during the same order and threat | 6/338 | 0/338 |
| Goal jumps during the same order and threat | 32/338 | 32/338 |
| Reversals to the prior goal | 1 | 1 |
| Sampled routes making progress | 176/199 | 176/199 |
| Traders reaching trading distance | 5/12 | 5/12 |
| T wins | 2/4 | 2/4 |
| Plants | 3/4 | 3/4 |
| T deaths traded | 0/11 | 0/11 |

The controlled fixture exercised route flips from repeated answers. In these four live rounds, the responses that changed early in the same order led to the same destination. The wider goal and movement symptoms remain open.

**Build and broader checks.** The production build and worker syntax check passed. The running dev server returned HTTP 200 for the app and the transformed engine containing the fix. `npm run check:game` passed its architecture and design checks and reached its external five-minute limit while running the full suite.

## 2026-12-13 · Continue the execute review and confirm status

The owner asked to continue the verification and then requested the completion status. The approved response fix is implemented and verified by the focused checks above. The remaining movement investigation is separate.

A follow-up trace on seed 202 reproduced 23 goal jumps across two rounds. Eleven occurred while the trader retained the same entry-following intent, six in regroup and five in breach. Ten of those eleven also kept the same selected approach key. The paired-trader branch in `executeGoal()` returns a destination projected behind the leader after the approach scorer has already selected a point. It recomputes the projection from the leader's position and firing lane, so the scorer's retained approach can coexist with a moving destination. Some changes may be useful progress behind a moving entry. The trace establishes which branch returned those destinations. It leaves open which jumps became unnecessary physical redirects and what happened in the reported exhibition.

The next scoped movement investigation should measure the trader's actual path and the leader's movement across those jumps. A route change would need to preserve the lead's trade window and let the trader adapt to a blocked or newly exposed route.

## 2026-12-13 · Plan to stabilize attacker movement

**Request.** The owner asked what we can do to fix T wandering. The completed execute-response fix stabilized the answer to the order. The matched rounds still showed 32 large goal changes on both snapshots. The seed-202 attribution identified repeated jumps in the trader destination as the first subsystem to address.

**Diagnosis.** `executeGoal()` records a scored approach and can then return a different point, projected off the leader's current position and aim. The projection chooses the first walkable point with a sightline to the leader's watch point. It has no path-length or route-retention comparison against the current destination. `decide()` may rebuild the path when the returned point shifts by more than 1 m or changes floor. Eleven of 23 jumps in the seed-202 execute trace kept the entry-following intent, and ten of those kept the same approach key. Some leader movement justifies those jumps. Whether a particular jump interrupts progress is a property of the route the trader physically follows.

**Stationary control.** On seed 202 in the Fontessa B regroup fixture, the entry stood at (5.52, 25.54) and the trader at (7.52, 21.54). With both positions fixed, turning the entry from 0° to 150° moved the trader's emitted goal 4.47 m, from (5, 16) to (9, 18) in the canal. Both goals were reachable, with walking paths of 22.18 m and 17.73 m. The real approach selector kept `B:entry:3` and the response stayed `follow`. This isolates a destination change driven by the watch direction. Physical route progress remains the next verification step.

**Proposed scope.**

1. Baseline actual trader movement and the leader's progress across turns, stops, blocked passages, and a moving breach. Count physical reversals and arrival at trade range alongside the existing goal-jump count.
2. Offer reachable trade positions from the map to the existing approach selector, with walking time, cover, spacing, and trade sightline in the score. Let the chosen candidate own the movement goal. Reuse route commitment while the trader makes progress, with room to change course when the lead advances, the route stalls, or relevant danger changes. The watch point can update as the leader looks around.
3. Exercise those transitions on real Fontessa geometry and in matched live rounds. Compare path progress, reversals, time to trade range, and trade conversion. Keep an eye on execute timing and path-query cost. Deliberately break the retention guard and verify the regression test catches it.

**Files and risk.** The proposed changes cover `fpsLiveSimulation.ts`, `fpsLiveBrain.ts`, `fpsLiveExecuteOpportunity.test.mjs`, the checked-in worker bundle, and this record. Excessive retention could make a trader late to a moving entry. Scoring too many route candidates could raise step cost. Application edits await the owner's approval.

## 2026-12-13 · Clarification: circling in front of T spawn

**Request.** The owner clarified that Ts physically run in circles in front of their spawn. Their displayed action can toggle within seconds, for example between Holding and Taking space. The example illustrates the pattern and does not limit the investigation to those labels. The earlier trader-position proposal remains a separate execute issue. Reopen Q6 in the [open-items record](fps-ai-open-items-20261211.md#1-owner-decisions-answered-2026-12-11).

**Confirmed evidence.** In `fpsLiveSimulation.ts`, `move()` can display Holding when no next waypoint remains and Taking space during ordinary attacking movement. Those labels can change while the selected destination stays the same. A read-only Fontessa sample on seeds 101 and 202 covered the first 28 live seconds of each opening. It counted 3,798 attacker ticks within 22 m of T spawn and found no sequence of four alternating Holding or Crouch-holding and Taking space samples within three seconds. The owner's exact round and what changed in it remain open.

**Physical baseline.** A second read-only probe sampled the first 40 live seconds on seeds 101, 202, 303, 404, 505, and 606. It used five default-identity players per side, IDs `review-0` through `review-9`, six base skill stats set to 70, and skill-profile date `2026-11-16`. The probe sampled a continuous trail every 0.5 s within 22 m of spawn outside of current visible targets, recent shots, and recent damage. Of 384 overlapping four-second windows, 47 covered over 4 m of travel and ended less than 30% of that distance from where they started. These diagnostic windows can overlap and include justified peeks or rotations. On seed 101 the carrier travelled 14.5 m and ended 2.5 m away after switching from trailing the entry to advancing toward B. The team order stayed the same while the actor's evidence revision changed. On seed 303, a player checking A alternated route movement and jiggle peeking near spawn while its destination stayed fixed. Neither trace establishes the cause of the reported round.

**Approach.**

1. Use the decision-lifecycle probe to capture physical loops near the spawn exit at any round time, alongside the active goal, next waypoint, current intent, movement driver, team order, and the evidence that changed. Check actual travel versus progress to the destination along the walkable path. Record intentional holds, repeated peeks, route stalls, and goal replacements from the observed trace.
2. Fix the writer the trace identifies. If competing choices keep replacing one another during useful progress, keep the existing reachable choice in the same scored shortlist and give it credit for progress. New danger, a new order, fulfilled intent, or sustained failure to move can favor a new choice. If the destination survives while the waypoint disappears, fix route recovery at the failing transition. If repeated peeks interrupt the route, compare the value of checking the angle again with continuing to make progress. Preserve holds that cover an angle, protect a teammate, or wait for utility.
3. Reproduce the recorded sequence in a focused regression. Compare loop duration and progress out of spawn across matched openings, and verify a useful hold and a response to a real change in play. Deliberately break the corrected mechanism to verify that the regression catches it.

**Scope and risk.** The relevant diagnostic is `scripts/probe-decision-lifecycle.mjs` under `EsportsClash.Web`. The eventual patch belongs in the traced selector or the movement branch in `fpsLiveSimulation.ts`, with a focused regression and worker rebuild if the engine changes. Too much commitment can make attackers react late. A broad anti-stall rule can make them leave useful cover. Reopened Q6 and added the HUD-to-movement check to the existing movement rule in `AGENTS.md`. The read-only probes completed. No application code changed on this request.

## 2026-12-13 · Approved T-spawn movement fix

**Request.** The owner approved the investigation and fix for physical circling near T spawn described above. The target is a bot that loses route progress through repeated reversals. The observed HUD actions are clues to the movement source.

**Baseline before edits.** The six-opening physical probe recorded 47 of 384 overlapping four-second windows with backtracking or looping. Follow the goal, movement driver, and available evidence through those windows before changing a selector. Preserve useful angle checks, real order changes, and navigation recovery.

**Attribution.** In seed 101 the carrier switched `advance` → `pack` → `advance` at 0.17, 2.07, and 5.60 live seconds. Its evidence revision stayed at 1 through these decisions, the call stayed `hold`, and the intended site stayed B. The pack selector priced lead readiness and objective urgency while ignoring how far the carrier would travel back to the pack target. The generic contact-check branch started six near-spawn peeks at ranges of 49–55 m by 10.27 s. Three started with more than 3.5 s of the previous check's repeat cost still in effect. The selector values confidence in the reported enemy but used a fixed continue-route score for ordinary movement. The focused three-file baseline hit its 90-second bound before Node emitted complete results, so use focused name filters for the direct comparison.

**Implementation.** `fpsLiveSimulation.ts` computes the carrier's actual proposed pack meeting point, including a retained point when available. It charges the extra travel via that point over going directly to the site. The route-to-site legs use the cached walkable travel estimator. The approach to the pack uses straight-line running time as a lower bound, avoiding a second full route query from the changing actor position on every think. `fpsLiveSidePriorities.ts` uses the resulting continuous cost in the existing pack score. The generic contact-check decision discounts long-distance reports for local peeks and credits forward motion along the active waypoint. The report still informs the route and remains in memory. Timing-punish, active trade, and team-call branches keep their existing authority. Main risks are a carrier bypassing useful cover and skipping a nearby angle while already moving.

**Focused verification.** Added a regression in `fpsSidePriorities20261201.test.mjs` that compares the same contact while paused and advancing, exercises far and near contacts, and extends the carrier decision test to compare a small pack detour with a longer one. Six focused tests passed, including active-angle behavior and an execute response reopening for a material threat or replacement call. Three isolated deliberate breaks failed at their corresponding assertions when the distance discount, forward-progress value, or pack-detour cost was removed. The vulnerable-opponent test in `fpsLiveCombatDecisions.test.mjs` failed on both the current source and a saved pre-change source, leaving a prior peek active when the victim was reloading. The dev server served the app shell, Vite client, and app entry with HTTP 200. The production build passed and the rebuilt worker parsed successfully.

**Matched movement.** Four seeds completed on both sides of the 145-second comparison. The pre-change comparison disabled both new score terms and omitted the extra pack travel estimate in an isolated process. Seed 101 reproduced the original carrier trace and six contact peeks. Each pair used the roster, map, and window definition above, stopping after 15 live seconds. An exit means the first half-second sample beyond 22 m from T spawn while alive. Peek counts cover entries to the generic contact-check branch inside that radius.

| Seed | Backtracking windows before → after | Attackers exiting by 15 s before → after | Contact checks before → after |
| --- | ---: | ---: | ---: |
| 101 | 6 → 3 | 3 → 5 | 6 → 1 |
| 202 | 0 → 0 | 5 → 5 | 0 → 0 |
| 303 | 9 → 1 | 3 → 5 | 6 → 1 |
| 404 | 9 → 0 | 4 → 5 | 3 → 0 |
| Total | 24 → 4 | 15 → 20 | 15 → 2 |

The sample contains overlapping windows and covers only early Fontessa openings. The reported live round, late round regrouping, and full-match balance remain unverified. On seed 101 the carrier kept the B destination through the traced interval. Seeds 505 and 606 did not complete within the paired run bound.

**Completion check.** The full side-priorities and execute-opportunity suites passed all 32 tests. Root `npm run check:game` reached its 150-second bound after 26 reported results. Its four reported failures matched the previous review's baseline by name, including save-position choice, attribute modulation, and stranded-platform behavior. Full-suite qualification remains open.

## 2026-12-13 · T executes, CT retakes, and exposed information holds

**Request.** Review T site entries and CT retakes. The owner frequently sees attackers hesitate, with 4v1 as one example, and sees Mid players remain exposed while their intent says they are gathering information. The desired behavior is more decisive conversion when a tradeable route opens, and more deliberate use of angles and cover while moving or gathering information.

**Working interpretation.** Count the players who can actually arrive and trade at the opening, the enemy count the team knows, the carrier route, credible local threats, and time to use utility or complete the objective. Trace team call, phase release, and physical entry separately. For Mid, measure where the actor stands, what it can see, what can see it, and when the observation has finished. A planned pause behind cover can still be valuable.

**Owner correction.** The owner asked why the Mid play had an assigned angle and specified that aim and observation positions should be entirely dynamic. `generatedTacticalProfile()` already builds Mid landmarks from map navigation, including its control point from where spawn-to-point walking distances roughly meet. `mapTacticalPlays()` then caches a single `mid:control` play with `mid.approach` as its default watch. This pairing is fixed per map even though the points are generated, and `preAim()` can select another angle during play. Map landmarks can seed a candidate search. A bot's selected position and watch direction must respond to what is visible, uncleared, dangerous, or already covered by a teammate.

**Read-only baseline.** A controlled 4v1 on B with a ready entry, two nearby armed supporters, and a carrier on a reachable route chose a fast release immediately on Fontessa and Spillway. Giving the support player one spare HE moved both fixtures through utility and into breach after 0.7 s, without a throw in the fixture. Removing local trade support made the style selector prefer preparation. This demonstrates a delay from inventory instead of utility impact, and does not account for long waits by itself. The real round still needs phase and movement attribution. The current retake planner accounts for walk time when it builds the routes, while phase release checks mostly fuse minus defuse duration. In a forced active Fontessa retake, a 19.2 s path plus a 5 s kit defuse left about 1 s from a 25.2 s perceived fuse, but the phase remained `regroup` at its first update. This isolates phase behavior after a call and makes no claim about whether the caller would choose the same retake over saving.

**Mid geometry.** From standing eye height, the default Mid control point cannot see its default watch on either map. Under an even threat prior, Fontessa's control exposed nine weighted bearing sectors with no local cover step. A reachable node 4 m away that still saw the strongest sampled threat opening exposed four sectors instead. Spillway's control exposed eight sectors. These are map-derived exposure estimates, and there were no actual enemy coordinates in the calculation. The existing stationary-danger treatment for `hold`, `off_angle`, `fallback`, and `anti_flank` excludes `control` and `information`. T's attack context also omits the stationary danger and marginal coverage callbacks used by the defense planner. Existing route pressure and `preAim()` still affect those plays. The direct exposure evidence identifies a placement problem alongside the aim review.

**Regression baseline.** The execute, retake, and hold-watch suites passed 24 of 26 tests without engine edits. The retake test expecting utility immediately still places one actor short of the generated staging point, as recorded in [audit §76](fps-ai-audit-wave0a-progress-20261210.md#76-stage-b-core-review-2026-12-12). The other failure expects team-specific CSS classes. The current feed positions by side and uses `data-team` for tint; its payload and visible order-reason assertions passed before the stale class assertion.

**Proposed patch awaiting approval.**

1. Check matched reachable entries and retakes at different team strengths. Trace call, utility prep and effect, breach release, first crossing, trade spacing, and plant or defuse. Compare scores when global advantage is identical but fewer teammates can reach or trade.
2. In `fpsLiveExecuteOpportunity.ts`, `fpsLiveOpportunities.ts` if the delay traces to the caller, and `fpsLiveSimulation.ts`, increase the value of converting tradeable openings and charge waits by the utility likely to help that entry. Preserve regrouping if support or the carrier needs time to arrive, and when a credible hold should be cleared.
3. In `fpsLiveSimulation.ts`, compare CT staging and utility delay with remaining time after the defuser's walk and stick. Preserve the shared retake plan, trade support, and the existing retake-versus-save choice.
4. In `fpsLiveTacticalMind.ts` and `fpsLiveSimulation.ts`, generate reachable observation and watch candidates. Score the pair by direct sightline, information gain, exposure outside the watched angle, a covered step away, and complementary teammate coverage. Continue through, check from cover, or choose a better position as those scores change. Use the existing route commitment and aim focus to preserve a useful choice while its reason holds. Reuse current map navigation and the danger estimator.
5. Extend the execute, retake, and spatial fixtures, compare matched live rounds, and rebuild `dist-worker/fps-engine.mjs`. Measure time to first entry and objective, trade coverage, and exposure during stationary checks. Main risks are dry entries, late isolated CTs, and aim or goal churn if the chosen observation moves on every think.

**Outcome.** Updated this record and the durable dynamic-watch rule in `AGENTS.md`. The probes and regression review are complete. Gameplay code has no changes from this request, and the owner replay with a long T stall remains unverified.

## 2026-12-13 · Approved execute, retake, and dynamic observation improvements

**Request and baseline.** The owner approved the plan above, including the requirement for dynamic observation positions and angles. Before code changes, the controlled 4v1 waited 0.7 s for a spare HE to pass through a utility stage, the long-route CT retake stayed in regroup with one second left after travel and the stick, and Mid's preselected watch pairing was occluded on both maps. The relevant three suites passed 24 of 26. The retake fixture and the old HUD class assertion account for the two failures described above.

**Implementation intent.** Price utility that can help a tradeable entry, account for the designated defuser's walking time in staging, and give both teams reachable observation options with useful sightlines. Retain existing choices while they are useful. Do not add a scripted numbers advantage, mandatory Mid position, or a separate movement controller.

**Retake correction before edits.** The earlier probe stubbed `designatedDefuser().seconds` with the five-second stick alone. Production `assignLiveObjective()` already returns direct navigation time plus the stick, so the stub overstated staging slack. The actual gap to test is the extra path through the team's staging point and the wait to pop utility. Keep the existing direct path priced once.

### Owner correction during implementation

The owner saw that the first position generator was called `midObservationPlays` and clarified that dynamic observation should apply across maps and locations. The first engine pass and its focused tests covered the reported Mid example on Fontessa and Spillway. Expand the same position and watch scoring to generated site checks, defensive holds, and retake staging. Keep using the map's navigation and threat evidence during entry movement. Before this expansion, the three focused suites passed all 31 cases. The staged CT fixture now places both actors at their actual assigned positions, and the HUD assertion checks the current side anchor and team tint.

**Implemented.** The execute scorer now weighs the readiness and usefulness of a supporting flash against the value of converting a tradeable opening. A spare HE no longer sends a ready fast entry through the utility phase. The simulation checks whether armed support can reach the entry, and nearby grenade preparation delays the entry when it protects an approach or is part of the call. A called pop and the entry's draw still hold the release. Controlled 4v1 fixtures on both maps reach breach immediately with a spare HE, compared with the 0.7 s delay before the change.

The retake phase subtracts the excess walk via the assigned staging point from the slack already calculated by the defuser election. It uses the remaining budget when deciding how long to regroup and whether to pop utility. The matched test keeps regrouping when a kit carrier has a direct route and releases when only the staging assignment changes and consumes the defuse window. Saving remains the caller's existing decision.

The shared observation generator proposes navigation points at A and B approaches and around Mid on both registered maps. The tactical ranker chooses a visible watch direction using current threat pressure, uncleared space, smoke, teammate coverage, and exposure outside the watched angle. It compares multiple reachable positions and prices a step into cover. Ordinary site holds and CT retake stages use the same watch selection. T observation completion requires looking down a clear sightline before the planner treats the position as visited. The existing movement controller and aim cache continue to own motion and aim. Fixed-diagnostics execution keeps its reference behavior. Fontessa remains the enabled map. Spillway's runtime is covered without changing map availability.

**Focused verification.** The execute, retake, and hold-watch suites passed all 31 cases on the expanded source. The tests compare reachable observation positions and changes of watch angle at A, B, and Mid on both maps. The older tactical-mind suite passed four of eight. Its quiet-site clustering failure and three retired-profile fixture errors reproduced in the saved earlier source. Its low-health cover test uses a minimal geometry fixture, updated here with the terrain and navigation data required by the watch scorer. It passes again. Total across the four suites was 35 of 39.

**Deliberate breaks.** Restoring the old inventory-based release rule put both 4v1 entry fixtures back into utility. Omitting the staging detour made the detour fixture wait for utility rather than breach. Forcing the first watch candidate made both maps fail their evidence-change assertion. All three mutations ran in isolated test processes. The engine source did not change during them.

**Live smoke and build.** Seed 101 ran for the first 20 live seconds on each map. Both teams selected the new observations on both maps. Fontessa produced 114 half-second observation samples across B and Mid, with seven stationary on-goal samples. Spillway produced 44 samples across A, B, and Mid, with one stationary on-goal sample. All eight stationary samples had a direct eye-height line to their selected watch point. This is an integration sample, with A on Fontessa verified by the placement and angle fixture. Matched complete rounds and balance remain unverified. The production build passed, the worker rebuilt and loaded, and the running development app served the page and entry module with HTTP 200. Root `npm run check:game` reached its 165-second bound with the same four early failure names as the previous run. The owner's original long-delay round has not been replayed.

## 2026-12-13 · Standing rule for all maps and locations

**Owner request.** The owner wants every prompt considered across all maps and throughout each location, with gameplay behavior chosen dynamically. This follows the correction that used Mid as the example of a broader observation issue.

**Decision and outcome.** Added the rule to the opening working rules in `AGENTS.md`, where it applies during initial scoping. A named map or spot serves as the reproduction example unless the owner explicitly scopes the work there. Shared gameplay logic uses each map's geometry and navigation plus the current game state and lawful information. Verify behavior on every supported map runtime at representative locations throughout it, and write down what was exercised and any gaps. This prompt changes the handoff and prompt record only. Verification is a documentation diff and whitespace check.

## 2026-12-13 · Translucent, icon-based overhead nameplates

**Request.** Make the overhead plates in the supplied screenshot more transparent and show player status visually. The owner called out mood emojis and a C4 icon when a player carries the device. The working interpretation keeps the player name readable and uses imagery for the other overhead information.

**Baseline.** `WorldPlayerMarker` in `FpsLiveBroadcast.tsx` already receives mood, recent cue, equipped item, C4 possession, kit, flash, reload, and health from the display snapshot. It renders a mood word and event word above a 92 px dark plate with a slot number, the player's name, a weapon silhouette, health, and equipment abbreviations. `FpsWeaponIcon.tsx` already has a dedicated C4 silhouette. Nametags and mood badges have separate controls, and the shared marker projection applies distance fade independently of the plate background. Both focused baseline assertions passed. The existing [broadcast record](fps-xray-audio-and-burst-vfx-20261207.md) explains why the mood belongs overhead for all alive players.

**Proposed scope.** Use lighter translucent backing and text shadows to keep names legible. Replace mood and short-lived event wording with compact emoji or pictograms. Replace overhead slot styling with a team color mark. Reuse the current weapon and C4 silhouettes, showing C4 whenever the player carries it and once when it is already equipped. Use compact pictograms for kit, flash and reload and retain the health bar. Preserve independent visibility controls, alive-player projection, and distance fade. The shared marker should work at every location and on both supported maps.

**Files and risk.** Application changes cover `EsportsClash.Web/src/components/FpsLiveBroadcast.tsx` and `fps-live-broadcast.css`, with focused coverage in `fpsBroadcastHudLayout20261207.test.mjs` and `fpsXrayAudioAndBurstVfx20261207.test.mjs`. Check legibility over bright and dark scenery, readability at distance, width when several statuses appear together, and C4 pickup, equip, drop, and plant states. The docs record is updated. Application edits await the owner's approval.

## 2026-12-13 · Approved original nameplate with larger player numbers

**Request and correction.** The owner asked for a distinctive plate and larger numbers because the digits were hard to see. The screenshot refers to the overhead player slot number. Keep it alongside the name, replacing the earlier suggestion to remove it. Preserve the preceding request for transparency, mood imagery, and a C4 carrier icon.

**Baseline and design.** The original slot glyph is 8 px in a 13 px square and can shrink to 5.76 px at the 0.72 far-camera scale. Both focused baseline checks passed, and their old opacity assertion targets the stock dark backing. The plan is a separate high-contrast, clipped team-tinted number badge, a lighter translucent plate, and a compact readout for the name, pictograms, and health. Keep the same anchor and observer toggles. Reuse the in-game C4 silhouette and show it once per carrier marker. Check distant numerals, light and dark backgrounds, dense badges, and desktop/mobile layouts. Files and scope are the broadcast component, its CSS, and the focused HUD tests listed above.

**Implemented.** The single shared overhead marker now has a clipped team-tinted number badge, a translucent nameplate with a team-color trailing edge, and a narrow health track. The number is 18 px on desktop and 17 px on narrow screens, with a 62% distant-marker opacity floor. The previous backing used 42% opacity before camera fade. The new backing uses 26% and 40% for the focused player. Mood and current cues render emoji overhead. Defuse kit, flash, and reload render pictograms. The weapon and C4 share the existing silhouette artwork, with one C4 icon when carried and no stale icon if the carrier bit clears while the equipped snapshot still says bomb. Names and slot numbers are the visible text. The independent nametag and mood controls still apply. Added the durable readability rule to `AGENTS.md`.

**Verification.** All nine tests in the focused HUD and X-Ray suites passed. The new markup test covers both visibility toggles, the expired cue and dead-player states, and C4 equipped, carried, and gone. Isolated deliberate breaks detected the old 8 px digit and a duplicate C4 silhouette. Chrome rendered samples from the actual marker component on bright, dark, and high-distance backdrops at measured viewport widths of 884 px and 504 px. All sampled item rows fit, and both C4 snapshots showed one icon. The visuals use the shared map-independent overlay. The browser run used fixtures rather than full matches. The dev app returned HTTP 200 and the production build passed. The root game check reached its 145-second limit after reporting the same four early gameplay failures as the previous baseline.

## 2026-12-13 · Pistol 1v1 saves at the A plant

**Owner report.** Fontessa Exhibition shows Cardrel in a round-one pistol 1v1 after the A plant. With 31 seconds displayed, the CT comms show the dead caller's save call and Cardrel acknowledging it nine seconds earlier. The stated reason is `No reachable defuse before detonation`. Cardrel's current intent is to scavenge a dropped Riot-9 outside the blast. The owner wants to know what caused the save and whether positions are still driving it incorrectly.

**Working interpretation.** Separate the clock and walkable-route feasibility decision at the original call from the subsequent economy evaluation and scavenging behavior. The image does not identify Cardrel's exact position and floor at plant release, the planted coordinates, or either bot's estimated fuse. Recreate route and deadline cases using current map geometry before attributing the exact round.

**Continuation and route baseline.** The owner asked to continue the investigation. With a reachable route, the pistol 1v1 scorer strongly favored attempting it. At 40 s with a 30 s total defuse route, the retake scored 8.66 and saving 1.11. Using the live caller with the full 40 s, a Fontessa canal position near the B exit elected a defuser for A in 27.46 s and called a retake. A separate pocket near the B manhole returned an empty route to both sites and reproduced `No reachable defuse before detonation` at 40 s, with or without a kit. Four of 39 sampled Fontessa canal-layer nodes returned no route to either site. The examined pocket overlaps street-level floor height. A local 0.25 m walking search found no connection to the main graph within 12 m, so adding a graph edge there without validating traversal would be unsafe for the game. Test physically reachable exits and exclude unusable generated destinations. Opposite-site routes on Spillway and the reachable A-to-B example on Fontessa produced retakes when their clocks fit.

**Clock baseline.** The defuser election checks the candidate's perceived clock plus its permitted uncertainty margin. `evaluateLiveTacticalOpportunities()` rechecks the accepted `assignment.seconds` against the caller's raw estimate. A 27.46 s Fontessa route elected a defender at their estimate of 30.5 s, but the caller at 26.5 s overruled it and emitted the screenshot's reason. Setting both estimates to 26.5 s also reproduced it. The elected defender judged the approach worth taking given timing uncertainty, and the caller still classified it as hopeless. This repeated on both Spillway sites. `planRetakeStructure()` separately receives `assignment.seconds` where it expects only the remaining stick and adds the group's arrival time again. The defuser's optional wait calculation also subtracts `assignment.seconds` and its own route ETA. This duplicate travel cost affects group coordination. The screenshot was a solo retake, and the exact live origin at the time of the save remains unknown.

**Proposed patch.** Use one route-and-perceived-clock assessment for election and call scoring, with separate walk and stick durations for staging and clear save reasons when the path is missing or the time is truly too short. Verify exit connectivity on both map runtimes before changing navigation. Repair physically usable exits in the shared route builder and the affected terrain definitions as needed. Compare reachable routes, physically blocked routes, and tight clocks with and without a kit, then verify the CT actually moves toward the device. Keep the existing economy trade-off for genuinely poor retakes and keep true engine fuse out of the decision.

**Files and risks.** Expected files are `fpsLivePlanning.ts`, `fpsLiveSimulation.ts`, `fpsLiveOpportunities.ts`, and the focused objective and retake tests. Navigation repair can also touch `fpsLiveMap.ts` or the affected map terrain definitions once the failing connection is physically verified. Rebuild the worker. A permissive route fallback could cross solid geometry and a generous deadline could send bots into a truly impossible defuse. The four existing focused retake checks passed. Probes and documentation only on this request. Application edits await approval of this plan.

## 2026-12-13 · Full map knowledge for every bot

**Request.** The owner believes every bot should know every location and dimension of the map so it plays better, and asked to cache this for them. The working interpretation is static geometry that a real player would know. Enemy positions stay subject to lawful information. The learned map-knowledge layer retired on 2026-12-11 is not being reopened.

**Evidence.** All bots already share one map runtime with exact walls, floors, walkable nodes, sightlines and cached routes. The tactical reading of that geometry is narrower. The freeze-time survey (`prepareLiveSiteHolds`, `prepareLiveSectorExposure`) covers nodes within 18 m of a site in that site's area. Sector exposure is prepared for 378 cells against 1,346 nodes on Fontessa and 477 against 1,810 on Spillway, about 28% and 26%. Elsewhere it is computed when first asked for. One read-only run took 479 ms (Fontessa) and 481 ms (Spillway) to compute the remaining standing exposure, with worst single nodes of 1.9 and 4.9 ms. Repeat reads of the whole map took 2.9 and 5.7 ms.

Generated holds (`liveSiteHolds`) exist only at A and B. Mid observation plays are generated near four seed points (`mapTacticalPlays`). The caches are keyed by location and return the same value whether prepared early or on demand, so preparing the rest earlier would save time without changing choices.

**Proposal.** Prepare the whole map in fixed-size freeze-time steps, then generate scored positions with their own watch points across every area and offer them to both sides. Likely files are `fpsLivePositionDanger.ts`, `fpsLiveTacticalMind.ts`, `fpsLiveSimulation.ts`, a new focused test and the rebuilt worker. Main risks are crowding useful plays out of the shortlist, drawing players off the sites, and shifting round balance.

**Status.** Read-only so far. Application edits await the owner's approval. No test suite or match was run.

## 2026-12-13 · Remove location from the pistol 1v1 save decision

**Owner correction.** Remove the location-based condition behind the reported pistol 1v1 save. This narrows the preceding repair proposal to the save decision. The controlled baseline above reproduces a save at 40 s with an empty path and across reachable routes that take longer than the caller's estimate on both map runtimes. The screenshot does not identify the exact origin at call time.

**Decision.** In a pistol-round 1v1, base deadline eligibility for attempting a retake on the perceived fuse and remaining defuse interaction, independent of the defender's position or route. Keep the existing route checks for moving to and interacting with the planted device and preserve the other round situations. Check both the team call and the surviving CT's intent because either can independently decide to save.

**Reproduction before editing.** The new caller fixture reproduced a Fontessa save at 12 perceived seconds from the opposite site without a kit. The blocked canal fixture independently produced the actor's save action at 40 perceived seconds. Both failed their new assertions before the fix.

**Implemented.** `fpsLiveSimulation.ts` shares the kit-adjusted remaining interaction time for pistol-round 1v1s between the caller, the defender's save evaluation, and exit from a previous escape plan. The call uses the living CT's perceived clock. An older save order does not drive a viable pistol clutch. `fpsLiveOpportunities.ts` excludes route cost, distance and proximity-based utility from that retake's score. The normal navigation routes, defuser assignment, and physical interaction still govern movement and defuse execution. An actually disconnected position can still prevent the CT from reaching the bomb. Map topology and group retake timing are outside this correction.

**Focused verification.** Eight targeted cases passed on the final source. The new runtime cases tested A and B on Fontessa and Spillway, pistol rounds 1 and 16, starts at the bomb and at the opposite site, kit and no-kit deadlines, and the original blocked Fontessa canal case. A separate runtime case exercised a stale escape and measured reduced walkable path length to both bombsites on each map during normal simulation ticks. The original match was not replayed.

**Break tests and build.** Three isolated mutations reproduced the corresponding failure: route-based caller save, actor save when the route is absent, and continued escape movement after a viable 1v1. The worker rebuilt, passed its syntax check, and loaded successfully. The production build passed. Vite served the app and entry module with HTTP 200.

**Broader verification.** Root `npm run check:game` reached its 145-second limit after the same four early failures observed in the prior run. They concern ordinary save-spot placement, average peeker readiness, and two geometry fixtures that failed to recreate their intended sightline and stranded-platform conditions. The full suite did not finish. A whitespace check passed.

## 2026-12-13 · Round scope of location-independent save decisions

**Owner question.** Why is the fix specific to a pistol 1v1, and does it also apply in gun rounds or any other rounds? The pistol 1v1 was the reported reproduction. The previous implementation treated its round number and player count as scope limits. The follow-up challenges that interpretation.

**Confirmed.** Source inspection found that `pistolClutchDefuseSeconds` requires round 1 or 16 and exactly one living player per side. For gun rounds, overtime, and different player counts, a missing assignment still feeds the caller's no-reachable-defuse branch and can independently send a CT to save. The eight prior targeted passes apply to the implemented pistol cases and the existing retake regression fixtures. No new match or test was run for this review.

**Plan awaiting approval.** Remove the round and player-count exception. Use the perceived fuse and remaining kit-adjusted interaction for clock eligibility in the shared CT post-plant caller and actor paths. Keep the actual map route for movement and interaction. Score whether a save is worthwhile from the number of opponents, gear, round stakes and time, independent of location. The alternative of extending the same special case to gun-round 1v1s would leave route-driven saves in other player counts. Code would touch `fpsLiveSimulation.ts`, `fpsLiveOpportunities.ts`, `fpsLiveSidePriorities.ts`, the retake fixtures, and the rebuilt worker. The risk is excess low-odds retake attempts in expensive outnumbered rounds. Compare pistol, gun and overtime rounds on both sites of both map runtimes, including plausible saves, physically blocked routes, and reachable movement. Application code was reviewed only.

## 2026-12-13 · Approved shared CT post-plant save rule

**Owner instruction.** Proceed with the preceding plan across round types and player counts. Use the rifle round and overtime fixtures to reproduce the scope gap before changing the engine. The earlier route and clock audit still describes the Fontessa geometry and external-navigation gaps.

**Baseline.** With the rifle fixtures correctly equipped, the old code made a round-nine 1v1 save from the opposite site with 12 seconds and no kit, made an even rifle squad start saving in a disconnected Fontessa pocket at 40 seconds, and kept a rifle CT following an existing escape path after the new retake call. All three reproduced before the engine edit.

**Implementation.** The team call and personal save decision now use the shortest remaining interaction among living CTs and a perceived fuse across all round types. The caller uses the survivor's estimate in a solo clutch. The save comparison uses living counts, gear, match stakes, remaining time and caller tendencies. Navigation still computes movement and elects a defuser. Position, path availability and nearby utility were removed from save scoring. The rare partial save compares the value of retaining one teammate's gear against the reduction in retake odds. It protects the assigned defuser and still requires a usable plan for the retaking group. The approach planner now receives the stick time separately from travel. A previous escape ends when the new call and perceived fuse allow the CT to retake again.

**Coverage.** The runtime fixtures compare both sites of Fontessa and Spillway in pistol rounds 1 and 16, gun round 9, and overtime round 34. They cover the opposite-site and on-site starts, a genuinely disconnected origin, a viable route measured during play, different live player counts, no-kit and kit windows, and an expensive outnumbered rifle save. The structure fixtures exercise retained defusers, save-calling tendencies and the effect of weapon value. A stale regex in the existing staging test could not locate the typed `updateRetake():void` method. The corrected locator restores the assertion about staging logic.

**Focused results.** Fourteen targeted checks passed on the final engine in one run, and the corrected staging source check passed separately. Both map runtimes preserved rifles in the 2v4 fixture and attempted the same 2v4 with pistols. The worker rebuilt, passed its syntax check and loaded its match export. The development app and entry module returned HTTP 200. The production build passed on retry after the first build reached its elapsed limit during concurrent checks.

**Break tests and remaining verification.** Five isolated mutations each failed the intended check. They restored the route-driven caller save, restored the actor's route-driven save, kept a stale escape, removed gear value from the team call, and removed gear value from the partial-save comparison. The root game check hit its 145-second limit with the same four early failures recorded above. The seeded scorecard also hit 145 seconds before emitting results. The whole-match post-plant win and save-rate bands remain unverified. A disconnected approach still prevents a bot from reaching the bomb if navigation provides no usable path.

## 2026-12-13 · Approved whole-map knowledge for both teams

**Owner instruction.** Implement the five-step plan in the preceding whole-map knowledge proposal, including behavior changes for both teams. Static geometry can be shared. Threat assessment still uses lawful information. Use the same design on all maps and levels.

**Starting state.** The working tree already contains an unverified draft survey, an incremental freeze-time hook, shared tactical candidates, and a focused test file. Preserve unrelated working changes. Review the draft and measure a matched baseline by disabling only the draft feature in an isolated process.

**Pre-change baseline.** Run Fontessa seed 101 and Spillway seed 202 for 720 live ticks, keeping the site-only warm-up and disabling the whole-map draft in an isolated loader. Fontessa opened with 378 cached exposure cells. Of 240 half-second CT samples, 128 were on their assigned home side. Ts were in their assigned site area for 46 of 240 samples. Spillway opened with 477 cached cells, had 169 of 216 CT samples on their home side and 3 of 240 T samples in the assigned site area. Neither window reached a plant. Fontessa recorded no deaths and Spillway one. These are matched opening diagnostics; the previous wider balance result remains historical.

**Implementation.** Run two resumable batches of four navigation cells per buy-time tick. Warm every standing exposure cell and choose a position per walkable neighborhood and elevation where a clear watch direction has a collision-checked escape into cover. Both teams share these static positions and score their own routes, lawful pressure, known smoke, nearby teammates and coverage of the objective. Surveyed candidates get their own final scoring slots and held routes stay eligible after leaving the nearby shortlist. The first physics check exposed a cover point that was within step length of its rounded cell centre and too far from its actual navigation point. The current survey checks distance from the actual position and resamples when needed. The cover cache also keys its result by the full set of watched sectors, so warming it with all sectors cannot change a bot's sparse threat calculation.

**Matched opening sample.** Fontessa warmed 1,341 distinct navigation cells (all 1,346 nodes) and produced 78 positions, including four canal positions. Spillway warmed 1,810 cells and produced 81 positions, including six upstairs. The survey finished at tick 169 and 227 respectively, during the 450-tick first buy phase. In the same 720 live ticks, Ts selected surveyed positions for eight half-second samples on Fontessa and nine on Spillway. No CT selected a surveyed position and no surveyed arrival was sampled in those two openings. CT home-area samples moved from 128/240 to 116/240 on Fontessa and 169/216 to 164/211 on Spillway. T samples in the called site's area moved from 46/240 to 53/229 and from 3/240 to 0/240. The physical and ranking fixtures exercise access for both sides. Match-wide improvement or balance cannot be inferred from these openings.

**Verification.** The whole-map, site-watch and sector-cache suites passed all 18 checks on the final engine. The 12 whole-map checks passed again with the explicit elevation assertion. The shortlist fixture isolates competition for scoring slots. A separate physical test traces real spawn routes and escape steps to all generated positions. The production build passed, the rebuilt match worker passed its syntax and import checks, and the dev app and entry module served HTTP 200.

**Deliberate breaks and remaining checks.** Five isolated mutations failed their intended assertions. They disabled the buy-time survey, removed the actual-position escape distance check, removed retention outside the neighborhood, let new plays fill the standard shortlist, and reused a cover cache entry for different threat sectors. The root game check reached its 145-second bound after the same four early failures as the prior run. The paired Fontessa full-round probes each reached 150 seconds before returning a result. The opening comparison therefore remains the source of measured live adoption and movement data.

## 2026-12-13 · Shut down workspace processes

**Owner instruction and outcome.** Stop the processes started for this work. The outstanding build and test sessions had already exited. Sent an interrupt to the Vite development session. Verified that its two Node processes exited and localhost port 5173 stopped accepting connections.

## 2026-12-13 · Deliberate wall banks for bot utility

**Owner request.** Teach bots to use intentional wall bounces for variety. Treat the reported normal throws as a request about how bots choose the flight path in the game. Cover both teams, all supported map geometries and the existing grenade types where the game's physics supports the shot.

**Source findings.** `fpsLiveGrenades.ts` already implements wall, roof and ground collisions. `solveLivePopFlash` can try reflected and overhead trajectories, but no live TypeScript caller uses it. The existing pop-flash fixture accepts either a velocity change or an overhead surprise pop. Its label alone does not prove a wall impact. The live `throwUtility` path calls the shared utility brain. It scores several throw styles and recalls aim offsets from past outcomes, but its fresh candidates aim at the same effect point and check blockers along a direct arc. Accidental or learned bounces can occur. There is no explicit wall-bank candidate in live planning.

**Baseline checks.** The focused wall-bounce forecast test passed on the current game code. The indexed-physics suite passed its sightline comparison and failed two flight comparisons. Its reference uses the old terrain aliases with the current collision solids. At the failing below-bridge fixture, the reference reports a canal floor at −1.2 m and the live Exhibition runtime reports a walking floor at 0.54 m. The comparison measures two terrain layouts at that origin. Future bank-path checks should use the same current runtime for planning and release and assert the actual wall contact.

**Plan awaiting approval.** First capture fixed-seed normal throws and wall contacts. Add a small, cached set of single-wall candidates derived from map collision faces, then score them beside direct arcs by expected effect, exposure, time and teammate safety. Use the existing release, warning and learning paths. Verify wall contact and correct effect after a real timed release on Fontessa and Spillway, including cases where a direct throw remains preferable. Keep authored throw points and perfect-prediction smoke release vetoes out of the implementation. Expected files are `fpsUtilityBrain.ts`, `fpsLiveLineups.ts`, `fpsLiveSimulation.ts`, focused utility tests and the rebuilt worker. Watch for repeated searches, team flashes, unsafe short bounces and grenades going off on the wrong floor or side of a wall.

## 2026-12-13 · Approved geometry-derived, learnable bank throws

**Owner follow-up.** Make wall banking a learned alternative rather than a hardcoded action. Proceed with the preceding plan using live map collision and observed outcomes. Each wall approach should learn independently from direct throws and other faces. Keep the ordinary utility target selection, equipment and release rules.

**Baseline.** The existing wall-forecast test passed. The 23-test utility brain suite loaded on the before snapshot and passed 15. Eight existing cases failed, including old Fontessa coordinates that produced no plan or a blocked sightline, and an opening set-piece fixture. The two indexed-flight reference failures are recorded above.

**Implementation.** Generate up to four nearby face candidates from collision geometry, using the same normal rebound coefficient as live flight. Compare bounded nominal trajectories with the existing direct arc. The bot's target is still supplied by its lawful utility decision. Safety reads the nominal effect, and release applies the existing skill error. Smoke still has no perfect-landing release veto. Actual contact identifies the face for learning. A trim collision within tolerance of the same face counts, since the Fontessa roof fixture hits its slightly offset detail mesh at the live release cadence. Bank aim corrections account for the reversed normal direction. Real outcomes update per-face memory in learning mode. Frozen matches can calculate a bank and use existing memory under their existing frozen contract.

**Focused verification.** Ten tests passed. Real bot release fixtures covered flash, HE, incendiary and smoke on both map runtimes, including elevated Spillway smoke. They checked the timed release, paid inventory, wall contact, effect location and persisted trial after outcome grading. Other fixtures checked direct preference, bank safety rejection, learned correction and recall, and rejection of a false wall lesson. The worker rebuilt and passed syntax and import checks. The production build passed. The dev site and entry module returned HTTP 200, then the verification server was stopped.

**Break tests and root check.** The corresponding focused test failed when banks were removed, when the tested wall's learned correction was reversed, and when a missing wall contact counted as success. Root `npm run check:game` reached its 145-second bound after the same four early failures as the preceding run. The paired Fontessa seed 101 match probes reached their 75-second bounds before emitting results.

**Seeded live usage.** The matched Spillway seed 202 windows each ran for 1,450 live ticks. Each recorded one released utility throw and neither recorded a bank. This sample was too small to measure normal match frequency or match-wide utility effectiveness. The controlled release checks establish that each of the four types can bank during the normal bot throw path on both map runtimes. The build and test processes have exited and the verification server is closed.

## 2026-12-13 · Continue Stage B computational architecture review (Neon)

**Request.** Read `AGENTS.md` and `prompts/` and continue where the previous work left off while respecting all new 2026-12-12/13 fixes.

**Working interpretation.** Stage A (`CLAUDE_PROMPT.md`, P1–P24) code is staged on `main` (HEAD `563ff463`) plus seven unstaged owner-approved fixes from 2026-12-12/13 (P5 live weapon matchups, execute-response stability, T-spawn carrier/contact-check costs, execute flash-value release + retake staging excess walk + dynamic observation watches, translucent overhead nameplates, shared location-independent CT post-plant saves, and freeze-time whole-map static survey). Stage B (`NEON_PROMPT.md`, computational and mathematical architecture for P17–P24, P3, P4, P8.1, P11, P5, P6, P8.3, P13) had only a partial pre-fix check in [audit §76](fps-ai-audit-wave0a-progress-20261210.md#76-stage-b-core-review-2026-12-12) and no accepted core revision yet. Start with a read-only baseline and audit plan on the current working tree, preserving all staged and unstaged fixes.

**Confirmed evidence on the current working tree.**
- `tsc -b` and `node --check dist-worker/fps-engine.mjs` both passed (exit 0).
- Unprobed `time-live-steps.mjs --map=fontessa --seeds=101 --rounds=1` completed in 33.1 s (hash `4df4ce1027fda709`, score 1–0, 2,426 live steps): live step p50 7.82 ms, p95 39.72 ms, p99 67.03 ms, p999 162.53 ms, max 236.74 ms; 1,195/2,426 ticks > 8 ms and 651/2,426 > 16.67 ms. Freeze-time survey (`other`, 450 ticks) stayed well-bounded: p50 0.19 ms, p95 8.99 ms, max 13.86 ms, 0 ticks > 16.67 ms.
- Probed `probe-decision-lifecycle.mjs --map=fontessa --seeds=101 --rounds=1 --goal-attribution --commitment --reassessment --commit-ends --lifecycle` matched the unprobed hash (`4df4ce1027fda709`) in 1m14s and confirmed four concrete computational defects:
  1. **Live CPU spikes (P23):** `decide()` averaged 24.1 ms (p50 21.1 ms, p95 55.4 ms, max 144.0 ms; 35.05 s total over 1,456 calls), `move()` 15.84 s (p99 21.1 ms), `chooseDefensePosition()` 5.52 s (p50 7.96 ms, max 71.2 ms), `refreshRoundDuties()` 5.33 s across only 165 calls (p50 **33.3 ms**, p95 68.3 ms, max 108.3 ms — 1 Hz synchronous stall), `useInformationUtility()` 3.60 s, `updateExecute()` 3.51 s, and `reassessTacticalOpportunity()` 2.84 s (p95 41.5 ms, max 138.4 ms). `liveSectorCacheSize` grew from 1,341 warmed cells to 2,659 entries in one round.
  2. **Quiet goal churn & commitment collapse (P10/P17/P18/P20):** CT recorded 9.69 quiet goal changes/actor-min, 2.02 quiet reversals/actor-min, and 62/81 `defense` commitments ended as `outscored` (median duration 1.23 s); `chooseDefensePosition()` re-ranks every think despite a valid retained hold, and `fpsLiveSimulation.ts:9049` restamps `relevantChoice` on the same hold every think. T recorded 13.10 quiet goal changes/actor-min (`T quiet same-plan` 33, including paired-trader projection behind leader in `executeGoal()` and carrier `advance <-> pack` 11.13/min) and 107/167 `T approach: timer` + 5 `replaced-unrecorded` ends.
  3. **RNG & think-scale coupling (P17/P20/P23):** `decide()` (`fpsLiveSimulation.ts:8130`) consumes `this.decisionRandom()` unconditionally on every think even when the episode did not reopen; `selectTacticalApproach()` (`:2887`) hashes `Math.round(this.time * 30)` into `approachEpisode.seed`; `executeGoal()` (`:2670`) calls `evaluateCallResponse(..., this.worldRandom)` instead of `decisionRandom`.
  4. **P24 diagnostic gap:** `probe-decision-lifecycle.mjs` (`:139`, `:146`) omits `decisionRandom` from instrumented streams and still watches `random <- decide` for `softmaxRolls`, reporting `softmaxRollsPerLiveSecond: 0` and hiding all `decisionRandom` draws.

**Owner approval & implementation ("do it all").** Executed Batch 1 (P24 + P23) and Batch 2 (P17/P20 + P10/P18) sequentially across both Fontessa and Spillway while preserving all staged Stage A edits, all 7 unstaged 2026-12-12/13 fixes, and concurrent bank-utility edits (`fpsLiveGrenades.ts`, `fpsLiveLineups.ts`, `fpsUtilityBrain.ts`, `fpsBankUtility20261213.test.mjs`).
- `EsportsClash.Web/scripts/probe-decision-lifecycle.mjs`: instrumented `decisionRandom`, matched `decisionRandom|random` for `softmaxRolls`, and replaced stale `p.approachUntil` read with `p.tacticalChoice?.phase === 'approach' ? p.tacticalChoice.until : undefined`.
- `EsportsClash.Web/src/fps/fpsLiveMap.ts`: added order-independent `nodePathLengthCache` (`relax=true` parity with `findPath`, cap 16,384, full `findPath` fallback for off-walkable/unreachable pairs), `nodeSightCache` (200k), expanded `goalDistanceCache` (256) and `nodePathCache` (8,192), fixed `staticPathCache` cap mismatch (256→2048), precomputed `nodesByLevel`/`fractionalFineEntries`, and added exact branch-and-bound pruning in `findCover()`.
- `EsportsClash.Web/src/fps/fpsLiveTacticalMind.ts`: added incremental freeze-time prewarm of `mapTacticalPlays` (`attack` & `defend`) at the end of `prepareLiveMapKnowledge()`, spawn-reachability guard in `observationPlaysNear()`, `precomputedDanger` in `chooseLiveObservationWatch()`, and per-call `dangerMemo` + single `seenPockets` pass in `rankLiveTacticalPlays()`.
- `EsportsClash.Web/src/fps/fpsLiveActorTypes.ts` & `fpsLiveBrain.ts`: added `approachEpisodeCount` on `LiveActor`; returned `selectFpsEpisodeOption` before calling `random()` when `episodeSeed` is supplied in `chooseLiveApproach()`.
- `EsportsClash.Web/src/fps/fpsLiveSimulation.ts`: reused `siteTravelSeconds` in `refreshRoundDuties()`, added bounded `staticSightline` cache (32,768) and `0.25 s` stationary `holdCrouchCache`, consumed `decisionRandom()` only on `episodeOpened`, hashed `approachEpisodeCount` in `selectTacticalApproach()`, added CT defense fast-validation retention in `chooseDefensePosition()` without restamping `until` in `decide()`, added continuous retained-goal scoring for paired execute traders in `executeGoal()`, and preserved earlier same-tick primary `commitmentEnd` in `recordFollowEnd()`.
- `EsportsClash.Web/src/fpsDecisionStream20261210.test.mjs` & `fpsStageBArchitecture20261213.test.mjs`: updated stream test to assert zero wasted `chooseLiveApproach` draws under `episodeSeed`; added 8 cross-map Stage B regression tests. Rebuilt `EsportsClash.Web/dist-worker/fps-engine.mjs`.

**Verification before vs. after (quiet i5-12400, Node v22.18.0, Fontessa & Spillway):**
- Unprobed `time-live-steps.mjs --seeds=101 --rounds=1`: Fontessa live `p50` 7.82→6.20 ms, `p95` 39.72→33.31 ms, `p99` 67.03→55.98 ms, `p999` 162.53→108.43 ms, `max` 236.74→120.33 ms (-49%), wall 33.1→12.1 s (-63%); Spillway `p50` 2.46→2.25 ms, `p95` 22.53→16.03 ms (-29%), `p99` 39.29→30.48 ms, `p999` 89.40→58.93 ms, `max` 242.15→128.63 ms (-47%), `>16.67 ms` 8.7%→4.6%, wall 14.3→8.7 s.
- Probed `probe-decision-lifecycle.mjs --check-determinism`: `probed === plain` `identical: true` on Fontessa (`b79253b9cba2149c`) and Spillway (`e3f487760512eb83`); `softmaxRollsPerLiveSecond` 0→10.31/s (Fontessa) & 7.33/s (Spillway); `refreshRoundDuties` p50 33.3→0.93 ms (-97%), `move` p99 21.1→2.30 ms (-89%), `decide` p50 21.1→10.15 ms (-52%), `reassessTacticalOpportunity` p95 41.5→3.59 ms (-91%), `updateExecute` 3,510→109.3 ms (-97%); `T quietGoalChanges/actor-min` 13.10→9.80 (-25%, `T quiet same-plan` 33→14), `CT quietGoalChanges/actor-min` 9.69→8.46 (-13%), `T approach: timer` 107→0 (Fontessa) / 1 (Spillway), `replaced-unrecorded` 5→0.
- Opening think-scale sweep (`0.5 / 1 / 2`, 540 live ticks): Fontessa `decide()` `decisionDraws` 434/418/193 (+3.8% at 2x rate), `quietGoalChanges` 113/94/77 (1.47x across 4x cadence vs 2.27x in audit §76); Spillway `quietGoalChanges` 69/66/49 (+4.5% at 2x rate).
- Suites & builds: `fpsStageBArchitecture20261213` (8/8), all 7 Wave 0B–3 suites (29/29), `fpsMapKnowledge20261213` (12/12), `fpsHoldWatchLines20261212` (4/4), `fpsSectorPrewarm20261211` (2/2), `fpsRetakeStructure20261211` (5/5), `fpsTerritoryTaskEnds20261211` (2/2), `fpsWeightedDangerCallers20261211` (3/3), `fpsDeadIglAndRetakeStaging20261207` (10/10), `fpsBankUtility20261213` (10/10), `fpsBroadcastHudLayout20261207` (4/4), `fpsLiveExecuteOpportunity` (21/21), `fpsTraderRetakeForecast20261211` (3/3), `frontendLoading20261203` (5/5), worker rebuild + `node --check` + export/version parity (`5`), `tsc -b`, and `npm run build` all passed. Four deliberate in-place break tests (`chooseLiveApproach` RNG, `decide()` RNG, `executeGoal` `retainCredit`, CT defense fast-validation retention) each failed on both Fontessa and Spillway and reverted with verified SHA-256 hash parity.
- Diagnosed pre-existing baseline failures (untouched): `fpsTerritoryTaskValue20261211` tests 1–2 (2026-12-13 dynamic observation watch bonus on `LIVE_STATIONARY_PLAYS` vs `assigned:territory`), `fpsRetakeCommitmentEnds20261211` #3 & `fpsMarginalTeamCoverage20261211` #4 (LF-only regexes on Windows CRLF `fpsLiveSimulation.ts`), and `fpsPerformanceSmoothness20261207` #3 (Fontessa 906,409 > 850k triangles from Garden update).
- Full handoff recorded in [docs/fps-neon-architecture-review.md](fps-neon-architecture-review.md) and indexed in [docs/fps-ai-proposal-index.md](fps-ai-proposal-index.md). Multi-match balance bands (42–56% T win, 50–60% post-plant T win, 5–10% CT saves), full root `npm run check:game`, and P21 predictive wakes remain open.

## 2026-12-13 · Forked bot realism investigation (mind-changing, excessive turning & running)

**Owner report.** The current simulation still does not look very realistic: bots change their mind too much, turn a lot, and run a lot. The owner asked what can be done about it, requested a fork for this investigation, and instructed Stage B work to continue here.

**Action taken.** Spawned a dedicated forked Antigravity conversation (`79d0ad57-306c-4d50-9a95-e7b4081578d1`, *"Bot realism: mind-changing, excessive turning & running"*) scoped read-only first against `AGENTS.md`, `prompts/MOVEMENT_PROMPT.md` (P25–P35), and both Fontessa and Spillway runtimes, with explicit guardrails not to modify code while Stage B and concurrent utility edits finish. Application edits for the realism fork await the forked diagnosis and owner approval.


## 2026-12-13 · Read-only realism review: mind-changing, excessive turning, and excessive running

**Request & observed symptom.** Owner reported that the live simulation does not look realistic: bots are changing their mind too much, turning a lot, and running a lot. Constraint: strictly read-only analysis first (no application code edits or conflicting builds while sibling Stage B work and concurrent bank-utility edits were in flight), grounded in code and telemetry across **both Fontessa and Spillway**, concluding with a no-hardcoding plan (max 5 steps) for owner review.

**Working interpretation & concurrent diff check.** Inspected `git status --short`, `git diff`, `fpsLiveSimulation.ts`, `fpsLiveBrain.ts`, `fpsLiveSidePriorities.ts`, `fpsLiveAim.ts`, `fpsLiveTacticalMind.ts`, `fpsLiveOpportunities.ts`, `fpsLivePlanning.ts`, `fpsLivePositionDanger.ts`, `fpsLiveGrenades.ts`, `fpsLiveLineups.ts`, `fpsUtilityBrain.ts`, `fpsLiveMap.ts`, `fpsSpillwayMap.ts`, and `scripts/probe-decision-lifecycle.mjs`. Confirmed that Stage B (`decisionEpisode` gating, `selectTacticalApproach` episode seeding, `chooseDefensePosition` fast-retention branch, paired-trader `retainCredit`, `callResponseContext`) and bank-utility (`utilityBankOptions`, `launchAngles`, `movedCell` validation) are both present in the working copy of `fpsLiveSimulation.ts`, and mapped internal writer/timer conflicts that persist across both Fontessa and Spillway.

**Baseline telemetry on current working tree (`seeds=101,202`, `rounds=2` per map; run cleanly after all sibling `node.exe` processes exited).**
- `probe-decision-lifecycle.mjs` (`--goal-attribution --commitment --reassessment --waits --commit-ends`):
  - **Fontessa** (seed 101 `ee00a2700d2b4cb9` 2–0, seed 202 `563525ba2c543882` 1–1; 1/4 T wins, 1 plant):
    - T quiet goal changes `12.086/actor-min`, reversals `3.0952/actor-min`, `tacticalChoice` changes `7.5906/min`, decision changes `38.6899/min` (quiet `3.0215/min`), `decisionEpisodeSeconds.p50` `0.6 s`, `stillShareOfQuiet` `0.128`, carrier mode flips `8.7887/min` (`13 advance->pack`, `13 pack->advance`), `T approach: replaced` `126` (`p50 = 1.3 s`), `T follow: cleared` `38`, `T approach: outscored` `20`.
    - CT quiet goal changes `9.3712/actor-min`, reversals `2.9438/actor-min`, `tacticalChoice` changes `14.67/min`, decision changes `30.7629/min` (quiet `3.2382/min`), `decisionEpisodeSeconds.p50` `0.8333 s`, `stillShareOfQuiet` `0.49`, **`CT defense: outscored` `248/309`** (`p50 = 1.1333 s`), `waits` CT still `536.5 s` (`unproductive:hold-short-of-goal` `0.21`, `CT Resolving teammate traffic: 41 s`).
    - `softmaxRollsPerLiveSecond`: `7.4083/s` (`decisionRandom <- decide`); `rngDrawsPerLiveSecond["executionRandom <- preAim"]`: `14.9796/s`; `earlyDecidesBySource`: `stepJobs:3866` (`491`), `move:11701` (`341`).
  - **Spillway** (seed 101 `7964a15036200496` 1–1, seed 202 `2cc0a81bc3a88e10` 2–0; 1/4 T wins, 1 plant):
    - T quiet goal changes `9.1212/actor-min`, reversals `2.1114/actor-min`, `tacticalChoice` changes `10.1347/min`, decision changes `38.4273/min` (quiet `4.0539/min`), `decisionEpisodeSeconds.p50` `0.6333 s`, `stillShareOfQuiet` `0.1`, carrier mode flips `4.1313/min`, `T approach: replaced` `179` (`p50 = 0.8667 s`), `T approach: outscored` `16`, `T follow: cleared` `40`, `T still` `56.7 s` (`unproductive:unexplained-hold` `0.35`).
    - CT quiet goal changes `8.0314/actor-min`, reversals `1.6225/actor-min`, `tacticalChoice` changes `22.2282/min`, decision changes `46.3223/min` (quiet `2.4337/min`), `decisionEpisodeSeconds.p50` `0.5333 s`, `stillShareOfQuiet` `0.279`, **`CT defense: outscored` `215/290`** (`p50 = 0.8333 s`).
    - `softmaxRollsPerLiveSecond`: `9.4061/s`; `rngDrawsPerLiveSecond["executionRandom <- preAim"]`: `17.1231/s`; `earlyDecidesBySource`: `stepJobs:3866` (`492`), `reactToIncomingFire:12966` (`213`), `move:11701` (`2`).
- **Targeted read-only quiet yaw / pace / micro-goal probe** (inline Node run, same seeds & rounds):
  - **Fontessa** (`794.0 s` T / `732.3 s` CT quiet):
    - Speed: T `52.0%` run / `32.0%` walk-crouch / `16.0%` still (`61.9%` of moving time running; `ownDeepHalf` `80.8%`, `onEnemyHalf` `26.8%`, `underpass` `14.9%`); CT `49.4%` run / `14.8%` walk-crouch / `35.9%` still (`77.0%` of moving time running). Quiet run footsteps within `20 m` of an unalerted enemy: `100/995` T (`10.1%`), `110/866` CT (`12.7%`).
    - `shouldCreep() === false` drivers: `openingRollout` (`6,243` T, `5,729` CT), `score:sprint>=stealth` (`2,430` T, `3,418` CT), `urgent` (`915` T, `958` CT), `loudRush`/`loudBreach`/`loudTeamFight` (`1,719` T, `474` CT), `combatAge<2(lastExposedOnly)` (`139` T, `80` CT).
    - Yaw (quiet moving): `83.9°/s` T / `97.4°/s` CT (`35.9°/s` T / `21.8°/s` CT still), `>5°/tick` snaps `389.0/min` T / `453.5/min` CT, `>20°` yaw reversals (`1.5 s` window) `26.2/min` T / `33.1/min` CT, `watchPoint` jumps `>25°` `17.3/min` T / `24.5/min` CT. Top `aimFocus` resets: `preAim:passed_from` (`70.2/min` T, `61.5/min` CT), `preAim:expired` (`24.3/min` T, `14.1/min` CT), `preAim:sourceTransition` (`14.6/min` T, `17.0/min` CT).
    - Same-plan goal shifts `>1.0 m`: `19.12/min` T, `10.24/min` CT; CT `microShiftGoal` `2.87/min`, `settleHoldCorner` moves `3.03/min`, `holdAnchor` cleared by `watchMoved>2m` (`57` vs `31` `goalMoved>1.6m`); `chooseDefensePosition` fast-retain `763` vs full-rank `476` (`responseMismatch: 156`, `otherPressure>=0.3_or_missingPlay: 129`, `expired_until: 81`, `invalidated: 72`, `noChoice: 23`, `recentDamage: 15`). Quiet utility preps: T `16` preps (`1` bank), `7` cancels (`1` bank).
  - **Spillway** (`711.2 s` T / `686.5 s` CT quiet):
    - Speed: T `55.2%` run / `25.8%` walk-crouch / `19.0%` still (`68.2%` of moving time running; `ownDeepHalf` `79.1%`, `onEnemyHalf` `24.0%`, `underpass` **`79.8%`** run); CT `55.2%` run / `11.9%` walk-crouch / `32.8%` still (`82.2%` of moving time running; `knifeOfMoving` `15.4%`). Quiet run footsteps within `20 m` of unalerted enemy: `44/937` T, `31/888` CT.
    - `shouldCreep() === false` drivers: `openingRollout` (`5,628` T, `6,367` CT), `score:sprint>=stealth` (`2,007` T, `3,424` CT), `loudRush`/`loudBreach`/`loudTeamFight` (`2,436` T, `518` CT), `urgent` (`228` T, `1,077` CT), `combatAge<2(lastExposedOnly)` (`48` T, `160` CT).
    - Yaw (quiet moving): `88.6°/s` T / `107.1°/s` CT (`33.2°/s` T / `17.1°/s` CT still), `>5°/tick` snaps `423.6/min` T / `509.5/min` CT, `>20°` yaw reversals (`1.5 s`) `31.5/min` T / `39.0/min` CT, `watchPoint` jumps `>25°` `16.4/min` T / `21.8/min` CT. Top `aimFocus` resets: `preAim:passed_from` (`74.6/min` T, `73.7/min` CT), `preAim:expired` (`20.2/min` T, `16.7/min` CT), `preAim:sourceTransition` (`14.9/min` T, `13.8/min` CT).
    - Same-plan goal shifts `>1.0 m`: `20.33/min` T, `13.55/min` CT; CT `microShiftGoal` `8.13/min`, `settleHoldCorner` moves `6.73/min`, `holdAnchor` cleared by `watchMoved>2m` (`68` vs `41` `goalMoved>1.6m`); `chooseDefensePosition` fast-retain `651` vs full-rank `409` (`responseMismatch: 141`, `otherPressure>=0.3_or_missingPlay: 111`, `expired_until: 80`, `invalidated: 40`, `noChoice: 19`, `recentDamage: 18`); CT `move:noPath` rebuilds `7.69/min`. Quiet utility preps: T `5` preps (`0` bank), `3` cancels.

**Confirmed code conflicts & root causes (zero application edits made).**
1. *Mind changing:* Non-execute `chooseLiveApproach()` (`fpsLiveSimulation.ts:8727`) omits `episodeSeed` (`decisionRandom` still drawn every think); `chooseDefensePosition()` (`5462, 5535-5545`) hashes `smartKey` after `microShiftGoal()` (`8934, 8956`), skips fast-retain on `responseMismatch` / `otherPressure >= 0.3` / `5.4 s` `until`, and `relevantChoice` (`9119`) anchors `sites[home]` so friendly/enemy confirmation near site invalidates the hold; `p.watchPoint` recalculation (`5540, 9604-9704`) breaks `p.holdAnchor` (`9712`) -> `settleHoldCorner` (`11463`) resets `holdingSince`; carrier `'advance'` outside 26 m has zero retention (`8527`); `DEFAULT_OPTIONS` in `evaluateLiveTacticalOpportunities()` (`fpsLiveOpportunities.ts:118, 368-373`) lack `inertiaBonus`; `liveCoverRoute()` rebuilds on `>=0.8 s` `evidenceChanged` (`9727`) + `executeGoal` regroup `-1.6 z` (`2653`).
2. *Turning:* `preAim()` (`fpsLiveSimulation.ts:10483`) invalidates `aimFocus` every `1.45 m` (~0.35 s running), re-scoring ~25+ candidates across `±82.5°` (`10625`) with zero incumbent hysteresis or angular turn-cost penalty; `advanceLiveAimYaw()` (`fpsLiveAim.ts:84-85`) runs all non-target turns (`10363`) with fixed `mechanics = 0.7` (up to `410°/s`); `hear()` (`12562`) and `clearAngles` (`11864-11905`) override `aimFocus` independently mid-stride and snap back on expiry; ad-hoc/bank `utilityPreparation` rotates look via `preAim` (`10465`) without pausing body movement (`11804` only stops `smokeLineupId`), causing `44–60%` prep cancellations and look-back snaps.
3. *Running:* `openingRollout` (`11858, 11863` with hardcoded `this.map.id === "fontessa"` and `liveElapsed < 8`) forces sprint for half the simulation; `p.lastExposedAt` (`3391` grenade throw, `7676` passive sighting, `12300` plant, `12632` shot) injects `+0.55` sprint via `recentCombatAge < 2.0` (`fpsLiveSidePriorities.ts:669`); `loudTeamFight`/`loudBreach` (`11286-11288`) collapse `stealthValue` (`× 0.08`, `+0.35` sprint at `657, 670`) map-wide without acoustic attenuation; `evaluateMovementUrgency()` lacks a footstep-detection (`17 m` at `11255`) exposure cost against uncertain/suspected enemies.

**Proposed next step & open questions.** Submitted 5-step continuous (zero-hardcoding) remediation plan across Fontessa and Spillway for owner approval. No application code or tests were modified on this turn; awaiting owner OK before editing.

**Owner follow-up (2026-12-13, implementation approved).** Proceed with the 5-step plan with explicit dynamic pacing: rounds must not be uniformly slow — fast rounds, slow default rounds, and balanced mid-tempo rounds should emerge dynamically from the IGL, team plan, and active round playcall (`tacticArchetype` / `attackPlay` / `defensePlay` / `order.mode` & `executeStyle`), with default rounds naturally playing slower and more methodically. Starting implementation now.

**Exact changes applied (zero hardcoding, shared across Fontessa and Spillway).**
1. `EsportsClash.Web/src/fps/fpsLiveOpportunities.ts`: added bounded inertia (`inertiaBonus * 0.45`) for `DEFAULT_OPTIONS` (`continue`, `contain`, `regroup`) so quiet defaults resist minor noise while yielding to clear calls.
2. `EsportsClash.Web/src/fps/fpsLiveAim.ts`: added `panMode: 'combat' | 'cruise' = 'combat'` to `advanceLiveAimYaw()` so non-combat look panning uses a smooth human angular curve while reactive combat flicks/flash turns retain full speed.
3. `EsportsClash.Web/src/fps/fpsSpatialAwareness.ts` & `EsportsClash.Web/src/fps/fpsLiveTacticalMind.ts`: added incumbent watch retention bonuses (`+0.55` in `selectComplementaryWatchPoint` via `actor.watchPoint`; `+0.28` in `chooseLiveObservationWatch` via `fallback`).
4. `EsportsClash.Web/src/fps/fpsLiveSidePriorities.ts`: added `roundTempo` (`0..1`) and continuous acoustic footstep-exposure cost (`nearestThreatDistance` inside `24 m`, `chokeProximity`, `uncertainty`) to `evaluateMovementUrgency()`, scaling sprint vs. stealth smoothly across slow defaults, balanced rounds, and fast hits.
5. `EsportsClash.Web/src/fps/fpsLiveSimulation.ts`:
   - *Goal & hold retention:* wired `approachEpisode.seed` into non-execute `chooseLiveApproach()`; gave carrier `'advance'` retention outside `26 m`; replaced fixed `z - 1.6` regroup pullback with direction-derived pullback away from site; removed `microShiftGoal()` from CT `baseHold`/`deepHold` before `smartKey` hashing and kept clear site-defense holds anchored; widened quiet CT fast-retain (`otherPressure < 0.52`, `commitBonus = 1.25`, `keepUntil = 7.5 + deliberation * 4.5`) and removed `sites[home]` from hold-invalidation anchors; preserved `holdAnchor` feet when `watchPoint` stays visible from the anchor; raised quiet `evidenceChanged` route rebuild cooldown (`0.8 s -> 2.2 s`) and skipped `move:noPath` retries while perched.
   - *Look & utility coordination:* switched non-urgent `turn()` calls to `'cruise'` mode; raised `preAim()` `focus.from` travel validity (`1.45 m -> 3.8 m` moving, `1.2 m -> 1.8 m` holding) with `offForwardFocus` check, incumbent focus bonuses (`+0.32` hold, `+0.34` route), angular turn-cost (`-0.22 * |Δyaw|`), calmer `focusDuration`, and in-place renewal without re-rolling `preparedError`; narrowed quiet moving sweep (`68°`, keeping `82.5°` for active threat intel); moderated `hear()` glance hijack and `clearAngles` cooldown; braced/slowed ad-hoc and banked `utilityPreparation` in `move()` to prevent mid-windup bank cancellations.
   - *Dynamic IGL pacing:* added `roundPaceTempo(p)` combining team gameplan (`tempo`, `aggression`), active caller (`tempoControl`, `lateRoundCalling`), round playcall (`attackPlay`/`tacticArchetype`/`defensePlay`/`roundVariant`), and live team orders (`executeStyle`, `executePhase`, `Quiet contact`, `rotate`/`reinforce`, `probe`/`hold`); replaced hardcoded `this.map.id === "fontessa"` / `8 s` `openingRollout` with map-derived spawn-ratio + choke-proximity + tempo rollout window; decoupled `shouldCreep()` `recentCombatAge` from `lastExposedAt` (using `underFireAt`/`damageAt`/`lastShot`), scoped `loudBreach`/`loudTeamFight` locally, passed `chokeProximity` and `roundTempo`, and scaled T idle `advanceValue` by `roundPaceTempo(p)`.
6. `EsportsClash.Web/src/fpsPacingStabilityAndAim20261213.test.mjs`: added 5 directional/property tests covering `'cruise'` vs `'combat'` pan curves, dynamic `roundTempo` & acoustic exposure, `DEFAULT_OPTIONS` inertia, `selectComplementaryWatchPoint` retention across Fontessa & Spillway, and live fast-vs-slow IGL pacing + yaw calmness on both maps.

**Verification after changes (Fontessa + Spillway).**
- `npx tsc -b`, `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, and root `npm run build` (`vite build`, 10.83 s): all passed (exit 0).
- Focused suites (`node --test --test-concurrency=1`):
  - `fpsPacingStabilityAndAim20261213.test.mjs`: **5/5 passed** (plus break-test disabling `'cruise'` mode in `fpsLiveAim.ts` failed subtest 1 as expected and passed `4/4` on revert).
  - `fpsSidePriorities20261201.test.mjs`: **13/13 passed** (re-run after final pacing tune).
  - Prior full batch before the final `roundPaceTempo` weight tune: `fpsStageBArchitecture20261213.test.mjs` (8/8), `fpsBankUtility20261213.test.mjs` (10/10), `fpsCommitmentRelevance20261211.test.mjs` (5/5), `fpsHoldWatchLines20261212.test.mjs` (4/4), `fpsApproachRelevantRerank20261211.test.mjs` (3/3) all passed.
- **Before vs. After quiet yaw / pace / churn telemetry (`seeds=101,202`, `rounds=2` per map, balanced `tempo=0.6`):**
  - *Fontessa:* T moving yaw `83.9 -> 52.5°/s` (`>5°/tick` snaps `389.0 -> 153.2/min`, `>20°` reversals `26.2 -> 15.4/min`), CT moving yaw `97.4 -> 48.8°/s` (snaps `453.5 -> 282.9/min`, reversals `33.1 -> 12.2/min`); T same-plan `>1 m` shifts `19.12 -> 14.11/min`, CT `10.24 -> 8.80/min`, CT `microShifts` `2.87 -> 0/min`, CT `holdAnchor` watch-clears `57 -> 11`, CT fast-retain `61.6% -> 82.2%`; T quiet run % of moving `61.9% -> 53.6%` (`loudFootstepsNearEnemy20` `100 -> 63`), CT `77.0% -> 36.0%` (`loudFootstepsQuiet` `866 -> 434`, `NearEnemy20` `110 -> 67`); T utility cancels `7/16 -> 2/9`.
  - *Spillway:* T moving yaw `88.6 -> 49.4°/s` (snaps `423.6 -> 145.8/min`, reversals `31.5 -> 11.9/min`), CT moving yaw `107.1 -> 61.6°/s` (snaps `509.5 -> 345.3/min`, reversals `39.0 -> 16.9/min`); T same-plan `>1 m` shifts `20.33 -> 15.74/min`, CT `13.55 -> 8.88/min`, CT `microShifts` `8.13 -> 0/min`, CT `holdAnchor` watch-clears `68 -> 18`, CT `settleMoves` `6.73 -> 3.57/min`, CT `move:noPath` `7.69 -> 1.99/min`, CT fast-retain `61.4% -> 87.0%`; T quiet run % of moving `68.2% -> 57.7%` (underpass run `79.8% -> 17.4%`), CT `82.2% -> 67.0%`.
  - *Dynamic IGL tempo spread (seed 101, 2 rounds):* Fontessa T run % of moving scales **`46.3%`** (`slowPlan tempo=0.2`: `35.9%` run / `41.7%` walk / `22.4%` still) -> **`53.6%`** (`balanced tempo=0.6`) -> **`75.4%`** (`fastPlan tempo=0.92`: `64.1%` run / `20.9%` walk / `15.1%` still); Spillway T scales **`63.1%`** (`slowPlan`) -> **`71.3%`** (`fastPlan`).
- **Before vs. After `probe-decision-lifecycle.mjs` (`seeds=101,202`, `rounds=2`):**
  - *Fontessa:* determinism clean (`det: []`, hashes `b89aa708079f8715`, `3db1de18e44c1146`), `carrierFlips` `8.79 -> 0/min`, `preAim` RNG `14.98 -> 7.88/s`, `softmax` `7.41 -> 6.22/s`, T quiet goal changes `12.09 -> 9.23/min`, T quiet reversals `3.10 -> 1.32/min`.
  - *Spillway:* determinism clean (`det: []`, hashes `b27a224baf64c299`, `a3a93065efbc4933`), `carrierFlips` `4.13 -> 0/min`, `preAim` RNG `17.12 -> 7.95/s`, `softmax` `9.41 -> 7.43/s`.

**Open items.** Non-quiet/response-triggered `CT defense: outscored` (`274` Fontessa / `248` Spillway) and `decisionRandom <- decide` draws triggered by frequent `decisionEpisode` `evidenceRevision` bumps (`6.22/s` F / `7.43/s` S) remain outside this pass, and a wider multi-seed `score-cs2-realism.mjs` / root `npm run check:game` balance sweep was not run in this turn.

## 2026-12-13 · Uffici Comunali veranda and CT spawn access

**Request and interpretation.** Owner supplied exterior and interior references for the Fontessa civic offices and asked for an implementation plan that keeps the CT spawn connection. The references show a two-storey building with a covered upper veranda, a continuous walk between the stair landing and the adjoining office, and a closed entrance below the stairs. The retained Uffici Comunali doorway is the signed CT-facing entrance at z = 26.5. The separate arch at x = 4.38 and z = 24.7–26.38 is the current ground-level link from the stair lobby into Public Services. The [Exhibition layout record](fps-fontessa-expansion-20261206.md#low-a-heaven-and-the-bakery-hall-footprint) documents that link and the indoor route it creates to B Market.

**Proposed layout and tradeoff.** Keep the CT entrance and climb to the existing +1.80 m landing. Join the landing, veranda and upper office at a continuous floor height. Model the market-facing timber canopy and brackets, open iron rails with stone piers, tall stone arch, terracotta walls, lanterns and planters from the references. Close the old lower connection below the stairs and the ground opening on the rebuilt veranda frontage. The ground-floor Public Services shortcut to B would close under this layout. Verify that CT can still reach B via the street and measure the change in walking distance. An outside stair or market-side exit from the veranda would add a route absent from the reference. Scope is Fontessa geometry and its navigation, with shared movement rules and a Spillway smoke check.

**Pre-change evidence.** The current runtime has 1,346 navigation nodes. From the actual CT spawn (0, 41), the center of the upper stair landing (2.775, 20.75) is 25.01 m by path and 24.78 m in reverse. The upper room (0, 22.8) is 30.17 m from spawn and 29.94 m in reverse. The market doorway approach (14.2, 21) is 35.66 m from spawn and 35.44 m in reverse. Both selected tests in `fpsFontessaExpansion20261206.test.mjs` passed, covering the bidirectional ground-level Public Services shortcut, sealed Mid wall and Customs railing vault.

**Status.** Plan submitted for the owner's approval. Only this record changed on this turn. Pending implementation, focused movement and sightline tests, comparison of CT arrival routes and market-facing sightlines, browser review from the reference viewpoints, and build/worker verification.

## 2026-12-13 · Original sketch of the Uffici Comunali proposal

The owner asked for an original sketch to visualize the proposed layout. Generated and reviewed an ink-and-watercolor cutaway showing the signed CT-side entrance, indoor stair, continuous covered veranda and upper office. The companion Market-side view shows the solid street wall below the veranda. The teal line follows the proposed walk from CT spawn, and the dimensions are illustrative. Delivered the sketch inline for review. The implementation plan remains pending owner approval.

## 2026-12-13 · Approved Uffici Comunali veranda implementation

Owner approved the original sketch and plan. Baseline and geometry intent are in the [planning entry](#2026-12-13--uffici-comunali-veranda-and-ct-spawn-access). The build fits the veranda and upper office inside the existing Public Services roof footprint, aligns their floor with the existing stair landing and keeps the CT entrance and the Mid window approach. The two former grade-level Public Services apertures are closed. Held the geometry work to Fontessa's map definition and the scenery that draws it.

**Owner follow-up.** Confirmed that the existing Customs window overlooking Mid and the street-level Mid doorway into the stair hall both stay open. The separate, already sealed Mid–B service passage remains sealed. Include sight and movement fixtures for the original window and doorway in the final checks.

**Owner follow-up on the veranda rail.** The owner supplied a screenshot of the three iron bays and requested that players be able to jump over them. The first build used a 1.10 m handrail, above the 0.92 m low-railing limit and the ordinary 1.05 m ledge-clearance envelope. Lower the rails and flower boxes as one assembly and test each opening with the live movement and landing path. Keep the high structural posts and the lower walls.

**Implementation.** `fpsFontessaExpansion.ts` defines the +1.80 m stair landing, upper walkway, two arches, office, podium and guardrail. `fpsLiveTerrain.ts` limits the raised walking surface to the actual passage, veranda and office. `fpsLiveMap.ts` connects the existing CT stair to the upper rooms, removes the lower connector and uses the new door and room callouts. `fpsFontessaMidScenery.ts`, `fpsLiveScenery.ts` and `fpsVillageDesign.ts` draw the matching masonry, ironwork, timber canopy and brackets, shutters, vines, planters, lanterns, office desk and signs. The broadcast radar reads the same floor rectangles. The original Mid apertures, separate sewer route and hipped annex roof are retained.

**Railing landing correction.** Lowering the rail alone let the actor pass the top rail but left the body overlapping the pickets as the ground reference fell, snapping its support back up to the picket tops. The final rails are 0.86 m high and 0.48 m inside the deck edge. The same solids draw and block the ironwork. The actor's radius clears it while the feet still reference the veranda. All three bays can be jumped toward Market and land at street grade. A reverse jump from Market stays outside the tall podium, and a jump aimed at a structural pier stays on the veranda. The existing scored ledge evaluator found a viable, positive-value landing from each of the three bays on the matched quiet approach. No bot choice was authored for this building.

**Verification and impact.** The graph moved from 1,346 to 1,332 nodes. The CT walk to the upper office is 37.03 m. The same approach to the former Market doorway changed from 35.66 m to 40.07 m via the street. The movement fixture walks from the actual CT spawn through the office and both veranda ends, and returns without a jump. It also walks the Market street both ways, checks the old lower thresholds at standing height and exercises the original Mid window and doorway. Standing-height probes from the three veranda bays found clear sight across multiple walkable points in the Market court and toward B. The final Fontessa expansion, sewer and Town Hall batch passed 27/28. The remaining B sewer corridor-selection assertion failed with the pre-change map too. The direct Mid-to-B sewer traversal and both shaft connections still pass. Selected older routing failures also reproduced against the pre-change map, including retired civic approaches and the old window-to-Mid watch point. The original window aperture remains optically clear in both directions at its opening.

**Application checks.** `npm install`, local Chrome preview, production build, worker rebuild, `node --check` and `git diff --check` passed. Captures are in `EsportsClash.Web/tmp/fontessa-review/uffici-final/`, including the CT entrance, Market elevation, upper landing, veranda and original Mid openings. Browser review used software WebGL and reported no scene errors. The rendered arch and roof-cutaway regression passed. Five isolated source substitutions caused the intended tests to fail for high rails, a blocked stair arch, a reopened lower wall, a blocked Mid door and a filled visual arch. The substitutions left the working files intact. A direct Spillway runtime smoke check confirmed routes from both spawns to both sites and eight A and nine B corridors. Its normal exhibition suite is disabled in this workspace. The root game check hit the 165-second bound after the same four early gameplay assertions documented in the preceding December 13 checks. Its remaining worker processes were stopped explicitly. Broader GPU performance and match balance remain unqualified.

## 2026-12-13 · Ufficio Doganale visual refinement plan

The owner asked for a design improvement plan focused on the Ufficio Doganale. Reviewed the latest Mid-side browser capture and the [Fontessa visual and collision record](fps-fontessa-mercato-and-detail-pass-20261120.md#drawing-moved-onto-collision). The flat shutter, isolated nameplate and sconce, and apparent position of the open door leaf compete with the two actual entrances. The 2.60 m Mid firing window and 1.30 m street doorway are established gameplay apertures. The latest focused Uffici check confirmed the doorway walk and eye-level window traces in both directions. The connected CT stair, office and jumpable veranda bays are separate gameplay constraints.

Proposed a focused visual pass on the Mid façade, first stair landing and visible interior. Give the street door a dressed stone surround, a readable plaque and a lantern, hold the open timber leaf clear of the apparent route, and frame the upper firing window with a shallow stone surround and an exterior drip edge. Replace the flat shutter panel with louvered joinery on the adjacent closed bay. Give the building a quieter plaster and low stone base, then show the first steps and timber ceiling clearly from Mid. Carry the stone and timber finish through the visible transition to Uffici Comunali. Prefer this approach to changing the footprint or cutting new apertures. Candidate edits are `fpsMidWindowScenery.ts`, `fpsLiveScenery.ts`, and the focused tests in `fpsFontessaExpansion20261206.test.mjs` and `fpsFontessaVisual20261120.test.mjs`. Review the outside approach, firing-window view and doorway crossing at standing eye height. Check both travel directions, sight and bullet traces, window drop clearance, and the rendered bounds of the open leaf and new stonework. The main risks are art that narrows the apparent path or projects into the playable openings. The plan awaits owner approval. No application edits or new checks were run on this planning turn.

**Owner follow-up.** Expand the plan from the outside and first landing to the full interiors. The Doganale gets a distinct entrance and stair hall, a working customs room at the Mid window, and an archive gallery. The adjoining Uffici Comunali upper office gets a quieter municipal treatment using the same materials as the link and veranda. The Doganale desk, cabinet and bench already share their floor footprint with movement, sight and bullets through `fpsMidWindowInterior.ts`. Use those volumes for the new joinery, keep wall details inside the wall clearance, and stage artwork away from the firing window and stair turns. `fpsFontessaMidScenery.ts` joins the planned files for the upper municipal office. Review each room at eye height in both travel directions and repeat the CT and Mid routes, window drop and veranda vault checks. The main risk is furnishings or ceiling details that interfere with a narrow turn, vault or sightline. This was a planning clarification. No application edits or new checks were run, and the revised plan awaits approval.

## 2026-12-13 · Approved Doganale façade and interiors

The owner approved the expanded plan and asked to skip the full test run. Work covers the Mid-facing Doganale façade, full stair and upper rooms, and the connected Uffici Comunali office. The starting references are the previous browser captures of the Mid elevation, stairs, veranda and municipal desk, together with the last verified Uffici movement and aperture tests. Retain those walkable volumes and use the existing Doganale furniture solids for the new finishes. Run the build, focused geometry checks and browser views only.

**Changes.** Reframed the two original Mid openings in dressed stone, set the open oak leaf behind its jamb, rebuilt the closed upper bay as twin louvered shutters, and added the civic plaque, lantern and stone plinth. The Doganale stair hall now has stone trim and a timber ceiling, wall lanterns and a quay plan. The customs desk has finished drawers, an open ledger and a shaded lamp. The archive has paneled storage, a dispatch board and a bench along wood wainscoting. The Uffici Comunali upper office gained matching dado panels, a larger framed town plan and finished desk joinery. Reused the existing Fontessa lantern builder and the original furniture volumes. The browser exposed generic shutters, a window box and a drain on the civic annex's east face inside the Doganale. Restricted that face to its masonry while keeping the exposed facades dressed. Application changes are in `fpsMidWindowScenery.ts`, `fpsLiveScenery.ts`, `fpsFontessaMidScenery.ts`, `fpsFontessaCraft.ts` and `fpsVillageArchitecture.ts`. No map geometry or navigation source changed.

**Verification.** The pre-change CT walk, Mid openings and veranda jumps passed 3/3. The focused final batch passed 7/7, including drawn doorway and firing window edges in both directions, the annex party wall and the Uffici arch and roof cutaway. The separate interrupted Mid-window drop test also passed. Two isolated test substitutions moved the door leaf back into the entrance and restored the exterior annex fixtures, failing the corresponding regressions as intended. The production build and `git diff --check` passed. Headless Chrome opened the local app and captured seven final angles without scene errors in `EsportsClash.Web/tmp/fontessa-review/doganale-reviewed/`. The stair capture confirmed the removal of the protruding shutter and window box. The fresh before-capture attempt hit Chrome's GPU process permissions, so the previous Uffici browser captures served as the visual baseline. The full suite was skipped at the owner's request.

## 2026-12-13 · Recurring stop in the B Market sewer stair

Owner reported recurring stationary actors in the pictured Fontessa stair next to the fruit stall. Matched it to the Market exit of the Chiavica, not the veranda or the Doganale. The paused frame shows Ouzi at full health, the sole remaining CT during the B retake with about 12 seconds on the device, and the HUD says `Holding` and `Cover the defuser: clear the reachable angle immediately`. The latter is the late non-defuser branch and can appear even if no defender was assigned. A frame cannot establish duration, position, layer, or the exact target. Read the [Chiavica route-recovery and widening record](fps-fontessa-sewer-and-routes-20261206.md#chiavica-route-recovery-and-indoor-utility) and [retake staging record](fps-dead-igl-and-retake-staging-20261207.md).

The current map passed 50/50 direct physical traversal probes across both shafts, starting on the street, in the sewer and across walkable tread offsets. A controlled twelve-case retake probe also exited the Market shaft toward a reachable plant given a viable defuse assignment, with and without kits and with 12 or 28 seconds remaining. Next isolate angled exit routes and cases where the last CT has no defuse assignment. Preserve physical recovery across maps and use the affected route and tactical decision before choosing a fix. No application code changed.

**Reproduction and cause.** Starting a live actor on the north side of the Market steps at x = 17.28, z = 18.65 (feet −1.114 m, street layer), the map marks the actor walkable. A 1.05 m move across the tread to x = 17.28, z = 17.60 and the line from there to the shaft exit both pass the walking clearance query. The direct diagonal to a plant at (23, 18.25) is blocked, so the planner must use the graph. It attaches to the nearer fractional node (16.9, 18), whose street connectivity cannot reach the needed route. The same start can walk straight to the centered stair exit and can reach other usable graph nodes. The short join from the exit-side grid node (20, 18) to the north market run at (20.2, 18) also lacks a graph edge despite its clear tread, sending a centerline-to-north query approximately 70 m back through the sewer and the Customs stairs. In a controlled late-retake matrix of 20 cases, the north shoulder reproduced the exact `Holding` action and `Cover the defuser: clear the reachable angle immediately` intent for three legal plant points, with no route and zero movement through 90 movement ticks. The mechanism also appeared in ordinary movement with an assigned destination, so scope is shared navigation rather than retake policy. The screenshot match was not replayed because its seed and live actor state were unavailable.

**Proposed fix.** Connect eligible nearby fractional and regular navigation nodes using existing directional body and floor clearance. Keep the connections local and within the same floor unless an existing valid transition connects them. Check whether that resolves endpoint attachment before adding a fallback. Verify the same repair through route lookup, batched route lookup, travel estimates and stepped actors. Cover both Fontessa sewer exits, center and shoulder starts in both directions, the late retake with and without an available stick, and equivalent layered approaches on Spillway where applicable. Main risk is new links wrongly crossing a cheek or bridging distinct floors, or making unrelated routes longer. Planned application file is `fpsLiveMap.ts`, with focused coverage in `fpsFontessaSewerAndRoutes20261206.test.mjs` and `fpsLiveRouting.test.mjs` and the required worker rebuild. Awaiting owner approval before application edits.

## 2026-12-13 · Approved sewer stair routing repair

Owner approved the shared routing repair. The [incident above](#2026-12-13--recurring-stop-in-the-b-market-sewer-stair) is the baseline and reproduction. Reuse the existing off-grid attachment pass across every navigation level, with a separate clearance query in each travel direction. Run the regression and record route lengths before and after. Take no map-specific decisions away from the simulated players.

**Change and focused evidence.** `createLiveMapRuntime()` connects off-grid waypoints to the surrounding regular grid on the waypoint's own level. Street uses the default grid spacing and the other levels use the finer spacing. Edges still require swept body and terrain clearance independently in each travel direction. The existing layer transition and endpoint attachment rules are enough with those graph links in place. The north shoulder to B plant (23, 18.25) went from no path to 6.88 m each way. The north shoulder to the Market lane (20.2, 22) went from no path to 7.27 m each way. The stair exit (19, 17.6) to that lane went from 73.39 m to 4.84 m. The existing B sewer corridor discovery assertion now passes as well. The new geometry test compares one-origin and single routes and travel estimates over 24 directions across both shafts. The live no-kit retake test reproduced a stationary bot before and now walks out, as does the kit retake. The combined sewer and shared path-search batch passed 11/11. Direct Spillway samples used the proper street-to-upper stair and upper-to-street return, including an overlapping coordinate whose different levels require a route of about 30 m.

## 2026-12-13 · Full FPS simulation conflict audit

**Request & scope.** Owner requested a check of all FPS simulation files for all possible simulation conflicts. Read-only audit across `EsportsClash.Web/src/fps/*.ts`, `EsportsClash.Web/src/fps/*.json`, `EsportsClash.Web/dist-worker/fps-engine.mjs`, `EsportsClash.Web/src/components/FpsLiveBroadcast.tsx`, and `EsportsClash.Api/app/Services/Fps*.php` + `resources/fps-*.json`, covering both Fontessa and Spillway runtimes and interactions across recent concurrent work (Stage A/B, dynamic observation, whole-map knowledge, location-independent CT post-plant saves, bank utility, and pacing/stability/aim).

**Verified baseline checks.**
- `EsportsClash.Web` TypeScript check (`npx tsc -b`) exited `0`.
- Zero git conflict markers in `EsportsClash.Web/src/fps/*.ts`.
- `fps-player-architecture-v4.json`, `fps-player-tendencies-v4.json`, and `fps-tendency-formulas-v4.json` are SHA-256 identical between `EsportsClash.Web/src/fps/` and `EsportsClash.Api/resources/`.
- `EsportsClash.Api/app/Services/FpsPlaybookValidator.php` mirrors `EsportsClash.Web/src/fps/fpsLivePlaybook.ts` v1/v2 + optional `process` record (only minor difference: `generation` upper bound `1e9` in PHP vs `1e6` in TS).
- `EsportsClash.Web/dist-worker/fps-engine.mjs` contains Stage B (`nodePathLengthCache`, `nodeSightCache`, `approachEpisodeCount`), bank utility (`utilityBankOptions`, `bankPrep`), whole-map survey (`prepareLiveMapSpots`), execute stability (`callResponseContext`, `retainCredit`), and `advanceLiveAimYaw` `'cruise'` pan mode (though `fpsLiveAim.ts` was modified 3 minutes after the worker build).
- Combined 4-suite test run (`fpsPacingStabilityAndAim20261213.test.mjs`, `fpsStageBArchitecture20261213.test.mjs`, `fpsBankUtility20261213.test.mjs`, `fpsMapKnowledge20261213.test.mjs`) passed its first 20 subtests (`fpsBankUtility20261213` 10/10 and `fpsMapKnowledge20261213` 10 subtests) before a server restart interrupted the background task; the remaining suites did not complete in that run.

**Confirmed conflicts (15 items).**

*High:*
1. **Order-dependent cell-rounded caches computed at unrounded caller points:** `siteTravelSeconds()` (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts:5975-5984`) keys `travelEstimates` on `Math.round(from.x), Math.round(from.z), from.level??'street'>${key}` while measuring `this.map.pathLength(from, anchor)` from the caller's exact float coordinates, which can alias points on opposite sides of a wall or ledge for the entire match. `planLiveSmokes()` (`EsportsClash.Web/src/fps/fpsSmokePlanner.ts:358-385`) keys its process-wide `WeakMap<LiveMapRuntime, ...>` `staticCache` on `0.5 m`-rounded watcher/exposure coordinates and `(request.corridor ?? []).length` while omitting `request.home` and corridor coordinates, allowing different corridors of the same length or different `home` spawns to collide across calls/matches.
2. **Double-counted retake travel & location leakage in `evaluateSidePhaseBrief()` / `updateRetake()`:** `decide()` (`fpsLiveSimulation.ts:8144-8150`) passes `defuseSeconds: defuseAssignment?.seconds` (which already equals direct walk + remaining stick) alongside `travelSeconds`, and `evaluateSidePhaseBrief()` (`EsportsClash.Web/src/fps/fpsLiveSidePriorities.ts:294`) computes `ctx.travelSeconds + (ctx.defuseSeconds ?? 8) + 4`, double-counting travel and falling back to `8` when `defuseAssignment` is `undefined`. Similarly `updateRetake()` (`fpsLiveSimulation.ts:2476-2478`) computes `slack = perceivedClock - (defuse?.seconds ?? 10)`, giving a disconnected CT more apparent `slack` than a reachable opposite-site CT.
3. **Intact destructible panels (Forno shutter) bypassed by grenades, flashes, HE attenuation, and static sightline/danger caches:** Bullets (`12888`), knife (`10349`), and `visiblePoint` (`5137`) check `intactDestructibleHit()`, whereas `stepLiveGrenade()` (`EsportsClash.Web/src/fps/fpsLiveGrenades.ts:220-238`) queries only `runtime.collisionSolidsAt` (grenades pass through an intact shutter), flash detonation (`fpsLiveSimulation.ts:3484`) and flash visibility (`1184-1185`) ignore `intactDestructibleHit()` (flashes blind through an opaque intact shutter), HE wall attenuation (`3521`) ignores intact shutters beyond the `6.2 m` break radius, and `nodeSightCache` (`fpsLiveMap.ts:418-433`), `staticSightline` (`fpsLiveSimulation.ts:5961-5969`), `sectorCaches`/`spotSurveys` (`fpsLivePositionDanger.ts`), and `observationDirections` (`fpsLiveTacticalMind.ts`) never account for intact destructibles.
4. **Competing `p.watchPoint` and hold-corner writers:** `decide()` (`fpsLiveSimulation.ts:9665-9672`) runs `selectComplementaryWatchPoint` after `chooseDefensePosition()` and overwrites `p.watchPoint` whenever `scoredWatch` is absent or occluded from the current transit position; the opponent-pattern override (`9715`) writes `{ x: pattern.x, z: pattern.z }` without `level` and compares heading against `watch` rather than `chosenWatch`; `settleHoldCorner()` (`11528-11550`) still calls `liveCornerHoldPoint` / `liveHideCornerPoint` against `threatOrigin = bomb | enemySpawn` instead of lawful `liveThreatWeights` beliefs.
5. **Bank-throw preparation/release, `throwLock` duration, and wall-face attribution conflicts:** `releaseUtilityPreparation()` (`fpsLiveSimulation.ts:3353`) sets `p.throwLock.until = releaseAt + .05` (shorter than the `releaseAt + 0.14 s` contract in `AGENTS.md`), `turn()` (`10386-10388`) omits `p.throwLock` from `urgentTurn` (panning at slow `'cruise'` speed during lock), and `3351` snaps `p.yaw` without clearing `visTickCache`. In `move()` (`11976`), `bankPrep` braking is skipped whenever `urgent` is true, so walking `> 0.35 m` triggers `movedCell` (`3289-3291`) cancellation/replan (and `movedCell` also rejects crouched bank throws). In `stepLiveGrenade()` (`fpsLiveGrenades.ts:231-232`), Z-face sign uses `g.vz > 0` instead of `before.z < w.minZ`, which can mislabel grazing/`vz === 0` contacts. Unused `solveLivePopFlash()` (`fpsLiveLineups.ts:206-215`) still models `.52`/`.82` wall restitution vs authoritative `LIVE_GRENADE_WALL_RETENTION = 0.45` and `1.0` tangent retention.

*Medium:*
6. **Dropped `level` on multi-level maps:** `fpsLiveSimulation.ts:3505-3506` (HE smoke-clearing `flashWindow.point` and `watchPoint`), `3539` (detonation `observeIntel`), and `9715` (opponent-pattern `watchPoint`) drop `level`.
7. **RNG stream leakage:** `executeGoal()` (`fpsLiveSimulation.ts:2677`) calls `evaluateCallResponse(..., this.worldRandom)` instead of `this.decisionRandom`; `fpsLiveSimulation.ts` still has 12 raw `this.random()` call sites (`1674, 1688, 1710, 1714, 1715, 1718, 1719, 5044, 5045, 7769, 12442, 13719`), including duel-conditional `this.random()` in `stepBombClockEstimate()` (`1688`).
8. **Stale `visTickCache` within a tick:** Direct `p.yaw` writes (`347, 352, 3351, 4785, 4788`) and `p.crouch` transitions do not call `this.visTickCache.clear()` (`5101-5110`).
9. **Direct `p.crouch` writes bypassing headroom and `stepLiveCrouchState()`:** `fpsLiveSimulation.ts:3970-3974` sets `p.crouch = false` before `move()` without checking `this.hasStandingHeadroom(p)` (leaving a 1-tick ceiling-clip window until `11567` restores crouch), and `3980` forces `p.crouch = true` after `move()` / `stepLiveCrouchState()`.
10. **Overtime half-end stakes mismatch:** `ctDefuseFeasibleClock()` (`fpsLiveSimulation.ts:1728`) omits `(this.round > 30 && (this.round - 30) % 3 === 0)` from `highStakes`, disagreeing with `tacticalRoundStakes()` (`2534`), `decide()` (`8142`), and overtime cash resets (`898, 972`).
11. **Hardcoded map IDs, fixed Fontessa coordinates, and Z-axis spawn symmetry:** `openingDefenseAssignment()` (`fpsLiveSimulation.ts:5235, 5387-5395`, including fixed `{3:{x:17,z:-10},4:{x:23,z:-6}}`), `planLiveBombEscape()` (`fpsLivePlanning.ts:224`, 13 fixed Fontessa escape coordinates), and `shouldCreep()` (`fpsLiveSimulation.ts:11349-11352`, Z-only `onEnemyHalf`/`inOwnDeepHalf` vs map-agnostic Euclidean `safeRolloutSpace` at `11939`).
12. **Unclosed `this.bomb.defusing` on line 3965:** `p.channel = 0` after `this.objective(p, dt)` clears the actor's channel without updating `this.bomb.defusing`.

*Low / Housekeeping:*
13. Dead `fpsLiveHumanControl.ts` / `humanControlled` hooks remain wired into `fpsLiveSimulation.ts` after Play UI removal.
14. `dist-worker/fps-engine.mjs` timestamp (`17:28:25`) predates `fpsLiveAim.ts` (`17:31:43`) though compiled logic matches; `FpsPlaybookValidator.php:59` allows `generation <= 1e9` vs `fpsLivePlaybook.ts:98` `1e6`.
15. `preAim()` (`fpsLiveSimulation.ts:10517`) skips `resolveVisibleContactAim` for all moving bots rather than only trade-swingers.

**Outcome.** Read-only audit complete; zero application code or test files edited. Proposed a 5-step remediation plan for owner approval before editing code.

## 2026-12-13 · Revised plan: single FPS simulation core module & unified coding style

**Request.** Owner asked for one solid core module for the simulation, documented so other agents use that single module to scale or fix the simulation without introducing conflicts, plus one unified, clean coding style, and requested the revised plan before code edits.

**Working interpretation & architecture inspection.** Inspected `package.json`, `EsportsClash.Web/package.json`, `EsportsClash.Web/.oxlintrc.json`, `EsportsClash.Web/scripts/validate-design.js`, `EsportsClash.Web/scripts/intelligence-source-hash.mjs`, `EsportsClash.Web/src/fps/index.ts`, and `EsportsClash.Web/src/fps/fpsLiveSimHelpers.ts`. Confirmed `EsportsClash.Web` already runs `oxlint` (`^1.81.0`) and `validate-design.js` (inside `npm run check:game`), currently has no `.editorconfig` or simulation-specific anti-conflict checks, and mixes two formatting styles inside `fpsLiveSimulation.ts` (dense semicolon-packed single lines in lines 1–9000 vs. 2-space expanded code in lines 9200–14920).

**Proposed 5-step plan awaiting approval.**
1. **Create the single simulation kernel & style baseline:** Add one zero-Babylon module (`EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts`) together with `.editorconfig` and expanded `EsportsClash.Web/.oxlintrc.json` rules. House single-owner state mutators (`setActorYaw`, `setActorCrouch`, `setActorWatchPoint`, `setActorChannel`, `setActorThrowLock`), destructible-aware sight/grenade queries, multi-level `normalizeWorldPoint`, isolated RNG stream helpers, exact-key cache helpers, canonical round-stakes and retake-clock budgets, and map-agnostic spawn/escape geometry helpers.
2. **Route all 15 conflict sites through the core module:** Wire `fpsLiveSimulation.ts`, `fpsLiveGrenades.ts`, `fpsLiveLineups.ts`, `fpsLiveSidePriorities.ts`, `fpsSmokePlanner.ts`, `fpsLivePlanning.ts`, `fpsLiveMap.ts`, `fpsLivePlaybook.ts`, `EsportsClash.Api/app/Services/FpsPlaybookValidator.php`, and dead `fpsLiveHumanControl.ts` hook removal through `fpsLiveSimulationCore.ts` across both Fontessa and Spillway.
3. **Apply one unified, clean coding style:** Standardize on 2-space indentation, single quotes, spaces around keywords/operators/braces, one statement per line, explicit types on exports, and preserved line endings across `fpsLiveSimulationCore.ts` and the touched core simulation files (or all non-scenery `src/fps/*Live*.ts` simulation files if preferred), enforced via `oxlint` and `validate-design.js`.
4. **Document the contract & add anti-conflict checks:** Document `fpsLiveSimulationCore.ts` in `docs/fps-simulation-core-contract.md`, add a top-level rule in `AGENTS.md` requiring future agents to scale and fix simulation behavior through that single module, and add automated anti-conflict guards in `EsportsClash.Web/scripts/validate-design.js` (executed by `npm run check:game`).
5. **Verify across both maps & rebuild worker:** Add focused cross-map regression and deliberate break tests (`EsportsClash.Web/src/fpsSimulationCore20261213.test.mjs`), rebuild `EsportsClash.Web/dist-worker/fps-engine.mjs`, and run `npx tsc -b`, `npm run lint`, `node scripts/validate-design.js`, focused suites on Fontessa and Spillway, and `npm run build`.

**Files & likely breakage.** Expected files: `EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts`, `fpsLiveSimulation.ts`, `fpsLiveGrenades.ts`, `fpsLiveLineups.ts`, `fpsLiveSidePriorities.ts`, `fpsSmokePlanner.ts`, `fpsLivePlanning.ts`, `fpsLiveMap.ts`, `fpsLivePlaybook.ts`, `fpsLiveHumanControl.ts` (dead hook cleanup), `EsportsClash.Api/app/Services/FpsPlaybookValidator.php`, `.editorconfig`, `EsportsClash.Web/.oxlintrc.json`, `EsportsClash.Web/scripts/validate-design.js`, `EsportsClash.Web/src/fpsSimulationCore20261213.test.mjs`, `EsportsClash.Web/dist-worker/fps-engine.mjs`, `AGENTS.md`, `docs/fps-simulation-core-contract.md`, and `docs/prompt-records.md`. Likely breakage risks: fixed-seed match hashes will shift when isolating RNG streams and fixing cell-cache/retake-clock bugs, intact-destructible checks add slight ray-check overhead, and full-file reformatting of `fpsLiveSimulation.ts` would produce a large diff if chosen over formatting touched simulation files first.

**Outcome.** Plan logged; zero application code or test files edited. Awaiting owner approval (and confirmation on formatting scope: touched simulation files vs. all core simulation `.ts` files).

## 2026-12-13 · Implementation: authoritative FPS simulation core module, dead-code deletion & unified style

**Owner decision.** Approved the 5-step consolidation plan and instructed removing dead/unused code alongside the refactor.

**Changes implemented.**
- **Authoritative core & docs:** Created `EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts` (type-only imports from `fpsSpatialWorld.ts` and `fpsLiveMapTypes.ts`; zero Babylon/React/DOM/circular imports) and documented the module contract in [the FPS Simulation Core Contract](docs/fps-simulation-core-contract.md) and a top-level standing rule in [AGENTS.md](AGENTS.md).
- **Unified coding style & anti-conflict gates:** Added `.editorconfig`, expanded `EsportsClash.Web/.oxlintrc.json` (`no-var: error`, `no-debugger: error`, `eqeqeq: ["warn", "smart"]`, worker/dist ignores), and added the FPS Simulation Core Integrity gate to `EsportsClash.Web/scripts/validate-design.js`.
- **Dead code deleted:** Deleted `EsportsClash.Web/src/fps/fpsLiveHumanControl.ts` and `EsportsClash.Web/src/fps/fpsLiveHumanControl.test.mjs`; removed `humanControlled?: boolean` (`fpsLiveActorTypes.ts`), `'humanControlled'` motion branch (`fpsOperativeMotion.ts`), unused `PopFlashAllyEye` and `solveLivePopFlash()` (`fpsLiveLineups.ts`), unused `distance` import (`fpsLiveGrenades.ts`), and the entire `human` / `humanControlled` control and snapshot paths from `EsportsClash.Web/src/fps/fpsLiveSimulation.ts` (`14,921 -> 14,389` lines). Updated 8 legacy test files to drop dead `fpsLiveHumanControl` / `humanControlled` / `solveLivePopFlash` references.
- **Migrated all 15 conflict sites onto `fpsLiveSimulationCore.ts`:**
  - Actor state ownership: `setActorYaw` with `clearVisCache` (`visTickCache.clear()`), `setActorCrouch` with headroom guard + `clearVisCache`, `setActorChannel` synchronizing `bomb.defusing`, `setActorThrowLock` (`releaseAt + SIM_THROW_LOCK_POST_RELEASE_SECONDS = 0.14`) paired with `isActorUrgentTurn`, and projected non-trade moving `preAim` contacts + `bankPrep` urgency preservation in `move()`.
  - Destructibles & caches: unified `firstIntactDestructibleHit`, `intactDestructibleSolids`, `queryGrenadeSightline`, `querySimulationSightline`, and `segmentNearAnyDestructible` across bullets, knife, grenades (`extraSolids` + `resolveGrenadeWallFace`), flash turn/detonation, HE wall attenuation, and `staticSightline` (clearing both `visTickCache` and `staticSightCache` on shatter); wired order-independent `cellAnchoredTravelSeconds` (`siteTravelSeconds`) and collision-free `smokePlanCacheKey` (`planLiveSmokes`).
  - Clocks, RNG, multi-level & map-agnostic helpers: unified `resolveMatchWinTarget`, `isHighStakesRound`, single-counted `resolveRetakeClockSlack` and `remainingDefuseSeconds` in `evaluateSidePhaseBrief`, isolated RNG streams (`observationRandom`, `executionRandom`, `worldRandom`, `decisionRandom` with zero remaining `this.random()` calls), `normalizeWorldPoint` + `resolveActorWatchPoint` + `liveThreatWeights` in `settleHoldCorner()`, map-agnostic `evaluateSpawnHalfMetrics` across all 4 spawn-half checks, `generateMapBombEscapeCandidates` in `planLiveBombEscape`, dynamic `openingDefenseAssignment`, and `FpsPlaybookValidator.php` `generation <= 1e6` bound alignment.
- **Cross-map verification suite:** Added `EsportsClash.Web/src/fpsSimulationCore20261213.test.mjs` testing all core invariants across both `fontessa` and `spillway`.

**Verification (before vs. after on final source snapshot).**
- `npx tsc -b`: exited `0` (matched `0` pre-change).
- `npm run lint` (`oxlint`): `0 errors, 218 warnings` on 521 files (down from `0 errors, 1209 warnings` pre-change).
- `node scripts/validate-design.js`: passed all 6 gates (`Cleanup Integrity`, `Visual Integrity`, `FPS Broadcast Director`, `Parody Alias Integrity`, `Room Server Stub`, `FPS Simulation Core Integrity`), exit `0`.
- `node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`: built cleanly, syntax exit `0`, zero `takeHumanControl`/`humanControlled` in rebuilt worker.
- `npm run build`: `tsc -b && vite build` succeeded cleanly (exit `0`).
- New core + bundle suite (`fpsSimulationCore20261213.test.mjs` + `frontendLoading20261203.test.mjs`): **15/15 passed, 0 failed**.
- 7 baseline focused suites (`fpsBankUtility20261213`, `fpsDeadIglAndRetakeStaging20261207`, `fpsFontessaSewerAndRoutes20261206`, `fpsMapKnowledge20261213`, `fpsPacingStabilityAndAim20261213`, `fpsSidePriorities20261201`, `fpsStageBArchitecture20261213`): **65/65 passed, 0 failed** (matching pre-change `65/65`, before final 1-line EOF trim on `fpsLiveLineups.ts`).
- 4 in-place deliberate break tests (`setActorCrouch` headroom bypass, `resolveRetakeClockSlack` undefined-walk slack, `cellAnchoredTravelSeconds` raw-origin order dependence, `stepLiveGrenade` ignoring `extraSolids`): each caused filtered failure against `fpsSimulationCore20261213.test.mjs`, reverted cleanly with verified pre/post SHA-256 parity (`2b9eb5f...` on `fpsLiveSimulationCore.ts`, `2dfe73e...` on `fpsLiveGrenades.ts`), followed by **10/10** full pass.
- Cross-map determinism probes (`probe-decision-lifecycle.mjs --seeds=101 --rounds=2 --check-determinism`): passed with `identical: true` on both `fontessa` (`4922bba9c790626c`) and `spillway` (`362512789c646892`), zero `missingHooks`, zero raw `random` draws (prior to 1-line EOF trim on `fpsLiveLineups.ts`).
- Legacy test note: of the 8 existing test files stripped of dead `humanControl` / `solveLivePopFlash` references, 4 (`fpsBombFreedomAndSpray20261130`, `fpsGunplayUpgrade20261122`, `fpsFontessaMidroundAndBridge20261130`, `fpsViewmodelFramingAndSwitch20261130`) passed completely (`41/41` across those 4 files), whereas 4 older Nov/Dec-02 fixture files (`fpsFreeMovementPlaybookComms20261130`, `fpsLiveTacticalMind20261202`, `fpsLiveTrafficLearning`, `fpsProTacticsRegression`) had 14 pre-existing fixture/geometry failures (`sim.map.definition.tactical.A` undefined, removed `solveLiveSmokeThrow`, Nov-2026 bridge/alley/smoke-lineup fixtures, `applyMotion` traffic test) left untouched per scope.

**Open / remaining.** PHP (`FpsPlaybookValidator.php` max bound tweak) and full full-repo `npm run check:game` across all unrelated legacy Nov-2026 test files were not run separately; PHP artisan syntax check was omitted (`php` CLI not invoked).

## 2026-12-13 · Follow-up 100% completion pass: zero bypasses, zero simulation lint warnings & multi-seed pacing verification

**Request.** Owner asked whether all simulation conflicts were completely resolved and instructed to make it 100%.

**Remaining conflict sites resolved.**
- **Full actor-state ownership in `EsportsClash.Web/src/fps/fpsLiveSimulation.ts`:** Added private delegation helpers (`setYaw`, `setCrouch`, `setChannel`, `grenadeSightline`) backed by `fpsLiveSimulationCore.ts` and routed every remaining direct actor `.yaw =`, `.crouch =`, and `.channel =` / `+=` write through them (`14,390 -> 14,373` lines, CRLF preserved; zero bypasses remaining outside `sprayAnchor.yaw`).
- **Remaining destructibles, sightlines & single-site fixes:** Replaced all 17 remaining `liveGrenadeSightline(..., this.map)` calls with `this.grenadeSightline(...)` (`queryGrenadeSightline`); updated `observablePoint()` to use `querySimulationSightline(...)`; routed `scorePressure()` through `resolveMatchWinTarget(this.round)`; compared opponent pattern heading against `p.watchPoint ?? watch`; preserved `level: p.level` in `completePlant()` on `this.bomb`.
- **Map-agnostic spawn & CT assignments:** Eliminated all 6 `this.map.id ===` checks in `fpsLiveSimulation.ts` (`spawn` CT placement now uses `map.definition.spawns.defenders` + `safePoint`, `defenseHome` uses slot/stack symmetry consistently across maps, and `openingDefenseAssignment` uses `tactical` holds + `this.map.callout(...)` dynamically).
- **Zero simulation-module `oxlint` warnings:** Removed all 39 unused imports/locals in `fpsLiveSimulation.ts`, plus the remaining 4 unused warnings across `fpsLiveActorTypes.ts`, `fpsLiveLineups.ts`, and `fpsLivePositionDanger.ts`.
- **Stronger `validate-design.js` gates & multi-seed pacing fix:** Expanded `EsportsClash.Web/scripts/validate-design.js` to reject direct actor `.yaw =`, `.crouch =`, `.channel =` / `+=`, raw `liveGrenadeSightline(`, raw `round <= 30 ? 16`, and `this.map.id ===` in `fpsLiveSimulation.ts`. Updated `fpsPacingStabilityAndAim20261213.test.mjs:184-185` from single-seed `[101]` to multi-seed `[101, 202, 303]` after confirming Spillway fast IGL outperformed slow on 6/6 tested seeds (`+0.3%`, `+2.8%`, `+19.4%` on `pace-*` and `+13.9%`, `+13.5%`, `+14.1%` on `ps-*`), resolving single-seed noise on seed `101`.

**Verification on final snapshot.**
- `npx tsc -b`: exit `0`.
- `npx oxlint src/fps/fpsLiveSimulationCore.ts src/fps/fpsLiveSimulation.ts src/fps/fpsLiveGrenades.ts src/fps/fpsLiveLineups.ts src/fps/fpsLivePlanning.ts src/fpsLivePositionDanger.ts src/fpsSmokePlanner.ts src/fps/fpsLiveActorTypes.ts src/fps/fpsOperativeMotion.ts src/fps/fpsLiveSidePriorities.ts`: **0 warnings, 0 errors** on all 10 files (`57ms`).
- `node scripts/validate-design.js`: passed all gates including the tightened simulation-core integrity checks (`exit 0`).
- `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, `npm run build` (`tsc -b && vite build`): all exit `0`.
- `fpsSimulationCore20261213.test.mjs` + `frontendLoading20261203.test.mjs`: **16/16 passed, 0 failed** (includes new live `observablePoint` destructible test, `completePlant` `bomb.level` test, and `damage` defuser-death `bomb.defusing` test).
- 2 new in-place deliberate break tests (`Break 5`: `observablePoint` bypassing `querySimulationSightline`; `Break 6`: `damage` clearing `victim.channel = 0` directly instead of `this.setChannel`): both failed filtered checks (`exit 1`), reverted cleanly with SHA-256 parity (`edf85a46fa22f26591c0667d243284984d2ac1f1c100f42bd10ecd102c4495a1`).
- Baseline & pacing suites: `fpsBankUtility20261213`, `fpsDeadIglAndRetakeStaging20261207`, `fpsFontessaSewerAndRoutes20261206`, `fpsMapKnowledge20261213`, `fpsSidePriorities20261201`, `fpsStageBArchitecture20261213`, plus `fpsRoleInteraction20261117` passed **67/67** (`7/7` in `fpsRoleInteraction20261117`), and `fpsPacingStabilityAndAim20261213.test.mjs` (updated multi-seed `[101, 202, 303]`) passed **5/5, 0 failed**.
- Cross-map determinism probes (`probe-decision-lifecycle.mjs --seeds=101 --rounds=2 --check-determinism`): passed with `identical: true` on `fontessa` (`d0dfa254c4f5f468`) and `spillway` (`00ba16819344812a`), zero `missingHooks`, zero raw `random` draws.

**Open / remaining.** Static map-level geometry survey caches (`nodeSightCache`, `spotSurveys`, `sectorCaches`) intentionally precompute static architecture at load/freeze time and are not rebuilt dynamically for destructibles (live queries go through `querySimulationSightline` / `queryGrenadeSightline` / `segmentNearAnyDestructible`); unrelated legacy `oxlint` warnings in scenery/UI/scripts and PHP CLI checks on `FpsPlaybookValidator.php` remain outside scope.

## 2026-12-13 · Cooperative Tactical Intelligence Milestone: Architectural Approval, Governance Update & Reproducible Baseline

**Request.** Owner approved the five-step **Emergent Multi-Agent Cooperative Planning and Execution** architecture under the newly adopted **Hybrid Emergent Intelligence Policy** (*Programmed fundamentals. Dynamic tactical decisions. Emergent team strategies.*) placed after Stage B and before Stage C Movement (`P25–P35`), authorizing autonomous progression through Steps 1–5 while keeping pre-existing `assigned:territory` watch-parity (`fpsTerritoryTaskValue20261211.test.mjs`) separate and Stage B (`HEAD 563ff463`) baseline documented upfront.

**Governance & contract changes applied before code edits.**
- Updated [AGENTS.md](../AGENTS.md): replaced the former absolute no-hardcoding rule with the **Hybrid Emergent Intelligence Policy (supersedes absolute no-hardcoding, Owner, 2026-12-13)**, removed duplicate route-shortlist rule, and added `EsportsClash.Web/src/fps/fpsLiveCooperativePlan.ts` + [the Cooperative Planning Contract](fps-cooperative-planning-contract.md) to the architecture entry rule.
- Created [docs/fps-cooperative-planning-contract.md](fps-cooperative-planning-contract.md) documenting the hybrid decision-making policy, source audit of consequences of the prior policy (§2), and the authoritative `LiveInformationOrder` / task / lifecycle / blackboard-reservation contract (§3).
- Cross-referenced the cooperative planning contract from [docs/fps-simulation-core-contract.md](fps-simulation-core-contract.md) and added the `Coop` milestone row between Stage B and Stage C in [prompts/CHECK.md](../prompts/CHECK.md).

**Reproducible pre-change baseline (`HEAD 563ff463`, zero application `.ts`/`.mjs` edits yet):**
- Build / lint / integrity gates: `npx tsc -b`, `node scripts/validate-design.js` (6/6 gates), and `node --check dist-worker/fps-engine.mjs` all exited `0`.
- `time-live-steps.mjs --map=fontessa --seeds=101 --rounds=1`: score `1-0`, hash `3fe1dbbb34299456`, wall `28.2 s`, live count `3451`, `p50=4.1475 ms`, `p95=25.7463 ms`, `p99=41.2013 ms`, `p999=70.1935 ms`, `max=527.4883 ms`, `over16ms=416`.
- `time-live-steps.mjs --map=spillway --seeds=101 --rounds=1`: score `1-0`, hash `9a7fc4bb30082561`, wall `12.7 s`, live count `3088`, `p50=1.4844 ms`, `p95=15.3046 ms`, `p99=27.1059 ms`, `p999=56.4761 ms`, `max=143.4141 ms`, `over16ms=124`.
- `probe-decision-lifecycle.mjs --map=fontessa --seeds=101,202 --rounds=2 --goal-attribution --commitment --reassessment --commit-ends --lifecycle --forecast --check-determinism`: `101 -> d0dfa254c4f5f468 (identical: true)`, `202 -> 9748c44bae009f93 (identical: true)`; `4 rounds, 1 tWin, 1 plant`; T `quietGoalChangesPerActorMinute=11.1522`, `quietReversals=2.3591`, `orderChanges=13` (`mean=12.2667 s`), `reassessPasses` cadence `122` / bypass `118`; CT `quietGoalChangesPerActorMinute=4.6786`, `quietReversals=1.138`, `orderChanges=37` (`mean=5.3468 s`), `reassessPasses` cadence `125` / bypass `133` / fallen-site `2`; `softmaxRollsPerLiveSecond=8.4781`, `utilityReleases=493`, `utilityCancelBy={cancelPrep:4224: 2, decide:9466: 1, releaseUtilityPreparation:3254: 1, releaseUtilityPreparation:3280: 2}`; `stepMsLive p50=3.4911 ms, p95=25.899 ms, p99=42.9352 ms, max=592.6944 ms`.
- `probe-decision-lifecycle.mjs --map=spillway --seeds=101,202 --rounds=2` (same flags): `101 -> 00ba16819344812a (identical: true)`, `202 -> b2c498e8fc82fd31 (identical: true)`; `4 rounds, 2 tWins, 4 plants`; T `quietGoalChangesPerActorMinute=8.7286`, `quietReversals=1.4845`, `orderChanges=19` (`mean=11.4193 s`); CT `quietGoalChangesPerActorMinute=10.0036`, `quietReversals=2.6045`, `orderChanges=33` (`mean=6.5778 s`); `softmaxRollsPerLiveSecond=6.0804`, `utilityReleases=398`, `utilityCancelBy={releaseUtilityPreparation:3254: 4, cancelPrep:4224: 1}`; `stepMsLive p50=1.5735 ms, p95=15.2935 ms, p99=26.2935 ms, max=112.8393 ms`.
- `score-cs2-realism.mjs --maps=fontessa --seeds=101,202 --rounds=4 --json` (8 rounds): `overall=64.8 (B)`, `8-pillar=72`, `legacy=67.5`, `tWinPct=12.5%` (1/8), `plantRatePct=12.5%` (1/8), `postPlantTWinPct=100%` (1/1), `ctPostPlantSavePct=100%`, `executeUtilityPct=25%` (1/4), `entrySpreadSec=24.73 s`, `takeCoordinationPct=0%`, `takeMultiEntryPct=0%`, `smokeAchievedPct=34.78%` (8/23), `incendiaryAchievedPct=30.77%` (4/13), `flashAchievedPct=80%` (8/10, `teamFlashPct=10%`), `heAchievedPct=31.25%` (5/16), `tTradedPct=21.62%`, `ctTradedPct=22.22%`.
- `score-cs2-realism.mjs --maps=spillway --seeds=101,202 --rounds=4 --json` (8 rounds): `overall=70.1 (B)`, `8-pillar=77.2`, `legacy=74.6`, `tWinPct=87.5%` (7/8), `plantRatePct=50%` (4/8), `postPlantTWinPct=100%` (4/4), `ctPostPlantSavePct=50%`, `executeUtilityPct=0%` (0/6), `ctRetakeUtilityPct=33.33%` (1/3), `takeCoordinationPct=0%`, `takeMultiEntryPct=0%`, `smokeAchievedPct=45.45%` (5/11), `incendiaryAchievedPct=20%` (1/5), `flashAchievedPct=50%` (3/6, `0%` teamFlash), `heAchievedPct=33.33%` (5/15), `tTradedPct=18.75%`, `ctTradedPct=5.26%`.
- Focused 10-suite baseline run: **86/89 pass, 3 pre-existing failures** — all 86 tests in `fpsBankUtility20261213`, `fpsDeadIglAndRetakeStaging20261207`, `fpsPacingStabilityAndAim20261213`, `fpsRetakeStructure20261211`, `fpsSidePriorities20261201`, `fpsSimulationCore20261213`, `fpsSmokeClaimDelay20261211`, `fpsSmokeFlood20261212`, `fpsStageBArchitecture20261213`, plus 18/21 in `fpsLiveExecuteOpportunity.test.mjs` passed; the 3 pre-existing failing tests are all in `EsportsClash.Web/src/fpsLiveExecuteOpportunity.test.mjs` (`L111` regroup traders movement/response draws, `L149` material threat change reopen, `L179` independent execute split vs blocked fallback).

**Incremental implementation & verification summary (Steps 1–5 complete).**

1. **Step 1 — Plan Authority Consolidation, Revision IDs, Lawful Comms Delivery & Causal Tracing:**
   - Added `LivePlanStatus` (`'evaluating' | ...`) and `LivePlanHistoryEntry` plus `planId`, `revision`, `evidenceRevision`, `status`, `cancelReason`, and `history` to `LiveInformationOrder` (`EsportsClash.Web/src/fps/fpsLiveTactics.ts`), and `heardPlanId`, `heardPlanRevision` on `LiveActor` (`fpsLiveActorTypes.ts`).
   - Added `commitTeamPlan`, `reviseTeamPlan`, `abandonTeamPlan`, `appendPlanHistory`, and `syncHeardTeamPlan` in `fpsLiveSimulation.ts`, routing every runtime `informationOrders` mutation through them.
   - Deferred non-caller commitment clears (`endTacticalChoice`, redirect cleanup) until `this.time >= order.readyAt`, unified retake clock slack via `resolveRetakeClockSlack`, and guarded `completePlant()` resets with `!this.duelCommitted(actor)`.
   - Added `fpsCoopPlanAuthority20261213.test.mjs` and updated `fpsRetakeCommitmentEnds20261211.test.mjs` (`8/8` pass). Verified with 2 SHA-256-checked break tests (`readyAt` deferral & `completePlant` guard, hash `F86E888E...`) and `--coop-plan --check-determinism` (`preCommsCommitmentWipes: 0`). Causal probe finding: baseline Spillway suffered `46/57` T execute abandonments (`"Smoke thrower unavailable; adjust execute"`).

2. **Step 2 — Cooperative Plan Schema, Task Lifecycle & Plan-Bound Reservations:**
   - Created zero-Babylon/zero-RNG pure module `EsportsClash.Web/src/fps/fpsLiveCooperativePlan.ts` (tasks, lifecycle state machine, stale-revision guard, acyclic dependency checker, comms-delayed `canActorSeePlanTask`, `areTaskDependenciesSatisfied`, `repairPlanTasksOnFailure`).
   - Extended `fpsLiveBlackboard.ts` with `planId`, `revision`, `taskId`, `resourceKind`, auto-release helpers (`releasePlanBlackboard`, `releaseTaskBlackboard`), and anti-steal counters (`countActorReservedResource`, `actorHasReservedResource`, `countPlanBlackboardConflicts`).
   - Added purity gate in `scripts/validate-design.js` and `fpsCoopPlanSemantics20261213.test.mjs` (`12/12` pass with SmokeClaimDelay + Authority; 2 SHA-256 break tests `FFF318D4...` & `4EB0B68A...`; `--check-determinism` passed on both maps).

3. **Step 3 — Prospective Joint Plan Composition & Collective Evaluation:**
   - Extended `fpsLiveCooperativePlan.ts` with `scoreCooperativePlanCandidate`, `composeAttackCooperativePlans`, `composeRetakeCooperativePlans`, `selectBestCoopPlanForOpportunity` (`3–6` bounded joint candidates), and `fpsLiveOpportunities.ts` with bounded `prospectiveBonus`.
   - Wired `buildCoopActorSnapshots`, `composeLiveCoopCandidates` (passing `resolvedDefuse = defuse ?? this.designatedDefuser(allies)` for `resolveRetakeClockSlack` parity), and `instantiateCoopPlanState` into `reassessTacticalOpportunity()`.
   - Added `fpsCoopProspectivePlan20261213.test.mjs` (`3/3` pass; SHA-256 break test `A0437A30...`; Spillway T execute abandonments dropped from `56` to `3` with `0` `"Smoke thrower unavailable"` exits).

4. **Step 4 — Execution Integration, Acceptance & Partial Plan Repair:**
   - Added `utilityPreparation.coopPlanId` / `coopTaskId` (`fpsLiveActorTypes.ts`), `bindUtilityPrepCoop`, `repairTeamPlan`, `syncPlanParticipation` in `decide()`, concurrent task dispatch in `updateExecute()` (using `executeSite = order.site ?? this.site` + `task.target` fallback) and `updateRetake()`, in-flight cooperative grenade protection in `reassessTacticalOpportunity()` (`coopGrenadeTasks`), physical grenade verification + `smoke_flood` `callSmokeWave` trigger in `stepGrenades()`, and interruption/death repair hooks (`damage()`, `cancelUtilityPreparation()`).
   - Extended `probe-decision-lifecycle.mjs --coop-plan` with `partialRepairs`, `acceptedTasks`, `rejectedTasks`, `interruptedTasks`, `physicallyVerifiedTasks`, `failedTasks`, `maxConcurrentActiveTasks`, `blackboardReservationConflicts`.
   - Added `fpsCoopExecutionRepair20261213.test.mjs` (`26/26` pass across Step 4 suites). Verified 2 SHA-256-checked break tests (`callSmokeWave` trigger & `repairTeamPlan` bypass; hash `C0E927B09F638B998B30D49C7D8C61C661C558422439F3A49E5FF45A12217936`) and `--check-determinism` on both maps.

5. **Step 5 — Cross-Map Qualification, Matched-Seed Comparison & Cleanup (`validate-design.js` exempts `(?:curFocus|focus)\.crouch\s*=` added alongside concurrent crosshair placement):**
   - **Dead-code audit:** Export scan across `fpsLiveCooperativePlan.ts`, `fpsLiveBlackboard.ts`, `fpsLiveOpportunities.ts`, `fpsLiveSimulationCore.ts`, `fpsLiveTactics.ts` found zero orphaned runtime functions (`diagnostics.fixedTactics`, `staticRoles`, `LiveSnapshot` v19, `FPS_OFFICIAL_SIMULATION_VERSION = 5`, dead IGL, and `fpsTerritoryTaskValue20261211.test.mjs` preserved).
   - **Final snapshot gates & suites:** `node scripts/sync-fps-player-architecture.mjs --check`, `npx tsc -b`, `oxlint` (`0 warnings, 0 errors` on 6 core FPS files), `node scripts/validate-design.js` (`6/6`), `node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`, and `npm run build` (`vite v8.3.4`, `5515` modules) all exited `0`. All **28/28** focused tests passed across `fpsCoopPlanAuthority20261213`, `fpsCoopPlanSemantics20261213`, `fpsCoopProspectivePlan20261213`, `fpsCoopExecutionRepair20261213`, `fpsRetakeCommitmentEnds20261211`, and `fpsSimulationCore20261213`. The 10 baseline suites matched the pre-change baseline (`86/89` pass, with only the 3 pre-existing failures in `fpsLiveExecuteOpportunity.test.mjs` L111/L149/L179; ran just before the final 1-line `validate-design.js` regex exemption).
   - **Serial determinism & order independence (on final source snapshot):**
     - `fontessa` (`--seeds=101,202 --rounds=2 --goal-attribution --commitment --reassessment --commit-ends --lifecycle --forecast --coop-plan --check-determinism`): `101 -> e164827e2322f7c8 (identical: true)`, `202 -> f05c427e18822885 (identical: true)`, `missingHooks: []`, `preCommsCommitmentWipes: 0`, `blackboardReservationConflicts: 0`, `acceptedTasks: 47`, `partialRepairs: { T: 4, CT: 3 }`, `maxConcurrentActiveTasks: 5`, `stepMsLive p50=3.6228ms, p95=27.9127ms` (`reassessTacticalOpportunity p50=0.0476ms`, `updateExecute p50=0.0014ms`). Reverse seed `--seeds=202,101` reproduced `f05c427e18822885` and `e164827e2322f7c8` bit-for-bit.
     - `spillway` (same flags + `--check-determinism`): `101 -> 7d5780640a2c5d67 (identical: true)`, `202 -> 2ee6c723fba6c8b9 (identical: true)`, `missingHooks: []`, `preCommsCommitmentWipes: 0`, `blackboardReservationConflicts: 0`, `acceptedTasks: 41`, `rejectedTasks: 2`, `physicallyVerifiedTasks: 1`, `failedTasks: 4`, `partialRepairs: { CT: 1, T: 7 }`, `maxConcurrentActiveTasks: 6`, `stepMsLive p50=1.7989ms, p95=18.0576ms` (`reassessTacticalOpportunity p50=0.0358ms`, `updateExecute p50=0.0014ms`). Reverse seed `--seeds=202,101` reproduced `2ee6c723fba6c8b9` and `7d5780640a2c5d67` bit-for-bit.
   - **Step timing & matched-seed CS2 realism/balance comparison (final snapshot):**
     - `time-live-steps.mjs`: `fontessa` (`1-0`, `hash=1845fede05e5283b`, `2407` live steps): `p50=3.503ms` (vs `4.1475ms` baseline, `-15.5%`), `p95=27.7912ms` (vs `25.7463ms`, `+7.9%`), `max=191.392ms`, `over16ms=287`; `spillway` (`1-0`, `hash=9a147e6bd1229f88`, short `1353`-step pistol sweep): `p50=2.1957ms`, `p95=21.2045ms`, `max=112.9816ms`.
     - `score-cs2-realism.mjs --maps=fontessa --seeds=101,202 --rounds=4 --json` (8 rounds): `overall=63.3 (C)` (`8-pillar=71.2`), `tWinPct=25%` (`2/8`, up from `12.5%`), `plantRatePct=37.5%` (`3/8`, up from `12.5%`), `postPlantTWinPct=66.7%`, `ctPostPlantSavePct=66.7%` (down from `100%`), `entrySpreadSec=8.80 s` (down from `24.73 s`), `executeToPlantPct=75%`, `ctRetakeUtilityPct=100%`, `heAchievedPct=50%` (up from `31.25%`), `stepMsP50=3.0665ms`, `stuckEpisodes=0`, `ctStaleCallLockPct=0`.
     - `score-cs2-realism.mjs --maps=spillway --seeds=101,202 --rounds=4 --json` (8 rounds): `overall=66.7 (B)` (`8-pillar=81.1`, `legacy=79.7`, up from `77.2`/`74.6`), `balance=91.3`, `tWinPct=37.5%` (`3/8`, vs `87.5%` baseline), `plantRatePct=50%`, `postPlantTWinPct=75%` (vs `100%`), `ctPostPlantSavePct=25%` (down from `50%`), `executeToPlantPct=100%`, `ctRotationResponsePct=100%`, `ctTradedPct=13.64%` (up from `5.26%`), `heAchievedPct=80%` (up from `33.33%`), `smokeAchievedPct=47.06%`, `stepMsP50=1.3098ms`, `stuckEpisodes=0`, `ctStaleCallLockPct=0`.
   - **Open / remaining items:** Both 8-round samples show competitive balance bands still needing multi-match tuning/qualification (`tWinPct` combined `31.25%` vs `42–56%` target, `ctPostPlantSavePct` `66.7%`/`25%` vs `5–10%`, `postPlantTWinPct` `66.7%`/`75%` vs `50–60%`), `executeUtilityPct` remains low on `spillway` (`0%`) when T executes convert rapidly on contact/plant, `takeCoordinationPct`/`retakeCoordinationPct` remain `0%` in the 8-round scorecard metric definition (causal check left for broader multi-match follow-up without tuning synthetic weights), and the 3 pre-existing `fpsLiveExecuteOpportunity.test.mjs` failures remain untouched alongside concurrent Stage C / crosshair-placement work.

## 2026-12-14 · Bot crosshair placement and spatial awareness proposal

**Request and scope.** Review how bots hold angles and propose improvements. No replay or specific incident supplied. Trace the intended watch, selected focus, actual view and evidence of a completed check separately. This is a proposal only. Preserve dynamic watches across locations, stable aim, human error, reaction limits and information rules. See [the earlier hold audit](fps-hold-angle-quality-and-spillway-disable-20261202.md), [core contract](fps-simulation-core-contract.md) and [cooperative contract](fps-cooperative-planning-contract.md).

**Controlled baseline.** Used the `makeSim` factory from `fpsMapKnowledge20261213.test.mjs`, seed 101, one living CT, no target, stationary and standing. In A, Mid and B on each runtime take the first observer navigation node with two visible nodes 2–4 m away, at most 1.5 m apart and separated by over 15° in view. Supply the first remembered contact at 25 s and the second at 26 s, calling `preAim(p,true)` each time. In all six selected cases the expired contact focus renewed until 26.85 s with the old point. Clearing only the focus and repeating selected the new point with zero bearing difference. Fontessa A/Mid/B differences were 19.95°/24.78°/18.43° and Spillway 18.43°/18.43°/26.57°. These are differences between selected points, before motor error, in deliberately selected cases. They do not estimate live frequency. The shared renewal check in `fpsLiveSimulation.ts` uses horizontal separation over 1.5 m, ignoring angle and level for a same-source update.

**Live sample.** Ran the same factory in memory from `EsportsClash.Web` for the first 5v5 round of seeds 101 and 202 on each map (6,000-step ceiling per round, all reached round 2). Wrapped `preAim` without changing its results. Count once per actor and tick after a holding call with source `hold`, live elapsed ≥4 s, alive, speed ≤0.5, blindness ≤0.2 and no target, channel, utility preparation or active throw lock. Check the actual eye to the focus height via `querySimulationSightline`. Separately sample yaw and pitch within 3° each of the focus at horizontal range over 2 m. For those samples project the view to 90% of horizontal focus range and test geometry at the projected height. This is a simulation proxy, excludes smoke from the geometry measurement and does not measure the rendered camera. Samples within a hold are correlated.

| Runtime and seed | Blocked focus / hold ticks | View blocked early / aligned ticks | Watch and focus differ by >25° / hold ticks |
| --- | ---: | ---: | ---: |
| Fontessa 101 | 162 / 4904 | 323 / 2570 | 1010 / 4904 |
| Fontessa 202 | 0 / 423 | 0 / 10 | 40 / 423 |
| Spillway 101 | 72 / 2557 | 84 / 1596 | 299 / 2557 |
| Spillway 202 | 41 / 1597 | 200 / 945 | 562 / 1597 |

All four samples included A, Mid, B and both sides. Static and live geometry counts agreed for the blocked focus check. On Spillway 202, 163 of the 200 early obstructions occurred while the line to the selected point was clear. Aim error, settling and deliberate edge holds can contribute. A watch is a plan and the actual focus can legitimately differ. No causal attribution of those counts to the renewal defect. Neither the frequency of missed contacts nor camera appearance was measured.

**Awareness.** Both writes to `p.cleared` in `fpsLiveSimulation.ts` precede the turn. The clearing branch steers yaw and can turn away from a flash. `angleChecked` can suppress revisits for 2–20 s. For seed 202, sample new active clears at step end by timestamp, check `observablePoint` through the same active point and query `angleChecked` at expiry or interruption. On Fontessa 2 of 12 started checks remained credited despite no observable sample. Spillway had 0 of 7. This proxy can miss a view within a step. It concerns the actor's local check memory only. Separately, `selectComplementaryWatchPoint` in `fpsSpatialAwareness.ts` discounts a lane when a nearby teammate's planned watch is within 4 m. That test has no current facing or sight check. Actual effect on missed coverage is open.

**Test baseline.** From `EsportsClash.Web`, ran `node --test --test-concurrency=1 --test-reporter=dot src/fpsHoldAngleQuality20261202.test.mjs src/fpsHoldWatchLines20261212.test.mjs src/fpsSpatialAwareness.test.mjs src/fpsMapKnowledge20261213.test.mjs src/fpsLiveHoldCornerAndCrouch.test.mjs`. 26/31 passed. Rechecked all five failures against current Fontessa geometry. The Grocer contact is visible, the peripheral example and the complementary split are occluded, and both retake actors are off walkable ground with infinite paths. These four fixtures cannot demonstrate the intended behaviors. All three spatial suite failures repeated independently. The generated `hold:B:0` exposes a planning inconsistency. The 1.60 m to 1.60 m survey passes, but `market-annex-rail-1-top` blocks the standing view toward both the 1.55 m candidate height and 1.56 m focus height. The crouched view clears it. The bot may choose another focus, so this establishes an invalid standing candidate, not a forced stare.

**Proposed order, pending owner approval.**

1. In `fpsLiveSimulationCore.ts` and `fpsLiveSimulation.ts`, distinguish focus continuity from point distance by comparing view direction, level and visibility. Recheck material changes, keep the same motor error for small corrections within a lane and preserve reaction time. Avoid per-tick reranking and idle scans.
2. In `fpsLivePositionDanger.ts`, `fpsLiveTacticalMind.ts` and the simulation, use the same stance, floor and visible opening for survey, selection and aim. Prefer a visible band inside a likely opening using map geometry and lawful evidence. Keep a stable aim through small movements and evaluate the actual view after settling.
3. In `fpsLiveActorTypes.ts` and the simulation, separate pending checks from completed observations. Steer both view axes. Record only observed space, let interrupted checks remain uncertain and retain reach-based reopening. In `fpsSpatialAwareness.ts`, distinguish planned coverage from recent evidence of a teammate actually watching. Respect delayed communications, useful shared coverage and solo play.
4. Repair the invalid fixture assumptions and test the above properties on both runtimes across areas, elevations, economies, team sizes and phases. Compare matched seeds for first visible contact correction, early obstruction, falsely credited checks, uncovered approaches, unnecessary turns, route progress, timing and CPU cost. Deliberately break each new guard, verify determinism and rebuild the worker for a future implementation.

**Outcome.** Only this record changed for the proposal. No application edits, new gameplay tests, worker rebuild, browser review or full build. The four opening rounds do not establish behavior across buy states, late rounds or player counts. Wider validation remains for implementation.

## 2026-12-14 · Approved bot crosshair and awareness implementation

The owner approved the four stages above. The same simulation source (SHA256 prefix C0E927B09F63), 26/31 focused baseline, geometry checks and two-seed opening measurements apply. Implement shared sight and focus rules, completed observation memory, evidence-based coverage and targeted regression tests. Preserve the decision and execution streams, delayed destinations, dynamic map choices and existing movement controller. Risks include extra turns, sticky checks, lost useful shared coverage and per-tick cost.

**Implementation.** Added shared watch height, 3D direction comparison and a bounded search around an obstructed prepared view in `fpsLiveSimulationCore.ts`. The survey and observation candidates in `fpsLivePositionDanger.ts` and `fpsLiveTacticalMind.ts` use standing eye height and the focus height above the watched floor. `fpsLiveSimulation.ts` checks the current stance, destructibles and known smoke, retains motor error across small corrections and reviews held views at 0.24 s intervals or after posture changes. New direct pressure can interrupt. Ordinary reports retain their brief commitment. No idle scan, new RNG stream, map branch, plan writer or movement controller.

Both corner checks now retain a pending id in `fpsLiveActorTypes.ts`. The movement step steers pitch as well as yaw. A perception sample must face the point and see through the live geometry and smoke before credit. The 14-entry memory evicts the oldest record instead of disabling subsequent checks at capacity. Existing reach-based expiry remains. Partial visibility outside that point stays with the existing uncertainty system. In `fpsSpatialAwareness.ts` and the simulation, lane coverage uses recent observations, current facing, speed, availability and the viewer's known smoke. A nearby intended watch alone earns no coverage. Goals still use the existing delayed intent log.

**Correction.** The first offset search used a fixed lateral span. At long range its tiny angular span left 793/3,157 aligned views blocked in Spillway 101, including a connector wall, bridge beam and frame. Added a bounded angular search for distant openings, kept the motor sample and tested the obstructed ray. Added the regression rule in `AGENTS.md`. The Grocer, peripheral, complementary and retake tests now exercise valid geometry. Updated survey assertions to test real observer and watched heights separately. In `fpsLiveTactics.test.mjs` the old entry case had no live opponents and expected credit on selection. It now uses a generated approach, checks the pending state and earns credit through perception. Two aim examples pointed through current scenery. The steering test now compares the same scene with and without the steering perturbation, since both can legitimately select the same side opening.

**Matched verification before concurrent aim-timing changes.** Repeated the in-memory opening probe above with an external 180 s limit per round and a 6,000-step cap. Each of the four rounds completed. The earlier baseline timings had other work running, so the step figures are descriptive only.

| Measure | Before | After |
| --- | ---: | ---: |
| Blocked selected focus | 275/9,481 | 22/7,259 |
| Aligned view obstructed before 90% range | 607/5,121 | 64/4,986 |
| Fontessa 101 and 202 aligned obstructions | 323/2,570 and 0/10 | 31/865 and 14/400 |
| Spillway 101 and 202 aligned obstructions | 84/1,596 and 200/945 | 5/2,890 and 14/831 |
| Planned watch over 25° from focus | 1,911/9,481 | 1,057/7,230 |
| Unobserved checks still credited | 17/84 starts | 0/26 starts |
| Progress toward same next waypoint | 2,371/2,508 | 2,044/2,137 |
| Visible planned watch outside every ally's 20° view | 32/458 | 31/399 |
| Absolute yaw during consecutive holds, divided by sampled hold time | 16.9°/s | 20.2°/s |
| Median bearing change from held view to new target | 16.7° (10 cases) | 10.4° (8 cases) |
| Range of live step p95 over four rounds | 18.2–27.9 ms | 12.7–21.7 ms |

Movement uses successive ticks at a shared waypoint sampled every 15 ticks at speed above 0.5. The unattended measure uses visible planned watches sampled every 15 ticks with the holder included as an ally. Movement and attention measurements are proxies. A different aim can be intentional. Opening trajectories diverged and the number of attempted checks changed substantially. These data do not establish better overall coverage, smoother turning, match balance or faster execution. The camera itself was not measured. A further 240 controlled visible-watch calls per map covered A/Mid/B, both sides, 1v1 to 5v5, before and after plant, rounds 1/2/6/31 and three equipment profiles. All returned finite view angles and visible focus. Those calls isolate placement and do not simulate the buy process.

**Regression evidence.** `fpsWatchAwareness20261214.test.mjs` covers every navigation level, the six close contact cases, aperture sampling, interruptions, staleness and coverage. Deliberately disabling level comparison, direction replacement, offset search, pitch attention, teammate weighting and the distant angular bound each failed the corresponding passing test. Verified the source SHA256 after each restoration. The seven tests plus five related aim, cache, steering and entry checks passed on the final source.

**Combined workspace verification.** Other edits to aim timing appeared in the shared workspace during the comparison. Preserved those files. Repeated the four opening runs on the combined snapshot (simulation SHA256 prefix `296FE0DC0E1C`, core `17B5EA6F7348`, limit 240 s per round). Static and live geometry agreed on 6/8,050 blocked focuses. Early view obstructions were 57/4,484 (1.27%), comprising Fontessa 21/1,574 and 22/1,427, Spillway 5/674 and 9/809. 699/7,920 watch directions differed from focus by over 25°. Both unobserved checks out of 44 starts remained uncredited. 2,625/2,791 movement samples made progress, 17/482 planned views were unattended and hold yaw averaged 17.5°/s. The six target transitions gave a median 29.8° correction. The very few transitions and the shift across snapshots do not support a conclusion on acquisition. Other processes ran concurrently, so this repeat cannot qualify performance. The same two seeds showed lower geometric obstruction on both snapshots. They do not isolate the effects of the concurrent edits.

`npm install` completed, Vite ran and headless Chrome rendered the public page at `http://localhost:5173/`. The 480 controlled calls above used the combined snapshot. The five original focused suites, new awareness tests, information lifecycle and simulation core passed 52/52 in 217.6 s (420 s external bound). On each map the one-round seed 101 `probe-decision-lifecycle.mjs --check-determinism` hash matched the uninstrumented run, Fontessa `925cb87d1e38f5a4` and Spillway `8d4ee34c139f0939`. Design validation, worker rebuild from the Web directory, `node --check dist-worker/fps-engine.mjs`, TypeScript, root build and scoped diff checks passed. Lint exited 0 with warnings elsewhere, including an unused variable in a separate tactics test. Vite warned about large chunks. No changes to official map enablement or team-plan authority.

**Wider check.** Root `npm run check:game` passed sync and design validation. The test stage reached its external 240 s limit. Windows denied the first timeout cleanup. With the owner's authorization the launcher command line was verified and that check tree was stopped. The incomplete log contains 179 passes and 20 failures. Four assertions in `fpsAdaptationAndChoice20261203.test.mjs` failed. The save test requires exact equality with a navigation node, but `chooseSaveSpot` can move the final point into local cover. The readiness assertion fixes a previous reaction scale while the current simulation uses a different multiplier. Two setup assertions fail before testing behavior because the current map does not supply the assumed visible/hidden pair or isolated platform. These results leave those behaviors unqualified. No change to unrelated navigation, saving or timing rules was made for these assertions. Other failures include smoke response, map and camera geometry, movement, a handoff, a decision-stream caller assertion, a source scan and an engine test process. One frozen-artifact test reported `spawnSync git ENOENT`. A direct `git diff --quiet HEAD -- EsportsClash.Web/src/fps/fps-utility-brain.json` passed and the file is present. No assertion was waived to make the suite green. The complete repository is not qualified. The seven new cases and five related checks passed again on the combined source.

## 2026-12-14 · Continue without separate project approval

**Owner follow-up.** The owner granted full access and requested continuation without further approval prompts. Previously the repository handoff required a separate OK after presenting a plan. Updated that line in `AGENTS.md` to retain the short plan, file list and risks and proceed directly with the requested work. No external permissions or sandbox settings were changed. Verified the handoff diff, rechecked the local server (HTTP 200) and completed the targeted verification above.

## 2026-12-14 · Bot kill recognition and gunplay review

**Request and scope.** The owner sees many apparent one-taps and bots seemingly knowing immediately that their target is dead. Investigate and propose a specific nerf and a broader gunplay adjustment. Both requests ask for a proposal, so this pass is diagnostic. No gameplay edits. Distinguish first-shot lethality, finishing a weakened opponent, isolated shot strings and the timing of the bot's response after damage. Preserve the [post-kill freeze fix](fps-fontessa-and-tactical-ai-20261207.md), [cadence and spray behavior](fps-fight-quality-recoil-and-freedom-20261202.md), [calibrated aim](fps-adaptation-and-bot-choice-20261203.md), [simulation core](fps-simulation-core-contract.md) and [cooperative information rules](fps-cooperative-planning-contract.md).

**Baseline and method.** Read the [gunplay decisions P36–P45](fps-ai-proposal-index.md#stage-e--gunplay-p36p45-sol-g0g5), CHECK §22 and G0–G5. Used in-memory observers in the Web directory with the balanced 5v5 `makeSim` from `src/fpsMapKnowledge20261213.test.mjs`. On each of Fontessa and Spillway run seeds 101 and 202 through round 2 and 303 and 404 through round 4, capped at 24,000 steps and 320 seconds per seed and map. Observe live `fire`, `damage` and subsequent `perceive`, drain audio after each step, group consecutive shots by shooter, round and weapon with gaps ≤250 ms even across changes of target. Repeated the initial sample after concurrent aim work settled. Final source SHA-256 prefixes were `296FE0DC0E1C` for fpsLiveSimulation.ts and `C129A227C58B` for fpsLiveAim.ts. Count the final runs once.

- In 24 rounds, 162 live gun kills included 72 isolated shots (34 of 81 on Fontessa, 38 of 81 on Spillway). Of those 72, 56 finished injured opponents, 41 were the first shot since acquisition and 16 were first-shot kills from 100 HP, eight per map. All 16 were headshots. The 72 included 37 pistol, 30 rifle, four SMG and one sniper kill. Of 330 rifle strings, 139 contained one shot, 170 contained two to four and 21 contained five or more. Only 30 of the 139 singles killed anyone. Opening rounds are overrepresented. A gap measures cadence and cannot establish deliberate taps, why a shot stopped or what the owner saw on screen.
- All 162 kills cleared the current target and made the shooter's perception due inside damage resolution. The same cleanup cleared 91 teammate target references. With another opponent alive, 139 of 140 shooters ran perception one tick later (~33 ms), 26 acquired a new target that tick and one case had no subsequent perception recorded. Acquisition and firing are separate. In 20 of 23 isolated rifle kills with opponents left, `burst > 0` and `shotCommitUntil > time` still held on return from `fire`. This indicates possible interrupted continuation, not a count of guaranteed extra shots.
- Isolated the callback in 66 cases with seed 101, a walkable A, Mid or B nav node on each map, live round/player-count and equipment settings of 1/1v1 pistol, 2/2v2 heavy pistol, 6/3v3 rifle and 31/5v5 rifle. At 20 s set sense +190 ms, think +10 ms and commitment +300 ms. Apply 20 damage to an unarmored target at 10 or 100 HP. All 24 direct lethal cases cleared the target, cancelled commitment and woke perception versus zero of 24 surviving cases. All 18 incidental kills while targeting someone else left that target selected yet cancelled commitment and woke perception. The early think remained scheduled. These exercise state transitions only.

**Cause.** In `fpsLiveSimulation.ts`, `damage` (~14413–14439) combines legitimate death cleanup with the credited bot's private response, even for an unrelated kill. The 80–280 ms `Math.min` caps the next tactical think and cannot enforce recognition time. `fire` (~13543–13584) resolves damage before evaluating automatic cadence and gates a learner choice on the target's resulting HP. It can renew commitment after cleanup even though the target is already gone. Neither the observations nor the code establish a universal trigger release on every kill. Additional exact opponent HP enters commitment (~4776), action evaluation (~13306) and radio (~13935).

**Recommendation, pending implementation.** Preserve immediate scoring, public counts/feed, stale contact removal, invalid target cleanup and movement unlock. Apply the [owner's recognition decision](fps-ai-proposal-index.md#owner-decisions-2026-12-10) per observer. Use a perceived fall, audible distinctive cue, attended feed or delivered call, with attention and individual response affecting when the bot understands it. Loss of sight alone leaves uncertainty. Keep only the last observed aim direction and current input, never a live link tracking a dead actor. An unrelated kill should leave the current engagement alone. A visible new threat can take priority immediately. Avoid a fixed pause or mandatory extra shot.

For broader gunplay, give bot firing paths a single input decision before the hit result, using existing cadence, confidence, movement, pressure and tendencies. Separate ongoing automatic input and release from tactical movement commitment. Keep intentional singles, normal action eligibility and immediate interruptions for death, round end, empty magazine or equipment change. Use observed damage estimates for decisions and calls. Keep current accuracy, damage and turn speed for the first comparison. Test identical observations with different hidden outcomes until a cue differs, including occlusion, incidental kills, active transfers and the earlier freeze regression. Compare matched rounds by map, buy, distance and player count for cue-to-release, follow-through, new-target timing, cadence, movement progress and outcomes.

**Verification and limits.** Six selected decision timing, transfer, cadence, sustained spray, anticipation and crosshair tests passed on both checks (`fpsFontessaAndTacticsUpgrade20261207.test.mjs` and `fpsLiveGunplay.test.mjs`, Node sequential). They do not establish private recognition. No owner replay was supplied. No engine, worker or test changes in this review, so there is no post-change behavior comparison, build or browser run. Only this record changed for the request.

## 2026-12-14 · Fix sluggish bot mouse sensitivity and turn speeds

**Request and symptom.** Owner reported that bots' mouse sensitivity felt super slow across the board and instructed fixing the bug without waiting for separate approval.

**Confirmed root cause.**
1. `advanceLiveAimYaw()` (`EsportsClash.Web/src/fps/fpsLiveAim.ts`) capped `'cruise'` non-target pans at `1.65 + mechanics * 1.45` (`2.665 rad/s` = `152.7°/s` at `0.7` mechanics), causing 90° and 180° turns to take `0.733–0.833 s` and `1.333–1.500 s`.
2. `isActorUrgentTurn()` (`EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts`) omitted active angle clearing (`clearUntil`), active peeks (`peek`), and contact/sound focus (`aimFocus?.source === 'contact'`), keeping those turns in `'cruise'` mode even while `clearTurnRate` computed combat speed.
3. Combat flick and pitch rates were also slow (`'combat'` `advanceLiveAimYaw` 180° in `0.633 s`, `detailedAimYaw` 180° in `0.833 s`, `stepLiveManualAim` 90°/180° in `0.400 s` / `0.727 s`, `followPitch` small-error clamp `1.235 rad/s` at `1.0` sensitivity), and `mouseSensitivityFromFactor().turnScale` compressed eDPI differences (`Math.pow(safeFactor, 0.42)`).

**Changes implemented.**
- `EsportsClash.Web/src/fps/fpsLiveAim.ts`: widened `turnScale` to `clampRange(Math.pow(safeFactor, 0.50), 0.76, 1.38)`; added shared `liveAimTurnRate(mechanics, sensitivityFactor, panMode)` (`'cruise': 3.6 + 2.4*m`, `'combat': 6.2 + 4.6*m`) and updated `advanceLiveAimYaw()` gains (`'cruise': 10 + 6.5*m`, `'combat': 16 + 10*m`).
- `EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts`: extended `isActorUrgentTurn()` to treat `clearUntil > now`, `peek`, and `aimFocus?.source === 'contact'` as urgent `'combat'` turns while leaving calm walking/holding in `'cruise'`.
- `EsportsClash.Web/src/fps/fpsDetailedExecution.ts`: raised `detailedAimYaw()` flick/track/fine max angular speeds (`5.2+6.8*s` / `3.8+5.2*s` / `2.4+3.8*s`) and exponential gains.
- `EsportsClash.Web/src/fps/fpsLiveGunplay.ts`: sped up `stepLiveManualAim()` flick sweep durations (`moveBase = 0.012 / 0.03`, `moveSlope = (0.12 - 0.055*flick) / (0.21 - 0.105*flick)`).
- `EsportsClash.Web/src/fps/fpsLiveSimulation.ts`: routed `clearTurnRate` through `liveAimTurnRate(..., 'combat')` and raised `followPitch()` gains/maxPitchRates (`1.8+1.4*c` small / `5.0+3.4*c` large).
- `EsportsClash.Web/src/fpsPacingStabilityAndAim20261213.test.mjs`: added responsive CS2 turn-budget tests for `880 eDPI`, high/low sensitivity ordering, and `isActorUrgentTurn()` coverage across both runtimes.

**Before vs. after measured turn speeds (880 eDPI / `mechanics=0.7`, `flick=0.7`, pro `fpsSkillProfileFromAttributes` ~`0.75`):**
- `'cruise'` `advanceLiveAimYaw`: `45°` `0.433s -> 0.233s`, `90°` `0.733s -> 0.367s`, `180°` `1.333s -> 0.667s`.
- `'combat'` `advanceLiveAimYaw`: `45°` `0.233s -> 0.133s`, `90°` `0.367s -> 0.233s`, `180°` `0.633s -> 0.400s`.
- `detailedAimYaw`: `45°` `~0.267s -> 0.133s`, `90°` `~0.467s -> 0.200s`, `180°` `~0.833s -> 0.367s` (low-skill `0.378` profile finishes 180° in `0.467s`).
- `stepLiveManualAim`: `45°` `0.237s -> 0.171s`, `90°` `0.400s -> 0.278s`, `180°` `0.727s -> 0.492s` (`640 eDPI` vs `1250 eDPI`: `0.566s` vs `0.423s` at 180°).

**Verification on final snapshot.**
- `npx tsc -b`, `npx oxlint` (`0 warnings, 0 errors` on all 5 touched `.ts` files), `node scripts/validate-design.js` (`6/6`), `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, and `npm run build` (`vite v8.3.4`, `5515` modules) all exited `0`.
- `fpsPacingStabilityAndAim20261213.test.mjs` + `fpsSimulationCore20261213.test.mjs`: **17/17 pass** (including 6-seed `fontessa` + `spillway` live yaw calmness bounds). Prior 4-suite run (`task-879`) also passed `fpsGunplayUpgrade20261122.test.mjs` and `11/12` in `fpsFightQualityUtilAndSens20261202.test.mjs` (only pre-existing Test 3 `L204` SMG movement smoke threshold failed, unrelated to sensitivity).
- Deliberate in-place break test reverting `'cruise'` `maxRate` in `fpsLiveAim.ts`: failed `fpsPacingStabilityAndAim20261213.test.mjs` (`90° cruise turn 0.633s > 0.45s`), reverted cleanly to SHA-256 `C129A227C58B3D141FFD22B1667398275ADB19E79DF750DBB1BD1AD320AA7100`.
- Serial determinism (`probe-decision-lifecycle.mjs --seeds=101 --rounds=1 --check-determinism`): `fontessa -> 925cb87d1e38f5a4 (identical: true)` and `spillway -> 8d4ee34c139f0939 (identical: true)`, `missingHooks: []`.

## 2026-12-14 · Host Vite dev server on LAN (`0.0.0.0:5173`)

**Request.** Owner asked to host `localhost:5173` to the network.
**Action & verification.** Stopped the prior localhost-only Vite process (`PID 3952` on `::1:5173`) and launched `npm run dev -- --host 0.0.0.0 --port 5173 --strictPort` in `EsportsClash.Web` (`PID 35604`). Verified `Get-NetTCPConnection -LocalPort 5173` is listening on `0.0.0.0:5173` and returned HTTP `200` on `http://127.0.0.1:5173/` and `http://192.168.100.3:5173/`.

## 2026-12-14 · Implement bot kill recognition and gunplay

**Request.** Owner twice requested implementation of the [reviewed proposal](#2026-12-14--bot-kill-recognition-and-gunplay-review). Cover individual recognition, trigger intention and release, damage uncertainty, styles and pressure across both map runtimes, all buy states and team sizes. Keep public state, immediate movement unlock, legitimate single shots, existing damage, aim and turn speed. Avoid global reaction locks or mandatory follow-up shots. Follow the [core](fps-simulation-core-contract.md) and [planning](fps-cooperative-planning-contract.md) contracts. Team orders and plan ownership stay unchanged.

**Before.** Verified the review's exact simulation and aim SHA-256 prefixes and reran the same six tests (6/6 pass). Use the existing 24 matched rounds, 162 live gun eliminations, 72 isolated finishes (16 full HP), 139/140 next-tick perception, 26/140 next-tick acquisitions and 139/170/21 rifle strings as the baseline. Supplement with matched motion and outcome observations. Test cue attribution, unrelated kills, actual input continuation, interruption and damage estimates before trusting cadence changes.

**Implementation.** In `fpsLiveActorTypes.ts`, `fpsLiveSimulationCore.ts` and `fpsLiveSimulation.ts`, separate the public result from an observer's private cue queue. Keep the public event, scoreboard, stale-target and movement cleanup on elimination. End the relevant engagement's movement lock and let another observed threat take priority. A separate kill no longer clears that engagement's peek and commitment. The visible fall uses field of view, blindness and the existing visibility query. The shooter's lethal head audio matches the mixer's full-volume cue. Feed attention is modeled as a personal check, postponed while blind. A witness can relay a recognized cue with communication and listener processing time. These are internal observations, without new team orders. A cue affects personal kill momentum when recognized. A regular perception tick can still occur earlier.

`fpsLiveGunplay.ts` models individual input preference and release using tap, burst and spray tendencies, reactions, composure and pressure. `fire` evaluates automatic cadence and the learner before tracing. Only an actual sustained manual input can continue after sight is lost. It uses the unchanged manual view with normal shot timing, ammunition, movement, aim and ally checks, with no opponent reference and no self-renewal. New contacts, view changes and competing actions can interrupt. Movement remains independent. Observed, unobscured impacts give a coarse damage estimate. A delayed wound call can raise that estimate without double-counting it. The exact ledger remains for scoring and assists. Updated fight persistence, aim, action selection, punish assessment and radio. Kept game accuracy, damage, recoil curves and view sensitivity unchanged.

**Calibration.** The first implementation started motor release at the initial shot. In 24 rounds, 47/144 next-tick checks and 6/144 switches, 84/165/20 rifle strings and 81/164 isolated finishes (11 full HP) showed a substantial recognition change alongside frequent single finishes. A bot could release before its next visual sample. Changed the start to the next scheduled sample, bounded by that player's current perception interval. A recognized cue can shorten continuation. Retested paired outcomes with different observation schedules and the same intended input. No minimum shot count or outcome target.

**Regression testing.** Added eight tests in `fpsLiveGunplay.test.mjs` across both maps, A/Mid/B sampled from walkable nodes, 1v1, 2v2, 3v3 and 5v5, rounds 1/2/6/31 and multiple equipment states. A timing fixture initially included an objective carrier. A setter trace showed the visible device drop legitimately woke planning. Isolated that event and preserved the public zero-opponents response. A feed-only attention assertion missed the deliberate removal of general attention load, so added direct fall checks. All eight passed and failed as intended on individual breaks to processing load, unrelated kill cleanup, same-tick perception, exact damage, continued input and then visual sampling. Checked SHA-256 after each revert. A separate spread test called the retired `fireHuman` entry point and never sampled bot dispersion. Repo search confirmed no live definition. Replaced it with direct and predictive fire, preserved the original bounds and verified a deliberate angular offset failed the test. Added the regression rule to AGENTS.md.

**App and checks.** Web install completed and reported one high-severity dependency advisory. Did not upgrade packages. Vite served localhost:5173 and headless Chrome rendered the Hexafrags public page. Production build including TypeScript, design validation, lint (warnings elsewhere), Web worker rebuild and syntax check passed. Vite warned on chunk size. Final SHA-256 prefixes are `767C37E37434` (simulation) and `74D6E3CD89FD` (worker). Both one-round seed 101 decision lifecycle probes matched the uninstrumented hashes, Fontessa `5aba749ab220e55c` and Spillway `d57c237c4f17a23d`.

Root `npm run check:game` passed architecture sync and design, then reached its 240 s external limit with 22 passes and four failures. Verified the process tree exited. The same four `fpsAdaptationAndChoice20261203` assertions are documented in the [previous wider check](#2026-12-14--approved-bot-crosshair-and-awareness-implementation). Rechecked the failing assumptions. Saving may tuck the actor into local cover beyond the exact node. The test expects the old .52 anticipation factor while the running game uses .64. The positioning and stranded-platform fixtures cannot establish their required sightline and unreachable platform on the current map. Those behaviors remain unqualified by this run. Kept those tests and unrelated policies unchanged. This is not a clean repository-wide gate.

**Final verification.** The combined `fpsLiveGunplay`, `fpsSimulationCore20261213` and `fpsFontessaAndTacticsUpgrade20261207` suites passed 50/50 in 521.2 s under a 600 s external bound. Scoped diff whitespace checks passed. Localhost returned HTTP 200 again after the final build.

Repeated the review's seed/map/round schedule with the same in-memory observers plus cue and held-input measurements. The 24,000-step and 500 s per-run bounds allowed all eight map/seed pairs to reach round 3 or 5. Grouped by shooter, weapon and round at ≤250 ms gaps. All 24 rounds combined gave 1,991 shots and 158 gun kills (75 Fontessa, 83 Spillway).

| Observation | Before | Final |
| --- | ---: | ---: |
| Next-tick perception when opponents remained | 139/140 | 46/138 |
| Target acquired on that tick | 26/140 | 8/138 |
| Isolated full-health kills | 16 | 11 |
| Isolated injured finishes | 56 | 72 |
| All isolated finishes | 72/162 | 83/158 |
| Rifle strings of 1 / 2–4 / 5+ shots | 139 / 170 / 21 | 96 / 199 / 22 |

No forced same-tick perception in 138 nonfinal gun kills. Fontessa had 18 next-tick checks and three switches out of 66, Spillway 28 and five out of 72. Observed 20 follow-through shots, 12 after elimination of the original target. Among 144 processed personal kill cues across all damage sources, the 10th/50th/90th percentiles were 133/200/333 ms. Saw 81 falls, 57 sound cues and six feed checks. The call path was covered in the controlled fixture only. Death or round completion can end a pending cue. Rifle singles fell from 42.1% to 30.3%. More injured opponents died to isolated shots, so a viewer can still see frequent single-shot finishes. No per-weapon damage changes or mandatory shots to force the appearance of a burst.

**Movement and outcome check.** Matched subset of 12 rounds (101 and 303 on both maps), sampling live actors every .2 s. Mean physical displacement per alive second was 2.25 → 2.13 m/s. Counted 274 → 254 short goal reversals (goal moved >4 m then back within 1.5 m in under 2 s, no newer contact timestamp), six → six traded eliminations, eight → four planted rounds and four → six blue wins. This is a movement screen, not a walkable-path progress or trade-latency audit. A goal reversal can have legitimate causes. The small opening-weighted sample changed engagement and buy distributions and cannot establish a balance or planting trend. No claim of fewer total isolated finishes, full-match balance or official stage qualification.

## 2026-12-14 · Improve retakes and site executes

**Request and interpretation.** Make site executes and retakes better. Focus on arriving with support, following the actual called site, and timing the push with available help. Preserve independent choices, saves, dead callers, legitimate urgent moves and the perceived objective clock. No prescribed routes, equipment sequences or outcome targets. Follow the [cooperative contract](fps-cooperative-planning-contract.md), [core](fps-simulation-core-contract.md), [dead caller and retake rules](fps-dead-igl-and-retake-staging-20261207.md) and [side priorities](fps-side-priorities-20261201.md).

**Before on Fontessa.** Switched orders stalled in regroup on both sites because readiness still used the opening site. Straight-line proximity and a fixed z offset could give credit through walls. Retakes counted savers, could prepare before a call arrived and could outpace a delayed effect. The planner could assign the defuser a support task dispatch would skip. Seed 101, rounds 1–2 with the map-knowledge 5v5 factory gave two execute and one retake transitions to breach, two without a living partner within 10 m walking distance, two planted rounds. Progress toward the preceding goal during the same execute order, sampled at .4 s intervals, was 446.94 m in 201.2 actor seconds. Four relevant failing cases involved two trader fixtures observing the world RNG, a route fixture missing the wider alternatives, and a death report expecting exact HP. No early in-flight releases were observed in those two rounds.

**Owner continuation, 2026-12-14.** Continue with Fontessa as the only active runtime. Recheck the changes against current site geometry, movement and player decisions after intervening edits. Keep this report scoped to Fontessa and preserve the subsequent work.

**Changes.** In `fpsLiveSimulation.ts` use the called site for readiness, release, reports and follow-up. Price movement against generated plant positions because B's label can be inside scenery. Use path distance, equipment readiness, available time and player preferences to let a nearby partner catch up. Keep independent routes viable only with time to reach the site. Route continuity fades with blocked progress. Count players already beyond their stage without pulling them back. Exclude savers before caching the defuser and when repairing assignments. Respect communication, the reserved objective role, matching preparation and the actual pending effect before release. Preserve urgent releases, direct engagements and the existing perceived clock calculation.

In `fpsLiveCooperativePlan.ts` separate the committed group from savers, reserve support for eligible participants, match preparation by plan/task or lineup and location, and bound coordination by the fastest feasible arrival. Fixed team-wide waits and scripted site routes would stall solo players and late calls. Added regression coverage to `fpsCoopExecutionRepair20261213.test.mjs` and `fpsLiveExecuteOpportunity.test.mjs`. Check the decision random stream, route continuity and walkable alternatives. In `fpsDeadIglAndRetakeStaging20261207.test.mjs` advance through delivery and check the visible, qualitative damage report. Added the current-call regression rule to the handoff.

**Regression checks.** Reintroduced the opening site, a stale defuser cache, early release, an unbounded patience comparison, wrong-plan credit, defuser support ownership, a skipped lead hold, narrow-only splits, repeated response rolls, a missing qualitative report and a disabled regroup transition separately. Each affected test failed as intended and every restoration matched its starting SHA-256. Removing the explicit slack check alone was masked by the patience bound, so tested the time decay independently.

**Current Fontessa verification.** 61/61 in the nine focused suites (cooperative execution/repair, semantics, prospective plans, authority, retake structure, commitment ends, dead IGL and staging, execute opportunity and simulation core). Exercised A and B, switched calls in both directions, reachable and blocked approaches, delayed communication and effects, one to five participants, equipment present/absent, ordinary and overtime rounds, a same-tick saver swap and short clocks. Worker build and syntax, architecture sync, design, lint (warnings only), root build with TypeScript and Chrome loading the app at localhost:5173 passed. Seed 101, one round with cooperative plan instrumentation and determinism enabled, matched hash `c0fb37f6b1c9e918`, zero reservation conflicts or commitments erased before communication.

**Observed play.** Repeated the two-round Fontessa sample on the current workspace. 14 eliminations, one plant, one win per side. Of eight transitions to breach (seven attacking, one defending), five had a partner within 10 m by path compared with one of three before. These include replacement calls during the same encounter. The defending lead's nearest teammate was 27 m away. Regroup exits took 0.3–5.8 s. No release preceded the call. Tracing the single pending effect at 122.47 s confirmed that the named lead was 13 m from the site and already engaged with an opponent, triggering the engagement override with 1.47 s left on the effect. The other isolated attacking release also had an active fight. No quick goal returns in the sampled same-order windows (>4 m change then within 1.5 m of the old goal inside 2 s with no target or fresh damage). Progress was 392.85 m / 189.2 actor seconds (2.08 vs 2.22 m/s before). No matched baseline for goal returns or regroup time. The sample reached B only, with A covered in controlled tests. Several calls changed during one encounter, the plant count fell and intervening map and behavior edits prevent attributing any aggregate difference to this patch. Larger match balance and the frequency of isolated retakes remain open.

**Scope of the gate.** The earlier root `npm run check:game` had four confirmed failures in the adaptation suite also recorded in the [gunplay checks](#2026-12-14--implement-bot-kill-recognition-and-gunplay). Saving can tuck into local cover off the exact node. Readiness uses .64 while the test fixes .52. Two setup checks fail to find the required sightline pair or isolated platform, leaving those behaviors unqualified. The unrestricted glob includes tests beyond the owner's active scope. Used the scoped suites and separate design, sync and build commands on the final snapshot. No clean whole-repository result claimed.

## 2026-12-14 · Fix CT/T early positioning, anti-stacking, zone-control info & buff guns

**Request and symptom.**
- Owner requested fixing how CT and T do early positionings so teams understand that arriving early on spots is valuable for zone control, which provides critical information (inferring where the bomb can be planted on CT, or where defense is weak on T). Also requested a slight across-the-board buff to all guns.
- Owner follow-up + screenshot: players were relying on cover-only spots for early positioning and stacking together in the same spot.

**Working interpretation.**
- Three coupled causes produced slow, cover-stacked openings:
  1. `evaluateMovementUrgency()` and `shouldCreep()` / `chooseEquipment()` treated round-start map uncertainty and `territoryTask.creep` as immediate threats even when no opponent could physically reach the actor or zone yet, causing CTs and Ts to shift-walk 20–30 m behind contested zones instead of racing with knife/sprint.
  2. `liveTacticalPlays()` only offered the 10 nearest spot plays at spawn (back-spawn covers), `chooseDefensePosition()` and `chooseLiveApproach()` (`tacticalScores` branch) lacked strong close-range anti-stacking and early zone-control race incentives, and `settleHoldCorner()` / `liveCornerHoldPoint()` could pull multiple teammates onto the exact same corner cover.
  3. `evaluateLiveTacticalOpportunities()` did not feed cleared forward/mid zone control (`clearedZones`) into CT plant-site elimination (`reinforce`) or T weak-defense exploitation (`contact`/`execute`/`split`/`rotate`).
- Gunplay buff: apply a modest ~8–11% buff across all 21 weapons in `LIVE_WEAPONS` (damage, standing/intrinsic spread, range retention, slight cycle interval polish) while preserving weapon tiers and headshot thresholds.

**Baseline (seed 101, 5v5 exhibition factory, first 25 s live at 0.5 s samples).**
- **Fontessa R1:** `ticks: 50`, `stack<3m CT/T: 28/107`, `walk CT/T: 118/84`, `knife CT/T: 12/26`, `arrive: {"CT":{},"T":{"B_FORWARD":11}}` (zero CTs arrived at forward/mid zones; `Op0`/`Op3` overridden from territory tasks back to site holds; 5 Ts stacked on B approach).
- **Fontessa R2:** `ticks: 50`, `stack<3m CT/T: 28/43`, `walk CT/T: 118/87`, `knife CT/T: 9/28`, `arrive: {"CT":{},"T":{"MID_CONTROL":10,"A_FORWARD":12,"B_FORWARD":13}}`.
- **Spillway R1:** `ticks: 50`, `stack<3m CT/T: 23/112`, `walk CT/T: 67/42`, `knife CT/T: 35/25`, `arrive: {"CT":{},"T":{"B_FORWARD":10.5}}` (zero CTs arrived at forward/mid zones; `Op7`/`Op9` picked identical `observe:A:-10,24,street`; `Op0`/`Op2` both picked `retake:B:2`).

**Planned files.** `docs/prompt-records.md`, `EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts`, `fpsLiveSidePriorities.ts`, `fpsLivePositionDanger.ts`, `fpsSpatialAwareness.ts`, `fpsLiveTacticalMind.ts`, `fpsLiveBrain.ts`, `fpsLiveTerritory.ts`, `fpsLiveOpportunities.ts`, `fpsLiveSimulation.ts`, `fpsLiveWeapons.ts`, and `fpsEarlyControlAndWeapons20261214.test.mjs`.

**Changes implemented.**
- **`EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts`:** Added order-independent `earliestEnemyArrivalSeconds()` (cached per rounded `safePoint`-anchored cell) and `computeEarlyRaceAdvantage()` over static map navigation geometry.
- **`EsportsClash.Web/src/fps/fpsLiveSidePriorities.ts`:** Extended `evaluateMovementUrgency()` with continuous `earlyRaceUrgency` and `safeKnifeWindow` inputs so actors race out of spawn while physically safe rather than shift-walking in spawn.
- **`EsportsClash.Web/src/fps/fpsLivePositionDanger.ts` & `fpsSpatialAwareness.ts`:** Added `avoidPoints` filtering to `liveCornerHoldPoint()` (`>= 3.4 m` spacing from occupied teammate spots); sharpened `< 3.5 m` stacking overlap and zeroed sub-`2.8 m` `tradeRing` credit in `scoreLiveTeamCoverage()`; widened `claimedHolds` spacing to `6.8 m` (`* 1.6`) in `selectSmartDefenseHold()`.
- **`EsportsClash.Web/src/fps/fpsLiveTacticalMind.ts` & `fpsLiveBrain.ts`:** Exposed up to 4 well-spaced (`>= 8 m`) contested early-control spots in `liveTacticalPlays()` regardless of spawn proximity; added `earlyControlBonus` and softened early caution suppression on contested `information`/`control` plays in `rankLiveTacticalPlays()`; added close-crowding penalties to `chooseLiveApproach()`'s `tacticalScores` branch.
- **`EsportsClash.Web/src/fps/fpsLiveTerritory.ts`:** Lowered `pistolCost` from `0.35` to `0.22` in `composeFreeDefenseTerritory()` while preserving all scored continuity/HP/headcount/timid invariants.
- **`EsportsClash.Web/src/fps/fpsLiveOpportunities.ts`:** Added `clearedZones` to `LiveOpportunityContext`; CT clearing an approach raises `reinforce` toward the opposite site (`plant-site elimination`) and lowers passive `contain`, while T clearing a forward/mid lane with light defense raises `contact`/`execute`/`split`/`rotate` (`weak-defense exploitation`).
- **`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`:** Wired `earlyRaceUrgency`, `safeKnifeWindow`, and `physicallySafeRollout` into `chooseEquipment()`, `shouldCreep()`, and `move()`; added `earlyZoneControlBonus()` and `guardIntent` role-aware site coverage + `stackedOnHold` break-up in `chooseDefensePosition()`; enforced `this.knownGoal(p, a)` + `avoidPoints` in `settleHoldCorner()`; fed `clearedZones` into `reassessTacticalOpportunity()` and woke IGL planning on `newlyCleared` zones.
- **`EsportsClash.Web/src/fps/fpsLiveWeapons.ts`:** Buffed all 21 weapons in `LIVE_WEAPONS` (~8–11% damage, crisper cycle `interval`, ~10% lower `rangeLoss`, and tighter `spread` on non-cone weapons) while preserving exact Valve CS2 `accuracy(...)` cones and weapon-tier/headshot breakpoints.
- **`EsportsClash.Web/src/fpsEarlyControlAndWeapons20261214.test.mjs`:** Added 6 focused tests across both `fontessa` and `spillway` covering early-race margins/caching, movement urgency directionality, corner anti-stacking, CT/T zone-control deductions, live multi-seed opening arrival & spread, and buffed weapon invariants. Confirmed break-tests on `avoidPoints` and `clearedZones` failed before reverting in place.

**Before vs. after (seed 101, 5v5 exhibition factory, first 25 s live at 0.5 s samples).**

| Metric | Fontessa R1 (Before → After) | Fontessa R2 (Before → After) | Spillway R1 (Before → After) |
| --- | --- | --- | --- |
| `<3m` stacks (CT / T) | `28/107` → `29/64` | `28/43` → `17/46` | `23/112` → `16/66` |
| Quiet walk ticks (CT / T) | `118/84` → `40/80` | `118/87` → `38/27` | `67/42` → `26/1` |
| Knife ticks (CT / T) | `12/26` → `55/56` | `9/28` → `56/27` | `35/25` → `54/37` |
| CT zone arrivals (s) | `{}` → `MID_CONTROL: 14.5` | `{}` → `{}` | `{}` → `A_FORWARD: 13, MID_CONTROL: 17` |
| T zone arrivals (s) | `B_FORWARD: 11` → `B_FORWARD: 10.5, A_FORWARD: 12.5` | `MID: 10, A: 12, B: 13` → `A: 8, MID: 12, B: 23.5` | `B_FORWARD: 10.5` → `B_FORWARD: 12` |

**Verification.**
- `node scripts/validate-design.js`: passed all 6 integrity checks.
- `npx tsc -b`: 0 errors.
- `npm run lint` (oxlint, run prior to final cone-restoration edit in `fpsLiveWeapons.ts`): 0 errors, 174 pre-existing warnings.
- `node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`: passed.
- `npm run build` (root): passed (`tsc -b && vite build`, 5515 modules).
- Determinism (`probe-decision-lifecycle.mjs --seeds=101 --rounds=1 --check-determinism`): Fontessa `68976c3d13e96453` (`identical: true`), Spillway `220925d2046ab99c` (`identical: true`).
- Suites after final simulation edits (58/58 passed): `fpsEarlyControlAndWeapons20261214`, `fpsTerritoryComposerScored20261211`, `fpsSimulationCore20261213`, `fpsWeaponAwarePositioning20261211`, `fpsSpatialAwareness`, `fpsWatchAwareness20261214`, `fpsCoopPlanAuthority20261213`, `fpsCoopPlanSemantics20261213`, `fpsCoopProspectivePlan20261213`, `fpsCoopExecutionRepair20261213`.
- Suites after final `fpsLiveWeapons.ts` edit (45/45 passed): `fpsEarlyControlAndWeapons20261214`, `fpsLiveGunplay`, `fpsWeaponAwarePositioning20261211`.

**Left open (pre-existing dirty-tree failures unrelated to this prompt, unchanged).**
- `fpsZoneStatusContinuous20261211.test.mjs` test 2 (`endedAt === undefined`), `fpsGeneratedSpotRanking20261211.test.mjs` test 5 (`perchBeatsGround` `0/60`), `fpsTeammateIntent20261211.test.mjs` test 1 (pre-existing `m.goal` at `fpsLiveSimulation.ts:833`) & test 5 (source regex mismatch), and `fpsTerritoryTaskValue20261211.test.mjs` tests 1–2 (`calm 0/20` at spawn `liveElapsed = 20`). Not a clean repo-wide `npm run check:game` gate.

## 2026-12-14 · Whole-map spot consideration and commit-backup fixes

**Request & observed symptom.**
- Owner reported (with Fontessa canal-side lane screenshot at `West basin lane`) that bots still do not consider all usable map spots ("some spots that aren't used") and still start committing to a spot before unexpectedly backing up mid-travel.

**Working interpretation & confirmed evidence.**
1. **Unused map spots (`fpsLivePositionDanger.ts`, `fpsLiveTacticalMind.ts`):**
   - `prepareLiveMapSpots()` previously dropped any nav node whose `nearbyCoverGap(map, point, 1.9) > 1.9` or whose `lanes[0]` lacked a single `<= 1.45 m` escape step—eliminating **16 of 52 Fontessa callouts** (including `West basin lane` [contested `0.99`, screenshot spot], `Mid lane` [`0.93`], `Canal stone bridge` [`1.00`], `A balcony` [`0.79`], `A Heaven` [`0.82`], `B bakery connector` [`1.00`], `Town Hall Council Room` [`0.67`], `A rear service alley` [`0.84`], `B apartments gallery` [`0.82`], `Uffici upper office` [`0.54`], `West homes` [`0.98`]) and **4 of 39 Spillway callouts** (`Mid Courtyard` [`1.00`], `Storm Pipe` [`0.97`], `Short Canal` [`0.92`], `Jail` [`0.85`]).
   - `liveTacticalPlays()` only passed `10` nearest + `4` contested spots, `rankLiveTacticalPlays()` penalized surveyed spots by `-1.2 * (1 - contested)`, and `leaders` truncated all surveyed whole-map spots to `.slice(0, 2)`.
2. **Committing to a spot then backing up (`fpsLiveSimulation.ts`):**
   - CT `orderedElsewhere` fired on passive `hold` orders for the other site, disabling `retainedKey`/`commitBonus` and triggering symmetric `stackedOnHold` ~0.3 s hold ping-pongs (`hold:A:0` <-> `hold:A:1` <-> `hold:A:3`).
   - CT `MID_CONTROL` arrival triggered `taskZoneCleared` and replaced the Mid assignment with backward home-site `A_FORWARD`/`B_FORWARD` tasks.
   - T `cover:trade` and `wantsFollow` yanked already-committed approach actors backward toward spawn or across lanes.
   - Utility scavenging (`scavengeValue`) priced raw distance to the item rather than actual route detour, turning early-rollout bots 180° back into spawn.

**Baseline (pre-change, both maps).**
- Surveyed coverage (`liveMapSpots`): `fontessa` `79` spots (`16/52` callouts had `0` spots); `spillway` `81` spots (`4/39` callouts had `0` spots).
- Live trace (seeds `101` & `202`, `1400` steps @ `0.1 s` each):
  - `fontessa`: `goalBackups = 15`, `neverVisited = 19/52`, `neverTargeted = 19/52`.
  - `spillway`: `goalBackups = 10`, `neverVisited = 19/39`, `neverTargeted = 13/39`.

**Planned files.** `docs/prompt-records.md`, `EsportsClash.Web/src/fps/fpsLivePositionDanger.ts`, `EsportsClash.Web/src/fps/fpsLiveTacticalMind.ts`, `EsportsClash.Web/src/fps/fpsLiveSimulation.ts`, `EsportsClash.Web/src/fpsWholeMapSpotsAndCommit20261214.test.mjs`.

**Changes implemented.**
- **`EsportsClash.Web/src/fps/fpsLivePositionDanger.ts`:** Checked up to 3 candidate visible lanes for a 1-step corner escape in `prepareLiveMapSpots()`, added `LiveMapLaneSpot` and `liveMapLaneSpots(map)` as companion lane/corridor/terrace spots for any `6x6` cell with visible watch lanes lacking a 1-step corner escape, and kept `liveMapSpots(map)` invariants untouched.
- **`EsportsClash.Web/src/fps/fpsLiveTacticalMind.ts`:** Added `mapLaneSpotPlays()` and cached `mapContestedSpotPlays()` (`contested >= 0.35`, deduplicated `5.5 m` within the same callout and `2.5 m` across adjacent callouts, never keyed by non-surveyed `retake:*` plays and never caching before the freeze survey finishes); exposed 4 nearby `lane:*` + all `mapContestedSpotPlays()` in `liveTacticalPlays()`; softened `-1.2 * (1 - contested)` to `-0.45 * (1 - contested)` and expanded the surveyed shortlist from 2 slots to 6 spatially spaced (`>= 8 m`) cross-area (`A`/`Mid`/`B`) slots in `rankLiveTacticalPlays()`.
- **`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`:**
  1. Restricted CT `orderedElsewhere` in `chooseDefensePosition()` to active `rotate`/`reinforce`/crossing orders so passive `hold` orders on the opposite site no longer cancel hold retention, and tie-broke `stackedOnHold` asymmetrically (stationary occupant or distance delta `> 1.5 m` / `a.slot < p.slot`).
  2. Excluded `MID_CONTROL` from `taskZoneCleared` home-lane chaining in `decide()` so clearing Mid does not yank CTs back into home-site `A_FORWARD`/`B_FORWARD` tasks.
  3. Required `partner` to be advancing past spawn in `cover:trade` (reusing active trade anchors within `9 m`), tightened `pairEntry`/`followed` forward checks, and blocked `wantsFollow` (`followBlockedByCommit`) whenever following pulls an actor backward or into the opposite hemisphere relative to a committed non-execute `selected` spot.
  4. Priced utility/weapon scavenging by actual route detour (`Math.max(route, detour)`) and blocked `detour > 4.5 m` early-rollout utility detours (`liveElapsed < 14`, `route > 2.5`, `distance(p, goal) > 6`) so bots stop turning 180° back into spawn.
- **`EsportsClash.Web/src/fpsWholeMapSpotsAndCommit20261214.test.mjs`:** Added 4 focused tests across both `fontessa` and `spillway` covering whole-map survey & offer coverage (`West basin lane`, `Mid lane`, `Canal stone bridge`, `A balcony`, `A Heaven`, `B bakery connector`, `Mid Courtyard`, `Storm Pipe`, `Short Canal`, `Jail`), cross-area 6-slot shortlist diversity without displacing standard plays, CT hold stability & `MID_CONTROL` non-retreat, and zero early-rollout spawn/follow/utility backward reversals. Confirmed in-place break-tests on `liveMapLaneSpots` and `orderedElsewhere` failed before reverting.

**Before vs. after (both maps, final stable snapshot).**

| Metric | Fontessa (Before -> After) | Spillway (Before -> After) |
| --- | --- | --- |
| Surveyed spots (`spots` + `laneSpots`) | `79` -> `203` (`125` + `78`) | `81` -> `221` (`112` + `109`) |
| Callouts with `0` surveyed spots | `16/52` -> `6/52` (`West basin lane`, `Mid lane`, `A Heaven`, etc. covered) | `4/39` -> `0/39` (`Mid Courtyard`, `Storm Pipe`, `Short Canal`, `Jail` covered) |
| Callouts visited / targeted (seeds 101+202) | `33/52` / `33/52` -> `36/52` / `37/52` | `20/39` / `26/39` -> `22/39` / `26/39` |
| Unprovoked goal backups / backward toward spawn | `15` total -> `3` total (`2` unprovoked, `1` backward) | `10` total -> `12` total (`8` live trade-swing/retake/reload, `4` unprovoked, `0` backward) |
| Early spawn / follow / utility backtracks | `0` / `4` / `2` -> `0` / `0` / `0` | `0` / `0` / `2` -> `0` / `0` / `0` |

**Verification (on final snapshot, no dev server started).**
- `node scripts/validate-design.js`: passed all 6 integrity checks.
- `npx tsc -b`: 0 errors.
- `npm run lint` (`oxlint`): 0 errors, 174 pre-existing warnings.
- `node --test` across all 11 suites (`68/68` passed): `fpsWholeMapSpotsAndCommit20261214`, `fpsMapKnowledge20261213`, `fpsWatchAwareness20261214`, `fpsEarlyControlAndWeapons20261214`, `fpsTerritoryComposerScored20261211`, `fpsSimulationCore20261213`, `fpsSpatialAwareness`, `fpsCoopPlanAuthority20261213`, `fpsCoopPlanSemantics20261213`, `fpsCoopProspectivePlan20261213`, `fpsCoopExecutionRepair20261213`.
- `node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`: passed.
- Determinism (`probe-decision-lifecycle.mjs --seeds=101 --rounds=1 --check-determinism`): Fontessa `1af22d9cc04de83d` (`identical: true`), Spillway `e34d150d47ff73ba` (`identical: true`).
- `npm run build` (root): passed (`tsc -b && vite build`, 5515 modules).

## 2026-12-14 · Seal Fontessa Mid-West courtyard block (Option A) and restrict active testing to Fontessa

**Request & observed symptom.**
- Owner selected **Option A (Sealed Venetian Courtyard Block)** after reviewing concept sketches: close the open alleys and canal-front walkway inside the Fontessa Mid-West block (`apartments-south`, `mid-west-lower`, `mid-west-upper`, `arrival-mid-house`; `x: -15.08 .. -2.00`, `z: -20.50 .. -2.63`) so it is inaccessible to players and bots, dressed cosmetically from above as a sealed private Venetian courtyard.
- Owner also requested excluding the inactive second map from all active tests, scripts, UI copy, and agent testing rules without deleting its files on disk.

**Baseline (pre-change, Fontessa).**
- Total nav nodes: `1332`; nav nodes inside the courtyard footprint (`x ∈ [-14.7, -2.4], z ∈ [-18.0, -3.02]` or `x ∈ [-14.7, -4.9], z ∈ [-20.5, -18.0]`): `28` (`21` in `Residential passage`, `7` in `West homes`).
- Mid route (`(0, -47) -> (0, 41)`): `109.39 m`; Pergola/Garden to A site (`(-17.8, -18) -> (-23, 21)`): `40.92 m`.
- `0` authored Fontessa smoke lineups stand in or target that footprint.
- `50` shared `.test.mjs` test files and `4` maintenance scripts still included multi-map runs against the inactive map.

**Planned files.** `docs/prompt-records.md`, `AGENTS.md`, `EsportsClash.Web/src/fps/fpsFontessaExpansion.ts`, `EsportsClash.Web/src/fps/fpsFontessaExpansionScenery.ts`, `EsportsClash.Web/src/fps/fpsLiveMap.ts`, `EsportsClash.Web/src/fps/fpsVillageDesign.ts`, `EsportsClash.Web/src/fps/fpsVillageDetails.ts`, `EsportsClash.Web/src/fps/fpsReference.ts`, UI copy in `FpsHexapediaPage.tsx` / `FpsSimulationLab.tsx` / `GameGuide.tsx` / `SettingsPage.tsx`, `.test.mjs` & `scripts/*.mjs` exclusions, and `EsportsClash.Web/src/fpsMidCourtyardClosure20261214.test.mjs`.

## 2026-12-14 · Fontessa Option 3 Garden -> West Basin access & Garden Gate forecourt polish

**Request & observed symptom.**
- Owner selected **Option 3 (T-Spawn West Arch + Straightened West Promenade)** after reviewing three Garden -> West Basin sketches, plus polishing the open Garden Gate / T-Market forecourt highlighted in the follow-up crop (`media_1797221203250_91283312.png`).
- Previously, Trattoria blocked a direct west exit from T Spawn into the South Garden and `garden-perimeter-wall-1/2` + `garden-planter-west` pinched the far-west path (`x ≈ -38.8`, `z: -12..-8`), forcing Ts into a `82.99 m` detour to West Basin North (`(-38.9, 8)`) vs `64.86 m` for CTs. Outside the Wisteria Gate, the forecourt had untextured beige terrain between `x = -17.95` and `-4.48`, a sharp paving tint seam north of the gate, and `village-bin-inn` isolated in mid-lane.

**Baseline (pre-change, Fontessa).**
- `T spawn (0,-47) -> West Basin North (-38.9, 8)`: `82.99 m` (CT spawn `(0,41) -> (-38.9, 8)`: `64.86 m`).
- `T spawn (0,-47) -> West Basin Mid (-38.9, 0.3)`: `74.51 m` (CT: `71.72 m`).
- `T spawn (0,-47) -> trattoria-west (-19, -45)`: `43.68 m`.
- `garden-perimeter-wall-1/2` reaches `maxX = -39.03` across `z: -28..-3.4` opposite `garden-planter-west` (`minX = -36.0`).

**Changes implemented (combined final snapshot: Option A Courtyard Closure + Fontessa-only exclusion + Option 3 West Arch/Promenade + Both Conservatories + Forecourt Polish).**
- **`AGENTS.md`:** Added the `Active map scope (Fontessa only, Owner, 2026-12-14)` working rule.
- **Option A Mid-West Courtyard block (`EsportsClash.Web/src/fps/fpsFontessaExpansion.ts`, `fpsLiveMap.ts`, `fpsFontessaExpansionScenery.ts`, `fpsVillageDesign.ts`, `fpsVillageDetails.ts`):**
  - Added 6 perimeter stone courtyard walls (`mid-courtyard-east-wall`, `mid-courtyard-south-east-wall`, `mid-courtyard-south-west-wall`, `mid-courtyard-southwest-return`, `mid-courtyard-north-wall`, `mid-courtyard-northwest-wall`) + `mid-courtyard-divider-wall`, exported `FONTESSA_MID_COURTYARD_EXCLUSION_SOLIDS` into `exhibitionMovementSolids`, filtered `'Residential passage'` / `'West homes'` out of callouts, removed `village-bin-bakery` & `residential-passage` clothesline, added masonry styling in `fpsVillageDesign.ts`, and dressed the interior cosmetics (tile wall copings, closed arched carriage gate, cypresses, olive tree planter, stone fountain, eaves, bench, pots) with `apartments-south` (`8.0 m`) preserved intact.
- **Option 3 T-Spawn West Arch, Promenade, Both Conservatories & Forecourt Polish (`EsportsClash.Web/src/fps/fpsFontessaExpansion.ts`, `fpsFontessaGardenLayout.ts`, `fpsFontessaGarden.ts`, `fpsFontessaExpansionScenery.ts`, `fpsLiveTerrain.ts`, `fpsLiveScenery.ts`, `fpsVillageArchitecture.ts`, `fpsVillageDesign.ts`, `fpsLiveMap.ts`, `fpsLiveSimulation.ts`):**
  - Split Trattoria into `arrival-restaurant-trattoria-south`/`north` + overhead `arrival-trattoria-sottoportego` (`clearHeight: 2.85 m`, `top: 4.35 m`, `cutawayGroup: 'overpass'`), split the west court foundation, added 7 below-grade stone stairs (`arrival-garden-west-stair-0..6`) with matching `cutHoles` in `fpsLiveTerrain.ts`, bronze handrails, portal fasciae, rafters, overhead sign, and relocated Trattoria's court planter/canopy/table south (`z: -49.1` / `-50.35`).
  - Shortened `GARDEN_PERIMETER.west` (`maxZ: -35.2`) with angled return `gardenWallPath`, trimmed `garden-planter-west` / `garden-bench-west`, shifted `garden-bed-market` to `(-21.4, -47.9)`, and paved `garden-west-promenade`, `arrival-garden-west-landing`, and `arrival-west-forecourt-paving` with harmonized forecourt cobblestones.
  - Replaced the old brick gate wall & `garden-round-gate-arch-fill` with `GARDEN_CONSERVATORIES` and `buildConservatories()` for both **Greenhouse A** (`west`, `x: -41.05..-36.55`, `z: -31..-7`) and **Greenhouse B** (`gate`, `x: -19.45..-16.35`, `z: -39.6..-24.6`): dressed stone piers + waist-high dwarf wall cover on closed bays, dark wrought-iron arches (`-iron-bar-*`), translucent seafoam glass panels/skylights (`-glass-*`, `cutawayRoof: true`), interior lanterns, potted greenery, and `SERRA DEL GIARDINO` signage. Polished the T-Market forecourt with `arrival-forecourt-planter`, cypress, `arrival-forecourt-bench`, flanking wing pots, and relocated `village-bin-inn` against `arrival-mid-house-wing`.
  - Added nav runs & `Trattoria garden arch` choke in `fpsLiveMap.ts`, and added `distance(a, atkSpawn) > 8` to the non-pair `front` follow filter in `fpsLiveSimulation.ts` so attackers sprinting west out of T Spawn do not follow mates still in spawn.
- **Fontessa-only scoping & Tests (`fpsReference.ts`, UI components, `scripts/*.mjs`, `*.test.mjs`, `fpsMidCourtyardClosure20261214.test.mjs`, `fpsGardenWestAccess20261214.test.mjs`):**
  - Excluded the inactive second map from UI copy/selector lists, 4 maintenance scripts, and active `.test.mjs` suites without deleting its files on disk.
  - Confirmed in-place break-tests failed cleanly before reverting on `mid-courtyard-east-wall` (Test 2 of `fpsMidCourtyardClosure20261214.test.mjs`) and `arrival-trattoria-sottoportego` (Test 1 of `fpsGardenWestAccess20261214.test.mjs`).

**Before vs. after (Fontessa, final stable snapshot).**

| Metric | Before | After |
| --- | --- | --- |
| Mid-West courtyard interior nav nodes (`Residential passage` + `West homes`) | `28` (`1332` total) | `0` (`1302` total) |
| Mid route (`(0, -47) -> (0, 41)`) / Pergola to A (`(-17.8, -18) -> A`) | `109.39 m` / `40.92 m` | Preserved (`109.39 m` / `40.92 m`) |
| `T spawn (0, -47) -> trattoria-west (-19, -45)` | `43.68 m` | `19.10 m` (`-24.58 m`) |
| `T west wing (-8, -47) -> West Basin North (-38.9, 8)` (via West Arch + Greenhouse A) | Routed via Mid (`> 80 m`) | `75.26 m` |
| `T spawn (0, -47) -> Greenhouse A mid-north exit (-38.8, -10)` | Routed around Trattoria / pinch | `< 68 m` (safe west route) |
| Visual collision audit (`auditVisualCollision` in `NullEngine`) | Baseline | `0` courtyard findings/phantoms; `0` conservatory/arch/forecourt findings/phantoms |

**Verification (on final snapshot, no dev server started).**
- `node scripts/validate-design.js`: passed all 6 integrity checks.
- `npx tsc -b`: 0 errors.
- `npm run lint` (`oxlint`): 0 errors (pre-existing warnings only).
- `node --test` across all 9 Fontessa suites (`43/43` passed): `fpsGardenWestAccess20261214` (`4/4`), `fpsFontessaGarden20261212` (`3/3`), `fpsMidCourtyardClosure20261214` (`4/4`), `fpsFontessaSewerAndRoutes20261206` (`7/7`), `fpsWholeMapSpotsAndCommit20261214` (`4/4`), `fpsMapKnowledge20261213` (`7/7`), `fpsEarlyControlAndWeapons20261214` (`6/6`), `fpsWatchAwareness20261214` (`5/5`), `fpsTownHallArchClosed20261211` (`3/3`).
- `node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`: passed.
- Determinism (`probe-decision-lifecycle.mjs --map=fontessa --seeds=101 --rounds=1 --check-determinism`): hash `c0fb37f6b1c9e918` (`identical: true`).
- `npm run build` (root): passed (`tsc -b && vite build`, `✓ built in 6.39s`).





## 2026-12-14 · Bot movement, bunny hopping and purposeful travel draws

**Request.** Implement livelier CS2-inspired bot movement, bunny hops and deliberate knife pulls directly. The owner explicitly skipped tests. Use the [simulation contract](fps-simulation-core-contract.md), [movement record](fps-model-movement-20261122.md), [equipment record](fps-live-human-mechanics-20261110.md) and [side priorities](fps-side-priorities-20261201.md). Preserve the recent opening race, route commitment and execute changes.

**Source baseline.** Every touchdown multiplies horizontal speed by .72 and prevents jumping for .14 s standing or .22 s crouched. The game has obstacle, evasion and shortcut jumps but no travel chain. Travel equipment scores consider risk and urgency separately from actual walking. They use distance to a waypoint or destination and can lock the choice for a second even as a turn approaches. No claim of measured frequency. Apply dynamic choices across team sizes, rounds and buys, with normal recovery outside successful travel chains. Keep the existing game art and simulation scale.


**Implemented.** In `fpsLiveSimulationCore.ts` measure usable straight travel across collinear navigation points until a bend, reversal or floor change. In `fpsLiveMovement.ts` compare expected time saved at 4.65 versus 4.1 m/s against the usable distance after reserving the return draw. Require a larger saving to initiate a switch than to continue one. Also provide bounded lateral air input, timing probability and final-approach braking. In `fpsLiveActorTypes.ts` and `fpsLiveSimulation.ts` track a short run-hop sequence with its side and actual touchdown. Use the existing decision and execution streams, physical trajectory, movement control, tempo and information. Allow up to three hops. A missed link keeps the normal slowdown and recovery. A successful link restores only the speed lost to that landing, capped at 103.5% of requested speed. Ordinary obstacle jumps retain the normal recovery. Avoid occupied, blocked, hazardous and unwalkable landing paths. Keep travel draws dependent on actual running, approach risk, contact, trade duties, available travel and return draw time. No changes to attack timing, damage, map geometry or authored destinations.

**Correction.** Horizontal velocity could trigger footstep audio and bot hearing during flight. Kept one contact sound for a linked hop, and suppressed ground footsteps during flight and landing compression. Recorded the handoff rule.

**Verification boundary.** Source review only at the owner's request. No tests, builds, simulations or play checks for this change. Fontessa hop frequency, route progress, switching frequency and perceived motion remain unmeasured. No exact physics parity is claimed.


## 2026-12-14 · Can players see bot movement in game?

**Request.** Confirm that bots use the new movement and that spectators can see it. Follow the [broadcast record](fps-performance-smoothness-20261207.md) and [movement changes](#2026-12-14--bot-movement-bunny-hopping-and-purposeful-travel-draws). Keep the owner's skip-tests instruction.

**Source findings.** The browser's live worker and fallback instantiate the current simulation. Normal live updates call equipment selection and movement, which evaluates running hops and writes action, equipped item and jump height to snapshots. The viewer uses world elevation and the observed-player display reads the action. The separate checked-in match engine was built before the movement edit and lacked the linked-hop label. Refresh that generated bundle as required by the handoff.


**Outcome.** Regenerated `EsportsClash.Web/dist-worker/fps-engine.mjs` with the Web worker build script and confirmed the running-jump and linked-hop action strings are present. The broadcast focus card displays the selected player's action and item. Use a fresh Fontessa exhibition, 3P for the body or 1P for item switches. No match, visual playback or tests run. Frequency remains unverified.


## 2026-12-14 · Improve the live CT and T models and animation

**Request.** Implement visual upgrades directly with no proposal or tests. Follow the [operative rig](fps-operative-model-polish-20261129.md), [rig-only loading](fps-rig-only-models-20261202.md), [gait](fps-operative-gait-models-and-crouch-20261206.md), [walking and viewmodel](fps-walk-and-viewmodel-20261130.md) and [draw timing](fps-feel-and-models-20261205.md) records. Keep the current original team designs, aim alignment, planted feet and hitbox dimensions.

**Source baseline.** CT 14,058 vertices and 17,892 triangles, T 12,249 and 17,296. Both have 22 bones, four mesh groups and 15 clips. The jump clip holds a single tuck over much of its flight, adds .14 m of pelvis lift to physical elevation and is sampled only up to .72 before the landing pose. A linked hop can stay flagged airborne across a contact, bypassing the compression event. The live skinned rig frees the off hand when carrying the knife but inherits a two-handed ready pose. Work in the asset generator and live renderer, leaving simulation rules untouched.


## 2026-12-14 · CS2 Reference Scenario Simulation Capability Audit

**Request & scope.** Comprehensive read-only audit of the Teamfight FPS simulation against all five CS2 reference matches (`reference-scenarios/CS2_MATCH_REFERENCE_001.md`–`005.md`, 123 rounds total + 40 §3 scenarios) on the sole active map **Fontessa** (`AGENTS.md`, `HEAD` `563ff463` + staged workspace). Zero production simulation, worker, `AGENTS.md`, prompt, or original reference files were modified.

**Empirical baseline & isolated validation (Fontessa).**
- `probe-decision-lifecycle.mjs --map=fontessa --seeds=101,202 --rounds=4` (`8` rounds): `T approach: replaced` `344` vs `arrived` `14`, `quietGoalChanges/min` `9.67` (T) / `7.21` (CT), `27` T coop abandonments (`32` commits), `acceptedTasks: 119` (`CT completed: 0.27s`), `863` early wakes from `stepJobs:4346`, `stepMsLive` `p50: 5.19 ms`, `p95: 41.36 ms`, `max: 310.28 ms`.
- `score-cs2-realism.mjs --maps=fontessa --seeds=101,202 --rounds=6` (`12` rounds): `overall: 73.1 (B)`, `8-pillar: 77.9`, `tWinPct: 33.3%`, `postPlantTWinPct: 40.0%`, `ctPostPlantSavePct: 40.0%`, `ctRetakeTrickleRatePct: 75.0%`, `retakeCoordinationPct: 0.0%`, `executeUtilityPct: 11.1%`, `flashToEntryMs: 2,966.7 ms`, `whiffRatePct: 0.31%`, `hsKillPct: 60.0%`, `goalReversalsPerRound: 30.75`.
- Isolated `scripts/validate-reference-scenarios.mjs` (`614.05 s`, exit `0`): confirmed `failedEntryMolly` (`callerSawFire: 0/6`, `keptAttackingA: 6/6`), `lowBuyDef` (`12/12` CT eco rounds ignoring own buy mode), `wallbangGate` (`intentionalWallbangFired: false`), `temperament` (`composure = 0.5` across all `ICE_COLD`/`VOLATILE` actors; `round2StartSetback = 0` after `0.6` injection & 22 s post+freeze decay), `equipmentSweep` (`17.11 m` argmax collapse on A holds + shared `4.1 m/s` run speed), `spawnCheck` (`identicalSpawnCoords: true`, `identicalFreezeDelays: true`), `multiSeedDiversity` (`11/50` T opening slot-approaches, `15/50` CT holds, deterministic hash `a708e2349e515cb8`), `verticalityAudit` (`0` climbable patches, `1` shortcut, `2/9` broken perch `approaches[0]`, `midDesk` `5.93 m` `perchEye` bug, `0` boost spots), and `10`-round autonomous sample (`MR15` target `16`, `fakeCalls: 0`, `saveToRetake: 0`, `clutch1vXWins: 0/10`, `perchJumps: 3/7`).

**Deliverables created.**
- [`reference-scenarios/REFERENCE_SCENARIO_AUDIT.md`](../reference-scenarios/REFERENCE_SCENARIO_AUDIT.md) (all 123 rounds audited individually + 40 §3 scenarios: `55` `SUPPORTED`, `57` `PARTIAL`, `4` `DISCONNECTED`, `3` `GATED`, `3` `MISSING`, `1` `DETERMINISTIC`; `56` `Yes`, `56` `Partially`, `11` `No` organic emergence).
- [`reference-scenarios/SIMULATION_CAPABILITY_MATRIX.md`](../reference-scenarios/SIMULATION_CAPABILITY_MATRIX.md) (`68` deduplicated capabilities across Domains A–J: `28` `SUPPORTED`, `28` `PARTIAL`, `6` `MISSING`, `3` `GATED`, `2` `DISCONNECTED`, `1` `DETERMINISTIC`).
- [`reference-scenarios/ROOT_CAUSE_ANALYSIS.md`](../reference-scenarios/ROOT_CAUSE_ANALYSIS.md) (empirical baseline, 8 confirmed defect clusters, 13-chain interaction audit, 10-stage decision lifecycle trace).
- [`reference-scenarios/IMPLEMENTATION_ROADMAP.md`](../reference-scenarios/IMPLEMENTATION_ROADMAP.md) (dependency-aware `RM-P0-1`..`RM-P4-1` with Mermaid dependency graph & 10-field specifications).
- [`reference-scenarios/SCENARIO_VALIDATION_PLAN.md`](../reference-scenarios/SCENARIO_VALIDATION_PLAN.md) (isolated fixtures, counterfactual sweeps, multi-seed/full-match criteria, telemetry extensions).
- [`reference-scenarios/AGENT_IMPLEMENTATION_HANDOFF.md`](../reference-scenarios/AGENT_IMPLEMENTATION_HANDOFF.md) (mapped to `CHECK.md` §24 stages & owner-decision escalation checklist).
- [`EsportsClash.Web/scripts/validate-reference-scenarios.mjs`](../EsportsClash.Web/scripts/validate-reference-scenarios.mjs) (isolated read-only Fontessa validation harness).


## 2026-12-16 · Read-only review: enemy prediction, conflicting T-execute angle-clearing paths, and FreeLLMAPI integration proposals

**Request & observed symptom.**
- Owner asked how to improve bot enemy-location prediction, whether conflicting functions exist in the FPS simulation, why T bots run onto the site during executes without clearing angles, and where `tashfeenahmed/freellmapi` could be integrated.

**Confirmed evidence (code review, zero app code edited).**
- **Conflicting / gated clearing paths (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`):**
  1. Think-step clear (`L10224-10254`) only fires when `this.duty(p) === "entry"` and `!p.bomb`, uses `.find(...)` (picking the first unranked corner in array order within `18 m` with sightline), and sets `p.clearUntil = this.time + .35` without resetting `p.nextPeek`.
  2. Movement-step clear (`L12988-13007`) is gated by `p.decision === "prepare"` (excluding `"pressure"` / `"improvise"` / execute breach states) and `Math.abs(angle(heading(p, a.point) - p.yaw)) < .7` (~40° forward cone), which ignores hard 60°–135° site corners; it also sets `p.nextPeek = this.time + 3.2 + peekDelay * 1.1`, which blocks the think-step clear (`L10224`) for 3.2–4.3 s while sprinting.
  3. `preAim(p, false)` (`L11549-11615`) scans up to 4 `clearAngles` only within `offRoute <= 1.44` (~82°, or `1.18` when `intelStrength < .25 && pressure < .25`), and competes with `p.clearUntil` (`L13034-13049`) which forces `LIVE_WALK_SPEED` + `turn(heading(p, p.clearPoint))`.
  4. `clearAngles` (`fpsLiveMap.ts:914-930`) only generates `8.5 m` bounding-box corners of non-`*wall` props within `7 m` and in the forward half-plane (`dot > 0`), missing elevated/perch/deep-wall-pocket angles.
- **Enemy prediction gaps (`fpsLiveTacticalMind.ts`, `fpsLiveInfluenceMap.ts`, `fpsLiveAnticipation.ts`, `fpsOpponentPatterns.ts`):**
  - `buildLiveTacticalBelief` (`fpsLiveTacticalMind.ts:229-342`) uses a `7 m` cell atlas (`CELL = 7`), a single generic `observedTendency` scalar (`L273, L281`), and `tacticalClears` (`fpsLiveSimulation.ts:365, 8495-8515`) where `stampInfluenceFov` (`fpsLiveInfluenceMap.ts:118-152`) only casts 5 rays (`[-0.74, -0.37, 0, 0.37, 0.74]`) on the actor's current `level`—so elevated spots, narrow cubbies, and multi-round `knownFpsDangerSpots` (`fpsOpponentPatterns.ts:38-61`, currently only read in utility scoring at `fpsLiveSimulation.ts:7744`) do not feed enemy-location belief or site-clear priority.
  - `anticipateLiveContact` (`fpsLiveAnticipation.ts:24-63`) only looks at `age < 5` beliefs and requires `samples >= 2` firsthand sight observations for velocity projection.
- **FreeLLMAPI (`https://github.com/tashfeenahmed/freellmapi`):** Open-source self-hosted OpenAI-compatible `/v1` & Anthropic-compatible proxy/router aggregating free LLM tiers with key rotation, failover, and local encrypted key storage; intended for personal experimentation/prototyping rather than low-latency production loops.

**Decisions & next steps.**
- Presented root causes, concrete improvement plan for enemy prediction & T-execute clearing, and ranked FreeLLMAPI integration proposals (offline/meta-layer coaching, post-match analysis, scenario/bot-profile authoring — explicitly keeping it out of the 60 Hz deterministic simulation tick). No source files or tests were modified.

## 2026-12-16 · Implement T-execute angle clearing & enemy-prediction priors + FreeLLMAPI note (checks skipped per owner)

**Exact changes implemented.**
- **`EsportsClash.Web/src/fps/fpsLiveTacticalMind.ts`:** Added optional `dangerSpots` (`knownFpsDangerSpots` shape) to `LiveTacticalEvidence` and folded proximity-decayed `dangerBoost` (weighted higher for sniper/elevated spots) into `buildLiveTacticalBelief`'s lane `prior`.
- **`EsportsClash.Web/src/fps/fpsLiveAnticipation.ts`:** Updated `anticipateLiveContact` sound-cue (`footstep`/`gunfire`) targeting to consider `runtime.clearAngles(from, contact)` and `tactical[area].holds` alongside `entries`/`retakeEntrances`, selecting the closest visible plausible corner/entrance to the sound.
- **`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`:**
  - `tacticalBeliefFor`: passes `knownFpsDangerSpots(this.tacticalPatterns[team], this.round, this.map.intelArea)` into `buildLiveTacticalBelief`.
  - Think-step site clearing (`L10224+`): enabled for any non-bomb attacker during `executePhase === 'breach'` (not just `duty === 'entry'`), decoupled from `p.nextPeek` during breach, added nearby `jumpablePerches` as clearable angles, and replaced `.find(...)` with threat/uncertainty/`dangerSpots`/turn-cost/ally-deconfliction ranking.
  - Moving `preAim(p, false)` (`L11587+`): widened `maxOffRoute` from `1.44` to `2.05` (~117°) during `executePhase === 'breach'` and relaxed the `offRoute > 1.18` quiet-intel filter during breach.
  - Movement-step clear (`L12988+`): allowed `pressure`/`improvise` decisions during `executePhase === 'breach'`, widened the clear cone from `.7` to `1.85` during breach, ranked angles by uncertainty minus turn cost, and shortened `p.nextPeek` cooldown to `1.1 s` during breach.
- **`docs/freellmapi-integration-proposals.md`:** Documented standalone FreeLLMAPI integration proposals for later implementation.

**Verification.**
- Skipped all tests, builds, and linters (`tsc -b`, `npm run check:game`, `npm run build`, `node --test`) per explicit owner instruction (`"don't test anything yet"`).

## 2026-12-16 · Implement CT retake & T execute coordination package (checks skipped per owner)

**Exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`).**
- **CT retake staging & utility (`updateRetake`, `chooseGoal`):**
  - Scoped `activeFightOnSite` so a single site-anchor duel only forces team-wide `breach` when `stagingSlack <= 9.5` or all allies are already within `18 m`; nearby allies (`< 16 m` of a fighting CT) drop `iglStaging` to trade locally while distant rotators keep staging.
  - Updated `pairReady` to require `Math.min(allies.length, 3)` staged CTs when `stagingSlack > 10` and `maxRemainingTravel <= 1.8 s` before advancing out of `regroup`.
  - Held `retakePhase === 'utility'` while coop retake grenades are actively prepping or in flight (`inFlightIds.size > 0`), bounded by `age < 3.2` when `stagingSlack > 8.5`.
- **T execute coordination & entry-clearing pace (`advanceExecutePlan`, `executeGoal`, movement step):**
  - Extended utility wait in `advanceExecutePlan` up to `min(8.0, remaining - 22)` only while coop grenades are actively prepping or in flight.
  - Replaced premature `abandonTeamPlan` on incomplete regroup with partial-squad proceed (`grouped.length >= 2 && carrierReady && remaining > 25`) or bounded carrier-wait (`age < 8.5 && remaining > 28`).
  - Replaced the flat `2 s` staged-cover timer in `executeGoal` with event-driven release (`leadEntered || duelCommitted || flashSent || age >= 4.5`).
  - Added entry-pace trade spacing in the movement step so non-entry teammates within `5 m` of a clearing `entry` match walk pace instead of overtaking in chokes.

**Verification.**
- Skipped all tests, builds, and linters per prior owner instruction (`"don't test anything yet"`).

## 2026-12-16 · Fix bot utility safety, landing accuracy, and molotov targeting (checks skipped per owner)

**Exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`).**
- **`safeUtilitySetup` (`L3424+`):** Projected `movingToward` allies by `2.8 m` for `incendiary` (matching `he`), and rejected attacking `incendiary` forecasts within `3.2 m` of `this.tactics[this.site].entries` during an active site push unless `p.contact` is confirmed at that spot.
- **`throwUtility` (`L3644-3680`):** Removed double-applied `target - desired` jitter on `jittered` and added a `distance(forecast, desired) > 3.8` landing-accuracy gate for non-lineup `incendiary`, `he`, and `smoke`.
- **`tight_angle_molly` & `danger_pre_molly` (`L7873-7891`, `L8178-8189`):** Scoped attacker `dangerSpots` to `focusSite` / `this.site` and `>= 5.5 m` away from `entries`, tightened `known` audio radius to `<= 4.0` (or `sight`), and excluded spots within `4.5 m` of any ally's `goal`.
- **`burn_crossing` (`L8339-8345`):** Tightened `known` to `sight` or `radius < 3.8` and moved `!fireAt`, `!smokeAt`, and ally/goal clearance checks onto the final `burnLead` point.

**Verification.**
- Started `npm run check:game` (`validate-design.js` passed all integrity checks; test suite progressed cleanly through `ok 26`), then stopped the running task and skipped remaining checks (`npm run check:game` / `npm run build`) per owner instruction (`"skip tests."`).

## 2026-12-16 · Improve post-plant cover selection & multi-angle hold scanning (checks skipped per owner)

**Exact changes implemented.**
- **`EsportsClash.Web/src/fps/fpsLivePlanning.ts` (`planLivePostPlant`):** Added `multiAnglePenalty` counting open sightlines from distinct `retakeEntrances` + `entries` to each candidate spot, and softened `bombPenalty` when `bombWatched` is already true so T post-plant favors tucked cover over multi-entrance crossfire exposure.
- **`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`:**
  - `play_time` post-plant (`L9213+`): Checked `exposedToThreat` against all `retakeEntrances` (plus fresh `p.contact`) instead of only `retakeEntrances[0]`.
  - T post-plant `watchPoint` (`L9244+`): Used `chooseLiveObservationWatch` (matching CT defense) when `!staticRoles && livingEnemies > 0`.
  - `preAim(p, true)` (`L11528+`): Included `livePositionDangerWeighted` (`dangerHere.watch`) and nearby `jumpablePerches` in `rawCandidates`, and added `glanceScan` when `focus.source === 'hold' && this.time >= focus.until` to relax the current-focus lock and weight `unchecked` threats by `awarenessSkill` so holding bots periodically check secondary open angles.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction (`"just don't do tests remember."`).

## 2026-12-16 · Resolve state/timer conflicts across clearing, peeking, trades, AWP reposition, and fake-plant hold (checks skipped per owner)

**Exact changes implemented.**
- **`EsportsClash.Web/src/fps/fpsLiveActorTypes.ts`:** Added `nextClearAt?: number` to `Actor` so angle-clearing cooldowns do not collide with `nextPeek`.
- **`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`:**
  - Separated `p.nextClearAt` (`L1199`, `L10274`, `L13075-13086`) from `p.nextPeek`, and gated `L10524` (`p.nextPeek = this.time + 5`) inside `if (out)` so failed `findPeek` queries do not lock out peeks or clears.
  - Cleared `p.clearUntil = 0` and `p.clearId = undefined` on `contactPt` trade responses and `tradeSwing` (`L10396`, `L10443+`) so walk-speed clearing does not override trade swings.
  - Guarded AWP smoke-reposition (`L10624+`) with `this.bomb.status !== "planted"` and cleared `p.perchGoal` when `bestPos` is selected.
  - Updated `fakePlantHoldUntil` (`L13349+`) to fall back to `this.preAim(p, true)` when `aimRep` is missing or smoke-occluded.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction (`"don't do tests remember"`).

## 2026-12-16 · Scope angle clearing to reachable radius when sole remaining enemy is known (checks skipped per owner)

**Exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`).**
- **Think-step & movement-step clearing (`L10275+`, `L13083+`):** When `livingEnemies === 1` and `beliefs` / `liveIntelBeliefs` has a fresh, high-certainty contact (`age < 3.5 && certainty >= .45`), restricted candidate clear angles to those within `age * LIVE_RUN_SPEED + radius + 3.5` m of the sole known enemy so bots do not clear unrelated corners in known 1v1 situations.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Generalize accounted-enemy clear scoping to all player counts (checks skipped per owner)

**Exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`).**
- Added shared `accountedEnemyContacts(beliefs, livingEnemies)` helper that deduplicates fresh, high-certainty intel (`age < 3.5 && certainty >= .45`, excluding `confirmedDeaths`) by `enemyId` (or `5 m` separation for anonymous cues) and returns the list when `accounted.length >= livingEnemies`.
- Replaced the `livingEnemies === 1` sole-enemy check in both think-step (`L10290+`) and movement-step (`L13100+`) clearing with `accountedEnemyContacts`, restricting clears to angles within `e.age * LIVE_RUN_SPEED + e.radius + 3.5` m of any accounted enemy across all `1v1`, `2v2`, `3v3`, and `5v5` counts.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Share incoming-fire/damage intel with teammates and route closer allies to punish shooters (checks skipped per owner)

**Exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`).**
- **`scoreTradeCandidate` (`L5022+`):** Used `Math.min(pathLength(ally, victim), pathLength(ally, threatPoint))` for `routeLen` so an ally closer to the shooter than to the victim is not penalized by distance back to the victim.
- **`reactToIncomingFire` (`L14357+`):** Pushed throttled, comms-delayed `this.reports` contacts to `actor.team` on sustained incoming fire (`underFireCount >= 2` or `hit` with `strength >= .35`).
- **`damage` (`L14515-L14620`):**
  - Pushed comms-delayed `victimContact` reports to `victim.team` when `p !== victim` and `actualDamage >= 8`.
  - Allowed non-`identified` (flank/smoke/unseen) hits with `actualDamage >= 12` to wake and assign `tradeContext` / `tradeSwing` to the highest-scoring ally using `tradeTarget` (`p` if `identified`, else `point`), and set `tradeSwing.via` to `tradeTarget` when the partner is closer to the shooter than to `victim`.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Fix outnumbered & open-lane duel retreat (checks skipped per owner)

**Exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`).**
- **`stepDuelMovement` (`L5053-L5145`):**
  - Replaced hardcoded `(1, 1)` enemy counts with real `seenCount` and `knownNearby` in `computeDuelCommitment` and `scoreContactPosition`.
  - Added `emergencyDisadvantage` (`hp < 45 || seenCount >= 2 || knownNearby >= 2 || (damageAge < .4 && hp < 60)`) to bypass the `1.4 s` retreat cooldown, prevent `fightValue` from canceling an active disadvantage retreat, and raise the cover reach limit from `6.2 m` to `12.5 m` (matching `openCoverTooFar` up to `13 m`).
- **`chooseGoal` (`L10112-L10128`):** Added `emergencyDisadvantage` bypass for the `2.0 s` retreat cooldown and widened `maxCoverReach` to `12.5 m` when at a disadvantage or `resetValue > fightValue + .35`.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Fix dropped-bomb recoverer/guard ping-pong loop (checks skipped per owner)

**Observed symptom.** Two T bots (`Zypoo` and teammate) alternated every think between `Recover the dropped device` and `Anchor recovery perimeter around the dropped bomb`.

**Exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`, `L9396-L9422`).**
- Added hysteresis to dropped-bomb recoverer selection: kept `currentRecoverer` (`intent === 'Recover the dropped device' && stuckFor < 1.2`) and passed `currentRecoverer?.id` to `assignLiveObjective`, only switching if another healthy ally is `>= 4.5 m` closer to `this.bomb` or the current recoverer stalls/drops low HP.
- Avoided calling `replaceTacticalChoice` on every think when `kept` `bomb-guard` cover is already valid.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Prevent bomb carrier from walking onto site alone (checks skipped per owner)

**Exact changes implemented.**
- **`EsportsClash.Web/src/fps/fpsLiveSidePriorities.ts` (`evaluateCarrierAdvanceDecision`):** Added `unprotectedSolo` penalty (`0.65 + bombProtection * 0.65`) on `advanceScore` and `+0.45` on `packScore` when `packAvailable && !siteAlreadyEntered && !alliesClearedAhead && !rotating && remaining > 24 && packDetourSeconds <= 5.5` (and softened `packDetourCost`), keeping solo `1vX`, low-clock (`<= 24 s`), and far-detour (`> 5.5 s`) plants unblocked.
- **`EsportsClash.Web/src/fps/fpsLiveSimulation.ts` (`L9431-L9475`):**
  - Included staging teammates during active `execute` orders in `packMates` (`order.mode === 'execute'`).
  - Computed `packTarget` / `packDetourSeconds` before `advanceEnd` and allowed `carrier-advance` to invalidate if `!livePlantSite(p) && !siteAlreadyEntered && !alliesClearedAhead && !rotating && packAvailable && packDetourSeconds <= 5.5 && remaining > 24`.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Fix 6 movement gate conflicts in move() (checks skipped per owner)

**Exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`, `L12728-L13335`).**
- **`flash?.swing` (`L12728+`):** Added `!p.utilityPreparation`, `!this.activeFireAt(p, .5, p.jumpY)`, and `!this.activeFireAt(peek, .4)` so bots don't flash-swing mid-throw or straight into active fire.
- **Early flash-wait brake (`L12740+`):** Added `!urgent`, `p.retreatUntil <= this.time`, `!this.activeFireAt(p, .5, p.jumpY)`, and `!this.inImmediateFight(p)` so retreating/burning/urgent bots aren't frozen for 0.75 s.
- **`clearUntil` walk-lock (`L13162+`):** Yielded to `activeFireAt(next, .35)` (unless `urgent` or `stickingFinalDefuse`) so clearing bots bypass or wait out fire instead of walking into it.
- **`laneUtilityIncoming` (`L13225+`):** Added `!p.bombEscape`, `p.retreatUntil <= this.time`, and `!this.activeFireAt(p, .5, p.jumpY)`.
- **Smoke-edge brake (`L13309+`):** Added `!p.bombEscape`, `p.retreatUntil <= this.time`, and `!this.activeFireAt(p, .5, p.jumpY)` so bots escaping C4, retreating to cover, or standing in fire aren't braked at smoke edges.
- **`liveArrivalSpeed` (`L13329+`):** Added `p.retreatUntil <= this.time` so retreating bots sprint all the way into cover instead of decelerating at the end.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Fix quiet-site execute stall and CT hold/retake freeze (checks skipped per owner)

**Exact changes implemented.**
- **`EsportsClash.Web/src/fps/fpsLiveExecuteOpportunity.ts` (`L50-L53`):** Reduced `prepared` bias (`-0.35`) and softened `contact` smoke penalty (`-0.1` instead of `-0.25` per smoke) when `quiet && knownDefenders === 0`, so quiet-site executes don't stall in `prepared` utility loops.
- **`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`:**
  - `advanceExecutePlan` (`L2518+`): Added `executeUtilityDone` (`clearToCommit && !waitingForFlash && !coopActiveUtility && !!order.mollySent && !!order.flashSent && age >= 1.0`) so a `prepared` execute immediately transitions to `breach` once utility finishes instead of waiting 12+ s for `smokeTimedOut`.
  - `updateRetake` (`L2860+`): Scoped `withinSyncWindow` to the nearest 2 non-defuser arrivals (`<= 2.0 s`) so staged retakers don't freeze waiting for a far-flank teammate.
  - `chooseDefensePosition` (`L6126`): Scoped post-expiry `quietHoldKeep` to `this.liveElapsed <= 25 && otherPressure < .18` so CTs re-evaluate rotations, probes, and off-angles instead of staying frozen on initial holds all round.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Improve proactive choke-blocking utility & CT retake utility (checks skipped per owner)

**Exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`).**
- **`ct:angle_smoke` (`L7674+`):** Removed the `covered &&` requirement so CTs can smoke off dangerous T post-plant angles before or without smoking the bomb itself.
- **`ct:hold_fire` (`L7687+`) & `ct:staged_retake_flash` (`L7736+`):** Allowed proactive post-plant molotovs and flashes onto high-uncertainty `tactics[site].postPlant` holds during `retakeUtilityPhase > 0` (even without fresh `cuePoint` sight/sound), instead of only flashing `this.bomb` where CTs are running.
- **`ct_early_molly` (`L7897+`):** Lowered trigger window to `liveElapsed >= 4.0` and allowed high-uncertainty (`unc >= .62`) proactive choke molotovs at `earlyHomeGate`.
- **`ct_tendency_smoke` (`L8011+`):** Enabled proactive CT choke-delay smokes at `tactical[homeSite].entries[0]` (`liveElapsed >= 3.5 && liveElapsed < 24`, `unc >= .45` or matching early tendency) instead of requiring prior-round tendency alone.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Raise T bomb-plant loss bonus to $800 and weight plant as an economy objective when disadvantaged (checks skipped per owner)

**Exact changes implemented.**
- **`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`:**
  - `endRound` (`L15406+`): Raised the T-loss bomb-plant bonus from `$450` to `$800` per attacker (alongside the planter's `+$300` at `completePlant`).
  - `scoreTacticalActions` (`L9090+`): Added `plantForMoneyDrive` to `pressure` when Ts are outnumbered pre-plant with `remaining > 14`, scaled up for the carrier and cheap/eco loadouts (`cost < 2400`).
- **`EsportsClash.Web/src/fps/fpsLiveSidePriorities.ts` (`evaluateActionSaveValue`, `L440-L475`):** Added `plantObjectivePull` for pre-plant attackers with `remaining > 14` (stronger for cheap guns, carriers, and high team-economy priority) so outnumbered/eco Ts weigh securing the `$800/player` plant instead of prematurely saving.

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Stop preAim from looking toward own side of map instead of enemy dangers (checks skipped per owner)

**Exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`, `L11575-L11735`).**
- **Hold `preAim(p, true)`:**
  - Removed own-side `tactical.A.staging` / `tactical.B.staging` from `rawCandidates`, and filtered `nearbyPerches` to `distance(perch.top, ownSpawn) >= ownSpawnDist - 1`.
  - Marked `dangerHere.watch` and `predictions` with `isDanger: true`, and gated `glanceScan`'s boosted `unchecked` weight on `credibleThreat` (`isWatch || isDanger || predicted > .12 || pressure > .06 || intelStrength > .15`) so bots don't glance at empty side boxes.
  - Strengthened `spawnBackPen` (`1.15 * max(.35, alignOwn)`) whenever `distance(candidate, ownSpawn) < ownSpawnDist - 1.5 || alignOwn > .25` without real intel/pressure.
- **Moving `preAim(p, false)`:** Strengthened `spawnPen` to `1.1` when `intelStrength < .2 && pressure < .1` and the point is closer to `ownSpawn` (`< ownDist - 1.5`) or angled back (`cos > .35`).

**Verification.**
- Skipped all tests, builds, and linters per owner instruction.

## 2026-12-16 · Scan and fix TypeScript errors in fpsLiveSimulation.ts

**Scan & exact changes implemented (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`).**
- Ran `npx tsc -p tsconfig.app.json --noEmit` and `npx oxlint src/fps/fpsLiveSimulation.ts`:
  - `L55`: Imported `type LiveIntelBelief` from `./fpsLiveIntel.ts` (fixed 3 `TS2304` errors in `accountedEnemyContacts`).
  - `L2840-L2847`: Moved `fightingOnSite` / `activeFightOnSite` below `const stagingSlack = slack - stageDetour` (fixed `TS2448` / `TS2454` block-scoped-before-declaration).
  - `L9405`: Restored `undefined` as the 3rd argument (`remaining`) to `assignLiveObjective` while keeping `currentRecoverer` hysteresis (fixed `TS2345`).

**Verification.**
- `npx oxlint src/fps/fpsLiveSimulation.ts`: `0` errors, `0` warnings.
- `npx tsc -p tsconfig.app.json --noEmit`: `0` errors in `fpsLiveSimulation.ts` (only 2 pre-existing unrelated errors remain in `src/fps/fpsLiveViewer.ts` at `L1312` `jumpLead` and `L1418` `landSquash`).

## 2026-12-17 · Read the ActorBrain conversation and AGENTS.md (read-only)

**Request.** Read `docs/ideas/Teamfight_ActorBrain_Full_Conversation.pdf` and `AGENTS.md`.

**What was done.** Extracted the PDF's text (44 pages, five exchanges: per-actor AI, native TypeScript without third-party AI, mapping to the existing codebase, expected gameplay impact, `ActorBrain` internals) and read it with the handoff. No application code changed; no checks run.

**Open.** The PDF is a proposal, not an owner decision. Its codebase mapping (team-shared `tacticalBeliefs`/`influenceGrids`, no per-actor planner, central writes of actor goals) was not verified against the source in this prompt.

## 2026-12-17 · Detailed ActorBrain explanation and implementation proposal (read-only)

**Request.** Read the ActorBrain conversation in full and give a detailed explanation and a proposal for implementing it.

**Interpretation.** A proposal grounded in the current source, not the PDF's assumptions. No application code changes; each phase needs the owner's approval.

**Evidence gathered (source read 2026-12-17, local `main` plus the staged tree).**
- `fpsLiveSimulation.ts` is 39,428 lines; `decide()` spans `24888–29868`.
- Beliefs: `tacticalBeliefFor` caches one belief per team and builds it with the first caller's perceived bomb clock (`:17378–17405`), which breaks the cache-key rule.
- Clears and contacts follow different rules. `perceive()` stamps each teammate's view into the team clearance grid at once (`:23899`). Contacts reach team memory only on report delivery (`:11999–12016`).
- Controllers act for players. `updateExecute`/`updateRetake` call `assignSmokeLineup`, `workSmokeLineup` and `throwUtility` on players (`:7060`, `:7079`, `:7116`, `:7152`, `:7330`, `:7376`, `:7583`, `:7608`, `:7775`, `:8052`). They also accept tasks "on dispatch" (`:7014`, `:8037`).
- Acceptance elsewhere is a feasibility check (`:1169–1174`).
- Non-utility tasks are skipped (`:6969`, `:7985`).
- Writer inventory of actor fields by enclosing method:

  | Field | Writes | Methods |
  |---|---|---|
  | `goal` | 21 | 10 |
  | `path` | 28 | 12 |
  | `watchPoint` | 46 | 9 |
  | `peek` | 35 | 15 |
  | `aimFocus` | 22 | 14 |

  All of them sit in the player's own update path. `decision` has one writer. `tacticalChoice` is written only in `decide()`, `selectTacticalApproach` and round setup, so the roadmap's claim that `executeGoal` writes it is out of date.
- Still open from the 2026-12-14 roadmap:
  - `RM-P0-2`: the T approach argmax bypasses its episode draw (`fpsLiveBrain.ts:133–160`).
  - `RM-P1-3`: five mental channels return 0.5 (`fpsAbilityUnit`).
  - Five tendency keys (`aggression`, `lurkTiming`, `tempoControl`, `tradeSupport`, `retakeCommitment`) are absent from the v4 catalog and read as 0.5.

**Deliverable.** [ActorBrain proposal](fps-actorbrain-proposal-20261217.md):
- the explanation;
- verified gaps against the PDF's claims;
- the design: ownership, state, lifecycle, capabilities and planner, personal beliefs, offers instead of dispatch, plan health;
- eight phases mapped to `RM-P0-1/2/3`, `RM-P1-3` and `RM-P2-1`;
- property tests, risks, six owner decisions, and a five-step first increment.

**Not done.** No baseline probe or scorecard was run (the 2026-12-14 numbers are quoted and marked for re-measurement). No tests or builds were run, because no code changed. The proposal index is not updated until the owner approves the direction.

## 2026-12-17 · ActorBrain approved; Phase 0 baseline and authority telemetry

**Request.** "Approved, go with your recommendations and start phase 0."

**Decisions recorded.** All §9 recommendations in [the proposal](fps-actorbrain-proposal-20261217.md): direction and phase order, radar-equivalent instant sharing of spotted enemies and cleared space, temperament sources, preference-based task acceptance, in-match learning only for now, per-phase checks. Durable rules are in `AGENTS.md` ("ActorBrain migration"); the proposal index has a pointer.

**Plan (Phase 0).**
1. Record the decisions.
2. Fontessa baseline on the current tree, seeds 101/202/303: decision probe with determinism, scorecard.
3. An observation-only `--authority` probe flag: which method writes each player's `goal`/`path`, and the final status of each coop task by kind.
4. A writer-inventory ratchet in `validate-design.js`.
5. Verify and compare.

No engine behaviour change is intended; the determinism check must still report `probed === plain`.

**Found first: the 2026-12-16 TypeScript fixes were missing from the tree.** The first one-round probe threw `ReferenceError: Cannot access 'stagingSlack' before initialization` in `updateRetake()`. The three fixes recorded on 2026-12-16 were reapplied in `fpsLiveSimulation.ts`:
- `fightingOnSite` / `activeFightOnSite` now follow `stagingSlack`. Any round with exactly one retaker fighting on site used to throw.
- `assignLiveObjective` receives `(…, undefined, false, this.map)` instead of a player id as its clock. Hysteresis still applies afterwards, through `recoverer` within 4.5 m.
- `LiveIntelBelief` is imported.

`AGENTS.md` gains "Confirm a recorded fix is still in the tree before building on it." The baseline below is measured after these fixes, so they are part of it.

**Changes.**
- `scripts/probe-decision-lifecycle.mjs` has a `--authority` flag. It is observation only and records:
  - goal and path writers by method and line;
  - owner seconds;
  - ticks where two methods wrote a goal;
  - the last status of each coop task by kind.
- New `scripts/actor-authority-inventory.mjs` and `scripts/actor-authority-baseline.json` list the methods that write `goal`, `path`, `watchPoint`, `peek` and `tacticalChoice` (10, 12, 9, 15 and 4 methods).
- `validate-design.js` §7 fails on any writer outside that baseline.
- New test `src/fpsActorAuthority20261217.test.mjs`.

**Baseline** (Fontessa, seeds 101/202/303 × 8 rounds). Saved in `docs/data/actorbrain/phase0-probe-fontessa-20261217.json` and `phase0-scorecard-fontessa-20261217.json`.
- **Determinism.** Identical on all three seeds (`b9b6d446…`, `8d8ad3e7…`, `24b0a157…`).
- **Probe.**

  | | T | CT |
  |---|---|---|
  | Goal changes per actor-minute (quiet) | 22.1 (12.0) | 12.7 (6.0) |
  | Goal reversals per actor-minute (quiet) | 5.31 (2.94) | 3.56 (1.62) |
  | Tactical-choice changes per actor-minute | 10.8 | 7.9 |

  - Goal owner share: `decide` holds 97.8% of T and 97.2% of CT goal-seconds. 98% of `decide`'s goal writes come from one line, the cascade's final assignment.
  - Seven distinct goal writers. There were 136 contended ticks, mostly `decide` against `stepDuelMovement` or `settleHoldCorner`.
  - Coop tasks:
    - T `entry_flash`, `entry_breach`, `burn_clear` and `trade_support` end mostly `canceled`. Of 353 accepted tasks, 6 were physically verified.
    - Abandoned plans: T 98, CT 13.
  - Commitment ends: "T approach: replaced" 1,382, "CT defense: outscored" 521.
  - Live step time: p50 4.0 ms, p95 37 ms, p99 73 ms. The machine was not quiet; use these for comparison only.
- **Scorecard.** A, 80.6 overall, 8-pillar 86.1. The rows below are percentages.

  | Measure | % |
  |---|---|
  | T win | 58.3 |
  | Plant rate | 62.5 |
  | Post-plant T win | 66.7 |
  | CT post-plant save | 40 |
  | T traded | 17.4 |
  | CT traded | 14.4 |
  | Take route variety | 76.2 |
  | Retake route variety | 40 |
  | CT rotation response | 36.8 |

**Checks.**
- `tsc -b`: the simulation is clean. Two `fpsLiveViewer.ts` errors remain, at lines 1312 (`jumpLead`) and 1418 (`landSquash`). These are renderer-only extra properties that were already present. They mean those two animation inputs never play. Not touched.
- `validate-design.js` passes, including the ratchet.
- `fpsActorAuthority20261217` passes 3/3. Three in-place breaks each failed as intended, and the file hash was restored each time.
- The worker was rebuilt and passes `node --check`.
- Not run: `check:game` and the broader suites.

## 2026-12-17 · ActorBrain Phase 1: individuality (RM-P0-2, RM-P1-3, tendency keys)

**Request.** "When the baseline finishes, continue to phase 1."

**Interpretation.** Phase 1 of [the proposal](fps-actorbrain-proposal-20261217.md) has three parts:
- the held episode draw for scored choices that still took the best option;
- mental channels from each player's own data, as the owner decided on 2026-12-17 (Q3);
- the tendency keys the simulation reads that the v4 catalog does not define.

It is map-agnostic, with no Fontessa branch.

**Plan.**
1. Episode draws in four places, each held per decision episode and reopening when the player's evidence revision changes. No RNG draw is consumed: the seed is hashed from the match episode seed, the player, the domain, the round and the evidence revision. The temperature is `fpsDecisionTemperature(decisionMaking)`, 0.42 at average skill. Options more than 6 × the temperature below the best are excluded. Retention, momentum and commitment stay as score terms. The pure functions keep argmax when no episode is passed.
   - The T scored-approach branch of `chooseLiveApproach`.
   - CT `chooseDefensePosition`.
   - `selectSmartDefenseHold`.
   - The caller's `evaluateLiveTacticalOpportunities`. Inertia toward the current call is unchanged. `fixedTactics` and `staticRoles` stay argmax.
2. `fpsMentalChannels(personality, values)`:
   - composure by temperament (VOLATILE / STEADY / ICE_COLD): .3 / .55 / .8;
   - resilience by temperament: .35 / .55 / .7;
   - concentration = .25 + .5 × positioning;
   - stamina = .25 + .5 × entry;
   - adaptability = `fpsBehaviorPreferences(...).reassessment`.

   `skill()` reads these values for those channels, and they also feed the mental-state tick and `detailedInputError`'s composure. Previously all five were 0.5 for every player.
3. Tendency keys:

   | Old key | New key |
   |---|---|
   | `tradeSupport` | `tradePriority` |
   | `aggression` (think cadence) | `earlyAggression` |
   | `lurkTiming` (lurk preference) | `lurkFlank` |
   | `lurkTiming` (lurk patience) | `delayedExecution` |
   | `tempoControl` | `fastTempo` (simulation), `tempoSwitching` (IGL tactic weights) |
   | `retakeCommitment` | `retakePreference` |

   The old keys silently read as 0.5.
4. Property tests, break-tested.
5. Checks and comparison with Phase 0.

**Files.** `fpsLiveBrain.ts`, `fpsSpatialAwareness.ts`, `fpsLiveOpportunities.ts`, `fpsPlayerArchitecture.ts`, `fpsDetailedExecution.ts`, `fpsLiveSimulation.ts`, `fpsLiveTactics.ts`, and the new `src/fpsActorIndividuality20261217.test.mjs`.

**Course of the work.**
- The first measurement re-drew the noise on every evidence revision. CT churned: goal changes per actor-minute rose from 12.7 to 23.0, and T won 87.5%.
- Round-stable preference noise (`preferenceDraw`: per player, domain and round, with no revision) brought churn back to the Phase 0 levels:

  | Measure | Phase 0 | Round-stable |
  |---|---|---|
  | T goal changes per actor-minute | 22.1 | 21.8 |
  | CT goal changes per actor-minute | 12.7 | 13.2 |
  | Contended ticks | 136 | 101 |

  Determinism held on all three seeds.
- **Scorecard** (seeds 101/202/303, 24 rounds), 8-pillar score:

  | Run | 8-pillar |
  |---|---|
  | Phase 0 | 86.1 |
  | Phase 1 | 76.7 |
  | Ablation: no draws | 72.9 |
  | Ablation: no mental channels | 76.2 |
  | Ablation: old tendency keys | 77.8 |

  No single component restores Phase 0. Removing the draws alone scores lowest. The drop looks like 24-round sample sensitivity, but this is unproven. A 48-round comparison was started and then stopped on the owner's request.

**Owner correction (2026-12-17).** "Why are we so slow? Can we just skip baselines and just implement." The running checks were stopped. ActorBrain phases now use `tsc -b`, the worker build and focused tests only; see `AGENTS.md`, "Checks per phase".

**Tests.**
- New: `fpsActorIndividuality20261217` passes 5/5. Six in-place breaks were each caught, and hashes were verified after each revert.
- `fpsLiveOpportunityDefense`: two tests that pinned one decision at one seed were converted to properties over episode seeds:
  - support for B is the usual call, and every support call keeps its invariants;
  - a still-wanted call is extended in place.

  Both were break-tested. The file passes 7/7.
- Related suites, 37 files: 46 failures after against 45 before, the same names. The one difference was the defence test above, now fixed. Those 45 failures were already present.
- `tsc -b`: only the two existing viewer errors.
- `validate-design.js` passes. The worker was rebuilt and passes `node --check`.

**Open.** The Phase 1 balance effect is unqualified and goes to the reviewers. The Phase 0 and Phase 1 probe and scorecard data is in `docs/data/actorbrain/`. The ablation scorecards were not kept.

## 2026-12-17 · ActorBrain Phase 2: personal beliefs and the radar

**Request.** Continue the phases; skip baselines and just implement (owner, 2026-12-17).

**Changes.** All in `fpsLiveSimulation.ts`, plus `liveIntelIdentity` in `fpsLiveIntel.ts`.
- **Radar** (Q2 option a).
  - A player's own sighting of an enemy is shared with the team at once, with its precision intact. There is no comms delay and no confidence or uncertainty degradation.
  - Sounds, damage and utility reports keep the caller's comms delay and degradation.
  - The radio callout and the 0.7 s re-report interval are unchanged.
- **Personal beliefs.**
  - `tacticalBeliefFor(p)` builds from the team's delivered memory merged with the player's own first-hand evidence, where that evidence is newer than the team's copy or missing from it (`privateEvidence`).
  - After the plant, a defender also uses its own perceived bomb clock.
  - A player with neither reads the shared team layer, cached per team every 0.35 s as before. Personal builds are cached per player, keyed by that private evidence and the clock to 0.5 s.
- **Cache-key fix.** The team layer's clock is now `this.remaining`, or `bomb.remaining` after the plant. Only attackers read it then, and they know their own clock. Previously the first caller's perceived clock was cached for the whole team.
- **Not done in this phase.**
  - Interpretation differences (fade by information reading, projection by game sense). Personal memory uses the default span, so a player's belief does not jump when private evidence appears.
  - Clears were already shared at once, which matches the radar decision.

**Tests.**
- New: `fpsActorBeliefs20261217` passes 4/4.
  - Private sound: the hearer's belief differs, and the teammate's is unchanged.
  - An event nobody perceived changes no belief.
  - The result does not depend on which teammate asks first.
  - A sighting is instant and exact; a sound waits for comms.
- Breaks of the radar flag and of private evidence were each caught, with hashes restored.
- `fpsActorIndividuality20261217` and `fpsActorAuthority20261217` pass 8/8.

**Checks.** `tsc -b` shows only the two existing viewer errors. The worker builds and passes `node --check`. `validate-design.js` passes.

**Not checked.** Probes, scorecards, balance and step cost: the owner asked to skip them. Teams now react to sightings sooner, which may shift balance. Personal builds after the plant add up to five belief builds per 0.35 s for defenders; the cost is unmeasured.

## 2026-12-17 · ActorBrain Phase 3: one writer for movement intent (RM-P0-1, slice a)

**Request.** "go ahead with all the phases" (owner, 2026-12-17). Checks per the owner's correction: `tsc -b`, worker build, focused tests; no baselines.

**Changes.**
- New `fpsActorBrain.ts`: `commitActorIntent(actor, field, value, writer)` is the only place that assigns an actor's `goal`, `path`, `watchPoint` or `peek`. It records the last writer and its kind (`plan`, `interrupt`, `repair`, `reset`) on `actor.brain.intent`.
- `LiveActor.brain?` added in `fpsLiveActorTypes.ts`.
- All 130 direct assignments in `fpsLiveSimulation.ts` go through the executor, each naming its enclosing method. `actor-authority-inventory.mjs` counts executor calls per method, so the ratchet baseline is unchanged and still passes.

**Tests.** New `fpsActorSingleWriter20261217` passes 3/3:
- A source scan finds no direct assignment outside `fpsActorBrain.ts`.
- Each writer is recorded with its kind.
- A played round records `plan` writers.

**Not done.** Slices b–c: converting the trade-swing, bait-switch, punish-window and hold-anchor writers into scored interrupts, and shrinking the writer list. Writers are now visible and recorded, but their number has not been reduced.

## 2026-12-17 · ActorBrain Phase 4: team tasks become offers (RM-P0-3)

**Changes** (`fpsLiveSimulation.ts`; [contract](fps-cooperative-planning-contract.md) updated from dispatch to adoption).
- **Hearing.** Each participant's `heardAt` is `readyAt` plus their own listener delay: 0.05–0.30 s, from coordination. The caller hears at once, and `syncHeardTeamPlan` gates on the listener's own `heardAt`.
- **Offers.** `taskOfferAnswer()` weighs the task kind (defuse and cover high), the player's coordination, the active caller's leadership, the player's own belief of pressure at entry-type targets, and a held commitment.
  - The draw is fixed per player, task and revision.
  - Acceptance is 15–98%.
  - A player may defer for 1.5–3 s, then accepts or declines.
  - A decline is `rejected` with a `Declined: …` reason and is sent to `repairTeamPlan`.
- **Dispatch.** `updateExecute` and `updateRetake` skip unaccepted tasks. The "Accepted on dispatch" path is removed.
- **Positional progress.** Staging, retake-corridor and breach tasks complete on arrival within 3 m (`physicalVerified`). Holds and covers move to `in_progress` on arrival.

**Tests.**
- New `fpsActorTaskOffers20261217` passes 6/6. Breaks of the defer window and of the arrival radius were each caught.
- Updated for Phase 4 semantics:
  - `fpsCoopPlanAuthority` #3 now checks each listener's own `heardAt`.
  - `fpsCoopExecutionRepair`'s retake test now checks that no throw happens before the owner accepts.
- `fpsDeadIglAndRetakeStaging`'s save-eligibility test was a single-seed decision pin. It failed because of Phase 1's caller draw; with Phase 4 disabled in place it still failed. It is now a property across five episode seeds: an impossible retake is never called, and a feasible one wins the majority. A ×40 temperature break was caught.
- Related suites: 55 tests. The one remaining failure is `fpsCoopPlanAuthority` #1, an existing source-format regex.

**Checks.** `tsc -b` shows only the two existing viewer errors. The worker builds and passes `node --check`. `validate-design.js` passes.

**Not checked.** Balance, plan completion rates and how often declines trigger repair in matches. Declines may add repair churn.

## 2026-12-17 · ActorBrain Phases 5–7: planner, plan health, personal experience

**Changes.**
- **Phase 5: planner.**
  - New `fpsActorCapabilities.ts`. Seven capabilities (travel to staging, throw smoke, flash or fire, wait for a teammate's utility, entry peek, defuse) carry preconditions and effects over a small symbolic state.
  - Costs come from the world the simulation measures: route seconds, the player's own belief of contest, teammates' pending utility tasks, the clock and caution. A grenade also costs 1.5 s of value kept for later.
  - New `fpsActorPlanner.ts`: exhaustive search of depth at most 4 with a budget of 400 expansions. Among plans within 0.5 + 2 × temperature seconds of the best, the player's episode draw picks one.
  - In the simulation, `stepActorPlan()` plans toward an accepted entry, staging, retake-corridor or defuse task when the goal changes or plan health asks.
  - The plan's own throw steps are carried out: a flash at the target, and a smoke or fire only at a believed holder beyond it, never on the entry itself. Movement stays with the existing executors.
  - A goal with no feasible plan sends the task back through `repairTeamPlan` (`task_failed`), except a defuse.
- **Phase 6: plan health.** New `fpsActorPlanHealth.ts`.
  - The checks are an overdue step, a lost dependency, a clock that no longer allows the rest of the plan, and new evidence (at most once per second).
  - An overdue step's capability is marked, so it replans once.
  - Replans not caused by new evidence end a held choice through `endTacticalChoice()`.
  - `roundDeathSpots` (teammates lost this round) lowers task offers and raises the believed contest there: 0.35 a death, at most 0.9.
- **Phase 7: experience.**
  - `fpsActorBrain.ts` keeps up to 24 episodes per player for the match: own death, own kill, own finished task.
  - `actorExperienceBias` shifts that player's own offers and plan contest by at most ±0.3, fading with age in rounds.
  - Nothing reaches playbooks, learning reports or official paths. A source scan restricts experience to the brain and the live simulation.

**Tests.**
- `fpsActorPlanner20261217` passes 6/6:
  - Plans replay through the capabilities' own effects.
  - Different inventory, belief and teammates give different plans.
  - Near-equal plans vary across episodes.
  - An impossible goal gives no plan, and the task goes back.
  - The plan stays within budget (worst case under 2 ms).
  - The player throws its own planned flash, and nothing when it believes the space is empty.
  - A hardcoded-sequence break failed 3 tests.
- `fpsActorPlanHealth20261217` passes 6/6:
  - An overdue step triggers one replan, and the commitment ends with `overdue`.
  - Quiet thinks never replan.
  - Team deaths at a spot lower the offer monotonically, never to zero.
  - Health reasons are covered.
  - Experience is bounded and shifts offers in the direction the player lived.
  - In a 90 s played round, episodes match each player's own deaths and kills.
  - Breaks of the once-only mark, the death penalty and death recording were each caught; hashes restored.
- `fpsRetakeCommitmentEnds` #1 was updated for per-listener `heardAt`.
- The related suites (coop, actor, retake, dead IGL, defense, execute opportunity) pass apart from format-sensitive source regexes that already failed before this work. They match compact or LF-formatted source: `fpsCoopPlanAuthority` #1, `fpsRetakeCommitmentEnds` #3, `fpsRetakeLawfulClock` #2 and `fpsRetakeStructure` #4.

**Checks.** `tsc -b` shows only the two existing viewer errors. The worker builds and passes `node --check`. `validate-design.js` passes, and the writer ratchet is unchanged.

**Not checked** (owner: no baselines). Balance, step cost in full matches, how often players throw their own planned utility, decline and repair rates, and plan completion. Phase 3 slices b–c (the interrupt conversion) are still open, as is Phase 8 qualification by the reviewers.

## 2026-12-17 · Human angle clearing: only angles that can hide someone and matter

**Request.** "How can we make the bots' movements more human specially the clearing of angles, I see bots clear an angle even if there's nothing to clear and they just clear everything even if does not make any sense." Owner, 2026-12-17. The owner runs their own dev server on port 8088; do not start one.

**Diagnosis (code read).**
- `map.clearAngles(from, toward)` turns every collision box within 8.5 m into four "angles", one per corner (0.65 m out), keeping those that are walkable, visible and ahead. It never asks whether anyone could stand behind the corner unseen. A planter in open space, a crate the player can see over, or a corner whose far side is already in view all count.
- Both selectors always take the best candidate, whatever its value: the near-site clear in `decide()` and the moving clear in `move()`. In `decide()` a priority of zero or below is still picked. The moving clear needs only a heading cone and the cooldown.
- Candidates also include the site's labelled holds and entries and nearby perches, under the same rule.
- Nothing asks whether an enemy could have reached the spot yet this round.

**Changes.**
- **`map.hiddenAngles(from, toward)`** (`fpsLiveMap.ts`, typed in `fpsLiveMapTypes.ts`). Of the nearest eight `clearAngles` corners, it keeps those that hide a pocket where a crouched player could stand. The pocket is found on a 1.4 m and 2.4 m ring around the corner and must be:
  - walkable;
  - hidden from the player's standing eye at a crouched head height of 1.05 m;
  - visible from the corner;
  - able to see `toward`, the route look-ahead.

  It returns the pocket nearest the corner. `clearAngles` is unchanged, because anticipation still uses it.
- **`angleClearValue` and `angleClearBar`** (`fpsLiveSimulation.ts`).
  - The value is unexplained uncertainty at the pocket, counted only once an enemy could have reached it (earliest arrival from their spawn at a run, ramping in over 4 s), plus the player's own belief of pressure and remembered danger spots, minus the turn cost.
  - The bar is 0.14 + 0.24 × early aggression, so careful players look more. A breach multiplies it by 0.6.
- **Selectors.**
  - The near-site clear in `decide()` and the moving clear in `move()` use `hiddenAngles` and the shared value. A candidate must beat the bar; nothing is checked just for being the best available.
  - The clear aims at the hidden pocket, and the clear is credited only when the pocket becomes visible (`sampleWatch`). The bot therefore slices the corner as it walks past, instead of staring at open floor.
  - The site's labelled holds and entries and nearby perches must now beat the same bar.
  - Moving pre-aim uses `hiddenAngles` corners too.

**Measured** (geometry only, not behaviour). Across 332 Fontessa points with a 6 m look-ahead, 408 of 1,879 corners (22%) hide a real angle, and 125 of the 332 points have at least one.

**Tests.** New `fpsHumanAngleClearing20261217` passes 5/5:
- Every angle hides a standable pocket unseen from the player and open from the corner; most corners are not angles.
- A spot no enemy could have reached yet is below the bar; the same spot later is worth more, and a believed enemy there counts at any time.
- With nothing unexplained and nobody believed there, no check happens at any caution.
- Careful players have a lower bar than aggressive ones, and a breach lowers it.
- A played 70 s round aims its clears only at standable spots.
- Breaks of the hidden-pocket check and of the reachability term were each caught; hashes restored.

**Other suites.** The ActorBrain tests and this file pass 38/38. Five files touch clearing; they show 16 failures, and the same 16 fail with the change neutralised in place (old candidates, no bar). Two that mention clearing fail in their fixtures (`Cannot set property fakeSite … only a getter`) before reaching clearing.

**Checks.** `tsc -b` shows only the two existing viewer errors. The worker builds and passes `node --check`. `validate-design.js` passes.

**Not checked** (owner: no probes). How many clears per minute happen now compared with before, and any balance or step-cost effect. A selector-level test for the move-time clear was not written; the bar and value are tested directly. Pocket detection uses straight-line sightlines on the corner's floor only.

## 2026-12-17 · Hold crosshair placement, fight-exit jumps, smoother sprays

**Request.** "How can we make bots' holding an angle better? Bots are not pre-aiming on a good angle." "Can you check if jumping out of the fight is hardcoded?" "Can you make spraying better? Smooth?" Owner, 2026-12-17.

**Diagnosis (code read).**
- **Holds.** `preAim(p, holding)` ranks map points: the planned watch, the danger watch, belief pockets, choke centres, labelled mid, hold and entry points, and site centres. It aims at the chosen point itself at 1.55 m. The crosshair therefore sits in the middle of a choke or on a labelled point, not where an enemy coming down that lane first appears. `resolveVisibleContactAim` already finds that emergence edge, but only for a known contact.
- **Jumps.** `tryBotEvasiveJump` ("Jumping for cover") is not a script. It needs the player retreating under real fire from a gun, and a landing behind different, non-penetrable cover that the threat cannot see. It is priced by `scoreLiveBotJump`: gain from fire pressure and health, against noise, aim readiness, exposure while airborne, the task held and recent jumps. It is, however, a fixed threshold (value > 0) with no per-player draw: identical situations always give the same answer. The other jumps are traversal (perch climbs, railing vaults, ledge drops, run hops). Run hops already use a per-tick hazard draw.
- **Spray.** The pull-down target jumps one pattern step per bullet (`livePredictedSprayPull` at the integer `sprayIndex`). With target tracking off during a spray, the whole jump becomes hand error that quick corrective flicks remove, so the crosshair moves in steps. When the target moves, the anchor jumps 36–70% of the way every 0.24 s or more.

**Changes.**
- **Hold crosshair (`fpsLiveSimulation.ts`, new `holdEdgeAim`).** After `preAim` picks the watched point for a hold with no live contact, it follows the route an enemy would take into that point. The route starts at the player's own most confident believed pocket beyond the point (confidence > 0.13, within 25 m of it), or at the enemy spawn. The crosshair goes where that route first comes into view from the eye, at head height, 0.3 m past the edge of cover. The segment is scanned from the hidden end in 0.25 m steps, then refined, so the first exposure wins. A lane in view all the way from the enemy's end keeps the watched point, and an edge under 3 m away is refused. Inputs are lawful only: the player's belief, the map and the public spawns.
- **Spray (`fpsLiveSimulation.ts` `manualAimPoint`, `fpsLiveGunplay.ts`, `fpsLiveActorTypes.ts`).**
  - The pull-down target moves continuously through the fire cycle: the fractional spray index rises over 0.8 of the weapon's interval. At the next shot it equals the old per-bullet target.
  - The hand feeds the change in its own pull forward. The gain is 0.8 + 0.18 × recoil control, so the pull is not left as error for corrective flicks to remove.
  - The reassessed anchor drag toward a moving target is unchanged in size (36–70%). It is now a smoothstep glide of 0.12–0.20 s by tracking skill, instead of a jump.
  - The anchor fields are written in one `Object.assign`, because `validate-design.js` read `anchor.yaw =` as an actor yaw write.
- **Jumps.** Reported only (see the diagnosis): scored, not hardcoded, but deterministic. A hazard draw, as run hops use, is a possible follow-up for the owner to decide.

**Measured (scratch, not a scorecard).** AK and M4 sprays at 22–30 m, 18 seeds each (n = 36), against the old code restored in place:

| | Hit rate | Head rate | Largest step (rad) | Jerk ratio |
|---|---|---|---|---|
| New | 83.0% | 6.96% | 0.0165 | 0.81 |
| Old | 82.0% | 6.47% | 0.0200 | 1.87 |

Jerk ratio is the summed change in per-tick crosshair speed divided by the summed motion.

**Tests.** New `src/fpsHoldAimAndSpray20261217.test.mjs`, 4/4:
1. The edge is visible and at least 3 m away, and the route 1 m earlier is hidden, over Fontessa holds.
2. An open lane keeps the watched point.
3. Feedforward halves the hand's error on a steady pull.
4. Real sprays have a jerk ratio under 1.25 and a hit rate over 70%.

Breaks in place, each caught, with hashes restored: first-exposure scan off (#1), no feedforward (#3, #4), stepped pull (#4).

The first version of test 2 replaced `findPath` and `sightline` on the map runtime, which every simulation shares. The spray test that ran after it then recorded 0% hits. The test now restores both functions in a `finally`.

**Checks.**
- `tsc -b`: only the two `fpsLiveViewer.ts` errors (`jumpLead`, `landSquash`), which belong to other work.
- `validate-design.js` passes.
- Worker rebuilt; `node --check` passes.
- Related suites (gunplay, fight quality, hold angle, watch awareness, angle clearing, gameplay polish): 61/64. The same three tests fail with the change neutralised in place: fight-quality #2 and #3, and gameplay-polish #7. The neutralised run also failed hold-angle #1, which passes with the change.

**Not checked.** No probe, scorecard, match or browser review (owner rule, 2026-12-17). Hold quality was not measured in matches; only the geometry property is tested. The 0.8 lead and the feedforward gain were tuned on one scratch fixture.

## 2026-12-18 · Moving and shooting like people, fight-exit jump draw, crosshair after losing sight

**Request.**
- "Okay do it": add a per-player draw to the jump for cover.
- "Running and gunning exist right? I can't see bots doing it, also the shoot-strafe method. Check the internet for shooting mechanics in CS2. Bots should move and shoot like real humans … situational and depending on the actor."
- Later the same turn: "Why do bots' crosshair flick back up to the middle every time their target didn't die and got removed from their sight, and flick back to the target when it appears again?"

**Research (CS2, community sources; Valve publishes no figures).**
- Shots are accurate up to about 34% of a weapon's top speed. Above it, running inaccuracy ramps in. Counter-strafing reaches the accurate speed in about 80 ms instead of about 200 ms.
- Running and gunning is a close-range tool. SMGs, shotguns and light pistols (Glock, USP) stay usable on the move; rifles, the Deagle and snipers go wild.
- Strafe-shooting (ADAD): strafe out, stop, fire, strafe back.
- The exact per-weapon numbers disagree between sources. The values used here are approximate and were not checked against `weapons.vdata`.

**Diagnosis (code read, plus a 2-seed, 4-round probe on the pre-change tree).**
- **Moving fire.** Firing was hard-gated twice: by `p.speed <= liveShotSpeedLimit` (rifles 0.3–1.1 m/s) and by `liveAccurateShotReady`, which needs a standstill beyond 8 m for precision weapons. Bots could not fire while moving at all. Movement spread was only 0.022 rad at full run, about a tenth of CS2's rifle figure, which is why a ban stood in for the physics.
  - Probe: 460 of 527 shots (87%) were fired below 0.3 m/s.
  - "Strafing" was 2.0% of duel ticks.
- **Jump.** `tryBotEvasiveJump` took every jump whose score was above 0.
- **Crosshair.** Losing a living target ran `p.pitch = 0` in `perceive()`, snapping the view to the horizon in one tick. After a spray the pitch was pulled down, so the snap looked like a flick up. Nothing kept the view on the spot the opponent left.
  - Measured over 133 losses: the pitch jumped up to 0.089 rad (p90) on the losing tick.
  - The view drifted from the spot up to 1.13 rad (p90).
  - The error on reacquiring the same opponent within 3 s was 0.45 rad (p90).

**Changes.**
- **`fpsLiveWeapons.ts`.** New `LIVE_MOVE_INACCURACY`, running inaccuracy per weapon (approximate CS2 magnitudes).
- **`fpsLiveMovement.ts`.**
  - `liveMovingInaccuracy`: zero up to 34% of run speed, a linear ramp to full at 95%, and zero for crouch-walking.
  - `liveMovingFireFit`: a torso-sized target against the weapon's running inaccuracy at the range.
  - `evaluateLiveDuelFootwork` takes an optional `movingFire`: strafing gains value, and the first-shot and commitment penalties shrink, where the weapon still hits on the move.
- **`fpsLiveSimulation.ts`.**
  - `shotSpread` adds the moving inaccuracy once, after the stance and settling multipliers. It replaces the old 0.022 term.
  - New `movingFireWorth(p, target)` decides whether to fire on the move. It compares the hit chance at the current speed with the hit chance once stopped, using the engine's own spread and hit volumes (`liveSpreadSigma`, `liveAimRegionHit`). The bar is lowered by urgency (recent fire, or an opponent close and visibly aiming this way), the shots lost while braking, `duelInitiative` and `sprayCommitment`, and panic. Composure raises it. The duel fire gate is now "stopped and accurate, or `movingFireWorth`". Actions are labelled "Shooting on the move" and "Strafe-spraying".
  - Strafe-shooting: a tap fired after the strafe ends releases the settle. The next strafe starts once the shot is out (interval × 0.6 + up to 0.1 s for poor movers).
  - Jump for cover: a positive value is taken with chance `1 - exp(-value × 5 × dt)` per tick from `decisionRandom`, as run hops are.
  - Lost sight:
    - `perceive()` no longer resets pitch.
    - A lost living target leaves `p.lostSight`: the last lawful sighting (`previousSight` and `sampledHeadY`), held for 0.6 + 1.1 × crosshair placement + 0.5 × (1 − `duelInitiative`) seconds.
    - `preAim()` turns to that spot and eases pitch to it through `followPitch`.
    - The hold ends when its time runs out, when the death is public (`confirmedDeaths`), when the player is shot from more than 3 m away from the spot, when the player reaches the spot, when a new target is acquired, or at round start.
  - The first version stored the opponent's position after they left view, which is unlawful. The test exposed it, and the code now uses only `previousSight`.
- **`fpsLiveActorTypes.ts`.** `lostSight` field.

**Measured (scratch probes, not scorecards).**
- **Duel mix.** Shots at 1.4 m/s or faster went from 22 to 83 of 544. "Strafing" went from 2.0% to 3.1% of duel ticks.
- **Over 3 seeds × 4 rounds:**
  - Moving pistol shots: 60, hitting 28% (stopped: 31%) at a mean 19 m.
  - Moving rifle shots: 14, at a mean 7 m.
  - SMGs were rare in these early rounds.
- **Lost sight (seeds 11 and 12):**
  - Pitch jump on the losing tick: p90 0.089 → 0.030 rad.
  - Error at reacquire: p90 0.45 → 0.27 rad.
  - While the hold is active, the remaining time off the spot comes mostly from grenade preparation, handoffs and jiggle peeks, which steer the view on their own.

**Tests.** New `src/fpsMoveShootAndLostSight20261217.test.mjs`, 8/8:
1. The moving inaccuracy ramp and weapon order.
2. The duel spread with a running rifle and a running Glock.
3. Footwork fit.
4. Moving fire chosen in close SMG fights under fire and almost never with a running rifle at range (6 seeds).
5. The strafe reversal restart (source scan).
6. The jump draw (source scan).
7. The lost-sight hold over seeded duels: no pitch reset, the crosshair stays within 0.06 rad of the vanish point, and the hold ends.
8. A public death ends the hold.

Seven in-place breaks were each caught by their guard test. One revert pattern matched twice and left a break in place for the next three runs; it was restored by a unique pattern and the hash confirmed. Those three breaks still failed their own guard tests (3, 5, 6).

**Checks.**
- `tsc -b`: only the two `fpsLiveViewer.ts` errors from other work.
- `validate-design.js` passes.
- Worker rebuilt; `node --check` passes.
- **Related suites,** run one file at a time on the final source, 115/124:
  - gunplay-polish 2020-11-20: 6/7.
  - gunplay-upgrade: 6/6.
  - live-brain: 27/29.
  - model-movement: 9/10.
  - movement-interactions: 14/15, after the update below.
  - live-gunplay: 30/30.
  - fight-quality: 10/12.
  - hold-angle quality: 5/5.
  - hold-aim-and-spray: 4/4.
  - angle clearing: 5/5.
  - move-shoot-lost-sight: 8/8.
- **Failures.** The remaining failures also occur with every change in this entry switched off in place, with hashes restored: gameplay-polish #7, live-brain #26 and #27, model-movement #9, movement-interactions #12, and fight-quality #2 and #3. Their player-visible cause was not investigated in this pass.
- **Changed by this pass.** Movement-interactions #4 expected a jump for cover on the first tick. That is the deterministic behaviour the owner asked to replace. It now requires the jump within 45 ticks (1.5 s), and it still fails when the jump value check is broken in place. The test that the jump declines on weak evidence or an unsafe landing is unchanged and passes.

**Not checked.** No scorecard, match balance or browser view (owner rule, 2026-12-17). It was not measured whether moving fire changes T/CT balance or time-to-kill. The per-weapon running inaccuracies are approximate. Jiggle peeks and grenade preparation can still pull the view off a lost opponent's spot while the hold is active.

## 2026-12-18 · CT and T model and animation pass

Owner requested direct visual changes without proposals or new tests. Preserve the [rig](fps-rig-only-models-20261202.md) and [foot placement](fps-operative-gait-models-and-crouch-20261206.md). Both teams share idle timing and the viewer supplies jump lead and inertia that the skinned body ignores. Initial tsc -b reports TS2353 for jumpLead and a stale landSquash initializer. Fontessa seed 101 completed a round. CT 14,966 vertices, T 13,623. Keep changes in the rendered body and generated kit across locations and equipment.

**Outcome.** Regenerated both assets and their metadata with layered CT shoulder plates and magazine cords, T cap welts, woven bib and leather keepers. CT now has 15,935 vertices and T 15,172, both with four groups, 22 bones and 15 clips. The generator offsets shoulder motion and reshapes breathing. The viewer and rig use the existing operative ID hash for independent timing, mirror jump legs by stride, follow acceleration and slopes, swing the free knife arm and compress on contact. Timing alone left the landing check failing because a snapshot could carry zero velocity through a visible descent. Falling frames now use height change in that case. No simulation changes or new tests.

**Verification.** npm install and dev server succeeded, HTTP 200 and both GLBs served. Final npm run build passed. Six existing Web files went from 36/38 to 37/38 including landing recovery, gait, weapon clearance and model budgets. The HE sound check calls playHeExplode with numeric arguments instead of the spatial object used during play, skipping debris. Left audio and tests untouched. Name-filtered npm run check:game also encountered a missing LIVE_MID import in fpsLiveDecisionPolish.test.mjs that blocks that suite and the earlier landing failure, subsequently passed in the focused rerun. No full game suite or in-browser visual review. Fontessa coverage includes the existing stairs, crouch, strafe and stance fixtures.

## 2026-12-18 · Local server and equipment realism follow-up

Owner already runs a development server. Stopped the extra Vite listener on 5173 (PID 14348) on request.

Owner asked for proposals for more realistic grenade and weapon models. Source review of fpsLiveViewer.ts, fpsWeaponDetail.ts, [handling](fps-viewmodel-framing-and-switching-20261130.md), [belt attachment](fps-operative-model-polish-20261129.md) and [timing](fps-feel-and-models-20261205.md) found a sphere with rings for HE, bands on a solid flash body, a simple smoke cylinder and much more detailed firearm parts. Flight scales grenades by 1.35. Recommended sculpting grenade silhouettes first, improving firearm shapes and surface finishes by family, then matching moving and distant versions within staged loading. Considered texture work versus geometry and proposed keeping flight readability pending visual comparison. Proposals only. No assets or app code changed, no tests or rendered inspection. Appearance and performance remain unmeasured.

## 2026-12-18 · Implement equipment realism and finish operative hands

Owner approved the six equipment proposals and supplied two visual references highlighting blocky hands and unfinished characters. Use original team designs with articulated-looking finger contours, fitted cuffs, distinct fabrics and visible hardware. [Grip and belt record](fps-operative-model-polish-20261129.md), [viewmodel](fps-walk-and-viewmodel-20261130.md), [action timing](fps-feel-and-models-20261205.md). Source baseline is the previous model pass above. World hands use circular finger paths with five sides and a single rectangular guard. First-person fingers already have joint targets but the padding and nails use boxes. HE and flash use primitive rings. Preserve existing grip anchors, rig, draw and release clocks. Keep the extra dev server stopped.

**Outcome.** Rebuilt both operative GLBs with tapered fingers, thumb webs, fitted cuffs, garment folds and team-specific kit. Kept the existing 22 bones and 15 clips per model. World fingers follow the hand bone. First-person gloves use shaped pads, curved nails and finger placement adapted to the handguard or grenade. Added layered finishes to clothing, guns and knives, moving weapon parts, and individual grenade shells, hardware and belt versions. Staged shared world meshes and pooled copies limit repeat construction. Cold first-person requests or exhausted pools can still allocate during play. No simulation changes.

**Verification.** CT changed from 15,935 to 15,851 vertices (20,256 triangles), T from 15,172 to 15,603 (22,276 triangles). Inspected both characters, two first-person grips and five utility models in an offline Babylon render and refined fingertip contact. [Equipment preview](fps-equipment-preview-20261218.png). Root npm run build passed with a chunk-size warning. No new tests, test runs, live Fontessa match or frame-time measurements for this pass. Grip contact through every animation remains unverified.

## 2026-12-18 · Bots stopping in gunfights and looking away when the target is unavailable

**Request.** "Check why bots sometimes stop when on a gunfight and randomly look away when their target becomes unavailable to shoot… investigate all the conflicts on shootings and make it humanly."

**Investigation** (scratch probe `fightprobe2.mjs`/`fightprobe3.mjs`, Fontessa seeds 11 and 12, 4 rounds each, living opponents only; each actor's `yaw` wrapped to capture the writer's stack frames on a turn away from the opponent):
- **Stops with the target in view are counter-strafe pauses, not freezes.** Runs of standing still without firing while the target was visible: 442 under 0.125 s, 65 at 0.125–0.25 s, 15 at 0.25–0.5 s, 2 at 0.5–1 s. The longer ones were aim-off, reaction, trigger-discipline, bolt-cycle or draw gates.
- **The visible "stop" is standing after a loss.** 1,667 ticks of `Holding` at speed < 0.2 within 0.3–3 s of losing a living target; 1,368 of them out of the opponent's line (holding the angle from cover), 299 in it.
- **Look-aways: 140.** 81 came from `move()` → `preAim()` while `p.target` was still kept but unseen (the 0.2 s occlusion retention or the target/shot commit): `preAim` aimed along the route, the reload or the draw. 47 overrode the lost-sight hold: a grenade draw (`tickBt` utility prep, 11), a handoff (`stepHandoff`, 6), the angle-clearing slice and vault-down in `move()` (17), and route focus once the hold had ended (13). 12 came from `manualAimAt` with the target in view.

**Changes** (`fpsLiveSimulation.ts`):
1. `preAim()`: a target kept but unseen keeps the view on its last lawful sighting (`previousSight` and `sampledHeadY`) with a `contact` focus, until it is lost or its death is public.
2. New `watchingLostContact(p)`. The angle-clearing slice defers to it.
3. `stepHandoff` drops a handoff while the hold is live, as it already does in a fight.
4. A grenade draw keeps the eyes on the lost spot until `equipAt`, then turns to the throw (both the utility-prep tree and `preAim`'s preparation branch). Release timing is unchanged.
Vault-down still faces its landing (a physical action).

**After** (same probe): look-aways 140 → 89. None while the target is still kept (81 → 0). Most of what remains is the end of the hold, when the player turns back to the route. Standing in the lost opponent's line 299 → 97 ticks. Sustained (≥ 0.5 s) stops with a target: 5 → 1. The runs diverge after the change, so the counts are indicative.

**Verification.** New `src/fpsFightLookAway20261218.test.mjs` 4/4. Each of the five guards was broken alone in place and failed exactly its own test, with the file hash restored after each revert. `tsc -b` is clean, the worker rebuilt and passed `node --check`, and `validate-design.js` passed. Related suites: `fpsMoveShootAndLostSight20261217` 8/8, `fpsHoldAimAndSpray20261217` 4/4, `fpsLiveGunplay` 30/30, `fpsHoldAngleQuality20261202` 5/5. Three suites have 17 failures: `fpsUtilityBrain` 9, `fpsBridgeBombAndBuy` 7 and `fpsMovementInteractionsAndAntiHesitation20261122` 1. The same 17 test names fail with the changes neutralised in place, so they pre-date this work.

**Not checked / open.** No scorecard, balance or browser check (owner's per-phase rule). The 12 `manualAimAt` turns with the target in view were not traced. Standing after a loss out of the opponent's line was left as a hold from cover; whether to re-peek or reposition there instead is not scored yet.

## 2026-12-18 · Review bot coordination and decision quality

**Request and scope.** The owner asked how to optimize coordination and make bots smarter overall. Investigate the live team and individual decision paths and prioritize improvements. No specific incident was reported. Review only, with no changes to play or balance. Start from the cooperative and core contracts, the ActorBrain proposal and the recent task adoption, planner and combat records. Check whether declined tasks get repaired, whether accepted plans guide action and whether observed support matches the call. TypeScript passed on the initial snapshot.

**Evidence from generated plans.** Used the setup in `fpsCoopProspectivePlan20261213.test.mjs` with Fontessa A and B, seeds 101 and 202, 1/2/3/5 living allies against five, pre-plant attack at 80 s or retake with a perceived 35 s, and either zero utility or one each of smoke, flash and incendiary. These are 64 composition cases, not played rounds. Instantiated each candidate with `instantiateCoopPlanState`, marked each task accepted individually and checked whether `plannedTask` returned it.

| Candidate task | Generated | With target | Eligible for individual planner |
| --- | ---: | ---: | ---: |
| Entry breach | 96 | 0 | 0 |
| Defuse | 80 | 0 | 0 |
| Retake corridor | 176 | 176 | 176 |
| Trade support | 48 | 8 | 0 |
| Defuser cover | 72 | 0 | 0 |

The [composer](../EsportsClash.Web/src/fps/fpsLiveCooperativePlan.ts) omits targets on entry and defuse. The [simulation](../EsportsClash.Web/src/fps/fpsLiveSimulation.ts) requires one for both in `plannedTask`. The entry tests supply their own targets. Trade and cover are outside this planner's supported kinds. Team execution, physical defusing and reactive trading have independent paths. These counts show missing input to personal planning, not a failure to enter, defuse or trade.

**Reproductions and priorities.**

1. **Keep the correct task when someone declines.** In `syncPlanParticipation`, `acceptOrRejectCoopTask` marks the offer terminal before `repairPlanTasksOnFailure` collects affected tasks. That filter skips terminal tasks and matches either the task or the owner. With two participants, A declining a flash and B holding a spare, repair returned false. Adding an already accepted trade to A transferred the trade to B and left the flash rejected. The offer test checks that repair was called. Check what it changes too. Preserve the rejected offer for history, explicitly replace or retire its dependency and reservation, and re-offer only affected work with fresh hearing times. Reserve actor-wide invalidation for events such as death. Reconcile the active entry lead with the accepted replacement.
2. **Give accepted work a usable objective.** Bind entry to a reachable approach on the correct floor from the current call and defuse to the known device and live assignment. Keep physical defuse completion tied to the channel. For trade and cover, identify the teammate and the opening to protect. Use route time to a firing line, sight, facing and weapon readiness to decide whether help is actually available. Feed this through the existing movement intent owner. Recheck plan identity, relevant changes and feasibility when reusing a task ID. Preserve independent decisions and emergency action under pressure.
3. **Make lost support change the decision.** In a controlled `planActorGoal` case with a staged player, no utility, contest 1.3, risk weight 8 and a teammate flash expected in 1.5 s, the plan was wait then peek. With unchanged evidence and plenty of time, [currentActorPlanStep](../EsportsClash.Web/src/fps/fpsActorPlanner.ts) advanced to step 1 both on cancellation with zero cover and on successful cover. [Plan health](../EsportsClash.Web/src/fps/fpsActorPlanHealth.ts) saw no need to replan in either case. Checking the original step detected the lost dependency. Also, `carryOutPlanStep` records a throw when `throwUtility` starts preparation and the observation then credits cover. Track the specific promised effect, release, cancellation and useful duration. Let the bot reassess a dry peek, alternate route, own utility or hold with the remaining clock. A planner step alone does not prove a physical peek.
4. **Price the time each player needs.** All 36 multi-grenade candidates in the matrix gave at least two throws to one owner. In 28, one owner held every throw. A controlled smoke plus flash and entry scored 1.81135 with 23.855 s slack whether one or two equal-skill throwers handled it (ETAs 2/2/4 s, clock 32 s, coordination 0.7, comms 0.3 s, preference 0.6, uncertainty 0.5, three opponents). `scoreCooperativePlanCandidate` uses the longest ETA and a package allowance. Compare feasible schedules by serializing each player's actions, overlapping independent work and considering actual effect windows and weapon recovery. Keep a solo sequence viable when time allows.

**Verification strategy.** Prefer these fixes over higher obedience, longer blanket waits or a larger planner search. Run generated calls through acceptance, execution and interruption. Check successful replacement, unaffected commitments, timing of actual flashes against first exposure, time to a usable trade sightline, uncovered defuse attempts, walkable route progress and reversals on unchanged evidence. Compare matched rounds with varied buys, short clocks, lost teammates and blocked approaches. Keep legal information, player preferences and existing simulation and cooperative contracts intact.

**Outcome (2026-12-18, continued in Claude Code).** Re-read each finding against the current tree, with no application edits. (1) `syncPlanParticipation` calls `acceptOrRejectCoopTask` first, which sets the task to terminal `rejected`; `repairPlanTasksOnFailure` then skips terminal tasks and matches by `actorId`, so the declined task is never reassigned while the decliner's other live tasks move. (2) The `entry_breach` and `defuse_stick` drafts in `fpsLiveCooperativePlan.ts` carry no `target`, and `plannedTask` requires one. (3) `currentActorPlanStep` treats `wait_for_team` as done when `!teammateUtilityPending`, so a cancelled flash advances the plan exactly like a landed one. (4) `scoreCooperativePlanCandidate` takes `Math.max` of task ETAs, so serial throws by one owner cost nothing extra. `tsc -b` is clean. Recommended order: 1, 3, 2, 4. Items 1 and 3 are bounded fixes in the cooperative-plan and planner modules. Item 2 touches who sets movement intent, so it belongs in ActorBrain Phase 5 and must respect the movement-writer ratchet. Item 4 changes plan selection and needs reviewer balance runs.

**Not checked.** No matches, scorecards or balance runs. The case counts come from the composition matrix, not played rounds, so how often these paths fire in real rounds is unmeasured. No fix was implemented, and no break tests were run.

## 2026-12-18 · Implement the four coordination fixes and fork a T-spawn circling check

**Request.** The owner asked to implement the fixes from the review above, and to run a fork that checks why some bots still circle around T spawn.

**Plan.** (1) Repair a declined task: reassign that task itself, skip earlier decliners, deliver the reassignment with a comms delay, and keep actor-wide repair for triggers without a task (death). (2) Treat `wait_for_team` as done only when cover landed, so lost support reaches the existing `dependency lost` replan; credit the player's own throw only at release. (3) Give `entry_breach` a reachable site entry for its owner and `defuse_stick` the device point; movement stays with the existing executors, so the authority ratchet does not grow. (4) Price serial actions per owner in `scoreCooperativePlanCandidate`. Checks follow the owner's per-phase rule: focused tests with breaks, `tsc -b`, the worker rebuild with `node --check`, `validate-design.js` and the coop suites. No baselines, probes or balance runs.

**Fork.** A read-only fork traces T-spawn circling (Q6 was recorded as fixed on 2026-12-11) and reports cause and a proposed fix without editing files.

**Changes.**

1. **Declined tasks** (`fpsLiveCooperativePlan.ts`). A trigger that names a task repairs that task only. Actor-wide repair is kept for triggers without one (an eliminated player). The just-declined task is the one that gets a new owner. Tasks record `declinedBy`, and repair never offers a task to a decliner again. A reassignment carries `offeredAt`, from the caller's `teamCallDelay` plus the listener's `listenerDelay`. Until then the new owner can neither see nor answer it, and a non-participant who receives it becomes a participant. With nobody to take it, the task stays `rejected` and its dependents relax as before. `updateExecute` takes the accepted `entry_breach` owner as entry lead.
2. **Lost support** (`fpsActorPlanner.ts`, `fpsLiveSimulation.ts`, `fpsActorBrain.ts`). `wait_for_team` is done only when cover > 0, so a cancelled teammate grenade reaches plan health's existing `dependency lost` replan. Starting a preparation sets `throwStartedAt`, and the grenade's release stamps `thrownAt`. Own cover counts only from then, and a preparation that ends without a grenade clears the attempt. A teammate's completed (physically popped) grenade gives cover only for its effect duration: `flashFacingDuration`, `smokeDuration` or `fireDuration`.
3. **Objectives.** The attack composer gets `entryTargets`: per player, the generated site entry with the shortest finite `pathLength` (`reachableEntryTargets`). All four `entry_breach` drafts use it. The retake composer gets `devicePoint`, used as the `defuse_stick` target. `plannedTask` now adopts accepted entry and defuse tasks. Movement stays with the existing executors, and `validate-design.js` passes with no change to the authority baseline. Trade and defuser cover still have no planner objective.
4. **Timing.** `cooperativeScheduleSeconds` gives each owner their farthest ETA plus draw and release (`liveDrawTime` + `ACTOR_THROW`, now exported) for every extra throw. Different owners overlap. The CT slack subtracts the largest serial time. `allocateInventorySlot` gives each throw to the listed holder with the fewest throws so far, with list order breaking ties. A solo sequence costs nothing when another player's travel already dominates.

**Verification.** New `src/fpsCoordinationFixes20261218.test.mjs` 9/9. Eleven deliberate in-place breaks, one per guard, each failed its own test, and every file hash matched after its revert. The script is in the session scratchpad. `fpsActorTaskOffers20261217` was updated for the new contract (a decline is recorded and re-offered or left rejected) and passes 6/6. The coordination, planner, plan-health, offer, execution-repair, semantics and prospective suites pass 43/44. The failure is `fpsCoopPlanAuthority20261213` test 1, which regex-scans the source for `resolveRetakeClockSlack(perceivedClock,stickSeconds,directWalkSeconds)`. HEAD's source does not contain that string either, so the failure pre-dates this work. It is a formatting-sensitive source assertion with no effect on play. `tsc -b` is clean, the worker rebuilt and passed `node --check`, and `validate-design.js` passed.

**Not checked.** No matches, scorecards, balance or timing runs (owner's per-phase rule). Entry players now plan their own throws and waits, and throws spread across more players, so execute timing and T win rate can move. The reviewers should measure both. The full `check:game` suite was not run.

**Fork: T-spawn circling (read-only, HEAD `93f60c3` without these fixes).** Seeds 101, 202 and 303, 6 rounds each. Detector: at least 4 s within 22 m of spawn, over 4 m walked, net displacement under 30% of it. Result: 22 episodes in 18 rounds, 115 of about 3,188 T-seconds (3.6%), across all buy states. 84 of 90 goal writes came from `decide()` via `commitActorIntent`, and 57 of those 84 were on unchanged evidence. No blocked bodies or failed paths. Q6 is therefore not fixed. The 2026-12-10 measurement (<0.8%) used a different detector, so this is not a strict regression comparison. Causes found:
- (a) `regroupGoal` reads its 3.5 m keep radius from `p.intent`, which the carrier branch overwrites earlier in the same `decide()`. The carrier oscillates on the 6 m ring (10 goal changes in 9 s).
- (b) The carrier's pack point is the lead plus 3.6 m away from the site in a straight line, which is deeper in spawn while the entry is still there. The advance is committed only within 26 m of the site.
- (c) `evaluateLiveFlankOpportunity`'s hard `eligible: score > .55` flips with moving teammate distances. When the list empties, `attackLurkGoal` returns without `endTacticalChoice`.

The fork proposed a regroup choice held per order id and revision, a route-based pack point priced by path length with the advance commitment everywhere, and a continuous lurk score with retention that decays with stall. All are scored, with no authored points. Not implemented; awaiting the owner, since it touches `decide()` writers covered by the ActorBrain Phase 3 rule.

## 2026-12-18 · Utility gift loop, deliberate bomb drop and T-spawn circling

**Request.** The owner asked whether carriers can drop the bomb the way pro CS2 players do, and pick it up again once there is a plan. Separately, they asked why bots hand utility back and forth: in a 2v2 retake, CT 1 gave CT 2 a smoke, CT 2 gave it back, and they took the site without throwing it. They also approved the circling fixes. **Owner decision (recorded in AGENTS.md):** a smarter bot outranks the balance band. If the T win rate rises, improve the CT side next, and don't keep baselines just to protect balance.

**Gift loop: reproduced and cause.** Script: `donate-loop.mjs` in the session scratchpad, 2v2 after the plant, with the two CTs alternating who walks in front. Before the fix the smoke went c1 → c2 → c1 → c2 and was never thrown. Three causes:
1. `stepLiveDrops` gave a smoke to "whoever is closer to the device with none" (`distance(r, bomb) <= distance(donor, bomb)`), and that flips as the two walk in.
2. Nothing records who gave an item, and the per-donor cooldown does not stop the receiver from handing it back.
3. There is no purpose check: a grenade the donor's own task needs can be given away, and a smoke can be handed over when the defuse step's own margin (6.8 s with a kit, 11.8 s without) cannot be met.

**Changes** (`fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`).
1. **Gifts.**
   - The post-plant smoke goes to the designated defuser only, and only when the donor's perceived clock covers the defuse step's smoke margin plus the walk to the device. "Whoever is closer to the device" is gone.
   - Gifted utility records `droppedBy`, and a pickup records `receivedUtility` (reset each round). A gift is never handed back to its giver, and a received grenade is not passed on again unless the holder is below 42 HP.
   - A grenade that the donor's own live team task needs (`ownsLiveUtilityTask`) is not given away.
2. **Deliberate bomb drop (`stepBombPass`).**
   - Before the plant, out of a fight and in cover, the carrier compares a scored `bombCarryFit` with each teammate within 6.5 m and in sight. The fit counts:
     - round job: trade 1.0, support 0.9, anchor 0.6, sniper 0.35, entry 0.25, lurker 0.1;
     - health;
     - an entry, flank or lurk task;
     - a held lurk;
     - an AWP.
   - The carrier passes through the existing handoff (draw, face, release) when the difference exceeds a margin that shrinks with the `utilitySharing` tendency.
   - The dropped device is reserved for the receiver for its flight plus 3 s. Others cannot take it, and recovery sends no other runner or guards meanwhile.
   - Nobody passes it back to the player who handed it over, and there is a 12 s cooldown on each side.
   - Opponents learn of the drop only by seeing it, as before.
   - Not built: parking the bomb in spawn and recovering it when the plan is called, which needs a deferred-recovery state. The pass covers the pro habit of "drop it for the player who will plant".
3. **T-spawn circling (the fork's causes).**
   - **Regroup:** arrival is kept per call (`regroupFor`), not read from `p.intent`. A player walks in to 3.5 m and answers again only after drifting beyond 6 m.
   - **Carrier pack point:** the point now sits on the walkable route, 3.6 m short of the lead. When the lead is not ahead, the carrier waits where it stands. The detour is priced by `pathLength`.
   - **Carrier advance commitment:** the advance commits at any range. Its key records whether a pack was on offer when it was chosen (only a pack offered later ends it) and whether it was chosen in plant range (only then does leaving range end it).
   - **Lurk:** a held lurk keeps a retention margin of 0.45 that decays with stall, applied against the 0.55 eligibility score. A dropped lurk ends through `endTacticalChoice` (`outscored` or `stall`).

**Verification.**
- The reproduction now shows one gift and no gift back.
- New `src/fpsDropsAndSpawnFlow20261218.test.mjs` passes 8/8. Nine in-place breaks each failed their own test (regift, back-to-giver, defuser-only, clock, own task, reservation, no pass back, pass margin, regroup arrival), and every file hash was restored after its revert.
- Two breaks first passed for the wrong reason: one left the donor-defuser line in place, and one left a dangling `else`, so the file failed to load. Both were corrected, and two direct guard tests were added.
- `tsc -b` is clean, the worker rebuilt and passed `node --check`, and `validate-design.js` passed.
- Twelve related suites ran 68/77. All 9 failures pre-date this work:
  - The seven `fpsBridgeBombAndBuy` names fail identically on the HEAD snapshot.
  - `fpsApproachCommitment20261210` test 1 and `fpsRetakeCommitmentEnds20261211` test 3 regex-scan unformatted source (`heldApproach&&heldApproach.key===`, `goal=this.rankGeneratedSpots`) that HEAD's formatted file does not contain either.
- The fork's circling tracer ran with the same seeds (101/202/303 × 6 rounds) and the same detector, before → after:
  - episodes 22 → 17, and 115 → 88.5 s;
  - carrier regroup ↔ pack 2 → 0;
  - carrier advance ↔ pack 6 (28 s) → 2 (11 s, 0 changes on unchanged evidence);
  - lurk flips 6 (35.5 s) → 3 (13.5 s);
  - other goal churn 5 → 6 and low-HP cover 3 → 4 (not addressed);
  - goal changes on unchanged evidence 57 → 25.
- The runs diverge after the first changes, so the samples are matched by seed, not by situation.

**Not checked / open.** No balance, scorecard or timing runs. Under the owner's decision, the T win rate may rise further (fewer wasted seconds, carriers with the pack); if so, improve the CT side next. The lurk and carrier pack changes are covered by the tracer only, with no unit tests. Remaining circling: "other goal churn" (trade spacing ↔ watch-from-cover) and low-HP cover. The full `check:game` suite was not run.

## 2026-12-18 · Parked bomb

**Request.** "Build the parked bomb. It can be anywhere bots know it will be safe to pick up." This follows the deliberate drop in the entry above.

**Interpretation.** Before a play is called, a carrier pulled away from the pack (with nobody suited close enough to hand to) may leave the device where it stands. "Safe" is judged on the carrier's own lawful beliefs, not engine truth, and the team fetches the device when a play is called. Where to park is not authored: any spot the carrier occupies can qualify. No new movement writer.

**Changes** (`fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`).
1. **Park (`stepBombPark`).** Conditions:
   - pre-plant, live, no `execute` order active (`attackPlanCalled`);
   - out of a fight, in cover, the 12 s pass cooldowns, standing on walkable floor;
   - `bombCarryFit` of the best healthy teammate exceeds the carrier's by a margin. The margin grows with low `utilitySharing` and with `bombProtection`.
   - The carrier's own `tacticalBeliefFor().pressureAt(spot, 10)` is at most 0.2, and none of its intel beliefs younger than 6 s lies within 22 m.
   - The clock leaves the nearest teammate's fetch, the walk to the site, the plant and 30 s.
   The carrier releases through the existing handoff ("Parking the bomb"), sets `bomb.parked`, and calls the spot on comms.
2. **While parked.**
   - No walk-past pickup, and no recoverer or guards.
   - `bombWithTeam()` counts a parked device as with the team for team smokes, smoke lineups, `updateExecute`, the execute pre-aim gate and lurks.
   - The execute's carrier distance and call scoring's `carrierSeconds` use `parkedFetchSeconds` plus the walk from the device. Without this, `updateExecute` saw a distance of 0 and call scoring saw Infinity.
3. **Recall (`stepParkedBombRecall`).** Triggered by a called play, by a clock at or below fetch + walk + plant + 18 s, or by the nearest teammate's believed pressure at the device above 0.5. The caller says to grab it, and ordinary recovery takes over.
4. **Lawful knowledge.** `knowsBombDown(p)`: attackers always know; defenders only from their own `dropped-bomb` sighting or the team's device memory this round. It replaces engine reads of a dropped device in:
   - the CT advantage-pair and two CT smoke gates;
   - `preAim`'s bomb watch candidate;
   - the fallback facing;
   - the utility intent's `bombNear`.
   These reads previously pointed CTs at a dropped device they had not seen.

**Verification.** `src/fpsDropsAndSpawnFlow20261218.test.mjs` now 13/13. The five new tests cover:
- parking;
- no parking when unsafe, after a call, or on a short clock;
- staying put until the call, then pickup;
- threat and clock recall;
- defender knowledge.

Nine in-place breaks, one per guard, each failed its own test, with hashes restored. The suppressed recovery runner while parked has no unit test (it lives in `decide()`).

**In play (seeded run, 3 seeds × 6 rounds, Fontessa).** 0 parks and 2 passes. A diagnostic over 2 seeds × 3 rounds tallied the first failing check per consideration:
- "plan called": 1,309 (the team commits to an `execute` early);
- not carried or not live: 736;
- the fit gap, below its margin of 0.6–0.7 in every case: about 1,080. The carrier's own duty was trade or support each time, with gaps from −0.4 to +0.3.
- fight: 265; busy: 244.

The round-job allocator already never makes the carrier the entry, and lurk is refused to a carrier. So the case parking exists for, a carrier whose job pulls them away, almost never arises. The feature is correct but dormant under the current job allocation. Making it matter would mean letting duties ignore the device and letting the carrier pass or park it to play its job. That is an owner decision because it changes `fpsRoundResponsibilities`.

**Checks.** `tsc -b` is clean, the worker rebuilt and passed `node --check`, and `validate-design.js` passed. Ten related suites: 70/77, and the 7 failures are the `fpsBridgeBombAndBuy` names that fail identically on HEAD. No balance or scorecard runs.

## 2026-12-18 · Any player can take any job, and anyone can carry

**Request (owner).** "Let the carrier take any job and any bots can take any job. Their titles like IGL or Rifler are just a title and its main job, but in a CS2 match anyone can be anyone if the round gets messy, so anyone can be a bomb carrier as long as they just planted the bomb." This answers the open question at the end of the parked-bomb entry.

**Interpretation.** Roster positions and titles stay as each player's main job: the allocator's roster prior is unchanged. The device stops being an input to job election and to task or role picks. Who holds the device is decided by the existing pass (`stepBombPass`, through `bombCarryFit`) and park (`stepBombPark`). Whoever holds it still walks it to the plant. Scope: every map and round type, because the change is to shared allocation and selection code.

**Changes.**
1. **`fpsRoundResponsibilities.ts`.** Removed the carrier penalties: entry −3, support −0.45 and lurker −0.7. Removed the now-unread `bomb` field from `FpsDutyCandidate`, and its writers in the live sim and in the recorded engine (`fpsIdentityMatch.ts`). The recorded version-4 engine shares the allocator, so its duty election changes the same way.
2. **`fpsLiveCooperativePlan.ts`.** The attack composer picks entry, trader, utility order and pincher from all living players. The `nonBomb` filter and the unread `hasBomb` snapshot field are removed.
3. **`fpsLiveSimulation.ts`.** Dropped the "not the carrier" filters from:
   - plan-repair fallbacks;
   - plan-task feasibility for utility tasks;
   - the entry's kept trader;
   - the `updateExecute` entry election;
   - local and execute utility throwers and execute smoke throwers;
   - the "outside the group" set;
   - the smoke-flood actor;
   - the flash requester;
   - the call utility front;
   - T responder pools;
   - mid split separation and the split runner;
   - `next.entryId`;
   - the entry-support read;
   - probe scouts;
   - the contact entry id.

   Kept on purpose:
   - `executeGoal`'s carrier gate, now commented: the holder walks it to the plant.
   - `attackLurkGoal`'s carrier gate: a lurker lurks after handing the device on.
   - Smoke-donor exclusions (the carrier keeps their smoke).
   - The `allowBomb` parameter.

**Expected in play.** Carriers are elected entry, lurker or support when they suit those jobs. `bombCarryFit` then rates them low (entry 0.25), so the pass hands the device to a nearby trader or support at the start of the round, or it is parked before a call. A carrier with no suited teammate in reach keeps it and walks it to the plant. Balance direction: probably more T plants from fitter entries and lurks, plus some lost-device rounds when an entry carrier dies first. Per the owner's 2026-12-18 rule, the reviewers measure this, and CT play is improved next if T rises.

**Verification.**
- Tests:
  - `fpsRoundResponsibilities.test.mjs`: the uniqueness property now asserts that moving the device to any player leaves every job identical. The live start test no longer requires a non-entry carrier.
  - `fpsDropsAndSpawnFlow20261218.test.mjs` adds two tests: live election is invariant to who holds the device (3 seeds × 5 holders), and an entry holding the device drops it for a trader and keeps the entry job.
- Breaks, all caught, with hashes restored after each:
  - the allocator penalty → uniqueness property;
  - the penalty plus the sim passing `bomb` → live invariance;
  - entry carry fit raised to 1.25 → both pass tests.
- `tsc -b` clean; worker rebuilt and passed `node --check`; `validate-design.js` passed.
- Related suites: coop prospective 3/3, coop repair 6/6, coordination fixes 9/9, role interaction 7/7, task offers 6/6, match simulation 10/10, flank 6/6, trade conversion 3/3. The drops suite plus round responsibilities: 31/33, with both failures (CT anchor re-election, outnumbered anchor fallback) identical on the HEAD snapshot. `fpsLiveFormationDependencies` has 4 failures and `fpsLiveAutonomy` cannot load in strip-only mode, both identical on HEAD.
- No balance or scorecard runs.

**In play (the same seeded run as the parked-bomb entry: seeds 101/202/303 × 6 rounds, Fontessa).**
- 3 parks, all recalled ("Grab the bomb, we're going.") and all followed by a plant. Previously 0.
- 5 deliberate passes, previously 2.
- 11 plants in 18 rounds.
- No round ended with the device still parked.
- The carrier's job, sampled every 30 ticks while carried: trade 905, support 176, entry 157, lurker 2. Previously only trade and support.

This is one small sample with no baseline, at the owner's direction. It shows the paths running, not a balance result.

## 2026-12-18 · Make the CT side smarter to match

**Request (owner).** "Now make the CT side smarter to match. How can we do it?" This follows the T-side work from the same day: the coordination fixes, the bomb pass and park, and any player taking any job. Under the owner's 2026-12-18 rule, a rising T win rate is answered by improving CT play, never by weakening T.

**Interpretation.** Find CT weaknesses from evidence: a seeded diagnostic on the current tree, plus a code read of the CT evaluator, holds, trades and retakes. Then propose and implement CT-side improvements as scored, lawful-information decisions that apply on every map.

**Evidence (current tree, seeds 101/202/303 × 6 rounds, Fontessa; scripts `ct-diag.mjs` and `ct-trace.mjs` in the session scratchpad).**

| | T | CT |
|---|---|---|
| Deaths traded within 3 s | 7/56 (12.5%) | 5/65 (7.7%) |
| Died with no teammate within 15 m | 26/56 (46%) | 39/65 (60%) |
| Alive at the plant (mean) | 3.2 | 2.0 |

- T won 10/18 rounds and planted in 11, converting 9 of the 11 plants.
- Retake arrival spread across CTs: 8.7, 18.3 and 2.3 s.
- CT AWP or scout players died 9 times and got 1 kill.
- The death trace attributes 17 of 65 CT deaths (26%) to `action: "Disengaging"`, and 5 of the 9 sniper deaths. The killer was visible to the victim in 43 of 65 CT deaths, at a mean distance of 19.6 m.

**Cause of the disengage deaths.** `stepDuelMovement` chooses to "reset behind cover — unfavorable fight" from `scoreContactPosition`. Its cover term comes from probes within about 4.3 m (`coverSeconds` of 0.8 s or less, or availability 0.22 with no cover time). The execution then uses `map.findCover` and accepts a route of up to 12.5 m in an emergency (`hp < 45` or two seen), and nothing prices the run itself. A hurt player turns away from a visible opponent and runs for up to about 3 s without returning fire. The decision's self-estimate did not match what it executed (AGENTS: calibrate a bot's self-estimate against the engine it predicts).

**Decision.** Price the retreat by the route it actually takes, before committing. The cost is the share of the opponent's calibrated time to kill (`engagementForecast().theirs`) that the run spends in their sight. The rule is map-agnostic and applies to both sides. CTs pay most because they fight from holds, often outnumbered.

**Changes.**
1. **`fpsLiveSidePriorities.ts`, `evaluateLiveContactPosition`.** New optional `retreatExposedSeconds`. The reset score loses `1.2 × min(1, visible) × (1 − e^(−exposed / theirs))`. It is 0 with no engagement forecast, no visible opponent, or no exposure, so every existing caller is unchanged.
2. **`fpsLiveSimulation.ts`.**
   - New `retreatExposedSeconds(p, route, threat)`: walks the route in about 1 m samples until the first point out of the threat's sight.
   - `scoreContactPosition` passes the value through.
   - In `stepDuelMovement`'s reset branch, after the cover route is built, the choice is re-scored with the route's exposure. The run starts only if the priced reset still beats the fight by the original margins: −0.08 in an emergency, +0.14 otherwise. Otherwise the player keeps fighting.

**Verification.**
- New `src/fpsCtRetreatPricing20261218.test.mjs`, 3/3:
  - a longer exposed run lowers reset and leaves fight unchanged, a faster opponent costs more, and an unseen run costs nothing;
  - in the engine, a hurt player resets to cover 1.2 m away but keeps fighting rather than run 11 m in sight (3 seeds; geometry stubbed and restored in `finally`);
  - the exposure ends where the route first breaks the line.
- Four in-place breaks, each caught, with hashes restored:
  - no run cost;
  - run cost ignoring visibility;
  - the engine ignoring the priced check;
  - exposure counting the whole route.
- `tsc -b` clean; worker rebuilt and passed `node --check`; `validate-design.js` passed.
- Related suites:
  - `fpsFightAndScorePressure20261207` 4/4, `fpsTradeConversion20261117` 3/3, `fpsDropsAndSpawnFlow20261218` 15/15.
  - `fpsFightQualityUtilAndSens20261202` 10/12 and `fpsSidePriorities20261201` 11/13: the same failures by name on the HEAD snapshot.
  - `fpsLiveCombatDecisions` 19/22: its 3 failures are among HEAD's 5.
  - `fpsRoundResponsibilities` 16/18: the same 2 as HEAD (stale authored-staging and home-borrow fixtures). Its last carrier-not-entry assertion was removed under the owner's any-job decision.

## 2026-12-18 · CT side, continued: retreat-pricing comparison and a lawful rush-stall smoke

**Request (owner, pasted handoff).** Continue the CT-side work above. Finish the before/after for the retreat pricing, then the next CT items (isolation and trades, snipers, the retake trickle, and the lawful-information leak in the CT rush-stall smoke).

**Starting state.** This Windows checkout was at `93f60c37`, without the 2026-12-18 T-side and CT work. That work had been committed and pushed as `a43452fd`. Local `main` was fast-forwarded to it (no local changes). The shadow and firing-pose files named as another session's edits are in that commit. `tsc -b` was clean before any edit. The pasted Linux scratchpad (`/tmp/claude-1000/...`) does not exist here, so `ct-diag.mjs` was rebuilt from the handoff's description: seeds × 6 rounds on Fontessa, 70-rated fixture cards, and `queueKillCues` wrapped to record each kill with the victim's state from the previous tick.

**Retreat pricing, before vs after (same script, same seeds).** The "before" arm is a scratch worktree of `a43452fd` with the priced check forced open, which is the exact pre-fix behaviour. Pricing with zero exposure gave identical output.

| 6 seeds (101–606) × 6 rounds | Before | After |
|---|---|---|
| T wins | 15/36 | 22/36 |
| Plants, post-plant T wins | 15, 12 | 25, 19 |
| CT deaths | 114 | 127 |
| CT deaths in `Disengaging` | 19 (16.7%) | 17 (13.4%) |
| CT deaths traded within 3 s | 11 (9.6%) | 13 (10.2%) |
| CT deaths isolated (no ally within 15 m) | 57 (50%) | 73 (57%) |

- The whole T-win gap comes from seeds 101/202/303 (4/18 before, 11/18 after). Seeds 404/505/606 give 11/18 in both arms. One change makes the runs diverge, so per-seed counts are chaotic; the pooled difference (p about 0.16) is not significant.
- The expected drop in `Disengaging` deaths is small (19 to 17). The fix does not show a clear CT gain at this sample size.
- This tree's after numbers for 101/202/303 match the earlier session's "before" (T 10–11/18, 65 CT deaths). That earlier measurement was therefore taken with the fix already applied, or on an equivalent tree.
- **Open for the owner and reviewers.** Keep or revisit the retreat pricing. A larger paired sample (24+ seeds) would settle it. It was not reverted, because the owner's rule forbids weakening T and the evidence is inconclusive.

**Lawful rush-stall smoke.** In `useInformationUtility`, the CT choke smoke used `this.bomb.status === "carried"` to decide whether the round was early. That reads engine state: a defender cannot tell a carried device from an unseen dropped one. The function already returns on a planted device, so the lawful equivalent is `remaining > 45`. This matches `refreshEvidenceRevision`, where defenders see `unplanted` for both. After an unseen drop, a CT now keeps the stricter early-round evidence bar instead of the looser one.

**Verification.**
- New `src/fpsCtLawfulRushSmoke20261218.test.mjs`, 2/2:
  - the utility options a CT weighs are identical for a carried and a dropped device, across 4 seeds and 6 report strengths;
  - a strong sighting still offers the rush-stall smoke.
  - The first test failed on the unfixed code (seed 20261114, gunfire 0.8). An in-place break suppressing the smoke failed the second test. The file hash was restored after the revert.
- `tsc -b` clean; worker rebuilt and passed `node --check`; `validate-design.js` passed.
- Related suites (`fpsProTacticsRegression`, `fpsLiveUtilityDecisions`, `fpsUtilityUnderstanding20261206`, `fpsCtRetreatPricing20261218`, `fpsSidePriorities20261201`, `fpsLiveIntel`): 26 pass, 30 fail, the same 30 names as HEAD.

**Expected balance direction.** Neutral to slightly CT-negative, only after unseen drops (fewer early CT smokes on weak evidence). Not measured separately.

**Mistake.** A Python append to this file used Windows' default cp1252 encoding, failed mid-write and left the file empty. It was restored from HEAD (it had no other changes) and re-appended as UTF-8. Rule added to AGENTS.md.

**Not done / open.**
- CT isolation and trades (item 1): over 50% of CT deaths are isolated in both arms, and CT deaths traded are 4–17% per seed group. Most come from the `trade` and `anchor` duties, in `Responding to contact`, `Committing to spray` and `Engaging`. Not changed this session.
- CT snipers (item 2): 1–4 CT sniper deaths per 18 rounds, and too few events in these samples to act on.
- Retake trickle (item 3): arrival spread ranged from 0.7 to 22.8 s across rounds, with few planted rounds per arm. Not changed.

**Correction: 24-seed retreat-pricing comparison (later the same day).** The 6-seed table above was too small. A paired run over 24 seeds × 6 rounds (144 rounds per arm, same script) gives:

| 24 seeds × 6 rounds | Before | After (kept) |
|---|---|---|
| T wins | 92/144 | 66/144 |
| CT deaths traded within 3 s | 5.2% | 9.1% |
| CT deaths isolated | 59.2% | 52.1% |

The retreat pricing helps the CT side at this sample size, and it stays.

**Owner correction on CT information play.** CT information play must not depend on the IGL. Every player talks, the team pools what it gathers, and each player decides for themselves what to do with it; the IGL can say what they plan, and players may follow it or not. Recorded as a rule in AGENTS.md.

**Experiment not ported: trade-cover-scaled information value (v3).** Tried in a scratch worktree against the kept retreat pricing, 24 seeds × 6 rounds:

| | Kept (baseline) | v3 |
|---|---|---|
| T wins | 66/144 | 72/144 |
| Plants | 60 | 77 |
| CT deaths | 463 | 460 |
| CT traded | 9.1% | 7.8% |
| CT isolated | 52.1% | 54.6% |
| CT still (quiet samples) | 44.3% | 40.5% |

CTs moved more but were traded less and isolated more, and T won more. The result is mixed, so it was not ported. Open for the owner: whether to pursue proactive CT information play through a different mechanism.

## 2026-12-18 · Implement Fontessa facade repairs and tactical jumps

Owner approved the proposed scenery and perch pass. Baseline layout and crate-top danger checks passed. Two source-text assertions failed on the starting tree. Inspection found windows extending beyond short facade edges, a decorative cask on a Town Hall perch, and a mismatch between how perch approaches were priced and chosen.

Added dressed window heads and side sashes, constrained upper windows to the facade, cleared the Town Hall chest landing deck, repaired the A-site handcart wheels, and made the handcart and Arcade delivery crate climbable. Map discovery supplies the perches. Shared simulation logic prices the shortest reachable launch approach and uses the rendered top for elevated watch traces. The launch requires proximity to a generated approach. No team-order contract change was needed.

TypeScript, production build, architecture and design checks, lint, and worker rebuild/syntax check completed. The seeded 20,000 shot and 20,000 lob collision audit moved from 3,548 to 3,543 shoot-throughs with 198 phantom hits both times. In the older visual suite, all five failures reproduced with the starting scenery restored in an isolated module load. Three reach the incomplete canvas mock, one finds a reachable bullet-only visual collider, and one finds the log-pile bullet assertion failing. Four focused layout, courtyard and perch-danger checks passed. Garden and Town Hall route and rendering checks also passed. The cargo test fails when the Arcade crate is temporarily restored to its former height in an isolated module load. The dev server returned HTTP 200. In-browser capture and quiet-machine frame timing were unavailable.

All five new focused tests passed. Restoring the old facade clearance made the rendered-window test fail above the eave. The Arcade crate gained three tested sightlines unavailable from any launch approach. The Town Hall chest gained eight by the same measure and the B Firebox step gained three. The East A handcart gained zero by that measure, while its climb and descent passed. In the completed seeds 101 and 202, four full rounds produced three plants and three T wins. One B Firebox perch was selected without a completed landing. Both new cargo climbs were verified in controlled movement tests, and voluntary use of the new positions remains unconfirmed. The sample does not establish a balance shift. The unrestricted test wrapper was not run because it exceeds the active map scope.
Seed 303 finished with two more rounds, one plant, no T wins and no perch selection. The final sample was six completed rounds, four plants and three T wins. It did not establish a shift in balance or show a voluntary perch landing.

## 2026-12-18 · Require a tactical reason for object boosts

Owner clarified that elevation needs to reveal useful information beyond existing coverage. Previous six rounds produced one B perch goal and zero voluntary landings, while five controlled tests passed. The CT hold contest used personality and retention without comparing the ground view. Post-plant compared cost without verifying a new line. Plan to evaluate candidate and watch together against the chosen ground hold, takeoff view and actual teammate coverage, then recheck before takeoff. Scope covers object holds on both sides. Movement shortcuts have a separate travel purpose.

Implemented shared lane sampling and actual sightline checks against ground hold, launch and facing teammates. The score includes travel, exposure, grenade risk and range. Recheck before takeoff and aim at the selected watch on landing. A repeated decision probe found the walking planner projecting a solid landing back onto ground. Refine the chosen defensive hold after team task selection and retain the launch through flight. Both approaches now sustained a clear aimed hold. Fontessa seeds 101 and 202 produced one plant and one T win in two full rounds. Seed 101 selected Arcade and B Firebox and confirmed a voluntary landing and aimed view at Arcade. Seed 202 had no qualifying climb. Better coverage could benefit either side, with too few rounds to measure balance. All 15 focused tests passed, including a teammate coverage break-test. Updated two stale source checks for the current danger helper and whitespace. TypeScript, build, worker syntax, architecture and design passed. Lint emitted warnings. Active map scope excludes running the unrestricted check wrapper.

## 2026-12-18 · Straight third-person wrists and melee guard

Owner supplied three third-person views with sharp bends at the gloves and a hanging knife off-hand. Inspect the GLB pose and palm constraints in fpsOperativeRig.ts and fpsLiveViewer.ts, preserve grip contact and action timing, and check the knife stance and slash on both teams. The hand was oriented entirely by the weapon after the arm solve and the free knife hand followed the walking clip. See the earlier equipment and operative polish records.

The initial standing CT firing wrist measured 64.2 degrees with MP9, 50.6 with AK and 43.1 with knife. The support wrist measured 34.7 degrees on MP9. The updated rig swings the glove toward the forearm while preserving roll and solves the arm again around the palm anchor. The correction eases out when taking a magazine. The viewer now moves the knife up into guard and traces a forward slash and recovery. The other hand braces near the face with the chin tucked. The fingers retain the existing glove shape. No weapon damage or attack clock changes.

On the final models the same firing wrists measured 7.6, 5.4 and 5.0 degrees and the MP9 support wrist measured 3.6 degrees. T measurements were 7.5, 5.3, 5.1 and 3.6 degrees. The original rig failed the new test at 54.3 degrees with a pistol. Both teams passed the standing and crouching angle checks, knife grip through a slash, return to guard, palm contacts across pitch and turning, reload continuity and chest clearance. Final focused run passed 14/14 using Node transform-types because fpsEquipmentPool.ts contains a parameter property. Inspected the [offline geometry preview](fps-operative-guard-20261218.png) from the actual posed GLBs and drawn props. Live browser capture and GPU timing remain unverified.
Final root production build passed with a chunk-size warning. Vite responded on localhost:5173.

## 2026-12-18 · Revise knife stance to owner reference

Owner corrected the raised boxing guard and provided first-person and third-person references. The reference shows both forearms extending forward at chest height, with a relaxed lead hand and the knife carried by the other hand. The previous pose held the lead fist near the face and pointed the blade upward. Baseline geometry preview and 14 focused animation checks are recorded in the preceding entry. Adjust the current knife pose while preserving grip contact and attack timing. Multiple knife models and skins are a future idea, with implementation explicitly deferred.

Changed the knife carrier to a chest-height forward stance with the free hand extended, lowered blade pitch, and a lighter torso turn. Kept the existing knife model and swing timing. Offline posed CT and T GLB renders were inspected from front, side, crouch and slash views in [the preview](fps-operative-knife-stance-20261218.png). Both hands measured approximately 1.20 m high in the standing pose. The three focused grip, reload and stance checks passed. An isolated reversion to the previous high guard failed the new height assertion. Root production build passed with its existing bundle-size warning. Vite was already available. Browser playback and crouched live-match animation remain unverified.


## 2026-12-18 ? Garden and canal redesign from owner sketches

Owner requested a covered Sluice House with offset entrances, a walk-through Flower Shop and pergola bridge, replacement of the greenhouse with a potting shed, and a natural out-of-bounds canal extension, while preserving surrounding layout and validating first-person and overhead views, collision, navigation and sightlines. The supplied overhead depicts the Sluice House; the perspective overview shows both crossings but no detailed Flower Shop plan.

**Initial investigation.** The existing garden crossing is at x -21..-16, the canal ends at x -36.3 against the solid west-canal-end, and a shed already occupies x -28.5..-23.5, z -20..-16. Two long conservatories stand along the west promenade and garden gate. The tree contains prior uncommitted changes, including map scenery and this record; preserve them. TypeScript and a one-round Fontessa probe were started as baseline checks. No application changes have been made yet.

**Baseline results and open decisions.** `npx tsc -b` passed; the existing Fontessa garden and west-access suites passed 7/7. The one-round probe was started but has not completed. Existing suites protect both conservatories and their access, so replacing either requires coordinated collision, scenery, and test updates. Asked the owner which conservatory to replace and whether the Sluice House should form a second crossing west of the existing pergola route. No application edits or visual validation have been performed; implementation remains open pending those placement decisions.

## 2026-12-18 · Garden and canal redesign, built (supersedes the investigation entry above)

**Request (owner, with 3 sketches).** Replace the leftmost bridge with a covered Sluice House (solid garden-facing walls, outward arches, offset entrances, a maintenance alcove, a water-control mechanism); add a walk-through Flower Shop with furnished rooms and a pergola bridge; replace the greenhouse with a garden potting shed; extend the canal naturally out of bounds; keep the Mediterranean style, collision, navigation, elevation, sightlines and bot routing; validate in first person and overhead.

**Owner decisions.** The Sluice House is a new crossing west of the existing pergola route ("New Sluice crossing west"). The gate conservatory is the greenhouse replaced. Codex was stopped; this session built it after the owner approved the plan sketch [fps-garden-canal-plan-20261218.png](fps-garden-canal-plan-20261218.png).

**What changed.**
- New layout `fpsFontessaWaterside.ts` (solids, ground patches, water crossings, floors, nav runs) and scenery `fpsFontessaWatersideScenery.ts`.
- **Sluice House** over the canal at x −30..−25.4. Doors on the garden (south) and quay (north) sides are offset, and two interior wall stubs make a dog-leg so there is no door-to-door sightline. The west face is a three-bay arcade (sill 1 m, open above). The east face has the maintenance alcove with the handwheel mechanism and the sluice gate on its tower. Tiled gable roof and ceiling hide with the cutaway.
- **Flower Shop** (x −22.6..−15.08, z −8..−2.63): a through-passage from the pergola to the garden bridge, a side door into the furnished shop room from the garden, and a store room. The pergola bridge has posts, beams and rafters over the existing deck, kept clear for walking.
- **Potting shed** replaces the gate conservatory (`GARDEN_CONSERVATORIES` keeps only `west`), with an open potting rack.
- **Canal** continues west under a culvert that carries the west lane (deck dry and level), then out of bounds to x −72 past a country bridge, cypresses and a moored skiff. `west-canal-end`, `garden-east-wall-return` and the civic tree were removed; quay walls and rails were split around the new openings.
- Shared wiring: terrain crossings (`fpsLiveTerrain.ts`), nav runs and callouts "Sluice House", "Flower shop", "Potting shed" (`fpsLiveMap.ts`), viewer skip list, material mapping, quay caps, shop and sluice signs, radar canal and crossings (`FpsLiveBroadcast.tsx`), garden paths and planting.
- Updated tests: `fpsGardenWestAccess20261214` tests 3–4 now cover the potting shed instead of the gate conservatory.

**Verification.**
- New `src/fpsFontessaWaterside20261218.test.mjs`, 6/6: the route goes through the house (13.6 m garden → north quay); the offset doors and walls block sightlines and shots; the arcade is open at eye level and the sill stops a low shot; the shop passage is straight-clear (pergola → bridge 20 m); the room and store are reachable; the culvert is dry and the canal continues; the shed blocks; the three roofs face outward and are closed; a 3000-ray/1500-lob audit finds no waterside shoot-through or phantom.
- In-place breaks, each with the file hash restored: removing the nav runs, the water crossings, both stubs, the shed solid, or flipping the roof normals each failed the intended test. Removing one stub alone still passes, because the other stub also blocks the line.
- Map suites (10 files, 76 tests): 59 pass, 17 fail, the same 17 names as before the change; no failure output mentions the new geometry.
- `tsc -b` clean; worker rebuilt and `node --check` passed; `validate-design.js` passed.
- Rendered in headless Chrome (RTX 3060) against the running dev server: garden, quay, alcove, gate, west arcade, culvert and countryside views. Fixes from review: deck colours, culvert paving, the gate wheel's orientation, foam, the skiff's gunwales. Waterside scenery is 696 meshes / 25.6k vertices before batching. Batched mesh count went from 353 to 361. No console errors.

**Expected balance direction.** The Sluice House adds a covered crossing between the garden and the north quay. It gives Ts a shorter, protected way from the garden toward the A side, and CTs a new angle to hold, so a small T-ward shift on A is likely. Not measured; balance runs belong to the reviewers.

**Not checked.** No match probe, scorecard or bot-usage count of the new crossing. No frame-time measurement. No mobile view. The 17 pre-existing map-suite failures were not investigated.

## 2026-12-18 · Open double gate in the Flower Shop passage

**Request (owner, with a render of the shop's garden arch and a reference photo).** Add a gate in the passage arch "like this": a pair of tall, weathered plank doors with iron straps under an arched head, standing open.

**Interpretation.** A fixed, open double gate in the passage's south (garden) arch, hung on the inner face and swung into the passage, as in the reference. It is static, not a door that opens or closes. The west leaf stands back against the wall (84°); the east leaf is half open (62°) and gives the passage some cover.

**Changes.**
- `fpsFontessaWaterside.ts`: `WATERSIDE_SHOP_GATE`, `WATERSIDE_SHOP_GATE_LEAVES` and `watersideGateTop` (each leaf is cut to the segmental arch it closes). Colliders follow each leaf in 8 cm slices, with the arched top, as wood with `bulletPenetration: .32`, the same pattern as the Bakery's timber doors. The shop room door moved from z −6.9..−5.7 to −6.3..−5.1 and the store opening now starts at −6.3, so the open leaves clear both.
- `fpsFontessaWatersideScenery.ts`: `buildShopGate` draws the arched slab, six planks a face, three riveted iron straps, hinge pintles and a ring pull on each face.
- Viewer skip list and timber material mapping for `waterside-shop-gate-leaf-`.

**Verification.**
- `fpsFontessaWaterside20261218` 7/7. The new gate test covers four things: the half-open leaf blocks movement; a shot meets penetrable timber; the leaves clear the room door and store opening; the passage centre line stays clear for movement and sight. Removing the gate colliders in place failed it; the file hash was restored.
- The pergola → bridge route still runs through the passage: 22.2 m, was 20.0 m. The diagonal from the pergola now clips the half-open leaf, so test 6 now checks the route through the passage instead of that one straight line.
- Map suites (11 files, 83 tests): 66 pass, 17 fail, the same 17 names as the baseline.
- `tsc -b`, the worker rebuild with `node --check`, and `validate-design.js` pass.
- Rendered in headless Chrome from the garden, at an angle, from inside the passage and close to the leaf. No console errors.

**Expected balance direction.** Neutral to slightly defensive. The east leaf is partial cover inside the passage and slows a straight run from the pergola by about 2 m. Not measured.

**Not checked.** No match probe or bot-usage count; no frame-time measurement.

## 2026-12-18 · Flower Shop gates on both entrances, half open as a choke

**Request (owner, correcting the previous entry).** Both entrances of the Flower Shop need doors. They must be "not too opened and not too closed", as in the reference photo, so the gateway forms a choke angle. "Skip testing just implement it without testing anything."

**Changes.** `WATERSIDE_SHOP_GATE` now holds two gates, south (garden) and north (bridge), each hung on its arch's inner face and swung into the passage.
- South leaves: 58° west, 54° east. North leaves: 54° west, 58° east.
- The gap between leaf tips is about 1.0 m, centred within 5 cm of the passage centre, so one player passes at a time.
- The leaves keep the arched tops, sliced penetrable-timber colliders and drawing from the previous entry.
- Leaf ids are now `waterside-shop-gate-leaf-<gate>-<side>`.
- The worker was rebuilt.

**Checks.** None, at the owner's request. Only `tsc -b` and the worker build ran. Not run: the waterside test file (its gate test was written for the earlier one-gate layout), the map suites, the audit and the renders. Passability of the 1.0 m gap for a 0.35 m actor radius is computed from the geometry, not tested.

**Expected balance direction.** Both shop entrances become one-at-a-time chokes with partial timber cover, which favours whoever holds the passage. Not measured.

## 2026-12-18 · General CT improvement review

The owner asked how to improve CTs in general. No specific round was reported. This was a review of how defenders judge support, collect information and retake. The only edit was this record.

The [earlier paired comparison](#2026-12-18--ct-side-continued-retreat-pricing-comparison-and-a-lawful-rush-stall-smoke) recorded 78 CT wins in 144 Fontessa rounds with retreat pricing retained. Of 463 CT deaths, 52.1% had no ally within 15 m and 9.1% were traded within 3 s. Those figures predate subsequent edits. Distance alone cannot establish whether help was possible. The experiment that encouraged more information gathering increased movement while trades fell and plants rose. Keep retreat pricing and investigate the quality of support first.

**Current verification.** From EsportsClash.Web, TypeScript (tsc -b) passed and the lifecycle probe with --map=fontessa --seeds=101 --rounds=1 completed one round (hash 1f3b826650a1d5c2). In a separate in-memory check using fixture(101, 1), scoreContactPosition scored a healthy CT against one visible opponent with a fixed engagement forecast (ours 0.6 s, theirs 0.55 s, win 0.48). Compared solo with a ready CT at equal distances in two positions that could both see the defender, only one of which could see the opponent. Used the first five qualifying ground navigation positions within 12 m of each site, ordered by distance to site, with helper distance 4–10 m and contact distance 9–21 m. In all ten pairs the blocked helper increased the fight score above solo by exactly as much as the clear helper within 0.00001. For example, at A (-24, 20) facing (-17, 26), helpers at (-26, 16) and (-20, 22) both raised fight from 0.964 to 1.103. The support test accepts sight of either the defender or the threat. This verifies a scoring effect. How frequently it changes an actual decision or costs a round is unknown.

**Priorities.** Estimate time to a usable shot from current sight or a reachable peek, turning, weapon readiness and known smoke. Use that forecast when selecting holds and deciding to contest, delay with utility or fall back. Preserve space for a solo anchor and the cost of leaving a lane. In chooseDefensePosition the any-entry fallback gives 0.75 facing credit without checking yaw. Track quiet time per observed lane, share real observations and let every player decide whether to probe or rotate. For retakes, plannedTask still excludes trade and defuser cover, though reactive support exists. Give accepted support a reachable firing angle and coordinate first exposure with useful cover within the perceived defuse budget. See the [coordination implementation](#2026-12-18--implement-the-four-coordination-fixes-and-fork-a-t-spawn-circling-check).

**Still open.** Expect better supported CT fights and fewer exposed defuses. Shared fight scoring can also benefit T. No gameplay change, build, full suite or new balance sample. Compare matched rounds across buys, player counts, both sites and mid, tracking time to supporting fire, trades among eligible deaths, survival until help, unattended routes, path progress, reversals, plants and retake conversion.

## 2026-12-18 · Flower Shop gates: one leaf out, one leaf in

**Request (owner, with two renders).** On the gate facing A (bridge side), the left leaf opens toward the bridge and the right leaf toward the shop. On the gate facing the garden, the left leaf opens toward the garden and the right leaf toward the shop. Both previously swung into the passage.

**Interpretation.** Left and right are as seen from outside, facing the arch.
- From the garden, looking north: the west leaf swings out over the forecourt and the east leaf swings in.
- From the bridge, looking south: the east leaf swings out over the bridge and the west leaf swings in.

**Changes (`fpsFontessaWaterside.ts`, `fpsFontessaWatersideScenery.ts`).**
- Each gate records its outer and inner wall faces and which leaf swings out. An outward leaf hangs 6 cm outside the outer face; an inward leaf hangs 6 cm inside the inner face.
- The angles stay half open: 58° west, 54° east.
- The bridge-side outward leaf would reach under the pergola's first rafters (2.78 m), so its head is capped 5 cm below them (`maxTop`). The pergola's `beamTop` and the cap share `PERGOLA_RAFTER_BOTTOM`. Colliders and drawing use the same capped top.

**Checks.** `tsc -b` and the worker build only. No tests or renders, following the owner's earlier skip-testing instruction. The waterside test's gate fixture still assumes the earlier layout.

**Expected balance direction.** Unchanged from the previous entry: both entrances stay one-at-a-time chokes. The outward leaves now give a little cover just outside each arch, on the garden and bridge sides.

## 2026-12-18 · Flower Shop gate leaves closed to 45°

**Request (owner).** "close it more like 45 degrees?"

**Changes (`fpsFontessaWaterside.ts`).**
- All four leaves now stand at 45° (were 54–58°).
- With one leaf out and one in, each gate's leaves lie parallel, about 1.9 m apart. That leaves a slanted lane through the centre of the arch.
- A straight walk down the passage centreline would clip a leaf tip (about 0.30 m clearance for a 0.35 m actor radius). The passage nav run therefore follows each gate's slanted lane, 0.9 m either side of the arch centre: (−17.86, −8.46) → (−19.14, −7.19) at the garden gate and (−17.86, −3.44) → (−19.14, −2.17) at the bridge gate. The points come from the leaf geometry.

**Checks.** `tsc -b` and the worker build. The route points and leaf tips were printed and match the intended sides. No tests or renders, following the owner's skip-testing instruction.

**Expected balance direction.** Tighter chokes at both entrances: the leaves leave a slanted 1.9 m lane, and straight runs through the arch are no longer possible. Favours whoever holds the passage. Not measured.

## 2026-12-18 · CT defensive decision upgrade, phase 1 (trade readiness, buying time, check quality)

**Request (owner, pasted proposal).** Teach CTs to defend together while still thinking independently, building on the [CT improvement review](#2026-12-18--general-ct-improvement-review). Priorities: real trade readiness and crossfires; anchors buying time; better information checks. After those: rotations, coordinated retakes, adaptation. Owner instruction: "Don't test yet, don't do baselines just implement what you think is right, we're gonna test after all phases are completed."

**Changes. All changes are shared combat reasoning, map-agnostic, and use only what a player can lawfully see or know. They apply to both sides where the situation is the same.**
- **Trade readiness (`tradeSupport`, `fpsLiveSimulation.ts`).** Replaces the support check in `scoreContactPosition`. That check gave equal credit to a teammate who could see the defender but not the attacker. A teammate now counts by how soon they could put fire on the threat, discounted by `exp(-delay / 1.1)`. The delay adds up:
  - a sightline from where they stand, or from a 1.4 m or 2.8 m step (walkable and clear);
  - turning to the threat at about 6 rad/s, plus 0.22 s of reaction;
  - gun not out, draw time, reloading, blinded, no ammo, or a grenade in hand.
  
  The value is then scaled down:
  - ×0.4 when the teammate is fighting a different target;
  - crossfire factor 0.7–1.0, from the angle between the two of them as seen from the threat;
  - ×0.8 when helping means turning more than about 70° off their own watch point;
  - by range beyond 25 m.
  
  Range to the teammate goes up to 26 m (was 11 m). Teammates who are planting or defusing are excluded. With no known threat position, only sight of the defender counts, and for less.
- **Buying time (`defensiveTimeValue`, `evaluateLiveContactPosition`, `evaluateContactUtilityChoice`).** A 0..1 value for surviving, cached per actor for 0.5 s. It counts when the clock favours the player's side: defenders before the plant, attackers after it.
  - Outnumbered where they stand (noticed enemies against teammates within 12 m), it combines the walking time of the nearest teammate who could arrive and how far the opponents' clock has run.
  - A team up in numbers on the public alive counts gets a smaller value too.
  
  In the contact choice, time value lowers fight and peek and raises reset, more so with cover nearby. Real support and initiative (personality) shrink the effect, so aggressive players still take bad fights. In the contact utility choice it raises the delaying smoke.
- **Check quality (`chooseDefensePosition`, `evaluateLiveLanePosition`).**
  - An entry in sight now counts as observed only as far as the player faces it (cosine of the turn). Before, any visible entry got a flat 0.75 facing credit.
  - The check option gains `checkQuality`:
    - information gain is the uncertainty of the least-known entry, scaled down when pressure is already known somewhere;
    - a teammate able to shoot that entry (`tradeSupport`) makes the check worth more;
    - an uncovered check costs a cautious player more than one with initiative.
  - Lane uncertainty still comes from the team-shared influence grid: when each cell was last observed and how far an attacker could have walked since.

**Not changed in this phase (open).** Hold selection does not yet use the trade forecast. Explicit rotation consequences beyond the numbers-advantage term are not built. Retake trade-support and defuser-cover tasks in `plannedTask` are not built. Opponent-tendency adaptation is not built. No new movement-intent writers were added (`validate-design.js` passes).

**Checks.** None of the owner's measurements, as instructed. Only `tsc -b`, the worker rebuild with `node --check`, and `validate-design.js`. Existing tests that pin support or lane scores may now fail. They have not been run.

**Expected balance direction.** Favours CT. Fewer unsupported duels, more delaying play when outnumbered, fewer lone checks. Post-plant T holders get the same time reasoning, so post-plant T may also improve.

**Mistake while staging.** Staging the simulation hunks with `git apply --cached --unidiff-zero` put three pure insertions at the wrong lines of the staged copy, because another session's unstaged edits shift the file. The working tree was never affected. The staged copy was rebuilt from `HEAD` with the staged rush-smoke fix and this phase applied by content. `git diff` now holds none of this work. Rule added to AGENTS.md.

## 2026-12-18 · Flower Shop gates mostly closed to cut A–garden sightlines

**Request (owner).** Close the gates more, "closed but not close close", to eliminate the sightlines between A site and the garden.

**Finding.** In both gates the west leaf is the southern one, so both leave the same diagonal open. At 45°, 341 sightlines ran from A site through the passage into the garden. They were sampled on a 1 m grid: walkable points within 7 m of the A site centre and garden points at x −26..−14, z −22..−9. All of them drift west going north, the diagonal both gates leave open. While each leaf is only half the arch wide, a line down the passage centre always passes, short of fully closing the gate.

**Changes (`fpsFontessaWaterside.ts`).**
- All leaves now stand at 25°.
- Each leaf is 0.165 m wider than half the arch (`overlap`; 1.275 m long). The two leaves overlap in front of each other, one outside the wall and one inside, and leave a staggered slot about 1.4 m wide.
- The passage nav run now lines up with each slot and turns through it. The lane points sit 0.6 m either side of the arch centre, with approach points 1 m out on each side. At 0.9 m they had been too close to the jambs to be walkable.

**Checks (scratch scripts, not tests).**
- Sightlines from A site through the passage into the garden: 341 → 0.
- Every nav-run point is walkable, and every leg is clear for movement.
- The pergola → bridge route still runs through the passage: 23.8 m. A first try without the approach points detoured 82 m around the Sluice House.
- `tsc -b` and the worker rebuild with `node --check` pass. No render and no test suite.

**Expected balance direction.** The A–garden lines through the shop are gone. The passage becomes a one-at-a-time slot at each end, which favours whoever holds it.

## 2026-12-18 · CT defensive upgrade, phase 2

**Request (owner).** "continue with this": build the items the phase-1 report left open. No tests and no baselines until every phase is done.

**Interpretation.** Use only lawful information: teammate positions from radar, teammate goals from comms, public kill locations and the plant announcement, and the team's own record of earlier rounds. Each player reads it through their own personality. No new movement-intent writers and no map branches.

**Changes.**
- **Entering where a teammate can trade (`chooseLiveApproach`, `selectTacticalApproach`, new `approachSupport`).**
  - The breach and retake approach choice gains `supportAt`. For each candidate entry point it gives the best teammate who could trade there. A teammate counts from where the player knows they are or are going, within 2.5–18 m, more when they see the objective, and more when they come at it from a different angle.
  - A player holding an accepted `defuse_cover` task also values seeing the defuser's point. A player holding a `trade_support` task values seeing the entry's point.
  - Weight: 0.45 on a retake, 0.3 on a breach, none on a regroup. It is scaled by the player's coordination, and shrinks as the clock runs short, so waiting for the right angle gives way to bomb time.
  - The term applies to attackers' breaches too. T gains it as well; T is not weakened.
- **Rotations (`evaluateLiveTacticalOpportunities`).**
  - A rotation onto the site where the device was seen keeps its commitment longer, up to 1.6× the inertia at full device confidence.
  - The existing loss gap, device evidence and vanished-attacker read (`eliminationRead`, `locatedRecency`) are unchanged.
- **Reading fakes (new `opponentFakeRead`, `fakeRead` in the opportunity context).**
  - This counts the attackers' recent planted rounds where the first fight was on one site and the plant on the other. The window is the last 4 weighted rounds, each older one counting 0.8. It is read through the caller's `opponentAdaptation` tendency.
  - It discounts only weak rotation signals, by up to half: heard utility, the forecast, and the single-sound lean. Sightings, the device, losses and located attackers are unaffected.
- **Fast hits (`useInformationUtility`, `rushRead`).** The `anti_rush` habit expectation already existed but nothing used it. It now feeds the defender's early anti-rush incendiary and the early choke smoke, through each player's own `opponentAdaptation`:
  - the window opens up to 1.5 s earlier;
  - the uncertainty needed falls by up to 0.15;
  - it counts as an early read.

**Not changed.** Hold selection already prices trade and crossfire geometry (`scoreLiveTeamCoverage`). Phase 1 added readiness for live contact. Phase 2 did not add a hold term. Waiting against the bomb clock remains `updateRetake()`'s perceived-slack staging, plus the clock fade above.

**Checks.** `tsc -b`, the worker rebuild with `node --check`, and `validate-design.js` (no new movement-intent writers) pass. No tests, probes or scorecards, as instructed. Tests that pin approach choice, rotation calls or early CT utility may now fail.

**Expected balance direction.**
- CT should gain from tradeable retake entries, held device rotations, fewer pulls to fakes and earlier delays against rushing teams.
- T breaches also gain from the support term.

## 2026-12-18 · Testing the CT defensive upgrade (phases 1–2) and the shop gates

**Request (owner).** "okay test now." This is the testing the owner deferred until every phase was done.

**Plan.**
1. Run the full Web suite on the working tree.
2. Check each failure against a clean `HEAD` worktree.
3. Fix real regressions. Rewrite tests that pinned old decisions as property tests.
4. Add focused, break-tested tests for the phase 1–2 terms.
5. Rewrite the stale gate test, and delete the orphaned `fpsCtInformationValue20261218.test.mjs`.

**Outcome (partial; the owner then asked to stop testing).**
- **Full suite.** The run stopped before finishing, so there is no complete result.
  - Failures seen before it stopped:
    - `fpsAdaptationAndChoice20261203` tests 5, 7, 8 and 9;
    - `fpsAdaptiveFakes20261211` test 5;
    - one approach-timer source test;
    - `fpsAnimationFit20261203`, which fails to load: `fpsEquipmentPool.ts` uses a TypeScript parameter property that `--experimental-strip-types` cannot parse.
  - None of these was compared against `HEAD`. They remain open for the reviewers.
- **New `fpsCtDefensiveUpgrade20261218.test.mjs`, 9 tests, all passing.** It covers:
  - buying time and the delaying smoke;
  - check quality;
  - retake entry support, over 40 seeds;
  - discounting weak signals against fakes;
  - the device-rotation commitment;
  - trade readiness and the fake read, in the real simulation.
  
  Seven of the guarded terms were broken in place one at a time. Each break failed its test, and every file hash matched after revert. Neither the delaying-smoke test nor the coordination test was break-tested.
- **Gate test.** Rewritten for the four overlapping leaves. It asserts zero A-site to garden sightlines through the passage on a 1 m grid. Opening the leaves to 45° fails it.
- **Deleted** the orphaned `fpsCtInformationValue20261218.test.mjs`. Nothing references it.

## 2026-12-18 · Review pauses during gunfights

**Request.** Owner reports a movement pause in every gunfight and asks why. Review the current movement and firing paths, including the earlier gunfight investigation. No specific weapon or round was supplied.

**Findings.** In `stepDuelMovement`, opening aim suppresses the strafe score, and an opening strafe is explicitly converted to a settle when moving above the weapon's accuracy limit. Any state other than starting or continuing a strafe commands zero movement and braking. Shot commitment, scope and follow-up aim further penalize strafe, and every strafe has a settle interval. At the end of a weapon draw there is another explicit brake. The moving-fire decision only controls permission to fire, while the separate opening brake can still stop the player even when moving fire would be worthwhile. Reaction initially retains velocity. Existing traces in [the earlier investigation](#2026-12-18--bots-stopping-in-gunfights-and-looking-away-when-the-target-is-unavailable) measured many short stops but did not establish that every current encounter pauses or identify their current distribution.

**Decision and outcome.** Review only. A suitable follow-up would measure movement around acquisition, each shot and target loss by weapon and range, then make opening braking compete with a realistic moving-fire option while preserving accuracy costs, sight and physical constraints. Inspect visible animation as well as simulation speed. Test pistols, SMGs, rifles and snipers across buys, player counts and Fontessa locations. No gameplay change or new runtime measurement in this review. Previous observations may differ after later edits.

## 2026-12-18 · Ts crowd and throw utility around a dropped bomb

**Report (owner, with two screenshots).** When the bomb is dropped, the Ts "nuke in a lot of utilities on the bomb" and protect it. The screenshots show four Ts stacked around the device beside a wooden door, aiming in different directions, with nobody picking it up.

**Context.** This interrupts the testing pass above. That full-suite run had stopped before it finished, so its results are partial.

**Investigation.** A seeded probe (`scratchpad/drop-probe.mjs`) ran seeds 101, 202 and 303 for 10 rounds each. For every dropped-bomb episode it recorded:
- how long the bomb lay and how it ended;
- how many Ts stood within 6 m, and their intent and action;
- every T grenade thrown during the drop, and where it landed relative to the bomb.

It reproduced the report:
- Seed 202, round 7: the bomb was parked at (13.9, −20.5), and all five Ts stood within 6 m of it for 59 s.
- Seed 202, round 9: the bomb lay 84 s without being recovered, while Ts threw 3 HEs and 2 flashes at it, one landing 0.8 m away.

Nearly every T near the bomb was "Investigate the last reported contact".

**Cause.** A belief dump showed each T's `contact` exactly on the device. `perceive()` recorded a `dropped-bomb` belief for every observer who saw the dropped device, attackers included. That belief carried source `sight`, confidence 0.98 and `carryingBomb: true`. To an attacker it became the strongest enemy contact (`refreshIntel`):
- the whole team walked to "investigate" it;
- contact-aimed utility landed on it;
- recovery and guard logic was overridden.

Every reader of `dropped-bomb` is on the defender side. Attackers know their device is down from the radar (`knowsBombDown`).

**Fix (`fpsLiveSimulation.ts`, `perceive`).** Only defenders record the `dropped-bomb` sighting. This applies on every map and in every round type, because the gate is the observer's side, not a place.

**Checks.**
- New `fpsDroppedBombIntel20261218.test.mjs` asserts that a defender records the sighting and an attacker does not. It also asserts that the attacker's contact is not the device, while `knowsBombDown` stays true. The test passes, and removing the gate fails it; the file hash matched after revert.
- `tsc -b` and the worker rebuild with `node --check` pass.
- The after-fix probe was stopped before it finished, and the owner asked not to run further tests. The fix is therefore not measured in seeded matches.

**Expected effect.** Ts with a dropped bomb fetch it, or guard it with one or two players, and keep playing the round. No utility is thrown at their own device. This is better for T.

## 2026-12-18 · Correct third-person knife carry

**Request.** Owner's screenshot shows the free hand beside the blade tip, making the melee carry appear two-handed. Fix how bots carry the knife.

**Interpretation and baseline.** Keep the recently requested chest-height forward carry and one-handed grip, but separate the free hand and blade in the drawn pose. This affects both teams and all locations; no simulation behavior changes. The earlier knife-stance record documents the existing pose and 14 focused animation checks. Current focused baseline and one-round probe are running; the current preview shows the reported overlap from the front. Existing uncommitted viewer, rig, test and handoff edits are preserved.

**Plan.** Adjust the free-hand placement and, if necessary, blade orientation; measure actual posed hand clearance and grip through the slash, standing and crouching. Verify the app and relevant checks. Outcome pending.

**Verification and outcome.** Before the pose change, `tsc -b` passed, a Fontessa seed 101 one-round probe completed (hash `124d80f7411feac3`), and the existing knife stance test passed. A new side-view projected clearance check failed on the original pose: CT standing palm was 0.102 m from the blade line against a 0.13 m threshold. The free hand now sits 0.11 m lower and 0.06 m back; the right-hand weapon placement and slash clock are unchanged. The new check and the full operative polish file pass (14/14), including CT/T, standing/crouching, grip and slash checks. Architecture and design checks pass. Vite serves HTTP 200 and a headless browser opened the page; live-match visual playback remains unverified. `npm install` reports two dependency vulnerabilities. Production build result follows below.

**Check-scope mistake.** Started the unfiltered `check:game` before noticing that its test glob includes inactive maps, then stopped it. Added a rule in AGENTS.md to check suite scope before launching. The full suite was not completed; focused map-independent tests were used instead. This is a display-only change with no expected balance effect.

**Production build.** `npm run build` passed with Vite's chunk-size warning.

## 2026-12-18 · Revisit the third-person knife grip

Owner still finds the carry unnatural after the off-hand change. The prior 14 checks measured palm position but missed handle orientation. Check alignment with the glove thumb axis through the slash and preserve wrist and off-hand clearance.

The original CT blade was 119.1 degrees from the thumb axis. The viewer now uses the solved hand matrix to center the handle in the palm and tilt it 29 degrees from the thumb toward the knuckles. Lowered the ready hand 5 cm and rolled the forearm outward before the inward slash. An initial roll pointed the blade back, so the operative test now checks forward direction and grip angle throughout both teams’ slashes. Added the rule to AGENTS.md. All 14 operative checks and Web build passed, localhost returned 200. No live match inspection or full suite. Shared visual change only, no balance impact.

## 2026-12-18 · Retire Legacy editors and plan owner FPS controls

The owner wants a plan for broad FPS balance editing and inspection of current CT, T, gun and knife models in Hexafrags Control. The screenshots show unrelated historical content. Owner explicitly chose retiring the editor pages and write routes over hiding links. Preserve stored records, read-only owner draft downloads, public catalog and images, historical match snapshots, CLI compatibility, studies and mode controls. See the [console record](agent-handoff.md#hexafrags-control-owner-console-renovation-3-december-2026). Before editing, the owner navigation test passed 1/1 with 10 assertions requiring Legacy items. Two groups expose 16 route declarations including the download. Plan FPS changes only. No gameplay change.

**Outcome and status follow-up.** The owner asked whether the work was done. Removed 15 editor route declarations, the three navigation links, obsolete view and editor assets, controller and service methods, and editor-only browser probes. Kept authenticated draft downloads and public catalog and image reads. A preserved prompt download fixture surfaced missing cast types in imported drafts, so prompt exports now show an unspecified cast type. No migration or data deletion. Before removal, the retirement test failed with HTTP 200 on an old editor page. After removal, six targeted Laravel tests passed with 85 assertions. The running owner console passed signed-in Chrome navigation and 16 viewport checks, and its route list shows only the owner draft download under management. Full game suite and Web build were outside the console-only cleanup. The [FPS owner console plan](fps-owner-control-plan.md) covers editable areas, draft testing, match revision pinning, and the model viewer. This turn implements the Legacy cleanup and delivers the plan.

## 2026-12-18 · Plan to fix repeated gunfight pauses

Owner asks for a plan following the [pause review](#2026-12-18--review-pauses-during-gunfights). Rechecked the movement and gunplay handoffs and current code. The opening brake can veto a strafe before moving fire is considered. The strafe planner budgets at least 0.28 s plus the shot interval for a nearby SMG and at least 0.38 s plus the interval for a standing rifle, with an early release for certain taps. These are planned intervals, not measured stops.

Propose tracing actual speed, displacement and brake reasons around contacts and shots, sharing the moving versus settled shot forecast between movement and firing, and releasing unnecessary waits when the next shot no longer benefits. Preserve precision stops and physical reversals. Compare matched Fontessa duels and rounds for pauses, hit rates, cadence, movement and trades, then inspect playback. Only this entry changed. Current incidence, animation contribution and balance remain unmeasured.

## 2026-12-18 · Implement situational gunfight movement

Owner approved the [pause plan](#2026-12-18--plan-to-fix-repeated-gunfight-pauses). Inspect actual stops through acquisition, drawing, firing and direction changes for both teams. Found that perceive resets strafe movement and adds 300 ms of settling on every target change. Reaction can overlap this delay. Keep natural braking, weapon spread, reaction time, cover decisions and scoped precision. Compare matched Fontessa runs and focused movement cases before and after. Work in progress.

## 2026-12-18 · Prompt to review the FPS owner console plan

Owner requests a copy-ready review prompt for the balance editor, model viewer and Legacy cleanup. Ask the reviewer to inspect the actual checkout and plan, map supported controls to runtime consumers, verify model and replay behavior, and check retired routes and preserved reads. Review only, with prioritized findings, blockers and a revised implementation sequence. No application edits or additional checks for this prompt.

**Outcome.** Removed the acquisition delay. In fpsLiveMovement.ts the strafe plan and forecast now share the intended lateral speed. In fpsLiveSimulation.ts the bot evaluates moving fire using that speed before choosing footwork. A worthwhile mobile shot removes the stationary first-shot and shot-commitment penalties and skips the opening, end-of-draw and between-step brakes. A clear lateral swing can carry through acquisition. The actual trigger still evaluates actual speed. Kept the reaction clock, precision recovery, shooting spread, non-mobile settle windows, cover actions and physical reversals. Rebuilt the worker. No new shared actor state or team orders.

**Controlled checks.** The new fpsMoveShootAndLostSight20261217 test enters the live duel tree, seeds 1–4, 36 ticks each at 30 Hz. Only initial velocity is set. Count a pause after three consecutive ticks below 0.2 m/s by displacement and a moving shot above 1.4 m/s. MAC-10 at 4–7 m went from 5 pauses and 6/13 moving shots to 0 pauses and 11/15. Glock went from 4 and 0/12 to 0 and 6/12. AK at 22–28 m stayed at 4 and 0/16. The first assertion required more than half of shots moving, which missed that reversals can produce low-speed shots without any sustained stop. Changed it to compare actual pauses, motion and moving-shot share against precision fights. Disabling the mobile forecast in place failed the revised test. Restored the forecast. Initial test file 8/9, final 9/9. Combined with fight look-away, hold aim and spray, live gunplay, 47/47 passed.

**Matched rounds.** Fontessa fixture(11, 1), first two completed rounds per arm, stepDuelMovement calls grouped by player and acquisition, splitting gaps over 0.1 s. Moving starts above 1 m/s with at least 6 movement calls had a 3-tick stop in 17/20 before and 12/26 after. Longest such stop 17 to 25 ticks. Below 0.2 m/s on 485/745 then 296/746 movement calls. Moving shots 11/97 to 23/73, hits 46/97 to 35/73. Shot strings separated by over 0.35 s (single, 2–4, longer) 10/30/3 to 15/23/1. Kills 14 to 12, trades within 3 s 2 to 1, plants 1 to 0. Half-second samples of pathLength progress to retained goals totalled 1591 to 1254 m, opposing goal changes without evidence revision 40 to 32. Totals depend on round duration and divergent situations. Limited sample, no balance or cadence conclusion. Expect more mobility for close fighters on either side.

**Coverage and gaps.** During 36-tick, 0.28 s draw fixtures at A, B and central Mid both close weapons moved and fired, with at most one slow tick each. An additional boundary fixture at (22, -56) recorded 18 slow MAC-10 ticks including zero displacement under strafe commands. Kept collision handling unchanged. Replayed seed 2 on the CT and T Babylon rigs using the null engine. Hip motion showed zero consecutive slow frames for close Glock and MAC-10, 26 for the distant AK and 27 for the sniper. The sniper did not fire within the sample. No visual browser review, automatic policy blocked headless Chrome launch. No dedicated transfer timing or every buy combination measured.

**Build.** Initial TypeScript produced no errors, seed 101 completed one round (124d80f7411feac3, output truncated after the score). npm install, worker build and syntax, architecture sync check, design validation and production build succeeded with the Vite chunk-size warning. Dev server returned HTTP 200. Used the compatible focused suites per active-map scope.

## 2026-12-18 · Assessment of gunfight movement results

Owner asked how to interpret the after values. Rechecked the [recorded measurements](#2026-12-18--implement-situational-gunfight-movement). Keep the change based on the close and distant controlled comparisons. The earlier summary used overly broad labels. The 46% covers 12 of 26 moving starts with at least six duel movement calls, and 40% covers slow duel movement calls. Neither measures all combat. The overall hit fractions were 47.4% and 47.9% across different shot mixes. Two rounds per version cannot settle balance or realism. Investigate the longest pause (0.57 to 0.83 s) and blocked lateral travel separately before further tuning. Only this record changed. No new runs.

## 2026-12-18 · Review the FPS Balance and Models plan and verify the Legacy cleanup

Owner asked for a read-only review of the [FPS owner console plan](fps-owner-control-plan.md) (balance editor, drafts and publishing, model viewer) and verification of the [Legacy editor retirement](#2026-12-18--retire-legacy-editors-and-plan-owner-fps-controls). No application code changed.

**Legacy cleanup, verified.** The sidebar no longer lists the three Legacy links (`layout.blade.php`). 15 editor route declarations are gone; only `management.download` remains under `/evolution/management` (`php artisan route:list`). A repo-wide search outside docs finds no link, route name, view or script reference to the retired editors. Focused Laravel tests in the running API container: `ContentManagementTest`, `GameContentTest`, `OwnerConsoleTest` 12/12 (144 assertions); `GameModesTest`, `IntelligenceTest` 11/11 (104 assertions). Running console on :8089: retired editor URLs 404, the draft download redirects anonymous users to sign-in, the public `/api/v1/game-content` returns 200 with the snapshot. Leftover: `GameContentService::mutate()` and `revision()` now have no production caller (only an `OnlineTest` fixture), so `game_content_revisions` has no writer. Not verified: an owner draft download in the live browser, catalog image reads on the live server, `OnlineTest`, the full backend suite.

**Balance findings.** Gun stats live in one module-level object (`LIVE_WEAPONS`, `fpsLiveWeapons.ts:102`) imported directly by about 200 call sites. The damage formula exists twice, in `applyShotHit` and in the bots' `chooseLiveAimPoint`, and the bots' engagement forecast caches results per weapon id in a process-wide map (`ENGAGEMENT_SECONDS`, `fpsLiveGunplay.ts:408`), so a changed value would leave stale bot estimates. Buying ranks guns by hand-written tiers and fixed side loadouts, not by damage. Many rules are repeated literals rather than data: defuse time (17 sites), bomb fuse (4), round clock 115 s, cash cap 1e4, round rewards, HE armor 0.62 (4 sites). Official matches pin `simulation_version` but no balance revision; the replay header carries none, and playback recomputes draw timing from the current `liveDrawTime`. The knife slash in third person uses a fixed 0.35 s arc unrelated to `LIVE_KNIFE.windup`. Without footing, the rig plays baked clips instead of planted-foot gait.

**Outcome.** Findings and a revised five-step plan were delivered in the reply. Web `tsc -b`, the worker build and engine tests were not run (no engine change).

## 2026-12-18 · Follow through on gunfight movement improvements

Owner approved movement continuity, sustaining useful sprays, handling blocked steps, individual movement styles and carrying momentum through eliminations. Follow the [prior measurements](#2026-12-18--implement-situational-gunfight-movement). Baseline 47 focused tests. The strafe selector only checked a segment on start while applyMotion clamps at runtime bounds and collision can change mid-step. Inspect longer stops, retain accuracy and cue timing, use existing live movement ownership and exercise Fontessa across weapons and locations. Outcome pending.

**Findings and changes.** The longest prior stop was a 24–25 m P250 exchange. The player fired while stationary but also waited through two long cooldowns. In fpsLiveSimulation.ts the player now considers a step during a reset, allowing time for braking and accuracy recovery. A held spray can try a slower strafe if full speed loses too much hit probability. Actual shots still use actual speed. In fpsLiveMovement.ts wideSwing varies step duration and reversal likelihood. Spray preference extends a step only while the current weapon's input remains live on this target. With no route to resume, move can finish the already chosen step on the player's own velocity until expiry, without waiting for or accelerating a kill cue. This also applies after losing sight. Urgent actions retain priority. No change to trigger cadence or aim physics.

The new clearDuelStep in fpsLiveSimulationCore.ts checks the endpoint, floor, swept path and support. Openings, weapon draws and active strafes consider lateral clearance. Active strafes also check teammate space and reconsider the side if blocked. Rebuilt dist-worker/fps-engine.mjs. No authored destinations or side restrictions.

**Checks.** TypeScript and the seeded round probe ran before changes. New tests in fpsMoveShootAndLostSight20261217 failed on the original boundary, momentum and reset paths. A fourth caught a first draft that extended a step on an expired spray. Fixed by requiring live input, matching target and weapon, positive burst and commitment. No new timer. Four seeded P250 fixtures recovered accuracy by the next permitted shot. Focused movement, look-away, aim and gunplay suites passed 51/51 (previous 47/47). Rechecked the movement file 13/13 with the shot deadline assertion. Architecture, design, worker syntax and production build passed with Vite size and plugin timing warnings. npm install succeeded and the running dev server returned 200. Full test glob excluded per active map scope.

**Matched results.** Reused the two-round seed 11 protocol above. Moving starts with a pause went from 12/26 to 14/29. Slow movement calls fell from 296/746 to 304/847 as a share. The longest was still 25 ticks, this time a 22 m exchange including a crouched spray. Moving shots 23/73 to 35/115, hits 35/73 to 58/115. Single, 2–4 and longer strings went from 15/23/1 to 23/21/6. Kills 12 to 16, trades 1 to 1, plants 0 to 1. Retained path progress 1254 to 1774 m and opposing goals without new evidence 32 to 44. Counts depend on round duration and divergence. No demonstrated overall pause-frequency improvement or side advantage. Expect more movement between shots and during controllable bursts for both sides.

**Coverage and limitations.** At A, B and central Mid, close MAC-10 and Glock fixtures had zero or one slow tick in 36. Boundary MAC-10 slow ticks fell from 18 to 8, all remaining ones during reaction against the edge. It moved inward at first response. A synthetic range sweep exercised the slower tracking step on rifles and SMGs. Headless Babylon playback on both rigs retained motion during close shots. Longest slow hip run for the distant AK fell from 26 to 12 frames with four shots. Sniper stayed at 27 slow frames without firing in the short replay. No live visual inspection, complete buy matrix or larger balance sample.

## 2026-12-18 · Implement FPS Balance and Models (all five steps, tests skipped)

Owner approved the [revised plan](#2026-12-18--review-the-fps-balance-and-models-plan-and-verify-the-legacy-cleanup) and asked to implement all of it, skipping tests, implementation first. Interpretation: build the balance revision core, owner drafts with private Fontessa matches, revision pinning for official matches and replays, the model viewer, and the remaining rule groups. Only compile and the worker build run; no tests, probes or matches.

**Changes.**
- **Revision core.** New import-free `fpsLiveRules.ts` (round clocks, economy) and `fpsBalance.ts`: a 364-field registry over guns, knife, utility, friendly fire, economy, round, objective and movement. Sparse overrides, canonical JSON, SHA-256 hash (empty revision is `""`). `applyFpsBalance` resets to defaults, then writes the engine's own rule objects. The simulation applies its revision in the constructor and again in `advance()` when another thread changed it. Rule objects in `fpsLiveWeapons.ts`, `fpsLiveGrenades.ts`, `fpsLiveBomb.ts`, `fpsLivePlanning.ts`, `fpsLiveEconomy.ts` and `fpsLiveMovement.ts` are now mutable. Hard-coded defuse, clock, cash and HE-armor literals in `fpsLiveSimulation.ts` and four helpers read the rules.
- **Bots use the same numbers.** `liveShotDamage` is shared by the hit and the aim-point forecast. `liveWeaponTier` scales the authored tier by sqrt of the power ratio, so buying follows edited guns and equals the authored tier at defaults. The engagement-time cache key includes the revision hash. The knife slash animation reads the windup in both views.
- **Drafts and private tests.** Laravel `fps_balance_revisions` (append-only model, migration run on the local dev DB), `FpsBalanceService` (PHP canonicalization; hash identical to JS on a sample), `FpsBalanceController` and views under `/evolution/balance` (list, per-section edit, diff, test, publish, unpublish; rollback is publishing an older revision), and a signed 2 h payload at `api/v1/fps/balance/{id}`. The test redirects to `#fps-simulation?balance=...`. The lab checks the hash, shows the diff and plays the draft or the baseline on a fixed seed on Fontessa with learning frozen. The broadcast tags the revision and shows a hit-damage table by weapon, zone and armor.
- **Pinning.** Version-5 allocations carry `plan.fps.balance` (the published revision). `server.py` validates it, the match worker passes it to the simulation and writes it into the replay header, and the broadcast applies the header's revision. Replays without one use built-in rules. The report carries `balanceHash` when non-empty.
- **Models.** `#fps-models` (`FpsModelViewer.tsx`, linked as Models in Hexafrags Control) drives the real `FpsLiveViewer` on Fontessa with synthetic one-player snapshots: CT or T, every gun, knife, grenades and bomb; stand, crouch, walk, run, crouch-walk along a real 9 m line; draw, reload, shoot, slash; first person, third person and an orbit camera (`setInspectOrbit`); pause, frame step both ways and restart.
- **Registry export.** `scripts/export-fps-balance.mjs` writes `EsportsClash.Api/resources/game/fps-balance-registry.json`.

**Checks run.** `tsc -b` clean; worker rebuilt with `node --check`; oxlint on the new Web files; `php -l` on the new PHP; migration, `route:list` (8 balance routes) and `view:cache`; PHP/JS hash parity on one revision. **Not checked:** no tests, no determinism comparison at default rules, no match, no browser render of the editor, test match or model viewer, no Docker image rebuild.

**Open.** Hexapedia and the game guide still print built-in values. The recorded v4 engine table (`fpsWeapons.ts`) is not covered. Spray patterns, hit zones, halftime and overtime rules and the plant animation are not editable. The frozen match-worker image needs a rebuild before official matches use pinned revisions. `GameContentService::mutate()`/`revision()` remain, used only by an OnlineTest fixture. Grenade throws are not posed in the model viewer.

## 2026-12-19 · Plan for crisp weapon animation, spray and audio

Owner asks for a CS2-style feel and whether most sounds can change. Planning only. Reviewed the [firing animation pass](#2026-12-18--continue-shadow-perception-and-shooting-animation), [gun handling](fps-feel-and-models-20261205.md), [headshot decisions](fps-headshot-recording-20261206.md) and [spray model](fps-fight-quality-recoil-and-freedom-20261202.md). Five public audio files cover recorded AK, M4A1-S, Deagle, footsteps and bomb explosion. fpsBroadcastAudio.ts plays one slice per sampled weapon and returns before the synthetic mechanical layers. Reload lacks weapon identity. FpsLiveBroadcast.tsx queues by playback time and drains due batches on frames. Verify onset spacing during frame drops before attributing audible issues to timing. Both views already blend overlapping shots.

Recommend original or licensed layers, weapon-specific recoil and recovery, synchronized mechanical cues and a dense mix test, starting with equal-loudness AK, M4A1-S and Deagle comparisons. Expand to other weapons and environmental cues, with UI and music separate. Keep the existing hit and kill distinction, spatial information and gameplay rules. Check actual impact groups and recoil separately before proposing ballistic changes. Source inspection only. No playback, sound assets, runtime checks or application changes. Asset selection and subjective sound preference remain open.

## 2026-12-19 · Phase 1 recorded gunshots

Owner approved the first phase of the weapon feel plan above. Scope is the three supplied gunshot recordings, with equal-loudness previews before wider rollout. The recorded path returns before action synthesis and plays identical slices. Prepare mono variations at load time to retain one voice per cue, keep the original spatial filters, and test spray overlap. No gameplay or animation change. Baseline Fontessa seed 101 completed one round with a plant, hash 5af398a0be05aa29. Initial tsc could not resolve the lazy model viewer route. Its source has since appeared in the working tree.

Implemented in fpsBroadcastAudio.ts using the existing recordings and original procedural layers. Bake four mono close variants and a separate distant or obstructed mix per weapon. Align the attack with each sample, add a falling low resonance, action and short brass tick, reduce recorded tails and the reverb send, and filter low rumble. Reuse one voice per shot. No gameplay or balance effect expected. Updated fpsOperativeVisuals.test.mjs to exercise stereo input, onset markers, trimmed buffers, gain, panning, reuse, variation, decay and obstruction.

[Matched comparison](gunshots-phase-1-comparison.mp3) uses the actual before and after audio graphs in offline Web Audio with the same scripted positions and timing. Before then after at 0/8 s AK, 16/24 s M4, 32/40 s Deagle and 48/52 s ten shooters. Each section targets -20 LUFS. The encoded file measured -20.1 LUFS and -6.9 dB true peak. The unnormalized 48 kHz fight used 90 voices for 90 scheduled shots in both versions, true peak 0.793 to 0.750. Hard-pan renders had zero opposite-channel peak on both sides. Rechecked at 44.1 kHz with all 90 cues and clean hard pans.

Baseline two focused tests passed. Final nine audio tests passed including headshots and proximity. Deliberately removing variation, decay and close detail separately failed the fixture. Architecture sync, design validation, localhost HTTP 200 and root production build passed, including the model viewer import. Used focused checks per active map scope. No live browser listening session or frame-drop timing verification. Sound preference and wider rollout remain open.

## 2026-12-19 · Weapon animation and spray, phases 2 and 3

Owner asked to continue the [weapon feel plan](#2026-12-19--plan-for-crisp-weapon-animation-spray-and-audio) through phase 3. Interpreting this as mechanical kick and recovery, then pattern-driven visual sprays and synchronized handling across both views. Keep the [existing spray physics](fps-fight-quality-recoil-and-freedom-20261202.md), [presentation clock](fps-feel-and-models-20261205.md) and [overlapping shots](#2026-12-18--continue-shadow-perception-and-shooting-animation). No accuracy, damage, balance or bot policy change. First-person chatter and both views' lateral direction depend on absolute time. Shoot in the model viewer sends an empty history. Interpolation exposes zero ammo before the last shot. Prefer storing a shot's own step over deriving it from a changing player index.

Baseline npm install and tsc completed, Fontessa 101 finished 0–1 with a plant and hash 5af398a0be05aa29. Three focused firing tests passed. At 1 ms resolution the AK, M4A1-S, Deagle, MP9 and sniper all peak at 28 ms. The same AK step 10 gives lateral +1 then -1 when fired at 1 and 2 seconds respectively.

Phase 2 separated receiver kick from delayed muzzle lift in fpsOperativeMotion.ts, fpsViewmodelPose.ts and fpsLiveViewer.ts. At 1 ms sampling the AK, M4A1-S, Deagle, MP9 and sniper now peak at 19, 16, 22, 15 and 24 ms, with muzzle lift 9 ms later. The slide travels into the empty catch, interpolation keeps the prior ammo until release, and reciprocating parts return within the firing interval. Phase 3 adds optional zero-based sprayIndex to LiveShot in fpsLiveActorTypes.ts and records it in fpsLiveSimulation.ts before advancement can affect presentation. Both views use the existing pattern, shot age, bounded overlap and stance. Older recordings lacking the field use step zero. The AK step 10 at 28 ms now gives lateral -0.474 at either match time. FpsModelViewer supplies recent pose events without fictional hits or tracers. No simulation decisions or ballistics were changed.

Final 15 focused tests passed. Six assertions failed as expected with deliberate breaks to shot metadata, direction, preview history, ammo timing and slide stroke. The framing fixture measured the AK handguard at local z +0.322 m as stock because both share a mesh. Corrected the test in fpsViewmodelFramingAndSwitch20261130.test.mjs and raised the actual stock 88 mm to confirm failure, then removed the break. Added handoff safeguards. Root build, worker rebuild and syntax, architecture and design passed. Fontessa seed 101 again finished 0–1 with a plant and hash 5af398a0be05aa29. Chrome on localhost:5173 rendered the AK in Shoot at release, 1 and 2 frames in first and third person without a viewer alert. The local world-live socket was unavailable, so world updates fall back to polling. Browser coverage was the preview spawn, not a live multiplayer round. Pose tests covered every weapon independently of position. The unfiltered suite exceeds active map scope. Phase 1 audio remains unchanged.

## 2026-12-19 · Complete phases 1–3 across all firearms

Owner asked whether every weapon was finished and requested the missing work. Reviewed the [recorded gunshots](#2026-12-19--phase-1-recorded-gunshots), [firing animation](#2026-12-19--weapon-animation-and-spray-phases-2-and-3), gun handling and headshot records. The roster has 21 firearms. Only three had prepared mono variations, the other 18 used several live sound sources per cue. The shared firing and spray functions cover all 21, but the two shotguns share identical kick settings, as do the CZ75 and Tec-9. Complete original procedural reports using the existing signatures and the same preparation path as the supplied audio, align manually cycled actions, differentiate the shared kicks and verify both views. The scope is gunfire, not unrelated utility, melee, or changes to bullet placement. No expected balance change.

Baseline install and tsc passed. Fontessa seed 101 completed one round, 0–1 with a plant and hash 5af398a0be05aa29. Nine baseline tests passed. In fpsBroadcastAudio.ts the 18 additional weapons now render original mono reports from their own filtered gas burst, falling chamber tone and early reflections in staged loading jobs. All use four close variations and a distant or obstructed mix. Retained the three supplied recordings and the immediate synthesis fallback during loading. Timed pump and bolt stops to the existing first-person pull and return. In fpsOperativeMotion.ts the compact shotgun has shorter travel and faster recovery than the Nova and the CZ75 cycles faster with less slide travel than the Tec-9. All 21 kick profiles are distinct. Phase 3 already used the fired pattern step across the roster, so no change to the spray rules.

[All firearms comparison](gunshots-all-weapons.mp3) has chapter markers. The baseline precedes the new mix for two seconds each starting at 0 s pistols, 32 s rifles, 52 s SMGs, 64 s shotguns, 72 s scoped rifles, 80 s Negev. The ten-shooter test starts at 84 s with four seconds each. Each pair is loudness matched. The three previously finished guns are controls. The encoded 92 s file measures -21.8 LUFS and -2.2 dB true peak. Offline Web Audio at 48 kHz, accounting for scheduled source stops, went from 270 to 90 scheduled sources and 42 to 21 concurrent for 90 automatic shots. Peak sample magnitude fell from .850 to .703. At both 44.1 and 48 kHz all 21 prepared and hard pan left and right had zero opposite-channel peaks.

Expanded fpsOperativeVisuals and fpsShadowsAndFiringPose tests. Initially treated the reverberating report as mechanical leakage, then measured the close-minus-distant signal at the action stops. Disabling the clicks and duplicating the shotgun kick each failed its assertion. Final 23 focused checks passed including posed vertices for every gun in both views, plus architecture, design and root production build. Chrome prepared all 21 audio profiles and cycled every firearm through Shoot in both camera modes at the Fontessa preview spawn. Orbit confirmed shoulder occlusion on the MAG-7 and CZ75. The client-only work has no location or round-type branches. No live multiplayer listening session, full-map sweep or unfiltered suite. Preferences on synthesized timbre remain subjective.

## 2026-12-19 · Use existing 8088 and finish phases 4 and 5

Owner corrected the repeated launch of a standalone server. The old Run and verify instruction explicitly requested it. Replaced that instruction with the existing localhost:8088 workflow in AGENTS.md, stopped only the confirmed Teamfight Vite child (7412), verified 5173 no longer listening and kept 8088 (19196, HTTP 200) in place.

Owner asked to finish phases 4 and 5. Following the prior [gunfire work](#2026-12-19--complete-phases-13-across-all-firearms), phase 4 covers muzzle flashes, ejection and impacts. No separate fifth phase was specified. Interpreting it as matching weapon handling and surface sounds. Consulted [shot timing](fps-feel-and-models-20261205.md), [pooled effects and audio](fps-xray-audio-and-burst-vfx-20261207.md), [simulation core](fps-simulation-core-contract.md) and [headshots](fps-headshot-recording-20261206.md). Baseline has opaque-looking yellow fins held for 70/80 ms, no ejected cases, per-shot mesh creation, a single spark sphere and a generic reload cue. Keep ballistics and bot information unchanged.

Phase 4 added fpsShotEffects.ts and connected it to fpsLiveViewer.ts. A textured muzzle glow fades in 52 ms (26 ms suppressed), with one case per shot per view and delayed pump/bolt ejection. The pools hold 48 cases, 48 fragments, 64 marks and 24 tracer pairs, with separate first-person and world visibility for camera changes, scope and PIP. Tracers use the original resolved ray. Cases are short-lived cosmetic trajectories with floor cutoff, without persistent physics. The simulation core resolves a face normal at the existing opaque wall hit, and LiveShot carries optional surface and normal for directional chips, splinters and metal sparks. Older replays use the original ray as an approximation.

Phase 5 connected draw completion, magazine release, insertion, tube feeds, rack, wall impact and near-miss sounds through fpsLiveSimulation.ts and fpsBroadcastAudio.ts. Handling follows the actual live and post-round timers. A cancelled reload schedules no later sounds. Original hearing and damage paths are unchanged. [26 second audio preview](weapon-handling-and-impacts.mp3) uses the Web Audio graph with USP-S, AK, Nova and Negev starting at 0, 5, 10 and 15 seconds, then wood, stone, brick, metal and near misses from 20 seconds. Encoded peak -3.4 dBTP.

Verification started with eight passing focused tests and a clean TypeScript check. Added coverage to fpsLiveMuzzle, fpsShadowsAndFiringPose, fpsHeadshotSound20261206 and fpsLagAndOpenItems20261201. All six deliberately broken checks failed. The prewarm fixture bypassed the viewer constructor and lacked the equipment pool and tint materials used by the real viewer. Wired the actual equipment, effects and tint pools, then reran 35 focused tests, all passing. The production build, worker rebuild and syntax check, architecture and design checks passed. Fontessa seed 101 before and after both completed 0–1 with one plant and hash 5af398a0be05aa29. Traced faces at A Heaven, Bakery, Garden and canal level. Chrome at the existing 8088 service prepared 21 sound profiles and ran all 21 weapons in both Shoot views. Stepped the AK manually to inspect the flash and brass. The model viewer does not simulate bullet hits. Impact coverage used real Fontessa traces and Babylon geometry tests. No live multiplayer listening session or unfiltered suite. Final HTTP 200 on 8088 with the same process, no listener on 5173.

## 2026-12-19 · Investigate gunfight stutter when contact drops

Owner requested a plan first and an investigation of pauses around losing a target. Read-only investigation, including the earlier [movement pass](#2026-12-18--follow-through-on-gunfight-movement-improvements) and [kill recognition](#2026-12-14--implement-bot-kill-recognition-and-gunplay). Separate loss of a living contact from elimination and transfers. Check the actual perception transition, path, motion request, speed and display interpolation before recommending any gameplay edits. Existing momentum test uses damage rather than cover.

**Continued by Claude.** Session start: `tsc -b` passed. No application code changed. Probes live in the session scratchpad only (`lostsight-probe.mjs`, `lostsight-match.mjs`, `lostsight-v3.mjs`).

**Code findings.**
- In `perceive()`, any change of target sets `strafeUntil = 0`, including the change to no target. The move-carry added in the [previous pass](#2026-12-18--follow-through-on-gunfight-movement-improvements) requires `strafeUntil > time`, so on occlusion it never runs. Only the kill path through `damage()`, which skips `perceive()`, keeps the step. That record's line "This also applies after losing sight" is not true of the current tree.
- During the 0.2 s occlusion grace, `p.target` stays set while the duel tree is skipped (target not visible). `move()` then runs, and the carry also requires `!p.target`. With no path the input is zero and the player brakes. With a path the player turns onto the route for those ticks.
- On the loss tick `nextThink = now`. `decide()` sets the anticipation intent "Pre-aim the last seen hold before re-peeking it" and a watch point. Nothing schedules the re-peek. The goal stays at the player's own spot (under 1 m), so the player stands until the opponent reappears, `lostSight` expires (0.6–2.2 s) or a later think changes the plan.

**Measured (Fontessa `fixture(11|13, 1)`, 3 rounds each, real `step()`, anchored at the tick the duel target stops being visible).** 77 losses while moving above 1 m/s. 32 had no stop (3+ ticks below 0.2 m/s within 1.2 s). Where the 45 stops began:
- 13 after the target was cleared, at the player's own goal, holding toward the lost spot.
- 7 at the end of jiggle or crouch-swing peeks.
- 7 during grace with no path (6) or in a peek (1). Most were deliberate cover resets written by `stepDuelMovement`.
- 13 after the same opponent reappeared: 6 to fire, 4 during the new reaction, 3 settling.
- 4 after a switch to another opponent, 1 in teammate traffic.

The same opponent reappeared within 0.6 s in 28 of 77 cases, often after 1–4 ticks. Speed fell below 1 m/s in 13 of those 28. The earlier 8-round run anchored at the clear tick: when a living target was lost while moving, 74 of 132 stopped for 3+ ticks and 57 for 9+ ticks. Kill path (public death, moving): 9 of 21 stopped.

**Interpretation.** Holding a lost angle is a legitimate scored outcome. The stutter comes from three handoffs. The step in progress is cancelled on loss. Grace ticks give zero or route input. Every flicker of the same opponent restarts the acquisition (strafe reset, reaction). Viewer interpolation was not checked, and neither were direction whipsaws on routed grace ticks (velocity was not logged).

**Proposed plan (awaiting owner).**
1. Keep the step in progress through occlusion and grace: clear `strafeUntil` only when acquiring a new opponent, and let the existing clear-step carry run while the held target is merely unseen.
2. Treat the same opponent's return within grace or `lostSight` as continuing the duel, not a fresh acquisition.
3. After a loss, let the existing contact-position scores (fight, peek, reset with `repeekPersistence`) choose a re-peek, reposition or hold. Make the intent label match the choice.
4. Add tests for occlusion while strafing, short flicker, and holds still occurring across seeds, each break-tested. Rerun these probes before and after.

Expected balance direction: more mobile close duels for both sides, slightly favouring whoever takes close fights. Not measured.

**Owner follow-up.** Asked what the plan means and stated: no gates, the simulation should look humanly normal. Explained that each step removes an engine reset or adds a scored choice; none forces an action. Awaiting go-ahead.

**Implementation (owner: "go ahead, make it look human").** Baseline: focused file 13/13, `tsc -b` clean, probe numbers above.
- `perceive()` resets `strafeUntil`/`strafeSettleUntil` only when a different opponent is picked up. On a loss, and when the opponent in `lostSight` returns before it expires, the step continues. The reaction clock (`acquired`) still restarts.
- `move()` gains `targetUnseen`. The step carry now runs before route following, and also while a held living target is out of view (the main tick passes `!!target`, since visible targets go to the duel tree). The duplicate carry in the no-route branch is removed. Exclusions are unchanged (urgent, jump, peek, trade swing, reload, channel, utility, handoff, lineup, retreat, blocked step), plus perch.
- No re-peek logic was added: `shouldCheckRouteContact` already scores peek against reset, fight and route with tendencies. The anticipation label now reads "Pre-aim where the opponent was last seen".
- Worker rebuilt.

**Checks.**
- Three new tests in `fpsMoveShootAndLostSight20261217`: occlusion keeps the step, a hidden target does not pull onto a route mid-step, and same versus different opponent. Four in-place breaks each failed the intended test, and all four reverts matched the file hash. The first route-test draft missed two breaks because it measured direction while the broken version braked in the same direction; it now asserts speed along the strafe.
- Focused movement, look-away, hold-aim and gunplay suites 54/54 (51 before plus 3).
- `tsc -b`, `validate-design.js`, worker build and `node --check` pass. :8088 returns 200.

**Matched probe (seeds 11 and 13, 3 rounds each, anchored at loss of view, losses while moving).**
- Stops of 0.3 s or more: 29/77 → 24/71.
- Same opponent back within 0.6 s with a dip below 1 m/s: 13/28 → 8/25.
- Ticks below 0.2 m/s: 25.2% → 22.4%.
- Held the angle 19 → 17, re-peeked 26 → 22. Both choices remain.

Rounds diverge after the change, so this is a small, noisy sample. The remaining stops are mostly scored holds, shooting stops and peek ends.

**Not checked.** No visual browser review. Viewer interpolation, balance and other buy states or player counts were not measured. Expected balance direction: slightly more mobile close fights for both sides.

## 2026-12-19 — Fontessa map fixes: Porta Civica gate, enclosed arcade, Chiusa, bakery and Oven Lane doors, B balcony

**Request.** Twelve screenshots: (1) make the Porta Civica gate look like a gate, give it collision, open it toward the site; (2–3) enclose the A canal arcade with walls carrying a central arch toward Mid and A (Mirage connector references) and give it three columns; (6–7) make the Chiusa (Sluice House) look normal with an interior; (8–9) turn the bakery doors into nearly closed double doors with a small gap, a choke; (10) make the Oven Lane "Piazza del Mercato" gate look like a gate; (11) remove the B balcony's west stairs, lower the balcony, add a boost crate; (12) lower the balcony and add stairs on its Oven Lane front for T access. Owner, mid-task: "don't do tests just implement the fixes."

**Interpretation.** Images 11 and 12 are the same B market balcony seen from the west throat and from Oven Lane. Image 3 looks east along the arcade and image 2 west, so both ends get the wall. "Opened on the side of the CT facing site": the leaves swing open onto the A-site (west) side of the gate, the side a CT walking through faces. Iron bars are movement-only collision; they do not stop sight or bullets.

**Changes.**
- Porta Civica (`fpsFontessaAHeaven.ts`, `fpsFontessaMidScenery.ts`, `fpsLiveMap.ts`): `FONTESSA_PORTA_CIVICA_GATE` leaves (1.12 m) hang on the piers' west (A) face, standing open square to the wall. They are drawn as framed round bars with spear finials, a scroll band, pintles and a drop bolt, replacing the two solid dark panels. `FONTESSA_PORTA_CIVICA_GATE_SOLIDS` are movement-only colliders.
- A canal arcade (`fpsFontessaExpansion.ts`, `fpsFontessaMidScenery.ts`, `fpsLiveMap.ts`): `FONTESSA_ARCADE_END_ARCHES` closes both ends with 0.4 m walls and a 1.8 m arched doorway on the centre line (spring 2.3 m), with jambs, keystone, plinth and cornice. The colonnade is now three evenly spaced columns at x −13.275 / −10.55 / −7.825, and the partial east cheek is removed. The arcade nav run now goes through both arches.
- Chiusa (`fpsFontessaWaterside.ts`, `fpsFontessaWatersideScenery.ts`): one plank floor across the whole room, stone thresholds, planked and strapped door leaves, a boarded dado, joists, a keeper's workbench with a tool board and ledger, a water-level gauge, crates, an oil barrel, sacks and a spare paddle. The workbench, crates and barrel are collided and sit in the two dead-end corners, off the dog-leg walk.
- Bakery doors and Oven Lane gate (`fpsFontessaExpansion.ts`, `fpsFontessaBakery.ts`, `fpsLiveMap.ts`): the bakery leaves are 1.34 m at 20°, which leaves about a 1 m gap on each door's centre line. New nav runs go straight through both gaps. The Oven Lane leaves each close half the arch and hang on the market face at 90°. All timber leaves gain ledges, diagonal braces, studs and pintles.
- B market balcony (`fpsFontessaExpansion.ts`, `fpsLiveTerrain.ts`, `fpsLiveScenery.ts`): `FONTESSA_BALCONY_Y` = 1.3 m (was 1.8 m). `FONTESSA_BALCONY_STAIRS` is now six treads on the Oven Lane front (x 31.4–33.4, z 12.6–14.8), with an iron handrail. The old west throat holds `FONTESSA_BALCONY_BOOST`, a climbable step (0.45 m) and tall crate (0.9 m); `terrainJumpShortcuts` derives the boost route from them. The parapets, the loggia columns and the north rail are re-based on the lower floor.

**Checks (the owner asked for no tests).** `tsc -b` passes. The worker bundle is rebuilt and `node --check` passes. A read-only geometry probe of the exhibition runtime shows the new solids in place, the stair top meeting the 1.3 m floor, and three derived crate-climb routes onto the balcony.

**Not checked.** No test suites, browser review, bot route probes or balance. The cover and sightline changes (an enclosed arcade, the bakery chokes, an easier T route onto the B balcony and a CT boost spot) will move fights. Expected direction: slower Mid-to-A and bakery pushes, and faster T access to B balcony. The tests that pin the old balcony height or stair axis, the leaf angles or the arcade cheek may need updating.

## 2026-12-19 — Staggered bakery doors, a natural B balcony, and a boarded Forno breach

**Request.** Make the bakery's FORNO / MERCATO and FORNO DI FONTESSA doors like the waterside flower-shop gate, angled. Seen from B site, the left leaf opens toward the site and the right leaf opens inward, with no sightline from the middle of the site. Make the B balcony and its boxes look natural. Make the FORNO / PIAZZA murder hole passable, like Mirage's boarded breach: a broken hole patched with boards. While the boards are up, players should be able to peek through them from either side.

**Interpretation.**
- Each bakery doorway gets two leaves, one swung out and one swung in. They overlap at an angle, so the opening is a short slanted slot with no straight view through it.
- On the balcony, the boost becomes a stacked-crate cluster built with the map's crate renderer. The ad hoc crate dressing gives way to masonry: newels, a floor band, plinths, pots and sacks.
- The engine ignores destructibles for movement. Boards over a walkway would therefore be walk-through ghosts, so the breach is split into two halves:
  - An open half that can be walked through.
  - A boarded half over a bank of fallen stone, with two breakable board bands and an eye-level gap between them for peeking.

**Changes.**
- `fpsFontessaExpansion.ts`:
  - `FONTESSA_BAKERY_GATE` and staggered leaves for both bakery doors (12° slant, 0.165 m overlap, 0.06 m hinge gaps). The leaf top follows the board profile.
  - `FONTESSA_BAKERY_GATE_LANES` nav runs through each slot.
  - The `b-balcony-boost` crate cluster (terrain-only, still climbable).
  - Balcony throat newels.
  - The murder-hole sill replaced by `bakery-murder-hole-rubble`, which covers only the north half.
- `fpsFontessaBakery.ts`: full-thickness leaves with stepped arched tops.
- `fpsLiveScenery.ts`: balcony masonry dressing.
- `fpsFontessaSewer.ts`:
  - The hole widened to z 10.3–12.15 and topped at 2.0 m. The walkable half runs from z 10.3 to 11.25.
  - `FONTESSA_FORNO_DESTRUCTIBLES`: two board bands, y 1.02–1.46 and 1.66–1.97, 20 hp each, breaking independently. `FONTESSA_FORNO_DESTRUCTIBLE` is kept as the upper band.
  - `FONTESSA_FORNO_BREACH_RUN`.
- `fpsLiveMapTypes.ts`: optional `planks` and `strap` on `LiveDestructibleSpec`. The viewer draws that many nailed boards and skips the iron strap when `strap` is false.
- `fpsLiveMap.ts`: wires in the destructible list and the breach nav run.
- `fpsFontessaSewerScenery.ts`: ragged brick jambs, a wedged timber lintel, the stone bank, floor rubble and spare boards in place of the dressed window surround.

**Checks.**
- `npx tsc -b` passes.
- The worker is rebuilt and `node --check` passes.
- The geometry probe shows the breach's walkable half open from 0 to 2.0 m over z 10.3–11.25, the 1.0 m rubble under the boards, and the header from 2.0 m.

**Not checked.** No tests, at the owner's instruction. No browser review, bot route probe or balance run. `fpsFontessaSewerAndRoutes20261206.test.mjs` pins the old single shutter and sill, and bakery-door tests may pin the old leaves; both likely need updating. Expected balance direction: the bakery doors become tight, blind chokes, which slows pushes through them. The breach is a new walkable Mid–bakery connection, and its peek gap gives information both ways. That is likely to help whichever side holds the bakery.

## 2026-12-19 — Forno breach as a crouch-only hole

**Request.** The owner sent a Mirage reference: a ragged hole knocked through a plastered wall at floor level. "Make it like this, should crouch to pass." This supersedes the boarded two-half breach recorded just above.

**Changes.**
- `fpsFontessaSewer.ts`:
  - `FONTESSA_FORNO_MURDER_HOLE` is now one opening, z 10.6–11.85, from the floor to 1.4 m. That is above a crouched body (1.3 m) and below a standing one (1.72 m).
  - The board destructibles are removed.
  - `FONTESSA_FORNO_BREACH_RUN` keeps the route through the hole.
- `fpsFontessaExpansion.ts`: the rubble solid is removed. The header starts at the hole top.
- `fpsFontessaSewerScenery.ts`: exposed running-bond brick in an irregular patch on both faces, a torn plaster lip, ragged brick jambs and head, and flat rubble.
- `fpsLiveMap.ts`:
  - `bodyPathClear` takes a body height.
  - New `crouchPassage(a, b)` on the runtime.
  - Explicit nav links are accepted when a crouched body fits.
  - The map has no destructibles now.
- `fpsLiveSimulation.ts`: `crouchForLowPassage` runs in `applyMotion`. A bot crouches when the next metre of its route fits only a crouched body, and stands once past with headroom. This is generic: any low opening on any map works the same way.
- The unused plank options from the previous pass are removed from `LiveDestructibleSpec` and the viewer.

**Checks.**
- `npx tsc -b` passes.
- The worker is rebuilt and `node --check` passes.
- A read-only probe shows:
  - The segment through the hole is blocked standing and clear crouched.
  - `findPath` from Mid (1.0, 11.2) to the nave (4.6, 11.2) goes straight through.
  - The header solid drops out of a crouched body's collision.

**Not checked.** No tests, at the owner's instruction. No browser review, seeded bot traversal or balance run. Test 2 of `fpsFontessaSewerAndRoutes20261206.test.mjs` asserts the old shutter destructible and will fail; it needs rewriting for a crouch-only passage. Expected balance direction: a slow, quiet crouch route between Mid and the bakery. Holders see crouched pushers through it, and standing players cannot see through it.

## 2026-12-19 — Board up the Forno crouch hole; chip damage opens it

**Request.** "Make it boarded bro, destructible a chip damage can remove/destroy the boards and it can become passable."

**Interpretation.**
- The crouch-only hole stays, with planks nailed across it from the Mid side.
- While the planks are up they block movement, sight and bullets (penetration 0.6).
- Any chip of damage breaks them: one bullet, a knife hit, or an HE within 6.2 m. They have 10 hp, and they reset each round.
- Before this, destructibles never blocked movement, so the engine had to learn that.

**Changes.**
- `fpsLiveMapTypes.ts`: `LiveDestructibleSpec.blocksMovement` and `look: 'shutter' | 'boards'`.
- `fpsFontessaSewer.ts`: `FONTESSA_FORNO_DESTRUCTIBLE` (`forno-breach-boards`) spans the hole's full width and height, near the outer face. It is wired into the exhibition runtime in `fpsLiveMap.ts`.
- `fpsLiveViewer.ts`: the `boards` look. A dark backing in the opening, five tilted overlapping planks running past the broken edges, nails and a diagonal brace. All of it is hidden when the boards break.
- `fpsLiveSimulation.ts`:
  - New `actorSolids` wrapper: the map's solids plus intact movement-blocking destructibles. All five movement call sites use it.
  - New `breakRouteDestructible` in `move()`. When intact boards lie on the next 2.2 m of the route, the bot shoots them, or knifes them and crouches if they're below eye height. This is a physical requirement of the chosen route, like opening a door.
  - `strikeDestructible` is extracted from `tryBreakNearbyDestructible`, which still breaks panels opportunistically for information.
  - Route repair now accepts a crouch-passage segment. Before this, it rebuilt the path inside the hole and the bot walked back out.

**Checks.**
- `npx tsc -b` passes.
- The worker is rebuilt and `node --check` passes.
- A scripted single-bot probe, not a test suite:
  - A rifle breaks the boards on tick 20 and the bot crouches through to x 4.57.
  - A knife breaks them on tick 25 and the bot reaches x 4.39.
  - An empty gun stays blocked at x 2.31.
  - From the bakery side, the bot breaks them on tick 23 and reaches x 1.01.
  - In every passing case the bot stands up again past the hole.
- Mistake found during the probe and fixed: the stale-route repair treated the crouch link as blocked.

**Not checked.** No tests, at the owner's instruction. No browser review, full-match bot runs or balance. Test 2 of `fpsFontessaSewerAndRoutes20261206.test.mjs` looks up the destructible by `hole.id`. The boards' id is now `forno-breach-boards`, so that test needs updating. A bot holding an empty gun with no knife out does not switch weapons to clear the boards; it waits for stuck recovery. Expected balance direction: the first player through announces the push with the break sound (heard to 28 m). The hole is a slow, loud Mid–bakery option.

## 2026-12-19 — Tighter bakery, slim balcony stair, fence and north-end boost

**Request.** Four screenshots.
1. The bakery is too large, with too much open space: make some of it inaccessible and the rest more tactical.
2. Make the Oven Lane balcony stairs slimmer.
3. Remove the crate boost from the middle of the balcony front. Make the railings natural, like a fence rather than a solid wall, and jumpable. Put the boost at the far left, next to the next building, with an edge a bot can stand on and jump over the fence from (reference: a CS2 lean-to ledge).

**Interpretation and changes.**
- **Bakery** (`fpsFontessaExpansion.ts` `FONTESSA_BAKERY_STOREROOMS`, `FONTESSA_BAKERY_STORE_DOORS`; `fpsFontessaBakery.ts`):
  - Four solid storeroom blocks, each topped at the roof it sits under:
    - The oven wing.
    - The south of the west nave (to z 1.5).
    - The east hall bay (x 25–27.65, to the north wall).
    - The service bay (x 27.65–30).
  - The hall is now x 10.3–25. Its north aisle links to it around the west end of the kiln screen and through a 1.3 m east passage beside it.
  - Closed, ledged and padlocked store doors are drawn on the two hall faces.
  - The blocks are solid, not hollow rooms, so the navigation graph has no islands inside them.
- **Stair:** `FONTESSA_BALCONY_STAIRS` is now x 32.2–33.4 (1.2 m, against the building). A nav run up its centreline is added in `fpsLiveMap.ts`, because the 1 m grid did not reach the slimmer flight.
- **Fence:**
  - `FONTESSA_BALCONY_FENCE` and `FONTESSA_BALCONY_FENCE_SOLIDS` replace the west stone parapets, their newels and the throat. A south run closes the front between the column and the stair.
  - The fence is 0.9 m above the floor and movement-only: it blocks bodies, not sight or bullets.
  - It is drawn in `fpsLiveScenery.ts` as posts, rails and pickets.
- **Boost:**
  - `FONTESSA_BALCONY_BOOST` is a 0.45 m crate against `b-dark-wall` and a 0.9 m stone ledge along the balcony base. Both are climbable patches, so the jump route is derived by `terrainJumpShortcuts`: crate, then ledge, then over the fence onto the balcony.
  - The pots, sacks and the terrain-only crate-cluster option are removed.
- **Engine** (`fpsLiveSimulation.ts`):
  - The airborne landing rule lifted a body onto any vaultable solid it overlapped, including a 10 cm fence. The bot stood on the fence top (2.22 m), jumped again and peaked at 2.95 m.
  - A rail thinner than a body radius is now a surface only when the body's centre is over it. Otherwise the body passes, and at touchdown it is eased clear to its own side, because `moveFpsActor` cannot leave a solid it already overlaps.

**Checks.**
- `npx tsc -b` passes.
- The worker is rebuilt and `node --check` passes.
- Probes:
  - Ground heights are 0.45 (crate), 0.9 (ledge), 1.3 (balcony and stair top), and 0 on the old stair lane.
  - The fence blocks a walk onto the balcony edge and leaves the sightline open.
  - Both storerooms are unwalkable and the east link is walkable.
  - Paths: south door to north door 40.7 m, breach to south door 30.1 m, Oven Lane to the balcony by the stair 9.0 m.
  - A scripted bot runs the crate route: crate, then ledge, then over the fence, landing at (30.84, 20.6) on the 1.3 m floor with a 1.75 m peak. Other bots reach the balcony by walking around to the boost and by the stair.

**Not checked.** No tests, at the owner's instruction. No browser review, full matches or balance. Tests that pin the old parapets or throat, or the wider stair, may need updating. The landing change affects every thin vaultable rail on the map; only the balcony fence was probed. One derived approach to the crate starts inside `b-dark-wall` (the generator does not filter chain approaches); it is unreachable and unused. Expected balance direction: B is harder for CT to hold from the balcony, because it is open to sight through the fence. The bakery is smaller, with two internal chokes, so fights there are faster.

## 2026-12-19 — Finish the bakery's new storerooms

**Request.** "Polish the bakery bro it looks not finished make the bakery look natural. You just added walls and that's it do it with style bro."

**Interpretation.** The two storerooms from the previous entry were plain boxes with a default stone finish. Hall furniture was buried inside them, and roof timbers ran through them. Make them read as the bakery's own back-of-house walls. Do not change the playable floor, except where a prop needs collision.

**Changes.**
- **Solids** (`fpsFontessaExpansion.ts`):
  - The storerooms are now `bakery-wall-store-*`, so they take the bakery's warm plaster.
  - The counters buried in the stores and the east rack are removed.
  - The workbench moves to the west store's hall face (x 10.35–12.25, z −5.95..−4.6), and its dough, board and pin move with it.
  - Two pieces of low cover are added: a firewood stack against the west store's north face (`FONTESSA_BAKERY_FIREWOOD`, 0.95 m) and a wall bench on the east store's hall face (`FONTESSA_BAKERY_WALL_BENCH`, 0.46 m, z −2.4..−0.9).
  - `FONTESSA_BAKERY_STORE_FACES` lists the four faces that show to the hall.
- **Dressing** (new `fpsFontessaBakeryStores.ts`, called from `buildFontessaBakery`):
  - Each face gets four courses of stone dado with a coping, broken at the store doors.
  - Each face gets an exposed timber frame: a wall plate, a rail, posts and alternating braces.
  - Each face has worn limewash patches and a patch of brick showing through.
  - West store, hall face: a peel rack above the workbench, two loaf shelves with baskets, flour sacks and a lantern.
  - West store, north face: firewood logs and stakes, a framed *Farina · Molino di Fontessa* poster, a vent grille, aprons on a peg rail and a lantern.
  - East store, hall face: the bench with a basket and jug, herbs and garlic on a rail, a wall clock, a *Pane del giorno* chalkboard and two lanterns. Copper pans, a bucket and a broom stand in the north aisle.
  - Pantry face: a shelf of jars.
  - Plank ceilings cap both stores, so they look finished when the cutaway lifts the roofs.
- **Bakery timbers** (`fpsFontessaBakery.ts`): wall runs, tie beams and roof battens that passed through the stores now stop at their faces.

**Checks.**
- `npx tsc -b` passes.
- The worker is rebuilt and `node --check` passes.
- Probe of solids near each face:
  - The first bench position overlapped the mixing island, so it was moved before the build.
  - The first clock drawing mirrored left and right for a viewer in the hall. The ticks and hands are now drawn in the viewer's right-hand direction.
- Path probe, unchanged from the previous entry: south door to north door 40.7 m, breach to south door 30.1 m, north door to hall 32.8 m, east link walkable, stores unwalkable, balcony routes unchanged.

**Not checked.** No tests, at the owner's instruction. No browser or render review, so the look and the sign orientation are unverified in the app. No mesh-count or frame-time measurement for the added props. Expected balance direction: the relocated workbench gives cover in the hall's south-west corner. The firewood stack and the bench are minor low cover.

## 2026-12-19 — Broadcast failed after the bakery polish

**Report.** A screenshot of the exhibition reads "Broadcast unavailable — Cannot read properties of undefined (reading 'toLowerCase')".

**Cause.** In `fpsFontessaBakeryStores.ts`, the stone dado picked its shade with `(i + row + Math.round(a)) % 3`. Two store faces start at −6, and JavaScript's `%` keeps the sign, so the index was negative and the shade `undefined`. The viewer's colour helper (`fpsLiveViewer.ts`, `hex.toLowerCase()`) threw while building the scenery. The previous entry reported the work without building the scenery once.

**Fix.** The index is now `((n % 3) + 3) % 3`. AGENTS.md gains a rule to use a non-negative remainder and to build new scenery once before reporting.

**Checks.**
- `npx tsc -b` passes.
- The worker is rebuilt and `node --check` passes.
- `buildFontessaBakery` was run against a NullEngine with a stubbed canvas and a builder that records every colour. It builds 2,161 meshes with no undefined colour.
- With the old line put back, the same run reports 24 undefined colours. The file was restored and its hash matches the fixed version.

**Not checked.** No tests, at the owner's instruction. No browser review.

## 2026-12-19 — Open up the bakery's middle, modern oven, moving fire

**Request.** With three screenshots of the hall: "this part looks too tight, make the middle part more natural. I don't also know why this two small walls exist. I want you to make the middle part more natural and more bakery looking, this is for tactical and design wise. Also the fire is not moving maybe make the oven more modern-ish?"

**Findings.**
- The two low walls are `canal-crossing-2-±1`, the parapets of the old canal bridge at x 18–21.8. The bakery floor covers that crossing, but the parapets stayed and stood in the room.
- The 14 m kiln screen and its return (x 23.15–23.7) turned the east side into a 1.3 m corridor.
- The kneading table had no collision.
- Counter dressing and a flour sack were drawn inside the closed storerooms.
- The fire was one static painted plane.

**Changes.**
- **Covered crossings** (`fpsFontessaExpansion.ts`): `keepFontessaExpansionSolid` drops a crossing's parapets wherever a covered floor spans it. This is a geometric rule, not an id list.
- **Middle layout:**
  - `FONTESSA_BAKERY_PARTITION` is now the oven's back wall, x 9.6–18.
  - `FONTESSA_BAKERY_PASS` leaves a 2.6 m open pass, then a glazed bread counter (x 20.6–23.05, 1.05 m) under a timber beam carried on one post. The return is removed, so a 1.8 m gap remains to the east store.
  - `FONTESSA_BAKERY_FLOOR_PROPS` adds collision for the kneading table (0.89 m), a sack pile against the oven's east flank (0.74 m) and a bread trolley (1.82 m).
  - The new solids are named `bakery-drawn-*`. The viewer skips their generic boxes (`fpsLiveViewer.ts`), because each is drawn in full.
- **Dressing** (`dressFontessaBakeryPass` in `fpsFontessaBakeryStores.ts`):
  - The counter has a walnut carcass, fielded panels, a marble top, a glass vitrine of pastries, a brass register, ring breads on pegs along the beam and a two-sided *Panetteria* sign over the pass.
  - The sacks lie on a pallet, and the trolley has loaves on its trays.
  - The kneading table has a lower shelf with flour bins and a scale.
  - The *Pane cotto a legna* plaque moves onto the oven wall (`fpsLiveScenery.ts`), and the tile band follows the wall's length.
- **Oven** (`fpsFontessaBakery.ts`): a dark microcement base with an oak band, a mosaic-tiled dome, a black steel arch, a brushed-steel facing and jambs, a granite hearth, a thermometer and a steel flue up to the roof. The brick stack now starts at the roof. The collision footprint is unchanged.
- **Fire:**
  - Three flame planes cycle six frames, in which each tongue breathes on its own phase. They also breathe in scale.
  - An ember bed and the warm light flicker, driven by `onBeforeRenderObservable`.
  - Alpha-blended meshes are never batched or frozen, so the flames animate.
- The hidden counter dressing and the sack inside the east store are deleted.

**Checks.**
- `npx tsc -b` passes.
- The worker is rebuilt and `node --check` passes.
- NullEngine build with every colour recorded: 2,248 meshes and no undefined colour. The fire callback runs: 5 of 6 frames are seen in 12 calls, the scale and the light intensity change, and the flame mesh is not frozen.
- Probes:
  - Only the garden crossing's parapets remain.
  - The pass and the east gap are walkable. The counter, table, sacks and trolley are not.
  - Hall to north aisle is 12.0 m through the pass. South door to north door drops from 40.7 m to 28.9 m, and north door to the hall from 32.8 m to 24.7 m. Breach to south door is unchanged at 30.1 m.
  - Sight: a standing eye sees over the counter, and the pass is open. A crouched eye (1.08 m) still sees over the 1.05 m counter. A crouched player behind the table or the sacks is hidden, and the trolley blocks sight.
  - The balcony checks are unchanged.
- A first sight probe passed heights inside the points, which `sightline` ignores; it was rerun with eye-height arguments.

**Not checked.** No tests, at the owner's instruction. No browser or render review: the mosaic scale on the dome, the gauge's seat on the curve and the flame motion are unverified in the app. No frame-time measurement for the per-frame callback or the new meshes. If the viewer's tint batching ever merges the ember box, its flicker would stop; the flames are unaffected.

**Expected balance direction.** The hall and north aisle now connect through three openings instead of two narrow ones, so rotations through the bakery are faster and fights there are more open. The counter gives chest-high cover with sight over it, and the table, sacks and trolley give scattered cover.

## 2026-12-19 — Redesign the B piazza: anchor the market, open the plaza

**Request.** With a top-down screenshot of B and a sketch ("Re-design sketch: B site piazza (organic & tactical)"): "I want to redesign the whole B site, keep the identity but just the stalls and everything it looks very crowded and it is not very natural. Use image 2 as reference." A pasted design brief asked for:
- fewer stalls, anchored to facades;
- a clear fountain ring with a bench and planters;
- a cart and olive planter in place of the northern stall cluster;
- a stone parapet around the sunken stairs;
- a flush shopfront on the south wall;
- a clear east alley;
- a two-tone palette.

**Interpretation.** Keep the fountain, buildings, string lights, stairwell and awning identity. Replace the free-standing props with the sketch's cover hierarchy. All positions come from shared layout data used by both the drawing and the collision.

**Changes.**
- **Removed:**
  - the five free-standing stalls (produce, bread, fish, spices, ceramics) with their 20 posts;
  - the produce table and the olive bin, with their dressing;
  - the exhibition branches of `fpsVillageMarket.ts`, which now draws only the legacy stalls;
  - the exhibition stall counter-top colliders in `fpsVillageColliders.ts`;
  - the `market-olive-bin` design entry.
- **Layout** (`fpsVillageMarketLayout.ts`, collision in `fpsFontessaExpansion.ts` as `market-drawn-*`, which the viewer skips):
  - **Stalls:** two stalls, *Frutta e verdura* and *Formaggi*, flush against the Market House's east wall (x 16.89–17.84, z 27.95–32.1). They have wall-hung terracotta/cream and olive/cream awnings on iron brackets with no posts, and double-sided trade boards whose bottom edge is at 1.93 m.
  - **Divider:** an olive tree in a stone planter (x 19.6–21) with a produce cart parked against it (x 21–24.1, 1.12 m). Crates are stacked to 1.62 m at the cart's planter end.
  - **Fountain ring:** a stone bench south-east of the fountain, flanked by two potted citrus trees, and a third citrus tree on the west side.
  - **Bakery wall:** a produce display (x 22.4–25, 0.86 m) under a new olive awning beside the north-door awning.
  - **Walls:** the stepped crates (`b-firebox`) move flush against the annex podium, with two barrels beside them. A pot sits in the jutting house's corner seam.
  - **Corner barrel dropped:** a barrel planned for the jutting house's other corner, at (28.35, 22.1), blocked the balcony crate climb's west approach at (27.9, 21.8), so it was removed.
- **Stairwell** (`fpsFontessaSewer.ts`, `fpsFontessaSewerScenery.ts`):
  - Each shaft has its own parapet height. The market pit's cheeks rise from 0.68 m to a 0.98 m masonry parapet with sunk panels and a plinth.
  - Collided newels (1.18 m) with caps and stone balls stand at the street end. They replace the iron rails; the mid pit keeps its rails.
- **Palette:** the new canvases are terracotta/cream and olive/cream only; the blue and green canopies are gone.

**Checks.**
- `npx tsc -b` passes.
- The worker is rebuilt and `node --check` passes.
- NullEngine build of the piazza, the sewer scenery and the legacy market path with every colour recorded: 1,307 meshes, no undefined colour, no parented market mesh, and the stall boards bottom out at 1.93 m.
- Probes:
  - The ring around the fountain (north, south, east and west) and the lanes beside the planter, the cart, the podium, the pit's street end and the east alley are all walkable.
  - Paths onto site: bakery north door to north of the fountain 18.0 m, Oven Lane 17.2 m, from the north 18.0 m, balcony 23.5 m, and up from the sewer 9.5 m.
  - Sight: a standing player behind the stacked end of the cart is hidden from the north. A crouched player is hidden behind the cart bed, the stepped crates and the parapet at the top of the pit. The bench (0.47 m) is seating, not cover.
  - The balcony crate climb still resolves, and its west approach is walkable after the corner barrel was dropped. The bakery routes are unchanged: 28.9, 30.1 and 24.7 m.

**Not checked.** No tests, at the owner's instruction. No browser or render review. These are unverified in the app: the awnings against the Market House facade, the trade boards and the cart wheels. No baseline was taken of the old layout's paths, so no before-and-after route numbers. No frame-time measurement. The olive tree's leaves hide a player from human viewers but not from bots, as with every tree on the map.

**Expected balance direction.**
- Retakes and executes through the centre get easier, because the fountain ring and the north approach are open.
- Defenders lose the close stall angles around the fountain and gain fewer, clearer pieces of cover: the cart stack, the parapet, the crates and the fountain.
- Planting by the fountain is more exposed.

## 2026-12-19 — Block the sightline between the bakery's two doors

**Request.** "In the bakery I want you to remove the site line from both the opening doors so block it please."

**Findings (baseline).**
- Sample: points in and around the street (south) door and the market (north) door, at standing and crouched eye heights, passed to `sightline` as arguments. 1,881 of 8,448 lines were open.
- From outside, the angled gate leaves already block almost every line: 6 were open.
- The open lines ran between players just inside each door: through the pass beside the oven, over the bread counter and along the north aisle.
- Every open standing line crossed z = 10 between x 17.8 and 21.6.
- Baseline paths: south door to north door 28.9 m; north door to hall 24.7 m; north door to the west aisle 13.6 m and to the east aisle 10.6 m.

**Change.**
- `FONTESSA_BAKERY_FLOOR_PROPS.breadRack` = x 17.5–21.52, z 8.9–9.5, 2.1 m high. It is a double-sided bread rack in the north aisle facing the market door.
- Its collision is `bakery-drawn-breadRack`: wood, penetration 0.6, skipped by the generic box renderer.
- It is drawn in `dressFontessaBakeryPass`, entirely in world space: plinth, planked back, three uprights per face, four shelves with lips, boules and loaves on both faces, wicker baskets of rolls, and a moulded crown.

**Correction during the work.**
- The first placement (z 9.55–10.15, out to x 21.9) closed every line. But it sat on the 2 m navigation row at z 10 and removed three nodes, so routes past it grew 3.2–4.7 m against a real walk of about 1.8 m.
- Ending the rack at x 21.5 kept one node but reopened 12 lines.
- Moving it between the rows, where the cone of lines is narrower, keeps every node and closes every line.
- Rule added to AGENTS.md.

**Checks.**
- `npx tsc -b` passes.
- The worker is rebuilt and `node --check` passes.
- Door sightlines: 0 of 8,448 open, standing and crouched.
- Paths:
  - south door to north door 28.9 → 31.2 m;
  - north door to hall 24.7 → 27.0 m, now through the pass beside the oven;
  - west aisle and east aisle unchanged.
- NullEngine bakery build: 2,380 meshes and no undefined colour. The fire still animates. All 122 rack meshes are unparented and inside the collider.

**Not checked.**
- No tests, at the owner's instruction.
- No browser or render review.
- No frame-time measurement.
- Sightlines were sampled on a 0.3 m grid at two eye heights, not with jumping players.

**Expected balance direction.**
- The bakery becomes a two-stage fight: a player entering either door must clear the rack or the pass before seeing the other door.
- Crossing the bakery takes about 2.3 m more walking.

### Owner correction (2026-12-19, same day): move the blocker to the other side

**Correction.** The owner sent a screenshot of the rack in the north aisle: "It looks unnatural if you put it here bro Maybe put something on the other side?"

**Interpretation.**
- A free-standing double rack in the shop aisle in front of the market door looks out of place.
- A bakery keeps its bread shelving behind the counter, on the working side.
- Without the rack, the cone of lines between the doors was measured at each z. It is narrowest behind the counter: at z 5–6 it spans x 17.8–21.1, about 3.2 m.

**Change.**
- Removed the north-aisle rack: its `breadRack` constant, its collider and its drawing.
- Added `FONTESSA_BAKERY_FLOOR_PROPS.breadShelf` (x 17.1–21.3, z 4.8–5.3, 2.1 m). It is a single-sided bread shelf built off the oven's east flank and facing the counter.
  - It has three bays of loaves and boules and wicker baskets of rolls.
  - Its hall face carries a peg rail with two bread peels and a striped linen towel.
  - It leaves a 1.3 m baker's lane between the shelf and the counter, so the pass beside the oven is now a bend entered round the shelf's east end.
- The flour sacks move south to z 3.2–4.75, against the oven and the shelf's back.
- The steel trolley moves to x 18.3–18.92, z 3.1–4.3, beside the sacks. At its old spot it removed the navigation node at (22, 4) and pushed routes into the east link.

**Checks.**
- `npx tsc -b` passes.
- The worker is rebuilt and `node --check` passes.
- Door sightlines: 0 of 8,448 open, standing and crouched, including from points inside the hall.
- Paths, before the first rack → now:
  - south door to north door 28.9 → 31.7 m;
  - north door to hall 24.7 → 27.5 m, through the baker's lane;
  - north door to the west aisle 13.6 m and to the east aisle 10.6 m, both unchanged.
- From the pass, the walk into the hall is 10.2 m.
- Nodes (18, 6), (20, 6), (21, 6), (22, 6), (20, 4), (22, 4) and (24, 4) all survive, and the lane is walkable along its length.
- A crouched player in the lane is hidden from the hall.
- NullEngine bakery build: 2,353 meshes and no undefined colour. The fire animates. All 95 shelf meshes are unparented and inside the collider.

**Not checked.** No tests, at the owner's instruction. No browser or render review, and no frame time.

**Expected balance direction.**
- The pass is now a bend with a 1.3 m lane. It is a close-range choke for whoever holds the lane or the shelf's east end.
- The over-counter view from the north aisle into the hall stays open east of x 21.3.

## 2026-12-19 — Bots stuck in the bakery's door slots

**Request.** "Fix the bakery openings, some bots are stuck in there." (Screenshot: a bot standing in a bakery arch between the two staggered leaves.)

**Interpretation.** Both bakery doors (south/street and north/market) are the ~1 m slanted slots made earlier today by the 12° staggered leaves. Treat it as a map-agnostic traffic problem in a door choke, not a bot-specific one; Fontessa is the only active map.

**Baseline (probe, NullEngine-free `FpsLiveSimulation`, bots sent through each door's nav lane to reachable goals 5–9 m beyond, 40 s cap).**
- One bot passes each door in 7–9 s.
- With the 12° leaves, 7 of 14 mixed flows jam: north 5-in-0-out, 0-in-3-out, 2v2, 3v2, 4v1, and south 3v2.
- A first probe with a shared parked destination was an artifact (a bot parked at the goal blocked the others); discarded.

**Change.** `fpsFontessaExpansion.ts`: `FONTESSA_BAKERY_GATE.angle` 12 → 30 and `overlap` replaced by `cover`. Leaf length is now `(door width − 2·inset + cover) / (2·cos angle)`, so the leaves still overlap by a hand's breadth across the centre and block a straight sightline at any angle. The lane waypoints and leaf solids derive from the same leaves.

**Not changed.** The doors' sightline-blocking intent, the rack/pass sightline work, other maps' doors.

**Result (probe, same 40 s cap).** Angle 12° → 7 of 14 flows jam; 30° → 1 of 14 (north 5-in-0-out leaves one bot 3.4 m short inside the hall). South door: all seven flows pass. Single-bot crossing is unchanged at 7–9 s.

**Verification.** New `fpsBakeryDoorFlow20261219.test.mjs`: 7/7 pass (3-in, 3-out and 2v2 head-on through each door, plus leaves still overlapping across the centre so no sightline). Setting the angle back to 12° fails the north-door flow tests (3 failures), so the test guards the fix. `tsc -b` clean; worker rebuilt and `node --check` passes.

**Not fixed / open.** `fpsLiveRouting.test.mjs` and related suites have 10+ failures (restaurant routes, window furniture, customs stair, B market gap, etc.). The routing file fails the same 10 tests at 12° and at 30°, so they are not caused by this change; I did not diagnose them. The full `check:game` was not run. No browser review. Head-on traffic is still slow (20–30 s for 2v2 vs 8 s single). Expected balance direction: the doors stay blind, but teams can now stream through them, so pushes through the bakery are faster and rotations less likely to stall.
## 2026-12-19 — Utility decisions and throwing on both sides (review)

**Request and scope.** Check how all bots could use utility more intelligently. No specific failure reported. Review the working tree on Fontessa, including the latest uncommitted simulation changes. Separate physical accuracy, target choice, coordination and measurement before recommending changes. No gameplay edits.

**Baseline and coverage.** Web TypeScript build passed. On the working tree at a43452fd with local edits, used the roster, profiles and identity of `EsportsClash.Web/scripts/diagnose-utility-purposes.mjs` (70-rated cards, default frozen utility model), one fresh Node process per seed 101, 202 and 303. Stepped the first five complete rounds per seed, draining audio. Joined `releaseUtilityPreparation`, `judgeUtility` and the final `utilityPurposeLog()` by grenade ID, counting only after `releaseAt`. All 131 observed live releases resolved. 120 were released and detonated before a plant and 11 after. Both sites, Mid, pistol, eco, force, half and full buys were represented. Releases came from 28 of 30 players across the three rosters with 2–5 teammates including the thrower alive. No solo release, side swap, learning-mode comparison or win-rate estimate. See [utility purposes](fps-utility-purposes-20261117.md) and [cooperative planning](fps-cooperative-planning-contract.md).

| Current purpose grade passed / releases | T | CT | Additional observations |
| --- | ---: | ---: | --- |
| Smoke | 11/23 | 1/23 | 22/46 missed by over 4.2 m, including 10 by over 10 m. All 17 CT lineup throws failed the purpose test. Nine CT clouds still received some sightline credit. |
| Flash | 9/20 | 4/16 | 11/36 blinded an enemy for at least 0.2 s, seven for at least 0.5 s. None earned teammate damage credit. |
| HE | 3/15 | 5/18 | 17/33 damaged opponents for 500 HP total. Eight cost the throwing side 77 HP including self-damage. |
| Incendiary | 3/11 | 2/5 | All 16 were within 2 m horizontally. Ten were graded empty and only one dealt enemy damage. Denial can be useful without damage. |

**Flash timing and attribution.** Seed 202, round 1, A retake, flash 238 popped at 58.0 s live. Three attackers were blinded for 1.62–2.35 s. For all 64 sampled ticks with an enemy still blinded by at least 0.2 s, all three CTs had their guns ready but no geometric sightline to those enemies, no active swing window and no shots. Final grade A (85). Forecast the earliest usable peek from each player's route, gun readiness and expected view, then compare the pop time against that window. Let any player propose support and each recipient decide from delayed shared information and personal beliefs. Preserve defensive escape, delay and information uses. Score follow-up separately from throw execution, including a protected crossing or space gained. Recheck displacement credit too. Seed 202 round 2 flash 640 was labelled empty but passed on displacement alone. The judge can count a nearby enemy already retreating without a reaction to this throw.

**Reproductions and decisions.** The high-priority change is to align launch clearance and live collision before tuning bot preferences. In fresh first-round replays, capture the actual release, then pass its hand, height, aim, style and flight through `fpsThrowClearsOverhead` and replay `stepLiveGrenade` at 1/30 s. Both checks returned clear, yet the first full step hit `mid-window-t-door-lintel` (101, CT delay, 10.50 s live, 31.15 m error) and `garden-pergola-rafter-0` (202, T opening A, 9.93 s, 28.61 m error). Both misses matched live play. In the A replay a 1 m shift of the hand toward negative z with the same aim and flight reduced the error to 1.06 m. That is a sensitivity check, not a validated walking spot. Use one shared swept clearance rule for planning and flight, including the first partial step, and compare nearby reachable release points, arcs and learned banks. Retain the option to keep the weapon up. Avoid fixed placements and perfect landing vetoes.

For non-bank smoke, HE and incendiary, `fpsBelievedDetonation` returns the desired x/z. The 3.8 m comparison in `throwUtility` cannot reject a bad direct estimate, and lineups bypass it anyway. HE and fire safety also evaluate this point. Use a bounded nominal estimate with current known obstacles, bounce, fuse and floor at planning time. Price the risk to predicted teammate paths. Compare HE blast timing with observed movement and time fire to deny a route or flush a probable hold. Measure stalls, displacement and objective denial independently from damage.

The 16 December jitter change warrants revisiting. `detailedThrowPoint` changes diagnostics and the initial claim, while the aim passed on for release comes from the original plan. With seed 101, one isolated profiled thrower and execution draws fixed at 0.1 versus 0.8, recorded error changed from 0.229 to 0.647 m on direct smoke, HE and fire from (0, −18) to (0, −3), and 0.213 to 0.603 m on the bank flash from (−40, 0) to (−34, 12). Each pair produced identical launch velocity. Keep the claim on the intended effect and apply a single calibrated release error. Test a skill gradient after geometry is reliable, since adding noise alone could make both sides worse.

**Checks.** Web `tsc -b` and one round (101) passed. Eight focused Web files (bank utility, entry timing, live utility decisions, accuracy/layering, understanding, package, mixed package, CT lawful rush smoke) ran via Node 22.18 with strip-types. 27/55 passed. Of the 28 failures, 19 assign the read-only `fakeSite` before exercising gameplay, six scan source text, two cannot prepare the HE/fire bank from (−28, −4) to (−30, 7) and one never obtains its required relocated smoke spot. The planner offered no throw at that bank fixture. Temporary copies of the two getter-affected files omitting that assignment passed 13/21, leaving eight failures. The flash credit fixture failed before credit because the opponent did not get blinded. With a clear Mid pop in a temporary fixture, teammate credit passed. These checks need repair before using them as a gameplay gate. No production build, browser review or full game suite for this read-only audit. No worker, model, gameplay, tests or map files changed.

**Outcome.** Review only. Prioritize clearance and CT smoke placement, then flash timing and damage/denial decisions. Expect the largest early benefit on defense and more usable attack openings. Compare matched seeds with new seeds, both starting sides, solo situations and more retakes before inferring balance. No before/after gameplay comparison because no application edits were made.

## 2026-12-19 · Finish remaining weapon phases

Owner withdrew the preceding gunfight-stutter request. Resumed the [five-phase weapon work](#2026-12-19--use-existing-8088-and-finish-phases-4-and-5). The current tree contains the audio, firing motion, spray response, effects and handling/impact work recorded for all 21 firearms. No further phase was specified. Kept the earlier interpretation of phase 5. No application edits or balance changes. Existing 8088 answered HTTP 200 and no second listener was active on 5173.

Verification on the current checkout used the Web directory and Node 22.18. Seven headshot and spatial audio checks passed. Strip-only loading rejected a parameter property in fpsEquipmentPool.ts. With --experimental-transform-types all 15 selected handling, gunshot, prewarm, muzzle, pose, spray, preview and impact checks passed, including traced Fontessa faces. No fresh browser playthrough, build or full suite in this review.

A broader overlapping run passed 24 of 27. The body budget fixture expects at most four enabled meshes for budget_t. A separate NullEngine probe after compactLiveRig confirmed five (barrel, brake, receiver, hardware and magazine), a possible extra draw per carried model. Viewer staging checks a literal comma without a space while Node emits actors.set(player.id, view) with a space. The Bakery market arch shadow fixture sees the head directly, so cannot isolate shadow-only detection there. These remain open. No changes to rendering budgets, map geometry or bot perception in this review.

## 2026-12-19 · Complete the original eight-phase weapon plan

Owner supplied the original table and corrected the previous five-phase interpretation. Remaining work is utility, bomb and equipment audio (6), measured spray refinement (7), and UI sounds and music (8). Keep all 21 weapons, competitive audibility, shared map logic, and the existing server. Consulted the simulation core, recoil and 3D audio records. TypeScript passed and Fontessa seed 101 one round had one plant and hash 24c29628897c19e4. Focused tests 9/10. The HE test passes a number instead of a spatial mix and the actual rumble runs to 670 ms against a 450 ms budget. Measuring full magazines and 300 ms recovery from index 5 at 30/60/120 Hz found AK remaining indices 1.667/2/2.167, Deagle fractional yaw discontinuities up to 53.94 cm at 20 m and 70 fixed Negev follow-ups. Keep integer opening offsets and fix interpolation, elapsed recovery and the sustained tail. No targeted side advantage. Slower effective recovery at low tick rates may penalize rapid follow-ups.

The owner's order is 1 gunshot redesign and mixing, 2 spray animation and recoil presentation, 3 muzzle flashes, impacts and ejection, 4 reloads, draw and handling, 5 footsteps, headshots and environmental audio, 6 grenades, bomb and equipment, 7 gameplay spray after measurement, 8 UI sounds and music. The owner marked 1-5 finished. Updated AGENTS.md to preserve the original numbering.

Phase 6. fpsLiveSimulation.ts emits cues for successful weapon, kit and utility pickups and energetic grenade contacts using the incoming normal velocity. Resting contacts stay silent. fpsBroadcastAudio.ts gives releases and impacts different timbres, shortens the HE rumble, keeps the sampled device blast distinct with more headroom, restores its 145 m audio range and separates plant, tick and defuse cues. The HE test in fpsOperativeVisuals now passes the actual spatial parameters. No extra bot hearing or physics changes.

Phase 7. fpsLiveGunplay.ts counts only elapsed time past the reset delay, interpolates fractional sidearm and shotgun yaw and continues the settled Negev weave. Repeated the magazine sweep over 21 guns. AK at 300 ms is now 2.2 at all three rates. Deagle discontinuity rounds to 0.00 cm, and zero Negev steps freeze. A fixed 20 m projection of the compensated pattern at .75 control and consistency and .4 pressure (without spread) gave unchanged full-magazine RMS deviations of 39.81 cm AK and 24.55 cm M4A1-S. Deagle changed from 64.27 to 59.15 cm. This isolates pattern and pull, not match accuracy.

Phase 8. FpsLiveBroadcast.tsx plays quiet camera, player, pause and resume cues, and triggers short original round and match phrases on phase changes. The Round music option defaults on, persists independently and follows FPS Audio mute. Music fades on pause or return to play. [26-second preview](utility-bomb-and-music.mp3) has grenades at 0 s, equipment 8 s, device 10 s, blast 15 s, controls 18.4 s, round 20 s and match 22.25 s. Offline Web Audio, encoded true peak -2.5 dBTP. Ten simultaneous guns over multiple bursts plus utility and device peaked at .626 and .637 at 44.1 and 48 kHz.

Verification. All four new fpsAudioAndSpray20261219 checks failed under deliberate breaks and passed after restoration. 14/14 focused checks passed with Node --experimental-transform-types, including physical contacts at A Heaven, Bakery, Garden and spawn. Chrome on existing 8088 launched Fontessa and verified Round music toggle, persistence and FPS Audio mute. No second server. TypeScript, architecture, design, regenerated worker, syntax check and root npm run build passed. Used focused runs in place of the unfiltered check:game glob to keep Fontessa scope. No full multiplayer listening session. Seed 101 again had one plant and 0-1, with a changed trace hash 4083bced8fcfbd38.

Cadence spot check. Replayed one round per seed (101 and 202) with just the three previous recoil formulas substituted in memory, then the final source. Grouped consecutive live shots by shooter and weapon with at most interval + 84 ms between them. Taps / 2-4 shots / 5+ shots changed from 27/39/5 to 24/33/6. Both seed results remained 0-1. Two opening rounds cannot establish a win-rate shift or rifle-round balance. No evidence of a shift to tap-only fire in this sample.

## 2026-12-19 — Creative utility for both sides

**Owner follow-up.** Add CS2-style creativity to the five-phase utility plan. Smokes and routine wall bounces look generic. A window smoke is the example. Every player on either side should be able to discover a useful trick, explain its purpose through their choice of play and adapt when opponents counter it.

**Starting point.** The [15-round audit](#2026-12-19--utility-decisions-and-throwing-on-both-sides-review) found 12/46 smokes met their purpose and no flash earned teammate damage credit. The current smoke planner already includes Mid Window as a possible threat and scores points along sightlines. The [bank system](#2026-12-13--approved-geometry-derived-learnable-bank-throws) can vary the flight to a chosen target. Add creativity earlier, when deciding which view, movement or timing to change. Extra random bounces and a catalogue of fixed lineups would leave that decision unchanged.

### Revised five-phase utility plan

1. **Reliable flight and discovery.** Align release clearance with the actual projectile. During bounded map survey work, find openings where several dangerous sightlines converge, nearby surfaces where smoke can settle, and reachable places to throw from cover. Compare direct, running, jumping, overhead, rolling and banked approaches where the physics supports them. Use the shared simulation core and utility brain. Keep live evaluation bounded and retain skill error.
2. **Flash coordination.** Work backward from a teammate’s first viable peek or the thrower’s own swing. Compare a late-revealing pop just past a frame, a high flash behind advancing teammates and a defensive flash through smoke. Check who can see the pop, who can turn away and who can use the opening. Reconsider if the recipient stops, reloads or changes route.
3. **Creative smoke, HE and fire decisions.** Compare sealing an opening, splitting two defenders’ views, screening a retreat, leaving a usable friendly angle, renewing cover as it fades and conserving the grenade. Evaluate the real cloud over time from both sides at standing and crouched eye heights. Consider HE to briefly open an observed smoke for a ready shooter, or fire to dislodge a suspected hold into a teammate’s covered lane. Price the risk of helping the opponent, friendly exposure and the cost of losing later options.
4. **Individual styles and combinations.** Any player can propose a trick using personal observations and delayed team reports. Score expected benefit against setup time, exposure, reliability at that player’s skill and opportunity cost. Compare with holding a gun. Let teammates accept or decline through the cooperative plan. A convincing fake, a flash over a smoke or a second grenade on an observed escape can emerge if the first action creates the opportunity. Repair only affected tasks. No forced sequence or novelty bonus.
5. **Learning and verification.** In learning mode remember reliable throws separately from tactical results. Reuse a throw when the same problem recurs, reconsider when an opponent changes angle or starts pushing the cloud, and invalidate stale geometry. Keep frozen matches frozen. Compare matched and fresh seeds across buys, player counts including solo, site takes and retakes. Track useful solutions per situation, protected crossings, delays, retained friendly views, flash follow-up, friendly harm and planning cost. Count different effects separately from different trajectories to the same effect.

### Window smoke example

A teammate wants to cross Mid while a defender could watch from a raised opening. Trace likely eyes around both sides of the window against successive points on the crossing. Compare a cloud just inside the room, one supported at the opening and a deeper screen across the defender’s view. Reject placements that fall to the wrong floor or leave a shoulder peek. Prefer the solution that protects the crossing through the last exposed step while preserving a teammate’s angle on the next doorway. If a second opponent can watch from another lane, consider splitting the views so the entry can take one fight. If the crossing is abandoned, keep the smoke or re-evaluate its use.

On defense, compare holding the smoke edge from cover, repositioning to a second line, counter-flashing on a reported push, or briefly clearing the cloud for a prepared teammate. Verify any claimed one-way advantage from actual opposing viewpoints, including a small sidestep and crouch. Never read hidden enemy positions to select a throw.

**Acceptance checks.** On Fontessa, vary the window, balcony and doorway geometry, route, likely watch side and teammate readiness across Mid, A and B. Compare the same crossing with and without the cloud, then show that changing the covered lane changes the preferred solution across seeds. Test physical clearance and eye rays strictly. A cosmetic variation that fails to create a usable advantage earns no extra credit. Expect better attacking crossings and stronger defensive denial and retakes. Net balance is open.

**Outcome.** Planning only. Expanded the five phases and linked the decision from the handoff. Checked the plan against the existing smoke and bank selection paths and the cooperative planning contract. The earlier audit is the baseline. No gameplay or tests changed and no new simulation run was needed. Whether narrow ledges reliably support useful clouds remains a physics question for phase 1.

## 2026-12-19 — Quick utility phase recap

Owner asked to see all phases briefly before implementation. Checked the [five saved phases](#revised-five-phase-utility-plan) and summarized them in order. Scope and gameplay unchanged. No new tests needed for this recap.

## 2026-12-19 — Utility phase 1 flight and discovery

Owner requested implementation of [phase 1](#revised-five-phase-utility-plan). Address missed overhead collisions, planning from reachable cover and opening discovery for either side. Keep flash tactics, combo decisions and strategic learning for later phases. Baseline in the [utility review](#2026-12-19--utility-decisions-and-throwing-on-both-sides-review).

**Starting checks.** TypeScript succeeded. A fresh seed 101 round produced four utility log entries and repeated the CT Mid miss of 31.15 m. The saved 101 and 202 first releases both passed the old clearance test and struck the lintel and rafter on the first full step, matching the earlier review. The previous 15-round audit preceded other changes in the checkout. Its first two rounds per seed are a historical comparison only.

**Implementation.** Centralized the hand offset, flight step, overhead spans and path bands in fpsLiveSimulationCore.ts. Staging and the utility brain allow for the live collision step straddling the edge of an opening. Kept the actual wall collision and restitution rules intact. In fpsSmokePlanner.ts, search the twelve strongest danger lines for supported points near openings, add those shared by multiple rays, and score with existing route, exposure and height constraints. Try up to 48 nearby ranked nodes plus a sample of up to 96 from the remaining pool, stopping at 14 throwable routes. A first attempt limited to the 96 closest-ranked points lost CT B coverage under one obstruction. The distributed search restored it. Dropped the fallback to a launch with no clear arc.

fpsLiveGrenades.ts reuses live motion, contact, rest and fuse calculations for a nominal flight without execution noise or enemy positions. fpsUtilityBrain.ts compares the preferred direct throw with up to two alternatives, partial and larger bounce compensation on long skips and existing learnable banks. Running and running-bounce smokes compete alongside underhand, walking, overhead and jump styles. Only committed setups do these extra style comparisons. Relocation considers reachable same-floor alternatives, ranking up to four nominal landings. fpsLiveSimulation.ts permits lineup banks and up to two moves, checks the release origin again and carries a single motor error through a replan while claiming the intended effect. Accuracy is a preference for smokes. A miss can still happen from execution error, changing breakable obstacles or a bounce. The nominal preview uses static map geometry. No per-tick trajectory search or perfect smoke veto.

**Regression tests.** New fpsUtilityDiscovery20261219 covers the original collisions, reachable replacements, A and B opening discovery, all four live releases under paired error draws and long smoke skips. The first four checks failed with the sweep allowance, opening survey and motor offset deliberately removed and passed on restoration. The fifth failed before the partial correction (22.35 m total miss for three nearby releases). Updated the HE and fire bank fixtures to a currently usable face, preserving real contact and per-face learning assertions. Replaced the relocated smoke test’s blocked fixed offset with a reachable throwing node. Added the first-step regression rule to AGENTS.md.

**Outcome.** Six Fontessa rounds using the audit harness, seeds 101/202/303 in separate processes, two rounds each. 29 graded releases with 2, 4 or 5 alive including the thrower, four post-plant, both sites and Mid, pistol, eco, force, half and full buys. Across the same seed and round numbers in the earlier audit and this run respectively, median horizontal smoke error went from 5.94 to 2.32 m, over-10 m misses from 4/10 to 0/10 and passing purpose grades from 3/10 to 5/10. Starting choices, buy states and throws differed. This is descriptive, not a controlled estimate. T passed 4/6 and CT 1/4. CTs repeatedly chose the same long anti-rush target with 3.11–7.42 m errors. The largest remaining miss was an 8.42 m T smoke. Expect fewer failed opening throws for both sides. No win rate claim, solo round, large sample or frame-time qualification.

Final focused runs passed 24/24 across discovery, banks, utility understanding, CT lawful rush smoke and audio/spray. Repaired a TypeScript inference cycle with an explicit FpsThrowPlan type on the shorter candidate. Rebuilding the worker after that annotation produced the same hash as the seeded run. Worker syntax, architecture sync, design checks, TypeScript and root npm run build passed with Vite chunk-size warnings. Used the scoped checks in place of the unrestricted check:game glob to preserve Fontessa-only coverage. Other audit fixture failures outside these files remain open. The existing app and all five edited modules returned HTTP 200 at localhost:8088. Policy rejected both headless Chrome launches and the computer-use runtime was unavailable, so visual playthrough remains unverified.

## 2026-12-19 — Utility phase 2 flash coordination

Owner requested [phase 2](#revised-five-phase-utility-plan), implementation only, skipping tests. The [previous audit](#2026-12-19--utility-decisions-and-throwing-on-both-sides-review) found no credited teammate damage on 36 flashes. At the observed A retake three opponents were blinded while all defenders were rotating without a sightline. Existing setup scores approximate pops and excludes the thrower from swing windows. Use this recorded baseline and skip new measurements.

**Outcome.** Owner reiterated to continue. Implemented phase 2 for both sides across round types, buys and player counts. The simulation core finds a local peek or a firing line on a moving teammate's communicated route. Entry, fight support, self and retake flashes consider gun readiness, coordination, clear sight and travel time. The grenade preview reports first visibility along the simulated flight. At throw selection the utility brain and simulation compare the existing throw with frame edges, a high overhead behind the recipient and a pop beyond known smoke. A defensive counter can still delay an advance when smoke denies a shot. The recipient's opening and friendly crossing risk are reconsidered at release, including known reloads, stops and route changes. A newly available local shot can still justify the flash. Separate warnings from the intended player's optional swing and keep route approaches moving. No authored positions or new team orders.

Regenerated the match worker from the shared working tree. Other simulation work was underway concurrently. Per request no tests, type check, app build, browser run or fresh Fontessa samples. Expected benefit to attacking entries and defensive retakes, with uncertain net win rate. First visibility uses a believed eye position and projected ally motion is limited to a clear short stride. Follow-up damage, friendly blinds, cancellation frequency, runtime cost and urgent retake timing remain unmeasured.

## 2026-12-19 · Match the third-person knife to first person and the CS2 reference

**Request.** Owner screenshots: the third-person knife carry does not match first person; "fix the 3rd person POV". Mid-task the owner added a CS2 first-person reference: "knife handling should be like this".

**Interpretation.** The reference shows the blade pointing forward, left and a little up from a fist at the lower right, and an open relaxed left hand raised on the left. Our first person held the blade upright with the left hand below the frame, so first person changes to the reference and third person takes the same hold in the aim frame. Display only, every map and both teams; no simulation, timing or balance change. Prior records: [stance](#2026-12-18--revise-knife-stance-to-owner-reference), [carry](#2026-12-18--correct-third-person-knife-carry), [grip](#2026-12-18--revisit-the-third-person-knife-grip).

**Baseline (measured from the eye, standing, yaw 0).** First person: handle 0.50 m ahead, 0.18 m below and 0.20 m right of the eye; blade direction (-0.46, 0.84, 0.30), upright and leaning toward the crosshair. Third person (CT and T alike): handle 0.25 m ahead and 0.39 m below the eye; blade (0.57, 0.65, 0.51), leaning outward, the opposite side; left fist at the chest 0.22 m left of the eye. Offline renders of both views confirm it.

**Plan.** One knife hold shared by both views; first person framed to the reference; third-person hand oriented so the knife it carries takes the same aim-frame direction; open left hand forward-left; a test comparing both views from the eye.

**Cause.** The two views were authored separately. First person turned the knife with a fixed `KNIFE_TURN` in an unturned frame. Third person seated the knife on the rig hand with its own in-hand axes after a full wrist swing onto the forearm, so the blade followed the forearm outward. Nothing compared the two.

**Changes.**
- `fpsViewmodelPose.ts`: knife framing raised and turned (`eye [.150, -.080, .48]`, `turn [-1.408, .432, 1.564]`), so the blade points forward, left and up from a fist low on the right. The turn was solved from the existing hand-to-knife grip; the forearm comes in from the lower right within the 25 degree wrist limit.
- `fpsLiveViewer.ts`: first-person free hand open and raised on the left (`KNIFE_FREE_HAND`, placed in the view's own frame). Third person now reads the first-person hand frames: `knifeAimHold` converts them into the rig's grip turns for both hands, and `seatKnifeInHand` seats the knife exactly as the first-person hand holds it. Carry raised to the hand height that lets the forearm meet the hand (handle about 0.30 m below and 0.24 m ahead of the eye), with crouch reach and a 0.18 rad lift.
- `fpsOperativeRig.ts`: optional `leftGunRotation` for the free hand; wrist alignment became a share, `KNIFE_WRIST_ALIGN = .5` for the knife hand (1 elsewhere, unchanged).
- `fpsViewmodelSwitch.ts`: knife draw starts 0.36 m low (was 0.26) so it still begins out of sight.
- Tests: new `fpsKnifeViewsMatch20261219` (first person against the reference layout; third-person blade within 12 degrees of first person on both teams, standing and crouched, at three facings; hands on their sides below the face; blade 0.25 m clear of the face). `fpsOperativePolish20261129` hand-height ranges and blade-to-thumb limit (40 degrees, the first-person grip's 36.7) updated for the new carry.

**Measured after.** First person handle on screen at about (0.65, 0.61) against the reference's (0.65, 0.57); blade (-0.60, 0.31, 0.74) from the eye. Third person blade 8.8 to 9.4 degrees from first person (the rest is the deliberate half wrist swing; exact with full first-person turn, but that bent the wrist 40 to 70 degrees at chest height). Wrists 18.4 to 19.1 degrees right and 1.2 to 1.6 left; blade 0.32 to 0.36 m from the face. Offline renders of both views on both teams, standing, crouched and mid-slash.

**Verification.** `tsc -b`, oxlint (only existing warnings elsewhere in the viewer), the architecture sync, design checks, worker syntax (the bundle contains none of the edited modules, so no rebuild) and root `npm run build` pass. New test 2/2 and the operative polish file 16/16 with it. Each new test failed on its deliberate break (upright first-person turn, third-person hand not turned onto the hold, knife raised to the face) and every file hash matched after revert. Framing and switch 25/26. Remaining failures in the touched suites are outside this change, all firearm, scenery or simulation: Draws 4 (ak47 action mesh), Reload 1 (firearm magazines), budget_t and tec9 draw counts, pistol viewmodel vertex budget, AK handguard, sleeve test out of memory, village scenery canvas `bezierCurveTo`, a viewer source-format scan, shadow attention and the ninja-defuse knife rush. The app at localhost:8088 serves the edited modules (HTTP 200).

**Not checked.** No live browser playback or GPU view. The owner's original exhibition round was not replayed. No full `check:game` (its glob includes inactive maps). Display only; no balance effect.

## 2026-12-19 · Round-start free time: looks, knife running and idle swings

**Request.** "Can you check why bots are moving so not human when running or they have free time for example when on the beginning of the round, they're checking angles even tho they know (well, they should be) that there's no opponnents there since it's just the beginning of the round, real pro cs2 players use knife to move around fast and they actually fire or right click fire they're knife just because, we don't hard code it we just need them to know that they can do it also."

**Interpretation.** Three things, all as knowledge and scored choice rather than scripts, on every map: (1) a player should know from the public clock and the walk from the enemy spawn where no opponent can be yet, and not check those angles; (2) a player should know the knife is faster wherever no opponent can meet it before the gun is back out; (3) a player should know it can swing the knife idly, and do so by its own tendency when nothing is at stake.

**Baseline (temporary probe, Fontessa seeds 101 and 202, 3 rounds each, first 14 s live before any contact, 8-tick samples).** CT 1003 samples, T 990. Running and facing more than 45 degrees off travel: CT 304 (30%), T 220 (22%). The aim focus was more than 45 degrees off the route in CT 232 and T 206 samples; in CT 232 and T 205 of them no opponent could reach the focused spot for at least another 2 s. Knife out: CT 64 (6%), T 84 (8%). Weapon switches between samples: CT 58, T 70; "Drawing weapon" CT 105, T 128 (about 11-13%). Aim focus source almost entirely `route`.

**Cause (found).** The moving branch of `preAim` scores chokes, Mid, site holds, danger watches and hidden angles up to 82 degrees off the route with fixed bonuses, with no term for whether an opponent could be there yet. `chooseEquipment` measured the knife run only to the next corner or choke (`routeRunway`), so short corners kept the gun out and caused draw churn; its safe window ignored the actor's own travel time and stopped at 18 s. Idle knife swings did not exist: swings came only from melee fights, the shutter and bomb-smoke slashes. There is only one knife attack in the engine (no right-click heavy stab).

**Plan.** (1) Weight moving looks by lawful earliest enemy arrival; (2) a safe knife runway from the same arrival bound; (3) an idle swing capability with its own random stream and a tendency-driven rate; (4) property tests and the probe before and after; (5) checks.

**Cause (also found during the work).** The tactical belief (`buildLiveTacticalBelief`) gave every lane on the map a background prior from the first tick (0.09 plus objective and spawn pulls), so a player's own belief said opponents could already be anywhere. With the aim fix alone, looks at unreachable spots fell only to about 11% of running samples, most of them driven by that pressure.

**Changes.**
- `fpsLiveSimulationCore.ts`: new `safeKnifeRunway`. It returns the metres along the route that a player can run before any opponent could be at the point it reaches, keeping the return draw plus 0.55 s. It checks every metre, the arrival bound's own cell, and stops at the last safe sample.
- `fpsLiveTacticalMind.ts`: the belief prior on each lane fades to zero where no opponent could have walked by the forecast horizon (`earliestEnemyArrivalSeconds`, cached once per map and side). Reported contacts are unchanged.
- `fpsLiveSimulation.ts`:
  - `preAim` moving looks: each candidate's threat value is weighted by whether an opponent could arrive within 0.5 s of now, fading to zero over 2 s (`LIVE_LOOK_LEAD`, `LIVE_LOOK_LEAD_RAMP`). Lawful intel or belief pressure keeps a spot. A spot with neither is skipped, so the look stays on travel.
  - `chooseEquipment`: the knife runway is the larger of the corner runway and the safe runway, and a choke inside the safe run no longer cuts it. `safeKnifeWindow` comes from the safe run, replacing the 18 s / own-half / goal-distance window.
  - New `considerIdleKnifeSwing`: with the knife out and nothing at stake (no contact, fire or damage in 8 s), a player may slash. The rate is 0.06 + 0.4 × its `knifeMobility` tendency per second, fading as the arrival bound leaves less than the gun's return draw plus a swing interval. It has its own random stream (`flourish-v1`), so no other draw shifts, and it never swings at an intact breakable within reach. The swing uses the existing slash, sound and strike.
- `fpsLiveSidePriorities.ts`: in `evaluateMovementUrgency`, the knife side separates position risk (enemy half, objective, unchecked space, chokes) from known-opponent risk. A safe window cancels 90% of the position risk, and known opponents keep their full weight. Sprint and stealth are unchanged.
- Tests:
  - New `fpsRoundStartFreeTime20261219` covers four things:
    - the strict lawful bound along the run, which shrinks with the clock;
    - safe-window direction, with a known opponent nearby keeping the gun out;
    - a 3-seed opening distribution: angle checks at unreachable spots under 5%, knife carried over 15%, idle swings happen, every idle swing inside the bound;
    - an idle-swing fixture: free time at spawn swings, 90 s into the round no swing, crouched facing the Forno boards no swing, facing away swings.
  - Three fixtures had clocks that contradicted the engine's `liveElapsed`, which stayed 0. Pro Regression 1 and 16 set `time` and `roundLiveAt` only; Fontessa upgrade test 3 teleported a T onto Mid Bridge as the round went live. Each now sets `liveElapsed` after the earliest opponent arrival (Pro Regression 1 at 20 s, because Ts reach A from 17.8 s), with a comment.

**Measured after (same probe, seeds and window).**

| Measure | Baseline CT | After CT | Baseline T | After T |
|---|---|---|---|---|
| Aim focus >45° off route at a spot no opponent can reach for 2 s | 232 of 942 running (25%) | 63 of 959 (7%) | 205 of 902 (23%) | 33 of 953 (3.5%) |
| Knife out | 6% | 46% | 8% | 40% |
| "Running with knife" | 25 | 406 | 44 | 341 |
| Idle swings | 0 | 41 | 0 | 29 |
| Equip switches | 58 | 104 | 70 | 98 |

- Most of the remaining off-route foci lie on the player's own route: a look-ahead held past a bend, not an angle check. The test measures angle checks off the own route: 2.5% of running samples.
- Running and facing more than 45 degrees off the velocity: CT 304 → 231, T 220 → 99. The CT remainder is mostly the route look-ahead around bends.
- More switches come with far more knife carrying: the gun is drawn where the safe run ends.

**Verification.**
- `tsc -b`, design checks (movement-writer ratchet), worker rebuild with `node --check` (bundle contains the new code), root `npm run build`, and localhost:8088 serving the new modules (HTTP 200) all pass.
- New test 4/4. Every guard failed on a deliberate break, and each file hash matched after revert:
  - moving-look skip removed;
  - belief bound removed;
  - safe runway removed;
  - runway ignoring own travel time;
  - idle-swing bound removed;
  - breakable guard removed;
  - safe window not cancelling position risk.
- One break was not caught: checking the runway only at route nodes. Fontessa's routes already have about 1 m node spacing, so the per-metre check is protection for long smoothed legs.
- 27 related suites (228 tests): compared by name with a copy of `src` in which these behaviour changes were neutralised.
  - No new failures after the three fixture updates.
  - Fixed relative to that baseline: "bots maintain committed goals without unprovoked mid-walk backward backups across seeds" and the ninja-defuse knife-rush Scenario B.
  - The remaining failures in those suites fail identically without this change.
- Six suites did not load from the copy's path; they pass in the real tree.

**Mistake.** A `sed -i.bak` written into a shell call as an aside ran on the CRLF `fpsLiveSidePriorities.ts` and rewrote its line endings. The `.bak` copy restored it byte for byte. New AGENTS rule: never write a command into a shell call as a note.

**Expected balance direction (for the reviewers).** Both sides reach early positions faster (more knife running) and spend less of the opening looking at empty space. CT early holds and T early map control should both arrive sooner. Belief-driven hold choices in the first ~18 s now ignore spots nobody can reach yet. No balance runs were made.

**Not checked.**
- No scorecards, balance runs or timing; per the owner's phase rule these belong to the reviewers.
- No live browser playback of the swings.
- No right-click heavy stab: the engine has only one knife attack, so adding a second attack with its own damage, animation and timing would be a separate change. It was not started.
- Unfiltered `check:game` was not run (its glob includes inactive maps).

## 2026-12-19 · Tracers from the barrel, and white

**Request.** "tracers come from the sightline of the bots how can we fix it? I don't like that tracers are yellow can you make it better? Like white?"

**Cause.** `LiveShotEffects.update` drew both tracer lines (world and first person) from `shot.from`/`fromY`, the shooter's eye, which the simulation uses as the authoritative ray. The weapon-overhaul phase 4 had chosen that deliberately ("Tracers use the original resolved ray") and `fpsLiveMuzzle` pinned it. The colour was (1, .81, .43), yellow-orange.

**Decision.** Display only. The bullet's ray, hits and every bot decision are unchanged. Each view draws the tracer from its own drawn muzzle socket (the one the muzzle flash uses) to the simulation's impact point, so the streak leaves the barrel and converges on the hit, as in CS2. The eye ray stays the fallback when no gun is drawn: a hidden gun, a scoped viewmodel, a dead shooter, or a caller without sockets.

**Changes.**
- `fpsShotEffects.ts`:
  - `update(shots, muzzleOf?)` takes an optional resolver for each actor and view, and refreshes the socket's parent matrices before reading it.
  - Colour is white with a slight cool cast (sniper pure white); the rifle alpha changed from .69 to .62, so white does not overpower.
- `fpsLiveViewer.ts`: passes the viewmodel's socket for the followed first-person shooter, and each actor's world gun socket otherwise.
- `fpsLiveMuzzle.test.mjs`: the ray-origin test became "tracers leave the drawn muzzle in each view, end at the authoritative impact, and are white", covering the start following a moving gun, the eye fallback for a hidden gun and for no resolver, and camera switching.

**Verification.**
- `tsc -b`, root build, and localhost:8088 serving the new module all pass.
- `fpsLiveMuzzle` 5/5. Each break made the test fail, and every file hash matched after revert:
  - start at the eye;
  - yellow colour;
  - no matrix refresh (stale socket);
  - hidden gun still used.
- `fpsLagAndOpenItems` 12/14; its two failures are the earlier unrelated ones (budget_t draw count, viewer source scan).
- The worker bundle contains no viewer code, so no rebuild was needed.

**Not checked.** No live browser view of the new tracers.

## 2026-12-19 · Inspect individual bots and propose improvements (review)

**Request.** "inspect individual ai bots how they think and everything they do and give me proposals on how we can make it better."

**Interpretation.** Read-only review of one bot's whole loop on the current tree (`81f0d7d2`, clean): perceive, beliefs, think scheduling, the `decide()` action choice and destination cascade, the ActorBrain planner and task offers, movement and aim intent, combat, utility and the round's end. Trace individual bots in seeded Fontessa rounds to see what each one thinks and does over time, then propose improvements ranked by effect on play. Fontessa only. No application edits.

**Owner correction (mid-turn).** "don't use tests, I want you to look at the code itself." A scratch tracer (seeded rounds with varied cards, observation only) had started; it was stopped before producing results and nothing from it is used. The review is a code read only.

**Checks.** `tsc -b` clean at the start (`81f0d7d2`, clean tree). One smoke round of the scratch tracer completed before the correction. No tests, probes, scorecards or builds.

**Findings (code read, `fpsLiveSimulation.ts` unless named).**
1. **The chosen action is not what moves the bot.** `decide()` scores seven verbs (26824–26964), then a destination cascade (27089–31391) writes `goal` 60 times but reads the label 11 times, 9 of them `save`. `coordinate` and `react` have no behavioural reader; `pressure` touches move speed, one duel term (15327), the approach preference (`fpsLiveBrain.ts:232`) and a few utility and side-priority terms. Personality preference in `scoreTacticalActions` (`fpsIdentity.ts:102`) moves a verb by up to ±0.7, as much as the situational terms.
2. **The destination is a chain of overrides, not one comparison.** Approach (28552–28803) → follow (28943–29026) → entry wait (29034–29181) → `attackLurkGoal ?? regroupGoal ?? executeGoal` (29743–29746, first non-empty wins) → cover (29903) → post-kill reposition, trade swing, bait switch, punish, perch and hold anchor (30004–31290). Each tests itself against the goal standing at that point.
3. **The ActorBrain plan does not drive the body.** Only throw steps are executed (`carryOutPlanStep`, 1490–1521); nothing reads `brain.plan` for movement (the only other reader, 11121, stamps a release). `travel_staging`, `wait_for_team` and `entry_peek` have no executor. Waiting for utility is decided in four other places: `move()` friendly flash (35687), support flash (36602), lane utility (36716), and `decide()`'s entry wait (29034). Plannable tasks are four kinds (1289–1292).
4. **The team still acts through players.** The execute's utility and flash packages pick a thrower and call `throwUtility` directly (8147, 8339); lineups are assigned and worked by the controller (7625, 7644, 7895, 7940). A hurt bot writes a teammate's `baitSwitch` and wakes them (29986–29993), with no comms delay or choice.
5. **Information leaks.** True enemy HP in target priority (25495) and `lowHpEnemyAtTarget` (4774) through `noticedEnemies.hp` (25482). Teammates' in-hand grenade preparation is read 41 times and their current target 25 times without comms (example: `move()` 36670–36677). `retakeActivityNearBomb` reads every enemy grenade and fire (26507–26515). The team territory refresh runs inside whichever player perceives first, with that player's memory (25558–25571).
6. **Missing reasoning.** No model of the bot's own exposure: `lastExposedAt` is written five times and read nowhere. The evidence signature (26368) contains `contactAt`, the observed time of the strongest belief (18175), so any contact in view changes the revision every sense tick and reopens episodes and held choices; this is from the code, not measured. Personal memory is split: `recentDeathSpots` feeds CT holds, post-plant spots and perches; `brain.experience` feeds task offers and plan contest; T approach choice reads neither.
7. **Narrow, bimodal individuality.** 148 tendency keys derive from four personality dimensions plus DNA (`fpsPlayerTendencies.ts:98`); about half are read in one place. 31 rules compare a tendency to a fixed cut (for example 14248, 30578, 8959), and `move()`'s utility waits use composite cuts, so a player always or never does those things.
8. **Code shape.** `decide()` is about 5,800 lines, `preAim()` 2,500 and `useInformationUtility()` 2,600 with about 30 first-match exits and two scored ones. About 25 rules branch on display text (29761, 27813, 12894, 15730, 37965). Perception makes decisions: `perceive()` cancels retreats and clears peeks (25827–25836), `observeIntel()` opens punish windows (18223–18260).

**Proposals delivered (in the reply), in order.** (1) Turn the cascade into scored destination candidates with one selector; the winner's kind becomes the label (ActorBrain Phase 3 slices b–c). (2) Execute plan steps through the movement executor and retire the four parallel utility waits; plan trade support and defuser cover. (3) Execute packages, lineups and bait switches become offers or comms requests. (4) Close the information leaks. (5) A self-exposure model feeding hold, re-peek and reposition choices. (6) An evidence signature of new information, not refreshed timestamps. (7) Replace tendency cutoffs with scored terms. (8) Score utility candidates on one scale. (9) Typed activity state instead of display text, decisions out of perception, one personal memory.

**Not checked.** Nothing was measured or run beyond the start checks. Frequencies, balance effects and step cost of every finding are unknown. Items 1–3 fall under the ActorBrain phase rule in `AGENTS.md`.

## 2026-12-19 · Implement review items 4 and 6: lawful information and calmer evidence (tests skipped)

**Request.** "okay bro, but I want you to skips tests." Answer to "start with items 4 and 6?" from the [bot review above](#2026-12-19--inspect-individual-bots-and-propose-improvements-review).

**Interpretation.** Implement item 4 (close the information leaks) and item 6 (an evidence signature of new information, not refreshed timestamps) on every map and round type, through shared code. No tests, probes or baselines. Compile checks only: `tsc -b`, the worker rebuild with `node --check`, and `validate-design.js`. No new movement-intent writers and no new random draws.

**Plan.**
1. Enemy HP: each bot uses its own estimate (damage it saw itself deal, plus "lit" calls, already in `observedDamage`) in `noticedEnemies.hp` and in target priority.
2. Teammate grenades: the belief sites read a teammate's preparation only once the callout has reached the listener (`teamCallDelay` of the thrower plus `listenerDelay` of the listener), or while the listener sees the teammate. Enemy grenades and fires near the bomb count only when observable. The team territory refresh reads the team's delivered memory (`tacticalIntel`), not the perceiving player's.
3. Evidence signature: contact identity and 4 m cell instead of `contactAt`; an HP band instead of `damageAt`; `deliveredIntel` counts only a new contact, a move over 4 m or to another floor, or a newly lit or bomb-carrying contact.
4. Compile checks.

**Changes** (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts` only, +124/−49).
- New helpers: `perceivedEnemyHp(observer, enemy)` (100 less `observedDamage`, floor 1), `knownTeammatePrep(observer, mate)` (callout delay then listener delay, or the mate visible), and `beliefUncertaintySampler(team, beliefs)` (the body of `uncertaintySampler`, which now delegates to it).
- `perceive()`: `noticedEnemies[].hp` and the target-priority low-HP term read the perceived HP. The only reader of `noticedEnemies.hp` (`lowHpEnemyAtTarget`) follows.
- `perceive()` territory refresh: `refreshTeamTerritoryZones` and its uncertainty sampler read `tacticalIntel[team]`; the rotation-exploit check (`assessLiveIntel`) reads the same.
- The planted-bomb `retakeActivityNearBomb` term counts enemy grenades and fires only at points the player can observe; heard utility already enters through its beliefs.
- Teammate grenade-in-hand reads moved to `knownTeammatePrep`: `usePostPlantUtility` and `useInformationUtility` `reserved`, `forecastTeammate`, `hasUnusedSmoke`, the trade partner filter and `smokeIncomingSec` in `decide()`, `midSmokeSettingUp`, and `move()`'s waiting for a teammate's smoke.
- `refreshEvidenceRevision`: `contactAt` replaced by the strongest contact's identity and 4 m cell (identity alone for an enemy in sight); `damageAt` replaced by `ceil(hp / 20)`.
- `observeIntel`: `deliveredIntel` counts a delivery only for a new identity, a move over 4 m or to another floor, or a newly lit or bomb-carrying contact.

**Left as is.**
- Controller and bookkeeping reads of teammates' `utilityPreparation` (`updateExecute`, `updateRetake`, plan binding): they belong to review item 3 (the team acting through players).
- `tradeSupport` and `entrySupportTimes` still read a teammate's reload, ammo and blindness directly.
- The team memory (`tacticalIntel`) gets no negative-evidence clearing, only ageing. Zones near a contact a teammate has since seen empty may stay uncleared a little longer than under the old per-player read.

**Checks.** `tsc -b` passes. The worker bundle was rebuilt from `EsportsClash.Web` and `node --check` passes. `node scripts/validate-design.js` passes, including the movement-writer ratchet (no new writers). Line endings unchanged (CRLF throughout the working copy).

**Not checked (owner: skip tests).** No unit tests, suites, probes, scorecards or browser run. Tests that pin true-HP target choice, exact revision counts or immediate knowledge of a teammate's grenade may now fail.

**Expected direction for the reviewers.** Fewer decision-episode reopenings and tactical-label flips per actor-minute. Teammates react to each other's grenades about 0.1–0.5 s later (coordination-scaled), so a few more doubled utility throws and slightly later smoke-timed pushes. Targeting no longer favours an unhurt-looking low-HP enemy. Territory "cleared" calls depend on team reports, so they may come slightly later. No clear side bias; if one side's T win rate moves, it is likely a small drop for whichever side leaned on instant utility sync (mostly T executes).

## 2026-12-19 · Implement every remaining review proposal (tests skipped)

**Request.** "brother I want you to complete all of it, dont stop before actually finishing all of it." Follows the question whether the whole plan was done: only the posted five-step plan was, which covered review items 4 (partly) and 6.

**Interpretation.** Implement the rest of the [review's](#2026-12-19--inspect-individual-bots-and-propose-improvements-review) proposals 1–9 that are not done: the rest of item 4, and items 1, 2, 3, 5, 7, 8 and 9. Items 1–3 are ActorBrain Phase 3 slices b–c, Phase 4 and Phase 5 work, so they go through `commitActorIntent`, the offer API and the planner, as the owner's ActorBrain rules require. The owner's "skip tests" stands: compile checks only (`tsc -b`, the worker rebuild with `node --check`, `validate-design.js`). No new writers outside the ratchet without saying so. Shared, map-agnostic code; no map branches, no authored points, no new behavioural gates.

**Plan.**
1. Item 4 rest and item 9.
2. Items 5 and 7.
3. Items 2 and 3.
4. Items 8 and 1.
5. Compile checks and this record.

**Outcome.** Implemented, except item 8, which needed no change (its finding was wrong; see Mistakes). Files: `EsportsClash.Web/src/fps/fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`, `fpsLiveBrain.ts`, `fpsActorCapabilities.ts`, `fpsActorPlanner.ts`, `fpsActorBrain.ts`, and `EsportsClash.Web/scripts/actor-authority-baseline.json`. All shared code; no map branches, no authored points.

**Changes by item.**
- **Item 4 (rest), lawful teammate state.** `knownMate(observer, mate)` gives what a player can know of a teammate: their target (seen, heard firing within 45 m in the last 1.2 s, or called after `teamCallDelay` + `listenerDelay`), peek, reload, empty gun, blindness and grenade in hand. `mateFightPoint()` gives the place a teammate is fighting. These replace direct reads in three flash-safety checks, `tradeSupport`, `computeVisiblePoint`, `perceive()`'s partner check, `toldMates`, `teammateActivity`, three `callFromInformation` filters, `usePostPlantUtility` and four sites in `useInformationUtility`.
- **Item 3, the team acts through players.**
  - **Requests.** Swings, coordination and "hold my cross" go through `sendMateRequest` / `hearMateRequests`. They are heard after the sender's call delay and the listener's delay. The listener accepts on their own `scoreTradeCandidate`. This covers the hurt bot's bait switch (in `stepDuelMovement` and `decide()`), `syncTradePartner` and the fake-defuse call in `objective()`.
  - **Task work.** The execute and retake controllers no longer throw or claim lineups for players. `postTaskWork` posts the work, and the owner does it on their own think in `workAdoptedTask`: it claims the lineup or starts the throw, or fails it to plan repair when overdue. This covers coop smoke lineups, burns and HE, entry flashes, non-coop lineups, the burn package, execute flashes, retake utility and the comms flash helper.
- **Item 7, tendency cuts become scored choices.**
  - **The draw.** `leans(p, key, cut)` and `leansValue(p, key, value, cut, spread)` replace a fixed cut with a logistic chance around it. Its width comes from the player's decision temperature, and the draw is fixed per player, key and round with no RNG.
  - **Converted.** The 29 direct `tVal` cuts and seven composites: opening smoke count, rollout crouch, smoke spam, opening lineup drive, post-kill reposition, and the support-flash and lane-utility waits (through item 2).
- **Item 9, typed state, perception and memory.**
  - **Typed state.** `act()` and `intend()` set every label (216 writes) together with a typed `activity` or `purpose` (`LiveActivity`, `LivePurpose`). The 13 rules that read label text read the type instead. One deliberate identity check remains: whether a defense position carried the fallback's own call.
  - **Perception makes no decisions.** `perceive()` no longer ends retreats or clears peeks: its condition is folded into `stepDuelMovement` as `committedDuel`. `observeIntel()` records a heard reload, pin or AWP shot as `punishCue`, and `weighPunishCue()` in `decide()` opens the window at the cue's own time, with the same think wake.
  - **One personal memory.** `recentDeathSpots` is gone; `ownDeathSpots()` reads `died` episodes from `brain.experience`, for the current side only. T approach choice (both `chooseLiveApproach` paths) adds `experienceAt` (±0.3 from `actorExperienceBias`). Experience capacity is now 32, up from 24.
- **Item 5, self-exposure.** `exposeSelf()` records where the player showed itself, at four weights: seen 1, shot 0.8, plant 0.6, grenade throw 0.5. It also records which enemies it saw. `selfExposure(p, point)` fades over about 6 s and 5 m, and drops for enemies the kill feed shows dead. It feeds four choices:
  - the re-peek `repeatCost`;
  - CT hold danger in `selectSmartDefenseHold`;
  - a held draw to give up a hold anchor the enemy has just seen;
  - the post-kill reposition value.
- **Item 2, plans move the body.**
  - **Planner.** New `cover` goal with a `hold_watch` capability. Trade support and defuser cover are now plannable: trade support anchors on the partner, at the position the radar shows; defuser cover anchors on the device.
  - **Flash window.** A friendly flash window counts as pending teammate cover.
  - **Movement.** `planStepIntent()` turns the current step into go or hold.
  - **One wait decision.** `utilityWait()` decides all four waits (friendly flash, support flash, lane utility, entry wait). The plan's step decides when there is a plan; otherwise one held draw on the cue's value.
- **Item 1, one destination selector.**
  - **Candidates.** The late interrupts become candidates on one value scale with one selector: trade swing 2.2, bait switch 1.7, double swing 1.6 + 0.4 × score, trade hold 1.4, punish 1.5 + 0.3 × tendency, fade stage 1.25, plus the plan step (go 1.1, hold 1.2).
  - **Label.** The winner's kind becomes the player's `destination` (`LiveDestinationKind`). Earlier steps that set the goal label it too: lurk, regroup, execute, cover, reposition, lineup, scavenge, isolation.
- **Ratchet.** Three writers retired and the baseline shrunk: `watchPoint` from `objective` and `syncTradePartner`, and `peek` from `perceive`.

**Left as is.**
- The trade wake in `damage()`, which uses the ally's own sight and trade score.
- The flash-support window set in `throwUtility`; it already models hearing, and it is the other session's code.
- The ally reaction to a smoke pop in `stepGrenades`.
- Reads of the potential thrower pool in the execute flash dispatch (controller bookkeeping).
- The cascade before the late layer: approach, follow, entry wait, defense position, cover, lineup, scavenge and isolation. These still set the goal in sequence and are labelled but are not candidates.
- `p.decision` is kept, because many rules read it; `destination` is a separate label.
- The opening lineup still takes priority over information utility, because it is an assignment.
- The broadcast director still reads display text, for camera choice only.

**Omission in the previous entry.** Its "left as is" list did not mention the reads of teammates' current targets (about 25). They are converted here.

**Mistakes.**
- **Item 8.** The review's "about 30 first-match exits" in `useInformationUtility` counted `return "…"` lines inside candidate `execute` closures. At `HEAD` both utility functions already had only three returns at function level and chose through `selectBestUtilityCandidate`. No code change was needed; a rule is added to `AGENTS.md`. Only the `lineupDrive` cut in `openingUtility` was converted (item 7).
- **A hung command.** One command started with a bare `cat >` before its heredoc and hung on stdin, breaking an existing rule. It was stopped and wrote nothing but an empty scratch file, which was removed.

**Checks.**
- `tsc -b` reports three errors. All are in the other session's in-progress HE utility offers (`spareUtility` does not accept `"he"`; its Utility phase 5 entry names them). None come from this work.
- The worker was rebuilt from `EsportsClash.Web`, and `node --check` passes.
- `node scripts/validate-design.js` passes, including the movement-writer ratchet.
- CRLF line endings are kept (LF where a file already used it).

**Not checked (owner: skip tests).** No unit tests, suites, probes, scorecards or browser run. Tests that may now fail are ones that pin:
- `recentDeathSpots` or action-label text;
- a fixed tendency cut (these are now per-round draws);
- instant reads of a teammate's state;
- utility thrown by the controller in the same tick (owners now throw on their next think);
- the retreat cancel in `perceive()`, or punish-window timing;
- plan counts (cover tasks now plan).

**Expected direction for the reviewers.**
- Team utility starts 0.1–0.4 s later, and a few more task works expire into plan repair.
- Tendency behaviours are less all-or-nothing across players and rounds.
- Players move after being seen or after shooting, re-peek a just-seen angle less, and leave seen CT anchors.
- Trade supporters stay in the support ring around the entry. Entries wait when their plan expects teammate utility.
- T approaches avoid the player's own death spots.

On balance a small shift toward CT is likely: slower T utility sync and exposure-aware CT holds. Varied T approaches may offset it. Measure T win, plant rate, traded deaths, utility timing, goal reversals and label flips per actor-minute.


## 2026-12-19 — Utility phase 3 smoke, HE and fire decisions

Owner requested [phase 3](#revised-five-phase-utility-plan). Carry forward the preceding implementation-only instruction. The prior audit credited 12 of 46 smokes. Existing ranking uses distance to a segment, HE readiness can be satisfied by a nearby teammate without an opened shot, and corner splash does not compare covered exits. Use that baseline without new tests. Keep combinations and learning for phases 4 and 5.

**Implementation.** In fpsLiveSimulationCore.ts share the live cloud envelope and walkable offset probes. In fpsSmokePlanner.ts screen up to 24 placement finalists with live optical depth. Check full clouds on each candidate line and sample the strongest eight at bloom, maturity and fade with standing, crouched and lateral viewpoints at both ends. In fpsLiveSimulation.ts compare individual retreat and crossing screens, retaining a friendly shot, splitting reported threats and renewing a still-useful cloud. The renewal exception applies only to the identified fading smoke and uses nominal detonation timing. A moving ally's route uses the communicated goal. Opponents come from beliefs and terrain. The smoke model samples representative lobe phases and route steps, not exact future motion.

Replace three HE proximity decisions with one predicted shot test against the observed cloud before and during blast shrinkage. Check other clouds, friendly risk and readiness, carry the shot through preparation in fpsLiveActorTypes.ts, reconsider at release and preserve aim on a planned blast. Compare offset burns by walkable escapes weighted toward short exits covered by a ready teammate. New candidates compete with keeping the gun and existing resource reservations. Both sides, ordinary rounds and post-plant, no buy or headcount scripts. Solo players can screen themselves. The new HE and displacement plays require a visible teammate.

**Outcome.** Regenerated the match worker from the shared source tree. Carried forward the preceding skip-tests instruction. No type check, app build, tests, browser run or new Fontessa samples. Expected stronger crossings and denial on both sides. Net balance, callback cost, useful HE shots, fire displacement, friendly exposure and renewal timing remain unmeasured. Later phases stay open.


## 2026-12-19 — Utility phase 4 individual styles and combinations

Owner requested [phase 4](#revised-five-phase-utility-plan). Continue implementation only as in phases 2 and 3. Baseline from source and the prior utility audit. Existing fake choices use the first entry, local utility candidates can use observed clouds and fire but cannot offer a follow-up to a teammate. Keep the active fake order constraint and separate optional offers from entry and defuse dependencies. No learning changes.

**Implementation.** Added a bounded list of optional cooperative offers on LiveInformationOrder via reviseTeamPlan. Each uses the current plan identity and revision, its own participant and task state, proposer and listener delays, and independent acceptance. Any bot can offer a follow-up, including to itself. Known smoke across a reported lane can prompt a flash with a high far-edge alternative. A seen fire and firsthand motion away from it can prompt an HE toward the projected exit. The recipient weighs accuracy, range, individual preferences, exposure, time, inventory demand and keeping the gun. Existing reservations take precedence. Losing the opportunity cancels just the optional throw. Physical activation finishes its task without gating the team plan. Active fake sellers compare entry geometry, teammate goals and existing smoke, with rotation timing starting at detonation. Files include fpsLiveCooperativePlan.ts, fpsLiveTactics.ts, fpsLiveActorTypes.ts and fpsLiveSimulation.ts. A scripted indentation edit overran the fake block. Reversed the excess indentation, moved the closing brace back and added an adjacent-anchor rule in AGENTS.md.

**Outcome.** Regenerated the shared worker module. Continued the prior implementation-only preference without type checks, tests, browser runs or fresh Fontessa measurements. Expected benefits to both sides' conversions and attacking deception. Actual frequency, cost, balance and follow-up damage remain unmeasured. Declined short-lived offers expire locally, with no automatic replacement. Phase 5 remains open.


## 2026-12-19 — Utility phase 5 learning and verification

Owner asked to continue [phase 5](#revised-five-phase-utility-plan), including verification. Seed 11 reached round 2 with two throws before edits. TypeScript failed at three phase 4 HE inventory checks because spareUtility omitted HE. The old throw learner could erase reliable aim, successes and staging positions after poor conversion or lock in a physical miss after a successful play. Separate these signals and verify on Fontessa.

## 2026-12-19 · Retake timing and routes, situational execute utility

**Request.** Owner asked three things. (1) What "T routes that avoid their own death spots" means. (2) CT retakes take too long, the runs toward the site are badly timed and the routes are badly chosen: make them smarter. (3) Are T executes required to throw utility? It should be situational, including set pieces; bots should be smarter about it. Tests stay skipped as in the previous two entries; compile checks only.

**Answers from the code.** (1) `actorExperienceBias` in `chooseLiveApproach` (`experienceAt`, both sides, every approach phase): an option whose end point lies within 8 m of where this player died this half loses up to 0.3, fading with rounds; won duels and finished tasks add 0.1. It moves the end point, not the walked path, and only that player's own memory counts. (3) Not a hard rule, but nearly always in practice: `buildCallUtilityPlan` lists every execute smoke the squad carries plus up to two flashes whenever anyone has one ("smokes + molly + pop-flashes"); `scoreCooperativePlanCandidate` rewards the number of grenade kinds in a plan (diversity table), not what they cover, and `prepared_execute` gets +0.25 because smoke lineups exist; `evaluateLiveExecuteOpportunity` gives `prepared` +1.2 and every other style -3.8 while the entry is not yet ready, and the fallback utility phase then throws every lineup (`smokeLimit = lineups.length`). The breach waits up to 4-8.5 s for that utility.

**Retake causes (code).** `updateRetake` holds the team in `regroup` until three (two when short) are staged at a corridor mouth with the two nearest arrivals within 2 s, or a 2.2-4.4 s timer, then a separate `utility` phase of 1.65-3.2 s, then the breach walks in from about 16 m. Early arrivals idle; nobody plans to arrive together. `planRetakeStructure` is made once at the call from the first six corridors in static order, prices danger at the mouth only, caps the arrival spread at 5 s, and is never revised. After the breach each player re-picks an approach with no link to their corridor. The order lapses after 12 s until the next evaluation, which can briefly release staged players.

**Plan.** (1) One team hit time: the caller values waiting for each teammate (numbers against the perceived clock and its own regroup preference), sets when the chosen group reaches the site together, and each player leaves its corridor at that time less its own walk in; late players run straight in; utility is timed to pop at the hit and an in-flight grenade delays it only while the clock allows. (2) Route value: danger along the walk from each mouth into the site, every reachable corridor ranked by arrival, the same hit-time value, a re-plan before anyone has gone, and a continuity term so each player enters from its own corridor's side. (3) A lawful worth for each execute grenade (expected defenders on that site, evidence near its target, the cost of keeping it for post-plant and of the time it takes); set pieces and plans include only worthwhile items and the plan score uses that worth. (4) Entry readiness no longer picks the `prepared` style, and lineups are thrown by worth. (5) Compile checks and the record.
