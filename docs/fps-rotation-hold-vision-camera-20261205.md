# CT rotations that turned back, site holds read from the map, body-part vision, AUTO's death cams and the headshot rattle (5 December 2026)

Owner requests, in order:

1. CTs rotating after a loss cancelled and walked back. The owner's example: a 1 A / 2 B setup loses its A player in a 3v1, the two B players rotate, then turn back to B.
2. Site holders stood in the middle. The owner asked for a score that lets a bot see how dangerous its position is.
3. Ten sightlines, one per body part.
4. AUTO always cut to the killer. The owner asked to allow death cams and to cut to third person less often.
5. No metallic helmet sound on headshots, and a first-person rattle when the watched player takes a headshot.
6. Later in the pass: AUTO stuck on a saving player, and a CT who "did nothing that round".

The plan was approved before any code changed. Another session edited `fpsLiveSimulation.ts` at the same time, so every edit was a single atomic replacement with unique anchors.

## 1. Rotations that turned back

**Cause.** Measured with a scratch audit over 3 seeds × 6 rounds: 58.5% of rotations were replaced before anyone arrived, 21 of 24 of them by the default `contain` ("hold the setup"). There were four separate reasons:

- **`contain` priced nothing.** It is the evaluator's default and carries no continuity, so the old setup won as soon as the call's evidence faded, even with a site left empty.
- **The evidence faded within 1–2 s.** A device sighting and "every opponent located here" lasted only while seen.
- **A rotation became unanswerable mid-walk.** A responder who was reloading or fighting was not "available", and the only other candidate was the other site's guard.
- **Two different "arrived" radii.** The site's defender count used 24 m, but adopting the new site used 14 m. A player between the two was neither home nor counted.

Two more causes surfaced while testing the owner's exact sequence (test 6):

- **A probe took the rotator.** A 2v1 lead made "scout B" score above the A rotation, and the probe drew its prober from the pool that now includes walking responders, so the player 14 m from A was sent back to B.
- **A replaced call dropped its rotators.** When a new call replaced the rotation, the rotators it did not name returned to their old home site.

**Fix** (`fpsLiveOpportunities.ts`, `fpsLiveSimulation.ts`):

- **`contain` pays for the gap it leaves.** The cost covers an undefended site's recent losses, a recent "all opponents located there" and the device. It is a score term, not a gate. A defended site pulls less, because the gap is the missing defender, not the loss alone.
- **Evidence has memory.** `deviceMemory` holds the last device sighting and `locatedMemory` the last full location (`LIVE_LOCATED_MEMORY_SECONDS = 12`, carry doubt `LIVE_CARRY_DOUBT_SECONDS = 5`). Both fade instead of vanishing.
- **Players walking an active move call stay its responders** (`movers`) through reloads and fights. They are never taken as the other site's guard.
- **One arrival radius.** `LIVE_SITE_HOLD_RADIUS = 24` is used for defender counts, site holders and adoption.
- **Arrived responders adopt the site** (`adoptArrivedResponders`). This runs while the call is followed and when it is replaced.
- **A cut-short rotation is finished** (`adoptArrivedResponders(order, allies, next)`). Responders the new call does not name keep the destination as their home site.
- **A probe never takes a player walking a rotation to the other site.**
- **A probe is a move call too.** Its prober and the players covering its site are adopted the same way when it is cut short. Before this, `contain` replacing a crossing probe sent the B cover back to A through Mid while the carrier walked to the empty B site (`fpsLiveTacticalMind20261202`, the 3v1 plant stop).
- **Inertia of a move call lasts as long as its walk**, and a fallen-site call lasts `walk + 4` s (8–18 s).

**Measured** (scratch audit, seeds 101/202/303 × 6 rounds, before → final):

- Rotations that turned back after their call was replaced: 10 of 24 → 4 of 23.
- Replaced rotations whose responders kept going and adopted the site: 18.
- Rotations replaced before arrival: 58.5% → 57.4%, from 41 → 47 rotations, of which 8 → 14 arrived. The replacements that remain are mostly calls that no longer need the walk (a teammate already on the site, a single weak sighting), and they no longer turn anyone back.
- A rotator who has arrived may later be sent elsewhere by a new call. That is a fresh, scored choice, and test 6 does not count it as a cancel.

