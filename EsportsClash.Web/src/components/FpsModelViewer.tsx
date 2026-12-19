import { useEffect, useMemo, useRef, useState } from 'react';
import { createEqualizedRoster } from '../equalizedMode';
import { createFpsIdentityContext } from '../fps/fpsIdentityMatch';
import { FpsLiveSimulation } from '../fps/fpsLiveSimulation';
import type { LivePlayer, LiveSnapshot } from '../fps/fpsLiveActorTypes';
import type { FpsLiveViewer, LiveCameraMode } from '../fps/fpsLiveViewer';
import { LIVE_KNIFE, LIVE_WEAPONS, liveDrawTime, type LiveEquippedWeapon, type LiveWeapon } from '../fps/fpsLiveWeapons';
import { LIVE_CROUCH_SPEED, LIVE_RUN_SPEED, LIVE_WALK_SPEED } from '../fps/fpsLiveMovement';
import { previewFiringShots } from '../fps/fpsOperativeMotion';
import { getLiveMapRuntime } from '../fps/fpsLiveMapRegistry';

type Side = 'ct' | 't';
type Motion = 'stand' | 'crouch' | 'walk' | 'run' | 'crouch-walk';
type Action = 'idle' | 'draw' | 'reload' | 'slash' | 'shoot';
type View = 'first' | 'third' | 'orbit';

const UTILITY: LiveEquippedWeapon[] = ['knife', 'flash', 'smoke', 'incendiary', 'he', 'bomb'];
const ITEMS: LiveEquippedWeapon[] = [...(Object.keys(LIVE_WEAPONS) as LiveWeapon[]), ...UTILITY];
const STEP = 1 / 60;
const TRACK = 9;

interface Template { snapshot: LiveSnapshot; ct: LivePlayer; t: LivePlayer }

function buildTemplate(): Template {
  const blue = createEqualizedRoster('blue'), red = createEqualizedRoster('red');
  const sim = new FpsLiveSimulation(blue, red, 101, createFpsIdentityContext(blue, red), { mapId: 'fontessa', exhibitionMap: true });
  const snapshot = sim.snapshot();
  const ct = snapshot.players.find(p => !p.attacking)!, t = snapshot.players.find(p => p.attacking)!;
  return { snapshot, ct, t };
}

interface Pose { side: Side; item: LiveEquippedWeapon; motion: Motion; action: Action; heading: number; actionAt: number; moveAt: number }

/** One player at time `time`, as the simulation would publish it. Everything is a function of time, so stepping back re-renders the earlier moment. */
function posePlayer(template: Template, pose: Pose, time: number): LivePlayer {
  const base = pose.side === 'ct' ? template.ct : template.t;
  const gun = Object.hasOwn(LIVE_WEAPONS, pose.item) ? pose.item as LiveWeapon : (pose.side === 'ct' ? 'm4a1_s' : 'ak47');
  const stats = LIVE_WEAPONS[gun];
  const crouch = pose.motion === 'crouch' || pose.motion === 'crouch-walk';
  const speed = pose.motion === 'run' ? LIVE_RUN_SPEED : pose.motion === 'walk' ? LIVE_WALK_SPEED : pose.motion === 'crouch-walk' ? LIVE_CROUCH_SPEED : 0;
  // Real travel back and forth along the heading, so the gait plants its feet as it does in a match.
  const travelled = speed * Math.max(0, time - pose.moveAt), lap = travelled % (TRACK * 2), forward = lap <= TRACK;
  const along = forward ? lap : TRACK * 2 - lap;
  const yaw = speed > 0 && !forward ? pose.heading + Math.PI : pose.heading;
  const x = base.x + Math.sin(pose.heading) * along, z = base.z + Math.cos(pose.heading) * along;
  const terrain = getLiveMapRuntime('fontessa').terrain;
  const ground = terrain.groundHeight({ x, z, level: base.level });
  const since = time - pose.actionAt;
  const repeat = (interval: number) => pose.actionAt + Math.max(0, Math.floor(since / interval)) * interval;
  return {
    ...base, x, z, yaw, pitch: 0, hp: 100, speed, crouch, jump: false, jumpY: ground, groundY: ground, jumpVy: 0,
    stance: crouch ? 'crouch' : pose.motion === 'run' ? 'run' : pose.motion === 'walk' ? 'walk' : 'hold',
    weapon: gun, equipped: pose.item, ammo: stats.magazine, reserve: stats.reserve, bomb: pose.item === 'bomb' || base.bomb,
    weaponReady: pose.action === 'draw' ? Math.max(0, pose.actionAt + liveDrawTime(pose.item) - time) : 0,
    reload: pose.action === 'reload' && pose.item === gun ? Math.max(0, pose.actionAt + stats.reload - time) : 0,
    reloadDuration: stats.reload,
    lastSwing: pose.action === 'slash' && pose.item === 'knife' && since >= 0 ? repeat(LIVE_KNIFE.interval) : -100,
    lastShot: pose.action === 'shoot' && pose.item === gun && since >= 0 ? repeat(stats.interval) : -100,
    scopeState: 'hip', utilityPrep: undefined, channel: 0, blinded: 0, radioMessage: undefined, headCue: undefined,
  };
}

