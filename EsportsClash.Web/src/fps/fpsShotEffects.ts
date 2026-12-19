import { Color3, Color4, Constants, Mesh, MeshBuilder, RawTexture, StandardMaterial, Texture, Vector3, VertexBuffer,
  type Camera, type LinesMesh, type Node, type Scene, type TransformNode } from '@babylonjs/core';
import type { LivePlayer, LiveShot } from './fpsLiveActorTypes.ts';
import { LIVE_WEAPONS, type LiveWeapon } from './fpsLiveWeapons.ts';
import { LIVE_GROUND_ALPHA_INDEX } from './fpsFireRendering.ts';

const suppressed = (weapon: LiveWeapon) => weapon === 'usp_s' || weapon === 'm4a1_s';

// Hot core and tapered jets in a single alpha texture. No per-frame canvas uploads.
function flashTexture(scene: Scene) {
  const size = 96, pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size + .5) * 2 / size - 1, y = (Math.floor(i / size) + .5) * 2 / size - 1;
    const r = Math.hypot(x, y), angle = Math.atan2(y, x);
    const jets = Math.max(0, Math.cos(angle * 5 + .4 * Math.sin(angle * 3))) ** 9;
    const heat = Math.exp(-r * r * 13) + jets * Math.max(0, 1 - r) ** 1.7;
    pixels.set([255, Math.min(255, 49 + 172 * heat), Math.min(255, 8 + 125 * heat),
      Math.min(255, 350 * heat + 48 * Math.exp(-r * r * 5))], i * 4);
  }
  const texture = RawTexture.CreateRGBATexture(pixels, size, size, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  texture.hasAlpha = true;
  texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  return texture;
}

export function poseShotFlash(flash: Mesh | undefined, player: LivePlayer, now: number, visible: boolean) {
  if (!flash) return false;
  const age = now - player.lastShot;
  const quiet = suppressed(player.weapon);
  const life = quiet ? .026 : .052;
  const show = visible && player.weaponReady <= 0 && player.equipped === player.weapon && age >= 0 && age < life;
  flash.setEnabled(show);
  if (!show) return false;
  const category = LIVE_WEAPONS[player.weapon].category;
  const diameter = quiet ? .058 : category === 'sniper' || category === 'shotgun' ? .31
    : category === 'pistol' && player.weapon !== 'deagle' ? .145 : category === 'smg' ? .17 : .225;
  const k = age / life, turn = (player.sprayIndex ?? 0) * 2.4;
  flash.rotation.z = turn;
  flash.scaling.setAll(diameter * (1 + .1 * Math.cos(turn)) * (1 - k * .58));
  flash.visibility = (quiet ? .44 : 1) * (1 - k * k);
  return true;
}

interface Tracer { world: LinesMesh; firstPerson: LinesMesh; actorId: string }
/** The drawn muzzle socket of a shooter's gun in one view (`firstPerson` for the viewmodel), if one is drawn. */
export type LiveMuzzleResolver = (actorId: string, firstPerson: boolean) => TransformNode | undefined;

/** World position of a posed socket, refreshing its parents first so the point is this frame's. */
function socketPoint(socket: TransformNode, out: Vector3): Vector3 {
  const chain: Node[] = [];
  for (let node: Node | null = socket; node; node = node.parent) chain.push(node);
  for (let i = chain.length - 1; i >= 0; i--) chain[i].computeWorldMatrix(true);
  return out.copyFrom(socket.getAbsolutePosition());
}
interface Case {
  mesh: Mesh; origin: Vector3; velocity: Vector3; born: number; actor: string; fp: boolean; floor: number;
}
interface Fragment { mesh: Mesh; start: Vector3; velocity: Vector3; born: number; hot: boolean }

