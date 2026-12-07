import {OperativeRigLibrary} from './fps/fpsOperativeRig.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene,StandardMaterial,MeshBuilder,Skeleton,Constants,Vector3,FreeCamera,Matrix,Viewport,VertexBuffer} from '@babylonjs/core';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {createFpsIdentityContext} from './fps/fpsIdentityMatch.ts';
import {FONTESSA_MAP_RUNTIME,createLiveMapRuntime,distance,LIVE_ACTOR_RADIUS} from './fps/fpsLiveMap.ts';
import {liveCoverRoute} from './fps/fpsLivePlanning.ts';
import {liveBodyVisionPoints,liveHeldObjectVisionPoints,traceLiveActorHit,liveActorHeadY} from './fps/fpsLiveBallistics.ts';
import {LIVE_HELD_OBJECT_TIPS,LIVE_WEAPONS} from './fps/fpsLiveWeapons.ts';
import {liveTurnAwayReaction} from './fps/fpsLivePunish.ts';
import {computeLiveAnticipationReadiness,startLiveManualAim,stepLiveManualAim} from './fps/fpsLiveGunplay.ts';
import {createLiveXrayMaterial,createLiveXrayMeshes,setLiveXrayVisibility,FpsLiveViewer,applyOperativeAnimation,create3DWeaponMesh,createTacticalOperativeMesh} from './fps/fpsLiveViewer.ts';
import {publicLiveSnapshot,diffReplay} from './fps/fpsLiveReplay.ts';
import {evaluateMidRoundComms,createLiveCommsState} from './fps/fpsLiveComms.ts';
import {segmentHitsWall} from './fps/fpsSpatialWorld.ts';
const cards=Array.from({length:10},(_,i)=>({id:`polish-${i}`,name:`Op ${i}`,stats:{rifling:80,sniping:80,positioning:80,utility:80,entry:80,shotcalling:80}}));
function game(seed=71){const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,createFpsIdentityContext(cards.slice(0,5),cards.slice(5)));Object.assign(sim,{phase:'live',time:40,liveElapsed:25,remaining:90});return sim;}
function fixtureMap(solids=[]){
 const d=FONTESSA_MAP_RUNTIME.definition,bounds={clampMinX:-10,clampMaxX:10,clampMinZ:-10,clampMaxZ:10,navMinX:-10,navMaxX:10,navMinZ:-10,navMaxZ:10};
 return createLiveMapRuntime({...d,runtimeId:'polish-fixture',bounds,width:20,depth:20,solids,movementSolids:solids,collisionSolids:solids,destructibles:[],radialShapesById:{},jumpShortcuts:[],
  spawns:{attackers:{x:0,z:-8},defenders:{x:0,z:8}},sites:{A:{x:-4,z:7},B:{x:4,z:7}},
  terrainSpec:{id:'polish-fixture',bounds:{minX:-10,maxX:10,minZ:-10,maxZ:10},baseHeight:0,groundPatches:[],disableDefaultClamp:true},
  nav:{...d.nav,defaultStep:2,levels:['street'],fineNodes:[],fineLinks:[]}});
}
const rng=(seed)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};

test('1. cover routes use lane width while every offset and connecting leg preserves body clearance',()=>{
 const walls=[{id:'left',minX:-3,maxX:-2,minZ:-9,maxZ:9,height:3},{id:'right',minX:2,maxX:3,minZ:-9,maxZ:9,height:3}];
 const map=fixtureMap(walls),from={x:0,z:-7},to={x:0,z:7};
 const path=liveCoverRoute(from,map.findPath(from,to,[],.8),map,.8,map.definition.spawns.defenders,-1);
 assert.ok(path.length>2);assert.ok(path.slice(0,-1).some(p=>Math.abs(p.x)>.7),'route uses cover beside the centre grid column');
 let prev=from;
 for(const p of path){assert.ok(map.walkable(p));assert.ok(map.movementSegmentClear(prev,p));assert.ok(walls.every(w=>!segmentHitsWall(prev,p,w,LIVE_ACTOR_RADIUS)));prev=p;}
 assert.deepEqual(path.at(-1),to,'the requested endpoint is preserved');
 const mirror=liveCoverRoute(from,map.findPath(from,to,[],.8),map,.8,map.definition.spawns.defenders,1);
 assert.ok(path.some((p,i)=>p.x*mirror[i].x<0),'seeded lateral preference uses either side of a symmetric lane');
});

