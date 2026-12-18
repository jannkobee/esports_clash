import type { FpsPoint } from './fpsSpatialWorld.ts';
import { LIVE_SIDE_LOADOUTS, LIVE_WEAPONS, type LiveWeapon } from './fpsLiveWeapons.ts';

export type LiveIntelSource='sight'|'footstep'|'gunfire'|'melee'|'reload'|'damage'|'utility';
export type LiveIntelArea='A'|'B'|'Mid';
export type LiveIntelClassifier=(point:FpsPoint)=>LiveIntelArea;
export type LiveWeaponHint='sniper'|'suppressed'|'eco'|'rifle'|'shotgun'|'heavy';
export interface LiveWeaponThreat {
  smokePriority:number;
  flashPriority:number;
  firePriority:number;
  preferredRangeDelta:number;
  avoidDryPeek:boolean;
}

export function weaponHintForWeapon(weapon:string,category?:string):LiveWeaponHint {
  if(category==='sniper')return 'sniper';
  if(category==='shotgun')return 'shotgun';
  if(weapon==='negev'||category==='heavy')return 'heavy';
  if(weapon==='usp_s'||weapon==='m4a1_s')return 'suppressed';
  if(category==='pistol'||category==='smg')return 'eco';
  return 'rifle';
}

export function assessLiveWeaponThreat(hint:LiveWeaponHint|undefined,range:number):LiveWeaponThreat {
  switch(hint){
    case 'sniper':return {smokePriority:2.2,flashPriority:1.55,firePriority:1.25,preferredRangeDelta:-2,avoidDryPeek:range>14};
    case 'heavy':return {smokePriority:1.8,flashPriority:1.6,firePriority:1.5,preferredRangeDelta:4,avoidDryPeek:range<24};
    case 'shotgun':return {smokePriority:1.1,flashPriority:1.7,firePriority:1.75,preferredRangeDelta:6,avoidDryPeek:range<11};
    case 'eco':return {smokePriority:.9,flashPriority:1.35,firePriority:1.3,preferredRangeDelta:4,avoidDryPeek:false};
    case 'suppressed':
    case 'rifle':return {smokePriority:1.25,flashPriority:1.25,firePriority:1.15,preferredRangeDelta:0,avoidDryPeek:false};
    default:return {smokePriority:1,flashPriority:1,firePriority:1,preferredRangeDelta:0,avoidDryPeek:false};
  }
}
export interface LiveIntelContact extends FpsPoint {
  key:string;enemyId?:string;observerId:string;source:LiveIntelSource;via?:string;
  observed:number;confidence:number;uncertainty:number;
  weaponHint?:LiveWeaponHint;carryingBomb?:boolean;utilityKind?:string;
  /** A visible held gun, with its own observation time so later body sightings cannot refresh it. */
  weaponSight?: { weapon: LiveWeapon; observed: number };
  /** Lawfully observed/called "lit" enemy (significant visible damage dealt by own team). */
  lit?:boolean;
}
/** `span` scales how long this player keeps evidence alive (information reading; 1 = average). */
export interface LiveIntelMemory {contacts:LiveIntelContact[];span?:number}
export interface LiveIntelBelief extends LiveIntelContact {certainty:number;radius:number;age:number}
/** `confirmed` is a count (HUD and comms); `sightMass` is the same evidence as a continuous value: identified sight certainty, fading over about 3 s. */
export interface LiveAreaEvidence {strength:number;identified:number;confirmed:number;sightMass?:number;corroborated:boolean;point?:FpsPoint}
export type LiveIntelAssessment=Record<LiveIntelArea,LiveAreaEvidence>;

const distance=(a:FpsPoint,b:FpsPoint)=>Math.hypot(a.x-b.x,a.z-b.z);
/**
 * How long each kind of evidence keeps an enemy present (time constant, s, at average memory). Someone seen or
 * fought a few seconds ago is still there as far as a player knows: presence fades over tens of seconds, while where
 * exactly they are grows uncertain separately (`liveIntelSpread`). Owner, 2026-12-11: fleeting memory made bots walk
 * out into the player they had just fought.
 */
