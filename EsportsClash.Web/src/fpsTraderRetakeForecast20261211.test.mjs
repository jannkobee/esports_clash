// P14 (2026-12-11): the paired trader's catch-up reads run time behind an active entry instead of a 5–26 m band,
// and the retake wait reads teammates' forecast arrivals, visible hold-ups included.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';

const cards = Array.from({ length: 10 }, (_, i) => ({ id: `trade-${i}`, name: `Alias ${i}`, stats: { rifling: 60, sniping: 50, entry: 60, utility: 60, positioning: 60, shotcalling: 60 } }));
const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 5151, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)));
sim.step();
const [trader, entry] = sim.actors.filter((a) => a.attacking);

test('catch-up is zero without a partner, bounded, and grows with the lag behind an active entry', () => {
  trader.tradeFor = undefined;
  assert.equal(sim.traderCatchUp(trader), 0);
  trader.tradeFor = entry.id;
  entry.speed = 4; entry.target = undefined;
  const site = sim.map.definition.sites.A;
  Object.assign(entry, { x: site.x, z: site.z, level: site.level });
  const values = [];
  for (const t of [0, .15, .3, .5, .7, .9, 1]) {
    Object.assign(trader, { x: entry.x + (sim.map.definition.spawns.attackers.x - entry.x) * t, z: entry.z + (sim.map.definition.spawns.attackers.z - entry.z) * t, level: sim.map.definition.spawns.attackers.level });
    const v = sim.traderCatchUp(trader);
    assert.ok(v >= 0 && v <= 1, `bounded (${v})`);
    values.push(v);
  }
  assert.equal(values[0], 0, 'standing on the entry needs no catch-up');
  assert.ok(values.at(-1) > values[0], `a trailing trader hurries (${values.join(', ')})`);
});

test('an idle entry asks for less catch-up than a moving one', () => {
  trader.tradeFor = entry.id;
  entry.speed = 4;
  const moving = sim.traderCatchUp(trader);
  entry.speed = 0; entry.target = undefined; entry.peek = undefined; entry.utilityPreparation = undefined;
  entry.movingAt = -100; entry.lastShot = -100;
  const idle = sim.traderCatchUp(trader);
  assert.ok(idle < moving, `idle ${idle} < moving ${moving}`);
});

test('source: the distance band is gone and the retake wait reads forecasts', () => {
  const src = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.ok(!/pairedCatchUp/.test(src), 'old catch-up band remains');
  assert.match(src, /\.55 \* this\.traderCatchUp\(p\)/);
  assert.match(src, /const etaTo=\(a:Actor\)=>a===p\?safeDistTo\(a,this\.bomb\)\/LIVE_RUN_SPEED:this\.forecastTeammate\(p,a,this\.bomb\)\.eta;/);
});
