import type {FpsPoint} from './fpsSpatialWorld.ts';
import {distance,FONTESSA_MAP_RUNTIME} from './fpsLiveMap.ts';
import type {LiveMapRuntime} from './fpsLiveMapTypes.ts';

/** Mutable only through `applyFpsBalance`. */
export const LIVE_C4_RULES={radius:30,safeDistance:32,maxDamage:540,coverScale:.44,armorScale:.86};
/** Same physical blast for both forces; walls and actual elevation attenuate it. */
export function liveC4Damage(bomb:FpsPoint,target:FpsPoint,armor:number,crouch=false,feetY?:number,runtime:LiveMapRuntime=FONTESSA_MAP_RUNTIME):number {
 const targetFeet=feetY??runtime.terrain.groundHeight(target);
 const sourceY=runtime.terrain.groundHeight(bomb)+.15,targetY=targetFeet+(crouch?.7:1.0);
 const range=Math.hypot(distance(bomb,target),targetY-sourceY);
 if(range>=LIVE_C4_RULES.radius)return 0;
 const cover=runtime.sightline(bomb,target,sourceY,targetY)?1:LIVE_C4_RULES.coverScale;
 const falloff=Math.pow(1-range/LIVE_C4_RULES.radius,1.35);
 return LIVE_C4_RULES.maxDamage*falloff*cover*(armor>0?LIVE_C4_RULES.armorScale:1);
}
