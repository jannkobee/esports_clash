// P5 remainder (2026-12-11): duel, trade and utility scores read the calibrated duel forecast; the hand-tuned range
// curve is deleted, so there is one combat model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createFpsIdentityContext } from './fps/fpsIdentityMatch.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';

const cards = Array.from({ length: 10 }, (_, i) => ({ id: `range-${i}`, name: `Alias ${i}`, stats: { rifling: 60, sniping: 50, entry: 60, utility: 60, positioning: 60, shotcalling: 60 } }));

test('no engine source keeps a second range model', () => {
  const dir = new URL('./fps/', import.meta.url);
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
    assert.ok(!/liveWeaponRangeFit/.test(readFileSync(new URL(file, dir), 'utf8')), `${file} still names the old curve`);
  }
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  assert.equal((sim.match(/this\.rangeFit\(/g) ?? []).length, 4, 'contact, trade, lane-smoke and duel-cover scores read the forecast fit');
  assert.ok(!/rangeAdvantage\(p\)\([^)]*\)\s*<\s*\./.test(sim), 'short-range boosts are continuous, not thresholds');
});

test('the forecast fit falls with range for pistols and shotguns and holds for rifles (sim actor, believed enemy mix)', () => {
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 5151, createFpsIdentityContext(cards.slice(0, 5), cards.slice(5)));
  sim.step();
  const actor = sim.actors.find((a) => a.attacking);
  // A full-buy read of the opponents' economy (public scoreboard money), as in any gun round.
  sim.enemyEconomy[actor.team].read = { ...sim.enemyEconomy[actor.team].read, estimatedAvgCash: 6000, awpLikely: false };
  const fit = (weapon, range) => { const saved = actor.weapon; actor.weapon = weapon; const v = sim.rangeFit(actor, range); actor.weapon = saved; return v; };
  // SMGs are not asserted: against rifles the engine's lethality keeps their share roughly flat with range (audit §45).
  for (const [weapon, near, far] of [['nova', 6, 24], ['mag7', 4, 20], ['glock', 6, 44]]) {
    assert.ok(fit(weapon, far) < fit(weapon, near), `${weapon}: ${fit(weapon, near)} at ${near} m vs ${fit(weapon, far)} at ${far} m`);
  }
  assert.ok(fit('ak47', 44) > fit('glock', 44) + .2, 'a rifle out-ranges a pistol at 44 m');
  for (const range of [2, 10, 30, 60]) { const v = fit('mac10', range); assert.ok(v >= 0 && v <= 1); }
});
