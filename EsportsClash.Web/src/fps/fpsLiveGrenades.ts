import { FONTESSA_MAP_RUNTIME } from './fpsLiveMap.ts';
import type { LiveMapRuntime, LiveSolid } from './fpsLiveMapTypes.ts';
import { SIM_SHORT_THROW_DELAY, SIM_FLIGHT_STEP, resolveGrenadeWallFace } from './fpsLiveSimulationCore.ts';
import { segmentHitsWall, type FpsPoint } from './fpsSpatialWorld.ts';
import type { FpsTeamId } from './fpsTypes.ts';

/** Shared gameplay facts consumed by both physics and the local utility planner. */
/** Mutable only through `applyFpsBalance` (fpsBalance.ts). */
export const LIVE_UTILITY_RULES={smokeRadius:4.8,smokeDuration:18,smokeSpread:1.8,fireRadius:4.2,fireDuration:7,incendiaryDuration:5.5,fireSpread:1.25,fireDamagePerSecond:40,flashRadius:26,flashFacingDuration:2.35,flashTurnedDuration:.45,gravity:18};
export const LIVE_GRENADE_GROUND_BOUNCE=Object.freeze({verticalRetention:.3,horizontalRetention:.68});
export const LIVE_GRENADE_WALL_RETENTION=.45;
export interface LiveGrenadeWallContact {id:string;axis:'x'|'z';face:number}
export function sameLiveGrenadeWallFace(a:Pick<LiveGrenadeWallContact,'axis'|'face'>,b:Pick<LiveGrenadeWallContact,'axis'|'face'>):boolean {
  // Trim and the underlying solid can differ slightly while representing the same bounce surface.
  return a.axis===b.axis&&Math.abs(a.face-b.face)<=.22;
}

/** Verified Counter-Strike 2 utility detonation timers and rest thresholds (in seconds). */
/** Fuses are balance values (mutable only through `applyFpsBalance`); burn durations read LIVE_UTILITY_RULES. */
export const LIVE_UTILITY_FUSES={
  flashFuse:1.5,
  heFuse:1.5,
  fireAirFuse:2.0,
  get molotovDuration():number {return LIVE_UTILITY_RULES.fireDuration;},
  get incendiaryDuration():number {return LIVE_UTILITY_RULES.incendiaryDuration;},
  smokeRestSpeed:.42,
  smokeRestDelay:.12,
  smokeMaxFlight:8.5,
};

export type LiveGrenadeKind='flash'|'smoke'|'incendiary'|'he';
export type LiveThrowStyle='standard'|'underhand'|'medium'|'jump'|'walk-jump'|'run-jump'|'run'|'walk'|'crouch'|'crouch-jump'|'step'|'running-bounce'|'banked'|'overhead';
export interface LiveThrowStylePhysics {
  speed:number;maxLaunchSpeed:number;maxRange:number;forceMultiplier:number;momentumScale:number;
}
/** Physical impulse tiers: standing < walk < run < jump < walk-jump < run-jump. */
export const LIVE_THROW_PHYSICS:Readonly<Record<LiveThrowStyle,LiveThrowStylePhysics>>=Object.freeze({
  underhand:       {speed:11.5,maxLaunchSpeed:14.5,maxRange:11.0,forceMultiplier:.55,momentumScale:.12},
  medium:          {speed:15.5,maxLaunchSpeed:18.8,maxRange:19.0,forceMultiplier:.78,momentumScale:.16},
  crouch:          {speed:17.5,maxLaunchSpeed:20.5,maxRange:21.0,forceMultiplier:.88,momentumScale:.10},
  banked:          {speed:16.5,maxLaunchSpeed:20.0,maxRange:20.0,forceMultiplier:.85,momentumScale:.15},
  standard:        {speed:19.0,maxLaunchSpeed:22.8,maxRange:24.5,forceMultiplier:1.00,momentumScale:.15},
  overhead:        {speed:20.0,maxLaunchSpeed:24.5,maxRange:26.5,forceMultiplier:1.08,momentumScale:.18},
  step:            {speed:20.5,maxLaunchSpeed:25.4,maxRange:28.5,forceMultiplier:1.16,momentumScale:.25},
  walk:            {speed:21.2,maxLaunchSpeed:26.5,maxRange:30.8,forceMultiplier:1.25,momentumScale:.32},
  run:             {speed:22.5,maxLaunchSpeed:27.8,maxRange:33.5,forceMultiplier:1.35,momentumScale:.42},
  'running-bounce':{speed:22.5,maxLaunchSpeed:27.8,maxRange:33.5,forceMultiplier:1.35,momentumScale:.42},
  jump:            {speed:24.2,maxLaunchSpeed:29.8,maxRange:36.2,forceMultiplier:1.48,momentumScale:.36},
  'crouch-jump':   {speed:24.0,maxLaunchSpeed:29.5,maxRange:35.8,forceMultiplier:1.45,momentumScale:.34},
  'walk-jump':     {speed:26.4,maxLaunchSpeed:31.8,maxRange:42.0,forceMultiplier:1.68,momentumScale:.48},
  'run-jump':      {speed:28.0,maxLaunchSpeed:32.0,maxRange:46.0,forceMultiplier:1.82,momentumScale:.56},
});
export function computeLiveThrowForce(throwStyle:LiveThrowStyle='standard',momentum:FpsPoint={x:0,z:0}):number {
  const phys=LIVE_THROW_PHYSICS[throwStyle]??LIVE_THROW_PHYSICS.standard;
  return phys.forceMultiplier+Math.hypot(momentum.x,momentum.z)*phys.momentumScale*.06;
}
/** Mutable only through `applyFpsBalance`. `armorScale` is the armoured share of blast damage. */
export const LIVE_HE_RULES={damageRadius:9.2,maxDamage:92,wallDamageScale:.34,armorScale:.62,smokeDisturbance:1.25,shotSmokeDisturbance:.72,smokeClearanceRadius:3.8};
/** Exhibition-only reduced friendly damage. Utility self-damage remains higher
 * than teammate damage so throwing at your own feet is still dangerous. */
