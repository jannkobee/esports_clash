// CS2-style first-person framing and weapon switching (2026-11-30).
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { FreeCamera, NullEngine, Scene, StandardMaterial, Vector3, VertexBuffer } from '@babylonjs/core';
import { create3DWeaponMesh, createViewmodelMesh, FpsLiveViewer } from './fps/fpsLiveViewer.ts';
import { FIRST_PERSON_HOLD, poseViewmodel } from './fps/fpsViewmodelPose.ts';
import { createViewmodelSwitch, drawPose, stepViewmodelSwitch, stowPose, SWITCH_HELD, switchStowTime, switchWork } from './fps/fpsViewmodelSwitch.ts';
import { LIVE_WEAPONS, liveDrawTime } from './fps/fpsLiveWeapons.ts';
import { interpolateLivePlayer } from './fps/fpsLiveRenderOptimization.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const PISTOLS = ['pistol', 'usp_s', 'glock', 'deagle', 'p250', 'fiveseven', 'cz75', 'tec9'];
const LONG = ['ak47', 'rifle', 'budget_t', 'm4a1_s', 'budget_ct', 'sniper', 'scout', 'nova', 'mag7', 'smg', 'mp9', 'mac10', 'negev'];
const THROWN = ['flash', 'smoke', 'he', 'incendiary'];
const ITEMS = [...LONG, ...PISTOLS, 'knife', ...THROWN, 'bomb'];
const isGun = (w) => Object.hasOwn(LIVE_WEAPONS, w);
const TALL = Math.tan(1.12 / 2), WIDE = TALL * 16 / 9, STILL = { right: 0, up: 0, forward: 0, pitch: 0, yaw: 0, roll: 0 };
const engine = new NullEngine(), scene = new Scene(engine), mats = new Map(), built = new Map();
const getMat = (hex) => { if (!mats.has(hex)) mats.set(hex, new StandardMaterial(hex, scene)); return mats.get(hex); };
after(() => { scene.dispose(); engine.dispose(); });
/** One viewmodel an item for the whole file: sculpting them is most of the cost, and posing one again undoes the last pose. */
const build = (item, attacking = true) => {
  const key = `v-${item}-${attacking}`;
  if (!built.has(key)) built.set(key, createViewmodelMesh(item, attacking ? 'red' : 'blue', key, scene, getMat, attacking));
  return built.get(key);
};
const player = (over = {}) => ({ id: 'p', equipped: 'ak47', weapon: 'ak47', weaponReady: 0, attacking: true, team: 'red', bomb: true, primaryWeapon: 'ak47', secondaryWeapon: 'glock', flash: 1, smoke: 1, he: 1, incendiary: 1, reload: 0, reloadDuration: 2, channel: 0, lastShot: -100, lastSwing: -100, ...over });
/** Poses a viewmodel exactly as the viewer does and refreshes every matrix. The eye is the origin, looking along +z. */
const posed = (root, { pose = SWITCH_HELD, show, switching = pose !== SWITCH_HELD, empty = false, time = 10, over = {} }) => {
  poseViewmodel(root, { player: player({ equipped: show, weapon: isGun(show) ? show : 'ak47', ...over }), time, view: { show, pose, switching, empty }, sway: STILL, pinAt: -9 });
  root.computeWorldMatrix(true);
  for (const n of root.getDescendants()) n.computeWorldMatrix(true);
};
const screen = (v) => [v.x / v.z / WIDE, v.y / v.z / TALL];
const pointsOf = (mesh) => {
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind) ?? [], w = mesh.getWorldMatrix(), out = [];
  for (let i = 0; i < pos.length; i += 3) out.push(Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), w));
  return out;
};
const drawn = (root, filter = () => true) => root.getChildMeshes().filter((m) => m.isEnabled() && m.getTotalVertices() > 0 && filter(m));
/** Every drawn point that is in front of the near plane and inside the frame, on screen. */
const visible = (root, filter) => {
  const out = [];
  for (const mesh of drawn(root, filter)) {
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind), w = mesh.getWorldMatrix().m;
    for (let i = 0; i < pos.length; i += 3) {
      const a = pos[i], b = pos[i + 1], c = pos[i + 2], z = a * w[2] + b * w[6] + c * w[10] + w[14];
      if (z <= 0.06) continue;
      const x = (a * w[0] + b * w[4] + c * w[8] + w[12]) / z / WIDE, y = (a * w[1] + b * w[5] + c * w[9] + w[13]) / z / TALL;
      if (Math.abs(x) <= 1 && Math.abs(y) <= 1) out.push([x, y]);
    }
  }
  return out;
};
/** Distance from a working hand to the nearest of some drawn pieces, in metres. */
const handGap = (root, firing, pieces) => {
  const hand = drawn(root, (m) => /-(palm|fingers|digit-0|digit-1|thumb|trigger-finger)$/.test(m.name) && m.name.includes(firing ? '-r-' : '-l-') && m.name.includes('-reload-') === !firing).flatMap(pointsOf);
  return Math.min(...pieces.map((piece) => {
    const into = piece.getWorldMatrix().clone().invert(), { minimum: lo, maximum: hi } = piece.getBoundingInfo().boundingBox;
    return hand.reduce((m, p) => { const q = Vector3.TransformCoordinates(p, into); return Math.min(m, Math.hypot(...['x', 'y', 'z'].map((k) => Math.max(0, lo[k] - q[k], q[k] - hi[k]) * piece.scaling[k]))); }, Infinity);
  }));
};
const inGun = (root, p) => Vector3.TransformCoordinates(new Vector3(...p), root.metadata.weaponRoot.getWorldMatrix());

// --- Framing -------------------------------------------------------------------------------------------------------

