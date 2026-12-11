// P3 steps 2–3: a CT's territory task is one scored option in the defense selector, priced from what the task is
// worth (its zone or expansion value) less how far contact risk exceeds the drive to push. No flat +1.15 and no
// hard `contactRisk > pushDrive` fall-back switch. Decisions are tested as directions over seeds and placements.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `tv-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
  Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 10, liveElapsed: 20, remaining: 95 });
  return sim;
}
/** How often the selector picks the territory task, over seeds x CTs, at a given contact-risk excess and task value. */
function territoryShare(risk, value) {
  let chosen = 0, cases = 0;
  for (const seed of [101, 202, 303, 404]) {
    const sim = makeSim(seed);
    const cts = sim.actors.filter(a => !a.attacking);
    for (const p of cts) {
      const home = sim.defenseHome(p);
      const zone = sim.mapZones[home === 'A' ? 'A_FORWARD' : 'B_FORWARD'];
      p.territoryTask = { actorId: p.id, zoneId: zone.id, role: 'info_creep', point: { ...zone.anchor }, watch: { ...zone.watch },
        until: sim.time + 20, creep: true, reason: 'Check the forward lane', value };
      p.tacticalChoice = undefined;
      const hold = sim.map.definition.sites[home];
      const position = sim.chooseDefensePosition(p, home, cts, hold, zone.anchor, 'Check the forward lane', undefined, undefined, risk);
      cases++;
      if (position?.key === 'assigned:territory') chosen++;
    }
  }
  return { chosen, cases };
}

test('1. more contact risk than drive makes the territory task less likely, never forbidden by a switch (direction)', () => {
  const calm = territoryShare(0, 1.2), hot = territoryShare(1.2, 1.2);
  assert.ok(calm.chosen > hot.chosen, `risk did not lower the task: calm ${calm.chosen}/${calm.cases}, hot ${hot.chosen}/${hot.cases}`);
  assert.ok(calm.chosen > 0, 'the task was never chosen, so the check proved nothing');
});

test('2. a more valuable task is chosen at least as often (direction)', () => {
  const low = territoryShare(0, .2), high = territoryShare(0, 1.8);
  assert.ok(high.chosen >= low.chosen, `value did not help: low ${low.chosen}, high ${high.chosen}`);
  assert.ok(high.chosen > low.chosen || high.chosen === high.cases, 'value made no difference anywhere');
});

test('3. no flat bonus, no hard fall-back switch and no unused fallback field remain (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const terr = readFileSync(new URL('./fps/fpsLiveTerritory.ts', import.meta.url), 'utf8');
  assert.ok(!/scores\.check\+1\.15/.test(src), 'the territory task still has a flat +1.15');
  assert.ok(!/contactRisk>pushDrive/.test(src), 'the hard fall-back switch is still present');
  assert.match(src, /territoryTask\.value/);
  assert.ok(!/^\s*fallback: FpsPoint;/m.test(terr) && !/Zone\.fallback|zone\.fallback/.test(terr), 'an unused fallback field remains in the territory module');
});

test('4. a paired trader is drawn to spots in trading range of the partner, not to an equal spot far from them (direction)', () => {
  let ring = 0, far = 0;
  for (const seed of [101, 202, 303, 404]) {
    const sim = makeSim(seed);
    const cts = sim.actors.filter(a => !a.attacking);
    for (const [k, p] of cts.entries()) {
      const partner = cts[(k + 1) % cts.length];
      const home = sim.defenseHome(p);
      const zone = sim.mapZones[home === 'A' ? 'A_FORWARD' : 'B_FORWARD'];
      Object.assign(partner, { x: zone.anchor.x, z: zone.anchor.z, level: zone.anchor.level });
      const floor = partner.level ?? 'street';
      const ringPts = sim.map.navNodes.filter(n => (n.level ?? 'street') === floor && Math.abs(Math.hypot(n.x - partner.x, n.z - partner.z) - 7.5) < 2)
        .slice(0, 3).map(n => ({ x: n.x, z: n.z, level: n.level }));
      const decoy = sim.map.navNodes.filter(n => (n.level ?? 'street') === floor && Math.hypot(n.x - partner.x, n.z - partner.z) > 24)
        .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (!ringPts.length || !decoy) continue;
      p.territoryTask = { actorId: p.id, zoneId: zone.id, role: 'pair_trade', point: { ...zone.anchor }, watch: { ...zone.watch },
        partnerId: partner.id, until: sim.time + 20, creep: false, reason: 'Trade the partner', value: 1.4 };
      p.tacticalChoice = undefined;
      const points = [...ringPts, { x: decoy.x, z: decoy.z, level: decoy.level }];
      const position = sim.chooseDefensePosition(p, home, cts, sim.map.definition.sites[home], points[0], 'Trade the partner', undefined, undefined, 0,
        { partnerId: partner.id, points: points.slice(1) });
      if (!position?.key.startsWith('assigned:territory')) continue;
      const d = Math.hypot(position.point.x - partner.x, position.point.z - partner.z);
      if (d < 12) ring++; else far++;
    }
  }
  assert.ok(ring + far > 0, 'no trade spot was ever chosen, so the check proved nothing');
  assert.ok(ring > far, `ring ${ring} vs far decoy ${far}`);
});

test('5. the fixed 2.8 m trade offset is gone; trade spots go through the selector (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/\(pdx\/pd\)\*2\.8/.test(src), 'the trader is still placed at a fixed offset');
  assert.match(src, /assigned:territory:trade:/);
  assert.match(src, /tradeFor:p\.tradeFor\?\?territoryTrade\?\.partnerId/);
});