## 2. Position danger and site holds read from the map

New `fpsLivePositionDanger.ts`, pure and deterministic.

**Threat directions.** These are nav nodes the attackers reach before the spot: a walking-distance field from their spawn, grouped into 12 bearing sectors. For each sector, a body-share ray test from the nearest and a middle node gives how much of a standing body that direction sees.

**What it returns.**

- `angles`: directions that see any part of the body.
- `exposure`: the sum of their shares.
- `watched`: the best ±40° cone, which is the angle a holder can watch.
- `coverStep`: whether a 1.6 m step hides from all of them.
- `danger = (.25·min(1.5, watched) + .9·max(0, exposure − watched)) × (coverStep ? .65 : 1)`.

Exposure outside the watched cone weighs most. It is cached per map, origin and 1 m cell, and computed from the cell alone (its centre, or the nearest walkable point to it). An earlier version computed it at the caller's point when the centre was off the floor, so the first caller decided the cell's value and a seeded test failed only inside the full run.

**Generated holds.** `liveSiteHolds` reads them from the map; it does not add an authored list.

- **Candidates.** Nav nodes on a site (within 18 m, classified to it) that watch an approach (`watched ≥ .5`) and stand at least 5 m off the site's centre.
- **Value.** `.6·min(1.5, watched) + 1.2·plantShare − danger`, where `plantShare` is the share of the plant area (nav nodes within 7 m of the centre) seen from a standing eye.
- **Selection.** The 5 best per site, at least 4 m apart.

**Why the plant area is in it.**

- **The first version** ranked holds by `.6·watched − danger` only. The safest spots were the ones that could not see the site: four of five Fontessa A holds lay on the boundary wall at x = −34 and saw 4–19% of the plant area, and the B hold at (14, 28) saw none of it.
- **The effect.** CTs holding them lost the site. On 24 Fontessa rounds (seeds 101/202/303) T win was 79.2% with those holds and 20.8% without the generated holds at all.
- **Plant-area holds.** Now every generated hold sees 69–94% of the plant area. On the same 24 rounds the 8-pillar score is 91.3 (vs 86.3 with the first holds and 81.2 with none), and side balance is 90.7 (vs 58.3 and 33.3), with the T win rate inside the scorecard's ideal band.
- **The 5 m setback.** Without it, some A holds stood 1.4 m from the centre.

**Warm-up.** The survey (about 420 nodes on Fontessa, about 0.5 ms each, plus the plant-area sightlines) is warmed 6 nodes per freeze step: a fixed count, so it is deterministic. Building both sites' holds from cold takes about 0.2 s once per map and origin.

**Where danger is used (CT only, before the plant).**

- `rankLiveTacticalPlays` takes a new `danger` callback. It weighs plays held in place (hold, off-angle, fallback, anti-flank) by `.3 + .35·injury + (positioning − .5)·.4`. Team-called spots (`assigned`) are not second-guessed. Charging Mid control and information plays as well was tried; it broke the quiet-angle and centre-share tests and was reverted.
- `selectSmartDefenseHold` subtracts `(.35 + .45·positioningSkill)·danger`.
- `microShiftGoal` does not shift a defender onto a spot more dangerous than the hold.
- **Pool size.** The two best generated holds not already near a play join `chooseDefensePosition`'s pool, and the shortlist grows by as many. Adding all five pushed a cover player's intercept out of the top five, which broke the existing 3v1 plant-stop test.

**Measured.** Same audit, still CT site holders:

| Measure | Before | First holds | Final |
|---|---|---|---|
| Within 5 m of the site centre | 23.2% | 1.6% | 6.4% |
| Mean authored entries in view | 0.73 | 0.24 | 0.78 |
| No step to cover | 33.3% | 10.5% | 30.3% |
| CT site deaths with 2+ open angles | 12.8% | 6.7% | 9.8% |
| CT deaths on a site | 39 | 45 | 61 |

The first holds' low exposure came from not seeing the site. The final holds see it at about the old exposure, stay off the centre, and fight for it: more CT deaths happen on the site and the T win rate is back in range.

On Fontessa, the authored holds score danger 0.56–2.17; the generated holds score 0.24–0.38.

