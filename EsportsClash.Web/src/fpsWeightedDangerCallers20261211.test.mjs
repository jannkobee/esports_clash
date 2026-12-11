// P4 remainder (2026-12-11): hold micro-shifts, utility exposure, moving pre-aim and hold crouching read danger
// against the team's lawful threat pockets instead of one fixed spawn origin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';

const cards = Array.from({ length: 10 }, (_, i) => ({ id: `danger-${i}`, name: `Alias ${i}`, stats: { rifling: 60, sniping: 50, entry: 60, utility: 60, positioning: 60, shotcalling: 60 } }));

test('the four callers read weighted threat danger (source scan)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/livePositionDanger\(this\.map,cand,origin\)/.test(src), 'micro-shift still reads the spawn origin');
  assert.ok(!/livePositionDanger\(this\.map,p,threatOrig,p\.crouch\)/.test(src), 'utility exposure still reads the spawn origin');
  assert.ok(!/livePositionDanger\(this\.map, p, threatOrigin, (p\.crouch|false|true)\)/.test(src), 'pre-aim or hold crouch still reads the spawn origin');
  assert.match(src, /private threatDanger\(p:Actor,point:FpsPoint,crouch=false,standY\?:number\)/);
});

test('threat danger follows where the lawful pockets are, not a fixed origin', () => {
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 7373, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)));
  sim.step();
  const p = sim.actors.find((a) => !a.attacking);
  const site = sim.map.definition.sites.A;
  const spot = sim.map.safePoint({ x: site.x, z: site.z });
  const dangers = [];
  for (let k = 0; k < 8; k++) {
    const bearing = k * Math.PI / 4;
    const pocket = { point: { x: spot.x + Math.sin(bearing) * 20, z: spot.z + Math.cos(bearing) * 20 }, likelihood: 1, confidence: .8 };
    sim.tacticalBeliefFor = () => ({ pockets: [pocket] });
    dangers.push(sim.threatDanger(p, spot));
  }
  for (const d of dangers) assert.ok(Number.isFinite(d) && d >= 0, `danger not a finite non-negative value: ${d}`);
  assert.ok(Math.max(...dangers) - Math.min(...dangers) > .02, `danger ignores where the threat is: ${dangers.map((d) => d.toFixed(3)).join(' ')}`);
});

test('perch choices read weighted danger at the perch\'s stand height (source and cache key)', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/livePositionDanger\(this\.map, ?perch\.top/.test(src), 'a perch is still measured from the spawn origin');
  assert.ok(!/livePositionDanger\(this\.map, ?watchPoint, ?enemyOrigin/.test(src));
  const danger = readFileSync(new URL('./fps/fpsLivePositionDanger.ts', import.meta.url), 'utf8');
  assert.match(danger, /function sectorExposure\([^)]*standY\?: number\)/);
  assert.match(danger, /const key = `\$\{cx\},\$\{cz\},\$\{level\}\|\$\{crouch \? 1 : 0\}\|\$\{standY === undefined/, 'stand height is part of the sector cache key');
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 7374, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)));
  sim.step();
  const p = sim.actors.find((a) => !a.attacking), perch = sim.map.jumpablePerches[0];
  const v = sim.threatDanger(p, perch.top, false, perch.height);
  assert.ok(Number.isFinite(v) && v >= 0);
  assert.equal(sim.threatDanger(p, perch.top, false, perch.height), v, 'the same key gives the same value');
});
