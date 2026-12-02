# CS2-style first-person view and weapon switching (2026-11-30)

The owner sent two CS2 screenshots and asked for every gun to be held that way, and for more animation when switching primary guns, secondary guns, melee and equipment. The plan was approved as given.

Display only. Simulation, hitboxes, aim, ballistics, draw times, sound, replays and third person are unchanged.

## Owner decisions

- **The trigger may be off screen on long guns.** In the owner's screenshots it is below the frame. This replaces "a visible trigger on every gun" for long guns only. Handguns still show theirs, and the finger is still on the trigger of every gun.
- **Switching animations are first person only.** Third person keeps its own draw.

## Framing

| | Before | Now | Owner's screenshots |
|---|---|---|---|
| Long gun enters from | right edge, mid-height | bottom right corner | bottom right corner |
| Slope on screen | about 12° | 35–40° | about 30° |
| Muzzle, of half the screen | 10% right, 11% down | 17–29% right, 22–40% down (mean 23%, 30%) | 23% right, 25% down |
| Stock | fills the right side | off the corner | behind the camera |

- **`fpsViewmodelPose.ts`** (new) holds `FRAMING`, one entry per item, and `poseViewmodel`, which moves the arms and weapon each frame. It replaces about 160 inline lines in the viewer's render loop, so tests drive exactly what the viewer draws.
- Support hands moved forward on the fore-end, because the old hold was seen from the side.
- The weapon is not drawn through a scope. It used to stick up into the sniper scope's picture.

## Switching

`fpsViewmodelSwitch.ts` (new) follows one player. The old item is put away (a quarter of the draw, at most 0.14 s), then the new one comes up.

| Slot | Draw |
|---|---|
| AK family | swung up muzzle-first, charging handle pulled |
| M4 family | tipped on its side, bolt catch slapped |
| Snipers | shouldered, bolt worked; the light one faster |
| Shotguns | lifted across the chest, pump racked |
| SMGs | snapped up one-handed and caught; the MAC-10 is rolled upright |
| Machine gun | heaved in two efforts, feed cover thumped |
| Handguns | from the hip, slide racked; light ones flicked out, the magnum overshoots, the suppressed one gets a twist of its suppressor, the TEC snaps up canted |
| Knife | flipped from a reverse grip |
| Grenades and device | flash rolled, smoke lifted, HE turned over, bottle sloshed, canister swung from the hip, device hauled up in both hands |

- **Clock.** The simulation's own `weaponReady`. A draw ends in the frame the weapon can be used, at any frame rate.
- **What is not shown.** A cut, another player, a rewind, a gap in time or a new round joins what is happening; nothing the viewer did not see is put away. Dropped, planted, handed-over and thrown items are not put away either. A thrown grenade leaves an empty hand.
- **A stalled clock.** Once the last enemy is dead, `stepPostRoundCombat` returns before it counts `weaponReady` down, so it stands still. Players were then mid-switch 92-100% of post-round time and their weapon was out of sight 23-31% of it. A clock more than 0.15 s behind is no longer waited for: 16% and 3-4%. (An earlier version of this record blamed a knife drawn again every tick. That was wrong: equips run at 0.33 a second.)
- **Interruptions** start from wherever the weapon had got to.
- **Moving parts.** In first person, the bolt, pump or charging handle is its own mesh (`createViewmodelMesh` passes `moving`). Carried weapons are unchanged, still within four draws.
- **Hands.** Each arm hangs from its own node. The firing hand works bolts and charging handles, because they are on the right; the free hand does the rest.

## What depended on the old view

- **Reload** is rebuilt for the new hold: the gun comes up and cants to show its well, the magazine leaves the screen, and it ends with that gun's own action. Tube-fed shotguns feed shells and pump.
- **Throws.** The pin came back as the grenade was thrown, and the pose jumped when arming began and when the throw started. Both are fixed.
- **After a throw**, the next weapon no longer inherits the throw's movement.
- **Recoil.** The other session's spray direction and crouch scaling in `poseViewmodel` are kept.

## Keep these rules

- Anything that moves the first-person weapon goes through `poseViewmodel`. Do not add offsets in the viewer.
- A draw is a set of keys in `fpsViewmodelSwitch.ts`. It starts out of sight and ends at zero (tested for every item).
- Never extend a draw past `weaponReady`. The one exception is a clock that has stopped (`STALLED`).
- A test of contact measures the drawn piece, not the point the hand is sent to.

## Checks

- New `src/fpsViewmodelFramingAndSwitch20261130.test.mjs`, 22/22: framing, every item-to-item switch at 10, 60 and 144 Hz, 300 random interrupted switches, every draw, every reload, throws, and 95 seconds of a real match at live and replay rates.
- **The tests were tested.** 27 deliberate breaks were made one at a time. Four were missed at first. One exposed a redundant check, now removed. Three exposed weak tests (hand contact measured against its own target, an empty moving part, a reload's end), now fixed and confirmed to fail.
- `Arms 5` now covers handguns only, for the owner's decision. The test that keeps cant and muzzle fixed to the camera passes unchanged.
- Ten related suites, 120/120. `tsc -b` and `npm run build` pass.
- Every item, the switches and the reload, bolt, throw, swing and plant sequences were rendered through the real viewer and looked at frame by frame. The built page was played in first person on Fontessa and Spillway with no console errors.
- **Full suite: 852/861**, on a tree that did not change during the run. Baseline before this change: 818/830, while another session was editing. None of the nine failing tests can reach a file changed here (import graphs checked), and eight of them failed in the baseline.

| Failing test | What it means for a player |
|---|---|
| utility brain learns through worker records | a learning match scored no grenade throws |
| smoke probes use short bursts | bots fire 8 shots into smoke where the test expects 6 |
| a fresh breach may cross smoke | bots may count an unready teammate as support when crossing smoke |
| reported pressure spends delay utility | a bot under reported pressure throws no delay grenade |
| support throws proactive pop-flash | some pop-flashes are never thrown |
| the round job tilts action scoring | an entry may push without a trader |
| Spillway AI sightlines | bots and the drawn scenery disagree on 301 of 3,000 sight lines |
| Emergence 7 (tick budget) | load: 14.6 ms in the suite; run alone it passes on this code and on the last commit |
| the rival worker lineage | a player can end up inside a wall and abort a learning match |

## Frame times

No measurable change. Two copies of one tree, differing only in the first-person code, replayed the same recorded 70 seconds at 1920x1080 on the RTX 3060, alternately, 30-60% other load. Each frame was read back, so it counts the GPU too. Mean ms a frame, old / new: Fontessa 8.3, 9.4 / 8.3, 9.0, 9.1, 8.3; Spillway 7.6, 6.9, 8.1 / 7.6, 8.2. p99: 16.3, 17.9 / 16.1, 17.1, 17.9, 17.2; 13.9, 15.2, 17.5 / 13.0, 16.0. The ranges overlap. Three further runs died in the harness and are not counted. Both versions have one 110-205 ms hitch in each run; it is not from this change and its cause was not looked for.

## Cleared away

The three unused first-person part builders in `fpsOperativeGeometry.ts` (`createViewmodelForearm`, `createViewmodelCuff`, `createViewmodelFingerCluster`) and unused imports.

## Open

Nothing. The post-round clock, the plain receivers, the carried device and `muzzlePosition` were done on 2026-12-01: see [the record](fps-lag-and-open-items-20261201.md).
