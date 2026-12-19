import { FONTESSA_MID_BRIDGE } from '../fps/fpsFontessaMidBridge.ts';
import { FONTESSA_BALCONY_STAIRS, FONTESSA_EXHIBITION_CANAL, FONTESSA_GARDEN_BRIDGE, FONTESSA_OFFICE_FLOORS, FONTESSA_TIMBER_DOOR_LEAVES } from '../fps/fpsFontessaExpansion.ts';
import { FONTESSA_WATERSIDE_CROSSINGS } from '../fps/fpsFontessaWaterside.ts';
import {FPS_POSITION_LABELS} from '../fps/fpsPlayerArchitecture';
import {FPS_ROUND_DUTY_TAGS} from '../fps/fpsRoundResponsibilities';
import type {FpsLiveReplaySource} from '../fps/fpsLiveReplay';
import type {fetchApprovedLearning,FpsTeamLearning} from '../fps/fpsApprovedLearning';
import {buildFpsMatchExperience,submitFpsMatchExperience} from '../fps/fpsLineageExperience';
import type {FpsPlaybookUpdate} from '../fps/fpsLiveSimulation';
import { canBuyLiveWeapon, LIVE_KNIFE, type LiveEquippedWeapon, type LiveWeapon } from '../fps/fpsLiveWeapons.ts';
import { LIVE_UTILITY_COST, type LiveUtilityItem } from '../fps/fpsLiveEconomy';
import { EyeOff, RotateCw, Scissors } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { freshFpsExhibitionSeed } from '../fps/fpsExhibitionSeed';
import type { PlayerCard } from '../types';
import type { FpsIdentityExperiment, FpsTeamId } from '../fps/fpsTypes';
import { FpsFixedStepClock } from '../fps/fpsSpatialWorld';
import { getLiveMapRuntime } from '../fps/fpsLiveMapRegistry';
import { FONTESSA_EXHIBITION_RUNTIME_ID } from '../fps/fpsLiveMap';
import type { LiveMapId } from '../fps/fpsLiveMapTypes';
import { SIGNAL_CIRCUIT, fpsBroadcastPresentation, fpsBroadcastText, type FpsBroadcastOrganizer } from '../fps/fpsBroadcastPresentation';
import { FpsLiveSimulation, LIVE_FPS_STEP, LIVE_WEAPONS, type LivePlayer, type LiveSnapshot } from '../fps/fpsLiveSimulation';
import { predictLiveGrenade } from '../fps/fpsLiveGrenades';
import type {FpsAudioCue} from '../fps/fpsBroadcastAudio';
import { FpsBroadcastAudio } from '../fps/fpsBroadcastAudio';
import { readFpsLearning, saveFpsLearningRound } from '../fps/fpsLiveLearningStorage';
import { readFpsMechanicsLearning, saveFpsMechanicsRound } from '../fps/fpsLiveMechanicsLearningStorage';
import { readFpsUtilityBrain, saveFpsUtilityBrain, seedFpsUtilityBrain } from '../fps/fpsUtilityBrainStorage';
import { readFpsMovementLearning, saveFpsMovementRound } from '../fps/fpsLiveMovementLearningStorage';
import { domRectToBabylonViewport } from '../fps/fpsBroadcastDirector';
import type { BombPlantPipState, LiveCameraMode } from '../fps/fpsLiveViewer';
import { liveImpactRate } from '../fps/fpsLiveImpact';
import { computeCs2PlayerRating } from '../fps/fpsCs2Scoring';
import { fpsSmokeGradeFromScore } from '../fps/fpsUtilityPurpose';
import type { FpsSkillProfile } from '../fps/fpsSkillProfile';
import {request, isCloudPersistenceConfigured} from '../cloudPersistence';
import {pediaHref, type PediaDirectory} from '../hexapedia';
import type {CSSProperties} from 'react';
import {FPS_ABILITY_LABELS} from '../fps/fpsSkillProfile';
import {FpsIncomingFire} from './FpsIncomingFire';
import {FpsCrosshair} from './FpsCrosshair';
import {FpsWeaponIcon as WeaponSilhouette} from './FpsWeaponIcon';
import type { BroadcastWorkerMessage, BroadcastWorkerRequest } from '../fps/fpsLiveBroadcastWorker';
import { applyFpsBalance, resetFpsBalance } from '../fps/fpsBalance';
import './fps-live-broadcast.css';

interface DocumentPictureInPictureApi {
  window: Window | null;
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
}

const EMPTY_PLANT_PIP: BombPlantPipState = {
  active: false,
  phase: 'planting',
  progress: 0,
  duration: 3.2,
  spot: { x: 0, z: 0 },
};

function cloneDocumentStylesToPipWindow(sourceDoc: Document, targetDoc: Document): void {
  for (const node of Array.from(sourceDoc.querySelectorAll('style, link[rel="stylesheet"]'))) {
    targetDoc.head.appendChild(node.cloneNode(true));
  }
}

interface Props {
  mapId?: LiveMapId;
  blue: PlayerCard[];
  red: PlayerCard[];
  seed: number;
  identity: FpsIdentityExperiment;
  skillProfiles?: Record<string, FpsSkillProfile>;
  learningEnabled?:boolean;
  approvedModel?:Awaited<ReturnType<typeof fetchApprovedLearning>>;
  /** Each team's own lineage (fetched once at match start and pinned); used when local learning is off. */
  teamModels?:Partial<Record<'blue'|'red',FpsTeamLearning>>;
  /** Club lineages this match contributes to when it finishes (signed-in manager's own club only). */
  contributeTo?:Partial<Record<'blue'|'red',string>>;
  /** Official match: play a recorded server broadcast instead of simulating in the browser. */
  replay?: FpsLiveReplaySource;
  /** Owner balance revision for a private test match (both the worker and this thread apply it). */
  balance?: { id?: number | string; hash: string; overrides: Record<string, number | string>; label?: string };
  /** Use `seed` as given instead of a fresh one, so a draft and its baseline can be compared on one seed. */
  fixedSeed?: boolean;
  onExit: () => void;
}
/** How long a frame works on the simulation before the rest of the step waits for the next one. */
const SIMULATION_FRAME_MS = 4;
/** How far behind schedule a step may be before the picture waits for it. */
const SIMULATION_LATE_SECONDS = .1;
/** A live simulation, or a recorded official broadcast with the same frame surface. */
type LiveFrameSource = Pick<FpsLiveSimulation,'step'|'snapshot'|'drainAudioCues'>&{learningDiagnostics():ReturnType<FpsLiveSimulation['learningDiagnostics']>|undefined};

const clock = (seconds: number) => `${Math.floor(Math.ceil(seconds) / 60)}:${String(Math.ceil(seconds) % 60).padStart(2, '0')}`;
const cameraModes: readonly LiveCameraMode[] = ['director', 'first', 'third', 'cinematic', 'free'];
const cameraLabels: Record<LiveCameraMode, { short: string; label: string }> = {
  director: { short: 'Auto', label: 'Automatic director' },
  first: { short: '1P', label: 'First person' },
  third: { short: '3P', label: 'Third person' },
  cinematic: { short: 'Film', label: 'Cinematic camera' },
  free: { short: 'Free', label: 'Free camera' },
};

// The HUD re-renders ten times a second; the avatar only changes with side or death.
const TacticalAvatar = memo(function TacticalAvatar({ attacking, isDead }: { attacking:boolean; isDead: boolean }) {
  const isCT = !attacking;
  return (
    <div className={`broadcast-avatar ${isCT ? 'is-ct' : 'is-t'} ${isDead ? 'is-dead' : ''}`}>
      <svg viewBox="0 0 48 48" className="broadcast-avatar-svg" aria-hidden="true">
        {isCT ? (
          <g>
            <path d="M6 46c0-9 7-15 18-15s18 6 18 15z" fill="#1e293b" />
            <path d="M12 36h24v10H12z" fill="#0f172a" />
            <rect x="18" y="26" width="12" height="7" rx="2" fill="#090d16" />
            <path d="M11 22c0-8 6-16 13-16s13 8 13 16v3H11z" fill="#1e3a5f" />
            <path d="M10 20h28v4H10z" fill="#0f172a" />
            <rect x="14" y="16" width="20" height="7" rx="3" fill="#38bdf8" />
            <line x1="16" y1="18" x2="23" y2="18" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" opacity="0.8" />
            <circle cx="10" cy="22" r="3" fill="#334155" />
            <path d="M10 23c0 4 5 6 9 6" stroke="#334155" strokeWidth="1.5" fill="none" />
            <circle cx="19" cy="29" r="1.5" fill="#38bdf8" />
          </g>
        ) : (
          <g>
            <path d="M6 46c0-9 7-15 18-15s18 6 18 15z" fill="#991b1b" />
            <line x1="8" y1="46" x2="38" y2="34" stroke="#1c1917" strokeWidth="3" />
            <rect x="18" y="24" width="12" height="9" rx="2" fill="#292524" />
            <path d="M13 22c0-7 5-15 11-15s11 8 11 15v4H13z" fill="#44403c" />
            <rect x="12" y="10" width="24" height="4" rx="2" fill="#292524" />
            <rect x="15" y="15" width="18" height="8" rx="2" fill="#d97706" opacity="0.8" />
            <rect x="15" y="16" width="8" height="5" rx="1.5" fill="#09090b" />
            <rect x="25" y="16" width="8" height="5" rx="1.5" fill="#09090b" />
            <line x1="23" y1="18" x2="25" y2="18" stroke="#09090b" strokeWidth="1.5" />
          </g>
        )}
      </svg>
      {isDead && (
        <div className="broadcast-avatar__dead-badge" title="Eliminated">
          <svg viewBox="0 0 24 24" fill="#ef4444" width="22" height="22">
            <path d="M12 2a7 7 0 00-7 7c0 2.5 1.3 4.6 3.2 5.8V17a1 1 0 001 1h5.6a1 1 0 001-1v-2.2c1.9-1.2 3.2-3.3 3.2-5.8a7 7 0 00-7-7zm-2.5 8a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm5 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" />
          </svg>
        </div>
      )}
    </div>
  );
});

type BroadcastPlayerCardProps = {
  p: LivePlayer;
  slotLabel: string;
  followed: string;
  onSelect: (p: LivePlayer) => void;
};

/** Every field the card shows. Each snapshot is a new player object, so the default memo check would never match. */
const BROADCAST_CARD_FIELDS = ['id','attacking','hp','name','role','cash','kills','deaths','assists','equipped','flash','smoke','incendiary','he','armor','kit','bomb'] as const satisfies readonly (keyof LivePlayer)[];

const sameBroadcastCard = (a: BroadcastPlayerCardProps, b: BroadcastPlayerCardProps) =>
  a.slotLabel === b.slotLabel && a.followed === b.followed && a.onSelect === b.onSelect
  && BROADCAST_CARD_FIELDS.every(field => a.p[field] === b.p[field]);

// Skips cards whose shown fields did not change since the last HUD update (most of them, most of the time).
// `onSelect` reads only the player's id, so an older player object in the click handler is equivalent.
const BroadcastPlayerCard = memo(function BroadcastPlayerCard({ p, slotLabel, followed, onSelect }: BroadcastPlayerCardProps) {
  const isObserved = p.id === followed;
  const isDead = p.hp <= 0;
  const lowHp = !isDead && p.hp <= 25;
  return (
    <button
      type="button"
      className={`broadcast-player-card broadcast-player-card--${p.attacking?'red':'blue'} ${isObserved ? 'is-observed' : ''} ${isDead ? 'is-dead' : ''} ${lowHp ? 'is-low-hp' : ''}`}
      onClick={() => onSelect(p)}
      disabled={isDead}
      aria-label={`${p.name} · ${p.hp} HP`}
      title={p.name}
    >
      <span className="broadcast-player-card__slot" aria-hidden="true">{slotLabel}</span>
      <TacticalAvatar attacking={p.attacking} isDead={isDead} />
      <div className="broadcast-player-card__hp-wrap">
        <span className={`broadcast-player-card__hp ${lowHp ? 'is-low' : ''}`}>{isDead ? '0' : Math.ceil(p.hp)}</span>
        <div className="broadcast-player-card__health-bar">
          <div className="broadcast-player-card__health-fill" style={{ width: `${Math.max(0, p.hp)}%` }} />
        </div>
      </div>
      <div className="broadcast-player-card__name-row">
        <strong className="broadcast-player-card__name" title={p.name}>{p.name}</strong>
        <span className="broadcast-player-card__cash">${p.cash}</span>
      </div>
      <div className="broadcast-player-card__kda" aria-label="Kills deaths assists"><b>{p.kills}</b><span>K</span><b>{p.deaths}</b><span>D</span><b>{p.assists??0}</b><span>A</span></div>
      <div className="broadcast-player-card__gear-row">
        <span className="broadcast-player-card__weapon">
          <WeaponSilhouette weapon={p.equipped} attacking={p.attacking} />
        </span>
        <div className="broadcast-player-card__utils">
          {p.flash > 0 && <span className="broadcast-pill broadcast-pill--flash" title={`${p.flash} Flashbang`}>⚡{p.flash > 1 ? p.flash : ''}</span>}
          {p.smoke > 0 && <span className="broadcast-pill broadcast-pill--smoke" title={`${p.smoke} Smoke`}>💨</span>}
          {p.incendiary > 0 && <span className="broadcast-pill broadcast-pill--incendiary" title={`${p.incendiary} ${p.attacking ? 'Molotov' : 'Incendiary'}`}>🔥</span>}
          {p.he > 0 && <span className="broadcast-pill broadcast-pill--he" title={`${p.he} HE grenade`}>HE</span>}
          {p.armor > 0 && <span className="broadcast-pill broadcast-pill--armor" title={`Armor: ${p.armor}`}>🛡️</span>}
          {p.kit && <span className="broadcast-pill broadcast-pill--kit" title="Defuse Kit">✂️</span>}
          {p.bomb && <span className="broadcast-pill broadcast-pill--bomb" title="Carrying Device">💣</span>}
        </div>
      </div>
    </button>
  );
}, sameBroadcastCard);

// The HUD updates ten times a second. Everything below takes plain values, so it renders only when what it shows changes.
const RadarPlayer = memo(function RadarPlayer({ x, y, yaw, scale, slot, attacking, alive, observed, upper }: { x: number; y: number; yaw: number; scale: number; slot: string; attacking: boolean; alive: boolean; observed: boolean; upper: boolean }) {
  if (!alive) {
    return (
      <text x={x} y={y + 0.9 * scale} fill={attacking ? '#fca5a5' : '#93c5fd'} fillOpacity=".55" fontSize={2.3 * scale} fontWeight="900" textAnchor="middle">×</text>
    );
  }
  const coneLen = 4.6 * scale;
  const halfFov = 0.82; // 47 degree half-angle
  const lx = x + Math.sin(yaw - halfFov) * coneLen, ly = y - Math.cos(yaw - halfFov) * coneLen;
  const rx = x + Math.sin(yaw + halfFov) * coneLen, ry = y - Math.cos(yaw + halfFov) * coneLen;
  const teamColor = attacking ? '#ef4444' : '#38bdf8';
  return (
    <g>
      <polygon points={`${x},${y} ${lx},${ly} ${rx},${ry}`} fill={teamColor} fillOpacity={observed ? '.34' : '.2'} />
      {upper && <circle cx={x} cy={y} r={2.65 * scale} fill="none" stroke="#facc15" strokeWidth={0.45 * scale} strokeDasharray={`${0.9 * scale} ${0.6 * scale}`} />}
      <circle cx={x} cy={y} r={(observed ? 2.45 : 1.75) * scale} fill={teamColor} stroke={observed ? '#facc15' : '#060c13'} strokeWidth={(observed ? .75 : .45) * scale} />
      <line x1={x} y1={y} x2={x + Math.sin(yaw) * 3.5 * scale} y2={y - Math.cos(yaw) * 3.5 * scale} stroke="#ffffff" strokeWidth={0.45 * scale} />
      <text x={x} y={y + 0.8 * scale} fill="#ffffff" fontSize={2.2 * scale} fontWeight="900" textAnchor="middle">{slot}</text>
    </g>
  );
});

const CalloutItem = memo(function CalloutItem({ team, name, reply, message, age, mapId, spectating }: { team: 'blue' | 'red'; name: string; reply?: string; message: string; age: number; mapId: LiveMapId; spectating?: boolean }) {
  const sender = <span className="broadcast-callout-feed__sender">{name}{spectating && <em className="broadcast-callout-feed__spec">SPEC</em>}</span>, time = <time className="broadcast-callout-feed__age">{age}s</time>;
  return (
    <div className={`broadcast-callout-feed__item broadcast-callout-feed__item--${team}`}>
      {team === 'blue' ? sender : time}
      <span className="broadcast-callout-feed__msg">{reply ? `↳ @${reply} ` : ''}{fpsBroadcastText(message, mapId)}</span>
      {team === 'blue' ? time : sender}
    </div>
  );
});
const CalloutHead = memo(function CalloutHead({ title, plan, mapId, teamPlan }: { title: string; plan: string; mapId: LiveMapId; teamPlan?: LiveSnapshot['teams']['blue'] }) {
  const phaseTag = teamPlan?.orderPhase ? `${teamPlan.orderMode === 'execute' ? (teamPlan.style === 'defense' ? 'RETAKE' : 'EXEC') : teamPlan.orderMode?.toUpperCase() ?? ''}${teamPlan.orderSite ? ` ${teamPlan.orderSite}` : ''} · ${teamPlan.orderPhase.toUpperCase()}` : '';
  return (
    <div className="broadcast-callout-feed__head">
      <div className="broadcast-callout-feed__head-row">
        <span className="broadcast-callout-feed__team">{title}</span>
        {phaseTag && <span className="broadcast-callout-feed__phase">{phaseTag}</span>}
        {teamPlan?.callerName && (
          <span className="broadcast-callout-feed__caller" title={teamPlan.callerSpectating ? `IGL ${teamPlan.callerName} calling from spectator comms` : `Active IGL: ${teamPlan.callerName}`}>
            IGL {teamPlan.callerName}{teamPlan.callerSpectating && <em className="broadcast-callout-feed__spec">SPEC</em>}
          </span>
        )}
      </div>
      <span className="broadcast-callout-feed__plan">{fpsBroadcastText(plan, mapId)}</span>
    </div>
  );
});

