import {useState} from 'react';
import {ChevronDown, ExternalLink, Target, Volume2} from 'lucide-react';
import {sound} from '../audio';
import {backendPageUrl} from '../cloudPersistence';
import type {ClubSnapshot} from '../cloudPersistence';
import type {PlayerCard} from '../types';
import {
  DEFAULT_FPS_CROSSHAIR_SETTINGS,
  FPS_CROSSHAIR_COLORS,
  loadFpsCrosshairSettings,
  saveFpsCrosshairSettings,
  type FpsCrosshairSettings,
} from '../fps/fpsCrosshairSettings';
import {AppIcon} from './ui/AppIcon';
import {Switch} from './ui/Switch';
import {FpsCrosshair} from './FpsCrosshair';
import {EmailSettings} from './EmailSettings';
import {CloudSavePanel} from './CloudSavePanel';
import {OnlineNormalView} from './OnlineNormalView';
import './settings-page.css';

/**
 * Account settings, in the order a manager looks for them: who we email and about what, sound,
 * crosshair preferences, the practice roster backup, then the simulation lab and diagnostics.
 */
export function SettingsPage({roster, startingFive, onRestore, isAdmin, fpsEnabled}: {
  roster: PlayerCard[];
  startingFive: PlayerCard[];
  onRestore: (snapshot: ClubSnapshot) => boolean;
  isAdmin: boolean;
  fpsEnabled: boolean;
}) {
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [music, setMusic] = useState(() => sound.isMusicEnabled());
  const [crosshair, setCrosshair] = useState<FpsCrosshairSettings>(loadFpsCrosshairSettings);
  const [testingSpray, setTestingSpray] = useState(false);
  const [sandbox, setSandbox] = useState(false);

  const updateCrosshair = (patch: Partial<FpsCrosshairSettings>) => {
    setCrosshair(prev => saveFpsCrosshairSettings({ ...prev, ...patch }));
  };
  const modeSummary = crosshair.followRecoil && crosshair.dynamic
    ? 'Follow recoil + Dynamic'
    : crosshair.followRecoil
      ? 'Follow recoil'
      : crosshair.dynamic
        ? 'Dynamic'
        : 'Static';

  return (
    <div className="settings-page">
      <EmailSettings />

      <section className="cm-panel" aria-labelledby="settings-sound">
        <h2 className="cm-panel-header" id="settings-sound"><Volume2 size={15} aria-hidden="true" /> Sound</h2>
        <div className="cm-panel-body settings-switches">
          <Switch label="Sound" description="Clicks, match audio and music. Turning this off silences everything." checked={!muted}
            onChange={on => { if (on === muted) setMuted(sound.toggleMuted()); }} />
          <Switch label="Background music" description={muted ? 'Turn sound on to choose music.' : 'Music while you manage the club.'} checked={music && !muted} disabled={muted}
            onChange={on => { if (on !== music) { setMusic(sound.toggleMusic()); sound.playClick(); } }} />
        </div>
      </section>

      <section className="cm-panel" aria-labelledby="settings-crosshair">
        <div className="cm-panel-header settings-crosshair__header">
          <h2 id="settings-crosshair" className="settings-crosshair__title"><Target size={15} aria-hidden="true" /> Crosshair</h2>
          <span className="cm-badge cm-badge-blue">{modeSummary}</span>
        </div>
        <div className="cm-panel-body settings-crosshair">
          <div className="settings-crosshair__preview-card">
            <div className="settings-crosshair__preview" aria-label="Live crosshair preview">
              <FpsCrosshair
                settings={crosshair}
                spreadEstimate={testingSpray ? 0.55 : 0}
                recoilYaw={testingSpray ? 0.018 : 0}
                recoilPitch={testingSpray ? 0.045 : 0}
                className="live-fps__crosshair--preview"
              />
            </div>
            <div className="settings-crosshair__preview-actions">
              {(crosshair.dynamic || crosshair.followRecoil) && (
                <button
                  type="button"
                  className={`cm-btn${testingSpray ? ' cm-btn-primary' : ''}`}
                  aria-pressed={testingSpray}
                  onClick={() => setTestingSpray(v => !v)}
                >
                  {testingSpray ? 'Stop spray preview' : 'Test spray'}
                </button>
              )}
              <button
                type="button"
                className="cm-btn"
                onClick={() => {
                  setTestingSpray(false);
                  setCrosshair(saveFpsCrosshairSettings(DEFAULT_FPS_CROSSHAIR_SETTINGS));
                }}
              >
                Reset defaults
              </button>
            </div>
          </div>

          <div className="settings-switches">
            <Switch
              label="Follow recoil"
              description="Moves the crosshair with weapon kick during a spray in first person."
              checked={crosshair.followRecoil}
              onChange={followRecoil => updateCrosshair({ followRecoil })}
            />
            <Switch
              label="Dynamic crosshair"
              description="Expands the gap with movement and shooting spread."
              checked={crosshair.dynamic}
              onChange={dynamic => updateCrosshair({ dynamic })}
            />
            <Switch
              label="Center dot"
              description="Draws a solid pixel dot in the middle of the crosshair."
              checked={crosshair.centerDot}
              onChange={centerDot => updateCrosshair({ centerDot })}
            />
            <Switch
              label="Outline"
              description="Adds a dark 1 px border so lines stay readable on bright walls."
              checked={crosshair.outline}
              onChange={outline => updateCrosshair({ outline })}
            />
          </div>

          <div className="settings-crosshair__controls">
            <div className="settings-crosshair__colors" role="group" aria-label="Crosshair color">
              <span className="settings-crosshair__control-label">Color</span>
              <div className="settings-crosshair__swatches">
                {FPS_CROSSHAIR_COLORS.map(swatch => (
                  <button
                    key={swatch.id}
                    type="button"
                    className={`settings-crosshair__swatch${crosshair.color.toLowerCase() === swatch.hex ? ' is-selected' : ''}`}
                    style={{ backgroundColor: swatch.hex }}
                    aria-label={swatch.label}
                    aria-pressed={crosshair.color.toLowerCase() === swatch.hex}
                    onClick={() => updateCrosshair({ color: swatch.hex })}
                  />
                ))}
              </div>
            </div>

            <label className="settings-crosshair__slider">
              <span>Length <b>{crosshair.length.toFixed(0)} px</b></span>
              <input type="range" min={2} max={14} step={1} value={crosshair.length}
                onChange={e => updateCrosshair({ length: Number(e.target.value) })} />
            </label>
            <label className="settings-crosshair__slider">
              <span>Thickness <b>{crosshair.thickness.toFixed(1)} px</b></span>
              <input type="range" min={1} max={5} step={0.5} value={crosshair.thickness}
                onChange={e => updateCrosshair({ thickness: Number(e.target.value) })} />
            </label>
            <label className="settings-crosshair__slider">
              <span>Gap <b>{crosshair.gap.toFixed(1)} px</b></span>
              <input type="range" min={0} max={10} step={0.5} value={crosshair.gap}
                onChange={e => updateCrosshair({ gap: Number(e.target.value) })} />
            </label>
            <label className="settings-crosshair__slider">
              <span>Opacity <b>{Math.round(crosshair.opacity * 100)}%</b></span>
              <input type="range" min={0.25} max={1} step={0.05} value={crosshair.opacity}
                onChange={e => updateCrosshair({ opacity: Number(e.target.value) })} />
            </label>
          </div>
        </div>
      </section>

      <CloudSavePanel roster={roster} startingFive={startingFive} onRestore={onRestore} />

      <section className="cm-panel" aria-labelledby="settings-lab">
        <h2 className="cm-panel-header" id="settings-lab"><AppIcon name="broadcastLab" size={15} /> Simulation and 3D lab</h2>
        <div className="cm-panel-body settings-lab">
          <p className="settings-lead">Matches are played by the tactical FPS simulation{fpsEnabled ? '' : ' (configured, not yet active)'}. The lab runs live 3D exhibitions on Fontessa and Spillway; exhibitions never change your club's records.</p>
          <div className="settings-links">
            <a className="settings-link" href="#fps-simulation"><strong>3D Broadcast Lab</strong><span>Watch a live exhibition with free, player and director cameras.</span></a>
            <a className="settings-link" href="#arena-practice"><strong>Practice match</strong><span>Your practice five against a practice side.</span></a>
            <a className="settings-link" href="#hexapedia/liveSimulation"><strong>How the 3D simulation works</strong><span>Decisions, information and roles, explained.</span></a>
            <a className="settings-link" href="#hexapedia/fps"><strong>FPS reference</strong><span>Maps, weapons, economy and rules.</span></a>
            {isAdmin && <a className="settings-link" href={backendPageUrl('/evolution/game-modes')}><strong>Game-mode settings <ExternalLink size={12} aria-hidden="true" /></strong><span>Owner controls on the backend.</span></a>}
          </div>
          <details className="settings-diagnostics" onToggle={event => setSandbox((event.target as HTMLDetailsElement).open)}>
            <summary><ChevronDown size={14} aria-hidden="true" /> Diagnostics: online normal sandbox</summary>
            <p>An unscheduled copy of the match workspace, for checking lineups and matchmaking outside your fixtures.</p>
            {sandbox && <OnlineNormalView />}
          </details>
        </div>
      </section>
    </div>
  );
}
