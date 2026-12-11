import type { FpsPoint } from './fpsSpatialWorld.ts';
import { liveIntelArea, type LiveIntelClassifier, type LiveIntelContact, type LiveIntelMemory, assessLiveIntel, liveIntelBeliefs } from './fpsLiveIntel.ts';
import { fpsAbilityUnit, type FpsSkillProfile } from './fpsSkillProfile.ts';

export interface FpsOpponentPattern extends FpsPoint {
  key:string;
  rounds:number[];
  lastObserved:number;
  earlyRounds?:number[];
  sniperRounds?:number[];
  enemyId?:string;
  elevatedRounds?:number[];
  lethalRounds?:number[];
}
export function recordFpsOpponentPattern(
  patterns:FpsOpponentPattern[],
  contact:LiveIntelContact,
  round:number,
  elapsed=Infinity,
  classifier:LiveIntelClassifier=liveIntelArea,
  elevated=false,
  lethal=false,
):void {
  if(contact.source!=='sight'||!contact.enemyId||contact.confidence<.55)return;
  const key=`${classifier(contact)}:${Math.round(contact.x/5)}:${Math.round(contact.z/5)}`;
  let pattern=patterns.find(p=>p.key===key);
  if(!pattern){pattern={key,x:contact.x,z:contact.z,rounds:[],lastObserved:contact.observed,enemyId:contact.enemyId};patterns.push(pattern);}
  if(!pattern.rounds.includes(round))pattern.rounds.push(round);
  if(elapsed<25){pattern.earlyRounds??=[];if(!pattern.earlyRounds.includes(round))pattern.earlyRounds.push(round);pattern.earlyRounds=pattern.earlyRounds.slice(-6);}
  if(contact.weaponHint==='sniper'){pattern.sniperRounds??=[];if(!pattern.sniperRounds.includes(round))pattern.sniperRounds.push(round);pattern.sniperRounds=pattern.sniperRounds.slice(-6);}
  if(elevated){pattern.elevatedRounds??=[];if(!pattern.elevatedRounds.includes(round))pattern.elevatedRounds.push(round);pattern.elevatedRounds=pattern.elevatedRounds.slice(-6);}
  if(lethal){pattern.lethalRounds??=[];if(!pattern.lethalRounds.includes(round))pattern.lethalRounds.push(round);pattern.lethalRounds=pattern.lethalRounds.slice(-6);}
  pattern.rounds=pattern.rounds.slice(-6);pattern.lastObserved=Math.max(pattern.lastObserved,contact.observed);
  patterns.sort((a,b)=>b.lastObserved-a.lastObserved||a.key.localeCompare(b.key));patterns.splice(16);
}

/** Lawful observed danger spots from the last 6 rounds, scored by frequency, lethality, sniper presence, and elevation. */
export function knownFpsDangerSpots(
  patterns:readonly FpsOpponentPattern[],
  round:number,
  classifier:LiveIntelClassifier=liveIntelArea,
):{x:number;z:number;area:'A'|'B'|'Mid';danger:number;lethal:boolean;sniper:boolean;elevated:boolean}[] {
  const recent=(arr?:readonly number[])=>(arr??[]).filter(r=>r<round&&r>=round-6);
  return patterns.flatMap(p=>{
    const rounds=recent(p.rounds);
    if(!rounds.length)return [];
    const lethalRounds=recent(p.lethalRounds);
    const sniperRounds=recent(p.sniperRounds);
    const elevatedRounds=recent(p.elevatedRounds);
    const danger=rounds.length*0.35+lethalRounds.length*0.55+sniperRounds.length*0.4+elevatedRounds.length*0.3;
    return [{
      x:p.x,
      z:p.z,
      area:classifier(p),
      danger,
      lethal:lethalRounds.length>0,
      sniper:sniperRounds.length>0,
      elevated:elevatedRounds.length>0,
    }];
  }).sort((a,b)=>b.danger-a.danger||a.area.localeCompare(b.area));
}

/**
 * Recency weight of the distinct prior rounds in the window (P8.3): each round counts once, older rounds less.
 * Repeated sightings within one round cannot add weight.
 */
