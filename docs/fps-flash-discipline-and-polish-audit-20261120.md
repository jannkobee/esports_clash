# FPS engine polish: flash discipline, team-flash fixes and a one-pass polish audit (2026-11-20)

The owner asked to polish the simulation engine after reading the documentation, then asked to finalize quickly. This pass measured the engine, fixed the largest visible defect it found (flashes), repaired a stale test fixture and recorded the rest as open work.

## 1. Measurement: `scripts/audit-live-polish.mjs`

A new diagnostics-only script runs seeded matches and reports, per map:
- round outcomes and reasons;
- stare episodes (an enemy in sight for 0.9 s or more without a shot);
- long whiff duels (2.5 s or more of shooting without the kill);
- time to first damage, and hit and headshot rates by weapon class;
- flash, smoke, HE and fire outcomes by purpose, including team flashes;
- trades within 3 s, stuck players, team kills and post-round kills;
- step cost.

Usage (from `EsportsClash.Web`):

```
node --experimental-strip-types scripts/audit-live-polish.mjs --map=fontessa --seeds=101,202,303 --rounds=12
```

The follow-up audit counts plants, defuses and detonations from completed-round telemetry. It uses the phase before each step to count a round-ending kill as live and excludes C4 blast deaths from the trade denominator. Rerun both versions with the same audit when comparing trade rates against an older receipt.

### Before this pass (36 rounds per map, seeds 101/202/303)

| Metric | Fontessa | Spillway |
| --- | --- | --- |
| T win rate | 52.8% | 47.2% |
| Flashes achieving their purpose | 24.0% | 11.5% |
| Enemies blinded per flash | 0.32 | 0.14 |
| Flashes that blind a teammate (≥ 0.5 s) | 25.6% | 32.7% |
| Mean smoke landing error | 6.7 m | 6.2 m |
| Deaths traded within 3 s (T / CT) | 20.3% / 5.9% | 18.5% / 8.7% |
| Stares per 100 engagements | 4.8 | 4.1 |
| Live step p99 / max | 18.6 / 103 ms | 14.9 / 78 ms |

## 2. Flash root causes

The causes were found by attributing every flash to the code path that threw it (Fontessa, seeds 101/202/303).

- **Recon flashes** (`useInformationUtility` → `reconFlash`) were 68 of 128 flashes. 8 achieved anything and 13 blinded teammates. At the throw, the nearest enemy was a median 23 m from the target. They went into empty lanes nobody was about to take.
- **Escape flashes** went 0 for 14. They targeted beliefs up to 2.2 s old, a median 21 m from any enemy.
- **Team flashes** (24 ally blindings examined):
  - 8 were the thrower blinding themselves. The look-away warning is computed against the *believed* pop, and bounces put the real pop up to 29 m away.
  - Teammates who missed the warning roll were still given the swing window, with `watchPoint` set to the pop, so they stared into it.
  - Only enemies could dodge a flash they saw coming.

## 3. Changes (`fpsLiveSimulation.ts` only)

- **Recon flashes.**
  - Only into space within 7 m of the thrower's own route or goal, 8–20 m away.
  - Only where someone could plausibly be: an inferred remaining-opponent spot, a remembered danger spot or a common hold. All of these are lawful information.
  - The pop spot is computed first, and the flash is refused if any teammate other than the thrower is facing it in sight within flash range. The old rule allowed one exposed teammate whenever the busy-ally hazard passed.
- **Escape flashes.** Only while retreating under fire (damaged within 2.5 s), against a sight, damage or gunfire contact under 1.2 s old and within 16 m.
- **One call, one outcome** (`prepareFlashTeam`). Hearing "flashing, swing on the pop" is a single roll, with the same chance as before.
  - A teammate who hears it turns away (when exposed by belief) and gets the swing window.
  - One who misses it keeps their own angle.
  - Teammates within 6 m see the throw and always count as warned. The thrower has no warning delay.
- **Everyone can dodge a visible incoming flash.** The see-it-coming reflex in `step()` now covers teammates and the thrower, with the same perception delay and the same 0.38 s window before detonation.

### Quick after-check (same seeds, Fontessa, flash attribution only)

| | Before | After |
| --- | --- | --- |
| Flashes thrown | 128 | 69 |
| Achieved purpose | 23.4% | 30.4% |
| Enemies blinded per flash | 0.31 | 0.35 |
| Team flashes | 32 (25.0%) | 14 (20.3%) |
| Total enemies blinded | 40 | 24 |

Trade-off: most saved flashes are not yet re-spent on executes or retakes, so total enemies blinded per match fell. The full before/after audit on both maps was **not** re-run, because the owner asked to finalize. Balance was not re-measured.

