import type { FpsPoint } from './fpsSpatialWorld.ts';
import { generatedTacticalProfile } from './fpsLiveMapCandidates.ts';
import type { FpsPrimaryRole } from './fpsIdentity.ts';
import type { LiveIntelBelief } from './fpsLiveIntel.ts';
import { distance, FONTESSA_MAP_RUNTIME } from './fpsLiveMap.ts';
import type { LiveMapRuntime } from './fpsLiveMapTypes.ts';
import { discoverSiteCorridors, LIVE_PLANT_RULES, type LiveRoutePlan } from './fpsLivePlanning.ts';
import { LIVE_RUN_SPEED } from './fpsLiveMovement.ts';
import { selectFpsEpisodeOption } from './fpsDecisionEpisode.ts';

export interface LivePlantThreat extends FpsPoint {blinded:number;reload:number;lastShot:number}
/** Continuous plant commitment vs. fight evaluation from lawful threats, support, concealment, and planter boldness. */
export function shouldCommitLivePlant(position:FpsPoint,threats:readonly LivePlantThreat[],now:number,remaining:number,channel:number,sinceDamage:number,supported:boolean,concealed:boolean,riskAppetite=.5):boolean {
  const dangerous=threats.filter(t=>t.blinded<.2&&t.reload<=0);
  const plantLeft=Math.max(0,LIVE_PLANT_RULES.seconds-channel);
  const finishing=channel>0&&remaining<plantLeft+1;
  const recentHitRisk=sinceDamage<.65?2.2*(1-sinceDamage/.65):0;
  const threatRisk=dangerous.reduce((max,t)=>{
    const d=distance(position,t);
    const activeShot=now-t.lastShot<.8?1.25:1;
    const prox=Math.max(0,1-d/24)*2.4*activeShot;
    return Math.max(max,prox);
  },0);
  const commitScore=.85+(finishing?2.4:0)+(supported?.75:0)+(concealed?.85:0)+(channel>0?channel/LIVE_PLANT_RULES.seconds*.65:0)+(riskAppetite-.5)*.9;
  const abortScore=recentHitRisk+threatRisk;
  return commitScore>=abortScore;
}

export interface LiveApproach {key:string;point:FpsPoint;purpose:'entry'|'control'|'flank'|'clear';watch?:FpsPoint;intent?:string;onwardMeters?:number}

export function selectLivePosition<T extends {score:number}>(candidates:readonly T[]):T|undefined {
  return candidates.reduce<T|undefined>((best,candidate)=>!best||candidate.score>best.score?candidate:best,undefined);
}
export interface LiveApproachPlanInput {
  behavior?:import('./fpsPlayerArchitecture.ts').FpsBehaviorPreferences;decision?:string;
  /** Held Gumbel seed of the caller's decision episode: the weighted choice stays put until the episode reopens. */
  episodeSeed?:number;
  /** The player's round-stable preference draw among tactically scored approaches: Gumbel values fixed per player,
   * round and phase, at a temperature that scales with decision-making. Evidence moves the scores, not the noise. */
  preference?:{seed:number;temperature:number};
  tendencies?:import('./fpsPlayerTendencies.ts').FpsTendencyValues;
  position:FpsPoint;role:FpsPrimaryRole;remaining:number;judgment:number;
  allies:readonly FpsPoint[];beliefs:readonly LiveIntelBelief[];
  stalledSeconds?:number;
  previous?:string;committed:boolean;visited:ReadonlySet<string>;execute:boolean;
  routeTo?:(point:FpsPoint)=>LiveRoutePlan;alliedGoals?:readonly FpsPoint[];
  objective?:FpsPoint;health?:number;entrySkill?:number;utilitySkill?:number;
  firepower?:number;
  /** Share of a duel won at a range against the believed enemy weapons (P5, calibrated shot model). */
  rangeAdvantage?:(range:number)=>number;
  phase?:'regroup'|'breach'|'retake';
  heatAt?:(point:FpsPoint)=>number;
  uncertaintyAt?:(point:FpsPoint)=>number;
  entryAheadDist?:number;
  sniperPriority?:number;
  tacticalScores?:ReadonlyMap<string,number>;
  forecastAt?:(point:FpsPoint,seconds:number)=>number;
  /** 0..1+: how well a teammate (seen, or known through comms) could trade or cover the player at a point. */
  supportAt?:(point:FpsPoint)=>number;
  /** The player's own past at a point this side (deaths lower it, won duels and finished tasks raise it), ±0.3. */
  experienceAt?:(point:FpsPoint)=>number;
  /** Agreement with the team's call at a point, such as a retake member's side of the site; added like experience. */
  continuityAt?:(point:FpsPoint)=>number;
  corridorSplitDrive?:number;
  groupedRush?:boolean;
  /** Recently used approach/corridor keys from prior rounds to encourage multi-vector execute creativity. */
  recentCorridors?:ReadonlySet<string>;
  /** 0..1 continuous Flooding drive (T site overwhelm on pick/utility/eco or CT counter-flood reclaim). */
  floodDrive?:number;
  /** 0..1 continuous Scaling drive (expanding connected front onto next uncleared frontier within tradeable spacing). */
  scalingDrive?:number;
}

