# CS2 Simulation — Match Reference Script #004

## Purpose and implementation contract

This is an original fictional CS2 competitive match, not a professional match transcription. Use the round narratives as **behavioral reference material**, not as executable production tactics. The listed winners, timings, kills, errors, and highlights are illustrative outcomes, never required outcomes.

- Do not branch on round number, scenario ID, intended winner, or narrative event order in production AI.
- Controlled initial conditions and deterministic seeds are permitted in test fixtures; the agents must decide and execute subsequent actions independently.
- Use player-local perceptions, imperfect team communications, real navigation, equipment, objective clocks, and mechanical resolution. No omniscient decisions or forced hits, misses, or deaths.
- Map locations are semantic placeholders (A, B, Mid, connectors, entrances, safe routes); bind them only to equivalent reachable geometry. Do not invent a traversable route or utility lineup if the map cannot support it.
- Economy descriptions are illustrative buy intents, not a fixed ledger. Carry actual cash, surviving weapons, loss bonus, plant rewards, and purchase costs through each simulated match. Reject unaffordable buys; use legal alternatives instead.
- Keep team identities as tendencies, not deterministic modifiers. No artificial comeback assistance, forced momentum, or highlight quotas.

## Match overview — Economic warfare

- Teams: **Ledger** vs **Forge**.
- Format: MR12 regulation.
- Player IDs below remain associated with the same team through side switches.
- Reference final: **Ledger 13–10 Forge**.
- First half: 7–5; second half: 6–5.
- All scores are listed in Ledger–Forge order.

## Team identities and player profiles

| Team | Identity | Vulnerability |
|---|---|---|
| Ledger | Resource-conscious, disciplined buys and saves | May become excessively conservative |
| Forge | High-risk force buys, opportunistic weapon recovery | Inconsistent equipment, expensive wins |

| ID | Player tendency |
|---|---|
| L1 | IGL, prioritizes team buy coherence |
| L2 | Entry, adaptable to equipment |
| L3 | Rifler, disciplined trader |
| L4 | AWPer, saves valuable equipment when justified |
| L5 | Lurker, seeks information without unnecessary risk |
| F1 | IGL, willing to gamble on mixed buys |
| F2 | Entry, comfortable with pistols and SMGs |
| F3 | Rifler, weapon recovery specialist |
| F4 | Support/AWPer, favors utility-assisted engagements |
| F5 | Lurker, opportunistic and risk-tolerant |

Roles are flexible according to side, equipment, spawn, availability, and live conditions.


---

## First half — Ledger T / Forge CT

### Round 1 — Plant and conversion

**Reference outcome: Ledger wins (1–0).**

**Opening / economy:** Standard pistol buys.

**Reference sequence:**

1. Ledger gets an early plant after losing its entry.
2. Forge attempts a retake without sufficient time and loses two duels.
3. Ledger keeps two players alive, setting up its next purchase.

**Behaviors tested:** Plant reward, kit awareness, surviving equipment.

### Round 2 — Force-buy upset

**Reference outcome: Forge wins (1–1).**

**Opening / economy:** Forge purchases affordable armor, pistols or SMGs; Ledger upgrades.

**Reference sequence:**

1. F2 catches an overconfident attacker at close range.
2. F3 recovers a rifle and uses it to trade a teammate.
3. Forge defuses; Ledger loses its upgraded equipment.

**Behaviors tested:** Mixed-buy value, anti-force risk, weapon recovery.

### Round 3 — Uncomfortable reset

**Reference outcome: Forge wins (1–2).**

**Opening / economy:** Ledger force buys only if cash permits; Forge retains recovered guns.

**Reference sequence:**

1. Ledger presses a long sightline with inferior weapons.
2. F4 denies the crossing and Forge protects its recovered rifles.
3. A late attack fails, leaving Ledger with little equipment.

**Behaviors tested:** Range-aware tactics, economy carryover, anti-reset discipline.

### Round 4 — A low-buy breakthrough

**Reference outcome: Ledger wins (2–2).**

**Opening / economy:** Ledger buys minimally or uses an affordable mixed buy.

**Reference sequence:**

1. L5 obtains a close-range pick and reports a dropped weapon.
2. L3 retrieves it when coverage is available.
3. Ledger plants and wins a scrappy post-plant with two survivors.

**Behaviors tested:** Low-buy upset, safe retrieval, economic recovery.

### Round 5 — Coherent team buy

