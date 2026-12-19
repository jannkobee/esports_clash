// A CT's rush-stall smoke may read only what defenders lawfully know about the device: the plant
// announcement is public, a carried or dropped device is not. An unseen drop must leave the choice unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from './fps/fpsPlayerArchitecture.ts';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from './fps/fpsIdentity.ts';

const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const cards=Array.from({length:10},(_,i)=>({id:`ct-rush-${i}`,name:`P ${i}`,stats:{rifling:82,positioning:82,entry:82,sniping:82,utility:82,shotcalling:82}}));
const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},personality:FPS_IDENTITY_PERSONALITIES[i],dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5}])),teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};

/** One CT beside the B entry choke with one report in front of it; returns the utility options it weighed. */
function options(seed,status,source,confidence){
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,identity);
  sim.roundSmokes=sim.map.authoredSmokeLineups.map(l=>({...l}));
  Object.assign(sim,{phase:'live',remaining:95,time:20,roundLiveAt:5,bomb:{status,x:0,z:-35,site:undefined,remaining:40}});
  const ct=sim.actors[0];
  Object.assign(ct,{hp:100,attacking:false,smoke:1,x:20,z:22,yaw:Math.PI,utilityAt:0,weaponReady:0,reload:0,channel:0,
    intel:{contacts:[{key:'b-report',observerId:ct.id,source,x:20,z:-2,observed:sim.time-.2,confidence,uncertainty:5}]}});
  let ids;
  const select=sim.selectUnreservedUtilityCandidate.bind(sim);
  sim.selectUnreservedUtilityCandidate=(a,c,...rest)=>{if(a===ct)ids=c.map(x=>x.id).sort();return select(a,c,...rest);};
  sim.useInformationUtility(ct,[ct]);
  return ids??[];
}
const reports=[['footstep',.6],['gunfire',.8],['gunfire',1],['sight',.5],['sight',.7],['sight',1]];

test('an unseen device drop does not change the utility options a CT weighs', () => {
  for(const seed of [20261114,101,202,303])for(const [source,confidence] of reports){
    const carried=options(seed,'carried',source,confidence);
    const dropped=options(seed,'dropped',source,confidence);
    assert.deepEqual(dropped,carried,`seed ${seed} ${source} ${confidence}`);
  }
});

test('stronger evidence still offers the rush-stall smoke before the plant', () => {
  let offered=0;
  for(const seed of [20261114,101,202,303])for(const status of ['carried','dropped'])
    if(options(seed,status,'sight',1).includes('ct_choke_smoke_B'))offered++;
  assert.ok(offered>=6,`rush-stall smoke offered in ${offered}/8 strong-sighting cases`);
});