test('Framing 1: a long gun runs from the bottom right corner up to just right of and below the crosshair', () => {
  for (const item of LONG) {
    const root = build(item);
    posed(root, { show: item });
    const muzzle = screen(root.metadata.muzzle.getAbsolutePosition()), rear = screen(inGun(root, [0, 0.035, -0.10]));
    assert.ok(muzzle[0] > 0.12 && muzzle[0] < 0.34, `${item} muzzle is right of the crosshair: ${muzzle}`);
    assert.ok(muzzle[1] < -0.14 && muzzle[1] > -0.42, `${item} muzzle is below the crosshair: ${muzzle}`);
    // The owner's screenshots show about 30 degrees; the old view showed 12.
    const slope = Math.atan2((muzzle[1] - rear[1]) * 9, (rear[0] - muzzle[0]) * 16) * 180 / Math.PI;
    assert.ok(slope > 26 && slope < 48, `${item} slopes ${slope.toFixed(0)} degrees down to the corner`);
    assert.ok(rear[0] > 0.45 && rear[1] < -0.55, `${item} comes in from the corner: ${rear}`);
    const gun = visible(root, (m) => m.name.includes('-gun-'));
    assert.ok(gun.every(([x, y]) => x > 0.10 && y < -0.08), `${item} leaves the crosshair and the left of the screen clear`);
  }
});

test('Framing 2: the stock of a shouldered gun is off the corner, not across the screen', () => {
  for (const item of ['ak47', 'rifle', 'budget_t', 'm4a1_s', 'budget_ct', 'sniper', 'scout', 'nova', 'negev']) {
    const root = build(item);
    posed(root, { show: item });
    const butt = inGun(root, [0, 0, -0.30]), [x, y] = screen(butt);
    assert.ok(butt.z < 0.06 || x > 1 || y < -1, `${item} butt is out of sight`);
    // The stock: pieces named for it, and on sculpted guns, whose stock is part of the receiver, everything drawn more
    // than 20 cm behind the bore's start (a bullpup's magazine and the back of its carry rail are its stock).
    const into = root.metadata.weaponRoot.getWorldMatrix().clone().invert();
    let high = -1, behind = 0;
    for (const mesh of drawn(root, (m) => m.name.includes('-gun-'))) {
      const named = /-(stock|stock-pad|buffer-tube|cheek-pad)$/.test(mesh.name);
      for (const p of pointsOf(mesh)) {
        const back = Vector3.TransformCoordinates(p, into).z < -0.20;
        behind += back ? 1 : 0;
        if (p.z <= 0.06 || !(named || back)) continue;
        const [x, y] = screen(p);
        if (Math.abs(x) <= 1 && Math.abs(y) <= 1) high = Math.max(high, y);
      }
    }
    assert.ok(behind > 50, `${item} has a drawn stock to measure (${behind} points)`);
    assert.ok(high < -0.55, `${item} stock stays in the corner, not at ${high.toFixed(2)}`);
  }
});

test('Framing 3: a handgun is held out in two hands, and every weapon keeps clear of the crosshair', () => {
  for (const item of PISTOLS) {
    const root = build(item);
    posed(root, { show: item });
    for (const side of ['r', 'l']) {
      const palm = root.getChildMeshes().find((m) => m.name.endsWith(`-${side}-palm`) && !m.name.includes('-reload-'));
      const on = pointsOf(palm).map(screen).filter(([x, y]) => Math.abs(x) < 1 && Math.abs(y) < 1);
      assert.ok(on.length > palm.getTotalVertices() * 0.25, `${item}: the ${side} hand is on screen`);
    }
    const rear = screen(inGun(root, [0, 0.03, -0.06]));
    assert.ok(rear[1] > -0.75, `${item} is all on screen`);
  }
  for (const item of ITEMS) {
    const root = build(item);
    posed(root, { show: item });
    const near = visible(root).filter(([x, y]) => Math.hypot(x * 16 / 9, y) < 0.13);
    // The knife's point is the only thing that comes near it.
    assert.ok(item === 'knife' || near.length === 0, `${item} covers the crosshair`);
  }
});

test('Framing 4: the hold is fixed to the rendered camera, whatever its aspect', () => {
  const camera = new FreeCamera('eye', Vector3.Zero(), scene);
  for (const item of ['ak47', 'glock', 'knife', 'smoke']) {
    const root = createViewmodelMesh(item, 'red', `c-${item}`, scene, getMat, true, undefined, camera);
    assert.equal(root.parent, camera);
    posed(root, { show: item });
    assert.deepEqual(root.position.asArray().map((v) => +v.toFixed(9)), [...FIRST_PERSON_HOLD]);
    assert.ok(root.rotation.length() < 1e-9);
    // On a phone's narrow view the weapon is still on screen.
    const inside = drawn(root).flatMap(pointsOf).filter((v) => v.z > 0.06 && Math.abs(v.x / v.z / (TALL * 0.78)) < 1 && Math.abs(v.y / v.z / TALL) < 1);
    assert.ok(inside.length > 300, `${item} shows on a narrow screen`);
  }
});

// --- Where a switch begins and ends ----------------------------------------------------------------------------------

