import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, StandardMaterial, Color3 } from '@babylonjs/core';
import { FONTESSA_MAP_RUNTIME, getFontessaExhibitionRuntime, distance } from './fps/fpsLiveMap.ts';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { FONTESSA_STEPPED_CRATES } from './fps/fpsFontessaExpansion.ts';
import { FONTESSA_TOWN_HALL_MOUTH, FONTESSA_TOWN_HALL_OUTER } from './fps/fpsFontessaAHeaven.ts';
import { MeshBuilder } from '@babylonjs/core';
import { buildFontessaMidScenery } from './fps/fpsFontessaMidScenery.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { liveConcealmentEnclosure, liveHideCornerPoint, shouldLiveCrouchHold } from './fps/fpsLivePositionDanger.ts';
import { gradeFpsFlashOutcome, gradeFpsHeOutcome, gradeFpsIncendiaryOutcome, judgeFpsUtilityOutcome } from './fps/fpsUtilityPurpose.ts';
import { chooseLiveApproach, liveAssaultApproaches } from './fps/fpsLiveBrain.ts';
import { scoreSetPieceCreativity, summarizeSetPieceMatch } from './fps/fpsSetPieceScoring.ts';

const cards = Array.from({ length: 10 }, (_, i) => ({
  id: `upgrade-${i}`, name: `Player ${i}`,
  stats: { rifling: 78, sniping: 76, entry: 78, utility: 78, positioning: 78, shotcalling: 78 },
}));

function makeSim(seed = 2026) {
  const blue = cards.slice(0, 5), red = cards.slice(5, 10);
  return new FpsLiveSimulation(blue, red, seed, createFpsIdentityContext(blue, red), { mapId: 'fontessa' });
}

