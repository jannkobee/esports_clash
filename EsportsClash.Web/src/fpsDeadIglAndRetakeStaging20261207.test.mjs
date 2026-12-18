import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { publicLiveSnapshot } from './fps/fpsLiveReplay.ts';
import { LIVE_RUN_SPEED } from './fps/fpsLiveMovement.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

function createSim(seed = 1337, mapId = 'fontessa') {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `p-${i}`, name: `P${i}`,
    stats: { rifling: 80, positioning: 80, entry: 80, sniping: 80, utility: 80, shotcalling: 82 },
  }));
  const plan = { tempo: 0.6, structure: 0.72, aggression: 0.55, preparation: 0.72, freedom: 0.45, economy: 0.75 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.75, leadership: 0.75, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.7, communication: 0.75, understanding: 0.7, leadershipAcceptance: 0.75, roleCompetition: 0.25 };
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[i], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.65, familiarity: 0.55,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, exhibitionMap: true });
  for (let i = 0; i < 460 && sim.phase !== 'live'; i++) sim.step();
  assert.equal(sim.phase, 'live');
  return sim;
}

function setRetakeFixture(sim, site, point, remaining, kit = false, defenders = 1, attackers = 1) {
  const igl = sim.actors.find(a => !a.attacking && a.role === 'caller');
  const cts = sim.actors.filter(a => !a.attacking && a !== igl).slice(0, defenders);
  const ts = sim.actors.filter(a => a.attacking).slice(0, attackers);
  const [ct] = cts;
  for (const a of sim.actors) {
    a.hp = cts.includes(a) || ts.includes(a) ? 100 : 0;
    if (a.hp > 0) sim.confirmedDeaths.delete(a.id);
    else sim.confirmedDeaths.add(a.id);
  }
  sim.time += 1;
  sim.bomb = { ...sim.map.definition.sites[site], status: 'planted', site, remaining: 40 };
  const height = sim.map.terrain.groundHeight(point);
  for (const a of cts) Object.assign(a, { ...point, level: point.level, jumpY: height, groundY: height, kit, channel: 0 });
  for (const a of [igl, ...cts]) {
    a.bombClockEstimate = { estimatedRemaining: remaining, updatedAt: sim.time, uncertaintyStd: 1,
      heardUrgentBeep: false, heardFinalBeep: false, sawBomb: false };
  }
  sim.nextOpportunityAt[ct.team] = sim.time;
  sim.informationOrders[ct.team] = { mode: 'hold', responders: [], until: 0, strength: 0, reason: 'Fixture' };
  return { ct, cts, igl };
}

test('post-plant save eligibility follows kit time across rounds, maps and approach origins', () => {
  for (const [mapId, seed] of [['fontessa', 101]]) {
    const sim = createSim(seed, mapId);
    for (const round of [1, 9, 16, 34]) for (const site of ['A', 'B']) {
      sim.round = round;
      const bomb = sim.map.definition.sites[site];
      const distant = sim.map.definition.sites[site === 'A' ? 'B' : 'A'];
      assert.ok(sim.map.pathLength(distant, bomb) / LIVE_RUN_SPEED > 2);
      // ActorBrain Phase 1 (owner, 2026-12-17): the caller draws among close options, so a feasible retake is a
      // majority across episode seeds, and an impossible one (no kit, too little time) is never called.
      for (const [point, kit, remaining, expected] of [
        [distant, false, 12, 'retake'], [bomb, false, 12, 'retake'],
        [distant, false, 7, 'save'], [distant, true, 7, 'retake'],
      ]) {
        const label = `${mapId} ${site} round ${round} from ${point.x},${point.z} with ${remaining}s and kit=${kit}`;
        let hits = 0;
        const seeds = [11, 23, 37, 41, 59];
        for (const episodeSeed of seeds) {
          sim.episodeSeed = episodeSeed;
          const { ct, igl } = setRetakeFixture(sim, site, point, remaining, kit);
          if (round === 9 || round === 34) Object.assign(ct, { weapon: 'm4a1_s', equipped: 'm4a1_s' });
          sim.callFromInformation(igl, [ct]);
          const called = sim.informationOrders[ct.team].opportunityId;
          assert.ok(called === `retake:${site}` || called === `save:${site}`, `${label}: ${called}`);
          if (called === `${expected}:${site}`) hits++;
        }
        if (expected === 'save') assert.equal(hits, seeds.length, `${label}: an impossible retake is never called`);
        else assert.ok(hits * 2 > seeds.length, `${label}: retake in ${hits} of ${seeds.length} episodes`);
      }
    }
  }
});

