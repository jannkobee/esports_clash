import type { LiveGrenadeKind } from './fpsLiveGrenades.ts';
import { resolveRetakeClockSlack } from './fpsLiveSimulationCore.ts';
import { liveDrawTime } from './fpsLiveWeapons.ts';
import { ACTOR_THROW } from './fpsActorCapabilities.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';

export type LiveCoopSide = 'T' | 'CT';

export type LiveCoopTaskKind =
  | 'smoke_lineup'
  | 'burn_clear'
  | 'entry_flash'
  | 'he_break'
  | 'stage_corridor'
  | 'entry_breach'
  | 'trade_support'
  | 'smoke_flood'
  | 'flank_pinch'
  | 'lurk_hold'
  | 'retake_smoke'
  | 'retake_burn'
  | 'retake_flash'
  | 'retake_corridor'
  | 'defuse_stick'
  | 'defuse_cover'
  | 'save_retreat';

export type LiveCoopTaskStatus =
  | 'pending'
  | 'communicated'
  | 'accepted'
  | 'in_progress'
  | 'completed'
  | 'failed'
  | 'canceled'
  | 'rejected'
  | 'interrupted';

export type LiveCoopResourceKind = 'smoke' | 'flash' | 'incendiary' | 'he' | 'corridor' | 'defuse' | 'entry';

export interface LiveCoopDependency {
  taskId: string;
  mode: 'required' | 'optional';
  waitCapSec: number;
}

export interface LiveCoopReservation {
  key: string;
  resourceKind: LiveCoopResourceKind;
  actorId: string;
  planId: string;
  revision: number;
  taskId: string;
  until: number;
  heardAt?: number;
}

export interface LiveCoopTask {
  id: string;
  kind: LiveCoopTaskKind;
  ownerId: string;
  target?: FpsPoint;
  watch?: FpsPoint;
  label: string;
  lineupId?: string;
  utilityKind?: LiveGrenadeKind;
  resourceKind?: LiveCoopResourceKind;
  resourceKey?: string;
  status: LiveCoopTaskStatus;
  revision: number;
  createdAt: number;
  updatedAt: number;
  eta?: number;
  earliestStartAt?: number;
  latestStartAt?: number;
  dependencies: LiveCoopDependency[];
  optional?: boolean;
  purpose?: string;
  reason?: string;
  physicalVerified?: boolean;
  /** Players who declined this task; repair never offers it to them again. */
  declinedBy?: string[];
  /** When a reassigned owner hears the task; the owner cannot see or answer it before. */
  offeredAt?: number;
}

export type LiveCoopParticipantStatus = 'pending' | 'accepted' | 'rejected' | 'executing' | 'interrupted' | 'completed';

export interface LiveCoopParticipantState {
  actorId: string;
  acknowledgedRevision: number;
  heardAt?: number;
  state: LiveCoopParticipantStatus;
  reason?: string;
}

export interface LiveCoopCandidateForecast {
  expectedValue: number;
  utilitySyncScore: number;
  travelSeconds: number;
  slackSeconds: number;
  confidence: number;
  coordinationCost: number;
}

export interface LiveCoopPlanState {
  planId: string;
  revision: number;
  side: LiveCoopSide;
  site?: 'A' | 'B';
  kind: string;
  generatedAt: number;
  tasks: LiveCoopTask[];
  participants: Record<string, LiveCoopParticipantState>;
  reservations: LiveCoopReservation[];
  forecast?: LiveCoopCandidateForecast;
  repairCount: number;
  lastRepairReason?: string;
}

export interface LiveCoopTaskDraft {
  id: string;
  kind: LiveCoopTaskKind;
  ownerId: string;
  target?: FpsPoint;
  watch?: FpsPoint;
  label: string;
  lineupId?: string;
  utilityKind?: LiveGrenadeKind;
  resourceKind?: LiveCoopResourceKind;
  resourceKey?: string;
  dependencies?: LiveCoopDependency[];
  eta?: number;
  earliestStartAt?: number;
  latestStartAt?: number;
  optional?: boolean;
  purpose?: string;
}

export interface CreateCoopPlanParams {
  planId: string;
  revision?: number;
  side: LiveCoopSide;
  site?: 'A' | 'B';
  kind: string;
  now: number;
  until: number;
  participantHeardAt: Record<string, number>;
  tasks: LiveCoopTaskDraft[];
  forecast?: LiveCoopCandidateForecast;
}

const TERMINAL_STATUSES: ReadonlySet<LiveCoopTaskStatus> = new Set([
  'completed',
  'failed',
  'canceled',
  'rejected',
]);

const ALLOWED_TRANSITIONS: Readonly<Record<LiveCoopTaskStatus, ReadonlySet<LiveCoopTaskStatus>>> = {
  pending: new Set(['communicated', 'accepted', 'in_progress', 'canceled', 'rejected', 'failed']),
  communicated: new Set(['accepted', 'in_progress', 'rejected', 'canceled', 'failed', 'interrupted']),
  accepted: new Set(['in_progress', 'completed', 'failed', 'canceled', 'interrupted']),
  in_progress: new Set(['completed', 'failed', 'canceled', 'interrupted']),
  interrupted: new Set(['accepted', 'in_progress', 'canceled', 'failed', 'rejected']),
  completed: new Set(),
  failed: new Set(),
  canceled: new Set(),
  rejected: new Set(),
};

export function isTerminalCoopTaskStatus(status: LiveCoopTaskStatus): boolean {
  return TERMINAL_STATUSES.has(status);
}

export function canTransitionCoopTask(from: LiveCoopTaskStatus, to: LiveCoopTaskStatus): boolean {
  if (from === to) return true;
  return ALLOWED_TRANSITIONS[from].has(to);
}

export function createCoopPlanState(params: CreateCoopPlanParams): LiveCoopPlanState {
  const revision = params.revision ?? 1;
  const participants: Record<string, LiveCoopParticipantState> = {};
  for (const [actorId, heardAt] of Object.entries(params.participantHeardAt)) {
    const heardNow = heardAt <= params.now + 1e-6;
    participants[actorId] = {
      actorId,
      acknowledgedRevision: heardNow ? revision : 0,
      heardAt,
      state: heardNow ? 'accepted' : 'pending',
    };
  }
  const tasks: LiveCoopTask[] = [];
  const reservations: LiveCoopReservation[] = [];
  const claimedKeys = new Set<string>();

  for (const draft of params.tasks) {
    const heardAt = params.participantHeardAt[draft.ownerId] ?? params.now;
    const status: LiveCoopTaskStatus = heardAt <= params.now + 1e-6 ? 'communicated' : 'pending';
    const task: LiveCoopTask = {
      id: draft.id,
      kind: draft.kind,
      ownerId: draft.ownerId,
      ...(draft.target ? { target: { ...draft.target } } : {}),
      ...(draft.watch ? { watch: { ...draft.watch } } : {}),
      label: draft.label,
      ...(draft.lineupId ? { lineupId: draft.lineupId } : {}),
      ...(draft.utilityKind ? { utilityKind: draft.utilityKind } : {}),
      ...(draft.resourceKind ? { resourceKind: draft.resourceKind } : {}),
      ...(draft.resourceKey ? { resourceKey: draft.resourceKey } : {}),
      status,
      revision,
      createdAt: params.now,
      updatedAt: params.now,
      ...(draft.eta !== undefined ? { eta: draft.eta } : {}),
      ...(draft.earliestStartAt !== undefined ? { earliestStartAt: draft.earliestStartAt } : {}),
      ...(draft.latestStartAt !== undefined ? { latestStartAt: draft.latestStartAt } : {}),
      dependencies: (draft.dependencies ?? []).map(dep => ({ ...dep })),
      ...(draft.optional ? { optional: true } : {}),
      ...(draft.purpose ? { purpose: draft.purpose } : {}),
    };
    tasks.push(task);

    if (task.resourceKind && task.resourceKey) {
      const claimSignature = `${task.resourceKind}:${task.resourceKey}`;
      if (!claimedKeys.has(claimSignature)) {
        claimedKeys.add(claimSignature);
        reservations.push({
          key: task.resourceKey,
          resourceKind: task.resourceKind,
          actorId: task.ownerId,
          planId: params.planId,
          revision,
          taskId: task.id,
          until: params.until,
          heardAt,
        });
      }
    }
  }

  return {
    planId: params.planId,
    revision,
    side: params.side,
    site: params.site,
    kind: params.kind,
    generatedAt: params.now,
    tasks,
    participants,
    reservations,
    ...(params.forecast ? { forecast: { ...params.forecast } } : {}),
    repairCount: 0,
  };
}

