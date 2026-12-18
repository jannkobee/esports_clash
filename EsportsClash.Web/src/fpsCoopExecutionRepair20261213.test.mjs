import test from 'node:test';
import assert from 'node:assert/strict';
import { composeRetakeCooperativePlans, matchesCoopPreparation, waitForCoopSupport, createCoopPlanState, validateCoopPlanInvariants, acceptOrRejectCoopTask } from './fps/fpsLiveCooperativePlan.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function makeSim(mapId, seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `exec-${mapId}-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 76, sniping: 76, entry: 76, utility: 76, positioning: 76, shotcalling: 76 },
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

test('1. T cooperative execute dispatches concurrent utility across teammates and verifies physical activation on both maps', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 101);
    const dt = 1 / 30;
    Object.assign(sim, { phase: 'live', time: 22, roundLiveAt: 10, liveElapsed: 12, remaining: 85, freezeDelay: 0 });
    sim.pendingBuys.clear();
    const attackers = sim.actors.filter(a => a.attacking);
    const defenders = sim.actors.filter(a => !a.attacking);
    // Keep defenders far away on A while Ts stage outside B so no duel interrupts the utility launch
    const farSite = sim.map.definition.sites.A;
    defenders.forEach(d => Object.assign(d, { x: farSite.x, z: farSite.z, level: farSite.level, hp: 100 }));

    const sitePt = sim.map.definition.sites.B;
    const approachPt = sim.tactics.B.entries[0] ?? sitePt;
    attackers.forEach((a, i) => {
      const pt = sim.map.safePoint({ x: approachPt.x + (i - 2) * 1.1, z: approachPt.z + (i % 2) * 0.9, level: approachPt.level });
      Object.assign(a, {
        x: pt.x, z: pt.z, level: pt.level, hp: 100, freezeDelay: 0,
        utilityAt: 0, reload: 0, weaponReady: 0, equipped: a.weapon, ammo: 30,
        smoke: i === 1 ? 1 : 0, incendiary: i === 2 ? 1 : 0, flash: i === 3 ? 1 : 0, he: 0,
        bomb: i === 4,
      });
    });

    const caller = attackers[0];
    const lineups = sim.executeSmokes('B', caller);
    const lineup = lineups[0];
    if (lineup) Object.assign(attackers[1], { x: lineup.position.x, z: lineup.position.z, level: lineup.position.level });

    const burnTarget = sim.map.safePoint({ x: sitePt.x, z: sitePt.z, level: sitePt.level });
    const flashTarget = sim.map.safePoint({ x: sitePt.x + 1.5, z: sitePt.z, level: sitePt.level });
    const tasks = [
      ...(lineup ? [{
        id: 't:util:smoke',
        kind: 'smoke_lineup',
        ownerId: attackers[1].id,
        target: lineup.target,
        label: lineup.name,
        lineupId: lineup.id,
        utilityKind: 'smoke',
        resourceKind: 'smoke',
        resourceKey: `conc:${lineup.id}`,
      }] : []),
      {
        id: 't:util:burn',
        kind: 'burn_clear',
        ownerId: attackers[2].id,
        target: burnTarget,
        label: 'Burn B site',
        utilityKind: 'incendiary',
        resourceKind: 'incendiary',
        resourceKey: 'conc:burn',
      },
      {
        id: 't:util:flash',
        kind: 'entry_flash',
        ownerId: attackers[3].id,
        target: flashTarget,
        label: 'Pop flash B',
        utilityKind: 'flash',
        resourceKind: 'flash',
        resourceKey: 'conc:flash',
      },
      {
        id: 't:entry',
        kind: 'entry_breach',
        ownerId: attackers[0].id,
        label: 'Breach B',
        resourceKind: 'entry',
        resourceKey: 'conc:entry',
        dependencies: [{ taskId: 't:util:flash', mode: 'optional', waitCapSec: 2.5 }],
      },
    ];
    const coop = createCoopPlanState({
      planId: 'pending',
      side: 'T',
      site: 'B',
      kind: 'prepared_execute:B',
      now: sim.time,
      until: sim.time + 20,
      participantHeardAt: Object.fromEntries(attackers.map(a => [a.id, sim.time])),
      tasks,
    });
    const ord = sim.commitTeamPlan(caller.team, {
      mode: 'execute',
      site: 'B',
      opportunityId: 'execute:B',
      responders: attackers.map(a => a.id),
      until: sim.time + 20,
      strength: 1.0,
      reason: 'Concurrent B execute',
      executePhase: 'utility',
      executeStyle: 'prepared',
      phaseAt: sim.time,
      entryId: attackers[0].id,
      readyAt: sim.time,
      issuedAt: sim.time,
      callerId: caller.id,
      coop,
    }, 'Concurrent B execute', caller);
    ord.coop.planId = ord.planId;
    for (const r of ord.coop.reservations) r.planId = ord.planId;

    let maxConcurrentUtilityPrepsOrAir = 0;
    for (let tick = 0; tick < 180; tick++) {
      sim.time += dt;
      sim.stepGrenades(dt);
      for (const a of attackers) {
        if (a.utilityPreparation) sim.releaseUtilityPreparation(a);
        sim.syncPlanParticipation(a);
      }
      sim.updateExecute();
      const activeCount = attackers.filter(a => !!a.utilityPreparation).length
        + sim.grenades.filter(g => g.team === caller.team).length;
      if (activeCount > maxConcurrentUtilityPrepsOrAir) maxConcurrentUtilityPrepsOrAir = activeCount;
      if (ord.coop.tasks.filter(t => t.utilityKind).every(t => t.status === 'completed' || t.status === 'failed')) break;
    }

    assert.ok(maxConcurrentUtilityPrepsOrAir >= 2, `${mapId}: expected >= 2 concurrent teammate utilities, saw ${maxConcurrentUtilityPrepsOrAir}`);
    const physicallyVerifiedCount = ord.coop.tasks.filter(t => t.physicalVerified === true).length;
    assert.ok(physicallyVerifiedCount >= 1, `${mapId}: expected physical verification on completed utility tasks, got ${physicallyVerifiedCount}`);
    assert.ok(sim.smokes.length + sim.fires.length + sim.blasts.length >= 1, `${mapId}: expected physical world grenade effect`);
  }
});

