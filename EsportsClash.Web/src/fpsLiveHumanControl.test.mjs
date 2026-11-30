import test from 'node:test';
import assert from 'node:assert/strict';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {distance} from './fps/fpsLiveMap.ts';
import {livePlantSite} from './fps/fpsLivePlanning.ts';
import {LIVE_RUN_SPEED} from './fps/fpsLiveMovement.ts';
import {idleLiveHumanCommand,liveHumanWish,liveHumanMoveSpeed,liveWeaponAutomatic,liveHumanSprayKick} from './fps/fpsLiveHumanControl.ts';
import {applyHumanKey,applyHumanLook,createHumanInputState,humanCommandFrom} from './components/fpsHumanInput.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from './fps/fpsIdentity.ts';

// Exhibition control: a person plays one player with the same physics, ballistics and objective rules as
// the bots; the bot takes the player back when they leave; the team never spends a person's equipment.
const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const cards=Array.from({length:10},(_,i)=>({id:`human-${i}`,name:`Player ${i}`,stats:{rifling:75,sniping:75,entry:75,utility:75,positioning:75,shotcalling:75}}));
const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},
  personality:FPS_IDENTITY_PERSONALITIES[i],dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5}])),
  teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};
const game=()=>new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),4242,identity,{mapId:'fontessa'});
function toLive(sim){for(let i=0;i<2000&&sim.phase!=='live';i++)sim.step();assert.equal(sim.phase,'live');}
function command(sim,patch){
  const view=sim.humanControl();
  sim.setHumanCommand({...idleLiveHumanCommand(view.yaw,view.pitch,view.viewSeq),...patch});
}

test('keys and mouse become a command: W is forward along the look, right turns right, diagonals are not faster',()=>{
  const state=createHumanInputState(0,0,3);
  for(const code of ['KeyW','KeyD','ShiftLeft'])assert.equal(applyHumanKey(state,code,true),true);
  assert.equal(applyHumanKey(state,'Space',true),true);assert.equal(applyHumanKey(state,'Space',true,true),true);
  assert.equal(applyHumanKey(state,'Digit4',true),true);
  assert.equal(applyHumanKey(state,'KeyZ',true),false,'Unbound keys stay with the page');
  const c=humanCommandFrom(state);
  assert.deepEqual([c.forward,c.strafe,c.walk,c.jumpSeq,c.slot,c.slotSeq,c.viewSeq],[1,1,true,1,'utility',1,3],'A held repeat does not jump again');
  const wish=liveHumanWish({forward:1,strafe:1,yaw:0},4);
  assert.ok(Math.abs(Math.hypot(wish.x,wish.z)-4)<1e-9);
  assert.ok(wish.x>0&&wish.z>0,'Facing +z, right is +x');
  const ahead=liveHumanWish({forward:1,strafe:0,yaw:Math.PI/2},1);
  assert.ok(Math.abs(ahead.x-1)<1e-9&&Math.abs(ahead.z)<1e-9,'Yaw π/2 faces +x');
  applyHumanLook(state,100,-50,.002);
  assert.ok(state.yaw>0&&state.pitch>0,'Mouse right turns right, mouse up looks up');
  applyHumanLook(state,0,-1e6,.002);assert.ok(state.pitch<Math.PI/2,'Never past straight up');
  assert.equal(liveHumanMoveSpeed('knife',false,false)>liveHumanMoveSpeed('ak47',false,false),true);
  assert.equal(liveHumanMoveSpeed('ak47',false,true)<liveHumanMoveSpeed('ak47',true,false)+.2,true);
  assert.equal(liveWeaponAutomatic('ak47'),true);assert.equal(liveWeaponAutomatic('deagle'),false);assert.equal(liveWeaponAutomatic('cz75'),true);
  assert.ok(liveHumanSprayKick('ak47',10).pitch>liveHumanSprayKick('ak47',1).pitch,'A spray climbs');
  assert.deepEqual(liveHumanSprayKick('sniper',3),{pitch:0,yaw:0});
});

