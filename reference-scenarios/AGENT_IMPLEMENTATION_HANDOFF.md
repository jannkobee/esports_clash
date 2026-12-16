# Agent Implementation Handoff

**Baseline Revision:** `HEAD` `563ff463` + staged workspace on `main` | **Active Map Scope:** Fontessa only (`AGENTS.md`, 2026-12-14)  
**Authoritative Contracts (Unchanged):** `AGENTS.md`, `prompts/CHECK.md` (§24 execution order), `docs/fps-simulation-core-contract.md`, `docs/fps-cooperative-planning-contract.md`.

---

## 1. Current Tree Baseline & Open Items

- **Completed prior to this audit:**
  - Stage A core backlog (`P1–P24`, Waves `0A–5`) staged on `main`.
  - Stage B computational architecture review (`fpsNeonArchitectureReview`, `fpsStageBArchitecture20261213`).
  - Cooperative Tactical Intelligence milestone (`fpsLiveCooperativePlan.ts`, `LiveInformationOrder` sole authority, plan-bound `fpsLiveBlackboard.ts` claims).
  - 2026-12-14 updates logged in `docs/prompt-records.md`: crosshair placement & spatial awareness, sluggish mouse sensitivity fix, bot kill recognition & `heldInput` gunplay, retake/execute fixes, early zone-control + weapon buffs, whole-map lane spots, Fontessa Mid-West courtyard closure, Option 3 Garden West access, and **Fontessa-only active scope**.
- **Pre-existing dirty-tree failures (not caused by this audit, do not mask):**
  - `fpsLiveExecuteOpportunity.test.mjs` (3 cases at L111/L149/L179), `fpsAdaptationAndChoice20261203.test.mjs` (4 assertions), `fpsZoneStatusContinuous20261211.test.mjs` (Test 2), `fpsGeneratedSpotRanking20261211.test.mjs` (Test 5), `fpsTeammateIntent20261211.test.mjs` (Tests 1 & 5), `fpsTerritoryTaskValue20261211.test.mjs` (Tests 1–2).
- **Zero production edits in this audit:** Only the 6 Markdown deliverables inside `reference-scenarios/`, `EsportsClash.Web/scripts/validate-reference-scenarios.mjs` (isolated read-only test harness), and the `docs/prompt-records.md` entry were added/updated.

---

## 2. Roadmap-to-Stage Mapping (`prompts/CHECK.md` §24 Order)

This handoff maps the audit's Roadmap (`RM-P0-1` .. `RM-P4-1`) onto the **existing** stage ownership and sequential execution order established in `prompts/CHECK.md` §24 without redefining any agent's scope:

| `CHECK.md` §24 Stage | Owning Role & Prompt | Roadmap Proposals Owned | Key Files & Shared Contracts |
|---|---|---|---|
| **Stage A / B / Coop Consolidation** *(Core & Cooperative Decision Infrastructure)* | Core / Computational (`CLAUDE_PROMPT.md`, `NEON_PROMPT.md`, `docs/fps-cooperative-planning-contract.md`) | `RM-P0-1`, `RM-P0-2`, `RM-P0-3`, `RM-P1-1`, `RM-P1-2`, `RM-P2-1` | `fpsLiveSimulation.ts`, `fpsLiveBrain.ts`, `fpsLiveOpportunities.ts`, `fpsLiveCooperativePlan.ts`, `fpsLiveBlackboard.ts`, `fpsSpatialAwareness.ts`, `fpsLiveTactics.ts`, `fpsOpponentPatterns.ts`, `fpsLiveTiming.ts` |
| **Stage C** *(Movement Intelligence & Affordances, P25–P35)* | Movement (`MOVEMENT_PROMPT.md`) | `RM-P1-5`, `RM-P2-3`, `RM-P3-1` | `fpsLiveMap.ts`, `fpsLiveMovement.ts`, `fpsLivePlanning.ts`, `fpsLiveSimulation.ts`, `fpsFontessaExpansion.ts`, `fpsFontessaAHeaven.ts` (must route shared invariants through `fpsLiveSimulationCore.ts`) |
| **Stage D** *(Behavioral Consistency, Identity & Coordination, P1/P2/P7/P10/P14/P15/P16)* | Behavioral Integration (`SOL_PROMPT.md`) | `RM-P1-3`, `RM-P2-2` (shared with Coop/E) | `fpsSkillProfile.ts`, `fpsPlayerTendencies.ts`, `fpsDetailedExecution.ts`, `fpsIdentity.ts`, `fpsPersonality.ts`, `fpsLiveSimulation.ts` |
| **Stage E** *(Gunplay Uncertainty & Trigger Lifecycle, P36–P45)* | Combat / Gunplay (`GUNPLAY_PROMPT.md`) | `RM-P0-4`, `RM-P1-4`, `RM-P3-2` (combat parts) | `fpsLiveSimulation.ts`, `fpsLiveGunplay.ts`, `fpsLiveBallistics.ts`, `fpsLiveWeapons.ts`, `fpsLiveMovement.ts` (`liveAccurateShotReady`) |
| **Stage F** *(Calibration, Stats, Parity & Full Qualification)* | Calibration & Final Integration (`NEON_PROMPT.md` + `SOL_PROMPT.md`) | `RM-P3-3` *(if owner-approved)*, `RM-P4-1` | `fpsLiveSimulationCore.ts`, `fpsLiveEconomy.ts`, `fpsLiveSidePriorities.ts`, `score-cs2-realism.mjs`, `probe-decision-lifecycle.mjs`, `validate-reference-scenarios.mjs` |

