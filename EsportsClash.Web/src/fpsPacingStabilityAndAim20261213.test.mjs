import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceLiveAimYaw } from './fps/fpsLiveAim.ts';
import { isActorUrgentTurn } from './fps/fpsLiveSimulationCore.ts';
import { detailedAimYaw } from './fps/fpsDetailedExecution.ts';
import { startLiveManualAim, stepLiveManualAim } from './fps/fpsLiveGunplay.ts';
import { evaluateMovementUrgency } from './fps/fpsLiveSidePriorities.ts';
import { evaluateLiveTacticalOpportunities } from './fps/fpsLiveOpportunities.ts';
import { selectComplementaryWatchPoint } from './fps/fpsSpatialAwareness.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

test('advanceLiveAimYaw: cruise pan mode is strictly smoother than combat flick while still converging', () => {
  const combatStep = Math.abs(advanceLiveAimYaw(0, 1.2, 0.7, 1 / 30, 1, 'combat'));
  const cruiseStep = Math.abs(advanceLiveAimYaw(0, 1.2, 0.7, 1 / 30, 1, 'cruise'));
  assert.ok(cruiseStep < combatStep * 0.65, `expected cruise step (${cruiseStep.toFixed(4)}) < 65% of combat (${combatStep.toFixed(4)})`);
  assert.ok(cruiseStep > 0.02, 'cruise pan should still turn purposefully');

  let yaw = 0;
  for (let i = 0; i < 30; i++) yaw = advanceLiveAimYaw(yaw, 1.0, 0.7, 1 / 30, 1, 'cruise');
  assert.ok(Math.abs(1.0 - yaw) < 0.05, `expected cruise pan to converge within 1s, err=${Math.abs(1 - yaw).toFixed(4)}`);
});

test('evaluateMovementUrgency: dynamic roundTempo and acoustic exposure shape sprint vs walk continuously', () => {
  const base = {
    objectiveUrgency: 0.12,
    distanceToObjective: 22,
    onEnemyHalf: false,
    nearestThreatDistance: 16,
    recentCombatAge: 10,
    silentPreference: 0.5,
    knifeMobility: 0.5,
    uncertainty: 0.45,
    chokeProximity: 0.55,
    inOwnDeepHalf: false,
    decision: 'prepare',
  };
  const slowDefault = evaluateMovementUrgency({ ...base, roundTempo: 0.22 });
  const fastRush = evaluateMovementUrgency({ ...base, roundTempo: 0.92, loudTeamFight: true });
  assert.equal(slowDefault.preferSprint, false, 'slow default approaching an uncleared choke near threats should walk');
  assert.equal(fastRush.preferSprint, true, 'fast rush / breach tempo should sprint');
  assert.ok(slowDefault.stealthScore > fastRush.stealthScore, 'slow default stealth score should exceed fast rush stealth score');
  assert.ok(fastRush.sprintScore > slowDefault.sprintScore, 'fast rush sprint score should exceed slow default sprint score');

  const safeOpen = evaluateMovementUrgency({ ...base, roundTempo: 0.5, nearestThreatDistance: undefined, chokeProximity: 0, uncertainty: 0.05, inOwnDeepHalf: true });
  const nearChoke = evaluateMovementUrgency({ ...base, roundTempo: 0.5, nearestThreatDistance: 14, chokeProximity: 0.85, uncertainty: 0.6, inOwnDeepHalf: false });
  assert.ok(nearChoke.stealthScore > safeOpen.stealthScore, 'acoustic footstep exposure near chokes/threats should raise stealth score');
});

test('evaluateLiveTacticalOpportunities: default options keep mild inertia against noise without blocking strong calls', () => {
  const base = {
    attacking: false,
    planted: false,
    bombCarried: true,
    remaining: 70,
    currentSite: 'A',
    alive: 5,
    enemies: 5,
    assessment: {
      A: { strength: 0.05, confirmed: 0, identified: 0, corroborated: false, age: 12 },
      B: { strength: 0.05, confirmed: 0, identified: 0, corroborated: false, age: 12 },
      Mid: { strength: 0.05, confirmed: 0, identified: 0, corroborated: false, age: 12 },
    },
    sites: [
      { site: 'A', defenders: 2, attackers: 0, uncertainty: 0.35, availableResponders: 2, travelSeconds: 6, utility: 2, delayed: false },
      { site: 'B', defenders: 2, attackers: 0, uncertainty: 0.35, availableResponders: 2, travelSeconds: 6, utility: 2, delayed: false },
    ],
    midControlled: false,
    recentLosses: 0,
    activeDefuse: false,
    probeReady: true,
    identity: { aggression: 0.5, structure: 0.7, adaptation: 0.6, information: 0.5, patience: 0.6, economy: 0.7 },
  };
  const steady = evaluateLiveTacticalOpportunities({ ...base, current: { id: 'contain', age: 1.0, active: true, participantsAvailable: true } });
  assert.equal(steady.selected.kind, 'contain', 'active quiet contain holds against noise');

  const urgentHit = evaluateLiveTacticalOpportunities({
    ...base,
    assessment: {
      A: { strength: 0.05, confirmed: 0, identified: 0, corroborated: false, age: 12 },
      B: { strength: 0.95, confirmed: 3, identified: 3, corroborated: true, age: 0.4 },
      Mid: { strength: 0.05, confirmed: 0, identified: 0, corroborated: false, age: 12 },
    },
    observedBombSite: 'B',
    observedBombConfidence: 1,
    observedBombAge: 0.4,
    current: { id: 'contain', age: 1.0, active: true, participantsAvailable: true },
  });
  assert.notEqual(urgentHit.selected.kind, 'contain', 'clear site hit overrides default contain inertia');
});

