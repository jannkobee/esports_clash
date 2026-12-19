import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseLiveApproach } from './fps/fpsLiveBrain.ts';
import { evaluateLiveTacticalOpportunities } from './fps/fpsLiveOpportunities.ts';
import {
  evaluateContactUtilityChoice, evaluateLiveContactPosition, evaluateLiveLanePosition,
} from './fps/fpsLiveSidePriorities.ts';

// CT defensive upgrade, phases 1–2 (owner, 2026-12-18). Decisions are tested as directions and
// distributions, never as one pinned choice.
const SEEDS = Array.from({ length: 40 }, (_, i) => 1009 + i * 7919);
const share = (list, value) => list.filter(v => v === value).length / list.length;

// ---- Phase 1: buying time, check quality --------------------------------------------------------
const contact = extra => evaluateLiveContactPosition({
  visibleContact: .6, confidence: .6, readiness: .8, support: .2, danger: .5, health: 80, commitment: 0,
  initiative: .5, repeatCost: 0, taskCost: 0, returnMomentum: 0, multiEnemy: .5, coverAvailability: .8, ...extra,
});

test('buying time: time value moves the contact choice from fighting toward resetting', () => {
  const none = contact({}), high = contact({ timeValue: 1 });
  assert.ok(high.reset - high.fight > none.reset - none.fight, 'reset gains on fight');
  assert.ok(high.reset - high.peek > none.reset - none.peek, 'reset gains on peek');
  const gap = c => c.reset - c.fight;
  assert.ok(gap(contact({ timeValue: 1, support: .9 })) - gap(contact({ support: .9 }))
    < gap(high) - gap(none), 'real support shrinks the pull to buy time');
  assert.ok(gap(contact({ timeValue: 1, initiative: 1 })) - gap(contact({ initiative: 1 }))
    < gap(contact({ timeValue: 1, initiative: 0 })) - gap(contact({ initiative: 0 })), 'initiative shrinks it too');
});

test('buying time: time value raises the delaying smoke in a contact', () => {
  const choice = extra => evaluateContactUtilityChoice({
    hasFlash: false, hasSmoke: true, exposedToTarget: true, coverNearby: true, targetDistance: 18, weaponRangeFit: .6,
    hp: 80, targetHp: 100, targetBlinded: false, carryingBomb: false, postPlantRetake: false, allyCanCapitalize: false,
    selfFlash: .5, popFlashPreference: .5, visionDenial: .5, utilityExecution: .5, duelCommitment: .5, ...extra,
  }).scores;
  const none = choice({}), high = choice({ timeValue: 1 });
  assert.ok(high.smoke - high.fight > none.smoke - none.fight);
});

test('check quality: a covered check is worth more than a lone one, and less when pressure is known', () => {
  const lane = extra => evaluateLiveLanePosition({
    localPressure: 0, otherPressure: 0, clearConfidence: .3, coverage: .5, commitment: 0, discipline: .5,
    initiative: .3, support: .5, orderWeight: 0, travelCost: 0, uncheckedUncertainty: .8, ...extra,
  });
  assert.ok(lane({ checkSupport: .82 }).check > lane({ checkSupport: 0 }).check, 'covered beats lone');
  const lift = extra => lane({ checkSupport: .82, ...extra }).check - lane({ checkSupport: 0, ...extra }).check;
  assert.ok(lift({ otherPressure: .9 }) < lift({}), 'known pressure elsewhere lowers the information gain');
  const loneCost = init => lane({ checkSupport: 0, initiative: init }).check - lane({ initiative: init }).check;
  assert.ok(loneCost(0) < loneCost(1), 'a lone check costs a cautious player more');
});

// ---- Phase 2: entering where a teammate can trade -------------------------------------------------
const objective = { x: 0, z: 0 };
const candidates = [
  { key: 'west', point: { x: -9, z: 0 }, purpose: 'entry' },
  { key: 'east', point: { x: 9, z: 0 }, purpose: 'entry' },
  { key: 'north', point: { x: 0, z: 9 }, purpose: 'entry' },
];
const approach = (seed, extra) => chooseLiveApproach(candidates, {
  position: { x: 0, z: -14 }, role: 'trade', remaining: 30, judgment: .5, allies: [], beliefs: [],
  committed: false, visited: new Set(), execute: false, phase: 'retake', objective, episodeSeed: seed,
  behavior: { initiative: .5, coordination: .5, deliberation: .5 }, ...extra,
}, () => .5)?.key;

