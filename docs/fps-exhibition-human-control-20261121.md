# Playing a player in a live exhibition (2026-11-21)

The owner asked for an optional controllable unit in the exhibition match: choose any player and play them while the rounds keep playing out. If they stop playing, a bot takes the player over: for example, the owner plays round 1 and hands back in round 2.

## 1. What the player sees

- **Starting.** The broadcast toolbar has a **Play** button. Its menu lists both teams. Choosing a player switches the camera to that player's first-person view and captures the mouse when the stage is clicked. The button then reads **Playing**.
- **Leaving.** **Hand back to the bot** (in the menu, or in the panel shown while the mouse is free) returns the player to its bot at once, with a fresh plan. Choosing another player hands the first one back.
- **Controls.**

  | Input | Action |
  | --- | --- |
  | `WASD` | move |
  | `Shift` | walk |
  | `C` | crouch |
  | `Space` | jump |
  | Left mouse | fire, knife, full grenade throw |
  | Right mouse | sniper scope (second zoom on the A9), short underhand lob |
  | `R` | reload |
  | `1`–`5` | gun, pistol, knife, next grenade, C4 |
  | `E` | plant, defuse or pick up a weapon (hold for plant and defuse) |
  | `Esc` | free the mouse |

  Mouse sensitivity is in the menu and is remembered in this browser.
- **While the mouse is free,** the player stands still and the bot does not take over.
- **Not available while playing:** camera and POV shortcuts and the dock's player buttons, because they would move the camera off your player.
- **HUD while playing:** a crosshair (a scope overlay when scoped), a flash whiteout, health, armor, the item in hand with ammunition, grenades, C4 and kit, and the objective prompt ("Hold E to plant", defuse progress, "E: pick up …").
- **After dying,** the camera follows a living teammate. You play the same player again from the next round.
- **Buying.** Your team buys for you, as it does for the bots.
- **Not playable:** recorded official broadcasts (replays). The Play menu says so.

## 2. How it works

### Simulation: `fpsLiveSimulation.ts` and `fpsLiveHumanControl.ts`

- **API.** `takeHumanControl(id)`, `releaseHumanControl()`, `setHumanCommand(command)` and `humanControl()`. One player at a time. A played actor has `humanControlled` set, and snapshots carry `humanControlled: true` on that player. Snapshot v19 is unchanged otherwise.
- **The command** (`LiveHumanCommand`) carries:
  - held movement, walk, crouch, fire, alt and use;
  - the look yaw and pitch;
  - counters for one-shot actions (jump, reload, slot);
  - the view-reset sequence the browser last applied.

  The browser sends it before every fixed step.
- **Each live tick** a played actor keeps the shared bookkeeping (reload and swing timers, recoil recovery, blindness, perception and its team reports). Then `stepControlled` replaces the bot's decision, aim, movement choice and trigger. Everything it does goes through the code the bots use:
  - **Movement.** `applyMotion` with a wish velocity from the keys (`liveHumanWish`): acceleration, collision, sliding, stairs and levels, body blocking, footsteps and enemy hearing. Braking is crisp, without the bots' skill delay.
  - **Shots.** `traceShot` and `applyShotHit`, extracted from `fire` and called in the same order, so bot shots are unchanged. Accuracy is the bots' mechanical model (movement, stance, settle, bloom, scope, deagle spam) without aiming error.
  - **Recoil.** The full spray pattern kicks the view and the bullets; the person pulls down. Bolt-action rifles have none.
  - **Grenades.** `launchLiveGrenadeFromView` (`fpsLiveGrenades.ts`): the style's speed along the view, lifted slightly, plus momentum. It uses the same flight, bounces and fuse resolution as every grenade. A jump throws a jump grenade.
  - **Objective.** Holding use plants on a site or defuses in reach; letting go cancels. It uses the same draw time, channel and completion as the bots: `completePlant`, `announceDefuseStart`, `defuseProgressTick` and `completeDefuse` were extracted from `objective`.
  - **Pickup.** Use on a dropped weapon takes it and drops the one in that slot.
