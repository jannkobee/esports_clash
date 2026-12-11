// Q7 measurement (owner, 2026-12-11): what happens to a dead T's duty. Read-only; no engine change.
// Usage (from EsportsClash.Web): node <this> --seeds=11,22,33,44 --steps=40000
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from '/home/wskdev18/Projs/esports_clash/EsportsClash.Web/src/fps/fpsPlayerArchitecture.ts';
import {FpsLiveSimulation} from '/home/wskdev18/Projs/esports_clash/EsportsClash.Web/src/fps/fpsLiveSimulation.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from '/home/wskdev18/Projs/esports_clash/EsportsClash.Web/src/fps/fpsIdentity.ts';
import {generateFpsSkillProfile} from '/home/wskdev18/Projs/esports_clash/EsportsClash.Web/src/fps/fpsSkillProfile.ts';
const arg=(k,f)=>process.argv.find(v=>v.startsWith(`--${k}=`))?.split('=')[1]??f;
const seeds=arg('seeds','11').split(',').map(Number),steps=Number(arg('steps','40000'));
const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const out={rounds:0,tWins:0,tPlayerSeconds:0,tHandovers:0,deaths:{},covered2s:{},covered5s:{},neverCovered:{},coverDelay:{},orderChange5s:{},roundWonAfter:{}};
const inc=(o,k,n=1)=>{o[k]=(o[k]??0)+n;};
for(const seed of seeds){
  const cards=Array.from({length:10},(_,i)=>({id:`q7-${seed}-${i}`,name:`Operative ${i}`,stats:{rifling:70,sniping:70,entry:70,utility:70,positioning:70,shotcalling:70}}));
  const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},
    personality:FPS_IDENTITY_PERSONALITIES[(i*7+seed)%FPS_IDENTITY_PERSONALITIES.length],dna:generatePlayerDNA(p.id),roleSuitability:.6,familiarity:.5}])),
    teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};
  const profiles=Object.fromEntries(cards.map(p=>[p.id,generateFpsSkillProfile(p.id,seed,'2026-11-16T00:00:00.000Z')]));
  let pending=[],roundDeaths=[];
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,identity,{mapId:'fontessa',skillProfiles:profiles,onRoundComplete:x=>{
    out.rounds++;const tWon=x.winner===x.attackTeam;if(tWon)out.tWins++;
    for(const d of roundDeaths)if(tWon)inc(out.roundWonAfter,d);roundDeaths=[];
    for(const w of pending)if(!w.done){inc(out.neverCovered,w.duty);w.done=true;}pending=[];}});
  let lastEvent=0;const prevDuty=new Map();
  for(let i=0;i<steps;i++){
    const before=sim.phase;sim.step();sim.drainAudioCues();
    if(sim.phase==='finished')break;
    if(before!=='live'&&sim.phase==='live')prevDuty.clear();
    if(sim.phase!=='live')continue;
    for(const p of sim.actors){if(p.hp<=0||!p.attacking)continue;out.tPlayerSeconds+=1/30;const d=sim.duty(p),pr=prevDuty.get(p.id);if(pr&&pr!==d)out.tHandovers++;prevDuty.set(p.id,d);}
    for(const e of sim.events){
      if(e.id<=lastEvent)continue;lastEvent=e.id;
      if(e.kind!=='kill'||!e.targetId||/TEAMKILL|SELF/.test(e.text))continue;
      const v=sim.actors.find(a=>a.id===e.targetId);
      if(!v?.attacking||sim.bomb.status==='planted')continue;
      const duty=prevDuty.get(v.id);if(!duty)continue;
      const alive=sim.actors.filter(a=>a.team===v.team&&a.hp>0);if(!alive.length)continue;
      inc(out.deaths,duty);roundDeaths.push(duty);
      const order=sim.informationOrders[v.team];
      pending.push({duty,team:v.team,at:sim.time,done:false,c2:false,orderKey:`${order.mode}:${order.site??''}:${order.opportunityId??''}`,orderChecked:false});
    }
    for(const w of pending){
      if(w.done)continue;
      const dt=sim.time-w.at;
      if(!w.orderChecked&&dt>=5){w.orderChecked=true;const o=sim.informationOrders[w.team];if(`${o.mode}:${o.site??''}:${o.opportunityId??''}`!==w.orderKey)inc(out.orderChange5s,w.duty);}
      const holder=sim.actors.some(a=>a.team===w.team&&a.hp>0&&sim.duty(a)===w.duty);
      if(holder){if(dt<=2)inc(out.covered2s,w.duty);if(dt<=5)inc(out.covered5s,w.duty);(out.coverDelay[w.duty]??=[]).push(+dt.toFixed(2));w.done=true;}
      else if(dt>5&&!w.c5){w.c5=true;}
    }
  }
  for(const w of pending)if(!w.done)inc(out.neverCovered,w.duty);
}
const delays=Object.fromEntries(Object.entries(out.coverDelay).map(([k,a])=>{a.sort((x,y)=>x-y);return [k,{n:a.length,median:a[Math.floor(a.length/2)],p90:a[Math.floor(a.length*.9)]}];}));
console.log(JSON.stringify({raw:out,seeds,steps,rounds:out.rounds,tWinRate:+(out.tWins/Math.max(1,out.rounds)).toFixed(3),
  tHandoversPerPlayerMinute:+(out.tHandovers/(out.tPlayerSeconds/60)).toFixed(2),preplantTDeathsByDuty:out.deaths,
  dutyRetakenWithin2s:out.covered2s,dutyRetakenWithin5s:out.covered5s,dutyNeverRetaken:out.neverCovered,retakeDelay:delays,
  callerOrderChangedWithin5s:out.orderChange5s,tRoundWinsAfterLosingDuty:out.roundWonAfter},null,1));
