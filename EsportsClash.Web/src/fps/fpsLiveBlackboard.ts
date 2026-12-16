import type { FpsPoint } from './fpsSpatialWorld.ts';

export type LiveBlackboardKind =
  | 'smoke_lineup'
  | 'throw_utility'
  | 'hold_lane'
  | 'entry_space'
  | 'trade_follow'
  | 'lurk_cut'
  | 'probe_lane'
  | 'cover_plant'
  | 'defuse_bomb'
  | 'cover_defuser';

export type LiveBlackboardResourceKind =
  | 'smoke'
  | 'flash'
  | 'incendiary'
  | 'he'
  | 'corridor'
  | 'defuse'
  | 'entry';

export interface LiveBlackboardClaim {
  actorId: string;
  kind: LiveBlackboardKind;
  key: string;
  point: FpsPoint;
  until: number;
  priority: number;
  /** When the claim was made (kept across refreshes by the same actor). */
  at?: number;
  /** When teammates hear it (P14). Until then it is invisible to them; without it, it is seen at once. */
  heardAt?: number;
  /** Plan ownership & reserved resource bindings (Step 2). */
  planId?: string;
  revision?: number;
  taskId?: string;
  resourceKind?: LiveBlackboardResourceKind;
}

/** Whether a reader other than the claimant has heard the claim by `now`. */
const heard = (claim: LiveBlackboardClaim, now: number): boolean => claim.heardAt === undefined || claim.heardAt <= now;

export interface LiveTacticalBlackboard {
  claims: Map<string, LiveBlackboardClaim>;
}

const ASSIGNMENT_KINDS: ReadonlySet<LiveBlackboardKind> = new Set([
  'hold_lane',
  'entry_space',
  'trade_follow',
  'lurk_cut',
  'probe_lane',
  'cover_plant',
  'defuse_bomb',
  'cover_defuser',
]);

const DEFAULT_EXCLUSIVE_KINDS: ReadonlySet<LiveBlackboardKind> = new Set([
  'smoke_lineup',
  'throw_utility',
  'defuse_bomb',
]);

export function createTacticalBlackboard(): LiveTacticalBlackboard {
  return { claims: new Map() };
}

export function resetTacticalBlackboard(board: LiveTacticalBlackboard): void {
  board.claims.clear();
}

export function purgeBlackboard(board: LiveTacticalBlackboard, now: number): void {
  for (const [id, claim] of board.claims) {
    if (claim.until <= now) board.claims.delete(id);
  }
}

export function postBlackboardClaim(
  board: LiveTacticalBlackboard,
  claim: LiveBlackboardClaim,
  now: number,
  exclusive = DEFAULT_EXCLUSIVE_KINDS.has(claim.kind),
): boolean {
  if (claim.until <= now) return false;
  purgeBlackboard(board, now);

  const enforceExclusive = exclusive || claim.taskId !== undefined;
  if (enforceExclusive) {
    for (const [existingKey, existing] of board.claims) {
      if (existing.actorId === claim.actorId || !heard(existing, now)) continue;
      const sameItem = (existing.kind === claim.kind && existing.key === claim.key)
        || (claim.resourceKind !== undefined && existing.resourceKind === claim.resourceKind && existing.key === claim.key);
      if (sameItem) {
        if (existing.priority >= claim.priority) return false;
        board.claims.delete(existingKey);
      }
    }
  }

  // Keep at most one active tactical assignment claim per actor so lane switches release prior claims cleanly.
  if (!claim.taskId && ASSIGNMENT_KINDS.has(claim.kind)) {
    for (const [existingKey, existing] of board.claims) {
      if (!existing.taskId && existing.actorId === claim.actorId && ASSIGNMENT_KINDS.has(existing.kind) && existing.kind !== claim.kind) {
        board.claims.delete(existingKey);
      }
    }
  }

  // A refresh of the same claim by the same actor keeps when it was made and when teammates heard it.
  const mapKey = claim.taskId ? `${claim.actorId}:task:${claim.taskId}` : `${claim.actorId}:${claim.kind}`;
  const previous = board.claims.get(mapKey);
  const same = previous && previous.key === claim.key ? previous : undefined;
  board.claims.set(mapKey, {
    ...claim,
    at: claim.at ?? same?.at ?? now,
    heardAt: claim.heardAt ?? same?.heardAt,
    point: { ...claim.point },
  });
  return true;
}

export function releasePlanBlackboard(board: LiveTacticalBlackboard, planId: string): void {
  for (const [id, claim] of board.claims) {
    if (claim.planId === planId) board.claims.delete(id);
  }
}