- **Freeze** allows looking only. **Post-round** keeps the person playing until the next round.
- **New round.** The view resets to the spawn facing through `viewSeq`.
- **The team never spends, assigns or waits on a person:**
  - `throwUtility`, `assignSmokeLineup` and `beginHandoff` refuse a played actor;
  - `utilitySpecialist`, the execute entry and Mid runner, call responders, fallen-site responders and dropped-device recovery and guards exclude them;
  - defuser election includes them only while they are actually defusing.
- **Handing back** clears the bot's paths, targets, aim, peeks and plan, wakes it at once, and puts a held grenade away.

### Browser: `FpsLiveBroadcast.tsx`, `fpsHumanInput.ts`, `FpsHumanControl.tsx`, `fpsLiveViewer.ts`

- **Playback.** The broadcast normally renders 0.9 s behind the simulation. While playing it renders one step behind (interpolating the last two steps). Handing back eases back to 0.9 s at half speed, not a frozen picture. Sound cues that would arrive all at once after the jump are dropped.
- **Camera.** `setLocalView` makes the first-person camera use the browser's live look plus the latest frame's kick, so aiming has no step delay.
- **Input** (`fpsHumanInput.ts`). Pointer lock on the stage canvas. Keys use `event.code`, so the keyboard layout does not matter. While locked, the controls own the keyboard except `F`. Esc, losing focus or unlocking releases every held input.
- **Learning and lineages.** Once a person has played in a match, nothing from it is saved as local bot learning, and it is not sent to a club lineage. Those records describe how the bots play.

## 3. Checks

- **Bot-only matches are unchanged.** The 36-round polish audits on both maps (seeds 101/202/303) produced identical outcomes, shots, utility results and kills before and after this change, timing fields aside.
- **Tests.** `src/fpsLiveHumanControl.test.mjs` (8), in a real simulation:
  - input and movement mapping;
  - the bot not deciding for a played player, running along the look, and the snapshot flag;
  - a shot hitting the player in front;
  - the team not throwing the person's grenades or electing them defuser unless defusing;
  - a grenade thrown along the view, with the hand returning to the gun;
  - planting by holding use, with letting go cancelling;
  - handing back resuming the bot;
  - control lasting through death into the next round, with a view reset;
  - one played player at a time.
- **Browser** (headless Chrome over the DevTools protocol, 1440×900, software WebGL):
  - launching a live exhibition, opening Play and choosing a T: first-person view, HUD, Playing state, camera buttons disabled;
  - mouse movement turning the view about 90°;
  - W running once the round is live;
  - handing back restoring the broadcast;
  - no console errors or exceptions.

  Pointer lock is refused in headless Chrome, so the input run faked `pointerLockElement`. A real mouse and keyboard session has not been tried.
- **`npm run check:game` steps.**
  - Architecture sync: pass.
  - Design validation: pass.
  - Full suite: 697/698.
  - `tsc -b`: pass.

  The one failure is `Emergence 7`, the wall-clock CPU budget test: 10.2 ms in the suite and 8.6 ms alone, against 5 ms. During this run another program (`FC27`) was using about 7 of the machine's 12 logical cores, and every timing measured then was 3–4× slower than earlier in the day. The change adds only constant-time `humanControlled` checks to a bot-only tick, and the identical audits above show bot behaviour unchanged. Re-run `Emergence 7` on an idle machine to confirm.
- `npm run build` passes. The worker engine bundle is rebuilt and passes `node --check`. Nothing is deployed.

## 4. Open

- No buy menu, weapon drop (`G`), quick switch (`Q`), scoreboard (`Tab`) or radio commands.
- One person at a time; no touch controls.
- A popped-out (document picture-in-picture) stage does not take input.
- Window vaults and elevation drops (`vaultDrop`) are bot route actions and are not offered to a person. Stepping off a ledge falls through the shared ground physics.
- The person's grenades carry no utility purpose, so the utility audit does not judge them.
