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
  | { kind: 'reload'; weapon?: LiveWeapon; x: number; z: number }
  | { kind: 'handling'; phase: 'draw' | 'feed' | 'seat' | 'rack'; weapon: LiveWeapon; x: number; z: number }
  | { kind: 'wallImpact'; surface: LiveSurfaceAcoustic; x: number; y: number; z: number }
  | { kind: 'footstep'; stance: 'walk' | 'run' | 'crouch'; x: number; z: number; y?: number; level?: FpsTerrainLevel; surface?: LiveSurfaceAcoustic }
  | { kind: 'jump'; phase: 'takeoff' | 'landing'; x: number; z: number; y?: number; level?: FpsTerrainLevel; surface?: LiveSurfaceAcoustic }
  | { kind: 'bombTick'; urgency: 'normal' | 'urgent' | 'final'; x: number; z: number }
  // The ids are absent in replays recorded before 6 December 2026; those hits are heard positionally only.
  | { kind: 'impact'; region: 'head' | 'body'; lethal: boolean; x: number; z: number; shooterId?: string; victimId?: string }
  | { kind: 'nearMiss'; x: number; z: number }
  | { kind: 'pickup'; item: 'weapon' | 'kit' | 'utility'; x: number; z: number }
  | { kind: 'grenadeBounce'; grenade: LiveGrenadeKind; strength: number; x: number; y: number; z: number }
  | { kind: 'grenadeThrow'; grenade: LiveGrenadeKind; x: number; y?: number; z: number; throwStyle?: LiveThrowStyle }
  | { kind: 'smokeBloom'; x: number; y?: number; z: number }
  | { kind: 'flashPop'; x: number; y?: number; z: number }
  | { kind: 'heExplode'; x: number; y?: number; z: number }
  | { kind: 'fireIgnite'; x: number; y?: number; z: number }
  | { kind: 'bombPlant'; phase: 'start' | 'complete'; x: number; z: number }
  | { kind: 'bombDefuse'; phase: 'start' | 'tick' | 'complete'; x: number; z: number }
  | { kind: 'bombExplode'; x: number; y?: number; z: number }
  | { kind: 'destructibleBreak'; material: 'wood' | 'metal' | 'glass'; x: number; y?: number; z: number };

export interface FpsAudioListener {
  id?: string;
  x: number;
  z: number;
  y?: number;
  level?: FpsTerrainLevel;
  yaw: number;
  blinded?: number;
}

export interface AcousticSolid {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseY?: number;
  height: number;
}

export interface AcousticMapQuery {
  sightline: (from: { x: number; z: number; level?: FpsTerrainLevel }, to: { x: number; z: number; level?: FpsTerrainLevel }, fromY?: number, toY?: number) => boolean;
  terrain: { groundHeight: (point: { x: number; z: number; level?: FpsTerrainLevel }) => number };
  collisionSolidsAt?: (from: { x: number; z: number }, to: { x: number; z: number }, pad?: number) => readonly AcousticSolid[];
}

export interface AcousticProximity {
  gain: number;
  pan: number;
  range: number;
  lowpassHz: number;
  wetBoost: number;
  occludedWalls: number;
  behind: number;
}

function segmentIntersectsAcousticSolid(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  w: AcousticSolid,
): boolean {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const minY = w.baseY ?? -1;
  let t0 = 0, t1 = 1;
  for (const [o, d, lo, hi] of [
    [ax, dx, w.minX, w.maxX],
    [ay, dy, minY, w.height],
    [az, dz, w.minZ, w.maxZ],
  ] as const) {
    if (Math.abs(d) < 1e-8) {
      if (o < lo || o > hi) return false;
      continue;
    }
    let a = (lo - o) / d, b = (hi - o) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return false;
  }
  return t1 > 0.02 && t0 < 0.98;
}

/**
 * Physically grounded 3D sound proximity: inverse-distance rolloff, vertical/floor separation,
 * static wall occlusion muffling, distance air-absorption lowpass, distance-scaled reverb, and front/back shaping.
 */
export function computeAcousticProximity(
  cuePos: { x: number; y?: number; z: number; level?: FpsTerrainLevel },
  listener: FpsAudioListener,
  map?: AcousticMapQuery,
  maxRange = 76,
  refDistance = 12,
): AcousticProximity {
  const dx = cuePos.x - listener.x;
  const dz = cuePos.z - listener.z;
  const listenerFloor = listener.y !== undefined
    ? listener.y
    : map
      ? map.terrain.groundHeight({ x: listener.x, z: listener.z, level: listener.level }) + 1.55
      : 1.55;
  const cueHeight = cuePos.y !== undefined
    ? cuePos.y
    : map
      ? map.terrain.groundHeight({ x: cuePos.x, z: cuePos.z, level: cuePos.level }) + .9
      : listenerFloor;
  const dy = (cueHeight - listenerFloor) * 1.35;
  const flatRange = Math.hypot(dx, dz);
  const range = Math.hypot(flatRange, dy);
  const direction = flatRange > .001 ? Math.atan2(dx, dz) : listener.yaw;
  const relAngle = direction - listener.yaw;
  const pan = clamp(Math.sin(relAngle), -1, 1);
  // 0 directly in front, 1 directly behind (pinna high-frequency shadowing).
  const behind = clamp((-Math.cos(relAngle) + .15) / 1.15, 0, 1);

  if (range >= maxRange) {
    return { gain: 0, pan, range, lowpassHz: 900, wetBoost: .35, occludedWalls: 0, behind };
  }

  const inv = 1 / (1 + Math.pow(range / Math.max(2, refDistance), 1.35));
  const taper = clamp(1 - Math.pow(range / maxRange, 2.2), 0, 1);
  let gain = inv * taper;

  let occludedWalls = 0;
  if (map && range > 1.2) {
    const lPt = { x: listener.x, z: listener.z, level: listener.level };
    const cPt = { x: cuePos.x, z: cuePos.z, level: cuePos.level };
    const clear = map.sightline(lPt, cPt, listenerFloor, cueHeight);
    if (!clear) {
      occludedWalls = 1;
      if (map.collisionSolidsAt) {
        const solids = map.collisionSolidsAt(lPt, cPt, .15);
        let hits = 0;
        for (let i = 0; i < solids.length && hits < 3; i++) {
          if (segmentIntersectsAcousticSolid(listener.x, listenerFloor, listener.z, cuePos.x, cueHeight, cuePos.z, solids[i])) {
            hits++;
          }
        }
        occludedWalls = Math.max(1, Math.min(3, hits));
      }
    }
    if (cuePos.level && listener.level && cuePos.level !== listener.level) {
      occludedWalls = Math.min(3, occludedWalls + 1);
    } else if (Math.abs(cueHeight - listenerFloor) > 2.2) {
      occludedWalls = Math.min(3, occludedWalls + 1);
    }
  }

  // Wall occlusion attenuates volume and heavily rolls off high frequencies (masonry muffling).
  if (occludedWalls > 0) {
    const occGain = occludedWalls === 1 ? .58 : occludedWalls === 2 ? .36 : .24;
    gain *= occGain;
  }
  // Subtle front-vs-behind level cue.
  gain *= 1 - behind * .12;

  // Air absorption + front/back pinna shadow + wall lowpass.
  const distNorm = clamp(range / maxRange, 0, 1);
  let lowpassHz = 16500 * Math.pow(1 - distNorm * .78, 1.45);
  lowpassHz *= 1 - behind * .24;
  if (occludedWalls === 1) lowpassHz = Math.min(lowpassHz, 1550);
  else if (occludedWalls === 2) lowpassHz = Math.min(lowpassHz, 860);
  else if (occludedWalls >= 3) lowpassHz = Math.min(lowpassHz, 540);
  lowpassHz = clamp(lowpassHz, 420, 16500);

  // Close sounds stay tight/dry; mid/far sounds pick up courtyard reflections.
  const wetBoost = clamp((range - 5) / 38, 0, .38) + (occludedWalls > 0 ? .12 : 0);

  return { gain: clamp(gain, 0, 1), pan, range, lowpassHz, wetBoost, occludedWalls, behind };
}