**Reference outcome: Ledger wins (3–2).**

**Opening / economy:** Ledger retains guns and coordinates purchases; Forge invests as feasible.

**Reference sequence:**

1. L4 receives a dropped rifle instead of buying independently.
2. L2 and L3 use available flashes to enter together.
3. Forge chooses to save two expensive weapons rather than take a poor retake.

**Behaviors tested:** Weapon drops, coordinated buy, save value.

### Round 6 — Saved rifle impact

**Reference outcome: Forge wins (3–3).**

**Opening / economy:** Forge builds around saved guns; Ledger retains its buy.

**Reference sequence:**

1. A saved rifle secures an opening kill and the defenders protect the recovered weapon.
2. Ledger's split stalls when its support dies with unused utility.
3. Forge retakes after the plant and wins narrowly.

**Behaviors tested:** Saved-equipment impact, utility loss, buy asymmetry.

### Round 7 — Expensive victory

**Reference outcome: Ledger wins (4–3).**

**Opening / economy:** Both teams make legal purchases from current balances.

**Reference sequence:**

1. Ledger plants with a 4v3 advantage.
2. Two attackers hunt a saving defender and lose their rifles.
3. Ledger wins with only one survivor; its next purchase is less comfortable than the score suggests.

**Behaviors tested:** Hunting costs, survival accounting, economic consequences.

### Round 8 — The missing utility

**Reference outcome: Forge wins (4–4).**

**Opening / economy:** Ledger replaces weapons but has reduced utility; Forge buys within budget.

**Reference sequence:**

1. Ledger reaches a choke and discovers it lacks the preferred utility combination.
2. L1 attempts a contact alternative; the timing is poor.
3. Forge wins the round without needing to spend all of its utility.

**Behaviors tested:** Equipment-dependent tactics, inventory awareness, improvised plan.

### Round 9 — Winning with a mismatch

**Reference outcome: Ledger wins (5–4).**

**Opening / economy:** Ledger has a mixed buy or saved guns; Forge retains equipment.

**Reference sequence:**

1. L2 carries a cheaper short-range weapon and swaps tasks with a rifle player.
2. L3 takes the longer duel, while L2 follows into close cover.
3. Ledger wins a site fight and recovers a better rifle.

**Behaviors tested:** Role assignment by gear, range choice, upgrade.

### Round 10 — Preserve the lead

**Reference outcome: Ledger wins (6–4).**

**Opening / economy:** Forge spends selectively after losses; Ledger keeps recovered rifles.

**Reference sequence:**

1. Forge attempts to damage Ledger's economy with pistols.
2. Ledger maintains spacing and refuses isolated fights.
3. The team wins with four surviving weapons and collects safe upgrades.

**Behaviors tested:** Anti-eco discipline, economic preservation, safe pickup.

### Round 11 — A costly save interception

**Reference outcome: Forge wins (6–5).**

**Opening / economy:** Forge fields a viable full or mixed buy.

**Reference sequence:**

1. Ledger loses the first two fights and decides a plant is unlikely.
2. Forge pursues a saving rifle after gaining information on its location.
3. The chase succeeds but costs Forge another valuable weapon.

**Behaviors tested:** Save versus hunt, expected value, information limits.

### Round 12 — Last-round spending

**Reference outcome: Ledger wins (7–5).**

**Opening / economy:** Both sides spend affordable remaining cash before halftime.

**Reference sequence:**

1. Ledger redistributes available rifles and utility rather than preserving unused cash.
2. A support player uses a remaining flash to enable a late site take.
3. Forge loses its retake and the half ends.

**Behaviors tested:** Half-ending buy policy, resource allocation, utility conversion.


---

## Second half — Ledger CT / Forge T

### Round 13 — Second pistol, second start

**Reference outcome: Forge wins (7–6).**

**Opening / economy:** Cash and equipment reset at halftime; both sides buy pistols.

**Reference sequence:**

1. Forge advances with a contact group and catches the first defender.
2. Ledger attempts a retake, but the kit carrier is separated.
3. Forge wins with three survivors.

**Behaviors tested:** Halftime reset, equipment assignment, retake support.

### Round 14 — Disciplined CT force

**Reference outcome: Ledger wins (8–6).**

**Opening / economy:** Ledger uses an affordable force buy; Forge upgrades.

**Reference sequence:**

