# CHECK.md — FPS AI architecture review and implementation specification

**Revision:** 2026-12-09 | **Scope:** Hexafrags FPS simulation, AI decision quality, action polling, coordination, movement and environmental traversal, organic gunplay and regression safety. P1–P45.

## 0. Agent mandate — read this before touching application code

This is the owner's proposed implementation backlog, not a claim that every feature is absent or authorization to bypass `AGENTS.md`. Read the entire current `AGENTS.md` and its applicable linked handoff records, inspect actual source and test coverage, and reconcile the current branch before proposing edits. The owner wants all P1–P45 addressed across the assigned implementation and independent-review stages, not a wholesale rewrite or unrequested feature expansion. Implement verified gaps in small complete increments. For each increment give a plan of at most five steps, exact files, likely breakage and verification plan, then wait for owner approval as required by `AGENTS.md`. If the owner pauses broad audits or asks to skip checks, honor that; mark unrun qualification as open. Do not claim implementation based on documentation alone.

**Precedence:** active owner decisions and latest applicable handoff contracts override speculative examples and older records. Sections 1–8 below retain the original P1–P16 review in full for traceability. The new P17–P24 and reconciliation/implementation sections following it refine or supersede conflicting details (especially the old roadmap, priority labels and example formulas). The illustrative intervals, scores and diagrams are hypotheses, not current engine measurements, mandatory locks or new gameplay rules. Do not implement an older example where the reconciliation explicitly rejects it.

**Core objective:** make bots responsive without twitchiness, intentional without scripted behavior, and individually distinctive without granting access to hidden state. Prefer small changes to existing mechanisms, measure the causal effect and delete superseded paths only after checking usage and compatibility. No new player attributes, no new role/identity schema, no second AI brain, no new map-specific movement scripts.

**Scope and precedence:** `AGENTS.md` is the authoritative repository handoff and owner-rule dictionary; this prompt package does not modify it. The master backlog is `CHECK.md` (P1–P45). Detailed movement implementation lives in `MOVEMENT_PROMPT.md` (P25–P35), and detailed gunplay implementation lives in `GUNPLAY_PROMPT.md` (P36–P45). Read these specifications for interface dependencies, not as evidence of completed work. The latest applicable owner decision and approved implementation plan control. An assigned domain is not permission to rewrite other domains or bypass AGENTS.md's approval workflow. Keep documentation of actual engineering work in the applicable handoff records under the existing repository rules.

The original P1–P24 material below is retained. Sections 21–24 add the movement and gunplay backlog and supersede the older project-wide roadmap with a unified staged handoff. Section 19 remains the core P1–P24 roadmap for Opus; the detailed implementation files are normative for their assigned domains subject to AGENTS.md and owner approval.

# **Revised FPS Simulation Architecture Proposals**

After reading `AGENTS.md`, I would change the direction of several of the original proposals. Your simulation already has tactical forecasting, dynamic responsibilities, continuous action scoring, player tendencies, learned movement, utility evaluation and team communication.

The next upgrade should focus on **making these existing systems work together**, rather than adding another layer of intelligence that competes with them.

I would preserve the following architecture:

**Player identity**

6 attributes · Personality · Tendencies · Experience

**Perception and knowledge**

Vision · Sound · Comms · Memory · Forecasts

**Team intelligence**

IGL · Gameplan · Playbook · Team adaptation

**Individual intelligence**

Risk · Initiative · Positioning · Local decisions

**Continuous tactical evaluation**

Candidate generation · Expected value · Commitment

**Action execution**

Movement · Gunplay · Utility · Communication · Objectives

**Outcome evaluation and learning**

Decision quality · Execution quality · Experience

This is a conceptual representation of the architecture I recommend, not a proposal to replace the existing engine.

## **P1. Unified approach context and protocol awareness**

**Priority: Critical | Approve with revisions**

The original proposal correctly identifies the disconnect between movement, weapon readiness, corner clearing and objective urgency.

However, I would revise my earlier suggestion of expanding `LiveApproachContext` with numerous new fields. Your existing tactical forecasts and influence maps should already provide much of that information. Reuse them rather than creating duplicated state.

### **What I would implement**

Make every relevant subsystem consume the same interpretation of the current situation.

| Context               | Influences                           |
| --------------------- | ------------------------------------ |
| Expected threat       | Pre-aim, weapon readiness, clearing  |
| Unchecked uncertainty | Information gathering, corner checks |
| Time pressure         | Pace, route choice, thoroughness     |
| Exposure              | Movement, cover selection            |
| Friendly support      | Confidence, engagement choices       |
| Information freshness | Trust in previous observations       |
| Utility protection    | Crossing and scaling decisions       |
| Route progress        | Commitment and reassessment          |

### **Add context-aware FPS protocols**

Protocols are not scripts. They are reusable behavioral considerations that influence the available actions.

| Protocol             | Purpose                                             |
| -------------------- | --------------------------------------------------- |
| Corner clearing      | Check plausible enemy positions along a route       |
| Angle isolation      | Minimize simultaneous enemy exposure                |
| Crosshair placement  | Anticipate likely contact locations                 |
| Weapon readiness     | Prepare the appropriate equipment before contact    |
| Trade readiness      | Maintain the ability to respond to teammate contact |
| Utility readiness    | Evaluate whether utility improves the next action   |
| Rear security        | Consider threats from previously controlled areas   |
| Sound discipline     | Weigh information leakage against movement speed    |
| Cover recovery       | Preserve opportunities to disengage                 |
| Contact reporting    | Communicate meaningful observations                 |
| Objective protection | Consider whether positioning protects the objective |
| Route validation     | Reconsider routes invalidated by new information    |

These protocols should be integrated into existing scoring systems, not implemented as a mandatory checklist that every bot executes sequentially.

A highly skilled player should perform them more efficiently, accurately and consistently. A lower-skilled player can still recognize and attempt the same actions.

This respects your existing gate-free decision architecture.&#x20;

AGENTS.md

## **P2. Evidence-driven tactical reassessment**

**Priority: Critical | Approve with revisions**

The original event-driven interrupt system is useful, but it must preserve your previously fixed fallen-site call loop and dead-IGL communication system.&#x20;

AGENTS.md

AGENTS.md

Instead of letting an event directly trigger a tactical order, let it update the team's knowledge and request reassessment.

Player observes an event

Individual knowledge is updated

Relevant information is communicated

IGL receives the evidence

Existing tactical evaluator reassesses options

Current order is retained, modified or replaced

### **Events worth supporting**

| Evidence                     | Potential implications                     |
| ---------------------------- | ------------------------------------------ |
| Bomb dropped                 | Recovery, containment, coverage            |
| Bomb recovered               | Restore objective progression              |
| Teammate eliminated          | Responsibility redistribution              |
| Enemy spotted                | Update threat distribution                 |
| Enemy lost from sight        | Forecast possible movements                |
| Site compromised             | Reassess defense or attack                 |
| Utility detected             | Update pressure and anticipated intentions |
| Important route cleared      | Reconsider map control                     |
| Multiple contacts            | Reassess enemy concentration               |
| Teammate requests assistance | Evaluate support availability              |
| Route becomes unavailable    | Reconsider destination or movement         |
| Enemy disengages             | Consider advancing or holding              |
| Bomb planted                 | Transition to post-plant evaluation        |
| Defuse heard                 | Reassess objective defense                 |

### **Important improvements**

- Coalesce related observations instead of evaluating every event independently.
- Revalidate delayed evidence when it is delivered.
- Allow genuinely new evidence from the same location to trigger reassessment.
- Preserve existing route commitments unless the new information meaningfully changes their value.
- Retain the designated IGL's calling authority after death.
- Keep `evaluateLiveTacticalOpportunities()` as the sole writer of team information orders.

One correction to the original specification: a 1.25-second polling interval produces an average waiting time of approximately 0.625 seconds if events occur uniformly between polls, not 1.25 seconds. The maximum polling delay is 1.25 seconds.

Measure observation-to-call latency separately from call-to-physical-response latency. A radio message alone does not prove that a player reacted correctly.

## **P3. Dynamic positional intelligence**

**Priority: Critical | Approve territory retirement with safeguards**

I agree with removing `fpsLiveTerritory.ts` as an authority over individual movement and positioning.

However, removing territory assignments must not remove the AI's understanding of map control.

Your existing `fpsLiveTacticalMind.ts`, influence grids, dynamic route forecasting and team coverage evaluation should become the foundation of positioning.

### **Separate map control from territorial ownership**

| Remove                               | Preserve                        |
| ------------------------------------ | ------------------------------- |
| Forced territory tasks               | Knowledge of controlled areas   |
| Fixed-duration zone assignments      | Decaying information confidence |
| Static player ownership of lanes     | Dynamic coverage requirements   |
| Territory-specific scoring overrides | Expected enemy movements        |
| Forced player pairings               | Emergent team spacing           |

### **Proposed positioning considerations**

Every candidate position should be evaluated using:

| Consideration         | Purpose                                               |
| --------------------- | ----------------------------------------------------- |
| Objective coverage    | Can this position protect something valuable?         |
| Exposure              | How vulnerable is the player?                         |
| Information value     | What can be learned from this position?               |
| Weapon suitability    | Does the position suit the current equipment?         |
| Trade potential       | Can teammates respond to contact?                     |
| Crossfire potential   | Does it complement existing sightlines?               |
| Redundant coverage    | Are teammates already watching the same area?         |
| Rotation potential    | Can the player respond elsewhere?                     |
| Retreat potential     | Can the player safely disengage?                      |
| Opponent expectations | Is the position likely to be anticipated?             |
| Arrival timing        | Can the player arrive before the opportunity expires? |
| Commitment            | Is changing the current position worthwhile?          |

Conceptually:

\\[ \begin{aligned} V(p)={}&ObjectiveValue+InformationValue\\\ &+WeaponFit+TeamContribution\\\ &+Commitment-Exposure\\\ &-Redundancy-TravelCost \end{aligned} \\]

The relative weights should come from existing player tendencies, attributes, team strategy and situation.

### **Evaluate the contribution to the entire team**

**Redundant coverage**

Three players provide similar information while another route remains exposed.

**Complementary coverage**

Players provide distinct information with overlapping support where useful.

Illustrative positioning geometry, not prescribed player formations.

The existing whole-team coverage system should calculate the marginal contribution of a candidate position rather than just adding another fixed crossfire bonus.

Do not force at least one CT to anchor a site. Sometimes abandoning a site, stacking another area, or committing to a retake setup is a reasonable decision.

Your engine previously experienced a 79% T win rate when CT positions were selected primarily for safety instead of objective coverage. This is an important regression to prevent.&#x20;

AGENTS.md

## **P4. Probabilistic threat origins**

**Priority: Critical | Redesign original proposal**

The original proposal changes the threat origin from attacker spawn to defender spawn or the planted bomb.

That is insufficient. It changes a static assumption into another static assumption.

A planted bomb is an objective location, not necessarily an enemy location.

### **Proposed solution: distributed threat estimation**

Reuse your existing lawful tactical forecasts to represent several possible enemy approach sectors simultaneously.

Threat hypotheses

Friendly players

Objective

