import {AbstractMesh,BaseTexture,Color3,MaterialPluginBase,Mesh,StandardMaterial,TransformNode,Vector3,VertexBuffer,type Material,type MaterialDefines,type Scene,type ShadowGenerator} from '@babylonjs/core';
import {GetMergedStore} from '@babylonjs/core/Misc/decorators.functions.js';
import type {LivePlayer} from './fpsLiveSimulation.ts';

/** Vertex attribute carrying each merged piece's own material colour. */
export const LIVE_TINT_KIND='liveTint';

/**
 * Applies a per-vertex colour where StandardMaterial applies its own diffuse colour (before the lighting clamp),
 * so pieces that differed only by material colour can share one draw call and still light exactly as before.
 * Plain vertex colours would not: StandardMaterial multiplies them after the clamp, which darkens sunlit faces.
 */
class LiveDiffuseTintPlugin extends MaterialPluginBase {
  constructor(material:Material){super(material,'LiveDiffuseTint',150,{LIVE_DIFFUSE_TINT:false});this._enable(true);}
  override getClassName():string{return 'LiveDiffuseTintPlugin';}
  override prepareDefines(defines:MaterialDefines,_scene:Scene,mesh:AbstractMesh):void{defines['LIVE_DIFFUSE_TINT']=mesh.isVerticesDataPresent(LIVE_TINT_KIND);}
  override getAttributes(attributes:string[],_scene:Scene,mesh:AbstractMesh):void{if(mesh.isVerticesDataPresent(LIVE_TINT_KIND))attributes.push(LIVE_TINT_KIND);}
  override getCustomCode(shaderType:string):{[point:string]:string}{
    return shaderType==='vertex'?{
      CUSTOM_VERTEX_DEFINITIONS:`#ifdef LIVE_DIFFUSE_TINT\nattribute vec3 ${LIVE_TINT_KIND};\nvarying vec3 vLiveTint;\n#endif\n`,
      CUSTOM_VERTEX_MAIN_END:`#ifdef LIVE_DIFFUSE_TINT\nvLiveTint=${LIVE_TINT_KIND};\n#endif\n`,
    }:{
      CUSTOM_FRAGMENT_DEFINITIONS:`#ifdef LIVE_DIFFUSE_TINT\nvarying vec3 vLiveTint;\n#endif\n`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE:`#ifdef LIVE_DIFFUSE_TINT\ndiffuseColor*=vLiveTint;\n#endif\n`,
    };
  }
}

const TINT_IGNORED=new Set(['id','uniqueId','name','metadata','diffuseColor','state','checkReadyOnEveryCall','checkReadyOnlyOnce','_imageProcessingConfiguration']);
const describeValue=(value:unknown):string=>{
  if(value===null||value===undefined)return '-';
  if(typeof value!=='object')return String(value);
  const array=(value as {asArray?:()=>number[]}).asArray;
  return typeof array==='function'?array.call(value).join(','):JSON.stringify(value);
};

/**
 * Everything about a StandardMaterial's look except its diffuse colour, or undefined when the material cannot be
 * tinted (another class, an enabled plugin, fresnel terms, custom shader hooks or its own image processing).
 * Reads Babylon's own list of serialisable properties, so a property added to the material is never ignored.
 */
export function liveTintSignature(material:Material|null|undefined):string|undefined {
  if(!(material instanceof StandardMaterial)||material.getClassName()!=='StandardMaterial')return;
  const m=material as unknown as StandardMaterial&Record<string,unknown>;
  if((material as unknown as Record<string,unknown>).customShaderNameResolve||m.onBindObservable.hasObservers()||m.stencil?.enabled)return;
  const plugins=(m.pluginManager as unknown as {_plugins?:MaterialPluginBase[]}|undefined)?._plugins??[];
  if(plugins.some(plugin=>plugin.getClassName()!=='DetailMapConfiguration')||m.detailMap?.isEnabled)return;
  if(m.imageProcessingConfiguration!==m.getScene().imageProcessingConfiguration)return;
  const parts:string[]=[];
  try{
    for(const [key,meta] of Object.entries(GetMergedStore(m))){
      if(TINT_IGNORED.has(key))continue;
      const value=m[key];
      if(meta.type===3){if(value)return;continue;}
      parts.push(`${key}=${meta.type===1?(value instanceof BaseTexture?`t${value.uniqueId}`:'-'):describeValue(value)}`);
    }
  }catch{return;}
  return parts.join(';');
}

