import type { FpsTeamId } from './fpsTypes.ts';
import type { LiveAimZone } from './fpsLiveGunplay.ts';

const aimZones = ['head', 'neck', 'body'] as const;
const aimBands = ['near', 'mid', 'far'] as const;
const maxAimShots = 48;
const maxAimRows = 576;
const maxKillSeconds = 8;
const aimCounters = ['shots', 'headHits', 'bodyHits', 'kills', 'headshotKills', 'killSeconds'] as const;

export interface FpsAimEvidence {
  shots: number;
  headHits: number;
  bodyHits: number;
  kills: number;
  headshotKills: number;
  killSeconds: number;
}
interface FpsAimRow extends FpsAimEvidence {
  playerId: string;
  band: typeof aimBands[number];
  zone: LiveAimZone;
}
type FpsAimRecord = Partial<Record<LiveAimZone, FpsAimEvidence>>;
const aimBand = (range: number) => range < 15 ? 'near' : range < 30 ? 'mid' : 'far';
const aimKey = (playerId: string, band: FpsAimRow['band'], zone: LiveAimZone) => JSON.stringify([playerId, band, zone]);

function validAimRows(raw: unknown): raw is FpsAimRow[] {
  if (!Array.isArray(raw) || raw.length > maxAimRows) return false;
  const keys = new Set<string>();
  for (const row of raw as FpsAimRow[]) {
    if (!row || typeof row.playerId !== 'string' || !row.playerId || row.playerId.length > 128
      || !aimBands.includes(row.band) || !aimZones.includes(row.zone)
      || !aimCounters.every(key => Number.isFinite(row[key]) && row[key] >= 0)
      || row.shots <= 0 || row.shots > maxAimShots || row.headHits + row.bodyHits > row.shots + 1e-8
      || row.kills > row.headHits + row.bodyHits + 1e-8
      || row.headshotKills > Math.min(row.kills, row.headHits) + 1e-8
      || row.killSeconds > maxKillSeconds * row.kills + 1e-8) return false;
    const key = aimKey(row.playerId, row.band, row.zone);
    if (keys.has(key)) return false;
    keys.add(key);
  }
  return true;
}

export class FpsAimHistory {
  private rows = new Map<string, FpsAimRow>();
  constructor(rows: readonly FpsAimRow[] = []) {
    for (const row of rows) this.rows.set(aimKey(row.playerId, row.band, row.zone), { ...row });
  }
  read(playerId: string, range: number): FpsAimRecord {
    const band = aimBand(range);
    return {
      head: this.rows.get(aimKey(playerId, band, 'head')),
      neck: this.rows.get(aimKey(playerId, band, 'neck')),
      body: this.rows.get(aimKey(playerId, band, 'body')),
    };
  }
  record(playerId: string, range: number, zone: LiveAimZone,
    hit: 'head' | 'body' | undefined, killSeconds?: number): void {
    if (!playerId || playerId.length > 128) return;
    const kill = hit !== undefined && killSeconds !== undefined;
    this.merge({
      playerId, band: aimBand(range), zone, shots: 1,
      headHits: Number(hit === 'head'), bodyHits: Number(hit === 'body'),
      kills: Number(kill), headshotKills: Number(kill && hit === 'head'),
      killSeconds: kill ? bounded(killSeconds ?? 0, 0, maxKillSeconds) : 0,
    });
  }
  merge(incoming: FpsAimRow): void {
    const key = aimKey(incoming.playerId, incoming.band, incoming.zone);
    const previous = this.rows.get(key);
    const retained = previous ? Math.min(1, (maxAimShots - incoming.shots) / previous.shots) : 0;
    const row = { ...incoming };
    for (const counter of aimCounters) row[counter] += retained * (previous?.[counter] ?? 0);
    this.rows.delete(key);
    this.rows.set(key, row);
    if (this.rows.size > maxAimRows) {
      const oldest = this.rows.keys().next().value;
      if (oldest !== undefined) this.rows.delete(oldest);
    }
  }
  snapshot(): FpsAimRow[] { return [...this.rows.values()].map(row => ({ ...row })); }
}

export type FpsFireCadence='burst'|'sustain';
export type FpsFireContext=`${'near'|'far'}:${'steady'|'moving'}:${'loaded'|'low'}`;
const contexts:FpsFireContext[]=['near:steady:loaded','near:steady:low','near:moving:loaded','near:moving:low','far:steady:loaded','far:steady:low','far:moving:loaded','far:moving:low'];
const actions:FpsFireCadence[]=['burst','sustain'];
const bounded=(n:number,min=-1,max=1)=>Math.max(min,Math.min(max,n));
const hash=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,'0');};
export const FPS_MECHANICS_COMPATIBILITY=hash('fps-rifle-cadence-v1:range-distance-20:round-feedback-v1');

