# CS2 Simulation — Match Reference Script #003

## Purpose and implementation contract

This is an original fictional CS2 competitive match, not a professional match transcription. Use the round narratives as **behavioral reference material**, not as executable production tactics. The listed winners, timings, kills, errors, and highlights are illustrative outcomes, never required outcomes.

- Do not branch on round number, scenario ID, intended winner, or narrative event order in production AI.
- Controlled initial conditions and deterministic seeds are permitted in test fixtures; the agents must decide and execute subsequent actions independently.
- Use player-local perceptions, imperfect team communications, real navigation, equipment, objective clocks, and mechanical resolution. No omniscient decisions or forced hits, misses, or deaths.
- Map locations are semantic placeholders (A, B, Mid, connectors, entrances, safe routes); bind them only to equivalent reachable geometry. Do not invent a traversable route or utility lineup if the map cannot support it.
- Economy descriptions are illustrative buy intents, not a fixed ledger. Carry actual cash, surviving weapons, loss bonus, plant rewards, and purchase costs through each simulated match. Reject unaffordable buys; use legal alternatives instead.
- Keep team identities as tendencies, not deterministic modifiers. No artificial comeback assistance, forced momentum, or highlight quotas.

## Match overview — Aggressive versus passive

- Teams: **Blitz** vs **Bastion**.
- Format: MR12 regulation.
- Player IDs below remain associated with the same team through side switches.
- Reference final: **Blitz 13–9 Bastion**.
- First half: 5–7; second half: 8–2.
- All scores are listed in Blitz–Bastion order.

## Team identities and player profiles

| Team | Identity | Vulnerability |
|---|---|---|
| Blitz | High tempo, initiative, fluid roles | Exposes isolated players, can waste utility |
| Bastion | Patient defaults, layered defense, selective engagements | Can concede too much territory or react late |

| ID | Player tendency |
|---|---|
| Z1 | IGL, favors quick exploitation |
| Z2 | Entry, aggressive and mechanically confident |
| Z3 | Rifler, flexible and responsive |
| Z4 | AWPer/support, mobile |
| Z5 | Lurker, opportunistic |
| B1 | IGL, conservative and information-driven |
| B2 | Anchor, patient |
| B3 | Rifler, strong coordination |
| B4 | AWPer, prefers stable angles |
| B5 | Rotator/lurker, cautious |

Roles are flexible according to side, equipment, spawn, availability, and live conditions.


---

## First half — Blitz T / Bastion CT

### Round 1 — Contact burst

**Reference outcome: Blitz wins (1–0).**

**Opening / economy:** Pistol buys; Blitz favors fast contact.

**Reference sequence:**

1. Z2 hears movement and accelerates only after Z3 closes the gap.
2. A defender retreats, leaving room for a plant.
3. Blitz holds the post-plant without hunting and wins.

**Behaviors tested:** Contact triggers, sprint/walk choice, trade distance.

### Round 2 — The close-angle trap

**Reference outcome: Bastion wins (1–1).**

**Opening / economy:** Bastion force buys if affordable; Blitz upgrades.

**Reference sequence:**

1. Blitz advances with SMGs but skips an uncommon close corner.
2. A concealed defender catches two attackers as they separate.
3. Bastion retrieves weapons and retakes against the remaining attackers.

**Behaviors tested:** Corner checks, range disadvantage, opportunistic weapon recovery.

### Round 3 — Defending with recovered guns

**Reference outcome: Bastion wins (1–2).**

**Opening / economy:** Bastion fills gaps around recovered equipment; Blitz mixed buys or saves.

**Reference sequence:**

1. Blitz probes Mid but cannot force the defender to expose himself.
2. The bomb carrier follows a premature call and arrives alone.
3. Bastion denies the plant, retaining most equipment.

**Behaviors tested:** Role separation, patience, objective carrier protection.

### Round 4 — Spawn advantage

**Reference outcome: Blitz wins (2–2).**

**Opening / economy:** Blitz buys rifles where affordable.

**Reference sequence:**

