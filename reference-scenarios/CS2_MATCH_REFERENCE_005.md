# CS2 Simulation — Match Reference Script #005

## Purpose and implementation contract

This is an original fictional CS2 competitive match, not a professional match transcription. Use the round narratives as **behavioral reference material**, not as executable production tactics. The listed winners, timings, kills, errors, and highlights are illustrative outcomes, never required outcomes.

- Do not branch on round number, scenario ID, intended winner, or narrative event order in production AI.
- Controlled initial conditions and deterministic seeds are permitted in test fixtures; the agents must decide and execute subsequent actions independently.
- Use player-local perceptions, imperfect team communications, real navigation, equipment, objective clocks, and mechanical resolution. No omniscient decisions or forced hits, misses, or deaths.
- Map locations are semantic placeholders (A, B, Mid, connectors, entrances, safe routes); bind them only to equivalent reachable geometry. Do not invent a traversable route or utility lineup if the map cannot support it.
- Economy descriptions are illustrative buy intents, not a fixed ledger. Carry actual cash, surviving weapons, loss bonus, plant rewards, and purchase costs through each simulated match. Reject unaffordable buys; use legal alternatives instead.
- Keep team identities as tendencies, not deterministic modifiers. No artificial comeback assistance, forced momentum, or highlight quotas.

## Match overview — Overtime thriller

- Teams: **Helix** vs **Phantom**.
- Format: MR12 regulation with MR3 overtime.
- Player IDs below remain associated with the same team through side switches.
- Reference final: **Helix 16–14 Phantom**.
- First half: 6–6; second half: 6–6.
- Overtime: 4–2.
- All scores are listed in Helix–Phantom order.

## Team identities and player profiles

| Team | Identity | Vulnerability |
|---|---|---|
| Helix | Strong mid-round calling and mechanical consistency | Occasionally overcomplicates simple decisions |
| Phantom | Creative plays and clutch composure | Coordination can degrade in chaotic engagements |

| ID | Player tendency |
|---|---|
| H1 | IGL, analytical, prioritizes objective clock |
| H2 | Entry, confident but receptive to support |
| H3 | Rifler, strong trading and movement |
| H4 | AWPer/support, disciplined |
| H5 | Lurker, patient and mechanically calm |
| P1 | IGL, improvisational |
| P2 | Entry, explosive |
| P3 | Rifler, adaptive |
| P4 | AWPer, opportunistic |
| P5 | Lurker, independent and composed |

Roles are flexible according to side, equipment, spawn, availability, and live conditions.


---

## First half — Helix T / Phantom CT

### Round 1 — Pistol information trap

**Reference outcome: Phantom wins (0–1).**

**Opening / economy:** Regulation pistol buys.

**Reference sequence:**

1. H5 sees a defender retreat and reports last-known position.
2. Helix advances into apparently open space but encounters a second defender.
3. Phantom trades and completes a retake with a kit.

**Behaviors tested:** Incomplete clearing, defensive depth, pistol retake.

### Round 2 — Clean conversion

**Reference outcome: Phantom wins (0–2).**

**Opening / economy:** Phantom upgrades; Helix saves or force buys affordably.

**Reference sequence:**

1. Helix tries to obtain a close-range kill but defenders hold their spacing.
2. Phantom disengages from unnecessary duels.
3. Helix cannot plant and Phantom retains four weapons.

**Behaviors tested:** Routine conversion, economy, restraint.

### Round 3 — The first gunfight swing

**Reference outcome: Helix wins (1–2).**

**Opening / economy:** Helix buys rifles when affordable; Phantom retains equipment.

**Reference sequence:**

1. H2 misses his first burst and retreats rather than continuing a moving spray.
2. H3 trades after the defender pursues.
3. Helix takes the site and wins a 2v2 post-plant.

**Behaviors tested:** Gunplay recovery, pursuit risk, trade timing.

### Round 4 — A plant interrupted and recovered

**Reference outcome: Helix wins (2–2).**

**Opening / economy:** Both sides purchase or retain legal equipment.

**Reference sequence:**

1. H1 starts planting but stops after receiving credible contact.
2. H2 covers the exposed approach, allowing H1 to retry.
3. Helix survives the final retake with one player.

**Behaviors tested:** Interruptible objectives, cover assignment, clock.

