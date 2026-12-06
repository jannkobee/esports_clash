import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateLiveTacticalOpportunities} from './fps/fpsLiveOpportunities.ts';

const empty=()=>({strength:0,confirmed:0,identified:0,corroborated:false});
function context(){
  const site=key=>({site:key,near:0,supported:false,ready:2,travelSeconds:4,carrierSeconds:4,splitReady:false,
    utility:2,uncertainty:.7,delayed:false,defenders:1,availableResponders:2});
  return {attacking:false,planted:false,bombCarried:true,currentSite:'A',remaining:70,alive:5,enemies:5,
    assessment:{A:empty(),B:empty(),Mid:empty()},sites:[site('A'),site('B')],midControlled:false,recentLosses:0,
    activeDefuse:false,identity:{aggression:.5,structure:.5,adaptation:.5,information:.5,patience:.5,economy:.5}};
}

test('utility pressure alone cannot justify a CT full rotation',()=>{
  const ctx=context();ctx.assessment.A={...empty(),strength:1.4,identified:1};
  const result=evaluateLiveTacticalOpportunities(ctx);
  assert.ok(result.candidates.find(c=>c.id==='rotate:A').score<result.selected.score);
  assert.notEqual(result.selected.kind,'rotate');
  ctx.observedBombSite='B';
  const knownDevice=evaluateLiveTacticalOpportunities(ctx);
  assert.ok(knownDevice.candidates.find(c=>c.id==='reinforce:A').score<knownDevice.selected.score);
  assert.ok(knownDevice.candidates.find(c=>c.id==='rotate:A').score<knownDevice.selected.score);
  assert.equal(knownDevice.selected.site,'B');
});

test('a directionally supported CT move toward A gives the T carrier a B pivot while there is time to plant',()=>{
  const ctx={...context(),attacking:true,alive:1,enemies:3,current:{id:'continue:A',active:true,age:6,participantsAvailable:true}};
  for(const site of ctx.sites) Object.assign(site,{ready:0,utility:0,carrierSeconds:7});
  const quiet=evaluateLiveTacticalOpportunities(ctx);
  const alternate=result=>result.candidates.find(c=>c.id==='rotate:B');
  const read={area:'A',fromArea:'Mid',fromLane:'Window',lane:'A short',confidence:.76,arrivalSeconds:1.5,
    point:{x:-14,z:15},fromPoint:{x:0,z:18}};
  const forecast={rotations:[read],area:{A:0,B:0,Mid:0},signal:{A:0,B:0,Mid:0}};
  const pivot=evaluateLiveTacticalOpportunities({...ctx,forecast});
  assert.ok(alternate(pivot).score>alternate(quiet).score);
  assert.match(alternate(pivot).reason,/last seen Window; possible move toward A/i);
  const late=evaluateLiveTacticalOpportunities({...ctx,remaining:10,forecast});
  assert.equal(late.candidates.find(c=>c.id==='rotate:B').eligible,false);
});

test('a CT crossing check scores the report independently of the opening site prior',()=>{
  const read={area:'Mid',fromArea:'A',fromLane:'A balcony',lane:'Canal',confidence:.5,arrivalSeconds:3,
    point:{x:0,z:4},fromPoint:{x:-13,z:4}};
  const id='probe:crossing:Mid:B';
  const ctx={...context(),alive:3,enemies:1,crossings:[{id,site:'B',read,travelSeconds:4,coverageGap:.8,supported:true}]};
  const score=priorSite=>evaluateLiveTacticalOpportunities({...ctx,priorSite}).candidates.find(candidate=>candidate.id===id).score;
  assert.equal(score('A'),score('B'));
});

test('a 2v4 retake with little slack competes against saving',()=>{
  const ctx={...context(),planted:true,bombSite:'A',remaining:9,defuseSeconds:7,alive:2,enemies:4};
  const candidate=(context,kind)=>evaluateLiveTacticalOpportunities(context).candidates.find(c=>c.kind===kind);
  assert.ok(candidate(ctx,'save').score>candidate({...ctx,remaining:30},'save').score);
  assert.equal(candidate({...ctx,activeDefuse:true},'save').eligible,false);
  assert.equal(candidate({...ctx,activeDefuse:true},'retake').eligible,true);
});

