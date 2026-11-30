import { LIVE_HUMAN_PITCH_LIMIT, idleLiveHumanCommand, type LiveHumanCommand, type LiveHumanSlot } from '../fps/fpsLiveHumanControl.ts';

/**
 * Browser input for playing an exhibition player: held keys, mouse buttons and the look direction. The
 * broadcast turns this into a `LiveHumanCommand` before every simulation step. Keys use `event.code`, so
 * the layout of the keyboard does not matter (WASD stays where it is on AZERTY).
 */
export interface HumanInputState {
  keys: Set<string>;
  fire: boolean;
  alt: boolean;
  yaw: number;
  pitch: number;
  viewSeq: number;
  jumpSeq: number;
  reloadSeq: number;
  slotSeq: number;
  slot: LiveHumanSlot;
}

export const HUMAN_MOUSE_BASE = .0022;
export const HUMAN_SENSITIVITY_KEY = 'hexatrick:fps-mouse-sensitivity';

const SLOT_KEYS: Readonly<Record<string, LiveHumanSlot>> = {
  Digit1: 'primary', Digit2: 'secondary', Digit3: 'knife', Digit4: 'utility', Digit5: 'bomb',
};
const HELD_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'KeyC', 'KeyE']);

export function createHumanInputState(yaw: number, pitch: number, viewSeq: number): HumanInputState {
  return { keys: new Set(), fire: false, alt: false, yaw, pitch, viewSeq, jumpSeq: 0, reloadSeq: 0, slotSeq: 0, slot: 'primary' };
}

/** Applies one key change. Returns whether the key belongs to the controls (so the page should not act on it). */
export function applyHumanKey(state: HumanInputState, code: string, down: boolean, repeat = false): boolean {
  if (HELD_KEYS.has(code)) {
    if (down) state.keys.add(code); else state.keys.delete(code);
    return true;
  }
  if (code === 'Space') { if (down && !repeat) state.jumpSeq++; return true; }
  if (code === 'KeyR') { if (down && !repeat) state.reloadSeq++; return true; }
  const slot = SLOT_KEYS[code];
  if (slot) { if (down && !repeat) { state.slot = slot; state.slotSeq++; } return true; }
  return false;
}

/** Releases everything held (focus lost, pointer unlocked), so the player does not keep running. */
export function releaseHumanInput(state: HumanInputState): void {
  state.keys.clear(); state.fire = false; state.alt = false;
}

export function humanCommandFrom(state: HumanInputState): LiveHumanCommand {
  const held = (code: string) => state.keys.has(code);
  return {
    ...idleLiveHumanCommand(state.yaw, state.pitch, state.viewSeq),
    forward: Number(held('KeyW')) - Number(held('KeyS')),
    strafe: Number(held('KeyD')) - Number(held('KeyA')),
    walk: held('ShiftLeft') || held('ShiftRight'),
    crouch: held('KeyC'),
    use: held('KeyE'),
    fire: state.fire, alt: state.alt,
    jumpSeq: state.jumpSeq, reloadSeq: state.reloadSeq, slotSeq: state.slotSeq, slot: state.slot,
  };
}

/** Mouse look: right turns right (yaw grows), up looks up; pitch stops short of straight up/down. */
export function applyHumanLook(state: HumanInputState, movementX: number, movementY: number, radiansPerPixel: number): void {
  const yaw = state.yaw + movementX * radiansPerPixel;
  state.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  state.pitch = Math.max(-LIVE_HUMAN_PITCH_LIMIT, Math.min(LIVE_HUMAN_PITCH_LIMIT, state.pitch - movementY * radiansPerPixel));
}

export function readHumanSensitivity(): number {
  try {
    const value = Number(window.localStorage.getItem(HUMAN_SENSITIVITY_KEY));
    return Number.isFinite(value) && value >= .2 && value <= 4 ? value : 1;
  } catch { return 1; }
}
export function saveHumanSensitivity(value: number): void {
  try { window.localStorage.setItem(HUMAN_SENSITIVITY_KEY, String(value)); } catch { /* Optional storage. */ }
}

/**
 * Pointer lock and listeners on the stage canvas. While locked, the controls own the keyboard (except F
 * for fullscreen); Esc unlocks (the browser's own rule) and releases every held input. Returns a cleanup.
 */
export function attachHumanInput(
  canvas: HTMLCanvasElement,
  state: () => HumanInputState,
  radiansPerPixel: () => number,
  onLockChange: (locked: boolean) => void,
): () => void {
  const doc = canvas.ownerDocument, win = doc.defaultView ?? window;
  const locked = () => doc.pointerLockElement === canvas;
  const onLock = () => { const now = locked(); if (!now) releaseHumanInput(state()); onLockChange(now); };
  const onMove = (event: MouseEvent) => { if (locked()) applyHumanLook(state(), event.movementX, event.movementY, radiansPerPixel()); };
  const onDown = (event: MouseEvent) => {
    if (!locked()) { if (event.button === 0) requestHumanPointerLock(canvas); return; }
    event.preventDefault();
    if (event.button === 0) state().fire = true; else if (event.button === 2) state().alt = true;
  };
  const onUp = (event: MouseEvent) => { if (event.button === 0) state().fire = false; else if (event.button === 2) state().alt = false; };
  const onKey = (down: boolean) => (event: KeyboardEvent) => {
    if (!locked() || event.code === 'KeyF' || event.altKey || event.metaKey) return;
    applyHumanKey(state(), event.code, down, event.repeat);
    event.preventDefault(); event.stopPropagation();
  };
  const keyDown = onKey(true), keyUp = onKey(false);
  const onBlur = () => releaseHumanInput(state());
  const onContext = (event: Event) => event.preventDefault();
  doc.addEventListener('pointerlockchange', onLock);
  doc.addEventListener('mousemove', onMove);
  canvas.addEventListener('mousedown', onDown);
  doc.addEventListener('mouseup', onUp);
  doc.addEventListener('keydown', keyDown, true);
  doc.addEventListener('keyup', keyUp, true);
  canvas.addEventListener('contextmenu', onContext);
  win.addEventListener('blur', onBlur);
  return () => {
    doc.removeEventListener('pointerlockchange', onLock);
    doc.removeEventListener('mousemove', onMove);
    canvas.removeEventListener('mousedown', onDown);
    doc.removeEventListener('mouseup', onUp);
    doc.removeEventListener('keydown', keyDown, true);
    doc.removeEventListener('keyup', keyUp, true);
    canvas.removeEventListener('contextmenu', onContext);
    win.removeEventListener('blur', onBlur);
    releaseHumanInput(state());
    if (locked()) doc.exitPointerLock?.();
  };
}

export function requestHumanPointerLock(canvas: HTMLCanvasElement): void {
  try {
    const request = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
    if (request && typeof request.catch === 'function') void request.catch(() => { /* Retried on the next click. */ });
  } catch { /* Some embedded browsers refuse pointer lock; the next click retries. */ }
}
