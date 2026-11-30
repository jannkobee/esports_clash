import type { LiveIntelAssessment } from './fpsLiveIntel.ts';

export type LiveTacticalOption = 'continue'|'contact'|'execute'|'split'|'rotate'|'regroup'|'probe'|'contain'|'reinforce'|'retake'|'save';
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
export interface LiveOpportunityContext {
  attacking:boolean;
  planted:boolean;
  bombCarried:boolean;
  bombSite?:'A'|'B';
  observedBombSite?:'A'|'B';
  currentSite:'A'|'B';
  remaining:number;
  alive:number;
  enemies:number;
  assessment:LiveIntelAssessment;
  sites:readonly LiveOpportunitySite[];
  midControlled:boolean;
  recentLosses:number;
  exploitSite?:'A'|'B';
  defuseSeconds?:number;
  activeDefuse:boolean;
  quietSeconds?:number;
  current?:{id:string;age:number;active:boolean;participantsAvailable:boolean};
  /** CT only: every remaining attacker freshly seen on this site (lawful sightings). */
  allLocatedSite?:'A'|'B';
  /** CT only: the site the attackers have favoured in recent observed rounds. */
  tendencySite?:'A'|'B';
  /** False while a recent information pair is still on cooldown (default true). */
  probeReady?:boolean;
  /** Seconds a plant takes (default 3). */
  plantSeconds?:number;
  /** Share of living teammates with another within trade range, 0..1 (default 1). */
  paired?:number;
  /**
   * Team plan and caller tendencies, 0..1. The optional caller tendencies default to 0.5, where
   * they leave the score unchanged.
   */
  identity:{aggression:number;structure:number;adaptation:number;information:number;patience:number;economy:number;
    rotation?:number;uncertainty?:number;advantageProtection?:number;lateRound?:number;timeManagement?:number};
  priorSite?:'A'|'B';
  priorKind?:LiveTacticalOption;
  priorBonus?:Partial<Record<string,number>>;
  learnedPrior?:(kind:LiveTacticalOption)=>number;
}

// Defaults and the transient regroup carry no commitment bonus or hysteresis.
const DEFAULT_OPTIONS:ReadonlySet<LiveTacticalOption>=new Set(['continue','contain','regroup']);

