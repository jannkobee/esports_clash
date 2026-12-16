import test from 'node:test';
import assert from 'node:assert/strict';
import {createFpsTrafficModel,chooseFpsTrafficAction,learnFpsTrafficSample} from './fps/fpsLiveTrafficLearning.ts';
import {createFpsMovementModel,loadFpsMovementModel,applyFpsMovementRound,FpsLiveMovementLearner} from './fps/fpsLiveMovementLearning.ts';
import {readFpsMovementLearning,saveFpsMovementRound} from './fps/fpsLiveMovementLearningStorage.ts';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {createFpsIdentityContext} from './fps/fpsIdentityMatch.ts';

test('measured teammate progress changes the contact policy; untrained ties have no fixed priority',()=>{
  const model=createFpsTrafficModel(),context='opposing:tight',candidates=['advance','wait','back'];
  assert.equal(chooseFpsTrafficAction(model,context,candidates,()=>0),'advance');
  assert.equal(chooseFpsTrafficAction(model,context,candidates,()=>.99),'back');
  for(let i=0;i<20;i++){
    learnFpsTrafficSample(model,{context,action:'advance',reward:-.7});
    learnFpsTrafficSample(model,{context,action:'wait',reward:.8});
    learnFpsTrafficSample(model,{context,action:'back',reward:.2});
  }
  for(const random of [0,.5,.99])assert.equal(chooseFpsTrafficAction(model,context,candidates,()=>random),'wait');
  assert.equal(chooseFpsTrafficAction(model,context,['back'],()=>0),'back','Geometry can exclude an otherwise learned preference');
});

test('old movement checkpoints keep duel/peek knowledge; contact experience persists and deduplicates',()=>{
  const old=createFpsMovementModel();old.values['duel:close:healthy'].strafe=.72;old.updates=7;
  const loaded=loadFpsMovementModel(old);
  assert.deepEqual(loaded,old);
  const before=structuredClone(loaded.values);
  const round={id:'traffic:one',samples:[],traffic:[{context:'crossing:open',action:'right',reward:.8}]};
  assert.equal(applyFpsMovementRound(loaded,round),true);
  assert.equal(applyFpsMovementRound(loaded,round),false);
  assert.deepEqual(loaded.values,before);
  assert.equal(loaded.updates,8);
  const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
  saveFpsMovementRound(round,storage);
  assert.equal(readFpsMovementLearning(storage).traffic.counts['crossing:open'].right,1);
  const copy=loadFpsMovementModel(loaded);copy.traffic.values['crossing:open'].right=-1;
  assert.ok(loaded.traffic.values['crossing:open'].right>0,'Checkpoint copies cannot mutate pinned models');
});

test('invalid traffic batches cannot partially update an existing movement model',()=>{
  const model=createFpsMovementModel(),before=structuredClone(model);
  assert.throws(()=>applyFpsMovementRound(model,{id:'bad',samples:[{context:'duel:close:healthy',action:'strafe',reward:.9}],traffic:[{context:'opposing:tight',action:'back',reward:NaN}]}));
  assert.deepEqual(model,before);
  assert.equal(loadFpsMovementModel({...model,traffic:{version:1}}),undefined);
});

test('contact feedback follows the existing learned/frozen movement lifecycle',()=>{
  const learned=new FpsLiveMovementLearner(),frozen=new FpsLiveMovementLearner({mode:'frozen'});
  const sample={context:'following:open',action:'left',reward:.7};
  learned.recordTraffic(sample);frozen.recordTraffic(sample);
  const round=learned.completeRound('blue','traffic:learn');
  assert.deepEqual(round.traffic,[sample]);
  assert.equal(learned.checkpoint().traffic.counts[sample.context].left,1);
  assert.equal(frozen.completeRound('blue','traffic:frozen'),undefined);
  assert.equal(frozen.checkpoint().traffic,undefined);
});

