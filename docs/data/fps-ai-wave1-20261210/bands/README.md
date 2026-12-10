# Owner-band baselines and P8.1 perch check (2026-12-10, audit only)

Source: W1-1 snapshot (`fpsLiveSimulation.ts` 726c1d798570), Fontessa, `score-cs2-realism.mjs` with `--retake-trace`, seeds 101/202, 303/404, 505/606 × 16 rounds (96 rounds). Wilson 95% intervals.

| Measure | Count | Rate [95%] | Owner band | Met |
|---|---|---|---|---|
| T win | 59/96 | 61.5% [51.5, 70.6] | 42–56% | no (high) |
| Plant rate | 60/96 | 62.5% [52.5, 71.5] | – | – |
| Post-plant T win | 51/60 | 85.0% [73.9, 91.9] | 50–60% | no |
| CT post-plant saves | 48/60 | 80.0% [68.2, 88.2] | 5–10% | no |

- The scorecard's save count (`score-cs2-realism.mjs:224`) marks a planted round as a save if, at any tick after the plant, the CT order is `save:` or any CT has `decision === 'save'`. One CT for one tick counts, so it overstates a team save. Wave 3 should measure the owner's meaning (the team decision) separately.
- Retake traces (60 planted rounds): with CTs outnumbered at the plant (35), T won 35/35; a CT came within 8 m of the device in 7 and tried a defuse in 1. At even numbers or better (25), a CT reached the device in 19, tried a defuse in 10, and T won 16. Endings: 44 detonated, 9 defused, 7 eliminations.
- Earlier revisions, seeds 101/202 × 16 rounds: before Wave 0B (`2ee3c8b`) T win 23/32, post-plant T win 18/21, saves 71%; increment 3 (`d64798c`) 27/32, 25/27, 85%; `9eb8194` 28/32, 24/26, 85%; snapshot 23/32, 19/21, 86%. The misses predate Wave 0B; differences between revisions are within the noise of 32 rounds.

**P8.1 perch danger: confirmed.** `livePositionDanger` (`fpsLivePositionDanger.ts:147`) measures at `safePoint(centre)` when the centre is not walkable. All 8 Fontessa perch tops sit inside their crate, so the danger is measured at a floor node 1.05–1.71 m away at floor height, while the sightline check in `selectPerchForHold` uses the crate top. Within 21 m of a site, 4 perches are rated more dangerous and 1 less dangerous than they are (`perch-danger.txt`). B's site centre is not walkable either, so its `watchDanger` (5.325) is measured at a snapped node and the `≤ watchDanger + .08` filter passes everything there (`site-danger.txt`). Smallest fix: an optional stand point that skips the snap and sets `jumpY` to the stand height, with the height in the cache key.

Not checked: timing, Spillway, more seeds, perch-selection rates in live matches. The replication script approximates `livePositionDanger` (no coverStep or head-blocker shortcut).
