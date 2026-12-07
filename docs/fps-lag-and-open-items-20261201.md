# Lag, gun bodies, the carried device and the post-round clock (2026-12-01)

**Updated 2026-12-02:** the owner removed the procedural CT/T fallback bodies. See [rigged models only](fps-rig-only-models-20261202.md). Body instances are staged before broadcast readiness; shared handling anchors, first-person geometry and the rigged assets remain. The fallback behavior described below is historical.

The owner asked for the open items of [the first-person view](fps-viewmodel-framing-and-switching-20261130.md) to be done, approved the plan, and then added: fix the lag.

## Lag

**What was wrong**, from CPU profiles and scene counts on the real page:

| Cause | Measured |
|---|---|
| Weapons and arms were sculpted during play, one fresh copy for each player and view, each whole in one frame | 120–230 ms each, about 25 times in 45 s |
| Babylon readies every mesh in the scene on every frame, hidden ones included, and first-person weapons pile up | 1,584 meshes grew to 2,735 in 160 s, to draw about 190 |
| The HUD rebuilt most of itself ten times a second (development server) | 24% of CPU |
| The sound graph was built at the first sound | one 138 ms stall |
| Several skinned models were attached in one frame | 130 ms |
| The local match worker ran 12 matches in a container allowed 2 processors and 3 GB | 180% CPU, at its memory limit, health check timing out |

**What changed.**

- **`fpsMeshSculpt.ts`.** `bake()` is about 4 times faster and gives the same vertices. `sculptParts(key, make)` sculpts each part once and keeps up to 192; `buildBaked` gives each copy its own arrays. A repeated weapon costs about 3 ms instead of 80 ms.
- **`skipHiddenMeshes`** (`fpsLiveRenderOptimization.ts`). Babylon is offered only meshes that are enabled.
- **`viewmodelStages`** builds a first-person weapon in stages; `prewarmWeapons` advances one stage a frame, hidden, and readies its materials. A weapon needed at once is finished rather than built again.
- **Caches.** A player keeps 9 carried weapons (was 4, so a full loadout was rebuilt at every change); 72 first-person ones (was 48).
- **One skinned model a frame**; the player on screen never waits.
- **HUD** (`FpsLiveBroadcast.tsx`). Radar dots, comms, scoreboard, toolbar and the impact table render only when what they show changes. The radar rounds to a centimetre.
- **Sound graph** is built while the map loads (`FpsBroadcastAudio.prepare`).
- **`infrastructure/online/worker_capacity.py`.** The default number of matches follows the container's CPU and memory limits. `ONLINE_MAX_MATCHES` still overrides it. In the running development container it answers 2. It takes effect when the worker image is rebuilt.

**Result.** Production builds, 1920×1080, automatic director, 30 s runs alternated on the same machine under the same load (50–85% busy with other programs). "Stalled" is time in tasks over 50 ms.

| | Old | New |
|---|---|---|
| Fontessa, frames a second | 69, 66, 69 | 88, 104, 98 |
| Fontessa, stalled | 5.4, 4.8, 3.9 s | 1.1, 0.8, 0.6 s |
| Fontessa, worst task | 300, 244, 247 ms | 83, 76, 82 ms |
| Spillway, frames a second | 106, 97, 91 | 126, 118, 114 |
| Spillway, stalled | 2.5, 2.3, 2.1 s | 0.1, 0.2, 0.5 s |
| Spillway, worst task | 309, 215, 189 ms | 81, 64, 71 ms |

React's share on the development server: 24% → 14%.

**Tried and dropped.** Numeric keys and cell walking in the geometry index made a simulation step 11% faster with identical matches (four seeds, both maps). That is about 1% of a frame, and it touches the code official results depend on, so it was reverted.

## Limiting what Docker takes from the game

The owner asked for the rest of the lag to be limited. With Docker stopped (the owner quit it), the same production build runs at 150–200 frames a second instead of 68–119, so Docker was the larger half of it.

| What | Before | After |
|---|---|---|
| Match worker (`compose.evolution.dev.yaml`) | 12 matches at once on 2 processors and 3 GB + 1 GB of swap; 96% of its processor time was the kernel paging (18,359 s of 19,202 s), and matches 2.6 hours old | 1 match, 1 processor, 1.5 GB, no swap |
| Polling for edits (`vite.config.ts`, Docker only) | 1,374 files every 0.5 s, pictures and models every 0.3 s: 2,753 looks at the disk a second, all through the Windows file share (`dllhost`, about a core) | 757 files every 2 s, pictures and models every 10 s: 377 a second |

- **The worker's image is unchanged.** It already reads `ONLINE_MAX_MATCHES`, so nothing was rebuilt and no uncommitted simulation code reaches official matches. `worker_capacity.py` arrives with the next planned rebuild.
- **Not polled:** tests, `public/flags` and the built `public/base-inspector`. Application code is always watched. An edit shows within about two seconds in Docker; a new flag needs a restart of `frontend-dev`.
- **Applying the worker's limit needs one command**, because `dev.ps1` never recreates it. Matches in progress start again; results and replays stay on the volume.

```powershell
docker compose --env-file .env.evolution.local -f compose.evolution.yaml -f compose.evolution.dev.yaml up -d --no-deps --no-build match-worker
```

**Not verified in Docker.** The merged settings were read back with `docker compose config`. The polling was measured on a Vite server running these settings outside Docker, counting only the folders the container mounts. The worker was not started: Docker had been quit by the owner and was left that way.

