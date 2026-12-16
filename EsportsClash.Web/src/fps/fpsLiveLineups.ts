import type {FpsPoint} from './fpsSpatialWorld.ts';
import {FONTESSA_MAP_RUNTIME,distance} from './fpsLiveMap.ts';
import type {LiveMapRuntime} from './fpsLiveMapTypes.ts';
import {LIVE_GRENADE_WALL_RETENTION,LIVE_THROW_PHYSICS,LIVE_UTILITY_FUSES,computeLiveThrowAngles,launchLiveGrenade,liveGrenadeSightline,predictLiveGrenade,sameLiveGrenadeWallFace,stepLiveGrenade,type LiveGrenade,type LiveGrenadeKind,type LiveThrowStyle} from './fpsLiveGrenades.ts';
export {LIVE_AUTHORED_SMOKE_LINEUPS,type LiveSmokeLineup} from './fpsSmokeLineupDefinitions.ts';

export interface LiveSmokeSolution {
  target:FpsPoint;aimTarget?:FpsPoint;throwStyle:LiveThrowStyle;flightTime:number;forecast:LiveGrenade;launchYaw:number;launchPitch:number;isBankedPop?:boolean;
}
export const LIVE_SMOKE_SOLUTION_LIMITS=Object.freeze({maxRange:42,maxLaunchSpeed:32,maxLandingError:.6,maxFloorOffset:.45,candidates:24,cacheSize:256});
const solutionCache=new Map<string,LiveSmokeSolution|undefined>();
const copySolution=(solution:LiveSmokeSolution|undefined):LiveSmokeSolution|undefined=>solution?{...solution,target:{...solution.target},...(solution.aimTarget?{aimTarget:{...solution.aimTarget}}:{}),forecast:{...solution.forecast}}:undefined;

/** Solve only when the actor has reached its launch point. Each candidate style
 * tests at most 24 fixed arcs against authoritative static collision, then caches
 * by exact coordinates/height. No enemies, RNG, live utility or actor stats enter
 * this physical calculation; the caller applies its one skill error beforehand. */