**Planned angles.** A defender may now prefer a safer planned angle: the gallery player in `fpsLiveDecisionPolish` takes B hold 0 (danger 0.56) over hold 3 (1.73, five open approaches). That test's gallery assertion now accepts any planned B crossfire angle. The CT_FLEX sniper still takes the Mid window.

**Stuck players.**

- **A ledge drop could strand a player.** One landing on the canal bridge, then nudged 0.5 m into the margin under the ledge, had no route from that spot. `findPath` returned nothing (and cached it), so the player froze for the rest of the round.
- **Fix in `findPath`.** When no route leaves the start, it routes from the nearest walkable point within 2 m and puts that point first. Routes that worked are unchanged.
- **Generated holds at the floor's edge.** Some first-version holds lay where a holder stands a few centimetres outside the walkable floor. Before the fallback, such a holder could not route away to rotate.
- **Landing inside a table.** A learning match aborted on its collision invariant: a player stood inside a 1.4 × 1.2 m, 0.78 m street table.
  - **Cause.** In the air, `actorSolids` treats every solid up to 0.92 m as a vaultable railing once the feet are 0.16 m up, so the body passed over the table's edge. The landing used the floor under it.
  - **Fix.** `advanceElevation` lands an airborne body on top of any such solid it overlaps on the way down.
  - **Scope.** The vault rule itself is unchanged, since vaults depend on it.
- **A gun never out after the round.** With an opponent alive, post-round combat's `chooseEquipment` picked the knife each time a draw finished, and the roaming code in `stepPostRound` put the gun back in the same tick. The draw restarted every second (4.4 s straight in `fpsLagAndOpenItems20261201` Post-round 2), so a survivor could not fire. While an opponent lives, `chooseEquipment` alone owns the weapon. This was older code; the changes here only altered who survived into it.

## 3. Ten sight points per body

`liveBodyVisionPoints` (`fpsLiveBallistics.ts`) gives head, chest, neck, both shoulders, abdomen, both thighs and both shins, placed on the hit volumes by stance, facing and elevation.

**How vision uses them.**

- `computeVisiblePoint` tests the head first, so a fully visible body costs one ray. Only then does it try the other nine.
- `sightBlocker` (new on the map runtime) returns the blocking solid, so points behind the same wall skip at once.
- The result names the part, and aiming at a partly visible body uses it. A body half behind a corner, or legs under a gap, are seen as a bullet would find them.
- The old smoke-only probes are gone.

**Cost.** In an interleaved A/B, vision on/off was within noise (the machine was loaded).

## 4. AUTO

**Death cams** (`fpsBroadcastDirector.ts`, `fpsCameraKick.ts`, `fpsLiveViewer.ts`):

- **Which side of a kill is shown.** If AUTO already follows the victim, it stays with them 55% of the time. If it follows neither player, it picks the victim 15% of the time. The rest go to the shooter. The choice is fixed by a hash of the kill's id, so a replay cuts the same way.
- **The death cam.** After the death, AUTO holds a 1.6 s death cam (`LIVE_DEATH_CAM_SECONDS`) in the victim's eyes. The eye falls 0.62 m and the view tilts, then turns the short way to the killer. The victim's ragdoll is hidden and no crosshair is shown. Then it cuts to the living killer, as before.
- `DirectorDecision.deathCam` carries it.

**Less third person.**

- Third person needs 2.4 s of quiet.
- Each view's shortest shot is 3 s.
- Third person waits 8 s after the broadcast last went to first person, whoever it followed, so cutting between players does not flip the view.

**Saving players.** A team whose latest IGL call this round is a save (public comms) gets no clutch bonus. A quiet saver scores −1.6, so AUTO leaves a player hiding out the clock for the side still playing.

**Measured** (`scripts/diagnose-director.mjs`, Fontessa, seeds 11/22/33, before → after):

| Measure | Before | After |
|---|---|---|
| Third person | 26.9% | 16.2% |
| First/third flips a minute | 13.9 | 6.2 |
| Kills from the shooter / victim | 60 / 0 | 44 / 19 |
| Death cams | 0 | 22 |
| Kills on camera | 60/69 | 63/70 |
| Save time on a quiet saver | — | 4.7% |

**Headshots.**

