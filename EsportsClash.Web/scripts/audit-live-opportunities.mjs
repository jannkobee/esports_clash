// Headless diagnostics only. Usage from EsportsClash.Web
// node --experimental-strip-types scripts/audit-live-opportunities.mjs --map=fontessa --seeds=101,202 --rounds=6 --output=.tmp/opportunities.json [--fixed-tactics]
import {writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {FpsLiveSimulation} from '../src/fps/fpsLiveSimulation.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from '../src/fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from '../src/fps/fpsIdentity.ts';
import {generateFpsSkillProfile} from '../src/fps/fpsSkillProfile.ts';
import {LIVE_RUN_SPEED} from '../src/fps/fpsLiveMovement.ts';

const argument=(name,fallback)=>process.argv.find(value=>value.startsWith(`--${name}=`))?.slice(name.length+3)??fallback;
const mapId=argument('map','fontessa');
const seeds=argument('seeds','101,202').split(',').map(Number);
const roundsWanted=Number(argument('rounds','6'));
const maxSteps=Number(argument('max-steps','90000'));
const output=argument('output','');
if(!seeds.length||seeds.some(seed=>!Number.isInteger(seed))||!Number.isInteger(roundsWanted)||roundsWanted<1||!Number.isInteger(maxSteps)||maxSteps<1)throw Error('Use integer seeds and positive integer round/step limits');
const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const add=(record,key,count=1)=>{record[key]=(record[key]??0)+count;};
const mean=values=>values.length?Number((values.reduce((a,b)=>a+b,0)/values.length).toFixed(3)):null;
const percentile=(values,quantile)=>values.length?[...values].sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*quantile))]:null;
const observations=[];

