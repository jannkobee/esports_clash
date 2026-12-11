// P13 (Wave 4): what an action gives up is priced inside the existing evaluators: the lane left unwatched, a grenade
// the team's plan still needs, and time against the lawful objective clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { selectBestUtilityCandidate } from './fps/fpsLiveSidePriorities.ts';
import { LIVE_RUN_SPEED } from './fps/fpsLiveMovement.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `oc-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
  Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 10, liveElapsed: 20, remaining: 95 });
  sim.pendingBuys.clear();
  return sim;
}

test('1. leaving a lane costs less when a teammate already watches it (direction, 3 seeds x site entries)', () => {
  let compared = 0, lower = 0;
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    const defenders = sim.actors.filter(a => !a.attacking);
    const [p, mate] = defenders;
    for (const site of ['A', 'B']) {
      const centre = sim.map.definition.sites[site];
      for (const watch of sim.generatedSitePoints(site).entries) {
        Object.assign(p, { x: centre.x, z: centre.z, level: centre.level, watchPoint: watch });
        if (!sim.map.sightline(p, watch)) continue;
        // The teammate stands far away facing elsewhere: the lane is the player's alone.
        const spawn = sim.map.definition.spawns.defenders;
        Object.assign(mate, { x: spawn.x, z: spawn.z, level: spawn.level, yaw: 0 });
        const alone = sim.responsibilityLoss(p, defenders);
        // Then the teammate stands beside the player, facing the lane.
        Object.assign(mate, { x: p.x + .6, z: p.z, level: p.level, yaw: Math.atan2(watch.x - p.x - .6, watch.z - p.z) });
        if (!sim.map.sightline(mate, watch)) continue;
        const covered = sim.responsibilityLoss(p, defenders);
        assert.ok(covered <= alone + 1e-9, `covered ${covered} > alone ${alone}`);
        if (alone > 0) { compared++; if (covered < alone) lower++; }
      }
    }
  }
  assert.ok(compared >= 2, `too few lanes under forecast pressure (${compared})`);
  assert.equal(lower, compared, 'a facing teammate with a clear line always lowers the loss');
});

test('2. the last smoke the plan needs is worth keeping; a spare one is not (direction)', () => {
  const sim = makeSim(404);
  const ts = sim.actors.filter(a => a.attacking);
  const p = ts[0];
  sim.informationOrders[p.team].utilityPlan = [{ kind: 'smoke', target: { x: 0, z: 0 }, purpose: 'execute_smoke', completed: false }];
  for (const a of ts) a.smoke = 0;
  p.smoke = 1;
  const needed = sim.utilityReserveValue(p, 'smoke');
  ts[1].smoke = 1;
  const spare = sim.utilityReserveValue(p, 'smoke');
  assert.ok(needed > 0 && spare === 0, `needed ${needed}, spare ${spare}`);
  sim.remaining = 6;
  assert.equal(sim.utilityReserveValue(p, 'flash'), 0, 'nothing pending of a kind means nothing to keep');
  // The selector charges the reserve: the same candidate is thrown when spare and kept when needed.
  for (const [charge, thrown] of [[needed, false], [0, true]]) {
    let ran = false;
    selectBestUtilityCandidate([{ id: 'spend', kind: 'smoke', score: .5 + needed / 2, execute: () => { ran = true; return 'thrown'; } }], .5, () => charge);
    assert.equal(ran, thrown);
  }
  let planRan = false;
  selectBestUtilityCandidate([{ id: 'plan', score: .6, execute: () => { planRan = true; return 'x'; } }], .5, () => 9);
  assert.ok(planRan, 'a candidate that serves the plan (no kind) is never charged');
});