test('Switch 1: every item starts a draw and ends a put-away out of sight, and is held exactly once ready', () => {
  for (const item of ITEMS) for (const attacking of item === 'incendiary' ? [true, false] : [true]) {
    const root = build(item, attacking);
    posed(root, { show: item, pose: drawPose(item, 0, attacking) });
    assert.equal(visible(root).length, 0, `${item} is out of sight before it is drawn`);
    posed(root, { show: item, pose: stowPose(item, 1, attacking) });
    assert.equal(visible(root).length, 0, `${item} is out of sight once put away`);
    assert.equal(drawPose(item, 1, attacking), SWITCH_HELD, `${item} ends its draw as it is held`);
    const last = drawPose(item, 0.999, attacking);
    assert.ok(last.offset.every((v) => Math.abs(v) < 0.004) && last.action < 0.01 && last.work < 0.01 && last.free < 0.01 && Math.abs(last.spin) < 0.02, `${item} arrives without a jump`);
    const first = stowPose(item, 0, attacking);
    assert.ok(first.offset.every((v) => Math.abs(v) < 1e-9), `${item} leaves without a jump`);
    // Nothing to look at for most of the draw would be a draw nobody sees.
    let seen = 0;
    for (let d = 0.3; d < 1; d += 0.1) { posed(root, { show: item, pose: drawPose(item, d, attacking) }); if (visible(root, (m) => m.name.includes('-gun-')).length > 60) seen++; }
    assert.ok(seen >= 6, `${item} is in view for its draw (${seen} of 7)`);
  }
});

/** Runs a switch at a frame rate and returns every frame. */
const run = (s, item, { fps = 60, ready = liveDrawTime(item), time = 10, frames, over = {} } = {}) => {
  const out = [];
  for (let i = 0; i < (frames ?? Math.ceil(ready * fps) + 2); i++) {
    const left = Math.max(0, ready - i / fps), at = time + i / fps;
    out.push({ left, at, ...stepViewmodelSwitch(s, player({ equipped: item, weapon: isGun(item) ? item : 'ak47', weaponReady: left, primaryWeapon: 'ak47', ...over }), at) });
  }
  return out;
};
const holding = (item, time = 9, over = {}) => { const s = createViewmodelSwitch(); for (let i = 0; i < 3; i++) stepViewmodelSwitch(s, player({ equipped: item, ...over }), time + i / 60); return s; };

test('Switch 2: from anything to anything, the old item is put away and the new one is ready the frame it can be used', () => {
  for (const from of ITEMS) for (const to of ITEMS) {
    if (from === to) continue;
    const carried = { primaryWeapon: isGun(from) && !PISTOLS.includes(from) ? from : 'ak47', secondaryWeapon: PISTOLS.includes(from) ? from : 'glock' };
    for (const fps of [10, 60, 144]) {
      const frames = run(holding(from, 9.9, carried), to, { fps, over: carried }), total = liveDrawTime(to);
      for (const { left, show, pose, switching } of frames) {
        if (left === 0) { assert.equal(show, to); assert.equal(pose, SWITCH_HELD, `${from} to ${to} at ${fps} Hz is over when it is ready`); assert.equal(switching, false); }
        else {
          assert.equal(switching, true);
          assert.ok(show === to || (show === from && total - left < switchStowTime(total) + 1e-9), `${from} to ${to}: the old item is gone in time`);
        }
      }
      assert.equal(frames[0].show, from, `${from} is put away before ${to} comes up`);
    }
  }
});

test('Switch 3: the put-away never takes longer than a third of the draw, so every draw has time to play', () => {
  for (const item of ITEMS) {
    const total = liveDrawTime(item);
    assert.ok(switchStowTime(total) <= total / 3 && switchStowTime(total) <= 0.16);
    assert.ok(total - switchStowTime(total) >= 0.2, `${item} has ${(total - switchStowTime(total)).toFixed(2)} s to be drawn in`);
  }
});

test('Switch 4: interrupted switches never jump, and a model is only ever swapped out of sight', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = () => ITEMS[Math.floor(random() * ITEMS.length)];
  // The fastest thing here is a long rifle dropped in the 0.07 s a knife allows. A jump is several times that.
  const HZ = 240, limit = 0.06;
  for (let round = 0; round < 300; round++) {
    let item = pick(), time = 10, left = 0;
    const s = holding(item, 9.99);
    let before = { show: item, pose: SWITCH_HELD };
    for (let change = 0; change < 4; change++) {
      let next = pick();
      if (change && random() < 0.4) next = s.item === item ? before.show : item;
      const own = {};
      if (next !== item) { left = liveDrawTime(next); item = next; }
      const last = change === 3, steps = last ? Math.ceil(left * HZ) + 3 : Math.floor(random() * left * HZ);
      for (let i = 0; i < steps; i++) {
        time += 1 / HZ; left = Math.max(0, left - 1 / HZ);
        const gun = isGun(item) ? item : 'ak47', all = { ...own, weapon: gun, primaryWeapon: LONG.includes(before.show) ? before.show : LONG.includes(s.item) ? s.item : 'ak47', secondaryWeapon: PISTOLS.includes(before.show) ? before.show : PISTOLS.includes(s.item) ? s.item : 'glock' };
        const now = stepViewmodelSwitch(s, player({ equipped: item, weaponReady: left, ...all }), time);
        if (now.show === before.show) for (let c = 0; c < 6; c++) {
          const jump = Math.abs(now.pose.offset[c] - before.pose.offset[c]);
          assert.ok(jump < (c < 3 ? limit : limit * 2.4), `round ${round}: ${now.show} jumps ${jump.toFixed(3)} on channel ${c}`);
        }
        else if (time > 10 + 1 / HZ) {
          const gone = stowPose(before.show, 1).offset[1];
          assert.ok(before.pose.offset[1] < gone * 0.75, `round ${round}: the ${before.show} is swapped for the ${now.show} at ${before.pose.offset[1].toFixed(2)} of ${gone}`);
        }
        before = now;
      }
      if (last) { assert.equal(before.pose, SWITCH_HELD); assert.equal(before.show, item); }
    }
  }
});

