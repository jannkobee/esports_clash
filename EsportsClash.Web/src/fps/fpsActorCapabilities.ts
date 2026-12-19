/**
 * ActorBrain Phase 5 (owner, 2026-12-17): capabilities a player can chain toward a goal. Each declares preconditions
 * and effects over a small symbolic state, and a cost in seconds and risk taken from the world the caller measured
 * (route time, the player's own belief of contest, throw exposure, a teammate's pending utility, the clock).
 * No sequence is written here: the planner finds one from these effects. Pure; no Babylon, no simulation imports.
 */

export type ActorCapabilityId =
  | 'travel_staging'
  | 'throw_smoke'
  | 'throw_flash'
  | 'throw_incendiary'
  | 'wait_for_team'
  | 'entry_peek'
  | 'hold_watch'
  | 'defuse';

/**
 * `cover` (review item 2, 2026-12-19): trade support and defuser cover. The player reaches a spot within trade range
 * of the partner's target and holds a watch on it; it never takes the target itself.
 */
export type ActorPlanGoalKind = 'take_space' | 'defuse' | 'cover';

/** What the plan can change. `cover` is how much of the believed contest friendly utility removes (0..1). */
export interface ActorPlanState {
  atStaging: boolean;
  atTarget: boolean;
  cover: number;
  smoke: number;
  flash: number;
  incendiary: number;
  teammateUtilityPending: boolean;
  defused: boolean;
  /** Holding a watch on the target from the staging distance (goal `cover`). */
  covering?: boolean;
}

/** What the plan reads but cannot change, measured by the caller from lawful information. */
export interface ActorPlanWorld {
  goal: ActorPlanGoalKind;
  /** Route seconds to a staging distance from the target. */
  travelSeconds: number;
  /** Seconds from staging onto the target. */
  entrySeconds: number;
  /** The player's own belief of contest at the target (0..1.5). */
  contested: number;
  /** Exposure while throwing from staging (0..1). */
  throwExposure: number;
  /** Seconds until a teammate's pending utility is expected to land; Infinity when none is pending. */
  dependencyWaitSeconds: number;
  /** Cover a teammate's pending utility is expected to give (0..1). */
  teammateCover: number;
  /** Seconds the plan may take in total (objective clock); Infinity when unbounded. */
  clock: number;
  defuseSeconds: number;
  /** Seconds a unit of risk is worth to this player: higher is more careful. */
  riskWeight: number;
}

/** `spend` is the seconds-equivalent value of what the step uses up (a grenade kept for later). */
export interface ActorCapabilityCost { seconds: number; risk: number; spend?: number }

export interface ActorCapability {
  id: ActorCapabilityId;
  applicable(state: ActorPlanState, world: ActorPlanWorld): boolean;
  apply(state: ActorPlanState, world: ActorPlanWorld): ActorPlanState;
  cost(state: ActorPlanState, world: ActorPlanWorld): ActorCapabilityCost;
}

/** Cover each grenade gives against the believed contest, and how long it takes to prepare and release. */
export const ACTOR_THROW = {
  smoke: { cover: 0.55, seconds: 1.6 },
  flash: { cover: 0.65, seconds: 1.0 },
  incendiary: { cover: 0.45, seconds: 1.3 },
} as const;

/** What a grenade is worth kept for later, in seconds of plan time. */
export const GRENADE_SPEND = 1.5;

const throwCapability = (kind: keyof typeof ACTOR_THROW): ActorCapability => ({
  id: `throw_${kind}` as ActorCapabilityId,
  applicable: (s) => s[kind] > 0 && s.atStaging && !s.atTarget && s.cover < ACTOR_THROW[kind].cover,
  apply: (s) => ({ ...s, [kind]: s[kind] - 1, cover: Math.max(s.cover, ACTOR_THROW[kind].cover) }),
  cost: (_s, w) => ({ seconds: ACTOR_THROW[kind].seconds, risk: 0.3 * w.throwExposure * w.contested, spend: GRENADE_SPEND }),
});

export const ACTOR_CAPABILITIES: readonly ActorCapability[] = [
  {
    id: 'travel_staging',
    applicable: (s) => !s.atStaging && !s.atTarget,
    apply: (s) => ({ ...s, atStaging: true }),
    cost: (_s, w) => ({ seconds: w.travelSeconds, risk: 0.05 * w.contested }),
  },
  throwCapability('smoke'),
  throwCapability('flash'),
  throwCapability('incendiary'),
  {
    id: 'wait_for_team',
    applicable: (s, w) =>
      s.teammateUtilityPending && s.atStaging && !s.atTarget && s.cover < w.teammateCover &&
      Number.isFinite(w.dependencyWaitSeconds),
    apply: (s, w) => ({ ...s, teammateUtilityPending: false, cover: Math.max(s.cover, w.teammateCover) }),
    cost: (_s, w) => ({ seconds: w.dependencyWaitSeconds, risk: 0 }),
  },
  {
    id: 'entry_peek',
    applicable: (s, w) => w.goal !== 'cover' && s.atStaging && !s.atTarget,
    apply: (s) => ({ ...s, atTarget: true }),
    cost: (s, w) => ({ seconds: w.entrySeconds, risk: w.contested * (1 - s.cover) }),
  },
  {
    // Holding the watch is exposed to the contest at a distance; utility on the target does not shorten it.
    id: 'hold_watch',
    applicable: (s, w) => w.goal === 'cover' && s.atStaging && !s.covering,
    apply: (s) => ({ ...s, covering: true }),
    cost: (_s, w) => ({ seconds: 0.5, risk: 0.15 * w.contested }),
  },
  {
    id: 'defuse',
    applicable: (s, w) => w.goal === 'defuse' && s.atTarget && !s.defused,
    apply: (s) => ({ ...s, defused: true }),
    cost: (_s, w) => ({ seconds: w.defuseSeconds, risk: 0 }),
  },
];

export function actorGoalMet(state: ActorPlanState, world: ActorPlanWorld): boolean {
  return world.goal === 'defuse' ? state.defused : world.goal === 'cover' ? !!state.covering : state.atTarget;
}