type AudioWindow = Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

interface GunshotSample {
  weapon: LiveWeapon;
  start: number;
  duration: number;
  gain: number;
  onset: number;
  punchHz: number;
  crack: number;
  bolt: number;
  decay: number;
}

// Start just ahead of each transient. End the AK slice before the next shot in the recording.
const GUNSHOT_SAMPLES: readonly (GunshotSample & { file: string })[] = [
  { weapon: 'ak47', file: 'ak.mp3', start: .035, duration: .105, gain: .85,
    onset: .002, punchHz: 155, crack: .24, bolt: .032, decay: .075 },
  { weapon: 'm4a1_s', file: 'm4.mp3', start: .031, duration: .32, gain: .54,
    onset: .004, punchHz: 205, crack: .07, bolt: .026, decay: .095 },
  { weapon: 'deagle', file: 'deagle.mp3', start: .017, duration: .48, gain: .74,
    onset: .005, punchHz: 125, crack: .18, bolt: .049, decay: .16 },
];

// Bake the close mechanical detail once. A shot still uses one positional voice.
// Leave the distant recording free of slide and casing sounds.
function prepareGunshot(context: AudioContext, recording: AudioBuffer, sample: GunshotSample) {
  const rate = recording.sampleRate;
  const start = Math.round(sample.start * rate);
  const length = Math.round(sample.duration * rate);
  const distant = context.createBuffer(1, length, rate);
  const mono = distant.getChannelData(0);
  for (let channel = 0; channel < recording.numberOfChannels; channel++) {
    const track = recording.getChannelData(channel);
    for (let i = 0; i < length; i++) mono[i] += track[start + i] / recording.numberOfChannels;
  }

  // Keep the attack intact and pull the recorded room down under subsequent shots.
  for (let i = 0; i < length; i++) {
    const elapsed = Math.max(0, i / rate - sample.onset - .018);
    mono[i] *= .24 + .76 * Math.exp(-elapsed / sample.decay);
  }
  const actionStops = GUNSHOT_SIGNATURES[sample.weapon].action;
  const manual = actionStops && actionStops.length === 2 ? actionStops : undefined;
  const close = [.988, 1.006, .996, 1.013].map((pitch, index) => {
    const buffer = context.createBuffer(1, length, rate);
    const out = buffer.getChannelData(0);
    out.set(mono);
    let previous = 0;
    const bolt = sample.bolt + index * .0015;
    const end = Math.min(length, Math.ceil((sample.onset + .105) * rate));
    for (let i = Math.ceil(sample.onset * rate); i < end; i++) {
      const t = i / rate - sample.onset;
      const noise = Math.random() * 2 - 1;
      const bright = noise - previous;
      previous = noise;
      // Short muzzle edge over a falling low resonance, then the action and a light metallic tick.
      const crack = sample.crack * bright * Math.exp(-t / .003);
      const phase = 2 * Math.PI * sample.punchHz * (t - 3 * t * t);
      const body = .19 * Math.sin(phase) * Math.exp(-t / .019);
      if (manual) {
        out[i] += crack + body;
        continue;
      }
      const action = t < bolt ? 0 : .14 * bright * Math.exp(-(t - bolt) / .004);
      const tick = t - bolt - .023;
      const brass = tick < 0 ? 0 : .047 * Math.sin(2 * Math.PI * (3100 + 125 * index) * tick) * Math.exp(-tick / .003);
      out[i] += crack + body + action + brass;
    }
    // Manual actions eject late. Keep both stops on the close track only.
    for (const [at, hz] of manual ?? []) {
      const start = Math.round(at * rate);
      const stop = Math.min(length, start + Math.floor(.055 * rate));
      for (let i = start; i < stop; i++) {
        const t = (i - start) / rate;
        const noise = Math.random() * 2 - 1;
        out[i] += (.17 * noise + .09 * Math.sin(2 * Math.PI * hz * t)) * Math.exp(-t / .009);
      }
    }
    return { buffer, pitch };
  });
  return { ...sample, distant, close, next: 0 };
}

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
  mag7: { crack: noise('bandpass', 1150, 420, .11, .92, .7, .45), body: { wave: 'triangle', from: 86, to: 30, dur: .28, gain: .58, reflect: .3 }, tail: noise('lowpass', 1200, 260, .28, .50, .6, .5, true, .015), action: [[.342, 1810], [.553, 1350]] },
  nova: { crack: noise('bandpass', 1040, 380, .12, .94, .65, .46), body: { wave: 'triangle', from: 78, to: 28, dur: .30, gain: .60, reflect: .3 }, tail: noise('lowpass', 1100, 240, .30, .50, .6, .52, true, .015), action: [[.342, 1500], [.553, 1150]] },
  // Rifles with a bolt: a cracking report, a long rolling tail and the bolt worked after it.
  scout: { crack: noise('highpass', 1850, 720, .09, .78, .8, .55), body: { wave: 'triangle', from: 142, to: 48, dur: .26, gain: .42, reflect: .35 }, tail: noise('lowpass', 1400, 240, .28, .38, .6, .65, true, .012), action: [[.479, 2450], [.707, 1950]] },
  sniper: { crack: noise('highpass', 1550, 720, .09, 1.05, .8, .55), body: { wave: 'triangle', from: 105, to: 28, dur: .44, gain: .64, reflect: .35 }, tail: noise('lowpass', 1400, 240, .48, .62, .6, .65, true, .012), action: [[.479, 2200], [.707, 1750]] },
};