/** Map affordances, not a sequence: each actor evaluates the reachable options, including map-derived corridors. */
export function liveAssaultApproaches(site:'A'|'B',from:FpsPoint,runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME,wide=false):LiveApproach[] {
  const positions=generatedTacticalProfile(runtime)[site];
  const extras=generatedTacticalProfile(runtime).assaultExtras(site,from).map(c=>({key:c.key,point:c.point,purpose:c.purpose}));
  const base:LiveApproach[]=[
    ...positions.entries.map((point,i)=>({key:`${site}:entry:${i}`,point,purpose:'entry' as const})).filter(c=>wide||c.point.z>=from.z+2),
    ...positions.holds.map((point,i)=>({key:`${site}:clear:${i}`,point,purpose:'clear' as const})),
    ...extras,
  ];
  const sitePos=runtime.definition.sites[site];
  const fromSite=distance(from,sitePos);
  for(const corr of discoverSiteCorridors(runtime,site)){
    if(base.some(b=>b.point.level===corr.point.level&&distance(b.point,corr.point)<3.5
      &&(!corr.key.includes(':gate:')||runtime.movementSegmentClear(b.point,corr.point))))continue;
    if(!wide&&fromSite<14&&distance(from,corr.point)>18)continue;
    base.push({key:corr.key,point:corr.point,purpose:corr.purpose,
      ...(corr.key.includes(':gate:')?{onwardMeters:corr.siteDistance}:{})});
  }
  return base;
}

export function liveRetakeApproaches(site:'A'|'B',bomb:FpsPoint,runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME,from?:FpsPoint):LiveApproach[] {
  const positions=generatedTacticalProfile(runtime)[site];
  const points=[...positions.holds,...positions.postPlant,
    ...positions.retakeExtras,
    ...Array.from({length:6},(_,i)=>({x:bomb.x+Math.sin(i*Math.PI/3)*7,z:bomb.z+Math.cos(i*Math.PI/3)*7,level:bomb.level}))];
  const direct:LiveApproach[]=points.filter((p,i)=>runtime.walkable(p)&&distance(p,bomb)>3&&distance(p,bomb)<19
    &&points.findIndex(q=>distance(p,q)<.5)===i
    &&runtime.sightline(p,bomb,runtime.terrain.groundHeight(p)+1.55,runtime.terrain.groundHeight(bomb)+.5))
    .map((point,i)=>({key:`retake:${site}:${i}`,point,purpose:'clear'}));
  // When still outside the immediate bomb sightline ring, also expose distinct map-derived pinch corridors
  // (sewer, Bakery, Oven Lane, Public Services, A Heaven/Town Hall, A Backsite, A Arcade) so retaking CTs
  // can pinch from multiple angles instead of funneling single-file through one entrance.
  if(!from||distance(from,bomb)>12){
    for(const corr of discoverSiteCorridors(runtime,site)){
      if(direct.some(d=>d.point.level===corr.point.level&&distance(d.point,corr.point)<4
        &&(!corr.key.includes(':gate:')||runtime.movementSegmentClear(d.point,corr.point))))continue;
      if(from&&distance(from,corr.point)<4.2)continue;
      direct.push({key:`retake:${corr.key}`,point:corr.point,purpose:corr.purpose==='entry'?'control':'flank',
        ...(corr.key.includes(':gate:')?{onwardMeters:corr.siteDistance}:{})});
    }
  }
  return direct;
}

