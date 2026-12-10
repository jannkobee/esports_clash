# Wave 2 gap check: P3, P4, P8.1 and P11 (2026-12-10)

Audit only. No source, test or git state was changed. Line numbers refer to the working tree on 2026-12-10 at about 21:15, which includes the main session's uncommitted increment 4 edits (`fpsLiveSimulation.ts`, `fpsLivePlanning.ts`). No simulation was run: a main-session run was active when checked (21:15). Every finding below comes from reading the source, and the one suspected defect in P8.1 is marked as unmeasured.

Statuses follow CHECK §19: gap confirmed / already satisfied / not inspected.

## 1. Verdicts

| Proposal | Status | One line |
|---|---|---|
| P3 Dynamic positional intelligence | gap confirmed | Territory still hands out forced, fixed-duration, paired tasks behind count and HP thresholds; the task enters the CT selector as a flat +1.15 prior and disappears on a threshold; team coverage is pairwise, not a marginal contribution; several holds still rotate by `(round+slot)`. |
| P4 Probabilistic threat origins | gap confirmed | Every static-danger consumer uses one fixed origin: the opponents' spawn, or the planted device after the plant. The lawful forecast that could weight several origins already exists and is not used for danger. |
| P8.1 Three-dimensional positional intelligence | gap confirmed | Elevation enters only as a tendency bonus on perches; its consequences are read through the single-origin danger. Suspected defect (unmeasured): perch danger is computed for a body standing on the floor under the crate, not on top of it. |
| P11 Information lifecycle | already satisfied (store); gap confirmed (consumers) | The store has freshness, certainty, radius, provenance and negative evidence. Consumers: a cleared angle never reopens within a round, the influence grid's uncertainty regrows on a fixed clock that ignores enemy reach and floors, and area assessments collapse beliefs into thresholded counts. |

Recommended order inside Wave 2: P11 (consumers) → P4 → P8.1 → P3. P4 needs P11's reach-aware clears for its weights; P8.1 and P3 consume P4's danger.

## 2. P3: dynamic positional intelligence

**What CHECK asks.**
- Remove territory as an authority over individual movement: no forced tasks, no fixed-duration zone assignments, no static lane ownership, no territory-specific scoring overrides, no forced pairings.
- Preserve knowledge of controlled areas, decaying confidence, coverage requirements, expected enemy movement and emergent spacing.
- Score each candidate position on objective coverage, exposure, information value, weapon fit, trade and crossfire potential, redundancy, rotation and retreat potential, opponent expectations, arrival timing and commitment.
- Team coverage scores a candidate's marginal contribution.
- Do not force a CT to anchor a site. Guard against the 5 December regression (holds ranked by safety alone: T win 79%).
- CHECK §9.1: do not delete `fpsLiveTerritory.ts` wholesale. Inventory readers and writers, keep control and coverage calculations, migrate movement authority only when the replacement is tested.

**What the source does.**
- *Round-start assignment* (`composeFreeDefenseTerritory`, `fpsLiveTerritory.ts:294–480`, called at `fpsLiveSimulation.ts:3279`):
  - returns nothing below four living CTs (`:310`);
  - reserves one site guard per site unless the play stacks (`:375–378`), which forces an anchor;
  - caps forward pushers at 2, or 1 on pistol rounds (`:364`);
  - filters by HP (`hp >= 60`, `:381`; `hp >= 65`, `:457`);
  - creates forced pairs (`pair_lead`/`pair_trade`, `:404–430`) with fixed lifetimes (24, 26, 28 s);
  - picks the zone by a deterministic sort over tendency scores plus a seeded `roundSeed` jitter (`:328–347`).
- *Mid-round expansion* (`evaluateEmptySpaceExpansion`, `fpsLiveTerritory.ts:483–582`, called at `fpsLiveSimulation.ts:8116`):
  - continuous inputs, but the result is binary: `evaluateSiteCoverageTradeoff` returns `shouldExpand: gain > risk` (`fpsLiveSidePriorities.ts:582`);
  - lane de-duplication (`:519–522`) is a physical lane invariant allowed by the 2026-12-01 owner rule;
  - fixed lifetimes of 18 and 22 s (`:575`).
