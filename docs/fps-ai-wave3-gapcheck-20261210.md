# FPS AI Wave 3 gap check: P8.2, P9, P12, P14 (2026-12-10)

Scope: CHECK.md §19 wave 3, "Extend existing retake/utility packages, jobs and forecasts; preserve coordination and physical constraints." This is a gap check only. No source, test or git state was changed, and no simulation was run. Line numbers are from the working tree on 2026-12-10, which has increment 4's uncommitted edits (`fpsLiveSimulation.ts`, `fpsLivePlanning.ts`); they may move by a few lines when increment 4 lands.

Owner decisions taken into account (2026-12-10):
- CT site guards follow CHECK: no forced anchor; guarding becomes a scored value.
- The opening-pusher cap becomes a scored value.
- Authored per-map go-here point lists are removed from bot behaviour (test fixtures only).
- The balance regression band is T win 42–56%.

Related documents: [Wave 1 gap check](fps-ai-wave1-gapcheck-20261210.md), [Wave 2 gap check](fps-ai-wave2-gapcheck-20261210.md), [proposal index](fps-ai-proposal-index.md), [audit record](fps-ai-audit-wave0a-progress-20261210.md) §10.

## 1. Verdicts

| Proposal | Status | One line |
|---|---|---|
| P8.2 Multi-vector retakes | gap confirmed | The phases exist and are kept. The approach structure is never chosen as a team; staging is the nearest authored point; the cohesion check reads the engine's true fuse. |
| P9 Utility packages | gap confirmed | Smokes are chosen as a set by marginal coverage. The rest of the package is a fixed recipe with count gates and authored targets, and reactive utility only checks a teammate's reservation. |
| P12 Responsibility redistribution | partial: allocator already satisfied, gap confirmed in its inputs and two consumers | The index says "already satisfied". The allocator is, but its travel input is straight-line distance to authored lane points, the CT home rule forces site coverage, and equipment recovery uses distance gates. |
| P14 Teammate forecasting | gap confirmed | No teammate ETA, arrival or readiness forecast exists outside retake cohesion. Fourteen places read a teammate's raw `goal` instantly. |

## 2. P8.2: adaptive multi-vector retakes

**What CHECK asks.** Keep the `regroup → utility → breach` system (owner contract, 2026-12-07). Extend it to choose among concentrated, two-direction and multi-direction retakes, a delayed supporting approach, an immediate contest and partial disengagement. Choose by navigation ETA, perceived clock slack, utility readiness, team coverage and survival. Multiple routes must not score better by construction.

**What the source does.**
- *Phases* (`updateRetake`, `fpsLiveSimulation.ts:2208–2264`): uses the caller's perceived clock (`:2218`), living count, staging by path length (28 m staged, 32 m "everyone close", `:2237–2238`), the caller's regroup patience and utility in hand. Lawful and kept.
- *Entry into a retake* (`:5653–5662`): the evaluator's `retake` choice sets `responders` to every living CT. Retake versus save is a whole-team call (`evaluateRetakeVsSaveEV`, `fpsLiveSidePriorities.ts:289`). There is no partial disengagement at team level. Individuals can still pick `save` in their own `decide()`.
- *Structure.* No team-level choice of approach structure exists. Each non-defuser picks its own approach through `selectTacticalApproach(…, 'retake', …)` (`:7644`) over `liveRetakeApproaches` (`fpsLiveBrain.ts:83–105`). Its candidates are authored `holds`, `postPlant` and `retakeExtras`, a generated 7 m ring and generated corridors from `discoverSiteCorridors`. Spread emerges only from the per-player sector-saturation penalty in `chooseLiveApproach`. Nobody compares "all through one corridor" with "two corridors".
- *Staging points:*
  - IGL staging picks the nearest authored `retakeStaging` point plus a crowding term (`:7623–7626`), falling back to generated corridors only when the list is empty.
  - The defuser's wait uses the same nearest authored point (`:7584–7585`).
  - Under the owner's decision these authored go-here lists must leave bot behaviour.
  - Wave 2 P3 step 5 already covers the responder rotation `retakeStaging[indexOf(id) % n]` (`:8098`).
