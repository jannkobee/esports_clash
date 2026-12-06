// Hostile utility as team information. A grenade an opponent throws tells the team where the other side is
// working (an execute's smokes and flashes, a defender's delaying molotov) without telling it who or how many.
// The read is lawful: only detonations a living teammate heard or saw, and pins a teammate heard, enter it.
// It decays continuously and is consumed as a score input by the team call, never as a gate.

export type LiveUtilityReadKind='smoke'|'flash'|'he'|'incendiary'|'pin';
export type LiveUtilityArea='A'|'B'|'Mid';

export interface LiveUtilitySignal {
  kind:LiveUtilityReadKind;
  area:LiveUtilityArea;
  at:number;
  /** Seen by a teammate (true) or only heard (false). */
  seen:boolean;
}

/** How far each detonation carries as sound with a clear line, in metres. Walls take about a third off (as for other sounds). */
export const LIVE_UTILITY_AUDIBLE_RANGE:Readonly<Record<Exclude<LiveUtilityReadKind,'pin'>,number>>={he:46,flash:34,incendiary:26,smoke:20};

/** How much one detonation says about a commitment there: smokes and fire shape an approach; a pin only says one may follow. */
const KIND_WEIGHT:Readonly<Record<LiveUtilityReadKind,number>>={smoke:1,incendiary:.8,flash:.7,he:.5,pin:.3};
const DECAY_SECONDS=9;
const SIGNATURE_SECONDS=6;
const MEMORY_CAP=32;

export function recordLiveUtilitySignal(memory:LiveUtilitySignal[],signal:LiveUtilitySignal):void {
  // One heard detonation is one signal however many teammates heard it.
  const same=memory.find(s=>s.kind===signal.kind&&s.area===signal.area&&Math.abs(s.at-signal.at)<.05);
  if(same){same.seen||=signal.seen;return;}
  memory.push({...signal});
  if(memory.length>MEMORY_CAP)memory.splice(0,memory.length-MEMORY_CAP);
}

export interface LiveUtilityRead {
  /** Decayed pressure per area: about 1 for one fresh, seen smoke. */
  pressure:Record<LiveUtilityArea,number>;
  /** Kinds behind each area's pressure, most recent first (for the call's reason). */
  kinds:Record<LiveUtilityArea,LiveUtilityReadKind[]>;
}

/**
 * Pressure per area. Different kinds landing together in one area within a few seconds are an execute's signature
 * and count for more than their sum; repeated pins of the same kind count less.
 */
export function readLiveUtilityPressure(memory:readonly LiveUtilitySignal[],now:number):LiveUtilityRead {
  const pressure:Record<LiveUtilityArea,number>={A:0,B:0,Mid:0};
  const kinds:Record<LiveUtilityArea,LiveUtilityReadKind[]>={A:[],B:[],Mid:[]};
  for(const area of ['A','B','Mid'] as const){
    const here=memory.filter(s=>s.area===area&&s.at<=now).sort((a,b)=>b.at-a.at);
    if(!here.length)continue;
    let sum=0;
    for(const s of here)sum+=KIND_WEIGHT[s.kind]*Math.exp(-(now-s.at)/DECAY_SECONDS)*(s.seen?1:.7);
    const latest=here[0].at;
    const together=new Set(here.filter(s=>s.kind!=='pin'&&latest-s.at<=SIGNATURE_SECONDS).map(s=>s.kind)).size;
    const signature=Math.max(0,together-1)*.35*Math.exp(-(now-latest)/DECAY_SECONDS);
    pressure[area]=sum+signature;
    for(const s of here)if(!kinds[area].includes(s.kind))kinds[area].push(s.kind);
  }
  return {pressure,kinds};
}

const NAMES:Readonly<Record<LiveUtilityReadKind,string>>={smoke:'smokes',flash:'flashes',he:'HE',incendiary:'fire',pin:'pins'};
export function describeLiveUtility(kinds:readonly LiveUtilityReadKind[]):string {
  const named=kinds.filter(k=>k!=='pin').slice(0,3).map(k=>NAMES[k]);
  return named.length?named.join(', '):'grenade pins';
}
