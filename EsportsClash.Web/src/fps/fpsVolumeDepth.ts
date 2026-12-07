import { Constants, Mesh, StandardMaterial, Vector3, VertexBuffer, VertexData, type AbstractMesh, type BaseTexture, type Camera, type Effect, type Scene, type ShaderMaterial } from '@babylonjs/core';

/**
 * How far away the solid world is at each pixel, for volumes that must stop at it: smoke ends softly at a wall and lets
 * what is close to the eye show through.
 *
 * The map is merged into one unseen mesh, so this pass costs one draw plus the operatives standing in smoke, and it runs
 * only for a camera that can see a volume.
 */
export class LiveVolumeDepth {
  readonly supported: boolean;
  private readonly scene: Scene;
  private proxy?: Mesh;
  private proxyMaterial?: StandardMaterial;
  private toggled: Mesh[] = [];
  private enabled = new Set<Camera>();
  private resolutionScale = 1;
  /**
   * Smoke nearer to a camera than this is not drawn, in metres. A camera that trails a player uses it to see that
   * player when both stand in smoke; what lies beyond the player stays as hidden as it is to them.
   */
  readonly clearNear = new Map<Camera, number>();

  constructor(scene: Scene) {
    this.scene = scene;
    const engine = scene.getEngine(), caps = engine.getCaps();
    this.supported = 'webGLVersion' in engine && Number(engine.webGLVersion) > 1 && Boolean(caps.textureHalfFloatRender);
  }

  /** Allows adaptive render quality to lower the depth-prepass fillrate (e.g. 0.5x on slower GPUs). */
  setResolutionScale(scale: number): void {
    this.resolutionScale = Number.isFinite(scale) ? Math.max(0.5, Math.min(1, scale)) : 1;
  }

  getResolutionScale(): number {
    return this.resolutionScale;
  }

  /**
   * The map's solid pieces. `toggled` ones (cutaway roofs) stay separate, so hiding one hides it here too. Only what lies
   * within `bounds` is kept: smoke never reaches the scenery outside the play area, so it has nothing to end against there.
   */
  setStatic(meshes: readonly Mesh[], toggled: readonly Mesh[], bounds?: { minX: number; maxX: number; minZ: number; maxZ: number }): void {
    this.clearStatic();
    if (!this.supported) return;
    const solid = (mesh: Mesh) => !mesh.isDisposed() && mesh.getTotalVertices() > 0 && mesh.isVisible && mesh.material && !mesh.infiniteDistance
      && !mesh.material.needAlphaBlending() && !mesh.material.disableDepthWrite && !mesh.metadata?.skipVolumeDepth
      && !/sky|dome|atmosphere|backdrop|cloud|fontessa-leaves/.test(mesh.name);
    const skip = new Set(toggled), parts = meshes.filter((mesh) => !skip.has(mesh) && !mesh.skeleton && mesh.isEnabled() && solid(mesh));
    this.toggled = toggled.filter(solid);
    let vertices = 0, count = 0;
    for (const mesh of parts) { vertices += mesh.getTotalVertices(); count += mesh.getTotalIndices(); }
    const positions = new Float32Array(vertices * 3), indices = new Uint32Array(count);
    let v = 0, n = 0;
    for (const mesh of parts) {
      const from = mesh.getVerticesData(VertexBuffer.PositionKind), list = mesh.getIndices();
      if (!from || !list) continue;
      const m = mesh.computeWorldMatrix(true).m, total = from.length / 3, world = new Float32Array(from.length), at = new Int32Array(total).fill(-1), inside = new Uint8Array(total);
      for (let k = 0; k < total; k++) {
        const x = from[k * 3], y = from[k * 3 + 1], z = from[k * 3 + 2];
        const wx = world[k * 3] = x * m[0] + y * m[4] + z * m[8] + m[12], wz = world[k * 3 + 2] = x * m[2] + y * m[6] + z * m[10] + m[14];
        world[k * 3 + 1] = x * m[1] + y * m[5] + z * m[9] + m[13];
        inside[k] = !bounds || (wx > bounds.minX && wx < bounds.maxX && wz > bounds.minZ && wz < bounds.maxZ) ? 1 : 0;
      }
      const keep = (k: number) => {
        if (at[k] < 0) { at[k] = v / 3; positions[v++] = world[k * 3]; positions[v++] = world[k * 3 + 1]; positions[v++] = world[k * 3 + 2]; }
        return at[k];
      };
      for (let i = 0; i + 2 < list.length; i += 3) {
        const a = list[i], b = list[i + 1], c = list[i + 2];
        // A big triangle can span the area with every corner outside it; those are ground and long walls, so keep them.
        const spans = Math.max(Math.abs(world[a * 3] - world[b * 3]), Math.abs(world[b * 3] - world[c * 3]), Math.abs(world[a * 3 + 2] - world[b * 3 + 2]), Math.abs(world[b * 3 + 2] - world[c * 3 + 2])) > 8;
        if (!spans && !inside[a] && !inside[b] && !inside[c]) continue;
        indices[n++] = keep(a); indices[n++] = keep(b); indices[n++] = keep(c);
      }
    }
    const proxy = new Mesh('volume-depth-proxy', this.scene), data = new VertexData();
    data.positions = positions.slice(0, v); data.indices = indices.slice(0, n);
    data.applyToMesh(proxy);
    this.proxyMaterial = new StandardMaterial('volume-depth-proxy', this.scene);
    this.proxyMaterial.backFaceCulling = false;
    proxy.material = this.proxyMaterial;
    proxy.isPickable = false; proxy.receiveShadows = false;
    // No camera draws it; only the depth pass, which is handed its meshes by name, does.
    proxy.layerMask = 0;
    proxy.freezeWorldMatrix();
    this.proxy = proxy;
  }

