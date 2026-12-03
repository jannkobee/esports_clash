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

- An optional eleventh pillar (weight 0.12) after Identity Fidelity; the eight existing pillars and the 7/8-pillar overalls are unchanged.
- Per round: a T execute call followed by an entry (within 8 m of the site) or a plant counts as an execute.
  - `executeUtilityPct`: T utility within 20 m of the site before the first entry (benchmark 60–100%, estimate).
  - `flashToEntryMs`: flash detonation to the next entry within 3 s (0–900 ms, estimate).
  - `entrySpreadSec`: first to third entry (0.4–3.5 s, estimate).
  - `executeToPlantPct` (50–85%, estimate).
  - `playbookFidelityPct` from `sim.lastPlaybookEvaluations` (55–100%).
  - `ctRetakeUtilityPct`: CT utility within 18 m of the device before the first CT reaches 8 m, with two or more CTs alive at the plant (50–100%, estimate).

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
