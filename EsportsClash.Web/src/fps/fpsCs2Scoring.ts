/**
 * Real-CS2 Player Rating (HLTV 2.1/3.0-calibrated) & 7–11-Pillar Match Realism Scorecard.
 *
 * Target bands are grounded in:
 * 1) Parsed Tier-1 CS2 pro demo: PARIVISION vs. FlyQuest (de_inferno, 30 rounds,
 *    C:\Users\User\Documents\Code Projects\cs2-demo-analysis\demos\match.dem)
 * 2) Published Tier-1 CS2 LAN multi-match distributions (HLTV Rating 2.1/3.0 & Leetify/Scope.gg).
 *
 * Pure measurement & scoring — never overrides or gates agent decisions.
 */

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const round1 = (v: number): number => Math.round(v * 10) / 10;
const round2 = (v: number): number => Math.round(v * 100) / 100;

export type Cs2Grade = 'S' | 'A' | 'B' | 'C' | 'D';

export function cs2GradeFromScore(score: number): Cs2Grade {
  if (score >= 86) return 'S';
  if (score >= 76) return 'A';
  if (score >= 64) return 'B';
  if (score >= 50) return 'C';
  return 'D';
}

/**
 * Smooth band score (0..100): 100 inside [idealMin, idealMax], linear decay to 0 at [outerMin, outerMax].
 */
export function cs2BandScore(
  value: number,
  idealMin: number,
  idealMax: number,
  outerMin: number,
  outerMax: number,
): number {
  if (!Number.isFinite(value)) return 0;
  if (value >= idealMin && value <= idealMax) return 100;
  if (value < idealMin) {
    if (idealMin <= outerMin) return 0;
    return clamp(((value - outerMin) / (idealMin - outerMin)) * 100, 0, 100);
  }
  if (outerMax <= idealMax) return 0;
  return clamp(((outerMax - value) / (outerMax - idealMax)) * 100, 0, 100);
}

export interface Cs2PlayerRatingInput {
  rounds: number;
  kills: number;
  deaths: number;
  assists: number;
  damage: number;
  kastRounds: number;
  openingKills?: number;
  tradeKills?: number;
  tradedDeaths?: number;
  multiKillRounds?: number;
  clutchesWon?: number;
  flashAssists?: number;
  utilityDamage?: number;
  plants?: number;
  defuses?: number;
  /** Rounds survived in a lost round (discounted per HLTV 2.1/3.0 anti-save-farming adjustment). */
  savedLostRounds?: number;
}

export interface Cs2PlayerRatingBreakdown {
  /** HLTV 2.1/3.0-style rating anchored at 1.00 = Tier-1 CS2 pro average. */
  rating: number;
  /** 0..100 normalized score for UI/evaluator compatibility. */
  score100: number;
  grade: Cs2Grade;
  kpr: number;
  dpr: number;
  adr: number;
  kastPct: number;
  impact: number;
  utilAdr: number;
  subRatings: {
    kill: number;
    survival: number;
    damage: number;
    kast: number;
    impact: number;
  };
}

/**
 * Computes an HLTV 2.1/3.0-calibrated CS2 player rating anchored at 1.00 for a Tier-1 pro average
 * (KPR ~0.68, DPR ~0.67, ADR ~78, KAST ~70%, Impact ~1.00).
 */
