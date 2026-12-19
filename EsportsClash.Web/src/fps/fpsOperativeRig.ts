import { equipmentSurface } from './fpsEquipmentFinish.ts';
import {
  AnimationGroup,
  AssetContainer,
  Color3,
  Material,
  Matrix,
  Mesh,
  PBRMaterial,
  Quaternion,
  Scene,
  SceneLoader,
  Skeleton,
  TransformNode,
  Vector3,
  VertexBuffer,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import { hashOperativeId, type OperativeForce } from './fpsOperativeDesign.ts';
import type { LiveRagdoll, LiveRagdollPose, RagJoint } from './fpsLiveRagdoll.ts';
import { createOperativeFeet, GAIT_LEG, operativeAnkle, operativePelvisDrop, stepOperativeFeet, type OperativeFeetState } from './fpsOperativeGait.ts';
import { utilityOverhandMotion, type UtilityPinPull, type UtilityThrowMotion, type utilityThrowArc } from './fpsOperativeMotion.ts';

/**
 * Runtime loader, asset cache, layered skeletal animation blender, weapon-socket attachment,
 * and Verlet ragdoll driver for the 22-bone glTF 2.0 CT & T operative `.glb` rigs.
 *
 * Hitboxes, ballistics and movement physics remain strictly simulation-side (`fpsLiveBallistics.ts` /
 * `fpsLiveSimulation.ts`). This module is strictly display-only.
 */

export const OPERATIVE_RIG_BONES = [
  'Root',
  'Hips',
  'Spine',
  'Spine1',
  'Chest',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftUpperArm',
  'LeftForearm',
  'LeftHand',
  'RightShoulder',
  'RightUpperArm',
  'RightForearm',
  'RightHand',
  'RightWeaponSocket',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
] as const;

export type OperativeBoneName = (typeof OPERATIVE_RIG_BONES)[number];

export const OPERATIVE_ANIMATION_CLIPS = [
  'Idle',
  'WalkForward',
  'RunForward',
  'WalkBack',
  'StrafeLeft',
  'StrafeRight',
  'CrouchIdle',
  'CrouchWalk',
  'Jump',
  'Reload',
  'ThrowGrenade',
  'PlantBomb',
  'DefuseBomb',
  'HitFlinch',
  'Death',
] as const;

export type OperativeClipName = (typeof OPERATIVE_ANIMATION_CLIPS)[number];

type LocomotionClipName =
  | 'Idle'
  | 'WalkForward'
  | 'RunForward'
  | 'WalkBack'
  | 'StrafeLeft'
  | 'StrafeRight'
  | 'CrouchIdle'
  | 'CrouchWalk'
  | 'Jump';

const LOCOMOTION_CLIPS: readonly LocomotionClipName[] = [
  'Idle',
  'WalkForward',
  'RunForward',
  'WalkBack',
  'StrafeLeft',
  'StrafeRight',
  'CrouchIdle',
  'CrouchWalk',
  'Jump',
];

const UPPER_BODY_MASK = new Set<OperativeBoneName>([
  'Spine',
  'Spine1',
  'Chest',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftUpperArm',
  'LeftForearm',
  'LeftHand',
  'RightShoulder',
  'RightUpperArm',
  'RightForearm',
  'RightHand',
  'RightWeaponSocket',
]);

const BONE_INDEX: Record<OperativeBoneName, number> = Object.fromEntries(
  OPERATIVE_RIG_BONES.map((name, idx) => [name, idx]),
) as Record<OperativeBoneName, number>;

const BONE_PARENTS: readonly number[] = [
  -1, // Root
   0, // Hips
   1, // Spine
   2, // Spine1
   3, // Chest
   4, // Neck
   5, // Head
   4, // LeftShoulder
   7, // LeftUpperArm
   8, // LeftForearm
   9, // LeftHand
   4, // RightShoulder
  11, // RightUpperArm
  12, // RightForearm
  13, // RightHand
  14, // RightWeaponSocket
   1, // LeftUpLeg
  16, // LeftLeg
  17, // LeftFoot
   1, // RightUpLeg
  19, // RightLeg
  20, // RightFoot
];

export const OPERATIVE_MODEL_URLS: Record<OperativeForce, string> = {
  ct: '/models/fps-operatives/ct-operative.glb',
  t: '/models/fps-operatives/t-operative.glb',
};

interface SampledClip {
  name: OperativeClipName;
  from: number;
  to: number;
  duration: number;
  /** Per-bone rotation animation (indexed by bone index 0..21). */
  rotTracks: (ReturnType<AnimationGroup['targetedAnimations'][number]['animation']['evaluate']> extends never ? never : { evaluate(frame: number): Quaternion } | undefined)[];
  /** Hips translation animation. */
  hipPosTrack?: { evaluate(frame: number): Vector3 };
}

/**
 * The front surface of a model's torso (body and gear) in the chest joint's frame, baked once from its bind pose:
 * how far forward the surface reaches at each (side, height) cell. Held weapons are kept in front of it.
 */
export interface OperativeTorsoFront {
  right: Vector3; up: Vector3; forward: Vector3;
  bin: number; minRight: number; minUp: number; cols: number; rows: number;
  /** Furthest forward surface per cell (m); -Infinity where the torso has no surface. */
  depth: Float32Array;
}
const TORSO_FRONT_BONES = /(Hips|Spine|Spine1|Chest)$/;
export function bakeOperativeTorsoFront(skeleton: Skeleton, meshes: readonly Mesh[]): OperativeTorsoFront | undefined {
  const chest = skeleton.bones.find(b => b.name.endsWith('Chest'));
  if (!chest) return undefined;
  const toChest = chest.getAbsoluteInverseBindMatrix();
  // glTF mesh space: the model faces +Z, its right is -X.
  const right = Vector3.TransformNormal(new Vector3(-1, 0, 0), toChest).normalize();
  const up = Vector3.TransformNormal(new Vector3(0, 1, 0), toChest).normalize();
  const forward = Vector3.TransformNormal(new Vector3(0, 0, 1), toChest).normalize();
  const bin = .04, minRight = -.36, minUp = -.72, cols = 18, rows = 32;
  const depth = new Float32Array(cols * rows).fill(-Infinity);
  const local = new Vector3();
  for (const mesh of meshes) {
    if (!/Body|Gear/.test(mesh.name)) continue;
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
    const idx = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind), wts = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
    if (!pos || !idx || !wts) continue;
    for (let v = 0; v < pos.length / 3; v++) {
      let best = 0;
      for (let k = 1; k < 4; k++) if (wts[v * 4 + k] > wts[v * 4 + best]) best = k;
      if (!TORSO_FRONT_BONES.test(skeleton.bones[idx[v * 4 + best]]?.name ?? '')) continue;
      Vector3.TransformCoordinatesFromFloatsToRef(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], toChest, local);
      const col = Math.floor((Vector3.Dot(local, right) - minRight) / bin), row = Math.floor((Vector3.Dot(local, up) - minUp) / bin);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
      const i = row * cols + col;
      depth[i] = Math.max(depth[i], Vector3.Dot(local, forward));
    }
  }
  return { right, up, forward, bin, minRight, minUp, cols, rows, depth };
}
/**
 * Forward surface depth of the torso over a chest-frame patch (every cell within `half` metres of the point, at
 * least its own cell), or -Infinity.
 */
export function operativeTorsoFrontAt(front: OperativeTorsoFront, right: number, up: number, half = front.bin): number {
  const c0 = Math.floor((right - half - front.minRight) / front.bin), c1 = Math.floor((right + half - front.minRight) / front.bin);
  const r0 = Math.floor((up - half - front.minUp) / front.bin), r1 = Math.floor((up + half - front.minUp) / front.bin);
  let d = -Infinity;
  for (let rr = Math.max(0, r0); rr <= Math.min(front.rows - 1, r1); rr++) {
    for (let cc = Math.max(0, c0); cc <= Math.min(front.cols - 1, c1); cc++) d = Math.max(d, front.depth[rr * front.cols + cc]);
  }
  return d;
}

export interface RiggedOperativeInstance {
  force: OperativeForce;
  id: string;
  root: TransformNode;
  meshes: Mesh[];
  shadowCasters: Mesh[];
  skeleton: Skeleton;
  /** Torso front surface in the chest frame (shared per model). */
  torsoFront?: OperativeTorsoFront;
  bones: Record<OperativeBoneName, TransformNode>;
  boneList: TransformNode[];
  bindLocalPos: Vector3[];
  /** Bind-pose position of each bone in glTF root space. */
  bindWorldPos: Record<OperativeBoneName, Vector3>;
  clips: Map<OperativeClipName, SampledClip>;
  animationGroups: AnimationGroup[];
  locomotionWeights: Record<LocomotionClipName, number>;
  /** Scratch pose buffers (zero per-frame allocations). */
  scratchRots: Quaternion[];
  scratchWorldRots: Quaternion[];
  scratchWorldPos: Vector3[];
  scratchHipPos: Vector3;
  flinchClock: number;
  wasFlinching: boolean;
  throwWindup?: number;
  ragdollActive: boolean;
  /** World-planted feet and how strongly they drive the legs (0 in the air, 1 on the ground). */
  feet: OperativeFeetState;
  idlePhase: number;
  knifeBlend: number;
  legWeight: number;
  /** Smoothed weapon-hold weights, so a hand eases on and off the weapon instead of popping. */
  rightHoldWeight: number;
  leftHoldWeight: number;
  /** Smoothed hand orientation weights (a 'free' hand follows the forearm). */
  rightHandWeight: number;
  leftHandWeight: number;
  dispose: () => void;
}

/**
 * How a hand closes on its target. 'grip' and 'pistol' wrap a near-vertical grip, 'support' cradles a handguard
 * from below, 'magazine' holds a magazine being changed, and 'free' only places the wrist.
 */
export type OperativeHandHold = 'grip' | 'pistol' | 'support' | 'magazine' | 'free';

/** Weapon orientation in the operative's aim frame (Babylon LH: rotation order roll, pitch, yaw). */
export interface OperativeGunRotation { pitch: number; yaw: number; roll: number }

