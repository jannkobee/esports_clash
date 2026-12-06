import assert from 'node:assert/strict';
import {test} from 'node:test';
import {FpsLiveMechanicsLearner,applyFpsMechanicsRound,createFpsMechanicsModel,loadFpsMechanicsModel} from './fps/fpsLiveMechanicsLearning.ts';
import {FPS_MECHANICS_STORAGE_KEY,readFpsMechanicsLearning,saveFpsMechanicsRound} from './fps/fpsLiveMechanicsLearningStorage.ts';
import {FPS_LEARNING_STORAGE_KEY} from './fps/fpsLiveLearningStorage.ts';

test('aim evidence stays bounded, private to the shooter and band, and persists through the round store', () => {
  const legacy = createFpsMechanicsModel();
  assert.deepEqual(loadFpsMechanicsModel(legacy), legacy);
  const learner = new FpsLiveMechanicsLearner({ updateModel: false });
  for (let i = 0; i < 120; i++) learner.recordAim('player', 20, 'head', 'head', .5);
  learner.recordAim('player', 8, 'body', 'body');
  learner.recordAim('other', 20, 'head', undefined);
  assert.equal(learner.aimHistory.read('player', 20).head.shots, 48);
  assert.equal(learner.aimHistory.read('player', 8).head, undefined);
  assert.equal(learner.aimHistory.read('other', 20).head.headshotKills, 0);
  assert.equal(learner.checkpoint().aimHistory, undefined);
  const round = learner.completeRound('blue', 'aim-only');
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
  saveFpsMechanicsRound(round, storage);
  saveFpsMechanicsRound(round, storage);
  const saved = readFpsMechanicsLearning(storage);
  assert.equal(saved.rounds, 1);
  const frozen = new FpsLiveMechanicsLearner({ mode: 'frozen', model: saved });
  const evidence = frozen.aimHistory.read('player', 20).head;
  assert.ok(Math.abs(evidence.headshotKills - 48) < 1e-8);
  assert.ok(Math.abs(evidence.killSeconds - 24) < 1e-8);
  frozen.recordAim('player', 20, 'head', undefined);
  assert.equal(frozen.completeRound('blue', 'frozen'), undefined);
  assert.deepEqual(frozen.checkpoint(), saved);
  assert.deepEqual(frozen.aimHistory.read('player', 20).head, evidence);
  assert.equal(loadFpsMechanicsModel({ ...saved, aimHistory: [{ ...evidence, shots: 49 }] }), undefined);
});

test('rifle cadence learns from combat outcomes and commits only at round completion',()=>{
  const learner=new FpsLiveMechanicsLearner(),context='far:steady:loaded';
  const action=learner.choose('actor','enemy','blue',context,()=>.99,0);
  assert.equal(action,'burst');
  assert.equal(learner.choose('actor','enemy','blue',context,()=>0,0),action,'unchanged conditions do not reroll exploration');
  learner.recordDamage('actor','enemy',30);learner.recordKill('actor','enemy');
  assert.equal(learner.stats().updates,0,'live feedback remains pending until a round completes');
  const round=learner.completeRound('blue','round-1');
  assert.equal(round.samples.length,1);assert.ok(round.samples[0].reward>0);
  assert.equal(learner.stats().updates,1);assert.equal(learner.stats().rounds,1);
  assert.ok(learner.model.values[context].burst>.12);
});

test('combat checkpoints validate and persist separately from route reports',()=>{
  const model=createFpsMechanicsModel(),round={id:'persist-1',samples:[{context:'near:moving:low',action:'sustain',reward:.7}]};
  assert.equal(applyFpsMechanicsRound(model,round),true);assert.equal(applyFpsMechanicsRound(model,round),false);
  assert.equal(loadFpsMechanicsModel({...model,compatibility:'other'}),undefined);
  assert.throws(()=>applyFpsMechanicsRound(model,{id:'bad',samples:[{...round.samples[0],reward:3}]}));
  const data=new Map(),storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
  saveFpsMechanicsRound(round,storage);
  assert.equal(readFpsMechanicsLearning(storage).rounds,1);
  assert.notEqual(FPS_MECHANICS_STORAGE_KEY,FPS_LEARNING_STORAGE_KEY);
});

test('learned cadence tips close decisions and credits each trigger choice with its own outcome', () => {
  const context = 'far:steady:loaded';
  const model = createFpsMechanicsModel();
  model.values[context] = {burst: -.5, sustain: .5};
  const learner = new FpsLiveMechanicsLearner({model});
  const decide = score => learner.choose('actor', 'enemy', 'blue', context, () => .99, score);
  assert.equal(decide(-.05), 'sustain', 'experience can tip an otherwise close choice');
  learner.recordDamage('actor', 'enemy', 30);
  assert.equal(decide(-.2), 'burst', 'worse shot quality can change the choice during the same duel');
  learner.recordIncoming('actor', 'enemy', 30);
  const {samples} = learner.completeRound('blue', 'cadence-choices');
  assert.deepEqual(samples.map(sample => sample.action), ['sustain', 'burst']);
  assert.ok(samples[0].reward > 0 && samples[1].reward < 0);
});
