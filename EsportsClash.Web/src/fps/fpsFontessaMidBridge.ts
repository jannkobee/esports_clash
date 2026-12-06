import type { LiveSolid } from './fpsLiveMapTypes.ts';
import type { GroundPatch } from './fpsLiveTerrain.ts';

export const FONTESSA_MID_BRIDGE = {
  minX: -2.36, maxX: 2.36, minZ: -2.2, maxZ: 2.8,
  southFoot: -5.8, northFoot: 6.4, deck: .72, parapet: 1.58,
};

const bridge = FONTESSA_MID_BRIDGE;
const stoneTrim = '#cbb896';
const oakDeck = '#7f5e41';

export const FONTESSA_MID_TREADS: GroundPatch[] = ['south', 'north'].flatMap(end =>
  Array.from({ length: 4 }, (_, i) => {
    const from = end === 'south' ? bridge.southFoot : bridge.maxZ;
    return {
      id: `mid-bridge-${end}-stair-${i}`, minX: bridge.minX, maxX: bridge.maxX,
      minZ: from + i * .9, maxZ: from + (i + 1) * .9,
      height: (end === 'south' ? i + 1 : 4 - i) * .18, stair: true,
      solidColor: oakDeck, surface: 'wood' as const,
      solidBaseY: 0,
    };
  }));

export const FONTESSA_MID_VAULTS = [
  { minZ: bridge.minZ, maxZ: bridge.maxZ, spring: -2.04, rise: 2.42 },
] as const;

export function fontessaBridgeArchHeight(span: typeof FONTESSA_MID_VAULTS[number], z: number): number {
  const factor = (2 * z - span.minZ - span.maxZ) / (span.maxZ - span.minZ);
  return span.spring + span.rise * Math.sqrt(Math.max(0, 1 - factor * factor));
}

export const FONTESSA_MID_BRIDGE_PATCHES: GroundPatch[] = [
  ...FONTESSA_MID_TREADS,
  { id: 'mid-bridge-deck', minX: bridge.minX, maxX: bridge.maxX, minZ: bridge.minZ,
    maxZ: bridge.maxZ, height: bridge.deck, suspended: true, surface: 'wood', solidColor: oakDeck },
];

export const FONTESSA_MID_BRIDGE_MASONRY: LiveSolid[] = [
  ...FONTESSA_MID_VAULTS.flatMap((span, bay) => Array.from({ length: 24 }, (_, i) => {
    const step = (span.maxZ - span.minZ) / 24;
    const minZ = span.minZ + i * step, maxZ = minZ + step;
    return {
      id: `mid-bridge-vault-${bay}-${i}`, minX: bridge.minX, maxX: bridge.maxX, minZ, maxZ,
      baseY: fontessaBridgeArchHeight(span, (minZ + maxZ) / 2), height: bridge.deck - .16,
      color: '#a99375', surface: 'stone' as const,
    };
  })),
  ...[-1, 1].flatMap(side => {
    const x = side * (bridge.maxX + .15);
    return [
      { id: `mid-bridge-parapet-${side}`, minX: x - .14, maxX: x + .14,
        minZ: bridge.minZ, maxZ: bridge.maxZ, baseY: bridge.deck, height: bridge.deck + .28,
        color: stoneTrim, surface: 'stone' as const },
      { id: `mid-bridge-balustrade-rail-${side}`, minX: x - .07, maxX: x + .07,
        minZ: bridge.minZ, maxZ: bridge.maxZ, baseY: bridge.parapet - .1, height: bridge.parapet,
        color: '#374740', surface: 'metal' as const },
      ...FONTESSA_MID_TREADS.map(p => ({ id: `${p.id}-parapet-${side}`, minX: x - .13, maxX: x + .13,
          minZ: p.minZ, maxZ: p.maxZ, baseY: p.solidBaseY, height: p.height + .24, color: stoneTrim,
          surface: 'stone' as const })),
    ];
  }),
];
