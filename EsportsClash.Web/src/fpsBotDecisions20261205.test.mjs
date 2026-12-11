// 2026-12-05: bot decisions. The CT call loop (a fallen-site call re-fired by its own rotation and replaced by the
// evaluator), utility heard and seen as team information, throw types weighed under pressure, punishing an opponent
// who is not looking (and paying for looking away), and buying for teammates one item at a time.
// Physics are tested strictly; decisions as directions, invariants and distributions.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FONTESSA_MAP_RUNTIME as map } from './fps/fpsLiveMap.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { evaluateLiveTacticalOpportunities } from './fps/fpsLiveOpportunities.ts';
import { readLiveUtilityPressure, recordLiveUtilitySignal } from './fps/fpsLiveUtilityRead.ts';
import { calculateLiveThrow, fpsThrowExposure, fpsThrowStylesForDistance } from './fps/fpsUtilityBrain.ts';
import { launchLiveGrenadeFromView, liveThrowViewLift, liveThrowViewPitch } from './fps/fpsLiveGrenades.ts';
import { evaluateLivePunish, liveTurnAroundRate, liveTurnAwayReaction } from './fps/fpsLivePunish.ts';
import {authoredTactics} from './testSupport/fpsAuthoredTactics.mjs';

function makeSim(seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `dec-${i}`, name: `Op ${i}`,
    stats: { rifling: 74, sniping: 74, entry: 74, utility: 74, positioning: 74, shotcalling: 74 },
  }));
  const blue = cards.slice(0, 5), red = cards.slice(5);
  return new FpsLiveSimulation(blue, red, seed, createFpsIdentityContext(blue, red), { mapId: 'fontessa' });
}
const live = sim => Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 75, roundLiveAt: 20 });
const freeze = sim => { for (const a of sim.actors) Object.assign(a, { nextThink: Infinity, nextSense: Infinity, nextShot: Infinity }); };
const corpse = (sim, a, at, point) => sim.corpses.push({ id: 900 + a.slot, playerId: a.id, attacking: a.attacking, at, x: point.x, z: point.z, y: 0, yaw: 0, vx: 0, vz: 0, crouch: false });

const quiet = { strength: 0, confirmed: 0, identified: 0, corroborated: false };
const site = (key, extra = {}) => ({ site: key, near: 0, supported: false, ready: 0, travelSeconds: 12, carrierSeconds: 12,
  splitReady: false, utility: 0, uncertainty: .5, delayed: false, defenders: 1, availableResponders: 3, ...extra });
const defendCtx = over => ({
  attacking: false, planted: false, bombCarried: true, currentSite: 'A', remaining: 70, alive: 5, enemies: 5,
  assessment: { A: { ...quiet }, B: { ...quiet }, Mid: { ...quiet } }, sites: [site('A'), site('B')], midControlled: false,
  recentLosses: 0, activeDefuse: false,
  identity: { aggression: .5, structure: .7, adaptation: .5, information: .5, patience: .5, economy: .8 }, ...over,
});
const attackCtx = over => defendCtx({ attacking: true, gearValueRatio: .9, roundStakes: 1,
  sites: [site('A', { near: 2, supported: true, ready: 2, carrierSeconds: 8 }), site('B', { near: 0, ready: 1 })], ...over });
const score = (ctx, id) => evaluateLiveTacticalOpportunities(ctx).candidates.find(c => c.id === id)?.score ?? NaN;

