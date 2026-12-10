import test from 'node:test';
import assert from 'node:assert/strict';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from './fps/fpsIdentity.ts';
import {emptyLiveIntel,rememberLiveIntel} from './fps/fpsLiveIntel.ts';
import {launchLiveGrenade,predictLiveGrenade} from './fps/fpsLiveGrenades.ts';
import {solveLiveGrenadeThrow} from './fps/fpsLiveLineups.ts';
import {liveGroundHeight} from './fps/fpsLiveTerrain.ts';
import {judgeFpsUtilityOutcome} from './fps/fpsUtilityPurpose.ts';

test('a smoke-clearing grenade only gets credit for disturbing a live smoke',()=>{
  const intent={grenade:'he',primary:'SMOKE_CLEARING'};
  assert.equal(judgeFpsUtilityOutcome(intent,{landingError:25,enemyDamage:30,smokesDisturbed:0}).achieved,false);
  assert.equal(judgeFpsUtilityOutcome(intent,{landingError:4,enemyDamage:0,smokesDisturbed:1}).achieved,true);
});

test('teammates outside the forecast flash volume are not told to turn or swing',()=>{
  const {sim,p}=game(),ally=sim.actors.find(actor=>actor.team===p.team&&actor!==p);
  Object.assign(ally,{hp:100,x:p.x,z:p.z,jumpY:0,target:undefined});
  const forecast={x:ally.x,y:40,z:ally.z,detonateAt:sim.time+1.4};
  sim.prepareFlashTeam(p,forecast,{actorId:ally.id,threat:{x:ally.x,z:ally.z}});
  assert.equal(ally.lookAwayPoint,undefined);
  assert.equal(ally.flashWindow,undefined);
});

const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const cards=Array.from({length:10},(_,i)=>({id:`utility-polish-${i}`,name:`Player ${i}`,stats:{rifling:80,positioning:80,entry:80,sniping:80,utility:80,shotcalling:80}}));
const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},personality:FPS_IDENTITY_PERSONALITIES[i],dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5}])),teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};
function game(attacking=true,seed=1337){
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,identity);
  Object.assign(sim,{phase:'live',time:20,roundLiveAt:0,liveElapsed:30,remaining:70,site:'B',defenseSetup:'standard',tacticArchetype:'default_pick',fakeSite:undefined});
  sim.pendingBuys.clear();sim.grenades=[];sim.smokes=[];sim.fires=[];
  for(const p of sim.actors)Object.assign(p,{hp:0,profile:undefined,bomb:false,target:undefined,role:'trade',intel:emptyLiveIntel(),intelManaged:true,
    lastShot:-100,damageAt:-100,seenAt:-100,reload:0,weaponReady:0,channel:0,smoke:0,flash:0,he:0,incendiary:0,utilityAt:0,
    utilityPreparation:undefined,smokeLineupGoal:undefined,smokeLineupId:undefined,retreatUntil:0,
    nextSense:Infinity,nextThink:Infinity,nextPeek:Infinity,nextJump:Infinity,freezeDelay:0,vx:0,vz:0,speed:0,crouch:false,jump:false,
    jumpY:liveGroundHeight(p),jumpVy:0,path:[],goal:undefined,peek:undefined,clearUntil:0,flashWindow:undefined,knownSmokes:[],ammo:25,equipped:p.weapon});
  const p=sim.actors.find(a=>a.attacking===attacking);
  Object.assign(p,{hp:100,x:0,z:-17,jumpY:0,yaw:0});
  sim.informationOrders[p.team]={mode:'hold',responders:[],until:sim.time+5,strength:0,reason:'Hold current space'};
  return {sim,p};
}
test('flash follow-up credits damage by a teammate while the victim is blinded by that throw',()=>{
  const {sim,p}=game();
  const teammate=sim.actors.find(actor=>actor.team===p.team&&actor!==p);
  const opponent=sim.actors.find(actor=>actor.team!==p.team);
  Object.assign(teammate,{hp:100,x:19,z:-12});
  Object.assign(opponent,{hp:100,x:19,z:-4,yaw:Math.PI,jumpY:0});
  const flash={id:995,kind:'flash',actorId:p.id,team:p.team,x:19,y:1.6,z:-10,vx:0,vy:0,vz:0,
    releaseAt:sim.time-1.5,detonateAt:sim.time,coordinated:false};
  const intent={grenade:'flash',primary:'ENTRY_SUPPORT',secondary:[],objective:'Support the entry'};
  sim.grenadeIntents.set(flash.id,intent);
  sim.utilityLog.push({grenadeId:flash.id,round:sim.round,team:p.team,actorId:p.id,at:flash.releaseAt,intent});
  sim.grenades.push(flash);
  sim.stepGrenades(0);
  assert.equal(sim.utilityPurposeLog()[0].outcome.enemiesBlinded,1);
  sim.damage(p,opponent,10,false,p.weapon,false);
  assert.equal(sim.utilityPurposeLog()[0].outcome.teammateUsedOpening,false);
  sim.damage(teammate,opponent,10,false,teammate.weapon,false);
  assert.equal(sim.utilityPurposeLog()[0].outcome.teammateUsedOpening,true);
});
function contact(sim,p,point,source='sight',uncertainty=.5){
  rememberLiveIntel(p.intel,{key:'reported-contact',observerId:p.id,source,...point,observed:sim.time-.2,confidence:.95,uncertainty},sim.time);
}
function recordThrows(sim){
  const calls=[];
  sim.throwUtility=(_p,kind,target)=>{calls.push({kind,target:{...target}});return true;};
  return calls;
}

