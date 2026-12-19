import { LiveShotEffects, poseShotFlash } from './fpsShotEffects.ts';
import { equipmentFinish } from './fpsEquipmentFinish.ts';
import { FONTESSA_EXHIBITION_CANAL_WATER_SURFACES } from './fpsFontessaExpansion.ts';
import {createLiveRagdoll,stepLiveRagdoll,type LiveRagdoll,type LiveRagdollPose} from './fpsLiveRagdoll.ts';
import { Engine, Scene, FreeCamera,
  Constants, FresnelParameters, Frustum, Viewport, Vector3, Matrix, Quaternion, VertexBuffer, VertexData, Color3, Color4, HemisphericLight, DirectionalLight, PointLight, StandardMaterial, MeshBuilder, DynamicTexture, Texture, ShadowGenerator, TransformNode, Mesh, type AbstractMesh, type LinesMesh } from '@babylonjs/core';
import { FONTESSA_EXHIBITION_RUNTIME_ID, FONTESSA_MAP_RUNTIME } from './fpsLiveMap.ts';
import { getLiveMapRuntime } from './fpsLiveMapRegistry.ts';
import type { LiveMapId, LiveMapRuntime } from './fpsLiveMapTypes.ts';
import {FreeMapControls} from './fpsFreeCamera.ts';
import { segmentHitsWall } from './fpsSpatialWorld.ts';
import type { LiveSnapshot, LivePlayer, LiveBlast } from './fpsLiveSimulation.ts';
import { buildLiveScenery } from './fpsLiveScenery.ts';
import { buildSpillwayScenery } from './fpsSpillwayScenery.ts';
import { buildLiveSky, liveBoxSurfaceUV, LIVE_SURFACE_BOX_WRAP, LIVE_SURFACE_METRES, LiveSurfaceLibrary, type LiveSurface } from './fpsLiveGraphics.ts';
import { LIVE_CANAL as LIVE_RIVER, LIVE_PORT, FONTESSA_STAIR_RAIL, LIVE_CANAL_CROSSINGS as LIVE_RIVER_BRIDGES } from './fpsLiveTerrain.ts';
import { SPILLWAY_SHALLOW_WATERS } from './fpsSpillwayTerrain.ts';
import { liveVillageAsset } from './fpsVillageDesign.ts';
import { createLiveSmokeRenderVolume, disposeLiveSmokeRenderVolume, prewarmLiveSmoke, updateLiveSmokeRenderVolume, type LiveSmokeRenderVolume } from './fpsSmokeRendering.ts';
import { LiveVolumeDepth } from './fpsVolumeDepth.ts';
import { LIVE_KNIFE, liveKnifeSlashSeconds, type LiveEquippedWeapon } from './fpsLiveWeapons.ts';
import { LIVE_WEAPONS, type LiveWeapon } from './fpsLiveWeapons.ts';
import type { FpsTeamId } from './fpsTypes.ts';
import { liveSmokeCloudLobes } from './fpsLiveBrain.ts';
import { stepLiveGrenade, type LiveGrenade, type LiveGrenadeKind } from './fpsLiveGrenades.ts';
import {batchStaticLiveGeometry,compactLiveRig,interpolateLivePlayer,LiveRenderCache,LiveTintMaterials,skipHiddenMeshes} from './fpsLiveRenderOptimization.ts';
import {advanceLiveRenderQuality,createLiveRenderQualityState} from './fpsLiveRenderQuality.ts';
import {resolveOperativeStyle,resolveOperativeVariantIndex,type OperativeStyleProfile} from './fpsOperativeDesign.ts';
import {createRoundedOperativeCylinder,OPERATIVE_BUILD} from './fpsOperativeGeometry.ts';
const SHOULDER_X=OPERATIVE_BUILD.shoulderX;
import { LIVE_UTILITY_RULES } from './fpsLiveGrenades.ts';
import { LiveC4ExplosionEffect, LiveFireEffects, LiveGrenadeBurstEffects, LIVE_GROUND_ALPHA_INDEX, type LiveTorchState } from './fpsFireRendering.ts';
import { EquipmentPool } from './fpsEquipmentPool.ts';
import { beltUtility, buildCanister, buildIncendiary, buildLighter, buildMolotov, GRENADE_RING_HOME } from './fpsIncendiaryDetail.ts';
import { buildViewmodelArm, solveViewmodelHand, type ViewmodelArmOptions, type ViewmodelHold } from './fpsViewmodelArms.ts';
import { applyWeaponRecoilMechanics, KNIFE_TURN, LIVE_PISTOLS, PIN_ARM_REST, poseUtilityRing, poseViewmodel, FIRST_PERSON_HOLD, VIEWMODEL_LENS, viewmodelPose, type ViewmodelReloadFamily, type WeaponViewMetadata } from './fpsViewmodelPose.ts';
import { createViewmodelSwitch, stepViewmodelSwitch } from './fpsViewmodelSwitch.ts';
import type {Vec} from './fpsMeshSculpt.ts';
import {liveDeathCamPose,liveHeadshotRattle,liveShotSide,setLiveViewRoll} from './fpsCameraKick.ts';
import {woodFurniture,addLongGunDetail,buildDetailedKnife,buildDetailedPistol,buildPistolBarrel,createBevelBlock,isDetailedPistol,stockShape, ACTION_TRAVEL, buildReceiver, buildWeaponMagazine, SCULPTED_RECEIVERS, weaponHandling } from './fpsWeaponDetail.ts';
import {createViewmodelMotion,liveFiringPose,liveViewmodelKick,operativeDrawPose,operativeGaitPose,operativeLandingSpeed,stepOperativeLowerBody,stepOperativeVelocityInertia,stepViewmodelMotion,utilityPinPull,utilityThrowArc,utilityThrowMotion,type FiringShot,type OperativeLowerBodyState,type OperativeVelocityInertiaState} from './fpsOperativeMotion.ts';
import {applyRagdollToRiggedOperative,applyRiggedOperativeAnimation,attachCarriedUtilityToRig,captureRiggedOperativeRagdollPose,OPERATIVE_PALM_POINT,OperativeRigLibrary,operativeTorsoFrontAt,resetRiggedOperativeTransform,type OperativeGunRotation,type OperativeHandHold,type RiggedOperativeInstance} from './fpsOperativeRig.ts';

/**
 * How far along its hand-toss flight a dropped item is (0 = leaving the hand, 1 = on the floor). Uses the
 * real launch time and duration from the simulation; items without a launch time assume a 0.7 s drop.
 */
export function liveDropFlightProgress(item:{at?:number;airUntil?:number},time:number):number {
  if(item.airUntil===undefined)return 1;
  const start=item.at!==undefined&&item.at<item.airUntil?item.at:item.airUntil-.7;
  return Math.max(0,Math.min(1,(time-start)/Math.max(.05,item.airUntil-start)));
}
/** A short drop barely rises; a longer toss to a teammate is lobbed. */
export function liveDropLobHeight(from:{x:number;z:number},to:{x:number;z:number}):number {
  return Math.min(1.1,.18+Math.hypot(to.x-from.x,to.z-from.z)*.09);
}

export function computeLiveGrenadeTrajectoryPoints(
  grenade: LiveGrenade,
  startTime = grenade.releaseAt,
  endTime = grenade.detonateAt,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
  /** Filled, when given, with the flight time of each returned point. */
  times?: number[],
): Vector3[] {
  const simulated: LiveGrenade = { ...grenade };
  const start = Math.max(startTime, grenade.releaseAt);
  const clampedEnd = Math.min(endTime, grenade.detonateAt);
  const points: Vector3[] = [new Vector3(simulated.x, simulated.y, simulated.z)];
  if (times) { times.length = 0; times.push(start); }
  if (clampedEnd <= start + 1e-6) return points;
  const step = 1 / 30;
  for (let at = start; at < clampedEnd - 1e-6; at += step) {
    const h = Math.min(step, clampedEnd - at);
    stepLiveGrenade(simulated, h, runtime);
    const prev = points[points.length - 1];
    if (Math.hypot(simulated.x - prev.x, simulated.y - prev.y, simulated.z - prev.z) >= 0.08 || at + step >= clampedEnd - 1e-6) {
      points.push(new Vector3(simulated.x, simulated.y, simulated.z));
      times?.push(at + h);
    }
  }
  return points;
}
/** Seconds a released utility's trail stays behind it: the tail fades out this long after the projectile passed. */
export const GRENADE_TRAIL_SECONDS = 1;
const TRAIL_LINE_POINTS = 192, TRAIL_TUBE_POINTS = 64, TRAIL_TUBE_SHARE = .45;
interface GrenadeTrailView {
  tube: Mesh; line: LinesMesh; ring: Mesh; material: StandardMaterial;
  /** The whole flight from the first sighting to the detonation, with each point's time and distance along it. */
  points: Vector3[]; times: number[]; distance: number[]; detonateAt: number;
  linePath: Vector3[]; tubePath: Vector3[];
}
/** Distance along a flight at a time between its sampled points. */
function trailDistanceAt(view: GrenadeTrailView, time: number): number {
  const { times, distance } = view;
  if (time <= times[0]) return 0;
  const last = times.length - 1;
  if (time >= times[last]) return distance[last];
  let lo = 0, hi = last;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (times[mid] <= time) lo = mid; else hi = mid; }
  return mix(distance[lo], distance[hi], (time - times[lo]) / Math.max(1e-9, times[hi] - times[lo]));
}
/** Writes evenly spaced points of a flight between two distances along it into `out`. */
function sampleTrail(view: GrenadeTrailView, from: number, to: number, out: Vector3[]): void {
  const { points, distance } = view;
  let seg = 0;
  for (let i = 0; i < out.length; i++) {
    const d = mix(from, to, i / (out.length - 1));
    while (seg < distance.length - 2 && distance[seg + 1] < d) seg++;
    const span = distance[seg + 1] - distance[seg];
    Vector3.LerpToRef(points[seg], points[seg + 1], span > 1e-9 ? Math.max(0, Math.min(1, (d - distance[seg]) / span)) : 1, out[i]);
  }
}
import {
  computeBombPlantPipPose,
  computeCinematicCameraPose,computeFreezeShowcasePose,computeOverviewCameraPose,
  computeThirdPersonCameraPose,
  createDirectorState,
  evaluateBroadcastDirector,
  type BombPlantPipState,
  type DirectorState,
  type LiveCameraMode,
  type NormalizedViewport,
} from './fpsBroadcastDirector.ts';

export type { LiveCameraMode, BombPlantPipState, NormalizedViewport };
export interface LiveRenderResult {
  followedId: string;
  effectiveMode: Exclude<LiveCameraMode, 'director'>;
  pip: BombPlantPipState;
}
const blue='#4bc5ef',red='#ed8d68';
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const ease01=(value:number)=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
const [magazineInward, magazineDown, magazineThumb] = OPERATIVE_PALM_POINT.magazine;
const leftMagazinePalm = new Vector3(-magazineInward, magazineDown, magazineThumb);
const reloadMagazineWorld = new Vector3();

export interface OperativeView {
  root: TransformNode;
  spine: TransformNode;
  headPivot: TransformNode;
  leftArmPivot: TransformNode;
  rightArmPivot: TransformNode;
  leftElbowPivot:TransformNode;rightElbowPivot:TransformNode;
  leftLegPivot: TransformNode;
  rightLegPivot: TransformNode;
  leftKneePivot: TransformNode;
  rightKneePivot: TransformNode;
  torso: TransformNode;
  leftLeg: TransformNode;
  rightLeg: TransformNode;
  leftArm: TransformNode;
  rightArm: TransformNode;
  head: TransformNode;
  magazine: Mesh;
  crouchPose: number;
  /** Upper-body crouch (the ground crouch, released toward standing in the air). */
  torsoCrouch?: number;
  /** Shoulder height above the root when standing on the ground, and the extra rise the airborne pose gives it. */
  standShoulderY?: number;
  airShoulderLift?: number;
  /** Eased 0–1: a blinded shooter's long gun leaves the shoulder for a low carry. */
  lowCarry?: number;
  /** Eased bladed-stance angle of a shouldered long gun (radians, chest turned right of the aim). */
  stanceBlade?: number;
  stairY?: number;
  utilityPinAt?: number;
  stridePhase: number;
  lastX:number;
  lastZ:number;
  hasMotion:boolean;
  locomotion?:{forward:number;lateral:number;amount:number;run:number};
  /** Display-only pelvis/leg facing yaw and upper-body counter-twist; never feeds back to simulation. */
  feetYaw?: number;
  torsoTwist?: number;
  lowerBody?: OperativeLowerBodyState;
  inertia?: OperativeVelocityInertiaState;
  variantIndex?: number;
  variantStyle?: OperativeStyleProfile;
  impactAt?: number;
  impactStrength?: number;
  jumpLead?: 1 | -1;
  landSquash: number;
  wasAirborne?: boolean;
  prevJumpY?: number;
  lastAirVel?: number;
  flinch?: number;
  flinchDir?: number;
  /** Grenades carried on the rig, shown only while that grenade is in the inventory (not merged). */
  utilityCarry?: {kind:'smoke'|'flash'|'he'|'incendiary';mesh:Mesh}[];
  lastHp?: number;
  poseMemory?:{nodes:TransformNode[];rotations:Float32Array;initialized:boolean};
  /** The only visible operative body: the glTF 2.0 skinned rig. */
  rigged?: RiggedOperativeInstance;
  xrayMeshes?:Mesh[];
}

export interface ProjectedPlayerAnchor {id:string;x:number;y:number;visible:boolean;distance:number}
/** Shared per viewer; only wall-occluded silhouette pixels (never visible operative pixels) pass depth + stencil tests. */
export function createLiveXrayMaterial(scene:Scene,force:'ct'|'t'):StandardMaterial {
  const mat=new StandardMaterial(`xray-${force}`,scene),color=Color3.FromHexString(force==='ct'?'#38bdf8':'#f97316');
  mat.disableLighting=true;mat.disableDepthWrite=true;mat.depthFunction=Constants.GREATER;
  mat.stencil.enabled=true;mat.stencil.func=Constants.NOTEQUAL;mat.stencil.funcRef=1;
  mat.stencil.opStencilFail=Constants.KEEP;mat.stencil.opDepthFail=Constants.KEEP;mat.stencil.opStencilDepthPass=Constants.KEEP;
  mat.diffuseColor=color;mat.emissiveColor=color;mat.alpha=.46;mat.backFaceCulling=true;
  const rim=new FresnelParameters();rim.leftColor=color;rim.rightColor=color.scale(.20);rim.power=2.6;
  mat.emissiveFresnelParameters=rim;
  return mat;
}
/** Marks visible operative body/gear pixels in the stencil buffer so X-Ray never bleeds over unblocked limbs or vests. */
export function markOperativeXrayStencil(rig:Pick<RiggedOperativeInstance,'meshes'>):void {
  for(const mesh of rig.meshes){
    const mat=mesh.material;
    if(!mat||!('stencil' in mat)||!mat.stencil)continue;
    mat.stencil.enabled=true;
    mat.stencil.func=Constants.ALWAYS;
    mat.stencil.funcRef=1;
    mat.stencil.opStencilFail=Constants.KEEP;
    mat.stencil.opDepthFail=Constants.KEEP;
    mat.stencil.opStencilDepthPass=Constants.REPLACE;
  }
}
/** True when any part of the player's body (head, chest, hips) is blocked by static map walls from the active camera. */
export function isLiveXrayOccludedByWalls(
  cameraPos:{x:number;y:number;z:number},
  player:Pick<LivePlayer,'x'|'z'|'jumpY'|'crouch'|'level'>,
  map:Pick<LiveMapRuntime,'sightline'|'terrain'>,
):boolean {
  const floor=player.jumpY??map.terrain.groundHeight(player);
  const camPt={x:cameraPos.x,z:cameraPos.z};
  const heights=player.crouch?[floor+1.14,floor+.76,floor+.42]:[floor+1.60,floor+1.18,floor+.76];
  for(const targetY of heights){
    if(!map.sightline(camPt,player,cameraPos.y,targetY))return true;
  }
  return false;
}
/** Built only when a GLB rig is attached. Clones share vertices and skeleton, never shadow or pick. */
export function createLiveXrayMeshes(rig:Pick<RiggedOperativeInstance,'shadowCasters'|'skeleton'>&Partial<Pick<RiggedOperativeInstance,'meshes'>>,material:StandardMaterial):Mesh[] {
  if(rig.meshes)markOperativeXrayStencil({meshes:rig.meshes});
  return rig.shadowCasters.map(source=>{
    const mesh=source.clone(`${source.name}-xray`,source.parent,true)!;
    mesh.skeleton=rig.skeleton;mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;
    mesh.useVertexColors=false;mesh.renderingGroupId=0;mesh.alphaIndex=30;mesh.setEnabled(false);
    return mesh;
  });
}
export function setLiveXrayVisibility(meshes:readonly Mesh[],enabled:boolean,localView:boolean,cleanEnvironment:boolean,hp:number,hidden:boolean,occluded=true):void {
  const show=enabled&&!localView&&!cleanEnvironment&&hp>0&&!hidden&&occluded;
  for(const mesh of meshes)if(mesh.isEnabled()!==show)mesh.setEnabled(show);
}

export interface ActorView {
  operative: OperativeView;
  force:'ct'|'t';
  gunNode?: TransformNode;
  gunWeapon?: LiveEquippedWeapon;
  muzzleFlash?:Mesh;
  weaponViews?:LiveRenderCache<LiveEquippedWeapon,{root:TransformNode;flash?:Mesh}>;
  /** Floor height under a foot at (x, z) for a player standing at height y (stairs and ramps). */
  floorAt?:(x:number,z:number,y:number,level?:LivePlayer['level'])=>number;
  stairsAt?:(point:LivePlayer)=>boolean;
}

/** A held weapon's extent in its own frame (metres), from its meshes. */
const weaponBoundsCache = new WeakMap<TransformNode, { min: Vector3; max: Vector3 }>();
function weaponBounds(gun: TransformNode): { min: Vector3; max: Vector3 } {
  const cached = weaponBoundsCache.get(gun);
  if (cached) return cached;
  gun.computeWorldMatrix(true);
  const toLocal = gun.getWorldMatrix().clone().invert();
  const min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const mesh of gun.getChildMeshes()) {
    if (!mesh.getTotalVertices()) continue;
    mesh.computeWorldMatrix(true);
    for (const corner of mesh.getBoundingInfo().boundingBox.vectorsWorld) {
      const q = Vector3.TransformCoordinates(corner, toLocal);
      min.minimizeInPlace(q); max.maximizeInPlace(q);
    }
  }
  const bounds = Number.isFinite(min.z) ? { min, max } : { min: Vector3.Zero(), max: Vector3.Zero() };
  weaponBoundsCache.set(gun, bounds);
  return bounds;
}
/**
 * A held weapon's rear outline in its own frame (metres), from its drawn vertices: for each 4 cm slice from the
 * butt to just ahead of the grip, its lowest and highest point, as (z, y) pairs. Its box would test the magazine's
 * depth at the butt and push a shouldered gun off the shoulder. A gun with nothing drawn yet tests its origin.
 */
const weaponRearCache = new WeakMap<TransformNode, Float32Array>();
const REAR_SLICE = .04, REAR_AHEAD = .10;
function weaponRearProfile(gun: TransformNode): Float32Array {
  const cached = weaponRearCache.get(gun);
  if (cached) return cached;
  gun.computeWorldMatrix(true);
  const toLocal = gun.getWorldMatrix().clone().invert(), q = new Vector3(), toGun = new Matrix();
  const lo = new Map<number, number>(), hi = new Map<number, number>();
  let rear = Infinity;
  const points: number[] = [];
  for (const mesh of gun.getChildMeshes()) {
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
    if (!pos?.length) continue;
    mesh.computeWorldMatrix(true).multiplyToRef(toLocal, toGun);
    for (let i = 0; i < pos.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(pos[i], pos[i + 1], pos[i + 2], toGun, q);
      points.push(q.y, q.z);
      rear = Math.min(rear, q.z);
    }
  }
  for (let i = 0; i < points.length; i += 2) {
    const y = points[i], z = points[i + 1];
    if (z > REAR_AHEAD) continue;
    const slice = Math.floor((z - rear) / REAR_SLICE);
    lo.set(slice, Math.min(lo.get(slice) ?? Infinity, y));
    hi.set(slice, Math.max(hi.get(slice) ?? -Infinity, y));
  }
  const out: number[] = [];
  for (const [slice, y] of lo) {
    const z = rear + (slice + .5) * REAR_SLICE;
    out.push(z, y, z, hi.get(slice)!);
  }
  const profile = new Float32Array(out.length ? out : [0, 0]);
  weaponRearCache.set(gun, profile);
  return profile;
}
const TORSO_CHAIN: TransformNode[] = [];
const TORSO_ROT = new Matrix(), TORSO_INV = new Matrix(), TORSO_P = new Vector3(), TORSO_C = new Vector3();
/** A joint's world matrix with its whole parent chain refreshed (this frame's body placement, last frame's pose). */
function freshJointWorld(joint: TransformNode): Matrix {
  TORSO_CHAIN.length = 0;
  for (let n: TransformNode | null = joint; n; n = n.parent instanceof TransformNode ? n.parent : null) TORSO_CHAIN.push(n);
  for (let i = TORSO_CHAIN.length - 1; i >= 0; i--) TORSO_CHAIN[i].computeWorldMatrix(true);
  return joint.getWorldMatrix();
}
/** Space kept between a held gun and the torso front (m): shouldered vs unstocked carry. */
const TORSO_GAP = .024;
const knifeAxis = new Vector3(), knifeSpine = new Vector3(), knifeSide = new Vector3();
/**
 * The first-person knife hold, which the third-person carry copies: each hand's fingers and thumb in the view's frame,
 * and where the knife lies in the right hand (blade and spine on the hand's palm-side x, finger -y and thumb z axes).
 */
export const KNIFE_FREE_HAND = { target: [-.293, -.025, -.030], fingers: [-.45, .65, .62], palmTo: [-.77, -.63, .09], forearm: [.35, -.55, -.75] } as const;
export const KNIFE_FOREARM = [.354, -.534, -.768] as const;
const KNIFE_HOLD = (() => {
  const view = viewmodelPose('knife').turn, viewTurn = new Matrix(), knifeTurn = new Matrix();
  Matrix.RotationYawPitchRollToRef(view[1], view[0], view[2], viewTurn);
  Matrix.RotationYawPitchRollToRef(KNIFE_TURN[1], KNIFE_TURN[0], KNIFE_TURN[2], knifeTurn);
  const toView = (v: readonly number[]) => Vector3.TransformNormal(new Vector3(v[0], v[1], v[2]), viewTurn).normalize();
  const right = solveViewmodelHand({ side: 'r', hold: 'knife', target: [0, 0, 0], forearm: KNIFE_FOREARM });
  const x = new Vector3(...right.turn([1, 0, 0])), y = new Vector3(...right.turn([0, 1, 0])), z = new Vector3(...right.turn([0, 0, 1]));
  const blade = Vector3.TransformNormal(Vector3.Forward(), knifeTurn), spine = Vector3.TransformNormal(Vector3.Up(), knifeTurn);
  const inHand = (v: Vector3) => [Vector3.Dot(v, x), Vector3.Dot(v, y), Vector3.Dot(v, z)] as const;
  // The free hand is placed in the view's own frame, not the knife's.
  const left = solveViewmodelHand({ side: 'l', hold: 'relaxed', target: [...KNIFE_FREE_HAND.target], fingers: [...KNIFE_FREE_HAND.fingers], palmTo: [...KNIFE_FREE_HAND.palmTo], forearm: [...KNIFE_FREE_HAND.forearm] });
  return {
    rightFingers: toView(right.turn([0, -1, 0])), rightThumb: toView(right.turn([0, 0, 1])),
    leftFingers: new Vector3(...left.turn([0, -1, 0])).normalize(), leftThumb: new Vector3(...left.turn([0, 0, 1])).normalize(),
    blade: inHand(blade), spine: inHand(spine),
  };
})();
/** The weapon turn whose 'grip' hold puts a rigged hand's fingers along `fingers` and its thumb along `thumb`. */
function gripTurnForHand(fingers: Vector3, thumb: Vector3): OperativeGunRotation {
  // The rig's grip hold turns the hand so that its Y = -f cos t + u sin t and Z = u cos t + f sin t (t = .30), with the
  // fingers along -Y and the thumb along Z; f and u are the weapon's forward and up. Undo that, then read the turn.
  const c = Math.cos(.30), s = Math.sin(.30);
  const fx = fingers.x * c + thumb.x * s, fy = fingers.y * c + thumb.y * s, fz = fingers.z * c + thumb.z * s;
  const ux = -fingers.x * s + thumb.x * c, uy = -fingers.y * s + thumb.y * c, uz = -fingers.z * s + thumb.z * c;
  const yaw = Math.atan2(fx, fz), pitch = -Math.asin(Math.max(-1, Math.min(1, fy)));
  return { pitch, yaw, roll: Math.atan2(uz * Math.sin(yaw) - ux * Math.cos(yaw), uy / Math.cos(pitch)) };
}
const KNIFE_AIM_M = new Matrix();
/** The third-person hand relaxes part way onto its forearm; this lift gives the blade back the rise it loses. */
const KNIFE_TP_LIFT = .18;
/** The hand turns of the first-person knife hold in the third-person aim frame, turned by `pitch` and `yaw`. */
export function knifeAimHold(pitch: number, yaw: number, freeYaw = 0): { right: OperativeGunRotation; left: OperativeGunRotation } {
  Matrix.RotationYawPitchRollToRef(yaw, pitch, 0, KNIFE_AIM_M);
  const right = gripTurnForHand(Vector3.TransformNormal(KNIFE_HOLD.rightFingers, KNIFE_AIM_M), Vector3.TransformNormal(KNIFE_HOLD.rightThumb, KNIFE_AIM_M));
  Matrix.RotationYawPitchRollToRef(freeYaw, pitch, 0, KNIFE_AIM_M);
  const left = gripTurnForHand(Vector3.TransformNormal(KNIFE_HOLD.leftFingers, KNIFE_AIM_M), Vector3.TransformNormal(KNIFE_HOLD.leftThumb, KNIFE_AIM_M));
  return { right, left };
}
const knifeHandX = new Vector3(), knifeHandY = new Vector3(), knifeHandZ = new Vector3();
/** Seats the third-person knife in the drawn right hand exactly as the first-person hand holds it. */
function seatKnifeInHand(hand: Matrix, out: Vector3): void {
  Vector3.TransformNormalFromFloatsToRef(0, 1, 0, hand, knifeHandY).normalize();
  Vector3.TransformNormalFromFloatsToRef(0, 0, 1, hand, knifeHandZ).normalize();
  // The bone may carry a mirror; the first-person hand frame is x = y cross z.
  Vector3.CrossToRef(knifeHandY, knifeHandZ, knifeHandX);
  const along = (v: readonly [number, number, number], ref: Vector3) =>
    ref.set(knifeHandX.x * v[0] + knifeHandY.x * v[1] + knifeHandZ.x * v[2], knifeHandX.y * v[0] + knifeHandY.y * v[1] + knifeHandZ.y * v[2],
      knifeHandX.z * v[0] + knifeHandY.z * v[1] + knifeHandZ.z * v[2]).normalize();
  along(KNIFE_HOLD.blade, knifeAxis);
  along(KNIFE_HOLD.spine, knifeSpine);
  Vector3.CrossToRef(knifeSpine, knifeAxis, knifeSide);
  Vector3.RotationFromAxisToRef(knifeSide, knifeSpine, knifeAxis, out);
}
const UNSTOCKED_TORSO_GAP = .062;
/** How far a gun point (gun frame) at `at` lies behind the torso front, plus clearance gap; set up by `torsoClearance`. */
function torsoDepthBehind(front: NonNullable<RiggedOperativeInstance['torsoFront']>, at: Vector3, y: number, z: number, half: number, gap = TORSO_GAP): number {
  Vector3.TransformCoordinatesFromFloatsToRef(0, y, z, TORSO_ROT, TORSO_P).addInPlace(at);
  Vector3.TransformCoordinatesToRef(TORSO_P, TORSO_INV, TORSO_C);
  const surface = operativeTorsoFrontAt(front, Vector3.Dot(TORSO_C, front.right), Vector3.Dot(TORSO_C, front.up), half);
  return Number.isFinite(surface) ? surface + gap - Vector3.Dot(TORSO_C, front.forward) : 0;
}
/**
 * How far a held weapon must move forward so its rear stays in front of the drawn torso, in the chest joint's frame
 * against the model's baked torso front surface. A shouldered gun tests its rear outline over its own width, so the
 * thick plate beside the shoulder pocket does not push it off; a gun held in front of the vest tests its box. The
 * chest pose is last frame's; the body's position is this frame's.
 */
function torsoClearance(rig: RiggedOperativeInstance, gun: TransformNode, at: Vector3, yaw: number, pitch: number, roll: number, shouldered: boolean): number {
  const front = rig.torsoFront, chest = rig.bones.Chest;
  if (!front || !chest) return 0;
  freshJointWorld(chest).invertToRef(TORSO_INV);
  Matrix.RotationYawPitchRollToRef(yaw, pitch, roll, TORSO_ROT);
  let need = 0;
  if (shouldered) {
    const rear = weaponRearProfile(gun);
    for (let i = 0; i < rear.length; i += 2) need = Math.max(need, torsoDepthBehind(front, at, rear[i + 1], rear[i], .03, TORSO_GAP));
  } else {
    const { min, max } = weaponBounds(gun);
    for (const z of [min.z, min.z * .5, 0]) for (const y of [min.y, max.y]) need = Math.max(need, torsoDepthBehind(front, at, y, z, front.bin, UNSTOCKED_TORSO_GAP));
  }
  return need;
}

const isPistolEquipped = (weapon: LiveEquippedWeapon): boolean =>
  weapon === 'pistol' || weapon === 'usp_s' || weapon === 'glock' || weapon === 'deagle'
  || weapon === 'p250' || weapon === 'fiveseven' || weapon === 'tec9' || weapon === 'cz75';

const isHeavyEquipped = (weapon: LiveEquippedWeapon): boolean =>
  weapon === 'negev' || weapon === 'nova' || weapon === 'mag7';

/**
 * Where a shouldered butt plate rests, from the drawn right upper-arm joint in the chest's own frame: in, up and
 * forward (m). High on the shoulder and cleanly ahead of the vest so rifles stand well off the chest while the
 * support hand still reaches the forend across stand, crouch, yaw, and pitch.
 */
const SHOULDER_POCKET = [-.035, .032, .122] as const;
const POCKET_AT = new Vector3(), POCKET_AXIS = new Vector3();
/** A shouldered long gun's bladed stance: the chest turns this far right of the aim (radians). */
const STANCE_BLADE = .5;

export interface WeaponGripProfile {
  pistol?: boolean;
  /** How the support hand closes on the weapon (default: 'pistol' for handguns, 'support' under a handguard). */
  leftHold?: OperativeHandHold;
  rightOffset: number;
  fwd: number;
  yOffset: number;
  yawOffset: number;
  rightHand: readonly [number, number, number];
  leftHand: readonly [number, number, number];
  magWell?: readonly [number, number, number];
  boltHandle?: readonly [number, number, number];
  /**
   * The centre of the butt plate in the gun's own frame. A gun with one is shouldered on the skinned rig: the butt
   * rests in the drawn right shoulder pocket and the barrel runs along the aim. Measured on the drawn model (tested).
   */
  stock?: readonly [number, number, number];
  /** How far a shouldered gun's stance turns the chest off the aim (radians); a longer reach to the forend needs more. */
  blade?: number;
}

const DEFAULT_GRIP_PROFILE: WeaponGripProfile = {
  rightOffset: .16,
  fwd: .40,
  yOffset: .11,
  yawOffset: 0,
  rightHand: [0, -.02, 0],
  leftHand: [-.025, .04, .02],
};

const RIFLE_T_GRIP: WeaponGripProfile = {
  rightOffset: .065,
  fwd: .23,
  yOffset: .135,
  yawOffset: -.26,
  rightHand: [0, -.058, -.055],
  leftHand: [0, -.010, .185],
  magWell: [0, -.06, .085],
  boltHandle: [.026, .042, .03],
  stock: [0, .002, -.347],
};