test('1. a fallen site is an event: the rotation it starts does not re-fire it; a new death does', () => {
  const sim = makeSim(); live(sim); freeze(sim);
  const defenders = sim.actors.filter(a => !a.attacking), siteA = map.definition.sites.A, siteB = map.definition.sites.B;
  const [dead1, dead2, ...alive] = defenders;
  for (const d of [dead1, dead2]) { d.hp = 0; corpse(sim, d, sim.time - 1, siteA); }
  for (const a of alive) Object.assign(a, map.safePoint({ x: siteB.x + a.slot * .5, z: siteB.z }), { hp: 100 });
  const strength = { A: { strength: .2 }, B: { strength: 0 } };
  assert.equal(sim.callFallenSiteRotation(alive[0], alive, strength), true, 'two fresh losses on an empty site: answered at once');
  const team = alive[0].team, radios = () => sim.teamReports.filter(r => r.team === team && r.message.startsWith('IGL')).length;
  const calls = radios();
  // The responders arrive on A, then leave it again (the evaluator moved them): the same two losses are not news.
  for (const a of alive.slice(0, 2)) Object.assign(a, map.safePoint({ x: siteA.x + 1, z: siteA.z }));
  assert.equal(sim.callFallenSiteRotation(alive[0], alive, strength), false);
  for (const a of alive) Object.assign(a, map.safePoint({ x: siteB.x + a.slot * .5, z: siteB.z }));
  sim.informationOrders[team] = { ...sim.informationOrders[team], mode: 'hold', site: 'A', opportunityId: 'contain', until: sim.time + 5 };
  assert.equal(sim.callFallenSiteRotation(alive[0], alive, strength), false, 'its own rotation leaving the site does not re-fire the call');
  assert.equal(radios(), calls, 'no repeated IGL call');
  // A new death on A is a new event.
  const [dead3, ...rest] = alive; dead3.hp = 0; corpse(sim, dead3, sim.time, siteA);
  assert.equal(sim.callFallenSiteRotation(rest[0], rest, strength), true);
  assert.equal(sim.informationOrders[team].opportunityId, 'rotate:A', 'the call carries the evaluator\'s own id, so it is continued');
});

test('1b. a fallen-site call replaced before anyone arrives is not called again for the same losses', () => {
  const sim = makeSim(); live(sim); freeze(sim);
  const defenders = sim.actors.filter(a => !a.attacking), siteA = map.definition.sites.A, siteB = map.definition.sites.B;
  const [dead1, dead2, ...alive] = defenders;
  for (const d of [dead1, dead2]) { d.hp = 0; corpse(sim, d, sim.time - 1, siteA); }
  for (const a of alive) Object.assign(a, map.safePoint({ x: siteB.x + a.slot * .5, z: siteB.z }), { hp: 100 });
  const strength = { A: { strength: .2 }, B: { strength: 0 } };
  const team = alive[0].team, radios = () => sim.teamReports.filter(r => r.team === team && r.message.startsWith('IGL')).length;
  assert.equal(sim.callFallenSiteRotation(alive[0], alive, strength), true);
  const calls = radios();
  // The evaluator replaces the rotation while every responder is still on B (the screenshot's loop).
  for (let i = 0; i < 3; i++) {
    sim.informationOrders[team] = { ...sim.informationOrders[team], mode: 'hold', site: 'A', opportunityId: 'contain', until: sim.time + 5 };
    assert.equal(sim.callFallenSiteRotation(alive[0], alive, strength), false, 'the same two losses are not called again');
  }
  assert.equal(radios(), calls, 'no repeated IGL call');
});

test('2. losses on a site make the full rotation, not a partial reinforcement, the better answer there', () => {
  const margin = loss => { const ctx = defendCtx({ siteLosses: { A: loss, B: 0 }, sites: [site('A', { defenders: 0 }), site('B')] });
    return score(ctx, 'rotate:A') - score(ctx, 'reinforce:A'); };
  const margins = [0, .5, 1, 1.5, 2].map(margin);
  for (let i = 1; i < margins.length; i++) assert.ok(margins[i] > margins[i - 1], `rotate gains on reinforce as losses grow: ${margins.map(m => m.toFixed(2))}`);
  assert.ok(margins[3] > 0, 'after a site has clearly fallen the rotation is preferred');
});

test('3. utility read: fresh, seen, mixed utility is more pressure than old, heard or repeated utility', () => {
  const at = (kind, area, t, seen = true) => ({ kind, area, at: t, seen });
  const read = (signals, now) => { const m = []; for (const s of signals) recordLiveUtilitySignal(m, s); return readLiveUtilityPressure(m, now).pressure; };
  assert.ok(read([at('smoke', 'A', 10)], 11).A > read([at('smoke', 'A', 10)], 25).A, 'decays');
  assert.ok(read([at('smoke', 'A', 10)], 11).A > read([at('smoke', 'A', 10, false)], 11).A, 'seen counts more than heard');
  const mixed = read([at('smoke', 'A', 10), at('flash', 'A', 11), at('incendiary', 'A', 12)], 12).A;
  const same = read([at('smoke', 'A', 10), at('smoke', 'A', 11), at('smoke', 'A', 12)], 12).A;
  const weights = read([at('smoke', 'A', 12)], 12).A + read([at('flash', 'A', 12)], 12).A + read([at('incendiary', 'A', 12)], 12).A;
  assert.ok(mixed > weights * .9, 'an execute\'s mix of kinds carries its signature');
  assert.ok(mixed / weights > same / (3 * read([at('smoke', 'A', 12)], 12).A), 'the signature rewards different kinds together');
  const once = []; for (let i = 0; i < 5; i++) recordLiveUtilitySignal(once, at('he', 'B', 20));
  assert.equal(once.length, 1, 'one detonation heard by five players is one signal');
  assert.equal(read([at('smoke', 'A', 10)], 11).B, 0, 'it says nothing about other areas');
});

