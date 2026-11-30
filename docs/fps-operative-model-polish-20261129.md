# CT & T model polish (2026-11-29)

The owner sent two screenshots (a CT whose hands float off the pistol, a T with a floating scarf, a loose rifle magazine and hands off the rifle) and asked for both models to be polished. The plan was approved as given, without the optional five colour variations per side.

Display only. Hitboxes, the 22-bone skeleton, the 15 clips, aim, ballistics and all simulation code are unchanged.

## What was wrong

| Symptom | Cause |
|---|---|
| Hands 4–40 cm off the weapon | `solveRiggedArmIK` kept its target and forearm direction in the module's shared scratch vectors, which its own helpers overwrote halfway through the solve. |
| Hands miss when the player turns | The skinned rig ignored `torsoTwist`: the chest stayed at the feet yaw while the weapon and grip targets were in the aim frame. Death poses were captured in the wrong frame for the same reason. |
| Hands stick out past the grip | The wrist was placed on the grip and the hand was never turned onto it. |
| Boots point down in a crouch, knees fold like hinges | The generator's `smoothstep` returned 0 for falling ramps (`e0 > e1`), so foot bones had no weight and knees switched bones in one ring. The crouch clip itself was right. |
| Sawtooth straps, torn patches, floating scarf | Kit was built from superellipsoids pushed into each other. |
| Rifle stocks through the back, upright rifle beside a defuser, magazine prop not in the hand, grenades floating at the waist | Placement written for the procedural fallback body. |

## What changed

- **`src/fps/fpsOperativeRig.ts`**
  - The solver owns its vectors.
  - `torsoTwist` turns `Spine`/`Spine1`/`Chest` about the vertical.
  - Hands take a hold (`grip`, `pistol`, `support`, `magazine`, `free`): the palm, not the wrist, meets the target, and the forearm carries about half of the roll. Hands ease on and off a weapon over about 0.15 s.
  - `attachCarriedUtilityToRig` moves the inventory-driven grenades into belt pouches on the skinned torso. `CARRY_SOCKETS` must match `buildGrenadePouches` in the generator.
  - Ragdoll capture is in the aim frame.
- **`scripts/build-fps-operative-models.mjs`** (geometry rewritten; skeleton, clips and serializer kept)
  - Parametric torso, head, arm and leg surfaces. Panels, straps and pouches are laid on those surfaces with their edges sunk, so nothing can float or saw.
  - Panels are placed by arc length (`arcWalker`); squared sections crowd their angles.
  - Crease-aware normals, modelled gloves with five digits (right hand closed on a grip, left hand open on a handguard), laced boots, cloth folds.
  - Short-range ambient occlusion is baked into the vertex colours, between parts that move together.
  - CT: covered high-cut helmet with rails and shroud, headset, single-lens goggles, twin-filter respirator, plate carrier with webbing and magazines, radio, drop-leg holster, pads. T: knit cap, wraparound shades, wrapped scarf with a bib, field jacket with a skirt, four-pouch chest rig and harness, satchel, belt holster, rolled sleeves, fingerless gloves.
- **`src/fps/fpsLiveViewer.ts`**
  - Long guns sit forward by `WeaponGripProfile.shoulder` on the skinned rig, so butts reach the shoulder.
  - Reload hands fetch from the chest pouches and carry the magazine prop. Plant and defuse put both hands on the device; a defuser's long gun hangs across the back and a handgun goes to the thigh.
  - One continuous curved rifle magazine (`createCurvedMagazine`), a base under the carbine's front sight, and no handguard vents floating past the MP9 and MAC-10 muzzles. These meshes are shared with the first-person view.

## Results

| | Before | After |
|---|---:|---:|
| Wrist/palm to grip, all measured weapons and poses | 43–401 mm (wrist) | under 15 mm (palm), all 23 weapons, 7 poses |
| Chest yaw error at 0.5 rad of aim twist | 0.5 rad | under 0.1 rad |
| Vertices CT / T | 5,165 / 4,687 | 13,218 / 11,032 |
| File size CT / T | 717 / 679 KB | 1,281 / 1,128 KB |
| Draw calls / shadow casters per operative | 4 / 2 | 4 / 2 |
| Built page, Spillway 3P, frame p50 / p95 | 8.3 / 14.8 ms | 8.3 / 16.4 ms |

The vertex count is above the 9,000–10,000 given in the plan; frame times did not move. The machine was at 88–100% CPU during these runs (another session was working), so read them as "no measurable slowdown", not as a benchmark.

## Checks

- New `src/fpsOperativePolish20261129.test.mjs` 7/7: palm distance, aim twist, segment lengths, foot and knee skinning, death pose and grenade sockets, winding and normals, magazine closure. It caught the curved magazine being built inside-out.
- `fpsRiggedOperativeModels20261122`, `fpsModelMovement20261122`, `fpsOperativeVisuals`, `fpsOperativeHitbox`, `fpsLiveRenderBatching20261122`, `fpsLiveGraphics`, `fpsLiveRenderPerformance`: pass. One assertion in the rigged-model test now lets the throw settle for 20 frames, because hands ease off a weapon instead of snapping.
- `npm run build` passes. Full suite 774/782: the 8 failures are in files whose import graph does not reach anything changed here, while another session was editing `fpsLiveSimulation.ts` (`fpsAutomaticLearning`, `fpsLiveBrain`, `fpsLiveIntel`, `fpsLiveTactics` ×2, `fpsRoleInteraction20261117`, `fpsSpillwayVisualAi`, `fpsTacticalEmergence` Emergence 7).
- The real built page was played in headless Chrome on Fontessa and Spillway.

## Open

- Spillway logged 2,499 "Unable to compile effect" errors, the same number as the build before this pass. They were wrongly reported here as harmless: they hid every weapon on Spillway. Found and fixed on 2026-11-30 ([record](fps-walk-and-viewmodel-20261130.md)).
- All five players on a side still share one look.
- The sliding gait and the old first-person arms noted here were replaced on 2026-11-30 ([record](fps-walk-and-viewmodel-20261130.md)).
