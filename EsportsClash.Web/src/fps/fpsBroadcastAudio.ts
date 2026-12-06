import type { FpsTerrainLevel, LiveSurfaceAcoustic } from './fpsSpatialWorld.ts';
import type { LiveMapAudioProfile } from './fpsLiveMapTypes.ts';
import type { LiveWeapon } from './fpsLiveWeapons.ts';
import type { LiveGrenadeKind, LiveThrowStyle } from './fpsLiveGrenades.ts';

export interface SurfaceAudioCharacteristics {
  surface: LiveSurfaceAcoustic;
  filterHz: number;
  heelPitch: number;
  grit: number;
  resonanceHz?: number;
  splash: boolean;
  metalPing: boolean;
}

const SURFACE_CHARACTERISTICS: Record<LiveSurfaceAcoustic, SurfaceAudioCharacteristics> = {
  stone: { surface: 'stone', filterHz: 3200, heelPitch: 1, grit: 1, splash: false, metalPing: false },
  concrete: { surface: 'concrete', filterHz: 3650, heelPitch: 1.07, grit: 1.08, splash: false, metalPing: false },
  brick: { surface: 'brick', filterHz: 2950, heelPitch: .96, grit: 1.15, splash: false, metalPing: false },
  wood: { surface: 'wood', filterHz: 2150, heelPitch: .84, grit: .72, resonanceHz: 195, splash: false, metalPing: false },
  metal: { surface: 'metal', filterHz: 4600, heelPitch: 1.18, grit: .82, resonanceHz: 680, splash: false, metalPing: true },
  grass: { surface: 'grass', filterHz: 1850, heelPitch: .76, grit: 1.32, splash: false, metalPing: false },
  water: { surface: 'water', filterHz: 2500, heelPitch: .72, grit: 1.4, splash: true, metalPing: false },
};

export function surfaceAudioCharacteristics(surface: LiveSurfaceAcoustic = 'stone'): SurfaceAudioCharacteristics {
  return SURFACE_CHARACTERISTICS[surface] ?? SURFACE_CHARACTERISTICS.stone;
}

export type FpsAudioCue =
  | { kind: 'gunshot'; weapon: LiveWeapon; x: number; z: number; y?: number }
  | { kind: 'reload'; x: number; z: number }
  | { kind: 'footstep'; stance: 'walk' | 'run' | 'crouch'; x: number; z: number; y?: number; level?: FpsTerrainLevel; surface?: LiveSurfaceAcoustic }
  | { kind: 'jump'; phase: 'takeoff' | 'landing'; x: number; z: number; y?: number; level?: FpsTerrainLevel; surface?: LiveSurfaceAcoustic }
  | { kind: 'bombTick'; urgency: 'normal' | 'urgent' | 'final'; x: number; z: number }
  // The ids are absent in replays recorded before 6 December 2026; those hits are heard positionally only.
  | { kind: 'impact'; region: 'head' | 'body'; lethal: boolean; x: number; z: number; shooterId?: string; victimId?: string }
  | { kind: 'nearMiss'; x: number; z: number }
  | { kind: 'grenadeThrow'; grenade: LiveGrenadeKind; x: number; y?: number; z: number; throwStyle?: LiveThrowStyle }
  | { kind: 'smokeBloom'; x: number; y?: number; z: number }
  | { kind: 'flashPop'; x: number; y?: number; z: number }
  | { kind: 'heExplode'; x: number; y?: number; z: number }
  | { kind: 'fireIgnite'; x: number; y?: number; z: number }
  | { kind: 'bombPlant'; phase: 'start' | 'complete'; x: number; z: number }
  | { kind: 'bombDefuse'; phase: 'start' | 'tick' | 'complete'; x: number; z: number }
  | { kind: 'bombExplode'; x: number; y?: number; z: number }
  | { kind: 'destructibleBreak'; material: 'wood' | 'metal' | 'glass'; x: number; y?: number; z: number };

export interface FpsAudioListener { id?: string; x: number; z: number; yaw: number }

type AudioWindow = Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

interface GunshotSample {
  weapon: LiveWeapon;
  file: string;
  start: number;
  duration: number;
  gain: number;
}

// Start just ahead of each transient. End the AK slice before the next shot in the recording.
const GUNSHOT_SAMPLES: readonly GunshotSample[] = [
  { weapon: 'ak47', file: 'ak.mp3', start: .035, duration: .105, gain: .85 },
  { weapon: 'm4a1_s', file: 'm4.mp3', start: .031, duration: .32, gain: .54 },
  { weapon: 'deagle', file: 'deagle.mp3', start: .017, duration: .48, gain: .74 },
];

type HeadshotLayer =
  | { kind: 'tone'; at: number; dur: number; from: number; to: number; level: number; reflect: number }
  | { kind: 'noise'; at: number; dur: number; from: number; to: number; level: number; reflect: number; filter: BiquadFilterType; q: number; warm?: boolean };

// Both headshots open with the same skull snap, so a headshot is known from its first milliseconds.
const SKULL_SNAP: HeadshotLayer = { kind: 'noise', at: 0, dur: .012, filter: 'highpass', from: 5000, to: 3500, q: .7, level: .9, reflect: .05 };

// Layers in playing order. Times in seconds; levels at full volume.
// A headshot the target survives: a dry crack, short so a spray's hits do not pile up.
export const HEADSHOT_CRACK_LAYERS: readonly HeadshotLayer[] = [
  SKULL_SNAP,
  { kind: 'noise', at: .002, dur: .07, filter: 'bandpass', from: 800, to: 600, q: 1.6, level: 1.4, reflect: .08 },
  { kind: 'noise', at: .004, dur: .03, filter: 'bandpass', from: 2200, to: 1600, q: 2.5, level: .8, reflect: .06 },
  { kind: 'tone', at: .004, dur: .12, from: 110, to: 70, level: .4, reflect: .06 },
];

// A killing headshot: the snap, a deep punch, a low crunch, a wet gush of falling spurts and a spray patter.
export const HEADSHOT_KILL_LAYERS: readonly HeadshotLayer[] = [
  SKULL_SNAP,
  { kind: 'tone', at: .006, dur: .3, from: 60, to: 35, level: .6, reflect: .08 },
  { kind: 'noise', at: .003, dur: .09, filter: 'bandpass', from: 600, to: 350, q: 1.2, level: 1.2, reflect: .08, warm: true },
  { kind: 'noise', at: .015, dur: .16, filter: 'bandpass', from: 2400, to: 900, q: 1.4, level: 1, reflect: .14, warm: true },
  { kind: 'noise', at: .06, dur: .18, filter: 'bandpass', from: 1900, to: 700, q: 1.4, level: .8, reflect: .14, warm: true },
  { kind: 'noise', at: .11, dur: .2, filter: 'bandpass', from: 1500, to: 550, q: 1.3, level: .6, reflect: .14, warm: true },
  { kind: 'noise', at: .17, dur: .22, filter: 'bandpass', from: 1200, to: 500, q: 1.2, level: .45, reflect: .14, warm: true },
  { kind: 'noise', at: .26, dur: .05, filter: 'bandpass', from: 2600, to: 2000, q: 1.5, level: .2, reflect: .2 },
  { kind: 'noise', at: .34, dur: .05, filter: 'bandpass', from: 2200, to: 1700, q: 1.5, level: .15, reflect: .2 },
  { kind: 'noise', at: .2, dur: .38, filter: 'bandpass', from: 3000, to: 1800, q: .9, level: .14, reflect: .2 },
];

