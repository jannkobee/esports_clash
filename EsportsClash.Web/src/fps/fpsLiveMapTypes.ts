import type { FpsPoint, FpsTerrainLevel, FpsWall, LiveSurfaceAcoustic } from './fpsSpatialWorld.ts';
import type { LiveSkyAtmosphere, LiveSurface } from './fpsLiveGraphics.ts';
import type { LiveTerrainRuntime, LiveTerrainSolid, LiveTerrainSpec } from './fpsLiveTerrain.ts';
import type { LiveSmokeLineup } from './fpsSmokeLineupDefinitions.ts';

export type LiveMapId = 'fontessa' | 'spillway';

export interface LiveSolid extends FpsWall {
  id: string;
  height: number;
  color: string;
  baseY?: number;
  bulletPenetration?: number;
  surface?: LiveSurfaceAcoustic;
  cutawayGroup?: 'roof' | 'overpass' | 'ceiling';
}

export interface LiveWorldPoint extends FpsPoint { y: number }
export interface LiveWallIntersection { wall: LiveSolid; t: number }

export interface LiveRadialShape {
  x: number;
  z: number;
  minY: number;
  maxY: number;
  radius: number;
  innerRadius?: number;
}

export interface LiveMapBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  clampMinX: number;
  clampMaxX: number;
  clampMinZ: number;
  clampMaxZ: number;
  navMinX: number;
  navMaxX: number;
  navMinZ: number;
  navMaxZ: number;
}

export interface LiveMapCallout {
  name: string;
  x: number;
  z: number;
  level?: FpsTerrainLevel;
}

export interface LiveJumpablePerch {
  id: string;
  name: string;
  top: FpsPoint;
  height: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  approach: FpsPoint;
  approaches: readonly FpsPoint[];
}

export interface LivePlantChoice extends FpsPoint {
  style: string;
}

export interface LiveApproachTemplate {
  key: string;
  point: FpsPoint;
  purpose: 'entry' | 'control' | 'flank' | 'clear';
  minZ?: number;
  maxZ?: number;
}

export interface LiveSiteTactics {
  staging: readonly FpsPoint[];
  rally: readonly FpsPoint[];
  entries: readonly FpsPoint[];
  flash: FpsPoint;
  holds: readonly FpsPoint[];
  postPlant: readonly FpsPoint[];
  retakeEntrances: readonly FpsPoint[];
  postPlantCheeky: readonly FpsPoint[];
  retakeExtras: readonly FpsPoint[];
  retakeStaging: readonly FpsPoint[];
  plantChoices: readonly LivePlantChoice[];
}

export interface LiveTacticalProfile {
  A: LiveSiteTactics;
  B: LiveSiteTactics;
  mid: {
    approach: FpsPoint;
    control: FpsPoint;
    underpass: { west: FpsPoint; east: FpsPoint };
    window: {
      hold: FpsPoint;
      watch: FpsPoint;
      rearApproach: FpsPoint;
      sideApproach?: FpsPoint;
      tApproach?: FpsPoint;
    };
    splits: { A: FpsPoint; B: FpsPoint };
  };
  chokes: readonly {
    name: string;
    center: FpsPoint;
    width: number;
    axis: 'x' | 'z';
    /** This physical opening is an approach to the site even if its start is farther from the site. */
    routeSite?: 'A' | 'B';
  }[];
  callouts: readonly LiveMapCallout[];
  intelClassify: (point: FpsPoint) => 'A' | 'B' | 'Mid';
  assaultExtras: (site: 'A' | 'B', from: FpsPoint) => LiveApproachTemplate[];
  anchorPoints: { A: readonly FpsPoint[]; B: readonly FpsPoint[] };
  lurkPoints: { A: readonly FpsPoint[]; B: readonly FpsPoint[] };
  spawnDirection: { defendForwardSign: 1 | -1 };
  surfaceRegions?: readonly {
    id: string;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    level?: FpsTerrainLevel;
    surface: LiveSurfaceAcoustic;
  }[];
}

