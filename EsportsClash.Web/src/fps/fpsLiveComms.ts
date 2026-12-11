import type { FpsTeamId } from './fpsTypes.ts';
import type { LiveAttackPlay, LiveDefensePlay } from './fpsLivePlays.ts';
import type { LivePlayerProReview } from './fpsLiveProEvaluator.ts';
import type { LivePlaybookExecutionEvaluation } from './fpsLivePlaybookExecution.ts';
import { formatProCoachingCue } from './fpsLiveProEvaluator.ts';
import { FLASH_USEFUL_RANGE } from './fpsLiveSimHelpers.ts';
import { FPS_IDENTITY_BALANCE } from './fpsIdentity.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';

export interface LiveCommsState {
  round: number;
  huddleStage: Record<FpsTeamId, number>;
  huddleIglMsgId: Partial<Record<FpsTeamId, number>>;
  huddleResponderId: Partial<Record<FpsTeamId, string>>;
  lastConversationAt: Record<FpsTeamId, number>;
  proposalAt: Record<FpsTeamId, number>;
  pendingPivotSite: Partial<Record<FpsTeamId, { site: 'A' | 'B'; until: number; proposerId: string }>>;
  postReviewEmitted: Set<FpsTeamId>;
}

export function createLiveCommsState(): LiveCommsState {
  return {
    round: 1,
    huddleStage: { blue: 0, red: 0 },
    huddleIglMsgId: {},
    huddleResponderId: {},
    lastConversationAt: { blue: -100, red: -100 },
    proposalAt: { blue: -100, red: -100 },
    pendingPivotSite: {},
    postReviewEmitted: new Set(),
  };
}

export function resetLiveCommsRound(state: LiveCommsState, round: number): void {
  state.round = round;
  state.huddleStage = { blue: 0, red: 0 };
  state.huddleIglMsgId = {};
  state.huddleResponderId = {};
  state.lastConversationAt = { blue: -100, red: -100 };
  state.proposalAt = { blue: -100, red: -100 };
  state.pendingPivotSite = {};
  state.postReviewEmitted.clear();
}

export interface LiveCommsActorSummary {
  id: string;
  name: string;
  team: FpsTeamId;
  attacking: boolean;
  duty: string;
  role: string;
  hp: number;
  flash: number;
  smoke: number;
  bomb: boolean;
  callout: string;
  /** Map-derived current area; a quiet-lane report requires its scout to be there. */
  area?:'A'|'B'|'Mid';
  x: number;
  z: number;
}

export interface LiveCommsMessage {
  team: FpsTeamId;
  actorId: string;
  message: string;
  replyToName?: string;
  intentTag: 'huddle' | 'proposal' | 'response' | 'utility_sync' | 'trade_sync' | 'review';
}

export function buildFreezeHuddleTurn(ctx: {
  state: LiveCommsState;
  team: FpsTeamId;
  freezeRemaining: number;
  allies: readonly LiveCommsActorSummary[];
  attacking: boolean;
  site: 'A' | 'B';
  attackPlay: LiveAttackPlay;
  defensePlay: LiveDefensePlay;
  prevReviews: readonly LivePlayerProReview[];
  lastReportId?: { id: number; name: string };
}): LiveCommsMessage | undefined {
  const { state, team, freezeRemaining, allies, attacking, site, attackPlay, defensePlay, prevReviews } = ctx;
  const stage = state.huddleStage[team];
  if (allies.length < 2) return undefined;
  const igl = allies.find((a) => a.role === 'caller') ?? allies[0];
  const mate =
    allies.find((a) => a.id !== igl.id && (a.duty === 'support' || a.duty === 'entry' || a.duty === 'lurker' || a.duty === 'anchor')) ??
    allies.find((a) => a.id !== igl.id);
  if (!igl || !mate) return undefined;

  if (stage === 0 && freezeRemaining <= 9.6) {
    state.huddleStage[team] = 1;
    const cue = formatProCoachingCue(prevReviews, team);
    const playLine = attacking
      ? `Ideal look is ${attackPlay.name}${attackPlay.site === 'any' ? ` (${site} lean)` : ''}`
      : `Opening ${defensePlay.name} setup`;
    const msg = cue
      ? `${playLine} — read what gives us space and play freely. ${cue}`
      : `${playLine} — let's fight together cleanly and adapt off contact. Thoughts?`;
    return { team, actorId: igl.id, message: msg, intentTag: 'huddle' };
  }

  if (stage === 1 && freezeRemaining <= 6.8) {
    state.huddleStage[team] = 2;
    state.huddleResponderId[team] = mate.id;
    let reply: string;
    if (attacking) {
      if (mate.smoke > 0 && (attackPlay.family === 'split_a' || attackPlay.family === 'split_b' || attackPlay.family === 'mid_control')) {
        reply = `Copy ${igl.name} — I have smokes up to take Mid cleanly so we can pinch ${site}.`;
      } else if (mate.duty === 'lurker') {
        const off = site === 'A' ? 'B' : 'A';
        reply = `Got it — I'll condition ${off} early and call any CT rotates.`;
      } else if (mate.flash > 0) {
        reply = `Ready ${igl.name}, call when we walk out and I'll pop-flash the choke.`;
      } else {
        reply = `Sounds good — I'll pair with first contact and keep our trade distance tight.`;
      }
    } else {
      if (defensePlay.midPushPair || defensePlay.aggressivePair) {
        reply = `Copy — we'll crunch early for info with trade support, won't force solo duels.`;
      } else if (mate.duty === 'anchor') {
        reply = `I'll anchor my site cleanly and call numbers right away if they hit.`;
      } else {
        reply = `Roger ${igl.name} — ready to help early or rotate fast once we read their hit.`;
      }
    }
    return { team, actorId: mate.id, message: reply, replyToName: igl.name, intentTag: 'huddle' };
  }

  if (stage === 2 && freezeRemaining <= 3.6) {
    state.huddleStage[team] = 3;
    const third = allies.find((a) => a.id !== igl.id && a.id !== mate.id) ?? igl;
    const responderName = allies.find((a) => a.id === state.huddleResponderId[team])?.name ?? mate.name;
    const msg =
      third.id === igl.id
        ? `Good comms — play your reads cleanly, take head-level fights and adjust together.`
        : `On board with ${igl.name}'s call — I'll trade off ${mate.name} out of the gate.`;
    return {
      team,
      actorId: third.id,
      message: msg,
      replyToName: third.id === igl.id ? responderName : igl.name,
      intentTag: 'huddle',
    };
  }

  return undefined;
}

