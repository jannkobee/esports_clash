// Reproducible Real-CS2 Match Realism Scorecard runner.
// Benchmarks the live 3D simulation on Fontessa and Spillway against PARIVISION vs. FlyQuest
// (de_inferno pro demo) + HLTV 2.1/3.0 & Leetify Tier-1 CS2 LAN distributions.
// Usage (from EsportsClash.Web):
//   node --experimental-strip-types scripts/score-cs2-realism.mjs [--maps=fontessa,spillway] [--seeds=101,202] [--rounds=8] [--json]
//     [--exhibition]       use the Exhibition layout when scoring Fontessa
//     [--fidelity] [--fidelity-seeds=303,404]   adds the Player Identity Fidelity pillar (extra seeds widen the player sample)
//     [--retake-trace=FILE]   appends one JSON record per completed planted round
import { performance } from 'node:perf_hooks';
import { appendFileSync } from 'node:fs';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from '../src/fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from '../src/fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from '../src/fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from '../src/fps/fpsSkillProfile.ts';
import { distance } from '../src/fps/fpsLiveMap.ts';
import { computeCs2PlayerRating, scoreCs2MatchRealism, cs2SpearmanRho } from '../src/fps/fpsCs2Scoring.ts';
import { buildMapControlZones } from '../src/fps/fpsLiveTerritory.ts';
import { LIVE_WEAPONS } from '../src/fps/fpsLiveWeapons.ts';
import { createSetPieceTracker, summarizeSetPieceMatch } from '../src/fps/fpsSetPieceScoring.ts';
import { blankOpeningCounts } from '../src/fps/fpsEarlySpaceScoring.ts';

const arg = (k, f) => process.argv.find(v => v.startsWith(`--${k}=`))?.split('=')[1] ?? f;
const maps = arg('maps', 'fontessa').split(',');
const seeds = arg('seeds', '101,202').split(',').map(Number);
const roundsPerSeed = Number(arg('rounds', '8'));
const asJson = process.argv.includes('--json');
const exhibitionMap = process.argv.includes('--exhibition');
const traceStuck = process.argv.includes('--trace-stuck');
const retakeTraceFile = arg('retake-trace', '');
const withFidelity = process.argv.includes('--fidelity');
const fidelitySeeds = arg('fidelity-seeds', '303,404').split(',').filter(Boolean).map(Number);
const ADAPTATION_KEYS = ['ctRotationResponsePct', 'ctStaleCallLockPct', 'ctEarlyMapPresencePct', 'manDownIsolatedDeathPct', 'manDownLostRoundSavePct'];
const FIDELITY_KEYS = ['fidelityRifling', 'fidelitySniping', 'fidelityEntry', 'fidelityUtility', 'fidelityPositioning'];
const EXECUTION_KEYS = ['executeUtilityPct', 'flashToEntryMs', 'entrySpreadSec', 'executeToPlantPct', 'playbookFidelityPct', 'ctRetakeUtilityPct',
  'takeCoordinationPct', 'retakeCoordinationPct', 'takeMultiEntryPct', 'retakeMultiEntryPct', 'takeRouteVarietyPct', 'retakeRouteVarietyPct',
  'earlyUtilityImpactPct', 'earlyTProtectedSmokePct', 'earlyCtDelaySmokePct', 'earlyContestedSpaceHoldPct'];
const without = (metrics, keys) => Object.fromEntries(Object.entries(metrics).filter(([k]) => !keys.includes(k)));

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

const med = a => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
const pct = (a, b) => (b > 0 ? (a / b) * 100 : 0);
// Optional metrics without a sample are omitted instead of scored as zero.
const samplePct = (a, b) => (b > 0 ? (a / b) * 100 : undefined);

