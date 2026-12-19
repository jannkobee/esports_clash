// Round-start free time (owner, 2026-12-19): players know from the public clock and the walk from the enemy spawn
// where no opponent can be yet. They stop checking those angles, carry the knife while it is safe, and may swing it
// idly. Decisions are tested as properties and multi-seed distributions; the lawful bound itself strictly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { earliestEnemyArrivalSeconds, safeKnifeRunway } from './fps/fpsLiveSimulationCore.ts';
import { evaluateMovementUrgency } from './fps/fpsLiveSidePriorities.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { buildMapControlZones } from './fps/fpsLiveTerritory.ts';
import { liveRouteLookAhead } from './fps/fpsLiveAim.ts';
import { liveDrawTime, LIVE_KNIFE } from './fps/fpsLiveWeapons.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';

const MAP_ID = 'fontessa';

function makeSim(seed) {
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `rsf-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.6,
      familiarity: 0.5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: MAP_ID, skillProfiles: profiles });
}

function pointAlong(from, path, metres) {
  let prev = from, left = metres;
  for (const point of path) {
    const leg = Math.hypot(point.x - prev.x, point.z - prev.z);
    if (leg >= left) {
      const t = leg ? left / leg : 0;
      return { x: prev.x + (point.x - prev.x) * t, z: prev.z + (point.z - prev.z) * t, level: point.level };
    }
    left -= leg;
    prev = point;
  }
  return prev;
}

const segmentDistance = (q, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / l));
  return Math.hypot(a.x + dx * t - q.x, a.z + dz * t - q.z);
};
/** Distance from `point` to the actor's own remaining route: a look along it is travel, not an angle check. */
function offOwnRoute(p, point) {
  let best = Math.hypot(point.x - p.x, point.z - p.z), prev = p;
  for (const node of p.path ?? []) { best = Math.min(best, segmentDistance(point, prev, node)); prev = node; }
  return best;
}
const yawGap = (a, b) => Math.abs(((a - b + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);

test('safe knife runway stays inside the lawful arrival bound and shrinks with the clock', () => {
  const map = getLiveMapRuntime(MAP_ID);
  const zones = buildMapControlZones(map);
  const margin = liveDrawTime('ak47') + 0.55;
  const destinations = [map.definition.sites.A, map.definition.sites.B, zones.MID_CONTROL.anchor];
  for (const attacking of [true, false]) {
    const spawn = attacking ? map.definition.spawns.attackers : map.definition.spawns.defenders;
    for (const goal of destinations) {
      const path = map.findPath(spawn, goal);
      assert.ok(path.length > 1, 'route from spawn');
      let pathMetres = 0, prev = spawn;
      for (const point of path) { pathMetres += Math.hypot(point.x - prev.x, point.z - prev.z); prev = point; }
      let last = Infinity;
      for (const t of [0, 3, 6, 10, 15, 25, 45, 90]) {
        const run = safeKnifeRunway(map, spawn, path, attacking, t, margin, LIVE_KNIFE.runSpeed);
        assert.ok(run <= last + 1e-9, `runway grows with the clock (${attacking ? 'T' : 'CT'} t=${t}: ${run} > ${last})`);
        assert.ok(run <= pathMetres + 1e-6, 'runway longer than the route');
        // Strict: nowhere along the run can an opponent have arrived first (cell rounding allows a fraction of a second).
        for (let m = 0.5; m <= run; m += 0.5) {
          const at = pointAlong(spawn, path, m);
          const slack = earliestEnemyArrivalSeconds(map, at, attacking) - (t + m / LIVE_KNIFE.runSpeed) - margin;
          assert.ok(slack > -0.4, `run passes where an opponent could be (${attacking ? 'T' : 'CT'} t=${t}, ${m} m, slack ${slack.toFixed(2)})`);
        }
        last = run;
      }
      assert.ok(safeKnifeRunway(map, spawn, path, attacking, 0, margin, LIVE_KNIFE.runSpeed) > 8, 'spawn start has free running');
      assert.equal(safeKnifeRunway(map, spawn, path, attacking, 90, margin, LIVE_KNIFE.runSpeed), 0, 'late round has none');
    }
  }
});

test('a safe window makes the knife more attractive, and a known opponent still keeps the gun out', () => {
  let safeKnives = 0, unsafeKnives = 0;
  for (const knifeMobility of [0, 0.25, 0.5, 0.75, 1]) {
    for (const chokeProximity of [0, 0.4, 0.8]) {
      for (const onEnemyHalf of [false, true]) {
        const base = {
          objectiveUrgency: 0.2, distanceToObjective: 30, onEnemyHalf, recentCombatAge: 30, silentPreference: 0.4,
          knifeMobility, weaponReadyTravel: 0.5, uncertainty: 0.3, chokeProximity, slowDrawPenalty: 0.3,
          inOwnDeepHalf: !onEnemyHalf, longTravelLeg: true,
        };
        const safe = evaluateMovementUrgency({ ...base, safeKnifeWindow: 1 });
        const unsafe = evaluateMovementUrgency({ ...base, safeKnifeWindow: 0 });
        safeKnives += safe.preferKnife ? 1 : 0;
        unsafeKnives += unsafe.preferKnife ? 1 : 0;
        assert.ok(!unsafe.preferKnife || safe.preferKnife, 'safety can only add knife preference');
        const threatened = evaluateMovementUrgency({ ...base, safeKnifeWindow: 1, nearestThreatDistance: 8 });
        assert.equal(threatened.preferKnife, false, 'known opponent nearby keeps the gun out');
      }
    }
  }
  assert.ok(safeKnives > unsafeKnives + 6, `safe window ${safeKnives} vs none ${unsafeKnives}`);
  // Where no opponent can reach the run in time, a choke on the enemy half is not a reason to keep the gun out.
  let atChokeSafe = 0, atChokeUnsafe = 0, cases = 0;
  for (const knifeMobility of [0, 0.25, 0.5, 0.75, 1]) {
    for (const objectiveUrgency of [0, 0.2, 0.4]) {
      const base = {
        objectiveUrgency, distanceToObjective: 30, onEnemyHalf: true, recentCombatAge: 30, silentPreference: 0.4,
        knifeMobility, weaponReadyTravel: 0.5, uncertainty: 0.3, chokeProximity: 0.8, slowDrawPenalty: 0.3,
        inOwnDeepHalf: false, longTravelLeg: true,
      };
      cases++;
      atChokeSafe += evaluateMovementUrgency({ ...base, safeKnifeWindow: 1 }).preferKnife ? 1 : 0;
      atChokeUnsafe += evaluateMovementUrgency({ ...base, safeKnifeWindow: 0 }).preferKnife ? 1 : 0;
    }
  }
  assert.ok(atChokeSafe >= (2 * cases) / 3, `safe run past an enemy-half choke: knife ${atChokeSafe}/${cases}`);
  assert.ok(atChokeUnsafe <= cases / 3, `unsafe run past an enemy-half choke: knife ${atChokeUnsafe}/${cases}`);
});

test('idle swings only where no opponent could arrive first, never at a breakable within reach', () => {
  const sim = makeSim(404);
  for (let i = 0; i < 20000 && sim.roundLiveAt <= 0; i++) sim.step();
  const p = sim.actors.find(a => a.attacking && a.hp > 0);
  const ready = () => {
    Object.assign(p, {
      equipped: 'knife', weaponReady: 0, swingAt: undefined, nextShot: 0, target: undefined, channel: 0, reload: 0,
      blinded: 0, utilityPreparation: undefined, contactAt: -100, underFireAt: undefined, damageAt: -100, lastSwing: -100,
    });
  };
  const swings = (liveElapsed) => {
    let n = 0;
    for (let k = 0; k < 300; k++) {
      ready();
      sim.liveElapsed = liveElapsed;
      sim.considerIdleKnifeSwing(p, 1);
      if (p.lastSwing !== -100) n++;
    }
    return n;
  };
  const spawn = sim.map.definition.spawns.attackers;
  Object.assign(p, { x: spawn.x, z: spawn.z, level: spawn.level, jumpY: sim.map.terrain.groundHeight(spawn) });
  assert.ok(swings(0) > 10, 'free time at spawn allows idle swings');
  assert.equal(swings(90), 0, 'no idle swing once an opponent could be anywhere');

  // Crouched and facing an intact breakable within reach (the swing follows the eye line): it would break.
  const [entry] = [...sim.destructibles.values()];
  assert.ok(entry, 'map has a breakable');
  const solid = entry.spec.solid;
  const centre = { x: (solid.minX + solid.maxX) / 2, z: (solid.minZ + solid.maxZ) / 2 };
  let placed = false;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const reachOut = (dx ? (solid.maxX - solid.minX) : (solid.maxZ - solid.minZ)) / 2 + 0.8;
    const at = { x: centre.x + dx * reachOut, z: centre.z + dz * reachOut };
    const floor = sim.map.terrain.groundHeight(at);
    const yaw = Math.atan2(centre.x - at.x, centre.z - at.z);
    const eye = { x: at.x, y: floor + 1.08, z: at.z };
    if (!sim.intactDestructibleHit(eye, { x: at.x + Math.sin(yaw) * 2, y: floor + 1.08, z: at.z + Math.cos(yaw) * 2 })) continue;
    Object.assign(p, { x: at.x, z: at.z, jumpY: floor, yaw, crouch: true });
    placed = true;
    break;
  }
  assert.ok(placed, 'fixture faces the breakable at crouched eye height');
  assert.equal(swings(0), 0, 'no idle swing into a breakable');
  p.yaw += Math.PI;
  assert.ok(swings(0) > 10, 'facing away, the same spot allows idle swings');
});

test('round start: no angle checks at unreachable spots, knife carried, idle swings only inside the bound (3 seeds)', () => {
  let moving = 0, wasted = 0, knife = 0, samples = 0, swings = 0;
  const map = getLiveMapRuntime(MAP_ID);
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    const lastSwing = new Map();
    let contact = false;
    for (let i = 0; i < 40000; i++) {
      sim.step();
      sim.drainAudioCues();
      if (sim.roundLiveAt <= 0) continue;
      const live = sim.time - sim.roundLiveAt;
      if (live >= 12 || sim.round > 1) break;
      for (const p of sim.actors) {
        if (p.hp <= 0) continue;
        if (p.seenAt > sim.roundLiveAt || p.contactAt > sim.roundLiveAt) contact = true;
        if (lastSwing.has(p.id) && lastSwing.get(p.id) !== p.lastSwing && !p.target && live > 0) {
          swings++;
          const slack = earliestEnemyArrivalSeconds(map, p, p.attacking) - live - (liveDrawTime(p.weapon) + LIVE_KNIFE.interval);
          assert.ok(slack > 0, `idle swing where an opponent could arrive first (seed ${seed}, slack ${slack.toFixed(2)})`);
        }
        lastSwing.set(p.id, p.lastSwing);
        if (contact || live <= 0 || i % 8) continue;
        samples++;
        if (p.equipped === 'knife') knife++;
        if (p.speed <= 0.6) continue;
        moving++;
        const ahead = liveRouteLookAhead(p, p.path ?? [], 12), focus = p.aimFocus;
        if (!ahead || !focus) continue;
        const gap = yawGap(Math.atan2(focus.point.x - p.x, focus.point.z - p.z), Math.atan2(ahead.x - p.x, ahead.z - p.z));
        if (gap > Math.PI / 4 && offOwnRoute(p, focus.point) > 1.2
          && earliestEnemyArrivalSeconds(map, focus.point, p.attacking) - live > 2) wasted++;
      }
    }
  }
  assert.ok(moving > 300, `enough running samples (${moving})`);
  assert.ok(wasted / moving < 0.05, `angle checks at unreachable spots ${wasted}/${moving}`);
  assert.ok(knife / samples > 0.15, `knife carried ${knife}/${samples}`);
  assert.ok(swings > 0, 'idle swings happen');
});
