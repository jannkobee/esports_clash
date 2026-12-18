// ActorBrain (owner, 2026-12-17; docs/fps-actorbrain-proposal-20261217.md).
//
// Phase 3: the single writer of a player's movement intent. Every change of `goal`, `path`, `watchPoint` and `peek`
// goes through `commitActorIntent`, which records who wrote it and whether that was the player's plan, an interrupt
// (a duel, cover, an objective event), a route repair or a round reset. A source-scan test keeps direct assignments
// out of the simulation, and `scripts/actor-authority-baseline.json` ratchets which methods may call the executor.

/** The movement-intent fields the executor owns. */
export type ActorIntentField = 'goal' | 'path' | 'watchPoint' | 'peek';
/**
 * Why the intent changed:
 * - `plan` — the player's own decision (`decide`, executing its chosen goal);
 * - `interrupt` — an event that overrides the plan for a moment (a duel, a reset to cover, the bomb, damage);
 * - `repair` — the same goal, a new route to it;
 * - `reset` — round start, round end and post-round play.
 */
export type ActorIntentKind = 'plan' | 'interrupt' | 'repair' | 'reset';
export interface ActorIntentRecord { writer: string; kind: ActorIntentKind; writes: number }
export interface ActorBrainState {
  intent: Partial<Record<ActorIntentField, ActorIntentRecord>>;
  /** Phase 5: the player's own plan toward an adopted task, with the evidence revision it was made on. */
  plan?: import('./fpsActorPlanner.ts').ActorPlan & { taskId: string; evidenceRevision: number; lastReplanAt: number; replans: number; /** When the plan's own grenade left the hand. */ thrownAt?: number; /** A throw the plan started preparing, and its kind. */ throwStartedAt?: number; throwKind?: 'smoke' | 'flash' | 'incendiary'; pocket?: import('./fpsSpatialWorld.ts').FpsPoint };
  /** Phase 7: what this player itself lived through this match. */
  experience?: ActorExperience;
}

// Phase 7: personal experience (owner Q5: within a match only). Episodes come only from events the player itself
// lived: its own death, its own kills, its own task results. They shift that player's own offer and plan scores by a
// bounded amount the next time a similar place comes up. Nothing is written to any playbook or learning report.

export type ActorEpisodeKind = 'died' | 'won_duel' | 'task_done' | 'task_failed';
export interface ActorEpisode { round: number; at: number; kind: ActorEpisodeKind; x: number; z: number; level?: string }
export interface ActorExperience { episodes: ActorEpisode[] }

export const ACTOR_EXPERIENCE_CAPACITY = 24;
/** Largest shift experience can make to a score, either way. */
export const ACTOR_EXPERIENCE_MAX_SHIFT = 0.3;

export function recordActorEpisode(brain: ActorBrainState, episode: ActorEpisode): void {
  const experience = brain.experience ??= { episodes: [] };
  experience.episodes.push(episode);
  if (experience.episodes.length > ACTOR_EXPERIENCE_CAPACITY) experience.episodes.shift();
}

/**
 * How this player's own past at a place colours a new offer or plan there: deaths within 8 m lower it, won duels
 * and finished tasks raise it. Older rounds count less. Bounded to ±ACTOR_EXPERIENCE_MAX_SHIFT.
 */
export function actorExperienceBias(
  experience: ActorExperience | undefined,
  point: { x: number; z: number; level?: string },
  round: number,
): number {
  if (!experience) return 0;
  let bias = 0;
  for (const e of experience.episodes) {
    if ((e.level ?? 'street') !== (point.level ?? 'street')) continue;
    if (Math.hypot(e.x - point.x, e.z - point.z) > 8) continue;
    const age = Math.max(0, round - e.round);
    const weight = 1 / (1 + 0.5 * age);
    bias += (e.kind === 'died' || e.kind === 'task_failed' ? -0.18 : 0.1) * weight;
  }
  return Math.max(-ACTOR_EXPERIENCE_MAX_SHIFT, Math.min(ACTOR_EXPERIENCE_MAX_SHIFT, bias));
}

const PLAN_WRITERS = new Set(['decide', 'executeGoal']);
const RESET_WRITERS = new Set(['startRound', 'finishRound', 'stepPostRound', 'stepPostRoundCombat', 'resetRound']);
const REPAIR_WRITERS = new Set(['move', 'travelShortcut', 'updateBombEscape', 'consumePath']);

export function actorIntentKind(writer: string): ActorIntentKind {
  return PLAN_WRITERS.has(writer) ? 'plan' : RESET_WRITERS.has(writer) ? 'reset' : REPAIR_WRITERS.has(writer) ? 'repair' : 'interrupt';
}

/** The one place a player's movement intent is written. Order and values are the caller's; nothing is recomputed. */
export function commitActorIntent<A extends { brain?: ActorBrainState }, K extends ActorIntentField & keyof A>(
  actor: A, field: K, value: A[K], writer: string,
): void {
  actor[field] = value;
  const brain = actor.brain ??= { intent: {} };
  const record = brain.intent[field];
  if (record) {
    record.writer = writer;
    record.kind = actorIntentKind(writer);
    record.writes++;
  } else brain.intent[field] = { writer, kind: actorIntentKind(writer), writes: 1 };
}