test('retake entry: support makes the supported entry more likely, never an illegal one', () => {
  const supportAt = point => (point.x > 5 ? 1 : 0);
  const plain = SEEDS.map(seed => approach(seed, {}));
  const backed = SEEDS.map(seed => approach(seed, { supportAt }));
  assert.ok(backed.every(k => candidates.some(c => c.key === k)), 'always one of the candidates');
  assert.ok(share(backed, 'east') > share(plain, 'east'), `east ${share(plain, 'east')} -> ${share(backed, 'east')}`);
});

test('retake entry: coordinated players weigh support more; a regroup and a short clock weigh it less', () => {
  const supportAt = point => (point.x > 5 ? 1 : 0);
  const east = extra => share(SEEDS.map(seed => approach(seed, { supportAt, ...extra })), 'east');
  const team = east({ behavior: { initiative: .5, coordination: 1, deliberation: .5 } });
  const lone = east({ behavior: { initiative: .5, coordination: 0, deliberation: .5 } });
  assert.ok(team >= lone, `coordination ${lone} -> ${team}`);
  const regroupPlain = share(SEEDS.map(seed => approach(seed, { phase: 'regroup' })), 'east');
  assert.equal(east({ phase: 'regroup' }), regroupPlain, 'a regroup ignores entry support');
  assert.ok(east({ remaining: 6 }) <= east({ remaining: 30 }), 'a short clock leaves less room to wait for the angle');
});

// ---- Phase 2: rotations, fakes ---------------------------------------------------------------------
const empty = () => ({ strength: 0, confirmed: 0, identified: 0, corroborated: false });
const siteRow = s => ({ site: s, near: 0, supported: false, ready: 2, travelSeconds: 6, carrierSeconds: 6,
  splitReady: false, utility: 2, uncertainty: .5, delayed: false, defenders: 2, availableResponders: 2 });
const defend = extra => ({ attacking: false, planted: false, bombCarried: true, currentSite: 'A', remaining: 70,
  alive: 5, enemies: 5, assessment: { A: empty(), B: empty(), Mid: empty() }, sites: [siteRow('A'), siteRow('B')],
  midControlled: false, recentLosses: 0, activeDefuse: false,
  identity: { aggression: .5, structure: .5, adaptation: .5, information: .5, patience: .5, economy: .5 }, ...extra });
const score = (ctx, id) => evaluateLiveTacticalOpportunities(ctx).candidates.find(o => o.id === id).score;

test('reading fakes: weak signals weigh less, sightings and the device do not', () => {
  const utility = { utilityPressure: { A: 1.2, B: 0 }, utilityKinds: { A: 'smokes, flashes' } };
  assert.ok(score(defend({ ...utility, fakeRead: 1 }), 'rotate:A') < score(defend(utility), 'rotate:A'),
    'a fake-prone opponent\'s utility pulls a rotation less');
  const seen = { assessment: { A: { strength: .9, confirmed: 3, identified: 3, corroborated: true, sightMass: 3 }, B: empty(), Mid: empty() } };
  assert.equal(score(defend({ ...seen, fakeRead: 1 }), 'rotate:A'), score(defend(seen), 'rotate:A'), 'sightings are unaffected');
  const device = { observedBombSite: 'A', observedBombConfidence: 1, observedBombAge: .5 };
  assert.equal(score(defend({ ...device, fakeRead: 1 }), 'rotate:A'), score(defend(device), 'rotate:A'), 'the device is unaffected');
});

test('device rotations: a rotation onto the seen device holds longer than one on a read', () => {
  // The current call is a rotation to A. Raise B's evidence until B wins, with the call active (inertia) and not;
  // the difference is the commitment. B's evidence stays above three sighted so every score moves linearly.
  const flips = (device, active) => {
    for (let s = 0; s <= 12; s += .02) {
      const ctx = defend({
        current: { id: 'rotate:A', age: 2, active, participantsAvailable: true },
        assessment: { A: { strength: .6, confirmed: 3, identified: 3, corroborated: true, sightMass: 3 },
          B: { strength: .6 + s / 4, confirmed: 3, identified: 3, corroborated: true, sightMass: 3 + s }, Mid: empty() },
        ...(device ? { observedBombSite: 'A', observedBombConfidence: 1, observedBombAge: .5 } : {}),
      });
      if (evaluateLiveTacticalOpportunities(ctx).selected.id !== 'rotate:A') return s;
    }
    return Infinity;
  };
  const read = flips(false, true) - flips(false, false), seen = flips(true, true) - flips(true, false);
  assert.ok(Number.isFinite(read) && Number.isFinite(seen), `both flip (${read}, ${seen})`);
  assert.ok(seen > read + .05, `commitment margin ${read.toFixed(2)} on a read, ${seen.toFixed(2)} after a device sighting`);
});