const RIFLE_CT_GRIP: WeaponGripProfile = {
  rightOffset: .065,
  fwd: .225,
  yOffset: .135,
  yawOffset: -.26,
  rightHand: [0, -.055, -.055],
  leftHand: [0, -.010, .185],
  magWell: [0, -.07, .07],
  boltHandle: [-.015, .052, -.05],
  stock: [0, .010, -.317],
};

const PISTOL_STANDARD_GRIP: WeaponGripProfile = {
  pistol: true,
  rightOffset: .032,
  fwd: .435,
  yOffset: .160,
  yawOffset: -.04,
  rightHand: [0, -.045, -.025],
  leftHand: [-.020, -.048, -.008],
  magWell: [0, -.06, -.025],
};

export const WEAPON_GRIP_PROFILES: Partial<Record<LiveEquippedWeapon, WeaponGripProfile>> = {
  pistol: PISTOL_STANDARD_GRIP,
  usp_s: PISTOL_STANDARD_GRIP,
  glock: PISTOL_STANDARD_GRIP,
  p250: PISTOL_STANDARD_GRIP,
  fiveseven: PISTOL_STANDARD_GRIP,
  deagle: {
    pistol: true,
    rightOffset: .032,
    fwd: .425,
    yOffset: .165,
    yawOffset: -.04,
    rightHand: [0, -.056, -.030],
    leftHand: [-.020, -.054, -.006],
    magWell: [0, -.07, -.03],
  },
  tec9: {
    pistol: true,
    rightOffset: .040,
    fwd: .385,
    yOffset: .155,
    yawOffset: -.10,
    rightHand: [0, -.050, -.042],
    leftHand: [-.010, -.050, .072],
    leftHold: 'magazine',
    magWell: [0, -.068, .085],
  },
  cz75: {
    pistol: true,
    rightOffset: .040,
    fwd: .375,
    yOffset: .155,
    yawOffset: -.10,
    rightHand: [0, -.048, -.028],
    leftHand: [-.010, -.044, .095],
    leftHold: 'magazine',
    magWell: [0, -.06, -.025],
  },
  smg: {
    rightOffset: .055,
    fwd: .225,
    yOffset: .130,
    yawOffset: -.22,
    rightHand: [0, -.048, -.015],
    leftHand: [0, -.038, .135],
    magWell: [0, -.07, .02],
    stock: [0, .015, -.259],
  },
  mp9: {
    rightOffset: .055,
    fwd: .255,
    yOffset: .140,
    yawOffset: -.22,
    rightHand: [0, -.048, -.015],
    leftHand: [0, -.048, .138],
    leftHold: 'magazine',
    magWell: [0, -.07, -.055],
  },
  mac10: {
    rightOffset: .050,
    fwd: .275,
    yOffset: .140,
    yawOffset: -.20,
    rightHand: [0, -.048, -.020],
    leftHand: [-.015, -.010, .100],
    magWell: [0, -.08, -.057],
  },
  rifle: RIFLE_T_GRIP,
  ak47: RIFLE_T_GRIP,
  m4a1_s: RIFLE_CT_GRIP,
  budget_t: {
    ...RIFLE_T_GRIP,
    rightHand: [0, -.059, -.053],
    leftHand: [0, -.010, .180],
    magWell: [0, -.050, .086],
    boltHandle: [.030, .047, .073],
    stock: [0, -.006, -.349],
  },
  // A bullpup: the magazine behind the grip, the butt straight behind it and the hand on the short fore-end.
  budget_ct: {
    ...RIFLE_CT_GRIP,
    rightHand: [0, -.061, -.050],
    leftHand: [0, -.018, .150],
    magWell: [0, -.070, -.178],
    stock: [0, .001, -.351],
  },
  sniper: {
    rightOffset: .075,
    fwd: .25,
    yOffset: .135,
    yawOffset: -.22,
    rightHand: [0, -.055, -.115],
    leftHand: [0, .012, .085],
    magWell: [0, -.05, .02],
    boltHandle: [.032, .042, -.040],
    stock: [0, .015, -.445],
  },
  scout: {
    rightOffset: .070,
    fwd: .24,
    yOffset: .135,
    yawOffset: -.22,
    rightHand: [0, -.063, -.050],
    leftHand: [0, -.017, .160],
    magWell: [0, -.024, .078],
    boltHandle: [.052, .020, -.031],
    stock: [0, -.017, -.365],
  },
  nova: {
    rightOffset: .065,
    fwd: .20,
    yOffset: .130,
    yawOffset: -.27,
    rightHand: [0, -.050, -.055],
    leftHand: [0, .008, .195],
    magWell: [0, -.025, .05],
    stock: [0, .010, -.377],
    blade: .6,
  },
  mag7: {
    rightOffset: .065,
    fwd: .250,
    yOffset: .140,
    yawOffset: -.25,
    rightHand: [0, -.055, -.075],
    leftHand: [0, .008, .175],
    magWell: [0, -.06, -.075],
  },
  // The support hand closes on the folded bipod legs, ahead of the box of belted rounds.
  negev: {
    rightOffset: .080,
    fwd: .21,
    yOffset: .095,
    yawOffset: -.25,
    rightHand: [0, -.063, -.050],
    leftHand: [0, -.012, .215],
    magWell: [-.012, -.060, .092],
    stock: [0, -.002, -.348],
    blade: .6,
  },
  knife: {
    rightOffset: .17,
    fwd: .36,
    yOffset: .10,
    yawOffset: -.08,
    rightHand: [0, 0, 0],
    leftHand: [-.16, .08, .02],
  },
  bomb: {
    rightOffset: .02,
    fwd: .35,
    yOffset: .085,
    yawOffset: 0,
    rightHand: [.08, -.01, .04],
    leftHand: [-.08, -.01, .04],
    leftHold: 'magazine',
  },
};

const rotateGunAnchorToRoot = (
  anchor: readonly [number, number, number],
  gunRight: number,
  localGunY: number,
  gunFwd: number,
  rx: number,
  ryYawOffset: number,
  rz: number,
): [number, number, number] => {
  const [lx, ly, lz] = anchor;
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ryYawOffset), sy = Math.sin(ryYawOffset);
  const x1 = lx * cz - ly * sz;
  const y1 = lx * sz + ly * cz;
  const y2 = y1 * cx - lz * sx;
  const z2 = y1 * sx + lz * cx;
  return [
    gunRight + x1 * cy + z2 * sy,
    localGunY + y2,
    gunFwd - x1 * sy + z2 * cy,
  ];
};

const solveArmToTarget = (
  shoulderX: number,
  shoulderY: number,
  target: readonly [number, number, number],
  armPivot: TransformNode,
  elbowPivot: TransformNode,
  upperLen = .25,
  lowerLen = .24,
): void => {
  const vx = target[0] - shoulderX;
  const vy = target[1] - shoulderY;
  const vz = target[2];
  const horiz = Math.hypot(vx, vz);
  const ry = horiz > 1e-4 ? Math.atan2(vx, vz) : 0;
  const dist = Math.min(upperLen + lowerLen - .002, Math.max(Math.abs(upperLen - lowerLen) + .003, Math.hypot(horiz, vy)));
  const alpha = Math.atan2(horiz, -vy);
  const cosS = Math.max(-1, Math.min(1, (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist)));
  const cosE = Math.max(-1, Math.min(1, (upperLen * upperLen + lowerLen * lowerLen - dist * dist) / (2 * upperLen * lowerLen)));
  armPivot.rotation.set(-(alpha - Math.acos(cosS)), ry, 0);
  elbowPivot.rotation.set(-(Math.PI - Math.acos(cosE)), 0, 0);
};

/** Articulated CT/T 3D operative animation covering reloads, throw styles, bolt/pump cycles, defusal, landing compression, hit flinch, weapon stances, and stride. */
/** Show a carried grenade only while one is in the inventory beyond the one already in hand. */
export function updateOperativeUtilityCarry(rig: OperativeView, player: Pick<LivePlayer, 'hp' | 'equipped' | 'smoke' | 'flash' | 'he' | 'incendiary' | 'utilityPrep'>): void {
  for (const carried of rig.utilityCarry ?? []) {
    const inHand = player.equipped === carried.kind || player.utilityPrep?.kind === carried.kind ? 1 : 0;
    const show = player.hp > 0 && (player[carried.kind] ?? 0) - inHand > 0;
    if (carried.mesh.isEnabled(false) !== show) carried.mesh.setEnabled(show);
  }
}

