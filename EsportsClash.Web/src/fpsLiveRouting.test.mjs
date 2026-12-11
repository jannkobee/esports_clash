import test from 'node:test';
import assert from 'node:assert/strict';
import {getLiveMapRuntime} from './fps/fpsLiveMapRegistry.ts';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {createFpsIdentityContext} from './fps/fpsIdentityMatch.ts';
import {LIVE_FPS_MAP,findLivePath,distance,liveWalkable,liveMovementSegmentClear,liveWallIntersections} from './fps/fpsLiveMap.ts';
import {LIVE_MID_WINDOW as window,liveGroundHeight} from './fps/fpsLiveTerrain.ts';
import {LIVE_WINDOW_FURNITURE} from './fps/fpsMidWindowInterior.ts';
import {LIVE_MARKET_PASSAGE} from './testSupport/fpsAuthoredTactics.mjs';

const cards=Array.from({length:10},(_,i)=>({id:`routing-${i}`,name:`Route ${i}`,stats:{rifling:80,sniping:80,entry:80,utility:80,positioning:80,shotcalling:80}}));
function game(exhibitionMap=false,seed=1337){
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,createFpsIdentityContext(cards.slice(0,5),cards.slice(5)),{exhibitionMap});
  Object.assign(sim,{phase:'live',time:20,roundLiveAt:0,liveElapsed:20,remaining:80});
  for(const p of sim.actors)Object.assign(p,{hp:0,bomb:false,vx:0,vz:0,speed:0,jump:false,jumpY:0,jumpVy:0,landRecoveryUntil:Infinity,nextPeek:Infinity,
    target:undefined,contact:undefined,contactAt:-100,damageAt:-100,freezeDelay:0,equipped:'knife',reload:0,stuckFor:0,utilityPreparation:undefined,smokeLineupId:undefined,clearUntil:0,
    approachContext:{expectedThreat:0,timePressure:0,uncheckedUncertainty:0},trafficChoice:undefined,trafficBlockedAt:undefined,routeRepairAt:0,brakeAt:undefined,knownSmokes:[],path:[],goal:undefined});
  return sim;
}
function route(p,from,to){
  Object.assign(p,{...from,hp:100,goal:to,path:findLivePath(from,to),vx:0,vz:0,speed:0,jump:false,jumpY:liveGroundHeight(from),jumpVy:0,trafficChoice:undefined,trafficBlockedAt:undefined});
  assert.ok(p.path.length,JSON.stringify({from,to}));
}
function tick(sim,players){
  sim.time+=1/30;
  for(const p of players){sim.advanceElevation(p,1/30);sim.move(p,1/30);assert.ok(Number.isFinite(p.x+p.z));assert.equal(p.jump,false);}
  for(const p of players)for(const q of players)if(p!==q&&Math.abs(p.jumpY-q.jumpY)<.6)assert.ok(distance(p,q)>.89,'Bodies must not pass through each other');
}

test('all 80 valid restaurant start/exit combinations physically reach their routes',()=>{
  const sim=game(),p=sim.actors.find(a=>a.attacking);let count=0;
  for(const x of [-8,-6,-4,-2,0,2,4,6,8])for(const z of [-39,-37,-35,-33,-31])for(const side of [-1,1]){
    const from={x,z},to={x:side*8,z:-24};if(!liveWalkable(from))continue;
    route(p,from,to);count++;
    for(let i=0;i<450&&distance(p,to)>.5;i++)tick(sim,[p]);
    assert.ok(distance(p,to)<.5,JSON.stringify({from,to,x:p.x,z:p.z,path:p.path}));
  }
  assert.equal(count,80);
});

test('five teammates crossing toward opposite restaurant exits resolve contact and leave the doorway',()=>{
  const sim=game(),players=sim.actors.filter(a=>a.attacking);
  for(const [i,p] of players.entries())route(p,{x:(i-2)*1.1,z:-31},{x:(i%2?1:-1)*8,z:-24});
  let choseContact=false;
  for(let i=0;i<600;i++){
    tick(sim,players);choseContact||=players.some(p=>p.trafficChoice);
    assert.ok(players.every(p=>p.action!=='Making room for teammate'),'No forced right-of-way detour');
  }
  assert.ok(choseContact,'Actual contact must reach the movement policy');
  for(const p of players){assert.ok(p.z>-29,JSON.stringify({x:p.x,z:p.z,path:p.path}));assert.equal(p.stuckFor,0);}
  assert.ok(players.some(p=>p.action==='Holding trade spacing'),'A shared occupied destination is a hold, not endless running');
});