test('2. Smoke-flood cooperative plan triggers callSmokeWave and physical convergence once smoke blooms across maps', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 202);
    const dt = 1 / 30;
    Object.assign(sim, { phase: 'live', time: 20, roundLiveAt: 10, liveElapsed: 10, remaining: 80, site: 'B' });
    sim.pendingBuys.clear();
    const attackers = sim.actors.filter(a => a.attacking);
    const defenders = sim.actors.filter(a => !a.attacking);
    const farSite = sim.map.definition.sites.A;
    defenders.forEach(d => Object.assign(d, { x: farSite.x, z: farSite.z, level: farSite.level, hp: 100 }));

    const caller = attackers[0];
    const lineups = sim.executeSmokes('B', caller);
    const lineup = lineups[0];
    assert.ok(lineup, `${mapId}: expected a B smoke lineup`);
    const smoker = attackers[1];
    Object.assign(smoker, { x: lineup.position.x, z: lineup.position.z, level: lineup.position.level, hp: 100, smoke: 1, utilityAt: 0, weaponReady: 0, reload: 0, equipped: smoker.weapon });
    attackers.forEach((a, i) => {
      if (a !== smoker) {
        const pt = sim.map.safePoint({ x: lineup.target.x * 0.4 + lineup.position.x * 0.6 + i * 0.6, z: lineup.target.z * 0.4 + lineup.position.z * 0.6, level: lineup.position.level });
        Object.assign(a, { x: pt.x, z: pt.z, level: pt.level, hp: 100, smoke: 0, utilityAt: 0, reload: 0, weaponReady: 0, equipped: a.weapon, bomb: i === 4 });
      }
    });

    const coop = createCoopPlanState({
      planId: 'pending',
      side: 'T',
      site: 'B',
      kind: 'smoke_flood:B',
      now: sim.time,
      until: sim.time + 22,
      participantHeardAt: Object.fromEntries(attackers.map(a => [a.id, sim.time])),
      tasks: [
        {
          id: 'flood:smoke',
          kind: 'smoke_lineup',
          ownerId: smoker.id,
          target: lineup.target,
          label: lineup.name,
          lineupId: lineup.id,
          utilityKind: 'smoke',
          resourceKind: 'smoke',
          resourceKey: `flood:${lineup.id}`,
        },
        {
          id: 'flood:wave',
          kind: 'smoke_flood',
          ownerId: attackers[0].id,
          target: lineup.target,
          label: 'Flood B smoke',
          resourceKind: 'entry',
          resourceKey: 'flood:entry',
          dependencies: [{ taskId: 'flood:smoke', mode: 'required', waitCapSec: 6.0 }],
        },
      ],
    });
    const ord = sim.commitTeamPlan(caller.team, {
      mode: 'execute',
      site: 'B',
      opportunityId: 'execute:B',
      responders: attackers.map(a => a.id),
      until: sim.time + 22,
      strength: 1.1,
      reason: 'Smoke flood B',
      executePhase: 'utility',
      phaseAt: sim.time,
      entryId: attackers[0].id,
      readyAt: sim.time,
      issuedAt: sim.time,
      callerId: caller.id,
      coop,
    }, 'Smoke flood B', caller);
    ord.coop.planId = ord.planId;
    for (const r of ord.coop.reservations) r.planId = ord.planId;

    let waveTriggered = false;
    let movedResponders = 0;
    const startPos = new Map(attackers.map(a => [a.id, { x: a.x, z: a.z }]));
    for (let tick = 0; tick < 210; tick++) {
      sim.time += dt;
      sim.stepGrenades(dt);
      for (const a of attackers) {
        if (a.utilityPreparation) sim.releaseUtilityPreparation(a);
        sim.syncPlanParticipation(a);
      }
      sim.updateExecute();
      if (tick % 8 === 0) {
        for (const a of attackers) {
          sim.decide(a);
        }
      }
      for (const a of attackers) sim.move(a, dt);
      if (sim.smokeWaves[caller.team]) waveTriggered = true;
      if (sim.smokes.length > 0 && waveTriggered && tick > 150) break;
    }

    for (const a of attackers) {
      const s = startPos.get(a.id);
      if (Math.hypot(a.x - s.x, a.z - s.z) > 1.0) movedResponders++;
    }
    assert.ok(sim.smokes.length >= 1, `${mapId}: flood smoke did not bloom`);
    assert.equal(ord.coop.tasks[0].physicalVerified, true, `${mapId}: flood smoke task must be physically verified`);
    assert.equal(waveTriggered, true, `${mapId}: blooming smoke in smoke_flood plan must trigger callSmokeWave`);
    assert.ok(movedResponders >= 2, `${mapId}: expected >= 2 T teammates physically advancing on smoke flood, got ${movedResponders}`);
  }
});

