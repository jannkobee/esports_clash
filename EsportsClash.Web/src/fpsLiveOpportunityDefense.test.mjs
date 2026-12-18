import test from 'node:test';
import assert from 'node:assert/strict';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {distance} from './fps/fpsLiveMap.ts';
import {rememberLiveIntel} from './fps/fpsLiveIntel.ts';
import {evaluateLiveFlankOpportunity} from './fps/fpsLiveFlankOpportunity.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from './fps/fpsIdentity.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

// Defender-side calls from the tactical opportunity evaluator: who answers, what the call rests on,
// and that lawful firm events are not delayed by the planning cadence.
const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const cards=Array.from({length:10},(_,i)=>({id:`defense-${i}`,name:`Player ${i}`,stats:{rifling:75,sniping:75,entry:75,utility:75,positioning:75,shotcalling:75}}));
const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{
  id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},personality:FPS_IDENTITY_PERSONALITIES[i],
  dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5,
}])),teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};

function game(mapId='fontessa'){
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),1337,identity,{mapId});
  Object.assign(sim,{phase:'live',time:40,roundLiveAt:15,liveElapsed:25,remaining:75,site:'A',tacticArchetype:'default_pick',roundAttackPlay:undefined});
  sim.pendingBuys.clear();
  for(const p of sim.actors)Object.assign(p,{
    hp:100,bomb:false,target:undefined,contact:undefined,contactAt:-100,damageAt:-100,lastShot:-100,
    reload:0,weaponReady:0,channel:0,smoke:0,flash:0,incendiary:0,he:0,ammo:20,equipped:p.weapon,
    nextThink:Infinity,nextSense:Infinity,nextJump:Infinity,nextPeek:Infinity,jump:false,jumpY:0,jumpVy:0,
    speed:0,vx:0,vz:0,freezeDelay:0,goal:undefined,path:[],retreatUntil:0,peek:undefined,utilityPreparation:undefined,
  });
  for(const team of ['blue','red'])sim.informationOrders[team]={mode:'hold',responders:[],until:0,readyAt:0};
  const defenders=sim.actors.filter(p=>!p.attacking);
  // Site centres can be inside props (Fontessa's B fountain): stand on the nearest walkable point.
  for(const p of defenders)Object.assign(p,sim.map.safePoint(sim.map.definition.sites[sim.defenseHome(p)]));
  sim.actors.find(p=>p.attacking).bomb=true;
  return {sim,defenders};
}
const kill=(sim,p)=>{p.hp=0;sim.confirmedDeaths.add(p.id);};
const seen=(sim,observer,enemy,point)=>rememberLiveIntel(observer.intel,{key:`seen:${enemy.id}`,enemyId:enemy.id,
  observerId:observer.id,source:'sight',observed:sim.time,confidence:1,uncertainty:.5,x:point.x,z:point.z},sim.time);

for(const mapId of ['fontessa']){
  test(`every remaining attacker seen on A collapses the defense even with only two of them on ${mapId}`,()=>{
    const {sim,defenders}=game(mapId),caller=sim.activeCaller(defenders);
    const attackers=sim.actors.filter(p=>p.attacking);
    for(const p of attackers.slice(2))kill(sim,p);
    kill(sim,defenders.find(p=>p!==caller));
    const allies=defenders.filter(p=>p.hp>0);
    const hold=authoredTactics(sim.map).A.holds[0];
    for(const enemy of attackers.slice(0,2))seen(sim,caller,enemy,hold);
    sim.callFromInformation(caller,allies);
    const order=sim.informationOrders[caller.team];
    assert.equal(order.mode,'rotate');
    assert.equal(order.site,'A');
    assert.equal(order.firm,true,'All located is a firm call');
    assert.equal(order.evidence,'located');
    assert.ok(order.responders.length>=1);
    for(const id of order.responders){
      const p=allies.find(a=>a.id===id);
      assert.ok(!(sim.defenseHome(p)==='A'&&distance(p,sim.map.definition.sites.A)<30),'Responders come from outside A');
    }
  });
}

