# Straight arms and visible triggers, fire, smoke in every view, AUTO's third person (2026-11-30)

The owner sent three first-person screenshots (knife, carbine, machine pistol) and asked for: straight arms, no watch, proper gun handling with a visible trigger, less bob, realistic fire for the torch, molotov and incendiary, the open reload item, better smoke without its spectator bugs, and an AUTO camera that uses third person. The plan was approved as given.

Display only. Simulation, hitboxes, aim, ballistics, smoke and fire rules, sound and the 22-bone skeleton are unchanged.

**Superseded the same day:** the view, reload and throw poses below were replaced by [the CS2-style view](fps-viewmodel-framing-and-switching-20261130.md). The owner accepted long guns hiding their trigger. Hands, triggers, magazines, fire, smoke and AUTO stand.

## What was wrong

| Symptom | Cause |
|---|---|
| Bent arms | The forearm was built as a curve, and the elbow was placed separately from the hand, so the right wrist bent about 50° and the left close to 90°. |
| Trigger out of sight | The gun sat low and close to a 64° lens, seen from above and behind. Handguns were about a third too wide, so the grip hid the blade. The MAC-10's magazine stood where its trigger is. |
| Magazine stays in during a reload | Nothing hid it, and compaction merged it into the gun. |
| Smoke breaks apart while the plant inset is open, and lags every camera move and cut | `onBindObservable` runs *after* a ShaderMaterial uploads its values, so the camera stored there was the previous draw's. With two cameras, each drew from the other's eye. |
| Fire, blood and water show through smoke | Smoke drew first (`alphaIndex` 20) and wrote no depth. |
| The followed player is invisible in smoke; hard cuts at walls | Smoke was drawn at full thickness over everything behind its front edge. |
| AUTO never used third person | `if (preview || …) return 'first'`, and the broadcast always passes a preview. Over six rounds it was first person 100% (Fontessa) and 99.1% (Spillway). The test passed because it passed no preview. |

## Hands and weapons

- **`fpsViewmodelArms.ts`.** A hold says where the knuckles point, where the palm faces and the way to the elbow. `solveViewmodelHand` lays the hand on the weapon; the forearm is a straight line from the wrist. No wrist bends more than 25° (`MAX_WRIST_BEND`, tested). The trigger finger is solved onto the blade.
- **`fpsWeaponDetail.ts`.** `weaponHandling` is the one place that knows where a grip and trigger are; the guard is built round it. Long guns have sculpted pistol grips, handguns have real widths, and the MP9 and MAC-10 feed through the grip. The Scout and the machine gun have stocks. `buildWeaponMagazine` makes the magazine, for the gun and for the hand.
- **View.** Root (placed and swayed by the camera) → lens (`VIEWMODEL_LENS` 1.2, widens across the view so it looks like a 55° lens) → pose (`viewmodelPose`: raised, turned onto the crosshair, canted).
- **Bob.** About 40% of what it was: running 1.7 × 1.2 cm, walking 1.0 × 0.6 cm. Turn lag, lean and landing dip about half.
- **Reload.** The gun is raised and canted so the well faces the shooter. Its own magazine leaves in first and third person.

## Fire

- **`fpsFireRendering.ts`.** Each effect is one mesh of quads moved on the GPU from the match clock, so it pauses and rewinds. A fire is two draws (it was 20): flames, smoke, embers, glow, burst and shards in one; burning fuel, light pool and scorch in the other.
- **No scene lights.** Spillway's materials are at the light limit; a light here would hide every weapon on that map again.
- **Faithful.** Flames stand wherever the fire burns, on the floor they burn, at the radius the simulation reports. Only a solid on that very spot keeps them off.
- **Scorch** stays for the round. Fire put out early dies in 0.45 s.
- **`fpsIncendiaryDetail.ts`.** Bottle, rag, canister and lighter. The rag is lit in the hand by the lighter, trails in flight, and burns upright whatever the bottle does. Pins are pulled by the free hand.
- **Burning players** carry flames and embers while a fire burns them. In first person the flames stay below the eyes.

## Smoke

- **Camera.** `bindVolumeCamera` writes to the bound effect, never to the material. Do not store a camera on a ShaderMaterial from a bind observer.
- **Depth.** `fpsVolumeDepth.ts` merges the map into one unseen mesh (Fontessa: 413,080 vertices, built in 70 ms with the map) and renders distances only for a camera with smoke in view. Smoke is added up only as far as the surface behind it, which is how the bots' sight tests add it up.
- **Order.** Water, glass, blood and burning ground draw first (`LIVE_GROUND_ALPHA_INDEX`), then a depth-only core, then the cloud, then effects. The core hides effects behind dense smoke.
- **Third person.** `clearNear` starts the smoke just past the followed player. Everything beyond them stays as hidden as it is to them.
- **Mist** spills over steps and quays where the floor falls away. It is see-through, so it hides nobody the bots can see.
- **Unchanged contract.** The lobes, their size and the optical depth are exactly `liveSmokeCloudLobes` and `liveSmokeDepth`. Billows thin and thicken the edge evenly about that.
- **Prewarm.** Noise and both programs are made while the map loads.