test('Switch 5: a cut, another player, a rewind or a gap joins what is happening and puts nothing away', () => {
  const cases = { cut: [10, 'p', true], player: [10, 'q', false], rewind: [4, 'p', false], gap: [12, 'p', false] };
  for (const [name, [time, id, cut]] of Object.entries(cases)) {
    const s = holding('ak47', 9.95);
    const fresh = stepViewmodelSwitch(s, player({ id, equipped: 'glock', weapon: 'glock' }), time, cut);
    assert.deepEqual([fresh.show, fresh.switching, fresh.pose], ['glock', false, SWITCH_HELD], `${name}: a weapon already in hand is simply held`);
    const t = holding('ak47', 9.95), half = liveDrawTime('glock') / 2;
    const mid = stepViewmodelSwitch(t, player({ id, equipped: 'glock', weapon: 'glock', weaponReady: half }), time, cut);
    assert.equal(mid.show, 'glock', `${name}: nothing the viewer did not see is put away`);
    assert.equal(mid.switching, true);
    const done = stepViewmodelSwitch(t, player({ id, equipped: 'glock', weapon: 'glock', weaponReady: 0 }), time + half * 0.9);
    assert.equal(done.pose, SWITCH_HELD, `${name}: and the rest of the draw ends on time`);
  }
});

test('Switch 6: only what is still carried is put away', () => {
  const after = (from, to, over) => { const s = holding(from, 9.95, over); return stepViewmodelSwitch(s, player({ equipped: to, weapon: 'glock', weaponReady: liveDrawTime(to), ...over }), 10); };
  assert.equal(after('ak47', 'glock', { primaryWeapon: 'ak47', secondaryWeapon: 'glock' }).show, 'ak47');
  assert.equal(after('ak47', 'glock', { primaryWeapon: undefined, secondaryWeapon: 'glock' }).show, 'glock', 'a dropped rifle is not slung');
  assert.equal(after('bomb', 'glock', { bomb: false }).show, 'glock', 'a planted device is not pocketed');
  assert.equal(after('smoke', 'glock', { smoke: 0 }).show, 'glock', 'a grenade handed over is gone');
  assert.equal(after('knife', 'glock', {}).show, 'knife');
  // A thrown grenade leaves an empty hand, which drops away.
  const thrown = after('flash', 'glock', { flash: 0, throwAt: 9.7, throwKind: 'flash' });
  assert.deepEqual([thrown.show, thrown.empty], ['flash', true]);
  const root = build('flash');
  posed(root, { show: 'flash', pose: thrown.pose, switching: true, empty: true });
  assert.equal(root.metadata.weaponRoot.isEnabled(false), false, 'the hand that threw it is empty');
});

test('Switch 7: a new round is simply shown, a throw is not a draw, and a second grenade is drawn again', () => {
  const s = holding('knife');
  const shown = stepViewmodelSwitch(s, player({ equipped: 'ak47', weaponReady: 0 }), 9.1);
  assert.deepEqual([shown.show, shown.switching, shown.pose], ['ak47', false, SWITCH_HELD]);

  // As the simulation does it: the draw and the arming share one clock, then the throw starts another.
  const t = holding('ak47', 9.95), draw = liveDrawTime('flash'), setup = draw + 0.3, prep = (phase) => ({ kind: 'flash', releaseAt: 11, phase });
  let time = 10;
  const step = (over) => { const v = stepViewmodelSwitch(t, player({ equipped: 'flash', ...over }), time); time += 1 / 60; return v; };
  for (let left = setup; left > 0; left -= 1 / 60) {
    const v = step({ weaponReady: left, utilityPrep: prep(left > 0.3 ? 'equip' : 'pin') });
    if (left < 0.3 - 1 / 60) assert.equal(v.pose, SWITCH_HELD, 'it is in hand by the time its pin is pulled');
  }
  const at = time;
  for (let left = 0.28; left > 0; left -= 1 / 60) assert.equal(step({ weaponReady: left, throwAt: at, throwKind: 'flash', flash: 1 }).pose, SWITCH_HELD, 'the follow-through is not a draw');
  // The next one, before the gun comes back up.
  while (time < at + 0.7) step({ throwAt: at, throwKind: 'flash' });
  const again = step({ weaponReady: setup, utilityPrep: prep('equip'), throwAt: at, throwKind: 'flash' });
  assert.equal(again.switching, true, 'a second grenade of the same kind is drawn too');
});

test('Switch 10: a clock that stands still does not leave a weapon half drawn', () => {
  // Recorded matches from before 2026-12-01 stop it once the last enemy is dead.
  for (const fps of [10, 30, 144]) {
    const s = holding('ak47', 9.95), draw = liveDrawTime('knife');
    let seen = 0, before;
    for (let i = 0; i < fps * 2; i++) {
      const v = stepViewmodelSwitch(s, player({ equipped: 'knife', weaponReady: draw }), 10 + i / fps);
      if (v.switching && v.show === 'knife') seen++;
      if (i / fps > draw + 0.15 + 1 / fps) assert.deepEqual([v.show, v.pose], ['knife', SWITCH_HELD], `still drawing after ${(i / fps).toFixed(2)} s`);
      if (fps === 144 && before?.show === v.show) assert.ok(Math.abs(v.pose.offset[1] - before.pose.offset[1]) < 0.09, 'and it plays out, rather than jumping');
      before = v;
    }
    assert.ok(seen > 0, 'the draw is seen');
  }
});

// --- What each switch looks like -------------------------------------------------------------------------------------