test('opposing teammates can pass the one-person B market gap without collision or jumping',()=>{
  const sim=game(),players=sim.actors.filter(a=>a.attacking).slice(0,2),[a,b]=players;
  const south={x:18,z:16},north=LIVE_MARKET_PASSAGE.north;
  route(a,south,north);route(b,north,south);
  for(let i=0;i<1200&&(distance(a,north)>.6||distance(b,south)>.6);i++)tick(sim,players);
  assert.ok(distance(a,north)<.6,JSON.stringify({actor:a.id,x:a.x,z:a.z,path:a.path}));
  assert.ok(distance(b,south)<.6,JSON.stringify({actor:b.id,x:b.x,z:b.z,path:b.path}));
});

test('opposing teammates clear the exhibition Mid stair doorway without colliding or jumping',()=>{
  const traverse=(sim,p,from,to)=>{
    const map=sim.map,floor=map.terrain.groundHeight(from),path=map.findPath(from,to);
    assert.ok(path.length,JSON.stringify({from,to}));
    Object.assign(p,{...from,hp:100,goal:to,path,vx:0,vz:0,speed:0,jump:false,jumpY:floor,groundY:floor,jumpVy:0,
      landRecoveryUntil:Infinity,crouch:false,target:undefined,peek:undefined,channel:0,freezeDelay:0,stuckFor:0,
      approachContext:{expectedThreat:0,timePressure:1,uncheckedUncertainty:0},trafficChoice:undefined,trafficBlockedAt:undefined,routeRepairAt:0});
  };
  const outside={x:-3.1,z:15.8},landing={x:-3.1,z:22.3};

  const solo=game(true),soloPlayer=solo.actors.find(a=>a.attacking);
  for(const [from,to] of [[outside,landing],[landing,outside]]){
    traverse(solo,soloPlayer,from,to);
    for(let i=0;i<600&&distance(soloPlayer,to)>.4;i++)tick(solo,[soloPlayer]);
    assert.ok(distance(soloPlayer,to)<.4,JSON.stringify({from,to,x:soloPlayer.x,z:soloPlayer.z}));
  }

  for(const seed of [101,202,303,404]){
    const sim=game(true,seed),players=sim.actors.filter(a=>a.attacking).slice(0,2);
    traverse(sim,players[0],outside,landing);
    traverse(sim,players[1],landing,outside);
    for(let i=0;i<900&&(distance(players[0],landing)>.4||distance(players[1],outside)>.4);i++)tick(sim,players);
    assert.ok(distance(players[0],landing)<.4,JSON.stringify({seed,actor:players[0].id,x:players[0].x,z:players[0].z,path:players[0].path}));
    assert.ok(distance(players[1],outside)<.4,JSON.stringify({seed,actor:players[1].id,x:players[1].x,z:players[1].z,path:players[1].path}));
  }
});

test('a close corner waypoint cannot be discarded while the following leg still crosses a wall',()=>{
  const sim=game(),p=sim.actors[0],from={x:2.78,z:-30.2},corner={x:2.5,z:-30.2},to={x:2.5,z:-28.5};
  route(p,from,to);p.path=[corner,to];
  assert.ok(liveMovementSegmentClear(p,corner));assert.equal(liveMovementSegmentClear(p,to),false);
  sim.consumePath(p,.3);assert.deepEqual(p.path[0],corner);
  for(let i=0;i<180&&distance(p,to)>.35;i++)tick(sim,[p]);
  assert.ok(distance(p,to)<.35);
});

test('a displaced actor repairs a stale wall-crossing leg before following it',()=>{
  const sim=game(),p=sim.actors[0],from={x:4,z:-30.3},to={x:4,z:-28};
  route(p,from,to);p.path=[to];assert.equal(liveMovementSegmentClear(from,to),false);
  tick(sim,[p]);assert.ok(p.path.length>1,'The fresh path must use the real door');
  for(let i=0;i<300&&distance(p,to)>.35;i++)tick(sim,[p]);
  assert.ok(distance(p,to)<.35);
});

test('furnished window retains walking access through the T, CT and civic doors in both directions',()=>{
  const sim=game(),p=sim.actors[0];p.approachContext={expectedThreat:0,timePressure:1,uncheckedUncertainty:0};
  for(const entrance of [window.tApproach,window.rearApproach,window.sideApproach]){
    for(const [from,to] of [[entrance,window.hold],[window.hold,entrance]]){
      route(p,from,to);
      for(let i=0;i<1500&&distance(p,to)>.3;i++)tick(sim,[p]);
      assert.ok(distance(p,to)<.4,JSON.stringify({from,to,x:p.x,z:p.z,path:p.path}));
      assert.ok(Math.abs(p.jumpY-liveGroundHeight(to))<1e-6);
    }
  }
});