export function applyOperativeAnimation(view: ActorView, player: LivePlayer, currentTime: number, elapsed: number, releaseAt?: number, shots?: readonly FiringShot[]): void {
  updateOperativeUtilityCarry(view.operative, player);
  if (player.hp <= 0) return;
  const rig=view.operative;
  const memory=rig.poseMemory??(rig.poseMemory={nodes:[rig.spine,rig.headPivot,rig.leftArmPivot,rig.rightArmPivot,rig.leftElbowPivot,rig.rightElbowPivot,rig.leftLegPivot,rig.rightLegPivot,rig.leftKneePivot,rig.rightKneePivot],rotations:new Float32Array(30),initialized:false});
  const prevTwist = rig.torsoTwist ?? 0;
  for(let i=0;i<memory.nodes.length;i++){
    const r=memory.nodes[i].rotation;
    // Save upper-body rotations in the aim-yaw frame so poseMemory smooths action changes without lagging torso twist.
    memory.rotations[i*3]=r.x;
    memory.rotations[i*3+1]=i<4?r.y-prevTwist:r.y;
    memory.rotations[i*3+2]=r.z;
  }
  const sampleDt = Math.max(.001, Math.min(.1, elapsed));
  const defusing = player.channel > 0 && !player.attacking;
  const planting = player.equipped === 'bomb' && player.channel > 0;
  const targetCrouch = defusing ? .92 : player.crouch ? 1 : 0;
  const blend = 1 - Math.exp(-sampleDt * 13);
  view.operative.crouchPose = mix(view.operative.crouchPose, targetCrouch, blend);
  const crouchPose = view.operative.crouchPose;

  const jumpY = player.jumpY ?? 0;
  const groundY = player.groundY ?? jumpY;
  // jumpY is world elevation, including floors, stairs and platforms.
  const airborne = Boolean(player.jump || jumpY - groundY > .08);
  const wasAirborne = view.operative.wasAirborne ?? false;
  const previousY = view.operative.prevJumpY ?? jumpY;
  const derivedVel = (jumpY - previousY) / sampleDt;
  // A held velocity sample can be zero while interpolated feet are still descending.
  const falling = wasAirborne && airborne && derivedVel < 0;
  const airVel = falling && player.jumpVy === 0 ? derivedVel : player.jumpVy ?? derivedVel;
  const descent = rig.lastAirVel ?? 0;
  const impact = operativeLandingSpeed(wasAirborne, airborne, jumpY - groundY, descent, airVel);
  if (impact > 0) {
    rig.impactAt = currentTime;
    rig.impactStrength = Math.min(1, impact / 4.4) * (airborne ? .62 : 1);
  }
  if (airborne && (!wasAirborne || impact > 0)) {
    // Pick up the foot leaving stance, then change lead on each immediate rebound.
    const phase = rig.rigged?.feet.phase ?? rig.stridePhase / (2 * Math.PI);
    rig.jumpLead = wasAirborne ? (rig.jumpLead === 1 ? -1 : 1) : Math.cos(phase * 2 * Math.PI) >= 0 ? 1 : -1;
  }
  rig.lastAirVel = airborne ? Math.min(0, impact > 0 ? 0 : descent, airVel) : 0;
  // Knee compression builds after contact and eases back out on the display clock.
  const impactAge = currentTime - (rig.impactAt ?? -1);
  const compression = (impactAge + .016) / .052;
  const landSquash = impactAge >= 0 && impactAge < .5
    ? (rig.impactStrength ?? 0) * compression * Math.exp(1 - compression) : 0;
  rig.landSquash = landSquash;
  // The upper body's crouch: in the air the rig plays its jump pose (legs tucked, torso at standing height), so the
  // gun, hands and torso anchors follow that pose instead of the ground crouch, blended like the rig's clips.
  const torsoCrouch = view.operative.torsoCrouch = mix(view.operative.torsoCrouch ?? crouchPose, airborne ? 0 : crouchPose, 1 - Math.exp(-sampleDt * 14));
  view.operative.wasAirborne = airborne;
  view.operative.prevJumpY = jumpY;

  let idSeed = 0;
  for (let i = 0; i < player.id.length; i++) idSeed = (idSeed * 31 + player.id.charCodeAt(i)) & 0xff;

  if (view.operative.lastHp !== undefined && player.hp < view.operative.lastHp) {
    const dmg = view.operative.lastHp - player.hp;
    view.operative.flinch = Math.min(1, (view.operative.flinch ?? 0) + Math.min(1, dmg / 35));
    // Alternate/vary flinch shoulder roll organically per hit without mutating simulation state.
    const nextSign = view.operative.flinchDir ? -view.operative.flinchDir : (((idSeed + Math.round(dmg)) & 1) ? 1 : -1);
    view.operative.flinchDir = nextSign;
  }
  view.operative.lastHp = player.hp;
  view.operative.flinch = (view.operative.flinch ?? 0) * Math.exp(-sampleDt * 14);
  const flinch = view.operative.flinch;
  const flinchDir = view.operative.flinchDir ?? 1;

  const activeThrowStyle = player.utilityPrep?.throwStyle ?? player.throwStyle;
  const isUnderhand = activeThrowStyle === 'underhand';
  const isMediumThrow = activeThrowStyle === 'medium';
  const isJumpThrow = activeThrowStyle === 'jump' || activeThrowStyle === 'crouch-jump' || activeThrowStyle === 'walk-jump' || activeThrowStyle === 'run-jump';
  // Only a grenade in hand is thrown. An item handoff also stamps the throw clock, with no kind and a gun still held,
  // and must not swing that gun through a grenade toss (first person already requires the kind in hand).
  const throwMotion = !player.utilityPrep && player.throwKind !== undefined && player.throwKind === player.equipped
    ? utilityThrowMotion(currentTime, player.throwAt, player.throwKind, releaseAt)
    : undefined;
  if (throwMotion?.released && player.throwKind === player.equipped) view.gunNode?.setEnabled(false);
  const throwPhase = throwMotion?.phase;
  const throwLift = throwPhase === undefined ? 0 : throwPhase < .3 ? ease01(throwPhase / .3) : 1 - ease01((throwPhase - .3) / .7);
  const throwRelease = throwPhase === undefined || throwPhase < .3 ? 0 : 1 - ease01((throwPhase - .3) / .2);
  const throwFollow = throwPhase === undefined || throwPhase < .3 ? 0 : ease01(Math.min(1, (throwPhase - .3) / .35)) * (1 - ease01(Math.max(0, (throwPhase - .65) / .35)));
  const isThrowing = throwPhase !== undefined;
  const prepPhase = player.utilityPrep?.phase;
  const inUtilityPrep = Boolean(prepPhase);
  rig.utilityPinAt = prepPhase === 'pin' ? rig.utilityPinAt ?? currentTime : undefined;
  const { pullRing, ringHome } = (view.gunNode?.metadata as WeaponViewMetadata | undefined) ?? {};
  const pinPull = pullRing ? utilityPinPull(player, currentTime, rig.utilityPinAt ?? currentTime) : undefined;

  const weaponStats = LIVE_WEAPONS[player.weapon];
  const isReloading = player.reload > 0;
  const isTubeShotgun = player.weapon === 'nova';
  const reloadProgress = isReloading ? 1 - Math.max(0, Math.min(1, player.reload / (player.reloadDuration || weaponStats.reload))) : 0;
  const reloadWeight = isReloading ? Math.sin(reloadProgress * Math.PI) : 0;
  const shellCycle = isReloading && isTubeShotgun && reloadProgress >= .10 && reloadProgress < .80
    ? ((reloadProgress - .10) / .70) * 3
    : 0;
  const shellFrac = shellCycle > 0 ? shellCycle - Math.floor(shellCycle) : 0;
  const stripPhase = isReloading && !isTubeShotgun && reloadProgress < .22 ? Math.sin((reloadProgress / .22) * Math.PI) : 0;
  const pouchReach = isReloading && !isTubeShotgun && reloadProgress >= .18 && reloadProgress < .54 ? Math.sin(((reloadProgress - .18) / .36) * Math.PI) : 0;
  const insertPhase = isReloading && !isTubeShotgun
    ? ease01((reloadProgress - .54) / .24) * (1 - ease01((reloadProgress - .78) / .22))
    : 0;
  const magSlap = isReloading && !isTubeShotgun && reloadProgress >= .70 && reloadProgress < .80 ? Math.sin(((reloadProgress - .70) / .10) * Math.PI) : 0;
  const rackPhase = isReloading && reloadProgress >= .78 ? Math.sin(((reloadProgress - .78) / .22) * Math.PI) : 0;

  const sinceShot = currentTime - player.lastShot;
  const tpKick = Object.hasOwn(LIVE_WEAPONS, player.equipped) ? liveViewmodelKick(player.equipped) : undefined;
  const hasRecentShot = sinceShot >= 0 && sinceShot < .28;
  const firingPose = tpKick && player.weaponReady <= 0 ? liveFiringPose(player, currentTime, tpKick, shots) : undefined;
  const recoilImpulse = firingPose?.forward ?? 0;
  const lateralRecoil = firingPose?.lateral ?? 0;
  const shotKick = recoilImpulse * (tpKick ? tpKick.pitch * 12 : .8);

  const isBoltWeapon = player.equipped === 'sniper' || player.equipped === 'scout';
  const boltFromShot = isBoltWeapon && sinceShot >= .16 && sinceShot < .92 ? Math.sin(((sinceShot - .16) / .76) * Math.PI) : 0;
  const boltCycling = !isReloading && !inUtilityPrep && !isThrowing ? (player.scopeState === 'cycling' ? Math.max(.65, boltFromShot) : boltFromShot) : 0;

  const isPumpWeapon = player.equipped === 'nova' || player.equipped === 'mag7';
  const shotgunPump = !isReloading && !inUtilityPrep && !isThrowing && isPumpWeapon && sinceShot >= .14 && sinceShot < .62 ? Math.sin(((sinceShot - .14) / .48) * Math.PI) : 0;

  const scopedAds = !isReloading && !inUtilityPrep && !isThrowing && !boltCycling && (player.scopeState === 'scoped' || player.scopeState === 'raising')
    ? Math.max(0,Math.min(1,player.scopeLevel??(player.scopeState === 'scoped' ? 1 : .6)))
    : 0;
  const isBlinded = player.blinded > .15 && !defusing && !planting && !isReloading && !inUtilityPrep && !isThrowing;
  const blindBlend = isBlinded ? Math.min(1, (player.blinded - .15) / .5) : 0;
  const lowCarry = rig.lowCarry = mix(rig.lowCarry ?? 0, blindBlend, 1 - Math.exp(-sampleDt * 12));
  const sinceRadio = player.radioAt === undefined ? -1 : currentTime - player.radioAt;
  const isRadioCalling = Boolean(player.radioMessage) && sinceRadio >= 0 && sinceRadio < 1.15 && (player.stance === 'run' || player.stance === 'walk') && !isReloading && !inUtilityPrep && !isThrowing && !defusing && !planting && !isBlinded && !boltCycling && player.weaponReady <= 0 && !hasRecentShot;

  const pistolGrip = isPistolEquipped(player.equipped);
  const heavyGrip = isHeavyEquipped(player.equipped);

  const totalPitch = (player.pitch ?? 0) + (player.recoilPitch ?? 0);
  const pitchArm = -totalPitch * .65;

  // Footfall phase follows actual travel distance; upper body and weapon remain CS2-steady while walking.
  // A respawn/teleport (or a skipped frame across a round reset) is not a stride.
  const rawDx = view.operative.hasMotion ? player.x - view.operative.lastX : 0;
  const rawDz = view.operative.hasMotion ? player.z - view.operative.lastZ : 0;
  const teleported = Math.hypot(rawDx, rawDz) > 1.5;
  const dx = teleported ? 0 : rawDx, dz = teleported ? 0 : rawDz;
  const hadMotion = view.operative.hasMotion;
  view.operative.lastX = player.x;
  view.operative.lastZ = player.z;
  view.operative.hasMotion = true;
  const onStairs = !!view.stairsAt?.(player);
  const stairY = rig.stairY;
  const drawY = !airborne && !teleported && hadMotion && (onStairs || stairY !== undefined)
    ? jumpY + Math.max(-.18, Math.min(.18, (stairY ?? previousY) - jumpY)) * Math.exp(-sampleDt * 17)
    : jumpY;
  rig.stairY = !airborne && (onStairs || Math.abs(drawY - jumpY) > .002) ? drawY : undefined;
  if (rig.stairY !== undefined || stairY !== undefined) rig.root.position.y = drawY;

  // CS2-style upper/lower body separation: pelvis/legs face feetYaw while upper body & weapon stay on player.yaw.
  const lowerState = rig.lowerBody ?? (rig.lowerBody = { initialized: false, feetYaw: player.yaw, turnStepPhase: 0, turnStepDir: 0, turnStepWeight: 0 });
  const lowerBody = stepOperativeLowerBody(lowerState, player.yaw, dx, dz, player.speed, airborne, crouchPose, sampleDt, teleported || !hadMotion);
  const feetYaw = lowerBody.feetYaw;
  const twist = lowerBody.torsoTwist;
  rig.feetYaw = feetYaw;
  rig.torsoTwist = twist;
  rig.root.rotation.y = feetYaw;

  // Display-only acceleration inertia (sprint takeoff, counter-strafe stops, reversal weight shift) & stair slope grade.
  const inertiaState = rig.inertia ?? (rig.inertia = { initialized: false, velFastX: 0, velFastZ: 0, velSlowX: 0, velSlowZ: 0, lastGroundY: groundY, slopeGrade: 0 });
  const inertia = stepOperativeVelocityInertia(inertiaState, player.yaw, dx, dz, groundY, airborne, sampleDt, teleported || !hadMotion);

  // Project grounded travel into the pelvis/feetYaw frame so diagonal running strides forward along turned hips.
  const forward = Math.sin(feetYaw) * dx + Math.cos(feetYaw) * dz;
  const lateral = Math.cos(feetYaw) * dx - Math.sin(feetYaw) * dz;
  const aimForward = Math.sin(player.yaw) * dx + Math.cos(player.yaw) * dz;
  const aimLateral = Math.cos(player.yaw) * dx - Math.sin(player.yaw) * dz;
  const travel = Math.hypot(dx, dz), strideSpeed = mix(2.8, 1.8, crouchPose);
  const motion = rig.locomotion ?? (rig.locomotion = { forward: 1, lateral: 0, amount: 0, run: 0 });
  const motionBlend = 1 - Math.exp(-sampleDt * 14);
  if (travel > 1e-6 && !airborne) {
    motion.forward = mix(motion.forward, forward / travel, motionBlend);
    motion.lateral = mix(motion.lateral, lateral / travel, motionBlend);
    // Always advance the clock. Blend direction into the pose instead of reversing phase as yaw changes.
    rig.stridePhase += travel * mix(4.4, 3.5, crouchPose);
  }
  motion.amount = mix(motion.amount, airborne ? 0 : Math.min(1, player.speed / strideSpeed), motionBlend);
  motion.run = mix(motion.run, ease01((player.speed - 1.7) / 2.1) * (1 - crouchPose), motionBlend);
  const walkAmount = motion.amount;
  const cycle = Math.sin(view.operative.stridePhase) * walkAmount * (1 - crouchPose * .45);
  const lateralStep = motion.lateral * walkAmount;
  const aimLatNorm = travel > 1e-6 && !airborne ? aimLateral / travel : motion.lateral;
  const aimFwdNorm = travel > 1e-6 && !airborne ? aimForward / travel : motion.forward;
  const forwardDir = Math.max(-.4, Math.min(1, aimFwdNorm * 1.5));
  const crouchLeanScale = (1 - crouchPose * .65) * (1 - scopedAds * .9);
  const sprintLean = walkAmount * .045 * forwardDir * crouchLeanScale;
  const accelPitchLean = inertia.accelFwd * .075 * (1 - crouchPose * .5) * (1 - scopedAds * .85);
  const accelRollLean = -inertia.accelLat * .058 * (1 - crouchPose * .45) * (1 - scopedAds * .8);
  const slopeLean = inertia.slopeGrade * .08 * walkAmount * (1 - crouchPose * .5);
  const runAmount = motion.run;
  const gait = operativeGaitPose(view.operative.stridePhase, walkAmount, runAmount, crouchPose, lateralStep, motion.forward, inertia.slopeGrade);

  const breathePhase = currentTime * 1.9 + idSeed * .19;
  const breathe = player.speed <= .12 && !airborne ? Math.sin(breathePhase) : 0;
  const breatheCos = player.speed <= .12 && !airborne ? Math.cos(breathePhase) : 0;

  const underhandDip = isUnderhand && (prepPhase === 'pin' || prepPhase === 'ready' || isThrowing)
    ? .05 * (prepPhase ? 1 : throwLift)
    : 0;
  const shoulderX = SHOULDER_X;
  // Subtle heel-strike pelvis weight absorption stays on pelvis/legs only (arms/weapon stay CS2-steady).
  const spineHeight = 1.05 - .35 * torsoCrouch - .065 * landSquash - underhandDip + gait.pelvisBob;
  const shoulderY = 1.29 - .35 * torsoCrouch - .065 * landSquash - underhandDip;
  const combatStanceYaw = !inUtilityPrep && !isThrowing && player.equipped !== 'knife' && player.equipped !== 'bomb'
    ? (scopedAds > 0 ? .16 + scopedAds * .08 : pistolGrip ? .06 : .14)
    : 0;

  view.operative.spine.position.y = spineHeight;
  view.operative.spine.rotation.x = .16 * torsoCrouch + sprintLean + accelPitchLean + slopeLean + .14 * landSquash + .04 * reloadWeight + pouchReach * .08 - shotKick * .06 - flinch * .09 + scopedAds * .04 + breathe * .004;
  view.operative.spine.rotation.y = combatStanceYaw - pouchReach * .15 + flinch * .055 * flinchDir;
  // Hips/torso shift over the stance leg and absorb counter-strafe/flinch weight; weapon and head stay level.
  view.operative.spine.rotation.z = -aimLatNorm * walkAmount * .028 + accelRollLean + boltCycling * .07 + flinch * .075 * flinchDir + gait.pelvisRoll;

  view.operative.headPivot.rotation.x = -.06 * torsoCrouch - totalPitch * .72 + .06 * landSquash + (pouchReach + insertPhase * .4) * .20 + scopedAds * .11 - flinch * .07 + rackPhase * .06 - accelPitchLean * .35;
  view.operative.headPivot.rotation.y = isBlinded ? -.24 * blindBlend : flinch * .045 * flinchDir;
  view.operative.headPivot.rotation.z = aimLatNorm * walkAmount * .018 - accelRollLean * .3 - scopedAds * (isBoltWeapon ? .18 : .14) + boltCycling * .06 + flinch * .045 * flinchDir;

  view.operative.leftArmPivot.position.y = shoulderY;
  view.operative.rightArmPivot.position.y = shoulderY;
  view.operative.leftLegPivot.position.y = .74 - .24 * crouchPose - .03 * landSquash + gait.pelvisBob * .8;
  view.operative.rightLegPivot.position.y = .74 - .24 * crouchPose - .03 * landSquash + gait.pelvisBob * .8;
  view.operative.leftKneePivot.position.y = -.36 + .06 * crouchPose;
  view.operative.rightKneePivot.position.y = -.36 + .06 * crouchPose;

  // Solve third-person weapon pose first so two-handed IK locks hands directly onto weapon sockets.
  const rightX = Math.cos(player.yaw), rightZ = -Math.sin(player.yaw);
  const forwardX = Math.sin(player.yaw), forwardZ = Math.cos(player.yaw);
  const underhandGunDrop = isUnderhand && (inUtilityPrep || isThrowing)
    ? (inUtilityPrep ? (prepPhase === 'equip' ? .14 : .26) : mix(.26, .04, throwFollow))
    : 0;
  const overhandGunLift = !isUnderhand && !isMediumThrow && ((prepPhase === 'pin' || prepPhase === 'ready') || (isThrowing && throwLift > 0))
    ? (prepPhase ? .18 : .16 * throwLift - .10 * throwFollow)
    : 0;
  const profile = WEAPON_GRIP_PROFILES[player.equipped] ?? DEFAULT_GRIP_PROFILE;
  const pitchRad = operativeDrawPose(player.weaponReady, player.equipped, false).progress ** .5 * .45 + reloadWeight * .32 + pouchReach * .08 - magSlap * .12 - totalPitch * .85 - (tpKick ? (firingPose?.lift ?? 0) * tpKick.pitch * 1.9 : shotKick * (pistolGrip ? .22 : .14)) - rackPhase * .14;

  // In the air the rig draws its jump pose, which carries the shoulders higher above the root than standing: the
  // gun (and with it the hands, solved onto its grips) follows the drawn shoulder, measured on this rig.
  let shoulderLift = 0;
  const shoulderJoint = view.operative.rigged?.bones.RightUpperArm;
  if (shoulderJoint) {
    const above = freshJointWorld(shoulderJoint).m[13] - view.operative.root.position.y;
    if (!airborne && torsoCrouch < .1) view.operative.standShoulderY = mix(view.operative.standShoulderY ?? above, above, 1 - Math.exp(-sampleDt * 4));
    const lift = airborne && view.operative.standShoulderY !== undefined ? above - view.operative.standShoulderY : 0;
    shoulderLift = view.operative.airShoulderLift = mix(view.operative.airShoulderLift ?? 0, lift, 1 - Math.exp(-sampleDt * 20));
  }
  let gunRight = profile.rightOffset;
  let gunFwd = profile.fwd;
  let localGunY = (1.05 - .35 * torsoCrouch) - .065 * landSquash + profile.yOffset + shoulderLift;
  let gunYawOffset = profile.yawOffset;
  let gunRotX = pitchRad;
  let gunRotZ = 0;
  let knifeFreeHand: OperativeGunRotation | undefined;
  let longGunHold = false;

  if (planting) {
    const plant = Math.min(1, player.channel / 3.2);
    gunRight = 0;
    gunFwd = .35;
    localGunY = .5 - plant * .15;
    gunYawOffset = 0;
    gunRotX = .5;
    if (view.operative.rigged) {
      // Set down between the knees, keypad up toward the planter.
      gunFwd = .46;
      localGunY = .40 - plant * .12;
      gunYawOffset = Math.PI;
      gunRotX = -.92;
    }
  } else if (defusing) {
    gunRight = .28;
    gunFwd = .12;
    localGunY = .45;
    gunYawOffset = 0;
    gunRotX = .68;
    gunRotZ = .42;
    if (view.operative.rigged) {
      // Both hands are on the device: handguns go to the thigh, long guns hang across the back, muzzle down.
      gunRight = profile.pistol ? .225 : .04;
      gunFwd = profile.pistol ? .10 : -.13;
      localGunY = profile.pistol ? .52 : .84;
      gunYawOffset = profile.pistol ? 0 : Math.PI - .34;
      gunRotX = profile.pistol ? .9 : .86;
      gunRotZ = profile.pistol ? 0 : Math.PI / 2;
    }
  } else if (inUtilityPrep || isThrowing) {
    gunRight = .2 + (overhandGunLift > .08 ? .07 : 0);
    gunFwd = .41 - (overhandGunLift > .08 ? .08 : 0);
    localGunY = (1.07 - .36 * torsoCrouch) - .065 * landSquash - underhandGunDrop + overhandGunLift + shoulderLift;
    gunYawOffset = 0;
    gunRotX = operativeDrawPose(player.weaponReady, player.equipped, false).progress ** .5 * .5 - totalPitch * .85 - shotKick * .16;
  } else {
    const fwdKick = -(tpKick ? recoilImpulse * tpKick.push * 1.15 : shotKick * .045) - rackPhase * .06 - shotgunPump * .04;
    const pitchLift = -Math.sin(-totalPitch * .85) * (profile.pistol ? .20 : .14);
    const pitchFwdAdj = -(1 - Math.cos(-totalPitch * .85)) * .07;
    // Equip: the weapon comes up from a canted low-ready (long guns) or from the hip holster (pistols).
    const draw = operativeDrawPose(player.weaponReady, player.equipped, !!profile.pistol);
    const swayDamp = 1 - scopedAds * .78;
    const holdBreatheX = breathe * .007 * swayDamp;
    const holdBreatheZ = breatheCos * .005 * swayDamp;
    const holdBreatheY = breathe * .0022 * swayDamp;
    // Stride-coupled micro-roll only (never bounces gun height vertically while walking).
    const strideRoll = Math.sin(view.operative.stridePhase) * .008 * walkAmount * (1 - crouchPose * .5) * swayDamp;
    const crouchBrace = view.operative.rigged && Object.hasOwn(LIVE_WEAPONS, player.equipped) ? torsoCrouch : 0;
    gunRight = profile.rightOffset + crouchBrace * (profile.pistol ? -.008 : -.014) + scopedAds * (profile.pistol ? 0 : -.025) + draw.out;
    // A gun without a stock is carried further out in a crouch; a stocked one is shouldered below.
    const crouchCarry = view.operative.rigged && !profile.pistol && player.equipped !== 'knife' && player.equipped !== 'bomb' ? .062 * torsoCrouch : 0;
    gunFwd = profile.fwd + crouchCarry + fwdKick + pitchFwdAdj - draw.back;
    longGunHold = !!view.operative.rigged && !profile.pistol && player.equipped !== 'knife' && player.equipped !== 'bomb';
    localGunY = (1.05 - .35 * torsoCrouch) - .065 * landSquash + profile.yOffset + shoulderLift + pitchLift - reloadWeight * .09 + magSlap * .02 - (heavyGrip ? .02 : 0) - draw.drop + holdBreatheY + crouchBrace * .012;
    gunYawOffset = profile.yawOffset + draw.yaw;
    gunRotX += draw.tilt + holdBreatheX;
    gunRotZ = player.equipped === 'knife'
      ? Math.sin(Math.min(1, Math.max(0, (currentTime - player.lastSwing) / liveKnifeSlashSeconds())) * Math.PI)
      : reloadWeight * .34 + pouchReach * .16 - magSlap * .18 + rackPhase * .08 + boltCycling * .38 + draw.cant + (tpKick ? lateralRecoil * tpKick.roll * .65 : 0) + holdBreatheZ + strideRoll;
    if (player.equipped === 'knife') {
      // The first-person hold at chest height: the fist forward on the right, the blade pointing forward and left, and
      // the open free hand raised on the left. The slash sweeps the blade across and extends the arm.
      const slash = gunRotZ;
      const ready = 1 - ease01(draw.progress);
      localGunY += ready * (.14 + .03 * slash);
      gunFwd += ready * (.04 + .16 * torsoCrouch + .125 * slash);
      gunRight -= ready * (-.07 + .13 * slash);
      const hold = knifeAimHold(gunRotX - KNIFE_TP_LIFT - ready * .20 * slash, gunYawOffset - profile.yawOffset - ready * .55 * slash);
      ({ pitch: gunRotX, yaw: gunYawOffset, roll: gunRotZ } = hold.right);
      knifeFreeHand = hold.left;
    }
    if (player.equipped === 'knife' && !airborne) {
      // Move the carried prop first. Both the hand target and the visible prop follow it.
      const phase = (rig.rigged?.feet.phase ?? rig.stridePhase / (Math.PI * 2)) * Math.PI * 2;
      const carry = runAmount * walkAmount * (1 - torsoCrouch) * (1 - Math.min(1, player.weaponReady * 4))
        * ease01((currentTime - player.lastSwing - liveKnifeSlashSeconds()) / .18);
      const armSwing = Math.cos(phase) * carry;
      gunFwd += .041 * armSwing;
      localGunY -= .040 * carry + .023 * armSwing;
      gunRight += .019 * carry;
      gunRotX += .085 * armSwing;
      gunRotZ -= .095 * carry;
    }
    const stock = longGunHold ? profile.stock : undefined;
    const rigged = view.operative.rigged;
    if (stock && shoulderJoint && rigged) {
      // Shouldered: the butt plate rests in the drawn right shoulder pocket and the barrel runs along the aim,
      // pivoting at the butt. Blinded, the shooter drops into a low carry: the butt leaves the shoulder and the
      // muzzle falls while the support hand covers the eyes. Drawn joints are last frame's pose, this frame's body.
      POCKET_AT.copyFromFloats(0, 0, 0);
      const front = rigged.torsoFront;
      if (front) {
        const chest = freshJointWorld(rigged.bones.Chest);
        for (let k = 0; k < 3; k++) {
          Vector3.TransformNormalToRef(k === 0 ? front.right : k === 1 ? front.up : front.forward, chest, POCKET_AXIS);
          POCKET_AT.addInPlace(POCKET_AXIS.normalize().scaleInPlace(SHOULDER_POCKET[k]));
        }
      }
      const m = freshJointWorld(shoulderJoint).m, ox = m[12] + POCKET_AT.x - player.x, oz = m[14] + POCKET_AT.z - player.z;
      gunYawOffset = draw.yaw + .12 * lowCarry;
      gunRotX += -totalPitch * .15 + .62 * lowCarry;
      [gunRight, localGunY, gunFwd] = rotateGunAnchorToRoot(
        [-stock[0], -stock[1], -stock[2]],
        ox * rightX + oz * rightZ + draw.out + .02 * lowCarry,
        m[13] + POCKET_AT.y - drawY - draw.drop - reloadWeight * .04 + magSlap * .015 + holdBreatheY - .15 * lowCarry,
        ox * forwardX + oz * forwardZ + fwdKick * .6 - draw.back + .05 * lowCarry,
        gunRotX, gunYawOffset, gunRotZ,
      );
    }
  }

  const bladeGoal = longGunHold && profile.stock ? (profile.blade ?? STANCE_BLADE) * (1 - lowCarry) : 0;
  const stanceBlade = rig.stanceBlade = mix(rig.stanceBlade ?? bladeGoal, bladeGoal, 1 - Math.exp(-sampleDt * 8));
  const gunY = localGunY + drawY;
  // A long gun is held in front of the body it is drawn against: the stock rests against the shoulder and the
  // receiver in front of the vest, never inside them. The hands follow, since they are solved onto the grips.
  if (longGunHold && view.gunNode && view.operative.rigged) {
    const gunYaw = player.yaw + gunYawOffset + (player.recoilYaw ?? 0) * .35;
    const at = new Vector3(player.x + forwardX * gunFwd + rightX * gunRight, gunY, player.z + forwardZ * gunFwd + rightZ * gunRight);
    gunFwd += torsoClearance(view.operative.rigged, view.gunNode, at, gunYaw, gunRotX, gunRotZ, profile.stock !== undefined);
  }
  if (view.gunNode) {
    view.gunNode.position.set(player.x + forwardX * gunFwd + rightX * gunRight, gunY, player.z + forwardZ * gunFwd + rightZ * gunRight);
    view.gunNode.rotation.y = player.yaw + gunYawOffset + (player.recoilYaw ?? 0) * .35 + (tpKick ? lateralRecoil * tpKick.yawKick * .6 : 0);
    view.gunNode.rotation.x = gunRotX;
    view.gunNode.rotation.z = gunRotZ;
    if (tpKick) applyWeaponRecoilMechanics(view.gunNode, tpKick, sinceShot, player.ammo === 0 && (player.reload <= 0 || reloadProgress < .8));
    if (pullRing && ringHome) poseUtilityRing(pullRing, ringHome, pinPull, isThrowing);
  }

  // Upper-body animation state machine with 2-bone weapon-socket IK
  const rightGripTarget = rotateGunAnchorToRoot(profile.rightHand, gunRight, localGunY, gunFwd, gunRotX, gunYawOffset, gunRotZ);
  const leftGripAnchor: readonly [number, number, number] = isPumpWeapon && shotgunPump > 0
    ? [profile.leftHand[0], profile.leftHand[1], profile.leftHand[2] - shotgunPump * .055]
    : profile.leftHand;
  const leftGripTarget = rotateGunAnchorToRoot(leftGripAnchor, gunRight, localGunY, gunFwd, gunRotX, gunYawOffset, gunRotZ);
  // The skinned rig holds the weapon exactly as drawn, including the recoil yaw.
  const gunYawDrawn = gunYawOffset + (player.recoilYaw ?? 0) * .35 + (tpKick ? lateralRecoil * tpKick.yawKick * .6 : 0);
  const onDrawnGun = (anchor: readonly [number, number, number]) => rotateGunAnchorToRoot(anchor, gunRight, localGunY, gunFwd, gunRotX, gunYawDrawn, gunRotZ);
  let rigRightTarget: readonly [number, number, number] = onDrawnGun(profile.rightHand);
  let rigLeftTarget: readonly [number, number, number] = onDrawnGun(leftGripAnchor);
  let rigLeftHold: OperativeHandHold = profile.leftHold ?? (profile.pistol ? 'pistol' : 'support');
  let leftMagazineGrip = 0;
  let rigRightHold: OperativeHandHold = 'grip';
  const rigHandDrop = -.37 * torsoCrouch;
  // Fresh magazines come from the chest pouches, which lean forward with a crouched torso.
  const rigPouch: readonly [number, number, number] = [-.075, 1.12 - .33 * torsoCrouch, .215 + .15 * torsoCrouch];

  if (planting) {
    const plant = Math.min(1, player.channel / 3.2), tap = Math.sin(plant * 22) * .04;
    rigRightTarget = onDrawnGun([-.03, .075, .20 + Math.abs(tap) * .9]);
    rigLeftTarget = onDrawnGun([.17, .05, .12]);
    rigLeftHold = 'free';
    rigRightHold = 'free';
    view.operative.spine.rotation.x = .24 + plant * .18;
    view.operative.headPivot.rotation.x = .35;
    view.operative.leftArmPivot.rotation.set(-1.05 + tap, .25, 0);
    view.operative.rightArmPivot.rotation.set(-1.1 - tap, -.22, 0);
    view.operative.leftElbowPivot.rotation.x = -.7;
    view.operative.rightElbowPivot.rotation.x = -.75;
  } else if (defusing) {
    const cutOsc = Math.sin(currentTime * 11);
    rigRightTarget = [.085 + cutOsc * .006, .40 + cutOsc * .012, .50];
    rigLeftTarget = [-.085, .385, .51];
    rigLeftHold = 'free';
    rigRightHold = 'free';
    view.operative.spine.rotation.x = .44;
    view.operative.spine.rotation.y = .08;
    view.operative.headPivot.rotation.x = .48;
    view.operative.leftArmPivot.rotation.set(-1.12 + cutOsc * .08, .32, -.08);
    view.operative.rightArmPivot.rotation.set(-1.08 - cutOsc * .12, -.30, .08);
    view.operative.leftElbowPivot.rotation.x = -.92 + cutOsc * .16;
    view.operative.rightElbowPivot.rotation.x = -.96 - cutOsc * .22;
  } else if (inUtilityPrep) {
    if (prepPhase === 'equip') {
      view.operative.spine.rotation.y += .10;
      view.operative.rightArmPivot.rotation.set(-.58 + pitchArm * .3, -.32, .12);
      view.operative.rightElbowPivot.rotation.x = -1.18;
      view.operative.leftArmPivot.rotation.set(-.64 + pitchArm * .3, .45, -.10);
      view.operative.leftElbowPivot.rotation.x = -1.10;
    } else if (isUnderhand) {
      view.operative.spine.rotation.x += .16;
      view.operative.spine.rotation.y += .18;
      view.operative.rightArmPivot.rotation.set(.36 + pitchArm * .35, -.14, .14);
      view.operative.rightElbowPivot.rotation.x = -.45;
      view.operative.leftArmPivot.rotation.set(-.52 + pitchArm * .35, .36, -.08);
      view.operative.leftElbowPivot.rotation.x = -.95;
    } else if (isMediumThrow) {
      view.operative.spine.rotation.y += .22;
      view.operative.rightArmPivot.rotation.set(-.38 + pitchArm * .45, -.32, .28);
      view.operative.rightElbowPivot.rotation.x = -.88;
      view.operative.leftArmPivot.rotation.set(-.62 + pitchArm * .45, .44, -.10);
      view.operative.leftElbowPivot.rotation.x = -.92;
    } else {
      view.operative.spine.rotation.y += .30;
      view.operative.spine.rotation.x -= .08;
      view.operative.rightArmPivot.rotation.set(-2.05 + pitchArm * .45, -.18, .12);
      view.operative.rightElbowPivot.rotation.x = -1.22;
      view.operative.leftArmPivot.rotation.set(-.88 + pitchArm * .55, .34, -.06);
      view.operative.leftElbowPivot.rotation.x = -.78;
    }
  } else if (isThrowing && throwPhase !== undefined) {
    if (isUnderhand) {
      view.operative.spine.rotation.x += throwLift * .14 - throwFollow * .08;
      view.operative.spine.rotation.y += throwLift * .16 - throwFollow * .18;
      const scoopArm = throwPhase < .3 ? mix(.36, .42, ease01(throwPhase / .3)) : mix(.42, -1.12, ease01((throwPhase - .3) / .35));
      view.operative.rightArmPivot.rotation.set(scoopArm + pitchArm * .5, -.16, .10);
      view.operative.rightElbowPivot.rotation.x = -.48 - throwFollow * .60;
      view.operative.leftArmPivot.rotation.set(-.44 - throwLift * .12 + pitchArm * .4, .34, -.05);
      view.operative.leftElbowPivot.rotation.x = -.98;
    } else if (isMediumThrow) {
      view.operative.spine.rotation.y += throwLift * .22 - throwFollow * .24;
      view.operative.rightArmPivot.rotation.set(-.45 - throwLift * .25 + throwRelease * .55 + pitchArm * .5, -.35 + throwFollow * .63, .28 * throwLift);
      view.operative.rightElbowPivot.rotation.x = -.85 + throwRelease * .38;
      view.operative.leftArmPivot.rotation.set(-.58 - throwLift * .18 + pitchArm * .4, .42, -.05);
      view.operative.leftElbowPivot.rotation.x = -.95;
    } else {
      view.operative.spine.rotation.y += throwLift * .28 - throwFollow * .30;
      view.operative.spine.rotation.x += throwFollow * .20 - throwLift * .06;
      const overArm = throwPhase < .3 ? mix(-.95, -2.15, ease01(throwPhase / .3)) : mix(-2.15, -.28, ease01((throwPhase - .3) / .38));
      view.operative.rightArmPivot.rotation.set(overArm + pitchArm * .5, -.22 + throwFollow * .26, .12 * throwLift);
      view.operative.rightElbowPivot.rotation.x = mix(-1.24, -.45, throwFollow);
      view.operative.leftArmPivot.rotation.set(-.78 - throwLift * .25 + pitchArm * .4, .36, -.05);
      view.operative.leftElbowPivot.rotation.x = -.88;
    }
  } else if (player.equipped === 'knife') {
    const swing = Math.sin(Math.min(1, Math.max(0, (currentTime - player.lastSwing) / liveKnifeSlashSeconds())) * Math.PI);
    view.operative.spine.rotation.x += .04 * walkAmount + swing * .08;
    view.operative.spine.rotation.y -= swing * .26;
    solveArmToTarget(shoulderX, shoulderY, rightGripTarget, view.operative.rightArmPivot, view.operative.rightElbowPivot);
    const pump = cycle * .025;
    // The free hand open and raised on the left, as in first person, below and behind the blade in profile.
    rigLeftTarget = [-.16 - .03 * swing, 1.26 + rigHandDrop + pump, .33 + .16 * torsoCrouch - .08 * swing - pump];
    rigLeftHold = 'grip';
    solveArmToTarget(-shoulderX, shoulderY, rigLeftTarget, view.operative.leftArmPivot, view.operative.leftElbowPivot);
  } else if (isReloading) {
    view.operative.spine.rotation.x += reloadWeight * .10;
    view.operative.spine.rotation.y += pouchReach * .14 - rackPhase * .10;
    view.operative.spine.rotation.z -= reloadWeight * .08;
    view.operative.headPivot.rotation.x += reloadWeight * .20;
    solveArmToTarget(shoulderX, shoulderY, rightGripTarget, view.operative.rightArmPivot, view.operative.rightElbowPivot);
    const magSocket = profile.magWell ?? profile.leftHand;
    const magWorld = rotateGunAnchorToRoot(magSocket, gunRight, localGunY, gunFwd, gunRotX, gunYawOffset, gunRotZ);
    const pouchTarget: readonly [number, number, number] = [-.15, shoulderY - .40, .06];
    if (isTubeShotgun && reloadProgress < .78) {
      const feedBlend = shellCycle > 0 ? Math.sin(Math.min(1, shellFrac / .85) * Math.PI) : 0;
      const shellTarget: readonly [number, number, number] = [
        mix(pouchTarget[0], magWorld[0], feedBlend),
        mix(pouchTarget[1], magWorld[1] + (shellFrac >= .45 && shellFrac < .8 ? .04 : 0), feedBlend),
        mix(pouchTarget[2], magWorld[2], feedBlend),
      ];
      solveArmToTarget(-shoulderX, shoulderY, shellTarget, view.operative.leftArmPivot, view.operative.leftElbowPivot);
      rigLeftTarget = [mix(rigPouch[0], shellTarget[0], feedBlend), mix(rigPouch[1], shellTarget[1], feedBlend), mix(rigPouch[2], shellTarget[2], feedBlend)];
      rigLeftHold = 'magazine';
    } else if (!isTubeShotgun && reloadProgress < .20) {
      solveArmToTarget(-shoulderX, shoulderY, [magWorld[0], magWorld[1] - stripPhase * .10, magWorld[2]], view.operative.leftArmPivot, view.operative.leftElbowPivot);
    } else if (!isTubeShotgun && reloadProgress < .54) {
      const fetchTarget: readonly [number, number, number] = [
        mix(magWorld[0], pouchTarget[0], pouchReach),
        mix(magWorld[1] - .06, pouchTarget[1], pouchReach),
        mix(magWorld[2], pouchTarget[2], pouchReach),
      ];
      solveArmToTarget(-shoulderX, shoulderY, fetchTarget, view.operative.leftArmPivot, view.operative.leftElbowPivot);
    } else if (!isTubeShotgun && reloadProgress < .78) {
      const seatBlend = Math.min(1, (reloadProgress - .54) / .20);
      const seatTarget: readonly [number, number, number] = [
        mix(pouchTarget[0], magWorld[0], seatBlend),
        mix(pouchTarget[1], magWorld[1] + magSlap * .045, seatBlend),
        mix(pouchTarget[2], magWorld[2], seatBlend),
      ];
      solveArmToTarget(-shoulderX, shoulderY, seatTarget, view.operative.leftArmPivot, view.operative.leftElbowPivot);
    } else {
      view.operative.leftArmPivot.rotation.set(-1.02 + rackPhase * .22 + pitchArm * .65, .20, -.20 * rackPhase);
      view.operative.leftElbowPivot.rotation.x = -1.38 + rackPhase * .34;
      // Work the action: the wrist rides beside the receiver and pulls straight back.
      if (isTubeShotgun) {
        rigLeftTarget = onDrawnGun([-.075, .015, .07 - .10 * rackPhase]);
        rigLeftHold = 'free';
      }
    }

    if (!isTubeShotgun && view.operative.rigged) {
      const well = onDrawnGun(magSocket);
      const clear = onDrawnGun([magSocket[0], magSocket[1] - .13, magSocket[2]]);
      const rack = profile.pistol ? onDrawnGun([-.045, .02, .05 - .06 * rackPhase])
        : onDrawnGun([-.075, .015, .07 - .10 * rackPhase]);
      // A well behind the firing hand (a bullpup's) is reached around that hand, out to its left and below it.
      const origin = onDrawnGun([0, 0, 0]), aside = onDrawnGun([-.070, -.045, 0]);
      const around = magSocket[2] < profile.rightHand[2] - .04 ? [aside[0] - origin[0], aside[1] - origin[1], aside[2] - origin[2]] : [0, 0, 0];
      const approach = (from: Vec, to: Vec, start: number, end: number, bow = 0): Vec => {
        const t = ease01((reloadProgress - start) / (end - start)), b = bow * Math.sin(Math.PI * t);
        return [mix(from[0], to[0], t) + around[0] * b, mix(from[1], to[1], t) + around[1] * b, mix(from[2], to[2], t) + around[2] * b];
      };
      leftMagazineGrip = ease01(reloadProgress / .10) * (1 - ease01((reloadProgress - .78) / .10));
      if (reloadProgress < .10) rigLeftTarget = approach(rigLeftTarget, well, 0, .10, 1);
      else if (reloadProgress < .25) rigLeftTarget = approach(well, clear, .10, .25);
      else if (reloadProgress < .54) rigLeftTarget = approach(clear, rigPouch, .25, .54);
      else if (reloadProgress < .78) rigLeftTarget = approach(rigPouch, well, .54, .78);
      else if (reloadProgress < .88) rigLeftTarget = approach(well, rack, .78, .88, .7);
      else rigLeftTarget = approach(rack, rigLeftTarget, .88, 1);
    }
  } else if (boltCycling > 0) {
    const boltAnchor = profile.boltHandle ?? [profile.rightHand[0] + .03, profile.rightHand[1] + .09, profile.rightHand[2] + .06];
    const boltCycleTarget = rotateGunAnchorToRoot(
      [mix(profile.rightHand[0], boltAnchor[0], boltCycling), mix(profile.rightHand[1], boltAnchor[1], boltCycling), mix(profile.rightHand[2], boltAnchor[2] - .065 * boltCycling, boltCycling)],
      gunRight,
      localGunY,
      gunFwd,
      gunRotX,
      gunYawOffset,
      gunRotZ,
    );
    solveArmToTarget(shoulderX, shoulderY, boltCycleTarget, view.operative.rightArmPivot, view.operative.rightElbowPivot);
    rigRightTarget = boltCycleTarget;
    solveArmToTarget(-shoulderX, shoulderY, leftGripTarget, view.operative.leftArmPivot, view.operative.leftElbowPivot);
  } else if (isBlinded) {
    solveArmToTarget(shoulderX, shoulderY, rightGripTarget, view.operative.rightArmPivot, view.operative.rightElbowPivot);
    view.operative.leftArmPivot.rotation.set(mix(-.58, -1.68, blindBlend) + pitchArm * .3, mix(.42, .58, blindBlend), .18 * blindBlend);
    view.operative.leftElbowPivot.rotation.x = mix(-1.05, -1.72, blindBlend);
    // The support hand comes up over the eyes.
    rigLeftTarget = [mix(rigLeftTarget[0], -.05, lowCarry), mix(rigLeftTarget[1], 1.50 + rigHandDrop, lowCarry), mix(rigLeftTarget[2], .21, lowCarry)];
    rigLeftHold = 'free';
  } else {
    solveArmToTarget(shoulderX, shoulderY, rightGripTarget, view.operative.rightArmPivot, view.operative.rightElbowPivot);
    if (isRadioCalling) {
      const pttTarget: readonly [number, number, number] = [-.09, shoulderY - .06, .13];
      solveArmToTarget(-shoulderX, shoulderY, pttTarget, view.operative.leftArmPivot, view.operative.leftElbowPivot);
      rigLeftTarget = [-.17, 1.21 + rigHandDrop, .21];
      rigLeftHold = 'free';
    } else {
      solveArmToTarget(-shoulderX, shoulderY, leftGripTarget, view.operative.leftArmPivot, view.operative.leftElbowPivot);
    }
  }

  // Strafe: lead leg steps out, trailing leg closes in (alternating), with a slight stable stance width.
  // Standing still, a soldier holds a ready stance: feet about shoulder-width apart, knees soft, weight forward.
  const readyStance = airborne ? 0 : (1 - Math.min(1, walkAmount * 2)) * (1 - crouchPose);
  view.operative.leftLegPivot.rotation.z = -.025 * crouchPose - .04 * readyStance + gait.leftSpread + lowerBody.turnLeftSpread;
  view.operative.rightLegPivot.rotation.z = .025 * crouchPose + .04 * readyStance + gait.rightSpread + lowerBody.turnRightSpread;
  if (airborne) {
    const jumpThrowSplit = isJumpThrow && (isThrowing || inUtilityPrep) ? .22 : 0;
    const riseTuck = airVel > .4 ? .16 : airVel < -.4 ? -.10 : 0;
    view.operative.leftLegPivot.rotation.x = -.36 - riseTuck - .42 * crouchPose - jumpThrowSplit;
    view.operative.rightLegPivot.rotation.x = -.24 - riseTuck * .7 - .42 * crouchPose + jumpThrowSplit * .8;
    view.operative.leftKneePivot.rotation.x = .55 + riseTuck * .7 + .55 * crouchPose;
    view.operative.rightKneePivot.rotation.x = .60 + riseTuck * .5 + .55 * crouchPose;
  } else {
    // Travel-driven gait + turn-in-place footwork when pivoting pelvis into alignment.
    view.operative.leftLegPivot.rotation.x = gait.leftHip + lowerBody.turnLeftHip - .58 * crouchPose - .32 * landSquash - .05 * readyStance;
    view.operative.rightLegPivot.rotation.x = gait.rightHip + lowerBody.turnRightHip - .58 * crouchPose - .32 * landSquash - .05 * readyStance;
    view.operative.leftKneePivot.rotation.x = 1.08 * crouchPose + .64 * landSquash + gait.leftKnee + lowerBody.turnLeftKnee + .1 * readyStance;
    view.operative.rightKneePivot.rotation.x = 1.08 * crouchPose + .64 * landSquash + gait.rightKnee + lowerBody.turnRightKnee + .1 * readyStance;
  }

  const ct = Math.cos(twist), st = Math.sin(twist);
  const magazineOut = isReloading && !isTubeShotgun && reloadProgress > .10 && reloadProgress < .78;
  view.operative.magazine.setEnabled(magazineOut);
  // The gun's own magazine is the one that left.
  (view.gunNode?.metadata as WeaponViewMetadata | undefined)?.magazine?.setEnabled(!magazineOut);
  if (magazineOut) {
    if (!view.operative.rigged) {
      const magBase = rotateGunAnchorToRoot(profile.magWell ?? profile.leftHand, gunRight, localGunY, gunFwd, gunRotX, gunYawOffset, gunRotZ);
      const magLocalX = mix(magBase[0], -.12, pouchReach * .75);
      const magLocalZ = mix(magBase[2], .08, pouchReach * .75);
      const magY = reloadProgress < .50
        ? magBase[1] - .06 - Math.sin(((reloadProgress - .10) / .40) * Math.PI) * .16
        : magBase[1] - .20 * (1 - insertPhase) + magSlap * .035;
      view.operative.magazine.position.set(magLocalX * ct + magLocalZ * st, magY, -magLocalX * st + magLocalZ * ct);
    }
    view.operative.magazine.rotation.set(.28 + reloadWeight * .58 - insertPhase * .22, gunYawOffset + twist, gunRotZ * .5 - pouchReach * .35);
  }
  if(memory.initialized){
    const weight=1-Math.exp(-sampleDt*22);
    for(let i=0;i<memory.nodes.length;i++){
      const r=memory.nodes[i].rotation;
      r.set(mix(memory.rotations[i*3],r.x,weight),mix(memory.rotations[i*3+1],r.y,weight),mix(memory.rotations[i*3+2],r.z,weight));
    }
  }
  const spineRx=view.operative.spine.rotation.x,spineRz=view.operative.spine.rotation.z;
  const neckLen=.49-.02*torsoCrouch;
  const hx=-Math.sin(spineRz)*.38,hz=Math.sin(spineRx)*.38;
  view.operative.headPivot.position.set(
    hx*ct+hz*st,
    view.operative.spine.position.y+Math.cos(spineRx)*Math.cos(spineRz)*neckLen,
    -hx*st+hz*ct,
  );
  // Counter-rotate upper body (spine, head, shoulders) by torsoTwist so upper body & weapon stay locked to player.yaw.
  view.operative.leftArmPivot.position.set(-shoulderX * ct, shoulderY, shoulderX * st);
  view.operative.rightArmPivot.position.set(shoulderX * ct, shoulderY, -shoulderX * st);
  view.operative.spine.rotation.y += twist;
  view.operative.headPivot.rotation.y += twist;
  view.operative.leftArmPivot.rotation.y += twist;
  view.operative.rightArmPivot.rotation.y += twist;
  memory.initialized=true;

  // Drive the 22-bone skinned glTF skeleton when attached (layered clips + upper-body aim + weapon-socket IK).
  if (view.operative.rigged) {
    applyRiggedOperativeAnimation(view.operative.rigged, {
      crouchPose,
      stridePhase: view.operative.stridePhase,
      walkAmount,
      runAmount,
      forward: motion.forward,
      lateral: motion.lateral,
      airborne,
      airVel,
      jumpLead: rig.jumpLead,
      landSquash,
      accelForward: inertia.accelFwd,
      accelSide: inertia.accelLat,
      slopeGrade: inertia.slopeGrade,
      flinch,
      totalPitch,
      scopedAds,
      blindBlend,
      isReloading,
      reloadProgress,
      inUtilityPrep,
      prepPhase,
      isThrowing,
      throwMotion,
      throwArc: utilityThrowArc(activeThrowStyle),
      pinPull,
      pinAnchor: pullRing?.position,
      planting,
      defusing,
      shotKick,
      isKnife: player.equipped === 'knife',
      isBomb: player.equipped === 'bomb',
      isBlinded,
      isBoltWeapon,
      longGun: longGunHold,
      boltCycling,
      currentTime,
      elapsed: sampleDt,
      footing: {
        x: player.x, y: drawY, z: player.z, yaw: feetYaw, floorY: groundY, teleported: teleported || !hadMotion, stairs: onStairs,
        floorAt: view.floorAt ? (x, z) => view.floorAt!(x, z, groundY, player.level) : undefined,
      },
      torsoTwist: twist,
      stanceBlade,
      gunRotation: { pitch: gunRotX, yaw: gunYawDrawn, roll: gunRotZ },
      leftGunRotation: knifeFreeHand,
      rightGripTarget: rigRightTarget,
      leftGripTarget: rigLeftTarget,
      rightHold: rigRightHold,
      leftHold: rigLeftHold,
      leftMagazineGrip,
      gunNode: view.gunNode,
      rightHandAnchor: profile.rightHand,
    });
    if (player.equipped === 'knife' && view.gunNode && !inUtilityPrep && !isThrowing && !player.channel) {
      // Seat the handle through the curled fingers, angled slightly toward the knuckles.
      const hand = freshJointWorld(view.operative.rigged.bones.RightHand);
      seatKnifeInHand(hand, view.gunNode.rotation);
      Vector3.TransformCoordinatesFromFloatsToRef(...OPERATIVE_PALM_POINT.grip, hand, view.gunNode.position);
    }
    if (magazineOut) {
      const hand = view.operative.rigged.bones.LeftHand.computeWorldMatrix(true);
      Vector3.TransformCoordinatesToRef(leftMagazinePalm, hand, reloadMagazineWorld);
      view.operative.magazine.setAbsolutePosition(reloadMagazineWorld);
    }
  }
}

/** Body-local joint positions (feet at y = 0, facing +z) of a live operative's current pose. */
export function captureOperativeRagdollPose(o:OperativeView):LiveRagdollPose {
  if(o.rigged)return captureRiggedOperativeRagdollPose(o.rigged,o.root,o.torsoTwist??0);
  const inverse=o.root.computeWorldMatrix(true).clone().invert();
  const twist=o.torsoTwist??0,ct=Math.cos(twist),st=Math.sin(twist);
  const local=(node:TransformNode,x=0,y=0,z=0):[number,number,number]=>{
    const v=Vector3.TransformCoordinates(new Vector3(x,y,z),node.computeWorldMatrix(true).multiply(inverse));
    return twist?[v.x*ct-v.z*st,v.y,v.x*st+v.z*ct]:[v.x,v.y,v.z];
  };
  // Parents before children so each world matrix is current.
  const pelvis=local(o.spine,0,-.27,0),chest=local(o.spine,0,.18,0),head=local(o.headPivot);
  const ls=local(o.leftArmPivot),rs=local(o.rightArmPivot),le=local(o.leftElbowPivot),re=local(o.rightElbowPivot);
  const lhp=local(o.leftLegPivot),rhp=local(o.rightLegPivot),lk=local(o.leftKneePivot),rk=local(o.rightKneePivot);
  return {pelvis,chest,head,ls,le,lh:local(o.leftElbowPivot,0,-.24,0),rs,re,rh:local(o.rightElbowPivot,0,-.24,0),
    lhp,lk,lf:local(o.leftKneePivot,0,-.31,.06),rhp,rk,rf:local(o.rightKneePivot,0,-.31,.06)};
}

