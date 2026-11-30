import { Color3, DynamicTexture, Mesh, MeshBuilder, PointLight, StandardMaterial, Texture, type Scene } from '@babylonjs/core';
import { liveBoxSurfaceUV, LIVE_SURFACE_BOX_WRAP, LIVE_SURFACE_METRES, type LiveSurface, type LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { batchStaticLiveGeometry, type LiveTintMaterials } from './fpsLiveRenderOptimization.ts';
import { buildSpillwayDioramaBase, type SpillwayDioramaContext } from './fpsSpillwayDiorama.ts';
import { buildSpillwayArchitecture, type SpillwayArchContext } from './fpsSpillwayArchitecture.ts';
import { buildSpillwayProps } from './fpsSpillwayProps.ts';

export interface SpillwaySceneryBuildResult {
  meshes: Mesh[];
  shadowCasters: Mesh[];
  cutawayMeshes: Mesh[];
  waterTextures: Texture[];
  lights: PointLight[];
  disposableMaterials: StandardMaterial[];
  disposableTextures: Texture[];
}

/**
 * Municipal European flood-management district and riverside park diorama (Spillway).
 * Constructs the complete 3D architectural environment, cutaway diorama cliff skirt, roads,
 * staircases, bridges, canal basins, buildings, vehicles, vegetation, and tactical cover.
 */
export function buildSpillwayScenery(
  scene: Scene,
  material: (color: string) => StandardMaterial,
  surfaces?: LiveSurfaceLibrary,
  tints?: LiveTintMaterials,
  options: { batch?: boolean } = {},
): SpillwaySceneryBuildResult {
  const details: Mesh[] = [];
  const cutawayMeshes: Mesh[] = [];
  const waterTextures: Texture[] = [];
  const lights: PointLight[] = [];
  const disposableMaterials: StandardMaterial[] = [];
  const disposableTextures: Texture[] = [];

  const register = <T extends Mesh>(mesh: T, cutaway = false): T => {
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    if (cutaway) cutawayMeshes.push(mesh);
    else details.push(mesh);
    return mesh;
  };

  const detailMesh = <T extends Mesh>(mesh: T, color: string, surface?: LiveSurface, cutaway = false): T => {
    mesh.material = surface && surfaces ? surfaces.material(surface, color) : material(color);
    return register(mesh, cutaway);
  };

  const box = (
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    surface?: LiveSurface,
    cutaway = false,
  ): Mesh => {
    const mesh = MeshBuilder.CreateBox(
      name,
      {
        width: w,
        height: h,
        depth: d,
        ...(surface ? { faceUV: liveBoxSurfaceUV(w, h, d, LIVE_SURFACE_METRES[surface]), wrap: LIVE_SURFACE_BOX_WRAP } : {}),
      },
      scene,
    );
    mesh.position.set(x, y, z);
    mesh.material = surface && surfaces ? surfaces.material(surface, color) : material(color);
    return register(mesh, cutaway);
  };

  const paintedSign = (
    name: string,
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg: string,
    fg: string,
    horizontal = false,
  ): Mesh => {
    const texture = new DynamicTexture(`${name}-paint`, { width: 1024, height: 256 }, scene, false);
    disposableTextures.push(texture);
    const fontPx = Math.max(42, Math.min(108, Math.floor(860 / Math.max(1, text.length * 0.65))));
    texture.drawText(text, null, Math.round(128 + fontPx * 0.35), `bold ${fontPx}px Arial`, fg, bg, true);
    const mat = new StandardMaterial(`${name}-mat`, scene);
    disposableMaterials.push(mat);
    mat.diffuseTexture = texture;
    mat.specularColor = Color3.Black();
    const panel = horizontal
      ? MeshBuilder.CreateGround(name, { width: w, height: h }, scene)
      : MeshBuilder.CreateBox(name, { width: w, height: h, depth: 0.04 }, scene);
    panel.position.set(x, y, z);
    panel.material = mat;
    panel.metadata = { castShadow: false };
    return register(panel);
  };

  const ctx: SpillwayDioramaContext = {
    scene,
    material,
    surfaces,
    register,
    detailMesh,
    box,
    waterTextures,
    addDisposableMaterial: mat => disposableMaterials.push(mat),
    addDisposableTexture: tex => disposableTextures.push(tex),
  };

  const archCtx: SpillwayArchContext = {
    ...ctx,
    lights,
    paintedSign,
  };

  const { canalWaterMat } = buildSpillwayDioramaBase(ctx);
  buildSpillwayArchitecture(archCtx);
  buildSpillwayProps(ctx, canalWaterMat);

  for (const mesh of details) {
    mesh.metadata = {
      ...(mesh.metadata ?? {}),
      castShadow: mesh.metadata?.castShadow !== false && !mesh.name.startsWith('sw-outside-'),
    };
  }
  for (const mesh of cutawayMeshes) {
    mesh.metadata = { ...(mesh.metadata ?? {}), cutaway: true, cutawayRoof: true };
    mesh.freezeWorldMatrix();
  }

  const batched = options.batch === false
    ? { meshes: details }
    : batchStaticLiveGeometry(details, undefined, tints);
  const shadowCasters = batched.meshes.filter(
    mesh =>
      mesh.metadata?.castShadow !== false &&
      !mesh.material?.name.startsWith('water:') &&
      !/lamp|tube|screen|strobe|beacon|led|foam|graffiti|site-mat/.test(mesh.material?.name ?? ''),
  );

  return {
    meshes: [...batched.meshes, ...cutawayMeshes],
    shadowCasters,
    cutawayMeshes,
    waterTextures,
    lights,
    disposableMaterials,
    disposableTextures,
  };
}
