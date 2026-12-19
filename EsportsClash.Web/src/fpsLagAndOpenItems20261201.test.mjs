// Sculpting once, staged weapons, hidden meshes, the post-round clock, gun bodies and the carried device (2026-12-01).
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { NullEngine, Scene, StandardMaterial, TransformNode, Vector3, VertexBuffer } from '@babylonjs/core';
import { EquipmentPool } from './fps/fpsEquipmentPool.ts';
import { LiveShotEffects } from './fps/fpsShotEffects.ts';
import { create3DWeaponMesh, createViewmodelMesh, FpsLiveViewer } from './fps/fpsLiveViewer.ts';
import { poseViewmodel } from './fps/fpsViewmodelPose.ts';
import { buildViewmodelArm } from './fps/fpsViewmodelArms.ts';
import { SWITCH_HELD } from './fps/fpsViewmodelSwitch.ts';
import { buildReceiver, SCULPTED_RECEIVERS, weaponHandling } from './fps/fpsWeaponDetail.ts';
import { buildBaked, Sculpt, sculptParts } from './fps/fpsMeshSculpt.ts';
import { compactLiveRig, LiveRenderCache, LiveTintMaterials, skipHiddenMeshes } from './fps/fpsLiveRenderOptimization.ts';
import { resolveOperativeStyle } from './fps/fpsOperativeDesign.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

const engine = new NullEngine(), scene = new Scene(engine), mats = new Map();
const getMat = (hex) => { if (!mats.has(hex)) mats.set(hex, new StandardMaterial(hex, scene)); return mats.get(hex); };
after(() => { scene.dispose(); engine.dispose(); });
const bytes = (mesh) => [VertexBuffer.PositionKind, VertexBuffer.NormalKind, VertexBuffer.ColorKind].map((k) => Array.from(mesh.getVerticesData(k) ?? []).join()).join('|');

// --- Sculpting -------------------------------------------------------------------------------------------------------

test('Sculpt 1: a part is sculpted once, and every copy is its own', () => {
  let made = 0;
  const make = () => sculptParts('test:once', (put) => { made++; put('a', new Sculpt().box([0, 0, 0], [0.1, 0.2, 0.3], { bevel: 0.01, tint: [0.5, 0.6, 0.7] }), '#8a9199', [1, 2, 3]); });
  const [part] = make(), again = make()[0];
  assert.equal(made, 1);
  assert.ok(again === part);
  assert.deepEqual(part.at, [1, 2, 3]);
  const one = buildBaked(part.baked, 'one', scene, getMat(part.hex)), two = buildBaked(part.baked, 'two', scene, getMat(part.hex)), before = bytes(two);
  // Merging writes into a mesh's arrays; the other copy and the kept part must not feel it.
  one.position.x = 5;
  one.bakeCurrentTransformIntoVertices();
  assert.notEqual(bytes(one), before);
  assert.equal(bytes(two), before);
  assert.equal(bytes(buildBaked(part.baked, 'three', scene)), before);
  assert.equal(bytes(new Sculpt().box([0, 0, 0], [0.1, 0.2, 0.3], { bevel: 0.01, tint: [0.5, 0.6, 0.7] }).build('four', scene)), before, 'and it is what sculpting it directly gives');
});

test('Sculpt 2: what is kept is bounded, and the least recently used goes first', () => {
  const made = new Map(), make = (key) => sculptParts(`bound:${key}`, (put) => { made.set(key, (made.get(key) ?? 0) + 1); put('a', new Sculpt().box([0, 0, 0], [0.1, 0.1, 0.1]), '#8a9199'); });
  for (let i = 0; i < 400; i++) { make(i); make(0); }
  assert.equal(made.get(0), 1, 'one in constant use is never let go');
  make(1);
  assert.equal(made.get(1), 2, 'one long unused is sculpted again');
});

