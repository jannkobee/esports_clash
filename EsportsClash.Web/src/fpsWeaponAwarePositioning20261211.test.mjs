// P5 (Wave 4): positioning reads the calibrated shot model, both ways, against a weighted belief of enemy weapons.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseLiveAimPoint, liveExpectedEngagement } from './fps/fpsLiveGunplay.ts';
import { emptyLiveIntel, rememberLiveIntel, liveEnemyWeaponMix } from './fps/fpsLiveIntel.ts';
import { selectSmartDefenseHold } from './fps/fpsSpatialAwareness.ts';
import { FONTESSA_MAP_RUNTIME, distance } from './fps/fpsLiveMap.ts';
import { LIVE_RUN_SPEED } from './fps/fpsLiveMovement.ts';

const fullBuy = [{ weapon: 'ak47', weight: 1 }];
const eco = [{ weapon: 'glock', weight: 1 }];
const win = (weapon, range, enemies = fullBuy, self = {}) => liveExpectedEngagement(range, { weapon, ...self }, enemies).win;

test('the forecast is the aim model itself: same seconds, armor and an empty magazine cost time', () => {
  for (const [weapon, range] of [['ak47', 12], ['sniper', 30], ['mag7', 6], ['mp9', 20]]) {
    const f = liveExpectedEngagement(range, { weapon, precision: .5, reaction: .4 }, [{ weapon: 'm4a1_s', weight: 1, precision: .5 }]);
    // The duel's crossing geometry: transverse running speed, and the distance crossed during one reaction.
    const crossing = LIVE_RUN_SPEED * Math.SQRT1_2, geometry = { targetSpeed: crossing, crosshairOffset: Math.atan(crossing * .4 / range) };
    const aim = chooseLiveAimPoint({ weapon, distance: range, precision: .5, targetHp: 100, armored: true, ...geometry });
    assert.ok(Math.abs(f.ours - Math.min(aim.seconds.head, aim.seconds.neck, aim.seconds.body)) < 1e-9, `${weapon} ours must be the aim model's best zone`);
    const back = chooseLiveAimPoint({ weapon: 'm4a1_s', distance: range, precision: .5, targetHp: 100, armored: true, ...geometry });
    assert.ok(Math.abs(f.theirs - Math.min(back.seconds.head, back.seconds.neck, back.seconds.body)) < 1e-9);
  }
  const armored = liveExpectedEngagement(20, { weapon: 'ak47' }, [{ weapon: 'ak47', weight: 1, armored: true }]);
  const bare = liveExpectedEngagement(20, { weapon: 'ak47' }, [{ weapon: 'ak47', weight: 1, armored: false }]);
  assert.ok(armored.ours >= bare.ours, 'armor never makes the target quicker to kill');
  const dry = liveExpectedEngagement(15, { weapon: 'ak47', ammo: 0 }, fullBuy);
  assert.ok(dry.win < win('ak47', 15), 'an empty magazine lowers the duel share');
  assert.ok(win('ak47', 15, fullBuy, { hp: 20 }) < win('ak47', 15), 'low health lowers the duel share');
});

test('direction: a scoped rifle gains with range, a shotgun loses with it, a rifle sits between', () => {
  const gain = weapon => win(weapon, 35) - win(weapon, 6);
  assert.ok(gain('sniper') > gain('ak47'), `sniper ${gain('sniper')} vs rifle ${gain('ak47')}`);
  assert.ok(gain('ak47') > gain('mag7'), `rifle ${gain('ak47')} vs shotgun ${gain('mag7')}`);
  assert.ok(win('mag7', 4) > win('mag7', 20));
  assert.ok(win('sniper', 40) > win('sniper', 6), 'an AWP does better at long range than close');
});

test('invariant: worse believed enemy equipment never lowers the advantage at any range', () => {
  for (const weapon of ['ak47', 'm4a1_s', 'sniper', 'mp9', 'nova', 'glock', 'deagle']) {
    for (let range = 1; range <= 50; range += 3) {
      assert.ok(win(weapon, range, eco) + 1e-9 >= win(weapon, range, fullBuy), `${weapon} at ${range} m`);
    }
  }
});

test('the enemy mix is weighted by certainty, not cut at a threshold, and a confident AWP read favours closer fights', () => {
  const sighting = confidence => {
    const memory = emptyLiveIntel();
    rememberLiveIntel(memory, { key: 'awp', enemyId: 'red-0', observerId: 'blue-1', source: 'sight', x: 0, z: 20, observed: 10, confidence, uncertainty: 1, weaponHint: 'sniper' }, 10);
    return liveEnemyWeaponMix(memory, 10, 't', { estimatedAvgCash: 4500 });
  };
  const sniperWeight = mix => (mix.find(m => m.weapon === 'sniper')?.weight ?? 0) / mix.reduce((s, m) => s + m.weight, 0);
  const weak = sighting(.2), strong = sighting(.95);
  assert.ok(sniperWeight(weak) > 0, 'a faint sighting still counts a little');
  assert.ok(sniperWeight(strong) > sniperWeight(weak));
  const longVsShort = mix => win('m4a1_s', 40, mix) - win('m4a1_s', 10, mix);
  assert.ok(longVsShort(strong) < longVsShort(weak), 'a confident AWP read makes long lanes worse for a rifler');
  const broke = liveEnemyWeaponMix(emptyLiveIntel(), 0, 't', { estimatedAvgCash: 500 });
  assert.deepEqual(broke.map(m => m.weapon), ['glock'], 'a broke economy expects pistols');
});

test('hold choice follows the same forecast: a sniper watches longer lanes than a shotgun on every fixture', () => {
  const entry = { x: 0, z: -2 };
  const fixtures = [
    [{ x: -6, z: 5 }, { x: 0, z: 22 }],
    [{ x: 5, z: 3 }, { x: -3, z: 19 }],
    [{ x: -2, z: 6 }, { x: 4, z: 24 }],
  ];
  for (const holds of fixtures) {
    const pick = weapon => selectSmartDefenseHold({
      actor: { id: 'ct-0', slot: 0, x: 0, z: 14 }, site: 'A', round: 1, holds, entries: [entry], mates: [],
      rangeAdvantage: r => win(weapon, r),
    }, FONTESSA_MAP_RUNTIME);
    assert.ok(distance(pick('sniper'), entry) >= distance(pick('nova'), entry), `fixture ${JSON.stringify(holds)}`);
  }
});

test('no hand-written range tables remain in positioning', () => {
  const sim = readFileSync(new URL('./fps/fpsLiveSimulation.ts', import.meta.url), 'utf8');
  const brain = readFileSync(new URL('./fps/fpsLiveBrain.ts', import.meta.url), 'utf8');
  const mind = readFileSync(new URL('./fps/fpsLiveTacticalMind.ts', import.meta.url), 'utf8');
  const spatial = readFileSync(new URL('./fps/fpsSpatialAwareness.ts', import.meta.url), 'utf8');
  assert.ok(!/preferredRange/.test(sim) && !/preferredRange/.test(brain), 'preferredRange constant tables are gone');
  assert.ok(!/liveWeaponRangeFit/.test(mind), 'the play ranker uses the calibrated forecast');
  assert.ok(!/weaponCategory|maxRange >= 20|minRange <= 13/.test(spatial), 'the hold selector has no weapon step thresholds');
  assert.ok(!/liveWeaponRangeFit\(p\.weapon, distance\(perch\.top/.test(sim), 'the perch score uses the forecast');
});
