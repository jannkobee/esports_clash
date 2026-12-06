import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FpsLiveSimulation, LIVE_WEAPONS } from './fps/fpsLiveSimulation.ts';
import { LIVE_KNIFE } from './fps/fpsLiveWeapons.ts';
import { distance } from './fps/fpsLiveMap.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };

function createLiveSim(seed = 20261122) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `ninja-${seed}-${i}`,
    name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id,
      assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id),
      intensity: 0.6,
      roleSuitability: 0.6,
      familiarity: 0.5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const blue = cards.slice(0, 5);
  const red = cards.slice(5);
  const sim = new FpsLiveSimulation(blue, red, seed, identity, { mapId: 'fontessa' });
  Object.assign(sim, { phase: 'live', remaining: 90, time: 30, roundLiveAt: 10, attackTeam: 'red' });
  for (const a of sim.actors) {
    Object.assign(a, {
      hp: 0,
      nextSense: Infinity,
      nextThink: Infinity,
      nextShot: Infinity,
      reload: 0,
      reloadDuration: 0,
      reloadSilent: false,
      reloadRounds: 0,
    });
  }
  return sim;
}

test('Objective 1: Every reload is audible, uses full weapon.reload duration, sets reloadSilent === false, emits reload audio cue, and alerts nearby enemies', () => {
  const sim = createLiveSim(101);
  const lurkerT = sim.actors[5]; // red T
  const clutchT = sim.actors[6]; // red T
  const listenerCt = sim.actors[0]; // blue CT nearby

  // Configure 1v1 clutch + lurker role + partial magazine (all conditions that previously triggered silent reload)
  Object.assign(lurkerT, {
    hp: 100,
    attacking: true,
    role: 'lurker',
    roundDuty: { duty: 'lurker', base: 'lurker', since: 10, reason: 'Lurk test' },
    x: 10,
    z: 10,
    jumpY: 0,
    weapon: 'ak47',
    equipped: 'ak47',
    ammo: 12,
    reserve: 90,
    reload: 0,
    weaponReady: 0,
  });
  lurkerT.tendencies.silentMovement = 99;

  Object.assign(listenerCt, {
    hp: 100,
    attacking: false,
    x: 16,
    z: 10,
    jumpY: 0,
    weapon: 'm4a1_s',
    equipped: 'm4a1_s',
    ammo: 20,
    reserve: 60,
    seenAt: -100,
    pendingCues: [],
  });

  sim.drainAudioCues();
  sim.beginReload(lurkerT);

  assert.equal(lurkerT.reloadSilent, false, 'Lurker reload with ammo remaining in 1v1 clutch must set reloadSilent === false');
  assert.equal(lurkerT.reloadDuration, LIVE_WEAPONS.ak47.reload, 'Reload duration must equal standard weapon.reload (no 1.55x silent multiplier)');
  assert.equal(lurkerT.reload, LIVE_WEAPONS.ak47.reload, 'Active reload timer must start at standard weapon.reload');

  const cues = sim.drainAudioCues();
  const reloadCue = cues.find(c => c.kind === 'reload');
  assert.ok(reloadCue, 'beginReload must always emit { kind: "reload" } in drainAudioCues()');
  assert.equal(reloadCue.x, lurkerT.x);
  assert.equal(reloadCue.z, lurkerT.z);

  // Advance a few ticks so listener processes pendingCues and lurker updates action string
  for (let i = 0; i < 10; i++) sim.step();
  const heardReload = listenerCt.intel.contacts.some(c => c.source === 'reload')
    || listenerCt.pendingCues.some(c => c.contact.source === 'reload');
  assert.equal(heardReload, true, 'Nearby enemy within 17m must receive a lawful reload sound contact via hear(..., "reload")');
  assert.equal(
    lurkerT.action.includes('Silent reload'),
    false,
    `Action string must never read Silent reloading (got "${lurkerT.action}")`,
  );

  // Also test second weapon (USP-S) in cover
  Object.assign(clutchT, {
    hp: 100,
    attacking: true,
    role: 'caller',
    x: -10,
    z: -10,
    jumpY: 0,
    weapon: 'glock',
    equipped: 'glock',
    ammo: 5,
    reserve: 120,
    reload: 0,
    weaponReady: 0,
  });
  sim.beginReload(clutchT);
  assert.equal(clutchT.reloadSilent, false);
  assert.equal(clutchT.reloadDuration, LIVE_WEAPONS.glock.reload);
  const glockCues = sim.drainAudioCues();
  assert.ok(glockCues.some(c => c.kind === 'reload'), 'Pistol reload with ammo left must also emit a reload audio cue');
});

