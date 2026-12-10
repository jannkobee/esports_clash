// Wave 0B increment 2 (docs/fps-ai-audit-wave0a-progress-20261210.md, P19/P22): evidence deduplication,
// wakes and decision ownership. Engine tests compare twin simulations from one seed, so the only difference
// between the arms is the evidence under test; no single bot choice is pinned.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from './fps/fpsSkillProfile.ts';
import { rememberLiveIntel, emptyLiveIntel } from './fps/fpsLiveIntel.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `ev-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa', skillProfiles: profiles });
}
const toLive = (sim, seconds) => { for (let i = 0; i < 20000 && !(sim.phase === 'live' && sim.liveElapsed >= seconds); i++) { sim.step(); sim.drainAudioCues?.(); } };

test('1. memory reports whether a contact changed it: duplicates and older reports do not', () => {
  const memory = emptyLiveIntel();
  const c = { x: 1, z: 2, key: 'enemy-x', enemyId: 'x', observerId: 'a', source: 'sight', observed: 10, confidence: .8, uncertainty: .5 };
  assert.equal(rememberLiveIntel(memory, c, 10.2), true);
  assert.equal(rememberLiveIntel(memory, { ...c, via: 'b' }, 10.4), false, 'same observation relayed again');
  assert.equal(rememberLiveIntel(memory, { ...c, observed: 9 }, 10.4), false, 'older observation');
  assert.equal(rememberLiveIntel(memory, { ...c, observed: 10.3 }, 10.4), true, 'newer observation');
});

/** Twin sims at the same live moment; every attacker's next think is pushed out so only the report can wake it. */
function twinsWithReport(seed, duplicate) {
  const arms = [makeSim(seed), makeSim(seed)];
  for (const sim of arms) toLive(sim, 4);
  const pick = sim => {
    const team = sim.attackTeam;
    const source = sim.actors.find(a => a.team === team && a.hp > 0);
    const enemy = sim.actors.find(a => a.team !== team && a.hp > 0);
    return { team, source, enemy };
  };
  const report = (sim, observed) => {
    const { team, source, enemy } = pick(sim);
    sim.reports.push({ team, source: source.id, at: sim.time, contact: { x: enemy.x, z: enemy.z, level: enemy.level, key: `enemy-${enemy.id}`, enemyId: enemy.id, observerId: source.id, source: 'sight', observed, confidence: .9, uncertainty: .4 } });
  };
  // Both arms receive the first report identically.
  const firstObserved = arms[0].time - .3;
  for (const sim of arms) { report(sim, firstObserved); sim.step(); sim.drainAudioCues?.(); }
  const before = arms.map(sim => sim.time);
  assert.equal(before[0], before[1]);
  const listeners = sim => sim.actors.filter(a => a.team === sim.attackTeam && a.hp > 0 && a.id !== pick(sim).source.id);
  for (const sim of arms) for (const a of listeners(sim)) a.nextThink = sim.time + 5;
  // Only arm 0 receives the second report.
  report(arms[0], duplicate ? firstObserved : arms[0].time);
  for (const sim of arms) { sim.step(); sim.drainAudioCues?.(); }
  return arms.map(sim => listeners(sim).map(a => ({ id: a.id, woken: a.nextThink < sim.time + 1, delivered: a.deliveredIntel ?? 0 })));
}

test('2. a repeated report neither counts as new evidence nor wakes teammates; a newer one does both', () => {
  for (const seed of [101, 202, 303]) {
    // Duplicate: the second report carries the same observation time as the first.
    const [dup, control] = twinsWithReport(seed, true);
    assert.ok(control.length > 0, `seed ${seed}: no listeners`);
    assert.deepEqual(dup.map(a => a.woken), control.map(a => a.woken), `seed ${seed}: a repeated report woke teammates`);
    assert.deepEqual(dup.map(a => a.delivered), control.map(a => a.delivered), `seed ${seed}: a repeated report counted as new evidence`);
    // Newer: the second report was observed after the first.
    const [fresh, control2] = twinsWithReport(seed, false);
    assert.ok(fresh.every(a => a.woken), `seed ${seed}: a newer report did not wake every listening teammate`);
    assert.ok(fresh.every((a, i) => a.delivered === control2[i].delivered + 1), `seed ${seed}: a newer report was not counted once per teammate`);
  }
});

test('3. the carrier\'s death wakes the carrier\'s team at once and only opponents who can see the body', () => {
  let checkedHidden = 0;
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    toLive(sim, 4);
    const victim = sim.actors.find(a => a.bomb && a.hp > 0);
    assert.ok(victim, `seed ${seed}: no carrier`);
    const killer = sim.actors.find(a => a.team !== victim.team && a.hp > 0);
    const sees = new Map(sim.actors.map(a => [a.id, sim.visible(a, victim)]));
    for (const a of sim.actors) { a.nextThink = sim.time + 5; sim.refreshEvidenceRevision(a); }
    const revisions = new Map(sim.actors.map(a => [a.id, a.evidenceRevision]));
    sim.damage(killer, victim, 1000, false, killer.equipped);
    // A defender who saw nothing has no new evidence: the drop is not public before the plant.
    for (const a of sim.actors) if (a.team !== victim.team && a !== killer && !sees.get(a.id)) {
      sim.refreshEvidenceRevision(a);
      assert.equal(a.evidenceRevision, revisions.get(a.id), `seed ${seed}: ${a.id}'s evidence revision moved on an unseen drop`);
    }
    assert.ok(victim.hp <= 0 && sim.bomb.status === 'dropped', `seed ${seed}: the carrier did not die and drop the device`);
    for (const a of sim.actors) {
      const woken = a.nextThink === sim.time;
      if (a.team === victim.team) assert.ok(woken, `seed ${seed}: ${a.id} on the carrier's team was not woken by the drop`);
      else if (a !== killer && !sees.get(a.id)) { checkedHidden++; assert.ok(!woken, `seed ${seed}: ${a.id} could not see the body but woke at the carrier's death`); }
    }
  }
  assert.ok(checkedHidden > 0, 'no opponent was out of sight of the body; the test checked nothing');
});