Illustrative probabilities derived from perceived information, not actual hidden enemy positions.

For each threat hypothesis:

\\[ Risk(p)=\sum\_{i=1}^{n}w_i \cdot Exposure(p,i) \\]

Where \\(w_i\\) represents the estimated threat weight of an approach sector.

This allows `livePositionDanger()` to consider:

- Enemy observations and their age.
- Previously cleared areas.
- Possible rotations.
- Audible activity.
- Accessible navigation routes.
- Smoke and other temporary obstructions.
- Opponent tendencies.
- Uncertainty from unaccounted enemies.

### **Performance consideration**

Do not invalidate expensive geometry caches every time threat probabilities change.

Separate cached geometric exposure from dynamic threat weighting. Preserve floor-aware cache keys and origin identity, both of which have caused previous regressions.&#x20;

AGENTS.md

## **P5. Weapon-aware tactical positioning**

**Priority: High | Expand original proposal**

Do not limit this system to anti-eco rounds and suspected AWP purchases.

The AI should continuously consider the expected effectiveness of its own weapon against the opponent's perceived equipment.

Your existing `liveWeaponRangeFit()` and economy reads should be reused.

| Weapon category | Positioning preferences                                  |
| --------------- | -------------------------------------------------------- |
| Shotguns        | Short engagements and compact spaces                     |
| SMGs            | Mobile engagements and shorter sightlines                |
| Rifles          | Flexible engagements across multiple ranges              |
| Sniper rifles   | Isolated sightlines and controlled exposure              |
| Pistols         | Positioning that compensates for equipment disadvantages |
| Heavy weapons   | Sustained engagement opportunities where appropriate     |

These are preferences, not restrictions. A player can choose an unfavorable engagement when the objective, information or expected outcome justifies it.

### **Consider additional factors**

| Factor                     | Tactical effect                                         |
| -------------------------- | ------------------------------------------------------- |
| Armor                      | Changes expected damage effectiveness                   |
| Health                     | Influences survival and exposure decisions              |
| Ammunition                 | Changes prolonged engagement value                      |
| Movement accuracy          | Influences movement and shooting compatibility          |
| Draw time                  | Influences equipment-switching decisions                |
| Penetration                | Changes the value of particular cover                   |
| Enemy equipment confidence | Determines how strongly economy reads influence actions |
| Available utility          | Can offset weapon disadvantages                         |
| Player attributes          | Changes expected execution quality                      |

The positioning system should use the same calibrated combat model that the gunplay system uses wherever practical.

`AGENTS.md` documents a previous issue where inaccurate self-estimated hit probabilities reversed the expected relationship between Rifling and headshot performance. Avoid introducing another independent, uncalibrated combat model.&#x20;

AGENTS.md

The important principle is that **players choose favorable engagements, not mandatory engagement distances.**

## **P6. Adaptive fakes and tactical deception**

**Priority: Medium | Redesign original proposal**

The original proposal assigns a fake player, spends one or two pieces of utility and schedules the real execute 2.5–4.5 seconds later.&#x20;

Pasted text.txt

This would produce repetitive fakes that behave like scripted set pieces.

Instead, deception should become an objective within the existing tactical opportunity evaluator.

### **Possible deception behaviors**

| Behavior          | Intended in-game effect                                |
| ----------------- | ------------------------------------------------------ |
| Utility fake      | Create the perception of an upcoming execute           |
| Presence fake     | Suggest more players are present than observed         |
| Default fake      | Conceal the team's actual opening intention            |
| Delayed execute   | Exploit an opponent's premature response               |
| Fake rotation     | Make the opponent reconsider map control               |
| Re-execute        | Return to an area the opponent expects to be abandoned |
| False commitment  | Preserve ambiguity about the actual objective          |
| Conditioning      | Exploit previously established team patterns           |
| Fake cancellation | Convert an unsuccessful fake into another opportunity  |

### **Proposed fake evaluation**

\\[ \begin{aligned} FakeValue={}&ExpectedOpponentResponse\\\ &+ObjectiveOpportunity\\\ &+DeceptionConfidence\\\ &-ResourceCost-TimeCost\\\ &-IsolationRisk \end{aligned} \\]

The IGL considers whether the opponent is likely to react, but must never receive confirmation of an enemy rotation without lawful evidence.

### **Example: Different outcomes from the same initial fake**

**IGL chooses a fake toward A**

**Team gathers new information and reassesses**

Evidence of CT rotation

**Convert toward B**

No meaningful response

**Continue gathering information**

Unexpected A weakness

**Convert the fake into a real A execute**

Teammate eliminated

**Reassess, regroup or change approach**

These are possible outcomes, not mandatory branches.

A successful fake should be evaluated by its overall contribution to the round, not simply whether utility was thrown at the opposite site.

High Shotcalling should improve the IGL's ability to evaluate and coordinate deception, rather than unlock a special fake mechanic unavailable to other IGLs.

## **P7. Personality-driven mental adaptation**

**Priority: High | Expand original proposal**

This is particularly important for your esports manager game because players need recognizable identities beyond their attribute ratings.

The original proposal treats tilt primarily as increased aggression, independent hero plays and over-peeking.

That would make frustrated players behave too similarly.

### **Different psychological responses**

| Mental response      | Possible behavioral change                           |
| -------------------- | ---------------------------------------------------- |
| Frustration          | Impatience, reduced deliberation                     |
| Anxiety              | Excessive caution, hesitation                        |
| Overconfidence       | Underestimating danger                               |
| Loss of confidence   | Reluctance to initiate                               |
| Determination        | Increased willingness to attempt recovery            |
| Composure            | Maintaining consistent decision quality              |
| Pressure sensitivity | Greater variability in decisions                     |
| Team trust           | Greater willingness to rely on teammates             |
| Loss of trust        | Increased independent decision-making                |
| Mental fatigue       | Less consistent awareness and information processing |

These should be transient effects derived from the existing mental state and personality architecture, not new manager-facing personality dimensions or permanent attributes.

### **The same event should affect different players differently**

### **Illustrative personality reactions**

Three consecutive round losses

Early teammate elimination

Winning several consecutive rounds

High-pressure clutch situation

**Volatile**

May become impatient or overly cautious, depending on their tendencies.

**Steady**

Makes moderate adjustments without abandoning their identity.

**Ice-Cold**

Maintains relatively consistent risk evaluation.

Possible tendencies, not deterministic reactions or measured engine results.

### **Keep attributes and personality separate**

A frustrated player with high Rifling should still possess high Rifling.

Mental state can affect attention, execution consistency, commitment, patience and risk perception, but it should not directly rewrite the player's base attributes.

Because the specification states that mental state already influences aim and sensory noise, inspect those existing effects before adding further modifiers. Otherwise, the same setback could penalize a player multiple times.

### **IGL mental adaptation**

IGLs should also differ in their response to setbacks.

A structured IGL may lean toward a familiar execute. An improvisational IGL may explore unconventional options. A cautious IGL may prioritize economic recovery. A confident IGL may attempt to regain initiative.

None of these responses should be mandatory.

## **P8. Elevation, coordinated retakes and opponent conditioning**

**Priority: High | Separate into three subsystems**

These three features are sufficiently different that combining them into a single implementation proposal makes testing and regression diagnosis unnecessarily difficult.

### **P8.1 — Three-dimensional positional intelligence**

I disagree with automatically rewarding a position because it is elevated.

Higher ground is not inherently superior. It may expose a player to more sightlines, create difficult retreat paths, or make the player easier to anticipate.

**Covered elevation**

Potential value through visibility and reduced exposure.

**Exposed elevation**

Multiple visible approaches can outweigh the height advantage.

Score elevation through its actual geometric consequences:

- Visible body fraction and usable cover.
- Sightline coverage.
- Accessible entry and retreat routes.
- Weapon effectiveness.
- Vertical aim adjustment cost.
- Utility vulnerability.
- Enemy expectations.

Preserve the existing `terrain.levelAllowed` checks before evaluating upper-floor heights.&#x20;

AGENTS.md

### **P8.2 — Adaptive multi-vector retakes**

Your December 7 handoff already describes synchronized retake staging with `regroup → utility → breach`, driven by perceived bomb time, living CT count, staging arrival and utility availability.&#x20;

AGENTS.md

Do not replace that system.

Extend it to evaluate multiple possible approach combinations.

| Retake structure            | Potential value                                  |
| --------------------------- | ------------------------------------------------ |
| Concentrated retake         | Greater local numbers and trade opportunities    |
| Two-direction retake        | Complementary pressure and reduced congestion    |
| Multi-direction retake      | Broader coverage at the cost of cohesion         |
| Delayed supporting approach | Synchronization with teammates                   |
| Immediate contest           | Greater value when time is extremely limited     |
| Partial disengagement       | Equipment preservation when recovery is unlikely |

Choose among them based on navigation ETA, perceived clock slack, utility readiness, team coverage and survival estimates.

Multiple routes should not automatically score better than one route. A single coordinated approach can be the more sensible decision.

### **P8.3 — Opponent conditioning and adaptation**

The original `Build → Cash In` mechanic is too rigid.

Repeating an opening twice does not guarantee that the opponent has developed a meaningful expectation.

Instead, extend the existing opponent tendency and habit systems with confidence-weighted observations.

| Observed pattern            | Possible interpretation             |
| --------------------------- | ----------------------------------- |
| Repeated opening utility    | Expected opening map control        |
| Repeated early contact      | Expected aggression                 |
| Repeated site preference    | Expected objective distribution     |
| Repeated defensive rotation | Opponent reinforcement tendency     |
| Repeated hold position      | Potentially predictable positioning |
| Repeated late execution     | Expected round tempo                |
| Repeated saving behavior    | Expected economic priorities        |

An IGL can then continuously evaluate whether to repeat, exploit or abandon a pattern.

Avoid using exact hidden opponent positions or internal opponent decision variables to determine whether conditioning succeeded.

A good IGL understands what the opponent might expect. An omniscient IGL knows what the opponent will do. Your simulation should support the former.

## **P9. Team utility coordination and spatial coverage**

**Priority: High | Generalize beyond two-smoke walls**

The proposed two-smoke wall is a useful feature, but I would not make it a standalone tactical behavior.

Your simulation should understand the combined effect of multiple grenades.

A two-smoke wall should emerge naturally because the planner recognizes that one smoke cannot sufficiently protect an intended movement.

**Single smoke**

Partial sightline coverage.

**Combined smoke coverage**

Complementary obstruction of the relevant sightlines.

Conceptual in-game smoke coverage. Actual effectiveness must come from the engine's volumetric visibility tests.

### **Utility combinations the planner should understand**

| Combination        | Purpose                                           |
| ------------------ | ------------------------------------------------- |
| Smoke + smoke      | Extend combined vision denial                     |
| Smoke + flash      | Support movement across uncertain areas           |
| Smoke + incendiary | Combine concealment and area denial               |
| Flash + flash      | Cover complementary exposure windows              |
| Flash + HE         | Combine temporary disruption and damage           |
| Incendiary + HE    | Combine displacement and damage opportunities     |
| Delayed utility    | Preserve coverage across different timing windows |
| Staggered utility  | Maintain protection without excessive overlap     |
| Reactive utility   | Adapt to newly received information               |
| Retained utility   | Preserve equipment for future opportunities       |

