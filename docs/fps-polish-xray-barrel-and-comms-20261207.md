# FPS polish, X-Ray, held-object intel and truthful comms (7 December 2026)

## Scope and preserved decisions

The owner's attached eight-upgrade prompt explicitly approved implementation without another plan approval. The working tree already contained the unified Fontessa/tactical-AI upgrade. Those changes, and the later independent adaptive-render-quality changes, are preserved.

No map layout or authored bot destinations were added. Cover routing uses map solids, walkable segments, position danger and individual continuous scores. Physical held-item metadata describes geometry, not bot behavior. Anatomical vision remains ten points and bullet hit traces remain anatomical. Foreground weapons remain in rendering group 1. Public additions are optional discrete `mood` and `headCue` fields; public replay redaction remains intact.

## Implementation

- **Movement:** cautious searches price wall adjacency and keep guarded corners out of midpoint relaxation. `liveCoverRoute` samples the existing route, scores lateral candidates by cover and danger, and checks the terrain, floor and both connecting segments. Learned routes receive the same refinement. Early waypoint consumption preserves cover adjacency. The destination stays unchanged.
- **Reaction and crosshair placement:** detailed base delay is 195–630 ms, with the legacy estimate using the same elite floor. Off-axis cost begins beyond 0.13 rad, and increases with angular error. Initial hand motion waits for most of reaction; wide movements retain more error and correction variance. Anticipation and a truly parked crosshair receive stronger readiness, and held angles poll vision sooner without reading hidden actors.
- **Held-object intel:** all 27 item tips were measured from the drawn rigs/vertices in standing and crouched poses. The separate helper respects item inventory, draw/reload/channel state and elevation. Protruding objects pass FOV, wall, destructible and smoke tests, create uncertain anonymous body-corner intel, and can produce a barrel/item radio cue. They never enter the visible body list or bullet hit volumes.
- **Radio:** generic prep chatter no longer consumes the radio throttle. Contextual throw calls queue for a single actual release. Cancelled preparations reset their precise execute-plan item and announce cancellation when appropriate. Flash confirmation waits for an accepted throw. Scouts report their current map-derived area. Defensive acknowledgements follow final positioning, and plant reports leave retake/save selection to the evaluator. Fake plants, bolt calls, cancellation, defuse and saves use the central radio writer. Speech bubbles read that writer's public message and timestamp.
- **Decision polish:** trade-context clearing reads lawful beliefs; CT action consumers use their perceived bomb clock; the caller refreshes the order before scoring; action retention fades after fresh evidence; opportunity commitment is counted once. Quiet default advancement uses clock/control/execute utility. Team response routes get the same home-duty release as territory work. Scavenging competes with route cost, exposure, recent damage, save state and the finite expected burn from lawfully observed fire at route arrival. Regroup includes the carrier; hold stability covers the existing micro-shift radius.
- **Broadcast:** two shared depth-tested X-Ray materials and two geometry/skeleton-sharing silhouette clones per rig are created at attachment. Clones stay disabled when off and are suppressed in human/clean/dead/hidden views. X toggles the persisted option. Ten stable DOM markers receive imperative `translate3d` positions from reusable projection storage; their names, item/state icons, HP, radio, mood and event content refresh with the existing HUD clock. Options independently control nametags and bubbles.

## Pre-change baseline

Captured before application edits, from `EsportsClash.Web`, using Node's TypeScript stripping. The first aggregate runner hid individual subtests, so direct module logs supplied counts. A duplicate full-match run was stopped; a surviving run loaded before edits completed successfully in 833.6 seconds. Node's declared 400-second timeout did not preempt its synchronous simulation.

| Suite | Before |
| --- | ---: |
| fpsFontessaAndTacticsUpgrade20261207 | 6/6 |
| fpsRotationHoldVisionCamera20261205 | 13/13 |
| fpsBotDecisions20261205 | 12/12 |
| fpsSmokeGradingAndAttackSync20261206 | 8/8 |
| fpsOperativeGaitHoldAndCrouch20261206 | 4/4 |
| fpsUtilityUnderstanding20261206 | 7/7 |
| fpsOfficialLiveMatch | 6/6 |
| fpsLiveBrain | 21/28 |
| frontendLoading20261203 | 5/5 |
| **Total** | **82/89** |

The seven brain failures were investigated: old courtyard/clock-tower coordinates no longer described the tested obstruction or a legal starting floor; bounds still asserted the retired 68×86 m extent; the margin test treated every solid as a full-height walking obstacle; and the probe test pinned an intent that the scored defense selector could replace. Updated fixtures use the current map or small explicit physical maps, preserve clearance assertions and test decision properties. An exploratory generated margin candidate was in deep river water, where a walking player cannot stand; that is excluded before selecting a physical navigation-margin fixture.

Timing comparison (same inputs before and after):

