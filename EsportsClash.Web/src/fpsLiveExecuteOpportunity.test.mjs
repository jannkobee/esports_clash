import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateLiveExecuteOpportunity} from './fps/fpsLiveExecuteOpportunity.ts';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {generatedTacticalProfile} from './fps/fpsLiveMapCandidates.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from './fps/fpsIdentity.ts';

const ready={entryReady:true,entryNear:true,supportCount:2,grouped:4,allies:4,carrierSeconds:4,
  remaining:70,knownDefenders:0,pressure:0,advantage:0,quiet:true,utilityCount:0,
  smokeCount:0,coverCount:0,utilityAge:0,aggression:.5,utilityPreference:.5};

test('a supported quiet entry can become a contact take under any opening prior',()=>{
  for(const prior of ['prepared','staged','fast','partial']){
    const decision=evaluateLiveExecuteOpportunity({...ready,prior});
    assert.equal(decision.style,'contact');
    assert.equal(decision.releaseNow,true);
  }
});

test('unarmed entries and unsupported players cannot convert quiet uncertainty into an entry',()=>{
  for(const patch of [{entryReady:false},{entryNear:false},{supportCount:0},{carrierSeconds:Infinity},{remaining:8}]){
    const decision=evaluateLiveExecuteOpportunity({...ready,...patch});
    assert.equal(decision.releaseNow,false);
    assert.equal(decision.style,'prepared');
  }
});

test('winning a public numbers advantage opens a fast conversion even under a prepared prior',()=>{
  const decision=evaluateLiveExecuteOpportunity({...ready,quiet:false,knownDefenders:1,pressure:.5,
    utilityCount:4,smokeCount:2,advantage:2,prior:'prepared'});
  assert.equal(decision.style,'fast');
  assert.equal(decision.skipSmokes,true);
  assert.ok(decision.flashDelayCost>0);
});

test('credible defenders and available equipment favor prepared utility over a speculative contact',()=>{
  const decision=evaluateLiveExecuteOpportunity({...ready,quiet:false,knownDefenders:3,pressure:1.4,
    utilityCount:5,smokeCount:2,prior:'contact'});
  assert.equal(decision.style,'prepared');
  assert.equal(decision.skipSmokes,false);
  assert.equal(decision.skipBurn,false);
});

test('a failed or unavailable smoke need not force a healthy supported team to abandon its entry',()=>{
  const decision=evaluateLiveExecuteOpportunity({...ready,quiet:false,knownDefenders:1,pressure:.5,utilityAge:5});
  assert.equal(decision.style,'partial');
  assert.equal(decision.releaseNow,true);
});

test('an already covered entry uses remaining utility without repeating its full smoke setup',()=>{
  const decision=evaluateLiveExecuteOpportunity({...ready,quiet:false,knownDefenders:1,pressure:.5,
    utilityCount:2,smokeCount:0,coverCount:2,utilityAge:5});
  assert.ok(['partial','fast'].includes(decision.style));
  assert.equal(decision.releaseNow,true);
  assert.equal(decision.skipSmokes,true);
  assert.ok(decision.flashDelayCost>0);
});

test('a supported front group can stage a take while the remaining player joins',()=>{
  const decision=evaluateLiveExecuteOpportunity({...ready,supportCount:1,grouped:2,allies:3,quiet:false,
    knownDefenders:1,pressure:.1,utilityCount:2,smokeCount:0,aggression:.9,utilityPreference:.1});
  assert.equal(decision.style,'staged');
  assert.equal(decision.releaseNow,true);
});

const cards=Array.from({length:10},(_,i)=>({id:`execute-opportunity-${i}`,name:`Player ${i}`,
  stats:{rifling:70,sniping:70,entry:70,utility:70,positioning:70,shotcalling:70}}));
const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{id:p.id,
  assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},personality:FPS_IDENTITY_PERSONALITIES[i],
  dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5}])),
  teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};

