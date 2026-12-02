// One-pass polish audit of the live engine: what a viewer would notice as broken or unnatural, plus balance.
// Collects, per map: round outcomes (raw and side-adjusted T%), stare episodes (enemy in sight >= 0.9 s, no
// shot), long whiff duels (>= 2.5 s of shooting without the kill), time to first damage, hit/headshot rates
// by weapon class, flash/smoke/HE/fire outcomes (including team flashes), trades within 3 s, stuck players,
// team kills, post-round kills and step cost. Diagnostics only; reads the simulation, never steers it.
// Usage (from EsportsClash.Web):
//   node --experimental-strip-types scripts/audit-live-polish.mjs --map=fontessa --seeds=101,202,303 --rounds=12 [--output=file.json] [--verbose] [--fixed-tactics]
//   --fixed-tactics runs the pre-2026-11-21 fixed call rules instead of the tactical opportunity evaluator.
import {writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from '../src/fps/fpsPlayerArchitecture.ts';
import {FpsLiveSimulation} from '../src/fps/fpsLiveSimulation.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from '../src/fps/fpsIdentity.ts';
import {generateFpsSkillProfile} from '../src/fps/fpsSkillProfile.ts';
import {LIVE_WEAPONS} from '../src/fps/fpsLiveWeapons.ts';

const arg=(k,f)=>process.argv.find(v=>v.startsWith(`--${k}=`))?.split('=')[1]??f;
const mapId=arg('map','fontessa'),seeds=arg('seeds','101,202,303').split(',').map(Number);
const roundsPerSeed=Number(arg('rounds','12')),maxSteps=Number(arg('max-steps','90000')),verbose=process.argv.includes('--verbose');
const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const inc=(o,k,n=1)=>{o[k]=(o[k]??0)+n;};
const pct=(a,b)=>b?Math.round(a/b*1000)/10:null;
const mean=(a)=>a.length?Math.round(a.reduce((s,v)=>s+v,0)/a.length*1000)/1000:null;
const quantile=(a,q)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return Math.round(s[Math.min(s.length-1,Math.floor(q*s.length))]*100)/100;};

const total={rounds:0,tWins:0,reasons:{},sides:{blue:{tWins:0,tRounds:0,ctWins:0,ctRounds:0},red:{tWins:0,tRounds:0,ctWins:0,ctRounds:0}},
  roundLive:[],stares:0,stareTime:0,stareWhy:{},whiffs:0,engagements:0,ttd:[],
  shots:{},kills:0,traded:{T:0,CT:0},deaths:{T:0,CT:0},firstDeaths:{T:0,CT:0},teamKills:0,postKills:0,stuck:0,stuckTime:0,stuckWhere:{},
  plants:0,defuses:0,explosions:0,utility:{},stepMs:[],liveStepMs:[],wallSeconds:0};