test('Draws 1: each has its own movement, and no two kinds of item share one', () => {
  const groups = { ak47: ['rifle', 'budget_t'], m4a1_s: ['budget_ct'], sniper: [], scout: [], nova: ['mag7'], smg: ['mp9'], mac10: [], negev: [], glock: ['pistol'], p250: ['fiveseven', 'cz75'], deagle: [], usp_s: [], tec9: [], knife: [], flash: [], smoke: [], he: [], incendiary: [], bomb: [] };
  assert.equal(Object.keys(groups).length + Object.values(groups).flat().length, ITEMS.length, 'every item is covered');
  const track = (item, attacking) => Array.from({ length: 20 }, (_, i) => drawPose(item, i / 20, attacking)).map((p) => [...p.offset.map((v, c) => (c < 3 ? v * 3 : v)), p.action, p.work, p.free, p.spin]);
  const apart = (a, b) => a.reduce((sum, row, i) => sum + Math.hypot(...row.map((v, c) => v - b[i][c])), 0) / a.length;
  const names = Object.keys(groups), tracks = new Map(names.map((n) => [n, track(n, true)]));
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) assert.ok(apart(tracks.get(names[i]), tracks.get(names[j])) > 0.10, `${names[i]} and ${names[j]} are drawn alike`);
  assert.ok(apart(track('incendiary', true), track('incendiary', false)) > 0.10, 'a bottle and a canister are not drawn alike');
});

test('Draws 2: the hand is on the action while it is worked, and the action moves with it', () => {
  const palmCentre = (mesh) => { const p = pointsOf(mesh); return p.reduce((a, b) => a.add(b), Vector3.Zero()).scale(1 / p.length); };
  const rest = (root, item) => { posed(root, { show: item }); return root.metadata.action?.parts.map(({ mesh }) => mesh.position.z) ?? [root.metadata.slide?.position.z]; };
  for (const item of [...LONG, ...PISTOLS]) {
    const root = build(item), work = switchWork(item), home = rest(root, item);
    let pull = 0, best = -1;
    for (let d = 0; d <= 1; d += 0.02) { const p = drawPose(item, d); if (p.action > best) { best = p.action; pull = d; } }
    if (['slap', 'cover', 'suppressor'].includes(work)) { best = -1; for (let d = 0.2; d <= 1; d += 0.01) { const p = drawPose(item, d); if (p.work - p.free > best) { best = p.work - p.free; pull = d; } } }
    posed(root, { show: item, pose: drawPose(item, pull) });
    if (['handle', 'bolt', 'pump', 'slide'].includes(work)) {
      const now = root.metadata.action?.parts.map(({ mesh }) => mesh.position.z) ?? [root.metadata.slide.position.z];
      assert.ok(now.every((z, i) => home[i] - z > 0.028), `${item}: the ${work} is drawn back`);
    }
    if (work === 'none' || work === 'pump') {
      const support = root.getChildMeshes().find((m) => m.name.endsWith('-l-palm') && !m.name.includes('-reload-'));
      if (work === 'pump') {
        const moved = palmCentre(support), held = root.metadata.arms.support;
        assert.ok(Math.abs(held.position.z + root.metadata.action.travel * best) < 1e-6, `${item}: the hand goes back with the pump`);
        assert.ok(moved.length() > 0.1);
      }
      continue;
    }
    const firing = work === 'handle' || work === 'bolt';
    const palm = root.getChildMeshes().find((m) => m.name.endsWith(firing ? '-r-palm' : '-l-palm') && m.name.includes('-reload-') === !firing);
    assert.ok(palm.isEnabled(), `${item}: a hand comes to its ${work}`);
    // Against the drawn piece itself: the point the hand is sent to would agree with the hand wherever it was.
    const gunMeshes = root.metadata.weaponRoot.getChildMeshes(), named = (end) => gunMeshes.filter((m) => m.name.endsWith(end));
    const pieces = firing ? root.metadata.action.parts.map(({ mesh }) => mesh) : work === 'slide' ? [root.metadata.slide] : work === 'suppressor' ? named('-silencer') : work === 'cover' ? named('-handle') : named('-rec');
    assert.ok(pieces.length, `${item} has something to work`);
    const gap = handGap(root, firing, pieces);
    assert.ok(gap < 0.012, `${item}: the hand is ${(gap * 1000).toFixed(0)} mm from the ${work}`);
    // Exactly one left hand is ever drawn.
    const left = drawn(root, (m) => m.name.endsWith('-l-palm'));
    assert.equal(left.length, 1, `${item} has ${left.length} left hands`);
    // And it is seen to be done.
    assert.ok(visible(root, (m) => m === palm).length > palm.getTotalVertices() * 0.2, `${item}: the hand on the ${work} is on screen`);
    posed(root, { show: item });
    assert.deepEqual(root.metadata.action?.parts.map(({ mesh }) => mesh.position.z) ?? [root.metadata.slide?.position.z], home, `${item}: the action is home again`);
    assert.ok(root.metadata.arms.firing.position.length() < 1e-9 && root.metadata.arms.support.position.length() < 1e-9);
  }
});

test('Draws 3: the knife is flipped, grenades are turned in the hand, and free hands arrive', () => {
  const knife = build('knife');
  posed(knife, { show: 'knife' });
  const held = knife.metadata.weaponRoot.rotation.x;
  posed(knife, { show: 'knife', pose: drawPose('knife', 0.1) });
  assert.ok(Math.abs(knife.metadata.weaponRoot.rotation.x - held) > 2, 'the knife starts in a reverse grip');
  for (const item of ['flash', 'smoke', 'incendiary']) {
    const root = build(item);
    posed(root, { show: item, pose: drawPose(item, 0.3) });
    assert.ok(Math.abs(root.metadata.weaponRoot.rotation.y) > 0.4, `${item} is turned as it comes up`);
    posed(root, { show: item });
    assert.ok(Math.abs(root.metadata.weaponRoot.rotation.y) < 1e-9);
  }
  for (const item of ['smg', 'mp9', 'mac10', 'knife', 'flash', 'smoke', 'he', 'incendiary']) {
    const root = build(item), hand = (m) => m.name.endsWith('-l-palm') && !m.name.includes('-reload-');
    posed(root, { show: item, pose: drawPose(item, 0.24) });
    assert.equal(visible(root, hand).length, 0, `${item}: the free hand is not there yet`);
    posed(root, { show: item });
    assert.ok(visible(root, hand).length > 0, `${item}: and then it is`);
  }
});

