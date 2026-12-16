import type { FpsPoint } from './fpsSpatialWorld.ts';

export const liveAimAngle=(value:number)=>Math.atan2(Math.sin(value),Math.cos(value));
export const liveAimHeading=(from:FpsPoint,to:FpsPoint)=>Math.atan2(to.x-from.x,to.z-from.z);

export const LIVE_BASE_MOUSE_EDPI = 880;

export interface LiveBotMouseSensitivity {
  /** Effective DPI (DPI * in-game sens), pro CS2 range ~560..1520 (median 880). */
  readonly edpi: number;
  /** Normalized sensitivity factor relative to 880 eDPI (1.0 = neutral). */
  readonly factor: number;
  /** Wide ballistic flick / camera sweep turn speed multiplier (>1 faster high sens, <1 slower low sens). */
  readonly turnScale: number;
  /** Fine micro-correction noise multiplier (<1 steadier low sens, >1 slightly looser high sens). */
  readonly microNoiseScale: number;
  /** Smooth pursuit tracking angular-velocity ceiling multiplier. */
  readonly trackPanScale: number;
}

const clampRange = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Build physical mouse-sensitivity scaling curves from a normalized factor (`edpi / 880`). */
export function mouseSensitivityFromFactor(factor = 1): LiveBotMouseSensitivity {
  const safeFactor = Number.isFinite(factor) && factor > 0 ? clampRange(factor, 0.55, 1.85) : 1;
  const edpi = Math.round(clampRange(safeFactor * LIVE_BASE_MOUSE_EDPI, 480, 1620));
  return {
    edpi,
    factor: safeFactor,
    turnScale: clampRange(Math.pow(safeFactor, 0.50), 0.76, 1.38),
    microNoiseScale: clampRange(Math.pow(safeFactor, 0.28), 0.84, 1.20),
    trackPanScale: clampRange(Math.pow(safeFactor, 0.30), 0.84, 1.20),
  };
}

/** Deterministic per-bot CS2 mouse sensitivity (eDPI) derived from player ID, role preference, and playstyle tendencies. */
export function deriveBotMouseSensitivity(input: {
  id: string;
  role?: string;
  tendencies?: Partial<Record<string, number>>;
  sniping?: number;
  entry?: number;
}): LiveBotMouseSensitivity {
  let h = 2166136261;
  for (let i = 0; i < input.id.length; i++) h = Math.imul(h ^ input.id.charCodeAt(i), 16777619);
  // Sum two deterministic draws for a realistic bell-curved spread around pro median ~880 eDPI.
  const u1 = ((h >>> 0) % 10000) / 10000;
  const h2 = Math.imul(h ^ 0x9e3779b9, 16777619);
  const u2 = ((h2 >>> 0) % 10000) / 10000;
  const bell = (u1 + u2) - 1; // -1..1 centered at 0
  let edpi = LIVE_BASE_MOUSE_EDPI + bell * 290;
  if (input.role === 'sniper') edpi -= 110;
  else if (input.role === 'anchor') edpi -= 55;
  else if (input.role === 'entry') edpi += 115;
  else if (input.role === 'trade' || input.role === 'lurker') edpi += 40;
  if (input.sniping !== undefined && input.entry !== undefined) {
    edpi += ((input.entry - input.sniping) / 100) * 140;
  }
  const t = input.tendencies;
  if (t) {
    const unit = (k: string) => ((t[k] ?? 50) - 50) / 100;
    edpi += (unit('wideSwing') + unit('earlyAggression')) * 115 - (unit('angleIsolation') + unit('triggerPatience')) * 95;
  }
  const clamped = Math.round(clampRange(edpi, 560, 1520));
  return mouseSensitivityFromFactor(clamped / LIVE_BASE_MOUSE_EDPI);
}

/** Look along the route rather than at the next tiny steering correction. */
export function liveRouteLookAhead(from:FpsPoint,path:readonly FpsPoint[],metres=6):FpsPoint|undefined {
  let previous=from,remaining=metres;
  for(const point of path){
    const d=Math.hypot(point.x-previous.x,point.z-previous.z);
    if(d>=remaining&&d>0)return {x:previous.x+(point.x-previous.x)*remaining/d,z:previous.z+(point.z-previous.z)*remaining/d,level:point.level};
    remaining-=d;previous=point;
  }
  return path.length?{...path[path.length-1]}:undefined;
}

/** Maximum yaw angular rate (rad/s) for the bot's mechanics, mouse sensitivity, and pan mode. */
export function liveAimTurnRate(mechanics:number,sensitivityFactor=1,panMode:'combat'|'cruise'='combat'):number {
  const sens=mouseSensitivityFromFactor(sensitivityFactor);
  const maxRate=panMode==='cruise'?3.6+mechanics*2.4:6.2+mechanics*4.6;
  return maxRate*sens.turnScale;
}

/** Finite turns with an eased final correction; scales smoothly with the bot's mouse sensitivity and pan mode. */
export function advanceLiveAimYaw(yaw:number,desired:number,mechanics:number,dt:number,sensitivityFactor=1,panMode:'combat'|'cruise'='combat'):number {
  const error=liveAimAngle(desired-yaw);
  if(Math.abs(error)<.002)return liveAimAngle(desired);
  const sens=mouseSensitivityFromFactor(sensitivityFactor);
  const gain=panMode==='cruise'?10+mechanics*6.5:16+mechanics*10;
  const maxStep=liveAimTurnRate(mechanics,sensitivityFactor,panMode)*dt;
  const eased=error*(1-Math.exp(-gain*sens.turnScale*dt));
  return liveAimAngle(yaw+Math.max(-maxStep,Math.min(maxStep,eased)));
}