test('a reinforce call moves a player from the other site, never the defender already standing on it',()=>{
  // The caller draws its call per decision episode (ActorBrain Phase 1, 2026-12-17), so this is a property over
  // episodes: support is the usual answer, and every support call keeps its invariants.
  let support=0;
  const episodes=[1337,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];
  for(const episodeSeed of episodes){
    const {sim,defenders}=game();sim.episodeSeed=episodeSeed;
    const caller=sim.activeCaller(defenders);
    const attackers=sim.actors.filter(p=>p.attacking);
    const entry=authoredTactics(sim.map).B.entries[0];
    // One identified attacker plus corroborating sounds at B: support, not a full commitment.
    seen(sim,caller,attackers[0],entry);
    for(const [i,source] of ['footstep','gunfire'].entries())rememberLiveIntel(caller.intel,{key:`b-noise:${i}`,
      observerId:caller.id,source,observed:sim.time,confidence:.9,uncertainty:2,x:entry.x+i,z:entry.z},sim.time);
    sim.callFromInformation(caller,defenders);
    const order=sim.informationOrders[caller.team];
    if(order.mode!=='reinforce'&&order.mode!=='rotate')continue;
    support++;
    assert.equal(order.site,'B');
    assert.ok(order.responders.length>0);
    for(const id of order.responders){
      const p=defenders.find(a=>a.id===id);
      assert.notEqual(sim.defenseHome(p),'B','The responder must actually move to B');
    }
    assert.ok(order.evidence==='sighted'||order.evidence==='noise');
    assert.ok(defenders.some(p=>sim.defenseHome(p)==='A'&&!order.responders.includes(p.id)),'A keeps a guard');
  }
  assert.ok(support>episodes.length/2,`support for B is the usual call (${support}/${episodes.length})`);
});

test('call evidence, not reason wording, decides whether responders verify a noise-only call',()=>{
  const {sim,defenders}=game(),[p]=defenders.filter(a=>sim.defenseHome(a)==='A');
  const order={mode:'reinforce',site:'B',responders:[p.id],until:sim.time+6,readyAt:sim.time,issuedAt:sim.time,
    strength:1,reason:'Send proportionate support to the pressured lane',callerId:defenders[0].id};
  sim.tVal=(actor,key)=>key==='informationVerification'?1:key==='rotationCommitment'?0:.5;
  assert.match(sim.rotationHesitation(p,{...order,evidence:'noise'},'A',[])??'',/Confirm the B call/);
  // A sighted call still gets a verifier's short look, but far shorter than a noise call.
  sim.time+=.7;
  assert.equal(sim.rotationHesitation(p,{...order,evidence:'sighted',issuedAt:sim.time-.7},'A',[]),undefined);
  assert.match(sim.rotationHesitation(p,{...order,evidence:'noise',issuedAt:sim.time-.7},'A',[])??'',/Confirm the B call/);
});

test('a fallen site is answered at once, even while a hold call is still running',()=>{
  const {sim,defenders}=game(),caller=sim.activeCaller(defenders);
  sim.informationOrders[caller.team]={mode:'hold',responders:[],until:sim.time+6,readyAt:sim.time,issuedAt:sim.time,
    strength:0,reason:'Hold',callerId:caller.id,opportunityId:'contain',lifecycle:'communicated'};
  // The opportunity cadence has just run: a fallen site must not wait for it.
  sim.nextOpportunityAt[caller.team]=sim.time+1.2;
  const bHome=defenders.filter(p=>sim.defenseHome(p)==='B'&&p!==caller);
  assert.ok(bHome.length>=1);
  const [anchor,...rest]=bHome;
  kill(sim,anchor);
  sim.corpses.push({id:999,playerId:anchor.id,attacking:false,at:sim.time,x:anchor.x,z:anchor.z,level:anchor.level,y:0,yaw:0,vx:0,vz:0,vy:0,crouch:false});
  for(const p of rest)Object.assign(p,sim.map.safePoint(sim.map.definition.sites.A));
  const allies=defenders.filter(p=>p.hp>0);
  sim.callFromInformation(caller,allies);
  const order=sim.informationOrders[caller.team];
  assert.equal(order.mode,'rotate');
  assert.equal(order.site,'B');
  assert.ok(order.responders.length<=2,'One lost anchor gets a measured response');
  assert.ok(allies.some(p=>!order.responders.includes(p.id)),'Someone keeps A');
});

