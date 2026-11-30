import { Constants, Mesh, MeshBuilder, NullEngine, RawTexture3D, ShaderMaterial, Texture, TransformNode, Vector3, type Scene } from '@babylonjs/core';
import { liveSmokeCloudLobes, liveSmokeSettle, LIVE_SMOKE_FLOOR_DROP, type LiveSmokeVolume } from './fpsLiveBrain.ts';
import { bindVolumeCamera, type LiveVolumeDepth } from './fpsVolumeDepth.ts';

/** Smoke draws after what lies on the map and before everything else see-through; its dense core hides what is behind. */
const CORE_ALPHA_INDEX = 19, CLOUD_ALPHA_INDEX = 20;

const vertexSource=`precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 worldViewProjection;
varying vec3 worldPoint;
void main(){worldPoint=(world*vec4(position,1.0)).xyz;gl_Position=worldViewProjection*vec4(position,1.0);}`;

/** Where the line of sight runs through the cloud. The optical depth is the one the bots' sight tests add up. */
const march=`precision highp float;
varying vec3 worldPoint;
uniform vec3 eyePosition;
uniform vec3 eyeForward;
uniform mat4 viewProjection;
uniform float floorLevel;
uniform vec4 lobes[15];
uniform vec3 radii[15];
uniform float fade;
uniform float hasDepth;
uniform float clearNear;
uniform vec4 depthRect;
uniform sampler2D depthMap;
float opticalDepth,weightedEntry,frontEntry,lastExit,sceneT;
bool crossCloud(vec3 direction){
  opticalDepth=0.0;weightedEntry=0.0;frontEntry=10000.0;lastExit=0.0;sceneT=10000.0;
  float weightSum=0.0,minT=clearNear,maxT=10000.0;
  if(hasDepth>0.5){
    float z=texture2D(depthMap,(gl_FragCoord.xy-depthRect.xy)/depthRect.zw).r;
    if(z>0.01)sceneT=z/max(0.05,dot(direction,eyeForward));
    maxT=min(maxT,sceneT);
  }
  if(eyePosition.y>=floorLevel){
    if(direction.y<-0.0001)maxT=min(maxT,(floorLevel-eyePosition.y)/direction.y);
  }else{
    if(direction.y>0.0001)minT=max(minT,(floorLevel-eyePosition.y)/direction.y);
    else return false;
  }
  for(int i=0;i<15;i++){
    vec3 r=max(radii[i],vec3(0.001)),o=(eyePosition-lobes[i].xyz)/r,d=direction/r;
    float a=dot(d,d),b=dot(o,d),c=dot(o,o)-1.0,disc=b*b-a*c;
    if(disc>=0.0){float root=sqrt(disc),entry=max(minT,(-b-root)/a),exit=min(maxT,(-b+root)/a);
      if(exit>entry){
        float chord=exit-entry;
        vec3 pMid=o+d*(0.5*(entry+exit));
        float r2=clamp(dot(pMid,pMid),0.0,1.0),radial=(1.0-r2)*(1.0-r2);
        opticalDepth+=chord*(0.28+0.72*radial);
        float w=chord*chord*(0.2+0.8*radial);
        weightedEntry+=entry*w;weightSum+=w;
        if(chord>0.03)frontEntry=min(frontEntry,entry);
        lastExit=max(lastExit,exit);
      }}
  }
  if(weightSum<=1e-6)return false;
  weightedEntry/=weightSum;
  frontEntry=min(frontEntry,weightedEntry);
  return true;
}
void setDepth(float t,vec3 direction){
  vec4 hit=viewProjection*vec4(eyePosition+direction*t,1.0);
  SMOKE_DEPTH=clamp(hit.z/hit.w*.5+.5,0.0,1.0);
}`;