test('Sculpt 3: an arm is remade for everything that changes it, and for nothing else', () => {
  const style = { ...resolveOperativeStyle('ct', 'keys', 0), sleeveRolled: false, fingerless: false };
  const arm = (over = {}, o = {}) => { const root = new TransformNode('r', scene), meshes = buildViewmodelArm({ id: 'k', scene, getMat, side: 'l', hold: 'support', target: [0, 0, 0], parent: root, style: { ...style, ...over }, ...o }); return meshes.map((m) => `${m.name}:${m.material.name}:${bytes(m)}`).join('\n'); };
  const base = arm();
  assert.equal(arm(), base);
  for (const [field, value] of Object.entries({ sleeveRolled: true, fingerless: true, glove: '#112233', fabric: '#223344', trim: '#334455', knuckle: '#445566', secondaryAccent: '#556677' })) assert.notEqual(arm({ [field]: value }), base, `${field} is seen`);
  assert.notEqual(arm({ fingerless: true, skin: '#667788' }), arm({ fingerless: true }), 'skin is seen');
  for (const [name, o] of Object.entries({ side: { side: 'r' }, hold: { hold: 'magazine' }, reach: { reach: 0.3 }, forearm: { forearm: [0.1, -0.2, -0.9] }, fingers: { fingers: [0, 0, 1] }, palmTo: { palmTo: [-1, 0, 0] } })) assert.notEqual(arm({}, o), base, `${name} is seen`);
  const grip = (weapon) => arm({}, { side: 'r', hold: 'grip', handling: weaponHandling(weapon) });
  assert.notEqual(grip('deagle'), grip('ak47'), 'and the weapon it grips');
  assert.equal(arm({}, { target: [0.1, 0.2, 0.3] }), base, 'where the hand goes does not change its shape');
});

test('Sculpt 4: a repeated weapon costs a fraction of the first', () => {
  const time = (f) => { const t = performance.now(); f(); return performance.now() - t; };
  const build = (id) => { createViewmodelMesh('negev', 'red', id, scene, getMat, true).dispose(); create3DWeaponMesh('negev', id, scene, getMat, true).dispose(); };
  const first = time(() => build('a')), later = Math.min(...Array.from({ length: 5 }, (_, i) => time(() => build(`b${i}`))));
  assert.ok(later < first * 0.5, `first ${first.toFixed(1)} ms, again ${later.toFixed(1)} ms`);
});

// --- Only what can be drawn ------------------------------------------------------------------------------------------

test('Scene: hidden meshes are never offered to be drawn, and come back when shown', () => {
  const s = new Scene(new NullEngine());
  const root = new TransformNode('weapon', s), child = new Sculpt().box([0, 0, 0], [1, 1, 1]).build('child', s), other = new Sculpt().box([0, 0, 0], [1, 1, 1]).build('other', s);
  child.parent = root;
  const byDefault = () => s.meshes.filter((m) => m.isEnabled()).map((m) => m.name);
  skipHiddenMeshes(s);
  const offered = () => { const c = s.getActiveMeshCandidates(); assert.equal(c.data.length, c.length); return c.data.slice(0, c.length).map((m) => m.name); };
  assert.deepEqual(offered(), byDefault());
  root.setEnabled(false);
  assert.deepEqual(offered(), ['other'], 'a mesh whose parent is hidden is hidden');
  let readied = 0; child.isReady = () => { readied++; return true; };
  offered();
  assert.equal(readied, 0);
  root.setEnabled(true);
  assert.deepEqual(offered(), byDefault());
  other.dispose();
  assert.deepEqual(offered(), ['child']);
  s.dispose();
});

// --- Weapons prepared in stages ----------------------------------------------------------------------------------------

