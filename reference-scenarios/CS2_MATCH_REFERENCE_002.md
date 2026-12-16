# CS2 Simulation — Match Reference Script #002

## Purpose and implementation contract

This is an original fictional CS2 competitive match, not a professional match transcription. Use the round narratives as **behavioral reference material**, not as executable production tactics. The listed winners, timings, kills, errors, and highlights are illustrative outcomes, never required outcomes.

- Do not branch on round number, scenario ID, intended winner, or narrative event order in production AI.
- Controlled initial conditions and deterministic seeds are permitted in test fixtures; the agents must decide and execute subsequent actions independently.
- Use player-local perceptions, imperfect team communications, real navigation, equipment, objective clocks, and mechanical resolution. No omniscient decisions or forced hits, misses, or deaths.
- Map locations are semantic placeholders (A, B, Mid, connectors, entrances, safe routes); bind them only to equivalent reachable geometry. Do not invent a traversable route or utility lineup if the map cannot support it.
- Economy descriptions are illustrative buy intents, not a fixed ledger. Carry actual cash, surviving weapons, loss bonus, plant rewards, and purchase costs through each simulated match. Reject unaffordable buys; use legal alternatives instead.
- Keep team identities as tendencies, not deterministic modifiers. No artificial comeback assistance, forced momentum, or highlight quotas.

## Match overview — The dominant team collapses

- Teams: **Sentinel** vs **Revenant**.
- Format: MR12 regulation.
- Player IDs below remain associated with the same team through side switches.
- Reference final: **Sentinel 11–13 Revenant**.
- First half: 10–2; second half: 1–11.
- All scores are listed in Sentinel–Revenant order.

## Team identities and player profiles

| Team | Identity | Vulnerability |
|---|---|---|
| Sentinel | High-coordination CT setups, strong mechanics, confident calling | Becomes predictable; can overreact to losing control |
| Revenant | Slow-starting, flexible, resilient | Initially indecisive and poor at synchronizing |

| ID | Player tendency |
|---|---|
| S1 | IGL, assertive, reluctant to abandon a successful plan |
| S2 | Entry, momentum-driven |
| S3 | Rifler, reliable trader |
| S4 | AWPer, confident but disciplined when supported |
| S5 | Lurker, independent |
| R1 | IGL, reflective and adaptive |
| R2 | Entry, initially hesitant |
| R3 | Rifler, calm under pressure |
| R4 | Support/AWPer, resource-conscious |
| R5 | Lurker, patient and observant |

Roles are flexible according to side, equipment, spawn, availability, and live conditions.


---

## First half — Sentinel CT / Revenant T

### Round 1 — Pistol crossfire

**Reference outcome: Sentinel wins (1–0).**

**Opening / economy:** Pistol buys; Revenant attempts a contact A hit.

**Reference sequence:**

1. R2 exposes himself before R3 is in trade range.
2. S2 falls back after a hit and S3 covers the next entry.
3. Revenant plants with two survivors but Sentinel retakes with three; the kit carrier defuses.

**Behaviors tested:** Crossfire, cover, delayed trades, kit awareness.

### Round 2 — Force-buy resistance

**Reference outcome: Sentinel wins (2–0).**

**Opening / economy:** Sentinel converts with SMGs/rifles; Revenant invests after the plant if affordable.

**Reference sequence:**

1. A pistol player lands a close-range opening kill.
2. Sentinel abandons the chase and regroups.
3. The recovered SMG gives Revenant a second kill, but Sentinel clears the site and keeps three guns.

**Behaviors tested:** Anti-force discipline, gun recovery, economic damage.

### Round 3 — Quiet anti-eco

**Reference outcome: Sentinel wins (3–0).**

**Opening / economy:** Revenant saves toward rifles; Sentinel retains weapons.

**Reference sequence:**

1. Revenant waits for an isolated defender who never pushes.
2. Sentinel holds range and uses a late flash to deny entry.
3. The round ends on time as the last attacker disengages.

**Behaviors tested:** Anti-eco spacing, time expiry, conservative survival.

### Round 4 — First gun round shutdown

**Reference outcome: Sentinel wins (4–0).**

**Opening / economy:** Both sides field rifles; S4 can buy an AWP only if affordable.

**Reference sequence:**

1. R1 calls a B split.
2. One group is delayed by a smoke and the other advances anyway.
3. S4 takes one pick then yields the angle; the remaining defenders trade the isolated attackers.

**Behaviors tested:** Arrival synchronization, AWPer reposition, incomplete execution.