test('2. a protruding held tip grants anonymous intel through the same walls, smoke and FOV, without a body firing target',()=>{
 const sim=game(),wall={id:'corner',minX:-.5,maxX:.5,minZ:-2,maxZ:2,height:3};sim.map=fixtureMap([wall]);
 const p=sim.actors[0],enemy=sim.actors.find(a=>a.team!==p.team);
 for(const a of sim.actors)a.hp=0;
 Object.assign(p,{hp:100,x:-4,z:0,jumpY:0,yaw:1.1,pitch:0,blinded:0,target:undefined,contact:undefined,knownSmokes:[]});
 Object.assign(enemy,{hp:100,x:.7,z:1.7,jumpY:0,yaw:-Math.PI/2,pitch:0,equipped:'sniper',weapon:'sniper',weaponReady:0,reload:0,channel:0,crouch:false});
 const [tip]=liveHeldObjectVisionPoints(enemy);p.yaw=Math.atan2(tip.x-p.x,tip.z-p.z);
 assert.equal(liveBodyVisionPoints(enemy).length,10);
 assert.equal(sim.visiblePoint(p,enemy),undefined);assert.ok(sim.visibleHeldObject(p,enemy));
 const length=Math.hypot(tip.x-p.x,tip.y-1.6,tip.z-p.z),dir={x:(tip.x-p.x)/length,y:(tip.y-1.6)/length,z:(tip.z-p.z)/length};
 assert.equal(traceLiveActorHit({x:p.x,y:1.6,z:p.z},dir,enemy,length+.02),undefined,'barrel has no bullet hit volume');
 sim.perceive(p);
 assert.equal(p.target,undefined);assert.equal(p.aimPoint,undefined);assert.equal(p.noticedEnemies.length,0);
 assert.ok([...p.intel.contacts.values()].some(c=>c.key.startsWith('held:')&&!c.enemyId&&c.uncertainty>=1));
 assert.equal(p.headCue?.kind,'barrel');assert.ok(sim.teamReports.some(r=>r.actorId===p.id&&/Spotted barrel/.test(r.message)));
 p.yaw+=Math.PI;assert.equal(sim.visibleHeldObject(p,enemy),undefined);p.yaw-=Math.PI;
 sim.smokes=[{id:997,x:-2,z:.9,y:1.1,radius:2,expires:sim.time+10}];assert.equal(sim.visibleHeldObject(p,enemy),undefined);
 p.blinded=1;assert.equal(sim.visibleHeldObject(p,enemy),undefined);
});

test('2b. every held-item tip agrees with drawn ready geometry in both stances',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),lib=new OperativeRigLibrary(scene),mats=new Map();
 const mat=hex=>{if(!mats.has(hex))mats.set(hex,new StandardMaterial(hex,scene));return mats.get(hex);};
 try{
  for(const force of ['ct','t'])await lib.loadFromBuffer(force,readFileSync(`public/models/fps-operatives/${force}-operative.glb`));
  for(const weapon of Object.keys(LIVE_HELD_OBJECT_TIPS)){
   const force=['ak47','glock','budget_t','mac10','tec9'].includes(weapon)?'t':'ct';
   const operative=createTacticalOperativeMesh(force,`tip-${weapon}`,scene,mat,0),rig=lib.instantiate(force,`tip-${weapon}`);rig.root.parent=operative.root;operative.rigged=rig;
   const gunNode=create3DWeaponMesh(weapon,`tip-${weapon}-gun`,scene,mat,force==='t',true),view={operative,force,gunNode,gunWeapon:weapon};
   for(const crouch of [false,true]){
    const p={id:'held',hp:100,x:0,z:0,yaw:0,pitch:0,weapon:Object.hasOwn(LIVE_WEAPONS,weapon)?weapon:'ak47',equipped:weapon,speed:0,crouch,channel:0,reload:0,reloadDuration:2,weaponReady:0,lastShot:-100,lastSwing:-100,blinded:0,attacking:force==='t',jump:false,jumpY:0,groundY:0,jumpVy:0,smoke:1,flash:1,he:1,incendiary:1,bomb:weapon==='bomb',stance:'walk'};
    for(let i=0;i<90;i++)applyOperativeAnimation(view,p,10+i/60,1/60);
    let far=-Infinity;const points=[];
    for(const mesh of gunNode.getChildMeshes()){
     const vertices=mesh.getVerticesData(VertexBuffer.PositionKind);if(!vertices||!mesh.isEnabled())continue;
     mesh.computeWorldMatrix(true);const world=mesh.getWorldMatrix();
     for(let i=0;i<vertices.length;i+=3){const point=Vector3.TransformCoordinates(Vector3.FromArray(vertices,i),world);far=Math.max(far,point.z);points.push(point);}
    }
    const front=points.filter(p=>p.z>far-.012),drawn=front.reduce((a,p)=>a.addInPlace(p),new Vector3()).scaleInPlace(1/front.length);
    const [tip]=liveHeldObjectVisionPoints(p);
    assert.ok(Math.hypot(tip.x-drawn.x,tip.y-drawn.y,tip.z-far)<.025,`${weapon} ${crouch?'crouch':'stand'} tip must match the drawn prop`);
   }
   operative.root.dispose();gunNode.dispose();
  }
 }finally{lib.dispose();scene.dispose();engine.dispose();}
});

