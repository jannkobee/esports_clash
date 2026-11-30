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
}