test('4. defenders answer attacker utility on a site; attackers read defender utility as a watched site', () => {
  const ct = u => defendCtx({ utilityPressure: { A: u, B: 0 }, utilityKinds: { A: 'smokes, flashes' } });
  for (const id of ['rotate:A', 'reinforce:A']) {
    const series = [0, .5, 1, 2].map(u => score(ct(u), id));
    for (let i = 1; i < series.length; i++) assert.ok(series[i] > series[i - 1], `${id} rises with utility at A`);
    assert.ok(score(ct(2), id.replace(':A', ':B')) < score(ct(0), id.replace(':A', ':B')), `${id} at the other site falls`);
  }
  const picked = evaluateLiveTacticalOpportunities(ct(2.2)).selected;
  assert.ok(['rotate:A', 'reinforce:A'].includes(picked.id), `a heavy execute signature on A moves defenders there, got ${picked.id}`);
  assert.match(picked.reason, /Smokes, flashes at A/);
  const t = u => attackCtx({ utilityPressure: { A: u, B: 0 } });
  assert.ok(score(t(1.5), 'contact:A') < score(t(0), 'contact:A'), 'defender utility on A makes contact there costlier');
  assert.ok(score(t(1.5), 'rotate:B') > score(t(0), 'rotate:B'), 'and pivoting away more attractive');
});

test('5. a detonation becomes team information only for the side that heard or saw it', () => {
  const sim = makeSim(); live(sim); freeze(sim);
  const siteA = map.definition.sites.A, ts = sim.actors.filter(a => a.attacking), cts = sim.actors.filter(a => !a.attacking);
  const far = map.definition.spawns.defenders;
  for (const a of sim.actors) Object.assign(a, map.safePoint({ x: far.x + a.slot * .6, z: far.z }), { hp: 100 });
  const smoke = point => ({ id: 9000 + sim.grenades.length, kind: 'smoke', actorId: ts[0].id, team: ts[0].team, ...point,
    y: map.terrain.groundHeight(point) + .09, vx: 0, vy: 0, vz: 0, releaseAt: sim.time - 2, detonateAt: sim.time - .01, coordinated: false });
  const spot = map.safePoint({ x: siteA.x, z: siteA.z });
  if (Math.hypot(far.x - spot.x, far.z - spot.z) > 30) {
    sim.grenades.push(smoke(spot)); sim.stepGrenades(1 / 30);
    assert.equal(sim.utilitySignals[cts[0].team].length, 0, 'nobody in earshot: nothing learned');
  }
  Object.assign(cts[0], map.safePoint({ x: siteA.x + 6, z: siteA.z + 2 }));
  Object.assign(ts[1], map.safePoint({ x: siteA.x - 5, z: siteA.z - 2 }));
  sim.grenades.push(smoke(spot)); sim.stepGrenades(1 / 30);
  assert.equal(sim.utilitySignals[cts[0].team].length, 1, 'a defender nearby heard it');
  assert.equal(sim.utilitySignals[cts[0].team][0].area, map.intelArea(spot));
  assert.equal(sim.utilitySignals[ts[0].team].length, 0, 'a team does not inform itself with its own grenade');
});

// Open pairs on Fontessa's floors for throw planning (fixed coordinates belong in fixtures).
function throwPairs() {
  const out = [], { A, B } = map.definition.sites;
  for (const centre of [A, B, authoredTactics(map).mid.control]) for (let i = 0; i < 10; i++) {
    const a = i * 2.4, r = 4.8 + (i % 5) * 3.1;
    const from = map.safePoint({ x: centre.x + Math.cos(a) * r, z: centre.z + Math.sin(a) * r });
    const to = map.safePoint({ x: centre.x - Math.cos(a) * 2.4, z: centre.z - Math.sin(a) * 2.4 });
    out.push({ from, to, height: 1.55 + map.terrain.groundHeight(from) });
  }
  return out;
}
const only = (kind, pair, style, urgency = 0) => {
  const avoid = ['underhand', 'medium', 'crouch', 'banked', 'standard', 'overhead', 'step', 'walk', 'run', 'running-bounce', 'jump', 'crouch-jump', 'walk-jump', 'run-jump'].filter(s => s !== style);
  return calculateLiveThrow(kind, pair.from, pair.to, pair.height, map, undefined, avoid, undefined, urgency);
};