/** A bounded local planner. No world opponents, secret orders or future outcomes are inputs. */
export function chooseLiveApproach(candidates:readonly LiveApproach[],context:LiveApproachPlanInput,random:()=>number):LiveApproach|undefined {
  const sectorOf=(pt:FpsPoint)=>{
    if(!context.objective)return -1;
    const b=Math.atan2(pt.x-context.objective.x,pt.z-context.objective.z);
    const s=((Math.floor(((b+Math.PI)/(Math.PI*2))*8)%8)+8)%8;
    return pt.level==='canal'?s+16:pt.level==='upper'?s+8:s;
  };
  const allySectors=new Map<number,number>();
  if(context.objective){
    for(const pt of [...context.allies,...(context.alliedGoals??[])]){
      if(distance(pt,context.objective)>32)continue;
      const s=sectorOf(pt);
      allySectors.set(s,(allySectors.get(s)??0)+1);
    }
  }
  const splitDrive=context.corridorSplitDrive??.5;
  const floodDrive=Math.max(0,Math.min(1,context.floodDrive??0));
  const scalingDrive=Math.max(0,Math.min(1,context.scalingDrive??0));
  const tacticalScores=context.tacticalScores;
  const dangerAt=(candidate:LiveApproach)=>context.beliefs.reduce((sum,b)=>sum+(distance(b,candidate.point)<b.radius+5?b.certainty:0),0)
    +(context.routeTo?.(candidate.point).exposure??0)*.06
    +(context.heatAt?.(candidate.point)??0)*.9;
  if(tacticalScores){
    const rows=candidates.flatMap(candidate=>{
      const base=tacticalScores.get(candidate.key);
      if(base===undefined)return [];
      const momentum=candidate.key===context.previous&&context.committed&&!context.visited.has(candidate.key)
        ? .9*Math.exp(-Math.max(0,context.stalledSeconds??0)/1.5) : 0;
      const sec=sectorOf(candidate.point);
      const sectorLoad=sec>=0?(allySectors.get(sec)??0):0;
      const isCorridor=candidate.key.includes(':corridor:')||candidate.purpose==='flank'||candidate.purpose==='control';
      // Even when tacticalScores are supplied (T default), preserve multi-vector pinch diversity, anti-repeat creativity, Scaling & Flooding.
      const multiLane=context.remaining>22&&!context.groupedRush&&floodDrive<.55;
      const satPen=multiLane&&sectorLoad>=2?-(sectorLoad-1)*(.45+splitDrive*.5):0;
      const pinchBonus=multiLane&&sectorLoad===0&&allySectors.size>0&&isCorridor?(.35+splitDrive*.65):0;
      const repeatPen=context.recentCorridors?.has(candidate.key)?-.42:0;
      const onwardSeconds = (candidate.onwardMeters ?? 0) / LIVE_RUN_SPEED;
      const approachSeconds = context.routeTo?.(candidate.point).seconds ?? distance(context.position, candidate.point) / LIVE_RUN_SPEED;
      const openGateValue = candidate.onwardMeters !== undefined && multiLane && sectorLoad === 0
        ? (.45 + splitDrive * .65) * Math.max(0, Math.min(1, (context.remaining - approachSeconds - onwardSeconds - 5) / 15))
          / (1 + Math.max(0, dangerAt(candidate))) : 0;
      const unc=context.uncertaintyAt?.(candidate.point)??0;
      const nearMate=context.allies.some(a=>{const d=distance(a,candidate.point);return d>=3.2&&d<=10.5;});
      const scaleTerm=scalingDrive>0&&unc>=.35&&unc<=.85&&nearMate?scalingDrive*.55:0;
      const floodTerm=floodDrive>0&&candidate.purpose==='entry'?floodDrive*.75:0;
      const nearAllies=context.allies.filter(a=>(a.level??'street')===(candidate.point.level??'street')&&distance(a,candidate.point)<4.5).length;
      const nearGoals=(context.alliedGoals??[]).filter(g=>(g.level??'street')===(candidate.point.level??'street')&&distance(g,candidate.point)<5.0).length;
      const closeCrowdPen=-(nearAllies*(floodDrive>.55?.45:1.05)+nearGoals*(floodDrive>.55?.55:1.35));
      return [{candidate,score:base+momentum+satPen+pinchBonus+repeatPen+scaleTerm+floodTerm+openGateValue+closeCrowdPen+(context.experienceAt?.(candidate.point)??0)+(context.continuityAt?.(candidate.point)??0)}];
    });
    // A preference draw among the scored plays (RM-P0-2): the same situation no longer yields the same route for every
    // player and round. The noise is fixed for the round, so only a change in the scores changes the play; re-drawing
    // on every evidence revision churned goals (ActorBrain Phase 1 measurement). Without one the best play is taken.
    const best=selectLivePosition(rows),preference=context.preference;
    if(!best||!preference)return best?.candidate;
    return selectFpsEpisodeOption(rows.filter(r=>r.score>=best.score-6*preference.temperature),r=>r.score-best.score,
      r=>r.candidate.key,preference.temperature,preference.seed)!.candidate;
  }
  const previous=context.committed?candidates.find(c=>c.key===context.previous&&!context.visited.has(c.key)):undefined;
  const legal=candidates.filter(c=>!context.routeTo||Number.isFinite(context.routeTo(c.point).distance));
  const available=legal.filter(c=>!context.visited.has(c.key));
  const unvisited=available.length?available:legal;
  const urgent=context.remaining<=20&&!context.objective;
  const direct=unvisited.filter(c=>c.purpose==='entry'||c.purpose==='clear');
  const choices=urgent&&direct.length?direct:unvisited;
  const feasible=choices.filter(c=>!context.routeTo||context.routeTo(c.point).seconds+(context.phase==='retake'?0:5)<context.remaining);
  const pool=feasible.length?feasible:context.phase==='retake'?[...choices].sort((a,b)=>(context.routeTo?.(a.point).seconds??distance(context.position,a.point))-(context.routeTo?.(b.point).seconds??distance(context.position,b.point))).slice(0,2):choices;
  if(!pool.length)return undefined;
  const retained=pool.find(c=>c.key===context.previous);
  const dangerChanged=retained&&context.beliefs.some(b=>b.age<3&&b.certainty>=.55)
    &&pool.some(c=>dangerAt(c)+.5<dangerAt(retained));
  const retainBonus=retained&&context.committed&&!dangerChanged&&(previous?true:false)?1.35:0;
  const clearAdvantage=context.objective&&context.rangeAdvantage?(()=>{
    const objective=context.objective!,advantage=context.rangeAdvantage!,memo=new Map<number,number>();
    const at=(range:number)=>{const key=Math.round(range);let v=memo.get(key);if(v===undefined){v=advantage(key);memo.set(key,v);}return v;};
    const ranges=pool.filter(c=>c.purpose==='clear').map(c=>at(distance(c.point,objective)));
    return ranges.length?{best:Math.max(...ranges),at}:undefined;
  })():undefined;
  const scored=pool.map(candidate=>{
    const detour=candidate.purpose==='control'||candidate.purpose==='flank';
    const isCorridor=candidate.key.includes(':corridor:');
    const isRetakePinch=context.phase==='retake'&&isCorridor;
    const roleValue=candidate.purpose==='flank'?(context.role==='lurker'?3:isRetakePinch?1.15:isCorridor?.65+splitDrive*.75:.1)
      :candidate.purpose==='control'?(['caller','sniper','support'].includes(context.role)?1.3:isRetakePinch?1.05:isCorridor?.55+splitDrive*.65:.1)
      :candidate.purpose==='entry'?(context.role==='entry'?(context.execute?1.8:2.1):context.role==='trade'?(context.execute?1.8:1.1):(!context.execute&&['support','caller'].includes(context.role)?.55:.8)):.4;
    const crowd=context.allies.filter(a=>distance(a,candidate.point)<(floodDrive>.55?3.0:5.0)).length;
    const reservations=context.alliedGoals?.filter(a=>distance(a,candidate.point)<(floodDrive>.55?3.0:5.0)).length??0;
    const sec=sectorOf(candidate.point);
    const sectorLoad=sec>=0?(allySectors.get(sec)??0):0;
    const multiLaneBudget=context.phase==='retake'?(context.remaining>=14?1:0):(context.remaining>22&&!context.groupedRush&&floodDrive<.65?1:0);
    // Keep a 2-man entry+trade pair together on a lane, while encouraging 3rd+ teammates and retaking CTs
    // to pinch through uncontested distinct corridors instead of single-file funneling.
    const corridorSaturation=multiLaneBudget&&sectorLoad>=2?-(sectorLoad-1)*(context.phase==='retake'?.82:.58+splitDrive*.65):0;
    const pinchCorridorBonus=multiLaneBudget&&sectorLoad===0&&allySectors.size>0&&(isCorridor||detour)
      ?(context.phase==='retake'?.88+splitDrive*.72:(context.role==='entry'?.18:.58+splitDrive*.88))
      :0;
    const repeatNoveltyPenalty=context.recentCorridors?.has(candidate.key)?-.48*(.5+splitDrive*.8):0;
    const unc=context.uncertaintyAt?.(candidate.point)??0;
    const tradeableSupport=context.allies.some(a=>{const d=distance(a,candidate.point);return d>=3.2&&d<=10.5;});
    // Scaling: reward taking the next uncleared frontier node within tradeable spacing of allies.
    const scalingBonus=scalingDrive>0&&unc>=.30&&unc<=.88&&tradeableSupport?scalingDrive*(.45+(candidate.purpose==='entry'||candidate.purpose==='control'?.25:.15)):0;
    // Flooding: when floodDrive is high, tighten wave onto direct site entry/clear lanes to overwhelm anchors together.
    const floodBonus=floodDrive>0&&(candidate.purpose==='entry'||candidate.purpose==='clear')?floodDrive*(1.05+(sectorLoad>=1&&sectorLoad<=3?.35:0)):0;
    const danger=dangerAt(candidate)+(context.forecastAt?.(candidate.point,(context.routeTo?.(candidate.point).seconds??0)+1)??0)*.42;
    const clearLaneValue=candidate.key.includes(':gate:') && multiLaneBudget && sectorLoad===0
      ? (.3+.55*splitDrive)/(1+Math.max(0,danger)) : 0;
    const gateTimeCost=candidate.onwardMeters===undefined?0:Math.max(0,
      (context.routeTo?.(candidate.point).seconds??distance(context.position,candidate.point)/LIVE_RUN_SPEED)
      +candidate.onwardMeters/LIVE_RUN_SPEED+5-context.remaining)*.3;
    const urgency=detour?(context.phase==='retake'?(context.remaining<14?5:0):(context.remaining<35?6:context.execute&&!isCorridor?.8:0)):0;
    const behavior=context.behavior,t=context.tendencies;
    const tUnit=(k:string)=>((t?.[k]??50)-50)/100;
    const tendencyBias=!t?0:candidate.purpose==='entry'?(tUnit('earlyAggression')+tUnit('spaceCreation')+tUnit('duelInitiative'))*.65
      :candidate.purpose==='flank'?(tUnit('lurkFlank')+tUnit('deepControl')+tUnit('opportunityExploitation')+tUnit('routeVariation'))*.65
      :candidate.purpose==='control'?(tUnit('mapControlInitiative')+tUnit('activeInformation')+tUnit('splitPreference'))*.65
      :(tUnit('playDiscipline')+tUnit('angleIsolation'))*.4;
    const preference=!behavior?0:candidate.purpose==='entry'?(behavior.initiative-.5)*1.2+(context.decision==='pressure'?.8:0):candidate.purpose==='flank'?(1-behavior.coordination)*.5+(context.decision==='improvise'?.8:0):candidate.purpose==='control'?(.5-behavior.initiative)*.6:behavior.deliberation*.2;
    const health=context.health??100,initiative=behavior?.initiative??.5;
    const capability=candidate.purpose==='entry'?(context.entrySkill??.5)*.7
      :candidate.purpose==='control'?(context.utilitySkill??.5)*.6:context.judgment*.3;
    const progress=context.objective?distance(candidate.point,context.objective)*(isRetakePinch?.035:.08):0;
    const distWeight=context.phase==='retake'&&multiLaneBudget?.085:.12;
    const risk=.5+context.judgment+(1-health/100)*1.4+(behavior?(1-initiative)*.7:0)+(1-(context.firepower??1))*.5+(t?(tUnit('exposureMinimization')-tUnit('economicRisk'))*.4:0);
    // P5: the duel share given up by clearing from this range instead of the best clearing range on offer.
    const rangeFit=context.objective&&clearAdvantage&&candidate.purpose==='clear'
      ?(clearAdvantage.best-clearAdvantage.at(distance(candidate.point,context.objective)))*(1+context.judgment):0;
    const reconBonus=!context.execute&&context.remaining>28
      ?unc*(context.role==='lurker'||context.role==='support'||context.role==='caller'||context.role==='anchor'?1.8:.85)*(t?.75+(t.activeInformation??50)/200:1)
      :0;
    const entryPacingPenalty=!context.execute&&floodDrive<.45&&context.role!=='entry'&&context.role!=='lurker'&&context.entryAheadDist!==undefined&&context.objective&&candidate.purpose==='entry'&&distance(candidate.point,context.objective)<context.entryAheadDist-2.5
      ?.85*(.4+(behavior?.coordination??.5)*.6):0;
    // Entering where a teammate can trade or cover is worth more to coordinated players; a short clock
    // leaves less room to wait for the right angle.
    const supportWeight=context.phase==='retake'?.45:context.phase==='breach'?.3:0;
    const supportValue=supportWeight&&context.supportAt
      ?supportWeight*context.supportAt(candidate.point)*(.6+.8*(behavior?.coordination??.5))*(.4+.6*Math.min(1,Math.max(0,(context.remaining-6)/12)))
      :0;
    const sniperPriorityBonus=context.role==='sniper'&&(context.sniperPriority??0)>.5&&(candidate.purpose==='control'||(candidate.purpose==='clear'&&(!context.objective||distance(candidate.point,context.objective)>=16)))
      ?(context.sniperPriority!-.5)*.9:0;
    return {candidate,score:roleValue+preference+tendencyBias+capability+corridorSaturation+pinchCorridorBonus+clearLaneValue+repeatNoveltyPenalty+scalingBonus+floodBonus
      -(context.routeTo?.(candidate.point).distance??distance(context.position,candidate.point))*distWeight-crowd*(floodDrive>.55?.75:1.5)-reservations*(floodDrive>.55?.4:.8)
      -danger*risk-urgency-progress-rangeFit-gateTimeCost+reconBonus-entryPacingPenalty+sniperPriorityBonus+supportValue+(candidate.key===context.previous?.4+retainBonus:0)
      +(context.experienceAt?.(candidate.point)??0)+(context.continuityAt?.(candidate.point)??0)};
  });
  scored.sort((a,b)=>b.score-a.score||a.candidate.key.localeCompare(b.candidate.key));
  // Seeded weighted variation among sensible options. Deliberate players vary
  // less, but no temperament is forced to follow an identical route each round.
  const spread=context.behavior?1.2+(1-context.behavior.deliberation)*1.4+(1-context.judgment)*.4:.15+(1-context.judgment)*.35;
  const plausible=scored.filter(c=>c.score>=scored[0].score-spread);
  const temperature=context.behavior?.deliberation===undefined ? .45 : .45+(1-context.behavior.deliberation)*.8;
  // Held episode draws use deterministic Gumbel hashing without consuming the RNG stream on every think.
  if(context.episodeSeed!==undefined)
    return selectFpsEpisodeOption(plausible,c=>c.score-scored[0].score,c=>c.candidate.key,temperature,context.episodeSeed)!.candidate;
  const weights=plausible.map(c=>Math.exp((c.score-scored[0].score)/temperature));
  const draw=random();
  let roll=draw*weights.reduce((sum,w)=>sum+w,0);
  return (plausible.find((_,i)=>(roll-=weights[i])<0)??plausible[plausible.length-1]).candidate;
}

