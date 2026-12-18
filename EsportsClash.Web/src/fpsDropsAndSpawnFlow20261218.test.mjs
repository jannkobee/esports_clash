// 2026-12-18 (owner): utility gifts that went back and forth, a deliberate bomb drop for a teammate, and T-spawn
// circling (regroup arrival kept per call, lurk retention and reasons).
import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

function live(seed = 42) {
  const f = fixture(seed, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), seed, f.identity, { skillProfiles: f.profiles });
  Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 40, roundLiveAt: 20 });
  sim.isInCoverForDrop = () => true;
  sim.duelCommitted = () => false;
  sim.inImmediateFight = () => false;
  sim.activeFireAt = () => undefined;
  sim.grenadeSightline = () => true;
  return sim;
}
const calm = { reload: 0, weaponReady: 0, channel: 0, lastDropAt: -100, handoff: undefined, utilityPreparation: undefined, damageAt: -100, lastShot: -100 };
/** Step a handoff to its release, then let each reserved item reach its recipient through the real pickup record. */
function completeHandoff(sim, donor) {
  for (let i = 0; i < 200 && donor.handoff; i++) { sim.time += 0.05; donor.weaponReady = 0; sim.stepHandoff(donor, 0.05); }
  for (const w of [...sim.droppedUtility]) {
    const r = sim.actors.find(a => a.id === w.reservedFor);
    if (!r) continue;
    r[w.kind]++;
    sim.noteReceivedUtility(r, w);
    sim.droppedUtility.splice(sim.droppedUtility.indexOf(w), 1);
  }
}
function retake(sim, clock = 30, alive = 2) {
  const cts = sim.actors.filter(a => !a.attacking), ts = sim.actors.filter(a => a.attacking);
  cts.slice(alive).forEach(a => { a.hp = 0; });
  ts.slice(2).forEach(a => { a.hp = 0; });
  const site = sim.map.definition.sites.A;
  sim.bomb = { ...sim.bomb, status: 'planted', x: site.x, z: site.z, level: site.level, site: 'A', remaining: clock };
  sim.perceivedBombRemaining = () => ({ remaining: clock });
  for (const c of cts) Object.assign(c, { smoke: 0, flash: 0, incendiary: 0, he: 0, kit: true }, calm);
  const place = (a, d) => { const p = sim.map.safePoint({ x: site.x, z: site.z - d, level: site.level }); Object.assign(a, { x: p.x, z: p.z, level: p.level }); };
  return { c1: cts[0], c2: cts[1], c3: cts[2], place };
}

test('a 2v2 retake smoke is handed over at most once and never handed back, whoever walks in front', () => {
  for (const seed of [42, 7, 99]) {
    const sim = live(seed);
    const { c1, c2, place } = retake(sim);
    c1.smoke = 1;
    let gifts = 0;
    for (let step = 0; step < 6; step++) {
      place(c1, step % 2 ? 7 : 9);
      place(c2, step % 2 ? 8.5 : 7.5);
      sim.time += 5;
      sim.stepLiveDrops();
      const donor = [c1, c2].find(a => a.handoff);
      if (donor) { gifts++; completeHandoff(sim, donor); }
    }
    assert.ok(gifts <= 1, `seed ${seed}: the smoke went back and forth (${gifts} handoffs)`);
    assert.equal(c1.smoke + c2.smoke, 1, 'the smoke is kept, not lost');
  }
});

test('a retake smoke goes only to the defuser, and only while the clock leaves time to use it', () => {
  const sim = live(42);
  const { c1, c2, place } = retake(sim, 30);
  place(c1, 9); place(c2, 4);
  sim.designatedDefuser = () => ({ id: c1.id, seconds: 5 });
  c1.smoke = 1;
  sim.time += 5;
  sim.stepLiveDrops();
  assert.equal(c1.handoff, undefined, 'the defuser keeps its own smoke even when another player is closer');

  const short = live(42);
  const s = retake(short, 4);
  s.place(s.c1, 9); s.place(s.c2, 4);
  short.designatedDefuser = () => ({ id: s.c2.id, seconds: 5 });
  s.c1.smoke = 1;
  short.time += 5;
  short.stepLiveDrops();
  assert.equal(s.c1.handoff, undefined, 'no smoke is handed over when the defuser could not throw it in time');

  const ok = live(42);
  const o = retake(ok, 30);
  o.place(o.c1, 9); o.place(o.c2, 4);
  ok.designatedDefuser = () => ({ id: o.c2.id, seconds: 5 });
  o.c1.smoke = 1;
  ok.time += 5;
  ok.stepLiveDrops();
  assert.ok(o.c1.handoff, 'with time on the clock the defuser is handed the smoke');
});

