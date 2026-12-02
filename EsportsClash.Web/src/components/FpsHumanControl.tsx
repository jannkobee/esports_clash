import { useMemo } from 'react';
import { FPS_POSITION_LABELS } from '../fps/fpsPlayerArchitecture';
import { LIVE_WEAPONS, type LivePlayer, type LiveSnapshot } from '../fps/fpsLiveSimulation';
import { LIVE_KNIFE } from '../fps/fpsLiveWeapons';
import { livePlantSite } from '../fps/fpsLivePlanning';
import type { LiveMapRuntime } from '../fps/fpsLiveMapTypes';
import { distance } from '../fps/fpsLiveMap';
import { FpsCrosshair } from './FpsCrosshair';
import './fps-human-control.css';

/**
 * Exhibition control: choose any player to play, or hand them back to their bot. The match keeps running
 * either way; a player you leave is taken over by the bot at once.
 */
export function FpsHumanPlayMenu({ frame, controlledId, available, sensitivity, onSensitivity, onPlay, onRelease, onClose }: {
  frame: LiveSnapshot; controlledId: string | null; available: boolean; sensitivity: number;
  onSensitivity: (value: number) => void; onPlay: (id: string) => void; onRelease: () => void; onClose: () => void;
}) {
  const sides = useMemo(() => (['t', 'ct'] as const).map(side => ({
    side, players: frame.players.filter(p => (side === 't') === p.attacking),
  })), [frame.players]);
  const controlled = frame.players.find(p => p.id === controlledId);
  return (
    <div className="broadcast-hud-menu human-play-menu" role="dialog" aria-label="Play as a player">
      <div className="broadcast-hud-menu__header">
        <strong>Play a player</strong>
        <button type="button" className="broadcast-hud-menu__close" onClick={onClose} aria-label="Close">×</button>
      </div>
      {!available && <p className="human-play-menu__note">Recorded broadcasts cannot be played. Start a local exhibition to play.</p>}
      {available && controlled && (
        <div className="human-play-menu__current">
          <span>You are playing <strong>{controlled.name}</strong></span>
          <button type="button" onClick={onRelease}>Hand back to the bot</button>
        </div>
      )}
      {available && (
        <div className="human-play-menu__sides">
          {sides.map(({ side, players }) => (
            <div key={side} className={`human-play-menu__side human-play-menu__side--${side}`}>
              <span className="human-play-menu__side-label">{side === 't' ? 'Attack (T)' : 'Defense (CT)'}</span>
              {players.map(p => (
                <button key={p.id} type="button" aria-pressed={p.id === controlledId} disabled={p.id === controlledId}
                  onClick={() => onPlay(p.id)} title={`Play as ${p.name}`}>
                  <span className="human-play-menu__name">{p.name}</span>
                  <span className="human-play-menu__meta">{p.position ? FPS_POSITION_LABELS[p.position] : ''}{p.hp <= 0 ? ' · plays next round' : ''}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      {available && (
        <label className="human-play-menu__sensitivity">Mouse sensitivity {sensitivity.toFixed(2)}×
          <input type="range" min={.2} max={4} step={.05} value={sensitivity} onChange={event => onSensitivity(Number(event.target.value))} />
        </label>
      )}
      <p className="human-play-menu__keys">
        Click the stage to aim · <kbd>WASD</kbd> move · <kbd>Shift</kbd> walk · <kbd>C</kbd> crouch · <kbd>Space</kbd> jump ·
        {' '}<kbd>LMB</kbd> fire / throw · <kbd>RMB</kbd> scope / short throw · <kbd>R</kbd> reload · <kbd>1-5</kbd> gun, pistol, knife, grenades, C4 ·
        {' '}<kbd>E</kbd> plant, defuse, pick up · <kbd>Esc</kbd> free the mouse. Your team buys for you.
      </p>
    </div>
  );
}

const GRENADE_LABELS = { flash: 'Flash', smoke: 'Smoke', incendiary: 'Molotov', he: 'HE' } as const;

function equippedLabel(p: LivePlayer): string {
  if (p.equipped === 'knife') return LIVE_KNIFE.name;
  if (p.equipped === 'bomb') return 'C4';
  if (p.equipped in GRENADE_LABELS) return GRENADE_LABELS[p.equipped as keyof typeof GRENADE_LABELS];
  return LIVE_WEAPONS[p.weapon].name;
}

/** What `E` would do here, from the same plant-zone and reach rules the simulation uses. */
function objectivePrompt(p: LivePlayer, frame: LiveSnapshot, map: LiveMapRuntime): string | undefined {
  if (p.bomb && frame.bomb.status === 'carried' && livePlantSite(p, map)) {
    return p.channel > 0 ? `Planting… ${Math.min(100, Math.round(p.channel / 3.2 * 100))}%` : 'Hold E to plant the C4';
  }
  if (!p.attacking && frame.bomb.status === 'planted' && distance(p, frame.bomb) < 1.5) {
    const total = p.kit ? 5 : 10;
    return p.channel > 0 ? `Defusing… ${Math.min(100, Math.round(p.channel / total * 100))}%` : `Hold E to defuse (${total} s)`;
  }
  const weapon = frame.droppedWeapons.find(w => distance(p, w) < 1.4);
  if (weapon) return `E: pick up ${LIVE_WEAPONS[weapon.weapon].name}`;
  return undefined;
}

/** Crosshair, scope, health, ammunition, the objective prompt and the pointer-lock state while playing. */
export function FpsHumanHud({ frame, controlledId, pointerLocked, map, onResume, onRelease }: {
  frame: LiveSnapshot; controlledId: string; pointerLocked: boolean; map: LiveMapRuntime;
  onResume: () => void; onRelease: () => void;
}) {
  const p = frame.players.find(player => player.id === controlledId);
  if (!p) return null;
  const alive = p.hp > 0;
  const scoped = alive && p.equipped === p.weapon && LIVE_WEAPONS[p.weapon].category === 'sniper' && p.scopeState === 'scoped';
  const gun = p.equipped === p.weapon;
  const prompt = alive && frame.phase === 'live' ? objectivePrompt(p, frame, map) : undefined;
  const grenades = (['flash', 'smoke', 'incendiary', 'he'] as const).filter(kind => p[kind] > 0);
  return (
    <div className="human-hud" aria-live="polite">
      {alive && scoped && <div className="human-hud__scope" aria-hidden="true" />}
      {alive && !scoped && !['sniper', 'scout'].includes(p.equipped) && (
        <FpsCrosshair
          spreadEstimate={p.spreadEstimate}
          recoilYaw={p.recoilYaw}
          recoilPitch={p.recoilPitch}
          busy={p.reload > 0 || p.weaponReady > 0}
        />
      )}
      {alive && p.blinded > .2 && <div className="human-hud__flash" style={{ opacity: Math.min(1, p.blinded) }} aria-hidden="true" />}
      {prompt && <div className="human-hud__prompt" role="status">{prompt}</div>}
      {alive ? (
        <div className="human-hud__status">
          <span className={`human-hud__hp${p.hp <= 30 ? ' is-low' : ''}`}><small>HP</small>{Math.ceil(p.hp)}</span>
          <span className="human-hud__armor"><small>Armor</small>{p.armor > 0 ? Math.ceil(p.armor) : '—'}</span>
          <span className="human-hud__weapon"><small>{equippedLabel(p)}</small>
            <b>{gun ? <>{p.ammo}<em>/{p.reserve}</em></> : p.equipped in GRENADE_LABELS ? <>{p[p.equipped as keyof typeof GRENADE_LABELS]}<em> left</em></> : '—'}</b>
          </span>
          <span className="human-hud__kit">
            {grenades.map(kind => <i key={kind} title={GRENADE_LABELS[kind]}>{GRENADE_LABELS[kind][0]}{p[kind] > 1 ? p[kind] : ''}</i>)}
            {p.bomb && <i className="is-bomb" title="C4">C4</i>}
            {p.kit && <i title="Defuse kit">KIT</i>}
          </span>
        </div>
      ) : (
        <div className="human-hud__dead" role="status">You were eliminated. You play {p.name} again next round; the camera follows a teammate.</div>
      )}
      {!pointerLocked && (
        <div className="human-hud__resume" role="dialog" aria-label="Resume playing">
          <strong>Playing {p.name}</strong>
          <span>Your player stands still while the mouse is free.</span>
          <div>
            <button type="button" onClick={onResume}>Click to play</button>
            <button type="button" onClick={onRelease}>Hand back to the bot</button>
          </div>
        </div>
      )}
    </div>
  );
}
