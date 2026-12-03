import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_HITBOX, liveActorHeadY, liveRayDirection, traceLiveActorHit } from './fps/fpsLiveBallistics.ts';
import { liveAimTargetSize, chooseLiveAimPoint, liveAimRegionHit } from './fps/fpsLiveGunplay.ts';
const AIM_WEAPONS = ['ak47', 'm4a1_s', 'usp_s', 'glock', 'deagle', 'mp9', 'mac10', 'scout', 'sniper', 'nova', 'negev'];
// Share of a weapon x precision x range grid where the shooter's own choice is `zone` (the choice is the bot's).
const aimShare = (adjust, zone = 'head', weapons = AIM_WEAPONS) => {
  let n = 0, k = 0;
  for (const weapon of weapons) for (const precision of [.2, .4, .6, .8, 1]) for (const distance of [3, 6, 10, 15, 20, 25, 32, 40]) {
    const input = adjust({ weapon, distance, precision });
    if (!input) continue;
    n++; if (chooseLiveAimPoint(input).zone === zone) k++;
  }
  return k / n;
};


/** Fraction of a grid of parallel rays (spacing `step`) across a 1 m window that hit the head. */
function headCoverage(target, from, step = .01) {
  let head = 0;
  for (let x = -.5; x <= .5; x += step) for (let y = 1.0; y <= 1.9; y += step) {
    const hit = traceLiveActorHit({ x: target.x + x, y, z: from }, liveRayDirection(0, 0), 40, target);
    if (hit?.region === 'head') head++;
  }
  return head * step * step;
}

test('the head is a skull-sized target: about a third of the old 0.17 m sphere', () => {
  const target = { x: 0, z: 10, crouch: false, jumpY: 0, yaw: Math.PI };
  const area = headCoverage(target, 0);
  const oldArea = Math.PI * .17 * .17;
  assert.ok(area < oldArea * .4, `head cross-section ${area.toFixed(4)} m² vs old ${oldArea.toFixed(4)} m²`);
  assert.ok(area > Math.PI * .085 * .105, 'still a real head, not a pinpoint');
  // Just under the chin is the neck (body), not the head.
  const neck = traceLiveActorHit({ x: 0, y: liveActorHeadY(target) - .11, z: 0 }, liveRayDirection(0, 0), 20, target);
  assert.equal(neck?.region, 'body');
});

test('torso is wider than it is deep, legs have a gap, and crouching lowers every volume', () => {
  const front = { x: 0, z: 10, crouch: false, jumpY: 0, yaw: Math.PI };
  const side = { ...front, yaw: Math.PI / 2 };
  const across = (target, offset) => traceLiveActorHit({ x: offset, y: 1.2, z: 0 }, liveRayDirection(0, 0), 20, target);
  assert.equal(across(front, .18)?.region, 'body', 'chest is ~0.4 m across seen from the front');
  assert.equal(across(side, .18), undefined, 'and ~0.27 m deep seen from the side');
  assert.equal(traceLiveActorHit({ x: 0, y: .4, z: 0 }, liveRayDirection(0, 0), 20, front), undefined, 'gap between the legs');
  assert.equal(traceLiveActorHit({ x: .105, y: .4, z: 0 }, liveRayDirection(0, 0), 20, front)?.region, 'body', 'a leg');
  const crouched = { ...front, crouch: true };
  assert.equal(traceLiveActorHit({ x: 0, y: liveActorHeadY(crouched) + .01, z: 0 }, liveRayDirection(0, 0), 20, crouched)?.region, 'head');
  assert.equal(traceLiveActorHit({ x: 0, y: 1.3, z: 0 }, liveRayDirection(0, 0), 20, crouched), undefined, 'nothing above a crouched head');
});