test('3. human reaction and noisy wide corrections reward aligned pre-aim across seeds',()=>{
 const skills={flick:.9,tracking:.9,precision:.9,reactions:.9,composure:.9};
 const held=computeLiveAnticipationReadiness({angularError:0,crosshairSkill:.9,isPreAimedContact:true});
 const wide=computeLiveAnticipationReadiness({angularError:.65,crosshairSkill:.9,isPreAimedContact:true});
 assert.ok(held.reactionScale<.55&&wide.reactionScale>.97);
 assert.ok(liveTurnAwayReaction(Math.PI/4,.9)>.1);assert.equal(liveTurnAwayReaction(.1,.9),0);
 let wins=0,advantage=0,errors=[];
 for(let seed=1;seed<=48;seed++){
  const random=rng(seed),cold=.25+liveTurnAwayReaction(.65,.9),hot=.25*held.reactionScale;
  const flick=startLiveManualAim('e',.65,0,0,0,0,cold*.96),hold=startLiveManualAim('e',0,0,0,0,0,hot*.96);
  let ht,ft;
  for(let t=0;t<1.8;t+=1/120){
   const h=stepLiveManualAim(hold,0,0,skills,t,0,random),f=stepLiveManualAim(flick,0,0,skills,t,0,random);
   if(ht===undefined&&t>=hot*.62&&h.error<.008)ht=t;
   if(ft===undefined&&t>=cold&&f.error<.008)ft=t;
   if(flick.adjustments===1&&t>=flick.moveEnd)errors.push(f.error);
  }
  if(ht<ft)wins++;advantage+=ft-ht;
 }
 assert.ok(wins>=44);assert.ok(advantage/48>.20);assert.ok(errors.some(e=>e>.03),'a wide submovement sometimes needs a correction');
});