export const LIVE_FRIENDLY_FIRE_RULES={bulletDamageScale:.35,teammateUtilityDamageScale:.35,selfUtilityDamageScale:.5};

export interface LiveGrenade extends FpsPoint {
  id:number;kind:LiveGrenadeKind;actorId:string;team:FpsTeamId;y:number;
  vx:number;vy:number;vz:number;releaseAt:number;detonateAt:number;coordinated:boolean;
  protocolAt?:number;throwStyle?:LiveThrowStyle;
}
/** The initial motion shared by release and geometric clearance calculations. */
export function liveGrenadeLaunchMotion(
  kind: LiveGrenadeKind, from: FpsPoint, to: FpsPoint, throwStyle: LiveThrowStyle, height: number,
  momentum: FpsPoint, authoredFlightTime: number | undefined, runtime: LiveMapRuntime, arrivalY?:number,
) {
  const phys = LIVE_THROW_PHYSICS[throwStyle] ?? LIVE_THROW_PHYSICS.standard;
  const isJump = throwStyle === 'jump' || throwStyle === 'crouch-jump' || throwStyle === 'walk-jump' || throwStyle === 'run-jump';
  const floor = runtime.terrain.groundHeight(from);
  const y = throwStyle === 'underhand' ? Math.max(floor + .35, height - .45) : throwStyle === 'medium' ? Math.max(floor + .45, height - .22) : throwStyle === 'crouch' ? Math.max(floor + .1, height - .53) : isJump ? Math.max(height + .35, floor + 1.9) : height;
  const targetY = arrivalY ?? runtime.terrain.groundHeight(to) + (kind === 'flash' ? (throwStyle === 'underhand' ? .95 : 1.6) : .12);
  const rawDx = to.x - from.x, rawDz = to.z - from.z, rawDist = Math.hypot(rawDx, rawDz);
  const dropBonus = Math.max(0, (y - targetY) * 1.6);
  const momentumBoost = Math.hypot(momentum.x, momentum.z) * phys.momentumScale * 1.4;
  const maxReach = phys.maxRange + dropBonus + momentumBoost;
  const reachScale = rawDist > maxReach && rawDist > 1e-5 ? maxReach / rawDist : 1;
  const effTo = { x: from.x + rawDx * reachScale, z: from.z + rawDz * reachScale };
  const effDist = rawDist * reachScale;
  // A lineup may choose a verified launch angle/time. It still follows exactly
  // the same ballistic flight, collisions and fuse as every ordinary throw.
  const flight = authoredFlightTime !== undefined && Number.isFinite(authoredFlightTime) ? Math.max(.42, Math.min(3.4, authoredFlightTime))
    : throwStyle === 'underhand' ? Math.max(.42, Math.min(1.35, effDist / phys.speed + .14))
    : throwStyle === 'medium' ? Math.max(.55, Math.min(1.75, effDist / phys.speed + .18))
    : throwStyle === 'overhead' ? Math.max(1.8, Math.min(3.2, effDist / 15 + .25))
    : isJump ? Math.max(1.4, Math.min(3.15, effDist / 15.5 + .24))
    : Math.max(.65, Math.min(2.45, effDist / phys.speed + .22));
  let vx = (effTo.x - from.x) / flight + momentum.x * phys.momentumScale;
  let vz = (effTo.z - from.z) / flight + momentum.z * phys.momentumScale;
  let vy = (targetY - y + .5 * LIVE_UTILITY_RULES.gravity * flight * flight) / flight;
  const totalSpeed = Math.hypot(vx, vy, vz);
  if (totalSpeed > phys.maxLaunchSpeed && totalSpeed > 1e-5) {
    const clampScale = phys.maxLaunchSpeed / totalSpeed;
    vx *= clampScale; vy *= clampScale; vz *= clampScale;
  }
  return { y, vx, vy, vz, flight };
}