export function canActorSeePlanTask(plan: LiveCoopPlanState, actorId: string, taskId: string, now: number): boolean {
  const task = plan.tasks.find(t => t.id === taskId);
  if (!task || task.ownerId !== actorId) return false;
  const participant = plan.participants[actorId];
  if (!participant) return false;
  if (task.offeredAt !== undefined && now < task.offeredAt - 1e-6) return false;
  return participant.heardAt === undefined || now >= participant.heardAt - 1e-6;
}

export function transitionCoopTask(
  plan: LiveCoopPlanState,
  taskId: string,
  to: LiveCoopTaskStatus,
  now: number,
  reason?: string,
  expectedRevision?: number,
): { ok: boolean; reason?: string } {
  const task = plan.tasks.find(t => t.id === taskId);
  if (!task) return { ok: false, reason: 'missing_task' };
  if (expectedRevision !== undefined && expectedRevision !== plan.revision) {
    return { ok: false, reason: 'stale_revision' };
  }
  if (!canTransitionCoopTask(task.status, to)) {
    return { ok: false, reason: 'invalid_transition' };
  }
  task.status = to;
  task.updatedAt = now;
  if (reason) task.reason = reason;
  if (to === 'completed') task.physicalVerified = true;
  if (isTerminalCoopTaskStatus(to)) {
    plan.reservations = plan.reservations.filter(r => r.taskId !== taskId);
  }
  return { ok: true };
}

export function acceptOrRejectCoopTask(
  plan: LiveCoopPlanState,
  actorId: string,
  taskId: string,
  accept: boolean,
  now: number,
  actorHeardRevision: number,
  reason?: string,
): { ok: boolean; reason?: string } {
  if (actorHeardRevision !== plan.revision) {
    return { ok: false, reason: 'stale_revision' };
  }
  const task = plan.tasks.find(t => t.id === taskId);
  if (!task || task.ownerId !== actorId) {
    return { ok: false, reason: 'wrong_owner' };
  }
  const participant = plan.participants[actorId];
  if (!participant) return { ok: false, reason: 'unknown_participant' };
  if (participant.heardAt !== undefined && now < participant.heardAt - 1e-6) {
    return { ok: false, reason: 'unheard_comms' };
  }
  if (task.offeredAt !== undefined && now < task.offeredAt - 1e-6) {
    return { ok: false, reason: 'unheard_comms' };
  }
  if (isTerminalCoopTaskStatus(task.status)) {
    return { ok: false, reason: 'already_terminal' };
  }
  const nextStatus: LiveCoopTaskStatus = accept ? 'accepted' : 'rejected';
  if (!canTransitionCoopTask(task.status, nextStatus)) {
    return { ok: false, reason: 'invalid_transition' };
  }
  task.status = nextStatus;
  task.updatedAt = now;
  if (reason) task.reason = reason;
  participant.acknowledgedRevision = actorHeardRevision;
  participant.state = accept ? 'accepted' : 'rejected';
  if (reason) participant.reason = reason;
  if (!accept) {
    plan.reservations = plan.reservations.filter(r => r.taskId !== taskId);
  }
  return { ok: true };
}

export function areTaskDependenciesSatisfied(
  plan: LiveCoopPlanState,
  task: LiveCoopTask,
  now: number,
): { ready: boolean; waitingOn: string[]; blockedByFailure: string[] } {
  const waitingOn: string[] = [];
  const blockedByFailure: string[] = [];
  const taskById = new Map(plan.tasks.map(t => [t.id, t]));

  for (const dep of task.dependencies) {
    const target = taskById.get(dep.taskId);
    if (!target) continue;
    if (target.status === 'completed') continue;
    if (target.status === 'failed' || target.status === 'canceled' || target.status === 'rejected') {
      if (dep.mode === 'required') blockedByFailure.push(dep.taskId);
      continue;
    }
    const waitStart = task.earliestStartAt ?? task.createdAt;
    if (dep.waitCapSec > 0 && now - waitStart >= dep.waitCapSec) {
      if (dep.mode === 'optional') continue;
    }
    waitingOn.push(dep.taskId);
  }
  return {
    ready: waitingOn.length === 0 && blockedByFailure.length === 0,
    waitingOn,
    blockedByFailure,
  };
}

export function hasCyclicCoopDependencies(tasks: readonly LiveCoopTask[]): boolean {
  const byId = new Map(tasks.map(t => [t.id, t]));
  const mark = new Map<string, 1 | 2>();

  const visit = (id: string): boolean => {
    const state = mark.get(id);
    if (state === 1) return true;
    if (state === 2) return false;
    mark.set(id, 1);
    const task = byId.get(id);
    if (task) {
      for (const dep of task.dependencies) {
        if (visit(dep.taskId)) return true;
      }
    }
    mark.set(id, 2);
    return false;
  };

  for (const task of tasks) {
    if (visit(task.id)) return true;
  }
  return false;
}

export function validateCoopPlanInvariants(plan: LiveCoopPlanState): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const taskById = new Map<string, LiveCoopTask>();

  for (const task of plan.tasks) {
    if (!task.id) errors.push('Task missing id');
    if (seenIds.has(task.id)) errors.push(`Duplicate task id: ${task.id}`);
    seenIds.add(task.id);
    taskById.set(task.id, task);
    if (!task.ownerId) errors.push(`Task ${task.id} missing single ownerId`);
  }

  for (const task of plan.tasks) {
    for (const dep of task.dependencies) {
      if (dep.taskId === task.id) errors.push(`Self-dependency on task ${task.id}`);
      if (!taskById.has(dep.taskId)) errors.push(`Task ${task.id} depends on missing task ${dep.taskId}`);
    }
  }

  if (hasCyclicCoopDependencies(plan.tasks)) {
    errors.push('Task dependency graph contains a cycle');
  }

  const activeClaims = new Map<string, LiveCoopReservation>();
  for (const res of plan.reservations) {
    if (res.planId !== plan.planId) {
      errors.push(`Reservation ${res.taskId} belongs to stale planId ${res.planId} != ${plan.planId}`);
    }
    const ownerTask = taskById.get(res.taskId);
    if (!ownerTask || isTerminalCoopTaskStatus(ownerTask.status)) {
      errors.push(`Terminal or missing task ${res.taskId} still holds reservation ${res.resourceKind}:${res.key}`);
    }
    const resSig = `${res.resourceKind}:${res.key}`;
    const existing = activeClaims.get(resSig);
    if (existing && existing.actorId !== res.actorId) {
      errors.push(`Duplicate active resource claim ${resSig} across ${existing.actorId} and ${res.actorId}`);
    }
    activeClaims.set(resSig, res);
  }

  const actorUtilityClaims = new Map<string, string>();
  for (const task of plan.tasks) {
    if (isTerminalCoopTaskStatus(task.status) || !task.resourceKind || !task.resourceKey) continue;
    const key = `${task.ownerId}:${task.resourceKind}:${task.resourceKey}`;
    if (actorUtilityClaims.has(key)) {
      errors.push(`Duplicate active task resource assignment ${key}`);
    }
    actorUtilityClaims.set(key, task.id);
  }

  return { ok: errors.length === 0, errors };
}

