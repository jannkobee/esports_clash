// Owner, 2026-12-11: playbook version 2 retires the inert fake fields (fakeOpenBelow, fakeSmokeAbove, fakeWindow).
// Version-1 books and round ledgers written before the change still load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyFpsPlaybookRound, createFpsTeamPlaybook, loadFpsTeamPlaybook } from './fps/fpsLivePlaybook.ts';
import { LIVE_SEED_ATTACK_PLAYS } from './fps/fpsLivePlays.ts';

const RETIRED = ['fakeOpenBelow', 'fakeSmokeAbove', 'fakeWindow'];
const OLD = { fakeOpenBelow: .65, fakeSmokeAbove: .65, fakeWindow: 26 };
const asV1 = (book) => { const v1 = structuredClone(book); v1.version = 1; for (const r of Object.values(v1.attack)) Object.assign(r.spec, OLD); return v1; };
const noRetired = (book) => Object.values(book.attack).every((r) => RETIRED.every((k) => !(k in r.spec)));

test('new books are version 2 and carry no retired field', () => {
  const book = createFpsTeamPlaybook('fontessa');
  assert.equal(book.version, 2);
  assert.ok(noRetired(book));
  for (const play of Object.values(LIVE_SEED_ATTACK_PLAYS)) for (const k of RETIRED) assert.ok(!(k in play), `${play.id} ${k}`);
  assert.equal(JSON.stringify(loadFpsTeamPlaybook(JSON.parse(JSON.stringify(book)))), JSON.stringify(book), 'a version-2 book reloads byte-for-byte');
});

test('a version-1 book migrates on load; malformed retired fields still reject it', () => {
  const v1 = asV1(createFpsTeamPlaybook('fontessa'));
  const loaded = loadFpsTeamPlaybook(JSON.parse(JSON.stringify(v1)));
  assert.equal(loaded.version, 2);
  assert.ok(noRetired(loaded));
  const missing = structuredClone(v1); delete missing.attack['seed:rush_a'].spec.fakeWindow;
  assert.equal(loadFpsTeamPlaybook(missing), undefined, 'version 1 requires the retired fields');
  const outOfRange = structuredClone(v1); outOfRange.attack['seed:rush_a'].spec.fakeWindow = 90;
  assert.equal(loadFpsTeamPlaybook(outOfRange), undefined, 'and range-checks them');
  const stale = createFpsTeamPlaybook('fontessa'); stale.attack['seed:rush_a'].spec.fakeWindow = 26;
  assert.equal(loadFpsTeamPlaybook(JSON.parse(JSON.stringify(stale))), undefined, 'version 2 refuses a retired field');
});

test('the learned version-1 fixture shared with the API loads and keeps its variants and stats', () => {
  const fixture = JSON.parse(readFileSync(new URL('../../EsportsClash.Api/tests/Fixtures/fps-playbook.json', import.meta.url), 'utf8')).playbook;
  assert.equal(fixture.version, 1);
  const loaded = loadFpsTeamPlaybook(fixture);
  assert.ok(loaded && loaded.version === 2 && noRetired(loaded));
  for (const side of ['attack', 'defense']) for (const [id, r] of Object.entries(fixture[side])) {
    assert.equal(loaded[side][id].trials, r.trials); assert.equal(loaded[side][id].wins, r.wins);
  }
});

test('ledger rounds carrying an old variant spec still replay, and new variants never carry retired fields', () => {
  const book = createFpsTeamPlaybook('fontessa');
  const oldVariant = { ...LIVE_SEED_ATTACK_PLAYS.rush_a, ...OLD, id: 'v:legacy1', name: 'Rush A · legacy' };
  applyFpsPlaybookRound(book, { id: 'old', side: 'attack', playId: 'v:legacy1', won: true, variant: { spec: oldVariant, parent: 'seed:rush_a', generation: 1 } });
  assert.ok(book.attack['v:legacy1'] && noRetired(book));
  const ids = Object.keys(book.attack).sort();
  for (let i = 0; i < 400; i++) applyFpsPlaybookRound(book, { id: `r${i}`, side: 'attack', playId: ids[i % ids.length], won: i % 3 === 0 });
  assert.ok(Object.keys(book.attack).some((id) => id.startsWith('v:') && id !== 'v:legacy1'), 'variants were generated');
  assert.ok(noRetired(book));
});
