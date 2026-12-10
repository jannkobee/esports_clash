import { nearbyCoverGap, livePositionDanger } from './fpsLivePositionDanger.ts';
import {LIVE_C4_RULES} from './fpsLiveBomb.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { LiveIntelBelief } from './fpsLiveIntel.ts';
import { liveSmokeOccludes, type LiveSmokeVolume } from './fpsLiveBrain.ts';
import { distance, FONTESSA_MAP_RUNTIME, LIVE_FPS_MAP, LIVE_TACTICAL } from './fpsLiveMap.ts';
import type { LiveMapRuntime, LiveRouteExposure } from './fpsLiveMapTypes.ts';
import { LIVE_RUN_SPEED } from './fpsLiveMovement.ts';

export interface LiveRoutePlan {
  path:FpsPoint[];distance:number;seconds:number;exposure:number;
}

export const LIVE_PLANT_RULES=Object.freeze({radius:3.5,seconds:3.2});
export type LivePlantSite='A'|'B';
export function livePlantSite(point:FpsPoint,runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME):LivePlantSite|undefined {
  return (['A','B'] as const).find(site=>distance(point,runtime.definition.sites[site])<(runtime.definition.siteRadii?.[site]??LIVE_PLANT_RULES.radius));
}

export interface LivePlantPlan {site:LivePlantSite;point:FpsPoint;route:LiveRoutePlan;seconds:number;style:string}
const plantChoices={
 A:[{x:-23,z:18.1,style:'for main'},{x:-20.1,z:21,style:'for middle'},{x:-23,z:23.9,style:'for guard street'},{x:-24.8,z:20,style:'safe civic cover'}],
 B:[{x:23,z:18.1,style:'for main'},{x:20.1,z:21,style:'for catwalk'},{x:23,z:23.9,style:'for guard street'},{x:25.9,z:21,style:'for gallery'}]
};
/** Choose an actual open plant and its defensible direction using only personal evidence. */
export function planLivePlant(from:FpsPoint,site:LivePlantSite,beliefs:readonly LiveIntelBelief[]=[],previous?:FpsPoint,coverage:readonly FpsPoint[]=[],runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME,routePlanner?:(point:FpsPoint)=>LiveRoutePlan,openStyleBias=0):LivePlantPlan|undefined {
 const siteChoices=runtime.definition.tactical[site].plantChoices.length?runtime.definition.tactical[site].plantChoices:plantChoices[site];
 const routeTo=routePlanner??createLiveRoutePlanner(from,beliefs,0,undefined,runtime),valid=(p:FpsPoint)=>livePlantSite(p,runtime)===site&&runtime.walkable(p);
 const saved=previous&&valid(previous)?siteChoices.find(p=>distance(p,previous)<.2):undefined;
 const choices=saved?[saved]:siteChoices.filter(valid);
 const plans=choices.map(point=>({site,point:{x:point.x,z:point.z},style:point.style,route:routeTo(point)})).filter(p=>Number.isFinite(p.route.seconds));
 const openPreferred=coverage.length>=2&&!beliefs.some(b=>b.age<3.5&&b.certainty>.65&&distance(b,runtime.definition.sites[site])<18);
 const score=(p:typeof plans[number])=>{
  const alliesCovering=coverage.filter(a=>distance(a,p.point)<22&&runtime.sightline(a,p.point)).length;
  const exposedScore=beliefs.reduce((sum,b)=>sum+(b.age<6&&runtime.sightline(b,p.point)?b.certainty*11:0),0);
  const isOpenSpot=p.style.includes('main')||p.style.includes('middle')||p.style.includes('catwalk');
  const styleBias=(openPreferred?(isOpenSpot?-1.6:1.1):(isOpenSpot?2.4:-1.8))+(isOpenSpot?-openStyleBias:openStyleBias);
  return p.route.distance*.65+p.route.exposure*.28-alliesCovering*1.7+exposedScore+styleBias;
 };
 plans.sort((a,b)=>score(a)-score(b)||a.style.localeCompare(b.style));
 const best=plans[0];return best?{...best,seconds:best.route.seconds+LIVE_PLANT_RULES.seconds}:undefined;
}
/** Minimum distance from the device for a post-plant hold (metres). */
export const LIVE_POST_PLANT_OFF_DEVICE=3.5;
export function planLivePostPlant(from:FpsPoint,site:LivePlantSite,bomb:FpsPoint,slot:number,beliefs:readonly LiveIntelBelief[],occupied:readonly FpsPoint[],quality:number,cheeky=false,runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME,routePlanner?:(point:FpsPoint)=>LiveRoutePlan,recentDeathPoints:readonly FpsPoint[]=[]):{point:FpsPoint;watch:FpsPoint;reason:string} {
 const entrances=runtime.definition.tactical[site].retakeEntrances;
 const evidence=beliefs.filter(b=>b.age<8&&b.certainty>.4);
 const pressure=entrances.map((p,i)=>({p,i,w:evidence.reduce((n,b)=>n+b.certainty*Math.max(0,1-distance(b,p)/24),0)})).sort((a,b)=>b.w-a.w||a.i-b.i);
 // Every lane has a cover player before extra players reinforce the evidence-led lane.
 let watch=slot<3&&entrances.length?entrances[(pressure[0].i+slot)%entrances.length]:(pressure[0]?.p??runtime.definition.sites[site]);
 const extras=runtime.definition.tactical[site].postPlantCheeky;
 // Standing on the device is not a post-plant position: the planter's own spot (zero travel, perfect
 // view of the bomb) would otherwise always win and the planter would never leave it.
 // Include complementary off-angles when a standard post-plant spot was recently died in.
 const adaptOffAngle=cheeky||recentDeathPoints.some(d=>runtime.definition.tactical[site].postPlant.some(p=>distance(d,p)<4.8));
 const includeFrom=distance(from,bomb)<=22;
 const allCandidates=[...runtime.definition.tactical[site].postPlant,...(adaptOffAngle?extras:[]),...(includeFrom?[from]:[])].map(p=>runtime.safePoint(p));
 const offDevice=allCandidates.filter(p=>distance(p,bomb)>=LIVE_POST_PLANT_OFF_DEVICE);
 const candidates=offDevice.length?offDevice:allCandidates;
 const route=routePlanner??createLiveRoutePlanner(from,beliefs,0,undefined,runtime);
 const bombWatched=occupied.some(a=>distance(a,bomb)<24&&runtime.sightline(a,bomb));
 const maxRouteSec=distance(from,bomb)>22?24:12;
 const scored=candidates.filter(p=>Number.isFinite(route(p).seconds)&&route(p).seconds<maxRouteSec&&runtime.sightline(p,watch,runtime.terrain.groundHeight(p)+1.55,runtime.terrain.groundHeight(watch)+1.55)&&distance(p,bomb)<24).map(point=>{
  const spacing=occupied.reduce((n,a)=>n+Math.max(0,3-distance(a,point))*12,0);
  // Prefer tradeable crossfire separation (4.5-15 m from an ally) over stacking (<3 m) or splitting across the map (>18 m).
  const crossfireBonus=occupied.reduce((best,a)=>{
   const d=distance(a,point);if(d<3.5||d>26)return best;
   const ax=watch.x-a.x,az=watch.z-a.z,px=watch.x-point.x,pz=watch.z-point.z;
   const denom=Math.hypot(ax,az)*Math.hypot(px,pz);if(denom<.1)return best;
   const cos=(ax*px+az*pz)/denom;
   const angleGain=cos<.78?1-Math.abs(cos+.1)*.5:0;
   const tradeRangeBonus=d>=4.5&&d<=15?.45:0;
   return Math.max(best,angleGain+tradeRangeBonus);
  },0);
  const isolationPenalty=occupied.length>0&&Math.min(...occupied.map(a=>distance(a,point)))>18?2.2:0;
  const exposed=evidence.reduce((n,b)=>n+(runtime.sightline(b,point)?b.certainty:0),0);
  const bombPenalty=runtime.sightline(point,bomb)?0:(bombWatched?2.2:5);
  // Anti-repeat memory: avoid post-plant positions where this player recently died.
  const deathPenalty=recentDeathPoints.filter(d=>distance(d,point)<4.8).length*(5.2+quality*2.0);
  return {point,score:route(point).seconds*.7+spacing+isolationPenalty+exposed*quality*9+bombPenalty+deathPenalty-crossfireBonus*2.6*quality-Math.min(15,distance(point,watch))*.12};
 }).sort((a,b)=>a.score-b.score);
 let point=scored[0]?.point;
 const repeatDeath=!!point&&recentDeathPoints.some(d=>distance(d,point!)<4.8);
 if(!point||repeatDeath){
  const altPool=repeatDeath?candidates.filter(p=>recentDeathPoints.every(d=>distance(d,p)>=4.8)):candidates;
  const alternate=altPool.flatMap(p=>entrances.filter(e=>runtime.sightline(p,e,runtime.terrain.groundHeight(p)+1.55,runtime.terrain.groundHeight(e)+1.55)&&Number.isFinite(route(p).seconds)).map(e=>({p,e,cost:route(p).seconds+occupied.filter(a=>distance(a,p)<2.5).length*6}))).sort((a,b)=>a.cost-b.cost)[0];
  if(alternate){point=alternate.p;watch=alternate.e;}
 }
 const fallbackPool=runtime.definition.tactical[site].postPlant.filter(p=>recentDeathPoints.every(d=>distance(d,p)>=4.8));
 const pickPool=fallbackPool.length?fallbackPool:runtime.definition.tactical[site].postPlant;
 point??=runtime.safePoint(pickPool[slot%pickPool.length]);
 const personal=evidence.find(b=>runtime.sightline(point,b)&&distance(point,b)<30);
 return {point,watch:personal?{x:personal.x,z:personal.z,level:personal.level}:watch,reason:personal?'Cover the reported retake approach from a separated crossfire':`Cover ${slot<3?'a separate retake lane':'the likely retake lane'}; ${runtime.sightline(point,bomb)?'keep the device visible':'trade the device peek'}`};
}