export interface CoopPlanFailureTrigger {
  kind: 'task_failed' | 'task_rejected' | 'task_interrupted' | 'actor_dead' | 'resource_unavailable';
  taskId?: string;
  actorId?: string;
  reason: string;
}

export interface CoopPlanRepairResult {
  repaired: boolean;
  reassignedTaskIds: string[];
  preservedTaskIds: string[];
  canceledTaskIds: string[];
}

export function repairPlanTasksOnFailure(
  plan: LiveCoopPlanState,
  trigger: CoopPlanFailureTrigger,
  now: number,
  eligibleFallbackOwners: readonly {
    actorId: string;
    spareUtility?: Readonly<Partial<Record<LiveGrenadeKind, number>>>;
    /** When this player would hear a reassignment; defaults to `now`. */
    heardAt?: number;
  }[] = [],
): CoopPlanRepairResult {
  const affectedIds = new Set<string>();
  const reassignedTaskIds: string[] = [];
  const canceledTaskIds: string[] = [];
  // A trigger that names a task repairs that task only; the owner's other commitments stand. Only a trigger without
  // a task (an eliminated player) repairs everything the player owned.
  const actorWide = !trigger.taskId;

  for (const task of plan.tasks) {
    if (actorWide) {
      if (isTerminalCoopTaskStatus(task.status)) continue;
      if (!trigger.actorId || task.ownerId !== trigger.actorId) continue;
    } else {
      if (task.id !== trigger.taskId) continue;
      // The decline itself has already made the offer terminal; that offer is exactly what needs a new owner.
      const justDeclined = trigger.kind === 'task_rejected' && task.status === 'rejected';
      if (isTerminalCoopTaskStatus(task.status) && !justDeclined) continue;
    }
    affectedIds.add(task.id);
  }

  if (affectedIds.size === 0) {
    return {
      repaired: false,
      reassignedTaskIds: [],
      preservedTaskIds: plan.tasks.filter(t => !isTerminalCoopTaskStatus(t.status)).map(t => t.id),
      canceledTaskIds: [],
    };
  }

  for (const taskId of affectedIds) {
    const task = plan.tasks.find(t => t.id === taskId);
    if (!task) continue;
    const utilKind = task.utilityKind;
    if (trigger.kind === 'task_rejected' && trigger.actorId) {
      task.declinedBy = [...new Set([...(task.declinedBy ?? []), trigger.actorId])];
    }
    const declined = new Set(task.declinedBy ?? []);
    const open = (c: { actorId: string }) => c.actorId !== task.ownerId && !declined.has(c.actorId);
    const replacement = utilKind
      ? eligibleFallbackOwners.find(c => open(c) && (c.spareUtility?.[utilKind] ?? 0) > 0)
      : trigger.kind !== 'task_rejected'
        ? undefined
        : eligibleFallbackOwners.find(open);

    if (replacement && task.status !== 'in_progress') {
      // A reassignment is a new call: the new owner hears it after their own delay, not when they heard the plan.
      const participant = plan.participants[replacement.actorId];
      const heardAt = Math.max(now, replacement.heardAt ?? now, participant?.heardAt ?? now);
      if (!participant) {
        plan.participants[replacement.actorId] = {
          actorId: replacement.actorId,
          acknowledgedRevision: 0,
          heardAt,
          state: 'pending',
        };
      }
      task.ownerId = replacement.actorId;
      task.offeredAt = heardAt;
      task.status = heardAt <= now + 1e-6 ? 'communicated' : 'pending';
      task.updatedAt = now;
      task.reason = `Reassigned after ${trigger.reason}`;
      plan.reservations = plan.reservations.filter(r => r.taskId !== task.id);
      if (task.resourceKind && task.resourceKey) {
        plan.reservations.push({
          key: task.resourceKey,
          resourceKind: task.resourceKind,
          actorId: replacement.actorId,
          planId: plan.planId,
          revision: plan.revision,
          taskId: task.id,
          until: now + 15,
          heardAt,
        });
      }
      reassignedTaskIds.push(task.id);
      continue;
    }

    const nextStatus: LiveCoopTaskStatus =
      trigger.kind === 'task_rejected'
        ? 'rejected'
        : trigger.kind === 'task_failed' || trigger.kind === 'actor_dead' || trigger.kind === 'resource_unavailable'
          ? 'failed'
          : 'canceled';
    // A decline with nobody to take it stays rejected, with its own reason, for the plan's history.
    if (!isTerminalCoopTaskStatus(task.status)) transitionCoopTask(plan, task.id, nextStatus, now, trigger.reason);
    canceledTaskIds.push(task.id);
  }

  if (actorWide && trigger.actorId && plan.participants[trigger.actorId]) {
    plan.participants[trigger.actorId].state = trigger.kind === 'task_rejected' ? 'rejected' : 'interrupted';
    plan.participants[trigger.actorId].reason = trigger.reason;
  }

  for (const task of plan.tasks) {
    if (isTerminalCoopTaskStatus(task.status)) continue;
    for (const dep of task.dependencies) {
      if (!canceledTaskIds.includes(dep.taskId)) continue;
      if (dep.mode === 'required') {
        if (task.kind === 'entry_breach' || task.kind === 'defuse_stick' || task.kind === 'retake_corridor') {
          // Relax blocked utility prerequisite so execution can adapt cleanly instead of soft-locking.
          dep.mode = 'optional';
          dep.waitCapSec = 0;
        } else {
          transitionCoopTask(plan, task.id, 'canceled', now, `Prerequisite ${dep.taskId} failed`);
          canceledTaskIds.push(task.id);
        }
      }
    }
  }

  const preservedTaskIds = plan.tasks
    .filter(t => !isTerminalCoopTaskStatus(t.status) && !reassignedTaskIds.includes(t.id))
    .map(t => t.id);

  plan.repairCount++;
  plan.lastRepairReason = trigger.reason;
  plan.revision++;
  for (const res of plan.reservations) {
    res.revision = plan.revision;
  }

  return {
    repaired: true,
    reassignedTaskIds,
    preservedTaskIds,
    canceledTaskIds,
  };
}

// ============================================================================
// Step 3 — Prospective Joint Plan Composition & Collective Scoring (T & CT)
// ============================================================================

export interface LiveCoopActorSnapshot {
  actorId: string;
  position: FpsPoint;
  hp: number;
  duty: string;
  role: string;
  weaponCost: number;
  hasKit: boolean;
  ammo: number;
  smoke: number;
  flash: number;
  incendiary: number;
  he: number;
  hearingDelaySec: number;
  travelBySite: Record<'A' | 'B', number>;
  coordinationSkill: number;
  utilitySkill: number;
}

export interface LiveCoopSmokeOption {
  lineupId: string;
  target: FpsPoint;
  position: FpsPoint;
  label: string;
  score: number;
}

export interface LiveCoopUtilityOption {
  kind: LiveGrenadeKind;
  target: FpsPoint;
  label: string;
  purpose: string;
  score: number;
  watch?: FpsPoint;
}

export interface LiveCoopCorridorOption {
  key: string;
  point: FpsPoint;
  sector: number;
  purpose: 'entry' | 'flank' | 'control';
  danger: number;
  siteDistance: number;
}

export type LiveCoopCandidateOpportunity = 'execute' | 'contact' | 'split' | 'retake' | 'save';

export interface LiveCoopCandidatePlan {
  id: string;
  side: LiveCoopSide;
  opportunityKind: LiveCoopCandidateOpportunity;
  site: 'A' | 'B';
  label: string;
  tasks: LiveCoopTaskDraft[];
  forecast: LiveCoopCandidateForecast;
  score: number;
  commsDelaySec: number;
  utilityPlanSummary: { smokes: number; burns: number; flashes: number; hes: number };
  retakePlanKind?: 'concentrated' | 'two-way';
  retakeSavingIds?: string[];
}

