import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateLiveFlankOpportunity} from './fps/fpsLiveFlankOpportunity.ts';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {createLiveRoutePlanner} from './fps/fpsLivePlanning.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from './fps/fpsIdentity.ts';
import {distance} from './fps/fpsLiveMap.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

const actor={id:'flanker',x:0,z:0,duty:'trade',hp:100,ammo:25,bomb:false};
const carrier={id:'carrier',x:20,z:0,duty:'support',hp:100,ammo:25,bomb:true};
const cover={id:'cover',x:22,z:0,duty:'entry',hp:100,ammo:25,bomb:false};
const context={
  actor,allies:[actor,carrier,cover],point:{x:8,z:2},travelSeconds:2,returnSeconds:4,
  exposure:0,remaining:32,initiative:.6,autonomy:.6,rotationEvidence:.5,nearMid:true,
  committed:false,groupedRush:false,
};

test('a separated player in a supported 3v3 may flank without a lurker duty',()=>{
  const choice=evaluateLiveFlankOpportunity(context);
  assert.equal(choice.eligible,true);
  assert.equal(context.actor.duty,'trade');
});

test('carrier support and an active entry trade pair override a flank opportunity',()=>{
  const isolated=evaluateLiveFlankOpportunity({...context,allies:[actor,carrier,{...cover,x:40}]});
  assert.equal(isolated.eligible,false);
  assert.match(isolated.reason,/isolate the carrier/);
  const paired=evaluateLiveFlankOpportunity({...context,actor:{...actor,x:16,tradeFor:'cover'}});
  assert.equal(paired.eligible,false);
  assert.match(paired.reason,/trade pair/);
});

test('an urgent or unreachable flank cannot outrank the objective',()=>{
  assert.equal(evaluateLiveFlankOpportunity({...context,remaining:10}).eligible,false);
  assert.equal(evaluateLiveFlankOpportunity({...context,travelSeconds:Infinity}).eligible,false);
  assert.equal(evaluateLiveFlankOpportunity({...context,actor:{...actor,bomb:true}}).eligible,false);
});

test('a grouped rush stays paired while existing separated responsibilities retain value',()=>{
  const groupedActor={...actor,x:20,z:1};
  assert.equal(evaluateLiveFlankOpportunity({...context,actor:groupedActor,groupedRush:true}).eligible,false);
  assert.equal(evaluateLiveFlankOpportunity({...context,committed:true,groupedRush:true}).eligible,true);
});

test('personal route exposure can make an otherwise available flank unattractive',()=>{
  assert.equal(evaluateLiveFlankOpportunity({...context,exposure:40}).eligible,false);
});

const cards=Array.from({length:10},(_,i)=>({id:`flank-${i}`,name:`Player ${i}`,stats:{rifling:70,sniping:70,entry:70,utility:70,positioning:70,shotcalling:70}}));
const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{
  id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},
  personality:FPS_IDENTITY_PERSONALITIES[i],dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5,
}])),teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};

for(const mapId of ['fontessa','spillway']){
  test(`a three-player team can exploit an already occupied Mid route on ${mapId}`,()=>{
    const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),1337,identity,{mapId});
    Object.assign(sim,{phase:'live',time:40,liveElapsed:25,remaining:55,site:'A',roundVariant:.5,tacticArchetype:'default_pick',roundAttackPlay:undefined});
    for(const p of sim.actors)Object.assign(p,{hp:0,bomb:false,target:undefined,damageAt:-100,lastShot:-100,retreatUntil:0,channel:0,utilityPreparation:undefined,smokeLineupId:undefined});
    const allies=sim.actors.filter(p=>p.attacking).slice(0,3),[p,carrier,cover]=allies;
    Object.assign(p,authoredTactics(sim.map).mid.control,{hp:100,ammo:25});
    for(const mate of [carrier,cover])Object.assign(mate,authoredTactics(sim.map).A.entries[0],{hp:100,ammo:25});
    carrier.bomb=true;
    sim.duty=a=>a===p?'trade':a===cover?'entry':'support';
    sim.informationOrders[p.team]={mode:'execute',executePhase:'utility',site:'A',until:70,readyAt:0,responders:allies.map(a=>a.id)};
    const goal=sim.attackLurkGoal(p,allies,createLiveRoutePlanner(p,[],0,undefined,sim.map));
    assert.ok(goal,'The positioned trade player should receive a temporary flank route');
    assert.ok(p.tacticalChoice.key.startsWith('lurk:'));
    assert.equal(p.role,'caller','Permanent roster role stays intact');
    assert.ok(Number.isFinite(sim.map.pathLength(p,goal)));
    assert.ok(distance(goal,carrier)>3);
    const second=sim.attackLurkGoal(cover,allies,createLiveRoutePlanner(cover,[],0,undefined,sim.map));
    assert.equal(second,undefined,'Only one independent route is assigned');
    sim.remaining=7;
    assert.equal(sim.attackLurkGoal(p,allies,createLiveRoutePlanner(p,[],0,undefined,sim.map)),undefined);
  });
}