## 4. Tests

- **`Emergence 3`** (bullets disturb smoke). The fixture's shooter stood inside `west-container`, which has been bullet-opaque since the 2026-11-20 visual collision pass, so the shot stopped at the muzzle. The fixture moved 2 m to a clear lane (`x = -21`). The engine was correct.
- **`Emergence 7`** (CPU budget, average under 5 ms per tick). It failed at 6.49 ms during a full parallel suite run with an extra diagnostic process running. Run alone, the same workload averages 2.36 ms with the profiler attached. The test is load-sensitive.
- **`stale uncleared space triggers a cautious recon flash`** (`fpsLiveInfluenceBlackboardBt.test.mjs`). The fixture's probing CT now walks to the approach it flashes (path and goal), as the new on-route rule requires.
- **Final run.**
  - `tsc -b` passes.
  - Full suite: 630/631. The only failure was the recon-flash fixture above, which was corrected; its file then passed 9/9. The full suite was not re-run after that test-only change.
  - `Emergence 7` passed in this run.
- `dist-worker/fps-engine.mjs` was rebuilt with `node scripts/build-worker-engine.mjs`. It had also been stale against earlier source changes.

## 5. Open (measured, not changed)

- **CPU spikes.** Slow ticks (20 ms or more) are led by:
  - `decide()`, at 20–40 ms. Little of it is in `routeGoalPath`; finer attribution is still to do.
  - `updateExecute`, at 13–24 ms.
  - `planRoundSmokes` at round start, 20–27 ms.

  In the profile:
  - The per-tick defuser election (`designatedDefuser` → `assignLiveObjective`) re-plans every CT's route each tick while the bomb is planted, about 6% of step time.
  - `snapshot()` costs about 11%, including `Object.keys` over the 439-entry utility brain on every call.
- **Smokes land 6–7 m from their target** on average, mostly non-lineup `VISION_DENIAL` throws.
- **Escape flashes** still achieved 0 of 6 in the after-check.
- **CT deaths are rarely traded** (6–9%).
- **Stares** (4–5 per 100 engagements) are led by "Drawing weapon" and "Counter-strafing" states.
- No browser or GPU review.

## 6. Follow-up engine forks

- Defuser election orders candidates by a travel-time lower bound and routes the candidates who can still win. Active channels keep priority. All 480 paired candidate scenarios returned the same assignment, timing and route. The performance-only change also produced identical 6,000-tick traces on both maps, with a defuse in each trace.
- A fresh smoke estimates travel after its first ground impact using the existing bounce coefficients. The planner accepts the shorter aim when it remains on the target floor and clears the geometry bands. In matched launches from real seeded rounds, mean error for calculated ad hoc smokes fell from 7.33 to 5.87 m on Fontessa (33 throws) and 6.74 to 5.77 m on Spillway (43 throws).
- A delayed trade call no longer pulls the designated defuser away from a planted device. The retake fixture gives both defenders the call with 35 s on the clock and checks that the defuser stages while the rotator swings. A wider CT trade change was dropped after Spillway conversions fell from 3/28 to 0/28 in its paired sample.

The combined audit used seeds 101/202/303, six rounds per seed on each map. The sample ends before side swaps, and wall-clock timing was collected under concurrent test load.

| Metric | Fontessa | Spillway |
| --- | --- | --- |
| Mean smoke landing error | 6.87 → 4.66 m | 6.63 → 5.35 m |
| Defuses | 3/11 → 7/13 plants | 4/14 → 5/16 plants |
| CT deaths traded within 3 s | 7/53 → 3/49 | 6/62 → 7/66 |
| Visible engagements of at least 0.9 s without a shot | 8/696 → 13/656 | 21/540 → 15/551 |

## 7. Hesitation investigation

The execute utility phase can wait for a smoke carrier who cannot reach the lineup under the route limit. A controlled A-site fixture on both maps held the flash opportunity constant and timed the first flash attempt. It started at 0.2 s with no smoke and at 8.4 s with a smoke on a support player beyond the 26 m route limit. Actual map navigation returned 60 m on Fontessa and 27 m on Spillway. The wait comes from testing spare inventory after the viable-thrower search has already failed. In Fontessa seed 101, round 3, the B execute spent about four seconds in the utility phase with no lineup assignment or throw preparation. The two carriers' routes were 42–44 m and 56–62 m against their respective 26 m and 20 m limits. The issue is open in `updateExecute`.

