import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceLiveRenderQuality,createLiveRenderQualityState} from './fps/fpsLiveRenderQuality.ts';

function run(state,scale,frameSeconds,seconds,baseShadow=2048){
  return advanceLiveRenderQuality(state,scale,1,frameSeconds,seconds,baseShadow);
}

test('sustained slow frames lower render resolution promptly within the device bounds',()=>{
  let state=createLiveRenderQualityState(2048),scale=1;
  for(let i=0;i<4;i++){const next=run(state,scale,1/30,.25);state=next.state;scale=next.scale;}
  assert.ok(scale>1&&scale<1.8,'the scaler reacts within one second');
  for(let i=0;i<16;i++){const next=run(state,scale,1/30,.25);state=next.state;scale=next.scale;}
  assert.equal(scale,1.8);
});

test('slow frames lower shadow resolution only after sustained load',()=>{
  let state=createLiveRenderQualityState(2048),scale=1;
  for(let i=0;i<7;i++){const next=run(state,scale,1/30,.25);state=next.state;scale=next.scale;}
  assert.equal(state.shadowResolution,2048);
  const next=run(state,scale,1/30,.25);
  assert.equal(next.state.shadowResolution,1024);
});

test('fast frames restore resolution gradually and restore shadows after longer headroom',()=>{
  let state=createLiveRenderQualityState(1024),scale=1.8;
  for(let i=0;i<52;i++){const next=run(state,scale,1/60,.25);state=next.state;scale=next.scale;}
  assert.ok(scale<1.8&&scale>1,'resolution recovers in gradual steps');
  assert.equal(state.shadowResolution,2048);
});

test('the hysteresis band does not trigger a quality transition',()=>{
  let state=createLiveRenderQualityState(2048),scale=1.4;
  for(let i=0;i<40;i++){const next=run(state,scale,1/45,.25);state=next.state;scale=next.scale;}
  assert.equal(scale,1.4);
  assert.equal(state.shadowResolution,2048);
});

test('invalid inputs cannot push render resolution outside its bounds',()=>{
  assert.equal(run(createLiveRenderQualityState(2048),3,1/60,.1).scale,1.8);
  assert.equal(run(createLiveRenderQualityState(2048),.5,1/30,.1).scale,1);
  assert.equal(run(createLiveRenderQualityState(2048),1.4,Number.NaN,.1).scale,1.4);
});

test('1024 base shadows step down to 512, disable PCF, throttle refresh, and halve volume depth under sustained load',()=>{
  let state=createLiveRenderQualityState(1024),scale=1;
  for(let i=0;i<8;i++){const next=run(state,scale,1/30,.25,1024);state=next.state;scale=next.scale;}
  assert.equal(state.shadowResolution,512);
  assert.equal(state.shadowPcf,false);
  assert.equal(state.shadowRefreshRate,2);
  assert.equal(state.volumeDepthScale,0.5);
  for(let i=0;i<52;i++){const next=run(state,scale,1/60,.25,1024);state=next.state;scale=next.scale;}
  assert.equal(state.shadowResolution,1024);
  assert.equal(state.shadowPcf,true);
  assert.equal(state.shadowRefreshRate,1);
  assert.equal(state.volumeDepthScale,1);
});