const viewerFor = () => {
  const s = new Scene(new NullEngine()), m = new Map(), v = Object.create(FpsLiveViewer.prototype);
  const roots = () => s.transformNodes.filter((n) => n.name === 'viewmodel-viewmodel-gun');
  Object.assign(v, { scene: s, camera: undefined, actors: new Map(), prewarmedSig: '', prewarming: undefined, fpWeaponViews: new LiveRenderCache(72, () => {}),
    material: (hex) => { if (!m.has(hex)) m.set(hex, new StandardMaterial(hex, s)); return m.get(hex); }, shotEffects: new LiveShotEffects(s), rigTints: new LiveTintMaterials(s, 'rig-tint'),
    kit: new EquipmentPool((item, attacking) => v.compactEquipment(create3DWeaponMesh(item, 'kit-' + item, s, hex => v.material(hex), attacking))) });
  return { v, s, roots, done: () => s.dispose() };
};
const person = (id, over = {}) => ({ id, team: 'red', attacking: true, hp: 100, equipped: 'ak47', primaryWeapon: 'ak47', secondaryWeapon: 'glock', flash: 1, smoke: 0, he: 0, incendiary: 0, ...over });

test('Prewarm 1: what players may hold is built a stage at a time, hidden, and then left alone', () => {
  const { v, s, roots, done } = viewerFor(), players = [person('a'), person('b', { secondaryWeapon: 'deagle' })], variants = new Map([['a', 0], ['b', 1]]);
  let most = 0, calls = 0;
  for (; calls < 200 && !v.prewarmedSig; calls++) {
    const before = s.meshes.length;
    v.prewarmWeapons(players, variants, 1, players[0]);
    most = Math.max(most, s.meshes.length - before);
    for (const root of roots()) assert.equal(root.isEnabled(), false, 'nothing being prepared is ever on screen');
  }
  const keys = ['ak47', 'knife', 'glock', 'flash'].map((w) => `true:red:${w}:0`).concat(['ak47', 'knife', 'deagle'].map((w) => `true:red:${w}:1`));
  for (const key of keys) assert.ok(v.fpWeaponViews.has(key), `${key} is ready`);
  assert.equal(roots().length, keys.length, 'each is built once');
  const whole = roots()[0].getChildMeshes().length;
  assert.ok(most < whole * 0.55, `no call builds most of a weapon (${most} of ${whole} pieces)`);
  assert.ok(v.prewarmedSig, 'it knows when it is done');
  assert.ok(calls > keys.length * 3);
  const before = s.meshes.length;
  for (let i = 0; i < 20; i++) v.prewarmWeapons(players, variants, 1, players[0]);
  assert.equal(s.meshes.length, before, 'and then nothing more');
  done();
});

test('Prewarm 2: a weapon needed at once is finished, not built twice', () => {
  const { v, roots, done } = viewerFor(), a = person('a'), variants = new Map([['a', 0]]), style = resolveOperativeStyle('t', 'a', 0);
  v.prewarmWeapons([a], variants, 1, a);
  v.prewarmWeapons([a], variants, 1, a);
  assert.equal(v.prewarming.key, 'true:red:ak47:0');
  const held = v.heldWeapon(a, 'ak47', 0, style);
  assert.equal(roots().length, 1);
  assert.equal(v.prewarming, undefined);
  assert.ok(held.root.metadata.weaponRoot && held.root.metadata.reloadParts, 'and it is whole');
  assert.ok(v.heldWeapon(a, 'ak47', 0, style) === held);
  // Another one, while something else is being prepared, leaves that alone.
  v.prewarmWeapons([a], variants, 1, a);
  const waiting = v.prewarming?.key;
  v.heldWeapon(a, 'smoke', 0, style);
  assert.equal(v.prewarming?.key, waiting);
  for (let i = 0; i < 80; i++) v.prewarmWeapons([a], variants, 1, a);
  assert.ok(['ak47', 'knife', 'glock', 'flash', 'smoke'].every((w) => v.fpWeaponViews.has(`true:red:${w}:0`)));
  assert.equal(roots().length, 5);
  done();
});