/** One shared tinted copy of each material look; the copy references the source textures, never clones them. */
export class LiveTintMaterials {
  private readonly materials=new Map<string,StandardMaterial>();
  private readonly scene:Scene;
  private readonly prefix:string;
  constructor(scene:Scene,prefix:string){this.scene=scene;this.prefix=prefix;}
  get size():number{return this.materials.size;}
  material(source:StandardMaterial,signature:string):StandardMaterial{
    let tinted=this.materials.get(signature);
    if(tinted)return tinted;
    tinted=new StandardMaterial(`${this.prefix}-${this.materials.size}`,this.scene);
    const target=tinted as unknown as Record<string,unknown>,from=source as unknown as Record<string,unknown>;
    for(const key of Object.keys(GetMergedStore(source))){
      if(TINT_IGNORED.has(key))continue;
      const value=from[key];
      try{target[key]=value&&typeof value==='object'&&!(value instanceof BaseTexture)&&typeof (value as {clone?:unknown}).clone==='function'?(value as {clone:()=>unknown}).clone():value;}catch{/* Read-only property: the default applies. */}
    }
    tinted.diffuseColor=Color3.White();
    new LiveDiffuseTintPlugin(tinted);
    this.materials.set(signature,tinted);
    return tinted;
  }
  /** Textures belong to the source materials and are left alone. */
  dispose():void{for(const material of this.materials.values())material.dispose(false,false);this.materials.clear();}
}

/**
 * Merge meshes whose materials share a tint signature into one mesh that keeps every piece's own colour.
 * Pieces must share vertex layout and carry no vertex colours of their own. The caller disposes the sources
 * after a successful merge; a failed merge leaves them as they were.
 */
export function mergeLiveTinted(meshes:Mesh[],tints:LiveTintMaterials,signature:string):Mesh|null {
  const source=meshes[0]?.material;
  if(!(source instanceof StandardMaterial))return null;
  const originalNormals:[Mesh,Float32Array|number[]][]=[],normal=new Vector3();
  for(const mesh of meshes){
    // A cloned mesh shares its vertex buffers with its siblings; the writes below must stay on this piece.
    if((mesh.geometry?.meshes.length??0)>1)mesh.makeGeometryUnique();
    const color=(mesh.material as StandardMaterial).diffuseColor,count=mesh.getTotalVertices(),colors=new Float32Array(count*4);
    for(let i=0;i<count;i++){colors[i*4]=color.r;colors[i*4+1]=color.g;colors[i*4+2]=color.b;colors[i*4+3]=1;}
    mesh.setVerticesData(VertexBuffer.ColorKind,colors,false,4);
    // Merging bakes normals through the plain transform, which tilts them on non-uniformly scaled pieces (a
    // torso 0.59 deep, a sculpted head). Pre-multiplying by (M^-1)^T M^-1 makes the baked result the
    // inverse-transpose, so merged pieces shade exactly as they did when drawn on their own.
    const normals=mesh.getVerticesData(VertexBuffer.NormalKind);
    const linear=mesh.computeWorldMatrix(true).clone();linear.setTranslationFromFloats(0,0,0);
    const inverse=linear.clone().invert();
    if(normals&&Number.isFinite(inverse.m[0])&&linear.determinant()!==0){
      const correction=inverse.transpose().multiply(inverse),corrected=new Float32Array(normals.length);
      for(let i=0;i<normals.length;i+=3){
        Vector3.TransformNormalFromFloatsToRef(normals[i],normals[i+1],normals[i+2],correction,normal);
        corrected[i]=normal.x;corrected[i+1]=normal.y;corrected[i+2]=normal.z;
      }
      originalNormals.push([mesh,Float32Array.from(normals)]);
      mesh.setVerticesData(VertexBuffer.NormalKind,corrected,false,3);
    }
  }
  let merged:Mesh|null=null;
  try{merged=Mesh.MergeMeshes(meshes,false,true);}
  finally{
    if(!merged){
      for(const mesh of meshes)mesh.removeVerticesData(VertexBuffer.ColorKind);
      for(const [mesh,normals] of originalNormals)mesh.setVerticesData(VertexBuffer.NormalKind,normals,false,3);
    }
  }
  if(!merged)return null;
  const colors=merged.getVerticesData(VertexBuffer.ColorKind);
  if(colors){
    const tint=new Float32Array(colors.length/4*3);
    for(let i=0,j=0;i<colors.length;i+=4,j+=3){tint[j]=colors[i];tint[j+1]=colors[i+1];tint[j+2]=colors[i+2];}
    merged.removeVerticesData(VertexBuffer.ColorKind);
    merged.setVerticesData(LIVE_TINT_KIND,tint,false,3);
  }
  merged.material=tints.material(source,signature);
  return merged;
}

/**
 * Draw-call compaction for an articulated rig (operative, held or dropped weapon): the rigid pieces on each pivot
 * merge into one mesh per material look. Pivots, their animation and every kept piece are unchanged; `keep`
 * names pieces that move or toggle on their own, and pieces of different `classify` classes never share a mesh
 * (merged meshes record theirs as `metadata.liveRigClass`). Returns the rig's visible meshes after compaction.
 */