export function computeCs2PlayerRating(input: Cs2PlayerRatingInput): Cs2PlayerRatingBreakdown {
  const r = Math.max(1, input.rounds);
  const kpr = input.kills / r;
  const dpr = input.deaths / r;
  const apr = input.assists / r;
  const adr = input.damage / r;
  const kastPct = clamp((input.kastRounds / r) * 100, 0, 100);
  const utilAdr = (input.utilityDamage ?? 0) / r;

  // HLTV 2.1/3.0 survival adjustment: surviving a lost save round counts less than winning alive.
  const saveFarmDiscount = ((input.savedLostRounds ?? 0) / r) * 0.28;
  const effectiveDpr = clamp(dpr + saveFarmDiscount, 0, 1.25);

  const openingShare = (input.openingKills ?? 0) / r;
  const multiShare = (input.multiKillRounds ?? 0) / r;
  const tradeShare = (input.tradeKills ?? 0) / r;
  const clutchShare = (input.clutchesWon ?? 0) / r;
  const flashAssistShare = (input.flashAssists ?? 0) / r;
  const objShare = ((input.plants ?? 0) + (input.defuses ?? 0)) / r;

  // Impact sub-rating centered around 1.00 for an average pro rifler (~0.68 KPR, 0.16 APR, ~0.10 openers, ~0.15 multi-kills).
  const impact = clamp(
    1.45 * kpr +
      0.38 * apr +
      0.42 * openingShare +
      0.48 * multiShare +
      0.26 * tradeShare +
      0.65 * clutchShare +
      0.28 * flashAssistShare +
      0.2 * objShare -
      0.16,
    0.1,
    2.6,
  );

  // Calibrated regression anchored so (KAST=70, KPR=0.68, DPR=0.67, Impact=1.00, ADR=78) -> 1.00.
  const rawRating =
    0.0073 * kastPct +
    0.3591 * kpr -
    0.5329 * effectiveDpr +
    0.2372 * impact +
    0.0032 * adr +
    0.115;
  const rating = round2(clamp(rawRating, 0.1, 2.5));

  const subRatings = {
    kill: round2(clamp(kpr / 0.68, 0, 2.2)),
    survival: round2(clamp(1 + (1 - effectiveDpr - 0.33) * 1.45, 0.25, 1.75)),
    damage: round2(clamp(adr / 78, 0, 2.2)),
    kast: round2(clamp(kastPct / 70, 0.2, 1.5)),
    impact: round2(impact),
  };

  // Map 0.50..1.45 rating smoothly onto 35..100 for 0-100 evaluator compatibility (1.00 -> 72).
  const score100 = Math.round(clamp(72 + (rating - 1.0) * 62, 15, 100));

  return {
    rating,
    score100,
    grade: cs2GradeFromScore(score100),
    kpr: round2(kpr),
    dpr: round2(dpr),
    adr: round1(adr),
    kastPct: round1(kastPct),
    impact: round2(impact),
    utilAdr: round1(utilAdr),
    subRatings,
  };
}

