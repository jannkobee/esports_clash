# Fontessa Exhibition: Chiavica Sewer, Forno Murder Hole, Covered Bakery Culvert, Open Oven Lane Canal & Multi-Corridor Routing (2026-12-06)

## Owner Decisions & Promotability Contract
- **Promotable to official matches:** Per the 2026-12-06 owner decision recorded in `AGENTS.md`, this Fontessa Exhibition revision (`fontessa-village-v20`) is intended to be promoted to official matches in the future. All geometry, destructibles, terrain patches, navigation runs, and scenery live cleanly behind the map definition/runtime contract (`LiveMapDefinition.destructibles`, `FONTESSA_EXHIBITION_TERRAIN`, `fpsFontessaSewer.ts`, `fpsFontessaExpansion.ts`, `fpsFontessaExpansionScenery.ts`) with zero Exhibition-only simulation hacks, while legacy replay `fontessa` retains its original geometry.
- **No hardcoded bot go-here lists:** Multi-corridor executes and retakes are derived dynamically from each map's navigation graph and choke geometry via `discoverSiteCorridors(runtime, site)` in `fpsLivePlanning.ts` and scored continuously in `chooseLiveApproach()` (`fpsLiveBrain.ts`).
- **Current Bakery layout:** The follow-up at the end of this record supersedes the initial open-water-through-Bakery layout in Section 3 and records the geometry-driven corner/crouch hold update. The original implementation and verification sections below are retained as history.

## Summary of Changes

### 1. Sealed Ground-Level Mid–B Alley & Underground Chiavica Storm Sewer (`fpsFontessaSewer.ts`, `fpsFontessaSewerScenery.ts`, `fpsLiveTerrain.ts`, `fpsLiveMap.ts`)
- **Sealed ground alley:** Replaced `FONTESSA_MARKET_SERVICE_PASSAGE` (`x = 5.22..14.66, z = 13.35..16.88`) with masonry seals (`market-annex-service-mid-seal`, `market-annex-service-market-seal`, `market-annex-service-south-seal`), removed its paving strip, and dressed the retired openings as blind arches with recessed stone and wrought-iron grilles.
- **Chiavica Storm Sewer (`y = -2.20 m`, ceiling `-0.22 m`):**
  - Mid manhole pit (`x = 1.4..4.8, z = 14.0..15.6`) and B Market manhole pit (`x = 15.4..18.8, z = 16.4..18.0`), each with 10 smooth 0.22 m treads, cast-iron rims, propped circular manhole covers with lifting rings, curb copings, and wrought-iron guardrails.
  - Dog-leg subterranean brick chambers (`west` / `bend` / `east`) on `layer: 'canal'` so the Public Services street floor directly above remains intact at `y = 0`, while the S-bend blocks straight-through Mid ↔ B sightlines.
  - Connected to the 2 m street nav grid via `FONTESSA_SEWER_NAV_RUNS` (`{x:0,z:14}` ↔ `{x:20,z:18}`) with `levels: ['street', 'canal']` enabled on `FONTESSA_EXHIBITION_MAP`.
  - Lit with 3 subterranean bulkhead lamps + PointLights, brick vault ribs, drainage channel grates, and overhead rusted pipes.

### 2. Mirage-Style Destructible Forno / Piazza Murder Hole (`fpsFontessaSewer.ts`, `fpsLiveMapTypes.ts`, `fpsLiveActorTypes.ts`, `fpsLiveSimulation.ts`, `fpsLiveViewer.ts`, `fpsBroadcastAudio.ts`)
- Replaced the open walk-through `bakery-mid` Mid-to-Bakery doorway (`x = 2.65, z = 10.65..11.85`) with a waist-high masonry sill (`0..1.08 m`) and a generic `LiveDestructibleSpec` slatted wooden shutter (`1.09..2.11 m`, `hp: 20`, `soundRadius: 28 m`).
- **Gameplay & audio contract:**
  - Blocks sightlines while intact (`computeVisiblePoint` checks `intactDestructibleHit`).
  - Shatters on bullet (`traceShot`, preserving bullet penetration), knife (`strikeKnife`), or HE blast (`stepGrenades`), emits a `destructibleBreak` audio cue (`playDestructibleBreak()`), lawfully broadcasts the breaker's position via `observeIntel(..., source: 'gunfire')` to enemies within `soundRadius`, and resets intact every round (`resetDestructibles`).
  - Bots evaluate breaking nearby intact shutters continuously in `tryBreakNearbyDestructible()` from lawful aggression, active information, game sense, and silent-movement tendencies.