### Round 5 — The first opening

**Reference outcome: Revenant wins (4–1).**

**Opening / economy:** Revenant uses a mixed buy or retained rifles.

**Reference sequence:**

1. R5 identifies an uncontested connector after observing the usual early utility.
2. R1 delays the main group until R5 reports contact.
3. A defender rotates late; Revenant plants and wins a narrow post-plant.

**Behaviors tested:** Map control, information decay, lurker timing.

### Round 6 — Punishing the repeat

**Reference outcome: Sentinel wins (5–1).**

**Opening / economy:** Sentinel rebuys from reserves; Revenant retains weapons.

**Reference sequence:**

1. Revenant repeats its successful connector plan.
2. Sentinel adjusts the defender covering that route, based on prior contact.
3. R5 loses the duel and the main group stalls; two attackers save when the plant becomes unlikely.

**Behaviors tested:** Opponent adaptation, save threshold, plan invalidation.

### Round 7 — False confidence in a gap

**Reference outcome: Sentinel wins (6–1).**

**Opening / economy:** Revenant uses retained guns plus affordable equipment.

**Reference sequence:**

1. R1 interprets silence at Mid as absence.
2. A passive defender reveals himself only after the first attacker passes.
3. The bomb is dropped; a recovery attempt fails under overlapping sightlines.

**Behaviors tested:** Negative information, bomb recovery, passive defense.

### Round 8 — AWP support failure

**Reference outcome: Sentinel wins (7–1).**

**Opening / economy:** Revenant buys only what it can afford, with a long-range weapon if viable.

**Reference sequence:**

1. R4 wins an initial long duel but has no teammate close enough to trade a second peek.
2. S4 changes elevation using accessible map geometry.
3. Sentinel recovers control, and Revenant fails its late entry.

**Behaviors tested:** Support range, elevation, exposure, re-peek risk.

### Round 9 — The delayed flash

**Reference outcome: Sentinel wins (8–1).**

**Opening / economy:** Revenant has limited utility.

**Reference sequence:**

1. R2 advances on a spoken cue but the support player is still moving.
2. The flash arrives after the entry has already fallen.
3. Sentinel retakes space rather than rushing the remaining players; the bomb never reaches site.

**Behaviors tested:** Communication delay, utility release timing, abort logic.

### Round 10 — A messy breakthrough

**Reference outcome: Revenant wins (8–2).**

**Opening / economy:** Revenant retains or purchases a mixed buy.

**Reference sequence:**

1. R3 survives a duel with low health and drops out of the entry role.
2. R4 replaces him at the front; R5 cuts off a rotation.
3. Sentinel attempts a retake but saves its last rifle when the clock runs low.

**Behaviors tested:** Health-dependent role exchange, dynamic objective decisions.

### Round 11 — The isolated hero

**Reference outcome: Sentinel wins (9–2).**

**Opening / economy:** Sentinel has stronger equipment; Revenant rebuilds.

**Reference sequence:**

1. R2 finds an opening, then overextends and loses contact with his support.
2. R3 tries to trade but cannot see the defender.
3. Sentinel turns a 4v5 into a clean elimination without chasing beyond its defensive space.

**Behaviors tested:** Advantage recovery, trade feasibility, disciplined defense.

### Round 12 — Half-ending denial

**Reference outcome: Sentinel wins (10–2).**

**Opening / economy:** Both teams buy within their means; no need to carry cash across halftime.

**Reference sequence:**

1. Revenant moves toward A, then backs away when counter-utility lands.
2. The alternative B route takes longer than R1 expects.
3. A last-second plant is interrupted and Sentinel wins by time.

**Behaviors tested:** Travel estimates, deadline reasoning, plant interruption.


---

## Second half — Sentinel T / Revenant CT

### Round 13 — Pistol reset

**Reference outcome: Revenant wins (10–3).**

**Opening / economy:** Halftime cash resets; Sentinel attempts a fast A hit.

**Reference sequence:**

1. R2 yields the first angle and survives.
2. R3 trades a defender's death and the site remains contested.
3. Sentinel plants, but its last attacker is caught during a coordinated retake.

**Behaviors tested:** Side-switch role changes, pistol retake, kit/time tradeoff.

### Round 14 — A conversion with losses

**Reference outcome: Revenant wins (10–4).**

**Opening / economy:** Revenant buys after winning pistol; Sentinel force buys if viable.

**Reference sequence:**

1. Sentinel gets a close-range kill and recovers a weapon.
2. Revenant rotates its wounded anchor away from the busiest entrance.
3. Sentinel cannot plant; Revenant survives with only two weapons.