/** Real-CS2 reference benchmarks used by the 7-pillar Match Realism Scorecard. */
export const CS2_PRO_BENCHMARKS = {
  source: 'PARIVISION vs. FlyQuest de_inferno pro demo (30 rds) + HLTV 2.1/3.0 & Leetify Tier-1 CS2 LAN',
  tWinPct: { ideal: [42, 56], outer: [25, 72], proRef: '46–50% LAN (36.7% Inferno demo)' },
  plantRatePct: { ideal: [45, 70], outer: [20, 90], proRef: '56.7% demo' },
  avgRoundSeconds: { ideal: [50, 88], outer: [25, 115], proRef: '~70 s demo' },
  postPlantTWinPct: { ideal: [54, 68], outer: [30, 88], proRef: '64.7% demo / 55–65% LAN' },
  detonationShareOfPlantsPct: { ideal: [15, 55], outer: [0, 85], proRef: '47.1% demo' },
  manDownCtDefusePct: { ideal: [0, 15], outer: [0, 65], proRef: '0% demo (0/10)' },
  carrierMedAllyDistM: { ideal: [3.5, 6.2], outer: [1.5, 12], proRef: '4.97 m demo' },
  carrierIsolatedDeathRatePct: { ideal: [0, 22], outer: [0, 75], proRef: '0% demo' },
  tTradedPct: { ideal: [19, 32], outer: [6, 48], proRef: '26.9% demo / 20–27% LAN' },
  ctTradedPct: { ideal: [16, 28], outer: [4, 45], proRef: '20.8% demo / 20–27% LAN' },
  avgPlayerKastPct: { ideal: [66, 76], outer: [48, 90], proRef: '68–74% HLTV LAN' },
  ctEmpty4PlusOnPlantPct: { ideal: [0, 5], outer: [0, 45], proRef: '0% demo' },
  ctRetakeTrickleRatePct: { ideal: [0, 22], outer: [0, 70], proRef: 'Coordinated retakes' },
  ctPostPlantSavePct: { ideal: [14, 35], outer: [0, 62], proRef: '29.4% demo (5/17)' },
  evenOrUpCtSavePct: { ideal: [0, 5], outer: [0, 35], proRef: '0% demo' },
  avgPlayerAdr: { ideal: [70, 92], outer: [45, 120], proRef: '76–82 LAN (92.3 demo)' },
  killsPerRound: { ideal: [5.8, 7.6], outer: [3.5, 9.2], proRef: '6.3 demo / 6.8–7.4 LAN' },
  staresPer100Engagements: { ideal: [0, 1.0], outer: [0, 5.5], proRef: '~0 pro' },
  timeToFirstDamageP50Ms: { ideal: [260, 520], outer: [120, 950], proRef: '260–500 ms Leetify' },
  whiffRatePct: { ideal: [0, 2.5], outer: [0, 8.0], proRef: '<2% pro' },
  hsKillPct: { ideal: [36, 56], outer: [15, 75], proRef: '44.4% demo / 42–52% LAN' },
  counterStrafePct: { ideal: [70, 95], outer: [35, 100], proRef: '80–95% Leetify' },
  smokeAchievedPct: { ideal: [72, 100], outer: [35, 100], proRef: 'High vision denial' },
  incendiaryAchievedPct: { ideal: [80, 100], outer: [40, 100], proRef: 'High area denial' },
  flashAchievedPct: { ideal: [28, 100], outer: [5, 100], proRef: '~35–50% effective' },
  teamFlashPct: { ideal: [0, 2], outer: [0, 18], proRef: '~0% pro' },
  heAchievedPct: { ideal: [30, 100], outer: [0, 100], proRef: 'High-EV damage/smoke-clear' },
  utilAdrPerPlayer: { ideal: [5, 18], outer: [0.5, 32], proRef: '8.9 demo / 12–18 LAN' },
  utilityThrownPerRound: { ideal: [7, 18], outer: [1.5, 32], proRef: '~10–16 purposeful throws/rd LAN' },
  ctFarRetakeSprintPct: { ideal: [82, 95], outer: [55, 100], proRef: '87.8% demo' },
  ctFarRetakeKnifePct: { ideal: [16, 36], outer: [0, 75], proRef: '22.9% demo' },
  blockedMovePct: { ideal: [0, 6], outer: [0, 22], proRef: '<6% blocked movement ticks (fluid traffic)' },
  goalReversalsPerRound: { ideal: [0, 24], outer: [0, 110], proRef: 'Decisive routes without goal churn' },
  stuckEpisodes: { ideal: [0, 0], outer: [0, 6], proRef: '0' },
  teamKills: { ideal: [0, 0], outer: [0, 4], proRef: '0' },
  postRoundKills: { ideal: [0, 1], outer: [0, 6], proRef: '0' },
  stepMsP50: { ideal: [0, 1.5], outer: [0, 6.0], proRef: '<1.5 ms engine budget' },
  sameLaneClusteringPct: { ideal: [0, 8], outer: [0, 30], proRef: '<8% non-trading same-lane stacking' },
  quietTripleRatePct: { ideal: [0, 0.5], outer: [0, 8], proRef: '~0% quiet triple stacking' },
  meanMapSpreadZones: { ideal: [2.3, 4.1], outer: [1.2, 4.9], proRef: '2.5–3.8 occupied callouts per alive side' },
  tacticalOptionDiversity: { ideal: [14, 45], outer: [3, 80], proRef: 'Wide multi-play map consideration per side' },
  forecastAnticipationPct: { ideal: [20, 65], outer: [0, 95], proRef: 'Lawful route-forecast & proactive anticipation' },
  macroVarietyCount: { ideal: [6, 11], outer: [2, 11], proRef: 'Multi-option IGL calls (exec/split/rotate/probe/retake/save)' },
  ctRotationResponsePct: { ideal: [40, 90], outer: [5, 100], proRef: 'Off-site CTs start moving within ~5 s of a site hit' },
  ctStaleCallLockPct: { ideal: [0, 3], outer: [0, 25], proRef: 'CT calls follow the newest evidence, never a site the Ts left' },
  ctEarlyMapPresencePct: { ideal: [18, 45], outer: [3, 75], proRef: '1–2 CTs contest Mid/forward lanes in the first 25 s' },
  manDownIsolatedDeathPct: { ideal: [0, 40], outer: [0, 90], proRef: 'Man-down Ts group for trades instead of dying alone' },
  manDownLostRoundSavePct: { ideal: [20, 60], outer: [0, 95], proRef: 'Ts keep weapons in hopeless man-down rounds (estimate; not in the parsed demo)' },
  fidelityRifling: { ideal: [0.3, 0.85], outer: [-0.2, 1], proRef: 'Rifling ranks rifle HS% and time to damage' },
  fidelitySniping: { ideal: [0.3, 0.85], outer: [-0.2, 1], proRef: 'Sniping ranks sniper hit rate' },
  fidelityEntry: { ideal: [0.3, 0.85], outer: [-0.2, 1], proRef: 'Entry ranks opening-duel win rate' },
  fidelityUtility: { ideal: [0.3, 0.85], outer: [-0.2, 1], proRef: 'Utility ranks grenade success and impact' },
  fidelityPositioning: { ideal: [0.3, 0.85], outer: [-0.2, 1], proRef: 'Positioning ranks survival and KAST' },
  executeUtilityPct: { ideal: [60, 100], outer: [15, 100], proRef: 'Executes land 2+ smokes/flashes/mollies before the first entry (estimate)' },
  flashToEntryMs: { ideal: [0, 900], outer: [0, 3000], proRef: 'The entry follows its flash within a second (estimate)' },
  entrySpreadSec: { ideal: [0.4, 3.5], outer: [0, 9], proRef: 'The first three attackers hit the site within ~1–3 s (estimate)' },
  executeToPlantPct: { ideal: [50, 85], outer: [15, 100], proRef: 'Committed executes usually reach a plant (estimate)' },
  playbookFidelityPct: { ideal: [55, 100], outer: [15, 100], proRef: 'The chosen play is carried out, milestones hit' },
  ctRetakeUtilityPct: { ideal: [50, 100], outer: [10, 100], proRef: 'Retakes open with utility on the site (estimate)' },
  takeCoordinationPct: { ideal: [50, 100], outer: [0, 100], proRef: 'Supported, synchronized site takes (design target)' },
  retakeCoordinationPct: { ideal: [45, 100], outer: [0, 100], proRef: 'Supported, synchronized site retakes (design target)' },
  takeMultiEntryPct: { ideal: [25, 100], outer: [0, 100], proRef: 'Site takes use distinct entrances where available (design target)' },
  retakeMultiEntryPct: { ideal: [20, 100], outer: [0, 100], proRef: 'Site retakes use distinct entrances where available (design target)' },
  takeRouteVarietyPct: { ideal: [35, 100], outer: [0, 100], proRef: 'Same-site takes use different entrance combinations across rounds (design target)' },
  retakeRouteVarietyPct: { ideal: [35, 100], outer: [0, 100], proRef: 'Same-site retakes use different entrance combinations across rounds (design target)' },
  earlyUtilityImpactPct: { ideal: [50, 100], outer: [0, 100], proRef: 'Opening grenades achieve a measurable effect (design target)' },
  earlyTProtectedSmokePct: { ideal: [35, 100], outer: [0, 100], proRef: 'Attacker opening smokes protect observed advances (design target)' },
  earlyCtDelaySmokePct: { ideal: [30, 100], outer: [0, 100], proRef: 'Defender opening smokes stall observed pushes (design target)' },
  earlyContestedSpaceHoldPct: { ideal: [50, 100], outer: [0, 100], proRef: 'Contested opening zones are secured and held (design target)' },
} as const;

