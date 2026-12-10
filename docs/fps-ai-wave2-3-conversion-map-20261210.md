# Conversion map: authored map points → generated candidates (Waves 2–3)

Audit only, read-only. Source is the W1-1 snapshot (`fpsLiveSimulation.ts` 726c1d798570) on 2026-12-10, about 22:45. Line numbers are current and will drift, so each one is cited with its function. This map builds on the Wave 2 and Wave 3 gap checks (`docs/fps-ai-wave2-gapcheck-20261210.md`, `docs/fps-ai-wave3-gapcheck-20261210.md`); it does not repeat their plans. Abbreviations: **sim** = `fpsLiveSimulation.ts`.

## 0. Owner rules applied, and what this map adds

The owner rules (2026-12-10):
- Authored go-here lists leave bot behaviour.
- Authored holds, entries and flash points used as utility targets and job lanes are generated as well.
- Fixed points stay only as test fixtures; unused ones are deleted.
- Callout names and area labels stay.

The gap checks covered the CT-side rotations (P3 step 5), retake staging (P8.2), the execute utility recipe (P9) and duty lanes (P12). **This map adds what they did not list:**

- (a) The **T-side** go-here lists (entries, rally, staging, assault extras, lurk points, plant spots, post-plant spots, mid points). No proposal owns them; §4 assigns them.
- (b) **Inline coordinates in code**, outside the map definitions:
  - the aggressive-pair points in `openingDefenseAssignment`;
  - the Fontessa `baseEscapes` in `planLiveBombEscape`;
  - the dead `plantChoices` fallback in `fpsLivePlanning.ts`.
- (c) **Non-movement readers** of the same fields: aim and watch pools, area-membership tests, smoke grading, nav prewarm and the buy range estimate. While any of these remain, a list cannot be deleted. §1.D lists them.
- (d) The **territory zone anchors and the CT tactical-play pool**. Both are built from authored lists, although a code comment says "from static map geometry".

Map scope:
- Fontessa runtime = `getFontessaExhibitionRuntime()` (`fpsLiveMap.ts:1491`). It spreads `FONTESSA_BASE_DEFINITION.tactical` (`fpsLiveMap.ts:1252–1305`) and `LIVE_TACTICAL` (`:1102–1121`), overriding only `chokes`, `mid.window`, `assaultExtras` and `callouts` (`:1513–1593`).
- Spillway is disabled (`ENABLED_LIVE_MAP_IDS = ['fontessa']`, `fpsLiveMapRegistry.ts:15`). Its definition (`fpsSpillwayMap.ts:333–460`) has the same fields and is read by the same code, so it converts with Fontessa. Its tests are skipped.

## 1. Authored lists and fields that bot behaviour reads

Types: `LiveSiteTactics` / `LiveTacticalProfile` (`fpsLiveMapTypes.ts:77–131`).
Fontessa values: `LIVE_TACTICAL` (`fpsLiveMap.ts:1102`), `FONTESSA_BASE_DEFINITION.tactical` (`:1252`), `LIVE_MID` (`:1125`), `LIVE_MID_WINDOW` (`fpsLiveTerrain.ts:13`), `LIVE_B_APARTMENTS.hold` (`fpsLiveTerrain.ts:8`), `LIVE_MARKET_PASSAGE` (`fpsLiveMap.ts:1132`).
Spillway values: `fpsSpillwayMap.ts:333–458`.

### A. CT go-here (movement destinations)