export function releaseTaskBlackboard(board: LiveTacticalBlackboard, planId: string, taskId: string): void {
  for (const [id, claim] of board.claims) {
    if (claim.planId === planId && claim.taskId === taskId) board.claims.delete(id);
  }
}

export function countActorReservedResource(
  board: LiveTacticalBlackboard,
  actorId: string,
  resourceKind: LiveBlackboardResourceKind,
  now: number,
  excludeTaskId?: string,
): number {
  let count = 0;
  for (const [id, claim] of board.claims) {
    if (claim.until <= now) {
      board.claims.delete(id);
      continue;
    }
    if (claim.actorId !== actorId || claim.resourceKind !== resourceKind) continue;
    if (excludeTaskId && claim.taskId === excludeTaskId) continue;
    count++;
  }
  return count;
}

export function actorHasReservedResource(
  board: LiveTacticalBlackboard,
  actorId: string,
  resourceKind: LiveBlackboardResourceKind,
  now: number,
  excludeTaskId?: string,
): boolean {
  return countActorReservedResource(board, actorId, resourceKind, now, excludeTaskId) > 0;
}

export function countPlanBlackboardConflicts(board: LiveTacticalBlackboard, now: number): number {
  purgeBlackboard(board, now);
  const seen = new Map<string, string>();
  let conflicts = 0;
  for (const claim of board.claims.values()) {
    if (!claim.resourceKind) continue;
    const sig = `${claim.resourceKind}:${claim.key}`;
    const owner = seen.get(sig);
    if (owner && owner !== claim.actorId) conflicts++;
    else seen.set(sig, claim.actorId);
  }
  return conflicts;
}

export function releaseActorBlackboard(
  board: LiveTacticalBlackboard,
  actorId: string,
  kinds?: readonly LiveBlackboardKind[],
): void {
  const filter = kinds ? new Set(kinds) : undefined;
  for (const [id, claim] of board.claims) {
    if (claim.actorId !== actorId) continue;
    if (!filter || filter.has(claim.kind)) board.claims.delete(id);
  }
}

export function hasBlackboardClaim(
  board: LiveTacticalBlackboard,
  kind: LiveBlackboardKind,
  key: string,
  now: number,
  excludeActorId?: string,
): boolean {
  for (const [id, claim] of board.claims) {
    if (claim.until <= now) {
      board.claims.delete(id);
      continue;
    }
    if (excludeActorId && claim.actorId === excludeActorId) continue;
    if (!heard(claim, now)) continue;
    if (claim.kind === kind && claim.key === key) return true;
  }
  return false;
}

export function countBlackboardClaims(
  board: LiveTacticalBlackboard,
  kind: LiveBlackboardKind,
  keyPrefix: string,
  now: number,
  excludeActorId?: string,
): number {
  let count = 0;
  for (const [id, claim] of board.claims) {
    if (claim.until <= now) {
      board.claims.delete(id);
      continue;
    }
    if (excludeActorId && claim.actorId === excludeActorId) continue;
    if (!heard(claim, now)) continue;
    if (claim.kind === kind && claim.key.startsWith(keyPrefix)) count++;
  }
  return count;
}

export function blackboardClaimedPoints(
  board: LiveTacticalBlackboard,
  now: number,
  excludeActorId?: string,
  kinds?: readonly LiveBlackboardKind[],
): FpsPoint[] {
  const filter = kinds ? new Set(kinds) : undefined;
  const points: FpsPoint[] = [];
  for (const [id, claim] of board.claims) {
    if (claim.until <= now) {
      board.claims.delete(id);
      continue;
    }
    if (excludeActorId && claim.actorId === excludeActorId) continue;
    if (!heard(claim, now)) continue;
    if (!filter || filter.has(claim.kind)) points.push(claim.point);
  }
  return points;
}

/** Rival claims on the same exclusive item that `actorId` has heard by `now` (P14 conflict rule). */
export function heardBlackboardRivals(
  board: LiveTacticalBlackboard,
  kind: LiveBlackboardKind,
  key: string,
  now: number,
  actorId: string,
): LiveBlackboardClaim[] {
  const rivals: LiveBlackboardClaim[] = [];
  for (const claim of board.claims.values())
    if (claim.actorId !== actorId && claim.kind === kind && claim.key === key && claim.until > now && heard(claim, now)) rivals.push(claim);
  return rivals;
}

/** Whether claim `a` outranks claim `b` on the same item: higher priority, then the earlier claim, then the actor id. */
export function blackboardClaimOutranks(a: LiveBlackboardClaim, b: LiveBlackboardClaim): boolean {
  if (a.priority !== b.priority) return a.priority > b.priority;
  const at = a.at ?? 0, bt = b.at ?? 0;
  if (at !== bt) return at < bt;
  return a.actorId < b.actorId;
}