export function launchLiveGrenade(
  id: number, kind: LiveGrenadeKind, actorId: string, team: FpsTeamId,
  from: FpsPoint, to: FpsPoint, now: number, coordinated = false,
  throwStyle: LiveThrowStyle = 'standard', height = 1.55,
  momentum: FpsPoint = { x: 0, z: 0 }, authoredFlightTime?: number,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME, arrivalY?:number,
): LiveGrenade {
  const { y, vx, vy, vz, flight } = liveGrenadeLaunchMotion(kind, from, to, throwStyle, height, momentum, authoredFlightTime, runtime, arrivalY);
  const base: LiveGrenade = {
    id, kind, actorId, team, x: from.x, y, z: from.z, level: from.level, vx, vz,
    vy, releaseAt: now, detonateAt: now + flight, coordinated, throwStyle,
  };
  if (kind === 'flash') base.detonateAt = now + LIVE_UTILITY_FUSES.flashFuse;
  else if (kind === 'he') base.detonateAt = now + LIVE_UTILITY_FUSES.heFuse;
  else if (kind === 'incendiary') base.detonateAt = resolveFireDetonationTime(base, runtime);
  else if (kind === 'smoke') base.detonateAt = resolveSmokeDetonationTime(base, runtime);
  return base;
}

/** How far above the crosshair a grenade leaves the hand, as in CS (radians). A thrower looks this much below the launch. */
export function liveThrowViewLift(throwStyle: LiveThrowStyle): number {
  return throwStyle === 'underhand' ? .05 : .12;
}
/** Where a thrower looks to send a grenade off at `launchPitch` (the inverse of the view lift). */
export function liveThrowViewPitch(launchPitch: number, throwStyle: LiveThrowStyle): number {
  return Math.max(-1.4, Math.min(1.4, launchPitch - liveThrowViewLift(throwStyle)));
}
/**
 * A grenade thrown by a person along their view (exhibition control): the style's throw speed along the
 * look direction, lifted a little above the crosshair as in CS, plus the thrower's momentum. Flight,
 * bounces and fuses are exactly those of every other grenade; there is no planned target.
 */
export function launchLiveGrenadeFromView(
  id: number, kind: LiveGrenadeKind, actorId: string, team: FpsTeamId,
  from: FpsPoint, height: number, yaw: number, pitch: number, now: number,
  throwStyle: LiveThrowStyle = 'standard', momentum: FpsPoint = { x: 0, z: 0 },
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): LiveGrenade {
  const phys = LIVE_THROW_PHYSICS[throwStyle] ?? LIVE_THROW_PHYSICS.standard;
  const elevation = Math.max(-1.4, Math.min(1.4, pitch + liveThrowViewLift(throwStyle)));
  const horizontal = Math.cos(elevation) * phys.speed;
  const base: LiveGrenade = {
    id, kind, actorId, team, x: from.x, y: height, z: from.z, level: from.level,
    vx: Math.sin(yaw) * horizontal + momentum.x * phys.momentumScale,
    vz: Math.cos(yaw) * horizontal + momentum.z * phys.momentumScale,
    vy: Math.sin(elevation) * phys.speed,
    releaseAt: now, detonateAt: now, coordinated: false, throwStyle,
  };
  if (kind === 'flash') base.detonateAt = now + LIVE_UTILITY_FUSES.flashFuse;
  else if (kind === 'he') base.detonateAt = now + LIVE_UTILITY_FUSES.heFuse;
  else if (kind === 'incendiary') base.detonateAt = resolveFireDetonationTime(base, runtime);
  else base.detonateAt = resolveSmokeDetonationTime(base, runtime);
  return base;
}