export interface LiveMidRoundCommsDecision {
  messages: LiveCommsMessage[];
  pivotNudgeSite?: 'A' | 'B';
  flashHelperId?: string;
  flashTargetPoint?: FpsPoint;
  syncPartnerId?: string;
}

export function evaluateMidRoundComms(ctx: {
  state: LiveCommsState;
  now: number;
  liveElapsed: number;
  remaining: number;
  team: FpsTeamId;
  attacking: boolean;
  site: 'A' | 'B';
  planted: boolean;
  allies: readonly LiveCommsActorSummary[];
  assessment: Record<'A' | 'B' | 'Mid', { identified: number; confirmed: number; strength: number; point?: FpsPoint }>;
  clearedLanes: ReadonlySet<'A' | 'B' | 'Mid'>;
  forecast?: Partial<Record<'A' | 'B' | 'Mid', number>>;
  orderMode: string;
  random: () => number;
}): LiveMidRoundCommsDecision {
  const { state, now, liveElapsed, remaining, team, attacking, site, planted, allies, assessment, clearedLanes, orderMode, random } = ctx;
  const empty: LiveMidRoundCommsDecision = { messages: [] };
  if (planted || liveElapsed < 10 || allies.length < 2) return empty;
  if (now - state.lastConversationAt[team] < 5.5) return empty;

  const igl = allies.find((a) => a.role === 'caller') ?? allies[0];
  const alt: 'A' | 'B' = site === 'A' ? 'B' : 'A';

  // 1. Teammate proposes pivot when current site shows heavy resistance while opposite lane/site is quiet.
  if (
    attacking &&
    remaining > 28 &&
    orderMode !== 'rotate' &&
    assessment[site].confirmed >= 2 &&
    assessment[alt].strength < 0.3 &&
    now - state.proposalAt[team] >= 12
  ) {
    const proposer = allies.find((a) => a.id !== igl.id && (a.duty === 'lurker' || a.duty === 'support' || a.duty === 'entry')) ?? allies[1];
    if (proposer) {
      state.lastConversationAt[team] = now;
      state.proposalAt[team] = now;
      state.pendingPivotSite[team] = { site: alt, until: now + 9, proposerId: proposer.id };
      return {
        messages: [
          {
            team,
            actorId: proposer.id,
            message: `${site} feels stacked right now — ${alt} looks quiet, want to pivot?`,
            replyToName: igl.name,
            intentTag: 'proposal',
          },
          {
            team,
            actorId: igl.id,
            message: `Good call ${proposer.name} — probing ${alt} timing, stay connected so we can swing it!`,
            replyToName: proposer.name,
            intentTag: 'response',
          },
        ],
        pivotNudgeSite: alt,
      };
    }
  }

  // 2. Entry / point player requests a flash from a nearby support with flashes before taking space.
  const entry = allies.find((a) => !a.bomb && (a.duty === 'entry' || a.duty === 'trade'));
  if (entry && (orderMode === 'execute' || assessment[site].strength >= 0.4)) {
    const contactPt = assessment[site].point ?? assessment.Mid.point;
    // The best-placed flash carrier: reach to the contact within useful flash range, and nearness to the entry (P15).
    const reach = (a: LiveCommsActorSummary) => contactPt
      ? Math.exp(-Math.max(0, Math.hypot(a.x - contactPt.x, a.z - contactPt.z) - FLASH_USEFUL_RANGE * .6) / 6)
        * Math.exp(-Math.max(0, Math.hypot(a.x - entry.x, a.z - entry.z) - 8) / 10)
      : 0;
    const helper = allies.filter((a) => a.id !== entry.id && a.flash > 0).sort((a, b) => reach(b) - reach(a))[0];
    // Asking is a scored choice against staying quiet, drawn at the decision temperature; not a flat coin.
    const ask = helper ? (1.4 * reach(helper) * (.6 + .4 * Math.min(1, assessment[site].strength)) - .6) / FPS_IDENTITY_BALANCE.temperature : -Infinity;
    if (helper && contactPt && now - state.proposalAt[team] >= 9.5 && random() < 1 / (1 + Math.exp(-ask))) {
      state.lastConversationAt[team] = now;
      state.proposalAt[team] = now;
      return {
        messages: [
          {
            team,
            actorId: entry.id,
            message: `${helper.name}, give me a pop-flash toward ${entry.callout} — ready to swing.`,
            replyToName: helper.name,
            intentTag: 'utility_sync',
          },
          {
            team,
            actorId: helper.id,
            message: `Got you ${entry.name}, flashing off your angle — push right on the pop!`,
            replyToName: entry.name,
            intentTag: 'response',
          },
        ],
        flashHelperId: helper.id,
        flashTargetPoint: contactPt,
      };
    }
  }

  // 3. Quiet lane CT/T flank or space report + IGL coordination reply.
  if (now - state.proposalAt[team] >= 13 && (clearedLanes.has('Mid') || clearedLanes.has(alt))) {
    const quiet = (['Mid', alt] as const).filter(area => clearedLanes.has(area));
    const area = quiet.reduce((best, next) => (ctx.forecast?.[next] ?? 0) < (ctx.forecast?.[best] ?? 0) ? next : best);
    const crossing = (['A', 'B', 'Mid'] as const).reduce((best, next) =>
      (ctx.forecast?.[next] ?? 0) > (ctx.forecast?.[best] ?? 0) ? next : best);
    const crossingEvidence = ctx.forecast?.[crossing] ?? 0;
    const scout = allies.find((a) => a.id !== igl.id && a.area===area && (a.duty === 'lurker' || !a.bomb));
    if (scout) {
      state.lastConversationAt[team] = now;
      state.proposalAt[team] = now;
      const msg: LiveCommsMessage = {
        team,
        actorId: scout.id,
        message: attacking
          ? `${area} is quiet up here — I can hold timing or pinch with you guys.`
          : `No contact on the last check of ${area}. ${crossingEvidence > .2
            ? `Watch for a crossing near ${crossing}.` : 'I can cover the connector.'}`,
        replyToName: igl.name,
        intentTag: 'proposal',
      };
      const reply: LiveCommsMessage = {
        team,
        actorId: igl.id,
        message: attacking
          ? `Nice space ${scout.name} — keep that lane honest and hit with us.`
          : `Good info ${scout.name} — take safe space and fall back on two.`,
        replyToName: scout.name,
        intentTag: 'response',
      };
      return { messages: [msg, reply], syncPartnerId: scout.id };
    }
  }

  return empty;
}

