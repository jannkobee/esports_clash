import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from './fps/fpsIdentity.ts';
import {chooseLiveApproach,liveSmokeOccludes,canInvestigateLiveContact,shouldFakeLiveDefuse} from './fps/fpsLiveBrain.ts';
import {freshFpsExhibitionSeed} from './fps/fpsExhibitionSeed.ts';
import {recordFpsOpponentPattern,knownFpsTendency} from './fps/fpsOpponentPatterns.ts';
import {launchLiveGrenade,predictLiveGrenade,stepLiveGrenade,LIVE_UTILITY_RULES} from './fps/fpsLiveGrenades.ts';
import {liveShotSpeedLimit,advanceLiveJump,LIVE_JUMP_VELOCITY} from './fps/fpsLiveMovement.ts';
import {liveWalkable,findLivePath,distance,createLiveMapRuntime,FONTESSA_MAP_RUNTIME,LIVE_FPS_MAP,LIVE_ACTOR_RADIUS} from './fps/fpsLiveMap.ts';
import {segmentHitsWall} from './fps/fpsSpatialWorld.ts';
import {createLiveRoutePlanner,assignLiveObjective} from './fps/fpsLivePlanning.ts';
import {liveOrderActive} from './fps/fpsLiveTactics.ts';

const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const cards=Array.from({length:10},(_,i)=>({id:`brain-${i}`,name:`Player ${i}`,stats:{rifling:80,positioning:80,entry:80,sniping:80,utility:80,shotcalling:80}}));
const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{id:p.id,assignments:{t:FPS_T_POSITIONS[(i)%5],ct:FPS_CT_POSITIONS[(i)%5]},personality:FPS_IDENTITY_PERSONALITIES[i],dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5}])),teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};
const game=()=>{const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),1337,identity);sim.phase='live';sim.time=40;sim.liveElapsed=25;sim.remaining=90;return sim;};
const contact=(round,overrides={})=>({key:'enemy:known',enemyId:'known',observerId:'scout',source:'sight',x:20,z:10,observed:round*100,confidence:.9,uncertainty:.5,...overrides});

// Small physical fixtures keep navigation/aim regressions independent of superseded village coordinates.
function physicalMap(solids=[]){
  const d=FONTESSA_MAP_RUNTIME.definition;
  return createLiveMapRuntime({...d,runtimeId:'brain-physics-fixture',width:24,depth:24,
    bounds:{clampMinX:-12,clampMaxX:12,clampMinZ:-12,clampMaxZ:12,navMinX:-12,navMaxX:12,navMinZ:-12,navMaxZ:12},
    solids,movementSolids:solids,collisionSolids:solids,destructibles:[],radialShapesById:{},jumpShortcuts:[],
    spawns:{attackers:{x:-3,z:-8},defenders:{x:-3,z:8}},sites:{A:{x:-3,z:7},B:{x:5,z:7}},
    terrainSpec:{id:'brain-physics-fixture',bounds:{minX:-12,maxX:12,minZ:-12,maxZ:12},baseHeight:0,groundPatches:[],disableDefaultClamp:true},
    nav:{...d.nav,defaultStep:1,levels:['street'],fineNodes:[],fineLinks:[]}});
}
const randomFor=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};

test('new exhibition allocations never reuse the previous or setup seed, even with repeated entropy',()=>{
  let previous=1337;
  for(let i=0;i<100;i++){
    const seed=freshFpsExhibitionSeed(previous,()=>1336);
    assert.notEqual(seed,previous);assert.ok(seed>=1&&seed<=2147483647);previous=seed;
  }
  assert.notEqual(freshFpsExhibitionSeed(2147483647,()=>2147483646),2147483647);
});