// ---- Simulation: trade readiness, fake read --------------------------------------------------------
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';

function makeSim(seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `ctd-${i}`, name: `Op ${i}`,
    stats: { rifling: 74, sniping: 74, entry: 74, utility: 74, positioning: 74, shotcalling: 74 },
  }));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), { mapId: 'fontessa' });
}

test('trade readiness: a ready teammate in reach supports; reloading, blind, busy or far teammates less', () => {
  const sim = makeSim();
  const ct = sim.actors.filter(a => !a.attacking);
  const [p, mate, ...rest] = ct;
  for (const a of rest) a.hp = 0;
  const a = sim.map.definition.sites.A;
  // Find an open triangle around the A site: p and the mate both see the threat from different angles.
  let setup;
  for (let dx = -10; dx <= 10 && !setup; dx += 1) for (let dz = -10; dz <= 10 && !setup; dz += 1)
    for (const [ox, oz] of [[5, 5], [5, -5], [-5, 5], [-5, -5], [6, 0], [0, 6], [-6, 0], [0, -6]]) {
      const threat = { x: a.x + dx, z: a.z + dz };
      const P1 = { x: threat.x + ox, z: threat.z + oz }, P2 = { x: threat.x + ox - oz * 1.4, z: threat.z + oz + ox * 1.4 };
      if ([threat, P1, P2].every(q => sim.map.walkable(q)) && sim.map.sightline(P1, threat) && sim.map.sightline(P2, threat)
        && sim.map.sightline(P1, P2)) { setup = { threat, P1, P2 }; break; }
    }
  assert.ok(setup, 'an open triangle exists at A');
  const reset = () => {
    Object.assign(p, { x: setup.P1.x, z: setup.P1.z, level: undefined, jumpY: 0 });
    Object.assign(mate, { x: setup.P2.x, z: setup.P2.z, level: undefined, jumpY: 0, equipped: mate.weapon, weaponReady: 0,
      reload: 0, blinded: 0, ammo: 20, target: undefined, bomb: false, channel: 0, utilityPreparation: undefined, watchPoint: undefined });
    mate.yaw = Math.atan2(setup.threat.x - mate.x, setup.threat.z - mate.z);
  };
  const support = () => sim.tradeSupport(p, setup.threat);
  reset(); const ready = support();
  assert.ok(ready > .3, `a ready teammate supports (${ready.toFixed(2)})`);
  reset(); mate.reload = 2; assert.ok(support() < ready, 'reloading');
  reset(); mate.blinded = 1.5; assert.ok(support() < ready, 'blinded');
  reset(); mate.target = 'someone-else'; assert.ok(support() < ready, 'busy with another fight');
  reset(); mate.hp = 0; assert.equal(support(), 0, 'dead teammates do not trade'); mate.hp = 100;
  reset(); Object.assign(mate, { x: p.x + 40, z: p.z }); assert.equal(support(), 0, 'out of reach');
});

test('fake read: planted rounds where the first fight was elsewhere raise it; other rounds do not', () => {
  const sim = makeSim();
  const p = sim.actors.find(a => !a.attacking);
  const opp = sim.attackTeam, mine = p.team;
  const round = (r, extra) => ({ round: r, attackTeam: opp, attackSite: 'A', tactic: 'default', bombPlanted: true, winner: opp, ...extra });
  sim.roundHistory = [];
  const none = sim.opponentFakeRead(p);
  sim.roundHistory = [1, 2, 3, 4].map(r => round(r, { firstBloodSite: 'B' }));
  const fakes = sim.opponentFakeRead(p);
  sim.roundHistory = [1, 2, 3, 4].map(r => round(r, { firstBloodSite: 'A' }));
  const straight = sim.opponentFakeRead(p);
  sim.roundHistory = [1, 2, 3, 4].map(r => round(r, { firstBloodSite: 'B', bombPlanted: false }));
  const unplanted = sim.opponentFakeRead(p);
  sim.roundHistory = [1, 2, 3, 4].map(r => round(r, { firstBloodSite: 'B', attackTeam: mine }));
  const ownAttacks = sim.opponentFakeRead(p);
  assert.ok(fakes > none && fakes > straight, `fakes ${fakes.toFixed(2)} vs none ${none.toFixed(2)}, straight ${straight.toFixed(2)}`);
  assert.ok(fakes <= 1 && straight >= 0);
  assert.equal(unplanted, none, 'rounds without a plant say nothing');
  assert.equal(ownAttacks, none, 'our own attack rounds say nothing');
});