export function solveLiveGrenadeThrow(
  kind:LiveGrenadeKind,
  from:FpsPoint,
  target:FpsPoint,
  height:number,
  preferredStyle?:LiveThrowStyle,
  maxError:number=kind==='flash'?2.5:3,
  runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME,
):LiveSmokeSolution|undefined {
  if(!Number.isFinite(from.x+from.z+target.x+target.z+height)||distance(from,target)>LIVE_SMOKE_SOLUTION_LIMITS.maxRange
    ||!runtime.walkable(from)||(kind==='smoke'&&!runtime.walkable(target)))return;
  const dist=distance(from,target),floor=runtime.terrain.groundHeight(target);
  // Check chest/head clearance above ground curbs/canals so only real walls/buildings force high-arc sky lobs.
  const unobstructed=liveGrenadeSightline({x:from.x,y:height,z:from.z},{x:target.x,y:Math.max(height-.15,floor+1.45),z:target.z},runtime);
  const styleOrder:LiveThrowStyle[]=preferredStyle
    ?(unobstructed
      ?[preferredStyle,'underhand','medium','standard','walk','overhead','jump','walk-jump','run-jump']
      :[preferredStyle,'underhand','medium','overhead','standard','walk','jump','walk-jump','run-jump']
    ).filter((v,i,a)=>a.indexOf(v)===i) as LiveThrowStyle[]
    :dist<7.8
      ?(unobstructed?['underhand','medium','standard','overhead']:['overhead','jump','medium','underhand'])
      :dist<12.2
        ?(unobstructed?['medium','standard','underhand','overhead']:['overhead','jump','medium','standard','underhand'])
        :dist<=24.5
          ?(unobstructed?['standard','medium','walk','overhead','jump']:['overhead','jump','standard','walk'])
          :dist<=26.5
            ?(unobstructed?['walk','standard','overhead','jump']:['overhead','jump','standard','walk'])
            :dist<=30.8
              ?['walk','jump','walk-jump','overhead']
              :dist<=36.2
                ?['jump','walk-jump','run-jump']
                :['walk-jump','run-jump','jump'];
  // 1cm buckets: sub-centimetre hand drift must not trigger a fresh arc search; landing differences are negligible.
  const q=(v:number)=>Math.round(v*100);
  const key=[runtime.id,kind,q(from.x),q(from.z),from.level??'',q(target.x),q(target.z),target.level??'',q(height),maxError,styleOrder[0],unobstructed?'clear':'blocked'].join(':');
  if(solutionCache.has(key))return copySolution(solutionCache.get(key));
  const targetEye={x:target.x,y:floor+1.5,z:target.z};
  const aimScales=kind!=='smoke'?[1]:dist>28?[1,.92,.84,.76,.68,.96,.88,.80,.72,.64,1.06,1.14]:[1,.92,.84,.76,.68,.96,.88,.80,.72,.64];
  const dirLen=Math.hypot(target.x-from.x,target.z-from.z)||1;
  const perpX=-(target.z-from.z)/dirLen,perpZ=(target.x-from.x)/dirLen;
  const flashMaxHeight=unobstructed?5.5:9.5;
  const trySolve=(lateralOffsets:readonly number[]):LiveSmokeSolution|undefined=>{
    let best:LiveSmokeSolution|undefined;
    let bestScore=Infinity;
    for(const throwStyle of styleOrder){
      const initial=launchLiveGrenade(-1,kind,'lineup','blue',from,target,0,false,throwStyle,height,{x:0,z:0},undefined,runtime);
      // High-arc overhead, jump, walk-jump, and run-jump throws clear multi-storey roofs across the map.
      const highArc=throwStyle==='overhead'||throwStyle==='jump'||throwStyle==='walk-jump'||throwStyle==='run-jump';
      const flights=kind==='flash'
        ?[1.45,1.3,1.15,.95,initial.detonateAt,...Array.from({length:17},(_,i)=>.6+i*.12)]
        :highArc
          ?[Math.min(3.2,dist/15.2+.28),...Array.from({length:25},(_,i)=>.7+i*.12),...(kind==='he'?Array.from({length:16},(_,i)=>.76+i*.12):[])]
          :unobstructed
            ?(kind==='smoke'&&dist>10
              ?[...Array.from({length:18},(_,i)=>1.05+i*.1),.75,.85,.95]
              :[...Array.from({length:24},(_,i)=>.45+i*.1)])
            :[Math.min(2.4,dist/19+.22),...Array.from({length:23},(_,i)=>.45+i*.1)];
      for(const lat of lateralOffsets){
        const baseTarget:FpsPoint=lat===0?target:{x:target.x+perpX*lat,z:target.z+perpZ*lat,level:target.level};
        for(const flightTime of flights){
          for(const scale of aimScales){
            const aimTarget:FpsPoint=scale===1&&lat===0?{...target}:{x:from.x+(baseTarget.x-from.x)*scale,z:from.z+(baseTarget.z-from.z)*scale,level:baseTarget.level};
            const grenade=launchLiveGrenade(-1,kind,'lineup','blue',from,aimTarget,0,false,throwStyle,height,{x:0,z:0},flightTime,runtime);
            if(Math.hypot(grenade.vx,grenade.vy,grenade.vz)>LIVE_SMOKE_SOLUTION_LIMITS.maxLaunchSpeed)continue;
            const forecast=predictLiveGrenade(grenade,0,runtime),floorOffset=forecast.y-floor,err=distance(forecast,target);
            // XZ alone accepts grenades bursting on an eight-metre roof above the entry.
            // Require settled ground smokes near destination floor, floor-impact fires, or clear air pop-flashes.
            const validLanding=kind==='smoke'
              ?err<=maxError&&floorOffset>=.04&&floorOffset<=LIVE_SMOKE_SOLUTION_LIMITS.maxFloorOffset+.1
              :kind==='flash'
                ?(err<=maxError&&floorOffset>=-.1&&floorOffset<=2.6)
                  ||(err<=maxError+2.5&&floorOffset>=.25&&floorOffset<=flashMaxHeight&&liveGrenadeSightline(forecast,targetEye,runtime))
                :kind==='he'
                  ?(err<=maxError&&floorOffset>=-.1&&floorOffset<=2.6)
                    ||(err<=maxError+(unobstructed?0:1.2)&&floorOffset>=.04&&floorOffset<=(unobstructed?4.5:7.5)&&liveGrenadeSightline(forecast,targetEye,runtime))
                  :err<=maxError&&floorOffset>=.04&&floorOffset<=1.0;
            if(!validLanding)continue;
            const airAirburst=kind==='flash'?floorOffset>5.5:kind==='he'?floorOffset>2.6:false;
            const score=airAirburst?100+err:err;
            if(kind==='smoke'&&err>=bestScore)continue;
            if((kind==='flash'||kind==='he')&&score>=bestScore)continue;
            const angles=computeLiveThrowAngles(grenade);
            best={target:{...target},aimTarget:{...aimTarget},throwStyle,flightTime,forecast,launchYaw:angles.yaw,launchPitch:angles.pitch};
            bestScore=score;
            if((kind==='flash'||kind==='he')&&!airAirburst)break;
            if(kind!=='smoke'&&kind!=='flash'&&kind!=='he')break;
            if(kind==='smoke'&&bestScore<=.28&&(!unobstructed||angles.pitch<.52||highArc))break;
          }
          if(best&&((kind==='flash'||kind==='he')?bestScore<100:kind==='smoke'?(bestScore<=.28&&(!unobstructed||best.launchPitch<.52||highArc)):true))break;
        }
        if(best&&((kind==='flash'||kind==='he')?bestScore<100:kind==='smoke'?(bestScore<=.28&&(!unobstructed||best.launchPitch<.52||highArc)):true))break;
      }
      if(best&&((kind==='flash'||kind==='he')?bestScore<100:true))break;
    }
    return best;
  };
  let solution=trySolve([0]);
  if(!solution&&kind==='smoke')solution=trySolve([-.5,.5,-.9,.9]);
  if(solutionCache.size>=LIVE_SMOKE_SOLUTION_LIMITS.cacheSize)solutionCache.delete(solutionCache.keys().next().value!);
  solutionCache.set(key,copySolution(solution));
  return copySolution(solution);
}