test('fresh danger and objective urgency override an otherwise stable route commitment',()=>{
  const candidates=[{key:'left',point:{x:-6,z:4},purpose:'entry'},{key:'right',point:{x:6,z:4},purpose:'entry'},{key:'flank',point:{x:0,z:3},purpose:'flank'}];
  const base={position:{x:0,z:0},role:'lurker',remaining:80,judgment:1,allies:[],beliefs:[],previous:'flank',committed:true,visited:new Set(),execute:false};
  assert.equal(chooseLiveApproach(candidates,base,()=>.5).key,'flank');
  assert.notEqual(chooseLiveApproach(candidates,{...base,remaining:20},()=>.5).key,'flank');
  assert.equal(chooseLiveApproach(candidates.slice(0,2),{...base,previous:'left',beliefs:[{x:-6,z:4,age:0,certainty:1,radius:1}]},()=>0).key,'right');
});

test('investigations and fake defuses require useful recent evidence and enough time',()=>{
  const from={x:0,z:0},belief={x:5,z:0,age:1,certainty:.8,radius:2};
  assert.equal(canInvestigateLiveContact(from,belief,60),true);
  assert.equal(canInvestigateLiveContact(from,{...belief,x:30},60),false);
  assert.equal(canInvestigateLiveContact(from,{...belief,age:8},60),false);
  assert.equal(canInvestigateLiveContact(from,belief,22),false);
  assert.equal(shouldFakeLiveDefuse(30,false,false,[belief],from),true);
  assert.equal(shouldFakeLiveDefuse(30,false,false,[],from),false);
  assert.equal(shouldFakeLiveDefuse(30,false,true,[belief],from),false);
  assert.equal(shouldFakeLiveDefuse(14,false,false,[belief],from),false);
});

test('fresh pressure cancels a quiet CT scout order before its timer expires',()=>{
  const sim=game(),allies=sim.actors.slice(0,5),caller=allies[2];
  allies.forEach((p,i)=>{p.role=i===0?'anchor':i===2?'caller':'trade';p.target=undefined;});
  sim.informationOrders.blue={mode:'probe',responders:[allies[1].id,allies[2].id],point:{x:-19,z:9},until:sim.time+15,strength:0,reason:'Check quiet space'};
  sim.observeIntel(caller,{...contact(1),observed:sim.time,confidence:.7},false);
  sim.callFromInformation(caller,allies);
  // Since 2026-11-21 the caller scores options; the old `watch` mode (intent text only) is gone. The
  // invariant: the scouts are recalled at once, and at most one proportionate supporter moves.
  assert.notEqual(sim.informationOrders.blue.mode,'probe');
  assert.ok(sim.informationOrders.blue.responders.length<=1);
});

test('a defuser with no current threat commits instead of automatically faking',()=>{
  const sim=game(),p=sim.actors[0];
  sim.actors.forEach((a,i)=>{a.hp=i===0||i===5?100:0;});
  // Already kneeling over the device with the view on it (a defuse needs the view on the device).
  Object.assign(p,{x:-23,z:21,speed:0,vx:0,vz:0,channel:.4,smoke:0,target:undefined,pitch:-1.5});
  sim.bomb={status:'planted',x:p.x,z:p.z,site:'A',remaining:30};
  sim.objective(p,1/30);
  assert.equal(p.action,'Defusing');assert.ok(p.channel>.4);assert.equal(p.fakeDefuseHoldUntil,undefined);
});

test('route choice responds to role, crowded space, knowledge and the objective clock',()=>{
  const candidates=[{key:'entry',point:{x:-2,z:4},purpose:'entry'},{key:'flank',point:{x:2,z:4},purpose:'flank'}];
  const base={position:{x:0,z:0},role:'entry',remaining:80,judgment:1,allies:[],beliefs:[],committed:false,visited:new Set(),execute:false};
  assert.equal(chooseLiveApproach(candidates,base,()=>.5).key,'entry');
  assert.equal(chooseLiveApproach(candidates,{...base,role:'lurker'},()=>.5).key,'flank');
  assert.equal(chooseLiveApproach(candidates,{...base,role:'lurker',remaining:20},()=>.5).key,'entry');
  const spread=[{key:'left',point:{x:-5,z:4},purpose:'entry'},{key:'right',point:{x:5,z:4},purpose:'entry'}];
  assert.equal(chooseLiveApproach(spread,{...base,allies:[{x:-5,z:4}]},()=>.5).key,'right');
  assert.equal(chooseLiveApproach(spread,{...base,beliefs:[{x:5,z:4,radius:2,certainty:1}]},()=>.5).key,'left');
  assert.equal(chooseLiveApproach(spread,{...base,previous:'right',committed:true},()=>0).key,'right');
});