const blankSpatial = () => ({samples:0, paired:0, quietTriples:0, options:{}, authoredOptions:{}, occupied:{}, goals:{}, totalOccupied:0, totalGoals:0, blocked:0, traffic:0, reversals:0, moving:0});
const spatial = {samples:0, paired:0, T:blankSpatial(), CT:blankSpatial()};
const previousGoals = new WeakMap();
function sampleSpatial(sim) {
  spatial.samples++;
  let anyPair = false;
  for (const side of ['T','CT']) {
    const row = spatial[side];
    const players = sim.actors.filter(p => p.hp > 0 && p.attacking === (side === 'T'));
    if (!players.length) continue;
    row.samples++;
    const occupied = new Set(), goals = new Set();
    const tagged = players.map(p => {
      const focus = p.aimFocus?.until > sim.time ? p.aimFocus.point : p.watchPoint;
      const look = focus && Math.hypot(focus.x-p.x,focus.z-p.z)>0.5 ? focus : {x:p.x+Math.sin(p.yaw)*10,z:p.z+Math.cos(p.yaw)*10,level:p.level};
      occupied.add(sim.map.callout(p));
      goals.add(sim.map.callout(p.goal ?? p));
      if (p.path.length && p.goal && Math.hypot(p.x-p.goal.x,p.z-p.goal.z)>1) { row.moving++; if(p.speed<.03)row.blocked++; }
      if(p.trafficChoice)row.traffic++;
      const old=previousGoals.get(p); if(old && p.goal && sim.time-old.at<1 && Math.hypot(old.x-p.goal.x,old.z-p.goal.z)>3)row.reversals++;
      if(p.goal)previousGoals.set(p,{...p.goal,at:sim.time});
      inc(row.options,p.decision+'|'+p.action);
      if (p.tacticalChoice?.key) inc(row.authoredOptions,p.tacticalChoice.key);
      return {p,lane:sim.map.callout(look)};
    });
    for (const zone of occupied) inc(row.occupied,zone);
    for (const zone of goals) inc(row.goals,zone);
    row.totalOccupied += occupied.size;
    row.totalGoals += goals.size;
    const sameLane = (a,b) => a.lane === b.lane && Math.cos(a.p.yaw-b.p.yaw) >= Math.cos(Math.PI/6)
      && Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)<4 && Math.abs(a.p.jumpY-b.p.jumpY)<1.6
      && a.p.tradeFor!==b.p.id && b.p.tradeFor!==a.p.id
      && !(a.p.follow?.id===b.p.id && a.p.follow.until>sim.time)
      && !(b.p.follow?.id===a.p.id && b.p.follow.until>sim.time);
    const paired = tagged.some((a,i) => tagged.slice(i+1).some(b => sameLane(a,b)));
    if (paired) {row.paired++;anyPair=true;}
    const quiet = tagged.filter(({p}) => !p.target && sim.time-p.lastShot>2);
    if (quiet.some((a,i) => quiet.slice(i+1).some((b,j) => sameLane(a,b) && quiet.slice(i+j+2).some(c => sameLane(a,c)&&sameLane(b,c))))) row.quietTriples++;
  }
  if (anyPair) spatial.paired++;
}
function spatialSummary() {
  return {liveSamples:spatial.samples, clusteringPct:pct(spatial.paired,spatial.samples),
    bySide:Object.fromEntries(['T','CT'].map(side => {
      const r=spatial[side];
      return [side,{samples:r.samples,blockedMovePct:pct(r.blocked,r.moving),trafficPlayerSamples:r.traffic,goalChanges:r.reversals,pairSamples:r.paired,clusteringPct:pct(r.paired,r.samples),quietTripleSamples:r.quietTriples,
        selectedDecisionActionCount:Object.keys(r.options).length,selectedTacticalKeyCount:Object.keys(r.authoredOptions).length,
        occupiedZoneCount:Object.keys(r.occupied).length,goalZoneCount:Object.keys(r.goals).length,
        meanOccupiedZones:Math.round(r.totalOccupied/r.samples*1000)/1000,meanGoalZones:Math.round(r.totalGoals/r.samples*1000)/1000,
        optionCounts:r.options,tacticalKeyCounts:r.authoredOptions,occupiedZones:r.occupied,goalZones:r.goals}];
    }))};
}

