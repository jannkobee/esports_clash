# CS2 Simulation — Match Reference Script #001

## Purpose

Use this fictional, realistic competitive match as a behavioral benchmark for the FPS simulation. The goal is to determine whether existing systems can organically produce interesting rounds: hesitation, miscommunication, individual brilliance, failed protocols, wasted utility, unexpected aggression, mechanical mistakes, adaptation, and momentum shifts.

**This is a reference narrative, not a production round script. Do not hardcode round outcomes, kills, highlights, tactical decisions, or event sequences.** Controlled initial conditions may be used in isolated tests, but subsequent behavior and outcomes must be determined by the simulation.

## Match overview

- Format: MR12, regulation (24 rounds).
- Teams: Atlas (structured and tactical) vs. Vortex (aggressive and adaptive).
- Map: map-agnostic, with A, B, Mid and connecting routes; adapt to the actual battlefield topology.
- First half: Atlas T, Vortex CT; 6–6.
- Second half: Atlas CT, Vortex T; 7–5.
- Illustrative final score: **Atlas 13–11 Vortex**.
- This is an original fictional match, not a transcription of a professional match.

## 1. Team identities

| Characteristic | Atlas | Vortex |
|---|---|---|
| Aggression | Moderate | High |
| Coordination | High | Moderate |
| Patience | High | Moderate |
| Risk tolerance | Moderate | High |
| Preferred approach | Map control | Early pressure |
| Mid-round calling | Calculated | Opportunistic |
| Utility usage | Structured | Reactive |
| Weakness | Overthinking | Overextending |

### Player personalities

| Player | Role | Distinguishing behavior |
|---|---|---|
| A1 | IGL | Calculated decision-making |
| A2 | Entry | Confident, explosive |
| A3 | Rifler | Reliable trader |
| A4 | Support / AWPer | Patient, disciplined |
| A5 | Lurker | Independent, ice-cold |
| V1 | IGL | Opportunistic caller |
| V2 | Entry | Highly aggressive |
| V3 | Rifler | Momentum-driven |
| V4 | AWPer | Seeks opening duels |
| V5 | Lurker | Unpredictable positioning |

Roles can change according to side, equipment, spawn, and round circumstances. These profiles are behavioral tendencies rather than deterministic rules.

---

## First half — Atlas T / Vortex CT

### Round 1 — Coordinated pistol execute

**Reference outcome: Atlas wins (1–0).**

Atlas establishes a 3–2 formation. Three players pressure A while two remain near Mid.

1. Atlas throws a smoke and flash toward A.
2. A2 enters but misses his opening shots and dies.
3. A3 immediately trades the entry.
4. Vortex rotates an additional defender toward A.
5. Atlas recognizes the weakened Mid defense.
6. The remaining players transition into an A split.
7. Vortex attempts a coordinated retake but loses the final 2v2.

**Behaviors tested:** Entry trading, split timing, reactive positioning, pistol movement and post-plant coordination.

### Round 2 — Dangerous anti-force buy

**Reference outcome: Atlas wins (2–0).**

Vortex force buys. Atlas approaches B expecting weaker equipment. An aggressive CT with a pistol hides in an unconventional close angle and kills two unsuspecting players.

Atlas abandons the immediate site entry, regroups, uses its remaining utility to clear close positions and eventually wins a 3v3. The winning team loses three weapons despite securing the round.

**Behaviors tested:** Anti-eco discipline, unexpected positioning, economic damage, regrouping after an advantage is lost.

### Round 3 — Low-buy upset

**Reference outcome: Vortex wins (2–1).**

Vortex purchases limited equipment and stacks B based on Atlas's previous tendencies. Atlas runs a fast B attack.

The initial entry succeeds, but the attackers fail to recognize that additional defenders are present. A recovered rifle allows Vortex to turn the engagement around. Atlas attempts a late retreat, but its escape route is contested.

