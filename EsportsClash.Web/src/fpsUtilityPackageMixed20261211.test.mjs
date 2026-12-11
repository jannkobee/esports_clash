// P9 (CHECK): the execute's molotovs and HEs are one scored package. Properties, not pinned choices:
// evidence raises HE value, each pick adds less than the one before, fire on the team's own entry is
// priced, reach and smoke-extinguishing physics hold, and no count or kind gate remains in the source.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextPackageFlash, nextPackageItem, packageFriendlyInterference, packageOwnValue, packageRankOccupancy, PACKAGE_FLASH_REACH, PACKAGE_REACH } from './fps/fpsUtilityPackage.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from './fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
const pt = (x, z) => ({ x, z });
const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function fixture(seed, { cue = false, smokedShare = 0 } = {}) {
  const r = rng(seed);
  const targets = Array.from({ length: 6 }, () => ({ point: pt(r() * 30, 20 + r() * 20), plannedKinds: r() < .3 ? ['incendiary'] : [], noFire: r() < smokedShare }));
  const throwers = Array.from({ length: 4 }, (_, i) => ({ id: `t${i}`, point: pt(r() * 30, r() * 12), incendiary: r() < .7 ? 1 : 0, he: r() < .7 ? 1 : 0 }));
  const cues = cue ? [{ point: targets[Math.floor(r() * targets.length)].point, certainty: .9, age: .4, radius: 1 }] : [];
  const ctx = { targets, pockets: [{ point: targets[0].point, confidence: r() * .6 }], cues, ownEntries: [pt(r() * 30, 14)],
    existing: [], age: r() * 3, clockShare: .3 + r() * .6, fireRadius: 4.2 };
  return { ctx, throwers };
}
function runPackage(ctx, throwers) {
  const thrown = [], used = new Set(), out = [];
  for (;;) {
    const next = nextPackageItem(ctx, throwers, thrown, [], used);
    if (!next) break;
    out.push(next); thrown.push(next); used.add(next.throwerId);
  }
  return out;
}

test('1. a fresh, certain cue raises the HE value and HE use (direction, 200 fixtures)', () => {
  const base = { targets: [], pockets: [], ownEntries: [], existing: [], age: 1, clockShare: .5, fireRadius: 4.2 };
  const p = pt(10, 30);
  const weak = packageOwnValue({ ...base, cues: [{ point: p, certainty: .4, age: 2, radius: 3 }] }, { kind: 'he', point: p }, false);
  const strong = packageOwnValue({ ...base, cues: [{ point: p, certainty: .9, age: .3, radius: 1 }] }, { kind: 'he', point: p }, false);
  assert.ok(strong > weak, `HE value did not rise with evidence: ${weak} -> ${strong}`);
  let withCue = 0, without = 0;
  for (let s = 1; s <= 200; s++) {
    withCue += runPackage(...Object.values(fixture(s, { cue: true }))).filter(a => a.kind === 'he').length;
    without += runPackage(...Object.values(fixture(s))).filter(a => a.kind === 'he').length;
  }
  assert.ok(withCue > without, `HEs with a cue ${withCue}, without ${without}`);
  assert.ok(withCue > 0, 'no HE was ever chosen, so the check proved nothing');
});

test('2. each grenade adds no more than the one before it, and packages vary in size (invariant, 300 fixtures)', () => {
  const sizes = new Set();
  for (let s = 1; s <= 300; s++) {
    const { ctx, throwers } = fixture(s, { cue: s % 2 === 0 });
    const pack = runPackage(ctx, throwers);
    sizes.add(pack.length);
    for (let i = 1; i < pack.length; i++) assert.ok(pack[i].value <= pack[i - 1].value + 1e-9, `seed ${s}: value rose within the package`);
  }
  assert.ok(sizes.size >= 3, `package sizes did not vary: ${[...sizes]}`);
});

test('3. fire on the team\'s own entry is priced, more the closer it lands (direction)', () => {
  const ctx = { ownEntries: [pt(0, 0)], fireRadius: 4.2 };
  const costs = [0, 3, 6, 9, 14].map(d => packageFriendlyInterference(ctx, { kind: 'incendiary', point: pt(d, 0) }));
  for (let i = 1; i < costs.length; i++) assert.ok(costs[i] <= costs[i - 1], `interference rose with distance: ${costs}`);
  assert.ok(costs[0] > costs[costs.length - 1]);
  assert.ok(packageFriendlyInterference(ctx, { kind: 'he', point: pt(0, 0) }) < costs[0], 'an HE on the entry should cost less than fire');
});