/** Decisions use observed evidence and reachable allied routes. No enemy actor state is accepted. */
export function evaluateLiveTacticalOpportunities(ctx:LiveOpportunityContext):{
  selected:LiveTacticalOpportunity;candidates:LiveTacticalOpportunity[];
} {
  const options:LiveTacticalOpportunity[]=[];
  const advantage=ctx.alive-ctx.enemies;
  const identity=ctx.identity;
  const lean=(value:number|undefined)=>(value??.5)-.5;
  const rotation=lean(identity.rotation),uncertainty=lean(identity.uncertainty);
  // A caller comfortable late in the round feels the clock later; a careful time manager keeps more buffer.
  const urgentBelow=30-lean(identity.lateRound)*12;
  const clockBuffer=5+lean(identity.timeManagement)*3;
  const planting=ctx.plantSeconds??3;
  const add=(kind:LiveTacticalOption,site:'A'|'B'|undefined,score:number,reason:string,rejection?:string,travelSeconds=0)=>{
    const id=site?`${kind}:${site}`:kind;
    const prior=(ctx.priorKind===kind?.3:0)+(site&&ctx.priorSite===site?.2:0)+(ctx.priorBonus?.[id]??ctx.priorBonus?.[kind]??0);
    // Defaults (keep the opening plan, hold the setup) are not commitments and do not resist change.
    const continuity=ctx.current?.id===id&&ctx.current.participantsAvailable&&!DEFAULT_OPTIONS.has(kind)?.65:0;
    options.push({id,kind,site,score:score+prior+continuity+(ctx.learnedPrior?.(kind)??0),reason,
      eligible:!rejection,...(rejection?{rejection}:{}),travelSeconds});
  };
  if(ctx.planted){
    if(ctx.attacking){
      add('continue',ctx.bombSite,5,'Protect the plant through complementary angles');
    }else{
      const cost=ctx.defuseSeconds??Infinity;
      const slack=ctx.remaining-cost;
      const site=ctx.bombSite??ctx.currentSite;
      const support=ctx.sites.find(s=>s.site===site);
      add('retake',site,4+Math.min(2,Math.max(0,slack)/10)+Math.max(-1,advantage*.35)
        +(support?.utility??0)*.12+identity.aggression*.5,
        ctx.activeDefuse?'Cover the active defuse':'Assemble reachable routes and contest the device',
        !Number.isFinite(cost)||slack<0?'Travel and defuse exceed the bomb clock':undefined,cost);
      const hopeless=slack<0;
      const expensive=ctx.alive<=2&&ctx.enemies>=ctx.alive+2&&slack<5;
      add('save',site,hopeless?12:expensive?6.5+identity.economy:1+identity.economy,
        hopeless?'No reachable defuse before detonation':'Retake has little slack and an unfavorable isolated contest',
        !hopeless&&(ctx.activeDefuse||ctx.enemies===0)?'A viable objective is already being completed':undefined);
    }
  }else if(ctx.attacking){
    const staleContinue=ctx.current?.id===`continue:${ctx.currentSite}`&&ctx.current.age>4;
    const midRoundUrgency=ctx.remaining<65?Math.min(1.0,(65-ctx.remaining)/35):0;
    add('continue',ctx.currentSite,(ctx.current?.active?(staleContinue?2.3:3.1):1.8)-midRoundUrgency,'Keep taking useful space while retaining the opening intention');
    for(const s of ctx.sites){
      const evidence=ctx.assessment[s.site];
      const opposite=ctx.assessment[s.site==='A'?'B':'A'];
      const margin=ctx.remaining-Math.max(s.carrierSeconds,s.travelSeconds)-clockBuffer;
      const infeasible=!ctx.bombCarried?'Recover the device before calling an attack'
        :margin<0?'Travel and plant exceed the round clock':undefined;
      const resistance=evidence.strength*.65+Math.max(0,evidence.confirmed-s.near)*.65+ctx.recentLosses;
      // Three or more sighted defenders are a stack: hitting it costs more than local numbers suggest, and
      // the other site is the anti-stack answer.
      const stackHere=evidence.confirmed>=3?1.2+(evidence.confirmed-3)*.5:0;
      const stackThere=opposite.confirmed>=3?1.2+(opposite.confirmed-3)*.5:0;
      const local=s.near*.65+Number(s.supported)*.75;
      const conversion=ctx.exploitSite===s.site?1.3:0;
      const readyConvert=ctx.bombCarried&&s.near>=2&&s.supported&&s.carrierSeconds<7.5&&!s.delayed&&evidence.confirmed<3;
      const urgency=ctx.remaining<urgentBelow?1.5:0;
      add('contact',s.site,2.1+local+identity.patience*.6+conversion+(readyConvert&&(s.utility===0||evidence.strength<.35)?.45:0)+urgency-resistance-stackHere-Number(s.delayed)*1.3,
        'Nearby entry and trade support can take contact without waiting for a full set',
        infeasible??(!s.supported&&ctx.alive>1?'Entry has no reachable trade support':s.ready===0?'No armed player near the entry':undefined),s.travelSeconds);
      add('execute',s.site,2+local+Math.min(1.5,s.utility*.25)+identity.structure*.7+conversion+(readyConvert?.55:0)+urgency-resistance*.65-stackHere*.8,
        s.delayed?'Use available utility to reopen the delayed approach':'Use available utility and support on the current threats',
        infeasible??(s.near===0?'No nearby group to support an entry':undefined),s.travelSeconds);
      add('split',s.site,2.4+local+Number(ctx.midControlled)*.8+identity.adaptation*.6+conversion+(readyConvert?.55:0)-resistance*.6-stackHere*.6,
        'Convert existing Mid position into a second entry with the main group',
        infeasible??(!s.splitReady?'No separate reachable approach with carrier support':undefined),s.travelSeconds);
      const relative=(opposite.strength-evidence.strength)*.75;
      // Moving the attack must leave time to arrive, plant and still fight for it (the fixed rules' budget).
      const tm=identity.timeManagement??.5;
      const lateMove=ctx.remaining<=Math.max(18+tm*4,Math.max(s.carrierSeconds,s.travelSeconds)+planting+6+tm*5);
      add('rotate',s.site,2+relative+(stackThere-stackHere)*.8+identity.adaptation*.7+rotation*.8+ctx.recentLosses*.3- s.carrierSeconds*.06-Number(s.delayed),
        ctx.recentLosses?`Entry losses at ${ctx.currentSite}; regroup toward ${s.site}`
          :`${opposite.identified} last seen ${ctx.currentSite}; redirect toward ${s.site}`,
        infeasible??(s.site===ctx.currentSite?'Already working this site':opposite.strength<.4&&ctx.recentLosses===0?'No pressure or failed attack justifies the travel cost'
          :lateMove?'Too late to move the attack and still plant':undefined),s.carrierSeconds);
      add('probe',s.site,2.2+s.uncertainty*.7+identity.information*.8+Number(s.near===0)*.5-resistance*.4,
        'Pair nearby players to verify an uncertain approach before committing',
        margin<10?'Clock favors objective progress':ctx.probeReady===false?'An information pair went out recently':s.ready<2?'A probe needs two available players':undefined,s.travelSeconds);
    }
    // Up in numbers but actually scattered (most players with nobody within trade range): pair up instead of
    // donating isolated duels. Being away from the sites early in a round is normal map control, not this.
    const unsupportedLead=advantage>0&&(ctx.paired??1)<.5&&!ctx.sites.some(s=>s.supported)?(identity.advantageProtection??.5)*1.4:0;
    // A regroup needs something to recover from, and it ends: once the group stands together near the
    // site, or after 8 s, the next action is chosen. A regroup that never ended left Ts standing at rally
    // points (2026-11-21 trace: about 300 s of standing still in 16 Fontessa rounds).
    const regrouping=ctx.current?.id===`regroup:${ctx.currentSite}`&&ctx.current.active&&ctx.current.age<8;
    const here=ctx.sites.find(s=>s.site===ctx.currentSite);
    const gathered=!!here&&here.supported&&here.near>=Math.min(3,ctx.alive);
    add('regroup',ctx.currentSite,1.8+ctx.recentLosses*1.5+identity.structure*.5+unsupportedLead,
      unsupportedLead?'Protect the numbers advantage: pair up before taking the next fight'
        :'Recover support and timing after losses or a separated entry',
      ctx.remaining<22?'Insufficient time for another regroup'
        :gathered&&ctx.recentLosses===0?'The group is together: take the next action'
        :ctx.recentLosses===0&&!unsupportedLead&&!regrouping?'Nothing to recover from':undefined);
  }else{
    const quietCost=Math.min(1.4,Math.max(0,((ctx.quietSeconds??0)-8)/12));
    add('contain',undefined,3+Math.max(0,advantage)*.45+identity.structure*.5-quietCost,
      'Keep site coverage and complementary crossfires while checking lawful pressure');
    // Up one (or with a single attacker left) the defense goes looking; up two against several it holds pairs.
    const hunt=advantage>=1&&ctx.enemies>=1&&!(advantage>=2&&ctx.enemies>=2)?.7:0;
    const probePair=ctx.alive<=2?1:2;
    for(const s of ctx.sites){
      const e=ctx.assessment[s.site],other=ctx.assessment[s.site==='A'?'B':'A'],otherSite=s.site==='A'?'B':'A';
      const bomb=ctx.observedBombSite===s.site,located=ctx.allLocatedSite===s.site;
      const falseLead=ctx.observedBombSite!==undefined&&!bomb;
      const tendency=ctx.tendencySite===s.site?.3:0;
      // Sounds and utility alone weigh more for a caller who tolerates uncertainty.
      const noiseLean=e.identified<=1?uncertainty*.8:0;
      // Reasons are the radio call: they say what the call rests on, and never count unseen attackers.
      const support=bomb?`Confirmed C4 sighting at ${s.site} — pinch toward the bomb with ${otherSite} anchored`
        :e.strength<.35&&s.defenders===0?`Nobody covers ${s.site}; send a defender, keep ${otherSite} covered`
        :`${e.identified>=2?'Multiple spotted at':e.corroborated?'Corroborated activity at':'Unconfirmed activity at'} ${s.site}; send support, keep ${otherSite} covered`;
      add('reinforce',s.site,2+e.strength*1.1+Number(s.defenders===0)*.9+Number(bomb)*2+identity.adaptation*.35+noiseLean+tendency,
        support,
        falseLead?'Device evidence points to the other site':s.availableResponders===0?'No available responder without abandoning coverage'
          :e.strength<.35&&s.defenders>0?'Insufficient pressure to move support':undefined,s.travelSeconds);
      add('rotate',s.site,2+e.confirmed*.75+e.strength*.65+Number(bomb)*2.5+Number(located)*3+rotation*.8-other.strength*.5,
        located?`All ${ctx.enemies} remaining opponents located at ${s.site}; collapse together`
          :bomb?`Device seen at ${s.site}; rotate with ${otherSite} covered`
          :`${e.identified} last seen ${s.site}; rotate with ${otherSite} covered`,
        falseLead?'Device evidence points to the other site':!bomb&&!located&&e.confirmed<3?'No full-commit evidence'
          :s.availableResponders===0?'No reachable responder':undefined,s.travelSeconds);
      // Recent rounds favouring a site make the other site the one worth checking.
      const quietSide=ctx.tendencySite&&ctx.tendencySite!==s.site?.3:0;
      add('probe',s.site,2.1+s.uncertainty*.65+identity.information*.75+Number(ctx.midControlled)*.3+hunt+quietSide,
        hunt?`We're up ${ctx.alive}v${ctx.enemies} — ${probePair>1?'push':'scout'} ${s.site} for information${probePair>1?' with a trade':''}, rest hold the sites`
          :`No fresh contact — check ${s.site} with a trade, keep both sites guarded`,
        e.strength>=.5?'The lane is already contested':ctx.probeReady===false?'An information pair went out recently'
          // Three or fewer defenders who are not ahead keep their sites rather than send a pair away.
          :ctx.alive<4&&!hunt?'Too few defenders to send a pair without an advantage'
          :(s.probeResponders??s.availableResponders)<probePair?'Preserve coverage before assigning a pair'
          :ctx.remaining<s.travelSeconds+12?'Information would arrive too late':undefined,s.travelSeconds);
    }
  }
  const eligible=options.filter(o=>o.eligible).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  let selected=eligible[0]??options[0];
  const previous=eligible.find(o=>o.id===ctx.current?.id);
  // Commitment survives small score fluctuations. Objective infeasibility and lost participants reopen it.
  if(previous&&!DEFAULT_OPTIONS.has(previous.kind)&&ctx.current?.active&&ctx.current.participantsAvailable
    &&(ctx.current.age<1.25||selected.score<previous.score+.65))selected=previous;
  return {selected,candidates:options};
}
