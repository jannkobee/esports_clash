import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsBroadcastAudio } from './fps/fpsBroadcastAudio.ts';
import { liveSprayOffset, liveSprayRecovery, recoverLiveSpray } from './fps/fpsLiveGunplay.ts';
import { LIVE_WEAPONS } from './fps/fpsLiveWeapons.ts';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';

test('Phase 6 physical landings make one sound and resting corrections stay silent', () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: 'audio-' + i, name: 'Player ' + i,
    stats: { rifling: 70, sniping: 70, positioning: 70, entry: 70, utility: 70, shotcalling: 70 },
  }));
  const blue = cards.slice(0, 5), red = cards.slice(5);
  const sim = new FpsLiveSimulation(blue, red, 101, createFpsIdentityContext(blue, red), { mapId: 'fontessa' });
  sim.time = 20;
  const p = sim.actors[0];
  for (const [x, z] of [[-26, 18], [20.2, 16], [-18, -4], [p.x, p.z]]) {
    const y = sim.map.terrain.groundHeight({ x, z }) + .09;
    const grenade = { x, y: y + .025, z, vx: 0, vy: -4, vz: 0, kind: 'flash', releaseAt: 19, detonateAt: 25, id: 1 };
    sim.grenades = [grenade];
    sim.stepGrenades(1 / 30);
    const cues = sim.drainAudioCues().filter(c => c.kind === 'grenadeBounce');
    assert.equal(cues.length, 1, [x, z].join(','));
    assert.equal(cues[0].strength, 4 / 9);
    assert.equal(cues[0].y, grenade.y);
    Object.assign(grenade, { vy: 0, y });
    for (let i = 0; i < 8; i++) sim.stepGrenades(1 / 30);
    assert.ok(!sim.drainAudioCues().some(c => c.kind === 'grenadeBounce'));
  }
  Object.assign(p, { weapon: 'glock', hp: 100 });
  sim.droppedWeapons = [{ x: p.x, z: p.z, level: p.level, weapon: 'ak47', ammo: 30, reserve: 90 }];
  sim.recoverDroppedWeapon(p);
  sim.recoverDroppedWeapon(p);
  assert.equal(p.weapon, 'ak47');
  assert.deepEqual(sim.drainAudioCues().filter(c => c.kind === 'pickup').map(c => c.item), ['weapon']);
});

test('Phase 6 utility and equipment retain position, distance cutoff and distinct timbres', () => {
  const audio = new FpsBroadcastAudio(), notes = [];
  audio.context = { currentTime: 0, state: 'running' };
  audio.playTone = (...args) => notes.push(args);
  audio.playNoiseBurst = () => {};
  const play = (cue, x = 1) => audio.play({ ...cue, x, z: 0 }, { x: 0, z: 0, yaw: 0 });
  for (const item of ['kit', 'weapon', 'utility']) play({ kind: 'pickup', item });
  assert.equal(new Set(notes.map(n => n[4])).size, 3);
  assert.ok(notes.every(n => n[7] === 1));
  notes.length = 0;
  play({ kind: 'pickup', item: 'kit' }, 12);
  assert.equal(notes.length, 0);
  for (const grenade of ['smoke', 'flash', 'he']) play({ kind: 'grenadeBounce', grenade, strength: .8 }, -2);
  assert.equal(new Set(notes.filter(n => n[1] === 'sine').map(n => n[4])).size, 3);
  assert.ok(notes.every(n => n[7] === -1));
  notes.length = 0;
  for (const urgency of ['normal', 'urgent', 'final']) play({ kind: 'bombTick', urgency });
  assert.ok(notes[0][4] < notes[4][4] && notes[4][4] < notes[8][4]);
  audio.playBombExplode = () => notes.push('blast');
  play({ kind: 'bombExplode' }, 90);
  play({ kind: 'bombExplode' }, 150);
  assert.equal(notes.filter(n => n === 'blast').length, 1);
});

test('Phase 7 full magazines retain continuous yaw, settled belt weave and time-based recovery', () => {
  for (const [weapon, stats] of Object.entries(LIVE_WEAPONS)) {
    assert.equal(Math.abs(liveSprayOffset(weapon, 0).yaw), 0);
    assert.equal(liveSprayOffset(weapon, 0).pitch, 0);
    for (let i = 1; i < stats.magazine; i++) {
      const yaw = liveSprayOffset(weapon, i).yaw;
      assert.ok(Math.abs(yaw - liveSprayOffset(weapon, i - 1e-7).yaw) < 1e-7, weapon);
      if (weapon === 'negev' && i >= 16) {
        assert.equal(Math.abs(yaw), .0003);
        assert.equal(yaw, -liveSprayOffset(weapon, i - 1).yaw);
      }
    }
    const { delay, rate } = liveSprayRecovery(weapon);
    for (const hz of [30, 60, 120]) {
      let index = 5;
      for (let i = 1; i <= hz; i++) {
        index = recoverLiveSpray(index, weapon, i / hz, 1 / hz);
        const expected = Math.max(0, 5 - Math.max(0, i / hz - delay) * rate);
        assert.ok(Math.abs(index - expected) < 1e-10, weapon);
      }
    }
  }
});

test('Phase 8 round and match phrases end, mute fades the bus, and muted controls stay quiet', () => {
  const audio = new FpsBroadcastAudio(), ends = [], fades = [];
  const param = { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
    setTargetAtTime(value) { fades.push(value); } };
  const node = () => ({ connect(target) { return target; }, gain: param, frequency: {}, start() {}, stop(at) { ends.push(at); } });
  audio.context = { state: 'running', currentTime: 0, createGain: node, createOscillator: node };
  audio.dryBus = node();
  audio.playMusic('round');
  assert.ok(ends.length > 3 && Math.max(...ends) < 2);
  audio.playMusic('match');
  assert.ok(Math.max(...ends) > 2 && Math.max(...ends) < 3.3);
  audio.setEnabled(false);
  assert.deepEqual(fades, [0, 0]);
  const before = ends.length;
  audio.playMusic('round');
  audio.playControl('pause');
  assert.equal(ends.length, before);
});

