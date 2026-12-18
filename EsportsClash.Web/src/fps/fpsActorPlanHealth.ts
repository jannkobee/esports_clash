/**
 * ActorBrain Phase 6 (owner, 2026-12-17): plan health. Each think checks a player's plan against what happened:
 * a step overdue against its expected seconds, a lost dependency, a clock that no longer allows the rest of the plan,
 * or new evidence. Each signal triggers at most one replan; a quiet think with no new evidence never replans. The
 * simulation ends any held commitment through `endTacticalChoice()` with the returned reason.
 * Repeated deaths at the same spot this round lower that spot's value for the rest of the team (bounded).
 * Pure; no simulation imports.
 */
import type { ActorPlan } from './fpsActorPlanner.ts';
import type { ActorPlanState } from './fpsActorCapabilities.ts';

export type ActorPlanHealthReason = 'overdue' | 'evidence' | 'stall';

export interface ActorPlanHealthInput {
  plan: ActorPlan;
  stepIndex: number;
  observed: ActorPlanState;
  now: number;
  /** Seconds the objective clock still allows. */
  clock: number;
  evidenceRevision: number;
  planEvidenceRevision: number;
  lastReplanAt: number;
}

export interface ActorPlanHealthVerdict {
  replan: boolean;
  reason?: ActorPlanHealthReason;
  detail?: string;
}

/** Slack on a step's expected seconds before it counts as overdue. */
export const ACTOR_PLAN_OVERDUE_FACTOR = 1.8;
export const ACTOR_PLAN_OVERDUE_GRACE = 2;
/** Minimum seconds between evidence-driven replans. */
export const ACTOR_PLAN_EVIDENCE_INTERVAL = 1;

export function assessActorPlanHealth(input: ActorPlanHealthInput): ActorPlanHealthVerdict {
  const { plan, stepIndex, now } = input;
  const step = plan.steps[stepIndex];
  if (!step) return { replan: false };
  if (
    step.capability === 'wait_for_team' &&
    !input.observed.teammateUtilityPending &&
    input.observed.cover <= 0
  )
    return { replan: true, reason: 'stall', detail: 'dependency lost' };
  const rest = plan.steps.slice(stepIndex).reduce((sum, s) => sum + s.expect.seconds, 0);
  if (rest > input.clock && !step.replanned)
    return { replan: true, reason: 'overdue', detail: 'clock no longer allows the plan' };
  if (
    step.startedAt !== undefined &&
    !step.replanned &&
    now - step.startedAt > step.expect.seconds * ACTOR_PLAN_OVERDUE_FACTOR + ACTOR_PLAN_OVERDUE_GRACE
  )
    return { replan: true, reason: 'overdue', detail: `${step.capability} overdue` };
  if (
    input.evidenceRevision !== input.planEvidenceRevision &&
    now - input.lastReplanAt >= ACTOR_PLAN_EVIDENCE_INTERVAL
  )
    return { replan: true, reason: 'evidence', detail: 'new evidence' };
  return { replan: false };
}

export interface ActorFailureSpot { x: number; z: number; level?: string }

/** Value lost at a point from teammates' deaths near it this round: 0.35 a death within 6 m, at most 0.9. */
export function spotFailurePenalty(
  deaths: readonly ActorFailureSpot[],
  point: { x: number; z: number; level?: string },
): number {
  let penalty = 0;
  for (const d of deaths) {
    if ((d.level ?? 'street') !== (point.level ?? 'street')) continue;
    if (Math.hypot(d.x - point.x, d.z - point.z) <= 6) penalty += 0.35;
  }
  return Math.min(0.9, penalty);
}