export function solveLiveSmokeThrow(
  from:FpsPoint,target:FpsPoint,height:number,preferredStyle?:LiveThrowStyle,
  maxError:number=LIVE_SMOKE_SOLUTION_LIMITS.maxLandingError,runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME,
):LiveSmokeSolution|undefined {
  return solveLiveGrenadeThrow('smoke',from,target,height,preferredStyle,maxError,runtime);
}

export interface LiveWallBankAim {
  wallId: string;
  axis: 'x' | 'z';
  face: number;
  aim: FpsPoint;
}

/** Reflect an effect point across currently mapped collision faces using the game's velocity loss. */
export function liveWallBankAims(from: FpsPoint, target: FpsPoint, height: number, runtime: LiveMapRuntime): LiveWallBankAim[] {
  const reach = LIVE_THROW_PHYSICS.banked.maxRange;
  const faces: (LiveWallBankAim & {range: number})[] = [];
  for (const wall of runtime.collisionSolidsAt(from, target, reach / 2)) {
    if (wall.height < height - .2 || (wall.baseY ?? 0) > height + 1.5) continue;
    const planes = [
      {axis: 'x', other: 'z', face: wall.minX - .09, sign: -1, min: wall.minZ, max: wall.maxZ},
      {axis: 'x', other: 'z', face: wall.maxX + .09, sign: 1, min: wall.minZ, max: wall.maxZ},
      {axis: 'z', other: 'x', face: wall.minZ - .09, sign: -1, min: wall.minX, max: wall.maxX},
      {axis: 'z', other: 'x', face: wall.maxZ + .09, sign: 1, min: wall.minX, max: wall.maxX},
    ] as const;
    for (const {axis, other, face, sign, min, max} of planes) {
      if ((from[axis] - face) * sign <= .3 || (target[axis] - face) * sign <= .15) continue;
      const aim = {...target, [axis]: face + (face - target[axis]) / LIVE_GRENADE_WALL_RETENTION};
      const range = distance(from, aim);
      if (range > reach || range < 2) continue;
      const along = (face - from[axis]) / (aim[axis] - from[axis]);
      const hit = from[other] + (aim[other] - from[other]) * along;
      if (hit <= min + .08 || hit >= max - .08) continue;
      faces.push({wallId: wall.id, axis, face, aim, range});
    }
  }
  return faces.sort((a, b) => a.range - b.range).slice(0, 4);
}

const wallBankForecasts = new WeakMap<LiveMapRuntime, Map<string, LiveGrenade | undefined>>();

/** Check a bounded, nominal bank against static collision. The live throw still has its own hand error. */
export function previewLiveWallBank(kind: LiveGrenadeKind, from: FpsPoint, aim: FpsPoint, height: number, flight: number,
  face: LiveWallBankAim, runtime: LiveMapRuntime, arrivalY: number): LiveGrenade | undefined {
  let cache = wallBankForecasts.get(runtime);
  if (!cache) wallBankForecasts.set(runtime, cache = new Map());
  const key = [kind, from.x, from.z, from.level, aim.x, aim.z, aim.level, height, flight, face.wallId, face.axis, face.face, arrivalY].join('|');
  if (cache.has(key)) return cache.get(key);
  const result = traceLiveWallBank(kind, from, aim, height, flight, face, runtime, arrivalY);
  if (cache.size >= 512) cache.delete(cache.keys().next().value!);
  cache.set(key, result);
  return result;
}

function traceLiveWallBank(kind: LiveGrenadeKind, from: FpsPoint, aim: FpsPoint, height: number, flight: number,
  face: LiveWallBankAim, runtime: LiveMapRuntime, arrivalY: number): LiveGrenade | undefined {
  const grenade = launchLiveGrenade(-1, kind, '', 'blue', from, aim, 0, false, 'banked', height, {x: 0, z: 0}, flight, runtime, arrivalY);
  let hitWall = false;
  const {detonateAt} = grenade;
  if (kind === 'incendiary' && detonateAt >= LIVE_UTILITY_FUSES.fireAirFuse - 1 / 30) return;
  for (let at = 0; at < detonateAt - 1e-8; at += 1 / 30) {
    const wall = stepLiveGrenade(grenade, Math.min(1 / 30, detonateAt - at), runtime);
    if (!wall) continue;
    if (hitWall || !sameLiveGrenadeWallFace(wall,face)) return;
    hitWall = true;
  }
  return hitWall ? grenade : undefined;
}
