// 2026-12-03: adaptation & map awareness. CT calls no longer lock on a fallen site, assigned map-control and
// rotation jobs are not charged their walk twice, outnumbered attackers regroup or save, and save spots,
// regroup points and ledge drops are chosen by each bot from the map geometry (no authored go-here points).
import assert from 'node:assert/strict';
import test from 'node:test';
import { scoreCs2MatchRealism, cs2SpearmanRho } from './fps/fpsCs2Scoring.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { distance, FONTESSA_MAP_RUNTIME as map } from './fps/fpsLiveMap.ts';
import { FpsLiveSimulation, LIVE_FALLEN_SITE_MEMORY_SECONDS } from './fps/fpsLiveSimulation.ts';
import { evaluateLiveTacticalOpportunities } from './fps/fpsLiveOpportunities.ts';
import { evaluateAttackVsSaveEV, liveOutnumbered } from './fps/fpsLiveSidePriorities.ts';
import { rankLiveTacticalPlays } from './fps/fpsLiveTacticalMind.ts';

function makeSim(seed = 101) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `adapt-${i}`, name: `Op ${i}`,
    stats: { rifling: 74, sniping: 74, entry: 74, utility: 74, positioning: 74, shotcalling: 74 },
  }));
  const blue = cards.slice(0, 5), red = cards.slice(5);
  return new FpsLiveSimulation(blue, red, seed, createFpsIdentityContext(blue, red), { mapId: 'fontessa' });
}
const live = sim => Object.assign(sim, { phase: 'live', time: 60, liveElapsed: 40, remaining: 75, roundLiveAt: 20 });
const freeze = sim => { for (const a of sim.actors) Object.assign(a, { nextThink: Infinity, nextSense: Infinity, nextShot: Infinity }); };
const corpse = (sim, a, at, point) => sim.corpses.push({ id: 700 + a.slot, playerId: a.id, attacking: a.attacking, at, x: point.x, z: point.z, y: 0, yaw: 0, vx: 0, vz: 0, crouch: false });

const quiet = { strength: 0, confirmed: 0, identified: 0, corroborated: false };
const site = (key, extra = {}) => ({ site: key, near: 0, supported: false, ready: 0, travelSeconds: 14, carrierSeconds: 14,
  splitReady: false, utility: 0, uncertainty: .5, delayed: false, defenders: 0, availableResponders: 3, ...extra });
const attackCtx = over => ({
  attacking: true, planted: false, bombCarried: true, currentSite: 'A', remaining: 70, alive: 5, enemies: 5,
  assessment: { A: { ...quiet }, B: { ...quiet }, Mid: { ...quiet } }, sites: [site('A'), site('B')], midControlled: false,
  recentLosses: 0, activeDefuse: false, gearValueRatio: .9, roundStakes: 1,
  identity: { aggression: .5, structure: .7, adaptation: .5, information: .5, patience: .5, economy: .8 }, ...over,
});