test('4. physics holds: reach, one throw per thrower, no fire into smoke (invariant, 300 fixtures)', () => {
  let burns = 0;
  for (let s = 1; s <= 300; s++) {
    const { ctx, throwers } = fixture(s, { cue: true, smokedShare: .4 });
    const pack = runPackage(ctx, throwers);
    const ids = pack.map(a => a.throwerId);
    assert.equal(new Set(ids).size, ids.length, `seed ${s}: a thrower was used twice`);
    for (const a of pack) {
      const t = throwers.find(x => x.id === a.throwerId);
      assert.ok(t[a.kind] > 0, `seed ${s}: ${a.kind} from a thrower who has none`);
      assert.ok(hyp(t.point, a.point) <= PACKAGE_REACH[a.kind] + 1e-9, `seed ${s}: throw beyond reach`);
      if (a.kind === 'incendiary') { burns++; assert.ok(!ctx.targets.find(x => x.point === a.point).noFire, `seed ${s}: fire into smoke`); }
    }
  }
  assert.ok(burns > 0, 'no burn was ever chosen, so the check proved nothing');
});

test('5. the execute uses the package and keeps no burn-count or HE gate (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const block = src.match(/const plannedBurns=[\s\S]*?order\.mollySent=true;/)[0];
  assert.match(block, /nextPackageItem\(/);
  assert.ok(!/burnCount/.test(src), 'the burn count gate is still present');
  assert.ok(!/b\.age<2\.4&&b\.certainty>=\.5/.test(block), 'the HE evidence threshold is still present');
});