1. L2 chooses close cover suitable for his pistol or SMG.
2. L3 trades a defender's death and retrieves a dropped rifle.
3. Ledger denies the plant and preserves two upgraded weapons.

**Behaviors tested:** Weapon-aware positioning, trade recovery, counter-force.

### Round 15 — Conversion without waste

**Reference outcome: Ledger wins (9–6).**

**Opening / economy:** Forge saves or buys lightly; Ledger upgrades around surviving guns.

**Reference sequence:**

1. Forge sends a cheap group toward a short-range engagement.
2. Ledger stays outside favorable pistol range and uses a supporting flash.
3. Four CTs survive; Ledger collects equipment after the round.

**Behaviors tested:** Conversion discipline, range control, cash stability.

### Round 16 — Investment in a plant

**Reference outcome: Forge wins (9–7).**

**Opening / economy:** Forge buys rifles and utility if feasible; Ledger retains weapons.

**Reference sequence:**

1. Forge's plan prioritizes a plant when it loses an opening player.
2. The remaining attackers regroup rather than seek isolated kills.
3. They plant and turn a close post-plant into a win.

**Behaviors tested:** Objective rewards, buy recovery, post-plant flexibility.

### Round 17 — An unexpected weapon matchup

**Reference outcome: Forge wins (9–8).**

**Opening / economy:** Both sides retain or purchase viable equipment.

**Reference sequence:**

1. F2 uses a cheaper close-range weapon and lets F4 contest a longer angle.
2. Ledger expects the usual approach and loses a short-range fight.
3. Forge retains its long-range weapon and wins the round.

**Behaviors tested:** Equipment-specific role choice, matchup uncertainty.

### Round 18 — Save becomes retake

**Reference outcome: Ledger wins (10–8).**

**Opening / economy:** Ledger uses affordable replacements and saved guns.

**Reference sequence:**

1. Two CTs initially consider saving in a 2v3 post-plant.
2. A nearby attacker exposes himself and is eliminated; time and kit availability make the new 2v2 feasible.
3. Ledger reevaluates, retakes, and defuses.

**Behaviors tested:** Dynamic save reversal, objective clock, decision thresholds.

### Round 19 — Utility versus rifles

**Reference outcome: Forge wins (10–9).**

**Opening / economy:** Forge retains rifles but buys limited utility; Ledger has an uneven buy.

**Reference sequence:**

1. Ledger invests in delay utility instead of equalizing every weapon.
2. Forge waits out the initial denial and uses a remaining flash on a different approach.
3. Ledger cannot reinforce in time, and Forge secures the site.

**Behaviors tested:** Utility budgeting, alternatives to brute-force entry.

### Round 20 — The double save

**Reference outcome: Ledger wins (11–9).**

**Opening / economy:** Forge has a rifle-heavy buy; Ledger fields mixed equipment.

**Reference sequence:**

1. Ledger wins the site defense, leaving two attackers far from the bomb and with limited time.
2. Forge elects to save both rifles instead of attempting a low-probability plant.
3. Ledger does not risk expensive weapons on an unnecessary hunt.

**Behaviors tested:** Time-aware save, preserve both economies, restraint.

### Round 21 — Saved guns pay dividends

**Reference outcome: Forge wins (11–10).**

**Opening / economy:** Forge builds around the two retained rifles.

**Reference sequence:**

1. F3 uses a saved rifle to win a trade, allowing F2 to recover a second dropped gun.
2. Ledger's defense weakens as its support rotates late.
3. Forge wins with three survivors despite a cheaper initial buy.

**Behaviors tested:** Cross-round equipment, effective buy strength, recovery.

### Round 22 — Match-point rebalance

**Reference outcome: Ledger wins (12–10).**

**Opening / economy:** Ledger coordinates drops and purchases from its accumulated reserves.

**Reference sequence:**

1. L4 drops a spare rifle to a teammate when feasible, then equips according to the team plan.
2. Ledger delays Forge's entry without expending every grenade.
3. The defenders win the late site contest with three survivors.

**Behaviors tested:** Buy coherence, resource allocation, economy-dependent defense.

### Round 23 — The expensive final

**Reference outcome: Ledger wins (13–10).**

**Opening / economy:** Forge spends legal remaining funds; Ledger retains its weapons.

**Reference sequence:**

1. Forge secures a plant with a 3v3 but loses its last piece of useful post-plant utility before the retake.
2. Ledger brings a kit and remaining utility; two defenders trade and one covers the defuse.
3. Ledger finishes the match rather than chasing the last surviving attacker.