### **Score utility packages**

Instead of evaluating every grenade independently:

\\[ \begin{aligned} PackageValue={}&CombinedCoverage\\\ &+TimingCompatibility\\\ &+ExpectedTeamBenefit\\\ &-InventoryCost\\\ &-RedundantCoverage\\\ &-FriendlyInterference\\\ &-ExecutionRisk \end{aligned} \\]

An extra grenade should be valuable only when it meaningfully improves the package.

### **Preserve existing systems**

Your handoff already documents:

- Five-factor utility grading.
- Arc and staging validation.
- Entry smoke synchronization.
- Utility handoffs.
- Per-round purchase limits.
- Anti-self-blocking smoke selection.
- Throw preparation and release locking.

These should remain authoritative.&#x20;

AGENTS.md

AGENTS.md

I would also reject the proposed elevation-based one-way smoke formula. Actual visibility from each player's eye position through the volumetric smoke model should determine whether a sightline advantage exists.

A player's Utility and Positioning attributes can influence how effectively they recognize and exploit that advantage, but cannot create visibility that the physics engine does not provide.

## **P10. Persistent movement intent and T-spawn circling**

**Priority: Critical | Move to Wave 1**

I would address this considerably earlier than the original roadmap proposes.

T-spawn circling is probably a symptom of inconsistent tactical intent, although that root cause still needs to be measured in the repository.

The original proposal applies a backfield stagnation penalty based on spawn distance and elapsed time.&#x20;

Pasted text.txt

That could cause players to abandon useful positions simply because they are near spawn.

### **Distinguish productive waiting from indecision**

| Behavior                                         | Classification       |
| ------------------------------------------------ | -------------------- |
| Holding a safe angle                             | Productive           |
| Waiting for synchronized utility                 | Productive           |
| Protecting a bomb carrier                        | Productive           |
| Observing a potential flank                      | Productive           |
| Waiting for teammates to arrive                  | Productive           |
| Repeatedly selecting the same nearby destination | Potential indecision |
| Reversing direction without new information      | Potential indecision |
| Repeatedly abandoning reachable goals            | Potential indecision |
| Attempting an unreachable destination            | Navigation failure   |
| Failing to advance because of body blocking      | Movement obstruction |

### **Preserve movement intention**

A player's active tactical goal needs an associated reason, expected outcome and commitment value.

Reuse the existing tactical choice and progress tracking fields rather than introducing an independent movement authority.

The lifecycle should conceptually behave as follows:

**Select tactical intention**

Evaluate available and reachable opportunities

**Commit to a destination**

Retain the selected route in subsequent shortlists

**Execute movement**

Measure progress along the walkable route

**Evaluate outcome**

Arrival, contact, obstruction or changing evidence

**Reassess intention**

Retain or replace the goal according to expected value

Your existing route commitment rules explicitly require retaining scored destinations, decaying commitment on failed physical progress, and counting commitment only once. Preserve these rules.&#x20;

AGENTS.md

### **Improve quiet-round opportunities**

When Ts have no immediate execute or contact, they should still have meaningful options:

| Possible intention | Purpose                               |
| ------------------ | ------------------------------------- |
| Gather information | Reduce uncertainty                    |
| Hold map control   | Prevent uncontested enemy advancement |
| Support teammate   | Improve coordinated opportunities     |
| Stage utility      | Prepare future tactical actions       |
| Preserve objective | Reduce unnecessary bomb exposure      |
| Probe              | Test enemy responses                  |
| Reposition         | Improve future tactical opportunities |
| Wait               | Maintain a favorable setup            |
| Regroup            | Recover team cohesion                 |
| Maintain pressure  | Preserve uncertainty for the opponent |

These options should compete naturally based on circumstances, without requiring a player to move forward simply because a certain amount of round time has elapsed.

# **4. Additional proposals I would introduce**

The original 10 proposals address specific symptoms. I would add six architectural proposals that target broader decision quality.

These are potential follow-up improvements, not authorization to expand the current implementation scope.

## **P11. Information lifecycle and confidence management**

**Priority: Critical**

The AI needs to distinguish what it knows from what it believes.

| Information type     | Interpretation                        |
| -------------------- | ------------------------------------- |
| Confirmed contact    | Direct lawful observation             |
| Communicated contact | Received teammate observation         |
| Last known position  | Previously confirmed location         |
| Inferred movement    | Possible movement from known evidence |
| Suspected presence   | Unconfirmed threat                    |
| Cleared area         | Recent negative observation           |
| Unknown area         | Insufficient information              |
| Opponent habit       | Historical tendency                   |

Every observation should have meaningful freshness, confidence, spatial uncertainty and provenance, using the existing intelligence structures.

An area being cleared does not mean it remains safe for the rest of the round. Information should decay according to possible enemy movement and subsequent observation.

This system would improve nearly every other proposal without needing to expose hidden information.

## **P12. Dynamic responsibility redistribution**

**Priority: High**

Fixed manager-assigned positions should remain fixed. Responsibilities during a round should remain dynamic.

| Lost capability           | Possible redistribution                           |
| ------------------------- | ------------------------------------------------- |
| Entry eliminated          | Another suitable player initiates when worthwhile |
| Bomb carrier eliminated   | A suitable teammate considers recovery            |
| Utility player eliminated | Remaining utility holders reconsider deployment   |
| Lurker eliminated         | Team reassesses uncovered routes                  |
| Anchor eliminated         | CTs reconsider defensive coverage                 |
| AWPer eliminated          | Teammates consider equipment recovery             |
| IGL eliminated            | Designated IGL continues lawful spectator calling |

Responsibility redistribution should account for proximity along navigable paths, attributes, equipment, risk, existing commitments and team instructions.

Do not implement these as automatic role replacements. Audit and improve the existing round-responsibility system.

## **P13. Tactical opportunity cost**

**Priority: High**

The simulation should understand not only the value of an action but also what is sacrificed by choosing it.

| Action           | Potential opportunity cost                |
| ---------------- | ----------------------------------------- |
| Rotate           | Abandon current coverage                  |
| Advance          | Lose a favorable position                 |
| Use utility      | Reduce later utility availability         |
| Regroup          | Surrender previously gained space         |
| Chase an enemy   | Lose objective timing                     |
| Save equipment   | Sacrifice remaining round-winning chances |
| Hold position    | Miss a timing opportunity                 |
| Recover a weapon | Divert time and attention                 |

This could solve a significant number of apparently irrational choices.

A decision can be individually attractive while being harmful to the team's overall situation.

Extend the existing evaluators rather than adding a second scoring layer that charges costs already accounted for.

## **P14. Teammate action forecasting**

**Priority: High**

Enemy forecasting is useful, but players must also anticipate the expected behavior of teammates.

Each player should be able to estimate, within lawful team knowledge:

- What a teammate is attempting.
- Where they are expected to move.
- When they are expected to arrive.
- Whether they are prepared to provide support.
- Whether their utility is available.
- Whether their current responsibilities may prevent assistance.

This would improve spacing, trades, flash synchronization, entry timing, regrouping and retake coordination.

Your existing time-expanded route forecasting and whole-team spacing system are natural foundations for this. The implementation should improve their consumers, not replace them.

## **P15. Human-like decision imperfections**

**Priority: Medium**

The AI should not play perfectly, even when its information is correct.

However, avoid implementing artificial mistakes through random action cancellation.

Human-like imperfections should emerge from:

| Limitation             | Result                                               |
| ---------------------- | ---------------------------------------------------- |
| Limited attention      | Some information receives less consideration         |
| Imperfect estimation   | Actions may be incorrectly valued                    |
| Delayed communication  | Team knowledge is temporarily inconsistent           |
| Personality bias       | Some opportunities are preferred over others         |
| Incomplete experience  | Certain situations are evaluated less effectively    |
| Mental pressure        | Greater inconsistency under stress                   |
| Mechanical limitations | Correct decisions can be poorly executed             |
| Commitment bias        | A player may retain an increasingly unfavorable plan |

A low-skilled player should still make excellent decisions occasionally. A high-skilled player should still make mistakes occasionally.

The difference should emerge across hundreds of decisions, not from guaranteed behavior in individual situations.

## **P16. Decision quality versus execution quality**

**Priority: Critical for long-term learning**

This is one of the most important distinctions for a management simulation.

| Decision | Execution | Interpretation                                   |
| -------- | --------- | ------------------------------------------------ |
| Good     | Good      | Successful understanding and implementation      |
| Good     | Poor      | Correct idea, insufficient execution             |
| Poor     | Good      | Mechanical skill compensates for a weak decision |
| Poor     | Poor      | Both decision and execution require improvement  |

For example, a player may choose a favorable in-game engagement and still lose because of mechanical execution. That does not automatically make the decision incorrect.

Conversely, winning an unfavorable engagement does not automatically validate the decision.

Your existing `fpsLiveProEvaluator.ts`, utility grading and playbook evaluation should distinguish these outcomes before feeding learning signals back into player behavior.

Preserve frozen official-match learning contracts and avoid allowing temporary mental-state changes to become uncontrolled persistent attribute changes.

# **5. How attributes should influence the entire system**

Keep your existing six attributes. No additional core attributes are necessary.

| Attribute       | Primary influence                                    | Should not determine                             |
| --------------- | ---------------------------------------------------- | ------------------------------------------------ |
| **Rifling**     | Rifle execution, accuracy, engagement effectiveness  | Personality or aggression                        |
| **Sniping**     | Scoped weapon execution and precision                | Mandatory positional behavior                    |
| **Entry**       | Contact initiation and opening engagement execution  | Whether the player must always enter first       |
| **Utility**     | Grenade evaluation, selection and execution          | Exclusive access to advanced utility behavior    |
| **Positioning** | Spatial evaluation, coverage and exposure assessment | Whether the player must play passively           |
| **Shotcalling** | Tactical evaluation, coordination and adaptation     | Automatic authority over every individual action |

Personality determines how a player tends to behave. Attributes determine how competently they understand or execute relevant tasks.

Consequently, two players with identical attributes can have noticeably different identities.

# **6. Revised implementation roadmap**

I would replace the original three-wave roadmap with the following five waves.

**1**

**Decision consistency**

P1, P2, P10

Shared approach context, tactical reassessment, movement intent

**2**

**Spatial intelligence**

P3, P4, P8.1, P11

Territory retirement, distributed threats, vertical geometry, information confidence

**3**

**Team coordination**

P8.2, P9, P12, P14

Adaptive retakes, utility packages, responsibility redistribution, teammate forecasting

**4**

**Tactical depth**

P5, P6, P8.3, P13

Weapon suitability, adaptive fakes, conditioning, opportunity cost

**5**

**Identity and learning**

P7, P15, P16

Mental adaptation, human imperfections, decision and execution evaluation

Each wave should be split into small, independently verified changes according to `AGENTS.md`, rather than committed as one large rewrite. Before implementation, audit which of P11–P16 already exist sufficiently; unnecessary additions should be discarded.

# **7. Recommended verification metrics**

Your existing scorecard is useful, but an overall realism score cannot tell you whether all individual systems are behaving correctly.