1. Z4 recognizes a favorable spawn for early map control.
2. Z2 follows and takes space after a supporting flash.
3. Bastion concedes the first position and rotates too late to contest the plant.

**Behaviors tested:** Spawn-aware timing, coordinated movement, space creation.

### Round 5 — A slow crossfire

**Reference outcome: Bastion wins (2–3).**

**Opening / economy:** Both sides use available rifles and utility.

**Reference sequence:**

1. Blitz pressures B without confirming a second defender.
2. B2 takes contact and falls behind cover; B3 waits for a viable trade angle.
3. The attackers lose their first two players and the round stalls.

**Behaviors tested:** Crossfire synchronization, unobserved defender, delay.

### Round 6 — A false opening

**Reference outcome: Bastion wins (2–4).**

**Opening / economy:** Blitz retains or replaces weapons within budget.

**Reference sequence:**

1. A defender intentionally disengages after limited contact.
2. Z2 reads this as a clear path and runs ahead of support.
3. B5 arrives from another valid route and Bastion closes the round.

**Behaviors tested:** Uncertainty, premature pursuit, defensive depth.

### Round 7 — Boost and timing

**Reference outcome: Blitz wins (3–4).**

**Opening / economy:** Blitz purchases or retains a viable rifle buy.

**Reference sequence:**

1. Z4 and Z3 coordinate a boost on supported geometry.
2. The first attempt fails because their movement is misaligned; they retry before the deadline.
3. Z4 gains an unexpected sightline, and Blitz pivots toward the resulting space.

**Behaviors tested:** Physical boost feasibility, retries, opportunity recognition.

### Round 8 — A patient denial

**Reference outcome: Bastion wins (3–5).**

**Opening / economy:** Bastion rebuys as needed; Blitz retains guns.

**Reference sequence:**

1. Blitz uses early utility to pressure A.
2. Bastion waits behind cover instead of contesting the initial flash.
3. The attackers exhaust much of their utility and lose a late entry.

**Behaviors tested:** Utility conservation, reaction to flashes, clock pressure.

### Round 9 — Changing tempo

**Reference outcome: Blitz wins (4–5).**

**Opening / economy:** Blitz buys according to current cash.

**Reference sequence:**

1. Z1 calls a slower opening after repeated fast failures.
2. B5 becomes impatient and pushes an apparently quiet route.
3. Z5 detects the movement, and Blitz exploits the resulting gap after trading.

**Behaviors tested:** Tempo adaptation, impatience, information relay.

### Round 10 — Smoke uncertainty

**Reference outcome: Bastion wins (4–6).**

**Opening / economy:** Both sides buy or retain a mixed arsenal.

**Reference sequence:**

1. Blitz commits after smoking a defensive sightline.
2. Z2 loses visual contact and fires toward a plausible last-known position, without hit confirmation.
3. B2 survives, changes position and later stops the plant.

**Behaviors tested:** Smoke occlusion, uncertain fire, position updates.

### Round 11 — The wrong route

**Reference outcome: Bastion wins (4–7).**

**Opening / economy:** Blitz saves or buys lightly after losses.

**Reference sequence:**

1. Z1 expects a quick connector path, but a defender contests it.
2. The group backs away and attempts a longer route.
3. Bastion remains disciplined and wins on time.

**Behaviors tested:** Navigation estimates, route denial, time expiry.

### Round 12 — Contact into split

**Reference outcome: Blitz wins (5–7).**

**Opening / economy:** Blitz spends available resources before halftime.

**Reference sequence:**

1. Z5 finds a quiet connector while Z2 pressures A.
2. The two groups wait for a shared readiness signal rather than entering individually.
3. Bastion loses the site and cannot retake its 2v3.

**Behaviors tested:** Independent exploration, split synchronization, objective control.


---

## Second half — Blitz CT / Bastion T

### Round 13 — Aggressive CT pistol

**Reference outcome: Blitz wins (6–7).**

**Opening / economy:** Halftime reset; both sides pistol buy.

**Reference sequence:**

1. Z2 and Z3 take a supported information peek.
2. They see two attackers but do not infer the full team location.
3. Blitz returns to cover, rotates one defender after further contact, and wins the round.