function createSoftClipCurve(): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * 1.45);
  }
  return curve;
}

export interface FootstepSlice {
  start: number;
  duration: number;
  rms: number;
  style: 'walk' | 'run' | 'crouch';
}

const FOOTSTEP_FALLBACK_ONSETS: readonly number[] = [
  0.04, 0.56, 1.07, 1.58, 2.09, 2.61, 3.12, 3.63,
  4.15, 4.66, 5.18, 5.69, 6.21, 6.72, 7.24, 7.75,
];

export function extractFootstepSlices(
  buffer: Pick<AudioBuffer, 'getChannelData' | 'sampleRate' | 'duration'>,
): FootstepSlice[] {
  const data = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;
  const duration = buffer.duration;
  const windowSamples = Math.max(1, Math.floor(sampleRate * 0.012));
  const hopSamples = Math.max(1, Math.floor(windowSamples * 0.5));
  const frames: { idx: number; rms: number }[] = [];
  let maxFrameRms = 0;

  for (let i = 0; i + windowSamples <= data.length; i += hopSamples) {
    let sumSq = 0;
    for (let j = 0; j < windowSamples; j++) {
      const s = data[i + j];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / windowSamples);
    if (rms > maxFrameRms) maxFrameRms = rms;
    frames.push({ idx: i, rms });
  }

  const peakRadFrames = Math.max(1, Math.round((0.14 * sampleRate) / hopSamples));
  const valleyLookback = Math.max(2, Math.round((0.11 * sampleRate) / hopSamples));
  const minGapFrames = Math.max(1, Math.round((0.24 * sampleRate) / hopSamples));
  const minRms = Math.max(0.015, maxFrameRms * 0.11);
  const candidates: { start: number; duration: number; rms: number }[] = [];
  let lastPeakFrame = -minGapFrames;

  for (let f = 0; f < frames.length; f++) {
    const peakRms = frames[f].rms;
    if (peakRms < minRms || f - lastPeakFrame < minGapFrames) continue;

    // Require a true local maximum inside +-0.14s so multiple steps never merge.
    const leftBound = Math.max(0, f - peakRadFrames);
    const rightBound = Math.min(frames.length - 1, f + peakRadFrames);
    let isLocalMax = true;
    for (let k = leftBound; k <= rightBound; k++) {
      if (k === f) continue;
      if ((k < f && frames[k].rms >= peakRms) || (k > f && frames[k].rms > peakRms)) {
        isLocalMax = false;
        break;
      }
    }
    if (!isLocalMax) continue;

    // Require a clear preceding valley (< 55% peak RMS) to confirm a clean transient edge.
    let prevMinRms = f === 0 ? 0 : peakRms;
    const valleyStart = Math.max(0, f - valleyLookback);
    for (let k = valleyStart; k < f; k++) {
      if (frames[k].rms < prevMinRms) prevMinRms = frames[k].rms;
    }
    if (prevMinRms >= peakRms * 0.55) continue;

    let onsetFrame = f;
    const onsetStop = Math.max(prevMinRms * 1.35, peakRms * 0.25);
    for (let k = f - 1; k >= valleyStart; k--) {
      onsetFrame = k;
      if (frames[k].rms <= onsetStop) break;
    }

    const startSec = Math.max(0, (frames[onsetFrame].idx - Math.floor(sampleRate * 0.006)) / sampleRate);
    if (duration - startSec >= 0.14) {
      candidates.push({
        start: startSec,
        duration: Math.min(0.21, duration - startSec),
        rms: peakRms,
      });
      lastPeakFrame = f;
    }
  }

  const raw = candidates.length >= 4
    ? candidates
    : FOOTSTEP_FALLBACK_ONSETS
        .filter((start) => start + 0.16 < duration)
        .map((start, idx) => ({
          start,
          duration: Math.min(0.21, duration - start),
          rms: idx % 3 === 0 ? 0.22 : idx % 3 === 1 ? 0.42 : 0.68,
        }));

  if (raw.length === 0) return [];
  const sortedRms = raw.map((s) => s.rms).sort((a, b) => a - b);
  const p33 = sortedRms[Math.floor((sortedRms.length - 1) * 0.33)];
  const p67 = sortedRms[Math.floor((sortedRms.length - 1) * 0.67)];
  const hasSpread = sortedRms[sortedRms.length - 1] > sortedRms[0] * 1.15;

  return raw.map((item, idx) => ({
    start: item.start,
    duration: item.duration,
    rms: item.rms,
    style: !hasSpread
      ? (idx % 3 === 0 ? 'crouch' : idx % 3 === 1 ? 'walk' : 'run')
      : item.rms <= p33
        ? 'crouch'
        : item.rms <= p67
          ? 'walk'
          : 'run',
  }));
}

/** One layer of a synthesized report: filtered noise, swept from `freq` to `to` (Hz), starting `at` s after the shot. */
interface ReportNoise { type: BiquadFilterType; freq: number; to: number; dur: number; gain: number; q: number; warm?: boolean; at?: number; reflect: number }
/**
 * A synthesized gunshot: the crack of the muzzle blast, the chamber's falling thump, the gas and room tail, and the
 * action cycling afterwards (s after the shot and Hz), heard only close by. Every weapon has its own.
 */