### Round 5 — The unobserved flank

**Reference outcome: Phantom wins (2–3).**

**Opening / economy:** Phantom buys around available guns.

**Reference sequence:**

1. Helix establishes a site advantage but leaves a connector unobserved.
2. P5 arrives late and creates pressure from another direction.
3. Phantom retakes after the attackers turn their attention away from the bomb.

**Behaviors tested:** Coverage gaps, flank timing, divided attention.

### Round 6 — Noisy footsteps, wrong inference

**Reference outcome: Helix wins (3–3).**

**Opening / economy:** Helix uses a mixed or full buy depending on losses.

**Reference sequence:**

1. Phantom hears one attacker running and shifts a supporting defender.
2. H5 moves quietly elsewhere and reports a gap.
3. Helix converts the resulting split before Phantom corrects its setup.

**Behaviors tested:** Sound uncertainty, incomplete team inference, split.

### Round 7 — A wall penetration surprise

**Reference outcome: Phantom wins (3–4).**

**Opening / economy:** Both sides use feasible purchases; map has appropriate penetrable surface.

**Reference sequence:**

1. H3 ducks behind a thin surface after taking contact.
2. P3 fires at the last-known position; a physically resolved shot penetrates and eliminates H3.
3. Phantom holds the resulting advantage without assuming other hidden enemies are present.

**Behaviors tested:** Material penetration, uncertain shots, no hidden hit guarantees.

### Round 8 — One flash, two outcomes

**Reference outcome: Helix wins (4–4).**

**Opening / economy:** Helix has sufficient utility or a viable retained buy.

**Reference sequence:**

1. H4 throws a flash to support H2, who advances slightly early and is partially blinded.
2. H3 waits for the effect to clear and trades a defender.
3. Helix recovers its initial mistake and wins the round.

**Behaviors tested:** Flash geometry, friendly flash, recovery.

### Round 9 — Clock runs out

**Reference outcome: Phantom wins (4–5).**

**Opening / economy:** Helix buys within its means; Phantom maintains coverage.

**Reference sequence:**

1. H1 cancels two possible executes after new contact.
2. H5's late information is useful but the bomb carrier is too far away.
3. Phantom holds cover and the attackers run out of time.

**Behaviors tested:** Replanning cost, deadlines, commitment thresholds.

### Round 10 — The dropped bomb recovery

**Reference outcome: Helix wins (5–5).**

**Opening / economy:** Helix retains or buys a viable rifle group.

**Reference sequence:**

1. H2 falls while carrying the bomb outside site.
2. H1 reroutes available teammates to cover the pickup.
3. H3 retrieves it after the defenders change position; Helix plants and wins.

**Behaviors tested:** Bomb ownership, recovery planning, protection.

### Round 11 — A 1v1 fake defuse

**Reference outcome: Phantom wins (5–6).**

**Opening / economy:** Phantom buys what it can afford.

**Reference sequence:**

1. Helix plants and the round becomes a 1v1.
2. P5 briefly starts the defuse, then stops after hearing movement.
3. H5 exposes himself before confirming the defuse; P5 wins the duel and has time to finish.

**Behaviors tested:** Defuse state, audio cues, deception, time feasibility.

### Round 12 — Last-second plant

**Reference outcome: Helix wins (6–6).**

**Opening / economy:** Both teams spend feasible resources before halftime.

**Reference sequence:**

1. Helix reaches A late after a contested rotation.
2. H3 covers while H1 begins a plant with enough time remaining.
3. The bomb is planted just before expiry; Phantom loses the final duel.

**Behaviors tested:** Plant duration, time-aware urgency, pressure mechanics.


---

## Second half — Helix CT / Phantom T

### Round 13 — Retake pistol discipline

**Reference outcome: Helix wins (7–6).**

**Opening / economy:** Halftime reset; both sides pistol buy.

**Reference sequence:**

1. Phantom gets a quick plant after two opening exchanges.
2. Helix's remaining defenders approach together instead of taking separate fights.
3. H3 covers the kit carrier and Helix defuses.

**Behaviors tested:** Pistol retake, synchronization, objective support.

### Round 14 — Anti-force damage control

**Reference outcome: Helix wins (8–6).**

**Opening / economy:** Helix upgrades; Phantom buys cheap weapons or saves.