**Behaviors tested:** Site stacking, weapon recovery, incorrect assumptions, overconfidence and low-buy upsets.

### Round 4 — Aggressive opening pick

**Reference outcome: Vortex wins (2–2).**

V4 takes an aggressive opening angle and eliminates A2. Instead of retreating immediately, V4 repositions and contests another angle. Atlas tries to recover its lost map control but spends too much utility doing so.

With limited time and resources, Atlas attempts an underprepared A execute and loses.

**Behaviors tested:** AWPer initiative, repositioning, playing with a numerical advantage and time pressure.

### Round 5 — Failed fake

**Reference outcome: Vortex wins (2–3).**

Atlas sends two players to create pressure toward B while preparing its actual attack at A. Vortex's IGL notices that the B attackers are not committing and keeps the A anchor in position.

Atlas mistakenly assumes the fake succeeded. The main attack encounters a prepared defense, resulting in a failed execute.

**Behaviors tested:** Information interpretation, fake credibility, anchor discipline and failed tactical predictions.

### Round 6 — Mid-round recovery

**Reference outcome: Atlas wins (3–3).**

Atlas initially prepares an A execute. A defensive incendiary delays the attack, followed by counter-utility that separates the entry player from his support. The IGL cancels the execute.

Meanwhile, A5 discovers that Mid has become weakly defended. Atlas reorganizes around this new information and converts the original A execute into a late B split.

```text
Original plan: A execute
        |
        v
Defensive utility disrupts timing
        |
        v
Execute canceled + new Mid information
        |
        v
Reorganize through Mid and B approach
        |
        v
Late B split
```

**Behaviors tested:** Dynamic execute generation, tactical cancellation, information sharing and alternative route selection.

### Round 7 — Poor communication

**Reference outcome: Vortex wins (3–4).**

Atlas's lurker identifies an apparently empty route but does not have complete information. The IGL interprets the call as confirmed site weakness.

Two attackers advance prematurely while the remaining players are still preparing utility. Both are eliminated without being traded. Atlas attempts to recover from a 3v5 but fails.

**Behaviors tested:** Incomplete information, communication delays, synchronization failures and incorrect conclusions.

### Round 8 — Patient default

**Reference outcome: Atlas wins (4–4).**

Atlas does not commit to an immediate execute. Players hold different areas of the map, contest utility, clear angles and wait for mistakes.

An impatient Vortex defender pushes into contested territory and dies. Atlas gradually takes map control, isolates another defender and executes against a weakened site. The last two CTs decide to save.

**Behaviors tested:** Defaults, patience, defensive impatience, map control, economic preservation and isolated engagements.

### Round 9 — Expensive anti-eco

**Reference outcome: Atlas wins (5–4).**

Vortex has limited equipment alongside the saved weapons. Atlas establishes a numerical advantage early but begins hunting isolated defenders instead of maintaining its formation.

Two players die unnecessarily. Atlas wins the round, but the avoidable weapon losses weaken its economic position.

**Behaviors tested:** Overconfidence, unnecessary hunting, imperfect discipline and economic consequences.

### Round 10 — Information aggression

**Reference outcome: Vortex wins (5–5).**

Vortex performs a coordinated two-player information push. The defenders discover that a significant portion of the map is unoccupied.

Vortex reallocates its defensive resources before Atlas begins its execute. Atlas commits to a site expecting the original defensive setup but encounters additional defenders.

**Behaviors tested:** Information gathering, proactive rotations, inference from absence and defensive coordination.

### Round 11 — Post-plant collapse

**Reference outcome: Vortex wins (5–6).**

Atlas successfully plants the bomb with a 4v3 advantage. However, its post-plant positioning is poorly coordinated.

One attacker takes an unnecessary duel. Another changes positions while his teammate expects him to hold an angle. Vortex enters the site using remaining utility, isolates the attackers and completes the defuse.