export interface GunshotSignature {
  crack: ReportNoise;
  body: { wave: OscillatorType; from: number; to: number; dur: number; gain: number; reflect: number };
  tail: ReportNoise;
  action?: readonly (readonly [number, number])[];
  /** A suppressor keeps its crack and tail bright at any distance (no muffling with range). */
  suppressed?: boolean;
}
const noise = (type: BiquadFilterType, freq: number, to: number, dur: number, gain: number, q: number, reflect: number, warm = false, at = 0): ReportNoise => ({ type, freq, to, dur, gain, q, reflect, warm, at });
export const GUNSHOT_SIGNATURES: Readonly<Record<LiveWeapon, GunshotSignature>> = {
  // Handguns: short, bright snaps; heavier calibres keep more thump.
  pistol: { crack: noise('highpass', 1250, 780, .052, .68, .9, .28), body: { wave: 'sine', from: 165, to: 58, dur: .11, gain: .28, reflect: .18 }, tail: noise('bandpass', 1150, 520, .13, .24, .7, .35, false, .01) },
  glock: { crack: noise('highpass', 1420, 860, .046, .64, 1.0, .26), body: { wave: 'sine', from: 182, to: 66, dur: .09, gain: .24, reflect: .16 }, tail: noise('bandpass', 1320, 600, .11, .22, .8, .32, false, .009) },
  usp_s: { crack: noise('bandpass', 2750, 950, .048, .34, 1.4, .08), body: { wave: 'triangle', from: 165, to: 58, dur: .055, gain: .16, reflect: .06 }, tail: noise('highpass', 3200, 2100, .035, .14, .9, .05, false, .014), action: [[.05, 2600]], suppressed: true },
  p250: { crack: noise('highpass', 1360, 820, .056, .72, .95, .31), body: { wave: 'triangle', from: 168, to: 56, dur: .12, gain: .31, reflect: .19 }, tail: noise('bandpass', 1240, 540, .13, .26, .72, .34, false, .01) },
  fiveseven: { crack: noise('highpass', 1950, 920, .048, .74, 1.1, .32), body: { wave: 'triangle', from: 210, to: 74, dur: .09, gain: .26, reflect: .14 }, tail: noise('bandpass', 1650, 680, .12, .26, .8, .30, false, .008) },
  tec9: { crack: noise('bandpass', 1480, 760, .054, .72, 1.0, .30), body: { wave: 'sine', from: 158, to: 54, dur: .10, gain: .30, reflect: .17 }, tail: noise('bandpass', 1120, 510, .11, .24, .75, .28, false, .01) },
  cz75: { crack: noise('bandpass', 1820, 840, .042, .64, 1.15, .22), body: { wave: 'sine', from: 174, to: 62, dur: .075, gain: .22, reflect: .12 }, tail: noise('bandpass', 1320, 540, .085, .20, .85, .22, false, .008) },
  deagle: { crack: noise('highpass', 1100, 620, .075, .92, .85, .45), body: { wave: 'triangle', from: 152, to: 42, dur: .24, gain: .48, reflect: .28 }, tail: noise('bandpass', 1250, 520, .14, .56, 1.5, .45, true) },
  // Submachine guns: light, fast and papery; the C9 is the sharpest, the M10 the most blatty.
  smg: { crack: noise('bandpass', 1750, 740, .055, .62, 1.1, .25), body: { wave: 'sine', from: 148, to: 52, dur: .09, gain: .26, reflect: .15 }, tail: noise('bandpass', 960, 480, .11, .24, .7, .32, true, .01) },
  mp9: { crack: noise('bandpass', 2100, 900, .044, .58, 1.3, .22), body: { wave: 'sine', from: 172, to: 64, dur: .07, gain: .22, reflect: .13 }, tail: noise('highpass', 1500, 820, .09, .20, .8, .28, false, .008) },
  mac10: { crack: noise('bandpass', 1350, 640, .060, .66, .95, .27), body: { wave: 'triangle', from: 128, to: 46, dur: .10, gain: .30, reflect: .16 }, tail: noise('lowpass', 1100, 420, .12, .26, .7, .34, true, .012) },
  // Rifles: a hard crack over a mid-range bark and a long outdoor tail.
  rifle: { crack: noise('highpass', 1450, 720, .062, .80, .9, .36), body: { wave: 'triangle', from: 140, to: 46, dur: .15, gain: .40, reflect: .22 }, tail: noise('bandpass', 980, 400, .20, .32, .65, .46, true, .014) },
  m4a1_s: { crack: noise('bandpass', 2350, 950, .048, .44, 1.4, .08), body: { wave: 'triangle', from: 140, to: 58, dur: .055, gain: .22, reflect: .06 }, tail: noise('highpass', 3200, 2100, .035, .14, .9, .05, false, .014), suppressed: true },
  ak47: { crack: noise('highpass', 1320, 680, .068, .84, .85, .38), body: { wave: 'triangle', from: 132, to: 42, dur: .17, gain: .44, reflect: .24 }, tail: noise('bandpass', 920, 380, .22, .32, .6, .48, true, .016) },
  budget_ct: { crack: noise('highpass', 1680, 820, .056, .76, 1.0, .33), body: { wave: 'triangle', from: 156, to: 52, dur: .13, gain: .36, reflect: .2 }, tail: noise('bandpass', 1120, 460, .18, .30, .7, .42, true, .012) },
  budget_t: { crack: noise('highpass', 1180, 600, .072, .82, .8, .40), body: { wave: 'sawtooth', from: 118, to: 40, dur: .16, gain: .30, reflect: .24 }, tail: noise('lowpass', 1050, 360, .21, .34, .6, .50, true, .016) },
  // Heavy guns: a deep, rolling chug.
  negev: { crack: noise('highpass', 1240, 640, .064, .72, .85, .38), body: { wave: 'triangle', from: 98, to: 40, dur: .17, gain: .38, reflect: .24 }, tail: noise('bandpass', 760, 320, .24, .36, .55, .52, true, .016) },
  mag7: { crack: noise('bandpass', 1150, 420, .11, .92, .7, .45), body: { wave: 'triangle', from: 86, to: 30, dur: .28, gain: .58, reflect: .3 }, tail: noise('lowpass', 1200, 260, .28, .50, .6, .5, true, .015) },
  nova: { crack: noise('bandpass', 1040, 380, .12, .94, .65, .46), body: { wave: 'triangle', from: 78, to: 28, dur: .30, gain: .60, reflect: .3 }, tail: noise('lowpass', 1100, 240, .30, .50, .6, .52, true, .015), action: [[.27, 1500], [.33, 1150]] },
  // Rifles with a bolt: a cracking report, a long rolling tail and the bolt worked after it.
  scout: { crack: noise('highpass', 1850, 720, .09, .78, .8, .55), body: { wave: 'triangle', from: 142, to: 48, dur: .26, gain: .42, reflect: .35 }, tail: noise('lowpass', 1400, 240, .28, .38, .6, .65, true, .012), action: [[.35, 2200], [.415, 1750]] },
  sniper: { crack: noise('highpass', 1550, 720, .09, 1.05, .8, .55), body: { wave: 'triangle', from: 105, to: 28, dur: .44, gain: .64, reflect: .35 }, tail: noise('lowpass', 1400, 240, .48, .62, .6, .65, true, .012), action: [[.48, 2200], [.545, 1750]] },
};

