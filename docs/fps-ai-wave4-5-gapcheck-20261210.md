# Waves 4 and 5 gap check: P5, P6, P8.3, P13, P7, P15 and P16 (2026-12-10)

Audit only. No source, test or git state was changed, and no simulation was run. Line numbers refer to the working tree on 2026-12-10, which includes the main session's uncommitted increment 4 edits. Every finding comes from reading the source.

Statuses follow CHECK §19: gap confirmed, already satisfied, or not inspected.

Owner decisions recorded on 2026-12-10, which these plans assume:
- CT site guards are scored, with no forced anchor.
- The opening-pusher cap becomes a scored value.
- Authored per-map go-here point lists are removed from bot behavior and kept only as fixtures.
- A T win rate of 42–56% is the balance regression band.
- The kill feed and alive counts are public. A shooter's belief that the target died comes from a perceived cue (P36–P37).
- P7 stays in Wave 5.

## 1. Verdicts

| Proposal | Wave | Status | One line |
|---|---|---|---|
| P5 Weapon-aware positioning | 4 | gap confirmed | Three separate hand-made weapon models drive positioning: the `liveWeaponRangeFit` curve, fixed `preferredRange` constants, and step thresholds in `selectSmartDefenseHold`. None of them uses the calibrated shot model, and none prices armor, ammunition, draw time or penetration. |
| P6 Adaptive fakes | 4 | gap confirmed | A fake is a play flag chosen at round start. It is sold in a fixed `fakeWindow` behind `roundVariant` thresholds. The pivot gets a flat prior once utility was thrown, whether or not the opponents responded. Grading rewards "utility thrown". |
| P8.3 Opponent conditioning | 4 | gap confirmed | Habits become exploits through hard sample and rate thresholds (`>= 2`, `>= .35`, `rounds < 5`), and only the single top exploit is kept. Nothing models what the opponent can have learned about our own repeats; our repeats are only ever discounted. |
| P13 Opportunity cost | 4 | gap confirmed (partial) | `homeDuty`/`siteProtection` and `contain`'s `setupGap` already price what is given up. The individual action softmax, scavenging, chasing and utility spending price no lost responsibility, timing or later utility value. |
| P7 Mental adaptation | 5 | gap confirmed | Losses enter softmax confidence twice. Every player answers a setback in the same direction, scaled only by `pressureSensitivity`. The same loss raises reaction time, aim error and think and sense intervals through two scalars. |
| P15 Human-like imperfections | 5 | partly satisfied; gap confirmed in three places | The mechanism exists: episodes, temperature, attention debt, delayed comms and retention. Three random or threshold gates remain. The decision temperature is the same for every player, so estimation error does not depend on skill. Diversity per personality has not been measured. |
| P16 Decision vs execution | 5 | gap confirmed | `evaluateProRound` mixes round result, kills, KAST and clutch wins into one `overall`, and that drives `setback` relief. Round outcome relieves `setback` a second time. Utility grades add kill conversion, and playbook learning counts round wins only. |

Recommended order: P5, then P13 and P8.3, then P6 in Wave 4; P16, then P7, then P15 in Wave 5. P6 consumes P8.3's expectations and P2's evidence wakes. P7's relief path changes with P16. P15 is re-measured last.

## 2. P5: weapon-aware tactical positioning

**What CHECK asks.**
- Continuously weigh the player's own weapon against the opponent's perceived equipment, reusing `liveWeaponRangeFit()` and the economy reads.
- Category preferences are preferences, never restrictions.
- Factors:
  - armor, health and ammunition;
  - movement accuracy and draw time;
  - penetration;
  - confidence in the enemy-equipment read;
  - available utility;
  - attributes.
- Use the same calibrated combat model as gunplay, with no second uncalibrated model. AGENTS records that an uncalibrated self-estimate reversed the headshot gradient.

**What the source does.**
- The calibrated model already exists. `chooseLiveAimPoint` (`fpsLiveGunplay.ts:340–380`) returns the expected seconds to a kill per aim zone. It uses:
  - the trace's own volumes (`liveAimRegionHit`);
  - measured steadiness (`liveAimSteadiness`) and `LIVE_TRACKING_LAG`;
  - the weapon's spread, damage, falloff, pellets, armor scale and fire interval;
  - aim evidence.

  It is already used for aim (`fpsLiveSimulation.ts:7183`) and for the punish choice (`:4041`). It is not used for positioning.
- `liveWeaponRangeFit` (`fpsLiveWeapons.ts:142–165`) is a hand-written curve per category, such as rifles at 0.98 up to 28 m and SMGs at 1 up to 14 m. Its consumers:
  - the T and CT play ranker (`fpsLiveTacticalMind.ts:482`);
  - duel tradeoffs (`fpsLiveSimulation.ts:3975`);
  - trade evaluation (`:4088`);
  - the utility choice (`:11541`);
  - other bounded checks (`:1827`, `:6352`, `:6687`).