const cloudSource=`${march}
uniform vec3 cloudOrigin;
uniform float cloudTime;
uniform float bloom;
uniform float cloudReach;
uniform vec3 sunDirection;
uniform vec3 fogColor;
uniform float fogDensity;
uniform mediump sampler3D cloudNoise;
vec4 puffs(vec3 p){return texture(cloudNoise,p);}
void main(){
  vec3 direction=normalize(worldPoint-eyePosition);
  bool through=crossCloud(direction);
  // Where the floor falls away (steps, a quay) the cloud would hang in the air. Thin mist spills over the edge: it is
  // see-through, so nobody is hidden by smoke the bots can see past.
  float mist=0.0;
  if(hasDepth>0.5&&eyePosition.y>floorLevel&&direction.y<-0.02){
    float down=(floorLevel-eyePosition.y)/direction.y;
    vec3 edge=eyePosition+direction*down;
    float reach=length((edge.xz-cloudOrigin.xz)/max(0.1,cloudReach));
    float fall=min(min(sceneT,down-1.25/direction.y)-down,4.0);
    float n=puffs(vec3(edge.xz*0.13,cloudTime*0.03).xzy).r;
    mist=clamp((1.0-exp(-max(0.0,fall)*0.85))*(1.0-smoothstep(0.58,1.06,reach+(n-0.5)*0.40)),0.0,1.0)*0.58*fade*(0.65+0.7*n)*step(down,sceneT+0.02);
  }
  if((!through||opticalDepth*fade<0.004)&&mist<0.01)discard;
  if(!through){opticalDepth=0.0;frontEntry=(floorLevel-eyePosition.y)/direction.y;weightedEntry=frontEntry;lastExit=frontEntry;}
  // The surface that is lit: the front of the cloud, or a little way ahead when the eye is inside it.
  float surfaceT=mix(frontEntry,weightedEntry,0.45);
  float shadeT=max(surfaceT,min(1.05,0.55*min(sceneT,lastExit)));
  vec3 P=eyePosition+direction*shadeT;
  // Billows anchored to the cloud, rolling outward as it blooms and drifting slowly after.
  vec3 local=P-cloudOrigin;
  vec3 outward=local/max(0.6,length(local));
  vec3 flow=vec3(cloudTime*0.016,-cloudTime*0.012,cloudTime*0.011)-outward*bloom*0.12;
  vec3 at=local*0.155+flow;
  vec4 big=puffs(at),small=puffs(at*2.7+flow*1.6+vec3(0.31,0.67,0.13));
  float h=big.r*0.60+small.r*0.28+big.g*0.12;
  const float E=0.035;
  vec3 slope=vec3(puffs(at+vec3(E,0.0,0.0)).r,puffs(at+vec3(0.0,E,0.0)).r,puffs(at+vec3(0.0,0.0,E)).r)-big.r;
  vec3 slope2=vec3(puffs(at*2.7+flow*1.6+vec3(0.31+E,0.67,0.13)).r,puffs(at*2.7+flow*1.6+vec3(0.31,0.67+E,0.13)).r,puffs(at*2.7+flow*1.6+vec3(0.31,0.67,0.13+E)).r)-small.r;
  // Thin edges fray with the billows; on average they are as thick as the sight tests say.
  float erode=(0.95*smoothstep(0.05,0.9,opticalDepth)*(1.0-smoothstep(2.2,5.0,opticalDepth))+(1.0-fade)*1.6);
  float thick=max(0.0,opticalDepth+(h-0.52)*erode)*fade;
  float alpha=1.0-exp(-thick*2.15);
  if(alpha<0.012&&mist<0.012)discard;
  // Light: which way the cloud faces here, and how much of it lies between here and the sun.
  vec3 normal=vec3(0.0);float toSun=0.0;
  for(int i=0;i<15;i++){
    vec3 r=max(radii[i],vec3(0.001)),q=(P-lobes[i].xyz)/r;
    float f=dot(q,q);
    normal+=q/r/(0.05+f*f*f);
    vec3 d=sunDirection/r;
    float a=dot(d,d),b=dot(q,d),c=f-1.0,disc=b*b-a*c;
    if(disc>0.0){float far=(-b+sqrt(disc))/a;if(far>0.0)toSun+=far-max(0.0,(-b-sqrt(disc))/a);}
  }
  normal=normalize(normalize(normal+vec3(0.0,0.0005,0.0))-slope*2.7-slope2*0.85);
  float facing=clamp(dot(normal,sunDirection)*0.62+0.38,0.0,1.0);
  float shadow=0.30+0.70*exp(-max(0.0,toSun-0.9)*0.17);
  float sky=clamp(normal.y*0.5+0.5,0.0,1.0);
  float crease=smoothstep(0.18,0.72,h);
  float rim=1.0-smoothstep(0.3,2.4,opticalDepth);
  vec3 lit=vec3(0.97,0.945,0.90)*facing*shadow*0.54;
  vec3 ambient=mix(vec3(0.315,0.312,0.306),vec3(0.425,0.450,0.480),sky);
  vec3 color=(lit+ambient)*mix(0.86,1.05,crease);
  // From inside there is no face to light: an even, slowly turning grey.
  float inside=1.0-smoothstep(clearNear+0.05,clearNear+1.1,frontEntry);
  color=mix(color,mix(vec3(0.50,0.505,0.51),vec3(0.60,0.615,0.63),clamp(0.5+direction.y*0.8,0.0,1.0))*(0.90+0.22*(h-0.4)),inside*0.82);
  color+=vec3(0.06,0.055,0.045)*rim*facing;
  float far=shadeT*fogDensity;
  color=mix(fogColor,color,exp(-far*far));
  float both=1.0-(1.0-alpha)*(1.0-mist);
  color=mix(mix(fogColor,vec3(0.47,0.475,0.48),0.85),color,clamp(alpha/max(0.001,both),0.0,1.0));
  setDepth(max(0.085,frontEntry),direction);
  gl_FragColor=vec4(color,both);
}`;