- *Lawfulness bug (gap confirmed).* `evaluateRetakeCohesion` is called with `bomb:{...this.bomb,site}` (`:7610–7621`). It computes `slack = bomb.remaining − defuseNeeded` (`fpsSpatialAwareness.ts:591`). `this.bomb.remaining` is the engine's true fuse, so every non-defuser's stage-or-breach choice reads hidden state. This breaks the AGENTS rule "Stage CT retakes … using perceived clock slack". The defuser election (`:1559`) passes per-candidate perceived clocks, which take precedence (`fpsLivePlanning.ts:199`), so it is lawful.
- *Timer gate.* The defuser waits a fixed 4.5 s (`p.retakeWaitUntil = this.time + 4.5`, `:7581`), and only inside a fixed 5–22 m "staging zone" (`:7568`). This is a timer gate of the kind AGENTS forbids. `evaluateRetakeCohesion` already prices waiting continuously with ETAs, readiness and slack (`fpsSpatialAwareness.ts:592–620`).

**Verdict: gap confirmed.** The phase system satisfies its part. The structure choice, the generated staging and the lawful clock in cohesion do not.

**Existing pieces to extend and keep:**
- the `updateRetake` phases and release conditions;
- `evaluateRetakeCohesion` and its ETA, support and readiness terms;
- `evaluateRetakeVsSaveEV`;
- `discoverSiteCorridors`;
- `designatedDefuser` and its cache;
- `perceivedBombRemaining`;
- `--retake-trace` in `score-cs2-realism.mjs`;
- `usePostPlantUtility`'s retake candidates (`:6173+`).

**Plan (5 steps).**
1. *Measure first.* Use `--retake-trace` plus a probe summary on seeds 101/202 and held-out 303/404. Record per retake:
   - the distinct approach sectors at breach;
   - the arrival spread (first to last CT on site, seconds);
   - whether the defuser was covered at the stick;
   - expiries and defuses;
   - post-plant conversion.
2. *Lawful clock in cohesion (small, independent).* Pass the actor's `perceivedBombRemaining` to `evaluateRetakeCohesion`, never `this.bomb.remaining`. Replace the defuser's 4.5 s timer and 5–22 m band with the same continuous wait value (catch-up ETA against perceived slack). This step can land before the rest of Wave 3; it is a lawfulness fix.
3. *Score retake structures in the caller's evaluation.* Build candidate structures from generated corridors (`discoverSiteCorridors`, plus Wave 2 P3 step 5's generated staging):
   - concentrated (one corridor);
   - two-direction;
   - multi-direction;
   - concentrated with one delayed supporter;
   - immediate contest;
   - partial disengagement (only if the owner allows split calls; §5).

   Value each from:
   - the members' route ETAs, with the arrival spread as the synchronisation cost;
   - perceived slack minus the slowest ETA and the defuse time;
   - utility ready on each vector;
   - coverage of believed and likely T positions (P4's weighted danger);
   - a survival estimate (the Lanchester term `evaluateRetakeVsSaveEV` already uses).

   An extra vector is worth only its marginal coverage minus the cohesion and synchronisation cost it adds. No per-vector bonus. Members are assigned to vectors by ETA, a deterministic argmax with no new RNG draws. If variation is wanted, it goes through a decision episode on the decision stream (increment 4).
4. *Members follow the chosen structure inside the existing phases.* Stage points come from the structure, replacing the nearest authored `retakeStaging` point at `:7584` and `:7623`. "Staged" in `updateRetake` means arrival at the member's structure point rather than the 28/32 m radii. Release conditions are unchanged.
5. *Ownership and ends.* The structure lives on the order, and the caller's evaluator is its one owner (P19, AGENTS "One owner per team order"). A switch of structure ends members' retake commitments through `endTacticalChoice` with a reason.

**Files.** `fpsLiveSimulation.ts` (retake goal block `:7560–7640`, order entry `:5653`, `updateRetake`), `fpsSpatialAwareness.ts` (`evaluateRetakeCohesion` context), `fpsLiveOpportunities.ts` (retake option), `fpsLiveBrain.ts` (`liveRetakeApproaches` candidates), the probe and the retake trace. Rebuild the worker.

**Likely breakage.**
- Post-plant conversion and bomb expiries. The retake balance has been open since 5 December.
- Tests pinning retake staging: `fpsDeadIglRetake…` (the 2026-12-07 record), `fpsRealismPolish20261202` test 4 (already a baseline failure), `fpsLiveTactics` post-plant fixtures.
- `score-cs2-realism.mjs`'s retake-cohesion metric changes meaning once staging points are structure points.

**Property tests and the break each must catch.**
1. *Lawfulness (twins, at least 3 seeds).* Two simulations share the same CT knowledge: the same plant sighting and beep cadence. They differ only in the true fuse, a 1–2 s shift inside the perceived uncertainty. Every non-defuser's stage-or-breach choice is identical. Break: pass `this.bomb.remaining` to cohesion (today's code).
2. *Direction (multi-seed).* As perceived slack falls, the share of retakes that release at once (immediate contest) rises and the share of multi-vector structures falls. Break: drop slack from the structure value.
3. *No built-in multi-vector bias (direction).* On a site where one corridor is both fastest and covers the believed positions, a concentrated retake is chosen at least as often as a split across seeds. Adding a second corridor with no coverage gain does not raise the split share. Break: add a per-vector bonus.
4. *Feasibility invariant.* No structure is chosen whose slowest member ETA plus the defuse time exceeds the caller's perceived slack, unless it is the immediate contest. Break: drop the ETA feasibility term.
5. *Regression guard.* Post-plant T win and expiries on held-out seeds stay within the bands the reviewers set. T win stays within 42–56% (owner band).