test('three defenders up in numbers can still send an information pair',()=>{
  const {sim,defenders}=game(),caller=sim.activeCaller(defenders);
  const attackers=sim.actors.filter(p=>p.attacking);
  for(const p of attackers.slice(2))kill(sim,p);
  for(const p of defenders.filter(p=>p!==caller).slice(0,2))kill(sim,p);
  const allies=defenders.filter(p=>p.hp>0);
  assert.equal(allies.length,3);
  // Nothing fresh is known, so the 3v2 defense may go looking. The call must at least be possible.
  sim.liveElapsed=30;
  sim.callFromInformation(caller,allies);
  const evaluation=sim.tacticalOpportunityDiagnostics().recent.at(-1);
  const probes=evaluation.candidates.filter(c=>c.kind==='probe');
  assert.ok(probes.some(c=>c.eligible),`A 3v2 must be able to probe: ${probes.map(c=>c.rejection).join('; ')}`);
});

test('a call still wanted after it lapses is extended without a fresh acknowledgement',()=>{
  // The caller draws its call from round-stable preference noise (ActorBrain Phase 1, 2026-12-17), so the first call
  // varies by episode seed. Property: whenever the same call is still wanted after it lapses, it is extended in place.
  let extended=0;
  for(const episodeSeed of [1337,1,2,3,4,5,6,7,8,9,10,11]){
    const {sim,defenders}=game();sim.episodeSeed=episodeSeed;
    const caller=sim.activeCaller(defenders);
    // Early in the round nothing is quiet for long, so holding the setup is the usual call.
    sim.liveElapsed=6;
    sim.callFromInformation(caller,defenders);
    const first=sim.informationOrders[caller.team];
    assert.ok(first.opportunityId);
    const issuedAt=first.issuedAt;
    sim.time=first.until+.1;
    sim.nextOpportunityAt[caller.team]=0;
    sim.callFromInformation(caller,defenders);
    const second=sim.informationOrders[caller.team];
    if(second.opportunityId!==first.opportunityId)continue;
    extended++;
    assert.equal(second,first,'The call is extended in place');
    assert.equal(second.issuedAt,issuedAt,'Same call keeps its original call time');
    assert.ok(second.until>sim.time);
  }
  assert.ok(extended>=6,`the same call is usually still wanted (${extended}/12)`);
});

test('a non-lurker needs contact or a rotation to exploit before taking a flank',()=>{
  const actor={id:'flanker',x:0,z:0,duty:'trade',hp:100,ammo:25,bomb:false};
  const carrier={id:'carrier',x:20,z:0,duty:'support',hp:100,ammo:25,bomb:true};
  const cover={id:'cover',x:22,z:0,duty:'entry',hp:100,ammo:25,bomb:false};
  const context={actor,allies:[actor,carrier,cover],point:{x:8,z:2},travelSeconds:2,returnSeconds:4,exposure:0,
    remaining:60,initiative:.6,autonomy:.6,rotationEvidence:0,nearMid:true,committed:false,groupedRush:false};
  const idle=evaluateLiveFlankOpportunity(context);
  assert.equal(idle.eligible,false);
  assert.match(idle.reason,/No team contact or rotation/);
  assert.equal(evaluateLiveFlankOpportunity({...context,mainGroupEngaged:true}).eligible,true);
  assert.equal(evaluateLiveFlankOpportunity({...context,rotationEvidence:.5}).eligible,true);
  // The designated lurker does not need a trigger, and a passive personality still lurks.
  assert.equal(evaluateLiveFlankOpportunity({...context,actor:{...actor,duty:'lurker'},initiative:.1,autonomy:.2,travelSeconds:9}).eligible,true);
});