**A background thread for the simulation was considered and dropped.** The figures that suggested it came from the overloaded machine. On a quiet one:

| | Overloaded | Quiet |
|---|---|---|
| Simulation steps over 16 ms | about 2% | 0.1–0.2% (5–14 in 4 minutes) |
| Mean step | 2.4–3.3 ms | 0.9–1.3 ms |
| Frames over 33 ms | | 1–4 a minute, of about 10,000 |

Every freeze was followed through all of the browser's threads. The long ones (46–93 ms) were Chrome's graphics process compiling drawing programs the first time it met them; they vanish once the browser profile has been used, so a test browser with a fresh profile overstates lag. The simulation causes about three slow frames a minute. A thread would not remove more than that, and it would cost input delay while playing, a second copy of the map in memory, and every cache that relies on snapshots sharing objects.

## The post-round clock

Once the last enemy was dead, `stepPostRoundCombat` returned before counting `weaponReady` and reloads down, so they stood still. The countdowns now run in `stepPostRound`, always. Post-round players with an unready weapon: 94–100% → 13–18%. Over three eight-round matches every round score was the same; one Spillway round ended 2.3 s earlier, because a ready player can pick up dropped utility. `dist-worker/fps-engine.mjs` is rebuilt. The first-person workaround for a stopped clock (`STALLED`) stays: matches recorded before this still hold one.

## Gun bodies

`buildReceiver` sculpts the MP9, MAC-10, MAG-7 and Nova in an original design: upper and lower halves with a seam, shaped rear and front, port with a bolt that shows, levers, sights, a folded or wire stock where there is one, a foregrip, a ventilated rib. Sides, barrels, muzzles, grips, triggers and magazines are where they were. One mesh in the same metal as the fittings, so carried guns still cost four draws at most (3 for the Nova); under 7,100 vertices. The floating port slab on them is gone.

## The carried device

Carried low and to the right, tilted: 11.7% → 6.1% of the screen, hands included. It is raised square to the eye while being armed, eased both ways. Its draw and put-away are refitted.

## Keep these rules

- Give `sculptParts` a key that names everything `make` reads.
- Never write to a baked part's arrays.
- Do not build a weapon during play without `sculptParts`.
- A HUD piece compares what it shows. Add a field to `scoreboardShows` or `BROADCAST_CARD_FIELDS` when it shows more.

## Checks

- **Full suite: 867/875**, on a tree that did not change during the run. Baseline on the tree this began from: 852/861. The eight failures are eight of the nine there; the ninth, the load-sensitive `Emergence 7`, passed.
- New `src/dockerDevLoad20261201.test.mjs`, 2/2: what Docker may take and what it must still notice. 17 deliberate breaks, each caught (one only after the test was tightened).
- New `src/fpsLagAndOpenItems20261201.test.mjs`, 14/14, and `infrastructure/online/test_worker_capacity.py`, 5/5 (14/14 with the retention tests). 26 deliberate breaks, each caught. Five were missed at first, hidden by a wrong expectation in another test; those tests now cast rays at the real surfaces.
- All 3,283 meshes of every weapon, side and arm style hash identically before and after the sculpting change.
- The HUD was followed for 75 s on the real page: timer, score, pips, dots, cards, comms, focus card and prediction all move; pips agree with cards and dots; options, overview, free camera, buy list, pause, resume and the impact table work.
- What each failure means for a player is in the previous record.

## Open

- The worker's limit was not run in Docker (see above).
- Memory: `.wslconfig` lets WSL take 10 GB of 15.8 GB. 1.6 GB was free with Docker running, 5.4 GB without. It is the owner's machine setting and was not changed.
- Drawing takes about 4 ms of each frame on this machine.

## Adaptive render quality follow-up (7 December 2026)

The prior resolution-only scaler responded too slowly: at 12% every two seconds it needed about 12 seconds to reach its render-scale limit, and it did not reduce the 2048² Fontessa shadow map. `fps/fpsLiveRenderQuality.ts` now steps render scaling down 22% every 0.75 s of sustained slow frames (38 FPS threshold, 1.8× device-scale limit) and reduces the shadow map from 2048² to 1024² after 2 s of sustained load. Resolution recovers in gradual steps after 3 s below 58 FPS; shadows return to their map baseline after 12 s of headroom. The scale remains bounded by the device's CSS-pixel baseline. This changes rendering only; simulation, bot decisions, tick rate, physics, collision and gameplay visibility are untouched.

- New quality-policy tests cover quick downscaling, shadow down/up transitions, gradual resolution recovery, hysteresis and bounds.
- Verified: renderer policy + static batching tests **11/11**; TypeScript and production `npm run build` pass.
- The existing `fpsLivePerformance.test.mjs` map/scenery suite was already failing three assertions before this change (route endpoint, elevated parapet and path-length expectations). Its scenery batching fixture also fails against the current tree because its canvas stub lacks `bezierCurveTo`; it is unrelated to the render-scale policy.
- `npm run check:game` was interrupted before completion. Browser startup reached the app shell but the page reports `Electron API not found`, so an in-browser live broadcast and on-device frame-rate comparison remain unverified.
- FPS gain on the affected machine is not measured yet. Under sustained load, expect lower image resolution and softer shadows; both recover once performance has headroom.