test('a gift never goes straight back to the player who gave it', () => {
  const sim = live(42);
  const { c1, c2, place } = retake(sim, 30);
  place(c1, 8); place(c2, 7);
  // Low health would otherwise send c2's flash to the healthy c1, who handed it over.
  c2.hp = 30; c1.hp = 100; c2.flash = 1;
  sim.noteReceivedUtility(c2, { kind: 'flash', droppedBy: c1.id });
  sim.time += 5;
  sim.stepLiveDrops();
  assert.notEqual(c2.handoff?.recipientId, c1.id);
});

test('a player who was handed a grenade keeps it for the reason it was given', () => {
  const sim = live(42);
  const { c1, c2, c3, place } = retake(sim, 30, 3);
  place(c1, 12); place(c2, 8); place(c3, 4);
  sim.designatedDefuser = () => ({ id: c3.id, seconds: 5 });
  c2.smoke = 1;
  sim.noteReceivedUtility(c2, { kind: 'smoke', droppedBy: c1.id });
  sim.time += 5;
  sim.stepLiveDrops();
  assert.equal(c2.handoff, undefined, 'the gift is not passed on to the defuser');
});

test('a grenade the donor\'s own team task needs stays with the donor', () => {
  const sim = live(42);
  const { c1, c2, place } = retake(sim, 30);
  place(c1, 9); place(c2, 4);
  sim.designatedDefuser = () => ({ id: c2.id, seconds: 5 });
  c1.smoke = 1;
  sim.ownsLiveUtilityTask = (p, kind) => p === c1 && kind === 'smoke';
  sim.time += 5;
  sim.stepLiveDrops();
  assert.equal(c1.handoff, undefined);
});

function attackers(sim) {
  const ts = sim.actors.filter(a => a.attacking);
  const spawn = sim.map.definition.spawns.attackers;
  ts.forEach((a, i) => {
    const p = sim.map.safePoint({ x: spawn.x + i * 1.2, z: spawn.z, level: spawn.level });
    Object.assign(a, { x: p.x, z: p.z, level: p.level, hp: 100, bomb: false }, calm);
  });
  sim.bomb = { ...sim.bomb, status: 'carried' };
  return ts;
}

test('before the plant a carrier whose job pulls them away drops the device for a teammate who suits carrying it', () => {
  const sim = live(42);
  const ts = attackers(sim);
  const [carrier, trader, , third] = ts;
  carrier.bomb = true;
  const duties = { [carrier.id]: 'lurker', [trader.id]: 'trade' };
  sim.duty = p => duties[p.id] ?? 'entry';
  sim.stepLiveDrops();
  assert.ok(carrier.handoff, 'a lurking carrier passes the device');
  assert.equal(carrier.handoff.recipientId, trader.id);
  for (let i = 0; i < 200 && carrier.handoff; i++) { sim.time += 0.05; carrier.weaponReady = 0; sim.stepHandoff(carrier, 0.05); }
  assert.equal(carrier.bomb, false);
  assert.equal(sim.bomb.status, 'dropped');
  assert.equal(sim.bomb.reservedFor, trader.id);

  // Reserved for the teammate: someone else standing on it leaves it.
  Object.assign(third, { x: sim.bomb.x, z: sim.bomb.z, level: sim.bomb.level, jumpY: sim.map.terrain.groundHeight(sim.bomb) });
  sim.objective(third, 0.05);
  assert.equal(third.bomb, false, 'another player does not take a device dropped for a teammate');
  Object.assign(trader, { x: sim.bomb.x, z: sim.bomb.z, level: sim.bomb.level, jumpY: sim.map.terrain.groundHeight(sim.bomb) });
  sim.objective(trader, 0.05);
  assert.equal(trader.bomb, true, 'the teammate it was dropped for picks it up');
  assert.equal(trader.bombReceived?.from, carrier.id);

  // The new carrier never hands it straight back, even when the old carrier now suits it better.
  duties[carrier.id] = 'trade';
  duties[trader.id] = 'lurker';
  sim.time += 30;
  sim.stepLiveDrops();
  assert.notEqual(trader.handoff?.recipientId, carrier.id);
});