test('a recent precise Mid contact can receive real HE preparation, release and paid consumption',()=>{
  const {sim,p}=game();p.he=1;contact(sim,p,{x:0,z:-4});
  sim.useInformationUtility(p,[p]);
  assert.equal(p.utilityPreparation.kind,'he');assert.equal(p.he,1);assert.equal(sim.grenades.length,0);
  sim.time=p.utilityPreparation.readyAt;sim.releaseUtilityPreparation(p);
  assert.equal(p.he,0);assert.equal(sim.grenades.length,1);assert.equal(sim.grenades[0].kind,'he');
});

test('imprecise contact areas do not receive exact damaging grenade throws',()=>{
  const {sim,p}=game();Object.assign(p,{he:1,incendiary:1});contact(sim,p,{x:0,z:-4},'sight',7);
  const calls=recordThrows(sim);sim.useInformationUtility(p,[p]);assert.deepEqual(calls,[]);
});

test('incendiaries are conserved when observed smoke will extinguish them',()=>{
  const {sim,p}=game();p.incendiary=1;contact(sim,p,{x:0,z:-4});
  p.knownSmokes=[{id:44,x:0,z:-4,y:1.4,radius:4.8,startedAt:sim.time-3,expires:sim.time+12}];
  const calls=recordThrows(sim);sim.useInformationUtility(p,[p]);assert.deepEqual(calls,[]);
});

test('teammates reserve the same HE target during preparation and released flight',()=>{
  for(const state of ['preparing','released']){
    const {sim,p}=game();p.he=1;contact(sim,p,{x:0,z:-4});
    const mate=sim.actors.find(a=>a.team===p.team&&a!==p);Object.assign(mate,{hp:100,x:0,z:-19});
    if(state==='preparing')mate.utilityPreparation={kind:'he',target:{x:0,z:-4}};
    else sim.grenades=[launchLiveGrenade(501,'he',mate.id,mate.team,{x:0,z:-17},{x:0,z:-4},sim.time)];
    const calls=recordThrows(sim);sim.useInformationUtility(p,[p,mate]);assert.deepEqual(calls,[],state);
  }
});

test('a support conserves a flash while the nearby entry is stationary and no fresh cue exists',()=>{
  const {sim,p}=game();Object.assign(p,{role:'support',flash:1,x:19,z:0});
  const entry=sim.actors.find(a=>a.team===p.team&&a!==p);Object.assign(entry,{hp:100,role:'entry',x:19,z:6,speed:0,goal:undefined,bomb:false});
  const calls=recordThrows(sim);sim.useInformationUtility(p,[p,entry]);assert.deepEqual(calls,[]);
  entry.goal={x:20,z:16};sim.useInformationUtility(p,[p,entry]);assert.equal(calls[0]?.kind,'flash');
});

test('utility handoff priority gives an active site execute room and still rewards useful sharing',()=>{
  for(const seed of [101,202,303]){
    const {sim,p}=game(true,seed),entry=sim.actors.find(a=>a.team===p.team&&a!==p);
    const site=sim.map.safePoint(sim.map.definition.sites.B);
    Object.assign(p,{role:'support',x:site.x-1,z:site.z,hp:100,flash:2,goal:{...site},speed:2,yaw:0});
    Object.assign(entry,{role:'entry',x:site.x,z:site.z,hp:100,flash:0,goal:{...site},speed:2,yaw:0});
    sim.informationOrders[p.team]={mode:'execute',site:'B',executePhase:'breach',responders:[],until:sim.time+8,strength:.9,reason:'B execute'};
    const executing=sim.utilityHandoffPriority(p,entry,'flash');
    sim.informationOrders[p.team]={mode:'hold',responders:[],until:sim.time+8,strength:.5,reason:'Hold B'};
    Object.assign(p,{speed:0,goal:undefined});Object.assign(entry,{speed:0,goal:undefined});
    const unhurried=sim.utilityHandoffPriority(p,entry,'flash');
    assert.ok(unhurried>executing,`seed ${seed}: a useful handoff should cost more during an active breach (${unhurried} <= ${executing})`);
    assert.ok(unhurried>.1,`seed ${seed}: sharing remains available when the team is not advancing`);
  }
});