I would extend the existing audits with targeted diagnostics.

| Category             | Metrics                                                                 |
| -------------------- | ----------------------------------------------------------------------- |
| Decision consistency | Goal reversals, conflicting orders, commitment cancellations            |
| Spatial intelligence | Redundant coverage, exposure, objective coverage                        |
| Information          | Stale-intel reliance, confidence calibration, unlawful information use  |
| Team coordination    | Trade opportunities, synchronization errors, isolated engagements       |
| Utility              | Marginal grenade contribution, redundant utility, friendly interference |
| Movement             | Unproductive movement, stalled routes, unnecessary equipment switching  |
| Objective play       | Recovery attempts, retake feasibility, objective coverage               |
| Player identity      | Behavioral diversity, personality fidelity, attribute correlations      |
| Decision quality     | Expected value at selection, missed opportunities                       |
| Performance          | Step p50, p95, p99, cache efficiency and frame stalls                   |
| Competitive balance  | Side win rates, plant rates, conversion rates, economy progression      |

### **Sample size matters**

Your handoff contains an important example of why small simulation samples cannot establish competitive balance.

### **Recorded Fontessa balance measurements**

24-round control

66.7% T wins

T 66.7%

CT 33.3%

192-round measurement

31.25% T wins

T 31.25%

CT 68.8%

Historical measurements from AGENTS.md. These are not necessarily controlled comparisons of identical source snapshots.

AGENTS.md

I recommend using identical seed sets for before-and-after comparisons, additional unseen seeds to detect overfitting, and larger match samples for competitive qualification.

Preserve the existing break-testing requirement. Also, distinguish currently failing baseline tests from newly introduced failures rather than reporting a successful build as complete qualification.

# **8. Final prioritization**

| Proposal                             | Priority | Recommendation                     |
| ------------------------------------ | -------- | ---------------------------------- |
| P1. Approach context                 | Critical | Revise and implement               |
| P2. Tactical reassessment            | Critical | Extend existing evaluator          |
| P3. Dynamic positioning              | Critical | Retire territory authority safely  |
| P4. Threat origins                   | Critical | Redesign                           |
| P5. Weapon-aware positioning         | High     | Extend existing weapon evaluation  |
| P6. Adaptive fakes                   | Medium   | Redesign                           |
| P7. Mental adaptation                | High     | Expand existing mental state       |
| P8. Elevation, retakes, conditioning | High     | Separate into three changes        |
| P9. Utility coordination             | High     | Generalize utility planning        |
| P10. Movement intent                 | Critical | Promote to first wave              |
| P11. Information lifecycle           | Critical | Audit and extend                   |
| P12. Responsibility redistribution   | High     | Audit and extend                   |
| P13. Opportunity cost                | High     | Integrate into existing scoring    |
| P14. Teammate forecasting            | High     | Extend existing forecasts          |
| P15. Human imperfections             | Medium   | Refine existing player limitations |
| P16. Decision vs. execution          | Critical | Extend existing outcome evaluation |

## **My recommended design philosophy**

Your simulation should ultimately allow:

**The same situation to produce different decisions from different players, while allowing the same player to make different decisions when the situation changes.**

That is what will create meaningful player identities, adaptable IGLs, distinct team strategies and an interesting esports management experience.

I would prioritize decision consistency over adding more tactical options right now. Having 100 tactical behaviors that compete incorrectly is worse than having 30 behaviors that interact naturally.

This review is grounded in your original specification and `AGENTS.md`. The additional proposals, conceptual formulas and revised roadmap are my design recommendations. I have not audited the underlying TypeScript files, inspected the linked subsystem records, changed application code or run the engine's tests. Those steps are necessary before determining the precise implementation scope.


---

# 9. Repository-aware review and counterproposals (controlling refinements)

Reviewed against the supplied 1,024-line `AGENTS.md` snapshot, not the live repository or linked documents. Historical measurements are evidence of past issues, not proof that they still exist. The following are mandatory reconciliation questions for the agent. Inspect actual source and latest records before claiming a conflict or deleting functionality.

| Existing contract / evidence in AGENTS.md | Counterproposal and constraint |
| --- | --- |
| L41: `scoreTacticalActions()` temperature 0.42; low-EV save options previously selected too often | Separate validity, score refresh, stochastic selection and commit. Measure sample frequency and distribution before tuning weights. Do not change temperature globally just to hide churn. |
| L49–54, 63–68, 430–433: continuous lawful scoring; route retention; commitment counted once; map-generated candidates; property tests; calibrated hit estimates | Scheduling is not a behavioral gate. Retain active candidates; reuse commitment once. Do not add authored locations, forced actions, or a second combat model. Existing physical/game constraints remain authoritative. |
| L46, 48, 61: aim cache renewal, reached goals, source transitions | Invalidate on relevant dependency changes; preserve route-to-hold transitions, angle-check completion and cached aim error. No per-poll random error resampling. |
| L79–95, 301–321: fallen-site order loop, one order writer, contain cost, position cache and one weapon owner | Events supply evidence, not orders. Extend current evaluator and equipment authority; retain call identity, acknowledgements, answered-state semantics, route ownership and floor-aware cache keys. |
| L124–129: December 7 dead IGL and retake contract | Latest decision supersedes older death-takeover records. Dead designated IGL keeps lawful calling, dead teammates receive lawful reports, no dead physical responders; `spectating: true`. Keep `updateRetake()` and perceived clock slack, not fixed phase delays. |
| L131–164: worker offload, prewarming, organic cadence, physical crouch dwell, utility locks | Preserve `fpsLiveBroadcastWorker.ts`, freeze-time prewarming, physics and actual release clocks; audit `fpsLiveTiming.ts` and current adaptive cadence before adding timers. Do not replace physical locks with tactical scheduling or vice versa. |
| L187, 199, 211, 272–276: baseline failures and paused/unqualified audits | Capture current source baseline; do not treat historic counts as present, nor resume an owner-paused broad audit without approval. Explain failed tests' impact. |
| L238–269: rotation persistence, objective coverage, danger based on attacker spawn and unused after plant (historical) | Preserve coverage, lawful responder commitment and contain's opportunity cost. Audit current danger behavior; upgrade threat weighting without discarding geometry caches. |
| L401–406: lawful time-expanded forecasts and spacing already exist | Reuse `fpsLiveTacticalMind.ts`; do not create a duplicate forecast, intelligence map or global omniscient context. |
| L609–628: IGL cadence 1.25 s, fallen-site immediate response, no continuity bonus for continue/contain/regroup | Treat 1.25 s as documented baseline, verify current code. Keep same-call extension and reassessment delay. Do not add generic hysteresis to those team options; change an explicit contract only via separate owner approval. Old situational restrictions must be reconciled with later gate-free owner rule, not reinstated blindly. |
| L659–669: manual aim and reaction wait | Do not double-count reaction and manual-aim delay or let `decide()` overwrite `p.reaction` while `p.target` is active. Preserve `p.acquired`, passive crosshair hits, actual weapon readiness, shot and physical clocks. |
| L795–842: deterministic version-5 official matches, frozen learners, aggregated reports, fixed positions and dynamic jobs | Preserve version-4 support, allocation/replay contracts, TS/worker parity, privacy, deterministic allocator (no RNG), one-second/death handovers and communicated delay. Audit job churn rather than replacing allocator. |
| L883–901, 927–932: append-only learning, tendencies decision-only, exactly six attributes, four personality dimensions, 54 combinations and 540 descriptive identities | Do not revive specialties/25 ratings or add raw aim/spread/damage/reaction bonuses from tendencies. Preserve TS/PHP parity, private DNA, frozen official learning, append-only lineage archives and promotion/rollback rules. Historical identity examples below are illustrative, not a new schema. |

## 9.1 Add, remove, change, upgrade — actual architectural position

| Action | Proposal | Why / expected outcome |
| --- | --- | --- |
| Add | Observable decision lifecycle and timing trace, dependency-aware wakeups, meaningful evidence revisions, decision-level diagnostics | Explain latency and loops rather than guessing from visuals. |
| Add | Short-horizon expected outcome and opportunity-cost evaluation via existing forecasts; marginal contribution to team coverage; coherent action-channel arbitration | Decisions consider consequences, teammates and alternatives. |
| Remove (only after audit) | Duplicate tactical writers, unnecessary resampling, redundant full evaluation, repeated reports, obsolete hardcoded tactical gates, independent territory movement authority | Less churn and conflicting outputs without removing useful information. |
| Change | Separate observation, validation, scoring, sampling, commitment and execution; replace rigid universal polling with hybrid scheduling | Fast reactions, stable long-lived intent. |
| Change | Treat territory as beliefs about control and responsibilities rather than mandatory assigned positions | Flexible, objective-relevant map control. |
| Upgrade | Existing `decide()`, organic timing, aim/route caches, IGL evaluator, responsibility allocator, forecasts, communication, scoring, outcome evaluator | Reuse proven systems and avoid parallel authority. |
| Upgrade | Calibrate scores and uncertainty, preserve seeded stochastic selection, distinguish decision quality from execution; profile CPU and tail latency | Measurable improvements, not just more behaviors. |
| Preserve | Game physics, gunplay, action validity, team order and weapon ownership, role schema, worker/replay contracts, official frozen learning, privacy | No collateral regressions. |

Do not remove `fpsLiveTerritory.ts` as a whole on the assumption that its tasks and control evidence are inseparable. Inventory readers and writers, keep useful control/coverage/uncertainty calculations, migrate competing movement authority only when a replacement is tested, verify references with `git grep`, and remove dead paths rather than retaining duplicate fallbacks. Preserve diagnostic ablations if still used. Explicitly review conflicts with current owner decisions before code.

# 10. P17 — Multi-frequency decision-making and action polling (Critical)

## 10.1 Separate execution and cognition

Not all actions belong to the same poll. Continuous physical execution must not cause repeated tactical decisions. Use the existing fixed simulation clock, not render FPS, wall-clock timers, `Date.now()` or `setInterval` for gameplay. All ranges below are initial hypotheses for profiling, not targets to hardcode or skill gates. Convert to valid simulation-tick scheduling and compare with existing organic cadence.

| Layer | Illustrative interval | Examples |
| --- | --- | --- |
| Physical execution | Every simulation tick | Movement, collision, manual aim, animation state, weapon and objective clocks |
| Sensory perception | 25–100 ms | Vision/contact updates, audible events; preserve current acquisition semantics |
| Immediate reactions | Relevant event | Observed contact, received damage, action invalidation; existing reaction model still applies |
| Micro decisions | 50–150 ms | Equipment readiness, movement adjustment, target tracking decisions |
| Local tactical decisions | 150–350 ms | Position, angle, route and local opportunity assessment |
| Individual intention | 300–750 ms | Continue, hold, support, advance, regroup |
| Team coordination | 250–750 ms | Spacing, arrival forecasts, synchronization; preserve actual duty-election contract |
| IGL evaluation | 500–1,250 ms (documented baseline 1,250 ms) | Tactical calls; do not shorten universally before measuring |
| Strategic reassessment | 2–5 s | Broader round direction and resource allocation; reuse existing evaluator, not another writer |
| Long-term adaptation | Round boundaries / meaningful events | Opponent habits, conditioning and permitted learning |

