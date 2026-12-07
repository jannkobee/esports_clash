import { BoundingInfo, Constants, Effect, Mesh, RawTexture, ShaderMaterial, Texture, TransformNode, Vector3, VertexData, type Scene } from '@babylonjs/core';

/**
 * Fire: burning ground, lit rags, burning players and the marks fire leaves. Display only.
 *
 * Every effect is one mesh of quads moved and shaped on the GPU from the match clock, so it costs one draw, pauses and
 * rewinds with the broadcast, and needs no scene light (a light here would push Spillway's materials past the GPU's
 * limit and hide every weapon on the map).
 */
const Kind = { Flame: 0, Smoke: 1, Ember: 2, Glow: 3, Burst: 4, Shard: 5 } as const;
type Kind = typeof Kind[keyof typeof Kind];

const NOISE = 128;
/** Tiling value noise in four octaves, with a second, offset field in the green channel. */
export function createFireNoise(scene: Scene): RawTexture {
  const hash = (x: number, y: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const value = (x: number, y: number, period: number, s: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, fu = u * u * (3 - 2 * u), fv = v * v * (3 - 2 * v);
    const at = (i: number, j: number) => hash(((xi + i) % period + period) % period, ((yi + j) % period + period) % period, s);
    return (at(0, 0) * (1 - fu) + at(1, 0) * fu) * (1 - fv) + (at(0, 1) * (1 - fu) + at(1, 1) * fu) * fv;
  };
  const data = new Uint8Array(NOISE * NOISE * 4);
  for (let y = 0; y < NOISE; y++) for (let x = 0; x < NOISE; x++) {
    const i = (y * NOISE + x) * 4;
    for (let channel = 0; channel < 2; channel++) {
      let sum = 0, gain = 0.5;
      for (const period of [4, 8, 16, 32]) { sum += value((x / NOISE) * period, (y / NOISE) * period, period, period + channel * 17) * gain; gain *= 0.5; }
      data[i + channel] = Math.max(0, Math.min(255, Math.round(((sum / 0.9375 - 0.5) * 1.55 + 0.5) * 255)));
    }
    data[i + 2] = Math.round(hash(x, y, 5) * 255); data[i + 3] = 255;
  }
  const texture = RawTexture.CreateRGBATexture(data, NOISE, NOISE, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  texture.name = 'fire-noise';
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
  return texture;
}

const RAMP = `
vec3 fireRamp(float i,float heat){
  vec3 c=mix(vec3(0.26,0.016,0.0),vec3(0.95,0.20,0.018),smoothstep(0.02,0.36,i));
  c=mix(c,vec3(1.0,0.52,0.075),smoothstep(0.30,0.62,i));
  c=mix(c,vec3(1.0,0.86,0.42),smoothstep(0.58,0.86,i));
  c=mix(c,vec3(1.0,0.97,0.84),smoothstep(0.84,1.0,i));
  // Thermite burns hotter and whiter than petrol.
  vec3 hot=mix(vec3(0.62,0.10,0.02),vec3(1.0,0.74,0.40),smoothstep(0.02,0.40,i));
  hot=mix(hot,vec3(1.0,0.97,0.90),smoothstep(0.34,0.74,i));
  return mix(c,hot,heat);
}`;

Effect.ShadersStore.fireSpritesVertexShader = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 sprite;
uniform mat4 world;
uniform mat4 view;
uniform mat4 viewProjection;
uniform float time;
uniform float age;
uniform float radius;
uniform float life;
uniform float unit;
uniform vec3 wind;
varying vec2 vCorner;
varying vec4 vData;
varying float vKind;
varying float vDistance;
void main(){
  float seed=sprite.x,far=sprite.y,size=sprite.z*unit,kind=sprite.w;
  float seed2=fract(seed*7.31+0.17),seed3=fract(seed*13.7+0.41);
  vec3 camR=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 camU=vec3(view[0][1],view[1][1],view[2][1]);
  vec3 camF=vec3(view[0][2],view[1][2],view[2][2]);
  vec3 origin=(world*vec4(0.0,0.0,0.0,1.0)).xyz;
  vec3 base=origin+position*unit;
  // Flames stand upright, and lean toward the lens only when it looks steeply down on them.
  vec3 up=normalize(mix(vec3(0.0,1.0,0.0),camU,smoothstep(0.35,0.95,abs(camF.y))));
  vec3 side=camR;
  float lit=smoothstep(-0.10,0.45,radius-far)*life;
  float t=0.0,w=size,h=size,a=0.0;
  vec3 at=base;
  if(kind<0.5){
    float rate=1.05+0.75*seed2;
    t=fract(time*rate+seed);
    float grow=smoothstep(0.0,0.22,t);
    a=lit*grow*(1.0-smoothstep(0.55,1.0,t));
    float sway=sin(time*(2.1+seed2)+seed*31.0)*0.10+sin(time*(5.3+seed3)+seed*17.0)*0.05;
    h=size*(0.78+0.62*seed2)*(0.62+0.50*grow)*mix(0.55,1.0,lit);
    w=size*(0.40+0.20*seed3)*(1.0-0.22*t);
    at=base+vec3(sway*size,0.0,cos(time*1.7+seed*23.0)*0.06*size)+vec3(0.0,t*size*0.34,0.0)+wind*(0.25+t);
    up=normalize(up+wind*0.9);
  }else if(kind<1.5){
    t=fract(time*(0.17+0.09*seed2)+seed);
    a=lit*smoothstep(0.0,0.25,t)*(1.0-smoothstep(0.45,1.0,t));
    float spread=size*(0.45+1.15*t);
    at=base+vec3(sin(seed*40.0+time*0.5)*0.22*t,size*(0.35+t*2.1),cos(seed*29.0+time*0.4)*0.22*t)+wind*(0.6+2.6*t)+vec3(0.30,0.0,0.12)*t*size;
    w=spread*0.62;h=spread*1.1;at.y-=h*0.5;up=camU;
  }else if(kind<2.5){
    float rate=0.45+0.55*seed2;
    t=fract(time*rate+seed);
    a=lit*(1.0-t)*smoothstep(0.0,0.08,t)*(0.55+0.45*sin(time*31.0+seed*90.0));
    at=base+vec3(sin(time*2.3+seed*60.0)*0.17*t,(0.10+t*(0.75+1.15*seed3)),cos(time*1.9+seed*47.0)*0.17*t)*size+wind*(0.5+3.2*t);
    w=0.0085*unit*(0.7+0.8*seed3);h=w*2.2;at.y-=h*0.5;up=camU;
    // Never thinner than about a pixel and a half, so sparks do not shimmer.
    float z=max(0.2,abs((view*vec4(at,1.0)).z));
    w=max(w,z*0.0012);h=max(h,z*0.0021);
  }else if(kind<3.5){
    float flick=0.86+0.09*sin(time*13.0+seed*9.0)+0.05*sin(time*23.0);
    a=life*flick*smoothstep(0.0,0.35,radius);
    w=size*(0.60+0.40*min(1.0,radius/4.2));h=w*1.5;at=base-vec3(0.0,h*0.42,0.0);up=camU;
    t=0.0;
  }else if(kind<4.5){
    float span=0.34+0.30*seed2;
    t=clamp(age/span,0.0,1.0);
    a=step(age,span)*step(0.0,age)*(1.0-smoothstep(0.35,1.0,t))*life;
    vec3 dir=vec3(sin(seed*61.0),0.35+0.75*seed2,cos(seed*61.0));
    at=base+dir*(1.35*sqrt(t))*size;
    w=size*(0.22+0.50*t);h=w*1.9;at.y-=h*0.35;
  }else{
    float span=0.55+0.75*seed2;
    t=clamp(age/span,0.0,1.0);
    a=step(age,span)*step(0.0,age)*(1.0-t*t)*life;
    vec3 v=vec3(sin(seed*97.0)*(1.6+3.2*seed3),1.6+3.0*seed2,cos(seed*97.0)*(1.6+3.2*seed3))*size;
    at=base+v*age-vec3(0.0,4.9*age*age,0.0);
    at.y=max(at.y,origin.y+0.015);
    w=0.016*(0.6+seed3)*size;h=w*(1.2+seed2);up=normalize(camU*cos(age*24.0+seed*50.0)+camR*sin(age*24.0+seed*50.0));side=normalize(cross(up,camF));
  }
  if(a<0.002){gl_Position=vec4(0.0,0.0,2.0,1.0);vCorner=vec2(0.0);vData=vec4(0.0);vKind=kind;vDistance=0.0;return;}
  vec3 p=at+side*(uv.x*w)+up*(uv.y*h);
  vCorner=uv;vData=vec4(seed,t,a,lit);vKind=kind;
  vec4 eye=view*vec4(p,1.0);vDistance=length(eye.xyz);
  gl_Position=viewProjection*vec4(p,1.0);
}`;

Effect.ShadersStore.fireSpritesFragmentShader = `precision highp float;
varying vec2 vCorner;
varying vec4 vData;
varying float vKind;
varying float vDistance;
uniform float time;
uniform float heat;
uniform sampler2D noiseMap;
${RAMP}
void main(){
  float seed=vData.x,t=vData.y,a=vData.z;
  vec2 c=vCorner;
  if(vKind<0.5||(vKind>3.5&&vKind<4.5)){
    float y=c.y,flow=time*(0.62+0.30*fract(seed*5.3));
    // Two sheets of noise rising at different speeds tear the tongue into licks.
    vec2 n2=texture2D(noiseMap,vec2(c.x*0.22+seed*3.7,y*0.34-flow*0.80+seed)).rg;
    vec2 m2=texture2D(noiseMap,vec2(c.x*0.46+seed*1.9+n2.g*0.18,y*0.70-flow*1.45)).rg;
    float fine=texture2D(noiseMap,vec2(c.x*1.05-seed,y*1.50-flow*2.30)).g;
    float n=n2.r*0.50+m2.g*0.34+fine*0.16;
    float x=c.x+(n2.g-0.5)*1.10*y*(0.35+y)+(m2.r-0.5)*0.42*y;
    // Broad and even at the fuel, drawn out to a point above.
    float hold=pow(max(0.0,1.0-y),0.70);
    float edge=1.0-abs(x)/max(0.03,0.80*hold+0.02);
    float i=edge*1.12+(n-0.5)*(1.75+1.35*y)-0.50*y*y;
    i*=smoothstep(-0.02,0.30,y+(n-0.5)*0.22)*(1.0-smoothstep(0.76,1.0,abs(c.x)));
    i=smoothstep(0.04,1.10,i);
    float fade=min(1.0,a*1.4)*mix(1.0,0.75,t);
    // Hottest low in the middle; tips cool through orange to red.
    float temp=clamp(i*(1.12-0.62*y)*mix(1.0,0.82,t),0.0,1.0);
    vec3 col=fireRamp(temp*mix(0.86,0.96,heat),heat);
    float k=i*fade;
    if(k<0.014)discard;
    gl_FragColor=vec4(col*k*(1.10+0.20*temp),k*mix(0.58,0.46,heat));
  }else if(vKind<1.5){
    vec2 p=vec2(c.x,c.y*2.0-1.0);
    float n=texture2D(noiseMap,p*0.20+vec2(seed*2.3,seed-time*0.05)).r,m=texture2D(noiseMap,p*0.45-vec2(time*0.07,seed)).g;
    float d=length(p)+(n-0.5)*0.75+(m-0.5)*0.35;
    float k=(1.0-smoothstep(0.15,0.92,d))*a*0.20;
    if(k<0.006)discard;
    gl_FragColor=vec4(mix(vec3(0.085,0.078,0.072),vec3(0.42,0.17,0.06),(1.0-t)*(1.0-t)*0.6)*k,k);
  }else if(vKind<2.5){
    vec2 p=vec2(c.x,c.y*2.0-1.0);
    float k=(1.0-smoothstep(0.15,1.0,length(p)))*a;
    if(k<0.01)discard;
    vec3 col=mix(vec3(1.0,0.36,0.05),vec3(1.0,0.86,0.52),max(heat,(1.0-t)*0.55));
    gl_FragColor=vec4(col*k*1.6,k*0.55);
  }else if(vKind<3.5){
    vec2 p=vec2(c.x,c.y*2.0-1.0);
    float k=1.0-smoothstep(0.0,1.0,length(p));
    k=k*k*a*0.07;
    if(k<0.003)discard;
    gl_FragColor=vec4(mix(vec3(1.0,0.42,0.10),vec3(1.0,0.80,0.58),heat)*k,0.0);
  }else{
    vec2 p=vec2(c.x,c.y*2.0-1.0);
    if(abs(p.x)+abs(p.y)*0.8>0.92)discard;
    vec3 glass=mix(vec3(0.24,0.28,0.15),vec3(0.95,0.90,0.66),step(0.62,fract(seed*17.0+time*7.0)));
    vec3 col=mix(glass,vec3(1.0,0.90,0.66),heat);
    gl_FragColor=vec4(col*a,a);
  }
}`;

Effect.ShadersStore.fireGroundVertexShader = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute float floorOk;
uniform mat4 world;
uniform mat4 worldViewProjection;
varying vec2 vAt;
varying float vOk;
void main(){vAt=uv;vOk=floorOk;gl_Position=worldViewProjection*vec4(position,1.0);}`;
Effect.ShadersStore.fireGroundFragmentShader = `precision highp float;
varying vec2 vAt;
varying float vOk;
uniform float time;
uniform float radius;
uniform float reached;
uniform float burn;
uniform float heat;
uniform float seed;
uniform sampler2D noiseMap;
${RAMP}
void main(){
  if(vOk<0.35)discard;
  float ok=smoothstep(0.35,0.95,vOk),d=length(vAt);
  vec2 off=vec2(seed*0.37,seed*0.71);
  float rough=texture2D(noiseMap,vAt*0.085+off).r,fine=texture2D(noiseMap,vAt*0.31+off).g;
  float ragged=(rough-0.5)*1.9+(fine-0.5)*0.75;
  float inside=smoothstep(0.0,0.45,radius+ragged*0.55-d);
  float burnt=smoothstep(0.0,1.15,reached+ragged*0.95-0.15-d);
  float n1=texture2D(noiseMap,vAt*0.145+off+vec2(time*0.030,time*0.044)).r;
  float n2=texture2D(noiseMap,vAt*0.29-off+vec2(-time*0.052,time*0.033)).g;
  float n3=texture2D(noiseMap,vAt*0.60+off+vec2(time*0.11,-time*0.083)).r;
  // Fuel burns in patches that wander: bright where two fields meet, dark char between.
  float patches=smoothstep(0.42,0.80,n1*0.58+n2*0.46+(n3-0.5)*0.36);
  float veins=1.0-smoothstep(0.0,0.10,abs(n2-0.50)+abs(n3-0.5)*0.25);
  float rim=smoothstep(0.50,0.0,abs(radius+ragged*0.55-0.26-d))*(0.20+0.80*n3);
  float fire=clamp((patches*(0.45+0.55*n3)+veins*0.55+rim*0.6)*inside,0.0,1.0)*burn;
  float flick=0.90+0.06*sin(time*11.0)+0.04*sin(time*19.0+1.7);
  float char=burnt*clamp(0.46+0.62*(rough-0.35)+0.26*(fine-0.4),0.0,1.0)*ok;
  vec3 col=vec3(0.030,0.025,0.021)*char;
  float alpha=char*0.86;
  vec3 hot=fireRamp(clamp(0.14+fire*mix(0.56,0.66,heat),0.0,1.0),heat)*fire*flick*0.92;
  col=col*(1.0-fire*0.9)+hot*ok;
  alpha=max(alpha,fire*0.70*ok);
  // Light thrown on the paving around the flames.
  float pool=exp(-pow(max(0.0,d-radius*0.55)/max(0.4,radius*0.62),2.0))*0.20*burn*flick*smoothstep(0.0,0.6,radius);
  col+=mix(vec3(1.0,0.38,0.09),vec3(1.0,0.74,0.46),heat)*pool*(1.0-0.55*char)*ok;
  if(alpha<0.004&&col.r<0.004)discard;
  gl_FragColor=vec4(col,alpha*ok);
}`;

interface SpriteSpec { at: readonly [number, number, number]; seed: number; far: number; size: number; kind: Kind }
/** A repeatable spread of numbers in 0..1. */
const spread = (i: number, salt: number) => { const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return v - Math.floor(v); };

function buildSprites(name: string, scene: Scene, material: ShaderMaterial, specs: readonly SpriteSpec[], reach: number, height: number): Mesh {
  const positions: number[] = [], uvs: number[] = [], data: number[] = [], indices: number[] = [];
  specs.forEach((s, i) => {
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) { positions.push(...s.at); uvs.push(x, y); data.push(s.seed, s.far, s.size, s.kind); }
    const o = i * 4;
    indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const mesh = new Mesh(name, scene), vertices = new VertexData();
  vertices.positions = positions; vertices.uvs = uvs; vertices.indices = indices;
  vertices.applyToMesh(mesh);
  mesh.setVerticesData('sprite', data, false, 4);
  mesh.material = material;
  mesh.isPickable = false; mesh.receiveShadows = false;
  mesh.setBoundingInfo(new BoundingInfo(new Vector3(-reach, -0.6, -reach), new Vector3(reach, height, reach)));
  mesh.doNotSyncBoundingInfo = true;
  return mesh;
}

function spriteMaterial(scene: Scene, name: string, noise: RawTexture): ShaderMaterial {
  const material = new ShaderMaterial(name, scene, 'fireSprites', {
    attributes: ['position', 'uv', 'sprite'],
    uniforms: ['world', 'view', 'viewProjection', 'time', 'age', 'radius', 'life', 'unit', 'wind', 'heat'],
    samplers: ['noiseMap'], needAlphaBlending: true,
  });
  material.alphaMode = Constants.ALPHA_PREMULTIPLIED;
  material.disableDepthWrite = true; material.backFaceCulling = false;
  material.setTexture('noiseMap', noise).setVector3('wind', Vector3.Zero()).setFloat('unit', 1).setFloat('life', 1).setFloat('radius', 1).setFloat('age', 99).setFloat('time', 0).setFloat('heat', 0);
  return material;
}

/** The flames, smoke and embers of one burning patch. */
function fireSprites(radius: number, floor: (x: number, z: number) => number | undefined): SpriteSpec[] {
  const specs: SpriteSpec[] = [], golden = 2.399963;
  const ring = (count: number, salt: number, inner: number, kind: Kind, size: (i: number, edge: number) => number, lift = 0) => {
    for (let i = 0; i < count; i++) {
      const edge = Math.sqrt((i + 0.5) / count), d = inner + (radius - inner) * edge * (0.94 + 0.06 * spread(i, salt)), a = i * golden + salt;
      const x = Math.cos(a) * d, z = Math.sin(a) * d, y = floor(x, z);
      if (y === undefined) continue;
      specs.push({ at: [x, y + lift, z], seed: spread(i, salt + 1), far: d, size: size(i, d / radius), kind });
    }
  };
  ring(9, 3, 0, Kind.Smoke, (i) => 1.1 + 0.7 * spread(i, 4));
  ring(56, 1, 0, Kind.Flame, (i, edge) => (0.80 + 0.62 * spread(i, 2) ** 1.8) * (1 - 0.42 * edge * edge));
  ring(64, 9, 0, Kind.Flame, (i) => 0.36 + 0.34 * spread(i, 8));
  ring(44, 13, 0, Kind.Flame, (i) => 0.18 + 0.16 * spread(i, 14));
  ring(26, 5, 0, Kind.Ember, () => 1);
  for (let i = 0; i < 20; i++) specs.push({ at: [0, 0.10, 0], seed: spread(i, 11), far: 0, size: 1.05 + 0.45 * spread(i, 12), kind: Kind.Burst });
  for (let i = 0; i < 22; i++) specs.push({ at: [0, 0.12, 0], seed: spread(i, 15), far: 0, size: 1, kind: Kind.Shard });
  specs.push({ at: [0, 0.5, 0], seed: 0.4, far: 0, size: radius * 1.35, kind: Kind.Glow });
  return specs;
}

/** A patch of floor that fire can lie on: follows stairs and kerbs, and leaves out what it cannot reach. */
function buildFireGround(name: string, scene: Scene, material: ShaderMaterial, reach: number, floor: (x: number, z: number) => number | undefined): Mesh {
  const cells = 26, positions: number[] = [], uvs: number[] = [], ok: number[] = [], indices: number[] = [];
  for (let j = 0; j <= cells; j++) for (let i = 0; i <= cells; i++) {
    const x = (i / cells * 2 - 1) * reach, z = (j / cells * 2 - 1) * reach, y = floor(x, z);
    positions.push(x, (y ?? 0) + 0.030, z); uvs.push(x, z); ok.push(y === undefined ? 0 : 1);
  }
  const at = (i: number, j: number) => j * (cells + 1) + i;
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), ys = [a, b, c, d].map((v) => positions[v * 3 + 1]);
    if (ok[a] + ok[b] + ok[c] + ok[d] < 2 || Math.max(...ys) - Math.min(...ys) > 0.62) continue;
    indices.push(a, c, b, a, d, c);
  }
  const mesh = new Mesh(name, scene), vertices = new VertexData();
  vertices.positions = positions; vertices.uvs = uvs; vertices.indices = indices;
  vertices.applyToMesh(mesh);
  mesh.setVerticesData('floorOk', ok, false, 1);
  mesh.material = material; mesh.isPickable = false; mesh.alphaIndex = LIVE_GROUND_ALPHA_INDEX;
  return mesh;
}

/** See-through things that lie on the map (water, marks, burning fuel) draw before smoke, so smoke covers them. */
export const LIVE_GROUND_ALPHA_INDEX = 5;
/** Fire dies over this long when something puts it out before its time. */
const SNUFF_SECONDS = 0.45;
const GROUND_REACH = 1.45;

interface FireView { root: TransformNode; sprites?: Mesh; spriteMaterial?: ShaderMaterial; ground: Mesh; groundMaterial: ShaderMaterial; startedAt: number; radius: number; reached: number; heat: number; goneAt?: number }
interface TorchView { mesh: Mesh; material: ShaderMaterial; level: number; x: number; y: number; z: number; used: boolean }
interface BurnView { root: TransformNode; mesh: Mesh; material: ShaderMaterial; level: number }

export interface LiveFireState { id: number; x: number; z: number; radius: number; startedAt: number; expires: number; molotov: boolean }
export interface LiveTorchState {
  key: string;
  /** Where the flame sits; it burns upright whatever the parent does. */
  anchor: TransformNode;
  /** 'rag' is a lit cloth, 'sparks' a burning fuse, 'lighter' a small steady flame. */
  kind: 'rag' | 'sparks' | 'lighter';
  lit: boolean;
  foreground?: boolean;
  /** Air moving past the flame, in metres a second. */
  wind?: readonly [number, number, number];
}

export class LiveFireEffects {
  private readonly scene: Scene;
  private readonly noise: RawTexture;
  private fires = new Map<number, FireView>();
  private torches = new Map<string, TorchView>();
  private burns = new Map<string, BurnView>();
  private time = 0;
  private visible = true;

  constructor(scene: Scene) {
    this.scene = scene;
    this.noise = createFireNoise(scene);
    this.prewarm();
  }

  /** Compiles both programs while the map loads, not when the first bottle breaks. */
  private prewarm(): void {
    const material = spriteMaterial(this.scene, 'fire-prewarm', this.noise), mesh = buildSprites('fire-prewarm', this.scene, material, [{ at: [0, 0, 0], seed: 0, far: 0, size: 1, kind: Kind.Flame }], 1, 1);
    const groundMaterial = this.groundMaterial('fire-prewarm-ground'), ground = buildFireGround('fire-prewarm-ground', this.scene, groundMaterial, 1, () => 0);
    for (const m of [mesh, ground]) m.setEnabled(false);
    const done = () => { mesh.dispose(); ground.dispose(); material.dispose(false, false); groundMaterial.dispose(false, false); };
    void Promise.all([material.forceCompilationAsync(mesh), groundMaterial.forceCompilationAsync(ground)]).then(done, done);
  }

  private groundMaterial(name: string): ShaderMaterial {
    const material = new ShaderMaterial(name, this.scene, 'fireGround', {
      attributes: ['position', 'uv', 'floorOk'],
      uniforms: ['world', 'worldViewProjection', 'time', 'radius', 'reached', 'burn', 'heat', 'seed'],
      samplers: ['noiseMap'], needAlphaBlending: true,
    });
    material.alphaMode = Constants.ALPHA_PREMULTIPLIED;
    material.disableDepthWrite = true; material.backFaceCulling = false; material.zOffset = -2;
    material.setTexture('noiseMap', this.noise).setFloat('time', 0).setFloat('radius', 0).setFloat('reached', 0).setFloat('burn', 0).setFloat('heat', 0).setFloat('seed', 0);
    return material;
  }

  /**
   * Draws the fires of this frame. `floor` gives the height of the ground fire can lie on near a fire, or undefined.
   * A fire that ends leaves its scorch until `clear`.
   */
  updateFires(fires: readonly LiveFireState[], time: number, maxRadius: number, floor: (x: number, z: number, near: number) => number | undefined, heightAt: (x: number, z: number) => number): void {
    this.time = time;
    const live = new Set<number>();
    for (const fire of fires) {
      live.add(fire.id);
      let view = this.fires.get(fire.id);
      if (!view) {
        const y = heightAt(fire.x, fire.z), root = new TransformNode(`fire-zone-${fire.id}`, this.scene);
        root.position.set(fire.x, y, fire.z);
        const local = (x: number, z: number) => { const h = floor(fire.x + x, fire.z + z, y); return h === undefined ? undefined : h - y; };
        const spriteMat = spriteMaterial(this.scene, `fire-flames-${fire.id}`, this.noise), groundMaterial = this.groundMaterial(`fire-ground-${fire.id}`);
        const sprites = buildSprites(`fire-flames-${fire.id}`, this.scene, spriteMat, fireSprites(maxRadius, local), maxRadius + 1.6, 4.2);
        const ground = buildFireGround(`fire-ground-${fire.id}`, this.scene, groundMaterial, maxRadius * GROUND_REACH, local);
        sprites.parent = root; ground.parent = root;
        const heat = fire.molotov ? 0 : 0.82;
        spriteMat.setFloat('heat', heat);
        groundMaterial.setFloat('heat', heat).setFloat('seed', (fire.id * 0.618) % 7);
        view = { root, sprites, spriteMaterial: spriteMat, ground, groundMaterial, startedAt: fire.startedAt, radius: 0, reached: 0, heat };
        this.fires.set(fire.id, view);
      }
      view.goneAt = undefined;
      view.radius = fire.radius; view.reached = Math.max(view.reached, fire.radius);
      this.draw(view, fire.radius, Math.min(1, Math.max(0, (fire.expires - time) / 1.1 + 0.15)));
    }
    for (const [id, view] of this.fires) {
      if (live.has(id)) continue;
      // Rewound to before it was thrown.
      if (time < view.startedAt) { this.dropFire(id); continue; }
      view.goneAt ??= time;
      const left = 1 - (time - view.goneAt) / SNUFF_SECONDS;
      if (left > 0 && view.sprites) this.draw(view, view.radius * left, left);
      else {
        if (view.sprites) { view.sprites.dispose(); view.spriteMaterial?.dispose(false, false); view.sprites = undefined; view.spriteMaterial = undefined; }
        view.groundMaterial.setFloat('time', view.goneAt).setFloat('radius', 0).setFloat('reached', view.reached).setFloat('burn', 0);
      }
    }
  }

  private draw(view: FireView, radius: number, burn: number): void {
    view.spriteMaterial?.setFloat('time', this.time).setFloat('age', this.time - view.startedAt).setFloat('radius', radius).setFloat('life', Math.min(1, burn * 1.6));
    view.groundMaterial.setFloat('time', this.time).setFloat('radius', radius).setFloat('reached', view.reached).setFloat('burn', burn);
    view.root.setEnabled(this.visible);
  }

  /** Lit rags, burning fuses and lighters. Anything not listed this frame goes out. */
  updateTorches(torches: readonly LiveTorchState[], elapsed: number): void {
    for (const view of this.torches.values()) view.used = false;
    for (const torch of torches) {
      let view = this.torches.get(torch.key);
      if (!torch.lit && !view) continue;
      if (view && (view.mesh.isDisposed() || view.mesh.parent !== torch.anchor)) { this.dropTorch(torch.key); view = undefined; if (!torch.lit) continue; }
      if (!view) {
        const specs: SpriteSpec[] = [], sparks = torch.kind === 'sparks', small = torch.kind === 'lighter';
        const flames = sparks ? 3 : small ? 3 : 9, size = sparks ? 0.06 : small ? 0.042 : 0.13;
        for (let i = 0; i < flames; i++) specs.push({ at: [(spread(i, 21) - 0.5) * size * 0.40, (spread(i, 22) - 0.5) * size * 0.28, (spread(i, 23) - 0.5) * size * 0.40], seed: spread(i, 24), far: 0, size: size * (0.72 + 0.42 * spread(i, 25)), kind: Kind.Flame });
        if (!small) for (let i = 0; i < (sparks ? 18 : 7); i++) specs.push({ at: [0, 0.02, 0], seed: spread(i, 31), far: 0, size: sparks ? 0.34 : 0.28, kind: Kind.Ember });
        if (torch.kind === 'rag') for (let i = 0; i < 2; i++) specs.push({ at: [0, 0.05, 0], seed: spread(i, 33), far: 0, size: 0.15, kind: Kind.Smoke });
        specs.push({ at: [0, 0.03, 0], seed: 0.3, far: 0, size: small ? 0.10 : 0.30, kind: Kind.Glow });
        const material = spriteMaterial(this.scene, `torch-${torch.key}`, this.noise), mesh = buildSprites(`torch-${torch.key}`, this.scene, material, specs, 0.5, 0.9);
        mesh.parent = torch.anchor;
        mesh.alwaysSelectAsActiveMesh = true;
        mesh.renderingGroupId = torch.foreground ? 1 : 0;
        material.setFloat('radius', 5).setFloat('heat', sparks ? 0.85 : 0);
        view = { mesh, material, level: 0, x: 0, y: 0, z: 0, used: true };
        this.torches.set(torch.key, view);
      }
      view.used = true;
      view.level = Math.max(0, Math.min(1, view.level + (torch.lit ? elapsed * 5 : -elapsed * 7)));
      const w = torch.wind ?? [0, 0, 0];
      // Quick air lays the flame over; it cannot stretch it without end.
      const speed = Math.hypot(w[0], w[1], w[2]), lay = speed > 0.01 ? Math.min(0.17, speed * 0.016) / speed : 0;
      const scale = torch.anchor.absoluteScaling;
      view.material.setFloat('time', this.time).setFloat('life', view.level).setFloat('unit', Math.abs(scale.y) || 1).setVector3('wind', new Vector3(w[0] * lay, w[1] * lay, w[2] * lay));
      view.mesh.setEnabled(view.level > 0.01 && this.visible);
    }
    for (const [key, view] of this.torches) if (!view.used) this.dropTorch(key);
  }

  /** Flames on anyone the fire is burning, for as long as it burns them and a moment after. */
  updateBurning(players: readonly { id: string; x: number; y: number; z: number; burning: boolean; crouch: boolean; close: boolean }[], elapsed: number): void {
    for (const player of players) {
      let view = this.burns.get(player.id);
      if (!player.burning && !view) continue;
      if (!view) {
        const specs: SpriteSpec[] = [];
        for (let i = 0; i < 26; i++) {
          const up = spread(i, 41) ** 1.35, a = i * 2.399963, d = 0.15 + 0.10 * spread(i, 42);
          specs.push({ at: [Math.cos(a) * d, 0.04 + up * 1.02, Math.sin(a) * d], seed: spread(i, 43), far: up, size: 0.40 - 0.16 * up, kind: Kind.Flame });
        }
        for (let i = 0; i < 12; i++) specs.push({ at: [(spread(i, 45) - 0.5) * 0.4, 0.3 + 0.7 * spread(i, 46), (spread(i, 47) - 0.5) * 0.4], seed: spread(i, 48), far: 0, size: 0.9, kind: Kind.Ember });
        for (let i = 0; i < 3; i++) specs.push({ at: [0, 0.9, 0], seed: spread(i, 49), far: 0, size: 0.42, kind: Kind.Smoke });
        const root = new TransformNode(`burning-${player.id}`, this.scene), material = spriteMaterial(this.scene, `burning-${player.id}`, this.noise);
        const mesh = buildSprites(`burning-${player.id}`, this.scene, material, specs, 0.9, 2.6);
        mesh.parent = root;
        view = { root, mesh, material, level: 0 };
        this.burns.set(player.id, view);
      }
      view.level = Math.max(0, Math.min(1, view.level + (player.burning ? elapsed * 4.5 : -elapsed * 1.9)));
      view.root.position.set(player.x, player.y, player.z);
      // Seen from inside, the flames stay below the eyes.
      view.material.setFloat('time', this.time).setFloat('life', view.level).setFloat('radius', player.close ? 0.42 : player.crouch ? 0.75 : 1.4);
      view.root.setEnabled(view.level > 0.01 && this.visible);
      if (view.level <= 0.01 && !player.burning) { this.dropBurn(player.id); }
    }
    for (const id of this.burns.keys()) if (!players.some((p) => p.id === id)) this.dropBurn(id);
  }

  /** Hides every effect (the clean environment view). */
  setVisible(visible: boolean): void {
    this.visible = visible;
    for (const view of this.fires.values()) view.root.setEnabled(visible);
    if (!visible) { for (const v of this.torches.values()) v.mesh.setEnabled(false); for (const v of this.burns.values()) v.root.setEnabled(false); }
  }

  /** A new round or map: no fires, no scorch. */
  clear(): void {
    for (const id of [...this.fires.keys()]) this.dropFire(id);
    for (const key of [...this.torches.keys()]) this.dropTorch(key);
    for (const id of [...this.burns.keys()]) this.dropBurn(id);
  }
  dispose(): void { this.clear(); this.noise.dispose(); }

  private dropFire(id: number): void { const v = this.fires.get(id); if (!v) return; v.sprites?.dispose(); v.ground.dispose(); v.spriteMaterial?.dispose(false, false); v.groundMaterial.dispose(false, false); v.root.dispose(); this.fires.delete(id); }
  private dropTorch(key: string): void { const v = this.torches.get(key); if (!v) return; v.mesh.dispose(); v.material.dispose(false, false); this.torches.delete(key); }
  private dropBurn(id: string): void { const v = this.burns.get(id); if (!v) return; v.mesh.dispose(); v.material.dispose(false, false); v.root.dispose(); this.burns.delete(id); }

  /** For tests and diagnostics. */
  get counts() { return { fires: this.fires.size, burning: [...this.fires.values()].filter((f) => f.sprites).length, torches: this.torches.size, players: this.burns.size }; }
  get sharedNoise(): RawTexture { return this.noise; }
}

Effect.ShadersStore.c4BlastSpritesVertexShader = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 sprite;
uniform mat4 world;
uniform mat4 view;
uniform mat4 viewProjection;
uniform float age;
uniform float radius;
varying vec2 vCorner;
varying vec4 vData;
varying float vKind;
void main(){
  float seed=sprite.x,band=sprite.y,size=sprite.z,kind=sprite.w;
  float s2=fract(seed*7.31+0.19),s3=fract(seed*13.7+0.43),s4=fract(seed*23.1+0.71);
  vec3 camR=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 camU=vec3(view[0][1],view[1][1],view[2][1]);
  vec3 origin=(world*vec4(0.0,0.0,0.0,1.0)).xyz;
  vec3 at=origin+position;
  float ang=seed*6.2831853,ca=cos(ang),sa=sin(ang);
  float t=0.0,w=1.0,h=1.0,a=0.0;
  if(kind<0.5){
    // Blinding incandescent flash core (0..0.48s)
    t=clamp(age/0.48,0.0,1.0);
    a=step(0.0,age)*step(age,0.52)*(1.0-smoothstep(0.16,1.0,t));
    float burst=sqrt(t);
    w=size*(0.55+burst*1.35);h=w*(0.88+0.24*s2);
    at+=vec3(ca*burst*2.8*s3,size*0.32+burst*2.2*s2,sa*burst*2.8*s3);
  }else if(kind<1.5){
    // Expanding ground-sweeping fireball (0..2.4s)
    float span=1.55+0.95*s2;
    t=clamp(age/span,0.0,1.0);
    a=step(0.0,age)*step(age,span)*(0.25+0.75*smoothstep(0.0,0.08,t))*(1.0-smoothstep(0.42,1.0,t));
    float expn=pow(t,0.52);
    float rDist=(1.2+radius*0.42*band)*expn;
    at+=vec3(ca*rDist,0.8+expn*(3.2+7.5*s3),sa*rDist);
    w=size*(0.65+expn*1.35);h=w*(0.85+0.30*s4);
  }else if(kind<2.5){
    // Towering mushroom stem & rolling cap plume (0..4.5s, rising ~26-32m)
    float delay=band*0.18;
    float localAge=age-delay;
    float span=3.8+0.75*s2;
    t=clamp(localAge/span,0.0,1.0);
    a=step(0.0,localAge)*step(localAge,span)*smoothstep(0.0,0.10,t)*(1.0-smoothstep(0.56,1.0,t));
    float rise=pow(t,0.68);
    float isCap=smoothstep(0.32,0.75,band);
    float height=mix(1.5+rise*18.0*s3,4.0+rise*(24.5+7.5*s2),isCap);
    float spreadR=mix(1.2+rise*3.4*s4,1.8+pow(t,0.55)*(8.5+6.0*s3),isCap);
    at+=vec3(ca*spreadR,height,sa*spreadR);
    w=size*(0.75+rise*1.75)*(1.0+isCap*0.45);h=w*(0.82+0.28*s4);
  }else{
    // Glowing embers & dark stone debris arcing out across the site
    float span=1.2+2.3*s2;
    t=clamp(age/span,0.0,1.0);
    a=step(0.0,age)*step(age,span)*(1.0-t*t);
    float speed=9.5+19.0*s3;
    float upV=7.5+14.0*s2;
    float lx=ca*speed*age,lz=sa*speed*age;
    float ly=max(0.06,upV*age-4.9*age*age);
    at+=vec3(lx,ly,lz);
    w=band>0.5?0.26*(0.7+s4):0.18*(0.7+s4);
    h=band>0.5?w*(0.9+0.4*s2):w*2.1;
  }
  if(a<0.002){gl_Position=vec4(0.0,0.0,2.0,1.0);vCorner=vec2(0.0);vData=vec4(0.0);vKind=kind;return;}
  vec3 p=at+camR*(uv.x*w)+camU*((uv.y*2.0-1.0)*h);
  vCorner=vec2(uv.x,uv.y*2.0-1.0);vData=vec4(seed,t,a,band);vKind=kind;
  gl_Position=viewProjection*vec4(p,1.0);
}`;

Effect.ShadersStore.c4BlastSpritesFragmentShader = `precision highp float;
varying vec2 vCorner;
varying vec4 vData;
varying float vKind;
uniform float age;
uniform sampler2D noiseMap;
${RAMP}
void main(){
  float seed=vData.x,t=vData.y,a=vData.z,band=vData.w;
  vec2 p=vCorner;
  float r=length(p);
  if(vKind<0.5){
    float glow=exp(-r*r*2.4)*a;
    if(glow<0.008)discard;
    vec3 col=mix(vec3(1.0,0.68,0.22),vec3(1.0,0.99,0.94),smoothstep(0.25,0.95,1.0-r));
    gl_FragColor=vec4(col*glow*1.45,min(1.0,glow*0.92));
  }else if(vKind<1.5){
    float n1=texture2D(noiseMap,p*0.24+vec2(seed*3.1,seed-age*0.22)).r;
    float n2=texture2D(noiseMap,p*0.56-vec2(age*0.30,seed*2.3)).g;
    float d=r+(n1-0.5)*0.68+(n2-0.5)*0.34;
    float mask=(1.0-smoothstep(0.20,0.98,d))*a;
    if(mask<0.01)discard;
    float temp=clamp((1.0-t*0.78)*(1.05-r*0.55)+(n2-0.45)*0.32,0.0,1.0);
    vec3 col=mix(vec3(0.14,0.11,0.10),fireRamp(temp,0.38),smoothstep(0.12,0.58,temp));
    gl_FragColor=vec4(col*mask*1.18,mask*0.86);
  }else if(vKind<2.5){
    float n1=texture2D(noiseMap,p*0.20+vec2(seed*4.1,seed*1.7-age*0.10)).r;
    float n2=texture2D(noiseMap,p*0.44-vec2(age*0.12,seed*3.3)).g;
    float d=r+(n1-0.5)*0.72+(n2-0.5)*0.36;
    float mask=(1.0-smoothstep(0.22,0.98,d))*a;
    if(mask<0.008)discard;
    float emberCore=max(0.0,1.0-t*1.9)*(1.0-r*0.65)*(0.6+0.4*n2);
    vec3 smokeCol=mix(vec3(0.11,0.10,0.095),vec3(0.28,0.25,0.23),smoothstep(0.2,0.85,n1)*0.6+max(0.0,p.y)*0.28);
    vec3 col=mix(smokeCol,fireRamp(clamp(emberCore,0.0,1.0),0.2),smoothstep(0.08,0.68,emberCore));
    gl_FragColor=vec4(col*mask,mask*0.78);
  }else{
    if(r>0.95)discard;
    float falloff=(1.0-smoothstep(0.25,0.95,r))*a;
    vec3 col=band>0.5?vec3(0.16,0.14,0.12):mix(vec3(1.0,0.42,0.08),vec3(1.0,0.94,0.72),max(0.0,1.0-t*1.25));
    gl_FragColor=vec4(col*falloff*(band>0.5?1.0:1.4),falloff*(band>0.5?0.88:0.75));
  }
}`;

Effect.ShadersStore.c4BlastRingsVertexShader = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute float band;
uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float age;
uniform float radius;
varying vec2 vUv;
varying float vBand;
void main(){
  vUv=uv;vBand=band;
  float span=band<0.5?1.45:1.15;
  float t=clamp(age/span,0.0,1.0);
  float scale=1.5+radius*(band<0.5?pow(t,0.62)*1.04:pow(t,0.58)*0.78);
  vec3 pos=vec3(position.x*scale,position.y+band*1.8*t,position.z*scale);
  gl_Position=worldViewProjection*vec4(pos,1.0);
}`;

Effect.ShadersStore.c4BlastRingsFragmentShader = `precision highp float;
varying vec2 vUv;
varying float vBand;
uniform float age;
uniform sampler2D noiseMap;
void main(){
  float span=vBand<0.5?1.45:1.15;
  float t=clamp(age/span,0.0,1.0);
  if(age<0.0||t>=1.0)discard;
  float r=length(vUv);
  float rimPos=0.84;
  float width=vBand<0.5?mix(0.18,0.08,t):mix(0.22,0.12,t);
  float ring=1.0-smoothstep(0.0,width,abs(r-rimPos));
  float n=texture2D(noiseMap,vUv*0.35+vec2(age*0.25,vBand*0.4)).r;
  ring*=(0.72+0.42*n);
  float fade=(1.0-smoothstep(0.28,1.0,t))*smoothstep(0.0,0.05,t);
  float alpha=clamp(ring*fade*(vBand<0.5?0.78:0.55),0.0,1.0);
  if(alpha<0.008)discard;
  vec3 col=mix(vec3(0.74,0.64,0.54),vec3(1.0,0.72,0.34),(1.0-t)*0.75);
  gl_FragColor=vec4(col*alpha,alpha*0.82);
}`;

Effect.ShadersStore.c4BlastGroundVertexShader = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute float floorOk;
uniform mat4 world;
uniform mat4 worldViewProjection;
varying vec2 vAt;
varying float vOk;
void main(){vAt=uv;vOk=floorOk;gl_Position=worldViewProjection*vec4(position,1.0);}`;

Effect.ShadersStore.c4BlastGroundFragmentShader = `precision highp float;
varying vec2 vAt;
varying float vOk;
uniform float age;
uniform float heatRadius;
uniform sampler2D noiseMap;
${RAMP}
void main(){
  if(vOk<0.35||age<0.0)discard;
  float ok=smoothstep(0.35,0.95,vOk),d=length(vAt);
  float rough=texture2D(noiseMap,vAt*0.07).r,fine=texture2D(noiseMap,vAt*0.24).g;
  float radial=rough*1.8+(fine-0.5)*1.1;
  float scorchR=heatRadius*min(1.0,0.35+age*3.2);
  float blastChar=smoothstep(0.0,1.8,scorchR+radial*1.4-d);
  if(blastChar<0.01)discard;
  float innerCrater=smoothstep(0.0,1.4,heatRadius*0.46+radial*0.7-d);
  float veins=1.0-smoothstep(0.0,0.09,abs(fine-0.5)+(rough-0.5)*0.18);
  float heatDecay=max(0.0,1.0-age/2.5);
  float glow=(innerCrater*0.8+veins*blastChar*0.55)*heatDecay;
  vec3 col=mix(vec3(0.045,0.038,0.032),vec3(0.015,0.012,0.010),innerCrater);
  vec3 hot=fireRamp(clamp(0.25+glow*0.85,0.0,1.0),0.35)*glow*1.2;
  float alpha=clamp((blastChar*0.78+innerCrater*0.20)*ok,0.0,0.92);
  gl_FragColor=vec4((col*(1.0-glow*0.65)+hot)*ok,alpha);
}`;

/** Multi-stage GPU C4 blast: blinding core, fireball, towering mushroom plume, dual shockwaves, and crater (0 lights). */
export class LiveC4ExplosionEffect {
  private readonly scene: Scene;
  private readonly noise: RawTexture;
  private readonly ownsNoise: boolean;
  private root?: TransformNode;
  private sprites?: Mesh;
  private spriteMat?: ShaderMaterial;
  private rings?: Mesh;
  private ringMat?: ShaderMaterial;
  private crater?: Mesh;
  private craterMat?: ShaderMaterial;
  private blastId = -1;
  private startedAt = 0;
  private radius = 30;
  private visible = true;

  constructor(scene: Scene, sharedNoise?: RawTexture) {
    this.scene = scene;
    this.ownsNoise = !sharedNoise;
    this.noise = sharedNoise ?? createFireNoise(scene);
    this.prewarm();
  }

  private prewarm(): void {
    const spriteMat = new ShaderMaterial('c4-prewarm-s', this.scene, 'c4BlastSprites', {
      attributes: ['position', 'uv', 'sprite'],
      uniforms: ['world', 'view', 'viewProjection', 'age', 'radius'],
      samplers: ['noiseMap'], needAlphaBlending: true,
    });
    const sprites = buildSprites('c4-prewarm-s', this.scene, spriteMat, [{ at: [0, 0, 0], seed: 0, far: 0, size: 1, kind: 0 }], 1, 1);
    const ringMat = new ShaderMaterial('c4-prewarm-r', this.scene, 'c4BlastRings', {
      attributes: ['position', 'uv', 'band'],
      uniforms: ['world', 'worldViewProjection', 'age', 'radius'],
      samplers: ['noiseMap'], needAlphaBlending: true,
    });
    const rings = this.buildRingMesh('c4-prewarm-r', ringMat);
    const craterMat = new ShaderMaterial('c4-prewarm-g', this.scene, 'c4BlastGround', {
      attributes: ['position', 'uv', 'floorOk'],
      uniforms: ['world', 'worldViewProjection', 'age', 'heatRadius'],
      samplers: ['noiseMap'], needAlphaBlending: true,
    });
    const crater = buildFireGround('c4-prewarm-g', this.scene, craterMat, 1, () => 0);
    for (const m of [sprites, rings, crater]) m.setEnabled(false);
    const done = () => {
      sprites.dispose(); rings.dispose(); crater.dispose();
      spriteMat.dispose(false, false); ringMat.dispose(false, false); craterMat.dispose(false, false);
    };
    void Promise.all([
      spriteMat.forceCompilationAsync(sprites),
      ringMat.forceCompilationAsync(rings),
      craterMat.forceCompilationAsync(crater),
    ]).then(done, done);
  }

  private buildRingMesh(name: string, material: ShaderMaterial): Mesh {
    const positions: number[] = [], uvs: number[] = [], bands: number[] = [], indices: number[] = [];
    const quads = [
      { y: 0.14, band: 0 },
      { y: 0.95, band: 1 },
    ];
    quads.forEach((q, idx) => {
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        positions.push(x, q.y, z); uvs.push(x, z); bands.push(q.band);
      }
      const o = idx * 4;
      indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    const mesh = new Mesh(name, this.scene), vd = new VertexData();
    vd.positions = positions; vd.uvs = uvs; vd.indices = indices;
    vd.applyToMesh(mesh);
    mesh.setVerticesData('band', bands, false, 1);
    mesh.material = material; mesh.isPickable = false; mesh.receiveShadows = false;
    mesh.alphaIndex = LIVE_GROUND_ALPHA_INDEX;
    mesh.setBoundingInfo(new BoundingInfo(new Vector3(-40, -1, -40), new Vector3(40, 8, 40)));
    mesh.doNotSyncBoundingInfo = true;
    return mesh;
  }

  private buildBlastSpecs(radius: number): SpriteSpec[] {
    const specs: SpriteSpec[] = [];
    // Kind 0: 14 blinding core flash quads
    for (let i = 0; i < 14; i++) specs.push({ at: [0, 0.4, 0], seed: spread(i, 71), far: spread(i, 72), size: 5.5 + spread(i, 73) * 4.5, kind: 0 });
    // Kind 1: 46 expanding ground fireball quads
    for (let i = 0; i < 46; i++) specs.push({ at: [0, 0.2, 0], seed: spread(i, 81), far: 0.15 + 0.85 * spread(i, 82), size: 3.2 + spread(i, 83) * 3.8, kind: 1 });
    // Kind 2: 68 mushroom stem & cap plume quads
    for (let i = 0; i < 68; i++) specs.push({ at: [0, 0.3, 0], seed: spread(i, 91), far: i / 67, size: 3.4 + spread(i, 92) * 4.2, kind: 2 });
    // Kind 3: 52 glowing embers & flying dark debris chunks (band > 0.5 = dark debris)
    for (let i = 0; i < 52; i++) specs.push({ at: [0, 0.25, 0], seed: spread(i, 101), far: i % 3 === 0 ? 0.8 : 0.2, size: Math.max(1, radius * 0.05), kind: 3 });
    return specs;
  }

  update(
    blast: { id: number; x: number; z: number; startedAt: number; radius: number } | undefined,
    renderTime: number,
    floor: (x: number, z: number, near: number) => number | undefined,
    heightAt: (x: number, z: number) => number,
  ): void {
    if (this.root && renderTime < this.startedAt - 0.05) {
      this.clear();
    }
    if (!blast) {
      if (this.root) {
        const age = renderTime - this.startedAt;
        if (age < 0) { this.clear(); return; }
        this.spriteMat?.setFloat('age', age);
        this.ringMat?.setFloat('age', age);
        this.craterMat?.setFloat('age', age);
        this.sprites?.setEnabled(this.visible && age <= 4.7);
        this.rings?.setEnabled(this.visible && age <= 1.5);
        this.crater?.setEnabled(this.visible);
        this.root.setEnabled(this.visible);
      }
      return;
    }
    if (blast.id !== this.blastId) {
      this.clear();
      this.blastId = blast.id;
      this.startedAt = blast.startedAt;
      this.radius = blast.radius;
      const y = heightAt(blast.x, blast.z);
      const root = new TransformNode(`c4-blast-root-${blast.id}`, this.scene);
      root.position.set(blast.x, y, blast.z);

      const spriteMat = new ShaderMaterial(`c4-blast-smat-${blast.id}`, this.scene, 'c4BlastSprites', {
        attributes: ['position', 'uv', 'sprite'],
        uniforms: ['world', 'view', 'viewProjection', 'age', 'radius'],
        samplers: ['noiseMap'], needAlphaBlending: true,
      });
      spriteMat.alphaMode = Constants.ALPHA_PREMULTIPLIED;
      spriteMat.disableDepthWrite = true; spriteMat.backFaceCulling = false;
      spriteMat.setTexture('noiseMap', this.noise).setFloat('age', 0).setFloat('radius', blast.radius);
      const sprites = buildSprites(`c4-blast-sprites-${blast.id}`, this.scene, spriteMat, this.buildBlastSpecs(blast.radius), blast.radius + 8, 36);
      sprites.parent = root;

      const ringMat = new ShaderMaterial(`c4-blast-rmat-${blast.id}`, this.scene, 'c4BlastRings', {
        attributes: ['position', 'uv', 'band'],
        uniforms: ['world', 'worldViewProjection', 'age', 'radius'],
        samplers: ['noiseMap'], needAlphaBlending: true,
      });
      ringMat.alphaMode = Constants.ALPHA_PREMULTIPLIED;
      ringMat.disableDepthWrite = true; ringMat.backFaceCulling = false; ringMat.zOffset = -1;
      ringMat.setTexture('noiseMap', this.noise).setFloat('age', 0).setFloat('radius', blast.radius);
      const rings = this.buildRingMesh(`c4-blast-rings-${blast.id}`, ringMat);
      rings.parent = root;

      const craterReach = Math.min(15, Math.max(9, blast.radius * 0.45));
      const local = (x: number, z: number) => {
        const h = floor(blast.x + x, blast.z + z, y);
        return h === undefined ? undefined : h - y;
      };
      const craterMat = new ShaderMaterial(`c4-blast-gmat-${blast.id}`, this.scene, 'c4BlastGround', {
        attributes: ['position', 'uv', 'floorOk'],
        uniforms: ['world', 'worldViewProjection', 'age', 'heatRadius'],
        samplers: ['noiseMap'], needAlphaBlending: true,
      });
      craterMat.alphaMode = Constants.ALPHA_PREMULTIPLIED;
      craterMat.disableDepthWrite = true; craterMat.backFaceCulling = false; craterMat.zOffset = -2;
      craterMat.setTexture('noiseMap', this.noise).setFloat('age', 0).setFloat('heatRadius', craterReach * 0.85);
      const crater = buildFireGround(`c4-blast-crater-${blast.id}`, this.scene, craterMat, craterReach, local);
      crater.parent = root;

      this.root = root;
      this.sprites = sprites; this.spriteMat = spriteMat;
      this.rings = rings; this.ringMat = ringMat;
      this.crater = crater; this.craterMat = craterMat;
    }
    const age = Math.max(0, renderTime - this.startedAt);
    this.spriteMat?.setFloat('age', age).setFloat('radius', this.radius);
    this.ringMat?.setFloat('age', age).setFloat('radius', this.radius);
    this.craterMat?.setFloat('age', age);
    this.sprites?.setEnabled(this.visible && age <= 4.7);
    this.rings?.setEnabled(this.visible && age <= 1.5);
    this.crater?.setEnabled(this.visible);
    this.root?.setEnabled(this.visible);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.root?.setEnabled(visible);
  }

  clear(): void {
    this.sprites?.dispose(); this.spriteMat?.dispose(false, false);
    this.rings?.dispose(); this.ringMat?.dispose(false, false);
    this.crater?.dispose(); this.craterMat?.dispose(false, false);
    this.root?.dispose();
    this.root = undefined;
    this.sprites = undefined; this.spriteMat = undefined;
    this.rings = undefined; this.ringMat = undefined;
    this.crater = undefined; this.craterMat = undefined;
    this.blastId = -1;
  }

  dispose(): void {
    this.clear();
    if (this.ownsNoise) this.noise.dispose();
  }

  get active(): boolean { return this.blastId >= 0 && !!this.root; }
  get drawCount(): number { return (this.sprites && !this.sprites.isDisposed() ? 1 : 0) + (this.rings && !this.rings.isDisposed() ? 1 : 0) + (this.crater && !this.crater.isDisposed() ? 1 : 0); }
}

Effect.ShadersStore.heBurstSpritesVertexShader = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 sprite;
uniform mat4 world;
uniform mat4 view;
uniform mat4 viewProjection;
uniform float age;
uniform float radius;
varying vec2 vCorner;
varying vec4 vData;
varying float vKind;
void main(){
  float seed=sprite.x,band=sprite.y,size=sprite.z,kind=sprite.w;
  float s2=fract(seed*7.31+0.19),s3=fract(seed*13.7+0.43),s4=fract(seed*23.1+0.71);
  vec3 camR=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 camU=vec3(view[0][1],view[1][1],view[2][1]);
  vec3 origin=(world*vec4(0.0,0.0,0.0,1.0)).xyz;
  vec3 at=origin+position;
  float ang=seed*6.2831853,ca=cos(ang),sa=sin(ang);
  float t=0.0,w=1.0,h=1.0,a=0.0;
  if(kind<0.5){
    // Incandescent HE detonation flash core (0..0.18s)
    t=clamp(age/0.18,0.0,1.0);
    a=step(0.0,age)*step(age,0.20)*(1.0-smoothstep(0.12,1.0,t));
    float burst=sqrt(t);
    w=size*(0.55+burst*1.35);h=w*(0.90+0.20*s2);
    at+=vec3(ca*burst*0.75*s3,0.18+burst*0.55*s2,sa*burst*0.75*s3);
  }else if(kind<1.5){
    // Tight violent HE fireball (0..0.42s)
    float span=0.28+0.16*s2;
    t=clamp(age/span,0.0,1.0);
    a=step(0.0,age)*step(age,span)*(0.35+0.65*smoothstep(0.0,0.08,t))*(1.0-smoothstep(0.32,1.0,t));
    float expn=pow(t,0.48);
    float rDist=(0.35+radius*0.24*band)*expn;
    at+=vec3(ca*rDist,0.25+expn*(1.15+1.35*s3),sa*rDist);
    w=size*(0.65+expn*1.15);h=w*(0.88+0.24*s4);
  }else if(kind<2.5){
    // Dense dark charcoal-brown HE blast smoke & dust puff (0.02..1.35s)
    float localAge=age-0.02*band;
    float span=0.95+0.42*s2;
    t=clamp(localAge/span,0.0,1.0);
    a=step(0.0,localAge)*step(localAge,span)*smoothstep(0.0,0.09,t)*(1.0-smoothstep(0.46,1.0,t));
    float rise=pow(t,0.58);
    float rDist=(0.55+radius*0.36*band)*rise;
    at+=vec3(ca*rDist,0.35+rise*(1.65+1.85*s3),sa*rDist);
    w=size*(0.75+rise*1.45);h=w*(0.85+0.28*s4);
  }else{
    // Ballistic sparks & dark shrapnel/dirt clods (0..0.95s)
    float span=0.45+0.50*s2;
    t=clamp(age/span,0.0,1.0);
    a=step(0.0,age)*step(age,span)*(1.0-t*t);
    float speed=5.5+11.5*s3;
    float upV=4.2+7.8*s2;
    at+=vec3(ca*speed*age,max(0.04,upV*age-5.2*age*age),sa*speed*age);
    w=band>0.48?0.12*(0.7+s4):0.075*(0.7+s4);
    h=band>0.48?w*(0.9+0.4*s2):w*2.4;
  }
  if(a<0.002){gl_Position=vec4(0.0,0.0,2.0,1.0);vCorner=vec2(0.0);vData=vec4(0.0);vKind=kind;return;}
  vec3 p=at+camR*(uv.x*w)+camU*((uv.y*2.0-1.0)*h);
  vCorner=vec2(uv.x,uv.y*2.0-1.0);vData=vec4(seed,t,a,band);vKind=kind;
  gl_Position=viewProjection*vec4(p,1.0);
}`;

Effect.ShadersStore.heBurstSpritesFragmentShader = `precision highp float;
varying vec2 vCorner;
varying vec4 vData;
varying float vKind;
uniform float age;
uniform sampler2D noiseMap;
${RAMP}
void main(){
  float seed=vData.x,t=vData.y,a=vData.z,band=vData.w;
  vec2 p=vCorner;
  float r=length(p);
  if(vKind<0.5){
    float glow=exp(-r*r*2.8)*a;
    if(glow<0.008)discard;
    vec3 col=mix(vec3(1.0,0.72,0.28),vec3(1.0,0.99,0.95),smoothstep(0.20,0.92,1.0-r));
    gl_FragColor=vec4(col*glow*1.55,min(1.0,glow*0.92));
  }else if(vKind<1.5){
    float n1=texture2D(noiseMap,p*0.28+vec2(seed*3.1,seed-age*0.45)).r;
    float n2=texture2D(noiseMap,p*0.62-vec2(age*0.55,seed*2.3)).g;
    float d=r+(n1-0.5)*0.65+(n2-0.5)*0.32;
    float mask=(1.0-smoothstep(0.18,0.96,d))*a;
    if(mask<0.01)discard;
    float temp=clamp((1.0-t*0.85)*(1.05-r*0.52)+(n2-0.45)*0.30,0.0,1.0);
    vec3 col=mix(vec3(0.16,0.13,0.11),fireRamp(temp,0.40),smoothstep(0.14,0.58,temp));
    gl_FragColor=vec4(col*mask*1.2,mask*0.86);
  }else if(vKind<2.5){
    float n1=texture2D(noiseMap,p*0.24+vec2(seed*4.1,seed*1.7-age*0.22)).r;
    float n2=texture2D(noiseMap,p*0.52-vec2(age*0.26,seed*3.3)).g;
    float d=r+(n1-0.5)*0.72+(n2-0.5)*0.35;
    float mask=(1.0-smoothstep(0.20,0.98,d))*a;
    if(mask<0.008)discard;
    float emberCore=max(0.0,1.0-t*2.6)*(1.0-r*0.7)*(0.55+0.45*n2);
    vec3 smokeCol=mix(vec3(0.14,0.13,0.12),vec3(0.34,0.30,0.26),smoothstep(0.18,0.85,n1)*0.65+max(0.0,p.y)*0.22);
    vec3 col=mix(smokeCol,fireRamp(clamp(emberCore,0.0,1.0),0.25),smoothstep(0.10,0.68,emberCore));
    gl_FragColor=vec4(col*mask,mask*0.74);
  }else{
    float d=band>0.48?r:length(vec2(p.x*1.85,p.y*0.65));
    float mask=(1.0-smoothstep(0.15,0.95,d))*a;
    if(mask<0.015)discard;
    vec3 col=band>0.48?vec3(0.16,0.13,0.11):mix(vec3(1.0,0.48,0.08),vec3(1.0,0.94,0.68),smoothstep(0.2,0.9,1.0-t));
    gl_FragColor=vec4(col*mask*(band>0.48?0.9:1.4),mask*(band>0.48?0.85:0.75));
  }
}`;

Effect.ShadersStore.heBurstGroundVertexShader = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float radius;
varying vec2 vLocal;
void main(){
  vLocal=uv;
  float reach=max(2.6,radius*0.72);
  vec3 pos=vec3(position.x*reach,position.y,position.z*reach);
  gl_Position=worldViewProjection*vec4(pos,1.0);
}`;

Effect.ShadersStore.heBurstGroundFragmentShader = `precision highp float;
varying vec2 vLocal;
uniform float age;
uniform sampler2D noiseMap;
void main(){
  float r=length(vLocal);
  if(r>1.0)discard;
  float n=texture2D(noiseMap,vLocal*1.35+vec2(0.31,0.17)).r;
  // Shockwave dust ring (0..0.44s)
  float ringT=clamp(age/0.44,0.0,1.0);
  float ringR=0.14+pow(ringT,0.58)*0.84;
  float ringW=0.075+ringT*0.09;
  float ring=exp(-pow((r-ringR)/ringW,2.0))*step(age,0.46)*(1.0-smoothstep(0.25,1.0,ringT))*(0.65+0.35*n);
  // Warm ground flash illumination (0..0.22s)
  float flash=exp(-r*r*3.8)*max(0.0,1.0-age/0.22);
  // Lingering scorch mark (0..6.0s)
  float scorchFade=smoothstep(0.0,0.12,age)*(1.0-smoothstep(3.8,6.0,age));
  float scorch=(1.0-smoothstep(0.18,0.58,r+(n-0.5)*0.22))*scorchFade*0.58;
  vec3 col=vec3(0.06,0.055,0.05)*scorch + vec3(0.76,0.68,0.58)*ring*0.62 + vec3(1.0,0.62,0.22)*flash*0.85;
  float alpha=clamp(scorch + ring*0.52 + flash*0.48,0.0,0.92);
  if(alpha<0.008)discard;
  gl_FragColor=vec4(col,alpha);
}`;

Effect.ShadersStore.flashBurstSpritesVertexShader = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 sprite;
uniform mat4 world;
uniform mat4 view;
uniform mat4 viewProjection;
uniform float age;
varying vec2 vCorner;
varying vec4 vData;
varying float vKind;
void main(){
  float seed=sprite.x,band=sprite.y,size=sprite.z,kind=sprite.w;
  vec3 camR=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 camU=vec3(view[0][1],view[1][1],view[2][1]);
  vec3 origin=(world*vec4(0.0,0.0,0.0,1.0)).xyz;
  float t=0.0,w=1.0,h=1.0,a=0.0;
  if(kind<0.5){
    // Blinding white-blue starburst core (0..0.24s)
    t=clamp(age/0.24,0.0,1.0);
    a=step(0.0,age)*step(age,0.26)*(1.0-smoothstep(0.10,1.0,t));
    float pop=pow(t,0.32);
    w=size*(0.45+pop*1.45);h=w;
  }else if(kind<1.5){
    // Expanding crisp shockwave halo (0..0.34s)
    t=clamp(age/0.34,0.0,1.0);
    a=step(0.0,age)*step(age,0.36)*(1.0-smoothstep(0.18,1.0,t));
    float pop=pow(t,0.45);
    w=size*(0.55+pop*2.15);h=w;
  }else{
    // Subtle ionized white flash wisp (0.02..0.42s)
    float localAge=age-0.02;
    t=clamp(localAge/0.40,0.0,1.0);
    a=step(0.0,localAge)*step(localAge,0.42)*smoothstep(0.0,0.12,t)*(1.0-smoothstep(0.35,1.0,t));
    float expn=pow(t,0.55);
    float ang=seed*6.2831853;
    origin+=vec3(cos(ang)*expn*0.55,expn*0.35,sin(ang)*expn*0.55);
    w=size*(0.5+expn*0.95);h=w;
  }
  if(a<0.002){gl_Position=vec4(0.0,0.0,2.0,1.0);vCorner=vec2(0.0);vData=vec4(0.0);vKind=kind;return;}
  vec3 p=origin+camR*(uv.x*w)+camU*((uv.y*2.0-1.0)*h);
  vCorner=vec2(uv.x,uv.y*2.0-1.0);vData=vec4(seed,t,a,band);vKind=kind;
  gl_Position=viewProjection*vec4(p,1.0);
}`;

Effect.ShadersStore.flashBurstSpritesFragmentShader = `precision highp float;
varying vec2 vCorner;
varying vec4 vData;
varying float vKind;
uniform sampler2D noiseMap;
void main(){
  float seed=vData.x,t=vData.y,a=vData.z;
  vec2 p=vCorner;
  float r=length(p);
  if(r>1.0)discard;
  if(vKind<0.5){
    // Intense white core + 6-point starburst lens spikes
    float core=exp(-r*r*7.5);
    float ang=atan(p.y,p.x);
    float spike=pow(max(0.0,cos(ang*3.0+seed*6.2831853)),10.0)*exp(-r*2.6)*0.85;
    float horiz=exp(-abs(p.y)*14.0)*exp(-abs(p.x)*2.1)*0.75;
    float intensity=(core+spike+horiz)*a;
    if(intensity<0.008)discard;
    vec3 col=mix(vec3(0.72,0.88,1.0),vec3(1.0,1.0,1.0),smoothstep(0.15,0.85,core));
    gl_FragColor=vec4(col*intensity*1.6,min(1.0,intensity));
  }else if(vKind<1.5){
    // Crisp spherical shock halo
    float ringR=0.35+t*0.58;
    float halo=exp(-pow((r-ringR)/0.11,2.0))*a*0.78;
    if(halo<0.008)discard;
    vec3 col=vec3(0.84,0.94,1.0);
    gl_FragColor=vec4(col*halo*1.3,halo*0.72);
  }else{
    float n=texture2D(noiseMap,p*0.38+vec2(seed*2.1,seed*3.7)).r;
    float mask=(1.0-smoothstep(0.15,0.95,r+(n-0.5)*0.45))*a*0.36;
    if(mask<0.008)discard;
    gl_FragColor=vec4(vec3(0.92,0.95,0.98)*mask,mask);
  }
}`;

interface HeBurstSlot {
  root: TransformNode;
  sprites: Mesh;
  spriteMat: ShaderMaterial;
  ground: Mesh;
  groundMat: ShaderMaterial;
  blastId: number;
  startedAt: number;
  radius: number;
  x: number;
  y: number;
  z: number;
  groundY: number;
}

interface FlashBurstSlot {
  root: TransformNode;
  sprites: Mesh;
  spriteMat: ShaderMaterial;
  blastId: number;
  startedAt: number;
  x: number;
  y: number;
  z: number;
}

/**
 * Pooled, zero-runtime-allocation HE & Flashbang 3D detonation effects.
 * All meshes and shaders are built once at startup (no scene lights, safe for Spillway & low-end GPUs).
 */
export class LiveGrenadeBurstEffects {
  private readonly scene: Scene;
  private readonly noise: RawTexture;
  private readonly ownsNoise: boolean;
  private readonly heSlots: HeBurstSlot[] = [];
  private readonly flashSlots: FlashBurstSlot[] = [];
  private visible = true;

  constructor(scene: Scene, sharedNoise?: RawTexture, hePoolSize = 4, flashPoolSize = 4) {
    this.scene = scene;
    this.ownsNoise = !sharedNoise;
    this.noise = sharedNoise ?? createFireNoise(scene);
    const heSpecs = this.buildHeSpecs();
    const flashSpecs = this.buildFlashSpecs();
    for (let i = 0; i < hePoolSize; i++) this.heSlots.push(this.createHeSlot(i, heSpecs));
    for (let i = 0; i < flashPoolSize; i++) this.flashSlots.push(this.createFlashSlot(i, flashSpecs));
  }

  private buildHeSpecs(): SpriteSpec[] {
    const specs: SpriteSpec[] = [];
    for (let i = 0; i < 8; i++) specs.push({ at: [0, 0.15, 0], seed: spread(i, 111), far: spread(i, 112), size: 1.35 + spread(i, 113) * 0.95, kind: 0 });
    for (let i = 0; i < 18; i++) specs.push({ at: [0, 0.1, 0], seed: spread(i, 121), far: 0.15 + 0.85 * spread(i, 122), size: 0.95 + spread(i, 123) * 0.95, kind: 1 });
    for (let i = 0; i < 24; i++) specs.push({ at: [0, 0.15, 0], seed: spread(i, 131), far: 0.1 + 0.9 * spread(i, 132), size: 1.05 + spread(i, 133) * 1.15, kind: 2 });
    for (let i = 0; i < 36; i++) specs.push({ at: [0, 0.12, 0], seed: spread(i, 141), far: i % 2 === 0 ? 0.8 : 0.2, size: 1, kind: 3 });
    return specs;
  }

  private buildFlashSpecs(): SpriteSpec[] {
    const specs: SpriteSpec[] = [];
    for (let i = 0; i < 2; i++) specs.push({ at: [0, 0, 0], seed: spread(i, 151), far: 0, size: 2.3 + i * 0.65, kind: 0 });
    specs.push({ at: [0, 0, 0], seed: 0.37, far: 0, size: 2.1, kind: 1 });
    for (let i = 0; i < 5; i++) specs.push({ at: [0, 0, 0], seed: spread(i, 161), far: spread(i, 162), size: 0.72 + spread(i, 163) * 0.45, kind: 2 });
    return specs;
  }

  private buildGroundQuad(name: string, material: ShaderMaterial): Mesh {
    const positions = [-1, 0.04, -1, 1, 0.04, -1, 1, 0.04, 1, -1, 0.04, 1];
    const uvs = [-1, -1, 1, -1, 1, 1, -1, 1];
    const indices = [0, 1, 2, 0, 2, 3];
    const mesh = new Mesh(name, this.scene), vd = new VertexData();
    vd.positions = positions; vd.uvs = uvs; vd.indices = indices;
    vd.applyToMesh(mesh);
    mesh.material = material;
    mesh.isPickable = false; mesh.receiveShadows = false;
    mesh.renderingGroupId = 0;
    mesh.alphaIndex = LIVE_GROUND_ALPHA_INDEX;
    mesh.setBoundingInfo(new BoundingInfo(new Vector3(-7, -1, -7), new Vector3(7, 2, 7)));
    mesh.doNotSyncBoundingInfo = true;
    return mesh;
  }

  private createHeSlot(index: number, specs: SpriteSpec[]): HeBurstSlot {
    const root = new TransformNode(`he-burst-pool-${index}`, this.scene);
    const spriteMat = new ShaderMaterial(`he-burst-smat-${index}`, this.scene, 'heBurstSprites', {
      attributes: ['position', 'uv', 'sprite'],
      uniforms: ['world', 'view', 'viewProjection', 'age', 'radius'],
      samplers: ['noiseMap'], needAlphaBlending: true,
    });
    spriteMat.alphaMode = Constants.ALPHA_PREMULTIPLIED;
    spriteMat.disableDepthWrite = true; spriteMat.backFaceCulling = false;
    spriteMat.setTexture('noiseMap', this.noise).setFloat('age', 10).setFloat('radius', 5.5);
    const sprites = buildSprites(`he-burst-sprites-${index}`, this.scene, spriteMat, specs, 9, 8);
    sprites.parent = root; sprites.renderingGroupId = 0;

    const groundMat = new ShaderMaterial(`he-burst-gmat-${index}`, this.scene, 'heBurstGround', {
      attributes: ['position', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'age', 'radius'],
      samplers: ['noiseMap'], needAlphaBlending: true,
    });
    groundMat.alphaMode = Constants.ALPHA_PREMULTIPLIED;
    groundMat.disableDepthWrite = true; groundMat.backFaceCulling = false; groundMat.zOffset = -2;
    groundMat.setTexture('noiseMap', this.noise).setFloat('age', 10).setFloat('radius', 5.5);
    const ground = this.buildGroundQuad(`he-burst-ground-${index}`, groundMat);
    ground.parent = root;

    sprites.setEnabled(false); ground.setEnabled(false); root.setEnabled(false);
    return { root, sprites, spriteMat, ground, groundMat, blastId: -1, startedAt: -100, radius: 5.5, x: 0, y: 0, z: 0, groundY: 0 };
  }

  private createFlashSlot(index: number, specs: SpriteSpec[]): FlashBurstSlot {
    const root = new TransformNode(`flash-burst-pool-${index}`, this.scene);
    const spriteMat = new ShaderMaterial(`flash-burst-smat-${index}`, this.scene, 'flashBurstSprites', {
      attributes: ['position', 'uv', 'sprite'],
      uniforms: ['world', 'view', 'viewProjection', 'age'],
      samplers: ['noiseMap'], needAlphaBlending: true,
    });
    spriteMat.alphaMode = Constants.ALPHA_PREMULTIPLIED;
    spriteMat.disableDepthWrite = true; spriteMat.backFaceCulling = false;
    spriteMat.setTexture('noiseMap', this.noise).setFloat('age', 10);
    const sprites = buildSprites(`flash-burst-sprites-${index}`, this.scene, spriteMat, specs, 6, 6);
    sprites.parent = root; sprites.renderingGroupId = 0;
    sprites.setEnabled(false); root.setEnabled(false);
    return { root, sprites, spriteMat, blastId: -1, startedAt: -100, x: 0, y: 0, z: 0 };
  }

  update(
    blasts: readonly { id: number; x: number; z: number; y?: number; startedAt: number; endsAt: number; radius: number; kind?: 'he' | 'flash' | 'c4' }[],
    renderTime: number,
    heightAt: (x: number, z: number) => number,
  ): void {
    for (const blast of blasts) {
      if (blast.kind === 'c4' || renderTime < blast.startedAt) continue;
      if (blast.kind === 'flash') {
        let slot = this.flashSlots.find((s) => s.blastId === blast.id);
        if (!slot) {
          slot = this.flashSlots.find((s) => s.blastId < 0 || renderTime - s.startedAt > 0.45)
            ?? this.flashSlots.reduce((a, b) => (a.startedAt <= b.startedAt ? a : b));
          slot.blastId = blast.id;
          slot.startedAt = blast.startedAt;
          slot.x = blast.x;
          slot.z = blast.z;
          slot.y = blast.y ?? (heightAt(blast.x, blast.z) + 1.15);
          slot.root.position.set(slot.x, slot.y, slot.z);
        }
      } else {
        let slot = this.heSlots.find((s) => s.blastId === blast.id);
        if (!slot) {
          slot = this.heSlots.find((s) => s.blastId < 0 || renderTime - s.startedAt > 6.1)
            ?? this.heSlots.reduce((a, b) => (a.startedAt <= b.startedAt ? a : b));
          slot.blastId = blast.id;
          slot.startedAt = blast.startedAt;
          slot.radius = blast.radius;
          slot.x = blast.x;
          slot.z = blast.z;
          slot.groundY = heightAt(blast.x, blast.z);
          slot.y = Math.max(slot.groundY, blast.y ?? slot.groundY);
          slot.root.position.set(slot.x, slot.y, slot.z);
          slot.ground.position.y = slot.groundY - slot.y;
        }
      }
    }

    for (const slot of this.heSlots) {
      const age = renderTime - slot.startedAt;
      const alive = slot.blastId >= 0 && age >= 0 && age <= 6.0;
      if (!alive) {
        if (slot.blastId >= 0 && (age < -0.05 || age > 6.0)) slot.blastId = -1;
        slot.sprites.setEnabled(false);
        slot.ground.setEnabled(false);
        slot.root.setEnabled(false);
        continue;
      }
      slot.spriteMat.setFloat('age', age).setFloat('radius', slot.radius);
      slot.groundMat.setFloat('age', age).setFloat('radius', slot.radius);
      slot.sprites.setEnabled(this.visible && age <= 1.4);
      slot.ground.setEnabled(this.visible);
      slot.root.setEnabled(this.visible);
    }

    for (const slot of this.flashSlots) {
      const age = renderTime - slot.startedAt;
      const alive = slot.blastId >= 0 && age >= 0 && age <= 0.44;
      if (!alive) {
        if (slot.blastId >= 0 && (age < -0.05 || age > 0.44)) slot.blastId = -1;
        slot.sprites.setEnabled(false);
        slot.root.setEnabled(false);
        continue;
      }
      slot.spriteMat.setFloat('age', age);
      slot.sprites.setEnabled(this.visible);
      slot.root.setEnabled(this.visible);
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (!visible) {
      for (const s of this.heSlots) { s.sprites.setEnabled(false); s.ground.setEnabled(false); s.root.setEnabled(false); }
      for (const s of this.flashSlots) { s.sprites.setEnabled(false); s.root.setEnabled(false); }
    }
  }

  clear(): void {
    for (const s of this.heSlots) { s.blastId = -1; s.startedAt = -100; s.sprites.setEnabled(false); s.ground.setEnabled(false); s.root.setEnabled(false); }
    for (const s of this.flashSlots) { s.blastId = -1; s.startedAt = -100; s.sprites.setEnabled(false); s.root.setEnabled(false); }
  }

  dispose(): void {
    this.clear();
    for (const s of this.heSlots) { s.sprites.dispose(); s.ground.dispose(); s.spriteMat.dispose(false, false); s.groundMat.dispose(false, false); s.root.dispose(); }
    for (const s of this.flashSlots) { s.sprites.dispose(); s.spriteMat.dispose(false, false); s.root.dispose(); }
    this.heSlots.length = 0;
    this.flashSlots.length = 0;
    if (this.ownsNoise) this.noise.dispose();
  }

  get poolCounts(): { he: number; flash: number } { return { he: this.heSlots.length, flash: this.flashSlots.length }; }
}