const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
function makeSim(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `pk-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 75, sniping: 75, entry: 75, utility: 75, positioning: 75, shotcalling: 75 } }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id),
      intensity: 0.6, roleSuitability: 0.6, familiarity: 0.5 }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId: 'fontessa' });
}

test('6. a likelier hold is worth more fire, and the prior falls with rank (direction)', () => {
  const ctx = { targets: [], pockets: [], cues: [], ownEntries: [], existing: [], age: 0, clockShare: .5, fireRadius: 4.2 };
  const item = { kind: 'incendiary', point: pt(0, 0) };
  assert.ok(packageOwnValue(ctx, item, false, .9) > packageOwnValue(ctx, item, false, .2));
  for (let r = 1; r < 6; r++) assert.ok(packageRankOccupancy(r) < packageRankOccupancy(r - 1));
  assert.equal(packageRankOccupancy(-1), 0, 'a point that is not a ranked hold has no prior');
});

test('7. the call plan\'s burns and HEs come from the package: carried, outside planned smokes, sized by value (3 seeds x 2 sites x 2 modes)', () => {
  let burns = 0, sizes = new Set();
  for (const seed of [101, 202, 303]) {
    const sim = makeSim(seed);
    Object.assign(sim, { phase: 'live', time: 30, roundLiveAt: 10, liveElapsed: 20, remaining: 95 });
    const team = sim.attackTeam, squad = sim.actors.filter(a => a.team === team);
    for (const [mi, a] of squad.entries()) Object.assign(a, { smoke: 1, flash: 2, incendiary: mi % 2, he: 1 });
    for (const site of ['A', 'B']) for (const mode of ['execute', 'probe']) {
      const { utilityPlan } = sim.buildCallUtilityPlan(team, mode, site, squad);
      const pack = utilityPlan.filter(u => u.kind === 'incendiary' || u.kind === 'he');
      sizes.add(pack.length); burns += pack.filter(u => u.kind === 'incendiary').length;
      assert.ok(pack.filter(u => u.kind === 'incendiary').length <= squad.filter(a => a.incendiary > 0).length, 'more burns than molotovs carried');
      for (const u of pack) for (const sm of utilityPlan.filter(x => x.kind === 'smoke'))
        assert.ok(Math.hypot(sm.target.x - u.target.x, sm.target.z - u.target.z) >= 4.5, `${seed} ${site} ${mode}: ${u.kind} inside a planned smoke`);
    }
  }
  assert.ok(burns > 0, 'no burn was ever planned, so the check proved nothing');
});

test('8. the call plan has no first-uncovered-hold recipe left (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const body = src.match(/private buildCallUtilityPlan\([\s\S]*?\n  }\n/)[0];
  assert.match(body, /planUtilityPackage\(/);
  assert.ok(!/holds\.find\(h=>!covered\(h\)\)/.test(body), 'the plan still burns the first uncovered hold');
});

function flashRun(seed, { evidence, delayCost, up = [] }) {
  const r = rng(seed);
  const threats = Array.from({ length: 3 }, () => pt(r() * 24, 24 + r() * 14));
  const throwers = Array.from({ length: 3 }, (_, i) => ({ id: `f${i}`, point: pt(r() * 24, 8 + r() * 6), flash: 1 + (r() < .5 ? 1 : 0) }));
  const flashes = [...up], out = [];
  for (let sent = 0; sent < 8; sent++) {
    const next = nextPackageFlash({ threats, cues: [], siteEvidence: evidence, flashes, others: [], clockShare: .6, sent, delayCost }, throwers);
    if (!next) break;
    out.push({ ...next, thrower: throwers.find(t => t.id === next.throwerId) }); flashes.push(next.point);
  }
  return { out, threats };
}

test('9. flashes are sized by value: evidence and a prepared execute bring more, a flash already up brings fewer (direction, 300 fixtures)', () => {
  let prepared = 0, fast = 0, blind = 0, covered = 0, open = 0;
  for (let s = 1; s <= 300; s++) {
    prepared += flashRun(s, { evidence: 1, delayCost: 0 }).out.length;
    fast += flashRun(s, { evidence: 1, delayCost: .3 }).out.length;
    blind += flashRun(s, { evidence: 0, delayCost: 0 }).out.length;
    const { threats } = flashRun(s, { evidence: 1, delayCost: 0 });
    open += flashRun(s, { evidence: 1, delayCost: 0 }).out.length;
    covered += flashRun(s, { evidence: 1, delayCost: 0, up: [threats[0]] }).out.length;
  }
  assert.ok(prepared > fast, `prepared ${prepared} vs fast ${fast}`);
  assert.ok(prepared > blind, `with evidence ${prepared} vs without ${blind}`);
  assert.ok(covered < open, `flash already up ${covered} vs none ${open}`);
  assert.ok(fast > 0 && blind > 0, 'a fast or no-evidence execute never flashed, so the first flash is no longer thrown');
});

test('10. every flash is within reach of a thrower who carries one (invariant, 300 fixtures)', () => {
  for (let s = 1; s <= 300; s++) for (const f of flashRun(s, { evidence: 1, delayCost: 0 }).out) {
    assert.ok(f.thrower.flash > 0);
    assert.ok(hyp(f.thrower.point, f.point) < PACKAGE_FLASH_REACH, `seed ${s}: flash beyond reach`);
  }
});

test('11. no flash count cap remains, and the execute reads teammates\' prepared grenades (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const opp = readFileSync(new URL('./fps/fpsLiveExecuteOpportunity.ts', import.meta.url), 'utf8');
  assert.ok(!/maxFlashes|maxForEvidence/.test(src + opp), 'a flash count cap is still present');
  assert.match(src, /nextPackageFlash\(flashCtx/);
  const block = src.match(/const plannedBurns=[\s\S]*?order\.mollySent=true;/)[0];
  assert.match(block, /utilityPreparation\?\.kind==='incendiary'/, 'the package ignores teammates preparing a molotov');
});

test('12. badly timed grenades are worth less and thrown less, but are never gated off (direction, 300 fixtures)', () => {
  let timed = 0, late = 0, lateAny = 0;
  for (let s = 1; s <= 300; s++) {
    const { ctx, throwers } = fixture(s, { cue: true });
    timed += runPackage({ ...ctx, timing: () => 1 }, throwers).length;
    const latePack = runPackage({ ...ctx, timing: () => 0 }, throwers);
    late += latePack.length; if (latePack.length) lateAny++;
  }
  assert.ok(timed > late, `well timed ${timed} vs badly timed ${late}`);
  assert.ok(lateAny > 0, 'a badly timed package is never thrown: timing became a gate');
});

test('13. the execute package is timed from the entry\'s forecast arrival (source)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const block = src.match(/const plannedBurns=[\s\S]*?order\.mollySent=true;/)[0];
  assert.match(block, /timing:entry\?/);
  assert.match(block, /forecastTeammate\(/);
  assert.match(block, /liveArrivalFit\(/);
});