**Behaviors tested:** Crossfires, post-plant discipline, unnecessary peeking, retake utility and teammate expectations.

### Round 12 — Individual brilliance

**Reference outcome: Atlas wins (6–6).**

Atlas loses its initial entry players and eventually finds itself in a 1v3. A5, its ice-cold lurker, remains alive.

| Stage | Alive (T vs. CT) | Reference behavior |
|---|---|---|
| Initial disadvantage | 1v3 | A5 has limited information and avoids committing to an immediate fight. |
| First isolation | 1v2 | A rotating defender exposes himself while moving between positions. |
| Repositioning | 1v2 | A5 changes his position and plants the bomb while the defenders search elsewhere. |
| Second isolation | 1v1 | The defenders fail to synchronize their retake. |
| Final duel | 1v0 | A5 waits for an opportunity and narrowly wins the engagement. |

The player wins through composure, timing, mechanical execution and opponent mistakes—not because the simulation decided he was destined to clutch.

**Behaviors tested:** Clutch psychology, sound interpretation, repositioning, uncertainty and isolated duels.

---

## Second half — Atlas CT / Vortex T

### Round 13 — Overwhelming pistol rush

**Reference outcome: Vortex wins (6–7).**

Vortex performs an explosive five-player B rush. Atlas's anchor attempts to delay the attack but becomes overwhelmed.

One rotating CT arrives too early and dies before his teammates arrive. Vortex establishes favorable post-plant positions and wins.

**Behaviors tested:** Site flooding, defensive overload, delayed rotations and retake synchronization.

### Round 14 — Clean conversion

**Reference outcome: Vortex wins (6–8).**

Vortex takes map control carefully against a low-buy defense. The attackers clear close angles, maintain trading distance and avoid unnecessary individual engagements. Atlas fails to create meaningful economic damage.

A relatively uneventful round. Not every round needs to be dramatic.

**Behaviors tested:** Routine execution and fundamental discipline.

### Round 15 — Defensive utility shutdown

**Reference outcome: Atlas wins (7–8).**

Vortex prepares another fast B attack. Atlas anticipates early aggression based on previous rounds and adjusts its opening setup.

An incendiary stops the initial entry. A smoke obstructs the second wave. A defensive flash catches players trying to force their way through. Vortex continues committing despite unfavorable conditions and loses.

**Behaviors tested:** Historical adaptation, layered utility, choke congestion and excessive commitment.

### Round 16 — Successful 2v3 retake

**Reference outcome: Atlas wins (8–8).**

Vortex plants the bomb on A. Two surviving Atlas defenders initially approach from different routes but avoid engaging until both are ready.

One throws a flash while the other advances. They isolate the first attacker, trade the subsequent engagement and eliminate the final opponent. The bomb is defused with little time remaining.

**Behaviors tested:** Retake coordination, synchronization, utility assistance and objective time awareness.

### Round 17 — Late lurker activation

**Reference outcome: Vortex wins (8–9).**

Vortex establishes pressure across the map without immediately executing. V5 quietly advances through a previously contested route.

The lurker identifies a rotating defender and waits rather than taking an immediate shot. When the main attack begins, V5 disrupts the defensive rotation. Vortex secures the site through simultaneous pressure.

**Behaviors tested:** Lurker patience, timing windows, independent decisions and rotation interception.

### Round 18 — Mechanical chaos

**Reference outcome: Atlas wins (9–9).**

Both teams contest Mid aggressively. The resulting engagement is messy:

- Players miss opening shots.
- One player fires before fully stopping.
- Another overextends while spraying.
- A flash partially blinds its own teammate.
- A wounded player disengages to reload.
- Several players lose visual contact through smoke.
- A defender incorrectly assumes an enemy has retreated.

Atlas eventually wins through superior trading and recovery rather than perfect shooting.

**Behaviors tested:** Gunplay uncertainty, imperfect movement, target loss, recoil control, reload decisions and human-like mistakes.