/** What a map states about itself in `definition.tactical`: labels and physical facts that send no bot anywhere.
 *  Every go-here point comes from `generatedTacticalProfile` (fpsLiveMapCandidates.ts); W3-5 removed the authored
 *  point lists (owner, 2026-12-11). */
export type LiveMapLabels = Pick<LiveTacticalProfile, 'chokes' | 'callouts' | 'intelClassify' | 'spawnDirection' | 'surfaceRegions'> & {
  /** The covered Mid passage, an area label read by the creep score (sound carries less in the open). */
  underpassRegion?: { minX: number; maxX: number; minZ: number; maxZ: number };
};

export interface LiveMapAudioProfile {
  defaultSurface: LiveSurfaceAcoustic;
  reverbWet: number;
  reverbDelayMs: number;
  lowpassHz: number;
  gunshotTailDecay: number;
}

export interface LiveMapVisualAtmosphere {
  sky: LiveSkyAtmosphere;
  sunDirection: { x: number; y: number; z: number };
  sunHex: string;
  sunIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  fogHex: string;
  fogDensity: number;
  baseGroundHex: string;
  baseGroundSurface: LiveSurface;
}

export interface LiveMapBroadcastConfig {
  displayName: string;
  subtitle: string;
  themeTag: string;
  radarViewBox: { minX: number; minY: number; width: number; height: number };
  overviewCamera: {
    position: { x: number; y: number; z: number };
    target: { x: number; y: number; z: number };
    fov: number;
  };
  showcasePoses: readonly {
    position: { x: number; y: number; z: number };
    target: { x: number; y: number; z: number };
    label: string;
  }[];
  freezeShowcaseCenter: { x: number; z: number; height: number };
  pipAnchorHeights: { A: number; B: number };
}

export interface LiveMapNavConfig {
  defaultStep: number;
  fineLevelStep: number;
  levels: readonly FpsTerrainLevel[];
  fineNodes: readonly FpsPoint[];
  fineLinks: readonly [FpsPoint, FpsPoint][];
}

export interface LiveJumpShortcut {
  action: string;
  start: FpsPoint;
  landings: readonly (FpsPoint & { height: number })[];
}

export interface LiveDestructibleSpec {
  id: string;
  name: string;
  solid: LiveSolid;
  hp: number;
  material: 'wood' | 'metal' | 'glass';
  callout?: string;
  soundRadius?: number;
  /** While intact it also blocks movement, so breaking it opens a way through (a boarded-up hole). */
  blocksMovement?: boolean;
  /** How the viewer draws it: a framed shutter (default) or planks nailed across an opening. */
  look?: 'shutter' | 'boards';
}

export interface LiveMapDefinition {
  id: LiveMapId;
  runtimeId: string;
  name: string;
  width: number;
  depth: number;
  bounds: LiveMapBounds;
  influenceGrid: { minX: number; minZ: number; cols: number; rows: number; cellSize: number };
  spawns: { attackers: FpsPoint; defenders: FpsPoint };
  sites: Record<'A' | 'B', FpsPoint>;
  siteRadii?: { A: number; B: number };
  solids: readonly LiveSolid[];
  movementSolids?: readonly LiveSolid[];
  collisionSolids?: readonly LiveSolid[];
  destructibles?: readonly LiveDestructibleSpec[];
  terrainSpec: LiveTerrainSpec;
  radialShapesById: Readonly<Record<string, { maxHeight: number; shapes: readonly LiveRadialShape[] }>>;
  jumpShortcuts?: readonly LiveJumpShortcut[];
  perchIgnorePattern: RegExp;
  resolveAssetStyle: (id: string) => { purpose: string; surface: LiveSurface; color?: string };
  tactical: LiveMapLabels;
  authoredSmokeLineups: readonly LiveSmokeLineup[];
  nav: LiveMapNavConfig;
  audio: LiveMapAudioProfile;
  atmosphere: LiveMapVisualAtmosphere;
  broadcast: LiveMapBroadcastConfig;
  learningCompatibility?: string;
}