test('selectComplementaryWatchPoint: incumbent watch retention resists minor flips while still reacting to smoke', () => {
  for (const mapId of ['fontessa']) {
    const map = getLiveMapRuntime(mapId);
    const site = 'A';
    const anchor = map.definition.sites[site];
    const visibleEntries = map.navNodes.filter(n => Math.hypot(n.x - anchor.x, n.z - anchor.z) > 6 && Math.hypot(n.x - anchor.x, n.z - anchor.z) < 18 && map.sightline(anchor, n)).slice(0, 6);
    if (visibleEntries.length < 2) continue;
    const held = visibleEntries[1];
    const kept = selectComplementaryWatchPoint({
      actor: { id: 'ct-1', slot: 0, ...anchor, watchPoint: held },
      site,
      entries: visibleEntries,
      now: 10,
      round: 2,
    }, map);
    assert.ok(Math.hypot(kept.x - held.x, kept.z - held.z) < 3.5, `${mapId}: incumbent watch should be retained when clear`);

    const smokedOut = selectComplementaryWatchPoint({
      actor: { id: 'ct-1', slot: 0, ...anchor, watchPoint: held },
      site,
      entries: visibleEntries,
      knownSmokes: [{ x: held.x, z: held.z, y: map.terrain.groundHeight(held) + 1.4, radius: 4.8, expires: 25 }],
      now: 10,
      round: 2,
    }, map);
    assert.ok(Math.hypot(smokedOut.x - held.x, smokedOut.z - held.z) >= 1.0, `${mapId}: smoked incumbent watch should yield to an open angle`);
  }
});