export interface RiggedOperativeAnimationInput {
  crouchPose: number;
  stridePhase: number;
  walkAmount: number;
  runAmount: number;
  forward: number;
  lateral: number;
  airborne: boolean;
  airVel: number;
  jumpLead?: 1 | -1;
  accelForward?: number;
  accelSide?: number;
  slopeGrade?: number;
  landSquash: number;
  flinch: number;
  totalPitch: number;
  scopedAds: number;
  blindBlend: number;
  isReloading: boolean;
  reloadProgress: number;
  inUtilityPrep: boolean;
  prepPhase?: 'equip' | 'pin' | 'ready';
  isThrowing: boolean;
  throwMotion?: UtilityThrowMotion;
  throwArc?: ReturnType<typeof utilityThrowArc>;
  pinPull?: UtilityPinPull;
  pinAnchor?: Readonly<Vector3>;
  planting: boolean;
  defusing: boolean;
  shotKick: number;
  isKnife: boolean;
  isBomb: boolean;
  isBlinded: boolean;
  isBoltWeapon: boolean;
  /** A stocked long gun is shouldered: the firing elbow sits out so the forearm runs beside the stock. */
  longGun?: boolean;
  boltCycling: number;
  currentTime: number;
  elapsed: number;
  /** Where the operative stands; grounded legs step on it. Without it the baked clips drive the legs. */
  footing?: {
    x: number; y: number; z: number;
    /** Facing of the pelvis and legs (Babylon yaw). */
    yaw: number;
    floorY: number;
    teleported?: boolean;
    stairs?: boolean;
    floorAt?: (x: number, z: number) => number;
  };
  /** Upper-body yaw relative to the planted feet (Babylon LH radians, positive turns right). */
  torsoTwist?: number;
  /**
   * A shouldered long gun's bladed stance (radians, positive turns right): the chest turns off the aim so the support
   * shoulder comes forward to the handguard, while the head turns back onto the aim.
   */
  stanceBlade?: number;
  /** Weapon orientation in the aim frame; orients the hands on their grips. */
  gunRotation?: OperativeGunRotation;
  /** Turn of the left hand's hold when it is not on the weapon (the open free hand of the knife carry). */
  leftGunRotation?: OperativeGunRotation;
  /** Aim-frame (Babylon LH: +X right, +Y up, +Z along the aim yaw) points the palms close on. */
  rightGripTarget?: readonly [number, number, number];
  leftGripTarget?: readonly [number, number, number];
  rightHold?: OperativeHandHold;
  leftHold?: OperativeHandHold;
  leftMagazineGrip?: number;
  /** Optional third-person weapon node to align cleanly with RightWeaponSocket during skeletal motion. */
  gunNode?: TransformNode;
  /** Weapon-local right-hand grip anchor for exact socket seating. */
  rightHandAnchor?: readonly [number, number, number];
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const SCRATCH_Q1 = new Quaternion();
const SCRATCH_Q2 = new Quaternion();
const SCRATCH_Q3 = new Quaternion();
const SCRATCH_Q4 = new Quaternion();
const SCRATCH_V1 = new Vector3();
const SCRATCH_V2 = new Vector3();
const SCRATCH_V3 = new Vector3();
const SCRATCH_V4 = new Vector3();
const SCRATCH_V5 = new Vector3();
const SCRATCH_V6 = new Vector3();
const SCRATCH_M1 = new Matrix();
const UNIT_Y = new Vector3(0, 1, 0);
const IDENTITY_Q = Quaternion.Identity();

// The arm solver owns its vectors. It calls helpers that write the shared scratch vectors, so a target or
// segment direction kept there is overwritten halfway through the solve.
const IK_TARGET = new Vector3();
const IK_TO_TARGET = new Vector3();
const IK_DIR = new Vector3();
const IK_POLE = new Vector3();
const IK_UPPER = new Vector3();
const IK_ELBOW = new Vector3();
const IK_LOWER = new Vector3();
const IK_CURRENT = new Vector3();
const IK_BIND = new Vector3();
const HAND_F = new Vector3();
const HAND_U = new Vector3();
const HAND_L = new Vector3();
const HAND_X = new Vector3();
const HAND_Y = new Vector3();
const HAND_Z = new Vector3();
const HAND_PALM = new Vector3();
const HAND_Q = new Quaternion();
const WRIST_ARC = new Quaternion();
const WRIST_AXIS = new Vector3();
const FOREARM_AXIS = new Vector3();
const KNUCKLE_AXIS = new Vector3(0, -1, 0);
const HAND_MAGAZINE_Q = new Quaternion();
const HAND_REL = new Quaternion();
const HAND_TWIST = new Quaternion();
const TWIST_Q = new Quaternion();
const TWIST_PARENT = new Quaternion();
const TWIST_WORLD = new Quaternion();

/** Where the palm closes, in hand-bone space: inward from the hand's centre plane, below the wrist, toward the thumb. */
/** Share of the usual swing of a held knife's hand onto its forearm (the rest keeps the first-person hold). */
export const KNIFE_WRIST_ALIGN = .5;
export const OPERATIVE_PALM_POINT: Record<OperativeHandHold, readonly [number, number, number]> = {
  grip: [.027, -.066, .004],
  pistol: [.034, -.062, 0],
  support: [.017, -.060, .004],
  magazine: [.034, -.066, 0],
  free: [0, 0, 0],
};
/** Seats a held grenade in the closed palm (weapon-local, from the weapon socket). */
const HELD_GRENADE_OFFSET: readonly [number, number, number] = [-.027, -.016, -.028];
const PIN_WRIST_TARGET = new Vector3(), PIN_PALM_OFFSET = new Vector3();
const THROW_WRIST_TARGET = new Vector3();

function eulerYXZToQuatRef(rx: number, ry: number, rz: number, out: Quaternion): Quaternion {
  const cx = Math.cos(rx * 0.5), sx = Math.sin(rx * 0.5);
  const cy = Math.cos(ry * 0.5), sy = Math.sin(ry * 0.5);
  const cz = Math.cos(rz * 0.5), sz = Math.sin(rz * 0.5);
  // q = qY * qX * qZ (matches glTF generator convention)
  const yxX = cy * sx, yxY = sy * cx, yxZ = -sy * sx, yxW = cy * cx;
  out.set(
    yxX * cz + yxY * sz,
    yxY * cz - yxX * sz,
    yxZ * cz + yxW * sz,
    yxW * cz - yxZ * sz,
  );
  return out.normalize();
}

function accumulateWeightedQuat(acc: Quaternion, q: Quaternion, weight: number, first: boolean): void {
  if (first) {
    acc.set(q.x * weight, q.y * weight, q.z * weight, q.w * weight);
    return;
  }
  const sign = acc.x * q.x + acc.y * q.y + acc.z * q.z + acc.w * q.w < 0 ? -weight : weight;
  acc.x += q.x * sign;
  acc.y += q.y * sign;
  acc.z += q.z * sign;
  acc.w += q.w * sign;
}

function normalizeQuatSafe(q: Quaternion): Quaternion {
  const lenSq = q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w;
  if (lenSq < 1e-12) {
    q.set(0, 0, 0, 1);
    return q;
  }
  const inv = 1 / Math.sqrt(lenSq);
  q.x *= inv; q.y *= inv; q.z *= inv; q.w *= inv;
  return q;
}

function slerpHemisphereRef(a: Quaternion, b: Quaternion, t: number, out: Quaternion): Quaternion {
  let bx = b.x, by = b.y, bz = b.z, bw = b.w;
  let dot = a.x * bx + a.y * by + a.z * bz + a.w * bw;
  if (dot < 0) {
    dot = -dot;
    bx = -bx; by = -by; bz = -bz; bw = -bw;
  }
  if (dot > 0.9995) {
    out.set(mix(a.x, bx, t), mix(a.y, by, t), mix(a.z, bz, t), mix(a.w, bw, t));
    return normalizeQuatSafe(out);
  }
  const theta = Math.acos(clamp(dot, -1, 1));
  const sinT = Math.sin(theta);
  const wA = Math.sin((1 - t) * theta) / sinT;
  const wB = Math.sin(t * theta) / sinT;
  out.set(a.x * wA + bx * wB, a.y * wA + by * wB, a.z * wA + bz * wB, a.w * wA + bw * wB);
  return normalizeQuatSafe(out);
}

/** Rotate vector `v` by quaternion `q` into `out` (in glTF RH bone space). */
function rotateVecByQuatRef(v: Vector3, q: Quaternion, out: Vector3): Vector3 {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  out.set(
    v.x + q.w * tx + (q.y * tz - q.z * ty),
    v.y + q.w * ty + (q.z * tx - q.x * tz),
    v.z + q.w * tz + (q.x * ty - q.y * tx),
  );
  return out;
}

/** Shortest-arc quaternion rotating unit vector `from` onto unit vector `to`. */
function quatFromToRef(from: Vector3, to: Vector3, out: Quaternion): Quaternion {
  const dot = clamp(Vector3.Dot(from, to), -1, 1);
  if (dot > 0.99999) {
    out.set(0, 0, 0, 1);
    return out;
  }
  if (dot < -0.99999) {
    const axis = Math.abs(from.x) < 0.8 ? Vector3.CrossToRef(from, Vector3.Right(), SCRATCH_V6) : Vector3.CrossToRef(from, Vector3.Up(), SCRATCH_V6);
    axis.normalize();
    return Quaternion.RotationAxisToRef(axis, Math.PI, out);
  }
  const c = Vector3.CrossToRef(from, to, SCRATCH_V6);
  out.set(c.x, c.y, c.z, 1 + dot);
  return normalizeQuatSafe(out);
}

/** Build a right-handed quaternion whose local `+Y` aligns with `up` and `+Z` leans toward `forward`. */
function quatFromUpForwardRef(up: Vector3, forward: Vector3, out: Quaternion): Quaternion {
  const y = SCRATCH_V4.copyFrom(up);
  if (y.lengthSquared() < 1e-10) y.set(0, 1, 0);
  else y.normalize();
  const z = SCRATCH_V5.copyFrom(forward);
  const proj = Vector3.Dot(z, y);
  z.x -= y.x * proj; z.y -= y.y * proj; z.z -= y.z * proj;
  if (z.lengthSquared() < 1e-8) {
    if (Math.abs(y.y) < 0.9) z.set(0, 1, 0);
    else z.set(1, 0, 0);
    const p2 = Vector3.Dot(z, y);
    z.x -= y.x * p2; z.y -= y.y * p2; z.z -= y.z * p2;
  }
  z.normalize();
  // Right-handed: x = cross(y, z) so det([x, y, z]) = +1!
  const x = Vector3.CrossToRef(y, z, SCRATCH_V6);
  Matrix.FromXYZAxesToRef(x, y, z, SCRATCH_M1);
  return Quaternion.FromRotationMatrixToRef(SCRATCH_M1, out).normalize();
}

type LightLimited = Material & { maxSimultaneousLights?: number };
/** Babylon's own default for a material. */
const DEFAULT_LIGHT_LIMIT = 4;

/**
 * Caches loaded CT and T glTF 2.0 `.glb` `AssetContainer`s once per Babylon `Scene`,
 * and instantiates independent rigged skeletons per live operative or corpse.
 */
export class OperativeRigLibrary {
  private readonly scene: Scene;
  private readonly containers = new Map<OperativeForce, AssetContainer>();
  private readonly loading = new Map<OperativeForce, Promise<AssetContainer | undefined>>();
  private disposed = false;
  private readonly errors = new Map<OperativeForce, Error>();
  private readonly torsoFronts = new Map<OperativeForce, OperativeTorsoFront | null>();
  /** Light limit of each material before any operative was loaded. */
  private readonly lightLimits = new WeakMap<Material, number>();

  constructor(scene: Scene) {
    this.scene = scene;
  }

  isReady(force: OperativeForce): boolean {
    return !this.disposed && this.containers.has(force);
  }

  /** Begin asynchronous background preload of `.glb` assets in browser environments. */
  preload(force?: OperativeForce): void {
    if (this.disposed) return;
    if (typeof fetch !== 'function' || typeof window === 'undefined') return;
    const targets: OperativeForce[] = force ? [force] : ['ct', 't'];
    for (const f of targets) {
      if (this.containers.has(f) || this.loading.has(f)) continue;
      const promise = this.loadFromUrl(f, OPERATIVE_MODEL_URLS[f]);
      this.loading.set(f, promise);
    }
  }

