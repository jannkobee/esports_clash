# CT/T movement and learned body-contact choices (2026-11-22)

The owner reported unsmooth CT/T movement and asked to remove automatic give-way. They clarified: keep physical body blocking; AI should learn when to give way. They also asked whether Tactical Nav restricts bots to the displayed lines.

## Movement rendering

- `fpsLiveViewer.ts` treated positive world-space `jumpY` as airborne. Grounded players on raised floors and platforms therefore held a jump tuck. It now reads the jump state and height above `groundY`. Render interpolation includes support height and vertical velocity.
- The footfall clock formerly reversed with the sign of a per-frame forward displacement. Turning while moving backward could reverse the clock; the fixed displacement threshold also behaved differently at different display rates. Phase now advances from grounded travel distance, with direction blended into the leg pose.
- Forward, lateral, walk/run and crouch transitions blend continuously. The old threshold at half crouch no longer abruptly changes stride length. This is display-only and does not change shot accuracy, acceleration, collision or authoritative aim.

## Contact choices

Removed the old `trafficMotion` detour, player-id right-of-way priority, continuous separation forces, forced sideways push, queue-speed reduction and "Making room for teammate" override. Tactical trade spacing and real body collision remain.

`learnedContactMotion` starts only after a teammate obstructs requested movement for 0.2 seconds. Simply following a moving teammate does not trigger it. It uses five bounded actions: advance, wait, left, right and back. Geometry and body clearance filter the possible displacement targets; an action commits for 1.35 seconds. Human input, active duels/peeks, jumps, objective channels and utility preparation bypass this policy. It cannot move someone through a teammate or a wall.

`fpsLiveTrafficLearning.ts` scores choices from actual forward progress by the actor and the obstructing teammate. Sideways distance alone earns nothing; repeated blockage earns negative feedback. Context is only following/crossing/opposing and open/tight space. There are no identities, private enemy coordinates or authored player-priority rules in experience samples. Stalled advance choices remain visible to the existing stall diagnostics; route repair waits for a committed contact action to finish.

Traffic is an optional additive field on the existing movement checkpoint and completed-round experience. Earlier checkpoints load without losing duel/peek weights, counts or history. Learning runs update at round completion and use existing browser/worker persistence; hourly experience summaries include contact samples. Frozen runs read pinned values without updating them. An untrained table breaks equal-value ties with the seeded decision stream. This implements a learning path, not an already trained or competitively qualified contact policy. No approved bundle was changed or promoted.

## Tactical Nav

The overlay draws the runtime's actual navigation nodes and neighbor links. Pathfinding uses these to find connected, reachable routes around geometry and between levels. Bots choose continuous destinations, take direct clear routes, smooth away unnecessary waypoints and use independent physical movement between waypoints. The lines are not mandatory rails. Hiding the overlay changes only rendering. Removing the graph without replacing its route/reachability consumers would break routing around obstacles and between levels.

## Verification

- The two new animation regressions failed before the fixes: elevated grounded CT/T poses, and backward/view-turn stride continuity at 30, 60 and 144 Hz.
- `npm run check:game`: 706/706 tests, architecture/design checks and TypeScript passed during implementation.
- Final focused checks: 53/53 passed, covering animation, body collision, doorway and opposing narrow-gap traversal, pinned contact choices, following without contact, actual progress feedback, frozen/learned lifecycle, storage, deduplication, malformed-batch atomicity, legacy checkpoint preservation, human input and gunplay.
- Headless Chrome rendered CT and T forward, strafe and backward poses on a raised floor using the actual operative renderer. These are controlled previews, not a measured live-match GPU or frame-pacing review.
- Production build, worker bundle build and `node --check` passed. The production log is `EsportsClash.Web/tmp/movement-build-final.log`. Short serial polish audits completed two rounds each on Fontessa and Spillway (seed 101), with zero registered stuck episodes. Spillway had one timeout. These are smoke checks, not balance evidence, proof that every contact resolves, or a performance comparison.

No deployment, migration, model promotion or approved-model replacement. Unrelated pending work is preserved.