**Probe metric.** Arrival spread at breach; distinct sectors at breach against structure chosen; defuser covered at stick; expiries per planted round.

## 3. P9: team utility coordination and spatial coverage

**What CHECK asks.** Score utility as packages: combined coverage + timing compatibility + expected team benefit − inventory cost − redundant coverage − friendly interference − execution risk. A two-smoke wall should emerge when one smoke cannot protect the movement. Keep authoritative:
- five-factor grading;
- arc and staging validation;
- entry smoke synchronisation;
- handoffs;
- buy limits;
- anti-self-block;
- preparation and release locks;
- volumetric visibility.

Reject elevation one-way formulas.

**What the source does.**
- *Smokes:* `chooseLiveSmokeSet` (`fpsSmokePlanner.ts:144–162`) greedily adds the smoke with the largest uncovered danger-line weight. This is a real marginal-coverage set for smoke+smoke. A second smoke is added whenever its marginal value is positive and the count allows.
- *Execute package* (`buildCallUtilityPlan`, `fpsLiveSimulation.ts:5334–5365`) is a fixed recipe:
  - as many execute smokes as the team carries;
  - one molotov at `holds[0]` if anyone has one;
  - one HE at the first threat or hold;
  - up to two pop-flashes, or the authored `tactical.flash` point.

  Nothing values whether the molotov or HE adds to what the smokes already cover.
- *Execute release* (`updateExecute`):
  - The burn count is a gate: `maxBurns = age<3.5 && throwers>=2 && candidates>=4 ? 2 : 1` (`:2117`).
  - Burn and HE targets fall back to authored `positions.holds` (`:2114`, `:2138`).
- *Other modes* (`:5367–5393`) are fixed recipes on authored points (`tactical.holds[0]`, `tactical.entries[0]`). They do not check inventory: the rotate and default recipes add smoke and flash items whether anyone carries them.
- *Reactive utility:* each player's candidates compete alone (`selectBestUtilityCandidate`, `fpsLiveSidePriorities.ts:835–847`). The only team term is `reserved(kind, point)`, a yes/no duplicate check. A teammate's pending or in-flight grenade does not lower the value of a complementary or redundant throw.
- *Timing:* flashes are synchronised through `prepareFlashTeam` (`:2731`) and execute release ordering. There is no package-level timing window (smoke bloom, flash pop against entry arrival, molotov duration).