**Behaviors tested:** Weak-equipment threat, relief rotation, conversion cost.

### Round 15 — A controlled anti-eco

**Reference outcome: Revenant wins (10–5).**

**Opening / economy:** Sentinel makes a low buy to rebuild.

**Reference sequence:**

1. Revenant refuses early fights.
2. Sentinel attempts a grouped contact play but a defensive flash disrupts it.
3. Defenders preserve four weapons and recover equipment after the round ends.

**Behaviors tested:** Economy preservation, spacing, calm low-variance win.

### Round 16 — The last clean execute

**Reference outcome: Sentinel wins (11–5).**

**Opening / economy:** Sentinel buys rifles and utility; Revenant retains guns.

**Reference sequence:**

1. S1 delays the hit until the opposing utility dissipates.
2. S2 and S3 enter together; S5 catches a late rotation.
3. Revenant elects to save two rifles rather than force an unfavorable retake.

**Behaviors tested:** Resource-aware timing, successful structure, retake triage.

### Round 17 — A familiar pattern

**Reference outcome: Revenant wins (11–6).**

**Opening / economy:** Revenant retains two rifles and fills gaps as funds allow.

**Reference sequence:**

1. Sentinel opens with the same visible setup as its previous win.
2. R1 keeps the anchor instead of rotating immediately.
3. Sentinel's split arrives into a prepared crossfire and the bomb falls outside site.

**Behaviors tested:** Historical inference, anchor discipline, plan familiarity.

### Round 18 — Confidence turns into haste

**Reference outcome: Revenant wins (11–7).**

**Opening / economy:** Sentinel rebuys from reserves where possible.

**Reference sequence:**

1. S2 sees a briefly exposed defender and chases before S3 is ready.
2. R3 breaks contact and receives support.
3. Sentinel loses two isolated engagements; S1's attempted regroup comes too late.

**Behaviors tested:** Risk calibration, pursuit limits, partner support.

### Round 19 — Abort and fail again

**Reference outcome: Revenant wins (11–8).**

**Opening / economy:** Sentinel has a mixed buy after consecutive losses.

**Reference sequence:**

1. A blocked entrance forces S1 to cancel the A plan.
2. The regroup is fragmented; S5 does not receive the update promptly.
3. The late B approach fails when the bomb carrier cannot reach the plant area in time.

**Behaviors tested:** Plan versioning, acknowledgment, travel deadlines.

### Round 20 — The economic squeeze

**Reference outcome: Revenant wins (11–9).**

**Opening / economy:** Sentinel buys selectively; Revenant has stronger gear.

**Reference sequence:**

1. Sentinel's saved rifle opens the round with a kill.
2. Revenant denies access to the fallen weapon and plays the remaining time.
3. Sentinel loses the rifle attempting a late objective push.

**Behaviors tested:** Equipment denial, economic damage, objective priority.

### Round 21 — Failed trade under pressure

**Reference outcome: Revenant wins (11–10).**

**Opening / economy:** Sentinel rebuilds toward rifles; Revenant retains much of its gear.

**Reference sequence:**

1. S3 plans to trade S2, but a smoke and body collision delay the follow-up.
2. S2 loses contact with the defender; S3 enters without a fresh location.
3. Revenant's anchor survives and the rotating support arrives.

**Behaviors tested:** Choke congestion, dynamic trade paths, last-known uncertainty.

### Round 22 — The lead disappears

**Reference outcome: Revenant wins (11–11).**

**Opening / economy:** Sentinel invests in a viable full or mixed buy.

**Reference sequence:**

1. Sentinel establishes a 4v2 post-plant.
2. One player hunts a defender; another leaves cover to help.
3. Revenant isolates both, takes the remaining 2v2, and defuses with a kit.

**Behaviors tested:** Advantage management, discipline, coordinated comeback.

### Round 23 — Match-point hesitation

**Reference outcome: Revenant wins (11–12).**

**Opening / economy:** Revenant has regained economic stability; Sentinel buys what it can.

**Reference sequence:**

1. S1 considers a slow default after earlier failures.
2. R5 gathers information without committing; R1 shifts only one defender.
3. Sentinel waits too long and loses a rushed entry as the clock expires.

**Behaviors tested:** Risk under pressure, information-driven rotation, tempo control.

### Round 24 — The final reversal

**Reference outcome: Revenant wins (11–13).**

**Opening / economy:** Sentinel spends remaining affordable resources; Revenant has a stable buy.

**Reference sequence:**

