# CT/T Model Detail, Locomotion Animations, Chest Clearance & Crouch-Spam Restrictions (2026-12-06)

## Summary
- **Locomotion & Leg IK (`fpsOperativeGait.ts`, `fpsOperativeRig.ts`)**: Bounded lateral/horizontal swing excursion inside an airborne hip-reach envelope, stopped stance width from inflating on strafes/diagonals, shortened stair/backpedal/crouch strides while keeping stair tread contact high, tuned crouch-walk knee-pole tracking to remove bow-legged splay, added directional backpedal/strafe torso counterbalance, and capped standing pelvis drop to stop sumo-squatting on stairs and strafes.
- **Weapon & Equipment Chest Clearance (`fpsLiveViewer.ts`)**: Moved pistols (`+85..95 mm`), unstocked SMGs/shotguns (`UNSTOCKED_TORSO_GAP = 62 mm`), shouldered long guns (`SHOULDER_POCKET` `+22 mm` forward, `TORSO_GAP = 24 mm`), knife (`+80 mm`), bomb (`+90 mm`), and prepped grenades (`+60 mm`) further off the chest while keeping every palm within `< 15 mm` of its grip across stand, crouch, yaw, and pitch.
- **CT & T Rigged Model Detail (`scripts/build-fps-operative-models.mjs`, `public/models/fps-operatives/*`)**: Kept the 22-bone `LIVE_HITBOX` skeleton, 4 draw calls, and 2 shadow casters per operative while adding rear/3P kit and surface detail:
  - **CT**: Rear callsign patch, twin chem-lights, hydration drink tube over right shoulder, comms cable to shoulder harness, rear belt carabiner & flex-cuff loop, helmet crown IR strobe, NVG retention bungees, headset boom microphone, combat-shirt knit/sleeve contrast, boot heel counter/tread lugs/pull-loop, and trouser seam/blousing detail.
  - **T**: Compact rear canvas day-pack with flap, twin cinch straps & buckles, rolled bedroll/cordage, stitched jacket shoulder yoke/back seam/epaulets, left forearm field watch, deeper ribbed beanie geometry/shading, boot heel counter/tread lugs/pull-loop, and trouser seam/blousing detail.
  - Regenerated all 15 baked skeletal clips to match the updated gait stance.
- **Crouch-Spam Restrictions (`fpsLiveMovement.ts`, `fpsLivePositionDanger.ts`, `fpsLiveSimulation.ts`)**: Strengthened CS2-style ground crouch cooldown (`LIVE_CROUCH_BASE_COOLDOWN` `0.22 -> 0.65 s`, `LIVE_CROUCH_FATIGUE_COOLDOWN_SCALE` `0.38 -> 1.15 s`, slower decay `0.45 -> 0.26 /s`), strengthened duel/hold crouch fatigue penalties & hysteresis, fixed the pre-move speed check (`> 1.3` -> `> LIVE_CROUCH_SPEED + 0.35`) that had been clearing crouch during crouch-walks, gated blinded/peek/duel crouch triggers on cooldown & fatigue, and required stationary angle-hold crouch to settle (`speed <= LIVE_CROUCH_SPEED`, `holdingSince >= 0.25 s`).

## Baseline vs. After Measurements

| Metric | Before | After |
|---|---:|---:|
| Normal strafe reversal: max lateral foot excursion | 722 mm | 434 mm |
| Normal strafe reversal: max boot-to-boot span | 1,260 mm | 850 mm |
| Normal strafe reversal: min boot separation | −218 mm (crossed) | +30 mm (clear) |
| Normal strafe reversal: max pelvis drop | 272 mm | 15 mm |
| Fast strafe reversal: max lateral foot excursion | 672 mm | 439 mm |
| Crouch strafe reversal: max lateral / boot span | 450 / 829 mm | 289 / 566 mm |
| Crouch-walk fwd / back: min knee separation | 438 / 445 mm | 367 / 367 mm |
| Fontessa stairs run straight / angled: max pelvis drop | 125 / 86 mm | 6 / 23 mm |
| Pistol hold (`glock` / `deagle`) `gunZ` | 340 / 330 mm | 435 / 425 mm |
| `tec9` / `cz75` `gunZ` | 300 / 290 mm | 385 / 375 mm |
| `mp9` / `mac10` / `mag7` `gunZ` | 301 / 341 / 332 mm | 345 / 374 / 383 mm |
| `ak47` / `m4a1_s` / `sniper` `gunZ` | 406 / 377 / 504 mm | 422 / 391 / 519 mm |
| `knife` / `bomb` `gunZ` | 280 / 260 mm | 360 / 350 mm |
| CT GLB vertices / triangles (4 draw calls) | 13,362 / 17,428 | 14,058 / 17,892 |
| T GLB vertices / triangles (4 draw calls) | 11,422 / 16,312 | 12,249 / 17,296 |
| 4-seed bot rapid re-crouches (`< 1.2 s`) | 4 | 0 |

## Verification
- Focused suites (`fpsOperativeGaitHoldAndCrouch20261206` 4/4 break-tested in-place, `fpsHoldAndModels20261204` 10/10, `fpsAnimationFit20261203` 3/3, `fpsWalkAndViewmodel20261130` 13/13, `fpsOperativePolish20261129` 12/12, `fpsRiggedOperativeModels20261122` 2/2, `fpsRigOnlyModels20261202` 4/4, `fpsOperativeVisuals` 12/12, `fpsMovementInteractionsAndAntiHesitation20261122` 11/11, `fpsLiveHoldCornerAndCrouch` 4/4, `fpsRotationHoldVisionCamera20261205` 13/13, `frontendLoading20261203` 5/5): **93/93 pass**.
- `tsc -b`, `node scripts/build-worker-engine.mjs && node --check dist-worker/fps-engine.mjs`, and root `npm run build` (`vite build`): **pass**.
- Vite dev server launched on `http://localhost:5173`; automated Chrome DevTools attachment could not connect because `DevToolsActivePort` is not active on this host.