const lifetimes:Record<LiveIntelSource,number>={sight:24,footstep:6,gunfire:14,melee:10,reload:8,damage:16,utility:6};
/** Evidence older than this is gone regardless of certainty (s). */
export const LIVE_INTEL_MAX_AGE=45;
/** The believed area spreads at walking pace and levels off: "somewhere around there", not "anywhere". */
const SPREAD_SECONDS=8;
export const liveIntelSpread=(source:LiveIntelSource,age:number)=>(source==='sight'?1.5:1.8)*SPREAD_SECONDS*(1-Math.exp(-age/SPREAD_SECONDS));
const weights:Record<LiveIntelSource,number>={sight:1,footstep:.32,gunfire:.52,melee:.35,reload:.4,damage:.7,utility:.22};
export const emptyLiveIntel=():LiveIntelMemory=>({contacts:[]});
const defaultIntelArea=(point:FpsPoint):LiveIntelArea=>point.z>-18&&point.x<-10?'A':point.z>-18&&point.x>10?'B':'Mid';
export const liveIntelArea=(point:FpsPoint,classifier:(p:FpsPoint)=>LiveIntelArea=defaultIntelArea):LiveIntelArea=>classifier(point);

export function liveIntelBeliefs(memory:LiveIntelMemory,now:number):LiveIntelBelief[] {
  const span=memory.span??1;
  return memory.contacts.map(c=>{
    const age=Math.max(0,now-c.observed);
    return {...c,age,certainty:c.confidence*Math.exp(-age/(lifetimes[c.source]*span)),radius:c.uncertainty+liveIntelSpread(c.source,age)};
  }).filter(c=>c.age<LIVE_INTEL_MAX_AGE&&c.certainty>=.12);
}

/** Reports preserve the original observation time and evidence key; copies cannot manufacture sightings. */
/** Stores a contact; returns whether the memory changed (false for an older or duplicate report). */
/** The identity a memory keeps one entry for: an identified enemy, else the contact's own key. */
export const liveIntelIdentity=(c:{key:string;enemyId?:string}):string=>c.enemyId?`enemy:${c.enemyId}`:c.key;
export function rememberLiveIntel(memory:LiveIntelMemory,contact:LiveIntelContact,now:number):boolean {
  memory.contacts=liveIntelBeliefs(memory,now).map(({age:_,certainty:__,radius:___,...c})=>c);
  const key=liveIntelIdentity(contact);
  const at=memory.contacts.findIndex(c=>liveIntelIdentity(c)===key);
  if(at>=0){
    const previous=memory.contacts[at];
    if(contact.observed<previous.observed)return false;
    if(contact.observed===previous.observed&&contact.confidence<=previous.confidence)return false;
    // A weak sound cannot erase a fresh visual identification, even if it happens later.
    if(contact.source!=='sight'&&previous.source==='sight'&&now-previous.observed<2)return false;
    memory.contacts[at]={
      ...contact,
      weaponHint:contact.weaponHint??previous.weaponHint,
      weaponSight:contact.weaponSight??(contact.weaponHint&&contact.weaponHint!==previous.weaponHint?undefined:previous.weaponSight),
      carryingBomb:contact.carryingBomb!==undefined?contact.carryingBomb:(contact.source==='sight'?undefined:previous.carryingBomb),
      utilityKind:contact.utilityKind??previous.utilityKind,
      lit:contact.lit||previous.lit||undefined,
    };
  } else memory.contacts.push({...contact});
  const priority=(c:LiveIntelContact)=>c.confidence*Math.exp(-Math.max(0,now-c.observed)/(lifetimes[c.source]*(memory.span??1)))*(c.enemyId?2:1);
  memory.contacts.sort((a,b)=>priority(b)-priority(a)||b.observed-a.observed||a.key.localeCompare(b.key));
  memory.contacts=memory.contacts.slice(0,16);
  return true;
}