**Verdict: gap confirmed.** Smoke+smoke is already a marginal set. Mixed packages, redundancy, inventory cost and timing compatibility are missing, and two recipes use authored targets.

**Existing pieces to keep (authoritative, per CHECK):**
- `gradeFpsSmokeOutcome` and `judgeFpsUtilityOutcome` (five-factor grading);
- `canStageSmokeThrow` and `liveSmokeStagingSpot`;
- the entry smoke sync `evaluateEntryWaitTradeoff`;
- handoffs (`beginHandoff`);
- `LIVE_UTILITY_ROUND_BUY_LIMIT`;
- the anti-self-block watcher exclusion;
- the `throwLock` and release gating;
- `liveSmokeOccludes` and the volumetric lobes;
- `fpsUtilityBrain` learning.

**Plan (5 steps).**
1. *Measure first* (seeds 101/202, held-out 303/404). Per execute, retake and post-plant:
   - grenades by kind;
   - pairwise overlap of blocked danger lines between smokes;
   - flashes into own smoke;
   - team flashes;
   - grade distribution;
   - utility unused at round end, split by alive and dead.
2. *Package value in the planner.* Extend `chooseLiveSmokeSet`'s marginal loop to mixed kinds over the same danger lines and believed positions:
   - **smoke:** blocks lines (as today);
   - **flash:** expected blinded exposure on lines left unsmoked in the entry window;
   - **molotov:** displacement of believed or likely holds that are not smoked;
   - **HE:** expected damage on believed positions.

   Subtract:
   - inventory cost (the value of keeping the grenade, from the round clock and remaining fights);
   - redundancy (marginal, not yes/no);
   - friendly interference (the team-flash forecast already used by `prepareFlashTeam`);
   - execution risk (staging exposure and arc penalty from `canStageSmokeThrow`).

   Add an item only while its marginal value is positive. This replaces the fixed recipe and the `maxBurns` count gate.
3. *Lawful targets from the map.* Package targets come from danger lines, believed positions and generated corridors, not authored `holds`, `entries` or `flash` points (subject to owner decision 2, §5). Check inventory in every mode.
4. *Timing windows.* Each package item carries a window: smoke bloom to fade, flash pop against the entry's forecast arrival (P14), molotov burn. "Delayed" and "staggered" emerge from windows that do not overlap. Release locks and `prepareFlashTeam` stay the executors.
5. *Reactive utility reads the package.* In `selectBestUtilityCandidate`'s callers, each candidate's score is lowered by coverage that teammates' pending or in-flight grenades already provide. `reserved()` becomes the extreme case of that continuous term, not a separate gate.

**Files.** `fpsSmokePlanner.ts`, `fpsUtilityBrain.ts` (value inputs, not learning), `fpsLiveSimulation.ts` (`buildCallUtilityPlan`, `updateExecute` burn and HE block `:2109–2160`, retake utility candidates `:6173+`), `fpsLiveSidePriorities.ts` (`selectBestUtilityCandidate` callers), `fpsUtilityPurpose.ts`. Keep it runtime-import-free (AGENTS). Rebuild the worker.

**Likely breakage.**
- Execute timing and plant rate; the 2026-12-10 ablation showed plants are sensitive.
- `fpsUtilityBrain` 23 tests, `fpsUtilityUnderstanding20261206`, `fpsSmokeLineupIntegration`, `fpsUtilityAccuracyAndLayering20261129`, `fpsBotDecisions20261205` (utility pressure).
- Team-flash rate (held at 0% in earlier audits).