/** Depth only: the part of the cloud nothing can be seen through, so effects drawn later behind it stay hidden. */
const coreSource=`${march}
void main(){
  vec3 direction=normalize(worldPoint-eyePosition);
  if(!crossCloud(direction)||opticalDepth*fade<1.75)discard;
  // Anything in the first stretch of smoke still shows through it.
  setDepth(max(0.30,weightedEntry+0.55),direction);
  gl_FragColor=vec4(0.0);
}`;

const SIZE = 32;
const noiseTextures = new WeakMap<Scene, RawTexture3D>();
/** Tiling 3D noise. Red is cauliflower: rounded bumps with dark creases between them, in three sizes. Green is soft. */
function cloudNoise(scene: Scene): RawTexture3D {
  let texture = noiseTextures.get(scene);
  if (texture) return texture;
  const hash = (x: number, y: number, z: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return v - Math.floor(v); };
  const cells = (period: number, s: number) => {
    const pts = new Float32Array(period ** 3 * 3);
    for (let z = 0; z < period; z++) for (let y = 0; y < period; y++) for (let x = 0; x < period; x++) { const i = (z * period * period + y * period + x) * 3; pts[i] = hash(x, y, z, s); pts[i + 1] = hash(x, y, z, s + 1); pts[i + 2] = hash(x, y, z, s + 2); }
    return (u: number, v: number, w: number) => {
      const px = u * period, py = v * period, pz = w * period, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
      let best = 9;
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const ix = ((cx + dx) % period + period) % period, iy = ((cy + dy) % period + period) % period, iz = ((cz + dz) % period + period) % period, i = (iz * period * period + iy * period + ix) * 3;
        const ox = cx + dx + pts[i] - px, oy = cy + dy + pts[i + 1] - py, oz = cz + dz + pts[i + 2] - pz;
        best = Math.min(best, ox * ox + oy * oy + oz * oz);
      }
      return Math.max(0, 1 - Math.sqrt(best) * 1.02);
    };
  };
  const a = cells(3, 1), b = cells(6, 7), c = cells(10, 13), soft = cells(2, 23);
  const data = new Uint8Array(SIZE ** 3 * 4);
  for (let z = 0; z < SIZE; z++) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = (x + 0.5) / SIZE, v = (y + 0.5) / SIZE, w = (z + 0.5) / SIZE, i = (z * SIZE * SIZE + y * SIZE + x) * 4;
    data[i] = Math.round(255 * Math.min(1, a(u, v, w) * 0.62 + b(u, v, w) * 0.30 + c(u, v, w) * 0.16));
    data[i + 1] = Math.round(255 * soft(u, v, w)); data[i + 2] = data[i]; data[i + 3] = 255;
  }
  texture = new RawTexture3D(data, SIZE, SIZE, SIZE, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
  texture.wrapU = texture.wrapV = texture.wrapR = Texture.WRAP_ADDRESSMODE;
  noiseTextures.set(scene, texture);
  return texture;
}