**Reference sequence:**

1. Phantom surprises H2 at close range and retrieves his gun.
2. Helix uses range and waits for support rather than chasing.
3. Phantom cannot finish its site take; Helix keeps three weapons.

**Behaviors tested:** Force-buy threat, recovered weapons, disciplined response.

### Round 15 — Unexpected contact execute

**Reference outcome: Phantom wins (8–7).**

**Opening / economy:** Phantom buys rifles if affordable.

**Reference sequence:**

1. Phantom replaces its usual utility-heavy opening with a quiet contact approach.
2. P2 delays revealing himself until P3 is in range.
3. Helix rotates after contact but cannot prevent the plant; Phantom holds the site.

**Behaviors tested:** Tempo variation, trade windows, late detection.

### Round 16 — The smoke push gamble

**Reference outcome: Phantom wins (8–8).**

**Opening / economy:** Both teams purchase from legal cash.

**Reference sequence:**

1. P2 crosses a smoke before P3 can support him.
2. He finds a defender looking elsewhere, but the defender turns and returns fire.
3. P3 arrives in time to trade; Phantom converts a narrow site advantage.

**Behaviors tested:** Visibility, reaction latency, smoke risk, trade uncertainty.

### Round 17 — A failed jump and recovery

**Reference outcome: Helix wins (9–8).**

**Opening / economy:** Helix retains or buys a mixed rifle setup.

**Reference sequence:**

1. H4 attempts a jump onto supported terrain and fails to land correctly.
2. He abandons the elevated angle rather than repeatedly forcing it.
3. H3 covers the replacement position, and Helix wins a late defense.

**Behaviors tested:** Movement failure, terrain feasibility, alternative positioning.

### Round 18 — Retake without enough time

**Reference outcome: Phantom wins (9–9).**

**Opening / economy:** Phantom has a viable buy; Helix replaces losses affordably.

**Reference sequence:**

1. Phantom plants after a 3v3 site fight.
2. Helix loses one defender during the retake and remaining time falls below a feasible defuse window.
3. The surviving CTs disengage and preserve their weapons.

**Behaviors tested:** Objective clock, aborted retake, save timing.

### Round 19 — The smoke defuse

**Reference outcome: Helix wins (10–9).**

**Opening / economy:** Helix reuses saved weapons and buys available utility.

**Reference sequence:**

1. A 2v1 post-plant leaves H3 with a smoke and H4 with a kit.
2. Smoke obscures the defuser; the attacker fires toward a guessed position but misses.
3. H3 covers the likely approach and H4 completes the defuse.

**Behaviors tested:** Occlusion, sound, probabilistic shooting, objective commitment.

### Round 20 — Counter-flank

**Reference outcome: Phantom wins (10–10).**

**Opening / economy:** Phantom buys within budget.

**Reference sequence:**

1. H5 attempts a delayed rotation based on the attacker's visible commitment.
2. P5 remains watching a plausible flank rather than chasing kills.
3. P5 wins the duel, allowing Phantom to secure its post-plant.

**Behaviors tested:** Flank anticipation, discipline, last-known evidence.

### Round 21 — Reload vulnerability

**Reference outcome: Helix wins (11–10).**

**Opening / economy:** Helix rebuys when feasible; Phantom retains equipment.

**Reference sequence:**

1. H2 expends much of his magazine during a contested entry defense.
2. He retreats to reload while H3 takes over the angle.
3. Phantom pressures during the transition, but H3 holds long enough for H2 to return.

**Behaviors tested:** Ammo awareness, reload commitment, shared coverage.

### Round 22 — The two-player recovery

**Reference outcome: Phantom wins (11–11).**

**Opening / economy:** Phantom has a mixed or full buy.

**Reference sequence:**

1. Phantom loses its first three players but the remaining pair retrieve the bomb.
2. Helix sends isolated defenders forward and loses two duels.
3. Phantom secures the plant and converts the resulting 2v1.

**Behaviors tested:** Advantage misuse, bomb recovery, isolated engagements.

### Round 23 — Regulation match point

**Reference outcome: Helix wins (12–11).**

**Opening / economy:** Helix purchases within current reserves.

**Reference sequence:**

1. Phantom opens with pressure at both sites but H1 avoids an unsupported full rotation.
2. The A anchor survives long enough for help to arrive.
3. Helix wins with a single defender remaining.

