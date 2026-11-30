# FPS Movement State-Interaction Matrix, CS Crouch Restrictions, and Anti-Hesitation AI (2026-11-22)

This record documents the movement state-interaction matrix, Counter-Strike crouch stamina/cooldown restrictions, and AI anti-hesitation changes across `fpsLiveMovement.ts`, `fpsLiveActorTypes.ts`, `fpsLiveOpportunities.ts`, `fpsLiveExecuteOpportunity.ts`, and `fpsLiveSimulation.ts`.

---

## 1. Movement State-Interaction Matrix (`LIVE_MOVEMENT_INTERACTION_RULES`)

Exported from `EsportsClash.Web/src/fps/fpsLiveMovement.ts` and enforced in `applyLiveMovementInteractions`, `advanceLiveVelocity`, `advanceElevation`, `tryStartJump`, and `applyMotion`:

| Rule ID | Primary State | Secondary State | Allowed | Physics / Simulation Effect |
| --- | --- | --- | --- | --- |
| `airborne-horizontal-momentum-lock` | `jump` | `directional_move` | No (reversal locked) | Launch horizontal velocity (`airLaunchVx`, `airLaunchVz`) is recorded at takeoff. While airborne (`jump === true`), any wish component opposing the launch direction (`dot(wish, launchDir) < 0`) is clamped out (`clampAirborneWishVelocity`) so an actor jumping left cannot reverse or move right in mid-air. |
| `airborne-crouch-leg-tuck` | `jump` | `crouch` | Yes | Crouching in mid-air is always permitted (even when ground `crouchCooldownUntil` is active). Sets `airCrouchTuck = true`, tucking the legs upward to raise lower-body obstacle clearance by `+0.18 m` (`liveActorCollisionSpan`) without altering horizontal flight trajectory. |
| `landing-compression-bunnyhop-prevention` | `landing` | `jump` / `run` | No (re-jump blocked) | Landing from a jump sets `landRecoveryUntil = time + (wasAirCrouched ? 0.22 : 0.14)`, immediately dampens horizontal speed by `0.72x` (`LIVE_LAND_SPEED_DAMPING`), and blocks initiating a new jump (`canInitiateLiveJump`) until `time >= landRecoveryUntil`. |
| `crouch-sprint-cancellation-and-clearance` | `crouch` | `run` | No | Grounded crouch immediately cancels sprinting/running (`stance = 'crouch'`), clamps wish speed to fatigue-adjusted `liveEffectiveCrouchSpeed(crouchFatigue)`, enforces re-crouch cooldown after uncrouching, and checks `1.72 m` overhead geometry clearance (`hasStandingHeadroom`) so an actor under a low ceiling stays crouched. |
| `scope-movement-and-jump-break` | `scoped` | `run` / `jump` | No (jump breaks scope) | While `scopeState === 'scoped' \| 'raising'`, ground movement speed is capped to `LIVE_SCOPED_WALK_SPEED` (`1.1 m/s`) and jumping immediately breaks scope back to hip (`scopeState = 'hip'`, `scopeLevel = 0`). |
| `objective-channel-movement-lock` | `channel` | `jump` / `directional_move` | No | Planting or defusing (`channel > 0`) forces grounded crouch and zero horizontal wish (`{ x: 0, z: 0 }`); jumping or horizontal displacement above `0.35 m/s` cancels the channel (`channel = 0`). |
| `reload-equip-movement-cap` | `reload` | `run` / `peek` | Capped (`3.3 m/s`) | Active reloading (`reload > 0`) caps ground movement speed to `LIVE_RELOAD_MOVE_SPEED` (`3.3 m/s`), prevents initiating new wide peeks mid-reload, and returns active outward peeks to cover. |
| `utility-prep-movement-interaction` | `utilityPrep` | `directional_move` / `jump` | Vector-locked | Stationary/crouch utility lineups lock horizontal translation to `{ x: 0, z: 0 }` during pin-pull and release; mobile/jump throws (`walk`, `run`, `running-bounce`, `step`, `walk-jump`, `run-jump`) lock horizontal direction along the throw approach vector `(sin(launchYaw), cos(launchYaw))`. |

---

## 2. Counter-Strike Crouch Stamina, Cooldown & AI Crouch Discipline

### Crouch Stamina & Cooldown Formulas (`fpsLiveMovement.ts`)
- **State fields on `LiveActor` (`fpsLiveActorTypes.ts`)**: `crouchFatigue`, `crouchCooldownUntil`, `crouchTransition`, `lastCrouchToggleAt`, `airLaunchVx`, `airLaunchVz`, `airCrouchTuck`, `landRecoveryUntil`.
- **Per-transition fatigue**: Each grounded crouch transition adds `+0.34` (`LIVE_CROUCH_FATIGUE_STEP`, clamped to `[0, 1]`), and decays at `0.45 / s` (`LIVE_CROUCH_FATIGUE_DECAY`) when not toggling.
- **Re-crouch cooldown after standing up**:
  $$\text{LIVE\_CROUCH\_COOLDOWN} = 0.22 + 0.38 \cdot \text{crouchFatigue}\text{ (seconds)}$$
  While `time < crouchCooldownUntil`, grounded re-crouch requests (outside objective channels) are blocked, preventing crouch-spam / teabag-dodging. Airborne leg-tuck crouches remain allowed.
