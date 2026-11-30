# FPS Audible Reload, Defuse Sound Indicator & Anti-Ninja-Defuse Response (2026-11-22)

## Summary

1. **Removed Silent Reload Completely (`fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`)**
   - In Counter-Strike, every weapon reload is audible and takes the firearm's full `weapon.reload` duration.
   - Removed the conditional `silent` reload branch (which previously suppressed reload audio and scaled duration by `1.55x` in 1v1 clutches, lurker roles, or near contacts with high `silentMovement`).
   - `beginReload(p)` now always sets `p.reloadSilent = false` and `p.reloadDuration = weapon.reload`, pushes `{ kind: 'reload', x: p.x, z: p.z }` to `this.audioCues`, and broadcasts `this.hear(p, 17, 'reload')` so nearby opponents receive lawful reload sound contacts and audio-vulnerability punish windows.
   - Action labels now consistently report `'Reloading'` or `'Reloading in cover'`.

2. **Defuse Sound Indicator across Simulation, 3D Viewer & Broadcast HUD (`fpsLiveActorTypes.ts`, `fpsLiveSimulation.ts`, `fpsLiveViewer.ts`, `FpsLiveBroadcast.tsx`, `fps-live-broadcast.css`)**
   - When a CT starts defusing (`announceDefuseStart(p)` in both bot `objective()` and human `humanObjective()`), the simulation stamps `this.bomb.defuseStartedAt = this.time` and `this.bomb.defusing = true`, exposes both fields on `LiveSnapshot['bomb']`, and emits `{ kind: 'bombDefuse', phase: 'start', x: this.bomb.x, z: this.bomb.z }`.
   - Every living T within hearing range (`<= 28 m` with sightline or `<= 22 m` through walls/smoke) is alerted immediately:
     - Stamps `t.heardDefuseAt = this.time`, clears `t.retreatUntil = 0`, and wakes `t.nextThink = this.time`.
     - Records a high-confidence lawful sound contact right at the planted C4 (`{ key: 'sound:defuse', source: 'utility', x: this.bomb.x, z: this.bomb.z, confidence: 0.96, uncertainty: 0.65 }`) and auto-detects any active smoke cloud covering the bomb (`activeBombSmoke(t)`).
   - **3D Viewer (`fpsLiveViewer.ts`)**: Renders concentric outward-pulsing 3D acoustic sound-wave rings (`#38bdf8` cyan and `#facc15` gold torus waves expanding to `5.25 m` diameter around the C4, visible outside a ninja smoke cloud) when a defuse starts or channels.
   - **Broadcast HUD (`FpsLiveBroadcast.tsx`, `fps-live-broadcast.css`)**: Displays a pulsing `🔊 DEFUSE SOUND ALERT` badge below the planted C4 timer and a dashed cyan acoustic ring around the planted bomb on the tactical minimap radar.

3. **Decisive T Anti-Ninja-Defuse Response: Sustained Smoke-Spamming or Melee / Knife Rush (`fpsLiveSimulation.ts`)**
   - **Auto-detecting bomb smoke (`activeBombSmoke`)**: Whenever `heardBombDefuseActive(p)` is true within `32 m`, any active smoke covering `this.bomb` (`distance(s, this.bomb) < s.radius + 1.5`) is immediately added to `p.knownSmokes`.
   - **Sustained Bomb-Smoke Spamming (`canSpamBombSmoke`, `tryInformationFire`, `move`)**:
     - Allows spamming the smoked bomb with any non-sniper firearm (rifles, SMGs, heavy weapons, pistols, and shotguns within `12 m`) as long as `p.ammo >= 1`.
     - Removes the `Math.abs(angle(heading(p, probeTarget) - p.yaw)) >= 0.1` pre-gate for `isDefuseProbe` so `manualAimPoint` actively swings the T's crosshair onto the smoked bomb while the T brakes in place (`move()` holds still and yields view control to `manualAimPoint` during the entire spam episode, including micro-pauses).
     - Increases the `bomb:defuse` smoke-spam budget from `4..5` shots to `15..25` shots (`5`-shot bursts separated by `0.18 s` recoil-recovery pauses) and sweeps the aim target `±0.22 m` laterally and `±0.10 m` in depth across the C4 defuse footprint at crouched torso height (`groundHeight + 0.52..0.64 m`).
   - **Close-Range Melee / Knife Counter (`shouldMeleeBombDefuse`, `chooseEquipment`, `decide`, `move`, `step`, `handleDuelKnife`, `strikeKnife`)**:
     - When `heardBombDefuseActive(p)` is true within `12 m` and the T is out of primary ammo (`p.ammo <= 0`), reloading within `8 m`, holding a sniper, blocked from shooting the smoked bomb within `8 m`, within `3.6 m` of the bomb, or rushing while a teammate spams from farther back, the T cancels any reload/retreat, equips `'knife'`, sprints (`shouldCreep` returns `false`) directly to `this.bomb`, and slashes the ninja defuser inside the smoke (`strikeKnife` reaches `LIVE_KNIFE.reach + 0.25 m` across the bomb footprint).

## Verification

- `node --experimental-strip-types --test src/fpsAudibleReloadAndNinjaDefuse20261122.test.mjs`: 4/4 pass.
- Full test suite (`node --experimental-strip-types --test src/*.test.mjs`), `node scripts/validate-design.js`, `npx tsc -b`, `npm run build`, and `node scripts/build-worker-engine.mjs && node --check dist-worker/fps-engine.mjs`: all pass.