test('no living opponent does not make an unreachable defuse feasible',()=>{
  const ctx={...context(),planted:true,bombSite:'A',remaining:3,defuseSeconds:9,alive:2,enemies:0};
  const result=evaluateLiveTacticalOpportunities(ctx);
  assert.equal(result.selected.eligible,true);
  assert.equal(result.candidates.find(c=>c.kind==='retake').eligible,false);
});

test('an existing 4v3 group with a reachable Mid route can improvise a split',()=>{
  const ctx={...context(),attacking:true,alive:4,enemies:3,midControlled:true};
  Object.assign(ctx.sites[0],{near:3,supported:true,ready:3,splitReady:true,utility:0});
  const split=context=>evaluateLiveTacticalOpportunities(context).candidates.find(c=>c.id==='split:A');
  assert.ok(split(ctx).score>split({...ctx,midControlled:false}).score);
  assert.equal(split(ctx).eligible,true);
  ctx.sites[0].splitReady=false;
  assert.equal(split(ctx).eligible,false);
});

test('travel infeasibility rejects an attractive alternate site and preserves a reachable option',()=>{
  const ctx={...context(),attacking:true,remaining:14,recentLosses:2};
  Object.assign(ctx.sites[0],{near:2,supported:true,ready:2,travelSeconds:2,carrierSeconds:2});
  Object.assign(ctx.sites[1],{travelSeconds:25,carrierSeconds:25});
  ctx.assessment.A={...empty(),confirmed:2,strength:2};
  const result=evaluateLiveTacticalOpportunities(ctx);
  assert.equal(result.candidates.find(c=>c.id==='rotate:B').eligible,false);
  assert.ok(result.selected.eligible);
  assert.notEqual(result.selected.site,'B');
});

test('all remaining attackers located on a site permit a collapse below three sightings',()=>{
  const ctx={...context(),alive:4,enemies:2};
  ctx.assessment.A={...empty(),strength:1.5,identified:2,confirmed:2};
  const unlocated=evaluateLiveTacticalOpportunities(ctx);
  const rotation=result=>result.candidates.find(c=>c.id==='rotate:A');
  ctx.allLocatedSite='A';
  const located=evaluateLiveTacticalOpportunities(ctx);
  assert.equal(located.candidates.find(c=>c.id==='rotate:A').eligible,true);
  assert.ok(rotation(located).score>rotation(unlocated).score);
});

test('caller tendencies shift the same evidence without changing what is lawful',()=>{
  const ctx={...context(),attacking:true,recentLosses:1};
  Object.assign(ctx.sites[0],{near:2,supported:true,ready:2});
  ctx.assessment.A={...empty(),strength:1.2,identified:2,confirmed:1};
  const score=(identity,id)=>evaluateLiveTacticalOpportunities({...ctx,identity:{...ctx.identity,...identity}})
    .candidates.find(c=>c.id===id);
  assert.ok(score({rotation:.9},'rotate:B').score>score({rotation:.1},'rotate:B').score,'Rotation callers leave pressure sooner');
  assert.equal(score({rotation:.5},'rotate:B').score,score({},'rotate:B').score,'Neutral tendencies leave scores unchanged');
  // A caller comfortable late in the round feels urgency later.
  const late={...ctx,remaining:27};
  const urgent=identity=>evaluateLiveTacticalOpportunities({...late,identity:{...late.identity,...identity}})
    .candidates.find(c=>c.id==='contact:A').score;
  assert.ok(urgent({lateRound:.1})>urgent({lateRound:.9}));
  const ct={...context(),assessment:{...context().assessment,B:{...empty(),strength:.9,identified:1}}};
  const reinforce=uncertainty=>evaluateLiveTacticalOpportunities({...ct,identity:{...ct.identity,uncertainty}})
    .candidates.find(c=>c.id==='reinforce:B').score;
  assert.ok(reinforce(.9)>reinforce(.1),'Uncertainty-tolerant callers act on noise sooner');
});