test('Prewarm 3: a player keeps everything they can carry, so changing weapons rebuilds nothing', () => {
  const { v, done } = viewerFor(), view = {}, p = person('a'), items = ['ak47', 'glock', 'knife', 'flash', 'smoke', 'he', 'incendiary', 'bomb'];
  const first = items.map((w) => v.worldWeapon(view, p, w));
  items.forEach((w, i) => assert.ok(v.worldWeapon(view, p, w) === first[i], `${w} is kept`));
  done();
});

// --- After the round ------------------------------------------------------------------------------------------------------

const game = () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `p-${i}`, name: `P${i}`, stats: { rifling: 80, positioning: 80, entry: 80, sniping: 80, utility: 80, shotcalling: 80 } }));
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 }, coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[i], dna: generatePlayerDNA(p.id), intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 1337, identity);
};

test('Post-round 1: draws and reloads run on once no enemy is left, and while one is', () => {
  for (const enemies of [0, 1]) {
    const sim = game(), p = sim.actors[0];
    sim.phase = 'post'; sim.roundWinner = p.team; sim.time = 100;
    for (const other of sim.actors) other.hp = other === p ? 100 : enemies && other === sim.actors.find((a) => a.team !== p.team) ? 100 : 0;
    const enemy = sim.actors.find((a) => a.hp > 0 && a !== p);
    if (enemy) Object.assign(enemy, { x: -30, z: -40 });
    Object.assign(p, { x: 20, z: 30, equipped: p.weapon, weaponReady: 0.5, reload: 0.6, reloadDuration: 2, reloadRounds: 7, ammo: 3, reserve: 20, path: [], goal: undefined, postRoamAt: 1e9, contact: undefined, contactAt: -100, target: undefined, nextSense: 1e9 });
    const clocks = [];
    for (let i = 0; i < 30; i++) { sim.time += 1 / 30; sim.stepPostRound(1 / 30); clocks.push(p.weaponReady); }
    assert.equal(p.weaponReady, 0, `${enemies} enemies left: the weapon is ready a second later`);
    const handling = sim.drainAudioCues().filter(c => c.kind === 'handling' && c.weapon === p.weapon);
    assert.ok(handling.some(c => c.phase === 'rack') && handling.some(c => c.phase === 'draw'));
    assert.ok(clocks[5] < 0.36 && clocks[5] > 0.26, 'it runs at the rate of time, not twice it');
    assert.deepEqual([p.reload, p.ammo, p.reloadRounds], [0, 10, 0], 'and the reload is finished');
  }
});

test('Post-round 2: through real rounds, nobody is left half drawn', () => {
  const sim = game();
  let ticks = 0, unready = 0, longest = 0;
  const since = new Map();
  for (let i = 0; i < 30 * 260 && sim.round < 3; i++) {
    sim.step();
    if (sim.phase !== 'post') { since.clear(); continue; }
    for (const p of sim.actors) {
      if (p.hp <= 0) continue;
      ticks++;
      if (p.weaponReady > 0) unready++;
      since.set(p.id, p.weaponReady > 0 ? (since.get(p.id) ?? 0) + 1 / 30 : 0);
      longest = Math.max(longest, since.get(p.id));
    }
  }
  assert.ok(ticks > 200, 'rounds were played to their end');
  assert.ok(unready / ticks < 0.35, `${(100 * unready / ticks).toFixed(0)}% of post-round time is spent drawing`);
  assert.ok(longest < 3, `the longest draw lasts ${longest.toFixed(1)} s`);
});

// --- Gun bodies -----------------------------------------------------------------------------------------------------------

