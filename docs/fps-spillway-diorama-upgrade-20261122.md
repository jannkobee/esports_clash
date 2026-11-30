# Spillway 3D Diorama Map Upgrade (22 November 2026)

## Goal

Transform **Spillway** (`EsportsClash.Web/src/fps/fpsSpillway*.ts`, `fpsLiveViewer.ts`, `fpsBroadcastDirector.ts`) from a blockout surrounded by generic perimeter boxes and an infinite ground plane into a complete, multi-level 3D flood-control district and riverside park diorama that visually reproduces the primary reference composition while preserving 100% compatibility with the live 5v5 FPS simulation engine, navigation graph, acoustics, smoke lineups, and static render batching.

## What Changed

### 1. Sculpted Diorama Cutaway Base & District Surfaces (`fpsSpillwayDiorama.ts`)
- **Diorama cutaway island**: Removed the `-120..120` flat ground plane, the 15 negative-space `outer-*` boundary boxes, and the 4 outer skyline blocks from Spillway's 3D scene. Replaced them with a sculpted cutaway diorama island descending to `y = -6.2 m` with weathered concrete and rocky cliff retaining skirts, stone perimeter copings, safety railings, and two rust-orange drainage outflow pipes discharging foaming water on the far-right cutaway wall.
- **Public park & fountain plaza (Level 1 `2.8 m` & Level 2 `5.6 m`)**: Built curved sand-and-brick pedestrian pathways with raised stone curbs (`buildCurvedPath`), terraced green turf lawns, a concentric radial stone-inlaid circular fountain plaza (`sw-fountain-plaza-disc`), and a cobblestone Mid courtyard with stone border inlays.
- **Main municipal roadway (`z: 39..52, y = 5.6 m`)**: Modeled an angled dark-asphalt carriageway (`sw-municipal-road-tex`) with dashed white lane markings, a white directional lane arrow, a bicycle lane stencil icon, a 7-stripe pedestrian zebra crossing, raised concrete sidewalks and kerbs, storm drainage grates, and a service driveway into the CT compound.
- **Recessed canal basins & animated water**: Recessed the Level-0 canal bed (`y = -0.36 m`) below the dry concrete quays and yards so the animated olive-teal canal water (`canal-main-water`, `canal-short-gutter`, `canal-a-west-gorge`, `canal-ab-east-gorge`) and whitewater turbulent foam plumes (`sw-canal-foam-*`) render without Z-fighting.
- **Bombsite A & B floor stencils**: Replaced rectangular opaque pads with alpha-blended circular rust-orange `(A)` and `(B)` ground stencils and yellow painted hazard framing lines on the stone terrace (Site A) and concrete pumping yard (Site B).

### 2. Multi-Level Architecture, Bridges, Culverts & Murals (`fpsSpillwayArchitecture.ts`)
- **Staircases**: Every stair patch in `SPILLWAY_GROUND_PATCHES` renders as a 3D stone or concrete step block with masonry cheek walls, tubular handrails (`buildRailingRun`), and a batched `#d7b239` safety nosing band.
- **Retaining walls, arched bridges & culverts**:
  - Built semicircular concrete arch vaults (`addArchedWall`) for the Lower Central Canal Bridge (`sw-main-canal-bridge-arch`), the Sunken Upper-West Bombsite A Bridge (`sw-a-west-bridge-arch`), the Southwest Canal Walkway Arch (`sw-sw-walkway-arch`), the Central Connector Culvert (`sw-center-culvert-arch`), and the East Graffiti Culvert (`sw-graffiti-culvert-arch-front`).
  - Added procedural street-art graffiti murals on the west canal retaining wall (`sw-west-canal-graffiti-plane`) and over the eastern culvert arch (`sw-east-arch-graffiti-plane`).
- **Central Connector & Canal Stairhouse**: Modeled the multi-level concrete maintenance building (`sw-conn-building-core`) with recessed clerestory windows, steel service doors, warm glowing amber sconces (`PointLight` fixtures), rooftop circular HVAC exhaust fans, skylights, and an exterior cantilevered concrete catwalk (`y = 2.8 m`) with yellow safety railings.
- **Bombsite B Pumping Station & Control Building**:
  - Built the two-story industrial Control Building (`x: 15.8..29.0, z: 25.8..36.5, y = 0..7.8 m`) with ground-floor pump-bay doors and piers, a second-floor observation room matching the walkable `'upper'` `control-deck-balcony` and `control-deck-booth`, interior telemetry consoles, and a sloped dark slate-metal roof (`cutawayMeshes`) with a rooftop flue and hatch.
  - Detailed the central cylindrical concrete water silo (`b-silo-pillar`) with tension bands, domed cap, plinth, and steel inspection ladder, flanked by twin blue turbine pumps, overhead manifold pipes, hydro-valve cabinets, and timber-and-steel industrial hoarding screens.
