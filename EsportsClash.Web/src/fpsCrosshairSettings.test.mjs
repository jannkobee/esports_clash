import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FPS_CROSSHAIR_SETTINGS,
  FPS_CROSSHAIR_STORAGE_KEY,
  computeCrosshairMetrics,
  loadFpsCrosshairSettings,
  normalizeFpsCrosshairSettings,
  saveFpsCrosshairSettings,
} from './fps/fpsCrosshairSettings.ts';

test('default crosshair settings are static and centered even under spread and recoil', () => {
  assert.equal(DEFAULT_FPS_CROSSHAIR_SETTINGS.dynamic, false);
  assert.equal(DEFAULT_FPS_CROSSHAIR_SETTINGS.followRecoil, false);
  const metrics = computeCrosshairMetrics(DEFAULT_FPS_CROSSHAIR_SETTINGS, {
    spreadEstimate: 0.9,
    recoilYaw: 0.04,
    recoilPitch: 0.06,
  });
  assert.equal(metrics.gap, DEFAULT_FPS_CROSSHAIR_SETTINGS.gap);
  assert.equal(metrics.offsetX, 0);
  assert.equal(metrics.offsetY, 0);
});

test('dynamic crosshair expands gap from spread while staying centered when followRecoil is off', () => {
  const settings = { ...DEFAULT_FPS_CROSSHAIR_SETTINGS, dynamic: true, followRecoil: false };
  const idle = computeCrosshairMetrics(settings, { spreadEstimate: 0, recoilYaw: 0.05, recoilPitch: 0.05 });
  const moving = computeCrosshairMetrics(settings, { spreadEstimate: 0.5, recoilYaw: 0.05, recoilPitch: 0.05 });
  assert.equal(idle.gap, settings.gap);
  assert.ok(moving.gap > idle.gap + 10, `expected dynamic spread gap > idle + 10, got ${moving.gap}`);
  assert.equal(moving.offsetX, 0);
  assert.equal(moving.offsetY, 0);
});

test('followRecoil shifts crosshair offsets within [-42, 42] while keeping gap static when dynamic is off', () => {
  const settings = { ...DEFAULT_FPS_CROSSHAIR_SETTINGS, followRecoil: true, dynamic: false };
  const moderate = computeCrosshairMetrics(settings, {
    spreadEstimate: 0.8,
    recoilYaw: 0.02,
    recoilPitch: 0.04,
  });
  assert.equal(moderate.gap, settings.gap);
  assert.ok(Math.abs(moderate.offsetX - 8.4) < 1e-6);
  assert.ok(Math.abs(moderate.offsetY + 16.8) < 1e-6);

  const extreme = computeCrosshairMetrics(settings, {
    spreadEstimate: 1,
    recoilYaw: 0.5,
    recoilPitch: 0.5,
  });
  assert.equal(extreme.offsetX, 42);
  assert.equal(extreme.offsetY, -42);
});

test('crosshair storage round-trip, normalization clamping, and corrupt fallback', () => {
  const map = new Map();
  const mockStorage = {
    getItem: key => map.get(key) ?? null,
    setItem: (key, val) => { map.set(key, val); },
  };

  assert.deepEqual(loadFpsCrosshairSettings(mockStorage), DEFAULT_FPS_CROSSHAIR_SETTINGS);

  const saved = saveFpsCrosshairSettings({
    followRecoil: true,
    dynamic: true,
    color: '#22d3ee',
    length: 99,
    thickness: 0,
    gap: -5,
    centerDot: true,
    outline: false,
    opacity: 0.1,
  }, mockStorage);

  assert.equal(saved.length, 14);
  assert.equal(saved.thickness, 1);
  assert.equal(saved.gap, 0);
  assert.equal(saved.opacity, 0.25);
  assert.equal(saved.followRecoil, true);
  assert.equal(saved.dynamic, true);

  assert.deepEqual(loadFpsCrosshairSettings(mockStorage), saved);

  const invalidColor = normalizeFpsCrosshairSettings({ color: 'javascript:alert(1)', length: 'bad' });
  assert.equal(invalidColor.color, DEFAULT_FPS_CROSSHAIR_SETTINGS.color);
  assert.equal(invalidColor.length, DEFAULT_FPS_CROSSHAIR_SETTINGS.length);

  map.set(FPS_CROSSHAIR_STORAGE_KEY, '{not-valid-json');
  assert.deepEqual(loadFpsCrosshairSettings(mockStorage), DEFAULT_FPS_CROSSHAIR_SETTINGS);
});
