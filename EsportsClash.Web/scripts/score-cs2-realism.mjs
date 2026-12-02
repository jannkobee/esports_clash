// Reproducible Real-CS2 Match Realism Scorecard runner.
// Benchmarks the live 3D simulation on Fontessa and Spillway against PARIVISION vs. FlyQuest
// (de_inferno pro demo) + HLTV 2.1/3.0 & Leetify Tier-1 CS2 LAN distributions.
// Usage (from EsportsClash.Web):
//   node --experimental-strip-types scripts/score-cs2-realism.mjs [--maps=fontessa,spillway] [--seeds=101,202] [--rounds=8] [--json]
import { performance } from 'node:perf_hooks';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from '../src/fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from '../src/fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from '../src/fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from '../src/fps/fpsSkillProfile.ts';
import { distance } from '../src/fps/fpsLiveMap.ts';
import { computeCs2PlayerRating, scoreCs2MatchRealism } from '../src/fps/fpsCs2Scoring.ts';

const arg = (k, f) => process.argv.find(v => v.startsWith(`--${k}=`))?.split('=')[1] ?? f;
const maps = arg('maps', 'fontessa').split(',');
const seeds = arg('seeds', '101,202').split(',').map(Number);
const roundsPerSeed = Number(arg('rounds', '8'));
const asJson = process.argv.includes('--json');

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

const med = a => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
const pct = (a, b) => (b > 0 ? (a / b) * 100 : 0);