- *Execution in CT `decide`* (`fpsLiveSimulation.ts:8104–8193`):
  - `contactRisk > pushDrive` (`:8146–8152`) deletes the task. The candidate vanishes instead of losing value.
  - `pair_trade` places the trader 2.8 m behind the partner (`:8157–8159`), a forced pairing.
  - `deep_flank` arms `p.flankTiming` (`:8162–8164`). That state is live: it feeds the +0.75 timing prior (`:5040`) and `shouldCreep`'s `stealthExtra` (`:10350`). The territory block is therefore not dead code.
- *Selector* (`chooseDefensePosition`, `:4958–5110`):
  - the task enters as `assigned:territory` with a flat `scores.check + 1.15` prior (`:5039–5041`), a territory-specific override;
  - `committedTravel` and `taskRelease` treat it specially (`:5083`, `:5100`);
  - `homeDuty` and `siteProtection` already price the home site continuously (`:5063–5086`). That is the part CHECK wants kept.
- *Team coverage* (`scoreLiveTeamCoverage`, `fpsSpatialAwareness.ts:30–63`) is pairwise: crowding, redundancy, best crossfire and best trade against each mate. Nothing asks which approach or plant area the team leaves unwatched, so "three players provide similar information while another route remains exposed" is only penalised through pairwise redundancy.
- *Rotations and authored lists still in the normal (non-ablation) path:*
  - deep anchor: `anchorPoints[(round+slot) % n]` (`:8050`);
  - responders: `retakeStaging[indexOf(id) % n]` (`:8098`);
  - perch: `candidates[(round+slot) % n]` after a distance sort (`:8911`);
  - authored `.holds` are mixed into `selectSmartDefenseHold`'s pool (`:8014`);
  - `:8062` (`(round*3+slot) % holds`) is the `staticRoles` ablation only.

  The owner rule of 2026-12-03 already says destinations come from the map; these lists predate it.
- *What exists to keep:* zone records and statuses (`LiveZoneRecord`, `refreshTeamTerritoryZones`, `fpsLiveTerritory.ts:212–266`); `clearedLanes` (read by the T advance value, `fpsLiveSimulation.ts:7995`); zone anchors and fallbacks derived from map geometry (`buildMapControlZones`); `evaluateLiveLanePosition`; `liveSiteHolds` with plant-area coverage; `homeDuty`/`siteProtection`; the probe's `territory` plan key (`scripts/probe-decision-lifecycle.mjs:178`).

**Verdict: gap confirmed.**
Every "Remove" row in CHECK's table is still present: forced tasks, fixed durations, lane ownership through the site-guard reservation, the +1.15 override and forced pairs. The preserve rows exist. The selector is already the final authority (audit §2.6), so the change is about turning the task into ordinary candidates, not removing a second mover.