test('active execute movement outranks a flash handoff, while a quiet site still permits it',()=>{
  const {sim,p}=game(true,101),entry=sim.actors.find(a=>a.team===p.team&&a!==p);
  const site=sim.map.safePoint(sim.map.definition.sites.B);
  Object.assign(p,{role:'anchor',x:site.x-1,z:site.z,hp:100,flash:2,goal:{...site},speed:2,yaw:0});
  Object.assign(entry,{role:'entry',x:site.x,z:site.z,hp:100,flash:0,goal:{...site},speed:2,yaw:0});
  sim.informationOrders[p.team]={mode:'execute',site:'B',executePhase:'breach',responders:[],until:sim.time+8,strength:.9,reason:'B execute'};
  sim.stepLiveDrops();
  assert.equal(p.handoff,undefined,'the donor keeps moving while the entry is advancing through the breach');
  sim.informationOrders[p.team]={mode:'hold',responders:[],until:sim.time+8,strength:.5,reason:'Hold B'};
  Object.assign(p,{speed:0,goal:undefined});Object.assign(entry,{speed:0,goal:undefined});
  sim.stepLiveDrops();
  assert.equal(p.handoff?.item,'flash','the useful donation remains available when execute pressure clears');
  Object.assign(p,{goal:{...site},speed:2});Object.assign(entry,{goal:{...site},speed:2});
  sim.informationOrders[p.team]={mode:'execute',site:'B',executePhase:'breach',responders:[],until:sim.time+8,strength:.9,reason:'B execute'};
  assert.equal(sim.stepHandoff(p,1/30),false,'a newly urgent breach cancels an in-progress handoff');
  assert.equal(p.handoff,undefined);
  assert.equal(p.equipped,p.weapon,'cancelling returns the donor to their weapon');
});

test('HE smoke clearance requires a ready teammate who can use the temporary gap',()=>{
  for(const state of ['ready','reload','empty','blinded','turning-away']){
    const {sim,p}=game();Object.assign(p,{he:1,x:20,z:-10});contact(sim,p,{x:20,z:8},'footstep');
    p.knownSmokes=[{id:55,x:20,z:0,y:1.4,radius:4.8,startedAt:sim.time-3,expires:sim.time+12}];
    const mate=sim.actors.find(a=>a.team===p.team&&a!==p);Object.assign(mate,{hp:100,x:20,z:-9,jumpY:0,yaw:0,decision:'pressure'});
    if(state==='reload')mate.reload=1;if(state==='empty')mate.ammo=0;if(state==='blinded')mate.blinded=.8;if(state==='turning-away')mate.yaw=Math.PI;
    const calls=recordThrows(sim);sim.useInformationUtility(p,[p,mate]);
    assert.equal(calls.length,state==='ready'?1:0,state);
    if(state==='ready')assert.deepEqual(calls[0],{kind:'he',target:{x:20,z:0}});
  }
});

test('an urgent elected defuser keeps time for the stick instead of drawing a smoke',()=>{
  const {sim,p}=game(false);Object.assign(p,{x:20,z:20,smoke:1,kit:true});
  sim.bomb={status:'planted',x:20,z:21,remaining:7,site:'B'};
  const calls=recordThrows(sim);sim.usePostPlantUtility(p,[p]);assert.deepEqual(calls,[]);
  sim.bomb.remaining=20;sim.usePostPlantUtility(p,[p]);assert.equal(calls[0]?.kind,'smoke');
});

test('post-plant attackers choose HE over a molly that would be extinguished by known bomb smoke',()=>{
  const {sim,p}=game();Object.assign(p,{x:20,z:7,incendiary:1,he:1,heardDefuseAt:sim.time});
  sim.bomb={status:'planted',x:20,z:21,remaining:15,site:'B'};
  p.knownSmokes=[{id:77,x:20,z:21,y:1.4,radius:4.8,startedAt:sim.time-3,expires:sim.time+12}];
  const calls=recordThrows(sim);sim.usePostPlantUtility(p,[p]);assert.equal(calls[0]?.kind,'he');
});

test('post-plant decisions do not inspect unobserved enemy smoke and fire',()=>{
  function run(hiddenHazards){
    const {sim,p}=game();Object.assign(p,{x:20,z:7,incendiary:1,heardDefuseAt:sim.time});
    sim.bomb={status:'planted',x:20,z:21,remaining:15,site:'B'};
    if(hiddenHazards){
      sim.smokes=[{id:88,x:20,z:21,y:1.4,radius:4.8,startedAt:sim.time-3,expires:sim.time+12}];
      sim.fires=[{id:89,x:20,z:21,team:p.team==='red'?'blue':'red',startedAt:sim.time-2,expires:sim.time+5,radius:4.2}];
      sim.observablePoint=()=>false;
    }
    const calls=recordThrows(sim);sim.usePostPlantUtility(p,[p]);return calls;
  }
  assert.deepEqual(run(true),run(false));assert.equal(run(false)[0]?.kind,'incendiary');
});

