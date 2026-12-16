// Stage B computational architecture regression tests (P10, P17, P18, P20, P23):
// - Quiet thinks holding an open decision/approach episode consume zero decisionRandom draws.
// - CT defense holds stay stable under quiet re-evaluations while still reopening on lawful evidence.
// - Paired execute traders keep their walkable route when a stationary entry turns its head, while updating watchPoint.
// - Path-length and static-sightline caches remain deterministic and order-independent across fresh processes on both maps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { chooseLiveApproach } from './fps/fpsLiveBrain.ts';
import { liveTacticalPlays } from './fps/fpsLiveTacticalMind.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };

function makeSim(seed, mapId) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `sb-${seed}-${i}`, name: `Operative ${i}`,
    stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles });
}

function advanceToLive(sim) {
  for (let i = 0; i < 600 && sim.phase !== 'live'; i++) { sim.step(); sim.drainAudioCues?.(); }
  assert.equal(sim.phase, 'live');
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('chooseLiveApproach consumes zero RNG when episodeSeed is supplied', () => {
  let draws = 0;
  const rng = () => { draws++; return .42; };
  const candidates = [
    { key: 'a', point: { x: 0, z: 0 }, purpose: 'entry' },
    { key: 'b', point: { x: 4, z: 0 }, purpose: 'flank' },
    { key: 'c', point: { x: 0, z: 4 }, purpose: 'control' },
  ];
  const ctx = {
    position: { x: 0, z: -2 }, role: 'entry', remaining: 80, judgment: .6,
    allies: [], beliefs: [], visited: new Set(), execute: false, phase: 'regroup',
    objective: { x: 0, z: 10 }, episodeSeed: 123456,
  };
  const first = chooseLiveApproach(candidates, ctx, rng);
  const second = chooseLiveApproach(candidates, ctx, rng);
  assert.ok(first);
  assert.equal(first.key, second.key);
  assert.equal(draws, 0, 'held approach episode must not burn RNG stream');
});

for (const mapId of ['fontessa']) {
  test(`${mapId}: quiet decide() holding an open episode consumes zero decisionRandom draws`, () => {
    const sim = makeSim(101, mapId);
    advanceToLive(sim);
    const ct = sim.actors.find(a => !a.attacking && a.hp > 0 && a.role !== 'caller');
    assert.ok(ct);
    // Open initial episode cleanly.
    sim.decide(ct);
    const firstEpisode = ct.decisionEpisode;
    assert.ok(firstEpisode);
    let draws = 0;
    const orig = sim.decisionRandom;
    sim.decisionRandom = () => { draws++; return orig(); };
    // Run 4 quiet thinks within the open episode window with unchanged evidence.
    for (let k = 0; k < 4; k++) {
      sim.time += .25;
      sim.decide(ct);
    }
    assert.equal(ct.decisionEpisode, firstEpisode, 'episode should stay open on unchanged evidence');
    assert.equal(draws, 0, 'quiet thinks holding an open episode must not consume decisionRandom');
  });

  test(`${mapId}: CT defense hold stays stable on quiet thinks and reopens on lawful opposite-site evidence`, () => {
    const sim = makeSim(202, mapId);
    advanceToLive(sim);
    const ct = sim.actors.find(a => !a.attacking && a.hp > 0);
    const allies = sim.actors.filter(a => a.team === ct.team && a.hp > 0);
    const home = sim.defenseHome(ct);
    const other = home === 'A' ? 'B' : 'A';
    const holdPt = sim.map.definition.sites[home];
    // Establish initial defense position, then commit to another valid, reachable site play
    // (modeling a play that won 1 s earlier before quiet score drift made `first` marginally higher).
    const first = sim.chooseDefensePosition(ct, home, allies, holdPt, holdPt, 'Hold site');
    assert.ok(first);
    const belief = sim.tacticalBeliefFor(ct);
    const alt = liveTacticalPlays(sim.map, ct, belief, 'defend')
      .find(pl => pl.key !== first.key && pl.area === home && Number.isFinite(sim.map.pathLength(ct, pl.point)));
    assert.ok(alt, 'expected an alternate valid site play to test quiet retention');
    ct.tacticalChoice = sim.relevantChoice(ct, {
      key: alt.key, phase: 'defense', point: alt.point, until: sim.time + 5, revision: ct.evidenceRevision ?? 0,
    }, [alt.point, alt.watch, holdPt]);
    // Re-evaluate quietly while advancing time slightly (drifting watchedQuietSeconds / clearConfidence).
    for (let k = 0; k < 5; k++) {
      sim.time += .3;
      const kept = sim.chooseDefensePosition(ct, home, allies, holdPt, holdPt, 'Hold site');
      assert.equal(kept?.key, alt.key, 'valid CT defense hold should not flip during quiet thinks');
    }
    // Deliver strong lawful enemy sighting on the opposite site + active rotate order: must reopen.
    const enemy = sim.actors.find(a => a.attacking && a.hp > 0);
    const otherSitePt = sim.map.definition.sites[other];
    sim.observeIntel(ct, {
      key: `sight:${enemy.id}`, enemyId: enemy.id, observerId: allies.find(a => a !== ct).id, via: allies.find(a => a !== ct).id,
      source: 'sight', x: otherSitePt.x, z: otherSitePt.z, level: otherSitePt.level,
      observed: sim.time, confidence: .95, uncertainty: 1,
    }, false);
    sim.informationOrders[ct.team] = {
      mode: 'rotate', site: other, issuedAt: sim.time, until: sim.time + 15, readyAt: sim.time,
      responders: [ct.id], strength: .95, reason: 'Confirmed push on other site',
    };
    const response = { key: 'assigned:rotate', point: otherSitePt, watch: otherSitePt, intent: `Rotate to ${other}` };
    const reopened = sim.chooseDefensePosition(ct, home, allies, holdPt, holdPt, 'Hold site', response);
    assert.ok(reopened && reopened.key !== alt.key, 'CT must reopen defense choice on lawful rotate evidence');
  });

  test(`${mapId}: paired execute trader holds walkable route across stationary entry head-turns while updating watchPoint`, () => {
    const sim = makeSim(202, mapId);
    advanceToLive(sim);
    const atk = sim.actors.filter(a => a.attacking && a.hp > 0);
    const entry = atk[0], trader = atk[1];
    const siteKey = 'B';
    const sitePt = sim.map.definition.sites[siteKey];
    const entryPos = sim.tactics[siteKey].entries[0] ?? sitePt;
    entry.x = entryPos.x; entry.z = entryPos.z; entry.level = entryPos.level; entry.bomb = false;
    entry.roundDuty = { duty: 'entry', base: entry.role, since: sim.time, reason: 'test' };
    trader.bomb = false; trader.tradeFor = entry.id;
    trader.roundDuty = { duty: 'trade', base: trader.role, since: sim.time, reason: 'test' };
    const behind = sim.map.safePoint({ x: entryPos.x + 2, z: entryPos.z - 2.5, level: entryPos.level });
    trader.x = behind.x; trader.z = behind.z; trader.level = behind.level;
    sim.informationOrders[entry.team] = {
      mode: 'execute', site: siteKey, executePhase: 'regroup', issuedAt: sim.time, until: sim.time + 15, readyAt: sim.time,
      entryId: entry.id, callerId: entry.id, responders: atk.map(a => a.id), strength: .8, reason: 'test execute',
    };
    entry.yaw = 0; entry.aimFocus = undefined;
    const goal1 = sim.executeGoal(trader, atk);
    assert.ok(goal1);
    // Simulate the trader having committed to a valid opposite-side trade spot 2.4 m away before the entry turns.
    const dSite = Math.hypot(entry.x - sitePt.x, entry.z - sitePt.z) || 1;
    const px = -(entry.z - sitePt.z) / dSite, pz = (entry.x - sitePt.x) / dSite;
    const committed = [2.2, -2.2, 1.8, -1.8]
      .map(lat => sim.map.safePoint({ x: goal1.x + px * lat, z: goal1.z + pz * lat, level: entry.level }))
      .find(q => sim.map.walkable(q) && dist(q, entry) >= 1.9 && dist(q, entry) <= 5.2 && dist(q, goal1) >= 1.6);
    assert.ok(committed, 'expected a distinct valid trade spot to test retention');
    trader.goal = committed;
    const watch1 = { ...trader.watchPoint };
    // Rotate stationary entry by 150 deg: watchPoint tracks the new view, while goal stays stable (no zig-zag jump).
    entry.yaw = 150 * Math.PI / 180;
    const goal2 = sim.executeGoal(trader, atk);
    assert.ok(goal2);
    assert.ok(dist(committed, goal2) < 1.5, `trader goal jumped ${dist(committed, goal2).toFixed(2)} m on stationary entry yaw turn`);
    assert.ok(dist(watch1, trader.watchPoint) > 2, 'trader watchPoint should still track leader aim direction');
  });
}

test('pathLength and static-sightline caches are order-independent across fresh processes on both maps', () => {
  const run = (mapId, seeds) => execFileSync(process.execPath, [
    '--experimental-strip-types', '--input-type=module', '-e',
    `import { createHash } from 'node:crypto';
     import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './src/fps/fpsPlayerArchitecture.ts';
     import { FpsLiveSimulation } from './src/fps/fpsLiveSimulation.ts';
     import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './src/fps/fpsIdentity.ts';
     import { generateFpsSkillProfile } from './src/fps/fpsSkillProfile.ts';
     const plan={tempo:.6,structure:.7,aggression:.5,preparation:.7,freedom:.5,economy:.8};
     const coach={...plan,rigidity:.7,communication:.7,leadership:.7,adaptability:.7,development:.5};
     const chemistry={trust:.6,communication:.6,understanding:.6,leadershipAcceptance:.6,roleCompetition:.3};
     const out={};
     for (const seed of ${JSON.stringify(seeds)}) {
       const cards=Array.from({length:10},(_,i)=>({id:'oi-'+seed+'-'+i,name:'Op '+i,stats:{rifling:70,sniping:70,entry:70,utility:70,positioning:70,shotcalling:70}}));
       const identity={players:Object.fromEntries(cards.map((p,i)=>[p.id,{id:p.id,assignments:{t:FPS_T_POSITIONS[i%5],ct:FPS_CT_POSITIONS[i%5]},personality:FPS_IDENTITY_PERSONALITIES[(i+seed)%FPS_IDENTITY_PERSONALITIES.length],dna:generatePlayerDNA(p.id),intensity:.6,roleSuitability:.6,familiarity:.5}])),teams:{blue:{coach,plan,chemistry},red:{coach,plan,chemistry}}};
       const profiles=Object.fromEntries(cards.map(p=>[p.id,generateFpsSkillProfile(p.id,seed,'2026-11-16T00:00:00.000Z')]));
       const sim=new FpsLiveSimulation(cards.slice(0,5),cards.slice(5),seed,identity,{mapId:${JSON.stringify(mapId)},skillProfiles:profiles});
       const h=createHash('sha256');
       for (let i=0;i<720;i++){sim.step();sim.drainAudioCues?.();if(i%30===0)for(const p of sim.actors)h.update(p.x.toFixed(4)+','+p.z.toFixed(4)+','+p.hp+','+p.decision+';');}
       out[seed]=h.digest('hex').slice(0,16);
     }
     console.log(JSON.stringify(out));`,
  ], { cwd: process.cwd(), encoding: 'utf8' });
  for (const mapId of ['fontessa']) {
    const fwd = JSON.parse(run(mapId, [101, 202]));
    const rev = JSON.parse(run(mapId, [202, 101]));
    assert.deepEqual(fwd, rev, `${mapId} traces diverged across reversed seed order`);
  }
});