**Behaviors tested:** Partial evidence, information aggression, restraint.

### Round 14 — Countering the slow default

**Reference outcome: Blitz wins (7–7).**

**Opening / economy:** Blitz upgrades; Bastion force buys or saves.

**Reference sequence:**

1. Bastion holds for aggression but Blitz stops after gaining initial space.
2. The attackers waste time expecting another peek.
3. Blitz retains its positions and defeats the late entry.

**Behaviors tested:** Tempo variation, absence interpretation, anti-force discipline.

### Round 15 — Punishing repeated aggression

**Reference outcome: Bastion wins (7–8).**

**Opening / economy:** Bastion fields affordable rifles; Blitz retains weapons.

**Reference sequence:**

1. Z2 repeats an early contest without waiting for Z3.
2. Bastion anticipates the likely angle based on earlier rounds.
3. B3 trades the opening duel and Bastion converts the resulting 4v3.

**Behaviors tested:** Anti-strat, trade recovery, aggression limits.

### Round 16 — Fallback instead of chase

**Reference outcome: Blitz wins (8–8).**

**Opening / economy:** Blitz replaces lost equipment if feasible.

**Reference sequence:**

1. Z4 misses an opening shot and retreats along a safe route.
2. Z3 covers the fallback, discouraging pursuit.
3. The pair relocates and Bastion walks into a different defensive setup.

**Behaviors tested:** Failed shot recovery, movement continuity, support.

### Round 17 — Information push with uncertainty

**Reference outcome: Blitz wins (9–8).**

**Opening / economy:** Bastion uses a viable mixed buy.

**Reference sequence:**

1. Z5 discovers an uncontested area but reports only what was cleared.
2. Z1 keeps one anchor and moves support after confirming additional cues.
3. Bastion's site approach faces more resistance than expected.

**Behaviors tested:** Coverage limits, cautious inference, rotation thresholds.

### Round 18 — Utility-triggered aggression

**Reference outcome: Blitz wins (10–8).**

**Opening / economy:** Bastion buys within its means; Blitz retains guns.

**Reference sequence:**

1. Z3 hears a utility cue and calls a temporary opportunity.
2. Z2 advances with cover from Z3, but stops when the expected sightline is unavailable.
3. Blitz wins after a later contest rather than forcing the opening plan.

**Behaviors tested:** Transient opportunities, local vetoes, cancelable actions.

### Round 19 — A slow attack finally works

**Reference outcome: Bastion wins (10–9).**

**Opening / economy:** Bastion has enough for a coordinated buy or retains key rifles.

**Reference sequence:**

1. B1 uses a patient default and waits for aggressive CTs to expose themselves.
2. Z2 and Z5 push independently and cannot trade one another.
3. Bastion gathers the bomb group and secures A.

**Behaviors tested:** Punishing aggression, patience, regrouping.

### Round 20 — Passive variation

**Reference outcome: Blitz wins (11–9).**

**Opening / economy:** Blitz adjusts its defense; Bastion retains weapons.

**Reference sequence:**

1. Expecting another aggressive CT opening, Bastion waits.
2. Blitz instead holds passive angles and preserves utility.
3. A late attacker split is delayed, and Blitz wins with a defensive retake.

**Behaviors tested:** Opponent modeling, variable tempo, late utility.

### Round 21 — The delayed flank

**Reference outcome: Blitz wins (12–9).**

**Opening / economy:** Bastion buys what it can; Blitz retains the winning equipment.

**Reference sequence:**

1. Z5 begins a flank only after a credible site commitment is communicated.
2. He pauses to avoid revealing himself prematurely.
3. His arrival forces attackers to change their post-plant coverage, allowing the retake group to advance.

**Behaviors tested:** Flank timing, sound awareness, multi-direction pressure.

### Round 22 — The final contact

**Reference outcome: Blitz wins (13–9).**

**Opening / economy:** Bastion spends affordable resources; Blitz fields a stable buy.

**Reference sequence:**