function assembledEntry(mapId,site='B'){
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),101,identity,{mapId});
  Object.assign(sim,{phase:'live',time:40,remaining:70,site,roundVariant:.8,tacticArchetype:'default_pick',roundAttackPlay:undefined});
  const allies=sim.actors.filter(p=>p.attacking),[entry,support,carrier]=allies;
  // The bots read the map-generated profile (audit §37), so the fixture stands on a generated entry.
  for(const p of allies)Object.assign(p,generatedTacticalProfile(sim.map)[site].entries[0],{hp:0,bomb:false,
    smoke:0,flash:0,incendiary:0,he:0,target:undefined,lastShot:-100,damageAt:-100,reload:0,
    ammo:20,equipped:p.weapon,weaponReady:0,channel:0,utilityPreparation:undefined});
  for(const p of [entry,support,carrier])p.hp=100;
  carrier.bomb=true;
  sim.duty=p=>p===entry?'entry':'trade';
  const order={mode:'execute',site,entryId:entry.id,executePhase:'regroup',phaseAt:40,
    responders:allies.map(p=>p.id),readyAt:39,until:80,strength:0,reason:'Take B'};
  sim.informationOrders[entry.team]=order;
  return {sim,order,entry,support};
}

test('a planned execute flash stays available through a short thrower cooldown',()=>{
  const {sim,order,entry,support}=assembledEntry('fontessa');
  sim.round=2;
  entry.patterns=[{...sim.map.definition.sites.B,rounds:[1]}];
  Object.assign(order,{executePhase:'utility',executeStyle:'prepared',phaseAt:sim.time-1,
    smokeLineupOrder:[],mollySent:true,flashSent:false});
  Object.assign(support,{flash:1,utilityAt:sim.time+.1});
  sim.inImmediateFight=()=>false;
  sim.siteFlashThreats=()=>[{x:support.x,z:support.z+2}];
  const attempts=[];
  sim.throwUtility=(actor,kind)=>{attempts.push({actorId:actor.id,kind});return true;};

  sim.updateExecute();
  assert.equal(order.flashSent,false);
  assert.deepEqual(attempts,[]);
  sim.time+=.21;
  sim.updateExecute();
  assert.deepEqual(attempts,[{actorId:support.id,kind:'flash'}]);
});

for(const mapId of ['fontessa','spillway']){
  test(`the live ${mapId} A entry routes the carrier to legal plant positions`,()=>{
    const {sim,order}=assembledEntry(mapId,'A');
    sim.updateExecute();
    assert.equal(order.executePhase,'breach');
    assert.equal(order.executeStyle,'contact');
  });
  test(`the live ${mapId} entry converts to contact without a smoke/flash script`,()=>{
    const {sim,order}=assembledEntry(mapId);
    sim.updateExecute();
    assert.equal(order.executePhase,'breach');
    assert.equal(order.executeStyle,'contact');
    assert.equal(sim.grenades.length,0);
    assert.equal(order.smokeLineupOrder,undefined);
  });
  test(`the live ${mapId} entry can proceed while distant support prepares unrelated utility`,()=>{
    const {sim,order}=assembledEntry(mapId);
    const distant=sim.actors.filter(p=>p.attacking)[3];
    Object.assign(distant,sim.map.definition.spawns.attackers,{hp:100,utilityPreparation:{kind:'smoke'}});
    sim.updateExecute();
    assert.equal(order.executePhase,'breach');
    assert.equal(distant.utilityPreparation.kind,'smoke');
  });
  test(`the live ${mapId} contact conversion waits for active equipment and the called flash pop`,()=>{
    const {sim,order,entry,support}=assembledEntry(mapId);
    support.utilityPreparation={kind:'flash'};
    sim.updateExecute();
    assert.notEqual(order.executePhase,'breach');
    support.utilityPreparation=undefined;
    order.breachAt=41;order.flashSent=true;sim.remaining=18;
    sim.updateExecute();
    assert.notEqual(order.executePhase,'breach');
    sim.time=41;
    entry.weaponReady=.5;
    sim.updateExecute();
    assert.notEqual(order.executePhase,'breach','The short clock still allows the entry to finish drawing its weapon');
    entry.weaponReady=0;sim.time=41.25;
    sim.updateExecute();
    assert.equal(order.executePhase,'breach');
  });
}