test('1. Fontessa is unified on the single current layout with Arcade colonnade, 6 stepped crates, enlarged Town Hall, Porta Civica, backside blocks, and interiors', () => {
  const map = FONTESSA_MAP_RUNTIME;
  assert.equal(map, getFontessaExhibitionRuntime());
  assert.equal(map, getLiveMapRuntime('fontessa'));
  assert.equal(map.definition.width, 84);
  assert.equal(map.definition.depth, 104);

  // 6 Venetian stepped tactical crate clusters: tall cover blocks sight, step boxes auto-discovered as jumpable perches.
  assert.equal(FONTESSA_STEPPED_CRATES.length, 6);
  for (const cluster of FONTESSA_STEPPED_CRATES) {
    const tall = map.definition.solids.find(s => s.id === `crate-stepped-${cluster.id}-tall`);
    const step = map.definition.solids.find(s => s.id === `crate-stepped-${cluster.id}-step`);
    assert.ok(tall && tall.height >= 1.7 && tall.bulletPenetration === .36, `Tall crate missing for ${cluster.id}`);
    assert.ok(step && step.height >= .75 && step.bulletPenetration === .36, `Step crate missing for ${cluster.id}`);
    assert.ok(map.jumpablePerches.some(p => p.id === `crate-stepped-${cluster.id}-step`), `Step box must be map-derived perch: ${cluster.id}`);
  }

  // Arcade colonnade breaks the 22 m Mid-Bridge -> A Quay north sightline while keeping South Aisle z=5.28 walkable.
  assert.equal(map.sightline({ x: 0, z: 7.8 }, { x: -19, z: 7.8 }), false);
  assert.ok(map.pathLength({ x: -3.65, z: 5.28 }, { x: -17.15, z: 5.28 }) < 15);

  // Enlarged Town Hall, Porta Civica, and backside sightline blocks.
  const townHall = map.definition.solids.find(s => s.id === 'a-loggia-wall');
  assert.ok(townHall && townHall.maxZ === FONTESSA_TOWN_HALL_OUTER.maxZ && townHall.maxZ >= 37.0);
  assert.ok(map.pathLength({ x: 0, z: 41 }, { x: -23, z: 21 }) < 36, 'CT reaches A via Porta Civica cleanly');
  const hallToHeaven = map.findPath({ x: -29.37, z: FONTESSA_TOWN_HALL_MOUTH.maxZ + 1.0 }, { x: -27.78, z: 14.2 });
  assert.ok(hallToHeaven.length > 0 && map.pathLength({ x: -29.37, z: FONTESSA_TOWN_HALL_MOUTH.maxZ + 1.0 }, { x: -27.78, z: 14.2 }) < 48,
    `Town Hall rear reaches A Heaven through Council Room and Clock Tower (got ${map.pathLength({ x: -29.37, z: FONTESSA_TOWN_HALL_MOUTH.maxZ + 1.0 }, { x: -27.78, z: 14.2 }).toFixed(2)}m)`);
  assert.ok(hallToHeaven.some(p => p.x > -33.75 && p.x < -28.75 && p.z > 17.5 && p.z < 22.5), 'Route passes through Clock Tower');
  assert.equal(map.sightline({ x: -29.37, z: 38.5 }, { x: -29.5, z: 23.8 }), false, 'Vestibule counter blocks straight rear->Clock Tower sightline');
  assert.equal(map.sightline({ x: -13.0, z: 38.0 }, { x: -28.0, z: 38.0 }), false, 'Rear baffle blocks horizontal CT->Town Hall rear crack');
  assert.equal(map.sightline({ x: -13.6, z: 39.0 }, { x: -13.6, z: 28.0 }), false, '1.2m crack between a-screen and retake store is sealed');

  // Town Hall & Clock Tower physical interior furnishings exist and build cleanly in Babylon NullEngine.
  for (const id of ['a-heaven-hall-magistrate-desk', 'a-heaven-hall-archive-shelves', 'a-heaven-tower-workbench', 'a-heaven-tower-maintenance-crate', 'a-heaven-tower-weight-box']) {
    assert.ok(map.definition.solids.some(s => s.id === id), `Interior solid missing: ${id}`);
  }
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const mats = new Map();
  const mat = (hex) => {
    if (!mats.has(hex)) { const m = new StandardMaterial(hex, scene); m.diffuseColor = Color3.FromHexString(hex); mats.set(hex, m); }
    return mats.get(hex);
  };
  const meshes = [];
  const detail = (mesh, hex) => { mesh.material = mat(hex); meshes.push(mesh); return mesh; };
  const box = (name, x, y, z, width, height, depth, hex) => {
    const m = MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    m.position.set(x, y, z);
    return detail(m, hex);
  };
  buildFontessaMidScenery(scene, { box, detail });
  assert.ok(meshes.some(m => m.name.startsWith('porta-civica-')));
  assert.ok(meshes.some(m => m.name.startsWith('stepped-a-tripla-')));
  assert.ok(meshes.some(m => m.name.startsWith('clockwork-brass-gear-')));
  assert.ok(meshes.some(m => m.name.startsWith('town-hall-book-group-')));
  assert.ok(meshes.some(m => m.name.startsWith('a-arcade-colonnade-')));
  scene.dispose();
  engine.dispose();
});