The existing fixed-step physical/reaction systems keep their exact legal timing. Do not make sensory or combat events wait for a high-level poll. Do not arbitrarily reduce current perception fidelity to fit this table. A validated action can execute for seconds without repeated full search.

## 10.2 Hybrid triggers

Use periodic fallback (bounded max age), relevant event-driven reevaluation, and predicted scheduled wakeups (P21). Pure polling introduces delay; pure events can cause storms and missed updates; every-tick full search consumes CPU and can produce indecision. An event updates lawful knowledge and marks the relevant decision domain dirty; it does not directly select an action. Coalesce related changes and preserve ordering. A cheap validity check is not full candidate generation. Reassess on a dirty relevant dependency, meaningful progress boundary, or bounded due time. Keep existing action if still worthwhile. No generic mandatory commitment timer may block a legal physical interruption or candidate consideration.

```mermaid
flowchart TD
 A[Periodic due / delivered evidence / scheduled wake] --> B[Update lawful context]
 B --> C[Validate current action]
 C --> D[Refresh affected candidates if needed]
 D --> E[Select only on legitimate decision occasion]
 E --> F[Retain or commit through existing selector]
 F --> G[Execute each simulation tick and measure progress]
 G --> C
```

## 10.3 Action-specific reevaluation hypotheses

| Current action | Illustrative interval | Wake conditions |
| --- | --- | --- |
| Walking in controlled area | 400–750 ms | New evidence, obstruction |
| Moving in contested area | 100–250 ms | Contact, utility, teammate progress |
| Holding an angle | 200–500 ms | Contact, coverage changes |
| Engaging | 50–100 ms for decisions, physical aim/fire each tick | Target change, damage, ammo |
| Reloading | Completion event + 100 ms validity check | Contact, completion, actual weapon state |
| Corner checking | 100–200 ms | Visibility or route progress |
| Waiting for teammates | 250–500 ms | Arrival, elimination, forecast change |
| Preparing utility | 100–200 ms | Relevant conditions change; preserve release lock |
| Rotating | 300–750 ms | Delivered team evidence, route validity |
| Information gathering | 200–400 ms | Meaningful observation |
| Saving equipment | 500–1,000 ms | Contact, objective state |
| Regrouping | 200–500 ms | Readiness and progress |
| Plant/defuse | Tick-level physical validity | Completion/interruption; preserve view, progress, stop flags |
| Fake planning | 500–1,250 ms | Lawful new opponent response evidence |

These are not scripted action-dependent decision locks. They express estimated computational need; urgent evidence and validity changes can wake relevant processing earlier. Compare high/low urgency and actual CPU costs.

## 10.4 Latency accounting

Illustrative sequential pipeline: perception 100 ms, comm delivery polling 150 ms, IGL 1,250 ms, individual poll 500 ms, modeled reaction 200 ms. With independent uniform residual waits, expected scheduler delay is `(100+150+1250+500)/2 = 1000 ms`, plus 200 ms reaction = 1.2 s; upper bound is 2.2 s. Assumptions may not hold in an aligned or overlapping pipeline. A single 1.25 s poll contributes 625 ms expected residual wait and up to 1.25 s maximum. A direct local reaction need not traverse the IGL. These are illustrative, not engine measurements.

Record observation time, communication enqueue/delivery, evidence ingestion, due/actual evaluation, selection/commit, reaction eligibility, execution start and physical effect separately. Measure p50/p95/p99 and causal traces, not radio text alone. Do not add a new mandatory reaction delay; current `handleReactionWait`, `p.acquired`, `p.reaction`, manual aim and actual weapon readiness are authoritative. Model communication delay where already appropriate, not instant global knowledge.

## 10.5 Critical correction: rescoring is not resampling

`scoreTacticalActions()` uses softmax temperature 0.42 per AGENTS.md. For an unchanged independent selection chance p per roll, probability of at least one selection over n rolls is `1-(1-p)^n`. At p=0.02 and four rolls per second over ten seconds, this is 55.4%; at one roll per second, 18.3%. This is not an engine result; persistence and correlated draws change it. Merely accelerating a polling clock can change behavior distribution with unchanged scores.

| Operation | Meaning |
| --- | --- |
| Observe | Acquire lawful evidence |
| Validate | Check current action's physical feasibility and dependencies |
| Rescore | Refresh relevant expected values without necessarily consuming RNG |
| Resample | Make a new stochastic choice when a genuine choice occasion exists |
| Commit | Update intention and reason through the authoritative selector |
| Execute | Step physical action without re-rolling it |

Audit actual random consumption at each call site and preserve existing seeded variation. Stable decision episodes may retain a sampled preference or choice until relevant evidence/progress changes, with a bounded refresh; compare against current selector and commitment. Do not force argmax, globally alter temperature, or lock out a candidate based on skill/time. Avoid changing RNG consumption in unrelated physics/learning paths; consider domain-specific deterministic streams only after compatibility analysis and approval. Test sampling-rate sensitivity with unchanged evidence and matched seeds. If a decision is intended to be a time-based probability, calibrate to elapsed simulation time rather than arbitrary poll count (for an independent constant hazard, `p(dt)=1-exp(-lambda*dt)` is an optional reference, not a replacement for softmax). 

# 11. P18 — Action commitment and interruption intelligence (Critical)

Generalize P10's persistent movement intention to meaningful actions without a second controller. Candidate → selected → preparing → executing → evaluating → completed/suspended/abandoned. Store/reuse reason, expected outcome, selectedAt, next evaluation, commitment, progress, dependencies, interruption policy and outcome. Audit existing state fields first; do not create redundant timers/state.

Retain the current action/route in relevant shortlists, mark completed goals before rescoring, and measure progress along walkable paths (`pathLength`). Distinguish waiting for a real dependency, valid holding, obstruction, unreachable route and indecision. Decay commitment on failed physical progress; preserve arrival/retention and aim source transition rules. A suspended action may be resumed only after revalidation. On death, round transition, action completion, or invalidation, clean up pending state and wakes.

Illustrative switching formula: `V(alternative) > V(current) + switchCost` where cost includes lost progress, transition and team consequences. **Not an extra bonus:** existing selector already prices route commitment; count it once, not in base scores and selector again. Preserve stochastic variation and existing no-hysteresis team options `continue`, `contain`, `regroup`. Do not implement the formula as a hard behavioral ban; integrate relevant costs into existing scoring. Example score sequence for action A: .72,.74,.71,.73,.69,.68,.64,.59,.57,.58; B: .70,.71,.73,.72,.72,.74,.76,.79,.80,.78. Naive argmax switches three times; illustrative margin .08 switches once. This is a stability demonstration, not a prescription to replace the softmax selector. Excessive retention can be as harmful as oscillation.

| Action | Interruptibility (conceptual) | Preserve |
| --- | --- | --- |
| Hold / walk | High | Local responsiveness and route progress |
| Rotate | Moderate | Retain useful destination after replaced call, price travel lost |
| Reload / utility preparation | Context-dependent | Actual equipment state and lawful combat interruption |
| Utility release | Physical phase limited | `releaseAt`, `throwLock`, yaw and existing duel cancellation |
| Synchronized execute | Coordination-dependent | Same-call extension, teammate dependency, abandonment semantics |
| Plant / defuse | Context-dependent | Game clock, progress, view, stop flags, actual legality |

An action becoming less desirable is not the same as becoming impossible. Only physical/game constraints determine impossibility; changes in desirability feed scoring. Verify progress and actual movement, not merely goal metadata.

# 12. P19 — Hierarchical decision ownership and concurrent action channels (Critical)

Inventory ownership before coding: team strategy/IGL defines team intent; individual tactical intelligence proposes contributions; existing selectors arbitrate; existing execution subsystems own physical state. Perception feeds evidence upward, never acts as a duplicate tactical writer. Do not build a universal action manager to overwrite current owners.

| Channel | Example concurrent state | Ownership / audit |
| --- | --- | --- |
| Team objective | Support coordinated objective | `evaluateLiveTacticalOpportunities()` sole live team-information order writer |
| Individual intention | Support teammate | Existing individual selector; jobs are inputs, not forced actions |
| Locomotion | Walk / stop / crouch | Existing movement executor, navigation and physical rules |
| Attention | Observe / process reports | Lawful sensing and memory |
| View | Track / pre-aim | Existing manual aim / preAim; no snapping |
| Equipment | Ready / reload / prepare | One weapon owner, `chooseEquipment` and existing execution states |
| Communication | Report / request / acknowledge | Existing delayed comms; no repeat acknowledgements |
| Objective | No active interaction / valid interaction | Existing objective executor and rules |

Compatible actions may run concurrently; incompatible resources (hands, equipment, pose, movement, view, objective interaction) must be resolved by existing constraints. An individual local decision may differ from team intent where lawful evidence warrants it; preserve existing caller acceptance and actual team coordination. Do not let an IGL directly drive individual controls. Dead IGL never physically responds. Trace conflicting writes, rejected proposals, interrupts, and actual physical response. Preserve the fallen-site answered marker and evaluator ID; events never overwrite `informationOrders` directly. Preserve post-round sole weapon ownership.

# 13. P20 — Adaptive attention and information processing (High; foundational audit)

Reassessment frequency should respond to lawful uncertainty, evidence volatility, urgency, teammate dependencies and low confidence, not arbitrary skill tiers. Stable information, meaningful progress, controlled travel and strong current confidence can reduce expensive full searches. Cheap validity checks remain active. Bound maximum deferral, avoid timer starvation and profile cost. A contact-heavy part of a round may warrant ~7–10 local assessments/s versus ~2–3 in quiet periods in an illustrative adaptive trace; these values are not measured targets or mandatory schedules.

Do not equate Positioning >=80 with a 100 ms poll and lower skill with 1,000 ms poll. All players use the same fundamental scheduler; identity/attributes affect recognition and valuation within existing calibrated channels, not raw polling responsiveness. Existing reaction and aim mechanics must remain separate. Preserve four personality dimensions, 54 combinations, 540 identities and current six attributes. Rifling/Sniping inform relevant engagement evaluations, Entry opportunity recognition, Utility utility assessment, Positioning spatial valuation, Shotcalling team-level evaluation. Aggressive/passive/balanced and volatile/steady/ice-cold examples express risk, patience and commitment preferences only, not a replacement schema, new skill unlock or mechanical modifiers. Existing mood/mental effects must be inventoried to avoid stacking penalties. Tendencies are decision-only; no direct accuracy/spread/damage/reaction bonuses. Maintain manager-facing 1–10, private DNA and TS/PHP parity.

# 14. P21 — Predictive and scheduled decision-making (High)

Reuse current time-expanded forecasts and lawful teammate ETAs. Schedule relevant reassessment when a condition is expected to change instead of full polling throughout a wait. Example: teammate expected in 2 s; 100 ms full evaluation gives 21 evaluations including endpoints; estimate, revalidate near arrival, and process arrival gives 3 (about 86% fewer full searches in that hypothetical example). Continue cheap monitoring; new evidence can invalidate the wake, and forecast arrival is not confirmed arrival.