export interface Cs2MatchRealismInput {
  tWinPct: number;
  plantRatePct: number;
  avgRoundSeconds: number;
  postPlantTWinPct: number;
  detonationShareOfPlantsPct: number;
  manDownCtDefusePct: number;
  carrierMedAllyDistM: number;
  carrierIsolatedDeathRatePct: number;
  tTradedPct: number;
  ctTradedPct: number;
  avgPlayerKastPct: number;
  ctEmpty4PlusOnPlantPct: number;
  ctRetakeTrickleRatePct: number;
  ctPostPlantSavePct: number;
  evenOrUpCtSavePct: number;
  avgPlayerAdr: number;
  killsPerRound: number;
  staresPer100Engagements: number;
  timeToFirstDamageP50Ms: number;
  whiffRatePct: number;
  hsKillPct: number;
  counterStrafePct: number;
  smokeAchievedPct: number;
  incendiaryAchievedPct: number;
  flashAchievedPct: number;
  teamFlashPct: number;
  heAchievedPct: number;
  utilAdrPerPlayer: number;
  utilityThrownPerRound?: number;
  ctFarRetakeSprintPct: number;
  ctFarRetakeKnifePct: number;
  blockedMovePct?: number;
  goalReversalsPerRound?: number;
  stuckEpisodes: number;
  teamKills: number;
  postRoundKills: number;
  stepMsP50: number;
  sameLaneClusteringPct?: number;
  quietTripleRatePct?: number;
  meanMapSpreadZones?: number;
  tacticalOptionDiversity?: number;
  forecastAnticipationPct?: number;
  macroVarietyCount?: number;
  /** Adaptation & Map Awareness pillar (optional). */
  ctRotationResponsePct?: number;
  ctStaleCallLockPct?: number;
  ctEarlyMapPresencePct?: number;
  manDownIsolatedDeathPct?: number;
  manDownLostRoundSavePct?: number;
  /** Player Identity Fidelity pillar (optional): Spearman rank correlation of each attribute with its stat. */
  fidelityRifling?: number;
  fidelitySniping?: number;
  fidelityEntry?: number;
  fidelityUtility?: number;
  fidelityPositioning?: number;
  /** Team Execution & Set Pieces pillar (optional). */
  executeUtilityPct?: number;
  flashToEntryMs?: number;
  entrySpreadSec?: number;
  executeToPlantPct?: number;
  playbookFidelityPct?: number;
  ctRetakeUtilityPct?: number;
  takeCoordinationPct?: number;
  retakeCoordinationPct?: number;
  takeMultiEntryPct?: number;
  retakeMultiEntryPct?: number;
  takeRouteVarietyPct?: number;
  retakeRouteVarietyPct?: number;
  earlyUtilityImpactPct?: number;
  earlyTProtectedSmokePct?: number;
  earlyCtDelaySmokePct?: number;
  earlyContestedSpaceHoldPct?: number;
}