/** Detect downward contact with a walkable floor or horizontal solid top (vertical walls bounce instead). */
export function grenadeHitHorizontalSurface(
  before: Pick<LiveGrenade, 'x' | 'y' | 'z' | 'level' | 'vy'>,
  after: LiveGrenade,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): boolean {
  if (before.vy > .15) return false;
  const floorY = runtime.terrain.floorAt(after, before.y) + .09;
  if (after.y <= floorY + .015 && (before.y > floorY + .001 || before.vy < -.15 || after.vy === 0)) return true;
  for (const w of runtime.collisionSolidsAt(before, after, .09)) {
    const inside = after.x > w.minX - .09 && after.x < w.maxX + .09 && after.z > w.minZ - .09 && after.z < w.maxZ + .09;
    if (inside && before.y >= w.height + .088 && after.y <= w.height + .105) return true;
  }
  return false;
}

export function isGrenadeOnSupportSurface(grenade: LiveGrenade, runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME): boolean {
  const floorY = runtime.terrain.floorAt(grenade, grenade.y) + .09;
  if (grenade.y <= floorY + .02) return true;
  for (const w of runtime.collisionSolidsAt(grenade, grenade, .09)) {
    const inside = grenade.x > w.minX - .09 && grenade.x < w.maxX + .09 && grenade.z > w.minZ - .09 && grenade.z < w.maxZ + .09;
    if (inside && Math.abs(grenade.y - (w.height + .09)) <= .025) return true;
  }
  return false;
}

function resolveFireDetonationTime(grenade: LiveGrenade, runtime: LiveMapRuntime, sim = { ...grenade }): number {
  const step = SIM_FLIGHT_STEP, maxAt = grenade.releaseAt + LIVE_UTILITY_FUSES.fireAirFuse;
  for (let at = grenade.releaseAt; at < maxAt - 1e-8; at += step) {
    const dt = Math.min(step, maxAt - at);
    const before = { x: sim.x, y: sim.y, z: sim.z, level: sim.level, vy: sim.vy };
    stepLiveGrenade(sim, dt, runtime);
    if (grenadeHitHorizontalSurface(before, sim, runtime)) return Math.min(maxAt, at + dt);
  }
  return maxAt;
}

function resolveSmokeDetonationTime(grenade: LiveGrenade, runtime: LiveMapRuntime, sim = { ...grenade }): number {
  const step = SIM_FLIGHT_STEP, maxAt = grenade.releaseAt + LIVE_UTILITY_FUSES.smokeMaxFlight;
  let floorTouches = 0, restedFor = 0;
  for (let at = grenade.releaseAt; at < maxAt - 1e-8; at += step) {
    const dt = Math.min(step, maxAt - at);
    const before = { x: sim.x, y: sim.y, z: sim.z, level: sim.level, vy: sim.vy };
    stepLiveGrenade(sim, dt, runtime);
    if (grenadeHitHorizontalSurface(before, sim, runtime)) floorTouches++;
    const hSpeed = Math.hypot(sim.vx, sim.vz);
    if (floorTouches >= 1 && isGrenadeOnSupportSurface(sim, runtime) && Math.abs(sim.vy) <= .45 && hSpeed <= LIVE_UTILITY_FUSES.smokeRestSpeed) {
      restedFor += dt;
      if (restedFor >= LIVE_UTILITY_FUSES.smokeRestDelay) return Math.min(maxAt, at + dt);
    } else {
      restedFor = 0;
    }
  }
  return maxAt;
}
export function computeLiveThrowAngles(grenade: Pick<LiveGrenade, 'vx' | 'vy' | 'vz'>): { yaw: number; pitch: number } {
  const horiz = Math.hypot(grenade.vx, grenade.vz);
  return {
    yaw: Math.atan2(grenade.vx, grenade.vz),
    pitch: Math.max(-.85, Math.min(1.15, Math.atan2(grenade.vy, Math.max(.001, horiz)))),
  };
}
/** Authoritative ballistic flight with deterministic wall/roof/ground bounces. */
export function stepLiveGrenade(
  g: LiveGrenade,
  dt: number,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
  extraSolids: readonly LiveSolid[] = [],
): LiveGrenadeWallContact | undefined {
  const before = { x: g.x, y: g.y, z: g.z };
  let wall: LiveGrenadeWallContact | undefined;
  g.x += g.vx * dt; g.y += g.vy * dt - .5 * LIVE_UTILITY_RULES.gravity * dt * dt; g.z += g.vz * dt; g.vy -= LIVE_UTILITY_RULES.gravity * dt;
  const solids = extraSolids.length
    ? [...runtime.collisionSolidsAt(before, g, .09), ...extraSolids]
    : runtime.collisionSolidsAt(before, g, .09);
  for (const w of solids) {
    if (Math.min(before.y, g.y) > w.height + .09 || Math.max(before.y, g.y) < (w.baseY ?? 0) - .09 || !segmentHitsWall(before, g, w, .09)) continue;
    const inside = g.x > w.minX - .09 && g.x < w.maxX + .09 && g.z > w.minZ - .09 && g.z < w.maxZ + .09;
    if (before.y >= w.height + .089 && g.y <= w.height + .09 && inside) { g.y = w.height + .09; g.vy = Math.abs(g.vy) * .3; g.vx *= .7; g.vz *= .7; }
    else if (w.baseY !== undefined && before.y <= (w.baseY ?? 0) - .089 && g.y >= (w.baseY ?? 0) - .09 && inside) { g.y = (w.baseY ?? 0) - .09; g.vy = -Math.abs(g.vy) * .3; g.vx *= .7; g.vz *= .7; }
    else if (before.y < w.height + .09) {
      const { axis, face } = resolveGrenadeWallFace(before, w, .09);
      if (axis === 'x') g.vx *= -LIVE_GRENADE_WALL_RETENTION;
      else g.vz *= -LIVE_GRENADE_WALL_RETENTION;
      wall ??= { id: w.id, axis, face };
      g.x = before.x; g.z = before.z;
    }
  }
  const floor = runtime.terrain.floorAt(g, g.y) + .09;
  if (g.y < floor) {
    g.y = floor;
    g.vy = Math.abs(g.vy) * LIVE_GRENADE_GROUND_BOUNCE.verticalRetention;
    g.vx *= LIVE_GRENADE_GROUND_BOUNCE.horizontalRetention;
    g.vz *= LIVE_GRENADE_GROUND_BOUNCE.horizontalRetention;
    if (g.vy < .8) g.vy = 0;
  }
  if (runtime.terrain.upperArea(g) && g.y >= runtime.terrain.groundHeight({ ...g, level: 'upper' }) - .15) {
    g.level = 'upper';
  } else if (runtime.terrain.canalArea(g) && g.y < runtime.terrain.groundHeight({ ...g, level: undefined }) - .05) {
    g.level = 'canal';
  } else {
    g.level = undefined;
  }
  return wall;
}