test('Draws 4: a carried weapon keeps its action in one mesh, exactly where it was', () => {
  for (const item of LONG) {
    const root = build(item), parts = root.metadata.action?.parts.map(({ mesh }) => mesh.name.replace(/^.*-gun-/, '')) ?? [];
    if (['m4a1_s', 'budget_ct', 'negev'].includes(item)) assert.equal(parts.length, 0, `${item} works another way`);
    else {
      assert.ok(parts.includes('action'), `${item} has a moving action in first person`);
      assert.ok(root.metadata.action.parts.every(({ mesh }) => mesh.getTotalVertices() > 20), `${item}: and there is something to see move`);
    }
    if (['nova', 'mag7'].includes(item)) assert.ok(parts.includes('pump'));
    const carried = create3DWeaponMesh(item, `carried-${item}`, scene, getMat, true), count = (meshes) => meshes.reduce((n, m) => n + m.getTotalVertices(), 0);
    assert.equal(carried.getChildMeshes().some((m) => m.name.endsWith('-action')), false, `${item} costs no extra draw in the world`);
    assert.equal(count(carried.getChildMeshes()), count(root.metadata.weaponRoot.getChildMeshes()), `${item} is the same weapon either way`);
    carried.dispose();
  }
});

// --- What depended on the old framing ----------------------------------------------------------------------------------

test('Reload 3: the magazine leaves the screen, a hand is always where it should be, and nothing pops at the ends', () => {
  for (const item of [...LONG, ...PISTOLS]) {
    const root = build(item), tube = item === 'nova', meta = root.metadata;
    const at = (progress) => posed(root, { show: item, over: { reload: 2 * (1 - progress), reloadDuration: 2 } });
    const one = (name) => drawn(root, (m) => m.name.endsWith(name)).length;
    for (let p = 0.02; p < 1; p += 0.03) { at(p); assert.equal(one('-l-palm'), 1, `${item} has ${one('-l-palm')} left hands at ${p.toFixed(2)}`); }
    if (!tube) {
      at(0.48);
      assert.equal(visible(root, (m) => m === meta.reloadParts.magazine).length, 0, `${item}: the magazine is out of sight at the belt`);
      assert.equal(meta.magazine.isEnabled(false), false);
      at(0.69);
      assert.ok(visible(root, (m) => m === meta.reloadParts.magazine).length > 0, `${item}: the new magazine is seen going in`);
    }
    // It is on the bolt, handle, knob or slide while that is drawn back.
    const worked = meta.action?.parts.map(({ mesh }) => mesh) ?? (meta.slide ? [meta.slide] : []);
    if (worked.length && !['nova', 'mag7'].includes(item)) {
      at(0.9);
      const firing = ['ak47', 'rifle', 'budget_t', 'sniper', 'scout'].includes(item), gap = handGap(root, firing, worked);
      assert.ok(gap < 0.012, `${item}: the hand is ${(gap * 1000).toFixed(0)} mm from what it racks`);
    }
    // The working hand takes over from the supporting one, and gives back to it, where it stands.
    const palm = (reload) => { const m = drawn(root, (x) => x.name.endsWith('-l-palm') && x.name.includes('-reload-') === reload)[0]; const p = pointsOf(m); return p.reduce((a, b) => a.add(b), Vector3.Zero()).scale(1 / p.length); };
    posed(root, { show: item });
    const before = palm(false);
    at(0.027);
    assert.ok(Vector3.Distance(before, palm(true)) < 0.10, `${item}: the hand starts from the weapon`);
    // From the hold and back to it, without a jump anywhere between.
    let last;
    for (let i = 0; i <= 240; i++) {
      at(i / 240);
      const now = [...root.position.asArray(), ...root.rotation.asArray()];
      if (last) now.forEach((v, c) => assert.ok(Math.abs(v - last[c]) < 0.05, `${item} jumps ${Math.abs(v - last[c]).toFixed(3)} at ${(i / 240).toFixed(2)} of its reload`));
      last = now;
    }
    posed(root, { show: item });
    [...root.position.asArray(), ...root.rotation.asArray()].forEach((v, c) => assert.ok(Math.abs(v - last[c]) < 0.01, `${item} ends its reload where it is held`));
    assert.ok(meta.magazine?.isEnabled(false) ?? true);
    assert.ok(root.rotation.length() < 1e-9, `${item} is back where it is held`);
  }
});