## AUTO

`chooseDirectorPlayerView`: first person for a fight, a coming shot, duel or throw, a scope, hunting, holding near an enemy, and an enemy in view or within 22 m; third person for the rest, where the chase camera has room. It cuts to first person before the first shot, waits 1.3 s of quiet before pulling back, and holds each view for a shortest shot. WIDE, kill handoffs, post-round and bomb-finale rules are unchanged.

| Live play, four rounds | Fontessa | Spillway |
|---|---:|---:|
| Third person before | 0% | 0.9% |
| Third person now | 34.3% | 37.0% |
| Kills on camera seen in first person | 18 of 19 | 22 of 22 |
| Third-person frames with the camera cramped | 1.8% | 0.1% |

The first version cut to third person wherever it was quiet. On the real page that once filled the screen with a wall: the chase camera had no room. `chaseHasRoom` now checks the space behind the player and the view ahead (tested on a real corner of the map).

## Cost

- Carried weapons: at most four draws each (tested), as before. First person: 22–44 pieces (was up to 50).
- The depth pass, switched on and off every ten frames in one run: 0.6–1.0 ms a frame (p50) while smoke is in view (before the mesh was trimmed from 526,395 vertices), nothing otherwise.
- Old and new viewer, same frozen simulation, four runs alternated on a loaded machine, p50 ms a frame, old then new: nothing on screen 10.3, 8.6 / 9.9, 10.6; smoke ahead 11.5, 8.2 / 12.1, 9.9; inside smoke 8.3, 7.2 / 8.6, 11.9; three smokes 9.7, 7.9 / 9.8, 10.0; fire 7.8, 9.9 / 8.7, 7.4; in fire 10.2, 8.9 / 9.4, 8.6. The ranges overlap; the machine's other load moved them more than the change did. Read it as no measurable slowdown apart from the depth pass.

## Keep these rules

- The forearm follows the hand. Do not place an elbow.
- Anything that moves a grip or trigger goes through `weaponHandling`.
- A claim that the player can see something needs a ray from the player's eye (test Arms 5). I had judged the handguns' triggers visible by looking; the ray test showed they were not.
- Fire adds no lights. Volumes take their camera from `bindVolumeCamera`.
- A look-ahead is evidence about what is coming, never a reason by existing.

## Checks

- New `src/fpsHandsFireSmokeAuto20261130.test.mjs` 20/20: wrist bends, straight forearms, no watch, finger on trigger, trigger in plain sight, magazines, fire, smoke, AUTO. Putting back the old camera bug, the old AUTO rule, a curved forearm or the missing room check makes it fail.
- Updated for the new decisions: the bob and watch assertions (`fpsWalkAndViewmodel20261130`, `fpsOperativeVisuals`) and the magazine's closed-mesh check (`fpsOperativePolish20261129`).
- `tsc -b` and the Web build pass. The built page was played in headless Chrome on Fontessa and Spillway in AUTO, 1P, 3P, WIDE and FILM with no console errors. Smoke and fire were also rendered through the real viewer in free, overview, third-person, inside-smoke and plant-inset views.
- Full suite 821/831. All ten failures are simulation tests whose import graph reaches nothing changed here, while another session was editing `fpsLiveSimulation.ts` (last saved 18:03). On a frozen copy of the simulation, the same test files give the same six failures with and without this change: smoke probes, reported pressure, support pop-flash, flash and swing comms, round-job scoring, Spillway AI sightlines. Two need the live repository to run (`fpsAutomaticLearning`, `fpsTeamLineage`).
- What the live failures mean for players: a player can end up inside a wall and abort a learning match (`fpsTeamLineage`, "Collision invariant"); bots hold a little more fire in smoke probes and breach smoke without support; some pop-flashes are never thrown; on Spillway bots and the drawn scenery disagree about 301 sight lines; a simulation tick averaged 7.1 ms against a 5 ms target under load.

## Open

- **Fire damage ignores walls and floors** (`fpsLiveSimulation.ts`, the fire loop uses flat distance). Flames are drawn wherever it burns, so they can appear behind a wall. It is a simulation rule, left alone; the owner has been told.
- The procedural fallback body, shown only until the models load, keeps its old gait, and a toe has no bone. Both were left out of this plan.
- Receivers are still plain blocks; only grips, triggers, magazines and fittings are modelled.
- Other GPUs are unmeasured.
