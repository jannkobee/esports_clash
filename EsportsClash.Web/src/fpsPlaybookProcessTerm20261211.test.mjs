// P16 step 4 (owner, 2026-12-11): local learning playbooks keep an optional process record per play and read it in
// the play choice; trials and wins are untouched and frozen books never read it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyFpsPlaybookRound, chooseFpsPlay, createFpsTeamPlaybook, fpsPlaybookRandom, fpsPlayProcessFactor, loadFpsTeamPlaybook, FPS_PLAYBOOK_PROCESS_WEIGHT } from './fps/fpsLivePlaybook.ts';

const playId = (book) => Object.keys(book.attack).sort()[0];

test('process quality is recorded beside the outcome and never changes trials or wins', () => {
  const a = createFpsTeamPlaybook('fontessa'), b = createFpsTeamPlaybook('fontessa'), id = playId(a);
  for (let i = 0; i < 6; i++) {
    applyFpsPlaybookRound(a, { id: `r${i}`, side: 'attack', playId: id, won: i % 2 === 0 });
    applyFpsPlaybookRound(b, { id: `r${i}`, side: 'attack', playId: id, won: i % 2 === 0, processQuality: .8 });
  }
  assert.equal(b.attack[id].trials, a.attack[id].trials);
  assert.equal(b.attack[id].wins, a.attack[id].wins);
  assert.equal(a.attack[id].process, undefined);
  assert.deepEqual(b.attack[id].process, { trials: 6, sum: 4.8 });
  applyFpsPlaybookRound(b, { id: 'bad', side: 'attack', playId: id, won: true, processQuality: 1.7 });
  assert.equal(b.attack[id].process.trials, 6, 'an out-of-range quality is ignored');
});

test('books with and without a process record load; an inconsistent record is rejected', () => {
  const plain = createFpsTeamPlaybook('fontessa');
  assert.equal(JSON.stringify(loadFpsTeamPlaybook(JSON.parse(JSON.stringify(plain)))), JSON.stringify(plain), 'an old book reloads byte-for-byte');
  const withProcess = createFpsTeamPlaybook('fontessa'), id = playId(withProcess);
  applyFpsPlaybookRound(withProcess, { id: 'x', side: 'attack', playId: id, won: false, processQuality: .9 });
  assert.deepEqual(loadFpsTeamPlaybook(JSON.parse(JSON.stringify(withProcess))).attack[id].process, { trials: 1, sum: .9 });
  const broken = JSON.parse(JSON.stringify(withProcess));
  broken.attack[id].process = { trials: 1, sum: 3 };
  assert.equal(loadFpsTeamPlaybook(broken), undefined);
});

test('the process factor is neutral without a record or weight, and grows in confidence with rounds', () => {
  const r = (trials, mean) => ({ trials: 10, wins: 5, process: trials ? { trials, sum: trials * mean } : undefined });
  assert.equal(fpsPlayProcessFactor(r(0, 0), .6), 1);
  assert.equal(fpsPlayProcessFactor(r(10, .9), 0), 1);
  assert.ok(fpsPlayProcessFactor(r(10, .9), .6) > 1 && fpsPlayProcessFactor(r(10, .1), .6) < 1);
  assert.ok(fpsPlayProcessFactor(r(40, .9), .6) > fpsPlayProcessFactor(r(2, .9), .6), 'more rounds, more confidence');
  assert.ok(fpsPlayProcessFactor(r(1e6, 1), .6) <= 1.3 + 1e-9 && fpsPlayProcessFactor(r(1e6, 0), .6) >= .7 - 1e-9);
});

test('with equal outcomes, a learning book calls the well-run play more often; weight 0 ignores the record', () => {
  const book = createFpsTeamPlaybook('fontessa');
  const ids = Object.keys(book.attack).sort().slice(0, 2);
  for (const [k, r] of Object.entries(book.attack)) if (!ids.includes(k)) r.status = 'archived';
  for (const id of ids) { book.attack[id].trials = 20; book.attack[id].wins = 10; }
  book.attack[ids[0]].process = { trials: 20, sum: 18 };
  book.attack[ids[1]].process = { trials: 20, sum: 4 };
  const count = (weight) => { let n = 0; for (let s = 0; s < 600; s++) if (chooseFpsPlay(book.attack, fpsPlaybookRandom(`s${s}`), () => 1, undefined, .5, weight).id === ids[0]) n++; return n; };
  const learning = count(FPS_PLAYBOOK_PROCESS_WEIGHT), frozen = count(0);
  assert.ok(learning > frozen, `well-run play chosen more with the term (${frozen} -> ${learning})`);
  const stripped = structuredClone(book); for (const id of ids) delete stripped.attack[id].process;
  for (let s = 0; s < 50; s++) assert.equal(chooseFpsPlay(book.attack, fpsPlaybookRandom(`t${s}`), () => 1, undefined, .5, 0).id, chooseFpsPlay(stripped.attack, fpsPlaybookRandom(`t${s}`), () => 1, undefined, .5, 0).id);
});

test('source: only learning books pass a process weight', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.equal((src.match(/\.options\.mode==='learn'\?FPS_PLAYBOOK_PROCESS_WEIGHT:0/g) ?? []).length, 2);
});