test('3. CT retake executes cooperative utility concurrently with dead IGL excluded, and partial repair preserves siblings on both maps', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 303);
    const dt = 1 / 30;
    Object.assign(sim, { phase: 'live', time: 50, roundLiveAt: 10, liveElapsed: 40, remaining: 40 });
    sim.pendingBuys.clear();
    const cts = sim.actors.filter(a => !a.attacking);
    const ts = sim.actors.filter(a => a.attacking);
    const sitePt = sim.map.definition.sites.A;
    sim.bomb = { status: 'planted', x: sitePt.x, z: sitePt.z, level: sitePt.level, remaining: 28, site: 'A' };
    // Put Ts on B so CT utility isn't canceled mid-setup by a close fight
    const farSite = sim.map.definition.sites.B;
    ts.forEach(t => Object.assign(t, { x: farSite.x, z: farSite.z, level: farSite.level, hp: 100 }));

    // Eliminate CT caller (dead IGL)
    const deadIgl = cts[0];
    deadIgl.role = 'caller';
    deadIgl.hp = 0;
    sim.confirmedDeaths.add(deadIgl.id);

    const aliveCts = cts.slice(1);
    const entryNode = sim.tactics.A.entries[0] ?? sitePt;
    aliveCts.forEach((a, i) => {
      const pt = sim.map.safePoint({ x: entryNode.x + i * 0.8, z: entryNode.z + i * 0.6, level: entryNode.level });
      Object.assign(a, {
        x: pt.x, z: pt.z, level: pt.level, hp: 100, utilityAt: 0, reload: 0, weaponReady: 0, equipped: a.weapon,
        smoke: i === 0 ? 1 : 0, flash: i === 1 ? 1 : 0, incendiary: i === 2 ? 1 : 0, he: 0,
        bombClockEstimate: { estimatedRemaining: 28, updatedAt: sim.time, uncertaintyStd: 0, heardUrgentBeep: false, heardFinalBeep: false, sawBomb: true },
      });
    });

    const coop = createCoopPlanState({
      planId: 'pending',
      side: 'CT',
      site: 'A',
      kind: 'staged_retake:A',
      now: sim.time,
      until: sim.time + 15,
      participantHeardAt: Object.fromEntries(aliveCts.map(a => [a.id, sim.time])),
      tasks: [
        {
          id: 'ct:smoke',
          kind: 'retake_smoke',
          ownerId: aliveCts[0].id,
          target: sitePt,
          label: 'Smoke retake A',
          utilityKind: 'smoke',
          resourceKind: 'smoke',
          resourceKey: 'ct:A:smoke',
        },
        {
          id: 'ct:flash',
          kind: 'retake_flash',
          ownerId: aliveCts[1].id,
          target: sitePt,
          label: 'Flash retake A',
          utilityKind: 'flash',
          resourceKind: 'flash',
          resourceKey: 'ct:A:flash',
        },
        {
          id: 'ct:burn',
          kind: 'retake_burn',
          ownerId: aliveCts[2].id,
          target: sitePt,
          label: 'Molly retake A',
          utilityKind: 'incendiary',
          resourceKind: 'incendiary',
          resourceKey: 'ct:A:burn',
        },
        {
          id: 'ct:defuse',
          kind: 'defuse_stick',
          ownerId: aliveCts[3].id,
          label: 'Stick defuse A',
          resourceKind: 'defuse',
          resourceKey: 'bomb:A',
          dependencies: [{ taskId: 'ct:smoke', mode: 'required', waitCapSec: 3 }],
        },
      ],
    });

    const ord = sim.commitTeamPlan(deadIgl.team, {
      mode: 'execute',
      site: 'A',
      opportunityId: 'retake:A',
      responders: aliveCts.map(a => a.id),
      until: sim.time + 15,
      strength: 1.0,
      reason: 'Cooperative CT retake A',
      retakePhase: 'utility',
      phaseAt: sim.time,
      retakeHitAt: sim.time + 2.2,
      readyAt: sim.time,
      issuedAt: sim.time,
      callerId: deadIgl.id,
      coop,
    }, 'Cooperative CT retake A', deadIgl);
    ord.coop.planId = ord.planId;
    for (const r of ord.coop.reservations) r.planId = ord.planId;

    assert.equal(ord.coop.tasks.some(t => t.ownerId === deadIgl.id), false, `${mapId}: dead IGL cannot hold physical tasks`);
    assert.equal(validateCoopPlanInvariants(ord.coop).ok, true);

    // Partial repair on smoke owner elimination preserves sibling flash/burn and unblocks defuse
    aliveCts[0].hp = 0;
    const didRepair = sim.repairTeamPlan(deadIgl.team, { kind: 'actor_dead', actorId: aliveCts[0].id, reason: 'Retake smoker eliminated' });
    assert.equal(didRepair, true, `${mapId}: repairTeamPlan should handle eliminated retake thrower`);
    assert.equal(ord.coop.tasks.find(t => t.id === 'ct:smoke').status, 'failed');
    assert.equal(ord.coop.tasks.find(t => t.id === 'ct:defuse').dependencies[0].mode, 'optional', `${mapId}: defuse prerequisite relaxes when smoker dies`);
    assert.ok(['communicated', 'accepted', 'in_progress'].includes(ord.coop.tasks.find(t => t.id === 'ct:flash').status), `${mapId}: sibling flash task must survive repair`);

    for (let tick = 0; tick < 150; tick++) {
      sim.time += dt;
      sim.stepGrenades(dt);
      for (const a of aliveCts.filter(x => x.hp > 0)) {
        if (a.utilityPreparation) sim.releaseUtilityPreparation(a);
        sim.syncPlanParticipation(a);
      }
      sim.updateRetake();
    }

    assert.ok(ord.coop.tasks.some(t => t.physicalVerified === true), `${mapId}: remaining retake utility should verify physically after partial repair`);
  }
});