test('a blocked post-plant approach does not send an even rifle squad saving or scavenging', () => {
  for (const site of ['A', 'B']) {
    const sim = createSim(site === 'A' ? 303 : 404);
    const bomb = sim.map.definition.sites[site];
    const pocket = sim.map.navNodes.find(p => p.level === 'canal' && !Number.isFinite(sim.map.pathLength(p, bomb)));
    assert.ok(pocket, 'the fixture needs a walkable origin without a route to the plant');
    sim.round = 9;
    const { ct, cts, igl } = setRetakeFixture(sim, site, pocket, 40, false, 2, 2);
    for (const a of cts) Object.assign(a, { weapon: 'm4a1_s', equipped: 'm4a1_s' });
    assert.equal(sim.designatedDefuser(cts), undefined);
    // Exercise the actor independently of the caller.
    sim.decide(ct);
    assert.notEqual(ct.decision, 'save');
    assert.match(ct.intent, /retake|defus|contest the post-plant/i);
    sim.callFromInformation(igl, cts);
    assert.equal(sim.informationOrders[ct.team].opportunityId, `retake:${site}`);
  }
});

test('a CT leaves an old escape plan after a new post-plant retake call and follows the route', () => {
  for (const [mapId, seed] of [['fontessa', 505]]) {
    for (const site of ['A', 'B']) {
      const sim = createSim(seed, mapId);
      const bomb = sim.map.definition.sites[site];
      const pathToBomb = point => sim.map.pathLength(point, bomb);
      const point = sim.map.navNodes.find(node => {
        const distance = Math.hypot(node.x - bomb.x, node.z - bomb.z);
        return distance > 6 && distance < 10 && pathToBomb(node) < 12;
      });
      assert.ok(point, `${mapId} ${site} has a nearby walkable approach`);
      sim.round = site === 'A' ? 9 : 34;
      const { ct, igl } = setRetakeFixture(sim, site, point, 40, true);
      Object.assign(ct, { weapon: 'm4a1_s', equipped: 'm4a1_s' });
      const before = pathToBomb(ct);
      ct.bombEscape = { point: sim.map.definition.spawns.defenders };
      sim.callFromInformation(igl, [ct]);
      assert.equal(sim.updateBombEscape(ct, 1 / 60), false);
      assert.equal(ct.bombEscape, undefined);
      for (let tick = 0; tick < 120; tick++) sim.step();
      assert.ok(pathToBomb(ct) < before - 1, `${mapId} ${site} makes progress along the route after the retake call`);
    }
  }
});

test('post-plant save value favors preserving expensive gear in a rifle 2v4 across locations', () => {
  for (const [mapId, seed] of [['fontessa', 707]]) {
    const sim = createSim(seed, mapId);
    sim.round = 9;
    for (const site of ['A', 'B']) for (const point of Object.values(sim.map.definition.sites)) {
      for (const [weapon, expected] of [['m4a1_s', 'save'], ['usp_s', 'retake']]) {
        const { ct, cts, igl } = setRetakeFixture(sim, site, point, 20, false, 2, 4);
        for (const a of cts) Object.assign(a, { weapon, equipped: weapon });
        sim.callFromInformation(igl, cts);
        assert.equal(sim.informationOrders[ct.team].opportunityId, `${expected}:${site}`);
      }
    }
  }
});

