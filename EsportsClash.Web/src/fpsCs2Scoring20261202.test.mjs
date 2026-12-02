import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CS2_PRO_BENCHMARKS,
  computeCs2PlayerRating,
  cs2BandScore,
  scoreCs2MatchRealism,
} from './fps/fpsCs2Scoring.ts';
import {
  createProRoundTracker,
  evaluateProRound,
  recordProCrosshairSample,
  recordProShotSample,
} from './fps/fpsLiveProEvaluator.ts';
import { emptyLiveImpact } from './fps/fpsLiveImpact.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

test('computeCs2PlayerRating anchors Tier-1 pro average near 1.00 and ranks superstar vs. struggling support', () => {
  const proAvg = computeCs2PlayerRating({
    rounds: 24,
    kills: 16,
    deaths: 16,
    assists: 4,
    damage: 1872, // 78 ADR
    kastRounds: 17, // 70.8% KAST
    openingKills: 2,
    tradeKills: 3,
    multiKillRounds: 4,
    flashAssists: 2,
    utilityDamage: 240,
    plants: 2,
  });
  assert.ok(proAvg.rating >= 0.94 && proAvg.rating <= 1.06, `expected pro average ~1.00, got ${proAvg.rating}`);
  assert.equal(proAvg.adr, 78);
  assert.equal(proAvg.utilAdr, 10);

  const superstar = computeCs2PlayerRating({
    rounds: 24,
    kills: 26,
    deaths: 13,
    assists: 6,
    damage: 2520, // 105 ADR
    kastRounds: 20, // 83.3% KAST
    openingKills: 5,
    tradeKills: 4,
    multiKillRounds: 7,
    clutchesWon: 2,
    flashAssists: 3,
    utilityDamage: 360,
  });
  assert.ok(superstar.rating >= 1.28, `expected superstar rating >= 1.28, got ${superstar.rating}`);
  assert.equal(superstar.grade, 'S');

  const struggling = computeCs2PlayerRating({
    rounds: 24,
    kills: 8,
    deaths: 20,
    assists: 2,
    damage: 1120, // 46.7 ADR
    kastRounds: 11, // 45.8% KAST
  });
  assert.ok(struggling.rating <= 0.72, `expected struggling player <= 0.72, got ${struggling.rating}`);
  assert.ok(superstar.rating > proAvg.rating && proAvg.rating > struggling.rating);
});

test('computeCs2PlayerRating discounts save-farming in lost rounds compared to winning alive', () => {
  const base = {
    rounds: 20,
    kills: 12,
    deaths: 10,
    assists: 3,
    damage: 1450,
    kastRounds: 15,
  };
  const winAlive = computeCs2PlayerRating({ ...base, savedLostRounds: 0 });
  const saveFarmer = computeCs2PlayerRating({ ...base, savedLostRounds: 8 });
  assert.ok(
    saveFarmer.rating < winAlive.rating - 0.04,
    `expected save-farming to reduce rating (${saveFarmer.rating} vs ${winAlive.rating})`,
  );
  assert.ok(
    saveFarmer.subRatings.survival < winAlive.subRatings.survival,
    `expected survival sub-rating to drop on saved lost rounds`,
  );
});