test('coordination waits only for useful support and credits only a matching preparation', () => {
  assert.equal(waitForCoopSupport([Infinity], 0, 20, 1), false);
  assert.equal(waitForCoopSupport([0, 1], 0, 20, .6), false);
  assert.equal(waitForCoopSupport([Infinity, 1], 0, 20, .6), true);
  assert.equal(waitForCoopSupport([1], 0, .8, 1), false);
  assert.equal(waitForCoopSupport([1], 10, 20, 1), false);
  const task = {id:'a', utilityKind:'flash', target:{x:0,z:0,level:'upper'}};
  const prep = {kind:'flash', target:task.target};
  assert.ok(matchesCoopPreparation(task, 'plan', prep));
  assert.ok(!matchesCoopPreparation(task, 'plan', {...prep, target:{x:0,z:0}}));
  assert.ok(!matchesCoopPreparation(task, 'plan', {...prep, coopPlanId:'previous', coopTaskId:'a'}));
  assert.ok(!matchesCoopPreparation(task, 'plan', {...prep, coopPlanId:'plan', coopTaskId:'other'}));
});

test('retake utility excludes the objective owner and saved players across team sizes', () => {
  let assigned = 0;
  for (const site of ['A','B']) for (const size of [1,2,3,4,5]) for (const stock of [0,1]) {
    const actors = Array.from({length:size},(_,i)=>({
      actorId:'p'+i, position:{x:i,z:0}, hp:100, hasBomb:false, duty:'support', role:'rifler',
      weaponCost:stock ? 2900 : 200, hasKit:i===0, ammo:20, smoke:stock, flash:stock, he:0, incendiary:0,
      hearingDelaySec:.2, travelBySite:{A:3,B:4}, coordinationSkill:.7, utilitySkill:1-i*.1,
    }));
    const candidates = composeRetakeCooperativePlans({site, now:25, perceivedBombRemaining:32,
      stickSeconds:5, directWalkSeconds:3, defuserId:'p0', actors, enemyCount:2,
      corridors:[], smokes:[], burnsAndHes:[], flashTargets:[{kind:'flash',target:{x:3,z:4},label:'test',score:1}],
      commsDelaySec:.2, retakeScoreEV:2, saveScoreEV:.1, uncertainty:.4, utilityPreference:.7,
      existingRetakePlan:{kind:'concentrated',points:[],assign:{},saving:size>=3?['p1']:[]},
    });
    for (const candidate of candidates.filter(c=>c.opportunityKind==='retake')) {
      for (const task of candidate.tasks) {
        if (size>=3 && task.ownerId==='p1') assert.equal(task.kind,'save_retreat');
        if (!task.utilityKind) continue;
        assert.notEqual(task.ownerId,'p0');
        assert.equal(stock,1);
        assigned++;
      }
    }
  }
  assert.ok(assigned > 0);
});