export function assessLiveIntel(memory:LiveIntelMemory,now:number,classifier?:(p:FpsPoint)=>LiveIntelArea):LiveIntelAssessment {
  const areas:LiveIntelAssessment={A:{strength:0,identified:0,confirmed:0,sightMass:0,corroborated:false},B:{strength:0,identified:0,confirmed:0,sightMass:0,corroborated:false},Mid:{strength:0,identified:0,confirmed:0,sightMass:0,corroborated:false}};
  // Anonymous noises can suggest pressure, but footsteps never become an exact enemy count.
  const anonymous:Record<LiveIntelArea,Partial<Record<LiveIntelSource,number>>>={A:{},B:{},Mid:{}};
  const best:Partial<Record<LiveIntelArea,number>>={};
  for(const belief of liveIntelBeliefs(memory,now)){
    const area=liveIntelArea(belief,classifier),entry=areas[area],value=belief.certainty*weights[belief.source];
    if(belief.enemyId&&belief.source==='sight')entry.sightMass=(entry.sightMass??0)+belief.certainty*Math.exp(-belief.age/3);
    if(belief.enemyId&&belief.certainty>=.35){entry.identified++;if(belief.source==='sight'&&belief.age<3&&belief.certainty>=.6)entry.confirmed++;entry.strength+=value;}
    else if(belief.age<4&&belief.certainty>=.25)anonymous[area][belief.source]=Math.max(anonymous[area][belief.source]??0,value);
    if(value>(best[area]??0)){best[area]=value;entry.point={x:belief.x,z:belief.z,level:belief.level};}
  }
  for(const area of ['A','B','Mid'] as const){
    areas[area].strength+=Math.min(.85,Object.values(anonymous[area]).reduce((sum,value)=>sum+value,0));
    areas[area].corroborated=Object.keys(anonymous[area]).length>=2;
  }
  return areas;
}

export function strongestLiveIntel(memory:LiveIntelMemory,from:FpsPoint,now:number):LiveIntelBelief|undefined {
  const score=(c:LiveIntelBelief)=>c.certainty*(c.source==='sight'?1.45:1)/(1+distance(from,c)*.035);
  return liveIntelBeliefs(memory,now).sort((a,b)=>score(b)-score(a)||b.observed-a.observed||a.key.localeCompare(b.key))[0];
}

/**
 * Negative evidence is local: inspect five points in a small uncertainty area, never declare a site empty. Seeing the
 * spot empty does not mean the enemy left: the belief moves to the nearest place within reach the observer cannot see
 * (`hiddenNear`, e.g. just behind the corner) and keeps most of its confidence. Only when nowhere within reach is hidden
 * does the contact fade.
 */
export function clearLiveIntel(memory:LiveIntelMemory,now:number,observable:(point:FpsPoint)=>boolean,visibleEnemies:readonly FpsPoint[],
  hiddenNear?:(belief:LiveIntelBelief)=>FpsPoint|undefined):void {
  for(const belief of liveIntelBeliefs(memory,now)){
    if(belief.age<.35||belief.radius>3||visibleEnemies.some(p=>distance(p,belief)<=belief.radius+1))continue;
    const r=Math.max(.8,belief.radius);
    const samples=[belief,{x:belief.x-r,z:belief.z,level:belief.level},{x:belief.x+r,z:belief.z,level:belief.level},{x:belief.x,z:belief.z-r,level:belief.level},{x:belief.x,z:belief.z+r,level:belief.level}];
    if(samples.every(observable)){
      const stored=memory.contacts.find(c=>c.key===belief.key&&c.observed===belief.observed);
      if(!stored)continue;
      const hidden=hiddenNear?.(belief);
      if(hidden){
        stored.uncertainty=Math.max(stored.uncertainty,distance(belief,hidden)*.5+.6);
        stored.x=hidden.x;stored.z=hidden.z;stored.level=hidden.level??stored.level;
        stored.confidence*=.9;
      } else stored.confidence*=.35;
    }
  }
}

export function hasObservedBomb(memory:LiveIntelMemory,now:number):LiveIntelBelief|undefined {
  return liveIntelBeliefs(memory,now)
    .filter(c=>(c.carryingBomb||c.key==='dropped-bomb')&&c.certainty>=.45&&c.age<6.5)
    .sort((a,b)=>b.certainty-a.certainty||b.observed-a.observed)[0];
}