/** Spearman rank correlation over finite pairs (average ranks for ties); NaN below `minPairs`. */
export function cs2SpearmanRho(xs: readonly number[], ys: readonly number[], minPairs = 6): number {
  const pairs: [number, number][] = [];
  for (let i = 0; i < Math.min(xs.length, ys.length); i++) {
    if (Number.isFinite(xs[i]) && Number.isFinite(ys[i])) pairs.push([xs[i], ys[i]]);
  }
  if (pairs.length < minPairs) return NaN;
  const ranks = (values: number[]): number[] => {
    const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
    const out = new Array<number>(values.length);
    for (let k = 0; k < order.length; ) {
      let j = k;
      while (j + 1 < order.length && order[j + 1][0] === order[k][0]) j++;
      for (let t = k; t <= j; t++) out[order[t][1]] = (k + j) / 2;
      k = j + 1;
    }
    return out;
  };
  const rx = ranks(pairs.map(p => p[0])), ry = ranks(pairs.map(p => p[1]));
  const n = pairs.length, mx = rx.reduce((s, v) => s + v, 0) / n, my = ry.reduce((s, v) => s + v, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    num += (rx[i] - mx) * (ry[i] - my);
    dx += (rx[i] - mx) ** 2;
    dy += (ry[i] - my) ** 2;
  }
  return dx > 0 && dy > 0 ? num / Math.sqrt(dx * dy) : 0;
}