**Behaviors tested:** Inventory persistence within round, objective focus, kit timing.

---

## Round progression

| Round | Winner | Score | Scenario |
|---:|---|---|---|
| 1 | Ledger | 1–0 | Plant and conversion |
| 2 | Forge | 1–1 | Force-buy upset |
| 3 | Forge | 1–2 | Uncomfortable reset |
| 4 | Ledger | 2–2 | A low-buy breakthrough |
| 5 | Ledger | 3–2 | Coherent team buy |
| 6 | Forge | 3–3 | Saved rifle impact |
| 7 | Ledger | 4–3 | Expensive victory |
| 8 | Forge | 4–4 | The missing utility |
| 9 | Ledger | 5–4 | Winning with a mismatch |
| 10 | Ledger | 6–4 | Preserve the lead |
| 11 | Forge | 6–5 | A costly save interception |
| 12 | Ledger | 7–5 | Last-round spending |
| 13 | Forge | 7–6 | Second pistol, second start |
| 14 | Ledger | 8–6 | Disciplined CT force |
| 15 | Ledger | 9–6 | Conversion without waste |
| 16 | Forge | 9–7 | Investment in a plant |
| 17 | Forge | 9–8 | An unexpected weapon matchup |
| 18 | Ledger | 10–8 | Save becomes retake |
| 19 | Forge | 10–9 | Utility versus rifles |
| 20 | Ledger | 11–9 | The double save |
| 21 | Forge | 11–10 | Saved guns pay dividends |
| 22 | Ledger | 12–10 | Match-point rebalance |
| 23 | Ledger | 13–10 | The expensive final |

## Cross-round continuity

- R2–4 show that nominally weaker buys can win without arbitrary pistol bonuses; position, mechanics and recovered equipment matter.
- R5–8 and R20–21 demonstrate the impact of surviving weapons, costly hunts and save decisions. Record weapon ownership transitions rather than simulating all buys from cash alone.
- Actual economy must account for the configured ruleset: loss bonuses, round-win rewards, kill rewards, plant/defuse rewards where applicable, weapon purchases, drops, and side-switch resets.
- Do not give agents exact enemy cash or hidden inventory. Enemy buy estimation must use legal observations and uncertain inference.
- No fixed cash balances are asserted in this narrative. A full financial replay is a separate engine-level validation task.

## Isolated validation fixtures

These fixtures are optional test-harness starting conditions. None guarantees the reference outcome. Initialize only legal state and use the real game rules.

| Fixture | Starting condition | Observable capability |
|---|---|---|
| Buy coherence | Unequal legal player balances; teammates own transferable equipment | Affordable coordinated purchase and drop decisions |
| Save reversal | 2v3 post-plant, kit present, changing enemy count | Re-evaluation against objective time |
| Equipment carryover | A survivor owns a recovered rifle | Correct next-round inventory and cash |
| Hunt decision | Winning team has valuable weapons; saving enemy location uncertain | Conditional pursuit or preservation |
| Half reset | End of regulation half with nonzero cash and weapons | Correct reset without illegal carryover |

## Review and acceptance

1. Verify each reference behavior has an existing or proposed generic capability, with source locations and evidence. Mark missing capabilities explicitly rather than assuming they exist.
2. Test representative fixtures with at least 30 independent seeds initially; expand the sample for rare events. Record seed, map, initial state and configuration. This is exploratory coverage, not a universal statistical threshold.
3. Log local observations, communication receipt, candidate decisions, chosen action, reason, objective/economy state, path, utility and mechanical resolution. Distinguish what the player knew from global debug truth.
4. Test a counterfactual by changing one relevant condition (e.g., a delayed teammate, a different smoke, a blocked route, or a recovered weapon). Decisions should respond when that change is observable and relevant.
5. Confirm alternative outcomes remain possible. A reference win is not a pass criterion; a legal, believable causal sequence is. Do not tune the engine to reproduce the target score.
6. Categorize failures as perception, decision, coordination, navigation, mechanics, economy/objective rules, or telemetry. Fix shared mechanisms rather than adding scenario-specific branches.
7. Compare full autonomous matches before and after changes using round-duration, engagement, buy, utility, trade, plant/defuse, save, and outcome distributions. Investigate degenerate repetition and preserve ordinary rounds.

**Final principle:** The reference demonstrates what could happen, not what must happen.
