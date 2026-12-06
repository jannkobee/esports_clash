// Run from EsportsClash.Web with the scorecard arguments and --shots=path.ndjson.
// This observes the original fire and trace once each, without drawing from either simulation RNG.
import { closeSync, openSync, writeSync } from 'node:fs';
import { FpsLiveSimulation } from '../src/fps/fpsLiveSimulation.ts';
import { heading, angle } from '../src/fps/fpsLiveSimHelpers.ts';
import { LIVE_HITBOX, liveActorHeadY } from '../src/fps/fpsLiveBallistics.ts';
import { liveSprayOffset } from '../src/fps/fpsLiveGunplay.ts';

const output = process.argv.find(a => a.startsWith('--shots='))?.slice(8);
if (!output) throw new Error('Pass --shots=path.ndjson to save the per-shot measurements.');
const file = openSync(output, 'w');
const rows = [];
function flush() {
  if (rows.length) writeSync(file, rows.map(row => JSON.stringify(row)).join('\n') + '\n');
  rows.length = 0;
}
const proto = FpsLiveSimulation.prototype;
const { fire, traceShot } = proto;
let pending;
proto.fire = function (p, target) {
  const previous = pending;
  const index = p.sprayIndex ?? 0;
  const zone = p.sampledAimZone;
  const recoil = liveSprayOffset(p.weapon, index, p.crouch);
  pending = { p, target, index, zone, recoil, inputSum: p.motor?.inputErrorSum ?? 0,
    spread: this.shotSpread(p, (p.burst ?? 0) + 1, index).spread };
  try {
    const result = fire.call(this, p, target);
    if (pending.shot) {
      const { row, victim } = pending.shot;
      if (row.hit) row.kill = victim.hp <= 0;
      rows.push(row);
      if (rows.length >= 512) flush();
    }
    return result;
  } finally {
    pending = previous;
  }
};
proto.traceShot = function (p, yaw, pitch, fromY, weapon) {
  if (!pending || pending.p !== p) return traceShot.call(this, p, yaw, pitch, fromY, weapon);
  const { target, index, zone, recoil } = pending;
  const real = this.actors.includes(target);
  const range = Math.hypot(target.x - p.x, target.z - p.z);
  const sightYaw = heading(p, target);
  const height = zone === 'head' ? liveActorHeadY(target) + LIVE_HITBOX.head.centreOffset
    : target.jumpY + (zone === 'neck' ? target.crouch ? 1.03 : 1.4 : target.crouch ? .8 : 1.12);
  const sightPitch = Math.atan2(height - fromY, range);
  const chosen = real && zone && !p.aimPartial && p.manualAim?.targetId === target.id;
  const row = {
    id: p.id, round: this.round, time: this.time, phase: this.phase, attacking: p.attacking,
    weapon, target: target.id, acquired: p.acquired, index, burst: p.burst, zone,
    input: (p.motor?.inputErrorSum ?? 0) - pending.inputSum,
    spread: pending.spread, crouch: target.crouch, sideOn: Math.abs(Math.sin(target.yaw - sightYaw)),
    range, speed: target.speed, lateral: target.vx * Math.cos(sightYaw) - target.vz * Math.sin(sightYaw),
    precision: this.skill(p, 'precision', p.skills.mechanics), pressure: p.pressure,
    rifling: p.profile?.values.rifling, chosen: !!chosen,
    handX: angle(p.yaw + recoil.yaw - sightYaw), handY: p.pitch + recoil.pitch - sightPitch,
    rayX: angle(yaw - sightYaw), rayY: pitch - sightPitch,
    inputAndSpreadX: angle(yaw - p.yaw - recoil.yaw), spreadY: pitch - p.pitch - recoil.pitch,
  };
  const shot = traceShot.call(this, p, yaw, pitch, fromY, weapon);
  row.hit = shot.victim?.team !== p.team ? shot.victimHit?.region : undefined;
  row.victim = shot.victim?.id;
  row.opening = this.eliminations.length === 0;
  // Damage is applied by fire after traceShot returns. Keep the reference only until fire returns.
  pending.shot = { victim: shot.victim, row };
  return shot;
};
try {
  await import('./score-cs2-realism.mjs');
  flush();
} finally {
  closeSync(file);
  Object.assign(proto, { fire, traceShot });
}
