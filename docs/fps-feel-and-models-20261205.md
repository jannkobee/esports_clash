# Draws, display clock, handoffs, hold, models, sounds, defuse, trails and buy-phase jumps (5 December 2026)

Worker A of a two-worker pass. Worker B handled the decision and comms items in parallel; `fpsLiveSimulation.ts` was shared and edited in small atomic steps.

## What changed

| Item | Change | Files |
|---|---|---|
| Per-item draw times | `liveDrawTime` per item: knife 0.55 s, grenades/SMGs 0.85, USP/Glock/P250 class 0.75, Deagle/CZ 0.9, rifles/shotguns/bomb 1.0, Scout 1.1, AWP 1.25, Negev 1.4. First-person draws (`fpsViewmodelSwitch` styles) and the third-person draw both end exactly at `weaponReady`. | `fpsLiveWeapons.ts`, `fpsLiveSimulation.ts` |
| Shots on the display clock | Tracers, muzzle flash, `lastShot`/`sprayIndex`/`lastSwing` are held at the previous snapshot until the interpolated display clock reaches the new shot. The trigger finger turns about its knuckle: it starts pressing 45 ms before the shot (`TRIGGER_LEAD`) and releases about 100 ms after. | `fpsLiveRenderOptimization.ts` (`interpolateLivePlayer(…, renderTime)`), `fpsLiveViewer.ts` (`updateShotTracers(current, renderTime)`), `fpsViewmodelArms.ts` (`squeezeTriggerFinger`), `fpsViewmodelPose.ts` (`viewmodelTriggerSqueeze`) |
| Handoff | The giver first equips the item and waits for its draw (`weaponReady`), then drops it with the throw animation (`releaseHandoff`). | `fpsLiveSimulation.ts` |
| Third-person hold | Shoulder pocket 25 mm further forward (`SHOULDER_POCKET z .10`), torso clearance gap `TORSO_GAP = .012`. | `fpsLiveViewer.ts` |
| CT/T models | CT: knife sheath on the left carrier, tourniquet on the left strap. T: radio on the left strap, canteen, thigh cloth band. Distinct knives: CT tanto (flat spine, chisel tip, jimping, serrations, black), T bowie (clip point, fuller, swedge, brass guard). | `scripts/build-fps-operative-models.mjs`, `public/models/fps-operatives/*`, `fpsWeaponDetail.ts` |
| Gun and headshot sounds | `GUNSHOT_SIGNATURES`: one distinct synthesized report per `LiveWeapon` (crack, body, tail; mechanical action only under 30 m). AK, M4 and Deagle keep their mono samples. Headshots: helmeted = metallic click plus 3.15/4.72 kHz ping; bare = wet crack; lethal adds a low punch. All panned from mono sources. | `fpsBroadcastAudio.ts`, `fpsLiveSimulation.ts` (`armored` on the impact cue) |
| Defuse | A defuse starts only with the view on the device (`deviceInView`, bot looks down with `lookAtDevice` and kneels). Looking away (`pullOffDefuse`) cancels it and loses the progress. `bomb.defusing` is cleared when a defuse stops. The HUD shows a "DEFUSING · name" progress bar (`broadcast-defuse-progress`; its progress is in `scoreboardShows` at 1/40 steps). | `fpsLiveSimulation.ts`, `FpsLiveBroadcast.tsx`, `fps-live-broadcast.css` |
| Utility trail | The trail is built once per flight and shows only the last 1 s of the path: head at the projectile, tail where it was 1 s ago, alpha ramping up toward the head. It finishes fading 1 s after landing; landing ring only in the final 0.22 s. | `fpsLiveViewer.ts` (`GRENADE_TRAIL_SECONDS`, `trailDistanceAt`, `sampleTrail`) |
| Buy-phase jumps | Bots never jump during freeze time. | `fpsLiveSimulation.ts` |
| Gait (from the earlier half of this pass) | Crouching out of a strafe no longer leaves a wide planted split; a foot left in the air after a stop lands quickly. | `fpsOperativeGait.ts` |

## Measurements (before → after)

- **Freeze-time jumps** (3 rounds): 59 → 0.
- **Third-person hold** (`hold-gap`, all guns, CT/T, stand/crouch):

  | Measure | Before | After |
  |---|---|---|
  | Gun-to-chest gap, mean | 109.6 mm | 114.5 mm |
  | Gun-to-chest gap, minimum | 38.4 mm | 41.4 mm |
  | Worst gun intrusion into the body | 15.8 mm | 11.6 mm |
  | Deepest point | 16.0 mm | 9.5 mm |
  | Worst palm-to-grip gap | 17.2 mm | 20.1 mm |
  | Touch | 24.9 mm | 26.9 mm |

  Aim elevation error stayed at 0.4°.
- **Feet:**

  | Measure | Before | After |
  |---|---|---|
  | Widest planted boot split when crouching out of a strafe | 0.613 m | 0.380 m |
  | Time a foot hangs after a stop | 0.52 s | 0.25 s |

- **Models:**
  - Vertices: CT 13,218 → 13,362; T 11,032 → 11,422. Both stay under the 14,000 limit.
  - Still 4 draws and 2 shadow casters per operative.
- **Trigger:** the drawn fingertip moves back 2–15 mm on a shot.

## Tests

- New `src/fpsHoldAndModels20261204.test.mjs`, 10 tests, 10/10 pass:
  1. buy-phase jumps;
  2. defuse look-down and cancel;
  3. draw times;
  4. handoff draw;
  5. trail window;
  6. display-clock shot and trigger;
  7. knife shapes;
  8. gun signatures and headshot sound;
  9. feet;
  10. hold gap.

  Each of 14 deliberate in-place breaks failed its test.
- Fixtures updated for the new rules:
  - Pro Regression 8, 10 and 16: the handoff and defuse helpers now step the draw clock and the look-down.
  - `fpsLiveCorrections20261117` handoff test.
  - `fpsLiveMuzzle` tracer calls.
  - `fpsOperativeVisuals` AWP socket.

- **Final combined run** (both workers' source):
  - `npm run check:game` 961 pass, 27 fail, 10 skipped. All 27 failures are among the 29 baseline failures.
  - `tsc -b`, `npm run build` and the worker bundle pass.

## Open

- The HUD defuse indicator has no automated test.
- No browser or GPU check.
- The third-person head-down pose during a defuse is not separately measured.
- Standing fast strafes still cross the legs (unchanged).
- The worst palm gap grew 17.2 → 20.1 mm. That is the cost of moving the gun off the chest.

## Rules added

See the 2026-12-05 section of `AGENTS.md`.