test('opponent tendencies weigh separate prior rounds by recency and distinguish early pressure',()=>{
  // P8.3 (2026-12-11): no sample cut-off; one round is weak evidence, repeated sightings in it add nothing.
  const once=[];recordFpsOpponentPattern(once,contact(1),1,12);
  const patterns=[];
  for(let i=0;i<100;i++)recordFpsOpponentPattern(patterns,contact(1),1,12);
  const single=knownFpsTendency(patterns,2);
  assert.deepEqual(single,knownFpsTendency(once,2),'one round counts once');
  assert.equal(single.samples,1);assert.ok(single.confidence>0&&single.confidence<.4);
  recordFpsOpponentPattern(patterns,contact(2,{source:'footstep',enemyId:undefined}),2,10);
  const afterFootstep=knownFpsTendency(patterns,3);
  recordFpsOpponentPattern(patterns,contact(2,{via:'teammate'}),2,18);
  const two=knownFpsTendency(patterns,3);
  assert.equal(two.area,'B');assert.equal(two.samples,2);assert.equal(two.early,2);
  assert.ok(two.confidence>afterFootstep.confidence,'a second round raises confidence');
  assert.ok(two.earlyWeight>afterFootstep.earlyWeight);
  assert.ok(knownFpsTendency(patterns,6).confidence<knownFpsTendency(patterns,3).confidence,'older rounds weigh less');
  assert.equal(knownFpsTendency(patterns,10),undefined,'rounds outside the window are forgotten');
});

test('CT information probes keep two site guards and ignore hidden enemy coordinates',()=>{
  const setup=()=>{
    const sim=game(),allies=sim.actors.slice(0,5);
    allies.forEach((a,i)=>Object.assign(a,{x:i<3?-19:20,z:20,role:i===0||i===3?'anchor':i===2?'caller':'trade',target:undefined,reload:0,hp:100,smoke:0,flash:0}));
    sim.nextInformationProbe.blue=0;
    return {sim,allies,caller:allies[2]};
  };
  const a=setup(),b=setup();
  b.sim.actors.slice(5).forEach(p=>Object.assign(p,{x:0,z:-42}));
  for(const {sim,allies,caller} of [a,b])sim.callFromInformation(caller,allies);
  const order=a.sim.informationOrders.blue;
  assert.ok(order.responders.length<=a.allies.length-2,'information probes preserve two site guards');
  assert.ok(!order.responders.includes(a.allies[0].id));assert.ok(!order.responders.includes(a.allies[3].id));
  assert.deepEqual(order,b.sim.informationOrders.blue);
  a.sim.time=order.readyAt+.01;
  const scout=a.allies.find(p=>p.id===order.responders[0]);a.sim.decide(scout);
  assert.ok(a.sim.map.walkable(scout.goal),'the scout chooses a legal destination after the defense scorer runs');
  if(distance(scout,scout.goal)>1)assert.ok(scout.path.length);
  if(scout.radioMessage?.includes('on my way'))assert.ok(distance(scout,scout.goal)>.8);
});

test('a caller orders a supported execute but does not grant a firing target',()=>{
  const sim=game(),allies=sim.actors.slice(5),caller=allies[0];sim.site='A';
  allies.forEach(p=>Object.assign(p,{x:-19,z:13,target:undefined}));
  sim.callFromInformation(caller,allies);
  const order=sim.informationOrders.red;
  assert.equal(order.mode,'execute');assert.equal(order.callerId,caller.id);assert.ok(order.readyAt>=sim.time);
  assert.ok(allies.every(p=>p.target===undefined));assert.match(caller.radioMessage,/IGL/);
});

