import {distance,FONTESSA_MAP_RUNTIME} from './fpsLiveMap.ts';
import { generatedTacticalProfile } from './fpsLiveMapCandidates.ts';
import type {LiveMapRuntime} from './fpsLiveMapTypes.ts';
import {liveIntelBeliefs,liveIntelArea,type LiveIntelContact,type LiveIntelMemory} from './fpsLiveIntel.ts';
import {projectLiveMotionRoute,type LiveTacticalMotion} from './fpsLiveTacticalMind.ts';
import type {FpsPoint} from './fpsSpatialWorld.ts';

export type LiveMotionObservation = LiveTacticalMotion;
export interface LiveAnticipation extends FpsPoint {key:string;observed:number;until:number;confidence:number;uncertainty:number;prefire:boolean;reason:string;shots:number}

/** Only firsthand samples supply velocity; sounds/reports cannot reveal a hidden body's motion. */
export function recordLiveMotion(samples:Map<string,LiveMotionObservation>,contact:LiveIntelContact,observerId:string):void {
  if(contact.source!=='sight'||!contact.enemyId||contact.observerId!==observerId||contact.via)return;
  const before=samples.get(contact.enemyId),dt=before?contact.observed-before.at:0;
  if(before&&dt<=.04)return;
  const usable=!!before&&dt<1.2&&dt>0;
  const vx=usable?Math.max(-4.1,Math.min(4.1,(contact.x-before.x)/dt)):0;
  const vz=usable?Math.max(-4.1,Math.min(4.1,(contact.z-before.z)/dt)):0;
  samples.set(contact.enemyId,{x:contact.x,z:contact.z,level:contact.level,at:contact.observed,vx,vz,samples:usable?before.samples+1:1});
  if(samples.size>10)samples.delete(samples.keys().next().value!);
}

/** Bounded hypotheses from initial information. No live-enemy collection is accepted here. */
export function anticipateLiveContact(memory:LiveIntelMemory,motion:ReadonlyMap<string,LiveMotionObservation>,from:FpsPoint,now:number,reading:number,timing:number,judgment:number,runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME):LiveAnticipation|undefined {
  const beliefs=liveIntelBeliefs(memory,now).filter(contact=>contact.age<5&&contact.certainty>.16&&distance(from,contact)<44)
    .sort((a,b)=>b.certainty-a.certainty||a.age-b.age).slice(0,4);
  for(const contact of beliefs){
    const sample=contact.enemyId?motion.get(contact.enemyId):undefined;
    if(contact.source==='sight'&&sample&&sample.samples>=2&&Math.abs(sample.at-contact.observed)<.1&&Math.hypot(sample.vx,sample.vz)>.65){
      const horizon=Math.min(5,contact.age+.12+timing*.45);
      const path=projectLiveMotionRoute(runtime,contact,sample,horizon);
      const stride=Math.max(1,Math.ceil(path.length/4));
      const point=path.filter((_,i)=>i===path.length-1||i%stride===0).reverse()
        .find(candidate=>distance(from,candidate)>.6&&runtime.sightline(from,candidate));
      if(!point)continue;
      const confidence=contact.certainty*(.54+reading*.43)*Math.exp(-contact.age*.36);
      const uncertainty=contact.uncertainty+horizon*(1.15-reading*.55);
      return {...point,key:contact.key,observed:contact.observed,until:now+.55,confidence,uncertainty,
        prefire:reading>.45&&judgment>.4&&confidence>.55&&uncertainty<1.35&&contact.age>.08&&horizon<1.05
          &&runtime.sightline(contact,point),
        reason:path.length>1?'Watch the next corner on the last observed route':'Anticipate a crossing from the last observed movement',shots:0};
    }
    if(contact.source==='sight'&&contact.age>.2&&contact.age<1.4&&contact.radius<2.4){
      const confidence=contact.certainty*(.6+reading*.35);
      return {...contact,key:contact.key,observed:contact.observed,until:now+.55,confidence,uncertainty:contact.radius,
        prefire:reading>.45&&judgment>.4&&confidence>.58&&contact.radius<1.7,
        reason:'Pre-aim the last seen hold before re-peeking it',shots:0};
    }
    if(contact.source==='reload'&&contact.age<.9){
      return {...contact,key:contact.key,observed:contact.observed,until:now+.45,confidence:contact.certainty*(.55+reading*.4),uncertainty:contact.radius,prefire:false,
        reason:'Use the heard reload as a short timing window; clear the uncertain angle',shots:0};
    }
    if(contact.source==='footstep'||contact.source==='gunfire'){
      const area=liveIntelArea(contact,runtime.intelArea),tactical=generatedTacticalProfile(runtime);
      const entries=area==='Mid'?[tactical.mid.control,tactical.mid.approach,tactical.mid.underpass.west,tactical.mid.underpass.east]
        :[...tactical[area].entries,...tactical[area].holds,...tactical[area].retakeEntrances];
      const cornerAngles=runtime.clearAngles(from,contact).map(a=>a.point);
      const gate=[...cornerAngles,...entries]
        .filter(pt=>distance(pt,contact)<=contact.radius+5&&runtime.sightline(from,pt))
        .sort((a,b)=>distance(a,contact)-distance(b,contact))[0];
      if(!gate)continue;
      return {...gate,key:contact.key,observed:contact.observed,until:now+.65,confidence:contact.certainty*(.5+reading*.4),uncertainty:Math.max(2,contact.radius),prefire:false,
        reason:'Pre-aim the plausible entrance or corner from the reported sound',shots:0};
    }
  }
}