Schedule/revalidate for teammate ETA, utility activation/expiry, equipment draw/reload readiness, route arrival, objective deadline, information expiry and support availability. Use simulation-time due ticks, version tokens and round/actor lifecycle identity to ignore obsolete wakes. Recompute schedule when dependencies change; no fixed wait that causes objective clock expiry. Preserve `updateRetake()` phases and lawful perceived bomb time, actual arrival, utility readiness and physical draw/release clocks. All scheduled decisions are bounded by periodic fallback and actual validity. Avoid introducing a new clock or duplicate state.

Extend existing forecasts for short-horizon expected outcome: present feasibility, ~0–1 s immediate continuity, ~1–3 s progress/team coordination, ~3–8 s local consequences, remaining round opportunity cost. These are illustrative horizons, not action locks. Use existing nav/geometry and uncertainty; do not simulate hidden opponents or query actual future engine state. Evaluate candidate consequences using limited lawful hypotheses, not a second engine or unbounded rollouts. Reuse current tactical EV/forecast consumers, and verify marginal decision value against computation cost.

# 15. P22 — Event priority, provenance, deduplication (Critical)

| Urgency | Example | Handling |
| --- | --- | --- |
| P0 immediate | Physical invalidation, direct lawful contact | Existing relevant local validity/reaction path |
| P1 urgent | Lawfully known elimination, objective change | Wake affected decision domains |
| P2 significant | Delivered contact, route obstruction, material uncertainty change | Prompt relevant evaluation |
| P3 routine | Minor movement/confidence change | Coalesce into next relevant evaluation |
| P4 background | Historical tendencies/statistics | Deferred, permitted learning only |

Priority determines processing urgency, not which action is selected. No global event granting all bots hidden positions or exact CT bomb time. Physical validity may use engine truth for legality, but tactical scoring can use only authorized personal/team evidence; keep debug observer truth separate.

Differentiate enemy becomes visible, disappears, reappears, materially changes observed position, independent corroboration or intel expiry (potentially new evidence) from unchanged repeated visibility and duplicate reports (usually not new). Maintain source/observer, observation/delivery timestamps, confidence, spatial and floor uncertainty, episode/revision identity, answered state. Do not deduplicate solely by position or count; a later independent or changed observation can matter. Coalesce bursts, preserve latest meaningful facts and ordering, revalidate delayed/stale evidence and avoid event → own order → event feedback. No per-tick IGL wake for unchanged observed state. Preserve existing fallen-site once-per-death-count semantics and test real repeat-call sequence; avoid reviving call loops. Use per-domain dependency revisions (if useful) instead of global invalidation. Events must not consume RNG or change orders just by being processed.

# 16. P23 — Deterministic scheduling and performance (Critical audit)

Check whether expensive evaluations are aligned across all ten bots; not confirmed. Synchronized periodic work creates spikes even at acceptable average CPU. Stagger only suitable periodic expensive tasks via deterministic actor/domain offsets, not urgent local reaction or synchronized team-wide decisions. Preserve deterministic ordering and coherent team knowledge; avoid arbitrary wall-clock CPU budgets that change gameplay under load. Budget work by deterministic tick/work units where gameplay is affected; wall-clock profiling is diagnostic. Bounded deferral and priority aging prevent starvation. Do not skip fixed steps to catch up, modify outcomes at 4x speed, or change official/replay contracts.

Use simulation-clock scheduling, deterministic tie-breakers, fixed-step backlog, shared static geometry caches, per-domain dependency versions, partial invalidation, stable candidate reuse, and per-evaluator profiling. Preserve floor/exact origin keys and order-independent `livePositionDanger` computation. Renew retained `aimFocus` cache without resampling error; source transitions replace it. Separate static geometry exposure from dynamic threat weights. Pre-warm static corridor surveys during freeze time. Reuse existing defuser election cache and worker offload; do not create meshes during play. Preserve browser/worker/source parity, deterministic official `simulation_version: 5`, frozen learners, version-4 compatibility and existing report/replay formats. Do not expose private state or inflate reports with full per-tick observations.

Compare serial runs on quiet machine, same snapshot, seeds and match clocks, with p50/p95/p99/max step, evaluator cost, calls, cache hits and tail spikes; distinguish CPU and GPU. No universal FPS improvement claim without real browser/GPU checks. If owner-paused audits remain paused, record that limitation. Do not introduce independent worker architecture merely because historic profiling identified `decide()`/`updateExecute`/smoke planning/defuser election spikes. First count calls and measure current cost.

# 17. P24 — Bot decision telemetry (Critical; first deliverable)

Implement or extend opt-in local/headless instrumentation before tuning. Reuse existing focus-card reason, HUD and scorecard traces as appropriate; do not expose internal private DNA or opponent omniscience, modify official report schema, or add UI scope without approval. Keep all-player overhead mood badges and spectator-only UI unchanged. Diagnostics should be bounded (ring buffer, sampled/aggregated counts, optional trace export); disabled mode has negligible overhead and must not affect RNG, decisions or simulation timing. Separate observer diagnostics from actor knowledge. Test same seed with diagnostics enabled/disabled.

Illustrative debugger record: `actor=T3; intention=support; status=executing; commitmentAge=2.40s; lastEval=38.250s; nextEval=38.500s; candidateScores={continue:.84,hold:.76,reposition:.71,utility:.63,regroup:.42}; retainedReason=alternative_not_worth_switching; previousEvents=ETA_changed@38.000, no_material_change@37.750`. These are mock data, not existing fields or scores. Store current reason, expected outcome, candidate IDs, decomposed scores, feasibility, score version, RNG draw (if any, debug only), trigger/evidence revision, selected versus retained, active dependencies, interruption reason, progress and physical outcome. Explain what the bot knew at selection; outcome evaluation may use ground truth offline only, never feed hidden info into live decisions or official frozen learners.

| Metric | Diagnosis |
| --- | --- |
| Poll/validation/full-score/sample/commit counts per actor/domain/s | Distinguish work from action selection |
| Unchanged-evidence sample count; score delta; action changes/min | Sampling amplification, instability |
| Retention and intention duration; interruptions; repeated action sequences | Commitment and loops |
| Goal reversals, route progress, unproductive idle, blocked routes | Movement symptoms vs physical obstruction |
| Observation→delivery→evaluation→commit→execution→effect latency | Identify scheduler vs cognition vs physical delays |
| Duplicate events/evaluations, stale candidates, missed due events | Dedup, invalidation, starvation |
| Stale-intel use, unlawful reads, independent evidence revisions | Knowledge validity |
| Conflicting writes, equipment draw resets, repeated calls/acks | Ownership regressions |
| CPU per evaluator, p50/p95/p99/max, cache hits, queue age | Performance and workload spikes |
| Teammate ETA error, handover churn, spacing, trade opportunities | Coordination |
| Decision EV calibration vs outcome, execution quality, attribute/identity distributions | Quality without forcing wins or scripted moves |

High no-change validation frequency alone is not a bug. Expensive no-change full searches and repeated stochastic selections deserve investigation. Add diagnostics for `continue`/`contain`/`regroup` as well as explicit orders; prior cancellations often came from default `contain`.

## 17.1 Symptom → competing hypotheses (not confirmed defects)

| Symptom | Investigate |
| --- | --- |
| Spawn circling/reversal/stop-start | Resampling, repeated destination selection, failed path progress, physical obstruction, competing movement writers |
| Standing idle | Productive wait vs missing candidates, unreachable cached route, no useful opportunity |
| Late rotation or ignored teammate contact | Observation, delivery, IGL, local scheduling, execution latency, duties |
| Excessive rotation or regrouping | Repeated evidence, low switch cost, unstable forecasts, duplicated calls |
| Repeated equipment switch or utility prep | Multiple owners, preparation invalidation, weapon draw reset, overlapping selectors |
| Useful hold abandoned | Score instability, uncached aim, excessive resampling or mispriced opportunity cost |
| Identical reactions | Shared weights, simultaneous polling, shared randomness; verify identity distributions |
| Too-fast reaction | Hidden info, perception/cognition/execution clocks incorrectly coupled |
| Frame stalls / different behavior at faster speed | Synchronized full searches, wall-clock scheduling, fixed-step loss |

# 18. Score architecture and further counterproposals

1. **Calibrate before adding factors.** Inventory normalized range, units, weights, source evidence, correlation and RNG consumption. Exposure, danger, survival odds and threat may overlap; score them once or use marginal contributions. Preserve calibrated gunplay trace estimates and softmax temperature unless measured evidence and owner approval support a change. Do not combine arbitrary normalized scores with unscaled seconds or costs. Track score decomposition and distribution, not just winning action. Test monotonic response to worsening odds across seeds; do not demand a particular decision in a fixed fixture.
2. **Information is a belief, not truth.** Existing intelligence and forecasts already have source/age/confidence/uncertainty; improve consumers and expiry rather than adding a competing knowledge store. Use shared interpretation of context without merging private actor/team knowledge or leaking hidden state. Compare identical visible evidence with different hidden opponent states; decision distributions should remain equal where legal knowledge is identical (physics legality exceptions separate).
3. **Team contribution, not ownership.** Existing whole-team spacing and coverage should score marginal contribution and opportunity cost, not a fixed positional label. Keep map control, legal geometry and nav generation, avoid forcing anchors or retake formations; no authored go-here arrays. Audit existing team duties and stable handovers rather than implementing new fixed replacements. Preserve unique manager-selected positions, IGL authority, and latest spectator comms decision.
4. **Short-horizon outcome evaluation.** Use P21 forecast consumers to assess consequences and likely progress instead of myopic score. Do not add hidden-state rollouts, a separate planner or double charge existing costs. Candidate generation must retain meaningful old candidates as pool grows, with bounded search and explicit trace.
5. **Quality vs outcome.** A good decision with poor execution is not the same as a poor decision that succeeds. Reuse `fpsLiveProEvaluator.ts`, existing utility grading and playbook evaluation; use pre-decision lawful evidence and actual physical outcome separately, and preserve frozen official learning / append-only learner lineage and privacy. Do not optimize a single realism score or assume win-rate change equals improvement.

# 19. Core AI implementation order — P1–P24 (see Section 24 for the unified roadmap)

| Wave | Proposals | Deliverable / exit condition |
| --- | --- | --- |
| 0A | P24, audit P17/P19/P23 | Current-source baseline, timing/ownership/RNG inventory, opt-in trace and reproducible symptom fixtures; no gameplay change by telemetry. |
| 0B | P17–P23 (small increments) | Separate validate/score/sample/commit, preserve existing physical reaction timing; evidence-aware scheduler, commitment/ownership, bounded wakes, deterministic cost. Prove a specific gap before changing each domain. |
| 1 | P1, P2, P10 | Unified lawful approach context, evidence-driven reassessment and persistent intent; no repeated calls or destination reversals without cause. |
| 2 | P3, P4, P8.1, P11 | Replace competing territory authority only after preserving control data; distributed threat, geometry and knowledge confidence. |
| 3 | P8.2, P9, P12, P14 | Extend existing retake/utility packages, jobs and forecasts; preserve coordination and physical constraints. |
| 4 | P5, P6, P8.3, P13 | Calibrated weapon suitability, deception/conditioning and opportunity cost with lawful evidence and current score consumers. |
| 5 | P7, P15, P16 | Current identity and human imperfections, decision/execution evaluation without mechanical tendency modifiers or frozen-learning changes. |