export interface Cs2MetricScore {
  key: keyof Cs2MatchRealismInput;
  value: number;
  score: number;
  ideal: readonly [number, number];
  proRef: string;
}

export interface Cs2PillarScore {
  id: string;
  label: string;
  weight: number;
  score: number;
  metrics: Cs2MetricScore[];
}

export interface Cs2MatchRealismScorecard {
  overall: number;
  grade: Cs2Grade;
  pillars: Cs2PillarScore[];
  weakestMetrics: Cs2MetricScore[];
}

const scoreMetric = (
  key: keyof Cs2MatchRealismInput,
  value: number,
): Cs2MetricScore => {
  const b = CS2_PRO_BENCHMARKS[key];
  return {
    key,
    value: round1(value),
    score: Math.round(cs2BandScore(value, b.ideal[0], b.ideal[1], b.outer[0], b.outer[1])),
    ideal: b.ideal,
    proRef: b.proRef,
  };
};

const avgMetrics = (items: readonly Cs2MetricScore[]): number =>
  items.length ? Math.round((items.reduce((s, m) => s + m.score, 0) / items.length) * 10) / 10 : 0;

/**
 * Scores a live match sample (0..100) across 7 core real-CS2 pillars — expanding to 8 pillars
 * (adding Tactical Thinking, Spacing & Macro plus traffic/utility-usage metrics), then to
 * Adaptation & Map Awareness, Player Identity Fidelity and Team Execution & Set Pieces whenever those
 * optional measurements are provided — and flags the lowest-scoring metrics as polish targets.
 */