- **Zero runtime mesh creation:** `fpsLiveViewer.ts` prebuilds intact/broken shutter meshes during map load (`destructibleMeshes`) and toggles `isVisible` per frame from `snapshot.destructibles`.
- **Shutter visibility fix:** Exclude the prebuilt shutter meshes from the static batch. Batching disposed the meshes tracked by the viewer and left the merged shutter visible after the simulation recorded a break. The viewer now keeps its references to the original meshes for the break and round reset. Checks were skipped at the owner's request.

### 3. Initial Open Bakery Canal Layout, Architectural Overhaul, Venetian Mid Bridge, A Civic Cover & East Garage (historical; Bakery layout superseded below)
- **Open Bakery Canal & Hall (`fpsFontessaExpansion.ts`, `fpsFontessaBakery.ts`, `fpsVillageLayout.ts`):**
  - Extended `FONTESSA_EXHIBITION_CANAL.maxX` to `30.35` and removed `bakery-culvert-floor` / `bakery-culvert-arch-fill` so animated emerald water flows openly through Bakery Hall.
  - Added two walkable arched oak-and-iron indoor footbridges (`FONTESSA_BAKERY_BRIDGES`: `west` `x = 7.4..10.6`, `east` `x = 18.2..21.8`, `deckY = 0.32 m`), iron-grated west/east canal water-gates, indoor quay rails, turning timber watermill wheel, relocated domed hearth oven + stepped brick chimney (`FONTESSA_BAKERY_OVEN_CENTER = (14.6, 5.25)`), raised skylight clerestory cupola (`bakery-clerestory`), checkerboard terracotta/limestone floor mosaics, 4 hanging wrought-iron ring chandeliers + PointLights, copper kettles, and exterior striped awnings.
- **Venetian Central Mid Bridge (`fpsFontessaMidBridge.ts`, `fpsFontessaBridgeScenery.ts`):**
  - Redesigned `Ponte del Forno` with weathered dark-oak decking and brass stair nosings, open Venetian wrought-iron scrollwork balustrades with flower boxes, and carved stone corner piers topped by 4 cast-iron globe streetlamps.
- **A Site Tactical Civic Cover (`fpsFontessaExpansion.ts`, `fpsFontessaMidScenery.ts`):**
  - Replaced plain boxy A-site crate aesthetics with natural Mediterranean tactical objects matching exact cover footprints: draped terracotta-canvas olive-oil pallet + amphora, stone/oak civic bench + wine cask, wheeled stone-mason's handcart with olive tarp, carved Istrian-stone civic planter (`FONTESSA_A_CIVIC_PLANTER`, `minX: -18.3, maxX: -17.15, minZ: 21.6, maxZ: 23.5, height: 0.90 m`) + plaza bollards, keeping all A Courtyard plant/exit paths clear.
- **East Dead Spot → Carriage House / Garage (`fpsFontessaExpansion.ts`, `fpsFontessaExpansionScenery.ts`, `fpsVillageLayout.ts`):**
  - Filled the southeast dead corner (`x = 34.4..41.8, z = -22.6..-11.4, height: 5.5 m`) with a solid non-accessible Mediterranean Carriage House / Garage (`RIMESSA`) featuring two arched double iron-strapped carriage doors, stone wheel-guards, hayloft hatch + timber hoist beam & pulley, civic plaque, and oak barrels, while leaving the adjacent delivery lane (`x = 30.35..34.4`) unobstructed to Oven Lane.

### 4. Map-Derived Multi-Corridor Bot Executes & Retakes (`fpsLivePlanning.ts`, `fpsLiveBrain.ts`, `fpsLiveSimulation.ts`)
- Added cached `discoverSiteCorridors(runtime, site)` in `fpsLivePlanning.ts` partitioning walkable nav nodes and chokes around each bombsite into 8 angular sectors × 3 vertical bands (`subterranean`, `street`, `elevated`), automatically discovering the Chiavica Sewer, Bakery indoor bridges, Oven Lane, Public Services, B Balcony, A Backsite, A Arcade, and A Heaven/Town Hall on Exhibition (and equivalent corridors on legacy Fontessa and Spillway).
- Merged discovered corridors into `liveAssaultApproaches()` and `liveRetakeApproaches(site, bomb, runtime, from)` in `fpsLiveBrain.ts`, adding angular-sector saturation penalties (`corridorSaturation`) and uncontested off-sector bonuses (`pinchCorridorBonus`) in `chooseLiveApproach()` so 3rd+ executing attackers and retaking CTs with clock slack pinch across distinct corridors instead of single-file funneling.