export const FPS_PATTERN_WINDOW=6,FPS_PATTERN_DECAY=.8;
export function fpsPatternRecencyWeight(rounds:Iterable<number>,round:number):number {
  let weight=0;
  for(const r of new Set(rounds))if(r<round&&r>=round-FPS_PATTERN_WINDOW)weight+=FPS_PATTERN_DECAY**(round-1-r);
  return weight;
}
/** Confidence of a recency-weighted habit: 0 with no evidence, rising toward 0.8 as rounds accumulate. */
export const fpsPatternConfidence=(weight:number)=>Math.min(.8,weight/(weight+2));

/** Lawful observed sniper-lane habit from confirmed sight sightings (never reads hidden enemy profiles). */
export function knownFpsSniperTendency(patterns:readonly FpsOpponentPattern[],round:number,classifier:LiveIntelClassifier=liveIntelArea) {
  return (['A','B','Mid'] as const).map(area=>{
    const matching=patterns.filter(p=>classifier(p)===area);
    const all=matching.flatMap(p=>p.sniperRounds??[]);
    const weight=fpsPatternRecencyWeight(all,round);
    const anchor=[...matching].sort((a,b)=>fpsPatternRecencyWeight(b.sniperRounds??[],round)-fpsPatternRecencyWeight(a.sniperRounds??[],round))[0];
    return {area,samples:new Set(all.filter(r=>r<round&&r>=round-FPS_PATTERN_WINDOW)).size,weight,confidence:fpsPatternConfidence(weight),
      point:anchor&&weight>0?{x:anchor.x,z:anchor.z}:undefined};
  }).filter(p=>p.weight>0).sort((a,b)=>b.weight-a.weight||a.area.localeCompare(b.area))[0];
}

/**
 * The area the opponents most showed in recent rounds, as recency-weighted evidence (P8.3): no sample cut-off; one
 * round's evidence is weak and readers scale by `confidence` and `earlyWeight`. Repeated sightings in one round or
 * echoed reports cannot manufacture a tendency.
 */
export function knownFpsTendency(patterns:readonly FpsOpponentPattern[],round:number,classifier:LiveIntelClassifier=liveIntelArea) {
  return (['A','B','Mid'] as const).map(area=>{
    const matching=patterns.filter(p=>classifier(p)===area);
    const rounds=new Set(matching.flatMap(p=>p.rounds).filter(r=>r<round&&r>=round-FPS_PATTERN_WINDOW));
    const early=new Set(matching.flatMap(p=>p.earlyRounds??[]).filter(r=>rounds.has(r)));
    const weight=fpsPatternRecencyWeight(rounds,round);
    return {area,samples:rounds.size,early:early.size,weight,earlyWeight:fpsPatternRecencyWeight(early,round),confidence:fpsPatternConfidence(weight)};
  }).filter(p=>p.weight>0).sort((a,b)=>b.weight-a.weight||b.earlyWeight-a.earlyWeight||a.area.localeCompare(b.area))[0];
}
/** The most-shown nearby hold, weighted by recency and by distance from `from` (no count or radius cut-off). */
export function knownFpsPattern(patterns:readonly FpsOpponentPattern[],from:FpsPoint,round:number):(FpsOpponentPattern&{confidence:number})|undefined {
  const value=(p:FpsOpponentPattern)=>fpsPatternConfidence(fpsPatternRecencyWeight(p.rounds,round))*Math.exp(-Math.max(0,Math.hypot(p.x-from.x,p.z-from.z)-15)/10);
  const best=patterns.map(p=>({p,v:value(p)})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v||b.p.lastObserved-a.p.lastObserved)[0];
  return best?{...best.p,confidence:best.v}:undefined;
}
/** Poor interpretation can over-weight old anonymous activity; it cannot identify opponents or refresh timestamps. */
export function interpretFpsInformation(profile:FpsSkillProfile,memory:LiveIntelMemory,now:number,classifier:LiveIntelClassifier=liveIntelArea) {
  const assessment=assessLiveIntel(memory,now,classifier),reading=fpsAbilityUnit(profile,'informationReading');
  for(const area of ['A','B','Mid'] as const){
    const ambiguous=liveIntelBeliefs(memory,now).filter(c=>classifier(c)===area&&(!c.enemyId||c.age>3));
    assessment[area].strength+=Math.min(.55,ambiguous.reduce((n,c)=>n+c.certainty*.18*(1-reading),0));
  }
  return assessment;
}