test('6. calm, the first throw type that works is thrown; under pressure the least exposed one is', () => {
  let differs = 0, planned = 0;
  for (const kind of ['smoke', 'incendiary', 'he']) for (const pair of throwPairs()) {
    const d = Math.hypot(pair.to.x - pair.from.x, pair.to.z - pair.from.z);
    const order = fpsThrowStylesForDistance(d), feasible = order.map(style => only(kind, pair, style)).map((plan, index) => ({ plan, index })).filter(f => f.plan);
    const calm = calculateLiveThrow(kind, pair.from, pair.to, pair.height, map);
    const pressed = calculateLiveThrow(kind, pair.from, pair.to, pair.height, map, undefined, [], undefined, 1);
    assert.equal(!!calm, feasible.length > 0); assert.equal(!!pressed, feasible.length > 0);
    if (!calm) continue;
    planned++;
    assert.equal(calm.style, feasible[0].plan.style, 'calm keeps the preferred order');
    const best = feasible.reduce((b, f) => f.index * .4 + fpsThrowExposure(f.plan) < b.index * .4 + fpsThrowExposure(b.plan) ? f : b);
    assert.equal(pressed.style, best.plan.style, 'pressure takes the least exposed feasible type');
    assert.ok(fpsThrowExposure(pressed) <= fpsThrowExposure(calm) + 1e-9);
    if (pressed.style !== calm.style) differs++;
  }
  assert.ok(planned >= 20, `enough throws planned (${planned})`);
  assert.ok(differs >= 1, 'pressure changes at least some choices');
});

test('7. exposure grows with looking up, flight time and body effort', () => {
  const base = { launchPitch: .4, flightTime: 1, style: 'standard' };
  assert.ok(fpsThrowExposure({ ...base, launchPitch: 1 }) > fpsThrowExposure(base));
  assert.ok(fpsThrowExposure({ ...base, flightTime: 2 }) > fpsThrowExposure(base));
  assert.ok(fpsThrowExposure({ ...base, style: 'jump' }) > fpsThrowExposure(base));
  assert.equal(fpsThrowExposure({ ...base, launchPitch: .1 }), fpsThrowExposure({ ...base, launchPitch: .2 }), 'a flat throw is not penalised');
});

test('8. a thrower looks below the launch by the same lift a thrown grenade gets (strict)', () => {
  for (const style of ['underhand', 'standard', 'jump']) for (const pitch of [-.3, 0, .35, .8, 1.1]) {
    const view = liveThrowViewPitch(pitch, style);
    assert.ok(Math.abs(view + liveThrowViewLift(style) - pitch) < 1e-12);
    const g = launchLiveGrenadeFromView(1, 'smoke', 'x', 'blue', { x: 0, z: 0 }, 1.6, .3, view, 0, style, { x: 0, z: 0 }, map);
    assert.ok(Math.abs(Math.atan2(g.vy, Math.hypot(g.vx, g.vz)) - pitch) < 1e-9, `the grenade leaves at the planned ${pitch}`);
  }
});

