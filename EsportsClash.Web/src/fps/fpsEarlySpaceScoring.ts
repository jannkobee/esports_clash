import type { FpsTeamId } from './fpsTypes.ts';
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { LiveMapRuntime } from './fpsLiveMapTypes.ts';
import type { LiveSmoke } from './fpsLiveActorTypes.ts';
import type { LiveGrenadeKind } from './fpsLiveGrenades.ts';
import type { FpsUtilityOutcome } from './fpsUtilityPurpose.ts';
import { distance } from './fpsLiveMap.ts';
import { liveSmokeOccludes } from './fpsLiveBrain.ts';
import { buildMapControlZones, type LiveZoneId } from './fpsLiveTerritory.ts';

const openingSeconds = 25;
const sampleInterval = .5;
type Side = 'T' | 'CT';
type Site = 'A' | 'B';

export interface OpeningActor extends FpsPoint {
  id: string;
  team: FpsTeamId;
  hp: number;
  jumpY: number;
  groundY?: number;
  crouch: boolean;
}

export interface OpeningObservation {
  round: number;
  time: number;
  attackTeam: FpsTeamId;
  attackSite: Site;
  plantedSite?: Site;
  actors: readonly OpeningActor[];
  grenades: readonly { id: number; team: FpsTeamId; kind: LiveGrenadeKind; releaseAt: number }[];
  smokes: readonly LiveSmoke[];
}

interface EarlyThrow { side: Side; kind: LiveGrenadeKind }
interface ZoneClaim { soleSide?: Side; since?: number; heldBy?: Side }
interface ProtectedAdvance { smokeId: number; site: Site; startDistance: number; since: number; protectedAt: number }
interface Delay { actorId: string; since: number; range: number }

export function blankOpeningCounts() {
  const blankSide = () => ({ throws: 0, effective: 0, smokes: 0, protectedCrossings: 0, delayingSmokes: 0,
    contestedZones: 0, securedZones: 0, smokesGraded: 0, smokeGradeSum: 0 });
  return { T: blankSide(), CT: blankSide() };
}

export type OpeningCounts = ReturnType<typeof blankOpeningCounts>;

function eye(actor: OpeningActor): number {
  return actor.jumpY + (actor.crouch ? 1.08 : 1.6);
}

function smokeCutsSight(runtime: LiveMapRuntime, smoke: LiveSmoke, from: OpeningActor, to: OpeningActor, at: number): boolean {
  return distance(from, to) <= 36 && runtime.sightline(from, to, eye(from), eye(to))
    && liveSmokeOccludes(from, to, eye(from), eye(to), smoke, at);
}