interface SmokeView { root:TransformNode; lobes:Mesh[]; material:StandardMaterial|LiveSmokeRenderVolume['material'];volume?:LiveSmokeRenderVolume }
interface BloodView { splats:Mesh[] }

/** Invisible handling anchors; CT/T body geometry comes exclusively from the rigged GLB assets. */
export function createTacticalOperativeMesh(force:'ct'|'t',id:string,scene:Scene,getMat:(hex:string)=>StandardMaterial,variantHint?:number):OperativeView {
  const variantIndex = resolveOperativeVariantIndex(force, id, variantHint);
  const style = resolveOperativeStyle(force, id, variantIndex);
  const root = new TransformNode(`operative-${id}`, scene);
  const spine = new TransformNode(`${id}-spine-pivot`, scene); spine.parent=root; spine.position.set(0,1.05,0);
  // A full chest and back (and the vest over them): the torso and every fitting on it scale together.
  spine.scaling.set(...OPERATIVE_BUILD.torsoScale);
  const headPivot = new TransformNode(`${id}-head-pivot`, scene); headPivot.parent=root; headPivot.position.set(0,1.54,0);
  const leftArmPivot = new TransformNode(`${id}-arm-l-pivot`, scene); leftArmPivot.parent=root; leftArmPivot.position.set(-SHOULDER_X,1.29,0);
  const rightArmPivot = new TransformNode(`${id}-arm-r-pivot`, scene); rightArmPivot.parent=root; rightArmPivot.position.set(SHOULDER_X,1.29,0);
  const leftLegPivot = new TransformNode(`${id}-leg-l-pivot`, scene); leftLegPivot.parent=root; leftLegPivot.position.set(-.105,.74,0);
  const rightLegPivot = new TransformNode(`${id}-leg-r-pivot`, scene); rightLegPivot.parent=root; rightLegPivot.position.set(.105,.74,0);
  const leftKneePivot = new TransformNode(`${id}-knee-l-pivot`, scene); leftKneePivot.parent=leftLegPivot; leftKneePivot.position.set(0,-.36,0);
  const rightKneePivot = new TransformNode(`${id}-knee-r-pivot`, scene); rightKneePivot.parent=rightLegPivot; rightKneePivot.position.set(0,-.36,0);

  const leftElbowPivot=new TransformNode(`${id}-elbow-l-pivot`,scene);leftElbowPivot.parent=leftArmPivot;leftElbowPivot.position.y=-.25;
  const rightElbowPivot=new TransformNode(`${id}-elbow-r-pivot`,scene);rightElbowPivot.parent=rightArmPivot;rightElbowPivot.position.y=-.25;


  const anchor=(name:string,parent:TransformNode)=>{const node=new TransformNode(`${id}-${name}`,scene);node.parent=parent;return node;};
  const torso=anchor('torso',spine),head=anchor('head',headPivot);
  const leftArm=anchor('arm-l',leftArmPivot),rightArm=anchor('arm-r',rightArmPivot);
  const leftLeg=anchor('leg-l',leftLegPivot),rightLeg=anchor('leg-r',rightLegPivot);
  const magazine=MeshBuilder.CreateBox(`${id}-reload-magazine`,{width:.062,height:.165,depth:.048},scene);
  magazine.material=getMat('#2b3138');magazine.parent=root;magazine.isPickable=false;magazine.setEnabled(false);
  const carry = (kind: 'smoke' | 'flash' | 'he' | 'incendiary') => {
    const mesh = beltUtility(kind, force === 't', `${id}-${force}-kit-carry-${kind}`, scene, getMat);
    mesh.scaling.setAll(kind === 'he' ? .55 : .60);
    mesh.parent = spine;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    mesh.setEnabled(false);
    return { kind, mesh };
  };
  return {root,spine,headPivot,leftArmPivot,rightArmPivot,leftElbowPivot,rightElbowPivot,leftLegPivot,rightLegPivot,leftKneePivot,rightKneePivot,
    torso,head,leftArm,rightArm,leftLeg,rightLeg,magazine,crouchPose:0,stridePhase:id.length*.7,lastX:0,lastZ:0,hasMotion:false,
    variantIndex,variantStyle:style,landSquash:0,wasAirborne:false,prevJumpY:0,flinch:0,
    utilityCarry:[carry('smoke'),carry('flash'),carry('he'),carry('incendiary')]};
}

export function create3DWeaponMesh(weapon: LiveEquippedWeapon, id: string, scene: Scene, getMat: (hex: string) => StandardMaterial, attacking=false, moving=false): TransformNode {
  const root = new TransformNode(`weapon-${id}`, scene);
  const darkMetal = equipmentFinish(getMat('#262b31'), 'paint');
  const gunmetal = equipmentFinish(getMat('#2d3238'), 'steel');
  const olive = equipmentFinish(getMat('#333d32'), 'rubber');
  const silver = equipmentFinish(getMat('#8a9199'), 'steel');

  const add = (m: Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    m.parent = root;
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.isPickable = false;
    return m;
  };

  const boxPart = (name: string, w: number, h: number, d: number, shape?: (p: Vec) => Vec) =>
    createBevelBlock(`${id}-${name}`, scene, w, h, d, shape);

  if (weapon === 'knife') {
    buildDetailedKnife({ id, scene, getMat, add }, attacking);
    root.metadata={name:LIVE_KNIFE.name};
  } else if (weapon === 'flash' || weapon === 'smoke' || weapon === 'incendiary' || weapon==='he') {
    const ringHome = GRENADE_RING_HOME[weapon];
    let flame:TransformNode|undefined, pullRing:Mesh|undefined;
    if(weapon==='incendiary'){
      flame=(attacking?buildMolotov:buildIncendiary)({id,scene,root,getMat,add});
      pullRing=root.getChildren().find((node):node is Mesh=>node instanceof Mesh&&node.name.endsWith('-grenade-pull-ring'));
    } else {
      pullRing = buildCanister({id,scene,root,getMat,add}, weapon, moving);
    }
    const spoon = root.getChildMeshes().find((m): m is Mesh => m instanceof Mesh && m.name.endsWith('-grenade-spoon'));
    root.metadata={utilityKind:weapon,spoon,force:attacking?'t':'ct',flame,pullRing,ringHome:pullRing?ringHome:undefined} satisfies WeaponViewMetadata;
  } else if(weapon==='bomb'){
    const block=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,color:string)=>{const m=MeshBuilder.CreateBox(`${id}-c4-${name}`,{width:w,height:h,depth:d},scene);m.material=getMat(color);add(m,x,y,z);return m;};
    block('backplate',0,0,0,.3,.24,.065,'#283434');
    for(const x of [-.105,0,.105])block(`charge-${x}`,x,0,.045,.092,.21,.065,'#9b9168');
    for(const y of [-.075,.075])block(`strap-${y}`,0,y,.083,.32,.023,.018,'#252b2b');
    block('controller',.025,.015,.093,.15,.16,.035,'#263b3c');
    block('display',.025,.064,.114,.116,.034,.004,'#77d99d');
    for(let row=0;row<3;row++)for(let col=0;col<3;col++)block(`key-${row}-${col}`,-.02+col*.04,.015-row*.033,.115,.025,.02,.009,'#bbc0ad');
    for(const [i,color] of ['#b54d42','#d5b345','#3f7991'].entries()){
      const wire=MeshBuilder.CreateTube(`${id}-c4-wire-${i}`,{path:[new Vector3(-.12+i*.03,.1,.055),new Vector3(-.13+i*.025,.16,.06),new Vector3(.05,.14,.095),new Vector3(.055,.09,.11)],radius:.003,tessellation:5},scene);wire.material=getMat(color);wire.parent=root;wire.isPickable=false;
    }
  } else if (weapon === 'usp_s') {
    buildDetailedPistol({ id, scene, getMat, add }, weapon);
    buildPistolBarrel({ id, scene, getMat, add }, 'silencer', .19, .019, .038, .21, '#262b31');
  } else if (weapon === 'deagle') {
    buildDetailedPistol({ id, scene, getMat, add }, weapon);
    buildPistolBarrel({ id, scene, getMat, add }, 'barrel', 0.08, 0.016, 0.04, 0.20, '#8a9199');
  } else if (weapon === 'budget_t') {
    // Talon R3: the barrel runs from the handguard to a slotted brake; the rest is sculpted.
    const barrel = MeshBuilder.CreateCylinder(`${id}-barrel`, { height: 0.155, diameter: 0.022 }, scene);
    barrel.material = gunmetal; add(barrel, 0, 0.035, 0.3775, Math.PI / 2, 0, 0);
    const brake = MeshBuilder.CreateCylinder(`${id}-brake`, { height: 0.060, diameter: 0.030 }, scene);
    brake.material = darkMetal; add(brake, 0, 0.035, 0.485, Math.PI / 2, 0, 0);
  } else if (weapon === 'budget_ct') {
    // Halberd B3: a short barrel out of the nose of the shell, and a flash hider.
    const barrel = MeshBuilder.CreateCylinder(`${id}-barrel`, { height: 0.130, diameter: 0.022 }, scene);
    barrel.material = gunmetal; add(barrel, 0, 0.035, 0.270, Math.PI / 2, 0, 0);
    const hider = MeshBuilder.CreateCylinder(`${id}-muzzle`, { height: 0.050, diameter: 0.026 }, scene);
    hider.material = darkMetal; add(hider, 0, 0.035, 0.360, Math.PI / 2, 0, 0);
  } else if (weapon === 'm4a1_s') {
    const rec = boxPart('rec', 0.050, 0.066, 0.30);
    rec.material = darkMetal; add(rec, 0, 0.026, 0);
    const upperCrown = createRoundedOperativeCylinder(`${id}-upper-crown`, scene, 1, true);
    upperCrown.scaling.set(.044, .28, .044); upperCrown.material = darkMetal;
    add(upperCrown, 0, .054, .01, Math.PI / 2, 0, 0);
    const guard = MeshBuilder.CreateCylinder(`${id}-guard`, { height: 0.18, diameter: 0.046 }, scene);
    guard.material = darkMetal; add(guard, 0, 0.035, 0.22, Math.PI / 2, 0, 0);
    const silencer = MeshBuilder.CreateCylinder(`${id}-silencer`, { height: 0.24, diameter: 0.040 }, scene);
    silencer.material = darkMetal; add(silencer, 0, 0.035, 0.42, Math.PI / 2, 0, 0);
    const bufferTube = MeshBuilder.CreateCylinder(`${id}-buffer-tube`, { height: 0.22, diameter: 0.034 }, scene);
    bufferTube.material = gunmetal; add(bufferTube, 0, 0.042, -0.19, Math.PI / 2, 0, 0);
    const deltaRing = MeshBuilder.CreateCylinder(`${id}-delta-ring`, { height: 0.026, diameter: 0.054 }, scene);
    deltaRing.material = gunmetal; add(deltaRing, 0, 0.036, 0.135, Math.PI / 2, 0, 0);
    const chargingHandle = boxPart('charging-handle', 0.038, 0.010, 0.022);
    chargingHandle.material = gunmetal; add(chargingHandle, 0, 0.064, -0.138);
    const forwardAssist = boxPart('forward-assist', 0.014, 0.018, 0.028);
    forwardAssist.material = gunmetal; add(forwardAssist, 0.026, 0.044, -0.088, 0, -0.35, 0);
    const brassDeflector = boxPart('brass-deflector', 0.014, 0.022, 0.022);
    brassDeflector.material = darkMetal; add(brassDeflector, 0.026, 0.048, -0.045, 0, 0.45, 0);
    const stock = boxPart('stock', 0.042, 0.112, 0.18, stockShape(0.112, 0.18, 0.62));
    stock.material = darkMetal; add(stock, 0, 0.01, -0.22);
    const stockPad = boxPart('stock-pad', 0.044, 0.096, 0.018);
    stockPad.material = gunmetal; add(stockPad, 0, 0.008, -0.308);
  } else if (weapon === 'ak47' || weapon === 'rifle') {
    const receiver = boxPart('rec', 0.052, 0.068, 0.31);
    receiver.material = darkMetal; add(receiver, 0, 0.026, 0);
    const dustCover = createRoundedOperativeCylinder(`${id}-dust-cover`, scene, .94, true);
    dustCover.scaling.set(.048, .305, .048); dustCover.material = gunmetal;
    add(dustCover, 0, .054, -.002, Math.PI / 2, 0, 0);
    woodFurniture({id, scene, getMat, add}, moving);
    const gasTube = MeshBuilder.CreateCylinder(`${id}-gas-tube`, { height: 0.22, diameter: 0.026 }, scene);
    gasTube.material = gunmetal; add(gasTube, 0, 0.060, 0.24, Math.PI / 2, 0, 0);
    const barrel = MeshBuilder.CreateCylinder(`${id}-barrel`, { height: 0.22, diameter: 0.024 }, scene);
    barrel.material = gunmetal; add(barrel, 0, 0.035, 0.44, Math.PI / 2, 0, 0);
    const muzzle = MeshBuilder.CreateCylinder(`${id}-muzzle`, { height: 0.05, diameter: 0.032 }, scene);
    muzzle.material = gunmetal; add(muzzle, 0, 0.035, 0.56, Math.PI / 2, 0, 0);
    const frontPost = boxPart('front-post', 0.016, 0.042, 0.022);
    frontPost.material = darkMetal; add(frontPost, 0, 0.056, 0.50);
    for (const side of [-1, 1]) {
      const ear = boxPart(`front-ear-${side < 0 ? 'l' : 'r'}`, .0035, .022, .016);
      ear.material = darkMetal; add(ear, side * .007, .078, .50);
    }
    const gasBlock = boxPart('gas-block', .028, .034, .036);
    gasBlock.material = gunmetal; add(gasBlock, 0, .052, .355, .34, 0, 0);
    const cleaningRod = MeshBuilder.CreateCylinder(`${id}-cleaning-rod`, { height: .22, diameter: .006 }, scene);
    cleaningRod.material = darkMetal; add(cleaningRod, 0, .021, .41, Math.PI / 2, 0, 0);
    for (const [tag, fz] of [['r', .135], ['f', .345]] as const) {
      const ferrule = boxPart(`guard-ferrule-${tag}`, .058, .052, .014);
      ferrule.material = darkMetal; add(ferrule, 0, .032, fz);
    }
    const rearBlock = boxPart('rear-sight-block', .036, .028, .052);
    rearBlock.material = darkMetal; add(rearBlock, 0, .062, .112);
    const sightLeaf = boxPart('sight-leaf', .022, .010, .042);
    sightLeaf.material = silver; add(sightLeaf, 0, .074, .112, -.05, 0, 0);
  } else if (weapon === 'mp9') {
    const barrel = MeshBuilder.CreateCylinder(`${id}-barrel`, { height: 0.08, diameter: 0.026 }, scene);
    barrel.material = silver; add(barrel, 0, 0.035, 0.20, Math.PI / 2, 0, 0);
  } else if (weapon === 'mac10') {
    const barrel = MeshBuilder.CreateCylinder(`${id}-barrel`, { height: 0.08, diameter: 0.024 }, scene);
    barrel.material = silver; add(barrel, 0, 0.03, 0.18, Math.PI / 2, 0, 0);
  } else if (weapon === 'mag7') {
    const barrel = MeshBuilder.CreateCylinder(`${id}-barrel`, { height: 0.14, diameter: 0.032 }, scene);
    barrel.material = silver; add(barrel, 0, 0.045, 0.26, Math.PI / 2, 0, 0);
    const pump = MeshBuilder.CreateCylinder(`${id}-pump`, { height: 0.10, diameter: 0.042 }, scene);
    pump.material = gunmetal; add(pump, 0, 0.015, 0.22, Math.PI / 2, 0, 0);
  } else if (weapon === 'nova') {
    const barrel = MeshBuilder.CreateCylinder(`${id}-barrel`, { height: 0.35, diameter: 0.028 }, scene);
    barrel.material = silver; add(barrel, 0, 0.042, 0.36, Math.PI / 2, 0, 0);
    const pump = MeshBuilder.CreateCylinder(`${id}-pump`, { height: 0.14, diameter: 0.044 }, scene);
    pump.material = gunmetal; add(pump, 0, 0.015, 0.28, Math.PI / 2, 0, 0);
    const stock = boxPart('stock', 0.044, 0.104, 0.22, stockShape(0.104, 0.22, 0.58));
    stock.material = darkMetal; add(stock, 0, 0.01, -0.26);
  } else if (weapon === 'negev') {
    // Bulwark N100: the barrel beyond the shroud, its flash hider, and the grab rib the hand thumps the feed cover shut by.
    const barrel = MeshBuilder.CreateCylinder(`${id}-barrel`, { height: 0.064, diameter: 0.020 }, scene);
    barrel.material = gunmetal; add(barrel, 0, 0.040, 0.440, Math.PI / 2, 0, 0);
    const hider = MeshBuilder.CreateCylinder(`${id}-muzzle`, { height: 0.050, diameter: 0.028 }, scene);
    hider.material = darkMetal; add(hider, 0, 0.040, 0.497, Math.PI / 2, 0, 0);
    const handle = boxPart('handle', 0.024, 0.012, 0.064);
    handle.material = gunmetal; add(handle, 0, 0.094, 0.060);
  } else if (weapon === 'scout') {
    // Trailfinder S8: a thread protector on the end of the sculpted fluted barrel.
    const cap = MeshBuilder.CreateCylinder(`${id}-muzzle`, { height: 0.026, diameter: 0.0196 }, scene);
    cap.material = darkMetal; add(cap, 0, 0.036, 0.659, Math.PI / 2, 0, 0);
  } else if (weapon === 'p250') {
    buildDetailedPistol({ id, scene, getMat, add }, weapon);
    buildPistolBarrel({ id, scene, getMat, add }, 'barrel', 0.05, 0.011, 0.036, 0.155, '#8a9199');
  } else if (weapon === 'fiveseven') {
    buildDetailedPistol({ id, scene, getMat, add }, weapon);
    buildPistolBarrel({ id, scene, getMat, add }, 'barrel', 0.06, 0.011, 0.038, 0.19, '#8a9199');
  } else if (weapon === 'tec9') {
    const rec = boxPart('rec', 0.046, 0.060, 0.21);
    rec.material = darkMetal; add(rec, 0, 0.026, 0.01);
    const shroud = MeshBuilder.CreateCylinder(`${id}-shroud`, { height: 0.14, diameter: 0.038 }, scene);
    shroud.material = gunmetal; add(shroud, 0, 0.036, 0.185, Math.PI / 2, 0, 0);
  } else if (weapon === 'cz75') {
    buildDetailedPistol({ id, scene, getMat, add }, weapon);
    buildPistolBarrel({ id, scene, getMat, add }, 'barrel', 0.07, 0.012, 0.038, 0.175, '#8a9199');
  } else if (weapon === 'pistol' || weapon === 'glock') {
    buildDetailedPistol({ id, scene, getMat, add }, weapon);
    buildPistolBarrel({ id, scene, getMat, add }, 'barrel', 0.06, 0.011, 0.038, 0.16, '#8a9199');
  } else if (weapon === 'smg') {
    const receiver = boxPart('rec', 0.050, 0.072, 0.36);
    receiver.material = darkMetal; add(receiver, 0, 0.025, 0.06);
    const shroud = MeshBuilder.CreateCylinder(`${id}-shroud`, { height: 0.14, diameter: 0.035 }, scene);
    shroud.material = gunmetal; add(shroud, 0, 0.03, 0.28, Math.PI / 2, 0, 0);
    const stock = boxPart('stock', 0.036, 0.056, 0.15);
    stock.material = darkMetal; add(stock, 0, 0.015, -0.18);
  } else {
    // SR-7 Sniper Rifle (heavy long chassis, elevated optical scope, muzzle brake)
    const chassis = boxPart('chassis', 0.062, 0.082, 0.5);
    chassis.material = olive; add(chassis, 0, 0.03, 0.05);
    const longBarrel = MeshBuilder.CreateCylinder(`${id}-barrel`, { height: 0.48, diameter: 0.028 }, scene);
    longBarrel.material = gunmetal; add(longBarrel, 0, 0.038, 0.52, Math.PI / 2, 0, 0);
    const brake = MeshBuilder.CreateBox(`${id}-brake`, { width: 0.045, height: 0.045, depth: 0.08 }, scene);
    brake.material = darkMetal; add(brake, 0, 0.038, 0.78);
    const scopeTube = MeshBuilder.CreateCylinder(`${id}-scope`, { height: 0.28, diameter: 0.044 }, scene);
    scopeTube.material = darkMetal; add(scopeTube, 0, 0.11, 0.04, Math.PI / 2, 0, 0);
    const scopeLens = MeshBuilder.CreateCylinder(`${id}-lens`, { height: 0.05, diameter: 0.056 }, scene);
    scopeLens.material = gunmetal; add(scopeLens, 0, 0.11, 0.18, Math.PI / 2, 0, 0);
    const scopeBellR = MeshBuilder.CreateCylinder(`${id}-scope-bell-r`, { height: 0.045, diameter: 0.050 }, scene);
    scopeBellR.material = darkMetal; add(scopeBellR, 0, 0.11, -0.10, Math.PI / 2, 0, 0);
    const lensGlass = getMat('#172832');
    if (!lensGlass.emissiveFresnelParameters) {
      const coating = new FresnelParameters();
      coating.leftColor = new Color3(.032, .115, .14);
      coating.rightColor = new Color3(.004, .011, .021);
      coating.power = 2.4;
      lensGlass.emissiveFresnelParameters = coating;
    }
    for (const [side, lz] of [['f', .204], ['r', -.122]] as const) {
      const glass = MeshBuilder.CreateCylinder(`${id}-scope-glass-${side}`, { height: .006, diameter: .042 }, scene);
      glass.material = lensGlass; add(glass, 0, .11, lz, Math.PI / 2, 0, 0);
    }
    const turretTop = MeshBuilder.CreateCylinder(`${id}-scope-turret-top`, { height: .018, diameter: .022 }, scene);
    turretTop.material = gunmetal; add(turretTop, 0, .138, .04);
    const turretSide = MeshBuilder.CreateCylinder(`${id}-scope-turret-side`, { height: .018, diameter: .022 }, scene);
    turretSide.material = gunmetal; add(turretSide, .028, .11, .04, 0, 0, Math.PI / 2);
    const mount = boxPart('mount', 0.028, 0.038, 0.16);
    mount.material = darkMetal; add(mount, 0, 0.075, 0.04);
    const boltKnob = MeshBuilder.CreateSphere(`${id}-bolt-knob`, { diameter: .022, segments: 8 }, scene);
    boltKnob.material = silver; add(boltKnob, .036, .040, -.042);
    for (const side of [-1, 1]) {
      const bipod = MeshBuilder.CreateCylinder(`${id}-bipod-${side < 0 ? 'l' : 'r'}`, { height: .18, diameter: .014 }, scene);
      bipod.material = darkMetal; add(bipod, side * .022, -.014, .22, Math.PI / 2, 0, 0);
    }
    const cheekPad = boxPart('cheek-pad', 0.054, 0.026, 0.14);
    cheekPad.material = darkMetal; add(cheekPad, 0, 0.064, -0.25);
    const stock = boxPart('stock', 0.050, 0.126, 0.24, stockShape(0.126, 0.24, 0.60));
    stock.material = olive; add(stock, 0, 0.015, -0.32);
  }

  if(SCULPTED_RECEIVERS.has(weapon))add(buildReceiver({id,scene,getMat},weapon),0,0,0);
  if(Object.hasOwn(LIVE_WEAPONS,weapon)) {
    const family=LIVE_WEAPONS[weapon as keyof typeof LIVE_WEAPONS].category;
    const isAkFamily=weapon==='ak47'||weapon==='rifle';
    const details:Mesh[]=[];
    const detail=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,hex='#52616a')=>{
      const mesh=Math.max(w,h,d)>.045?createBevelBlock(`${id}-detail-${name}`,scene,w,h,d):MeshBuilder.CreateBox(`${id}-detail-${name}`,{width:w,height:h,depth:d},scene);
      const finish=getMat(hex);finish.specularColor=new Color3(.3,.32,.33);finish.specularPower=48;mesh.material=finish;
      add(mesh,x,y,z);details.push(mesh);return mesh;
    };
    const pistol=family==='pistol',modelled=isDetailedPistol(weapon);
    const barrels=root.getChildMeshes().filter(mesh=>/-(barrel|silencer|muzzle|brake|shroud)$/.test(mesh.name));
    for(const part of barrels)part.computeWorldMatrix(true);
    barrels.sort((a,b)=>b.getBoundingInfo().boundingBox.maximumWorld.z-a.getBoundingInfo().boundingBox.maximumWorld.z);
    const barrel=barrels[0],tip=barrel?.getBoundingInfo().boundingBox;
    if(!modelled)addLongGunDetail({id,scene,getMat,add},weapon,tip&&{y:barrel.position.y,z:tip.maximumWorld.z,radius:Math.min(tip.maximumWorld.x-tip.minimumWorld.x,tip.maximumWorld.y-tip.minimumWorld.y)*.31},moving);
    if(!modelled&&!SCULPTED_RECEIVERS.has(weapon))detail('ejection-port',.028,.042,pistol?.015:.035,.004,.022,pistol?.055:.08,'#151c20');
    if(pistol&&!modelled){
      for(const side of [-1,1]){
        for(let i=0;i<6;i++)detail(`slide-serration-${side}-${i}`,side*.022,.04,-.055+i*.012,.0025,.03,.0035,'#78858a');
          detail(`tritium-rear-${side<0?'l':'r'}`,side*.008,.058,-.072,.0035,.0035,.0035,'#77d99d');
      }
      detail('rear-hammer',0,.042,-.076,.012,.016,.016,'#3a4248');
      detail('rear-sight',0,.056,-.07,.026,.009,.011,'#101719');
      detail('front-sight',0,.056,.105,.005,.009,.009,'#101719');
      detail('tritium-front',0,.059,.104,.0038,.0038,.0038,'#77d99d');
    }else if(!pistol){
      // Sculpted receivers carry their own sights.
      if(family==='rifle'&&!SCULPTED_RECEIVERS.has(weapon)){
        const sightY=isAkFamily?.078:.082,rearZ=isAkFamily?.105:-.1,frontZ=isAkFamily?.50:.30;
        for(const side of [-1,1]){
          detail(`rear-iron-${side}`,side*.009,sightY,rearZ,.0035,.012,.012,'#151b1f');
          detail(`tritium-rear-${side<0?'l':'r'}`,side*.0085,sightY+.003,rearZ-.005,.003,.003,.003,'#77d99d');
        }
        if(!isAkFamily)detail('front-sight-base',0,.066,frontZ,.011,.028,.018,'#22282d');
        detail('front-iron',0,isAkFamily?.086:.082,frontZ,.0035,.016,.007,'#151b1f');
        detail('tritium-front',0,(isAkFamily?.091:.087),frontZ-.002,.0035,.0035,.0035,'#77d99d');
      }
    }
    // The socket comes from the actual forward barrel/suppressor geometry,
    // including each weapon's bore height and muzzle brake length.
    if(barrel&&tip){
      const muzzle=new TransformNode(`${id}-muzzle-socket`,scene);muzzle.parent=root;
      muzzle.position.set(barrel.position.x,barrel.position.y,tip.maximumWorld.z);
      root.metadata={...root.metadata,muzzle} satisfies WeaponViewMetadata;
    }
    const groups=new Map<StandardMaterial,Mesh[]>();
    for(const mesh of details){mesh.parent=null;const mat=mesh.material as StandardMaterial;groups.set(mat,[...(groups.get(mat)??[]),mesh]);}
    for(const group of groups.values()){const merged=Mesh.MergeMeshes(group,true,true);if(merged){merged.parent=root;merged.isPickable=false;merged.receiveShadows=true;}}
    const slide=root.getChildMeshes().find(mesh=>mesh.name===`${id}-slide`);
    if(slide instanceof Mesh){root.metadata={...root.metadata,slide,slideHomeZ:slide.position.z} satisfies WeaponViewMetadata;}
    const magazine=root.getChildMeshes().find(mesh=>mesh.name===`${id}-mag`);
    if(magazine instanceof Mesh)root.metadata={...root.metadata,magazine} satisfies WeaponViewMetadata;
    if (moving && weapon === 'negev') {
      const belt = root.getChildMeshes().find((m): m is Mesh => m instanceof Mesh && m.name.endsWith('-feed-belt'));
      root.metadata = {...root.metadata, belt} satisfies WeaponViewMetadata;
    }
    const travel=ACTION_TRAVEL[weapon];
    if(moving&&travel!==undefined){
      const parts=root.getChildMeshes().filter((m):m is Mesh=>m instanceof Mesh&&(m.name===`${id}-action`||m.name===`${id}-pump`||m.name===`${id}-bolt-knob`)).map(mesh=>({mesh,home:mesh.position.z}));
      root.metadata={...root.metadata,action:{parts,travel}} satisfies WeaponViewMetadata;
    }
  }
  return root;
}

export { FIRST_PERSON_HOLD, VIEWMODEL_LENS };

