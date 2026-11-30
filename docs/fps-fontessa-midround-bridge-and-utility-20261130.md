# Fontessa Bridge Traversal, Mid-Round Coordination & Utility Accuracy (2026-11-30)

## Summary
Resolved the Fontessa A-site 2nd canal bridge invisible wall for human-controlled players, fixed mid-round T & CT tactical/coordination deadlocks informed by [`C:\Users\User\Documents\Code Projects\cs2-demo-analysis`](file:///C:/Users/User/Documents/Code%20Projects/cs2-demo-analysis/output/match_events.json), and completed the utility accuracy & layering upgrade across both Fontessa and Spillway.

---

## 1. Fontessa 2nd Bridge (`bridge[1]`) Human & Bot Traversal

- **Cause.** In [`applyMotion()`](file:///C:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveSimulation.ts#L6380-L6402), stepping smoothly down Fontessa's canal access stairs (`-1.0 m -> -1.2 m`) switched `moved.level` to `'canal'`. Because the step height (`0.2 m`) is `<= LIVE_STEP_HEIGHT`, `fallingToBank` was `false`, so `applyMotion()` called `terrainPathClear(p, moved)` -> `terrainConnector()`, which requires identical coordinates (`a.x === b.x && a.z === b.z`) and blocked the move at `z = 6.02`. Stepping south off `canal-stair-landing-0` (`z = 2.8..4.2`) back onto `'street'` had no `canal -> street` transition either, blocking at `z = 3.11` (and likewise blocking the east crossing `bridge[3]` at `z = 5.81` / `z = 9.54`).
- **Fix.** Updated [`applyMotion()`](file:///C:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fps/fpsLiveSimulation.ts#L6380-L6402) to transition both `street -> canal` and `canal -> street` across `canalArea` boundaries whenever `levelAllowed(moved)` is true, `!riverWater(moved)`, and `groundHeight(moved) <= span.footY + LIVE_STEP_HEIGHT`, bypassing the point-equality `terrainConnector` rejection on `smoothLevelStep`.
- **Route layout.** From A site on Fontessa's 2nd bridge (`x = -21..-16`), the sunken canal bank drops to `-1.2 m` (`z = 2.9..5.6`), so walking N->S descends the west canal stairs (`x = -20.5..-18.5`), crosses east around the side stairs (`x = -16..-12.7`) up onto the south landing (`z = 2.8..4.2`), and crosses south over the bridge deck; S->N returns directly across the bridge landing and up the west canal stairs without hitting any invisible wall. Deep canal water remains blocked.

## 2. Mid-Round T & CT Conflict Resolution (CS2 Pro Demo Reference)

Reference telemetry from `cs2-demo-analysis/output` (`30` live rounds, `10,000` player tick samples: T `10.6 m` mean pack spread vs CT `24.4 m`, `41.3 s` median first kill, `30.9 s` median kill-to-plant, `298` mid-round utilities) highlighted four conflicts in the simulation:

1. **T Spawn carrier & escort deadlock (`refreshRoundDuties()`, `decide()`).**
   - `refreshRoundDuties()` no longer marks the bomb carrier isolated with `<= 2` allies alive or during an active T `rotate` call, and clears `escortId` once within `< 9 m`.
   - `decide()` excludes the escort (`a.escortId !== p.id`) from `packMates`, skips active-`rotate` holdback so the carrier advances decisively, and moves the escort **ahead** of the carrier toward `primary` (`4.2 m` lead) instead of pulling back toward T spawn.
2. **Short `rotate`/`reinforce` order lifetime & stale CT `territoryTask` (`reassessTacticalOpportunity()`, `decide()`).**
   - Scaled `rotate`/`reinforce` order duration from `6 s` to `Math.min(18, Math.max(8, Math.ceil((choice.travelSeconds || 6) + 4)))` so cross-map rotations finish before lapsing.
   - Cleared conflicting `territoryTask` and `flankTiming` on `rotate`/`reinforce` responders and added `soleSiteGuard` in CT `decide()` so the sole remaining opposite-site defender clears wandering free-flow pushes and keeps their site covered.
3. **Mid-round `continue` & probe loitering (`evaluateLiveTacticalOpportunities()`, `decide()`).**
   - Decayed passive `continue` score as `remaining` drops below `65 s` (`midRoundUrgency`) and shortened `staleContinue` from `5 s` to `4 s` (`fpsLiveOpportunities.ts`).
   - Shortened exhausted-probe idle wait in `decide()` from `3.0 s` to `1.2 s`.
4. **Execute secondary-burn trade disruption (`updateExecute()`).**
   - Excluded `entry`'s paired trader (`a.tradeFor !== entry?.id`) from secondary `burnThrowers` and gated multi-burn layering to `age < 3.5 && burnThrowers.length >= 2 && candidates.length >= 4` so paired traders keep their rifles up (`tradedPct.T` rose from `6.3%` back to `16.0%` on Fontessa).

## 3. Utility Accuracy & Layering

- **`readPath()` cliff fix (`fpsUtilityBrain.ts`).** Interpolates `slopeFloor = fromFloor + (toFloor - fromFloor) * sMid` against `localFloor` so multi-elevation stair treads (`control-deck-b-stair-*`, `bridge-north-stair-*`) pass while vertical cliff walls above local terrain are detected.
- **Analytical HE range/fuse guards (`throwUtility()`).** Rejects `under-overhang` HE/incendiary trajectories `> 12 m` and non-remembered non-`over-cover` ad-hoc HEs whose `flightTime` exceeds `heFuse + 0.24 s`.
- **Layered mid-round & post-plant utility (`useInformationUtility()`, `usePostPlantUtility()`).** Adds CT choke delay smokes (`0.56` threshold, `!p.tradeContext && !p.tradeSwing`), support & CT site-partner pop-flashes gated by `concealedFlash` and strict `exposure === 0` / `!recentPostFlash` safety, plus T post-plant retake-choke smokes (`remaining > 16`, `9..22 m` from bomb) and defuse-sound counter-flashes.

## 4. Verification

- **TypeScript, Vite & worker bundle:** `npx tsc -b`, `npm run build` (`vite ✓ built in 3.23s`), and `node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs` all exit `0`.
- **Focused & regression tests:** Across `28` targeted FPS, human-control, formation-dependency, and round-responsibility test files (`250` tests total), **`248/250`** pass (`0` failures across `26` files including `fpsFontessaMidroundAndBridge20261130.test.mjs` `4/4`, `fpsUtilityAccuracyAndLayering20261129.test.mjs` `4/4`, `fpsHumanAiDecisions20261122.test.mjs` `6/6`, `fpsRoundResponsibilities.test.mjs` `18/18`, `fpsLiveFormationDependencies.test.mjs` `10/10`, and `fpsUtilityBrain.test.mjs` `23/23`; `2` pre-existing assertions fail in `fpsLiveCombatDecisions.test.mjs:78` `8 !== 6` and `fpsRoleInteraction20261117.test.mjs:109`).
- **Fontessa serial audits (`seeds=101,202`, `rounds=8`, `16` rounds):**
  - `tWinPct`: **`43.8%`** (`avgLiveRoundSeconds: 53.108 s`, `firstDeaths T/CT: 6/10`, `plants: 8`, `defuses: 4`, `explosions: 0`)
  - `tradedPct`: T **`11.9%`**, CT **`9.6%`**
  - `teamFlashPct`: **`0%`** (`9` thrown, `44.4%` achieved, `0.763 m` error); `smoke` **`88.9%`** (`2.159 m`); `incendiary` **`100%`** (`0.384 m`); `he` **`100%`** (`1.735 m`)
  - `stuckEpisodes`: **`0`** (`0 s` total); `stares`: `10` (`1.5` per 100); `T still`: **`10.1%`** (`380/3767`, `mean wait: 22.1 s`); `stepMs p50: 0.7 ms` (`liveStepMs p50: 1.02 ms`, `max: 47.53 ms`)
