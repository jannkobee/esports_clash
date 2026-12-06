# Adaptation, map awareness and bot-chosen movement (3 December 2026)

## Requests

1. Polish the human-like CS simulation beyond the existing 8-pillar scorecard while respecting each player's attributes.
2. A suspected bug kept CTs from rotating and from using the whole map.
3. Ts kept fighting at a numbers disadvantage without adjusting.
4. Mid-task: "All should be bots choices, not hard coded or scripted, also the movements." The owner named the repeated mid-bridge jump as scripted. This is now a standing rule in `AGENTS.md`.

## Baseline

HEAD `81dd47b`, Fontessa (Spillway stays disabled). The 64-round comparisons use 8 seeds (101–808) × 8 rounds. HEAD's measurement used the same runner, copied into a clean worktree, so its numbers are comparable. The full suite on HEAD: 952 tests, 912 pass, 30 fail, 10 skipped. Those 30 failure names are the comparison list.

Diagnostics before any change (3–4 seeds):

- **CT rotation lock.** `fallenDefenseSite()` counted every CT corpse for the whole round and only counted defenders whose *assigned* home was that site. `callFallenSiteRotation()` re-issued the call and made `reassessTacticalOpportunity()` return early. After two early deaths on a site, the CT caller made no other call for the rest of the pre-plant round. In one traced round, Ts took B while both CT responders sat at A on "Lost 2 on A — rotate together".
- **CT map use.** CTs were in connectors or forward lanes for 0–3% of pre-plant time. Assigned map-control jobs won only 13% of early position choices, because the ranker charged their walk although the team had already priced it.
- **Man-down Ts.** The T caller had no manpower term and no save option before the plant. At two or more down, the T call was "none" or "recheck" 74% of the time and the players' decision mix matched even rounds.
- **Attributes.** Over 40 players, Entry (opening-duel wins ρ −0.12), Utility (success ρ −0.01) and Positioning (survival ρ 0.11) did not show in their stats. The scorecard runner gives every card the same stats, so nothing measured this.

## Changes

### Scorecard: two optional pillars (`fpsCs2Scoring.ts`, `scripts/score-cs2-realism.mjs`)

They are appended after the eight existing pillars, whose indices and weights are unchanged. The runner prints 9/10-, 8- and 7-pillar overalls.

- **Adaptation & Map Awareness:**
  - `ctRotationResponsePct`: CTs more than 30 m of walkable route from a site the Ts commit to (≥2 within 16 m) that close at least 4 m of route within 5 s, the plant included.
  - `ctStaleCallLockPct`: CT rotate/reinforce calls aimed at a site the Ts are not at while they commit elsewhere.
  - `ctEarlyMapPresencePct`: CT-seconds in the first 25 s nearer a non-site control anchor than a site or spawn.
  - `manDownIsolatedDeathPct`: deaths at two or more down before the plant with no teammate within 12 m, counting only deaths where a teammate was alive.
  - `manDownLostRoundSavePct`.
  - Metrics without samples are omitted.
- **Player Identity Fidelity:** Spearman ρ (`cs2SpearmanRho`) between each attribute and its stat over all players.
  - Rifling: rifle HS% and time to damage.
  - Sniping: sniper hit rate.
  - Entry: opening-duel win rate.
  - Utility: grenade success and impact.
  - Positioning: survival and KAST.
  - Run it with `--fidelity`, adding seeds with `--fidelity-seeds`.

### CT rotations (`fpsLiveSimulation.ts`)

- A site's losses decay (`LIVE_FALLEN_SITE_MEMORY_SECONDS` = 22 s e-folding).
- Any living defender within 24 m holds the site, whatever its assignment.
- Fresher, stronger evidence on the other site lets the full evaluator decide instead of the fallen-site call pre-empting it.

### CT map use (`fpsLiveSimulation.ts`, `fpsLiveTacticalMind.ts`)

- `rankLiveTacticalPlays` takes `committedTravel(play)`, a 0..1 share of a play's walk the team already priced. That share is not charged again; exposure, forecast pressure, congestion and the clock still are.
  - A called response is 1.
  - A map-control job is weighted by how well teammates still cover the player's home site.
- The home-site pull for the assigned job is released by `(.45 + .45 × forwardPositioning) × coverage`. The last defender on a site keeps the whole pull. This preserves `fpsFontessaMidroundAndBridge20261130` test 3; a first version without the coverage factor broke it.

### Man-down Ts (`fpsLiveOpportunities.ts`, `fpsLiveSidePriorities.ts`, `fpsLiveSimulation.ts`)

- `liveOutnumbered(alive, enemies)` is 0 when even and rises toward 1 using Lanchester's square law.
- **Caller.**
  - Contact and split cost more when outnumbered, scaled by the caller's `riskCalling` and aggression.
  - An execute gains `outnumbered × structure × .35`.
  - A scattered team values a regroup, scaled by `regroupPreference`.
  - Regrouping alone is ineligible.
- **T save option.** `evaluateAttackVsSaveEV` weighs:
  - Lanchester odds,
  - the clock after carrier travel and the plant,
  - utility,
  - gear (`gearValueRatio`, now passed for T before the plant),
  - stakes (pistol, half end, match point),
  - economy,
  - the caller's `saveCalling`.

  The save pull grows as the clock runs down (`earlyRound` term). Without it, saves came at 85–100 s in 1v2 and 2v3 rounds and plants fell from 48% to 34%. A save maps to a radioed hold call. Players read it through the existing `save:` path (`evaluateActionSaveValue` has an attacker branch).
- **Players.** Being outnumbered lowers `pressure` by `.4 × caution` and raises `coordinate` by `.3 × caution`, where `caution = outnumbered × (1.2 − .8 × outnumberedRisk)`, applied only while a teammate is alive.
  - It deliberately does not raise `prepare`: extra static holding while outnumbered tripled stares into smokes in the seeded hold audit.
  - Alone there is nobody to play with, so the clock, carrier and save choices decide.

### Bot-chosen locations and movement (owner rule)

- **Save spots** (`chooseSaveSpot`): nav-graph nodes outside the danger radius.
  - Scored by route time and exposure, lawful threat (known enemy positions), forecast pressure, spacing from teammates' save spots and, for attackers, depth from both sites.
  - A CT saving after the plant also values a sightline onto a forecast pocket.
  - This replaces the authored staging, hold and spawn pool and the authored exit-lane list.