test('Objective 2: Starting CT defuse stamps bomb.defuseStartedAt & defusing, emits defuse sound indicator, and alerts Ts within hearing range', () => {
  const sim = createLiveSim(202);
  const defuser = sim.actors[0]; // blue CT
  const nearT = sim.actors[5];   // red T 14m away behind smoke/cover
  const midT = sim.actors[6];    // red T 21m away through wall
  const farT = sim.actors[7];    // red T 35m away out of range

  const smoke = { id: 7001, x: 20, y: 0, z: 24, radius: 3.8, startedAt: 28, expires: 46 };
  sim.smokes = [smoke];
  sim.bomb = { status: 'planted', site: 'B', x: 20, z: 24, remaining: 25 };

  Object.assign(defuser, {
    hp: 100,
    attacking: false,
    kit: true,
    x: 20.1,
    z: 24.0,
    jumpY: 0,
    crouch: true,
    speed: 0,
    vx: 0,
    vz: 0,
    weapon: 'm4a1_s',
    equipped: 'm4a1_s',
    smoke: 0,
    channel: 0,
    fakeDefuseDone: true,
  });

  Object.assign(nearT, {
    hp: 100,
    attacking: true,
    x: 26.5,
    z: 24.5,
    jumpY: 0,
    speed: 0,
    vx: 0,
    vz: 0,
    weapon: 'ak47',
    equipped: 'ak47',
    ammo: 30,
    reserve: 90,
    knownSmokes: [],
    nextThink: sim.time + 5,
  });

  Object.assign(midT, {
    hp: 100,
    attacking: true,
    x: 20,
    z: 4.0, // 20m away through walls (<= 22m wall hearing threshold)
    jumpY: 0,
    speed: 0,
    vx: 0,
    vz: 0,
    weapon: 'ak47',
    equipped: 'ak47',
    ammo: 30,
    reserve: 90,
    nextThink: sim.time + 5,
  });

  Object.assign(farT, {
    hp: 100,
    attacking: true,
    x: -20,
    z: -20,
    jumpY: 0,
    speed: 0,
    vx: 0,
    vz: 0,
    weapon: 'ak47',
    equipped: 'ak47',
    ammo: 30,
    reserve: 90,
    nextThink: sim.time + 5,
  });

  sim.drainAudioCues();
  // The defuser first looks down at the device by hand (2026-12-05 rule); the cable connects once the view is on it.
  let steps = 0;
  do { sim.step(); steps++; } while (sim.snapshot().bomb.defuseStartedAt === undefined && steps < 60);

  const snap = sim.snapshot();
  assert.ok(snap.bomb.defuseStartedAt !== undefined, 'Snapshot bomb must stamp defuseStartedAt when CT begins defusing');
  assert.ok(steps > 1, 'The defuse cannot start before the defuser has looked down at the device');
  assert.ok(defuser.pitch < -0.8, `The defuser looks down at the device (pitch ${defuser.pitch})`);
  assert.equal(snap.bomb.defusing, true, 'Snapshot bomb must report defusing: true while CT is defusing');

  const cues = sim.drainAudioCues();
  const defuseCue = cues.find(c => c.kind === 'bombDefuse' && c.phase === 'start');
  assert.ok(defuseCue, 'Defuse start must emit a bombDefuse start audio cue');

  assert.equal(nearT.heardDefuseAt, sim.time, 'Nearby T must have heardDefuseAt stamped');
  assert.equal(midT.heardDefuseAt, sim.time, 'T within 22m through walls/smoke must have heardDefuseAt stamped');
  assert.equal(farT.heardDefuseAt, undefined, 'Distant T outside hearing range must not be alerted');

  const soundContact = nearT.intel.contacts.find(c => c.key === 'sound:defuse');
  assert.ok(soundContact, 'Alerted T must receive lawful sound:defuse contact at planted bomb coordinates');
  assert.equal(soundContact.x, 20);
  assert.equal(soundContact.z, 24);
  assert.ok(soundContact.confidence >= 0.95);
  assert.ok(nearT.knownSmokes.some(s => s.id === smoke.id), 'Alerted T must auto-detect the smoke cloud covering the planted bomb');

  // Verify 3D Viewer & Broadcast HUD wire-up for defuse sound indicator
  const viewerSrc = readFileSync(resolve('src/fps/fpsLiveViewer.ts'), 'utf8');
  const broadcastSrc = readFileSync(resolve('src/components/FpsLiveBroadcast.tsx'), 'utf8');
  assert.ok(viewerSrc.includes('defuse-sound-wave-outer'), '3D viewer must render acoustic defuse sound-wave rings');
  assert.ok(broadcastSrc.includes('DEFUSE SOUND ALERT'), 'Broadcast HUD must render DEFUSE SOUND ALERT indicator');
});