1. S2 wins an opening duel and Sentinel reaches B in a 3v2.
2. R3 survives a failed retake entry by retreating and reconnecting with R4.
3. A distracted attacker loses bomb coverage; the two defenders win the remaining fights and defuse.

**Behaviors tested:** Recovery after failed contact, objective coverage, composure.

---

## Round progression

| Round | Winner | Score | Scenario |
|---:|---|---|---|
| 1 | Sentinel | 1–0 | Pistol crossfire |
| 2 | Sentinel | 2–0 | Force-buy resistance |
| 3 | Sentinel | 3–0 | Quiet anti-eco |
| 4 | Sentinel | 4–0 | First gun round shutdown |
| 5 | Revenant | 4–1 | The first opening |
| 6 | Sentinel | 5–1 | Punishing the repeat |
| 7 | Sentinel | 6–1 | False confidence in a gap |
| 8 | Sentinel | 7–1 | AWP support failure |
| 9 | Sentinel | 8–1 | The delayed flash |
| 10 | Revenant | 8–2 | A messy breakthrough |
| 11 | Sentinel | 9–2 | The isolated hero |
| 12 | Sentinel | 10–2 | Half-ending denial |
| 13 | Revenant | 10–3 | Pistol reset |
| 14 | Revenant | 10–4 | A conversion with losses |
| 15 | Revenant | 10–5 | A controlled anti-eco |
| 16 | Sentinel | 11–5 | The last clean execute |
| 17 | Revenant | 11–6 | A familiar pattern |
| 18 | Revenant | 11–7 | Confidence turns into haste |
| 19 | Revenant | 11–8 | Abort and fail again |
| 20 | Revenant | 11–9 | The economic squeeze |
| 21 | Revenant | 11–10 | Failed trade under pressure |
| 22 | Revenant | 11–11 | The lead disappears |
| 23 | Revenant | 11–12 | Match-point hesitation |
| 24 | Revenant | 11–13 | The final reversal |

## Cross-round continuity

- R5's connector success in R5 and failure in R6 must be explained by observations and defensive changes, not a round-index rule.
- Sentinel wins 10 first-half rounds, but halftime resets equipment and cash; its former CT success does not grant a T-side bonus.
- R16 is a genuinely successful Sentinel execute; Revenant can learn from it only through information its players actually acquire.
- R17–24 illustrate a feedback loop of failed plans, depleted resources, and changing risk. Pressure is a possible behavioral influence, not a guaranteed debuff.
- The comeback is rare but legal: Sentinel leads 10–2 at halftime and 11–5 after R16, then loses eight consecutive rounds.

## Isolated validation fixtures

These fixtures are optional test-harness starting conditions. None guarantees the reference outcome. Initialize only legal state and use the real game rules.

| Fixture | Starting condition | Observable capability |
|---|---|---|
| Aborted regroup | Two groups have different plan versions; a valid alternative route exists | Acknowledgment, timeout, replanning |
| Advantage collapse | 4v2 post-plant with varied coverage and risk profiles | Optional hunting versus objective preservation |
| Repeated opening | Prior contact records with differing freshness | Defensive adjustments without hidden knowledge |
| Pressure and recovery | Identical state, differing recent performance history | Calibrated risk without forced errors |

## Review and acceptance

1. Verify each reference behavior has an existing or proposed generic capability, with source locations and evidence. Mark missing capabilities explicitly rather than assuming they exist.
2. Test representative fixtures with at least 30 independent seeds initially; expand the sample for rare events. Record seed, map, initial state and configuration. This is exploratory coverage, not a universal statistical threshold.
3. Log local observations, communication receipt, candidate decisions, chosen action, reason, objective/economy state, path, utility and mechanical resolution. Distinguish what the player knew from global debug truth.
4. Test a counterfactual by changing one relevant condition (e.g., a delayed teammate, a different smoke, a blocked route, or a recovered weapon). Decisions should respond when that change is observable and relevant.
5. Confirm alternative outcomes remain possible. A reference win is not a pass criterion; a legal, believable causal sequence is. Do not tune the engine to reproduce the target score.
6. Categorize failures as perception, decision, coordination, navigation, mechanics, economy/objective rules, or telemetry. Fix shared mechanisms rather than adding scenario-specific branches.
7. Compare full autonomous matches before and after changes using round-duration, engagement, buy, utility, trade, plant/defuse, save, and outcome distributions. Investigate degenerate repetition and preserve ordinary rounds.

**Final principle:** The reference demonstrates what could happen, not what must happen.
