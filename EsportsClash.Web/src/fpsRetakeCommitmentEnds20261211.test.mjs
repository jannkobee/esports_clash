// P8.2 / P18: a changed post-plant call (retake or save, a new structure) ends every member's held choice with a
// recorded reason; the same call repeated does not. Rotation staging is picked by value, not roster index.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { assessLiveIntel } from './fps/fpsLiveIntel.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
function planted(seed, site) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `rc-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
  Object.assign(sim, { phase: 'live', time: 60, roundLiveAt: 10, liveElapsed: 50, remaining: 0 });
  const s = sim.map.definition.sites[site];
  sim.bomb = { status: 'planted', x: s.x, z: s.z, level: s.level, remaining: 30, site };
  const cts = sim.actors.filter(a => !a.attacking);
  const hold = () => cts.forEach((a, i) => { a.tacticalChoice = { phase: 'hold', until: sim.time + 5, key: `k${i}`, point: { x: a.x, z: a.z } }; a.commitmentEnd = undefined; });
  cts.forEach((a, i) => { const n = sim.map.navNodes[5 + i * 7]; Object.assign(a, { x: n.x, z: n.z, level: n.level }); });
  hold();
  const caller = sim.activeCaller(cts) ?? cts[0];
  const call = () => sim.reassessTacticalOpportunity(caller, cts, assessLiveIntel(caller.intel, sim.time, sim.map.intelArea));
  return { sim, cts, caller, call, hold };
}

test('1. a changed post-plant call ends caller choice at issue and teammate choices on comms delivery with reason "order" (3 seeds x 2 sites)', () => {
  for (const seed of [101, 202, 303]) for (const site of ['A', 'B']) {
    const { sim, cts, caller, call } = planted(seed, site);
    call();
    const order = sim.informationOrders[caller.team];
    assert.ok(order.opportunityId, `seed ${seed} ${site}: no post-plant call was made`);
    assert.ok(order.planId, `seed ${seed} ${site}: changed post-plant call must stamp a planId`);
    for (const a of cts) {
      if (a.id === caller.id || (order.readyAt ?? sim.time) <= sim.time + 1e-6) {
        assert.equal(a.tacticalChoice, undefined, `seed ${seed} ${site}: ${a.id} kept its held choice through a new call`);
        assert.equal(a.commitmentEnd?.reason, 'order', `seed ${seed} ${site}: ${a.id}'s choice ended without the order reason`);
      } else {
        assert.ok(a.tacticalChoice, `seed ${seed} ${site}: ${a.id} lost its commitment before readyAt comms arrived`);
      }
    }
    // ActorBrain Phase 4: each listener hears the call at their own heardAt, after readyAt.
    const delivered = Math.max(order.readyAt ?? sim.time,
      ...cts.map(a => order.coop?.participants[a.id]?.heardAt ?? order.readyAt ?? sim.time));
    if (delivered > sim.time) {
      sim.time = delivered;
      for (const a of cts) sim.syncHeardTeamPlan(a);
    }
    for (const a of cts) {
      assert.equal(a.tacticalChoice, undefined, `seed ${seed} ${site}: ${a.id} kept its held choice after comms delivery`);
      assert.equal(a.commitmentEnd?.reason, 'order', `seed ${seed} ${site}: ${a.id}'s choice ended without the order reason after delivery`);
    }
  }
});

test('2. the same call repeated leaves held choices alone (only a change ends them; 3 seeds x 2 sites)', () => {
  let repeats = 0;
  for (const seed of [101, 202, 303]) for (const site of ['A', 'B']) {
    const { sim, cts, caller, call, hold } = planted(seed, site);
    call();
    const first = sim.informationOrders[caller.team].opportunityId;
    hold();
    sim.time += .1;
    call();
    if (sim.informationOrders[caller.team].opportunityId !== first) continue;
    repeats++;
    for (const a of cts) assert.ok(a.tacticalChoice, `seed ${seed} ${site}: an unchanged call ended ${a.id}'s choice`);
  }
  assert.ok(repeats > 0, 'the call changed every time, so the check proved nothing');
});

test('3. rotation staging is picked by value, not by roster index (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/responders\.indexOf\(p\.id\)%/.test(src), 'rotation staging still rotates by responder index');
  assert.match(src, /goal=this\.rankGeneratedSpots\(p,tactical\[order\.site\]\.retakeStaging\)\[0\]/);
  const planted = src.match(/if\(planted\)\{[\s\S]*?\n    \}\r?\n/)[0];
  assert.match(planted, /endTacticalChoice\(ally,'order'\)/);
});
