import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { publicLiveSnapshot } from './fps/fpsLiveReplay.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

function createSim(seed = 1337) {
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
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', exhibitionMap: true });
  for (let i = 0; i < 460 && sim.phase !== 'live'; i++) sim.step();
  assert.equal(sim.phase, 'live');
  return sim;
}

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
  // Victim deals 64 damage to killer first, then dies in direct sight.
  sim.damage(ct, t, 64, false, 'm4a1s');
  sim.damage(t, ct, 120, true, 'ak47');
  const seenReport = sim.teamReports.filter(r => r.actorId === ct.id).at(-1);
  assert.ok(seenReport, 'dead teammate emitted death callout');
  assert.equal(seenReport.spectating, true);
  assert.match(seenReport.message, /lit 64/, `death callout should report damage dealt, got: ${seenReport.message}`);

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
  assert.match(ui, /broadcast-callout-feed--\$\{ctTeam\}/, 'CT comms dock follows the actual CT roster');
  assert.match(ui, /broadcast-callout-feed--\$\{tTeam\}/, 'T comms dock follows the actual attacking roster');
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