/** Half width of each old block, which pins, slots and hands sit on, and how far back and forward the body may reach. */
const BODIES = { mp9: [0.023, -0.115, 0.20], mac10: [0.024, -0.152, 0.17], mag7: [0.026, -0.146, 0.315], nova: [0.025, -0.195, 0.52] };
/** Where a ray along one axis first meets a mesh. */
const firstHit = (mesh, from, axis, sign) => {
  const p = points(mesh), idx = mesh.getIndices(), [u, v] = ['x', 'y', 'z'].filter((k) => k !== axis);
  let best;
  for (let t = 0; t < idx.length; t += 3) {
    const a = p[idx[t]], b = p[idx[t + 1]], c = p[idx[t + 2]], area = (b[u] - a[u]) * (c[v] - a[v]) - (b[v] - a[v]) * (c[u] - a[u]);
    if (Math.abs(area) < 1e-14) continue;
    const s = ((b[u] - from[u]) * (c[v] - from[v]) - (b[v] - from[v]) * (c[u] - from[u])) / area, r = ((c[u] - from[u]) * (a[v] - from[v]) - (c[v] - from[v]) * (a[u] - from[u])) / area;
    if (s < 0 || r < 0 || s + r > 1) continue;
    const at = a[axis] * s + b[axis] * r + c[axis] * (1 - s - r);
    if ((at - from[axis]) * sign > 0 && (best === undefined || (at - best) * sign < 0)) best = at;
  }
  return best;
};
const points = (mesh) => { const pos = mesh.getVerticesData(VertexBuffer.PositionKind), w = mesh.computeWorldMatrix(true), out = []; for (let i = 0; i < pos.length; i += 3) out.push(Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), w)); return out; };

test('Bodies 1: each is sculpted, closed, faces outward, and keeps the old sides', () => {
  // The four original bodies keep their fittings; guns sculpted later (Talon R3, Trailfinder, Bulwark N100, Halberd B3) must be just as sound.
  for (const weapon of Object.keys(BODIES)) assert.ok(SCULPTED_RECEIVERS.has(weapon), `${weapon} is sculpted`);
  for (const weapon of SCULPTED_RECEIVERS) {
    const [side, rear, front] = BODIES[weapon] ?? [];
    const mesh = buildReceiver({ id: weapon, scene, getMat }, weapon), pos = mesh.getVerticesData(VertexBuffer.PositionKind), nrm = mesh.getVerticesData(VertexBuffer.NormalKind), idx = mesh.getIndices(), p = points(mesh);
    assert.ok(p.length > 1200, `${weapon} has ${p.length} vertices`);
    let against = 0, total = 0;
    const edges = new Map(), key = (i) => [0, 1, 2].map((k) => Math.round(pos[i * 3 + k] * 4e4)).join();
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], at = (arr, i) => new Vector3(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]);
      const face = Vector3.Cross(at(pos, b).subtract(at(pos, a)), at(pos, c).subtract(at(pos, a))).scale(-1), size = face.length();
      total += size; if (Vector3.Dot(face, at(nrm, a).add(at(nrm, b)).add(at(nrm, c))) < 0) against += size;
      for (const [u, v] of [[a, b], [b, c], [c, a]]) { const e = `${key(u)}|${key(v)}`; edges.set(e, (edges.get(e) ?? 0) + 1); }
    }
    assert.ok(against / total < 0.02, `${weapon} faces outward`);
    let open = 0; for (const [e, n] of edges) { const [u, v] = e.split('|'); if ((edges.get(`${v}|${u}`) ?? 0) !== n) open++; }
    assert.ok(open / edges.size < 0.01, `${weapon} is closed (${open} of ${edges.size} edges open)`);
    if (side === undefined) { mesh.dispose(); continue; }
    assert.ok(Math.max(...p.map((v) => Math.abs(v.x))) < side + 0.013, `${weapon} is no wider than its fittings`);
    // Looked at from either side, its skin is where the pins, slots and ports expect it.
    let on = 0, rays = 0;
    for (const sign of [-1, 1]) for (let z = -0.08; z <= 0.1; z += 0.0073) for (const y of [0.0123, 0.0453]) { const x = firstHit(mesh, new Vector3(sign * 0.2, y, z), 'x', -sign); rays++; if (x !== undefined && Math.abs(Math.abs(x) - side) < 0.0045) on++; }
    assert.ok(on / rays > 0.85, `${weapon} keeps its sides (${on} of ${rays} rays)`);
    const z = p.map((v) => v.z);
    assert.ok(Math.min(...z) > rear && Math.max(...z) < front, `${weapon} reaches from ${Math.min(...z)} to ${Math.max(...z)}`);
    assert.ok(Math.min(...z) < rear + 0.03 && Math.max(...z) > front - 0.03, `${weapon} is whole`);
    mesh.dispose();
  }
});