function collectMap(mapId, seedList) {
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
  // Adaptation & Map Awareness (pillar 9) accumulators.
  const adapt = {
    farAtCommit: 0, farResponded: 0, commitSamples: 0, lockedSamples: 0,
    earlyCtSeconds: 0, earlyCtForward: 0, manDownDeaths: 0, manDownIsolated: 0,
    manDownLostRounds: 0, manDownLostSaved: 0,
  };
  // Per-player rows for Player Identity Fidelity (pillar 10).
  const playerRows = [];
  // Team Execution & Set Pieces (pillar 11) accumulators.
  const exec = { rounds: 0, utilRounds: 0, plantRounds: 0, spreads: [], flashToEntry: [], fidelity: [], retakes: 0, retakeUtil: 0,
    takeSamples: [], retakeSamples: [], opening: blankOpeningCounts() };

  for (const seed of seedList) {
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
      exhibitionMap,
      skillProfiles: profiles,
      onRoundComplete: r => rounds.push(r),
    });

    const zones = Object.values(buildMapControlZones(sim.map));
    const defenderSpawn = sim.map.definition.spawns.defenders;
    // A defender contests map control when the nearest control anchor (or spawn) is not a site zone.
    const contestsMap = p => {
      let best = distance(p, defenderSpawn), forward = false;
      for (const z of zones) {
        const d = distance(p, z.anchor);
        if (d < best) { best = d; forward = z.depth !== 'site'; }
      }
      return forward;
    };
    const shotRows = new Map(cards.map(c => [c.id, { rifleShots: 0, rifleHits: 0, rifleHeads: 0, sniperShots: 0, sniperHits: 0 }]));
    const setPieceTracker = createSetPieceTracker(sim.map);
    let roundAdapt = { commit: undefined, far: [], manDown: false };
    const freshExec = () => ({ callAt: undefined, site: undefined, breach: false, entries: new Map(), firstEntry: undefined, utilBefore: 0, flashes: [],
      ctAtPlant: 0, ctReachedBomb: false, retakeUtil: false, plantSeen: false });
    let roundExec = freshExec();
    let retakeTrace;
    let liveGrenades = new Map();
    let lastEvent = 0, lastPhase = sim.phase, liveStart = 0, sampleTick = 0, seedRoundsCounted = 0;
    let plantRecorded = false, plantCtCount = 0, plantTCount = 0, ctSavedThisPlant = false;
    const episodes = new Map(), stuckOpen = new Map(), openKills = [];
    const previousGoals = new WeakMap();
    // Per-round KAST tracking (independent of LiveImpact so this works on both baseline and upgraded builds).
    const roundK = new Set(), roundA = new Set(), roundTraded = new Set();
    const roundDmgTo = new Map();
    const pStats = new Map(cards.map(c => [c.id, {
      kills: 0, headshotKills: 0, deaths: 0, assists: 0, damage: 0, kastRounds: 0, openingKills: 0,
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
        heads: a.impact.headshots, weapon: a.weapon, hp: a.hp, channel: a.channel,
      }]));

      const at = performance.now();
      sim.step();
      stepMs.push(performance.now() - at);
      sim.drainAudioCues();
      if (sim.phase === 'live' && ((step + 1) % 3 === 0 || lastPhase !== 'live' || !bombWasPlanted && sim.bomb.status === 'planted')) {
        setPieceTracker.observe(sim.setPieceObservation());
      }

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
        roundAdapt = { commit: undefined, far: [], manDown: false };
        roundExec = freshExec();
        liveGrenades = new Map();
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
        if (retakeTraceFile) retakeTrace = {
          mapId, seed, round: sim.round, site: sim.bomb.site, plantedAt: sim.time,
          bomb: { x: sim.bomb.x, z: sim.bomb.z, level: sim.bomb.level },
          defenseTeam: cts[0]?.team,
          attackers: ts.length,
          defenders: cts.map(a => ({ id: a.id, x: a.x, z: a.z, level: a.level, kit: a.kit, flash: a.flash, smoke: a.smoke, he: a.he, incendiary: a.incendiary })),
          arrivals: {}, releases: [], deaths: [], attempts: [], elections: [],
        };
        const sitePos = sim.map.definition.sites[sim.bomb.site ?? sim.site];
        if (cts.length >= 4 && !cts.some(c => distance(c, sitePos) < 18)) ctEmpty4Plus++;
      }

      if (sim.phase === 'live' && sim.bomb.status === 'planted') {
        const cts = sim.actors.filter(a => !a.attacking && a.hp > 0);
        const defTeam = cts[0]?.team;
        if (retakeTrace) {
          const elapsed = sim.time - retakeTrace.plantedAt;
          for (const a of cts) {
            if (distance(a, sim.bomb) < 8) retakeTrace.arrivals[a.id] ??= elapsed;
            if (a.channel > 0 && !before.get(a.id).channel) retakeTrace.attempts.push({ id: a.id, at: elapsed, kit: a.kit, remaining: sim.bomb.remaining });
          }
          const election = sim.defuserElection;
          const assignment = election?.time === sim.time && election.team === defTeam ? election.assignment : undefined;
          if (election?.time === sim.time && election.team === defTeam && (assignment?.id ?? null) !== retakeTrace.elections.at(-1)?.id) {
            retakeTrace.elections.push({ id: assignment?.id ?? null, at: elapsed, seconds: assignment?.seconds });
          }
        }
        if (defTeam && (sim.informationOrders[defTeam]?.opportunityId?.startsWith('save:') || cts.some(c => c.decision === 'save'))) {
          ctSavedThisPlant = true;
        }
      }

      if (retakeTrace) {
        for (const grenade of sim.grenades) {
          if (grenade.team === retakeTrace.defenseTeam && grenade.releaseAt >= retakeTrace.plantedAt
            && grenade.releaseAt <= sim.time && !retakeTrace.releases.some(g => g.id === grenade.id)) {
            retakeTrace.releases.push({ id: grenade.id, actor: grenade.actorId, kind: grenade.kind, at: grenade.releaseAt - retakeTrace.plantedAt });
          }
        }
        if (bombWasPlanted) {
          for (const a of sim.actors) {
            if (!a.attacking && a.hp <= 0 && before.get(a.id).hp > 0) {
              const support = sim.actors.filter(b => !b.attacking && b.hp > 0 && distance(a, b) < 10 && sim.map.sightline(b, a)).map(b => b.id);
              retakeTrace.deaths.push({ id: a.id, at: sim.time - retakeTrace.plantedAt, x: a.x, z: a.z, level: a.level, support });
            }
          }
        }
        if (sim.phase !== 'live') {
          appendFileSync(retakeTraceFile, JSON.stringify({ ...retakeTrace, endedAt: sim.time, winner: sim.roundWinner, attackTeam: sim.attackTeam, reason: sim.roundReason }) + '\n');
          retakeTrace = undefined;
        }
      }

      // Track non-bullet utility damage from fire/HE deltas on actors whose HP dropped while no gunfire hit.
      for (const a of sim.actors) {
        const b = before.get(a.id);
        const fired = a.impact.shots - b.shots;
        if (fired > 0) {
          const category = LIVE_WEAPONS[b.weapon]?.category, row = shotRows.get(a.id);
          if (category === 'rifle') { row.rifleShots += fired; row.rifleHits += a.impact.hits - b.hits; row.rifleHeads += a.impact.headshots - b.heads; }
          else if (category === 'sniper') { row.sniperShots += fired; row.sniperHits += a.impact.hits - b.hits; }
        }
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
        if (victim.attacking && !bombWasPlanted) {
          const tAlive = sim.actors.filter(a => a.attacking && (a.hp > 0 || a === victim)).length;
          const ctAlive = sim.actors.filter(a => !a.attacking && a.hp > 0).length;
          // Only deaths where grouping was possible: the last attacker alive is alone by definition.
          const mates = sim.actors.filter(a => a.attacking && a.hp > 0 && a !== victim);
          if (ctAlive - tAlive >= 2 && mates.length) {
            adapt.manDownDeaths++;
            if (!mates.some(a => distance(a, victim) < 12)) adapt.manDownIsolated++;
          }
        }

        killsTotal++;
        if (e.headshot) hsKillsTotal++;
        const side = victim.attacking ? 'T' : 'CT';
        if (side === 'T') killsT++; else killsCT++;
        if (killer) {
          const ks = pStats.get(killer.id);
          ks.kills++;
          if (e.headshot) ks.headshotKills++;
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
          if (p.stuckFor >= 1.5 && !stuckOpen.has(p.id)) {
            stuckOpen.set(p.id, sim.time);
            stuckEpisodes++;
            if (traceStuck) console.error(JSON.stringify({
              mapId, seed, round: sim.round, time: sim.time, actor: p.id, action: p.action,
              position: { x: p.x, z: p.z, level: p.level }, speed: p.speed,
              progressAnchor: p.progressAnchor, progressAt: p.progressAt,
              goal: p.goal, path: p.path.slice(0, 3), traffic: p.trafficChoice,
            }));
          }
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

        // Set pieces: the attackers' execute call, utility that lands before the entry, the entry itself, retakes.
        {
          const tTeam = sim.actors.find(a => a.attacking)?.team, ctTeam = sim.actors.find(a => !a.attacking)?.team;
          const order = sim.informationOrders[tTeam];
          if (order?.mode === 'execute' && sim.time < order.until && order.site) {
            if (roundExec.callAt === undefined) { roundExec.callAt = sim.time; roundExec.site = order.site; }
            if (order.executePhase === 'breach') roundExec.breach = true;
          }
          const sitePoint = roundExec.site ? sim.map.definition.sites[roundExec.site] : undefined;
          const now = new Map(sim.grenades.map(g => [g.id, g]));
          for (const [id, g] of liveGrenades) if (!now.has(id)) {
            if (g.team === tTeam && sitePoint && roundExec.firstEntry === undefined && sim.bomb.status !== 'planted' && distance(g, sitePoint) < 20) {
              roundExec.utilBefore++;
              if (g.kind === 'flash') roundExec.flashes.push(sim.time);
            }
            if (g.team === ctTeam && sim.bomb.status === 'planted' && !roundExec.ctReachedBomb && distance(g, sim.bomb) < 18) roundExec.retakeUtil = true;
          }
          liveGrenades = new Map([...now].map(([id, g]) => [id, { id, kind: g.kind, team: g.team, x: g.x, z: g.z }]));
          if (sitePoint && roundExec.callAt !== undefined && sim.bomb.status !== 'planted') {
            // Entered means on the site itself (its 4.5 m plant radius plus a step), not waiting at an entrance choke.
            for (const a of sim.actors) if (a.attacking && a.hp > 0 && !roundExec.entries.has(a.id) && distance(a, sitePoint) < 8) {
              roundExec.entries.set(a.id, sim.time);
              roundExec.firstEntry ??= sim.time;
              for (const f of roundExec.flashes) if (sim.time - f >= 0 && sim.time - f <= 3) exec.flashToEntry.push((sim.time - f) * 1000);
              roundExec.flashes = roundExec.flashes.filter(f => sim.time - f < 0);
            }
          }
          if (sim.bomb.status === 'planted') {
            if (!roundExec.plantSeen) { roundExec.plantSeen = true; roundExec.ctAtPlant = sim.actors.filter(a => !a.attacking && a.hp > 0).length; }
            if (!roundExec.ctReachedBomb && sim.actors.some(a => !a.attacking && a.hp > 0 && distance(a, sim.bomb) < 8)) roundExec.ctReachedBomb = true;
          }
        }
        // A far defender keeps counting as a rotation after the plant: running to retake is the same response.
        for (const f of roundAdapt.far) {
          if (f.done) continue;
          const c = sim.actors.find(a => a.id === f.id);
          if (!c || c.hp <= 0) { f.done = true; continue; }
          // Progress along the walkable route: a rotation can leave the straight line before it closes in.
          if (f.d0 - sim.map.pathLength(c, sim.map.definition.sites[roundAdapt.commit.site]) >= 4) { f.done = true; adapt.farResponded++; }
          else if (sim.time - roundAdapt.commit.at > 5) f.done = true;
        }
        if (sim.bomb.status !== 'planted') {
          const tsAlive = sim.actors.filter(a => a.attacking && a.hp > 0), ctsAlive = sim.actors.filter(a => !a.attacking && a.hp > 0);
          if (tsAlive.length && ctsAlive.length - tsAlive.length >= 2) roundAdapt.manDown = true;
          const sitesDef = sim.map.definition.sites;
          const committed = ['A', 'B'].find(s => tsAlive.filter(a => distance(a, sitesDef[s]) < 16).length >= 2);
          if (committed && !roundAdapt.commit) {
            roundAdapt.commit = { site: committed, at: sim.time };
            for (const c of ctsAlive) {
              const d = sim.map.pathLength(c, sitesDef[committed]);
              if (Number.isFinite(d) && d > 30) { adapt.farAtCommit++; roundAdapt.far.push({ id: c.id, d0: d }); }
            }
          }
          if (sampleTick % 10 === 0) {
            if (committed) {
              adapt.commitSamples++;
              const order = sim.informationOrders[ctsAlive[0]?.team];
              const active = order && sim.time >= (order.readyAt ?? 0) && sim.time < order.until;
              if (active && order.site && order.site !== committed && ['rotate', 'reinforce'].includes(order.mode)
                && !tsAlive.some(a => distance(a, sitesDef[order.site]) < 20)) adapt.lockedSamples++;
            }
            if (sim.time - liveStart < 25) {
              for (const c of ctsAlive) { adapt.earlyCtSeconds++; if (contestsMap(c)) adapt.earlyCtForward++; }
            }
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
        // An execute round: the attackers called an execute and reached the site (or planted).
        if (roundExec.callAt !== undefined && (roundExec.firstEntry !== undefined || plantRecorded)) {
          exec.rounds++;
          if (roundExec.utilBefore >= 2) exec.utilRounds++;
          if (plantRecorded) exec.plantRounds++;
          const times = [...roundExec.entries.values()].sort((a, b) => a - b);
          if (times.length >= 3) exec.spreads.push(times[2] - times[0]);
        }
        if (roundExec.plantSeen && roundExec.ctAtPlant >= 2) { exec.retakes++; if (roundExec.retakeUtil) exec.retakeUtil++; }
        setPieceTracker.complete(r);
        const evals = sim.lastPlaybookEvaluations;
        if (evals) for (const ev of Object.values(evals)) if (Number.isFinite(ev?.fidelity)) exec.fidelity.push(ev.fidelity * 100);
        if (roundAdapt.manDown && !plantRecorded && !tWon) {
          adapt.manDownLostRounds++;
          if (sim.actors.some(a => a.attacking && a.hp > 0)) adapt.manDownLostSaved++;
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

    const utilityLog = sim.utilityPurposeLog();
    const setPieceSamples = setPieceTracker.samples(utilityLog);
    exec.takeSamples.push(...setPieceSamples.takes);
    exec.retakeSamples.push(...setPieceSamples.retakes);
    exec.opening = mergeSamples([exec.opening, setPieceSamples.opening]);
    let seedOutcomeUtilDmg = 0;
    for (const u of utilityLog) {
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
    const utilByActor = new Map();
    for (const u of utilityLog) {
      if (!u.outcome || !u.actorId) continue;
      const row = utilByActor.get(u.actorId) ?? { n: 0, ok: 0 };
      row.n++; if (u.outcome.achieved) row.ok++;
      utilByActor.set(u.actorId, row);
    }
    for (const a of sim.actors) {
      const i = a.impact, s = shotRows.get(a.id), v = profiles[a.id].values, u = utilByActor.get(a.id);
      const n = Math.max(1, i.roundsCompleted || rounds.length);
      playerRows.push({
        ...v,
        kills: pStats.get(a.id).kills,
        headshotKills: pStats.get(a.id).headshotKills,
        rifleHs: s.rifleHits >= 10 ? s.rifleHeads / s.rifleHits : NaN,
        quickDamage: i.timeToDamageSamples >= 3 ? -i.timeToDamageMs / i.timeToDamageSamples : NaN,
        sniperHit: s.sniperShots >= 6 ? s.sniperHits / s.sniperShots : NaN,
        openingWin: i.openingAttempts >= 3 ? i.openingKills / i.openingAttempts : NaN,
        utilSuccess: u && u.n >= 3 ? u.ok / u.n : NaN,
        utilImpact: (i.utilityDamage + i.flashAssists * 20 + i.enemiesBlinded * 6) / n,
        survival: i.roundsSurvived / n,
        kast: i.kastRounds / n,
      });
    }
    const actorUtilSum = sim.actors.reduce((s, a) => s + (a.impact.utilityDamage ?? 0), 0);
    utilDamageTotal += actorUtilSum > 0 ? actorUtilSum : seedOutcomeUtilDmg;
  }

  return {
    roundsTotal, tWins, plants, postPlantTWins, explosions, defuses,
    manDownCtDefuses, ctEmpty4Plus, ctPostPlantSaves, evenOrUpCtSaves, ctRetakeTrickleDeaths, ctPostPlantDeaths,
    ctFarSamples, ctFarSlowWalk, ctFarKnife, carrierDeaths, carrierIsolated, killsTotal,
    hsKillsTotal, killsT, killsCT, tradedT, tradedCT, teamKills,
    postRoundKills, stuckEpisodes, engagements, stares, whiffs, utilDamageTotal,
    totalDamageAll, utilityThrownTotal, kastRoundsTotal, playerRoundSlots, counterStrafeAcc, counterStrafeTotal,
    spatial, macroKinds, utility, roundSecs, carrierAllyDists, ttd,
    stepMs, stareWhy, playerRatings, adapt, playerRows, exec,
  };
}

function summarizeMap(mapId, sample) {
  const {
    roundsTotal, tWins, plants, postPlantTWins, explosions, defuses,
    manDownCtDefuses, ctEmpty4Plus, ctPostPlantSaves, evenOrUpCtSaves, ctRetakeTrickleDeaths, ctPostPlantDeaths,
    ctFarSamples, ctFarSlowWalk, ctFarKnife, carrierDeaths, carrierIsolated, killsTotal,
    hsKillsTotal, killsT, killsCT, tradedT, tradedCT, teamKills,
    postRoundKills, stuckEpisodes, engagements, stares, whiffs, utilDamageTotal,
    totalDamageAll, utilityThrownTotal, kastRoundsTotal, playerRoundSlots, counterStrafeAcc, counterStrafeTotal,
    spatial, macroKinds, utility, roundSecs, carrierAllyDists, ttd,
    stepMs, stareWhy, playerRatings, adapt, playerRows, exec,
  } = sample;
  const sideSamples = spatial.T.samples + spatial.CT.samples;
  const movingSamples = spatial.T.moving + spatial.CT.moving;
  const actorSamples = spatial.T.actorSamples + spatial.CT.actorSamples;
  const setPieces = summarizeSetPieceMatch(exec.takeSamples, exec.retakeSamples, exec.opening);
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
    ctRotationResponsePct: samplePct(adapt.farResponded, adapt.farAtCommit),
    ctStaleCallLockPct: samplePct(adapt.lockedSamples, adapt.commitSamples),
    ctEarlyMapPresencePct: samplePct(adapt.earlyCtForward, adapt.earlyCtSeconds),
    manDownIsolatedDeathPct: samplePct(adapt.manDownIsolated, adapt.manDownDeaths),
    manDownLostRoundSavePct: samplePct(adapt.manDownLostSaved, adapt.manDownLostRounds),
    executeUtilityPct: samplePct(exec.utilRounds, exec.rounds),
    flashToEntryMs: exec.flashToEntry.length ? med(exec.flashToEntry) : undefined,
    entrySpreadSec: exec.spreads.length ? med(exec.spreads) : undefined,
    executeToPlantPct: samplePct(exec.plantRounds, exec.rounds),
    playbookFidelityPct: exec.fidelity.length ? exec.fidelity.reduce((sum, v) => sum + v, 0) / exec.fidelity.length : undefined,
    ctRetakeUtilityPct: samplePct(exec.retakeUtil, exec.retakes),
    ...setPieces.metrics,
  };

  for (const key of Object.keys(metrics)) if (metrics[key] === undefined) delete metrics[key];
  const balanceCounts = { tWins, plants, postPlantTWins, prePlantTWins: tWins - postPlantTWins };
  return { mapId, roundsTotal, legacyMetrics, metrics, playerRatings, stareWhy, utility, playerRows, adapt, exec, balanceCounts,
    setPieces };
}

/** Mean Spearman rho over an attribute's stats (NaN when no stat has enough pairs). */
function fidelityRho(rows, attribute, stats) {
  const rhos = stats.map(stat => cs2SpearmanRho(rows.map(r => r[attribute]), rows.map(r => r[stat]))).filter(Number.isFinite);
  return rhos.length ? rhos.reduce((s, v) => s + v, 0) / rhos.length : NaN;
}

// The optional audit reuses each seeded match for its individual score, seed block and pooled
// score. Pool counts and raw observations before computing rates, medians or correlations.
const blockSize = Number(arg('seed-block', '0'));
if (!Number.isSafeInteger(blockSize) || blockSize < 0) throw new Error('--seed-block must be a nonnegative integer');
const seedSamples = new Map();
function mergeSamples(values) {
  const first = values[0];
  if (Array.isArray(first)) return values.flat();
  if (first instanceof Set) return new Set(values.flatMap(value => [...value]));
  if (typeof first === 'number') return values.reduce((sum, value) => sum + value, 0);
  const keys = new Set(values.flatMap(value => Object.keys(value)));
  return Object.fromEntries([...keys].map(key => [key, mergeSamples(values.map(value => value[key]).filter(v => v !== undefined))]));
}
function evaluateMap(mapId, seedList) {
  if (!blockSize) return summarizeMap(mapId, collectMap(mapId, seedList));
  const samples = seedList.map(seed => {
    const key = mapId + '/' + seed;
    if (!seedSamples.has(key)) seedSamples.set(key, collectMap(mapId, [seed]));
    return seedSamples.get(key);
  });
  return summarizeMap(mapId, samples.length === 1 ? samples[0] : mergeSamples(samples));
}
function scoreMap(mapId, seedList = seeds) {
  const run = evaluateMap(mapId, seedList);
  const { roundsTotal, legacyMetrics, playerRatings, stareWhy, utility, adapt, exec } = run;
  const metrics = { ...run.metrics };
  // Fixed bands on the 1–10 Rifling scale keep comparisons stable across seed blocks.
  const headshotKillsByRifling = [
    { band: 'low', min: 1, max: 4 },
    { band: 'mid', min: 4, max: 7 },
    { band: 'high', min: 7, max: 11 },
  ].map(({ band, min, max }) => {
    const players = run.playerRows.filter(row => row.rifling >= min && row.rifling < max);
    const kills = players.reduce((sum, row) => sum + row.kills, 0);
    const headshotKills = players.reduce((sum, row) => sum + row.headshotKills, 0);
    return { band, min, maxExclusive: max, kills, headshotKills, pct: samplePct(headshotKills, kills) ?? null };
  });
  let fidelityPlayers = 0;
  if (withFidelity) {
    const rows = [...run.playerRows, ...(fidelitySeeds.length ? evaluateMap(mapId, fidelitySeeds).playerRows : [])];
    fidelityPlayers = rows.length;
    Object.assign(metrics, {
      fidelityRifling: fidelityRho(rows, 'rifling', ['rifleHs', 'quickDamage']),
      fidelitySniping: fidelityRho(rows, 'sniping', ['sniperHit']),
      fidelityEntry: fidelityRho(rows, 'entry', ['openingWin']),
      fidelityUtility: fidelityRho(rows, 'utility', ['utilSuccess', 'utilImpact']),
      fidelityPositioning: fidelityRho(rows, 'positioning', ['survival', 'kast']),
    });
  }
  const legacyScorecard = scoreCs2MatchRealism(legacyMetrics);
  const eightScorecard = scoreCs2MatchRealism(without(metrics, [...ADAPTATION_KEYS, ...FIDELITY_KEYS, ...EXECUTION_KEYS]));
  const scorecard = scoreCs2MatchRealism(metrics);
  const avgRating = Math.round((playerRatings.reduce((s, r) => s + r.rating, 0) / Math.max(1, playerRatings.length)) * 100) / 100;
  const topStares = Object.entries(stareWhy).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return {
    mapId,
    exhibitionMap: exhibitionMap && mapId === 'fontessa',
    rounds: roundsTotal,
    overall: scorecard.overall,
    legacyOverall: legacyScorecard.overall,
    eightPillarOverall: eightScorecard.overall,
    fidelityPlayers,
    headshotKillsByRifling,
    grade: scorecard.grade,
    avgPlayerRating: avgRating,
    pillars: scorecard.pillars.map(p => ({ id: p.id, label: p.label, score: p.score, weight: p.weight })),
    weakestMetrics: scorecard.weakestMetrics,
    topStares,
    balanceCounts: run.balanceCounts,
    utilityCounts: utility,
    adaptationCounts: adapt,
    executionCounts: { rounds: exec.rounds, utilRounds: exec.utilRounds, plantRounds: exec.plantRounds, spreads: exec.spreads.length, flashEntries: exec.flashToEntry.length, retakes: exec.retakes, retakeUtil: exec.retakeUtil },
    setPieces: run.setPieces,
    metrics,
  };
}

const results = maps.map(mapId => scoreMap(mapId));
const breakdown = blockSize ? maps.map(mapId => ({
  mapId,
  blocks: Array.from({length: Math.ceil(seeds.length / blockSize)}, (_, i) => {
    const block = seeds.slice(i * blockSize, (i + 1) * blockSize);
    return { seeds: block, result: scoreMap(mapId, block) };
  }),
  perSeed: seeds.map(seed => ({ seed, eight: scoreMap(mapId, [seed]).eightPillarOverall })),
})) : undefined;
const combine = key => Math.round((results.reduce((s, r) => s + r[key], 0) / results.length) * 10) / 10;
const combinedOverall = combine('overall');
const combinedEightOverall = combine('eightPillarOverall');
const combinedLegacyOverall = combine('legacyOverall');

if (asJson) {
  console.log(JSON.stringify({ combinedOverall, combinedEightOverall, combinedLegacyOverall, results, breakdown }, null, 2));
} else {
  console.log(`\n=== CS2 REALISM SCORECARD (All ${results[0]?.pillars.length ?? 0} pillars: ${combinedOverall}/100 | 8-Pillar: ${combinedEightOverall}/100 | Legacy 7-Pillar: ${combinedLegacyOverall}/100) ===`);
  for (const r of results) {
    console.log(`\n[${r.mapId.toUpperCase()}${r.exhibitionMap ? ' EXHIBITION' : ''}] Overall: ${r.overall}/100 (${r.grade}) [8-Pillar: ${r.eightPillarOverall} | 7-Pillar: ${r.legacyOverall}] | Avg HLTV-style Rating: ${r.avgPlayerRating} | Rounds: ${r.rounds}${r.fidelityPlayers ? ` | Fidelity players: ${r.fidelityPlayers}` : ''}`);
    for (const p of r.pillars) console.log(`  - ${p.label.padEnd(36)} ${String(p.score).padStart(5)}/100 (weight ${Math.round(p.weight * 100)} pts before normalization)`);
    console.log('  Weakest metrics (Polish targets):');
    for (const w of r.weakestMetrics.slice(0, 8)) {
      console.log(`    * ${w.key.padEnd(28)} val=${String(w.value).padStart(6)}  score=${String(w.score).padStart(3)}/100  (ideal ${w.ideal[0]}–${w.ideal[1]}, ref: ${w.proRef})`);
    }
    if (r.topStares.length) console.log('  Top stare states:', r.topStares.map(([k, v]) => `${k}=${v}`).join(', '));
    const b = r.balanceCounts;
    console.log(`  Side balance: T wins ${b.tWins}/${r.rounds}, plants ${b.plants}/${r.rounds}, T wins after plant ${b.postPlantTWins}/${b.plants}, T wins without a plant ${b.prePlantTWins}/${r.rounds - b.plants}`);
    const a = r.adaptationCounts;
    console.log(`  Adaptation samples: far CTs at commit ${a.farAtCommit} (responded ${a.farResponded}), lock ${a.lockedSamples}/${a.commitSamples}, early CT forward ${a.earlyCtForward}/${a.earlyCtSeconds}, man-down T deaths ${a.manDownDeaths} (isolated ${a.manDownIsolated}), man-down lost rounds ${a.manDownLostRounds} (saved ${a.manDownLostSaved})`);
    const x = r.executionCounts;
    console.log(`  Execution samples: executes ${x.rounds} (utility first ${x.utilRounds}, planted ${x.plantRounds}, spreads ${x.spreads}), flash entries ${x.flashEntries}, retakes ${x.retakes} (utility first ${x.retakeUtil})`);
    for (const [kind, sites] of Object.entries({ takes: r.setPieces.takes, retakes: r.setPieces.retakes })) for (const s of sites) {
      const routes = Object.entries(s.patterns).map(([route, count]) => `${route} ×${count}`).join(', ');
      console.log(`  ${s.site} ${kind}: coordinated ${s.coordinated}/${s.attempts}, converted ${s.converted}/${s.attempts}, routes resolved ${s.routed}/${s.attempts}, multi-entrance ${s.multiEntrance}/${s.multiEligible}, different route pairs ${s.differentRoutePairs}/${s.routePairs}${routes ? ` | ${routes}` : ''}`);
    }
    const { T: earlyT, CT: earlyCt } = r.setPieces.opening;
    console.log(`  Opening T: effective utility ${earlyT.effective}/${earlyT.throws}, smokes enabling crossings ${earlyT.protectedCrossings}/${earlyT.smokes}, contested zones secured ${earlyT.securedZones}/${earlyT.contestedZones}`);
    console.log(`  Opening CT: effective utility ${earlyCt.effective}/${earlyCt.throws}, smokes delaying pushes ${earlyCt.delayingSmokes}/${earlyCt.smokes}, contested zones secured ${earlyCt.securedZones}/${earlyCt.contestedZones}`);
    console.log('  Headshot kills by Rifling:', r.headshotKillsByRifling.map(b => b.band + '=' + (b.pct === null ? 'n/a' : b.pct.toFixed(1) + '%') + ' (' + b.headshotKills + '/' + b.kills + ')').join(', '));
    if (r.fidelityPlayers) console.log('  Fidelity rho:', FIDELITY_KEYS.map(k => `${k.replace('fidelity', '')}=${Number.isFinite(r.metrics[k]) ? r.metrics[k].toFixed(2) : 'n/a'}`).join(', '));
  }
}
