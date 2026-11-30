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
  aggression:number;
  utilityPreference:number;
  prior?:LiveExecuteStyle;
  /** The carrier is close enough to the site to follow the entry (default true). */
  carrierReady?:boolean;
}

export interface LiveExecuteOpportunity {
  style:LiveExecuteStyle;
  reason:string;
  releaseNow:boolean;
  skipSmokes:boolean;
  skipBurn:boolean;
  maxFlashes:number;
}

/** Execution choices use communicated team state and local evidence, never hidden defenders. */
export function evaluateLiveExecuteOpportunity(c:LiveExecuteOpportunityContext):LiveExecuteOpportunity {
  // No style commits the entry while the device is still far behind it.
  const canCommit=c.entryReady&&c.entryNear&&(c.supportCount>0||c.allies===1)&&c.carrierReady!==false
    &&Number.isFinite(c.carrierSeconds)&&c.carrierSeconds+5<c.remaining;
  const urgency=Math.max(0,1-(c.remaining-c.carrierSeconds-5)/25);
  const support=Math.min(2,c.supportCount);
  const preference=(style:LiveExecuteStyle)=>c.prior===style?(style==='fast'?.9:.35):0;
  const options:{style:LiveExecuteStyle;score:number;allowed:boolean;reason:string}[]=[
    {style:'prepared',score:1+c.utilityPreference*.7+c.pressure*.7+Math.min(2,c.smokeCount)*.2,
      allowed:true,reason:'Establish cover and clear credible defender holds before committing'},
    // "Quiet" is true for nearly every entry before first contact, so it cannot outweigh smokes in hand:
    // a dry take is for an entry without grenades or one already covered, not the default.
    {style:'contact',score:.4+support*.25+(c.quiet?.7:0)+(c.utilityCount===0?1:0)-Math.min(2,c.smokeCount)*.15-c.pressure*1.8,
      allowed:canCommit&&c.quiet&&c.knownDefenders===0&&c.pressure<.3,
      reason:'A supported quiet entry is in position with no current evidence demanding utility'},
    {style:'fast',score:.5+c.aggression*.6+Math.max(0,c.advantage)*.6+urgency*1.5+support*.4-c.pressure*.35,
      allowed:canCommit&&(c.advantage>0||urgency>.35||c.prior==='fast'),
      reason:'A ready entry pair can exploit the numbers or clock before the defense resets'},
    {style:'partial',score:.5+Math.min(2,c.coverCount)*.65+(c.utilityCount===0?1:0)
        +Math.min(1,c.utilityAge/5)*.5+urgency-c.pressure*.25,
      allowed:canCommit&&(c.coverCount>0||c.utilityCount===0||c.utilityAge>3&&c.smokeCount===0),
      reason:'Use the cover already established and the equipment still available'},
    {style:'staged',score:.6+support*.25+(c.knownDefenders<=1?.5:0)+c.aggression*.3-c.pressure*.2,
      allowed:canCommit&&c.grouped<c.allies&&c.grouped>=2&&c.knownDefenders<=c.grouped,
      reason:'A supported front pair can clear the first section while the remaining players close'},
  ];
  const chosen=options.filter(option=>option.allowed)
    .sort((a,b)=>(b.score+preference(b.style))-(a.score+preference(a.style)))[0];
  const immediate=chosen.style==='contact'||chosen.style==='staged'
    ||((chosen.style==='partial'||chosen.style==='fast')&&(c.utilityCount===0||(c.utilityAge>=2.2&&c.coverCount>0)));
  return {
    style:chosen.style,reason:chosen.reason,releaseNow:canCommit&&immediate,
    skipSmokes:chosen.style!=='prepared',
    skipBurn:chosen.style!=='prepared',maxFlashes:chosen.style==='prepared'?2:1,
  };
}