- `preferredRange` is written twice with different constants:
  - `:2538`: sniper 16, entry 6, low HP 12, else 9.
  - `:7841–7845`: sniper 18, shotgun 4.5, SMG 6, entry 6, low HP 12, else 10, plus fixed offsets from `inferEnemyWeaponProfile` counts (`ecoSignal >= .8` → +4, shotgun seen → +6, heavy → +4, sniper → −2).
- `selectSmartDefenseHold` (`fpsSpatialAwareness.ts:257–266`) uses step thresholds: a sniper gets +0.8 at a 20 m or longer max range and −0.35 otherwise; SMGs and shotguns get +0.7 within 13 m. This is a third model.
- `inferEnemyWeaponProfile` (`fpsLiveIntel.ts:129–140`) drops beliefs older than 8.5 s or below 0.25 certainty, then counts by hint. Confidence enters as a cut-off, not a weight.
- The economy read (`fpsLiveEconomyRead.ts:5–15`) exposes booleans: `awpLikely`, `stackLikely`, `lowUtilityLikely`.
- No position score uses penetration. The position danger uses opaque sightlines (`fpsLiveMap.ts:996` notes penetration was made opaque for one log stack). Armor, ammunition and draw time are not position inputs.

**Verdict: gap confirmed.** Positioning has three uncalibrated weapon models, and none of them is the one gunplay uses.

**Preserve:**
- `chooseLiveAimPoint` and its calibration;
- the economy tracker's estimates (`estimatedAvgCash`, observed counts);
- the intel weapon hints;
- `liveWeaponRangeFit`'s duel and utility consumers until each is migrated.

**Plan.**
1. **Add `liveExpectedEngagement(weapon, range, self, enemy)` in `fpsLiveGunplay.ts`.** It returns expected time-to-kill both ways from `chooseLiveAimPoint`'s maths:
   - our weapon against the belief-weighted enemy weapon mix;
   - our HP and armor, and the enemy's believed armor;
   - our ammunition.

   It adds no new constants: spread, damage and falloff come from `LIVE_WEAPONS`. Enemy equipment is a weighted mix: `inferEnemyWeaponProfile` returns certainty sums, and the economy read becomes probabilities from `estimatedAvgCash`. It replaces no consumer yet.
2. **Give the play ranker a calibrated fit.** `fpsLiveTacticalMind.ts:482` takes the expected-engagement advantage at `distance(point, watch)` in place of the curve. `selectSmartDefenseHold`'s step block (`fpsSpatialAwareness.ts:257–266`) uses the same value per visible entry.
3. **Replace both `preferredRange` constant tables** (`:2538`, `:7841`) with the range that maximises the advantage over the candidate set.
4. **Penetration:** cover whose solids carry `bulletPenetration` gets a partial exposure, read from the existing trace rules. This is optional and depends on Wave 2's P4 per-sector exposure, so the sector cache can carry it.
5. **Delete `liveWeaponRangeFit`** once its last consumer migrates. Check with `git grep` first.

- **Files:**
  - `fpsLiveGunplay.ts`;
  - `fpsLiveTacticalMind.ts`;
  - `fpsSpatialAwareness.ts`;
  - `fpsLiveSimulation.ts`;
  - `fpsLiveIntel.ts` (weighted profile);
  - `fpsLiveEconomyRead.ts` (probabilities);
  - `fpsLiveWeapons.ts`.
- **Likely breakage:**
  - sniper holds move;
  - CT perch choices;
  - T approach `rangeFit`;
  - tests that copy curve values (`fpsFightQualityUtilAndSens20261202`, `fpsLiveTactics`);
  - balance.
- **Tests:**
  - **Strict:** the expected engagement matches traced shots within a tolerance on a fixture, against the engine's own volumes, like the headshot calibration test. Break: drop the armor scale; the test fails.
  - **Direction, multi-seed:** a sniper's chosen holds watch longer ranges than a rifler's; a shotgun's watch shorter ranges. Break: invert the advantage sign; the test fails.
  - **Invariant:** worse believed enemy equipment (eco versus full buy) never lowers the advantage at any range. Break: drop the enemy-mix term.
  - **Property:** a confident enemy-AWP read shifts mean watch range down for non-snipers, and a weak read shifts it less. Break: use the boolean instead of the weight.
- **Probe metric:** distribution of hold-to-watch distance per weapon category; engagement distance at first shot per category; Rifling and Sniping fidelity ρ in the scorecard (reviewers).
- **Dependencies:**
  - Wave 2 P4 (sector exposure for penetration);
  - Wave 1 P1 (one approach context, so `preferredRange` has one home);
  - Sol P38–P45 calibration (CHECK §24 stage E) for the final numbers.

## 3. P6: adaptive fakes and tactical deception

**What CHECK asks.**
- Deception is an objective inside the existing tactical opportunity evaluator, not a scripted set piece.
- `FakeValue` = opponent response + objective opportunity + deception confidence − resource cost − time cost − isolation risk.
- The IGL never gets confirmation of a rotation without lawful evidence.
- Each fake converts, continues, cancels or reassesses on evidence.
- A fake is graded by its contribution to the round.
- High Shotcalling improves evaluation and does not unlock a mechanic.

