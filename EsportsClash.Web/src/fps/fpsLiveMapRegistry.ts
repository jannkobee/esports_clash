import type { LiveMapDefinition, LiveMapId, LiveMapRuntime } from './fpsLiveMapTypes.ts';
import { getFontessaExhibitionRuntime, FONTESSA_MAP_DEFINITION, FONTESSA_MAP_RUNTIME } from './fpsLiveMap.ts';
import { SPILLWAY_MAP_DEFINITION, SPILLWAY_MAP_RUNTIME } from './fpsSpillwayMap.ts';

export const LIVE_MAP_DEFINITIONS: Readonly<Record<LiveMapId, LiveMapDefinition>> = Object.freeze({
  fontessa: FONTESSA_MAP_DEFINITION,
  spillway: SPILLWAY_MAP_DEFINITION,
});

export const LIVE_MAP_RUNTIMES: Readonly<Record<LiveMapId, LiveMapRuntime>> = Object.freeze({
  fontessa: FONTESSA_MAP_RUNTIME,
  spillway: SPILLWAY_MAP_RUNTIME,
});

export const ENABLED_LIVE_MAP_IDS: readonly LiveMapId[] = Object.freeze(['fontessa']);

export function isLiveMapEnabled(mapId: LiveMapId): boolean {
  return ENABLED_LIVE_MAP_IDS.includes(mapId);
}

export function getLiveMapDefinition(mapId: LiveMapId = 'fontessa'): LiveMapDefinition {
  return LIVE_MAP_DEFINITIONS[mapId] ?? FONTESSA_MAP_DEFINITION;
}

export function getLiveMapRuntime(mapId: LiveMapId = 'fontessa', exhibition = false): LiveMapRuntime {
  if (exhibition && mapId === 'fontessa') return getFontessaExhibitionRuntime();
  return LIVE_MAP_RUNTIMES[mapId] ?? LIVE_MAP_RUNTIMES.fontessa;
}

export function listLiveMaps(): readonly LiveMapDefinition[] {
  return ENABLED_LIVE_MAP_IDS.map(id => LIVE_MAP_DEFINITIONS[id]);
}