/** What each map point costs to cross, shared by searches with the same threats, caution and heat. Starts empty. */
export interface LiveRouteExposure { values?: Float64Array }
export interface LiveMapRuntime {
  readonly id: LiveMapId;
  readonly definition: LiveMapDefinition;
  readonly terrain: LiveTerrainRuntime;
  readonly walls: readonly LiveSolid[];
  readonly movementSolids: readonly LiveSolid[];
  readonly collisionSolids: readonly LiveSolid[];
  readonly movementSolidsAt: (a: FpsPoint, b?: FpsPoint, radius?: number) => readonly LiveSolid[];
  readonly collisionSolidsAt: (a: FpsPoint, b?: FpsPoint, radius?: number) => readonly LiveSolid[];
  readonly wallLookup: ReadonlyMap<string, LiveSolid>;
  readonly navNodes: readonly FpsPoint[];
  readonly neighbors: readonly (readonly number[])[];
  readonly jumpablePerches: readonly LiveJumpablePerch[];
  readonly authoredSmokeLineups: readonly LiveSmokeLineup[];
  readonly walkable: (point: FpsPoint) => boolean;
  readonly movementSegmentClear: (a: FpsPoint, b: FpsPoint) => boolean;
  /** True when a crouched body fits along the segment but a standing one does not (a low lintel or breach). */
  readonly crouchPassage: (a: FpsPoint, b: FpsPoint) => boolean;
  readonly safePoint: (point: FpsPoint) => FpsPoint;
  readonly actorSolids: (point: FpsPoint, feetY?: number, height?: number, crouchJump?: boolean) => LiveSolid[];
  readonly supportHeight: (point: FpsPoint, feetY: number, crouchJump?: boolean) => number;
  readonly findPath: (from: FpsPoint, destination: FpsPoint, threats?: readonly FpsPoint[], caution?: number, heatAt?: (point: FpsPoint) => number) => FpsPoint[];
  readonly findPathsFrom: (from: FpsPoint, threats?: readonly FpsPoint[], caution?: number, heatAt?: (point: FpsPoint) => number, exposure?: LiveRouteExposure) => (destination: FpsPoint) => FpsPoint[];
  readonly pathLength: (from: FpsPoint, to: FpsPoint) => number;
  readonly wallSegmentHit: (from: LiveWorldPoint, to: LiveWorldPoint, wall: LiveSolid) => number | undefined;
  readonly wallIntersections: (from: LiveWorldPoint, to: LiveWorldPoint) => LiveWallIntersection[];
  readonly sightline: (a: FpsPoint, b: FpsPoint, eyeA?: number, eyeB?: number) => boolean;
  /** The solid blocking a line of sight, or undefined when it is clear (the same test as `sightline`). */
  readonly sightBlocker: (a: FpsPoint, b: FpsPoint, eyeA?: number, eyeB?: number) => LiveSolid | undefined;
  readonly grenadeSightline: (from: FpsPoint & { y: number }, to: FpsPoint & { y: number }) => boolean;
  readonly findCover: (from: FpsPoint, threat: FpsPoint, allies: readonly FpsPoint[], quality?: number, knownThreats?: readonly FpsPoint[], heatAt?: (point: FpsPoint) => number) => FpsPoint | undefined;
  readonly findPeek: (from: FpsPoint, contact: FpsPoint) => FpsPoint | undefined;
  readonly clearAngles: (from: FpsPoint, toward: FpsPoint) => { id: string; point: FpsPoint }[];
  /** Corners from `clearAngles` that hide a standable pocket unseen from `from` and able to see `toward`. */
  readonly hiddenAngles: (from: FpsPoint, toward: FpsPoint) => { id: string; point: FpsPoint; pocket: FpsPoint }[];
  readonly callout: (point: FpsPoint) => string;
  readonly intelArea: (point: FpsPoint) => 'A' | 'B' | 'Mid';
  readonly surfaceAt: (point: FpsPoint, y?: number) => LiveSurfaceAcoustic;
  readonly learningCompatibility: string;
}