**What the source does.**
- The fake is chosen at round start:
  - `fake_execute` is an archetype weighted in `liveTacticWeights` (`fpsLiveTactics.ts:94`);
  - `this.fakeSite` is set from the play flag at round start (`fpsLiveSimulation.ts:781`);
  - the seed play sets `fakeOpenBelow: .65` and `fakeWindow` (`fpsLivePlays.ts:62`, `:70`).
- Selling is scripted:
  - Opening routes go to the fake site when `roundVariant < fakeOpenBelow` (`:1032`, `:1837`).
  - Fake flash and smoke candidates are scored with constants (`.82+…`, `1.1+…`) and run only while `liveElapsed < fakeWindow + bias·8` and the thrower is the lurker or the caller (`:6567–6585`).
  - Each fake throw opens a rotation-exploit window (`openRotationExploitWindow`, `fpsLiveTiming.ts`), whatever the response.
- The conversion is unconditional. Once utility has been thrown (`fakeSoldAt`), the evaluator gets a flat `rotate:${idealSite}` prior of +0.28 (`fpsLiveSimulation.ts:5563`). It gets it whether or not any rotation was seen or heard.
- Grading: `fpsLivePlaybookExecution.ts:137–148` gives +0.3 for "sold fake" (utility thrown), +0.25 for any pivot milestone and +0.25 for a plant.
- The evaluator has no deception option (`fpsLiveOpportunities.ts:5`). It does read lawful rotation forecasts (`forecast.rotations`, `:177–178`), which is the response evidence CHECK asks for.
- A micro-level fake plant (`:11209`) is gated by `decisionMaking > .48` plus a random draw (see P15).

**Verdict: gap confirmed.** The fake is a scripted set piece with a fixed window, and its conversion ignores the opponents' response.

**Preserve:**
- `forecast.rotations`;
- the rotation-exploit timing windows (as evidence, not triggers);
- the playbook lineage fields (`fakeWindow`, `fakeOpenBelow`), which stay serialisable (`fpsLivePlaybook.ts:40–64`) even when unused, for append-only lineage compatibility;
- the `fake` play kind in the T individual ranker (`fpsLiveTacticalMind.ts:385`).

**Plan.**
1. **Add a `fake` option to `evaluateLiveTacticalOpportunities`** (`fpsLiveOpportunities.ts`). Its value is:
   - plus: expected defender response from lawful inputs (P8.3 expectation, defenders believed near the real site, rotation readiness);
   - plus: objective value at the other site (the existing site terms);
   - minus: utility cost (stock that later plays need, from P13);
   - minus: travel time against the clock;
   - minus: isolation of the selling players (existing spacing terms).

   High Shotcalling enters only through the caller's existing judgment noise.
2. **Make conversion evidence-driven.** While a `fake` order runs, `forecast.rotations` toward the fake site raises `rotate`/`execute` at the other site. No response leaves the fake to decay; a lost seller is ordinary evidence. Delete the unconditional `fakeSoldAt` prior (`:5563`). P2's evidence wake makes the response visible within the cadence.
3. **Let `fake_flash`/`fake_smoke` candidates exist only under a `fake` order.** Their scores derive from the order's value. Remove the `fakeWindow`/`fakeOpenBelow`/`roundVariant` gates and the lurker/caller restriction (`:6567–6569`, `:1032`, `:1837`). Keep the play fields readable for lineage.
4. **Grading.** `fpsLivePlaybookExecution` grades a fake by observed response (rotations recorded in the forecast) and conversion, not by utility thrown. This is P16's decision-versus-outcome split applied to fakes.
5. **Round-start archetype.** `fake_execute` remains a prior, not a schedule.

- **Files:**
  - `fpsLiveOpportunities.ts`;
  - `fpsLiveSimulation.ts` (`:781`, `:1032`, `:1837`, `:5563`, `:6567–6585`);
  - `fpsLivePlaybookExecution.ts`;
  - `fpsLiveTactics.ts`;
  - `fpsLivePlays.ts` (comments only).
- **Likely breakage:**
  - `fpsLiveOpportunityIntegration` and `fpsLiveCallerDecisions` option counts;
  - playbook fidelity numbers;
  - fewer fake throws in quiet rounds;
  - T balance;
  - call loops if the fake's own utility counted as response (guard: own-team utility is never response evidence).
- **Tests:**
  - **Invariant:** identical lawful knowledge with different hidden CT positions gives identical fake values (CHECK §18.2). Break: read the true defender positions.
  - **Direction, multi-seed:** a heard or seen rotation toward the fake site raises the other site's execute value; no response does not. Break: drop the rotation term.
  - **Invariant:** own-team utility never counts as an opponent response. Break: include own grenades.
  - **Property:** the fake rate falls when the opponent model shows no history of responding. Break: ignore P8.3's expectation.
- **Probe metric:** fakes per T round; the share of fakes followed by a lawful rotation read; conversion latency from response to call; T rotation-response rate (`audit-live-opportunities.mjs`).
- **Dependencies:** Wave 1 P2 (evidence wake); P8.3 (expectation); P13 (utility cost); Wave 3 P14 (teammate forecasts, for selling-team spacing).

