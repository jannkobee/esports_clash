import type { LiveAttackPlay, LiveDefensePlay } from './fpsLivePlays.ts';
import type { LiveDefenseSetup, LiveTacticArchetype } from './fpsLiveTactics.ts';

export interface LivePlaybookExecutionState {
  round: number;
  attackPlayId: string;
  attackFamily: LiveTacticArchetype;
  plannedSite: 'A' | 'B';
  fakeSite?: 'A' | 'B';
  defensePlayId: string;
  defenseFamily: LiveDefenseSetup;
  defenseStack?: 'A' | 'B';
  attackMilestones: Set<string>;
  defenseMilestones: Set<string>;
  firstSiteEntryAt?: number;
  fakeSoldAt?: number;
  midClearedAt?: number;
  executeReleasedAt?: number;
  tradedKills: number;
  ctCleanRotates: number;
  ctPairHolds: number;
}

export interface LivePlaybookExecutionEvaluation {
  playId: string;
  family: string;
  fidelity: number;
  milestonesHit: string[];
  summary: string;
  /** Bounded prior adjustment (-0.25..+0.40) for rewarding well-executed plays even beyond pure round outcome. */
  bonus: number;
}

export function createPlaybookExecutionState(
  round: number,
  attackPlay: LiveAttackPlay,
  defensePlay: LiveDefensePlay,
  plannedSite: 'A' | 'B',
  fakeSite?: 'A' | 'B',
): LivePlaybookExecutionState {
  return {
    round,
    attackPlayId: attackPlay.id,
    attackFamily: attackPlay.family,
    plannedSite,
    fakeSite,
    defensePlayId: defensePlay.id,
    defenseFamily: defensePlay.family,
    defenseStack: defensePlay.stack,
    attackMilestones: new Set(),
    defenseMilestones: new Set(),
    tradedKills: 0,
    ctCleanRotates: 0,
    ctPairHolds: 0,
  };
}

export function noteAttackMilestone(
  state: LivePlaybookExecutionState,
  milestone:
    | 'site_entry'
    | 'mid_clear'
    | 'mid_split_joined'
    | 'fake_sold'
    | 'fake_response'
    | 'execute_utility'
    | 'execute_breach'
    | 'traded_entry'
    | 'multi_lane_spread'
    | 'smart_rotate',
  elapsed: number,
): void {
  state.attackMilestones.add(milestone);
  if (milestone === 'site_entry' && state.firstSiteEntryAt === undefined) state.firstSiteEntryAt = elapsed;
  if (milestone === 'fake_sold' && state.fakeSoldAt === undefined) state.fakeSoldAt = elapsed;
  if (milestone === 'mid_clear' && state.midClearedAt === undefined) state.midClearedAt = elapsed;
  if (milestone === 'execute_breach' && state.executeReleasedAt === undefined) state.executeReleasedAt = elapsed;
  if (milestone === 'traded_entry') state.tradedKills++;
}

export function noteDefenseMilestone(
  state: LivePlaybookExecutionState,
  milestone:
    | 'both_sites_covered'
    | 'pair_crunch_space'
    | 'mid_info_gained'
    | 'clean_rotate'
    | 'stack_hold'
    | 'retake_cohesion',
): void {
  state.defenseMilestones.add(milestone);
  if (milestone === 'clean_rotate') state.ctCleanRotates++;
  if (milestone === 'pair_crunch_space' || milestone === 'stack_hold') state.ctPairHolds++;
}