test('pressure strafing brakes and fires instead of orbiting without shots',()=>{
  const sim=game(),p=sim.actors[0],enemy=sim.actors[5];sim.map=physicalMap();
  sim.actors.forEach(a=>Object.assign(a,{hp:0,nextSense:Infinity,nextThink:Infinity,nextShot:Infinity}));
  Object.assign(p,{hp:100,x:0,z:-5,jumpY:0,groundY:0,yaw:0,weapon:'m4a1_s',equipped:'m4a1_s',weaponReady:0,ammo:20,bomb:false,decision:'pressure',target:enemy.id,acquired:0,nextShot:0,aimPoint:{x:0,z:2},retreatUntil:0,freezeDelay:0});
  Object.assign(enemy,{hp:1000,x:0,z:2,jumpY:0,groundY:0,yaw:Math.PI,bomb:false});
  const actions=new Set();
  for(let i=0;i<100;i++){sim.step();actions.add(p.action);assert.ok(sim.map.walkable(p));}
  assert.ok(actions.has('Strafing'));assert.ok(actions.has('Counter-strafing'));assert.ok(p.impact.shots>0);
});

test('weapon category movement rules also apply to team-exclusive weapons',()=>{
  assert.equal(liveShotSpeedLimit('mp9',.5),liveShotSpeedLimit('smg',.5));
  assert.equal(liveShotSpeedLimit('glock',.5),liveShotSpeedLimit('pistol',.5));
  assert.equal(liveShotSpeedLimit('scout',.5),liveShotSpeedLimit('sniper',.5));
  assert.ok(liveShotSpeedLimit('deagle',.5)<liveShotSpeedLimit('glock',.5));
});

test('jump physics lands and actors do not jump merely for passing a map landmark',()=>{
  let jump={jump:true,jumpY:0,jumpVy:LIVE_JUMP_VELOCITY},peak=0;
  for(let i=0;i<30;i++){jump=advanceLiveJump(jump,1/30);peak=Math.max(peak,jump.jumpY);}
  assert.ok(peak>.5&&peak<.8);assert.deepEqual(jump,{jump:false,jumpY:0,jumpVy:0});
  const sim=game(),p=sim.actors[5];Object.assign(p,{x:20,z:-6,bomb:false,role:'entry',nextJump:0,contact:undefined,path:[{x:20,z:-5}]});
  sim.move(p,1/30);assert.equal(p.jump,false);
});

test('a contact beyond low cover does not make a stationary bot jump or acquire a firing target',()=>{
  const cover=physicalMap([{id:'low-cover',minX:-2,maxX:2,minZ:-.2,maxZ:.2,height:1.42}]),open=physicalMap();
  for(let seed=1;seed<=24;seed++)for(const map of [cover,open]){
    const sim=game(),p=sim.actors[5];sim.map=map;sim.random=randomFor(seed);
    Object.assign(p,{x:0,z:-2,jumpY:0,groundY:0,bomb:false,crouch:true,role:'entry',nextJump:0,target:undefined,
      contact:{x:0,z:2},contactAt:sim.time,path:[],peek:undefined,velocity:0});
    sim.move(p,1/30);
    assert.equal(p.jump,false,`quiet cover check in seed ${seed}`);
    assert.equal(p.target,undefined,'A remembered point does not grant a firing target');
  }
});

test('grenade knowledge forecasts real wall bounces without mutating the live throw',()=>{
  const grenade=launchLiveGrenade(1,'flash','ally','blue',{x:0,z:-20},{x:0,z:24},0),before={...grenade};
  const forecast=predictLiveGrenade(grenade,0);assert.deepEqual(grenade,before);
  const actual={...grenade};for(let t=0;t<actual.detonateAt-1e-8;t+=1/30)stepLiveGrenade(actual,Math.min(1/30,actual.detonateAt-t));
  assert.deepEqual(forecast,actual);assert.equal(LIVE_UTILITY_RULES.smokeDuration,18);
});