// Render the unsampled weapons from their own muzzle, chamber and room signatures.
// A swept, damped resonator colors the gas burst. The delayed reflections use
// the actual burst so the tail has the same timbre as the attack.
function renderGunshot(context: AudioContext, weapon: LiveWeapon) {
  const { crack, body, tail, action, suppressed } = GUNSHOT_SIGNATURES[weapon];
  const rate = context.sampleRate;
  // Keep both manual stops ahead of playBufferSlice's final fade.
  const duration = Math.max(body.dur, tail.dur + (tail.at ?? 0), (action?.at(-1)?.[0] ?? 0) / .71, .13);
  const source = context.createBuffer(1, Math.ceil(rate * duration), rate);
  const pcm = source.getChannelData(0);
  const onset = .002;
  for (const layer of [crack, tail]) {
    const start = Math.round(((layer.at ?? 0) + onset) * rate);
    const count = Math.min(pcm.length - start, Math.round(layer.dur * rate));
    let low = 0, band = 0;
    for (let i = 0; i < count; i++) {
      const u = i / count;
      const freq = layer.freq + (layer.to - layer.freq) * u;
      const f = Math.min(.45, 2 * Math.PI * freq / rate);
      const noise = Math.random() * 2 - 1;
      low += f * band;
      const high = noise - low - band / layer.q;
      band += f * high;
      const color = layer.type === 'highpass' ? high * .55 + band : layer.type === 'lowpass' ? low : band;
      pcm[start + i] += color * layer.gain * (1 - u) ** 2;
    }
  }
  // Let the room carry the long tail rather than sustaining a pitched bass note.
  const bodyTime = Math.min(.15, body.dur);
  let phase = 0;
  const start = Math.round(onset * rate);
  for (let i = start; i < pcm.length; i++) {
    const u = (i - start) / (rate * bodyTime);
    if (u >= 1) break;
    phase += 2 * Math.PI * (body.to + (body.from - body.to) * (1 - u) ** 3) / rate;
    const fundamental = Math.sin(phase);
    const overtone = body.wave === 'triangle' ? -.11 * Math.sin(phase * 3)
      : body.wave === 'sawtooth' ? .24 * Math.sin(phase * 2) : 0;
    pcm[i] += (fundamental + overtone) * body.gain * .78 * (1 - u) ** 3;
  }
  for (const delay of [.013, .031, .057]) {
    const gap = Math.round(delay * rate);
    for (let i = pcm.length - 1; i >= gap; i--) pcm[i] += pcm[i - gap] * tail.reflect * .52;
  }
  return prepareGunshot(context, source, {
    weapon, start: 0, duration, onset, gain: suppressed ? .54 : .76,
    punchHz: body.from * 1.2, crack: crack.gain * .28,
    bolt: action?.[0]?.[0] ?? crack.dur * .55, decay: Math.max(.06, body.dur * .72),
  });
}