| Field (defined) | Reader: function, file:line | Decision it drives | Generated replacement that exists | Owner |
|---|---|---|---|---|
| `[site].holds` (`fpsLiveMap.ts:1109/1118`; SW `:339/:358`) | `decide` CT block, the `selectSmartDefenseHold` pool, sim:8036 | CT hold choice (authored + generated mixed) | `liveSiteHolds(map, site, attackers spawn)` (`fpsLivePositionDanger.ts:279`), already in the same pool | P3 step 5 |
| same | `decide` `staticRoles` ablation, sim:8084–8091 | ablation hold rotation | n/a. The ablation can keep fixture-free generated holds, or be dropped | P3 |
| same | `decide` crossing-cover goal, sim:8102 (`tactical[coverSite].holds[0]`) | goal of the cover player in a crossing check | `liveSiteHolds` top-ranked for `coverSite` | P3 |
| same | `openingDefenseAssignment`, sim:4967 (`B.holds[3]`/`[0]`, `anchorGallery`), 4969 (SW `rotatorDeck`), 4971 (SW `aggressivePair`) | fixed opening spots per playbook flag | perch and upper holds (P8.1), `liveSiteHolds` | P3 (+P8.1) |
| inline `{3:{x:17,z:-10},4:{x:23,z:-6}}` (sim:4971, Fontessa only) | `openingDefenseAssignment` (`aggressivePair`) | forward pair spots by CT slot | **none, needs a generator**: forward contest nodes on the T approach, e.g. the zone generator below | P3 step 2 |
| `mid.underpass.west/east` (`fpsLiveMap.ts:1128`; SW `:374`) | `openingDefenseAssignment` (`midPushPair`), sim:4975 | Mid pair spots by slot | **none**, needs a mid generator (see `mid.*`) | P3 |
| `mid.window.hold` (`LIVE_MID_WINDOW.hold`) | `openingDefenseAssignment` (`flexMid`), sim:4964; `startRound` buy range, sim:880 | the CT_FLEX opening spot | upper-level hold scoring (P8.1 step 5) | P8.1 |
| `anchorPoints[site]` (`fpsLiveMap.ts:1296`; SW `:452`) | `decide` deep hold `pool[(round+slot)%n]`, sim:8067–8072 | deep anchor spot (slot rotation) | `liveSiteHolds` ranked by depth and concealment (no generator change, only a selection term) | P3 step 5 |
| same | `startRound` buy-range estimate, sim:880 | expected engagement range → weapon buy | `liveSiteHolds` | P3 (non-movement, §1.D) |
| `[site].retakeStaging` (`fpsLiveMap.ts:1258/1271`; SW `:344/:363`) | `decide` responder rotate/reinforce `support[indexOf(id)%n]`, sim:8119–8120 | responder destination (slot rotation) | `discoverSiteCorridors` CT-side sectors (`fpsLivePlanning.ts:369`; already the fallback at sim:7606, 7646) | P3 step 5 |
| same | `anchorFallback` nearest staging, sim:4951–4952 | outnumbered anchor fallback point | corridors, or `chooseSaveSpot` (sim:2395, nav graph) | P3 |
| same | `decide` defuser wait stage, sim:7606–7607; IGL staging, sim:7646–7647; `evaluateRetakeCohesion` `stagingPoints` (sim:7634 → `fpsSpatialAwareness.ts:655–657`, `rank % n`) | retake staging spots | corridors (P8.2 step 4 structure points) | P8.2 |
| `[site].holds`, `.postPlant`, `.retakeExtras` (`fpsLiveMap.ts:1257/1270`; SW `:343/:362`) | `liveRetakeApproaches` (`fpsLiveBrain.ts:83–90`), used by `decide` retake, sim:7666 | non-defuser retake approach candidates | the 7 m ring (same function) + `discoverSiteCorridors` (same function, `:95–103`) | P8.2 |
| `LiveTacticalProfile` points via `mapTacticalPlays` (`fpsLiveTacticalMind.ts:356–395`): holds, entries (info), retakeStaging, `anchorPoints`+postPlant+postPlantCheeky+rally (fallback), `mid.splits`, `lurkPoints[site][0]` (anti-flank), staging+rally (fake), `mid.control/window/underpass` | `liveTacticalPlays` → `rankLiveTacticalPlays`, used by `chooseDefensePosition` (sim:5038) and the T probe score (sim:7794) | the CT play pool (`hold:A:i`, `info:`, `retake:`, `fallback:`, `split:`, `anti-flank:`, `fake:`, `mid:*`); the keys feed `tacticalChoice`, retention and the scorecard's option diversity | partial: the `intercept:` plays (`:398–410`) are generated from belief pockets; the rest **needs generation**: holds from `liveSiteHolds`, info/fake from corridors, anti-flank from the lurk generator, mid from the mid generator | P3 step 2/5 |
| `lurkPoints[site][0]`, `rally[0]`, `staging[0]`, `entries[0]`, `mid.approach/control` | `buildMapControlZones` (`fpsLiveTerritory.ts:81–130`) → `this.mapZones` (sim:460) → `composeFreeDefenseTerritory` (sim:3302), `evaluateEmptySpaceExpansion` (sim:8139), zone refresh (sim:7105) | territory zone anchors = CT forward and deep task destinations | **none, needs a generator**: zone anchors from nav nodes banded by `sideFrac` and lane (the function already has `pickReachable` / `blendToward`; replace its seeds with nav-graph lane nodes from corridors) | P3 step 2 |

### B. T go-here (movement destinations). No gap check owns these.

