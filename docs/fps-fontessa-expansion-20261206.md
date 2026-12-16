# Fontessa garden, bakery connector and arrival terrace

The owner approved the revised tactical sketch on 6 December 2026. The exhibition layout grows to 84 × 104 m. The carpenter's garden replaces the southwest open court. Bakery Hall covers the eastern canal and connects the attacker street and Mid to B. T spawn is outside on a 2.4 m storefront terrace, with a central flight, landing, two side flights, stone curbs and ornamental iron handrails. An arcade connects Mid to the A approach.

## Geometry and presentation

`fpsFontessaExpansion.ts` supplies the substantial new solids, stair treads, playable bounds and ground finishes. The exhibition terrain clips away the eastern canal's water, bank and access stairs and gives the culvert a street-height physical floor. The bakery's service door connects to the existing 1.8 m gallery through twelve actual stair treads. Its gallery rail has a matching opening. The oven blocks the entrance-to-exit view. All four doors have real jamb gaps and overhead headers.

The garden has an opaque shed, three raised stone planters, attached benches, an olive tree, grass and gravel paths. General paving becomes gravel, with a narrow cobbled Mid street, stone A courtyard and local B fountain mosaic. Rendered finish layers are clipped against the active terrain's paving holes. Their polygon offsets establish overlay order while keeping the visible floors within 12 mm of collision grade.

`fpsFontessaExpansionScenery.ts` adds the shop shutters and striped awnings, tread nosings, handrails and scrollwork, newels, planting, bread and oven-face detail. Construction happens during the existing loading-stage scenery build and uses the static batching path. Substantial architecture uses the runtime's solids. Both new roof slabs and bakery ceiling beams participate in the existing roof-cutaway control. The radar uses the active bounds and shows the exposed western canal and central bridge.

The established map runtime remains the control for official matches and historical playback. The redesigned exhibition uses `fontessa-village-v14` through the existing `exhibitionMap` entry point. This follows the approved Exhibition-first proposal. No authored bot destinations or situational behavior rules were added. The navigation graph, cover geometry and lawful scoring expose the new route choices.

## Baseline and verification

Before editing, the root game check recorded 1,014 tests, 984 passes, 20 failures and 10 skips in `tmp/fontessa-redesign/baseline-check.log`. That run began before editing and completed while implementation was underway. Treat the stable final rerun and focused route tests as the acceptance evidence. The baseline failures include the headshot recording test importing an absent `HEADSHOT_SAMPLE` export, gun-report expectations, tactical decision fixtures and a CPU budget assertion. The audio implementation currently synthesizes head impacts, so the recording expectation fails while impact playback still exists.

The control map is 72 × 92 m with its attacker spawn at street grade. The expanded footprint adds approximately 32% to the rectangular area. `tmp/fontessa-redesign/layout-metrics.jsonl` records graph and route comparisons. `tmp/fontessa-redesign/match-audit.mjs` compares three seeds and four complete rounds per seed for the control and exhibition and counts actual presence in the changed areas.

`fpsFontessaExpansion20261206.test.mjs` walks both spawn exits, every bakery door and stair connection, the garden, the A arcade and routes to both sites. It checks actual floor heights, open sky above spawn, solid culvert and roof, standing/crouched sightlines and expanded navigation coverage. The existing crate-shortcut regression needed a path-length-based walking deadline because the new hall lengthens its legal walking route. The actor was still moving at 1.19 m/s when the former fixed 25 s deadline expired.

Browser review uses the normal `#fps-simulation` launch and a temporary direct viewer harness. Screenshots are in `tmp/fontessa-redesign/`, including the live overview, terrace view, bakery interior and mobile app. The normal exhibition launched, progressed through a complete first round and rendered the expanded radar. Mobile document width equals the 390 px viewport. The direct viewer reported no page errors. GPU frame rate and competitive balance require separate measurements.

## Owner-requested visual rebuild

The visual baseline is the first block implementation shown in `tmp/fontessa-redesign/overview-v2.png`. The owner rejected the initial block treatment and requested the defining shapes and detail of the approved sketch. They explicitly stopped testing to prioritize this work. The root game check and seeded audit processes were terminated on that instruction. Earlier passing checks describe the earlier geometry and do not qualify this visual revision.

