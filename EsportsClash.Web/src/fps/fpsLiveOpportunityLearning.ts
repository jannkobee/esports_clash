/** Match-local feedback from observable tactical progress. Round wins are not inputs. */
export interface LiveOpportunityEvidence {
  action: string;
  context: string;
  /** Objective or space progress, normalized to 0..1. */
  progress: number;
  /** Newly obtained useful information, normalized to 0..1. */
  information: number;
  /** Teammates arriving in useful support range, normalized to 0..1. */
  support: number;
  casualties: number;
  elapsedSeconds: number;
  expectedSeconds: number;
}

export interface LiveOpportunityRecord {
  samples: number;
  totalReward: number;
  progress: number;
  information: number;
  support: number;
  casualties: number;
  delaySeconds: number;
}

export interface LiveOpportunityMemory {
  records: Record<string, LiveOpportunityRecord>;
}

const unit=(value:number)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;
const nonnegative=(value:number)=>Number.isFinite(value)?Math.max(0,value):0;
const key=(action:string,context:string)=>JSON.stringify([action,context]);

export function createLiveOpportunityMemory():LiveOpportunityMemory {
  return {records:{}};
}

export function observeLiveOpportunity(memory:LiveOpportunityMemory,evidence:LiveOpportunityEvidence):{reward:number;attribution:LiveOpportunityRecord} {
  const progress=unit(evidence.progress),information=unit(evidence.information),support=unit(evidence.support);
  const casualties=nonnegative(evidence.casualties);
  const elapsed=nonnegative(evidence.elapsedSeconds),expected=nonnegative(evidence.expectedSeconds);
  const delaySeconds=Math.max(0,elapsed-expected);
  // Arrival alone is weaker evidence than objective progress, and delay has a
  // cost even when the eventual round result happens to favour this team.
  const reward=Math.max(-1,Math.min(1,progress*.6+information*.25+support*.3-casualties*.5-delaySeconds/Math.max(5,expected)*.25));
  const record=memory.records[key(evidence.action,evidence.context)]??={
    samples:0,totalReward:0,progress:0,information:0,support:0,casualties:0,delaySeconds:0,
  };
  record.samples++;
  record.totalReward+=reward;
  record.progress+=progress;
  record.information+=information;
  record.support+=support;
  record.casualties+=casualties;
  record.delaySeconds+=delaySeconds;
  return {reward,attribution:{...record}};
}

/** Bounded evidence adjusts a contextual score without making other actions unavailable. */
export function liveOpportunityPrior(memory:LiveOpportunityMemory,action:string,context:string):number {
  const record=memory.records[key(action,context)];
  if(!record?.samples)return 0;
  return Math.max(-.8,Math.min(.8,record.totalReward/(record.samples+4)*.8));
}