P17–P24 are not eight new required modules. Each may be satisfied by auditing and improving existing code, or documented as already satisfied with code references and tests. Do not postpone critical P11 lawful knowledge and P16 outcome integrity where prerequisites to Wave 0/1. Record status of each proposal: `not inspected`, `already satisfied`, `gap confirmed`, `approved`, `implemented and verified`, `blocked`, or `deferred by owner`, plus source, test and handoff references. No silently dropped items or claim of completion from merely listing proposals.

## 19.1 Repository inspection map

| Target (verify exact current paths) | Audit |
| --- | --- |
| `fpsLiveSimulation.ts`, `fpsLiveTiming.ts`, `fpsLiveBrain.ts` | Step order, `decide()`, organic cadence, timers, action selection, RNG, execution and reaction ownership |
| `fpsLiveTacticalMind.ts`, `fpsLivePlanning.ts`, `LiveApproachContext` | Forecasts, information domains, candidate generation/cache validity, route ETA/progress |
| `fpsLiveOpportunities.ts`, `fpsLiveExecuteOpportunity.ts`, `fpsLiveFlankOpportunity.ts`, `evaluateLiveTacticalOpportunities()` | Team call cadence, same-call extension, event inputs, candidate continuity exceptions, clock slack |
| `fpsLiveTerritory.ts`, `fpsSpatialAwareness.ts`, `fpsLivePositionDanger.ts` | Competing movement authority vs useful control, coverage and danger cache keys |
| `fpsLiveSidePriorities.ts`, `liveWeaponRangeFit()`, `scoreTacticalActions()` | EV calibration, overlapping costs, stochastic selection |
| `fpsLiveActorTypes.ts`, `fpsLiveMovement.ts`, `fpsLiveGunplay.ts`, `fpsLiveAim.ts` | State/physical clocks, interruption, `aimFocus`, manual reaction and weapon writer |
| `fpsSmokePlanner.ts`, `fpsUtilityBrain.ts`, `fpsUtilityPurpose.ts` | Actual release locks, utility staging, combined outcome, cache and runtime import boundaries |
| `fpsLiveComms.ts`, `fpsLiveUtilityRead.ts`, `fpsRoundResponsibilities.ts` | Lawful delivery/dedup, handover cadence and ownership |
| `fpsLiveProEvaluator.ts`, `fpsCs2Scoring.ts`, `scripts/score-cs2-realism.mjs` | Quality/outcomes, aggregated metrics and CLI output |
| `fpsLiveBroadcastWorker.ts`, `fpsOfficialLiveMatch.ts`, `fpsLiveReplay.ts` | Deterministic execution, worker parity, frozen learners, report/replay compatibility |

Read linked subsystem records: `docs/fps-fontessa-and-tactical-ai-20261207.md`, `docs/fps-polish-xray-barrel-and-comms-20261207.md`, `docs/fps-dead-igl-and-retake-staging-20261207.md`, `docs/fps-performance-smoothness-20261207.md`, `docs/fps-bot-decisions-20261205.md`, `docs/fps-rotation-hold-vision-camera-20261205.md`, `docs/fps-live-tactical-mind-20261202.md`, `docs/fps-side-priorities-20261201.md`, `docs/fps-tactical-opportunities-20261121.md`, `docs/fps-gameplay-gunplay-aim-polish-20261120.md`, `docs/fps-round-responsibilities-20261117.md`, `docs/fps-official-live-engine-20261118.md`, `docs/fps-player-architecture-v4-20261114.md` and other applicable records from the current handoff. These documents were not attached here; agent must open them in repo.

For each polling mechanism answer: what/why; frequency and triggers; simulation or wall clock; validate/score/sample/commit/execute; owner and writers; unchanged work; early wake; action retention; conflicts; cache/schedule feasibility; added latency; speed parity; measured cost. Produce a table with file:line, current cadence, dependencies, RNG, proposed change, risk and evidence. Include physical per-tick checks that must NOT change.

# 20. Verification and acceptance criteria

- Baseline the actual working tree and note concurrent edits; compare stable snapshots, same seed sets, same maps/rounds, same metrics and settings. Fontessa is currently enabled per supplied records; do not re-enable Spillway or alter official allocation; old map records are historical. Use held-out seeds, confidence intervals/distributions and multiple full matches when approved, not 24-round win rates as proof. Keep existing scorecard weights and exact counts; new metrics optional/backward-compatible. Distinguish physics/game tests (strict) from decision direction/invariants/distributions (multi-seed); never pin one exact stochastic decision.
- Required deterministic properties: unchanged evidence does not cause accidental repeated sampling solely from faster validation; meaningful new lawful evidence wakes appropriate domain within measured budget; no duplicate order/weapon writer; retained route stays eligible; failed progress decays commitment; no repeated ack/draw/release; no invalid action, no hidden evidence, no reaction delay stacking, no timer starvation; dead IGL still calls but never moves; same seeds and inputs reproduce outcomes across speed/render/headless/worker builds within supported contract. New versions may legitimately change outcomes vs old baseline; within-version reproducibility is mandatory, do not rewrite existing replays/allocations.
- Stress fixtures: event burst of unchanged observations vs new corroboration at same spot, stale delivery, call replacement before arrival (including `contain`), routine quiet period vs contact, reached route goal, blocked body/unreachable path, weapon and utility prep interruption, retake clock deadline, held crosshair, death and round cleanup, different simulation speeds. Compare equivalent legal knowledge with different hidden truth; test actual physical behavior, not only reason strings. Use controlled ablations to attribute causality.
- Every focused regression test must pass before deliberate in-place break and fail for intended reason after break; revert only own mutation (no file copy overwriting other worker). Preserve exact line endings, atomic sequential edits and stable snapshots. Verify no new baseline failures by name and diagnose existing failures' player effect. Do not claim baseline failures are qualified or hide them. Owner skip/pause instructions override checks; state what remains unqualified.
- Follow `AGENTS.md`: Web `npm install`, `npm run dev`, open `http://localhost:5173`; root `npm run check:game`, `npm run build`, focused suites; Web `tsc -b`, asset tests and worker bundle build from `EsportsClash.Web`, worker `node --check`, relevant official/replay checks and browser inspection when appropriate. Confirm exact current commands in repo. Bound synchronous runs externally, do not run duplicate full matches or benchmark in parallel. Rebuild checked-in worker for shared engine changes and verify source/bundle parity. No deployment or catalog/data mutation unless separately requested.
- Existing tools to inspect: `scripts/audit-live-polish.mjs`, `scripts/audit-live-opportunities.mjs` (with/without `--fixed-tactics` where appropriate), `scripts/trace-live-loitering.mjs`, `scripts/score-cs2-realism.mjs`, `scripts/diagnose-role-duties.mjs`, `--retake-trace=FILE`, `--fidelity`; verify current CLI options. Preserve tests for held aim, body vision, route clearance, utility arcs, team calls, engine timing and existing worker/replay compatibility. Do not relax benchmarks to obtain passing results.
- For every increment report baseline, exact change, why, matched before/after metrics, passing/failing/skipped tests, mutation evidence, known limitations and three steps the owner can use to verify. Update applicable handoff record and preventive rule in `AGENTS.md` when correcting an identified mistake. Keep working-tree changes scoped and do not edit owner policies unilaterally.

## Core P1–P24 implementation instruction

The target is not more frequent decisions or more scripted behaviors. It is the right decision at the right time with coherent ongoing execution, meaningful variation and lawful knowledge. Start with Wave 0A only: inventory current mechanisms, inspect linked records, establish an approved baseline and propose a small instrumentation increment with at most five steps, files and likely breakage; wait for approval before application code. Then progress through the remaining approved increments, documenting all P1–P24 dispositions in the core implementation; continue the remaining proposal dispositions in the assigned movement and gunplay stages in Section 24. If a proposal conflicts with an explicit owner decision, show the conflict, explain tradeoffs, and propose a replacement rather than silently overriding it. This specification does not certify implementation, test results, competitive balance or professional-level intelligence.

# 21. Movement intelligence and environmental affordances — P25–P35

The owner observes stale, robotic bot movement and suspects the map lacks sufficiently useful jumpable, climbable, boostable and interconnected elevated geometry. These are observations, not confirmed causes. CS2 is the primary mechanical reference; Valorant is a supplementary reference for controlled movement expression, not a second physics model. Improve what the environment permits, what bots recognize and select, what the controller physically executes, and what the spectator sees. Do not substitute animation polish or navigation labels for real mechanics. Full implementation requirements, safeguards, tests and stages M0–M6 are in [MOVEMENT_PROMPT.md](MOVEMENT_PROMPT.md).

| ID | Priority | Objective and implementation direction |
| --- | --- | --- |
| P25 | High | Audit and enrich actual environment affordances: crates, boxes, barrels, furniture, benches, planters, low walls, railings, window sills, stairs, slopes, ledges, balconies, roofs, scaffolds, ladders, gaps, destructibles and cooperative support. Propose useful connected geometry, not arbitrary object counts. Preserve map identity, boundaries and layout approval; align rendered surfaces, physics, terrain, traces and radar. |
| P26 | Critical | Extend the existing nav graph with geometry-derived directional traversal candidates. Validate swept standing/crouched body, required momentum, overhead clearance, full trajectory, landing support, exits, physical timing and dynamic dependencies. Prewarm/cache static discovery; never hardcode bot destinations or invent phantom links. |
| P27 | High | Physically valid two-player boosts, standing/crouched support and jump-assisted transitions where approved. Score teammate availability, actual support, arrival/exit feasibility, lost responsibilities and completion; allow cancellation, recovery and death/reset cleanup. No scripted alignment or teleporting. |
| P28 | Critical | Audit ground acceleration/deceleration, counter-strafing, lateral/diagonal/backward movement, precision and silent walking, crouch, turns, standing/running/crouch/strafe jumps, air control, landings, slopes, ladders and optional consecutive jumps/surf-like traversal. Preserve existing deliberate airborne, anti-hop and movement policies unless an explicit approved change is justified. |
| P29 | Critical | Separate tactical destination, route, continuous trajectory, local steering, locomotion, view and animation. Challenge existing any-angle smoothing, abrupt turns, unnatural stops, snapping, gait mismatch and body/view coupling with physical evidence. Keep deliberate sharp stops when useful; no artificial jitter. |
| P30 | Critical | Score alternative physically feasible movement techniques in the existing decision system using progress, value, timing, readiness, coordination, reliability, cost, uncertainty and noise without duplicating scoring. Preserve intent while adjusting execution. |
| P31 | High | Express player-specific movement rhythm, precision, efficiency, preferences, momentum and adaptability using existing attributes, derived channels, experience and decision-only tendencies. No seventh rating or specialty; no skill-based access gates. |
| P32 | Critical | Synchronize real velocity, crouch/jump/land state, collision, spread, manual aim, weapon/utility readiness, audio, gait, feet, rig, camera and interpolated display clock. Animation follows physical truth, not the reverse. |
| P33 | High | Detect blocked routes, failed jumps, invalid landings, dynamic topology, interrupted boosts and stalls; recover physically, reattach to valid floor and repair local route before unnecessarily discarding strategic intent. Preserve directional endpoint and progress contracts. |
| P34 | High | Measure meaningful traversal richness: walkable and accessible elevated surfaces, valid directional jumps/boosts/drops/ladders, interconnected routes, actual use, reliability, bottlenecks, alternative routes and objective/timing effects. Produce overlay/footage and geometry evidence; no fabricated minimum counts. |
| P35 | High | Calibrate movement with approved professional demo telemetry where available: velocity, view orientation, acceleration, turns, stance, jumps, stops, route curvature, movement at firing, teammate separation and traversal. Distinguish direct observations from inferred intent; compare contextual distributions, not memorized coordinates. Keep official learners frozen. |