test('Bodies 2: a carried gun still costs four draws, and its barrel, muzzle and trigger have not moved', () => {
  const tints = new LiveTintMaterials(scene, 'bodies'), muzzles = { mp9: [0.035, 0.24], mac10: [0.03, 0.22], mag7: [0.045, 0.33], nova: [0.042, 0.535] };
  for (const weapon of SCULPTED_RECEIVERS) {
    const gun = create3DWeaponMesh(weapon, `b-${weapon}`, scene, getMat, true), m = gun.metadata.muzzle.position;
    if (muzzles[weapon]) assert.ok(Math.abs(m.y - muzzles[weapon][0]) < 1e-6 && Math.abs(m.z - muzzles[weapon][1]) < 2e-3, `${weapon} muzzle at ${m.y}, ${m.z}`);
    assert.ok(gun.metadata.magazine || weapon === 'nova', `${weapon} has a magazine`);
    // The trigger hangs below the body, in its guard, not inside it.
    const h = weaponHandling(weapon), body = gun.getChildMeshes().find((x) => x.name === `b-${weapon}-rec`);
    for (const dz of [-0.004, 0.0003, 0.008, 0.016]) { const roof = firstHit(body, new Vector3(0.0003, -0.3, h.pivotZ + dz), 'y', 1); assert.ok(roof > h.guardTop - 0.006 && roof < h.guardTop + 0.02, `${weapon}: the body ends at ${roof?.toFixed(4)}, the guard begins at ${h.guardTop}`); }
    compactLiveRig(gun, tints, () => false);
    const drawn = gun.getChildMeshes().filter((x) => x.isEnabled() && x.getTotalVertices() > 0);
    assert.ok(drawn.length <= 4, `${weapon} draws ${drawn.length}`);
    assert.ok(drawn.reduce((n, x) => n + x.getTotalVertices(), 0) < 7500);
    gun.dispose();
  }
});

// --- The carried device -----------------------------------------------------------------------------------------------------