/** Procedural + sampled tactical Web Audio sound stage with dynamics, courtyard reflections, and weapon/utility signatures. */
export class FpsBroadcastAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private dryBus?: GainNode;
  private wetBus?: GainNode;
  private noise?: AudioBuffer;
  private pinkNoise?: AudioBuffer;
  private footstepsBuffer?: AudioBuffer;
  private footstepSlices: FootstepSlice[] = [];
  private footstepSliceIndex = 0;
  private recentSliceIndices: number[] = [];
  private lastFootstepAt = -1;
  private explosionBuffer?: AudioBuffer;
  private gunshotSamples = new Map<LiveWeapon, GunshotSample & { buffer: AudioBuffer }>();
  private sampleLoadStarted = false;
  private enabled = true;
  private activeVoices = 0;
  private footstepParity = 0;
  private mapProfile?: LiveMapAudioProfile;
  private wetFilter?: BiquadFilterNode;
  private wetConvolver?: ConvolverNode;

  setMapProfile(profile: LiveMapAudioProfile): void {
    this.mapProfile = profile;
    const context = this.context;
    if (!context) return;
    if (this.wetBus) {
      this.wetBus.gain.setTargetAtTime(profile.reverbWet, context.currentTime, .04);
    }
    if (this.wetFilter) {
      this.wetFilter.frequency.setTargetAtTime(clamp(profile.lowpassHz * .45, 500, 1800), context.currentTime, .04);
    }
    if (this.wetConvolver) {
      this.wetConvolver.buffer = this.buildImpulseBuffer(context, profile);
    }
  }

  private buildImpulseBuffer(context: AudioContext, profile?: LiveMapAudioProfile): AudioBuffer {
    const delaySec = clamp((profile?.reverbDelayMs ?? 38) / 1000, .018, .12);
    const decay = clamp(profile?.gunshotTailDecay ?? .42, .25, .85);
    const impulseLen = Math.ceil(context.sampleRate * Math.max(.36, decay * 1.15));
    const impulse = context.createBuffer(2, impulseLen, context.sampleRate);
    const tap1 = Math.floor(delaySec * .6 * context.sampleRate);
    const tap2 = Math.floor(delaySec * 1.3 * context.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < impulseLen; i++) {
        const t = i / context.sampleRate;
        const earlyTap = (i === tap1 || i === tap2) ? .45 : 0;
        const tail = Math.exp(-t * (4.8 / decay)) * (Math.random() * 2 - 1) * .28;
        data[i] = earlyTap + tail;
      }
    }
    return impulse;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!this.master || !this.context) return;
    const at = this.context.currentTime;
    this.master.gain.cancelScheduledValues(at);
    this.master.gain.setTargetAtTime(enabled ? .76 : 0, at, .025);
  }

  activate(): void {
    const context = this.getContext();
    if (context?.state === 'suspended') void context.resume().catch(() => undefined);
  }

  /** Builds the sound graph while the map loads; left to the first sound, it stalls the match by an eighth of a second. */
  prepare(): void { if (this.enabled) this.getContext(); }

  dispose(): void {
    const context = this.context;
    this.context = undefined;
    this.master = undefined;
    this.dryBus = undefined;
    this.wetBus = undefined;
    this.wetFilter = undefined;
    this.wetConvolver = undefined;
    this.noise = undefined;
    this.pinkNoise = undefined;
    this.footstepsBuffer = undefined;
    this.footstepSlices = [];
    this.recentSliceIndices = [];
    this.lastFootstepAt = -1;
    this.explosionBuffer = undefined;
    this.gunshotSamples.clear();
    this.sampleLoadStarted = false;
    this.activeVoices = 0;
    if (context && context.state !== 'closed') void context.close().catch(() => undefined);
  }

  play(cue: FpsAudioCue, listener: FpsAudioListener): void {
    if (!this.enabled || this.activeVoices > 110) return;
    const context = this.getContext();
    if (!context || context.state !== 'running') return;
    const spatial = cue.kind === 'bombExplode'
      ? { ...this.spatial(cue.x, cue.z, listener), gain: clamp(1 - Math.hypot(cue.x - listener.x, cue.z - listener.z) / 145, .32, 1) }
      : cue.kind === 'impact' ? this.impactSpatial(cue, listener)
      : this.spatial(cue.x, cue.z, listener);
    if ((cue.kind === 'footstep' && spatial.range > (cue.stance === 'crouch' ? 11 : cue.stance === 'run' ? 30 : 22))
      || (cue.kind === 'bombTick' && spatial.range > 24)
      || (cue.kind === 'jump' && spatial.range > 26)
      || (cue.kind === 'impact' && spatial.range > 26)
      || (cue.kind === 'nearMiss' && spatial.range > 17)
      || (cue.kind === 'grenadeThrow' && spatial.range > 22)
      || (cue.kind === 'bombPlant' && spatial.range > 36)
      || (cue.kind === 'bombDefuse' && spatial.range > 38)) return;
    if (spatial.gain < .004) return;
    switch (cue.kind) {
      case 'gunshot': this.playGunshot(context, cue.weapon, spatial.gain, spatial.pan, spatial.range); break;
      case 'reload': this.playReload(context, spatial.gain, spatial.pan); break;
      case 'footstep': this.playFootstep(context, cue.stance, spatial.gain, spatial.pan, spatial.range, cue.surface ?? this.mapProfile?.defaultSurface); break;
      case 'jump': this.playJump(context, cue.phase, spatial.gain, spatial.pan, cue.surface ?? this.mapProfile?.defaultSurface); break;
      case 'bombTick': this.playBombTick(context, cue.urgency, spatial.gain, spatial.pan); break;
      case 'impact': this.playImpact(context, cue.region, cue.lethal, spatial.gain, spatial.pan); break;
      case 'nearMiss': this.playNearMiss(context, spatial.gain, spatial.pan); break;
      case 'grenadeThrow': this.playGrenadeThrow(context, spatial.gain, spatial.pan, cue.throwStyle); break;
      case 'smokeBloom': this.playSmokeBloom(context, spatial.gain, spatial.pan); break;
      case 'flashPop': this.playFlashPop(context, spatial.gain, spatial.pan, spatial.range); break;
      case 'heExplode': this.playHeExplode(context, spatial.gain, spatial.pan); break;
      case 'fireIgnite': this.playFireIgnite(context, spatial.gain, spatial.pan); break;
      case 'bombPlant': this.playBombPlant(context, cue.phase, spatial.gain, spatial.pan); break;
      case 'bombDefuse': this.playBombDefuse(context, cue.phase, spatial.gain, spatial.pan); break;
      case 'bombExplode': this.playBombExplode(context, spatial.gain, spatial.pan); break;
      case 'destructibleBreak': this.playDestructibleBreak(context, cue.material, spatial.gain, spatial.pan); break;
    }
  }

  private playDestructibleBreak(context: AudioContext, material: 'wood' | 'metal' | 'glass', gain: number, pan: number): void {
    const now = context.currentTime;
    const dur = material === 'metal' ? .26 : .22;
    const len = Math.floor(context.sampleRate * dur);
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / context.sampleRate;
      const env = Math.exp(-t * (material === 'wood' ? 18 : 13)) * (1 + .45 * Math.sin(t * 210));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = context.createBufferSource();
    src.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = material === 'wood' ? 920 : material === 'metal' ? 1680 : 2800;
    filter.Q.value = material === 'wood' ? 1.1 : 2.2;
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain * .62, now);
    const panner = context.createStereoPanner();
    panner.pan.value = clamp(pan, -1, 1);
    src.connect(filter).connect(amp).connect(panner).connect(this.master ?? context.destination);
    src.start(now);
  }

  private getContext(): AudioContext | undefined {
    if (this.context) return this.context;
    if (typeof window === 'undefined') return undefined;
    const AudioContextConstructor = (window as AudioWindow).AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!AudioContextConstructor) return undefined;
    let context: AudioContext;
    try { context = new AudioContextConstructor(); } catch { return undefined; }

    const master = context.createGain();
    master.gain.value = this.enabled ? .76 : 0;

    const shaper = context.createWaveShaper();
    shaper.curve = createSoftClipCurve();
    shaper.oversample = '2x';

    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;
    compressor.attack.value = .002;
    compressor.release.value = .14;

    shaper.connect(compressor);
    compressor.connect(master);
    master.connect(context.destination);

    const dryBus = context.createGain();
    dryBus.gain.value = 1;
    dryBus.connect(shaper);

    // Subtle courtyard/urban early-reflection slapback bus
    const wetBus = context.createGain();
    wetBus.gain.value = this.mapProfile?.reverbWet ?? .19;
    const convolver = context.createConvolver();
    convolver.buffer = this.buildImpulseBuffer(context, this.mapProfile);
    const wetFilter = context.createBiquadFilter();
    wetFilter.type = 'bandpass';
    wetFilter.frequency.value = this.mapProfile ? clamp(this.mapProfile.lowpassHz * .45, 500, 1800) : 950;
    wetFilter.Q.value = .55;
    wetBus.connect(convolver);
    convolver.connect(wetFilter);
    wetFilter.connect(shaper);

    const sampleCount = Math.ceil(context.sampleRate * 1.6);
    const noise = context.createBuffer(1, sampleCount, context.sampleRate);
    const pinkNoise = context.createBuffer(1, sampleCount, context.sampleRate);
    const white = noise.getChannelData(0);
    const pink = pinkNoise.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < sampleCount; i++) {
      const w = Math.random() * 2 - 1;
      white[i] = w;
      b0 = .99765 * b0 + w * .099046;
      b1 = .96300 * b1 + w * .2965164;
      b2 = .57000 * b2 + w * 1.0526913;
      pink[i] = clamp((b0 + b1 + b2 + w * .1848) * .16, -1, 1);
    }

    this.context = context;
    this.master = master;
    this.dryBus = dryBus;
    this.wetBus = wetBus;
    this.wetFilter = wetFilter;
    this.wetConvolver = convolver;
    this.noise = noise;
    this.pinkNoise = pinkNoise;
    void this.loadAudioSamples(context);
    return context;
  }

  private async loadAudioSamples(context: AudioContext): Promise<void> {
    if (this.sampleLoadStarted || typeof fetch !== 'function') return;
    this.sampleLoadStarted = true;
    const decode = async (url: string): Promise<AudioBuffer | undefined> => {
      try {
        const res = await fetch(url);
        if (!res.ok) return undefined;
        const arr = await res.arrayBuffer();
        return await context.decodeAudioData(arr);
      } catch {
        return undefined;
      }
    };
    await Promise.all([
      decode('/audio/footsteps.mp3').then(buffer => {
        if (this.context !== context || !buffer) return;
        this.footstepsBuffer = buffer;
        this.footstepSlices = extractFootstepSlices(buffer);
      }),
      decode('/audio/bomb-explode.mp3').then(buffer => {
        if (this.context === context && buffer) this.explosionBuffer = buffer;
      }),
      ...GUNSHOT_SAMPLES.map(async sample => {
        const recording = await decode(`/audio/${sample.file}`);
        if (this.context !== context || !recording || recording.duration < sample.start + sample.duration) return;
        let buffer = recording;
        if (recording.numberOfChannels > 1) {
          // A positional shot is a point source. Mono also avoids summing stereo peaks at hard pan.
          buffer = context.createBuffer(1, recording.length, recording.sampleRate);
          const mono = buffer.getChannelData(0);
          for (let channel = 0; channel < recording.numberOfChannels; channel++) {
            const track = recording.getChannelData(channel);
            for (let sampleIndex = 0; sampleIndex < track.length; sampleIndex++) {
              mono[sampleIndex] += track[sampleIndex] / recording.numberOfChannels;
            }
          }
        }
        this.gunshotSamples.set(sample.weapon, { ...sample, buffer });
      }),
    ]);
  }

  private playBufferSlice(
    context: AudioContext,
    buffer: AudioBuffer,
    startAt: number,
    offset: number,
    duration: number,
    pan: number,
    level: number,
    playbackRate = 1,
    filterType?: BiquadFilterType,
    filterFreq = 3600,
    reflectWeight = .14,
    highpassFreq?: number,
    fadeIn = .012,
  ): void {
    const src = context.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate;
    const safeDuration = Math.max(.04, Math.min(duration, Math.max(.04, buffer.duration - offset)));
    const realDuration = safeDuration / Math.max(.25, playbackRate);
    const env = context.createGain();
    env.gain.setValueAtTime(.0001, startAt);
    env.gain.linearRampToValueAtTime(Math.max(.0002, level), startAt + Math.min(fadeIn, realDuration * .15));
    env.gain.setValueAtTime(Math.max(.0002, level), startAt + Math.max(.015, realDuration * .72));
    env.gain.exponentialRampToValueAtTime(.0001, startAt + realDuration);
    let tail: AudioNode = src;
    if (highpassFreq && highpassFreq > 0) {
      const hp = context.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = highpassFreq;
      tail.connect(hp);
      tail = hp;
    }
    if (filterType) {
      const filter = context.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = filterFreq;
      tail.connect(filter);
      tail = filter;
    }
    tail.connect(env);
    this.voice(env, pan, 1, reflectWeight);
    src.start(startAt, offset, safeDuration);
    this.releaseVoice(src, startAt + realDuration + .02);
  }

  /**
   * A headshot is heard at full volume by the gunner (from the victim's side) and by the player hit (centred), wherever
   * they are. Everyone else, and every body hit, hears it from the victim's position.
   */
  private impactSpatial(cue: Extract<FpsAudioCue, { kind: 'impact' }>, listener: FpsAudioListener): { gain: number; pan: number; range: number } {
    const spatial = this.spatial(cue.x, cue.z, listener);
    if (cue.region !== 'head' || listener.id === undefined) return spatial;
    if (listener.id === cue.victimId) return { gain: 1, pan: 0, range: 0 };
    if (listener.id === cue.shooterId) return { gain: 1, pan: spatial.pan, range: 0 };
    return spatial;
  }

  private spatial(x: number, z: number, listener: FpsAudioListener): { gain: number; pan: number; range: number } {
    const dx = x - listener.x, dz = z - listener.z;
    const range = Math.hypot(dx, dz);
    const direction = range > .001 ? Math.atan2(dx, dz) : listener.yaw;
    const pan = clamp(Math.sin(direction - listener.yaw), -1, 1);
    const falloff = clamp(1 - range / 76, 0, 1);
    return { gain: falloff * falloff, pan, range };
  }

  private voice<T extends AudioNode>(node: T, pan: number, gain: number, reflectWeight = .28): T {
    const context = this.context!;
    const output = context.createGain();
    output.gain.value = gain;
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    node.connect(output);
    output.connect(panner);
    panner.connect(this.dryBus!);
    if (reflectWeight > 0) {
      const send = context.createGain();
      send.gain.value = reflectWeight;
      panner.connect(send);
      send.connect(this.wetBus!);
    }
    this.activeVoices++;
    return node;
  }

  private releaseVoice(source: AudioScheduledSourceNode, endAt: number): void {
    source.onended = () => { this.activeVoices = Math.max(0, this.activeVoices - 1); };
    source.stop(endAt);
  }

  private playNoiseBurst(
    context: AudioContext,
    start: number,
    duration: number,
    pan: number,
    level: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q = 1,
    warm = false,
    reflectWeight = .28,
  ): void {
    const src = context.createBufferSource();
    src.buffer = warm ? this.pinkNoise! : this.noise!;
    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(25, freqStart), start);
    if (freqEnd !== freqStart) filter.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), start + duration);
    const env = context.createGain();
    env.gain.setValueAtTime(.0001, start);
    env.gain.linearRampToValueAtTime(Math.max(.0002, level), start + Math.min(.005, duration * .15));
    env.gain.exponentialRampToValueAtTime(.0001, start + duration);
    src.connect(filter);
    filter.connect(env);
    this.voice(env, pan, 1, reflectWeight);
    src.start(start, Math.random() * 1.1);
    this.releaseVoice(src, start + duration + .01);
  }

  private playTone(
    context: AudioContext,
    type: OscillatorType,
    start: number,
    duration: number,
    freqStart: number,
    freqEnd: number,
    level: number,
    pan: number,
    reflectWeight = .18,
  ): void {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), start);
    if (freqEnd !== freqStart) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);
    const env = context.createGain();
    env.gain.setValueAtTime(.0001, start);
    env.gain.linearRampToValueAtTime(Math.max(.0002, level), start + Math.min(.004, duration * .15));
    env.gain.exponentialRampToValueAtTime(.0001, start + duration);
    osc.connect(env);
    this.voice(env, pan, 1, reflectWeight);
    osc.start(start);
    this.releaseVoice(osc, start + duration + .01);
  }

  private playGunshot(context: AudioContext, weapon: LiveWeapon, distanceGain: number, pan: number, range: number): void {
    const now = context.currentTime;
    const distanceMute = clamp(1 - range / 90, .42, 1);
    const sample = this.gunshotSamples.get(weapon);
    if (sample) {
      this.playBufferSlice(context, sample.buffer, now, sample.start, sample.duration, pan, sample.gain * distanceGain,
        1, 'lowpass', 16000 * distanceMute * distanceMute, .18, undefined, .003);
      return;
    }
    const sig = GUNSHOT_SIGNATURES[weapon], muffle = sig.suppressed ? 1 : distanceMute;
    const layer = (n: ReportNoise) => this.playNoiseBurst(context, now + (n.at ?? 0), n.dur, pan, n.gain * distanceGain, n.type, n.freq * muffle, n.to, n.q, n.warm, n.reflect);
    layer(sig.crack);
    this.playTone(context, sig.body.wave, now, sig.body.dur, sig.body.from, sig.body.to, sig.body.gain * distanceGain, pan, sig.body.reflect);
    layer(sig.tail);
    // The bolt, pump or slide is only heard close by.
    if (sig.action && range < 30) for (const [delay, freq] of sig.action) this.playNoiseBurst(context, now + delay, .05, pan, .11 * distanceGain, 'bandpass', freq, freq * 1.25, 2.2, false, .08);
  }

  private synthesizeBootImpact(
    context: AudioContext,
    at: number,
    level: number,
    pan: number,
    pitch: number,
    soleDelay: number,
    gritGain: number,
  ): void {
    // 1. Damped boot heel weight: ultra-short sub pulse (<20ms) + pink-noise body (no synth bongo tone)
    this.playTone(context, 'triangle', at, .018, 108 * pitch, 44, level * .28, pan, .03);
    this.playNoiseBurst(context, at, .026, pan, level * .88, 'lowpass', 240 * pitch, 75, 1.15, true, .05);
    // 2. Crisp heel strike on Mediterranean limestone
    this.playNoiseBurst(context, at, .011, pan, level * .62, 'bandpass', 2100 * pitch, 1150, 2.0, false, .06);
    // 3. Forefoot sole roll + stone/sand grit scuff
    this.playNoiseBurst(context, at + soleDelay, .024, pan, level * .52, 'bandpass', 1280 * pitch, 780, 1.6, false, .05);
    this.playNoiseBurst(context, at + soleDelay + .004, .032, pan, level * gritGain, 'bandpass', 3050 * pitch, 1850, 1.85, false, .04);
  }

  private pickFootstepSliceIndex(stance: 'walk' | 'run' | 'crouch'): number {
    let candidates = this.footstepSlices
      .map((s, idx) => (s.style === stance ? idx : -1))
      .filter((idx) => idx >= 0);
    if (candidates.length === 0) {
      const fallbackStyle = stance === 'walk' ? undefined : 'walk';
      candidates = this.footstepSlices
        .map((s, idx) => (!fallbackStyle || s.style === fallbackStyle ? idx : -1))
        .filter((idx) => idx >= 0);
    }
    if (candidates.length === 0) {
      candidates = this.footstepSlices.map((_, idx) => idx);
    }
    const fresh = candidates.filter((idx) => !this.recentSliceIndices.includes(idx));
    const pool = fresh.length > 0 ? fresh : candidates;
    const pickPos = (this.footstepSliceIndex + (this.footstepParity ? 1 : 0)) % pool.length;
    this.footstepSliceIndex = (this.footstepSliceIndex + 1) % Math.max(1, this.footstepSlices.length);
    const chosen = pool[pickPos];
    this.recentSliceIndices.push(chosen);
    if (this.recentSliceIndices.length > 3) this.recentSliceIndices.shift();
    return chosen;
  }

  private playFootstep(context: AudioContext, stance: 'walk' | 'run' | 'crouch', _distanceGain: number, pan: number, range: number, surface?: LiveSurfaceAcoustic): void {
    const now = context.currentTime;
    const run = stance === 'run', crouch = stance === 'crouch';
    const maxRange = crouch ? 11 : run ? 30 : 22;
    const stepFalloff = clamp(1 - range / maxRange, 0, 1);
    const stepGain = Math.pow(stepFalloff, 2.1);
    if (stepGain < .004) return;
    const crowdScale = this.lastFootstepAt >= 0 && now - this.lastFootstepAt < .042 ? .48 : 1;
    this.lastFootstepAt = now;
    this.footstepParity ^= 1;
    const acoustic = surfaceAudioCharacteristics(surface ?? this.mapProfile?.defaultSurface ?? 'stone');
    const parityPitch = (this.footstepParity ? 1.035 : .965) * acoustic.heelPitch;
    const microPan = clamp(pan + (this.footstepParity ? .035 : -.035) * stepGain, -1, 1);
    const soleDelay = crouch ? .044 : run ? .026 : .034;
    const gritGain = (crouch ? .22 : run ? .34 : .26) * acoustic.grit;

    if (acoustic.splash) {
      const splashLevel = (crouch ? .075 : run ? .22 : .135) * stepGain * crowdScale;
      this.playNoiseBurst(context, now, run ? .11 : .08, microPan, splashLevel, 'bandpass', crouch ? 1250 : 1850, crouch ? 680 : 940, .85, true, .14);
      this.playNoiseBurst(context, now + .018, run ? .14 : .09, microPan, splashLevel * .55, 'highpass', 2400, 1450, .75, false, .12);
      this.playTone(context, 'sine', now + .006, .055, 360 * parityPitch, 145 * parityPitch, splashLevel * .28, microPan, .08);
      this.playTone(context, 'triangle', now, .025, 115, 48, splashLevel * .25, microPan, .04);
      return;
    }

    if (acoustic.metalPing) {
      const metalLevel = (crouch ? .055 : run ? .16 : .1) * stepGain * crowdScale;
      this.synthesizeBootImpact(context, now, metalLevel * .82, microPan, parityPitch, soleDelay, gritGain);
      this.playTone(context, 'triangle', now, .055, 680 * parityPitch, 610 * parityPitch, metalLevel * .24, microPan, .16);
      this.playTone(context, 'sine', now + .004, .048, 1420 * parityPitch, 1340 * parityPitch, metalLevel * .11, microPan, .14);
      return;
    }

    if (acoustic.surface === 'grass') {
      const grassLevel = (crouch ? .05 : run ? .145 : .09) * stepGain * crowdScale;
      this.playNoiseBurst(context, now, crouch ? .045 : .065, microPan, grassLevel * .95, 'bandpass', acoustic.filterHz * parityPitch, 1120, .85, true, .04);
      this.playNoiseBurst(context, now + soleDelay * .7, .05, microPan, grassLevel * .45, 'highpass', 2450 * parityPitch, 1850, .8, false, .03);
      this.playTone(context, 'triangle', now, .022, 82, 38, grassLevel * .32, microPan, .02);
      return;
    }

    if (acoustic.surface === 'wood') {
      const woodLevel = (crouch ? .055 : run ? .155 : .095) * stepGain * crowdScale;
      this.synthesizeBootImpact(context, now, woodLevel * .78, microPan, parityPitch, soleDelay, gritGain);
      this.playTone(context, 'triangle', now + .002, .052, 205 * parityPitch, 118 * parityPitch, woodLevel * .42, microPan, .12);
      return;
    }

    if (this.footstepsBuffer && this.footstepSlices.length > 0) {
      const idx = this.pickFootstepSliceIndex(stance);
      const slice = this.footstepSlices[idx];
      const sampleLevel = (crouch ? .085 : run ? .24 : .145) * stepGain * crowdScale;
      const filterFreq = Math.min(acoustic.filterHz, crouch ? 1750 : run ? 4400 : 3200);
      const rate = parityPitch * (run ? 1.05 : crouch ? .92 : .985);
      this.playBufferSlice(context, this.footstepsBuffer, now, slice.start, slice.duration, microPan, sampleLevel, rate, 'lowpass', filterFreq, .09, 95);
      const heelLevel = (crouch ? .028 : run ? .062 : .042) * stepGain * crowdScale;
      this.synthesizeBootImpact(context, now, heelLevel, microPan, parityPitch, soleDelay, gritGain);
      return;
    }
    const level = (crouch ? .06 : run ? .16 : .095) * stepGain * crowdScale;
    this.synthesizeBootImpact(context, now, level, microPan, parityPitch, soleDelay, gritGain);
    this.playNoiseBurst(context, now + .008, crouch ? .04 : .05, microPan, level * (run ? .18 : .14), 'bandpass', 580 * parityPitch, 400, 1.15, true, .03);
  }

  private playReload(context: AudioContext, distanceGain: number, pan: number): void {
    const now = context.currentTime;
    // Mag release -> mag insert -> slide/bolt snap
    this.playNoiseBurst(context, now, .035, pan, .11 * distanceGain, 'bandpass', 2400, 1200, 2.2, false, .06);
    this.playNoiseBurst(context, now + .085, .075, pan, .09 * distanceGain, 'bandpass', 1350, 2100, 1.9, false, .08);
    this.playTone(context, 'triangle', now + .09, .045, 580, 260, .06 * distanceGain, pan, .05);
    this.playNoiseBurst(context, now + .18, .048, pan, .12 * distanceGain, 'bandpass', 2600, 1500, 2.5, false, .08);
  }

  private playJump(context: AudioContext, phase: 'takeoff' | 'landing', distanceGain: number, pan: number, surface?: LiveSurfaceAcoustic): void {
    const now = context.currentTime, landing = phase === 'landing';
    const acoustic = surfaceAudioCharacteristics(surface ?? this.mapProfile?.defaultSurface ?? 'stone');
    if (landing) {
      if (acoustic.splash) {
        const splashHeavy = .28 * distanceGain;
        this.playNoiseBurst(context, now, .16, pan, splashHeavy, 'bandpass', 1650, 720, .8, true, .2);
        this.playNoiseBurst(context, now + .02, .2, pan, splashHeavy * .65, 'highpass', 2300, 1250, .7, false, .18);
        this.playTone(context, 'sine', now + .008, .085, 340, 120, splashHeavy * .32, pan, .12);
        return;
      }
      if (acoustic.metalPing) {
        const heavy = .22 * distanceGain;
        this.synthesizeBootImpact(context, now, heavy * .88, pan, 1.08, .022, .38);
        this.playTone(context, 'triangle', now, .085, 680, 590, heavy * .36, pan, .22);
        this.playTone(context, 'sine', now + .008, .065, 1380, 1290, heavy * .18, pan, .18);
        return;
      }
      if (acoustic.surface === 'grass') {
        const heavy = .2 * distanceGain;
        this.playNoiseBurst(context, now, .095, pan, heavy * .95, 'bandpass', 1600, 820, .85, true, .06);
        this.playTone(context, 'triangle', now, .035, 88, 36, heavy * .42, pan, .04);
        return;
      }
      if (this.footstepsBuffer && this.footstepSlices.length > 0 && acoustic.surface !== 'wood') {
        const idx = this.pickFootstepSliceIndex('run');
        const slice = this.footstepSlices[idx];
        this.playBufferSlice(context, this.footstepsBuffer, now, slice.start, Math.min(.22, slice.duration), pan, .28 * distanceGain, .88 * acoustic.heelPitch, 'lowpass', Math.min(3600, acoustic.filterHz), .14, 95);
        this.playNoiseBurst(context, now + .012, .085, pan, .075 * distanceGain, 'bandpass', 640, 380, 1.1, true, .06);
        return;
      }
      // Staggered two-boot landing + gear settle
      const heavy = .22 * distanceGain;
      this.synthesizeBootImpact(context, now, heavy, pan, .92 * acoustic.heelPitch, .022, .42 * acoustic.grit);
      this.synthesizeBootImpact(context, now + .026, heavy * .82, pan, 1.03 * acoustic.heelPitch, .022, .38 * acoustic.grit);
      if (acoustic.surface === 'wood') this.playTone(context, 'triangle', now, .075, 195, 108, heavy * .44, pan, .16);
      this.playNoiseBurst(context, now + .01, .085, pan, .085 * distanceGain, 'bandpass', 640, 380, 1.1, true, .06);
    } else {
      // Push-off boot scuff + cloth shift
      if (acoustic.splash) {
        this.playNoiseBurst(context, now, .09, pan, .14 * distanceGain, 'bandpass', 1900, 950, .85, true, .1);
      } else {
        this.playNoiseBurst(context, now, .048, pan, .11 * distanceGain, 'bandpass', Math.min(2400, 1750 * acoustic.heelPitch), 820, 1.35, false, .06);
      }
      this.playNoiseBurst(context, now + .006, .065, pan, .08 * distanceGain, 'lowpass', 520, 240, .9, true, .05);
    }
  }

  private playBombTick(context: AudioContext, urgency: 'normal' | 'urgent' | 'final', distanceGain: number, pan: number): void {
    const now = context.currentTime;
    const tone = urgency === 'final' ? 1620 : urgency === 'urgent' ? 1280 : 980;
    const gain = (urgency === 'final' ? .21 : urgency === 'urgent' ? .16 : .12) * distanceGain;
    const pairs: readonly [number, number][] = urgency === 'final' ? [[0, tone], [.055, tone * 1.12]] : [[0, tone], [.068, tone * .84]];
    for (const [offset, freq] of pairs) {
      this.playTone(context, 'square', now + offset, .036, freq, freq, gain * .55, pan, .14);
      this.playTone(context, 'sine', now + offset, .04, freq * 2, freq * 2, gain * .35, pan, .1);
    }
  }

  /**
   * Hit sounds (owner, 6 December 2026). A headshot the target survives is a short dry crack; a killing headshot is a
   * deadly gush. Both open with the same skull snap. No tone reaches 1 kHz and nothing rings: no metallic helmet ping
   * (5 December 2026). Body hits stay low and dull, so a headshot is always told apart.
   */
  private playImpact(context: AudioContext, region: 'head' | 'body', lethal: boolean, distanceGain: number, pan: number): void {
    const now = context.currentTime;
    if (region === 'head') {
      (lethal ? HEADSHOT_KILL_LAYERS : HEADSHOT_CRACK_LAYERS).forEach(layer => layer.kind === 'tone'
        ? this.playTone(context, 'sine', now + layer.at, layer.dur, layer.from, layer.to, layer.level * distanceGain, pan, layer.reflect)
        : this.playNoiseBurst(context, now + layer.at, layer.dur, pan, layer.level * distanceGain, layer.filter, layer.from, layer.to, layer.q, layer.warm ?? false, layer.reflect));
      return;
    }
    this.playTone(context, 'sine', now, .095, 165, 52, .16 * distanceGain, pan, .1);
    this.playNoiseBurst(context, now, .11, pan, (lethal ? .25 : .19) * distanceGain, 'bandpass', 780, 340, .8, true, .12);
  }

  private playNearMiss(context: AudioContext, distanceGain: number, pan: number): void {
    const now = context.currentTime;
    this.playNoiseBurst(context, now, .105, pan, .19 * distanceGain, 'bandpass', 2400, 620, 1.1, false, .12);
    this.playTone(context, 'sine', now, .085, 290, 92, .05 * distanceGain, pan, .06);
  }

  private playGrenadeThrow(context: AudioContext, distanceGain: number, pan: number, throwStyle?: LiveThrowStyle): void {
    const now = context.currentTime;
    const underhand = throwStyle === 'underhand';
    const armScale = underhand ? .65 : 1;
    // Spoon/pin metallic click + sleeve whoosh (softer wrist flick for underhand)
    this.playNoiseBurst(context, now, .018, pan, .075 * armScale * distanceGain, 'bandpass', 3200, 1900, 2.4, false, .04);
    this.playNoiseBurst(context, now + .01, underhand ? .06 : .09, pan, .11 * armScale * distanceGain, 'bandpass', underhand ? 520 : 780, underhand ? 1050 : 1750, 1.25, true, .07);
    this.playTone(context, 'triangle', now + .012, .042, underhand ? 185 : 230, underhand ? 240 : 350, .032 * armScale * distanceGain, pan, .04);
  }

  private playSmokeBloom(context: AudioContext, distanceGain: number, pan: number): void {
    const now = context.currentTime;
    // Initial canister pop + deep pressurized smoke cloud hiss
    this.playTone(context, 'triangle', now, .09, 260, 88, .22 * distanceGain, pan, .25);
    this.playNoiseBurst(context, now + .01, 1.05, pan, .38 * distanceGain, 'bandpass', 1650, 580, .65, true, .3);
    this.playNoiseBurst(context, now + .04, .75, pan, .18 * distanceGain, 'highpass', 2200, 1100, .7, false, .18);
  }

  private playFlashPop(context: AudioContext, distanceGain: number, pan: number, range: number): void {
    const now = context.currentTime;
    this.playNoiseBurst(context, now, .11, pan, .82 * distanceGain, 'highpass', 1100, 380, .7, false, .45);
    this.playTone(context, 'triangle', now, .09, 320, 90, .42 * distanceGain, pan, .32);
    if (range < 18) {
      this.playTone(context, 'sine', now + .02, .55, 3600, 2950, .065 * distanceGain, pan, .08);
    }
  }

  private playHeExplode(context: AudioContext, distanceGain: number, pan: number): void {
    const now = context.currentTime;
    // Crisp HE frag casing crack + tight concussive snap + shrapnel tail (distinct from C4 rumble)
    this.playNoiseBurst(context, now, .075, pan, .92 * distanceGain, 'bandpass', 2400, 680, .85, false, .52);
    this.playNoiseBurst(context, now + .004, .22, pan, .72 * distanceGain, 'bandpass', 1180, 320, .72, true, .38);
    this.playTone(context, 'triangle', now, .14, 158, 42, .68 * distanceGain, pan, .32);
    this.playNoiseBurst(context, now + .018, .32, pan, .36 * distanceGain, 'highpass', 3400, 1450, 1.05, false, .26);
    this.playNoiseBurst(context, now + .14, .24, pan, .22 * distanceGain, 'bandpass', 780, 290, .8, true, .2);
  }

  private playBombExplode(context: AudioContext, distanceGain: number, pan: number): void {
    const now = context.currentTime;
    // Supersonic initial transient crack + deep shockwave + massive rubble roar
    this.playNoiseBurst(context, now, .085, pan, .95 * distanceGain, 'highpass', 1800, 420, .7, false, .42);
    this.playTone(context, 'triangle', now, 2.2, 72, 16, 1.05 * distanceGain, pan, .62);
    this.playTone(context, 'sine', now + .02, 1.85, 48, 18, .72 * distanceGain, pan, .38);
    this.playNoiseBurst(context, now + .04, 2.25, pan, 1.0 * distanceGain, 'lowpass', 1250, 140, .62, true, .78);
    this.playNoiseBurst(context, now + .28, 1.45, pan, .46 * distanceGain, 'bandpass', 520, 180, .78, true, .45);
    if (this.explosionBuffer) {
      this.playBufferSlice(context, this.explosionBuffer, now, 0, this.explosionBuffer.duration, pan, 1.35 * distanceGain, .94, undefined, 8000, .65);
    } else {
      this.playNoiseBurst(context, now, 1.45, pan, .85 * distanceGain, 'bandpass', 950, 220, .7, true, .55);
    }
  }

  private playFireIgnite(context: AudioContext, distanceGain: number, pan: number): void {
    const now = context.currentTime;
    this.playNoiseBurst(context, now, .06, pan, .22 * distanceGain, 'highpass', 2400, 1200, 1.4, false, .18);
    this.playNoiseBurst(context, now + .03, .62, pan, .36 * distanceGain, 'bandpass', 620, 280, .75, true, .28);
    this.playTone(context, 'sine', now + .02, .22, 130, 56, .2 * distanceGain, pan, .18);
  }

  private playBombPlant(context: AudioContext, phase: 'start' | 'complete', distanceGain: number, pan: number): void {
    const now = context.currentTime;
    if (phase === 'start') {
      const notes = [1880, 2180, 1740, 2360];
      notes.forEach((freq, i) => this.playTone(context, 'square', now + i * .065, .042, freq, freq, .095 * distanceGain, pan, .12));
    } else {
      this.playTone(context, 'triangle', now, .11, 880, 1320, .2 * distanceGain, pan, .22);
      this.playTone(context, 'sine', now + .12, .16, 1320, 1760, .18 * distanceGain, pan, .22);
    }
  }

  private playBombDefuse(context: AudioContext, phase: 'start' | 'tick' | 'complete', distanceGain: number, pan: number): void {
    const now = context.currentTime;
    if (phase === 'start') {
      this.playTone(context, 'square', now, .055, 2240, 1780, .14 * distanceGain, pan, .11);
      this.playTone(context, 'triangle', now + .045, .075, 1680, 1340, .18 * distanceGain, pan, .14);
      this.playNoiseBurst(context, now + .015, .045, pan, .11 * distanceGain, 'highpass', 3100, 2000, 1.4, false, .08);
    } else if (phase === 'tick') {
      this.playTone(context, 'triangle', now, .04, 1920, 1520, .09 * distanceGain, pan, .09);
      this.playNoiseBurst(context, now + .01, .03, pan, .06 * distanceGain, 'highpass', 3000, 1900, 1.3, false, .06);
    } else {
      this.playTone(context, 'sine', now, .12, 1320, 1320, .18 * distanceGain, pan, .2);
      this.playTone(context, 'sine', now + .13, .22, 990, 880, .18 * distanceGain, pan, .22);
    }
  }
}
