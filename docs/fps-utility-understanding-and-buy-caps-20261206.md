# Bot Utility Understanding, CS2 Buy Caps & Early Smoke Play (2026-12-06)

## Summary
- **CS2 per-round utility purchase caps & purposeful drops** ([fpsLiveEconomy.ts](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveEconomy.ts), [fpsLiveSimulation.ts](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveSimulation.ts)):
  - Exported `LIVE_UTILITY_ROUND_BUY_LIMIT = { flash: 2, smoke: 1, incendiary: 1, he: 1 }` and enforced per-player round purchase quotas separately from carried-over inventory.
  - Restricted buy-phase `utilityStock` donations to non-eco, non-pistol rounds, within the donor's unspent CS2 buy quota, and only when a teammate actually has carry capacity (`projected`) — eliminating the 11 surplus spawn-floor grenade drops on full buys (`31 -> 20` team grenades).
  - Updated `stepLiveDrops()` so the bomb carrier keeps their own smoke (`kind !== 'smoke'`) and mid-round lineup drops require execute phase plus `utilityStockpiling`/`utilitySharing` drive (or low HP); capped non-execute `funnelTeamSmokes()` pool at 2.
- **Map-derived safe smoke staging & relocated launch release** ([fpsSmokePlanner.ts](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsSmokePlanner.ts), [fpsLiveSimulation.ts](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveSimulation.ts)):
  - `liveSmokeStagingSpot()` keeps staging strictly farther from enemy spawn than the target, behind the target along the spawn-to-spawn axis, on the team's own half for opening/control smokes, biased to the matching wing, and scored with `livePositionDanger` over the top 4 shortlisted nodes.
  - Fixed `move()`'s lineup arrival check to compare against `this.smokeLaunchSpot(p, lineup)` instead of raw `lineup.position` so relocated lineups actually aim and release instead of stalling in `Holding`.
- **Weapon-agnostic concealment smokes & continuous early-round utility understanding** ([fpsLiveSidePriorities.ts](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveSidePriorities.ts), [fpsLivePlanning.ts](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLivePlanning.ts), [fpsLiveTacticalMind.ts](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveTacticalMind.ts), [fpsLiveTerritory.ts](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveTerritory.ts), [fpsLiveSimulation.ts](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveSimulation.ts)):
  - Added `evaluateConcealmentSmokeScore()` so riflers as well as short-range guns continuously score crossing/concealment smokes from lawful sightlines, uncertainty, attributes (`Utility`, `Positioning`), and tendencies (`visionDenial`, `intentConcealment`, `exposureMinimization`, `openingUtility`, `earlyAggression`), preferring clean direct throw lines.
  - Threaded active `knownSmokes` into `createLiveRoutePlanner()` (88% exposure reduction on smoke-occluded threat sightlines) and `rankLiveTacticalPlays()` (alongside continuous `earlyCaution`).
  - Scaled early CT territory crunches (`composeFreeDefenseTerritory`) and spawn-timed Mid opening peeks continuously with `earlyAggression`/`openingPick` vs `exposureMinimization`/`Positioning`/`Utility`.

## Before vs. After Measurements (Fontessa)
| Metric | Pre-Change Baseline | After |
|---|---|---|
| Full-buy team grenades (`utilityStock` dumped) | 31 (11 dumped) | 20 (0 dumped) |
| Balanced70 smokes thrown ≤ 20 s (8 rds, seed 101) | 6 (2 T + 4 CT) | 15 (6 T + 9 CT) |
| Balanced70 kills ≤ 20 s with 0 active smoke | 26 / 30 (87%) | 14 / 29 (48%) |
| Balanced70 victims ≤ 20 s holding unused smoke | 20 / 30 (67%) | 12 / 29 (41%) |
| Attribute contrast: `HighUtilPos_Passive` vs `HighEntry_LowUtil_Aggro` | — | 25 vs 21 smokes; 34.6% vs 60.4% died w/ smoke; 2.75 vs 3.13 kills/r ≤ 15 s |
| `diagnose-utility-purposes` `CROSSING_PROTECTION` (seeds 101,202) | 5 (0/5, err 4.65 m) | 15 (7/15, err 4.00 m) |
| `diagnose-utility-purposes` `ANTI_RUSH` smokes | 5 (5/5) | 12 (12/12, err 1.26 m) |
| `score-cs2-realism` Adaptation / Side Balance / Overall (16 rds) | 43.6 / T 6-16 / 82.1 | 71.8 / T 9-16 / 78.9 (8-Pillar 82.1, Gunplay 100) |

## Verification & Break-Tests
- New break-tested suite [fpsUtilityUnderstanding20261206.test.mjs](file:///c:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fpsUtilityUnderstanding20261206.test.mjs): **7/7 pass**, all 7 confirmed to fail on in-place deliberate breaks and reverted cleanly.
- Focused suites: `fpsLiveCorrections20261117` (10/10), `fpsUtilityBrain` (23/23), `fpsBotDecisions20261205` (12/12), `fpsBridgeBombAndBuy` (20/20), `fpsFightQualityUtilAndSens20261202` (9/9), `fpsSmokeLineupIntegration` (1/1), `fpsSidePriorities20261201` (8/8).
- Build & worker: `npx tsc -b`, `node scripts/build-worker-engine.mjs`, `node --check dist-worker/fps-engine.mjs`, and `npm run build` all pass.
- Root `npm run check:game`: 1,039 tests (1,006 pass, 23 fail, 10 skipped) prior to the `maxRange = 24` Spillway staging fix that resolved both `fpsLiveCorrections20261117:24` and `fpsUtilityBrain:217` (verified 40/40 pass afterward).

## Opening utility and contested space scoring

The utility judge requires measured landing error for smoke accuracy. The shared scorecard and official fixture report also measure what the team did during the first 25 seconds of the live round. A T smoke earns crossing credit when it cuts an actual sightline to a moving teammate and the teammate advances at least 3 m along a walkable site route while that cover is useful. A CT smoke earns delay credit when it blocks the sightline of an approaching T who then stalls for two seconds. Only the first smoke covering a sightline can claim that protection, and each credited advance or delay is counted once.

Other early grenades count as effective when their existing purpose outcome resolves in the opening window without measured friendly damage or blinding. A forward or deep map-control zone counts as contested when both sides have reachable presence. The tracker credits the first side to occupy the zone without opposition for three continuous seconds. The CLI and official report show the T and CT counts. Full-scorecard thresholds for these metrics are design targets. Checks were skipped as requested.