**Property tests and the break each must catch.**
1. *Emergent wall (strict unit on the planner, synthetic lines).* With danger lines that one smoke covers fully, the package has one smoke. With lines no single smoke covers, a second smoke is added and their blocked sets are complementary. Break: remove the redundancy term, so a second smoke is added on covered lines.
2. *Inventory direction (multi-seed).* Raising the value of keeping a grenade (more fights expected, long clock) lowers how many grenades an execute package spends. Break: drop the inventory cost.
3. *No count gate (invariant).* No package size is decided by a teammate count or age threshold. Source scan for `maxBurns`-style constants plus a run. Break: restore `maxBurns`.
4. *Friendly interference (multi-seed distribution).* The team-flash rate does not rise above the baseline on held-out seeds. Break: drop the interference term.
5. *Complementary reactive throws (twins).* Same knowledge, one twin with a teammate's smoke already in flight on the line. The reactive smoke on that line is chosen less often; a flash on the remaining line more often. Break: restore the yes/no `reserved()` only.

**Probe metric.** Overlap of blocked lines per package; grenades per execute against plants; unused utility at death; team-flash rate; grade distribution.

## 4. P12: dynamic responsibility redistribution

**What CHECK asks.** Positions stay fixed and round jobs stay dynamic. Redistribution accounts for navigable proximity, attributes, equipment, risk, existing commitments and team instructions. It covers seven losses: entry, carrier, utility player, lurker, anchor, AWPer and IGL. Audit and improve the existing system; no automatic role replacement.

**What the source does.**
- *Allocator* (`fpsRoundResponsibilities.ts`):
  - It is deterministic and scored over all orderings.
  - Its inputs are attributes through the caller's strength exploitation, tendencies, preferences, HP, weapon, grenades and the device.
  - Continuity costs 0.4.
  - It re-elects every 1 s and at once on death, with a communicated handover delay (`fpsLiveSimulation.ts:606–660`).
  - The IGL keeps calling while dead (2026-12-07 record).
- *Gaps in its inputs and consumers:*
  1. **Travel is straight-line distance to authored points.** `travel: Math.min(...lane.map(pt => distance(p, pt)))` (`fpsLiveSimulation.ts:621`). `lane` is the authored `tactical[site].entries` for Ts and the site centre for CTs (`:618`). CHECK names "proximity along navigable paths", and the owner decision removes authored lists from behaviour.
  2. **Forced CT coverage.** When a site has no living home defender, the allocator moves one from the other site whenever that site has two or more: "it never strips a site down to nobody" (`fpsRoundResponsibilities.ts:233–248`). `dutySlots` also creates one anchor slot per site with a home defender (`:195`). This is a forced site guard, which the owner's 2026-12-10 decision turns into a scored value. Wave 2 P3 covers the territory reservation and `soleSiteGuard`, but not this allocator rule.
  3. **AWP and weapon recovery is distance-gated.** A teammate considers a dropped weapon only within 5.5 m when executing, or 7.5 m + 5 m × `weaponScavenge` (`:8335`). When planted there is a further gate (`:8336`). An AWPer's rifle dropped farther away is never considered, even when `scavengeValue` (`:8318–8327`), which already prices route, danger, fire and recent damage, would rate it worth the trip. Its danger uses the fixed spawn origin (P4).
  4. **No route reassessment on a lurker's death.** The lurk slot simply disappears (`dutySlots`). The flank coverage it provided does not reach the evaluator as evidence. `dutyLoss` only labels the reason (`:637`).
- *Already handled:*
  - entry loss: re-election, with HP and weapon terms;
  - carrier loss: `assignLiveObjective` recoverer and guards;
  - utility-player loss: plan items bind to a thrower only on commit (`commitUtilityPlan`, `:2858`), so the remaining holders pick them up;
  - IGL loss: spectator calling.

**Verdict: partial.** The allocator itself is already satisfied. Gaps are confirmed in its travel input (1), the forced CT coverage (2), equipment recovery (3) and lurker-loss reassessment (4). This corrects the index row, which says "already satisfied".

**Plan (5 steps).**
1. *Measure first.* Run `scripts/diagnose-role-duties.mjs` on seeds 101/202 and held-out 303/404, plus a probe summary. Record:
   - duty churn per round;
   - time from an entry's death to the next entry engaging;
   - AWP recovery rate and distance after an AWPer dies with opponents alive;
   - CT coverage of each plant area after an anchor dies.
