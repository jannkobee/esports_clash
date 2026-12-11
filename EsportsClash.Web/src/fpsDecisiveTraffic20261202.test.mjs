import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreFpsTrafficOptions, chooseFpsTrafficAction, createFpsTrafficModel} from './fps/fpsLiveTrafficLearning.ts';
import {rankLiveTacticalPlays, buildLiveTacticalBelief} from './fps/fpsLiveTacticalMind.ts';
import {FONTESSA_MAP_RUNTIME as map} from './fps/fpsLiveMap.ts';

const options=[{action:'advance',progress:0,clearance:0,exposure:0},{action:'wait',progress:0,clearance:0,exposure:0},
  {action:'back',progress:-1,clearance:1,exposure:0}];
test('stationary traffic increasingly values making room and moving traffic values following',()=>{
  const choice=(seconds,flow)=>{
    const values=scoreFpsTrafficOptions({blockedSeconds:seconds,blockerFlow:flow,alignment:1,urgency:.2,options});
    return chooseFpsTrafficAction(createFpsTrafficModel(),'following:tight',options.map(o=>o.action),()=>.1,false,values);
  };
  assert.equal(choice(0,1),'advance');
  assert.equal(choice(4,0),'back');
  const early=scoreFpsTrafficOptions({blockedSeconds:0,blockerFlow:0,alignment:1,urgency:0,options});
  const late=scoreFpsTrafficOptions({blockedSeconds:4,blockerFlow:0,alignment:1,urgency:0,options});
  assert.ok(late.wait<early.wait && late.advance<early.advance);
});
test('traffic considers exposure and learned outcomes without exploring poor choices',()=>{
  const alternatives=[...options,{action:'left',progress:0,clearance:1,exposure:0},{action:'right',progress:0,clearance:1,exposure:3}];
  const values=scoreFpsTrafficOptions({blockedSeconds:3,blockerFlow:0,alignment:-1,urgency:.4,options:alternatives});
  const model=createFpsTrafficModel();
  assert.ok(values.left>values.right);
  assert.equal(chooseFpsTrafficAction(model,'opposing:open',alternatives.map(o=>o.action),()=>0,true,values),'left');
  model.values['opposing:open'].back=1;
  assert.equal(chooseFpsTrafficAction(model,'opposing:open',alternatives.map(o=>o.action),()=>.8,false,values),'back');
});
test('an active route remains evaluated when cheap destination scores fall below the shortlist',()=>{
  const point=map.safePoint(authoredTactics(map).mid.control);
  const belief={pockets:[],pressureAt:()=>0};
  const plays=Array.from({length:8},(_,i)=>({key:`route:${i}`,kind:'control',point,watch:map.definition.sites.A,area:'Mid',intent:'test'}));
  // Distinct points make all candidates eligible for the bounded shortlist.
  plays.forEach((p,i)=>p.point={...point,x:point.x+i*2});
  const seen=[];
  rankLiveTacticalPlays(plays,{actor:{...point,hp:100,weapon:'rifle'},allies:[],belief,
    routeTo:p=>{seen.push(p);return {seconds:1,distance:5,exposure:0,path:[p]};},baseValue:p=>-Number(p.key.split(':')[1]),
    remaining:80,initiative:.5,discipline:.5,crossfire:.5,budget:2,retainedKey:'route:7'},map);
  assert.ok(seen.includes(plays[7].point));
  assert.ok(seen.length<=3);
});
import {chooseLiveApproach} from './fps/fpsLiveBrain.ts';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {createFpsIdentityContext} from './fps/fpsIdentityMatch.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';
test('small tactical score changes retain a route, stalls and new evidence release it',()=>{
  const candidates=[{key:'active',point:{x:0,z:0},purpose:'entry'},{key:'alternative',point:{x:10,z:0},purpose:'entry'}];
  const ctx={position:{x:0,z:0},role:'entry',remaining:80,judgment:.7,allies:[],beliefs:[],previous:'active',committed:true,visited:new Set(),execute:false,
    tacticalScores:new Map([['active',1],['alternative',1.5]])};
  assert.equal(chooseLiveApproach(candidates,ctx,()=>.5).key,'active');
  assert.equal(chooseLiveApproach(candidates,{...ctx,stalledSeconds:5},()=>.5).key,'alternative');
  assert.equal(chooseLiveApproach(candidates,{...ctx,tacticalScores:new Map([['active',1],['alternative',3]])},()=>.5).key,'alternative');
});
test('a physically blocked follower chooses space and moves away from a stationary teammate',()=>{
  const cards=Array.from({length:10},(_,i)=>({id:`traffic-${i}`,name:`P${i}`,stats:{rifling:72,sniping:72,entry:72,utility:72,positioning:72,shotcalling:72}}));
  const blue=cards.slice(0,5),red=cards.slice(5);
  for(const mapId of ['fontessa','spillway']){
    const sim=new FpsLiveSimulation(blue,red,101,createFpsIdentityContext(blue,red),{mapId});
    const [p,mate]=sim.actors;
    const origin=sim.map.safePoint(authoredTactics(sim.map).mid.control);
    Object.assign(sim,{phase:'live',time:30,remaining:80});
    for(const a of sim.actors)a.hp=0;
    Object.assign(p,origin,{hp:100,target:undefined,peek:undefined,channel:0,jump:false,utilityPreparation:undefined,speed:0,vx:0,vz:0,jumpY:sim.map.terrain.groundHeight(origin)});
    Object.assign(mate,origin,{x:origin.x,z:origin.z+.94,hp:100,speed:0,vx:0,vz:0,jumpY:p.jumpY,path:[]});
    let maxDisplacement=0;
    for(let tick=0;tick<120;tick++){
      sim.time+=1/30;
      const wish=sim.learnedContactMotion(p,{x:0,z:2},[mate]);
      sim.applyMotion(p,wish,1/30,'walk');
      maxDisplacement=Math.max(maxDisplacement,Math.hypot(p.x-origin.x,p.z-origin.z));
    }
    assert.ok(maxDisplacement>.3,`${mapId}: follower never physically made room (${maxDisplacement})`);
    assert.ok(Math.hypot(p.x-mate.x,p.z-mate.z)>=.90);
  }
});
test('an interrupted window drop cannot borrow generic railing clearance through its sill',()=>{
  const cards=Array.from({length:10},(_,i)=>({id:`sill-${i}`,name:`P${i}`,stats:{rifling:72,sniping:72,entry:72,utility:72,positioning:72,shotcalling:72}}));
  const blue=cards.slice(0,5),red=cards.slice(5);
  const sim=new FpsLiveSimulation(blue,red,17,createFpsIdentityContext(blue,red),{mapId:'fontessa'});
  const p=sim.actors[0]; for(const a of sim.actors)a.hp=0;
  Object.assign(sim,{phase:'live',time:30});
  Object.assign(p,{hp:100,x:.2,z:17.6,level:undefined,jump:true,jumpY:2.22,jumpVy:-3,crouch:false,
    airCrouchTuck:false,vaultDrop:{target:{x:.6,z:15.1},landingY:0,clearanceY:2.85,startedAt:29.5,until:31},vx:0,vz:0,speed:0,target:undefined,peek:undefined,channel:0,utilityPreparation:undefined});
  for(let i=0;i<40;i++)sim.applyMotion(p,{x:0,z:-2},1/30,'run');
  assert.ok(p.z>=17.469,`Standing feet entered sill: z=${p.z}, y=${p.jumpY}`);
});
