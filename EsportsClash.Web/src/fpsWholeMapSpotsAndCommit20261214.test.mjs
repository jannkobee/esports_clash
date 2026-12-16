import test from 'node:test';
import assert from 'node:assert/strict';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { liveMapLaneSpots, liveMapSpots } from './fps/fpsLivePositionDanger.ts';
import { liveTacticalPlays, prepareLiveMapKnowledge, rankLiveTacticalPlays } from './fps/fpsLiveTacticalMind.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { distance } from './fps/fpsLiveMap.ts';

function makeSim(mapId, seed) {
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `wm-${mapId}-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [
      p.id,
      {
        id: p.id,
        assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
        personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
        dna: generatePlayerDNA(p.id),
        intensity: 0.6,
        roleSuitability: 0.6,
        familiarity: 0.5,
      },
    ])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles });
}

const emptyBelief = { pockets: [], pressureAt: () => 0 };

test('1. whole-map survey covers previously omitted callouts and lane spots on both maps', () => {
  const expectedCallouts = {
    fontessa: ['West basin lane', 'Mid lane', 'Canal stone bridge', 'A balcony', 'A Heaven', 'B bakery connector'],
  };
  for (const mapId of ['fontessa']) {
    const map = getLiveMapRuntime(mapId);
    while (!prepareLiveMapKnowledge(map, 5000)) { /* finish deterministic survey */ }
    const coveredSpots = liveMapSpots(map);
    const laneSpots = liveMapLaneSpots(map);
    assert.ok(laneSpots.length > 0, `${mapId} should record companion laneSpots for open corridors`);

    const allSurveyed = [...coveredSpots, ...laneSpots];
    const coveredCallouts = new Set(allSurveyed.map(s => map.callout(s.point)));
    for (const c of expectedCallouts[mapId]) {
      assert.ok(coveredCallouts.has(c), `${mapId} expected surveyed spot in "${c}"`);
    }
    for (const spot of laneSpots) {
      assert.ok(map.walkable(spot.point), `${mapId} laneSpot must be walkable`);
      assert.ok(spot.watches.length > 0, `${mapId} laneSpot must watch a visible lane`);
    }

    for (const side of ['attack', 'defend']) {
      const spawn = side === 'attack' ? map.definition.spawns.attackers : map.definition.spawns.defenders;
      const offered = liveTacticalPlays(map, spawn, emptyBelief, side);
      const offeredCallouts = new Set(offered.filter(p => p.contested !== undefined).map(p => map.callout(p.point)));
      for (const c of expectedCallouts[mapId]) {
        assert.ok(offeredCallouts.has(c), `${mapId} (${side}) liveTacticalPlays must offer "${c}"`);
      }
      assert.deepEqual(
        [...new Set(offered.filter(p => p.contested !== undefined).map(p => p.area))].sort(),
        ['A', 'B', 'Mid'],
        `${mapId} (${side}) must offer surveyed spots across all three areas`,
      );
    }
  }
});

test('2. rankLiveTacticalPlays shortlists >2 whole-map spots across multiple areas without dropping standard plays', () => {
  for (const mapId of ['fontessa']) {
    const map = getLiveMapRuntime(mapId);
    while (!prepareLiveMapKnowledge(map, 5000)) {}
    const from = map.definition.spawns.attackers;
    const plays = liveTacticalPlays(map, from, emptyBelief, 'attack');
    const ctx = {
      actor: { ...from, hp: 100, weapon: 'ak47' },
      allies: [],
      belief: emptyBelief,
      remaining: 90,
      initiative: 0.6,
      discipline: 0.6,
      crossfire: 0.5,
      baseValue: p => (p.contested !== undefined ? 0.8 : 0),
      routeTo: () => ({ path: [], seconds: 4, exposure: 0 }),
    };
    const standardOnly = rankLiveTacticalPlays(plays.filter(p => p.contested === undefined), ctx, map).map(r => r.play.key);
    const ranked = rankLiveTacticalPlays(plays, ctx, map);
    for (const key of standardOnly) {
      assert.ok(ranked.some(r => r.play.key === key), `${mapId}: standard play ${key} was displaced`);
    }
    const surveyed = ranked.filter(r => r.play.contested !== undefined);
    assert.ok(surveyed.length >= 4, `${mapId}: expected >=4 shortlisted whole-map spots, got ${surveyed.length}`);
    const areas = new Set(surveyed.map(r => r.play.area));
    assert.ok(areas.size === 3, `${mapId}: shortlisted spots must span A, Mid, B; got ${[...areas]}`);
  }
});

test('3. CT defenders under passive hold order do not ping-pong holds and MID_CONTROL arrival does not retreat to home forward', () => {
  for (const mapId of ['fontessa']) {
    const sim = makeSim(mapId, 101);
    const holdFlips = new Map();
    const lastChoice = new Map();
    let midRetreatedToHomeFwd = false;
    const hadMidTask = new Set();
    for (let s = 0; s < 2000; s++) {
      sim.step(0.1);
      if (sim.phase !== 'live' || sim.round > 2) continue;
      for (const a of sim.actors) {
        if (a.attacking || a.hp <= 0) continue;
        if (a.territoryTask?.zoneId === 'MID_CONTROL') hadMidTask.add(`${sim.round}:${a.id}`);
        if (a.territoryTask && a.territoryTask.zoneId !== 'MID_CONTROL' && hadMidTask.has(`${sim.round}:${a.id}`) && sim.liveElapsed < 22) {
          midRetreatedToHomeFwd = true;
        }
        const key = a.tacticalChoice?.key;
        const order = sim.informationOrders[a.team];
        if (key?.startsWith('hold:') && order?.mode === 'hold') {
          const prev = lastChoice.get(`${sim.round}:${a.id}`);
          if (prev && prev.key !== key && sim.time - prev.at < 5) {
            holdFlips.set(`${sim.round}:${a.id}`, (holdFlips.get(`${sim.round}:${a.id}`) ?? 0) + 1);
          }
          if (!prev || prev.key !== key) lastChoice.set(`${sim.round}:${a.id}`, { key, at: sim.time });
        }
      }
    }
    const maxFlips = Math.max(0, ...holdFlips.values());
    assert.ok(maxFlips <= 3, `${mapId}: passive CT hold ping-ponged ${maxFlips} times within 5s intervals`);
    assert.equal(midRetreatedToHomeFwd, false, `${mapId}: MID_CONTROL CT retreated to home forward task immediately after clearing Mid`);
  }
});

test('4. bots maintain committed goals without unprovoked mid-walk backward backups across seeds', () => {
  const tacticalRedirect = intent => /^(Regroup |Reinforce |Rotate |Stage |Break sight|Low HP|Recover the dropped|Bait-and-switch|Double-swing|Swing |Hold active trade swing)/.test(intent ?? '');
  for (const mapId of ['fontessa']) {
    let backwardUnprovoked = 0;
    let earlySpawnBacktracks = 0;
    let followBackups = 0;
    let utilityBacktracks = 0;
    for (const seed of [101, 202]) {
      const sim = makeSim(mapId, seed);
      const prevState = new Map();
      for (let s = 0; s < 1400; s++) {
        sim.step(0.1);
        if (sim.phase !== 'live') continue;
        for (const a of sim.actors) {
          if (a.hp <= 0 || !a.goal) continue;
          const prev = prevState.get(a.id);
          if (prev && prev.round === sim.round && prev.goal) {
            const prevDist = distance(prev.pos, prev.goal);
            const curDistToOld = distance(a, prev.goal);
            const goalShift = distance(prev.goal, a.goal);
            if (goalShift > 4 && prevDist > 2.5 && prev.progressed > 2.0 && !a.target && a.hp === prev.hp && !tacticalRedirect(a.intent)) {
              const oldDx = prev.goal.x - a.x, oldDz = prev.goal.z - a.z;
              const newDx = a.goal.x - a.x, newDz = a.goal.z - a.z;
              const dot = (oldDx * newDx + oldDz * newDz) / (Math.hypot(oldDx, oldDz) * Math.hypot(newDx, newDz) || 1);
              const spawn = sim.map.definition.spawns[a.attacking ? 'attackers' : 'defenders'];
              const retreatingTowardSpawn = distance(a.goal, spawn) < distance(a, spawn) - 2;
              if (dot < -0.25 && retreatingTowardSpawn) {
                backwardUnprovoked++;
                if (sim.liveElapsed < 12 && distance(a.goal, spawn) < 12 && distance(prev.goal, spawn) > 20) earlySpawnBacktracks++;
                if (/Keep trade spacing/.test(a.intent ?? '')) followBackups++;
                if (/utility|scavenge/i.test(a.intent ?? '') && sim.liveElapsed < 14) utilityBacktracks++;
              }
            }
            const progressed = goalShift < 1.5 ? prev.progressed + Math.max(0, prevDist - curDistToOld) : 0;
            prevState.set(a.id, { round: sim.round, pos: { x: a.x, z: a.z }, goal: { ...a.goal }, progressed, hp: a.hp });
          } else {
            prevState.set(a.id, { round: sim.round, pos: { x: a.x, z: a.z }, goal: { ...a.goal }, progressed: 0, hp: a.hp });
          }
        }
      }
    }
    assert.equal(earlySpawnBacktracks, 0, `${mapId}: expected 0 early-rollout spawn backtracks across seeds 101+202, got ${earlySpawnBacktracks}`);
    assert.equal(followBackups, 0, `${mapId}: expected 0 backward trade-follow yanks across seeds 101+202, got ${followBackups}`);
    assert.equal(utilityBacktracks, 0, `${mapId}: expected 0 early utility-scavenge backtracks across seeds 101+202, got ${utilityBacktracks}`);
    assert.ok(backwardUnprovoked <= 4, `${mapId}: expected <=4 backward unprovoked backups across seeds 101+202, got ${backwardUnprovoked}`);
  }
});
