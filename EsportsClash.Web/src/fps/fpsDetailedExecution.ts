import { fpsAbilityUnit, type FpsExecutionChannel, type FpsSkillProfile } from './fpsSkillProfile.ts';
import { liveAimAngle, mouseSensitivityFromFactor } from './fpsLiveAim.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { LiveWeapon } from './fpsLiveWeapons.ts';

export interface FpsMentalState {setback:number;attentionDebt:number;exertion:number}
export interface FpsSkillDiagnostics {
  noticedAt:number;cueAt:number;responseAt:number;reactionDelay:number;preAimError:number;inputErrorSum:number;inputSamples:number;
  reportDelaySum:number;reports:number;throwErrorSum:number;throws:number;recoilSamples:number;recoilResidualSum:number;
  brakeDelay:number;peekError:number;planAssessments:number;commands:number;decisions:number;
  timingWindows:number;
  inputErrorSquareSum:number;trackingErrorSum:number;trackingSamples:number;flickAngleRemoved:number;fineAngleRemoved:number;
  coverChoices:number;coverExposureSum:number;followSpacing:number;entryReleaseDelay:number;commandDelay:number;planAssessmentDelay:number;
}
export const emptyFpsSkillDiagnostics=():FpsSkillDiagnostics=>({noticedAt:-1,cueAt:-1,responseAt:-1,reactionDelay:0,preAimError:0,inputErrorSum:0,inputSamples:0,reportDelaySum:0,reports:0,throwErrorSum:0,throws:0,recoilSamples:0,recoilResidualSum:0,brakeDelay:0,peekError:0,planAssessments:0,commands:0,decisions:0,timingWindows:0,inputErrorSquareSum:0,trackingErrorSum:0,trackingSamples:0,flickAngleRemoved:0,fineAngleRemoved:0,coverChoices:0,coverExposureSum:0,followSpacing:0,entryReleaseDelay:0,commandDelay:0,planAssessmentDelay:0});
export const ability=(p:FpsSkillProfile,key:FpsExecutionChannel,sniper=false)=>fpsAbilityUnit(p,key,sniper);
/** Visual reaction to a new enemy: about 0.195 s for the sharpest players up to about 0.63 s at the bottom of the scale. */
export const detailedReactionDelay=(p:FpsSkillProfile,sniper=false)=>.195+.435*Math.pow(1-ability(p,'reactions',sniper),1.15);
export function liveScorePressure(own: number, opponent: number, target: number, losses: number, composure: number, resilience: number): number {
  const gap = own - opponent;
  const late = Math.max(0, Math.min(1, (Math.max(own, opponent) - target + 5) / 4));
  const stakes = late * (.55 * Math.exp(-Math.abs(gap) / 3) + .45 * (opponent >= target - 1 ? 1 : 0));
  const setback = Math.min(1, losses / 5) * (.28 + .24 * (1 - Math.exp(-Math.max(0, -gap) / 4)));
  return Math.min(1, stakes * (1 - .78 * composure) + setback * (1 - .8 * resilience));
}

export function tickFpsMentalState(p:FpsSkillProfile,state:FpsMentalState,dt:number,speed:number,engaged:boolean,quiet:number,
  channels?:{stamina?:number;concentration?:number;resilience?:number}):FpsMentalState {
  const stamina=channels?.stamina??ability(p,'stamina'),focus=channels?.concentration??ability(p,'concentration'),
    resilience=channels?.resilience??ability(p,'resilience');
  return {setback:Math.max(0,state.setback-dt*(.018+resilience*.075)),
    attentionDebt:Math.max(0,Math.min(1,state.attentionDebt+dt*(quiet>18?(1-focus)*.008:engaged?-.04:-.012))),
    exertion:Math.max(0,Math.min(1,state.exertion+dt*(engaged||speed>2.5?.0015+(1-stamina)*.0015:-.003-stamina*.002)))};
}
export function detailedSenseInterval(p:FpsSkillProfile,state:FpsMentalState):number {
  return .08+(1-ability(p,'awareness'))*.24+state.attentionDebt*.18+state.setback*.14+state.exertion*.08;
}
export function detailedAimYaw(yaw:number,desired:number,p:FpsSkillProfile,phase:'flick'|'track'|'fine',dt:number,sniper=false,overshootBias=0,sensitivityFactor=1):number {
  const targetYaw=overshootBias&&(phase==='flick'||phase==='track')?liveAimAngle(desired+overshootBias):desired;
  const error=liveAimAngle(targetYaw-yaw),key=phase==='flick'?'flicking':phase==='track'?'tracking':'precision',skill=ability(p,key,sniper);
  const sens=mouseSensitivityFromFactor(sensitivityFactor);
  const speedScale=phase==='flick'?sens.turnScale:phase==='track'?sens.trackPanScale:1;
  const maxStep=(phase==='flick'?5.2+skill*6.8:phase==='track'?3.8+skill*5.2:2.4+skill*3.8)*speedScale*dt;
  const eased=error*(1-Math.exp(-(phase==='fine'?11+skill*20:(15+skill*11)*speedScale)*dt));
  return Math.abs(error)<.001?targetYaw:liveAimAngle(yaw+Math.max(-maxStep,Math.min(maxStep,eased)));
}
/** Symmetric input error has zero mean. No clipping of latent skill or favorable-outcome selection. */
export function detailedInputError(p:FpsSkillProfile,pressure:number,random:()=>number,sniper=false,consistency?:number,composure?:number):number {
  const precision=.001+(1-ability(p,'precision',sniper))*.016;
  const pressureNoise=pressure*(1-(composure??ability(p,'composure')))*.013;
  // Per-player hidden consistency (with match form) when the live simulation supplies it.
  const variance=.65+(1-(consistency??ability(p,'consistency')))*.7;
  return (random()+random()-1)*(precision+pressureNoise)*variance;
}
export const preparedAngleError=(p:FpsSkillProfile,random:()=>number,sniper=false)=>(random()*2-1)*(.004+(1-ability(p,'crosshairPlacement',sniper))*.16);
export function detailedThrowPoint(p:FpsSkillProfile,from:FpsPoint,target:FpsPoint,random:()=>number):FpsPoint {
  const radius=.08+(1-ability(p,'utilityExecution'))*(.4+Math.hypot(target.x-from.x,target.z-from.z)*.075);
  const angle=random()*Math.PI*2,r=Math.sqrt(random())*radius;
  return {x:target.x+Math.cos(angle)*r,z:target.z+Math.sin(angle)*r};
}
export function advanceDetailedRecoil(recoil:number,p:FpsSkillProfile,dt:number,age=Infinity):number {
  // Identical weapon impulses; the actor supplies compensation input between shots.
  const compensation=(.012+ability(p,'recoilControl')*.15)*Math.max(0,dt);
  return Math.sign(recoil)*Math.max(0,Math.abs(recoil)-compensation)*(age>.18?Math.exp(-10*Math.max(0,dt)):1);
}
export function detailedRecoilImpulse(weapon:LiveWeapon,burst:number):number {
  const magnitude=weapon==='rifle'?.018:weapon==='smg'?.012:weapon==='sniper'?.03:.006;
  return magnitude*(burst%6<3?1:-1);
}
