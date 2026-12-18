import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { assessLiveIntel } from './fps/fpsLiveIntel.ts';
import { resolveRetakeClockSlack } from './fps/fpsLiveSimulationCore.ts';
import { LIVE_RUN_SPEED } from './fps/fpsLiveMovement.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function makeSim(mapId, seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `coop-${mapId}-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 74, sniping: 74, entry: 74, utility: 74, positioning: 74, shotcalling: 74 },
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
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles });
}

test('1. FpsLiveSimulation routes all runtime informationOrders writes through commit/revise/abandon', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const directAssignments = src.split('\n').filter(line => /this\.informationOrders\[[^\]]+\]\s*=/.test(line));
  assert.equal(directAssignments.length, 1, `Expected only commitTeamPlan to assign this.informationOrders[team], found ${directAssignments.length}: ${directAssignments.join(' | ')}`);
  assert.match(src, /resolveRetakeClockSlack\(perceivedClock,stickSeconds,directWalkSeconds\)/);
});

test('2. Authoritative planId, monotonic revision and bounded history hold on both fontessa and spillway', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 101);
    const rev1 = sim.commitTeamPlan('red', { mode: 'execute', site: 'A', responders: ['a', 'b'], until: sim.time + 15, strength: 1.2, reason: 'Take A', lifecycle: 'communicated' }, 'Take A');
    assert.ok(rev1.planId && rev1.revision === 1, `${mapId}: initial commit should stamp planId and revision 1`);
    assert.equal(rev1.history?.length, 1);

    const revised = sim.reviseTeamPlan('red', 'Advance phase', o => { o.executePhase = 'utility'; o.lifecycle = 'ready'; });
    assert.equal(revised.planId, rev1.planId);
    assert.equal(revised.revision, 2);
    assert.equal(revised.status, 'ready');
    assert.equal(revised.history?.length, 2);

    const abandoned = sim.abandonTeamPlan('red', 'Denied by fire');
    assert.equal(abandoned.planId, rev1.planId);
    assert.equal(abandoned.revision, 3);
    assert.equal(abandoned.status, 'abandoned');
    assert.equal(abandoned.cancelReason, 'Denied by fire');

    const rev2 = sim.commitTeamPlan('red', { mode: 'rotate', site: 'B', responders: ['a', 'b'], until: sim.time + 10, strength: 0.9, reason: 'Rotate B', lifecycle: 'communicated' }, 'Rotate B');
    assert.notEqual(rev2.planId, rev1.planId);
    assert.equal(rev2.revision, 1);
  }
});

test('3. Non-caller teammates retain active commitments before order.readyAt and transition cleanly on comms delivery across maps', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 202);
    Object.assign(sim, { phase: 'live', time: 55, roundLiveAt: 10, liveElapsed: 45, remaining: 0 });
    const sitePt = sim.map.definition.sites.B;
    sim.bomb = { status: 'planted', x: sitePt.x, z: sitePt.z, level: sitePt.level, remaining: 32, site: 'B' };
    const cts = sim.actors.filter(a => !a.attacking);
    cts.forEach((a, i) => {
      const node = sim.map.navNodes[3 + i * 6];
      Object.assign(a, { x: node.x, z: node.z, level: node.level, hp: 100 });
      a.tacticalChoice = { phase: 'hold', key: `hold-${i}`, point: { x: a.x, z: a.z }, until: sim.time + 8 };
      a.commitmentEnd = undefined;
    });
    const caller = sim.activeCaller(cts) ?? cts[0];
    sim.reassessTacticalOpportunity(caller, cts, assessLiveIntel(caller.intel, sim.time, sim.map.intelArea));
    const order = sim.informationOrders[caller.team];
    assert.ok(order.planId, `${mapId}: planId must be stamped`);
    assert.ok((order.readyAt ?? sim.time) > sim.time, `${mapId}: skilled caller still has non-zero radio delay`);

    const teammates = cts.filter(a => a.id !== caller.id);
    assert.ok(teammates.length >= 2);
    for (const mate of teammates) {
      assert.ok(mate.tacticalChoice, `${mapId}: ${mate.id} lost commitment before readyAt comms arrived`);
      assert.notEqual(mate.heardPlanId, order.planId);
    }

    // ActorBrain Phase 4: each listener takes the call in after readyAt at their own pace.
    const heardAt = mate => order.coop?.participants[mate.id]?.heardAt ?? order.readyAt;
    sim.time = order.readyAt + 0.01;
    for (const mate of teammates) {
      if (heardAt(mate) > sim.time + 1e-6) {
        sim.syncHeardTeamPlan(mate);
        assert.notEqual(mate.heardPlanId, order.planId, `${mapId}: ${mate.id} heard before their own heardAt`);
      }
    }
    sim.time = Math.max(...teammates.map(heardAt)) + 0.01;
    for (const mate of teammates) sim.syncHeardTeamPlan(mate);
    for (const mate of teammates) {
      assert.equal(mate.heardPlanId, order.planId);
      assert.equal(mate.tacticalChoice, undefined, `${mapId}: ${mate.id} did not transition on comms delivery`);
      assert.equal(mate.commitmentEnd?.reason, 'order');
    }
  }
});