export interface FpsMechanicsModel {
  kind:'fps-combat-mechanics';version:1;compatibility:string;revision:number;rounds:number;updates:number;
  values:Record<FpsFireContext,Record<FpsFireCadence,number>>;
  counts:Record<FpsFireContext,Record<FpsFireCadence,number>>;
  recentEpisodes:string[];
  aimHistory?: FpsAimRow[];
}
export interface FpsMechanicsSample {context:FpsFireContext;action:FpsFireCadence;reward:number}
export interface FpsMechanicsRound {id:string;samples:FpsMechanicsSample[];aimHistory?:FpsAimRow[]}
export interface FpsMechanicsOptions {mode?:'learn'|'frozen';updateModel?:boolean;model?:unknown;onRound?:(round:FpsMechanicsRound)=>void}
export interface FpsMechanicsStats {revision:number;rounds:number;updates:number;decisions:number;explorations:number;burstSelections:number;sustainSelections:number}
interface ActiveChoice {targetId:string;context:FpsFireContext;action:FpsFireCadence;outcome:number;team:FpsTeamId;explorationBias:number;}
interface PendingChoice extends FpsMechanicsSample {team:FpsTeamId}

export function createFpsMechanicsModel():FpsMechanicsModel {
  const values=Object.fromEntries(contexts.map(context=>[context,{burst:context.startsWith('far')?.12:0,sustain:context.startsWith('near')?.08:0}])) as FpsMechanicsModel['values'];
  const counts=Object.fromEntries(contexts.map(context=>[context,{burst:0,sustain:0}])) as FpsMechanicsModel['counts'];
  return {kind:'fps-combat-mechanics',version:1,compatibility:FPS_MECHANICS_COMPATIBILITY,revision:0,rounds:0,updates:0,values,counts,recentEpisodes:[]};
}
export function loadFpsMechanicsModel(raw:unknown):FpsMechanicsModel|undefined {
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
  const m=raw as FpsMechanicsModel;
  if(m.kind!=='fps-combat-mechanics'||m.version!==1||m.compatibility!==FPS_MECHANICS_COMPATIBILITY
    ||![m.revision,m.rounds,m.updates].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9)
    ||!m.values||!m.counts||!Array.isArray(m.recentEpisodes)||m.recentEpisodes.length>64
    ||!m.recentEpisodes.every(id=>typeof id==='string'&&id.length<=128))return;
  for(const context of contexts)for(const action of actions){
    const value=m.values[context]?.[action],count=m.counts[context]?.[action];
    if(typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>1||!Number.isSafeInteger(count)||count<0||count>1e9)return;
  }
  if (m.aimHistory !== undefined && !validAimRows(m.aimHistory)) return;
  return {...m,...(m.aimHistory ? {aimHistory:m.aimHistory.map(row => ({...row}))} : {}),
    values:Object.fromEntries(contexts.map(context=>[context,{...m.values[context]}])) as FpsMechanicsModel['values'],
    counts:Object.fromEntries(contexts.map(context=>[context,{...m.counts[context]}])) as FpsMechanicsModel['counts'],recentEpisodes:[...m.recentEpisodes]};
}
export function applyFpsMechanicsRound(model:FpsMechanicsModel,round:FpsMechanicsRound):boolean {
  if(typeof round.id!=='string'||!round.id||round.id.length>128||!Array.isArray(round.samples)||round.samples.length>200
    ||round.samples.some(sample=>!sample||typeof sample!=='object'||!contexts.includes(sample.context)||!actions.includes(sample.action)||!Number.isFinite(sample.reward)||Math.abs(sample.reward)>1))throw Error('Invalid FPS mechanics round');
  if(model.recentEpisodes.includes(round.id))return false;
  if (round.aimHistory !== undefined && !validAimRows(round.aimHistory)) throw Error('Invalid FPS aim history');
  if (round.aimHistory?.length) {
    const history = new FpsAimHistory(model.aimHistory);
    for (const row of round.aimHistory) history.merge(row);
    model.aimHistory = history.snapshot();
  }
  for(const sample of round.samples){
    const oldCount=model.counts[sample.context][sample.action],oldValue=model.values[sample.context][sample.action];
    const rate=.24/Math.sqrt(1+oldCount/24);
    model.values[sample.context][sample.action]=bounded(oldValue+rate*(sample.reward-oldValue));
    model.counts[sample.context][sample.action]++;model.updates++;
  }
  model.rounds++;model.revision++;model.recentEpisodes=[...model.recentEpisodes,round.id].slice(-64);return true;
}