/** One nominal planning sample. No actors, execution draws or changes to the live projectile. */
export function previewUtilityFlight(kind: LiveGrenadeKind, from: FpsPoint, aim: FpsPoint, style: LiveThrowStyle,
  height: number, flight: number, runtime: LiveMapRuntime, arrivalY?: number,
  observe?: (point: LiveGrenade, at: number) => void): LiveGrenade {
  const {y, vx, vy, vz} = liveGrenadeLaunchMotion(kind, from, aim, style, height, {x: 0, z: 0}, flight, runtime, arrivalY);
  const g: LiveGrenade = {id: -1, actorId: '', team: 'blue', kind, x: from.x, z: from.z, level: from.level, y, vx, vy, vz,
    releaseAt: 0, detonateAt: 0, coordinated: false, throwStyle: style};
  if (kind === 'smoke') g.detonateAt = resolveSmokeDetonationTime(g, runtime, g);
  else if (kind === 'incendiary') g.detonateAt = resolveFireDetonationTime(g, runtime, g);
  else {
    g.detonateAt = kind === 'he' ? LIVE_UTILITY_FUSES.heFuse : LIVE_UTILITY_FUSES.flashFuse;
    // Short-fuse throws leave 120 ms after the setup tick, partway through a step.
    const first = Math.ceil(SIM_SHORT_THROW_DELAY / SIM_FLIGHT_STEP) * SIM_FLIGHT_STEP - SIM_SHORT_THROW_DELAY;
    stepLiveGrenade(g, Math.min(first, g.detonateAt), runtime);
    observe?.(g, first);
    return predictLiveGrenade(g, first, runtime, observe);
  }
  return g;
}

/** Forecast our own throw against known static geometry, without moving the real grenade. */
export function predictLiveGrenade(grenade: LiveGrenade, now: number, runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
  observe?: (point: LiveGrenade, at: number) => void): LiveGrenade {
  const predicted = { ...grenade };
  for (let at = Math.max(now, grenade.releaseAt); at < grenade.detonateAt - 1e-8; at += SIM_FLIGHT_STEP) {
    stepLiveGrenade(predicted, Math.min(SIM_FLIGHT_STEP, grenade.detonateAt - at), runtime);
    observe?.(predicted, Math.min(at + SIM_FLIGHT_STEP, grenade.detonateAt));
  }
  return predicted;
}
export function liveGrenadeSightline(
  from: FpsPoint & { y: number }, to: FpsPoint & { y: number }, runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): boolean {
  return runtime.grenadeSightline(from, to);
}