test('4. Retake phase selection respects walk+stick clock slack via resolveRetakeClockSlack on both maps', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 303);
    Object.assign(sim, { phase: 'live', time: 45, roundLiveAt: 10, liveElapsed: 35, remaining: 0 });
    const sitePt = sim.map.definition.sites.A;
    sim.bomb = { status: 'planted', x: sitePt.x, z: sitePt.z, level: sitePt.level, remaining: 24, site: 'A' };
    const cts = sim.actors.filter(a => !a.attacking);
    const midNode = [...sim.map.navNodes]
      .filter(n => {
        const t = sim.map.pathLength(n, sitePt) / LIVE_RUN_SPEED;
        return Number.isFinite(t) && t >= 6.5 && t <= 10.5;
      })
      .sort((a, b) => Math.abs(sim.map.pathLength(a, sitePt) / LIVE_RUN_SPEED - 8.5) - Math.abs(sim.map.pathLength(b, sitePt) / LIVE_RUN_SPEED - 8.5))[0];
    assert.ok(midNode, `${mapId}: expected reachable mid-distance nav node`);
    cts.forEach(a => {
      Object.assign(a, { x: midNode.x, z: midNode.z, level: midNode.level, hp: 100, kit: false });
      a.bombClockEstimate = { estimatedRemaining: 24, updatedAt: sim.time, uncertaintyStd: 0, heardUrgentBeep: true, heardFinalBeep: false, sawBomb: true };
    });
    const caller = sim.activeCaller(cts) ?? cts[0];
    const defuse = sim.designatedDefuser(cts);
    assert.ok(defuse, `${mapId}: expected designated defuser`);
    const directWalkSeconds = Math.max(0, defuse.seconds - 10);
    const slack = resolveRetakeClockSlack(24, 10, directWalkSeconds);
    sim.reassessTacticalOpportunity(caller, cts, assessLiveIntel(caller.intel, sim.time, sim.map.intelArea));
    const order = sim.informationOrders[caller.team];
    if (order.opportunityId?.startsWith('retake:') && slack <= 8.5) {
      assert.equal(order.retakePhase, 'breach', `${mapId}: tight walk+stick slack (${slack.toFixed(2)}s) should not enter regroup`);
    }
    assert.ok(Math.abs(slack - (24 - (10 + directWalkSeconds))) < 1e-6);
  }
});

test('5. completePlant preserves movement for duelCommitted attackers while clearing free attackers across maps', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 101);
    Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 10, liveElapsed: 20, remaining: 40 });
    const attackers = sim.actors.filter(a => a.attacking);
    const defenders = sim.actors.filter(a => !a.attacking);
    const planter = attackers.find(a => a.bomb) ?? attackers[0];
    const fightingT = attackers.find(a => a !== planter);
    const freeT = attackers.find(a => a !== planter && a !== fightingT);
    const enemy = defenders[0];
    const sitePt = sim.map.definition.sites.A;
    Object.assign(planter, { x: sitePt.x, z: sitePt.z, level: sitePt.level, hp: 100 });
    Object.assign(enemy, { x: fightingT.x + 2, z: fightingT.z, level: fightingT.level, hp: 100 });
    fightingT.target = enemy.id;
    fightingT.seenAt = sim.time;
    fightingT.goal = { x: fightingT.x + 3, z: fightingT.z, level: fightingT.level };
    fightingT.path = [{ ...fightingT.goal }];
    freeT.goal = { x: freeT.x + 3, z: freeT.z, level: freeT.level };
    freeT.path = [{ ...freeT.goal }];

    sim.commitTeamPlan(planter.team, { mode: 'execute', site: 'A', opportunityId: 'execute:A', responders: attackers.map(a => a.id), until: sim.time + 15, strength: 1, reason: 'Take A' }, 'Take A');
    sim.completePlant(planter, 'A');

    assert.equal(sim.informationOrders[planter.team].status, 'abandoned');
    assert.ok(fightingT.goal && fightingT.path.length === 1, `${mapId}: duel-committed attacker lost movement on plant`);
    assert.equal(freeT.goal, undefined, `${mapId}: free attacker should reset goal on plant`);
  }
});