test('3b. a held crosshair wins real engine duels more often than a wide flick across seeds',t=>{
 let heldWins=0,flickWins=0;const firstDelays=[];
 const map=fixtureMap();
 for(let seed=1;seed<=24;seed++){
  const sim=game(8400+seed),holder=sim.actors[0],flicker=sim.actors[5];sim.map=map;
  for(const a of sim.actors)a.hp=0;
  for(const [actor,z,yaw] of [[holder,-5,0],[flicker,5,Math.PI+.65]])Object.assign(actor,{hp:100,armor:100,x:0,z,jumpY:0,groundY:0,yaw,pitch:0,speed:0,vx:0,vz:0,crouch:false,jump:false,
   weapon:'ak47',equipped:'ak47',ammo:30,reserve:90,weaponReady:0,reload:0,stillSince:sim.time-2,damageAt:-100,lastShot:-100,nextShot:0,channel:0,bomb:false,knownSmokes:[],target:undefined,manualAim:undefined});
  sim.perceive(holder);sim.perceive(flicker);
  // Park the holder on the hit point its weapon/accuracy model selected before stepping either hand.
  holder.pitch=Math.atan2((holder.sampledHeadY??liveActorHeadY(flicker))-1.6,distance(holder,flicker));
  assert.equal(holder.target,flicker.id);assert.equal(flicker.target,holder.id);
  let firstH,firstF;
  for(let tick=0;tick<150&&holder.hp>0&&flicker.hp>0;tick++){
   sim.time+=1/30;
   const pairs=seed%2?[[holder,flicker],[flicker,holder]]:[[flicker,holder],[holder,flicker]];
   for(const [a,b] of pairs)if(a.hp>0&&b.hp>0){sim.updateDuelAimAndFire(a,b,1/30,true);if(a.lastShot>=40){if(a===holder&&firstH===undefined){assert.equal(a.manualAim.adjustments,0,'the holder fired from a parked reticle');firstH=a.lastShot-40;}if(a===flicker&&firstF===undefined)firstF=a.lastShot-40;}}
  }
  if(holder.hp>0&&flicker.hp===0)heldWins++;
  if(flicker.hp>0&&holder.hp===0)flickWins++;
  if(firstH!==undefined)firstDelays.push(firstH);
 }
 t.diagnostic(JSON.stringify({heldWins,flickWins,seeds:24,meanHolderFirstShot:firstDelays.reduce((a,b)=>a+b,0)/firstDelays.length}));
 assert.ok(heldWins>flickWins*2&&heldWins>=16,`held ${heldWins}, flick ${flickWins}`);
 assert.ok(firstDelays.length>=20);assert.ok(firstDelays.reduce((a,b)=>a+b,0)/firstDelays.length<.23);
});

test('4. cancelled utility restores its execute slot and emits one cancellation, failed throws promise nothing',()=>{
 const sim=game(),p=sim.actors[0];p.radioAt=-100;
 const order=sim.informationOrders[p.team];order.utilityPlan=[{kind:'flash',actorId:p.id,completed:true}];
 p.utilityPreparation={kind:'flash',target:{x:0,z:0},radio:'Counter-flashing the entry!',readyAt:sim.time+1};
 sim.commitUtilityPlan(p,order.utilityPlan[0]);assert.equal(p.utilityPreparation.planItem,order.utilityPlan[0]);
 sim.cancelUtilityPreparation(p);
 assert.equal(order.utilityPlan[0].completed,false);assert.equal(p.utilityPreparation,undefined);assert.equal(p.headCue.kind,'cancel');
 assert.equal(sim.teamReports.filter(r=>r.actorId===p.id&&/Cancel flash/.test(r.message)).length,1);
 const count=sim.teamReports.length;p.flash=0;assert.equal(sim.throwUtility(p,'flash',{x:0,z:0}),false);assert.equal(sim.teamReports.length,count);
 p.utilityPreparation={kind:'flash',target:{x:0,z:0}};sim.radio(p,'Counter-flashing the entry!',true);
 assert.equal(sim.teamReports.length,count);assert.equal(p.utilityPreparation.radio,'Counter-flashing the entry!');
});

test('5. final defensive goals govern acknowledgements; a distant scout never claims a cleared lane',()=>{
 for(let seed=1;seed<=8;seed++){
  const sim=game(seed),p=sim.actors.find(a=>!a.attacking);sim.map=fixtureMap();Object.assign(p,{x:4,z:7,radioAt:-100});
  const order={mode:'rotate',site:'A',point:{x:-4,z:7},issuedAt:sim.time,readyAt:sim.time,responders:[p.id],reason:'fresh report'};
  sim.acknowledge(p,order,{x:4,z:7});assert.notEqual(p.acknowledgedOrder,sim.time);
  sim.acknowledge(p,order,{x:-4,z:7});assert.equal(p.acknowledgedOrder,sim.time);assert.match(p.radioMessage,/on my way/);
 }
 const state=createLiveCommsState(),area={strength:0,identified:0,uncertainty:1};
 const allies=[{id:'igl',name:'Igl',role:'caller',duty:'caller',hp:100,x:0,z:0,team:'blue',attacking:false,area:'A'},{id:'scout',name:'Scout',role:'lurker',duty:'lurker',hp:100,x:0,z:0,team:'blue',attacking:false,area:'A',flash:0}];
 const result=evaluateMidRoundComms({state,now:50,liveElapsed:25,remaining:80,team:'blue',attacking:false,site:'A',planted:false,allies,assessment:{A:area,B:area,Mid:area},clearedLanes:new Set(['B']),orderMode:'hold',random:()=>.5});
 assert.ok(!result.messages.some(m=>m.actorId==='scout'&&/No contact/.test(m.message)));
});