2. *Navigable travel.* Compute `travel` as route time (`liveTacticalTravelSeconds` or `pathLength / run speed`) to generated lane points. Use `discoverSiteCorridors` entries for Ts and the generated holds Wave 2 P3 step 5 produces for CTs, not authored `entries`.
3. *Score CT coverage instead of forcing it.* Replace the home-borrow rule with an anchor-slot value. A site's slot is worth the coverage it would lose, given lawful evidence of where the attackers are (P4 weights). The "never strip to nobody" invariant goes. Do this together with P3 steps 2 and 4 so the same rule family changes once.
4. *Recovery as a scored option.* Remove the 5.5 m and 7.5–12.5 m gates and the planted gate. The candidate set is every dropped weapon the player lawfully knows about (seen or reported). The choice is `scavengeValue` plus the weapon's value to the team, for example an AWP when the team has none. Price hazards continuously (AGENTS "Price scavenging hazards continuously"), with P4's weighted danger.
5. *Loss as evidence.* A duty loss (lurker or anchor) enters P2's team evidence signature, so the evaluator reassesses uncovered routes at once instead of on the 1.25 s cadence. It does not create a new job.

**Files.** `fpsRoundResponsibilities.ts`, `fpsLiveSimulation.ts` (`refreshRoundDuties` `:606–660`, scavenging `:8316–8350`), `fpsLivePlanning.ts` (corridors), `scripts/diagnose-role-duties.mjs`. Rebuild the worker.

**Likely breakage.** `fpsRoundResponsibilities` tests (the CT coverage case pins the borrow), `fpsRoleInteraction20261117`, CT spread, and T win once a site can be left with no anchor (owner band 42–56%).

**Property tests and the break each must catch.**
1. *Navigable travel (strict unit).* A candidate behind a wall with a long detour gets a larger travel value than one at the same straight-line distance with a clear route. Break: restore `distance(p, pt)`.
2. *Recovery direction (multi-seed twins).* An AWP dropped at increasing route length, or with rising lawful danger, is recovered less often, smoothly. It is recovered sometimes beyond 12.5 m when the route is safe. Break: restore the 7.5 + 5 × tendency gate.
3. *No forced anchor (direction).* As lawful evidence that every attacker is on one site grows, the chance that the other site keeps an anchor falls. With no evidence, coverage of both sites emerges in most rounds. Break: restore the home-borrow rule. This mirrors Wave 2 P3 test 4.
4. *Loss as evidence (twins).* A lurker's death triggers a caller reassessment before the cadence; a twin without the death does not. Break: remove the duty loss from the signature.
5. *Stability guard.* Duty churn per round on held-out seeds does not rise above the baseline. Break: drop continuity.

**Probe metric.** Duty churn; entry re-engagement time; AWP recovery rate and distance; plant-area coverage after an anchor's death.

## 5. P14: teammate action forecasting

**What CHECK asks.** Within lawful team knowledge, each player estimates what a teammate is attempting, where and when they will arrive, whether they can support, whether their utility is available, and whether their responsibilities prevent help. Improve the consumers of existing time-expanded route forecasting and whole-team spacing; do not replace them.

**What the source does.**
- *Existing pieces:*
  - `teammateActivity` (`fpsLiveSimulation.ts:7241–7244`, increment 1), a continuous "is moving or fighting" value;
  - blackboard claims (`blackboardClaimedPoints`, `:2514`, `:7846`, `:8011`);
  - allied goals and claims as crowding inputs to `chooseLiveApproach` (`:2531`, `:7856`);
  - `evaluateRetakeCohesion`'s per-teammate ETA and readiness (`fpsSpatialAwareness.ts:592–596`), the only teammate ETA in the engine;
  - `prepareFlashTeam`'s forecast detonation for warnings;
  - `projectLiveMotionRoute` and `liveTacticalTravelSeconds` (`fpsLiveTacticalMind.ts:119`, `:214`), used for enemy forecasts.