type ArmorySideFilter = 'auto' | 'all' | 'ct' | 't';

const ARMORY_SECTIONS: readonly { id: string; title: string; subtitle: string; weapons: readonly LiveWeapon[] }[] = [
  {
    id: 'pistols',
    title: 'Sidearms',
    subtitle: 'Starter & Eco Pistols',
    weapons: ['usp_s', 'glock', 'p250', 'fiveseven', 'tec9', 'cz75', 'deagle'],
  },
  {
    id: 'midtier',
    title: 'SMGs & Shotguns',
    subtitle: 'Force-Buy & Close Hold',
    weapons: ['mac10', 'mp9', 'nova', 'mag7'],
  },
  {
    id: 'rifles',
    title: 'Rifles',
    subtitle: 'Core Rifle Buys',
    weapons: ['budget_t', 'budget_ct', 'ak47', 'm4a1_s'],
  },
  {
    id: 'heavy',
    title: 'Precision & Heavy',
    subtitle: 'Long-Range & Suppression',
    weapons: ['scout', 'negev', 'sniper'],
  },
];

const ARMORY_UTILITY: readonly {
  kind: LiveUtilityItem;
  cost: number;
  limit: number;
  ctLabel: string;
  tLabel: string;
  effect: string;
}[] = [
  { kind: 'flash', cost: LIVE_UTILITY_COST.flash, limit: 2, ctLabel: 'Flashbang', tLabel: 'Flashbang', effect: 'Blinds exposed sightlines' },
  { kind: 'smoke', cost: LIVE_UTILITY_COST.smoke, limit: 1, ctLabel: 'Smoke Grenade', tLabel: 'Smoke Grenade', effect: 'Blocks vision & extinguishes fire (18s)' },
  { kind: 'he', cost: LIVE_UTILITY_COST.he, limit: 1, ctLabel: 'HE Grenade', tLabel: 'HE Grenade', effect: 'Splash damage & brief smoke gap' },
  { kind: 'incendiary', cost: LIVE_UTILITY_COST.incendiary, limit: 1, ctLabel: 'Incendiary', tLabel: 'Molotov', effect: 'Denies chokepoints & post-plant zones' },
];

const ARMORY_GEAR: readonly {
  id: 'armor' | 'kit' | 'restock' | 'knife';
  label: string;
  cost: number;
  side: 'both' | 'ct';
  badge: string;
  detail: string;
  icon?: LiveEquippedWeapon;
}[] = [
  { id: 'armor', label: 'Kevlar Vest + Helmet', cost: 650, side: 'both', badge: '🛡️', detail: 'Reduces incoming body/head damage' },
  { id: 'kit', label: 'Defuse Kit', cost: 400, side: 'ct', badge: '✂️', detail: 'Halves C4 defuse time (CT only)' },
  { id: 'restock', label: 'Ammo Restock', cost: 150, side: 'both', badge: '▣', detail: 'Tops off primary magazine & reserve' },
  { id: 'knife', label: LIVE_KNIFE.name, cost: 0, side: 'both', badge: '🗡', detail: `Melee (${LIVE_KNIFE.damage} dmg / ${LIVE_KNIFE.backDamage} back)`, icon: 'knife' },
];