Gunfights should not always look like two bots acquiring each other and immediately firing perfectly until one dies.

### Round 19 — Successful fake

**Reference outcome: Vortex wins (9–10).**

Vortex creates convincing pressure at A through utility, visible attackers and a prolonged engagement. Atlas's IGL believes an execute is imminent and rotates a defender away from B.

Vortex detects the rotation indirectly and commits to B. The fake succeeds because the defenders received credible but incomplete information.

**Behaviors tested:** Deception, information weighting, rotation thresholds and false tactical conclusions.

### Round 20 — Adaptive defensive setup

**Reference outcome: Atlas wins (10–10).**

Atlas recognizes that its previous defensive setups are becoming predictable. Instead of repeating its standard positions, Atlas introduces an off-angle, a passive Mid setup and a two-player crossfire.

Vortex expects early resistance at Mid but finds none. The attackers become increasingly uncertain and eventually enter an unfavorable engagement.

**Behaviors tested:** Anti-stratting, positional variation, historical opponent modeling and uncertainty from missing information.

### Round 21 — Exploiting a recovered opportunity

**Reference outcome: Vortex wins (10–11).**

Vortex loses its entry player early. A defender attempts to capitalize on the numerical advantage by pushing further into enemy territory.

Vortex catches the isolated defender and recovers the 4v4. The IGL identifies the resulting defensive gap and immediately changes the attack. Vortex wins before Atlas can restore its defensive structure.

**Behaviors tested:** Numerical recovery, overextension punishment, opportunity recognition and rapid tactical adaptation.

### Round 22 — Disengagement and re-engagement

**Reference outcome: Atlas wins (11–11).**

A4 takes an opening engagement but fails to eliminate the opponent. Rather than repeatedly peeking the same angle, he retreats, communicates the enemy's last known location and establishes a different defensive position.

The attacker advances, believing the original defender is vulnerable. A4 and a supporting teammate catch the attacker in a different engagement. Atlas converts the advantage.

**Behaviors tested:** Survival instinct, breaking contact, last-known positions, repositioning and cooperative defense.

### Round 23 — High-pressure comeback

**Reference outcome: Atlas wins (12–11).**

Vortex starts strongly and gains a 5v3 advantage. Believing the round is under control, two attackers separate from the main group to hunt defenders.

Atlas eliminates both through isolated engagements. The round becomes a 3v3. Vortex's remaining players hesitate between committing and regrouping. Their late execute fails against a concentrated defense.

**Behaviors tested:** Overconfidence, pressure, advantage management, independent behavior and comeback opportunities.

### Round 24 — Championship point

**Reference outcome: Atlas wins the match (13–11).**

Vortex recognizes that its faster approaches have become predictable and attempts a slow default. Atlas remains disciplined.

Both teams exchange opening picks. Utility is gradually exhausted. The round develops into a 2v2 post-plant.

One Atlas player begins defusing the bomb while his teammate covers the likely enemy position. The remaining attacker attempts to interrupt the defuse, but the covering defender wins the engagement. Atlas narrowly completes the defuse.

**Behaviors tested:** Match pressure, resource exhaustion, objective prioritization, communication and trusting teammates.

---

## 2. Match momentum

| Round | Winner | Atlas | Vortex |
|---:|---|---:|---:|
| 1 | Atlas | 1 | 0 |
| 2 | Atlas | 2 | 0 |
| 3 | Vortex | 2 | 1 |
| 4 | Vortex | 2 | 2 |
| 5 | Vortex | 2 | 3 |
| 6 | Atlas | 3 | 3 |
| 7 | Vortex | 3 | 4 |
| 8 | Atlas | 4 | 4 |
| 9 | Atlas | 5 | 4 |
| 10 | Vortex | 5 | 5 |
| 11 | Vortex | 5 | 6 |
| 12 | Atlas | 6 | 6 |
| 13 | Vortex | 6 | 7 |
| 14 | Vortex | 6 | 8 |
| 15 | Atlas | 7 | 8 |
| 16 | Atlas | 8 | 8 |
| 17 | Vortex | 8 | 9 |
| 18 | Atlas | 9 | 9 |
| 19 | Vortex | 9 | 10 |
| 20 | Atlas | 10 | 10 |
| 21 | Vortex | 10 | 11 |
| 22 | Atlas | 11 | 11 |
| 23 | Atlas | 12 | 11 |
| 24 | Atlas | 13 | 11 |