- **Fatigue-scaled crouch-walk speed & transition speed**:
  $$\text{liveEffectiveCrouchSpeed}(f) = \text{LIVE\_CROUCH\_SPEED} \cdot (1 - 0.45 \cdot f) \in [0.55 \cdot \text{LIVE\_CROUCH\_SPEED},\ \text{LIVE\_CROUCH\_SPEED}]$$
  $$\text{liveCrouchTransitionSpeed}(f) = 7.5 \cdot (1 - 0.55 \cdot f)\text{ s}^{-1}$$

### Strict AI Crouch Discipline (`fpsLiveSimulation.ts`)
- **Removed casual site-hold auto-crouching**: Defenders holding within 14 m of site A or B no longer automatically force `p.crouch = true` while idle on a hold (`move()` when `!next`).
- **Committed duel crouch-spraying (`beginPostReactionDuel`, `stepDuelMovement`)**:
  - Requires burst depth `p.burst >= 3..5` (by `crouchSpray` tendency), engagement distance `7..22 m`, duel commitment `>= 0.65`, ready crouch stamina (`time >= crouchCooldownUntil` and `crouchFatigue < 0.65`), and not being in an active `tradeSwing`, `tradeContext`, or non-crouch peek.

---

## 3. Eliminating AI Decision Hesitation

1. **Zero movement freeze on call acknowledgment (`move()`)**:
   - Removed the `p.action = 'Acknowledging the new call'` full-stop movement block (`applyMotion(p, { x: 0, z: 0 }, dt, 'hold')`) during `order.mode === 'rotate'` communication windows. Bots now acknowledge and transition on the move.
2. **Caller reassessment dead-air trimmed by ~65% (`reassessTacticalOpportunity`, `callFromInformation`, `updateExecute`)**:
   - Reduced `planAssessmentDelay` by 65% (`0.35x` multiplier, `0.08 s` floor) when abandoning a blocked execute or redirecting away from a stacked site.
   - Reduced post-utility execute release delay in `updateExecute()` from `1.2 s` to `0.55 s`, and allowed `fast` execute styles with zero grenades to release immediately (`evaluateLiveExecuteOpportunity`).
   - Tightened tactical opportunity commitment hysteresis (`age < 1.25 s`, score delta `0.65`) in `evaluateLiveTacticalOpportunities`.
3. **Moving angle-clearing slices (`move()`)**:
   - Replaced full-stop angle-clearing freezes (`0.35–0.6 s` at `{ x: 0, z: 0 }`) with controlled moving slice-clears at `LIVE_WALK_SPEED` (`'peek'` stance, or fatigue-adjusted crouch speed if crouched) while turning the crosshair toward `p.clearPoint`.
4. **Immediate event wakeups (`perceive`, `stepGrenades`, `updateExecute`, `reassessTacticalOpportunity`)**:
   - Wakes `p.nextThink = this.time` immediately when a target disappears behind cover, when a flash pops nearby, when an execute transitions to `breach` (or is abandoned), and for allies within `18 m` when a teammate enters combat.
5. **Preserved lawful rotation-hesitation contract**:
   - `rotationHesitation` keeps its exact signature and lawful evidence rules (`fpsRotationHesitation20261117.test.mjs`, `fpsRoleInteraction20261117.test.mjs`, `fpsLiveOpportunityDefense.test.mjs` all pass).

---

## 4. Verification & Polish Audit Results

- **Unit tests**:
  - `src/fpsMovementInteractionsAndAntiHesitation20261122.test.mjs`: **8/8 pass**
  - `src/fpsRotationHesitation20261117.test.mjs`, `src/fpsRoleInteraction20261117.test.mjs`, `src/fpsLiveOpportunityDefense.test.mjs`, `src/fpsLiveExecuteOpportunity.test.mjs`, `src/fpsLiveTactics.test.mjs`, `src/fpsGunplayAimGameplayPolish20261120.test.mjs`: **all pass**
- **Build & validation**:
  - `node scripts/validate-design.js`: **pass**
  - `npx tsc -b`: **pass (0 errors)**
  - `npm run build`: **pass**
  - `node scripts/build-worker-engine.mjs && node --check dist-worker/fps-engine.mjs`: **pass**
- **Live Polish Audit (`scripts/audit-live-polish.mjs --seeds=101,202 --rounds=8`)**:

| Metric (`seeds=101,202`, 16 rounds/map) | Fontessa | Spillway |
| --- | --- | --- |
| T win rate | 25.0% | 56.3% |
| Average live round duration | 70.9 s | 78.5 s |
| Plants / Defuses / Detonations | 6 / 2 / 0 | 12 / 3 / 3 |
| Traded deaths (T / CT) | 8.8% / 12.5% | 20.8% / 11.9% |
| Stares per 100 engagements | 2.8 | 4.4 |
| Time to first damage (mean / p50) | 642 ms / 500 ms | 686 ms / 530 ms |
| Rifle hit % / HS % of hits | 41.9% / 14.0% | 41.6% / 18.7% |
| Step CPU p50 / live p50 | 1.20 ms / 1.55 ms | 0.69 ms / 0.88 ms |