function evaluateMap(mapId) {
  let roundsTotal = 0, tWins = 0, plants = 0, postPlantTWins = 0, explosions = 0, defuses = 0;
  let manDownCtDefuses = 0, ctEmpty4Plus = 0;
  let ctPostPlantSaves = 0, evenOrUpCtSaves = 0, ctRetakeTrickleDeaths = 0, ctPostPlantDeaths = 0;
  let ctFarSamples = 0, ctFarSlowWalk = 0, ctFarKnife = 0;
  let carrierDeaths = 0, carrierIsolated = 0;
  let killsTotal = 0, hsKillsTotal = 0, killsT = 0, killsCT = 0, tradedT = 0, tradedCT = 0;
  let teamKills = 0, postRoundKills = 0, stuckEpisodes = 0;
  let engagements = 0, stares = 0, whiffs = 0;
  let utilDamageTotal = 0, totalDamageAll = 0, utilityThrownTotal = 0;
  let kastRoundsTotal = 0, playerRoundSlots = 0;
  let counterStrafeAcc = 0, counterStrafeTotal = 0;
  const blankSide = () => ({
    samples: 0, paired: 0, quietTriples: 0, totalOccupied: 0,
    moving: 0, blocked: 0, reversals: 0, actorSamples: 0, forecastSamples: 0,
    tacticalKeys: new Set(),
  });
  const spatial = { T: blankSide(), CT: blankSide() };
  const macroKinds = new Set();
  const utility = {
    smoke: { ok: 0, n: 0 },
    incendiary: { ok: 0, n: 0 },
    flash: { ok: 0, n: 0, teamFlashes: 0 },
    he: { ok: 0, n: 0 },
  };
  const roundSecs = [], carrierAllyDists = [], ttd = [], stepMs = [], stareWhy = {};
  const playerRatings = [];

  for (const seed of seeds) {
    const cards = Array.from({ length: 10 }, (_, i) => ({
      id: `cs2-${seed}-${i}`,
      name: `Operative ${i}`,
      stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 },
    }));
    const identity = {
      players: Object.fromEntries(cards.map((p, i) => [p.id, {
        id: p.id,
        assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
        personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
        dna: generatePlayerDNA(p.id),
        intensity: 0.6,
        roleSuitability: 0.6,
        familiarity: 0.5,
      }])),
      teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
    };
    const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
    const rounds = [];
    const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, {
      mapId,
      skillProfiles: profiles,
      onRoundComplete: r => rounds.push(r),
    });

    let lastEvent = 0, lastPhase = sim.phase, liveStart = 0, sampleTick = 0, seedRoundsCounted = 0;
    let plantRecorded = false, plantCtCount = 0, plantTCount = 0, ctSavedThisPlant = false;
    const episodes = new Map(), stuckOpen = new Map(), openKills = [];
    const previousGoals = new WeakMap();
    // Per-round KAST tracking (independent of LiveImpact so this works on both baseline and upgraded builds).
    const roundK = new Set(), roundA = new Set(), roundTraded = new Set();
    const roundDmgTo = new Map();
    const pStats = new Map(cards.map(c => [c.id, {
      kills: 0, deaths: 0, assists: 0, damage: 0, kastRounds: 0, openingKills: 0,
      tradeKills: 0, tradedDeaths: 0, multiKillRounds: 0, savedLostRounds: 0,
    }]));
    const roundKillsByPlayer = new Map();
    let firstKillDone = false;

    for (let step = 0; step < 90000 && sim.phase !== 'finished' && rounds.length < roundsPerSeed; step++) {
      const phaseBefore = sim.phase;
      const bombWasPlanted = sim.bomb.status === 'planted';
      const carrierBefore = sim.actors.find(a => a.attacking && a.hp > 0 && a.bomb)?.id;
      const before = new Map(sim.actors.map(a => [a.id, {
        shots: a.impact.shots, hits: a.impact.hits, dmg: a.impact.damage,
        hp: a.hp,
      }]));

      const at = performance.now();
      sim.step();
      stepMs.push(performance.now() - at);
      sim.drainAudioCues();

      if (sim.phase === 'live' && lastPhase !== 'live') {
        liveStart = sim.time;
        plantRecorded = false;
        ctSavedThisPlant = false;
        firstKillDone = false;
        episodes.clear();
        stuckOpen.clear();
        openKills.length = 0;
        roundK.clear();
        roundA.clear();
        roundTraded.clear();
        roundDmgTo.clear();
        roundKillsByPlayer.clear();
      }

      if (sim.phase !== 'live' && lastPhase === 'live') {
        roundSecs.push(sim.time - liveStart);
      }

      if (sim.phase === 'live' && !bombWasPlanted && sim.bomb.status === 'planted' && !plantRecorded) {
        plantRecorded = true;
        plants++;
        const cts = sim.actors.filter(a => !a.attacking && a.hp > 0);
        const ts = sim.actors.filter(a => a.attacking && a.hp > 0);
        plantCtCount = cts.length;
        plantTCount = ts.length;
        const sitePos = sim.map.definition.sites[sim.bomb.site ?? sim.site];
        if (cts.length >= 4 && !cts.some(c => distance(c, sitePos) < 18)) ctEmpty4Plus++;
      }

      if (sim.phase === 'live' && sim.bomb.status === 'planted') {
        const cts = sim.actors.filter(a => !a.attacking && a.hp > 0);
        const defTeam = cts[0]?.team;
        if (defTeam && (sim.informationOrders[defTeam]?.opportunityId?.startsWith('save:') || cts.some(c => c.decision === 'save'))) {
          ctSavedThisPlant = true;
        }
      }

      // Track non-bullet utility damage from fire/HE deltas on actors whose HP dropped while no gunfire hit.
      for (const a of sim.actors) {
        const b = before.get(a.id);
        const dDmg = a.impact.damage - b.dmg;
        if (dDmg > 0) {
          totalDamageAll += dDmg;
          pStats.get(a.id).damage += dDmg;
        }
      }

      for (const e of sim.events) {
        if (e.id <= lastEvent) continue;
        lastEvent = e.id;
        if (e.kind !== 'kill' || !e.actorId || !e.targetId) continue;
        const killer = sim.actors.find(a => a.id === e.actorId);
        const victim = sim.actors.find(a => a.id === e.targetId);
        if (!victim) continue;
        if (killer?.team === victim.team) { teamKills++; continue; }
        if (phaseBefore === 'post') { postRoundKills++; continue; }

        killsTotal++;
        if (e.headshot) hsKillsTotal++;
        const side = victim.attacking ? 'T' : 'CT';
        if (side === 'T') killsT++; else killsCT++;
        if (killer) {
          const ks = pStats.get(killer.id);
          ks.kills++;
          roundK.add(killer.id);
          roundKillsByPlayer.set(killer.id, (roundKillsByPlayer.get(killer.id) ?? 0) + 1);
          if (!firstKillDone) { firstKillDone = true; ks.openingKills++; }
        }
        pStats.get(victim.id).deaths++;

        if (victim.id === carrierBefore) {
          carrierDeaths++;
          const aliveT = sim.actors.filter(a => a.attacking && a.hp > 0 && a.id !== victim.id);
          if (aliveT.length && Math.min(...aliveT.map(a => distance(a, victim))) > 14) carrierIsolated++;
        }
        if (sim.bomb.status === 'planted' && !victim.attacking) {
          ctPostPlantDeaths++;
          const aliveCT = sim.actors.filter(a => !a.attacking && a.hp > 0 && a.id !== victim.id);
          if (aliveCT.length >= 1 && !aliveCT.some(a => distance(a, victim) < 14)) ctRetakeTrickleDeaths++;
        }

        // Standard 3s trade window (tight pro trade).
        for (const o of openKills) {
          if (!o.done && o.killer === e.targetId && sim.time - o.at <= 3.0) {
            o.done = true;
            if (o.side === 'T') tradedT++; else tradedCT++;
            roundTraded.add(o.victimId);
            if (killer) pStats.get(killer.id).tradeKills++;
            pStats.get(o.victimId).tradedDeaths++;
          }
        }
        openKills.push({ killer: e.actorId, victimId: victim.id, side, at: sim.time, done: false });
      }
      while (openKills.length && sim.time - openKills[0].at > 3.5) openKills.shift();

      if (sim.phase === 'live') {
        for (const p of sim.actors) {
          if (p.hp <= 0) { episodes.delete(p.id); stuckOpen.delete(p.id); continue; }
          if (p.stuckFor >= 1.5 && !stuckOpen.has(p.id)) { stuckOpen.set(p.id, sim.time); stuckEpisodes++; }
          else if (p.stuckFor < 0.2 && stuckOpen.has(p.id)) stuckOpen.delete(p.id);

          const b = before.get(p.id), fired = p.impact.shots > b.shots, hit = p.impact.hits > b.hits;
          const t = sim.actors.find(a => a.id === p.target && a.hp > 0);
          const vis = t && sim.visible(p, t, false);
          let e = episodes.get(p.id);
          if (vis) {
            if (!e || e.target !== t.id) { e = { target: t.id, start: sim.time, shots: 0, firstHit: undefined, actions: {} }; episodes.set(p.id, e); }
            if (fired) e.shots++;
            if (hit && e.firstHit === undefined) e.firstHit = sim.time - e.start;
            const k = `${p.action}|${p.decision}`;
            e.actions[k] = (e.actions[k] ?? 0) + 1;
          } else if (e) {
            const dur = sim.time - e.start;
            const killed = !sim.actors.some(a => a.id === e.target && a.hp > 0);
            engagements++;
            if (dur >= 0.9 && e.shots === 0) {
              stares++;
              for (const [k, v] of Object.entries(e.actions)) stareWhy[k] = (stareWhy[k] ?? 0) + v;
            }
            if (e.shots > 0 && dur >= 2.5 && !killed) whiffs++;
            if (e.firstHit !== undefined) ttd.push(e.firstHit * 1000);
            episodes.delete(p.id);
          }
        }

        if (++sampleTick % 10 === 0) {
          const ts = sim.actors.filter(a => a.attacking && a.hp > 0);
          const cts = sim.actors.filter(a => !a.attacking && a.hp > 0);
          if (sim.bomb.status !== 'planted') {
            const carrier = ts.find(a => a.bomb);
            if (carrier && ts.length >= 2) {
              carrierAllyDists.push(Math.min(...ts.filter(a => a !== carrier).map(a => distance(a, carrier))));
            }
          } else {
            for (const ct of cts) {
              const d = distance(ct, sim.bomb);
              if (d > 18 && ct.decision !== 'save' && !ct.bombEscape) {
                ctFarSamples++;
                if (ct.speed > 0.3 && ct.speed < 2.9) ctFarSlowWalk++;
                if (ct.equipped === 'knife') ctFarKnife++;
              }
            }
          }
        }
        if (sampleTick % 15 === 0) {
          for (const side of ['T', 'CT']) {
            const row = spatial[side];
            const players = sim.actors.filter(a => a.hp > 0 && a.attacking === (side === 'T'));
            if (!players.length) continue;
            row.samples++;
            const occupied = new Set();
            const tagged = players.map(p => {
              const focus = p.aimFocus?.until > sim.time ? p.aimFocus.point : p.watchPoint;
              const look = focus && Math.hypot(focus.x - p.x, focus.z - p.z) > 0.5
                ? focus
                : { x: p.x + Math.sin(p.yaw) * 10, z: p.z + Math.cos(p.yaw) * 10, level: p.level };
              occupied.add(sim.map.callout(p));
              const deliberateStop = Boolean(
                p.target || p.peek || p.channel > 0 || p.utilityPreparation || p.smokeLineupId || p.holdingSince
                || p.action === 'Watching smoke edge' || p.action === 'Timing smoke fade'
                || p.action === 'Waiting for friendly flash' || p.action === 'Spamming bomb smoke',
              );
              if (!deliberateStop && p.path.length && p.goal && Math.hypot(p.x - p.goal.x, p.z - p.goal.z) > 1) {
                row.moving++;
                if (p.speed < 0.03) row.blocked++;
              }
              const old = previousGoals.get(p);
              let jumped = false;
              if (old && p.goal && sim.time - old.at < 1) {
                const goalJump = Math.hypot(old.x - p.goal.x, old.z - p.goal.z);
                const oldDist = Math.hypot(old.x - p.x, old.z - p.z);
                const newDist = Math.hypot(p.goal.x - p.x, p.goal.z - p.z);
                const forwardDot = oldDist > 0.5 && newDist > 0.5
                  ? ((old.x - p.x) * (p.goal.x - p.x) + (old.z - p.z) * (p.goal.z - p.z)) / (oldDist * newDist)
                  : 0;
                const followingSameDir = Boolean(p.follow && p.follow.until > sim.time && forwardDot > 0.72);
                const sameHeadingUpdate = forwardDot > 0.85;
                if (goalJump > 3 && oldDist > 2.2 && !deliberateStop && !followingSameDir && !sameHeadingUpdate) {
                  jumped = true;
                  const rapidChurn = old.lastJumpAt !== undefined && (sim.time - old.lastJumpAt) <= 2.2;
                  if (forwardDot < 0.25 || rapidChurn) {
                    row.reversals++;
                  }
                }
              }
              if (p.goal) previousGoals.set(p, {
                x: p.goal.x, z: p.goal.z, at: sim.time,
                lastJumpAt: jumped ? sim.time : old?.lastJumpAt,
              });
              const tk = p.tacticalChoice?.key ?? p.probeGoal ?? (p.territoryTask ? `territory:${p.territoryTask.zoneId}` : undefined);
              if (tk) row.tacticalKeys.add(tk);
              row.actorSamples++;
              const proactiveKey = typeof tk === 'string' && /^(intercept|anti-flank|split|fake|lurk|mid|info|retake|fallback|territory):/.test(tk);
              const anticipated = Boolean((p.anticipation && p.anticipation.until > sim.time) || p.territoryTask || p.flankTiming || proactiveKey);
              if (anticipated) row.forecastSamples++;
              return { p, lane: sim.map.callout(look) };
            });
            row.totalOccupied += occupied.size;
            const sameLane = (a, b) => a.lane === b.lane
              && Math.cos(a.p.yaw - b.p.yaw) >= Math.cos(Math.PI / 6)
              && Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) < 4
              && Math.abs(a.p.jumpY - b.p.jumpY) < 1.6
              && a.p.tradeFor !== b.p.id && b.p.tradeFor !== a.p.id
              && !(a.p.follow?.id === b.p.id && a.p.follow.until > sim.time)
              && !(b.p.follow?.id === a.p.id && b.p.follow.until > sim.time);
            if (tagged.some((a, i) => tagged.slice(i + 1).some(b => sameLane(a, b)))) row.paired++;
            const quiet = tagged.filter(({ p }) => !p.target && sim.time - p.lastShot > 2);
            if (quiet.some((a, i) => quiet.slice(i + 1).some((b, j) => sameLane(a, b) && quiet.slice(i + j + 2).some(c => sameLane(a, c) && sameLane(b, c))))) {
              row.quietTriples++;
            }
          }
        }
      }

      if (rounds.length > seedRoundsCounted) {
        const r = rounds[rounds.length - 1];
        seedRoundsCounted = rounds.length;
        roundsTotal++;
        const tTeam = r.attackTeam ?? 'red';
        const tWon = r.winner === tTeam;
        if (tWon) tWins++;
        if (plantRecorded) {
          if (tWon) postPlantTWins++;
          if (r.reason === 'Device detonated') explosions++;
          if (r.reason === 'Device defused') {
            defuses++;
            if (plantCtCount < plantTCount) manDownCtDefuses++;
          }
          if (ctSavedThisPlant) {
            ctPostPlantSaves++;
            if (plantCtCount >= plantTCount) evenOrUpCtSaves++;
          }
        }
        // Round-end KAST & pro review counter-strafe aggregation.
        for (const a of sim.actors) {
          playerRoundSlots++;
          const survived = a.hp > 0;
          const ps = pStats.get(a.id);
          if ((roundKillsByPlayer.get(a.id) ?? 0) >= 2) ps.multiKillRounds++;
          if (survived && a.team !== r.winner) ps.savedLostRounds++;
          const hadAssist = a.assists > ps.assists;
          if (hadAssist) { ps.assists = a.assists; roundA.add(a.id); }
          if (survived || roundK.has(a.id) || roundA.has(a.id) || roundTraded.has(a.id)) {
            ps.kastRounds++;
            kastRoundsTotal++;
          }
        }
        if (r.proReviews) {
          for (const rev of r.proReviews) {
            counterStrafeAcc += rev.metrics.counterStrafe;
            counterStrafeTotal++;
          }
        }
      }
      lastPhase = sim.phase;
    }

    let seedOutcomeUtilDmg = 0;
    for (const u of sim.utilityPurposeLog()) {
      const row = utility[u.intent.grenade];
      if (!row) continue;
      utilityThrownTotal++;
      if (!u.outcome) continue;
      row.n++;
      if (u.outcome.achieved) row.ok++;
      if (u.outcome.enemyDamage) seedOutcomeUtilDmg += u.outcome.enemyDamage;
      if (u.intent.grenade === 'flash' && (u.outcome.alliesBlinded ?? 0) > 0) row.teamFlashes++;
    }
    const oppDiag = sim.tacticalOpportunityDiagnostics();
    for (const id of Object.keys(oppDiag.selected ?? {})) {
      macroKinds.add(id.split(':')[0]);
    }
    for (const a of sim.actors) {
      const ps = pStats.get(a.id);
      playerRatings.push(computeCs2PlayerRating({
        rounds: rounds.length,
        kills: ps.kills,
        deaths: ps.deaths,
        assists: ps.assists,
        damage: ps.damage,
        kastRounds: ps.kastRounds,
        openingKills: ps.openingKills,
        tradeKills: ps.tradeKills,
        tradedDeaths: ps.tradedDeaths,
        multiKillRounds: ps.multiKillRounds,
        plants: a.impact.plants,
        defuses: a.impact.defuses,
        flashAssists: a.impact.flashAssists,
        utilityDamage: a.impact.utilityDamage ?? 0,
        savedLostRounds: ps.savedLostRounds,
      }));
    }
    const actorUtilSum = sim.actors.reduce((s, a) => s + (a.impact.utilityDamage ?? 0), 0);
    utilDamageTotal += actorUtilSum > 0 ? actorUtilSum : seedOutcomeUtilDmg;
  }

  const sideSamples = spatial.T.samples + spatial.CT.samples;
  const movingSamples = spatial.T.moving + spatial.CT.moving;
  const actorSamples = spatial.T.actorSamples + spatial.CT.actorSamples;
  const legacyMetrics = {
    tWinPct: pct(tWins, roundsTotal),
    plantRatePct: pct(plants, roundsTotal),
    avgRoundSeconds: roundSecs.length ? roundSecs.reduce((s, v) => s + v, 0) / roundSecs.length : 0,
    postPlantTWinPct: pct(postPlantTWins, plants),
    detonationShareOfPlantsPct: pct(explosions, plants),
    manDownCtDefusePct: pct(manDownCtDefuses, defuses),
    carrierMedAllyDistM: med(carrierAllyDists),
    carrierIsolatedDeathRatePct: pct(carrierIsolated, carrierDeaths),
    tTradedPct: pct(tradedT, killsT),
    ctTradedPct: pct(tradedCT, killsCT),
    avgPlayerKastPct: pct(kastRoundsTotal, playerRoundSlots),
    ctEmpty4PlusOnPlantPct: pct(ctEmpty4Plus, plants),
    ctRetakeTrickleRatePct: pct(ctRetakeTrickleDeaths, ctPostPlantDeaths),
    ctPostPlantSavePct: pct(ctPostPlantSaves, plants),
    evenOrUpCtSavePct: pct(evenOrUpCtSaves, plants),
    avgPlayerAdr: totalDamageAll / Math.max(1, roundsTotal * 10),
    killsPerRound: killsTotal / Math.max(1, roundsTotal),
    staresPer100Engagements: pct(stares, engagements),
    timeToFirstDamageP50Ms: med(ttd),
    whiffRatePct: pct(whiffs, engagements),
    hsKillPct: pct(hsKillsTotal, killsTotal),
    counterStrafePct: counterStrafeTotal ? counterStrafeAcc / counterStrafeTotal : 66,
    smokeAchievedPct: pct(utility.smoke.ok, utility.smoke.n),
    incendiaryAchievedPct: pct(utility.incendiary.ok, utility.incendiary.n),
    flashAchievedPct: pct(utility.flash.ok, utility.flash.n),
    teamFlashPct: pct(utility.flash.teamFlashes, utility.flash.n),
    heAchievedPct: utility.he.n > 0 ? pct(utility.he.ok, utility.he.n) : 50,
    utilAdrPerPlayer: utilDamageTotal / Math.max(1, roundsTotal * 10),
    ctFarRetakeSprintPct: 100 - pct(ctFarSlowWalk, ctFarSamples),
    ctFarRetakeKnifePct: pct(ctFarKnife, ctFarSamples),
    stuckEpisodes,
    teamKills,
    postRoundKills,
    stepMsP50: med(stepMs),
  };
  const metrics = {
    ...legacyMetrics,
    utilityThrownPerRound: utilityThrownTotal / Math.max(1, roundsTotal),
    blockedMovePct: pct(spatial.T.blocked + spatial.CT.blocked, movingSamples),
    goalReversalsPerRound: (spatial.T.reversals + spatial.CT.reversals) / Math.max(1, roundsTotal),
    sameLaneClusteringPct: pct(spatial.T.paired + spatial.CT.paired, sideSamples),
    quietTripleRatePct: pct(spatial.T.quietTriples + spatial.CT.quietTriples, sideSamples),
    meanMapSpreadZones: sideSamples > 0 ? (spatial.T.totalOccupied + spatial.CT.totalOccupied) / sideSamples : 0,
    tacticalOptionDiversity: (spatial.T.tacticalKeys.size + spatial.CT.tacticalKeys.size) / 2,
    forecastAnticipationPct: pct(spatial.T.forecastSamples + spatial.CT.forecastSamples, actorSamples),
    macroVarietyCount: macroKinds.size,
  };

  const legacyScorecard = scoreCs2MatchRealism(legacyMetrics);
  const scorecard = scoreCs2MatchRealism(metrics);
  const avgRating = Math.round((playerRatings.reduce((s, r) => s + r.rating, 0) / Math.max(1, playerRatings.length)) * 100) / 100;
  const topStares = Object.entries(stareWhy).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return {
    mapId,
    rounds: roundsTotal,
    overall: scorecard.overall,
    legacyOverall: legacyScorecard.overall,
    grade: scorecard.grade,
    avgPlayerRating: avgRating,
    pillars: scorecard.pillars.map(p => ({ id: p.id, label: p.label, score: p.score })),
    weakestMetrics: scorecard.weakestMetrics,
    topStares,
    utilityCounts: utility,
    metrics,
  };
}

