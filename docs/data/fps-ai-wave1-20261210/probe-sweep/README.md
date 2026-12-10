# Probe sweep (fork a, 2026-12-10)

Source: the frozen W1-1 snapshot (before W1-2). The probe is `EsportsClash.Web/scripts/probe-decision-lifecycle.mjs` with the opt-in flags `--reassessment`, `--waits` and `--commit-ends` (added by this fork; probed and plain runs are identical, see `determinism-101-202.json`).

Sweep: think scale 0.5 / 1 / 2 × seeds 101, 202, 303 × 16 rounds (48 rounds per arm). `sweep-summary.json` aggregates; `aggregate.mjs` builds it; `run-all.sh` ran it.

Findings (per actor-minute, T/CT, scale 1): decides 118/118, label flips 23.5/27.6, choice changes 1.6/9.5, quiet reversals 2.33/1.61, productive wait share .75/.77, T win 68.8% (48 rounds; all arms 56–69%).
- CT defense holds ended without a recorded reason (fixed in audit §29).
- T approaches were mostly replaced before their timer (1,211 replaced, 133 arrived); follow links cleared after a median 1.4 s (supports P10, audit §23).
- Halving the think rate cut decides 41% but label flips only 6–12%.
- About 25% of new caller contacts changed no order within 15 s; observation→order median 1.5–2.5 s CT, 2.7–4.9 s T.

Not checked: the wait classifier matches action text and was not validated against replays; latency attribution counts cadence changes; no Spillway, no wall-clock timing, no break tests of the instrumentation.