test('4. entering a fight wakes no teammate who cannot see the player who turned to fight', () => {
  let entries = 0;
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    const perceive = sim.perceive;
    sim.perceive = function (p) {
      const prevTarget = p.target;
      const before = new Map(sim.actors.map(a => [a.id, a.nextThink]));
      const result = perceive.call(this, p);
      if (sim.phase === 'live' && !prevTarget && p.target) {
        entries++;
        for (const ally of sim.actors) {
          if (ally === p || ally.team !== p.team || ally.hp <= 0) continue;
          const wokenNow = before.get(ally.id) > sim.time && ally.nextThink === sim.time;
          if (wokenNow) assert.ok(sim.visible(ally, p), `seed ${seed}: ${ally.id} woke when ${p.id} entered a fight without seeing ${p.id}`);
        }
      }
      return result;
    };
    for (let i = 0; i < 20000 && !(sim.phase === 'live' && sim.liveElapsed >= 45); i++) { sim.step(); sim.drainAudioCues?.(); }
  }
  assert.ok(entries >= 5, `only ${entries} fight entries; the test checked too little`);
});

test('5. during live play only the player\'s own decide() writes the tactical label', () => {
  let writes = 0;
  for (const seed of [101, 202]) {
    const sim = makeSim(seed);
    const deciding = new Set();
    for (const p of sim.actors) {
      let value = p.decision;
      Object.defineProperty(p, 'decision', { configurable: true, enumerable: true, get: () => value, set(v) {
        if (sim.phase === 'live' && !deciding.has(p.id)) assert.fail(`seed ${seed}: ${p.id}.decision set to ${v} outside its decide()\n${new Error().stack.split('\n').slice(2, 4).join('\n')}`);
        writes++; value = v;
      } });
    }
    const decide = sim.decide;
    sim.decide = function (p) { deciding.add(p.id); try { return decide.call(this, p); } finally { deciding.delete(p.id); } };
    for (let i = 0; i < 40000 && sim.round < 3; i++) { sim.step(); sim.drainAudioCues?.(); }
  }
  assert.ok(writes > 100, `only ${writes} label writes observed`);
});

test('6. a teammate\'s pressure call makes pressure more likely at the next think', () => {
  let withCall = 0, without = 0, samples = 0;
  for (const seed of [101, 202, 303, 404]) {
    for (const at of [6, 14, 22]) {
      const arms = [makeSim(seed), makeSim(seed)];
      for (const sim of arms) toLive(sim, at);
      const ids = arms[0].actors.filter(a => a.hp > 0 && !a.target).map(a => a.id);
      for (const id of ids) {
        const [a, b] = arms.map(sim => sim.actors.find(x => x.id === id));
        a.teamRequest = { action: 'pressure', at: arms[0].time };
        arms[0].decide(a); arms[1].decide(b);
        samples++; if (a.decision === 'pressure') withCall++; if (b.decision === 'pressure') without++;
      }
    }
  }
  assert.ok(samples >= 60, `only ${samples} samples`);
  console.log(`pressure with a call ${withCall}/${samples} vs without ${without}/${samples}`);
  assert.ok(withCall > without, `pressure with a call ${withCall}/${samples} vs without ${without}/${samples}`);
});

// Wave 0B increment 4: the probe found two writers test 5's runs never reached (a heard defuse, a fake defuse).
test('7. no method but decide() and the round reset assigns the tactical label (any quoting or spacing)', async () => {
  const { readFileSync } = await import('node:fs');
  const lines = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8').split('\n');
  const writers = [];
  let method = '?';
  for (const [i, line] of lines.entries()) {
    const head = line.match(/^ {2}(?:(?:private|public|protected|static|async) )*(\w+) ?\(/);
    if (head) method = head[1];
    if (/\.decision\s*=(?!=)/.test(line) && !['decide', 'startRound'].includes(method)) writers.push(`${method}:${i + 1}`);
  }
  assert.deepEqual(writers, [], `the tactical label is written outside decide(): ${writers.join(', ')}`);
});

test('8. a heard defuse asks the attacker to pressure through a request, and leaves the label to decide()', () => {
  for (const seed of [101, 202]) {
    const sim = makeSim(seed);
    toLive(sim, 20);
    const t = sim.actors.find(a => a.attacking && a.hp > 0), ct = sim.actors.find(a => !a.attacking && a.hp > 0);
    for (const a of sim.actors) if (a.attacking && a !== t) a.hp = 0;    // alone: no team to wait for
    t.he = 0; t.incendiary = 0;                                          // nothing to deny the defuse with
    Object.assign(sim.bomb, { status: 'planted', x: t.x, z: t.z, level: t.level, remaining: 30 });
    Object.assign(ct, { x: t.x + 1, z: t.z, level: t.level });
    const before = t.decision;
    t.teamRequest = undefined;
    sim.announceDefuseStart(ct);
    assert.equal(t.decision, before, `seed ${seed}: the defuse announcement wrote the label`);
    assert.equal(t.teamRequest?.action, 'pressure', `seed ${seed}: no pressure request after a heard defuse`);
    assert.equal(t.nextThink, sim.time, `seed ${seed}: the attacker was not woken`);
  }
});