  /** Runs the pass for the cameras that need it this frame and for no others. `near` are the operatives in or by smoke. */
  update(cameras: readonly Camera[], near: readonly AbstractMesh[]): void {
    for (const camera of this.enabled) if (!cameras.includes(camera)) this.scene.enableDepthRenderer(camera).enabled = false;
    this.enabled.clear();
    if (!this.supported || !this.proxy) return;
    const engine = this.scene.getEngine();
    const width = Math.max(1, Math.round(engine.getRenderWidth(true) * this.resolutionScale));
    const height = Math.max(1, Math.round(engine.getRenderHeight(true) * this.resolutionScale));
    for (const camera of cameras) {
      const renderer = this.scene.enableDepthRenderer(camera, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, true), map = renderer.getDepthMap();
      renderer.useOnlyInActiveCamera = true;
      renderer.enabled = true;
      const size = map.getSize();
      if (size.width !== width || size.height !== height) map.resize({ width, height });
      map.renderList = [this.proxy, ...this.toggled.filter((mesh) => mesh.isEnabled()), ...near];
      this.enabled.add(camera);
    }
  }

  /** The distance map a camera will have this frame. */
  texture(camera: Camera): BaseTexture | undefined {
    return this.enabled.has(camera) ? this.scene.enableDepthRenderer(camera).getDepthMap() : undefined;
  }

  clearStatic(): void {
    this.proxy?.dispose(); this.proxyMaterial?.dispose();
    this.proxy = undefined; this.proxyMaterial = undefined; this.toggled = [];
  }
  dispose(): void { this.clearStatic(); this.enabled.clear(); }

  /** For tests and diagnostics. */
  get vertices(): number { return this.proxy?.getTotalVertices() ?? 0; }
}

/**
 * Binds the camera that is drawing to a volume's program. Values stored on a ShaderMaterial are uploaded *before* its bind
 * observers run, so storing a camera from an observer gives each draw the previous camera's view. Write to the effect.
 */
export function bindVolumeCamera(material: ShaderMaterial, scene: Scene, depth: LiveVolumeDepth | undefined): void {
  material.onBindObservable.add(() => {
    const effect: Effect | null = material.getEffect(), camera = scene.activeCamera;
    if (!effect || !camera) return;
    effect.setVector3('eyePosition', camera.globalPosition);
    effect.setMatrix('viewProjection', scene.getTransformMatrix());
    const view = scene.getViewMatrix().m;
    effect.setVector3('eyeForward', new Vector3(view[2], view[6], view[10]));
    const map = depth?.texture(camera), engine = scene.getEngine(), vp = camera.viewport;
    const width = engine.getRenderWidth(true), height = engine.getRenderHeight(true);
    effect.setFloat('hasDepth', map ? 1 : 0);
    effect.setFloat('clearNear', depth?.clearNear.get(camera) ?? 0);
    if (map) effect.setTexture('depthMap', map);
    effect.setFloat4('depthRect', vp.x * width, vp.y * height, vp.width * width, vp.height * height);
  });
}