  /** Resolves only when both body assets are available; missing assets must not produce invisible players. */
  async prepare():Promise<void> {
    await Promise.all((['ct','t'] as const).map(async force=>{
      if(this.isReady(force))return;
      if(this.errors.has(force))throw this.errors.get(force)!;
      let loading=this.loading.get(force);
      if(!loading){loading=this.loadFromUrl(force,OPERATIVE_MODEL_URLS[force]);this.loading.set(force,loading);}
      if(!await loading)throw this.errors.get(force)??new Error(`The ${force.toUpperCase()} 3D model could not load.`);
    }));
  }

  private async loadFromUrl(force: OperativeForce, url: string): Promise<AssetContainer | undefined> {
    try {
      this.rememberLightLimits();
      const container = await SceneLoader.LoadAssetContainerAsync('', url, this.scene, undefined, '.glb');
      if (this.disposed) {
        container.dispose();
        return undefined;
      }
      this.prepareContainer(container);
      this.containers.set(force, container);
      return container;
    } catch (cause) {
      this.errors.set(force,new Error(`The ${force.toUpperCase()} 3D model could not load. Restart the exhibition to retry.`,{cause}));
      return undefined;
    } finally {
      this.loading.delete(force);
    }
  }

  /** Deterministic in-memory `.glb` load (used by NullEngine tests and custom asset loaders). */
  async loadFromBuffer(force: OperativeForce, bytes: Uint8Array): Promise<AssetContainer> {
    const existing = this.containers.get(force);
    if (existing) existing.dispose();
    this.rememberLightLimits();
    const container = await SceneLoader.LoadAssetContainerAsync('', bytes, this.scene, undefined, '.glb');
    if (this.disposed) {
      container.dispose();
      throw new Error('OperativeRigLibrary disposed during load');
    }
    this.prepareContainer(container);
    this.containers.set(force, container);
    return container;
  }

  private rememberLightLimits(): void {
    for (const material of this.scene.materials) {
      const limit = (material as LightLimited).maxSimultaneousLights;
      if (limit !== undefined && !this.lightLimits.has(material)) this.lightLimits.set(material, limit);
    }
  }

  /**
   * Babylon's glTF loader raises the light limit of every material in the scene to the number of lights in it. On a
   * map with many lamps that passes the GPU's vertex uniform blocks (12), and those materials stop compiling: on
   * Spillway every held weapon vanished. Put the limits back.
   */
  private restoreLightLimits(container: AssetContainer): void {
    for (const material of [...this.scene.materials, ...container.materials]) {
      const limited = material as LightLimited;
      const limit = this.lightLimits.get(material) ?? DEFAULT_LIGHT_LIMIT;
      if (limited.maxSimultaneousLights !== undefined && limited.maxSimultaneousLights > limit) limited.maxSimultaneousLights = limit;
    }
  }

  private prepareContainer(container: AssetContainer): void {
    this.restoreLightLimits(container);
    // Tune PBR materials so they read crisply under FpsLiveViewer's directional + hemispheric rig
    // even without a heavy IBL environment cubemap.
    for (const mat of container.materials) {
      if (mat instanceof PBRMaterial) {
        if (mat.name.endsWith('_UniformFabric')) mat.albedoTexture = equipmentSurface(this.scene, 'cloth');
        if (mat.name.endsWith('_TacticalGear')) mat.albedoTexture = equipmentSurface(this.scene, 'leather');
        if (mat.name.endsWith('_HeadgearComposite')) mat.albedoTexture = equipmentSurface(this.scene, mat.name.startsWith('CT') ? 'paint' : 'cloth');
        mat.directIntensity = 1.38;
        mat.ambientColor = new Color3(0.22, 0.24, 0.26);
        mat.usePhysicalLightFalloff = false;
        mat.backFaceCulling = true;
      }
    }
    for (const group of container.animationGroups) {
      group.stop();
    }
  }