test('smoke blocks the actual eye ray and remains traversable rather than becoming a wall',()=>{
  const smoke={id:1,x:-19,z:0,y:1.5,radius:4,expires:80};
  assert.equal(liveSmokeOccludes({x:-19,z:-6},{x:-19,z:6},1.6,1.6,smoke),true);
  assert.equal(liveSmokeOccludes({x:-19,z:-6},{x:-19,z:6},7,7,smoke),false);
  const sim=game(),p=sim.actors[5];
  Object.assign(p,{x:-19,z:-5,bomb:false,target:undefined,contact:undefined,knownSmokes:[smoke],path:[{x:-19,z:6}],nextPeek:Infinity,decision:'pressure'});
  sim.move(p,1/30);assert.equal(p.action,'Watching smoke edge');
  sim.remaining=10;sim.move(p,1/30);assert.notEqual(p.action,'Watching smoke edge');assert.ok(p.speed>0);
});

test('flash coordination warns teammates and waits for detonation, not a hidden blind state',()=>{
  const sim=game(),p=sim.actors[5],entry=sim.actors[6];
  const throwerAt={x:-19,z:-10,level:'street'},entryAt={x:-19,z:-9,level:'street'};
  const throwerFloor=sim.map.terrain.groundHeight(throwerAt),entryFloor=sim.map.terrain.groundHeight(entryAt);
  Object.assign(p,throwerAt,{groundY:throwerFloor,jumpY:throwerFloor,flash:1,utilityAt:0,reload:0});
  Object.assign(entry,entryAt,{groundY:entryFloor,jumpY:entryFloor,yaw:Math.PI,target:undefined,bomb:false,path:[{x:-19,z:4}]});
  assert.equal(sim.throwUtility(p,'flash',{x:-19,z:0}),true);
  assert.equal(entry.flashWindow,undefined,'No warning is issued before committed release');
  sim.time=p.utilityPreparation.readyAt;sim.releaseUtilityPreparation(p);
  assert.ok(entry.flashWindow);assert.ok(entry.lookAwayStarts>sim.time);
  const start={x:entry.x,z:entry.z};
  sim.time=entry.flashWindow.opens-.2;sim.move(entry,1/30);
  const beforePop=distance(start,entry);
  const atPop={x:entry.x,z:entry.z};
  sim.time=entry.flashWindow.opens+.01;sim.move(entry,1/30);
  assert.ok(distance(atPop,entry)>beforePop,'Entry makes more progress once the called flash pops');
});

test('a called entry can swing after the pop from behind the cover that shields them',()=>{
  const sim=game(),thrower=sim.actors[5],entry=sim.actors[6];
  sim.map=physicalMap([{id:'corner',minX:-.3,maxX:.3,minZ:-.5,maxZ:.5,height:3}]);
  Object.assign(thrower,{x:-3,z:-2,level:'street',groundY:0,jumpY:0});
  Object.assign(entry,{x:-1,z:0,level:'street',groundY:0,jumpY:0,target:undefined});
  const flash={x:1,z:0,y:1.6,detonateAt:sim.time+1.5},threat={x:2,z:0};
  assert.equal(sim.map.sightline(entry,flash,1.6,flash.y),false);
  assert.ok(sim.map.findPeek(entry,threat),'The called entry has a reachable peek');
  sim.prepareFlashTeam(thrower,flash,{actorId:entry.id,threat});
  assert.equal(entry.lookAwayPoint,undefined);
  assert.deepEqual(entry.flashWindow?.swing,threat);
  assert.ok(entry.flashWindow.opens>=flash.detonateAt);
});

