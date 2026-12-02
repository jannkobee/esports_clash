/** Local body-contact choices. Only geometry and teammate motion enter this learner. */
export const FPS_TRAFFIC_ACTIONS=['advance','wait','left','right','back'] as const;
export type FpsTrafficAction=typeof FPS_TRAFFIC_ACTIONS[number];
export type FpsTrafficContext=`${'following'|'crossing'|'opposing'}:${'open'|'tight'}`;
export interface FpsTrafficSample {context:FpsTrafficContext;action:FpsTrafficAction;reward:number}
export interface FpsTrafficModel {
  version:1;
  values:Record<FpsTrafficContext,Record<FpsTrafficAction,number>>;
  counts:Record<FpsTrafficContext,Record<FpsTrafficAction,number>>;
}
const contexts:FpsTrafficContext[]=['following:open','following:tight','crossing:open','crossing:tight','opposing:open','opposing:tight'];
export function createFpsTrafficModel():FpsTrafficModel {
  const table=()=>Object.fromEntries(contexts.map(c=>[c,Object.fromEntries(FPS_TRAFFIC_ACTIONS.map(a=>[a,0]))]));
  return {version:1,values:table(),counts:table()} as FpsTrafficModel;
}
export function validFpsTrafficSample(sample:FpsTrafficSample):boolean {
  return !!sample&&contexts.includes(sample.context)&&FPS_TRAFFIC_ACTIONS.includes(sample.action)
    &&Number.isFinite(sample.reward)&&Math.abs(sample.reward)<=1;
}
export function loadFpsTrafficModel(raw:unknown):FpsTrafficModel|undefined {
  if(!raw||typeof raw!=='object')return;
  const model=raw as FpsTrafficModel;
  if(model.version!==1)return;
  for(const c of contexts)for(const a of FPS_TRAFFIC_ACTIONS){
    const v=model.values?.[c]?.[a],n=model.counts?.[c]?.[a];
    if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>1||!Number.isSafeInteger(n)||n<0||n>1e9)return;
  }
  return structuredClone(model);
}
export function learnFpsTrafficSample(model:FpsTrafficModel,sample:FpsTrafficSample):void {
  if(!validFpsTrafficSample(sample))throw Error('Invalid FPS traffic sample');
  const {context,action,reward}=sample,count=model.counts[context][action];
  const value=model.values[context][action];
  model.values[context][action]=value+(.24/Math.sqrt(1+count/24))*(reward-value);
  model.counts[context][action]++;
}
/** Seeded choice preserves individual variation; geometry is a modest prior beside learned outcomes. */
export function chooseFpsTrafficAction(model:FpsTrafficModel,context:FpsTrafficContext,candidates:readonly FpsTrafficAction[],random:()=>number,explore=false,values:Partial<Record<FpsTrafficAction,number>>={}):FpsTrafficAction {
  if(!candidates.length)throw Error('Traffic choice needs a legal action');
  // Gumbel noise samples the continuous utilities without symmetric opposing bots always backing up together.
  const score=(a:FpsTrafficAction)=>model.values[context][a]+(values[a]??0)*.35+(Object.keys(values).length ? -.42*Math.log(-Math.log(Math.max(.000001,Math.min(.999999,random())))) : 0);
  const scores=new Map(candidates.map(a=>[a,score(a)]));
  const best=Math.max(...scores.values());
  const choices=explore&&Object.keys(values).length===0&&random()<.1?candidates.filter(a=>scores.get(a)!>=best-.35):candidates.filter(a=>scores.get(a)!>=best-1e-9);
  return choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
}

/** Current geometry supplies a prior; observed outcomes still refine each choice. */
export function scoreFpsTrafficOptions(ctx:{blockedSeconds:number;blockerFlow:number;alignment:number;urgency:number;
  options:readonly {action:FpsTrafficAction;progress:number;clearance:number;exposure:number}[]}):Partial<Record<FpsTrafficAction,number>> {
  const age=1-Math.exp(-Math.max(0,ctx.blockedSeconds)/1.2);
  const flow=Math.max(0,Math.min(1,ctx.blockerFlow))*Math.max(0,ctx.alignment);
  return Object.fromEntries(ctx.options.map(o=>[o.action,
    o.progress*(.45+.5*ctx.urgency)+o.clearance*(.6+age)-o.exposure*.7
      +(o.action==='advance'?flow*.8-(1-flow)*(.45+age*1.8):0)
      +(o.action==='wait'?flow*.6-(1-flow)*.25-age*(1.3+ctx.urgency):0)
  ]));
}