test('a played player is not driven by its bot, moves along the look, and is marked in the broadcast',()=>{
  const sim=game();toLive(sim);
  const p=sim.actors.find(a=>a.attacking);
  // An open 16 m lane (the Emergence 3 fixture); spawn facings can run straight into a wall.
  Object.assign(p,{x:-21,z:6,yaw:0,speed:0,vx:0,vz:0,jumpY:sim.map.terrain.groundHeight({x:-21,z:6})});
  const start={x:p.x,z:p.z};
  assert.equal(sim.takeHumanControl(p.id),true);
  const decided=new Set(),decide=sim.decide.bind(sim);
  sim.decide=a=>{decided.add(a.id);return decide(a);};
  for(let i=0;i<45;i++){command(sim,{forward:1,yaw:0});sim.step();}
  assert.ok(!decided.has(p.id),'The bot does not decide for a played player');
  assert.ok(decided.size>0,'Everyone else keeps thinking');
  assert.ok(p.z-start.z>LIVE_RUN_SPEED*.9,'The player runs where the person looks');
  assert.ok(Math.abs(p.x-start.x)<.5);
  assert.equal(sim.snapshot().players.find(q=>q.id===p.id).humanControlled,true);
  assert.equal(sim.snapshot().players.filter(q=>q.humanControlled).length,1);
});

test('a person shoots along the view with real ballistics and damage',()=>{
  const sim=game();toLive(sim);
  const p=sim.actors.find(a=>a.attacking),enemy=sim.actors.find(a=>!a.attacking);
  for(const a of sim.actors)if(a!==p&&a!==enemy)Object.assign(a,{x:a.attacking?-30:30,z:a.attacking?-40:40});
  Object.assign(p,{x:-21,z:8,weapon:'ak47',equipped:'ak47',ammo:30,reserve:90,weaponReady:0,reload:0,speed:0,vx:0,vz:0,crouch:false,jumpY:sim.map.terrain.groundHeight({x:-21,z:8})});
  Object.assign(enemy,{x:-21,z:15,yaw:0,hp:100,armor:0,jumpY:sim.map.terrain.groundHeight({x:-21,z:15})});
  sim.takeHumanControl(p.id);
  const toEnemy=Math.atan2(enemy.x-p.x,enemy.z-p.z);
  let shots=0;
  for(let i=0;i<20&&enemy.hp===100;i++){
    command(sim,{yaw:toEnemy,pitch:0,fire:true});
    const before=p.ammo;sim.step();shots+=before-p.ammo;
  }
  assert.ok(shots>=1,'The trigger fires');
  assert.ok(enemy.hp<100,'A bullet along the view hits the player in front');
});

test('the team never throws, assigns or funnels a person\'s grenades, and only elects them defuser while defusing',()=>{
  const sim=game();toLive(sim);
  const p=sim.actors.find(a=>!a.attacking);
  Object.assign(p,{smoke:1,flash:1,utilityAt:0});
  sim.takeHumanControl(p.id);
  assert.equal(sim.throwUtility(p,'smoke',{x:p.x+6,z:p.z}),false);
  assert.equal(sim.utilitySpecialist(sim.actors.filter(a=>a.team===p.team)),sim.utilitySpecialist(sim.actors.filter(a=>a.team===p.team&&a!==p)));
  const defenders=sim.actors.filter(a=>a.team===p.team);
  Object.assign(sim.bomb,{status:'planted',x:p.x,z:p.z,remaining:30,site:'A'});
  sim.defuserElection=undefined;
  assert.notEqual(sim.designatedDefuser(defenders)?.id,p.id,'A person standing on the device is not counted on');
  p.channel=1;sim.defuserElection=undefined;
  assert.equal(sim.designatedDefuser(defenders)?.id,p.id,'A person actually defusing is');
});