for(const seed of seeds){
  const cards=Array.from({length:10},(_,i)=>({id:`pa-${seed}-${i}`,name:`Operative ${i}`,stats:{rifling:70,sniping:70,entry:70,utility:70,positioning:70,shotcalling:70}}));
  const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},personality:FPS_IDENTITY_PERSONALITIES[(i+seed)%FPS_IDENTITY_PERSONALITIES.length],dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5}])),teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};
  const profiles=Object.fromEntries(cards.map(p=>[p.id,generateFpsSkillProfile(p.id,seed,'2026-11-16T00:00:00.000Z')]));
  const rounds=[];
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,identity,{mapId,skillProfiles:profiles,onRoundComplete:r=>rounds.push(r),diagnostics:{fixedTactics:process.argv.includes('--fixed-tactics')}});
  const started=performance.now();
  const episodes=new Map(),stuckOpen=new Map(),openKills=[];
  let lastEvent=0,lastPhase=sim.phase,liveStart=0,firstDeathDone=false;
  for(let step=0;step<maxSteps&&sim.phase!=='finished'&&rounds.length<roundsPerSeed;step++){
    const before=new Map(sim.actors.map(a=>[a.id,{shots:a.impact.shots,hits:a.impact.hits,hs:a.impact.headshots,weapon:a.weapon}]));
    const phaseBeforeStep=sim.phase;
    const at=performance.now();sim.step();const ms=performance.now()-at;sim.drainAudioCues();
    total.stepMs.push(ms);if(sim.phase==='live')total.liveStepMs.push(ms);
    const phase=sim.phase;
    if(phase==='live'&&step%15===0)sampleSpatial(sim);
    if(phase==='live'&&lastPhase!=='live'){liveStart=sim.time;firstDeathDone=false;}
    if(phase!=='live'&&lastPhase==='live')total.roundLive.push(sim.time-liveStart);
    lastPhase=phase;
    // The last kill can finish the round in the same step. Classify it by the phase at the start of the step.
    for(const e of sim.events){
      if(e.id<=lastEvent)continue;lastEvent=e.id;
      if(e.kind!=='kill'||!e.actorId||!e.targetId)continue;
      const killer=sim.actors.find(a=>a.id===e.actorId);
      const victim=sim.actors.find(a=>a.id===e.targetId);if(!victim)continue;
      if(killer?.team===victim.team){total.teamKills++;continue;}
      if(phaseBeforeStep==='post'){total.postKills++;continue;}
      const side=victim.attacking?'T':'CT';
      total.kills++;total.deaths[side]++;
      if(!firstDeathDone){firstDeathDone=true;total.firstDeaths[side]++;}
      for(const o of openKills)if(!o.done&&o.killer===e.targetId&&sim.time-o.at<=3){o.done=true;total.traded[o.side]++;}
      openKills.push({killer:e.actorId,side,at:sim.time,done:false});
    }
    while(openKills.length&&sim.time-openKills[0].at>3)openKills.shift();
    // Shots by weapon class.
    for(const a of sim.actors){
      const b=before.get(a.id),cat=LIVE_WEAPONS[b.weapon]?.category??'other';
      const s=a.impact.shots-b.shots,h=a.impact.hits-b.hits,hs=a.impact.headshots-b.hs;
      if(s||h){const row=total.shots[cat]??={shots:0,hits:0,headshots:0};row.shots+=s;row.hits+=h;row.headshots+=hs;}
    }
    if(phase!=='live'){episodes.clear();stuckOpen.clear();openKills.length=0;continue;}
    for(const p of sim.actors){
      if(p.hp<=0){episodes.delete(p.id);stuckOpen.delete(p.id);continue;}
      // Stuck: trying to move but making no progress for 1.5 s.
      if(p.stuckFor>=1.5&&!stuckOpen.has(p.id)){stuckOpen.set(p.id,sim.time);total.stuck++;inc(total.stuckWhere,sim.map.callout(p));}
      else if(p.stuckFor<.2&&stuckOpen.has(p.id)){total.stuckTime+=sim.time-stuckOpen.get(p.id);stuckOpen.delete(p.id);}
      const b=before.get(p.id),fired=p.impact.shots>b.shots,hit=p.impact.hits>b.hits;
      const t=sim.actors.find(a=>a.id===p.target&&a.hp>0);
      const vis=t&&sim.visible(p,t,false);
      let e=episodes.get(p.id);
      if(vis){
        if(!e||e.target!==t.id){e={target:t.id,start:sim.time,shots:0,firstHit:undefined,actions:{}};episodes.set(p.id,e);}
        if(fired)e.shots++;
        if(hit&&e.firstHit===undefined)e.firstHit=sim.time-e.start;
        inc(e.actions,`${p.action}|${p.decision}`);
      }else if(e){
        const dur=sim.time-e.start,killed=!sim.actors.some(a=>a.id===e.target&&a.hp>0);
        total.engagements++;
        if(dur>=.9&&e.shots===0){total.stares++;total.stareTime+=dur;for(const [k,v] of Object.entries(e.actions))inc(total.stareWhy,k,v);
          if(verbose)console.log(`stare r${sim.round} ${p.name} ${p.weapon} ${dur.toFixed(2)}s @${sim.map.callout(p)}`,JSON.stringify(e.actions));}
        if(e.shots>0&&dur>=2.5&&!killed)total.whiffs++;
        if(e.firstHit!==undefined)total.ttd.push(e.firstHit);
        episodes.delete(p.id);
      }
    }
  }
  total.wallSeconds+=(performance.now()-started)/1000;
  for(const r of rounds){
    total.rounds++;if(r.winner===r.attackTeam)total.tWins++;inc(total.reasons,r.reason);
    if(r.planted)total.plants++;
    if(r.reason==='Device defused')total.defuses++;
    if(r.reason==='Device detonated')total.explosions++;
    const s=total.sides[r.attackTeam];s.tRounds++;if(r.winner===r.attackTeam)s.tWins++;
    const d=total.sides[r.attackTeam==='blue'?'red':'blue'];d.ctRounds++;if(r.winner!==r.attackTeam)d.ctWins++;
  }
  for(const u of sim.utilityPurposeLog()){
    const row=total.utility[u.intent.grenade]??={thrown:0,judged:0,achieved:0,landingError:[],enemiesBlinded:0,alliesBlinded:0,teamFlashes:0,noEffect:0,byPurpose:{}};
    row.thrown++;
    const purpose=row.byPurpose[u.intent.primary]??={n:0,ok:0,landingError:[]};purpose.n++;
    if(!u.outcome)continue;
    row.judged++;if(u.outcome.achieved){row.achieved++;purpose.ok++;}
    if(u.outcome.landingError!==undefined){
      row.landingError.push(u.outcome.landingError);
      purpose.landingError.push(u.outcome.landingError);
    }
    if(u.intent.grenade==='flash'){
      row.enemiesBlinded+=u.outcome.enemiesBlinded??0;row.alliesBlinded+=u.outcome.alliesBlinded??0;
      if((u.outcome.alliesBlinded??0)>0)row.teamFlashes++;
      if(!(u.outcome.enemiesBlinded??0)&&!(u.outcome.enemiesTurnedAway??0))row.noEffect++;
    }
  }
  console.error(JSON.stringify({seed,rounds:rounds.length,score:sim.score,wallSeconds:Math.round((performance.now()-started)/100)/10}));
}