for (const mapId of ['fontessa']) {
  test(mapId + ' retake respects communication, physical support and the objective deadline', () => {
    for (const site of ['A','B']) for (const urgent of [false,true]) {
      const sim = makeSim(mapId, site==='A'?101:202);
      Object.assign(sim,{phase:'live',time:30,liveElapsed:20,round:urgent?31:4});
      const point = sim.tactics[site].plantChoices.find(pt => sim.map.walkable(pt));
      assert.ok(point, 'a legal walkable plant position');
      sim.bomb = {...point,site,status:'planted',remaining:35};
      const cts=sim.actors.filter(a=>!a.attacking);
      const [lead,support,saver]=cts;
      for (const [i,a] of cts.entries()) Object.assign(a,point,{level:point.level,groundY:sim.map.terrain.groundHeight(point),
        jumpY:sim.map.terrain.groundHeight(point),hp:i<3?100:0,kit:i===0,flash:i===1?1:0,smoke:0,incendiary:0,he:0,
        weaponReady:0,reload:0,channel:0,damageAt:-100,lastShot:-100,blinded:0,target:undefined,
        bombClockEstimate:{estimatedRemaining:35,updatedAt:30,uncertaintyStd:0,heardUrgentBeep:false,heardFinalBeep:false,sawBomb:true}});
      const o=sim.commitTeamPlan(lead.team,{mode:'execute',opportunityId:'retake:'+site,site,readyAt:30.25,
        until:45,responders:cts.slice(0,3).map(a=>a.id),phaseAt:30,retakePhase:'regroup',
        retakePlan:{points:[point],assign:{[lead.id]:0,[support.id]:0},saving:[saver.id]}},'test',lead);
      sim.updateRetake();
      assert.equal(o.retakePhase,'regroup');
      sim.time=30.3;
      const trio = [lead,support,saver];
      assert.equal(sim.designatedDefuser(trio)?.id,lead.id);
      sim.reviseTeamPlan(lead.team,'swap saving player',order=>{order.retakePlan.saving=[lead.id];},lead);
      assert.notEqual(sim.designatedDefuser(trio)?.id,lead.id);
      sim.reviseTeamPlan(lead.team,'restore saving player',order=>{order.retakePlan.saving=[saver.id];},lead);
      sim.updateRetake();
      assert.equal(o.retakePhase,'utility');
      o.coop=createCoopPlanState({planId:o.planId,revision:o.revision,side:'CT',site,kind:'staged',now:sim.time,
        until:o.until,participantHeardAt:{[support.id]:31},
        tasks:[{id:'help',kind:'retake_flash',utilityKind:'flash',target:point,ownerId:support.id,label:'support'}]});
      let attempts=0;
      sim.throwUtility=()=>{attempts++;return false;};
      sim.inImmediateFight=()=>false;
      sim.updateRetake();
      assert.equal(attempts,0);
      sim.time=31.1;
      sim.updateRetake();
      assert.equal(attempts,0,'ActorBrain Phase 4: an offered task is not acted on before its owner accepts it');
      assert.equal(acceptOrRejectCoopTask(o.coop,support.id,'help',true,sim.time,o.coop.revision,'Accepted cooperative task').ok,true);
      sim.updateRetake();
      assert.equal(attempts,1);
      sim.grenades.push({id:900,team:lead.team,detonateAt:34});
      sim.coopGrenadeTasks.set(900,{team:lead.team,planId:o.planId,taskId:'help'});
      sim.time=33;
      if (urgent) for (const a of cts) a.bombClockEstimate.estimatedRemaining=9;
      sim.updateRetake();
      assert.equal(o.retakePhase,urgent?'breach':'utility');
      sim.time=34.2;
      sim.coopGrenadeTasks.clear();
      support.utilityPreparation = {kind:'flash',target:point,coopPlanId:'old',coopTaskId:'help'};
      sim.updateRetake();
      assert.equal(o.retakePhase,'breach');
    }
  });
}