- *Gap:*
  - Nothing estimates a teammate's arrival time, support readiness or blocking responsibilities for general consumers.
  - Fourteen sites read another actor's raw `goal` with no delay:
    - `:2531`, `:5000`, `:5003`, `:5324`;
    - `:6345`, `:6539`, `:6604`;
    - `:7597`, `:7625`, `:7794`, `:7808`, `:7856`;
    - `:8068`, `:8069`.
  - The trader positions off the entry's raw goal (`:7794`). The entry flash and execute timing use distance tests on raw goals (`:6539`, `:6604`).
  - Whether reading a teammate's goal instantly counts as lawful team comms is undecided (audit §10 P14). It is an owner decision (§5).

**Verdict: gap confirmed.**

**Existing pieces to keep:**
- `scoreLiveTeamCoverage` (whole-team spacing);
- the time-expanded route forecasts in `fpsLiveTacticalMind.ts`;
- the blackboard;
- `teammateActivity`;
- the cohesion ETAs;
- `tradeFor` pairing;
- `prepareFlashTeam`.

**Plan (5 steps).**
1. *Measure first.* Probe summary on seeds 101/202 and held-out 303/404:
   - trade-window hit rate: a death traded within 3 s, and whether the trader had a sightline at the death;
   - flash pop minus entry swing time;
   - trader-to-entry arrival offset;
   - call-to-arrival lateness for responders.
2. *One forecast function.* Add `forecastTeammate(viewer, mate)` in `fpsLiveTacticalMind.ts`, returning:
   - intent: committed `tacticalChoice` phase, duty and order role;
   - destination: the communicated committed goal, through the blackboard or comms, with their delay;
   - ETA: `liveTacticalTravelSeconds` along the route;
   - readiness: `weaponReady`, reload, HP, blind;
   - utility in hand: team-visible inventory;
   - a blocking-responsibility flag: `utilityPreparation`, `duelCommitted`, defusing, planting;
   - a confidence.

   Its source of the destination follows the owner's ruling on lawful team intent (§5).
3. *Route consumers through it.* Replace the 14 raw `goal` reads, in this order:
   1. trade positioning (`:7794`, `:7808`);
   2. execute and entry timing (`:6539`, `:6604`);
   3. retake staging (`:7625`) and cohesion (feeding P8.2);
   4. CT guard intent (`:5000`, `:5003`);
   5. crowding inputs (`:2531`, `:7856`, `:8068–8069`) last, since `chooseLiveApproach` and the hold selector are Wave 1 and 2 territory.
4. *Feed timing users.* P9's flash and molotov windows and P8.2's synchronisation cost read the forecast ETA. Entry waits (`evaluateEntryWaitTradeoff`) can read the support ETA instead of distance.
5. *Stability through commitment.* Forecasts read committed goals (P10/P18, Wave 1). A forecast is renewed when the teammate's commitment ends with a recorded reason, not on every think. That keeps the coupling between teammates' choices from oscillating.

**Files.** `fpsLiveTacticalMind.ts`, `fpsLiveSimulation.ts` (the 14 sites), `fpsSpatialAwareness.ts` (cohesion inputs), `fpsLiveSidePriorities.ts` (`evaluateEntryWaitTradeoff`), the probe. Rebuild the worker.

**Likely breakage.**
- Within a tick, the order in which actors think matters more when consumers read forecasts. Use the previous tick's committed state, never a teammate's mid-think writes.
- Trade and entry timing tests: `fpsRoleInteraction20261117`, `fpsLiveFormationDependencies`, `fpsHumanAiDecisions20261122`.
- Step cost rises if ETAs are computed per consumer. Cache per (teammate, committed goal) for the duration of the commitment; key only what determines the value (AGENTS "Cache only what the key determines").