test('5b. scavenging prices observed fire by arrival and remaining burn across seeds',t=>{
 let quiet=0,burning=0,expiredOnArrival=0;
 const map=fixtureMap([{id:'scavenge-cover',minX:-5,maxX:5,minZ:0,maxZ:.4,height:3}]);
 map.definition.spawns.attackers={x:0,z:8};map.definition.spawns.defenders={x:0,z:-8};
 for(let seed=1;seed<=16;seed++)for(const duration of [0,20,.1]){
  const sim=game(9300+seed),p=sim.actors.find(a=>!a.attacking),carrier=sim.actors.find(a=>a.attacking&&a.bomb)??sim.actors.find(a=>a.attacking);
  sim.map=map;
  for(const a of sim.actors){a.hp=0;if(a.team!==p.team&&a!==carrier)sim.confirmedDeaths.add(a.id);}
  Object.assign(p,{hp:90,x:0,z:-6,jumpY:0,groundY:0,yaw:0,weapon:'usp_s',equipped:'usp_s',ammo:12,reserve:24,weaponReady:0,reload:0,channel:0,bomb:false,flash:0,smoke:0,he:0,incendiary:0,holsteredPrimary:undefined,knownSmokes:[],target:undefined,contact:undefined,contactAt:-100,damageAt:-100,noticedEnemies:[],goal:undefined,path:[],smokeLineupId:undefined,smokeLineupGoal:undefined});
  Object.assign(carrier,{hp:100,x:0,z:8,bomb:true,jumpY:0});
  sim.bomb={status:'carried',carrierId:carrier.id,x:carrier.x,z:carrier.z};
  const drop={id:901,x:0,z:-2,weapon:'sniper',ammo:10,reserve:20,reservedFor:p.id};sim.droppedWeapons=[drop];
  if(duration)sim.fires=[{id:902,x:drop.x,z:drop.z,y:0,radius:.7,startedAt:sim.time-1,expires:sim.time+duration,team:carrier.team}];
  sim.decide(p);
  // Route clearance can move the immediate goal while a fire is still alive.
  // The pickup intent records the value decision before that physical safeguard.
  const chose=Number(p.intent==='Catch teammate-dropped weapon');
  if(duration&&p.goal)assert.ok(!sim.activeFireAt(p.goal,.35),'immediate destination stays outside active fire');
  if(duration===0)quiet+=chose;else if(duration===20)burning+=chose;else expiredOnArrival+=chose;
 }
 t.diagnostic(JSON.stringify({quiet,burning,expiredOnArrival,seeds:16}));
 assert.ok(quiet>burning,`quiet ${quiet}, burning ${burning}`);
 assert.ok(expiredOnArrival>burning,`expired on arrival ${expiredOnArrival}, burning ${burning}`);
});

test('6. X-Ray shares only the two rig silhouettes and allocates no meshes when toggled or rendered off',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),body=MeshBuilder.CreateBox('Operative_Body',{},scene),head=MeshBuilder.CreateBox('Operative_Headgear',{},scene),skeleton=new Skeleton('rig','rig',scene);
 const material=createLiveXrayMaterial(scene,'ct'),t=createLiveXrayMaterial(scene,'t');
 assert.equal(material.depthFunction,Constants.GREATER);assert.equal(material.disableDepthWrite,true);assert.equal(material.disableLighting,true);assert.ok(material.emissiveFresnelParameters);
 const meshes=createLiveXrayMeshes({shadowCasters:[body,head],skeleton},material),count=scene.meshes.length;
 assert.equal(meshes.length,2);
 for(const [i,m] of meshes.entries()){assert.equal(m.geometry,[body,head][i].geometry);assert.equal(m.skeleton,skeleton);assert.equal(m.renderingGroupId,0);assert.equal(m.alphaIndex,30);assert.equal(m.isPickable,false);assert.equal(m.isEnabled(),false);}
 for(let i=0;i<100;i++){
  setLiveXrayVisibility(meshes,true,false,false,100,false);assert.ok(meshes.every(m=>m.isEnabled()));
  for(const args of [[false,false,false,100,false],[true,true,false,100,false],[true,false,true,100,false],[true,false,false,0,false],[true,false,false,100,true]]){setLiveXrayVisibility(meshes,...args);assert.ok(meshes.every(m=>!m.isEnabled()));}
 }
 assert.equal(scene.meshes.length,count);material.dispose();t.dispose();scene.dispose();engine.dispose();
});