test('Scenario A (Ninja Defuse Smoke-Spam): T hears defuse inside bomb smoke, turns toward smoked bomb, spams through smoke, and damages/eliminates the ninja defuser', () => {
  const sim = createLiveSim(303);
  const defuser = sim.actors[0]; // blue CT ninja defusing in smoke
  const spammer = sim.actors[5]; // red T holding outside smoke

  const smoke = { id: 8001, x: 20, y: 0, z: 24, radius: 3.8, startedAt: 28, expires: 48 };
  sim.smokes = [smoke];
  sim.bomb = { status: 'planted', site: 'B', x: 20, z: 24, remaining: 24 };

  Object.assign(defuser, {
    hp: 100,
    armor: 100,
    attacking: false,
    kit: false,
    x: 20.1,
    z: 24.0,
    jumpY: 0,
    jump: false,
    crouch: true,
    speed: 0,
    vx: 0,
    vz: 0,
    weapon: 'm4a1_s',
    equipped: 'm4a1_s',
    ammo: 20,
    reserve: 60,
    smoke: 0,
    channel: 0,
    fakeDefuseDone: true,
    halfDefuseDone: true,
    knownSmokes: [smoke],
    goal: { x: 20.1, z: 24.0 },
    path: [],
  });

  // Start spammer facing 90 degrees away from the bomb with only 18 rounds (and test low-ammo spam too)
  Object.assign(spammer, {
    hp: 100,
    armor: 100,
    attacking: true,
    role: 'trade',
    weapon: 'ak47',
    equipped: 'ak47',
    ammo: 18,
    reserve: 60,
    x: 26.4,
    z: 24.8,
    jumpY: 0,
    jump: false,
    crouch: false,
    speed: 0,
    vx: 0,
    vz: 0,
    stillSince: 10,
    yaw: 0, // facing +z, perpendicular to the bomb at (20, 24)!
    pitch: 0,
    nextSense: sim.time,
    nextThink: sim.time,
    nextShot: sim.time,
    knownSmokes: [], // will auto-detect bomb smoke on defuse sound
    goal: { x: 26.4, z: 24.8 },
    path: [],
  });

  let shotsFired = 0;
  let defuserDamaged = false;
  for (let i = 0; i < 95 && defuser.hp > 0; i++) {
    const beforeAmmo = spammer.ammo;
    sim.step();
    if (spammer.ammo < beforeAmmo) shotsFired += beforeAmmo - spammer.ammo;
    if (defuser.hp < 100) defuserDamaged = true;
  }

  assert.ok(shotsFired >= 5, `T must fire sustained smoke-spam spray into the bomb footprint (fired ${shotsFired} shots)`);
  assert.equal(defuserDamaged, true, `T smoke-spamming the bomb must damage/eliminate the crouched ninja defuser (defuser hp=${defuser.hp})`);
  assert.ok(defuser.hp < 100, 'Ninja defuser inside smoke must take bullet damage from T smoke spam');
});

test('Scenario B (Ninja Defuse Melee / Knife Counter): Nearby T with sniper or low/no ammo rushes into bomb smoke with knife and melees the ninja defuser', () => {
  const sim = createLiveSim(404);
  const defuser = sim.actors[0]; // blue CT ninja defusing in smoke
  const rusher = sim.actors[5];  // red T nearby with empty primary / sniper

  const smoke = { id: 8002, x: 20, y: 0, z: 24, radius: 3.8, startedAt: 28, expires: 48 };
  sim.smokes = [smoke];
  sim.bomb = { status: 'planted', site: 'B', x: 20, z: 24, remaining: 24 };

  Object.assign(defuser, {
    hp: 100,
    armor: 100,
    attacking: false,
    kit: false,
    x: 20.08,
    z: 24.0,
    jumpY: 0,
    jump: false,
    crouch: true,
    speed: 0,
    vx: 0,
    vz: 0,
    weapon: 'm4a1_s',
    equipped: 'm4a1_s',
    ammo: 20,
    reserve: 60,
    smoke: 0,
    channel: 0,
    fakeDefuseDone: true,
    halfDefuseDone: true,
    knownSmokes: [smoke],
    goal: { x: 20.08, z: 24.0 },
    path: [],
  });

  // Rusher is 5.2m away with 0 primary ammo (and reserve > 0 so previously they would have started reloading instead of rushing!)
  Object.assign(rusher, {
    hp: 100,
    armor: 100,
    attacking: true,
    role: 'entry',
    weapon: 'ak47',
    equipped: 'ak47',
    ammo: 0,
    reserve: 60,
    x: 20.0,
    z: 29.2,
    jumpY: 0,
    jump: false,
    crouch: false,
    speed: 0,
    vx: 0,
    vz: 0,
    yaw: Math.PI,
    pitch: 0,
    nextSense: sim.time,
    nextThink: sim.time,
    nextShot: sim.time,
    knownSmokes: [],
    goal: { x: 20.0, z: 29.2 },
    path: [],
  });

  let drewKnife = false;
  let slashedSmoke = false;
  let meleeDamagedDefuser = false;

  for (let i = 0; i < 95 && defuser.hp > 0; i++) {
    sim.step();
    if (rusher.equipped === 'knife') drewKnife = true;
    if (rusher.action === 'Slashing bomb smoke' || rusher.action === 'Knife swing') slashedSmoke = true;
    if (defuser.hp < 100) meleeDamagedDefuser = true;
  }

  assert.equal(drewKnife, true, 'T countering ninja defuse at close range with 0 ammo must equip knife instead of reloading');
  assert.equal(slashedSmoke, true, 'T must rush into the bomb smoke and slash the bomb footprint');
  assert.equal(meleeDamagedDefuser, true, `T knife slash must connect with and damage/kill the ninja defuser (defuser hp=${defuser.hp}, dist=${distance(rusher, sim.bomb).toFixed(2)})`);
});