test('scoreCs2MatchRealism scores Tier-1 CS2 match metrics high (S) and surfaces degenerate gaps', () => {
  assert.equal(cs2BandScore(50, 42, 56, 25, 75), 100);
  assert.equal(cs2BandScore(25, 42, 56, 25, 75), 0);
  assert.equal(cs2BandScore(100, 30, 100, 0, 100), 100);
  assert.ok(CS2_PRO_BENCHMARKS.postPlantTWinPct.ideal[0] <= 64.7 && CS2_PRO_BENCHMARKS.postPlantTWinPct.ideal[1] >= 64.7);

  const tier1Like = scoreCs2MatchRealism({
    tWinPct: 48,
    plantRatePct: 57,
    avgRoundSeconds: 56,
    postPlantTWinPct: 62,
    detonationShareOfPlantsPct: 54,
    manDownCtDefusePct: 0,
    carrierMedAllyDistM: 6.2,
    carrierIsolatedDeathRatePct: 8,
    tTradedPct: 24,
    ctTradedPct: 20,
    avgPlayerKastPct: 71,
    ctEmpty4PlusOnPlantPct: 6,
    ctRetakeTrickleRatePct: 14,
    ctPostPlantSavePct: 25,
    evenOrUpCtSavePct: 0,
    avgPlayerAdr: 84,
    killsPerRound: 6.5,
    staresPer100Engagements: 0.4,
    timeToFirstDamageP50Ms: 420,
    whiffRatePct: 1.2,
    hsKillPct: 46,
    counterStrafePct: 82,
    smokeAchievedPct: 84,
    incendiaryAchievedPct: 88,
    flashAchievedPct: 38,
    teamFlashPct: 0,
    heAchievedPct: 55,
    utilAdrPerPlayer: 10.2,
    ctFarRetakeSprintPct: 91,
    ctFarRetakeKnifePct: 24,
    stuckEpisodes: 0,
    teamKills: 0,
    postRoundKills: 0,
    stepMsP50: 0.8,
  });
  assert.ok(tier1Like.overall >= 95, `expected Tier-1 metrics >= 95, got ${tier1Like.overall}`);
  assert.equal(tier1Like.grade, 'S');

  const broken = scoreCs2MatchRealism({
    tWinPct: 85,
    plantRatePct: 95,
    avgRoundSeconds: 110,
    postPlantTWinPct: 98,
    detonationShareOfPlantsPct: 95,
    manDownCtDefusePct: 80,
    carrierMedAllyDistM: 28,
    carrierIsolatedDeathRatePct: 75,
    tTradedPct: 2,
    ctTradedPct: 1,
    avgPlayerKastPct: 40,
    ctEmpty4PlusOnPlantPct: 60,
    ctRetakeTrickleRatePct: 80,
    ctPostPlantSavePct: 80,
    evenOrUpCtSavePct: 45,
    avgPlayerAdr: 40,
    killsPerRound: 2,
    staresPer100Engagements: 12,
    timeToFirstDamageP50Ms: 1400,
    whiffRatePct: 18,
    hsKillPct: 10,
    counterStrafePct: 30,
    smokeAchievedPct: 20,
    incendiaryAchievedPct: 15,
    flashAchievedPct: 4,
    teamFlashPct: 25,
    heAchievedPct: 0,
    utilAdrPerPlayer: 0,
    ctFarRetakeSprintPct: 40,
    ctFarRetakeKnifePct: 85,
    stuckEpisodes: 8,
    teamKills: 5,
    postRoundKills: 10,
    stepMsP50: 8,
  });
  assert.ok(broken.overall <= 25, `expected broken match <= 25, got ${broken.overall}`);
  assert.equal(broken.grade, 'D');
  assert.ok(broken.weakestMetrics.length > 0 && broken.weakestMetrics[0].score === 0);
});

test('evaluateProRound attaches CS2 rating/KAST/ADR when context is passed while keeping 3-arg compatibility', () => {
  const tracker = createProRoundTracker(3, [
    { id: 'b0', name: 'Blue 0', team: 'blue' },
    { id: 'r0', name: 'Red 0', team: 'red' },
  ]);
  recordProCrosshairSample(tracker, 'b0', 0.03, 0.02, false);
  recordProShotSample(tracker, 'b0', true, true, true);

  const legacy = evaluateProRound(tracker, 'blue', { blue: 0.8, red: 0.4 });
  assert.equal(legacy.length, 2);
  assert.equal(legacy[0].cs2Rating, undefined);

  const cs2 = computeCs2PlayerRating({
    rounds: 3,
    kills: 5,
    deaths: 1,
    assists: 1,
    damage: 420,
    kastRounds: 3,
    clutchesWon: 1,
  });
  const enriched = evaluateProRound(tracker, 'blue', { blue: 0.8, red: 0.4 }, {
    b0: { cs2, roundKast: true, roundKills: 2, roundClutchWon: true },
  });
  const b0 = enriched.find((r) => r.playerId === 'b0');
  assert.ok(b0 && typeof b0.cs2Rating === 'number' && b0.cs2Rating >= 1.2);
  assert.equal(b0.kastPct, 100);
  assert.ok(b0.strengths.some((s) => s.includes('clutch')));
});

