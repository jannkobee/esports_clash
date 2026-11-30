import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { FpsRoundDuty } from './fpsRoundResponsibilities.ts';

export interface LiveFlankParticipant extends FpsPoint {
  id:string;
  duty:FpsRoundDuty;
  hp:number;
  ammo:number;
  bomb:boolean;
  tradeFor?:string;
}

export interface LiveFlankOpportunityContext {
  actor:LiveFlankParticipant;
  allies:readonly LiveFlankParticipant[];
  point:FpsPoint;
  travelSeconds:number;
  returnSeconds:number;
  exposure:number;
  remaining:number;
  initiative:number;
  autonomy:number;
  rotationEvidence:number;
  nearMid:boolean;
  committed:boolean;
  groupedRush:boolean;
  /** The main group is working an execute, so defenders are likely to move. */
  mainGroupEngaged?:boolean;
}

export interface LiveFlankOpportunity {
  eligible:boolean;
  score:number;
  reason:string;
}

const distance=(a:FpsPoint,b:FpsPoint)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(value:number)=>Math.max(0,Math.min(1,value));

/** Temporary flank responsibility, evaluated from teammate state and personal observations only. */
export function evaluateLiveFlankOpportunity(context:LiveFlankOpportunityContext):LiveFlankOpportunity {
  const {actor,point,travelSeconds,returnSeconds,remaining}=context;
  const reject=(reason:string):LiveFlankOpportunity=>({eligible:false,score:0,reason});
  if(actor.bomb)return reject('Carrier retains the objective');
  if(actor.hp<=0||actor.ammo<=0)return reject('Cannot contribute to a flank fight');
  if(!Number.isFinite(travelSeconds)||!Number.isFinite(returnSeconds))return reject('Route is unreachable');
  const actionMargin=5.2+Math.min(6,remaining*.12);
  if(travelSeconds+returnSeconds+actionMargin>=remaining)return reject('Cannot contribute before the objective deadline');

  const mates=context.allies.filter(a=>a.id!==actor.id&&a.hp>0);
  const carrier=mates.find(a=>a.bomb);
  if(!carrier)return reject('No supported carrier to coordinate with');
  const cover=mates.filter(a=>a.id!==carrier.id&&a.ammo>0&&distance(a,carrier)<14);
  if(!cover.length)return reject('Leaving would isolate the carrier');
  const pairedEntry=actor.tradeFor?mates.find(a=>a.id===actor.tradeFor):undefined;
  if(pairedEntry&&distance(actor,pairedEntry)<10)return reject('Preserve the active entry trade pair');

  const nearestMate=Math.min(...mates.map(a=>distance(actor,a)));
  const closestOther=Math.min(...mates.map(a=>distance(a,point)));
  const advantage=closestOther-distance(actor,point);
  const positioned=context.nearMid||advantage>5||context.committed;
  if(actor.duty!=='lurker'&&!positioned)return reject('No distinct route opportunity from the main group');
  // Position alone is not a reason: someone else's flank needs a rotation to cut or a main-group hit to time.
  if(actor.duty!=='lurker'&&!context.committed&&!context.mainGroupEngaged&&context.rotationEvidence<=0)
    return reject('No team contact or rotation to exploit yet');
  if(context.groupedRush&&!context.committed&&nearestMate<10)return reject('Keep the assembled rush tradeable');

  const preference=(clamp(context.initiative)+clamp(context.autonomy))*.35;
  // The round-job allocator already weighed this player's tendencies when it named the lurker, so the
  // duty carries most of the weight and personality only shifts it.
  const score=(actor.duty==='lurker'?.95:0)+(context.committed?.65:0)
    +clamp((advantage+3)/14)*.65+(context.nearMid?.35:0)+clamp(nearestMate/18)*.25
    +clamp(context.rotationEvidence)*.5+preference-travelSeconds*.045-context.exposure*.05
    -(1-clamp(actor.hp/100))*.35;
  return {
    eligible:score>.55,
    score,
    reason:score>.55?'Position and carrier support permit an independent route':'Main-group contribution has greater value',
  };
}
