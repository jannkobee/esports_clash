// Wave 0A decision-lifecycle probe for the live 3D simulation (diagnostic only; engine source is not modified).
//
// Measures, per seeded headless match: decide() cadence per actor-second, scheduled vs early wakes and the source
// line of each wake, softmax resampling and decision flips with and without new evidence, goal churn and reversals,
// RNG draws per stream and per calling method, IGL evaluation passes and order changes, team-report delivery and
// report->decide latency, weapon switches, utility-preparation cancellations, oscillation (path >> displacement) and
// step/evaluator CPU percentiles.
//
// Instrumentation wraps instance methods and RNG streams by pure delegation (same values, same order), so a probed
// run must reproduce an unprobed run exactly; `--check-determinism` verifies that on the same seed.
// Two ablations are DIAGNOSTIC BEHAVIOUR CHANGES, used only to attribute causes, never as a fix:
//   --think-scale=X   multiply every nextThinkInterval() result by X (the original still draws its jitter)
//   --sticky-roll     reuse the actor's previous softmax roll when no material evidence arrived since its last decide
//                     (the original stream is still advanced, so every other draw is unchanged in position)
// Observation-only option (no behaviour change):
//   --goal-attribution  for every goal change > 3 m, record which plan field changed in the same decide (team order,
//                     job, territory task, tactical choice, approach, perch, smoke lineup, p.decision) or none
//                     ("same-plan": the plan kept its key and its point moved), plus intent-text transitions
//   --ownership       (Wave 0B increment 2, P19/P22) record every p.decision write made outside that actor's own
//                     decide(), by source line, and whether the actor's next decide keeps or replaces it and whether
//                     the engine's evidence revision moved in between; and tally early wakes by source against
//                     whether the think carried new evidence (probe signature, and the engine revision where present)
//   --commitment      (Wave 0B increment 3, P18) carrier-mode changes per carrier-minute (and advance<->trail flips),
//                     and why commitments ended (the engine's p.commitmentEnd, where present)
//   --reassessment    (Wave 1, P2) per side: IGL opportunity passes split into cadence / evidence bypass / poked
//                     (an outside write pulled the cadence forward) / fallen-site / pause-start; observation->order
//                     latency (a new enemy contact delivered to the evaluating caller, until the team order key changes);
//                     order->first physical response (first responder whose goal moves > 3 m toward the order target,
//                     or who closes 2 m on it; responders already within 6 m are skipped)
//   --waits           (Wave 1, P10) every actor-second at speed < 0.2 outside fights, classed productive
//                     (objective, utility, scored hold, coordinated wait, peek) or unproductive (blocked, stalled path,
//                     unexplained hold, other), by side
//   --lifecycle       (Wave 2, P11 step 5; P4 budget) per live actor-second: beliefs by information type (confirmed:
//                     own sight under 3 s; communicated: delivered by a teammate; last-known: older own sight; suspected:
//                     sound, damage or utility), live angle clears, zone statuses per team with their mean uncertainty,
//                     and the sector-exposure cache size at the end of each seed
//   --opportunity     (Wave 4, P13 step 4) decomposition of the opportunity-cost terms: every live call of
//                     responsibilityLoss, objectiveLateness and utilityReserveValue, by side and by the consumer line that
//                     charged it (calls, share non-zero, mean when non-zero, max); pure delegation, no behaviour change
//   --forecast        (P24, P14 coordination) teammate ETA error: every live forecastTeammate() call is followed until the
//                     teammate comes within 2.5 m of the forecast point (error = actual − forecast seconds), dies, or
//                     has not arrived by 2 × ETA + 6 s; reported by confidence band (calibration of §68's confidence).
//                     Bounded: one pending forecast per teammate and point, at most 300 pending; pure delegation
//   --authority       (ActorBrain Phase 0, 2026-12-17) who writes each actor's goal and path: writes and >3 m goal changes
//                     by engine method, the share of live actor-seconds each method was in charge of the current goal,
//                     ticks where two methods wrote the same goal, and every coop task's last observed status by kind;
//                     pure observation (property interception), no behaviour change
//   --commit-ends     (Wave 1, P10/P18) lifecycle of tactical choices (by phase), T approach goals (probeGoal) and
//                     follow links: how each ended (the engine's recorded reason, or expired / replaced / cleared when
//                     nothing was recorded) and how long it lasted
//
// Usage (from EsportsClash.Web):
//   node --experimental-strip-types scripts/probe-decision-lifecycle.mjs [--map=fontessa] [--seeds=101,202]
//        [--rounds=8] [--think-scale=1] [--sticky-roll] [--goal-attribution] [--ownership] [--commitment]
//        [--reassessment] [--waits] [--commit-ends] [--authority] [--coop-plan] [--lifecycle] [--opportunity] [--forecast] [--json=FILE] [--check-determinism]
import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from '../src/fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from '../src/fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from '../src/fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from '../src/fps/fpsSkillProfile.ts';
import { liveIntelBeliefs } from '../src/fps/fpsLiveIntel.ts';
import { liveSectorCacheSize } from '../src/fps/fpsLivePositionDanger.ts';
import { countPlanBlackboardConflicts } from '../src/fps/fpsLiveBlackboard.ts';

const arg = (k, f) => process.argv.find(v => v.startsWith(`--${k}=`))?.split('=')[1] ?? f;
const flag = k => process.argv.includes(`--${k}`);
const mapId = arg('map', 'fontessa');
const seeds = arg('seeds', '101,202').split(',').map(Number);
const roundsPerSeed = Number(arg('rounds', '8'));
const thinkScale = Number(arg('think-scale', '1'));
const stickyRoll = flag('sticky-roll');
const goalAttribution = flag('goal-attribution');
const ownership = flag('ownership');
const commitment = flag('commitment');
const reassess = flag('reassessment');
const waits = flag('waits');
const commitEnds = flag('commit-ends');
const lifecycle = flag('lifecycle');
const opportunity = flag('opportunity');
const forecast = flag('forecast');
const coopPlan = flag('coop-plan');
const authority = flag('authority');
const jsonOut = arg('json', '');
const DT = 1 / 30;

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };

