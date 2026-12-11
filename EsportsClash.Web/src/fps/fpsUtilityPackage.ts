// P9 (CHECK): an execute's molotovs and HEs are one package. Each extra grenade is worth only what it adds:
// its own value, less what the package already covers, the cost of keeping it, the risk to the team's own
// entry and the risk of the throw itself. No count caps and no kind gates; physical reach stays a hard limit.
import type {FpsPoint} from './fpsSpatialWorld.ts';

export type PackageKind='incendiary'|'he';

/** `noFire`: a smoke covers the point, and smoke puts out fire there (physics). */
/** `occupancy`: prior that a defender holds it, from the map's own hold ranking (geometry, 0..1). */
export interface PackageTarget {readonly point:FpsPoint;readonly plannedKinds:readonly PackageKind[];readonly noFire?:boolean;readonly occupancy?:number}
export interface PackagePocket {readonly point:FpsPoint;readonly confidence:number}
/** A lawful, located cue from the caller's beliefs: someone was seen or heard here `age` seconds ago. */
export interface PackageCue {readonly point:FpsPoint;readonly certainty:number;readonly age:number;readonly radius:number}
export interface PackageThrower {readonly id:string;readonly point:FpsPoint;readonly incendiary:number;readonly he:number}
export interface PackageItem {readonly kind:PackageKind;readonly point:FpsPoint}
export interface PackageAssignment extends PackageItem {readonly throwerId:string;readonly value:number}

export interface PackageContext {
  readonly targets:readonly PackageTarget[];
  readonly pockets:readonly PackagePocket[];
  readonly cues:readonly PackageCue[];
  /** Where the team's own entry walks; fire there blocks it. */
  readonly ownEntries:readonly FpsPoint[];
  /** Fires and grenades already on the ground or in the air, by kind. */
  readonly existing:readonly PackageItem[];
  /** Seconds since the execute's utility phase began. */
  readonly age:number;
  /** Share of the round clock left, 0..1. */
  readonly clockShare:number;
  readonly fireRadius:number;
  /** 0..1: how well the grenade's effect window meets the team's forecast arrival at the point (P9 step 4).
   *  Omitted (plans made before anyone moves): timing is not priced. */
  readonly timing?:(kind:PackageKind,point:FpsPoint)=>number;
}

/** Physical throw reach per kind (m): beyond it no throw is attempted. */
export const PACKAGE_REACH:Readonly<Record<PackageKind,number>>={incendiary:26,he:21};

const d2=(a:FpsPoint,b:FpsPoint)=>Math.hypot(a.x-b.x,a.z-b.z);

/** How strongly lawful evidence says someone stands at `p` now (0..1): fresh, certain, precise and near. */
export function packageCueStrength(cues:readonly PackageCue[],p:FpsPoint):number {
  let best=0;
  for(const c of cues){
    const v=Math.max(0,Math.min(1,c.certainty))*Math.exp(-Math.max(0,c.age)/1.8)*Math.exp(-d2(c.point,p)/4)*Math.exp(-Math.max(0,c.radius-2)/3);
    if(v>best)best=v;
  }
  return best;
}

const pocketStrength=(pockets:readonly PackagePocket[],p:FpsPoint)=>
  pockets.reduce((best,pk)=>Math.max(best,Math.max(0,pk.confidence)*Math.exp(-d2(pk.point,p)/6)),0);

/** The value a grenade adds before what the package already covers: denial for a burn, damage for an HE. */
export function packageOwnValue(ctx:PackageContext,item:PackageItem,planned:boolean,occupancy=0):number {
  const fresh=Math.exp(-Math.max(0,ctx.age)/6),occ=Math.max(0,Math.min(1,occupancy));
  if(item.kind==='incendiary')return (.45+.5*occ+(planned?.5:0)+pocketStrength(ctx.pockets,item.point))*fresh;
  // An HE only pays when someone is there: lawful cues carry it, believed pockets a little, the plan less.
  return (1.3*packageCueStrength(ctx.cues,item.point)+.3*pocketStrength(ctx.pockets,item.point)+.2*occ+(planned?.15:0))*fresh;
}

/** What `item` repeats of the package: same kind nearby fully, the other kind in part (burn and HE complement). */
export function packageRedundancy(covered:readonly PackageItem[],item:PackageItem):number {
  return covered.reduce((sum,c)=>sum+(c.kind===item.kind?1:.35)*Math.exp(-d2(c.point,item.point)/6),0);
}

/** Fire on the team's own entry blocks its own swing; an HE there only costs a little. */
export function packageFriendlyInterference(ctx:PackageContext,item:PackageItem):number {
  const near=ctx.ownEntries.reduce((m,e)=>Math.min(m,d2(e,item.point)),Infinity);
  if(!Number.isFinite(near))return 0;
  const reach=item.kind==='incendiary'?ctx.fireRadius:2;
  return (item.kind==='incendiary'?.9:.15)*Math.exp(-Math.max(0,near-reach)/2);
}

/** A long throw lands less reliably and takes longer: risk grows with the share of reach used. */
export function packageExecutionRisk(kind:PackageKind,throwDistance:number):number {
  const share=throwDistance/PACKAGE_REACH[kind];
  return .35*share*share;
}