test('a carrier who already suits carrying keeps the device', () => {
  const sim = live(42);
  const ts = attackers(sim);
  const [carrier] = ts;
  carrier.bomb = true;
  sim.duty = p => (p === carrier ? 'trade' : 'lurker');
  sim.stepLiveDrops();
  assert.equal(carrier.handoff, undefined);
});

test('a regroup is answered once per call: arrival holds until the player drifts away, whatever the intent says', () => {
  const sim = live(42);
  const ts = attackers(sim);
  const p = ts[1];
  p.bomb = false;
  ts[0].bomb = true;
  const point = sim.map.safePoint({ x: p.x + 10, z: p.z, level: p.level });
  const order = sim.informationOrders[p.team];
  Object.assign(order, { mode: 'recheck', opportunityId: 'regroup:test', planId: 'x:p1', until: sim.time + 30, readyAt: 0, point, site: 'A' });
  sim.attackTeam = p.team;
  const at = d => { const q = sim.map.safePoint({ x: point.x - d, z: point.z, level: point.level }); Object.assign(p, { x: q.x, z: q.z }); };
  at(8);
  assert.ok(sim.regroupGoal(p, ts), 'far away: walk to the point');
  at(3);
  assert.equal(sim.regroupGoal(p, ts), undefined, 'arrived');
  p.intent = 'Carry the device behind the pack';
  at(5);
  assert.equal(sim.regroupGoal(p, ts), undefined, 'a small drift after arrival does not re-answer the call, even with the intent overwritten');
  at(7.5);
  assert.ok(sim.regroupGoal(p, ts), 'a real drift does');
});

/** A calm early round: a lurking carrier in spawn, the suited teammates too far away for a hand-off. */
function parkSetup({ pressure = 0, remaining = 90 } = {}) {
  const sim = live(42);
  const ts = attackers(sim);
  const [carrier, ...rest] = ts;
  carrier.bomb = true;
  sim.remaining = remaining;
  const far = sim.map.safePoint({ x: carrier.x, z: carrier.z + 14, level: carrier.level });
  rest.forEach((a, i) => Object.assign(a, { x: far.x + i * 0.8, z: far.z, level: far.level }));
  sim.duty = p => (p === carrier ? 'lurker' : 'trade');
  sim.tacticalBeliefFor = () => ({ pressureAt: () => pressure, pockets: [] });
  const order = sim.informationOrders[carrier.team];
  Object.assign(order, { mode: 'hold', site: undefined });
  return { sim, carrier, rest, order };
}
const release = (sim, p) => { for (let i = 0; i < 200 && p.handoff; i++) { sim.time += 0.05; p.weaponReady = 0; sim.stepHandoff(p, 0.05); } };

test('before any call, a carrier pulled away from the pack parks the device where it believes it is safe', () => {
  const { sim, carrier } = parkSetup();
  sim.stepLiveDrops();
  assert.equal(carrier.handoff?.label, 'Parking the bomb');
  release(sim, carrier);
  assert.equal(carrier.bomb, false);
  assert.equal(sim.bomb.status, 'dropped');
  assert.equal(sim.bomb.parked, true);
  assert.ok(Math.hypot(sim.bomb.x - carrier.x, sim.bomb.z - carrier.z) < 1.5, 'parked where the carrier stands');
  assert.equal(sim.bombWithTeam(), true, 'the attack plays on as if a teammate had it');
  assert.ok(Number.isFinite(sim.parkedFetchSeconds(sim.actors.filter(a => a.attacking))));
});