Neither team consistently dominates. Momentum changes through tactical adaptations, economic setbacks, mistakes and individual performances.

What makes this match interesting is that previous rounds influence future rounds. Round 5's failed fake, Round 8's patient default, Round 15's defensive adaptation and Round 20's revised positioning should all be connected through accumulated information. The bots should not start every round psychologically and tactically from scratch.

## 3. Additional interesting round scenarios

| Scenario | Expected emergent behavior |
|---|---|
| Ninja defuse | Defenders exploit inadequate bomb coverage |
| Smoke defuse | Attacker uncertainty about the defuser's position |
| Wallbang kill | Surface penetration and imperfect enemy information |
| Accidental collateral | Multiple players align during an engagement |
| Failed boost | Poor synchronization or movement execution |
| Successful boost | Unconventional sightline creation |
| Flash assist | One player enables another player's engagement |
| Team flash | Incorrect utility timing |
| Utility kill | Grenade finishes a wounded player |
| Utility bait | Forces an opponent out of position |
| Smoke spam | Shooting based on uncertain information |
| Failed smoke push | Unexpected defender positioning |
| Successful smoke push | Opportunistic aggression |
| Bomb dropped | Entire attacking plan requires reconsideration |
| Bomb recovery | Players coordinate retrieval of the objective |
| Time expiration | Excessive hesitation prevents planting |
| Interrupted plant | Attacker must abandon or restart planting |
| Fake plant | Provokes an opponent into exposing themselves |
| Fake defuse | Forces a post-plant attacker to react |
| 1v5 clutch | Exceptional mechanics combined with isolated opponents |
| Failed 5v1 | Overconfidence and unnecessary individual duels |
| Knife kill | Opportunistic close-range engagement |
| No-scope kill | Low-probability emergency shot |
| Reload punishment | Opponent capitalizes on a temporary vulnerability |
| Accidental exposure | Player becomes visible while changing positions |
| Retreat under fire | Survival prioritized over fighting |
| Weapon upgrade | Player recovers superior equipment |
| Save interception | Winning team attempts to damage enemy economy |
| Aborted retake | Defenders determine the objective is no longer feasible |
| Lurker caught | Opponent anticipates a delayed flank |
| Counter-flank | Player reacts to suspected enemy aggression |
| Double peek | Two players coordinate simultaneous exposure |
| Failed trade | Teammate cannot reach an engagement in time |
| Spawn-based aggression | Favorable initial position creates an opportunity |
| Mid-round role swap | Support or lurker temporarily becomes entry |
| Unconventional execute | Attack emerges from available opportunities |
| Silent contact play | Attackers advance without announcing their presence |
| Rotation interception | Player catches defenders changing positions |
| Damaged player adjustment | Low-health player changes risk tolerance |
| Utility exhaustion | Teams improvise without their preferred resources |

## 4. What the simulation should actually implement

### Level 1 — Macro decisions

Team and IGL intelligence: executes, defaults, economy, rotations, retakes, opponent adaptation, saves and strategic objectives.

### Level 2 — Micro decisions

Individual player intelligence: corner checking, trading, peeking, utility reactions, repositioning, disengagement, timing and opportunity recognition.

### Level 3 — Mechanical execution

Physical and mechanical uncertainty: movement, aiming, recoil, weapon switching, reaction time, visibility, jumping, crouching and shooting accuracy.