export function createViewmodelMesh(...args: Parameters<typeof viewmodelStages>): TransformNode {
  const stages = viewmodelStages(...args);
  for (let stage = stages.next(); ; stage = stages.next()) if (stage.done) return stage.value;
}
/** Builds a viewmodel a piece at a time, so one that is not needed yet can be spread over several frames. */
function* viewmodelStages(
  weapon: LiveEquippedWeapon,
  team: FpsTeamId,
  id: string,
  scene: Scene,
  getMat: (hex: string) => StandardMaterial,
  attacking?: boolean,
  variantStyle?: OperativeStyleProfile,
  camera?: FreeCamera,
): Generator<TransformNode, TransformNode> {
  const root = new TransformNode(`viewmodel-${id}`, scene);
  if (camera) root.parent = camera;

  // 1. Weapon model
  const gun = create3DWeaponMesh(weapon, `${id}-gun`, scene, getMat,attacking??team==='red',true);
  // The root is placed and swayed by the camera. The lens undoes the wide view's stretch at the screen's corner, and the
  // pose is how this weapon is held up: raised, turned onto the crosshair and canted so its near side shows.
  const view = viewmodelPose(weapon);
  const lens = new TransformNode(`${id}-lens`, scene); lens.parent = root;
  lens.position.set(...view.at); lens.scaling.set(VIEWMODEL_LENS, VIEWMODEL_LENS, 1);
  const pose = new TransformNode(`${id}-pose`, scene); pose.parent = lens; pose.rotation.set(...view.turn);
  gun.parent = pose;
  gun.position.set(0, 0, 0);
  yield root;

  // 2. Operative hands & arms materials matching active CT/T specialist variant
  const isCT = attacking===undefined?team==='blue':!attacking;
  const style = variantStyle ?? resolveOperativeStyle(isCT ? 'ct' : 't', id);

  // 3. Arms. Each hand is laid on the weapon and its forearm runs straight back from it.
  const isPistolWeapon = LIVE_PISTOLS.has(weapon);
  const isSmgWeapon = weapon === 'smg' || weapon === 'mp9' || weapon === 'mac10';
  const isSniperWeapon = weapon === 'sniper' || weapon === 'scout';
  const isGrenade = weapon === 'flash' || weapon === 'smoke' || weapon === 'incendiary' || weapon==='he';
  const profile = WEAPON_GRIP_PROFILES[weapon] ?? DEFAULT_GRIP_PROFILE, handling = weaponHandling(weapon);
  // Each arm hangs from its own node, so a hand can leave the weapon to work its bolt, pump or magazine.
  const firing = new TransformNode(`${id}-firing-arm`, scene), support = new TransformNode(`${id}-support-arm`, scene);
  firing.parent = pose; support.parent = pose;
  let supportAt: Vec = [0, 0, 0];
  const arm = (side: 'r' | 'l', hold: ViewmodelHold, target: Vec, more: Partial<ViewmodelArmOptions> = {}) => {
    if (side === 'l') supportAt = target;
    return buildViewmodelArm({ id, scene, getMat, style, side, hold, target, parent: side === 'r' ? firing : support, ...more });
  };
  let leftArmMeshes: Mesh[];
  let pinArm: WeaponViewMetadata['pinArm'];
  if (isGrenade) {
    const molotov = weapon === 'incendiary' && (gun.metadata as WeaponViewMetadata | undefined)?.force === 't';
    const radius = weapon === 'flash' ? .025 : molotov ? .032 : weapon === 'he' ? .043 : .039;
    arm('r', 'can', [radius - .039, weapon === 'he' ? -.012 : -.022, 0], { radius });
    const node = new TransformNode(`${id}-pin-arm`, scene); node.parent = pose;
    if (molotov) {
      // The lighter meets the short tail of the rag.
      const at: Vec = [-.030, .074, .022], lighter = buildLighter(id, scene, getMat), flame = new TransformNode(`${id}-lighter-flame`, scene);
      lighter.mesh.parent = node; lighter.mesh.position.set(...at); lighter.mesh.rotation.y = -.5; lighter.mesh.isPickable = false;
      flame.parent = lighter.mesh; flame.position.set(...lighter.flame);
      leftArmMeshes = arm('l', 'lighter', at, { parent: node });
      pinArm = { node, lighter: flame };
    } else {
      const [side, height, depth] = GRENADE_RING_HOME[weapon];
      leftArmMeshes = arm('l', 'magazine', [side - .014, height - .010, depth + .004], { parent: node, palmTo: [-.80, -.16, -.56], fingers: [-.41, .16, .90], forearm: [.56, -.50, -.66] });
      pinArm = { node, ring: (gun.metadata as WeaponViewMetadata | undefined)?.pullRing };
    }
    node.position.set(...PIN_ARM_REST);
  } else if (weapon === 'knife') {
    // As CS2 carries it: the fist low on the right with the forearm in from the corner, the blade pointing forward and
    // left past the crosshair, and the free hand open and raised on the left. The free hand is placed in the view's
    // own frame, so it stays put whatever the knife's turn.
    gun.rotation.set(...KNIFE_TURN);
    arm('r', 'knife', [0, 0, 0], { forearm: [...KNIFE_FOREARM] });
    const level = new TransformNode(`${id}-free-hand`, scene); level.parent = support;
    level.rotationQuaternion = Quaternion.FromEulerAngles(...view.turn).invert();
    const free = KNIFE_FREE_HAND;
    leftArmMeshes = arm('l', 'relaxed', [...free.target], { parent: level, fingers: [...free.fingers], palmTo: [...free.palmTo], forearm: [...free.forearm] });
  } else if (weapon === 'bomb') {
    // Carried with the keypad toward the carrier.
    gun.rotation.set(-.42, Math.PI, 0);
    gun.position.set(-.04, -.03, .10);
    arm('r', 'side', [.112, -.045, .095]);
    leftArmMeshes = arm('l', 'side', [-.192, -.045, .095]);
  } else {
    arm('r', 'grip', profile.rightHand, { handling });
    // Palm against the underside of whatever this weapon is held by: [height, distance forward].
    const under: Partial<Record<LiveEquippedWeapon, readonly [number, number]>> = { ak47: [-.004, .265], rifle: [-.004, .265], budget_t: [-.004, .232], m4a1_s: [.010, .245], budget_ct: [-.012, .150], sniper: [-.011, .235], scout: [-.011, .205], nova: [-.007, .285], mag7: [-.006, .225], negev: [-.007, .290], smg: [-.011, .20] };
    const upright: Partial<Record<LiveEquippedWeapon, Vec>> = { tec9: [0, -.062, .086], cz75: [0, -.046, .111], mp9: [0, -.058, .14], mac10: [0, -.030, .150] };
    const front = upright[weapon];
    if (front) leftArmMeshes = arm('l', 'foregrip', front);
    else if (profile.pistol && handling) {
      // Below and in front of the firing hand, its palm closing the near side of the grip.
      const y = handling.trigger[1] - .068, z = handling.grip.z + (y - handling.grip.y) * Math.tan(handling.grip.rake);
      leftArmMeshes = arm('l', 'pistol', [0, y, z + .004]);
    } else leftArmMeshes = arm('l', 'support', [profile.leftHand[0], ...(under[weapon] ?? [profile.leftHand[1], profile.leftHand[2]] as const)], { reach: .52, radius: weapon === 'm4a1_s' ? .024 : weapon === 'nova' || weapon === 'mag7' ? .023 : undefined });
  }

  const reloadFamily: ViewmodelReloadFamily = (weapon === 'ak47' || weapon === 'rifle' || weapon === 'budget_t') ? 'rifle_ak'
    : weapon === 'm4a1_s' ? 'rifle_stanag'
    : weapon === 'budget_ct' ? 'bullpup'
    : isSniperWeapon ? 'sniper'
    : isSmgWeapon ? 'smg'
    : weapon === 'nova' ? 'shotgun_tube'
    : weapon === 'mag7' ? 'shotgun_mag'
    : weapon === 'negev' ? 'lmg'
    : isPistolWeapon ? 'pistol'
    : 'other';
  const magHome = WEAPON_GRIP_PROFILES[weapon]?.magWell ?? (isPistolWeapon ? [0, -.06, -.025] : [0, -.065, .06]);

  yield root;
  const reloadArm = new TransformNode(`${id}-reload-arm`, scene); reloadArm.parent = pose; reloadArm.setEnabled(false);
  const reloadWrist = new TransformNode(`${id}-reload-wrist`, scene); reloadWrist.parent = reloadArm; reloadWrist.position.set(0, 0, .005);
  buildViewmodelArm({ id: `${id}-reload`, scene, getMat, style, side: 'l', hold: 'magazine', target: [.030, .030, .030], parent: reloadWrist, reach: .66 });

  // The hand carries a twin of the magazine on the gun; a tube-fed gun is fed shells.
  let reloadMagazine = buildWeaponMagazine({ id, scene, getMat }, weapon, `${id}-reload-magazine`, magHome);
  if (!reloadMagazine) {
    reloadMagazine = MeshBuilder.CreateCylinder(`${id}-reload-shell`, { height: .062, diameter: .024 }, scene);
    reloadMagazine.rotation.x = Math.PI / 2;
    reloadMagazine.material = getMat('#9c2824');
    const shellBrass = MeshBuilder.CreateCylinder(`${id}-reload-shell-brass`, { height: .018, diameter: .025 }, scene);
    shellBrass.material = getMat('#c49c48'); shellBrass.parent = reloadMagazine; shellBrass.position.y = -.025; shellBrass.isPickable = false;
  }
  reloadMagazine.parent = pose; reloadMagazine.isPickable = false; reloadMagazine.setEnabled(false);
  const gunMeta = gun.metadata as WeaponViewMetadata | undefined;
  root.metadata = { weaponRoot: gun, pinArm, ringHome: gunMeta?.ringHome, arms: { firing, support, gripAt: profile.rightHand, supportAt }, trigger: firing.getChildMeshes().find((m) => m.name.endsWith('-r-trigger-finger')) as Mesh | undefined, action: gunMeta?.action, belt: gunMeta?.belt, flame: gunMeta?.flame, magazine: gunMeta?.magazine, muzzle: gunMeta?.muzzle, slide: gunMeta?.slide, slideHomeZ: gunMeta?.slideHomeZ,
    reloadParts: { arm: reloadArm, wrist: reloadWrist, magazine: reloadMagazine, leftArmMeshes, family: reloadFamily, magHome } } satisfies WeaponViewMetadata;

  for (const mesh of root.getChildMeshes()) mesh.renderingGroupId = 1;
  yield root;
  return root;
}

const SPILLWAY_SCULPTED_SOLIDS = new Set([
  'b-silo-pillar',
  'b-pump-west',
  'b-pump-east',
  'b-barrels-cluster',
  'gardens-fountain',
  'gardens-pergola-roof',
  'gardens-playground-frame',
  'long-boulder-rock',
  'a-flowers-sign',
  't-service-truck',
  'a-response-truck',
  'a-bank-van',
  'ct-security-van',
  'gardens-tree-sw',
  'promenade-tree-mid',
  'terrace-tree-nw',
  'hq-tree-east',
]);

function toRenderSurface(surface: string | undefined, fallback: LiveSurface = 'stone'): LiveSurface {
  if (surface === 'wood') return 'timber';
  if (surface === 'brick') return 'clay';
  if (surface === 'dirt' || surface === 'water') return 'stone';
  if (surface === 'plaster' || surface === 'stone' || surface === 'paving' || surface === 'timber' || surface === 'metal' || surface === 'clay' || surface === 'concrete' || surface === 'grass' || surface === 'gravel' || surface === 'meadow') {
    return surface;
  }
  return fallback;
}

function cutRectHoles(
  rect: { minX: number; maxX: number; minZ: number; maxZ: number },
  holes: readonly { minX: number; maxX: number; minZ: number; maxZ: number }[],
) {
  let parts = [rect];
  for (const hole of holes) {
    parts = parts.flatMap(r => {
      const a = Math.max(r.minX, hole.minX);
      const b = Math.min(r.maxX, hole.maxX);
      const c = Math.max(r.minZ, hole.minZ);
      const d = Math.min(r.maxZ, hole.maxZ);
      if (a >= b || c >= d) return [r];
      return [
        { minX: r.minX, maxX: a, minZ: r.minZ, maxZ: r.maxZ },
        { minX: b, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ },
        { minX: a, maxX: b, minZ: r.minZ, maxZ: c },
        { minX: a, maxX: b, minZ: d, maxZ: r.maxZ },
      ].filter(p => p.maxX - p.minX > .005 && p.maxZ - p.minZ > .005);
    });
  }
  return parts;
}

/** Presentation only: collision-volume proxies, never generated or qualified character assets. */
export class FpsLiveViewer {
  private engine:Engine;
  private scene:Scene;
  private camera:FreeCamera;
  private freeControls:FreeMapControls;
  private pipCamera:FreeCamera;
  private resize:ResizeObserver;
  private actors=new Map<string,ActorView>();
  private droppedMeshes=new Map<number,{root:TransformNode;ring:Mesh;lift:number}>();
  private corpseTime=0;
  private bloodMeshes=new Map<number,BloodView>();
  private bloodMaterials:StandardMaterial[]=[];
  private smokes=new Map<number,SmokeView>();
  private lastScopeZoom=.28;
  private readonly fireFx:LiveFireEffects;
  private readonly c4Explosion:LiveC4ExplosionEffect;
  private readonly grenadeBursts:LiveGrenadeBurstEffects;
  private readonly volumeDepth:LiveVolumeDepth;
  private activeC4Blast?:{id:number;x:number;z:number;startedAt:number;radius:number};
  private readonly shotEffects: LiveShotEffects;
  private fireRound=0;
  private fpPinAt=0;
  private fpPinKey='';
  private smokeTexture?:DynamicTexture;
  private grenades=new Map<number,TransformNode>();
  private readonly kit = new EquipmentPool((item, attacking) =>
    this.compactEquipment(create3DWeaponMesh(item, 'kit-' + item, this.scene, hex => this.material(hex), attacking)));
  private readonly spareMarkers: Mesh[] = [];

  private dropMarker(): Mesh {
    const ring = MeshBuilder.CreateTorus('drop-ring', {diameter:.65, thickness:.012, tessellation:16}, this.scene);
    ring.material = this.material('#93836b');
    ring.isPickable = false;
    ring.setEnabled(false);
    return ring;
  }

  private equipmentDetail(root: TransformNode): void {
    const distance = Vector3.DistanceSquared(root.position, this.camera.position);
    this.kit.detail(root, distance * (this.camera.fov / 1.1) ** 2);
  }
  private grenadeLineups=new Map<string,GrenadeTrailView>();
  private grenadeOrigins=new Map<number,{origin:LiveGrenade;originTime:number}>();
  private lineupRound=-1;
  private lineupTime=0;
  private animationRound=0;
  private materials=new Map<string,StandardMaterial>();
  private surfaces:LiveSurfaceLibrary;
  private fpGunRoot?:TransformNode;
  private fpGunWeapon?:LiveEquippedWeapon;
  private fpGunTeam?:FpsTeamId;
  private fpGunAttacking?:boolean;
  private fpGunVariant=-1;
  private fpSwitch=createViewmodelSwitch();private fpRaise=0;
  private fpMotion=createViewmodelMotion();private fpMotionId='';private fpMotionTime=0;
  private currentEyeY=1.6;
  private fpMuzzleFlash?:Mesh;
  private fpWeaponViews=new LiveRenderCache<string,{root:TransformNode;flash?:Mesh}>(72,value=>{value.flash?.material?.dispose();value.root.dispose();});
  private prewarmedSig='';
  private prewarming?:{key:string;stages:Generator<TransformNode,TransformNode>};

  private readonly scratchVecA=new Vector3();
  private readonly scratchVecB=new Vector3();
  private readonly scratchVecC=new Vector3();
  private readonly rollMatrix=new Matrix();
  private device:TransformNode;
  private corpseViews=new Map<number,{operative:OperativeView;rag:LiveRagdoll;borrowed:boolean}>();
  private utilityDrops=new Map<number,TransformNode>();
  private waterFlows:Texture[]=[];
  private mapMeshes:Mesh[]=[];
  private cutawayMeshes:Mesh[]=[];
  private destructibleMeshes=new Map<string,Mesh[]>();
  private mapLights:PointLight[]=[];
  private mapTextures:Texture[]=[];
  private mapMaterials:StandardMaterial[]=[];
  private cutawayEnabled=false;
  private debugEnabled=false;
  private overviewEnabled=false;
  private cleanEnvironment=false;
  private xrayEnabled=false;
  private xrayMatCT!:StandardMaterial;
  private xrayMatT!:StandardMaterial;
  readonly projectedPlayerAnchors:ProjectedPlayerAnchor[]=Array.from({length:10},()=>({id:'',x:0,y:0,visible:false,distance:0}));
  private readonly anchorPoint=new Vector3();
  private readonly anchorProjected=new Vector3();
  private readonly anchorIdentity=Matrix.Identity();
  private readonly anchorViewport=new Viewport(0,0,1,1);
  private debugRoot?:TransformNode;
  private debugMaterials:StandardMaterial[]=[];
  private mapRuntime:LiveMapRuntime=FONTESSA_MAP_RUNTIME;
  private skyLight!:HemisphericLight;
  private sunLight!:DirectionalLight;
  private deviceClock?:DynamicTexture;private deviceSecond=-1;
  private defuseWaveOuter?:Mesh;
  private defuseWaveInner?:Mesh;
  private defuseWaveMaterials?:StandardMaterial[];
  private director:DirectorState=createDirectorState();
  private disposed=false;
  private shadows!:ShadowGenerator;
  /** Tinted material copies for compacted operatives and weapons (live for the viewer) and for the map batches. */
  private rigTints!:LiveTintMaterials;
  private mapTints?:LiveTintMaterials;
  /** Cached 22-bone glTF 2.0 CT & T operative asset containers (preloaded once per viewer). */
  private operativeRigs!:OperativeRigLibrary;
  private previousCamera='';
  private previousRound=0;
  private previousPipKey='';
  private cameraTarget=new Vector3(0,0,4);
  /** Model viewer: an orbit around the followed player, used instead of free flight while set. */
  private inspectOrbit:{yaw:number;pitch:number;distance:number;height:number}|null=null;
  private pipTarget=new Vector3(0,.8,0);
  private pipViewport:NormalizedViewport|null=null;
  private pipActive=false;
  private readonly fullViewport=new Viewport(0,0,1,1);
  private mainHiddenIds=new Set<string>();
  private mainFpEnabled=false;
  /** The last headshot the watched player took (display clock), from which side, and whether it killed. */
  private rattleAt=-Infinity;private rattleOf='';private rattleSide=1;private rattleLethal=false;
  /** The player whose ragdoll is hidden while the camera sits in their eyes for the death cam. */
  private deathCamCorpseOf:string|undefined;
  private mainScoped=false;
  private mainMuzzleEnabled=false;
  private mainFollowedId='';
  private directorKey='';
  private directorDecision?:ReturnType<typeof evaluateBroadcastDirector>;
  private frameAverage=1/60;
  private qualityState=createLiveRenderQualityState(1024);
  private baseShadowResolution=1024;
  effectiveMode:Exclude<LiveCameraMode,'director'>='cinematic';