**Plan (5 steps).**
1. *Measure first.* Add an observation-only `--territory` flag to the probe:
   - tasks issued by role;
   - deletions by `contactRisk`;
   - share of ticks `assigned:territory` wins;
   - per-site objective coverage (share of time at least one CT has a sightline to the site's plant area);
   - CT spread and T win/plant counts.

   Record it on seeds 101/202 and held-out 303/404 before any change.
2. *Turn territory tasks into scored candidates.* `composeFreeDefenseTerritory` and `evaluateEmptySpaceExpansion` return candidate zone plays with values instead of assignments:
   - no count, HP, cap or site-guard gates;
   - HP, pistol round and the team's structure become terms in the value;
   - lane de-duplication stays as an invariant.

   The CT selector adds them to the pool with their own value, not +1.15.
3. *Continuous risk and no forced pairing.* Replace the `contactRisk > pushDrive` deletion with a value term on the candidate (`-k·max(0, contactRisk − pushDrive)` or a smooth equivalent), so it loses value as risk rises. Replace the `pair_trade` 2.8 m offset with the existing `tradeFor` and `scoreLiveTeamCoverage` trade-ring terms. Keep `flankTiming` for deep flanks; it is lawful timing state.
4. *Marginal team coverage.* Add a team term to `rankLiveTacticalPlays`: the reduction in unwatched approach and plant-area share that this candidate adds, given teammates' committed goals and watch points. Use the sectors already computed for danger (P4) and `plantShare`. Keep the pairwise crowding and redundancy terms and do not count the same thing twice (CHECK §18.1).
5. *Retire slot rotations in the normal path.* The deep anchor, responder staging and perch picks choose by score:
   - danger (P4);
   - coverage (step 4);
   - recent deaths;
   - teammates' claims.

   Authored lists become candidates, then generated nav-graph candidates replace them (`liveSiteHolds`-style generation for staging and deep anchors). Delete the dead territory `goal`/`intent` writes only after confirming via `git grep` and the probe that nothing reads them.

**Files.** `fpsLiveTerritory.ts`, `fpsLiveSidePriorities.ts` (`evaluateSiteCoverageTradeoff`), `fpsLiveSimulation.ts` (CT decide block, `chooseDefensePosition`, `selectPerchForHold`, responder staging), `fpsLiveTacticalMind.ts` (`rankLiveTacticalPlays`), `fpsSpatialAwareness.ts`, the probe. Rebuild the worker.

**Likely breakage.**
- T/CT balance. The 79% T-win regression came from holds that could not see the site; objective coverage must be in the score before any safety term grows.
- Tests that exercise territory: `fpsSidePriorities20261201`, `fpsLiveTacticalMind20261202`, `fpsUtilityUnderstanding20261206`, `fpsEngineUpgrades20261119`, `fpsGunplayAimGameplayPolish20261120` (its "caps opening pushers at ≤2" assertion), `fpsHumanAiDecisions20261122`, `fpsFontessaMidroundAndBridge20261130`, `fpsLiveAutonomy`. Some pin a count; convert those to properties.
- `scripts/audit-live-opportunities.mjs` and `score-cs2-realism.mjs` read territory state.

**Property tests and the break each must catch.**
1. *Direction (multi-seed twins).* Raising a forward zone's contact risk lowers the chance that a CT keeps the forward candidate, smoothly. No forward candidate vanishes from the pool because of risk alone. Break: restore the `contactRisk > pushDrive` deletion.
2. *Invariant.* No territory code path writes `goal`, `watchPoint` or a fixed partner offset; only the selector chooses. Source scan plus a run. Break: restore the `pair_trade` offset write.
3. *Coverage (multi-seed distribution).* Across at least 6 seeds, the share of CT-tick time with a plant area unwatched while two or more CTs watch the same approach falls against the baseline. Break: drop the marginal-coverage term.
4. *No forced anchor (direction).* With strong lawful evidence that every attacker is on site B, the probability that a CT stays on A falls as that evidence grows. With no evidence, at least one CT watches each plant area in most rounds, emerging from the coverage term rather than forced. Break: restore the site-guard reservation; the first half fails.
5. *Regression guard.* Chosen holds keep a plant-area sightline share at or above the baseline on held-out seeds (the 5 December lesson). Break: weight danger alone.

**Probe metric.**
- Objective coverage per site.
- Redundant-watch share.
- Territory candidate win share.
- CT spread.
- Forward-candidate drop events (should be 0).
- Plants and T win as a check only.

## 3. P4: probabilistic threat origins

**What CHECK asks.**
- Replace the single static origin with several approach hypotheses, weighted by lawful evidence: observation age, cleared areas, rotations, audio, reachable routes, smokes, opponent tendencies and unaccounted enemies.
- `Risk(p) = Σ wᵢ · Exposure(p, i)`.
- Keep cached geometric exposure separate from the dynamic weights.
- Keep floor-aware cache keys and origin identity.

**What the source does.**
- `livePositionDanger(map, point, threatOrigin, crouch)` (`fpsLivePositionDanger.ts:141–226`):
  - groups nav nodes the opponent reaches before the spot (walking-distance field from one origin, `:150–160`) into 12 bearing sectors;
  - samples body share per sector;
  - reduces them to one number, cached per origin, 0.25 m cell, level and stance.
- The per-sector exposure exists only inside the function and is thrown away after the reduction.
- Callers and their origins:

  | Caller | Line | Origin |
  |---|---|---|
  | CT hold generation (`liveSiteHolds`, prewarm `prepareLiveSiteHolds`) | `:5027`, `:3198`, `:8014` | attackers' spawn |
  | `chooseDefensePosition` play danger | `:5101` | attackers' spawn |
  | `selectSmartDefenseHold` danger | `:8018` | attackers' spawn |
  | Perch filter (`selectPerchForHold`) | `:8897–8902` | opponents' spawn |
  | Defender micro-shift guard | `:4730` | attackers' spawn |
  | `useInformationUtility` exposure | `:6290–6291` | opponents' spawn |
  | Item scavenging in `decide` | `:8319–8323` | opponents' spawn |
  | Cover routes (`liveCoverRoute`) | `:8823`, `:8887`; `fpsLivePlanning.ts:419` | opponents' spawn |
  | `preAim` hold exposure | `:9627–9636` | opponents' spawn; the device after the plant |
  | Crouch and hide-corner holds | `:10469–10471`, `:10509–10512` | opponents' spawn; the device after the plant |
  | Smoke planner | `fpsSmokePlanner.ts:344` | opponents' home |
  | Bomb escape | `:2398` | a dynamic point (already not static) |
  | Item choice threat reference | `:8301` | `p.contact`, else spawn |

- After the plant the origin becomes the device: CHECK's "an objective location, not necessarily an enemy location" case.
- The lawful forecast already exists: `buildLiveTacticalBelief` (`fpsLiveTacticalMind.ts:226–340`). It gives per-lane densities over five horizons (`pockets` with likelihood, confidence, arrival seconds; `pressureAt`). Its inputs are delivered intel, motion, clears, the observed tendency, the clock and the public death count. It has no opponent actors. It is cached per team for 0.35 s (`tacticalBeliefFor`, `fpsLiveSimulation.ts:5300–5316`).
- The danger caches key on origin coordinates, floor and cell (`originKey`, `:45`; key `:143`), as AGENTS requires. The order-dependence fix of 2026-12-10 (computed at the cell centre) is in place.

**Verdict: gap confirmed.** One fixed origin everywhere; the forecast that could weight origins is computed but never reaches danger.

**Plan (5 steps).**
1. *Split geometry from weights.* Extend the danger computation to also return per-sector exposure. Cache that per cell, level and stance, independent of who is coming. The origin field then only decides which sectors are "reached before the spot" for the legacy single-origin result. Keep the existing `danger` reduction unchanged for callers not migrated yet, so the first step changes no behaviour (test: identical results).
2. *Lawful weights.* Add `liveThreatWeights(belief, spot)`, mapping the team's pocket densities (`pockets`, `pressureAt` at the arrival horizon) to the 12 sectors around the spot. The background prior is spread over sectors that hold reachable approach nodes, so unaccounted enemies stay a threat. The planted device adds weight only through the belief's own objective pull, never as an origin.
3. *Weighted danger.* `livePositionDangerWeighted(map, point, weights, crouch)` = the existing reduction (watched cone, outside-cone exposure, cover step) applied to `wᵢ · exposureᵢ`. The watched cone becomes the weight-heaviest ±40° cone. Weights are rounded to a coarse grid (for example tenths) in the cache key if caching the weighted result at all. Otherwise compute the sum per call from the cached per-sector arrays: 12 multiplies, no new geometry.
4. *Migrate callers in two batches.*
   - (a) The CT selector, `selectSmartDefenseHold`, the perch filter and the post-plant hide and crouch holds, which today use the device as origin.
   - (b) Cover routes, `useInformationUtility`, item scavenging and the smoke planner.

   Hold generation (`liveSiteHolds`) stays on the static field during freeze time (prewarmed), and its holds are re-scored with weights at selection.
5. *Budget.* Count calls and cache hits in the probe. Confirm the per-sector cache has a fixed size per map (cells × levels × stances × 12) and that no geometry is computed per weight change. The CHECK §16 rule applies: no wall-clock budgets that change gameplay.

**Files.** `fpsLivePositionDanger.ts`, `fpsLiveTacticalMind.ts` (a weight helper; import-free of the simulation), `fpsLiveSimulation.ts` (callers), `fpsLivePlanning.ts` (`liveCoverRoute`, `cachedCoverGap` unaffected), `fpsSmokePlanner.ts`, `fpsSpatialAwareness.ts`. Rebuild the worker.

**Likely breakage.**
- CT hold choice and post-plant positioning shift. `fpsRotationHoldVisionCamera20261205` (holds 5 m off centre), `fpsLiveHoldCornerAndCrouch`, `fpsSpatialAwareness`, `fpsHumanAiDecisions20261122` and `scripts/probe-exhibition-hold-quality.mjs` read danger.
- Cache size and the step p99 tail (audit §9). The 1 m / 0.25 m cell caches must stay order-independent.
- Leaking hidden state, if any weight reads engine truth.

**Property tests and the break each must catch.**
1. *Lawfulness (strict twins).* Same delivered knowledge, different hidden enemy positions: identical weights and identical weighted danger. Break: feed an enemy actor's true position into the weights.
2. *Equivalence (strict).* With weights concentrated on the sectors the static field would pick, weighted danger equals the legacy danger within rounding. Break: change the reduction.
3. *Direction (multi-seed).* Adding a fresh sight report in sector k raises weighted danger at spots exposed to k and does not raise it at spots that k cannot see. Break: use uniform weights.
4. *Order independence (strict).* Querying spots A then B gives the same results as B then A, in one process (the AGENTS cache rule). Break: compute at the caller's point instead of the cell centre.
5. *Post-plant (direction).* After the plant, with evidence of a retake from one side, danger at spots facing that side exceeds danger at spots facing the device's other side. Break: restore the device as the single origin.

**Probe metric.**
- Danger cache entries, hits and misses per live second.
- Weighted-danger calls per live second.
- Step p99 on an unprobed serial run (reviewers, not this light check).
- Post-plant hold choice distribution by retake direction.

## 4. P8.1: three-dimensional positional intelligence

**What CHECK asks.**
- Do not reward height for itself. Score elevation by its consequences: visible body share and usable cover, sightline coverage, entry and retreat routes, weapon effectiveness, vertical aim cost, utility vulnerability and enemy expectations.
- Keep `terrain.levelAllowed` checks before reading an upper floor.

**What the source does.**
- Perches (crates 0.4–0.84 m tall, derived from solids, `fpsLiveMap.ts:856–905`) are offered as CT hold options with `score = .24 + perchDrive` (`fpsLiveSimulation.ts:8033–8043`). `perchDrive` is tendency only:
  - `elevationSeeking × .48`;
  - `offAnglePreference × .32`;
  - sniper off-angle;
  - +.42 retention;
  - +.26 for `improvise`.
- Consequences enter only as a filter in `selectPerchForHold` (`:8895–8912`): within 16 m of the watch point, at least 5 m off it pre-plant, `danger(perch.top) <= danger(watch) + .08` against the opponents' spawn, no fire, no recent death, not claimed, and a sightline from the perch eye to the watch point. Among the valid perches the pick is a `(round+slot)` rotation after a distance sort (`:8911`), not a score.
- *Suspected defect (source reading, not measured).* `livePositionDanger` places the body at `terrain.groundHeight(spot)` (`fpsLivePositionDanger.ts:123–124`, `jumpY: floor`). Terrain height excludes solids, and perches are solids. So `danger(perch.top)` describes a body standing on the floor inside the crate's footprint, not one standing on top. The crate's own volume may block the lower body points, making the perch look safer than it is. The perch eye in `:8039` adds `defensePerch.height`, so the sightline check and the danger check disagree on the body's height. A short NullEngine-free script can confirm it: compare `bodyShareSeen` at the floor against the same points lifted by `perch.height`.
- Upper floors (`level: 'upper'`) are reached through nav-graph plays. Danger at upper-floor spots uses `map.walkable`/`safePoint` on the requested level (`:146–147`); `levelAllowed` is checked 12× in the simulation.
- The influence grid's uncertainty is floor-agnostic (`sampleInfluenceUncertainty` takes only `x, z`, `fpsLiveInfluenceMap.ts:168–177`). A balcony cleared from the street below counts as cleared. The per-level clears do exist (`tacticalClears[team].get(level)`, `fpsLiveSimulation.ts:5312`, `:7030`) and only the tactical belief reads them.
- No term prices vertical aim adjustment, retreat routes off a perch, or utility vulnerability on a perch.

**Verdict: gap confirmed.** Elevation is a tendency reward with a single-origin safety filter and a slot rotation. Its geometric consequences are not scored, and the danger of standing on a perch is probably mis-measured.

**Plan (5 steps).**
1. *Confirm the height defect.* Write a short script (no match run): for each Fontessa perch, compare the body share seen at floor height with the share at `floor + perch.height`, against the same sectors. If they differ, add an optional `standHeight` to the danger key and computation (the cache key gains the height bucket; floor-aware keys stay).
2. *Score perches, don't rotate them.* Replace the `(round+slot)` pick with a score over the valid set:
   - P4 weighted danger at the standing height;
   - watch-point and plant-area coverage (`plantShare` at the perch eye);
   - retreat (a walkable drop or step that breaks sight from the weighted sectors, reusing the `coverStep` search);
   - weapon range fit to the watch point (`liveWeaponRangeFit`);
   - the existing tendencies as preference.

   Keep the filter's physical parts: fire, claimed, sightline.
3. *Vertical cost and utility exposure.* Add a small aim-cost term from the pitch between the perch eye and the weighted approach heads. Add a utility-vulnerability term from whether a perch can be reached by an opponent grenade arc from the heavy sectors, using `grenadeSightline`; skip it if it is too costly per call, and record that.
4. *Floor-aware uncertainty.* Feed the per-level clears into the uncertainty that P1's `routeUncertaintyAt` helper reads (with P11 step 3), so an upper-floor spot is not "cleared" by a street-level look.
5. *Upper-floor holds.* Apply the same score to `upper`-level hold candidates in `chooseDefensePosition`, gated by `levelAllowed` before any upper-floor height read.

**Files.** `fpsLivePositionDanger.ts`, `fpsLiveSimulation.ts` (`selectPerchForHold`, CT hold options), `fpsLiveInfluenceMap.ts` (read-only use of per-level clears) or the P1 helper, the probe.

**Likely breakage.**
- Perch use changes by tendency. AWP off-angle tests and `fpsOperativeGaitHoldAndCrouch20261206` (hold settling) may move.
- A height-aware danger key enlarges the cache; budget it in the probe.
- The 5 December lesson: perches that cannot see the site.

**Property tests and the break each must catch.**
1. *Physics (strict).* The danger of standing on a perch is computed with the body at the perch's top: for a perch whose crate hides the lower body from a sector at floor height, the on-top share is at least the floor share. Break: drop the stand height.
2. *No reward for height alone (direction, twins).* Two perches with equal weighted exposure, coverage and retreat but different heights score the same apart from tendency. Raising exposure on the higher one lowers its choice rate. Break: add a raw height term.
3. *Tendency as preference (distribution).* Across seeds, perch use rises with `elevationSeeking` among valid perches, and never selects a perch with no watch sightline. Break: remove the sightline invariant.
4. *Floor-aware clear (strict).* A street-level clear under a balcony leaves the balcony's uncertainty unchanged. Break: read the 2D grid.
5. *`levelAllowed` (strict).* No upper-floor hold or danger read happens where `terrain.levelAllowed` is false. Break: remove the gate.

**Probe metric.**
- Perch use by tendency quantile.
- Perch deaths per perch-minute.
- Watch and plant-area coverage from chosen perches.
- Upper-floor hold share.

## 5. P11: information lifecycle and confidence

**What CHECK asks.**
- Distinguish confirmed, communicated, last-known, inferred, suspected, cleared, unknown and habit information.
- Every observation has freshness, confidence, spatial uncertainty and provenance, held in the existing structures.
- A cleared area does not stay safe; information decays with possible enemy movement and new observation.

**What the source does.**
- *Store, already satisfied* (`fpsLiveIntel.ts`):

  | Information type | Where it lives |
  |---|---|
  | Confirmed | `source: 'sight'` |
  | Communicated | `via` |
  | Last known | the contact itself, aged |
  | Inferred movement | the tactical belief's motion projection (`projectLiveMotionRoute`, `fpsLiveTacticalMind.ts:242–245`) |
  | Suspected | anonymous sounds, lower `SOURCE_WEIGHT` |
  | Cleared | `clearLiveIntel` (×0.2 confidence on observed-empty spots, `:111–121`), influence grid `lastClearedAt`, per-level `tacticalClears` |
  | Unknown | influence uncertainty |
  | Habit | `tacticalPatterns`, `knownFpsTendency` |

  Each belief has `certainty = confidence·exp(−age/lifetime)` per source (lifetimes `:48`) and `radius = uncertainty + age·1.5–1.8 m` (`:57`). Provenance is `observerId`/`via`. Increment 2 made `rememberLiveIntel` report whether memory changed.
- *Consumer gaps:*
  - **Angle clears never reopen within a round.** `p.cleared` (angle ids) gains entries at `fpsLiveSimulation.ts:8408` and `:10919` and is emptied only at the round reset (`:864`); the peek path stops at 14 entries (`:10914`). A corner cleared at 10 s is treated as checked at 80 s.
  - **The grid's uncertainty regrows on a fixed clock.** `sampleInfluenceUncertainty` is 0 for 8 s after a clear and reaches 1 at 20 s (`fpsLiveInfluenceMap.ts:11–12`, `:168–177`), whatever the distance from the nearest place an enemy could have been. The tactical belief already models reach (travel cones, `fpsLiveTacticalMind.ts:280–286`), but the grid does not use it. The grid is also floor-agnostic (§4).
  - **Area assessments collapse beliefs into thresholded counts.** `assessLiveIntel` (`fpsLiveIntel.ts:87–104`) counts `identified` (certainty ≥ .35) and `confirmed` (sight, age < 3 s, certainty ≥ .6). 23 reads of `.confirmed` across `fpsLiveSimulation.ts`, `fpsLiveTerritory.ts`, `fpsLiveSidePriorities.ts` and `fpsLiveOpportunities.ts` (for example `contactRisk`, `:8146`) step at those cut-offs.
  - **Territory zone status uses fixed windows.** In `refreshTeamTerritoryZones` (`fpsLiveTerritory.ts:228–263`), a contact is age < 4.5 s and certainty ≥ .35 within 14 m; a clear needs < 5.5 s age and uncertainty < .08; a zone goes stale after 14 s.
  - **Team death facts.** Per the owner's ruling (record §18.5), the team-level `confirmedDeaths` reads stay, because the kill feed and alive counts are public. The shooter's own belief that the target died is P36–P37 (gunplay stage), not Wave 2.

**Verdict: already satisfied (store); gap confirmed (consumers).**

**Plan (5 steps).**
1. *Reopen cleared angles by reach.* Store the clear time per angle id (`Map<id, at>` instead of a `Set`). An angle counts as checked while `now − at` is below the lawful time an unaccounted enemy needs to reach it: travel time from the nearest belief-pocket or prior source (`liveTacticalTravelSeconds`), scaled by belief confidence. Remove the 14-entry cap if reopening bounds the set naturally; keep it as a physical work bound otherwise.
2. *Reach-aware grid uncertainty.* Replace the fixed 8 s / 20 s ramp with uncertainty that grows from the cell's clear time at the speed an enemy could re-enter it. The estimate uses the team belief's travel cones, or the distance to the nearest not-cleared region over the nav graph. The fixed ramp stays as the fallback for cells with no reach estimate. Keep it per team and make it per level (§4 step 4).
3. *Continuous area evidence.* Add continuous fields to `LiveAreaEvidence`: a summed sight certainty with age decay (`sightMass`) next to `confirmed`. Migrate consumers whose behaviour steps at the cut-off (`contactRisk`, the expansion trade-off, the opportunities evaluator's sighted-defender anti-stack term) to the continuous field one at a time. Keep `confirmed` for consumers that mean a count (the HUD and comms text).
4. *Zone status from beliefs.* Derive zone `contested`/`cleared`/`stale` from the continuous evidence and step 2's uncertainty, keeping the record shape (P3 and the probe read it).
5. *Single lifecycle view for diagnostics.* Add the information type (confirmed, communicated, last-known, inferred, suspected, cleared, unknown, habit) to the probe's trace of what a decision read, from existing fields. No new store.

**Files.** `fpsLiveIntel.ts`, `fpsLiveInfluenceMap.ts`, `fpsLiveTerritory.ts`, `fpsLiveSimulation.ts` (`p.cleared`, consumers), `fpsLiveActorTypes.ts` (`cleared` type), the probe.

**Likely breakage.**
- Reopened angles add re-checks: more pre-aim turns and peeks late in rounds, possibly more goal changes (watch RC6).
- `fpsLiveIntel` already has 5 baseline failures by name; they must not change name.
- `fpsLiveInfluenceBlackboardBt` and `fpsLiveTacticalMind20261202` read uncertainty.
- The AGENTS rule "feed lawful uncertainty into gun readiness" depends on the grid values.

**Property tests and the break each must catch.**
1. *Reopening (direction, twins).* Twins clear the same angle; in one, a lawful report places an enemy 10 m from it. That twin reopens the angle sooner. With no evidence, the angle reopens after a reach time, not never. Break: keep the round-long `Set`.
2. *Reach-aware uncertainty (strict unit).* Two cells cleared at the same time: one is near a believed enemy, the other is deep in own territory. The near one becomes uncertain first. Break: the fixed ramp.
3. *Lawfulness (strict twins).* Same delivered knowledge, different hidden enemy positions: identical uncertainty and reopening times. Break: use an enemy actor's position.
4. *Continuity (strict unit).* `sightMass` changes continuously as a belief ages across 3 s and certainty .6; `contactRisk` built on it has no jump there. Break: build it on `confirmed`.
5. *Floor separation (strict).* As in §4 test 4.

**Probe metric.**
- Re-checks per actor-minute after 40 s.
- Share of decisions that read an angle cleared more than 30 s earlier (target: near 0 when evidence says reachable).
- Uncertainty at chokes by elapsed time.
- Goal churn within noise.

## 6. Overlaps with Wave 1 and Wave 0B

- **P1's `routeUncertaintyAt` helper (Wave 1, step 2) is the one consumer of grid uncertainty.**
  - P11 step 2 and P8.1 step 4 change what that helper reads, not its callers. Land P1 first. Then the reach-aware, per-level uncertainty changes one function.
  - Do not add a parallel uncertainty in Wave 2.
- **P10 step 5 (Wave 1) defines "relevant evidence" for the CT hold commitment** (`retainedKey` in `chooseDefensePosition`). P3 changes the same selector's candidate pool. Do P10 step 5 first, so P3's new candidates do not reopen holds on irrelevant evidence.
- **P2's team evidence signature (Wave 1) reads area evidence.**
  - P11 step 3 adds continuous fields. P2 can ship on counts and switch later.
  - P2's signature must not include territory candidate values, or P3's scored candidates would re-trigger the evaluator.
- **Wave 0B.**
  - New scored choices (perch, anchor, staging) are deterministic argmax over scores, so they add no RNG draws. If a reviewer wants variation, it goes through a decision episode on the decision stream (increment 4), not `worldRandom`.
  - Retained perch and hold choices end through `endTacticalChoice` with a reason (AGENTS).
  - The danger cache changes must keep the order independence fixed in increment 4 (`cachedCoverGap`, and the cell-centre rule in `livePositionDanger`).
- **P8.2 (Wave 3) retake combinations** need P4's weighted danger for staging. P3 step 5's generated staging candidates are its input; keep the `regroup → utility → breach` phases (owner contract).

## 7. Owner decisions needed (listed, not decided)

1. **Site-guard rules versus "do not force an anchor."** Three recorded rules keep a guard on a site:
   - `composeFreeDefenseTerritory` reserves one guard per site;
   - the 2026-11-21 record says "the other site keeps a guard unless the device or every remaining attacker is located on the called site";
   - the 2026-11-30 record's `soleSiteGuard`.

   CHECK P3 says not to force one. Keeping them, or replacing them with the coverage term (P3 step 4), is the owner's call.
2. **The recorded opening-pusher cap.** The 2026-11-20 record and AGENTS cap opening map-control pushers at 2 (1 on pistol unless `aggressivePair`), and a test asserts it. P3 step 2 turns it into a value term.
3. **Authored per-map lists.** `.holds`, `.retakeStaging`, `.postPlant`, `.rally` and `.anchorPoints` are map data that the smoke planner and utility brain also read. P3 step 5 stops bots rotating through them. Whether the lists should later be deleted from the map definitions, or kept as data for utility and planning, is the owner's choice under the 2026-12-03 rule.
4. **Acceptance guard for CT positioning.** A balance band to stop at (for example the scorecard's T-win band) when P3 and P4 land. Reviewers measure it; the owner sets what counts as a regression.

## 8. Not inspected

- P8.2, P8.3 and P12 beyond their interfaces with P3 and P4.
- The smoke planner's own use of danger (`fpsSmokePlanner.ts:344`) beyond its origin.
- T-side positioning (P5 and the T play scoring) except where shared with P3's coverage term.
