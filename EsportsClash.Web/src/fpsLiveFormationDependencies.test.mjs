import test from 'node:test';
import assert from 'node:assert/strict';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from './fps/fpsIdentity.ts';
import {emptyLiveIntel} from './fps/fpsLiveIntel.ts';
import {distance} from './fps/fpsLiveMap.ts';
const plan = {tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8};
const coach = {...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5};
const chemistry = {trust: .65, communication: .7, understanding: .65, leadershipAcceptance: .7, roleCompetition: .25};

function makeSim(mapId = 'fontessa', seed = 20261122) {
  const cards = Array.from({length: 10}, (_, i) => ({
    id: `hd-${seed}-${i}`,
    name: `Agent ${i}`,
    stats: {rifling: 80, sniping: 78, entry: 80, utility: 82, positioning: 80, shotcalling: 80},
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: {t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5]},
      personality: FPS_IDENTITY_PERSONALITIES[i % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: .6,
      roleSuitability: .7,
      familiarity: .6,
    }])),
    teams: {blue: {coach, plan, chemistry}, red: {coach, plan, chemistry}},
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, {mapId});
  Object.assign(sim, {phase: 'live', time: 25, roundLiveAt: 5, liveElapsed: 20, remaining: 85, site: 'B', fakeSite: undefined});
  sim.pendingBuys.clear();
  sim.grenades = [];
  sim.smokes = [];
  sim.fires = [];
  return sim;
}

function resetActors(sim) {
  for (const a of sim.actors) {
    Object.assign(a, {
      hp: 0, profile: undefined, bomb: false, target: undefined, intel: emptyLiveIntel(), intelManaged: true,
      lastShot: -100, damageAt: -100, seenAt: -100, contactAt: -100, contact: undefined,
      underFireAt: -100, underFireFrom: undefined, underFireCount: 0,
      reload: 0, weaponReady: 0, channel: 0, smoke: 0, flash: 0, he: 0, incendiary: 0,
      utilityAt: 0, utilityPreparation: undefined, smokeLineupGoal: undefined, smokeLineupId: undefined,
      retreatUntil: 0, tradeSwing: undefined, tradeContext: undefined, tradeFor: undefined,
      peek: undefined, clearUntil: 0, flashWindow: undefined, knownSmokes: [],
      nextSense: Infinity, nextThink: Infinity, nextPeek: Infinity, nextJump: Infinity,
      vx: 0, vz: 0, speed: 0, crouch: false, jump: false, path: [], goal: undefined,
      ammo: 25, reserve: 75, equipped: a.weapon, blinded: 0,
    });
  }
}


test('formation dependencies reject two- and three-player cycles, preserving an acyclic chain',()=>{
  const sim={time:10};
  const p={id:'any actor',hp:100},a={id:'another',hp:100},b={id:'third',hp:100};
  const check=front=>FpsLiveSimulation.prototype.followWouldCycle.call(sim,p,front,[p,a,b]);
  a.follow={id:p.id,until:18};assert.equal(check(a),true);
  a.follow={id:b.id,until:18};b.follow={id:p.id,until:18};assert.equal(check(a),true);
  b.follow=undefined;assert.equal(check(a),false,'a valid formation remains eligible');
  b.follow={id:a.id,until:18};assert.equal(check(a),true,'cannot join an existing cycle either');
});

test('expired, dead and missing follow nodes do not create an active dependency',()=>{
  const sim={time:10},p={id:'p',hp:100},a={id:'a',hp:100,follow:{id:'p',until:10}};
  const check=()=>FpsLiveSimulation.prototype.followWouldCycle.call(sim,p,a,[p,a]);
  assert.equal(check(),false,'expiry releases dependency at its deadline');
  a.follow={id:'missing',until:18};assert.equal(check(),false);
  a.hp=0;a.follow={id:p.id,until:18};assert.equal(check(),false);
});

function formation(mapId){
  const sim=makeSim(mapId,101);resetActors(sim);
  const [carrier,entry,support]=sim.actors.filter(a=>a.attacking);
  const primary=sim.map.definition.sites.B,spawn=sim.map.definition.spawns.attackers;
  const pos=sim.map.safePoint(spawn),len=distance(pos,primary);
  const dx=(primary.x-pos.x)/len,dz=(primary.z-pos.z)/len;
  Object.assign(carrier,{hp:100,bomb:true,roundDuty:'trade',...pos});
  Object.assign(entry,{hp:100,bomb:false,roundDuty:'entry',...sim.map.safePoint({x:pos.x-dx,z:pos.z-dz,level:pos.level})});
  sim.bomb={status:'carried',...pos,remaining:40};
  sim.informationOrders[carrier.team]={mode:'hold',responders:[],until:100,strength:0};
  return {sim,carrier,entry,support};
}

for(const mapId of ['fontessa','spillway']){
  test(`${mapId}: carrier advances when entry is following the carrier rather than chasing it backward`,()=>{
    const {sim,carrier,entry}=formation(mapId);
    entry.follow={id:carrier.id,until:sim.time+8};
    sim.decide(carrier);
    assert.notEqual(carrier.follow?.id,entry.id,'carrier must not complete a two-player dependency cycle');
    assert.ok(distance(carrier.goal,sim.map.definition.sites.B)<10,'conflicting pack duty falls through to the live plant objective');
  });
  test(`${mapId}: entry drops a former follow choice when the carrier now trails it`,()=>{
    const {sim,carrier,entry}=formation(mapId);
    sim.decide(carrier);
    assert.equal(carrier.follow?.id,entry.id);
    entry.follow={id:carrier.id,until:sim.time+8};
    sim.decide(entry);
    assert.equal(entry.follow,undefined,'entry resumes its independent route instead of following its own follower');
  });
  test(`${mapId}: a valid existing follow keeps its original expiry`,()=>{
    const {sim,carrier,entry}=formation(mapId);
    entry.roundDuty='support';entry.follow={id:carrier.id,until:sim.time+4};
    sim.decide(entry);
    assert.equal(entry.follow?.id,carrier.id);
    assert.equal(entry.follow.until,sim.time+4);
  });
  test(`${mapId}: carrier follows a free entry, then clears that dependency for a new objective`,()=>{
    const {sim,carrier,entry}=formation(mapId);
    sim.decide(carrier);
    assert.equal(carrier.follow?.id,entry.id,'ordinary carrier pacing remains active');
    sim.remaining=8;
    sim.decide(carrier);
    assert.equal(carrier.follow,undefined,'urgent plant supersedes the formation immediately');
    assert.ok(distance(carrier.goal,sim.map.definition.sites.B)<10);
  });
}