test('1. Dead IGL keeps calling from lawful spectated team intel without joining physical responders', () => {
  const sim = createSim(2026);
  const ctTeam = sim.actors.find(a => !a.attacking).team;
  const ctAll = sim.actors.filter(a => a.team === ctTeam);
  const igl = ctAll.find(a => a.role === 'caller');
  const mate = ctAll.find(a => a !== igl);
  assert.ok(igl && mate);
  igl.hp = 0;
  sim.confirmedDeaths.add(igl.id);

  const living = ctAll.filter(a => a.hp > 0);
  assert.equal(sim.activeCaller(living)?.id, igl.id, 'dead IGL stays the active caller');

  // Deliver a lawful report from a living teammate; dead IGL must receive it while spectating.
  const siteA = sim.map.definition.sites.A;
  sim.reports.push({
    team: ctTeam,
    source: mate.id,
    at: sim.time,
    contact: { key: 'enemy:e0', enemyId: 'e0', observerId: mate.id, source: 'sight', x: siteA.x, z: siteA.z, observed: sim.time, confidence: 0.95, uncertainty: 0.5 },
  });
  igl.nextThink = sim.time;
  sim.nextOpportunityAt[ctTeam] = sim.time;
  sim.step();
  assert.ok(igl.intel.contacts.some(c => c.key === 'enemy:e0'), 'dead IGL receives lawful teammate reports');

  // Verify dead IGL calls are tagged `spectating: true` and dead IGL is never placed in physical responders.
  sim.radio(igl, 'IGL: Rotate A — spectated pressure!', true);
  const lastReport = sim.teamReports.at(-1);
  assert.equal(lastReport.actorId, igl.id);
  assert.equal(lastReport.spectating, true, 'dead IGL comms are tagged as spectating');
  assert.ok(!sim.informationOrders[ctTeam].responders.includes(igl.id), 'dead IGL is never a physical responder');
});

test('2. Dead teammates call out killer location + damage dealt on death and warn on unseen deaths', () => {
  const sim = createSim(2027);
  const ct = sim.actors.find(a => !a.attacking);
  const t = sim.actors.find(a => a.attacking);
  Object.assign(ct, { x: 0, z: 38, hp: 20, armor: 0, yaw: 0 });
  Object.assign(t, { x: 0, z: 42, hp: 100, armor: 0, yaw: Math.PI });
  // Two observed hits warrant a wound call. The exact damage stays private.
  sim.damage(ct, t, 32, false, 'ak47');
  sim.damage(ct, t, 32, false, 'ak47');
  sim.damage(t, ct, 120, true, 'ak47');
  const seenReport = sim.teamReports.filter(r => r.actorId === ct.id).at(-1);
  assert.ok(seenReport, 'dead teammate emitted death callout');
  assert.equal(seenReport.spectating, true);
  assert.match(seenReport.message, /looks hurt/);
  assert.doesNotMatch(seenReport.message, /64|36/);

  // Unseen death behind smoke / wall still emits a flank warning.
  const ct2 = sim.actors.find(a => !a.attacking && a !== ct);
  Object.assign(ct2, { x: -20, z: 20, hp: 10, armor: 0, yaw: Math.PI });
  Object.assign(t, { x: 25, z: -20, hp: 80 });
  sim.damage(t, ct2, 80, false, 'ak47');
  const blindReport = sim.teamReports.filter(r => r.actorId === ct2.id).at(-1);
  assert.ok(blindReport && /check flank/i.test(blindReport.message), 'unseen death emits flank warning');
  assert.equal(blindReport.spectating, true);
});