export function fpsFireContext(range:number,speed:number,ammo:number,magazine:number):FpsFireContext {
  return `${range>20?'far':'near'}:${speed<=1?'steady':'moving'}:${ammo<Math.ceil(magazine*.35)?'low':'loaded'}` as FpsFireContext;
}
export class FpsLiveMechanicsLearner {
  readonly model:FpsMechanicsModel;
  readonly initial:FpsMechanicsModel;
  readonly options:FpsMechanicsOptions;
  private active=new Map<string,ActiveChoice>();
  private pending:PendingChoice[]=[];
  private decisions=0;private explorations=0;private burstSelections=0;private sustainSelections=0;
  readonly aimHistory: FpsAimHistory;
  private pendingAim = new FpsAimHistory();
  constructor(options:FpsMechanicsOptions={}){
    this.options=options;this.model=loadFpsMechanicsModel(options.model)??createFpsMechanicsModel();this.initial=loadFpsMechanicsModel(this.model)!;
    this.aimHistory = new FpsAimHistory(this.model.aimHistory);
  }
  recordAim(...shot: Parameters<FpsAimHistory['record']>): void {
    if (this.options.mode === 'frozen') return;
    this.aimHistory.record(...shot);
    this.pendingAim.record(...shot);
  }
  choose(actorId:string,targetId:string,team:FpsTeamId,context:FpsFireContext,random:()=>number,sustainAdvantage:number):FpsFireCadence {
    const existing=this.active.get(actorId);
    const sameTarget=existing?.targetId===targetId;
    const values=this.model.values[context],learnedAdvantage=values.sustain-values.burst;
    const score=sustainAdvantage+learnedAdvantage*.12;
    const epsilon=Math.max(.025,.10/Math.sqrt(1+this.model.rounds/60));
    const exploring=!sameTarget&&this.options.mode!=='frozen'&&random()<epsilon;
    // Sample one exploration bias per opponent so learning cannot flip the trigger on every shot.
    const explorationBias=sameTarget?existing.explorationBias:exploring?(score>0?-.12:.12):0;
    const action=score+explorationBias>0?'sustain':'burst';
    if(sameTarget&&existing.action===action&&existing.context===context)return action;
    if(existing)this.settle(actorId);
    this.active.set(actorId,{targetId,team,context,action,outcome:0,explorationBias});this.decisions++;if(exploring)this.explorations++;
    if(action==='burst')this.burstSelections++;else this.sustainSelections++;
    return action;
  }
  recordDamage(actorId:string,targetId:string,damage:number):void {const active=this.active.get(actorId);if(active?.targetId===targetId)active.outcome=bounded(active.outcome+Math.min(38,Math.max(0,damage))*.012);}
  recordIncoming(actorId:string,attackerId:string,damage:number):void {const active=this.active.get(actorId);if(active?.targetId===attackerId)active.outcome=bounded(active.outcome-Math.min(32,Math.max(0,damage))*.012);}
  recordKill(actorId:string,targetId:string):void {const active=this.active.get(actorId);if(active?.targetId===targetId)active.outcome=bounded(active.outcome+.2);}
  private settle(actorId:string):void {const active=this.active.get(actorId);if(!active)return;this.active.delete(actorId);if(this.options.mode!=='frozen')this.pending.push({context:active.context,action:active.action,reward:active.outcome,team:active.team});}
  completeRound(winner:FpsTeamId,id:string):FpsMechanicsRound|undefined {
    for(const actorId of this.active.keys())this.settle(actorId);
    const samples=this.pending.map(({team,...sample})=>({...sample,reward:bounded(sample.reward+(team===winner?.18:-.18))}));
    // The selected action is attributed to the round result without allowing the
    // route learner's report, model, or storage to absorb combat outcomes.
    this.pending=[];
    const aimHistory = this.pendingAim.snapshot();
    this.pendingAim = new FpsAimHistory();
    if(!samples.length && !aimHistory.length)return;
    const round={id,samples:samples.slice(-200),...(aimHistory.length ? {aimHistory} : {})};
    if(this.options.updateModel!==false)applyFpsMechanicsRound(this.model,round);return round;
  }
  abandonRound():void {this.active.clear();this.pending=[];this.pendingAim=new FpsAimHistory();}
  stats():FpsMechanicsStats {return {revision:this.model.revision,rounds:this.model.rounds,updates:this.model.updates,decisions:this.decisions,explorations:this.explorations,burstSelections:this.burstSelections,sustainSelections:this.sustainSelections};}
  checkpoint():FpsMechanicsModel {return loadFpsMechanicsModel(this.model)!;}
}