test('post-plant utility is conserved when its setup and flight cannot beat the explosion',()=>{
  const {sim,p}=game();Object.assign(p,{x:20,z:7,incendiary:1,he:1,heardDefuseAt:sim.time});
  sim.bomb={status:'planted',x:20,z:21,remaining:1.8,site:'B'};
  const calls=recordThrows(sim);sim.usePostPlantUtility(p,[p]);assert.deepEqual(calls,[]);
});

test('retake flash, HE, and incendiary throws solve arcs over tall cover even during idle weapon draw',()=>{
  const coverTarget={x:19,z:21};
  for(const kind of ['flash','he','incendiary']){
    const {sim,p}=game(false);
    // Give the HE and fire room to clear the B screen before their shorter fuses expire.
    const hand={x:17,z:kind==='flash'?33:35};
    const baseHeight=1.55+liveGroundHeight(hand);
    const solved=solveLiveGrenadeThrow(kind,hand,coverTarget,baseHeight);
    assert.ok(solved,`${kind} should find a wall-clearing arc over b-screen`);
    assert.ok(solved.forecast.z<26.5,`solved ${kind} should land beyond b-screen (z=${solved.forecast.z.toFixed(2)})`);
    Object.assign(p,{...hand,groundY:liveGroundHeight(hand),jumpY:liveGroundHeight(hand),yaw:Math.PI,
      equipped:p.weapon,weaponReady:.35,[kind]:1});
    // Supply the flash pop spot directly to isolate flight through the screen from pop-spot selection.
    const ok=sim.throwUtility(p,kind,coverTarget,undefined,undefined,false);
    assert.equal(ok,true,`idle weaponReady must not block retake ${kind} setup over tall cover`);
    assert.equal(p.utilityPreparation?.kind,kind);
    sim.time=p.utilityPreparation.readyAt;
    sim.releaseUtilityPreparation(p);
    const released=sim.grenades.find(g=>g.actorId===p.id);
    assert.ok(released,`prepared ${kind} is released`);
    const landed=predictLiveGrenade(released,released.releaseAt,sim.map);
    assert.ok(landed.z<26.5,`released ${kind} clears b-screen (z=${landed.z.toFixed(2)})`);
    if(kind==='incendiary')assert.ok(landed.y<.12,'the bot must reach the floor behind B screen');
  }
});

test('lawful contact increases retake utility while active sticks are protected from teammate flashes',()=>{
  const attempts=(seed,kind,source,channel=0)=>{
    const {sim,p}=game(false,seed);
    const ally=sim.actors.find(a=>a!==p&&!a.attacking);
    const nearBomb={x:20,z:22};
    Object.assign(ally,{...nearBomb,hp:100,yaw:Math.PI,kit:true,channel,jumpY:liveGroundHeight(nearBomb)});
    Object.assign(p,{x:17,z:33,yaw:Math.PI,[kind]:1});
    sim.bomb={status:'planted',x:20,z:21,remaining:26,site:'B'};
    if(source)rememberLiveIntel(p.intel,{key:'site-report',observerId:ally.id,via:ally.id,source,
      x:20,z:source==='gunfire'?8.5:14,observed:sim.time-1.2,confidence:.95,uncertainty:1.5},sim.time);
    const calls=recordThrows(sim);
    sim.usePostPlantUtility(p,[p,ally]);
    return calls.length;
  };
  let quiet=0,reported=0,gunfireHe=0,gunfireFlash=0;
  for(const seed of [101,202,303]){
    for(const kind of ['smoke','incendiary','he','flash']){
      quiet+=attempts(seed,kind,undefined);
      reported+=attempts(seed,kind,'sight');
    }
    gunfireHe+=attempts(seed,'he','gunfire')-attempts(seed,'he',undefined);
    gunfireFlash+=attempts(seed,'flash','gunfire');
    assert.equal(attempts(seed,'flash',undefined),0,'no flash without a report or a teammate in contact');
    assert.equal(attempts(seed,'flash','gunfire',3.2),0,'an active stick rules out a retake flash');
  }
  assert.ok(reported>quiet,'delayed team sightings make utility more useful');
  assert.ok(gunfireHe>0,'precise remote gunfire gives HE an opportunity');
  assert.ok(gunfireFlash>0,'an eligible flash is possible before the teammate starts the defuse');
});
