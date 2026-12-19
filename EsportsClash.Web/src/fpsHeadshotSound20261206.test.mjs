// Headshots (owner, 6 December 2026): a short dry crack when the target survives, a deadly gush when it dies. The
// gunner and the player hit hear them at full volume wherever they are; anyone else hears them from the victim.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { LIVE_WEAPONS } from './fps/fpsLiveWeapons.ts';
import { FpsBroadcastAudio, HEADSHOT_CRACK_LAYERS, HEADSHOT_KILL_LAYERS } from './fps/fpsBroadcastAudio.ts';

const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
const cards = Array.from({ length: 10 }, (_, i) => ({ id: `hs-${i}`, name: `Player ${i}`, stats: { rifling: 80, positioning: 80, entry: 80, sniping: 80, utility: 80, shotcalling: 80 } }));
const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[i], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .6 }])), teams: { blue: { plan, coach, chemistry }, red: { plan, coach, chemistry } } };

// An audio engine with a running context and no loaded files, whose synthesized layers are recorded in order.
const recorder = () => {
  const audio = new FpsBroadcastAudio(), layers = [];
  Object.assign(audio, {
    getContext: () => ({ state: 'running', currentTime: 0 }),
    playTone: (_c, _w, at, dur, from, to, level, pan) => layers.push({ kind: 'tone', at, dur, from, to, level, pan }),
    playNoiseBurst: (_c, at, dur, pan, level, filter, from, to, _q, warm) => layers.push({ kind: 'noise', at, dur, from, to, level, pan, filter, warm }),
  });
  return { audio, layers };
};
test('weapon handling, near misses and surface hits retain direction and distinct layers', () => {
  const sound = (cue, x = 4) => {
    const { audio, layers } = recorder();
    audio.play({ x, z: 0, ...cue }, { x: 0, z: 0, yaw: 0 });
    return layers;
  };
  for (const weapon of Object.keys(LIVE_WEAPONS)) {
    const sounds = ['draw', 'feed', 'seat', 'rack'].map(phase => sound({ kind: 'handling', phase, weapon }));
    assert.ok(sounds.every(layers => layers.length >= 2 && layers.every(l => l.pan === 1 && l.level > 0)));
    assert.ok(sounds[3].some(l => l.at > .05), 'the action closes after the pull');
    assert.ok(sound({ kind: 'reload', weapon }).every(l => l.at < .1), 'later steps wait for their cue');
    assert.deepEqual(sound({ kind: 'handling', phase: 'draw', weapon }, 10), []);
  }
  assert.ok(sound({ kind: 'reload' }).length, 'old replays without weapon identity stay audible');
  const impacts = ['metal', 'wood', 'brick', 'concrete', 'stone', 'water', 'grass']
    .map(surface => sound({ kind: 'wallImpact', surface }, -5));
  assert.equal(new Set(impacts.map(layers => JSON.stringify(layers))).size, impacts.length);
  assert.ok(impacts.every(layers => layers.every(l => l.pan === -1)));
  assert.deepEqual(sound({ kind: 'nearMiss' }).map(l => l.kind), ['noise', 'noise']);
});

const fullVolume = (lethal) => (lethal ? HEADSHOT_KILL_LAYERS : HEADSHOT_CRACK_LAYERS).map((l) => l.level);
const headshot = (x, z, lethal = false) => ({ kind: 'impact', region: 'head', lethal, x, z, shooterId: 'shooter', victimId: 'victim' });

test('1. a hit records who fired and who was hit', () => {
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 1337, identity, { mapId: 'fontessa' });
  const shooter = sim.actors.find((a) => a.team === 'blue'), victim = sim.actors.find((a) => a.team === 'red');
  sim.drainAudioCues();
  sim.damage(shooter, victim, 20, true, 'ak47');
  sim.damage(shooter, victim, 10, false, 'ak47');
  const hits = sim.drainAudioCues().filter((c) => c.kind === 'impact');
  assert.deepEqual(hits.map((c) => [c.region, c.shooterId, c.victimId]), [['head', shooter.id, victim.id], ['body', shooter.id, victim.id]]);
});

test('2. the gunner hears it at full volume from any distance, from the victim\'s side', () => {
  for (const range of [5, 40, 120]) for (const lethal of [false, true]) {
    const { audio, layers } = recorder();
    audio.play(headshot(range, 0, lethal), { id: 'shooter', x: 0, z: 0, yaw: 0 });
    assert.deepEqual(layers.map((l) => l.level), fullVolume(lethal), `full volume at ${range} m`);
    assert.ok(layers.every((l) => l.pan > .9), 'the victim is to the gunner\'s right, so is the sound');
  }
});

