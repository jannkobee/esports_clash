# Headshot sounds, heard by the gunner and the player hit (6 December 2026)

## Owner requests, in order

1. Make a headshot sound that the player hit and the gunner both hear. A first pass played the owner's recording.
2. The owner withdrew the recording and asked for a crisp, satisfying code-made sound modelled on it. A five-layer "knock" was built.
3. The owner rejected the knock and asked for something gushing or deadly.
4. The owner chose to hear whether the headshot killed:
   - a headshot the target survives is a short, dry **crack**;
   - a killing headshot is a deadly **gush**.

The recording is not used. It is not in the repository; the owner's copy is `Desktop/Gun sounds/headshot sound.mp3`. This replaces the code-made crack of 5 December 2026 ([record](fps-rotation-hold-vision-camera-20261205.md)). There is still no metallic helmet ping.

## The sounds

`HEADSHOT_CRACK_LAYERS` and `HEADSHOT_KILL_LAYERS` in `fpsBroadcastAudio.ts` hold the layers. `playImpact` picks one by the cue's `lethal` flag and plays it with the existing `playTone` and `playNoiseBurst`. A layer can ask for the engine's warm (pink) noise with `warm`.

Both open with the same **skull snap**: high-passed noise, 5 → 3.5 kHz, 12 ms. A headshot is therefore known from its first milliseconds.

### Crack: a headshot the target survives (over by 0.2 s, no tail)

| Layer | Start | Length | Level |
|---|---|---|---|
| Skull snap | 0 | 12 ms | 0.9 |
| Bone crunch: band-passed noise, 800 → 600 Hz | 2 ms | 70 ms | 1.4 |
| Grit: band-passed noise, 2.2 → 1.6 kHz | 4 ms | 30 ms | 0.8 |
| Mid thump: sine, 110 → 70 Hz | 4 ms | 120 ms | 0.4 |

### Kill: a killing headshot (over by 0.6 s)

| Layer | Start | Length | Level |
|---|---|---|---|
| Skull snap | 0 | 12 ms | 0.9 |
| Deep punch: sine, 60 → 35 Hz | 6 ms | 300 ms | 0.6 |
| Low crunch: warm band-passed noise, 600 → 350 Hz | 3 ms | 90 ms | 1.2 |
| Gush spurt 1: warm, 2.4 kHz → 900 Hz | 15 ms | 160 ms | 1.0 |
| Gush spurt 2: warm, 1.9 kHz → 700 Hz | 60 ms | 180 ms | 0.8 |
| Gush spurt 3: warm, 1.5 kHz → 550 Hz | 110 ms | 200 ms | 0.6 |
| Gush spurt 4: warm, 1.2 kHz → 500 Hz | 170 ms | 220 ms | 0.45 |
| Patter: two 50 ms bursts, 2.6 and 2.2 kHz | 260 and 340 ms | 50 ms each | 0.2, 0.15 |
| Spray tail: band-passed noise, 3 → 1.8 kHz | 200 ms | 380 ms | 0.14 |

### Behaviour

- **The spurts are audible as separate pulses.** In the render, the kill's 15 ms energy envelope rises again at 105, 165, 255 and 330 ms, then fades.
- **The crack falls 30 dB below its peak by 0.06 s; the kill by 0.36 s.** This keeps a spray's survived headshots from piling into noise.
- **No tone at 1 kHz or above, and nothing rings.** This keeps the 5 December decision against a metallic ping.
- **Nothing is loaded,** so both play from the first shot.
- **Body hits** keep their low thud.

### Loudness

Rendered through the game's mixer and compressor, over 1.2 s:

| Sound | Peak | RMS |
|---|---|---|
| Crack | −14.6 dBFS | −40.4 dBFS |
| Kill | −12.6 dBFS | −30.6 dBFS |
| AK shot | −10.9 dBFS | −33.0 dBFS |

## Who hears it

The hit sound records `shooterId` and `victimId` (`damage()` in `fpsLiveSimulation.ts`), and `lethal` as before. `impactSpatial` chooses the volume and direction for each listener:

| Listener | Volume | Direction | Distance limit |
|---|---|---|---|
| Gunner | Full | From the victim's side | None |
| Player hit | Full | Centred | None |
| Anyone else | Fades with distance from the victim | From the victim's side | Not heard beyond 26 m (as before) |

- **Listener.** In the broadcast it is the player the camera follows, as for every sound.
- **Body hits** stay positional, even for the gunner.
- **Older replays.** Replays recorded before this change have no ids on their hit sounds, so their headshots play only at a distance from the victim.
- **Worker.** The bundle is rebuilt, so new official replays carry the ids.

## Previews

The previews were rendered from the real engine code through `OfflineAudioContext` in headless Chrome, including the mixer and compressor. They are in `Desktop/Gun sounds`:

- `headshot-crack-preview.wav`
- `headshot-kill-preview.wav`
- `headshot-sequence-preview.wav`: as a gunner hears a two-shot kill, AK and crack, then AK and kill.

The rejected knock's preview was deleted. Chrome's compressor adds about 8 ms of lookahead, so each render starts with 8 ms of silence. The renderer is a throwaway script and is not in the repository.

## Verified

- **Baseline (before this change).** `check:game`: 1019 tests, 991 passed, 18 failed, 10 skipped.
- **After.** `check:game`: 1023 tests, 993 passed, 20 failed, 10 skipped. The baseline's 18 failures all remain, none fixed. The 2 extra failures and 4 extra tests come from another worker's untracked, in-progress `fpsFontessaExpansion20261206.test.mjs`: one checks walking on the spawn stairs, the other expects concrete where the new garden is grass. Neither involves sound.
- **`fpsHeadshotSound20261206.test.mjs`, 6/6, and `fpsHoldAndModels20261204`, 10/10.** Each of these 15 deliberate breaks failed at least one test:
  - the victim override removed;
  - the gunner override removed;
  - bystanders heard at full volume;
  - body hits heard at full volume;
  - the shooter id written wrongly;
  - `lethal` ignored;
  - crack and kill swapped;
  - the snap moved late;
  - the crack made to linger;
  - the gush made dry;
  - the deep punch raised;
  - a ringing 1.4 kHz tone in the kill;
  - the kill made too long;
  - the sound gated on a loaded file;
  - distance no longer applied.
- **Worker.** The worker bundle builds and passes `node --check`.
- **TypeScript and build.** `tsc -b` and the root build fail only on `fpsFontessaCraft.ts(23,5)`, part of the same worker's untracked Fontessa scenery and not touched here. No error is in the files this change edits
- **Mistakes caught (knock pass).**
  - A failed preview render left the previous WAV in place, and its unchanged levels were briefly read as the new result. Old renders are now deleted before each run.
  - One break edited a path the tests never reached, and went uncaught. A body-hit check was added and the break was rerun on the intended path.

## Open

- Not heard in a running match. The owner judges the previews.
- No browser check of the live broadcast.