test('the shooter\'s hit estimate is the body the bullet hits: model vs traced rays (strict)', () => {
  // Seeded normal errors around an aim point, traced through the real volumes 40 m away, against the closed form
  // the aim choice uses. The collar (1.4 m), a side-on torso and a crouched head are where shapes matter most.
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + .5) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  const cases = [[1.55, .06, .06, false, 0], [1.4, .06, .06, false, 0], [1.4, .1, .08, false, .5], [1.12, .3, .25, false, .9],
    [1.19, .08, .08, true, 0], [1.03, .1, .1, true, .4], [.8, .25, .2, true, 0]];
  for (const [aimY, sx, sy, crouch, side] of cases) {
    const target = { x: 0, z: 0, yaw: Math.PI + Math.asin(side), crouch, jumpY: 0 }, D = 40, N = 12000;
    let head = 0, body = 0;
    for (let i = 0; i < N; i++) {
      const dx = gauss() * sx, dy = gauss() * sy, len = Math.hypot(dx, dy, D);
      const hit = traceLiveActorHit({ x: 0, y: aimY, z: -D }, { x: dx / len, y: dy / len, z: D / len }, D + 5, target);
      if (hit?.region === 'head') head++; else if (hit) body++;
    }
    const model = liveAimRegionHit(aimY, sx, sy, crouch, side), label = `aim ${aimY} m, sigma ${sx}/${sy}, ${crouch ? 'crouched' : 'standing'}, side-on ${side}`;
    assert.ok(Math.abs(model.head - head / N) < .025, `${label}: head ${model.head.toFixed(3)} vs traced ${(head / N).toFixed(3)}`);
    assert.ok(Math.abs(model.body - body / N) < .025, `${label}: body ${model.body.toFixed(3)} vs traced ${(body / N).toFixed(3)}`);
  }
});

test('aim point (property): the choice follows damage, range and the shooter\'s own spread', () => {
  // Weapons whose headshot ends the fight in one hit choose the head far more than weapons whose chest hit already
  // does or whose pellets spread (AWP, shotgun).
  assert.ok(aimShare(o => o, 'head', ['ak47', 'deagle', 'scout']) > aimShare(o => o, 'head', ['sniper', 'nova']) + .4);
  // Close range favours the head, long range the chest.
  assert.ok(aimShare(o => o.distance <= 10 ? o : null) > aimShare(o => o.distance >= 25 ? o : null) + .4);
  // A target the shooter already hurt is finished at the chest more often.
  assert.ok(aimShare(o => ({ ...o, targetHp: 25 }), 'body') > aimShare(o => o, 'body') + .2);
  // Spraying and a running target pull the crosshair down.
  assert.ok(aimShare(o => ({ ...o, spraying: true, sprayIndex: 6 })) < aimShare(o => o));
  assert.ok(aimShare(o => ({ ...o, targetSpeed: 3 })) < aimShare(o => o));
  // The chosen point is always the shooter's own fastest expected kill.
  for (const weapon of AIM_WEAPONS) for (const distance of [4, 15, 30]) {
    const { zone, seconds } = chooseLiveAimPoint({ weapon, distance, precision: .6 });
    assert.equal(seconds[zone], Math.min(...Object.values(seconds)));
  }
  // The trigger window for a head matches the smaller hit volume.
  const head = liveAimTargetSize(10, true), body = liveAimTargetSize(10, false);
  assert.ok(Math.tan(head.halfWidth) * 10 <= LIVE_HITBOX.head.halfWidth && Math.tan(head.halfHeight) * 10 <= LIVE_HITBOX.head.halfHeight);
  assert.ok(body.halfWidth > head.halfWidth * 2);
});

test('a teammate in the chosen line of fire blocks the shot even when the head line clears it (strict)', async () => {
  const { FpsLiveSimulation } = await import('./fps/fpsLiveSimulation.ts');
  const { createFpsIdentityContext } = await import('./fps/fpsIdentityMatch.ts');
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `block-${i}`, name: `Op ${i}`, stats: { rifling: 74, sniping: 74, entry: 74, utility: 74, positioning: 74, shotcalling: 74 } }));
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 101, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)), { mapId: 'fontessa' });
  const [shooter, mate] = sim.actors.filter(a => a.attacking), target = sim.actors.find(a => !a.attacking);
  // Shooter standing at z 0, a crouched teammate 9 m out on the same line, the target standing 12 m out.
  Object.assign(shooter, { x: 0, z: 0, jumpY: 0, crouch: false, aimPoint: { x: 0, z: 12 }, trackingPoint: undefined });
  Object.assign(mate, { x: 0, z: 9, jumpY: 0, crouch: true, hp: 100 });
  Object.assign(target, { x: 0, z: 12, jumpY: 0, crouch: false, hp: 100 });
  for (const other of sim.actors) if (other !== shooter && other !== mate && other !== target) Object.assign(other, { x: 30 + other.slot, z: 30 });
  shooter.sampledHeadY = liveActorHeadY(target);
  assert.equal(sim.allyBlocksShot(shooter, target), false, 'the head line passes over the crouched teammate');
  shooter.sampledHeadY = 1.12;
  assert.equal(sim.allyBlocksShot(shooter, target), true, 'the chest line runs through the crouched teammate');
});
