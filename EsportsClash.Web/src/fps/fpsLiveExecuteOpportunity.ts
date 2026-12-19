export type LiveExecuteStyle = 'prepared'|'contact'|'fast'|'partial'|'staged';

export interface LiveExecuteOpportunityContext {
  entryReady:boolean;
  entryNear:boolean;
  supportCount:number;
  grouped:number;
  allies:number;
  carrierSeconds:number;
  remaining:number;
  knownDefenders:number;
  pressure:number;
  advantage:number;
  quiet:boolean;
  utilityCount:number;
  smokeCount:number;
  coverCount:number;
  utilityAge:number;
  /** Readiness and usefulness of a flash for this entry, 0..1. */
  entryFlashValue?:number;
  aggression:number;
  utilityPreference:number;
  prior?:LiveExecuteStyle;
  /** The carrier is close enough to the site to follow the entry (default true). */
  carrierReady?:boolean;
  /** What the execute's grenades are worth here, net of keeping them and of the time they take (owner, 2026-12-19).
   *  It replaces the count of smokes in hand: carrying utility is no reason to throw it. */
  utilityWorth?:number;
}

export interface LiveExecuteOpportunity {
  style:LiveExecuteStyle;
  reason:string;
  releaseNow:boolean;
  skipSmokes:boolean;
  skipBurn:boolean;
  /** What each flash after the first costs in the swing's wait: none for a prepared execute (P9). */
  flashDelayCost:number;
}

/** Execution choices use communicated team state and local evidence, never hidden defenders.
 * All styles stay open and compete by continuous score; only physical readiness limits instant breach. */
export function evaluateLiveExecuteOpportunity(c:LiveExecuteOpportunityContext):LiveExecuteOpportunity {
  const canCommit=c.entryReady&&c.entryNear&&(c.supportCount>0||c.allies===1)&&c.carrierReady!==false
    &&Number.isFinite(c.carrierSeconds)&&c.carrierSeconds+5<c.remaining;
  const urgency=Number.isFinite(c.carrierSeconds)?Math.max(0,Math.min(1.5,1-(c.remaining-c.carrierSeconds-5)/25)):0;
  const support=Math.min(2,c.supportCount);
  const localAdvantage=Math.max(0,c.advantage)*(.45+.10*support);
  const opening=Math.min(1,c.coverCount)*support/2*Math.exp(-c.carrierSeconds/9)*(1+Math.min(1,c.utilityAge/3))*(.55+c.aggression);
  const preference=(style:LiveExecuteStyle)=>c.prior===style?(style==='fast'?.9:.35):0;
  const notReadyPenalty=canCommit?0:3.8;
  const options:{style:LiveExecuteStyle;score:number;reason:string}[]=[
    // Utility is a situational choice: the prepared execute earns only what its grenades are worth now, and an entry that
    // is not ready holds every style back alike rather than defaulting the team into a full set piece.
    {style:'prepared',score:1+c.utilityPreference*.7+c.pressure*.7+(c.utilityWorth??Math.min(2,c.smokeCount)*.2)*(c.utilityWorth===undefined?1:2)-(c.quiet&&c.knownDefenders===0?.35:0)-notReadyPenalty,
      reason:'Establish cover and clear credible defender holds before committing'},
    {style:'contact',score:.4+support*.25+(c.quiet?.75:-.95)+(c.utilityCount===0?1.15:0)-Math.min(2,c.smokeCount)*(c.quiet?.1:.25)-c.knownDefenders*.75-c.pressure*1.8-notReadyPenalty,
      reason:'A supported quiet entry is in position with no current evidence demanding utility'},
    {style:'fast',score:.5+c.aggression*.65+localAdvantage+opening+urgency*1.5+support*.4-c.pressure*.35-notReadyPenalty,
      reason:'A ready pair can exploit cover, numbers or time before the defense resets'},
    {style:'partial',score:.5+Math.min(2,c.coverCount)*.65+(c.utilityCount===0?1:0)
        +Math.min(1,c.utilityAge/5)*.55+(c.coverCount===0&&c.utilityCount>0&&!(c.utilityAge>3&&c.smokeCount===0)?-.95:0)+urgency-c.pressure*.25-notReadyPenalty,
      reason:'Use the cover already established and the equipment still available'},
    {style:'staged',score:.6+support*.25+(c.knownDefenders<=1?.55:-.6)+(c.grouped<c.allies&&c.grouped>=2?.35:-1.05)+c.aggression*.4-c.pressure*.2-notReadyPenalty,
      reason:'A supported front pair can clear the first section while the remaining players close'},
  ];
  const chosen=options
    .sort((a,b)=>(b.score+preference(b.style))-(a.score+preference(a.style)))[0];
  const flashBenefit=(c.entryFlashValue??Number(c.utilityCount>0))*(1.1+.6*Math.min(1,c.pressure));
  const conversionValue=.5+.18*support+.18*localAdvantage+urgency;
  const wantsFlash=flashBenefit>conversionValue&&!(c.utilityAge>=2.2&&c.coverCount>0);
  const immediate=chosen.style==='contact'||chosen.style==='staged'
    ||((chosen.style==='partial'||chosen.style==='fast')&&!wantsFlash);
  return {
    style:chosen.style,reason:chosen.reason,releaseNow:canCommit&&immediate,
    skipSmokes:chosen.style!=='prepared',
    skipBurn:chosen.style!=='prepared',flashDelayCost:chosen.style==='prepared'?0:.3,
  };
}
