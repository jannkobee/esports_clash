import test from 'node:test';
import assert from 'node:assert/strict';
import {FpsLiveSimulation} from './fps/fpsLiveSimulation.ts';
import {createFpsIdentityContext} from './fps/fpsIdentityMatch.ts';
import {findLivePath,distance} from './fps/fpsLiveMap.ts';
import {liveGroundHeight} from './fps/fpsLiveTerrain.ts';
import {FONTESSA_BAKERY_GATE_LANES as LANES,FONTESSA_TIMBER_DOOR_LEAVES as LEAVES,FONTESSA_BAKERY_DOORS as DOORS} from './fps/fpsFontessaExpansion.ts';
const cards=Array.from({length:10},(_,i)=>({id:`r${i}`,name:`R${i}`,stats:{rifling:80,sniping:80,entry:80,utility:80,positioning:80,shotcalling:80}}));
function game(){const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),1337,createFpsIdentityContext(cards.slice(0,5),cards.slice(5)),{exhibitionMap:true});
Object.assign(sim,{phase:'live',time:20,roundLiveAt:0,liveElapsed:20,remaining:80});
for(const p of sim.actors)Object.assign(p,{hp:0,bomb:false,vx:0,vz:0,speed:0,jump:false,jumpY:0,jumpVy:0,landRecoveryUntil:Infinity,nextPeek:Infinity,target:undefined,contact:undefined,contactAt:-100,damageAt:-100,freezeDelay:0,equipped:'knife',reload:0,stuckFor:0,path:[],goal:undefined,knownSmokes:[]});return sim;}
function send(p,from,to){Object.assign(p,{...from,hp:100,goal:to,path:findLivePath(from,to),vx:0,vz:0,speed:0,jump:false,jumpY:liveGroundHeight(from),jumpVy:0,trafficChoice:undefined,trafficBlockedAt:undefined});}
const names=['south street door','north market door'];
function goalsBeyond(from,dirSign,n){
  const cands=[];for(let d=5;d<=9;d+=1)for(let l=-5;l<=5;l+=1){const g={x:from.x+l,z:from.z+dirSign*d};const path=findLivePath(from,g);const e=path.at(-1);if(path.length&&e&&distance(e,g)<.3)cands.push(g);}
  const out=[];for(const c of cands){if(out.every(o=>distance(o,c)>1.6))out.push(c);if(out.length>=n)break;}return out;}

LANES.forEach((lane,li)=>{
  const O=lane[0],I=lane[3],sgn=Math.sign(I.z-O.z);
  const ing=goalsBeyond(I,sgn,5),outg=goalsBeyond(O,-sgn,5);
  for(const [nOut,nIn] of [[3,0],[0,3],[2,2]]){
    test(`bakery ${names[li]}: ${nOut} bots in and ${nIn} out all get through, never stuck in the slot`,()=>{
      const sim=game(),all=[],goals=[];let k=0;
      for(let i=0;i<nOut;i++){const p=sim.actors[k++];send(p,{x:O.x+(i%3-1)*.5,z:O.z-sgn*(.4+i*.9)},ing[i]);goals.push([p,ing[i]]);all.push(p);}
      for(let i=0;i<nIn;i++){const p=sim.actors[k++];send(p,{x:I.x+(i%3-1)*.5,z:I.z+sgn*(.4+i*.9)},outg[i]);goals.push([p,outg[i]]);all.push(p);}
      for(let t=0;t<40*30;t++){sim.time+=1/30;for(const p of all){sim.advanceElevation(p,1/30);sim.move(p,1/30);} if(goals.every(([p,g])=>distance(p,g)<.9))break;}
      const stuck=goals.filter(([p,g])=>distance(p,g)>=.9).map(([p,g])=>[+p.x.toFixed(2),+p.z.toFixed(2),+distance(p,g).toFixed(1)]);
      assert.deepEqual(stuck,[]);
    });
  }
});

test('bakery door leaves still overlap across the centre, so no straight sightline runs through either door',()=>{
  for(const door of DOORS){
    const leaves=LEAVES.filter(l=>l.id.startsWith(`bakery-timber-leaf-${door.id}-`));
    assert.equal(leaves.length,2);
    const reach=leaves.map(l=>l.dx>0?[l.x,l.x+l.dx*l.length]:[l.x+l.dx*l.length,l.x]);
    assert.ok(reach[0][1]>reach[1][0]&&reach[1][1]>reach[0][0],'leaf x-projections overlap');
    assert.ok(Math.min(...reach.map(r=>r[0]))<=door.from+.05&&Math.max(...reach.map(r=>r[1]))>=door.to-.05,'leaves close the full span');
  }
});
