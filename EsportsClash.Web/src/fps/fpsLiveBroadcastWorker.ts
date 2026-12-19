import type { PlayerCard } from '../types';
import type { FpsIdentityExperiment } from './fpsTypes';
import type { LiveMapId } from './fpsLiveMapTypes';
import type { FpsSkillProfile } from './fpsSkillProfile';
import type { FpsAudioCue } from './fpsBroadcastAudio';
import type { fetchApprovedLearning, FpsTeamLearning } from './fpsApprovedLearning';
import type { FpsLearningModel, FpsLearningRound } from './fpsLiveLearning';
import type { FpsMechanicsModel, FpsMechanicsRound } from './fpsLiveMechanicsLearning';
import type { FpsMovementModel, FpsMovementRound } from './fpsLiveMovementLearning';
import type { FpsUtilityBrain } from './fpsUtilityBrain';
import { seedFpsUtilityBrain } from './fpsUtilityBrainStorage';
import { FpsLiveSimulation, type FpsPlaybookUpdate, type LiveSnapshot } from './fpsLiveSimulation';

export interface BroadcastWorkerInit {
  mapId: LiveMapId;
  blue: PlayerCard[];
  red: PlayerCard[];
  seed: number;
  identity: FpsIdentityExperiment;
  skillProfiles?: Record<string, FpsSkillProfile>;
  /** Owner balance revision for a private test match. */
  balance?: { hash: string; overrides: Record<string, number | string> };
  learningEnabled: boolean;
  approvedModel?: Awaited<ReturnType<typeof fetchApprovedLearning>>;
  teamModels?: Partial<Record<'blue' | 'red', FpsTeamLearning>>;
  contributeTo?: Partial<Record<'blue' | 'red', string>>;
  localModels?: {
    navigation?: FpsLearningModel;
    combat?: FpsMechanicsModel;
    movement?: FpsMovementModel;
    utility?: FpsUtilityBrain;
  };
}

export type BroadcastWorkerRequest =
  | { type: 'init'; payload: BroadcastWorkerInit }
  | { type: 'pump'; targetTime: number }
  | { type: 'pause'; paused: boolean }
  | { type: 'diagnostics' };

export type BroadcastWorkerMessage =
  | { type: 'ready'; snapshot: LiveSnapshot }
  | { type: 'frame'; snapshot: LiveSnapshot; cues: FpsAudioCue[] }
  | { type: 'learning'; kind: 'nav'; payload: FpsLearningRound }
  | { type: 'learning'; kind: 'mechanics'; payload: FpsMechanicsRound }
  | { type: 'learning'; kind: 'movement'; payload: FpsMovementRound }
  | { type: 'learning'; kind: 'utility'; payload: FpsUtilityBrain }
  | { type: 'learning'; kind: 'playbook'; team: 'blue' | 'red'; payload: FpsPlaybookUpdate }
  | { type: 'diagnostics'; snapshot: LiveSnapshot; learning: ReturnType<FpsLiveSimulation['learningDiagnostics']> }
  | { type: 'error'; message: string };

let sim: FpsLiveSimulation | undefined;
let lastTime = 0;
let lastPhase: LiveSnapshot['phase'] = 'freeze';
let targetTime = 0;
let paused = false;
let pumpTimer: ReturnType<typeof setTimeout> | undefined;

const post = (msg: BroadcastWorkerMessage) => {
  (self as unknown as { postMessage: (data: BroadcastWorkerMessage) => void }).postMessage(msg);
};

function buildWorkerTeamLearning(
  mapId: LiveMapId,
  teamModels: BroadcastWorkerInit['teamModels'],
  contributeTo: BroadcastWorkerInit['contributeTo'],
) {
  return Object.fromEntries((['blue', 'red'] as const).flatMap(team => {
    const models = teamModels?.[team]?.models;
    const other = team === 'blue' ? 'red' : 'blue';
    const opponent = teamModels?.[other]?.lineage ?? contributeTo?.[other];
    const contributes = !!contributeTo?.[team];
    if (!models && !contributes) return [];
    return [[team, {
      ...(models ? {
        learning: { mode: 'frozen' as const, model: models.navigation },
        mechanicsLearning: { mode: 'frozen' as const, model: models.combat },
        movementLearning: { mode: 'frozen' as const, model: models.movement },
        utilityLearning: { mode: 'frozen' as const, model: models.utility ?? seedFpsUtilityBrain() },
      } : {}),
      ...(models?.playbooks?.[mapId] || contributes ? {
        playbook: {
          mode: 'frozen' as const,
          model: models?.playbooks?.[mapId],
          opponents: models?.opponents,
          ...(opponent ? { opponent } : {}),
          ...(contributes ? { onRound: (update: FpsPlaybookUpdate) => post({ type: 'learning', kind: 'playbook', team, payload: update }) } : {}),
        },
      } : {}),
    }]];
  }));
}