test('approaches and objective roles use the route around the civic clock tower rather than distance through it',()=>{
  const map=physicalMap([{id:'detour',minX:-1,maxX:1,minZ:-5,maxZ:5,height:3}]);
  const position={x:-3,z:0},behindWall={x:3,z:0},open={x:-3,z:7};
  assert.ok(distance(position,behindWall)<distance(position,open));
  const routeTo=createLiveRoutePlanner(position,[],0,undefined,map);
  assert.ok(routeTo(behindWall).distance>routeTo(open).distance*1.5);
  const candidates=[{key:'wall',point:behindWall,purpose:'entry'},{key:'open',point:open,purpose:'entry'}];
  const context={position,role:'entry',remaining:80,judgment:1,allies:[],beliefs:[],committed:false,visited:new Set(),execute:false,routeTo};
  let routedWalls=0,directWalls=0;
  for(let seed=1;seed<=64;seed++){
    routedWalls+=Number(chooseLiveApproach(candidates,context,randomFor(seed)).key==='wall');
    directWalls+=Number(chooseLiveApproach(candidates,{...context,routeTo:undefined},randomFor(seed)).key==='wall');
  }
  assert.ok(routedWalls<directWalls,'a longer real route lowers the choice share, despite a closer destination');
  const actors=[{...behindWall,id:'near',slot:0,kit:false,channel:0},{...open,id:'reachable',slot:1,kit:false,channel:0}];
  assert.equal(assignLiveObjective(actors,position,Infinity,false,map).id,'reachable');
  assert.equal(assignLiveObjective(actors,position,12,true,map).id,'reachable');
  assert.equal(assignLiveObjective(actors,position,10,true,map),undefined);
  const routed=[];
  const runtime={...map,findPath:(from,to)=>{
    routed.push({x:from.x,z:from.z});
    return map.findPath(from,to);
  }};
  const distant={x:0,z:-10,id:'distant',slot:2,kit:false,channel:0};
  assert.deepEqual(assignLiveObjective([distant,...actors],position,40,true,runtime),assignLiveObjective(actors,position,40,true,map));
  assert.deepEqual(routed,[behindWall,open],'Check the close detour but skip a route that cannot win');
});

test('unreachable approaches cannot survive commitment and assigned teammate goals spread an advance',()=>{
  const candidates=[{key:'blocked',point:{x:0,z:33},purpose:'entry'},{key:'left',point:{x:-8,z:30},purpose:'entry'},{key:'right',point:{x:8,z:30},purpose:'entry'}];
  const position={x:0,z:39},context={position,role:'entry',remaining:80,judgment:1,allies:[],beliefs:[],previous:'blocked',committed:true,visited:new Set(),execute:false,routeTo:createLiveRoutePlanner(position)};
  // Use an actually blocked origin to verify an unreachable route is never a zero-cost trip.
  assert.equal(assignLiveObjective([{x:0,z:33,id:'trapped',slot:0,kit:true,channel:0}],position),undefined);
  const options=candidates.slice(1);
  const plain={...context,previous:undefined,committed:false,routeTo:undefined};
  assert.equal(chooseLiveApproach(options,{...plain,alliedGoals:[options[0].point]},()=>0).key,'right');
  const blockedRoute=point=>point===candidates[0].point?{distance:Infinity,seconds:Infinity,path:[],exposure:0}:createLiveRoutePlanner(position)(point);
  assert.notEqual(chooseLiveApproach(candidates,{...context,routeTo:blockedRoute},()=>0).key,'blocked');
});

test('fresh route exposure can break commitment even when the destination itself is quiet',()=>{
  const candidates=[{key:'left',point:{x:-8,z:30},purpose:'entry'},{key:'right',point:{x:8,z:30},purpose:'entry'}];
  const context={position:{x:0,z:39},role:'entry',remaining:80,judgment:1,allies:[],previous:'left',committed:true,visited:new Set(),execute:false,
    beliefs:[{x:30,z:-20,age:0,certainty:.9,radius:1}],routeTo:point=>({path:[point],distance:12,seconds:3,exposure:point.x<0?25:0})};
  assert.equal(chooseLiveApproach(candidates,context,()=>0).key,'right');
});

