// Wave 2 increment 2 (P4, docs/fps-ai-wave2-gapcheck-20261210.md §3): position danger weighted by the team's lawful
// forecast pockets instead of one fixed origin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { getLiveMapRuntime } from './fps/fpsLiveMapRegistry.ts';
import { livePositionDangerWeighted, liveThreatWeights } from './fps/fpsLivePositionDanger.ts';

const map = getLiveMapRuntime('fontessa');
const SECTORS = 12;
const bearingSector = (spot, p) => Math.min(SECTORS - 1, Math.floor(((Math.atan2(p.x - spot.x, p.z - spot.z) + Math.PI) / (2 * Math.PI)) * SECTORS));

test('1. a forecast pocket where the spot can be seen raises its danger; one where it cannot does not', () => {
  let checked = 0;
  for (const site of ['A', 'B']) {
    const c = map.definition.sites[site];
    for (const n of map.navNodes.filter(n => Math.hypot(n.x - c.x, n.z - c.z) < 10).slice(0, 12)) {
      const base = livePositionDangerWeighted(map, n, liveThreatWeights([], n));
      const watch = base.watch;
      if (!watch) continue;
      // A pocket straight down the most-watched lane, and one in the opposite direction where that lane is not.
      const seenPocket = { point: watch, likelihood: 2 };
      const opposite = { point: { x: n.x - (watch.x - n.x), z: n.z - (watch.z - n.z), level: n.level }, likelihood: 2 };
      const seen = livePositionDangerWeighted(map, n, liveThreatWeights([seenPocket], n));
      const away = livePositionDangerWeighted(map, n, liveThreatWeights([opposite], n));
      const awayExposed = livePositionDangerWeighted(map, n, Array.from({ length: SECTORS }, (_, k) => k === bearingSector(n, opposite.point) ? 1 : 0)).exposure > 0;
      if (awayExposed) continue;
      assert.ok(seen.exposure > away.exposure, `${site} ${n.x},${n.z}: a pocket down the seen lane did not raise exposure (${seen.exposure} vs ${away.exposure})`);
      checked++;
    }
  }
  assert.ok(checked >= 4, `only ${checked} spots had a blind opposite sector`);
});

test('2. weights read only the forecast pockets, and normalise to a strongest sector of 1', () => {
  const spot = map.definition.sites.A;
  const w = liveThreatWeights([{ point: { x: spot.x + 10, z: spot.z }, likelihood: 3 }], spot);
  assert.equal(w.length, SECTORS);
  assert.equal(Math.max(...w), 1);
  assert.ok(Math.min(...w) > 0, 'unaccounted enemies keep a prior in every sector');
  assert.deepEqual(liveThreatWeights([], spot), new Array(SECTORS).fill(1));
});

test('3. weighted danger does not depend on query order (fresh processes)', () => {
  const script = order => `import { getLiveMapRuntime } from './src/fps/fpsLiveMapRegistry.ts';
import { livePositionDangerWeighted, liveThreatWeights } from './src/fps/fpsLivePositionDanger.ts';
const map=getLiveMapRuntime('fontessa'),a=map.definition.sites.A,b=map.definition.sites.B;
const pts=[{x:a.x+3.1,z:a.z+1.07,level:a.level},{x:a.x+3.02,z:a.z+1.01,level:a.level},{x:b.x-2.2,z:b.z+.4,level:b.level}];
const out={};for(const i of ${JSON.stringify(order)}){const p=pts[i];out[i]=livePositionDangerWeighted(map,p,liveThreatWeights([],p)).danger;}
console.log(JSON.stringify([0,1,2].map(i=>out[i])));`;
  const run = order => execFileSync(process.execPath, ['--input-type=module', '-e', script(order)], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }).trim();
  assert.equal(run([0, 1, 2]), run([2, 1, 0]));
});