function schedulePump(): void {
  if (pumpTimer !== undefined || !sim || paused) return;
  pumpTimer = setTimeout(runPump, 0);
}

function runPump(): void {
  pumpTimer = undefined;
  if (!sim || paused) return;
  try {
    const started = performance.now();
    let steps = 0;
    while (lastPhase !== 'finished' && lastTime < targetTime && steps < 8) {
      sim.step();
      const snapshot = sim.snapshot();
      lastTime = snapshot.time;
      lastPhase = snapshot.phase;
      const cues = sim.drainAudioCues();
      post({ type: 'frame', snapshot, cues });
      steps++;
      if (performance.now() - started >= 14) break;
    }
    if (lastPhase !== 'finished' && lastTime < targetTime && !paused) {
      schedulePump();
    }
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : 'Simulation worker failed.' });
  }
}

self.addEventListener('message', (event: MessageEvent<BroadcastWorkerRequest>) => {
  const msg = event.data;
  if (!msg) return;
  if (msg.type === 'init') {
    try {
      const p = msg.payload;
      paused = false;
      sim = new FpsLiveSimulation(p.blue, p.red, p.seed, p.identity, {
        mapId: p.mapId,
        exhibitionMap: true,
        skillProfiles: p.skillProfiles,
        ...(p.balance ? { balance: p.balance.overrides, balanceHash: p.balance.hash } : {}),
        learning: p.learningEnabled
          ? { mode: 'learn', model: p.localModels?.navigation, onRound: round => post({ type: 'learning', kind: 'nav', payload: round }) }
          : { mode: 'frozen', model: p.approvedModel?.navigation },
        mechanicsLearning: p.learningEnabled
          ? { model: p.localModels?.combat, onRound: round => post({ type: 'learning', kind: 'mechanics', payload: round }) }
          : { mode: 'frozen', model: p.approvedModel?.combat },
        movementLearning: p.learningEnabled
          ? { model: p.localModels?.movement, onRound: round => post({ type: 'learning', kind: 'movement', payload: round }) }
          : { mode: 'frozen', model: p.approvedModel?.movement },
        utilityLearning: p.learningEnabled
          ? { mode: 'learn', model: p.localModels?.utility, onRound: brain => post({ type: 'learning', kind: 'utility', payload: brain }) }
          : { mode: 'frozen', model: p.approvedModel?.utility ?? seedFpsUtilityBrain() },
        ...(!p.learningEnabled && (p.teamModels || p.contributeTo)
          ? { teamLearning: buildWorkerTeamLearning(p.mapId, p.teamModels, p.contributeTo) }
          : {}),
      });
      const snapshot = sim.snapshot();
      lastTime = snapshot.time;
      lastPhase = snapshot.phase;
      targetTime = snapshot.time + 1.25;
      post({ type: 'ready', snapshot });
      schedulePump();
    } catch (err) {
      post({ type: 'error', message: err instanceof Error ? err.message : 'Could not initialize simulation worker.' });
    }
    return;
  }
  if (msg.type === 'pause') {
    paused = msg.paused;
    if (paused && pumpTimer !== undefined) {
      clearTimeout(pumpTimer);
      pumpTimer = undefined;
    } else if (!paused && sim && lastPhase !== 'finished' && lastTime < targetTime) {
      schedulePump();
    }
    return;
  }
  if (msg.type === 'pump') {
    if (msg.targetTime > targetTime) targetTime = msg.targetTime;
    if (!paused && sim && lastPhase !== 'finished' && lastTime < targetTime) {
      schedulePump();
    }
    return;
  }
  if (msg.type === 'diagnostics' && sim) {
    post({ type: 'diagnostics', snapshot: sim.snapshot(), learning: sim.learningDiagnostics() });
  }
});