  /** Instantiate an independent 22-bone rigged operative sharing GPU geometry & PBR materials. */
  instantiate(force: OperativeForce, id: string): RiggedOperativeInstance | undefined {
    if (this.disposed) return undefined;
    const container = this.containers.get(force);
    if (!container) return undefined;

    const prefix = `rig-${id}-`;
    const entries = container.instantiateModelsToScene(
      (name) => `${prefix}${name}`,
      false,
      { doNotInstantiate: true },
    );

    const rootNode = entries.rootNodes[0];
    if (!(rootNode instanceof TransformNode)) {
      entries.dispose();
      return undefined;
    }
    const root: TransformNode = rootNode;
    const skeleton = entries.skeletons[0];
    if (!skeleton) {
      entries.dispose();
      return undefined;
    }

    // Collect skinned meshes (typically 4 draw calls: Body, Gear, Headgear, Hardware)
    const meshes: Mesh[] = [];
    const shadowCasters: Mesh[] = [];
    for (const m of root.getChildMeshes(false)) {
      if (!(m instanceof Mesh) || m.getTotalVertices() === 0) continue;
      m.isPickable = false;
      m.receiveShadows = true;
      meshes.push(m);
      // Only main body & headgear silhouette cast shadows (2 casters/operative, zero thin-strap shimmer)
      if (m.name.endsWith('Operative_Body') || m.name.endsWith('Operative_Headgear')) {
        shadowCasters.push(m);
      }
    }

    // Map all 22 canonical bones by name
    const nodeByName = new Map<string, TransformNode>();
    for (const node of root.getChildTransformNodes(false)) {
      const stripped = node.name.startsWith(prefix) ? node.name.slice(prefix.length) : node.name;
      nodeByName.set(stripped, node);
    }
    const bones = {} as Record<OperativeBoneName, TransformNode>;
    const boneList: TransformNode[] = [];
    const bindLocalPos: Vector3[] = [];
    for (const boneName of OPERATIVE_RIG_BONES) {
      const node = nodeByName.get(boneName);
      if (!node) {
        entries.dispose();
        return undefined;
      }
      if (!node.rotationQuaternion) node.rotationQuaternion = Quaternion.Identity();
      bones[boneName] = node;
      boneList.push(node);
      bindLocalPos.push(node.position.clone());
    }

    const bindWorldPos = {} as Record<OperativeBoneName, Vector3>;
    OPERATIVE_RIG_BONES.forEach((name, i) => {
      const parent = BONE_PARENTS[i];
      bindWorldPos[name] = parent < 0 ? bindLocalPos[i].clone() : bindWorldPos[OPERATIVE_RIG_BONES[parent]].add(bindLocalPos[i]);
    });

    // Extract fast keyframe tracks from the instantiated AnimationGroups (and stop auto-play so our
    // layered skeletal blender deterministically drives all 22 bones every frame).
    const clips = new Map<OperativeClipName, SampledClip>();
    for (const group of entries.animationGroups) {
      group.stop();
      group.reset();
      const rawName = group.name.startsWith(prefix) ? group.name.slice(prefix.length) : group.name;
      if (!OPERATIVE_ANIMATION_CLIPS.includes(rawName as OperativeClipName)) continue;
      const clipName = rawName as OperativeClipName;
      const rotTracks: SampledClip['rotTracks'] = new Array(OPERATIVE_RIG_BONES.length);
      let hipPosTrack: SampledClip['hipPosTrack'];
      let fps = 60;
      for (const ta of group.targetedAnimations) {
        const targetNode = ta.target as TransformNode | undefined;
        if (!targetNode?.name) continue;
        const bName = targetNode.name.startsWith(prefix) ? targetNode.name.slice(prefix.length) : targetNode.name;
        const bIdx = BONE_INDEX[bName as OperativeBoneName];
        if (bIdx === undefined) continue;
        fps = ta.animation.framePerSecond || 60;
        if (ta.animation.targetProperty === 'rotationQuaternion') {
          rotTracks[bIdx] = ta.animation as unknown as { evaluate(frame: number): Quaternion };
        } else if (ta.animation.targetProperty === 'position' && bName === 'Hips') {
          hipPosTrack = ta.animation as unknown as { evaluate(frame: number): Vector3 };
        }
      }
      const span = Math.max(1e-4, group.to - group.from);
      clips.set(clipName, {
        name: clipName,
        from: group.from,
        to: group.to,
        duration: span / fps,
        rotTracks,
        hipPosTrack,
      });
    }

    const locomotionWeights: Record<LocomotionClipName, number> = {
      Idle: 1,
      WalkForward: 0,
      RunForward: 0,
      WalkBack: 0,
      StrafeLeft: 0,
      StrafeRight: 0,
      CrouchIdle: 0,
      CrouchWalk: 0,
      Jump: 0,
    };

    let torsoFront = this.torsoFronts.get(force);
    if (torsoFront === undefined) { torsoFront = bakeOperativeTorsoFront(skeleton, meshes) ?? null; this.torsoFronts.set(force, torsoFront); }
    return {
      force,
      id,
      root,
      meshes,
      shadowCasters,
      skeleton,
      ...(torsoFront ? { torsoFront } : {}),
      bones,
      boneList,
      bindLocalPos,
      bindWorldPos,
      clips,
      animationGroups: entries.animationGroups,
      locomotionWeights,
      scratchRots: OPERATIVE_RIG_BONES.map(() => Quaternion.Identity()),
      scratchWorldRots: OPERATIVE_RIG_BONES.map(() => Quaternion.Identity()),
      scratchWorldPos: OPERATIVE_RIG_BONES.map(() => Vector3.Zero()),
      scratchHipPos: bindLocalPos[BONE_INDEX.Hips].clone(),
      flinchClock: 1,
      wasFlinching: false,
      ragdollActive: false,
      feet: createOperativeFeet(),
      idlePhase: (hashOperativeId(id) % 997) / 997,
      knifeBlend: 0,
      legWeight: 1,
      rightHoldWeight: 1,
      leftHoldWeight: 1,
      rightHandWeight: 1,
      leftHandWeight: 1,
      dispose: () => {
        for (const g of entries.animationGroups) g.stop();
        entries.dispose();
      },
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const container of this.containers.values()) container.dispose();
    this.containers.clear();
    this.loading.clear();
  }
}

/** Update forward kinematics in glTF bone-root space (`rig.scratchWorldPos` & `rig.scratchWorldRots`). */
function computeRigFK(rig: RiggedOperativeInstance, from = 0, to = OPERATIVE_RIG_BONES.length - 1): void {
  for (let i = from; i <= to; i++) {
    const p = BONE_PARENTS[i];
    const localPos = i === BONE_INDEX.Hips ? rig.scratchHipPos : rig.bindLocalPos[i];
    const localRot = rig.scratchRots[i];
    if (p < 0) {
      rig.scratchWorldPos[i].copyFrom(localPos);
      rig.scratchWorldRots[i].copyFrom(localRot);
    } else {
      rotateVecByQuatRef(localPos, rig.scratchWorldRots[p], SCRATCH_V1);
      rig.scratchWorldPos[i].copyFrom(rig.scratchWorldPos[p]).addInPlace(SCRATCH_V1);
      rig.scratchWorldRots[p].multiplyToRef(localRot, rig.scratchWorldRots[i]);
      normalizeQuatSafe(rig.scratchWorldRots[i]);
    }
  }
}

/**
 * 2-bone analytical IK solver in glTF RH bone space (`UpperArm -> Forearm -> Hand`).
 * Blends smoothly onto the weapon grip target without snapping or popping the elbow pole.
 */
function solveRiggedArmIK(
  rig: RiggedOperativeInstance,
  side: 'left' | 'right',
  targetGltf: Vector3,
  blendWeight: number,
  torsoTwist: number,
  elbowOut = 0,
): void {
  if (blendWeight <= 0.001) return;
  const shParentIdx = side === 'left' ? BONE_INDEX.LeftShoulder : BONE_INDEX.RightShoulder;
  const uaIdx = side === 'left' ? BONE_INDEX.LeftUpperArm : BONE_INDEX.RightUpperArm;
  const faIdx = side === 'left' ? BONE_INDEX.LeftForearm : BONE_INDEX.RightForearm;
  const haIdx = side === 'left' ? BONE_INDEX.LeftHand : BONE_INDEX.RightHand;

  const shPos = rig.scratchWorldPos[uaIdx];
  const elPos = rig.scratchWorldPos[faIdx];
  const wrPos = rig.scratchWorldPos[haIdx];

  const upperLen = Vector3.Distance(shPos, elPos);
  const lowerLen = Vector3.Distance(elPos, wrPos);
  if (upperLen < 1e-4 || lowerLen < 1e-4) return;

  // Target vector from shoulder to wrist target
  const toTarget = IK_TO_TARGET.copyFrom(targetGltf).subtractInPlace(shPos);
  const rawDist = toTarget.length();
  if (rawDist < 1e-5) return;
  const minDist = Math.abs(upperLen - lowerLen) + 0.015;
  const maxDist = upperLen + lowerLen - 0.004;
  const dist = clamp(rawDist, minDist, maxDist);
  const dir = IK_DIR.copyFrom(toTarget).scaleInPlace(1 / rawDist);

  // Law of cosines for shoulder angle alpha (angle between upper arm and shoulder->target vector)
  const cosAlpha = clamp((upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist), -1, 1);
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  // Outward-downward elbow pole in the aim frame, turned into glTF RH root space (+X = left, -X = right)
  const sideSign = side === 'left' ? 1 : -1;
  // A shouldered gun lifts the firing elbow, which opens the shoulder pocket for the stock.
  const pole = aimToRootRef(-sideSign * (0.34 + 0.36 * elbowOut), -0.90 + 0.35 * elbowOut, -0.16, torsoTwist, IK_POLE);
  const dotPD = Vector3.Dot(pole, dir);
  pole.x -= dir.x * dotPD; pole.y -= dir.y * dotPD; pole.z -= dir.z * dotPD;
  if (pole.lengthSquared() < 1e-6) pole.set(sideSign, -1, 0);
  pole.normalize();

  // Desired elbow position & unit segment directions
  const desiredUpperDir = IK_UPPER.set(
    dir.x * cosAlpha + pole.x * sinAlpha,
    dir.y * cosAlpha + pole.y * sinAlpha,
    dir.z * cosAlpha + pole.z * sinAlpha,
  ).normalize();
  const desiredElbow = IK_ELBOW.set(
    shPos.x + desiredUpperDir.x * upperLen,
    shPos.y + desiredUpperDir.y * upperLen,
    shPos.z + desiredUpperDir.z * upperLen,
  );
  // Aim the forearm at the reachable point, not at an out-of-range target.
  const desiredLowerDir = IK_LOWER.set(
    shPos.x + dir.x * dist - desiredElbow.x,
    shPos.y + dir.y * dist - desiredElbow.y,
    shPos.z + dir.z * dist - desiredElbow.z,
  );
  if (desiredLowerDir.lengthSquared() < 1e-8) return;
  desiredLowerDir.normalize();

  // Current upper-arm segment direction in glTF bone-root space
  const currUpperDir = IK_CURRENT.copyFrom(elPos).subtractInPlace(shPos).normalize();
  quatFromToRef(currUpperDir, desiredUpperDir, SCRATCH_Q1);
  // New upper-arm world rotation = delta * oldWorldRot
  SCRATCH_Q1.multiplyToRef(rig.scratchWorldRots[uaIdx], SCRATCH_Q2);
  normalizeQuatSafe(SCRATCH_Q2);

  // Convert upper-arm world rot to local rot relative to Shoulder parent
  rig.scratchWorldRots[shParentIdx].conjugateToRef(SCRATCH_Q3);
  SCRATCH_Q3.multiplyToRef(SCRATCH_Q2, SCRATCH_Q4);
  normalizeQuatSafe(SCRATCH_Q4);
  slerpHemisphereRef(rig.scratchRots[uaIdx], SCRATCH_Q4, blendWeight, rig.scratchRots[uaIdx]);

  // Recompute upper-arm world rot after blend
  rig.scratchWorldRots[shParentIdx].multiplyToRef(rig.scratchRots[uaIdx], rig.scratchWorldRots[uaIdx]);
  normalizeQuatSafe(rig.scratchWorldRots[uaIdx]);

  // Current forearm direction under updated upper-arm rotation
  rig.scratchWorldRots[uaIdx].multiplyToRef(rig.scratchRots[faIdx], SCRATCH_Q2);
  normalizeQuatSafe(SCRATCH_Q2);
  const bindLowerDir = IK_BIND.copyFrom(rig.bindLocalPos[haIdx]).normalize();
  const currLowerDir = rotateVecByQuatRef(bindLowerDir, SCRATCH_Q2, IK_CURRENT).normalize();
  quatFromToRef(currLowerDir, desiredLowerDir, SCRATCH_Q1);
  SCRATCH_Q1.multiplyToRef(SCRATCH_Q2, SCRATCH_Q3);
  normalizeQuatSafe(SCRATCH_Q3);

  // Convert forearm world rot to local rot relative to UpperArm
  rig.scratchWorldRots[uaIdx].conjugateToRef(SCRATCH_Q4);
  SCRATCH_Q4.multiplyToRef(SCRATCH_Q3, SCRATCH_Q1);
  normalizeQuatSafe(SCRATCH_Q1);
  slerpHemisphereRef(rig.scratchRots[faIdx], SCRATCH_Q1, blendWeight, rig.scratchRots[faIdx]);
}

/** Aim-frame Babylon LH vector to glTF RH root space (undoes the feet/aim twist and mirrors X). */
function aimToRootRef(x: number, y: number, z: number, torsoTwist: number, out: Vector3): Vector3 {
  const ct = Math.cos(torsoTwist), st = Math.sin(torsoTwist);
  return out.set(-(x * ct + z * st), y, -x * st + z * ct);
}

/**
 * World rotation (glTF RH root space) a hand takes on the weapon. In the bind pose a hand hangs with its fingers
 * along -Y, its thumb toward +Z and its palm facing the body.
 */
function weaponHandRotationRef(
  side: 'left' | 'right',
  hold: OperativeHandHold,
  gun: OperativeGunRotation,
  torsoTwist: number,
  out: Quaternion,
): void {
  const cz = Math.cos(gun.roll), sz = Math.sin(gun.roll);
  const cx = Math.cos(gun.pitch), sx = Math.sin(gun.pitch);
  const cy = Math.cos(gun.yaw), sy = Math.sin(gun.yaw);
  // Columns of Ry * Rx * Rz (weapon forward and up in the aim frame)
  const f = aimToRootRef(cx * sy, -sx, cx * cy, torsoTwist, HAND_F);
  const u = aimToRootRef(-sz * cy + cz * sx * sy, cz * cx, sz * sy + cz * sx * cy, torsoTwist, HAND_U);
  const l = Vector3.CrossToRef(u, f, HAND_L);
  if (hold === 'support') {
    // Palm under the handguard, fingers across and forward, wrist a little low.
    const oblique = 0.62, roll = 0.16;
    const co = Math.cos(oblique), so = Math.sin(oblique), cr = Math.cos(roll), sr = Math.sin(roll);
    const lx = l.x * cr - u.x * sr, ly = l.y * cr - u.y * sr, lz = l.z * cr - u.z * sr;
    HAND_Y.set(lx * co - f.x * so, ly * co - f.y * so, lz * co - f.z * so);
    HAND_Z.set(f.x * co + lx * so, f.y * co + ly * so, f.z * co + lz * so);
  } else {
    // Fingers forward around the grip, thumb up, palm toward the weapon; tilted along the grip's rake.
    const tilt = hold === 'grip' ? 0.30 : hold === 'pistol' ? 0.42 : 0.12;
    const yawIn = side === 'left' && hold === 'magazine' ? 0.42 : 0;
    const c = Math.cos(tilt), s = Math.sin(tilt), ci = Math.cos(yawIn), si = Math.sin(yawIn);
    const fx = f.x * ci - l.x * si, fy = f.y * ci - l.y * si, fz = f.z * ci - l.z * si;
    HAND_Y.set(-fx * c + u.x * s, -fy * c + u.y * s, -fz * c + u.z * s);
    HAND_Z.set(u.x * c + fx * s, u.y * c + fy * s, u.z * c + fz * s);
  }
  Vector3.CrossToRef(HAND_Y, HAND_Z, HAND_X);
  Matrix.FromXYZAxesToRef(HAND_X, HAND_Y, HAND_Z, SCRATCH_M1);
  Quaternion.FromRotationMatrixToRef(SCRATCH_M1, out).normalize();
}

/** Turns a solved hand onto its hold, sharing the roll with the forearm so the wrist does not wring. */
function orientHeldHand(rig: RiggedOperativeInstance, side: 'left' | 'right', desired: Quaternion, weight: number): void {
  if (weight <= 0.001) return;
  const faIdx = side === 'left' ? BONE_INDEX.LeftForearm : BONE_INDEX.RightForearm;
  const haIdx = side === 'left' ? BONE_INDEX.LeftHand : BONE_INDEX.RightHand;
  const uaIdx = side === 'left' ? BONE_INDEX.LeftUpperArm : BONE_INDEX.RightUpperArm;
  // Hand rotation relative to the forearm
  rig.scratchWorldRots[faIdx].conjugateToRef(SCRATCH_Q1);
  SCRATCH_Q1.multiplyToRef(desired, HAND_REL);
  normalizeQuatSafe(HAND_REL);
  if (HAND_REL.w < 0) HAND_REL.set(-HAND_REL.x, -HAND_REL.y, -HAND_REL.z, -HAND_REL.w);
  // Roll about the forearm's own axis, about half of it carried by the forearm
  const axis = IK_BIND.copyFrom(rig.bindLocalPos[haIdx]).normalize();
  const along = HAND_REL.x * axis.x + HAND_REL.y * axis.y + HAND_REL.z * axis.z;
  HAND_TWIST.set(axis.x * along, axis.y * along, axis.z * along, HAND_REL.w);
  normalizeQuatSafe(HAND_TWIST);
  slerpHemisphereRef(IDENTITY_Q, HAND_TWIST, 0.55 * weight, SCRATCH_Q2);
  rig.scratchRots[faIdx].multiplyToRef(SCRATCH_Q2, rig.scratchRots[faIdx]);
  normalizeQuatSafe(rig.scratchRots[faIdx]);
  rig.scratchWorldRots[uaIdx].multiplyToRef(rig.scratchRots[faIdx], rig.scratchWorldRots[faIdx]);
  normalizeQuatSafe(rig.scratchWorldRots[faIdx]);
  rig.scratchWorldRots[faIdx].conjugateToRef(SCRATCH_Q1);
  SCRATCH_Q1.multiplyToRef(desired, SCRATCH_Q2);
  normalizeQuatSafe(SCRATCH_Q2);
  slerpHemisphereRef(rig.scratchRots[haIdx], SCRATCH_Q2, weight, rig.scratchRots[haIdx]);
}

/** Closes one hand on an aim-frame target: wrist placed so the palm meets it, then the hand turned onto the hold. */
function holdWithHand(
  rig: RiggedOperativeInstance,
  side: 'left' | 'right',
  target: readonly [number, number, number],
  hold: OperativeHandHold,
  gun: OperativeGunRotation | undefined,
  torsoTwist: number,
  weight: number,
  handWeight: number,
  magazineGrip = 0,
  elbowOut = 0,
  alignWrist = 0,
): void {
  if (weight <= 0.001) return;
  const shoulder = side === 'left' ? BONE_INDEX.LeftShoulder : BONE_INDEX.RightShoulder;
  const hand = side === 'left' ? BONE_INDEX.LeftHand : BONE_INDEX.RightHand;
  aimToRootRef(target[0], target[1], target[2], torsoTwist, IK_TARGET);
  const oriented = gun !== undefined && hold !== 'free';
  if (oriented) {
    weaponHandRotationRef(side, hold, gun, torsoTwist, HAND_Q);
    const palm = OPERATIVE_PALM_POINT[hold];
    HAND_PALM.set(side === 'left' ? -palm[0] : palm[0], palm[1], palm[2]);
    if (magazineGrip > 0) {
      const [inward, down, thumb] = OPERATIVE_PALM_POINT.magazine;
      HAND_PALM.set(mix(HAND_PALM.x, -inward, magazineGrip), mix(HAND_PALM.y, down, magazineGrip), mix(HAND_PALM.z, thumb, magazineGrip));
      weaponHandRotationRef(side, 'magazine', gun, torsoTwist, HAND_MAGAZINE_Q);
      slerpHemisphereRef(HAND_Q, HAND_MAGAZINE_Q, magazineGrip, HAND_Q);
    }
    rotateVecByQuatRef(HAND_PALM, HAND_Q, HAND_X);
    IK_TARGET.subtractInPlace(HAND_X);
  }
  solveRiggedArmIK(rig, side, IK_TARGET, weight, torsoTwist, elbowOut);
  if (oriented) {
    computeRigFK(rig, shoulder, hand);
    if (alignWrist > 0 && magazineGrip < 1) {
      // Swing the knuckles toward the solved forearm while retaining the grip's roll.
      // Rotating about the palm moves the wrist, so solve once more at that offset.
      const elbow = side === 'left' ? BONE_INDEX.LeftForearm : BONE_INDEX.RightForearm;
      rig.scratchWorldPos[hand].subtractToRef(rig.scratchWorldPos[elbow], FOREARM_AXIS).normalize();
      rotateVecByQuatRef(KNUCKLE_AXIS, HAND_Q, WRIST_AXIS);
      quatFromToRef(WRIST_AXIS, FOREARM_AXIS, WRIST_ARC);
      slerpHemisphereRef(IDENTITY_Q, WRIST_ARC, 0.88 * alignWrist * weight * handWeight * (1 - magazineGrip), WRIST_ARC);
      WRIST_ARC.multiplyToRef(HAND_Q, HAND_Q);
      rotateVecByQuatRef(HAND_PALM, HAND_Q, HAND_X);
      aimToRootRef(target[0], target[1], target[2], torsoTwist, IK_TARGET).subtractInPlace(HAND_X);
      solveRiggedArmIK(rig, side, IK_TARGET, weight, torsoTwist, elbowOut);
      computeRigFK(rig, shoulder, hand);
    }
    orientHeldHand(rig, side, HAND_Q, weight * handWeight);
  }
}

const LEG_PARTS = {
  left: [BONE_INDEX.LeftUpLeg, BONE_INDEX.LeftLeg, BONE_INDEX.LeftFoot],
  right: [BONE_INDEX.RightUpLeg, BONE_INDEX.RightLeg, BONE_INDEX.RightFoot],
} as const;
const LEG_HIP = new Vector3(), LEG_DIR = new Vector3(), LEG_POLE = new Vector3(), LEG_KNEE = new Vector3(), LEG_ANKLE = new Vector3(), LEG_UP = new Vector3();
const LEG_TARGETS = [new Vector3(), new Vector3()] as const;
const LEG_Q = new Quaternion(), LEG_WORLD = new Quaternion(), LEG_INV = new Quaternion(), LEG_LOCAL = new Quaternion();

/** Stands both legs on the world-planted feet. The pelvis sinks just enough for both to reach. */
function plantRiggedLegs(rig: RiggedOperativeInstance, at: NonNullable<RiggedOperativeAnimationInput['footing']>, dt: number): void {
  if (rig.legWeight < 0.004 || !rig.feet.initialized) return;
  const weight = rig.legWeight;
  const sin = Math.sin(at.yaw), cos = Math.cos(at.yaw);
  const { feet } = rig;
  feet.feet.forEach((foot, i) => {
    const ankle = operativeAnkle(foot);
    const dx = ankle.x - at.x, dz = ankle.z - at.z;
    // World to glTF root space: undo the pelvis yaw, then mirror X.
    LEG_TARGETS[i].set(-(dx * cos - dz * sin), ankle.y - at.y, dx * sin + dz * cos);
  });
  const hipL = rig.scratchWorldPos[BONE_INDEX.LeftUpLeg], hipR = rig.scratchWorldPos[BONE_INDEX.RightUpLeg];
  const maxDrop = mix(mix(0.14, 0.20, feet.stair), 0.22, feet.params.crouch);
  const drop = operativePelvisDrop([hipL, hipR], LEG_TARGETS, maxDrop);
  // The pelvis follows at a bounded speed; a leg that cannot reach for a frame simply stays straight.
  feet.drop += clamp((drop - feet.drop) * (1 - Math.exp(-dt * (drop > feet.drop ? 26 : 10))),
    -mix(.55, 1.6, feet.stair) * dt, mix(.95, 2.8, feet.stair) * dt);
  if (feet.drop > 1e-4) {
    rig.scratchHipPos.y -= feet.drop * weight;
    // Sinking the pelvis moves every joint by the same amount.
    for (const joint of rig.scratchWorldPos) joint.y -= feet.drop * weight;
    rig.scratchWorldPos[BONE_INDEX.Root].y += feet.drop * weight;
  }
  (['left', 'right'] as const).forEach((side, i) => {
    const [upIdx, lowIdx, footIdx] = LEG_PARTS[side];
    const hip = LEG_HIP.copyFrom(rig.scratchWorldPos[upIdx]);
    const dir = LEG_DIR.copyFrom(LEG_TARGETS[i]).subtractInPlace(hip);
    const raw = dir.length();
    if (raw < 1e-4) return;
    dir.scaleInPlace(1 / raw);
    const { thigh, shin } = GAIT_LEG;
    const reach = clamp(raw, 0.06, thigh + shin - 0.0015);
    const cosA = clamp((thigh * thigh + reach * reach - shin * shin) / (2 * thigh * reach), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    // Knees track forward over the toes with a modest natural opening (avoids bow-legged crouch squats while keeping knees clear).
    const footYaw = -(feet.feet[i].yaw - at.yaw);
    const open = Math.atan2(Math.sin(footYaw), Math.cos(footYaw)) * 0.64 + (side === 'left' ? 0.08 : -0.08);
    const pole = LEG_POLE.set(Math.sin(open), 0, Math.cos(open));
    const along = Vector3.Dot(pole, dir);
    pole.x -= dir.x * along; pole.y -= dir.y * along; pole.z -= dir.z * along;
    if (pole.lengthSquared() < 1e-5) pole.set(side === 'left' ? 0.15 : -0.15, 0, 1);
    pole.normalize();
    const knee = LEG_KNEE.set(hip.x + dir.x * thigh * cosA + pole.x * thigh * sinA, hip.y + dir.y * thigh * cosA + pole.y * thigh * sinA, hip.z + dir.z * thigh * cosA + pole.z * thigh * sinA);
    const ankle = LEG_ANKLE.set(hip.x + dir.x * reach, hip.y + dir.y * reach, hip.z + dir.z * reach);
    const place = (idx: number, parentIdx: number, world: Quaternion) => {
      rig.scratchWorldRots[parentIdx].conjugateToRef(LEG_INV);
      LEG_INV.multiplyToRef(world, LEG_LOCAL);
      normalizeQuatSafe(LEG_LOCAL);
      slerpHemisphereRef(rig.scratchRots[idx], LEG_LOCAL, weight, rig.scratchRots[idx]);
      rig.scratchWorldRots[parentIdx].multiplyToRef(rig.scratchRots[idx], rig.scratchWorldRots[idx]);
      normalizeQuatSafe(rig.scratchWorldRots[idx]);
    };
    quatFromUpForwardRef(LEG_UP.copyFrom(hip).subtractInPlace(knee), pole, LEG_WORLD);
    place(upIdx, BONE_INDEX.Hips, LEG_WORLD);
    quatFromUpForwardRef(LEG_UP.copyFrom(knee).subtractInPlace(ankle), pole, LEG_WORLD);
    place(lowIdx, upIdx, LEG_WORLD);
    eulerYXZToQuatRef(feet.feet[i].pitch, footYaw, 0, LEG_Q);
    place(footIdx, lowIdx, LEG_Q);
  });
}

/** Yaws one bone about the body's vertical axis, whatever lean its parents carry. */
function yawBoneAboutVertical(rig: RiggedOperativeInstance, boneIdx: number, parentIdx: number, angle: number): void {
  if (Math.abs(angle) < 1e-5) return;
  computeRigFK(rig, 0, boneIdx);
  Quaternion.RotationAxisToRef(UNIT_Y, angle, TWIST_Q);
  TWIST_Q.multiplyToRef(rig.scratchWorldRots[boneIdx], TWIST_WORLD);
  rig.scratchWorldRots[parentIdx].conjugateToRef(TWIST_PARENT);
  TWIST_PARENT.multiplyToRef(TWIST_WORLD, rig.scratchRots[boneIdx]);
  normalizeQuatSafe(rig.scratchRots[boneIdx]);
}

/**
 * Layered skeletal animation driver for a 22-bone glTF operative rig:
 *  1. Lower-body & base locomotion blending across the 9 baked clips synchronized to `stridePhase`.
 *  2. Upper-body / full-body action overrides (`Reload`, `ThrowGrenade`, `PlantBomb`, `DefuseBomb`, `HitFlinch`).
 *  3. Additive aim pitch/yaw across `Spine1`, `Chest`, `Neck`, `Head`.
 *  4. 2-bone analytical weapon-aiming arm IK & `RightWeaponSocket` attachment.
 */
export function applyRiggedOperativeAnimation(
  rig: RiggedOperativeInstance,
  input: RiggedOperativeAnimationInput,
): void {
  if (rig.ragdollActive) {
    resetRiggedOperativeTransform(rig);
  }
  const dt = Math.max(0.001, Math.min(0.1, input.elapsed));
  const weightBlend = 1 - Math.exp(-dt * 14);

  // --- Feet: plant and step in the world, before the clips are sampled so the pelvis keeps time with them ---
  const grounded = input.footing !== undefined && !input.airborne;
  rig.legWeight = mix(rig.legWeight, grounded ? 1 : 0, 1 - Math.exp(-dt * (grounded ? 20 : 18)));
  if (grounded && rig.legWeight > 0.99) rig.legWeight = 1;
  if (grounded) {
    const at = input.footing!;
    stepOperativeFeet(rig.feet, {
      x: at.x, z: at.z, floorY: at.floorY, feetYaw: at.yaw, time: input.currentTime, teleported: at.teleported, floorAt: at.floorAt, stairs: at.stairs,
      crouch: input.planting || input.defusing ? Math.max(0.9, input.crouchPose) : input.crouchPose,
    });
  } else if (rig.legWeight < 0.5) rig.feet.initialized = false;

  // --- Layer 1: Normalized Locomotion Weights ---
  const targetW: Record<LocomotionClipName, number> = {
    Idle: 0,
    WalkForward: 0,
    RunForward: 0,
    WalkBack: 0,
    StrafeLeft: 0,
    StrafeRight: 0,
    CrouchIdle: 0,
    CrouchWalk: 0,
    Jump: 0,
  };

  if (input.airborne) {
    targetW.Jump = 1;
  } else {
    const crouch = clamp01(input.crouchPose);
    const stand = 1 - crouch;
    const move = clamp01(input.walkAmount);
    const still = 1 - move;

    targetW.CrouchIdle = crouch * still;
    targetW.CrouchWalk = crouch * move;
    targetW.Idle = stand * still;

    if (stand * move > 1e-4) {
      const fwdPos = Math.max(0, input.forward);
      const fwdNeg = Math.max(0, -input.forward);
      const latRight = Math.max(0, input.lateral);
      const latLeft = Math.max(0, -input.lateral);
      const dirSum = fwdPos + fwdNeg + latRight + latLeft;
      const moveShare = stand * move;
      if (dirSum > 1e-4) {
        const inv = moveShare / dirSum;
        const run = clamp01(input.runAmount);
        targetW.WalkForward = fwdPos * inv * (1 - run);
        targetW.RunForward = fwdPos * inv * run;
        targetW.WalkBack = fwdNeg * inv;
        targetW.StrafeRight = latRight * inv;
        targetW.StrafeLeft = latLeft * inv;
      } else {
        targetW.WalkForward = moveShare;
      }
    }
  }

  let weightSum = 0;
  for (const name of LOCOMOTION_CLIPS) {
    rig.locomotionWeights[name] = mix(rig.locomotionWeights[name], targetW[name], weightBlend);
    weightSum += rig.locomotionWeights[name];
  }
  if (weightSum > 1e-6) {
    for (const name of LOCOMOTION_CLIPS) rig.locomotionWeights[name] /= weightSum;
  } else {
    rig.locomotionWeights.Idle = 1;
  }

  // Synchronized normalized phase for rhythmic stride clips (zero foot-skating!)
  const gaitU = grounded ? rig.feet.phase : (((input.stridePhase / (Math.PI * 2)) % 1) + 1) % 1;
  const jumpU = clamp(0.445 - input.airVel * 0.074, 0.16, 0.79);

  // Sample & blend base locomotion across all 22 bones
  const boneCount = OPERATIVE_RIG_BONES.length;
  const boneInit = new Uint8Array(boneCount);
  rig.scratchHipPos.set(0, 0, 0);
  let hipPosWeight = 0;

  for (const name of LOCOMOTION_CLIPS) {
    const w = rig.locomotionWeights[name];
    if (w < 0.002) continue;
    const clip = rig.clips.get(name);
    if (!clip) continue;
    const u =
      name === 'Idle' || name === 'CrouchIdle'
        ? (((input.currentTime / clip.duration + rig.idlePhase) % 1) + 1) % 1
        : name === 'Jump'
          ? jumpU
          : gaitU;
    const frame = clip.from + u * (clip.to - clip.from);

    if (clip.hipPosTrack) {
      const hp = clip.hipPosTrack.evaluate(frame);
      rig.scratchHipPos.x += hp.x * w;
      rig.scratchHipPos.y += hp.y * w;
      rig.scratchHipPos.z += hp.z * w;
      hipPosWeight += w;
    }
    const sampled = grounded && rig.legWeight === 1 && rig.feet.initialized ? BONE_INDEX.LeftUpLeg : boneCount;
    for (let bi = 0; bi < sampled; bi++) {
      // Mirror only the leg tracks across the sagittal plane. Keep the weapon shoulder fixed.
      const mirror = name === 'Jump' && input.jumpLead === -1 && bi >= BONE_INDEX.LeftUpLeg;
      const stride = BONE_INDEX.RightUpLeg - BONE_INDEX.LeftUpLeg;
      const source = mirror ? bi + (bi < BONE_INDEX.RightUpLeg ? stride : -stride) : bi;
      const tr = clip.rotTracks[source];
      const q = tr ? tr.evaluate(frame) : IDENTITY_Q;
      if (mirror) SCRATCH_Q1.set(q.x, -q.y, -q.z, q.w);
      accumulateWeightedQuat(rig.scratchRots[bi], mirror ? SCRATCH_Q1 : q, w, boneInit[bi] === 0);
      boneInit[bi] = 1;
    }
  }

  if (hipPosWeight > 1e-5) {
    rig.scratchHipPos.scaleInPlace(1 / hipPosWeight);
  } else {
    rig.scratchHipPos.copyFrom(rig.bindLocalPos[BONE_INDEX.Hips]);
  }
  for (let bi = 0; bi < boneCount; bi++) {
    if (boneInit[bi]) normalizeQuatSafe(rig.scratchRots[bi]);
    else rig.scratchRots[bi].set(0, 0, 0, 1);
  }

  // Subtle landing squash compression on hips & knees
  if (input.landSquash > 0) {
    rig.scratchHipPos.y -= 0.055 * input.landSquash;
  }

  // --- Layer 2: Action Clip Overrides (PlantBomb, DefuseBomb, ThrowGrenade, Reload, HitFlinch) ---
  const applyActionClip = (clipName: OperativeClipName, u: number, blendW: number, upperOnly: boolean) => {
    if (blendW <= 0.002) return;
    const clip = rig.clips.get(clipName);
    if (!clip) return;
    const clampedU = clamp01(u);
    const frame = clip.from + clampedU * (clip.to - clip.from);
    if (!upperOnly && clip.hipPosTrack) {
      const hp = clip.hipPosTrack.evaluate(frame);
      Vector3.LerpToRef(rig.scratchHipPos, hp, blendW, rig.scratchHipPos);
    }
    for (let bi = 0; bi < boneCount; bi++) {
      if (upperOnly && !UPPER_BODY_MASK.has(OPERATIVE_RIG_BONES[bi])) continue;
      const tr = clip.rotTracks[bi];
      if (!tr) continue;
      slerpHemisphereRef(rig.scratchRots[bi], tr.evaluate(frame), blendW, rig.scratchRots[bi]);
    }
  };

  const pin = input.pinPull;
  const pullingPin = (pin?.reach ?? 0) > .001;
  const showingThrow = !input.planting && !input.defusing && (input.inUtilityPrep || input.isThrowing || pullingPin);
  const overhand = showingThrow && input.throwArc === 'overhand' && input.throwMotion ? utilityOverhandMotion(input.throwMotion) : undefined;
  if (!showingThrow) rig.throwWindup = undefined;

  if (input.planting) {
    applyActionClip('PlantBomb', ((input.currentTime / 3.2) % 1 + 1) % 1, 1.0, false);
  } else if (input.defusing) {
    applyActionClip('DefuseBomb', ((input.currentTime / 2.4) % 1 + 1) % 1, 1.0, false);
  } else if (showingThrow) {
    const equipping = input.prepPhase === 'equip' && !input.isThrowing;
    const { cast = 0, recovery = 0 } = input.throwMotion ?? {};
    const previous = input.footing?.teleported ? 1 : rig.throwWindup ?? (input.isThrowing ? cast : 1);
    rig.throwWindup = equipping ? 0 : clamp01(previous + dt / .31 + cast * dt * 10);
    const windup = rig.throwWindup;
    const weight = windup * windup * (3 - 2 * windup);
    // The snapshot can advance from equip to windup in one frame. Blend the two skinned poses.
    if (windup < 1) applyActionClip('ThrowGrenade', .14, 1, true);
    if (input.throwArc === 'underhand' || input.throwArc === 'medium') {
      const under = input.throwArc === 'underhand';
      const reach = cast * Math.pow(1 - recovery, 1.30);
      const settle = weight * (1 - recovery * .70);
      const arm = (bone: OperativeBoneName, pitch: number, yaw: number, roll: number) => {
        eulerYXZToQuatRef(pitch, yaw, roll, SCRATCH_Q1);
        const rotation = rig.scratchRots[BONE_INDEX[bone]];
        slerpHemisphereRef(rotation, SCRATCH_Q1, settle, rotation);
      };
      arm('Chest', under ? .16 - reach * .18 : .02, -.16 + reach * .34, 0);
      arm('RightUpperArm', under ? .16 - reach * 1.08 : -.48 - reach * .39, .10 - reach * .28, under ? -.13 : -.48 + reach * .28);
      arm('RightForearm', under ? -.40 - reach * .48 : -1.25 + reach * .63, -.10, 0);
      arm('LeftUpperArm', -.58 - reach * .14, -.39, .10);
      arm('LeftForearm', -1.00, .06, 0);
    } else {
      // Keep the clip in the cocked part of the windup until the arm drives forward.
      const throwU = .43 + .05 * (overhand?.coil ?? 0) + .15 * (overhand?.drive ?? 0) + .57 * recovery;
      applyActionClip('ThrowGrenade', throwU, weight, true);
    }
    if (pullingPin && pin) applyActionClip('ThrowGrenade', .14, pin.reach, true);
  } else if (input.isReloading) {
    const rw = Math.min(1, Math.sin(clamp01(input.reloadProgress) * Math.PI) * 2.2);
    applyActionClip('Reload', input.reloadProgress, rw, true);
  }

  // HitFlinch upper-body override
  if (input.flinch > 0.08 && !rig.wasFlinching) {
    rig.flinchClock = 0;
  }
  rig.wasFlinching = input.flinch > 0.08;
  if (rig.flinchClock < 0.4) {
    rig.flinchClock = Math.min(0.4, rig.flinchClock + dt);
    const flinchWeight = clamp01(input.flinch * 1.15);
    applyActionClip('HitFlinch', rig.flinchClock / 0.4, flinchWeight, true);
  }

  // --- Layer 3: Upper-Body Aim Pitch / Yaw & Head Tracking ---
  // In glTF RH space: looking UP (+totalPitch) is -rotX; turning left is +rotY, turning right is -rotY.
  const aimPitch = clamp(input.totalPitch, -1.15, 1.15);
  const pitchScale = input.planting || input.defusing ? 0.25 : 1.0;
  const kickPitch = clamp(input.shotKick * 0.07, 0, 0.16);
  const addEuler = (boneName: OperativeBoneName, rx: number, ry: number, rz: number) => {
    if (Math.abs(rx) + Math.abs(ry) + Math.abs(rz) < 1e-5) return;
    const idx = BONE_INDEX[boneName];
    eulerYXZToQuatRef(rx, ry, rz, SCRATCH_Q1);
    rig.scratchRots[idx].multiplyToRef(SCRATCH_Q1, rig.scratchRots[idx]);
    normalizeQuatSafe(rig.scratchRots[idx]);
  };

  addEuler('Spine1', (-aimPitch * 0.22 - kickPitch * 0.35) * pitchScale, 0, 0);
  addEuler('Chest', (-aimPitch * 0.30 - kickPitch * 0.45) * pitchScale, 0, input.boltCycling * 0.06);
  // Follow the carry anchors through braking, changes of direction and impact.
  // Split the load down the spine and stabilize the gaze above it.
  if (!input.planting && !input.defusing) {
    const freedom = (1 - .5 * input.crouchPose) * (1 - .85 * input.scopedAds);
    const travel = (1 - rig.locomotionWeights.Jump) * freedom;
    const pitch = (.075 * (input.accelForward ?? 0) + .08 * input.walkAmount * (input.slopeGrade ?? 0)) * travel
      + .14 * input.landSquash;
    const roll = -.058 * (input.accelSide ?? 0) * travel;
    addEuler('Spine', pitch * .6, 0, roll * .55);
    addEuler('Spine1', pitch * .4, 0, roll * .45);
    addEuler('Neck', -pitch * .44, 0, -roll * .4);
    addEuler('Head', -pitch * .38, 0, -roll * .52);
  }

  // Keep a slight forward lean while carrying the knife.
  const knife = input.isKnife && !showingThrow && !input.planting && !input.defusing;
  rig.knifeBlend = mix(rig.knifeBlend, knife ? 1 : 0, weightBlend);
  const guard = rig.knifeBlend * (1 - rig.locomotionWeights.Jump);
  addEuler('Chest', .04 * guard, -.06 * guard, 0);
  addEuler('Neck', 0, .06 * guard, 0);
  // Subtle directional posture counterbalance for backpedaling, crouch-backpedaling, and lateral strafing.
  if (!input.airborne && !input.planting && !input.defusing && input.walkAmount > 0.05) {
    const backShare = Math.max(0, -input.forward) * input.walkAmount;
    const latShare = input.lateral * input.walkAmount;
    const crouchScale = 1 - 0.35 * input.crouchPose;
    if (backShare > 0.05) {
      // Lean the pelvis/lower spine slightly upright when backpedaling so the torso stays balanced over trailing heels.
      addEuler('Hips', -0.055 * backShare * (0.6 + 0.5 * input.crouchPose), 0, 0);
      addEuler('Spine', 0.045 * backShare * (0.6 + 0.5 * input.crouchPose), 0, 0);
    }
    if (Math.abs(latShare) > 0.08) {
      addEuler('Hips', 0, 0, -0.035 * latShare * crouchScale);
      addEuler('Spine', 0, 0, 0.025 * latShare * crouchScale);
    }
  }
  if (overhand) {
    const { coil, drive, follow } = overhand;
    addEuler('Spine1', .07 * follow, -.07 * coil + .08 * drive + .14 * follow, 0);
    addEuler('Chest', .12 * follow, -.08 * coil + .10 * drive + .16 * follow, -.09 * follow);
    addEuler('RightShoulder', -.06 * coil + .08 * drive, -.09 * coil + .13 * drive, -.09 * coil);
  }
  if (showingThrow && pullingPin && pin) {
    addEuler('Chest', .05 * pin.brace, -.05 * pin.kick, .04 * pin.brace);
    addEuler('RightForearm', -.10 * pin.brace + .09 * pin.kick, 0, -.10 * pin.kick);
  }
  addEuler('Neck', (-aimPitch * 0.18) * pitchScale, 0, 0);
  addEuler(
    'Head',
    (-aimPitch * 0.30 + input.scopedAds * 0.08) * pitchScale,
    input.isBlinded ? 0.26 * input.blindBlend : 0,
    input.scopedAds * (input.isBoltWeapon ? 0.18 : 0.12) - input.lateral * 0.02,
  );

  // The feet stay planted at their own yaw; the upper body turns onto the aim.
  const twist = clamp(input.torsoTwist ?? 0, -1.2, 1.2);
  yawBoneAboutVertical(rig, BONE_INDEX.Spine, BONE_INDEX.Hips, -twist * 0.34);
  yawBoneAboutVertical(rig, BONE_INDEX.Spine1, BONE_INDEX.Spine, -twist * 0.36);
  yawBoneAboutVertical(rig, BONE_INDEX.Chest, BONE_INDEX.Spine1, -twist * 0.30);
  const blade = clamp(input.stanceBlade ?? 0, -0.8, 0.8);
  if (Math.abs(blade) > 1e-4) {
    yawBoneAboutVertical(rig, BONE_INDEX.Spine1, BONE_INDEX.Spine, -blade * 0.45);
    yawBoneAboutVertical(rig, BONE_INDEX.Chest, BONE_INDEX.Spine1, -blade * 0.55);
    yawBoneAboutVertical(rig, BONE_INDEX.Neck, BONE_INDEX.Chest, blade * 0.55);
    yawBoneAboutVertical(rig, BONE_INDEX.Head, BONE_INDEX.Neck, blade * 0.45);
    // The support shoulder reaches forward (the collarbone protracts) to bring the hand to the handguard.
    yawBoneAboutVertical(rig, BONE_INDEX.LeftShoulder, BONE_INDEX.Chest, -blade * 0.8);
  }

  computeRigFK(rig);
  if (input.footing) plantRiggedLegs(rig, input.footing, dt);

  // --- Layer 4: Weapon-Aiming 2-Bone Arm IK + Weapon Socket Sync ---
  const freeAction = !showingThrow;
  const holdBlend = 1 - Math.exp(-dt * 20);
  const rightHold = input.rightHold ?? 'grip';
  const leftHold = input.leftHold ?? 'support';
  // A knife hand keeps part of its first-person turn, so the blade points where it does in the first-person view.
  const alignWrist = input.planting || input.defusing || input.isBomb || showingThrow ? 0 : input.isKnife ? KNIFE_WRIST_ALIGN : 1;
  const wantsRight = freeAction && input.rightGripTarget !== undefined;
  const wantsLeft = freeAction && input.leftGripTarget !== undefined;
  const settle = (value: number, goal: number) => {
    const next = mix(value, goal, holdBlend);
    return Math.abs(next - goal) < 0.004 ? goal : next;
  };
  rig.rightHoldWeight = settle(rig.rightHoldWeight, wantsRight ? 1 : 0);
  rig.leftHoldWeight = settle(rig.leftHoldWeight, wantsLeft ? 1 : 0);
  rig.rightHandWeight = settle(rig.rightHandWeight, rightHold === 'free' ? 0 : 1);
  rig.leftHandWeight = settle(rig.leftHandWeight, leftHold === 'free' ? 0 : 1);
  if (input.rightGripTarget && rig.rightHoldWeight > 0.001) {
    holdWithHand(rig, 'right', input.rightGripTarget, rightHold, input.gunRotation, twist, rig.rightHoldWeight, rig.rightHandWeight, 0, input.longGun ? 1 : 0, alignWrist);
  }
  if (input.leftGripTarget && rig.leftHoldWeight > 0.001) {
    holdWithHand(rig, 'left', input.leftGripTarget, leftHold, input.leftGunRotation ?? input.gunRotation, twist, rig.leftHoldWeight, rig.leftHandWeight, input.leftMagazineGrip, 0, Math.ceil(alignWrist));
  }
  const anchor = input.pinAnchor;
  if (showingThrow && pullingPin && pin && anchor) {
    const separation = Math.max(pin.brace, pin.kick);
    aimToRootRef(-.020 * pin.kick, .020 * pin.brace, -.14 * pin.brace - .12 * pin.kick, twist, THROW_WRIST_TARGET);
    THROW_WRIST_TARGET.addInPlace(rig.scratchWorldPos[BONE_INDEX.RightHand]);
    solveRiggedArmIK(rig, 'right', THROW_WRIST_TARGET, separation, twist);
    const socket = BONE_INDEX.RightWeaponSocket;
    computeRigFK(rig, BONE_INDEX.RightShoulder, socket);
    // Match the weapon's mirrored socket basis so the skinned hand follows the drawn ring.
    PIN_WRIST_TARGET.set(
      -(HELD_GRENADE_OFFSET[0] + anchor.x),
      HELD_GRENADE_OFFSET[1] + anchor.y,
      HELD_GRENADE_OFFSET[2] + anchor.z,
    );
    rotateVecByQuatRef(PIN_WRIST_TARGET, rig.scratchWorldRots[socket], PIN_WRIST_TARGET).addInPlace(rig.scratchWorldPos[socket]);
    const [inward, down, thumb] = OPERATIVE_PALM_POINT.magazine;
    PIN_PALM_OFFSET.set(-inward, down, thumb);
    rotateVecByQuatRef(PIN_PALM_OFFSET, rig.scratchWorldRots[BONE_INDEX.LeftHand], PIN_PALM_OFFSET);
    PIN_WRIST_TARGET.subtractInPlace(PIN_PALM_OFFSET);
    solveRiggedArmIK(rig, 'left', PIN_WRIST_TARGET, pin.reach, twist);
  }
  if (overhand) {
    const { drive, follow } = overhand;
    aimToRootRef(-.05 - .31 * follow, .24 - .50 * follow, .38 - .15 * follow, twist, THROW_WRIST_TARGET);
    THROW_WRIST_TARGET.addInPlace(rig.scratchWorldPos[BONE_INDEX.RightUpperArm]);
    solveRiggedArmIK(rig, 'right', THROW_WRIST_TARGET, Math.max(drive, follow), twist);
  }

  // Write final local transforms to the 22 Babylon TransformNodes
  rig.bones.Hips.position.copyFrom(rig.scratchHipPos);
  for (let bi = 0; bi < boneCount; bi++) {
    const node = rig.boneList[bi];
    if (!node.rotationQuaternion) node.rotationQuaternion = rig.scratchRots[bi].clone();
    else node.rotationQuaternion.copyFrom(rig.scratchRots[bi]);
  }

  // Keep RightWeaponSocket world matrix fresh and attach thrown grenade / weapon offset during active throws
  if (input.gunNode && showingThrow) {
    syncWeaponNodeToRightSocket(rig, input.gunNode, HELD_GRENADE_OFFSET);
  }
}

/**
 * Syncs a Babylon LH weapon `TransformNode` to the rigged operative's `RightWeaponSocket` world
 * transform with positive-determinant orthonormal axes (preventing mirroring from glTF `__root__`).
 */
export function syncWeaponNodeToRightSocket(
  rig: RiggedOperativeInstance,
  weaponNode: TransformNode,
  localOffset?: readonly [number, number, number],
): void {
  // Update world matrices along the RightWeaponSocket ancestor chain
  rig.root.computeWorldMatrix(true);
  const chain: OperativeBoneName[] = [
    'Root', 'Hips', 'Spine', 'Spine1', 'Chest',
    'RightShoulder', 'RightUpperArm', 'RightForearm', 'RightHand', 'RightWeaponSocket',
  ];
  for (const name of chain) rig.bones[name].computeWorldMatrix(true);

  const socket = rig.bones.RightWeaponSocket;
  const worldMat = socket.getWorldMatrix();
  const m = worldMat.m;

  // Under glTF __root__ (scale = (1, 1, -1), rotY = pi), row 0 (glTF +X) maps to Babylon -X (left).
  // Negating row 0 yields a right-handed-to-left-handed det = +1 weapon basis (no inside-out normals!).
  const rx = SCRATCH_V1.set(-m[0], -m[1], -m[2]).normalize();
  const ry = SCRATCH_V2.set(m[4], m[5], m[6]).normalize();
  const rz = SCRATCH_V3.set(m[8], m[9], m[10]).normalize();
  Matrix.FromXYZAxesToRef(rx, ry, rz, SCRATCH_M1);
  Quaternion.FromRotationMatrixToRef(SCRATCH_M1, SCRATCH_Q1).normalize();

  weaponNode.position.set(m[12], m[13], m[14]);
  if (localOffset) {
    weaponNode.position.x += rx.x * localOffset[0] + ry.x * localOffset[1] + rz.x * localOffset[2];
    weaponNode.position.y += rx.y * localOffset[0] + ry.y * localOffset[1] + rz.y * localOffset[2];
    weaponNode.position.z += rx.z * localOffset[0] + ry.z * localOffset[1] + rz.z * localOffset[2];
  }
  SCRATCH_Q1.toEulerAnglesToRef(weaponNode.rotation);
}

/**
 * Grenade pouch sockets on the rigged torso: glTF bind-pose position and outward yaw, on the belt line clear of
 * the magazine pouches.
 */
const CARRY_SOCKETS: Record<'smoke' | 'flash' | 'he' | 'incendiary', { x: number; y: number; z: number; yaw: number }> = {
  smoke: { x: -0.1390, y: 0.952, z: 0.0932, yaw: -0.70 },
  flash: { x: 0.1390, y: 0.950, z: 0.0932, yaw: 0.70 },
  he: { x: -0.1759, y: 0.956, z: 0.0353, yaw: -1.32 },
  incendiary: { x: 0.1759, y: 0.950, z: 0.0353, yaw: 1.32 },
};

/** Mounts the inventory-driven grenade meshes on the rigged torso. */
export function attachCarriedUtilityToRig(
  rig: RiggedOperativeInstance,
  carry: readonly { kind: 'smoke' | 'flash' | 'he' | 'incendiary'; mesh: Mesh }[] | undefined,
): void {
  const spine = rig.bones.Spine, bind = rig.bindWorldPos.Spine;
  for (const { kind, mesh } of carry ?? []) {
    const socket = CARRY_SOCKETS[kind];
    mesh.parent = spine;
    mesh.position.set(socket.x - bind.x, socket.y - bind.y, socket.z - bind.z);
    mesh.rotation.set(0.10, socket.yaw, 0);
  }
}

/**
 * Captures the rigged skeleton's live pose in `operativeRoot`-local space (feet y = 0, facing +Z)
 * so a newly spawned Verlet ragdoll begins smoothly from the exact animation frame of death.
 */
export function captureRiggedOperativeRagdollPose(
  rig: RiggedOperativeInstance,
  operativeRoot: TransformNode,
  torsoTwist = 0,
): LiveRagdollPose {
  operativeRoot.computeWorldMatrix(true);
  rig.root.computeWorldMatrix(true);
  for (const bone of rig.boneList) bone.computeWorldMatrix(true);

  const inverse = operativeRoot.getWorldMatrix().clone().invert();
  const atBone = (name: OperativeBoneName): [number, number, number] => {
    const pos = rig.bones[name].getAbsolutePosition();
    Vector3.TransformCoordinatesToRef(pos, inverse, SCRATCH_V1);
    // The root faces the planted feet; the ragdoll is created at the aim yaw.
    const ct = Math.cos(torsoTwist), st = Math.sin(torsoTwist);
    return [SCRATCH_V1.x * ct - SCRATCH_V1.z * st, SCRATCH_V1.y, SCRATCH_V1.x * st + SCRATCH_V1.z * ct];
  };

  return {
    pelvis: atBone('Hips'),
    chest: atBone('Chest'),
    head: atBone('Head'),
    ls: atBone('LeftUpperArm'),
    le: atBone('LeftForearm'),
    lh: atBone('LeftHand'),
    rs: atBone('RightUpperArm'),
    re: atBone('RightForearm'),
    rh: atBone('RightHand'),
    lhp: atBone('LeftUpLeg'),
    lk: atBone('LeftLeg'),
    lf: atBone('LeftFoot'),
    rhp: atBone('RightUpLeg'),
    rk: atBone('RightLeg'),
    rf: atBone('RightFoot'),
  };
}

/** Restores `rig.root` after a borrowed rig finishes serving as a ragdoll corpse. */
export function resetRiggedOperativeTransform(rig: RiggedOperativeInstance): void {
  rig.ragdollActive = false;
  rig.throwWindup = undefined;
  rig.feet.initialized = false;
  rig.root.position.set(0, 0, 0);
  rig.bones.Hips.position.copyFrom(rig.bindLocalPos[BONE_INDEX.Hips]);
  for (let i = 0; i < rig.boneList.length; i++) {
    rig.boneList[i].rotationQuaternion?.set(0, 0, 0, 1);
  }
}

/**
 * Drives the 22-bone glTF skeleton smoothly from the active Verlet `LiveRagdoll` particle points.
 * Moves `rig.root` to the world pelvis so skinned bounding spheres stay centered on the corpse.
 */
export function applyRagdollToRiggedOperative(rig: RiggedOperativeInstance, rag: LiveRagdoll): void {
  const p = rag.points;
  rig.ragdollActive = true;

  // Center rig.root at world pelvis; keep Hips bone at local (0,0,0) so bounds follow the corpse!
  const px = p.pelvis.x, py = p.pelvis.y, pz = p.pelvis.z;
  rig.root.position.set(px, py, pz);
  rig.bones.Hips.position.set(0, 0, 0);

  // Under glTF __root__ (scale=(1,1,-1), rotY=pi), world offset (dx,dy,dz) maps to local glTF (-dx, dy, dz).
  const toLocal = (j: RagJoint, out: Vector3): Vector3 =>
    out.set(-(p[j].x - px), p[j].y - py, p[j].z - pz);

  const pelvisL = toLocal('pelvis', SCRATCH_V1).clone();
  const chestL = toLocal('chest', SCRATCH_V2).clone();
  const headL = toLocal('head', SCRATCH_V3).clone();
  const lsL = toLocal('ls', SCRATCH_V4).clone();
  const rsL = toLocal('rs', SCRATCH_V5).clone();

  // Torso frame in glTF RH: up = chest - pelvis, rightToLeft = ls - rs (+X), forward = cross(ls-rs, up) (+Z)
  const torsoUp = chestL.subtract(pelvisL);
  if (torsoUp.lengthSquared() < 1e-8) torsoUp.set(0, 1, 0);
  else torsoUp.normalize();
  const across = lsL.subtract(rsL);
  const torsoFwd = Vector3.Cross(across, torsoUp);
  if (torsoFwd.lengthSquared() < 1e-8) torsoFwd.set(0, 0, 1);
  else torsoFwd.normalize();

  // Initialize all local bone rotations to identity
  for (let i = 0; i < OPERATIVE_RIG_BONES.length; i++) {
    rig.scratchRots[i].set(0, 0, 0, 1);
  }

  // Orient Hips along torso frame
  quatFromUpForwardRef(torsoUp, torsoFwd, rig.scratchRots[BONE_INDEX.Hips]);

  // Compute world rotations along Spine -> Chest -> Neck
  const worldQ = rig.scratchWorldRots;
  worldQ[BONE_INDEX.Root].set(0, 0, 0, 1);
  worldQ[BONE_INDEX.Hips].copyFrom(rig.scratchRots[BONE_INDEX.Hips]);
  for (const idx of [BONE_INDEX.Spine, BONE_INDEX.Spine1, BONE_INDEX.Chest]) {
    worldQ[idx].copyFrom(worldQ[BONE_INDEX.Hips]);
  }

  // Head/Neck follow chest -> head vector
  const neckDir = headL.subtract(chestL);
  if (neckDir.lengthSquared() > 1e-6) {
    neckDir.normalize();
    quatFromUpForwardRef(neckDir, torsoFwd, SCRATCH_Q1);
    worldQ[BONE_INDEX.Chest].conjugateToRef(SCRATCH_Q2);
    SCRATCH_Q2.multiplyToRef(SCRATCH_Q1, SCRATCH_Q3);
    normalizeQuatSafe(SCRATCH_Q3);
    // Split bend evenly between Neck and Head for smooth collar/neck skinning
    slerpHemisphereRef(Quaternion.Identity(), SCRATCH_Q3, 0.5, rig.scratchRots[BONE_INDEX.Neck]);
    rig.scratchRots[BONE_INDEX.Head].copyFrom(rig.scratchRots[BONE_INDEX.Neck]);
  }

  // Helper to orient a downward-hanging limb bone from RagJoint `a` toward `b`
  const orientLimbBone = (boneName: OperativeBoneName, childName: OperativeBoneName, a: RagJoint, b: RagJoint) => {
    const idx = BONE_INDEX[boneName];
    const parentIdx = BONE_PARENTS[idx];
    const childIdx = BONE_INDEX[childName];

    const pa = toLocal(a, SCRATCH_V1).clone();
    const pb = toLocal(b, SCRATCH_V2).clone();
    const segDir = pb.subtract(pa);
    if (segDir.lengthSquared() < 1e-8) {
      worldQ[idx].copyFrom(worldQ[parentIdx]);
      return;
    }
    segDir.normalize();

    // Target world orientation: local -Y aligns with segDir (so local +Y aligns with -segDir), +Z leans toward torsoFwd
    const upAxis = segDir.scale(-1);
    quatFromUpForwardRef(upAxis, torsoFwd, SCRATCH_Q1);

    // Compensate small rest-pose angular tilt of arm bones (e.g. slight A-pose bind offset)
    const bindDir = SCRATCH_V3.copyFrom(rig.bindLocalPos[childIdx]).normalize();
    quatFromToRef(bindDir, new Vector3(0, -1, 0), SCRATCH_Q2);
    SCRATCH_Q1.multiplyToRef(SCRATCH_Q2, SCRATCH_Q3);
    normalizeQuatSafe(SCRATCH_Q3);

    worldQ[parentIdx].conjugateToRef(SCRATCH_Q4);
    SCRATCH_Q4.multiplyToRef(SCRATCH_Q3, rig.scratchRots[idx]);
    normalizeQuatSafe(rig.scratchRots[idx]);
    worldQ[parentIdx].multiplyToRef(rig.scratchRots[idx], worldQ[idx]);
    normalizeQuatSafe(worldQ[idx]);
  };

  worldQ[BONE_INDEX.LeftShoulder].copyFrom(worldQ[BONE_INDEX.Chest]);
  worldQ[BONE_INDEX.RightShoulder].copyFrom(worldQ[BONE_INDEX.Chest]);

  orientLimbBone('LeftUpperArm', 'LeftForearm', 'ls', 'le');
  orientLimbBone('LeftForearm', 'LeftHand', 'le', 'lh');
  orientLimbBone('RightUpperArm', 'RightForearm', 'rs', 're');
  orientLimbBone('RightForearm', 'RightHand', 're', 'rh');
  orientLimbBone('LeftUpLeg', 'LeftLeg', 'lhp', 'lk');
  orientLimbBone('LeftLeg', 'LeftFoot', 'lk', 'lf');
  orientLimbBone('RightUpLeg', 'RightLeg', 'rhp', 'rk');
  orientLimbBone('RightLeg', 'RightFoot', 'rk', 'rf');

  // Apply computed rotations to the 22 Babylon TransformNodes
  for (let i = 0; i < rig.boneList.length; i++) {
    const node = rig.boneList[i];
    if (!node.rotationQuaternion) node.rotationQuaternion = rig.scratchRots[i].clone();
    else node.rotationQuaternion.copyFrom(rig.scratchRots[i]);
  }
}