The terrace now spans 44 m, with a central twenty-tread stair and two wide, sweeping side flights. `fpsFontessaStaircase.ts` supplies each curved tread outline and narrow physical floor slices. The rendered closed tread prisms and curved stringers use those outlines. Handrails have continuous sweeps, iron scrolls, stone newels and rounded finials. Seven arched storefront bays have fabric awnings, recessed panels, lanterns, window boxes, climbing roses and overflowing planting. The flanking inns moved outward to open the garden and delivery-yard approaches.

The garden uses spline-shaped gravel paths, low perimeter masonry, stone edging, attached benches, planted beds, modeled grass tufts and a branching olive with individually oriented leaves. The shed has boarded doors, hinge straps, a tap and basin. A separate meadow surface removes the repeating wave pattern from the playable grass. The existing in-map village trees also use small-leaf canopies.

Bakery Hall has arched doors, a domed masonry oven with a recessed hearth, cut voussoirs, a translucent flame texture and warm bounce light. Timber planks, beams, diagonal braces and battens replace the exposed clay underside. Bread racks, trays, scored loaves, counter panels and flour sacks furnish the room. The A arcade has three arches. The delivery shelter has a pitched roof, timber braces, coopered barrels and a spoked handcart. Modeled tile channels, planted window boxes, cobbled lanes, flowers and cypress urns extend the detail across the village.

Southern backdrop buildings moved beyond the expanded play footprint. Legacy signs and festoons attached to moved buildings were relocated or omitted in the exhibition. Door arch infill uses the same opening dimensions as the rendered arches. New decorative ironwork, foliage and small fittings follow the existing scenery convention. Their physical qualification remains pending with the paused checks.

Browser views of the detailed revision render without page errors in the direct viewer. Current captures are `tmp/fontessa-redesign/visual-stairs.png`, `visual-bakery.png`, `visual-garden.png` and the normal exhibition view `detailed-live-overview.png`. The normal page completed its loading stages and displayed the detailed map before being paused for visual review. The temporary viewer HTML was removed after capture. This is the native 3D implementation of the sketch. Exact visual matching, GPU frame rate and competitive balance remain unqualified. Automated tests and full gameplay qualification remain paused at the owner's request.

## Sketch lane layout and closures

The preceding cutaway showed two west footbridges, an uninterrupted east gallery and four bakery doors. The owner asked to reproduce the whole sketch, including which streets and openings it closes.

The exhibition now ends the exposed canal at the west masonry wall. It uses the garden bridge and Mid bridge as the only exposed-water crossings. The deleted bridge is removed from the physical terrain, water crossing list and stonework. Two winding garden approaches converge toward the surviving bridge. The bakery is connected by its south, Mid and market arches. Its east side is continuous masonry, and the attached storehouse spans the old gallery bypass. The long gallery floor, crate route, rail and cupboard-side staircase are removed. B retains its local balcony above the market and reaches it from new steps in the square, outside Bakery Hall.

A's arcade has a continuous inland wall and three canal-facing arches over a tall sill. The west end opens toward the courtyard. The Customs Window keeps the raised Mid view and rear stair. Its ground-level Mid door and civic passage were closed as part of the archive wing. The new court houses, north street backdrop, delivery lane and residential edges define streets across the map. The radar follows the narrower canal and new connector footprints.

Visual comparison used the previous captured overview and a fresh live Exhibition cutaway. The map's browser route inspection showed connecting paths from T spawn to both approaches, from Mid into both connectors and from CT to both sites. The Mid bakery door was shifted north of the bridge handrail after that inspection found the long detour through the south door. Automated tests and match audits remain paused. Earlier focused fixtures for the old service door and gallery shortcut still describe the retired layout.

## Mid doors, bakery sightlines and the two edge lanes