## Original 2026-12-06 Baseline vs. After Verification

### Pre-Change Baseline (2026-12-06)
- `fpsFontessaExpansion20261206`: **12/12**
- `fpsFontessaVisual20261120`: **9/9**
- `fpsLiveGraphics`: **8/8**
- `fpsLiveRouting`: **11/11**
- Total baseline across focused suites: **40/40 passed**.

### Post-Change Verification (Final Stable Snapshot)
- **Focused map, routing, graphics, visual & utility suites:** **64/64 passed**
  - `fpsFontessaExpansion20261206`: **12/12**
  - `fpsFontessaSewerAndRoutes20261206`: **5/5** (all 5 break-tested in place and confirmed failing on deliberate breaks: sewer nav runs, Forno sound-intel broadcast, Bakery canal extent, `discoverSiteCorridors`, and directional `corridorSaturation`/`pinchCorridorBonus` comparison)
  - `fpsFontessaVisual20261120`: **9/9**
  - `fpsLiveGraphics`: **8/8**
  - `fpsLiveRouting`: **11/11**
  - `fpsUtilityUnderstanding20261206`: **7/7**
  - `fpsBotDecisions20261205`: **12/12**
- **BabylonJS `NullEngine` Exhibition Scenery & Visual-Collision Audit (`exhibition: true`):**
  - `19,083` meshes built cleanly with zero runtime exceptions (`186` sewer/manhole, `8` murder hole, `133` Bakery canal/bridge/clerestory, `134` East Garage, `19` Mid Bridge).
  - Eye-height & downward paving clearance raycasts returned `0` obstructions across Forno murder hole, Mid manhole shaft, B Market manhole shaft, open Bakery canal, both indoor Bakery footbridges, and both underground sewer legs (control street raycast confirmed decorative paving detection at `y = 0.012`).
  - 10,000-ray visual-collision audit (`6,000` LoF + `4,000` lobs): zero new shoot-through or phantom mismatches on the revised areas.
- **Seeded Live Exhibition Match Probe (3 seeds, `exhibitionMap: true`):**
  - Bots actively navigated the underground **Chiavica storm sewer** (`1,522` ticks across multiple actors), shattered the **Forno / Piazza murder hole** in live play, and distributed across **Bakery hall**, **Oven Lane**, **A balcony**, **B market balcony stairs**, **Market rear lane**, **Garden bridge**, and **CT Public Services entrance**.
- **Typecheck, Worker Bundle, Design Checks & Build:**
  - `npx tsc -b`: PASS
  - `node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`: PASS
  - `npm run build` (root): PASS
  - `sync-fps-player-architecture.mjs --check` & `validate-design.js`: PASS
- **Note on browser inspection:** Local Chrome remote debugging (`DevToolsActivePort`) was not enabled in this environment, so live interactive browser review remains for the user on `http://localhost:5173/`.

## Follow-up: Covered Bakery Culvert, Open Oven Lane Canal & Geometry-Scored Holds (2026-12-07)

### Bakery canal geometry and appearance
- The walkable Bakery floor covers the channel from `x = 3..30.35`, `z = -2.2..2.8`; the dry floor remains at street height. West and east vaulted portal arches frame the culvert mouths.
- Indoor footbridges, water grates, quay rails, and the waterwheel were removed. The open Bakery center is furnished with a kneading table and bread racks while keeping the connectors walkable. The upgraded `FORNO DI FONTESSA` interior/exterior, including the domed wood-fired oven, hearth/chimney, clerestory, four ring chandeliers, mosaic floor, copper kettles, awnings, and destructible Forno/Piazza shutter, remains.
- The viewer renders a recessed water surface and stone bed through the covered span (`x = 3.35..30.0`, below the floor), so the emerald canal is visible through the portal arches without exposing a shop-floor trench. The open canal spans remain outside the building and continue east across Oven Lane and beyond the map edge.
- Oven Lane's decorative paving is cut out of the open channel. The south-east house ends at `maxZ: -2.55`; the walkable stone footbridge spans `x = 30.5..34.3`, with stepped approaches, quay cheeks, and iron balustrades.
- Geometry, water surfaces, floor patches, and collision remain behind the Exhibition runtime. Legacy replay `fontessa` is unchanged. The covered water is render-only; it does not turn the Bakery floor into a water hazard.
- Visual-collision coverage uses colliders only for hard visible portal voussoirs and Bakery rack posts; soft shelves and unchanged decorative details remain non-blocking.