**Property tests and the break each must catch.**
1. *Single source (invariant, source scan plus run).* No method outside `forecastTeammate` reads another actor's `.goal`. Same form as ownership test 7. Break: restore the raw read at `:7794`.
2. *Lawfulness (twins).* Two simulations differ only in a teammate's uncommunicated internal goal; the communicated state is the same. The viewer's forecast and choice are identical. Break: forecast from the raw goal (only if the owner rules raw goals are not lawful).
3. *Trade timing (direction, multi-seed).* The trader-to-entry arrival offset and the share of deaths traded within 3 s improve on held-out seeds against the baseline. Break: replace the forecast ETA with a constant.
4. *Flash synchronisation (distribution).* The spread of flash pop minus entry swing narrows across seeds. Team flashes do not rise. Break: drop the ETA from the flash window.
5. *Order independence (strict).* Shuffling the order in which allies think within a tick does not change forecasts read that tick. Break: read a teammate's same-tick write.

**Probe metric.** Trades within 3 s; trader arrival offset; flash pop against entry swing; forecast ETA error (offline ground truth only, never fed back).

## 6. Order and dependencies

- **Inside Wave 3:**
  1. P8.2 step 2 (lawful clock in cohesion), any time; it is a small lawfulness fix.
  2. P14, the forecast every other consumer reads.
  3. P12 (navigable travel, recovery, loss as evidence).
  4. P9 (packages with timing windows from P14).
  5. P8.2 steps 3–5 (structures that need P14 ETAs, P4 danger and P3's generated staging).
- **On Wave 1:**
  - P14 needs P10's committed goals and P18's recorded ends, or forecasts are noise (audit §12).
  - P12 step 5 and P8.2's structure switches use P2's team evidence signature. That signature must not include the structure or package values, or the evaluator triggers itself (Wave 1 §5).
  - P1's shared approach context should carry the forecast confidence rather than a second copy.
- **On Wave 2:**
  - P8.2 and P12 read P4's weighted danger.
  - P8.2 and P12 read P3 step 5's generated staging and holds.
  - P12 step 3 changes the same rule family as P3 steps 2 and 4; land them together.
  - P9 targets use P11's belief readers.
- **On Wave 0B:**
  - New scored choices are deterministic argmax with no new RNG draws. Variation, if wanted, goes through a decision episode on the increment 4 decision stream, not `worldRandom`.
  - Commitments end through `endTacticalChoice` with a reason.
  - Teammates' help requests use `teamRequest` (P19 ownership).
  - New caches must stay order-independent (increment 4's `cachedCoverGap` lesson).

## 7. Owner decisions needed (listed, not decided)

1. **Lawful team intent (P14).** Is a teammate's committed goal shared instantly, as if it were team telepathy, or only through comms and the blackboard with their delay? Today 14 sites read it instantly. The answer sets P14 step 2's source and whether its lawfulness test applies.
2. **Authored map data as utility targets and duty lanes (P9, P12).** The 2026-12-10 decision removes authored go-here lists from bot movement. Does it also cover authored `holds`, `entries` and `flash` points used as grenade targets (`buildCallUtilityPlan`, `updateExecute`) and as duty lanes (`refreshRoundDuties`)?
3. **Partial disengagement in a retake (P8.2).** May the caller split the team, some retaking and some saving? Today it is a whole-team retake or save call, with individual saves inside a retake.
4. **The duty allocator's CT home-borrow rule (P12).** Confirm that the no-forced-anchor decision also covers this rule (`fpsRoundResponsibilities.ts:233–248`), not only the territory reservation and `soleSiteGuard` named in Wave 2.
5. **Post-plant bands (P8.2).** The T win band is set at 42–56%. Retake changes also need a post-plant conversion and bomb-expiry band to stop at.

## 8. Not inspected

- `usePostPlantUtility`'s T-side candidates beyond the retake interface.
- `fpsUtilityBrain` learning internals: this plan changes value inputs only, never learning or the frozen learners.
- P13 (Wave 4) opportunity costs that overlap P9's inventory cost. Score the cost once (CHECK §18.1); Wave 4 should reuse P9's term.
- P27 two-player boosts (index: waits for P14 availability).