test('window furniture is grounded and solid while the main firing line remains clear',()=>{
  for(const item of LIVE_WINDOW_FURNITURE){
    assert.equal(liveGroundHeight(item),item.baseY);
    assert.equal(liveWalkable(item),false);
    const wall=LIVE_FPS_MAP.solids.find(s=>s.id===item.id);assert.ok(wall);
    assert.equal(wall.baseY,item.baseY);assert.equal(wall.height,item.baseY+item.height);
    const hits=liveWallIntersections({x:item.x,y:item.baseY+item.height/2,z:item.z-2},{x:item.x,y:item.baseY+item.height/2,z:item.z+2});
    assert.ok(hits.some(h=>h.wall.id===item.id));
  }
  assert.equal(liveWallIntersections({x:0,y:3.4,z:18.6},{x:0,y:1.6,z:6}).length,0);
});


test('Fontessa exhibitions remove the retired gallery without changing replay terrain or the market balcony',()=>{
  const replay=getLiveMapRuntime('fontessa'), live=getLiveMapRuntime('fontessa',true);
  assert.notEqual(live.definition.runtimeId,replay.definition.runtimeId);
  assert.equal(replay.terrain.groundHeight({x:32,z:-24}),1.8);
  assert.equal(live.terrain.groundHeight({x:32,z:-24}),0);
  assert.equal(live.terrain.groundHeight({x:32,z:16}),1.8);
});

function travelFrom(sim,from,to,allowShortcuts){
  const p=sim.actors.find(actor=>actor.attacking);
  const path=sim.map.findPath(from,to);
  assert.ok(path.length,JSON.stringify({from,to}));
  Object.assign(p,{...from,hp:100,goal:to,path,vx:0,vz:0,speed:0,crouch:false,wasCrouched:false,
    jump:false,jumpY:sim.map.terrain.groundHeight(from),jumpVy:0,landRecoveryUntil:allowShortcuts?0:Infinity});
  const landings=[];
  const maxFrames=Math.ceil(sim.map.pathLength(from,to)/1.1*30+180);
  let frames=0;
  for(;frames<maxFrames&&distance(p,to)>.45;frames++){
    const before=p.jump;
    sim.time+=1/30;
    sim.advanceElevation(p,1/30);
    if(before&&!p.jump)landings.push(Math.round(p.jumpY*100)/100);
    sim.move(p,1/30);
  }
  assert.ok(distance(p,to)<.45,JSON.stringify({from,to,x:p.x,z:p.z,landings,path:p.path}));
  return {landings,seconds:frames/30};
}

test('Fontessa bots can hop the customs stair divider and walk the narrowed entrance both ways',()=>{
  const from={x:.35,z:22.35},outside={x:2.78,z:29};
  const jump=travelFrom(game(true),from,outside,true);
  assert.ok(jump.landings.includes(1.35),JSON.stringify(jump));
  const inside={x:0,z:18.6};
  const civic={x:-16.6,z:24.32};
  for(const [a,b] of [[outside,inside],[inside,outside],[civic,inside],[inside,civic]]){
    assert.deepEqual(travelFrom(game(true),a,b,false).landings,[]);
  }
});

test('B-site retake route from the Bakery market side stays local and walkable',()=>{
  const sim=game(true),from={x:20,z:24},bomb={x:21,z:18};
  const length=sim.map.pathLength(from,bomb);
  assert.ok(length<20,JSON.stringify({from,bomb,length,path:sim.map.findPath(from,bomb)}));
  const result=travelFrom(sim,from,bomb,false);
  assert.deepEqual(result.landings,[]);
});

test('destination connections preserve directed terrain clearance in both routing APIs',async()=>{
  const {FONTESSA_MAP_RUNTIME:map}=await import('./fps/fpsLiveMap.ts');
  const low={x:30,z:9},high={x:31,z:9};
  assert.equal(map.movementSegmentClear(low,high),false);
  const check=(from,to,path)=>{
    assert.ok(path.length,'A route around the raised edge exists');
    assert.deepEqual(path.at(-1),to);
    let previous=from;
    for(const point of path){
      assert.ok(map.movementSegmentClear(previous,point),JSON.stringify({previous,point}));
      previous=point;
    }
  };
  for(const [from,to] of [[low,high],[high,low],[low,high]]){
    check(from,to,map.findPath(from,to));
    check(from,to,map.findPathsFrom(from)(to));
  }
});
