export const FPS_CROSSHAIR_STORAGE_KEY = 'hexatrick:fps-crosshair';
export const FPS_CROSSHAIR_EVENT = 'hexatrick:fps-crosshair-change';

export const FPS_CROSSHAIR_COLORS = [
  { id: 'green', label: 'Green', hex: '#4ade80' },
  { id: 'cyan', label: 'Cyan', hex: '#22d3ee' },
  { id: 'yellow', label: 'Yellow', hex: '#facc15' },
  { id: 'white', label: 'White', hex: '#f8fafc' },
  { id: 'red', label: 'Red', hex: '#f87171' },
] as const;

export interface FpsCrosshairSettings {
  followRecoil: boolean;
  dynamic: boolean;
  color: string;
  length: number;
  thickness: number;
  gap: number;
  centerDot: boolean;
  outline: boolean;
  opacity: number;
}

export const DEFAULT_FPS_CROSSHAIR_SETTINGS: FpsCrosshairSettings = {
  followRecoil: false,
  dynamic: false,
  color: '#4ade80',
  length: 5,
  thickness: 2,
  gap: 3.5,
  centerDot: false,
  outline: true,
  opacity: 1,
};

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));
const num = (value: unknown, fallback: number, min: number, max: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, max) : fallback;

export function normalizeFpsCrosshairSettings(raw: unknown): FpsCrosshairSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<FpsCrosshairSettings>;
  const color = typeof input.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.color)
    ? input.color
    : DEFAULT_FPS_CROSSHAIR_SETTINGS.color;
  return {
    followRecoil: typeof input.followRecoil === 'boolean' ? input.followRecoil : DEFAULT_FPS_CROSSHAIR_SETTINGS.followRecoil,
    dynamic: typeof input.dynamic === 'boolean' ? input.dynamic : DEFAULT_FPS_CROSSHAIR_SETTINGS.dynamic,
    color,
    length: num(input.length, DEFAULT_FPS_CROSSHAIR_SETTINGS.length, 2, 14),
    thickness: num(input.thickness, DEFAULT_FPS_CROSSHAIR_SETTINGS.thickness, 1, 5),
    gap: num(input.gap, DEFAULT_FPS_CROSSHAIR_SETTINGS.gap, 0, 10),
    centerDot: typeof input.centerDot === 'boolean' ? input.centerDot : DEFAULT_FPS_CROSSHAIR_SETTINGS.centerDot,
    outline: typeof input.outline === 'boolean' ? input.outline : DEFAULT_FPS_CROSSHAIR_SETTINGS.outline,
    opacity: num(input.opacity, DEFAULT_FPS_CROSSHAIR_SETTINGS.opacity, 0.25, 1),
  };
}

export function loadFpsCrosshairSettings(storage?: Pick<Storage, 'getItem'> | null): FpsCrosshairSettings {
  try {
    const store = storage === undefined ? (typeof window !== 'undefined' ? window.localStorage : null) : storage;
    const raw = store?.getItem(FPS_CROSSHAIR_STORAGE_KEY);
    if (!raw) return DEFAULT_FPS_CROSSHAIR_SETTINGS;
    return normalizeFpsCrosshairSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_FPS_CROSSHAIR_SETTINGS;
  }
}

export function saveFpsCrosshairSettings(
  next: FpsCrosshairSettings,
  storage?: Pick<Storage, 'setItem'> | null,
): FpsCrosshairSettings {
  const normalized = normalizeFpsCrosshairSettings(next);
  try {
    const store = storage === undefined ? (typeof window !== 'undefined' ? window.localStorage : null) : storage;
    store?.setItem(FPS_CROSSHAIR_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    /* Optional storage. */
  }
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent<FpsCrosshairSettings>(FPS_CROSSHAIR_EVENT, { detail: normalized }));
    } catch {
      /* Event dispatch unavailable outside DOM. */
    }
  }
  return normalized;
}

export function subscribeFpsCrosshairSettings(listener: (next: FpsCrosshairSettings) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onChange = (event: Event) => {
    const detail = (event as CustomEvent<FpsCrosshairSettings>).detail;
    listener(detail ? normalizeFpsCrosshairSettings(detail) : loadFpsCrosshairSettings());
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === FPS_CROSSHAIR_STORAGE_KEY) listener(loadFpsCrosshairSettings());
  };
  window.addEventListener(FPS_CROSSHAIR_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(FPS_CROSSHAIR_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function computeCrosshairMetrics(
  settings: FpsCrosshairSettings,
  state?: { spreadEstimate?: number; recoilYaw?: number; recoilPitch?: number },
): { gap: number; offsetX: number; offsetY: number } {
  const spread = clamp(state?.spreadEstimate ?? 0, 0, 1);
  const gap = settings.gap + (settings.dynamic ? spread * 26 : 0);
  const offsetX = settings.followRecoil ? clamp((state?.recoilYaw ?? 0) * 420, -42, 42) : 0;
  const offsetY = settings.followRecoil ? clamp(-(state?.recoilPitch ?? 0) * 420, -42, 42) : 0;
  return { gap, offsetX, offsetY };
}