function makeSim(seed, onRound) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `probe-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles, onRoundComplete: onRound });
}

// ---- small stats helpers ----
const pct = (arr, q) => { if (!arr.length) return NaN; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + .5))]; };
const summary = arr => ({ n: arr.length, mean: arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(4) : NaN, p50: +pct(arr, .5)?.toFixed?.(4), p95: +pct(arr, .95)?.toFixed?.(4), p99: +pct(arr, .99)?.toFixed?.(4), max: arr.length ? +arr.reduce((m, v) => v > m ? v : m, -Infinity).toFixed(4) : NaN });
const inc = (obj, key, by = 1) => { obj[key] = (obj[key] ?? 0) + by; };

/** Run one seed unprobed and return a hash of everything observable, for the determinism check. */
function plainRun(seed) {
  const rounds = [];
  const sim = makeSim(seed, r => rounds.push(r));
  const h = createHash('sha256');
  for (let step = 0; step < 600000 && sim.phase !== 'finished' && rounds.length < roundsPerSeed; step++) {
    sim.step(); sim.drainAudioCues?.();
    if (step % 15 === 0) for (const p of sim.actors) h.update(`${p.x.toFixed(4)},${p.z.toFixed(4)},${p.hp},${p.decision};`);
  }
  h.update(JSON.stringify(sim.score));
  return { hash: h.digest('hex').slice(0, 16), score: { ...sim.score }, rounds: rounds.length };
}

function probedRun(seed, out) {
  const rounds = [];
  const sim = makeSim(seed, r => rounds.push(r));
  probeSim = sim;
  const h = createHash('sha256');
  const ctx = [];
  const top = () => ctx[ctx.length - 1] ?? 'stepJobs';
  const now = () => sim.time;
  const live = () => sim.phase === 'live';

  // ---- method timing / context wrappers (pure delegation) ----
  const timed = ['decide', 'perceive', 'move', 'callFromInformation', 'reassessTacticalOpportunity', 'callFallenSiteRotation', 'updateExecute', 'updateRetake',
    'updateRoundDuties', 'refreshRoundDuties', 'stepGrenades', 'preAim', 'chooseEquipment', 'useInformationUtility', 'usePostPlantUtility', 'chooseDefensePosition',
    'selectTacticalApproach', 'executeGoal', 'hearBombTick', 'perceivedBombRemaining', 'damage', 'stepPostRound', 'completePlant', 'nextThinkInterval',
    'learnedContactMotion', 'applyMotion', 'updateAiming', 'manualAimPoint', 'stepDuelMovement', 'throwUtility', 'prepareFlashTeam', 'objective', 'hear', 'reactToIncomingFire', 'updateDuelAimAndFire', 'stepLiveDrops', 'fire', 'tryInformationFire', 'tryPredictionPrefire', 'chooseSaveSpot', 'observeIntel', 'senseInterval'];
  const cost = {};
  for (const name of timed) {
    const orig = sim[name];
    if (typeof orig !== 'function') { out.missingHooks.add(name); continue; }
    sim[name] = function (...args) {
      ctx.push(name); const t0 = performance.now();
      try { return orig.apply(this, args); }
      finally { const dt = performance.now() - t0; ctx.pop(); if (live()) { const c = cost[name] ??= { calls: 0, ms: 0, samples: [] }; c.calls++; c.ms += dt; if (c.samples.length < 200000) c.samples.push(dt); } }
    };
  }

  // ---- RNG streams: count draws per stream x calling method; optional sticky softmax roll ----
  const lastRoll = new Map(), lastRollSig = new Map();
  let decideActor;
  for (const stream of ['random', 'worldRandom', 'decisionRandom', 'observationRandom', 'executionRandom', 'movementRandom', 'learningRandom', 'mechanicsRandom']) {
    const orig = sim[stream];
    if (typeof orig !== 'function') continue;
    sim[stream] = () => {
      const v = orig();
      const where = top();
      if (live()) inc(out.rng, `${stream} <- ${where}`);
      if ((stream === 'decisionRandom' || stream === 'random') && where === 'decide' && decideActor) {
        // The direct tactical-action draw inside decide() (moved to decisionRandom in Wave 0B inc 4).
        if (live()) out.softmaxRolls++;
        if (stickyRoll) {
          const sig = decideActor.__sig;
          if (lastRollSig.get(decideActor.id) === sig && lastRoll.has(decideActor.id)) return lastRoll.get(decideActor.id);
          lastRoll.set(decideActor.id, v); lastRollSig.set(decideActor.id, sig);
        }
      }
      return v;
    };
  }

  // ---- nextThink interception: scheduled vs early wakes, wake source lines ----
  const due = new Map(), wakeSrc = new Map(), justDecided = new Set();
  const srcOf = () => {
    const lines = new Error().stack.split('\n').slice(2);
    for (const l of lines) {
      const m = l.match(/at (?:FpsLiveSimulation\.|Object\.)?([\w$.<>]+) .*fpsLiveSimulation\.ts:(\d+)/);
      if (m && !m[1].includes('set')) return `${m[1]}:${m[2]}`;
    }
    return 'other';
  };
  for (const p of sim.actors) {
    let value = p.nextThink;
    Object.defineProperty(p, 'nextThink', {
      configurable: true, enumerable: true,
      get() { return value; },
      set(v) {
        if (justDecided.has(p.id)) { justDecided.delete(p.id); due.set(p.id, v); value = v; return; }
        if (v < value - 1e-9) { const s = srcOf(); wakeSrc.set(p.id, s); if (live()) inc(out.wakeWrites, s); }
        value = v;
      },
    });
  }

  // ---- p.decision writes outside the actor's own decide() (observation only) ----
  const deciding = new Set(), pendingExternal = new Map();
  if (ownership) for (const p of sim.actors) {
    let value = p.decision;
    Object.defineProperty(p, 'decision', {
      configurable: true, enumerable: true,
      get() { return value; },
      set(v) {
        if (!deciding.has(p.id) && live()) {
          const s = srcOf();
          inc(out.externalWrites, `${s} ${v}${v === value ? ' (same)' : ''}`);
          pendingExternal.set(p.id, { src: s, value: v, at: now(), rev: p.evidenceRevision, sig: signature(p) });
        }
        value = v;
      },
    });
  }

  // ---- ActorBrain Phase 0: who writes each actor's goal and path (observation only) ----
  // Attributes every assignment to the innermost named FpsLiveSimulation method on the stack. Values pass through
  // unchanged, so behaviour and every RNG draw are identical (checked by --check-determinism).
  const goalOwner = new Map(), tickWriters = new Map();
  if (authority) {
    Error.stackTraceLimit = Math.max(Error.stackTraceLimit, 40);
    const writerOf = () => {
      for (const l of new Error().stack.split('\n').slice(2)) {
        const m = l.match(/at (?:FpsLiveSimulation\.)?([\w$]+) (?:\[as [\w$]+\] )?\(.*fpsLiveSimulation\.ts:(\d+)/);
        if (m) return { method: m[1], line: `${m[1]}:${m[2]}` };
      }
      return { method: 'other', line: 'other' };
    };
    for (const p of sim.actors) {
      for (const field of ['goal', 'path']) {
        let value = p[field];
        Object.defineProperty(p, field, {
          configurable: true, enumerable: true,
          get() { return value; },
          set(v) {
            if (live()) {
              const w = writerOf(), sideKey = p.attacking ? 'T' : 'CT', a = out.authority;
              inc(a[`${field}Writes`], `${sideKey} ${w.method}`);
              if (field === 'goal') {
                inc(a.goalWriteLines, `${sideKey} ${w.line}`);
                const moved = v && (!value || Math.hypot(v.x - value.x, v.z - value.z) > 3);
                if (moved) { inc(a.goalChanges, `${sideKey} ${w.method}`); inc(a.goalChangeLines, `${sideKey} ${w.line}`); goalOwner.set(p.id, w.line); }
                if (!v) goalOwner.set(p.id, `${w.line} (cleared)`);
                // Distinct methods writing this actor's goal within one tick, in write order (last one wins).
                const tw = tickWriters.get(p.id);
                if (!tw || tw.at !== now()) tickWriters.set(p.id, { at: now(), methods: [w.method] });
                else if (!tw.methods.includes(w.method)) {
                  tw.methods.push(w.method);
                  if (tw.methods.length === 2) a.contendedTicks++;
                  inc(a.contention, `${sideKey} ${tw.methods.at(-2)} > ${w.method}`);
                }
              }
            }
            value = v;
          },
        });
      }
    }
  }

  // ---- evidence signature (material evidence only; unchanged repeated visibility is not new) ----
  const deliveredTo = new Map();
  const origObserve = sim.observeIntel;
  const callerOf = {}, callerSeen = new Map(), pendingEvidence = {}, lastPassSet = {}, lastPassKind = {};
  sim.observeIntel = function (p, contact, ...rest) {
    if (contact?.via || (contact?.source && contact.source !== 'sight')) deliveredTo.set(p.id, (deliveredTo.get(p.id) ?? 0) + 1);
    if (reassess && live() && contact?.enemyId && callerOf[p.team] === p.id && !sim.confirmedDeaths?.has?.(contact.enemyId)) {
      const key = `${p.team}:${contact.enemyId}`, last = callerSeen.get(key);
      callerSeen.set(key, now());
      if ((last === undefined || now() - last > 5) && pendingEvidence[p.team] === undefined) pendingEvidence[p.team] = { at: now(), source: contact.via ? 'report' : contact.source ?? '?' };
    }
    return origObserve.call(this, p, contact, ...rest);
  };
  const orderKey = team => { const o = sim.informationOrders[team]; return `${o.mode}:${o.site ?? ''}:${o.opportunityId ?? ''}`; };
  // Plan fields that can explain a goal change; read-only.
  const planOf = p => ({ order: orderKey(p.team), duty: p.roundDuty?.duty ?? '', territory: p.territoryTask ? `${p.territoryTask.zoneId}:${p.territoryTask.role}` : '',
    choice: p.tacticalChoice?.key ?? '', approach: p.probeGoal ?? '', perch: p.perchGoal?.id ?? '', lineup: p.smokeLineupId ?? '', decision: p.decision ?? '', intent: p.intent ?? '' });
  const intentTemplate = s => s.replace(/Operative \d+/g, 'X').replace(/\d+(\.\d+)?/g, '#').slice(0, 80);
  const causeOf = (a, b) => ['order', 'duty', 'territory', 'choice', 'approach', 'perch', 'lineup', 'decision'].find(k => a[k] !== b[k]) ?? 'same-plan';
  const signature = p => [p.contactAt, p.damageAt, orderKey(p.team), (p.noticedEnemies ?? []).map(e => e.id).sort().join('+'), p.target ?? '', p.roundDuty?.duty ?? '', deliveredTo.get(p.id) ?? 0, sim.bomb.status].join('|');

  // ---- decide wrapper: cadence, flips, goal churn, latency ----
  const lastDecide = new Map(), lastSig = new Map(), decisionSince = new Map(), pendingDelivery = new Map();
  const timedDecide = sim.decide;
  sim.decide = function (p) {
    const t = now(), isLive = live();
    const scheduledDue = due.get(p.id);
    const early = scheduledDue !== undefined && t < scheduledDue - 1e-9 && lastDecide.has(p.id);
    const src = early ? (wakeSrc.get(p.id) ?? 'unknown') : 'scheduled';
    const beforeDecision = p.decision, beforeGoal = p.goal ? { ...p.goal } : undefined, beforeChoice = p.tacticalChoice?.key;
    const sig = signature(p); p.__sig = sig;
    const planBefore = goalAttribution ? planOf(p) : undefined;
    const material = lastSig.get(p.id) !== sig;
    const revBefore = p.evidenceRevision, episodeBefore = p.decisionEpisode;
    decideActor = p; deciding.add(p.id);
    try { return timedDecide.call(this, p); }
    finally {
      decideActor = undefined; deciding.delete(p.id); justDecided.add(p.id); wakeSrc.delete(p.id);
      if (isLive && ownership) {
        const revMoved = revBefore === undefined ? 'n/a' : p.evidenceRevision !== revBefore ? 'rev' : 'norev';
        inc(out.wakeEvidence, `${early ? src : 'scheduled'} | ${material ? 'material' : 'quiet'} | ${revMoved}`);
        const ext = pendingExternal.get(p.id);
        if (ext) {
          pendingExternal.delete(p.id);
          const kept = p.decision === ext.value ? 'kept' : `replaced->${p.decision}`;
          const extRev = ext.rev === undefined ? 'n/a' : p.evidenceRevision !== ext.rev ? 'rev-moved' : 'rev-same';
          const reopened = episodeBefore === undefined && p.decisionEpisode === undefined ? 'n/a' : p.decisionEpisode !== episodeBefore ? 'episode-reopened' : 'episode-held';
          inc(out.externalOutcome, `${ext.src} ${ext.value} | ${kept} | ${extRev} | ${reopened}`);
          inc(out.externalOutcomeShort, `${ext.src} ${ext.value} | ${kept === 'kept' ? 'kept' : 'replaced'}`);
          out.externalToDecide.push(now() - ext.at);
        }
      }
      if (isLive) {
        const s = out[p.attacking ? 'T' : 'CT'];
        s.decides++; if (early) { s.earlyDecides++; inc(out.earlyBySource, src); }
        if (!material) s.noEvidenceDecides++;
        if (lastDecide.has(p.id)) s.thinkGaps.push(t - lastDecide.get(p.id));
        if (beforeDecision !== p.decision) {
          s.decisionChanges++;
          if (!material) s.quietDecisionChanges++;
          inc(out.decisionTransitions, `${beforeDecision}->${p.decision}`);
          if (decisionSince.has(p.id)) s.decisionDurations.push(t - decisionSince.get(p.id));
          decisionSince.set(p.id, t);
        } else if (!decisionSince.has(p.id)) decisionSince.set(p.id, t);
        if (beforeChoice !== p.tacticalChoice?.key && beforeChoice !== undefined) s.choiceChanges++;
        if (beforeGoal && p.goal && Math.hypot(beforeGoal.x - p.goal.x, beforeGoal.z - p.goal.z) > 3) {
          s.goalChanges++; if (!material) s.quietGoalChanges++;
          const a = Math.hypot(beforeGoal.x - p.x, beforeGoal.z - p.z), b = Math.hypot(p.goal.x - p.x, p.goal.z - p.z);
          const reversal = a > 2.2 && b > .5 && ((beforeGoal.x - p.x) * (p.goal.x - p.x) + (beforeGoal.z - p.z) * (p.goal.z - p.z)) / (a * b) < .25;
          if (reversal) { s.goalReversals++; if (!material) s.quietGoalReversals++; }
          if (planBefore) {
            const after = planOf(p), cause = causeOf(planBefore, after), tag = `${p.attacking ? 'T' : 'CT'} ${material ? 'evidence' : 'quiet'} ${cause}`;
            inc(out.goalCause, tag); if (reversal) inc(out.reversalCause, tag);
            if (!material) inc(out.goalIntentPairs, `${p.attacking ? 'T' : 'CT'} ${cause}: ${intentTemplate(planBefore.intent)} => ${intentTemplate(after.intent)}`);
            if (!material && reversal) inc(out.reversalIntentPairs, `${p.attacking ? 'T' : 'CT'} ${cause}: ${intentTemplate(planBefore.intent)} => ${intentTemplate(after.intent)}`);
          }
        }
        if (pendingDelivery.has(p.id)) { s.reportToDecide.push(t - pendingDelivery.get(p.id)); pendingDelivery.delete(p.id); }
      }
      lastDecide.set(p.id, t); lastSig.set(p.id, sig);
    }
  };
  if (thinkScale !== 1) {
    const orig = sim.nextThinkInterval;
    sim.nextThinkInterval = function (p) { return orig.call(this, p) * thinkScale; };
  }

  // ---- utility-preparation cancellations ----
  for (const name of ['cancelUtilityPreparation', 'releaseUtilityPreparation']) {
    const orig = sim[name];
    sim[name] = function (p, ...rest) {
      if (live() && p.utilityPreparation) { if (name === 'cancelUtilityPreparation') inc(out.utilityCancelBy, srcOf()); else out.utilityReleases++; }
      return orig.call(this, p, ...rest);
    };
  }
  // ---- P13 step 4: opportunity-cost terms by consumer (pure delegation) ----
  if (opportunity) for (const term of ['responsibilityLoss', 'objectiveLateness', 'utilityReserveValue']) {
    const orig = sim[term];
    if (typeof orig !== 'function') { out.missingHooks.add(term); continue; }
    sim[term] = function (p, ...rest) {
      const value = orig.call(this, p, ...rest);
      if (live()) {
        const t = out.opportunityTerms[`${term} ${p.attacking ? 'T' : 'CT'} ${srcOf()}`] ??= { calls: 0, nonzero: 0, sum: 0, max: 0 };
        t.calls++;
        if (value > 0) { t.nonzero++; t.sum += value; t.max = Math.max(t.max, value); }
      }
      return value;
    };
  }
  // ---- P24: teammate ETA error by forecast confidence (pure delegation; followed in the step loop) ----
  const pendingForecasts = new Map();
  const band = c => c >= .75 ? '0.75-1' : c >= .5 ? '0.50-0.75' : c >= .3 ? '0.30-0.50' : '0-0.30';
  if (forecast) {
    const orig = sim.forecastTeammate;
    if (typeof orig !== 'function') out.missingHooks.add('forecastTeammate');
    else sim.forecastTeammate = function (viewer, mate, point, ...rest) {
      const r = orig.call(this, viewer, mate, point, ...rest);
      const key = `${mate.id}@${Math.round(point.x)},${Math.round(point.z)}`;
      if (live() && r && Number.isFinite(r.eta) && !pendingForecasts.has(key)) {
        if (pendingForecasts.size >= 300) out.forecasts.dropped++;
        else pendingForecasts.set(key, { mate, point: { x: point.x, z: point.z }, at: now(), eta: r.eta, band: band(r.confidence ?? 1), side: mate.attacking ? 'T' : 'CT' });
      }
      return r;
    };
  }
  // ---- IGL evaluation passes ----
  const origReassess = sim.reassessTacticalOpportunity;
  sim.reassessTacticalOpportunity = function (p, ...rest) {
    const before = sim.nextOpportunityAt[p.team];
    const r = origReassess.call(this, p, ...rest);
    if (live()) { const s = out[p.attacking ? 'T' : 'CT']; s.iglCalls++; if (sim.nextOpportunityAt[p.team] !== before) s.iglPasses++; }
    if (reassess) {
      callerOf[p.team] = p.id;
      const after = sim.nextOpportunityAt[p.team], sideKey = p.attacking ? 'T' : 'CT';
      if (fallenAnswered) { if (live()) inc(out.reassessPasses, `${sideKey} fallen-site`); lastPassKind[p.team] = 'fallen-site'; }
      else if (after !== before) {
        const pause = p.planAssessmentAt !== undefined && after === p.planAssessmentAt;
        const poked = lastPassSet[p.team] !== undefined && before < lastPassSet[p.team] - 1e-9;
        const kind = pause ? 'pause-start' : now() < before - 1e-9 ? 'bypass' : lastPassKind[p.team] === 'pause-start' ? 'pause-end' : poked ? 'poked' : 'cadence';
        if (live()) inc(out.reassessPasses, `${sideKey} ${kind}`);
        lastPassKind[p.team] = kind;
      }
      lastPassSet[p.team] = after; fallenAnswered = false;
    }
    return r;
  };
  let fallenAnswered = false;
  if (reassess) {
    const origFallen = sim.callFallenSiteRotation;
    sim.callFallenSiteRotation = function (...args) { const r = origFallen.apply(this, args); if (r) fallenAnswered = true; return r; };
  }
  if (coopPlan) {
    for (const fn of ['commitTeamPlan', 'reviseTeamPlan', 'abandonTeamPlan']) {
      const orig = sim[fn];
      if (typeof orig !== 'function') { out.missingHooks.add(fn); continue; }
      sim[fn] = function (team, ...rest) {
        const res = orig.apply(this, [team, ...rest]);
        if (live()) {
          const sd = team === sim.attackTeam ? 'T' : 'CT';
          if (fn === 'commitTeamPlan') {
            inc(out.coopPlan.commits, `${sd} ${res.mode}`);
            if (res.planId) out.coopPlan.planKeysSeen.add(res.planId);
          } else if (fn === 'reviseTeamPlan') {
            const bump = rest[3] !== false;
            if (bump) inc(out.coopPlan.revisions, sd);
          } else if (fn === 'abandonTeamPlan') {
            inc(out.coopPlan.abandonments, sd);
            inc(out.coopPlan.cancelReasons, `${sd}: ${rest[0] ?? 'unknown'}`);
          }
        }
        return res;
      };
    }
    const origRepair = sim.repairTeamPlan;
    if (typeof origRepair === 'function') {
      sim.repairTeamPlan = function (team, ...rest) {
        const ok = origRepair.apply(this, [team, ...rest]);
        if (ok && live()) inc(out.coopPlan.partialRepairs, team === sim.attackTeam ? 'T' : 'CT');
        return ok;
      };
    }
  }

  // ---- per-tick sampling ----
  const equipped = new Map(), trail = new Map(), lastOrderKey = {}, orderSince = {}, seenReports = new Map(), lastEnd = new Map(), lastMode = new Map();
  const responseTrackers = [], choiceState = new Map(), approachState = new Map(), followState = new Map();
  let lastRound = -1;
  for (let step = 0; step < 600000 && sim.phase !== 'finished' && rounds.length < roundsPerSeed; step++) {
    const before = new Set(sim.reports);
    for (const r of sim.reports) if (!seenReports.has(r)) seenReports.set(r, now());
    const t0 = performance.now();
    sim.step();
    const stepMs = performance.now() - t0;
    sim.drainAudioCues?.();
    if (step % 15 === 0) for (const p of sim.actors) h.update(`${p.x.toFixed(4)},${p.z.toFixed(4)},${p.hp},${p.decision};`);
    if (sim.round !== lastRound) { lastRound = sim.round; trail.clear(); lastDecide.clear(); decisionSince.clear(); pendingDelivery.clear(); lastSig.clear(); for (const k of Object.keys(lastOrderKey)) delete lastOrderKey[k];
      for (const k of Object.keys(pendingEvidence)) delete pendingEvidence[k]; for (const k of Object.keys(lastPassSet)) delete lastPassSet[k]; for (const k of Object.keys(lastPassKind)) delete lastPassKind[k];
      callerSeen.clear(); goalOwner.clear(); tickWriters.clear(); responseTrackers.length = 0; choiceState.clear(); approachState.clear(); followState.clear(); }
    if (!live()) { out.stepMsOther.push(stepMs); continue; }
    out.stepMsLive.push(stepMs);
    // report deliveries (removed from the queue during this step)
    for (const r of before) if (!sim.reports.includes(r)) {
      out.reportDelay.push(r.at - r.contact.observed);
      out.reportQueueAge.push(now() - (seenReports.get(r) ?? now()));
      for (const a of sim.actors) if (a.team === r.team && a.id !== r.source && a.hp > 0 && !pendingDelivery.has(a.id)) pendingDelivery.set(a.id, now());
    }
    for (const team of ['blue', 'red']) {
      const key = orderKey(team), side = team === sim.attackTeam ? 'T' : 'CT';
      if (lastOrderKey[team] !== undefined && lastOrderKey[team] !== key) {
        out[side].orderChanges++; out[side].orderDurations.push(now() - orderSince[team]); orderSince[team] = now();
        if (reassess) {
          const ev = pendingEvidence[team];
          if (ev) { (out.obsToOrder[side] ??= []).push(now() - ev.at); inc(out.obsToOrderSource, `${side} ${ev.source}`); delete pendingEvidence[team]; }
          for (const tr of responseTrackers) if (tr.team === team && !tr.done) { tr.done = true; inc(out.responseOutcome, `${side} ${tr.mode} superseded`); }
          const o = sim.informationOrders[team];
          const target = o.point ?? (o.site ? sim.map.definition.sites[o.site] : undefined);
          const members = sim.actors.filter(a => a.team === team && a.hp > 0 && (o.responders ?? []).includes(a.id))
            .filter(a => !target || Math.hypot(a.x - target.x, a.z - target.z) > 6)
            .map(a => ({ id: a.id, goal: a.goal ? { x: a.goal.x, z: a.goal.z } : undefined, dist: target ? Math.hypot(a.x - target.x, a.z - target.z) : 0 }));
          if (members.length) responseTrackers.push({ team, side, mode: o.mode, at: now(), target, members, done: false });
          else inc(out.responseOutcome, `${side} ${o.mode} no-eligible-responder`);
        }
      }
      if (lastOrderKey[team] === undefined) orderSince[team] = now();
      lastOrderKey[team] = key;
      if (coopPlan) {
        const ord = sim.informationOrders[team];
        inc(out.coopPlan.statusSamples, `${side} ${ord.status ?? 'unset'}`, DT);
        const conflicts = countPlanBlackboardConflicts(sim.teamBlackboard(team), now());
        if (conflicts > out.coopPlan.blackboardReservationConflicts) out.coopPlan.blackboardReservationConflicts = conflicts;
        if (ord.coop) {
          let concurrentActive = 0;
          for (const task of ord.coop.tasks) {
            const tk = `${ord.planId}|${task.id}`;
            if (task.status === 'accepted' || task.status === 'in_progress') {
              concurrentActive++;
              out.coopPlan.acceptedTaskKeys.add(tk);
            } else if (task.status === 'rejected') {
              out.coopPlan.rejectedTaskKeys.add(tk);
            } else if (task.status === 'interrupted') {
              out.coopPlan.interruptedTaskKeys.add(tk);
            } else if (task.status === 'completed') {
              if (task.physicalVerified) out.coopPlan.verifiedTaskKeys.add(tk);
            } else if (task.status === 'failed') {
              out.coopPlan.failedTaskKeys.add(tk);
            }
          }
          if (concurrentActive > out.coopPlan.maxConcurrentActiveTasks) out.coopPlan.maxConcurrentActiveTasks = concurrentActive;
        }
        for (const p of sim.actors) {
          if (p.team !== team || p.hp <= 0 || !ord.planId) continue;
          if (p.heardPlanId !== ord.planId && now() < (ord.readyAt ?? 0) - 1e-6 && p.commitmentEnd?.reason === 'order' && p.commitmentEnd.at >= (ord.issuedAt ?? Infinity) - 1e-6) {
            const stamp = `${p.id}|${ord.planId}|${p.commitmentEnd.at.toFixed(4)}`;
            if (!out.coopPlan.preCommsWipeKeys.has(stamp)) {
              out.coopPlan.preCommsWipeKeys.add(stamp);
              out.coopPlan.preCommsCommitmentWipes++;
            }
          }
        }
      }
      if (reassess && pendingEvidence[team] && now() - pendingEvidence[team].at > 15) { inc(out.obsToOrderSource, `${side} unanswered-15s`); delete pendingEvidence[team]; }
    }
    if (reassess) for (const tr of responseTrackers) {
      if (tr.done) continue;
      if (now() - tr.at > 12) { tr.done = true; inc(out.responseOutcome, `${tr.side} ${tr.mode} none-12s`); continue; }
      for (const m of tr.members) {
        const a = sim.actors.find(x => x.id === m.id);
        if (!a || a.hp <= 0) continue;
        let responded = false;
        if (a.goal && m.goal && Math.hypot(a.goal.x - m.goal.x, a.goal.z - m.goal.z) > 3)
          responded = !tr.target || Math.hypot(a.goal.x - tr.target.x, a.goal.z - tr.target.z) < Math.hypot(m.goal.x - tr.target.x, m.goal.z - tr.target.z) - 1;
        if (!responded && tr.target && m.dist - Math.hypot(a.x - tr.target.x, a.z - tr.target.z) >= 2) responded = true;
        if (responded) { tr.done = true; (out.orderToResponse[`${tr.side} ${tr.mode}`] ??= []).push(now() - tr.at); inc(out.responseOutcome, `${tr.side} ${tr.mode} responded`); break; }
      }
    }
    if (reassess) for (let i = responseTrackers.length - 1; i >= 0; i--) if (responseTrackers[i].done) responseTrackers.splice(i, 1);
    if (commitEnds) for (const p of sim.actors) {
      const sideKey = p.attacking ? 'T' : 'CT';
      const endOf = (map, kind, reason) => { const st = map.get(p.id); inc(out.commitEnds, `${sideKey} ${kind}: ${reason}`); (out.commitDurations[`${sideKey} ${kind}`] ??= []).push(now() - st.start); map.delete(p.id); };
      if (p.hp <= 0) {
        const c = choiceState.get(p.id); if (c) endOf(choiceState, c.phase, 'death');
        if (approachState.has(p.id)) endOf(approachState, 'approach', 'death');
        if (followState.has(p.id)) endOf(followState, 'follow', 'death');
        continue;
      }
      // tactical choice (by phase)
      const tc = p.tacticalChoice, cur = tc ? `${tc.phase}|${tc.key}` : undefined, prev = choiceState.get(p.id);
      if (prev && prev.key !== cur) {
        const ce = p.commitmentEnd;
        const recorded = ce && ce.at >= prev.start - 1e-9 && ce.at !== prev.endAtStart && ce.kind === prev.phase;
        const rev = (p.evidenceRevision ?? 0) !== prev.rev ? 'rev-moved' : 'rev-same';
        endOf(choiceState, prev.phase, recorded ? ce.reason : now() >= prev.until - 1e-9 ? 'expired' : `${tc ? 'replaced' : 'cleared'}-unrecorded (${rev})`);
      }
      if (tc && !choiceState.has(p.id)) choiceState.set(p.id, { key: cur, phase: tc.phase, start: now(), until: tc.until, endAtStart: p.commitmentEnd?.at, rev: p.evidenceRevision ?? 0 });
      else if (tc) choiceState.get(p.id).until = tc.until;
      // T approach goal
      const ap = approachState.get(p.id);
      const apUntil = p.tacticalChoice?.phase === 'approach' ? p.tacticalChoice.until : undefined;
      if (ap && ap.key !== p.probeGoal) endOf(approachState, 'approach', p.probeVisited?.has?.(ap.key) ? 'arrived' : ap.until !== undefined && now() >= ap.until - 1e-9 ? 'timer' : p.probeGoal === undefined ? 'cleared' : 'replaced');
      if (p.probeGoal !== undefined && !approachState.has(p.id)) approachState.set(p.id, { key: p.probeGoal, start: now(), until: apUntil });
      else if (p.probeGoal !== undefined) approachState.get(p.id).until = apUntil;
      // follow link
      const fl = followState.get(p.id), fid = p.follow?.id;
      if (fl && fl.key !== fid) {
        const lead = sim.actors.find(a => a.id === fl.key);
        endOf(followState, 'follow', lead && lead.hp <= 0 ? 'leader-dead' : now() >= fl.until - 1e-9 ? 'timer' : fid === undefined ? 'cleared' : 'switched');
      }
      if (fid !== undefined && !followState.has(p.id)) followState.set(p.id, { key: fid, start: now(), until: p.follow.until });
      else if (fid !== undefined) followState.get(p.id).until = p.follow.until;
    }
    if (authority) {
      for (const p of sim.actors) if (p.hp > 0) inc(out.authority.ownerSeconds, `${p.attacking ? 'T' : 'CT'} ${goalOwner.get(p.id) ?? 'round-start'}`, DT);
      for (const team of ['blue', 'red']) {
        const ord = sim.informationOrders[team];
        if (ord.coop) for (const task of ord.coop.tasks)
          out.authority.taskLast.set(`${ord.planId}|${task.id}`, { side: team === sim.attackTeam ? 'T' : 'CT', kind: task.kind, status: task.status, verified: !!task.physicalVerified });
      }
    }
    if (forecast) for (const [key, f] of pendingForecasts) {
      const row = () => out.forecasts.byBand[`${f.side} ${f.band}`] ??= { forecasts: 0, reached: 0, died: 0, roundEnd: 0, notReached: 0, errors: [] };
      const end = outcome => { const b = row(); b.forecasts++; b[outcome]++; pendingForecasts.delete(key); };
      if (!live()) end('roundEnd');
      else if (f.mate.hp <= 0) end('died');
      else if (Math.hypot(f.mate.x - f.point.x, f.mate.z - f.point.z) < 2.5) { row().errors.push(now() - f.at - f.eta); end('reached'); }
      else if (now() - f.at > 2 * f.eta + 6) end('notReached');
    }
    if (lifecycle && sim.phase === 'live') {
      for (const p of sim.actors) {
        if (p.hp <= 0) continue;
        out.lifecycle.actorSeconds += DT;
        for (const b of liveIntelBeliefs(p.intel, sim.time)) {
          const kind = b.via ? 'communicated' : b.source === 'sight' ? (b.age < 3 ? 'confirmed' : 'last-known') : 'suspected';
          out.lifecycle.beliefs[kind] = (out.lifecycle.beliefs[kind] ?? 0) + DT;
        }
        out.lifecycle.angleClears += (p.cleared?.size ?? 0) * DT;
      }
      for (const team of ['blue', 'red']) for (const rec of Object.values(sim.territory[team].zones)) {
        const z = out.lifecycle.zones[rec.status] ??= { seconds: 0, uncertainty: 0 };
        z.seconds += DT; z.uncertainty += (rec.uncertainty ?? 1) * DT;
      }
    }
    if (commitment) for (const p of sim.actors) {
      if (p.hp <= 0) continue;
      const endAt = p.commitmentEnd?.at;
      if (endAt !== undefined && lastEnd.get(p.id) !== endAt) { lastEnd.set(p.id, endAt); inc(out.commitmentEnds, `${p.commitmentEnd.kind}:${p.commitmentEnd.reason}`); }
      const territoryEndAt = p.territoryEnd?.at;
      if (territoryEndAt !== undefined && lastEnd.get(`${p.id}:territory`) !== territoryEndAt) { lastEnd.set(`${p.id}:territory`, territoryEndAt); inc(out.commitmentEnds, `territory:${p.territoryEnd.reason}`); }
      if (!p.bomb) continue;
      out.carrierSeconds += DT;
      const mode = p.carrierMode, prevMode = lastMode.get(p.id);
      if (prevMode !== undefined && mode !== undefined && prevMode !== mode) { out.carrierModeChanges++; inc(out.carrierTransitions, `${prevMode}->${mode}`); }
      if (mode !== undefined) lastMode.set(p.id, mode);
    }
    for (const p of sim.actors) {
      if (p.hp <= 0) continue;
      const s = out[p.attacking ? 'T' : 'CT'];
      s.actorSeconds += DT;
      const fighting = !!p.target || now() - (p.lastShot ?? -99) < 2 || now() - p.damageAt < 2;
      // weapon switches
      const prev = equipped.get(p.id);
      if (prev !== undefined && prev !== p.equipped) { s.weaponSwitches++; const util = x => ['flash', 'smoke', 'he', 'incendiary', 'bomb'].includes(x); inc(out.switchKinds, util(p.equipped) ? 'to_utility' : util(prev) ? 'from_utility' : p.equipped === 'knife' || prev === 'knife' ? 'knife' : 'gun_gun'); }
      equipped.set(p.id, p.equipped);
      if (fighting) continue;
      s.quietSeconds += DT;
      if (p.speed < .2) { s.stillSeconds += DT; inc(out.stillActions, `${p.attacking ? 'T' : 'CT'} ${p.action ?? '?'}`, DT); if (waits) inc(out.waitClass, `${p.attacking ? 'T' : 'CT'} ${classifyWait(p)}`, DT); }
      // oscillation: path length vs net displacement over a 4 s window, sampled every 0.5 s
      let tr = trail.get(p.id); if (!tr) { tr = []; trail.set(p.id, tr); }
      if (step % 15 === 0) {
        tr.push({ x: p.x, z: p.z, t: now() }); while (tr.length && now() - tr[0].t > 4.01) tr.shift();
        if (tr.length >= 8) {
          let path = 0; for (let i = 1; i < tr.length; i++) path += Math.hypot(tr[i].x - tr[i - 1].x, tr[i].z - tr[i - 1].z);
          const net = Math.hypot(tr.at(-1).x - tr[0].x, tr.at(-1).z - tr[0].z);
          if (path > 4 && net < path * .3) {
            s.oscillatingSeconds += .5;
            const spawn = sim.map.definition.spawns[p.attacking ? 'attackers' : 'defenders'];
            if (Math.hypot(p.x - spawn.x, p.z - spawn.z) < 22 && sim.liveElapsed > 12) s.spawnOscillatingSeconds += .5;
          }
        }
      }
    }
  }
  h.update(JSON.stringify(sim.score));
  out.score.push({ seed, ...sim.score, rounds: rounds.length, hash: h.digest('hex').slice(0, 16) });
  for (const r of rounds) { out.rounds++; if (r.winner === r.attackTeam || r.winnerSide === 'T' || r.attackersWon) out.tWins++; if (r.planted) out.plants++; }
  for (const [k, v] of Object.entries(cost)) { const c = out.cost[k] ??= { calls: 0, ms: 0, samples: [] }; c.calls += v.calls; c.ms += v.ms; for (const x of v.samples.slice(0, 100000)) c.samples.push(x); }
  if (forecast) out.forecasts.pendingAtEnd += pendingForecasts.size;
  if (lifecycle) out.lifecycle.sectorCache.push({ seed, entries: liveSectorCacheSize(sim.map) });
  return { hash: out.score.at(-1).hash, roundsDone: rounds.length, roundSample: rounds[0] };
}

const side = () => ({ actorSeconds: 0, quietSeconds: 0, stillSeconds: 0, oscillatingSeconds: 0, spawnOscillatingSeconds: 0,
  decides: 0, earlyDecides: 0, noEvidenceDecides: 0, decisionChanges: 0, quietDecisionChanges: 0, choiceChanges: 0, goalChanges: 0, quietGoalChanges: 0,
  goalReversals: 0, quietGoalReversals: 0, weaponSwitches: 0, iglCalls: 0, iglPasses: 0, orderChanges: 0,
  thinkGaps: [], decisionDurations: [], reportToDecide: [], orderDurations: [] });
const out = { forecasts: { byBand: {}, dropped: 0, pendingAtEnd: 0 }, opportunityTerms: {}, lifecycle: { actorSeconds: 0, beliefs: {}, angleClears: 0, zones: {}, sectorCache: [] }, T: side(), CT: side(), rng: {}, plants: 0, carrierSeconds: 0, carrierModeChanges: 0, carrierTransitions: {}, commitmentEnds: {}, externalWrites: {}, externalOutcome: {}, externalOutcomeShort: {}, externalToDecide: [], wakeEvidence: {}, wakeWrites: {}, goalCause: {}, reversalCause: {}, goalIntentPairs: {}, reversalIntentPairs: {}, earlyBySource: {}, decisionTransitions: {}, utilityCancelBy: {}, utilityReleases: 0,
  switchKinds: {}, stillActions: {}, reportDelay: [], reportQueueAge: [], stepMsLive: [], stepMsOther: [], cost: {}, softmaxRolls: 0,
  score: [], rounds: 0, tWins: 0, missingHooks: new Set(),
  coopPlan: { commits: {}, revisions: {}, abandonments: {}, partialRepairs: {}, cancelReasons: {}, statusSamples: {}, planKeysSeen: new Set(), acceptedTaskKeys: new Set(), rejectedTaskKeys: new Set(), interruptedTaskKeys: new Set(), verifiedTaskKeys: new Set(), failedTaskKeys: new Set(), maxConcurrentActiveTasks: 0, blackboardReservationConflicts: 0, preCommsCommitmentWipes: 0, preCommsWipeKeys: new Set() },
  authority: { goalWrites: {}, pathWrites: {}, goalWriteLines: {}, goalChanges: {}, goalChangeLines: {}, ownerSeconds: {}, contention: {}, contendedTicks: 0, taskLast: new Map() },
  reassessPasses: {}, obsToOrder: {}, obsToOrderSource: {}, orderToResponse: {}, responseOutcome: {}, waitClass: {}, commitEnds: {}, commitDurations: {} };

/** Why a quiet, still actor is still (waits flag). Read-only. */
function classifyWait(p) {
  const action = p.action ?? '';
  const order = probeSim?.informationOrders?.[p.team];
  const goalDist = p.goal ? Math.hypot(p.goal.x - p.x, p.goal.z - p.z) : 0;
  const t = probeSim?.time ?? 0;
  if (p.channel > 0 || /Plant|Defus|Preparing C4/.test(action)) return 'productive:objective';
  if (p.utilityPreparation || /Equipping (smoke|flash|he|incendiary|molotov)|lineup|lane utility|smoke edge|Dropping|Throwing|Pin/.test(action)) return 'productive:utility';
  if (/Blocked|traffic|Stuck|Unstick/i.test(action)) return 'unproductive:blocked';
  if (/Jiggle|peek/i.test(action)) return 'productive:peek';
  if (/flank timing|Readying departure|Waiting|Holding for|Staging|Regroup/i.test(action) || (p.retakeWaitUntil ?? -1) > t || (order?.readyAt ?? -1) > t) return 'productive:coordinated-wait';
  if (/Holding|holding|Watching|Anchoring|Guarding/.test(action)) {
    const planned = !!(p.tacticalChoice || p.perchGoal || p.territoryTask || (order && ['hold', 'recheck'].includes(order.mode) && (order.responders ?? []).includes(p.id)));
    return planned && goalDist < 2.5 ? 'productive:scored-hold' : planned ? 'unproductive:hold-short-of-goal' : 'unproductive:unexplained-hold';
  }
  if ((p.path?.length ?? 0) > 0 && goalDist > 2.5) return 'unproductive:stalled-path';
  return `unproductive:other(${action.replace(/Operative \d+/g, 'X').slice(0, 40)})`;
}
let probeSim;
const determinism = [];
for (const seed of seeds) {
  const probed = probedRun(seed, out);
  if (flag('check-determinism')) {
    if (thinkScale !== 1 || stickyRoll) throw Error('Determinism check requires no ablation flags.');
    const plain = plainRun(seed);
    determinism.push({ seed, probed: probed.hash, plain: plain.hash, identical: probed.hash === plain.hash });
  }
  if (!out.roundKeys && probed.roundSample) out.roundKeys = Object.keys(probed.roundSample);
}

// ---- report ----
const perSec = (n, s) => +(n / Math.max(1e-9, s)).toFixed(4);
const sideReport = s => ({
  actorSeconds: +s.actorSeconds.toFixed(1), quietShare: +(s.quietSeconds / s.actorSeconds).toFixed(3), stillShareOfQuiet: +(s.stillSeconds / s.quietSeconds).toFixed(3),
  oscillatingShareOfQuiet: +(s.oscillatingSeconds / s.quietSeconds).toFixed(4), spawnOscillatingSeconds: s.spawnOscillatingSeconds,
  decidesPerActorSecond: perSec(s.decides, s.actorSeconds), earlyShare: +(s.earlyDecides / s.decides).toFixed(3), noEvidenceShare: +(s.noEvidenceDecides / s.decides).toFixed(3),
  decisionChangesPerActorMinute: perSec(s.decisionChanges * 60, s.actorSeconds), quietDecisionChangesPerActorMinute: perSec(s.quietDecisionChanges * 60, s.actorSeconds),
  quietShareOfDecisionChanges: +(s.quietDecisionChanges / Math.max(1, s.decisionChanges)).toFixed(3),
  tacticalChoiceChangesPerActorMinute: perSec(s.choiceChanges * 60, s.actorSeconds),
  goalChangesPerActorMinute: perSec(s.goalChanges * 60, s.actorSeconds), quietGoalChangesPerActorMinute: perSec(s.quietGoalChanges * 60, s.actorSeconds),
  goalReversalsPerActorMinute: perSec(s.goalReversals * 60, s.actorSeconds), quietGoalReversalsPerActorMinute: perSec(s.quietGoalReversals * 60, s.actorSeconds),
  weaponSwitchesPerActorMinute: perSec(s.weaponSwitches * 60, s.actorSeconds),
  iglEvaluatorCalls: s.iglCalls, iglEvaluationPasses: s.iglPasses, orderChanges: s.orderChanges,
  thinkGapSeconds: summary(s.thinkGaps), decisionEpisodeSeconds: summary(s.decisionDurations), reportDeliveredToDecideSeconds: summary(s.reportToDecide), orderDurationSeconds: summary(s.orderDurations),
});
const top = (obj, n = 25) => Object.fromEntries(Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, +(+v).toFixed(2)]));
const liveTicks = out.stepMsLive.length;
const report = {
  config: { mapId, seeds, roundsPerSeed, thinkScale, stickyRoll, goalAttribution, ownership, commitment, reassess, waits, commitEnds, lifecycle, opportunity, forecast, coopPlan, authority, node: process.version },
  rounds: out.rounds, tWins: out.tWins, plants: out.plants, scores: out.score, determinism,
  T: sideReport(out.T), CT: sideReport(out.CT),
  softmaxRollsPerLiveSecond: perSec(out.softmaxRolls, liveTicks * DT),
  rngDrawsPerLiveSecond: Object.fromEntries(Object.entries(out.rng).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, perSec(v, liveTicks * DT)])),
  earlyDecidesBySource: top(out.earlyBySource, 40), wakeWritesBySource: top(out.wakeWrites, 40),
  decisionTransitions: top(out.decisionTransitions, 30), utilityCancelBy: out.utilityCancelBy, utilityReleases: out.utilityReleases,
  switchKinds: out.switchKinds, stillActionsSeconds: top(out.stillActions, 25),
  reportDelaySeconds: summary(out.reportDelay), reportQueueAgeSeconds: summary(out.reportQueueAge),
  stepMsLive: summary(out.stepMsLive), stepMsOther: summary(out.stepMsOther),
  evaluatorCost: Object.fromEntries(Object.entries(out.cost).sort((a, b) => b[1].ms - a[1].ms).map(([k, c]) => [k, { calls: c.calls, callsPerLiveSecond: perSec(c.calls, liveTicks * DT), totalMs: +c.ms.toFixed(1), msPerLiveSecond: perSec(c.ms, liveTicks * DT), ...(() => { const s = summary(c.samples); return { p50: s.p50, p95: s.p95, p99: s.p99, max: s.max }; })() }])),
  missingHooks: [...out.missingHooks], roundKeys: out.roundKeys,
  ...(goalAttribution ? { goalChangeCauses: top(out.goalCause, 60), goalReversalCauses: top(out.reversalCause, 60),
    quietGoalIntentPairs: top(out.goalIntentPairs, 40), quietReversalIntentPairs: top(out.reversalIntentPairs, 40) } : {}),
  ...(lifecycle ? { lifecycle: {
    beliefsPerActor: Object.fromEntries(Object.entries(out.lifecycle.beliefs).map(([k, v]) => [k, +(v / Math.max(1e-9, out.lifecycle.actorSeconds)).toFixed(3)])),
    angleClearsPerActor: +(out.lifecycle.angleClears / Math.max(1e-9, out.lifecycle.actorSeconds)).toFixed(3),
    zoneShare: Object.fromEntries(Object.entries(out.lifecycle.zones).map(([k, z]) => [k, { seconds: +z.seconds.toFixed(1), meanUncertainty: +(z.uncertainty / Math.max(1e-9, z.seconds)).toFixed(3) }])),
    sectorCacheEntries: out.lifecycle.sectorCache } } : {}),
  ...(forecast ? { forecastEtaError: { dropped: out.forecasts.dropped, pendingAtEnd: out.forecasts.pendingAtEnd, byBand: Object.fromEntries(Object.entries(out.forecasts.byBand).sort().map(([k, v]) => [k, {
    forecasts: v.forecasts, reachedShare: +(v.reached / Math.max(1, v.forecasts)).toFixed(3), diedShare: +(v.died / Math.max(1, v.forecasts)).toFixed(3),
    errorSeconds: summary(v.errors), absErrorSeconds: summary(v.errors.map(Math.abs)) }])) } } : {}),
  ...(opportunity ? { opportunityTerms: Object.fromEntries(Object.entries(out.opportunityTerms).sort((a, b) => b[1].calls - a[1].calls)
    .map(([k, t]) => [k, { calls: t.calls, nonzeroShare: +(t.nonzero / Math.max(1, t.calls)).toFixed(3), meanNonzero: +(t.sum / Math.max(1, t.nonzero)).toFixed(3), max: +t.max.toFixed(3) }])) } : {}),
  ...(commitment ? { carrierSeconds: +out.carrierSeconds.toFixed(1), carrierModeChangesPerCarrierMinute: perSec(out.carrierModeChanges * 60, out.carrierSeconds),
    carrierTransitions: out.carrierTransitions, commitmentEnds: out.commitmentEnds } : {}),
  ...(ownership ? { externalDecisionWrites: top(out.externalWrites, 40), externalDecisionOutcome: top(out.externalOutcome, 60),
    externalDecisionOutcomeShort: top(out.externalOutcomeShort, 40), externalWriteToNextDecideSeconds: summary(out.externalToDecide),
    wakesByEvidence: top(out.wakeEvidence, 80) } : {}),
  ...(reassess ? { reassessmentPasses: out.reassessPasses, observationToOrderSeconds: Object.fromEntries(Object.entries(out.obsToOrder).map(([k, v]) => [k, summary(v)])),
    observationToOrderSource: out.obsToOrderSource, orderToFirstResponseSeconds: Object.fromEntries(Object.entries(out.orderToResponse).map(([k, v]) => [k, summary(v)])),
    orderResponseOutcome: out.responseOutcome } : {}),
  ...(waits ? (() => {
    const bySide = {};
    for (const [k, v] of Object.entries(out.waitClass)) { const [sd, cls] = [k.slice(0, k.indexOf(' ')), k.slice(k.indexOf(' ') + 1)]; (bySide[sd] ??= {})[cls] = v; }
    const shares = Object.fromEntries(Object.entries(bySide).map(([sd, m]) => { const tot = Object.values(m).reduce((a, b) => a + b, 0); const prod = Object.entries(m).filter(([c]) => c.startsWith('productive')).reduce((a, [, v]) => a + v, 0);
      return [sd, { stillSeconds: +tot.toFixed(1), productiveShare: +(prod / Math.max(1e-9, tot)).toFixed(3), classes: Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]).map(([c, v]) => [c, +(v / tot).toFixed(3)])) }]; }));
    return { waits: shares };
  })() : {}),
  ...(commitEnds ? { commitEnds: top(out.commitEnds, 80), commitDurationSeconds: Object.fromEntries(Object.entries(out.commitDurations).map(([k, v]) => [k, summary(v)])) } : {}),
  ...(authority ? { authority: (() => {
    const a = out.authority, taskFinal = {}, taskKinds = {};
    for (const t of a.taskLast.values()) {
      inc(taskFinal, `${t.side} ${t.kind}: ${t.status}${t.status === 'completed' && t.verified ? ' (verified)' : ''}`);
      inc(taskKinds, `${t.side} ${t.kind}`);
    }
    // Owner keys are `method:line`; byMethod folds the lines together.
    const shares = (side, byMethod, n = 25) => { const acc = {};
      for (const [k, v] of Object.entries(a.ownerSeconds)) if (k.startsWith(`${side} `)) { const key = k.slice(side.length + 1); inc(acc, byMethod ? key.replace(/:\d+/, '') : key, v); }
      const tot = Object.values(acc).reduce((s, v) => s + v, 0);
      return Object.fromEntries(Object.entries(acc).sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => [k, +(v / Math.max(1e-9, tot)).toFixed(3)])); };
    return { goalWrites: top(a.goalWrites, 40), goalChanges: top(a.goalChanges, 40), pathWrites: top(a.pathWrites, 40), goalWriteLines: top(a.goalWriteLines, 40),
      goalOwnerShare: { T: shares('T', true), CT: shares('CT', true) }, goalOwnerShareByLine: { T: shares('T', false), CT: shares('CT', false) }, goalChangeLines: top(a.goalChangeLines, 40), contendedTicks: a.contendedTicks, contendedTicksPerLiveSecond: perSec(a.contendedTicks, liveTicks * DT), contention: top(a.contention, 30),
      distinctGoalWriters: new Set(Object.keys(a.goalWrites).map(k => k.slice(k.indexOf(' ') + 1))).size,
      coopTasksByKind: taskKinds, coopTaskLastStatus: Object.fromEntries(Object.entries(taskFinal).sort()) };
  })() } : {}),
  ...(coopPlan ? { coopPlan: {
    uniquePlans: out.coopPlan.planKeysSeen.size,
    commits: out.coopPlan.commits,
    revisions: out.coopPlan.revisions,
    abandonments: out.coopPlan.abandonments,
    partialRepairs: out.coopPlan.partialRepairs,
    acceptedTasks: out.coopPlan.acceptedTaskKeys.size,
    rejectedTasks: out.coopPlan.rejectedTaskKeys.size,
    interruptedTasks: out.coopPlan.interruptedTaskKeys.size,
    physicallyVerifiedTasks: out.coopPlan.verifiedTaskKeys.size,
    failedTasks: out.coopPlan.failedTaskKeys.size,
    maxConcurrentActiveTasks: out.coopPlan.maxConcurrentActiveTasks,
    blackboardReservationConflicts: out.coopPlan.blackboardReservationConflicts,
    cancelReasons: top(out.coopPlan.cancelReasons, 30),
    statusSeconds: Object.fromEntries(Object.entries(out.coopPlan.statusSamples).map(([k, v]) => [k, +v.toFixed(2)])),
    preCommsCommitmentWipes: out.coopPlan.preCommsCommitmentWipes,
  } } : {}),
};
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