test('1. the scorecard appends Adaptation and Identity Fidelity after the eight pillars without moving them', () => {
  const base = {
    tWinPct: 49, plantRatePct: 58, avgRoundSeconds: 64, postPlantTWinPct: 62, detonationShareOfPlantsPct: 45,
    manDownCtDefusePct: 0, carrierMedAllyDistM: 5, carrierIsolatedDeathRatePct: 8, tTradedPct: 24, ctTradedPct: 21,
    avgPlayerKastPct: 71, ctEmpty4PlusOnPlantPct: 0, ctRetakeTrickleRatePct: 12, ctPostPlantSavePct: 24,
    evenOrUpCtSavePct: 0, avgPlayerAdr: 81, killsPerRound: 6.7, staresPer100Engagements: .3, timeToFirstDamageP50Ms: 390,
    whiffRatePct: 1, hsKillPct: 46, counterStrafePct: 84, smokeAchievedPct: 86, incendiaryAchievedPct: 90,
    flashAchievedPct: 40, teamFlashPct: .5, heAchievedPct: 55, utilAdrPerPlayer: 10.5, ctFarRetakeSprintPct: 88,
    ctFarRetakeKnifePct: 24, stuckEpisodes: 0, teamKills: 0, postRoundKills: 0, stepMsP50: .85,
    sameLaneClusteringPct: 5, quietTripleRatePct: 0, meanMapSpreadZones: 3, tacticalOptionDiversity: 24,
    forecastAnticipationPct: 40, macroVarietyCount: 8,
  };
  const eight = scoreCs2MatchRealism(base);
  assert.equal(eight.pillars.length, 8);
  const full = scoreCs2MatchRealism({ ...base, ctRotationResponsePct: 70, ctStaleCallLockPct: 1, ctEarlyMapPresencePct: 30,
    manDownIsolatedDeathPct: 25, manDownLostRoundSavePct: 40, fidelityRifling: .55, fidelitySniping: NaN, fidelityEntry: .4,
    fidelityUtility: .45, fidelityPositioning: .35 });
  assert.deepEqual(full.pillars.slice(0, 8).map(p => p.id), eight.pillars.map(p => p.id));
  assert.deepEqual(full.pillars.slice(8).map(p => p.id), ['adaptation', 'identity']);
  assert.equal(full.pillars[8].score, 100);
  assert.ok(!full.pillars[9].metrics.some(m => m.key === 'fidelitySniping'), 'a fidelity stat without a sample is left out');
  const locked = scoreCs2MatchRealism({ ...base, ctRotationResponsePct: 0, ctStaleCallLockPct: 30, ctEarlyMapPresencePct: 5,
    manDownIsolatedDeathPct: 80, manDownLostRoundSavePct: 0 });
  assert.ok(locked.pillars[8].score < 25, `a locked, static CT side scores low, got ${locked.pillars[8].score}`);
  assert.equal(cs2SpearmanRho([1, 2, 3, 4, 5, 6], [10, 20, 30, 40, 50, 60]), 1);
  assert.ok(Number.isNaN(cs2SpearmanRho([1, 2], [1, 2])));
});

test('2. a loss on a site fades and a re-held site is not fallen, so the caller can answer the other site', () => {
  const sim = makeSim(); live(sim); freeze(sim);
  const defenders = sim.actors.filter(a => !a.attacking), siteA = map.definition.sites.A, siteB = map.definition.sites.B;
  const [dead1, dead2, ...alive] = defenders;
  for (const d of [dead1, dead2]) { d.hp = 0; corpse(sim, d, sim.time - 2, siteA); }
  for (const a of alive) Object.assign(a, map.safePoint({ x: siteB.x, z: siteB.z }), { hp: 100 });
  assert.equal(sim.fallenDefenseSite(alive)?.site, 'A', 'two fresh losses with nobody on A: fallen');
  // The responders arrive: A is held again.
  for (const a of alive.slice(0, 2)) Object.assign(a, map.safePoint({ x: siteA.x + 1, z: siteA.z }));
  assert.equal(sim.fallenDefenseSite(alive), undefined, 'a defender standing on A holds it, whatever its assigned home');
  // Nobody there, but the losses are old: the evidence has faded.
  for (const a of alive) Object.assign(a, map.safePoint({ x: siteB.x, z: siteB.z }));
  for (const c of sim.corpses) c.at = sim.time - LIVE_FALLEN_SITE_MEMORY_SECONDS * 3;
  assert.equal(sim.fallenDefenseSite(alive), undefined, 'losses from long ago do not define the round');
  // A new loss on A (a fallen site is an event: re-dating old corpses is not one), but stronger fresh evidence on B:
  // the fallen-site call does not pre-empt the evaluator.
  for (const c of sim.corpses) c.at = sim.time - 2;
  const [dead3, ...rest] = alive; dead3.hp = 0; corpse(sim, dead3, sim.time - 1, siteA);
  assert.equal(sim.callFallenSiteRotation(rest[0], rest, { A: { strength: 0 }, B: { strength: 2.4 } }), false);
  assert.equal(sim.callFallenSiteRotation(rest[0], rest, { A: { strength: .2 }, B: { strength: 0 } }), true);
});

