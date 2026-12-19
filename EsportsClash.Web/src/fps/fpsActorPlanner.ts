/**
 * ActorBrain Phase 5 (owner, 2026-12-17): a bounded forward planner over `fpsActorCapabilities`. It searches every
 * chain of at most four capabilities that reaches the goal within the clock, prices each by seconds plus the
 * player's risk weight times risk, and picks among near-equal chains with the player's episode draw, so variety is
 * calibrated by decision-making and holds until the evidence changes. An impossible goal returns no plan.
 * Pure and deterministic for a given seed.
 */
import {
  ACTOR_CAPABILITIES,
  actorGoalMet,
  type ActorCapabilityId,
  type ActorPlanState,
  type ActorPlanWorld,
} from './fpsActorCapabilities.ts';
import { selectFpsEpisodeOption } from './fpsDecisionEpisode.ts';

export const ACTOR_PLAN_MAX_DEPTH = 4;
/** Node expansions allowed per planning call. */
export const ACTOR_PLAN_BUDGET = 400;

export interface ActorPlanStep {
  capability: ActorCapabilityId;
  expect: { seconds: number; risk: number };
  startedAt?: number;
  replanned?: boolean;
}

export interface ActorPlan {
  goalKey: string;
  steps: ActorPlanStep[];
  index: number;
  revision: number;
  seconds: number;
  risk: number;
  value: number;
  createdAt: number;
}

export interface ActorPlanResult {
  plan?: ActorPlan;
  candidates: number;
  expansions: number;
}

interface Candidate { steps: ActorPlanStep[]; seconds: number; risk: number; value: number }

export function planActorGoal(
  start: ActorPlanState,
  world: ActorPlanWorld,
  options: { goalKey: string; revision: number; now: number; seed: number; temperature: number },
): ActorPlanResult {
  const found: Candidate[] = [];
  let expansions = 0;
  const steps: ActorPlanStep[] = [];
  const visit = (state: ActorPlanState, seconds: number, risk: number, spend: number): void => {
    if (actorGoalMet(state, world)) {
      found.push({ steps: steps.map((s) => ({ ...s })), seconds, risk, value: seconds + world.riskWeight * risk + spend });
      return;
    }
    if (steps.length >= ACTOR_PLAN_MAX_DEPTH) return;
    for (const capability of ACTOR_CAPABILITIES) {
      if (expansions >= ACTOR_PLAN_BUDGET) return;
      if (!capability.applicable(state, world)) continue;
      expansions++;
      const cost = capability.cost(state, world);
      if (seconds + cost.seconds > world.clock) continue;
      steps.push({ capability: capability.id, expect: { seconds: cost.seconds, risk: cost.risk } });
      visit(capability.apply(state, world), seconds + cost.seconds, risk + cost.risk, spend + (cost.spend ?? 0));
      steps.pop();
    }
  };
  visit(start, 0, 0, 0);
  if (!found.length) return { candidates: 0, expansions };
  const best = Math.min(...found.map((c) => c.value));
  // Near-equal chains: within a band that widens with the decision temperature (seconds-equivalent).
  const band = 0.5 + 2 * options.temperature;
  const near = found.filter((c) => c.value <= best + band);
  const chosen =
    selectFpsEpisodeOption(
      near,
      (c) => -c.value / band,
      (c) => c.steps.map((s) => s.capability).join('>'),
      options.temperature,
      options.seed,
    ) ?? near[0];
  return {
    plan: {
      goalKey: options.goalKey,
      steps: chosen.steps,
      index: 0,
      revision: options.revision,
      seconds: chosen.seconds,
      risk: chosen.risk,
      value: chosen.value,
      createdAt: options.now,
    },
    candidates: found.length,
    expansions,
  };
}

/** The first step whose effect the observed state does not yet show; `steps.length` when the plan is done. */
export function currentActorPlanStep(plan: ActorPlan, observed: ActorPlanState): number {
  for (let i = 0; i < plan.steps.length; i++) {
    const id = plan.steps[i].capability;
    const done =
      id === 'travel_staging' ? observed.atStaging || observed.atTarget
        : id === 'entry_peek' ? observed.atTarget
          : id === 'defuse' ? observed.defused
          : id === 'hold_watch' ? !!observed.covering
            // Waiting ends when the promised cover has landed. A teammate's call that ended without cover leaves
            // this step current, so plan health sees the lost dependency instead of a dry peek following on.
            : id === 'wait_for_team' ? observed.cover > 0
              : observed.cover > 0 || observed.atTarget;
    if (!done) return i;
  }
  return plan.steps.length;
}