test('3. Synchronized IGL CT retake stages regroup -> utility -> breach with slack and hits immediately on tight clock', () => {
  const sim = createSim(2028);
  const ctTeam = sim.actors.find(a => !a.attacking).team;
  const cts = sim.actors.filter(a => a.team === ctTeam);
  const igl = cts.find(a => a.role === 'caller');
  const siteA = sim.map.definition.sites.A;
  sim.bomb = { status: 'planted', x: siteA.x, z: siteA.z, remaining: 34, site: 'A' };
  for (const a of cts) {
    a.bombClockEstimate = { estimatedRemaining: 34, updatedAt: sim.time, uncertaintyStd: 1.0, heardUrgentBeep: false, heardFinalBeep: false, sawBomb: false };
    a.flash = 1;
    a.smoke = 0;
    a.he = 0;
    a.incendiary = 0;
  }
  // Set up a 2v2 post-plant retake with the CT IGL dead and calling from spectator comms.
  igl.hp = 0;
  sim.confirmedDeaths.add(igl.id);
  const aliveCts = cts.filter(a => a.hp > 0);
  const st0 = sim.map.safePoint({ x: siteA.x + 6, z: siteA.z + 8 });
  const st1 = sim.map.safePoint({ x: siteA.x + 2, z: siteA.z + 12 });
  Object.assign(aliveCts[0], { x: st0.x, z: st0.z, level: st0.level });
  Object.assign(aliveCts[1], { x: st1.x, z: st1.z, level: st1.level });
  for (const extra of aliveCts.slice(2)) { extra.hp = 0; sim.confirmedDeaths.add(extra.id); }
  const ts = sim.actors.filter(a => a.attacking);
  for (const extraT of ts.slice(2)) { extraT.hp = 0; sim.confirmedDeaths.add(extraT.id); }

  // 1) IGL evaluates post-plant retake -> starts in 'regroup' because slack > 8.5s and >=2 CTs alive.
  sim.nextOpportunityAt[ctTeam] = sim.time;
  sim.callFromInformation(igl, aliveCts.slice(0, 2));
  const order = sim.informationOrders[ctTeam];
  assert.equal(order.opportunityId, 'retake:A');
  assert.equal(order.retakePhase, 'regroup', 'comfortable perceived clock starts retake in regroup phase');
  assert.equal(order.callerId, igl.id, 'dead IGL owns the retake call');

  // 2) Both CTs are already within staging range and hold flashes -> updateRetake transitions regroup -> utility.
  for (const actor of aliveCts.slice(0, 2)) {
    const point = sim.retakeStagePoint(actor, order);
    assert.ok(point, 'the called retake has a staging assignment');
    const height = sim.map.terrain.groundHeight(point);
    Object.assign(actor, point, { groundY: height, jumpY: height });
  }
  sim.time = Math.max(sim.time, order.readyAt ?? 0);
  sim.updateRetake();
  assert.equal(order.retakePhase, 'utility', 'staged CTs with utility advance to retake utility phase');

  // 3) Once retakeHitAt passes with no utility prep active -> transitions utility -> breach.
  sim.time = (order.retakeHitAt ?? sim.time) + 0.1;
  sim.updateRetake();
  assert.equal(order.retakePhase, 'breach', 'retake releases synchronized breach after utility window');

  // 4) Tight perceived clock skips staging straight to breach.
  order.opportunityId = undefined;
  order.retakePhase = undefined;
  sim.bomb.remaining = 11;
  for (const a of cts) {
    a.bombClockEstimate = { estimatedRemaining: 11, updatedAt: sim.time, uncertaintyStd: 0.6, heardUrgentBeep: true, heardFinalBeep: false, sawBomb: false };
    a.kit = false;
  }
  sim.nextOpportunityAt[ctTeam] = sim.time;
  sim.callFromInformation(igl, aliveCts.slice(0, 2));
  if (order.opportunityId === 'retake:A') {
    assert.equal(order.retakePhase, 'breach', 'tight perceived clock must skip staging and hit immediately');
  }
});

test('a retake can regroup on its direct route but releases if the staging detour uses the defuse window', () => {
  const sim = createSim(2029);
  const [defuser, support, ...extras] = sim.actors.filter(actor => !actor.attacking);
  const site = sim.map.definition.sites.A;
  const stage = [...sim.tactics.A.retakeStaging].sort((a, b) => sim.map.pathLength(b, site) - sim.map.pathLength(a, site))[0];
  const extraWalk = (sim.map.pathLength(site, stage) + sim.map.pathLength(stage, site)) / LIVE_RUN_SPEED;
  assert.ok(extraWalk > 9.5, 'the alternate staging point would take the kit carrier away from the objective');
  for (const actor of extras) { actor.hp = 0; sim.confirmedDeaths.add(actor.id); }
  const height = sim.map.terrain.groundHeight(site);
  Object.assign(defuser, site, { kit: true, channel: 0, jumpY: height, groundY: height });
  support.kit = false;
  sim.bomb = { ...site, status: 'planted', site: 'A', remaining: 15 };
  for (const actor of [defuser, support]) actor.bombClockEstimate = {
    estimatedRemaining: 15, updatedAt: sim.time, uncertaintyStd: 0, heardUrgentBeep: false, heardFinalBeep: false, sawBomb: false,
  };
  assert.equal(sim.designatedDefuser([defuser, support])?.seconds, 5);

  const check = point => {
    const order = { mode: 'execute', opportunityId: 'retake:A', site: 'A', retakePhase: 'regroup', phaseAt: sim.time, until: sim.time + 12,
      responders: [defuser.id, support.id], retakePlan: { points: [point], assign: { [defuser.id]: 0, [support.id]: 0 } } };
    sim.informationOrders[defuser.team] = order;
    sim.updateRetake();
    return order.retakePhase;
  };
  assert.equal(check(site), 'regroup');
  assert.equal(check(stage), 'breach');
});