test('3. an assigned job is not charged its walk twice; discretionary plays still are', () => {
  const actor = { x: 0, z: 30, hp: 100, weapon: 'ak47' };
  const belief = { pressureAt: () => 0, pockets: [], signal: { A: 0, B: 0, Mid: 0 }, area: { A: 0, B: 0, Mid: 0 }, rotations: [], remaining: 5 };
  const near = { key: 'hold:near', kind: 'hold', point: { x: 1, z: 31 }, watch: { x: 1, z: 20 }, intent: 'hold', area: 'B' };
  const far = { key: 'assigned:territory', kind: 'assigned', point: { x: 0, z: 1 }, watch: { x: 0, z: -15 }, intent: 'map control', area: 'Mid' };
  const routeTo = point => ({ seconds: distance(actor, point) / 4.1 * 1.25, exposure: 0, path: [point] });
  const ctx = { actor, allies: [], belief, routeTo, baseValue: play => play === far ? 1.6 : 1.2, remaining: 90,
    initiative: .5, discipline: .7, crossfire: .5 };
  const charged = rankLiveTacticalPlays([near, far], ctx, map);
  assert.equal(charged[0].play.key, 'hold:near', 'without commitment the long walk loses to the nearby hold');
  const committed = rankLiveTacticalPlays([near, far], { ...ctx, committedTravel: play => play.key.startsWith('assigned:') ? 1 : 0 }, map);
  assert.equal(committed[0].play.key, 'assigned:territory', 'the team-priced job is taken');
});

test('4. outnumbered attackers weigh regrouping and saving by odds, clock, gear and stakes (properties)', () => {
  assert.equal(liveOutnumbered(5, 5), 0);
  assert.ok(liveOutnumbered(2, 4) > liveOutnumbered(4, 5) && liveOutnumbered(1, 4) > liveOutnumbered(2, 4));
  const pick = over => evaluateLiveTacticalOpportunities(attackCtx(over));
  const score = (over, kind) => pick(over).candidates.find(c => c.kind === kind)?.score ?? -Infinity;
  // Worse odds, a shorter clock and dearer weapons all pull toward saving; a decisive round (stakes) pulls away.
  const odds = [[5, 5], [4, 5], [3, 5], [2, 4], [1, 4]].map(([alive, enemies]) => score({ alive, enemies, remaining: 45 }, 'save'));
  for (let i = 1; i < odds.length; i++) assert.ok(odds[i] >= odds[i - 1], `save value rises as odds worsen: ${odds.map(v => v.toFixed(2))}`);
  const clock = [95, 70, 45, 30].map(remaining => score({ alive: 1, enemies: 4, remaining }, 'save'));
  for (let i = 1; i < clock.length; i++) assert.ok(clock[i] >= clock[i - 1], `save value rises as the clock runs down: ${clock.map(v => v.toFixed(2))}`);
  assert.ok(clock[3] > clock[0] + .5, 'a long clock leaves room to play for a pick');
  assert.ok(score({ alive: 1, enemies: 4, remaining: 40 }, 'save') > score({ alive: 1, enemies: 4, remaining: 40, gearValueRatio: .07 }, 'save') + 1, 'a rifle is worth more to keep than a pistol');
  assert.ok(score({ alive: 1, enemies: 4, remaining: 40 }, 'save') > score({ alive: 1, enemies: 4, remaining: 40, roundStakes: 2.2 }, 'save') + 1, 'a decisive round is played out more');
  const calling = save => evaluateAttackVsSaveEV({ alive: 2, enemies: 4, remaining: 50, travelSeconds: 12, plantSeconds: 3, utilityCount: 1,
    gearValueRatio: .9, roundStakes: 1, economyPriority: .8, aggression: .5, saveCalling: save }).saveScore;
  assert.ok(calling(.9) > calling(.1), "the caller's own save tendency leans the call");
  // Being outnumbered and scattered raises regrouping; contact without support costs more than when even.
  assert.ok(score({ alive: 2, enemies: 4, remaining: 80 }, 'regroup') > score({ alive: 4, enemies: 4, remaining: 80 }, 'regroup') + .5);
  assert.ok(score({ alive: 2, enemies: 4, remaining: 80 }, 'contact') < score({ alive: 2, enemies: 2, remaining: 80 }, 'contact'));
  const leaning = regroup => score({ alive: 2, enemies: 4, remaining: 80, identity: { ...attackCtx({}).identity, regroup } }, 'regroup');
  assert.ok(leaning(.9) > leaning(.1) + .3, "outnumbered, a caller who reorganises scattered teammates values the regroup more");
  // Physical invariants: nobody to regroup with when alone; no plant fits a clock shorter than the walk.
  assert.equal(pick({ alive: 1, enemies: 3 }).candidates.find(c => c.kind === 'regroup').eligible, false);
  assert.equal(evaluateAttackVsSaveEV({ alive: 2, enemies: 2, remaining: 6, travelSeconds: 12, plantSeconds: 3, utilityCount: 0,
    gearValueRatio: .9, roundStakes: 1, economyPriority: .8, aggression: .5 }).hopeless, true);
});