The owner identified three omissions after reviewing the previous cutaway. The Customs street door had been sealed, the west garden path stopped short of the quay, and the bakery storehouse cut off Oven Lane. The Customs door and its interior stairs now reach the lookout again from street level. The garden's west path runs beside the workshop and rounds the bank cottage onto the quay toward the A bridge. On B, the storehouse and residence sit back from the bakery wall. A recessed stone portal marks the ground-level turn into the fountain market.

The central bridge now spans the canal and the lower towpath with separate barrel arches and a shared masonry pier. Its 4.72 m deck connects four shallow treads at each end. The raised bakery abutment that projected above the bridge was lowered below deck grade. The deck stones, iron handrails, limestone arch rings and lanterns use the same dimensions as the route and terrain. The exhibition radar shows the wider deck.

The bakery has a 3.15 m masonry partition with a short return behind the oven. The wall interrupts the sightline between the entry and market doors. Both sides of the partition have through aisles. Glazed tile insets, bread-proofing baskets, a pastry bench, stacked firewood, shutters, copper downpipes and stone trim dress the hall and its street frontage.

Browser route inspection reached the market from Oven Lane, the Customs lookout from Mid, both lanes around the bakery partition, and both canal crossings. The bakery's standing sightline was blocked for all nine combinations sampled across the main door widths. Browser views include `refined-mid-bridge.png`, `refined-oven-lane-turn.png`, `refined-garden-quay.png` and `refined-map-cutaway.png` in `tmp/fontessa-redesign/`. The direct viewer reported no page errors during these captures. Automated checks and seeded gameplay qualification remain paused.

## Street-level T courtyard, open basin and market rebuild

At the owner's request, the exhibition removes the 2.4 m spawn terrace, its stair flights and their geometry. The five existing spawn slots land at street level. Four shops and four restaurant fronts surround an outdoor courtyard with timber canopies, café tables and stone planters. The exit widths for A, Mid and B are 2.80 m, 2.94 m and 2.79 m. A short wall beyond the Mid exit blocks the straight line from spawn into the street.

The west basin ends at x = −36.3, shortened 2.1 m to give the gate a dry approach around the end of the canal. This lane reaches the A courtyard. The lowered towpath and its access steps are removed from terrain, collision and scenery. The former towpath floor is at street level. Mid keeps a single bridge arch and water continues under the bakery culvert. The ochre Mid house has a plain canal-facing wall at ground level in the exhibition.

A flour merchant's house screens the open yard south of Bakery Hall, with paths on both sides. The angled doors at the street and market arches and the folded leaves at the Oven Lane portal share their positions with the physical door slices. The bake room gained a mixing island, flour storage and a paddle rack. The garden has boarded cottage and workshop doors. One roof surface per building and a relocated, pruned olive clear the overlapping treatment. B has striped canopies with distinct profiles, repositioned counters, extra storage cover and new stone and glazed detail around the fountain.

The browser baseline for this pass was a 2.4 m spawn, a blocked western basin gate, and a −1.2 m towpath. The final browser inspection checked spawn slots, all three exits, the route to A around the west basin, a direct Oven Lane route to B, the two bakery door gaps and the blocked sightline through the hall. Browser views in `tmp/fontessa-redesign/` include `street-spawn-overview.png`, `street-spawn-restaurant.png`, `street-water-arch.png`, `street-b-market.png` and `street-bakery-doors.png`. Automated playtesting remains paused.

## Merchants’ Exchange, canal arcade and Customs market wing

The Merchants’ Exchange occupies the open strip beyond T spawn. Its walls cut the standing view down the middle of the approach. A paved lane runs along each side. The separate Customs booth sits beyond the bridge steps and leaves room to turn toward either site connector. Moving the booth back from the bridge landing shortened the browser route from the landing into Bakery Hall from 58.5 m on the first placement to 8.3 m.

The arcade’s window wall now stands on the north canal edge. Its sill is the retaining wall through that section. Benches, a ledger cabinet, lanterns, tile trim and timber joists furnish the covered walk. Roughly 34 m of matching ironwork follows the exposed quay, with gaps at both crossings. The art and physical ironwork share rail and post coordinates.

The east Customs wing reaches the former flower-kiosk footprint beside B. Its market door opens onto an indoor turn around the archive, between the bridge-side entrance and the market. The park and bakery approaches remain connected. Casa Dolce Vigna widens from 5.00 m to 6.52 m and gains .89 m of depth. Its sign follows the new face.

