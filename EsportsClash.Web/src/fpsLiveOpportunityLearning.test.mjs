import test from 'node:test';
import assert from 'node:assert/strict';
import {createLiveOpportunityMemory,observeLiveOpportunity,liveOpportunityPrior} from './fps/fpsLiveOpportunityLearning.ts';

const evidence={action:'split',context:'t:pre:even',progress:.8,information:.5,support:1,casualties:0,elapsedSeconds:5,expectedSeconds:5};

test('opportunity feedback credits local progress and supported arrival without a round winner',()=>{
  const memory=createLiveOpportunityMemory();
  assert.equal(liveOpportunityPrior(memory,evidence.action,evidence.context),0);
  const observed=observeLiveOpportunity(memory,evidence);
  assert.ok(observed.reward>0);
  const prior=liveOpportunityPrior(memory,evidence.action,evidence.context);
  assert.ok(prior>0&&prior<.2,'One success should only weakly change a decision');
  assert.equal(liveOpportunityPrior(memory,'rotate',evidence.context),0);
  assert.equal(liveOpportunityPrior(memory,evidence.action,'t:pre:behind'),0);
});

test('unsupported casualties and travel delay can outweigh objective progress',()=>{
  const memory=createLiveOpportunityMemory();
  const observed=observeLiveOpportunity(memory,{...evidence,progress:.4,information:0,support:0,casualties:1,elapsedSeconds:15});
  assert.ok(observed.reward<0);
  assert.ok(liveOpportunityPrior(memory,evidence.action,evidence.context)<0);
  assert.equal(observed.attribution.delaySeconds,10);
  assert.equal(observed.attribution.casualties,1);
});

test('feedback remains bounded and deterministic over repeated observations',()=>{
  const a=createLiveOpportunityMemory(),b=createLiveOpportunityMemory();
  for(let i=0;i<200;i++){
    observeLiveOpportunity(a,evidence);observeLiveOpportunity(b,evidence);
  }
  assert.deepEqual(a,b);
  assert.ok(liveOpportunityPrior(a,evidence.action,evidence.context)<=.8);
  for(let i=0;i<500;i++)observeLiveOpportunity(a,{...evidence,casualties:5,elapsedSeconds:60});
  assert.ok(liveOpportunityPrior(a,evidence.action,evidence.context)>=-.8);
});