test('9. punishing: turning around, distance, silence and an empty gun move the choice in the right direction', () => {
  const read = over => ({ distance: 6, facing: -1, speed: 0, channel: false, busy: false, firing: false, secondsNow: .3, secondsHead: .28,
    settleSeconds: .14, patience: .5, knifeLethal: false, knifeInHand: false, knifeDraw: .55, walkSpeed: 2.5, knifeReach: 1.35, knifeWindup: .16,
    othersNear: 0, ammo: 25, ...over });
  const rates = [-1, -.5, 0, .5, 1].map(facing => liveTurnAroundRate({ facing, speed: 0, channel: false, busy: false, firing: false }));
  for (let i = 1; i < rates.length; i++) assert.ok(rates[i] > rates[i - 1], 'a player looking our way turns to us sooner');
  assert.ok(liveTurnAroundRate({ facing: -1, speed: 0, channel: true, busy: false, firing: false }) < rates[0], 'a planter or defuser is pinned down');
  const knife = over => evaluateLivePunish(read({ knifeLethal: true, ...over })).scores.knife;
  assert.ok(knife({ distance: 2 }) > knife({ distance: 5 }), 'the knife is worth less the further the walk');
  assert.ok(knife({ facing: -1 }) > knife({ facing: .3 }), 'and less when they may turn');
  const edge = over => { const s = evaluateLivePunish(read({ knifeLethal: true, distance: 2.2, channel: true, ...over })).scores; return s.knife - Math.max(s.shoot, s.lineUp); };
  assert.ok(edge({ othersNear: 2 }) > edge({ othersNear: 0 }), 'a gunshot heard by their teammates makes the silent kill relatively better');
  for (const facing of [-1, 0, 1]) {
    const choice = evaluateLivePunish(read({ ammo: 0, facing, knifeLethal: true, distance: 2 }));
    assert.notEqual(choice.choice, 'shoot'); assert.notEqual(choice.choice, 'line-up');
  }
  const margin = facing => { const s = evaluateLivePunish(read({ facing, secondsNow: .3, secondsHead: .34 })).scores; return s.lineUp - s.shoot; };
  assert.ok(margin(-1) > margin(1), 'settling on the head costs less against a back than against a face');
});

test('10. looking away costs reaction time, the more the further off the crosshair (physics of finding a target)', () => {
  assert.equal(liveTurnAwayReaction(.1, .5), 0, 'a pre-aimed angle pays nothing');
  const series = [.5, 1, 2, Math.PI].map(o => liveTurnAwayReaction(o, .5));
  for (let i = 1; i < series.length; i++) assert.ok(series[i] > series[i - 1]);
  assert.ok(liveTurnAwayReaction(Math.PI, 1) < liveTurnAwayReaction(Math.PI, 0), 'awareness shortens it');
  assert.ok(liveTurnAwayReaction(Math.PI, 0) <= .58 + 1e-12);
});

test('11. buying for teammates: one item at a time, handed over, then the buyer\'s own loadout', () => {
  const sim = makeSim(202);
  Object.assign(sim, { phase: 'freeze', remaining: 15 });
  const team = sim.actors.filter(a => !a.attacking), donor = team[0], mate = team[1];
  for (const [i, a] of team.entries()) Object.assign(a, map.safePoint({ x: donor.x + i * .9, z: donor.z }), { flash: 0, smoke: 0, he: 0, incendiary: 0, hp: 100 });
  for (const a of team) sim.pendingBuys.delete(a.id);
  sim.pendingBuys.set(donor.id, { ...donor, weapon: 'm4a1_s', smoke: 1, flash: 2, he: 1, incendiary: 0, utilityStock: ['flash', 'smoke', 'he'] });
  sim.buyGifts.set(donor.id, [{ to: mate.id, weapon: 'm4a1_s' }]);
  sim.pendingBuys.set(mate.id, { ...mate, weapon: 'm4a1_s', giftFrom: donor.id });
  donor.buyAt = sim.time; mate.buyAt = sim.time;
  const drops = [];
  const seen = new Set();
  let ownAppliedAt, maxCarried = 0;
  for (let i = 0; i < 30 * 12 && sim.phase === 'freeze'; i++) {
    sim.step();
    for (const item of [...sim.droppedUtility, ...sim.droppedWeapons]) if (item.reservedFor && !seen.has(item.id)) { seen.add(item.id); drops.push(sim.time); }
    maxCarried = Math.max(maxCarried, donor.flash + donor.smoke + donor.he + donor.incendiary);
    if (ownAppliedAt === undefined && !sim.pendingBuys.has(donor.id)) ownAppliedAt = sim.time;
  }
  assert.equal(drops.length, 4, 'the rifle and three grenades all reached teammates');
  for (let i = 1; i < drops.length; i++) assert.ok(drops[i] - drops[i - 1] >= .3 - 1e-9, `one purchase at a time (${drops.map(t => t.toFixed(2))})`);
  assert.ok(ownAppliedAt !== undefined && ownAppliedAt >= drops[drops.length - 1] - 1e-9, 'the buyer\'s own loadout comes after the gifts');
  assert.ok(maxCarried <= 4, 'never more grenades than one player can carry');
});