Browser map inspection confirmed both exchange lanes, the arcade in both directions, the shorter route from the bridge into the bakery, and the new Customs passage in both directions. The prior standing sightlines through the southern approach and across the bridge landing are blocked. The two annex doors have no direct standing sightline. Captures in `tmp/fontessa-redesign/` include `mid-exchange-overview.png`, `mid-arcade-interior.png`, `mid-quay-ironwork.png`, `mid-customs-booth.png` and `mid-market-wing.png`. Automated playtesting remains paused.
## Opposing traffic at the Exhibition Mid stair

The stair could be traversed alone, but opposing teammates sometimes stopped there. `learnedContactMotion()` offered a 1.12 m diagonal or 1.25 m flat sidestep; the stair walls blocked both, so traffic choices cycled without a physically usable lateral move.

The contact policy now tries compact offsets based on actor radius and checks each candidate against movement collision and nearby bodies. A chosen sidestep or back-step holds until the blocker clears or 0.65 s after selection. The change is generic: it adds no map-specific coordinates or authored bot destinations.

`fpsLiveRouting.test.mjs` verifies an actor walking the stair in both directions, then opposing actors passing without collision or jumping on four seeds. Its final focused run passes 11/11 after the retired-gallery fixtures were refreshed. `fpsFontessaExpansion20261206.test.mjs` now passes 6/6; current build, worker and browser results are recorded below.

## Customs connector and balcony climb follow-up

The owner approved an Exhibition-only rebuild of the Customs market wing, an Exhibition-only bin relocation and a scored route onto the B balcony. Match audits and scorecards remain paused.

The connector footprint is x = 4.62–13.02, z = 16.4–24.8. Its 2.2 m south, north and east doors connect Mid, the CT approach and the market. An L-shaped return wall blocks all standing-height door-to-door sightlines; focused geometry checks confirm the exterior routes and at least 1.8 m of turn clearance. The east wall is set back from the fountain, and the south forecourt is closed toward B. The open strip is paved as a market court.

The Exhibition runtime relocates the bin clear of the balcony stair; the replay map retains its original bin and does not receive the new Customs walls. The B climb uses two physical crate solids and terrain patches at 0.6 m and 1.2 m, landing on the existing 1.8 m balcony. `terrainJumpShortcuts()` derives the chain from `GroundPatch.climbable` and routes it through the existing scored shortcut chooser; it adds no authored destination or situational jump rule. A physical regression steps the route through every actual landing.

The viewer already renders map solids as meshes, so the new `gallery`-classified walls did not need a second wall-rendering path. The south/north/east portals and DOGANA sign are scenery details; the hipped roof keeps `market-annex-roof` for the roof-cutaway and radar filter, with matching roof collision bands. The crate bodies, rails and top slats are drawn from the Exhibition solids.

The geometry rewrite retired the old market-gallery floor. Its graphics test was updated to assert that the obsolete Exhibition promenade is absent, rather than importing a removed gallery constant. The old routing fixture also expected that removed raised gallery and a crate shortcut from its former coordinates; it now checks the current balcony/replay floors, while the dedicated connector suite covers the new crate route. No assertion forces a bot to choose the climb in a fixed scenario.

Focused checks on the final affected files: `fpsFontessaExpansion20261206` 6/6; `fpsLiveRouting` 11/11; `fpsLiveGraphics` 7/7; and `fpsFontessaVisual20261120` 9/9. `npm run build` and `node scripts/build-worker-engine.mjs` pass from `EsportsClash.Web`.

The final root `npm run check:game` run reports 1,025 tests: 995 pass and 20 fail. Those 20 failures match the known baseline failures; three stale Exhibition geometry fixtures were updated or retired. The check exits nonzero before its trailing `tsc -b`, so the separate Web build is the type-check/build evidence. `npm install` was up to date and reported one high-severity audit advisory; dependencies were not changed to address it.