test('objective election preserves a viable active channel and includes kits and channel progress',()=>{
  const target={x:-23,z:21},channeler={...target,id:'channeler',slot:1,kit:false,channel:7},kit={...target,id:'kit',slot:0,kit:true,channel:0};
  assert.equal(assignLiveObjective([kit,channeler],target,4,true).id,'channeler');
  assert.equal(assignLiveObjective([kit,{...channeler,channel:0}],target,6,true).id,'kit');
  assert.equal(assignLiveObjective([kit,channeler],target,2,true),undefined);
  assert.equal(assignLiveObjective([{...kit,x:target.x+1}],target,5,true).seconds,5,'A player already in interaction range need not reach the exact centre');
  assert.equal(assignLiveObjective([{...kit,id:'z'},{...kit,id:'a',slot:1},{...kit,id:'b'}],target,5,true).id,'b');
  const outsideMap={x:FONTESSA_MAP_RUNTIME.definition.bounds.clampMaxX+10,z:target.z};
  const safe=FONTESSA_MAP_RUNTIME.safePoint(outsideMap);
  assert.equal(assignLiveObjective([{...kit,...safe}],outsideMap,5,true).seconds,5,'Use the snapped route endpoint for the travel bound');
});

test('a defender without a kit keeps covering a teammate who can still finish the defuse',()=>{
  const sim=game(),p=sim.actors[0],kit=sim.actors[1];
  sim.actors.forEach(a=>{a.hp=0;});
  Object.assign(p,{hp:100,x:-23,z:23,kit:false,channel:0,flash:0,smoke:0,target:undefined});
  Object.assign(kit,{hp:100,x:-23,z:21,kit:true,channel:1});
  sim.bomb={status:'planted',x:-23,z:21,site:'A',remaining:6};
  sim.decide(p);
  assert.notEqual(p.decision,'save');assert.match(p.intent,/Cover the defuser/);
});

test('the objective channel uses the same viable defuser as the tactical planner',()=>{
  const sim=game(),slow=sim.actors[0],kit=sim.actors[1];
  sim.actors.forEach(a=>{a.hp=0;});
  for(const p of [slow,kit])Object.assign(p,{hp:100,x:-23,z:21,speed:0,vx:0,vz:0,channel:0,smoke:0,pitch:-1.5});
  slow.kit=false;slow.channel=1;kit.kit=true;
  sim.bomb={status:'planted',x:-23,z:21,site:'A',remaining:7};
  assert.equal(sim.objective(slow,1/30),false);assert.equal(slow.channel,0);
  assert.equal(sim.objective(kit,1/30),true);assert.equal(kit.action,'Defusing');
});

test('route-based urgency releases slow crouched movement before the fixed final seconds',()=>{
  const sim=game(),p=sim.actors[0];sim.actors.forEach(a=>{a.hp=0;});
  Object.assign(p,{hp:100,x:0,z:0,kit:true,crouch:true,channel:0,flash:0,smoke:0,target:undefined});
  const route=createLiveRoutePlanner(p)({x:-23,z:21});
  sim.bomb={status:'planted',x:-23,z:21,site:'A',remaining:route.seconds+7};
  assert.ok(sim.bomb.remaining>12);sim.decide(p);
  assert.ok((p.approachContext?.timePressure??0)>=.72);sim.move(p,1/30);
  assert.equal(p.crouch,false);assert.equal(p.stance,'run');
});

test('expired defensive orders release their responders even before the caller thinks again',()=>{
  const sim=game(),p=sim.actors[1];
  Object.assign(p,{role:'trade',target:undefined,flash:0,smoke:0,contact:undefined});
  const order={mode:'reinforce',site:'B',responders:[p.id],until:sim.time-.1,readyAt:sim.time-5,strength:1.5,reason:'Old B pressure'};
  sim.informationOrders.blue=order;
  assert.equal(liveOrderActive(order,sim.time),false);
  assert.equal(liveOrderActive({...order,until:sim.time+1,readyAt:sim.time+1},sim.time),false);
  sim.decide(p);assert.doesNotMatch(p.intent,/Reinforce B|Rotate B/);
  assert.ok(p.goal.x<0,'The expired responder should return to its A assignment');
});