// Preallocate once per viewer. Time and shot identity drive every effect, including replay seeks.
export class LiveShotEffects {
  readonly tracers = new Map<number, Tracer>();
  private readonly lines: Tracer[];
  private readonly marks: Mesh[];
  private readonly fragments: Fragment[];
  private readonly cases: Case[];
  private readonly lastCase = new Map<string, number>();
  private readonly glow: RawTexture;
  private readonly brass: StandardMaterial;
  private readonly hull: StandardMaterial;
  private readonly spark: StandardMaterial;
  private readonly chip: StandardMaterial;
  private readonly wood: StandardMaterial;
  private nextMark = 0;
  private nextChip = 0;
  private nextCase = 0;
  private round = -1;
  private time = -Infinity;
  private hidden = false;
  private readonly muzzle = new Vector3();

  constructor(scene: Scene) {
    const material = (name: string, color: string, light: number) => {
      const m = new StandardMaterial(name, scene);
      m.diffuseColor = Color3.FromHexString(color);
      m.emissiveColor = m.diffuseColor.scale(light);
      m.specularColor = Color3.Black();
      return m;
    };
    this.glow = flashTexture(scene);
    this.brass = material('case-brass', '#ad7933', .14);
    this.brass.specularColor.set(.54, .42, .22);
    this.hull = material('shell-hull', '#ac3321', .25);
    this.spark = material('metal-spark', '#ffb637', 1.4);
    this.wood = material('wood-chip', '#bc8451', .28);
    this.chip = material('stone-chip', '#d9caba', .28);
    const dark = material('bullet-mark', '#211a14', .1);
    dark.zOffset = -2;
    dark.backFaceCulling = false;
    const park = <T extends Mesh>(mesh: T) => {
      mesh.isPickable = false;
      mesh.setEnabled(false);
      return mesh;
    };
    const line = (name: string) => park(MeshBuilder.CreateLines(name,
      { points: [Vector3.Zero(), Vector3.Forward()], updatable: true }, scene));
    this.lines = Array.from({ length: 24 }, (_, i) => ({
      world: line('shot-' + i), firstPerson: line('fp-shot-' + i), actorId: '',
    }));
    this.marks = Array.from({ length: 64 }, (_, i) => {
      const mesh = park(MeshBuilder.CreateDisc('bullet-mark-' + i, { radius: .029, tessellation: 9 }, scene));
      mesh.material = dark;
      mesh.alphaIndex = LIVE_GROUND_ALPHA_INDEX;
      return mesh;
    });
    this.fragments = Array.from({ length: 48 }, (_, i) => ({
      mesh: park(MeshBuilder.CreateBox('impact-chip-' + i, { size: 1 }, scene)),
      start: Vector3.Zero(), velocity: Vector3.Zero(), born: -Infinity, hot: false,
    }));
    // Open mouth, darker extractor groove and a bright rim at the closed end.
    const side = new Color4(.88, .85, .81, 1);
    const rim = new Color4(1, 1, 1, 1);
    const casing = park(MeshBuilder.CreateCylinder('ejected-case-0', {
      height: 1, diameter: 1, tessellation: 10, subdivisions: 8, hasRings: true, cap: Mesh.CAP_START,
      faceColors: [rim, rim, new Color4(.36, .29, .2, 1), side, side, side, side, side, rim, rim],
    }, scene));
    this.cases = Array.from({ length: 48 }, (_, i) => ({
      mesh: i === 0 ? casing : park(casing.clone('ejected-case-' + i)),
      origin: Vector3.Zero(), velocity: Vector3.Zero(), born: -Infinity, actor: '', fp: false, floor: 0,
    }));
  }

  flash(name: string, socket: TransformNode) {
    const scene = socket.getScene();
    const mesh = MeshBuilder.CreatePlane(name, { size: 1 }, scene);
    const mat = new StandardMaterial(name + '-light', scene);
    mat.disableLighting = true;
    mat.disableDepthWrite = true;
    mat.emissiveColor = Color3.White();
    mat.emissiveTexture = this.glow;
    mat.opacityTexture = this.glow;
    mat.alphaMode = Constants.ALPHA_ADD;
    mat.backFaceCulling = false;
    mesh.material = mat;
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.parent = socket;
    mesh.position.z = .026;
    mesh.isPickable = false;
    if (name.startsWith('fp-')) mesh.renderingGroupId = 1;
    mesh.setEnabled(false);
    return mesh;
  }

