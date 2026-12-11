import test from 'node:test';
import assert from 'node:assert/strict';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {distance} from './fps/fpsLiveMap.ts';
import {rememberLiveIntel} from './fps/fpsLiveIntel.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from './fps/fpsIdentity.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const cards=Array.from({length:10},(_,i)=>({id:`opportunity-${i}`,name:`Player ${i}`,stats:{rifling:75,sniping:75,entry:75,utility:75,positioning:75,shotcalling:75}}));
const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{
  id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},personality:FPS_IDENTITY_PERSONALITIES[i],
  dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5,
}])),teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};

function game(mapId='fontessa',seed=1337,exhibitionMap=false){
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,identity,{mapId,exhibitionMap});
  Object.assign(sim,{phase:'live',time:40,roundLiveAt:15,liveElapsed:25,remaining:75,site:'A',tacticArchetype:'default_pick',roundAttackPlay:undefined});
  sim.pendingBuys.clear();
  for(const p of sim.actors)Object.assign(p,{
    hp:100,bomb:false,target:undefined,contact:undefined,contactAt:-100,damageAt:-100,lastShot:-100,
    reload:0,weaponReady:0,channel:0,smoke:0,flash:0,incendiary:0,he:0,ammo:20,equipped:p.weapon,
    nextThink:Infinity,nextSense:Infinity,nextJump:Infinity,nextPeek:Infinity,jump:false,jumpY:0,jumpVy:0,
    speed:0,vx:0,vz:0,freezeDelay:0,goal:undefined,path:[],retreatUntil:0,peek:undefined,utilityPreparation:undefined,
  });
  for(const team of ['blue','red'])sim.informationOrders[team]={mode:'hold',responders:[],until:0,readyAt:0};
  return sim;
}

for(const mapId of ['fontessa','spillway']){
  test(`a positioned 4v3 group converts Mid into an improvised split on ${mapId}`,()=>{
    const sim=game(mapId),team=sim.attackTeam;
    const all=sim.actors.filter(p=>p.attacking),allies=all.slice(0,4);
    all[4].hp=0;
    for(const p of sim.actors.filter(p=>!p.attacking).slice(0,2)){p.hp=0;sim.confirmedDeaths.add(p.id);}
    const tactical=authoredTactics(sim.map);
    const main=[...tactical.A.entries].sort((a,b)=>distance(b,tactical.mid.splits.A)-distance(a,tactical.mid.splits.A))[0];
    for(const [i,p] of allies.entries())Object.assign(p,main,{x:main.x+i*.7});
    Object.assign(allies[3],tactical.mid.splits.A);
    allies[2].bomb=true;
    sim.territory[team].zones.MID_CONTROL.status='cleared';
    sim.callFromInformation(sim.activeCaller(allies),allies);
    const order=sim.informationOrders[team];
    assert.equal(order.opportunityId,'split:A');
    assert.equal(order.mode,'execute');
    assert.ok(order.readyAt>sim.time,'A new plan propagates after a communication delay');
    assert.equal(order.executeStyle,'staged');
    assert.ok(sim.tacticalOpportunityDiagnostics().evaluations>0);
  });
}

test('utility noise on A preserves B coverage instead of forcing a full CT rotation',()=>{
  const sim=game(),allies=sim.actors.filter(p=>!p.attacking),caller=sim.activeCaller(allies);
  for(const p of allies)Object.assign(p,sim.map.definition.sites[sim.defenseHome(p)]);
  for(let i=0;i<4;i++)rememberLiveIntel(caller.intel,{
    key:`utility:${i}`,observerId:caller.id,source:'utility',observed:sim.time,confidence:1,uncertainty:2,
    ...authoredTactics(sim.map).A.entries[0],
  },sim.time);
  sim.callFromInformation(caller,allies);
  const order=sim.informationOrders[caller.team];
  assert.notEqual(order.mode,'rotate');
  const bGuards=allies.filter(p=>sim.defenseHome(p)==='B');
  assert.ok(bGuards.some(p=>!order.responders.includes(p.id)),'At least one B defender keeps coverage');
});

test('less defuse time increases saves and a called save produces an escape route',()=>{
  function attempts(remaining){
    let saves=0;
    for(const seed of [101,202,303,404]){
      const sim=game('fontessa',seed),defenders=sim.actors.filter(p=>!p.attacking),[a,b]=defenders;
      for(const p of defenders.slice(2))p.hp=0;
      const enemies=sim.actors.filter(p=>p.attacking);
      enemies[0].hp=0;sim.confirmedDeaths.add(enemies[0].id);
      const bomb={x:23,z:18.1,status:'planted',site:'B',remaining};
      sim.bomb=bomb;sim.site='B';
      Object.assign(a,{x:23,z:17.5,kit:true});
      Object.assign(b,{x:20,z:24,kit:true});
      const allies=[a,b],caller=sim.activeCaller(allies);
      sim.callFromInformation(caller,allies);
      const order=sim.informationOrders[caller.team];
      if(order.opportunityId!=='save:B')continue;
      saves++;
      sim.time=order.readyAt+.01;
      sim.decide(a);
      assert.ok(a.bombEscape,'The save must change physical behavior');
      assert.ok(distance(a.bombEscape.point,bomb)>distance(a,bomb));
      assert.ok(a.path.length,'The player receives an escape route');
    }
    return saves;
  }
  assert.ok(attempts(4)>attempts(18));
});

test('two CTs retake B when the nearby defuse route is reachable',()=>{
  const sim=game('fontessa',20261209,true),defenders=sim.actors.filter(p=>!p.attacking),[a,b]=defenders;
  for(const p of defenders.slice(2))p.hp=0;
  for(const p of sim.actors.filter(p=>p.attacking).slice(1)){p.hp=0;sim.confirmedDeaths.add(p.id);}
  assert.equal(sim.knownEnemyCount(a.team),1);
  sim.bomb={x:21,z:18,status:'planted',site:'B',remaining:20};
  sim.site='B';
  Object.assign(a,{x:20,z:24,kit:true});
  Object.assign(b,{x:20.5,z:24.5,kit:true});

  const assignment=sim.designatedDefuser(defenders);
  assert.ok(assignment,JSON.stringify({reason:sim.informationOrders[a.team].reason}));
  assert.ok(assignment.seconds<20,JSON.stringify(assignment));
  sim.callFromInformation(sim.activeCaller(defenders),defenders);
  assert.equal(sim.informationOrders[a.team].opportunityId,'retake:B');
});

test('a dead IGL stays on team comms and keeps calling without wiping the active order',()=>{
  const sim=game(),all=sim.actors.filter(p=>p.attacking),deadCaller=sim.activeCaller(all);
  sim.informationOrders[deadCaller.team]={mode:'execute',site:'A',responders:all.map(p=>p.id),until:65,issuedAt:35,readyAt:35,callerId:deadCaller.id,executePhase:'utility',reason:'Work A together'};
  deadCaller.hp=0;
  const allies=all.filter(p=>p.hp>0),active=sim.activeCaller(allies);
  assert.equal(active.id,deadCaller.id,'Dead IGL keeps calling from spectator comms');
  allies[0].bomb=true;
  let takeovers=0;
  const radio=sim.radio.bind(sim);
  sim.radio=(p,message,...rest)=>{if(message.includes('taking over calls'))takeovers++;return radio(p,message,...rest);};
  sim.callFromInformation(active,allies);
  const order=sim.informationOrders[deadCaller.team];
  assert.equal(order.callerId,deadCaller.id);
  assert.equal(order.mode,'execute','Active execute order is not wiped when the IGL dies');
  assert.equal(takeovers,0);
});