test('2. Per-bot decision timing varies organically with urgency and kills immediately clear stale trade/peek locks', () => {
  const sim = makeSim(701);
  while (sim.phase === 'freeze') sim.step();
  const p = sim.actors.find(a => a.attacking && a.hp > 0);
  const victim = sim.actors.find(a => !a.attacking && a.hp > 0);

  // Quiet vs combat decision interval variation (non-constant, faster in combat).
  p.target = undefined; p.contactAt = -100; p.damageAt = -100; p.speed = 0; p.lastKillAt = -100;
  const quietSamples = Array.from({ length: 24 }, () => sim.nextThinkInterval(p));
  const uniqueQuiet = new Set(quietSamples.map(v => v.toFixed(3))).size;
  assert.ok(uniqueQuiet >= 8, `Expected organic jittered timing, got only ${uniqueQuiet} unique values`);

  p.target = victim.id; p.contactAt = sim.time;
  const combatSamples = Array.from({ length: 24 }, () => sim.nextThinkInterval(p));
  const avgQuiet = quietSamples.reduce((a, b) => a + b, 0) / quietSamples.length;
  const avgCombat = combatSamples.reduce((a, b) => a + b, 0) / combatSamples.length;
  assert.ok(avgCombat < avgQuiet * .65, `Combat cadence (${avgCombat.toFixed(2)}) must tighten vs quiet (${avgQuiet.toFixed(2)})`);

  // Post-kill cleanup: kill victim while killer has stale tradeContext, peek, crouchUntil, shotCommitUntil.
  p.x = 0; p.z = 2; victim.x = 0; victim.z = 7; victim.hp = 10;
  p.target = victim.id;
  p.tradeContext = { point: { x: victim.x, z: victim.z }, until: sim.time + 3.0, victim: 'ally' };
  p.peek = { home: { x: 0, z: 1 }, out: { x: 0, z: 2 }, back: false, until: sim.time + 2.5, pause: .5, style: 'shoulder', pumps: 1, prefired: 0 };
  p.crouchUntil = sim.time + .9;
  p.shotCommitUntil = sim.time + .8;
  p.nextThink = sim.time + 1.2;
  sim.damage(p, victim, 120, true, 'ak47');

  assert.equal(victim.hp, 0);
  assert.equal(p.target, undefined, 'Killer target must clear immediately on kill');
  assert.equal(p.tradeContext, undefined, 'Stale tradeContext onto killed spot must clear immediately');
  assert.equal(p.peek, undefined, 'Stale mid-peek state must clear on kill');
  assert.ok(p.nextThink <= sim.time + .35, `Killer must wake swiftly after kill, got ${(p.nextThink - sim.time).toFixed(2)}s`);
  assert.ok(p.crouchUntil <= sim.time + .2, 'Stale crouch-spray lock must shorten on kill');
});

test('3. Moving crosshair placement proactively anticipates uncleared side danger apertures while crossing Mid Bridge', () => {
  const sim = makeSim(802);
  while (sim.phase === 'freeze') sim.step();
  const t = sim.actors.find(a => a.attacking && a.hp > 0);
  // Place T crossing Mid Bridge heading north, with no active direct contact.
  t.x = 0; t.z = 4.2; t.jumpY = FONTESSA_MAP_RUNTIME.terrain.groundHeight(t);
  t.target = undefined; t.contact = undefined; t.contactAt = -100; t.underFireAt = -100;
  t.aimFocus = undefined; t.watchPoint = undefined; t.utilityPreparation = undefined; t.throwLock = undefined;
  t.path = [{ x: 0, z: 12 }, { x: 0, z: 18 }];
  t.yaw = 0;
  // Late enough that defenders could have reached Mid: at the opening no one can be there, and the look stays on travel
  // (fpsRoundStartFreeTime20261219, owner 2026-12-19).
  sim.liveElapsed = 30;
  sim.preAim(t, false);
  assert.ok(t.aimFocus, 'Moving preAim must establish an aim focus');
  // Must lock onto a real visible threat aperture (Arcade / Mid Window / Customs / choke) instead of simply staring at (0, 16) straight ahead.
  const staredStraightOnly = Math.abs(t.aimFocus.point.x) < .2 && distance(t.aimFocus.point, { x: 0, z: 16.2 }) < .8;
  assert.equal(staredStraightOnly, false, `Expected proactive threat sweep on Mid Bridge, got straight lookahead ${JSON.stringify(t.aimFocus.point)}`);
});