function snapshotAt(template: Template, pose: Pose, time: number): LiveSnapshot {
  return { ...template.snapshot, time, phase: 'live', players: [posePlayer(template, pose, time)], events: [], shots: [], smokes: [], fires: [], blasts: [], bloodMarks: [], grenades: [], droppedWeapons: [], droppedUtility: [], droppedKits: [], corpses: [], teamReports: [], fireCues: [] };
}

export function FpsModelViewer() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<FpsLiveViewer | null>(null);
  const template = useMemo(() => buildTemplate(), []);
  const [side, setSide] = useState<Side>('ct');
  const [item, setItem] = useState<LiveEquippedWeapon>('m4a1_s');
  const [motion, setMotion] = useState<Motion>('stand');
  const [action, setAction] = useState<Action>('idle');
  const [view, setView] = useState<View>('orbit');
  const [heading, setHeading] = useState(0);
  const [orbit, setOrbit] = useState({ yaw: 2.4, pitch: .25, distance: 3.2, height: 1.1 });
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState('');
  const [clockShown, setClockShown] = useState(0);
  const state = useRef({ time: 0, paused: false, pose: { side, item, motion, action, heading, actionAt: 0, moveAt: 0 } as Pose, view: view as View, orbit, step: 0 });

  // Changing what is shown restarts the action from now; changing the motion restarts the walk from its origin.
  useEffect(() => { const s = state.current; s.pose = { ...s.pose, side, item, action, heading, actionAt: s.time }; }, [side, item, action, heading]);
  useEffect(() => { const s = state.current; s.pose = { ...s.pose, motion, moveAt: s.time }; }, [motion]);
  useEffect(() => { state.current.view = view; state.current.orbit = orbit; viewerRef.current?.setInspectOrbit(view === 'orbit' ? orbit : null); }, [view, orbit]);
  useEffect(() => { state.current.paused = paused; }, [paused]);

  useEffect(() => {
    let disposed = false, frame = 0, last: number | undefined, viewer: FpsLiveViewer | undefined;
    import('../fps/fpsLiveViewer').then(async ({ FpsLiveViewer }) => {
      if (disposed || !canvas.current) return;
      viewer = new FpsLiveViewer(canvas.current, () => setError('The 3D graphics context was lost. Reload the page.'));
      viewer.setMap('fontessa', true);
      viewerRef.current = viewer;
      await viewer.prepareOperatives([template.ct, template.t]);
      if (disposed) return;
      viewer.setInspectOrbit(state.current.view === 'orbit' ? state.current.orbit : null);
      const loop = (now: number) => {
        if (disposed || !viewer) return;
        try {
          const s = state.current, elapsed = last === undefined ? 0 : Math.min(.1, (now - last) / 1000);
          last = now;
          const dt = s.paused ? s.step : elapsed;
          s.time = Math.max(0, s.time + dt); s.step = 0;
          const current = snapshotAt(template, s.pose, s.time), previous = snapshotAt(template, s.pose, Math.max(0, s.time - STEP));
          const mode: LiveCameraMode = s.view === 'orbit' ? 'free' : s.view;
          const shots = s.pose.action === 'shoot' ? previewFiringShots(current.players[0], s.pose.actionAt, s.time) : undefined;
          viewer.render(previous, current, 1, mode, current.players[0].id, Math.abs(dt) || STEP, false, undefined, false, shots);
          setClockShown(Math.round((s.time - s.pose.actionAt) * 100) / 100);
        } catch (err) { setError(err instanceof Error ? err.message : String(err)); return; }
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
    }).catch(err => setError(err instanceof Error ? err.message : String(err)));
    return () => { disposed = true; cancelAnimationFrame(frame); viewer?.dispose(); viewerRef.current = null; };
  }, [template]);

  const step = (dir: 1 | -1) => { setPaused(true); state.current.paused = true; state.current.step = dir * STEP; };
  const restart = () => { const s = state.current; s.pose = { ...s.pose, actionAt: s.time, moveAt: s.time }; };
  const gun = Object.hasOwn(LIVE_WEAPONS, item);
  const knife = item === 'knife';

  return (
    <div className="fps-model-viewer" style={{ position: 'fixed', inset: 0, background: '#111' }}>
      <canvas ref={canvas} style={{ width: '100%', height: '100%', display: 'block', outline: 'none' }}
        onWheel={e => { if (view === 'orbit') setOrbit(o => ({ ...o, distance: Math.min(12, Math.max(.8, o.distance * (e.deltaY > 0 ? 1.1 : .9))) })); }} />
      <aside style={{ position: 'absolute', top: 12, left: 12, width: 280, maxHeight: 'calc(100% - 24px)', overflow: 'auto', padding: 12, borderRadius: 8, background: 'rgba(15,17,22,.88)', color: '#e5e7eb', font: '13px system-ui, sans-serif', display: 'grid', gap: 8 }}>
        <strong>Models · Fontessa</strong>
        <label>Side <select value={side} onChange={e => setSide(e.target.value as Side)}><option value="ct">CT</option><option value="t">T</option></select></label>
        <label>Item <select value={item} onChange={e => setItem(e.target.value as LiveEquippedWeapon)}>{ITEMS.map(i => <option key={i} value={i}>{i}</option>)}</select></label>
        <label>Movement <select value={motion} onChange={e => setMotion(e.target.value as Motion)}>
          <option value="stand">Stand</option><option value="crouch">Crouch</option><option value="walk">Walk</option><option value="run">Run</option><option value="crouch-walk">Crouch-walk</option>
        </select></label>
        <label>Action <select value={action} onChange={e => setAction(e.target.value as Action)}>
          <option value="idle">Hold</option><option value="draw">Draw</option>
          <option value="reload" disabled={!gun}>Reload</option><option value="shoot" disabled={!gun}>Shoot</option><option value="slash" disabled={!knife}>Slash</option>
        </select></label>
        <label>Heading {Math.round(heading * 180 / Math.PI)}° <input type="range" min={-Math.PI} max={Math.PI} step={.01} value={heading} onChange={e => setHeading(Number(e.target.value))} /></label>
        <label>Camera <select value={view} onChange={e => setView(e.target.value as View)}><option value="first">First person</option><option value="third">Third person</option><option value="orbit">Orbit</option></select></label>
        {view === 'orbit' && <>
          <label>Orbit {Math.round(orbit.yaw * 180 / Math.PI)}° <input type="range" min={-Math.PI} max={Math.PI} step={.01} value={orbit.yaw} onChange={e => setOrbit(o => ({ ...o, yaw: Number(e.target.value) }))} /></label>
          <label>Tilt <input type="range" min={-.3} max={1.3} step={.01} value={orbit.pitch} onChange={e => setOrbit(o => ({ ...o, pitch: Number(e.target.value) }))} /></label>
          <label>Distance {orbit.distance.toFixed(1)} m <input type="range" min={.8} max={12} step={.1} value={orbit.distance} onChange={e => setOrbit(o => ({ ...o, distance: Number(e.target.value) }))} /></label>
          <label>Height <input type="range" min={.1} max={2} step={.05} value={orbit.height} onChange={e => setOrbit(o => ({ ...o, height: Number(e.target.value) }))} /></label>
        </>}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setPaused(p => !p)}>{paused ? 'Play' : 'Pause'}</button>
          <button type="button" onClick={() => step(-1)} aria-label="Step back one frame">◀ Frame</button>
          <button type="button" onClick={() => step(1)} aria-label="Step forward one frame">Frame ▶</button>
          <button type="button" onClick={restart}>Restart</button>
        </div>
        <small>Action time {clockShown.toFixed(2)} s</small>
        <small style={{ color: '#9ca3af' }}>Walking and running move the player along a real {TRACK} m line, so the feet plant as in a match. Stepping back re-renders an earlier moment; the feet settle again over a few frames.</small>
        <a href="#fps-simulation" style={{ color: '#93c5fd' }}>Back to the simulation</a>
        {error && <p role="alert" style={{ color: '#fca5a5' }}>{error}</p>}
      </aside>
    </div>
  );
}