test('Live simulation populates real CS2 LiveImpact fields and proReviews cs2Rating across completed rounds', () => {
  const fresh = emptyLiveImpact();
  assert.equal(fresh.kastRounds, 0);
  assert.equal(fresh.utilityDamage, 0);
  assert.equal(fresh.enemiesBlinded, 0);
  assert.equal(fresh.multiKillRounds, 0);
  assert.equal(fresh.clutchesWon, 0);
  assert.equal(fresh.savedLostRounds, 0);

  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `cs2t-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.6,
      familiarity: 0.5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const profiles = Object.fromEntries(cards.map((p) => [p.id, generateFpsSkillProfile(p.id, 101, '2026-11-16T00:00:00.000Z')]));
  const rounds = [];
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 101, identity, {
    mapId: 'fontessa',
    skillProfiles: profiles,
    onRoundComplete: (r) => rounds.push(r),
  });

  for (let step = 0; step < 30000 && rounds.length < 3; step++) {
    sim.step();
    sim.drainAudioCues();
  }
  assert.equal(rounds.length, 3, 'expected 3 completed rounds');
  const snap = sim.snapshot();
  const totalKast = snap.players.reduce((s, p) => s + p.impact.kastRounds, 0);
  assert.ok(totalKast >= 10 && totalKast <= 30, `expected plausible KAST sum across 30 player-rounds, got ${totalKast}`);
  for (const p of snap.players) {
    assert.equal(p.impact.roundsCompleted, 3);
    assert.ok(p.impact.kastRounds <= p.impact.roundsCompleted);
    assert.ok(p.impact.savedLostRounds <= p.impact.roundsSurvived);
  }
  const lastReviews = rounds[rounds.length - 1].proReviews ?? [];
  assert.equal(lastReviews.length, 10);
  for (const rev of lastReviews) {
    assert.ok(typeof rev.cs2Rating === 'number' && rev.cs2Rating > 0 && rev.cs2Rating < 3.5);
    assert.ok(typeof rev.kastPct === 'number' && rev.kastPct >= 0 && rev.kastPct <= 100);
    assert.ok(typeof rev.adr === 'number' && rev.adr >= 0);
  }
});

test('inImmediateFight cancels utility preparation even on long >45m visible Spillway sightlines', () => {
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `sp-${i}`,
    name: `Sp ${i}`,
    stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.6,
      familiarity: 0.5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 101, identity, { mapId: 'spillway' });
  const a = sim.actors.find((p) => p.team === 'blue');
  const b = sim.actors.find((p) => p.team === 'red');
  assert.ok(a && b);
  // Place `a` and `b` on a clear >48m Spillway sightline (forced visibility check with direct LOS).
  const siteA = sim.map.definition.sites.A;
  a.x = siteA.x; a.z = siteA.z; a.level = siteA.level; a.hp = 100;
  b.x = siteA.x; b.z = siteA.z; b.level = siteA.level; b.hp = 100;
  a.target = b.id;
  a.acquired = sim.time - 5; // beyond 1.2s acquired window
  // Override distance via a visible point check: mock visible by overriding sim.visible for this deterministic check.
  const origVisible = sim.visible.bind(sim);
  b.x = a.x + 68; // 68m away (> old 45m cap and > secondary 65m check)
  sim.visible = (viewer, target, _fov) => viewer.id === a.id && target.id === b.id;
  try {
    assert.equal(
      sim.inImmediateFight(a),
      true,
      'a visible live target at 68m must still count as immediate fight and cancel grenade pin pulls',
    );
  } finally {
    sim.visible = origVisible;
  }
});
