# Live tactical forecasts and team spacing (2026-12-02)

The tactical planner evaluates site holds, elevated angles, connectors, information pushes, intercepts, splits, fakes, anti-flank positions, covered fallbacks, and objective routes. It scores all candidate destinations before making exact route and sightline queries for the leading positions and active assignments. CTs retain an available territory or pinch route while they temporarily cover another angle. The quiet opening still gives the planned Mid window and gallery holds a decaying prior.

The team forecast refreshes every 0.35 seconds from delivered reports, public deaths, same-level teammate sightlines, the objective clock, and previously observed tendencies. The graph projects observations through the same navigable connections players use. Its probability mass adds up to the remaining enemy count and its area signal measures support from observations. A recent clear reduces the weight of old reports locally. A bot can pre-aim around a corner predicted from its own motion samples for up to five seconds. Only recent, precise sightings can support a prefire.

The position score uses the current positions, intended destinations, and watch angles of all living teammates. It discounts duplicate lines, rewards complementary crossfires and angled trade support, and weighs exposure over the first six seconds of travel. Wounded players place more value on being behind cover or within a short move of it. Team calls, prepared utility, proactive flashes, and hold pre-aim use the forecast as uncertain evidence. The radio describes a quiet lane as the result of a check.

## Reproduce the measurements

Run the following from `EsportsClash.Web` using Node 22.18.0. Run the maps serially when comparing step time.

```powershell
node --experimental-strip-types scripts/audit-live-polish.mjs --map=fontessa --seeds=101,202 --rounds=4
node --experimental-strip-types scripts/audit-live-polish.mjs --map=spillway --seeds=101,202 --rounds=4
node --experimental-strip-types scripts/score-cs2-realism.mjs --maps=fontessa,spillway --seeds=101,202 --rounds=8 --json
node --experimental-strip-types --test src/fpsLiveTacticalMind20261202.test.mjs src/fpsTacticalEmergence.test.mjs
```

The polish audit samples every 15 live simulation steps. A cluster contains two non-trading teammates within 4 m and 1.6 m of elevation, with headings within 30 degrees and focus in the same callout. Quiet triples require all three pair comparisons to match and each player to have gone two seconds without a shot and have no target. Goal diversity counts distinct callouts for living players' goals at each sample. Selected tactical keys come from the recorded coordinated-approach and defense selections. The pre-change run used the same sampler against the working tree on `main`.

## Eight-round polish audit

| Metric | Fontessa before → after | Spillway before → after |
|---|---:|---:|
| Live samples | 950 → 1,141 | 1,322 → 1,098 |
| Same-lane clusters, either team | 44.0% → 16.2% | 25.5% → 32.4% |
| Same-lane clusters, T / CT | 15.0% / 36.8% → 9.9% / 9.2% | 21.4% / 8.7% → 28.4% / 8.7% |
| Quiet triple samples, T / CT | 2 / 40 → 2 / 12 | 22 / 5 → 36 / 0 |
| Mean occupied callouts, T / CT | 2.43 / 2.27 → 1.98 / 2.79 | 2.40 / 2.13 → 2.34 / 2.77 |
| Mean goal callouts, T / CT | 3.00 / 2.59 → 2.42 / 3.16 | 3.12 / 2.20 → 3.29 / 3.12 |
| Distinct recorded tactical keys, T / CT | 19 / 15 → 16 / 34 | 18 / 6 → 19 / 37 |
| Distinct decision/action pairs, T / CT | 224 / 182 → 196 / 218 | 238 / 187 → 198 / 171 |
| Traded deaths, T / CT | 25.8% / 12.0% → 16.7% / 17.4% | 16.0% / 6.5% → 38.1% / 0% |
| T wins and plants | 37.5%, 3 → 25.0%, 6 | 62.5%, 7 → 75.0%, 4 |
| Long whiffs | 4 → 4 | 8 → 8 |
| Team flashes | 15.8% → 26.3% | 0% → 0% |
| Stuck episodes and team kills | 0 / 0 → 0 / 0 | 0 / 0 → 0 / 0 |
| Step p50 | 1.06 ms → 0.66 ms | 0.81 ms → 0.70 ms |
| Live step p50 | 1.50 ms → 0.91 ms | 1.04 ms → 0.94 ms |

## Sixteen-round CS2 realism scorecard

| Metric | Fontessa before → after | Spillway before → after |
|---|---:|---:|
| Realism | 88.5 (S) → 88.8 (S) | 86.5 (S) → 81.1 (A) |
| Mean player rating | 1.00 → 0.94 | 1.00 → 1.03 |
| T wins | 56.3% → 37.5% | 50.0% → 43.8% |
| Post-plant T wins | 77.8% → 60.0% | 75.0% → 50.0% |
| CT retake trickle rate | 0% → 27.3% | 25.0% → 66.7% |
| CT post-plant saves | 11.1% → 30.0% | 50.0% → 41.7% |
| Team flashes | 11.1% → 7.7% | 0% → 4.0% |

Combined realism fell from 87.5 to 84.9. Spillway's smaller CT retake groups, lower CT trade rate, and remaining T clustering are the largest behavioral shortcomings in these samples.

## Tests

Each of the six tactical regressions was broken in an isolated copy and restored. They detected a forced first hold, removed Mid choices, a truncated projection, premature use of undelivered reports, a disabled crossfire reward, and an HP-independent exposure score. The replay collision and observer-independence contract passed on seeds 17 and 42 for 3,600 audited ticks and 3,600 scheduled ticks.

The isolated emergence suite passed 7/7 at 1.707 ms/tick over three seeds and 13,500 ticks. TypeScript, the regenerated worker bundle, the worker syntax check, and the root production build passed. Both browser previews rendered the match canvas and advanced from the buy phase into the live clock at `http://localhost:5173/#fps-simulation` without an uncaught application exception.

`npm run check:game` passed 901 of 918 tests. The architecture and design checks passed. The 17 failing cases reproduced against the original working tree. The requested suites kept their pre-change result of 119/122. The three failures in `fpsLiveTactics.test.mjs` cover the post-plant clock-play label, the rifle staying equipped in the knife-travel fixture, and the support player omitting a preparatory flash in the pop-flash fixture. The official MR15 match passed and the full-suite emergence run averaged 4.788 ms/tick.
