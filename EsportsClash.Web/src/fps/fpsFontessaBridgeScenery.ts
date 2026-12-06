import { MeshBuilder, Vector3, type Scene } from '@babylonjs/core';
import { FONTESSA_MID_BRIDGE as bridge, FONTESSA_MID_TREADS, FONTESSA_MID_VAULTS } from './fpsFontessaMidBridge.ts';
import { MeshDraft } from './fpsVillageMeshDraft.ts';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import type { LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { buildFontessaCraft } from './fpsFontessaCraft.ts';

export function buildFontessaBridgeScenery(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary): void {
  const { box, detail } = b, craft = buildFontessaCraft(scene, b, surfaces);
  const width = bridge.maxX - bridge.minX, deckLength = bridge.maxZ - bridge.minZ;
  const flatUV: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const [bay, vault] of FONTESSA_MID_VAULTS.entries()) {
    const vaultMesh = new MeshDraft();
    const half = (vault.maxZ - vault.minZ) / 2, center = vault.minZ + half;
    const crown = bridge.deck - .16;
    const at = (x: number, t: number) => ({
      x, y: vault.spring + Math.sin(t) * vault.rise, z: center - Math.cos(t) * half,
    });
    for (let i = 0; i < 40; i++) {
      const t = i * Math.PI / 40, next = (i + 1) * Math.PI / 40, mid = (t + next) / 2;
      const a = at(bridge.minX, t), c = at(bridge.minX, next);
      const ny = -Math.sin(mid) * half, nz = Math.cos(mid) * vault.rise;
      const length = Math.hypot(ny, nz);
      vaultMesh.quad([a, { ...a, x: bridge.maxX }, { ...c, x: bridge.maxX }, c],
        { x: 0, y: ny / length, z: nz / length },
        [[0, a.z / 2], [width / 2, a.z / 2], [width / 2, c.z / 2], [0, c.z / 2]]);
      for (const side of [-1, 1]) {
        const x = side * bridge.maxX;
        vaultMesh.quad([{ ...a, x }, { ...c, x }, { x, y: crown, z: c.z }, { x, y: crown, z: a.z }],
          { x: side, y: 0, z: 0 }, [[a.z / 2, a.y / 2], [c.z / 2, c.y / 2], [c.z / 2, crown / 2], [a.z / 2, crown / 2]]);
      }
    }
    // The deck covers the crown. End faces close the vault into its piers.
    vaultMesh.quad([
      { x: bridge.minX, y: crown, z: vault.minZ }, { x: bridge.maxX, y: crown, z: vault.minZ },
      { x: bridge.maxX, y: crown, z: vault.maxZ }, { x: bridge.minX, y: crown, z: vault.maxZ },
    ], { x: 0, y: 1, z: 0 }, flatUV);
    for (const side of [-1, 1]) {
      const z = side < 0 ? vault.minZ : vault.maxZ;
      vaultMesh.quad([
        { x: bridge.minX, y: vault.spring, z }, { x: bridge.maxX, y: vault.spring, z },
        { x: bridge.maxX, y: crown, z }, { x: bridge.minX, y: crown, z },
      ], { x: 0, y: 0, z: side }, flatUV);
    }
    craft.surface(vaultMesh.build(`bridge-barrel-vault-${bay}`, scene), 'stone', '#a99575');
    for (const side of [-1, 1]) {
      const x = side * bridge.maxX;
      for (let i = 0; i < 21; i++) {
        const t = (i + .5) * Math.PI / 21, p = at(x, t);
        const angle = Math.atan2(Math.cos(t) * vault.rise, Math.sin(t) * half);
        const pitch = Math.hypot(Math.cos(t) * vault.rise, Math.sin(t) * half) * Math.PI / 21;
        const key = i === 10, offset = key ? .14 : .095;
        const stone = box(`bridge-voussoir-${bay}-${side}-${i}`, x + side * .036,
          p.y + offset * Math.cos(angle), p.z - offset * Math.sin(angle), .25, key ? .34 : .26,
          pitch - .014, key ? '#dfcbb0' : i % 3 ? '#bfa888' : '#ceb99b');
        stone.rotation.x = -angle;
        if (surfaces) stone.material = surfaces.material('stone', key ? '#dfcbb0' : '#cbb797');
      }
    }
  }
  // Weathered Venetian dark-oak deck planks & carved stone curb stringers contrasting with the cobbles.
  const planks = ['#7c5c40', '#8b6848', '#735439', '#846243', '#6e5037'];
  for (let row = 0; row < 24; row++) {
    const z = bridge.minZ + (row + .5) * deckLength / 24;
    const plank = box(`bridge-oak-deck-${row}`, 0, bridge.deck + .008, z,
      width - .08, .022, deckLength / 24 - .016, planks[(row * 3) % planks.length]);
    if (surfaces) plank.material = surfaces.material('timber', planks[(row * 3) % planks.length]);
    plank.metadata = { castShadow: false };
  }
  for (const tread of FONTESSA_MID_TREADS) {
    const z = tread.id!.includes('-south-') ? tread.minZ : tread.maxZ;
    box(`${tread.id}-oak-nosing`, 0, tread.height - .018, z, width + .02, .052, .09, '#5e4531');
    box(`${tread.id}-brass-strip`, 0, tread.height + .01, z + (tread.id!.includes('-south-') ? .035 : -.035),
      width - .1, .01, .028, '#b59960').metadata = { castShadow: false };
  }
  for (const side of [-1, 1]) {
    const x = side * (bridge.maxX + .15);
    box(`bridge-ledge-course-${side}`, x, bridge.deck - .04, (bridge.maxZ + bridge.minZ) / 2,
      .38, .15, deckLength + .12, '#d1bd9c');
    // Open Venetian wrought-iron scrollwork balustrade along the central span (clear sight to canal water).
    box(`bridge-curb-coping-${side}`, x, bridge.deck + .29, (bridge.maxZ + bridge.minZ) / 2,
      .34, .07, deckLength, '#d4c1a0');
    const railMidY = (bridge.deck + .32 + bridge.parapet - .06) / 2;
    const picketH = bridge.parapet - (bridge.deck + .32) - .06;
    craft.surface(MeshBuilder.CreateTube(`bridge-iron-toprail-${side}`, {
      path: [new Vector3(x, bridge.parapet - .02, bridge.minZ), new Vector3(x, bridge.parapet - .02, bridge.maxZ)],
      radius: .048, tessellation: 8,
    }, scene), 'metal', '#36453e');
    for (let i = 0; i < 15; i++) {
      const pz = bridge.minZ + .34 + (deckLength - .68) * i / 14;
      box(`bridge-iron-picket-${side}-${i}`, x, railMidY, pz, .032, picketH, .032, '#3d4c43');
      if (i < 14 && i % 2 === 0) {
        const ring = detail(MeshBuilder.CreateTorus(`bridge-scroll-ring-${side}-${i}`, {
          diameter: .26, thickness: .028, tessellation: 14,
        }, scene), '#44554b');
        ring.rotation.z = Math.PI / 2;
        ring.position.set(x, railMidY, pz + (deckLength - .68) / 28);
      }
    }
    // Overflowing Mediterranean terracotta flower boxes mounted on the central span rail.
    const boxZ = (bridge.minZ + bridge.maxZ) / 2;
    box(`bridge-flowerbox-${side}`, x + side * .16, bridge.deck + .58, boxZ, .24, .22, 1.32, '#aa6c4e');
    craft.planting(`bridge-flowers-${side}`, x + side * .16, bridge.deck + .71, boxZ, .18, 1.18, 28);

    // Raked wrought-iron handrails and pickets descending both stepped approaches.
    for (const [end, treads] of [
      ['south', FONTESSA_MID_TREADS.slice(0, 4)],
      ['north', FONTESSA_MID_TREADS.slice(4)],
    ] as const) {
      const rail = treads.map(tread => new Vector3(x, tread.height + .92, (tread.minZ + tread.maxZ) / 2));
      craft.surface(MeshBuilder.CreateTube(`bridge-raked-handrail-${side}-${end}`,
        { path: rail, radius: .05, tessellation: 8 }, scene), 'metal', '#37463f');
      for (const [i, tread] of treads.entries()) {
        const z = (tread.minZ + tread.maxZ) / 2;
        box(`bridge-stair-curb-cap-${side}-${end}-${i}`, x, tread.height + .24, z,
          .32, .065, tread.maxZ - tread.minZ - .014, '#cfc0a0');
        box(`bridge-stair-iron-baluster-${side}-${end}-${i}`, x, tread.height + .58, z, .036, .66, .036, '#3d4c43');
      }
    }
    // Carved Istrian-stone bridge piers with warm cast-iron Venetian globe streetlamps at the four corners.
    for (const [i, z] of [bridge.minZ + .08, bridge.maxZ - .08].entries()) {
      const foot = bridge.parapet + .04;
      box(`bridge-corner-pier-${side}-${i}`, x, bridge.deck + .46, z, .38, .92, .42, '#c8b698');
      box(`bridge-corner-pier-cap-${side}-${i}`, x, foot, z, .46, .11, .50, '#d8c5a4');
      box(`bridge-lamp-stem-${side}-${i}`, x, foot + .34, z, .065, .58, .065, '#35433c');
      box(`bridge-lamp-collar-${side}-${i}`, x, foot + .64, z, .18, .05, .18, '#35433c');
      const globe = detail(MeshBuilder.CreateSphere(`bridge-lamp-globe-${side}-${i}`, {
        diameter: .31, segments: 12,
      }, scene), '#ebd094');
      globe.position.set(x, foot + .79, z);
      const finial = detail(MeshBuilder.CreateCylinder(`bridge-lamp-finial-${side}-${i}`, {
        height: .13, diameterTop: .02, diameterBottom: .22, tessellation: 8,
      }, scene), '#38463e');
      finial.position.set(x, foot + .98, z);
    }
  }
  craft.flush();
}