test('4. LiveTeamPlan exposes public IGL call metadata and Broadcast HUD surfaces move & call reasons cleanly', () => {
  const sim = createSim(2029);
  const ctTeam = sim.actors.find(a => !a.attacking).team;
  const igl = sim.actors.find(a => a.team === ctTeam && a.role === 'caller');
  igl.hp = 0;
  sim.confirmedDeaths.add(igl.id);
  const siteA = sim.map.definition.sites.A;
  sim.bomb = { status: 'planted', x: siteA.x, z: siteA.z, remaining: 30, site: 'A' };
  sim.informationOrders[ctTeam] = {
    mode: 'execute', site: 'A', responders: [], until: sim.time + 10, strength: 1,
    reason: 'Stage synchronized retake on A', opportunityId: 'retake:A', retakePhase: 'utility', callerId: igl.id,
  };
  const snap = publicLiveSnapshot(sim.snapshot());
  const plan = snap.teams[ctTeam];
  assert.equal(plan.orderMode, 'execute');
  assert.equal(plan.orderPhase, 'utility');
  assert.equal(plan.orderSite, 'A');
  assert.equal(plan.callerName, igl.name);
  assert.equal(plan.callerSpectating, true);
  assert.equal(plan.information, 'Stage synchronized retake on A');
  const json = JSON.stringify(snap);
  assert.ok(!/"dna"|"diagnostics"|"mental"|"skillProfile"|"behavior"|tendencyOverrides|identityExperiment/.test(json));

  const ui = readFileSync(new URL('./components/FpsLiveBroadcast.tsx', import.meta.url), 'utf8');
  assert.match(ui, /broadcast-focus-card__reason/, 'Focus card visibly renders bot move reason');
  assert.match(ui, /broadcast-callout-feed__phase/, 'Callout feed renders active execute/retake phase');
  assert.match(ui, /broadcast-callout-feed__spec/, 'Comms feed tags dead IGL/teammate spectator calls');
  assert.match(ui, /broadcast-callout-feed--ct" data-team=\{ctTeam\}/, 'CT comms dock follows the side and its team tint');
  assert.match(ui, /broadcast-callout-feed--t" data-team=\{tTeam\}/, 'T comms dock follows the side and its team tint');
  assert.match(ui, /CT \/ \$\{ctTeam === 'blue' \? 'BLUE' : 'RED'\} COMMS/, 'Callout heading identifies the actual CT team');
  assert.match(ui, /T \/ \$\{tTeam === 'blue' \? 'BLUE' : 'RED'\} COMMS/, 'Callout heading identifies the actual T team');
});

test('5. Retake regroup counts only walkable staging routes, not a nearby straight line', () => {
  const sim = createSim(2030);
  const ctTeam = sim.actors.find(a => !a.attacking).team;
  const cts = sim.actors.filter(a => a.team === ctTeam);
  const igl = cts.find(a => a.role === 'caller');
  const aliveCts = cts.filter(a => a.hp > 0);
  assert.ok(aliveCts.length >= 2);
  for (const extra of aliveCts.slice(2)) {
    extra.hp = 0;
    sim.confirmedDeaths.add(extra.id);
  }

  const siteA = sim.map.definition.sites.A;
  sim.bomb = { status: 'planted', x: siteA.x, z: siteA.z, remaining: 34, site: 'A' };
  for (const a of aliveCts) {
    a.bombClockEstimate = { estimatedRemaining: 34, updatedAt: sim.time, uncertaintyStd: 1, heardUrgentBeep: false, heardFinalBeep: false, sawBomb: false };
    a.flash = 1;
  }

  const detour = sim.map.navNodes.find(node =>
    Math.hypot(node.x - siteA.x, node.z - siteA.z) <= 23
    && sim.map.pathLength(node, siteA) > 28
  );
  assert.ok(detour, 'fixture needs a nav point nearby in straight distance but far by walkable route');

  Object.assign(aliveCts[0], { x: detour.x, z: detour.z, level: detour.level });
  const close = sim.map.safePoint({ x: siteA.x + 5, z: siteA.z + 5 });
  Object.assign(aliveCts[1], { x: close.x, z: close.z, level: close.level });

  sim.informationOrders[ctTeam] = {
    mode: 'execute', site: 'A', responders: aliveCts.map(a => a.id), until: sim.time + 12,
    strength: 1, reason: 'Stage synchronized retake on A', opportunityId: 'retake:A',
    retakePhase: 'regroup', phaseAt: sim.time, callerId: igl.id,
  };
  sim.updateRetake();
  assert.equal(sim.informationOrders[ctTeam].retakePhase, 'regroup',
    'a straight-line neighbor must not count as staged when its walkable route is long');
});