export function canInvestigateLiveContact(from:FpsPoint,belief:LiveIntelBelief|undefined,remaining:number,lurker=false,traits?:{initiative?:number;hp?:number;infoReading?:number}):boolean {
  if(!belief)return false;
  const travel=distance(from,belief);
  const initiative=traits?.initiative??.5,hp=traits?.hp??100,infoReading=traits?.infoReading??.5;
  const freshness=Math.max(-1.4,1-belief.age/4.2);
  const clarity=Math.max(0,belief.certainty)*Math.max(0,1-belief.radius/10);
  const rangeLimit=lurker?18:12;
  const rangeFit=Math.max(-2,1-travel/Math.max(4,rangeLimit));
  const clockMargin=remaining-(travel/1.65+20);
  const clockFit=clockMargin<0?Math.max(-2.4,clockMargin*.8-1.1):Math.min(1,clockMargin/12);
  const hpFactor=Math.max(0,Math.min(1,hp/100));
  const score=freshness*1.1+clarity*.9+rangeFit*1.0+clockFit*.95+(initiative-.5)*.95+(infoReading-.5)*.5-(1-hpFactor)*.65;
  return score>1.35;
}

export function shouldFakeLiveDefuse(remaining:number,kit:boolean,covered:boolean,beliefs:readonly LiveIntelBelief[],position:FpsPoint,fakeDefuseTendency=50):boolean {
  const defuseSec=kit?5:10;
  const slack=remaining-(defuseSec+2.5);
  if(slack<=0)return false;
  const nearbyThreat=beliefs.reduce((best,b)=>{
    const fresh=Math.max(0,1-b.age/4.5);
    const prox=Math.max(0,1-distance(position,b)/22);
    return Math.max(best,fresh*prox*b.certainty);
  },0);
  if(nearbyThreat<=0)return false;
  const tendency=(fakeDefuseTendency-50)/100;
  const fakeScore=nearbyThreat*2.2+Math.min(1.4,slack/4)+tendency*1.1-(covered?2.2:0);
  const stickScore=1.25+Math.max(0,(3.5-slack)*.65)+(covered?1.2:0);
  return fakeScore>stickScore;
}