export interface LiveCoopAttackComposeInput {
  site: 'A' | 'B';
  now: number;
  remainingSeconds: number;
  actors: readonly LiveCoopActorSnapshot[];
  smokes: readonly LiveCoopSmokeOption[];
  burnsAndHes: readonly LiveCoopUtilityOption[];
  flashTargets: readonly LiveCoopUtilityOption[];
  corridors: readonly LiveCoopCorridorOption[];
  commsDelaySec: number;
  enemyCount: number;
  threatStrength: number;
  uncertainty: number;
  regroupPreference: number;
  utilityPreference: number;
  tempoPreference: number;
  /** Per player: the site entry they can reach on the walkable path, so an accepted entry has a usable objective. */
  entryTargets?: Readonly<Record<string, FpsPoint>>;
}

export interface LiveCoopRetakeComposeInput {
  site: 'A' | 'B';
  now: number;
  perceivedBombRemaining: number;
  stickSeconds: number;
  directWalkSeconds?: number;
  defuserId?: string;
  /** The planted device as the defenders know it; the defuse task's objective. */
  devicePoint?: FpsPoint;
  enemyCount: number;
  actors: readonly LiveCoopActorSnapshot[];
  corridors: readonly LiveCoopCorridorOption[];
  smokes: readonly LiveCoopUtilityOption[];
  burnsAndHes: readonly LiveCoopUtilityOption[];
  flashTargets: readonly LiveCoopUtilityOption[];
  existingRetakePlan?: {
    kind: 'concentrated' | 'two-way';
    points: FpsPoint[];
    assign: Record<string, number>;
    saving?: string[];
  };
  commsDelaySec: number;
  retakeScoreEV: number;
  saveScoreEV: number;
  uncertainty: number;
  utilityPreference: number;
}