```text
Macro decisions
      |
      v
Micro decisions
      |
      v
Mechanical execution
      |
      v
Emergent round events
(clutches, mistakes, comebacks, highlights, failures)
```

A good macro decision can fail because of poor mechanical execution. A bad macro decision can succeed because of individual brilliance. All three layers should interact and feed information back into subsequent decisions.

## 5. Scripted vs. emergent simulation

| Incorrect implementation | Desired implementation |
|---|---|
| Round 12 triggers a clutch | A player independently attempts to survive a 1v3 |
| Round 18 triggers missed shots | Accuracy naturally varies with mechanical conditions |
| Round 19 forces a successful fake | Defenders independently misinterpret information |
| Round 23 triggers overconfidence | Personality and round state influence risk-taking |
| Round 24 forces a close defuse | Objective timing produces a close defuse |
| Predetermined winner | Winner emerges from player actions |
| Randomly selected highlight | Highlight emerges from interacting systems |
| Scripted execute sequence | Execute adapts to changing circumstances |

For example, Round 12 could be implemented as a controlled initial-state scenario:

```yaml
scenario:
  id: clutch_1v3
  purpose: Evaluate clutch decision-making

  initial_conditions:
    alive_terrorists: 1
    alive_counter_terrorists: 3
    bomb_planted: false
    remaining_time: 55

  player:
    temperament: ice_cold
    role: lurker

  evaluate:
    - information_gathering
    - engagement_isolation
    - repositioning
    - objective_awareness
    - mechanical_uncertainty
    - survival_decisions

  outcome:
    predetermined: false
```

The conditions can be initialized for testing, but subsequent decisions, engagements, kills, and outcomes must remain under the control of the simulation. The YAML is illustrative, not a verified schema for the existing codebase.

## 6. Why the simulation may look stale

Based on the previously described movement, gunplay, protocols and dynamic executes, the problem may not necessarily be a lack of tactics. It may be a lack of interactions between existing systems.

A believable sequence could look like this:

1. Entry player misses his opening shots.
2. Defender retreats with low health.
3. Support player throws a flash.
4. Entry player advances before the flash detonates.
5. Entry player becomes partially blinded.
6. Defender hears footsteps and anticipates aggression.
7. Entry player dies.
8. Trader attempts to recover the engagement but loses sight of the defender.
9. IGL temporarily stops the execute.
10. Lurker discovers a weak defensive position elsewhere.
11. Team changes its attack based on the new opportunity.

None of these events necessarily requires a new dedicated tactical script. They require existing systems to influence one another correctly.

## 7. Recommended project structure

Introduce a Reference Scenario Suite alongside the existing simulation implementation.

```text
reference-scenarios/
├── matches/
│   ├── 001-balanced-competitive-match.md
│   ├── 002-dominant-team-collapse.md
│   ├── 003-aggressive-vs-passive.md
│   ├── 004-economic-warfare.md
│   └── 005-overtime-thriller.md
├── situations/
│   ├── clutches.md
│   ├── executes.md
│   ├── retakes.md
│   ├── rotations.md
│   ├── defaults.md
│   ├── gunplay.md
│   ├── movement.md
│   ├── utility.md
│   └── human-errors.md
└── SCENARIO_VALIDATION.md
```

Each reference match should contain different types of rounds, while individual situations should isolate specific behaviors that can be repeatedly tested across different random seeds.

Implementation and review agents should use these scenarios to identify missing capabilities, artificial restrictions, overly deterministic decisions, and systems that fail to interact.

The current source code has not been inspected for this proposal. The suspected causes of stale gameplay are hypotheses rather than confirmed defects. The suggested directory structure is illustrative; the other files are not included in this document.

**The ultimate goal is not to recreate this exact 13–11 match. It is to build a simulation capable of generating thousands of equally interesting matches that nobody has written beforehand.**
