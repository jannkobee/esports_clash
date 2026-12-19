// Run from Web with node scripts/audit-utility-learning.mjs --seeds=101,202 --rounds=2 --mode=learn
import {seedFpsUtilityBrain} from '../src/fps/fpsUtilityBrainStorage.ts';
import {liveSmokeOccludes} from '../src/fps/fpsLiveBrain.ts';
import {FPS_T_POSITIONS,FPS_CT_POSITIONS} from '../src/fps/fpsPlayerArchitecture.ts';
import {FpsLiveSimulation} from '../src/fps/fpsLiveSimulation.ts';
import {FPS_IDENTITY_PERSONALITIES,generatePlayerDNA} from '../src/fps/fpsIdentity.ts';
import {generateFpsSkillProfile} from '../src/fps/fpsSkillProfile.ts';
const arg=(k,f)=>process.argv.find(v=>v.startsWith(`--${k}=`))?.split('=')[1]??f;
const mapId='fontessa',seeds=arg('seeds','11').split(',').map(Number),steps=Number(arg('steps','15000'));
const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
const rounds=Number(arg('rounds','2')), mode=arg('mode','learn');
for(const seed of seeds){
  const cards=Array.from({length:10},(_,i)=>({id:`u-${seed}-${i}`,name:`Op ${i}`,stats:{rifling:70,sniping:70,entry:70,utility:70,positioning:70,shotcalling:70}}));
  const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},personality:FPS_IDENTITY_PERSONALITIES[(i+seed)%FPS_IDENTITY_PERSONALITIES.length],dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5}])),teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};
  const profiles=Object.fromEntries(cards.map(p=>[p.id,generateFpsSkillProfile(p.id,seed,'2026-11-16T00:00:00.000Z')]));
  const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,identity,{mapId,skillProfiles:profiles,utilityLearning:{mode,model:seedFpsUtilityBrain()}});
  const results = new Map(), buys = new Set(), counts = new Set(), phases = new Set();
  let planningMs = 0, decisions = 0, views = 0, retained = 0;
  for (const method of ['useInformationUtility','usePostPlantUtility','useUtility','proposeUtilityPlay']) {
    const original = sim[method];
    sim[method] = function(...args) {
      const start = performance.now();
      try { return original.apply(this, args); }
      finally { planningMs += performance.now() - start; decisions++; }
    };
  }
  const release = sim.releaseUtilityPreparation;
  sim.releaseUtilityPreparation = function(p) {
    const n = this.grenades.length;
    release.call(this, p);
    if (n === this.grenades.length) return;
    const g = this.grenades.at(-1), t = this.throwPlans.get(g.id);
    if (!t) return;
    const cell = q => [Math.round(q.x / 4),Math.round(q.z / 4),q.level].join(',');
    results.set(g.id, {side:p.attacking?'T':'CT', target:cell(t.intended),
      trajectory:[cell(g),t.plan.style,t.plan.bank?.wallId].join('/'), site:this.site,
      alive:this.actors.filter(a=>a.team===p.team && a.hp>0).length});
  };
  const sampled = new Set();
  for (let i=0; i<steps && sim.round<=rounds && sim.phase!=='finished'; i++) {
    sim.step(); sim.drainAudioCues();
    if (sim.phase !== 'live' || i%6) continue;
    phases.add(sim.bomb.status==='planted'?'postplant':'preplant');
    for (const team of ['blue','red']) {
      buys.add(sim.teamBuys[team]?.mode);
      counts.add(sim.actors.filter(a=>a.team===team && a.hp>0).length);
    }
    for (const smoke of sim.smokes) {
      if (sampled.has(smoke.id) || sim.time-smoke.startedAt<2) continue;
      sampled.add(smoke.id);
      const owner=sim.utilityPurposeLog().find(e=>e.grenadeId===smoke.id);
      for (const a of sim.actors) {
        const q=a.watchPoint;
        if (a.team!==owner?.team || a.hp<=0 || !q || !sim.map.terrain.levelAllowed(q) ||
            Math.hypot(a.x-smoke.x,a.z-smoke.z)>24) continue;
        const eye=a.jumpY+(a.crouch?1.08:1.6), y=sim.map.terrain.groundHeight(q)+1.6;
        if (!sim.map.sightline(a,q,eye,y)) continue;
        views++;
        if (!liveSmokeOccludes(a,q,eye,y,smoke,sim.time)) retained++;
      }
    }
  }
  if (sim.round<=rounds && sim.phase!=='finished') throw Error('Incomplete round, increase --steps');
  const groups={}, totals={throws:0,useful:0,protected:0,delayed:0,flashFollow:0,allyBlind:0,allyDamage:0};
  for (const e of sim.utilityPurposeLog()) {
    const row=results.get(e.grenadeId), o=e.outcome;
    if (!row || !o) continue;
    const key=[row.side,row.site,e.intent.phase,e.intent.primary].join('/');
    const group=groups[key]??={effects:[],trajectories:[],useful:[]};
    const effect=e.intent.grenade+'@'+row.target;
    if (!group.effects.includes(effect)) group.effects.push(effect);
    const path=effect+'@'+row.trajectory;
    if (!group.trajectories.includes(path)) group.trajectories.push(path);
    if (o.achieved && !group.useful.includes(effect)) group.useful.push(effect);
    totals.throws++; totals.useful+=Number(o.achieved);
    totals.protected+=o.smokeGrade?.teammatesProtected??0;
    totals.delayed+=o.smokeGrade?.enemiesDelayed??0;
    totals.flashFollow+=Number(!!o.teammateUsedOpening);
    totals.allyBlind+=o.alliesBlinded??0; totals.allyDamage+=o.allyDamage??0;
  }
  console.log(JSON.stringify({seed,mode,rounds,buys:[...buys],counts:[...counts],phases:[...phases],
    totals,views,retained,decisions,planningMs:Math.round(planningMs),groups}));
}
