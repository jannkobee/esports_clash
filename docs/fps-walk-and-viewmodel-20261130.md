# Planted-foot walking and first-person detail (2026-11-30)

**Updated 2026-12-02:** the owner removed the procedural CT/T fallback bodies. See [rigged models only](fps-rig-only-models-20261202.md). Body instances are staged before broadcast readiness; shared handling anchors, first-person geometry and the rigged assets remain. The fallback behavior described below is historical.

The owner sent two first-person screenshots (a handgun and a knife) and asked for more first-person detail and better walking animations. The plan was approved with one change: **a stronger bob**.

Display only. Simulation, hitboxes, aim, ballistics, movement speed, sound and the 22-bone skeleton are unchanged.

## Owner decision

The November 10 crosshair reference removed decorative sideways weapon sway. The owner now asks for a strong first-person bob, so that rule no longer covers the arms and weapon. The camera and the crosshair still never move with it.

**Superseded the same day:** the owner found the bob overdramatic and the arms bent. The bob is now about 40% of the numbers below, and the arms, grips, view pose and magazines were rebuilt. See [the later record](fps-hands-fire-smoke-auto-20261130.md).

## Walking

**Cause.** Planted feet slid at 88–116% of the player's speed. The grounding helper pinned whichever sole was lowest, and that was the toe of the swinging foot. Running took 6.3 steps a second.

- **`src/fps/fpsOperativeGait.ts`** (new, no rendering imports) holds the gait: stride length, time on the ground, heel strike, flat, heel rise onto the toe, toe-off, swing and pelvis motion. It is shared by the clip generator, the runtime rig and the first-person bob. Do not fork the numbers.
- **Runtime feet.** `stepOperativeFeet` plants each foot in the world. A planted foot does not move until it lifts. A swinging foot travels to where the body will be, at a bounded speed, so reversals and stops never snap it. A standing player steps only to square up. Landing spots read the terrain, so feet stand on stair treads; a drop of more than 0.36 m is not a step.
- **Rig.** `plantRiggedLegs` solves the legs onto those feet and sinks the pelvis only as far as both legs need. Clips still drive the pelvis and upper body, in time with the feet, and still drive the legs in the air.
- **Clips.** Walk, run, back, strafe, crouch-walk, idle and crouch-idle are baked from the same gait. `npm run build:fps-models` now runs Node with `--experimental-strip-types`, because the generator imports the gait module.

| Real match movement, 75 s per map | Before | After |
|---|---:|---:|
| Planted-foot slide, mean (Fontessa / Spillway) | 1.40 / 1.64 m/s | 0.006 / 0.007 m/s |
| Foot samples faster than 14 m/s | 6,637 / 6,879 | 5 / 0 |
| Sole more than 2.5 cm through the floor | 2.9 / 3.6% | 0.00% |
| Steps per second, running | 6.3 | 3.8 |

Animation cost per operative fell in all four back-to-back pairs (for example 0.317 → 0.203 ms), because planted legs are no longer sampled from clips and forward kinematics runs only over the bones that changed.

## First person

- **`src/fps/fpsMeshSculpt.ts`** (new) builds small props: lofts, tubes, bevelled boxes and plates, lathes. It faces every piece outward. Untinted pieces carry no vertex colours, so they still batch.
- **`src/fps/fpsViewmodelArms.ts`** (new). Connected sleeves, forearms and wrists; palms with thumb mound and tendons; five jointed fingers; knuckle armour, seams, cuffs and a working-looking watch. Eight holds. Styles still decide rolled sleeves, fingerless gloves and colours.
- **`src/fps/fpsWeaponDetail.ts`** (new). Modelled handguns (the slide carries its own serrations, sights, port and extractor, so they blow back with it), a ground knife, and fittings for every long gun. Shared with the weapons carried in the world.
- **`createBevelBlock`** replaces the swollen rounded block in `create3DWeaponMesh`.
- **Motion.** `stepViewmodelMotion` (`fpsOperativeMotion.ts`) gives the footstep bob, turn lag, strafe lean, jump lag, landing dip and breathing. It takes the drawn operative's own foot phase, so a footfall seen in third person is the one felt in first. Scopes, shots, crouching and handling the weapon steady it. Running moves the weapon about 4 × 3 cm, walking about 2.5 × 1.6 cm.
- **Also fixed.** The budget carbine's short suppressor no longer floats off its barrel. The device is carried with its keypad toward the carrier.

| | Before | After |
|---|---:|---:|
| First-person pieces drawn, handgun / rifle (including the hidden reload arm) | 43 / 44 | 41 / 61 |
| First-person vertices | about 4,300 | 12,000–16,000 |
| Draw calls per carried weapon | 2–4 | 2–4 |

## Spillway weapons were invisible

Every held and dropped weapon, and the first-person arms, failed to draw on Spillway. Babylon's glTF loader raises `maxSimultaneousLights` on every material in the scene to the scene's light count when a model finishes loading. Spillway has 11 lights, and 11 light blocks plus the rest exceed the GPU's 12 vertex uniform blocks, so those materials never compiled. It began when the skinned operatives were added (2026-11-22).

`OperativeRigLibrary` now records each material's limit before a load and puts it back afterwards (`rememberLightLimits`, `restoreLightLimits`). Spillway's console errors went from 2,261 to 0 in the same run, and the weapons draw.

## Keep these rules

- A planted foot is fixed in the world. Do not drive grounded legs from clips.
- The bob moves the arms and weapon only, never the camera or the crosshair.
- Anything that loads a glTF into this scene must restore the material light limits afterwards.
- Carried weapons stay within four draw calls (tested). Put detail into an existing mesh with tints, or leave it untinted so it batches.

## Checks

- New `src/fpsWalkAndViewmodel20261130.test.mjs` 11/11. The light-limit test was confirmed to fail on the code before the fix.
- `fpsLiveRenderBatching20261122`: one assertion now requires a carried handgun to stay within four draw calls. It used to require compaction to reduce the count, but there is nothing left to compact.
- The existing rig, movement, visuals, muzzle, batching, graphics, performance and pro-regression suites pass.
- Full suite: 793/802 on the final code; `tsc -b` and `npm run build` pass. The 9 failures are all in simulation behaviour tests whose import graph reaches nothing changed here (`fpsAutomaticLearning`, `fpsLiveBrain`, `fpsLiveCombatDecisions`, `fpsLiveIntel`, `fpsLiveTactics` x2, `fpsRoleInteraction20261117`, `fpsSpillwayVisualAi`, `fpsTacticalEmergence` Emergence 7, which is load-sensitive). Another session was changing `fpsLiveSimulation.ts` throughout, most recently during this run. The 88 focused rendering and animation tests pass.
- The built page was played in headless Chrome on Fontessa and Spillway, in first and third person, with no console errors.
- **Frame times.** Two builds from one frozen source snapshot, differing only in these files, run alternately on Fontessa at 83–85% CPU load. First person p50 / p95: 8.4 / 20.9 and 12.5 / 20.9 ms after, 8.5 / 20.9 and 8.4 / 16.9 ms before. Third person: 8.4 / 16.8 and 12.5 / 20.8 ms after, 8.4 / 20.8 and 12.5 / 20.9 ms before. The ranges overlap; read it as no measurable slowdown, not as a benchmark. These runs predate the Spillway fix, which affects only maps with more than four lights.

## Open

- The procedural fallback body, shown only until the models load, keeps its old gait.
- A toe has no bone, so a boot rolls over its toe rather than bending.
