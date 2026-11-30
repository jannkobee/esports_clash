# FPS Human-Like AI Decisions (2026-11-22)

## Summary
Upgraded tactical and individual bot decision-making across `fpsLiveSimulation.ts`, `fpsLivePlanning.ts`, `fpsLiveIntel.ts`, `fpsUtilityBrain.ts`, and `fpsSpatialAwareness.ts` so every operative acts with human-like teamwork, timing, and spatial discipline using 100% lawful information.

## Key Upgrades
1. **T & CT Trade-Pair Follow & Refrag (`fpsLiveSimulation.ts`, `fpsLivePlanning.ts`)**:
   - Paired entry / second-entry Ts and CT retake / hold partners maintain tight refrag spacing (`2.5–6.0 m`), withhold knife-running near entries (`pairedNearEntry`), and swing immediately on teammate contact (`tradeSwing`).
2. **HE Grenade Fuse & Bounce Timing (`fpsUtilityBrain.ts`, `fpsLiveSimulation.ts`)**:
   - HE throws target cooked bank/bounce geometry (`releaseAim`, `releaseStyle`, `releaseFlight`) into known choke stacks, lit targets, or recent sound/sight contacts so blasts detonate near enemy cover rather than sailing past.
3. **Lit-Target Callouts & Focus Fire (`fpsLiveIntel.ts`, `fpsLiveSimulation.ts`)**:
   - Dealing significant damage broadcasts a lawful team report with `lowHp` / damage context so nearby teammates prioritize finishing lit opponents and coordinate HE or trade swings.
4. **Low-HP Survival vs. Commitment (`fpsLiveSimulation.ts`)**:
   - Eliminated infinite low-HP cover freezing (`107 s -> 0 s` on Spillway): injured players duck into cover only on fresh personal danger (`damageAt < 2.2 s`, active incoming fire, or direct near threat), and subsequently commit to site executes, dropped-bomb recovery, or off-angle bait crossfires alongside a healthy teammate.
5. **Anti-Repeat Off-Angle Memory (`recentDeathSpots` in `fpsLivePlanning.ts`)**:
   - Both CT defense holds (`selectSmartDefenseHold`) and T post-plant positions (`planLivePostPlant`) penalize coordinates within `4.8 m` of recent deaths and unlock complementary off-angles (`postPlantCheeky`).
6. **Late-Round & Post-Plant Clock Discipline (`fpsLiveSimulation.ts`)**:
   - In post-plant situations with `< 10 s` on the C4 timer and no defuse audio cue, surviving attackers play time from hidden cover rather than dry-peeking, and immediately contest as soon as a defuse sound is heard (`heardDefuseAt`).

## Verification
- `src/fpsHumanAiDecisions20261122.test.mjs`: 7/7 tests pass.
- Regression suites (`fpsLiveUtilityDecisions`, `fpsLiveFlashDiscipline20261120`, `fpsLiveTrading`, `fpsBridgeBombAndBuy`): 40/40 pass.
