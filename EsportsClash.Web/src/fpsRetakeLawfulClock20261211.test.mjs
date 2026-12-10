// Wave 3 (P8.2 step 2): retake cohesion and the defuser's wait read the fuse the player perceives, never the
// engine's true clock; the wait is a continuous catch-up value, not a 4.5 s timer in a 5–22 m band. Also P18:
// a held choice replaced by a different one records why it ended.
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
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `rl-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 80, sniping: 80, entry: 80, utility: 80, positioning: 80, shotcalling: 80 } }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
}

/** A planted-A retake: a defuser, one rotating teammate and one attacker. Only `trueFuse` differs between twins. */
function retakeTwin(seed, trueFuse, perceived, rotatorOffset) {
  const sim = makeSim(seed);
  Object.assign(sim, { phase: 'live', time: 50, roundLiveAt: 10, liveElapsed: 40, remaining: 0 });
  sim.pendingBuys.clear();
  for (const a of sim.actors) Object.assign(a, { hp: 0, nextSense: Infinity, nextThink: Infinity });
  const site = sim.map.definition.sites.A;
  sim.bomb = { status: 'planted', x: site.x, z: site.z, level: site.level, remaining: trueFuse, site: 'A' };
  const defuser = sim.actors.find(a => !a.attacking);
  const rotator = sim.actors.find(a => !a.attacking && a !== defuser);
  const attacker = sim.actors.find(a => a.attacking);
  Object.assign(defuser, { hp: 100, kit: true, x: site.x + 11, z: site.z + 8 });
  Object.assign(rotator, { hp: 100, kit: false, x: site.x + rotatorOffset, z: site.z + 10 });
  Object.assign(attacker, { hp: 100, x: site.x - 4, z: site.z - 4 });
  for (const p of [defuser, rotator]) p.bombClockEstimate = { estimatedRemaining: perceived, updatedAt: sim.time, uncertaintyStd: 2,
    heardUrgentBeep: false, heardFinalBeep: false, sawBomb: false };
  sim.decide(defuser);
  return { intent: defuser.intent, goal: defuser.goal && { x: +defuser.goal.x.toFixed(3), z: +defuser.goal.z.toFixed(3) } };
}

test('1. twins that differ only in the true fuse make the same retake choice (lawfulness, 4 seeds x 2 spacings)', () => {
  for (const seed of [2030, 2031, 2032, 2033]) for (const offset of [18, 30]) {
    const a = retakeTwin(seed, 38, 30, offset);
    const b = retakeTwin(seed, 16, 30, offset);
    assert.deepEqual(a, b, `seed ${seed} offset ${offset}: the true fuse leaked into the choice`);
  }
});

test('2. no fixed wait timer or staging band remains; cohesion gets the perceived fuse (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/retakeWaitUntil/.test(src), 'the 4.5 s retake wait timer is still present');
  assert.ok(!/inStagingZone/.test(src), 'the 5–22 m staging band is still present');
  assert.match(src, /bomb:\{\.\.\.this\.bomb,site,remaining:this\.perceivedBombRemaining\(p\)\.remaining\}/);
});

test('3. every replaced held choice records an end reason in a seeded round (P18, 2 seeds)', () => {
  for (const seed of [101, 202]) {
    const sim = makeSim(seed);
    let prev = new Map(), replaced = 0, wasLive = false;
    for (let i = 0; i < 20000 && !(wasLive && sim.phase !== 'live'); i++) {
      sim.step(); sim.drainAudioCues?.();
      if (sim.phase !== 'live') { prev = new Map(); continue; }
      wasLive = true;
      for (const p of sim.actors) {
        const was = prev.get(p.id), now = p.tacticalChoice;
        if (was && now && (was.key !== now.key || was.phase !== now.phase)) {
          replaced++;
          assert.ok(p.commitmentEnd && p.commitmentEnd.at === sim.time,
            `seed ${seed} t=${sim.time.toFixed(2)}: ${p.id} ${was.phase}:${was.key} -> ${now.phase}:${now.key} without a reason`);
        }
        prev.set(p.id, now ? { key: now.key, phase: now.phase } : undefined);
      }
    }
    assert.ok(replaced > 0, `seed ${seed}: no held choice was ever replaced`);
  }
});