test('no parking where the carrier believes enemies are, once a play is called, or on a short clock', () => {
  const unsafe = parkSetup({ pressure: 0.6 });
  unsafe.sim.stepLiveDrops();
  assert.equal(unsafe.carrier.handoff, undefined, 'unsafe spot');
  const called = parkSetup();
  Object.assign(called.order, { mode: 'execute', site: 'A', until: called.sim.time + 20, readyAt: 0 });
  called.sim.stepLiveDrops();
  assert.equal(called.carrier.handoff, undefined, 'a plan is called: carry it in');
  const late = parkSetup({ remaining: 30 });
  late.sim.stepLiveDrops();
  assert.equal(late.carrier.handoff, undefined, 'not enough clock to fetch it and play');
});

test('a parked device stays put until a play is called, then a teammate takes it', () => {
  const { sim, carrier, rest, order } = parkSetup();
  sim.stepLiveDrops();
  release(sim, carrier);
  const walker = rest[0];
  const onBomb = () => Object.assign(walker, { x: sim.bomb.x, z: sim.bomb.z, level: sim.bomb.level, jumpY: sim.map.terrain.groundHeight(sim.bomb) });
  onBomb();
  sim.objective(walker, 0.05);
  assert.equal(walker.bomb, false, 'nobody picks up a parked device by walking past');
  sim.time += 5;
  sim.stepLiveDrops();
  assert.equal(sim.bomb.recalled, false, 'no call, no threat, time on the clock: it stays parked');
  Object.assign(order, { mode: 'execute', site: 'A', until: sim.time + 20, readyAt: 0 });
  sim.stepLiveDrops();
  assert.equal(sim.bomb.recalled, true, 'the call recalls it');
  onBomb();
  sim.objective(walker, 0.05);
  assert.equal(walker.bomb, true, 'after the call it is picked up');
  assert.equal(sim.bomb.parked, undefined);
});

test('a parked device is recalled when the team believes the enemy is near it, or the clock needs it', () => {
  const threat = parkSetup();
  threat.sim.stepLiveDrops();
  release(threat.sim, threat.carrier);
  threat.sim.tacticalBeliefFor = () => ({ pressureAt: () => 0.8, pockets: [] });
  threat.sim.stepParkedBombRecall(threat.sim.actors.filter(a => a.attacking));
  assert.equal(threat.sim.bomb.recalled, true);
  const clock = parkSetup();
  clock.sim.stepLiveDrops();
  release(clock.sim, clock.carrier);
  clock.sim.remaining = 20;
  clock.sim.stepParkedBombRecall(clock.sim.actors.filter(a => a.attacking));
  assert.equal(clock.sim.bomb.recalled, true);
});

test('defenders know a parked device is down only from their own sighting', () => {
  const { sim, carrier } = parkSetup();
  sim.stepLiveDrops();
  release(sim, carrier);
  const ct = sim.actors.find(a => !a.attacking);
  assert.equal(sim.knowsBombDown(carrier), true);
  assert.equal(sim.knowsBombDown(ct), false);
});

// 2026-12-18 (owner, later): titles are main jobs, but anyone can take any job once a round gets messy, and anyone
// can carry so long as the device is planted. The device never decides a job; its holder hands it on or parks it.
test('who holds the device never changes the round jobs a live team elects', () => {
  for (const seed of [42, 7, 1337]) {
    const jobs = holder => {
      const sim = live(seed);
      const ts = attackers(sim);
      ts[holder].bomb = true;
      sim.refreshRoundDuties(ts[0].team, true);
      return ts.map(a => sim.duty(a));
    };
    const base = jobs(0);
    for (let h = 1; h < 5; h++) assert.deepEqual(jobs(h), base, `seed ${seed}: moving the device to player ${h} changed a job`);
  }
});

test('an entry who holds the device drops it for a teammate who suits carrying it, and keeps the entry job', () => {
  const sim = live(42);
  const ts = attackers(sim);
  const [carrier, trader] = ts;
  carrier.bomb = true;
  const duties = { [carrier.id]: 'entry', [trader.id]: 'trade' };
  sim.duty = p => duties[p.id] ?? 'anchor';
  sim.stepLiveDrops();
  assert.equal(carrier.handoff?.recipientId, trader.id);
  for (let i = 0; i < 200 && carrier.handoff; i++) { sim.time += 0.05; carrier.weaponReady = 0; sim.stepHandoff(carrier, 0.05); }
  assert.equal(carrier.bomb, false);
  assert.equal(sim.duty(carrier), 'entry');
});