## 4. P8.3: opponent conditioning and adaptation

**What CHECK asks.**
- Extend the existing opponent tendency and habit systems with confidence-weighted observations.
- Patterns to cover:
  - opening utility, early contact and site preference;
  - rotation, hold position and late execution;
  - saving.
- The IGL evaluates repeat, exploit or abandon continuously.
- No hidden opponent state judges whether conditioning worked.

**What the source does.**
- **Observation is lawful and bounded:**
  - `recordFpsOpponentPattern` (`fpsOpponentPatterns.ts:15–35`) takes sight contacts at confidence 0.55 or more, over a 6-round window;
  - `recordFpsObservedOpponentRound` (`:119–137`) keeps per-round habit flags;
  - the cross-match model is `recordFpsOpponentRound` / `fpsCounterPrior` (`fpsLivePlaybook.ts:265–320`).
- **Interpretation uses thresholds:**
  - `knownFpsSniperTendency` and `knownFpsElevatedTendency` need `samples >= 2` (`:64–81`);
  - `knownFpsTendency` needs `samples >= 2` and caps confidence at `min(.8, n/6)` (`:84–91`);
  - `knownFpsPattern` needs `>= 3` rounds within 25 m (`:92–95`);
  - `knownFpsOpponentExploit` keeps only the top candidate, each requiring `>= 2` (`:145–170`);
  - `fpsCounterPrior` returns neutral below 5 rounds and switches at `rushRate >= .35` and `slowRate/utilRate >= .40` (`fpsLivePlaybook.ts:288–320`).
- **Consumers gate:** `huntSaves = exploit.kind === 'hunt_saves' && tVal('saveHunting') > .55` (`fpsLiveSimulation.ts:7333–7336`).
- **Own predictability:** `liveTacticWeights` discounts our own recent repeats by recency (more after a loss, less after a win: `fpsLiveTactics.ts:114–117`). Nothing estimates what the opponent can have observed of us. "Repeat to build an expectation, then exploit it" is never scored; a repeat is only ever penalised.

**Verdict: gap confirmed.** The interpretation is thresholded and keeps one exploit. Conditioning, meaning what the opponent may expect of us, is absent.

**Preserve:**
- the lawful observation gates (sight, confidence, one count per round);
- the 6-round window;
- `FpsOpponentModel` version 1 serialisation, which is append-only lineage;
- private DNA (the model stores team habits only).

**Plan.**
1. **Replace the threshold functions with weighted expectations** in `fpsOpponentPatterns.ts`. Each pattern gets `{rate, confidence}`, where confidence comes from sample count and recency, for example a beta posterior with a recency-decayed count. Return all patterns, not the top one. Keep the old functions as thin wrappers until their callers move.
2. **Add `ownPredictability(team)`.** It is our team's repeated observable behavior: site, opening utility area and tempo from `roundHistory`. It counts only what the opponent could lawfully have seen, such as public plants and contacts they saw (rounds where `firstBloodSite` was recorded). No reading of opponent internals.
3. **Feed the evaluator and `liveTacticWeights` as continuous terms:**
   - Exploit value = opponent rate × confidence.
   - Conditioning value: for an option that breaks an established own pattern, the value of the break grows with `ownPredictability` × the opponent's observed adaptation (their counter-habits). The same pattern repeated with no counter-evidence keeps value.
   - Replace `huntSaves`'s `> .55` gate with `saveHunting` × the exploit weight.
4. **`fpsCounterPrior`:** replace `rounds < 5` and the rate cut-offs with confidence-weighted multipliers. Stored fields are unchanged.

- **Files:**
  - `fpsOpponentPatterns.ts`;
  - `fpsLiveTactics.ts`;
  - `fpsLivePlaybook.ts`;
  - `fpsLiveSimulation.ts` (`:7333`, the anti-repeat call sites);
  - `fpsLiveOpportunities.ts` (inputs only).
- **Likely breakage:**
  - `fpsProTacticsRegression` and `fpsLiveTactics` tests asserting the threshold behavior;
  - archetype mix;
  - the side-balance band.
- **Tests:**
  - **Direction, multi-seed and multi-match:** more observed repeats of an opponent habit give a stronger counter weight, monotone in count. Break: a constant weight.
  - **Invariant:** two simulations with identical lawful observations and different hidden opponent decision variables give identical expectations. Break: read the opponent's play choice.
  - **Direction:** a higher `ownPredictability` raises the value of breaking the pattern only when the opponent showed counter-habits. Break: drop the counter-evidence factor, which makes every repeat penalised again.
  - **Serialisation:** an old version-1 opponent model loads unchanged. Break: rename a field.