  begin(round: number, now: number, hidden: boolean) {
    this.hidden = hidden;
    if (this.round !== round || now < this.time - .00001 || hidden) {
      this.lastCase.clear();
      for (const mesh of this.marks) mesh.setEnabled(false);
      for (const item of [...this.cases, ...this.fragments]) {
        item.mesh.setEnabled(false);
        item.born = -Infinity;
      }
      this.tracers.clear();
    }
    this.round = round;
    this.time = now;
  }

  eject(player: LivePlayer, gun: TransformNode, camera?: Camera) {
    if (this.hidden || player.hp <= 0 || player.equipped !== player.weapon || player.weaponReady > 0 || player.reload > 0) return;
    const weapon = player.weapon, category = LIVE_WEAPONS[weapon].category;
    const pump = category === 'shotgun', bolt = category === 'sniper', pistol = category === 'pistol';
    const born = player.lastShot + (pump ? .342 : bolt ? .479 : .022);
    const key = (camera ? 'fp:' : 'world:') + player.id;
    if (this.time < born || this.time - born > .12 || this.lastCase.get(key) === born) return;
    this.lastCase.set(key, born);
    const item = this.cases[this.nextCase++ % this.cases.length];
    item.fp = !!camera;
    item.actor = player.id;
    item.born = born;
    const mesh = item.mesh;
    mesh.parent = camera ?? null;
    mesh.renderingGroupId = camera ? 1 : 0;
    mesh.material = pump ? this.hull : this.brass;
    const width = pump ? .021 : .011;
    mesh.scaling.set(width, pump ? .057 : pistol ? .023 : .042, width);
    const world = gun.computeWorldMatrix(true);
    const transform = camera ? world.multiply(camera.getViewMatrix()) : world;
    const portZ = weapon === 'budget_ct' ? -.14 : pistol ? .032 : .055;
    Vector3.TransformCoordinatesFromFloatsToRef(.026, pistol ? .036 : .048, portZ, transform, item.origin);
    const spin = Math.sin(player.lastShot * 137);
    Vector3.TransformNormalFromFloatsToRef(1, .52 + spin * .2, -.34 + .15 * spin, transform, item.velocity);
    item.velocity.normalize().scaleInPlace(pump ? 1.65 : 2.45);
    item.floor = (player.groundY ?? player.jumpY ?? 0) + .018;
  }

  private impact(shot: LiveShot, origin: Vector3, endpoint: Vector3) {
    if (shot.targetId) return;
    const range = Vector3.Distance(origin, endpoint);
    if (range < .04 || (!shot.wallHit && range >= 64.5)) return;
    const hit = shot.wallHit;
    const normal = hit ? new Vector3(hit.normal.x, hit.normal.y, hit.normal.z) : origin.subtract(endpoint).normalize();
    const point = endpoint.add(normal.scale(.009));
    const metal = hit?.surface === 'metal', wood = hit?.surface === 'wood';
    if (hit?.surface !== 'water' && hit?.surface !== 'grass') {
      const mark = this.marks[this.nextMark++ % this.marks.length];
      mark.position.copyFrom(point);
      mark.lookAt(endpoint);
      mark.scaling.setAll(metal ? .65 : wood ? .88 : 1);
      mark.setEnabled(true);
    }
    const tangent = Vector3.Cross(normal, Math.abs(normal.y) > .9 ? Vector3.Right() : Vector3.Up()).normalize();
    const across = Vector3.Cross(normal, tangent);
    for (let j = 0; j < 4; j++) {
      const piece = this.fragments[this.nextChip++ % this.fragments.length];
      const angle = shot.id * 2.4 + j * 1.57;
      piece.hot = metal;
      piece.born = shot.time;
      piece.mesh.material = metal ? this.spark : wood ? this.wood : this.chip;
      piece.start.copyFrom(point);
      piece.velocity.copyFrom(normal).scaleInPlace(.46 + j * .11)
        .addInPlace(tangent.scale(Math.sin(angle))).addInPlace(across.scale(Math.cos(angle)))
        .scaleInPlace(metal ? 2.2 : .85);
      piece.velocity.y += .55;
    }
  }