- The helmet ping is removed (owner decision). Every headshot is the same crack, with the killing punch kept, and the `armored` cue field is gone.
- When the watched player takes a headshot (on the display clock, from the snapshot's shots), the first-person view kicks up and away from the shooter in about 20 ms, swings back once and settles by 0.38 s. A lethal hit kicks harder.
- **The roll goes through `camera.upVector`** (`setLiveViewRoll`), set every frame and level unless the kick tilts it.
  - **The first version** set `rotation.z`. When `rotation.z` changes, Babylon copies the camera's whole tilt (pitch and yaw included) into `upVector` and never resets it.
  - **What the owner saw.** After the first rattle or death cam, every later view (first person, third person and the round break) was rolled by that stale up vector.
  - **Test.** A strict test turns the view after a kick and fails on the old code (a 30° roll).

## Verification

Baseline before any edit: HEAD `8fe9702` plus the working tree, 999 tests, 964 pass, 25 fail, 10 skipped (names in the scratch baseline).

- New `src/fpsRotationHoldVisionCamera20261205.test.mjs`, 10 tests:
  - strict: body points inside the hit volumes, partial-body sight at a point a bullet reaches, hold geometry, danger formula, rattle and death-cam timing;
  - property: contain vs answering A as losses and recency grow, the owner's 1 A / 2 B sequence over 6 seeds, centre-hold share in seeded matches, AUTO with the look-ahead over 2 seeds.
- Updated tests:
  - `fpsHoldAndModels20261204`: every headshot is the crack.
  - `fpsBroadcastDirector`: the death cam, then the killer.
- **Also updated.**
  - `fpsLiveDecisionPolish`: any planned B angle.
  - Test 6: a fresh call after arrival is not a cancel.
- **Final `check:game`.** 982/1012 tests pass. All 20 failures are among the 25 baseline failures (5 baseline failures now pass, none new).
- **Builds.** `tsc -b`, the root `npm run build` and the worker bundle (`node --check`) pass.
- **Final Fontessa scorecard** (seeds 101/202/303, 8 rounds each): 8-pillar 86.9, side balance 77.7, adaptation 81.2, T win 66.7%, post-plant T win 83.3%.
  - Runs on intermediate states scored 86.3 (first holds), 81.2 (no generated holds) and 91.3 (plant-area holds before the probe and post-round fixes).
  - 24 rounds is a small sample.
- **Not measured.** The director audit was not re-run after the last hold changes. No browser or GPU check was made.

## Open

- T win 66.7% and post-plant T win 83.3% on the final 24-round Fontessa scorecard are above the realistic band.
- The danger field assumes threats come from the attackers' spawn. After the plant and in retakes it is not used.
- Step timing was measured on a loaded machine (a game was running). The danger function itself costs about 0.016 ms a step; a quiet-machine measurement is still owed.
- The exact exhibition round the owner screenshotted could not be replayed. The two stuck causes found (stranded off the floor, and AUTO staying on a saver) are fixed.


## Follow-up retake and balance measurements

The working-tree control was captured under `.tmp/fps-retake-20261205/baseline` at HEAD `8fe9702`, with simulation SHA-256 `eb8916a601bfd07fa0dd849615071738940f6cb379f2acd153bcc03ea25c316f`. This snapshot includes the directed navigation endpoint correction and concurrent December 5 changes. Earlier 96-round blocks on the navigation pass had T win rates of 37.5% and 45.8%, and post-plant T win rates of 65.8% and 72.2%. The 24-round report above answers for an earlier source state.

In the first eleven complete plant traces from 101/202/303, CT were outnumbered at ten plants. Four plants had multiple CTs alive. Five of seven first CT deaths lacked a nearby teammate with a line of sight. Four plants began with no CT grenades. Seven began with a surviving CT flash, and one recorded a CT flash release after the plant. Two successful sticks started 6.9 and 8.1 seconds after the plant. These traces support inspecting pre-plant costs and useful utility during approach before changing the defuse clock.

The normal 24-round control and its traced replay agree: T won 16/24 and converted 10/12 plants. The eight-pillar score was 86.7, side balance 77.7 and adaptation 81.2. CT trade rate was 7.8%, rotation response 40.0% and early map presence 7.1%. The retake utility metric used four plants with at least two CTs alive and counted one with utility before reaching the site. One of two CT defuses started from a numbers disadvantage; 50% here is a share of two wins.

The scorecard accepts `--retake-trace=FILE` to append newline-delimited round records. It records CT inventory at the plant, first arrivals inside 8 m, releases after the plant, defuser changes and attempts, first-line support at CT deaths, and the round result. On seed 101 round 2 both surviving CTs had flashes, the first defuser died 3.07 s after the plant without visible nearby support, and the replacement also died before reaching the device. Neither released a grenade after the plant.

The pre-edit game suite ended with 981 passing, 21 failing and 10 skipped out of 1,012. The additional failed name against the prior record was the shared-run CPU-budget check. TypeScript was run separately. Focused hold, rotation continuity, quiet-angle, landing and view-roll checks passed.

Two isolated post-plant variants were evaluated on the same snapshot and 24 rounds. One scored forecast-based flashes by the fit between teammate readiness and detonation. The other scored CT cover positions by how well they could see the elected defuser's projected route on arrival. Both properties passed and detected removal of their scoring term. Both variants kept T wins at 16/24, plant conversions at 10/12 and pre-entry retake utility at 1/4. They remain experiments.

A separate ablation removed the danger term from held-play and smart-hold scoring while retaining the generated hold pool. CT early map presence moved from 7.1% to 8.6%, rotation response from 40.0% to 41.7%, and CT trades from 7.8% to 12.1%. T wins remained 16/24, T converted every plant, and eight-pillar fell from 86.7 to 80.7. The original hold weighting stays in use. The retake approach scorer already reads local evidence and forecast pressure. The trace did not isolate a failure that warrants building a second post-plant exposure field.

The Fontessa director diagnostic on seeds 11, 22 and 33 recorded 18.1% third person, 5.2 view flips per minute, 56 kills from the shooter and 15 from the victim, 18 death cams, and 0% quiet-saver share. The previous figures were 16.2%, 6.2/min, 44 and 19, 22, and 4.7%. The live AUTO browser run reached round three and showed first person, third person and death cams. Recorded death cams lasted about 1.6 s. The camera returned to a level up-vector after the kick and was level in the round break and later third-person view. This browser pass used headless software rendering with concurrent workload. Its step timing is unsuitable for the quiet-machine comparison. The multi-actor hold and rotation checks were covered by the seeded tests.

The control across all 192 Fontessa rounds (24 seeds, eight rounds per seed) recorded 60 T wins (31.25%), 48 plants (25.0%), and 36 T wins after a plant (75.0%). The 24-round control was therefore T-sided while the full sample was CT-sided. The held-out 48-round subset (404, 505, 606, 1313, 1414, 1515) had 10 T wins and 8 T wins over 12 plants. Improving retake conversion alone would leave an overall shortfall unless Ts also reach more plants or win more fights before planting.

A generated retake pool selected nav nodes by bearing and distance from the device, with a clear sightline to it. In the 24-round A/B, T wins moved from 16/24 to 6/24, T conversions from 10/12 to 3/7, and CT trades from 7.8% to 13.3%. On the 48-round holdout, T wins moved from 10/48 to 15/48, conversions from 8/12 to 9/13, and CT trades from 11.0% to 10.9%. The resulting T and post-plant effects differ by seed group. The prototype is isolated pending consistent results.

A separate information reward for CTs with home-site coverage raised early presence from 7.1% to 8.7% over 24 rounds. It also shifted T wins to 9/24 and post-plant conversion to 100%, and rotation response fell from 40.0% to 16.7%. An execute flash readiness experiment reduced median first-to-third arrival spread from 5.4 to 4.4 s, based on four versus three rounds. Median flash-to-entry increased from 2.23 to 2.63 s, based on four versus two qualifying flashes. No timing benchmark was promoted from estimate status. These scoring variants remain outside the live simulation.

The pre-plant trace on seeds 505/606/1313 found 20 of 24 rounds without a plant. Nineteen ended with Ts eliminated and one ran out of time. Thirteen of the 20 had an unsupported first T death. Fourteen opened with a rotate, compared with one of the four planted rounds. The first death was at a median of 9.3 s. Pricing the carrier's extra route time in the T rotate score moved T wins from 16/24 to 15/24 and conversions from 10/12 to 9/10 in the first group. On the holdout T stayed at 10/48 and conversions went from 8/12 to 8/14. The eight-pillar result fell in both groups (86.7 to 82.0 and 85.5 to 84.1). The original rotate score stays in use.

The scorecard now emits exact counts for T wins, plants, T wins after a plant and T wins without a plant. The trace records bomb and defender coordinates and includes releases on the round-ending tick. The first formatter edit referenced counts before they were returned from the sample summary. The corrected CLI emitted one plant and one trace record in the seed 101 two-round smoke run, including the per-seed result.

The post-plant case in `fpsLiveTactics.test.mjs` now compares the same decisions with and without an expired contact and with a sustained defuse sound at both sites over three seeds. It checks walkability and quiet hold sightlines. Ignoring the sound inside the post-plant decision made the test fail at the distance response check. The reverted simulation matched the recorded source hash.

A separate browser timing capture reused the profile with the other game and Docker idle. Over 944 steps, mean time was 2.89 ms, median 1.10 ms, p95 12.50 ms and p99 24.90 ms. Twenty-eight steps (2.97%) exceeded 16 ms and the maximum was 103.7 ms. This was a short software-rendered Chrome run covering 30.9 s of simulated time, with time sampled through the live browser's step calls.

The position-danger caches shared results between origins 2 cm apart on opposite sides of a nearest-node boundary. The distance field, point danger and hold survey now key the complete threat origin, including its floor. The point cell uses its canonical floor. The new strict test checks both query orders and fails when any of the three old keys is restored individually. For the current attacker spawn, every one of Fontessa's 1,223 nodes scored identically before and after the fix in both stances, and both generated hold pools matched exactly.

Two baseline retake utility failures had different causes. The arc test reconstructed a flash from the centre of the player after the planner had selected a different pop point. In the actual release, the automatic pop was on the near side of B screen at 6.99 m elevation with a clear line to the target's eye. The strict arc fixture now supplies the pop point and measures the released flash, HE and incendiary beyond the screen. It failed when the aim was redirected and when idle weapon draw incorrectly blocked utility setup. The decision test had required four specific grenades from a single fixture. It now checks that lawful reports raise retake utility, distant gunfire can create a useful HE or flash, and a CT cannot flash without legal evidence or during a teammate's stick in the fixture. Denying the retake report and removing the active-defuse protections each failed the test.

The entry support experiment fed the entry's existing wait score with the trader's actual route and gun readiness. In the first 24 rounds, plants moved from 12 to 15, CT trades from 7.8% to 10.9%, and eight-pillar from 86.7 to 88.9. In the held-out 48, plants moved from 12 to 11, CT trades from 11.0% to 15.2%, and eight-pillar from 85.5 to 86.2. The pooled rerun used seeds 101 through 2424 in increments of 101, eight rounds each.

| Measure | 192-round control | Entry support experiment |
|---|---:|---:|
| T wins | 60/192 (31.3%) | 57/192 (29.7%) |
| Plants | 48/192 (25.0%) | 49/192 (25.5%) |
| T wins after a plant | 36/48 (75.0%) | 34/49 (69.4%) |
| T wins without a plant | 24/144 (16.7%) | 23/143 (16.1%) |

The candidate's post-plant conversion was 74.1% in the first 96 rounds and 63.6% in the second. Early CT presence was 8.2% pooled, median flash-to-entry 1.0 s, and median first-to-third entry spread 7.2 s. The candidate missed both win bands and stays outside the match engine. A standalone unreachable-follow change also matched every reported play metric over 48 holdout rounds, and the trace found no attempted unreachable follow in the inspected games. Further work on overall balance needs a reproducible increase in T wins before the plant or in plant opportunities.

The regenerated decision inventory flags 269 assertions in 63 files and 144 map-point references. These are review candidates, including strict assertions and properties, so the count is broader than the earlier manually identified pins.

The final game suite passed 986 of 1,013 tests, with 17 failures and 10 skips. Every failed name was present in the 21-failure control. The three repaired fixtures passed, the shared-run timing test passed on this run, and the new cache regression passed. The quiet-angle, site-hold, rotation-arrival, landing, post-round equipment and camera tests passed. The root build, separate Web TypeScript check, worker build and worker syntax check passed. The traced two-round run after the cache correction matched the control's exact win and plant counts.
