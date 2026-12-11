// Headless diagnostics only: where and why attackers stand still outside fights, and how long a round waits
// between the first T reaching the called site's approach and the release, plant or round end.
// Samples every living T twice a second (not fighting, not channelling, before the plant); groups still
// samples by intent/action and by the team order. Usage (from EsportsClash.Web):
//   node --experimental-strip-types scripts/trace-live-loitering.mjs <map> <opp|fixed> <seeds> <rounds>
//   node --experimental-strip-types scripts/trace-live-loitering.mjs fontessa opp 101,202 8
import {FpsLiveSimulation} from '../src/fps/fpsLiveSimulation.ts';
import {generatedTacticalProfile} from '../src/fps/fpsLiveMapCandidates.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from '../src/fps/fpsPlayerArchitecture.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from '../src/fps/fpsIdentity.ts';
import {generateFpsSkillProfile} from '../src/fps/fpsSkillProfile.ts';
const [mapId='fontessa',arm='opp',seedsArg='101,202',roundsArg='8']=process.argv.slice(2);
const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const still={},stillByOrder={},rounds=[];let samples=0,stillSamples=0;
for(const seed of seedsArg.split(',').map(Number)){
  const cards=Array.from({length:10},(_,i)=>({id:`pa-${seed}-${i}`,name:`Operative ${i}`,stats:{rifling:70,sniping:70,entry:70,utility:70,positioning:70,shotcalling:70}}));
  const players=Object.fromEntries(cards.map((card,i)=>[card.id,{id:card.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},personality:FPS_IDENTITY_PERSONALITIES[(i+seed)%FPS_IDENTITY_PERSONALITIES.length],dna:generatePlayerDNA(card.id),intensity:.6,roleSuitability:.6,familiarity:.5}]));
  const profiles=Object.fromEntries(cards.map(card=>[card.id,generateFpsSkillProfile(card.id,seed,'2026-11-16T00:00:00.000Z')]));
  const done=[];
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,{players,teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}},{mapId,skillProfiles:profiles,diagnostics:{fixedTactics:arm==='fixed'},onRoundComplete:r=>done.push(r)});
  let cur=null,lastSample=-1;
  for(let step=0;step<120000&&done.length<Number(roundsArg)&&sim.phase!=='finished';step++){
    sim.step();sim.drainAudioCues();
    if(sim.phase!=='live'){if(cur){rounds.push(cur);cur=null;}continue;}
    if(!cur)cur={seed,round:sim.round,firstNear:null,release:null,plant:null,end:null};
    const ts=sim.actors.filter(a=>a.attacking&&a.hp>0);
    const site=sim.map.definition.sites[sim.site],tac=generatedTacticalProfile(sim.map)[sim.site];
    const near=a=>d(a,site)<30||tac.entries.some(e=>d(a,e)<10);
    if(cur.firstNear===null&&ts.some(near))cur.firstNear=sim.liveElapsed;
    const o=sim.informationOrders[sim.attackTeam];
    if(cur.release===null&&o.mode==='execute'&&o.executePhase==='breach')cur.release=sim.liveElapsed;
    if(cur.plant===null&&sim.bomb.status==='planted')cur.plant=sim.liveElapsed;
    cur.end=sim.liveElapsed;
    if(sim.time-lastSample<.5)continue;lastSample=sim.time;
    if(sim.bomb.status==='planted')continue;
    for(const a of ts){
      if(a.target||sim.time-a.lastShot<1||sim.time-a.damageAt<1||a.channel>0)continue;
      samples++;
      if(a.speed>.3)continue;
      stillSamples++;
      const key=`${(a.intent??'-').replace(/[0-9.]+/g,'#').slice(0,70)} | ${a.action??'-'}`;
      still[key]=(still[key]??0)+.5;
      const ok=`${o.mode}${o.executePhase?':'+o.executePhase:''}${o.opportunityId?' ['+o.opportunityId+']':''}${near(a)?' near':' far'}`;
      stillByOrder[ok]=(stillByOrder[ok]??0)+.5;
    }
  }
}
const top=(m,n)=>Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>`${v.toFixed(0).padStart(5)}s ${k}`).join('\n');
console.log(`== ${mapId} ${arm}: T still ${stillSamples}/${samples} samples (${(stillSamples/samples*100).toFixed(1)}%)`);
console.log('-- still by intent/action\n'+top(still,18));
console.log('-- still by order\n'+top(stillByOrder,12));
const gaps=rounds.filter(r=>r.firstNear!==null).map(r=>({...r,wait:(r.release??r.plant??r.end)-r.firstNear}));
console.log('-- rounds: firstNear -> release/plant/end');
for(const r of gaps)console.log(`s${r.seed} r${r.round} near@${r.firstNear?.toFixed(0)} release@${r.release?.toFixed(0)??'-'} plant@${r.plant?.toFixed(0)??'-'} end@${r.end.toFixed(0)} wait ${r.wait.toFixed(0)}s`);
console.log('mean wait',(gaps.reduce((s,r)=>s+r.wait,0)/gaps.length).toFixed(1));