function contactGame(action,mode='frozen'){
  const cards=Array.from({length:10},(_,i)=>({id:`contact-${i}`,name:`Contact ${i}`,stats:{rifling:80,sniping:80,entry:80,utility:80,positioning:80,shotcalling:80}}));
  const model=createFpsMovementModel();model.traffic=createFpsTrafficModel();
  for(const row of Object.values(model.traffic.values))for(const key of Object.keys(row))row[key]=key===action?1:-1;
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),1337,createFpsIdentityContext(cards.slice(0,5),cards.slice(5)),{movementLearning:{mode,model}});
  Object.assign(sim,{phase:'live',time:20,roundLiveAt:0,liveElapsed:20,remaining:80});
  for(const p of sim.actors)Object.assign(p,{hp:0,bomb:false});
  const [p,blocker]=sim.actors.filter(a=>a.attacking);
  for(const [i,a] of [p,blocker].entries())Object.assign(a,{x:-6,z:-34+i*.96,hp:100,vx:0,vz:0,speed:0,jump:false,jumpY:0,groundY:0,
    target:undefined,channel:0,peek:undefined,utilityPreparation:undefined,scopeState:'unscoped',path:[{x:-6,z:-28}],trafficChoice:undefined,trafficBlockedAt:undefined});
  return {sim,p,blocker};
}

test('physical contact obeys the pinned policy instead of forcing a sidestep',()=>{
  for(const action of ['wait','right']){
    const {sim,p,blocker}=contactGame(action);
    for(let i=0;i<24;i++){
      sim.time+=1/30;sim.applyMotion(p,{x:0,z:4.1},1/30,'run');
      assert.ok(Math.hypot(p.x-blocker.x,p.z-blocker.z)>=.92,'Solid teammates never overlap');
      if(i<6)assert.equal(p.x,-6,'No proactive sideways repulsion before a contact choice');
    }
    assert.equal(p.trafficChoice.action,action);
    if(action==='wait')assert.equal(p.x,-6,'Waiting is allowed even when a sidestep exists');
    else assert.ok(p.x>-5.3,'A learned sidestep can move into open space');
  }
});

test('active duel or peek bypasses contact choices',()=>{
  for(const flag of [{target:'enemy'},{peek:{point:{x:0,z:0},until:99}}]){
    const {sim,p}=contactGame('right');Object.assign(p,flag);
    for(let i=0;i<30;i++){sim.time+=1/30;sim.applyMotion(p,{x:0,z:4.1},1/30,'run');}
    assert.equal(p.x,-6);assert.equal(p.trafficChoice,undefined);
  }
});

test('running beside a teammate adds no sideways push or queue slowdown',()=>{
  const {sim,p,blocker}=contactGame('right');blocker.x=p.x+1.15;blocker.z=p.z;
  for(let i=0;i<24;i++){sim.time+=1/30;sim.applyMotion(p,{x:0,z:4.1},1/30,'run');}
  assert.equal(p.x,-6);assert.equal(p.trafficChoice,undefined);
  assert.ok(Math.abs(p.speed-4.1)<1e-6);
});

test('following a moving teammate without a bump never starts a contact choice',()=>{
  const {sim,p,blocker}=contactGame('right');
  p.speed=blocker.speed=4.1;p.vz=blocker.vz=4.1;
  // Stay inside the restaurant's open floor; its north wall is a different kind of blockage.
  for(let i=0;i<12;i++){
    sim.time+=1/30;
    sim.applyMotion(blocker,{x:0,z:4.1},1/30,'run');
    sim.applyMotion(p,{x:0,z:4.1},1/30,'run');
    assert.equal(p.trafficChoice,undefined);
  }
  assert.equal(p.x,-6);assert.ok(Math.abs(p.speed-4.1)<1e-6);
});

test('real contact feedback rewards a teammate getting through and penalizes repeated blockage',()=>{
  for(const [action,moving] of [['wait',true],['advance',false]]){
    const {sim,p,blocker}=contactGame(action,'learn');sim.movementRandom=()=>.5;
    for(let i=0;i<60;i++){
      sim.time+=1/30;sim.applyMotion(p,{x:0,z:4.1},1/30,'run');
      if(moving&&i>=9)sim.applyMotion(blocker,{x:0,z:4.1},1/30,'run');
    }
    const round=sim.movementLearnerGlobal.completeRound('blue',`contact:${action}`);
    const sample=round.traffic.find(s=>s.action===action);
    assert.ok(moving?sample.reward>0:sample.reward<0,JSON.stringify(sample));
    if(!moving)assert.ok(p.stuckFor>.3,'A blocked policy choice must remain visible to stall diagnostics');
  }
});