test('5. a saver picks its own spot from the nav graph, away from known defenders and apart from teammates', () => {
  const sim = makeSim(); live(sim); freeze(sim);
  const ts = sim.actors.filter(a => a.attacking);
  const [p, mate] = ts;
  Object.assign(p, map.safePoint({ x: -10, z: -8 }), { hp: 100 });
  Object.assign(mate, map.safePoint({ x: -9, z: -8 }), { hp: 100 });
  const known = [{ x: -16, z: -16, certainty: .9, age: 1 }];
  const routeTo = point => ({ seconds: distance(p, point) / 4.1, exposure: 0, path: [point] });
  const danger = map.definition.sites.A;
  const spot = sim.chooseSaveSpot(p, danger, 24, known, ts, routeTo);
  assert.ok(spot, 'a spot is found');
  assert.ok(map.navNodes.some(n => n.x === spot.point.x && n.z === spot.point.z && (n.level ?? 'street') === (spot.point.level ?? 'street')),
    'the spot is a walkable nav-graph point, not an authored list entry');
  assert.ok(distance(spot.point, danger) >= 24);
  assert.ok(distance(spot.point, known[0]) > 10, 'it stays away from the defender it knows about');
  const mateSpot = sim.chooseSaveSpot(mate, danger, 24, known, ts, routeTo);
  assert.ok(distance(mateSpot.point, spot.point) > 2, 'savers spread out');
});

test('6. ledge drops come from the terrain, and any drop a bot takes shortens its own route (invariant)', () => {
  assert.equal(map.elevationDrops, undefined, 'no authored drop spots');
  const sim = makeSim(); live(sim); freeze(sim);
  const p = sim.actors[0];
  let drops = 0, checked = 0;
  for (const from of [{ x: 0, z: 4.2 }, { x: .6, z: 18.2 }, { x: 31.9, z: 16 }]) {
    for (let i = 0; i < map.navNodes.length; i += 9) {
      const goal = map.navNodes[i];
      const path = map.findPath(from, goal);
      if (!path.length) continue;
      Object.assign(p, { ...from, level: undefined, jumpY: map.terrain.groundHeight(from), goal, path });
      sim.ledgeScanAt.clear();
      const drop = sim.chooseLedgeDrop(p);
      checked++;
      if (!drop) continue;
      drops++;
      assert.ok(map.terrain.groundHeight(drop.landing) < map.terrain.groundHeight(from) - .7, 'a drop lands lower');
      assert.ok(distance(from, drop.landing) + map.pathLength(drop.landing, goal) < map.pathLength(from, goal), 'the drop shortens the walk');
    }
  }
  assert.ok(drops > 0 && drops < checked, `drops are taken for some goals and not others (${drops}/${checked})`);
});

