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
/** No authored winner or player-id priority. Untrained ties use the seeded decision stream. */
export function chooseFpsTrafficAction(model:FpsTrafficModel,context:FpsTrafficContext,candidates:readonly FpsTrafficAction[],random:()=>number,explore=false):FpsTrafficAction {
  if(!candidates.length)throw Error('Traffic choice needs a legal action');
  const best=Math.max(...candidates.map(a=>model.values[context][a]));
  const choices=explore&&random()<.1?candidates:candidates.filter(a=>model.values[context][a]>=best-1e-9);
  return choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
}