test('a person throws a grenade along the view and the hand returns to the gun',()=>{
  const sim=game();toLive(sim);
  const p=sim.actors.find(a=>a.attacking);
  Object.assign(p,{smoke:1,flash:0,incendiary:0,he:0,weaponReady:0,utilityAt:0});
  sim.takeHumanControl(p.id);
  command(sim,{slot:'utility',slotSeq:1});sim.step();
  assert.equal(p.equipped,'smoke');
  for(let i=0;i<30&&p.weaponReady>0;i++){command(sim,{slot:'utility',slotSeq:1});sim.step();}
  const grenades=sim.grenades.length;
  command(sim,{slot:'utility',slotSeq:1,fire:true,yaw:p.yaw});sim.step();
  assert.equal(sim.grenades.length,grenades+1);
  assert.equal(sim.grenades.at(-1).actorId,p.id);
  assert.equal(p.smoke,0);
  for(let i=0;i<30;i++){command(sim,{slot:'utility',slotSeq:1});sim.step();}
  assert.equal(p.equipped,p.weapon,'After the throw the hand goes back to the gun');
});

test('holding use on a site plants the device; letting go cancels',()=>{
  const sim=game();toLive(sim);
  const p=sim.actors.find(a=>a.attacking);
  for(const a of sim.actors)if(!a.attacking)Object.assign(a,{x:30,z:44});
  const site=sim.map.definition.sites.A;
  let spot;
  for(let r=0;r<6&&!spot;r+=.5)for(let k=0;k<12&&!spot;k++){
    const q=sim.map.safePoint({x:site.x+Math.cos(k)*r,z:site.z+Math.sin(k)*r});
    if(livePlantSite(q,sim.map)&&Number.isFinite(sim.map.pathLength(q,q)))spot=q;
  }
  assert.ok(spot,'A plantable point near A');
  for(const a of sim.actors)a.bomb=false;
  Object.assign(p,spot,{bomb:true,speed:0,vx:0,vz:0,jumpY:sim.map.terrain.groundHeight(spot),jump:false});
  sim.bomb.status='carried';
  sim.takeHumanControl(p.id);
  // The C4 is drawn first (0.8 s), then the plant channel runs.
  for(let i=0;i<40;i++){command(sim,{use:true});sim.step();}
  assert.ok(p.channel>0,'Planting started');
  command(sim,{use:false});sim.step();
  assert.equal(p.channel,0,'Letting go cancels');
  for(let i=0;i<200&&sim.bomb.status!=='planted';i++){command(sim,{use:true});sim.step();}
  assert.equal(sim.bomb.status,'planted');
});

test('handing back gives the player to its bot at once, and control lasts through death into the next round',()=>{
  const sim=game();toLive(sim);
  const p=sim.actors.find(a=>a.attacking),round=sim.round;
  sim.takeHumanControl(p.id);
  const firstView=sim.humanControl().viewSeq;
  p.hp=0;sim.confirmedDeaths.add(p.id);
  for(let i=0;i<9000&&sim.round===round;i++){command(sim,{});sim.step();}
  assert.equal(sim.round,round+1,'The match plays on without the person');
  for(let i=0;i<3;i++){command(sim,{});sim.step();}
  assert.equal(sim.humanControl().id,p.id,'Still the person\'s player in the next round');
  assert.ok(sim.humanControl().viewSeq>firstView,'The new round turns the view to the spawn facing');
  toLive(sim);
  const decided=new Set(),decide=sim.decide.bind(sim);
  sim.decide=a=>{decided.add(a.id);return decide(a);};
  sim.releaseHumanControl();
  assert.equal(sim.humanControl(),undefined);
  for(let i=0;i<20;i++)sim.step();
  assert.ok(decided.has(p.id),'The bot plays the player again');
  assert.equal(sim.snapshot().players.some(q=>q.humanControlled),false);
});

test('only one player is played at a time; taking another hands the first back',()=>{
  const sim=game();toLive(sim);
  const [a,b]=sim.actors;
  sim.takeHumanControl(a.id);sim.takeHumanControl(b.id);
  assert.equal(sim.humanControl().id,b.id);
  assert.equal(a.humanControlled,false);assert.equal(b.humanControlled,true);
});
