# Bot decisions: the CT call loop, utility as information, throw choice, punishing, turning away, buying for teammates (5 December 2026)

Worker B of a two-worker pass. Worker A's half (draws, display-clock shots, handoffs, hold, models, sounds, defuse, trails, buy-phase jumps) is in [fps-feel-and-models-20261205.md](fps-feel-and-models-20261205.md). The two workers shared `fpsLiveSimulation.ts` and edited it in small atomic steps.

## The call loop in the owner's screenshot

In the screenshot, CT comms cycled through "Retake A — Assemble reachable routes", "Reinforce A — Nobody covers A" and "Bomb planted at A! Regroup", one after another.

**Cause.** Two pieces of code competed for the same team order:

1. `callFallenSiteRotation()` sent everyone to a site after losses there.
2. The tactical evaluator (`evaluateLiveTacticalOpportunities`) then replaced that order, usually with a partial reinforcement, which leaves the site emptied by those losses with a "nobody covers it" gap.
3. As the rotating players moved in and out of range, the site was "fallen" again, so the call fired again, with a new IGL radio line each time.

The evaluator scored the rotation it had never made as a coverage gap, so the two calls traded places all round.

**Fix.**

- **A fallen site is an event.** It is answered once per death count (`fallenAnswered`). A rotation that leaves the site again is not a new loss; a new death is.
- **The fallen-site order carries the evaluator's own id** (`rotate:A`), so the evaluator continues it instead of replacing an order it does not recognise.
- **Losses on a site** (`siteLosses`, fading) feed the evaluator directly. They lift the full rotation there and fade the empty-site case for a partial reinforcement, so the two calls cannot swap.
- **Fresher evidence wins.** Stronger evidence on the other site still outweighs a fading loss.

## Other changes

| Item | Change | Files |
|---|---|---|
| Utility as information | Opponent detonations a living teammate saw, or heard within that grenade's range (two thirds of it through walls), and heard pin pulls, go into a per-team memory. It decays, and counts one signal however many heard it. It is read as pressure per area (A, B, Mid). Different kinds landing together count for more than their sum, as an execute's signature. CT calls weigh it as "an execute is coming here" (reinforce/rotate). T calls read defender utility as "this site is watched" (pivot). Reasons name the utility ("Smokes, flashes at B"). It is a score input, never a gate. | `fpsLiveUtilityRead.ts` (new), `fpsLiveOpportunities.ts`, `fpsLiveSimulation.ts` |
| How bots throw | Every throw type that can make the throw is weighed. Calm, a bot uses the type it reaches for first at that distance. Under pressure, time spent looking up at an arc, flight time and a jump or run-up cost more, so a quicker, flatter throw wins when the path allows. A flash may be sent to land and pop. The thrower looks below the launch by the lift a thrown grenade really gets, so the view no longer always tilts up. | `fpsUtilityBrain.ts`, `fpsLiveGrenades.ts`, `fpsLiveSimulation.ts` |
| Punishing an opponent who is not looking | Three answers compete: shoot now, hold the trigger while the hand settles on the head, or put the gun away and walk up with the knife. Each is the chance of finishing the kill before the opponent turns around. That chance comes from the opponent's visible facing, movement, firing or channel, the bot's own expected kill times, its patience, the noise a gunshot makes near other opponents, and whether a knife strike would kill. | `fpsLivePunish.ts` (new), `fpsLiveSimulation.ts` (`punishChoice`) |
| Turning away costs time | Finding a threat far off the crosshair adds reaction time: nothing inside about 20°, up to 0.22 s for a threat directly behind, shortened by awareness. A bot that looked away can be shot meanwhile. | `fpsLivePunish.ts` (`liveTurnAwayReaction`), `fpsLiveSimulation.ts` |
| Buying for teammates | One item at a time, as in CS2: buy it, hand it over, then buy the next. The buyer's own loadout comes last, so a buyer never carries more grenades than one player can. Whatever is left when the freeze ends is dropped where the buyer stands. | `fpsLiveSimulation.ts` (`buyQueues`) |