for(const seed of seeds){
  const cards=Array.from({length:10},(_,i)=>({id:`pa-${seed}-${i}`,name:`Operative ${i}`,stats:{rifling:70,sniping:70,entry:70,utility:70,positioning:70,shotcalling:70}}));
  const players=Object.fromEntries(cards.map((card,i)=>[card.id,{
    id:card.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},
    personality:FPS_IDENTITY_PERSONALITIES[(i+seed)%FPS_IDENTITY_PERSONALITIES.length],dna:generatePlayerDNA(card.id),
    intensity:.6,roleSuitability:.6,familiarity:.5,
  }]));
  const identity={players,teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};
  const profiles=Object.fromEntries(cards.map(card=>[card.id,generateFpsSkillProfile(card.id,seed,'2026-11-16T00:00:00.000Z')]));
  const rounds=[];
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,identity,{mapId,skillProfiles:profiles,onRoundComplete:round=>rounds.push(round),diagnostics:{fixedTactics:process.argv.includes('--fixed-tactics')}});
  const report={seed,mapId,rounds:0,completedRequestedRounds:false,tWins:0,plants:0,defuses:0,
    orders:{T:{},CT:{}},executePhases:{},orderInterruptions:0,arrivalSamples:0,arrivals:0,
    travelSeconds:[],arrivalSeconds:[],coordinationSeconds:[],stuckSamples:0,idleMovementSamples:0,
    lurkerSamples:0,offSiteLurkerGoals:0,ctFlankSamples:0,trades:{T:0,CT:0},deaths:{T:0,CT:0},
    utility:{},recentOrders:[],stepMilliseconds:[],opportunities:null};
  const orderKeys=new Map(),pendingArrivals=new Map(),deaths=[];
  let previousEvent=0;
  const started=performance.now();
  for(let step=0;step<maxSteps&&sim.phase!=='finished'&&rounds.length<roundsWanted;step++){
    const beforePhase=sim.phase;
    const stepStarted=performance.now();
    sim.step();sim.drainAudioCues();
    report.stepMilliseconds.push(performance.now()-stepStarted);
    for(const event of sim.events){
      if(event.id<=previousEvent)continue;
      previousEvent=event.id;
      if(event.kind!=='kill'||!event.actorId||!event.targetId||beforePhase!=='live')continue;
      const victim=sim.actors.find(actor=>actor.id===event.targetId);
      const killer=sim.actors.find(actor=>actor.id===event.actorId);
      if(!victim||killer?.team===victim.team)continue;
      const side=victim.attacking?'T':'CT';
      add(report.deaths,side);
      for(const death of deaths)if(!death.traded&&death.killer===event.targetId&&sim.time-death.at<=3){death.traded=true;add(report.trades,death.side);}
      deaths.push({killer:event.actorId,side,at:sim.time,traded:false});
    }
    while(deaths.length&&sim.time-deaths[0].at>3)deaths.shift();
    if(sim.phase!=='live'){pendingArrivals.clear();orderKeys.clear();continue;}
    for(const team of ['blue','red']){
      const order=sim.informationOrders[team];
      if(!order||order.until<=sim.time)continue;
      const side=team===sim.attackTeam?'T':'CT';
      const key=`${sim.round}:${order.issuedAt??0}:${order.mode}:${order.site??''}:${order.executePhase??''}`;
      if(orderKeys.get(team)!==key){
        const previous=orderKeys.get(team);
        if(previous&&previous.split(':')[2]!==order.mode)report.orderInterruptions++;
        orderKeys.set(team,key);
        add(report.orders[side],order.mode);
        if(order.executePhase)add(report.executePhases,order.executePhase);
        if(report.recentOrders.length===32)report.recentOrders.shift();
        report.recentOrders.push({round:sim.round,at:Number(sim.liveElapsed.toFixed(2)),side,mode:order.mode,phase:order.executePhase,site:order.site,reason:order.reason});
        const delay=Math.max(0,(order.readyAt??sim.time)-sim.time);
        report.coordinationSeconds.push(delay);
        const target=order.point??(order.site?sim.map.definition.sites[order.site]:undefined);
        if(target)for(const id of order.responders??[]){
          const actor=sim.actors.find(candidate=>candidate.id===id&&candidate.hp>0);
          if(!actor)continue;
          const route=sim.map.pathLength(actor,target);
          if(!Number.isFinite(route))continue;
          report.travelSeconds.push(route/LIVE_RUN_SPEED);
          report.arrivalSamples++;
          pendingArrivals.set(`${team}:${id}`,{id,target:{...target},started:sim.time,until:order.until});
        }
      }
    }
    if(step%15!==0)continue;
    for(const [key,arrival] of pendingArrivals){
      const actor=sim.actors.find(candidate=>candidate.id===arrival.id&&candidate.hp>0);
      if(!actor||sim.time>arrival.until){pendingArrivals.delete(key);continue;}
      if(distance(actor,arrival.target)<5){report.arrivals++;report.arrivalSeconds.push(sim.time-arrival.started);pendingArrivals.delete(key);}
    }
    for(const actor of sim.actors){
      if(actor.hp<=0)continue;
      if(actor.stuckFor>=1.5)report.stuckSamples++;
      if(actor.goal&&distance(actor,actor.goal)>3&&actor.speed<.12&&!actor.target&&!actor.channel&&!actor.reload&&!actor.utilityPreparation)report.idleMovementSamples++;
      if(actor.attacking&&sim.duty(actor)==='lurker'){
        report.lurkerSamples++;
        if(actor.goal&&sim.map.intelArea(actor.goal)!==sim.site)report.offSiteLurkerGoals++;
      }
      if(!actor.attacking&&actor.territoryTask?.role==='deep_flank')report.ctFlankSamples++;
    }
  }
  report.wallSeconds=Number(((performance.now()-started)/1000).toFixed(2));
  report.rounds=rounds.length;
  report.completedRequestedRounds=rounds.length>=roundsWanted;
  for(const round of rounds){
    if(round.winner===round.attackTeam)report.tWins++;
    if(round.planted)report.plants++;
    if(round.reason==='Device defused')report.defuses++;
  }
  for(const entry of sim.utilityPurposeLog()){
    const key=`${entry.intent.grenade}:${entry.intent.primary}`;
    const utility=report.utility[key]??={attempts:0,judged:0,achieved:0,teamFlashes:0};
    utility.attempts++;
    if(entry.outcome){utility.judged++;utility.achieved+=Number(entry.outcome.achieved);utility.teamFlashes+=entry.outcome.alliesBlinded??0;}
  }
  report.opportunities=sim.tacticalOpportunityDiagnostics?.()??null;
  report.travelSeconds={mean:mean(report.travelSeconds),samples:report.travelSeconds.length};
  report.arrivalSeconds={mean:mean(report.arrivalSeconds),samples:report.arrivalSeconds.length};
  report.coordinationSeconds={mean:mean(report.coordinationSeconds),samples:report.coordinationSeconds.length};
  report.stepMilliseconds={mean:mean(report.stepMilliseconds),p99:percentile(report.stepMilliseconds,.99)};
  observations.push(report);
}

const result={mapId,seeds,roundsWanted,samplingSeconds:.5,notes:[
  'Off-site samples count chosen goals, rather than completed lurks.',
  'Order interruptions count changes of mode, including normal transitions.',
  `Arrival estimates use static route distance at ${LIVE_RUN_SPEED} m/s and exclude combat delays.`,
  'Idle movement samples can include intentional coordination waits.',
  'Short samples end before side swaps and cannot establish competitive balance.',
],observations};
const json=JSON.stringify(result,null,2);
if(output)writeFileSync(output,json+'\n');
console.log(json);