export function createOpeningScoring(runtime: LiveMapRuntime) {
  const controlZones = Object.values(buildMapControlZones(runtime)).filter(zone => zone.depth !== 'site')
    .map(zone => ({ ...zone, floor: runtime.terrain.groundHeight(zone.anchor) }));
  const completed: { throws: Map<number, EarlyThrow>; resolvedThrows: Set<number>; protectedSmokes: Set<number>; delaySmokes: Set<number>;
    zones: Map<LiveZoneId, ZoneClaim> }[] = [];
  let current: ReturnType<typeof startRound> | undefined;

  function startRound(frame: OpeningObservation) {
    return { number: frame.round, at: frame.time, nextSample: frame.time, previous: new Map<string, FpsPoint>(),
      throws: new Map<number, EarlyThrow>(), flying: new Set<number>(), resolvedThrows: new Set<number>(),
      protectedSmokes: new Set<number>(), delaySmokes: new Set<number>(),
      advances: new Map<string, ProtectedAdvance>(), creditedActors: new Set<string>(), delays: new Map<number, Delay>(), delayedActors: new Set<string>(),
      zones: new Map<LiveZoneId, ZoneClaim>() };
  }

  function observeZones(round: ReturnType<typeof startRound>, actors: readonly OpeningActor[], frame: OpeningObservation) {
    const occupied = new Map<LiveZoneId, Set<Side>>();
    for (const actor of actors) {
      const zone = controlZones.filter(candidate => distance(candidate.anchor, actor) <= 8
        && Math.abs(candidate.floor - (actor.groundY ?? actor.jumpY)) <= 1.25)
        .sort((a, b) => distance(a.anchor, actor) - distance(b.anchor, actor))
        .find(candidate => runtime.movementSegmentClear(actor, candidate.anchor));
      if (!zone) continue;
      const sides = occupied.get(zone.id) ?? new Set<Side>();
      sides.add(actor.team === frame.attackTeam ? 'T' : 'CT');
      occupied.set(zone.id, sides);
    }
    for (const [id, sides] of occupied) if (sides.size === 2 && !round.zones.has(id)) round.zones.set(id, {});
    for (const [id, claim] of round.zones) {
      if (claim.heldBy) continue;
      const sides = occupied.get(id);
      const soleSide = sides?.size === 1 ? sides.values().next().value : undefined;
      if (soleSide !== claim.soleSide) {
        claim.soleSide = soleSide;
        claim.since = soleSide ? frame.time : undefined;
      }
      if (soleSide && claim.since !== undefined && frame.time - claim.since >= 3) claim.heldBy = soleSide;
    }
  }

  function observeSmokes(round: ReturnType<typeof startRound>, actors: readonly OpeningActor[], frame: OpeningObservation) {
    const clouds = frame.smokes.filter(smoke => smoke.expires > frame.time);
    const active = clouds.filter(smoke => round.throws.has(smoke.id));
    const activeById = new Map(active.map(smoke => [smoke.id, smoke]));
    const cutsSight = (smoke: LiveSmoke, enemy: OpeningActor, actor: OpeningActor) =>
      smokeCutsSight(runtime, smoke, enemy, actor, frame.time) && !clouds.some(other =>
        (other.startedAt < smoke.startedAt || other.startedAt === smoke.startedAt && other.id < smoke.id)
        && liveSmokeOccludes(enemy, actor, eye(enemy), eye(actor), other, frame.time));
    const attackers = actors.filter(actor => actor.team === frame.attackTeam);
    const defenders = actors.filter(actor => actor.team !== frame.attackTeam);
    for (const [actorId, advance] of round.advances) {
      const actor = attackers.find(candidate => candidate.id === actorId);
      const smoke = activeById.get(advance.smokeId);
      if (!actor || !smoke || frame.attackSite !== advance.site
        || frame.time - advance.since > 3 || round.protectedSmokes.has(advance.smokeId)) {
        round.advances.delete(actorId);
        continue;
      }
      if (defenders.some(enemy => cutsSight(smoke, enemy, actor))) advance.protectedAt = frame.time;
      if (frame.time - advance.protectedAt > 1) {
        round.advances.delete(actorId);
        continue;
      }
      if (advance.startDistance - runtime.pathLength(actor, runtime.definition.sites[advance.site]) < 3) continue;
      round.protectedSmokes.add(advance.smokeId);
      round.creditedActors.add(actorId);
      round.advances.delete(actorId);
    }
    for (const smoke of active) {
      if (round.throws.get(smoke.id)?.side === 'T') {
        if (round.protectedSmokes.has(smoke.id)) continue;
        const crossing = attackers.find(actor => {
          const before = round.previous.get(actor.id);
          return before && distance(before, actor) >= .7 && distance(actor, smoke) <= 14
            && !round.advances.has(actor.id) && !round.creditedActors.has(actor.id)
            && defenders.some(enemy => cutsSight(smoke, enemy, actor));
        });
        if (crossing) {
          const startDistance = runtime.pathLength(crossing, runtime.definition.sites[frame.attackSite]);
          if (Number.isFinite(startDistance)) round.advances.set(crossing.id,
            { smokeId: smoke.id, site: frame.attackSite, startDistance, since: frame.time, protectedAt: frame.time });
        }
        continue;
      }
      if (round.delaySmokes.has(smoke.id)) continue;
      const previous = round.delays.get(smoke.id);
      if (previous) {
        const actor = attackers.find(candidate => candidate.id === previous.actorId);
        if (!actor || distance(actor, smoke) < previous.range - 1.75) round.delays.delete(smoke.id);
        else if (frame.time - previous.since >= 2) {
          if (defenders.some(enemy => cutsSight(smoke, enemy, actor))) {
            round.delaySmokes.add(smoke.id);
            round.delayedActors.add(actor.id);
          }
          round.delays.delete(smoke.id);
        }
        continue;
      }
      const approaching = attackers.find(actor => {
        const before = round.previous.get(actor.id), range = distance(actor, smoke);
        return before && range >= 2 && range <= 14 && distance(before, smoke) - range >= .65 && !round.delayedActors.has(actor.id)
          && ![...round.delays.values()].some(delay => delay.actorId === actor.id)
          && defenders.some(enemy => cutsSight(smoke, enemy, actor));
      });
      if (approaching) round.delays.set(smoke.id, { actorId: approaching.id, since: frame.time, range: distance(approaching, smoke) });
    }
    for (const id of round.delays.keys()) if (!activeById.has(id)) round.delays.delete(id);
  }

  return {
    observe(frame: OpeningObservation) {
      const round = current && current.number === frame.round ? current : startRound(frame);
      current = round;
      if (frame.plantedSite || frame.time - round.at > openingSeconds) return;
      const flying = new Set<number>();
      for (const g of frame.grenades) {
        if (g.releaseAt < round.at || g.releaseAt > frame.time) continue;
        flying.add(g.id);
        if (!round.throws.has(g.id)) round.throws.set(g.id, { kind: g.kind, side: g.team === frame.attackTeam ? 'T' : 'CT' });
      }
      for (const id of round.flying) if (!flying.has(id)) round.resolvedThrows.add(id);
      round.flying = flying;
      if (frame.time + 1e-8 < round.nextSample) return;
      round.nextSample = frame.time + sampleInterval;
      const alive = frame.actors.filter(actor => actor.hp > 0);
      observeZones(round, alive, frame);
      observeSmokes(round, alive, frame);
      round.previous = new Map(alive.map(({ id, x, z, level }) => [id, { x, z, level }]));
    },
    complete(round: number) {
      if (!current || current.number !== round) return;
      completed.push(current);
      current = undefined;
    },
    counts(outcomes: ReadonlyMap<number, FpsUtilityOutcome>) {
      const counts = blankOpeningCounts();
      for (const round of completed) {
        counts.T.contestedZones += round.zones.size;
        counts.CT.contestedZones += round.zones.size;
        for (const { heldBy } of round.zones.values()) if (heldBy) counts[heldBy].securedZones++;
        for (const [id, g] of round.throws) {
          const row = counts[g.side];
          const outcome = outcomes.get(id);
          row.throws++;
          if (g.kind === 'smoke') {
            row.smokes++;
            if (outcome?.smokeGrade) { row.smokesGraded++; row.smokeGradeSum += outcome.smokeGrade.score; }
            if (round.protectedSmokes.has(id)) { row.protectedCrossings++; row.effective++; }
            if (round.delaySmokes.has(id)) { row.delayingSmokes++; row.effective++; }
          } else if (round.resolvedThrows.has(id) && outcome?.achieved && !outcome.alliesBlinded && !outcome.allyDamage) row.effective++;
        }
      }
      return counts;
    },
  };
}