test('new evidence rebuilds an unchanged objective route without replanning it on every decision',()=>{
  const sim=game(),p=sim.actors[5];sim.routeLearner=()=>undefined;
  sim.actors.forEach(a=>{a.hp=0;});
  Object.assign(p,{hp:100,...sim.map.safePoint(sim.map.definition.spawns.attackers),bomb:true,flash:0,smoke:0,target:undefined});
  sim.site='A';sim.decide(p);const goal={...p.goal},first=p.path;
  sim.observeIntel(p,{key:'danger',source:'gunfire',observerId:p.id,x:-19,z:10,observed:sim.time,confidence:.95,uncertainty:.5},false);
  sim.time+=1;sim.decide(p);
  assert.deepEqual(p.goal,goal);assert.notEqual(p.path,first);assert.ok(p.routeEvidence.includes('danger'));
  const rebuilt=p.path;sim.decide(p);assert.equal(p.path,rebuilt);
});

test('navigation destinations and waypoints stay inside the active map movement bounds',()=>{
  const map=FONTESSA_MAP_RUNTIME,b=map.definition.bounds,inside=p=>p.x>=b.clampMinX&&p.x<=b.clampMaxX&&p.z>=b.clampMinZ&&p.z<=b.clampMaxZ;
  assert.equal(map.walkable({x:0,z:b.clampMaxZ+.1}),false);
  for(const destination of [{x:0,z:b.clampMaxZ+1},{x:b.clampMaxX+1,z:40},{x:b.clampMinX-1,z:b.clampMinZ-1}]){
    const path=map.findPath(map.safePoint(map.definition.spawns.defenders),destination);assert.ok(path.length);
    assert.ok(path.every(inside));
  }
});

test('actors inside a navigation margin depart with physical body clearance on the active map',()=>{
  const map=FONTESSA_MAP_RUNTIME;
  let fixture;
  for(const w of map.definition.movementSolids??map.definition.solids){
    for(const side of [-1,1]){
      const from={x:(side<0?w.minX:w.maxX)+side*(LIVE_ACTOR_RADIUS+.04),z:(w.minZ+w.maxZ)/2};
      if(!map.terrain.levelAllowed(from)||map.terrain.riverWater(from)||!map.terrain.terrainPathClear(from,from)||map.walkable(from))continue;
      const y=map.terrain.groundHeight(from),solids=map.actorSolids(from,y,1.72);
      if(solids.some(w=>segmentHitsWall(from,from,w,LIVE_ACTOR_RADIUS)))continue;
      const to=map.navNodes.reduce((best,node)=>distance(from,node)<distance(from,best)?node:best),path=map.findPath(from,to);
      if(path.length){fixture={from,to,path};break;}
    }
    if(fixture)break;
  }
  assert.ok(fixture,'an actual wall margin has a physical exit');
  let previous=fixture.from;
  for(const point of fixture.path){assert.ok(map.movementSegmentClear(previous,point),JSON.stringify({from:fixture.from,to:fixture.to,previous,point,floor:map.terrain.groundHeight(previous)}));previous=point;}
  assert.ok(distance(previous,fixture.to)<.1);
});

test('the device cannot be recovered or defused through the thin loggia wall',()=>{
  for(const attacking of [true,false]){
    const sim=game(),p=sim.actors[attacking?5:0];
    Object.assign(p,{x:-25,z:25.9,bomb:false,channel:0,speed:0,vx:0,vz:0});
    sim.bomb={status:attacking?'dropped':'planted',x:-25,z:26.9,site:'A',remaining:30};
    assert.equal(sim.objective(p,1/30),false);assert.equal(p.bomb,false);assert.equal(p.channel,0);
  }
});