- **Main Roadway Glass Bus Shelter & CT Service Compound**:
  - Modeled the glass-and-steel bus shelter on the north sidewalk with translucent glazing, wooden bench, and illuminated orange transit poster panel.
  - Built the CT Security Checkpoint Gatehouse (`ct-barrier-hut`) with an orange-and-white striped automatic boom barrier arm, low-rise municipal compound perimeter buildings, steel security fencing, and three white rooftop HVAC chiller units with circular fan grilles and ductwork.

### 3. Detailed Props, Vehicles & Organic Vegetation (`fpsSpillwayProps.ts`)
- **Vehicles**: Constructed multi-part 3D vehicles with chassis, cabs, windshields, grilles, wheels, and roof racks: the T Service Yard hero municipal maintenance truck (`sw-t-west-hero-truck`), the flood-response utility truck (`sw-t-truck-*`), two white CT service vans (`sw-ct-van-*`), the roadway van (`sw-bank-van`), and the Bombsite A mobile command shelter (`sw-a-unit-*`).
- **Organic trees & park furnishings**: Replaced single-sphere trees with 15-cluster faceted low-segment deciduous crowns over tapered trunks and forked primary branches (`buildDetailedTree`), plus boxwood hedges, flowering bushes, granite boulder clusters, an open timber pergola pavilion (`gardens-pergola-*`), a multi-tiered circular stone fountain (`gardens-fountain`), slatted wooden park benches, three vertical municipal flags (blue, yellow, red), iron streetlamps, wooden crates, green-tarped cargo stacks, concrete pipes, manhole rings, and traffic cones.

### 4. Isometric Map Overview Camera & Clean Environment Mode (`fpsBroadcastDirector.ts`, `fpsLiveViewer.ts`, `FpsLiveBroadcast.tsx`)
- **Isometric Map Overview camera**: Configured Spillway's `overviewCamera` to an elevated three-quarter South-Southeast isometric angle (`position: { x: 52, y: 156, z: -178 }, target: { x: 1, y: 2.2, z: -1 }, fov: 0.34`, ~38° downward tilt) and updated `computeOverviewCameraPose` to scale distance uniformly along the view ray so the isometric angle remains constant across all aspect ratios (`16:9`, `4:3`, `9:16`) while fitting all 8 bounding corners inside the frustum.
- **Diorama backdrop & Clean Environment toggle**: Extended `camera.maxZ` to `900`, suppressed the sky dome in elevated overview/tactical angles on Spillway to expose the `#424447` neutral dark-gray studio background, and added `viewer.setCleanEnvironment(enabled)` plus a **"Clean Environment (Hide Players)"** option in `FpsLiveBroadcast.tsx` to hide operatives, weapons, and simulation overlays for clean environmental inspection.
- **Static batching preserved**: All static Spillway geometry batches through `batchStaticLiveGeometry(details, undefined, tints)` using `LiveTintMaterials` (`77` active meshes in overview, down from `126`).

## Verification

- **Screenshots captured from the running Babylon.js engine (`1920x1080`)**:
  1. `spillway-1-isometric-overview.png` — Full map overview in Isometric Map Overview mode.
  2. `spillway-2-topdown-tactical.png` — Top-down tactical cutaway view of the complete battlefield.
  3. `spillway-3-bombsite-a.png` — Bombsite A terrace, main roadway, bus shelter, and sunken canal bridge.
  4. `spillway-4-bombsite-b.png` — Bombsite B pumping station, cylindrical silo, twin pumps, and two-story control building.
  5. `spillway-5-canal-connector.png` — Central canal basin, arched bridge, graffiti culvert, staircases, and Central Connector building.
- **Automated checks**:
  - `node --test src/fpsSpillway.test.mjs`: 9/9 passing.
  - `npm run check:game`: architecture sync, design validation, all test suites, and `tsc -b` passing.