export function buildPostRoundComms(ctx: {
  state: LiveCommsState;
  team: FpsTeamId;
  won: boolean;
  allies: readonly LiveCommsActorSummary[];
  execution: LivePlaybookExecutionEvaluation;
  reviews: readonly LivePlayerProReview[];
}): LiveCommsMessage[] {
  const { state, team, won, allies, execution, reviews } = ctx;
  if (state.postReviewEmitted.has(team) || allies.length < 2) return [];
  state.postReviewEmitted.add(team);
  const igl = allies.find((a) => a.role === 'caller') ?? allies[0];
  const mvp = [...reviews.filter((r) => r.team === team)].sort((a, b) => b.overall - a.overall)[0];
  const partner = allies.find((a) => a.id !== igl.id && a.id === mvp?.playerId) ?? allies.find((a) => a.id !== igl.id)!;

  if (execution.fidelity >= 0.7) {
    return [
      {
        team,
        actorId: igl.id,
        message: won
          ? `Well executed (${execution.summary}) — that's how we want to run it.`
          : `Good structure on that call (${execution.summary}); tighten our swings cleanly next round.`,
        intentTag: 'review',
      },
      ...(mvp
        ? [
            {
              team,
              actorId: partner.id,
              message: `${mvp.strengths[0] ?? 'Solid timings'} there — keep rolling next buy!`,
              replyToName: igl.name,
              intentTag: 'review' as const,
            },
          ]
        : []),
    ];
  }
  const cue = formatProCoachingCue(reviews, team);
  if (!cue) return [];
  return [
    {
      team,
      actorId: igl.id,
      message: `${cue}`,
      intentTag: 'review',
    },
  ];
}