/** Analytic optical depth of the exact shared smoke ellipsoids, with depth-tested front entry. */
export interface LiveSmokeRenderVolume { root:TransformNode; mesh:Mesh; core:Mesh; material:ShaderMaterial; coreMaterial:ShaderMaterial }
export function createLiveSmokeRenderVolume(scene:Scene,id:number,depth?:LiveVolumeDepth):LiveSmokeRenderVolume|undefined {
  const engine=scene.getEngine();
  if(!engine.getCaps().fragmentDepthSupported||engine.getCaps().maxFragmentUniformVectors<48)return;
  const webgl2='webGLVersion' in engine&&Number(engine.webGLVersion)>1;
  // 3D noise needs WebGL 2; without it the viewer falls back to its sprite cloud.
  if(!webgl2&&!(engine instanceof NullEngine))return;
  const header='#define SMOKE_DEPTH gl_FragDepth\n';
  const shared=['world','worldViewProjection','viewProjection','eyePosition','eyeForward','floorLevel','lobes','radii','fade','hasDepth','clearNear','depthRect'];
  const material=new ShaderMaterial(`smoke-volume-${id}`,scene,{vertexSource,fragmentSource:header+cloudSource},{
    attributes:['position'],uniforms:[...shared,'cloudOrigin','cloudTime','cloudReach','bloom','sunDirection','fogColor','fogDensity'],samplers:['depthMap','cloudNoise'],needAlphaBlending:true,
  });
  const coreMaterial=new ShaderMaterial(`smoke-core-${id}`,scene,{vertexSource,fragmentSource:header+coreSource},{
    attributes:['position'],uniforms:shared,samplers:['depthMap'],needAlphaBlending:true,
  });
  material.disableDepthWrite=true;
  coreMaterial.disableColorWrite=true;coreMaterial.forceDepthWrite=true;
  for(const m of [material,coreMaterial]){m.backFaceCulling=true;bindVolumeCamera(m,scene,depth);}
  if(webgl2)material.setTexture('cloudNoise',cloudNoise(scene));
  const root=new TransformNode(`smoke-cloud-${id}`,scene);
  const mesh=MeshBuilder.CreateBox(`smoke-volume-bounds-${id}`,{size:1,sideOrientation:Mesh.BACKSIDE},scene);
  const core=MeshBuilder.CreateBox(`smoke-core-bounds-${id}`,{size:1,sideOrientation:Mesh.BACKSIDE},scene);
  for(const [box,m,index] of [[mesh,material,CLOUD_ALPHA_INDEX],[core,coreMaterial,CORE_ALPHA_INDEX]] as const){box.parent=root;box.material=m;box.isPickable=false;box.alphaIndex=index;}
  return {root,mesh,core,material,coreMaterial};
}
export function updateLiveSmokeRenderVolume(view:LiveSmokeRenderVolume,smoke:LiveSmokeVolume,time:number,sun:Vector3=new Vector3(.49,.89,-.28)):void {
  const lobes=liveSmokeCloudLobes(smoke,time),centers:number[]=[],radii:number[]=[];
  for(const lobe of lobes){centers.push(smoke.x+lobe.x,smoke.y+lobe.y,smoke.z+lobe.z,0);radii.push(lobe.scaleX/2,lobe.scaleY/2,lobe.scaleZ/2);}
  view.root.position.set(smoke.x,smoke.y,smoke.z);
  const width=Math.max(.05,smoke.radius*2.2),height=Math.max(7.2,smoke.radius*2.4);
  view.mesh.scaling.set(width,height,width);view.core.scaling.set(width,height,width);
  const fade=Math.min(1,Math.max(0,(smoke.expires-time)/1.2)),scene=view.material.getScene();
  for(const material of [view.material,view.coreMaterial]){
    material.setArray4('lobes',centers);material.setArray3('radii',radii);
    // The floor clip stays where sight tests put it.
    material.setFloat('floorLevel',smoke.y-LIVE_SMOKE_FLOOR_DROP);material.setFloat('fade',fade);
  }
  // Shading follows the settled cloud body.
  view.material.setVector3('cloudOrigin',new Vector3(smoke.x,smoke.y+liveSmokeSettle(smoke.radius),smoke.z));
  view.material.setFloat('cloudTime',time).setFloat('cloudReach',smoke.radius);
  view.material.setFloat('bloom',Math.exp(-Math.max(0,time-(smoke.startedAt??time-9))*1.1)*4);
  view.material.setVector3('sunDirection',sun).setColor3('fogColor',scene.fogColor).setFloat('fogDensity',scene.fogDensity);
}
/** Builds the noise and compiles both programs while the map loads, so the first smoke appears the moment it blooms. */
export function prewarmLiveSmoke(scene:Scene,depth?:LiveVolumeDepth):void {
  const view=createLiveSmokeRenderVolume(scene,-1,depth);
  if(!view)return;
  updateLiveSmokeRenderVolume(view,{x:0,z:0,y:1.42,radius:1,startedAt:0,expires:9},0);
  view.root.setEnabled(false);
  const done=()=>disposeLiveSmokeRenderVolume(view);
  void Promise.all([view.material.forceCompilationAsync(view.mesh),view.coreMaterial.forceCompilationAsync(view.core)]).then(done,done);
}
export function disposeLiveSmokeRenderVolume(view:LiveSmokeRenderVolume):void {
  view.root.dispose(false,false);view.material.dispose(false,false);view.coreMaterial.dispose(false,false);
}