/** Procedural + sampled tactical Web Audio sound stage with dynamics, courtyard reflections, and weapon/utility signatures. */
export class FpsBroadcastAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private musicBus?: GainNode;
  private dryBus?: GainNode;
  private dryPresenceFilter?: BiquadFilterNode;
  private wetBus?: GainNode;
  private noise?: AudioBuffer;
  private pinkNoise?: AudioBuffer;
  private footstepsBuffer?: AudioBuffer;
  private footstepSlices: FootstepSlice[] = [];
  private footstepSliceIndex = 0;
  private recentSliceIndices: number[] = [];
  private lastFootstepAt = -1;
  private explosionBuffer?: AudioBuffer;
  private gunshotSamples = new Map<LiveWeapon, ReturnType<typeof prepareGunshot>>();
  private sampleLoadStarted = false;
  private enabled = true;
  private activeVoices = 0;
  private footstepParity = 0;
  private mapProfile?: LiveMapAudioProfile;
  private acousticMap?: AcousticMapQuery;
  private wetFilter?: BiquadFilterNode;
  private wetConvolver?: ConvolverNode;

  setAcousticMap(map?: AcousticMapQuery): void {
    this.acousticMap = map;
  }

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
    if (!enabled) this.stopMusic();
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

  playControl(action: 'select' | 'pause' | 'resume'): void {
    if (!this.enabled) return;
    this.activate();
    const context = this.context;
    if (!context || context.state === 'closed') return;
    const at = context.currentTime;
    const pitch = action === 'pause' ? 560 : action === 'resume' ? 840 : 710;
    this.playTone(context, 'sine', at, .055, pitch, pitch * .91, .052, 0, 0);
    this.playTone(context, 'triangle', at + .009, .027, pitch * 2, pitch, .017, 0, 0);
  }

  stopMusic(): void {
    if (!this.musicBus || !this.context) return;
    this.musicBus.gain.setTargetAtTime(0, this.context.currentTime, .012);
    this.musicBus = undefined;
  }

  /** A short original D-minor phrase on the dry bus. No looping or live-round bed. */
  playMusic(ending: 'round' | 'match'): void {
    this.stopMusic();
    const context = this.context;
    if (!this.enabled || !context || context.state !== 'running' || !this.dryBus) return;
    const bus = context.createGain();
    bus.connect(this.dryBus);
    this.musicBus = bus;
    const note = (beat: number, semitones: number, length: number, level: number, bass = false) => {
      const start = context.currentTime + beat * .165;
      const voice = context.createOscillator(), envelope = context.createGain();
      voice.type = bass ? 'sine' : 'triangle';
      voice.frequency.value = 146.83 * 2 ** (semitones / 12);
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.linearRampToValueAtTime(level, start + (bass ? .035 : .008));
      envelope.gain.exponentialRampToValueAtTime(.0001, start + length);
      voice.connect(envelope).connect(bus);
      voice.start(start);
      voice.stop(start + length + .01);
    };
    note(0, -12, 1.1, .075, true);
    note(0, 7, .52, .042);
    note(1, 12, .64, .038);
    note(3, 15, .78, .041);
    note(4, 7, .75, .026);
    note(4, 12, 1.02, .04);
    if (ending === 'match') {
      note(6, -5, 1.2, .065, true);
      note(6, 17, .65, .044);
      note(7, 19, .72, .035);
      note(9, -12, 1.65, .076, true);
      for (const interval of [12, 15, 19, 24]) note(9, interval, 1.6, .026);
    }
  }

  dispose(): void {
    this.stopMusic();
    const context = this.context;
    this.context = undefined;
    this.master = undefined;
    this.dryBus = undefined;
    this.dryPresenceFilter = undefined;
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
    const maxRangeForCue = cue.kind === 'footstep'
      ? (cue.stance === 'crouch' ? 5.5 : cue.stance === 'run' ? 21 : 9.8)
      : cue.kind === 'jump' ? 21
      : cue.kind === 'bombTick' ? 24
      : cue.kind === 'impact' ? 26
      : cue.kind === 'wallImpact' ? 24
      : cue.kind === 'handling' ? (cue.phase === 'draw' ? 8 : 17)
      : cue.kind === 'reload' ? 17
      : cue.kind === 'nearMiss' ? 17
      : cue.kind === 'pickup' ? 9
      : cue.kind === 'grenadeBounce' ? 22
      : cue.kind === 'grenadeThrow' ? 18
      : cue.kind === 'bombPlant' ? 32
      : cue.kind === 'bombDefuse' ? 34
      : 76;
    const refDistForCue = cue.kind === 'footstep'
      ? (cue.stance === 'crouch' ? 2.6 : cue.stance === 'run' ? 6.8 : 4.2)
      : cue.kind === 'jump' ? 7.5
      : cue.kind === 'heExplode' || cue.kind === 'flashPop' ? 18
      : cue.kind === 'gunshot' ? 16
      : 11;
    const cuePos = {
      x: cue.x,
      z: cue.z,
      y: 'y' in cue ? cue.y : undefined,
      level: 'level' in cue ? cue.level : undefined,
    };
    const spatial = cue.kind === 'bombExplode'
      ? { ...this.spatial(cuePos, listener, 145, 36), gain: clamp(1 - Math.hypot(cue.x - listener.x, cue.z - listener.z) / 145, .32, 1) }
      : cue.kind === 'impact' ? this.impactSpatial(cue, listener)
      : this.spatial(cuePos, listener, maxRangeForCue, refDistForCue);
    if (spatial.range > (cue.kind === 'bombExplode' ? 145 : maxRangeForCue)) return;
    if (spatial.gain < .004) return;
    switch (cue.kind) {
      case 'gunshot': this.playGunshot(context, cue.weapon, spatial); break;
      case 'reload': this.playHandling(context, spatial, cue.weapon ?? 'rifle', 'release'); break;
      case 'handling': this.playHandling(context, spatial, cue.weapon, cue.phase); break;
      case 'wallImpact': this.playWallImpact(context, spatial, cue.surface); break;
      case 'footstep': this.playFootstep(context, cue.stance, spatial, cue.surface ?? this.mapProfile?.defaultSurface); break;
      case 'jump': this.playJump(context, cue.phase, spatial, cue.surface ?? this.mapProfile?.defaultSurface); break;
      case 'bombTick': this.playBombTick(context, cue.urgency, spatial.gain, spatial.pan); break;
      case 'impact': this.playImpact(context, cue.region, cue.lethal, spatial.gain, spatial.pan); break;
      case 'nearMiss': this.playNearMiss(context, spatial); break;
      case 'pickup': this.playPickup(context, spatial, cue.item); break;
      case 'grenadeBounce': this.playCanister(context, spatial, cue.grenade, cue.strength); break;
      case 'grenadeThrow': this.playGrenadeThrow(context, spatial, cue.grenade, cue.throwStyle); break;
      case 'smokeBloom': this.playSmokeBloom(context, spatial); break;
      case 'flashPop': this.playFlashPop(context, spatial, listener); break;
      case 'heExplode': this.playHeExplode(context, spatial); break;
      case 'fireIgnite': this.playFireIgnite(context, spatial); break;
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
    const dryPresenceFilter = context.createBiquadFilter();
    dryPresenceFilter.type = 'lowpass';
    dryPresenceFilter.frequency.value = 18000;
    dryPresenceFilter.Q.value = .65;
    dryBus.connect(dryPresenceFilter);
    dryPresenceFilter.connect(shaper);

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
    this.dryPresenceFilter = dryPresenceFilter;
    this.wetBus = wetBus;
    this.wetFilter = wetFilter;
    this.wetConvolver = convolver;
    this.noise = noise;
    this.pinkNoise = pinkNoise;
    void this.loadAudioSamples(context);
    return context;
  }

  private async prepareSynthesizedShots(context: AudioContext): Promise<void> {
    for (const weapon of Object.keys(GUNSHOT_SIGNATURES) as LiveWeapon[]) {
      if (GUNSHOT_SAMPLES.some(sample => sample.weapon === weapon)) continue;
      // Yield between weapons. The live synthesis path stays audible during startup.
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      if (this.context !== context) return;
      this.gunshotSamples.set(weapon, renderGunshot(context, weapon));
    }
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
      this.prepareSynthesizedShots(context),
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
        this.gunshotSamples.set(sample.weapon, prepareGunshot(context, recording, sample));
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
  private impactSpatial(cue: Extract<FpsAudioCue, { kind: 'impact' }>, listener: FpsAudioListener): AcousticProximity {
    const spatial = this.spatial({ x: cue.x, z: cue.z }, listener, 26, 10);
    if (cue.region !== 'head' || listener.id === undefined) return spatial;
    if (listener.id === cue.victimId) return { ...spatial, gain: 1, pan: 0, range: 0, lowpassHz: 16500, occludedWalls: 0 };
    if (listener.id === cue.shooterId) return { ...spatial, gain: 1, pan: spatial.pan, range: 0, lowpassHz: 16500, occludedWalls: 0 };
    return spatial;
  }

  private spatial(
    cuePos: { x: number; y?: number; z: number; level?: FpsTerrainLevel },
    listener: FpsAudioListener,
    maxRange = 76,
    refDistance = 12,
  ): AcousticProximity {
    return computeAcousticProximity(cuePos, listener, this.acousticMap, maxRange, refDistance);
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

  private playGunshot(context: AudioContext, weapon: LiveWeapon, spatial: AcousticProximity): void {
    const now = context.currentTime;
    const { gain: distanceGain, pan, range, lowpassHz, wetBoost, occludedWalls } = spatial;
    const distanceMute = clamp(lowpassHz / 16000, .28, 1);
    const sample = this.gunshotSamples.get(weapon);
    if (sample) {
      const cutoff = clamp(lowpassHz, occludedWalls > 0 ? 780 : 2800, 16500);
      const variant = sample.close[sample.next];
      sample.next = (sample.next + 1) % sample.close.length;
      const close = range < 24 && occludedWalls === 0;
      this.playBufferSlice(context, close ? variant.buffer : sample.distant, now, 0, sample.duration, pan,
        sample.gain * distanceGain, variant.pitch, 'lowpass', cutoff, clamp(.11 + wetBoost * .85, .1, .58), 55, .001);
      return;
    }
    const sig = GUNSHOT_SIGNATURES[weapon], muffle = sig.suppressed && occludedWalls === 0 ? 1 : distanceMute;
    const layer = (n: ReportNoise) => this.playNoiseBurst(context, now + (n.at ?? 0), n.dur, pan, n.gain * distanceGain, n.type, n.freq * muffle, n.to * Math.max(.55, muffle), n.q, n.warm, clamp(n.reflect + wetBoost * .7, 0, .82));
    layer(sig.crack);
    this.playTone(context, sig.body.wave, now, sig.body.dur, sig.body.from, sig.body.to, sig.body.gain * distanceGain, pan, clamp(sig.body.reflect + wetBoost * .4, 0, .65));
    layer(sig.tail);
    // The bolt, pump or slide is only heard close by and unoccluded.
    if (sig.action && range < 24 && occludedWalls === 0) for (const [delay, freq] of sig.action) this.playNoiseBurst(context, now + delay, .05, pan, .11 * distanceGain, 'bandpass', freq, freq * 1.25, 2.2, false, .08);
  }

  private synthesizeBootImpact(
    context: AudioContext,
    at: number,
    level: number,
    pan: number,
    pitch: number,
    soleDelay: number,
    gritGain: number,
    brightness = 1,
    reflectWeight = .05,
  ): void {
    // 1. Damped boot heel weight: ultra-short sub pulse (<20ms) + pink-noise body (passes through walls cleanly)
    this.playTone(context, 'triangle', at, .018, 108 * pitch, 44, level * .30, pan, reflectWeight * .6);
    this.playNoiseBurst(context, at, .028, pan, level * .88, 'lowpass', Math.max(120, 250 * pitch * Math.max(.6, brightness)), 72, 1.15, true, reflectWeight);
    // 2. Crisp heel strike on stone/masonry (softened naturally with distance and wall occlusion)
    if (brightness > .22) {
      this.playNoiseBurst(context, at, .011, pan, level * .62 * brightness, 'bandpass', Math.max(420, 2100 * pitch * brightness), Math.max(300, 1150 * brightness), 2.0, false, reflectWeight * 1.1);
      // 3. Forefoot sole roll + stone/sand grit scuff
      this.playNoiseBurst(context, at + soleDelay, .024, pan, level * .52 * brightness, 'bandpass', Math.max(380, 1280 * pitch * brightness), Math.max(260, 780 * brightness), 1.6, false, reflectWeight);
      this.playNoiseBurst(context, at + soleDelay + .004, .032, pan, level * gritGain * brightness * brightness, 'bandpass', Math.max(600, 3050 * pitch * brightness), Math.max(420, 1850 * brightness), 1.85, false, reflectWeight * .8);
    }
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

  private playFootstep(context: AudioContext, stance: 'walk' | 'run' | 'crouch', spatial: AcousticProximity, surface?: LiveSurfaceAcoustic): void {
    const now = context.currentTime;
    const run = stance === 'run', crouch = stance === 'crouch';
    const { gain: stepGain, pan, range, lowpassHz, wetBoost, occludedWalls } = spatial;
    if (stepGain < .004) return;
    const crowdScale = this.lastFootstepAt >= 0 && now - this.lastFootstepAt < .042 ? .52 : 1;
    this.lastFootstepAt = now;
    this.footstepParity ^= 1;
    const acoustic = surfaceAudioCharacteristics(surface ?? this.mapProfile?.defaultSurface ?? 'stone');
    const parityPitch = (this.footstepParity ? 1.035 : .965) * acoustic.heelPitch;
    const microPan = clamp(pan + (this.footstepParity ? .035 : -.035) * stepGain, -1, 1);
    const soleDelay = crouch ? .044 : run ? .026 : .034;
    const gritGain = (crouch ? .20 : run ? .34 : .24) * acoustic.grit;
    const maxRange = crouch ? 5.5 : run ? 21 : 9.8;
    const distSoft = clamp(1 - (range / maxRange) * .68, .28, 1);
    const brightness = clamp((lowpassHz / 12000) * distSoft, .18, 1);
    const stepReflect = clamp(.05 + wetBoost * .48, .04, .28);
    if (run && range < 6.5 && occludedWalls === 0) {
      const rustle = clamp(1 - range / 6.5, 0, 1) * .028 * crowdScale;
      this.playNoiseBurst(context, now + .012, .055, microPan, rustle, 'bandpass', 1950, 1250, 1.4, true, .02);
    }

    if (acoustic.splash) {
      const splashLevel = (crouch ? .06 : run ? .23 : .11) * stepGain * crowdScale;
      this.playNoiseBurst(context, now, run ? .11 : .08, microPan, splashLevel, 'bandpass', Math.min(lowpassHz, crouch ? 1250 : 1850) * distSoft, crouch ? 620 : 880, .85, true, stepReflect + .08);
      if (occludedWalls === 0) this.playNoiseBurst(context, now + .018, run ? .14 : .09, microPan, splashLevel * .52 * brightness, 'highpass', 2200 * distSoft, 1350, .75, false, stepReflect + .06);
      this.playTone(context, 'sine', now + .006, .055, 360 * parityPitch, 145 * parityPitch, splashLevel * .28, microPan, .08);
      this.playTone(context, 'triangle', now, .025, 115, 48, splashLevel * .26, microPan, .04);
      return;
    }

    if (acoustic.metalPing) {
      const metalLevel = (crouch ? .045 : run ? .17 : .085) * stepGain * crowdScale;
      this.synthesizeBootImpact(context, now, metalLevel * .82, microPan, parityPitch, soleDelay, gritGain, brightness, stepReflect);
      this.playTone(context, 'triangle', now, .055, 680 * parityPitch, 610 * parityPitch, metalLevel * .24 * brightness, microPan, stepReflect + .10);
      if (occludedWalls === 0) this.playTone(context, 'sine', now + .004, .048, 1420 * parityPitch, 1340 * parityPitch, metalLevel * .11 * brightness, microPan, stepReflect + .08);
      return;
    }

    if (acoustic.surface === 'grass') {
      const grassLevel = (crouch ? .04 : run ? .15 : .075) * stepGain * crowdScale;
      this.playNoiseBurst(context, now, crouch ? .045 : .065, microPan, grassLevel * .95, 'bandpass', Math.min(lowpassHz, acoustic.filterHz * parityPitch * distSoft), 920, .85, true, .04);
      if (occludedWalls === 0) this.playNoiseBurst(context, now + soleDelay * .7, .05, microPan, grassLevel * .45 * brightness, 'highpass', 2450 * parityPitch * distSoft, 1650, .8, false, .03);
      this.playTone(context, 'triangle', now, .022, 82, 38, grassLevel * .34, microPan, .02);
      return;
    }

    if (acoustic.surface === 'wood') {
      const woodLevel = (crouch ? .045 : run ? .16 : .08) * stepGain * crowdScale;
      this.synthesizeBootImpact(context, now, woodLevel * .78, microPan, parityPitch, soleDelay, gritGain, brightness, stepReflect);
      this.playTone(context, 'triangle', now + .002, .052, 205 * parityPitch, 118 * parityPitch, woodLevel * .44, microPan, stepReflect + .06);
      return;
    }

    if (this.footstepsBuffer && this.footstepSlices.length > 0) {
      const idx = this.pickFootstepSliceIndex(stance);
      const slice = this.footstepSlices[idx];
      const sampleLevel = (crouch ? .068 : run ? .25 : .115) * stepGain * crowdScale;
      const baseCut = Math.min(acoustic.filterHz, crouch ? 1650 : run ? 4200 : 2850) * distSoft;
      const filterFreq = clamp(Math.min(baseCut, lowpassHz), 420, 4400);
      const rate = parityPitch * (run ? 1.04 : crouch ? .92 : .985);
      this.playBufferSlice(context, this.footstepsBuffer, now, slice.start, slice.duration, microPan, sampleLevel, rate, 'lowpass', filterFreq, stepReflect, occludedWalls > 0 ? 55 : 90);
      const heelLevel = (crouch ? .024 : run ? .066 : .034) * stepGain * crowdScale;
      this.synthesizeBootImpact(context, now, heelLevel, microPan, parityPitch, soleDelay, gritGain, brightness, stepReflect);
      return;
    }
    const level = (crouch ? .05 : run ? .17 : .08) * stepGain * crowdScale;
    this.synthesizeBootImpact(context, now, level, microPan, parityPitch, soleDelay, gritGain, brightness, stepReflect);
    this.playNoiseBurst(context, now + .008, crouch ? .04 : .05, microPan, level * (run ? .18 : .14), 'bandpass', Math.min(lowpassHz, 580 * parityPitch), 360, 1.15, true, .03);
  }

  private playHandling(context: AudioContext, spatial: AcousticProximity, weapon: LiveWeapon,
    phase: 'draw' | 'release' | 'feed' | 'seat' | 'rack'): void {
    const { gain, pan, lowpassHz, wetBoost } = spatial;
    const { body, crack } = GUNSHOT_SIGNATURES[weapon];
    const hi = clamp(lowpassHz / 12000, .22, 1);
    const wet = clamp(.05 + wetBoost * .4, .05, .24);
    const now = context.currentTime;
    const slide = phase === 'rack', cloth = phase === 'draw' || (phase === 'release' && weapon === 'nova');
    const thud = phase === 'seat' || phase === 'feed';
    const pitch = (body.from * 9 + crack.freq * .55) * hi;
    const volume = gain * (cloth ? .065 : thud ? .17 : .12);
    this.playNoiseBurst(context, now, slide ? .074 : cloth ? .065 : .032, pan, volume * hi, 'bandpass',
      pitch * (cloth ? .65 : 1.5), pitch * (slide ? 1.9 : .55), 1.7, cloth, wet);
    this.playTone(context, 'triangle', now + (slide ? .052 : .008), thud ? .06 : .032,
      body.from * (thud ? 2 : 4), body.from * .9, volume * (cloth ? .22 : .5), pan, wet);
    if (slide) this.playNoiseBurst(context, now + .053, .023, pan, volume * hi, 'bandpass', pitch * 1.7, pitch, 2.3, false, wet);
  }

  private playWallImpact(context: AudioContext, spatial: AcousticProximity, surface: LiveSurfaceAcoustic): void {
    const { gain, pan, wetBoost, lowpassHz } = spatial;
    const acoustic = surfaceAudioCharacteristics(surface);
    const edge = Math.min(lowpassHz, acoustic.filterHz);
    const level = gain * clamp(lowpassHz / 9000, .2, 1);
    const wet = .09 + wetBoost * .4;
    this.playNoiseBurst(context, context.currentTime, acoustic.metalPing ? .035 : .07, pan, level * .2,
      'bandpass', edge, edge * .34, acoustic.grit, !acoustic.metalPing, wet);
    if (acoustic.resonanceHz) {
      this.playTone(context, 'triangle', context.currentTime, .065, acoustic.resonanceHz * 1.45,
        acoustic.resonanceHz, level * .075, pan, wet);
    } else {
      this.playNoiseBurst(context, context.currentTime + .016, .09, pan, level * .07 * acoustic.grit,
        'bandpass', edge * .43, edge * .16, .8, true, wet);
    }
  }

  private playJump(context: AudioContext, phase: 'takeoff' | 'landing', spatial: AcousticProximity, surface?: LiveSurfaceAcoustic): void {
    const now = context.currentTime, landing = phase === 'landing';
    const { gain: distanceGain, pan, lowpassHz, wetBoost, occludedWalls } = spatial;
    const brightness = clamp(lowpassHz / 12000, .22, 1);
    const ref = clamp(.08 + wetBoost * .5, .08, .32);
    const acoustic = surfaceAudioCharacteristics(surface ?? this.mapProfile?.defaultSurface ?? 'stone');
    if (landing) {
      if (acoustic.splash) {
        const splashHeavy = .28 * distanceGain;
        this.playNoiseBurst(context, now, .16, pan, splashHeavy, 'bandpass', Math.min(lowpassHz, 1650), 680, .8, true, ref + .1);
        if (occludedWalls === 0) this.playNoiseBurst(context, now + .02, .2, pan, splashHeavy * .65 * brightness, 'highpass', 2300 * brightness, 1250, .7, false, ref + .08);
        this.playTone(context, 'sine', now + .008, .085, 340, 120, splashHeavy * .32, pan, ref);
        return;
      }
      if (acoustic.metalPing) {
        const heavy = .22 * distanceGain;
        this.synthesizeBootImpact(context, now, heavy * .88, pan, 1.08, .022, .38, brightness, ref);
        this.playTone(context, 'triangle', now, .085, 680, 590, heavy * .36 * brightness, pan, ref + .12);
        if (occludedWalls === 0) this.playTone(context, 'sine', now + .008, .065, 1380, 1290, heavy * .18 * brightness, pan, ref + .08);
        return;
      }
      if (acoustic.surface === 'grass') {
        const heavy = .2 * distanceGain;
        this.playNoiseBurst(context, now, .095, pan, heavy * .95, 'bandpass', Math.min(lowpassHz, 1600), 780, .85, true, .06);
        this.playTone(context, 'triangle', now, .035, 88, 36, heavy * .42, pan, .04);
        return;
      }
      if (this.footstepsBuffer && this.footstepSlices.length > 0 && acoustic.surface !== 'wood') {
        const idx = this.pickFootstepSliceIndex('run');
        const slice = this.footstepSlices[idx];
        this.playBufferSlice(context, this.footstepsBuffer, now, slice.start, Math.min(.22, slice.duration), pan, .28 * distanceGain, .88 * acoustic.heelPitch, 'lowpass', clamp(Math.min(3600, acoustic.filterHz, lowpassHz), 450, 3600), ref, occludedWalls > 0 ? 55 : 90);
        this.playNoiseBurst(context, now + .012, .085, pan, .075 * distanceGain, 'bandpass', Math.min(lowpassHz, 640), 340, 1.1, true, ref * .6);
        return;
      }
      const heavy = .22 * distanceGain;
      this.synthesizeBootImpact(context, now, heavy, pan, .92 * acoustic.heelPitch, .022, .42 * acoustic.grit, brightness, ref);
      this.synthesizeBootImpact(context, now + .026, heavy * .82, pan, 1.03 * acoustic.heelPitch, .022, .38 * acoustic.grit, brightness, ref);
      if (acoustic.surface === 'wood') this.playTone(context, 'triangle', now, .075, 195, 108, heavy * .44, pan, ref + .06);
      this.playNoiseBurst(context, now + .01, .085, pan, .085 * distanceGain, 'bandpass', Math.min(lowpassHz, 640), 340, 1.1, true, ref * .6);
    } else {
      if (acoustic.splash) {
        this.playNoiseBurst(context, now, .09, pan, .14 * distanceGain, 'bandpass', Math.min(lowpassHz, 1900), 920, .85, true, ref);
      } else {
        this.playNoiseBurst(context, now, .048, pan, .11 * distanceGain * brightness, 'bandpass', Math.min(lowpassHz, 1750 * acoustic.heelPitch), 780, 1.35, false, ref * .6);
      }
      this.playNoiseBurst(context, now + .006, .065, pan, .08 * distanceGain, 'lowpass', Math.min(lowpassHz, 520), 220, .9, true, ref * .5);
    }
  }

  private playBombTick(context: AudioContext, urgency: 'normal' | 'urgent' | 'final', distanceGain: number, pan: number): void {
    const now = context.currentTime;
    this.playNoiseBurst(context, now, .016, pan, .035 * distanceGain, 'bandpass', 1850, 760, 1.6, false, .04);
    const tone = urgency === 'final' ? 1620 : urgency === 'urgent' ? 1280 : 980;
    const gain = (urgency === 'final' ? .21 : urgency === 'urgent' ? .16 : .12) * distanceGain;
    const pairs: readonly [number, number][] = urgency === 'final' ? [[0, tone], [.055, tone * 1.12]] : [[0, tone], [.068, tone * .84]];
    for (const [offset, freq] of pairs) {
      this.playTone(context, 'triangle', now + offset, .042, freq, freq, gain * .64, pan, .14);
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

  private playNearMiss(context: AudioContext, spatial: AcousticProximity): void {
    const { gain, pan, lowpassHz } = spatial;
    const now = context.currentTime;
    this.playNoiseBurst(context, now, .024, pan, .18 * gain, 'bandpass', Math.min(4800, lowpassHz), 1800, 1, false, .06);
    this.playNoiseBurst(context, now + .008, .084, pan, .13 * gain, 'bandpass', Math.min(2200, lowpassHz), 460, 1.2, true, .11);
  }

  private playPickup(context: AudioContext, spatial: AcousticProximity, item: 'weapon' | 'kit' | 'utility'): void {
    const { gain, pan, lowpassHz } = spatial;
    const now = context.currentTime;
    const latch = Math.min(lowpassHz, item === 'weapon' ? 1250 : item === 'kit' ? 2750 : 1910);
    this.playNoiseBurst(context, now, .078, pan, gain * .085, 'bandpass', 630, 330, .85, true, .04);
    this.playNoiseBurst(context, now + .024, .032, pan, gain * .125, 'bandpass', latch, latch * .66, 2, false, .08);
    this.playTone(context, 'triangle', now + .024, .047, latch * .42, latch * .23, gain * .036, pan, .06);
  }

  private playCanister(context: AudioContext, spatial: AcousticProximity, grenade: LiveGrenadeKind, strength: number): void {
    const { gain, pan, lowpassHz, wetBoost } = spatial;
    const now = context.currentTime;
    const level = gain * clamp(strength, 0, 1);
    const ring = Math.min(lowpassHz, grenade === 'flash' ? 2120 : grenade === 'smoke' ? 1380 : grenade === 'he' ? 940 : 2580);
    const wet = clamp(.12 + wetBoost, .1, .42);
    this.playNoiseBurst(context, now, .033, pan, level * .21, 'bandpass', ring * 1.4, ring * .6, 1.8, false, wet);
    this.playTone(context, 'sine', now, .118, ring, ring * .97, level * .064, pan, wet);
    this.playTone(context, 'triangle', now, .066, ring * .31, ring * .16, level * .08, pan, wet);
  }

  private playGrenadeThrow(context: AudioContext, spatial: AcousticProximity, grenade: LiveGrenadeKind, throwStyle?: LiveThrowStyle): void {
    const now = context.currentTime;
    const { gain: distanceGain, pan, lowpassHz } = spatial;
    const hi = clamp(lowpassHz / 12000, .28, 1);
    const underhand = throwStyle === 'underhand';
    const armScale = underhand ? .65 : 1;
    // Spoon release, or the short cloth flare of a lit bottle.
    if (grenade === 'incendiary') {
      this.playNoiseBurst(context, now, .15, pan, .14 * distanceGain, 'bandpass', 620 * hi, 1540 * hi, .75, true, .07);
    } else {
      this.playCanister(context, spatial, grenade, .32 * armScale);
    }
    this.playNoiseBurst(context, now, .018, pan, .075 * armScale * distanceGain * hi, 'bandpass', 3200 * hi, 1900 * hi, 2.4, false, .04);
    this.playNoiseBurst(context, now + .01, underhand ? .06 : .09, pan, .11 * armScale * distanceGain, 'bandpass', (underhand ? 520 : 780) * hi, (underhand ? 1050 : 1750) * hi, 1.25, true, .07);
    this.playTone(context, 'triangle', now + .012, .042, underhand ? 185 : 230, underhand ? 240 : 350, .032 * armScale * distanceGain, pan, .04);
  }

  private playSmokeBloom(context: AudioContext, spatial: AcousticProximity): void {
    const now = context.currentTime;
    const { gain: distanceGain, pan, lowpassHz, wetBoost } = spatial;
    const hi = clamp(lowpassHz / 12000, .3, 1);
    this.playTone(context, 'triangle', now, .09, 260, 88, .22 * distanceGain, pan, clamp(.22 + wetBoost * .5, .2, .55));
    this.playNoiseBurst(context, now + .01, 1.05, pan, .38 * distanceGain, 'bandpass', 1650 * hi, 540 * hi, .65, true, clamp(.26 + wetBoost * .6, .24, .65));
    this.playNoiseBurst(context, now + .04, .75, pan, .18 * distanceGain * hi, 'highpass', 2200 * hi, 1100 * hi, .7, false, .18);
  }

  private playFlashPop(context: AudioContext, spatial: AcousticProximity, listener: FpsAudioListener): void {
    const now = context.currentTime;
    const { gain: distanceGain, pan, range, lowpassHz, wetBoost, occludedWalls } = spatial;
    const hi = clamp(lowpassHz / 13500, .25, 1);
    const ref = clamp(.34 + wetBoost * .75, .30, .78);
    // 1. Razor-sharp metallic canister snap + supersonic flashbang BANG transient
    this.playNoiseBurst(context, now, .032, pan, .92 * distanceGain * hi, 'highpass', 2400 * hi, 920 * hi, .85, false, ref * .7);
    this.playNoiseBurst(context, now, .13, pan, .86 * distanceGain, 'bandpass', Math.min(lowpassHz, 1550), 380, .72, false, ref);
    // 2. Tight concussive air-pop pressure chest thump
    this.playTone(context, 'triangle', now, .095, 290, 74, .48 * distanceGain, pan, ref * .65);
    // 3. Courtyard/stone slapback crack tail
    this.playNoiseBurst(context, now + .035, .28, pan, .34 * distanceGain, 'bandpass', Math.min(lowpassHz, 1150), 320, .8, true, clamp(ref + .18, .4, .85));
    // 4. CS2-style blinded ear-ringing + brief high-cut audio ducking when directly flashed
    const blindLevel = clamp((listener.blinded ?? 0) / 2.2, 0, 1);
    const closeDirect = occludedWalls === 0 && range < 22;
    if (closeDirect && (blindLevel > .18 || range < 13)) {
      const ringStrength = Math.max(blindLevel, clamp(1 - range / 13, 0, 1) * .55);
      const ringDur = .75 + ringStrength * 1.45;
      this.playTone(context, 'sine', now + .018, ringDur, 3420, 3180, .062 * ringStrength * Math.max(.45, distanceGain), pan * .35, .04);
      this.playTone(context, 'sine', now + .022, ringDur * .72, 6840, 6400, .016 * ringStrength * Math.max(.45, distanceGain), pan * .2, .02);
      if (this.dryPresenceFilter && blindLevel > .25) {
        const freq = this.dryPresenceFilter.frequency;
        freq.cancelScheduledValues(now);
        freq.setValueAtTime(18000, now);
        freq.exponentialRampToValueAtTime(clamp(1600 - blindLevel * 850, 650, 1800), now + .04);
        freq.exponentialRampToValueAtTime(18000, now + Math.min(2.2, .7 + blindLevel * 1.3));
      }
    }
  }

  private playHeExplode(context: AudioContext, spatial: AcousticProximity): void {
    const now = context.currentTime;
    const { gain: distanceGain, pan, range, lowpassHz, wetBoost, occludedWalls } = spatial;
    const hi = clamp(lowpassHz / 13500, .26, 1);
    const ref = clamp(.38 + wetBoost * .85, .36, .88);
    // 1. Sharp metallic HE casing crack + blast front
    this.playNoiseBurst(context, now, .065, pan, .95 * distanceGain * hi, 'bandpass', Math.min(lowpassHz, 2600), 620, .82, false, ref);
    // 2. Visceral sub-bass pressure thump (penetrates masonry walls realistically)
    const bassGain = distanceGain * (occludedWalls > 0 ? 1.25 : 1);
    this.playTone(context, 'triangle', now, .19, 148, 34, .76 * bassGain, pan, ref * .65);
    this.playTone(context, 'sine', now + .006, .34, 72, 24, .54 * bassGain, pan, ref * .55);
    // 3. Explosive blast roar + expanding shock pressure
    this.playNoiseBurst(context, now + .005, .34, pan, .78 * distanceGain, 'lowpass', Math.min(lowpassHz, 1450), 210, .68, true, ref);
    // 4. Staggered stone/dirt shrapnel & debris clatter (close/mid unoccluded)
    if (range < 26 && occludedWalls <= 1) {
      const debrisScale = clamp(1 - range / 26, 0, 1) * (occludedWalls === 0 ? 1 : .45);
      const ticks: readonly [number, number, number][] = [[.055, 3400, .28], [.11, 2700, .22], [.17, 3900, .17], [.24, 2150, .15], [.31, 2950, .11]];
      for (const [delay, freq, lvl] of ticks) {
        const dp = clamp(pan + (Math.random() - .5) * .35, -1, 1);
        this.playNoiseBurst(context, now + delay, .038, dp, lvl * debrisScale * distanceGain, 'bandpass', freq * hi, freq * .55 * hi, 1.9, false, .18);
      }
    }
    // 5. Outdoor courtyard low-mid rumble tail (richer wet send at range)
    this.playNoiseBurst(context, now + .09, .34, pan, .24 * distanceGain, 'bandpass', Math.min(lowpassHz, 680), 190, .72, true, clamp(ref + .15, .45, .9));
  }

  private playBombExplode(context: AudioContext, distanceGain: number, pan: number): void {
    const now = context.currentTime;
    // Leave headroom for the recording and keep the leading crack clear of the rumble.
    distanceGain *= this.explosionBuffer ? .64 : .8;
    this.playNoiseBurst(context, now, .085, pan, .95 * distanceGain, 'highpass', 1800, 420, .7, false, .42);
    this.playTone(context, 'triangle', now + .014, 1.65, 72, 22, 1.05 * distanceGain, pan, .62);
    this.playTone(context, 'sine', now + .02, 1.85, 48, 18, .72 * distanceGain, pan, .38);
    this.playNoiseBurst(context, now + .04, 1.8, pan, .8 * distanceGain, 'lowpass', 1250, 140, .62, true, .78);
    this.playNoiseBurst(context, now + .28, 1.45, pan, .46 * distanceGain, 'bandpass', 520, 180, .78, true, .45);
    if (this.explosionBuffer) {
      this.playBufferSlice(context, this.explosionBuffer, now, 0, this.explosionBuffer.duration, pan, 1.35 * distanceGain, .94, undefined, 8000, .65);
    } else {
      this.playNoiseBurst(context, now, 1.45, pan, .85 * distanceGain, 'bandpass', 950, 220, .7, true, .55);
    }
  }

  private playFireIgnite(context: AudioContext, spatial: AcousticProximity): void {
    const now = context.currentTime;
    const { gain: distanceGain, pan, lowpassHz, wetBoost } = spatial;
    const hi = clamp(lowpassHz / 12000, .3, 1);
    const ref = clamp(.20 + wetBoost * .5, .18, .55);
    this.playNoiseBurst(context, now, .06, pan, .22 * distanceGain * hi, 'highpass', 2400 * hi, 1200 * hi, 1.4, false, ref * .8);
    this.playNoiseBurst(context, now + .03, .62, pan, .36 * distanceGain, 'bandpass', Math.min(lowpassHz, 640), 260, .75, true, ref);
    this.playTone(context, 'sine', now + .02, .22, 130, 56, .2 * distanceGain, pan, ref * .7);
  }

  private playBombPlant(context: AudioContext, phase: 'start' | 'complete', distanceGain: number, pan: number): void {
    const now = context.currentTime;
    if (phase === 'start') {
      this.playNoiseBurst(context, now, .085, pan, .19 * distanceGain, 'bandpass', 480, 150, .92, true, .11);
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
      this.playNoiseBurst(context, now, .12, pan, .105 * distanceGain, 'bandpass', 920, 430, 1.8, true, .09);
      this.playTone(context, 'triangle', now, .055, 2240, 1780, .14 * distanceGain, pan, .11);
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