export function compactLiveRig(root:TransformNode,tints:LiveTintMaterials,keep:(mesh:Mesh)=>boolean=()=>false,classify:(mesh:Mesh)=>string=()=>''):Mesh[] {
  const pivots=[root,...root.getChildTransformNodes(false,node=>!(node instanceof AbstractMesh))];
  for(const pivot of pivots){
    const groups=new Map<string,Mesh[]>();
    for(const mesh of pivot.getChildMeshes(true)){
      if(!(mesh instanceof Mesh)||keep(mesh)||!mesh.isEnabled(false)||mesh.getChildren().length||!mesh.getTotalVertices()||mesh.skeleton||mesh.morphTargetManager
        ||mesh.isVerticesDataPresent(VertexBuffer.ColorKind)||mesh.visibility<1||!mesh.material||mesh.material.needAlphaBlending())continue;
      const signature=liveTintSignature(mesh.material);
      if(signature===undefined)continue;
      const key=`${signature}|${classify(mesh)}|${mesh.getVerticesDataKinds().sort().join(',')}|${mesh.receiveShadows}|${mesh.renderingGroupId}|${mesh.layerMask}|${mesh.isPickable}`;
      const group=groups.get(key);if(group)group.push(mesh);else groups.set(key,[mesh]);
    }
    for(const [key,group] of groups){
      if(group.length<2)continue;
      const {receiveShadows,renderingGroupId,layerMask,isPickable}=group[0],liveRigClass=classify(group[0]);
      // Unparented, each piece's local transform is its world transform, so the merge lands in pivot space.
      for(const mesh of group)mesh.parent=null;
      const merged=mergeLiveTinted(group,tints,key.slice(0,key.indexOf('|')));
      if(!merged){for(const mesh of group)mesh.parent=pivot;continue;}
      for(const mesh of group)mesh.dispose(false,false);
      merged.name=`${pivot.name}-compact`;merged.parent=pivot;merged.receiveShadows=receiveShadows;
      merged.renderingGroupId=renderingGroupId;merged.layerMask=layerMask;merged.isPickable=isPickable;merged.metadata={liveRigClass};
    }
  }
  return root.getChildMeshes(false).filter((mesh):mesh is Mesh=>mesh instanceof Mesh&&mesh.isEnabled(false));
}

/** Bounded reuse of weapon/viewmodel meshes across equip and camera changes. */
export class LiveRenderCache<K,V>{
  private values=new Map<K,V>();
  private readonly limit:number;
  private readonly disposeValue:(value:V)=>void;
  constructor(limit:number,disposeValue:(value:V)=>void){this.limit=limit;this.disposeValue=disposeValue;}
  has(key:K):boolean{return this.values.has(key);}
  get(key:K,create:()=>V):V{
    let value=this.values.get(key);
    if(value===undefined)value=create();
    this.values.delete(key);this.values.set(key,value);
    while(this.values.size>this.limit){const oldest=this.values.keys().next().value!;this.disposeValue(this.values.get(oldest)!);this.values.delete(oldest);}
    return value;
  }
  clear(){for(const value of this.values.values())this.disposeValue(value);this.values.clear();}
}

/**
 * Merge immutable opaque geometry sharing material, vertex layout and shadow behavior. With `tints`, materials
 * that differ only by diffuse colour also share a batch (each piece keeps its colour through `LIVE_TINT_KIND`);
 * pieces that already carry vertex colours keep batching by exact material.
 */