A local `#fps-simulation` launch rendered the Exhibition overview and Customs interior/approach. The browser also logged failed `/world-live` WebSocket handshakes and one 422 response; the canvas still loaded, but backend integration is not qualified. The north-door sign and crate climb were not visually inspected close-up. No match audit, scorecard, GPU performance check or balance qualification was run.

## Low A Heaven and the Bakery Hall footprint

The pre-change Exhibition snapshot had 1,391 navigation nodes, a −1.12 m T courtyard floor, and paths of 80.11 m to the A approach and 85.28 m to the B approach from T spawn. The roof terrace above the canal arcade is removed. The arcade retains its extended ground-level walk, raised canal sill and pitched roof.

Heaven sits beside the clock tower at +0.75 m. Its stone opening faces the A plant mark. The courtyard has a direct jump up to the landing, a drop back down and a set of side steps. CT can walk in through the Town Hall service entrance, take five risers, and turn through the tower to reach the house. The connected indoor route from the rear entrance to the overlook measures 29.48 m. The jump uses the existing map-derived shortcut system and filters its approaches against the walls and the stone cheeks.

Bakery Hall has a projecting oven wing, angled entrance returns and a recessed service wing. The roof follows the stepped footprint across the main hall and lower wings. The T-side, Mid and B Market portals remain usable. The western canal is open. Water continues below the bakery in a stone barrel vault up to x = 30.35 m, beneath a street-grade slab.

The Public Services CT vestibule leads to B Market through an indoor turn. The former ground-level door from Mid is filled, and the original Mid door and upper window remain. The lowered T courtyard leads out by three physical stairs. Matching paving links two gated streets to the surrounding district.

The focused Exhibition geometry suite checks the real jump and drop, both directions through Town Hall, Bakery Hall portal clearance, the covered canal, the two Mid-height approaches and the three T courtyard stairs. The direct browser viewer captures are in `tmp/fontessa-redesign/` as `heaven-a-exhibition.png`, `bakery-shaped-exhibition.png` and `bakery-culvert-exhibition.png`. Full match audits and balance qualification remain paused.

## Rear-access A Heaven and the wider civic courtyard

Exhibition v17 moves the clock tower, Heaven house and Town Hall 3.25 m west. The roof, portico, columns, masonry detail and their collision share the translated building positions. The lower service wing gives the rear alley a visible doorway. Its five interior treads rise to the 0.75 m overlook. Recessed tiled links join Heaven to the tower and Town Hall. A solid parapet lets players jump down to A and blocks the same jump from the plaza. The former exterior Heaven steps and the old Town Hall forecourt treads are gone. The tower planter hugs its east wall and the approaches from the canal lane and Town Hall street are visible from the A plant mark.

Before the move, the focused Fontessa suite passed 7/7. The Exhibition graph had 1,334 nodes, the indoor Town Hall route was 29.30 m and the old walked route from the plant mark to Heaven was 14.35 m. After the move the graph has 1,333 nodes. The shelter door to Heaven route is 7.06 m. The Town Hall route is 28.11 m from the exterior service approach and 28.88 m in reverse. The shortest walk from the plant mark now rounds the house and comes in through the rear alley in 23.24 m.

The focused Exhibition suite passes 8/8 and the routing, graphics and Fontessa visual suites pass 27/27. Closing the rear door and lowering the court sill each failed the corresponding regression check. Browser views of the new courtyard and rear entrance are in `tmp/fontessa-redesign/a-v17-court.png` and `tmp/fontessa-redesign/a-v17-rear-eye.png`. Match balance and GPU performance remain unqualified.

The production build and local Fontessa Exhibition launch passed. The root game check ran 1,027 tests with 997 passing, 10 skipped and 20 failing. Nineteen failure names match earlier logs. The other failure measures defenders in the centre of the replay Fontessa sites at 17.2% against a 10% limit. That fixture uses the replay runtime and the redesigned A site uses the Exhibition runtime. The final door trim and window clearance were reviewed in the browser and the 35 focused checks passed on that final snapshot.

## A backsite passage, clock gallery and crate cover