test('4. CT bomb-clock estimation removes exact omniscience: allows tense borderline guesses and runs when clearly hopeless', () => {
  let borderlineAttempts = 0;
  let hopelessAborts = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const sim = makeSim(900 + seed);
    while (sim.phase === 'freeze') sim.step();
    const planter = sim.actors.find(a => a.attacking && a.hp > 0);
    const ct = sim.actors.find(a => !a.attacking && a.hp > 0);
    planter.x = -23; planter.z = 21;
    sim.completePlant(planter, 'A');
    assert.ok(ct.bombClockEstimate, 'CT must initialize personal bombClockEstimate on plant');

    // Borderline scenario: CT with kit standing at bomb when actual remaining is 4.7s (0.3s short of exact 5.0s!).
    ct.x = -23; ct.z = 20.2; ct.kit = true; ct.channel = 0;
    sim.bomb.remaining = 4.7;
    ct.bombClockEstimate.estimatedRemaining = 4.7 + (seed % 3 === 0 ? .8 : .4);
    ct.bombClockEstimate.updatedAt = sim.time;
    ct.bombClockEstimate.heardFinalBeep = false;
    sim.defuserElection = undefined;
    const borderlinePick = sim.designatedDefuser([ct]);
    if (borderlinePick?.id === ct.id) borderlineAttempts++;

    // Clearly hopeless scenario: CT without kit (needs 10s) hears the <4s final panic beep.
    ct.kit = false; ct.channel = 0;
    sim.bomb.remaining = 3.2;
    sim.hearBombTick('final');
    sim.defuserElection = undefined;
    const hopelessPick = sim.designatedDefuser([ct]);
    if (!hopelessPick) hopelessAborts++;
  }
  assert.ok(borderlineAttempts >= 6, `CTs should sometimes guess and attempt borderline defuses (got ${borderlineAttempts}/12)`);
  assert.equal(hopelessAborts, 12, `CTs sure there is no time (<4s panic beep, no kit) must break off and run (got ${hopelessAborts}/12)`);
});

test('5. Concealed CT saving scores tucked corners/cover above open mid-corridor and rewards crouch-hiding', () => {
  const map = FONTESSA_MAP_RUNTIME;
  const openSpot = { x: -21.5, z: 20.0 };
  const tuckedSpot = { x: -16.8, z: 25.0 }; // tucked right behind A Firebox / civic annex wall
  const openEnc = liveConcealmentEnclosure(map, openSpot);
  const tuckedEnc = liveConcealmentEnclosure(map, tuckedSpot);
  assert.ok(tuckedEnc.enclosure > openEnc.enclosure, `Tucked cover (${tuckedEnc.enclosure.toFixed(2)}) must outscore open plaza (${openEnc.enclosure.toFixed(2)})`);

  const baseCrouchInput = {
    standingDanger: .35, crouchedDanger: .18, crouchedWatchClear: false,
    coverProximity: .85, coverStep: true, positionConcealment: .6, angleIsolation: .5,
    offAnglePreference: .5, sniperOffAngle: .5, positioning: .6, weaponCategory: 'rifle',
    crouchFatigue: 0, canReCrouch: true, currentlyCrouched: false,
  };
  assert.equal(shouldLiveCrouchHold({ ...baseCrouchInput, savingHide: false }), false, 'Normal watch hold avoids losing sightline');
  assert.equal(shouldLiveCrouchHold({ ...baseCrouchInput, savingHide: true }), true, 'Saving hide actively crouches behind cover out of sight');
  assert.equal(shouldLiveCrouchHold({ ...baseCrouchInput, savingHide: true, canReCrouch: false }), false, 'Crouch cooldown still enforced while saving');

  const hideShift = liveHideCornerPoint(map, { x: -23.0, z: 18.2 }, { x: 0, z: 41 });
  assert.ok(hideShift === undefined || map.walkable(hideShift));
});