function pointDistance2D(a: FpsPoint, b: FpsPoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

type InventoryPool = Map<string, { smoke: number; flash: number; incendiary: number; he: number; assigned: number }>;

/** The listed player with this grenade and the fewest throws already given, so independent throws run in parallel;
 *  the list order breaks ties. */
function allocateInventorySlot(
  pool: InventoryPool,
  actorIds: readonly string[],
  kind: LiveGrenadeKind,
): string | undefined {
  let chosen: string | undefined;
  for (const id of actorIds) {
    const inv = pool.get(id);
    if (!inv || inv[kind] <= 0) continue;
    if (chosen === undefined || inv.assigned < pool.get(chosen)!.assigned) chosen = id;
  }
  if (chosen === undefined) return undefined;
  const inv = pool.get(chosen)!;
  inv[kind]--;
  inv.assigned++;
  return chosen;
}

function makeInventoryPool(actors: readonly LiveCoopActorSnapshot[]): InventoryPool {
  return new Map(actors.map(a => [a.actorId, { smoke: a.smoke, flash: a.flash, incendiary: a.incendiary, he: a.he, assigned: 0 }]));
}

/** Seconds one player spends drawing and releasing one more grenade after their first. */
export function serialThrowSeconds(kind: LiveGrenadeKind): number {
  const release = kind === 'he' ? ACTOR_THROW.flash.seconds : ACTOR_THROW[kind].seconds;
  return liveDrawTime(kind) + release;
}

/**
 * When the plan can start: each owner reaches their farthest task, then throws their grenades one after another;
 * different owners work at the same time. `serialSeconds` is the largest serial-throw time any one owner adds.
 */
export function cooperativeScheduleSeconds(tasks: readonly LiveCoopTaskDraft[]): { travelSeconds: number; serialSeconds: number } {
  const owners = new Map<string, { eta: number; throws: LiveGrenadeKind[] }>();
  for (const t of tasks) {
    const o = owners.get(t.ownerId) ?? { eta: 0, throws: [] };
    const eta = t.eta ?? 0;
    if (Number.isFinite(eta) && eta >= 0) o.eta = Math.max(o.eta, eta);
    if (t.utilityKind) o.throws.push(t.utilityKind);
    owners.set(t.ownerId, o);
  }
  let travelSeconds = 0, serialSeconds = 0;
  for (const o of owners.values()) {
    const serial = o.throws.slice(1).reduce((sum, k) => sum + serialThrowSeconds(k), 0);
    travelSeconds = Math.max(travelSeconds, o.eta + serial);
    serialSeconds = Math.max(serialSeconds, serial);
  }
  return { travelSeconds, serialSeconds };
}

export function scoreCooperativePlanCandidate(params: {
  side: LiveCoopSide;
  opportunityKind: LiveCoopCandidateOpportunity;
  tasks: readonly LiveCoopTaskDraft[];
  actors: readonly LiveCoopActorSnapshot[];
  commsDelaySec: number;
  remainingSeconds: number;
  perceivedBombRemaining?: number;
  stickSeconds?: number;
  directWalkSeconds?: number;
  utilityPreference: number;
  uncertainty: number;
  threatStrength?: number;
  enemyCount: number;
  hasFlankSplit?: boolean;
  hasSmokeFlood?: boolean;
  extraPrepSeconds?: number;
  baseEvBias?: number;
}): { score: number; forecast: LiveCoopCandidateForecast } {
  const actorById = new Map(params.actors.map(a => [a.actorId, a]));
  const participatingIds = [...new Set(params.tasks.map(t => t.ownerId))];
  const participatingActors = participatingIds.map(id => actorById.get(id)).filter((a): a is LiveCoopActorSnapshot => !!a);

  const { travelSeconds, serialSeconds } = cooperativeScheduleSeconds(params.tasks);

  let hasSmoke = false;
  let hasBurnOrHe = false;
  let hasFlash = false;
  let utilityTaskCount = 0;
  let depCount = 0;
  for (const task of params.tasks) {
    depCount += task.dependencies?.length ?? 0;
    if (task.utilityKind === 'smoke') {
      hasSmoke = true;
      utilityTaskCount++;
    } else if (task.utilityKind === 'incendiary' || task.utilityKind === 'he') {
      hasBurnOrHe = true;
      utilityTaskCount++;
    } else if (task.utilityKind === 'flash') {
      hasFlash = true;
      utilityTaskCount++;
    }
  }

  const prepSeconds = params.extraPrepSeconds ?? (hasSmoke ? 2.1 : hasBurnOrHe ? 1.4 : hasFlash ? 0.9 : 0);
  const diversity = Number(hasSmoke) + Number(hasBurnOrHe) + Number(hasFlash) + Number(!!params.hasFlankSplit) + Number(!!params.hasSmokeFlood);
  const synergyTable = [0, 0.34, 0.62, 0.84, 0.98, 1.08];
  const rawSync = synergyTable[Math.min(synergyTable.length - 1, diversity)] ?? 0;
  const threatFactor = (params.threatStrength ?? 0.5) > 0.2 || params.enemyCount > 1 ? 1.0 : 0.72;
  const utilitySyncScore = Math.min(1, Math.max(0, rawSync * (0.65 + 0.55 * params.utilityPreference) * threatFactor));

  const meanCoord = participatingActors.length
    ? participatingActors.reduce((s, a) => s + a.coordinationSkill, 0) / participatingActors.length
    : 0.5;
  const coordinationCost = Math.max(
    0,
    params.commsDelaySec * 0.42 + Math.max(0, params.tasks.length - 2) * 0.055 + depCount * 0.045 - meanCoord * 0.08,
  );

  const slackSeconds = params.side === 'CT' && params.perceivedBombRemaining !== undefined
    ? resolveRetakeClockSlack(params.perceivedBombRemaining, params.stickSeconds ?? 10, params.directWalkSeconds) - prepSeconds - serialSeconds
    : params.remainingSeconds - (travelSeconds + prepSeconds * 0.45 + 3.2);

  const deadlinePenalty = params.opportunityKind === 'save'
    ? 0
    : slackSeconds < 1.5
      ? Math.min(4.0, (1.5 - slackSeconds) * 0.6)
      : 0;

  const resourceCost = utilityTaskCount * 0.055 * (1 - params.utilityPreference * 0.4);
  const confidence = Math.max(
    0.15,
    Math.min(0.98, 0.9 - params.commsDelaySec * 0.12 - params.uncertainty * 0.18 + meanCoord * 0.14 - Math.max(0, params.tasks.length - 3) * 0.04),
  );
  const expectedValue = (params.baseEvBias ?? 1.8) + utilitySyncScore * 0.85 + (params.hasFlankSplit ? 0.28 : 0) + (params.hasSmokeFlood ? 0.24 : 0);
  const score = expectedValue * confidence - coordinationCost - deadlinePenalty - resourceCost;

  return {
    score,
    forecast: {
      expectedValue,
      utilitySyncScore,
      travelSeconds,
      slackSeconds,
      confidence,
      coordinationCost,
    },
  };
}

export function composeAttackCooperativePlans(
  input: LiveCoopAttackComposeInput,
  maxCandidates = 6,
): LiveCoopCandidatePlan[] {
  const cap = Math.max(1, Math.min(8, Math.floor(maxCandidates)));
  const alive = input.actors.filter(a => a.hp > 0);
  if (!alive.length) return [];

  // Any player can take any task; the carrier hands the device on or parks it (live sim).
  const entry = [...alive].sort(
    (a, b) => Number(b.duty === 'entry') - Number(a.duty === 'entry') || a.travelBySite[input.site] - b.travelBySite[input.site] || a.actorId.localeCompare(b.actorId),
  )[0];
  const trader = [...alive].filter(a => a.actorId !== entry?.actorId).sort(
    (a, b) => Number(b.duty === 'trade') - Number(a.duty === 'trade') || pointDistance2D(a.position, entry.position) - pointDistance2D(b.position, entry.position) || a.actorId.localeCompare(b.actorId),
  )[0];
  const utilityOrder = [...alive]
    .sort((a, b) =>
      Number(b.duty === 'support') - Number(a.duty === 'support')
      || Number(b.role === 'caller') - Number(a.role === 'caller')
      || Number(b.actorId !== entry?.actorId) - Number(a.actorId !== entry?.actorId)
      || b.utilitySkill - a.utilitySkill
      || a.travelBySite[input.site] - b.travelBySite[input.site],
    )
    .map(a => a.actorId);

  const candidates: LiveCoopCandidatePlan[] = [];

  const pushCandidate = (
    kind: string,
    opportunityKind: LiveCoopCandidateOpportunity,
    label: string,
    tasks: LiveCoopTaskDraft[],
    flags: { hasFlankSplit?: boolean; hasSmokeFlood?: boolean; extraPrepSeconds?: number; baseEvBias: number },
  ): void => {
    if (!tasks.length) return;
    const { score, forecast } = scoreCooperativePlanCandidate({
      side: 'T',
      opportunityKind,
      tasks,
      actors: alive,
      commsDelaySec: input.commsDelaySec,
      remainingSeconds: input.remainingSeconds,
      utilityPreference: input.utilityPreference,
      uncertainty: input.uncertainty,
      threatStrength: input.threatStrength,
      enemyCount: input.enemyCount,
      ...flags,
    });
    const utilityPlanSummary = {
      smokes: tasks.filter(t => t.utilityKind === 'smoke').length,
      burns: tasks.filter(t => t.utilityKind === 'incendiary').length,
      flashes: tasks.filter(t => t.utilityKind === 'flash').length,
      hes: tasks.filter(t => t.utilityKind === 'he').length,
    };
    candidates.push({
      id: `${kind}:${input.site}`,
      side: 'T',
      opportunityKind,
      site: input.site,
      label,
      tasks,
      forecast,
      score,
      commsDelaySec: input.commsDelaySec,
      utilityPlanSummary,
    });
  };

  // 1. Prepared multi-utility execute (concurrent smokes, burn/he, flash + bounded dependencies)
  {
    const pool = makeInventoryPool(alive);
    const tasks: LiveCoopTaskDraft[] = [];
    const prepDeps: LiveCoopDependency[] = [];
    let utilIdx = 0;

    for (const s of input.smokes.slice(0, 2)) {
      const ownerId = allocateInventorySlot(pool, utilityOrder, 'smoke');
      if (!ownerId) break;
      const id = `t:${input.site}:prep:smoke:${++utilIdx}`;
      tasks.push({
        id,
        kind: 'smoke_lineup',
        ownerId,
        target: { ...s.target },
        label: s.label,
        lineupId: s.lineupId,
        utilityKind: 'smoke',
        resourceKind: 'smoke',
        resourceKey: `smoke:${s.lineupId}`,
        eta: 2.2,
      });
      prepDeps.push({ taskId: id, mode: 'optional', waitCapSec: 3.4 });
    }

    for (const b of input.burnsAndHes.slice(0, 2)) {
      const ownerId = allocateInventorySlot(pool, utilityOrder, b.kind);
      if (!ownerId) break;
      const id = `t:${input.site}:prep:${b.kind}:${++utilIdx}`;
      tasks.push({
        id,
        kind: b.kind === 'incendiary' ? 'burn_clear' : 'he_break',
        ownerId,
        target: { ...b.target },
        label: b.label,
        utilityKind: b.kind,
        resourceKind: b.kind,
        resourceKey: `${b.kind}:${Math.round(b.target.x / 3)}:${Math.round(b.target.z / 3)}`,
        purpose: b.purpose,
        eta: 1.5,
      });
      prepDeps.push({ taskId: id, mode: 'optional', waitCapSec: 2.4 });
    }

    if (input.flashTargets.length) {
      const f = input.flashTargets[0];
      const ownerId = allocateInventorySlot(pool, utilityOrder, 'flash');
      if (ownerId) {
        const id = `t:${input.site}:prep:flash:${++utilIdx}`;
        tasks.push({
          id,
          kind: 'entry_flash',
          ownerId,
          target: { ...f.target },
          watch: f.watch ? { ...f.watch } : undefined,
          label: f.label,
          utilityKind: 'flash',
          resourceKind: 'flash',
          resourceKey: `flash:${Math.round(f.target.x / 4)}:${Math.round(f.target.z / 4)}`,
          purpose: 'entry_flash',
          eta: 1.1,
        });
        prepDeps.push({ taskId: id, mode: 'optional', waitCapSec: 2.0 });
      }
    }

    if (entry) {
      tasks.push({
        id: `t:${input.site}:prep:entry`,
        kind: 'entry_breach',
        ownerId: entry.actorId,
        ...(input.entryTargets?.[entry.actorId] ? { target: { ...input.entryTargets[entry.actorId] } } : {}),
        label: `Breach ${input.site}`,
        resourceKind: 'entry',
        resourceKey: `entry:${input.site}`,
        eta: entry.travelBySite[input.site],
        dependencies: prepDeps.slice(0, 3),
      });
    }
    if (trader) {
      tasks.push({
        id: `t:${input.site}:prep:trade`,
        kind: 'trade_support',
        ownerId: trader.actorId,
        label: `Trade ${input.site} behind entry`,
        eta: trader.travelBySite[input.site],
        dependencies: entry ? [{ taskId: `t:${input.site}:prep:entry`, mode: 'optional', waitCapSec: 1.5 }] : [],
      });
    }

    pushCandidate('prepared_execute', 'execute', `Prepared ${input.site} execute`, tasks, {
      baseEvBias: 1.85 + Math.min(0.45, (input.smokes.length > 0 ? 0.25 : 0) + input.utilityPreference * 0.2),
    });
  }

  // 2. Smoke-flood wave (only if >=1 smoke available and choke/site smoke exists)
  if (input.smokes.length > 0) {
    const pool = makeInventoryPool(alive);
    const smokeOwner = allocateInventorySlot(pool, utilityOrder, 'smoke');
    if (smokeOwner && entry) {
      const s = input.smokes[0];
      const smokeId = `t:${input.site}:flood:smoke`;
      const tasks: LiveCoopTaskDraft[] = [
        {
          id: smokeId,
          kind: 'smoke_lineup',
          ownerId: smokeOwner,
          target: { ...s.target },
          label: s.label,
          lineupId: s.lineupId,
          utilityKind: 'smoke',
          resourceKind: 'smoke',
          resourceKey: `flood:${s.lineupId}`,
          eta: 2.0,
        },
        {
          id: `t:${input.site}:flood:wave`,
          kind: 'smoke_flood',
          ownerId: entry.actorId,
          target: { ...s.target },
          label: `Flood through ${input.site} smoke`,
          resourceKind: 'entry',
          resourceKey: `flood_entry:${input.site}`,
          eta: entry.travelBySite[input.site],
          dependencies: [{ taskId: smokeId, mode: 'required', waitCapSec: 4.5 }],
        },
      ];
      if (trader) {
        tasks.push({
          id: `t:${input.site}:flood:trade`,
          kind: 'trade_support',
          ownerId: trader.actorId,
          target: { ...s.target },
          label: `Converge on ${input.site} flood`,
          eta: trader.travelBySite[input.site],
          dependencies: [{ taskId: smokeId, mode: 'required', waitCapSec: 4.5 }],
        });
      }
      const flashOwner = allocateInventorySlot(pool, utilityOrder, 'flash');
      if (flashOwner && input.flashTargets[0]) {
        tasks.push({
          id: `t:${input.site}:flood:flash`,
          kind: 'entry_flash',
          ownerId: flashOwner,
          target: { ...input.flashTargets[0].target },
          label: input.flashTargets[0].label,
          utilityKind: 'flash',
          resourceKind: 'flash',
          resourceKey: `flood_flash:${input.site}`,
          eta: 1.0,
        });
      }
      pushCandidate('smoke_flood', 'execute', `Smoke flood ${input.site}`, tasks, {
        hasSmokeFlood: true,
        extraPrepSeconds: 1.9,
        baseEvBias: 1.9 + input.utilityPreference * 0.22,
      });
    }
  }

  // 3. Split / pinch execute (distinct flank/control corridor + main entry)
  const pinchCorridor = input.corridors.find(c => c.purpose === 'flank' || c.purpose === 'control');
  const pincher = alive.find(a => a.actorId !== entry?.actorId && a.actorId !== trader?.actorId);
  if (pinchCorridor && pincher && entry) {
    const pool = makeInventoryPool(alive);
    const tasks: LiveCoopTaskDraft[] = [
      {
        id: `t:${input.site}:split:pinch`,
        kind: 'flank_pinch',
        ownerId: pincher.actorId,
        target: { ...pinchCorridor.point },
        label: `Pinch ${input.site} (${pinchCorridor.key})`,
        resourceKind: 'corridor',
        resourceKey: pinchCorridor.key,
        eta: Math.max(1.0, pincher.travelBySite[input.site] * 0.85),
      },
    ];
    const breachDeps: LiveCoopDependency[] = [{ taskId: `t:${input.site}:split:pinch`, mode: 'optional', waitCapSec: 2.8 }];
    const flashOwner = allocateInventorySlot(pool, utilityOrder.filter(id => id !== pincher.actorId), 'flash');
    if (flashOwner && input.flashTargets[0]) {
      const fId = `t:${input.site}:split:flash`;
      tasks.push({
        id: fId,
        kind: 'entry_flash',
        ownerId: flashOwner,
        target: { ...input.flashTargets[0].target },
        label: input.flashTargets[0].label,
        utilityKind: 'flash',
        resourceKind: 'flash',
        resourceKey: `split_flash:${input.site}`,
        eta: 1.0,
      });
      breachDeps.push({ taskId: fId, mode: 'optional', waitCapSec: 1.8 });
    }
    tasks.push({
      id: `t:${input.site}:split:entry`,
      kind: 'entry_breach',
      ownerId: entry.actorId,
      ...(input.entryTargets?.[entry.actorId] ? { target: { ...input.entryTargets[entry.actorId] } } : {}),
      label: `Split main entry ${input.site}`,
      resourceKind: 'entry',
      resourceKey: `split_entry:${input.site}`,
      eta: entry.travelBySite[input.site],
      dependencies: breachDeps,
    });
    if (trader && trader.actorId !== pincher.actorId) {
      tasks.push({
        id: `t:${input.site}:split:trade`,
        kind: 'trade_support',
        ownerId: trader.actorId,
        label: `Trade split main ${input.site}`,
        eta: trader.travelBySite[input.site],
      });
    }
    pushCandidate('split_execute', 'split', `Split attack ${input.site}`, tasks, {
      hasFlankSplit: true,
      extraPrepSeconds: 1.4,
      baseEvBias: 1.92,
    });
  }

  // 4. Fast / contact take (no smoke setup delay, optional flash only)
  if (entry) {
    const pool = makeInventoryPool(alive);
    const tasks: LiveCoopTaskDraft[] = [
      {
        id: `t:${input.site}:contact:entry`,
        kind: 'entry_breach',
        ownerId: entry.actorId,
        ...(input.entryTargets?.[entry.actorId] ? { target: { ...input.entryTargets[entry.actorId] } } : {}),
        label: `Contact ${input.site} entry`,
        resourceKind: 'entry',
        resourceKey: `contact_entry:${input.site}`,
        eta: entry.travelBySite[input.site],
      },
    ];
    if (trader) {
      tasks.push({
        id: `t:${input.site}:contact:trade`,
        kind: 'trade_support',
        ownerId: trader.actorId,
        label: `Tight trade ${input.site}`,
        eta: trader.travelBySite[input.site],
      });
    }
    const flashOwner = input.threatStrength > 0.35
      ? allocateInventorySlot(pool, utilityOrder, 'flash')
      : undefined;
    if (flashOwner && input.flashTargets[0]) {
      tasks.push({
        id: `t:${input.site}:contact:flash`,
        kind: 'entry_flash',
        ownerId: flashOwner,
        target: { ...input.flashTargets[0].target },
        label: input.flashTargets[0].label,
        utilityKind: 'flash',
        resourceKind: 'flash',
        resourceKey: `contact_flash:${input.site}`,
        eta: 0.9,
      });
    }
    const dryBonus = (input.threatStrength < 0.35 ? 0.32 : 0) + (input.remainingSeconds < 26 ? 0.45 : 0) + (input.tempoPreference - 0.5) * 0.25;
    pushCandidate('fast_contact', 'contact', `Fast contact ${input.site}`, tasks, {
      extraPrepSeconds: 0.2,
      baseEvBias: 1.68 + dryBonus,
    });
  }

  // 5. Partial execute (uses nearby burn/flash only without smoke-lineup wait; good when depleted)
  if (entry && alive.length <= 4) {
    const pool = makeInventoryPool(alive);
    const tasks: LiveCoopTaskDraft[] = [
      {
        id: `t:${input.site}:partial:entry`,
        kind: 'entry_breach',
        ownerId: entry.actorId,
        ...(input.entryTargets?.[entry.actorId] ? { target: { ...input.entryTargets[entry.actorId] } } : {}),
        label: `Partial hit ${input.site}`,
        resourceKind: 'entry',
        resourceKey: `partial_entry:${input.site}`,
        eta: entry.travelBySite[input.site],
      },
    ];
    if (input.burnsAndHes[0]) {
      const b = input.burnsAndHes[0];
      const ownerId = allocateInventorySlot(pool, utilityOrder, b.kind);
      if (ownerId) {
        tasks.push({
          id: `t:${input.site}:partial:${b.kind}`,
          kind: b.kind === 'incendiary' ? 'burn_clear' : 'he_break',
          ownerId,
          target: { ...b.target },
          label: b.label,
          utilityKind: b.kind,
          resourceKind: b.kind,
          resourceKey: `partial_${b.kind}:${input.site}`,
          eta: 1.2,
        });
      }
    }
    pushCandidate('partial_execute', 'execute', `Partial ${input.site} execute`, tasks, {
      extraPrepSeconds: 0.7,
      baseEvBias: 1.65,
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return candidates.slice(0, cap);
}

/**
 * Value the first reachable partner, not the last straggler. A short catch-up
 * is worthwhile only while it fits both the objective and the caller's patience.
 */
export function waitForCoopSupport(
  arrivals: readonly number[], elapsed: number, slack: number, preference: number,
): boolean {
  const soonest = Math.min(...arrivals);
  if (!Number.isFinite(soonest) || soonest <= 0 || soonest >= slack) return false;
  const patience = (1 + 3 * preference) * Math.min(1, slack / 6);
  return soonest + elapsed * .5 < patience;
}

/** One owner's preparation must not be credited to another task or an old plan. */
export function matchesCoopPreparation(
  task: LiveCoopTask, planId: string,
  prep: { kind: LiveGrenadeKind; target: FpsPoint; coopPlanId?: string; coopTaskId?: string; lineupId?: string },
): boolean {
  if (task.utilityKind !== prep.kind) return false;
  if (prep.coopPlanId || prep.coopTaskId) return prep.coopPlanId === planId && prep.coopTaskId === task.id;
  if (prep.lineupId || task.lineupId) return !!prep.lineupId && prep.lineupId === task.lineupId;
  return !!task.target && (task.target.level ?? 'street') === (prep.target.level ?? 'street')
    && pointDistance2D(task.target, prep.target) < 2.5;
}

export function composeRetakeCooperativePlans(
  input: LiveCoopRetakeComposeInput,
  maxCandidates = 6,
): LiveCoopCandidatePlan[] {
  const cap = Math.max(1, Math.min(8, Math.floor(maxCandidates)));
  const alive = input.actors.filter(a => a.hp > 0);
  if (!alive.length) return [];

  const slack = resolveRetakeClockSlack(input.perceivedBombRemaining, input.stickSeconds, input.directWalkSeconds);
  const saving = new Set(input.existingRetakePlan?.saving);
  saving.delete(input.defuserId ?? '');
  const committed = alive.filter(actor => !saving.has(actor.actorId));
  const utilityOrder = committed.filter(actor => actor.actorId !== input.defuserId)
    .sort((a, b) => b.utilitySkill - a.utilitySkill || a.travelBySite[input.site] - b.travelBySite[input.site])
    .map(a => a.actorId);

  const candidates: LiveCoopCandidatePlan[] = [];

  const pushRetakeCandidate = (
    id: string,
    opportunityKind: 'retake' | 'save',
    label: string,
    tasks: LiveCoopTaskDraft[],
    opts: {
      retakePlanKind?: 'concentrated' | 'two-way';
      retakeSavingIds?: string[];
      extraPrepSeconds: number;
      baseEvBias: number;
      hasFlankSplit?: boolean;
    },
  ): void => {
    if (!tasks.length) return;
    const { score, forecast } = scoreCooperativePlanCandidate({
      side: 'CT',
      opportunityKind,
      tasks,
      actors: alive,
      commsDelaySec: input.commsDelaySec,
      remainingSeconds: input.perceivedBombRemaining,
      perceivedBombRemaining: input.perceivedBombRemaining,
      stickSeconds: input.stickSeconds,
      directWalkSeconds: input.directWalkSeconds,
      utilityPreference: input.utilityPreference,
      uncertainty: input.uncertainty,
      enemyCount: input.enemyCount,
      hasFlankSplit: opts.hasFlankSplit,
      extraPrepSeconds: opts.extraPrepSeconds,
      baseEvBias: opts.baseEvBias,
    });
    const utilityPlanSummary = {
      smokes: tasks.filter(t => t.utilityKind === 'smoke').length,
      burns: tasks.filter(t => t.utilityKind === 'incendiary').length,
      flashes: tasks.filter(t => t.utilityKind === 'flash').length,
      hes: tasks.filter(t => t.utilityKind === 'he').length,
    };
    candidates.push({
      id: `${id}:${input.site}`,
      side: 'CT',
      opportunityKind,
      site: input.site,
      label,
      tasks,
      forecast,
      score,
      commsDelaySec: input.commsDelaySec,
      utilityPlanSummary,
      ...(opts.retakePlanKind ? { retakePlanKind: opts.retakePlanKind } : {}),
      ...(opts.retakeSavingIds?.length ? { retakeSavingIds: opts.retakeSavingIds } : {}),
    });
  };

  const primaryCorridor = input.corridors[0];
  const secondaryCorridor = input.corridors[1];

  const appendDefuseTasks = (tasks: LiveCoopTaskDraft[], activeMembers: readonly LiveCoopActorSnapshot[], deps: LiveCoopDependency[]): void => {
    const defuser = activeMembers.find(a => a.actorId === input.defuserId) ?? activeMembers[0];
    if (!defuser) return;
    tasks.push({
      id: `ct:${input.site}:defuse`,
      kind: 'defuse_stick',
      ownerId: defuser.actorId,
      ...(input.devicePoint ? { target: { ...input.devicePoint } } : {}),
      label: `Defuse ${input.site}`,
      resourceKind: 'defuse',
      resourceKey: `bomb:${input.site}`,
      eta: defuser.travelBySite[input.site],
      dependencies: deps.slice(0, 2),
    });
    const cover = activeMembers.find(a => a.actorId !== defuser.actorId);
    if (cover) {
      tasks.push({
        id: `ct:${input.site}:cover`,
        kind: 'defuse_cover',
        ownerId: cover.actorId,
        label: `Cover defuser on ${input.site}`,
        eta: cover.travelBySite[input.site],
      });
    }
  };

  // 1. Staged utility-assisted retake (viable when slack > 7.5 and >= 2 retakers)
  if (committed.length >= 2 && slack > 7.5 && input.enemyCount > 0) {
    const pool = makeInventoryPool(committed);
    const tasks: LiveCoopTaskDraft[] = [];
    const deps: LiveCoopDependency[] = [];
    let idx = 0;

    if (input.smokes[0]) {
      const ownerId = allocateInventorySlot(pool, utilityOrder, 'smoke');
      if (ownerId) {
        const id = `ct:${input.site}:staged:smoke`;
        tasks.push({
          id,
          kind: 'retake_smoke',
          ownerId,
          target: { ...input.smokes[0].target },
          label: input.smokes[0].label,
          utilityKind: 'smoke',
          resourceKind: 'smoke',
          resourceKey: `retake_smoke:${input.site}:${++idx}`,
          eta: 1.6,
        });
        deps.push({ taskId: id, mode: 'optional', waitCapSec: 2.6 });
      }
    }
    if (input.burnsAndHes[0]) {
      const b = input.burnsAndHes[0];
      const ownerId = allocateInventorySlot(pool, utilityOrder, b.kind);
      if (ownerId) {
        const id = `ct:${input.site}:staged:${b.kind}`;
        tasks.push({
          id,
          kind: 'retake_burn',
          ownerId,
          target: { ...b.target },
          label: b.label,
          utilityKind: b.kind,
          resourceKind: b.kind,
          resourceKey: `retake_${b.kind}:${input.site}:${++idx}`,
          eta: 1.4,
        });
        deps.push({ taskId: id, mode: 'optional', waitCapSec: 2.2 });
      }
    }
    if (input.flashTargets[0]) {
      const ownerId = allocateInventorySlot(pool, utilityOrder, 'flash');
      if (ownerId) {
        const id = `ct:${input.site}:staged:flash`;
        tasks.push({
          id,
          kind: 'retake_flash',
          ownerId,
          target: { ...input.flashTargets[0].target },
          label: input.flashTargets[0].label,
          utilityKind: 'flash',
          resourceKind: 'flash',
          resourceKey: `retake_flash:${input.site}:${++idx}`,
          eta: 1.0,
        });
        deps.push({ taskId: id, mode: 'optional', waitCapSec: 1.8 });
      }
    }
    for (let i = 0; i < committed.length; i++) {
      const actor = committed[i];
      if (actor.actorId === input.defuserId) continue;
      const corridor = input.existingRetakePlan
        ? input.existingRetakePlan.points[input.existingRetakePlan.assign[actor.actorId] ?? 0] ?? primaryCorridor?.point
        : primaryCorridor?.point;
      if (!corridor) continue;
      tasks.push({
        id: `ct:${input.site}:staged:corridor:${i}`,
        kind: 'retake_corridor',
        ownerId: actor.actorId,
        target: { ...corridor },
        label: `Stage retake corridor ${i + 1}`,
        resourceKind: 'corridor',
        resourceKey: `retake_corr:${i}:${Math.round(corridor.x)}:${Math.round(corridor.z)}`,
        eta: actor.travelBySite[input.site],
        dependencies: deps.slice(0, 2),
      });
    }
    appendDefuseTasks(tasks, committed, deps);
    pushRetakeCandidate('staged_retake', 'retake', `Staged ${input.site} retake`, tasks, {
      retakePlanKind: input.existingRetakePlan?.kind ?? 'concentrated',
      extraPrepSeconds: deps.length ? 1.8 : 0.8,
      baseEvBias: input.retakeScoreEV + 0.35,
    });
  }

  // 2. Two-way corridor pinch retake (when >= 2 corridors and >= 2 living CTs and slack > 6.5)
  if (committed.length >= 2 && slack > 6.5 && primaryCorridor && secondaryCorridor && input.enemyCount > 0) {
    const pool = makeInventoryPool(committed);
    const tasks: LiveCoopTaskDraft[] = [];
    const flashOwner = input.flashTargets[0] ? allocateInventorySlot(pool, utilityOrder, 'flash') : undefined;
    const deps: LiveCoopDependency[] = [];
    if (flashOwner && input.flashTargets[0]) {
      const fId = `ct:${input.site}:twoway:flash`;
      tasks.push({
        id: fId,
        kind: 'retake_flash',
        ownerId: flashOwner,
        target: { ...input.flashTargets[0].target },
        label: input.flashTargets[0].label,
        utilityKind: 'flash',
        resourceKind: 'flash',
        resourceKey: `twoway_flash:${input.site}`,
        eta: 1.0,
      });
      deps.push({ taskId: fId, mode: 'optional', waitCapSec: 1.6 });
    }
    for (let i = 0; i < committed.length; i++) {
      const actor = committed[i];
      if (actor.actorId === input.defuserId && committed.length >= 3) continue;
      const c = i % 2 === 0 ? primaryCorridor : secondaryCorridor;
      tasks.push({
        id: `ct:${input.site}:twoway:corr:${i}`,
        kind: 'retake_corridor',
        ownerId: actor.actorId,
        target: { ...c.point },
        label: `Pinch ${input.site} retake (${c.key})`,
        resourceKind: 'corridor',
        resourceKey: `twoway_${c.key}_${i}`,
        eta: actor.travelBySite[input.site],
        dependencies: deps,
      });
    }
    appendDefuseTasks(tasks, committed, deps);
    pushRetakeCandidate('two_way_retake', 'retake', `Two-way pinch ${input.site} retake`, tasks, {
      retakePlanKind: 'two-way',
      hasFlankSplit: true,
      extraPrepSeconds: 1.2,
      baseEvBias: input.retakeScoreEV + (input.enemyCount >= 2 ? 0.3 : 0.05),
    });
  }

  // 3. Urgent / direct retake (zero staging wait; wins cleanly under tight clock or 1 CT)
  {
    const tasks: LiveCoopTaskDraft[] = [];
    for (let i = 0; i < committed.length; i++) {
      const actor = committed[i];
      if (actor.actorId === input.defuserId) continue;
      if (primaryCorridor) {
        tasks.push({
          id: `ct:${input.site}:urgent:push:${i}`,
          kind: 'retake_corridor',
          ownerId: actor.actorId,
          target: { ...primaryCorridor.point },
          label: `Urgent push ${input.site}`,
          resourceKind: 'corridor',
          resourceKey: `urgent_corr_${i}`,
          eta: actor.travelBySite[input.site],
        });
      }
    }
    appendDefuseTasks(tasks, committed, []);
    pushRetakeCandidate('urgent_retake', 'retake', `Direct urgent ${input.site} retake`, tasks, {
      retakePlanKind: 'concentrated',
      extraPrepSeconds: 0,
      baseEvBias: input.retakeScoreEV + (slack <= 8.5 ? 0.48 : -0.15),
    });
  }

  // 4. Rare split-save retake (only when planner/caller explicitly elected savers and defuser stays on retake)
  if (input.existingRetakePlan?.saving?.length) {
    const savers = alive.filter(a => saving.has(a.actorId));
    const fighters = committed;
    if (savers.length > 0 && fighters.length > 0) {
      const tasks: LiveCoopTaskDraft[] = savers.map((s, idx) => ({
        id: `ct:${input.site}:splitsave:save:${idx}`,
        kind: 'save_retreat',
        ownerId: s.actorId,
        label: 'Save weapon outside blast',
        eta: 0,
      }));
      for (let i = 0; i < fighters.length; i++) {
        const f = fighters[i];
        if (f.actorId !== input.defuserId && primaryCorridor) {
          tasks.push({
            id: `ct:${input.site}:splitsave:push:${i}`,
            kind: 'retake_corridor',
            ownerId: f.actorId,
            target: { ...primaryCorridor.point },
            label: `Contest ${input.site} bomb`,
            eta: f.travelBySite[input.site],
          });
        }
      }
      appendDefuseTasks(tasks, fighters, []);
      pushRetakeCandidate('split_save_retake', 'retake', `Split-save retake ${input.site}`, tasks, {
        retakePlanKind: input.existingRetakePlan.kind,
        retakeSavingIds: savers.map(s => s.actorId),
        extraPrepSeconds: 0.4,
        baseEvBias: Math.max(input.retakeScoreEV, input.saveScoreEV) - 0.1,
      });
    }
  }

  // 5. Full save
  {
    const tasks: LiveCoopTaskDraft[] = alive.map((a, idx) => ({
      id: `ct:${input.site}:save:${idx}`,
      kind: 'save_retreat',
      ownerId: a.actorId,
      label: 'Save gear outside C4 blast',
      eta: 0,
    }));
    pushRetakeCandidate('full_save', 'save', `Save weapons off ${input.site}`, tasks, {
      extraPrepSeconds: 0,
      baseEvBias: input.saveScoreEV,
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return candidates.slice(0, cap);
}

export function selectBestCoopPlanForOpportunity(
  candidates: readonly LiveCoopCandidatePlan[],
  opportunityKind: LiveCoopCandidateOpportunity,
  site: 'A' | 'B',
): LiveCoopCandidatePlan | undefined {
  return candidates.find(c => c.opportunityKind === opportunityKind && c.site === site)
    ?? candidates.find(c => c.opportunityKind === opportunityKind);
}