export function batchStaticLiveGeometry(meshes:readonly Mesh[],shadows?:ShadowGenerator,tints?:LiveTintMaterials){
  const groups=new Map<string,{meshes:Mesh[];signature?:string}>(),casters=new Set(shadows?.getShadowMap()?.renderList??[]);
  const retained=new Set(meshes),inputVertices=meshes.reduce((sum,mesh)=>sum+mesh.getTotalVertices(),0);
  let mergedCount=0;
  for(const mesh of meshes){
    // A mesh with children (a sign board carrying its lettering planes) is never merged: merging disposes it.
    if(mesh.isDisposed()||mesh.parent||mesh.getChildren().length||mesh.skeleton||mesh.morphTargetManager||!mesh.material||!mesh.getTotalVertices()||mesh.visibility<1||mesh.material.needAlphaBlending())continue;
    mesh.computeWorldMatrix(true);
    const cast=shadows?casters.has(mesh):mesh.metadata?.castShadow!==false;
    const signature=tints&&!mesh.isVerticesDataPresent(VertexBuffer.ColorKind)?liveTintSignature(mesh.material):undefined;
    const look=signature===undefined?`m${mesh.material.uniqueId}`:`tint:${signature}`;
    const key=`${look}:${mesh.receiveShadows}:${mesh.renderingGroupId}:${cast}:${mesh.getVerticesDataKinds().sort().join(',')}`;
    const group=groups.get(key);if(group)group.meshes.push(mesh);else groups.set(key,{meshes:[mesh],signature});
  }
  for(const {meshes:group,signature} of groups.values()){
    if(group.length>1){
      const first=group[0],cast=shadows?casters.has(first):first.metadata?.castShadow!==false,receive=first.receiveShadows,renderingGroup=first.renderingGroupId;
      // A group on one material needs no tint; only mixed colours pay for the extra attribute.
      const merged=tints&&signature!==undefined&&group.some(mesh=>mesh.material!==first.material)?mergeLiveTinted(group,tints,signature):Mesh.MergeMeshes(group,false,true);
      if(merged){
        merged.name=`static-batch-${merged.uniqueId}`;merged.isPickable=false;merged.receiveShadows=receive;merged.renderingGroupId=renderingGroup;
        merged.metadata={castShadow:cast};
        for(const mesh of group){shadows?.removeShadowCaster(mesh);retained.delete(mesh);mesh.dispose(false,false);}
        retained.add(merged);
        if(cast)shadows?.addShadowCaster(merged);
        merged.freezeWorldMatrix();merged.doNotSyncBoundingInfo=true;mergedCount+=group.length-1;
      }
    }else{group[0].freezeWorldMatrix();group[0].doNotSyncBoundingInfo=true;}
  }
  const outputMeshes=[...retained],stats={input:meshes.length,removed:mergedCount,output:outputMeshes.length,inputVertices,outputVertices:outputMeshes.reduce((sum,mesh)=>sum+mesh.getTotalVertices(),0)};
  if(meshes[0])meshes[0].getScene().metadata={...(meshes[0].getScene().metadata??{}),fpsStaticBatch:stats};
  return {...stats,meshes:outputMeshes};
}

/**
 * Offers Babylon only the meshes that can be drawn. It readies every mesh it is offered on every frame before it asks
 * whether the mesh is hidden, and a match keeps up to two thousand hidden weapons and arms at hand.
 */
export function skipHiddenMeshes(scene:Scene):void {
  const shown={data:[] as AbstractMesh[],length:0};
  scene.getActiveMeshCandidates=()=>{
    let n=0;for(const mesh of scene.meshes)if(mesh.isEnabled())shown.data[n++]=mesh;
    shown.data.length=shown.length=n;return shown;
  };
}

/**
 * Visual interpolation only; authoritative action times, aim and physics stay intact. Given the display clock, a shot
 * or knife swing the newer snapshot holds is not shown before that clock reaches it: the last one already fired keeps
 * its kick, flash and spray step until then, so the gun, the muzzle and the tracer go off together.
 */
export function interpolateLivePlayer(before:LivePlayer|undefined,current:LivePlayer,alpha:number,renderTime?:number):LivePlayer {
  if(!before)return current;
  const t=Math.max(0,Math.min(1,alpha)),mix=(a:number,b:number)=>a+(b-a)*t;
  const sameWeapon=before.equipped===current.equipped;
  const shotAhead=renderTime!==undefined&&current.lastShot>renderTime+1e-6&&before.lastShot<current.lastShot;
  const swingAhead=renderTime!==undefined&&current.lastSwing>renderTime+1e-6&&before.lastSwing<current.lastSwing;
  return {...current,x:mix(before.x,current.x),z:mix(before.z,current.z),
    ammo:sameWeapon&&shotAhead?before.ammo:current.ammo,
    lastShot:shotAhead?before.lastShot:current.lastShot,sprayIndex:shotAhead?before.sprayIndex:current.sprayIndex,
    lastSwing:swingAhead?before.lastSwing:current.lastSwing,
    yaw:before.yaw+Math.atan2(Math.sin(current.yaw-before.yaw),Math.cos(current.yaw-before.yaw))*t,
    pitch:mix(before.pitch??0,current.pitch??0),recoilYaw:mix(before.recoilYaw??0,current.recoilYaw??0),recoilPitch:mix(before.recoilPitch??0,current.recoilPitch??0),
    jumpY:mix(before.jumpY??0,current.jumpY??0),
    groundY:before.groundY===undefined&&current.groundY===undefined?undefined:mix(before.groundY??current.groundY!,current.groundY??before.groundY!),
    jumpVy:mix(before.jumpVy??0,current.jumpVy??0),
    speed:mix(before.speed,current.speed),scopeLevel:mix(before.scopeLevel??0,current.scopeLevel??0),
    reload:sameWeapon&&before.reload>0&&current.reload>0?mix(before.reload,current.reload):current.reload,
    weaponReady:sameWeapon?mix(before.weaponReady,current.weaponReady):current.weaponReady,
    channel:sameWeapon&&before.channel>0&&current.channel>0?mix(before.channel,current.channel):current.channel};
}