  /**
   * Tracers are drawn from the shooter's drawn muzzle in each view to the simulation's impact, so a shot leaves the
   * barrel instead of the eye. The eye ray stays the authority for the hit; it is the fallback when no gun is drawn.
   */
  update(shots: readonly LiveShot[], muzzleOf?: LiveMuzzleResolver) {
    let used = 0;
    for (const shot of shots) {
      const age = this.time - shot.time;
      if (this.hidden || age < 0 || age >= .095 || used === this.lines.length) continue;
      const origin = new Vector3(shot.from.x, shot.fromY, shot.from.z);
      const end = new Vector3(shot.to.x, shot.toY, shot.to.z);
      if (!this.tracers.has(shot.id)) this.impact(shot, origin, end);
      const pair = this.lines[used++];
      pair.actorId = shot.actorId;
      this.tracers.set(shot.id, pair);
      const bright = LIVE_WEAPONS[shot.weapon].category === 'sniper';
      for (const line of [pair.world, pair.firstPerson]) {
        const socket = muzzleOf?.(shot.actorId, line === pair.firstPerson);
        const start = socket?.isEnabled() ? socketPoint(socket, this.muzzle) : origin;
        line.updateVerticesData(VertexBuffer.PositionKind, [start.x, start.y, start.z, end.x, end.y, end.z], true);
        // White streaks, a touch cool; the sniper's is brighter.
        line.color.set(bright ? 1 : .94, bright ? 1 : .96, 1);
        line.alpha = (bright ? .95 : .62) * (1 - age / .095);
      }
    }
    for (const id of this.tracers.keys()) {
      if (!shots.some(shot => shot.id === id && this.time >= shot.time && this.time - shot.time < .095)) this.tracers.delete(id);
    }
    for (let i = used; i < this.lines.length; i++) {
      this.lines[i].world.setEnabled(false);
      this.lines[i].firstPerson.setEnabled(false);
    }
    for (const piece of this.fragments) {
      const t = this.time - piece.born;
      const mesh = piece.mesh, life = piece.hot ? .13 : .22;
      mesh.setEnabled(t >= 0 && t < life);
      if (t < 0 || t >= life) continue;
      const width = (piece.hot ? .012 : .026) * (1 - t / life);
      mesh.scaling.set(width, width, width * (piece.hot ? 7 : 1.5));
      mesh.position.copyFrom(piece.start).addInPlace(piece.velocity.scale(t));
      mesh.position.y -= 4.905 * t * t;
      mesh.lookAt(mesh.position.add(piece.velocity));
    }
    for (const item of this.cases) {
      const t = this.time - item.born;
      if (!Number.isFinite(t)) continue;
      if (t < 0 || t > (item.fp ? .21 : .57)) {
        item.born = -Infinity;
        item.mesh.setEnabled(false);
        continue;
      }
      const mesh = item.mesh;
      mesh.position.copyFrom(item.origin).addInPlace(item.velocity.scale(t));
      mesh.position.y -= 4.905 * t * t;
      if (!item.fp && mesh.position.y <= item.floor) item.born = -Infinity;
      mesh.rotation.set(1.1 + 23 * t, 13 * t, t * 34);
    }
  }

  camera(followed: string, first: boolean, scoped: boolean) {
    for (const tracer of this.tracers.values()) {
      const local = first && tracer.actorId === followed;
      tracer.world.setEnabled(!local);
      tracer.firstPerson.setEnabled(local);
    }
    for (const item of this.cases) {
      const local = first && item.actor === followed;
      item.mesh.setEnabled(Number.isFinite(item.born) && (item.fp ? local && !scoped : !local));
    }
  }
}