test('Throw 1: the pin is out and stays out, and the grenade never jumps between held, armed and thrown', () => {
  for (const item of ['flash', 'smoke', 'he']) for (const style of ['standard', 'underhand', 'medium']) {
    const root = build(item);
    let time = 10, last;
    const frame = (over, pinAt) => {
      poseViewmodel(root, { player: player({ equipped: item, ...over }), time, view: { show: item, pose: SWITCH_HELD, switching: false, empty: false }, sway: STILL, pinAt });
      const now = [...root.position.asArray(), ...root.rotation.asArray()];
      if (last) now.forEach((v, c) => assert.ok(Math.abs(v - last[c]) < 0.28, `${item} ${style} jumps ${Math.abs(v - last[c]).toFixed(2)} at ${time.toFixed(2)}`));
      last = now; time += 1 / 60;
    };
    frame({}, -9);
    const pinAt = time;
    while (time < 10.5) frame({ utilityPrep: { kind: item, releaseAt: 10.7, phase: time < 10.4 ? 'pin' : 'ready', throwStyle: style } }, pinAt);
    assert.equal(root.metadata.pinArm.ring.isEnabled(false), false, `${item}: the ring has been pulled`);
    const at = time;
    while (time < at + 0.64) { frame({ throwAt: at, throwKind: item, throwStyle: style }, time - 9); assert.equal(root.metadata.pinArm.ring.isEnabled(false), false, `${item}: and does not come back`); }
  }
});

test('Switch 8: a throw does not bend the weapon that comes up after it', () => {
  const root = build('ak47');
  posed(root, { show: 'ak47', time: 10.3, over: { throwAt: 10, throwKind: 'flash' } });
  assert.ok(root.rotation.length() < 1e-9 && Vector3.Distance(root.position, new Vector3(...FIRST_PERSON_HOLD)) < 1e-9);
});

test('crouched first-person holds ease through a distinct rifle and pistol pose', () => {
  for (const show of ['budget_ct', 'deagle']) {
    const root = build(show);
    const equip = player({ equipped: show, weapon: show });
    let start, previous;
    for (let i = 0; i <= 20; i++) {
      poseViewmodel(root, { player: { ...equip, crouch: i > 0 }, time: 10 + i / 60,
        view: { show, pose: SWITCH_HELD, switching: false, empty: false }, sway: STILL, pinAt: -9, crouchPose: i / 20 });
      const muzzle = root.metadata.muzzle;
      muzzle.computeWorldMatrix(true);
      const position = muzzle.getAbsolutePosition().clone();
      start ??= position;
      if (previous) assert.ok(Vector3.Distance(previous, position) < .006, `${show} settles without a muzzle pop`);
      previous = position;
    }
    assert.ok(Vector3.Distance(start, previous) > .02, `${show} visibly settles into the crouched hold`);
    assert.ok(previous.z > 0 && previous.x > 0 && previous.y < 0, `${show} muzzle remains below and right of the crosshair`);
  }
});

test('first-person grenade is held until the rendered projectile release and stays hidden during follow-through', () => {
  for (const [show, releaseAt] of [['flash', 10.08], ['he', 10.12], ['smoke', 10.2], ['incendiary', 10.12]]) {
    const root = build(show);
    for (const time of [releaseAt - .001, releaseAt, releaseAt + .06]) {
      poseViewmodel(root, { player: player({ equipped: show, throwKind: show, throwAt: 10, throwStyle: 'underhand' }), time,
        view: { show, pose: SWITCH_HELD, switching: false, empty: false }, sway: STILL, pinAt: -9, releaseAt });
      assert.equal(root.metadata.weaponRoot.isEnabled(false), time < releaseAt, `${show} at ${time}`);
    }
  }
});

test('the first-person grenade braces before a sideways tug and the pin travels with the free hand', () => {
  for (const show of THROWN) for (const human of [false, true]) {
    const root = build(show, false), pin = root.metadata.pinArm;
    const palm = (side) => root.getChildMeshes().find(mesh => mesh.name.includes(`-${side}-`) && mesh.name.endsWith('-palm'));
    const rightPalm = palm('r'), leftPalm = palm('l');
    const draw = liveDrawTime(show), start = 10, duration = .24;
    const frame = progress => {
      const time = start + duration * progress;
      const utilityPrep = human ? undefined : { kind: show, phase: progress === 1 ? 'ready' : 'pin', releaseAt: start + duration + .20 };
      poseViewmodel(root, { player: player({ equipped: show, humanControlled: human, weaponReady: human ? (1 - progress) * draw : 0, utilityPrep }),
        time, view: { show, pose: SWITCH_HELD, switching: false, empty: false }, sway: STILL, pinAt: start });
      root.computeWorldMatrix(true);
      for (const node of root.getDescendants()) node.computeWorldMatrix(true);
      const grenade = root.metadata.weaponRoot.getAbsolutePosition().clone();
      return { ring: pin.ring.position.clone(), hand: pin.node.position.clone(), grenade,
        right: rightPalm.getAbsolutePosition().clone(), left: leftPalm.getAbsolutePosition().clone(),
        brace: root.rotation.z, present: pin.ring.isEnabled(false), visible: visible(root, mesh => mesh === pin.ring).length };
    };
    const before = frame(.40), loaded = frame(.60), pulled = frame(.77);
    assert.ok(loaded.ring.x < -.03 && loaded.ring.y < .06, `${show} pin sits on the side of the shell`);
    assert.ok(loaded.present && pulled.present, 'the ring stays visible through the tug');
    assert.ok(Vector3.Distance(before.ring, loaded.ring) < .005, 'the ring holds under the initial pull');
    assert.ok(loaded.brace > .035 && pulled.brace < -.025, 'the grenade braces and gives in opposing directions');
    const travel = pulled.ring.subtract(loaded.ring);
    assert.ok(travel.x < -.07 && Math.hypot(travel.y, travel.z) < .001, 'the tug extracts the ring straight out to the side');
    assert.ok(Vector3.Distance(travel, pulled.hand.subtract(loaded.hand)) < .004, 'the free hand carries the extracted ring');
    assert.ok(loaded.grenade.z < before.grenade.z - .035, `${show}: grenade hand draws back before the pin moves`);
    assert.ok(pulled.grenade.x > loaded.grenade.x + .025 && pulled.right.x > loaded.right.x + .025, `${show}: grenade hand pulls right`);
    assert.ok(pulled.left.x < loaded.left.x - .015, `${show}: free hand pulls left`);
    assert.ok(loaded.visible && pulled.visible, `${show}: the ring stays in frame during the pull`);
    assert.equal(frame(1).present, false, 'the ring stays off after the draw or arming completes');
  }
});