Exhibition v18 opens a pair of arched doors through the ground floor of the Heaven house. The west alley connects to the south side of A and turns toward the plant area outside the exit. The rear Heaven stair rises off the side of the passage. The three courtyard-facing bays have iron grilles that allow sight and shots between the bars. The masonry infill beside the Town Hall service entrance closes the narrow dead end without trimming the playable stair. Stone clock surrounds, forged anchors and arched reveals finish the tower and its adjacent galleries.

Four timber crates provide cover at the Town Hall edge of the plaza, the east approach and inside the canal arcade. Each blocks bodies and vision and applies the existing 0.36 penetration damage scale. The courtyard approach lanes and both arcade exits remain passable.

The pre-change focused Exhibition suite passed 8/8 and the nav graph had 1,333 nodes. From the west alley at x = ?36.5, z = 11.4 to the courtyard at x = ?23.9, z = 15.85, the walked path fell from 56.68 m to 16.71 m in either direction. The graph now has 1,338 nodes. The 12.86 m arcade traverse and 28.11 m Town Hall approach to Heaven remain available. The final focused geometry, routing and graphics run passed 39/39. The browser review found an old noticeboard and plinth across the rendered exit. Both were moved out of the doorway and the new visual regression checks the drawn bounds. Closing the west door, filling a grille bay, making a crate opaque, and restoring the old noticeboard position each failed its targeted test.

The production build and the browser's live Exhibition launch passed. The root check reported 1,037 tests with 1,007 passing, 10 skipped and 20 failing. Nineteen failures matched the previous run. The additional replay smoke-lineup test passed by itself. The previous replay centre-hold failure passed in this run. The visual suites were rerun after the doorway trim fix. Browser captures are in `tmp/fontessa-redesign/a-v18-*.png`.

## Tactical garden redesign (owner, 2026-12-12)

Built from the owner's concept image. The west residence, the garden inn and the old lawn are gone.

- **What is there.** A round court sunk 0.9 m with a gazebo, two curving flights of steps, a raised central bed with boulders and a tree, two clipped hedges, a pergola walk to the garden bridge, and a wisteria gate with a flower stall from the T market.
- **One source of geometry.** `fpsFontessaGardenLayout.ts` holds every curve. The scenery (`fpsFontessaGarden.ts`) draws those curves, and the solids, floor patches, lawn holes and nav runs follow them. Change the curve there, not in the scenery.
- **Cover rules.** Hedges stop sight but let bullets through at 0.7 damage. Stone beds, boulders and the court wall stop both.
- **Lawn and walls.** The lawn's depth bias draws it through a wall face it touches. The hole in the lawn therefore ends inside the court wall, and each tread is cut in three slices to follow the sweep.
- **Eye-level sightlines.** Lines that stay between 1 m and 2.4 m skip solids that end below 1 m (`eyeCollisionSolidsAt`). The new low walls had raised the cost of a garden sightline about sevenfold.

| | Before | After |
|---|---|---|
| T to A | 82.7 m | 78.8 m |
| T to B | 113.1 m | 113.1 m |
| CT to A / B | 31.0 / 32.6 m | 31.0 / 32.6 m |
| T to the west lane | 70.9 m | 75.7 m |
| T to A by the west lane | 112.2 m | 116.9 m |
| T to A through the lower garden | none | 125.2 m |
| Garden point pairs over 8 m apart that see each other | 44.2% | 41.3% |
| Scene vertices | 1.85 M | 2.18 M |

**Checks.** `fpsFontessaGarden20261212` 3/3 (both flights, gate and pergola open both ways; drawn walls stop shots; the eye-level index agrees with a full search on 400 lines), `fpsFontessaExpansion20261206`, `tsc -b`, the worker build and browser renders. Six rounds on seed 101 had no player stuck in the garden; they ran before the quay bed moved about 0.7 m to clear the gap by the boulder.

**Open.**
- No player entered the lower court or the gate in those six rounds; 10 player-rounds used the garden and 6 the pergola. The lower-garden route to A is about 46 m longer than the direct one.
- Frame and step times were measured on a busy machine and do not settle whether the map costs more. On identical points outside the garden, path, movement and sight calls cost the same as before.
- Balance, suites and GPU cost are not measured.
