import type { LiveIntelAssessment } from './fpsLiveIntel.ts';
import { evaluateAttackVsSaveEV, evaluateRetakeVsSaveEV, liveOutnumbered } from './fpsLiveSidePriorities.ts';
import type { LiveRotationRead, LiveTacticalBelief } from './fpsLiveTacticalMind.ts';
import { selectFpsEpisodeOption } from './fpsDecisionEpisode.ts';

export type LiveTacticalOption = 'continue'|'contact'|'execute'|'split'|'rotate'|'regroup'|'probe'|'contain'|'reinforce'|'retake'|'save'|'fake';
export interface LiveOpportunitySite {
  site:'A'|'B';
  near:number;
  supported:boolean;
  ready:number;
  travelSeconds:number;
  carrierSeconds:number;
  splitReady:boolean;
  utility:number;
  uncertainty:number;
  delayed:boolean;
  defenders:number;
  availableResponders:number;
  /** Players free for an information pair (defaults to availableResponders). */
  probeResponders?:number;
}
export interface LiveTacticalOpportunity {
  id:string;
  kind:LiveTacticalOption;
  site?:'A'|'B';
  score:number;
  eligible:boolean;
  reason:string;
  rejection?:string;
  travelSeconds:number;
}
export interface LiveCrossingOption {
  id: string;
  site: 'A' | 'B';
  read: LiveRotationRead;
  travelSeconds: number;
  coverageGap: number;
  supported: boolean;
}
export interface LiveOpportunityContext {
  /** The caller's round-stable preference draw among eligible calls instead of taking the best (RM-P0-2). */
  episode?:{seed:number;temperature:number};
  attacking:boolean;
  planted:boolean;
  bombCarried:boolean;
  bombSite?:'A'|'B';
  observedBombSite?:'A'|'B';
  observedBombConfidence?: number;
  observedBombAge?: number;
  currentSite:'A'|'B';
  remaining:number;
  alive:number;
  enemies:number;
  assessment:LiveIntelAssessment;
  sites:readonly LiveOpportunitySite[];
  midControlled:boolean;
  /** Lawful per-area zone control certainty (0..1) from cleared forward/mid zones. */
  clearedZones?:Partial<Record<'A'|'B'|'Mid',number>>;
  recentLosses:number;
  exploitSite?:'A'|'B';
  /** Kit-adjusted interaction time, excluding travel. */
  defuseSeconds?:number;
  retakeTravelSeconds?:number;
  activeDefuse:boolean;
  quietSeconds?:number;
  current?:{id:string;age:number;active:boolean;participantsAvailable:boolean};
  /** CT only: every remaining attacker freshly seen on this site (lawful sightings). */
  allLocatedSite?:'A'|'B';
  /**
   * CT pre-plant only: this round's own losses per site, each fading with time (a fresh death counts about 1).
   * A teammate's death is public; it keeps a rotation onto that site worth continuing after the fallen-site
   * call that started it.
   */
  siteLosses?:Partial<Record<'A'|'B',number>>;
  /**
   * CT only: how recently every remaining attacker was located on a site, 1 when fresh and fading over seconds.
   * Opponents do not vanish when they leave sight: a rotation onto where they were all seen keeps its reason.
   */
  locatedRecency?:Partial<Record<'A'|'B',number>>;
  /**
   * Opponent utility the team lawfully heard or saw this round, per area, decaying (fpsLiveUtilityRead; about 1
   * for one fresh smoke, more for an execute's mix). It says where the other side is working, not who or how many.
   */
  utilityPressure?:Partial<Record<'A'|'B'|'Mid',number>>;
  /** What that utility was, for the call's reason ("smokes, flashes"). */
  utilityKinds?:Partial<Record<'A'|'B'|'Mid',string>>;
  /** CT only: the site the attackers have favoured in recent observed rounds. */
  tendencySite?:'A'|'B';
  /**
   * CT pre-plant only, 0..1: how often the attackers have drawn the first fight on one site and planted on the
   * other in recent rounds, read through the caller's adaptation. Discounts weak rotation signals (utility,
   * forecasts, a lone sound), never sightings, the device or losses.
   */
  fakeRead?:number;
  /** CT post-plant and T pre-plant: mean surviving weapon value relative to a full rifle buy (0..1.2). */
  gearValueRatio?:number;
  /** CT post-plant and T pre-plant: round stakes multiplier (1.0 normal, >1.5 on pistol, half-end, or match point). */
  roundStakes?:number;
  /** False while a recent information pair is still on cooldown (default true). */
  probeReady?:boolean;
  /** Seconds a plant takes (default 3). */
  plantSeconds?:number;
  /** Share of living teammates with another within trade range, 0..1 (default 1). */
  paired?:number;
  /**
   * T pre-plant (P6): how the defenders have answered this team's fakes, read from its own lawful forecasts
   * ((answered + 0.5) / (tries + 1), 0.5 with no history).
   */
  fakeResponsiveness?:number;
  /** T pre-plant (P6/P13): what the grenades a fake would spend are worth kept for the team's plan. */
  fakeUtilityCost?:number;
  /**
   * Team plan and caller tendencies, 0..1. The optional caller tendencies default to 0.5, where
   * they leave the score unchanged.
   */
  identity:{aggression:number;structure:number;adaptation:number;information:number;patience:number;economy:number;
    rotation?:number;uncertainty?:number;advantageProtection?:number;lateRound?:number;timeManagement?:number;
    saveCalling?:number;regroup?:number;risk?:number;deception?:number};
  priorSite?:'A'|'B';
  priorKind?:LiveTacticalOption;
  priorBonus?:Partial<Record<string,number>>;
  prospectiveBonus?:Partial<Record<string,number>>;
  learnedPrior?:(kind:LiveTacticalOption)=>number;
  forecast?:Pick<LiveTacticalBelief,'area'|'signal'>&Partial<Pick<LiveTacticalBelief,'rotations'>>;
  crossings?:readonly LiveCrossingOption[];
}