  constructor(canvas:HTMLCanvasElement,onLost:()=>void) {
    this.engine=new Engine(canvas,true,{preserveDrawingBuffer:false,stencil:true});
    this.scene=new Scene(this.engine);
    this.xrayMatCT=createLiveXrayMaterial(this.scene,'ct');
    this.xrayMatT=createLiveXrayMaterial(this.scene,'t');
    this.rigTints=new LiveTintMaterials(this.scene,'rig-tint');
    this.operativeRigs=new OperativeRigLibrary(this.scene);
    this.operativeRigs.preload();
    this.surfaces=new LiveSurfaceLibrary(this.scene);
    this.fireFx=new LiveFireEffects(this.scene);
    this.c4Explosion=new LiveC4ExplosionEffect(this.scene,this.fireFx.sharedNoise);
    this.grenadeBursts=new LiveGrenadeBurstEffects(this.scene,this.fireFx.sharedNoise);
    this.volumeDepth=new LiveVolumeDepth(this.scene);
    prewarmLiveSmoke(this.scene,this.volumeDepth);
    this.shotEffects=new LiveShotEffects(this.scene);
    this.camera=new FreeCamera('broadcast-camera',new Vector3(0,72,-63),this.scene);
    this.freeControls=new FreeMapControls(canvas);
    this.pipCamera=new FreeCamera('bomb-plant-pip-camera',new Vector3(0,3,0),this.scene);
    this.device=create3DWeaponMesh('bomb','objective-device',this.scene,hex=>this.material(hex));
    this.device.rotation.x=-Math.PI/2;
    this.resize=new ResizeObserver(()=>{if(!this.disposed)this.engine.resize();});
    try {
      // Render near CSS-pixel resolution instead of supersampling the whole 3D scene on retina screens.
      this.engine.setHardwareScalingLevel(Math.max(1,window.devicePixelRatio||1));
      this.scene.skipPointerMovePicking=true;
      skipHiddenMeshes(this.scene);
      this.scene.clearColor=new Color4(.74,.81,.82,1);
      this.scene.fogMode=Scene.FOGMODE_EXP2;this.scene.fogDensity=.0032;this.scene.fogColor=new Color3(.74,.81,.82);
      this.scene.imageProcessingConfiguration.contrast=1.08;this.scene.imageProcessingConfiguration.exposure=1.02;
      this.camera.minZ=.06;this.camera.maxZ=900;this.camera.fov=1.12;
      this.camera.viewport=this.fullViewport;
      this.pipCamera.minZ=.08;this.pipCamera.maxZ=220;this.pipCamera.fov=.9;
      this.pipCamera.viewport=new Viewport(.72,.26,.25,.22);
      this.scene.setRenderingAutoClearDepthStencil(1,true);
      this.scene.activeCamera=this.camera;
      this.scene.activeCameras=[this.camera];
      this.scene.onBeforeCameraRenderObservable.add(cam=>{
        if(this.disposed)return;
        this.scene.activeCamera=cam;
        if(this.mapRuntime.id==='spillway'){
          const skyDome=this.scene.getMeshByName('harbor-atmosphere-dome');
          if(skyDome)skyDome.setEnabled(!this.overviewEnabled&&cam.position.y<=18);
        }
        if(cam===this.pipCamera){
          const rw=this.engine.getRenderWidth();
          const rh=this.engine.getRenderHeight();
          const vp=this.pipCamera.viewport;
          const sx=Math.max(0,Math.floor(vp.x*rw));
          const sy=Math.max(0,Math.floor(vp.y*rh));
          const sw=Math.max(1,Math.ceil(vp.width*rw));
          const sh=Math.max(1,Math.ceil(vp.height*rh));
          // Clear color + depth + stencil strictly within the PIP box so main-view geometry does not leak behind the sky.
          this.engine.scissorClear(sx,sy,sw,sh,this.scene.clearColor);
          for(const id of this.mainHiddenIds){
            const v=this.actors.get(id);
            if(v){v.operative.root.setEnabled(true);v.gunNode?.setEnabled(true);}
          }
          this.fpGunRoot?.setEnabled(false);
          this.fpMuzzleFlash?.setEnabled(false);
        } else {
          for(const id of this.mainHiddenIds){
            const v=this.actors.get(id);
            if(v){v.operative.root.setEnabled(false);v.gunNode?.setEnabled(false);}
          }
          this.fpGunRoot?.setEnabled(this.mainFpEnabled&&!this.mainScoped);
          this.fpMuzzleFlash?.setEnabled(this.mainMuzzleEnabled);
        }
        this.shotEffects.camera(this.mainFollowedId,cam!==this.pipCamera&&this.mainFpEnabled,this.mainScoped);
      });
      this.skyLight=new HemisphericLight('harbor-sky',Vector3.Up(),this.scene);
      this.sunLight=new DirectionalLight('mediterranean-sun',new Vector3(-.55,-1,.32),this.scene);
      this.sunLight.autoCalcShadowZBounds=false;this.sunLight.shadowMinZ=10;this.sunLight.shadowMaxZ=220;this.sunLight.shadowOrthoScale=.04;
      this.shadows=new ShadowGenerator(1024,this.sunLight);this.shadows.usePercentageCloserFiltering=true;this.shadows.filteringQuality=ShadowGenerator.QUALITY_LOW;this.shadows.bias=.0032;this.shadows.normalBias=.05;this.shadows.setDarkness(.22);const shadowMap=this.shadows.getShadowMap();if(shadowMap)shadowMap.refreshRate=1;
      const display=this.device.getChildMeshes().find(m=>m.name.endsWith('-c4-display'));
      if(display){this.deviceClock=new DynamicTexture('device-countdown',{width:128,height:64},this.scene,false);const mat=new StandardMaterial('device-countdown-screen',this.scene);mat.diffuseTexture=this.deviceClock;mat.emissiveTexture=this.deviceClock;mat.disableLighting=true;display.material=mat;}
      this.buildMapEnvironment(this.mapRuntime);
      this.engine.onContextLostObservable.add(()=>{if(!this.disposed)onLost();});
      this.resize.observe(canvas);this.engine.resize();
    } catch(error){this.dispose();throw error;}
  }
  getMapId():LiveMapId {
    return this.mapRuntime.id;
  }
  setMap(mapId:LiveMapId, exhibition=false):void {
    if(this.disposed)return;
    const runtime=getLiveMapRuntime(mapId, exhibition);
    if(runtime===this.mapRuntime && this.mapMeshes.length>0)return;
    this.prewarmedSig='';
    this.buildMapEnvironment(runtime);
  }
  /** The depth pass smoke is cut against: only for a camera with smoke in its view, and only operatives near that smoke. */
  private updateVolumeDepth(players:readonly LivePlayer[],pip:boolean):void {
    const clouds=this.cleanEnvironment?[]:[...this.smokes.values()].filter(s=>s.volume&&s.root.isEnabled());
    const sees=(camera:FreeCamera)=>{
      if(!clouds.length)return false;
      camera.computeWorldMatrix();
      const planes=Frustum.GetPlanes(camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true)));
      return clouds.some(cloud=>{const r=cloud.volume!.mesh.scaling.x*.75;return planes.every(plane=>plane.dotCoordinate(cloud.root.position)>-r);});
    };
    const cameras=[this.camera,...(pip?[this.pipCamera]:[])].filter(sees),near:AbstractMesh[]=[];
    // A trailing camera sees the player it trails, even when both stand in smoke.
    const trailed=this.effectiveMode==='third'&&!this.overviewEnabled?players.find(p=>p.id===this.mainFollowedId&&p.hp>0):undefined;
    const behind=trailed?Math.hypot(trailed.x-this.camera.position.x,trailed.z-this.camera.position.z):0;
    this.volumeDepth.clearNear.set(this.camera,trailed&&behind<3?behind+.42:0);
    if(cameras.length)for(const player of players) {
      const view=this.actors.get(player.id);
      if(!view||player.hp<=0||this.mainHiddenIds.has(player.id)||!clouds.some(c=>Math.hypot(c.root.position.x-player.x,c.root.position.z-player.z)<c.volume!.mesh.scaling.x*.62+.8))continue;
      for(const mesh of [...view.operative.root.getChildMeshes(),...(view.gunNode?.getChildMeshes()??[])])if(mesh.isEnabled()&&mesh.getTotalVertices()>0&&mesh.material&&!mesh.material.needAlphaBlending())near.push(mesh);
    }
    this.volumeDepth.update(cameras,near);
  }
  /** Fires, their scorch, lit rags and fuses, and players the fire is burning. */
  private updateFire(previous:LiveSnapshot,current:LiveSnapshot,alpha:number,renderTime:number,elapsed:number,players:readonly LivePlayer[]):void {
    if(this.fireRound!==current.round){
      this.fireRound=current.round;
      this.fireFx.clear();
      this.c4Explosion.clear();
      this.grenadeBursts.clear();
      this.activeC4Blast=undefined;
    }
    const terrain=this.mapRuntime.terrain,same=previous.round===current.round;
    const fires=(current.fires??[]).map(fire=>{
      const before=same?previous.fires?.find(f=>f.id===fire.id):undefined;
      return {id:fire.id,x:fire.x,z:fire.z,level:fire.level,radius:before?mix(before.radius,fire.radius,alpha):fire.radius,startedAt:fire.startedAt,expires:fire.expires,molotov:fire.team===current.attackTeam};
    });
    this.fireFx.updateFires(fires,renderTime,LIVE_UTILITY_RULES.fireRadius,(x,z,near)=>{
      // Fire runs up to a wall or a bench; only what stands on that very spot keeps it off.
      const y=terrain.floorAt({x,z},near+.6),b=this.mapRuntime.definition.bounds;
      if(Math.abs(y-near)>1.25||x<b.clampMinX-.5||x>b.clampMaxX+.5||z<b.clampMinZ-.5||z>b.clampMaxZ+.5)return undefined;
      return this.mapRuntime.collisionSolidsAt({x,z}).some(w=>x>w.minX&&x<w.maxX&&z>w.minZ&&z<w.maxZ&&(w.baseY??0)<y+.25&&w.height>y+.12)?undefined:y;
    },(x,z)=>{const fire=fires.find(f=>f.x===x&&f.z===z);return terrain.groundHeight(fire??{x,z});});
    const torches:LiveTorchState[]=[];
    for(const player of players) {
      const view=this.actors.get(player.id),meta=view?.gunNode?.metadata as WeaponViewMetadata|undefined;
      if(player.hp<=0||player.equipped!=='incendiary'||!meta?.flame||meta.force!=='t')continue;
      torches.push({key:`hand-${player.id}`,anchor:meta.flame,kind:'rag',lit:this.ragLit(player,renderTime)});
    }
    for(const grenade of current.grenades) {
      if(grenade.kind!=='incendiary'||renderTime<grenade.releaseAt)continue;
      const meta=this.grenades.get(grenade.id)?.metadata as WeaponViewMetadata|undefined;
      if(meta?.flame)torches.push({key:`air-${grenade.id}`,anchor:meta.flame,kind:meta.force==='t'?'rag':'sparks',lit:true,wind:[-grenade.vx,-grenade.vy,-grenade.vz]});
    }
    const followed=players.find(p=>p.id===this.mainFollowedId),held=this.mainFpEnabled&&this.fpGunRoot?this.fpGunRoot.metadata as WeaponViewMetadata|undefined:undefined;
    if(followed&&held?.flame&&followed.equipped==='incendiary'&&followed.attacking) {
      torches.push({key:'first-rag',anchor:held.flame,kind:'rag',lit:this.ragLit(followed,renderTime),foreground:true});
      if(held.pinArm?.lighter)torches.push({key:'first-lighter',anchor:held.pinArm.lighter,kind:'lighter',lit:followed.utilityPrep?.phase==='pin'||renderTime-this.fpPinAt<.5,foreground:true});
    }
    this.fireFx.updateTorches(torches,elapsed);
    this.fireFx.updateBurning(players.filter(p=>p.hp>0).map(p=>({id:p.id,x:p.x,y:p.jumpY??terrain.groundHeight(p),z:p.z,crouch:!!p.crouch,
      close:this.mainFpEnabled&&p.id===this.mainFollowedId,burning:fires.some(f=>Math.hypot(f.x-p.x,f.z-p.z)<=f.radius&&renderTime<f.expires)})),elapsed);
  }
  /** The wick is alight from the moment the lighter reaches it until the bottle leaves the hand. */
  private ragLit(player:LivePlayer,renderTime:number):boolean {
    if(player.throwAt!==undefined&&player.throwKind==='incendiary'&&renderTime-player.throwAt>=0&&renderTime-player.throwAt<.3)return true;
    const prep=player.utilityPrep;
    return prep?.kind==='incendiary'&&(prep.phase==='ready'||(prep.phase==='pin'&&prep.releaseAt-renderTime<.62));
  }
  setCutawayRoofs(enabled:boolean):void {
    this.cutawayEnabled=enabled;
    for(const mesh of this.cutawayMeshes){
      if(!mesh.isDisposed())mesh.setEnabled(!enabled);
    }
  }
  setOverview(enabled:boolean):void {
    this.overviewEnabled=enabled;
  }
  setXray(enabled:boolean):void {this.xrayEnabled=enabled;}
  /** Orbit the followed player (model viewer). Takes effect in the 'free' camera mode; null returns to free flight. */
  setInspectOrbit(orbit:{yaw:number;pitch:number;distance:number;height:number}|null):void {this.inspectOrbit=orbit;}
  setCleanEnvironment(enabled:boolean):void {
    this.cleanEnvironment=enabled;
  }
  setDebugOverlays(enabled:boolean):void {
    this.debugEnabled=enabled;
    this.rebuildDebugOverlays();
  }
  private clearDebugOverlays():void {
    if(this.debugRoot){
      this.debugRoot.dispose(false,false);
      this.debugRoot=undefined;
    }
    for(const mat of this.debugMaterials)mat.dispose();
    this.debugMaterials=[];
  }
  private rebuildDebugOverlays():void {
    this.clearDebugOverlays();
    if(this.disposed||!this.debugEnabled)return;
    const root=new TransformNode('tactical-debug-root',this.scene);
    this.debugRoot=root;
    const makeMat=(name:string,hex:string,alpha=.86)=>{
      const m=new StandardMaterial(`dbg-${name}`,this.scene);
      const c=Color3.FromHexString(hex);
      m.diffuseColor=c;m.emissiveColor=c;m.disableLighting=true;m.alpha=alpha;
      this.debugMaterials.push(m);
      return m;
    };
    const matStreet=makeMat('nav-street','#38bdf8');
    const matUpper=makeMat('nav-upper','#f59e0b');
    const matCanal=makeMat('nav-canal','#14b8a6');
    const matPerch=makeMat('perch','#84cc16');
    const matSite=makeMat('site','#f97316',.72);
    const rt=this.mapRuntime;

    for(const [i,node] of rt.navNodes.entries()){
      const marker=MeshBuilder.CreateDisc(`dbg-nav-${i}`,{radius:.24,tessellation:8},this.scene);
      marker.rotation.x=Math.PI/2;
      marker.position.set(node.x,rt.terrain.groundHeight(node)+.16,node.z);
      marker.material=node.level==='upper'?matUpper:node.level==='canal'?matCanal:matStreet;
      marker.isPickable=false;marker.parent=root;
    }

    const lines:Vector3[][]=[];
    for(let i=0;i<rt.navNodes.length;i++){
      const a=rt.navNodes[i];
      const ay=rt.terrain.groundHeight(a)+.2;
      for(const j of rt.neighbors[i]??[]){
        if(j<=i)continue;
        const b=rt.navNodes[j];
        const by=rt.terrain.groundHeight(b)+.2;
        lines.push([new Vector3(a.x,ay,a.z),new Vector3(b.x,by,b.z)]);
      }
    }
    if(lines.length){
      const net=MeshBuilder.CreateLineSystem('dbg-nav-links',{lines},this.scene);
      net.color=new Color3(.22,.74,.97);
      net.alpha=.48;net.isPickable=false;net.parent=root;
    }

    for(const [site,pt] of Object.entries(rt.definition.sites) as ['A'|'B',{x:number;z:number}][]){
      const rad=rt.definition.siteRadii?.[site]??4.5;
      const ring=MeshBuilder.CreateTorus(`dbg-site-${site}`,{diameter:rad*2,thickness:.12,tessellation:36},this.scene);
      ring.position.set(pt.x,rt.terrain.groundHeight(pt)+.1,pt.z);
      ring.material=matSite;ring.isPickable=false;ring.parent=root;
    }

    for(const perch of rt.jumpablePerches){
      const ring=MeshBuilder.CreateTorus(`dbg-perch-${perch.id}`,{diameter:.82,thickness:.07,tessellation:16},this.scene);
      ring.position.set(perch.top.x,perch.height+.08,perch.top.z);ring.material=matPerch;ring.isPickable=false;ring.parent=root;
    }
  }
  private clearMapEnvironment():void {
    this.clearDebugOverlays();
    const skyDome=this.scene.getMeshByName('harbor-atmosphere-dome');
    if(skyDome){
      const skyMat=skyDome.material as StandardMaterial|null;
      skyMat?.emissiveTexture?.dispose();
      skyMat?.diffuseTexture?.dispose();
      skyMat?.dispose();
      skyDome.dispose();
    }
    for(const mesh of this.mapMeshes){
      this.shadows.removeShadowCaster(mesh);
      if(!mesh.isDisposed())mesh.dispose();
    }
    this.mapMeshes=[];
    for(const mesh of this.cutawayMeshes){
      this.shadows.removeShadowCaster(mesh);
      if(!mesh.isDisposed())mesh.dispose();
    }
    this.cutawayMeshes=[];
    for(const meshes of this.destructibleMeshes.values())for(const mesh of meshes){
      this.shadows.removeShadowCaster(mesh);
      if(!mesh.isDisposed())mesh.dispose();
    }
    this.destructibleMeshes.clear();
    this.mapTints?.dispose();this.mapTints=undefined;
    for(const tex of this.waterFlows)if(!this.mapTextures.includes(tex))tex.dispose();
    this.waterFlows=[];
    for(const tex of this.mapTextures)tex.dispose();
    this.mapTextures=[];
    for(const mat of this.mapMaterials)mat.dispose();
    this.mapMaterials=[];
    for(const light of this.mapLights)light.dispose();
    this.mapLights=[];
    for(const view of this.bloodMeshes.values())for(const splat of view.splats)splat.dispose();
    this.bloodMeshes.clear();
  }
  private buildMapEnvironment(runtime:LiveMapRuntime):void {
    this.clearMapEnvironment();
    this.mapRuntime=runtime;
    this.baseShadowResolution=runtime.id==='fontessa'?2048:1024;
    this.qualityState=createLiveRenderQualityState(this.baseShadowResolution);
    this.shadows.getShadowMap()?.resize(this.baseShadowResolution);
    this.mapTints=new LiveTintMaterials(this.scene,`${runtime.id}-tint`);
    this.freeControls.setBounds(runtime.definition.bounds);
    this.director=createDirectorState();
    this.directorKey='';
    this.previousCamera='';
    this.previousPipKey='';

    const atm=runtime.definition.atmosphere;
    buildLiveSky(this.scene,atm.sky);

    if(runtime.id==='fontessa'){
      this.scene.clearColor=new Color4(.74,.81,.82,1);
      this.scene.fogDensity=.0032;this.scene.fogColor=new Color3(.74,.81,.82);
      // Pale paving under a strong sky term sat ~1.5x brighter than the facades and clipped to a flat glow.
      // Less sky from above and more warm bounce from the street keep walls as bright while floors drop ~15%.
      this.skyLight.intensity=.62;this.skyLight.diffuse=new Color3(.8,.88,1);this.skyLight.groundColor=new Color3(.47,.41,.33);
      this.sunLight.intensity=1.04;this.sunLight.diffuse=new Color3(1,.91,.77);

      const staticStart=this.scene.meshes.length;
      const exhibition=true;
      this.skyLight.intensity=.74;this.skyLight.groundColor=new Color3(.56,.5,.4);
      const sun = runtime.definition.atmosphere.sunDirection;
      this.sunLight.direction.set(sun.x, sun.y, sun.z);this.sunLight.position.set(35,65,35);
      this.sunLight.diffuse.set(1,.94,.82);
      for(const [index,rect] of runtime.terrain.cutPavingRect(runtime.definition.bounds).entries()){
        const w=rect.maxX-rect.minX,d=rect.maxZ-rect.minZ;
        const floor=MeshBuilder.CreateGround(`village-paving-${index}`,{width:w,height:d},this.scene);floor.position.set((rect.minX+rect.maxX)/2,.003,(rect.minZ+rect.maxZ)/2);
        floor.setVerticesData('uv',[0,0,w/4,0,0,d/4,w/4,d/4]);floor.material=this.surfaces.material('gravel','#b0a58b');floor.receiveShadows=true;floor.isPickable=false;
      }
      const canalSegments=FONTESSA_EXHIBITION_CANAL_WATER_SURFACES;
      const riverMat=new StandardMaterial('canal-water',this.scene);riverMat.diffuseColor=new Color3(.17,.38,.34);riverMat.specularColor=new Color3(.65,.8,.75);riverMat.specularPower=92;riverMat.alpha=.96;
      this.mapMaterials.push(riverMat);
      for(const segment of canalSegments){
        const width=segment.maxX-segment.minX,cx=(segment.minX+segment.maxX)/2,depth=LIVE_RIVER.maxZ-LIVE_RIVER.minZ,cz=(LIVE_RIVER.minZ+LIVE_RIVER.maxZ)/2;
        const river=MeshBuilder.CreateGround(segment.name,{width,height:depth},this.scene);river.position.set(cx,LIVE_RIVER.waterY,cz);river.material=riverMat;river.isPickable=false;
        const riverBed=MeshBuilder.CreateGround(segment.bedName,{width,height:depth},this.scene);riverBed.position.set(cx,LIVE_RIVER.bedY,cz);riverBed.material=this.surfaces.material('stone','#697d69');riverBed.isPickable=false;
      }
      const flow=new DynamicTexture('river-flow-lines',{width:256,height:128},this.scene,false),flowContext=flow.getContext() as unknown as CanvasRenderingContext2D;flowContext.fillStyle='#3b756c';flowContext.fillRect(0,0,256,128);for(let i=0;i<22;i++){flowContext.strokeStyle=i%3?'#5a8d7d':'#83a493';flowContext.lineWidth=i%3?1:2;flowContext.beginPath();flowContext.moveTo((i*71)%256,(i*37)%128);flowContext.bezierCurveTo((i*71)%256+10,(i*37)%128+4,(i*71)%256+22,(i*37)%128-4,(i*71)%256+34,(i*37)%128);flowContext.stroke();}flow.update();flow.uScale=40;flow.vScale=1;riverMat.diffuseTexture=flow;
      this.waterFlows.push(flow);this.mapTextures.push(flow);
      for(const wall of [...runtime.definition.solids,...runtime.terrain.terrainSolids]) {
        if(wall.id.startsWith('garden-round-')||wall.id.startsWith('garden-tree-trunk')||wall.id.startsWith('garden-boulder')||wall.id==='bakery-oven'||wall.id.startsWith('bakery-drawn-')||wall.id.startsWith('market-drawn-')||wall.id.startsWith('bakery-door-')||wall.id.startsWith('bakery-arch-fill-')
          ||wall.id.startsWith('bakery-timber-leaf-')||wall.id.startsWith('mid-bridge-vault-')
          ||wall.id.startsWith('oven-lane-arch-fill-')||wall.id.startsWith('a-arcade-arch-fill-')||wall.id.startsWith('a-civic-arch-fill-')
          ||wall.id.startsWith('market-annex-arch-fill-')||wall.id.startsWith('bakery-entry-return-slice-')
          ||wall.id.startsWith('bakery-culvert-arch-fill-')||wall.id.startsWith('porta-civica-arch-fill-')
          ||wall.id.startsWith('sewer-vault-fill-')||wall.id==='sewer-cubby-pump'
          ||wall.id.startsWith('waterside-arch-fill-')||wall.id.startsWith('waterside-shop-gate-leaf-')||/^waterside-(sluice|shop|shed)-roof-/.test(wall.id))continue;
        // The fountain's visible radial geometry is built below; its rectangle is movement clearance only.
        if(wall.id==='b-fountain'||wall.id==='mid-window-front-pier-west'||(wall.id.startsWith('restaurant-table-')||wall.id.startsWith('restaurant-outside-table-'))||wall.id.startsWith('village-tree-')||wall.id.startsWith('village-bin-'))continue;
        let minX=wall.minX,maxX=wall.maxX,minZ=wall.minZ,maxZ=wall.maxZ,top=wall.height;
        const base=wall.baseY??0;
        if(wall.id==='mid-window-upper-gallery'){minX+=.13;maxX-=.09;maxZ-=.13;}
        else if(wall.id==='mid-window-upper-hall'){minX+=.13;maxX-=.09;}
        else if(wall.id==='mid-window-room-floor'){minX+=.13;maxX-=.13;minZ+=.13;}
        else if(wall.id.startsWith('mid-window-rear-stair-')){minX+=.03;maxX-=.02;}
        else if(wall.id.startsWith('mid-window-ct-interior-stair-')){minX+=.02;maxX-=.13;}
        else if(wall.id.startsWith('mid-window-side-stair-')||wall.id==='mid-window-side-passage-floor'){minZ+=.03;maxZ-=.03;}
        else if(wall.id.startsWith('canal-quay-')||wall.id.startsWith('canal-stair-landing-')){top=-.015;}
        // Render only the eave outside the Jade Lantern facade; its collision box reaches into the dining room.
        else if(wall.id==='restaurant-teal-awning'){minZ=Math.max(minZ,-29.35);}
        else if(exhibition&&wall.id==='mid-window-interior-gallery-rail-1'){top-=FONTESSA_STAIR_RAIL.copingDepth;}
        const width=maxX-minX,depth=maxZ-minZ,height=top-base;
        const design=wall.id.startsWith('village-terrace-stone-')?undefined:liveVillageAsset(wall.id);
        const kind:LiveSurface=wall.id==='b-apartments-roof'?'clay':design?.surface??'stone';
        // Canal access treads share the towpath grey-green; dressed Istrian-style stone reads as steps.
        const color=/^canal-(market-north|west|apartment)-stair-|^canal-stair-side-/.test(wall.id)?'#b0a58b':wall.color;
        const mesh=MeshBuilder.CreateBox(wall.id,{width,height,depth,faceUV:liveBoxSurfaceUV(width,height,depth,LIVE_SURFACE_METRES[kind]),wrap:LIVE_SURFACE_BOX_WRAP},this.scene);
        mesh.position.set((minX+maxX)/2,base+height/2,(minZ+maxZ)/2);mesh.material=this.surfaces.material(kind,color);
        // Posts thinner than a shadow texel alias into dashed, shimmering lines rather than shadows.
        mesh.isPickable=false;mesh.receiveShadows=true;if(top>.05&&Math.max(width,depth)>.11)this.shadows.addShadowCaster(mesh);mesh.freezeWorldMatrix();
        mesh.metadata={purpose:design?.purpose??'Walkable apartment stair or deck'};
        if(wall.cutawayGroup){mesh.setEnabled(!this.cutawayEnabled);this.cutawayMeshes.push(mesh);}
      }
      for(const mesh of buildLiveScenery(this.scene,color=>this.material(color),this.surfaces,{ exhibition })){
        if(mesh.metadata?.castShadow!==false&&Math.abs(mesh.position.x)<=42&&Math.abs(mesh.position.z)<=50&&!/paving|floor|court|road|street|cloth|plaque|paint/.test(mesh.name))this.shadows.addShadowCaster(mesh);
      }
      // Scenery roofs built over cutaway roof slabs hide together with them.
      for(const mesh of this.scene.meshes.slice(staticStart))if(mesh instanceof Mesh&&mesh.metadata?.cutawayRoof&&!this.cutawayMeshes.includes(mesh)){
        mesh.setEnabled(!this.cutawayEnabled);this.cutawayMeshes.push(mesh);
      }
      // Prebuild destructible panels (e.g. Forno / Piazza murder-hole shutter) once during map load; toggled by snapshot.
      for(const spec of runtime.definition.destructibles??[]){
        const s=spec.solid,w=s.maxX-s.minX,h=s.height-(s.baseY??0),d=s.maxZ-s.minZ;
        const cx=(s.minX+s.maxX)/2,cy=(s.baseY??0)+h/2,cz=(s.minZ+s.maxZ)/2;
        const group:Mesh[]=[];
        if(spec.look==='boards'){
          // Dark backing in the opening, planks nailed across the outer face and over the broken edges, a diagonal brace.
          const alongZ=d>=w,span=alongZ?d:w,face=alongZ?s.minX-.014:s.minZ-.014;
          const backing=MeshBuilder.CreateBox(`destructible-${spec.id}-backing`,{width:w,height:h,depth:d},this.scene);
          backing.position.set(cx,cy,cz);backing.material=this.surfaces.material('timber',s.color);
          backing.isPickable=false;backing.freezeWorldMatrix();group.push(backing);
          const planks=5,tone=['#7a5a3d','#6a4c33','#86654a','#5f452f','#735437'];
          const place=(mesh:Mesh,along:number,y:number,tilt:number,out=0)=>{
            if(alongZ){mesh.position.set(face-out,y,cz+along);mesh.rotation.x=tilt;}
            else{mesh.position.set(cx+along,y,face-out);mesh.rotation.z=tilt;}
            mesh.isPickable=false;mesh.receiveShadows=true;this.shadows.addShadowCaster(mesh);mesh.freezeWorldMatrix();group.push(mesh);
          };
          for(let i=0;i<planks;i++){
            const len=span+.22+((i*7)%3)*.05,wide=h/planks*1.08;
            const plank=MeshBuilder.CreateBox(`destructible-${spec.id}-plank-${i}`,
              alongZ?{width:.026,height:wide,depth:len}:{width:len,height:wide,depth:.026},this.scene);
            plank.material=this.surfaces.material('timber',tone[i%tone.length]);
            place(plank,((i*5)%3-1)*.05,(s.baseY??0)+h*(i+.5)/planks,((i*3)%5-2)*.035);
            for(const end of [-1,1]){
              const nail=MeshBuilder.CreateBox(`destructible-${spec.id}-nail-${i}-${end}`,{width:.02,height:.02,depth:.02},this.scene);
              nail.material=this.surfaces.material('metal','#3b3a35');
              place(nail,end*(span/2+.06),(s.baseY??0)+h*(i+.5)/planks,0,.016);
            }
          }
          const brace=MeshBuilder.CreateBox(`destructible-${spec.id}-brace`,
            alongZ?{width:.026,height:.15,depth:Math.hypot(span,h)*.92}:{width:Math.hypot(span,h)*.92,height:.15,depth:.026},this.scene);
          brace.material=this.surfaces.material('timber','#8a6a4c');
          place(brace,0,cy,Math.atan2(h,span)*(alongZ?1:-1),.028);
          this.destructibleMeshes.set(spec.id,group);
          continue;
        }
        const panel=MeshBuilder.CreateBox(`destructible-${spec.id}-panel`,{width:w,height:h,depth:d},this.scene);
        panel.position.set(cx,cy,cz);
        panel.material=this.surfaces.material(spec.material==='metal'?'metal':'timber',s.color);
        panel.isPickable=false;panel.receiveShadows=true;this.shadows.addShadowCaster(panel);panel.freezeWorldMatrix();
        group.push(panel);
        const alongZ=d>=w;
        const slats=6;
        for(let i=0;i<slats;i++){
          const sy=(s.baseY??0)+h*(i+.5)/slats;
          const slat=MeshBuilder.CreateBox(`destructible-${spec.id}-slat-${i}`,{
            width:alongZ?w+.035:w-.08,height:h/slats*.52,depth:alongZ?d-.08:d+.035,
          },this.scene);
          slat.position.set(cx,sy,cz);
          slat.material=this.surfaces.material('timber',i%2?'#8c6848':'#705136');
          slat.isPickable=false;slat.receiveShadows=true;slat.freezeWorldMatrix();
          group.push(slat);
        }
        const strap=MeshBuilder.CreateBox(`destructible-${spec.id}-strap`,{
          width:alongZ?w+.045:w-.04,height:.07,depth:alongZ?d-.04:d+.045,
        },this.scene);
        strap.position.set(cx,cy,cz);
        strap.material=this.surfaces.material('metal','#474e47');
        strap.isPickable=false;strap.freezeWorldMatrix();
        group.push(strap);
        this.destructibleMeshes.set(spec.id,group);
      }
      const mosaicTexture=new DynamicTexture('b-basin-blue-mosaic',{width:512,height:512},this.scene,false);
      this.mapTextures.push(mosaicTexture);
      const mosaicContext=mosaicTexture.getContext() as unknown as CanvasRenderingContext2D;
      const tileColors=exhibition?['#9d846c','#ad9479','#a38870','#a99478','#b39a82']
        :['#28648a','#34789a','#3d81a0','#2d6b91','#4a87a1'];
      mosaicContext.fillStyle='#c6c1af';mosaicContext.fillRect(0,0,512,512);
      for(let row=0;row<16;row++)for(let column=0;column<16;column++) {
        const x=column*32,y=row*32,shade=(row*7+column*11)%tileColors.length;
        mosaicContext.fillStyle=tileColors[shade];mosaicContext.fillRect(x+2,y+2,28,28);
        mosaicContext.strokeStyle='#b6b4a8';mosaicContext.lineWidth=1;mosaicContext.strokeRect(x+2.5,y+2.5,27,27);
        if(row%4===1&&column%4===1) {
          mosaicContext.fillStyle='#bac8bd';mosaicContext.beginPath();mosaicContext.moveTo(x+16,y+7);mosaicContext.lineTo(x+25,y+16);mosaicContext.lineTo(x+16,y+25);mosaicContext.lineTo(x+7,y+16);mosaicContext.closePath();mosaicContext.fill();
          mosaicContext.fillStyle='#597f88';mosaicContext.fillRect(x+14,y+14,4,4);
        }
      }
      mosaicTexture.update();mosaicTexture.uScale=2;mosaicTexture.vScale=2;
      mosaicTexture.wrapU=mosaicTexture.wrapV=Texture.WRAP_ADDRESSMODE;mosaicTexture.anisotropicFilteringLevel=8;
      const mosaicMaterial=new StandardMaterial('b-basin-mosaic-material',this.scene);
      mosaicMaterial.diffuseTexture=mosaicTexture;mosaicMaterial.specularColor=new Color3(.13,.16,.16);
      if(exhibition)mosaicMaterial.zOffset=-5;
      this.mapMaterials.push(mosaicMaterial);
      for(const [site,position] of Object.entries(runtime.definition.sites)) {
        const siteSize=site==='B'?6.2:8.5;
        const pad=MeshBuilder.CreateGround(`site-${site}`,{width:siteSize,height:siteSize},this.scene);pad.position.set(position.x,runtime.terrain.groundHeight(position)+.025,position.z);pad.material=site==='B'?mosaicMaterial:this.surfaces.material('paving','#d0c5aa');pad.receiveShadows=true;pad.isPickable=false;
        if(site==='A'){const repeat=siteSize/LIVE_SURFACE_METRES.paving;pad.setVerticesData('uv',[0,0,repeat,0,0,repeat,repeat,repeat]);}
        if(site==='B')for(const [edgeX,edgeZ,width,depth] of [
          [position.x,position.z-2.96,6.2,.28],[position.x,position.z+2.96,6.2,.28],
          [position.x-2.96,position.z,.28,6.2],[position.x+2.96,position.z,.28,6.2],
        ] as [number,number,number,number][]) {
          const border=MeshBuilder.CreateBox(`b-basin-stone-border-${edgeX}-${edgeZ}`,{width,height:.018,depth},this.scene);
          border.position.set(edgeX,.04,edgeZ);border.material=this.material(exhibition?'#9d8468':'#d2c7ad');border.isPickable=false;border.receiveShadows=true;
        }
      }
      // Static batching disposes its source meshes. Keep the meshes controlled by live state addressable.
      const toggledMeshes=new Set<Mesh>(this.cutawayMeshes);
      for(const meshes of this.destructibleMeshes.values())for(const mesh of meshes)toggledMeshes.add(mesh);
      batchStaticLiveGeometry(this.scene.meshes.slice(staticStart).filter((mesh):mesh is Mesh=>mesh instanceof Mesh&&!toggledMeshes.has(mesh)),this.shadows,this.mapTints);
      this.mapMeshes=this.scene.meshes.slice(staticStart).filter((mesh):mesh is Mesh=>mesh instanceof Mesh);
    } else {
      const fogColor=Color3.FromHexString(atm.fogHex);
      this.scene.clearColor=new Color4(fogColor.r,fogColor.g,fogColor.b,1);
      this.scene.fogColor=fogColor;this.scene.fogDensity=atm.fogDensity;
      this.skyLight.intensity=atm.hemiIntensity;
      this.skyLight.diffuse=Color3.FromHexString(atm.hemiSkyHex);
      this.skyLight.groundColor=Color3.FromHexString(atm.hemiGroundHex);
      const sd=atm.sunDirection;
      this.sunLight.direction=new Vector3(sd.x,sd.y,sd.z).normalize();
      this.sunLight.position=new Vector3(-sd.x*68,82,-sd.z*68);
      this.sunLight.intensity=atm.sunIntensity;
      this.sunLight.diffuse=Color3.FromHexString(atm.sunHex);

      const staticStart=this.scene.meshes.length;
      if(runtime.id==='spillway'){
        this.scene.clearColor=new Color4(.259,.267,.278,1);
        const built=buildSpillwayScenery(this.scene,color=>this.material(color),this.surfaces,this.mapTints);
        for(const mesh of built.cutawayMeshes){
          mesh.setEnabled(!this.cutawayEnabled);
          this.cutawayMeshes.push(mesh);
        }
        for(const caster of built.shadowCasters)this.shadows.addShadowCaster(caster);
        this.waterFlows.push(...built.waterTextures);
        this.mapTextures.push(...built.waterTextures,...built.disposableTextures);
        this.mapMaterials.push(...built.disposableMaterials);
        this.mapLights.push(...built.lights);
      } else {
        const baseHoles=SPILLWAY_SHALLOW_WATERS;
        for(const [index,rect] of cutRectHoles({minX:-120,maxX:120,minZ:-120,maxZ:120},baseHoles).entries()){
          const w=rect.maxX-rect.minX,d=rect.maxZ-rect.minZ;
          const floor=MeshBuilder.CreateGround(`${runtime.id}-ground-${index}`,{width:w,height:d},this.scene);
          floor.position.set((rect.minX+rect.maxX)/2,-.002,(rect.minZ+rect.maxZ)/2);
          const uScale=LIVE_SURFACE_METRES[atm.baseGroundSurface];
          floor.setVerticesData('uv',[0,0,w/uScale,0,0,d/uScale,w/uScale,d/uScale]);
          floor.material=this.surfaces.material(atm.baseGroundSurface,atm.baseGroundHex);
          floor.receiveShadows=true;floor.isPickable=false;
        }

        const staticCandidates:Mesh[]=[];
        for(const wall of [...runtime.definition.solids,...runtime.terrain.terrainSolids]){
          if(SPILLWAY_SCULPTED_SOLIDS.has(wall.id))continue;
          const base=wall.baseY??0,height=wall.height-base;
          if(height<=.005)continue;
          const width=wall.maxX-wall.minX,depth=wall.maxZ-wall.minZ;
          const design=runtime.definition.resolveAssetStyle?.(wall.id);
          const kind=toRenderSurface(wall.surface??design?.surface,'concrete');
          const hex=wall.color||design?.color||'#8c9092';
          const mesh=MeshBuilder.CreateBox(wall.id,{width,height,depth,faceUV:liveBoxSurfaceUV(width,height,depth,LIVE_SURFACE_METRES[kind]),wrap:LIVE_SURFACE_BOX_WRAP},this.scene);
          mesh.position.set((wall.minX+wall.maxX)/2,base+height/2,(wall.minZ+wall.maxZ)/2);
          mesh.material=this.surfaces.material(kind,hex);
          mesh.isPickable=false;mesh.receiveShadows=true;
          if(wall.height>.05)this.shadows.addShadowCaster(mesh);
          mesh.freezeWorldMatrix();
          if(design?.purpose)mesh.metadata={purpose:design.purpose};
          if(wall.cutawayGroup){
            mesh.setEnabled(!this.cutawayEnabled);
            this.cutawayMeshes.push(mesh);
          } else {
            staticCandidates.push(mesh);
          }
        }
        batchStaticLiveGeometry(staticCandidates,this.shadows,this.mapTints);
      }
      this.mapMeshes=this.scene.meshes.slice(staticStart).filter((mesh):mesh is Mesh=>mesh instanceof Mesh);
    }
    // Water and glass draw before smoke, so smoke covers them; solid pieces are what smoke ends against.
    for(const mesh of this.mapMeshes)if(mesh.material?.needAlphaBlending())mesh.alphaIndex=LIVE_GROUND_ALPHA_INDEX;
    const b=runtime.definition.bounds;
    this.volumeDepth.setStatic(this.mapMeshes,this.cutawayMeshes,{minX:b.minX-8,maxX:b.maxX+8,minZ:b.minZ-8,maxZ:b.maxZ+8});
    this.fitSunShadowFrustum();
    this.rebuildDebugOverlays();
  }
  /**
   * The sun and the map's casters never move, so the shadow frustum is fitted once per map instead of Babylon
   * re-walking every caster's bounds each frame. It fits the casters' vertices rather than their bounding boxes:
   * a merged batch's box is far larger than its pieces, which would coarsen every shadow texel. The playable
   * area is included so players keep their shadows anywhere they can stand.
   */
  private fitSunShadowFrustum():void {
    const light=this.sunLight,direction=light.direction.normalizeToNew();
    // Babylon's shadow generator nudges a perfectly vertical sun the same way.
    if(Math.abs(Vector3.Dot(direction,Vector3.Up()))===1)direction.z=1e-13;
    const view=Matrix.LookAtLH(light.position,light.position.add(direction),Vector3.Up()),point=new Vector3(),projected=new Vector3();
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    const include=(x:number,y:number,z:number,toLight:Matrix)=>{
      point.set(x,y,z);Vector3.TransformCoordinatesToRef(point,toLight,projected);
      if(projected.x<left)left=projected.x;if(projected.x>right)right=projected.x;
      if(projected.y<bottom)bottom=projected.y;if(projected.y>top)top=projected.y;
    };
    for(const mesh of this.shadows.getShadowMap()?.renderList??[]){
      const positions=mesh.getVerticesData(VertexBuffer.PositionKind);
      if(!positions)continue;
      const toLight=mesh.computeWorldMatrix(true).multiply(view);
      for(let i=0;i<positions.length;i+=3)include(positions[i],positions[i+1],positions[i+2],toLight);
    }
    const b=this.mapRuntime.definition.bounds;
    for(const x of [b.clampMinX,b.clampMaxX])for(const y of [-1,6])for(const z of [b.clampMinZ,b.clampMaxZ])include(x,y,z,view);
    light.autoUpdateExtends=false;
    if(Number.isFinite(left+right+bottom+top)){light.orthoLeft=left;light.orthoRight=right;light.orthoBottom=bottom;light.orthoTop=top;}
    else light.orthoLeft=Number.MAX_VALUE;
  }
  /** Load both visible bodies before the broadcast starts its simulation clock. */
  async prepareOperatives(players:readonly LivePlayer[]=[]):Promise<void> {
    await this.operativeRigs.prepare();
    let ctSlot=0,tSlot=0;
    for(const player of players){
      // Stage one body per loading frame; no procedural body is displayed between attachments.
      if(typeof requestAnimationFrame==='function')await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
      if(this.disposed)return;
      const variant=player.attacking?tSlot++:ctSlot++;
      const view=this.createActorView(player,variant);
      view.operative.root.setEnabled(false);
      this.actors.set(player.id,view);
    }
    if (!players.length) return;
    const prepared = new Set<number>();
    for (const view of this.actors.values()) {
      for (const mesh of view.operative.rigged?.meshes ?? []) {
        const material = mesh.material;
        if (!material || prepared.has(material.uniqueId)) continue;
        prepared.add(material.uniqueId);
        await material.forceCompilationAsync(mesh);
        if (this.disposed) return;
      }
    }
    // Stage one equipment family per loading frame. Copies share the template's GPU buffers.
    const items: LiveEquippedWeapon[] = [...Object.keys(LIVE_WEAPONS) as LiveEquippedWeapon[], 'bomb', 'knife', 'flash', 'he', 'smoke', 'incendiary'];
    for (const item of items) {
      if (typeof requestAnimationFrame === 'function') await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      if (this.disposed) return;
      const count = item === 'flash' || item === 'he' || item === 'smoke' ? players.length * 2
        : item === 'knife' || item === 'incendiary' ? players.length : 3;
      const copies = Array.from({length:count}, (_, i) => this.kit.take(item, i % 2 === 1, 'spare-' + item));
      for (const copy of copies) this.kit.release(copy);
      if (this.spareMarkers.length < players.length * 2) this.spareMarkers.push(this.dropMarker());
    }
  }
  private createActorView(player:LivePlayer,variantHint?:number):ActorView {
    const force=player.attacking?'t':'ct';
    const operative=createTacticalOperativeMesh(force,player.id,this.scene,hex=>this.material(hex),variantHint);
    if(!this.attachRiggedModelIfReady(operative,force,player.id))throw new Error(`The ${force.toUpperCase()} 3D model is not ready.`);
    const terrain = this.mapRuntime.terrain;
    return {operative, force, stairsAt: player => terrain.onStairs(player), floorAt: (x, z, y, level) => {
      const point = { x, z, level };
      return terrain.onStairs(point) ? terrain.groundHeight(point) : terrain.floorAt(point, y);
    }};
  }
  /** Attach the loaded skinned body and its two shadow casters to the handling anchors. */
  private attachRiggedModelIfReady(operative:OperativeView,force:'ct'|'t',id:string):boolean {
    if(operative.rigged)return true;
    if(!this.operativeRigs?.isReady(force))return false;
    const rigged=this.operativeRigs.instantiate(force,id);
    if(!rigged)return false;
    rigged.root.parent=operative.root;
    rigged.root.position.set(0,0,0);
    for(const caster of rigged.shadowCasters)this.shadows?.addShadowCaster(caster);
    attachCarriedUtilityToRig(rigged,operative.utilityCarry);
    operative.magazine.material=this.material('#2b3138');
    operative.magazine.scaling.set(.55,.92,1.05);
    operative.xrayMeshes=createLiveXrayMeshes(rigged,force==='ct'?this.xrayMatCT:this.xrayMatT);
    operative.rigged=rigged;
    return true;
  }
  private disposeOperativeView(operative:OperativeView):void {
    for(const mesh of operative.xrayMeshes??[])mesh.dispose(false,false);
    operative.xrayMeshes=undefined;
    if(operative.rigged){
      for(const mesh of operative.rigged.meshes)this.shadows?.removeShadowCaster(mesh);
      operative.rigged.dispose();
      operative.rigged=undefined;
    }
    for(const mesh of operative.root.getChildMeshes())this.shadows?.removeShadowCaster(mesh);
    operative.root.dispose();
  }
  /** Held, dropped and thrown equipment: one draw per material look; the pistol slide and pull ring still move. */
  private compactEquipment<T extends TransformNode>(root:T):T {
    const slide=(root.metadata as WeaponViewMetadata|undefined)?.slide;
    compactLiveRig(root,this.rigTints,mesh=>mesh===slide||mesh.name.endsWith('-grenade-pull-ring')||mesh.name.endsWith('-grenade-spoon'));
    return root;
  }
  private material(hex:string):StandardMaterial {
    const existing=this.materials.get(hex);if(existing)return existing;
    const lower=hex.toLowerCase();
    const material=new StandardMaterial(hex,this.scene);
    material.diffuseColor=Color3.FromHexString(hex);
    const micro=this.ensureMicroNormal();
    if(micro)material.bumpTexture=micro;
    if(['#172832','#1b232c','#38bdf8','#7dd3fc','#eab308','#14181e','#181c24','#1f2937'].includes(lower)){
      material.specularColor=new Color3(.52,.58,.64);material.specularPower=96;
    }else if(['#1a1c20','#262b31','#2d3238','#8a9199','#64748b','#94a3b8','#71717a','#819098','#52616a','#667279'].includes(lower)){
      material.specularColor=new Color3(.26,.28,.31);material.specularPower=52;
    }else if(['#4e3725','#5e3422'].includes(lower)){
      material.specularColor=new Color3(.15,.11,.07);material.specularPower=28;
    }else if(['#c99772','#d4a37d','#bc8863','#c48f6a','#a57250','#b8845f','#cf9e79','#d6a885','#be8962','#d8ab87','#b37d58','#e0ba99','#9d6a49'].includes(lower)){
      material.specularColor=new Color3(.10,.08,.07);material.specularPower=22;
      material.emissiveColor=material.diffuseColor.scale(.06);
    }else{
      material.specularColor=new Color3(.06,.06,.07);material.specularPower=16;
    }
    this.materials.set(hex,material);return material;
  }
  private microNormal?:DynamicTexture;
  private ensureMicroNormal():DynamicTexture|undefined {
    if(this.microNormal)return this.microNormal;
    const tex=new DynamicTexture('operative-micro-normal',64,this.scene,true,Texture.TRILINEAR_SAMPLINGMODE);
    const ctx=tex.getContext() as unknown as CanvasRenderingContext2D|undefined;
    if(!ctx||typeof ctx.createImageData!=='function'){tex.dispose();return undefined;}
    const pixels=ctx.createImageData(64,64);
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      let h=((Math.imul(x+17,374761393)^Math.imul(y+53,668265263))>>>0);
      h=Math.imul(h^(h>>>13),1274126177);
      const v=((h^(h>>>16))>>>0)/4294967295-.5;
      const at=(y*64+x)*4;
      pixels.data[at]=Math.round(128+v*26);
      pixels.data[at+1]=Math.round(128+((x^y)&1?10:-10)+v*22);
      pixels.data[at+2]=250;
      pixels.data[at+3]=255;
    }
    ctx.putImageData(pixels,0,0);tex.update(false);
    tex.gammaSpace=false;tex.level=.14;tex.uScale=tex.vScale=6;
    tex.wrapU=tex.wrapV=Texture.WRAP_ADDRESSMODE;
    this.microNormal=tex;
    return tex;
  }
  private smokeVolumeTexture():DynamicTexture {
    if(this.smokeTexture)return this.smokeTexture;
    const texture=new DynamicTexture('smoke-volume-cloud-texture',{width:256,height:256},this.scene,false);
    texture.hasAlpha=true;
    const ctx=texture.getContext() as unknown as CanvasRenderingContext2D;
    ctx.clearRect(0,0,256,256);
    let state=0x51f15e;
    const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<72;i++){
      const x=30+random()*196,y=30+random()*196,radius=18+random()*42;
      const gradient=ctx.createRadialGradient(x,y,0,x,y,radius);
      gradient.addColorStop(0,`rgba(255,255,255,${.48+random()*.28})`);
      gradient.addColorStop(.55,'rgba(255,255,255,.32)');
      gradient.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
    }
    ctx.globalCompositeOperation='destination-in';
    const edge=ctx.createRadialGradient(128,128,28,128,128,132);
    edge.addColorStop(0,'rgba(255,255,255,.96)');edge.addColorStop(.68,'rgba(255,255,255,.78)');edge.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=edge;ctx.fillRect(0,0,256,256);ctx.globalCompositeOperation='source-over';
    texture.update();this.smokeTexture=texture;return texture;
  }
  setPipViewport(rect:NormalizedViewport|null) {
    this.pipViewport=rect;
    if(rect){
      this.pipCamera.viewport.x=rect.x;
      this.pipCamera.viewport.y=rect.y;
      this.pipCamera.viewport.width=rect.width;
      this.pipCamera.viewport.height=rect.height;
    }
  }
  resizeNow() {
    if(!this.disposed)this.engine.resize();
  }
  private createMuzzleFlash(name:string,socket:TransformNode):Mesh {
    return this.shotEffects.flash(name,socket);
  }

  private clearGrenadeLineups(): void {
    for (const view of this.grenadeLineups.values()) {
      view.tube.dispose();
      view.line.dispose();
      view.ring.dispose();
      view.material.dispose();
    }
    this.grenadeLineups.clear();
    this.grenadeOrigins.clear();
  }
  /** Builds a released utility's trail once from its whole flight; it is drawn as a moving window, never rebuilt. */
  private ensureGrenadeLineup(key: string, grenade: LiveGrenade, startTime: number, detonateAt: number, isAttack: boolean, kind: LiveGrenadeKind): GrenadeTrailView | undefined {
    const existing = this.grenadeLineups.get(key);
    if (existing && Math.abs(existing.detonateAt - detonateAt) < 1e-6) return existing;
    const times: number[] = [];
    const points = computeLiveGrenadeTrajectoryPoints({ ...grenade, detonateAt }, startTime, detonateAt, this.mapRuntime, times);
    if (points.length < 2) return existing;
    const distance = [0];
    for (let i = 1; i < points.length; i++) distance.push(distance[i - 1] + Vector3.Distance(points[i - 1], points[i]));
    if (existing) {
      // The flight changed (an earlier detonation): keep the meshes and swap in the new flight.
      Object.assign(existing, { points, times, distance, detonateAt });
      return existing;
    }
    const glowHex = isAttack ? '#fb7185' : '#60a5fa';
    const coreHex = kind === 'flash' ? '#fef9c3' : kind === 'incendiary' ? '#fed7aa' : kind === 'he' ? '#fecaca' : isAttack ? '#ffe4e6' : '#e0f2fe';
    const linePath = Array.from({ length: TRAIL_LINE_POINTS }, () => points[0].clone());
    const tubePath = Array.from({ length: TRAIL_TUBE_POINTS }, () => points[0].clone());
    const view: GrenadeTrailView = { points, times, distance, detonateAt, linePath, tubePath } as GrenadeTrailView;
    const lastDistance = distance[distance.length - 1];
    sampleTrail(view, 0, lastDistance, linePath);
    sampleTrail(view, lastDistance * (1 - TRAIL_TUBE_SHARE), lastDistance, tubePath);
    const material = new StandardMaterial(`lineup-mat-${key}`, this.scene);
    const glowColor = Color3.FromHexString(glowHex);
    material.diffuseColor = glowColor;
    material.emissiveColor = glowColor;
    material.disableLighting = true;
    material.disableDepthWrite = true;
    material.alpha = 0.72;
    const tube = MeshBuilder.CreateTube(`lineup-tube-${key}`, { path: tubePath, radius: 0.032, tessellation: 6, updatable: true }, this.scene);
    tube.material = material;
    tube.isPickable = false;
    tube.alwaysSelectAsActiveMesh = true;
    // The core line is clear at its tail and solid at the projectile, so the trail thins away behind it.
    const core = Color3.FromHexString(coreHex);
    const colors = linePath.map((_, i) => new Color4(core.r, core.g, core.b, .96 * (i / (TRAIL_LINE_POINTS - 1)) ** 1.4));
    const line = MeshBuilder.CreateLines(`lineup-core-${key}`, { points: linePath, colors, useVertexAlpha: true, updatable: true }, this.scene);
    line.isPickable = false;
    line.alwaysSelectAsActiveMesh = true;
    const end = points[points.length - 1];
    const ring = MeshBuilder.CreateTorus(`lineup-ring-${key}`, { diameter: 0.68, thickness: 0.042, tessellation: 20 }, this.scene);
    ring.position.set(end.x, end.y + 0.03, end.z);
    ring.material = material;
    ring.isPickable = false;
    ring.alwaysSelectAsActiveMesh = true;
    Object.assign(view, { tube, line, ring, material });
    this.grenadeLineups.set(key, view);
    return view;
  }
  private disposeGrenadeLineup(key: string, view: GrenadeTrailView): void {
    view.tube.dispose();
    view.line.dispose();
    view.ring.dispose();
    view.material.dispose();
    this.grenadeLineups.delete(key);
  }
  private updateGrenadeLineups(current: LiveSnapshot, renderTime: number): void {
    if (current.round !== this.lineupRound || current.time < this.lineupTime - 1e-4) {
      this.clearGrenadeLineups();
    }
    this.lineupRound = current.round;
    this.lineupTime = current.time;
    const liveIds = new Set(current.grenades.map(g => g.id));
    for (const id of this.grenadeOrigins.keys()) {
      if (!liveIds.has(id)) this.grenadeOrigins.delete(id);
    }
    for (const grenade of current.grenades) {
      if (!this.grenadeOrigins.has(grenade.id)) {
        this.grenadeOrigins.set(grenade.id, { origin: { ...grenade }, originTime: Math.max(current.time, grenade.releaseAt) });
      }
    }
    for (const grenade of current.grenades) {
      // Nothing is drawn before release, or at the instant of release (no forecast of the flight).
      if (renderTime <= grenade.releaseAt + 1e-6) continue;
      const originEntry = this.grenadeOrigins.get(grenade.id)!;
      this.ensureGrenadeLineup(`grenade:${grenade.id}`, originEntry.origin, originEntry.originTime, grenade.detonateAt, grenade.team === current.attackTeam, grenade.kind);
    }
    // Every trail, flying or detonated, shows only the last GRENADE_TRAIL_SECONDS of flight up to the projectile,
    // so it fades away from its tail and is gone a second after the detonation.
    for (const [key, view] of this.grenadeLineups) {
      const head = trailDistanceAt(view, Math.min(renderTime, view.detonateAt));
      const tail = trailDistanceAt(view, renderTime - GRENADE_TRAIL_SECONDS);
      if (renderTime - GRENADE_TRAIL_SECONDS >= view.times[view.times.length - 1]) { this.disposeGrenadeLineup(key, view); continue; }
      const visible = head - tail > .05;
      view.tube.setEnabled(visible);
      view.line.setEnabled(visible);
      view.ring.setEnabled(renderTime >= view.detonateAt - 0.22);
      if (!visible) continue;
      sampleTrail(view, tail, head, view.linePath);
      sampleTrail(view, mix(tail, head, 1 - TRAIL_TUBE_SHARE), head, view.tubePath);
      MeshBuilder.CreateLines(`lineup-core-${key}`, { points: view.linePath, instance: view.line }, this.scene);
      MeshBuilder.CreateTube(`lineup-tube-${key}`, { path: view.tubePath, instance: view.tube }, this.scene);
    }
  }

  private resetOperativeMotion(o:OperativeView,resetStride=false):void {
    o.hasMotion=false;o.crouchPose=0;o.stairY=undefined;
    o.impactAt = undefined;
    o.impactStrength = undefined;
    o.jumpLead = undefined;
    o.landSquash = 0;
    o.wasAirborne=false;o.prevJumpY=0;o.lastAirVel=0;o.flinch=0;o.flinchDir=undefined;o.lastHp=undefined;
    o.utilityPinAt=undefined;
    o.locomotion=undefined;o.feetYaw=undefined;o.torsoTwist=0;o.lowerBody=undefined;o.inertia=undefined;
    if(resetStride)o.stridePhase=0;
    if(o.poseMemory)o.poseMemory.initialized=false;
    if(o.rigged){o.rigged.feet.initialized=false;o.rigged.knifeBlend=0;}
  }
  private updateCorpses(current:LiveSnapshot,playerVariants:Map<string,number>):void {
    const delta=Math.max(0,Math.min(.1,current.time-this.corpseTime));this.corpseTime=current.time;
    for(const [id,view] of this.corpseViews)if(!current.corpses?.some(c=>c.id===id)){
      const o=view.operative;
      if(view.borrowed){
        o.root.setEnabled(false);o.root.position.setAll(0);o.root.rotation.setAll(0);
        o.spine.position.set(0,1.05,0);o.headPivot.position.set(0,1.54,0);
        o.leftArmPivot.position.set(-SHOULDER_X,1.29,0);o.rightArmPivot.position.set(SHOULDER_X,1.29,0);
        o.leftLegPivot.position.set(-.105,.74,0);o.rightLegPivot.position.set(.105,.74,0);
        for(const [joint,parent,y] of [[o.leftElbowPivot,o.leftArmPivot,-.25],[o.rightElbowPivot,o.rightArmPivot,-.25],[o.leftKneePivot,o.leftLegPivot,-.36],[o.rightKneePivot,o.rightLegPivot,-.36]] as const){joint.parent=parent;joint.position.set(0,y,0);}
        for(const pivot of [o.spine,o.headPivot,o.leftArmPivot,o.rightArmPivot,o.leftElbowPivot,o.rightElbowPivot,o.leftLegPivot,o.rightLegPivot,o.leftKneePivot,o.rightKneePivot])pivot.rotation.setAll(0);
        if(o.rigged)resetRiggedOperativeTransform(o.rigged);
        this.resetOperativeMotion(o);
      }else{this.disposeOperativeView(o);}
      this.corpseViews.delete(id);
    }
    for(const corpse of current.corpses??[]){
      let view=this.corpseViews.get(corpse.id);
      if(!view){const existing=this.actors.get(corpse.playerId)?.operative;
        const variantHint=existing?.variantIndex??playerVariants.get(corpse.playerId);
        let operative=existing;
        if(!operative){
          const cForce=corpse.attacking?'t':'ct';
          operative=createTacticalOperativeMesh(cForce,`body-${corpse.id}`,this.scene,hex=>this.material(hex),variantHint);
          if(!this.attachRiggedModelIfReady(operative,cForce,`body-${corpse.id}`))throw new Error(`The ${cForce.toUpperCase()} corpse model is not ready.`);
        }
        // Start the fall from the pose the player died in (borrowed live rig) instead of a rest pose.
        const pose=existing&&existing.root.isEnabled()?captureOperativeRagdollPose(existing):undefined;
        operative.root.position.setAll(0);operative.root.rotation.setAll(0);operative.root.setEnabled(true);
        for(const pivot of [operative.leftElbowPivot,operative.rightElbowPivot,operative.leftKneePivot,operative.rightKneePivot])pivot.parent=operative.root;
        operative.magazine.setEnabled(false);view={operative,rag:createLiveRagdoll(corpse,this.mapRuntime,pose),borrowed:!!existing};this.corpseViews.set(corpse.id,view);
      }
      if(view.rag.age>4)continue;
      stepLiveRagdoll(view.rag,delta);const p=view.rag.points,o=view.operative;
      if(o.rigged)applyRagdollToRiggedOperative(o.rigged,view.rag);
    }
  }
  private updateBloodMarks(current:LiveSnapshot) {
    const marks=current.bloodMarks??[],ids=new Set(marks.map(mark=>mark.id));
    for(const [id,view] of this.bloodMeshes)if(!ids.has(id)){for(const splat of view.splats)splat.dispose();this.bloodMeshes.delete(id);}
    if(marks.length&&!this.bloodMaterials.length){
      for(const [index,hex] of ['#55181c','#792128','#a33a3c'].entries()){
        const material=new StandardMaterial(`round-blood-${index}`,this.scene);
        material.diffuseColor=Color3.FromHexString(hex);material.emissiveColor=Color3.FromHexString(hex).scale(.18);
        material.alpha=.76;material.disableLighting=true;material.disableDepthWrite=true;material.zOffset=-2;material.backFaceCulling=false;
        this.bloodMaterials.push(material);
      }
    }
    for(const mark of marks){
      if(this.bloodMeshes.has(mark.id))continue;
      const splats:Mesh[]=[];
      for(let index=0;index<4;index++){
        const angle=(mark.id*1.731+index*2.399)% (Math.PI*2);
        const reach=index===0?0:mark.radius*(.25+((mark.id+index*3)%7)/12);
        const size=mark.radius*(index===0 ? .9 : .24+((mark.id+index)%4)*.055);
        const splat=MeshBuilder.CreateDisc(`blood-${mark.id}-${index}`,{radius:1,tessellation:14},this.scene);
        splat.rotation.x=Math.PI/2;splat.position.set(mark.x+Math.cos(angle)*reach,this.mapRuntime.terrain.groundHeight(mark)+.036+index*.0018,mark.z+Math.sin(angle)*reach);
        splat.scaling.set(size*(index===0?1.25:.72),size*(index===0 ? .72 : .5),1);
        splat.material=this.bloodMaterials[(mark.id+index+(mark.region==='head'?1:0))%this.bloodMaterials.length];
        splat.isPickable=false;splat.alphaIndex=LIVE_GROUND_ALPHA_INDEX;splats.push(splat);
      }
      this.bloodMeshes.set(mark.id,{splats});
    }
  }
  render(previous:LiveSnapshot,current:LiveSnapshot,alpha:number,mode:LiveCameraMode,selected:string,elapsed=1/60,allowPip=true,lookAhead?:LiveSnapshot,showLineups=true,previewShots?:FiringShot[]):LiveRenderResult {
    if(this.disposed)return {followedId:selected,effectiveMode:'cinematic',pip:{active:false,phase:'planting',progress:0,duration:3.2,spot:{x:0,z:0}}};
    const nextMap=current.mapId??'fontessa';
    if(nextMap!==this.mapRuntime.id)
      this.setMap(nextMap,true);
    const renderTime=previous.round===current.round&&current.time>=previous.time?mix(previous.time,current.time,alpha):current.time;
    this.shotEffects.begin(current.round,renderTime,this.cleanEnvironment);
    if(this.animationRound!==current.round){
      this.animationRound=current.round;
      for(const view of this.actors.values())this.resetOperativeMotion(view.operative,true);
    }
    this.surfaces.update(renderTime);for(const tex of this.waterFlows)tex.uOffset=renderTime*.035;
    if(this.destructibleMeshes.size>0){
      for(const [id,meshes] of this.destructibleMeshes){
        const state=current.destructibles?.find(d=>d.id===id);
        const intact=!(state?.broken);
        for(const m of meshes)if(m.isVisible!==intact)m.isVisible=intact;
      }
    }
    // A shot can leave the newer snapshot before the interpolated pose has finished settling.
    const poseShots = new Map(current.shots.map(shot => [shot.id, shot]));
    if (previous.round === current.round) {
      for (const shot of previous.shots) poseShots.set(shot.id, shot);
    }
    const poseShotsByActor = new Map<string, FiringShot[]>();
    for (const shot of poseShots.values()) {
      const history = poseShotsByActor.get(shot.actorId);
      if (history) history.push(shot);
      else poseShotsByActor.set(shot.actorId, [shot]);
    }
    if (previewShots) poseShotsByActor.set(selected, previewShots);
    const players=current.players.map(p=>{
      const before=previous.round===current.round?previous.players.find(a=>a.id===p.id):undefined;
      const displayed=interpolateLivePlayer(before,p,alpha,renderTime);
      if (before?.utilityPrep && !displayed.utilityPrep && p.throwKind===before.utilityPrep.kind && renderTime<(p.throwAt??-Infinity)) {
        displayed.utilityPrep=before.utilityPrep;
      }
      return displayed;
    });
    const playerVariants=new Map<string,number>();
    let ctSlot=0,tSlot=0;
    for(const p of players){
      const sideSlot=p.attacking?tSlot++:ctSlot++;
      playerVariants.set(p.id,(sideSlot+(p.team==='red'?2:0))%5);
    }
    const directorKey=`${current.time}:${lookAhead?.time}:${mode}:${selected}`;
    if(this.directorKey!==directorKey){this.directorDecision=evaluateBroadcastDirector(current,this.director,mode,selected,lookAhead,this.mapRuntime);this.directorKey=directorKey;}
    const decision=this.directorDecision!;
    const followed=players.find(p=>p.id===decision.followedId)??players[0];
    const effectiveMode=decision.effectiveMode;
    this.effectiveMode=effectiveMode;
    this.updateCorpses({...current,time:renderTime},playerVariants);
    // The death cam looks out of the victim's eyes, so their own falling body would fill the frame.
    const deathCamCorpseOf=decision.deathCam&&!this.overviewEnabled?followed.id:undefined;
    for(const corpse of current.corpses??[]){
      const view=this.corpseViews.get(corpse.id);
      if(!view)continue;
      if(corpse.playerId===deathCamCorpseOf)view.operative.root.setEnabled(false);
      else if(corpse.playerId===this.deathCamCorpseOf)view.operative.root.setEnabled(true);
    }
    this.deathCamCorpseOf=deathCamCorpseOf;
    const releaseOf = (player: LivePlayer) => {
      const started = player.throwAt;
      if (started === undefined || !player.throwKind) return undefined;
      return current.grenades.find(grenade => grenade.actorId === player.id && grenade.kind === player.throwKind
        && grenade.releaseAt >= started && grenade.releaseAt <= started + .25)?.releaseAt;
    };
    for(const player of players) {
      let view=this.actors.get(player.id);
      if(player.hp<=0){
        if(view){if(!current.corpses?.some(c=>c.playerId===player.id))view.operative.root.setEnabled(false);view.gunNode?.setEnabled(false);view.muzzleFlash?.setEnabled(false);}
        continue;
      }
      const force=player.attacking?'t':'ct';
      const variantHint=playerVariants.get(player.id);
      if(!view||view.force!==force||view.operative.variantIndex!==variantHint) {
        if(view){
          this.disposeOperativeView(view.operative);
          if(view.weaponViews)view.weaponViews.clear();else view.gunNode?.dispose();
        }
        view=this.createActorView(player,variantHint);
        this.actors.set(player.id,view);
      }
      if(!view.gunNode || view.gunWeapon!==player.equipped) {
        view.gunNode?.setEnabled(false);view.muzzleFlash?.setEnabled(false);
        const weapon=this.worldWeapon(view,player,player.equipped);
        view.gunNode=weapon.root;view.muzzleFlash=weapon.flash;
        view.gunWeapon=player.equipped;
      }
      const alivePlayer=player.hp>0;
      view.operative.root.setEnabled(alivePlayer);
      const releaseAt = releaseOf(player);
      view.gunNode.setEnabled(alivePlayer);
      poseShotFlash(view.muzzleFlash,player,renderTime,alivePlayer);

      const jumpY = player.jumpY ?? 0;
      view.operative.root.position.set(player.x,jumpY,player.z);
      view.operative.root.rotation.y=player.yaw;

      if (alivePlayer) {
        applyOperativeAnimation(view, player, renderTime, elapsed, releaseAt, poseShotsByActor.get(player.id) ?? []);
        this.shotEffects.eject(player,view.gunNode);
        this.equipmentDetail(view.gunNode);
      } else updateOperativeUtilityCarry(view.operative, player);
    }
    for(const [id,mesh] of this.utilityDrops)if(!current.droppedUtility?.some(w=>w.id===id)){this.kit.release(mesh);this.utilityDrops.delete(id);}
    for(const item of current.droppedUtility??[]){
      let mesh=this.utilityDrops.get(item.id);
      if(!mesh){mesh=this.kit.take(item.kind,item.team===current.attackTeam,`utility-stock-${item.id}`);mesh.rotation.set(Math.PI/2,item.id*.7,0);this.utilityDrops.set(item.id,mesh);}
      const from=item.from??item,t=liveDropFlightProgress(item,renderTime),lob=liveDropLobHeight(from,item);
      mesh.position.set(mix(from.x,item.x,t),mix(item.fromY??this.mapRuntime.terrain.groundHeight(from)+.14,this.mapRuntime.terrain.groundHeight(item)+.14,t)+Math.sin(t*Math.PI)*lob,mix(from.z,item.z,t));
      mesh.setEnabled(renderTime>=(item.at??-Infinity)-.02);
      this.equipmentDetail(mesh);
    }
    // Roll lays the firearm on its side; yaw rotates it in the floor plane. Bounds keep every part above stone.
    for(const [id,item] of this.droppedMeshes)if(!current.droppedWeapons.some(w=>w.id===id)){this.kit.release(item.root);item.ring.setEnabled(false);this.spareMarkers.push(item.ring);this.droppedMeshes.delete(id);}
    for(const dropped of current.droppedWeapons){
      let item=this.droppedMeshes.get(dropped.id);
      if(!item){
        const root=this.kit.take(dropped.weapon,false,`dropped-${dropped.id}`);root.rotation.set(0,((dropped.id*73)%360)*Math.PI/180,Math.PI/2);root.computeWorldMatrix(true);
        let minY=Infinity;for(const mesh of root.getChildMeshes()){mesh.computeWorldMatrix(true);minY=Math.min(minY,mesh.getBoundingInfo().boundingBox.minimumWorld.y);}
        const ring = this.spareMarkers.pop() ?? this.dropMarker();
        ring.position.set(dropped.x, this.mapRuntime.terrain.groundHeight(dropped) + .024, dropped.z);
        item={root,ring,lift:Number.isFinite(minY)?.035-minY:.12};this.droppedMeshes.set(dropped.id,item);
      }
      const from=dropped.from??dropped,t=liveDropFlightProgress(dropped,renderTime);
      const x=mix(from.x,dropped.x,t),z=mix(from.z,dropped.z,t),y=mix(dropped.fromY??this.mapRuntime.terrain.groundHeight(from)+item.lift,this.mapRuntime.terrain.groundHeight(dropped)+item.lift,t)+Math.sin(t*Math.PI)*liveDropLobHeight(from,dropped);
      item.root.position.set(x,y,z);item.ring.setEnabled(t>=1);
      this.equipmentDetail(item.root);
    }
    for(const [id,cloud] of this.smokes)if(!current.smokes.some(s=>s.id===id)){if(cloud.volume)disposeLiveSmokeRenderVolume(cloud.volume);else{cloud.root.dispose(false,false);cloud.material.dispose(false,false);}this.smokes.delete(id);}
    for(const rawSmoke of current.smokes) {
      const prevSmoke=previous.round===current.round?previous.smokes.find(s=>s.id===rawSmoke.id):undefined;
      const smoke=prevSmoke?{...rawSmoke,radius:mix(prevSmoke.radius,rawSmoke.radius,alpha)}:rawSmoke;
      if(!this.smokes.has(smoke.id)) {
        const volume=createLiveSmokeRenderVolume(this.scene,smoke.id,this.volumeDepth);
        if(volume){this.smokes.set(smoke.id,{...volume,lobes:[],volume});}
        else {
        const root=new TransformNode(`smoke-cloud-${smoke.id}`,this.scene);root.position.set(smoke.x,smoke.y,smoke.z);
        const lobes:Mesh[]=[];
        const cloudTexture=this.smokeVolumeTexture();
        const material=new StandardMaterial(`smoke-material-${smoke.id}`,this.scene);material.diffuseColor=new Color3(.6,.63,.62);material.emissiveColor=new Color3(.06,.07,.07);material.diffuseTexture=cloudTexture;material.useAlphaFromDiffuseTexture=true;material.alpha=.99;material.backFaceCulling=false;material.disableLighting=true;material.disableDepthWrite=true;material.specularColor=Color3.Black();
        for(let i=0;i<15;i++){
          const mesh=MeshBuilder.CreateSphere(`smoke-${smoke.id}-${i}`,{diameter:1,segments:12},this.scene);mesh.parent=root;mesh.isPickable=false;
          mesh.material=material;
          mesh.position.set(0,.05+(i%3)*.12,0);
          mesh.scaling.set(.4,.34,.4);lobes.push(mesh);
        }
        this.smokes.set(smoke.id,{root,lobes,material});
        }
      }
      const cloud=this.smokes.get(smoke.id)!;cloud.root.position.set(smoke.x,smoke.y,smoke.z);
      if(cloud.volume){updateLiveSmokeRenderVolume(cloud.volume,smoke,renderTime,this.sunLight.direction.scale(-1).normalize());continue;}
      const cloudLobes=liveSmokeCloudLobes(smoke,renderTime);
      for(let i=0;i<cloud.lobes.length;i++){
        const lobe=cloudLobes[i];
        cloud.lobes[i].position.set(lobe.x,lobe.y,lobe.z);
        cloud.lobes[i].rotation.y=0;
        cloud.lobes[i].scaling.set(lobe.scaleX,lobe.scaleY,lobe.scaleZ);
      }
      cloud.material.alpha=.94*(1-.08*Math.min(1,smoke.disturbance??0));
    }
    this.updateFire(previous,current,alpha,renderTime,elapsed,players);
    const liveBlasts:LiveBlast[]=current.blasts??[];
    const c4Blast=liveBlasts.find(blast=>blast.kind==='c4');
    if(c4Blast&&renderTime>=c4Blast.startedAt)this.activeC4Blast={id:c4Blast.id,x:c4Blast.x,z:c4Blast.z,startedAt:c4Blast.startedAt,radius:c4Blast.radius};
    else if(current.bomb.status!=='exploded')this.activeC4Blast=undefined;
    this.c4Explosion.update(
      c4Blast,
      renderTime,
      (x,z,near)=>{
        const y=this.mapRuntime.terrain.floorAt({x,z},near+.6),b=this.mapRuntime.definition.bounds;
        if(Math.abs(y-near)>1.8||x<b.clampMinX-.5||x>b.clampMaxX+.5||z<b.clampMinZ-.5||z>b.clampMaxZ+.5)return undefined;
        return this.mapRuntime.collisionSolidsAt({x,z}).some(w=>x>w.minX&&x<w.maxX&&z>w.minZ&&z<w.maxZ&&(w.baseY??0)<y+.25&&w.height>y+.12)?undefined:y;
      },
      (x,z)=>this.mapRuntime.terrain.groundHeight(c4Blast??{x,z}),
    );
    this.grenadeBursts.update(liveBlasts,renderTime,(x,z)=>this.mapRuntime.terrain.groundHeight({x,z}));
    for(const [id,mesh] of this.grenades)if(!current.grenades.some(g=>g.id===id)){this.kit.release(mesh);this.grenades.delete(id);}
    for(const grenade of current.grenades) {
      const prevGrenade=previous.round===current.round?previous.grenades.find(g=>g.id===grenade.id):undefined;
      let mesh=this.grenades.get(grenade.id);
      if(!mesh){mesh=this.kit.take(grenade.kind,grenade.team===current.attackTeam,`grenade-${grenade.id}`);mesh.scaling.setAll(1.35);(mesh.metadata as WeaponViewMetadata | undefined)?.pullRing?.setEnabled(false);this.grenades.set(grenade.id,mesh);}
      mesh.setEnabled(renderTime>=grenade.releaseAt);
      const flight=Math.max(0,renderTime-grenade.releaseAt);
      const spin = grenade.kind === 'flash' ? 10 : grenade.kind === 'he' ? 7 : grenade.kind === 'smoke' ? 6 : 4.6;
      mesh.rotation.set(flight * spin, flight * 3, flight * 2);
      const spoon = (mesh.metadata as WeaponViewMetadata | undefined)?.spoon;
      if (spoon) {
        const release = Math.min(1, flight / .12);
        spoon.rotation.z = release * 1.65;
        spoon.position.x = release * release * .105;
        spoon.setEnabled(release < 1);
      }
      if(renderTime<grenade.releaseAt) {
        const thrower=players.find(player=>player.id===grenade.actorId);
        if(thrower) {
          const forwardX=Math.sin(thrower.yaw),forwardZ=Math.cos(thrower.yaw),rightX=Math.cos(thrower.yaw),rightZ=-Math.sin(thrower.yaw);
          mesh.position.set(thrower.x+forwardX*.2+rightX*.16,1.55+(thrower.jumpY??0),thrower.z+forwardZ*.2+rightZ*.16);
        } else mesh.position.set(grenade.x,grenade.y,grenade.z);
      } else if(prevGrenade&&prevGrenade.releaseAt<=previous.time) {
        mesh.position.set(mix(prevGrenade.x,grenade.x,alpha),mix(prevGrenade.y,grenade.y,alpha),mix(prevGrenade.z,grenade.z,alpha));
      } else mesh.position.set(grenade.x,grenade.y,grenade.z);
      this.equipmentDetail(mesh);
    }

    this.device.setEnabled(current.bomb.status==='planted'||current.bomb.status==='dropped');this.device.position.set(current.bomb.x,this.mapRuntime.terrain.groundHeight(current.bomb)+.14,current.bomb.z);
    const second=Math.ceil(current.bomb.remaining);if(this.deviceClock&&this.deviceSecond!==second){this.deviceSecond=second;this.deviceClock.drawText(second.toString().padStart(2,'0')+':00',8,48,'bold 48px monospace','#b5ffba','#142b25',true);}
    const defuseTapAge=current.bomb.defuseStartedAt!==undefined&&renderTime>=current.bomb.defuseStartedAt?renderTime-current.bomb.defuseStartedAt:Infinity;
    const isDefusing=Boolean(current.bomb.defusing||players.some(p=>!p.attacking&&p.hp>0&&p.channel>0));
    const showDefuseWave=current.bomb.status==='planted'&&(defuseTapAge<=1.6||isDefusing);
    if(showDefuseWave){
      if(!this.defuseWaveOuter||!this.defuseWaveInner||!this.defuseWaveMaterials){
        this.defuseWaveOuter=MeshBuilder.CreateTorus('defuse-sound-wave-outer',{diameter:1,thickness:.055,tessellation:36},this.scene);
        this.defuseWaveInner=MeshBuilder.CreateTorus('defuse-sound-wave-inner',{diameter:1,thickness:.045,tessellation:36},this.scene);
        const outerMat=new StandardMaterial('defuse-sound-wave-outer-mat',this.scene);
        outerMat.diffuseColor=Color3.FromHexString('#38bdf8');outerMat.emissiveColor=Color3.FromHexString('#38bdf8');
        outerMat.disableLighting=true;outerMat.disableDepthWrite=true;outerMat.zOffset=-2;
        const innerMat=new StandardMaterial('defuse-sound-wave-inner-mat',this.scene);
        innerMat.diffuseColor=Color3.FromHexString('#facc15');innerMat.emissiveColor=Color3.FromHexString('#facc15');
        innerMat.disableLighting=true;innerMat.disableDepthWrite=true;innerMat.zOffset=-2;
        this.defuseWaveOuter.material=outerMat;this.defuseWaveOuter.isPickable=false;
        this.defuseWaveInner.material=innerMat;this.defuseWaveInner.isPickable=false;
        this.defuseWaveMaterials=[outerMat,innerMat];
      }
      const waveY=this.mapRuntime.terrain.groundHeight(current.bomb)+.18;
      const phase=defuseTapAge<=1.6?(defuseTapAge/.8)%1:(renderTime*1.15)%1;
      const innerPhase=(phase+.5)%1;
      const outerScale=.75+phase*4.5;
      const innerScale=.75+innerPhase*4.5;
      this.defuseWaveOuter.setEnabled(true);
      this.defuseWaveInner.setEnabled(true);
      this.defuseWaveOuter.position.set(current.bomb.x,waveY,current.bomb.z);
      this.defuseWaveInner.position.set(current.bomb.x,waveY+.02,current.bomb.z);
      this.defuseWaveOuter.scaling.set(outerScale,1,outerScale);
      this.defuseWaveInner.scaling.set(innerScale,1,innerScale);
      const intensity=defuseTapAge<=1.6?.92:.72;
      this.defuseWaveMaterials[0].alpha=(1-phase)*intensity;
      this.defuseWaveMaterials[1].alpha=(1-innerPhase)*(intensity*.9);
    }else if(this.defuseWaveOuter&&this.defuseWaveInner){
      this.defuseWaveOuter.setEnabled(false);
      this.defuseWaveInner.setEnabled(false);
    }
    const sniper=followed.equipped==='sniper'||followed.equipped==='scout';
    // Hold the magnification through the shot frame so the kill is seen through the optic.
    const throughOptic=followed.scopeState==='scoped'||(followed.scopeState==='cycling'&&current.time-followed.lastShot<.16);
    if(followed.scopeState==='scoped')this.lastScopeZoom=followed.scopeLevel===2?.16:.28;
    const zoom=effectiveMode==='first'&&!this.overviewEnabled&&followed.hp>0?(sniper&&throughOptic?(followed.scopeState==='scoped'?(followed.scopeLevel===2?.16:.28):this.lastScopeZoom):false):false;
    const activeView=this.overviewEnabled&&effectiveMode!=='free'?'overview':effectiveMode;
    const cameraKey=`${this.mapRuntime.id}:${activeView}:${activeView==='cinematic'?`film-${current.round}`:activeView==='overview'?'overview':followed.id}`,cut=cameraKey!==this.previousCamera||this.previousRound!==current.round;
    if(cut)this.fpMotionId='';
    const blend=cut?1:1-Math.exp(-Math.max(0,Math.min(.1,elapsed))*9);
    const flight=this.freeControls.update(effectiveMode==='free',elapsed);
    const aspect=this.engine.getRenderWidth()/Math.max(1,this.engine.getRenderHeight());
    // Level unless the first-person kick tilts it this frame.
    setLiveViewRoll(this.camera,0,this.rollMatrix);
    if(effectiveMode==='free'&&this.inspectOrbit){
      const o=this.inspectOrbit,base=(this.actors.get(followed.id)?.operative.stairY??followed.jumpY??0)+o.height;
      this.camera.fov=.8;
      this.camera.position.set(followed.x+Math.sin(o.yaw)*Math.cos(o.pitch)*o.distance,base+Math.sin(o.pitch)*o.distance,followed.z+Math.cos(o.yaw)*Math.cos(o.pitch)*o.distance);
      this.cameraTarget.set(followed.x,base,followed.z);this.camera.setTarget(this.cameraTarget);
    }else if(effectiveMode==='free'){
      this.camera.fov=1.1;this.camera.position.set(flight.x,flight.y,flight.z);
      this.camera.rotation.set(flight.pitch,flight.yaw,0);
    }else if(this.overviewEnabled){
      const pose=computeOverviewCameraPose(aspect,this.mapRuntime);
      this.camera.fov=mix(this.camera.fov,pose.fov,blend);
      this.scratchVecA.set(pose.position.x,pose.position.y,pose.position.z);
      Vector3.LerpToRef(this.camera.position,this.scratchVecA,blend,this.camera.position);
      this.scratchVecB.set(pose.target.x,pose.target.y,pose.target.z);
      Vector3.LerpToRef(this.cameraTarget,this.scratchVecB,blend,this.cameraTarget);
      this.camera.setTarget(this.cameraTarget);
    }else if(effectiveMode==='cinematic') {
      const cinematicPose=computeCinematicCameraPose(current.time,current.round,current.bomb.site??current.teams[current.attackTeam].site,this.mapRuntime);
      this.camera.fov=mix(this.camera.fov,cinematicPose.fov,blend);
      this.scratchVecA.set(cinematicPose.position.x,cinematicPose.position.y,cinematicPose.position.z);
      Vector3.LerpToRef(this.camera.position,this.scratchVecA,blend,this.camera.position);
      this.scratchVecB.set(cinematicPose.target.x,cinematicPose.target.y,cinematicPose.target.z);
      Vector3.LerpToRef(this.cameraTarget,this.scratchVecB,blend,this.cameraTarget);
      this.camera.setTarget(this.cameraTarget);
    } else this.followCamera(followed,effectiveMode==='first',blend,renderTime,zoom,mode==='director'&&current.phase==='freeze',
      effectiveMode==='first'?this.firstPersonKick(followed,current,renderTime,decision.deathCam):undefined);
    if(this.activeC4Blast&&effectiveMode!=='free'){
      const age=renderTime-this.activeC4Blast.startedAt;
      if(age>=0&&age<2.4){
        const camPos=this.camera.position;
        const dist=Math.hypot(camPos.x-this.activeC4Blast.x,camPos.z-this.activeC4Blast.z);
        const amp=Math.max(.22,1-dist/65)*Math.exp(-age*1.9)*(this.overviewEnabled||effectiveMode==='cinematic'?.18:.28);
        const sx=Math.sin(age*53.1)*.55+Math.sin(age*89.7)*.45;
        const sy=Math.cos(age*61.3)*.6+Math.sin(age*97.2)*.4;
        const sz=Math.sin(age*43.7+1.1)*.5+Math.cos(age*77.4)*.5;
        this.camera.position.addInPlaceFromFloats(sx*amp*.32,sy*amp*.38,sz*amp*.32);
        if(!this.overviewEnabled&&effectiveMode!=='cinematic'){
          this.cameraTarget.addInPlaceFromFloats(sx*amp*.85,sy*amp*.95,sz*amp*.85);
          this.camera.setTarget(this.cameraTarget);
        }
      }
    }
    this.previousCamera=cameraKey;this.previousRound=current.round;

    this.mainHiddenIds.clear();
    if(effectiveMode==='first' && !this.overviewEnabled && followed.hp>0) {
      this.mainHiddenIds.add(followed.id);
      for(const player of players) {
        if(player.hp>0 && player.id!==followed.id && player.team===followed.team) {
          const view=this.actors.get(player.id);
          if(view && Vector3.Distance(this.camera.position,view.operative.root.position)<1.05) {
            this.mainHiddenIds.add(player.id);
          }
        }
      }
    }

    // First-person viewmodel and muzzle flash (isolated to main camera via onBeforeCameraRenderObservable)
    this.mainFpEnabled=effectiveMode==='first' && !this.overviewEnabled && followed.hp>0;
    this.mainFollowedId=followed.id;
    this.mainMuzzleEnabled=false;
    // Through the optic there is only the optic.
    this.mainScoped=zoom!==false;
    if(this.mainFpEnabled) {
      const followedOp=this.actors.get(followed.id)?.operative;
      const fpForce=followed.attacking?'t':'ct';
      const variantIdx=followedOp?.variantIndex??playerVariants.get(followed.id)??resolveOperativeVariantIndex(fpForce,followed.id);
      const variantStyle=followedOp?.variantStyle??resolveOperativeStyle(fpForce,followed.id,variantIdx);
      // The weapon being put away is shown until it is out of sight; then the one in use comes up.
      const joining=this.fpMotionId!==followed.id,held=stepViewmodelSwitch(this.fpSwitch,followed,renderTime,joining);
      if(!this.fpGunRoot || this.fpGunWeapon!==held.show || this.fpGunTeam!==followed.team || this.fpGunAttacking!==followed.attacking || this.fpGunVariant!==variantIdx) {
        this.fpMuzzleFlash?.setEnabled(false);this.fpGunRoot?.setEnabled(false);
        const weapon=this.heldWeapon(followed,held.show,variantIdx,variantStyle);
        this.fpGunRoot=weapon.root;this.fpMuzzleFlash=weapon.flash;
        this.fpGunWeapon=held.show;
        this.fpGunTeam=followed.team;
        this.fpGunAttacking=followed.attacking;
        this.fpGunVariant=variantIdx;
      }
      this.fpGunRoot.setEnabled(true);
      const pinKey=`${followed.id}:${followed.equipped}:${followed.utilityPrep?.phase==='pin'||followed.utilityPrep?.phase==='ready'}`;
      if(this.fpPinKey!==pinKey){this.fpPinKey=pinKey;this.fpPinAt=followed.utilityPrep?.phase==='pin'?renderTime:renderTime-9;}
      // Footstep bob, turn lag, strafe lean and landing dip. The camera and the crosshair do not move with it.
      if(this.fpMotionId!==followed.id){this.fpMotionId=followed.id;this.fpMotion=createViewmodelMotion();}
      const sway=stepViewmodelMotion(this.fpMotion,{dt:Math.max(0,Math.min(.1,renderTime-this.fpMotionTime)),time:renderTime,x:followed.x,z:followed.z,yaw:followed.yaw,pitch:followed.pitch??0,
        speed: followed.speed, jumpY: followed.jumpY ?? 0, groundY: followed.groundY ?? followed.jumpY ?? 0,
        jump: followed.jump, jumpVy: followed.jumpVy, crouch: !!followed.crouch,
        scoped:followed.scopeState==='scoped'||followed.scopeState==='raising'?Math.max(0,Math.min(1,followed.scopeLevel??1)):0,
        stridePhase:followedOp?.rigged?.feet.initialized?followedOp.rigged.feet.phase:undefined,
        sinceShot:renderTime-followed.lastShot,busy:held.switching||followed.reload>0||!!followed.utilityPrep||(followed.equipped==='bomb'&&followed.channel>0)});
      // The device is raised while it is being armed, and lowered again if that is given up.
      const arming=followed.equipped==='bomb'&&followed.channel>0?1:0;
      this.fpRaise=joining?arming:mix(this.fpRaise,arming,1-Math.exp(-Math.max(0,Math.min(.1,renderTime-this.fpMotionTime))*9));
      this.fpMotionTime=renderTime;
      poseViewmodel(this.fpGunRoot,{player:followed,time:renderTime,view:held,sway,pinAt:followedOp?.utilityPinAt??this.fpPinAt,raise:this.fpRaise,
        crouchPose:followedOp?.crouchPose, releaseAt:releaseOf(followed),shots:poseShotsByActor.get(followed.id) ?? [],nextShotAt:current.players.find(p=>p.id===followed.id)?.lastShot});

      const ready=!held.switching&&!this.mainScoped&&held.show===followed.equipped;
      this.mainMuzzleEnabled=poseShotFlash(this.fpMuzzleFlash,followed,renderTime,ready);
      const gun=(this.fpGunRoot.metadata as WeaponViewMetadata).weaponRoot;
      if(ready&&gun)this.shotEffects.eject(followed,gun,this.camera);
    } else {
      this.fpMotionId='';
      this.fpGunRoot?.setEnabled(false);
      this.fpMuzzleFlash?.setEnabled(false);
    }
    this.prewarmWeapons(players,playerVariants,current.round,followed);
    // Resolve both views after their weapon poses, recoil and camera transforms.
    // Tracers leave the drawn barrel in each view: the viewmodel's for the followed first-person shooter, else the world gun's.
    this.shotEffects.update(current.shots,(id,firstPerson)=>{
      const gun=firstPerson?(this.mainFpEnabled&&id===this.mainFollowedId?this.fpGunRoot:undefined):this.actors.get(id)?.gunNode;
      return (gun?.metadata as WeaponViewMetadata|undefined)?.muzzle;
    });
    if (showLineups && !this.cleanEnvironment) {
      this.updateGrenadeLineups(current, renderTime);
    } else {
      this.clearGrenadeLineups();
    }
    this.updateBloodMarks(current);

    if (this.mapRuntime.id === 'spillway') {
      const skyDome = this.scene.getMeshByName('harbor-atmosphere-dome');
      if (skyDome) skyDome.setEnabled(!this.overviewEnabled && this.camera.position.y <= 24);
    }
    this.fireFx.setVisible(!this.cleanEnvironment);
    this.c4Explosion.setVisible(!this.cleanEnvironment);
    this.grenadeBursts.setVisible(!this.cleanEnvironment);
    if (this.cleanEnvironment) {
      for (const v of this.actors.values()) {
        v.operative.root.setEnabled(false);
        v.gunNode?.setEnabled(false);
        v.muzzleFlash?.setEnabled(false);
      }
      for (const c of this.corpseViews.values()) c.operative.root.setEnabled(false);
      for (const d of this.droppedMeshes.values()) { d.root.setEnabled(false); d.ring.setEnabled(false); }
      for (const u of this.utilityDrops.values()) u.setEnabled(false);
      for (const g of this.grenades.values()) g.setEnabled(false);
      for (const s of this.smokes.values()) s.root.setEnabled(false);
      for (const b of this.bloodMeshes.values()) for (const sp of b.splats) sp.setEnabled(false);
      this.device.setEnabled(false);
      this.fpGunRoot?.setEnabled(false);
      this.fpMuzzleFlash?.setEnabled(false);
    }

    // Secondary Bomb-Plant PIP camera: strictly active only during C4 plant/settle beat, and never when main cam already watches the planter.
    const watchingPlanter = Boolean(decision.pip.planterId && decision.followedId === decision.pip.planterId && (effectiveMode === 'first' || effectiveMode === 'third'));
    const pipShouldRender = effectiveMode !== 'free' && allowPip && decision.pip.active && !watchingPlanter && this.pipViewport !== null;
    if(decision.pip.active) {
      const pipPose=computeBombPlantPipPose(decision.pip,players,this.mapRuntime);
      const pipKey=`${current.round}:${decision.pip.site??''}:${decision.pip.planterId??''}`;
      const pipCut=pipKey!==this.previousPipKey;
      const pipBlend=pipCut?1:1-Math.exp(-Math.max(0,Math.min(.1,elapsed))*7);
      this.scratchVecA.set(pipPose.position.x,pipPose.position.y,pipPose.position.z);
      this.scratchVecB.set(pipPose.target.x,pipPose.target.y,pipPose.target.z);
      Vector3.LerpToRef(this.pipCamera.position,this.scratchVecA,pipBlend,this.pipCamera.position);
      Vector3.LerpToRef(this.pipTarget,this.scratchVecB,pipBlend,this.pipTarget);
      this.pipCamera.setTarget(this.pipTarget);
      this.pipCamera.fov=mix(this.pipCamera.fov,pipPose.fov,pipBlend);
      this.previousPipKey=pipKey;
    } else {
      this.previousPipKey='';
    }

    if(pipShouldRender && !this.pipActive) {
      this.scene.activeCameras=[this.camera,this.pipCamera];
      this.pipActive=true;
    } else if(!pipShouldRender && this.pipActive) {
      this.scene.activeCameras=[this.camera];
      this.pipActive=false;
    }

    if(elapsed>0&&elapsed<1){
      this.frameAverage=this.frameAverage*.96+elapsed*.04;
      const base=Math.max(1,window.devicePixelRatio||1),scale=this.engine.getHardwareScalingLevel();
      const quality=advanceLiveRenderQuality(this.qualityState,scale,base,this.frameAverage,elapsed,this.baseShadowResolution);
      this.qualityState=quality.state;
      if(quality.scale!==scale)this.engine.setHardwareScalingLevel(quality.scale);
      const shadowMap=this.shadows.getShadowMap();
      if(shadowMap&&quality.state.shadowResolution!==shadowMap.getSize().width){
        shadowMap.resize(quality.state.shadowResolution);
      }
      if(shadowMap&&shadowMap.refreshRate!==quality.state.shadowRefreshRate){
        shadowMap.refreshRate=quality.state.shadowRefreshRate;
      }
      if(this.shadows.usePercentageCloserFiltering!==quality.state.shadowPcf){
        this.shadows.usePercentageCloserFiltering=quality.state.shadowPcf;
      }
      this.volumeDepth.setResolutionScale(quality.state.volumeDepthScale);
    }
    this.updateVolumeDepth(players,pipShouldRender);
    this.updateWorldMarkers(players);
    for(const player of players){
      const meshes=this.actors.get(player.id)?.operative.xrayMeshes;
      if(!meshes)continue;
      const occluded=this.xrayEnabled&&!this.cleanEnvironment&&player.hp>0&&!this.mainHiddenIds.has(player.id)
        ?isLiveXrayOccludedByWalls(this.camera.position,player,this.mapRuntime)
        :false;
      setLiveXrayVisibility(meshes,this.xrayEnabled,false,this.cleanEnvironment,player.hp,this.mainHiddenIds.has(player.id),occluded);
    }
    this.scene.render();
    return decision;
  }
  /**
   * What moves the first-person view besides the player's own look: a headshot knocking the head (on the display clock,
   * like the shot's tracer), and the death cam's fall and turn to the killer, which replaces the look.
   */
  private updateWorldMarkers(players:readonly LivePlayer[]):void {
    for(const anchor of this.projectedPlayerAnchors)anchor.visible=false;
    if(this.cleanEnvironment)return;
    const canvas=this.engine.getRenderingCanvas();
    if(!canvas)return;
    this.anchorViewport.width=canvas.clientWidth;this.anchorViewport.height=canvas.clientHeight;
    this.camera.getViewMatrix(true);this.camera.getProjectionMatrix(true);
    const transform=this.camera.getTransformationMatrix();
    for(let i=0;i<players.length&&i<this.projectedPlayerAnchors.length;i++){
      const player=players[i],anchor=this.projectedPlayerAnchors[i];anchor.id=player.id;
      if(player.hp<=0||this.mainHiddenIds.has(player.id))continue;
      const bone=this.actors.get(player.id)?.operative.rigged?.bones.Head;
      if(!bone)continue;
      bone.computeWorldMatrix(true);this.anchorPoint.copyFrom(bone.getAbsolutePosition());this.anchorPoint.y+=.36;
      anchor.distance=Vector3.Distance(this.camera.position,this.anchorPoint);
      Vector3.ProjectToRef(this.anchorPoint,this.anchorIdentity,transform,this.anchorViewport,this.anchorProjected);
      anchor.x=this.anchorProjected.x;anchor.y=this.anchorProjected.y;
      anchor.visible=this.anchorProjected.z>0&&this.anchorProjected.z<1&&anchor.x>=0&&anchor.y>=0&&anchor.x<=canvas.clientWidth&&anchor.y<=canvas.clientHeight;
    }
  }
  private firstPersonKick(followed:LivePlayer,current:LiveSnapshot,renderTime:number,deathCam?:{diedAt:number;killerId?:string}):{drop:number;pitch:number;yaw:number;roll:number;absolute:boolean}|undefined {
    if(renderTime<this.rattleAt)this.rattleAt=-Infinity;
    for(const shot of current.shots){
      if(shot.targetId!==followed.id||shot.hitRegion!=='head'||shot.time>renderTime||(this.rattleOf===followed.id&&shot.time<=this.rattleAt))continue;
      this.rattleAt=shot.time;this.rattleOf=followed.id;this.rattleSide=liveShotSide(followed,shot.from);this.rattleLethal=followed.hp<=0;
    }
    const rattle=this.rattleOf===followed.id?liveHeadshotRattle(renderTime-this.rattleAt,this.rattleSide,this.rattleLethal):undefined;
    if(deathCam){
      const killer=deathCam.killerId?current.players.find(p=>p.id===deathCam.killerId):undefined;
      const ground=(p:LivePlayer)=>p.jumpY??this.mapRuntime.terrain.groundHeight(p);
      const range=killer?Math.max(.5,Math.hypot(killer.x-followed.x,killer.z-followed.z)):1;
      const toward=killer?{yaw:Math.atan2(killer.x-followed.x,killer.z-followed.z),
        pitch:Math.atan2(ground(killer)+(killer.crouch?1.08:1.6)-(ground(followed)+1),range)}:undefined;
      const pose=liveDeathCamPose(renderTime-deathCam.diedAt,{yaw:followed.yaw,pitch:followed.pitch??0},toward);
      return {drop:pose.drop,pitch:pose.pitch+(rattle?.pitch??0),yaw:pose.yaw+(rattle?.yaw??0),roll:pose.roll+(rattle?.roll??0),absolute:true};
    }
    return rattle&&(rattle.pitch||rattle.yaw||rattle.roll)?{drop:0,...rattle,absolute:false}:undefined;
  }
  private followCamera(player:LivePlayer,first:boolean,blend:number,_time:number,zoom:number|false,freezeShowcase=false,
    kick?:{drop:number;pitch:number;yaw:number;roll:number;absolute:boolean}) {
    const jumpOffset=this.actors.get(player.id)?.operative.stairY??player.jumpY??0;
    const b=this.mapRuntime.definition.bounds;
    const clampedX=Math.max(b.clampMinX,Math.min(b.clampMaxX,player.x));
    const clampedZ=Math.max(b.clampMinZ,Math.min(b.clampMaxZ,player.z));
    if(first){
      const targetEyeY=(player.crouch?1.08:1.6)-(kick?.drop??0);
      this.currentEyeY=blend>=1?targetEyeY:mix(this.currentEyeY,targetEyeY,Math.min(1,blend*1.65));
      const eyeWorld=jumpOffset+this.currentEyeY;
      this.camera.fov=zoom?zoom:1.12;
      this.camera.position.set(clampedX,eyeWorld,clampedZ);
      let pitch=(player.pitch??0)+(player.recoilPitch??0),yaw=player.yaw+(player.recoilYaw??0);
      if(kick?.absolute){pitch=kick.pitch;yaw=kick.yaw;}else if(kick){pitch+=kick.pitch;yaw+=kick.yaw;}
      const horizontal=Math.cos(pitch)*20;
      this.cameraTarget.set(clampedX+Math.sin(yaw)*horizontal,eyeWorld+Math.sin(pitch)*20,clampedZ+Math.cos(yaw)*horizontal);
      this.camera.setTarget(this.cameraTarget);
      setLiveViewRoll(this.camera,kick?.roll??0,this.rollMatrix);
      return;
    }
    const pose=freezeShowcase?computeFreezeShowcasePose(player,_time,this.mapRuntime):computeThirdPersonCameraPose(player,this.mapRuntime);
    const trackBlend=blend>=1?1:Math.min(1,blend*1.85);
    this.camera.fov=mix(this.camera.fov,pose.fov,trackBlend);
    this.scratchVecA.set(pose.position.x,pose.position.y,pose.position.z);
    Vector3.LerpToRef(this.camera.position,this.scratchVecA,trackBlend,this.scratchVecB);
    // Keep camera close to the model's back without letting lerp sweep through a wall corner.
    const eyeY=(player.crouch?1.08:1.6)+(player.jumpY??0);
    const hitsWall=(w:typeof this.mapRuntime.definition.solids[number])=>eyeY>=(w.baseY??0)-.22&&eyeY<=w.height+.22&&segmentHitsWall(player,{x:this.scratchVecB.x,z:this.scratchVecB.z},w,.22);
    const crosses=this.mapRuntime.definition.solids.some(hitsWall)||this.mapRuntime.terrain.terrainSolids.some(hitsWall);
    this.camera.position.copyFrom(crosses?this.scratchVecA:this.scratchVecB);
    this.scratchVecC.set(pose.target.x,pose.target.y,pose.target.z);
    Vector3.LerpToRef(this.cameraTarget,this.scratchVecC,Math.min(1,trackBlend*1.2),this.cameraTarget);
    this.camera.setTarget(this.cameraTarget);
  }
  /** The weapon a player is seen to carry. */
  private worldWeapon(view:ActorView,player:LivePlayer,item:LiveEquippedWeapon):{root:TransformNode;flash?:Mesh} {
    // Room for everything a player can carry at once, so changing weapons never rebuilds one.
    const cache=view.weaponViews??(view.weaponViews=new LiveRenderCache(9,value=>{
      value.flash?.material?.dispose();
      value.flash?.dispose();
      this.kit.release(value.root);
    }));
    return cache.get(item,()=>{
      const root=this.kit.take(item,player.attacking,`proxy-gun-${player.id}-${item}`);
      const muzzle=(root.metadata as WeaponViewMetadata|undefined)?.muzzle;
      return {root,flash:muzzle?this.createMuzzleFlash(`muzzle-${player.id}-${item}`,muzzle):undefined};
    });
  }
  private heldKey(player:LivePlayer,item:LiveEquippedWeapon,variant:number):string {return `${player.attacking}:${player.team}:${item}:${variant}`;}
  /** The arms and weapon as that player sees them, finished on the spot if they were being prepared. */
  private heldWeapon(player:LivePlayer,item:LiveEquippedWeapon,variant:number,style:OperativeStyleProfile):{root:TransformNode;flash?:Mesh} {
    const key=this.heldKey(player,item,variant);
    return this.fpWeaponViews.get(key,()=>{
      const stages=this.prewarming?.key===key?this.prewarming.stages
        :viewmodelStages(item,player.team,'viewmodel-gun',this.scene,hex=>this.material(hex),player.attacking,style,this.camera);
      if(this.prewarming?.key===key)this.prewarming=undefined;
      let stage=stages.next();while(!stage.done)stage=stages.next();
      return this.finishHeld(stage.value);
    });
  }
  private finishHeld(root:TransformNode):{root:TransformNode;flash?:Mesh} {
    const muzzle=(root.metadata as WeaponViewMetadata|undefined)?.muzzle;
    const flash=muzzle?this.createMuzzleFlash('fp-muzzle-flash',muzzle):undefined;
    flash?.setEnabled(false);
    return {root,flash};
  }
  /** Prepares what players may soon hold, one small stage a frame, so neither a switch nor a cut has to wait for it. */
  private prewarmWeapons(players:readonly LivePlayer[],playerVariants:Map<string,number>,round:number,followed:LivePlayer):void {
    if(this.prewarming){
      const {key,stages}=this.prewarming,stage=stages.next();
      if(!stage.done){
        stage.value.setEnabled(false);
        // Readied while hidden, so the frame that shows it does not have to.
        for(const mesh of stage.value.getChildMeshes())mesh.isReady();
        return;
      }
      this.prewarming=undefined;
      this.fpWeaponViews.get(key,()=>this.finishHeld(stage.value));
      return;
    }
    const carried=(p:LivePlayer):LiveEquippedWeapon[]=>(['flash','smoke','he','incendiary'] as const).filter(kind=>p[kind]>0);
    const sig=`${round}:${followed.id}:${players.map(p=>`${p.id}:${p.equipped}:${p.primaryWeapon ?? ''}:${p.secondaryWeapon ?? ''}`).join('|')}`;
    if(this.prewarmedSig===sig)return;
    for(const player of [followed,...players]){
      if(player.hp<=0)continue;
      const force=player.attacking?'t':'ct',view=this.actors.get(player.id),op=view?.operative;
      const variantIdx=op?.variantIndex??playerVariants.get(player.id)??resolveOperativeVariantIndex(force,player.id);
      const variantStyle=op?.variantStyle??resolveOperativeStyle(force,player.id,variantIdx);
      const items:LiveEquippedWeapon[]=[player.equipped,'knife'];
      if(player.primaryWeapon)items.push(player.primaryWeapon);
      if(player.secondaryWeapon)items.push(player.secondaryWeapon);
      if(player===followed)items.push(...carried(player));
      for(const item of items){
        if(view&&!view.weaponViews?.has(item)){
          const weapon=this.worldWeapon(view,player,item);
          weapon.root.setEnabled(false);weapon.flash?.setEnabled(false);
          for(const mesh of weapon.root.getChildMeshes())mesh.isReady();
          return;
        }
        const key=this.heldKey(player,item,variantIdx);
        if(!this.fpWeaponViews.has(key)){
          this.prewarming={key,stages:viewmodelStages(item,player.team,'viewmodel-gun',this.scene,hex=>this.material(hex),player.attacking,variantStyle,this.camera)};
          return;
        }
      }
    }
    this.prewarmedSig=sig;
  }
  dispose() {
    if(this.disposed)return;this.disposed=true;this.resize.disconnect();
    this.clearMapEnvironment();
    this.shadows.dispose();
    this.freeControls.dispose();
    this.prewarming=undefined;this.fpWeaponViews.clear();
    for(const item of this.droppedMeshes.values()){item.root.dispose();item.ring.dispose();}
    this.droppedMeshes.clear();
    for(const view of this.corpseViews.values())if(!view.borrowed)this.disposeOperativeView(view.operative);this.corpseViews.clear();
    for(const mesh of this.utilityDrops.values())mesh.dispose();this.utilityDrops.clear();this.deviceClock?.dispose();this.microNormal?.dispose();
    this.defuseWaveOuter?.dispose();this.defuseWaveInner?.dispose();if(this.defuseWaveMaterials)for(const mat of this.defuseWaveMaterials)mat.dispose();
    for(const mesh of this.grenades.values())mesh.dispose();this.grenades.clear();
    this.clearGrenadeLineups();
    for(const view of this.bloodMeshes.values())for(const splat of view.splats)splat.dispose();
    this.bloodMeshes.clear();for(const material of this.bloodMaterials)material.dispose();this.bloodMaterials=[];
    for(const view of this.actors.values()){
      this.disposeOperativeView(view.operative);
      if(view.weaponViews)view.weaponViews.clear();else view.gunNode?.dispose();
    }
    this.kit.dispose();
    this.operativeRigs?.dispose();
    this.fireFx?.dispose();this.c4Explosion?.dispose();this.grenadeBursts?.dispose();this.xrayMatCT?.dispose();this.xrayMatT?.dispose();this.volumeDepth?.dispose();
    this.scene.dispose();this.engine.dispose();
  }
}