> **Recommended Immediate Start:** Execute **`RM-P0-1` -> `RM-P0-2` -> `RM-P0-3`** first (Stage A/B/Coop consolidation) alongside **`RM-P0-4`** (Stage E isolation fix), because `RM-P0-1`/`RM-P0-2`/`RM-P0-3` eliminate the `344` approach replacements, `75%` retake trickle, and argmax collapse that otherwise mask every downstream movement, psychology, and gunplay improvement.

---

## 3. Mandatory Engineering & Verification Rules (`AGENTS.md` + Contracts)

1. **Sequential Editing of `fpsLiveSimulation.ts`:** Never issue parallel edits against `fpsLiveSimulation.ts` (15,608 lines). Apply multi-region changes sequentially or atomically, verify line endings (preserve CRLF), and run `npx tsc -b` immediately.
2. **Route Shared Invariants Through Contracts:**
   - Actor state (`yaw`, `crouch`, `channel`, `throwLock`, `watchPoint`), destructibles, multi-level points, RNG streams (`SimRngStreams`), and match-target clocks belong in `EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts`.
   - Team plan writes (`commitTeamPlan`, `reviseTeamPlan`, `abandonTeamPlan`), task dependencies, and plan-bound reservations belong in `EsportsClash.Web/src/fps/fpsLiveCooperativePlan.ts` and `fpsLiveBlackboard.ts`.
3. **Fontessa-Only Scope:** Keep all gameplay logic map-agnostic (zero `if (map.id === ...)` branches), and exclude inactive maps from every test run, script, report, and UI edit.
4. **Required Post-Edit Checks (from `EsportsClash.Web/` and repo root):**
   - `node scripts/sync-fps-player-architecture.mjs --check`
   - `node scripts/validate-design.js` and `npm run lint` (`.oxlintrc.json`)
   - `npx tsc -b`
   - `node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`
   - `npm run build`
   - Focused regression suites + **in-place SHA-256-verified deliberate break-tests** for every new/modified guard
   - `node scripts/probe-decision-lifecycle.mjs --map=fontessa --seeds=101,202 --rounds=4 --coop-plan --check-determinism`
   - Update `docs/prompt-records.md` before and after every code increment.
5. **No Frozen-Artifact or Schema Drift:** Preserve `FPS_OFFICIAL_SIMULATION_VERSION = 5`, `fps-utility-brain.json`, frozen official learners, 6-attribute schema, 4D personality schema, and TS/PHP parity unless explicitly authorized by the owner.

---

## 4. Owner-Decision Escalation Checklist (Do NOT Change Without Explicit Owner OK)

| Proposal | Policy / Contract Touched | Why Owner Approval Is Required |
|---|---|---|
| **`RM-P3-3` (MR12 vs MR15 & Economy Constants)** | `resolveMatchWinTarget` (`16` vs `13`), R16 vs R13 halftime, `$10k` vs `$16k` cap, `$1,900` vs `$1,400` loss 1, helmet slot | Changes core competitive match format & official league scoring (`FPS_OFFICIAL_SIMULATION_VERSION = 5`) and backend/PHP parity |
| **`RM-P1-5` / `RM-P3-1` (Fontessa Crate Climbability & 2-Player Boosts)** | `actorSolids` / `supportHeight` elevation rules, `climbable` patch tagging on Fontessa props, actor-on-actor vertical support | `MOVEMENT_PROMPT.md` & `AGENTS.md` require explicit owner review before material map geometry/affordance or player-collision changes |
| **`RM-P2-3` (Real Counter-Strafing & Gun Run Speeds)** | `advanceLiveVelocity` braking, `LIVE_RUN_SPEED` weapon scaling | Alters foundational movement timings and `earliestEnemyArrivalSeconds` map rollout balance |
| **`RM-P1-4` (`> 8 m` Settled Trigger Gate Relaxation)** | `liveAccurateShotReady` (`fpsLiveMovement.ts:743–750`) | Modifies combat eligibility policy governing rifle/AWP first-shot reliability |
| **`RM-P1-3` (Mental Channel Derivation in `fpsSkillProfile.ts`)** | `fpsAbilityUnit` mapping for `composure`, `resilience`, `concentration`, `stamina`, `adaptability` | Ensure derivation from existing 4D personality/DNA/6 attributes respects TS/PHP parity without introducing a 7th attribute |
