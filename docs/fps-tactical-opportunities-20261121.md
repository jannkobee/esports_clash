# FPS tactical opportunities: situation-driven calls, execute styles, temporary flanks (2026-11-21)

The owner supplied an improvement proposal for `fpsLiveSimulation.ts` and asked for it to be implemented. Its direction: move from a simulation gated by preselected plays and hard thresholds to one where each team keeps reading the situation and assembles its response from smaller actions. The first session was interrupted. This record covers both sessions. Sections 8 and 9 of [the flash record](fps-flash-discipline-and-polish-audit-20261120.md) describe execute and lurk work from the first session and remain valid.

Hard constraints are unchanged: physics, real inventory, route reachability, communication delay and lawful information (own sightings, team reports, public scoreboard, observed round history). No decision reads hidden enemy state.

## 1. What changed

### Team calls: `fpsLiveOpportunities.ts`

`evaluateLiveTacticalOpportunities` replaces the fixed rule chain in `callFromInformation` (still present, see section 4). Every 1.25 s the active caller scores the team's candidate responses from lawful evidence and reachable routes:

- **T, before the plant:** `continue`, and per site `contact`, `execute`, `split`, `rotate` and `probe`, plus `regroup`.
- **CT, before the plant:** `contain`, and per site `reinforce`, `rotate` and `probe`.
- **After the plant:** `retake` or `save` for CT, `continue` for T.

Each candidate carries a score, a reason, travel seconds and, when it is impossible, a rejection (for example "Travel and plant exceed the round clock", "No full-commit evidence", "Preserve coverage before assigning a pair"). The highest eligible score wins. A running call gets a continuity bonus (0.65), survives small score changes (hysteresis 0.8), and is reopened when it becomes infeasible or loses a participant.