- **Regroup point** (`chooseRegroupPoint`): the caller picks a nav-graph node near the carrier, or near the team when the device is dropped. It is scored by team gathering time, lawful threat, forecast pressure and orientation to the next site. This replaces the authored `rally` lookup in `regroupGoal`.
- **Ledge drops** (`chooseLedgeDrop`): the authored drop list (`LIVE_ELEVATION_DROPS`, Spillway's `elevationDrops`, the `LiveElevationDrop` type, the viewer overlay) is deleted.
  - A grounded, moving bot (re-scanned every 0.3 s) looks off the edge along its goal and next path point (±0.6, ±1.2 rad) at 1.8/2.6/3.4 m.
  - It resolves the landing with `terrain.floorAt` and an existing level (`levelAllowed`, walkable, not river or fire).
  - The landing must have standing room: no existing higher deck over the body's footprint and no overlapping solid.
  - The traversal's own clearance rule must hold: solids up to `curH + 1.05` are climbed over, nothing taller is crossed.
  - The landing must be a drop of 0.75–3.6 m.
  - The saving in walkable route time, less forecast pressure at the landing, feeds `botJumpValue`, so jump tendency, noise, exposure and skill still decide.
  - A bot with no path whose goal has no walkable route from where it stands (a raised exhibition platform at x 31, z −18 that the nav graph does not leave) looks off every edge and takes any landing with a route on.
    - Before this, a lone T carrier stood there until time ran out in two of eight exhibition rounds.
    - A path-less bot holding at its own goal, or one following a path, never jumps on that basis (Pro Regression 4's smoke-fade check).
  - Result: crossing the mid bridge to a street goal never drops in either direction; a canal-bank goal does. Eight of the ten former authored drops are rediscovered wherever they shorten a route. The two market-gallery drops with 10–14 m walks are not taken, because they save nothing.

- **Exhibition runtime.** The browser runs the exhibition map. Eight live rounds there (seeds 101 and 202) end with no time-outs, 8 ledge drops, 4 save calls and 3 regroup calls. HEAD's same rounds had 15 scripted drops.

### Attributes in execution (mean-preserving at an average rating)

- **Entry** (`computeLiveAnticipationReadiness`, `peekingSkill`): a player's readiness when swinging an angle themselves is `0.18 × (0.45 + 1.1 × peeking)`. Contact that information places in the crosshair keeps 0.18 for everyone.
- **Positioning** (`rankLiveTacticalPlays`, `positioning`): weights on exposure to forecast pockets and route exposure move by `(positioning − .5) × .5` and `× .06`.
- Utility already scales release error (high-rated players 0.36 m vs 0.68 m in a 30-player probe). Success is dominated by situation and choice, so it was not changed.

### Hold angles (`preAim`)

- A smoked hold candidate now costs `.88 + .55 × (1 − intel strength)`, so a smoke is watched only with reason to expect someone behind it.
- In pooled 8-seed audits before the final changes, smoked-hold stares fell from 2.4% to 1.8% (stats-72 fixture) and from 1.8% to 1.1% (stats-74 fixture); final-snapshot figures are under Results.
- What remains are `contact`-focus aims at lawfully reported enemies behind smoke, which is legitimate.
- `fpsHoldAngleQuality20261202` test 4 now pools seeds 101 and 202 with unchanged thresholds.
  - One seed's four rounds swung from 0% to 5.8% on unrelated changes: disabling any one of five independent features flipped it.
  - The pooled test still fails on the original route-focus deadlock (111/1,249 locked holders).

## Results

Fontessa, 64 rounds (seeds 101–808 × 8). HEAD and the final snapshot use the same runner; the source checksum was stable during the run.

| Scorecard | HEAD `81dd47b` | Final |
|---|---:|---:|
| All pillars (10) | 80.2 | **84.7** |
| 8-pillar / legacy 7-pillar | 86.1 / 84.4 | **88.5 / 87.2** |
| Side & Round Balance | 69.7 | 85.7 |
| Post-Plant & Objectives | 84.0 | 82.0 |
| Trading, KAST & Cohesion | 79.6 | 79.0 |
| Economy & Retake/Save EV | 98.0 | 100.0 |
| Gunplay & Engagements | 100.0 | 92.4 |
| Utility Usage, Impact & Safety | 80.0 | 84.0 |
| Movement, Traffic & Stability | 80.0 | 88.0 |
| Tactical Thinking, Spacing & Macro | 98.0 | 97.7 |
| Adaptation & Map Awareness | 39.8 | **60.2** |
| Player Identity Fidelity | 74.4 | 79.6 |

| Metric | HEAD | Final |
|---|---:|---:|
| CT stale call lock | 20.4% (161/789) | **0.9%** (6/646) |
| CT rotation response (≥4 m of route in 5 s) | 24.1% (7/29) | **34.4%** (11/32) |
| T win / plant rate / post-plant T win | 26.6% / 48.4% / 51.6% | 37.5% / 40.6% / 73.1% |
| Man-down isolated deaths (teammate alive) | 54.6% (24/44) | 59.6% (28/47) |
| Lost man-down rounds with a T saved | 3.3% (1/30) | 6.5% (2/31) |
| Early CT forward presence | 8.3% | 6.6% |
| Headshot kills | 39.6% | 28.6% |
| Stuck episodes / team kills | 0 / 4 | 0 / 3 |
| Fidelity ρ Rifling / Sniping / Entry / Utility / Positioning | .39 / .29 / .13 / .11 / .03 | .44 / .60 / .13 / .18 / .07 |

Noise at 64 rounds is large. Across five runs of intermediate snapshots, plant rate ranged 34–52%, man-down lost-round saves 6–31% (about 30 rounds per run), and fidelity for Sniping and Utility moved ±0.3. The lock removal, the rotation response and the balance gain held in every run.

Pooled hold audit (8 seeds × 4 rounds, holders not in a duel) on the final snapshot, stares into smoke while an open angle exists:
- stats-72 fixture: HEAD 2.4% → 1.3%;
- stats-74 fixture: HEAD 1.8% → 1.7%.

Close-wall stares and focus through walls are unchanged (2.7–3.9%).

## Tests

- `src/fpsAdaptationAndChoice20261203.test.mjs`: 9/9. Each test was confirmed failing on a deliberate break of its code (9/9).
- Full `npm run check:game` on the final snapshot: 961 tests, 921 pass, 30 fail, 10 skipped. The 30 failures are HEAD's 30 by name, with no new failures and none fixed. They were not investigated in this pass.
- `npm run build` and `node scripts/build-worker-engine.mjs` with `node --check` pass.
- Headless Chrome on the running dev server: the live 3D Fontessa broadcast starts with no uncaught exceptions or console errors. Software GL only reached round 1's buy phase in 47 s, so live play was covered on the exhibition runtime in Node instead (above).
- Updated fixtures:
  - `fpsProTacticsRegression` (window coordinates instead of the deleted list),
  - `fpsRoleInteraction20261117` (window fixture),
  - `fpsHoldAngleQuality20261202` test 4 (two seeds, same thresholds).

## Limits and follow-ups

- **About 127 authored-point references remain in `fpsLiveSimulation.ts`** (site `entries` 38, `holds` 26, mid `control` 12, `window` 9, `splits` 8, `underpass` 6, `staging` 6, `retakeEntrances` 6, `retakeStaging` 5, others). Some are destinations (defense holds, executes, post-plant), others look targets (`preAim` candidates). Converting them is the next step of the owner rule.
- The exhibition map's `jumpShortcuts` (market crate climb, customs stair-rail vault) are already a per-bot route-saving choice. Their start points are authored and their landings are the physical crate tops.
- Fidelity for Sniping and Utility is noisy at 80 players (few snipers), and Positioning shows only weakly.
- **Headshot kills fell** (HEAD 39.6% → 28.6% at 64 rounds). It is concentrated in pistol (41% → 17%) and sniper kills, with the same pistol kill counts.
  - A four-seed bisect (about 40 pistol kills per run, ±7 points) recovered part of the gap by disabling any of the drop, map-control, Entry or Positioning changes. No single change accounts for it.
  - This points to changed fight locations rather than aim mechanics, but it is unresolved and costs the Gunplay pillar about 8 points.
- Early CT forward presence did not rise (8.3% → 6.6%). Map-control jobs are taken more often (26% vs 13% of early choices), but only while teammates cover the site.
- **Man-down Ts.** The caller now regroups and saves, but isolated deaths with a teammate alive did not improve at 64 rounds, and the final save share is low (6.5%). It was 19–31% in earlier runs while lone players still had the play-together pull, which kept them from walking into defenders but also stalled pistol-round carriers until time ran out.
- Spillway is untested (disabled). No browser or GPU review was done in this pass.
- A parallel session's avatar-cleanup commit `5c373e4` swept in this pass's in-progress files. The rest of this pass is in the working tree.

## Pass 2 (later on 3 December 2026): bot-chosen aim point, animation fit, team execution pillar

### Requests

1. "Remove the hardcoded bots not trying for headshots, bodyshots, maybe just let them choose what to hit or try."
2. Do the open items of pass 1 (headshot drop, man-down Ts, CT map control, the hold-angle test change).
3. Crab walking and crouch walking look broken; a crouch-jump leaves the weapon behind the body; big guns pass through both models.
4. A new pillar for team execution and set pieces, related to playbooks.
5. Owner rule for this and later sessions: tests stay strict for physics, rendering and game rules; bot decisions are tested as properties (direction, invariants, multi-seed bands), never pinned. It is in `AGENTS.md` and in memory.
6. Mid-pass: "add a grade or something that will reward bots for headshot kills". A plan was proposed (below) and is waiting for the owner's OK.

### Aim point is the shooter's choice (`fpsLiveGunplay.ts`, `fpsLiveSimulation.ts`)

- `liveAimZone` and its `HEAD_REACH` table are deleted. That rule sent players above 0.6 precision to the head out to a fixed weapon range and everyone else to the collar or chest.
- `chooseLiveAimPoint` scores the head, collar and chest by expected seconds to the kill:
  - hit chances from the shooter's own error at the trigger (`liveAimSteadiness` under pressure, the gun's current spread, lag on a strafing target, a running spray's residual);
  - the weapon's real damage (headshot multiplier, armour, range falloff, pellets) against the health the shooter saw itself take off;
  - a Fitts-style settling time, weighed by `tapPreference` and `triggerPatience`.
- **Calibrated against the engine** (the first version was not; see the new `AGENTS.md` rule):
  - The first version assumed rectangle hit volumes and a hand error capped by the trigger window. In play it sent 55–70% of rifle shots to the collar, where they hit 20–25% of the time against 36–44% for chest aims. Rifling's link to rifle headshots reversed (ρ +0.36 → −0.21 over 120 players).
  - Measured in seeded duels: the crosshair error at the shot matches `steadiness` within ~20% (still target 6.0 mrad low band, 3.7 mrad high band), and lag on a strafing target is ~0.09 s at every skill (`LIVE_TRACKING_LAG`).
  - `fire()`'s spread block moved unchanged into `shotSpread()`, which the choice also reads (weapon, movement, stance, settling, bloom). It draws no random numbers, so shots are unchanged.
  - `liveAimRegionHit` integrates the error over the trace's own volumes: the head ellipsoid above what covers its base (the neck standing, the chest crouched), the standing neck, chest and abdomen widened by how side-on the target stands, and both legs. It matches 12,000 traced rays within ±0.011 in every tested case.
- **Result.** Skill now sets how far out a shooter keeps going for the head. Against a walking target, an M4A1-S keeps the head to 4 m at 0.2 precision, 8 m at 0.5 and 16 m at 0.95; an AK to 12 m and 16 m. The collar is never the best point with the real hitbox. Beyond about 20 m the chest is the faster kill for everyone, because first-shot error at 35–45 m is ~25 cm rms against an 18 cm wide head, so headshot kills fall (results below).
- **Rule bug fixed.** `allyBlockingShot()` traced the line to the target's head whatever point the shooter chose. A chest-height shot could pass through a crouched teammate the head line clears; it now traces the chosen line.

### CT map control (`fpsLiveSimulation.ts`)

- The home-site release for a map-control job uses `guardIntent`: how strongly teammates' goals (not their current positions) cover the home site. With pass 1's position-based `coverage`, forward jobs were released only after teammates had already walked home.
- A/B on the same 96 rounds against pass 1's term: rotation response 47.8% vs 40.8%, stale-call lock 0.07% vs 1.37%, early forward presence 8.3% vs 7.6%, Adaptation pillar equal. A 9.4% stale lock seen earlier in this pass came from the uncalibrated aim changing fights, not from this term.

### Crouched gait, crouch-jump hold and long guns (`fpsOperativeGait.ts`, `fpsOperativeRig.ts`, `fpsLiveViewer.ts`)

- **Crouched gait.** Shorter crouched and sideways strides, a wider crouched side-step stance and the swing foot turned out, so knees and boots stay on their own side through strafe reversals.
- **Crouch-jump.** The upper body follows a smoothed `torsoCrouch` that straightens in the air while the legs tuck, and the gun's height follows the right shoulder (`airShoulderLift`). Before, the gun stayed at crouched height while the body rose and the hands left it.
- **Long guns.** `bakeOperativeTorsoFront` bakes each model's chest and vest depth (skinned Body and Gear vertices, in the chest joint's bind space); `torsoClearance` moves a long gun forward just enough to clear it each frame, and the right elbow points out for long guns.

| Measured on the real CT/T rigs | HEAD | Now |
|---|---:|---:|
| Closest knees, crouched side-step | 60 mm | 188 mm |
| Gun-to-shoulder height change, crouch-jump | 517 mm | 7 mm |
| Farthest hand from the gun in the air | 252–257 mm | 128–129 mm |
| Deepest gun point inside chest or vest (AK, M4, MP9, AWP; standing and crouch-walking) | 23–48 mm | 0–10 mm |

### Team Execution & Set Pieces pillar (`fpsCs2Scoring.ts`, `scripts/score-cs2-realism.mjs`)

- An optional eleventh pillar after Identity Fidelity. When execution metrics are available, six weight points move from Gunplay to Team Execution & Set Pieces. With eight core pillars, the pre-normalization weights are 7 points for Gunplay and 18 for Set Pieces. The comparable 7- and 8-pillar overalls retain their original weights. The CLI reports the applied weights in text and JSON. Checks were skipped at the owner's request.
- Per round: a T execute call followed by an entry (within 8 m of the site) or a plant counts as an execute.
  - `executeUtilityPct`: T utility within 20 m of the site before the first entry (benchmark 60–100%, estimate).
  - `flashToEntryMs`: flash detonation to the next entry within 3 s (0–900 ms, estimate).
  - `entrySpreadSec`: first to third entry (0.4–3.5 s, estimate).
  - `executeToPlantPct` (50–85%, estimate).
  - `playbookFidelityPct` from `sim.lastPlaybookEvaluations` (55–100%).
  - `ctRetakeUtilityPct`: CT utility within 18 m of the device before the first CT reaches 8 m, with two or more CTs alive at the plant (50–100%, estimate).

#### Take and retake coordination and route variety

The scorecard records the first wave of players crossing onto a site, up to three seconds after the first arrival. A coordinated wave has at least two arrivals, effective utility on the approach before arrival, and either nearby teammate line-of-sight coverage or arrivals through two distinct entrances. Planting at the called site and defusing the device are reported separately. The take sample requires a team execute call with at least two attackers, followed by a site entry or a plant at the called site. The retake sample requires two defenders at the plant and subsequent site entry or a defuse attempt, so saving alone contributes no retake sample.

Entrance candidates come from the map's discovered corridors and walkable routes. Routes that share the final approach near the entry boundary are grouped. The runner matches observed crossings to those entrance groups, including height and movement clearance, and reports attempts with unmatched arrivals. Multi-entrance rates use resolved attempts on sites with multiple mapped entrances. Route variety compares entrance combinations across pairs of resolved rounds for the same site and side after at least three observations. The new benchmark bands are design targets.

The scorecard provides raw counts and entrance combinations in text and JSON, and pools observations before computing rates. Pass `--exhibition` to score the Exhibition layout on Fontessa. Checks were skipped as approved.

### Tests

- Rewritten as properties: the `liveAimZone` pins in `fpsLiveGunplay`, `fpsGunplayUpgrade20261122`, `fpsGunplayAimGameplayPolish20261120` and `fpsOperativeHitbox` (grid shares by damage, range, health, spray and precision), and tests 4 and 6 of `fpsAdaptationAndChoice20261203` (save and regroup directions; a drop invariant over sampled goals from three ledges). Each fails on a deliberate break.
  - The moving-target margin is now 0.05: the calibrated gap is 0.07, and 0.01 with steadiness made independent of precision.
- New strict tests:
  - `fpsAnimationFit20261203` (3): crouched strafe knees and boots, crouch-jump hands and shoulder, long guns outside the body on both models. All fail on HEAD.
  - `fpsOperativeHitbox`: the aim model against traced rays (fails with the head visible down to its base, or without legs), and a teammate in the chosen line of fire blocks the shot (fails with the head-only line).
- **Inventory of decision pins** still to convert: about 106 assertions in 38 files, led by `fpsLiveTactics` (12), `fpsLiveOpportunityScenarios` (10), `fpsLiveUtilityDecisions` (9), `fpsLiveDecisionPolish`, `fpsLiveBrain` and `fpsHumanAiDecisions20261122` (6 each). Most of the 30 tests that also fail on HEAD are among them.

### Results (pass 2)

Fontessa, 96 rounds (seeds 101–1212 × 8), with the runner's `--fidelity` rows (120 players). HEAD is `5c373e4`, which already holds part of pass 1 and the old aim rule. A second sample on new seeds (1313–2424) is in brackets. Run-to-run divergence is large at this size: on the same seeds, code variants that barely differ moved T wins between 26% and 52%, and CT rotation response between 30% and 48%.

| | HEAD `5c373e4` | Final [new seeds] |
|---|---:|---:|
| All pillars | 84.2 | 81.6 [82.4] |
| 8-pillar / legacy 7-pillar | 86.1 / 84.6 | 85.5 / 83.6 [87.9 / 87.0] |
| Gunplay & Engagements | 97.6 | 90.2 [86.2] |
| Adaptation & Map Awareness | 74.8 | 79.6 [69.2] |
| Player Identity Fidelity | 77.8 | 65.2 [70.6] |
| Team Execution & Set Pieces | n/a | 67.3 [62.8] |
| T win / plant rate | 33.3% / 39.6% | 26.0% / 37.5% [37.5% / 44.8%] |
| Headshot kills | 33.5% | 25.7% [22.2%] |
| Rifling ρ with rifle head share of hits | +0.36 | −0.08 [−0.08] |
| Fidelity ρ Rifling / Sniping / Entry / Utility / Positioning | .45 / .71 / .27 / .16 / −.09 | .16 / .47 / .06 / .08 / .04 [.25 / .51 / .00 / .03 / .19] |
| CT rotation response / stale-call lock / early forward presence | 45.0% / 0.9% / 9.7% | 33.3% / 1.6% / 10.6% [30.2% / 4.1% / 8.5%] |
| Man-down isolated deaths / lost rounds with a save | 75.3% / 39.6% | 56.7% / 26.0% [51.6% / 13.0%] |
| Executes with utility first / execute-to-plant / playbook fidelity | n/a | 30.4% / 78.3% / 73.3% [50.0% / 79.6% / 73.7%] |
| Stuck episodes / team kills | 12 / 1 | 0 / 3 [16 / 0] |
| Step p50 | 0.79 ms | 0.79 ms [1.01 ms] |

- The team-kill fix, A/B on the new seeds: T win 33.3% → 37.5%, team kills 1 → 0. The chosen line is blocked in 0.8% of T checks against 0.7% on the head line (0.6% for CTs on both).
- Stuck episodes on the new seeds appear with and without the fix (11 vs 16); HEAD had 12 on the first seeds.

Checks on the final source:
- `npm run check:game`: 966 tests, 926 pass, 30 fail, 10 skipped. The 30 failures are HEAD's 30 by name; the two new tests account for the higher count.
- Aim and hitbox files 38/38 before the line-of-fire test was added; `fpsAnimationFit20261203` 3/3; `fpsAdaptationAndChoice20261203` 9/9.
- `npm run build`, `node scripts/build-worker-engine.mjs` and `node --check dist-worker/fps-engine.mjs` pass.
- Poses were reviewed in headless Chrome captures of the dev server (crouch walk, crab walk, crouch-jump, MP9 hold) and measured on the real rigs in NullEngine; no GPU review.

### Limits and follow-ups (pass 2)

- **Headshot kills are below the pro band (22–26% vs 36–56%).** An honest choice aims at the chest beyond about 20 m because this game's rifles miss heads at range: first-shot error at 35–45 m is ~25 cm rms, mostly weapon spread (AK 0.0135 rad, triangular), against an 18 cm wide head. The old rule and the uncalibrated model got more headshots only by sending players at a head they usually miss. Raising first-shot accuracy is a gunplay physics change for the owner to decide; honest bots would then aim at the head further out on their own.
- **Identity fidelity fell (77.8 → 65–71).** The old rule was the main way Rifling set headshot rates. Rifling still shows in time to damage (ρ .40–.58), but not in head share, because hand error is a small part of shot error at range. Entry's link to opening duels fell with it (ρ .27 → .00–.06).
- **Headshot reward (owner request, waiting for OK).** Proposed: each bot keeps a bounded record of its own shots per aim zone and range (hits, kills, headshot kills, time to kill) and blends it into the expected time to kill, so a bot that lands heads keeps choosing them. Within a match first; persisting it through the mechanics learner would be an additive optional field, frozen in official matches. A reward learned from results alone will not raise headshots at long range while the guns miss heads there.
- Negev and Nova: the right forearm still overlaps the stock by 23–29 mm (the test measures the gun against chest and vest, not forearms).
- About 106 decision-pinning assertions in 38 files are still to convert (list above).
- The execution benchmarks other than playbook fidelity are estimates. Flash-to-entry (1.3–2.0 s) and entry spread (7–8 s) sit outside their bands.
- Man-down saves and isolated deaths, CT rotation response and side balance are within run-to-run noise at 96 rounds.
- Spillway untested (disabled).

## Phase 1 (3 December 2026) — weapon accuracy and the shooter's estimate

### Measurement baseline

The pre-change source was clean at `8fe9702c3e897a989ff71bbd5b6e97d7519771f7`. Fontessa ran for eight rounds per seed, with multiples of 101 from 101 to 1212 (A) and 1313 to 2424 (B). The original scorecard ran each block separately, with `--fidelity --fidelity-seeds= --json`. A reproduced 25.68% headshot kills, 90.2 Gunplay and 85.5 eight-pillar. B reproduced 22.22%, 86.2 and 87.9. Stuck episodes were 0 and 16.

### CS2 reference and model units

The extracted game file has SHA-256 `cc04aa26fd8d4a34119df7c4b7f4f29c7ebe0c7862ce78e0a2a753642502ba0a`. The table below gives the actual `m_flInaccuracyStand`, `m_flSpread`, `m_flInaccuracyCrouch`, `m_flInaccuracyMove`, `m_flInaccuracyJump` and `m_flInaccuracyJumpInitial` fields in **mm of radial displacement per metre**. Multiply the stored slopes by 1,000 for this table. The angular radius is `atan(slope)`. Movement and jump columns are game parameters, not final cones at every speed or at every instant of a jump. The separate `m_flInaccuracyJumpApex` is 331.55 for the Deagle and zero for the other listed CS2 weapons. [Valve weapon data at the pinned tracking revision](https://github.com/SteamTracking/GameTracking-CS2/blob/04d3e4a67ac60168d0e79594c69a2116bb3b7278/game/csgo/pak01_dir/scripts/weapons.vdata) · [Suppressed, scoped and primary modes cross-checked against SlothSquadron's weapon spreadsheet](https://docs.google.com/spreadsheets/d/11tDzUNBq9zIX6_9Rel__fdAUezAQzSnh5AVYzCP060c/htmlview/sheet?gid=0&headers=true)

| Weapon and mode | Standing | Spread | Crouched | Move | Jump | Jump initial |
|---|---:|---:|---:|---:|---:|---:|
| AK-47 | 6.41 | 0.60 | 4.81 | 175.06 | 140.76 | 100.94 |
| M4A1-S, suppressed | 4.90 | 0.50 | 4.10 | 122.00 | 99.70 | 96.77 |
| Ardent AR-4, fictional generic rifle | 5.60 fitted | 0.55 proxy | — | — | — | — |
| USP-S, suppressed | 4.90 | 1.50 | 3.68 | 13.87 | 94.48 | 96.60 |
| Glock, semi-auto | 5.60 | 2.00 | 4.20 | 10.00 | 87.87 | 96.62 |
| Desert Eagle, primary | 4.20 | 2.00 | 2.18 | 48.10 | 40.55 | 548.82 |
| CZ75-Auto | 10.43 | 3.00 | 7.60 | 13.41 | 92.96 | 96.62 |
| MP9 | 9.00 | 0.60 | 8.00 | 29.04 | 50.00 | 37.28 |
| MAC-10 | 13.30 | 0.60 | 9.98 | 13.99 | 33.30 | 34.99 |
| Nova | 7.00 | 40.00 | 5.25 | 36.75 | 126.31 | 109.70 |
| MAG-7 | 7.00 | 40.00 | 5.25 | 15.99 | 50.09 | 52.64 |
| Negev | 10.17 | 2.00 | 7.63 | 159.14 | 292.23 | 116.29 |
| SSG 08, scoped | 3.00 | 0.23 | 2.80 | 123.45 | 5.72 | 208.72 |
| SSG 08, unscoped | 31.70 | 0.28 | 23.78 | 123.45 | 5.72 | 208.72 |
| AWP, scoped | 2.00 | 0.20 | 1.50 | 176.48 | 133.83 | 172.86 |
| AWP, unscoped | 80.80 | 0.20 | 60.60 | 176.48 | 133.83 | 172.86 |

The observed CS2 accuracy boundary is circular, with maximum slope equal to standing inaccuracy plus intrinsic spread. The implementation uses two independent vectors, each with a uniform azimuth and a radius uniform from zero to its own maximum. Their per-axis variance is `(standing² + intrinsic²) / 6`. This density and the Negev opening radius transform are supported by the earlier Counter-Strike firing implementation. The current CS2 data verifies the bounds. An exact seed-by-seed match against a current CS2 binary was unavailable. The game's existing single traced shotgun ray and range-weighted pellet damage are retained. [CS2 controlled impact observation](https://www.reddit.com/r/GlobalOffensive/comments/1wtfj48/cs2s_weapon_debug_spread_show_circle_is_too_large/) · [Earlier engine sampling law](https://github.com/perilouswithadollarsign/cstrike15_src/blob/master/game/shared/cstrike15/fx_cs_shared.cpp)

The Ardent has no CS2 entry. Its reference is the equally weighted head-hit curve of the AK and silenced M4 in this game's traced standing hitbox. The measured targets at 10/20/30/40 m were 100.0/86.7/58.5/43.7%. Holding intrinsic spread at the midpoint of the two weapons and fitting standing inaccuracy gave 100.0/87.6/58.0/43.3%, versus 80.4/31.6/16.1/9.7% originally. Each rate used 30,000 seeded, mechanically settled rays with the crosshair centred on the head. These rates exclude hand error.

### Phase 1 verification (5 December 2026)

Both original 96-round scorecards reproduced every deterministic metric with the prototype observers installed. Only wall-clock timing was excluded from that comparison. The 192-round figures pool raw counts and observations before scoring.

| Measure | A before → after | B before → after | Pooled before → after |
|---|---:|---:|---:|
| hsKillPct | 25.68 → 43.27 | 22.22 → 40.77 | 23.93 → 42.05 |
| gunplay | 90.20 → 100.00 | 86.20 → 100.00 | 88.60 → 100.00 |
| eightPillarOverall | 85.50 → 90.10 | 87.90 → 86.90 | 85.00 → 88.40 |
| identity | 65.20 → 70.60 | 70.60 → 55.00 | 68.00 → 60.60 |
| execution | 67.30 → 67.80 | 62.80 → 66.30 | 64.80 → 66.50 |
| timeToFirstDamageP50Ms | 433.33 → 400.00 | 400.00 → 366.67 | 433.33 → 400.00 |
| whiffRatePct | 1.15 → 0.65 | 1.02 → 0.59 | 1.08 → 0.62 |
| avgRoundSeconds | 63.60 → 64.59 | 63.56 → 58.72 | 63.58 → 61.66 |
| tTradedPct | 8.59 → 11.53 | 13.37 → 9.90 | 10.91 → 10.69 |
| ctTradedPct | 16.88 → 12.81 | 11.32 → 15.28 | 13.91 → 13.92 |
| tWinPct | 26.04 → 36.46 | 37.50 → 28.12 | 31.77 → 32.29 |
| stuckEpisodes | 0.00 → 3.00 | 16.00 → 0.00 | 16.00 → 3.00 |
| stepMsP50 | 0.82 → 0.56 | 0.80 → 0.52 | 0.81 → 0.54 |

Mean paired change in the per-seed eight-pillar score +2.21, 95% paired-seed bootstrap interval [-1.08, +5.68]. Scores for individual seeds and pooled scores have different denominators.

Rifle correlations use the scorecard eligibility threshold of ten rifle hits per player. Terciles retain ties at the upper boundary and divide head hits by all rifle hits in that group. TTK here measures acquisition to lethal shot on the same visible target. Opening counts are firearm kills. Cadence groups successive rifle shots separated by at most 1.55 weapon intervals.

Baseline

```text
A rifle eligible, rho, bins (n heads hits %) 97 -0.084 [(32, 45, 682, 6.6), (34, 76, 758, 10.0), (31, 43, 708, 6.1)]
A TTK ms, n 800.0 584 firearm T openings 29 95
awp shots hits kills head-kills 67 42 42 0
rifles shots hits kills head-kills 6580 2249 420 127
pistol rounds shots hits kills head-kills 1174 457 83 18
A rifle firing strings 1/2-4/5+ 3044 [1119, 1820, 105]
B rifle eligible, rho, bins (n heads hits %) 85 -0.081 [(30, 38, 503, 7.6), (26, 42, 553, 7.6), (29, 45, 742, 6.1)]
B TTK ms, n 733.333 597 firearm T openings 32 96
awp shots hits kills head-kills 98 68 68 1
rifles shots hits kills head-kills 5868 1977 366 108
pistol rounds shots hits kills head-kills 1199 470 86 15
B rifle firing strings 1/2-4/5+ 2793 [1097, 1602, 94]
pool rifle eligible, rho, bins (n heads hits %) 182 -0.081 [(63, 84, 1197, 7.0), (60, 118, 1311, 9.0), (59, 87, 1438, 6.1)]
pool TTK ms, n 766.667 1181 firearm T openings 61 191
awp shots hits kills head-kills 165 110 110 1
rifles shots hits kills head-kills 12448 4226 786 235
pistol rounds shots hits kills head-kills 2373 927 169 33
pool rifle firing strings 1/2-4/5+ 5837 [2216, 3422, 199]
pool band moving spray n handX_rms handY_rms rayRad_p50[in mrad] handAbsXY68 lag sec
0 False 0 846 5.568 5.322 7.71 5.07 2.69 None
0 False 1 758 10.897 13.098 10.815 6.08 7.33 None
0 False 2 71 26.379 29.825 24.503 24.19 20.39 None
0 True 0 500 13.37 6.189 10.524 9.93 2.8 0.108
0 True 1 616 20.768 9.891 13.394 12.53 7.02 0.144
0 True 2 61 50.984 24.421 26.265 23.27 14.43 0.228
1 False 0 1213 4.764 6.472 7.477 3.74 2.01 None
1 False 1 1166 11.058 12.479 9.158 4.24 5.63 None
1 False 2 187 46.283 19.302 16.3 10.34 12.19 None
1 True 0 794 12.405 4.636 9.162 7.56 2.1 0.098
1 True 1 976 20.195 9.752 11.902 9.96 5.16 0.143
1 True 2 153 61.569 18.169 23.05 27.67 11.92 0.224
2 False 0 800 3.046 4.081 7.048 2.47 1.73 None
2 False 1 843 8.439 6.91 8.735 2.9 4.09 None
2 False 2 305 18.605 16.033 12.917 6.69 10.06 None
2 True 0 665 13.718 3.638 9.056 6.61 1.55 0.097
2 True 1 690 17.885 6.628 10.911 9.51 3.61 0.149
2 True 2 193 19.979 11.823 13.249 10.0 6.63 0.139
```

Final

```text
A rifle eligible, rho, bins (n heads hits %) 92 0.275 [(31, 77, 610, 12.6), (31, 83, 595, 13.9), (30, 118, 633, 18.6)]
A TTK ms, n 666.667 621 firearm T openings 32 96
awp shots hits kills head-kills 24 16 16 0
rifles shots hits kills head-kills 5347 1957 445 213
pistol rounds shots hits kills head-kills 1055 409 85 30
A rifle firing strings 1/2-4/5+ 2432 [752, 1604, 76]
B rifle eligible, rho, bins (n heads hits %) 88 0.502 [(29, 47, 512, 9.2), (31, 80, 596, 13.4), (28, 119, 609, 19.5)]
B TTK ms, n 700.0 603 firearm T openings 28 96
awp shots hits kills head-kills 79 62 61 0
rifles shots hits kills head-kills 5125 1856 395 195
pistol rounds shots hits kills head-kills 919 435 82 25
B rifle firing strings 1/2-4/5+ 2385 [769, 1561, 55]
pool rifle eligible, rho, bins (n heads hits %) 180 0.384 [(60, 124, 1122, 11.1), (60, 153, 1138, 13.4), (60, 247, 1295, 19.1)]
pool TTK ms, n 700.0 1224 firearm T openings 60 192
awp shots hits kills head-kills 103 78 77 0
rifles shots hits kills head-kills 10472 3813 840 408
pistol rounds shots hits kills head-kills 1974 844 167 55
pool rifle firing strings 1/2-4/5+ 4817 [1521, 3165, 131]
pool band moving spray n handX_rms handY_rms rayRad_p50[in mrad] handAbsXY68 lag sec
0 False 0 668 5.841 4.354 5.939 4.81 2.74 None
0 False 1 569 9.978 10.234 8.948 5.46 6.62 None
0 False 2 26 58.657 31.334 30.523 37.69 21.95 None
0 True 0 396 13.483 5.408 8.108 9.23 2.73 0.114
0 True 1 456 22.21 9.474 10.819 11.41 6.22 0.14
0 True 2 14 39.104 15.471 32.688 32.39 11.94 0.192
1 False 0 922 5.98 4.308 5.012 3.81 2.13 None
1 False 1 1002 8.736 12.488 7.375 4.44 6.01 None
1 False 2 98 23.938 19.795 14.625 15.59 12.62 None
1 True 0 675 15.025 3.752 7.112 7.82 2.04 0.098
1 True 1 910 20.362 10.555 10.042 10.9 5.33 0.151
1 True 2 72 40.283 22.251 16.231 24.41 11.36 0.183
2 False 0 625 4.6 5.857 4.432 2.7 1.63 None
2 False 1 735 10.091 11.226 6.867 3.38 4.57 None
2 False 2 233 18.031 11.554 11.034 7.8 8.85 None
2 True 0 568 13.958 4.026 7.393 8.1 1.51 0.098
2 True 1 701 22.567 7.208 9.687 11.79 3.82 0.154
2 True 2 205 35.44 9.935 14.935 19.67 6.96 0.216
```

The first fit used 1,490 stationary first-shot rifle observations from block A. A 68th-percentile absolute-error fit gave separate horizontal and vertical scales. The signed median lag on moving targets was 98 ms in A and 101 ms in B. The runtime uses 100 ms applied to observed movement across the sightline. The central error estimates describe the core of the distribution. The tables above also show RMS, which includes large misses.

In a separate 24-round diagnostic, 21/27 stationary first head aims passed a height at least 4 cm below the choice to the hand. A controlled chest-to-head change supplied 1.4124 m for a 1.55 m choice. The new point now goes directly to the existing manual hand solver on a transition. In 90/177 stationary first body aims, the choice used over twice the width present at the actual trigger. A shooter waiting for the existing accuracy rule now forecasts settled spread. Both changes apply across aim zones.

Reproduce from EsportsClash.Web with the following command, replacing SEEDS with the comma-separated multiples of 101 from 101 through 2424. The audit emits individual shot measurements to the indicated file and pooled, block and per-seed scores to standard output.

```text
node --experimental-strip-types scripts/audit-shot-error.mjs --maps=fontessa --seeds=SEEDS --rounds=8 --fidelity --fidelity-seeds= --seed-block=12 --json --shots=shots.ndjson
```

Error-table precision bands are below 0.4, 0.4 to below 0.7, and 0.7 or higher. Moving means target speed above 0.3 m/s. Spray groups are index below 0.1, below 3, and 3 or higher. Horizontal hand error includes the separately observed trigger input. Angular errors are in mrad and signed tracking lag is in seconds.

The raw Phase 1 baseline suite passed 926 of 966, with 30 failures and ten skips. Final `check:game` passed 932 of 974, with 32 failures and ten skips. All three new tests passed. The spread test rejected the original AK and a disabled jump multiplier. Flattening precision gave identical 20.58 m head reach in all three bands and failed the property. The transition fixture failed with the original blend. The production build including TypeScript, worker build, worker syntax check and a rendered Chrome dev preview passed.

Three additional failures by name relative to the starting checkout reproduced with the original three gunplay modules substituted into the final workspace. Concurrent model changes added sculpted receivers beyond the geometry fixture inventory, leaving missing expected muzzle coordinates, and the sniper left-hand fixture measured 40 mm against a 15 mm tolerance. The original CPU-budget failure passed in the final suite. The complete working tree therefore misses the requested no-new-failures-by-name check even though those three failures reproduce independently of Phase 1. The intermediate scorecard shared machine time with other Node tests and is excluded from performance comparisons.

## Match-local aim learning (5 December 2026)

Each shooter retains up to 48 effective shots per zone in bands below 15 m, 15 to below 30 m, and 30 m or more. The model retains up to 576 player/zone/band entries and ages older evidence within each entry. Aim history credits the selected zone captured at the trigger. Only a hit on the intended opponent earns hit or kill credit. The model caps recorded acquisition-to-kill times at 8 s.

The expected time to kill starts from the existing hit and damage model with 24 pseudo-shots. At most 12 effective observations adjust its head/body hit probabilities. Observed kill times contribute a second bounded adjustment, including additional evidence weight for headshot kills when the chosen zone is the head. Misses reduce the estimated hit rates. No observations yield the original scores. Official matches read approved evidence when present and freeze aim feedback even when there is no approved mechanics bundle. The optional mechanics model field and round payload carry evidence through existing storage, while ordinary matches without a mechanics learner keep it for one match.

Same-seed comparison on Fontessa, eight rounds each for seeds 101, 202, 1313 and 1414, with no extra fidelity seeds. The scorecard uses fixed Rifling bands [1, 4), [4, 7), [7, 11). Its denominator is enemy kills credited to a player.

| Metric | Before | After |
|---|---:|---:|
| Headshot kills | 77/197 (39.1%) | 119/212 (56.1%) |
| Low Rifling | 8/24 (33.3%) | 7/19 (36.8%) |
| Mid Rifling | 22/79 (27.8%) | 49/83 (59.0%) |
| High Rifling | 47/94 (50.0%) | 63/110 (57.3%) |
| Gunplay | 100.0 | 99.8 |
| Eight-pillar score | 81.3 | 91.8 |
| Median time to first damage | 367 ms | 433 ms |
| Whiff rate | 0.53% | 0.96% |

The 32-round sample shows more headshot kills alongside slower first damage and more whiffs. Three new tests passed and failed on deliberate changes that discarded reward observations, doubled the shot cap, or replaced engagement timing with the time of the lethal shot.

Production build, worker build and syntax check passed. Chrome mounted the development app. The full game suite reported 934 passed, 33 failed and 10 skipped. Its only additional failure by name versus the staged Phase 1 run was the shared-run 5 ms CPU budget check at 5.252 ms. The same check passed in isolation. The staged Phase 1 index stayed intact.


## Decision assertions and navigation audit (5 December 2026, in progress)

The pre-edit working tree at HEAD `8fe9702` had 959 passing, 29 failing and 10 skipped tests. The current implementation includes uncommitted gameplay changes. A syntax-tree scan of Web test files flagged 246 candidate assertions across 56 files. That count includes strict state and eligibility checks. The generated candidate list is in `%TEMP%/teamfight-dh-inventory.json`.

The first 96 Fontessa rounds (seeds 101 through 1212 in steps of 101, eight rounds each) had zero stuck episodes and an eight-pillar score of 90.1. Median flash-to-entry was 2.2 seconds from five qualifying flashes. Median first-to-third entry spread was 13.2 seconds from seven rounds. The local Inferno event export contains 194 flash detonations, but its player sample covers only 1,000 samples spaced 16 ticks apart at the start of the match. Neither timing band has been validated from that export.

The low-slack save integration case now checks the effect of defuse time across four paired seeds and still requires a physical escape route for called saves. Opportunity tests cover crossing evidence, full enemy location, active and infeasible defuses and split-route availability. Entry-pressure and trade-response cases compare otherwise identical contexts with and without nearby trade support or a paired assignment. The original trade test assumed exclusive response, while the simulation explicitly scores a second responder. All eight revised cases failed on deliberate breaks of the guarded logic and passed with the original logic.


The second 96-round baseline recorded five stalls and an eight-pillar score of 84.3. Flash-to-entry was 1.767 seconds from six qualifying events. Entry spread was 9.567 seconds from eleven rounds. The cover-watch batch reproduced the same deterministic results on both seed sets, including the five stalls.

All five stalls in the current source involved the raised destination (31, 9), across seeds 1616 and 2424. The pathfinder checked endpoint attachment from destination to node, accepting a downward step, then returned that segment uphill. Both findPath and findPathsFrom now check the actual arrival direction. Their endpoint cache also distinguishes arrivals from departures. The regression checks every segment against physical movement clearance and repeats queries in both directions. Reversing the arrival check deliberately makes the test fail at the original invalid segment.

The flash-coordination fixture placed its entry in a position rejected by the thrower's teammate-safety check. A warnable fixture now compares physical progress before and after detonation. The smoke-breach fixture compares forward progress with ready versus reloading, empty, blinded or stale support. Both properties passed and detected deliberate breaks. Nine earlier conversions and this smoke-breach conversion bring the total to ten.

Regenerate the review inventory from EsportsClash.Web with node scripts/audit-decision-assertions.mjs. The checked-in candidate inventory is docs/fps-decision-assertions-20261205.json. It includes strict assertions awaiting classification and cannot be treated as the count of decision pins.

The routing replays recorded 0 to 1 and 5 to 0 stuck episodes for the two 96-round Fontessa sets. The remaining episode in the first set occurred at a different location, near (20.34, 22.35) on seed 606. The eight-pillar scores moved 90.1 to 88.4 and 84.3 to 89.6. Concurrent simulation changes altered the two affected seeds in a subsequent isolated replay, where both the original and fixed endpoint checks recorded zero stalls. The strict directed-clearance regression remains the direct proof of the invalid segment and its correction.

Four formation cases now start from the follow relationship they exercise, then verify cycle removal or urgent-objective takeover. The HE case checks preparation, legal release and paid consumption without pinning the wording of the decision. All five pass and failed on deliberate source breaks. Fifteen revised cases in total were break-verified. The game suite ended this pass with 969 passing, 21 failing and 10 skipped. The only newly failing name relative to its baseline was the hardware-sensitive CPU-budget test during concurrent runs. The production build, generated worker syntax and Chrome development landing passed. Further authored-point migration and execute timing remain open.
