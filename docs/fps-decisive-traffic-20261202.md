# Decisive routes and teammate traffic (2026-12-02)

Local contact choices now score teammate flow, collision-safe available room, route progress, uncertainty exposure and clock urgency. Learned outcomes remain additive and preserve version-1 traffic serialization. Current geometry has weight 0.35 beside learned values; seeded Gumbel sampling uses temperature 0.42. This preserves variation when opposing players would otherwise retreat together. Failed choices retain their blocked age so repeated pushing or waiting loses utility.

The tactical shortlist includes the active approach even outside the leading five cheap scores. A single continuous commitment bonus fades with stalled physical progress; stronger evidence can outweigh it. The first six seconds of candidate routes account for teammate bodies and reserved goals, discounting linked traders. Retake staging also weighs actual route arrival differences, weapon draw/reload readiness and bomb-clock slack. HUD labels distinguish a contact choice from blocked route movement.

The new routes exposed a window-drop collision defect: combat movement could apply generic railing clearance while the dedicated window-drop solver was active. Generic clearance is now disabled during that traversal. The dedicated solver retains its existing clearance and normal human/bot railing vaults remain verified.

## Reproduce

From `EsportsClash.Web`:

```powershell
node --experimental-strip-types --test src/fpsDecisiveTraffic20261202.test.mjs src/fpsLiveTacticalMind20261202.test.mjs src/fpsLiveRouting.test.mjs src/fpsFreeMovementPlaybookComms20261130.test.mjs src/fpsFontessaMidroundAndBridge20261130.test.mjs src/fpsSpatialAwareness.test.mjs src/fpsSidePriorities20261201.test.mjs
node --experimental-strip-types --test src/fpsSimulationBaseline.test.mjs
node --experimental-strip-types scripts/audit-live-polish.mjs --map=fontessa --seeds=101,202 --rounds=4
node --experimental-strip-types scripts/audit-live-polish.mjs --map=spillway --seeds=101,202 --rounds=4
node --experimental-strip-types scripts/score-cs2-realism.mjs --maps=fontessa,spillway --seeds=101,202 --rounds=8 --json
```

The pre-change source snapshot, identical sampler, JSON and logs are in `%TEMP%/hexafrags-decisiveness-20261202`. Delivered-source audits use the `verified` suffix. Earlier calibration runs remain evidence, not the final result.

## Verification

- Initial focused baseline: 17/17. Final focused selection: 49/49.
- A separate replay, traffic and original vault selection passes 21/21, including the strict per-tick observer-independence/collision audit on seeds 17/42.
- Six new tests detected deliberate isolated breaks: traffic age, exposure, shortlist retention, commitment, physical follower motion, and interrupted window-drop collision. Original doorway and one-person market passage checks pass.
- `npm install`, TypeScript, root production builds, regenerated worker and its syntax check pass. Both Chrome map previews rendered and advanced buy `0:15` to live `1:55` with zero uncaught exceptions; Chrome needed unsandboxed GPU subprocesses and disabled background throttling. Rendering was checked before the final small simulation corrections.
- The full `npm run check:game` run before the final commitment/collision corrections was 905/923: the same 17 baseline failure names plus the CPU-budget case while audits ran concurrently. The isolated emergence suite then passed 7/7 at 1.837 ms/tick. Final corrections were verified with the focused suites above rather than repeating the entire full run.
- The baseline market-entrance fixture separately reproduces its traversal failure (the actor stops about 2.06 m from its expected destination); it was not dismissed merely because it was older.

The half-second audit counts blocked movement when a living actor has a nonempty path, a goal over one metre away and speed below 0.03 m/s. Useful deliberate stops can qualify. Goal changes mean over three metres of destination displacement between adjacent samples. Traffic samples count retained contact choices. Counts vary with round duration and survivors, and clustering is not automatically a tactical mistake. Performance from concurrent runs is unqualified.

Additional Fontessa seeds 303/404 were sampled during development; final comparisons below use identical 101/202 seeds. Calibration exposed both symmetric retreat cycles and double-counted commitment; both were corrected and preventive rules added to AGENTS.md.

## Final 16-round scorecards (each map)

Combined realism: **84.9 -> 87.1**.

| Metric | Fontessa before -> after | Spillway before -> after |
|---|---:|---:|
| Realism | 88.8 -> 88.5 | 81.1 -> 85.7 |
| CT retake trickle % | 27.3 -> 11.1 | 66.7 -> 33.3 |

The long scorecard records one Fontessa stuck episode, zero Spillway stuck episodes, zero team kills on either map and two Spillway post-round kills. Queues are improved in some situations, not eliminated. The final scorecard uses the exact delivered simulation including the window-drop correction.

## Final eight-round polish audits

| Metric | Fontessa before -> after | Spillway before -> after |
|---|---:|---:|
| T blocked movement % | 12.3 -> 11 | 13 -> 11.7 |
| CT blocked movement % | 11.1 -> 11.7 | 8.3 -> 9.2 |
| T traffic player samples | 40 -> 14 | 48 -> 13 |
| CT traffic player samples | 5 -> 0 | 4 -> 0 |
| T goal changes | 495 -> 425 | 787 -> 674 |
| CT goal changes | 370 -> 323 | 320 -> 333 |
| T clustering % | 9.9 -> 11.4 | 28.4 -> 16.3 |
| CT clustering % | 9.2 -> 9.6 | 8.7 -> 5.6 |

Both short audits record zero stuck episodes and zero team kills. Fontessa clustering rises slightly and CT blocked-movement samples rise on both maps, despite the lower traffic-choice counts. Spillway T clustering falls 28.4% -> 16.3%. These remain tradeoffs rather than a claim that all hesitation is resolved. Final serial live-step p50 is 1.01 ms on Fontessa and 0.71 ms on Spillway; no speedup claim is made against loaded baselines.