const results = maps.map(evaluateMap);
const combinedOverall = Math.round((results.reduce((s, r) => s + r.overall, 0) / results.length) * 10) / 10;
const combinedLegacyOverall = Math.round((results.reduce((s, r) => s + r.legacyOverall, 0) / results.length) * 10) / 10;

if (asJson) {
  console.log(JSON.stringify({ combinedOverall, combinedLegacyOverall, results }, null, 2));
} else {
  console.log(`\n=== CS2 REALISM SCORECARD (Upgraded 8-Pillar: ${combinedOverall}/100 | Legacy 7-Pillar: ${combinedLegacyOverall}/100) ===`);
  for (const r of results) {
    console.log(`\n[${r.mapId.toUpperCase()}] Overall: ${r.overall}/100 (${r.grade}) [7-Pillar: ${r.legacyOverall}] | Avg HLTV-style Rating: ${r.avgPlayerRating} | Rounds: ${r.rounds}`);
    for (const p of r.pillars) console.log(`  - ${p.label.padEnd(36)} ${String(p.score).padStart(5)}/100`);
    console.log('  Weakest metrics (Polish targets):');
    for (const w of r.weakestMetrics.slice(0, 8)) {
      console.log(`    * ${w.key.padEnd(28)} val=${String(w.value).padStart(6)}  score=${String(w.score).padStart(3)}/100  (ideal ${w.ideal[0]}–${w.ideal[1]}, ref: ${w.proRef})`);
    }
    if (r.topStares.length) console.log('  Top stare states:', r.topStares.map(([k, v]) => `${k}=${v}`).join(', '));
  }
}