### Bot corner and crouch holds
- `coverStep` checks close retreats at approximately `0.95 m` and `1.45 m` against the watched threat cone, rather than requiring one fixed `1.6 m` retreat to work against every sector.
- Generated site holds score small walkable local offsets around nav candidates, preserving lane/plant-area sight while reducing off-cone exposure. On arrival, a bot can settle into a nearby corner pocket with clear watched-angle sight and a short cover fallback; settled holds do not oscillate.
- Stationary crouching is scored continuously from standing-vs-crouched exposure, crouched-eye sightline, cover/corner geometry, lawful threat information, player tendencies, and weapon profile. Movement, rotations/trades, utility dodges, and cancelled objective actions release hold-owned crouch promptly.
- No bot coordinates or situation-specific behavioral gates were added; hold and crouch choices remain geometry-, information-, and tendency-scored.

### Baseline comparison and verification
- Supplied pre-change hold probe: `5,943` hold ticks across 2 seeds; crouch holds `0.0%` (`0/5,943`), open holds farther than `1.15 m` from cover `43.7%`, `coverStep` `0.0%`, and crouch beside waist-high cover `0/480`.
- Final seeded probe: `7,308` hold ticks; crouch holds `14.9%`, corner holds `76.5%`, open holds `23.5%`, `coverStep` `6.3%`; `924` waist-cover samples (`12.6%` of hold ticks), with crouch used in `712/924`. The pre- and post-change tick denominators differ, so treat this as a directional probe comparison rather than paired samples.
- All eight requested suites passed: **74/74** across `fpsFontessaExpansion20261206`, `fpsFontessaSewerAndRoutes20261206`, `fpsRotationHoldVisionCamera20261205`, `fpsBotDecisions20261205`, `fpsLiveRouting`, `fpsLiveGraphics`, `fpsFontessaVisual20261120`, and `fpsLiveHoldCornerAndCrouch`. New hold/corner/crouch tests and affected map assertions were deliberately break-tested in place.
- The Exhibition `NullEngine` audit confirmed no decorative paving over the open Oven Lane channel, a dry walkable Bakery floor, and a clear/walkable Oven Lane bridge. The 10,000-ray audit reported 38 map-wide shoot-through findings and zero phantom blocks; none were on the revised culvert openings/floor, Oven Lane channel/bridge, or paving (unchanged scenery findings remain outside the revised geometry).
- `npx tsc -b`, worker bundle build plus `node --check dist-worker/fps-engine.mjs`, and root `npm run build`: PASS.
- The broad `npm run check:game` run completed with **1,016/1,048 passed, 22 failed**. One failure was the existing hold-angle test's exact-position assertion, invalidated by corner settling; it now checks a local anchor and stable aim and passes in isolation (**1/1**). The remaining broad-suite failures were not resolved here, and the full suite was not repeated after this test-only adjustment.
- **Browser smoke review:** the local app served at `http://localhost:5173/`, launched a live Exhibition match, and rendered its overview. Close inspection of the Bakery culvert mouths/Oven Lane bridge and GPU/competitive qualification remain open.

## Raised Bakery vents and B Market apartments

Both bridge-facing Bakery walls have opaque masonry up to a 2.78 m sill. Their framed vents open above the sill with the shutters parked to the sides. The third vent faces B Market and sits beside the bread stall's canopy so the approach to the opening is clear. The Exhibition wall solids define the same apertures for vision, bullets and grenade flight. The canal mouths are below street grade, and a physical masonry ceiling separates the continuous water and bed from the dry Bakery interior.

The B Market apartments have a dressed stone cornice, exposed rafter ends, iron rosettes on the parapet, deeper window frames, and glazed inlays on the stair risers. The Exhibition stair and crate climb keep their original approach and landing geometry.

The five focused map, routing and graphics suites passed 45/45 before the edits. The added coverage traces both ways at player height, walks the B stair both ways, and steps grenades released through the bot's normal equipment path. Both bridge vents admit smoke, and the B Market vent admits smoke, flash, HE and incendiary. Reopening the original low gap, lowering the stair, and sealing the B Market vent each caused the matching regression check to fail.

All 48 focused checks pass on the final map. The root production build and worker bundle syntax check pass. The local Exhibition progressed from buy phase into live play. Browser captures of the three vents, the culvert interior and the apartments are in `tmp/fontessa-redesign/`.

## A approach accessibility and official matches

The Town Hall stair entrance has a wider mouth and a centered navigation connection on both sides. The western basin lane gains clearance beside the waterfront house and joins the A backsite arch through the same navigation turn. The layout publishes these physical openings as A approaches. Corridor discovery keeps reachable openings in the candidate set, and the existing tactical ranking can include a competitive alternate at full path cost. The route preference rises for a clear, unoccupied lane and falls with projected danger or insufficient time to finish the approach.

