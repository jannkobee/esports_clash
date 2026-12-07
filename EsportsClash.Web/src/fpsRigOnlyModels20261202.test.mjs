import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine, Scene, StandardMaterial, SceneLoader} from '@babylonjs/core';
import {OperativeRigLibrary} from './fps/fpsOperativeRig.ts';
import {createLiveXrayMaterial, createTacticalOperativeMesh, FpsLiveViewer} from './fps/fpsLiveViewer.ts';

const bytes=force=>readFileSync(new URL(`../public/models/fps-operatives/${force}-operative.glb`,import.meta.url));
function fixture(){const engine=new NullEngine(),scene=new Scene(engine),library=new OperativeRigLibrary(scene);
 const material=new StandardMaterial('equipment',scene);return {scene,library,getMat:()=>material,dispose(){library.dispose();scene.dispose();engine.dispose();}};}

test('both GLBs must finish loading before the broadcast can start',async()=>{
 const f=fixture(),gates={},started=[];
 f.library.loadFromUrl=async force=>{started.push(force);await new Promise(resolve=>gates[force]=resolve);return f.library.loadFromBuffer(force,bytes(force));};
 try{
  let ready=false;const preparing=f.library.prepare().then(()=>ready=true);
  assert.deepEqual(started,['ct','t']);assert.equal(ready,false);
  gates.ct();await new Promise(resolve=>setTimeout(resolve,20));assert.equal(ready,false,'One ready faction must not start a partially invisible match');
  gates.t();await preparing;assert.equal(ready,true);assert.ok(f.library.isReady('ct')&&f.library.isReady('t'));
 }finally{f.dispose();}
});

test('live and corpse operatives contain only the rigged body plus independently carried equipment',async()=>{
 const f=fixture(),casters=[];
 try{
  for(const force of ['ct','t'])await f.library.loadFromBuffer(force,bytes(force));
  await f.library.prepare();
  const viewer={operativeRigs:f.library,material:f.getMat,xrayMatCT:createLiveXrayMaterial(f.scene,'ct'),xrayMatT:createLiveXrayMaterial(f.scene,'t'),shadows:{addShadowCaster:m=>casters.push(m)}};
  for(const force of ['ct','t'])for(const kind of ['live','corpse']){
   const id=`only-${force}-${kind}`,op=createTacticalOperativeMesh(force,id,f.scene,f.getMat);
   assert.equal(op.root.getChildMeshes().length,5);
   assert.equal(op.root.getChildMeshes().filter(m=>m.isEnabled()).length,0);
   assert.equal(FpsLiveViewer.prototype.attachRiggedModelIfReady.call(viewer,op,force,id),true);
   const meshes=op.root.getChildMeshes().filter(m=>m.getTotalVertices()>0);
   assert.equal(meshes.length,op.rigged.meshes.length+5+2);
   assert.equal(op.xrayMeshes.length,2);assert.ok(op.xrayMeshes.every(m=>!m.isEnabled()&&!m.isPickable&&m.skeleton===op.rigged.skeleton));
   assert.ok(op.rigged.meshes.every(m=>m.skeleton&&m.isEnabled()));
   assert.equal(meshes.filter(m=>m.isEnabled()).length,op.rigged.meshes.length);
   assert.equal(op.rigged.shadowCasters.length,2);
  }
  assert.equal(casters.length,8);
 }finally{f.dispose();}
});

test('a failed GLB load reports its faction instead of silently falling back',async()=>{
 const f=fixture(),load=SceneLoader.LoadAssetContainerAsync;
 SceneLoader.LoadAssetContainerAsync=async()=>{throw new Error('fixture: asset unavailable');};
 try{await assert.rejects(f.library.prepare(),/CT 3D model could not load/);assert.equal(f.library.isReady('ct'),false);assert.equal(f.library.isReady('t'),false);}
 finally{SceneLoader.LoadAssetContainerAsync=load;f.dispose();}
});
test('the loading barrier stages all ten rigged bodies before readiness',async()=>{
 const f=fixture(),previous=globalThis.requestAnimationFrame,callbacks=[];
 const viewer=Object.create(FpsLiveViewer.prototype);
 Object.assign(viewer,{scene:f.scene,operativeRigs:f.library,material:f.getMat,actors:new Map(),mapRuntime:{terrain:{floorAt:()=>0}},
  shadows:{addShadowCaster(){}}});
 globalThis.requestAnimationFrame=callback=>{callbacks.push(callback);return callbacks.length;};
 try{
  for(const force of ['ct','t'])await f.library.loadFromBuffer(force,bytes(force));
  const players=Array.from({length:10},(_,i)=>({id:`prepared-${i}`,attacking:i>=5}));
  const preparing=viewer.prepareOperatives(players);assert.equal(viewer.actors.size,0);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(viewer.actors.size,0,'No body may be created before its loading frame');
  for(let i=0;i<10;i++){
   assert.equal(callbacks.length,1,'Only one attachment may wait for a frame');
   callbacks.shift()(0);await new Promise(resolve=>setTimeout(resolve,0));
   assert.equal(viewer.actors.size,i+1,'Each completed frame attaches exactly one body');
  }
  await preparing;
  assert.equal(viewer.actors.size,10);
  for(const view of viewer.actors.values()){assert.ok(view.operative.rigged);assert.equal(view.operative.root.isEnabled(),false);}
 }finally{if(previous)globalThis.requestAnimationFrame=previous;else delete globalThis.requestAnimationFrame;f.dispose();}
});
