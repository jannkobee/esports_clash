import { Mesh, StandardMaterial, TransformNode, Vector3, VertexBuffer, VertexData } from '@babylonjs/core';
import type { LiveEquippedWeapon } from './fpsLiveWeapons.ts';
import { LIVE_TINT_KIND } from './fpsLiveRenderOptimization.ts';
import type { WeaponViewMetadata } from './fpsViewmodelPose.ts';

// Collapse detail below the scale of a few pixels. Keep the outline of each individual weapon,
// including its actual stock, sight and suppressor. Independently animated parts stay separate.
function distantBody(parts: Mesh[], size: number, material: StandardMaterial): Mesh | undefined {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [], weights: number[] = [];
  const cells = new Map<number, number>(), faces = new Set<number>();
  for (const mesh of parts) {
    const points = mesh.getVerticesData(VertexBuffer.PositionKind), triangles = mesh.getIndices();
    if (!points || !triangles || !(mesh.material instanceof StandardMaterial)) continue;
    const tint = mesh.getVerticesData(LIVE_TINT_KIND), vertex = mesh.getVerticesData(VertexBuffer.ColorKind);
    const base = mesh.material.diffuseColor, world = mesh.computeWorldMatrix(true);
    const map = new Uint32Array(points.length / 3), p = new Vector3();
    for (let j = 0; j < map.length; j++) {
      Vector3.TransformCoordinatesFromFloatsToRef(points[3*j], points[3*j+1], points[3*j+2], world, p);
      const cell = Math.round(p.x / size) + 512 * Math.round(p.y / size) + 262144 * Math.round(p.z / size);
      let v = cells.get(cell);
      if (v === undefined) {
        v = weights.length;
        cells.set(cell, v);
        positions.push(0, 0, 0);
        colors.push(0, 0, 0, 1);
        weights.push(0);
      }
      map[j] = v;
      weights[v]++;
      positions[3*v] += p.x;
      positions[3*v+1] += p.y;
      positions[3*v+2] += p.z;
      colors[4*v] += base.r * (tint?.[3*j] ?? vertex?.[4*j] ?? 1);
      colors[4*v+1] += base.g * (tint?.[3*j+1] ?? vertex?.[4*j+1] ?? 1);
      colors[4*v+2] += base.b * (tint?.[3*j+2] ?? vertex?.[4*j+2] ?? 1);
    }
    for (let j = 0; j < triangles.length; j += 3) {
      const a = map[triangles[j]], b = map[triangles[j+1]], c = map[triangles[j+2]];
      if (a === b || b === c || c === a) continue;
      const key = a + 65536 * b + 4294967296 * c;
      if (faces.has(key)) continue;
      faces.add(key);
      indices.push(a, b, c);
    }
  }
  if (!indices.length) return;
  for (let v = 0; v < weights.length; v++) for (let k = 0; k < 3; k++) {
    positions[3*v+k] /= weights[v];
    colors[4*v+k] /= weights[v];
  }
  const mesh = new Mesh('distant-equipment', material.getScene());
  const data = new VertexData(), normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  Object.assign(data, { positions, colors, indices, normals });
  data.applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.hasVertexAlpha = false;
  return mesh;
}

interface Template {
  root: TransformNode;
  distant?: Mesh;
  parts: Mesh[];
}
interface Copy {
  template: Template;
  body: Mesh[];
  distant?: Mesh;
}

export class EquipmentPool {
  private templates = new Map<string, Template>();
  private copies = new WeakMap<TransformNode, Copy>();
  private unused = new Map<Template, TransformNode[]>();
  private matte?: StandardMaterial;

  constructor(private make: (item: LiveEquippedWeapon, attacking: boolean) => TransformNode) {}

  private template(item: LiveEquippedWeapon, attacking: boolean): Template {
    const key = attacking && (item === 'incendiary' || item === 'knife') ? item + '-t' : item;
    const found = this.templates.get(key);
    if (found) return found;
    const root = this.make(item, attacking);
    const meta = root.metadata as WeaponViewMetadata | undefined;
    const parts = root.getChildMeshes().filter((m): m is Mesh => m instanceof Mesh);
    const body = parts.filter(m => m !== meta?.slide && m !== meta?.spoon && m !== meta?.pullRing);
    if (!this.matte) {
      this.matte = new StandardMaterial('distant-kit', root.getScene());
      this.matte.specularColor.set(.10, .11, .12);
    }
    const distant = item === 'bomb' ? undefined : distantBody(body, meta?.utilityKind ? .009 : .014, this.matte);
    if (distant) distant.parent = root;
    root.setEnabled(false);
    const template = { root, parts, distant };
    this.templates.set(key, template);
    return template;
  }

  take(item: LiveEquippedWeapon, attacking: boolean, name: string): TransformNode {
    const template = this.template(item, attacking);
    const stored = this.unused.get(template)?.pop();
    const root = stored ?? new TransformNode(name, template.root.getScene());
    if (!stored) {
      const source = template.root.metadata as WeaponViewMetadata | undefined;
      const meta: WeaponViewMetadata = { name: source?.name, slideHomeZ: source?.slideHomeZ, utilityKind: source?.utilityKind, ringHome: source?.ringHome };
      const body: Mesh[] = [];
      for (const part of template.parts) {
        const copy = part.clone(name + '-' + part.name, root, true);
        if (part === source?.slide) meta.slide = copy;
        else if (part === source?.spoon) meta.spoon = copy;
        else if (part === source?.pullRing) meta.pullRing = copy;
        else body.push(copy);
      }
      if (source?.muzzle) meta.muzzle = source.muzzle.clone(name + '-muzzle', root, true) ?? undefined;
      if (source?.flame) meta.flame = source.flame.clone(name + '-flame', root, true) ?? undefined;
      root.metadata = meta;
      const distant = template.distant?.clone(name + '-far', root, true);
      distant?.setEnabled(false);
      this.copies.set(root, { template, body, distant });
    }
    root.name = name;
    root.position.setAll(0);
    root.rotation.setAll(0);
    root.scaling.setAll(1);
    const meta = root.metadata as WeaponViewMetadata;
    meta.force = attacking ? 't' : 'ct';
    if (meta.slide) meta.slide.position.z = meta.slideHomeZ ?? 0;
    if (meta.pullRing && meta.ringHome) {
      meta.pullRing.position.set(...meta.ringHome);
      meta.pullRing.setEnabled(true);
    }
    if (meta.spoon) {
      meta.spoon.position.x = 0;
      meta.spoon.rotation.z = 0;
      meta.spoon.setEnabled(true);
    }
    root.setEnabled(true);
    this.detail(root, 0);
    return root;
  }

  detail(root: TransformNode, distanceSquared: number): void {
    const copy = this.copies.get(root);
    if (!copy?.distant) return;
    const far = copy.distant.isEnabled(false);
    if (far ? distanceSquared >= 225 : distanceSquared < 324) return;
    copy.distant.setEnabled(!far);
    for (const part of copy.body) part.setEnabled(far);
  }

  release(root: TransformNode): void {
    const copy = this.copies.get(root);
    if (!copy) { root.dispose(); return; }
    root.setEnabled(false);
    const pool = this.unused.get(copy.template) ?? [];
    pool.push(root);
    this.unused.set(copy.template, pool);
  }

  dispose(): void {
    for (const roots of this.unused.values()) for (const root of roots) root.dispose();
    for (const template of this.templates.values()) template.root.dispose();
    this.matte?.dispose();
    this.templates.clear();
    this.unused.clear();
  }
}