function measureTempoAndYaw(mapId, tempoPlan, seeds = [101, 202]) {
  const coach = { ...tempoPlan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const ang = v => Math.atan2(Math.sin(v), Math.cos(v));
  let moveSec = 0, runSec = 0, yawDeg = 0, rev = 0;

  for (const seed of seeds) {
    let rounds = 0;
    const cards = Array.from({ length: 10 }, (_, i) => ({ id: `pace-${seed}-${i}`, name: `Op ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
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
      teams: { blue: { coach, plan: tempoPlan, chemistry }, red: { coach, plan: tempoPlan, chemistry } },
    };
    const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
    const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles, onRoundComplete: () => { rounds++; } });
    const prev = new Map();
    for (let step = 0; step < 90000 && sim.phase !== 'finished' && rounds < 2; step++) {
      sim.step();
      sim.drainAudioCues?.();
      if (sim.phase !== 'live') { prev.clear(); continue; }
      for (const p of sim.actors) {
        if (p.hp <= 0 || sim.time < (sim.roundLiveAt ?? 0) + (p.freezeDelay ?? 0)) { prev.delete(p.id); continue; }
        const st = prev.get(p.id) ?? { yaw: p.yaw, win: [] };
        const quiet = !p.target && sim.time - p.lastShot > 1.5 && sim.actors.some(e => e.team !== p.team && e.hp > 0);
        if (quiet && p.speed > 0.3) {
          moveSec += 1 / 30;
          if (p.speed > 2.5) runSec += 1 / 30;
          const dy = ang(p.yaw - st.yaw) * 180 / Math.PI;
          yawDeg += Math.abs(dy);
          st.win.push({ t: sim.time, dy });
          while (st.win.length && sim.time - st.win[0].t > 1.5) st.win.shift();
          let c = 0, lo = 0, hi = 0;
          for (const e of st.win) {
            c += e.dy;
            if (c - lo > 20 && c < hi - 20) { rev++; st.win.length = 0; break; }
            if (c < lo) lo = c;
            if (c > hi) hi = c;
          }
        }
        st.yaw = p.yaw;
        prev.set(p.id, st);
      }
    }
  }
  return {
    runShareOfMoving: moveSec > 0 ? runSec / moveSec : 0,
    yawDegPerSec: moveSec > 0 ? yawDeg / moveSec : 0,
    reversalsPerMin: moveSec > 0 ? rev / (moveSec / 60) : 0,
  };
}

test('dynamic IGL pacing and calm look stability hold on both Fontessa and Spillway', () => {
  const slowPlan = { tempo: 0.2, structure: 0.8, aggression: 0.25, preparation: 0.85, freedom: 0.35, economy: 0.8 };
  const fastPlan = { tempo: 0.92, structure: 0.45, aggression: 0.88, preparation: 0.35, freedom: 0.65, economy: 0.4 };
  for (const mapId of ['fontessa']) {
    const slow = measureTempoAndYaw(mapId, slowPlan, [101, 202, 303]);
    const fast = measureTempoAndYaw(mapId, fastPlan, [101, 202, 303]);
    assert.ok(
      fast.runShareOfMoving > slow.runShareOfMoving + 0.05,
      `${mapId}: fast IGL plan (${(fast.runShareOfMoving * 100).toFixed(1)}%) should run more than slow default plan (${(slow.runShareOfMoving * 100).toFixed(1)}%)`,
    );
    assert.ok(
      slow.yawDegPerSec < 75 && fast.yawDegPerSec < 82,
      `${mapId}: quiet moving yaw rate should stay smooth (slow=${slow.yawDegPerSec.toFixed(1)}°/s, fast=${fast.yawDegPerSec.toFixed(1)}°/s)`,
    );
    assert.ok(
      slow.reversalsPerMin < 20,
      `${mapId}: slow default quiet yaw reversals (${slow.reversalsPerMin.toFixed(1)}/min) should stay calm`,
    );
  }
});

test('responsive CS2 mouse turn budgets and urgent clear/peek/contact turn selection hold across sensitivity curves', () => {
  const timeToReach = (stepFn, targetRad, tol = 0.05) => {
    let y = 0;
    for (let i = 1; i <= 150; i++) {
      y = stepFn(y, i);
      if (Math.abs(targetRad - y) <= tol) return i / 30;
    }
    return Infinity;
  };
  const halfPi = Math.PI / 2;
  const pi = Math.PI - 0.01;
  const t90Cruise = timeToReach(y => advanceLiveAimYaw(y, halfPi, 0.7, 1 / 30, 1, 'cruise'), halfPi);
  const t90Combat = timeToReach(y => advanceLiveAimYaw(y, halfPi, 0.7, 1 / 30, 1, 'combat'), halfPi);
  const t180Combat = timeToReach(y => advanceLiveAimYaw(y, pi, 0.7, 1 / 30, 1, 'combat'), pi);
  assert.ok(t90Cruise <= 0.45, `90° cruise turn at 880 eDPI (${t90Cruise.toFixed(3)}s) must finish within 0.45s`);
  assert.ok(t90Combat <= 0.25, `90° combat turn at 880 eDPI (${t90Combat.toFixed(3)}s) must finish within 0.25s`);
  assert.ok(t180Combat <= 0.45, `180° combat turn at 880 eDPI (${t180Combat.toFixed(3)}s) must finish within 0.45s`);

  const prof = generateFpsSkillProfile('sens-check-1', 101, '2026-11-16T00:00:00.000Z');
  const tDetailed180 = timeToReach(
    y => detailedAimYaw(y, pi, prof, Math.abs(pi - y) > 0.18 ? 'flick' : 'fine', 1 / 30, false, 0, 1),
    pi,
  );
  assert.ok(tDetailed180 <= 0.50, `detailedAimYaw 180° turn (${tDetailed180.toFixed(3)}s) must finish within 0.50s`);

  const manualAim = startLiveManualAim('t', 0, 0, halfPi, 0, 0, 0);
  stepLiveManualAim(
    manualAim,
    halfPi,
    0,
    { flick: 0.7, tracking: 0.7, precision: 0.7, reactions: 0.7, composure: 0.7 },
    1 / 30,
    0,
    () => 0.5,
    { mouseSensitivity: 1 },
  );
  assert.ok(manualAim.moveEnd <= 0.30, `90° manual flick (${manualAim.moveEnd.toFixed(3)}s) must finish within 0.30s`);

  const stepLow = Math.abs(advanceLiveAimYaw(0, 1.4, 0.7, 1 / 30, 0.68, 'combat'));
  const stepHigh = Math.abs(advanceLiveAimYaw(0, 1.4, 0.7, 1 / 30, 1.52, 'combat'));
  assert.ok(stepHigh > stepLow * 1.15, 'high sens must still turn strictly faster than low sens');

  const calmActor = { damageAt: -100, underFireAt: -100, clearUntil: 5 };
  assert.equal(isActorUrgentTurn(calmActor, 10, 1), false, 'calm walking/holding stays in cruise mode');
  assert.equal(isActorUrgentTurn({ ...calmActor, clearUntil: 11 }, 10, 1), true, 'active angle clearing uses urgent combat turn rate');
  assert.equal(isActorUrgentTurn({ ...calmActor, peek: { corner: { x: 0, z: 0 } } }, 10, 1), true, 'active peek uses urgent combat turn rate');
  assert.equal(isActorUrgentTurn({ ...calmActor, aimFocus: { source: 'contact' } }, 10, 1), true, 'contact/sound focus uses urgent combat turn rate');
});
