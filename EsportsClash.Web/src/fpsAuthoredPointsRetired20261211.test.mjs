// W3-5 (owner, 2026-12-11, Option A): the maps no longer carry authored go-here point lists. Smoke grading and the
// utility-brain practice drills read the generated profile, the committed brain is kept, and the old points live only
// in a test fixture. Strict checks on the map data and the drill source; one source scan on the grader.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { generatedTacticalProfile } from './fps/fpsLiveMapCandidates.ts';
import { fpsUtilityPracticeTargets } from './fps/fpsUtilityBrain.ts';
import { authoredTactics } from './testSupport/fpsAuthoredTactics.mjs';

const MAPS = ['fontessa', 'spillway'];
const LABELS = ['callouts', 'chokes', 'intelClassify', 'spawnDirection', 'surfaceRegions', 'underpassRegion'];
const same = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9 && (a.level ?? undefined) === (b.level ?? undefined);

test('1. each map states labels only: no authored point lists in definition.tactical (strict)', () => {
  for (const id of MAPS) {
    const keys = Object.keys(getLiveMapRuntime(id).definition.tactical);
    for (const k of keys) assert.ok(LABELS.includes(k), `${id}: definition.tactical.${k} is not a label`);
    for (const k of ['A', 'B', 'mid', 'anchorPoints', 'lurkPoints', 'assaultExtras']) assert.ok(!keys.includes(k), `${id}: ${k} still authored`);
  }
});

test('2. the underpass label covers exactly the regions the creep score used before (strict)', () => {
  const box = id => getLiveMapRuntime(id).definition.tactical.underpassRegion;
  // Fontessa had a map-id branch: |z + 10| < 3 and -9 < x < 1.
  assert.deepEqual(box('fontessa'), { minX: -9, maxX: 1, minZ: -13, maxZ: -7 });
  // Spillway used the authored underpass points widened by 3 m.
  const { west, east } = authoredTactics(getLiveMapRuntime('spillway')).mid.underpass;
  assert.deepEqual(box('spillway'), { minX: Math.min(west.x, east.x) - 3, maxX: Math.max(west.x, east.x) + 3, minZ: Math.min(west.z, east.z) - 3, maxZ: Math.max(west.z, east.z) + 3 });
});

test('3. flash, fire and HE drills start and land on generated points (strict, both maps)', () => {
  for (const id of MAPS) {
    const runtime = getLiveMapRuntime(id), g = generatedTacticalProfile(runtime);
    const starts = ['A', 'B'].flatMap(s => [...g[s].staging, ...g[s].retakeStaging]);
    const goals = { flash: ['A', 'B'].flatMap(s => [g[s].flash, ...g[s].entries]), fire: ['A', 'B'].flatMap(s => [...g[s].holds, ...g[s].postPlant]) };
    for (const kind of ['flash', 'incendiary', 'he']) {
      const drills = fpsUtilityPracticeTargets(runtime, kind);
      assert.ok(drills.length > 0, `${id} ${kind}: no drills`);
      const ends = kind === 'flash' ? [...goals.flash, ...goals.fire] : goals.fire;
      for (const d of drills) {
        assert.ok(starts.some(p => same(p, d.position)), `${id} ${kind} ${d.id}: start is not a generated point`);
        assert.ok(ends.some(p => same(p, d.target)), `${id} ${kind} ${d.id}: goal is not a generated point`);
      }
    }
  }
});

test('4. smoke grading reads the generated profile (source scan)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.match(src, /const tacticalSite=this\.tactics\[site\];/);
  assert.match(src, /const mid=this\.tactics\.mid;/);
  for (const line of src.split('\n')) if (/definition\.tactical/.test(line))
    assert.match(line, /definition\.tactical\.underpassRegion/, `authored read left: ${line.trim().slice(0, 120)}`);
});

test('5. the committed utility brain is kept as it was (no retrain)', () => {
  // Option A keeps the brain trained on the old drills; a retrain is a separate owner decision.
  // `git diff --quiet` exits non-zero (and execFileSync throws) when the file differs from the last commit.
  assert.doesNotThrow(() => execFileSync('git', ['diff', '--quiet', 'HEAD', '--', 'fps-utility-brain.json'], { cwd: new URL('./fps/', import.meta.url).pathname, stdio: 'ignore' }));
  assert.ok(Object.keys(JSON.parse(readFileSync(new URL('./fps/fps-utility-brain.json', import.meta.url), 'utf8'))).length > 0);
});