export interface LiveSmokeVolume extends FpsPoint {id?:number;y:number;radius:number;expires:number;startedAt?:number;disturbance?:number}
export interface LiveSmokeCloudLobe {x:number;y:number;z:number;scaleX:number;scaleY:number;scaleZ:number}
/** The smoke floor sits this far below `smoke.y`; both sight tests and the renderer clip the cloud there. */
export const LIVE_SMOKE_FLOOR_DROP=1.42;
/**
 * How far the cloud body sits below `smoke.y`. `smoke.y` is the full-size centre, but the radius grows from
 * zero while the smoke blooms, shrinks while it dissipates and is cut by HE; anchored there, a small cloud hung
 * at chest height like a floating cotton ball. Its lowest lobes reach about 0.46r below the body, so a cloud
 * under ~3 m radius rests on its floor instead. Zero at full size, so a bloomed smoke is unchanged.
 */
export function liveSmokeSettle(radius:number):number {return Math.min(0,radius*.46+.02-LIVE_SMOKE_FLOOR_DROP);}
const smokeLobeCache=new Map<string,LiveSmokeCloudLobe[]>();
/** The viewer renders these exact ellipsoids; AI sight tests the same animated volume. */
export function liveSmokeCloudLobes(smoke:LiveSmokeVolume,now:number):LiveSmokeCloudLobe[] {
  const key=`${smoke.id??0}:${smoke.radius}:${now}`,cached=smokeLobeCache.get(key);
  if(cached)return cached;
  const result:LiveSmokeCloudLobe[]=[],settle=liveSmokeSettle(smoke.radius);
  for(let i=0;i<15;i++){
    const phase=((smoke.id??0)*2.399+i*4.17)%(Math.PI*2),angle=phase+now*.045;
    const wobble=Math.sin(now*.28+phase);
    if(i===0){
      const width=smoke.radius*1.35;
      result.push({
        x:Math.sin(now*.37+phase)*smoke.radius*.025,
        y:settle+smoke.radius*.02+wobble*smoke.radius*.01,
        z:Math.cos(now*.31+phase)*smoke.radius*.025,
        scaleX:width,scaleY:Math.min(3.65,smoke.radius*.94),scaleZ:width,
      });
    }else if(i<=8){
      // Grounded lower skirt & mid-body billows so the smoke sits flush on stone/earth.
      const spread=.28+(i%4)*.045,width=smoke.radius*(.94+(i%3)*.045);
      result.push({
        x:Math.cos(angle)*smoke.radius*spread+Math.sin(now*.37+phase)*smoke.radius*.022,
        y:settle-smoke.radius*.06+(i%3)*smoke.radius*.035+wobble*smoke.radius*.012,
        z:Math.sin(angle)*smoke.radius*spread+Math.cos(now*.31+phase)*smoke.radius*.022,
        scaleX:width,scaleY:Math.min(3.25,smoke.radius*(.78+(i%3)*.04)),scaleZ:width,
      });
    }else{
      // Upper crown billows give a natural three-dimensional silhouette and block steep highground angles.
      const spread=.20+(i%3)*.05,width=smoke.radius*(.88+(i%2)*.05);
      result.push({
        x:Math.cos(angle)*smoke.radius*spread+Math.sin(now*.37+phase)*smoke.radius*.022,
        y:settle+smoke.radius*(.04+(i%3)*.03)+wobble*smoke.radius*.012,
        z:Math.sin(angle)*smoke.radius*spread+Math.cos(now*.31+phase)*smoke.radius*.022,
        scaleX:width,scaleY:Math.min(3.65,smoke.radius*(.92+(i%2)*.04)),scaleZ:width,
      });
    }
  }
  smokeLobeCache.set(key,result);if(smokeLobeCache.size>64)smokeLobeCache.delete(smokeLobeCache.keys().next().value!);
  return result;
}
function segmentSmokeLobeContribution(from:FpsPoint,to:FpsPoint,fromY:number,toY:number,smoke:LiveSmokeVolume,lobe:LiveSmokeCloudLobe):{chord:number;optical:number} {
  const floorY=smoke.y-LIVE_SMOKE_FLOOR_DROP,dyWorld=toY-fromY;
  let minT=0,maxT=1;
  if(Math.abs(dyWorld)<1e-6){
    if(fromY<floorY)return {chord:0,optical:0};
  }else{
    const tFloor=(floorY-fromY)/dyWorld;
    if(dyWorld>0)minT=Math.max(0,tFloor);
    else maxT=Math.min(1,tFloor);
  }
  if(minT>=maxT)return {chord:0,optical:0};
  const rx=Math.max(.001,lobe.scaleX*.5),ry=Math.max(.001,lobe.scaleY*.5),rz=Math.max(.001,lobe.scaleZ*.5);
  const ox=(from.x-smoke.x-lobe.x)/rx,oy=(fromY-smoke.y-lobe.y)/ry,oz=(from.z-smoke.z-lobe.z)/rz;
  const dx=(to.x-from.x)/rx,dy=dyWorld/ry,dz=(to.z-from.z)/rz;
  const a=dx*dx+dy*dy+dz*dz,c=ox*ox+oy*oy+oz*oz-1;
  if(a<1e-12)return c<=0?{chord:1,optical:1}:{chord:0,optical:0};
  const b=2*(ox*dx+oy*dy+oz*dz),discriminant=b*b-4*a*c;
  if(discriminant<0)return {chord:0,optical:0};
  const root=Math.sqrt(discriminant),entry=Math.max(minT,(-b-root)/(2*a)),exit=Math.min(maxT,(-b+root)/(2*a));
  if(exit<=entry)return {chord:0,optical:0};
  const chord=(exit-entry)*Math.hypot(to.x-from.x,dyWorld,to.z-from.z);
  const midT=.5*(entry+exit),mx=ox+dx*midT,my=oy+dy*midT,mz=oz+dz*midT;
  const r2=Math.min(1,mx*mx+my*my+mz*mz),radial=(1-r2)*(1-r2);
  return {chord,optical:chord*(.28+.72*radial)};
}
export function liveSmokeDepth(from:FpsPoint,to:FpsPoint,fromY:number,toY:number,smoke:LiveSmokeVolume,now=smoke.startedAt??0):number {
  if(smoke.expires<=now||smoke.radius<=.02)return 0;
  // Exact bounding-sphere reject before evaluating 15 animated ellipsoids.
  // Widest lobe center offset (0.415r + 0.022r) + half-width (0.5 * 1.35r = 0.675r) < 1.15r; 1.45r is safely conservative.
  const bound=smoke.radius*1.45,bodyY=smoke.y+liveSmokeSettle(smoke.radius);
  const sdx=to.x-from.x,sdy=toY-fromY,sdz=to.z-from.z;
  const segLenSq=sdx*sdx+sdy*sdy+sdz*sdz;
  const t=segLenSq>1e-12?Math.max(0,Math.min(1,((smoke.x-from.x)*sdx+(bodyY-fromY)*sdy+(smoke.z-from.z)*sdz)/segLenSq)):0;
  const cx=from.x+sdx*t-smoke.x,cy=fromY+sdy*t-bodyY,cz=from.z+sdz*t-smoke.z;
  if(cx*cx+cy*cy+cz*cz>bound*bound)return 0;
  const fade=Math.min(1,Math.max(0,(smoke.expires-now)/1.2));
  let opticalSum=0;
  for(const lobe of liveSmokeCloudLobes(smoke,now)){
    const part=segmentSmokeLobeContribution(from,to,fromY,toY,smoke,lobe);
    opticalSum+=part.optical;
  }
  // Base optical integral directly tracks shader opticalDepth without maxChord inflating thin wispy rim chords.
  return opticalSum*.52*fade;
}
/** Smoke blocks only the dense visible cloud volume matching Spectator alpha; wispy outer edges remain transparent. */
export function liveSmokeOccludes(from:FpsPoint,to:FpsPoint,fromY:number,toY:number,smoke:LiveSmokeVolume,now=smoke.startedAt??0):boolean {
  return liveSmokeDepth(from,to,fromY,toY,smoke,now)>.48;
}

/** Move briefly, then leave enough braking/aim time to shoot. A strafe is not a permanent state. */
export function liveCombatStrafe(now:number,moveUntil:number,settleUntil:number,canStrafe:boolean):'start'|'move'|'settle' {
  if(!canStrafe)return 'settle';
  if(now<moveUntil)return 'move';
  return now>=settleUntil?'start':'settle';
}