**Behaviors tested:** Rotation restraint, anchor survival, pressure.

### Round 24 — Forcing overtime

**Reference outcome: Phantom wins (12–12).**

**Opening / economy:** Phantom spends available regulation funds; Helix retains or replaces equipment.

**Reference sequence:**

1. Helix gains a 3v2 advantage but loses one defender during a poorly synchronized peek.
2. Phantom plants with seconds remaining and the surviving pair establish viable coverage.
3. The retake fails after H4's last shot misses; regulation ends 12–12.

**Behaviors tested:** Late commitment, mechanical uncertainty, match-point recovery.


---

## Overtime first half — Helix CT / Phantom T

### Round 25 — Overtime equipment reset

**Reference outcome: Helix wins (13–12).**

**Opening / economy:** Apply configured overtime starting money and reset rules; no regulation gear carryover.

**Reference sequence:**

1. Phantom attempts an early split against a familiar setup.
2. Helix changes the anchor's angle after prior contact history, not because of round number.
3. The defense holds with two survivors.

**Behaviors tested:** OT reset, opponent adaptation, role continuity.

### Round 26 — An overtime clutch

**Reference outcome: Phantom wins (13–13).**

**Opening / economy:** Both sides purchase from actual OT funds.

**Reference sequence:**

1. Helix stops the first attack but leaves P5 in a 1v2 with the bomb.
2. P5 plants after breaking contact and changes position before the retake.
3. The defenders expose themselves separately and P5 wins both duels.

**Behaviors tested:** Clutch decisions, objective use, isolation, alternative outcomes.

### Round 27 — Utility exhausted

**Reference outcome: Helix wins (14–13).**

**Opening / economy:** OT cash and equipment carry across the three-round half according to rules.

**Reference sequence:**

1. Phantom spends early utility on a contested default.
2. Helix delays rather than fighting every piece of map control.
3. The late site entry has inadequate support and Helix holds the defense.

**Behaviors tested:** Utility budget, patience, timed defense.


---

## Overtime second half — Helix T / Phantom CT

### Round 28 — Overtime side switch

**Reference outcome: Phantom wins (14–14).**

**Opening / economy:** Apply configured OT half reset; Helix becomes T.

**Reference sequence:**

1. Helix runs a coordinated B attack but P4 wins an early duel and disengages.
2. P3 supports from a different angle, denying the trade.
3. Helix's fallback takes too long and Phantom wins.

**Behaviors tested:** Side switch, AWPer support, replanning latency.

### Round 29 — The improvised split

**Reference outcome: Helix wins (15–14).**

**Opening / economy:** Helix buys from its actual OT funds.

**Reference sequence:**

1. H5 encounters unexpected pressure at the planned connector and reports that it is contested.
2. H1 selects a different reachable route; H2 waits for the revised readiness cue.
3. Helix plants and wins the 2v2.

**Behaviors tested:** Dynamic execute, route validation, shared plan updates.

### Round 30 — The final 2v2

**Reference outcome: Helix wins (16–14).**

**Opening / economy:** Both teams spend affordable resources; no further half before a match win.

**Reference sequence:**

1. Helix reaches a late plant with two players alive.
2. P3 attempts a retake, trades H2 but loses his teammate to H5.
3. H5 hears the defuse begin, waits until a feasible contest window, and wins the final duel; the bomb detonates.

**Behaviors tested:** 1v1 uncertainty, defuse timing, sound cues, objective victory.

---

## Round progression