/** The value of keeping one more grenade of this kind for later fights: more clock and fewer carriers, worth more. */
export function packageKeepValue(kind:PackageKind,clockShare:number,carriers:number):number {
  const c=Math.max(0,Math.min(1,clockShare)),scarcity=1+.5/Math.max(1,carriers);
  return kind==='incendiary'?(.25+.35*c)*scarcity:(.2+.3*c)*scarcity;
}

/** Occupancy prior for a ranked hold list (best first): the map's best holds are the likeliest held. */
export const packageRankOccupancy=(rank:number)=>rank<0?0:Math.exp(-rank/2);

/**
 * The best next grenade for the package, or undefined when none adds value. `thrown` are this package's
 * grenades so far; `tried` are items that failed to throw and are not retried this pass.
 */
export function nextPackageItem(ctx:PackageContext,throwers:readonly PackageThrower[],thrown:readonly PackageItem[],
  tried:readonly PackageItem[],used:ReadonlySet<string>):PackageAssignment|undefined {
  const covered=[...ctx.existing,...thrown];
  let best:PackageAssignment|undefined;
  for(const kind of ['incendiary','he'] as const){
    const carriers=throwers.filter(t=>t[kind]>0).length;
    if(!carriers)continue;
    const keep=packageKeepValue(kind,ctx.clockShare,carriers);
    for(const target of ctx.targets){
      if(kind==='incendiary'&&target.noFire)continue;
      const item={kind,point:target.point};
      if(tried.some(t=>t.kind===kind&&d2(t.point,target.point)<.5))continue;
      let thrower:PackageThrower|undefined,throwDistance=Infinity;
      for(const t of throwers){
        if(used.has(t.id)||t[kind]<=0)continue;
        const d=d2(t.point,target.point);
        if(d<=PACKAGE_REACH[kind]&&d<throwDistance){thrower=t;throwDistance=d;}
      }
      if(!thrower)continue;
      const timed=ctx.timing?.55+.45*Math.max(0,Math.min(1,ctx.timing(kind,target.point))):1;
      const value=packageOwnValue(ctx,item,target.plannedKinds.includes(kind),target.occupancy)*timed-packageRedundancy(covered,item)
        -packageFriendlyInterference(ctx,item)-packageExecutionRisk(kind,throwDistance)-keep;
      if(value>0&&(!best||value>best.value))best={kind,point:target.point,throwerId:thrower.id,value};
    }
  }
  return best;
}

/** Every grenade the package would throw from the given state, best first (planning and fixtures). */
export function choosePackage(ctx:PackageContext,throwers:readonly PackageThrower[]):PackageAssignment[] {
  const thrown:PackageAssignment[]=[],used=new Set<string>();
  for(let next=nextPackageItem(ctx,throwers,thrown,[],used);next;next=nextPackageItem(ctx,throwers,thrown,[],used)){
    thrown.push(next);used.add(next.throwerId);
  }
  return thrown;
}

/** Physical flash reach (m) and its pop window: a flash still in the air or popped under 0.5 s ago covers its spot. */
export const PACKAGE_FLASH_REACH=29;

export interface PackageFlashContext {
  /** Threats the entry will face, most likely first (the caller's lawful threat list). */
  readonly threats:readonly FpsPoint[];
  readonly cues:readonly PackageCue[];
  /** 0..1: how much lawful evidence says the site is held at all (beliefs, recent habits). */
  readonly siteEvidence:number;
  /** Flashes in the air, popping or being prepared by teammates. */
  readonly flashes:readonly FpsPoint[];
  /** This execute's molotovs and HEs: a flash complements them in part. */
  readonly others:readonly PackageItem[];
  readonly clockShare:number;
  /** Flashes this execute already threw. */
  readonly sent:number;
  /** What each flash after the first costs in the swing's wait. */
  readonly delayCost:number;
}

/** The best next execute flash, or undefined when none adds value (no count cap). */
export function nextPackageFlash(ctx:PackageFlashContext,throwers:readonly {id:string;point:FpsPoint;flash:number}[]):{point:FpsPoint;throwerId:string;value:number}|undefined {
  const carriers=throwers.filter(t=>t.flash>0).length;
  if(!carriers)return undefined;
  const keep=(.12+.2*Math.max(0,Math.min(1,ctx.clockShare)))*(1+.5/carriers);
  const delay=ctx.sent>0?ctx.delayCost:0;
  let best:{point:FpsPoint;throwerId:string;value:number}|undefined;
  ctx.threats.forEach((threat,rank)=>{
    let thrower:string|undefined,throwDistance=Infinity;
    for(const t of throwers){
      if(t.flash<=0)continue;
      const d=d2(t.point,threat);
      if(d<PACKAGE_FLASH_REACH&&d<throwDistance){thrower=t.id;throwDistance=d;}
    }
    if(!thrower)return;
    const own=(.5+.3*Math.max(0,Math.min(1,ctx.siteEvidence)))*packageRankOccupancy(rank)+packageCueStrength(ctx.cues,threat);
    const redundancy=ctx.flashes.reduce((sum,f)=>sum+Math.exp(-d2(f,threat)/6),0)
      +.35*ctx.others.reduce((sum,o)=>sum+Math.exp(-d2(o.point,threat)/6),0);
    const risk=.35*(throwDistance/PACKAGE_FLASH_REACH)**2;
    const value=own-redundancy-risk-keep-delay;
    if(value>0&&(!best||value>best.value))best={point:threat,throwerId:thrower,value};
  });
  return best;
}