const sideGap=Object.values(total.sides).filter(v=>v.tRounds&&v.ctRounds).map(v=>v.tWins/v.tRounds-v.ctWins/v.ctRounds);
const summary={
  map:mapId,seeds,rounds:total.rounds,spatial:spatialSummary(),
  tWinPct:pct(total.tWins,total.rounds),
  sideAdjustedTWinPct:sideGap.length?Math.round((50+sideGap.reduce((a,b)=>a+b,0)/sideGap.length*50)*10)/10:null,
  reasons:total.reasons,
  avgLiveRoundSeconds:mean(total.roundLive),
  plants:total.plants,defuses:total.defuses,explosions:total.explosions,
  firstDeaths:total.firstDeaths,
  deaths:total.deaths,tradedDeaths:total.traded,
  tradedPct:{T:pct(total.traded.T,total.deaths.T),CT:pct(total.traded.CT,total.deaths.CT)},
  teamKills:total.teamKills,postRoundKills:total.postKills,
  engagements:total.engagements,
  staresPer100Engagements:pct(total.stares,total.engagements),stares:total.stares,stareSeconds:Math.round(total.stareTime*10)/10,
  topStareStates:Object.fromEntries(Object.entries(total.stareWhy).sort((a,b)=>b[1]-a[1]).slice(0,10)),
  longWhiffDuels:total.whiffs,
  timeToFirstDamageMs:{mean:total.ttd.length?Math.round(mean(total.ttd)*1000):null,p50:total.ttd.length?Math.round(quantile(total.ttd,.5)*1000):null,p90:total.ttd.length?Math.round(quantile(total.ttd,.9)*1000):null},
  gunplay:Object.fromEntries(Object.entries(total.shots).map(([k,v])=>[k,{shots:v.shots,hitPct:pct(v.hits,v.shots),headshotPctOfHits:pct(v.headshots,v.hits)}])),
  stuckEpisodes:total.stuck,stuckSeconds:Math.round(total.stuckTime*10)/10,
  stuckWhere:Object.fromEntries(Object.entries(total.stuckWhere).sort((a,b)=>b[1]-a[1]).slice(0,8)),
  utility:Object.fromEntries(Object.entries(total.utility).map(([k,v])=>[k,{thrown:v.thrown,achievedPct:pct(v.achieved,v.judged),
    ...(v.landingError.length?{meanLandingError:mean(v.landingError)}:{}),
    ...(k==='smoke'?{meanLandingErrorByPurpose:Object.fromEntries(Object.entries(v.byPurpose).filter(([,p])=>p.landingError.length).map(([name,p])=>[name,mean(p.landingError)]))}:{}),
    ...(k==='flash'?{enemiesBlinded:v.enemiesBlinded,enemiesBlindedPerFlash:v.judged?Math.round(v.enemiesBlinded/v.judged*100)/100:null,teamFlashPct:pct(v.teamFlashes,v.judged),noEffectPct:pct(v.noEffect,v.judged)}:{}),
    byPurpose:Object.fromEntries(Object.entries(v.byPurpose).sort((a,b)=>b[1].n-a[1].n).map(([p,r])=>[p,`${r.ok}/${r.n}`]))}])),
  stepMs:{p50:quantile(total.stepMs,.5),p99:quantile(total.stepMs,.99),max:quantile(total.stepMs,1)},
  liveStepMs:{p50:quantile(total.liveStepMs,.5),p99:quantile(total.liveStepMs,.99),p999:quantile(total.liveStepMs,.999),max:quantile(total.liveStepMs,1),over33:total.liveStepMs.filter(v=>v>33).length},
  wallSeconds:Math.round(total.wallSeconds),
};
console.log(JSON.stringify(summary,null,1));
const output=arg('output','');if(output)writeFileSync(output,JSON.stringify({node:process.version,summary},null,1));
