# Repository handoff

## Agent working rules — read before each build

- **Use this file as the project handoff.** Start here for every owner prompt. Read the linked subsystem record and relevant entries in [the prompt record](docs/prompt-records.md) before taking action. Keep durable owner decisions and regression rules here, and link the evidence and engineering rationale from the prompt record.
- **Route live FPS simulation changes through `fpsLiveSimulationCore.ts` and `fpsLiveCooperativePlan.ts`.** Before scaling or fixing actor state (`yaw`, `crouch`, `channel`, `throwLock`, `watchPoint`), destructible solids/sightlines, multi-level coordinates, order-independent caches, RNG stream separation, stakes/retake clocks, or map-agnostic spatial helpers, read [the FPS Simulation Core Contract](docs/fps-simulation-core-contract.md) and reuse/extend `EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts` instead of duplicating logic in `fpsLiveSimulation.ts` or helper modules. Before changing team orders, cooperative task composition, dependencies, reservations, or plan repair, read [the Cooperative Planning Contract](docs/fps-cooperative-planning-contract.md) and route through `EsportsClash.Web/src/fps/fpsLiveCooperativePlan.ts` and the transactional team-plan API on `FpsLiveSimulation`. Keep TypeScript aligned with `.editorconfig` and `EsportsClash.Web/.oxlintrc.json`. (Owner, 2026-12-13.)
- **Keep the owner's phase numbers and scope in the prompt record.** Check the original table before declaring a phased project complete. The weapon overhaul has [eight phases](docs/prompt-records.md#2026-12-19--complete-the-original-eight-phase-weapon-plan).
- **Document every owner prompt.** Add or update an entry in [the prompt record](docs/prompt-records.md) even for read-only reviews. Record the request and observed symptom, the working interpretation, confirmed evidence and open questions, relevant alternatives and decisions, exact changes, verification before and after, and anything left open. Start the entry before application edits and close it with the actual outcome. Link existing detailed audits instead of duplicating them. Record the owner's corrections when they arrive.
- **Apply gameplay changes dynamically across every map and location.** Consider this on every owner prompt. For gameplay or map-dependent behavior, treat a named map or location as the reproduction example unless the owner explicitly limits the scope. Use shared logic that derives decisions, positions, routes, and watch angles from each map's geometry and navigation, current game state, and lawful information. Exercise the affected behavior on every supported map runtime and at representative locations throughout each map. Record the coverage and any verification gaps in the prompt record. (Owner, 2026-12-13.)
- **Active map scope (Fontessa only, Owner, 2026-12-14).** **Fontessa** is currently the sole active map. Exclude inactive maps from all test runs, audits, scripts, UI copy, and reports (keep existing map/scenery source files intact on disk, and never add, run, or reference inactive maps in agent work). Keep gameplay logic map-agnostic so future maps work cleanly without map-ID branches.
- **Smarter bots outrank the balance band (Owner, 2026-12-18).** Do not hold back an improvement to bot play because it moves the T win rate or other balance numbers out of the recorded bands, and do not keep a baseline only to protect them. If one side's win rate rises, improve the other side's play next, not by weakening the side that improved. Report the expected balance direction so the reviewers can measure it.
- **Every player talks; each decides for themselves (Owner, 2026-12-18).** Information play is not IGL-dependent. All players report what they gather, the team pools it, and each player chooses from that pooled information, their own beliefs and their tendencies. The IGL may state a plan; players can follow it or not. Do not route proactive information gathering or movement through the caller alone.
- **Treat gameplay examples as reproductions.** Check whether the same issue occurs in other round types, buy states, and player counts before giving a fix a scenario-specific condition. Record any intended scope restriction before implementing it. (Owner follow-up, 2026-12-13.)
- **Role and scope.** Work as the sole developer on the app. Ship small, complete changes that implement the request; do not add unrequested features or broaden scope.
- **Plan before code.** Before changing application code, give the user a plan of no more than five steps, list the files to change and likely breakage, then proceed with the requested work without waiting for a separate OK. [Owner, 2026-12-14](docs/prompt-records.md#2026-12-14--continue-without-separate-project-approval).
- **Run and verify.** Use the owner's existing Web app at `http://localhost:8088` for browser checks. Never start a second dev server, run `npm run dev`, or use port 5173 unless the owner explicitly requests it. If 8088 is unavailable, diagnose the existing stack and report the blocker. Keep the owner's services running. (Owner, 2026-12-19.) From the repository root, use `npm run check:game` and `npm run build`; add focused tests for the changed behavior as appropriate. For backend or other services, follow that service's README and the relevant handoff record for its run and test commands.
- **Follow the owner's check instructions.** A request to skip checks overrides the usual verification workflow. Stop any check already running when the owner asks to skip it.
- **Done means verified.** A code task is complete when the app runs and relevant tests pass. In the final response, give the user three steps to check the result themselves.
- **Protect project decisions.** Before changing a subsystem, read its linked handoff record. Preserve explicit owner decisions, compatibility contracts, frozen baselines and artifacts, and workflows marked blocked or unqualified unless the user asks to change them.
- **Turn mistakes into rules.** If a mistake is identified, explain it in one line, fix it, and add a preventive rule here.
- **Type optional actor links.** In traversal loops that reassign an actor, explicitly type the link variable to avoid TypeScript recursive-initializer inference errors.
- **No shared scratch across calls.** A value that must survive a helper call may not live in a scratch vector that helper writes. Give each solver its own.
- **Test hand-built meshes for winding.** Assert outward normals and closed edges. Dark materials hide inside-out faces in renders.
- **"It predates this change" is not a diagnosis.** Before reporting an error as pre-existing, find out what it breaks for the player. Spillway's shader errors were passed over this way while they hid every weapon on the map.
- **Write per-draw values to the effect.** A ShaderMaterial uploads its stored values before its bind observers run. A camera stored from an observer is the previous camera's; use `bindVolumeCamera`.
- **Trim both layers of a revised floor.** Update decorative paving and render-only slabs with the terrain, and check a point on the old footprint so the removed surface cannot remain visible.
- **Render water through covered culverts.** A covered Bakery floor and portal arches initially lacked the recessed water mesh beneath them; keep the water surface/bed continuous through covered spans while the walking floor stays dry, and test the viewer's Exhibition water segments.
- **Keep canal mouths below the walking floor.** The Bakery arches exposed the shop floor from both bridges. Test opaque sight and bullet traces in both directions at player height and a clear trace through the submerged channel.
- **Check HUD overlay anchors at narrow widths.** Test the toolbar with a real mobile viewport. Setting both top and bottom on an absolute toolbar can stretch it over the map.
- **Give visible trim distinct faces.** Leave a break in the plinth at each door and let a coping replace the top of a wall instead of drawing both at the same height.
- **Mount first-person weapons to the rendered camera.** Apply handling animation in camera space. The camera already includes local look and aim recoil.
- **Keep a reason for each elevated hold.** Compare the view with the ground alternative and current teammate coverage, then repeat decisions during flight and verify the landed aim. Walking planners can project a solid top back to the ground.
- **Measure third-person wrist bend with grip contact.** Check the angle from the drawn forearm to the glove on both teams. Recalculate the wrist target after turning the palm so the hand stays seated through the swing.
- **Measure what the player sees.** "Visible", "straight" and "touching" need a test from the player's eye. Triggers judged visible in renders were hidden on nine of eighteen guns.
- **Check thrown equipment after release.** The trajectory of the palm can pass a world-space check while the empty hand falls below the first-person frame. Test the drawn palm during follow-through.
- **Measure both sides of an animation transition.** Refresh Babylon world matrices and track the posed hand and prop on adjacent frames across action phases.
- **Measure boots against the tread under the sole.** Check heel and toe at a riser, and check left and right boot spacing through a strafe reversal.
- **Release held utility on the projectile's display clock.** Use the projectile timestamp and the same render time in both camera views so held and flying props never overlap.
- **Keep the last preparation pose until the cast starts.** The current snapshot can report a throw before the interpolated display clock reaches it.
- **Pan gunshots from mono buffers.** A stereo panner can sum the original channels at hard pan. Verify left and right peak levels with the decoded recordings.
- **Break the code to test the test.** A contact test passed with the hand moved 16 cm, because it measured the point the code aims at. Measure the drawn geometry, and confirm each new test fails on a deliberate break.
- **Nothing is built during play.** Meshes made while a match runs are the main cause of lag. Sculpt through `sculptParts`, prepare ahead in stages, and keep hidden meshes away from Babylon.
- **Keep independently toggled meshes out of static batches.** Static batching disposes the individual meshes. The Forno shutter stayed visible after breaking because its geometry had been merged into the scenery.
- **Measure lag on a quiet machine with a used browser profile.** A simulation thread was proposed from step times taken while Docker was starving the machine; on a quiet one 0.1% of steps are slow, not 2%.
- **A symptom is not a cause.** A draw clock stuck after rounds was reported as a knife re-drawn every tick, because the code looked that way. Count the calls before naming a cause.
- **Count control flow, not text.** On 2026-12-19 a review called `useInformationUtility` a first-match waterfall with about 30 exits by counting `return "…"` lines; they sat inside candidate `execute` closures, and the function already chose on one scale. Track closure nesting before counting exits or writers.
- **Test with what the caller passes.** AUTO's third person passed its test without a preview, which the broadcast always sends, and never ran in the app.
- **Check both faces of interactive cards.** Hide the front face while showing the profile, and verify the return button with an actual pointer click. A visually hidden front-face selection button can intercept clicks through a 3D transform.
- **Remove unused code and files.** When replacing or refactoring a subsystem, delete obsolete code paths, unused fields, and unreferenced files (verify repo-wide with `git grep` before deleting) instead of leaving dead fallbacks around.
- **Record a baseline for each prompt.** Capture a reproducible pre-change baseline (relevant audit metrics and test counts) before editing code, compare before vs. after during verification, and record it in the handoff record.
- **Confirm a recorded fix is still in the tree before building on it.** On 2026-12-17 the three fixes recorded on 2026-12-16 ("Scan and fix TypeScript errors") were missing from the working tree: `updateRetake()` read `stagingSlack` before its declaration, so any round with exactly one retaker fighting on site threw, and `assignLiveObjective` received a player id as its clock. Start each session with `tsc -b` and a one-round probe before measuring anything.
- **Run checks on a stable source snapshot.** If an in-flight edit leaves a suite loading mixed versions, rerun the affected files against the final source. Do not edit engine files while a check runs on them: on 2026-12-10 the next increment's gate was written into `fpsLiveSimulation.ts` during W1-1's suites and had to be undone. Keep the next patch as a script in the scratchpad until the run ends.
- **Verify cold-start peaks before disabling container swap.** Setting `memswap_limit == mem_limit` at `1024m` caused Vite 8's cold dependency bundler in `frontend-dev` to OOM-loop until given `1536m` + `NODE_OPTIONS=--max-old-space-size=1024`; always test a cold HTTP load after tightening container memory/swap limits.
- **Scale continuous action utilities to the softmax temperature and feed lawful uncertainty into gun readiness.** `scoreTacticalActions()` uses `temperature = 0.42`, so leaving an unfavorable action like `save` around `-0.5..-1.5` causes accidental mid-round rolls; keep low-EV options near `-3.5..-4.0`, and include influence-map uncertainty + choke proximity in knife-vs-gun readiness so players draw rifles before uncleared chokes.
- **Transfer only an active spray.** A nonzero recoil index can still be recovering after a trigger release. Check for a live firing string before carrying the pattern to a new target.
- **Separate public eliminations from a bot's input.** Choose continuation before tracing the shot. Release stale movement locks immediately, preserve unrelated engagements and require an individual cue for kill recognition. In timing tests isolate objective drops, which independently wake tactical planning, and check attention on a direct cue as well as the feed. [Gunplay implementation](docs/prompt-records.md#2026-12-14--implement-bot-kill-recognition-and-gunplay).
- **Measure cadence in seeded matches.** A close-range spray fixture can pass while the same policy makes whole matches play like tap fire. Track the mix of taps, short bursts and longer sprays.
- **Price the time exposed in a weapon matchup.** Relative duel odds can improve when both weapons take longer to deal damage. Check damage opportunity within the return-fire or reachable-cover window, and use a gun the player actually observed for an individual matchup.
- **Measure team movement when changing fight selection or execution.** Alongside kills, plants, and local duel fixtures, compare path progress, goal reversals without relevant new evidence, and trade or regroup timing in matched rounds. A bot can keep a plausible objective label while repeatedly replacing its route. A HUD action can also change while the destination stays fixed. Trace the movement driver, waypoint, and goal together before attributing a physical loop to a tactical selector.
- **Give grounded traversal tests a physical lock.** Use landing recovery to keep a walking comparison grounded. An old bot decision timer can stop controlling the test when the decision policy changes.
- **Tie running hops to actual ground contact.** Only a clean travel landing can link on its touchdown tick. Preserve recovery after failed links and ordinary jumps. Emit movement sounds and hearing together so an airborne runner cannot produce ground footsteps. [Bot movement](docs/prompt-records.md#2026-12-14--bot-movement-bunny-hopping-and-purposeful-travel-draws).
- **Round progression tests need a complete round.** Allow for the buy, regulation, planted-device and post-round clocks before asserting a new round or its worker record.
- **Renew retained aim caches.** When rescoring keeps the same angle, refresh the recheck interval without resampling aim error. An expired cache can otherwise repeat every sightline query on every tick.
- **Verify the view before crediting an angle.** Compare direction and floor at the current eye, use the same watched height in survey and execution, and trace the prepared view at full depth. A planned turn or teammate watch alone cannot prove observation. Check interrupted turns and distant openings on both maps. [Crosshair and awareness review](docs/prompt-records.md#2026-12-14--bot-crosshair-placement-and-spatial-awareness-proposal).
- **Keep the shot's peek before resolving fire.** Damage and kills can replace or clear the active peek while resolving a shot. Attribute the prefire to the peek that produced it.
- **Mark a reached tactical goal before rescoring the shortlist.** The plays still under consideration can change on arrival. A completed angle still counts as checked.
- **Hybrid Emergent Intelligence Policy (supersedes absolute no-hardcoding, Owner, 2026-12-13).** Programmed fundamentals, dynamic tactical decisions, emergent team strategies: explicitly program and enforce world physics, capabilities, generalized tactical fundamentals, and coordination protocols (exclusive resource ownership, runtime-generated revisable task dependencies, comms-delayed acceptance, lifecycle state machines, stale-revision rejection, partial repair). Keep tactical preferences, objectives, utility selection/targeting, positioning, routes, timing, and adaptation dynamic over lawful information, attributes, personalities, and uncertainty. Never hardcode predetermined team executes, predetermined CT retakes, map-specific tactical scripts, authored bot destinations, mandatory tactical sequences, arbitrary waits, omniscient info, or artificial outcome manipulation. See [the Cooperative Planning Contract](docs/fps-cooperative-planning-contract.md).
- **Retain a scored route in the shortlist.** Apply commitment in every selection path, and decay it with failed physical progress.
- **Verify opposing traffic after scoring contact choices.** Symmetric local utilities need seeded variation; test the one-person market gap with physical bodies.
- **Count route commitment once.** Apply retention in the selector; do not also reward the same commitment in destination base scores.
- **Keep team response goals separate from territory tasks.** Score both destinations and verify the responders physically move. A recorded rotation can otherwise leave the old territory goal in control.
- **Distinguish fresh device calls from forecasts.** Preserve the confirmed C4 call on a fresh sighting. Use uncertain language for a lost carrier or estimated crossing.
- **Let dedicated vault traversal own its clearance.** Generic railing clearance must not bypass sill collision when combat interrupts a window-drop traversal.
- **Count drawable GLB geometry, not its empty root.** Model-loading checks must distinguish the loader root from meshes with vertices.
- **Run Web asset tests from EsportsClash.Web.** Their public asset paths and compiler version depend on the Web working directory.
- **Own the frame clock in loading-stage tests.** Hold frame callbacks and assert that no body is created until its callback completes; counting requests alone cannot verify staging.
- **Bound scripted block edits by adjacent named anchors.** A repeated closing brace matched a distant method during the utility phase 4 edit. Assert the expected span before writing and stop if the endpoint falls outside the intended method.
- **Edit large files sequentially or atomically.** Never issue parallel `edit_file` calls against the same large source file (such as `fpsLiveSimulation.ts`); concurrent write races can truncate trailing lines. Apply multi-region edits sequentially or through one atomic script, then verify line count and `tsc -b`.
- **Replace `aimFocus` on source transitions and keep moving trade pre-aim unprojected.** In `preAim()`, renewing `focus.until` across a `"route"` → `"hold"` transition traps stationary bots staring at their arrival feet; only renew in-place when `focus.source === source && !changed`, and project wall-blocked contacts to visible corners for stationary holds/sound checks without pinning moving trade-swingers onto the near door frame.
- **Use complete study plans in report fixtures.** Version 3/4 learning reports require the persisted study domain as well as the version.
- **Bots choose destinations and movement from the map.** Do not add authored go-here point lists (staging/rally/hold/entry arrays) or fixed-spot movement triggers (drop rectangles, scripted jumps) for bot behavior. Generate candidates from the nav graph or terrain and score them with lawful information, tendencies and attributes. Fixed coordinates belong only in test fixtures. (Owner, 2026-12-03.)
- **Choose watch angles dynamically.** Map-derived landmarks supply candidates. Score an observation position and watch direction together from reachable cover, actual sightlines, lawful threat evidence, and known teammate coverage. A fixed point-to-angle pairing does not own the choice. Preserve a useful watch until material conditions change. (Owner, 2026-12-13.)
- **Survey usable space across every map during buy time.** Share static geometry across teams, and choose watch directions with each bot's lawful evidence. Check the standing position, sightline, and walk into cover from the actual navigation point and floor. Keep survey work in bounded jobs and give new positions their own shortlist slots. (Owner, 2026-12-13.)
- **Price retake travel once.** A defuser assignment already includes its direct walking time and the stick. The staging decision can charge the extra route through staging and the wait for utility. Test both with the real assignment, not a stub containing only the stick.
- **Check readiness against the current call.** Measure routes to usable positions at the called site, exclude saving players before caching a defuser assignment, and match support to the live plan and task. Check a site switch, a same-tick change of responders and a delayed effect on each map.
- **Keep CT post-plant saves independent of location.** Across round types and player counts, use the perceived fuse and the team's shortest kit-adjusted defuse interaction for the deadline. Score gear, opponent counts and stakes when choosing whether to save. Navigation controls movement and defuser assignment. Verify caller, actor and any split-save decision across maps, including blocked routes and viable rifle saves. (Owner, 2026-12-13.)
- **Test physics strictly and decisions as properties.** Keep tests strict for physics, rendering and game rules. Never pin one bot decision in a fixed scenario ("must call save", "must aim at the neck", one-seed thresholds): test direction (worse odds make saving more likely), invariants (no impossible or illegal choice) and multi-seed distributions. A rewritten test must still fail on a deliberate break of the logic it guards. (Owner, 2026-12-03.)
- **Measure route progress along the walkable path.** A rotation can leave the straight line before it closes in. Use `pathLength`, not straight-line distance, in movement-response metrics.
- **Check that a level exists before reading its floor.** `groundHeight` at the `upper` level returns the base height where no upper floor exists. Gate with `terrain.levelAllowed` first.
- **Let the clock shape a save.** A man-down team with a long clock plays for picks. A save value without a clock term saved 1v2 and 2v3 rounds with 85+ s left and cut plants from 48% to 34%.
- **Calibrate a bot's self-estimate against the engine it predicts.** A choice that scores hit chances must use the trace's own volumes and the measured shot error. An aim model that ignored the neck covering the head and assumed half the real error sent 55–70% of rifle shots to the collar, which reversed Rifling's headshot gradient (ρ +0.36 → −0.21).
- **Contain hidden table labels inside their scroll wrapper.** Position the wrapper and check document width at 320px; an absolutely positioned screen-reader label can leak horizontal overflow despite a scrolling table.
- **Recreate containers after deleting files they mount.** A container keeps the bind mounts it was created with. The 2026-12-03 legacy cleanup deleted mounted files without recreating `api`/`frontend-dev`, so the next Docker restart made empty folders at those paths, both exited 127 and `:8088` returned 502. Run `infrastructure/evolution/dev.ps1` after such a deletion and disable restarts on retired orphans.
- **Keep page-wide helpers out of the engine's import graph.** One `isFpsReferenceSection` import in `hexapedia.ts` loaded Babylon and the simulation on the landing page and every workspace screen (536 preloaded files). Put shared constants in import-free modules, load 3D screens with `lazy()`, and keep `frontendLoading20261203.test.mjs` passing.
- **Check the commanded point and the eligible trigger state.** When a shooter changes aim zone or opponent, compare the height passed to the hand with the new choice. Compare the spread forecast at sighting with the spread when firing becomes legal.
- **A defuse needs the view on the device, and every start flag needs a stop.** A defuse that ignored the view could run with the bot looking away. Clear `bomb.defusing` (and similar start flags) wherever the action ends, or the HUD keeps showing it.
- **Shot visuals follow the display clock.** Hold `lastShot`, `sprayIndex` and `lastSwing` from the previous snapshot until the interpolated clock reaches the new one, and filter tracers by `renderTime`. Otherwise the flash, tracer and trigger run ahead of the drawn body.
- **Check the drawn weapon on both sides of a burst shot.** A pose driven only by the latest shot drops the previous kick at the shot boundary. Keep overlapping visual impulses on the display clock and measure a weapon vertex in both views.
- **A shadow can draw attention without creating a firing target.** Use the map's rendered sun direction and trace both the light and the observer's view to the exposed surface. Keep the cue personal and separate from identified contact memory. [Shadow perception and firing poses](docs/prompt-records.md#2026-12-18--continue-shadow-perception-and-shooting-animation)
- **A handoff draws the item first.** Equip it, wait for `weaponReady`, then drop it. Test helpers that hand items over must step the draw clock.
- **Open files with an explicit UTF-8 encoding in Python edits.** On Windows the default is cp1252; on 2026-12-18 an append to `docs/prompt-records.md` failed on a non-ASCII character after opening for writing and left the file empty. Pass `encoding="utf-8", newline=""`, and check `git diff --stat` after each scripted edit.
- **Stage part of a file by content, not with zero-context hunks.** `git apply --cached --unidiff-zero` places a pure insertion by line number; on 2026-12-18 it put three CT-phase insertions at the wrong lines of the staged `fpsLiveSimulation.ts` because another session's unstaged edits had shifted the file. Build the staged copy from `git show :path` with content edits and `git update-index --cacheinfo`, then confirm `git diff` holds none of your changes.
- **Match the file's line endings in scripted inserts, and never leave a bare `cat > file`.** On 2026-12-19 Python inserts wrote LF lines into CRLF map files, and a `cat >` with no heredoc waited on stdin, hung the command and left an empty file. Read the file's endings before replacing text, and give every `cat >` its heredoc.
- **Land a body only on something it can stand on.** On 2026-12-19 the airborne landing rule lifted a booster onto a 10 cm iron fence, and it jumped again from 2.2 m. Treat a rail thinner than a body radius as a surface only when the body's centre is over it, and ease the body clear at touchdown, since `moveFpsActor` cannot leave an overlapped solid.
- **Accept crouch passages wherever a route is checked for a standing body.** On 2026-12-19, stale-route repair rebuilt the path inside the Forno crouch hole because the next leg was not clear standing, and the bot walked back out. Check `crouchPassage` alongside `movementSegmentClear`, and probe a bot through a low opening in both directions.
- **Index a palette with a non-negative remainder, and build new scenery once before handing it over.** On 2026-12-19 a stone shade chosen with `(i + row + Math.round(a)) % 3` returned `undefined` for walls starting at negative coordinates, because `%` keeps the sign. The viewer called `toLowerCase` on it and the broadcast failed to start. Use `((n % k) + k) % k`, and run the builder once against a NullEngine with a stubbed canvas, checking every colour it passes, before reporting scenery work.
- **Pass eye heights to `sightline` as arguments.** It reads `eyeA`/`eyeB` and ignores a `y` on the points. On 2026-12-19 a probe set `y` on the points, tested every line at 1.6 m and reported a counter as blocking no sight.
- **Place static props in world space; never parent them to a transform root.** `batchStaticLiveGeometry` skips any mesh with a parent, so each parented slat or fruit becomes its own draw call. On 2026-12-19 the first piazza crates were parented to a tilt root; compute the tilted positions and rotations directly instead.
- **Keep navigation nodes clear of new walkway props.** The navigation graph is a 2 m grid, and a node needs about 0.45 m of clearance. On 2026-12-19 the first bakery bread rack sat on a grid row and removed three nodes, so routes past it grew 4.7 m against a real walk of about 1.8 m. Place a prop between rows, confirm the nearby nodes survive, and compare `pathLength` before and after.
- **Do not run `sed -i` on CRLF files in Git Bash.** It rewrites the line endings of the whole file. Edit with python or the Edit tool, preserving endings.
- **Never write a command into a shell call as a note.** On 2026-12-19 a `sed -i.bak` meant as an aside, followed by an `echo "(not run …)"`, ran on the CRLF `fpsLiveSidePriorities.ts` and rewrote its endings; the `.bak` copy restored it. Put notes in prose, and send only commands you mean to run.
- **Update hard-coded fixtures when a grip or hold profile changes.** A moved AWP socket failed `fpsOperativeVisuals` through a copied old value, not a real regression.
- **Break-test shared files in place.** Make the deliberate break as a text edit and revert it. Never restore from a file copy, which can erase another worker's edit.
- **Make the test reach the state the bug lived in.** The call-loop test moved the responders onto the site, which recorded the loss through a second path and hid a break of the fix. Reproduce the reported sequence (here: the call replaced before anyone arrives) and break each guard separately.
- **Carry state through every path that ends it.** The 2026-12-18 strafe carry was recorded as working after a loss of sight, but `perceive()` zeroed `strafeUntil` on that path; its test covered only a kill through `damage()`. Test each way a target can end (kill, occlusion, switch) and assert speed, not only direction.
- **One owner per team order.** A rule-based call and the scored evaluator must not both write `informationOrders` for the same situation. Give the event its own answered state and the evaluator's own id, and feed the event's evidence to the evaluator as a score input.
- **Check route endpoints in travel direction.** Destination attachment must trace from the navigation node to the destination. Terrain clearance is directional at drops and steps. Keep departure and arrival endpoint caches separate.
- **Build the worker from EsportsClash.Web.** Its entry path is relative to the working directory, even when the script is invoked by an absolute path.
- **Test a call fix against every option that can replace it, including the default.** Rotations turned back because `contain` (hold the setup) priced nothing; 21 of 24 cancels were it, not the calls under test.
- **Grow the shortlist with the pool.** Adding five generated holds to `chooseDefensePosition` pushed a cover player's intercept out of the top five. New candidates must not crowd out what would have been considered.
- **A route must leave any spot a player can stand on.** A player nudged off the walkable floor after a ledge drop got an empty, cached route and froze for the round.
- **Join off-grid navigation waypoints on every floor.** The nearest walkable waypoint could strand a bot at the side of the B Market stairs. Use local, same-level grid links with a swept clearance check in each direction, and test departure from both shoulders as well as the centerline. [Chiavica repro and repair](docs/prompt-records.md#2026-12-13--approved-sewer-stair-routing-repair).
- **Judge a hold by what it guards, not only by its safety.** Holds ranked by danger alone were the spots that could not see the site, and T win went to 79%. Score coverage of the objective with the exposure.
- **Never roll a Babylon camera through `rotation.z`.** Babylon copies the whole tilt into `upVector` and keeps it; every later view was rolled. Set `upVector` each frame (`setLiveViewRoll`).
- **Land the body wherever the air let it pass.** The railing-vault rule lets an airborne body over any solid up to 0.92 m; a deep table could still be under it on landing. Collision allowances in the air need a matching support rule.
- **End the jump at death.** A gunfire kill during takeoff left the live jump state set and carried upward launch speed into the ragdoll. Capture the impact pose, clear the actor's movement, and check the chest on the first falling frames. Blast knockback still has its own lift.
- **Cache only what the key determines.** Position danger was keyed by 1 m cell but computed at the caller's exact point when the cell centre was off the floor, so the first caller set the cell for everyone and a seeded test failed only inside the full run. The same mistake in `cachedCoverGap` (2026-12-10, 0.5 m cells measured at the first caller's point) made every match depend on the matches run before it in the process, which skewed in-process tests, probes and scorecards. Measure at the point the key names, and test order independence in fresh child processes.
- **Key position-danger origins with their coordinates and floor.** Rounding an origin to 0.1 m aliased points on opposite sides of a nearest-node boundary. The distance field, point danger and hold survey must agree on origin identity.
- **One owner per player's weapon.** Post-round combat chose the knife and the roaming code chose the gun in the same tick; the draw restarted every second and the gun was never out. When two steps can equip, only one may decide.
- **Attribute utility by release and detonation separately.** A grenade already in flight when the device is planted can affect a retake, but its release belongs to the pre-plant phase. Count a release only after the simulation clock reaches the grenade's release timestamp.
- **Require evidence for smoke credit.** Missing landing error cannot count as a hit. Credit opening smoke impact only when the cloud cuts a real sightline and a protected advance or delayed push follows.
- **Smoke-test scorecard changes through the CLI.** Carry exact counts through the same sample summary used for pooled and per-seed results, and check the emitted JSON against a completed round. New counts wired only into the formatter caused a reference error at the end of the run.
- **Age the contact in stale-intel fixtures.** A post-plant test called its contact stale while setting its timestamp to the current tick. Compare the same scenario with no contact, a genuinely expired contact, and an audible defuse.
- **Check the entire collision step at an opening.** A continuous arc cleared the Mid lintel and Garden rafter while the live projectile clipped both in its first tick. Keep staging and release on the same swept clearance rule, and compare sampled throw error with actual launch velocity. [Phase 1](docs/prompt-records.md#2026-12-19--utility-phase-1-flight-and-discovery).
- **Check utility arcs from the actual release.** The retake fixture used the actor centre and an automatic flash pop point to reconstruct a launch. Give an arc test its intended pop point, run the equip and release path, and measure the projectile the engine creates.
- **Let every bot discover creative utility.** Compare the views and routes a grenade changes for both teams. Window smokes are an example. Derive solutions from geometry, player knowledge and timing, and reward usable advantages over cosmetic variety. [Revised five-phase utility plan](docs/prompt-records.md#2026-12-19--creative-utility-for-both-sides). (Owner, 2026-12-19.)
- **Let bots discover bank throws.** Generate candidates from current collision faces and score them alongside direct throws. Require an observed contact on the intended face for bank learning, and keep its correction separate from the direct throw. Keep forecasts bounded to planning, preserve release error, and exercise both maps with the actual fuses and floors. (Owner, 2026-12-13.)
- **Place the listener away from the source in audio routing tests.** At the source, positional sound is already full volume and centred, so a test of a "heard at full volume" override passed with the override deleted.
- **Delete old output before re-rendering.** A failed preview render left the previous WAV, and its unchanged levels were read as the new result. Remove the output first, so that a failed run leaves nothing to measure.
- **Match an approved visual reference at its defining shapes.** Fontessa's first implementation kept rectangular stair flights, block cover and sparse planting after a sketch with sweeping stairs, masonry arches and layered gardens was approved. Model those silhouettes and materials, then compare rendered views with the reference before calling the visual work complete.
- **Trace openings from the approved plan.** The first Fontessa art pass kept extra bridges and doors from the old map. Close retired openings in terrain, physics, scenery and radar, and trace each connector from its actual landing.
- **Check that a playable bend looks open from the approach.** Fontessa's market-side lane led into B, but the balcony face made the turn look closed. Review the opening at standing eye height and align the doorway, paving and trim with the real path.
- **Check the approach from both sides of a narrow opening.** A courtyard planter pinched the A exit short of its jambs. Measure from inside the courtyard to beyond the exit after installing the furniture.
- **Trace the old lane before moving a building to close it.** Casa Dolce Vigna was first rotated near the fountain. Trace the exact open lane from the spawn side before moving the footprint, then verify the closed route, the remaining detour and a view from that same side.
- **Measure the turn from the bridge deck.** Both aisles around the Customs booth were walkable on their own, while the bridge landing could reach the bakery only by a long detour. Trace the route from the bridge approach around each side of new cover.
- **Connect a new doorway to the floor outside it.** Check both floor heights, build the connecting treads and cut any gallery rail at the same opening.
- **Share rendered and collision doorway apertures.** Derive movement and trace cuts from the visible opening dimensions, then test passage through it and solid geometry beside it from both sides.
- **Align the feature the reference points to.** Trace the named arch, pier, or door to its rendered mesh and compare it with the adjacent facade datum; a centered door does not prove its arch is aligned.
- **Share the junction of authored navigation links.** The rear Heaven and Town Hall paths were individually clear, but their endpoints differed by 5 cm. Use the same coordinate at the junction and test the whole route in both directions.
- **Clear wall-mounted scenery from new openings.** Fontessa's backsite door had full collision clearance while a noticeboard and plinth crossed its rendered opening. Check the doorway at standing eye height from both sides.
- **Pin the Fontessa layout for official matches.** Superseded (Owner, 2026-12-07): legacy Fontessa v12 replay fallback has been removed; all matches and replays use the single unified 84×104 m Fontessa runtime.
- **Verify a held crosshair in duel fixtures.** Align the fixture with the engine-selected hit point before stepping the duel and assert zero manual adjustments before the holder's first shot; an acquisition win alone does not test passive crosshair readiness.
- **Bound synchronous test runs externally.** Node test timeouts cannot interrupt a busy synchronous match. Record the elapsed limit and avoid launching duplicate full-match baselines while one is still running. On Windows, verify the test workers exit when stopping an npm launcher.
- **Confirm each break is reverted before the next.** On 2026-12-10 a break that deleted a line left its newline, the restore pattern no longer matched, and two later breaks ran on top of it. Record the file hash before breaking and compare it after every revert.
- **Establish a passing test before mutating it.** A deliberate break counts only when the unmodified test passes and the changed test fails for the intended guard, rather than an import or fixture error.
- **Keep utility-plan bookkeeping in a typed helper.** A filter can narrow `utilityPreparation` to undefined across a later `throwUtility()` call; record the new preparation through one helper instead of relying on the caller's stale narrowing.
- **Price scavenging hazards continuously.** Use lawful fire observations, route arrival time, remaining burn and health in a finite cost; do not turn a fire penalty into a behavioral ban with negative infinity.
- **Move render fixtures between floors completely.** Reset both `jumpY` and `groundY` when relocating an actor; a stale spawn floor can incorrectly keep its crouched body in an airborne pose.
- **Keep pending execute flashes eligible through a short cooldown.** Bound the wait using thrower readiness and the execute clock. Use forecast exposure for dodge warnings and allow a called, covered entry to wait for the swing.
- **Rebuild the checked-in worker after any engine source change.** A stale worker bundle routed around a doorway the browser simulation could use, and on 2026-12-10 the bundle was found 54 lines behind the engine. Run `node scripts/build-worker-engine.mjs` and `node --check` from `EsportsClash.Web`.
- **Anchor comms by side and tint by team.** Red can be CT after halftime and still needs the left feed and its dock clearance.
- **Provision external Compose volumes during setup.** Keep the durable names and create missing volumes idempotently so first deployment and existing data both work.
- **A selector that draws holds its draw until the evidence changes.** Sample through a decision episode (`fpsDecisionEpisode.ts`): open it with one draw, keep its Gumbel values until the actor's `evidenceRevision` changes or the window ends. A softmax re-drawn on every think flipped the tactical label about 30 times per actor-minute with no new information, in proportion to think rate.
- **Keep an answer to a team call through the same threat.** A recent contact can stay fresh across several thinks. Measure the response draws and the actual movement goal across that interval, and verify that material new danger can still reopen the choice.
- **Do not switch goals per think on a binary teammate state.** Feed a continuous activity value (`teammateActivity`) and retain a movement in progress, decaying with physical stall; never retain a wait such as a rally. A `leadMoving` boolean flipped the carrier between advancing and trailing the pack whenever the lead paused, the largest single source of T quiet reversals.
- **Clear a focus the current aim does not drive.** `preAim()` returned early for a utility preparation without touching a `route` focus, so a player cancelled out of a flash stood "waiting" with a route focus a second stale. Every early return must clear or replace a focus it makes meaningless.
- **Check the queue before starting any extra process.** On 2026-12-10 a cost diagnostic started while a paired timing run was in progress, and that timing sample had to be discarded. Read the run log, and start CPU work only between timing runs.
- **End a held choice through `endTacticalChoice()`.** A team call cleared every ally's `tacticalChoice`, the IGL's own included inside its `decide()`, and the carrier's committed advance vanished with no reason recorded. Every end of a commitment records why (arrival, enemy, evidence, order, stall, range, overdue); test that no commitment ends without a reason.
- **Build an evidence signature from what the player lawfully knows.** The 2026-12-10 evidence revision read the engine's device status, so a defender's held choice reopened when the bomb dropped out of sight. Each signature term must be something the player saw, heard, was told, or that is public (the plant announcement); test that an unseen event leaves the revision unchanged.
- **Search for writers in every code style.** Increment 2's inventory of `p.decision` writers searched `.decision='` and missed two `decision = "pressure"` writes in the double-quoted defuse code, which its runs never reached. Use a pattern such as `\.decision\s*=(?!=)`, and guard single-owner fields with a source-scan test as well as a run.
- **Read every writer before explaining a mechanism to the owner.** On 2026-12-11 the Q2 explanation said losing a round added no setback beyond the score, while the same round-end block added 0.12 to every loser. Later the same day, a note said setback "may sit at its cap" and missed the per-tick decay in `tickFpsMentalState`, which returns a new state object (`setback: …`), not a field assignment. Grep assignments (`\.field\s*=(?!=)`) and object-literal keys (`\bfield\s*:`) across every module before describing what changes a field.
- **Wait on a run by its PID.** On 2026-12-10 a wait loop of `until ! pgrep -f <pattern>` matched its own shell's command line and never ended; the finished-run check sat idle for 25 minutes. Use `while kill -0 <pid>` or the background job's own completion. Take the PID from the launcher (`$!`, or the `timeout` wrapper), not by process name: Node renames its main thread `MainThread`, so on 2026-12-11 `pgrep -x node` found nothing and a wait ended at once.
- **Name the compose project of the running stack.** `compose.evolution.yaml` declares `name: hexafrags`, but the running stack is project `teamfight-evolution`. On 2026-12-11 a worker swap without `-p` started duplicate `hexafrags-*` workers next to the live ones. Read the project from a running container (`docker inspect … com.docker.compose.project`) and pass `-p` to every compose command.
- **Check whose stage a task belongs to before proposing it.** On 2026-12-11 the Stage A agent offered a balance run as its next step; suites, scorecards and balance belong to the reviewers (CHECK §24 B, D, F). Stage A continues the open-items list.
- **Forget where, not whether.** Enemy memory faded in seconds and an empty spot erased the contact, so bots walked out into the player they had just fought (2026-12-11). Let presence fade slowly and spread the believed area instead; seeing the spot empty moves the belief behind the nearest cover within reach (audit §72).
- **Keep a generated spot with its own watch point.** Holds were paired with entries by list index, so 7 of 10 faced something solid, and the correct copies were skipped as duplicates (2026-12-12). Carry the point and its watch together, and test the sightline (audit §73).
- **Search the tests before deleting an export.** The garden redesign removed `FONTESSA_GARDEN_BOULDER`, which a test file still imported, so all 16 of its tests failed to load (2026-12-12). `tsc -b` does not check `.mjs` tests: run `git grep` on each removed name over `src/*.test.mjs`.
- **End the lawn inside the wall.** Ground finishes carry a depth bias and show through a wall face they touch. Cut the hole to the middle of the wall, and cut curved stairs in slices that follow the curve.
- **Restore stubs on the shared map runtime.** Every simulation shares one map runtime. A test that replaced `findPath` and `sightline` on it left a later spray test at 0% hits (2026-12-17). Save the originals and put them back in a `finally`.
- **Read editable rules at the point of use.** Balance revisions change the engine's rule objects in place (`fpsBalance.ts`, `fpsLiveRules.ts`). A literal or module-level copy of a damage, clock, price or speed keeps the built-in value under an edited revision. Read the rule object where the value is used, and key any cache of rule-derived values with `activeFpsBalanceHash()`.
- **Before the next build.** Re-read these rules and the applicable subsystem record.

## ActorBrain migration (owner, 2026-12-17)

Read [the ActorBrain proposal](docs/fps-actorbrain-proposal-20261217.md) before changing who decides a player's goal, path, watch, peek or task acceptance, a player's beliefs, or how team tasks reach players. The owner approved the proposal and every recommendation in its §9:

- **Direction.** ActorBrain is the route for `RM-P0-1`, `RM-P0-2`, `RM-P0-3`, `RM-P1-3` and `RM-P2-1`, in the proposal's phase order (0 baseline, 1 individuality, 2 personal beliefs, 3 one movement writer, 4 offers, 5 planner, 6 plan health, 7 experience). Do not run those roadmap items separately, and do not add new `decide()` behaviour work that bypasses the phases while Phases 3–5 are open.
- **Radar.** Enemies a teammate spots and space a teammate clears are shared within the team at once, as CS2's radar does. Personal beliefs differ through hearing, memory, attention and interpretation.
- **Temperament.** Composure and resilience come from personality (temperament); concentration and stamina from attributes; adaptability from reassessment.
- **Task acceptance.** A player may accept, defer or decline a caller's task on its own belief and preferences, not only on feasibility. The caller's leadership and the player's coordination raise acceptance. The Cooperative Planning Contract changes from dispatch to adoption when Phase 4 lands.
- **Learning.** Per-player experience stays within a match for now; local learning books may keep it later; official matches stay frozen.
- **Checks per phase (owner, 2026-12-17, later).** Implement without baselines: `tsc -b`, the worker rebuild with `node --check`, and the phase's focused tests only. No probes, scorecards, ablations or baseline comparisons unless the owner asks; they belong to the reviewers. Report what was not checked.
- **Movement-intent writers are ratcheted.** `scripts/validate-design.js` fails when a method not in `scripts/actor-authority-baseline.json` writes an actor's `goal`, `path`, `watchPoint`, `peek` or `tacticalChoice`. Shrink the list as phases land; never grow it without the owner.

## Start here: FPS AI Stage A open items (2026-12-11)

Read [the open-items record](docs/fps-ai-open-items-20261211.md) at the start of the next session on `prompts/CHECK.md`, before choosing work.

- **State.** Waves 0A–5 (P1–P24) and ten remainders are implemented. The owner committed it as `563ff463`; later increments are staged on local `main` (§58–§71: Wave 2's code items, P18 territory ends, P2 team evidence revision, P10 RC6, P14 forecast confidence and smoke-claim delay, P13 and P24 probe flags), and the owner commits. Stage A's code list is done except P21 predictive wakes, which waits for the reviewers' P20 think-scale measurement.
- **Checks.** Stage A used minimal checks per increment. [The Stage B review](docs/fps-ai-audit-wave0a-progress-20261210.md#76-stage-b-core-review-2026-12-12) records partial regression, balance, timing and determinism evidence on the staged snapshot.
- **Last measured balance.** It was out of the owner's bands: T win 75%, and post-plant T win 85–93%.
- **Owner decisions of 2026-12-11** ([audit §52](docs/fps-ai-audit-wave0a-progress-20261210.md#52-owner-decisions-of-2026-12-11-q1q7-and-their-implementation-q1q4)):
  - Q1: the decision temperature scales with decision-making, and is 0.42 at average skill (`fpsDecisionTemperature`).
  - Q2: `setback` is relieved by decision quality only. The round outcome neither relieves nor adds to it.
  - Q3: local learning playbooks keep an optional per-play `process` record and read it in play choice. Frozen and official books never do.
  - Q4: playbook version 2 retires `fakeOpenBelow`, `fakeSmokeAbove` and `fakeWindow`. Version-1 books migrate on load, and the PHP validator accepts both versions. Rebuild the match-worker image before version-2 books reach it.
  - Q5: penetrable cover is deferred to the gunplay stage.
  - Q6: T-spawn circling is treated as fixed.
  - Q7: duty churn was measured and is low, and core jobs refill within about 1 s, so no lost-duty term was added (§52.5).
  - P8.3 learned map knowledge (common spots from self-play and experience) is retired: bots draw among scored generated spots instead (owner, 2026-12-11).
- **Next work, in order.** The Stage A agent continues the record's list in CHECK order. Balance and scorecard runs belong to the reviewers (CHECK §24 B, D and F). P9 packages (audit §53), the P8.2 code items (§54), P3 steps 2–4 (§55, §56) and the W3-5 fixture move (§57; maps keep labels only, authored points live in `testSupport/fpsAuthoredTactics.mjs`) are implemented and await measurement. The record lists the rest.
- **Keep the record current.** Update it, and the [proposal index](docs/fps-ai-proposal-index.md), whenever an item closes or a new one opens.

## Decision episodes, evidence revision and selector commitment (2026-12-10)

Read [the audit and its implementation section](docs/fps-ai-audit-wave0a-progress-20261210.md#17-implementation-of-the-first-plan-2026-12-10) before changing `decide()`'s tactical-action choice, `selectTacticalApproach` / `chooseLiveApproach`'s `episodeSeed`, `refreshEvidenceRevision`, `teammateActivity`, `evaluateCarrierAdvanceDecision` / `evaluateFollowVsSpread` activity and retention inputs, or the CT `retainedKey` in `chooseDefensePosition`.

- **Owner workflow for CHECK.md Stage A (2026-12-10).** Implement the proposals increment by increment in CHECK's order, without waiting for per-plan approval, and report after each one. Each increment gets a minimal check only (owner, 2026-12-10, later): `tsc -b`, the worker build with `node --check`, and one run of the increment's new test. No regression suites, probes or break tests per increment; those belong to the reviewers. Full suites, scorecards, timing and balance qualification are left to the reviewing agents (CHECK §24 stages B, D and F). State in every report what was not checked. Stop only for decisions that are the owner's.
- **Owner decisions (2026-12-10, later).** The kill feed and alive counts are public: keep the team-level reads of `confirmedDeaths`. A shooter's belief that their target died must come from a perceived cue with their own recognition time, never a global delay (P36–P37, gunplay stage). A separate decision RNG stream is approved for Wave 0B increment 4. P7 stays in Wave 5. See [the record's §18.5](docs/fps-ai-audit-wave0a-progress-20261210.md#185-owner-decisions-2026-12-10).
- **Owner decisions for Wave 2 (2026-12-10, latest).** Follow CHECK.md's rules throughout. CT site guards are not forced: the per-site reservation, the "other site keeps a guard" rule and `soleSiteGuard` become scored values (CHECK P3). The cap on opening pushers becomes a scored value. Authored per-map go-here point lists are removed from bot behavior; fixed points remain only as test fixtures, and unused ones are deleted. A T win rate outside 42–56% counts as a balance regression. Gap checks: [Wave 1](docs/fps-ai-wave1-gapcheck-20261210.md), [Wave 2](docs/fps-ai-wave2-gapcheck-20261210.md).
- **Owner decisions for Wave 3 (2026-12-10, latest).** Authored holds, entries and flash points used as utility targets and job lanes are generated from the map too. A retake is one team decision everyone follows; a split is a rare, low-prior scored option from the caller's tendencies. The job allocator's CT home-borrow rule becomes scored. A teammate's goal is known only through comms or the blackboard with their delay; positions stay known. Retake changes must keep post-plant T win at 50–60% and CT post-plant saves at 5–10% (measured bands, not rules; the scorecard's benchmarks are unchanged). [Wave 3 gap check](docs/fps-ai-wave3-gapcheck-20261210.md).
- **Owner decision: learned map knowledge (2026-12-10, latest).** Get the best of authored and generated play by learning, not typing: candidates are generated from the map, scored on lawful information, then weighted by learned map knowledge (common spots from a committed per-map self-play seed plus team and player experience). Conditioning (P8.3, Wave 4) reads it both ways: the opponent's habits, and what the opponent can expect of us from what we showed. Area names for callouts stay; they label places and send no bot anywhere. **Superseded (owner, 2026-12-11):** the learned map-knowledge layer is retired. Do not build a self-play seed or an experience store of common spots. Bots score generated candidates on lawful information and draw among them with the skill-scaled episode noise. In-match habit reading (audit §40, §46) is unchanged. Risk to watch in balance runs: there is no shared round-1 sense of standard positions.
- **Owner decision (2026-12-10).** Implement CHECK.md's first plan; keep today's RNG streams (the episode draw replaces the softmax draw one for one); accept the 140 failing test names as the baseline and compare by name.
- **What changed.** Stochastic choices are held for an episode (3–6 s, by deliberation) and reopen on new evidence. Carrier and follow choices read continuous teammate activity. The carrier's 3.5 s committed advance owns the advance commitment, and selector retention applies only to trailing a moving pack. Removing the committed advance cut plants from 72% to 53% (ablation in the record). CT holds keep their play while the evidence revision is unchanged.


Read [the record](docs/fps-dead-igl-and-retake-staging-20261207.md) before changing `activeCaller()`, dead-IGL calling, `updateRetake()`, `LiveTeamPlan` call metadata (`fpsLiveActorTypes.ts`, `fpsLiveTactics.ts`, `fpsLiveSimulation.ts`), or the focus-card reason / comms-feed `SPEC` badges (`FpsLiveBroadcast.tsx`, `fps-live-broadcast.css`).

- **Dead IGLs and dead teammates keep calling on team comms.** Owner decided (2026-12-07) that eliminating the IGL must not drop them from calling or wipe the active order: deliver lawful teammate reports to spectating dead teammates/IGL, keep `activeCaller()` pinned to the designated IGL while dead (never placing them in physical `responders`), and tag dead comms with `spectating: true`.
- **Stage CT retakes through `updateRetake()` using perceived clock slack.** Keep `retakePhase` (`regroup → utility → breach`) driven by lawful `perceivedBombRemaining`, living CT count, staging arrival, and utility availability—never hardcoded delays that let the bomb expire.

## Broadcast smoothness, Web Worker offload & Play-UI removal (2026-12-07)

Read [the record](docs/fps-performance-smoothness-20261207.md) before changing the broadcast Web Worker (`fpsLiveBroadcastWorker.ts`, `FpsLiveBroadcast.tsx`), nav/terrain/danger hot-path caches (`fpsLiveMap.ts`, `fpsLiveTerrain.ts`, `fpsLivePlanning.ts`, `fpsStaticGeometry.ts`, `fpsLivePositionDanger.ts`), Fontessa foliage/bakery geometry budgets (`fpsFontessaCraft.ts`, `fpsFontessaBakery.ts`, `fpsLiveScenery.ts`), or adaptive render quality (`fpsLiveRenderQuality.ts`, `fpsVolumeDepth.ts`, `fpsLiveViewer.ts`).

- **Pre-warm static map discovery during freeze time and keep adaptive quality floors below the base setting.** Computing `discoverSiteCorridors()` lazily on the first live tick caused a `1.33 s` stall, and `MIN_SHADOW_RESOLUTION = 1024` made shadow downscaling a no-op against `baseShadowResolution = 1024`. Pre-warm static site surveys incrementally during freeze time (`prepareSiteCorridors`), keep `MIN_SHADOW_RESOLUTION = 512`, and run live exhibitions in `fpsLiveBroadcastWorker.ts` so AI ticks never block 3D frames.
- **Keep the Play UI removed.** Owner decided (2026-12-07) to remove playable human control from the broadcast UI (`FpsHumanControl.tsx`, `fpsHumanInput.ts`, `fps-human-control.css`, viewer `setLocalView`); keep live matches pure spectator experience.

## Wall-occluded X-Ray, non-blocking broadcast HUD, pooled HE/Flash VFX & 3D audio proximity (2026-12-07)

Read [the record](docs/fps-xray-audio-and-burst-vfx-20261207.md) before changing X-Ray stencil/LOS gating (`fpsLiveViewer.ts`), non-blocking broadcast markers/all-player overhead mood pills, comms dock clearance, top observer camera dropdown or toolbar minimize/maximize (`FpsLiveBroadcast.tsx`, `fps-live-broadcast.css`), pooled HE/Flash 3D burst shaders (`fpsFireRendering.ts`, `fpsLiveActorTypes.ts`, `fpsLiveSimulation.ts`), or 3D acoustic proximity / wall-occlusion / footsteps / HE & flash audio (`fpsBroadcastAudio.ts`).

- **Show mood badges above every alive player's overhead nameplate, not in the bottom HUD.** Owner decided (2026-12-07) to display all alive players' moods stacked cleanly above their overhead nameplates (`WorldPlayerMarker` / `.broadcast-world-marker__stack`) and remove mood badges/glyphs from `BroadcastCenterFocusCard` and `BroadcastPlayerCard`; keep observer camera modes (`Auto`, `1P`, `3P`, `Film`, `Free`) in the top-right `Cam:` dropdown (+ `Options` panel), keep `.broadcast-stage-controls` collapsible via its minimize/maximize toggle, and lift `.broadcast-callout-feed--ct` / `.broadcast-right-bottom-stack` above `.broadcast-bottom-dock` when `.has-player-dock` is active.
- **Keep the overhead number readable at distance.** The number uses a high-contrast team-tinted badge with an 18 px digit on desktop and 17 px on narrow screens before camera scaling. Mood and equipment use pictograms, and the C4 silhouette follows carried-device state exactly once. (Owner, 2026-12-13.)
- **Gate X-Ray with camera LOS and operative stencil masking.** `Constants.GREATER` depth alone passes where a visible operative's vest, arms, or weapon overlap their body; mark visible operative materials with `stencil = 1`, require `stencil.func = NOTEQUAL` (`funcRef = 1`) on X-Ray materials, and disable X-Ray clones when `isLiveXrayOccludedByWalls` sees all 3 body points unobstructed.
- **Render HE and Flash bursts from pre-allocated shader pools with zero scene lights.** Adding Babylon `PointLight`s pushes Spillway materials past GPU light limits and hides weapons, and creating sphere/torus meshes mid-match causes frame hitches; keep all burst effects inside pre-allocated `LiveGrenadeBurstEffects` slots.

## FPS polish, X-Ray, held-object intel and truthful comms (2026-12-07)

Read [the record](docs/fps-polish-xray-barrel-and-comms-20261207.md) before changing cover route offsets, reaction/anticipation timing, held-object sight metadata, utility/comms cancellation, X-Ray or overhead broadcast markers. Keep held-object sight separate from anatomical vision and bullet traces; keep X-Ray clones at rig attachment with shared geometry/skeleton; keep projected marker positions outside React's frame loop. Preserve the owner's prior Fontessa and adaptive render-quality changes.

## Unified Fontessa, tactical box cover, organic timing, uncertain CT bomb clock, 5-factor utility grading & Macro/Micro tactics (2026-12-07)

Read [the record](docs/fps-fontessa-and-tactical-ai-20261207.md) before changing the unified Fontessa layout (`fpsFontessaAHeaven.ts`, `fpsFontessaExpansion.ts`, `fpsFontessaMidScenery.ts`, `fpsLiveMap.ts`, `fpsLiveMapRegistry.ts`), organic bot cadence / moving crosshair placement / post-kill unlock / uncertain CT bomb clock / concealed saving / Flooding & Scaling (`fpsLiveSimulation.ts`, `fpsLivePositionDanger.ts`, `fpsLiveBrain.ts`, `fpsLiveTiming.ts`), 5-factor Flash/HE/Incendiary grading (`fpsUtilityPurpose.ts`, `fpsUtilityBrain.ts`, `FpsLiveBroadcast.tsx`), or execute creativity scoring (`fpsSetPieceScoring.ts`).

- **Match smoke staging visibility range to `inImmediateFight`.** `liveSmokeStagingSpot()` must check watcher sightlines out to `68 m` (matching `inImmediateFight()`'s `65 m` visibility range) and ramp travel cost past `35 m` on early smokes so bots never stage a lineup in direct sniper sight or out of round-start reach.
- **Enforce grounded crouch dwell and long-hold cooldown.** `LIVE_CROUCH_BASE_COOLDOWN` (`0.78 s`) and a `0.12 s` minimum grounded crouch dwell in `stepLiveCrouchState()` prevent rapid re-crouches after long save/hold crouches (where fatigue decays to zero) and 1-tick ground crouch bobs when `decide()` assigns a new move immediately after a hold crouch starts.
- **Filter defense perches by `livePositionDanger` and yield non-kit defuses to nearby kit teammates.** `selectPerchForHold()` must verify perch exposure against `watchPoint` (and stay `>= 5 m` off the open plant centre pre-plant), and `ctDefuseFeasibleClock()` must drop optimistic guess margin when a nearby kit teammate can finish faster.

## 5-factor smoke grading, throwable staging, anti-self-block & entry smoke-sync (2026-12-06)

Read [the record](docs/fps-smoke-grading-and-a-attack-20261206.md) before changing `gradeFpsSmokeOutcome` / `judgeFpsUtilityOutcome` (`fpsUtilityPurpose.ts`), `canStageSmokeThrow` / `liveSmokeStagingSpot` / `liveSmokeRequest` (`fpsSmokePlanner.ts`), `evaluateEntryWaitTradeoff` (`fpsLiveSidePriorities.ts`), live smoke grading (`fpsLiveSimulation.ts`, `fpsEarlySpaceScoring.ts`, `fpsSetPieceScoring.ts`), or the smoke grade HUD & debrief panels (`FpsLiveBroadcast.tsx`, `FixtureReport.tsx`).

- **Verify arc clearance and exclude own entries when planning attacking smokes.** Staging spots must pass `canStageSmokeThrow()` (including finite `pathLength(home, node)` and jump/walk-jump range with adjustment margin inside `42 m`) so bots never stage under roofs/tunnels or unreachable islands, and attacking smoke watchers must exclude own `site.entries` / T-side retake mouths while incorporating `liveSiteHolds()` so T smokes land deep on CT sightlines instead of self-smoking bridges or approaches.
- **Hold thrower facing past `grenade.releaseAt`.** Clearing `utilityPreparation` before `grenade.releaseAt` (`+0.12..0.20 s`) lets `preAim()` spin bots away before the grenade leaves the hand; gate live release on yaw alignment (`≤ 0.14 rad`) and keep `p.throwLock` active through `releaseAt + 0.14 s` (cancelled on live duel target).
- **Keep `fpsUtilityPurpose.ts` runtime-import-free.** `FixtureReport.tsx` imports `fpsSmokeGradeFromScore` directly; adding runtime imports from the engine/simulation there would pull Babylon into the landing/report bundle and fail `frontendLoading20261203.test.mjs`.

## CT/T model detail, locomotion gait, weapon chest clearance & crouch-spam restrictions (2026-12-06)

Read [the record](docs/fps-operative-gait-models-and-crouch-20261206.md) before changing `operativeGaitParams` / `stepOperativeFeet` / `settleSwing` (`fpsOperativeGait.ts`), `plantRiggedLegs` (`fpsOperativeRig.ts`), `SHOULDER_POCKET` / `TORSO_GAP` / `UNSTOCKED_TORSO_GAP` / `WEAPON_GRIP_PROFILES` (`fpsLiveViewer.ts`), the CT/T GLB model builder (`scripts/build-fps-operative-models.mjs`, `public/models/fps-operatives/*`), or ground crouch cooldown/fatigue and hold settling (`fpsLiveMovement.ts`, `fpsLivePositionDanger.ts`, `fpsLiveSimulation.ts`).

- Strafe/diagonal stance widths stay bounded and mid-swing foot positions are clamped smoothly in the air (`airWeight` fades to 0 at lift-off and touchdown) so strafe reversals, crouch-strafes, crouch-walks, backpedaling, and stairs never splay legs into splits or squat the pelvis.
- Third-person weapons and equipment sit cleanly forward of the chest (`glock`/`deagle` `+95 mm`, `tec9`/`cz75` `+85 mm`, unstocked SMGs/shotguns via `UNSTOCKED_TORSO_GAP = 62 mm`, shouldered rifles `+14..16 mm`, `knife` `+80 mm`, `bomb` `+90 mm`) while keeping all palms `< 15 mm` from grips.
- Both CT (`14,058` verts) and T (`12,249` verts) GLBs keep 22 bones, 4 draw calls, 2 shadow casters, and `LIVE_HITBOX` bounds while adding rear/3P kit (CT hydration tube, chem-lights, callsign patch, comms cable, carabiner/flex-cuffs, IR strobe, bungees, boom mic; T rear canvas day-pack with cinch straps/buckles, bedroll, jacket yoke/epaulets, field watch, ribbed beanie) and boot/trouser detail.
- Ground crouch cooldown (`LIVE_CROUCH_BASE_COOLDOWN = 0.65 s`, `LIVE_CROUCH_FATIGUE_COOLDOWN_SCALE = 1.15 s`, decay `0.26 /s`), settled hold-crouch entry (`speed <= LIVE_CROUCH_SPEED`, `holdingSince >= 0.25 s`), and fixing the pre-move crouch-speed clear threshold (`> LIVE_CROUCH_SPEED + 0.35`) cut 4-seed bot rapid re-crouches (`< 1.2 s`) from `4 -> 0`.
- Verified: **93/93** tests across 12 affected suites (including `fpsOperativeGaitHoldAndCrouch20261206` 4/4, break-tested in-place), `tsc -b`, worker bundle (`node --check`), and root `npm run build`. For current browser checks, use the existing `http://localhost:8088` service as specified above.

## Fontessa Exhibition sewer, Forno murder hole, Bakery culvert, Oven Lane canal & multi-corridor routing (2026-12-06; 2026-12-07 follow-up)

Read [the record](docs/fps-fontessa-sewer-and-routes-20261206.md) before changing the underground Chiavica Storm Sewer (`fpsFontessaSewer.ts`, `fpsFontessaSewerScenery.ts`), `LiveDestructibleSpec` / Forno murder-hole shutter (`fpsLiveMapTypes.ts`, `fpsLiveSimulation.ts`, `fpsLiveViewer.ts`, `fpsBroadcastAudio.ts`), the covered Bakery culvert and open Oven Lane canal (`fpsFontessaExpansion.ts`, `fpsFontessaBakery.ts`, `fpsLiveTerrain.ts`, `fpsLiveViewer.ts`), geometry-scored holds (`fpsLivePositionDanger.ts`, `fpsSpatialAwareness.ts`, `fpsLiveSimulation.ts`), the Venetian Mid Bridge (`fpsFontessaMidBridge.ts`, `fpsFontessaBridgeScenery.ts`), A-site civic cover (`fpsFontessaMidScenery.ts`), the East Carriage House (`RIMESSA`, `fpsFontessaExpansionScenery.ts`), or nav-graph corridor discovery (`discoverSiteCorridors()` in `fpsLivePlanning.ts` / sector-saturation scoring in `fpsLiveBrain.ts`).

- Ground-level Mid–B service passage is sealed into blind arches and replaced by the below-grade dog-leg **Chiavica Storm Sewer** (`y = -2.20 m`, `layer: 'canal'`, Mid & B Market manholes) while keeping Public Services above intact at `y = 0`; legacy replay `fontessa` is untouched.
- **2026-12-11: the Chiavica is 3 m wide and brick-vaulted, the B Market House is solid** ([record](docs/fps-fontessa-sewer-and-routes-20261206.md#wider-vaulted-chiavica-valve-room-cubby-and-the-closed-market-house-passage-2026-12-11)). The vault collision is `sewer-vault-fill-*`, cut from the drawn curve; keep them in step when changing `FONTESSA_SEWER_VAULT`, the chambers or the shafts. Sewer solids get no village wall coping (`liveVillageAsset`). The valve-room cubby's pump is the `sewer-cubby-pump` solid. `withFontessaMarketHousePassage` / `FONTESSA_MARKET_HOUSE_DOOR` are deleted.
- `FORNO / PIAZZA` is now a waist-high sill + destructible wooden shutter (`hp: 20`, prebuilt meshes toggled via `isVisible`) that blocks vision until shot/knifed/HE'd, plays `destructibleBreak`, lawfully reveals the breaker via sound intel (`soundRadius: 28 m`), and resets intact every round.
- Bakery floor covers the culvert; the water is rendered below the floor between the west/east portal arches. Indoor bridges, grates, quay rails, and waterwheel are removed. Open water resumes east of the Bakery across Oven Lane; the bridge is walkable and the decorative paving is cut around the channel. The Exhibition geometry/runtime remains separate from legacy replay `fontessa`.
- Hold placement and crouching are scored from geometry, lawful information, and tendencies; local corner candidates and close cover retreats replace fixed hold coordinates or situational behavior gates.
- `discoverSiteCorridors()` derives distinct approach/retake corridors from each map's nav graph & chokes (zero hardcoded bot coordinate lists); `chooseLiveApproach()` penalizes saturated sectors and rewards uncontested pinch corridors.
- Verified: `122/122` tests across 11 focused suites (`fpsFontessaSewerAndRoutes20261206` 5/5 all break-tested, `fpsFontessaExpansion20261206` 12/12, `fpsFontessaVisual20261120` 9/9, `fpsLiveGraphics` 8/8, `fpsLiveRouting` 11/11, `fpsUtilityUnderstanding20261206` 7/7, `fpsBotDecisions20261205` 12/12, `fpsLiveCorrections20261117` 10/10, `fpsUtilityBrain` 23/23, `fpsBridgeBombAndBuy` 20/20, `frontendLoading20261203` 5/5), BabylonJS `NullEngine` Exhibition audit (`19,083` meshes, `0` aperture/paving obstructions), seeded match probe (sewer traversals + live shutter breaks), `tsc -b`, worker bundle, `validate-design.js`, and `npm run build`.
- Follow-up verified: seeded holds improved crouch use `0.0% → 14.9%`, open holds `43.7% → 23.5%`, `coverStep` `0.0% → 6.3%` (baseline and final tick counts differ); 8 affected suites pass **74/74**, the Exhibition NullEngine route/paving checks pass, and TypeScript, worker build/syntax, and root build pass. The 10,000-ray audit has 38 global shoot-through findings but zero phantom blocks; no findings were on the revised culvert/canal/bridge/paving geometry. The local browser launched an Exhibition and rendered overview; close visual inspection and GPU/competitive qualification remain open.
- Broad `npm run check:game` returned **1,016/1,048 passed, 22 failed** before an existing hold-angle test's fixed-coordinate assertion was updated for corner settling. That test now checks the local anchor and steady aim and passes by itself; the full broad suite was not rerun after this test-only update. Do not treat the other failures as qualified by the focused pass.

## Bot utility understanding, CS2 buy caps and early smoke play (2026-12-06)

Read [the record](docs/fps-utility-understanding-and-buy-caps-20261206.md) before changing `LIVE_UTILITY_ROUND_BUY_LIMIT` or teammate `utilityStock` sharing in `fpsLiveEconomy.ts`, `liveSmokeStagingSpot()` in `fpsSmokePlanner.ts`, `evaluateConcealmentSmokeScore()` in `fpsLiveSidePriorities.ts`, smoke-occluded route/play scoring in `fpsLivePlanning.ts` / `fpsLiveTacticalMind.ts`, or early CT territory caution in `fpsLiveTerritory.ts`.

- CS2 per-round buy caps (`1 smoke, 1 HE, 1 incendiary, 2 flashes`) are enforced per player; full 4/4 squads buy 0 extra `utilityStock` (no spawn-floor dumping), pistol rounds skip donor stock drops, and the bomb carrier keeps their smoke in `stepLiveDrops()`.
- `liveSmokeStagingSpot()` keeps staging within `7..24 m` (preserving Spillway reach) and strictly on the team's own side/half of each target; `move()` checks arrival against `this.smokeLaunchSpot(p, lineup)`.
- Verified: `fpsUtilityUnderstanding20261206` 7/7 (all 7 break-tested), `fpsLiveCorrections20261117` 10/10, `fpsUtilityBrain` 23/23, `fpsBotDecisions20261205` 12/12, `fpsBridgeBombAndBuy` 20/20, `fpsFightQualityUtilAndSens20261202` 9/9, `tsc -b`, worker bundle, and `npm run build`.

## Tactical garden and smoke floods (2026-12-12)

Read [the garden record](docs/fps-fontessa-expansion-20261206.md#tactical-garden-redesign-owner-2026-12-12) before changing the garden, its sunken court, pergola, gate or the eye-level sightline index (`eyeCollisionSolidsAt`), and [audit §74](docs/fps-ai-audit-wave0a-progress-20261210.md#74-teams-flooding-through-smoke-owner-2026-12-12) before changing `flood:` approaches, `callSmokeWave` or `evaluateSmokeFloodValue`.

- **Garden curves live in `fpsFontessaGardenLayout.ts`.** Drawing, collision, floors and nav runs all read them.
- **Open.** Team smoke floods are scored and called, but none happened in 16 rounds: breaches start without a smoke near the site or with the team spread out. Changing the execute's release timing waits for the owner. Bots did not use the lower court in six rounds.

## Fontessa sketch fidelity and expanded exhibition (2026-12-06)

Read [the record](docs/fps-fontessa-expansion-20261206.md) before changing the garden, ground-level spawn courtyard, canal and bridge, bakery connector, Customs wing, balcony climb, A arcade, expanded bounds, village detailing or their terrain and radar integration. The detailed revision uses `fpsFontessaCraft.ts`, `fpsFontessaGarden.ts`, `fpsFontessaBakery.ts` and `fpsFontessaExpansionScenery.ts` with shared geometry in `fpsFontessaExpansion.ts`. It is active through the Exhibition map runtime. Broad match audits and scorecards remain paused; focused geometry, routing, visual tests and a local browser review were run for the Customs follow-up. Full gameplay balance and GPU qualification remain pending.

## Fontessa A Heaven, Public Services and Bakery Hall (2026-12-06)

Read the [A backsite and cover update](docs/fps-fontessa-expansion-20261206.md#a-backsite-passage-clock-gallery-and-crate-cover) before moving the new doors, grilles, dead-lane closure or crates. Read the [rear-access A Heaven layout](docs/fps-fontessa-expansion-20261206.md#rear-access-a-heaven-and-the-wider-civic-courtyard) before editing the overlook, clock tower or Town Hall passage, and read the [Bakery Hall record](docs/fps-fontessa-expansion-20261206.md#low-a-heaven-and-the-bakery-hall-footprint) before editing its roof masses or covered canal. Keep the 0.75 m overlook accessible from the rear alley and Town Hall. Verify the CT route at navigation clearance and the jump down over the courtyard sill.

- **Keep both Customs approaches and test the full veranda jump.** The signed CT entrance and the original Mid window and street door remain open. The CT stair landing connects to the Uffici Comunali veranda and upper office. The former lower Public Services openings are sealed. Give the player enough upper-floor depth beyond each low railing to clear it before the ground-height change, then measure the landing. A rail placed against the drop held jumping actors on its pickets as they crossed the floor edge. [Owner approval and verification](docs/prompt-records.md#2026-12-13--approved-uffici-comunali-veranda-implementation).
- **Dress both sides of a shared wall for the space they face.** The upper civic annex's east wall faces the Doganale interior. The exterior façade builder put an open shutter and flower box inside the stair hall. Check the rendered corners from the stairs and gallery, and keep the exterior treatment on the street faces. [Doganale design pass](docs/prompt-records.md#2026-12-13--approved-doganale-façade-and-interiors).

## Customs connector and balcony climb follow-up (2026-12-06)

Read [the record](docs/fps-fontessa-expansion-20261206.md#customs-connector-and-balcony-climb-follow-up) before changing the Exhibition Customs wing, its three doors and return wall, the Exhibition-only bin relocation, `GroundPatch.climbable` generation or `market-annex-roof`.

- Customs is Exhibition-only; the replay map retains its original geometry and bin.
- The new B balcony route is generated from climbable terrain patches and passed through the existing scored shortcut chooser. Do not add a fixed bot destination or jump trigger.
- Final focused geometry/routing, graphics and visual suites pass; `npm run build` and the worker bundle pass. The root check reports 1,025 tests, 995 passed and 20 known baseline failures. Match audits, scorecards, GPU performance and competitive balance remain unqualified.

## Headshot sounds for the gunner and the player hit (2026-12-06)

Read [the record](docs/fps-headshot-recording-20261206.md) before changing `playImpact`, `HEADSHOT_CRACK_LAYERS` / `HEADSHOT_KILL_LAYERS`, `impactSpatial` or the `impact` audio cue.

- **Owner decisions.**
  - The headshot sound tells whether it killed, using the cue's `lethal` flag.
  - A headshot the target survives is a short, dry **crack**: over by 0.2 s with no tail, so the hits of a spray do not pile up.
  - A killing headshot is a deadly **gush**, over by 0.6 s: a deep 60 Hz punch, warm falling spurts and a spray patter.
  - Both open with the same skull snap.
  - The owner's recording and the five-layer knock were both rejected.
  - This supersedes the crack of 5 December below. There is still no helmet ping: no tone at 1 kHz or above, and nothing rings.
- **Who hears it.**
  - The gunner and the player hit hear it at full volume at any distance. The gunner hears it from the victim's side; the player hit hears it centred.
  - Anyone else, and every body hit, is heard from the victim's position and not beyond 26 m.
  - The cue carries `shooterId` and `victimId`. Older replays lack them and play positionally only.
- **Verified.**
  - `fpsHeadshotSound20261206` 6/6 and `fpsHoldAndModels20261204` 10/10, with 15 deliberate breaks each caught.
  - `check:game` 1023 tests: 993 passed, 20 failed, 10 skipped. The 18 baseline failures remain. The 2 others come from another worker's in-progress `fpsFontessaExpansion20261206` map tests, and that work's `fpsFontessaCraft.ts` breaks `tsc -b` and the build.
  - The worker bundle passes.
  - Previews were rendered from the engine code in headless Chrome. They were not heard in a running match.

## CT rotations, site holds from the map, body-part vision, AUTO death cams and headshot rattle (2026-12-05, later)

Read [the record](docs/fps-rotation-hold-vision-camera-20261205.md) before changing `contain` scoring or `deviceMemory` / `locatedMemory` in `fpsLiveOpportunities.ts`, `adoptArrivedResponders` / `responderPool` / `LIVE_SITE_HOLD_RADIUS`, `fpsLivePositionDanger.ts` (`livePositionDanger`, `liveSiteHolds`), the `danger` inputs of `rankLiveTacticalPlays` / `selectSmartDefenseHold`, `liveBodyVisionPoints` / `computeVisiblePoint`, `findPath`'s `unroutable` fallback, the landing rule in `advanceElevation`, post-round equipping, the director's death cam and pacing, `fpsCameraKick.ts` or the headshot sound.

- **Rotations.**
  - `contain` pays for the gap it leaves; device and location evidence fade instead of vanishing.
  - Walking responders stay responders. One arrival radius (24 m).
  - Rotate, reinforce and probe responders that a new call cuts short keep the destination.
  - Turned back after a replaced call: 10 of 24 → 4 of 23.
- **Holds.**
  - Position danger is the share of the body seen by attacker approach sectors outside one watch cone.
  - Generated holds are nav nodes 5 m or more off the site centre, valued by watched approach, plant-area coverage and danger.
  - Danger is charged to held plays only.
  - Holders within 5 m of the centre 23.2% → 6.4%.
  - Holds ranked by danger alone could not see the site: T win was 79% on 24 Fontessa rounds.
- **Vision.** Ten body points, head first; a body half behind a corner is seen where a bullet would hit it.
- **AUTO.**
  - Death cams (1.6 s) show some kills from the victim.
  - Third person needs quiet and 8 s since the last first-person cut: 26.9% → 16.2%.
  - Quiet savers lose the clutch bonus.
  - One headshot crack with no helmet ping, and a first-person rattle.
  - The roll goes through `upVector` (`setLiveViewRoll`): `rotation.z` left every later view tilted.
- **Stuck players.**
  - Routes leave a spot off the walkable floor.
  - A body landing over a low solid stands on it (a learning match aborted on a player inside a table).
  - Post-round, `chooseEquipment` alone owns the weapon while an opponent lives (the draw had restarted every second).
- **Verified.**
  - `check:game` tests 982/1012, 20 failures, all from the 25 baseline failures (5 fixed, none new).
  - `tsc -b`, the root build and the worker bundle (`node --check`) pass.
  - New `fpsRotationHoldVisionCamera20261205` 12 tests; every new test failed on a deliberate break.
  - Fontessa scorecard (seeds 101/202/303, 24 rounds) 8-pillar 86.9, T win 66.7% (above the 42–56 band), post-plant T win 83.3%. Scorecard runs varied between 86.3 and 91.3 across the hold variants.
- **Open.**
  - T-sided balance and post-plant retakes.
  - Danger assumes threats from the attackers' spawn and is unused after the plant.
  - Director numbers were measured before the last hold changes.
  - Step timing was measured on a loaded machine.
  - The owner's exact screenshot round could not be replayed.

## Fontessa retake and balance follow-up (2026-12-05)

Read [the follow-up](docs/fps-rotation-hold-vision-camera-20261205.md#follow-up-retake-and-balance-measurements). The 24-round control was 66.7% T wins and 83.3% plant conversion, while 192 rounds were 31.25% T wins, 25.0% plants and 75.0% plant conversion. The scorecard prints exact counts for plants and wins before and after the plant. Its `--retake-trace=FILE` records the bomb and defender positions, starting utility, arrivals, releases, deaths, defuser elections and sticks. The live tactics test compares an expired contact and a sustained defuse sound across seeds and both sites. The candidate scores, director audit and browser timing are in the record.

The danger cache is order-independent across nearby origins, and current Fontessa spawn scores and hold pools match the control. Entry-support timing was tested across all 192 rounds and missed both balance bands. Final `check:game` passed 986/1013, with 17 baseline failures by name and 10 skips. The root build, separate TypeScript check and worker build passed.

## Draws, display-clock shots, handoffs, hold, models, sounds, defuse, trails, buy-phase jumps (2026-12-05)

Read [the record](docs/fps-feel-and-models-20261205.md) before changing `liveDrawTime`, `interpolateLivePlayer` / `updateShotTracers` (display clock), the trigger squeeze (`viewmodelTriggerSqueeze`, `squeezeTriggerFinger`), `beginHandoff` / `releaseHandoff`, `SHOULDER_POCKET` / `TORSO_GAP`, the operative generator's kit, the knives in `fpsWeaponDetail.ts`, `GUNSHOT_SIGNATURES` / `playImpact`, the defuse view checks (`deviceInView`, `pullOffDefuse`), the grenade trail window or freeze-time jumping.

- **Draws.** Each item has its own draw time (knife 0.55 s to Negev 1.4 s). First- and third-person draws end at `weaponReady`.
- **Display clock.** Shots, tracers and the trigger finger follow the interpolated clock. The trigger starts pressing 45 ms before a shot.
- **Handoff.** Equip, then drop.
- **Hold.**
  - Body intrusion 15.8 → 11.6 mm and mean chest gap 109.6 → 114.5 mm.
  - The worst palm gap grew 17.2 → 20.1 mm.
- **Models.**
  - CT 13,362 and T 11,422 vertices; still 4 draws.
  - Distinct knives: CT tanto, T bowie.
- **Sounds.**
  - Every gun has a distinct report.
  - Helmet headshots ping; bare headshots crack.
- **Defuse.**
  - It needs a look-down; looking away cancels it and loses the progress.
  - The HUD shows a progress bar.
- **Trail.** Shows the last 1 s of the flight and fades from its tail.
- **Freeze time.** Freeze-time jumps 59 → 0.
- **Verified.** New `fpsHoldAndModels20261204.test.mjs` 10/10 (14 breaks each failed), `tsc -b`, `check:game`, build and worker bundle; see the record for counts. No browser or GPU check.

## Bot decisions: call loop, utility information, throws, punishing, turning away, buying for teammates (2026-12-05)

Read [the record](docs/fps-bot-decisions-20261205.md) before changing `callFallenSiteRotation()` / `fallenDefenseSite()` / `fallenAnswered`, `siteLosses` or `utilityPressure` in `evaluateLiveTacticalOpportunities`, `fpsLiveUtilityRead.ts`, throw-type choice under pressure (`fpsThrowExposure`, `liveThrowViewPitch`), `fpsLivePunish.ts` / `punishChoice`, `liveTurnAwayReaction`, or `buyQueues`.

- **Call loop.**
  - **Cause.** The fallen-site call and the evaluator replaced each other's orders, and the call re-fired as its own rotation moved players.
  - **Fix.** A fallen site is answered once per death count. Its order carries the evaluator's id, and losses feed the evaluator.
  - **Repeated radio lines per round.** T 14.2 → 5.8 and CT 10.8 → 4.3.
  - **AWP holding still.** CT 13.9% → 51.8%.
- **Utility as information.** Opponent utility a teammate heard or saw becomes decaying pressure per area, used as a score input in both sides' calls.
- **Throws.** Under pressure the least exposed throw type that works wins. Launch pitch above 45° 57% → 46% overall and 52% → 39% under pressure.
- **Punishing and turning away.**
  - A bot facing an opponent who is not looking weighs shooting now, settling on the head or a knife, by the chance of the kill before the opponent turns.
  - Looking away adds up to 0.22 s of reaction time.
- **Buying for teammates.** One item at a time: buy, hand over, then the buyer's own loadout.
- **Verified.**
  - Scorecard 83.8 → 86.4 (8-pillar 89.7 → 90.9).
  - `fpsBotDecisions20261205` 12/12, nine breaks each caught.
  - Combined final `check:game` 961/998: the 27 failures are all among the 29 baseline failures, and 2 of those now pass.
  - `tsc -b`, build and worker bundle pass.
- **Open.** The new choices are scored, not learned per player. T trades 8.3%. No browser check.

## Manager frontend: request errors, first load and top bar (2026-12-03)

Read [the record](docs/agent-handoff.md#manager-frontend-request-errors-first-load-and-top-bar-3-december-2026) before changing `request()` / `sharedRequests.ts`, `worldLive.ts` teardown, `/game-modes` loading, the `/online` match summaries (`OnlineController::matchSummary`), lazy 3D screens in `App.tsx` / `OnlineNormalView` / `FixtureReport`, `fps/fpsReferenceSections.ts`, or the top bar's 1279 px breakpoint.

- **No more self-cancelled requests.** Identical in-flight GETs are shared per account; aborts wait one task. The socket teardown waits one task too.
- **`/online` lists summaries.** Open a match through `/online/matches/{id}` for its plan and report. Match list 2,889 kB → 6 kB.
- **First load.** Production entry 536 files / 7,576 kB → 4 files / 268 kB; dev landing 322 requests / 63.5 MB → 43 / 9.7 MB.
- **Verified.** New tests 5/5 (break-tested), `OnlineTest` 25/25 (`FPS_SIMULATION_VERSION=4`), `check:game` 933/973 with the same 30 failures by name, `tsc -b` and build pass. Signed-in screens were not traced in a browser.

## Bot-chosen aim point, animation fit and team execution pillar (2026-12-03, pass 2)

Read [the record's pass-2 section](docs/fps-adaptation-and-bot-choice-20261203.md#pass-2-later-on-3-december-2026-bot-chosen-aim-point-animation-fit-team-execution-pillar) before changing `chooseLiveAimPoint` / `liveAimRegionHit` / `liveAimSteadiness` / `LIVE_TRACKING_LAG`, `shotSpread()` / `fire()`, `allyBlockingShot()`, the CT `guardIntent`, crouched gait in `fpsOperativeGait.ts`, `torsoCrouch` / `airShoulderLift` / `torsoClearance` in `fpsLiveViewer.ts`, `bakeOperativeTorsoFront`, or the 11th scorecard pillar.

- **Aim point is the bot's choice.** `liveAimZone` / `HEAD_REACH` are deleted. The shooter takes the fastest expected kill over head, collar and chest, from its own error and the weapon's damage. Keep the self-estimate calibrated to the engine: hit chances come from the trace's own volumes (strict test against traced rays), the spread is the one `fire()` uses (`shotSpread`, no random draws), and hand error and tracking lag match measured duels.
- **Line of fire.** `allyBlockingShot()` traces the chosen aim line, not the head line (strict test).
- **Animation fit (strict tests on the real rigs).** Crouched strafes keep knees 188 mm apart (was 60); a crouch-jump keeps the gun at the shoulder (7 mm vs 517 mm) with both hands on it; rifles, the AWP and the MP9 stay outside chest and vest (0–10 mm vs 23–48 mm).
- **Scorecard.** Optional Team Execution & Set Pieces pillar after Identity Fidelity; benchmarks except playbook fidelity are estimates.
- **Verified (Fontessa, 96 rounds vs HEAD `5c373e4`, second seed set in brackets).** 8-pillar 86.1 → 85.5 [87.9]; Adaptation 74.8 → 79.6 [69.2]; man-down isolated deaths 75.3% → 56.7% [51.6%]. `check:game` 926/966 with HEAD's 30 failures by name; build and worker bundle pass.
- **Open.** Headshot kills 33.5% → 22–26%: honest bots aim at the chest beyond ~20 m because rifle first-shot error at range is about 25 cm against an 18 cm-wide head. Raising first-shot accuracy is an owner decision. Identity fidelity 77.8 → 65–71. The owner's headshot-reward request has a proposed plan in the record and needs the owner's OK. About 106 decision-pinning assertions are still to convert.

## Adaptation, map awareness and bot-chosen movement (2026-12-03)

Read [the record](docs/fps-adaptation-and-bot-choice-20261203.md) before changing `fallenDefenseSite()` / `callFallenSiteRotation()`, `rankLiveTacticalPlays` `committedTravel` / `positioning`, the CT `taskRelease`, `liveOutnumbered` / `evaluateAttackVsSaveEV` / the attackers' save option, `outnumberedCaution`, `chooseSaveSpot`, `chooseRegroupPoint`, `chooseLedgeDrop`, peek readiness (`peekingSkill`) or the 9th/10th scorecard pillars.

- **Scorecard.** Optional Adaptation & Map Awareness and Player Identity Fidelity pillars sit after the eight existing ones, whose indices and weights are unchanged. The runner prints 10-, 8- and 7-pillar overalls; use `--fidelity` for attribute ρ.
- **CT calls.** Losses on a site fade (22 s), any living defender on a site holds it, and fresher evidence elsewhere lets the full evaluator decide. The fallen-site call no longer pre-empts every other CT call for the rest of the round.
- **Choices, not scripts (owner rule).** No authored drop list exists any more.
  - Save spots and regroup points are chosen from the nav graph by lawful threat, forecast pressure and travel.
  - Ledge drops are read from the terrain and taken when they shorten the route, or when a bot is stranded with no route.
  - About 127 authored-point references remain in `fpsLiveSimulation.ts`; converting them is the follow-up.
- **Man-down.** The T caller weighs a regroup and a clock- and gear-aware save. Outnumbered players with a teammate alive push less and play together more. The save pull grows as the clock runs down.
- **Verified (Fontessa, 64 rounds vs HEAD).**
  - 8-pillar 86.1 → 88.5, 7-pillar 84.4 → 87.2, all-pillar 80.2 → 84.7.
  - CT lock 20.4% → 0.9%; rotation response 24.1% → 34.4%; T win 26.6% → 37.5%.
  - `fpsAdaptationAndChoice20261203` 9/9, each test break-verified.
  - `check:game` 921/961 with the same 30 failures as HEAD by name; build and worker bundle pass.
  - **Open:** headshot kills 39.6% → 28.6% (pistol and sniper kills); man-down saves and isolated deaths are noisy and not clearly improved.

## Hexafrags Control owner console (2026-12-03)

Read [the renovation record](docs/agent-handoff.md#hexafrags-control-owner-console-renovation-3-december-2026) before changing the owner shell, console observations, match inspection, telemetry presentation or legacy navigation. Landing is `/evolution/overview`. Preserve study/API routes, persistent owner sign-in, read-only observations, private DNA/learner redaction, bounded failure queries, and explicit missing/stale telemetry states. Recorded replays on disabled maps must not be reported as pending worker allocations. This task does not qualify the existing failing FPS/world-voice tests or authorize changing their policies.

## Legacy avatar pipeline retired (3 December 2026)

The owner approved the full reviewed removal of the Stafford/Dawnna/Mirelle avatar pipeline, its historical experiments, Web review renderers, generation/rigging services, asset backoffice, and MOBA battlefield asset library. This supersedes earlier instructions to preserve or resume that pipeline and its Colab evidence. The exact removed paths and source hashes are in [the cleanup receipt](docs/hexafrags-legacy-cleanup-20261203.json).

Keep current FPS CT/T GLBs, first-person handling geometry, portraits, management/world/Hexapedia, stable IDs and aliases, historical recordings/migrations, the game-mode compatibility endpoint, and frozen arena learning artifacts. New matches retain an empty `visual_releases` field; historical plans are not rewritten. No database tables, queued records, Docker volumes, credentials, or local backups were deleted.

Verification: removed **2,838 files / 452.29 MiB**, including two obsolete browser checks discovered during reference cleanup. The production build passes before and after cleanup; focused backend coverage rises **55 tests / 1,376 assertions → 56 tests / 1,412 assertions**, all passing. Docker regressions pass **3/3**. Compose, route/scheduler registration, shell/browser-tool syntax, the four HMR source probes and `git diff --check` pass. Headless Chrome renders the running Hexafrags landing page. Deliberately restoring a retired route in an isolated runtime makes the retirement test fail as expected. The broad game comparison is **97/115 test files passed, the same 18 failing files before and after**. Two pre-existing FPS files (`fpsLiveSimulation.ts`, `fpsLiveTacticalMind.ts`) received concurrent edits at 07:34:21 UTC after the broad tests loaded their source; those edits were preserved and the current build plus tactical-mind **8/8** and adaptation **6/6** checks pass on a stable current snapshot. No full game rerun is claimed for those concurrent edits. Cleanup did not write any of the 14 original working-tree files; current FPS assets and frozen learning artifacts remain. Docker images and running services were not rebuilt/restarted. The receipt records exact paths, hashes, baseline failures and verification limits.

## Rotations after losing sight of an opponent (2026-12-02)

Read [the record](docs/agent-handoff.md#rotations-after-losing-sight-of-an-opponent-2-december-2026) before changing crossing forecasts, their CT response and coverage assignments, or T pivots informed by observed rotations. Keep the working-tree baseline and compare both the controlled 3v1 plant attempt and the seeded match audit.

## Holding-angle quality fix & temporary Spillway disable (2026-12-02)

Read [the record](docs/fps-hold-angle-quality-and-spillway-disable-20261202.md) before changing `ENABLED_LIVE_MAP_IDS` / `listLiveMaps()` (`fpsLiveMapRegistry.ts`), `FPS_OFFICIAL_LIVE_MAPS` (`fpsOfficialLiveMatch.ts`), `OnlineService::FPS_LIVE_MAPS`, `resolveVisibleContactAim()` / `pickOpenCorridorPoint()` / `preAim()` (`fpsLiveSimulation.ts`), or T/post-plant `selectComplementaryWatchPoint()` wiring.

- **Spillway temporarily disabled.** `ENABLED_LIVE_MAP_IDS = ['fontessa']` hides Spillway from UI pickers, official match allocation (`OnlineService::FPS_LIVE_MAPS`, `FPS_OFFICIAL_LIVE_MAPS`, `server.py`), automatic learning (`coordinator.mjs`), and `score-cs2-realism.mjs` defaults while preserving Spillway map definitions for types/historical replays; `fpsSpillway.test.mjs` (9) and `fpsSpillwayVisualAi.test.mjs` (1) are skipped.
- **Holding-angle fixes (`fpsLiveSimulation.ts`).** Fixed `preAim()` `"route"` → `"hold"` infinite renewal deadlock (`59.9%/74.0% → 0.0%` holding in route focus), projected stationary wall-blocked contacts and heard flank sounds onto visible nav-path emergence corners while keeping active moving trade swings pre-aimed on the killer, expanded side/phase-aware visible hold angles with `-0.88` smoke penalty, open-side `preparedError` sign bias (exact `|preparedError|` preserved), and visible 16-ray open-corridor fallback, and routed T pre-plant, post-plant, `Play time`, and defense-perch `watchPoint` selection onto visible lanes.
- **Verified (Fontessa).** Holding-angle audit (`seed=101`, 6 rounds): CT `wall<2.5m` `11.8% → 2.5%`, `focusThruWall` `19.5% → 1.7%`, `watchThruWall` `34.8% → 2.3%`, `staringNothing` `16.2% → 7.5%`; T `wall<2.5m` `23.2% → 4.0%`, `focusThruWall` `14.7% → 4.5%`, `watchThruWall` `28.7% → 7.2%`, `staringNothing` `31.9% → 16.8%`. 16-round `score-cs2-realism.mjs` scored **`90.8/100 (S)`** (`7-Pillar: 89.5`), 8-round `audit-live-polish.mjs` hit `50%` T win, `16.8%` clustering, `0` stuck, `0` team kills, `0%` team flash, `0.87 ms` step p50. Break-tested `fpsHoldAngleQuality20261202.test.mjs` (`5/5`), `tsc -b`, `dist-worker/fps-engine.mjs` (`node --check`), root `npm run build`, and `npm run check:game` (`908/948`, `10` Spillway skipped, `30` pre-existing failures) pass.

## Realism scoring upgrade, utility, smarter AI, macro & traffic polish (2026-12-02)

Read [the record](docs/fps-realism-scoring-ai-traffic-polish-20261202.md) before changing `fpsCs2Scoring.ts` (8-pillar optional metrics), `scripts/score-cs2-realism.mjs`, `LIVE_HE_RULES` / `fireDamagePerSecond` / `fire.radius` splash spread, `predictUtilityLanding()` / `findUtilityCornerSplash()`, `prepareFlashTeam()`, `scoreLiveTeamCoverage()` trade ring, `evaluateRetakeVsSaveEV()` `evenOrUpBonus`, `evaluateRetakeCohesion()`, `learnedContactMotion()` proactive 1-tick pass, or `chooseDefensePosition()` `hold:smart:X:Z` retention.

- **Honest 8-pillar reality scoring (`fpsCs2Scoring.ts`, `scripts/score-cs2-realism.mjs`).** Added optional `utilityThrownPerRound`, `blockedMovePct`, `goalReversalsPerRound` (direction reversals `forwardDot < 0.25` + `<= 2.2 s` churn), and 8th pillar `tactical` (`sameLaneClusteringPct`, `quietTripleRatePct`, `meanMapSpreadZones`, `tacticalOptionDiversity`, `forecastAnticipationPct`, `macroVarietyCount`) with 100% 7-pillar backward compatibility and zero benchmark relaxation.
- **Utility, trading, macro & traffic polish (`fpsLiveSimulation.ts`, `fpsLiveGrenades.ts`, `fpsUtilityBrain.ts`, `fpsLiveEconomy.ts`, `fpsSpatialAwareness.ts`, `fpsLiveTacticalMind.ts`, `fpsLiveSidePriorities.ts`, `fpsLiveTrafficLearning.ts`).** Fixed CS2 HE armor (`0.62`), unmitigated `40 DPS` fire with initial splash pool, `heFuse + 0.42` arc cap, `5.6 m` doorway splash, `29–30 m` HE/molly reach, physics-based friendly HE damage guard, `0%` team-flash `prepareFlashTeam()` timing, `5.5–11.5 m` trade-ring coverage, sightline/22 m direct-sight trade fixes, `evenOrUpBonus` retake EV (`0%` even/up saves), `26 m` retake cohesion with last-rotator guard, `14 m` carrier escort range, and proactive 1-tick (`0.03 s`) traffic passing with lateral corridor clearance.
- **Verified.** 16-round `score-cs2-realism.mjs` (`seeds=101,202`, `rounds=8`) reached **`91.2/100`** (Upgraded 8-Pillar, up from `87.2`) and **`90.4/100`** (Legacy 7-Pillar, up from `87.1`) — Fontessa **`93.2/100 (S)`** (`7-Pillar: 92.8`), Spillway **`89.1/100 (S)`** (`7-Pillar: 87.9`), `1.00 / 1.02` avg HLTV rating, `0` stuck, `0` team kills, `0%` team flash, `0%` even/up saves; Spillway 8-round clustering dropped `32.4% → 19.0%` (`0.77 / 0.68 ms` step p50). Break-tested `fpsRealismPolish20261202.test.mjs` (`6/6`), `122/122` focused FPS tests, `tsc -b`, `dist-worker/fps-engine.mjs` (`node --check`), and root `npm run build` pass; `npm run check:game` passed `912/941` (up from `910/941`).

## Rigged CT/T models only (2026-12-02)

Read [the record](docs/fps-rig-only-models-20261202.md) before changing operative creation/loading. The owner removed procedural body fallbacks. Wait for both GLBs and stage all ten body instances before starting the broadcast clock; surface load errors; keep the invisible handling anchors and shared first-person geometry. This supersedes older fallback instructions.

## Decisive routes and teammate traffic (2026-12-02)

Read [the record](docs/fps-decisive-traffic-20261202.md) before changing contact option scoring, route retention/congestion or interrupted window-drop clearance. Keep seeded traffic variation, count commitment once, and preserve the original human/bot vault checks. Final realism is 87.1 combined; 49 focused tests and a separate 21-test strict replay/vault selection pass. Full-suite limitations and mixed waiting/clustering metrics are in the record.

## Live tactical forecasts and team spacing (2026-12-02)

Read [the record](docs/fps-live-tactical-mind-20261202.md) before changing `fpsLiveTacticalMind.ts`, the team forecast, CT territory hold scoring, T approach selection, or the recorded spatial audit. Forecasts use public eliminations, delivered observations, same-level clears, and time-expanded routes. Forecast confidence adjusts team calls, pre-aim, and utility scores. The whole-team spacing score keeps existing trade partners useful and keeps live territory routes available while another goal wins.

- **Seeded 8-round audit.** Fontessa clustering fell from 44.0% to 16.2%, quiet CT triples from 40 to 12, and CT goal callouts rose from 2.59 to 3.16 per sample. Spillway clustering rose from 25.5% to 32.4% as T clustering increased. Quiet CT triples fell from 5 to 0 and CT goal callouts rose from 2.20 to 3.12. Live step p50 was 0.91 ms on Fontessa and 0.94 ms on Spillway.
- **16-round CS2 scorecard.** Combined 87.5 → 84.9. Fontessa 88.5 → 88.8 (S) and Spillway 86.5 → 81.1 (A). CT retakes arrived in smaller groups more often on both maps.
- **Focused checks.** Six break-tested tactical regressions cover quiet three-player spacing, whole-squad route variety, route projection through corners, delayed and lawful knowledge, crossfire, and low-HP cover. The isolated emergence suite passed 7/7 at 1.707 ms/tick.
- **Full verification.** `npm run check:game` passed 901/918 and reproduced the same 17 failures against the original sources. TypeScript, both builds, the worker syntax check, and both live previews passed.

## Fight quality, CS2 spray recoil, non-proximity freedom, utility & mouse sensitivity (2026-12-02)

Read [the record](docs/fps-fight-quality-recoil-and-freedom-20261202.md) before changing `livePredictedSprayPull` / `stepLiveManualAim({ spraying })`, `evaluateTradeResponse` / `evaluateContactUtilityChoice` / `evaluateFollowVsSpread`, `liveWeaponRangeFit`, `LIVE_UTILITY_RULES.flashRadius` (`26 m`), `FLASH_USEFUL_RANGE` (`18.5 m`), or `deriveBotMouseSensitivity` (`LIVE_BASE_MOUSE_EDPI = 880`).

- **CS2 physical recoil & zero mid-spray crosshair tracking (`fpsLiveGunplay.ts`, `fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`).** Bullets physically depart along `crosshair + liveSprayOffset(weapon, sprayIndex, crouch)` with CS2 `liveViewPunchScale` camera punch. Active sprays disable smooth-pursuit crosshair tracking (`spraying: true`, anchored `sprayAnchor`) so bots manually pull down & counter-weave via `livePredictedSprayPull()` / `sampleLiveSprayBias()` according to individual skill, pressure, sensitivity, and cadence freedom (`liveAimZone` commits active sprays to center-of-mass `'body'`).
- **Non-proximity dynamic play & fight quality (`fpsLiveSidePriorities.ts`, `fpsLiveWeapons.ts`, `fpsLiveBrain.ts`, `fpsLiveOpportunities.ts`, `fpsLiveMovement.ts`, `fpsLiveSimulation.ts`).** Replaced hardcoded proximity gates (`useUtility` `< 10 m` flash, `supportFlasher` `< 16–20 m` bubbles, `< 12–22 m` Euclidean trade/double-swing/bait-switch circles, `< 14 m` low-HP ally tether, `< 16 m` follow conga-lines) with continuous evaluators grounded in real sightlines, walking ETA, `liveWeaponRangeFit`, throw reach, and tendencies. Added walking-path cover reset (`<= 6.4 m` + `1.4 s` cooldown) and checked quiet-angle decay (`watchedQuietSeconds` + `uncheckedUncertainty`).
- **Tactical utility, wider flashes & mouse sensitivity (`fpsLiveGrenades.ts`, `fpsLiveSimHelpers.ts`, `fpsUtilityBrain.ts`, `fpsLiveLineups.ts`, `fpsLiveAim.ts`, `fpsDetailedExecution.ts`).** Added non-hardcoded `move_close_smoke`, `tight_angle_molly`, and intel-grounded `chip_damage_he`; expanded flash coverage to `26 m` radius / `18.5 m` useful range with synchronized `-0.62 s` radio turn-aways; wired per-bot CS2 eDPI (`560–1520`) across flicks, micro-precision, pursuit pans, and corner clears.
- **Verified.** Post-final-edit `tsc -b`, `dist-worker/fps-engine.mjs` (`node --check`), architecture/design checks, and root `npm run build` pass; break-tested `fpsFightQualityUtilAndSens20261202.test.mjs` (`9/9`) + `fpsLiveGunplay` (`20/20`) + `fpsLiveUtilityDecisions` + `fpsHumanAiDecisions20261122` (`29/29` combined) pass; `score-cs2-realism.mjs` (`seeds=101,202`, `rounds=8`) reached **`87.5/100`** combined — **both maps S-tier** (Fontessa `88.5/100 (S)`, Spillway `86.5/100 (S)`, `1.00` avg HLTV rating on both); 8-round audits cut long whiff duels `7 -> 4` (Fontessa) & `19 -> 8` (Spillway), quiet-site holding `2.4%` & `21.1% -> 2.6%`, `0` stuck, `0` team kills, `0.96 / 0.74 ms` step p50.

## Real-CS2 match scoring, HLTV player rating & gate-free polish (2026-12-02)

Read [the record](docs/fps-cs2-scoring-and-polish-20261202.md) before changing `fpsCs2Scoring.ts`, `scripts/score-cs2-realism.mjs`, CS2 `LiveImpact` fields (`kastRounds`, `multiKillRounds`, `clutchesWon`, `utilityDamage`, `enemiesBlinded`, `savedLostRounds`), `evaluateProRound()` CS2 rating integration, or the `FpsLiveBroadcast.tsx` impact table.

- **Real-CS2 scoring (`fpsCs2Scoring.ts`, `scripts/score-cs2-realism.mjs`, `fpsLiveImpact.ts`, `fpsLiveProEvaluator.ts`, `FpsLiveBroadcast.tsx`).** Added HLTV 2.1/3.0-calibrated `computeCs2PlayerRating()` (1.00 = Tier-1 pro average with anti-save-farming survival discount), 7-pillar `scoreCs2MatchRealism()` grounded in PARIVISION vs. FlyQuest (`de_inferno`, 30 rounds) + Tier-1 LAN benchmarks, wired real KAST/ADR/utilityDamage/blinds/clutches into `LiveImpact` and `evaluateProRound()`, and surfaced **CS2 Rating**, **KAST**, **ADR**, and **Util Dmg** in the lazy collapsible `FpsLiveBroadcast.tsx` impact table.
- **Gate-free polish (`fpsLiveSimulation.ts`).** Removed the `< 45 m` cap on visible targets in `inImmediateFight()`, extended `precisionOpening` first-shot braking to pistols/SMGs, added lateral-offset `allyBlockingShot()` lane clearing and exposed-home `p.peek` release, weighted `recon_flash`/`entry_pop_flash`/execute flashes by lawful intel/habit evidence with `LIVE_UTILITY_RULES.flashRadius` ally safety, unified post-plant `sameCtSite` CT trade swings and lane-range double-swings, widened HE throw reach to `24–24.5 m`, and anchored defuser `retakeWaitUntil` to entering the `< 22 m` staging perimeter.
- **Verified.** Post-final-edit `tsc -b`, `dist-worker/fps-engine.mjs` (`node --check`), and root `npm run build` pass; `149/149` pass across 16 FPS suites (including break-tested `fpsCs2Scoring20261202.test.mjs` `6/6`); `score-cs2-realism.mjs` (`seeds=101,202`, `rounds=8`) improved combined realism `79.5 -> 83.7/100` (Fontessa `82.5 -> 88.4/100 (S)`, Post-Plant `98.8`, Cohesion `92.0`, Gunplay `100.0`; Spillway `76.5 -> 78.9/100 (A)`).

## Gate-free side priorities: freedom & lawful information (2026-12-01)

Read [the record](docs/fps-side-priorities-20261201.md) before changing `fpsLiveSidePriorities.ts`, `evaluateLiveTacticalOpportunities`, `evaluateLiveExecuteOpportunity`, `evaluateLiveFlankOpportunity`, `evaluateEmptySpaceExpansion`, `evaluateRetakeCohesion`, `shouldCreep`, `chooseEquipment`, `useInformationUtility`, `usePostPlantUtility`, or `recordProSideGoalOutcome`.

- **Owner decision.** Do not add situational behavioral gates (`if 2v4 then save`, `if sniper never expand`, `if >28m pull knife`, `legal: false` tactical bans); keep only physical/game-rule invariants (walls, ammo, unreachable nav routes, bomb clock impossibility, ally-flash safety, lane de-duplication) and express all tactical priorities as continuous utilities driven by lawful info + player attributes/DNA/personality + team plan.
- **Unified scoring (`fpsLiveSidePriorities.ts`, `fpsLiveOpportunities.ts`, `fpsLiveExecuteOpportunity.ts`, `fpsLiveFlankOpportunity.ts`, `fpsLiveTerritory.ts`, `fpsSpatialAwareness.ts`, `fpsLiveBrain.ts`, `fpsLiveSimulation.ts`, `fpsLiveProEvaluator.ts`).** Converted all 9 behavioral gate families to continuous evaluators (`evaluateSidePhaseBrief`, Lanchester-law `evaluateRetakeVsSaveEV`, `evaluateActionSaveValue`, `evaluateCarrierAdvanceDecision`, `evaluateSiteCoverageTradeoff`, `evaluateMovementUrgency`, `evaluateCombatCoverTradeoff`, `evaluateEntryWaitTradeoff`, `evaluatePostPlantPosture`, and `selectBestUtilityCandidate`), cleared stale pre-plant tasks cleanly in `completePlant()`, and wired side-goal outcomes into `fpsLiveProEvaluator.ts`.
- **Verified.** Post-final-edit `tsc -b`, `dist-worker/fps-engine.mjs` (`node --check`), and root `npm run build` pass; `143/143` tests pass across 15 FPS suites (including break-tested `fpsSidePriorities20261201.test.mjs` `8/8`); Fontessa (`50.0%` T win, `58.3%` post-plant T win, `21.1%/10.9%` T/CT traded, `92.3%` far-retake sprint, `0%` team-flash, `0` stuck, `0.77 ms` step p50) and Spillway (`43.8%` T win, `62.5%` post-plant T win, `0` man-down CT defuses, `24.1%` T traded, `92.4%` far-retake sprint, `0%` team-flash, `0` stuck, `0.63 ms` step p50).

## Container & queue resource optimization (2026-12-01)

Read [the record](docs/container-resource-optimization-20261201.md) before changing Docker Compose limits/healthchecks, `avatar-queue-worker`, `server.py`'s lazy Vite launcher, `PollOnlineMatch` polling intervals, job `$uniqueFor` windows, or `routes/console.php` scheduler cadences.

- **Containers (`compose.evolution.yaml`, `compose.evolution.dev.yaml`, `compose.colab-router.yaml`, `infrastructure/online/server.py`).** Applied `match-worker` dev limits (`ONLINE_MAX_MATCHES=1`, `cpus: 1`, `mem_limit: 768m`, `memswap_limit: 768m`, frozen image preserved via `--no-build`), switched `avatar-queue-worker` from `queue:listen` to persistent `queue:work`, raised `worker` `--max-jobs` to `2000`, relaxed interpreter-spawning healthchecks to `15–30 s` with `start_interval: 3s`, lowered `runner` `mem_reservation` (`1536m` → `256m`), capped `frontend-dev` at `1536m` no-swap + `NODE_OPTIONS=--max-old-space-size=1024`, and made `server.py` start Vite lazily only for legacy MOBA `browser-worker.mjs`.
- **Queue storm & scheduler (`EsportsClash.Api/app/Jobs/*.php`, `EsportsClash.Api/routes/console.php`).** Raised `$uniqueFor` to `600–900 s` on recurring unique jobs, slowed `PollOnlineMatch` (`60 s` queued/held, `20 s` live-3D running), spaced `everyMinute()` recovery/maintenance schedules to `2–5 min`, and purged `58,873` duplicate rows from PostgreSQL `jobs` (`59,933` → `51`).
- **Verified.** `match-worker` dropped from `173–394%` CPU / `2.99 GiB` / `217 GB` swap reads to `97.6%` (1-CPU cap) / `372 MiB` / `0` swap; `dockerDevLoad20261201.test.mjs` (`3/3`), Python worker tests (`15/15`), `FpsLiveEngineTest` (`7/7`), `OnlineTest` (`24/24` with `FPS_SIMULATION_VERSION=4`), `npm run build`, and live `http://localhost:8088/` + `http://localhost:8089/up` (`200 OK`) all pass.

## Crosshair settings in Hexafrags Settings & unified HUD (2026-11-30)

Read [the record](docs/fps-crosshair-settings-20261130.md) before changing `FpsCrosshair`, `fpsCrosshairSettings.ts`, `SettingsPage.tsx` Crosshair controls, or first-person reticle rendering.

- **Global Crosshair Settings (`fpsCrosshairSettings.ts`, `SettingsPage.tsx`).** `hexatrick:fps-crosshair` stores `followRecoil` (default `false`), `dynamic` (default `false`), color, length, thickness, gap, center dot, outline, and opacity with live `'hexatrick:fps-crosshair-change'` / `storage` syncing and a **Crosshair** panel + live preview inside Hexafrags Settings.
- **Unified reticle & cleanup (`FpsCrosshair.tsx`, `FpsLiveBroadcast.tsx`, `FpsHumanControl.tsx`).** Both 1P spectating (`!controlledId`) and human play render `<FpsCrosshair />` directly from Hexafrags Settings while keeping sniper/scout scopes suppressed and reload/draw opacity dimming intact. Removed duplicate `hudOptions.followRecoil` UI/field and `.human-hud__crosshair` CSS.
- **Verified.** `npx tsc -b`, `npm run build`, and `17/17` tests (`fpsCrosshairSettings.test.mjs`, `fpsBombFreedomAndSpray20261130.test.mjs`, `fpsLiveHumanControl.test.mjs`) pass.

## Late-bomb freedom, 30 m C4 explosion & CS2 spray realism (2026-11-30)

Read [the record](docs/fps-bomb-freedom-explosion-cs2-spray-20261130.md) before changing `LIVE_C4_RULES`, `updateBombEscape()`, `lateBombFree`, `LiveC4ExplosionEffect`, CS2 viewpunch/crosshair Follow Recoil, or bullet-hole decals.

- **Late-bomb freedom & C4 scale (`fpsLiveBomb.ts`, `fpsLivePlanning.ts`, `fpsLiveSimulation.ts`).** `LIVE_C4_RULES` uses `radius: 30`, `safeDistance: 32`, `maxDamage: 540`, with `Math.pow(1 - range / 30, 1.35)` attenuation; `updateBombEscape()` clears `p.bombEscape` once past `safeDistance` instead of freezing bots at `'Holding outside blast'`. Attackers keep defending site until `<= 4.8 s` when `retakeActivityNearBomb` (`< 34 m`) or a defuse is active, and actors outside `safeDistance` freely hunt exit frags, scavenge weapons/kits, or reposition (`planLiveBombEscape` capped to 6 candidates; `lateBombFree` capped to 5).
- **0-light C4 explosion & audio (`fpsFireRendering.ts`, `fpsLiveViewer.ts`, `fpsBroadcastAudio.ts`).** `LiveC4ExplosionEffect` (`kind: 'c4'`, `endsAt: time + 4.4`) renders fireball mushroom plume, flash core, dual shockwave rings, and crater in `<= 3` meshes with **0 scene lights** and `LIVE_GROUND_ALPHA_INDEX`; paired with viewer camera shake, HUD blast flash, and layered `playBombExplode()` audio.
- **CS2 spray, crosshair & cleanup (`fpsLiveGunplay.ts`, `fpsLiveHumanControl.ts`, `fpsViewmodelPose.ts`, `FpsLiveBroadcast.tsx`, `fpsLiveWeapons.ts`).** Added `0.85x` crouch recoil tightening, `liveSprayDelta` / `liveViewPunchScale` camera kick, synchronized viewmodel kick (`--- Shots ---`), 4-pip dynamic Follow-Recoil crosshair (`spreadEstimate`), 64-cap wall bullet-hole decals/sparks, and removed unused `liveWeaponRecoilKick` / `advanceLiveRecoil`.
- **Verified.** Post-final-edit builds (`tsc -b`, `dist-worker/fps-engine.mjs`, `npm run build`) pass; `35/35` pass in `src/fpsBombFreedomAndSpray20261130.test.mjs` + `fpsBridgeBombAndBuy` + `fpsProDemoCalibration20261129` + `fpsFreeMovementPlaybookComms20261130`; Fontessa audits (`seeds=101,202`, `rounds=8`: `43.8%` T win, `25.0%` T traded, `0%` team flash, `20%` flash achieved, `0` stuck, `9.8%` T still, `1.86 ms` step p50 with external node load).

## Free movement, vaultable railings, ideal playbook rewards, pro evaluator & team comms (2026-11-30)

Read [the record](docs/fps-free-movement-playbook-comms-evaluator-20261130.md) before changing `isVaultableRailing()` / `actorSolids()` railing clearance, `smoothPath()` / `consumePath()` any-angle smoothing, `fpsLivePlaybookExecution.ts`, `fpsLiveProEvaluator.ts`, `fpsLiveComms.ts`, `preAim()` focus caching, or self/ally flash safety guards in `throwUtility()`.

- **Vaultable railings & any-angle nav flow (`fpsLiveMap.ts`, `fpsLiveSimulation.ts`).** `LIVE_MAX_RAIL_VAULT_STEP = 0.92` and `isVaultableRailing(wall, floor)` allow bots (`"Vaulting railing"`) and human players (`railVaultActive = p.jump && (p.crouch || p.airCrouchTuck || p.jumpY >= floorHere + .24)`) to jump over low interior parapets/sills while keeping outer boundary walls, deep river water (`riverWater(moved)`), and under-bridge ceilings (`refFloor` check on `w.baseY`) blocked. `smoothPath()` relaxes non-stair street triplets (with `relax = false` during `findPathsFrom()` candidate scoring) and `consumePath()` cuts clear corners (`dNext < 1.8`, throttled every 3 ticks). `momentumJumpSafe` gates route hops on `turnDot > 0.65` and clear landings.
- **Humanized holds & stealth (`fpsLiveSimulation.ts`).** `microShiftGoal()` gently shifts off static anchor points while preserving unexposed cover (`!anchorExposed -> !sightline(cand, watch)`); `learnedContactMotion()` closes early after `>= 0.85 s` once blocked lanes clear (`> 1.75 m`); `shouldCreep()` drops silence during local firefights (`lastShot < 1.6 s && < 12 m`); `preAim()` caches `aimFocus` queries and avoids close wall stare-ins.
- **Playbooks, Pro Evaluator & Comms (`fpsLivePlaybookExecution.ts`, `fpsLiveProEvaluator.ts`, `fpsLiveComms.ts`, `FpsLiveBroadcast.tsx`).** IGL playbooks remain soft blueprints (`chooseFpsPlay` priors + `priorBonus`) rewarded on execution fidelity while preserving strict `version: 1` `loadFpsTeamPlaybook` serialization. `fpsLiveProEvaluator.ts` reviews per-player crosshair placement, counter-strafing, isolation, trades, utility, and objectives, nudging `mentalState.setback` without forcing scripted rules. `fpsLiveComms.ts` drives 3-stage freeze huddles, cooldown-gated mid-round proposals/flash requests (`flashPopSpot` + `exposure === 0` + `< 2.6 m` self-flash guard), and post-round reviews (`5` items `< 20 s` per team in HUD).
- **Verified.** `npx tsc -b`, `dist-worker/fps-engine.mjs`, and `npm run build` pass; `328/331` pass across `31` targeted FPS/Fontessa/human-control/playbook test files (only `3` pre-existing calibration-mismatch assertions fail in `fpsLiveCombatDecisions.test.mjs:72`, `fpsRoleInteraction20261117.test.mjs:103`, and `fpsLiveTactics.test.mjs:432`); Fontessa serial audits (`31.3%` T win, `0%` team flash, `1` stuck `0.1 s`, `10.8%` T still, `1.15 ms` step p50, `19.7%/11.1%` T/CT traded).

## Lag, gun bodies, the carried device and the post-round clock (2026-12-01)

Read [the record](docs/fps-lag-and-open-items-20261201.md) before changing sculpting, weapon caches or prewarming, `skipHiddenMeshes`, HUD rendering, gun bodies, the device's hold, post-round clocks or the match worker's concurrency.

- **Cause.** Weapons sculpted during play (120-230 ms each), hidden meshes readied every frame (1,584 growing to 2,735), HUD re-renders, and a match worker running 12 matches in a 2-CPU container.
- **Measured** (production builds, alternated). Fontessa 68 to 97 fps, stalled time 4.7 to 0.8 s in 30 s. Spillway 98 to 119 fps, 2.3 to 0.3 s. Worst task 309 to 83 ms.
- **Keep these rules.** A `sculptParts` key names everything `make` reads. Baked arrays are never written to. HUD pieces compare what they show (`scoreboardShows`, `BROADCAST_CARD_FIELDS`).
- **Post-round.** `weaponReady` and reloads always count down. The worker bundle is rebuilt; `STALLED` stays for recorded matches.
- **Worker.** `worker_capacity.py` sets the default number of matches from the container's limits, from the next image rebuild.
- **Docker shares the machine with the game.** `match-worker` runs one match on one processor without swap (same frozen image), and Vite polls only what the app loads, every 2 s. Keep both (`dockerDevLoad20261201.test.mjs`).
- **Dropped.** A simulation thread: quiet, 0.1-0.2% of steps exceed 16 ms. A geometry-index speed-up with identical results: it saved about 1% of a frame.
- **Open.** The worker's limit was not yet run in Docker; it needs the command in the record.

## CS2-style first-person view and weapon switching (2026-11-30)

Read [the record](docs/fps-viewmodel-framing-and-switching-20261130.md) before changing first-person framing, reloads, throws, the bolt, pump or slide, or weapon switching.

- **Owner decisions.** Guns are held as in the owner's CS2 screenshots. Long guns may hide their trigger below the screen; handguns show it. Switching animations are first person only.
- **`fpsViewmodelPose.ts`** holds `FRAMING` and `poseViewmodel`, the only code that moves the first-person arms and weapon. **`fpsViewmodelSwitch.ts`** holds the put-away, every draw and their clock.
- **Clock.** Draws follow the simulation's `weaponReady` and end in the frame the weapon can be used. Never lengthen one past it.
- **Nothing unseen.** Cuts, rewinds and new rounds play no put-away; dropped, planted and thrown items are not put away.
- **Moving parts** (`moving`) exist in first person only. Carried weapons stay within four draws.
- **Open.** None; the open items were done on 2026-12-01 (section above). Frame times: no measurable change.

## Straight arms and visible triggers, fire, smoke in every view, AUTO's third person (2026-11-30)

Read [the record](docs/fps-hands-fire-smoke-auto-20261130.md) before changing first-person arms, grips, triggers, magazines or bob, fire, molotov and incendiary visuals, smoke rendering, or AUTO's choice of view.

- **Owner decisions.** Straight arms, no watch, a visible trigger (now handguns only; see the section above), a small bob, realistic fire, AUTO using third person.
- **Hands.** `solveViewmodelHand` places a hand by where its fingers point and its palm faces; the forearm follows, so never place an elbow. Wrists bend at most 25°. `weaponHandling` is the one source for grips and triggers. `buildWeaponMagazine` makes the magazine the gun wears and the hand carries. Carried weapons stay within four draws.
- **Fire (`fpsFireRendering.ts`).** Two draws a fire, driven by the match clock. It adds no scene light, because Spillway is at the light limit. Flames are drawn exactly where the simulation burns.
- **Smoke.** Lobes and optical depth stay those of the bots' sight tests. Cameras come from `bindVolumeCamera`; `LiveVolumeDepth` ends smoke softly at surfaces (0.6–1.0 ms, only while smoke is in view). Marks, water and glass draw before smoke (`LIVE_GROUND_ALPHA_INDEX`), a depth-only core hides effects behind it, and `clearNear` lets a trailing camera see its player.
- **AUTO.** `chooseDirectorPlayerView`: third person for quiet play where the chase camera has room, first person from before a fight. It was 0–1% third person in live play and is now 34% (Fontessa) and 37% (Spillway).
- **Open.** Fire damage ignores walls and floors (a simulation rule, left alone).

## Fontessa bridge traversal, mid-round coordination & utility accuracy (2026-11-30, latest)

Read [the record](docs/fps-fontessa-midround-bridge-and-utility-20261130.md) before changing `street <-> canal` terrain transitions in `applyMotion()`, carrier/escort logic, `rotate`/`reinforce` durations, CT `soleSiteGuard`, `continue` urgency decay, `readPath()` multi-elevation checks, or post-plant/mid-round flash safety.

- **Fontessa 2nd bridge (`fpsLiveSimulation.ts`).** `applyMotion()` now handles smooth `street -> canal` and `canal -> street` level transitions within `LIVE_STEP_HEIGHT` (plus `smoothLevelStep` check against `levelAllowed` / `!riverWater`) so human players and bots cleanly traverse `bridge[1]` and `bridge[3]` without invisible walls while deep river water remains blocked.
- **Mid-round T & CT conflicts (`fpsLiveSimulation.ts`, `fpsLiveOpportunities.ts`).** `refreshRoundDuties()` / `decide()` skip carrier isolation with `<= 2` alive or on active `rotate`, screen escorts ahead (`4.2 m` toward `primary`), scale `rotate`/`reinforce` durations (`8–18 s` from `travelSeconds`), clear responder `territoryTask` / `flankTiming`, guard the sole opposite-site anchor (`soleSiteGuard`), decay `continue` below `65 s`, trim exhausted-probe hold to `1.2 s`, and exclude `entry`'s paired trader from secondary execute burns.
- **Utility accuracy & safety (`fpsUtilityBrain.ts`, `fpsLiveSimulation.ts`).** `readPath()` uses `slopeFloor` vs `localFloor`; `throwUtility()` rejects long `> 12 m` `under-overhang` arcs and non-remembered non-`over-cover` HEs above `heFuse + 0.24 s`; mid-round & retake flashes enforce `exposure === 0` (`!recentPostFlash`), `concealedFlash`, and `!tradeContext`.
- **Verified.** `248/250` tests pass across `28` targeted FPS, human-control, formation, and round-responsibility test files (including `fpsFontessaMidroundAndBridge20261130.test.mjs`, `fpsUtilityAccuracyAndLayering20261129.test.mjs`, `fpsRoundResponsibilities.test.mjs`, and `fpsLiveFormationDependencies.test.mjs`; `2` pre-existing assertions fail in `fpsLiveCombatDecisions.test.mjs:78` and `fpsRoleInteraction20261117.test.mjs:109`); `tsc -b`, worker bundle, and `npm run build` pass; Fontessa (`43.8%` T win, T/CT traded `11.9%/9.6%`, `0%` team flash, `smoke 88.9% / 2.159 m`, `incendiary 100% / 0.384 m`, `he 100% / 1.735 m`, `0` stuck episodes, `10.1%` T still, `0.7 ms` step p50).

## Planted-foot walking, first-person arms, weapons and bob (2026-11-30)

Read [the record](docs/fps-walk-and-viewmodel-20261130.md) before changing operative gait, leg placement, first-person arms or motion, or weapon meshes.

- **Owner decision.** The owner asked for a strong first-person bob, then (2026-11-30) found it overdramatic: it is now about 40% of that. It replaces the 2026-11-10 removal of weapon sway for the arms and weapon only. The camera and crosshair never move with it.
- **Walking.** `fpsOperativeGait.ts` is the one gait, shared by the clip generator, the rig and the bob. A planted foot is fixed in the world until it lifts; do not drive grounded legs from clips. On real match movement, planted feet slide 0.006 m/s (was 1.4–1.6).
- **First person.** `fpsMeshSculpt.ts` (kit), `fpsViewmodelArms.ts` (arms and holds), `fpsWeaponDetail.ts` (weapons, shared with the world), `stepViewmodelMotion` (bob, takes the operative's own foot phase).
- **Draw calls.** Carried weapons stay within four (tested). Untinted pieces carry no vertex colours, so they batch.
- **glTF loads.** Babylon's loader raises every material's light limit to the scene's light count. On Spillway that stopped all weapon materials compiling. Any load must restore the limits (`restoreLightLimits`).

## Pro CS2 demo calibration (2026-11-29)

Read [the record](docs/fps-pro-demo-calibration-20261129.md) before changing live-duel trade wakeups, paired-trader catch-up thresholds, thru-smoke burst budgets, utility cooldowns or concealed mid-round HE/molotov follow-ups, rifle burst/sustain caps, micro-adjustment pitch scaling, or map-agnostic opening knife windows.

- **Trade & smoke discipline (`fpsLiveSimulation.ts`).** `damage()` wakes unlinked attacking teammates within `< 12 m` alongside `tradeFor` partners; `shouldCreep()` sprints when `> 5.0 m` behind a moving entry; `tryInformationFire()` uses `0.15` `smokeSpam` threshold on `< 1.8 s` sight/gunfire intel, `3`-round rifle bursts, `8`-shot budget, and `0.38 s` burst pause.
- **Utility cadence & concealment guards (`fpsLiveSimulation.ts`).** `releaseUtilityPreparation` uses `4.5 s` live / `2.4 s` post-plant cooldowns (`0.9 s` execute chaining); `useInformationUtility` allows `4..14 s` CT home-choke molotovs only on lawful `< 2.2 s` choke intel (never blind `earlyAggression`), places `8..20 m` mid-round HE/molotov follow-ups **after** `Finish lit enemy` / pop-flash checks, and gates them on `concealedFromContact` (`!sightline || liveSmokeOccludes`); `recentTeamEntryFlash` lockout is `3.2 s`.
- **Gunplay & rollout (`fpsLiveSimulation.ts`, `fpsLiveGunplay.ts`).** Rifle `burst` fires `3` rounds `<= 28 m` (`2` `> 28 m`, `0.19 s` reset) and `sustain` caps at `5..11` shots; `stepLiveManualAim` scales micro-adjustment pitch noise by `0.60`; `safeOpeningKnife` uses map-agnostic `spawnDir` up to `6.8 s` for non-entry/non-sniper roles (`4.5 s` otherwise) when `!nearChoke` and `!isContestingPair`.
- **Verified.** 17-file FPS suite (`147/147` pass), worker bundle & repo `npm run build` pass; Fontessa (`37.5%` T win, T/CT traded `16.1%/20.4%`, `3` whiffs, `45.8%` rifle hit / `24.9%` HS, `12.0%` T still, `0.75 ms` step p50; `2` brief `0.4 s` bumps at `B apartments stairs`), Spillway (`56.3%` T win, `21.1%` T traded, `0` stuck, `17` whiffs, `0%` team flash, `12.6%` T still, `0.56 ms` step p50).

## CT & T model polish: hands, twist, sculpt (2026-11-29)

Read [the record](docs/fps-operative-model-polish-20261129.md) before changing operative geometry, the arm solver, weapon holds or the carried grenades.

- **Generator.** Kit is laid on parametric body surfaces with sunk edges and placed by arc length. Do not go back to intersecting superellipsoids. `smoothstep` accepts falling ramps; foot and knee weights depend on it. Occlusion is baked into vertex colours.
- **Rig.** The palm, not the wrist, meets a grip target. Targets are in the aim frame and `torsoTwist` turns the upper body. `CARRY_SOCKETS` must match `buildGrenadePouches`.
- **Budget.** 4 draw calls and 2 shadow casters per operative; under 14,000 vertices (tested).
- **Measured.** Palms within 15 mm of the grip for every weapon (were 43–401 mm at the wrist). Frame times unchanged.
- **Open.** One look per side. (The sliding feet, old first-person arms and Spillway shader errors are fixed; see the 2026-11-30 section.)

## Squad visual direction (2026-11-29)

The owner requested a cleaner Squad appearance. Use a compact team-summary row, flat neutral player cards, restrained selection outlines and simple save controls. The Squad card styles live in `squad-roster.css`, scoped to `.squad-desk`, and the tactical editor's visual adjustments are scoped to `#tactical-system`. Read [the cleanup record](docs/agent-handoff.md#squad-visual-cleanup-29-november-2026) before restyling this module. Keep manager interactions and the 1–10 display scale consistent with their existing contracts.

## Hexafrags manager-facing frontend rebrand (2026-11-29)

The owner approved **Hexafrags** as the public frontend product name, with the existing hexagonal H and Esports Club Manager descriptor. The shared mark lives in `EsportsClash.Web/src/components/HexafragsBrand.tsx`. Read [the rebrand and frontend review](docs/agent-handoff.md#hexafrags-manager-facing-frontend-rebrand-29-november-2026) for scope, verification and proposals. Treat browser storage keys, custom events, import/export format IDs and backend record identifiers as compatibility contracts. The owner scoped this work to manager-facing frontend screens.

## Human-like movement, emergent trading, clutch isolation & active saving (2026-11-29)

Read [the record](docs/fps-human-movement-and-decisions-20261129.md) before changing peek movement profiles, spawn-timed opening peeks, `baitSwitch` crossfires, contact double-swings, `selectClutchIsolationPoint`, `openingDefenseAssignment`, or active saving.

- **Movement & peek footwork (`fpsLiveMovement.ts`, `fpsLiveSimulation.ts`).** `livePeekMovementProfile`, `pickClearSidestepDirection`, `liveCornerTurnSpeed`, dynamic `map.clearAngles(p, lookAhead)` (only when `p.path.length` and `p.cleared.size < 14`), wall-aware sidesteps without separation forces, and 4+-whiff statue-spray breaks.
- **Tactical trading, clutch isolation & opening holds (`fpsLiveSimulation.ts`, `fpsLivePlanning.ts`, `fpsLiveOpportunities.ts`, `fpsLiveExecuteOpportunity.ts`).** Spawn-timed opening peeks require `bomb.status === 'carried'` and no ally planting (`a.bomb && a.channel > 0`) so plant cover is never suppressed; `openingDefenseAssignment` keeps `CT_ANCHOR_B` gallery hold enabled across dynamic/static modes while capping dynamic holds at `8 s`; contact double-swings and `baitSwitch` crossfires commit directly (`p.peek = undefined`) without bounce-back delays; `selectClutchIsolationPoint` isolates threats to `<= 1` sightline in 1vX clutches; `readyConvert` and `partial`/`fast` executes speed up site conversions.
- **Broadcast & audit fixes (`FpsLiveBroadcast.tsx`, `fpsVisualCollisionAudit.ts`).** Restored `🔊 DEFUSE SOUND ALERT` + radar acoustic ring on planted C4 defuses, and wrapped `visualMeshFilter = (mesh: AbstractMesh) => isHardVisual(mesh.name)`.

## 7-track FPS engine, 3D rigged operatives, Spillway diorama & tactical polish (2026-11-22)

Read the records ([gunplay](docs/fps-gunplay-upgrade-20261122.md), [model movement](docs/fps-model-movement-20261122.md), [human AI decisions](docs/fps-human-ai-decisions-20261122.md), [3D rigged models](docs/fps-rigged-operative-models-20261122.md), [Spillway 3D diorama](docs/fps-spillway-diorama-upgrade-20261122.md), [movement state-interactions & anti-hesitation](docs/fps-movement-interactions-and-anti-hesitation-20261122.md), [audible reload & anti-ninja defuse](docs/fps-audible-reload-and-anti-ninja-defuse-20261122.md)) before changing ballistics, movement physics, crouch stamina, operative rigging, Spillway scenery, reload/defuse audio, or post-plant AI.

- **Gunplay & ballistics (`fpsLiveGunplay.ts`, `fpsLiveMovement.ts`, `fpsLiveWeapons.ts`).** CS-style bullet tagging (`LIVE_TAG_MIN_SCALE = 0.38`, decaying over `0.32–0.42 s` by caliber and victim armor); 5 distinct weapon spray patterns (`AK_PATTERN`, `M4A1S_PATTERN`, `BUDGET_T_PATTERN`, `SMG_PATTERN`, `NEGEV_PATTERN` converging into a suppressive beam on shots 8+); mid-draw cover evasion; precision pistol head discipline.
- **Model movement & CS2 footwork (`fpsOperativeMotion.ts`, `fpsLiveMovement.ts`).** Upper/lower body yaw separation (`feetYaw` / `torsoTwist` up to `0.58 rad`, turn-in-place knee lift, `< 15 mm` two-handed weapon IK); refresh-rate-independent velocity inertia & slope stride adaptation (`stepOperativeVelocityInertia`); burst-strafe duel footwork (`planLiveDuelStrafe`); static corner-tangent steering (`steerAroundStaticCorner`).
- **Movement state-interaction matrix & CS crouch stamina (`fpsLiveMovement.ts`, `fpsLiveSimulation.ts`).** 8 explicit state-interaction rules (`LIVE_MOVEMENT_INTERACTION_RULES`): airborne momentum lock (`clampAirborneWishVelocity` prevents mid-air direction reversal), airborne crouch leg-tuck (`+0.18 m` bottom clearance without altering horizontal flight), landing compression & bunny-hop prevention (`0.72x` speed damping, `0.14–0.22 s` jump lockout), CS crouch fatigue (`+0.34`/toggle, `0.45/s` decay, re-crouch cooldown `0.22 + 0.38 * fatigue` s, speed down to `0.55x`, `1.72 m` overhead headroom check), scope/jump break, channel lock, reload move cap (`3.3 m/s`), and utility lineup vector lock.
- **Anti-hesitation & human AI decisions (`fpsLiveSimulation.ts`, `fpsLivePlanning.ts`, `fpsUtilityBrain.ts`, `fpsLiveOpportunities.ts`).** Removed call-acknowledgment freeze and full-stop angle-clearing freeze (now moving slice-clears at `LIVE_WALK_SPEED`); trimmed caller `planAssessmentDelay` by ~65% and execute post-utility wait (`1.2 -> 0.55 s`); T/CT trade-pair refrag spacing; cooked/bounced HE fuse timing; lit-target callouts; low-HP survival commitment (no prolonged cover freeze); anti-repeat `recentDeathSpots` off-angle memory; post-plant `< 10 s` clock discipline.
- **Audible reload, defuse sound indicator & T anti-ninja response (`fpsLiveSimulation.ts`, `fpsLiveViewer.ts`, `FpsLiveBroadcast.tsx`).** Removed silent reload (`beginReload` always emits `{ kind: 'reload' }` and `hear(p, 17, 'reload')`); `announceDefuseStart` stamps `bomb.defuseStartedAt` / `bomb.defusing`, alerts Ts within hearing range (`<= 28 m` sight, `<= 22 m` walls/smoke), renders 3D expanding acoustic torus rings (`#38bdf8` / `#facc15`) in the viewer plus a `🔊 DEFUSE SOUND ALERT` HUD badge and radar ring; Ts counter smoked ninja defuses with 15–25 round bomb-footprint sprays (`tryInformationFire`) or close-range knife rushes (`shouldMeleeBombDefuse` / `strikeKnife`).
- **3D bone-rigged CT & T models (`fpsOperativeRig.ts`, `public/models/fps-operatives/*.glb`).** Binary glTF 2.0 assets with a 22-bone skeleton aligned to `LIVE_HITBOX`, smooth continuous skinning, 15 baked animation clips, runtime `OperativeRigLibrary`, and Verlet ragdoll driver.
- **Spillway 3D isometric diorama (`fpsSpillwayDiorama.ts`, `fpsSpillwayArchitecture.ts`, `fpsSpillwayProps.ts`, `fpsSpillwayScenery.ts`).** Sculpted cutaway diorama island down to `y = -6.2 m` against `#424447` studio backdrop, SW rock cliff, curved park pathways with fountain plaza, municipal asphalt roadway with bus shelter, recessed canal basin with whitewater foam and arch bridges, multi-level Central Connector with graffiti murals, Bombsite B Control Building with 2nd-floor observation deck, isometric overview camera (~38° tilt) and `Clean Environment (Hide Players)` HUD toggle.

## Live broadcast lag: draw calls, shadow pass, HUD re-renders (2026-11-22)

Read [the record](docs/fps-render-lag-20261122.md) before changing static batching, operative or equipment meshes in the viewer, the sun's shadows, or the broadcast HUD's player cards.

- **Cause.** Rendering, not the simulation: about 1,000–1,650 draw calls a frame, a shadow pass that redrew 466 static casters and re-fitted the sun's frustum to all 586 casters every frame, and (on the dev server) HUD re-renders costing 40–50 ms about five times a second.
- **Measured** (60 s broadcast, this machine). Render CPU p50 12.2 → 4.5 ms; draw calls p50 938 → 316; frames over 33 ms 38 → 2. Dev-server page p95 54 → 21 ms (frames over 50 ms 304 → 2).
- **Keep these rules.**
  - Static meshes batch by `liveTintSignature` (everything but diffuse colour); `LiveDiffuseTintPlugin` applies each piece's colour before the lighting clamp. Do not switch to plain vertex colours; they darken sunlit faces.
  - Never batch a mesh that has children (sign lettering is parented to its board).
  - Operatives compact per pivot with limbs and kit kept apart; only limbs cast shadows. The magazine, grenade pouches, pistol slide, pull ring and muzzle socket stay separate.
  - The sun's shadow frustum is fitted once per map to caster vertices (`fitSunShadowFrustum`); `autoUpdateExtends` stays off.
  - Add any new field the player card shows to `BROADCAST_CARD_FIELDS`. The impact table builds rows only while open.
- **Checks.** Legacy versus compacted frames are 99.99%+ pixel-identical with the same shadow frustum; new `src/fpsLiveRenderBatching20261122.test.mjs` 7/7; `npm run check:game` passes.
- **Open.** Simulation spikes (`decide()`, `siteTravelSeconds` per-cell misses, round-start smoke planning) need a behaviour-changing fix; dev-server React is still about 18% of the main thread; other GPUs unmeasured.

## CT/T movement and learned body contact (2026-11-22)

Read [the record](docs/fps-movement-and-contact-learning-20261122.md) before changing operative gait or teammate contact handling.

- Keep physical body blocking. The owner rejected forced give-way and clarified that bots should learn contact choices.
- No continuous separation forces, queue slowdown, player-id right-of-way or unconditional `trafficMotion` detour. `learnedContactMotion` starts after actual stalled movement, never ordinary following, and scores bounded choices through the movement learner.
- Contact experience is an additive optional movement-model field. Preserve earlier duel/peek learning and frozen-match behavior; no approved contact policy has been trained/promoted by this pass.
- `jumpY` is world elevation, not height above the floor. Gait uses grounded travel distance with a continuous footfall clock and blended direction, including backward movement.
- Tactical Nav is the routing graph's debug overlay. Bots already take direct clear routes and move between its lines; removing the graph requires a replacement for routing and reachability.

## Playing a player in a live exhibition (2026-11-21, latest)

Read [the record](docs/fps-exhibition-human-control-20261121.md) before changing `stepControlled`, the `human*` methods of `FpsLiveSimulation`, `fpsLiveHumanControl.ts`, `fpsHumanInput.ts`, `FpsHumanControl.tsx`, the broadcast playback delay or `setLocalView`.

- **What it is.** In a live exhibition, **Play** lets a person play any one player while the match continues; **Hand back to the bot** (or choosing another player) returns it to its bot at once. Recorded official broadcasts cannot be played.
- **Keep these rules.**
  - A played player uses the bots' code for everything but decisions: `applyMotion`, `traceShot`/`applyShotHit` (extracted from `fire`, same call order), `launchLiveGrenadeFromView`, and `completePlant` and the defuse helpers (extracted from `objective`).
  - Bot-only matches must stay identical. The 36-round polish audits on both maps matched exactly before and after this change.
  - The team never throws, funnels, assigns or waits on a person's equipment or timing (`humanControlled` guards). Defuser election counts a person only while defusing.
  - While playing, the broadcast renders one step behind the simulation instead of 0.9 s. The camera uses the browser's live look.
  - A match a person played in saves no local bot learning and sends nothing to a club lineage.

## FPS tactical opportunities: situation-driven calls (2026-11-21)

Read [the record](docs/fps-tactical-opportunities-20261121.md) before changing `callFromInformation`, `reassessTacticalOpportunity`, `updateExecute`, `attackLurkGoal` or the `fpsLiveOpportunities` / `fpsLiveExecuteOpportunity` / `fpsLiveFlankOpportunity` / `fpsLiveOpportunityLearning` modules.

- **Calls are scored, not scripted.** Every 1.25 s the caller scores contact, execute, split, rotate, probe and regroup (T), contain, reinforce, rotate and probe (CT), or retake and save (post-plant), from lawful evidence and reachable routes. The opening play and team identity are priors; caller tendencies are preferences. The legacy rule chain runs only under `diagnostics.fixedTactics` or `staticRoles`.
- **Keep these rules.**
  - A site's own defenders never count as responders to a call on that site, and the other site keeps a guard unless the device or every remaining attacker is located on the called site.
  - Orders carry `evidence`; `rotationHesitation` reads it, never the reason text.
  - A fallen site is answered before the evaluation cadence.
  - A still-wanted call is extended in place (no restarted execute, no re-acknowledgement).
  - Abandoning an execute pauses it at once; the replacement follows the caller's reassessment delay.
  - A non-lurker flank needs an engaged main group or rotation evidence.
  - `continue`, `contain` and `regroup` carry no continuity bonus or hysteresis.
  - **Regroup.** It needs losses, a scattered numbers lead, or a running regroup. It ends when the group stands together or after 8 s, and it physically gathers players at a rally point (`regroupGoal`).
  - **Anti-stack.** Three or more sighted defenders penalise hitting that site and favour rotating away.
  - **Moving the attack** needs the fixed rules' clock budget (travel + plant + buffer) and the caller's reassessment delay.
  - **No commit without the carrier.** No execute style commits while the carrier is more than 29 m from the site. Smokes in hand count against a dry `contact` take.
  - **Loitering guards** (both sides; the owner saw Ts stuck near the site). A low-HP retreat needs fresh damage or a fresh report. A dropped device gets the recoverer plus one or two guards; the rest keep playing.
  - Travel estimates use `siteTravelSeconds` (memoised static time to the site centre), not per-player route planners.
- **Measure with** `scripts/audit-live-polish.mjs` and `scripts/audit-live-opportunities.mjs`, both with and without `--fixed-tactics`, and with `scripts/trace-live-loitering.mjs`. Time steps serially; parallel audit timings are not comparable.
- **Measured** (36 rounds per arm, before side swaps). T wins are 28 → 36% on Fontessa and 36 → 36% on Spillway. Rounds are about 7 s shorter with almost no timeouts. Ts stand still less (Fontessa 23.5 → 17.7% of samples outside fights). Serial step cost is within ±9%.
- **Open.** T trades on Spillway fell (15.9 → 8.9%). Hurt players still hold cover right after fights. Side balance needs full matches.

## FPS flash discipline and polish audit (2026-11-20)

Read [the record](docs/fps-flash-discipline-and-polish-audit-20261120.md) before changing flash decisions, `prepareFlashTeam` or the flash dodge in `step()`.

- **Measure first.** `scripts/audit-live-polish.mjs` gives per-map stares, whiffs, gunplay, utility outcomes (team flashes included), trades and step cost.
- **Keep these flash rules.**
  - Recon flashes need a plausible occupant (an inferred spot, a danger spot or a hold) on the thrower's own route, and no teammate facing the pop.
  - Escape flashes need sight, damage or gunfire contact under 1.2 s old while under fire.
  - The flash call is one heard-or-missed roll; teammates within 6 m always count as warned.
  - Teammates and the thrower dodge a visible incoming flash, as enemies do.
- **Open.**
  - Saved flashes are not yet re-spent, so total enemies blinded fell.
  - Smokes land 6–7 m off target.
  - CPU spikes come from `decide()`, `updateExecute`, round-start smoke planning and the per-tick defuser election.
  - `Emergence 7` is load-sensitive.

## Dev match worker: version-5 image and migrated catalog (2026-11-20, latest)

- **Symptom.** Every `PollOnlineMatch` failed with `422 Allocation or pinned versions invalid`, and `LockClubFixture` crashed on a missing `fps-tendency-formulas-v4.json`.
- **Causes.**
  - The dev match worker ran the 2026-11-10 image, which has no version-5 support.
  - Migration `2026_11_14_000001` re-hashes the active `online_catalogs` row (`41d18be3…` → `edf4b474…`), but the worker validated against its packaged manifest.
  - The `worker`, `scheduler`, `competition-rankings` and `avatar-queue-worker` containers predated the current dev compose mounts.
- **Fix.**
  - `Dockerfile.identities` now builds `fps-engine.mjs` in its own stage and copies `infrastructure/online/active-catalog/{catalog,manifest}.json`. Produce those files with `php artisan online:export-worker-catalog` (the command verifies the hash).
  - The dev image tag is now `teamfight-online-worker:fps-live-v5-20261120`.
  - Re-export the catalog and rebuild the image whenever the active catalog changes.
- **Open (production).** The main `infrastructure/online/Dockerfile` copies the repo's `resources/game/manifest.json` (`6dc470db…`). That matches neither the migrated database catalog nor `online:install-catalog` with active matches. Decide how production should pin the catalog before deploying.

## FPS simulation polish: aim, gunplay, movement, lawful intelligence, retakes & anti-regression (2026-11-20, latest)

Read [the record](docs/fps-gameplay-gunplay-aim-polish-20261120.md) before changing manual aim, recoil/cadence, counter-strafing, enemy economy reads, map-wide territory control, stealth creeping, CS timing, retakes, or multi-map anticipation/C4 physics.

- **Aim (`fpsLiveGunplay.ts`, `fpsLiveSimulation.ts`).** Every shot remains strictly hand-moved (no snapping/head-locking). Keep `handleReactionWait` stepping `updateDuelAimAndFire` with perception anchored to `p.acquired` (never double-count reaction + manualAim delay, keeping parked-crosshair `passiveCrosshairHit` alive); never let `decide()` overwrite `p.reaction` while `p.target` is active; shift `toPitch`/`toYaw` in `applyLiveAimPunch` so settled crosshairs keep the kick; use `liveAimTargetSize(d, 'neck')` tight collar bounds so neck aim never triggers above the helmet; damp stale `velYaw`/`velPitch` on strafe reversals; clamp elevated `preAim` distance at `2.5 m` for non-route holds.
- **Gunplay & movement (`fpsLiveMovement.ts`, `fpsLiveSimulation.ts`).** Crouching down into a spray never resets `stillSince` (only standing up/moving/jumping does); CS2 crouch-walk ("crab-walk") spraying is accurate for non-snipers (`LIVE_CROUCH_SPEED`), while snipers remain strict; combat counter-strafing and `liveShotSpeedLimit` use real `moveSkill(p)` (`movementControl`), keeping uniform braking out of combat for doorway routing; rifles honor `learnedCadence` across `16–30 m` and reset spray properly after deep sprays; non-auto pistols tap-pace past `18 m` and SMGs burst past `22 m`; `safeOpeningKnife` stops at `4.5 s` and stays off for opening push pairs.
- **Tactical intelligence & multi-map (`fpsLiveEconomyRead.ts`, `fpsLiveTerritory.ts`, `fpsLiveTiming.ts`, `fpsLiveAnticipation.ts`, `fpsLiveBomb.ts`).**
  - Lawful enemy economy reads use only public scoreboard/observed weapon hints (`attackTeam === 'blue'` on reset).
  - `buildMapControlZones` derives 7 reachable zones spanning both halves on any map; `refreshTeamTerritoryZones` requires `cellClearedAt > roundLiveAt + 0.3` (never fake-clear on tick 1); `composeFreeDefenseTerritory` caps opening pushers at `<=2` (`<=1` on pistol unless `aggressivePair`); `freeFlow` pauses only for CTs in `order.responders` on `probe`/`rotate`/`reinforce`; `evaluateEmptySpaceExpansion` caps one expander per quiet lane with a live site guard.
  - `shouldCreep` sprints across safe CT half before creeping near chokes/enemy half, and `move()` never self-locks sprinting via `lastExposedAt`.
  - Retake defusers with `allies >= 2` and `defuseSlack > 10` stage briefly with rotating teammates; non-defuser CTs can `tradeSwing` during retakes; `anticipateLiveContact` and `liveC4Damage` take `this.map` (never hardcoded Fontessa globals).
- **Anti-regression & checks.**
  - New `src/fpsGunplayAimGameplayPolish20261120.test.mjs` (8/8) + `src/fpsEngineUpgrades20261119.test.mjs` (10/10) + `fpsLiveGunplay` (17/17) + `fpsOperativeHitbox` (4/4) + `fpsLiveRouting` (7/7) all pass; `tsc -b`, `npm run build` (2.96 s), and `dist-worker/fps-engine.mjs` pass.
  - Dual-map 36-round audit (seeds 101/202/303): Fontessa `55.6% T / 44.4% CT` (was `77.8% T`), TTD `811 -> 715 ms`, Rifle HS `20.0 -> 26.4%`, `SettlingMidSpray 98 -> 19`; Spillway `52.8% T / 47.2% CT`, TTD `820 -> 630 ms`, Rifle HS `14.2 -> 18.2%`, `SettlingMidSpray 133 -> 29`.
  - Coordination: 4 unrelated Fontessa geometry tests currently fail under a concurrent agent's new `FONTESSA_VISUAL_COLLIDERS` (`fpsVillageColliders.ts` / `fpsLiveMap.ts`); those visual collider files were left untouched.

## Fontessa visual and collision pass: Mercato gate, surfaces, light, landmarks, grounded smoke, drawn geometry collides (2026-11-20)

Read [the record](docs/fps-fontessa-mercato-and-detail-pass-20261120.md) before changing Fontessa scenery, surface textures, the sun or shadows, roofs, smoke shape, or any collider in `fpsVillageColliders.ts`.

- **Surfaces.** Create every textured box with `wrap: LIVE_SURFACE_BOX_WRAP`. Babylon's default layout rotates and stretches the texture on the ±x, top and bottom faces.
- **Light.** Fontessa's light balance and shadow casters live in the Fontessa branch of `fpsLiveViewer.ts`. Scenery outside the play area and sub-texel rods do not cast shadows; keep it that way, or the sun's shadow map stretches again.
- **Mercato gate.** `fpsVillageMercato.ts` holds the gate, the terrace and the cheeks of all three canal stairwells. Gate dressing must stay overhead, flush with the floor, or within the actor radius of a wall (tested).
- **Roofs.** Pitched roofs over flat cutaway slabs are tagged `cutawayRoof` and hide with the slabs.
- **Draw cost.** New props bake their colour into vertex colours (`fpsVillageTint.ts`), so they share batches.
- **Smoke.** `liveSmokeSettle` rests clouds under about 3 m radius on their floor. Bots and the renderer read the same lobes. Full-size smokes are unchanged.
- **Collision: drawn = collided.** `buildFontessaVisualColliders` adds 894 `visual-*` colliders built from the dimensions the scenery draws with (`fpsVillageLayout.ts`). Every face is within about 4 cm of the drawn surface: roofs as nested bands with ridges and chimneys, the belfry, the palazzo portico and pediment, the Mercato gate, terrace and passage timbers, and proud stone. If you move or resize a drawn piece, change its collider too, and keep `scripts/diagnose-visual-collision.mjs` at 0 shoot-throughs and 0 phantoms (a sample is tested). Only the Mercato pier bodies and the fontanella block movement. Cloth, foliage, branches, glass, signs, ironwork and thin window dressing are deliberately not collided.
- **Edits to the shared `fpsLiveMap.ts`** (the only ones this pass made there):
  1. Imports `buildFontessaVisualColliders`. `FONTESSA_MAP_DEFINITION.movementSolids` gains the colliders that block movement, and `collisionSolids` gains all of them.
  2. `bulletPenetration` is removed from `b-logs`, `west-container` and `b-coffins`.
  3. In `createLiveMapRuntime`, `sightline`, `wallIntersections` and `grenadeSightline` read candidates through `lineSolidsAt`. A line that stays below 2.4 m skips solids starting at or above 2.4 m (radial shapes are always kept). Results and their order are identical, and simulation time fell from 2.49 to 1.42 ms/step.
- **Other shared edits.**
  - `fpsLiveTerrain.ts` and `fpsLiveSimulation.ts` were not touched. In `fpsLiveBrain.ts`, only the smoke lobes and the centre of the bounding-sphere reject changed.
  - Five tests now reflect the drawn geometry, with the reasons written in them: Pro Regression 6, `fpsSpatialAwareness`, `fpsSmokeLineupIntegration`, the HE practice budget in `fpsUtilityBrain` and `fpsCanalLayout`.
- **Dev backend (fixed on request during this pass).** `/backend` returned 502.
  - The `api` and `worker` containers were recreated from the current compose files. The API ran 12 pending migrations on the local dev database.
  - `CoachDraftService::metaForm` now selects only the JSON fields it reads. The queue worker had been running out of memory.
  - The duplicate `OnlineMatch::toArray()` in another agent's uncommitted official-learning work was merged into one method that keeps every hidden field.

## Game feel: cards, tactics board, signing cards, X-style Wire, streaming Hexacast, logo and portraits (2026-11-19)

Read [the record](docs/ui-game-feel-20261119.md) before changing Squad, Transfers, The Wire, Hexacast, Supporter studio, Hexapedia articles, the logo or portraits.

- **Kit** (`src/components/game/`): `PlayerCard`, `HexRadar`, `PipMeter`, `TacticsBoard` and `positions.ts`. Use them for any player-facing screen. Rarity tiers on the 1–10 scale: Prospect, Pro, Star, Elite, Legend.
- **Fit scores.** `positionFit` mirrors the server's `recommendedAssignments` weights. Keep the two in sync, and keep fit labelled as strength only.
- **Screens.**
  - Squad: team overview, five draggable flip cards, bench upgrade ribbons, a save bar shown only when the lineup changes.
  - Tactics: a click or drag board where a taken position swaps the two players, gameplan tiles, and orders as rows.
  - Transfers: impact verdicts against your own five, deltas, a radar overlay, countdowns and quick bids, with confetti on a successful bid.
  - The Wire: X-style posts and threaded replies. The avatar and action bar bugs are fixed.
  - Hexacast: channel rail, a stage drawn from club colours, thumbnails and an HLTV-style schedule.
  - Supporter studio: membership card, tier cards, theme mock-ups, portrait studio.
  - Hexapedia: navbox, team card, player card, latest transfers.
- **Art.**
  - New `HexatrickMark` and favicon.
  - `WorldPlayerPortrait` is redrawn with the same props and override semantics. The hairstyle order is fixed by Supporter studio.
- **Checks.**
  - 605/605 tests; `vite build` passes.
  - `tsc -b` errors are only in `src/fps/fpsLiveSimulation.ts`. Six `src/fps/` files were being edited elsewhere during this pass and were not touched by it.
- **Open.**
  - Live and recorded broadcasts were verified with a mock only.
  - No touch drag and drop; tap to select instead.
  - Light themes were not rendered.
  - The HUD, Crown 2026, Competitions internals and Finances have no game-kit redesign.

## Visual polish: restrained accent, finished controls, remaining screens (2026-11-19)

Read [the record](docs/ui-visual-polish-20261119.md) before restyling anything.

- **Rule.** The accent marks actions, the current place and live state. Panel headers, tabs and filter toggles stay neutral in every theme (`index.css`, `personal-theme.css`). Hexapedia headers keep a faint tint.
- **Primitives.**
  - Radius tokens are 5 / 8 / 12 px.
  - New tokens: `--hx-accent-soft`, `--hx-focus-ring` and `--cm-surface-raised`.
  - Focus rings on buttons.
  - Styled range inputs: `--range-fill` sets the filled part.
  - Body row headers (`tbody th`) are no longer uppercase.
  - New `ui/Switch.tsx` for on/off settings.
  - Table wrappers are positioning contexts.
- **Screens.**
  - Coach and tactical system is rebuilt as per-player cards (same requests and anchors).
  - Settings and Practice moved out of `App.tsx` into `SettingsPage.tsx` and `PracticeLauncher.tsx`. Practice names who plays.
  - Staff uses `FilterBar` and secondary sign buttons.
  - Home's first-week checklist marks only the next step as primary.
  - Owner operations is collapsed.
  - Duplicate titles are removed on Finances, Supporter studio and Competitions.
  - Top bar regrouped: shortcuts, then the account.
- **Checks.**
  - The real signed-in app was rendered against a fresh scratch backend (seeded world, stub worker) in headless Chrome at 1440 px and 390 px.
  - 19 routes have no horizontal overflow at 390 px. A Squad overflow is fixed.
  - `npm run check:game` 599/599; `npm run build` passes.
- **Open.**
  - Completed and live matches were not rendered (no worker).
  - Light custom themes were not rendered.
  - Transfers, Hexacast, The Wire, Crown and the HUD changed only through tokens.
  - `Inter` is not loaded.
  - `ui-harness/` is still to be deleted.

## Workspace information architecture: grouped by what the manager is doing (2026-11-18)

Read [the record](docs/ui-information-architecture-20261118.md) before changing navigation, Home, Matches or Squad.

- **Navigation.** `components/ui/navigation.ts` (`WORKSPACE_NAV`, `activeNavKey`, `areaHeading`, `navTrail`) drives the sidebar, its active state, the breadcrumb and page headers.
  - Groups: Your club (Home, Squad, Matches, Transfers, Finances), Compete, Watch & follow, Practice, Research, Account.
  - Matches holds only the club's games: Fixtures, Scrimmages and Results (the old Match history). Routes are unchanged.
  - Below 1024 px the sidebar collapses behind a menu button.
- **Fixtures** (`components/matches/FixtureBoard.tsx`): a Next match card, then Live now, Set your orders, Locked in, Needs review and Recent results.
  - Rows name the opponent with a Home/Away tag and a plain-language state line.
  - Editing fixture orders shows a context banner.
  - Scrimmages put received invitations first, then Quick match beside Invite a club.
- **Squad** (`SquadRoster.tsx`): a readiness check (`lineupReadiness`, shared with Home), the slot picker, then the roster grouped into Starting five and Reserves, with per-player Details (personality, positions, attribute bars).
- **Home** (`ClubHome.tsx`, `components/home/HomeSections.tsx`), in priority order: Needs your attention (derived items), Next match, Club at a glance, Manager's desk, Starting five with Recent results, Around the circuit. The decorative banner and the portal grid that repeated the sidebar are removed.
- **Checks.** `npm run check:game` 592/592; `npm run build` passes. Verified in a headless-Chrome harness at 1440 px and 390 px.
- **Open.**
  - The signed-in app with a live backend was not rendered.
  - Competitions, cups, Transfers, Finances, Staff, Supporter and Settings kept their internal layouts.
  - `EsportsClash.Web/ui-harness/` must be deleted by hand.

## Shared UI layer: icon registry, search, navigation, states (2026-11-18)

Read [the record](docs/ui-shared-layer-20261118.md) before adding or restyling a screen.

- **Components** live in `src/components/ui/`: `SearchField`, `FilterBar`/`SelectField`, `SectionNav`, `PageHeader`, `EmptyState`/`ErrorState`/`ListSkeleton`, `AppIcon`, and `ui.css`. Use them; do not add bare search inputs or ad hoc loading text.
- **Icons** come from `ui/icons.ts` (`ICONS`, `NAV_SETS`). Each navigation set has a distinct icon per destination, enforced by `src/uiIcons.test.mjs`. `LabelIcon` resolves registered names exactly and returns no icon for unmatched free text (it no longer falls back to a generic one).
- **Applied to:** the app shell, Match centre tabs, squad sub-tabs, Hexapedia (three groups: Start here, Game reference, World records), the squad roster (compact identity marks), and every text search.
- **Open:** signed-in screens were verified only by typecheck and a headless-Chrome harness; other modules were not redesigned; legacy search/filter CSS is partly unused and not removed.

## Broadcast schedule: tournament streams, on-air holds, kickoff cap (2026-11-18)

Read [the record](docs/fps-broadcast-schedule-20261118.md) before changing fixture scheduling, `OnlineMatch` broadcast timing or `PollOnlineMatch`.

- **Streams.** Tournament games air one at a time per `club_fixtures.broadcast_stream`, at least `broadcast_slot_minutes` (90) apart. A round has `ceil(games / games_per_stream)` streams (8 games per stream), or the `broadcast_streams` regulation.
- **On-air hold.** A live 3D game whose earlier game on the same stream is still unsettled is held, and goes on air at that game's end plus `broadcast_break_minutes` (15). The time is stored in `online_matches.on_air_at` and decided only after the earlier game ends, so no spoiler. Held games show as `delayed`. Holds are capped at `broadcast_max_hold_minutes` (180).
- **Kickoff cap.** `kickoffs_per_hour` (300) limits fixtures per UTC clock hour. Tournaments and the scrimmage queue move to the next hour with room; friendlies and `fixtures:schedule` refuse.
- **Orders deadline.** Live fixtures lock orders 105 minutes before kickoff (`ClubFixture::ordersCloseAt`: 15 plus the 90-minute precompute; 15 on version 4), so simulation gets the full window. The scrimmage queue keeps its 15-minute lock. The club's saved default lineup plays unless a fixture has its own orders, and `DELETE /online/fixtures/{id}/orders` reverts to it.
- **Checks.** `BroadcastScheduleTest` 8/8 plus the focused suites in the record; `npm run build` passes. Migration `2026_11_18_000001` has not been run in production.

## Official matches on the live 3D engine, simulated ahead and watched as replays (2026-11-18)

Read [the record](docs/fps-official-live-engine-20261118.md) before changing match allocation, the worker, replays or official viewing.

- **Version 5.** New official allocations pin `simulation_version: 5` on a live map (`OnlineService::FPS_LIVE_MAPS`). `FPS_SIMULATION_VERSION=4` reverts to the recorded engine. Version-4 allocations and replays stay supported. `phpunit.xml` pins version 4 for the existing suites; version 5 is covered by `FpsLiveEngineTest`.
- **Engine.** `simulateOfficialLiveMatch` (`fpsOfficialLiveMatch.ts`) is deterministic and headless, with frozen learners, and returns the recorded engine's report contract plus:
  - `engine: 'live-3d'`
  - `behaviorSummary` (aggregated observed decisions; keep it aggregated, as per-observation events made 10 MB reports)
  - `roundSnapshots` (positions only)
  - `broadcastSeconds`

  Team-kills and bomb deaths are `player_eliminated`, not kills. No private identity state in reports or replays.
- **Replays.** `fpsLiveReplay.ts`: 10 frames per second, public keyframes plus deltas, 10-second gzipped chunks, a provisional header after every chunk. Tendencies appear only as 1–10 levels. `FpsLiveReplaySource` drives `FpsLiveBroadcast` through its `replay` prop. Exhibitions still simulate in the browser.
- **Timing.**
  - Simulation starts `FPS_PRECOMPUTE_MINUTES` (90) before kickoff.
  - The match becomes `running` at kickoff and settles only at `kickoff + broadcastSeconds`.
  - `/online/matches/{id}/live-replay[/{chunk}]` serves only whole chunks that have aired, and hides the match length until it ends.
- **Workers.**
  - `ONLINE_MAX_MATCHES` matches at a time per worker (default: what the container's limits allow), with a local queue (`202 queued`).
  - Each match process has a heap cap (`ONLINE_MATCH_HEAP_MB`) and loads the prebuilt engine bundle (`scripts/build-worker-engine.mjs`).
  - `ONLINE_WORKER_URLS` routes matches by id across machines.
  - `/health` reports capacity, and each match logs its CPU seconds and peak memory.
- **Retention** (record section "Replay retention"). `replay_retention.py`, swept by `server.py` at startup and every `ONLINE_REPLAY_SWEEP_MINUTES` (60), removes only `replay/` of finished version-5 matches whose broadcast ended more than `ONLINE_REPLAY_RETENTION_DAYS` (30; `0` keeps forever) ago, leaving `state.json`/`allocation.json` and a `replay-expired.json` marker. Age counts from the end of airing (`state.completed_at` or the final header, and kickoff + `broadcastSeconds`), never from a provisional header. Running, queued, unfinished, on-air and version-4 matches are never touched. Low-disk guard `ONLINE_REPLAY_MIN_FREE_GB` (2; `0` off) removes the oldest aired replays first, never within an hour of airing. `/health` reports `replays`. Laravel answers `410` (`replay_expired`, or `replay_missing` for a settled match the worker lacks); the frontend shows "Replay no longer available" with the result and report kept.
- **Checks.**
  - `npm run check:game`: 569/569; `npm run build` passes.
  - Backend focused suites: 108/108.
  - Results are deterministic across processes and between the bundle and the sources.
  - Load test (`scripts/load-test-match-worker.mjs`): about 212 CPU-seconds per match under full load; about 40 hardware threads for 1,000 kickoffs simulated in 90 minutes; about 5.4 MB of replay per match.
- **Open.**
  - Replay storage: the owner chose the worker's disk for now; object storage plus a CDN is not built.
  - Production cores are the owner's decision.
  - The Docker image was not built; nothing was deployed or migrated.
  - No end-to-end fixture run through Laravel's queue.
  - The official broadcast view was not reviewed in a browser.

## Round responsibilities: dynamic jobs on top of fixed roster positions (2026-11-17)

Read [the record](docs/fps-round-responsibilities-20261117.md) before any role, IGL or decision-making work.

- **Positions vs jobs.** Manager-assigned positions and `role` (the IGL authority and the buy bridge) stay fixed for the match. Round jobs (`entry`, `trade`, `support`, `lurker`, `anchor`, `sniper`) come from `assignFpsRoundDuties` (`fpsRoundResponsibilities.ts`) for the whole team at once. Live code reads `duty(p)`, never `p.role`, for round jobs.
- **Inputs.** The roster prior, the player's own tendencies (floor 0.35), the caller's leadership tendencies, lawful team state (HP, weapon, grenades, bomb, distance) and continuity. Attributes are read only through the caller's strength exploitation, and never gate a job. The allocator is deterministic and uses no random stream.
- **Handovers.** Jobs re-elect about once a second and at once after a death. A changed job is a communicated handover with a delay. A single-holder job releases the old holder in the same call. Freeze time is always elected as an opening. The carrier is never the entry while a healthy rifler is available.
- **Interaction, by positioning and timing only.** A paired trader for the entry; the entry briefly holds for the trade; the best-placed teammate with a flash supports the entry, whatever that player's job; an escort for an isolated carrier; an anchor fallback when outnumbered (never during a visible duel); anchor depth from tendencies.
- **Other surfaces.** The recorded 2D engine uses the same allocator. Snapshot `duty`/`dutyReason` feed the broadcast focus card. `diagnostics.staticRoles` is a headless ablation. Diagnostics: `scripts/diagnose-role-duties.mjs`.
- **Continuation and forks** (record sections 11–12):
  - Trades: the paired trader has first claim, a second responder commits, and trade swings onto the lawfully called position happen only after the call lands. The follow point is chosen for a line onto the entry's view.
  - CT setups come from positions (`ctSlot`), not roster order. CT_ROTATOR rotates first.
  - One lost anchor gets a measured response; orders carry `firm`.
  - Rotator hesitation and lane contact (`rotationHesitation`, `laneContact`).
  - Duty-aware action scoring (`dutyActionBias`).
  - Fixes: a vault no longer wedges a player in the Mid window frame, and a player killed mid-vault is settled on the landing. Re-issued rotations keep their call time and acknowledge the order.
- **Whole-system review.**
  - The top-bar Sound button was removed (Settings keeps master sound and music).
  - Scouting and World Desk entry points on Club home and in the sidebar; a guide chapter on roles and round jobs.
  - Bulk-primed Hexapedia directories and tournaments, memoised identity readiness, cached search, a guarded index migration (`2026_11_17_000003`, not run in production), and no polling from hidden tabs.
- **Checks.**
  - `npm run check:game`: 564/564; `npm run build` passes.
  - Backend focused suites: 80/80.
  - Pooled T win rate 0.65 dynamic against 0.63 static (noise).
  - Deaths traded within 3 s: 9.3% against 8.1% on Fontessa, 7.6% against 6.2% on Spillway.
  - Benchmark p99 is 9–14 ms.
- **Open issues.**
  - Trades are now limited by duels (reaction wait, then killer re-positioning).
  - Hesitation rarely fires, because almost all CT calls are firm. It needs ambiguous T play.
  - Unindexed player text search, per-club record table, timers while the WebSocket is connected, and 1–10-only API values (all recommended in the record).
  - Signed-in screens not rendered; the full backend suite was not run.
  - No production migration or deployment; GPU not measured.

## Duels, calculated smokes, handoffs, post-round fights, rotations, Mid door/bridge, director, utility purposes (2026-11-17)

Read [the record](docs/fps-live-corrections-20261117.md) and [the adopted utility-purpose reference](docs/fps-utility-purposes-20261117.md).

- **Duels.** Players take a duel they can see before thinking about cover. Do not restore cover moves without a trade, or the 0.3 s peek-back.
- **Smokes.** Smokes come from `fpsSmokePlanner.ts` each round (`roundSmokes`). Do not read `authoredSmokeLineups` in live decisions; it is a test fixture only.
- **Handoffs.** Items pass by physical handoff (`beginHandoff`/`stepHandoff`); drop flights use real `at`/`airUntil`.
- **Snipers** need a short scoped dwell (`scopedAt`).
- **After the round**, players fight until the next round (learners are not fed it).
- **CT** rotate on a lawful fallen-site call.
- **Mid building** has a normal door and window, and the gap beside the bridge's right stair is closed.
- **Director** adds clutch focus, a wall-view penalty, the bomb finale and a minimum shot length.
- **Utility purpose.** Every throw carries an objective, a primary purpose and secondary purposes, and an outcome is judged afterwards. It is decision-side only.
- **Forks.** Forks made planning commitments (no route re-rolls) and the rounded operative model with inventory-driven grenade pouches.
- **Checks.** `npm run check:game`: 521/521.
- **Open issues**:
  - Isolated 50–70 ms `decide()` spikes; cause not found.
  - Flashes rarely achieve their purpose.
  - GPU and live-browser review not done.

## Evolving meta: lineages, playbooks, auto-promotion, real matches; lag and post-plant fixes (2026-11-17, later)

Read [the record](docs/fps-evolving-meta-20261117.md). Learned state is never deleted: append-only Laravel lineage store (`fps_team_lineages`/`fps_model_versions`/`fps_lineage_events`, trigger-enforced), append-only `models/registry.json` (overrides `active.json`), worker `model_versions` + quarantine, utility-brain consolidation tiers (archive/aggregates) instead of eviction, IndexedDB browser cache with quarantine and experiment slots. `engineHash` is provenance only; incompatible learners are archived then forked. Two worker lineages co-evolve (`worker:main`/`worker:rival`). Archetypes/setups are data-driven seed plays (`fpsLivePlays.ts`, parity trace `scripts/trace-live-fps.mjs` identical); team playbooks (`fpsLivePlaybook.ts`) do Thompson choice, bounded innovation, per-opponent counters and lawful opponent models (decision-only). Coordinator auto-promotes after screening, four ablations and a league, monitors and auto-rolls back; owner controls are `registry.mjs pause|resume|rollback`. Club real-match experience: `POST /fps/lineages/club:{id}/experience` (own club, lawful fields only). Worker jobs resolve on child `close` (not `exit`). Route planning uses one-origin `findPathsFrom`; planters leave the device after planting. The T-side bias (63-67% at the last commit; manual aim adds ~6-7 points) is unexplained. No browser review this pass; GPU unmeasured.

## Aim paths, all-grenade utility brain, server utility learning, 1-10 scouting scale (2026-11-17)

Read [the record](docs/fps-aim-utility-server-scale10-20261117.md). Every shot comes from the manual crosshair (no snapped views); AWP/Scout flick without spray; spray index survives target changes. All grenades are calculated and learned by `fpsUtilityBrain.ts` (no solver in live throws). Utility brain travels in learning reports/bundles (optional, bounded). Scouting shows only whole 1-10 levels with labels (`fpsScale10.ts` mirrored in PHP); never raw 0-100 or DNA. Consistency is a hidden noise-only trait. Fontessa HUD/props/operatives were reviewed in headless Chrome screenshots (1920/1280/390px) and fixed; Spillway was reviewed the same way. T wins 77-82% in small headless samples (earlier Spillway record ~55%); cause unfound, likely from this pass's aim/utility changes. GPU frame rates unmeasured.

## Fontessa manual aim, CS-style recoil, signs, outskirts and HUD (2026-11-16)

Read [the Fontessa gunplay/signs/HUD record](docs/fps-fontessa-gunplay-signs-hud-20261116.md). Bots aim by hand (`fpsLiveGunplay.ts` submovement crosshair, attribute-driven); do not restore continuous head-locking or per-tick automatic recoil compensation. Preserve fixed spray patterns with learned pull-down, Deagle punch/spam penalty, double-sided correctly oriented sign lettering, facade detail on the outer houses' visible faces, wall-anchored festoons and the one-line observer card rows. Visuals are unreviewed in a browser.

## Lag spikes, smoke fixes and the learned utility brain (2026-11-16)

Read [the utility brain record](docs/fps-utility-brain-and-lag-20261116.md). Smokes are calculated by the bots (distance → throw type, static blockers → arc) and learned from real landings in `fpsUtilityBrain.ts`; do not restore pre-solved lineup throws, per-tick arc searches or the perfect-forecast release veto for smokes. Preserve per-assignment spot memory, best-aim learning, the committed seed brain (`fps-utility-brain.json`, trainer `scripts/train-utility-brain.mjs`), lab learning on by default and the per-tick defuser election cache. CPU spikes are reduced; GPU frame rates are unverified.

## Architecture v4 tendencies audit & Phase 5–6 (2026-11-16)

Read [the tendencies audit record](docs/fps-tendencies-v4-audit-20261116.md). Preserve exact TS↔PHP scouting derivation parity (`fps-tendency-vectors.json`, asserted in both suites), null-until-threshold observed team categories (5 appearances / 15 opportunities; never back-fill), bounded pressure expression in `effectiveTendency`, 2D override + contextual call acceptance parity, one-time IGL death takeover with combat-lock secondary calling via `activeCaller()`, team-union lawful opponent habit recording, and lab-only experimental tendency overrides. Tendencies remain decision-only (no accuracy/spread/damage/reaction effects).

## Spillway battlefield, lawful death-callout trading, cam-switch lag & Hexapedia/FE sync (2026-11-16)

Read [the Spillway & FE sync record](docs/fps-spillway-20261116.md). Preserve `fontessa` as default (`getLiveMapRuntime()`), Spillway's 3-level Overpass-inspired layout (`fpsSpillwayMap.ts`/`Scenery`/`Terrain`), `3.82m` Control Deck rails with 2-1-2 B rotation, lawful observed-only death cover callouts (`describeNearbyDeathCover`, no unseen killer leaks), `radioAt` PTT release timing, `fpWeaponViews` LRU cache (`48`) + incremental prewarming, PiP 3D sightline checks, Hexapedia `liveSimulation` / live map / live weapon entries, and Manager FE live 3D practice launch with `createFpsIdentityContext` validation (keep manual unique role assignment intact). Structural/CPU/NullEngine checks do not verify browser GPU FPS.

## Decision-making, buying and utility polish (2026-11-14)

Read [the decision-making pass](docs/fps-decision-making-polish-20261114.md). Preserve own-lane buy context, armor/objective-kit reserves, paid upgrade/restock/gift accounting, individual holstered weapon cooldowns, legal-information/time-aware IGL redirects, and urgent objective priority. Smoke fire uses bounded evidence-based bursts and checks the continuing ray for allies; it cannot track hidden bodies or learn invented target IDs. Lineups require useful travel/setup time and retain a stable feasible threat-aware execute order. Skipped/covered setups are separate from actual releases; finished plans cannot keep pooling spare smokes. Grenade forecasts use indexed candidates with exact original collision/order/bounce checks. Keep real paid grenade physics, release-only trails, manager-selected roles and prior navigation/runtime/animation work. Structural/CPU checks do not qualify GPU FPS or competitive intelligence.

## AUTO WIDE broadcast pacing (2026-11-14)

Read [the AUTO WIDE correction](docs/fps-auto-wide-camera-20261114.md). Automatic overviews have a fixed 1.25-second deadline, then player coverage; continuing fights cannot renew it. Require cooldown and a new split-fight episode, and prioritize kills/clutches/objective channels. Utility-only or isolated allied activity is not a separate engagement. Manual WIDE remains available. Preserve gameplay and prior runtime/animation work.

## Runtime cost and smooth display animation (2026-11-14)

Read [the runtime/animation pass](docs/fps-runtime-cost-and-animation-smoothing-20261114.md). Preserve exact collision after indexed candidate lookup, fixed-step backlog under display work budgets, bounded weapon/trail resource reuse, buy-phase static route warm-up, interpolated display clocks and smooth body pose transitions without added crosshair sway. Existing material batches are extended across structural geometry; the recorded spatial batching trial increased submitted groups and was rejected. CPU spikes remain and GPU FPS is unverified; do not claim universal lag elimination from structural tests.

## Doorway traffic and window furnishings (2026-11-14)

Read [the routing/interior correction](docs/fps-doorway-routing-and-window-interior-20261114.md). Fontessa v12 preserves capsule-clear corner consumption, bounded stale-route repair and teammate yielding for crossing traffic; do not restore symmetric deadlocks or label blocked movement as running. Substantial window-room furnishings come from `fpsMidWindowInterior.ts` and share map, rendering and projectile geometry. Preserve all three walkable window entrances and the firing line. Snapshot v19 remains unchanged; no GPU or competitive qualification is implied.

## Adaptive routes and released-only utility trails (2026-11-14)

Read [the current route/trail correction](docs/fps-adaptive-routes-and-released-utility-20261114.md). Preserve the fine B market-house/produce-stall passage, distance-based navigation costs, individual execute/retake choices from legal information and manager responsibilities, and stable seeded variation. Do not restore fixed human/actor lane completion, player-slot retake staging/cover, or trajectory previews during equip/pin/ready. Utility trails begin only after release and stop at elapsed flight. Team coordination and physical authored smoke knowledge remain; this does not establish competitive or GPU qualification.

## Current tactical player architecture v4 (2026-11-14)

Players start without a designated team role. Human managers explicitly choose and save T/CT responsibilities using player strengths; suggestions remain editable drafts until saved. Do not restore automatic human lineup-role completion. Require complete unique assignments when entering matchmaking or allocating a match; keep generation, scouting strengths and match-specific exhibition presets separate. Read [the manager-role clarification](docs/fps-manager-chosen-roles-20261114.md).

Owner explicitly replaced the prior attribute, personality and specialty systems while preserving the FPS mechanics. Read [the v4 implementation and verification record](docs/fps-player-architecture-v4-20261114.md). Active players use exactly Rifling, Sniping, Entry, Utility, Positioning and Shotcalling; four personality dimensions support 54 combinations and 540 descriptive identities. Five unique T and CT positions are frozen per match. Retired specialties, the 25-rating lab and old trait/threshold classifications must not be restored. Internal execution channels are derived from the six attributes, not additional ratings. Preserve observed/natural identity separation, lawful information, private DNA, career guards, aliases and Colab boundaries. Historical documents below remain evidence and are superseded on the active player schema.

## Pro-Tactics AI Overhaul, 4-Slot Loadouts, Live Grenade Trails, Elevation Drops & CT/T Kit Detail (2026-11-14)

Owner requested fixing wall-scoping snipers, fixing ahead-of-flight grenade trajectory lines and fast equip timing, finer CT/T model details, window/ledge drop jumps & more direct pathing, full 4-slot loadout with mid-fight handgun swaps, and pro-reference regression testing (`Vitality`, `MOUZ`, `Spirit`, `NAVI`, `Astralis`):
- **Sniper Anti-Wall Scope & Smoke Pivot (`fpsLiveSimulation.ts`)**: `forwardClearance` prevents scoping within close walls (`< 5.5m` idle / `< 1.8m` duel) or smoked sightlines, forces immediate `'lowering'` if blocked while scoped, fixes wall-staring `preAim` fallbacks, and pivots blocked CT/post-plant AWPers off smoked sightlines to open crossfires.
- **Grenade Timing & Incremental Flight Trails (`fpsLiveWeapons.ts`, `fpsLiveSimulation.ts`, `fpsLiveViewer.ts`, `FpsLiveBroadcast.tsx`)**: Slowed grenade `liveDrawTime` (`0.68s`) and pin pull (`0.48..0.78s`), omitted `'equip'` aim previews, clamped pre-throw aim cues, grew `computeLiveGrenadeTrajectoryPoints` trails up to `renderTime` without spoiling landing destinations early, and revealed impact rings only in the final `0.22s`.
- **Detailed CT/T Kit (`fpsLiveViewer.ts`)**: Added CT NVGs/IR strobe/placard/PTT/defuse cutters, T beard/shades temples/keffiyeh drape/bandolier/wrist wraps, and shared holster pistol/chest knife/canisters/PRC radio/dump pouch/tourniquet/cargo pockets/gloves/boot tongues in `finishOperativeKit`.
- **Elevation Vault Drops & Direct Pathing (`fpsLiveMap.ts`, `fpsLiveSimulation.ts`)**: Exported `LIVE_ELEVATION_DROPS` (`mid-window-drop`, `b-apartments-west-drop`, `b-apartments-north-drop`, `market-terrace-drop`, `bridge-canal-drop`), executed crouch-jump `vaultDrop` in `move()`, lowered `nextJump` cooldowns, and tuned `findLivePath` caution multiplier (`*3`).
- **4-Slot Loadout & Handgun Swaps (`fpsLiveSimulation.ts`)**: Exported `primaryWeapon`/`secondaryWeapon`/`secondaryAmmo`/`secondaryReserve`/`meleeWeapon` on `LivePlayer`, preserved `sidearmLoadout`, and swapped to pistol whenever any non-pistol primary hits `ammo === 0` mid-fight.
- **Pro Regression Tests (`fpsProTacticsRegression.test.mjs`, `package.json`, `fpsLiveTactics.test.mjs`)**: Added NAVI/Spirit early CT smoke conservation and MOUZ smoke-fade readiness plus dedicated `"test:pro-regression"` script. Preserve parody aliases, private DNA, careers, and Colab gates.

## Comprehensive Testing Verification and AI Brain Mechanics Polish (2026-11-11)

Owner requested thorough testing and polishing the AI brain mechanics:
- **Test Suite Pass (100%)**: All 750/750 tests in `src/*.test.mjs`, all 113/113 FPS tactical/profile tests, 3/3 batch match simulations, and `npm run check:game` passed with 0 failures and 0 errors.
- **Economy Options Alignment**: Fixed `buyLiveTeam` weapon fallback ordering so force buys prioritize `smg` when rifles are unaffordable, resolving test assertions while preserving CT/T team-exclusive gun choices.
- **Positioning Crossfire Quality**: Fixed `findLiveCover` quality scaling so low positioning ($q = 0$) minimizes distance without multi-angle awareness while high positioning ($q = 1$) actively eliminates exposure to secondary crossfire angles.
- **Rifle Long-Distance Burst Tapping vs Spraydown**: At $d > 20\text{m}$, rifles (`ak47`, `m4a1_s`, `rifle`) burst 2 rounds with 0.22s recoil settling delay; at $d \le 20\text{m}$, actors commit to aggressive 4-5 bullet spraydowns.
- **Desert Eagle Cadence Pacing**: At $d > 12\text{m}$, Deagle shots are paced (+0.32s recovery) for surgical double-taps rather than wild spam.
- **Flank Hearing Reflex**: When holding or settling, hearing running footsteps or gunfire directly behind ($\cos(\text{heading} - \text{yaw}) < -0.35$) triggers an immediate head turn to clear the rear flank (`action = 'Checking flank'`).
- **Sniper Close-Range Sidearm Fallback**: Snipers rushed at point-blank range ($d < 4.5\text{m}$) or with an empty magazine immediately draw their sidearm (`usp_s` / `glock`) to defend themselves.
- **Clutch 1vX Silent Stepping**: In 1v1 / 1v2 clutches ($\le 1$ living ally, $\le 2$ living enemies), players prioritize walking quietly to deny sound cues.
- Build verified clean (`tsc -b && vite build` in 3.58s). Preserve parody aliases, private DNA, careers, and Colab gates.

## Map Geometry Polish, Expanded Weapons Arsenal, and Tactical AI Decision-Making (2026-11-11)

Owner requested map scenery fixes (grounded archway pillars, tiered classical Mediterranean B fountain, market produce crates and curbs), eliminating post-freeze CT corridor traffic jams via lane-biased fanned spawns and staggered departures, bomb defuse sound tick alerts triggering T retake peeks, human-like AI decisions (fake defuses, trigger discipline against unaware backs, low-HP disengagements), grenade equip-before-throw animation flow, object boost spots for elevated off-angles, and team-exclusive weapons (USP-S, Glock, Deagle, M4A1-S, AK-47, MAG-7, Nova, MP9, MAC-10, Negev, Scout), with tests skipped per owner request. Read [the documentation and verification record](docs/fps-map-details-weapons-and-tactical-ai-20261111.md). Build verified clean (`tsc -b && vite build` in 7.17s). Preserve parody aliases, private DNA, careers, and Colab gates.

## Role-Specific AI Brain Polish and Verification (2026-11-11)

Owner requested thorough testing across the simulation engine and polishing the actor AI brain so each operative plays out their role beautifully:
- **Trade Fragger Re-Frag Reflex (`trade`)**: Immediate snap to killer upon an entry partner's elimination with reaction latency fulfilled ($<0.12\text{s}$ response), aggressive trade push, and radio call `[RADIO] {name}: Trading for {victim.name}!`.
- **Sniper Shoot-and-Scoot Bolt Cycling (`sniper`)**: After firing an AWP shot, snipers immediately duck behind cover for 1.25s to cycle the bolt safely, counter-strafe, and call `[RADIO] {name}: Shot fired — cycling bolt behind cover!`.
- **Support Utility Layering (`support`)**: Proactive high pop-flashes thrown forward over entry chokes for advancing Entry teammates, ninja smoke plants, and complementary crossfire hold points.
- **Entry Fragger Angle Clearing (`entry`)**: Sequential clearance of close danger angles (Car, Sandbags, Pit, Balcony, Graveyard) and aggressive wide swings when enemies are flashed.
- **Lurker Rotator Flank (`lurker`)**: Silent stealth movement across Underpass and Second Mid, stepping out to intercept rotating CTs from behind upon sound/radar reports.
- **Anchor Deep Holds & Retake Coordination (`anchor`)**: Deep site holds (Pit on A, Fountain on B) with choke delay smokes; synchronized CT retakes regrouping at staging lines before flashing and breaching together.
- **Broadcast Spectator Radio Chatter**: Exposed active radio communication in the spectator focus card with `.blast-focus-card__radio` tactical badge.
- Read [the documentation and verification record](docs/fps-role-ai-brain-polish-20261111.md). All 100/100 FPS tests, 746 arena tests, and production build passed cleanly. Preserve parody aliases, private DNA, careers, and Colab gates.

## Expanded AI Brain, Item Knowledge, Mechanical Micro-Movements, and Adaptive Defense (2026-11-11)

Owner requested expanding the AI brain with Counter-Strike item knowledge (how smokes and flashbangs work in gameplay), infinite play possibilities via dynamic round archetypes, in-game team communication / radio chatter, mechanical micro-movements (jumping physics, corner jump-peeking, strafing and counter-strafing), active history-based CT counter-adaptation, cutting off out-of-bounds play, and skipping tests. Read [the documentation and verification record](docs/fps-expanded-ai-brain-and-mechanics-20261111.md). Smokes block raycasts for 18s; attackers throw execute smokes on rotation lines; carriers ninja plant inside smoke; defenders stall rushes with choke delay smokes; defusers ninja defuse in smoke. 7 dynamic attacker round archetypes (`rush_b`, `rush_a`, `default_pick`, `split_b`, `split_a`, `fake_execute`, `mid_control`) eliminate repetitive rounds, paired with mid-round adaptive redirects and in-game radio chatter. Mechanical jumping physics ($v_y = 4.2\text{ m/s}$, gravity $-12.5\text{ m/s}^2$) allow jump-peeking corners with $2.5\times$ spread bloom, rendered with operative elevation and leg tuck. Lateral $A/D$ strafing and counter-strafing enable crisp gunfights. CT defenders counter recurring T habits from round history (`stack_b`, `stack_a`, `aggressive_banana`, `mid_push`, synchronized retakes). Map boundaries strictly clamped to $[-34.0, 34.0] \times [-43.0, 43.0]$ across movement, pathing, and cameras. Production build passed clean (`tsc -b && vite build` in 19.81s); tests skipped per owner request. Preserve parody aliases, private DNA, careers, and Colab gates.

## BLAST Premier broadcast HUD and proactive information play (2026-11-11)

Owner requested a modern Tier-1 esports broadcast HUD (BLAST Premier / ESL Pro League style), solving bot freezing/wall-staring, strict eye-level 3D vision, grenade throw animations, and dynamic teammate spacing. Read [the documentation and verification record](docs/fps-blast-hud-and-proactive-play-20261111.md). The broadcast HUD now features a top-center scoreboard with dynamic AI Win Prediction, top-left tournament badge, top-right clean killfeed with headshot indicators, and a horizontal 10-player bottom dock with tactical SVG avatars, live HP gauges, weapon silhouettes, utility/kit/bomb badges, and a center spectator focus box. Vision enforces 3D vertical sightlines with stance-dependent eye heights (1.60m stand / 1.08m crouch) and an authentic 94-degree focus cone. Bots no longer stare into walls when holding; attackers proactively advance onto site after holding quiet zones; and teammates maintain staggered 3.5-5.0m trade spacing. All game checks, builds, and 23 tactical tests pass cleanly. Preserve parody aliases, official/historical paths, private DNA, careers, and Colab gates.

## Revised 25-ability local FPS rollout (2026-11-11)

Owner requested implementing the revised 25-attribute source. Read [the implementation, exact source/hash and active/reserved matrix](docs/fps-attributes-25-20261111.md). Local v6 uses separate pinned skill profiles and 24 bounded active consumers; Economy Judgment stays inert while team policy owns buys. No Weapon Handling rating. Preserve 1–10 lab editing, stable provenance, personal-knowledge stages, fixed mechanical limits, seven display-only summaries, private DNA and the explicit legacy adapter. Official player migration, scouting/training/career integration and activation remain gated; do not publish test profiles as real abilities. No desktop/browser automation was used at the owner's request. Preserve other movement/operative work and Colab boundaries.

## Live exhibition v5: playing from information (2026-11-10)

Owner requested more credible information-based FPS play. Read [the implementation and verification record](docs/fps-information-play-20261110.md). Local v5 adds bounded source/age/confidence/uncertainty memory, delayed deduplicated reports, anonymous sound/damage/utility clues, sampled negative evidence, evidence-based support/redirects and visible reasons. Preserve personal-vision acquisition, stable crosshair commitment, the opposite-site guard, no hidden-enemy reads in caller evidence, official/historical paths, private DNA, careers, and Colab gates. This does not qualify pro-level intelligence or production assets.


## Stable crosshair placement and pro-match reference (2026-11-10)

Owner requested removing left/right aim movement and supplied a detailed pro-match simulation reference. Read [the correction and adopted reference](docs/fps-crosshair-reference-20261110.md). Preserve stable world-space pre-aim, route look-ahead, brief aim commitment and eased corrections; do not restore idle yaw scans or lateral weapon sway. The reference is guidance, not a new rating/identity schema or verified external game rules. Preserve official/historical paths, privacy, careers, and Colab gates.


## Live exhibition v4: human handling and knives (2026-11-10)

Owner requested more human-like mechanics, map detail and knives, and reported the orange A-site wall allowing shots through. Read [the v4 record](docs/fps-live-human-mechanics-20261110.md). The local exhibition now uses vision-sampled aim, real knife/gun switching and melee impact, conserved pickups, stationary braking and shared A-loggia collision. Preserve official contextual v3, historical replays, private DNA, careers, and Colab gates. Required game checks/build and focused regressions pass; video footage review and comprehensive visual/competitive qualification remain incomplete.


## Live spatial exhibition v3 (2026-11-10)

Owner authorized movement/peeking, coordinated executes, shared economy and supplied three-lane map design guidance. Read [the current map/tactics record](docs/fps-three-lane-tactics-20261110.md). Local exhibition v3 adds actual acceleration/braking, hearing, peek/clear movement, ordered utility/entry protocols, ballistic grenades and shared paid buys, with a continuous Mid and measured rotation/setup timings. This is separate from official contextual identity v3. Preserve official/historical paths, private DNA, career idempotency, and Colab asset gates. Focused checks are recorded; full production/competitive qualification is not claimed.

## Professional FPS skill reference (2026-11-10)

Owner supplied the micro/macro/team/mental skill reference. Read [the adopted mapping and exact source](docs/fps-professional-skill-reference.md) for future FPS behavior work. The 205 behaviors are a checklist; the proposed 26 abilities are a future schema, not 26 existing independent ratings. Preserve contextual personality/role/specialty/DNA/system fit. Live impact accounting is event-derived and cannot grant gameplay bonuses. Supplied patch-specific CS2 claims are not verified rules for Hexatrick.

## Original live FPS exhibition (2026-11-10)

Latest continuation: local exhibition v2 adds editable varied attributes, skill-dependent tactical behavior, delayed/uncertain intel, cover/reload and objective coordination, a middle connector, industrial scenery, shadows and camera smoothing. Read the integration record's latest pass for exact limits. Focused TypeScript, seeded simulation and isolated browser startup passed; no full suite/build or production asset qualification is claimed. This supersedes the blanket no-checks status below for those focused checks only.

Owner requested an original real-time FPS broadcast in Hexatrick. An isolated live 3D exhibition is integrated into `#fps-simulation`; read [the integration record](docs/fps-real-time-3d.md) before changing it. It uses collision-volume proxies, not qualified character assets. Official v3 and historical matches remain unchanged; shared online streaming and production asset qualification are unfinished. Checks were skipped at the owner's request, so do not claim runtime acceptance or deployment verification. Preserve Colab-only owner-started asset processing and private DNA.

## Latest contextual FPS identity v3 (2026-11-10)

The owner approved completing and deploying the full contextual identity integration. New official allocations now pin simulation v3: seven role assignments, 24 conditional personalities, 21 situational specialties, persistent DNA, employed coach/gameplan/culture/chemistry and event-derived development. Historical v2 allocations remain supported. Preserve raw DNA privacy and idempotent progression. Read [the identity implementation/deployment record](docs/fps-identity-v3-20261110.md), latest handoff and mechanics before editing. This supersedes the v2-default statement below, and does not qualify balance, ML or 3D assets.

## Active FPS direction and MOBA cleanup (2026-11-12)

Per explicit owner instruction on 2026-11-12, all frontend MOBA simulation, viewer, art, audio, tests, and MOBA-only documentation have been permanently removed. Preserve the Laravel `/evolution/game-modes` endpoint, online worker Docker setups, frozen arena ML playbooks (`src/data/arena-v2..v6/`, `src/data/arenaPlaybook*.json`). Current player views and live simulation use FPS role fits and tactical FPS simulation (`EsportsClash.Web/src/fps/`). Read [docs/agent-handoff.md](docs/agent-handoff.md) and the `docs/fps-*.md` records before editing.

## Parody Aliases

Keep `Cardrel` as the requested parody alias. Player card faces must display fictional gamer parody aliases (e.g. Zypoo, d4nk, p1mple, M0cke, flopz, Spl1t, SneakBro, Fisha), never the source person's real name. Preserve card IDs and internal `realName` values.

- **Check suite scope before running it.** `check:game` expands to every Web test, including inactive maps; under the Fontessa-only instruction, run compatible focused checks instead of launching the unfiltered suite.
- **Check the direction of a held blade.** Verify the handle crosses the curled fingers toward the thumb and the tip stays forward through the slash. Palm distance alone missed a lengthwise grip.
- **Measure the intended part of a combined mesh.** Use local coordinates to separate the rear stock from the forward handguards in the shared walnut mesh. Raise only the stock to break-test framing.
- **Use the fired spray step for recoil animation.** Replaying the same shot at a different match time must preserve its kick direction. Feed the Shoot preview overlapping pose history when stepping either way.
- **Isolate mechanical audio from the room tail.** A shotgun reflection can still be audible at the pump stop. Compare close and distant buffers at the same instant and disable the action to verify the test.
- **Derive a third-person hold from the first-person one and compare them from the eye.** The knife carry was authored separately in each view and leaned outward in third person while first person leaned inward. Read the hand frames and in-hand placement from the viewmodel solve, and test the blade direction in the aim frame on both teams. [Knife views](docs/prompt-records.md#2026-12-19--match-the-third-person-knife-to-first-person-and-the-cs2-reference)
- **Exercise weapon preparation with the real pools.** A prototype-only viewer fixture must supply its equipment and shot effects pools before exercising weapon changes. Check the live and post-round handling paths for the same cues.