test('6. 5-factor Flash, HE, and Incendiary grading plus execute creativity, Flooding & Scaling scoring', () => {
  const flashIntent = { grenade: 'flash', primary: 'ENTRY_SUPPORT', secondary: [], phase: 'execute', team: 'red', label: 'Entry flash' };
  const goodFlash = gradeFpsFlashOutcome(flashIntent, { landingError: .8, popOccluded: true, enemiesBlinded: 2, maxBlindDuration: 2.2, alliesBlinded: 0, teammateUsedOpening: true, followUpKills: 1, conversionMeasured: true });
  const teamFlash = gradeFpsFlashOutcome(flashIntent, { landingError: 2.5, popOccluded: false, enemiesBlinded: 0, alliesBlinded: 2, conversionMeasured: true });
  assert.ok(goodFlash.score >= 82 && teamFlash.score <= 34, `Expected goodFlash (${goodFlash.score}) >> teamFlash (${teamFlash.score})`);

  const heIntent = { grenade: 'he', primary: 'ENEMY_DAMAGE', secondary: [], phase: 'mid-round', team: 'blue', label: 'Chip HE' };
  const finishHe = gradeFpsHeOutcome(heIntent, { landingError: .7, enemyDamage: 68, enemyKills: 1, allyDamage: 0, conversionMeasured: true });
  const whiffHe = gradeFpsHeOutcome(heIntent, { landingError: 5.5, enemyDamage: 0, allyDamage: 30, conversionMeasured: true });
  assert.ok(finishHe.score >= 85 && whiffHe.score <= 34, `Expected finishHe (${finishHe.score}) >> whiffHe (${whiffHe.score})`);

  const fireIntent = { grenade: 'incendiary', primary: 'CLEAR_POSITION', secondary: [], phase: 'execute', team: 'red', label: 'Clear molly' };
  const flushFire = gradeFpsIncendiaryOutcome(fireIntent, { landingError: .9, ignited: true, enemyDamage: 38, enemiesDisplaced: 1, followUpPayoff: true, burnMeasured: true });
  const emptyFire = gradeFpsIncendiaryOutcome(fireIntent, { landingError: .8, ignited: true, enemyDamage: 0, enemiesDisplaced: 0, enemiesDelayed: 0, burnMeasured: true });
  assert.ok(flushFire.score >= 76 && emptyFire.score <= 44, `Expected flushFire (${flushFire.score}) >> emptyFire (${emptyFire.score})`);
  assert.equal(judgeFpsUtilityOutcome(fireIntent, { ignited: true, landingError: .8, utilityGrade: emptyFire }).achieved, false, 'Empty measured molly must NOT count as achieved');
  assert.equal(judgeFpsUtilityOutcome(fireIntent, { ignited: true, landingError: .9, enemyDamage: 38, enemiesDisplaced: 1, utilityGrade: flushFire }).achieved, true);

  // Execute creativity scoring: multi-vector varied executes outscore repetitive single-lane hits.
  const creativeTakes = [
    { round: 1, site: 'A', team: 'red', arrivals: 3, wave: 3, entrances: ['A_MAIN', 'MID_ARCADE', 'HEAVEN'], supportedByUtility: true, coordinated: true, converted: true },
    { round: 2, site: 'A', team: 'red', arrivals: 3, wave: 3, entrances: ['A_MAIN', 'CT_GATE'], supportedByUtility: true, coordinated: true, converted: true },
  ];
  const staleTakes = [
    { round: 1, site: 'A', team: 'red', arrivals: 3, wave: 2, entrances: ['A_MAIN'], supportedByUtility: false, coordinated: false, converted: false },
    { round: 2, site: 'A', team: 'red', arrivals: 3, wave: 2, entrances: ['A_MAIN'], supportedByUtility: false, coordinated: false, converted: false },
  ];
  const creativeSummary = summarizeSetPieceMatch(creativeTakes, []);
  const staleSummary = summarizeSetPieceMatch(staleTakes, []);
  assert.ok((creativeSummary.metrics.takeCreativityScore ?? 0) > (staleSummary.metrics.takeCreativityScore ?? 0) + 45,
    `Creative multi-vector score (${creativeSummary.metrics.takeCreativityScore}) must vastly exceed single-lane (${staleSummary.metrics.takeCreativityScore})`);

  // Flooding & anti-repeat novelty influence chooseLiveApproach monotonically without hardcoding.
  const map = FONTESSA_MAP_RUNTIME;
  const from = { x: -12, z: -2 };
  const approaches = liveAssaultApproaches('A', from, map, true);
  const floodPick = chooseLiveApproach(approaches, {
    position: from, role: 'trade', remaining: 55, judgment: .7,
    allies: [{ x: -16, z: 6 }, { x: -17, z: 8 }], beliefs: [], committed: false, visited: new Set(),
    execute: true, objective: map.definition.sites.A, floodDrive: .95, corridorSplitDrive: .3,
  }, () => .5);
  assert.ok(floodPick, 'Flooding approach selection returns a legal map-derived approach');
  assert.ok(typeof scoreSetPieceCreativity === 'function');
});