export function scoreCs2MatchRealism(m: Cs2MatchRealismInput): Cs2MatchRealismScorecard {
  const present = (keys: readonly (keyof Cs2MatchRealismInput)[]): (keyof Cs2MatchRealismInput)[] =>
    keys.filter(k => m[k] !== undefined);
  const makePillar = (
    id: string,
    label: string,
    weight: number,
    keys: readonly (keyof Cs2MatchRealismInput)[],
  ): Cs2PillarScore => {
    const metrics = present(keys).map(k => scoreMetric(k, m[k]!));
    return { id, label, weight, score: avgMetrics(metrics), metrics };
  };

  const tacticalKeys = present([
    'sameLaneClusteringPct',
    'quietTripleRatePct',
    'meanMapSpreadZones',
    'tacticalOptionDiversity',
    'forecastAnticipationPct',
    'macroVarietyCount',
  ]);
  const hasTactical = tacticalKeys.length > 0;
  const hasTraffic = m.blockedMovePct !== undefined || m.goalReversalsPerRound !== undefined;
  const executionKeys = present([
    'executeUtilityPct',
    'flashToEntryMs',
    'entrySpreadSec',
    'executeToPlantPct',
    'playbookFidelityPct',
    'ctRetakeUtilityPct',
    'takeCoordinationPct',
    'retakeCoordinationPct',
    'takeMultiEntryPct',
    'retakeMultiEntryPct',
    'takeRouteVarietyPct',
    'retakeRouteVarietyPct',
    'earlyUtilityImpactPct',
    'earlyTProtectedSmokePct',
    'earlyCtDelaySmokePct',
    'earlyContestedSpaceHoldPct',
  ]);
  const setPieceWeightTransfer = executionKeys.length ? 0.06 : 0;

  const pillars: Cs2PillarScore[] = [
    makePillar('balance', 'Side & Round Balance', hasTactical ? 0.12 : 0.15, [
      'tWinPct',
      'plantRatePct',
      'avgRoundSeconds',
    ]),
    makePillar('objectives', 'Post-Plant & Objectives', hasTactical ? 0.12 : 0.15, [
      'postPlantTWinPct',
      'detonationShareOfPlantsPct',
      'manDownCtDefusePct',
      'carrierMedAllyDistM',
      'carrierIsolatedDeathRatePct',
    ]),
    makePillar('cohesion', 'Trading, KAST & Cohesion', hasTactical ? 0.13 : 0.15, [
      'tTradedPct',
      'ctTradedPct',
      'avgPlayerKastPct',
      'ctEmpty4PlusOnPlantPct',
      'ctRetakeTrickleRatePct',
    ]),
    makePillar('economy', 'Economy & Retake/Save EV', hasTactical ? 0.11 : 0.15, [
      'ctPostPlantSavePct',
      'evenOrUpCtSavePct',
      'avgPlayerAdr',
      'killsPerRound',
    ]),
    makePillar('gunplay', 'Gunplay & Engagements', (hasTactical ? 0.13 : 0.15) - setPieceWeightTransfer, [
      'staresPer100Engagements',
      'timeToFirstDamageP50Ms',
      'whiffRatePct',
      'hsKillPct',
      'counterStrafePct',
    ]),
    makePillar('utility', 'Utility Usage, Impact & Safety', hasTactical ? 0.13 : 0.15, [
      'smokeAchievedPct',
      'incendiaryAchievedPct',
      'flashAchievedPct',
      'teamFlashPct',
      'heAchievedPct',
      'utilAdrPerPlayer',
      'utilityThrownPerRound',
    ]),
    makePillar(
      'stability',
      hasTraffic ? 'Movement, Traffic & Stability' : 'Movement, Pace & Stability',
      (hasTactical ? 0.13 : 0.1) + (executionKeys.length ? 0.04 : 0),
      [
        'ctFarRetakeSprintPct',
        'ctFarRetakeKnifePct',
        'blockedMovePct',
        'goalReversalsPerRound',
        'stuckEpisodes',
        'teamKills',
        'postRoundKills',
        'stepMsP50',
      ],
    ),
  ];
  if (hasTactical) {
    pillars.push(makePillar('tactical', 'Tactical Thinking, Spacing & Macro', 0.13, tacticalKeys));
  }
  // Optional pillars 9 and 10 sit after the core pillars to preserve their indices.
  const adaptationKeys = present([
    'ctRotationResponsePct',
    'ctStaleCallLockPct',
    'ctEarlyMapPresencePct',
    'manDownIsolatedDeathPct',
    'manDownLostRoundSavePct',
  ]);
  if (adaptationKeys.length) {
    pillars.push(makePillar('adaptation', 'Adaptation & Map Awareness', 0.13, adaptationKeys));
  }
  const identityKeys = present([
    'fidelityRifling',
    'fidelitySniping',
    'fidelityEntry',
    'fidelityUtility',
    'fidelityPositioning',
  ]).filter(k => Number.isFinite(m[k]));
  if (identityKeys.length) {
    pillars.push(makePillar('identity', 'Player Identity Fidelity', 0.12, identityKeys));
  }
  if (executionKeys.length) {
    pillars.push(makePillar('execution', 'Team Execution & Set Pieces', 0.12 + setPieceWeightTransfer, executionKeys));
  }

  const totalWeight = pillars.reduce((s, p) => s + p.weight, 0) || 1;
  const overall = round1(pillars.reduce((s, p) => s + p.score * p.weight, 0) / totalWeight);
  const weakestMetrics = pillars
    .flatMap(p => p.metrics)
    .sort((a, b) => a.score - b.score || a.key.localeCompare(b.key))
    .slice(0, 8);

  return {
    overall,
    grade: cs2GradeFromScore(overall),
    pillars,
    weakestMetrics,
  };
}