/**
 * Given 2+ lawful enemy threat positions during a 1vX clutch, pick a reachable position within 16 m
 * that isolates a clean 1v1 sightline onto one threat while breaking sightlines to the remaining threats.
 */
export function selectClutchIsolationPoint(
  from: FpsPoint,
  threats: readonly FpsPoint[],
  candidates: readonly FpsPoint[],
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): { point: FpsPoint; watch: FpsPoint; isolatedCount: number } | undefined {
  if (threats.length < 2 || !candidates.length) return undefined;
  const routeTo = createLiveRoutePlanner(from, undefined, 0, undefined, runtime);
  let best: { point: FpsPoint; watch: FpsPoint; isolatedCount: number; score: number } | undefined;
  const seenKeys = new Set<string>();
  for (const raw of candidates) {
    const point = runtime.safePoint(raw);
    const key = `${Math.round(point.x * 2)},${Math.round(point.z * 2)},${point.level ?? 'street'}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const dFrom = distance(from, point);
    if (dFrom > 16) continue;
    const plan = routeTo(point);
    if (!Number.isFinite(plan.seconds) || plan.seconds > 4.5) continue;
    const eyeY = runtime.terrain.groundHeight(point) + 1.56;
    const visibleThreats = threats.filter(t => {
      const targetY = runtime.terrain.groundHeight(t) + 1.54;
      return distance(point, t) < 42 && runtime.sightline(point, t, eyeY, targetY);
    });
    if (visibleThreats.length === 0) continue;
    const sortedVis = visibleThreats.slice().sort((a, b) => distance(point, a) - distance(point, b));
    const watch = sortedVis[0];
    const isolatedCount = visibleThreats.length;
    const dWatch = distance(point, watch);
    const score = (isolatedCount === 1 ? 10 : -4 * (isolatedCount - 1))
      - plan.seconds * 1.15
      - Math.abs(dWatch - 12) * 0.08;
    if (!best || score > best.score) {
      best = { point, watch, isolatedCount, score };
    }
  }
  if (!best || best.isolatedCount !== 1) return undefined;
  return { point: best.point, watch: best.watch, isolatedCount: best.isolatedCount };
}

/**
 * A decision-local cache. Inputs are static geometry and this actor's own evidence. Planners of one decision that have
 * the same beliefs, caution and heat may pass one `shared`: the sight checks are most of what a cautious search costs.
 */
export function createLiveRoutePlanner(from:FpsPoint,beliefs:readonly LiveIntelBelief[]=[],caution=0,heatAt?:(point:FpsPoint)=>number,runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME,shared?:LiveRouteExposure,knownSmokes?:readonly LiveSmokeVolume[],now=0) {
  const origin:FpsPoint={x:from.x,z:from.z,level:from.level},cache=new Map<string,LiveRoutePlan>();
  const threats=beliefs.filter(b=>b.certainty>.35&&b.radius<16);
  const activeSmokes=knownSmokes?.length?knownSmokes.filter(s=>s.expires>now+1.2):[];
  const searchThreats=caution>0?threats:[];
  // Heat/threat-weighted routes share one lazily expanded search from this origin.
  // A single static query keeps findPath's goal-directed search and cache.
  let pathsFrom:((destination:FpsPoint)=>FpsPoint[])|undefined,queries=0;
  const pathTo=(destination:FpsPoint)=>{
    if(!searchThreats.length&&!heatAt&&queries++===0)return runtime.findPath(origin,destination,searchThreats,caution);
    pathsFrom??=runtime.findPathsFrom(origin,searchThreats,caution,heatAt,shared);
    return pathsFrom(destination);
  };
  return (destination:FpsPoint):LiveRoutePlan=>{
    const key=`${destination.x},${destination.z},${destination.level??'street'}`;
    const cached=cache.get(key);if(cached)return cached;
    const path=pathTo(destination);
    let length=0,exposure=0,previous=origin;
    for(const point of path){
      const leg=distance(previous,point);
      if(threats.length>0){
        const samples=Math.max(1,Math.ceil(leg/2.5));
        for(let i=0;i<samples;i++){
          const t=(i+.5)/samples,sample={x:previous.x+(point.x-previous.x)*t,z:previous.z+(point.z-previous.z)*t,level:point.level};
          const sampleEye=activeSmokes.length?runtime.terrain.groundHeight(sample)+1.55:0;
          for(const threat of threats)if(distance(sample,threat)<45&&runtime.sightline(threat,sample)){
            const occluded=activeSmokes.length>0&&activeSmokes.some(s=>liveSmokeOccludes(threat,sample,runtime.terrain.groundHeight(threat)+1.55,sampleEye,s,now));
            exposure+=leg/samples*threat.certainty/(1+threat.radius*.15)*(occluded?.12:1);
          }
        }
      }
      length+=leg;previous=point;
    }
    if(!path.length)length=Infinity;
    const result={path,distance:length,seconds:length/LIVE_RUN_SPEED,exposure};
    cache.set(key,result);return result;
  };
}

export interface LiveObjectiveCandidate extends FpsPoint {
  id:string;slot:number;kit:boolean;channel:number;perceivedRemaining?:number;
}
export interface LiveObjectiveAssignment {id:string;seconds:number;route:LiveRoutePlan}

/** Elect one reachable recoverer/defuser; a teammate's kit can keep the whole retake viable. */
export function assignLiveObjective(actors:readonly LiveObjectiveCandidate[],target:FpsPoint,remaining=Infinity,defuse=false,runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME):LiveObjectiveAssignment|undefined {
  if(!actors.length)return undefined;
  // findPath ends at this same destination after snapping an obstructed point to safety.
  const destination=runtime.walkable(target)?target:runtime.safePoint(target);
  const contenders=actors.map(actor=>{
    const inRange=distance(actor,target)<(defuse?1.5:1.2)&&runtime.sightline(actor,target);
    const channeling=defuse&&actor.channel>0&&inRange;
    const actionSeconds=defuse?Math.max(0,(actor.kit?5:10)-(channeling?actor.channel:0)):0;
    // Straight-line travel underestimates the full route. Leave room for segment rounding.
    const travelFloor=inRange?0:Math.max(0,distance(actor,destination)/LIVE_RUN_SPEED-1e-9);
    const actorLimit=actor.perceivedRemaining??remaining;
    return {actor,inRange,channeling,actionSeconds,earliest:actionSeconds+travelFloor,actorLimit};
  }).filter(candidate=>candidate.earliest<=candidate.actorLimit);
  const tieBreak=(a:LiveObjectiveCandidate,b:LiveObjectiveCandidate)=>a.slot-b.slot||a.id.localeCompare(b.id);
  contenders.sort((a,b)=>Number(b.channeling)-Number(a.channeling)||a.earliest-b.earliest||tieBreak(a.actor,b.actor));
  let best:{actor:LiveObjectiveCandidate;channeling:boolean;seconds:number;route:LiveRoutePlan}|undefined;
  for(const candidate of contenders){
    if(best&&((best.channeling&&!candidate.channeling)||candidate.earliest>best.seconds))break;
    const route=createLiveRoutePlanner(candidate.actor,undefined,0,undefined,runtime)(target);
    const seconds=(candidate.inRange?0:route.seconds)+candidate.actionSeconds;
    if(!Number.isFinite(seconds)||seconds>candidate.actorLimit)continue;
    if(!best||seconds<best.seconds||(seconds===best.seconds&&tieBreak(candidate.actor,best.actor)<0)){
      best={actor:candidate.actor,channeling:candidate.channeling,seconds,route};
    }
  }
  return best?{id:best.actor.id,seconds:best.seconds,route:best.route}:undefined;
}

/** Quantize evidence changes so new reports invalidate paths without replanning every tick. */
export function liveRouteEvidenceKey(beliefs:readonly LiveIntelBelief[]):string {
  return beliefs.filter(b=>b.certainty>.35&&b.radius<16).map(b=>
    `${b.key}:${Math.round(b.x/2)},${Math.round(b.z/2)},${b.level??'street'}:${Math.floor(b.certainty*4)}:${Math.floor(b.radius/2)}`
  ).sort().join('|');
}

/** Reach guaranteed blast clearance using known map geometry, never enemy positions. */
export function planLiveBombEscape(from:FpsPoint,bomb:FpsPoint,slot=0,runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME):LiveRoutePlan&{point:FpsPoint}|undefined {
 if(distance(from,bomb)>=LIVE_C4_RULES.safeDistance)return {point:{...from},path:[],distance:0,seconds:0,exposure:0};
 const baseEscapes:FpsPoint[]=runtime.id==='fontessa'
  ?[{x:-32,z:40},{x:-14,z:40},{x:18,z:40},{x:32,z:40},{x:-20,z:-16},{x:20,z:-16},{x:-32,z:-16},{x:32,z:-16},{x:-20,z:-24},{x:20,z:-24},{x:0,z:-26},{x:-30,z:-26},{x:30,z:-26}]
  :[runtime.definition.spawns.attackers,runtime.definition.spawns.defenders,runtime.definition.sites.A,runtime.definition.sites.B,runtime.definition.tactical.mid.approach,runtime.definition.tactical.mid.control,...runtime.definition.tactical.A.staging,...runtime.definition.tactical.B.staging,...runtime.definition.tactical.A.holds,...runtime.definition.tactical.B.holds];
 const ringPts:FpsPoint[]=[];
 for(const r of [LIVE_C4_RULES.safeDistance+1.2,LIVE_C4_RULES.safeDistance+6.5]){
  for(let i=0;i<12;i++)ringPts.push({x:bomb.x+Math.sin(i*Math.PI/6)*r,z:bomb.z+Math.cos(i*Math.PI/6)*r});
 }
 const candidates=[...baseEscapes,...ringPts]
  .map(p=>runtime.safePoint(p)).filter((p,i,all)=>distance(p,bomb)>=LIVE_C4_RULES.safeDistance&&distance(p,from)<(runtime.id==='fontessa'?64:86)&&all.findIndex(q=>distance(p,q)<.5)===i)
  .sort((a,b)=>distance(from,a)-distance(from,b));
 const route=createLiveRoutePlanner(from,undefined,0,undefined,runtime),plans=candidates.slice(0,6).map(point=>({point,...route(point)})).filter(p=>Number.isFinite(p.seconds));
 plans.sort((a,b)=>{
  const spreadA=distance(a.point,{x:from.x+(slot%2?1.2:-1.2),z:from.z+(slot%3-1)*.8})*.04;
  const spreadB=distance(b.point,{x:from.x+(slot%2?1.2:-1.2),z:from.z+(slot%3-1)*.8})*.04;
  return (a.seconds+.12*a.path.length+spreadA)-(b.seconds+.12*b.path.length+spreadB);
 });
 const best=plans[0];return best?{...best,seconds:best.seconds+.6+best.path.length*.1}:undefined;
}

export interface LiveSiteCorridor {
  key: string;
  point: FpsPoint;
  sector: number;
  band: 'subterranean' | 'street' | 'elevated';
  bearing: number;
  purpose: 'entry' | 'control' | 'flank';
  siteDistance: number;
}

const siteCorridorCache = new WeakMap<LiveMapRuntime, Record<'A' | 'B', LiveSiteCorridor[]>>();

/**
 * Derive distinct approach & retake corridors around a site directly from the map's nav graph and
 * choke geometry (zero authored bot go-here lists; automatically discovers elevated balconies/Heaven,
 * subterranean sewers/canals, arcades, backsite passages, and flanking lanes on any map).
 */
type CorridorRawItem = { point: FpsPoint; isChoke: boolean; gate?: number };
type CorridorBucket = { point: FpsPoint; sector: number; band: 'subterranean' | 'street' | 'elevated'; bearing: number; siteDistance: number; score: number; gate?: number };
interface CorridorBuildProgress {
  site: 'A' | 'B';
  sitePos: FpsPoint;
  directBearing: number;
  raw: CorridorRawItem[];
  index: number;
  buckets: Map<string, CorridorBucket>;
}
const siteCorridorProgress = new WeakMap<LiveMapRuntime, { A?: CorridorBuildProgress; B?: CorridorBuildProgress; doneA?: LiveSiteCorridor[]; doneB?: LiveSiteCorridor[] }>();

function initCorridorProgress(runtime: LiveMapRuntime, site: 'A' | 'B'): CorridorBuildProgress {
  const sitePos = runtime.definition.sites[site];
  const atkSpawn = runtime.definition.spawns.attackers;
  const directBearing = Math.atan2(atkSpawn.x - sitePos.x, atkSpawn.z - sitePos.z);
  const raw: CorridorRawItem[] = [];
  for (const [i, choke] of runtime.definition.tactical.chokes.entries()) {
    if (choke.routeSite && choke.routeSite !== site) continue;
    const pt = runtime.walkable(choke.center) ? choke.center : runtime.safePoint(choke.center);
    const d = distance(pt, sitePos);
    const gate = choke.routeSite === site ? i : undefined;
    if (d >= 8 && d <= (gate === undefined ? 27 : 34) && runtime.walkable(pt)) raw.push({ point: pt, isChoke: true, gate });
  }
  for (const node of runtime.navNodes) {
    const d = distance(node, sitePos);
    if (d >= 9 && d <= 25) raw.push({ point: node, isChoke: false });
  }
  return { site, sitePos, directBearing, raw, index: 0, buckets: new Map() };
}

function stepCorridorProgress(runtime: LiveMapRuntime, prog: CorridorBuildProgress, budget: number): LiveSiteCorridor[] | undefined {
  const { site, sitePos, directBearing, raw, buckets } = prog;
  const end = Math.min(raw.length, prog.index + budget);
  for (; prog.index < end; prog.index++) {
    const item = raw[prog.index];
    const pt = item.point;
    const h = runtime.terrain.groundHeight(pt);
    const band: 'subterranean' | 'street' | 'elevated' =
      pt.level === 'canal' || h <= -.55 ? 'subterranean'
      : pt.level === 'upper' || h >= .65 ? 'elevated'
      : 'street';
    const dSite = runtime.pathLength(pt, sitePos);
    if (!Number.isFinite(dSite) || dSite > (item.gate === undefined ? 34 : 46)) continue;
    const bearing = Math.atan2(pt.x - sitePos.x, pt.z - sitePos.z);
    const sector = ((Math.floor(((bearing + Math.PI) / (Math.PI * 2)) * 8) % 8) + 8) % 8;
    const key = item.gate === undefined ? `${sector}:${band}` : `gate:${item.gate}`;
    const idealRing = band === 'elevated' ? 12 : 16;
    const candScore = (item.isChoke ? 2.4 : 0) + (band !== 'street' ? 1.2 : 0) - Math.abs(distance(pt, sitePos) - idealRing) * .12 - dSite * .05;
    const prev = buckets.get(key);
    if (!prev || candScore > prev.score) {
      buckets.set(key, { point: { x: pt.x, z: pt.z, ...(pt.level ? { level: pt.level } : {}) }, sector, band, bearing, siteDistance: dSite, score: candScore, gate: item.gate });
    }
  }
  if (prog.index < raw.length) return undefined;
  const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const sorted = [...buckets.values()].sort((a, b) => b.score - a.score || a.sector - b.sector);
  const gateways = sorted.filter(candidate => candidate.gate !== undefined);
  const chosen: LiveSiteCorridor[] = [];
  for (const cand of [...gateways, ...sorted.filter(candidate => candidate.gate === undefined)]) {
    if (chosen.some(c => c.sector === cand.sector && c.band === cand.band)) continue;
    if (chosen.some(c => c.point.level === cand.point.level && distance(c.point, cand.point) < 5.5)) continue;
    const offDirect = Math.abs(wrapAngle(cand.bearing - directBearing));
    const purpose: 'entry' | 'control' | 'flank' =
      cand.band === 'subterranean' || offDirect > 1.05 ? 'flank'
      : cand.band === 'elevated' || offDirect > .55 ? 'control'
      : 'entry';
    chosen.push({
      key: `${site}:corridor:${cand.sector}:${cand.band}${cand.gate === undefined ? '' : `:gate:${cand.gate}`}`,
      point: cand.point,
      sector: cand.sector,
      band: cand.band,
      bearing: cand.bearing,
      purpose,
      siteDistance: cand.siteDistance,
    });
    if (chosen.length >= 10 + gateways.length) break;
  }
  return chosen;
}

/**
 * Incrementally pre-warm site corridor discovery during freeze time (fixed node budget per step so
 * every machine stays deterministic) instead of computing both sites on the first live tick.
 */
export function prepareSiteCorridors(runtime: LiveMapRuntime, budget = 16): boolean {
  if (siteCorridorCache.has(runtime)) return true;
  let state = siteCorridorProgress.get(runtime);
  if (!state) { state = {}; siteCorridorProgress.set(runtime, state); }
  if (!state.doneA) {
    state.A ??= initCorridorProgress(runtime, 'A');
    const done = stepCorridorProgress(runtime, state.A, budget);
    if (done) state.doneA = done;
    else return false;
  }
  if (!state.doneB) {
    state.B ??= initCorridorProgress(runtime, 'B');
    const done = stepCorridorProgress(runtime, state.B, budget);
    if (done) state.doneB = done;
    else return false;
  }
  siteCorridorCache.set(runtime, { A: state.doneA, B: state.doneB });
  siteCorridorProgress.delete(runtime);
  return true;
}

export function discoverSiteCorridors(runtime: LiveMapRuntime, site: 'A' | 'B'): readonly LiveSiteCorridor[] {
  let cached = siteCorridorCache.get(runtime);
  if (!cached) {
    while (!prepareSiteCorridors(runtime, 10000)) { /* finish remaining nodes */ }
    cached = siteCorridorCache.get(runtime)!;
  }
  return cached[site];
}

const coverGapCellCache = new WeakMap<LiveMapRuntime, Map<string, number>>();
function cachedCoverGap(runtime: LiveMapRuntime, p: FpsPoint): number {
  let cache = coverGapCellCache.get(runtime);
  if (!cache) { cache = new Map(); coverGapCellCache.set(runtime, cache); }
  const cx = Math.round(p.x * 2), cz = Math.round(p.z * 2);
  const key = `${cx},${cz},${p.level ?? ''}`;
  let gap = cache.get(key);
  if (gap === undefined) {
    // Measured at the cell centre the key names, not at the first caller's point: an entry made by one
    // caller (or an earlier match on the same map runtime) must not change what the next caller reads.
    gap = Math.min(2, nearbyCoverGap(runtime, { x: cx / 2, z: cz / 2, level: p.level }, 2));
    if (cache.size >= 16384) cache.clear();
    cache.set(key, gap);
  }
  return gap;
}

/** Offset a route within its lawful walkable corridor. The destination and every connecting segment stay clear. */
export function liveCoverRoute(from:FpsPoint,path:readonly FpsPoint[],runtime:LiveMapRuntime,caution:number,enemyOrigin:FpsPoint,lateralPreference=0):FpsPoint[] {
  if(caution<=0||!path.length)return path.map(p=>({...p}));
  const expanded:FpsPoint[]=[];let prev=from;
  let horizon=0;
  for(const end of path){
    const same=(prev.level??'street')===(end.level??'street');
    const segLen=distance(prev,end);
    // Only subdivide within the active near horizon (24 m); distant legs are replanned long before arrival.
    const count=same&&horizon<24?Math.max(1,Math.ceil(segLen/3)):1;
    for(let i=1;i<count;i++)expanded.push({x:prev.x+(end.x-prev.x)*i/count,z:prev.z+(end.z-prev.z)*i/count,level:end.level});
    expanded.push({...end});horizon+=segLen;prev=end;
  }
  prev=from;
  let covered=0;
  for(let i=0;i<expanded.length-1;i++){
    const base=expanded[i],next=expanded[i+1],len=distance(prev,next);
    covered+=distance(prev,base);
    if(i>=6&&covered>24)break;
    if(len<.1||runtime.terrain.onStairs(base)||(prev.level??'street')!==(next.level??'street')){prev=base;continue;}
    const nx=(next.z-prev.z)/len,nz=-(next.x-prev.x)/len;
    const score=(p:FpsPoint,offset:number)=>{
      const gap=cachedCoverGap(runtime,p);
      return gap*caution + Math.abs(offset)*.10 - offset*lateralPreference*.10
        + livePositionDanger(runtime,p,enemyOrigin).danger*caution*.28;
    };
    let best=base,bestScore=score(base,0);
    for(const offset of [-1.4,-.9,-.45,.45,.9,1.4]){
      const p={x:base.x+nx*offset,z:base.z+nz*offset,level:base.level};
      if(!runtime.terrain.levelAllowed(p)||!runtime.walkable(p)||runtime.terrain.onStairs(p)
        ||Math.abs(runtime.terrain.groundHeight(p)-runtime.terrain.groundHeight(base))>.12
        ||!runtime.movementSegmentClear(prev,p)||!runtime.movementSegmentClear(p,next))continue;
      const value=score(p,offset);
      if(value<bestScore){best=p;bestScore=value;}
    }
    expanded[i]=best;prev=best;
  }
  return expanded;
}