| Round | Winner | Score | Scenario |
|---:|---|---|---|
| 1 | Phantom | 0–1 | Pistol information trap |
| 2 | Phantom | 0–2 | Clean conversion |
| 3 | Helix | 1–2 | The first gunfight swing |
| 4 | Helix | 2–2 | A plant interrupted and recovered |
| 5 | Phantom | 2–3 | The unobserved flank |
| 6 | Helix | 3–3 | Noisy footsteps, wrong inference |
| 7 | Phantom | 3–4 | A wall penetration surprise |
| 8 | Helix | 4–4 | One flash, two outcomes |
| 9 | Phantom | 4–5 | Clock runs out |
| 10 | Helix | 5–5 | The dropped bomb recovery |
| 11 | Phantom | 5–6 | A 1v1 fake defuse |
| 12 | Helix | 6–6 | Last-second plant |
| 13 | Helix | 7–6 | Retake pistol discipline |
| 14 | Helix | 8–6 | Anti-force damage control |
| 15 | Phantom | 8–7 | Unexpected contact execute |
| 16 | Phantom | 8–8 | The smoke push gamble |
| 17 | Helix | 9–8 | A failed jump and recovery |
| 18 | Phantom | 9–9 | Retake without enough time |
| 19 | Helix | 10–9 | The smoke defuse |
| 20 | Phantom | 10–10 | Counter-flank |
| 21 | Helix | 11–10 | Reload vulnerability |
| 22 | Phantom | 11–11 | The two-player recovery |
| 23 | Helix | 12–11 | Regulation match point |
| 24 | Phantom | 12–12 | Forcing overtime |
| 25 | Helix | 13–12 | Overtime equipment reset |
| 26 | Phantom | 13–13 | An overtime clutch |
| 27 | Helix | 14–13 | Utility exhausted |
| 28 | Phantom | 14–14 | Overtime side switch |
| 29 | Helix | 15–14 | The improvised split |
| 30 | Helix | 16–14 | The final 2v2 |

## Cross-round continuity

- Regulation is 12–12, with six wins per team in each half. Helix leads 12–11 before Phantom forces overtime.
- The reference uses MR3 overtime (two three-round halves, first to 16 in the first overtime set). The example assumes the second regulation half's sides continue into the first OT half; use the configured competitive ruleset for side order and reset behavior.
- No universal overtime starting cash is assumed: tournament and simulation settings can differ. Use the actual configured amount and reset policy, not a hardcoded narrative value.
- R4, R11, R12, R18, R19 and R30 rely on feasible objective durations. Do not let a plant or defuse finish after its deadline; validate actual start/stop and completion events.
- R7, R17 and R19 require implemented surface penetration, movement and smoke occlusion. Unsupported capabilities should be flagged rather than faked.
- Helix wins 16–14 after splitting the first two OT rounds and winning three of the remaining four; the win is illustrative only.

## Isolated validation fixtures

These fixtures are optional test-harness starting conditions. None guarantees the reference outcome. Initialize only legal state and use the real game rules.

| Fixture | Starting condition | Observable capability |
|---|---|---|
| Interrupted plant | Legal plant location, enough time, credible incoming contact | Cancellation and retry without illegal completion |
| Smoke defuse | Planted bomb, smoke, kit, attacker with incomplete visibility | Occlusion, uncertain shots, objective timing |
| Surface penetration | Supported material, legal shot geometry, last-known target | Physical damage resolution without omniscience |
| Failed movement | Reachable alternative, failed jump or boost | Recovery without teleportation or infinite retry |
| Overtime lifecycle | 12–12 regulation state | Correct MR3 side/reset/termination transitions |
| Last-second objective | Vary plant/defuse start time across legal deadline | Exact completion or failure according to clock |

## Review and acceptance

1. Verify each reference behavior has an existing or proposed generic capability, with source locations and evidence. Mark missing capabilities explicitly rather than assuming they exist.
2. Test representative fixtures with at least 30 independent seeds initially; expand the sample for rare events. Record seed, map, initial state and configuration. This is exploratory coverage, not a universal statistical threshold.
3. Log local observations, communication receipt, candidate decisions, chosen action, reason, objective/economy state, path, utility and mechanical resolution. Distinguish what the player knew from global debug truth.
4. Test a counterfactual by changing one relevant condition (e.g., a delayed teammate, a different smoke, a blocked route, or a recovered weapon). Decisions should respond when that change is observable and relevant.
5. Confirm alternative outcomes remain possible. A reference win is not a pass criterion; a legal, believable causal sequence is. Do not tune the engine to reproduce the target score.
6. Categorize failures as perception, decision, coordination, navigation, mechanics, economy/objective rules, or telemetry. Fix shared mechanisms rather than adding scenario-specific branches.
7. Compare full autonomous matches before and after changes using round-duration, engagement, buy, utility, trade, plant/defuse, save, and outcome distributions. Investigate degenerate repetition and preserve ordinary rounds.

**Final principle:** The reference demonstrates what could happen, not what must happen.
