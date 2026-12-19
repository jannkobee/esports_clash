import { liveDefuseSeconds } from './fpsLiveRules.ts';
import { FONTESSA_MAP_RUNTIME, distance } from './fpsLiveMap.ts';
import { getLiveMapRuntime } from './fpsLiveMapRegistry.ts';
import type { LiveMapRuntime } from './fpsLiveMapTypes.ts';
import { segmentHitsWall } from './fpsSpatialWorld.ts';
import type { LivePlayer, LiveSnapshot } from './fpsLiveSimulation.ts';
import type { FpsTeamId } from './fpsTypes.ts';
import { LIVE_DEATH_CAM_SECONDS } from './fpsCameraKick.ts';

export type LiveCameraMode = 'director' | 'first' | 'third' | 'cinematic' | 'free';

export interface CameraPose {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  fov: number;
}

export interface NormalizedViewport {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BombPlantPipState {
  active: boolean;
  phase: 'settling' | 'planting' | 'planted';
  planterId?: string;
  planterName?: string;
  team?: FpsTeamId;
  site?: 'A' | 'B';
  progress: number;
  duration: number;
  planterHp?: number;
  spot: { x: number; z: number };
}

export interface DirectorState {
  round: number;
  followedId: string;
  cutAt: number;
  lastKillsById: Record<string, number>;
  lastKillEventId: number;
  lastKillAtById: Record<string, number>;
  lastKillHeadshotById: Record<string, boolean>;
  lastKillCutAt: number;
  fightLockId?: string;
  fightLockUntil: number;
  bombPlantSettledUntil: number;
  bombPlantSettleSite?: 'A' | 'B';
  bombPlantSettleSpot?: { x: number; z: number };
  bombPlantSettlePlanterId?: string;
  bombPlantSettlePlanterName?: string;
  bombPlantSettleTeam?: FpsTeamId;
  lastBombStatus?: LiveSnapshot['bomb']['status'];
  lastFollowedAtById: Record<string, number>;
  lastFollowedTeam?: FpsTeamId;
  lastPhase?: LiveSnapshot['phase'];
  /** The player whose death AUTO is showing from their own eyes, when they were killed, and by whom. */
  deathCamId?: string;
  deathCamAt?: number;
  deathCamKillerId?: string;
  /** AUTO's current player view, whose it is, when it began, and when that player last had something to fight or throw. */
  view?: 'first' | 'third';
  viewOf?: string;
  viewAt?: number;
  /** When the broadcast last went to first person, whoever it followed: third person waits a while after it. */
  firstAt?: number;
  actionAt?: number;
  /** Whether the chase camera has room behind that player, when that was last checked, and since when it has had none. */
  room?: boolean;
  roomAt?: number;
  crampedAt?: number;
}

export interface DirectorDecision {
  followedId: string;
  effectiveMode: Exclude<LiveCameraMode, 'director'>;
  pip: BombPlantPipState;
  /** The followed player has just died and is shown from their own eyes (first person) until the cut away. */
  deathCam?: { diedAt: number; killerId?: string };
}

export const PLANT_CHANNEL_DURATION = 3.2;
export const PLANT_SETTLE_WINDOW = 1.2;
export const DIRECTOR_MIN_CUT_INTERVAL = 1.2;
/** Routine re-ranking (no kill, no predicted fight) waits for a readable shot length. */
export const DIRECTOR_MIN_SHOT_LENGTH = 2.2;
export const DIRECTOR_POST_KILL_BEAT = 1.4;
export const DIRECTOR_PREDICTIVE_CUT_INTERVAL = 0.28;
export const DIRECTOR_FIGHT_LOCK_DURATION = 2.2;
/**
 * Share of upcoming kills AUTO shows from the victim's side: when it is already following the victim, and when it
 * follows neither player. The rest are shown from the shooter, as before. Chosen per kill by a hash of its id, so a
 * replay always cuts the same way.
 */
export const DIRECTOR_DEATH_CAM_STAY = .55;
export const DIRECTOR_DEATH_CAM_PICK = .15;
export const THIRD_PERSON_BACK_OFFSET = 2.15;
export const THIRD_PERSON_RIGHT_OFFSET = 0.52;
export const THIRD_PERSON_MIN_BACK = 0.22;
export const THIRD_PERSON_LOOK_AHEAD = 3.4;

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export function createDirectorState(): DirectorState {
  return {
    round: 0,
    followedId: '',
    cutAt: -100,
    lastKillsById: {},
    lastKillEventId: 0,
    lastKillAtById: {},
    lastKillHeadshotById: {},
    lastKillCutAt: -100,
    fightLockUntil: -100,
    bombPlantSettledUntil: -100,
    lastFollowedAtById: {},
  };
}

export function isPlantingAction(action: string): boolean {
  return action === 'Planting' || action === 'Settling to plant';
}

export function isActivelyPlanting(player: Pick<LivePlayer, 'hp' | 'bomb' | 'attacking' | 'action' | 'channel'>): boolean {
  return player.hp > 0 && player.bomb && player.attacking && (isPlantingAction(player.action) || player.channel > 0);
}

export function resolveBombSite(spot: { x: number; z: number }, runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME): 'A' | 'B' {
  return distance(spot, runtime.definition.sites.A) <= distance(spot, runtime.definition.sites.B) ? 'A' : 'B';
}

function resetForNewMatch(state: DirectorState, snapshot: LiveSnapshot): void {
  state.round = snapshot.round;
  state.followedId = '';
  state.cutAt = -100;
  state.lastKillsById = {};
  state.lastKillEventId = 0;
  state.lastKillAtById = {};
  state.lastKillHeadshotById = {};
  state.lastKillCutAt = -100;
  state.fightLockId = undefined;
  state.fightLockUntil = -100;
  state.bombPlantSettledUntil = -100;
  state.bombPlantSettleSite = undefined;
  state.bombPlantSettleSpot = undefined;
  state.bombPlantSettlePlanterId = undefined;
  state.bombPlantSettlePlanterName = undefined;
  state.bombPlantSettleTeam = undefined;
  state.lastBombStatus = snapshot.bomb.status;
  state.lastFollowedAtById = {};
  state.lastFollowedTeam = undefined;
  state.lastPhase = snapshot.phase;
  state.deathCamId = undefined;
  state.deathCamAt = undefined;
  state.deathCamKillerId = undefined;
}

/** A fraction in [0, 1) fixed by an event id. */
function directorEventUnit(id: number): number {
  const x = Math.sin(id * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** The death cam AUTO is showing at this moment, if any. */
function activeDeathCam(snapshot: LiveSnapshot, state: DirectorState): { id: string; diedAt: number; killerId?: string } | undefined {
  if (!state.deathCamId || state.deathCamAt === undefined) return undefined;
  const age = snapshot.time - state.deathCamAt;
  return age >= 0 && age < LIVE_DEATH_CAM_SECONDS ? { id: state.deathCamId, diedAt: state.deathCamAt, killerId: state.deathCamKillerId } : undefined;
}

function syncDirectorKillEvents(snapshot: LiveSnapshot, state: DirectorState): void {
  for (const event of snapshot.events) {
    if (event.id <= state.lastKillEventId) continue;
    if (event.kind === 'kill' && event.actorId) {
      state.lastKillAtById[event.actorId] = event.time;
      state.lastKillHeadshotById[event.actorId] = Boolean(event.headshot);
      if (event.time > state.lastKillCutAt) {
        state.lastKillCutAt = event.time;
      }
    }
    state.lastKillEventId = event.id;
  }

  for (const player of snapshot.players) {
    const prevKills = state.lastKillsById[player.id];
    if (prevKills !== undefined && player.kills > prevKills) {
      if ((state.lastKillAtById[player.id] ?? -100) < snapshot.time - 0.15) {
        state.lastKillAtById[player.id] = snapshot.time;
        state.lastKillCutAt = Math.max(state.lastKillCutAt, snapshot.time);
      }
    }
    state.lastKillsById[player.id] = player.kills;
  }
}

/**
 * In-broadcast Picture-in-Picture strictly mirrors active bomb plants (and a brief confirmation
 * beat right when the C4 locks in) and nothing else — never defuses, combat, or idle holds.
 */
export function selectBombPlantPip(snapshot: LiveSnapshot, state: DirectorState, map = getLiveMapRuntime(snapshot.mapId ?? 'fontessa')): BombPlantPipState {
  if (snapshot.phase !== 'live') {
    state.bombPlantSettledUntil = -100;
    state.lastBombStatus = snapshot.bomb.status;
    return { active: false, phase: 'planting', progress: 0, duration: PLANT_CHANNEL_DURATION, spot: { x: 0, z: 0 } };
  }

  const activePlanter = snapshot.players.find((p) => isActivelyPlanting(p));

  const plantEvent = snapshot.events.find(
    (e) => e.kind === 'objective' && e.text.includes('planted at') && snapshot.time - e.time <= PLANT_SETTLE_WINDOW,
  );
  const justPlanted =
    snapshot.bomb.status === 'planted' &&
    ((state.lastBombStatus !== undefined && state.lastBombStatus !== 'planted') || Boolean(plantEvent));

  if (justPlanted) {
    const site = snapshot.bomb.site ?? resolveBombSite(snapshot.bomb, map);
    state.bombPlantSettledUntil = snapshot.time + PLANT_SETTLE_WINDOW;
    state.bombPlantSettleSite = site;
    state.bombPlantSettleSpot = { x: snapshot.bomb.x, z: snapshot.bomb.z };
    if (plantEvent?.actorId) {
      const planter = snapshot.players.find((p) => p.id === plantEvent.actorId);
      state.bombPlantSettlePlanterId = plantEvent.actorId;
      state.bombPlantSettlePlanterName = planter?.name ?? state.bombPlantSettlePlanterName;
      state.bombPlantSettleTeam = planter?.team ?? plantEvent.team ?? snapshot.attackTeam;
    }
  }
  state.lastBombStatus = snapshot.bomb.status;

  if (activePlanter) {
    const site = resolveBombSite(activePlanter, map);
    state.bombPlantSettlePlanterId = activePlanter.id;
    state.bombPlantSettlePlanterName = activePlanter.name;
    state.bombPlantSettleTeam = activePlanter.team;
    state.bombPlantSettleSite = site;
    state.bombPlantSettleSpot = { x: activePlanter.x, z: activePlanter.z };
    return {
      active: true,
      phase: activePlanter.action === 'Settling to plant' && activePlanter.channel <= 0 ? 'settling' : 'planting',
      planterId: activePlanter.id,
      planterName: activePlanter.name,
      team: activePlanter.team,
      site,
      progress: clamp(activePlanter.channel / PLANT_CHANNEL_DURATION, 0, 1),
      duration: PLANT_CHANNEL_DURATION,
      planterHp: activePlanter.hp,
      spot: { x: activePlanter.x, z: activePlanter.z },
    };
  }

  if (snapshot.bomb.status === 'planted' && snapshot.time <= state.bombPlantSettledUntil) {
    return {
      active: true,
      phase: 'planted',
      planterId: state.bombPlantSettlePlanterId,
      planterName: state.bombPlantSettlePlanterName,
      team: state.bombPlantSettleTeam ?? snapshot.attackTeam,
      site: state.bombPlantSettleSite ?? snapshot.bomb.site ?? resolveBombSite(snapshot.bomb, map),
      progress: 1,
      duration: PLANT_CHANNEL_DURATION,
      spot: state.bombPlantSettleSpot ?? { x: snapshot.bomb.x, z: snapshot.bomb.z },
    };
  }

  return { active: false, phase: 'planting', progress: 0, duration: PLANT_CHANNEL_DURATION, spot: { x: 0, z: 0 } };
}

/**
 * Whether a team's caller has called a save this round: its latest IGL call (public comms, as the HUD shows them, and
 * cleared each round) is a save. A saving player hides from the fight, so the clutch is no longer the story.
 */
export function directorTeamSaving(snapshot: LiveSnapshot, team: FpsTeamId): boolean {
  const reports = snapshot.teamReports ?? [];
  for (let i = reports.length - 1; i >= 0; i--) {
    const report = reports[i];
    if (report.team === team && report.message.startsWith('IGL')) return report.message.startsWith('IGL: Save');
  }
  return false;
}

/**
 * Scores an alive player strictly by kill potential, active gunfights, recent kill momentum,
 * and crosshair convergence on exposed opponents, while demoting active bomb planters so the
 * main broadcast camera stays on the fragging action.
 */
export function scoreDirectorKillPriority(
  player: LivePlayer,
  snapshot: LiveSnapshot,
  state: DirectorState,
  existingId: string,
  map = getLiveMapRuntime(snapshot.mapId ?? 'fontessa'),
): number {
  if (player.hp <= 0) return -999;

  const playerEyeY = (player.crouch ? 1.08 : 1.6) + (player.jumpY ?? map.terrain.groundHeight(player));
  const enemies = snapshot.players.filter((e) => e.hp > 0 && e.team !== player.team);
  const lookX = Math.sin(player.yaw);
  const lookZ = Math.cos(player.yaw);

  let duelScore = 0;
  let nearestThreat = 999;

  for (const enemy of enemies) {
    const dist = distance(player, enemy);
    if (dist < nearestThreat) nearestThreat = dist;

    const enemyEyeY = (enemy.crouch ? 1.08 : 1.6) + (enemy.jumpY ?? map.terrain.groundHeight(enemy));
    if (dist < 38 && map.sightline(player, enemy, playerEyeY, enemyEyeY)) {
      const invLen = dist > 0.01 ? 1 / dist : 0;
      const aimDot = (enemy.x - player.x) * invLen * lookX + (enemy.z - player.z) * invLen * lookZ;
      const sightBase = 5.8 + clamp((34 - dist) / 34, 0, 1) * 2.2;
      const aimBonus = aimDot > 0.9 ? 2.6 : aimDot > 0.72 ? 1.3 : 0;
      const finishBonus = enemy.hp <= 45 ? 2.1 : 0;
      const mutualShot = snapshot.time - enemy.lastShot < 0.9 ? 1.8 : 0;
      const enemyLookX = Math.sin(enemy.yaw);
      const enemyLookZ = Math.cos(enemy.yaw);
      const enemyAimDot = (player.x - enemy.x) * invLen * enemyLookX + (player.z - enemy.z) * invLen * enemyLookZ;
      const preFightBonus = dist < 23
        ? (aimDot > 0.74 ? 2.8 : aimDot > 0.52 ? 1.5 : 0) + (enemyAimDot > 0.72 ? 1.6 : 0)
        : 0;
      const candidateDuel = sightBase + aimBonus + finishBonus + mutualShot + preFightBonus;
      if (candidateDuel > duelScore) duelScore = candidateDuel;
    } else if (dist < 11) {
      // Tight pre-contact corner tension before a swing.
      const proximityScore = (1 - dist / 11) * 2.8;
      if (proximityScore > duelScore) duelScore = proximityScore;
    }
  }

  const shotAge = snapshot.time - player.lastShot;
  const firingScore = shotAge >= 0 && shotAge <= 1.15 ? 5.6 * (1 - shotAge / 1.15) : 0;

  const killAge = snapshot.time - (state.lastKillAtById[player.id] ?? -100);
  let killMomentum = 0;
  if (killAge >= 0 && killAge <= 2.2) {
    killMomentum = 4.6 * (1 - killAge / 2.2);
    if (state.lastKillHeadshotById[player.id]) killMomentum += 0.9;
    if (nearestThreat < 22) killMomentum += 1.4;
  }

  const rotDelta = Math.atan2(Math.sin(player.yaw), Math.cos(player.yaw));
  void rotDelta;
  let scopeBonus = 0;
  if ((player.equipped === 'sniper' || player.equipped === 'scout') && player.scopeState === 'scoped') {
    const clearLane = enemies.some((enemy) => {
      const dist = distance(player, enemy);
      if (dist > 44 || dist < 0.1) return false;
      const aimDot = ((enemy.x - player.x) * lookX + (enemy.z - player.z) * lookZ) / dist;
      return aimDot > 0.35 && map.sightline(player, enemy, playerEyeY, (enemy.crouch ? 1.08 : 1.6) + (enemy.jumpY ?? map.terrain.groundHeight(enemy)));
    });
    const watchingDirection = enemies.some((enemy) => {
      const dist = distance(player, enemy);
      if (dist > 48 || dist < 0.1) return false;
      const aimDot = ((enemy.x - player.x) * lookX + (enemy.z - player.z) * lookZ) / dist;
      return aimDot > 0.35;
    });
    scopeBonus = clearLane ? 2.2 : watchingDirection ? 0.55 : 0.35;
  }

  const utilCount = player.flash + player.smoke + player.incendiary + player.he;
  const recentThrow = player.throwAt !== undefined && snapshot.time - player.throwAt < 1.15;
  const liningUtility = Boolean(player.utilityPrep) || player.action === 'Throwing utility' || recentThrow || player.action.toLowerCase().includes('smoke');
  const utilityExecuteBonus = liningUtility && nearestThreat < 54 ? 1.85 : 0;

  let combatRoleBonus = 0;
  if (player.action === 'Engaging' || player.action === 'Trading') combatRoleBonus = 1.9;
  else if (player.action === 'Peeking' || player.action === 'Clearing' || player.action === 'Flanking') combatRoleBonus = 1.35;
  else if (player.action === 'Defusing' && snapshot.bomb.status === 'planted') combatRoleBonus = nearestThreat < 18 ? 2.8 : 1.25;
  else if (snapshot.bomb.status === 'planted' && (player.action === 'Retaking' || player.action === 'Holding post-plant')) combatRoleBonus = 1.35;

  const targetSite = snapshot.teams[snapshot.attackTeam]?.site ?? snapshot.bomb.site ?? 'A';
  const siteDist = distance(player, map.definition.sites[targetSite]);
  const attackPushBonus = player.attacking && nearestThreat > 11 && siteDist < 26
    ? clamp((26 - siteDist) / 26, 0, 1) * (player.role === 'entry' || player.bomb ? 0.85 : 0.55)
    : 0;
  const sidearmStarBonus = (player.equipped === 'deagle' || player.equipped === 'tec9' || player.equipped === 'fiveseven' || player.equipped === 'cz75') && nearestThreat < 26 ? 0.42 : 0;

  const frontLineScore = nearestThreat < 42 ? clamp((42 - nearestThreat) / 42, 0, 1) * 3.1 : 0;

  // Keep bomb planters off the main broadcast camera unless literally nobody else can fight.
  const planterPenalty = isActivelyPlanting(player) ? -14 : 0;

  // Decay stickiness when dwelling on a quiet player so the observer alternates across both teams and storylines.
  const dwellTime = player.id === existingId ? Math.max(0, snapshot.time - state.cutAt) : 0;
  const existingDwell = Math.max(0, snapshot.time - state.cutAt);
  const isQuietSubject = duelScore === 0 && firingScore === 0 && killMomentum === 0 && !liningUtility;
  const stickyBonus = player.id === existingId && planterPenalty === 0 && !(isQuietSubject && dwellTime > 3.2) ? 1.05 : 0;
  const stagnationPenalty = player.id === existingId && isQuietSubject && dwellTime > 3.2 ? -Math.min(2.8, (dwellTime - 3.2) * 0.72) : 0;
  const lastVisitAge = snapshot.time - (state.lastFollowedAtById[player.id] ?? -100);
  const revisitPenalty = player.id !== existingId && duelScore === 0 && firingScore === 0 && !liningUtility && lastVisitAge >= 0 && lastVisitAge < 9
    ? -0.95 * (1 - lastVisitAge / 9)
    : 0;
  const teamContrastBonus = player.id !== existingId && isQuietSubject && state.lastFollowedTeam && player.team !== state.lastFollowedTeam && existingDwell > 2.4 && utilCount >= 0
    ? 0.58
    : 0;

  // Mild preference toward active entry / sniper / playmakers when idle, balanced across teams.
  const roleBias = player.role === 'entry' || player.role === 'sniper' || player.role === 'trade' ? 0.25 : 0;

  // The last player alive on a team carries the round's story: viewers expect to stay with the clutch.
  const teammatesAlive = snapshot.players.filter((p) => p.hp > 0 && p.team === player.team).length;
  // A save is not a clutch: the last player hiding out the clock is a still shot, so a quiet saver is worth less than
  // the side still playing the round.
  const saving = directorTeamSaving(snapshot, player.team);
  const clutchBonus = teammatesAlive === 1 && enemies.length >= 1 && !saving ? 2.4 + Math.min(1.2, (enemies.length - 1) * .4) : 0;
  const savePenalty = saving && isQuietSubject ? -1.6 : 0;

  // A quiet subject whose view is a wall or a tree a step away makes a dead shot; prefer someone with a view.
  let viewPenalty = 0;
  if (isQuietSubject) {
    const clear = directorViewClearance(player, map, playerEyeY);
    viewPenalty = clear < 1.6 ? -2.4 : clear < 3.2 ? -1 : 0;
    if (player.equipped === 'knife' && nearestThreat > 25) viewPenalty -= .7;
  }

  return duelScore + firingScore + killMomentum + combatRoleBonus + frontLineScore + scopeBonus + utilityExecuteBonus + attackPushBonus + sidearmStarBonus + planterPenalty + stickyBonus + stagnationPenalty + revisitPenalty + teamContrastBonus + roleBias + clutchBonus + savePenalty + viewPenalty;
}

/** How far the player can see straight ahead before a wall (metres, capped at 8). */
export function directorViewClearance(player: Pick<LivePlayer, 'x' | 'z' | 'yaw' | 'level'>, map: LiveMapRuntime, eyeY: number): number {
  const reach = 8, from = {x: player.x, y: eyeY, z: player.z};
  const to = {x: player.x + Math.sin(player.yaw) * reach, y: eyeY, z: player.z + Math.cos(player.yaw) * reach};
  const hits = map.wallIntersections(from, to);
  return hits.length ? Math.min(reach, hits[0].t * reach) : reach;
}

/**
 * The bomb's last seconds with no defuse that can finish: the shot is the detonation. Returns the
 * player closest to the device who can see it (the explosion plays out in front of them).
 */
export function directorBombFinaleSubject(snapshot: LiveSnapshot, map = getLiveMapRuntime(snapshot.mapId ?? 'fontessa')): LivePlayer | undefined {
  if (snapshot.phase !== 'live' || snapshot.bomb.status !== 'planted') return undefined;
  const left = snapshot.bomb.remaining ?? snapshot.remaining;
  if (left > 3.4) return undefined;
  const defuseFinishes = snapshot.players.some((p) => p.hp > 0 && !p.attacking && p.channel > 0 && liveDefuseSeconds(p.kit) - p.channel <= left);
  if (defuseFinishes) return undefined;
  const bomb = snapshot.bomb, bombY = map.terrain.groundHeight(bomb) + .3;
  return snapshot.players.filter((p) => p.hp > 0)
    .map((p) => ({p, d: distance(p, bomb), sees: map.sightline(p, bomb, (p.jumpY ?? 0) + 1.6, bombY)}))
    .filter((e) => e.d > 4 && e.d < 40)
    .sort((a, b) => Number(b.sees) - Number(a.sees) || a.d - b.d)[0]?.p;
}

function predictsDirectorFight(player: LivePlayer, snapshot: LiveSnapshot, map: LiveMapRuntime): boolean {
  if (player.hp <= 0) return false;
  const playerEyeY = (player.crouch ? 1.08 : 1.6) + (player.jumpY ?? map.terrain.groundHeight(player));
  const lookX = Math.sin(player.yaw), lookZ = Math.cos(player.yaw);
  return snapshot.players.some((enemy) => {
    if (enemy.hp <= 0 || enemy.team === player.team) return false;
    const dist = distance(player, enemy);
    if (dist > 23 || !map.sightline(player, enemy, playerEyeY, (enemy.crouch ? 1.08 : 1.6) + (enemy.jumpY ?? map.terrain.groundHeight(enemy)))) return false;
    const invLen = dist > 0.01 ? 1 / dist : 0;
    const aimDot = (enemy.x - player.x) * invLen * lookX + (enemy.z - player.z) * invLen * lookZ;
    const enemyAimDot = Math.cos(Math.atan2(player.x - enemy.x, player.z - enemy.z) - enemy.yaw);
    return (dist < 15 && aimDot > 0.48) || (aimDot > 0.72 && enemyAimDot > 0.58);
  });
}

function findLivingKillerOf(victimId: string, snapshot: LiveSnapshot): LivePlayer | undefined {
  for (let i = snapshot.events.length - 1; i >= 0; i--) {
    const ev = snapshot.events[i];
    // Long enough to outlast the death cam, which cuts to the killer when it ends.
    if (ev.kind === 'kill' && ev.targetId === victimId && snapshot.time - ev.time <= LIVE_DEATH_CAM_SECONDS + .6 && ev.actorId) {
      const killer = snapshot.players.find((p) => p.id === ev.actorId && p.hp > 0);
      if (killer) return killer;
    }
  }
  return undefined;
}

function pickFreezeDirectorPlayer(snapshot: LiveSnapshot, state: DirectorState): LivePlayer {
  const alive = snapshot.players.filter((p) => p.hp > 0);
  if (alive.length === 0) return snapshot.players[0];

  const existing = alive.find((p) => p.id === state.followedId);
  const sinceCut = snapshot.time - state.cutAt;
  const passInProgress = alive.find((p) => p.action === 'Passing a bought weapon' && p.id !== state.followedId);

  if (existing && state.cutAt >= 0 && sinceCut < (passInProgress ? 1.15 : 2.25)) {
    return existing;
  }

  const starterTeam: FpsTeamId = snapshot.round % 2 === 1 ? snapshot.attackTeam : (snapshot.attackTeam === 'blue' ? 'red' : 'blue');
  const scoreBuyer = (p: LivePlayer): number => {
    let score = 0;
    if (p.action === 'Passing a bought weapon') score += 2.6;
    else if (p.action === 'Coordinating equipment') score += 1.05;
    if (p.weapon === 'deagle' || p.equipped === 'deagle') score += 1.25;
    else if (p.weapon === 'sniper' || p.equipped === 'sniper') score += 1.15;
    else if (p.weapon === 'tec9' || p.weapon === 'fiveseven' || p.weapon === 'cz75' || p.weapon === 'p250') score += 0.9;
    else if (p.weapon === 'ak47' || p.weapon === 'm4a1_s' || p.weapon === 'scout') score += 0.65;
    if (p.bomb) score += 0.5;
    if (p.flash + p.smoke + p.incendiary + p.he >= 2) score += 0.55;
    if (p.role === 'entry' || p.role === 'sniper' || p.role === 'caller') score += 0.25;

    if (!state.lastFollowedTeam || state.cutAt < 0) {
      if (p.team === starterTeam) score += 1.8;
    } else if (p.team !== state.lastFollowedTeam) {
      score += 2.5;
    }

    const lastSeen = state.lastFollowedAtById[p.id] ?? -100;
    if (lastSeen >= snapshot.time - 14.5) score -= 2.2;
    if (p.id === state.followedId) score -= 1.8;
    return score;
  };

  const next = [...alive].sort((a, b) => scoreBuyer(b) - scoreBuyer(a) || a.id.localeCompare(b.id))[0]!;
  if (next.id !== state.followedId || state.cutAt < 0) {
    state.followedId = next.id;
    state.cutAt = snapshot.time;
  }
  return next;
}

function pickDirectorFollowedPlayer(snapshot: LiveSnapshot, state: DirectorState, map: LiveMapRuntime, preview?: LiveSnapshot): LivePlayer {
  if (snapshot.phase === 'freeze') {
    return pickFreezeDirectorPlayer(snapshot, state);
  }
  const players = snapshot.players;
  const alive = players.filter((p) => p.hp > 0);
  if (alive.length === 0) {
    return players[0];
  }

  const existing = players.find((p) => p.id === state.followedId);

  // Never keep the main camera stranded on a bomb planter while another alive player can frag.
  const nonPlanters = alive.filter((p) => !isActivelyPlanting(p));
  const pool = nonPlanters.length > 0 ? nonPlanters : alive;

  const tiePivot = (snapshot.round * 3 + Math.floor(Math.max(0, snapshot.time) / 4)) % 2;
  const ranked = [...pool]
    .map((p) => ({
      player: p,
      score: scoreDirectorKillPriority(p, snapshot, state, state.followedId, map),
    }))
    .sort((a, b) => b.score - a.score || Number(tiePivot ? a.player.attacking : !a.player.attacking) - Number(tiePivot ? b.player.attacking : !b.player.attacking));

  const best = ranked[0];

  // The watched player was just killed: stay with them for the death cam, then cut to the living killer.
  if (existing && existing.hp <= 0) {
    if (activeDeathCam(snapshot, state)?.id === existing.id) return existing;
    if (state.deathCamId !== existing.id) {
      const death = [...snapshot.events].reverse().find((event) => event.kind === 'kill' && event.targetId === existing.id
        && event.time <= snapshot.time && snapshot.time - event.time < 0.6);
      if (death) {
        state.deathCamId = existing.id; state.deathCamAt = death.time; state.deathCamKillerId = death.actorId;
        return existing;
      }
    }
  }
  // If the observed player just got eliminated, immediately snap to their living killer (or top frag focus).
  if (!existing || existing.hp <= 0) {
    const killer = existing ? findLivingKillerOf(existing.id, snapshot) : undefined;
    const next = killer && !isActivelyPlanting(killer) ? killer : best.player;
    if (state.followedId !== next.id) {
      state.followedId = next.id;
      state.cutAt = snapshot.time;
    }
    return next;
  }

  // The detonation is the round's last beat: frame it from the nearest player who can see the device.
  const finale = directorBombFinaleSubject(snapshot, map);
  if (finale) {
    if (finale.id !== existing.id && snapshot.time - state.cutAt >= .5) {state.followedId = finale.id;state.cutAt = snapshot.time;}
    return players.find((p) => p.id === state.followedId && p.hp > 0) ?? finale;
  }

  // Immediately pull main camera off an active bomb planter (PIP covers the plant).
  if (isActivelyPlanting(existing) && nonPlanters.length > 0) {
    state.followedId = best.player.id;
    state.cutAt = snapshot.time;
    return best.player;
  }

  // Only the spectator reads the buffered future. AI never receives this preview.
  const upcoming=preview?.events.filter(event=>event.kind==='kill'&&event.actorId&&event.time>snapshot.time+.06&&event.time<=snapshot.time+1.15)
    .sort((a,b)=>a.time-b.time);
  const nextKill=upcoming?.find(event=>pool.some(player=>player.id===event.actorId));
  if(nextKill){
    const shooter=pool.find(player=>player.id===nextKill.actorId)!;
    // Some kills are seen from the side that loses them: mostly when AUTO is already with the victim.
    const victim=nextKill.targetId!==undefined&&nextKill.targetId!==shooter.id?pool.find(player=>player.id===nextKill.targetId):undefined;
    const victimShare=victim?.id===existing.id?DIRECTOR_DEATH_CAM_STAY:shooter.id===existing.id?0:DIRECTOR_DEATH_CAM_PICK;
    const subject=victim&&directorEventUnit(nextKill.id)<victimShare?victim:shooter;
    if(subject.id===existing.id||snapshot.time-state.cutAt>=.32){
      if(subject.id!==existing.id){state.followedId=subject.id;state.cutAt=snapshot.time;}
      state.fightLockId=subject.id;state.fightLockUntil=nextKill.time+.55;
      return subject;
    }
  }
  const lockedFight = players.find((p) => p.id === state.fightLockId && p.hp > 0 && !isActivelyPlanting(p));
  if (lockedFight && snapshot.time < state.fightLockUntil) return lockedFight;
  state.fightLockId = undefined;

  const existingEntry = ranked.find((entry) => entry.player.id === existing.id);
  const existingScore = existingEntry?.score ?? scoreDirectorKillPriority(existing, snapshot, state, state.followedId, map);
  const sinceCut = snapshot.time - state.cutAt;

  // Pre-cut to upcoming shot/utility/objective action in look-ahead buffer when currently watching quiet play.
  const upcomingShotActorId = preview?.shots?.find(shot => shot.time > snapshot.time && shot.time <= snapshot.time + 0.85 && pool.some(p => p.id === shot.actorId))?.actorId;
  const upcomingActionActorId = upcomingShotActorId ?? preview?.events.find(event => (event.kind === 'utility' || event.kind === 'objective') && event.actorId && event.time > snapshot.time + .04 && event.time <= snapshot.time + .85 && pool.some(p => p.id === event.actorId))?.actorId;
  if (upcomingActionActorId && existingScore < 4.5 && sinceCut >= 1.6) {
    const actor = pool.find(p => p.id === upcomingActionActorId)!;
    if (actor.id !== existing.id) {
      state.followedId = actor.id;
      state.cutAt = snapshot.time;
      return actor;
    }
  }

  // Immediate killer spotlight when another player scores a fresh kill while our subject isn't locked in a direct duel.
  const bestKillAge = snapshot.time - (state.lastKillAtById[best.player.id] ?? -100);
  const urgentKillCut =
    best.player.id !== existing.id &&
    bestKillAge >= 0 &&
    bestKillAge <= 0.45 &&
    existingScore < 7.0 &&
    sinceCut >= 0.4;

  const bestPredictsFight = predictsDirectorFight(best.player, snapshot, map);
  const predictiveCut = best.player.id !== existing.id && bestPredictsFight && !predictsDirectorFight(existing, snapshot, map)
    // A quiet subject can be left at once for a fight; a subject already in one keeps the shot a little longer.
    && sinceCut >= (existingScore < 3 ? DIRECTOR_PREDICTIVE_CUT_INTERVAL : 1);
  const staleRotate = sinceCut > 3.6 && existingScore < 3.6 && (best.score > existingScore + 0.18 || (sinceCut > 4.2 && best.score > existingScore - 0.12));
  const tacticalCut =
    best.player.id !== existing.id &&
    (staleRotate || (sinceCut >= (bestPredictsFight ? .6 : DIRECTOR_MIN_SHOT_LENGTH) &&
    best.score > existingScore + 1.15));

  if (urgentKillCut || predictiveCut || tacticalCut) {
    state.followedId = best.player.id;
    state.cutAt = snapshot.time;
    if (bestPredictsFight) {
      state.fightLockId = best.player.id;
      state.fightLockUntil = snapshot.time + DIRECTOR_FIGHT_LOCK_DURATION;
    }
    return best.player;
  }

  const activeExchange = snapshot.time - existing.lastShot < 0.85 || existing.action === 'Engaging' || existing.action === 'Trading';
  if (activeExchange && predictsDirectorFight(existing, snapshot, map)) {
    state.fightLockId = existing.id;
    state.fightLockUntil = snapshot.time + DIRECTOR_FIGHT_LOCK_DURATION;
  }

  return existing;
}

export function chooseDirectorCameraMode(
  followed: LivePlayer,
  snapshot: LiveSnapshot,
  state: DirectorState,
  preview?:LiveSnapshot,
  map = getLiveMapRuntime(snapshot.mapId ?? 'fontessa'),
): Exclude<LiveCameraMode, 'director'> {
  if (snapshot.phase === 'freeze') {
    return 'third';
  }
  if(activeDeathCam(snapshot,state)?.id===followed.id&&followed.hp<=0)return 'first';
  if(snapshot.phase==='finished')return 'cinematic';
  if (snapshot.phase === 'post') {
    const withinKillBeat = followed.hp > 0 && snapshot.time - state.lastKillCutAt <= DIRECTOR_POST_KILL_BEAT;
    // Fights continue after the round is decided (exit frags, saves): show them from the shooter's eyes.
    const postFight = followed.hp > 0 && (snapshot.time - followed.lastShot < 1.2
      || Boolean(preview?.events.some((event) => event.kind === 'kill' && (event.actorId === followed.id || event.targetId === followed.id) && event.time > snapshot.time && event.time <= snapshot.time + 1.1)));
    return withinKillBeat || postFight ? 'first' : 'cinematic';
  }
  // The last seconds of a bomb nobody can defuse: a third-person frame shows the blast and the runners.
  if (directorBombFinaleSubject(snapshot, map)?.id === followed.id) return 'third';

  if(preview?.events.some(event=>event.kind==='kill'&&event.actorId===followed.id&&event.time>snapshot.time&&event.time<=snapshot.time+1.05))return 'first';
  return chooseDirectorPlayerView(followed, snapshot, state, map, preview);
}

/** A cut back to third person waits for this much quiet, and neither view is left sooner than its shortest shot. */
const DIRECTOR_QUIET_BEFORE_THIRD = 2.4;
const DIRECTOR_SHORTEST_FIRST = 3;
const DIRECTOR_SHORTEST_THIRD = 3;
const DIRECTOR_FIRST_BEFORE_THIRD = 8;
/** A chase camera nearer than this shows the back of a head, and one facing a wall nearer than this shows a wall. */
const DIRECTOR_CHASE_ROOM = 0.95;
const DIRECTOR_CHASE_VIEW = 2.6;

/** Whether the chase camera has room behind this player and something to look at ahead. */
function chaseHasRoom(player: LivePlayer, map: LiveMapRuntime): boolean {
  const pose = computeThirdPersonCameraPose(player, map);
  if (Math.hypot(pose.position.x - player.x, pose.position.z - player.z) < DIRECTOR_CHASE_ROOM) return false;
  const eye = (player.crouch ? 1.08 : 1.6) + (player.jumpY ?? map.terrain.groundHeight(player));
  const ahead = { x: player.x + Math.sin(player.yaw) * DIRECTOR_CHASE_VIEW, z: player.z + Math.cos(player.yaw) * DIRECTOR_CHASE_VIEW, level: player.level };
  return map.sightline(player, ahead, eye, eye);
}

/**
 * First person for a fight and the moments that lead into it; third person for moving, holding and waiting. The look-ahead
 * says when a fight is coming, so the cut to first person lands before the first shot. It must never stand in for a reason
 * by existing: the broadcast always passes one, and `if (preview) return 'first'` hid third person from AUTO entirely.
 */
function chooseDirectorPlayerView(followed: LivePlayer, snapshot: LiveSnapshot, state: DirectorState, map: LiveMapRuntime, preview?: LiveSnapshot): 'first' | 'third' {
  const now = snapshot.time, soon = (time: number, within: number) => time > now && time <= now + within;
  const shootsSoon = preview?.shots?.some((shot) => shot.actorId === followed.id && soon(shot.time, 0.9)) ?? false;
  const duelSoon = preview?.events.some((event) => event.kind === 'kill' && (event.actorId === followed.id || event.targetId === followed.id) && soon(event.time, 1.4)) ?? false;
  const throwsSoon = preview?.events.some((event) => event.kind === 'utility' && event.actorId === followed.id && soon(event.time, 0.9)) ?? false;
  const fighting = now - followed.lastShot < 1.6 || followed.action === 'Engaging' || followed.action === 'Peeking' || followed.action === 'Trading' || followed.action === 'Defusing';
  // Going looking for a fight reads better through the player's eyes than from behind.
  const hunting = /^(clear|retak|flank|respond|crouch-swing|ferrari|jiggle|shoulder|walking quietly|settling to)/i.test(followed.action);
  const holding = /^holding(?! outside)/i.test(followed.action);
  const recentThrow = followed.throwAt !== undefined && now - followed.throwAt < 1.1;
  const handsBusy = followed.scopeState === 'scoped' || followed.scopeState === 'raising' || Boolean(followed.utilityPrep) || recentThrow || followed.blinded > 0.15;
  const eye = (p: LivePlayer) => (p.crouch ? 1.08 : 1.6) + (p.jumpY ?? map.terrain.groundHeight(p));
  const enemyInView = snapshot.players.some((e) => {
    if (e.hp <= 0 || e.team === followed.team) return false;
    const range = distance(followed, e);
    if (range < 22 || (holding && range < 38)) return true;
    if (range > 38) return false;
    const toward = (e.x - followed.x) * Math.sin(followed.yaw) + (e.z - followed.z) * Math.cos(followed.yaw);
    return toward > range * 0.26 && map.sightline(followed, e, eye(followed), eye(e));
  });
  const action = shootsSoon || duelSoon || throwsSoon || fighting || hunting || handsBusy || enemyInView;
  if (action) state.actionAt = now;
  const newSubject = state.viewOf !== followed.id || state.view === undefined;
  if (newSubject || now - (state.roomAt ?? -100) >= 0.2 || now < (state.roomAt ?? 0)) { state.room = chaseHasRoom(followed, map); state.roomAt = now; }
  // Cramped for half a second, a chase shot is over; a passing corner is not a reason to cut.
  if (state.room) state.crampedAt = undefined; else state.crampedAt ??= now;
  const cramped = !state.room && now - state.crampedAt! >= 0.4;
  let view: 'first' | 'third' = state.view ?? 'third';
  // Third person waits a while after the broadcast last went to first person, whoever it followed, so cutting between
  // players does not flip the view each time.
  const thirdAllowed = state.room && now - (state.firstAt ?? -100) >= DIRECTOR_FIRST_BEFORE_THIRD;
  if (newSubject) { view = !action && thirdAllowed ? 'third' : 'first'; state.crampedAt = undefined; }
  else if (view === 'third' && cramped && now - (state.viewAt ?? -100) >= DIRECTOR_SHORTEST_THIRD * 0.6) view = 'first';
  else if (view === 'third') {
    // A shot or a duel is never missed for the sake of the shot length.
    if (action && (shootsSoon || duelSoon || fighting || now - (state.viewAt ?? -100) >= DIRECTOR_SHORTEST_THIRD)) view = 'first';
  } else if (!action && thirdAllowed && now - (state.actionAt ?? -100) >= DIRECTOR_QUIET_BEFORE_THIRD && now - (state.viewAt ?? -100) >= DIRECTOR_SHORTEST_FIRST) view = 'third';
  if (view === 'first' && state.view !== 'first') state.firstAt = now;
  if (newSubject || view !== state.view) state.viewAt = now;
  state.view = view; state.viewOf = followed.id;
  return view;
}

export function evaluateBroadcastDirector(
  snapshot: LiveSnapshot,
  state: DirectorState,
  mode: LiveCameraMode,
  selectedId: string,
  preview?:LiveSnapshot,
  map = getLiveMapRuntime(snapshot.mapId ?? 'fontessa'),
): DirectorDecision {
  if (snapshot.time < state.cutAt - 0.5 || (snapshot.round === 1 && state.round > 1)) {
    resetForNewMatch(state, snapshot);
  }
  if (snapshot.round !== state.round) {
    state.round = snapshot.round;
    state.cutAt = -100;
    state.lastKillCutAt = -100;
    state.fightLockId = undefined;
    state.fightLockUntil = -100;
    state.bombPlantSettledUntil = -100;
    state.lastBombStatus = snapshot.bomb.status;
    state.lastPhase = snapshot.phase;
    state.lastFollowedTeam = undefined;
    state.view = undefined; state.viewOf = undefined; state.viewAt = undefined; state.actionAt = undefined; state.roomAt = undefined; state.crampedAt = undefined; state.firstAt = undefined;
  } else if (state.lastPhase && state.lastPhase !== snapshot.phase) {
    if (snapshot.phase === 'live') {
      state.cutAt = -100;
      state.lastFollowedTeam = undefined;
    }
    state.lastPhase = snapshot.phase;
  } else {
    state.lastPhase = snapshot.phase;
  }

  syncDirectorKillEvents(snapshot, state);
  const rawPip = selectBombPlantPip(snapshot, state, map);

  const players = snapshot.players;
  const alive = players.filter((p) => p.hp > 0);

  let followed: LivePlayer;
  if (mode === 'director') {
    followed = pickDirectorFollowedPlayer(snapshot, state, map, preview);
  } else {
    const selectedPlayer = players.find((p) => p.id === selectedId);
    followed =
      selectedPlayer && selectedPlayer.hp > 0
        ? selectedPlayer
        : alive.find((p) => p.team === selectedPlayer?.team) ?? alive[0] ?? players[0];
    state.followedId = followed.id;
  }
  state.lastFollowedAtById[followed.id] = snapshot.time;
  state.lastFollowedTeam = followed.team;

  const effectiveMode = mode === 'director' ? chooseDirectorCameraMode(followed, snapshot, state,preview,map) : mode;
  // Never display Bomb Plant PIP when the main camera is already following the bomb planter.
  const pip = rawPip.active && rawPip.planterId && followed.id === rawPip.planterId && (effectiveMode === 'first' || effectiveMode === 'third')
    ? { ...rawPip, active: false }
    : rawPip;

  const deathCam = mode === 'director' && followed.hp <= 0 ? activeDeathCam(snapshot, state) : undefined;
  return {
    followedId: followed.id,
    effectiveMode,
    pip,
    ...(deathCam?.id === followed.id ? { deathCam: { diedAt: deathCam.diedAt, ...(deathCam.killerId ? { killerId: deathCam.killerId } : {}) } } : {}),
  };
}

/** Post-round & landmark compositions: multi-angle framing across sites and mid, smooth drift, clear foregrounds. */
export function computeCinematicCameraPose(
  time: number,
  round: number,
  site?: 'A' | 'B',
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): CameraPose {
  const area = site ?? (round % 2 ? 'A' : 'B');
  const beat = Math.floor(time / 4.5 + round) % 3;
  if (runtime.id === 'fontessa') {
    const target = beat === 2 && !site ? { x: 0, y: 1.5, z: 4 } : area === 'A' ? { x: -23, y: 2.8, z: 25.2 } : { x: 23, y: 1.6, z: 20.1 };
    const candidates = beat === 2 && !site
      ? [{ x: -4.2, y: 3.6, z: -5.5 }, { x: 4.4, y: 3.8, z: 12.8 }]
      : area === 'A'
        ? [{ x: -20.6, y: 3.4, z: 19.3 }, { x: -24.2, y: 3.5, z: 17.2 }, { x: -17.5, y: 3.9, z: 29.5 }]
        : [{ x: 26.7, y: 2.6, z: 15.5 }, { x: 19.8, y: 2.6, z: 16.2 }, { x: 27.5, y: 3.2, z: 25.4 }];
    if (round % 2 === 0) candidates.reverse();
    const position = candidates.find((point) => runtime.sightline(point, target, point.y, target.y)) ?? { ...candidates[0], y: candidates[0].y + 2 };
    const drift = Math.sin(time * .38) * .32;
    const shifted = { x: position.x + drift, y: position.y + Math.cos(time * .24) * .08, z: position.z };
    return { position: runtime.sightline(shifted, target, shifted.y, target.y) ? shifted : position, target, fov: .82 };
  }

  const sitePt = runtime.definition.sites[area];
  const siteGround = runtime.terrain.groundHeight(sitePt);
  const showcase = runtime.definition.broadcast.showcasePoses;
  let target = { x: sitePt.x, y: siteGround + 1.8, z: sitePt.z };
  let candidates: { x: number; y: number; z: number }[] = [
    { x: sitePt.x + 7.5, y: siteGround + 4.2, z: sitePt.z - 7.5 },
    { x: sitePt.x - 7.5, y: siteGround + 4.4, z: sitePt.z - 6.5 },
    { x: sitePt.x + 5.5, y: siteGround + 4.8, z: sitePt.z + 7.5 },
  ];
  if (beat === 2 && !site && showcase.length > 0) {
    const pick = showcase[(round + Math.floor(time / 9)) % showcase.length];
    target = { ...pick.target };
    candidates = [{ ...pick.position }, ...candidates];
  } else if (showcase.length > 0) {
    const areaShowcase = showcase.filter((pose) => distance(pose.target, sitePt) < 26);
    if (areaShowcase.length > 0) {
      const pick = areaShowcase[round % areaShowcase.length];
      target = { ...pick.target };
      candidates = [{ ...pick.position }, ...areaShowcase.map((p) => ({ ...p.position })), ...candidates];
    }
  }
  if (round % 2 === 0 && candidates.length > 1) candidates.reverse();
  const position = candidates.find((point) => runtime.sightline(point, target, point.y, target.y)) ?? { ...candidates[0], y: candidates[0].y + 2 };
  const drift = Math.sin(time * .38) * .32;
  const shifted = { x: position.x + drift, y: position.y + Math.cos(time * .24) * .08, z: position.z };
  return { position: runtime.sightline(shifted, target, shifted.y, target.y) ? shifted : position, target, fov: .84 };
}

/**
 * Hero front-3/4 broadcast showcase cam for FREEZE/BUY PHASE: frames the buyer,
 * dropped weapons, and utility prep with a gentle orbital pan instead of static back walls.
 */
export function computeFreezeShowcasePose(
  player: LivePlayer,
  time: number,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): CameraPose {
  const bounds = runtime.definition.bounds;
  const clampedX = clamp(player.x, bounds.clampMinX, bounds.clampMaxX);
  const clampedZ = clamp(player.z, bounds.clampMinZ, bounds.clampMaxZ);
  const jumpOffset = player.jumpY ?? runtime.terrain.groundHeight(player);
  const orbit = Math.sin(time * 0.52) * 0.48;
  const frontOffsets = [0.65, -0.65, 1.15, -1.15, 2.2, -2.2];
  const radii = [2.25, 1.85, 1.45];
  const obstacles = [...runtime.definition.solids, ...runtime.terrain.terrainSolids];

  for (const radius of radii) {
    for (const baseOffset of frontOffsets) {
      const theta = player.yaw + baseOffset + orbit * 0.4;
      const cx = clamp(clampedX + Math.sin(theta) * radius, bounds.clampMinX, bounds.clampMaxX);
      const cz = clamp(clampedZ + Math.cos(theta) * radius, bounds.clampMinZ, bounds.clampMaxZ);
      const camY = (player.crouch ? 1.18 : 1.42) + jumpOffset;
      const blocked = obstacles.some(
        (w) => camY >= (w.baseY ?? 0) - 0.22 && camY <= w.height + 0.22 && segmentHitsWall(player, { x: cx, z: cz }, w, 0.24),
      );
      if (!blocked && Math.hypot(cx - clampedX, cz - clampedZ) >= 1.15) {
        return {
          position: { x: cx, y: camY, z: cz },
          target: { x: clampedX, y: (player.crouch ? 0.96 : 1.24) + jumpOffset, z: clampedZ },
          fov: 0.92,
        };
      }
    }
  }
  return computeThirdPersonCameraPose(player, runtime);
}

export function computeOverviewCameraPose(
  aspect = 16 / 9,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): CameraPose {
  if (runtime.id === 'fontessa') {
    const halfHeight = Math.max(49, 45 / Math.max(.35, aspect)) * 1.15;
    return {
      position: { x: 0, y: halfHeight / Math.tan(.49), z: -9 },
      target: { x: 0, y: 0, z: 0 },
      fov: .98,
    };
  }
  const overview = runtime.definition.broadcast.overviewCamera;
  const bounds = runtime.definition.bounds;
  const safeAspect = Math.max(.35, aspect);
  const tanHalf = Math.tan(overview.fov * .5);
  const offX = overview.position.x - overview.target.x;
  const offY = overview.position.y - overview.target.y;
  const offZ = overview.position.z - overview.target.z;
  let scale = 1;
  // Scale uniformly along the view ray so the isometric pitch and azimuth stay constant across all aspect ratios
  // while fitting all eight map bounding-box corners cleanly inside the frustum.
  for (let pass = 0; pass < 4; pass++) {
    const px = overview.target.x + offX * scale;
    const py = overview.target.y + offY * scale;
    const pz = overview.target.z + offZ * scale;
    const fx = overview.target.x - px;
    const fy = overview.target.y - py;
    const fz = overview.target.z - pz;
    const fl = Math.hypot(fx, fy, fz) || 1;
    const fux = fx / fl, fuy = fy / fl, fuz = fz / fl;
    const rLen = Math.hypot(fuz, -fux) || 1;
    const rx = fuz / rLen, rz = -fux / rLen;
    const ux = fuy * rz, uy = fuz * rx - fux * rz, uz = -fuy * rx;
    let maxRatio = 0;
    for (const bx of [bounds.minX, bounds.maxX]) {
      for (const bz of [bounds.minZ, bounds.maxZ]) {
        for (const by of [0, 8]) {
          const vx = bx - px, vy = by - py, vz = bz - pz;
          const depth = Math.max(1, vx * fux + vy * fuy + vz * fuz);
          const half = depth * tanHalf;
          maxRatio = Math.max(
            maxRatio,
            Math.abs((vx * rx + vz * rz) / (half * safeAspect)),
            Math.abs((vx * ux + vy * uy + vz * uz) / half),
          );
        }
      }
    }
    if (maxRatio <= .965 && pass > 0) break;
    scale *= Math.max(.5, maxRatio / .955);
  }
  return {
    position: {
      x: overview.target.x + offX * scale,
      y: overview.target.y + offY * scale,
      z: overview.target.z + offZ * scale,
    },
    target: { ...overview.target },
    fov: overview.fov,
  };
}

/**
 * Computes a tight over-the-back / right-shoulder third-person chase camera close to the
 * operative model, pulling forward cleanly before intersecting any map solid.
 */
export function computeThirdPersonCameraPose(
  player: LivePlayer,
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): CameraPose {
  const bounds = runtime.definition.bounds;
  const dx = Math.sin(player.yaw);
  const dz = Math.cos(player.yaw);
  // Babylon LHS (+X right, +Z forward): right axis from yaw is (cos(yaw), -sin(yaw)).
  const rx = Math.cos(player.yaw);
  const rz = -Math.sin(player.yaw);

  const clampedX = clamp(player.x, bounds.clampMinX, bounds.clampMaxX);
  const clampedZ = clamp(player.z, bounds.clampMinZ, bounds.clampMaxZ);
  const jumpOffset = player.jumpY ?? runtime.terrain.groundHeight(player);
  const obstacles = [...runtime.definition.solids, ...runtime.terrain.terrainSolids];

  let backOffset = THIRD_PERSON_BACK_OFFSET;
  let shoulderOffset = THIRD_PERSON_RIGHT_OFFSET;

  const isBlocked = (back: number, right: number): boolean => {
    const camX = clamp(clampedX - dx * back + rx * right, bounds.clampMinX, bounds.clampMaxX);
    const camZ = clamp(clampedZ - dz * back + rz * right, bounds.clampMinZ, bounds.clampMaxZ);
    const eyeY = (player.crouch ? 1.24 : 1.64) + jumpOffset;
    return obstacles.some((w) => eyeY >= (w.baseY ?? 0) - .22 && eyeY <= w.height + .22 && segmentHitsWall(player, { x: camX, z: camZ }, w, 0.22));
  };

  while (backOffset > THIRD_PERSON_MIN_BACK && isBlocked(backOffset, shoulderOffset)) {
    backOffset = Math.max(THIRD_PERSON_MIN_BACK, backOffset - 0.1);
    if (backOffset < 0.9) {
      shoulderOffset = THIRD_PERSON_RIGHT_OFFSET * clamp((backOffset - THIRD_PERSON_MIN_BACK) / 0.76, 0.25, 1);
    }
  }

  if (isBlocked(backOffset, shoulderOffset)) {
    shoulderOffset = 0;
    while (backOffset > 0.06 && isBlocked(backOffset, 0)) {
      backOffset = Math.max(0.06, backOffset - 0.06);
    }
  }

  const tightLift = backOffset < 0.78 ? (0.78 - backOffset) * 0.44 : 0;
  const totalPitch = (player.pitch ?? 0) + (player.recoilPitch ?? 0);
  const baseEyeY = (player.crouch ? 1.24 : 1.64) + jumpOffset + tightLift - Math.max(0, Math.sin(totalPitch)) * 0.26;
  const camX = clamp(clampedX - dx * backOffset + rx * shoulderOffset, bounds.clampMinX, bounds.clampMaxX);
  const camZ = clamp(clampedZ - dz * backOffset + rz * shoulderOffset, bounds.clampMinZ, bounds.clampMaxZ);

  const horizLookAhead = THIRD_PERSON_LOOK_AHEAD * Math.max(0.35, Math.cos(totalPitch));
  const targetX = clamp(clampedX + dx * horizLookAhead + rx * (shoulderOffset * 0.35), bounds.clampMinX - 2, bounds.clampMaxX + 2);
  const targetZ = clamp(clampedZ + dz * horizLookAhead + rz * (shoulderOffset * 0.35), bounds.clampMinZ - 2, bounds.clampMaxZ + 2);
  const targetY = (player.crouch ? .92 : 1.28) + jumpOffset + Math.sin(totalPitch) * THIRD_PERSON_LOOK_AHEAD;

  return {
    position: { x: camX, y: baseEyeY, z: camZ },
    target: { x: targetX, y: targetY, z: targetZ },
    fov: 1.08,
  };
}

/**
 * Selects an unobstructed 3/4 tactical camera angle framing the bomb planter and the C4 spot
 * for the secondary Picture-in-Picture viewport.
 */
export function computeBombPlantPipPose(
  pip: BombPlantPipState,
  players: readonly LivePlayer[],
  runtime: LiveMapRuntime = FONTESSA_MAP_RUNTIME,
): CameraPose {
  const bounds = runtime.definition.bounds;
  const planter = pip.planterId ? players.find((p) => p.id === pip.planterId && p.hp > 0) : undefined;
  const spot = planter ? { x: planter.x, z: planter.z, level: planter.level } : pip.spot;
  const baseYaw = planter ? planter.yaw : 0;
  const siteHeight = pip.site ? runtime.definition.broadcast.pipAnchorHeights[pip.site] : runtime.terrain.groundHeight(spot);
  const baseFloor = planter ? runtime.terrain.groundHeight(spot) : siteHeight;
  const elev = planter?.jumpY !== undefined ? Math.max(baseFloor, planter.jumpY) : baseFloor;
  const obstacles = [...runtime.definition.solids, ...runtime.terrain.terrainSolids];

  // Prefer 3/4 front-diagonal angles so the viewer sees the crouched operative planting and site context.
  const angleOffsets = [
    2.35, -2.35, 1.57, -1.57, 2.85, -2.85, 0.9, -0.9, 0.35, -0.35, Math.PI, 0,
  ];
  const radii = [3.1, 2.4, 1.75];

  for (const r of radii) {
    for (const delta of angleOffsets) {
      const theta = baseYaw + delta;
      const cx = spot.x + Math.sin(theta) * r;
      const cz = spot.z + Math.cos(theta) * r;
      if (cx < bounds.clampMinX || cx > bounds.clampMaxX || cz < bounds.clampMinZ || cz > bounds.clampMaxZ) continue;
      const camPt = { x: cx, z: cz };
      const camY = baseFloor + 2.35 + Math.max(0, elev - baseFloor) * 0.4;
      const targetY = (planter?.crouch ? 0.68 : 0.95) + elev;
      const blocked = !runtime.sightline(spot, camPt, targetY, camY)
        || obstacles.some((w) => (w.baseY ?? 0) <= camY + 0.18 && w.height >= targetY - 0.12 && segmentHitsWall(spot, camPt, w, 0.28));
      if (!blocked) {
        return {
          position: { x: cx, y: camY, z: cz },
          target: { x: spot.x, y: targetY, z: spot.z },
          fov: 0.9,
        };
      }
    }
  }

  // Fallback high overhead close-angle on the site if surrounded tightly by site props.
  const fx = clamp(spot.x + 0.9, bounds.clampMinX, bounds.clampMaxX);
  const fz = clamp(spot.z - 1.4, bounds.clampMinZ, bounds.clampMaxZ);
  return {
    position: { x: fx, y: baseFloor + 3.9, z: fz },
    target: { x: spot.x, y: baseFloor + 0.65, z: spot.z },
    fov: 0.92,
  };
}

export function domRectToBabylonViewport(
  rect: { left: number; top: number; width: number; height: number },
  canvasRect: { left: number; top: number; width: number; height: number },
): NormalizedViewport | null {
  if (canvasRect.width <= 0 || canvasRect.height <= 0 || rect.width <= 2 || rect.height <= 2) {
    return null;
  }
  const left = clamp((rect.left - canvasRect.left) / canvasRect.width, 0, 1);
  const bottom = clamp(1 - (rect.top + rect.height - canvasRect.top) / canvasRect.height, 0, 1);
  const right = clamp((rect.left + rect.width - canvasRect.left) / canvasRect.width, 0, 1);
  const top = clamp(1 - (rect.top - canvasRect.top) / canvasRect.height, 0, 1);
  const width = Math.max(0, right - left);
  const height = Math.max(0, top - bottom);
  if (width <= 0.01 || height <= 0.01) {
    return null;
  }
  return { x: left, y: bottom, width, height };
}