const TALL = Math.tan(1.12 / 2), WIDE = TALL * 16 / 9, STILL = { right: 0, up: 0, forward: 0, pitch: 0, yaw: 0, roll: 0 };
/** Part of a 16:9 screen the drawn triangles fill. */
const coverage = (meshes) => {
  const N = 160, M = 90, hit = new Uint8Array(N * M);
  for (const mesh of meshes) {
    const q = points(mesh).map((v) => (v.z > 0.06 ? [(v.x / v.z / WIDE + 1) / 2 * N, (1 - v.y / v.z / TALL) / 2 * M] : undefined)), idx = mesh.getIndices();
    for (let k = 0; k < idx.length; k += 3) {
      const [a, b, c] = [q[idx[k]], q[idx[k + 1]], q[idx[k + 2]]];
      if (!a || !b || !c) continue;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      const side = (p, r, x, y) => ((r[0] - p[0]) * (y - p[1]) - (r[1] - p[1]) * (x - p[0])) / area;
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(M - 1, Math.max(a[1], b[1], c[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(N - 1, Math.max(a[0], b[0], c[0])); x++) {
        if (side(a, b, x + 0.5, y + 0.5) >= 0 && side(b, c, x + 0.5, y + 0.5) >= 0 && side(c, a, x + 0.5, y + 0.5) >= 0) hit[y * N + x] = 1;
      }
    }
  }
  return hit.reduce((n, v) => n + v, 0) / (N * M);
};
const posed = (raise, channel = 0) => {
  const root = createViewmodelMesh('bomb', 'red', `d-${raise}`, scene, getMat, true);
  poseViewmodel(root, { player: { id: 'p', equipped: 'bomb', weapon: 'ak47', reload: 0, lastShot: -100, lastSwing: -100, channel }, time: 10, view: { show: 'bomb', pose: SWITCH_HELD, switching: false, empty: false }, sway: STILL, pinAt: -9, raise });
  root.computeWorldMatrix(true); for (const n of root.getDescendants()) n.computeWorldMatrix(true);
  const on = (filter) => root.getChildMeshes().filter((m) => m.isEnabled() && m.getTotalVertices() && filter(m)).flatMap(points).filter((v) => v.z > 0.06).map((v) => [v.x / v.z / WIDE, v.y / v.z / TALL]);
  const block = on((m) => m.name.includes('c4-') && !m.name.includes('wire')), inside = block.filter(([x, y]) => Math.abs(x) <= 1 && Math.abs(y) <= 1);
  const face = Vector3.TransformNormal(new Vector3(0, 0, 1), root.metadata.weaponRoot.getWorldMatrix()).normalize(), at = root.metadata.weaponRoot.getAbsolutePosition().clone().normalize();
  const out = { top: Math.max(...inside.map((p) => p[1])), left: Math.min(...inside.map((p) => p[0])), right: Math.max(...inside.map((p) => p[0])), squareness: -Vector3.Dot(face, at), hands: on((m) => /-(palm|fingers)$/.test(m.name) && !m.name.includes('-reload-')).filter(([x, y]) => Math.abs(x) <= 1 && y >= -1).length };
  out.covers = coverage(root.getChildMeshes().filter((m) => m.isEnabled() && m.getTotalVertices() && !m.name.includes('-reload-')));
  root.dispose();
  return out;
};

test('Device: carried low and aside, raised square to the eye to be armed, and eased between', () => {
  const carried = posed(0), armed = posed(1, 0.1);
  // It used to cover 11.7% of the screen, hands and all.
  assert.ok(carried.covers < 0.07, `carried, it covers ${(100 * carried.covers).toFixed(1)}% of the screen`);
  assert.ok(carried.left > -0.10 && carried.top < -0.40, 'it is low, and to the right');
  assert.ok(carried.top > -0.75, 'but still seen');
  assert.ok(carried.hands > 40, 'in the hand');
  assert.ok(armed.top > carried.top + 0.08, 'it comes up to be armed');
  assert.ok(armed.squareness > carried.squareness + 0.02, 'and turns its keypad to the eye');
  let last = posed(0);
  for (let r = 0.05; r <= 1.0001; r += 0.05) { const now = posed(r); assert.ok(Math.abs(now.top - last.top) < 0.06, 'with no jump on the way'); last = now; }
  const source = FpsLiveViewer.prototype.render.toString();
  assert.match(source, /this\.fpRaise\s*=\s*joining\s*\?\s*arming\s*:\s*mix\(/, 'the viewer eases it, and a cut takes it as it is');
  assert.match(source, /raise:\s*this\.fpRaise/);
});

// --- The viewer uses all of it ------------------------------------------------------------------------------------------------

test('Viewer: rigged bodies staged before readiness, weapons prepared every frame, hidden meshes skipped', () => {
  const source = FpsLiveViewer.prototype.render.toString();
  const preparing=FpsLiveViewer.prototype.prepareOperatives.toString();
  assert.match(preparing,/await this\.operativeRigs\.prepare\(\)/);
  assert.match(preparing,/requestAnimationFrame/);
  assert.match(preparing,/this\.actors\.set\(player\.id,view\)/);
  assert.match(source, /this\.prewarmWeapons\(players,\s*playerVariants,\s*current\.round,\s*followed\)/);
  assert.match(FpsLiveViewer.toString(), /skipHiddenMeshes\(this\.scene\)/);
});
