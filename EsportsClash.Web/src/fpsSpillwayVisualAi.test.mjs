import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, StandardMaterial } from '@babylonjs/core';
import { auditVisualSightlines, isHardVisual } from './fps/fpsVisualCollisionAudit.ts';
import { LiveSurfaceLibrary, buildLiveSky } from './fps/fpsLiveGraphics.ts';
import { SPILLWAY_MAP_RUNTIME } from './fps/fpsSpillwayMap.ts';
import { buildSpillwayScenery } from './fps/fpsSpillwayScenery.ts';

function fixture() {
  const engine = new NullEngine();
  engine.createCanvas = (width, height) => {
    const noop = () => {};
    const target = {
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      putImageData() {},
      measureText: text => ({ width: String(text).length * 20 }),
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
    };
    const context = new Proxy(target, {
      get(obj, prop) { return prop in obj ? obj[prop] : noop; },
    });
    return { width, height, getContext: () => context };
  };
  const scene = new Scene(engine), materials = new Map();
  const material = color => {
    if (!materials.has(color)) materials.set(color, new StandardMaterial(color, scene));
    return materials.get(color);
  };
  return { engine, scene, material };
}

test('Spillway AI sightlines match opaque scenery in the 3D broadcast map', { skip: 'Spillway temporarily disabled' }, () => {
  const f = fixture();
  try {
    buildLiveSky(f.scene, SPILLWAY_MAP_RUNTIME.definition.atmosphere.sky);
    // The broadcast batches these immutable meshes. Keep the source pieces separate here so the audit can
    // identify the exact visible object when an AI/scene sightline disagrees.
    buildSpillwayScenery(f.scene, f.material, new LiveSurfaceLibrary(f.scene), undefined, { batch: false });
    const audit = auditVisualSightlines(f.scene, SPILLWAY_MAP_RUNTIME, {
      rays: 3000,
      seed: 20261122,
      visualMeshFilter: mesh => isHardVisual(mesh.name) && Boolean(mesh.material) && !mesh.material.needAlphaBlending(),
    });
    const examples = audit.findings.slice(0, 8).map(finding => {
      const from = `(${finding.from.x.toFixed(1)},${finding.from.y.toFixed(1)},${finding.from.z.toFixed(1)})`;
      const to = `(${finding.to.x.toFixed(1)},${finding.to.y.toFixed(1)},${finding.to.z.toFixed(1)})`;
      return `AI ${finding.aiVisible ? 'clear' : `blocked by ${finding.aiCollider ?? 'unknown collider'}`}; `
        + `scene ${finding.visualMesh ? `hits ${finding.visualMesh}` : 'clear'}; ${from} -> ${to}`;
    }).join('\n');
    assert.equal(audit.rays, 3000, `Only cast ${audit.rays} rays; expected a full deterministic sample`);
    assert.equal(audit.findings.length, 0,
      `${audit.findings.length}/${audit.rays} AI/3D sightline mismatches `
      + `(AI blocked ${audit.aiBlocked}, scene blocked ${audit.visualBlocked}).\n${examples}`);
  } finally {
    f.scene.dispose();
    f.engine.dispose();
  }
});