export function inferEnemyWeaponProfile(memory:LiveIntelMemory,now:number):{sniperCount:number;ecoSignal:number;suppressedCount:number;shotgunCount:number;heavyCount:number;rifleCount:number} {
  let sniperCount=0,ecoSignal=0,suppressedCount=0,shotgunCount=0,heavyCount=0,rifleCount=0;
  for(const belief of liveIntelBeliefs(memory,now)){
    if(belief.age>8.5||belief.certainty<.25)continue;
    if(belief.weaponHint==='sniper')sniperCount++;
    else if(belief.weaponHint==='shotgun')shotgunCount++;
    else if(belief.weaponHint==='heavy')heavyCount++;
    else if(belief.weaponHint==='eco')ecoSignal+=belief.certainty;
    else if(belief.weaponHint==='suppressed'){suppressedCount++;rifleCount++;}
    else if(belief.weaponHint==='rifle')rifleCount++;
  }
  return {sniperCount,ecoSignal,suppressedCount,shotgunCount,heavyCount,rifleCount};
}

/**
 * The enemy weapons this player believes in, as weights (P5). The prior is one pseudo-observation of the best
 * loadout the public economy estimate affords, with one sniper in five when the read expects an AWP. Every
 * remembered contact with a weapon hint adds its current certainty, which already fades with age; nothing is
 * cut off at a threshold.
 */
export function liveEnemyWeaponMix(
  memory: LiveIntelMemory,
  now: number,
  enemySide: 't' | 'ct',
  economy?: { estimatedAvgCash: number; awpLikely?: boolean },
  enemyId?: string,
): { weapon: LiveWeapon; weight: number }[] {
  const side=LIVE_SIDE_LOADOUTS[enemySide];
  const byHint:Record<LiveWeaponHint,LiveWeapon>={sniper:'sniper',shotgun:side.shotgun,heavy:'negev',eco:side.sidearm,suppressed:enemySide==='ct'?'m4a1_s':side.rifle,rifle:side.rifle};
  const weights=new Map<LiveWeapon,number>();
  const add=(weapon:LiveWeapon,weight:number)=>{if(weight>0)weights.set(weapon,(weights.get(weapon)??0)+weight);};
  const cash=economy?.estimatedAvgCash;
  const affordable=cash===undefined?side.rifle:([side.rifle,side.budget,side.smg,side.sidearm] as LiveWeapon[]).find(w=>LIVE_WEAPONS[w].cost<=cash)??side.sidearm;
  const sniperShare=economy?.awpLikely?.2:0;
  add(affordable,1-sniperShare);add('sniper',sniperShare);
  const beliefs = liveIntelBeliefs(memory, now);
  const opponent = enemyId === undefined ? undefined : beliefs.find(belief => belief.enemyId === enemyId);
  for (const belief of beliefs) {
    if (belief !== opponent && belief.weaponHint) add(byHint[belief.weaponHint], belief.certainty);
  }

  // A fresh read of this opponent outweighs the lobby estimate. The prior takes over as the read ages.
  const sight = opponent?.weaponSight;
  const weapon = sight?.weapon ?? (opponent?.weaponHint ? byHint[opponent.weaponHint] : undefined);
  if (opponent && weapon) {
    const recency = sight ? Math.exp(-Math.max(0, now - sight.observed) / 8) : 1;
    const certainty = Math.min(opponent.certainty, recency);
    const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0);
    for (const [prior, weight] of weights) weights.set(prior, (1 - certainty) * weight / total);
    add(weapon, certainty);
  }
  return [...weights].map(([weapon, weight]) => ({ weapon, weight }));
}

export function describeLiveIntel(memory:LiveIntelMemory,from:FpsPoint,now:number,classifier?:(p:FpsPoint)=>LiveIntelArea):string {
  const best=strongestLiveIntel(memory,from,now);if(!best)return 'No current contact — watch the assigned angle';
  const area=liveIntelArea(best,classifier),evidence=assessLiveIntel(memory,now,classifier)[area];
  const source=best.via?'Teammate report':best.source==='sight'?'Own sight':best.source==='footstep'?'Footsteps':best.source==='gunfire'?'Gunfire':best.source==='reload'?'Reload':best.source==='melee'?'Nearby knife swing':best.source==='damage'?'Taking fire':'Utility cue';
  const certainty=best.certainty>=.7?'recent':best.certainty>=.35?'uncertain':'fading';
  const count=evidence.identified>0?` · ${evidence.identified} last seen`:'';
  return `${source} · ${area}${count} · ${certainty} (${Math.floor(best.age)}s ago)`;
}