| Metric | Before | After |
| --- | ---: | ---: |
| 45° turn penalty, awareness 0.9 | 11.85 ms | 115.41 ms |
| Aligned anticipated contact reaction scale, crosshair 0.9 | 0.769536 | 0.507968 |
| Elite detailed base reaction | 130 ms | 195 ms |

The anticipation scale is applied to base acquisition readiness; it is not a claim that every held shot fires at that exact delay.

## Verification record

- **82/82 passed** on the final source across the new 12-test suite, brain (28), Fontessa upgrade (6), bot decisions (12), smoke grading/sync (8), gait/crouch (4), utility understanding (7), and frontend loading (5). Log: `/tmp/fps-polish-final-focused.log`. The seven original brain failures are now passing.
- **16/16 renderer tests passed** in `fpsOperativeVisuals` and `fpsRigOnlyModels20261202`. Two old animation fixtures measured retired procedural pivots; they now load and measure the actual GLB feet, head, neck and chest. Relocated actors explicitly reset their ground and jump elevation. Crouched forward head/chest clearance is measured in 3D, rather than only world Y. Log: `/tmp/fps-polish-render-fix-final.log`.
- **21/21 deliberate breaks detected:** all 12 new tests, all seven rewritten brain guards, and both GLB animation fixture guards. Mutations were exact in-place edits and each was reverted without restoring a shared-file copy. Unmodified tests passed before counting a mutation. Logs/results: `/tmp/fps-polish-breaks.json`, `/tmp/fps-polish-fire-break.json`, `/tmp/fps-polish-fixture-breaks.json`, `/tmp/fps-polish-render-breaks.json`.
- The real-duel fixture was strengthened after an initial passive-readiness mutation passed: the holder had still made a small correction. It now parks on the engine-selected hit point and asserts zero manual adjustments before firing. Final unbroken sample: **24 holder wins, 0 wide-flick wins over 24 seeds**, mean holder first shot **100 ms**. This is a controlled duel result, not whole-match balance qualification.
- Scavenging over 16 seeds: safe pickup selected **16/16**, observed long-burning pickup **0/16**, and fire expiring before arrival **16/16**. The pickup intent measures the value decision; the route's immediate goal must separately avoid currently active fire. Removing the finite burn cost makes the long-burning choice 16/16 and fails the property.
- **Root production build passed** (`tsc -b && vite build`, 39.64 s), and **worker build + syntax check passed** (1.47 s), both against an unchanged source manifest. `git diff --check` passed. Results: `/tmp/fps-polish-build-result.json`, `/tmp/fps-polish-worker-result.json`.
- **Browser:** ten rigs each have two X-Ray clones, X enables 20 and disables all 20, and clone IDs stay unchanged. Earlier settled paused-scene evidence also kept the total at 1,529 meshes through a toggle. Ten DOM markers remain mounted. Human control hides markers, clears projected anchors and disables every silhouette plus the X-Ray button; returning to the bot works. Clean Environment also suppresses silhouettes and markers. No runtime exceptions were recorded. Menu activation after pointer capture used DOM activation in the final harness; initial entry and X hotkeys were exercised with CDP input. Result: `/tmp/fps-polish-browser-result.json`.
- **Narrow viewport:** on a physical 320 px mobile viewport the broadcast toolbar is 302 × 103 px, from x=9 to x=311, within the 492 px canvas height. Markers are clipped inside their overlay. The surrounding public navigation has a separate 44 px overflow (348 px of links starting at x=16), which expands the mobile layout viewport to 364 px; this is not a clean page-wide overflow result. Screenshot: `/tmp/fps-polish-mobile.png`. No unrelated public-header change was made.
- `npm install` completed, and the Web app ran in Vite. Port 5173 serves a separate Electron app on this host; the game is available at **http://localhost:5176/#fps-simulation**.
- **Root `npm run check:game` is pending.** Architecture and design validation passed. The full run uses four CPUs and a 3,600-second external limit, with no duplicate full-match baseline. Keep this status unqualified until `/tmp/fps-polish-check-game-result.json` records completion. The first interrupted broad run reported outdated Fontessa geometry fixtures, obsolete calibration/behavior assertions and unfinished long-running files; those are not represented as passing checks.

## Reproduce

From `EsportsClash.Web`:

```sh
npm install
node --experimental-strip-types --test --test-isolation=none --test-reporter=tap src/fpsPolishXrayBarrelAndComms20261207.test.mjs src/fpsLiveBrain.test.mjs
npx tsc -b
node scripts/build-worker-engine.mjs
node --check dist-worker/fps-engine.mjs
node scripts/sync-fps-player-architecture.mjs --check
node scripts/validate-design.js
npm run dev
```

From the repository root, run `npm run check:game` and `npm run build`. Allow the full official match to finish; it can take over ten minutes on this host. Asset tests must use the Web working directory.
