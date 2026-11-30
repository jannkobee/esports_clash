// Draw-call compaction (2026-11-22): tinted static batches, compacted operatives and equipment, exact looks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,MeshBuilder,StandardMaterial,Color3,VertexBuffer,Vector3,FresnelParameters,TransformNode,ShaderStore} from '@babylonjs/core';
import '@babylonjs/core/Shaders/default.fragment.js';
import {batchStaticLiveGeometry,compactLiveRig,liveTintSignature,LiveTintMaterials,LIVE_TINT_KIND} from './fps/fpsLiveRenderOptimization.ts';
import {createTacticalOperativeMesh,create3DWeaponMesh} from './fps/fpsLiveViewer.ts';

function fixture(){
  const engine=new NullEngine(),scene=new Scene(engine),materials=new Map();
  const material=hex=>{if(!materials.has(hex)){const m=new StandardMaterial(hex,scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=new Color3(.06,.06,.07);m.specularPower=16;materials.set(hex,m);}return materials.get(hex);};
  return {scene,material,tints:new LiveTintMaterials(scene,'test-tint'),dispose(){scene.dispose();engine.dispose();}};
}
const enabledMeshes=root=>root.getChildMeshes(false).filter(mesh=>mesh.isEnabled(false)&&mesh.getTotalVertices()>0);
const vertexCount=meshes=>meshes.reduce((n,mesh)=>n+mesh.getTotalVertices(),0);
const LIMB=/-torso$|-head$|-arm-[lr]$|-leg-[lr]$|-shin-[lr]$|-forearm-[lr]$|-boot-[lr]$/;

test('tint signatures ignore only the diffuse colour',()=>{
  const f=fixture();
  try{
    const a=f.material('#aa3322'),b=f.material('#2233aa');
    assert.ok(liveTintSignature(a));
    assert.equal(liveTintSignature(a),liveTintSignature(b));
    const shiny=f.material('#aa3323');shiny.specularPower=96;
    assert.notEqual(liveTintSignature(shiny),liveTintSignature(a));
    const lifted=f.material('#aa3324');lifted.zOffset=-.6;
    assert.notEqual(liveTintSignature(lifted),liveTintSignature(a));
    const glowing=f.material('#aa3325');glowing.emissiveColor=new Color3(.1,0,0);
    assert.notEqual(liveTintSignature(glowing),liveTintSignature(a));
    const fresnel=f.material('#aa3326');fresnel.diffuseFresnelParameters=new FresnelParameters();
    assert.equal(liveTintSignature(fresnel),undefined);
    const detailed=f.material('#aa3327');detailed.detailMap.isEnabled=true;
    assert.equal(liveTintSignature(detailed),undefined);
  }finally{f.dispose();}
});

test('the tint is applied where the material colour applies, before the lighting clamp',()=>{
  const f=fixture();
  try{
    const source=f.material('#808080'),tinted=f.tints.material(source,liveTintSignature(source));
    assert.deepEqual(tinted.diffuseColor.asArray(),[1,1,1]);
    assert.equal(tinted.specularPower,source.specularPower);
    assert.equal(f.tints.material(f.material('#123456'),liveTintSignature(source)),tinted,'one copy per look');
    const plugin=tinted.pluginManager.getPlugin('LiveDiffuseTint');
    assert.ok(plugin);
    assert.match(plugin.getCustomCode('fragment').CUSTOM_FRAGMENT_UPDATE_DIFFUSE,/diffuseColor\*=vLiveTint/);
    // Guard against a Babylon upgrade moving the injection point after the clamp (sunlit faces would darken).
    const shader=ShaderStore.ShadersStore.defaultPixelShader;
    const point=shader.indexOf('#define CUSTOM_FRAGMENT_UPDATE_DIFFUSE'),clamp=shader.indexOf('vec3 finalDiffuse=clamp(diffuseBase*diffuseColor');
    assert.ok(point>0&&clamp>point,'the diffuse injection precedes the lighting clamp');
  }finally{f.dispose();}
});

test('map batches merge every colour of one surface into one draw and keep each colour exactly',()=>{
  const f=fixture();
  try{
    const colours=['#a83a2c','#3c6e91','#d8c9a4','#56704a','#c99772','#111111'];
    const make=()=>colours.map((hex,i)=>{const box=MeshBuilder.CreateBox(`wall-${hex}-${i}`,{width:1+i*.2,height:2,depth:1},f.scene);box.position.set(i*3,1,0);box.material=f.material(hex);return box;});
    const legacy=batchStaticLiveGeometry(make());
    assert.equal(legacy.output,colours.length,'without tints each colour keeps its own draw');
    for(const mesh of legacy.meshes)mesh.dispose();
    const boxes=make(),perBox=boxes.map(box=>box.getTotalVertices());
    const result=batchStaticLiveGeometry(boxes,undefined,f.tints);
    assert.equal(result.output,1);
    assert.equal(result.outputVertices,result.inputVertices);
    const [merged]=result.meshes,tint=merged.getVerticesData(LIVE_TINT_KIND);
    assert.equal(merged.isVerticesDataPresent(VertexBuffer.ColorKind),false,'no vertex colours, which would multiply after the clamp');
    assert.deepEqual(merged.material.diffuseColor.asArray(),[1,1,1]);
    let offset=0;
    for(const [i,hex] of colours.entries()){
      const expected=Color3.FromHexString(hex);
      for(let v=offset;v<offset+perBox[i];v++)assert.deepEqual([tint[v*3],tint[v*3+1],tint[v*3+2]].map(x=>+x.toFixed(6)),[expected.r,expected.g,expected.b].map(x=>+x.toFixed(6)));
      offset+=perBox[i];
    }
  }finally{f.dispose();}
});

test('a sign board carrying its lettering is never merged away',()=>{
  const f=fixture();
  try{
    const board=MeshBuilder.CreateBox('sign-board',{width:2,height:.5,depth:.04},f.scene);board.material=f.material('#3d5c58');
    const lettering=MeshBuilder.CreatePlane('sign-face',{width:1.9,height:.45},f.scene);lettering.parent=board;lettering.position.z=-.03;lettering.material=f.material('#e4d1a6');
    const wall=MeshBuilder.CreateBox('plain-wall',{width:3,height:3,depth:.3},f.scene);wall.material=f.material('#8d9b8e');wall.position.x=5;
    const other=MeshBuilder.CreateBox('plain-wall-2',{width:3,height:3,depth:.3},f.scene);other.material=f.material('#b0a58b');other.position.x=9;
    batchStaticLiveGeometry([board,wall,other],undefined,f.tints);
    assert.equal(board.isDisposed(),false);assert.equal(lettering.isDisposed(),false);assert.equal(lettering.parent,board);
    assert.equal(wall.isDisposed(),true,'ordinary pieces still batch');
  }finally{f.dispose();}
});

test('operative compaction keeps every pivot, the toggled parts and the same limb shadow set',t=>{
  const f=fixture();
  try{
    for(const force of ['ct','t']){
      const op=createTacticalOperativeMesh(force,`compact-${force}`,f.scene,f.material);
      // Counted now: merged-away pieces are disposed by compaction and report no vertices afterwards.
      const before=enabledMeshes(op.root),beforeVertices=vertexCount(before),limbVertices=vertexCount(before.filter(mesh=>LIMB.test(mesh.name)));
      const carry=op.utilityCarry.map(c=>c.mesh),own=mesh=>mesh===op.magazine||mesh.name.includes('-kit-carry-');
      const pivots=[op.spine,op.headPivot,op.leftArmPivot,op.rightArmPivot,op.leftElbowPivot,op.rightElbowPivot,op.leftLegPivot,op.rightLegPivot,op.leftKneePivot,op.rightKneePivot];
      const pivotVertices=pivots.map(pivot=>vertexCount(pivot.getChildMeshes(true).filter(m=>m.isEnabled(false))));
      const after=compactLiveRig(op.root,f.tints,own,mesh=>LIMB.test(mesh.name)?'limb':'kit');
      t.diagnostic(`${force}: ${before.length} -> ${after.length} meshes`);
      assert.ok(after.length<=before.length*.62,`${force} ${before.length} -> ${after.length}`);
      assert.equal(vertexCount(after),beforeVertices,'no geometry lost');
      assert.deepEqual(pivots.map(pivot=>vertexCount(pivot.getChildMeshes(true).filter(m=>m.isEnabled(false)))),pivotVertices,'each pivot keeps its own geometry');
      for(const pivot of pivots)assert.equal(pivot.isDisposed(),false);
      assert.equal(op.magazine.isDisposed(),false);assert.equal(op.magazine.parent,op.root);
      for(const mesh of carry){assert.equal(mesh.isDisposed(),false);assert.equal(mesh.parent,op.spine);}
      const limbs=op.root.getChildMeshes(false).filter(mesh=>(mesh.metadata?.liveRigClass??(LIMB.test(mesh.name)?'limb':'kit'))==='limb');
      assert.equal(vertexCount(limbs),limbVertices,'the shadow casters cover exactly the limbs and boots');
    }
  }finally{f.dispose();}
});

test('merged pieces keep the normals they shaded with on their own',()=>{
  const f=fixture();
  try{
    const pivot=new TransformNode('pivot',f.scene);
    const squashed=MeshBuilder.CreateSphere('squashed',{diameter:1,segments:8},f.scene);
    squashed.parent=pivot;squashed.scaling.set(1.3,.7,.4);squashed.rotation.set(.3,.9,-.2);squashed.position.set(.1,.2,.3);squashed.material=f.material('#c99772');
    const other=MeshBuilder.CreateBox('other',{size:.2},f.scene);other.parent=pivot;other.material=f.material('#1b232c');
    const local=squashed.computeWorldMatrix(true).clone(),normals=squashed.getVerticesData(VertexBuffer.NormalKind),count=squashed.getTotalVertices();
    local.setTranslationFromFloats(0,0,0);
    const normalMatrix=local.clone().invert().transpose(),expected=[],n=new Vector3();
    for(let i=0;i<count;i++){Vector3.TransformNormalFromFloatsToRef(normals[i*3],normals[i*3+1],normals[i*3+2],normalMatrix,n);expected.push(n.normalize().clone());}
    compactLiveRig(pivot,f.tints);
    const [merged]=pivot.getChildMeshes(true);
    assert.equal(pivot.getChildMeshes(true).length,1);
    const out=merged.getVerticesData(VertexBuffer.NormalKind);
    for(let i=0;i<count;i++){
      const got=new Vector3(out[i*3],out[i*3+1],out[i*3+2]).normalize();
      assert.ok(Vector3.Dot(got,expected[i])>.9999,`vertex ${i}`);
    }
  }finally{f.dispose();}
});

test('equipment compaction keeps the pistol slide, the pull ring and the muzzle socket',()=>{
  const f=fixture();
  try{
    const pistol=create3DWeaponMesh('usp_s','compact-usp',f.scene,f.material),slide=pistol.metadata.slide,muzzle=pistol.metadata.muzzle;
    compactLiveRig(pistol,f.tints,mesh=>mesh===slide||mesh.name.endsWith('-grenade-pull-ring'));
    assert.ok(enabledMeshes(pistol).length<=4,'a carried handgun stays within four draw calls');
    assert.equal(slide.isDisposed(),false);assert.equal(slide.parent,pistol);
    assert.equal(muzzle.isDisposed(),false);assert.equal(muzzle.parent,pistol);
    const flash=create3DWeaponMesh('flash','compact-flash',f.scene,f.material);
    compactLiveRig(flash,f.tints,mesh=>mesh.name.endsWith('-grenade-pull-ring'));
    const ring=flash.getChildMeshes(true).find(mesh=>mesh.name.endsWith('-grenade-pull-ring'));
    assert.ok(ring&&!ring.isDisposed());
  }finally{f.dispose();}
});
