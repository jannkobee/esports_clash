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

/** Temporary flank responsibility, scored continuously from lawful team state, info, and player identity.
 * Only physical/objective impossibilities reject upfront; tactical risks weigh smoothly against initiative & autonomy. */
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
  const pairedEntry=actor.tradeFor?mates.find(a=>a.id===actor.tradeFor):undefined;
  const nearestMate=Math.min(...mates.map(a=>distance(actor,a)));
  const closestOther=Math.min(...mates.map(a=>distance(a,point)));
  const advantage=closestOther-distance(actor,point);
  const positioned=context.nearMid||advantage>5||context.committed;

  // Continuous risk costs (instead of hard bans) weighted by player freedom/autonomy.
  const freedom=(clamp(context.initiative)+clamp(context.autonomy))*.5;
  const risks:{cost:number;reason:string}[]=[];
  if(!cover.length)risks.push({cost:1.45-freedom*.35,reason:'Leaving would isolate the carrier'});
  if(pairedEntry&&distance(actor,pairedEntry)<10)risks.push({cost:1.35-freedom*.35,reason:'Preserve the active entry trade pair'});
  if(actor.duty!=='lurker'&&!positioned)risks.push({cost:1.05-freedom*.3,reason:'No distinct route opportunity from the main group'});
  if(actor.duty!=='lurker'&&!context.committed&&!context.mainGroupEngaged&&context.rotationEvidence<=0){
    risks.push({cost:1.15-freedom*.35,reason:'No team contact or rotation to exploit yet'});
  }
  if(context.groupedRush&&!context.committed&&nearestMate<10){
    risks.push({cost:1.25-freedom*.35,reason:'Keep the assembled rush tradeable'});
  }
  const totalRisk=risks.reduce((s,r)=>s+Math.max(0,r.cost),0);
  const topRisk=risks.sort((a,b)=>b.cost-a.cost)[0];

  const preference=(clamp(context.initiative)+clamp(context.autonomy))*.45;
  const score=(actor.duty==='lurker'?.95:0)+(context.committed?.65:0)
    +clamp((advantage+3)/14)*.65+(context.nearMid?.35:0)+clamp(nearestMate/18)*.25
    +clamp(context.rotationEvidence)*.5+preference-travelSeconds*.045-context.exposure*.05
    -(1-clamp(actor.hp/100))*.35-totalRisk;
  return {
    eligible:score>.55,
    score,
    reason:score>.55?'Position and carrier support permit an independent route':(topRisk?.reason??'Main-group contribution has greater value'),
  };
}