The mixed stare counts above cover players who had acquired a target. In seed 101's 9,000-tick traces, the first shot came within 0.9 s for 80 of 85 Fontessa and 80 of 82 Spillway engagements that produced a shot. Individual delays included a 1.03 s knife-to-gun contact on Fontessa and a 2.47 s Spillway contact that ended without a shot after repeated braking and retreat. The frequency of the smoke delay across full matches remains unmeasured.

## 8. Attack and retake variety follow-up (2026-11-21)

The execute delay described in section 7 is fixed. The same real-route fixture now reaches its first flash attempt at 0.2 s with or without the inaccessible smoke on both maps. A carrier temporarily reloading or preparing utility still retains its opportunity when its route is within the thrower limit.

Grouped attacks selected by the existing rush play take a short entry-flash sequence. Prepared attacks retain their longer utility sequence. Existing Mid-opening plays can assign a nearby, reachable outsider to join through Mid while the main group prepares. That assignment ends on arrival, danger, or an urgent clock. The entry, paired trader and carrier keep their responsibilities, and the Mid runner is excluded from execute smoke assignment.

Retake staging uses the elected defuser's travel and interaction time. A rotating defender keeps approaching the site, and teammates stop staging once the defuse is active. A supporting CT with a nearby sightline to the device holds its current position and watches personal intel or a complementary post-plant angle. Fire and combat decisions still take priority.

The focused autonomy and spatial-awareness suites passed 18 checks. The controlled scenarios cover distinct rush and prepared utility sequences on both maps, the Mid entrance commitment, active-defuse cover, the last rotator and limited defuse slack. Longer match traces and the complete validation results follow below.

The final autonomy and smoke-lineup checks passed 14/14 after excluding the Mid runner from smoke assignments and funneling. Seed 101 ran for 16,000 steps per map. Fontessa reached six rounds, showing a quick entry in round 4, prepared utility in rounds 1/3/5 and active-defuse cover in round 6. Spillway reached seven rounds with prepared utility in rounds 2/5/6. Neither trace triggered the Mid assignment. Its occurrence rate and the overall spectator experience still need a broader sample and live visual review.

The complete check ran 636 tests with 635 passing. Its single failure was the existing wedged-path timing assertion at 54.1 ms under concurrent load. The entire engine-upgrades suite then passed 10/10 in isolation. The final production build, worker bundle rebuild and worker syntax check passed. Live browser playback remains unreviewed for this pass.

## 9. Movement restriction audit (2026-11-21)

The attack candidate list was built primarily from the called site's entries, holds and extras. Its flank options mostly represented alternate entries to that same site. The older off-site timing block ran only before an execute, held up to eight metres short of its goal and directed its release toward the opposite site's first hold. A later executeGoal call could replace that goal. The lurker therefore lacked a durable off-site assignment.

The designated non-carrier lurker now evaluates the other lane's map-defined lurk points with real navigation, return travel and an objective margin. The assignment survives a non-rush execute call, waits near the actual chosen point and releases on existing team-contact timing or the bounded timing timeout. It rejoins through the ordinary reachable approach planner. Combat, active utility, a small remaining team, a grouped rush and the urgent clock retain priority.

CT deep-flank tasks previously ended at a shared Mid wrap point. Once a released CT reaches that waypoint, it selects a reachable approach to the opposite site and updates the task waypoint. Lurkers also stop walking silently across the entire safe spawn approach. Their quiet movement begins near the goal, on the enemy half or with nearby intel.

The playbook uses Thompson sampling and an exploration-dependent prior. The route scorer still restricts weighted variation to plausible scores, retains quiet committed routes and excludes unreachable routes. These checks were inspected. This pass changes the missing route opportunities and the overrides that erased them.

Verification includes the autonomy, round responsibility and routing suites at 39/39, followed by 16/16 autonomy checks with both-map regressions for off-site assignment through an execute, release on team contact, urgent-clock and carrier protection, running from spawn and quiet approach, and CT continuation past the wrap waypoint. The production build and rebuilt worker syntax check pass. The engine-upgrade and gameplay suites and final matched traces are recorded below after completion.

Final engine-upgrade and gameplay checks passed 18/18, and the final source typecheck passed. The matched seed-202 traces used 11,000 steps per map, sampling every 15 ticks. Off-site goals among all living lurker samples changed from 76/200 (38.0%) to 133/284 (46.8%) on Fontessa and 115/272 (42.3%) to 116/176 (65.9%) on Spillway. The traces reached five Fontessa and four Spillway rounds in both arms. These counts include goals through the round's phases and measure chosen goals, rather than completed flanks or successful kills. CT deep-flank task samples changed from 251 to 98 and 126 to 141 respectively. Occupancy alone does not establish more successful CT flanks. Browser playback and long-run balance were not assessed in this audit.