export function evaluatePlaybookExecution(
  state: LivePlaybookExecutionState,
  side: 'attack' | 'defense',
  won: boolean,
  context: {
    planted: boolean;
    bombSite?: 'A' | 'B';
    roundSeconds: number;
    aliveAtEnd: number;
    defused?: boolean;
  },
): LivePlaybookExecutionEvaluation {
  const milestonesHit: string[] = [];
  if (side === 'attack') {
    const f = state.attackFamily;
    let score = 0.2;
    if (f === 'rush_a' || f === 'rush_b') {
      if (state.firstSiteEntryAt !== undefined && state.firstSiteEntryAt <= 26) {
        score += 0.25;
        milestonesHit.push('Fast entry pressure');
      }
      if (state.tradedKills > 0 || state.attackMilestones.has('execute_breach')) {
        score += 0.25;
        milestonesHit.push('Synchronized rush trade');
      }
      if (context.planted && context.bombSite === state.plannedSite) {
        score += 0.3;
        milestonesHit.push(`Planted on ${state.plannedSite}`);
      }
    } else if (f === 'split_a' || f === 'split_b') {
      if (state.attackMilestones.has('mid_clear') || state.attackMilestones.has('mid_split_joined')) {
        score += 0.3;
        milestonesHit.push('Mid split lane secured');
      }
      if (state.attackMilestones.has('execute_utility') || state.attackMilestones.has('execute_breach')) {
        score += 0.25;
        milestonesHit.push('Coordinated pinch execute');
      }
      if (context.planted) {
        score += 0.25;
        milestonesHit.push(`Converted ${context.bombSite ?? state.plannedSite} plant`);
      }
    } else if (f === 'fake_execute') {
      // P6: a fake is graded by the response it drew (a lawful rotation read) and its conversion, not by
      // utility thrown at the other site.
      if (state.attackMilestones.has('fake_response')) {
        score += 0.3;
        milestonesHit.push(`Fake on ${state.fakeSite ?? 'off-site'} drew a rotation`);
      }
      if (state.attackMilestones.has('smart_rotate') || state.attackMilestones.has('execute_breach')) {
        score += 0.25;
        milestonesHit.push('Pivoted into open defense');
      }
      if (context.planted) {
        score += 0.25;
        milestonesHit.push('Post-fake site plant');
      }
    } else if (f === 'mid_control') {
      if (state.attackMilestones.has('mid_clear')) {
        score += 0.35;
        milestonesHit.push('Claimed Mid control');
      }
      if (state.attackMilestones.has('mid_split_joined') || state.attackMilestones.has('execute_breach')) {
        score += 0.25;
        milestonesHit.push('Converted Mid pressure to site');
      }
      if (context.planted || won) {
        score += 0.2;
        milestonesHit.push('Closed off Mid advantage');
      }
    } else {
      // default_pick
      if (state.attackMilestones.has('multi_lane_spread') || state.attackMilestones.has('mid_clear')) {
        score += 0.25;
        milestonesHit.push('Multi-lane default presence');
      }
      if (state.tradedKills > 0 || state.attackMilestones.has('smart_rotate')) {
        score += 0.25;
        milestonesHit.push('Traded opening pick / adapted lane');
      }
      if (context.planted) {
        score += 0.3;
        milestonesHit.push('Converted default into plant');
      }
    }
    const fidelity = Math.max(0, Math.min(1, score));
    // Process only (owner, 2026-12-11): no extra term for a win; learning books count the outcome themselves.
    const bonus = Math.max(-0.25, Math.min(0.4, (fidelity - 0.5) * 0.55));
    const summary = milestonesHit.length
      ? `${f}: ${milestonesHit.join(', ')}`
      : `${f}: drifted without hitting primary playbook timings`;
    return { playId: state.attackPlayId, family: f, fidelity, milestonesHit, summary, bonus };
  }

  const d = state.defenseFamily;
  let score = 0.22;
  if (d === 'aggressive_banana' || d === 'mid_push') {
    if (state.defenseMilestones.has('pair_crunch_space') || state.defenseMilestones.has('mid_info_gained')) {
      score += 0.32;
      milestonesHit.push(d === 'mid_push' ? 'Early Mid info/control' : 'Early lane crunch with partner');
    }
    if (state.defenseMilestones.has('clean_rotate') || context.aliveAtEnd >= 2) {
      score += 0.24;
      milestonesHit.push('Survived/rotated cleanly off info');
    }
  } else if (d === 'stack_a' || d === 'stack_b') {
    if (state.defenseMilestones.has('stack_hold')) {
      score += 0.3;
      milestonesHit.push(`Held ${state.defenseStack ?? 'site'} stack crossfire`);
    }
    if (state.defenseMilestones.has('clean_rotate') || state.defenseMilestones.has('retake_cohesion')) {
      score += 0.26;
      milestonesHit.push('Coordinated gamble pivot / retake');
    }
  } else if (d === 'retake_setup') {
    if (state.defenseMilestones.has('retake_cohesion') || context.defused) {
      score += 0.32;
      milestonesHit.push('Coordinated retake & kit defuse');
    }
    if (state.defenseMilestones.has('clean_rotate')) {
      score += 0.24;
      milestonesHit.push('Fast connector/late rotate');
    }
  } else {
    // standard
    if (state.defenseMilestones.has('both_sites_covered')) {
      score += 0.28;
      milestonesHit.push('Maintained twin-site anchor coverage');
    }
    if (state.defenseMilestones.has('clean_rotate') || state.defenseMilestones.has('retake_cohesion')) {
      score += 0.28;
      milestonesHit.push('Disciplined info rotate / trade');
    }
  }
  if (won && (!context.planted || context.defused)) {
    score += 0.22;
    milestonesHit.push(context.defused ? 'Closed round with defuse' : 'Stopped plant cleanly');
  }
  const fidelity = Math.max(0, Math.min(1, score));
  // Process only (owner, 2026-12-11): no extra term for a win; learning books count the outcome themselves.
  const bonus = Math.max(-0.25, Math.min(0.4, (fidelity - 0.5) * 0.55));
  const summary = milestonesHit.length
    ? `${d}: ${milestonesHit.join(', ')}`
    : `${d}: missed defensive cohesion checkpoints`;
  return { playId: state.defensePlayId, family: d, fidelity, milestonesHit, summary, bonus };
}