1. Bastion uses an unexpectedly fast contact play and obtains a plant.
2. Blitz does not rush in separately; two defenders wait for the third.
3. A covering defender spots the last attacker, trades become possible, and the bomb is defused.

**Behaviors tested:** Adaptability on both sides, retake coordination, objective priority.

---

## Round progression

| Round | Winner | Score | Scenario |
|---:|---|---|---|
| 1 | Blitz | 1–0 | Contact burst |
| 2 | Bastion | 1–1 | The close-angle trap |
| 3 | Bastion | 1–2 | Defending with recovered guns |
| 4 | Blitz | 2–2 | Spawn advantage |
| 5 | Bastion | 2–3 | A slow crossfire |
| 6 | Bastion | 2–4 | A false opening |
| 7 | Blitz | 3–4 | Boost and timing |
| 8 | Bastion | 3–5 | A patient denial |
| 9 | Blitz | 4–5 | Changing tempo |
| 10 | Bastion | 4–6 | Smoke uncertainty |
| 11 | Bastion | 4–7 | The wrong route |
| 12 | Blitz | 5–7 | Contact into split |
| 13 | Blitz | 6–7 | Aggressive CT pistol |
| 14 | Blitz | 7–7 | Countering the slow default |
| 15 | Bastion | 7–8 | Punishing repeated aggression |
| 16 | Blitz | 8–8 | Fallback instead of chase |
| 17 | Blitz | 9–8 | Information push with uncertainty |
| 18 | Blitz | 10–8 | Utility-triggered aggression |
| 19 | Bastion | 10–9 | A slow attack finally works |
| 20 | Blitz | 11–9 | Passive variation |
| 21 | Blitz | 12–9 | The delayed flank |
| 22 | Blitz | 13–9 | The final contact |

## Cross-round continuity

- Blitz loses the first half 5–7 but wins the second 8–2; side-specific strengths arise from decisions, not a side bonus.
- Fast play sometimes wins and sometimes fails. Passive play has its own costs, including lost territory and a shrinking clock.
- R7's boost depends on actual collision, surface and movement support; substitute another feasible elevation interaction only when the geometry permits it.
- R13–22 test whether Blitz can alternate aggression and restraint based on observations instead of selecting a permanent playstyle script.

## Isolated validation fixtures

These fixtures are optional test-harness starting conditions. None guarantees the reference outcome. Initialize only legal state and use the real game rules.

| Fixture | Starting condition | Observable capability |
|---|---|---|
| Tempo variation | Same spawn, different early contacts and utility | Conditional pace selection |
| Failed boost | Supported boost geometry and misaligned participants | Failure detection, safe retry or abandonment |
| Negative information | Cleared region plus unobserved adjacent area | No unjustified certainty |
| Aggressive retreat | Missed shot, teammate nearby and reachable cover | Repositioning rather than forced re-peek |

## Review and acceptance

1. Verify each reference behavior has an existing or proposed generic capability, with source locations and evidence. Mark missing capabilities explicitly rather than assuming they exist.
2. Test representative fixtures with at least 30 independent seeds initially; expand the sample for rare events. Record seed, map, initial state and configuration. This is exploratory coverage, not a universal statistical threshold.
3. Log local observations, communication receipt, candidate decisions, chosen action, reason, objective/economy state, path, utility and mechanical resolution. Distinguish what the player knew from global debug truth.
4. Test a counterfactual by changing one relevant condition (e.g., a delayed teammate, a different smoke, a blocked route, or a recovered weapon). Decisions should respond when that change is observable and relevant.
5. Confirm alternative outcomes remain possible. A reference win is not a pass criterion; a legal, believable causal sequence is. Do not tune the engine to reproduce the target score.
6. Categorize failures as perception, decision, coordination, navigation, mechanics, economy/objective rules, or telemetry. Fix shared mechanisms rather than adding scenario-specific branches.
7. Compare full autonomous matches before and after changes using round-duration, engagement, buy, utility, trade, plant/defuse, save, and outcome distributions. Investigate degenerate repetition and preserve ordinary rounds.

**Final principle:** The reference demonstrates what could happen, not what must happen.