test('the first-person overhand throw winds back, drives past the shoulder and follows through', (t) => {
  const show = 'flash', root = build(show), start = 10;
  const palm = root.getChildMeshes().find(mesh => mesh.name.includes('-r-') && mesh.name.endsWith('-palm'));
  for (const lead of [.08, .12]) {
    const releaseAt = start + lead;
    const frame = (time) => {
      poseViewmodel(root, { player: player({ equipped: show, humanControlled: true, throwAt: start, throwKind: show, throwStyle: 'standard' }),
        time, releaseAt, view: { show, pose: SWITCH_HELD, switching: false, empty: false }, sway: STILL, pinAt: -9 });
      root.computeWorldMatrix(true);
      for (const node of root.getDescendants()) node.computeWorldMatrix(true);
      assert.equal(root.metadata.weaponRoot.isEnabled(false), time < releaseAt);
      return palm.getAbsolutePosition().clone();
    };
    const ready = frame(start), cocked = frame(start + lead * 5 / 12), released = frame(releaseAt), follow = frame(releaseAt + .17);
    t.diagnostic(`${lead}s lead, ${(released.z - cocked.z).toFixed(3)} m drive and ${(released.x - follow.x).toFixed(3)} m across the body`);
    assert.ok(cocked.z < ready.z - .09 && cocked.y > ready.y + .10, 'the grenade hand loads high and back');
    assert.ok(released.z > cocked.z + .23 && released.x < cocked.x - .10, 'the hand drives forward and in for the release');
    assert.ok(follow.x < released.x - .10 && follow.y < released.y - .12, 'the empty hand follows across and down');
    assert.ok(visible(root, mesh => mesh === palm).length > palm.getTotalVertices() / 3, 'the empty palm stays visible in the follow-through');
  }
});

test('Switch 9: an earlier weapon\'s shot does not work the bolt, pump or recoil of the one being drawn', () => {
  for (const item of ['sniper', 'nova', 'deagle']) {
    const root = build(item), pose = drawPose(item, 0.2);
    posed(root, { show: item, pose, switching: true, time: 10, over: { lastShot: 9.75 } });
    const shot = [...root.position.asArray(), ...root.rotation.asArray()];
    posed(root, { show: item, pose, switching: true, time: 10, over: { lastShot: -100 } });
    assert.deepEqual(shot, [...root.position.asArray(), ...root.rotation.asArray()], item);
  }
});

// --- The real thing ------------------------------------------------------------------------------------------------------

test('Match: through real matches, live and at replay rate, what is drawn always agrees with the simulation', () => {
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `s-${i}`, name: `P${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[i], dna: generatePlayerDNA(p.id), intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 11, identity, { mapId: 'fontessa' });
  const live = new Map(), replay = new Map(), seen = { live: new Set(), replay: new Set() };
  let switches = 0, stowed = 0, before, kept;
  const view = (store, p, time) => { if (!store.has(p.id)) store.set(p.id, createViewmodelSwitch()); return stepViewmodelSwitch(store.get(p.id), p, time); };
  const check = (p, v, where) => {
    if (p.weaponReady === 0) {
      assert.equal(v.show, p.equipped, `${where}: ${p.name} can use the ${p.equipped} but sees the ${v.show}`);
      assert.equal(v.pose, SWITCH_HELD, `${where}: ${p.name} can use the ${p.equipped} while it is still being drawn`);
    }
    assert.ok(v.pose.offset.every(Number.isFinite));
    if (v.switching) seen[where].add(v.show);
  };
  for (let step = 0; step < 30 * 95; step++) {
    sim.step(1 / 30);
    const snap = sim.snapshot();
    for (const p of snap.players) {
      if (p.hp <= 0) { live.delete(p.id); replay.delete(p.id); continue; }
      const old = before?.players.find((q) => q.id === p.id), was = live.get(p.id)?.item;
      for (const alpha of [0.5, 1]) {
        const drawnPlayer = interpolateLivePlayer(before?.round === snap.round ? old : undefined, p, alpha);
        const v = view(live, drawnPlayer, before && before.round === snap.round ? before.time + (snap.time - before.time) * alpha : snap.time);
        check(drawnPlayer, v, 'live');
        if (v.show !== p.equipped) stowed++;
      }
      if (was && was !== p.equipped && p.weaponReady > 0.12) switches++;
      if (step % 3 === 0) check(p, view(replay, p, snap.time), 'replay');
    }
    before = snap; kept ??= snap;
  }
  assert.ok(switches > 25, `the match has weapon switches to show (${switches})`);
  assert.ok(stowed > 40, 'and weapons being put away');
  for (const where of ['live', 'replay']) assert.ok(seen[where].has('knife') && seen[where].size >= 4, `${where} showed ${[...seen[where]]}`);
});

test('Viewer: it draws what the switch shows, and only the optic while scoped', () => {
  const source = FpsLiveViewer.prototype.render.toString();
  assert.match(source, /joining\s*=\s*this\.fpMotionId\s*!==\s*followed\.id[\s\S]*stepViewmodelSwitch\(this\.fpSwitch,\s*followed,\s*renderTime,\s*joining\)/, 'a cut resets the switch');
  assert.match(source, /heldWeapon\(followed,\s*held\.show/);
  assert.match(source, /this\.mainScoped\s*=\s*zoom\s*!==\s*false/);
});