test('3. the player hit hears it at full volume, centred', () => {
  // The drawn body the camera follows can be a step away from where the bullet landed.
  const { audio, layers } = recorder();
  audio.play(headshot(30, 30, true), { id: 'victim', x: 32, z: 30, yaw: 1.2 });
  assert.deepEqual(layers.map((l) => l.level), fullVolume(true));
  assert.ok(layers.every((l) => l.pan === 0));
});

test('4. anyone else hears it fade with distance from the victim, and not beyond 26 m', () => {
  const near = recorder(), far = recorder();
  near.audio.play(headshot(10, 0), { id: 'someone', x: 0, z: 0, yaw: 0 });
  far.audio.play(headshot(40, 0), { id: 'someone', x: 0, z: 0, yaw: 0 });
  assert.equal(near.layers.length, HEADSHOT_CRACK_LAYERS.length);
  assert.ok(near.layers.every((l, i) => l.level < fullVolume(false)[i] * .9), 'a bystander hears it quieter');
  assert.equal(far.layers.length, 0, 'a bystander 40 m away does not hear it');
  // Replays recorded before 6 December carry no ids: positional only.
  const old = recorder();
  old.audio.play({ kind: 'impact', region: 'head', lethal: false, x: 40, z: 0 }, { id: 'shooter', x: 0, z: 0, yaw: 0 });
  assert.equal(old.layers.length, 0);
  // Body hits stay positional, even for the gunner.
  const body = recorder();
  body.audio.play({ kind: 'impact', region: 'body', lethal: true, x: 40, z: 0, shooterId: 'shooter', victimId: 'victim' }, { id: 'shooter', x: 0, z: 0, yaw: 0 });
  assert.equal(body.layers.length, 0, 'a body hit 40 m away is not heard by the gunner');
});

test('5. a survived headshot is a short dry crack; a killing headshot is a longer deadly gush; both snap first', () => {
  const heard = (lethal) => { const { audio, layers } = recorder(); audio.play(headshot(2, 0, lethal), { id: 'shooter', x: 0, z: 0, yaw: 0 }); return layers; };
  const crack = heard(false), kill = heard(true), end = (layers) => Math.max(...layers.map((l) => l.at + l.dur));
  for (const layers of [crack, kill]) {
    const [snap] = layers;
    assert.ok(snap.kind === 'noise' && snap.at === 0 && snap.filter === 'highpass' && snap.from >= 4000 && snap.dur <= .02, 'a bright skull snap opens it');
    assert.ok(layers.every((l) => l.at >= snap.at), 'nothing comes before the snap');
    // Owner decision (5 December 2026): no metallic helmet ping.
    assert.ok(!layers.some((l) => l.kind === 'tone' && l.from >= 1000), 'no tone rings like metal');
  }
  assert.deepEqual(crack[0], kill[0], 'the same snap, so a headshot is known at once');
  assert.ok(end(crack) <= .2, 'the crack is over in 0.2 s, so the hits of a spray do not pile up');
  assert.ok(!crack.some((l) => l.warm), 'the crack is dry');
  assert.ok(end(kill) > end(crack) + .2 && end(kill) <= .6, 'the kill lasts longer, but not past 0.6 s');
  assert.ok(kill.some((l) => l.kind === 'tone' && l.from <= 70), 'a deep punch under the kill');
  const gush = kill.filter((l) => l.kind === 'noise' && l.warm && l.filter === 'bandpass' && l.from > l.to && l.from >= 1000);
  assert.ok(gush.length >= 3 && new Set(gush.map((l) => l.at)).size === gush.length, 'the gush is several falling spurts, one after another');
});

test('6. the headshot needs no file: it plays at once on a fresh engine, and none is fetched', async () => {
  assert.ok(!readdirSync('public/audio').some((f) => /headshot/i.test(f)), 'no headshot recording is served');
  const { audio, layers } = recorder();
  audio.play(headshot(2, 0), { id: 'shooter', x: 0, z: 0, yaw: 0 });
  assert.equal(layers.length, HEADSHOT_CRACK_LAYERS.length);
  const requested = [], realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => { requested.push(url); return { ok: false }; };
  try { await new FpsBroadcastAudio().loadAudioSamples({}); } finally { globalThis.fetch = realFetch; }
  assert.ok(requested.length > 0 && !requested.some((url) => /headshot/i.test(url)));
});
