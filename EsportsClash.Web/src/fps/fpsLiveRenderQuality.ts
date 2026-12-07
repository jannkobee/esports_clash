const DOWNSCALE_FRAME_SECONDS = 1 / 38;
const RECOVER_FRAME_SECONDS = 1 / 58;
const DOWNSCALE_FACTOR = 1.22;
const RECOVER_FACTOR = 1.04;
const MAX_SCALE_FACTOR = 1.8;
const DOWNSCALE_INTERVAL_SECONDS = 0.75;
const RECOVER_INTERVAL_SECONDS = 3;
const SHADOW_DOWNSCALE_AFTER_SECONDS = 2;
const SHADOW_RECOVER_AFTER_SECONDS = 12;
const MIN_SHADOW_RESOLUTION = 512;

export interface LiveRenderQualityState {
  shadowResolution: number;
  shadowPcf: boolean;
  shadowRefreshRate: number;
  volumeDepthScale: number;
  slowSeconds: number;
  fastSeconds: number;
  downscaleSeconds: number;
  recoverSeconds: number;
}

export function createLiveRenderQualityState(shadowResolution: number): LiveRenderQualityState {
  return {
    shadowResolution,
    shadowPcf: true,
    shadowRefreshRate: 1,
    volumeDepthScale: 1,
    slowSeconds: 0,
    fastSeconds: 0,
    downscaleSeconds: 0,
    recoverSeconds: 0,
  };
}

export function advanceLiveRenderQuality(
  state: LiveRenderQualityState,
  scale: number,
  baseScale: number,
  averageFrameSeconds: number,
  elapsedSeconds: number,
  baseShadowResolution: number,
): {state: LiveRenderQualityState; scale: number} {
  const base = Number.isFinite(baseScale) ? Math.max(1, baseScale) : 1;
  const maximum = base * MAX_SCALE_FACTOR;
  let nextScale = Number.isFinite(scale) ? Math.min(maximum, Math.max(base, scale)) : base;
  const elapsed = Number.isFinite(elapsedSeconds) ? Math.max(0, Math.min(.25, elapsedSeconds)) : 0;
  const slow = Number.isFinite(averageFrameSeconds) && averageFrameSeconds > DOWNSCALE_FRAME_SECONDS;
  const fast = Number.isFinite(averageFrameSeconds) && averageFrameSeconds > 0 && averageFrameSeconds < RECOVER_FRAME_SECONDS;
  const next: LiveRenderQualityState = {
    shadowResolution: state.shadowResolution,
    shadowPcf: state.shadowPcf,
    shadowRefreshRate: state.shadowRefreshRate,
    volumeDepthScale: state.volumeDepthScale,
    slowSeconds: slow ? state.slowSeconds + elapsed : 0,
    fastSeconds: fast ? state.fastSeconds + elapsed : 0,
    downscaleSeconds: slow ? state.downscaleSeconds + elapsed : 0,
    recoverSeconds: fast ? state.recoverSeconds + elapsed : 0,
  };

  if (next.slowSeconds >= DOWNSCALE_INTERVAL_SECONDS && next.downscaleSeconds >= DOWNSCALE_INTERVAL_SECONDS) {
    nextScale = Math.min(maximum, nextScale * DOWNSCALE_FACTOR);
    next.downscaleSeconds = 0;
  } else if (next.fastSeconds >= RECOVER_INTERVAL_SECONDS && next.recoverSeconds >= RECOVER_INTERVAL_SECONDS) {
    nextScale = Math.max(base, nextScale / RECOVER_FACTOR);
    next.recoverSeconds = 0;
  }

  if (next.slowSeconds >= SHADOW_DOWNSCALE_AFTER_SECONDS) {
    next.shadowResolution = Math.max(MIN_SHADOW_RESOLUTION, Math.floor(baseShadowResolution / 2));
    next.shadowPcf = false;
    next.shadowRefreshRate = 2;
    next.volumeDepthScale = 0.5;
  } else if (next.fastSeconds >= SHADOW_RECOVER_AFTER_SECONDS) {
    next.shadowResolution = baseShadowResolution;
    next.shadowPcf = true;
    next.shadowRefreshRate = 1;
    next.volumeDepthScale = 1;
  }

  return {state: next, scale: nextScale};
}