| Field | Reader | Decision | Replacement | Proposed owner |
|---|---|---|---|---|
| `[site].entries` (`fpsLiveMap.ts:1106/1115`; SW `:336/:355`) | `liveAssaultApproaches` (`fpsLiveBrain.ts:63–80`) → approach choice in `decide` (sim:7781, 7797, 8203), lurk release (sim:2513), `executeGoal` (sim:2314), recon flash pool (sim:6688) | T approach candidates (`A:entry:i`) | `discoverSiteCorridors` entries, already merged into the same list (authored ones win de-dup at 3.5 m, `:73–75`) | P3 step 5 (T), with P10's retention keys |
| `[site].holds` as `A:clear:i` | `liveAssaultApproaches` `:68` | "clear a hold" approach | corridors + `liveSiteHolds` (T reads them as believed CT spots) | P3 / P5 |
| `assaultExtras(site, from)` (`fpsLiveMap.ts:1283–1295`, Exhibition filter `:1553`; SW `:441`) | `liveAssaultApproaches` `:65` | flank, pocket and mid-split approaches with `from.z` gates | corridors (flank purposes); `mid.splits` → the mid generator | P3 |
| `[site].entries` | `executeGoal`, sim:2294 (staged cover at nearest entry), 2302 (`mainEntry` for split filter) | staged-execute cover spot; split reference | corridor entry nearest the lead | P3 |
| `mid.splits[site]` (`fpsLiveMap.ts:1130`; SW `:382`) | `executeGoal` fallback, sim:2306; `attackLurkGoal` mid candidate, sim:2520; evaluator split runner, sim:5554/5794 | mid-split runner goal | non-entry corridors (already preferred at sim:2303) | P3 |
| `lurkPoints[offSite]` (`fpsLiveMap.ts:1300`; SW `:456`) | `attackLurkGoal`, sim:2480–2481 (positioned test), 2517–2519 (candidates) | lurk destination | **none, needs a generator**: off-site nav nodes scored by `evaluateLiveFlankOpportunity` (already the scorer; only candidates are authored) | P3 |
| `[site].rally` (`fpsLiveMap.ts:1105/1114`; SW `:335/:354`) | `decide` carrier rally, sim:7753 | carrier waits at the nearest rally | `chooseRegroupPoint` (sim:2456, nav graph, lawful threat) | P3 (or P10/P18 carrier commitment) |
| `[site].plantChoices` (`fpsLiveMap.ts:1259/1272`; SW `:345/:364`) + `style` strings | `planLivePlant` (`fpsLivePlanning.ts:26–41`, called sim:7462); return-time targets in `attackLurkGoal` (sim:2489) and `updateExecute` (sim:1982) | plant spot and its open/covered `styleBias` | **none, needs a generator**: walkable samples inside `siteRadii`/`LIVE_PLANT_RULES.radius`, with "open/covered" from sightlines to corridor mouths, not style strings | P3 (P5 later) |
| `[site].postPlant`, `.postPlantCheeky` (`fpsLiveMap.ts:1110/1119`, `:1256/1269`) | `planLivePostPlant` (`fpsLivePlanning.ts:45–95`, called sim:5138; slot fallback `pickPool[slot%n]` `:89–91`) | T post-plant spot | `liveSiteHolds(map, site, defenders spawn)` (the generator takes any origin; it is never called with the CT origin) | P3 (+P4 for weights) |
| `[site].retakeEntrances` (`fpsLiveMap.ts:1255/1268`) | `planLivePostPlant` watch lanes `:46–49`, `entrances[(i+slot)%n]` | the lane each T post-plant player watches | CT-side corridors (`discoverSiteCorridors`) | P3 |
| holds+entries+postPlant of both sites | clutch isolation pool, sim:8395–8406 (`selectClutchIsolationPoint`) | 1vX isolation spot | nav nodes within 16 m (the function's own reach) + `findCover` | P3 |
| inline `baseEscapes` (13 points, `fpsLivePlanning.ts:227–229`, Fontessa) / staging+holds+mid (other maps) | `planLiveBombEscape` (sim:7297) | blast-escape destination | the 12-point rings in the same function (`:230–232`) + nav nodes beyond `safeDistance` | unowned; small, any W2 increment |

### C. Utility targets and job lanes (owner rule of Wave 3). The gap checks cover them; listed so the deletion is complete.

| Field | Reader | Use | Replacement | Owner |
|---|---|---|---|---|
| `[site].holds`, `.entries`, `.flash` | `buildCallUtilityPlan` sim:5360–5412 | molly/HE/flash/smoke targets in every mode | danger lines, belief pockets, corridors (P9 step 3) | P9 |
| `positions.holds` | `updateExecute` burn targets sim:2136, HE targets sim:2160 | fallback targets | same | P9 |
| `positions.flash`, `.entries` | `updateExecute` sim:2190, 2197 | entry-flash point and fallback threat | `siteFlashThreats` beliefs/habits + generated holds | P9 |
| `[site].holds` | `siteFlashThreats` "common", sim:2736–2745 | flash threats after beliefs and habits | `liveSiteHolds` | P9 |
| entries, rally, staging, holds, `mid.*` | `useInformationUtility` smoke lanes sim:6346–6351, molly targets sim:6428–6433 (`earlyHomeGate = entries[slot%2]`), recon-flash pool and plausibility sim:6688–6695 | reactive utility candidate pools | corridors, `liveSiteHolds`, pockets (already in the same pools) | P9 |
| `[site].postPlant` | `usePostPlantUtility` sim:6228 | T post-plant molly/flash hold point | post-plant generator (§1.B) | P9 |
| holds, staging, rally, entries, postPlant, `anchorPoints`, retakeEntrances, `mid.*` | `liveSmokeRequest` (`fpsSmokePlanner.ts:397–429`), called for `roundSmokes` at round start (sim:1427) and fresh executes (sim:1442) | smoke planner watchers, exposures and corridor | `liveSiteHolds` is already mixed in (`derivedHolds`); corridors for exposures and corridor | P9 |
| `[site].entries` (Ts), site centre (CTs) | `refreshRoundDuties` travel, sim:614–621 | duty allocator travel input | corridor entries + `pathLength` (P12 step 2) | P12 |
| staging, holds, flash, entries, postPlant, retakeStaging | `fpsUtilityPracticeTargets` (`fpsUtilityBrain.ts:995–1008`), offline `scripts/train-utility-brain.mjs` | seed-brain training targets (not a live choice) | `liveSmokeRequest` plans (already used for smokes, `:988–992`) | P9. Retraining changes the committed seed `fps-utility-brain.json`, a frozen artifact: owner note |

### D. Non-movement readers of the same fields. Each blocks deletion; none is a go-here.

Replace each with the same generated sets; no new owner decision is needed except the starred rows (*).

| Reader | Fields | Kind |
|---|---|---|
| `chooseDefensePosition` sim:4990–5011 (`homeEntries` watch, lane uncertainty) and `hold:opening` watch sim:5071 | entries, `mid.window.watch` | watch/lane reference |
| CT hold block: `homeEntry` sim:8051, perch watch sim:8063, `selectSmartDefenseHold` `entries` input (`fpsSpatialAwareness.ts:248–282`) | entries | watch reference |
| `laneContact` sim:4826–4834 | entries, holds, `mid.splits` | region for evidence |
| `decide` watch pool `watchEntries` sim:8683–8692 → `selectComplementaryWatchPoint`; window watch override sim:8746 | retakeEntrances, retakeStaging, entries, postPlant, holds, chokes, `mid.*` | aim candidates |
| `preAim` hold pool sim:9535–9563, moving pool sim:9635–9655 | chokes, `mid.*`, retakeEntrances, postPlantCheeky, holds, entries, postPlant | aim candidates |
| entry angle-clear `tacticalAngles` sim:8414–8422 | holds, entries | aim candidates (the dynamic `clearAngles` exist alongside) |
| T post-plant `threatRef`/`pickHiddenWatch`/perch watch, sim:7530, 7538, 7577 | retakeEntrances, entries | watch reference |
| CT fake-defuse teammate `watchPoint = postPlant[slot%5]`, sim:11279 | postPlant | aim (also a teammate writing `watchPoint`, a P19-style ownership issue; outside this directive) |
| `anticipateLiveContact` gate (`fpsLiveAnticipation.ts:53–55`) | entries, retakeEntrances, `mid.*` | pre-aim at the sound's "gate" |
| `updateExecute` `grouped`/`entryNear`/`entryFight`/`blockingSmoke` sim:1978–1979, 1990, 1999, 2014, 2072, 2176 | entries, rally, holds | area membership |
| `reassessTacticalOpportunity` near/delay sim:5548–5553; fallback order point sim:5757 (`entries[0]`) | entries | membership; *the fallback point is a go-here → P3* |
| `callFromInformation` `nearSite` sim:5886, probe entry sim:5912; **CT probe with no evidence: `entries[worldRandom()<.5?0:1]`, sim:5968** | entries | *go-here, drawn on `worldRandom`; replace with corridor/pocket candidates scored; draws move to the decision stream, P3/P23* |
| `evaluateSmokeBloomInput` sim:1089–1124 | holds, entries, staging, rally, `mid.*` | *smoke grading input (five-factor grading is authoritative per CHECK). Switching the hypothetical watchers to generated holds changes grade values: reviewer re-baseline* |
| `startRound` nav warm-up `publicGoals`, sim:929–932 | entries, holds, `mid.*` | cache prewarm only; warm generated goals instead |
| `startRound` buy `expectedRange`, sim:878–882 | anchorPoints, `B.holds[3]`, `mid.window.hold`, entries, rally | buy input |
| `chokes` in `decide` chokeThreat sim:8244, `chooseEquipment` sim:9259, the TacticalMind `intercept:` plays, the corridor seed (`fpsLivePlanning.ts:280`) | chokes | geometry annotation: **keep** (see §2) |

## 2. Fixture-only, unused and kept entries

### Unused by anything. Verified with `git grep` over `EsportsClash.Web` (excluding `dist-worker`), `scripts` and `infrastructure`: **delete**.

| Entry | Where | Evidence |
|---|---|---|
| `LiveSiteTactics.smoke` | type `fpsLiveMapTypes.ts:82`; values `fpsLiveMap.ts:1108/1117`, SW `:338/:357` | no reader of `<site>.smoke` (all `.smoke` hits are inventory counts) |
| `LiveTacticalProfile.lurkPoints.stealthBounds` | type `:120` | defined nowhere, read nowhere |
| `spawnDirection.attackForwardSign`, `.spawnSpreadAxis` | type `:121`; `fpsLiveMap.ts:1304`, SW `:460` | only `defendForwardSign` is read (`fpsSpatialAwareness.ts:233`). That one can itself be derived from `spawns` |
| `mid.window.rearApproach` / `sideApproach` / `tApproach` in the **tactical profile** (type `:102–104`; Exhibition copy `fpsLiveMap.ts:1550–1551`) | — | no runtime reader. Tests read them from `LIVE_MID_WINDOW` (`fpsLiveTerrain.ts`, terrain geometry, which stays) or from `LIVE_MID.window`: `fpsLiveGrenadeIndex.test.mjs:53`, `fpsLiveRouting.test.mjs:108`, `fpsMidWindow.test.mjs:76–94` |
| `runtime.openingLineups`, `runtime.smokeLineups` | `fpsLiveMap.ts:919–920`, type `:243–244` | no reader |
| `LIVE_OPENING_LINEUPS`, `LIVE_SMOKE_LINEUPS` | `fpsLiveMap.ts:1123–1124` | no reader |
| `plantChoices` fallback const | `fpsLivePlanning.ts:21–24` | unreachable: both maps define `plantChoices`. It is the only use path at `:27` |
| imports `LIVE_TACTICAL`, `LIVE_FPS_MAP` | `fpsLivePlanning.ts:6` | imported, never used in the file |

### Fixture-only (tests and display). Keep the coordinates, but as test fixtures, not map data.

| Entry | Readers |
|---|---|
| `authoredSmokeLineups` / `LIVE_AUTHORED_SMOKE_LINEUPS` (`fpsSmokeLineupDefinitions.ts:9`; SW `SPILLWAY_SMOKE_LINEUPS`) | Already test-only per AGENTS. Live display only: `fpsReference.ts:142,146` (Hexapedia "N physical smoke lineups"). Tests: `fpsLiveCombatDecisions` (19, 163–199), `fpsLiveDecisionPolish` (20, 100, 176, 210), `fpsLiveLineupDecisions` (6, 41), `fpsLiveLineups` (20–62), `fpsProTacticsRegression` (35, 291, 396–397, 678, 846), `fpsSmokeLineupIntegration` (22, 33), `fpsLiveCorrections20261117` (26), `fpsUtilityBrain` (31–209), `fpsSpillway` (156). Leave as-is; optionally relocate to `testSupport/` and drop the `fpsReference` count. |
| `LIVE_MARKET_PASSAGE` (`fpsLiveMap.ts:1132`) | Behaviour: Fontessa base `retakeExtras` and `assaultExtras` `B:market-passage` (filtered out in the Exhibition). Tests: `fpsLiveAutonomy:32,87`, `fpsLiveRouting:55` (geometry fixture). |
| `LIVE_B_APARTMENTS.hold`, `LIVE_MID_WINDOW.*` | Terrain geometry constants (keep). Their use as tactical points is what converts. Tests use them as geometry fixtures: `fpsBridgeBombAndBuy:72`, `fpsLiveElevation:25,63,77`, `fpsLiveDecisionPolish:145–147`, `fpsMidWindow`, `fpsBroadcastDirector:292–295`, `fpsLiveRouting:7,108`. |
| `LIVE_TACTICAL` / `LIVE_MID` / `LIVE_CHOKES` exports | After conversion, only tests read them: `fpsCanalLayout:3–42`, `fpsLiveTactics:5,268–312`, `fpsMidWindow:5,26,65`, `fpsLiveGrenadeIndex:3,52–53`, `fpsLiveInfluenceBlackboardBt:6,68,159–163`, `fpsLiveDecisionPolish:6,47–49`, `fpsProTacticsRegression:6,65–69,916–935`, `fpsTacticalEmergence:9,182`, `testSupport/fpsBaselineObjectiveContracts.mjs:3,12,16`. Recommendation: move the values to one `testSupport/fontessaFixturePoints.mjs` (and a Spillway twin) and re-point the imports. Most uses are physics/geometry fixtures (path exists, walkable, sightline), which stay strict. |
| `map.definition.tactical.*` read through the runtime in tests | About 30 files place actors at `A.holds[0]`, `B.entries[0]` and `mid.control` as fixture positions (list in `scratchpad/testrefs.txt`, 174 lines). They need only the fixture module once the fields leave the definition. |

### Kept (not go-here lists)

- `callouts`: owner, names stay.
- `intelClassify`: area labels.
- `sites`, `siteRadii`, `spawns`: game rules.
- Perches: generated from solids (`fpsLiveMap.ts:856–905`).
- `chokes`: physical openings. The Exhibition derives most of them from door and portal geometry (`fpsLiveMap.ts:1514–1547`). Two hand-placed centres remain, `LIVE_CHOKES[4]` "Mid gate" `{0,-12}` and "Ponte del Forno" `{0,2}`, and could be derived from `FONTESSA_MID_BRIDGE`. Low priority.
- `jumpShortcuts`:
  - The authored "customs stair railing" start/landing (`fpsLiveMap.ts:1603–1605`) is a fixed-spot jump trigger, read at sim:10357–10368 (taken within 3.2 m of `start`).
  - The rest come from `terrainJumpShortcuts`.
  - The owner's 2026-12-03 rule forbids fixed-spot jump triggers, but this is movement: Stage C (P25/P26), not Waves 2–3. Flagged only.
- Hardcoded Fontessa region tests in movement: `inSpawnSide` z thresholds (sim:10893) and `inUnderpass` box (sim:10965). They use base-map numbers (the Exhibition T spawn is at z = −47), so they are probably stale. They are not lists; they are Stage C / P1 inputs. Flagged only.
- CT spawn placement for Fontessa (sim:817–828): a spawn rule. Keep.

## 3. Tests that break on conversion, and their property rewrites

Each rewrite must fail on the named break (AGENTS: establish a pass, then break in place).

**[B]** means the test is already in the baseline failure list (`docs/data/fps-ai-wave0a-20261210/check-tests-failures.tsv`). Convert it anyway; compare by name.

| Test (file:line) | Pins | Rewrite (owner rule: direction / invariant / multi-seed) | Break it must catch |
|---|---|---|---|
| `fpsLiveAutonomy` "a B execute uses the market gap…" :87 **[B]** | `executeGoal == LIVE_MARKET_PASSAGE.center` | Invariant: the execute goal is a member of the generated B candidate set, reachable, and closer by path to B than the actor. Distribution: across ≥6 seeds, ≥2 distinct B corridors are used by executing Ts. | Return the first corridor only (single lane). |
| `fpsLiveAutonomy` "the lurker can take an off-site route…" :134 | destination ∈ `lurkPoints.B` | Invariant: the destination is a generated flank candidate, its `intelArea` ≠ the attack site, it is reachable, and its return time is ≤ the clock budget. Distribution: lurk destinations vary across seeds. | Pick the attack site's entry as the "lurk". |
| `fpsLiveAutonomy` :102 (retake cover ∈ `liveRetakeApproaches`) | membership | Survives unchanged (an invariant over the generated set). | — |
| `fpsLiveDecisionPolish` "a quiet opening can favor the planned CT window and gallery" :47, :49 **[B]** | goal == `LIVE_MID.window.hold`; gallery goal ∈ `B.holds` | Direction (multi-seed twins): with the `flexMid`/`anchorGallery` play, the share of CT_FLEX/CT_ANCHOR_B choosing an elevated hold that sees Mid/B rises against the same seeds without the play. Invariant: the chosen hold sees its watch. | Drop the play's prior. |
| `fpsLiveTactics` "attackers probe a site approach without waiting…" :305 **[B]** | goal ∈ `A.entries` | Invariant: the probe goal is a generated A candidate, and `pathLength(goal,A) < pathLength(start,A)`; intent matches /Probe\|approach/. | Probe to the site centre directly. |
| `fpsRoundResponsibilities` "an outnumbered anchor falls back…" :194 | fallback ∈ `retakeStaging` | Invariant: the fallback is reachable, farther from the site than the anchor, and not in sight of the believed attackers. Direction: more attackers believed on site → higher fallback share (twins). | Return the nearest authored point (restored list). |
| `fpsRoundResponsibilities` "CT anchors are re-elected per site and an emptied site borrows a defender" :119–131 | forced borrow (`/Covers A/`) | P12 step 3 direction: as lawful evidence that all attackers are on B grows, the probability of an A anchor falls. With no evidence, both sites are covered in most seeds. | Restore the home-borrow rule (`fpsRoundResponsibilities.ts:233–248`). |
| `fpsGunplayAimGameplayPolish` "Gameplay Polish 7: … caps pushers at <=2 (<=1 on pistol)" :205, :212 **[B]** | count cap | Direction: the pistol round lowers the expected forward-candidate wins; higher `earlyAggression` raises them; no hard cap (source scan for the constant). Keep its defuser-staging half separate. | Restore `maxPushers`. |
| `fpsUtilityUnderstanding20261206` test 6 :160–176 | `composeFreeDefenseTerritory` task list | Keep its multi-seed direction (aggression vs positioning), measured on scored candidate wins instead of returned tasks (API change, P3 step 2). | Remove the tendency term. |
| `fpsEngineUpgrades20261119` "Track 7" :258–279 | zone spans T half; no fake clear; no duplicate lane | Keep: zone span and no-duplicate-lane are invariants and stay strict with generated anchors. Adapt to the candidate API. | Seed zones only from CT-half nodes. |
| `fpsSidePriorities20261201` test 4 "CT site coverage… disciplined sole guard" :176 | sole-guard rule | Direction: the guard's stay probability falls smoothly with the evidence strength on the other site (twins). | Restore `soleSiteGuard` as a gate. |
| `fpsLiveOpportunityDefense` "a reinforce call moves a player from the other site…" :83 ('A keeps a guard') | forced guard | Distribution: across seeds with no evidence on A, A keeps a defender in most runs. Direction: falls when every attacker is located on B (already its sibling test :49). | Restore the guard reservation in `callFromInformation`/the evaluator. |
| `fpsLiveTacticalMind20261202` "a lost 3v1 sighting… the sites keep coverage" :89 **[B]** | 'the old site keeps a guard' | Same as above. | Same. |
| `fpsHumanAiDecisions20261122` "CT site partner trades… opposite site anchor remains anchored" :106 | responders exclude CT_ANCHOR_A | Direction plus the lawfulness twin it already has (:108, hidden positions). | Same. |
| `fpsLiveCallerDecisions` "seeing C4 draws support… unconfirmed opposite site retains its anchor" :58 | responders exclude the A anchor | Direction over evidence on A; keep `reason /Confirmed C4/` and `evidence` (rules, not choices). | Same. |
| `fpsRealismPolish20261202` test 4 :227 **[B]** | `stagingPoints: A.retakeStaging` | Feed generated staging (corridors). The assertions are already "supported pairs over solo trickling" (direction). | — |
| `fpsRealismPolish20261202` test 5 :246–249 **[B]** | play keys `hold:A:i` from the authored pool | Take the keys from `liveTacticalPlays(map, …)` output (generated), not from `A.holds` indices. | Retention off (existing). |
| `fpsLiveTacticalMind20261202` :152–154 | stations include `B.retakeStaging[0]` | Fixture coordinate (fixture module). The pool is generated; the "reachable choices across sites" invariant stays. | — |
| `fpsLiveTacticalMind20261202` :100 **[B]** | `plantChoices.find(style==='for main')` | Fixture coordinate. Style strings disappear with the plant generator. | — |
| `fpsLivePlanting` :50–53 | `planLivePlant` retains the chosen spot | Survives as an invariant (retention within 0.2 m), if the plant generator is deterministic and keyed by site, not by caller (AGENTS cache rule). | Non-deterministic sample order. |
| `fpsSpatialAwareness` :245 **[B]**; `selectSmartDefenseHold` tests :90–145 | pass authored lists as **inputs** to unit functions | Keep as fixtures (the functions take candidate arrays). No rewrite. | — |
| `fpsTacticalEmergence` Emergence 5 :182–185; `fpsSidePriorities` test 3 :164; `fpsPathSearch` :49–53; `fpsHumanAiDecisions` post-plant :276–311 | `planLivePostPlant` behaviour | Already invariants and directions; they survive if the post-plant generator returns ≥3 candidates per site within 24 m. Add that as a strict generator test. | Generator returns the device spot. |
| `fpsLiveFlashAndPush20261117` :61–72 | `siteFlashThreats` order (belief first, smoked skipped) | Survives (properties); the "common" tail becomes generated holds. | — |
| `fpsLiveAutonomy` "grouped rush and prepared B take use different utility" :155–175 **[B]** | `run('rush_b')` deep-equals `['flash']` | Distribution: a rush spends fewer grenades and less smoke than a prepared take across seeds (P9 direction). | Fixed recipe ignores the style. |
| `scripts/score-cs2-realism.mjs` :494, :717 | `tacticalOptionDiversity` counts keys (`lurk:B:0`, `hold:A:1`, …) | Not a test. Its meaning changes once keys come from generated candidates; reviewers re-baseline (note in the record). | — |
| `scripts/trace-live-loitering.mjs` :29 | `tac.entries` region test | Diagnostic. Re-point it to corridors or the fixture module. | — |
| `fpsEarlySpaceScoring.ts:59` | `buildMapControlZones` in a scorecard metric | Scorecard input. Follows the zone generator; reviewers re-baseline. | — |

The assertion-review helper `scripts/audit-decision-assertions.mjs` already lists choice assertions and authored-point lines in sim. Rerun it after each increment to show the count falling.

## 4. Suggested increments

Rule (AGENTS / CHECK §24): one increment at a time edits `fpsLiveSimulation.ts`. New generators land in their own module first, so the sim edit is a call-site swap.

Wave 1 P1/P2/P10 come first, as already planned. P10 step 3 (retaining the committed candidate in `liveAssaultApproaches`'s shortlist) must key on candidate keys that survive the switch to generated corridors, so the P10 retention test should use corridor keys rather than `A:entry:i`.

### Wave 2

| # | Content | Files | sim edits |
|---|---|---|---|
| W2-0 | **Cleanup and fixtures (no behaviour change).** Delete the §2 "unused" entries. Create `testSupport/fontessaFixturePoints.mjs` (+ Spillway) holding the current authored values, and re-point the test imports. **Check:** probe hashes identical to W1's final (a strict no-behaviour-change proof). | `fpsLiveMapTypes.ts`, `fpsLiveMap.ts`, `fpsSpillwayMap.ts`, `fpsLivePlanning.ts`, tests, `testSupport/` | none |
| W2-1 | P11 consumers (Wave 2 gap check §5) | `fpsLiveIntel.ts`, `fpsLiveInfluenceMap.ts`, `fpsLiveTerritory.ts`, sim (`p.cleared`) | yes |
| W2-2 | P4 weighted danger, step 1 (identical results) then the caller batches | `fpsLivePositionDanger.ts`, `fpsLiveTacticalMind.ts`, sim, `fpsSmokePlanner.ts` | yes |
| W2-3 | **Generators module (no behaviour change):** new `fpsLiveMapCandidates.ts`, import-free of the sim. Provides: CT deep holds (a `liveSiteHolds` subset by depth); post-plant holds (`liveSiteHolds` with the defenders' spawn origin); T staging/rally band and lurk nodes (nav nodes by `sideFrac`, lane sector, off-site); plant spots (walkable samples in the site radius); mid control/split nodes (nav centrality between spawns and chokes); territory zone anchors; bomb-escape nodes. Prewarm in freeze time alongside `prepareSiteCorridors` / `prepareLiveSiteHolds`. **Tests:** strict generator tests (walkable, reachable from the right spawn, `intelArea` correct, `levelAllowed`, deterministic, order-independent in fresh child processes, ≥N candidates per site). Break-tested. | new module, `fpsLivePlanning.ts` (prewarm hook only) | none |
| W2-4 | P8.1 perches: score instead of `(round+slot)` (gap check §4); height defect first | `fpsLivePositionDanger.ts`, sim `selectPerchForHold` | yes |
| W2-5 | **P3a, CT go-here swap:** §1.A rows. That is the hold pool (drop `positions.holds`), deep anchor (score), responder staging (score), `anchorFallback`, crossing cover, `openingDefenseAssignment` incl. the inline Fontessa pair and `mid.underpass`, the CT probe (sim:5968 off `worldRandom`), the evaluator fallback point (sim:5757). Also `mapTacticalPlays` → generated, and `buildMapControlZones` seeds → generated. Same increment: guard and pusher-cap rules become scored (owner); rewrite the §3 guard/cap/borrow tests. | sim, `fpsLiveTacticalMind.ts`, `fpsLiveTerritory.ts`, `fpsLiveSidePriorities.ts`, `fpsSpatialAwareness.ts` | yes (largest) |
| W2-6 | **P3b, T go-here swap:** §1.B rows. Covers `liveAssaultApproaches` (corridors only; drop entries/holds/`assaultExtras`), `executeGoal`, mid split, lurk candidates, carrier rally → `chooseRegroupPoint`, plant spots, post-plant spots and watch lanes, clutch isolation pool, bomb escape. Rewrite the §3 T tests. | `fpsLiveBrain.ts`, `fpsLivePlanning.ts`, sim | yes |
| W2-7 | §1.D readers on the T/CT movement side that W2-5/6 did not touch: watch pools (`chooseDefensePosition` watch, `watchEntries`, `preAim` pools, angle clear, post-plant watch, `laneContact`, anticipation gate), area-membership tests, nav warm-up, buy range. Then delete `anchorPoints`, `lurkPoints`, `rally`, `staging`, `plantChoices`, `postPlant*`, `retakeEntrances`, `assaultExtras` and the non-window `mid.*` from types and both maps, if §1.C has no remaining readers (it does: P9), or else defer the deletion to W3-5. | sim, `fpsLiveAnticipation.ts`, `fpsSpatialAwareness.ts` | yes |

Put P3 step 4 (marginal team coverage) in W2-5 or right after it. It must land with the guard rule going scored (gap check: 79% T-win lesson). Owner band: T win 42–56%; reviewers measure it.

### Wave 3

| # | Content | Files | sim edits |
|---|---|---|---|
| W3-0 | P8.2 step 2: lawful clock in `evaluateRetakeCohesion`, defuser wait as a value; `stagingPoints` ← W2-3 corridors | `fpsSpatialAwareness.ts`, sim (~7580–7640) | yes (small) |
| W3-1 | P14 `forecastTeammate` (no lists) | `fpsLiveTacticalMind.ts`, sim (14 goal reads) | yes |
| W3-2 | P12: duty travel = corridor entries + `pathLength` (sim:614–621); home-borrow scored (`fpsRoundResponsibilities.ts:233–248`); recovery gates | `fpsRoundResponsibilities.ts`, sim | yes (small) |
| W3-3 | P9: package targets from danger lines, pockets and generated holds/corridors. Covers `buildCallUtilityPlan`, `updateExecute` burn/HE/flash fallbacks, `siteFlashThreats`, `useInformationUtility` pools, `usePostPlantUtility`, `liveSmokeRequest` watchers/exposures/corridor, `evaluateSmokeBloomInput` (grading input: reviewer re-baseline). `fpsUtilityPracticeTargets` → `liveSmokeRequest`-style generation (owner note: committed seed brain). | `fpsSmokePlanner.ts`, `fpsUtilityBrain.ts`, sim, `fpsLiveSidePriorities.ts` | yes |
| W3-4 | P8.2 steps 3–5: retake structures; `liveRetakeApproaches` drops holds/postPlant/retakeExtras (ring + corridors) | `fpsLiveBrain.ts`, `fpsLiveOpportunities.ts`, sim | yes |
| W3-5 | **Final deletion:** remaining `LiveSiteTactics` fields (`holds`, `entries`, `flash`, `retakeExtras`, `retakeStaging`) and `LIVE_TACTICAL`, `LIVE_MID` and `LIVE_MARKET_PASSAGE` behaviour use. Values live on only in `testSupport/`. Then source-scan test: no `definition.tactical.<go-here field>` read in `src/fps` (both quote styles), plus `audit-decision-assertions.mjs` reporting 0 authored-point lines in sim. Rebuild the worker. | types, `fpsLiveMap.ts`, `fpsSpillwayMap.ts`, a test | none, or a trivial one |

What stays in `LiveTacticalProfile` afterwards: `chokes`, `callouts`, `intelClassify`, `spawnDirection.defendForwardSign` (or derive it), `surfaceRegions` and the `mid.window` geometry, if still referenced as terrain. That is labels and geometry only.

## 5. Notes for the owner and the reviewers (not decided here)

1. **Aim and watch candidate pools (§1.D).** Recommendation: treat them under the same rule, since they read the same fields and block deletion. The owner has not ruled on aim/watch pools explicitly; Wave 3's decision names utility targets and job lanes only.
2. **Smoke grading inputs** (`evaluateSmokeBloomInput`). CHECK keeps five-factor grading authoritative; changing its hypothetical watchers moves grade values.
3. **Seed utility brain.** `fpsUtilityPracticeTargets` trains the committed `fps-utility-brain.json`. Changing it means a retrain of a frozen artifact.
4. **The `defensePlay` setup flags** (`flexMid`, `anchorGallery`, `aggressivePair`, `midPushPair`, `rotatorDeck`, in `fpsLivePlays.ts` seed plays) name map-specific spots. After W2-5 they become priors on generated candidate kinds (elevated Mid hold, forward pair). The learned map-knowledge layer (P8.3) is where "common spots" come back, learned rather than authored.