function BroadcastArmoryModal({
  observed,
  sideFilter,
  onSideFilterChange,
  onClose,
}: {
  observed: LivePlayer;
  sideFilter: ArmorySideFilter;
  onSideFilterChange: (next: ArmorySideFilter) => void;
  onClose: () => void;
}) {
  const effectiveSide = sideFilter === 'auto' ? (observed.attacking ? 't' : 'ct') : sideFilter;
  const matchesWeaponSide = (w: LiveWeapon) =>
    effectiveSide === 'all'
      ? canBuyLiveWeapon(w, false) || canBuyLiveWeapon(w, true)
      : canBuyLiveWeapon(w, effectiveSide === 't');
  const observedSide = observed.attacking ? 't' : 'ct';
  const utilityTotal = observed.flash + observed.smoke + observed.incendiary + observed.he;

  return (
    <div
      className="broadcast-buy-overlay"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="broadcast-buy-modal" role="dialog" aria-modal="true" aria-label="Armory and buy list">
        <header className="broadcast-buy-modal__header">
          <div className="broadcast-buy-modal__title-block">
            <div className="broadcast-buy-modal__eyebrow">
              <span>LIVE MATCH ARMORY</span>
              <span className="broadcast-buy-modal__hotkey"><kbd>B</kbd> TOGGLE · <kbd>ESC</kbd> CLOSE</span>
            </div>
            <h2>Weapons, Utility &amp; Equipment</h2>
            <p className="broadcast-buy-modal__context">
              Observing <strong className={observed.attacking ? 'is-t' : 'is-ct'}>{observed.name}</strong> ({observed.attacking ? 'T Force' : 'CT Force'})
              {' · '}Bank <strong className="broadcast-buy-modal__cash">${observed.cash.toLocaleString()}</strong>
              {' · '}Utility <strong>{utilityTotal}/4</strong>
            </p>
          </div>
          <div className="broadcast-buy-modal__controls">
            <div className="broadcast-buy-modal__tabs" role="tablist" aria-label="Filter items by side">
              {([
                ['auto', `Observed (${observedSide.toUpperCase()})`],
                ['all', 'Both Sides'],
                ['ct', 'CT Force'],
                ['t', 'T Force'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={sideFilter === key}
                  className={sideFilter === key ? 'is-active' : undefined}
                  onClick={() => onSideFilterChange(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <button type="button" className="broadcast-buy-modal__close" onClick={onClose} aria-label="Close armory buy list">
              ×
            </button>
          </div>
        </header>

        <div className="broadcast-buy-modal__grid">
          {ARMORY_SECTIONS.map(section => {
            const visible = section.weapons.filter(matchesWeaponSide);
            if (!visible.length) return null;
            return (
              <section key={section.id} className="broadcast-buy-section">
                <div className="broadcast-buy-section__head">
                  <h3>{section.title}</h3>
                  <span>{section.subtitle}</span>
                </div>
                <div className="broadcast-buy-cards">
                  {visible.map(id => {
                    const w = LIVE_WEAPONS[id];
                    const sideTag = w.side === 'ct' ? 'CT' : w.side === 't' ? 'T' : 'ALL';
                    const isOwned =
                      observed.primaryWeapon === id ||
                      observed.secondaryWeapon === id ||
                      observed.weapon === id;
                    const canBuyForObservedSide = canBuyLiveWeapon(id, observed.attacking);
                    const affordable = observed.cash >= w.cost;
                    const dmgLabel = w.pellets ? `${w.damage}×${w.pellets}` : `${w.damage}`;
                    return (
                      <article
                        key={id}
                        className={[
                          'broadcast-buy-card',
                          w.side === 'ct' ? 'is-ct' : w.side === 't' ? 'is-t' : 'is-shared',
                          isOwned ? 'is-owned' : '',
                          canBuyForObservedSide && !affordable ? 'is-unaffordable' : '',
                        ].filter(Boolean).join(' ')}
                      >
                        <div className="broadcast-buy-card__top">
                          <span className={`broadcast-buy-side broadcast-buy-side--${sideTag.toLowerCase()}`}>{sideTag}</span>
                          <span className="broadcast-buy-card__price">${w.cost.toLocaleString()}</span>
                        </div>
                        <div className="broadcast-buy-card__art">
                          <WeaponSilhouette weapon={id} attacking={w.side === 't' || (w.side !== 'ct' && observed.attacking)} />
                        </div>
                        <div className="broadcast-buy-card__name-row">
                          <strong>{w.name}</strong>
                          {isOwned && <span className="broadcast-buy-owned">OWNED</span>}
                        </div>
                        <div className="broadcast-buy-card__stats">
                          <span title="Base damage">{dmgLabel} DMG</span>
                          <span title="Magazine / reserve ammo">{w.magazine}/{w.reserve}</span>
                          <span title="Kill reward">+${w.killReward ?? 250}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <section className="broadcast-buy-section broadcast-buy-section--utility">
            <div className="broadcast-buy-section__head">
              <h3>Utility &amp; Gear</h3>
              <span>Max 4 grenades · 2 Flashes · 1 Smoke / HE / Fire</span>
            </div>
            <div className="broadcast-buy-cards broadcast-buy-cards--utility">
              {ARMORY_UTILITY.map(item => {
                const count = observed[item.kind];
                const label = effectiveSide === 'ct' ? item.ctLabel : effectiveSide === 't' ? item.tLabel : item.kind === 'incendiary' ? 'Molotov / Incendiary' : item.ctLabel;
                const affordable = observed.cash >= item.cost;
                return (
                  <article
                    key={item.kind}
                    className={[
                      'broadcast-buy-card',
                      count > 0 ? 'is-owned' : '',
                      !affordable ? 'is-unaffordable' : '',
                    ].filter(Boolean).join(' ')}
                  >
                    <div className="broadcast-buy-card__top">
                      <span className="broadcast-buy-side broadcast-buy-side--all">UTIL</span>
                      <span className="broadcast-buy-card__price">${item.cost}</span>
                    </div>
                    <div className="broadcast-buy-card__art">
                      <WeaponSilhouette weapon={item.kind} attacking={effectiveSide === 't' || (effectiveSide === 'all' && observed.attacking)} />
                    </div>
                    <div className="broadcast-buy-card__name-row">
                      <strong>{label}</strong>
                      {count > 0 && <span className="broadcast-buy-owned">{count}/{item.limit}</span>}
                    </div>
                    <p className="broadcast-buy-card__desc">{item.effect}</p>
                  </article>
                );
              })}

              {ARMORY_GEAR.filter(gear => effectiveSide !== 't' || gear.side !== 'ct').map(gear => {
                const owned =
                  (gear.id === 'armor' && observed.armor >= 50) ||
                  (gear.id === 'kit' && !observed.attacking && observed.kit) ||
                  gear.id === 'knife';
                const affordable = gear.cost === 0 || observed.cash >= gear.cost;
                return (
                  <article
                    key={gear.id}
                    className={[
                      'broadcast-buy-card',
                      gear.side === 'ct' ? 'is-ct' : 'is-shared',
                      owned ? 'is-owned' : '',
                      !affordable && (gear.side !== 'ct' || !observed.attacking) ? 'is-unaffordable' : '',
                    ].filter(Boolean).join(' ')}
                  >
                    <div className="broadcast-buy-card__top">
                      <span className={`broadcast-buy-side broadcast-buy-side--${gear.side === 'ct' ? 'ct' : 'all'}`}>
                        {gear.side === 'ct' ? 'CT GEAR' : 'GEAR'}
                      </span>
                      <span className="broadcast-buy-card__price">{gear.cost === 0 ? 'FREE' : `$${gear.cost}`}</span>
                    </div>
                    <div className="broadcast-buy-card__art">
                      {gear.icon ? (
                        <WeaponSilhouette weapon={gear.icon} attacking={observed.attacking} />
                      ) : (
                        <span className="broadcast-buy-card__glyph" aria-hidden="true">{gear.badge}</span>
                      )}
                    </div>
                    <div className="broadcast-buy-card__name-row">
                      <strong>{gear.label}</strong>
                      {owned && <span className="broadcast-buy-owned">{gear.id === 'armor' ? `${Math.round(observed.armor)} AP` : 'EQUIPPED'}</span>}
                    </div>
                    <p className="broadcast-buy-card__desc">{gear.detail}</p>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

const CALL_RESPONSE_LABELS: Record<NonNullable<LivePlayer['callResponse']>, string> = {
  follow: 'Following call',
  follow_adjusted: 'Adjusting call',
  pursue_independent: 'Own timing',
  delay_or_report: 'Delaying · reporting',
};

function BroadcastCenterFocusCard({
  observed,
  teamPlan,
  mapId,
}: {
  observed: LivePlayer;
  teamPlan?: LiveSnapshot['teams']['blue'];
  mapId: LiveMapId;
}) {
  const isCT = !observed.attacking;
  return (
    <div className={`broadcast-focus-card broadcast-focus-card--${observed.attacking?'red':'blue'}`}>
      <div className="broadcast-focus-card__main">
        <div className="broadcast-focus-card__profile">
          <span className="broadcast-focus-card__obs-tag">
            <span className="broadcast-rec-dot" />
            {isCT?'CT':'T'} / OBSERVING
          </span>
          <h3 className="broadcast-focus-card__name">{observed.name}</h3>
          <span className="broadcast-focus-card__role" title={[observed.position ? FPS_POSITION_LABELS[observed.position] : '', observed.dutyReason ? `This round: ${observed.dutyReason}` : '', observed.naturalIdentity, observed.iglIdentity ? `IGL: ${observed.iglIdentity.label}` : '', ...(observed.topTendencies ?? []).map(t => `${t.label} ${t.value}`)].filter(Boolean).join(' · ')}>
            {observed.role === 'caller' ? 'IGL' : ''}{observed.role === 'caller' && observed.duty ? ' · ' : ''}
            {observed.duty ? FPS_ROUND_DUTY_TAGS[observed.duty] : observed.role === 'caller' ? '' : ({sniper:'AWP',entry:'ENTRY',support:'SUPPORT',lurker:'LURK',anchor:'ANCHOR',trade:'RIFLER'} as const)[observed.role]}
          </span>
        </div>
        <div className="broadcast-focus-card__ammo-box">
          {observed.equipped === 'knife' ? (
            <span className="broadcast-focus-card__ammo-val">MELEE</span>
          ) : observed.equipped === 'flash' || observed.equipped === 'smoke' || observed.equipped === 'incendiary' || observed.equipped==='he' ? (
            <span className="broadcast-focus-card__ammo-val">UTILITY</span>
          ) : (
            <span className="broadcast-focus-card__ammo-val">
              {observed.ammo}
              <small> / {observed.reserve}</small>
            </span>
          )}
          <span className="broadcast-focus-card__weapon-name">
            {observed.equipped === 'knife' ? LIVE_KNIFE.name : observed.equipped === 'flash' ? 'Flashbang' : observed.equipped === 'smoke' ? 'Smoke grenade' : observed.equipped === 'incendiary' ? (observed.attacking ? 'Molotov' : 'Incendiary') : observed.equipped==='he'?'HE grenade':LIVE_WEAPONS[observed.weapon].name}
          </span>
        </div>
      </div>
      <div className="broadcast-focus-card__meta">
        <span className="broadcast-focus-card__kda" title="Kills / Deaths / Assists">{observed.kills} / {observed.deaths} / {observed.assists??0}</span>
        <span className="broadcast-focus-card__action-line" title={[observed.action,observed.actionSkill?`${FPS_ABILITY_LABELS[observed.actionSkill.ability]} ${observed.actionSkill.value}/10`:'',fpsBroadcastText(observed.intent, mapId),fpsBroadcastText(observed.radioMessage??'', mapId)].filter(Boolean).join(' / ')}>
          {observed.hp<=0?'Eliminated':observed.action}{observed.channel>0?` (${observed.channel.toFixed(1)}s)`:''}
        </span>
        {observed.enemyRemaining!==undefined&&<span className="broadcast-focus-card__forces" title="Confirmed opponents remaining">{observed.enemyRemaining} left</span>}
      </div>
      {observed.hp > 0 && observed.intent ? (
        <div className="broadcast-focus-card__reason" title={[fpsBroadcastText(observed.intent, mapId), teamPlan?.information ? `IGL (${teamPlan.callerName ?? 'Caller'}${teamPlan.callerSpectating ? ' · SPEC' : ''}): ${fpsBroadcastText(teamPlan.information, mapId)}` : ''].filter(Boolean).join(' · ')}>
          <span className="broadcast-focus-card__reason-tag">
            {teamPlan?.orderPhase ? `${isCT ? 'RETAKE' : 'EXEC'} · ${teamPlan.orderPhase.toUpperCase()}` : 'WHY'}
          </span>
          <span>{fpsBroadcastText(observed.intent, mapId)}</span>
        </div>
      ) : observed.radioMessage ? (
        <div className="broadcast-focus-card__radio" title={fpsBroadcastText(observed.radioMessage, mapId)}>
          <span className="broadcast-focus-card__radio-tag">{observed.hp <= 0 ? 'SPEC' : 'COMMS'}</span>
          <span>{fpsBroadcastText(observed.radioMessage, mapId)}</span>
        </div>
      ) : (observed.iglIdentity || (observed.callResponse && observed.hp > 0) || observed.naturalIdentity) ? (
        <div className="broadcast-focus-card__tendencies" title={[observed.iglIdentity?.summary, ...(observed.topTendencies ?? []).map(t => `${t.label} ${t.value}`)].filter(Boolean).join(' · ')}>
          {observed.iglIdentity ? <span>{observed.iglIdentity.label}</span> : observed.naturalIdentity ? <span>{observed.naturalIdentity}</span> : null}
          {observed.callResponse && observed.hp > 0 && (
            <span className="broadcast-focus-card__call" data-response={observed.callResponse} title="Response to the current team call">{CALL_RESPONSE_LABELS[observed.callResponse]}</span>
          )}
        </div>
      ) : null}
    </div>
  );
}

interface BroadcastScoreboardProps {
  frame: LiveSnapshot;
  blueSideTitle: string;
  blueSideRole: string;
  isBlueDefending: boolean;
  redSideTitle: string;
  redSideRole: string;
  isRedDefending: boolean;
  clutchLabel: string;
  bluePct: number;
  redPct: number;
  paused: boolean;
}
/** The defender with the kit on the device, and how far the cut has gone (0..1). */
const activeDefuse = (frame: LiveSnapshot) => {
  const p = frame.bomb.status === 'planted' ? frame.players.find((a) => !a.attacking && a.hp > 0 && a.channel > 0) : undefined;
  return p ? { name: p.name, progress: Math.min(1, p.channel / (p.kit ? 5 : 10)) } : undefined;
};
const defuseHeard = (frame: LiveSnapshot) => frame.bomb.status === 'planted' && Boolean(frame.bomb.defusing || (frame.bomb.defuseStartedAt !== undefined && frame.time - frame.bomb.defuseStartedAt <= 1.2));
/** Every part of a snapshot the scoreboard shows. Add to it when the scoreboard shows more. */
const scoreboardShows = (f: LiveSnapshot) => `${f.phase}|${f.round}|${f.score.blue}|${f.score.red}|${f.bomb.status}|${clock(f.remaining)}|${Math.ceil(f.remaining)}|${defuseHeard(f)}|${(() => { const d = activeDefuse(f); return d ? `${d.name}${Math.floor(d.progress * 40)}` : ''; })()}|${f.players.map(p => `${p.id}${p.attacking}${p.hp > 0}`).join()}`;
const sameScoreboard = (a: BroadcastScoreboardProps, b: BroadcastScoreboardProps) =>
  (Object.keys(b) as (keyof BroadcastScoreboardProps)[]).every(key => key === 'frame' || a[key] === b[key]) && scoreboardShows(a.frame) === scoreboardShows(b.frame);

const BroadcastScoreboard = memo(function BroadcastScoreboard({
  frame,
  blueSideTitle,
  blueSideRole,
  isBlueDefending,
  redSideTitle,
  redSideRole,
  isRedDefending,
  clutchLabel,
  bluePct,
  redPct,
  paused,
}: BroadcastScoreboardProps) {
  const isPlanted = frame.bomb.status === 'planted';
  const defuseSoundAlert = defuseHeard(frame);
  const defuse = activeDefuse(frame);
  return (
    <div className="broadcast-scoreboard" aria-label="Match score">
      {/* Blue Team Block */}
      <div className={`broadcast-scoreboard__team broadcast-scoreboard__team--blue ${isBlueDefending ? 'is-ct' : 'is-t'}`}>
        <div className="broadcast-scoreboard__team-info">
          <span className="broadcast-scoreboard__team-name broadcast-scoreboard__team-name--full">{blueSideTitle}</span>
          <span className="broadcast-scoreboard__team-name broadcast-scoreboard__team-name--short">{isBlueDefending ? 'CT' : 'T'}</span>
          <span className="broadcast-scoreboard__team-sub">BLUE · {blueSideRole}</span>
          <div className="broadcast-scoreboard__pips" aria-label="Blue alive operatives">
            {frame.players.filter(p => !p.attacking).map(p => (
              <span key={p.id} className={`broadcast-alive-pip broadcast-alive-pip--blue ${p.hp > 0 ? 'is-alive' : 'is-dead'}`} />
            ))}
          </div>
        </div>
        <div className="broadcast-scoreboard__score broadcast-scoreboard__score--blue">
          {frame.score.blue}
        </div>
      </div>

      {/* Center Match & Timer Module */}
      <div className="broadcast-scoreboard__center">
        <div className="broadcast-scoreboard__round-info">
          <span>ROUND {frame.round} {frame.round > 30 ? '· OT' : '/ 30'}</span>
          {paused ? (
            <span className="broadcast-scoreboard__paused-badge">⏸ PAUSED</span>
          ) : (
            <span className={`broadcast-scoreboard__phase broadcast-scoreboard__phase--${frame.phase}`}>{frame.phase === 'freeze' ? 'BUY PHASE' : frame.phase === 'post' ? 'ROUND BREAK' : frame.phase === 'finished' ? 'MATCH OVER' : 'LIVE'}</span>
          )}
          {clutchLabel && <span className="broadcast-scoreboard__clutch">{clutchLabel}</span>}
        </div>
        <div className={`broadcast-scoreboard__timer ${isPlanted ? 'is-planted' : ''} ${paused ? 'is-paused' : ''}`}>
          {isPlanted ? (
            <span className="broadcast-planted-pulse">💣 {Math.ceil(frame.remaining)}s</span>
          ) : (
            clock(frame.remaining)
          )}
        </div>
        {defuse && (
          <div className="broadcast-defuse-progress" role="status" aria-label={`${defuse.name} is defusing`}>
            <span>DEFUSING · {defuse.name}</span>
            <i style={{ width: `${Math.round(defuse.progress * 100)}%` }} />
          </div>
        )}
        {defuseSoundAlert && (
          <div className="broadcast-defuse-alert" role="status" aria-live="polite">
            🔊 DEFUSE SOUND ALERT
          </div>
        )}
        {/* Win Prediction Bar (producer presentation!) */}
        <div className="broadcast-prediction">
          <div className="broadcast-prediction__header">
            <span className="broadcast-pred-blue">{bluePct}%</span>
            <span className="broadcast-pred-label">LIVE ADVANTAGE</span>
            <span className="broadcast-pred-red">{redPct}%</span>
          </div>
          <div className="broadcast-prediction__bar">
            <div className="broadcast-pred-fill broadcast-pred-fill--blue" style={{ width: `${bluePct}%` }} />
            <div className="broadcast-pred-fill broadcast-pred-fill--red" style={{ width: `${redPct}%` }} />
          </div>
        </div>
      </div>

      {/* Red Team Block */}
      <div className={`broadcast-scoreboard__team broadcast-scoreboard__team--red ${isRedDefending ? 'is-ct' : 'is-t'}`}>
        <div className="broadcast-scoreboard__score broadcast-scoreboard__score--red">
          {frame.score.red}
        </div>
        <div className="broadcast-scoreboard__team-info">
          <span className="broadcast-scoreboard__team-name broadcast-scoreboard__team-name--full">{redSideTitle}</span>
          <span className="broadcast-scoreboard__team-name broadcast-scoreboard__team-name--short">{isRedDefending ? 'CT' : 'T'}</span>
          <span className="broadcast-scoreboard__team-sub">RED · {redSideRole}</span>
          <div className="broadcast-scoreboard__pips broadcast-scoreboard__pips--red" aria-label="Red alive operatives">
            {frame.players.filter(p => p.attacking).map(p => (
              <span key={p.id} className={`broadcast-alive-pip broadcast-alive-pip--red ${p.hp > 0 ? 'is-alive' : 'is-dead'}`} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}, sameScoreboard);

const MOOD_GLYPHS = {
  calm: ['😌', 'Calm'], focused: ['🎯', 'Focused'], alert: ['👀', 'Alert'], stressed: ['😰', 'Stressed'],
  clutch: ['⚡', 'Clutch'], hyped: ['🔥', 'Hyped'], flashed: ['😵', 'Flashed'], spectating: ['👁️', 'Spectating'],
} satisfies Record<NonNullable<LivePlayer['mood']>, [string, string]>;

const HEAD_CUE_GLYPHS = {
  kill: ['💀', 'Frag'], headshot: ['✴️', 'Headshot'], trade: ['🤝', 'Trading'], barrel: ['🔎', 'Barrel spotted'],
  dodge_flash: ['↪️', 'Turning flash'], under_fire: ['💥', 'Under fire'], low_hp: ['🩹', 'Low HP'],
  clutch: ['⚡', 'Clutch'], plant: ['⏱️', 'Planting'], defuse: ['✂️', 'Defusing'], fake: ['🎭', 'Fake'],
  save: ['🛡️', 'Saving'], cancel: ['✖️', 'Cancelled'],
} satisfies Record<NonNullable<LivePlayer['headCue']>['kind'], [string, string]>;

const WorldPlayerMarker=memo(function WorldPlayerMarker({player:p,slotLabel,time,focused,nametags,bubbles}:{player:LivePlayer;slotLabel:string;time:number;focused:boolean;nametags:boolean;bubbles:boolean}){
  const alive=p.hp>0;
  const cue=alive&&p.headCue&&time>=p.headCue.at&&time-p.headCue.at<3?p.headCue:undefined;
  const mood=alive?p.mood:undefined;
  const moodGlyph=mood?MOOD_GLYPHS[mood]:undefined;
  const cueGlyph=cue?HEAD_CUE_GLYPHS[cue.kind]:undefined;
  const showMood=bubbles&&(!!moodGlyph||!!cueGlyph);
  return <div className="broadcast-world-marker__stack">
    {showMood&&<div className={`broadcast-world-marker__bubble${mood?` is-mood-${mood}`:''}${focused?' is-observed':''}`}>
      {moodGlyph&&<span role="img" aria-label={moodGlyph[1]} title={moodGlyph[1]}>{moodGlyph[0]}</span>}
      {cueGlyph&&cueGlyph[0]!==moodGlyph?.[0]&&<span className="broadcast-world-marker__cue" role="img" aria-label={cueGlyph[1]} title={cueGlyph[1]}>{cueGlyph[0]}</span>}
    </div>}
    {nametags&&alive&&<div className="broadcast-world-marker__tag">
      <span className="broadcast-world-marker__slot">{slotLabel}</span>
      <div className="broadcast-world-marker__readout">
        <span className="broadcast-world-marker__name" title={p.name}>{p.name}</span>
        <div className="broadcast-world-marker__item">
          {p.equipped!=='bomb'&&<WeaponSilhouette weapon={p.equipped} attacking={p.attacking}/>}
          {p.bomb&&<span className="broadcast-world-marker__device" title="Carrying C4"><WeaponSilhouette weapon="bomb"/></span>}
          {p.kit&&<span className="broadcast-world-marker__status" role="img" aria-label="Defuse kit" title="Defuse kit"><Scissors aria-hidden="true"/></span>}
          {p.blinded>.2&&<span className="broadcast-world-marker__status" role="img" aria-label="Flashed" title="Flashed"><EyeOff aria-hidden="true"/></span>}
          {p.reload>0&&<span className="broadcast-world-marker__status" role="img" aria-label="Reloading" title="Reloading"><RotateCw aria-hidden="true"/></span>}
        </div>
        <span className="broadcast-world-marker__health"><i style={{width:`${Math.max(0,Math.min(100,p.hp))}%`}}/></span>
      </div>
    </div>}
  </div>;
});

interface BroadcastHudOptions {
  xray:boolean;
  nametags:boolean;
  headBubbles:boolean;
  scoreboard: boolean;
  minimap: boolean;
  killfeed: boolean;
  callouts: boolean;
  smokeGrades: boolean;
  playerDock: boolean;
  lineups: boolean;
  cutawayRoofs: boolean;
  debugOverlays: boolean;
  cleanEnvironment: boolean;
}

const DEFAULT_HUD_OPTIONS: BroadcastHudOptions = {
  xray:false,
  nametags:true,
  headBubbles:true,
  scoreboard: true,
  minimap: true,
  killfeed: true,
  callouts: false,
  smokeGrades: false,
  playerDock: true,
  lineups: true,
  cutawayRoofs: false,
  debugOverlays: false,
  cleanEnvironment: false,
};

function loadHudOptions(): BroadcastHudOptions {
  try {
    const raw = window.localStorage.getItem('hexatrick:fps-hud-options-v2');
    if (!raw) return DEFAULT_HUD_OPTIONS;
    const parsed = JSON.parse(raw) as Partial<BroadcastHudOptions>;
    return { ...DEFAULT_HUD_OPTIONS, ...parsed };
  } catch {
    return DEFAULT_HUD_OPTIONS;
  }
}

/** Per-team frozen models and playbooks from lineages; contributing teams also report each round. */
function buildTeamLearning(mapId:LiveMapId,teamModels:Props['teamModels'],contributeTo:Props['contributeTo'],report:(team:'blue'|'red',update:FpsPlaybookUpdate)=>void){
  return Object.fromEntries((['blue','red'] as const).flatMap(team=>{
    const models=teamModels?.[team]?.models,other=team==='blue'?'red':'blue',opponent=teamModels?.[other]?.lineage??contributeTo?.[other];
    const contributes=!!contributeTo?.[team];
    if(!models&&!contributes)return [];
    return [[team,{
      ...(models?{learning:{mode:'frozen' as const,model:models.navigation},mechanicsLearning:{mode:'frozen' as const,model:models.combat},
        movementLearning:{mode:'frozen' as const,model:models.movement},utilityLearning:{mode:'frozen' as const,model:models.utility??seedFpsUtilityBrain()}}:{}),
      // The team's own playbook for this map (frozen); the opponent is identified by its lineage.
      ...(models?.playbooks?.[mapId]||contributes?{playbook:{mode:'frozen' as const,model:models?.playbooks?.[mapId],opponents:models?.opponents,
        ...(opponent?{opponent}:{}),...(contributes?{onRound:(update:FpsPlaybookUpdate)=>report(team,update)}:{})}}:{}),
    }]];
  }));
}

export function FpsLiveBroadcast({ mapId = 'fontessa', blue, red, seed, identity, skillProfiles, learningEnabled=false, approvedModel, teamModels, contributeTo, replay, balance, fixedSeed=false, onExit }: Props) {
  // The rules this page draws with: the replay's pinned revision, or the test match's. Built-in rules on leaving.
  const pinnedBalance = replay ? replay.header.balance : balance;
  useEffect(() => () => { resetFpsBalance(); }, []);
  const [attempt, setAttempt] = useState(0);
  // Round results per contributing team, sent once to its club lineage when the match finishes.
  const contributions = useRef<Record<'blue'|'red',FpsPlaybookUpdate[]>>({blue:[],red:[]});
  const { simulation, activeSeed } = useMemo<{simulation:LiveFrameSource;activeSeed:number}>(
    () => {
      if (replay) {
        // Older replays carry no revision: they were recorded under the built-in rules.
        applyFpsBalance(replay.header.balance?.overrides ?? {}, replay.header.balance?.hash ?? '');
        return { activeSeed: replay.header.seed, simulation: replay };
      }
      const activeSeed = fixedSeed ? seed : freshFpsExhibitionSeed(seed);
      return { activeSeed, simulation: new FpsLiveSimulation(blue, red, activeSeed, identity, { mapId, exhibitionMap: true, skillProfiles,
        ...(balance ? { balance: balance.overrides, balanceHash: balance.hash } : {}),
        learning:learningEnabled?{mode:'learn',model:readFpsLearning(),onRound:saveFpsLearningRound}:{mode:'frozen',model:approvedModel?.navigation},
        mechanicsLearning:learningEnabled?{model:readFpsMechanicsLearning(),onRound:saveFpsMechanicsRound}:{mode:'frozen',model:approvedModel?.combat},
        movementLearning:learningEnabled?{model:readFpsMovementLearning(),onRound:saveFpsMovementRound}:{mode:'frozen',model:approvedModel?.movement},
        // Bots remember how their smokes landed; in learn mode each round's corrections are saved to this browser.
        utilityLearning:learningEnabled?{mode:'learn',model:readFpsUtilityBrain(),onRound:saveFpsUtilityBrain}:{mode:'frozen',model:approvedModel?.utility??seedFpsUtilityBrain()},
        // Team lineages: each side plays with its own pinned, frozen learned models (and playbook).
        ...(!learningEnabled&&(teamModels||contributeTo)?{teamLearning:buildTeamLearning(mapId,teamModels,contributeTo,(team,update)=>contributions.current[team].push(update))}:{}) }) };
    },
    [mapId, blue, red, seed, identity, skillProfiles, learningEnabled, approvedModel, teamModels, contributeTo, attempt, replay, balance, fixedSeed]
  );
  const [frame, setFrame] = useState(() => simulation.snapshot());
  // Balance tests: every enemy hit's applied damage, by weapon, hit zone and armour, for the whole match.
  const hitLog = useRef<{seen:Set<number>;rows:Map<string,{weapon:string;zone:string;armored:boolean;hits:number;sum:number;min:number;max:number;range:number}>}>({seen:new Set(),rows:new Map()});
  const [hitRows, setHitRows] = useState<{weapon:string;zone:string;armored:boolean;hits:number;sum:number;min:number;max:number;range:number}[]>([]);
  useEffect(()=>{hitLog.current={seen:new Set(),rows:new Map()};setHitRows([]);},[simulation]);
  useEffect(()=>{
    if(!balance)return;
    const log=hitLog.current;let changed=false;
    for(const shot of frame.shots){
      if(shot.damage===undefined||log.seen.has(shot.id))continue;
      log.seen.add(shot.id);changed=true;
      const zone=shot.hitRegion??'body',armored=!!shot.armored,key=`${shot.weapon}|${zone}|${armored}`;
      const row=log.rows.get(key)??{weapon:shot.weapon,zone,armored,hits:0,sum:0,min:Infinity,max:0,range:0};
      row.hits++;row.sum+=shot.damage;row.min=Math.min(row.min,shot.damage);row.max=Math.max(row.max,shot.damage);row.range+=shot.range??0;
      log.rows.set(key,row);
    }
    if(changed)setHitRows([...log.rows.values()].sort((a,b)=>a.weapon.localeCompare(b.weapon)||a.zone.localeCompare(b.zone)||Number(a.armored)-Number(b.armored)));
  },[frame,balance]);
  useEffect(()=>{contributions.current={blue:[],red:[]};},[simulation]);
  const submitted = useRef<LiveFrameSource|null>(null);
  useEffect(()=>{
    if(frame.phase!=='finished'||!contributeTo||submitted.current===simulation)return;
    submitted.current=simulation;
    for(const team of ['blue','red'] as const){
      const lineage=contributeTo[team];
      if(lineage)void submitFpsMatchExperience(lineage,buildFpsMatchExperience(`live-${activeSeed}-${team}`,frame.mapId??mapId,contributions.current[team]));
    }
  },[frame.phase,contributeTo,simulation,activeSeed,frame.mapId,mapId]);
  const activeMapId: LiveMapId = frame.mapId ?? mapId;
  const mapRuntime = useMemo(() => getLiveMapRuntime(activeMapId), [activeMapId]);
  const [paused, setPaused] = useState(false);
  // The impact table is collapsed by default; its rows are only built (ten times a second) while it is open.
  const [impactOpen, setImpactOpen] = useState(false);
  const [fullscreen,setFullscreen]=useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mode, setMode] = useState<LiveCameraMode>('director');
  const [overviewCam, setOverviewCam] = useState(false);
  const [organizers,setOrganizers]=useState<FpsBroadcastOrganizer[]>([SIGNAL_CIRCUIT]);
  const [producer,setProducer]=useState<string>(()=>{
    try{return window.localStorage.getItem('hexatrick:fps-presentation')??SIGNAL_CIRCUIT.id;}catch{return SIGNAL_CIRCUIT.id;}
  });
  const presentation=fpsBroadcastPresentation(producer,organizers,activeMapId);
  const presentationStyle={'--presentation-accent':presentation.accent} as CSSProperties;
  useEffect(()=>{
    if(!isCloudPersistenceConfigured())return;
    const controller=new AbortController();
    void (async()=>{
      const published:FpsBroadcastOrganizer[]=[];
      let page=1,last=1;
      do {
        const response=await request<{data:PediaDirectory}>(`/avatarpedia/directory/organizers?page=${page}&per_page=100`,null,{signal:controller.signal});
        for(const row of response.data.items)if(row.broadcast)published.push({id:String(row.id),name:row.name,broadcast:row.broadcast});
        last=response.data.meta.last_page;page++;
      }while(page<=last);
      if(!controller.signal.aborted&&published.length)setOrganizers(published);
    })().catch(()=>{/* Keep the canonical offline organizer when the directory is unavailable. */});
    return ()=>controller.abort();
  },[]);
  const [selected, setSelected] = useState(blue[0].id);
  const [followed, setFollowed] = useState(blue[0].id);
  const [effectiveCamera, setEffectiveCamera] = useState<Exclude<LiveCameraMode, 'director'>>('cinematic');
  const [autoPipEnabled, setAutoPipEnabled] = useState(true);
  const worldMarkerNodes=useRef<(HTMLDivElement|null)[]>(Array(10).fill(null));
  const [hudOptions, setHudOptions] = useState<BroadcastHudOptions>(loadHudOptions);
  const [hudMenuOpen, setHudMenuOpen] = useState(false);
  const [camMenuOpen, setCamMenuOpen] = useState(false);
  const [toolbarMinimized, setToolbarMinimized] = useState(false);
  const [buyMenuOpen, setBuyMenuOpen] = useState(false);
  const stageControlsRef = useRef<HTMLDivElement>(null);
  const [buySideFilter, setBuySideFilter] = useState<ArmorySideFilter>('auto');
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try { return typeof window === 'undefined' || window.localStorage.getItem('hexatrick:fps-sound') !== 'off'; }
    catch { return true; }
  });
  const [musicEnabled, setMusicEnabled] = useState(() => {
    try { return window.localStorage.getItem('hexatrick:fps-music') !== 'off'; }
    catch { return true; }
  });
  const [plantPip, setPlantPip] = useState<BombPlantPipState>(EMPTY_PLANT_PIP);
  const [plantPipHudVisible, setPlantPipHudVisible] = useState(true);
  const [popoutHudVisible, setPopoutHudVisible] = useState(true);
  const [popoutKind, setPopoutKind] = useState<'none' | 'document' | 'video'>('none');
  const canvas = useRef<HTMLCanvasElement>(null);
  const host = useRef<HTMLElement>(null);
  const stageMount = useRef<HTMLDivElement>(null);
  const stageEl = useRef<HTMLDivElement>(null);
  const pipViewportEl = useRef<HTMLDivElement>(null);
  const pipVideo = useRef<HTMLVideoElement>(null);
  const pipStream = useRef<MediaStream | null>(null);
  const pipWindow = useRef<Window | null>(null);
  const rafWindow = useRef<Window>(window);
  const animId = useRef(0);
  const viewerRef = useRef<import('../fps/fpsLiveViewer').FpsLiveViewer | undefined>(undefined);
  const audioRef = useRef<FpsBroadcastAudio | null>(null);
  if(!audioRef.current)audioRef.current=new FpsBroadcastAudio();
  const audioFollowedId = useRef(blue[0].id);
  const scheduleFrameRef = useRef<(() => void) | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const workerLatestRef = useRef<LiveSnapshot | null>(null);
  const pendingDiagRef = useRef(false);
  const controls = useRef({ paused, mode, selected, autoPipEnabled, lineups: hudOptions.lineups, cutawayRoofs: hudOptions.cutawayRoofs, debugOverlays: hudOptions.debugOverlays, overviewCam, ready, error, phase:frame.phase, players:frame.players });
  controls.current = { paused, mode, selected, autoPipEnabled, lineups: hudOptions.lineups, cutawayRoofs: hudOptions.cutawayRoofs, debugOverlays: hudOptions.debugOverlays, overviewCam, ready, error, phase:frame.phase, players:frame.players };

  useEffect(()=>{viewerRef.current?.setXray(hudOptions.xray);viewerRef.current?.setCleanEnvironment(hudOptions.cleanEnvironment);},[ready,hudOptions.xray,hudOptions.cleanEnvironment]);
  const toggleHudOption = useCallback((key: keyof BroadcastHudOptions) => {
    setHudOptions(prev => {
      const next = { ...prev, [key]: !prev[key] };
      try { window.localStorage.setItem('hexatrick:fps-hud-options-v2', JSON.stringify(next)); } catch { /* Optional storage. */ }
      return next;
    });
  }, []);

  useEffect(() => {
    audioRef.current?.setMapProfile(mapRuntime.definition.audio);
    audioRef.current?.setAcousticMap(mapRuntime);
  }, [mapRuntime]);

  useEffect(() => {
    viewerRef.current?.setCutawayRoofs(hudOptions.cutawayRoofs);
  }, [ready, hudOptions.cutawayRoofs]);

  useEffect(() => {
    viewerRef.current?.setDebugOverlays(hudOptions.debugOverlays);
  }, [ready, hudOptions.debugOverlays]);

  useEffect(() => {
    viewerRef.current?.setOverview(overviewCam);
  }, [ready, overviewCam]);

  useEffect(() => {
    audioRef.current?.setEnabled(soundEnabled);
    try { window.localStorage.setItem('hexatrick:fps-sound', soundEnabled ? 'on' : 'off'); } catch { /* Local storage is optional. */ }
  }, [soundEnabled]);

  useEffect(() => () => audioRef.current?.dispose(), []);
  useEffect(() => {
    try { window.localStorage.setItem('hexatrick:fps-music', musicEnabled ? 'on' : 'off'); } catch { /* Optional. */ }
  }, [musicEnabled]);
  const previousPhase = useRef(frame.phase);
  useEffect(() => {
    const changed = previousPhase.current !== frame.phase;
    previousPhase.current = frame.phase;
    if (!soundEnabled || !musicEnabled || paused || (frame.phase !== 'post' && frame.phase !== 'finished')) {
      audioRef.current?.stopMusic();
    } else if (changed) {
      audioRef.current?.playMusic(frame.phase === 'post' ? 'round' : 'match');
    }
  }, [frame.phase, musicEnabled, paused, soundEnabled]);

  const syncPipViewport = useCallback(() => {
    const activeViewer = viewerRef.current;
    if (!activeViewer || !canvas.current || !pipViewportEl.current || !controls.current.autoPipEnabled) {
      activeViewer?.setPipViewport(null);
      return;
    }
    const vpRect = pipViewportEl.current.getBoundingClientRect();
    const canvasRect = canvas.current.getBoundingClientRect();
    activeViewer.setPipViewport(domRectToBabylonViewport(vpRect, canvasRect));
  }, []);

  const restoreStageFromDocumentPip = useCallback(() => {
    if (stageEl.current && stageMount.current && stageEl.current.parentElement !== stageMount.current) {
      stageMount.current.appendChild(stageEl.current);
      viewerRef.current?.resizeNow();
      requestAnimationFrame(() => {
        viewerRef.current?.resizeNow();
        syncPipViewport();
      });
    }
  }, [syncPipViewport]);

  const closePopout = useCallback(async () => {
    const openWin = pipWindow.current;
    pipWindow.current = null;
    restoreStageFromDocumentPip();
    if (openWin && !openWin.closed) {
      try {
        openWin.close();
      } catch {
        // Ignore cross-window close errors.
      }
    }
    if (pipStream.current) {
      for (const track of pipStream.current.getTracks()) track.stop();
      pipStream.current = null;
    }
    if (pipVideo.current) {
      pipVideo.current.srcObject = null;
    }
    if (document.pictureInPictureElement && document.pictureInPictureElement === pipVideo.current) {
      try {
        await document.exitPictureInPicture();
      } catch {
        // Ignore if PIP already closed.
      }
    }
    setPopoutKind('none');
    scheduleFrameRef.current?.();
  }, [restoreStageFromDocumentPip]);

  useEffect(() => {
    return () => {
      void closePopout();
    };
  }, [closePopout]);

  useEffect(() => {
    let disposed = false;
    let viewer: import('../fps/fpsLiveViewer').FpsLiveViewer | undefined;
    let current = simulation.snapshot(), previous = current, lastHud = 0;
    let latest=current,playbackTime=current.time;
    // The broadcast plays 0.9 s behind the simulation for smooth interpolation.
    const broadcastDelay=.9;
    const live=simulation instanceof FpsLiveSimulation?simulation:undefined;
    const history:LiveSnapshot[]=[current];
    const audioQueue:{at:number;cues:FpsAudioCue[]}[]=[];
    let last: number | undefined;
    let lastPipActive = false;
    const fixed = new FpsFixedStepClock(LIVE_FPS_STEP);
    let simWorker: Worker | null = null;
    let workerFailed = false;
    let workerPaused = false;
    let workerRequestedUntil = current.time;
    const postWorker = (msg: BroadcastWorkerRequest) => simWorker?.postMessage(msg);
    if (live && typeof Worker !== 'undefined') {
      try {
        simWorker = new Worker(new URL('../fps/fpsLiveBroadcastWorker.ts', import.meta.url), { type: 'module' });
        workerRef.current = simWorker;
        simWorker.onmessage = (event: MessageEvent<BroadcastWorkerMessage>) => {
          if (disposed) return;
          const msg = event.data;
          if (!msg) return;
          if (msg.type === 'ready') {
            latest = msg.snapshot;
            workerLatestRef.current = latest;
            history.length = 0;
            history.push(latest);
            playbackTime = latest.time;
            workerRequestedUntil = latest.time + 1.25;
          } else if (msg.type === 'frame') {
            latest = msg.snapshot;
            workerLatestRef.current = latest;
            history.push(latest);
            if (msg.cues.length) audioQueue.push({ at: latest.time, cues: msg.cues });
          } else if (msg.type === 'learning') {
            if (msg.kind === 'nav') saveFpsLearningRound(msg.payload);
            else if (msg.kind === 'mechanics') saveFpsMechanicsRound(msg.payload);
            else if (msg.kind === 'movement') saveFpsMovementRound(msg.payload);
            else if (msg.kind === 'utility') saveFpsUtilityBrain(msg.payload);
            else if (msg.kind === 'playbook') contributions.current[msg.team].push(msg.payload);
          } else if (msg.type === 'diagnostics') {
            if (pendingDiagRef.current) {
              pendingDiagRef.current = false;
              const data = { format: 'hexatrick-local-fps-diagnostics-v4', seed: activeSeed, skillProfiles,
                learning: msg.learning, snapshot: msg.snapshot };
              const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
              const link = document.createElement('a');
              link.href = url;
              link.download = `hexafrags-fps-diagnostics-${activeSeed}.json`;
              link.click();
              URL.revokeObjectURL(url);
            }
          } else if (msg.type === 'error') {
            if (history.length <= 1) {
              workerFailed = true;
              simWorker?.terminate();
              simWorker = null;
              workerRef.current = null;
            } else {
              controls.current.paused = true;
              setPaused(true);
              setError(msg.message);
            }
          }
        };
        simWorker.onerror = () => {
          if (disposed) return;
          workerFailed = true;
          simWorker?.terminate();
          simWorker = null;
          workerRef.current = null;
        };
        postWorker({
          type: 'init',
          payload: {
            mapId,
            blue,
            red,
            seed: activeSeed,
            identity,
            skillProfiles,
            ...(balance ? { balance: { hash: balance.hash, overrides: balance.overrides } } : {}),
            learningEnabled,
            approvedModel,
            teamModels,
            contributeTo,
            localModels: learningEnabled ? {
              navigation: readFpsLearning(),
              combat: readFpsMechanicsLearning(),
              movement: readFpsMovementLearning(),
              utility: readFpsUtilityBrain(),
            } : undefined,
          },
        });
      } catch {
        workerFailed = true;
        simWorker = null;
        workerRef.current = null;
      }
    }
    setFrame(current);
    setPlantPip(EMPTY_PLANT_PIP);
    setReady(false);
    setError('');
    setPaused(false);
    setNotice('');
    const visibility = () => {
      last = undefined;
      const docPipOpen = Boolean(pipWindow.current && !pipWindow.current.closed);
      if (document.hidden && !docPipOpen) {
        controls.current.paused = true;
        setPaused(true);
        setNotice('Exhibition paused while this tab is hidden. Resume when you are ready.');
      }
    };
    document.addEventListener('visibilitychange', visibility);
    import('../fps/fpsLiveViewer').then(async ({ FpsLiveViewer }) => {
      if (disposed || !canvas.current) return;
      viewer = new FpsLiveViewer(canvas.current, () => {
        controls.current.paused = true;
        setPaused(true);
        setError('The 3D graphics context was lost. Restart the exhibition to reconnect.');
      });
      viewer.setMap(current.mapId ?? mapId, true);
      audioRef.current?.prepare();
      viewer.setCutawayRoofs(controls.current.cutawayRoofs);
      viewer.setDebugOverlays(controls.current.debugOverlays);
      viewer.setOverview(controls.current.overviewCam);
      viewerRef.current = viewer;
      await viewer.prepareOperatives(current.players);
      if(disposed)return;
      setReady(true);
      last = undefined;
      const loop = (now: number) => {
        if (disposed) return;
        try {
          const docPipOpen = Boolean(pipWindow.current && !pipWindow.current.closed);
          const elapsed = last === undefined ? 0 : Math.max(0, now - last) / 1000;
          last = last === undefined ? now : Math.max(last, now);
          const activePaused = controls.current.paused || (document.hidden && !docPipOpen);
          if (simWorker && !workerFailed) {
            if (workerPaused !== activePaused) {
              workerPaused = activePaused;
              postWorker({ type: 'pause', paused: activePaused });
            }
            if (!activePaused) {
              const stepDt = Math.min(.1, elapsed);
              const target = latest.phase === 'finished' ? latest.time : Math.max(history[0].time, latest.time - broadcastDelay);
              const nextPlay = playbackTime + stepDt;
              playbackTime = latest.phase === 'finished'
                ? Math.min(latest.time, nextPlay)
                : Math.min(Math.max(target, latest.time - LIVE_FPS_STEP), nextPlay);
              if (latest.phase !== 'finished' && workerRequestedUntil < playbackTime + 1.25) {
                workerRequestedUntil = playbackTime + 1.45;
                postWorker({ type: 'pump', targetTime: workerRequestedUntil });
              }
            }
          } else if (!activePaused) {
            const workStarted=performance.now(),inTime=()=>performance.now()-workStarted<SIMULATION_FRAME_MS;
            fixed.advance(elapsed,()=>{
              if(latest.phase==='finished')return;
              if(live){if(!live.advance(inTime))return false;}else simulation.step();
              latest=simulation.snapshot();history.push(latest);
              const cues=simulation.drainAudioCues();
              if(cues.length)audioQueue.push({at:latest.time,cues});
            },4,inTime);
            playbackTime=latest.phase==='finished'?Math.min(latest.time,playbackTime+elapsed)
              // The picture runs on from what is already simulated while a slow step is being completed.
              :Math.max(history[0].time,latest.time-broadcastDelay+Math.min(broadcastDelay,SIMULATION_LATE_SECONDS,fixed.pendingSeconds));
          }
          while(history.length>1&&history[1].time<=playbackTime)history.shift();
          previous=history[0];current=history[1]??previous;
          const broadcastAlpha=current.time>previous.time?Math.max(0,Math.min(1,(playbackTime-previous.time)/(current.time-previous.time))):1;
          const result=viewer!.render(previous,current,broadcastAlpha,controls.current.mode,controls.current.selected,elapsed,controls.current.autoPipEnabled,latest,controls.current.lineups);
          for(let i=0;i<10;i++){
            const node=worldMarkerNodes.current[i],anchor=viewer!.projectedPlayerAnchors[i];
            if(!node)continue;
            const show=anchor?.visible&&node.dataset.playerId===anchor.id;
            node.style.visibility=show?'visible':'hidden';
            if(show){
              const isFocused=anchor.id===result.followedId;
              const dist=anchor.distance;
              const scale=isFocused?1:Math.max(.72,Math.min(1,1.02-Math.max(0,dist-10)*.012));
              const opacity=isFocused?1:Math.max(.62,Math.min(.92,.94-Math.max(0,dist-20)*.02));
              node.style.transform=`translate3d(${anchor.x}px,${anchor.y}px,0) scale(${scale.toFixed(3)})`;
              node.style.opacity=opacity.toFixed(2);
            }
          }
          const listener=current.players.find(player=>player.id===result.followedId)??current.players[0];
          const listenerAudio=listener?{
            id:listener.id,
            x:listener.x,
            z:listener.z,
            y:(listener.jumpY??mapRuntime.terrain.groundHeight(listener))+(listener.crouch?1.08:1.6),
            level:listener.level,
            yaw:listener.yaw,
            blinded:result.effectiveMode==='first'?listener.blinded:0,
          }:undefined;
          // Skipping ahead to live play drops sounds that would now arrive all at once.
          while(audioQueue.length&&audioQueue[0].at<playbackTime-.3)audioQueue.shift();
          while(audioQueue.length&&audioQueue[0].at<=playbackTime){
            const batch=audioQueue.shift()!;
            if(listenerAudio)for(const cue of batch.cues)audioRef.current?.play(cue,listenerAudio);
          }

          const pipChanged = result.pip.active !== lastPipActive;
          if (pipChanged || now - lastHud >= 100) {
            lastPipActive = result.pip.active;
            setFrame(current);
            setFollowed(prev => prev === result.followedId ? prev : result.followedId);
            audioFollowedId.current=result.followedId;
            setEffectiveCamera(prev => prev === result.effectiveMode ? prev : result.effectiveMode);
            setPlantPip(prev => result.pip.active ? result.pip : (prev.active ? EMPTY_PLANT_PIP : prev));
            if (!result.pip.active) viewer?.setPipViewport(null);
            lastHud = now;
          }
          const targetWin = (pipWindow.current && !pipWindow.current.closed) ? pipWindow.current : window;
          rafWindow.current = targetWin;
          animId.current = targetWin.requestAnimationFrame(loop);
        } catch (problem) {
          controls.current.paused = true;
          setPaused(true);
          setError(problem instanceof Error ? problem.message : 'The live exhibition stopped.');
        }
      };
      scheduleFrameRef.current = () => {
        if (disposed) return;
        try {
          rafWindow.current.cancelAnimationFrame(animId.current);
        } catch {
          // Ignore stale RAF handle.
        }
        const targetWin = (pipWindow.current && !pipWindow.current.closed) ? pipWindow.current : window;
        rafWindow.current = targetWin;
        animId.current = targetWin.requestAnimationFrame(loop);
      };
      rafWindow.current = (pipWindow.current && !pipWindow.current.closed) ? pipWindow.current : window;
      animId.current = rafWindow.current.requestAnimationFrame(loop);
    }).catch(problem => {
      if (!disposed) setError(problem instanceof Error ? problem.message : 'This browser could not start 3D graphics.');
    });
    return () => {
      disposed = true;
      scheduleFrameRef.current = null;
      viewerRef.current = undefined;
      if (simWorker) {
        simWorker.terminate();
        simWorker = null;
      }
      workerRef.current = null;
      workerLatestRef.current = null;
      pendingDiagRef.current = false;
      try {
        rafWindow.current.cancelAnimationFrame(animId.current);
      } catch {
        cancelAnimationFrame(animId.current);
      }
      document.removeEventListener('visibilitychange', visibility);
      viewer?.dispose();
    };
  }, [simulation]);

  useEffect(() => {
    if (!ready || !autoPipEnabled || !plantPip.active) {
      viewerRef.current?.setPipViewport(null);
      return;
    }
    syncPipViewport();
    const ro = new ResizeObserver(() => syncPipViewport());
    if (canvas.current) ro.observe(canvas.current);
    if (pipViewportEl.current) ro.observe(pipViewportEl.current);
    const activeWin = (pipWindow.current && !pipWindow.current.closed) ? pipWindow.current : window;
    activeWin.addEventListener('resize', syncPipViewport);
    return () => {
      ro.disconnect();
      activeWin.removeEventListener('resize', syncPipViewport);
    };
  }, [ready, autoPipEnabled, plantPip.active, popoutKind, hudOptions.callouts, hudOptions.playerDock, fullscreen, syncPipViewport]);

  const togglePopoutPip = async () => {
    if (popoutKind !== 'none') {
      await closePopout();
      return;
    }
    const docPip = (window as unknown as { documentPictureInPicture?: DocumentPictureInPictureApi }).documentPictureInPicture;
    if (docPip && stageEl.current) {
      try {
        setPopoutHudVisible(true);
        const win = await docPip.requestWindow({ width: 960, height: 540 });
        cloneDocumentStylesToPipWindow(document, win.document);
        win.document.title = 'HEXAFRAGS · Live Broadcast PIP';
        win.document.body.style.margin = '0';
        win.document.body.style.background = '#080c12';
        win.document.body.style.overflow = 'hidden';
        win.document.body.style.height = '100vh';
        win.document.body.className = 'live-fps__doc-pip-body';

        const wrapper = win.document.createElement('div');
        wrapper.className = 'live-fps__doc-pip-shell';
        wrapper.appendChild(stageEl.current);
        win.document.body.appendChild(wrapper);

        pipWindow.current = win;
        setPopoutKind('document');
        setNotice('');

        const onPipResize = () => {
          viewerRef.current?.resizeNow();
          syncPipViewport();
        };
        const onPageHide = () => {
          win.removeEventListener('resize', onPipResize);
          pipWindow.current = null;
          restoreStageFromDocumentPip();
          setPopoutKind('none');
          scheduleFrameRef.current?.();
        };
        win.addEventListener('resize', onPipResize);
        win.addEventListener('pagehide', onPageHide, { once: true });

        viewerRef.current?.resizeNow();
        win.requestAnimationFrame(() => {
          viewerRef.current?.resizeNow();
          syncPipViewport();
        });
        scheduleFrameRef.current?.();
        return;
      } catch (err) {
        restoreStageFromDocumentPip();
        pipWindow.current = null;
        setNotice(err instanceof Error ? err.message : 'Floating broadcast window could not be opened; trying video PIP.');
      }
    }

    const canvasEl = canvas.current as (HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }) | null;
    const videoEl = pipVideo.current;
    if (canvasEl && videoEl && document.pictureInPictureEnabled && typeof canvasEl.captureStream === 'function') {
      try {
        const stream = canvasEl.captureStream(30);
        pipStream.current = stream;
        videoEl.srcObject = stream;
        await videoEl.play();
        await videoEl.requestPictureInPicture();
        setPopoutKind('video');
        setNotice('');
        videoEl.addEventListener(
          'leavepictureinpicture',
          () => {
            if (pipStream.current) {
              for (const t of pipStream.current.getTracks()) t.stop();
              pipStream.current = null;
            }
            videoEl.srcObject = null;
            setPopoutKind('none');
          },
          { once: true },
        );
        return;
      } catch {
        if (pipStream.current) {
          for (const t of pipStream.current.getTracks()) t.stop();
          pipStream.current = null;
        }
        videoEl.srcObject = null;
      }
    }
    setNotice('Browser pop-out Picture-in-Picture is unavailable in this browser.');
  };

  const observe = useCallback((p: LivePlayer) => {
    const prevMode = controls.current.mode;
    const nextMode = prevMode === 'director' || prevMode === 'cinematic' ? 'first' : prevMode;
    if (controls.current.selected !== p.id) audioRef.current?.playControl('select');
    controls.current.selected = p.id;
    controls.current.mode = nextMode;
    audioFollowedId.current = p.id;
    setSelected(p.id);
    setFollowed(p.id);
    if (nextMode !== prevMode) {
      setMode(nextMode);
      setEffectiveCamera(nextMode === 'free' ? 'free' : nextMode === 'third' ? 'third' : 'first');
    }
    scheduleFrameRef.current?.();
  },[]);
  const togglePause = useCallback(() => {
    if(!controls.current.ready||controls.current.error||controls.current.phase==='finished')return;
    const next=!controls.current.paused;
    audioRef.current?.playControl(next ? 'pause' : 'resume');
    controls.current.paused=next;
    setPaused(next);
    setNotice('');
  },[]);
  const toggleFullscreen=useCallback(()=>{
    const target=popoutKind==='document'?stageEl.current:host.current;
    if(!target)return;
    const doc=target.ownerDocument;
    try{
      const task=doc.fullscreenElement?doc.exitFullscreen():target.requestFullscreen?.();
      if(!task){setNotice('Fullscreen is unavailable in this browser.');return;}
      void task.catch(()=>setNotice('Fullscreen is unavailable in this browser.'));
    }catch{setNotice('Fullscreen is unavailable in this browser.');}
  },[popoutKind]);

  useEffect(()=>{
    const docs=new Set([document,stageEl.current?.ownerDocument??document]);
    const onFullscreen=()=>setFullscreen([...docs].some(doc=>!!doc.fullscreenElement));
    const onKeyDown=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||event.repeat||event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
      const target=event.target as HTMLElement|null;
      if(target?.isContentEditable||target?.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]'))return;
      const key=event.key.toLowerCase(),state=controls.current;
      if(event.key==='Escape'){setBuyMenuOpen(false);setHudMenuOpen(false);setCamMenuOpen(false);return;}
      if(key==='b'){event.preventDefault();setBuyMenuOpen(value=>{const next=!value;if(next){setHudMenuOpen(false);setCamMenuOpen(false);}return next;});return;}
      if(key==='f'){event.preventDefault();toggleFullscreen();return;}
      if(!state.ready||state.error)return;
      if(event.code==='Space'){event.preventDefault();togglePause();return;}
      if(key==='x'){event.preventDefault();toggleHudOption('xray');}
      if(key==='c'){event.preventDefault();setOverviewCam(false);setMode(value=>cameraModes[(cameraModes.indexOf(value)+1)%cameraModes.length]);}
      if(key==='o'){event.preventDefault();setOverviewCam(value=>!value);}
      if(key==='p'){event.preventDefault();setAutoPipEnabled(value=>!value);}
      const slot='1234567890'.indexOf(event.key);
      if(slot>=0&&state.players[slot]?.hp>0){event.preventDefault();observe(state.players[slot]);}
    };
    for(const doc of docs){doc.addEventListener('keydown',onKeyDown);doc.addEventListener('fullscreenchange',onFullscreen);}
    onFullscreen();
    return ()=>{for(const doc of docs){doc.removeEventListener('keydown',onKeyDown);doc.removeEventListener('fullscreenchange',onFullscreen);}};
  },[popoutKind,toggleFullscreen,togglePause,observe]);
  const toggleSound = () => {
    const next=!soundEnabled;
    setSoundEnabled(next);
    audioRef.current?.setEnabled(next);
    if(next)audioRef.current?.playControl('resume');
  };
  const downloadDiagnostics = () => {
    if (workerRef.current) {
      pendingDiagRef.current = true;
      workerRef.current.postMessage({ type: 'diagnostics' } satisfies BroadcastWorkerRequest);
      return;
    }
    const data = { format: 'hexatrick-local-fps-diagnostics-v4', seed: activeSeed, skillProfiles,
      learning:simulation.learningDiagnostics(),snapshot: workerLatestRef.current ?? simulation.snapshot() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `hexafrags-fps-diagnostics-${activeSeed}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const observed = frame.players.find(p => p.id === followed) ?? frame.players[0];
  // The shot itself is seen through the optic: the bolt cycle unscopes only after the muzzle flash.
  const scopeKind = effectiveCamera==='first'&&observed.hp>0
    &&(observed.scopeState==='scoped'||(observed.scopeState==='cycling'&&frame.time-observed.lastShot<.16))
    &&(observed.equipped==='sniper'||observed.equipped==='scout')?observed.equipped:undefined;
  const ctTeam=frame.attackTeam==='red'?'blue':'red',tTeam=frame.attackTeam;
  const forceScore={blue:frame.score[ctTeam],red:frame.score[tTeam]};
  const recent = frame.events.filter(e => e.kind==='kill'&&frame.time-e.time<9).slice(-5);
  const roundOver = frame.phase === 'post' || frame.phase === 'finished';
  const aliveBlue = frame.players.filter(p => p.team === 'blue' && p.hp > 0).length;
  const aliveRed = frame.players.filter(p => p.team === 'red' && p.hp > 0).length;
  const clutchLabel = (aliveBlue === 1 && aliveRed >= 1) ? `1v${aliveRed} CLUTCH` : (aliveRed === 1 && aliveBlue >= 1) ? `1v${aliveBlue} CLUTCH` : `${aliveBlue} v ${aliveRed}`;
  const isBlueDefending = ctTeam === 'blue';
  const isRedDefending = ctTeam === 'red';
  const blueSideTitle = isBlueDefending ? 'CT FORCE' : 'T FORCE';
  const blueSideRole = isBlueDefending ? 'DEFEND' : 'ATTACK';
  const redSideTitle = isRedDefending ? 'CT FORCE' : 'T FORCE';
  const redSideRole = isRedDefending ? 'DEFEND' : 'ATTACK';

  // Dynamic AI Win Prediction Calculation (producer presentation)
  const blueAlive = frame.players.filter(p => p.team === 'blue' && p.hp > 0);
  const redAlive = frame.players.filter(p => p.team === 'red' && p.hp > 0);
  let bluePower = blueAlive.reduce((sum, p) => sum + p.hp * (p.equipped === 'sniper' ? 1.35 : p.equipped === 'rifle' ? 1.2 : 0.85), 0);
  let redPower = redAlive.reduce((sum, p) => sum + p.hp * (p.equipped === 'sniper' ? 1.35 : p.equipped === 'rifle' ? 1.2 : 0.85), 0);
  if (frame.bomb.status === 'planted') {
    if (tTeam === 'blue') bluePower *= 1.75;
    else redPower *= 1.75;
  }
  if (roundOver) {
    bluePower = frame.roundWinner === ctTeam ? 100 : 0;
    redPower = frame.roundWinner === tTeam ? 100 : 0;
  }
  const totalPower = bluePower + redPower || 1;
  const bluePct = Math.max(5, Math.min(95, Math.round((bluePower / totalPower) * 100)));
  const redPct = 100 - bluePct;

  const ctReports = (frame.teamReports ?? []).filter(r => r.team === ctTeam && frame.time - r.at < 20).slice(-5).reverse();
  const tReports = (frame.teamReports ?? []).filter(r => r.team === tTeam && frame.time - r.at < 20).slice(-5).reverse();

  const radarStaticLayers = useMemo(() => {
    const vb = mapRuntime.definition.broadcast.radarViewBox;
    const b = mapRuntime.definition.bounds;
    const rx = (x: number) => x - b.minX;
    const ry = (z: number) => b.maxZ - z;
    const rScale = vb.width / 72;
    const siteRadii = { A: mapRuntime.definition.siteRadii?.A ?? 5.5, B: mapRuntime.definition.siteRadii?.B ?? 5.5 };
    return (
      <>
        <rect x={vb.minX} y={vb.minY} width={vb.width} height={vb.height} fill="#08111beb" rx={4 * rScale} />
        {[-36, -24, -12, 0, 12, 24, 36].filter(gx => gx > b.minX && gx < b.maxX).map(gx => (
          <line key={`gx-${gx}`} x1={rx(gx)} y1={vb.minY} x2={rx(gx)} y2={vb.minY + vb.height} stroke="#14283b" strokeWidth={0.28 * rScale} />
        ))}
        {[-36, -18, 0, 18, 36].filter(gz => gz > b.minZ && gz < b.maxZ).map(gz => (
          <line key={`gz-${gz}`} x1={vb.minX} y1={ry(gz)} x2={vb.minX + vb.width} y2={ry(gz)} stroke="#14283b" strokeWidth={0.28 * rScale} />
        ))}
        {activeMapId === 'fontessa' ? (
          <>
            <rect x={rx(replay ? b.minX : Math.max(b.minX, FONTESSA_EXHIBITION_CANAL.minX))} y={ry(2.8)} width={replay ? b.maxX - b.minX : FONTESSA_EXHIBITION_CANAL.maxX - Math.max(b.minX, FONTESSA_EXHIBITION_CANAL.minX)} height={5} fill="#367f90" opacity=".82" />
            <rect x={rx(replay ? -1.6 : FONTESSA_MID_BRIDGE.minX)} y={ry(replay ? 5.6 : FONTESSA_MID_BRIDGE.maxZ)} width={replay ? 3.2 : FONTESSA_MID_BRIDGE.maxX - FONTESSA_MID_BRIDGE.minX} height={replay ? 7.8 : FONTESSA_MID_BRIDGE.maxZ - FONTESSA_MID_BRIDGE.minZ} fill="#83938b" stroke="#adc1ba" strokeWidth=".3" />
            {!replay && [FONTESSA_GARDEN_BRIDGE, ...FONTESSA_WATERSIDE_CROSSINGS].map(crossing => { const minX = Math.max(b.minX, crossing.minX); return <rect key={`crossing-${crossing.minX}`} x={rx(minX)} y={ry(2.8)} width={crossing.maxX - minX} height={5} fill="#83938b" stroke="#adc1ba" strokeWidth=".3" />; })}
            <circle cx={rx(23)} cy={ry(21)} r="2.4" fill="#1b2f3d" stroke="#487894" strokeWidth=".35" />
            <rect x={rx(-30) - 1.5} y={ry(16) - 1.5} width="3" height="4.5" fill="#18232c" stroke="#425769" strokeWidth=".3" />
            <rect x={rx(-4.75) - 1.75} y={ry(-10) - 1.5} width="3.5" height="3" fill="#152432" stroke="#3f6685" strokeWidth=".3" strokeDasharray="1 .8" />
          </>
        ) : (
          <>
            {mapRuntime.terrain.groundPatches.filter(p => p.layer !== 'upper').map((p, pi) => (
              <rect
                key={p.id ?? `patch-${pi}`}
                x={rx(p.minX)}
                y={ry(p.maxZ)}
                width={p.maxX - p.minX}
                height={p.maxZ - p.minZ}
                fill={p.stair ? '#263f54' : p.height >= 4.5 ? '#192b3d' : p.height >= 2 ? '#122130' : '#0d1924'}
                fillOpacity={p.stair ? '.9' : '.72'}
                stroke={p.stair ? '#487496' : '#1f3448'}
                strokeWidth={0.22 * rScale}
              />
            ))}
            <rect x={rx(11)} y={ry(-5)} width={34} height={18} fill="#1f5866" fillOpacity=".78" stroke="#388ea1" strokeWidth={0.25 * rScale} />
            <rect x={rx(13.5)} y={ry(14)} width={6} height={19} fill="#1f5866" fillOpacity=".78" stroke="#388ea1" strokeWidth={0.25 * rScale} />
          </>
        )}
        {(['A', 'B'] as const).map(site => {
          const pos = mapRuntime.definition.sites[site];
          const rad = siteRadii[site];
          return (
            <rect
              key={`zone-${site}`}
              x={rx(pos.x) - rad}
              y={ry(pos.z) - rad}
              width={rad * 2}
              height={rad * 2}
              rx={1.8 * rScale}
              fill="#7a2525"
              fillOpacity=".32"
              stroke="#ef4444"
              strokeWidth={0.45 * rScale}
              strokeDasharray={`${1.6 * rScale} ${1.2 * rScale}`}
            />
          );
        })}
        {activeMapId === 'fontessa' && FONTESSA_OFFICE_FLOORS.map(floor => (
          <rect key={floor.id} x={rx(floor.minX)} y={ry(floor.maxZ)} width={floor.maxX - floor.minX}
            height={floor.maxZ - floor.minZ} fill="#426d7d" stroke="#79a4ad" strokeWidth=".18" />
        ))}
        {mapRuntime.definition.solids.filter(w =>
          !(w.cutawayGroup === 'roof' && /^(bakery-|a-arcade-|a-heaven-|market-annex-)/.test(w.id))
          && !/^market-annex-(podium$|deck$|stair-sill$|rail-)/.test(w.id)
          && !w.id.includes('-arch-fill-') && !w.id.startsWith('bakery-timber-leaf-')).map(w => (
          <rect
            key={w.id}
            x={rx(w.minX)}
            y={ry(w.maxZ)}
            width={w.maxX - w.minX}
            height={w.maxZ - w.minZ}
            fill={w.cutawayGroup ? '#334e66' : '#253b50'}
            fillOpacity={w.cutawayGroup ? (hudOptions.cutawayRoofs ? '.12' : '.36') : '1'}
            stroke={w.cutawayGroup ? '#6084a3' : '#486680'}
            strokeDasharray={w.cutawayGroup ? `${1.1 * rScale} ${0.8 * rScale}` : undefined}
            strokeWidth={0.32 * rScale}
          />
        ))}
        {activeMapId === 'fontessa' && !replay && FONTESSA_TIMBER_DOOR_LEAVES.map(leaf => (
          <line key={leaf.id} x1={rx(leaf.x)} y1={ry(leaf.z)}
            x2={rx(leaf.x + leaf.dx * leaf.length)} y2={ry(leaf.z + leaf.dz * leaf.length)}
            stroke="#657882" strokeWidth={.25 * rScale} />
        ))}
        {activeMapId === 'fontessa' ? (
          <g aria-label="Fontessa elevation and stairs">
            {mapRuntime.terrain.terrainSolids.filter(w => !w.baseY && !w.cutawayGroup).map(w => (
              <rect key={w.id} x={rx(w.minX)} y={ry(w.maxZ)} width={w.maxX - w.minX} height={w.maxZ - w.minZ} fill="#426d7d" stroke="#79a4ad" strokeWidth=".18" />
            ))}
            <text x={rx(31.8)} y={ry(14) + .6} textAnchor="middle" fontSize="2" fill="#e5dfbd">↑</text>
          </g>
        ) : (
          <g aria-label="Cantilevered Control Deck upper layer">
            {mapRuntime.terrain.groundPatches.filter(p => p.layer === 'upper').map((p, ui) => (
              <rect
                key={p.id ?? `upper-${ui}`}
                x={rx(p.minX)}
                y={ry(p.maxZ)}
                width={p.maxX - p.minX}
                height={p.maxZ - p.minZ}
                fill="#234857"
                fillOpacity=".68"
                stroke="#38bdf8"
                strokeDasharray={`${1.2 * rScale} ${0.8 * rScale}`}
                strokeWidth={0.35 * rScale}
              />
            ))}
          </g>
        )}
        {activeMapId === 'fontessa' ? (
          <>
            <text x={rx(0)} y={ry(3.5)} fill="#7da1bd" fillOpacity=".7" fontSize="2.4" fontWeight="800" textAnchor="middle">MID</text>
            <text x={rx(0)} y={ry(20.5)} fill="#7da1bd" fillOpacity=".68" fontSize="2.1" fontWeight="700" textAnchor="middle">WINDOW</text>
            <text x={rx(-26)} y={ry(1.1)} fill="#9bd7e5" fillOpacity=".72" fontSize="2" fontWeight="700" textAnchor="middle">CANAL</text>
            <text x={rx(replay ? 22 : 18)} y={ry(replay ? -8.5 : 4.2)} fill="#7da1bd" fillOpacity=".8" fontSize="2" fontWeight="700" textAnchor="middle">{replay ? "APTS" : "BAKERY"}</text>
          </>
        ) : (
          mapRuntime.definition.tactical.callouts.map(c => (
            <text
              key={c.name}
              x={rx(c.x)}
              y={ry(c.z)}
              fill={c.level === 'upper' ? '#7dd3fc' : '#7da1bd'}
              fillOpacity=".7"
              fontSize={2.2 * rScale}
              fontWeight="700"
              textAnchor="middle"
            >
              {c.name.split(' (')[0].toUpperCase()}
            </text>
          ))
        )}
        {(Object.entries(mapRuntime.definition.sites) as ['A' | 'B', { x: number; z: number }][]).map(([site, p]) => {
          const sz = 5.6 * rScale;
          return (
            <g key={site}>
              <rect x={rx(p.x) - sz / 2} y={ry(p.z) - sz / 2} width={sz} height={sz} rx={1.2 * rScale} fill="#dc2626" stroke="#ffffff" strokeWidth={0.4 * rScale} />
              <text x={rx(p.x)} y={ry(p.z) + 1.6 * rScale} fill="#ffffff" fontSize={4.2 * rScale} fontWeight="900" textAnchor="middle">{site}</text>
            </g>
          );
        })}
      </>
    );
  }, [activeMapId, mapRuntime, hudOptions.cutawayRoofs]);

  useEffect(() => {
    if (!camMenuOpen) return;
    const doc = stageEl.current?.ownerDocument ?? document;
    const onPointerDown = (event: PointerEvent) => {
      if (stageControlsRef.current && !stageControlsRef.current.contains(event.target as Node)) {
        setCamMenuOpen(false);
      }
    };
    doc.addEventListener('pointerdown', onPointerDown);
    return () => doc.removeEventListener('pointerdown', onPointerDown);
  }, [camMenuOpen]);

  const selectCameraMode = useCallback((cm: LiveCameraMode) => {
    setOverviewCam(false);
    audioRef.current?.playControl('select');
    setMode(cm);
    setCamMenuOpen(false);
  }, []);

  const toggleToolbarMinimized = useCallback(() => {
    setToolbarMinimized(prev => {
      const next = !prev;
      if (next) {
        setCamMenuOpen(false);
        setHudMenuOpen(false);
      }
      return next;
    });
  }, []);

  const finished = frame.phase === 'finished';
  const toolbarButtons = useMemo(() => (
        <>
          <div className="broadcast-cam-dropdown">
            <button
              type="button"
              className={`broadcast-cam-dropdown__trigger${camMenuOpen || (!overviewCam && mode !== 'director') ? ' is-active' : ''}`}
              disabled={!ready || !!error}
              aria-haspopup="menu"
              aria-expanded={camMenuOpen}
              onClick={() => { setCamMenuOpen(v => !v); setHudMenuOpen(false); setBuyMenuOpen(false); }}
              title={`Observer camera: ${cameraLabels[mode].label} (C to cycle)`}
            >
              Cam: {cameraLabels[mode].short} <span className="broadcast-cam-dropdown__caret" aria-hidden="true">{camMenuOpen ? '▴' : '▾'}</span>
            </button>
            {camMenuOpen && (
              <div className="broadcast-cam-dropdown__menu" role="menu" aria-label="Observer camera modes">
                {cameraModes.map(cm => (
                  <button
                    key={cm}
                    type="button"
                    role="menuitemradio"
                    aria-checked={!overviewCam && mode === cm}
                    className={`broadcast-cam-dropdown__option${!overviewCam && mode === cm ? ' is-active' : ''}`}
                    onClick={() => selectCameraMode(cm)}
                  >
                    <span className="broadcast-cam-dropdown__short">{cameraLabels[cm].short}</span>
                    <span className="broadcast-cam-dropdown__desc">{cameraLabels[cm].label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button type="button" className={overviewCam ? 'is-active' : undefined} disabled={!ready||!!error} onClick={()=>{setCamMenuOpen(false);setOverviewCam(value=>!value);}} title="Toggle Full-Map Overview Camera (O)" aria-pressed={overviewCam}>
            Overview
          </button>
          <button type="button" className={hudOptions.xray?'is-active':undefined} disabled={!ready||!!error||hudOptions.cleanEnvironment} onClick={()=>toggleHudOption('xray')} aria-pressed={hudOptions.xray&&!hudOptions.cleanEnvironment} title="Occluded player silhouettes (X)">X-Ray <kbd className="broadcast-toolbar-kbd">X</kbd></button>
          <button type="button" className={paused ? 'is-paused' : undefined} disabled={!ready || !!error || finished} onClick={togglePause} title="Pause or resume (Space)" aria-pressed={paused}>
            {paused ? '▶ Resume' : '⏸ Pause'}
          </button>
          <button
            type="button"
            className={buyMenuOpen ? 'is-active' : undefined}
            aria-expanded={buyMenuOpen}
            onClick={() => { setBuyMenuOpen(v => !v); setHudMenuOpen(false); setCamMenuOpen(false); }}
            title="Show purchasable weapons & items (B)"
          >
            Buy List <kbd className="broadcast-toolbar-kbd">B</kbd>
          </button>
          <button type="button" className={hudMenuOpen ? 'is-active' : undefined} aria-expanded={hudMenuOpen} onClick={() => { setHudMenuOpen(v => !v); setBuyMenuOpen(false); setCamMenuOpen(false); }} title="Show or hide HUD elements and match options">
            Options
          </button>
          <button type="button" className={fullscreen ? 'is-active' : undefined} onClick={toggleFullscreen} title="Toggle Fullscreen (F)">
            {fullscreen ? 'Exit FS' : 'Full'}
          </button>
          <button type="button" className="broadcast-stage-controls__exit" onClick={onExit} title="Exit match">
            Exit
          </button>
        </>
  ), [ready, error, finished, overviewCam, mode, camMenuOpen, selectCameraMode, paused, togglePause, buyMenuOpen, hudMenuOpen, fullscreen, toggleFullscreen, onExit, hudOptions.xray, hudOptions.cleanEnvironment, toggleHudOption]);

  // Closed, it never changes; open, its rows follow the match.
  const impactTable = useMemo(() => (
      <details className="live-fps__impact" onToggle={event => setImpactOpen(event.currentTarget.open)}>
        <summary>Player impact beyond kills</summary>
        <p>Measured actions from this exhibition, paired with an HLTV 2.1/3.0-calibrated CS2 rating (1.00 = Tier-1 pro average) from KAST, ADR, survival, and impact.</p>
        <div className="live-fps__impact-scroll">
          <table>
            <thead>
              <tr>
                <th>Player / role</th>
                <th>CS2 Rating</th>
                <th>KAST</th>
                <th>ADR</th>
                <th>Util Dmg</th>
                <th title="5-factor smoke grade: Accuracy (25), Safety (20), Sightline Denial (25), Corridor Depth (15), Conversion (15)">Smoke Grade</th>
                <th>Headshots</th>
                <th>Opening wins / attempts</th>
                <th>Trades</th>
                <th>Deaths traded</th>
                <th>Flash assists</th>
                <th>First-shot hits</th>
                <th>Time to damage</th>
                <th>Unused utility on death</th>
                <th>Survival</th>
                <th>Plants / defuses</th>
              </tr>
            </thead>
            <tbody>
              {impactOpen && frame.players.map(p => {
                const m = p.impact;
                const completedRounds = Math.max(1, m.roundsCompleted || frame.round);
                const kastRounds = m.kastRounds ?? 0;
                const utilDmg = m.utilityDamage ?? 0;
                const cs2 = computeCs2PlayerRating({
                  rounds: completedRounds,
                  kills: p.kills,
                  deaths: p.deaths,
                  assists: p.assists ?? 0,
                  damage: m.damage,
                  kastRounds,
                  openingKills: m.openingKills,
                  tradeKills: m.tradeKills,
                  tradedDeaths: m.tradedDeaths,
                  multiKillRounds: m.multiKillRounds ?? 0,
                  clutchesWon: m.clutchesWon ?? 0,
                  flashAssists: m.flashAssists,
                  utilityDamage: utilDmg,
                  plants: m.plants,
                  defuses: m.defuses,
                  savedLostRounds: m.savedLostRounds ?? 0,
                });
                return (
                  <tr key={p.id}>
                    <th>
                      <span className={`live-fps__${p.attacking?'red':'blue'}`}>{p.name}</span>
                      <small title={p.naturalIdentity}>{p.position?FPS_POSITION_LABELS[p.position]:p.role}</small>
                    </th>
                    <td><b>{m.roundsCompleted > 0 ? cs2.rating.toFixed(2) : '—'}</b> <small>{m.roundsCompleted > 0 ? cs2.grade : ''}</small></td>
                    <td>{m.roundsCompleted > 0 ? liveImpactRate(kastRounds, m.roundsCompleted) : '—'} <small>{kastRounds}/{m.roundsCompleted}</small></td>
                    <td><b>{m.roundsCompleted > 0 ? Math.round(cs2.adr) : Math.round(m.damage)}</b> <small>{Math.round(m.damage)} total</small></td>
                    <td>{Math.round(utilDmg)} <small>{m.enemiesBlinded ?? 0} flashed</small></td>
                    <td>
                      {((m.utilityGraded ?? m.smokesGraded ?? 0) > 0) ? (() => {
                        const count = m.utilityGraded ?? m.smokesGraded ?? 1;
                        const sum = m.utilityGraded ? (m.utilityGradeSum ?? 0) : (m.smokeGradeSum ?? 0);
                        const avg = Math.round(sum / count);
                        const grade = fpsSmokeGradeFromScore(avg);
                        return <><span className={`smoke-grade-badge smoke-grade-badge--${grade.toLowerCase()}`}>{grade}</span> <b>{avg}</b> <small>({count})</small></>;
                      })() : '—'}
                    </td>
                    <td><b>{m.headshots}</b> <small>({liveImpactRate(m.headshots, m.hits)} HS)</small></td>
                    <td>{m.openingKills} / {m.openingAttempts}</td>
                    <td>{m.tradeKills}</td>
                    <td>{liveImpactRate(m.tradedDeaths, p.deaths)} <small>({m.tradedDeaths}/{p.deaths})</small></td>
                    <td>{m.flashAssists}</td>
                    <td>{liveImpactRate(m.firstShotHits, m.firstShots)} <small>({m.firstShotHits}/{m.firstShots})</small></td>
                    <td>{m.timeToDamageSamples ? `${Math.round(m.timeToDamageMs / m.timeToDamageSamples)} ms` : '—'}<small>{m.timeToDamageSamples} samples</small></td>
                    <td>{m.unusedUtilityOnDeath}</td>
                    <td>{liveImpactRate(m.roundsSurvived, m.roundsCompleted)}<small>{m.roundsCompleted} completed rounds</small></td>
                    <td>{m.plants} / {m.defuses}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {impactOpen && ((frame.utilityGrades?.length ?? frame.smokeGrades?.length ?? 0) > 0) && (
          <div className="live-fps__smoke-debrief">
            <h4>Utility throw grades ({frame.utilityGrades?.length ?? frame.smokeGrades!.length})</h4>
            <div className="live-fps__impact-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Rd</th>
                    <th>Kind</th>
                    <th>Thrower</th>
                    <th>Target</th>
                    <th>Purpose</th>
                    <th>Grade</th>
                    <th title="Landing / pop accuracy">Place</th>
                    <th title="Primary tactical impact (sightlines / blind / dmg / flush)">Impact</th>
                    <th title="Anti-self-block / team-flash / denial discipline">Disc</th>
                    <th title="Thrower & ally safety">Safe</th>
                    <th title="Post-detonation conversion payoff">Conv</th>
                    <th>Assessment</th>
                  </tr>
                </thead>
                <tbody>
                  {(frame.utilityGrades
                    ? [...frame.utilityGrades].reverse()
                    : [...frame.smokeGrades!].reverse().map(s => ({
                        id: s.id, kind: 'smoke' as const, round: s.round, attacking: s.attacking, actorName: s.actorName,
                        callout: s.callout, purpose: s.purpose, grade: s.grade, score: s.score,
                        placement: s.accuracy, impact: s.sightlineDenial, discipline: s.chokeClearance,
                        safety: s.safety, conversion: s.conversion, summary: s.summary,
                      }))
                  ).map(u => (
                    <tr key={u.id}>
                      <td>R{u.round}</td>
                      <td><b>{u.kind === 'incendiary' ? 'FIRE' : u.kind.toUpperCase()}</b></td>
                      <td><span className={`live-fps__${u.attacking ? 'red' : 'blue'}`}>{u.actorName}</span></td>
                      <td>{u.callout}</td>
                      <td>{u.purpose}</td>
                      <td><span className={`smoke-grade-badge smoke-grade-badge--${u.grade.toLowerCase()}`}>{u.grade}</span> <b>{u.score}</b></td>
                      <td>{u.placement}</td>
                      <td>{u.impact}</td>
                      <td>{u.discipline}</td>
                      <td>{u.safety}</td>
                      <td>{u.conversion}</td>
                      <td>{u.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <p>CS2 Rating is anchored at 1.00 for Tier-1 pro averages using KAST (kill, assist, survival, or traded within 3 s), ADR, impact, and anti-save-farming survival. Smoke Grade evaluates every smoke on Accuracy (25), Thrower Safety (20), Sightlines Cut (25), Own-Corridor Depth (15), and Team Conversion (15). Opening attempts count players firing before the first elimination. Headshots show total direct headshot impacts and headshot-to-hit ratio. First-shot samples start on target acquisition; damage time starts at detection. Trade counters use a 1.5-second refrag window. Flash assists require an ally's active blind. Utility damage covers HE grenades and fire.</p>
      </details>
  ), [impactOpen, impactOpen ? frame : undefined]);

  return (
    <section
      className={`live-fps ${fullscreen ? 'is-fullscreen' : ''}`}
      data-presentation={presentation.layout} data-organizer={presentation.id} style={presentationStyle}
      ref={host}
      aria-label="Hexafrags live 3D exhibition"
      data-balance-hash={pinnedBalance?.hash || 'built-in'}
      tabIndex={0}
      onPointerDownCapture={() => audioRef.current?.activate()}

    >
      {balance && <details className="live-fps__hit-log"><summary>Hit damage under {balance.label ?? 'this revision'} ({hitRows.reduce((n,r)=>n+r.hits,0)} hits)</summary>
        <table><thead><tr><th>Weapon</th><th>Zone</th><th>Armour</th><th>Hits</th><th>Mean</th><th>Min–max</th><th>Mean range</th></tr></thead><tbody>
          {hitRows.map(r=><tr key={`${r.weapon}|${r.zone}|${r.armored}`}><td>{LIVE_WEAPONS[r.weapon as LiveWeapon]?.name ?? r.weapon}</td><td>{r.zone}</td><td>{r.armored?'yes':'no'}</td><td>{r.hits}</td><td>{(r.sum/r.hits).toFixed(1)}</td><td>{r.min.toFixed(1)}–{r.max.toFixed(1)}</td><td>{(r.range/r.hits).toFixed(1)} m</td></tr>)}
        </tbody></table></details>}
      {pinnedBalance?.hash && <div className="live-fps__balance-tag" role="status" title={`Balance revision ${pinnedBalance.hash}`}>{balance?.label ?? 'Balance revision'} · {pinnedBalance.hash.slice(0, 8)}</div>}
      {/* 3D Stage Viewport with producer broadcast HUD (supports reparenting into Document PIP window) */}
      <div className="live-fps__stage-container">
        {popoutKind === 'document' && (
          <div className="live-fps__popout-placeholder" role="status">
            <strong>Broadcast popped out in floating PIP window</strong>
            <span>Main camera continues tracking kills while C4 plant PIP activates on plants.</span>
            <button type="button" onClick={() => void closePopout()}>Return broadcast to tab</button>
          </div>
        )}
        <div ref={stageMount} className="live-fps__stage-mount">
          <div ref={stageEl} className={`live-fps__stage${hudOptions.playerDock && !(popoutKind === 'document' && !popoutHudVisible) ? ' has-player-dock' : ''}`} data-presentation={presentation.layout} data-organizer={presentation.id} style={presentationStyle} onPointerDownCapture={() => audioRef.current?.activate()}>
            <div className="live-fps__camera-view">
            <canvas ref={canvas} className="live-fps__canvas" aria-label="Live 3D match." />
            {popoutKind === 'document' && <div className="live-fps__pip-controls">
              <button type="button" className="live-fps__pip-hud-toggle" onClick={() => setPopoutHudVisible(value => !value)} aria-pressed={popoutHudVisible} aria-label={popoutHudVisible ? 'Hide broadcast HUD' : 'Show broadcast HUD'}>{popoutHudVisible ? 'Hide HUD' : 'Show HUD'}</button>
              <button type="button" className="live-fps__pip-hud-toggle" onClick={toggleSound} aria-pressed={soundEnabled} aria-label={soundEnabled ? 'Mute FPS sound' : 'Enable FPS sound'}>{soundEnabled ? 'Sound On' : 'Sound Off'}</button>
            </div>}
            <div className="live-fps__stage-hud" hidden={popoutKind === 'document' && !popoutHudVisible}>
              <div className="broadcast-world-markers" aria-hidden="true" hidden={hudOptions.cleanEnvironment||(!hudOptions.nametags&&!hudOptions.headBubbles)}>
                {Array.from({length:10},(_,i)=>{const p=frame.players[i];return <div key={i} ref={node=>{worldMarkerNodes.current[i]=node;}} data-player-id={p?.id} className={`broadcast-world-marker ${p?.attacking?'is-t':'is-ct'} ${p?.id===followed?'is-focused':''}`}>
                  {p&&<WorldPlayerMarker player={p} slotLabel={String((i+1)%10)} time={frame.time} focused={p.id===followed} nametags={hudOptions.nametags} bubbles={hudOptions.headBubbles}/>}
                </div>;})}
              </div>

        {/* Top-Left Tournament Pill */}
        <div className="broadcast-series-badge">
          <span className="broadcast-series-brand">{presentation.name}</span>
          <span className="broadcast-series-divider">/</span>
          <span className="broadcast-series-event">EXHIBITION</span>
          <span className="broadcast-series-map">{mapRuntime.definition.broadcast.displayName}</span>
        </div>

        {/* In-Game Top-Right Broadcast Options & Controls */}
        <div ref={stageControlsRef} className={`broadcast-stage-controls${toolbarMinimized ? ' is-minimized' : ''}`} role="toolbar" aria-label="In-game broadcast options">
          {!toolbarMinimized && toolbarButtons}
          <button
            type="button"
            className="broadcast-stage-controls__toggle"
            onClick={toggleToolbarMinimized}
            aria-expanded={!toolbarMinimized}
            aria-label={toolbarMinimized ? 'Expand broadcast controls' : 'Minimize broadcast controls'}
            title={toolbarMinimized ? 'Show broadcast controls' : 'Hide broadcast controls'}
          >
            {toolbarMinimized ? '◂ Controls' : 'Hide ▸'}
          </button>
          {!toolbarMinimized && hudMenuOpen && (
            <div className="broadcast-hud-menu" role="dialog" aria-label="HUD display and broadcast options">
              <div className="broadcast-hud-menu__header">
                <strong>HUD &amp; Broadcast</strong>
                <button type="button" className="broadcast-hud-menu__close" onClick={() => setHudMenuOpen(false)} aria-label="Close options">×</button>
              </div>
              <div className="broadcast-hud-menu__cam-row" role="group" aria-label="Observer camera mode">
                <span className="broadcast-hud-menu__section-label">Observer Camera</span>
                <div className="broadcast-hud-menu__cam-btns">
                  {cameraModes.map(cm => (
                    <button
                      key={cm}
                      type="button"
                      className={`broadcast-cam-btn${!overviewCam && mode === cm ? ' is-active' : ''}`}
                      aria-pressed={!overviewCam && mode === cm}
                      title={cameraLabels[cm].label}
                      disabled={!ready || !!error}
                      onClick={() => selectCameraMode(cm)}
                    >
                      {cameraLabels[cm].short}
                    </button>
                  ))}
                </div>
              </div>
              <div className="broadcast-hud-menu__toggles">
                <label><input type="checkbox" checked={hudOptions.xray} onChange={()=>toggleHudOption('xray')}/> X-Ray Silhouettes (X)</label>
                <label><input type="checkbox" checked={hudOptions.nametags} onChange={()=>toggleHudOption('nametags')}/> Overhead Nametags &amp; Items</label>
                <label><input type="checkbox" checked={hudOptions.headBubbles} onChange={()=>toggleHudOption('headBubbles')}/> Overhead Mood Badges</label>
                <label><input type="checkbox" checked={hudOptions.scoreboard} onChange={() => toggleHudOption('scoreboard')} /> Scoreboard &amp; Advantage</label>
                <label><input type="checkbox" checked={hudOptions.minimap} onChange={() => toggleHudOption('minimap')} /> Minimap Radar</label>
                <label><input type="checkbox" checked={hudOptions.killfeed} onChange={() => toggleHudOption('killfeed')} /> Killfeed</label>
                <label><input type="checkbox" checked={hudOptions.callouts} onChange={() => toggleHudOption('callouts')} /> Team Callouts (CT / T)</label>
                <label><input type="checkbox" checked={hudOptions.smokeGrades} onChange={() => toggleHudOption('smokeGrades')} /> Live Utility Grades</label>
                <label><input type="checkbox" checked={hudOptions.playerDock} onChange={() => toggleHudOption('playerDock')} /> Player Dock &amp; Focus</label>
                <label><input type="checkbox" checked={hudOptions.lineups} onChange={() => toggleHudOption('lineups')} /> Grenade Lineup Lines</label>
                <label><input type="checkbox" checked={hudOptions.cutawayRoofs} onChange={() => toggleHudOption('cutawayRoofs')} /> Cutaway Roofs &amp; Overpasses</label>
                <label><input type="checkbox" checked={hudOptions.debugOverlays} onChange={() => toggleHudOption('debugOverlays')} /> Tactical Nav &amp; Drop Overlays</label>
                <label><input type="checkbox" checked={hudOptions.cleanEnvironment} onChange={() => toggleHudOption('cleanEnvironment')} /> Clean Environment (Hide Players)</label>
                <label><input type="checkbox" checked={overviewCam} onChange={() => setOverviewCam(v => !v)} /> Map Overview Cam</label>
                <label><input type="checkbox" checked={autoPipEnabled} onChange={() => setAutoPipEnabled(v => !v)} /> Bomb Plant PIP</label>
                <label><input type="checkbox" checked={soundEnabled} onChange={toggleSound} /> FPS Audio</label>
                <label><input type="checkbox" checked={musicEnabled} disabled={!soundEnabled} onChange={() => {
                  audioRef.current?.playControl('select');
                  setMusicEnabled(value => !value);
                }} /> Round music</label>
              </div>
              <div className="broadcast-hud-menu__actions">
                <label className="live-fps__presentation-select">Broadcast theme
                  <select value={presentation.id} onChange={event=>{
                    const id=fpsBroadcastPresentation(event.target.value,organizers,activeMapId).id;setProducer(id);
                    try{window.localStorage.setItem('hexatrick:fps-presentation',id);}catch{}
                  }}>{organizers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
                </label>
                <div className="broadcast-hud-menu__btn-row">
                  <button type="button" onClick={() => { setAttempt(v => v + 1); setHudMenuOpen(false); }}>New match</button>
                  <button type="button" disabled={!ready || !!error} onClick={() => void togglePopoutPip()}>{popoutKind !== 'none' ? 'Close pop-out' : 'Pop-out video'}</button>
                  <button type="button" onClick={downloadDiagnostics}>Diagnostics</button>
                </div>
                <a className="broadcast-hud-menu__link" href={pediaHref('organizers',presentation.id)}>Organizer in Hexapedia</a>
              </div>
              {frame.learning&&<span className="live-fps__learning-status" role="status">Routes · {frame.learning.rounds}r · {frame.learning.updates} upd</span>}
              <p className="live-fps__shortcut-hint"><kbd>Space</kbd> pause · <kbd>O</kbd> overview · <kbd>B</kbd> buy list · <kbd>F</kbd> full · <kbd>C</kbd> cam · <kbd>1-0</kbd> POV · <kbd>P</kbd> PIP</p>
            </div>
          )}
        </div>

        {(frame.phase==='post'&&frame.remaining>4.5||frame.phase==='finished')&&<div key={`${producer}:${frame.round}:${frame.phase}`} className={`broadcast-stinger broadcast-stinger--${frame.phase}`} role="status">
          <strong>{frame.phase==='finished'?'MATCH COMPLETE':frame.phase==='post'?presentation.round:presentation.intro}</strong>
          <small>{roundOver?`${frame.roundWinner===ctTeam?'CT FORCE':'T FORCE'} · ${frame.roundReason}`:`Round ${frame.round}`}</small>
          {frame.phase==='finished'&&<button type="button" className="broadcast-finish-exit" onClick={onExit}>Back to match setup</button>}
        </div>}

        {overviewCam && mode !== 'free' && <div className="broadcast-coverage-label">OVERVIEW · {mapRuntime.definition.broadcast.displayName.toUpperCase()}</div>}
        {mode==='free'&&hudMenuOpen&&<div className={`broadcast-coverage-label${paused?' is-below-pause':''}`} style={{pointerEvents:'none'}}>Free camera · WASD move · Q/E height · Drag to look</div>}
        {paused && ready && !error && frame.phase !== 'finished' && (
          <div className="broadcast-pause-banner" role="status" aria-live="polite">
            <span className="broadcast-pause-banner__dot">⏸</span>
            <strong>BROADCAST PAUSED</strong>
            <span className="broadcast-pause-banner__hint">Press <kbd>Space</kbd> or click to continue</span>
            <button type="button" onClick={togglePause}>Resume</button>
          </div>
        )}
        {/* Top-Center Scoreboard (producer presentation) */}
        {hudOptions.scoreboard && (
          <BroadcastScoreboard
            frame={{...frame,score:forceScore}}
            blueSideTitle={blueSideTitle}
            blueSideRole={blueSideRole}
            isBlueDefending={isBlueDefending}
            redSideTitle={redSideTitle}
            redSideRole={redSideRole}
            isRedDefending={isRedDefending}
            clutchLabel={clutchLabel}
            bluePct={bluePct}
            redPct={redPct}
            paused={paused}
          />
        )}

        {/* Enlarged Tactical Minimap Radar (Top Left below series badge) */}
        {hudOptions.minimap && (() => {
          const vb = mapRuntime.definition.broadcast.radarViewBox;
          const b = mapRuntime.definition.bounds;
          const rx = (x: number) => x - b.minX;
          const ry = (z: number) => b.maxZ - z;
          const rScale = vb.width / 72;
          return (
            <svg className="broadcast-radar" viewBox={`${vb.minX} ${vb.minY} ${vb.width} ${vb.height}`} role="img" aria-label={`${mapRuntime.definition.broadcast.displayName} tactical minimap`}>
              {radarStaticLayers}

              {/* Smokes & Fire */}
              {frame.smokes.map(s => <circle key={s.id} cx={rx(s.x)} cy={ry(s.z)} r={s.radius} fill="#cbd5e1" opacity=".52" />)}
              {frame.fires.map(f => <circle key={f.id} cx={rx(f.x)} cy={ry(f.z)} r={f.radius} fill="#f97316" opacity=".4" />)}

              {/* Released utility only; preparation never reveals a trajectory. */}
              {hudOptions.lineups && frame.grenades.map(g => {
                if (frame.time < g.releaseAt) return null;
                const stroke = g.team === frame.attackTeam ? '#fb7185' : '#60a5fa';
                const gx = rx(g.x);
                const gy = ry(g.z);
                const elapsed = Math.min(0.16, Math.max(0, frame.time - g.releaseAt));
                const tx = rx(g.x - g.vx * elapsed);
                const ty = ry(g.z - g.vz * elapsed);
                const nearDetonation = g.detonateAt - frame.time <= 0.22;
                const forecast = nearDetonation ? predictLiveGrenade(g, frame.time, mapRuntime) : undefined;
                return (
                  <g key={`grenade-line-${g.id}`} opacity=".92">
                    <line x1={tx} y1={ty} x2={gx} y2={gy} stroke={stroke} strokeWidth={0.7 * rScale} strokeDasharray={`${1.6 * rScale} ${0.9 * rScale}`} />
                    {forecast && <circle cx={rx(forecast.x)} cy={ry(forecast.z)} r={1.3 * rScale} fill="none" stroke={stroke} strokeWidth={0.48 * rScale} />}
                    <circle cx={gx} cy={gy} r={0.8 * rScale} fill="#ffffff" stroke={stroke} strokeWidth={0.4 * rScale} />
                  </g>
                );
              })}

              {/* Dropped weapons */}
              {frame.droppedWeapons?.map(w => (
                <g key={w.id}>
                  <circle cx={rx(w.x)} cy={ry(w.z)} r={1.1 * rScale} fill="#eab308" stroke="#ffffff" strokeWidth={0.25 * rScale} />
                  <text x={rx(w.x)} y={ry(w.z) + 0.4 * rScale} fill="#000000" fontSize={1.0 * rScale} fontWeight="bold" textAnchor="middle">W</text>
                </g>
              ))}

              {/* Players with strict eye-level vision cones & slot numbers */}
              {frame.players.map((p, idx) => (
                <RadarPlayer key={p.id} x={Math.round(rx(p.x) * 100) / 100} y={Math.round(ry(p.z) * 100) / 100} yaw={Math.round(p.yaw * 100) / 100} scale={rScale}
                  slot={String((idx + 1) % 10)} attacking={p.attacking} alive={p.hp > 0} observed={p.id === followed} upper={p.level === 'upper'} />
              ))}

              {/* Bomb indicator */}
              {(frame.bomb.status === 'planted' || frame.bomb.status === 'dropped') && (
                <g>
                  {frame.bomb.status === 'planted' && (frame.bomb.defusing || (frame.bomb.defuseStartedAt !== undefined && frame.time - frame.bomb.defuseStartedAt <= 1.2)) && (
                    <circle
                      cx={rx(frame.bomb.x)}
                      cy={ry(frame.bomb.z)}
                      r={4.8 * rScale}
                      fill="rgba(56, 189, 248, 0.14)"
                      stroke="#38bdf8"
                      strokeWidth={0.6 * rScale}
                      strokeDasharray={`${1.1 * rScale} ${0.8 * rScale}`}
                    />
                  )}
                  <rect x={rx(frame.bomb.x) - 1.7 * rScale} y={ry(frame.bomb.z) - 1.7 * rScale} width={3.4 * rScale} height={3.4 * rScale} rx={0.7 * rScale} fill="#facc15" stroke="#1e293b" strokeWidth={0.4 * rScale} />
                  <circle cx={rx(frame.bomb.x)} cy={ry(frame.bomb.z)} r={0.8 * rScale} fill="#ef4444" />
                </g>
              )}
            </svg>
          );
        })()}

        {/* In-Game Left Team Callouts (CT / BLUE) */}
        {hudOptions.smokeGrades && (() => {
          const roundUtils = (frame.utilityGrades ?? []).filter(u => u.round === frame.round).slice(-2).reverse();
          if (!roundUtils.length) return null;
          return (
            <aside className="broadcast-smoke-feed" aria-label="Round utility throw grades">
              <div className="broadcast-smoke-feed__head">UTILITY GRADES · R{frame.round}</div>
              <div className="broadcast-smoke-feed__list">
                {roundUtils.map(u => (
                  <div
                    key={u.id}
                    className={`broadcast-smoke-feed__item broadcast-smoke-feed__item--${u.attacking ? 'red' : 'blue'}`}
                    title={`[${u.kind.toUpperCase()}] Place ${u.placement} · Impact ${u.impact} · Disc ${u.discipline} · Safe ${u.safety} · Conv ${u.conversion}`}
                  >
                    <span className={`smoke-grade-badge smoke-grade-badge--${u.grade.toLowerCase()}`}>{u.grade}</span>
                    <div className="broadcast-smoke-feed__body">
                      <div className="broadcast-smoke-feed__top">
                        <span className={`broadcast-smoke-feed__name broadcast-smoke-feed__name--${u.attacking ? 'red' : 'blue'}`}>{u.actorName}</span>
                        <span className="broadcast-smoke-feed__callout">{u.kind === 'incendiary' ? 'FIRE' : u.kind.toUpperCase()} · {u.callout}</span>
                        <span className="broadcast-smoke-feed__score">{u.score}</span>
                      </div>
                      <div className="broadcast-smoke-feed__meta">{u.summary}</div>
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          );
        })()}

        {hudOptions.callouts && (
          <aside className="broadcast-callout-feed broadcast-callout-feed--ct" data-team={ctTeam} aria-label={`${ctTeam === 'blue' ? 'Blue' : 'Red'} CT Force in-game callouts`}>
            <CalloutHead title={`CT / ${ctTeam === 'blue' ? 'BLUE' : 'RED'} COMMS`} plan={frame.teams[ctTeam].information} teamPlan={frame.teams[ctTeam]} mapId={activeMapId} />
            <div className="broadcast-callout-feed__list">
              {ctReports.map(r => <CalloutItem key={r.id} team={ctTeam} name={r.name} reply={r.replyToName} message={r.message} age={Math.max(0, Math.floor(frame.time - r.at))} spectating={r.spectating} mapId={activeMapId} />)}
            </div>
          </aside>
        )}

        {/* Live killfeed (Top Right below controls) */}
        {hudOptions.killfeed && (
        <div className="broadcast-killfeed" aria-label="Recent frags">
          {recent.map(e => {
            if (e.kind === 'kill') {
              const killer = frame.players.find(p => p.id === e.actorId);
              const victim = frame.players.find(p => p.id === e.targetId);
              if (e.weapon === 'bomb' && victim) {
                return <div key={e.id} className="broadcast-killfeed__item"><span className="broadcast-killfeed__name broadcast-killfeed__name--neutral">C4</span><span className="broadcast-killfeed__weapon"><WeaponSilhouette weapon="bomb" /></span><span className={`broadcast-killfeed__name broadcast-killfeed__name--${victim.attacking?'red':'blue'}`}>{victim.name}</span></div>;
              }
              if (killer && victim) {
                return (
                  <div key={e.id} className="broadcast-killfeed__item">
                    <span className={`broadcast-killfeed__name broadcast-killfeed__name--${killer.attacking?'red':'blue'}`}>{killer.name}</span>
                    <span className="broadcast-killfeed__weapon">
                      <WeaponSilhouette weapon={e.weapon === 'knife' ? 'knife' : e.weapon ?? 'rifle'} />
                    </span>
                    {e.headshot && (
                      <span className="broadcast-killfeed__hs" title="Headshot">
                        <svg viewBox="0 0 16 16" width="14" height="14" fill="#ef4444">
                          <circle cx="8" cy="8" r="6" stroke="#ef4444" strokeWidth="1.5" fill="none" />
                          <line x1="8" y1="0" x2="8" y2="4" stroke="#ef4444" strokeWidth="1.5" />
                          <line x1="8" y1="12" x2="8" y2="16" stroke="#ef4444" strokeWidth="1.5" />
                          <line x1="0" y1="8" x2="4" y2="8" stroke="#ef4444" strokeWidth="1.5" />
                          <line x1="12" y1="8" x2="16" y2="8" stroke="#ef4444" strokeWidth="1.5" />
                          <circle cx="8" cy="8" r="1.5" fill="#ef4444" />
                        </svg>
                      </span>
                    )}
                    {e.wallbang&&<span className="broadcast-killfeed__modifier" title="Wall penetration"><svg viewBox="0 0 24 24" aria-label="Wallbang"><path d="M8 2v20m8-20v20M1 12h21m-5-5 5 5-5 5"/></svg></span>}
                    {e.noScope&&<span className="broadcast-killfeed__modifier" title="Unscoped sniper kill"><svg viewBox="0 0 24 24" aria-label="No scope"><circle cx="12" cy="12" r="7"/><path d="M2 2l20 20M12 1v5m0 12v5M1 12h5m12 0h5"/></svg></span>}
                    <span className={`broadcast-killfeed__name broadcast-killfeed__name--${victim.attacking?'red':'blue'}`}>{victim.name}</span>
                  </div>
                );
              }
            }
            return null;
          })}
        </div>
        )}

        {effectiveCamera==='first'&&observed.hp>0&&<FpsIncomingFire frame={frame} player={observed}/>}
        {/* In-Eye Crosshair, C4 Detonation Flash & Flashbang Blind */}
        {(() => {
          const c4 = (frame.blasts ?? []).find(b => b.kind === 'c4');
          const age = c4 ? frame.time - c4.startedAt : -1;
          if (!c4 || age < 0 || age > 0.7) return null;
          const dist = Math.hypot(c4.x - observed.x, c4.z - observed.z);
          const peak = Math.max(0.24, Math.min(0.62, 0.68 - dist * 0.008));
          const opacity = peak * Math.pow(1 - age / 0.7, 1.6);
          return opacity > 0.01 ? <div className="live-fps__blast-flash" style={{ opacity }} aria-hidden="true" /> : null;
        })()}
        {scopeKind && <div className={`live-fps__scope live-fps__scope--${scopeKind}`} aria-label={`${LIVE_WEAPONS[scopeKind].name} scope`}>
          <span className="live-fps__scope-lens"><span className="live-fps__scope-reticle" /></span>
        </div>}
        {effectiveCamera === 'first' && observed.hp > 0 && !scopeKind && !['sniper','scout'].includes(observed.equipped) && (
          <FpsCrosshair
            spreadEstimate={observed.spreadEstimate}
            recoilYaw={observed.recoilYaw}
            recoilPitch={observed.recoilPitch}
          />
        )}
        {observed.blinded > .12 && effectiveCamera === 'first' && (
          <div className="live-fps__flash" style={{ opacity: Math.min(.94, Math.pow(Math.min(1, observed.blinded / 2.2), .72)) }} aria-hidden="true" />
        )}

        {/* Right Bottom Stack: Bomb Plant PIP (when active & not observing planter) + In-Game T Team Callouts */}
        <div className="broadcast-right-bottom-stack">
          {autoPipEnabled && plantPip.active && (
            <aside className={`broadcast-pip ${plantPipHudVisible ? '' : 'broadcast-pip--hud-hidden'}`} aria-label={`Bomb plant Picture-in-Picture at Site ${plantPip.site ?? 'A'}`}>
              {plantPipHudVisible && <header className="broadcast-pip__header">
                <div className="broadcast-pip__title-group">
                  <span className={`broadcast-pip__dot ${plantPip.phase === 'planted' ? 'broadcast-pip__dot--armed' : ''}`} />
                  <span className="broadcast-pip__badge">
                    {plantPip.phase === 'planted' ? `BOMB PLANTED · SITE ${plantPip.site ?? 'A'}` : `PLANTING C4 · SITE ${plantPip.site ?? 'A'}`}
                  </span>
                </div>
                <div className="broadcast-pip__meta">
                  {plantPip.planterName && <span className="broadcast-pip__planter">{plantPip.planterName}</span>}
                  <span className="broadcast-pip__timer">
                    {plantPip.phase === 'planted'
                      ? 'ARMED'
                      : `${Math.min(plantPip.duration, plantPip.progress * plantPip.duration).toFixed(1)}s`}
                  </span>
                  <button type="button" className="broadcast-pip__hud-toggle" onClick={() => setPlantPipHudVisible(false)} aria-label="Hide bomb PIP HUD" title="Hide PIP HUD">Hide HUD</button>
                  <button
                    type="button"
                    className="broadcast-pip__close"
                    onClick={() => setAutoPipEnabled(false)}
                    aria-label="Hide bomb plant PIP"
                    title="Hide Bomb Plant PIP"
                  >
                    ×
                  </button>
                </div>
              </header>}
              <div ref={pipViewportEl} className="broadcast-pip__viewport">
                {plantPipHudVisible ? <span className="broadcast-pip__cam-label">PLANT CAM · SITE {plantPip.site ?? 'A'}</span> : <button type="button" className="broadcast-pip__hud-reveal" onClick={() => setPlantPipHudVisible(true)} aria-label="Show bomb PIP HUD">Show HUD</button>}
              </div>
              {plantPipHudVisible && <footer className="broadcast-pip__footer">
                <div className="broadcast-pip__progress-track">
                  <div
                    className={`broadcast-pip__progress-fill ${plantPip.phase === 'planted' ? 'broadcast-pip__progress-fill--armed' : ''}`}
                    style={{ width: `${Math.round(plantPip.progress * 100)}%` }}
                  />
                </div>
              </footer>}
            </aside>
          )}

          {hudOptions.callouts && (
            <aside className="broadcast-callout-feed broadcast-callout-feed--t" data-team={tTeam} aria-label={`${tTeam === 'blue' ? 'Blue' : 'Red'} T Force in-game callouts`}>
              <CalloutHead title={`T / ${tTeam === 'blue' ? 'BLUE' : 'RED'} COMMS`} plan={frame.teams[tTeam].information} teamPlan={frame.teams[tTeam]} mapId={activeMapId} />
              <div className="broadcast-callout-feed__list">
                {tReports.map(r => <CalloutItem key={r.id} team={tTeam} name={r.name} reply={r.replyToName} message={r.message} age={Math.max(0, Math.floor(frame.time - r.at))} spectating={r.spectating} mapId={activeMapId} />)}
              </div>
            </aside>
          )}
        </div>

        {buyMenuOpen && observed && (
          <BroadcastArmoryModal
            observed={observed}
            sideFilter={buySideFilter}
            onSideFilterChange={setBuySideFilter}
            onClose={() => setBuyMenuOpen(false)}
          />
        )}


        {/* Loading / Error Display */}
        {(!ready || error) && (
          <div className="live-fps__loading" role={error ? 'alert' : 'status'}>
            <h2>{error ? 'Broadcast unavailable' : 'Opening the 3D broadcast'}</h2>
            <p>{error || `Preparing ${mapRuntime.definition.broadcast.displayName}…`}</p>
            {error && <button type="button" onClick={() => setAttempt(v => v + 1)}>Restart exhibition</button>}
          </div>
        )}
            </div>
            </div>
        {/* Broadcast Bottom 10-Player Dock */}
        <div className="broadcast-bottom-dock" hidden={!hudOptions.playerDock || (popoutKind==='document'&&!popoutHudVisible)} aria-label="CT and T player dock">
          {/* Left 5: Blue Team */}
          <div className="broadcast-roster-group broadcast-roster-group--blue">
            {frame.players.filter(p => !p.attacking).map(p => (
              <BroadcastPlayerCard key={p.id} p={p} slotLabel={String((frame.players.indexOf(p) + 1) % 10)} followed={followed} onSelect={observe} />
            ))}
          </div>

          {/* Center: Active Player Detail */}
          {observed && (
            <BroadcastCenterFocusCard
              observed={observed}
              teamPlan={frame.teams[observed.team]}
              mapId={activeMapId}
            />
          )}

          {/* Right 5: Red Team */}
          <div className="broadcast-roster-group broadcast-roster-group--red">
            {frame.players.filter(p => p.attacking).map(p => (
              <BroadcastPlayerCard key={p.id} p={p} slotLabel={String((frame.players.indexOf(p) + 1) % 10)} followed={followed} onSelect={observe} />
            ))}
          </div>
        </div>

          </div>
        </div>
      </div>

      {/* Offscreen video stream carrier for fallback browser Picture-in-Picture */}
      <video
        ref={pipVideo}
        muted
        playsInline
        aria-hidden="true"
        className="live-fps__pip-video"
      />

      {/* Deep Match Impact Summary Table */}
      {impactTable}

      <footer className="live-fps__footer">
        <span>{presentation.name} presentation · {mapRuntime.definition.broadcast.displayName} · {mapRuntime.definition.broadcast.subtitle} · Local exhibition</span>
        <span>Click any player card to observe · Space: pause · O: overview · B: buy list · C: camera · P: plant PIP · 1–0: players</span>
      </footer>
      {notice && <p className="live-fps__notice" role="status">{notice}</p>}
    </section>
  );
}