- **Probe metric:** archetype entropy per team over a match; counter-response latency in rounds after a habit appears; exploit hit rate (the exploit's predicted habit observed that round).
- **Dependencies:** Wave 1 P2 (evidence wake for in-round confirmation); Wave 2 P11 (confidence lifecycle for round-level beliefs). P6 consumes it.

## 5. P13: tactical opportunity cost

**What CHECK asks.**
- Price what an action gives up:
  - abandoned coverage, a position, later utility or space;
  - objective timing, round-winning chances, or attention.
- Price it inside the existing evaluators, without charging costs twice.

**What the source does.**
- **Already priced:**
  - CT position choice: `homeDuty` and `siteProtection` (`fpsLiveSimulation.ts:5054`, `:5084`) charge leaving the home site, scaled by coverage and pressure.
  - The evaluator's `contain` pays `setupGap` (`fpsLiveOpportunities.ts:258–266`).
  - Approaches pay travel against the clock (`fpsLiveTacticalMind.ts:477–480`).
  - Scavenging pays route length, danger and fire (`fpsLiveSimulation.ts:8318–8325`).
- **Not priced:**
  - **The individual action softmax** (`:7392` and options below) has no term for leaving a trade partner or a solo-held lane. `pressure`/`probe` versus `prepare` ignore whether the player is the only one watching an approach. `probePenalty` gives the anchor a flat −0.55 (`:7385`).
  - **Scavenging** has no objective-timing term. Post-plant it is gated by `canScavengePlanted` distance rules (`:8336`), and its danger uses the spawn origin (Wave 2 P4).
  - **Chasing** (`react`/`improvise` on memory) has no objective-timing cost.
  - **Utility spending:** `selectBestUtilityCandidate` (`fpsLiveSidePriorities.ts:835–847`) compares constant-scored candidates against `keepWeaponScore`. No candidate is charged for the later value of the grenade, such as the last smoke needed for the execute.

**Verdict: gap confirmed (partial).**

**Preserve:**
- `homeDuty`/`siteProtection`;
- `contain`'s `setupGap`;
- AGENTS "Count route commitment once", so a cost already in a score is not added again.

**Plan.**
1. **Add a responsibility-loss term from the coverage the CT chooser already computes.** The same `scoreLiveTeamCoverage` marginal contribution that Wave 2 P3 introduces goes to the individual softmax options that move the player (`pressure`, `probe`, `improvise`): loss = the player's marginal coverage × local pressure. CT `chooseDefensePosition` already has `siteProtection`, so the term applies only where `siteProtection` is absent; this is the double-count guard.
2. **Utility future value.** Each utility candidate is charged the expected value of keeping that grenade for the team's pending plan, from the execute's remaining lineup demand (`roundSmokes`, `utilityStock`) and the clock.
3. **Objective-timing cost.** Scavenging and chasing are charged `max(0, eta − slack)` against the perceived objective clock, using the lawful `perceivedBombRemaining` / plant budget. This replaces the `canScavengePlanted` distance gate (`:8336`).
4. **Decomposition.** Each priced term is logged under the probe's `--commitment` style flag (diagnostics only, outside the engine per AGENTS).

- **Files:**
  - `fpsLiveSimulation.ts` (`decide` options, scavenging, chasing);
  - `fpsLiveSidePriorities.ts`;
  - `fpsUtilityBrain.ts` (pending demand read only);
  - `fpsLiveTacticalMind.ts`.
- **Likely breakage:**
  - fewer solo pushes by sole holders;
  - utility counts per round (`utilityThrownPerRound` in the scorecard);
  - `fpsSidePriorities20261201` and `fpsUtilityBrain` assertions on candidate order.
- **Tests:**
  - **Direction, multi-seed:** a sole holder of an approach chooses `pressure` less than the same player with a teammate covering it. Break: zero the term.
  - **Invariant:** the CT chooser's score for leaving home is unchanged by step 1 (no double count). Break: apply the term in `chooseDefensePosition` too, and compare.
  - **Direction:** the last smoke with an execute pending is thrown less often as a non-execute candidate than a spare smoke. Break: drop pending demand.
  - **Strict:** scavenging is never chosen when its ETA exceeds the lawful slack under a planted bomb. Break: remove the timing term (physics and rule level).
- **Probe metric:** solo-lane abandonment while holding; the share of non-execute smokes thrown when the team's last smoke was needed; post-plant scavenging deaths.
- **Dependencies:** Wave 2 P3 (marginal coverage); Wave 3 P14 (teammate ETA for "covered by a teammate"); Wave 1 P1 (one objective urgency).

## 6. P7: personality-driven mental adaptation

**What CHECK asks.**
- Differentiated transient responses derived from existing mental state and personality:
  - frustration, anxiety and overconfidence;
  - loss of confidence, determination and composure;
  - pressure sensitivity, trust or its loss, and fatigue.
- No new dimensions.
- Attributes are not rewritten.
- Inspect existing mental effects first, so one setback is not charged several times.
- IGLs differ in their setback response.

**What the source does.**
- **The double count is still present.** Softmax confidence is `.5 + scoreGap·.025 − losses·.04 − .16·scorePressure` (`fpsLiveSimulation.ts:7392`). `scorePressure` already contains `min(1, losses/5)` (`fpsDetailedExecution.ts:19–24`).
- **A single loss enters through several channels:**
  - `scorePressure` raises reaction time by up to 22% (`:711–718`);
  - it adds to aim input error (`:11738`);
  - it lowers confidence (`:7392`);
  - ally deaths raise `setback` (`:12327`), which lengthens sensing (`detailedSenseInterval`) and thinking (`:1462`).

  These are distinct channels (cognition, timing, execution) and do not duplicate one another, except the confidence double count. CHECK allows effects on attention and execution consistency, but none differs by personality.
- **Personality enters once:** `momentum = (confidence − .5) · pressureSensitivity` (`fpsIdentity.ts:62`) shifts `pressure` up and `prepare`/`save` down. Every player moves in the same direction after setbacks; only the magnitude differs. There is no anxious player who over-holds versus a frustrated one who over-peeks.
- **Relief is outcome-driven:**
  - round win (`:12972`: +0.15 for the team, +0.12 for a set-piece win, +0.13 for a clutch);
  - pro review `rewardDelta`, which includes outcome (`:12875`; see P16).
- **IGL response:** a lost tactic is discounted more (`fpsLiveTactics.ts:115`), scaled by `strategyVariation`. It is not differentiated by personality.

**Verdict: gap confirmed.** There is a double count, the response has no personality-specific direction, and relief comes from outcomes.

**Preserve:**
- `FpsMentalState` (`setback`, `attentionDebt`, `exertion`);
- `liveScorePressure`;
- `tickFpsMentalState` decay by resilience;
- the four personality dimensions and 540 identities;
- tendencies are decision-only, with no aim, spread or reaction bonus from tendencies.

**Plan.**
1. **Fix the double count:** remove `− losses·.04` from the confidence at `:7392`. This one-line fix was approved for Wave 5 by the owner.
2. **Add `fpsMentalResponse(personality, mentalState, pressure)` in `fpsIdentity.ts`.** It maps the existing state onto signed transient biases per action, using the existing preference dimensions: initiative, deliberation, reassessment, coordination and pressure sensitivity. Under setback:
   - Low deliberation with high initiative leans `pressure` (frustration).
   - High deliberation with low initiative leans `prepare`/`save` (anxiety).
   - High composure (`skill('composure')`) shrinks both.

   The biases are bounded additive terms in `scoreTacticalActions`. They replace the single `momentum` term; nothing is added beside it.
3. **Trust.** Teammate deaths while following a call lower the call-acceptance term through the existing `leadershipAcceptance` × `setback`. This is transient, never persisted.
4. **IGL.** The same response function shifts the caller's archetype weights: structured toward familiar plays, improvisational toward variation, cautious toward economy. It runs through `liveTacticWeights`' existing variation input.
5. **Relief.** After P16, relieve `setback` from decision quality only, not from round outcome.

- **Files:**
  - `fpsLiveSimulation.ts` (`:7392`, `:12875`, `:12972`);
  - `fpsIdentity.ts`;
  - `fpsLiveTactics.ts`;
  - `fpsDetailedExecution.ts` (read only).
- **Likely breakage:**
  - late-half save and force rates;
  - identity fidelity numbers;
  - `fpsHumanAiDecisions20261122` and `fpsIdentity` tests that pin `momentum`.
- **Tests:**
  - **Strict (unit):** losses enter confidence exactly once. With `scorePressure` held fixed, varying `losses` leaves confidence unchanged. Break: restore `losses·.04`.
  - **Direction, multi-seed:** after the same setback, high-initiative low-deliberation players raise `pressure` share and high-deliberation low-initiative players raise `prepare` share. Break: make the bias personality-independent.
  - **Invariant:** attributes (`profile` abilities) are identical before and after any number of setbacks. Break: write `setback` into a profile field.
  - **Direction:** composure shrinks the response magnitude across seeds. Break: drop the composure factor.
- **Probe metric:** per-personality action share after 2+ consecutive lost rounds versus baseline; save and force rate by score state.
- **Dependencies:** P16 (relief source); Wave 0B episodes (biases act on scores, not draws).

## 7. P15: human-like decision imperfections

**What CHECK asks.**
- Imperfection emerges from these sources, with no random action cancellation:
  - attention, estimation and communication delay;
  - personality bias and experience;
  - pressure, mechanics and commitment bias.
- Skill differences show over hundreds of decisions.

**What the source does.**
- **Mechanisms present:**
  - decision episodes, softmax temperature 0.42 (`fpsIdentity.ts:4`, `:72`);
  - attention debt and sense interval (`fpsDetailedExecution.ts`);
  - delayed reports (`reportDelaySeconds` p50 0.62 s, record §19);
  - personality preferences (`fpsIdentity.ts:65–69`);
  - aim-evidence priors (inexperience);
  - `scorePressure`;
  - motor error;
  - `decisionRetention` and commitments (commitment bias).
- **Gaps:**
  - **Estimation is not skill-scaled.** The temperature is the same for everyone (`FPS_IDENTITY_BALANCE.temperature`). Skill enters only as additive `judgment` terms in some option values, so a low-skill player's errors are not larger estimation noise; they are a different mean.
  - **Random and threshold gates remain:**
    - fake plant: `decisionMaking > .48` plus an `executionRandom() < …` draw (`fpsLiveSimulation.ts:11209`);
    - comms flash request: `random() < .65` and a 15 m helper radius (`fpsLiveComms.ts:224`);
    - fallback site and lane coin flips when no tendency exists (`fpsLiveSimulation.ts:5945–5946`).

    The first two are the "random cancellation" pattern CHECK rejects, and a skill gate also breaks the AGENTS no-gates rule.
  - **Not measured:** decision diversity per personality and per skill band after the episodes landed.

**Verdict: partly satisfied in mechanism; gap confirmed in the three items above.**

**Preserve:**
- the decision stream and episodes;
- the temperature as a documented contract (CHECK §9: no global temperature change to hide churn);
- the comms delay.

**Plan.**
1. **Measure first:** action distribution per personality and per decision-making band over at least 8 seeds, with the probe. No code change.
2. **Skill-scaled estimation noise.** In the episode draw, scale the per-option Gumbel noise by `1 + k·(1 − decisionMaking)` while the base temperature stays. This is a change to how the noise enters, not to the global temperature, and it needs an owner or reviewer call on whether it counts as a temperature change (listed in §10).
3. **Replace the fake-plant gate** with a scored choice in the plant channel: deception value from P6 against plant time and lawful threat.
4. **Replace the comms `random() < .65`** with the helper's own think-scheduled decision, and the 15 m radius with flash reach (`canStageSmokeThrow`-style reach for flashes). Coin flips become the lawful-evidence argmax, with the seeded tie-break from the decision stream.

- **Files:**
  - `fpsDecisionEpisode.ts`;
  - `fpsIdentity.ts`;
  - `fpsLiveSimulation.ts` (`:11209`, `:5945`);
  - `fpsLiveComms.ts`.
- **Likely breakage:**
  - fake-plant rate;
  - flash-request radio volume (comms tests);
  - identity fidelity.
- **Tests:**
  - **Direction, multi-seed:** a lower decision-making player picks the highest-value option less often than a higher one, over 500 or more decisions. Both pick it sometimes. Break: remove the skill scale.
  - **Invariant:** no decision is cancelled by a random draw after selection. A static scan of `Random()<` in decision paths shows only documented physics or perception draws. Break: reinsert one.
  - **Property:** fake-plant frequency rises with deception value across seeds. Break: restore the threshold.
- **Probe metric:** per-personality and per-skill action entropy; best-option pick rate by skill band.
- **Dependencies:** Wave 0B (episodes, decision stream); P6 (fake plant value); P16 (to label good decisions for step 1's best-option rate).

## 8. P16: decision quality versus execution quality

**What CHECK asks.**
- Separate good and poor decisions from good and poor execution, in `fpsLiveProEvaluator.ts`, utility grading and playbook evaluation, before any learning signal.
- Keep official frozen learning contracts.
- Transient mental state must not become persistent attribute change.

**What the source does.**
- **`evaluateProRound`** (`fpsLiveProEvaluator.ts:203–312`).
  - Process metrics:
    - crosshair placement;
    - counter-strafe;
    - angle isolation;
    - trade discipline (counts swings and refrags);
    - utility discipline (success rate);
    - playbook execution.
  - Outcome is mixed in:
    - `playbookExecution` adds `+10` when `acc.team === wonTeam` (`:239`);
    - `overall` blends 28% CS2 rating, KAST, kills and a clutch bonus (`:262–269`).
  - `rewardDelta = (overall − 62)/100` (`:301`) relieves `setback` (`fpsLiveSimulation.ts:12875`).
- **Round outcome relieves `setback` again** at `:12972` (win, set-piece win, clutch).
- **Utility grades** add kill conversion: flash `followUpKills` (`fpsUtilityPurpose.ts:389–392`); HE kills count 30 and a conversion of 20 (`:451–482`). These are partly outcome-based.
- **Playbook learning** (`fpsLivePlaybook.ts:200–213`) updates `trials`/`wins` from round results only, and promotes plays by win rate. This is persistent local and lineage learning. Official matches use frozen learners.
- **No decision is scored** from the lawful evidence held at selection time.

**Verdict: gap confirmed.** Process and outcome are mixed in one number, which drives transient mental relief, and persistent playbook learning is outcome-only.

**Preserve:**
- the six process metrics;
- the CS2 rating, KAST and ADR as reported stats (scorecard pillars);
- append-only lineage;
- frozen official learners;
- the report formats (`LivePlayerProReview` fields stay; new fields optional);
- no private state in reports.

**Plan.**
1. **Split the review.** Add `decisionQuality` and `executionQuality` to `LivePlayerProReview` as optional fields.
   - `executionQuality`: crosshair, counter-strafe, utility landing accuracy.
   - `decisionQuality`: angle isolation, trade positioning (spacing at the time of a teammate's contact, not refrags), and chosen-option value against the best option under the lawful evidence at that time. The last uses the probe or the engine's existing option scores at commit.
   - Outcome (kills, KAST, win) stays in a separate `impact`.
   - `overall` is unchanged for display compatibility.
2. **Relieve `setback` from `decisionQuality` only.** Remove the outcome boost at `:12972`, or make it public-evidence-based only, as round loss already is through `scorePressure`. This is an owner-visible behavior change (listed).
3. **Split utility grades** into `execution` (landing, blind and cut quality) and `conversion` (follow-up). Conversion stays a reported number and feeds no learner.
4. **Playbook learning** keeps win and trial counts (append-only contract). It adds an optional process term (fidelity × decision quality) to the Thompson choice only for local exhibition learners. Official frozen learners stay untouched; a lineage schema change is the owner's decision.
5. **Strict regression:** the same decision trace in a won and a lost round gives the same `decisionQuality`.

- **Files:**
  - `fpsLiveProEvaluator.ts`;
  - `fpsLiveSimulation.ts` (`:12865–12975`);
  - `fpsUtilityPurpose.ts`;
  - `fpsLivePlaybook.ts`;
  - `FpsLiveBroadcast.tsx` / `FixtureReport.tsx` (optional display; keep `fpsUtilityPurpose.ts` runtime-import-free per AGENTS).
- **Likely breakage:**
  - `fpsLiveProEvaluator` tests asserting `overall`/`rewardDelta`;
  - `fpsCs2Scoring` if it reads reviews;
  - mental-state trajectories in later rounds;
  - `frontendLoading20261203` if the broadcast imports change.
- **Tests:**
  - **Strict:** an identical player round with a different round winner gives identical `decisionQuality` and `executionQuality`; `impact` differs. Break: re-add `wonTeam`.
  - **Strict:** `setback` relief depends only on `decisionQuality`. Break: restore the outcome boost.
  - **Invariant:** official frozen learners' state is byte-identical before and after a match. Break: let the process term update a frozen learner.
  - **Serialisation:** old reviews and playbook books load. Break: make a new field required.
- **Probe metric:** correlation of `decisionQuality` with round win, which should be positive but well below 1; the share of good-decision, poor-execution rounds per player.
- **Dependencies:**
  - P24 telemetry (option scores at commit; the probe records them outside the engine);
  - Wave 0B episodes (stable selected option);
  - P13 and P5 (the decision value includes their terms);
  - P7 consumes step 2.

## 9. Cross-wave interactions

- **One combat model.** P5 introduces `liveExpectedEngagement` from `chooseLiveAimPoint`. Gunplay stages P36–P45 recalibrate that model and must not fork it. Record the interface in the master index.
- **P13 and Wave 2 P3:** both use marginal coverage. P13 must read P3's term, not compute a second one, and must not apply in `chooseDefensePosition` where `siteProtection` already prices the same loss.
- **P6, P8.3 and Wave 1 P2:** the evaluator's evidence signature (P2) must exclude the team's own fake utility, or a fake triggers its own reassessment. P8.3 expectations are slow match-level inputs and do not belong in the per-tick evidence revision.
- **P7, P15 and the decision stream:** biases act on scores. Skill-scaled noise acts in the episode draw through `fpsDecisionEpisode.ts`, using the decision stream (increment 4), and never resamples within an episode.
- **P16 and frozen learning:** official `simulation_version: 5` learners stay frozen. Only local exhibition learners may take the process term.
- **Owner decisions of 2026-12-10:** P13's responsibility-loss term is a score, consistent with "CT guards scored, no forced anchor". P5's hold candidates come from the nav graph and terrain, consistent with removing authored point lists. Balance changes from P5, P6 and P8.3 are judged against the 42–56% band.

## 10. Owner decisions needed (listed, not decided)

1. **P15 step 2:** whether skill-scaled noise inside the episode draw counts as a change to the documented 0.42 temperature contract (CHECK §9 table L41). The alternative is to leave estimation imperfection to the existing additive `judgment` terms.
2. **P16 step 2:** whether round outcome should stop relieving `setback`, given the round-win boost at `fpsLiveSimulation.ts:12972`. CHECK P16 asks for it; it changes later-round mental trajectories.
3. **P16 step 4:** whether a process term may enter local playbook learning, which is append-only lineage (`trials`/`wins` unchanged, a new optional field). Official learners stay frozen either way.
4. **P6:** whether `fakeWindow`/`fakeOpenBelow` stay in the play schema as inert lineage fields, or are retired with a schema version bump.
5. **P5 step 4:** whether penetrable cover (`bulletPenetration`) should count as partial cover in position scoring. The 2026-11-20 record made one log stack opaque on purpose.

## 11. Not inspected

- Calibration numbers for P5 (CHECK §24 stage E/F owns them).
- Per-personality decision distributions (P15 step 1 is the measurement).
- The Wave 3 interfaces (P14 teammate ETA, P9 utility packages) beyond their use as P13 and P6 inputs. The Wave 3 gap check is being written in parallel.
- Browser and HUD effects of new review fields.