// Defaults and the transient regroup carry no commitment bonus or hysteresis.
const DEFAULT_OPTIONS:ReadonlySet<LiveTacticalOption>=new Set(['continue','contain','regroup']);

/** Decisions use observed evidence and reachable allied routes. No enemy actor state is accepted. */
export function evaluateLiveTacticalOpportunities(ctx:LiveOpportunityContext):{
  selected:LiveTacticalOpportunity;candidates:LiveTacticalOpportunity[];
} {
  const options:LiveTacticalOpportunity[]=[];
  const advantage=ctx.alive-ctx.enemies;
  const singleContactWeight=1/Math.sqrt(Math.max(1,ctx.enemies));
  const deviceConfidence=ctx.observedBombSite?(ctx.observedBombConfidence??1):0;
  const identity=ctx.identity;
  const lean=(value:number|undefined)=>(value??.5)-.5;
  const rotation=lean(identity.rotation),uncertainty=lean(identity.uncertainty);
  // A caller comfortable late in the round feels the clock later; a careful time manager keeps more buffer.
  const urgentBelow=30-lean(identity.lateRound)*12;
  const clockBuffer=5+lean(identity.timeManagement)*3;
  const planting=ctx.plantSeconds??3;
  const add=(kind:LiveTacticalOption,site:'A'|'B'|undefined,score:number,reason:string,rejection?:string,travelSeconds=0,id=site?`${kind}:${site}`:kind)=>{
    const checkingCrossing=id.startsWith('probe:crossing:');
    const prior=(ctx.priorKind===kind?.3:0)+(!checkingCrossing&&site&&ctx.priorSite===site?.2:0)+(ctx.priorBonus?.[id]??ctx.priorBonus?.[kind]??0);
    const prospective=Math.max(-0.8,Math.min(0.9,ctx.prospectiveBonus?.[id]??ctx.prospectiveBonus?.[kind]??0));
    // Defaults (keep the opening plan, hold the setup) are not commitments and do not resist change.
    options.push({id,kind,site,score:score+prior+prospective+(ctx.learnedPrior?.(kind)??0),reason,
      eligible:!rejection,...(rejection?{rejection}:{}),travelSeconds});
  };
  if(ctx.planted){
    if(ctx.attacking){
      add('continue',ctx.bombSite,5,'Protect the plant through complementary angles');
    }else{
      const cost=ctx.defuseSeconds??Infinity;
      const slack=ctx.remaining-cost;
      const hopeless=!Number.isFinite(cost)||slack<0;
      const clockRejection='Too little time to finish the defuse';
      const site=ctx.bombSite??ctx.currentSite;
      const useEv=ctx.gearValueRatio!==undefined;
      const ev=useEv?evaluateRetakeVsSaveEV({
        alive:ctx.alive,enemies:ctx.enemies,remaining:ctx.remaining,defuseSeconds:cost,
        gearValueRatio:ctx.gearValueRatio!,roundStakes:ctx.roundStakes??1,
        economyPriority:identity.economy,aggression:identity.aggression,
      }):undefined;
      const retakeScore=ev?ev.retakeScore:4+Math.min(2,Math.max(0,slack)/10)+Math.max(-1,advantage*.35)
        +identity.aggression*.5;
      add('retake',site,retakeScore,
        ctx.activeDefuse?'Cover the active defuse':'Assemble reachable routes and contest the device',
        hopeless?clockRejection:undefined,ctx.retakeTravelSeconds);
      const expensive=!useEv&&ctx.alive<=2&&ctx.enemies>=ctx.alive+2&&slack<5;
      const saveScore=hopeless?12:ev?ev.saveScore:expensive?6.5+identity.economy:1+identity.economy;
      add('save',site,saveScore,
        hopeless?clockRejection
          :ev&&ev.saveScore>ev.retakeScore?'Expected retake odds favor preserving equipment for next round':'Retake has little slack and an unfavorable isolated contest',
        !hopeless&&(ctx.activeDefuse||ctx.enemies===0)?'A viable objective is already being completed':undefined);
    }
  }else if(ctx.attacking){
    // Outnumbered (lawful counts), an unsupported contact or a split costs more than the local numbers suggest,
    // while a regroup or a full utility-backed hit keeps the trades. The caller's risk appetite sets how much.
    const outnumbered=liveOutnumbered(ctx.alive,ctx.enemies);
    const riskLean=lean(identity.risk);
    const manDownContact=outnumbered*Math.max(.3,1.5-identity.aggression*.6-riskLean*.6);
    const manDownSplit=outnumbered*Math.max(.2,.9-riskLean*.4);
    const staleContinue=ctx.current?.id===`continue:${ctx.currentSite}`&&ctx.current.age>4;
    const midRoundUrgency=ctx.remaining<65?Math.min(1.0,(65-ctx.remaining)/35):0;
    add('continue',ctx.currentSite,(ctx.current?.active?(staleContinue?2.3:3.1):1.8)-midRoundUrgency,'Keep taking useful space while retaining the opening intention');
    for(const s of ctx.sites){
      const evidence=ctx.assessment[s.site];
      const opposite=ctx.assessment[s.site==='A'?'B':'A'];
      const otherSite=s.site==='A'?'B':'A';
      const forecast=ctx.forecast;
      const incoming=forecast?.rotations?.find(read=>read.area===s.site);
      const oppositeIncoming=forecast?.rotations?.find(read=>read.area===otherSite);
      const expectedResistance=forecast?(forecast.signal[s.site]*.6+forecast.area[s.site]/Math.max(1,ctx.enemies)*.55):0;
      const forecastPivot=forecast?(forecast.signal[otherSite]-forecast.signal[s.site])*.7:0;
      const margin=ctx.remaining-Math.max(s.carrierSeconds,s.travelSeconds)-clockBuffer;
      const infeasible=!ctx.bombCarried?'Recover the device before calling an attack'
        :margin<0?'Travel and plant exceed the round clock':undefined;
      // Defender utility on an approach (a delaying molotov, a smoke on the choke) says the site is watched.
      const ctUtil=ctx.utilityPressure?.[s.site]??0,ctUtilThere=ctx.utilityPressure?.[otherSite]??0;
      const hereCleared=ctx.clearedZones?.[s.site]??0,otherCleared=ctx.clearedZones?.[otherSite]??0;
      const midCtrl=Math.max(ctx.midControlled?0.7:0,ctx.clearedZones?.Mid??0);
      const weakDefenseHere=hereCleared*Math.max(0,1-evidence.strength*2.2)*Math.max(0,1-ctUtil*1.4);
      const weakDefenseOther=otherCleared*Math.max(0,1-opposite.strength*2.2)*Math.max(0,1-ctUtilThere*1.4);
      const supportedAdvance=Number(s.supported)*Math.min(1,s.near/3)*Math.exp(-s.carrierSeconds/10);
      // Sighted defenders as continuous sight mass (P11), not the 3 s / 0.6 count.
      const resistance=evidence.strength*.65+Math.max(0,(evidence.sightMass??evidence.confirmed)-s.near)*.65+ctx.recentLosses*(1-supportedAdvance)+expectedResistance+ctUtil*.45;
      // Three or more sighted defenders are a stack: hitting it costs more than local numbers suggest, and
      // the other site is the anti-stack answer.
      // Continuous in the sighted mass: ramps in between two and three seen defenders instead of stepping at three.
      const stack=(e:typeof evidence)=>{const m=e.sightMass??e.confirmed;return 1.2*Math.max(0,Math.min(1,m-2))+Math.max(0,m-3)*.5;};
      const stackHere=stack(evidence),stackThere=stack(opposite);
      const local=s.near*.65+Number(s.supported)*.75;
      const conversion=ctx.exploitSite===s.site?1.3:0;
      const readyConvert=ctx.bombCarried&&s.near>=2&&s.supported&&s.carrierSeconds<7.5&&!s.delayed&&evidence.confirmed<3;
      const urgency=ctx.remaining<urgentBelow?1.5:0;
      // P6 conversion: while a fake sells the other site, a rotation the team reads toward it opens this one. No
      // read, no conversion: the fake decays on its own. Only defender movement counts, never our own utility.
      const fakeHere=ctx.current?.active&&ctx.current.id===`fake:${otherSite}`;
      const fakeConversion=fakeHere?2.6*(oppositeIncoming?.confidence??0)*singleContactWeight:0;
      const unsupportedRisk=!s.supported&&ctx.alive>1?(1.35-identity.aggression*.65):0;
      add('contact',s.site,2.1+local+identity.patience*.6+conversion+(readyConvert&&(s.utility===0||evidence.strength<.35)?.45:0)+urgency+fakeConversion+weakDefenseHere*(.72+identity.adaptation*.30+midCtrl*.22)-resistance-stackHere-Number(s.delayed)*1.3-unsupportedRisk-manDownContact,
        'Nearby entry and trade support can take contact without waiting for a full set',
        infeasible??(s.ready===0?'No armed player near the entry':undefined),s.travelSeconds);
      add('execute',s.site,2+local+Math.min(1.5,s.utility*.25)+identity.structure*.7+conversion+(readyConvert?.55:0)+urgency+fakeConversion+weakDefenseHere*(.68+identity.adaptation*.28+midCtrl*.25)-resistance*.65-stackHere*.8+outnumbered*identity.structure*.35,
        s.delayed?'Use available utility to reopen the delayed approach':'Use available utility and support on the current threats',
        infeasible??(s.near===0?'No nearby group to support an entry':undefined),s.travelSeconds);
      add('split',s.site,2.4+local+Number(ctx.midControlled)*.8+identity.adaptation*.6+conversion+(readyConvert?.55:0)+weakDefenseHere*.55+midCtrl*.20-resistance*.6-stackHere*.6-manDownSplit,
        'Convert existing Mid position into a second entry with the main group',
        infeasible??(!s.splitReady?'No separate reachable approach with carrier support':undefined),s.travelSeconds);
      const crossingRead=((oppositeIncoming?.confidence??0)-(incoming?.confidence??0))*singleContactWeight;
      const relative=(opposite.strength-evidence.strength)*.75+forecastPivot+(ctUtilThere-ctUtil)*.5;
      const tm=identity.timeManagement??.5;
      const lateMove=ctx.remaining<=Math.max(18+tm*4,Math.max(s.carrierSeconds,s.travelSeconds)+planting+6+tm*5);
      const lowJustificationCost=opposite.strength<.4&&ctx.recentLosses===0
        ?Math.max(.25,1.65-identity.adaptation*.55-rotation*.45-Math.max(0,crossingRead)*2)/(1+ctUtilThere+weakDefenseHere*1.35):0;
      const lateMoveCost=lateMove?1.9+tm*.8:0;
      add('rotate',s.site,2+relative+crossingRead*3.2+(stackThere-stackHere)*.8+(weakDefenseHere-weakDefenseOther)*.95+identity.adaptation*.7+rotation*.8+ctx.recentLosses*.3-s.carrierSeconds*.06-Number(s.delayed)-lowJustificationCost-lateMoveCost,
        ctx.recentLosses?`Entry losses at ${ctx.currentSite}; regroup toward ${s.site}`
          :weakDefenseHere>=.35&&opposite.identified===0?`${s.site} forward controlled with light defense — pivot to exploit weak site`
          :ctUtilThere>=.6&&ctUtilThere>ctUtil+.3&&opposite.identified===0?`Defender ${ctx.utilityKinds?.[otherSite]??'utility'} at ${otherSite}; they are watching it. Pivot toward ${s.site}`
          :oppositeIncoming&&crossingRead>.15?`Defender last seen ${oppositeIncoming.fromLane}; possible move toward ${otherSite}. Pivot toward ${s.site}`
          :`${opposite.identified} last seen ${ctx.currentSite}; redirect toward ${s.site}`,
        infeasible??(s.site===ctx.currentSite?'Already working this site':undefined),s.carrierSeconds);
      // P6: sell this site to open the other. Value = expected defender response (defenders believed at the real
      // target × how they have answered our fakes × someone free to rotate) + what the real site offers − the
      // grenades it spends (P13) − the clock to sell and still hit − the sellers' isolation.
      if(s.site!==ctx.currentSite){
        const real=ctx.sites.find(x=>x.site===ctx.currentSite);
        const believedReal=Math.min(1.5,(forecast?forecast.signal[ctx.currentSite]*.8:0)+ctx.assessment[ctx.currentSite].strength*.6);
        const response=believedReal*(ctx.fakeResponsiveness??.5)*Math.min(1,Math.max(0,ctx.enemies-1)/2);
        const realReach=real?Math.max(real.carrierSeconds,real.travelSeconds):Infinity;
        const sellMargin=ctx.remaining-s.travelSeconds-realReach-planting-clockBuffer;
        const fakeTimeCost=Math.max(0,-sellMargin)*.3+s.travelSeconds*.04;
        const isolation=(1-(ctx.paired??1))*.8+(s.ready<1?.6:0);
        add('fake',s.site,1.4+2.4*response+Math.min(1,(real?.utility??0)*.15)+lean(identity.deception)*.9
          -(ctx.fakeUtilityCost??0)-fakeTimeCost-isolation-manDownSplit,
          `Sell ${s.site} to draw rotations, then hit ${ctx.currentSite}`,
          !ctx.bombCarried?'Recover the device before calling an attack'
            :!Number.isFinite(sellMargin)||sellMargin<0?'No time to sell and still hit':s.ready===0?'No armed player to sell the fake':undefined,s.travelSeconds);
      }
      const probeCooldownCost=ctx.probeReady===false?2.1-identity.information*.35:0;
      const probeClockCost=margin<10?2.4:0;
      const probeSoloCost=s.ready<2?1.25-identity.aggression*.4:0;
      add('probe',s.site,2.2+s.uncertainty*.7+identity.information*.8+Number(s.near===0)*.5-resistance*.4-probeCooldownCost-probeClockCost-probeSoloCost,
        'Pair nearby players to verify an uncertain approach before committing',
        s.ready===0?'No armed player available to probe':undefined,s.travelSeconds);
    }
    const unsupportedLead=advantage>0&&(ctx.paired??1)<.5&&!ctx.sites.some(s=>s.supported)?(identity.advantageProtection??.5)*1.4:0;
    const regrouping=ctx.current?.id===`regroup:${ctx.currentSite}`&&ctx.current.active&&ctx.current.age<8;
    const here=ctx.sites.find(s=>s.site===ctx.currentSite);
    const gathered=!!here&&here.supported&&here.near>=Math.min(3,ctx.alive);
    const regroupCost=(ctx.remaining<22?2.4:0)+(gathered?2.6:0)
      +(ctx.recentLosses===0&&!unsupportedLead&&!regrouping?(2.6-identity.structure*.4)*(1-outnumbered):0)
      +(ctx.current?.id===`regroup:${ctx.currentSite}`&&ctx.current.age>=8?2.4:0);
    // A scattered, outnumbered team gathers before the next fight; a caller who lets players play alone less so.
    const manDownRegroup=gathered?0:outnumbered*(1.7+identity.structure*.5+lean(identity.regroup)*.9);
    add('regroup',ctx.currentSite,1.8+ctx.recentLosses*1.5+identity.structure*.5+unsupportedLead+manDownRegroup-regroupCost,
      unsupportedLead?'Protect the numbers advantage: pair up before taking the next fight'
        :manDownRegroup>0&&ctx.recentLosses===0?`Down ${ctx.alive}v${ctx.enemies}: group up and trade instead of taking fights alone`
        :gathered&&ctx.recentLosses===0?'The group is together: take the next action'
        :'Recover support and timing after losses or a separated entry',
      ctx.alive<=1?'No teammate left to regroup with':undefined);
    if(ctx.gearValueRatio!==undefined){
      // The plant waits on the carrier; a dropped device adds its recovery. A momentarily busy team (utility,
      // reload) has no free-player travel, which is not evidence that a plant is impossible.
      const reach=ctx.sites.map(s=>ctx.bombCarried?s.carrierSeconds:s.travelSeconds+6).filter(Number.isFinite);
      const fastest=reach.length?Math.min(...reach):12;
      const ev=evaluateAttackVsSaveEV({alive:ctx.alive,enemies:ctx.enemies,remaining:ctx.remaining,travelSeconds:fastest,
        plantSeconds:planting,utilityCount:Math.max(0,...ctx.sites.map(s=>s.utility)),gearValueRatio:ctx.gearValueRatio,
        roundStakes:ctx.roundStakes??1,economyPriority:identity.economy,aggression:identity.aggression,saveCalling:identity.saveCalling});
      add('save',ctx.currentSite,ev.saveScore,
        ev.hopeless?'No plant fits the clock — keep the weapons for next round'
          :`${ctx.alive}v${ctx.enemies} with ${Math.round(ctx.remaining)} s left — the hit costs more than the weapons are worth`,
        ctx.enemies===0?'Nobody left to save from':undefined);
    }
  }else{
    const quietCost=Math.min(1.4,Math.max(0,((ctx.quietSeconds??0)-8)/12));
    // Holding the setup keeps coverage, which a site emptied by losses no longer has, and a setup is the wrong
    // answer to opponents all located on one site. Both gaps persist until someone covers the site, not only
    // while the evidence is fresh, so a rotation under way is not called back halfway.
    const fallenGap=(key:'A'|'B')=>{
      const s=ctx.sites.find(site=>site.site===key);
      return Math.min(1,(ctx.siteLosses?.[key]??0)*1.6)*(!s||s.defenders===0?1:.3/s.defenders);
    };
    const located=(key:'A'|'B')=>ctx.allLocatedSite===key?1:Math.max(0,Math.min(1,ctx.locatedRecency?.[key]??0));
    const clearA=ctx.clearedZones?.A??0,clearB=ctx.clearedZones?.B??0,midCtrl=Math.max(ctx.midControlled?0.7:0,ctx.clearedZones?.Mid??0);
    const setupGap=Math.max(fallenGap('A'),fallenGap('B'))*1.5+Math.max(located('A'),located('B'))*1.2+deviceConfidence*.8;
    add('contain',undefined,3+Math.max(0,advantage)*.45+identity.structure*.5-quietCost-setupGap-Math.max(0,Math.abs(clearA-clearB)-.30)*.55,
      'Keep site coverage and complementary crossfires while checking lawful pressure');
    for(const crossing of ctx.crossings??[]){
      const {read,site,travelSeconds}=crossing;
      // A late defender can still close a plant route. Losing a race for the exact crossing carries a bounded cost.
      const timingCost=.92*Math.tanh(Math.max(0,travelSeconds-read.arrivalSeconds)/4)+travelSeconds*.055;
      const freshCommitment=1.55*(ctx.allLocatedSite?1:deviceConfidence);
      const cooldown=ctx.probeReady===false?.85:0;
      add('probe',site,2.1+5.2*read.confidence*singleContactWeight+crossing.coverageGap*.9+Math.tanh(advantage/2)*1.15
        +identity.information*.45+Number(crossing.supported)*.32-timingCost-freshCommitment-cooldown,
        `Last seen ${read.fromLane}; possible crossing at ${read.lane}. Check the route and cover ${site}`,
        !Number.isFinite(travelSeconds)||travelSeconds>=ctx.remaining?'No reachable crossing before the round clock':undefined,
        travelSeconds,crossing.id);
    }
    const hunt=ctx.forecast?Math.max(0,Math.tanh(advantage/3))*Math.min(1,ctx.enemies)*.7
      :advantage>=1&&ctx.enemies>=1&&!(advantage>=2&&ctx.enemies>=2)?.7:0;
    const probePair=ctx.alive<=2?1:2;
    for(const s of ctx.sites){
      const e=ctx.assessment[s.site],other=ctx.assessment[s.site==='A'?'B':'A'],otherSite=s.site==='A'?'B':'A';
      const predicted=ctx.forecast?.signal[s.site]??0,predictedElsewhere=ctx.forecast?.signal[otherSite]??0;
      const bomb=ctx.observedBombSite===s.site,locatedHere=located(s.site),gap=fallenGap(s.site);
      const falseLead=ctx.observedBombSite!==undefined&&!bomb;
      const tendency=ctx.tendencySite===s.site?.3:0;
      const noiseLean=e.identified<=1?uncertainty*.8*(1-.5*Math.max(0,Math.min(1,ctx.fakeRead??0))):0;
      const deviceCall=(ctx.observedBombAge??0)<1.25?`Confirmed C4 sighting at ${s.site}`:`Last C4 report near ${s.site}`;
      const support=bomb?`${deviceCall} — send support with ${otherSite} anchored`
        :e.strength<.35&&s.defenders===0?`Nobody covers ${s.site}; send a defender, keep ${otherSite} covered`
        :`${e.identified>=2?'Multiple spotted at':e.corroborated?'Corroborated activity at':'Unconfirmed activity at'} ${s.site}; send support, keep ${otherSite} covered`;
      // A site emptied by losses is a lost site, not a coverage gap: losses lift the full rotation, and the
      // empty-site case for a partial reinforcement fades with them (the two calls must not trade places).
      const loss=ctx.siteLosses?.[s.site]??0,lossElsewhere=ctx.siteLosses?.[otherSite]??0;
      // Attacker utility landing on a site (smokes, flashes, fire) is where an execute is coming from, before
      // anyone is seen. It lifts support and rotations there and weakens the case for the other site.
      const weak=1-.5*Math.max(0,Math.min(1,ctx.fakeRead??0));
      const util=(ctx.utilityPressure?.[s.site]??0)*weak,utilElsewhere=ctx.utilityPressure?.[otherSite]??0;
      const hereCleared=ctx.clearedZones?.[s.site]??0,otherCleared=ctx.clearedZones?.[otherSite]??0;
      const eliminationRead=otherCleared*Math.max(0,1-hereCleared)*Math.max(0,1-other.strength*2.2);
      const kindsHere=ctx.utilityKinds?.[s.site]||'utility';
      const heard=util>=.6&&e.identified===0?`${kindsHere[0].toUpperCase()}${kindsHere.slice(1)} at ${s.site}`:undefined;
      const reinforceWeakCost=e.strength<.35&&s.defenders>0?Math.max(.4,1.85-uncertainty*.85)/(1+loss+util+eliminationRead*1.5):0;
      const reinforceFalseCost=falseLead?3.6*deviceConfidence:0;
      const reinforceReason=eliminationRead>=.35&&!bomb&&!heard&&e.identified===0
        ?`${otherSite} forward controlled and clear — shift support toward ${s.site} where the plant can come`
        :heard&&!bomb?`${heard}; send support, keep ${otherSite} covered`:support;
      add('reinforce',s.site,2+e.strength*1.1+Number(s.defenders===0)*.9/(1+loss)+Number(bomb)*2*deviceConfidence+identity.adaptation*.35+noiseLean+tendency+predicted*.65+eliminationRead*(.85+identity.information*.45+midCtrl*.25)-lossElsewhere*.3+util-utilElsewhere*.25-reinforceWeakCost-reinforceFalseCost,
        reinforceReason,
        s.availableResponders===0?'No available responder without abandoning coverage':undefined,s.travelSeconds);
      // Sight mass (P11): the evidence cost fades out between two and three sighted attackers instead of stepping at three.
      const seenHere=e.sightMass??e.confirmed;
      const rotateEvidenceCost=Math.min(1,Math.max(0,3-seenHere))
        *Math.max(.35,2.85-seenHere*.75-rotation*.95-uncertainty*.75-identity.aggression*.35)*(1-Number(bomb)*deviceConfidence)*(1-locatedHere)/(1+loss+util*.8);
      const rotateFalseCost=falseLead?4.4*deviceConfidence:0;
      add('rotate',s.site,2+seenHere*.75+e.strength*.65+Number(bomb)*2.5*deviceConfidence+locatedHere*3+rotation*.8-other.strength*.5
        +(predicted-predictedElsewhere)*.55*weak+eliminationRead*.45*(.5+(identity.rotation??.5)*.5)+loss*1.1+gap*.7-lossElsewhere*.4+util*.85-utilElsewhere*.3-rotateEvidenceCost-rotateFalseCost,
        locatedHere>=.5?`All ${ctx.enemies} remaining opponents ${locatedHere>=1?'located':'last located'} at ${s.site}; collapse together`
          :bomb?`Device seen at ${s.site}; rotate with ${otherSite} covered`
          :loss>=.5&&e.identified===0?`Losses at ${s.site}; keep the rotation, ${otherSite} covered`
          :heard?`${heard} — execute coming; rotate with ${otherSite} covered`
          :`${e.identified} last seen ${s.site}; rotate with ${otherSite} covered`,
        s.availableResponders===0?'No reachable responder':undefined,s.travelSeconds);
      const quietSide=ctx.tendencySite&&ctx.tendencySite!==s.site?.3:0;
      const probeResp=s.probeResponders??s.availableResponders;
      const ctProbeCost=(e.strength>=.5?1.9:0)+(ctx.probeReady===false?2.1:0)
        +(ctx.alive<4&&!hunt?Math.max(.4,1.65-identity.information*.55-identity.aggression*.4):0)
        +(probeResp<probePair?1.5:0)
        +(ctx.remaining<s.travelSeconds+12?2.2:0);
      const pinch=predicted*hunt*(.8+identity.information*.6);
      add('probe',s.site,2.1+s.uncertainty*.65+identity.information*.75+Number(ctx.midControlled)*.3+hunt+quietSide+pinch-ctProbeCost,
        hunt?`We're up ${ctx.alive}v${ctx.enemies} — ${probePair>1?'push':'scout'} ${s.site} for information${probePair>1?' with a trade':''}, rest hold the sites`
          :`No fresh contact — check ${s.site} with a trade, keep both sites guarded`,
        probeResp===0?'No responder available for an information probe':undefined,s.travelSeconds);
    }
  }
  const eligible=options.filter(o=>o.eligible).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  const top=eligible[0];
  let selected=top&&ctx.episode
    ?selectFpsEpisodeOption(eligible.filter(o=>o.score>=top.score-6*ctx.episode!.temperature),o=>o.score-top.score,o=>o.id,
      ctx.episode.temperature,ctx.episode.seed)!
    :top??options[0];
  const previous=eligible.find(o=>o.id===ctx.current?.id);
  // Continuous decaying commitment inertia: survives minor jitter without locking out clear new evidence. A move
  // call fades over its walk (the time spent plus what is left), not in a fixed few seconds, so it is not called
  // back halfway on evidence that only aged.
  const moving=previous&&(previous.kind==='rotate'||previous.kind==='reinforce')&&Number.isFinite(previous.travelSeconds);
  const fold=moving?Math.max(2.8,Math.max(0,ctx.current?.age??0)+previous!.travelSeconds):2.8;
  const inertiaBonus=ctx.current?.active&&ctx.current.participantsAvailable
    ?0.62*Math.exp(-Math.max(0,ctx.current.age)/fold):0;
  // A rotation onto the site where the device was seen is the round's answer; it holds longer than one on a read.
  const deviceHold=previous&&previous.kind==='rotate'&&previous.site&&previous.site===ctx.observedBombSite?1+.6*deviceConfidence:1;
  const effectiveInertia=previous&&DEFAULT_OPTIONS.has(previous.kind)?inertiaBonus*.45:inertiaBonus*deviceHold;
  if(previous&&effectiveInertia>0&&selected.score<previous.score+effectiveInertia)selected=previous;
  return {selected,candidates:options};
}