New official Fontessa allocations pin this runtime and measure takes and retakes using the same tracker as the realism scorecard. See [the official match record](fps-official-live-engine-20261118.md) for the allocation, worker, and replay contract. The owner requested that checks be skipped for this follow-up.

## Chiavica route recovery and indoor utility

The navigation graph joins fractional sewer nodes to nearby canal grid nodes wherever the body can travel, and route searches consider both sets when attaching to the stairs. The bot can rebuild a route to a goal on a different floor even when the two positions are close on the minimap.

Calculated and remembered utility arcs check overhead clearance. Release repeats the calculation from the actual hand using the same launch motion as the grenade. A blocked bot can try another arc, and a smoke lineup can look for a nearby launch spot. The owner requested that baseline runs, tests, and builds be skipped for this follow-up.

## Wider vaulted Chiavica, valve-room cubby and the closed Market House passage (2026-12-11)

The owner asked for a wider, better-looking sewer whose collision matches what is drawn, after bots killed players through the concrete; for the Market House (`b-screen`) passage to be filled; and for a small cubby with a feature.

- **Market House.** `withFontessaMarketHousePassage` and `FONTESSA_MARKET_HOUSE_DOOR` are deleted. `b-screen` is one solid house in movement, traces and the viewer, and its facade shows the ordinary closed door. The house through-walk from (14.93, 33.2) to (14.93, 24.8) grew from 8.4 m to 21.6 m. CT spawn to B (32.6 m) and T spawn to B (113.1 m) did not change, because neither route used the passage. No callout or choke named it.
- **Size.** Both tunnels and both manhole pits are 3.0 m clear (were 1.6–1.8 m). The floor is at −2.45 m and each pit has 11 treads of 0.223 m. The market stair now starts level with the tunnel floor, mirroring the Mid stair. That keeps head room under the vault mouth.
- **Shape.** Each straight run is a brick barrel vault. It springs from the side walls at −0.85 m and reaches the street slab's underside (−0.24 m). Its collision is `sewer-vault-fill-*`: 24 slices per vault, cut from the same circle the scenery draws and extended 0.105 m past both faces to cover the voussoir rings. The viewer skips these slices. The bend is a flat-ceiled chamber with two stone beams. Ribs stand on pilasters, which are solids.
- **Tops.** Walls, vault fill and slabs end at street grade. The pit cheeks are 0.25 m thick and rise to 0.68 m. Each is drawn as its solid with a coping slab (0.05 m) and a drip moulding.
- **No coping on sewer solids.** Sewer solids are classified as plain masonry in `liveVillageAsset`. The village wall coping is no longer added on top of them, because it stood 9 cm wider and 6 cm proud of the colliders.
- **Cubby.** It opens east off the bend at x 10.6–11.9, z 13.9–15.7, opposite the west run. A cast-iron pump stands on a plinth there, with a red hand wheel facing the bend, a pressure gauge, a rising main and a caged lamp. Its outline is the `sewer-cubby-pump` solid. The pump can be seen from every sampled standing point in the west run (49/49). A navigation link joins the cubby to the bend.
- **Dressing.**
  - Damp bands at the wall feet, grated drain channels and a round sump grate.
  - Puddles with a specular water material, and iron mains on brackets.
  - Flush stone kerbs at the tunnel ends of both pits. The lifted covers lie flat on the paving.
  - Lighting: the same three point lights (one per run and one in the cubby), behind emissive caged lamp glass.
- **Navigation.**
  - The connectors stay at x 4.62 and 15.58. The manhole chokes take their width from the shafts (3.0 m).
  - Mid to the B Market top through the sewer: 22.5 m before, 21.6 m after. Tunnel west to east: 7.0 m.
  - CT to A (31.0 m) and T to A (82.7 m) did not change.
- **Traces.** These are scratchpad probes, not tests.
  - Street to tunnel, lines that cross solid street: 13 of 26,804 passed before (all at the market mouth, x 15.0–15.5). After the change, 0 of 25,289 pass with the four chambers sampled and the probe's eye heights corrected.
  - Mouth planes: of 5,364 lines through a mouth below grade, 0 pass above the arch.
- **Not checked.** On the owner's instruction, no suites, break tests, match probes, balance or scorecards were run. The updated `fpsLiveGraphics` Market House test and `fpsFontessaSewerAndRoutes20261206` were not run. Renders used SwiftShader through `fontessa-review.html`.