export interface FpsObservedOpponentHabits {
  earlyRushRounds:number[];
  slowDefaultRounds:number[];
  heavyUtilityRounds:number[];
  saveRounds:number[];
  passiveAnchorRounds:number[];
}

export function createFpsObservedOpponentHabits():FpsObservedOpponentHabits {
  return {earlyRushRounds:[],slowDefaultRounds:[],heavyUtilityRounds:[],saveRounds:[],passiveAnchorRounds:[]};
}

/** Records strictly lawful per-round enemy behavioral observations over a rolling 6-round window. */
export function recordFpsObservedOpponentRound(
  habits:FpsObservedOpponentHabits,
  round:number,
  observed:{earlyRush?:boolean;slowDefault?:boolean;heavyEarlyUtility?:boolean;savedOnLoss?:boolean;passiveAnchors?:boolean},
):void {
  const push=(arr:number[],flag?:boolean)=>{
    if(!flag)return;
    if(!arr.includes(round))arr.push(round);
    if(arr.length>6)arr.splice(0,arr.length-6);
  };
  push(habits.earlyRushRounds,observed.earlyRush);
  push(habits.slowDefaultRounds,observed.slowDefault);
  push(habits.heavyUtilityRounds,observed.heavyEarlyUtility);
  push(habits.saveRounds,observed.savedOnLoss);
  push(habits.passiveAnchorRounds,observed.passiveAnchors);
}

export type FpsOpponentExploitKind='anti_rush'|'take_early_space'|'wait_out_utility'|'hunt_saves'|'sniper_smoke';
/**
 * A confidence-weighted expectation of one observed opponent habit (P8.3). `rate` is a recency-decayed Jeffreys
 * posterior over the rounds of the six-round window before this one (each older round counts 0.8 of the next);
 * `confidence` grows with how many rounds were observed at all; `weight = rate × confidence`.
 */
export interface FpsOpponentExpectation {
  kind:FpsOpponentExploitKind;
  rate:number;
  confidence:number;
  weight:number;
  area?:'A'|'B'|'Mid';
  point?:{x:number;z:number};
}
const HABIT_WINDOW=6,HABIT_DECAY=.8;
function habitExpectation(rounds:ReadonlySet<number>,round:number):{rate:number;confidence:number;weight:number} {
  let hits=0,opportunities=0;
  for(let r=Math.max(0,round-HABIT_WINDOW);r<round;r++){
    const w=Math.pow(HABIT_DECAY,round-1-r);
    opportunities+=w;
    if(rounds.has(r))hits+=w;
  }
  const rate=(hits+.5)/(opportunities+1),confidence=opportunities/(opportunities+2);
  return {rate,confidence,weight:rate*confidence};
}

/**
 * Every lawful opponent habit as a weighted expectation, not a thresholded top pick (P8.3 step 1). Observation stays
 * as recorded (sight at 0.55 confidence or more, one count per round, the six-round window); only the reading changed.
 */
export function fpsOpponentExpectations(
  habits:FpsObservedOpponentHabits|undefined,
  patterns:readonly FpsOpponentPattern[],
  round:number,
  classifier:LiveIntelClassifier=liveIntelArea,
):FpsOpponentExpectation[] {
  const out:FpsOpponentExpectation[]=[];
  for(const area of ['A','B','Mid'] as const){
    const matching=patterns.filter(p=>classifier(p)===area);
    const rounds=new Set(matching.flatMap(p=>p.sniperRounds??[]));
    const anchor=matching.find(p=>(p.sniperRounds??[]).some(r=>r<round&&r>=round-HABIT_WINDOW));
    out.push({kind:'sniper_smoke',area,point:anchor?{x:anchor.x,z:anchor.z}:undefined,...habitExpectation(rounds,round)});
  }
  const set=(...lists:(readonly number[]|undefined)[])=>new Set(lists.flatMap(l=>l??[]));
  out.push({kind:'anti_rush',...habitExpectation(set(habits?.earlyRushRounds),round)});
  out.push({kind:'wait_out_utility',...habitExpectation(set(habits?.heavyUtilityRounds),round)});
  out.push({kind:'hunt_saves',...habitExpectation(set(habits?.saveRounds),round)});
  out.push({kind:'take_early_space',...habitExpectation(set(habits?.slowDefaultRounds,habits?.passiveAnchorRounds),round)});
  return out;
}