test('7. Entry sets how ready a player is when swinging an angle; an average rating keeps the old timing', async () => {
  const { computeLiveAnticipationReadiness: ready } = await import('./fps/fpsLiveGunplay.ts');
  const swing = skill => ready({ angularError: 1, isPeekingContact: true, peekingSkill: skill }).reactionScale;
  assert.ok(Math.abs(swing(.5) - (1 - .18 * .52)) < 1e-9, 'average peekers keep the previous readiness');
  assert.ok(swing(1) < swing(.5) && swing(.5) < swing(0), 'better entry players are readier as their own swing opens');
  const informed = ready({ angularError: 1, isPreAimedContact: true }).reactionScale;
  assert.ok(Math.abs(informed - (1 - .18 * .52)) < 1e-9, 'contact placed by information is the same for everyone');
});

test('8. Positioning sets how strongly a player avoids spots exposed to likely enemies; average is unchanged', () => {
  const actor = { x: 0, z: 30, hp: 100, weapon: 'ak47' };
  const pocket = { point: { x: 0, z: 10 }, confidence: .9, lane: 'Mid', area: 'Mid', arrivalSeconds: 3 };
  const belief = { pressureAt: () => 0, pockets: [pocket], signal: { A: 0, B: 0, Mid: 0 }, area: { A: 0, B: 0, Mid: 0 }, rotations: [], remaining: 5 };
  // Two nav-graph spots at similar range from the likely enemy pocket: one in plain view of it, one behind cover.
  const ring = map.navNodes.filter(n => !n.level && distance(n, pocket.point) > 9 && distance(n, pocket.point) < 18);
  const seen = ring.find(n => map.sightline(n, pocket.point));
  const hidden = seen && ring.find(n => !map.sightline(n, pocket.point) && Math.abs(distance(n, pocket.point) - distance(seen, pocket.point)) < 2);
  assert.ok(seen && hidden, 'fixture: one spot sees the pocket, one does not');
  const exposed = { key: 'hold:exposed', kind: 'hold', point: seen, watch: pocket.point, intent: 'open', area: 'Mid' };
  const covered = { key: 'hold:covered', kind: 'hold', point: hidden, watch: pocket.point, intent: 'cover', area: 'Mid' };
  const routeTo = point => ({ seconds: distance(actor, point) / 4.1, exposure: 0, path: [point] });
  const gap = positioning => {
    const ranked = rankLiveTacticalPlays([exposed, covered], { actor, allies: [], belief, routeTo, baseValue: () => 1, remaining: 90,
      initiative: .5, discipline: .7, crossfire: .5, positioning }, map);
    const score = key => ranked.find(r => r.play.key === key)?.score ?? -Infinity;
    return score('hold:covered') - score('hold:exposed');
  };
  assert.ok(gap(1) > gap(.5) && gap(.5) > gap(0), `positioning orders the preference for the covered spot: ${gap(0)}, ${gap(.5)}, ${gap(1)}`);
});

test('9. a bot stranded on a platform no route leaves drops off it; a bot standing still on purpose does not', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `strand-${i}`, name: `Op ${i}`,
    stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const blue = cards.slice(0, 5), red = cards.slice(5);
  const sim = new FpsLiveSimulation(blue, red, 101, createFpsIdentityContext(blue, red), { mapId: 'fontessa', exhibitionMap: true });
  live(sim); freeze(sim);
  const p = sim.actors.find(a => a.attacking), platform = { x: 31.1, z: -18.4 }, goal = { x: 22, z: 18 };
  const floor = sim.map.terrain.groundHeight(platform);
  assert.ok(floor > .75 && !Number.isFinite(sim.map.pathLength(platform, goal)), 'fixture: a raised spot with no route out');
  Object.assign(p, { ...platform, level: undefined, jumpY: floor, goal, path: [] });
  sim.ledgeScanAt.clear();
  const down = sim.chooseLedgeDrop(p);
  assert.ok(down && Number.isFinite(sim.map.pathLength(down.landing, goal)), 'the stranded bot finds a landing with a way on');
  // Holding still at its own goal on the same platform: no reason to jump.
  Object.assign(p, { goal: { ...platform }, path: [] });
  sim.ledgeScanAt.clear();
  assert.equal(sim.chooseLedgeDrop(p), undefined);
});
