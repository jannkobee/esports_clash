import test from 'node:test';
import assert from 'node:assert/strict';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {distance} from './fps/fpsLiveMap.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from './fps/fpsIdentity.ts';

function scenario({confirmed=true,teammate=false}={}) {
  const cards=Array.from({length:10},(_,i)=>({id:`defuse-priority-${i}`,name:`Operative ${i}`,stats:{rifling:70,sniping:70,entry:70,utility:70,positioning:70,shotcalling:70}}));
  const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
  const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
  const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
  const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},personality:FPS_IDENTITY_PERSONALITIES[i],dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5}])),teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),101,identity);
  Object.assign(sim,{phase:'live',time:71.23333333333,liveElapsed:56.23333333333,roundLiveAt:15,remaining:60,attackTeam:'red',site:'B'});
  for(const actor of sim.actors){actor.hp=0;if(confirmed&&actor.team==='red')sim.confirmedDeaths.add(actor.id);}
  const p=sim.actors[2];
  Object.assign(p,{hp:100,attacking:false,bomb:false,x:19.99908211627423,z:23.205441557600157,groundY:0,jumpY:0,level:undefined,kit:false,channel:0,target:undefined,contact:undefined,contactAt:-100,damageAt:-100,seenAt:-100,lastShot:-100,retreatUntil:0,flash:1,smoke:1,incendiary:0,he:0,utilityPreparation:undefined,smokeLineupId:undefined,smokeLineupGoal:undefined,weapon:'usp_s',equipped:'usp_s',ammo:12,reload:0,weaponReady:0});
  sim.bomb={status:'planted',x:21.95877876989128,z:17.93532656058913,remaining:30,site:'B',plantStyle:'for main'};
  if(teammate)Object.assign(sim.actors[0],{hp:100,attacking:false,x:21.9,z:18.1,kit:true,channel:1,bomb:false});
  sim.droppedUtility=[{id:386,kind:'flash',team:'red',at:60,x:25.223195744828338,z:17.05394661062467}];
  assert.ok(sim.map.sightline(p,sim.droppedUtility[0]),'reproduced flash must be visible');
  return {sim,p};
}

test('uncontested elected defuser keeps bomb destination despite visible optional utility',()=>{
  const {sim,p}=scenario();
  assert.equal(sim.designatedDefuser([p]).id,p.id);
  sim.decide(p);
  assert.ok(p.approachContext && p.approachContext.timePressure >= 0 && p.approachContext.timePressure <= 1,
    'defuse urgency is represented as a bounded continuous approach value');
  assert.ok(distance(p.goal,sim.bomb)<.1,`defuser redirected to ${JSON.stringify(p.goal)}`);
});

test('uncontested elected defuser also ignores optional weapon upgrades',()=>{
  const {sim,p}=scenario();sim.droppedUtility=[];
  sim.droppedWeapons=[{id:387,weapon:'ak47',ammo:30,reserve:90,x:25.223195744828338,z:17.05394661062467,at:60}];
  sim.decide(p);
  assert.ok(distance(p.goal,sim.bomb)<.1,'weapon scavenging must not overwrite defuse');
});

test('non-defuser can still collect optional utility while teammate defuses',()=>{
  const {sim,p}=scenario({teammate:true});
  assert.equal(sim.designatedDefuser(sim.actors.filter(a=>a.team===p.team&&a.hp>0)).id,sim.actors[0].id);
  sim.decide(p);
  assert.ok(distance(p.goal,sim.droppedUtility[0])<.1);
});

test('defuser may still detour for a nearby dropped kit',()=>{
  const {sim,p}=scenario();sim.droppedUtility=[];sim.droppedKits=[{id:388,x:20,z:22}];
  sim.decide(p);
  assert.ok(distance(p.goal,sim.droppedKits[0])<.1,'kit remains part of the defuse objective');
});

test('unconfirmed hidden deaths do not suppress pickups using omniscient state',()=>{
  const {sim,p}=scenario({confirmed:false});
  sim.decide(p);
  assert.ok(distance(p.goal,sim.droppedUtility[0])<.1,'existing contested behavior uses public deaths, not hidden hp');
});