test('7. overhead anchors reuse projection storage and hide in clean mode',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),camera=new FreeCamera('cam',new Vector3(0,1.6,-4),scene);camera.setTarget(new Vector3(0,1.6,4));camera.getViewMatrix(true);camera.getProjectionMatrix(true);
 const bone=MeshBuilder.CreateBox('Head',{size:.1},scene);bone.position.set(0,1.54,4);
 const anchors=Array.from({length:10},()=>({id:'',x:0,y:0,visible:false,distance:0}));
 const context={projectedPlayerAnchors:anchors,engine:{getRenderingCanvas:()=>({clientWidth:800,clientHeight:600})},camera,actors:new Map([['p',{operative:{rigged:{bones:{Head:bone}}}}]]),mainHiddenIds:new Set(),anchorPoint:new Vector3(),anchorProjected:new Vector3(),anchorIdentity:Matrix.Identity(),anchorViewport:new Viewport(0,0,800,600)};
 const update=()=>FpsLiveViewer.prototype.updateWorldMarkers.call(context,[{id:'p',hp:100}]);
 update();assert.equal(anchors[0].visible,true);assert.ok(Math.abs(anchors[0].x-400)<1);const ref=anchors[0];
 for(let i=0;i<30;i++)update();assert.equal(anchors[0],ref);
 context.cleanEnvironment=true;update();assert.equal(ref.visible,false);
 scene.dispose();engine.dispose();
});

test('8. combat cues are discrete public replay events, neutral deltas are empty and reports match bubbles',()=>{
 const sim=game(),p=sim.actors[0],victim=sim.actors.find(a=>a.team!==p.team);Object.assign(p,{hp:100,x:0,z:0});Object.assign(victim,{hp:10,x:0,z:3});
 sim.damage(p,victim,120,true,'ak47');assert.equal(p.headCue?.kind,'headshot');
 sim.radio(p,'Holding the contact.',true);
 const report=sim.teamReports.at(-1);assert.equal(report.message,p.radioMessage);assert.equal(report.at,p.radioAt);
 const snapshot=publicLiveSnapshot(sim.snapshot()),json=JSON.stringify(snapshot);
 assert.ok(!/"dna"|"diagnostics"|"mental"|"skillProfile"|"behavior"|tendencyOverrides|identityExperiment/.test(json));
 assert.equal(snapshot.players.find(a=>a.id===p.id).headCue.kind,'headshot');
 assert.equal(diffReplay(snapshot,structuredClone(snapshot)),undefined);
 const bare={id:'p'},cue={id:'p',headCue:{kind:'save',at:40},mood:'focused'};assert.ok(JSON.stringify(diffReplay(bare,cue)).length<110);
});

test('9. action/comms integration keeps lawful evidence and one radio writer without importing the engine into UI helpers',()=>{
 const source=readFileSync(new URL('./fps/fpsLiveSimulation.ts',import.meta.url),'utf8');
 const section=source.slice(source.indexOf('const ctxPt = p.tradeContext.point'),source.indexOf('if (tradeSwing) {',source.indexOf('const ctxPt = p.tradeContext.point')));
 assert.ok(!section.includes('this.actors'));assert.match(section,/beliefs.some/);
 assert.equal((source.match(/\.radioMessage\s*=/g)??[]).length,1);
 const ui=readFileSync(new URL('./components/FpsLiveBroadcast.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes("if(key==='x')")&&!ui.includes('FpsHumanControl'));
 assert.match(ui,/node\.style\.transform=`translate3d/);assert.match(ui,/WorldPlayerMarker=memo/);
 const purpose=readFileSync(new URL('./fps/fpsUtilityPurpose.ts',import.meta.url),'utf8');assert.ok(!/^import (?!type)/m.test(purpose));
});