test('3. a planted-bomb defender never scavenges when the detour leaves no time to defuse (strict, 3 seeds x 8 headings)', () => {
  let tried = 0;
  for (const seed of [101, 202, 303]) for (let h = 0; h < 8; h++) {
    const sim = makeSim(seed);
    for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity });
    const p = sim.actors.find(a => !a.attacking), enemy = sim.actors.find(a => a.attacking);
    const site = sim.map.definition.sites.A;
    sim.bomb = { status: 'planted', x: site.x, z: site.z, level: site.level, remaining: 30 };
    const heading = h * Math.PI / 4;
    Object.assign(p, { hp: 100, x: site.x + 2, z: site.z, level: site.level, weapon: 'usp_s', equipped: 'usp_s', ammo: 12, reserve: 24, kit: false,
      contact: undefined, retreatUntil: 0, utilityPreparation: undefined, smokeLineupGoal: undefined, holsteredPrimary: undefined });
    const far = sim.map.definition.spawns.attackers;
    Object.assign(enemy, { hp: 100, x: far.x, z: far.z, level: far.level });
    const spot = { x: p.x + Math.sin(heading) * 16, z: p.z + Math.cos(heading) * 16, level: p.level };
    if (!sim.map.sightline(p, spot) || !Number.isFinite(sim.map.pathLength(p, spot))) continue;
    // The defender believes 2 s more than the walk back and an unkitted defuse; the AWP is at least 16 m away.
    const back = sim.map.pathLength(spot, sim.bomb) / LIVE_RUN_SPEED;
    p.bombClockEstimate = { estimatedRemaining: back + 10 + 2, updatedAt: sim.time, uncertaintyStd: .5, heardUrgentBeep: false, heardFinalBeep: false, sawBomb: true };
    assert.ok(sim.objectiveLateness(p, spot) >= 1, 'fixture: the detour is at least a second late');
    sim.droppedWeapons = [{ id: 1, weapon: 'sniper', ammo: 5, reserve: 20, ...spot, at: 0 }];
    sim.decide(p);
    tried++;
    assert.ok(!/Scavenge dropped/.test(p.intent ?? ''), `seed ${seed} heading ${h}: scavenged with no time to defuse`);
  }
  assert.ok(tried >= 3, `too few clear lines (${tried})`);
});

test('4. lateness is zero with slack and grows second for second past it', () => {
  const sim = makeSim(505);
  const p = sim.actors.find(a => !a.attacking);
  const site = sim.map.definition.sites.B;
  sim.bomb = { status: 'planted', x: site.x, z: site.z, level: site.level, remaining: 30 };
  const spawn = sim.map.definition.spawns.defenders;
  Object.assign(p, { x: spawn.x, z: spawn.z, level: spawn.level, kit: true });
  const points = [...sim.generatedSitePoints('B').holds, ...sim.generatedSitePoints('B').entries];
  const via = points.find(e => Number.isFinite(sim.map.pathLength(p, e)) && Number.isFinite(sim.map.pathLength(e, sim.bomb)));
  assert.ok(via, 'fixture: a reachable point near B');
  const out = sim.map.pathLength(p, via) / LIVE_RUN_SPEED, back = sim.map.pathLength(via, sim.bomb) / LIVE_RUN_SPEED;
  const at = remaining => { p.bombClockEstimate = { estimatedRemaining: remaining, updatedAt: sim.time, uncertaintyStd: .5, heardUrgentBeep: false, heardFinalBeep: false, sawBomb: true }; return sim.objectiveLateness(p, via); };
  assert.equal(at(out + back + 5 + 3), 0);
  assert.ok(Math.abs(at(out + back + 5 - 2) - 2) < 1e-6);
  const t = sim.actors.find(a => a.attacking);
  assert.equal(sim.objectiveLateness(t, via), 0, 'planted attackers are not on a defuse clock');
});

test('5. the costs live inside the existing evaluators, once (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(/bias\.pressure-leaveCost/.test(src), 'pressure pays for the lane it leaves');
  assert.ok(/probePenalty=\(seen\.length\?1\.2:0\)\+\(plantedNow\?\.95:0\)\+leaveCost/.test(src), 'probe pays it in place of the anchor flat penalty');
  assert.ok(!/this\.duty\(p\)==='anchor'\?\.55/.test(src), 'the flat anchor probe penalty is gone');
  assert.ok(!/distance\(stock, this\.bomb\) < 18/.test(src), 'the post-plant stock gate is gone');
  const chooseDefense = src.slice(src.indexOf('private chooseDefensePosition'), src.indexOf('private chooseDefensePosition') + 20000);
  assert.ok(!/responsibilityLoss/.test(chooseDefense), 'the CT position chooser keeps siteProtection alone (no double count)');
});