## Measurements (Fontessa, seeds 101/202/303, 24 rounds, before → after)

| Measure | T before | T after | CT before | CT after |
|---|---|---|---|---|
| Repeated radio lines per round | 14.21 | 5.79 | 10.83 | 4.33 |
| Radio lines per round | 52.6 | 44.0 | 41.0 | 33.9 |
| IGL calls per round | 3.46 | 3.33 | 4.83 | 3.38 |
| Order changes per round | 4.42 | 4.38 | 8.67 | 7.04 |
| AWP holding still | 0% | 11.4% | 13.9% | 51.8% |

- **Throws** (all kinds):

  | Measure | Before | After |
  |---|---|---|
  | Launch pitch above 45° | 57% | 46% |
  | Under pressure, launch pitch above 45° | 52% | 39% |
  | Under pressure, median launch pitch | 46° | 42° |

  Molotovs at 8–20 m now leave at about 14°.
- **Realism scorecard** (`score-cs2-realism.mjs`, 16 rounds):

  | Score | Before | After |
  |---|---|---|
  | All pillars | 83.8 | 86.4 |
  | 8-pillar | 89.7 | 90.9 |
  | 7-pillar | 88.3 | 89.3 |

  The weakest metrics after the change were these:
  - no retakes opened with utility;
  - T trades 8.3% (ideal 19–32%);
  - utility damage per player 1.5;
  - 43.8% of device-carrier deaths isolated.

## Tests

- **New test file.** `src/fpsBotDecisions20261205.test.mjs`, 12/12 pass. It covers:
  - the call loop (1, 1b);
  - losses favouring the full rotation (2);
  - the utility read (3–5);
  - throw choice and the view lift (6–8, the lift strictly);
  - punishing (9);
  - the turn-away cost (10);
  - buying one item at a time (11).
- **Break tests.** Nine deliberate in-place breaks, each reverted, and each failed its test:
  - the event gate;
  - recording the answered loss;
  - the loss term;
  - the utility signature;
  - the heard/seen side gate;
  - the pressure cost;
  - the facing term;
  - the turn-away cost;
  - the one-at-a-time queue.

  Test 1 alone missed the "answer recorded" break: moving the responders onto the site recorded the loss through another path. Test 1b reproduces the screenshot's case, where the call is replaced before anyone arrives, and catches it.
- **Fixtures updated for the new rules** (by both workers):
  - `fpsBridgeBombAndBuy`: passes go one item at a time.
  - `fpsLiveTactics`: no freeze-time jumps.
  - `fpsLiveBrain` and `fpsEngineUpgrades`: the defuse look-down.
  - `fpsLagAndOpenItems`: the new knives.
- **Final run on the combined source of both workers:**
  - `npm run check:game` 961 pass, 27 fail, 10 skipped. Every failure is one of the 29 baseline failures; two of those now pass.
  - `tsc -b`, `npm run build` and the worker bundle (`node --check dist-worker/fps-engine.mjs`) pass.

## Learning

The bots already improve between matches:

- **Team playbooks** pick plays by Thompson sampling from match results.
- **The utility brain** learns throws from real landings.
- **The movement and contact learner** learns from movement and contact outcomes.
- **Tactical opportunity learning** learns from the outcomes of tactical calls.
- **Worker lineages** are promoted after screening and rolled back automatically.

The new utility read feeds the call scores, so the learned call outcomes now include utility-driven calls. The punish choice, the throw-type pressure weighting and the turn-away cost are scored, but not yet learned per player; that is the follow-up.

## Open

- The punish choice, throw weighting and turn-away cost are not learned per player.
- T trades are still low (8.3%), and retakes are not opened with utility.
- No browser check.
- Another agent's in-progress work (aim learning, decision-assertion conversion) shares this working tree. It is not part of this record.