test('an unsupported numbers lead pairs up before the next fight',()=>{
  // Scattered: most players have nobody within trade range.
  const ctx={...context(),attacking:true,alive:5,enemies:3,paired:.2};
  const result=evaluateLiveTacticalOpportunities(ctx);
  assert.doesNotMatch(evaluateLiveTacticalOpportunities({...ctx,paired:.8}).candidates.find(c=>c.kind==='regroup').reason,/Protect the numbers/,'Paired players away from the sites are map control, not a reason to regroup');
  const regroup=result.candidates.find(c=>c.kind==='regroup');
  assert.match(regroup.reason,/Protect the numbers advantage/);
  const supported={...ctx,sites:ctx.sites.map((s,i)=>i===0?{...s,near:2,supported:true}:s)};
  assert.ok(evaluateLiveTacticalOpportunities(supported).candidates.find(c=>c.kind==='regroup').score<regroup.score);
});

test('up one, the defense looks for the remaining attackers; up two against several, it holds',()=>{
  const ahead={...context(),alive:4,enemies:3};
  const even=context();
  const probe=ctx=>evaluateLiveTacticalOpportunities(ctx).candidates.find(c=>c.id==='probe:A').score;
  assert.ok(probe(ahead)>probe(even));
  assert.equal(probe({...context(),alive:5,enemies:3}),probe(even),'Up two against several keeps paired crossfires');
});

test('a regroup needs losses or an unsupported lead; otherwise the opening plan continues',()=>{
  const ctx={...context(),attacking:true};
  const quiet=evaluateLiveTacticalOpportunities(ctx);
  assert.notEqual(quiet.selected.kind,'regroup');
  assert.ok(quiet.candidates.find(c=>c.kind==='regroup').score<quiet.selected.score);
  assert.ok(evaluateLiveTacticalOpportunities({...ctx,recentLosses:2}).candidates.find(c=>c.kind==='regroup').score>quiet.candidates.find(c=>c.kind==='regroup').score+2);
  // A running regroup retains score while active.
  const running={...ctx,current:{id:'regroup:A',age:2,active:true,participantsAvailable:true}};
  assert.ok(evaluateLiveTacticalOpportunities(running).candidates.find(c=>c.kind==='regroup').score>quiet.candidates.find(c=>c.kind==='regroup').score+1.5);
});

test('holding the setup is a default and does not resist an information pair',()=>{
  const ctx={...context(),quietSeconds:30};
  const fresh=evaluateLiveTacticalOpportunities(ctx);
  const held=evaluateLiveTacticalOpportunities({...ctx,current:{id:'contain',age:6,active:true,participantsAvailable:true}});
  assert.equal(held.selected.id,fresh.selected.id,'An active hold adds no commitment');
  assert.equal(fresh.selected.kind,'probe');
  assert.equal(evaluateLiveTacticalOpportunities({...ctx,probeReady:false}).selected.kind,'contain','Cooldown after a pair');
});

test('a regroup ends once the group stands together or after eight seconds',()=>{
  const ctx={...context(),attacking:true,recentLosses:0,current:{id:'regroup:A',age:3,active:true,participantsAvailable:true}};
  const activeRegroup=evaluateLiveTacticalOpportunities(ctx).candidates.find(c=>c.kind==='regroup');
  assert.equal(activeRegroup.eligible,true);
  const gathered={...ctx,sites:ctx.sites.map(s=>s.site==='A'?{...s,near:3,supported:true}:s)};
  const gatheredRes=evaluateLiveTacticalOpportunities(gathered);
  assert.notEqual(gatheredRes.selected.kind,'regroup');
  assert.match(gatheredRes.candidates.find(c=>c.kind==='regroup').reason,/together/);
  const long={...ctx,current:{...ctx.current,age:9}};
  const longRes=evaluateLiveTacticalOpportunities(long);
  assert.notEqual(longRes.selected.kind,'regroup');
  assert.ok(longRes.candidates.find(c=>c.kind==='regroup').score<activeRegroup.score-2);
  // No commitment bonus: a regroup does not out-hold a ready group's next action.
  const held=evaluateLiveTacticalOpportunities({...ctx,recentLosses:1});
  const fresh=evaluateLiveTacticalOpportunities({...ctx,recentLosses:1,current:undefined});
  assert.equal(held.candidates.find(c=>c.kind==='regroup').score,fresh.candidates.find(c=>c.kind==='regroup').score);
});