The defaults, `continue` (T) and `contain` (CT), and the transient `regroup` get neither the bonus nor the hysteresis: holding the setup is not a commitment to defend. A `regroup` needs something to recover from (losses at the site, or a numbers lead while the team is scattered), or a regroup already running; it ends on its own (next subsection). An information pair is followed by a cooldown (`nextInformationProbe`, the pair's call length plus 8 s).

The opening play is a prior, not a script: the chosen play's family and site add a small bonus (`priorKind`, `priorSite`). The tactical tendencies of the caller and the team plan enter as preferences:

| Input | Effect |
| --- | --- |
| Plan aggression (plus `comebackCalling` when three rounds down) | fast execute style |
| Plan structure | `execute`, `regroup`, `contain` |
| `midroundAdaptation` | `rotate`, `split`, `reinforce` |
| `informationDemand` | `probe` |
| `contactCalling` | `contact` |
| `rotationCalling` | `rotate` (both sides) |
| `uncertaintyTolerance` | CT `reinforce` on one identified attacker or less |
| `numericalAdvantageProtection` | T `regroup` when ahead and scattered |
| `lateRoundCalling` | when the T clock starts to feel urgent (30 s at neutral) |
| `timeManagement` | the clock buffer for travel-and-plant feasibility (5 s at neutral) |
| `decisiveCalling` | how fast a new call goes out, and how fast the caller lets go of an execute |
| Plan economy | CT `save` |

The newer caller tendencies are centred at 0.5, so a neutral caller scores exactly as the interrupted session's evaluator did.

How a choice becomes an order (`reassessTacticalOpportunity` in `fpsLiveSimulation.ts`):

- `contact`, `execute` and `split` become an `execute` order with an execute style (below). A split names a Mid runner who joins through Mid.
- T `regroup` becomes a `recheck` order, and `regroupGoal` gathers free players at the called site's rally point nearest the carrier. Players already there, the carrier, fighters, players busy with utility and a lurker on a held route keep their own decisions. Before this session a T `recheck` had no physical effect.
- T `rotate` moves the site and clears each free player's peek, movement episode, aim focus and probe goal.
- CT `reinforce` sends one player, `rotate` sends everyone free, and `probe` sends a pair (one when two are left).
- **Call length.** An execute lasts 18 s and other calls 6 s. An information pair lasts until the farther player can walk there (5–18 s).
- **Travel estimates** (`siteTravelSeconds`). Static running time to each site's snapped centre, memoised for the match by 1 m cell. Exact queries to every entry and plant spot for every player cost 7–13 ms per evaluation (up to 87 ms), almost all of it path smoothing and endpoint checks.
- **IGL takeover.** The new caller orients for 0.35 s plus up to 0.8 s by calling skill before their first evaluation. The previous call's id is cleared.
- **Who answers a CT call.** A site's own defenders are already there and never count as responders. The other site keeps a guard unless every remaining attacker is located on the called site and the other site is quiet; a device sighting alone keeps it. Responders are ordered by `rotationCost` (the rotator's job, rotation tendencies, an AWP's rotation habit).
- **Where a CT information pair goes.** To fresh evidence on that site if there is any, otherwise to `inferRemainingOpponentLocations` for that site, otherwise the first entry.
- **What the call rests on.** Orders carry `evidence` (`device`, `located`, `sighted`, `noise`). `rotationHesitation` reads it to decide whether a responder verifies a noise-only call. It no longer parses the reason text.
- **Firm events skip the cadence.** A fallen site (`callFallenSiteRotation`) is answered before the 1.25 s cadence check, so an active hold call cannot delay it.
- **A call still wanted after it lapses is extended in place.** There is no restarted execute sequence and no fresh round of acknowledgements.
- **Abandoning a running execute.** The execute stops at once (a `recheck` order, free players woken). Callers with a skill profile then take a personal reassessment delay (personality, adaptation, decisiveness) before the replacement call. `failedExecuteAdjustment` is observed for every teammate.
- **Radio.** Calls go out as `IGL: <Option> <site> — <reason>`. Holding the setup is not announced.

### Rules restored or added after the full suite and the owner's playtest

The first full-suite run of the evaluator (this session) failed 17 tests, and the owner reported Ts "hanging around their site too long, stuck". The fixes:

- **Anti-stack.** Three or more sighted defenders on a site cost an execute or contact there more than local numbers suggest (`stackHere`), and favour rotating away (`stackThere`). Before this, five Ts at A facing a sighted three-man stack still executed A.
- **T redirect budget.** Moving the attack needs `remaining > max(18 + 4·tm, travel + plant + 6 + 5·tm)`, the fixed rules' budget (`tm` = `timeManagement`). The evaluator had ignored plant time. A move to the other site, like abandoning an execute, waits for the caller's personal reassessment (`planAssessmentAt`).
- **Located means fresh.** "Every remaining attacker located" uses distinct sightings under 1.25 s old. A 2-second-old last sighting had released the other site's anchor.
- **The other site keeps its guard on a device sighting.** Only every remaining attacker located releases it, because a carry can be a fake. On calls short of that, a site whose own lane is contested keeps all its defenders.
- **New evidence skips the cadence.** More identified attackers in any area, or a new device sighting, triggers an evaluation at once. Otherwise the caller could ignore a fresh sighting for up to 1.25 s.
- **Small CT teams.** Three or fewer defenders who are not ahead do not send an information pair.
- **Radio reasons say what a call rests on:** "Confirmed C4 sighting at B…", "Multiple spotted at…", "Corroborated activity at…", "Nobody covers B…", "All 1 remaining opponents located at B…", "We're up 3v1 — push A for information with a trade…".
- **Executes.**
  - No style commits the entry while the carrier is more than 29 m from the site, which was the old regroup gate.
  - A dry `contact` take no longer beats a prepared execute just because the entry is quiet. Quiet is true for nearly every entry before first contact. Smokes in hand count against `contact`, and having no grenades counts for it.
- **Loitering** (the owner's report):
  - **Regroup.** A regroup ends once three players (or everyone left) stand supported near the site, or after 8 s. It carries no commitment bonus. Its "protect the lead" trigger needs the team to be scattered: under half the players have a teammate within 12 m. Before this, every opening pick sent the team back to regroup, and a regroup could hold indefinitely.
  - **Low-HP retreat** (both sides, affects the fixed arm too). A hurt player falls back on fresh damage (4 s) or a fresh report (2 s), not for as long as any old report stays in memory.
  - **Dropped device** (both sides). The recoverer and one guard (two with four or more alive) handle it; everyone else keeps taking space. Before this, the whole team ringed the device until someone picked it up.

Loiter trace (`scripts/trace-live-loitering.mjs`, seeds 101/202, 8 rounds each, evaluator arm, T players outside fights sampled every 0.5 s):

| | Fontessa before → after | Spillway before → after |
| --- | --- | --- |
| Standing still | 21.2% → 17.7% (fixed rules: 23.5%) | 23.2% → 16.1% |
| Mean wait from first reaching the site to release, plant or round end | 26.2 → 17.1 s (fixed rules: 19.8 s) | 24.1 → 20.3 s |
| Standing still under a regroup call | about 300 s → about 80 s | about 85 s → about 77 s |
| "Low HP — fall back behind cover" | 223 → 99 s | 167 → 74 s |
| "Anchor recovery perimeter" | 27 → 18 s | 107 → 26 s |

### Execute styles: `fpsLiveExecuteOpportunity.ts`

`updateExecute` chooses `prepared`, `contact`, `fast`, `partial` or `staged` from the entry's readiness, trade support, the clock, numbers, known defenders, available utility and cover already in place. Only `prepared` runs the full smoke and molotov set with two flashes. `contact` and `staged` release at once; `partial` uses what is already established. See flash record section 8 for the fixture results.

### Temporary flanks: `fpsLiveFlankOpportunity.ts`

`attackLurkGoal` lets any positioned non-carrier take an off-site route, not only the elected lurker. It is refused when it would isolate the carrier, break the entry's trade pair, or miss the objective deadline, and during a grouped rush. Only one independent route is held at a time.

This session added two rules:
- A player who is not the lurker needs a reason beyond position: the main group working an execute, or lawful evidence of a rotation near the route. Without one, a player walking through Mid on a split play was pulled onto a flank.
- The elected lurker's duty weight rose from 0.7 to 0.95. The round-job allocator already weighs tendencies when it names the lurker, and the flank evaluator subtracted personality again, so a passive elected lurker (initiative 0.1) never left spawn.

### Learning: `fpsLiveOpportunityLearning.ts`

Match-local only. Four seconds after a choice, the team records observable progress (distance closed to the target, a plant), new information, support gained, casualties and delay against the expected travel time, keyed by option and context (side, phase, numbers, pressure pattern). The bounded prior (±0.8) adjusts later scores in the same context. Round wins are not an input.

## 2. Telemetry

`sim.tacticalOpportunityDiagnostics()` returns:
- evaluations;
- counts by selected option and by rejection reason;
- interruptions and outcome classes;
- the last 32 evaluations with every candidate, its score and rejection, travel seconds and the communication delay.

`scripts/trace-live-loitering.mjs` (new) finds where and why attackers stand still and how long a round waits at the site.

`scripts/audit-live-opportunities.mjs` adds per-side order counts, execute phases, arrival times against static travel estimates, stuck and idle samples, lurker off-site goals and CT flank samples.

## 3. Measurement

Paired audit: seeds 101/202/303, 12 rounds each, 36 rounds per arm and map. The fixed arm is `--fixed-tactics`. Everything else is identical, including execute styles, temporary flanks, round jobs and flash rules. The sample ends before side swaps, so T is always the same five players; read T% as the attack's success against one defense, not as side balance.

Both arms include the shared fixes from section 1 (the low-HP retreat, the dropped device, execute styles), so this compares the team-level decision layer only. An earlier run of the evaluator, before the loitering and full-suite fixes, is described after the tables.

| `audit-live-polish.mjs` | Fontessa fixed → evaluator | Spillway fixed → evaluator |
| --- | --- | --- |
| T round wins | 27.8% → 36.1% | 36.1% → 36.1% |
| Plants / defuses / detonations | 25/15/0 → 22/9/1 | 16/8/1 → 16/5/3 |
| Time expired | 3 → 0 | 4 → 1 |
| Average live round | 71.9 → 64.5 s | 69.4 → 62.0 s |
| Deaths T / CT | 146/106 → 143/97 | 132/107 → 135/95 |
| Deaths traded within 3 s, T / CT | 11.6/10.4% → 10.5/13.4% | 15.9/11.2% → 8.9/9.5% |
| Stares per 100 engagements | 2.8 → 3.1 | 5.8 → 3.9 |
| Long whiff duels | 27 → 25 | 40 → 46 |
| Flashes thrown / purpose achieved | 86 / 39.5% → 78 / 35.5% | 49 / 30.6% → 40 / 32.5% |
| Execute-support flashes achieved | 6/24 → 7/16 | 1/7 → none thrown |
| Enemies blinded | 44 → 32 | 16 → 17 |
| Team flashes (share of flashes) | 17.4% → 11.8% | 14.3% → 10.0% |
| Stuck episodes | 3 → 0 | 0 → 0 |

Decision telemetry from `audit-live-opportunities.mjs`, same seeds and length:

| | Fontessa fixed → evaluator | Spillway fixed → evaluator |
| --- | --- | --- |
| T orders: execute / rotate / recheck / probe | 155/8/43/5 → 99/20/56/0 | 96/15/29/4 → 44/21/38/0 |
| CT orders: hold / reinforce / rotate / probe / watch / recheck | 65/93/41/24/27/42 → 125/43/112/10/0/20 | 64/35/35/20/17/12 → 102/13/93/11/0/11 |
| Idle-movement samples (goal over 3 m away, not moving, not fighting) | 1006 → 810 | 591 → 501 |
| Evaluations / interruptions | 2969 / 114 | 2713 / 69 |
| Selected T regroups (evaluations) | 42 | 23 |
| Learning outcomes (progress / cost / neutral) | 526 / 310 / 19 | 475 / 300 / 13 |

What the numbers say:

- **Rounds move.** Rounds are about 7 s shorter on both maps and almost never time out. Idle movement fell 16–19%. The loiter trace in section 1 shows the same from the T side.
- **Attacks.** The attack wins more on Fontessa and the same on Spillway. T rotations rose (8 → 20, 15 → 21), and fewer execute orders are issued: a hit is extended in place instead of re-called, and redirects replace repeated hits into the same resistance.
- **Defense.** CTs rotate about two to three times as often and reinforce less. A rotation needs a device sighting, every remaining attacker located, or three sightings. The old `watch` call is gone; it only changed intent text. CT information pairs are fewer (24 → 10, 20 → 11) because of the cooldown and the small-team rule.
- **Flashes.** Fewer are thrown. Team flashes fell below the fixed rules on both maps. On Fontessa, purpose achieved and enemies blinded are a little lower.
- **Watch:** T trades on Spillway fell from 15.9% to 8.9% of T deaths.
- **Earlier run, kept for the record.** Before the regroup and contain fixes, `regroup` was the T side's most-selected option (776 and 766 evaluations): it outscored `continue` with nothing to recover from and then held through hysteresis. CT information pairs had nearly vanished (19 → 7, 16 → 1) because `contain` resisted change like a commitment. Execute-support flashes had collapsed (Fontessa 5/20 → 1/15) while dry `contact` entries beat prepared executes; the `contact` rebalance fixed that.

**Step cost.** The audits ran four processes at once, and their step timings disagreed between runs (one showed p99 halving), so they are not used here. A serial timing loop (the audit's identities, seeds 101 and 202, 12,000 steps each, one process at a time) gives:

| Serial, 24,000 steps | Fontessa fixed → evaluator | Spillway fixed → evaluator |
| --- | --- | --- |
| Mean step | 1.12 → 1.18 ms | 0.88 → 0.80 ms |
| p99 / p99.9 / max | 9.9 / 21.2 / 42 → 10.2 / 23.4 / 42 ms | 7.6 / 17.8 / 30 → 7.2 / 15.3 / 42 ms |

The caller alone (`callFromInformation`, seed 101, 9,000 steps) is more expensive per call. That is mostly static path lengths for moving players (section 6):

| Per call | Fontessa | Spillway |
| --- | --- | --- |
| Mean, fixed → evaluator | 0.19 → 0.50 ms | 0.17 → 0.85 ms |
| p99, fixed → evaluator | 2.3 → 5.1 ms | 2.0 → 8.0 ms |
| Max, fixed → evaluator | 15 → 17 ms | 16 → 19 ms |

The first version of the evaluator cost 7–13 ms per evaluation, up to 87 ms. Rounds also differ between arms (shorter, fewer orders), which accounts for part of the per-step difference.

## 4. Ablations

- `diagnostics.fixedTactics` runs the pre-2026-11-21 caller rules (the body of `callFromInformation` after the evaluator branch) with everything else unchanged: execute styles, temporary flanks, round jobs and the flash rules stay on. Both audit scripts take `--fixed-tactics`.
- `diagnostics.staticRoles` still turns off the evaluator together with round jobs.

## 5. Tests

- New: `fpsLiveOpportunityScenarios` (11), `fpsLiveOpportunityIntegration` (5), `fpsLiveOpportunityLearning` (3), `fpsLiveExecuteOpportunity` (15), `fpsLiveFlankOpportunity` (7) and `fpsLiveOpportunityDefense` (8, this session).
- The proposal's scenarios and where they are checked:

| Scenario | Test |
| --- | --- |
| Ts gain an early 4v3 | Integration: a positioned 4v3 converts Mid into a split (both maps) |
| An execute smoke fails | Execute: a missing smoke need not force a healthy supported team to abandon its entry |
| Three Ts remain with Mid control | Flank: a three-player team exploits an occupied Mid route (both maps) |
| CTs hear utility at A only | Integration and scenarios: B keeps coverage, no full rotation |
| A CT anchor dies at B | Defense: answered at once with a measured response while A keeps a guard |
| A 2v4 retake with little time | Scenarios and integration: save competes, and a save produces an escape route |
| Bomb planted, Ts hold a crossfire | Existing retake cohesion tests; autonomy: active-defuse cover |
| IGL dies mid-execute | Integration: one takeover, a delayed replacement call |
| The same opening repeated | Existing playbook and opponent-model tests (lawful round history) |

- This session's fixes each have a test: all-located collapse on both maps, reinforce responders, evidence-based verification, fallen-site timing, a 3v2 information pair, the in-place extension, flank triggers, the tendency effects, regroup needing a reason, and defaults not resisting change.
- The interrupted session left two `fpsLiveAutonomy` lurk tests and two `fpsLiveTactics` Mid tests failing. The flank fixes in section 1 made them pass unchanged.
- The first full-suite run failed 17 tests. Thirteen pass unchanged after the fixes above:
  - C4 support with the anchor kept, all-located collapse, stale sightings and the late redirect (`fpsLiveCallerDecisions`);
  - corroborated noise and stack redirect (`fpsLiveIntel`);
  - the cancelled lineup and the observed cloud (`fpsLiveCombatDecisions`);
  - the isolated lurker fight and the regroup timeout (`fpsLiveDecisionPolish`);
  - both CT push tests (`fpsLiveFlashAndPush20261117`);
  - Pro Regression 8.
- Four legacy tests had assertions changed because they asserted removed details. Each keeps its invariant, with a dated comment in the test:
  - `fpsLiveBrain` (scout recall) and `fpsLiveIntel` (sound cue). The `watch` mode is gone; it only changed intent text. Now: the scouts are recalled, and one sound moves nobody.
  - `fpsLiveIntel` (stale reset). It also accepts the new "Nobody covers B" coverage call, since everyone stands at spawn. A call resting on the stale reports still fails it.
  - `fpsLiveCallerDecisions` (C4 redirect). It accepts `rotate` as well as `reinforce`, and now also asserts that the A anchor stays and that `evidence` is `device`.
  - `fpsRotationHesitation20261117` (contested lane). It advances the clock past the cadence. It asserts that no B defender is sent, instead of zero responders: everyone stands at spawn, so A's own player walking home to A is allowed.
- This session's own `fpsLiveOpportunityDefense` lapsed-call test uses an early-round fixture. Its scenario test for the lead regroup passes an explicit pairing share.

**Final checks (this session):**
- `npm run check:game` steps:
  - architecture sync: pass;
  - design validation: pass;
  - full suite: 689/690, run alone;
  - `tsc -b`: pass.
- The single failure was `Emergence 7`, the CPU budget test: 5.03 ms average against its 5 ms target, with every test file running in parallel. It passes when run alone. The flash record already lists it as load-sensitive.
- `npm run build` passes (9.6 s).
- The worker engine bundle (`dist-worker/fps-engine.mjs`) is rebuilt and passes `node --check`.
- Not deployed. No browser or GPU review.

## 6. Open

- **T trades on Spillway** fell from 15.9% to 8.9% of T deaths (about 21 → 12 traded deaths). Check whether redirects and shorter regroups leave entries without their paired trader.
- **Flashes on Fontessa** achieve their purpose slightly less often (39.5 → 35.5%), and enemies blinded fell 44 → 32. Execute-support flashes improved and team flashes fell, so the loss is elsewhere. Check by purpose before changing anything.
- **Remaining stillness.** Hurt players still spend 74–99 s per 16 rounds behind cover right after fights. Regroups still hold players at rally points for up to 8 s. One Spillway round waited 72 s at the site without a plant. Rerun `scripts/trace-live-loitering.mjs` (both maps, both arms) after any change to regroup, retreat or the dropped device.
- **Balance.** These audits stop before side swaps, so they cannot establish side balance. Run full matches before claiming a balance change.
- **Caller cost** per call is 2.6–5 times the fixed rules' (0.5–0.85 ms against about 0.2 ms), although the serial step cost stays within ±9%. Nearly all of it is static path length to the two site centres for moving players. A per-site static distance field in `fpsLiveMap.ts` (a reverse search over the nav graph from each site centre, computed once per map) would remove it. That file is shared, so coordinate first.
- **Proposal items without a dedicated option.** They are still produced, if at all, by the plays, territory and post-plant systems:
  - double fakes;
  - an anti-stack isolation hit (the evaluator now rotates away from a sighted stack but does not isolate part of it);
  - a CT aggressive lane contest and a CT counter-pinch;
  - T post-plant options beyond `continue` (post-plant play itself is unchanged).
- **Learning** is match-local (bounded priors keyed by option and context). It is not persisted between matches. The team playbook still carries the cross-match learning.
- **Not reviewed:** live browser playback, the broadcast radio lines, and official worker matches. The worker bundle is rebuilt (section 5); nothing was deployed.