**Acceptance:** establish M0 baseline with actual source, geometry, motion, ownership and timings before changes. Verify physically valid connections and movement through the normal controller; test invalid paths, access/egress, floors, support, collision, boost cancellation and no teleports. Compare matched and held-out seeds, 1P/3P footage, motion distributions, productive waiting vs stalls, actual geometry, actual usage, performance, parity and deterministic outcomes. Do not impose movement tricks, mandatory jump frequencies, fixed route locations or skill gates. Preserve the latest Fontessa and disabled-map contracts, existing learned motion, animation, worker prewarm and single-owner action lifecycle. Map/physics-policy changes require explicit owner approval. See the dedicated prompt for the complete inventory, formulas, candidate categories and test details.

# 22. Gunplay intelligence and uncertainty — P36–P45

The owner sees bots frequently fire one tap and appear to know instantly that the opponent died. The objective is not to reduce accuracy or force more bullets; it is to make decisions and motor responses depend on information the simulated player has actually processed. Engine truth may resolve damage, death and game rules immediately, while player knowledge depends on legal observations, public information and existing recognition/motor timing. Valid one-taps must remain possible. A November 21, 2026 source snapshot contained `confirmedDeaths.add(victim.id)` in damage resolution, target retention consulting that set, per-shot cadence recalculation and distance-based overrides. These are historical audit leads only; December 7 cadence/post-kill changes may have superseded them. Verify current source and call paths rather than claiming a confirmed bug. Full requirements, safeguards, G0–G5 stages and tests are in [GUNPLAY_PROMPT.md](GUNPLAY_PROMPT.md).

| ID | Priority | Objective and implementation direction |
| --- | --- | --- |
| P36 | Critical | Separate physical world truth, public game information, private player perception and privileged diagnostic data. Audit hidden HP/armor, actual damage, death flags, actor references, learner inputs and target filters; permit legitimate sensory, team and public information, not hidden truth. Dead bodies are not live hitboxes; preserve correct physics and round progression. |
| P37 | Critical | Model recognition of legal elimination evidence (visible death, audible feedback, kill feed, delivered reports) and uncertainty when contact disappears. The existing lethal/nonlethal headshot audio remains authoritative and can be a valid cue. No artificial global confirmation delay, no automatic hidden death-driven trigger release, and no mandatory post-kill shots. |
| P38 | Critical | Separate firing intention, motor trigger input, weapon shot eligibility, physical resolution and perceived feedback. Preserve an active firing string where physically legal; use existing single-owner clocks, no per-shot tactical reset or duplicated trigger controller. Real death, round end, ammunition, reload and other physical constraints remain authoritative. |
| P39 | Critical | Context-sensitive taps, repeated taps, short/extended bursts, repeated bursts, sustained and interrupted strings. Audit per-shot resampling and rigid distance overrides; use calibrated preferences and weapon limits. Separate chosen cadence from observed shots truncated by a genuine kill, loss of opportunity or round end. Never prescribe spray quotas. |
| P40 | High | Calibrate believable imperfections through existing perception, attention, motor error and judgment: premature assumptions, delayed recognition, imperfect tracking/flicks, hesitation, premature/excessive commitment and correction. Do not inject random cancellation, artificial misses or forced failure. |
| P41 | High | Preserve real weapon recoil, learned/manual compensation, recovery, aim punch and active-string transfer. Nonzero recoil index alone is not an active spray; no free reset on target switch or death, no head-lock or hit-result aim correction. |
| P42 | Critical | Distinguish contact detection, recognition, attention, motor aim and action. Allow overlapping processing, preserve `p.acquired`, `p.reaction`, held crosshair and existing manual-aim contracts. No six serial timers or stacked reaction delay. |
| P43 | High | Preserve and audit weapon-specific physical input and cycling behavior, including automatic versus semi-auto/burst, scope/bolt states, recoil, recovery and pellet mechanics. Do not model all categories as identical policies or invent weapon mechanics. |
| P44 | High | Individual precision/burst/spray preferences, confidence, trigger discipline, adaptation and motor execution within the six-attribute/four-personality architecture. Decision-only tendencies do not directly modify physical damage, spread or reaction. |
| P45 | Critical | Establish context-stratified telemetry: single-shot engagements vs selected taps, first-shot lethal/hit rate, firing strings, inter-shot and inter-string timing, recognition/release latency, follow-up shots conditional on legal opportunity, false assumptions, reacquisition, recoil, movement state, identity, information isolation, RNG and cost. Compare approved demo data where possible; no invented reference distribution. |

**Acceptance:** G0 must establish actual root causes before gameplay edits. Run matched-observation information-isolation tests with different hidden truth and identical allowed cues, RNG and own state; compare decisions only until legitimate distinguishing evidence arrives, not physical outcomes. Verify active-trigger mechanical eligibility, released trigger and one-tap control, legal confirmation, obscured/lost contact, nonlethal impact, target transitions, empty ammo/reload, round end, cleanup, display/audio clocks, manual aim and recoil. Distinguish perception, cognition and motor latency without double counting; measure actual firing strings by weapon and context and check performance/determinism. Preserve approved public death information and distinctive headshot audio; do not hide legitimate cues to manufacture uncertainty. No forced extra shots, arbitrary delay, accuracy nerf or fake behavior to inflate the scorecard.

# 23. Shared architecture and cross-domain integration

| Shared concern | Required contract across P1–P45 |
| --- | --- |
| Scheduling / RNG (P17–P24) | Validation and physical execution may be frequent without stochastic reselection. Movement recovery and combat cue processing use the shared simulation-clock lifecycle, not competing timers. |
| Knowledge (P2, P11, P22, P36–P37, P42) | Legal evidence, public information, delivery, freshness and perceived confidence are shared contracts. A physical target/geometry invalidation does not itself grant private knowledge. Observer diagnostics may know more than the player. |
| Intent / action ownership (P10, P18–P19, P29–P30, P33, P38) | Retain goals while adjusting execution, one writer for each committed state, physical constraints authoritative, no double-counted commitment, no duplicate locomotion or trigger brain. |
| Geometry and physics (P3–P4, P8.1, P25–P29, P32) | Use the same validated floor-aware world for movement, sightlines, collision and shot traces. Static geometry discovery is bounded and prewarmed; changing it requires downstream verification. |
| Team interaction (P9, P12, P14, P27) | Cooperative movement is physically and temporally feasible, lawful and coordinated through existing duties/comms, not forced role scripts. |
| Weapon and movement (P5, P28–P32, P38–P43) | Actual velocity, stance, aim, input, recoil, equipment, trigger and display clocks agree; protect existing reaction, draw, reload, throw and round rules. |
| Identity and learning (P7, P15–P16, P31, P35, P40, P44–P45) | Distinguish decision vs execution quality, preserve lawful inputs, current attributes/tendencies, frozen official learners and private identity; calibrate from evidence rather than fixed quotas. |

Each stage uses the same evidence standard: preserve the pre-change revision, compare identical inputs and seeds plus held-out seeds, instrument without changing RNG/behavior, qualify mandatory rules and deterministic parity, test actual observed outcomes, and break-test focused regressions. Use opt-in bounded telemetry with exact counts, not private public-report leakage. Do not optimize a single aggregate score or cosmetic behavior at the expense of actual gameplay. Keep current owner decisions intact and flag conflicting proposals explicitly.

# 24. Unified P1–P45 execution and model handoff order (controlling)

| Stage | Primary agent / active prompt | Scope and handoff |
| --- | --- | --- |
| A | Opus 5.5 High — `CLAUDE_PROMPT.md` | P1–P24, Waves 0A–5. Establish shared lawful information, scheduling, selection, action ownership and diagnostics. Record movement/gunplay dependencies without silently expanding scope. Freeze the verified core revision and handoffs. |
| B | Neon High — `NEON_PROMPT.md` | Independently challenge the core computational architecture, especially P17–P24 and spatial/scoring foundations. Integrate and verify approved improvements. |
| Coop | Hybrid Emergent Cooperative AI (`docs/fps-cooperative-planning-contract.md`) | Authoritative cooperative plan consolidation (`LiveInformationOrder` + `fpsLiveCooperativePlan.ts`), prospective joint task composition, dependencies, plan-bound reservations, comms-delayed acceptance, concurrent execution, and partial repair across T and CT. P21 predictive wakes remain deferred; P8.3 learned common-spot map knowledge remains retired. |
| C | Neon High — `MOVEMENT_PROMPT.md` | P25–P35, M0–M6: locomotion, real map geometry, traversal discovery, cooperative boosting, recovery, integration and calibration. Freeze accepted movement baseline. |
| D | Sol 6.2 High — `SOL_PROMPT.md` | Independently challenge the latest accepted core and movement implementations for behavioral consistency, team coordination, identity, learning and contextual movement. Resolve integration gaps in approved batches. |
| E | Sol 6.2 High — `GUNPLAY_PROMPT.md` | P36–P45, G0–G5: combat perception/confirmation, trigger lifecycle, organic cadence, attention, recoil/weapon integration and qualification. Freeze the verified combat baseline. |
| F | Neon High — scoped independent calibration review; Sol High — final integration review | Review P36–P45 numerical assumptions, timing, weapon/trajectory math, performance and statistics; then verify combined P1–P45 behavior and compatibility. Do not repeat already-qualified work without reason. |

Audit-only work may run in parallel from a frozen revision, but application edits and integration on shared simulation files must be sequential. Reproduce findings on the latest accepted revision before editing, document interface changes and run affected downstream checks. A shared prerequisite may move earlier only with a scoped approved plan; no model is required to wait for unrelated work when the owner approves a better dependency order. A reviewer may reject any speculative design if the objective is met or a better evidence-supported alternative exists. Mark blocked or deferred items explicitly.

Maintain a single master disposition index for P1–P45 (including P8 subproposals), with owner, current revision, status, source/test references, verified baseline/comparison, rejected alternatives and cross-domain dependencies. Detailed audit and implementation documents can live in their existing handoff records. Each stage's final deliverable must identify the exact accepted revision and commands/seeds to reproduce; no proposal is complete just because it was described. Start with Opus Wave 0A unless the owner explicitly selects a different stage. The independent agents are empowered to challenge, keep, add, remove, change, upgrade, consolidate or reject previous implementations within scope using evidence. The six updated prompt files are specifications, not a certification that any source code or tests have changed.
