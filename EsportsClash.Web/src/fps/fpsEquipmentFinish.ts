import { RawTexture, StandardMaterial, Texture, type Scene } from '@babylonjs/core';

type Finish = 'leather' | 'cloth' | 'steel' | 'paint' | 'wood' | 'skin' | 'rubber' | 'glass';
const reflectance: Record<Finish, readonly [number, number]> = {
  leather: [.075, 26], cloth: [.028, 12], steel: [.25, 60], paint: [.105, 35],
  wood: [.125, 40], skin: [.045, 18], rubber: [.036, 23], glass: [.48, 110],
};
const finishes = new WeakMap<StandardMaterial, Map<Finish, StandardMaterial>>();
const textures = new WeakMap<Scene, Map<Finish, RawTexture>>();

// Seamless metre-scaled patterns. Mipmaps keep the fine weave from shimmering in the distance.
export function equipmentSurface(scene: Scene, kind: Finish): RawTexture {
  let bank = textures.get(scene);
  if (!bank) { bank = new Map(); textures.set(scene, bank); }
  const old = bank.get(kind);
  if (old) return old;
  const n = 256, data = new Uint8Array(n * n * 4);
  let seed = 173;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296 - .5;
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x * Math.PI * 2 / n, v = y * Math.PI * 2 / n;
    const weave = Math.sin(42 * u + 12 * v) * Math.sin(42 * v - 12 * u);
    const grain = Math.sin(27 * u + 2 * Math.sin(v + 3 * u) + Math.sin(3 * v + 2 * u));
    const fleck = noise(), patch = Math.sin(7 * u + 2 * Math.sin(4 * v)) * Math.cos(5 * v + u);
    let light: number;
    switch (kind) {
      case 'cloth': light = 222 + 24 * weave + 23 * fleck + 9 * patch; break;
      case 'leather': light = 216 + 42 * fleck + 15 * patch + 13 * weave; break;
      case 'rubber': light = 215 + 32 * fleck + 10 * weave; break;
      case 'skin': light = 237 + 18 * fleck + 4 * patch; break;
      case 'wood': light = 212 + 20 * grain + 10 * Math.sin(53 * u + grain) + 18 * fleck; break;
      case 'steel': light = 232 + 6 * Math.sin(91 * u + v) + 17 * fleck + 4 * patch; break;
      case 'paint': light = 225 + 26 * fleck + 10 * patch; break;
      case 'glass': light = 245 + 8 * patch; break;
    }
    const i = (y * n + x) * 4;
    data[i] = Math.min(255, light + (kind === 'skin' ? 5 : 0));
    data[i+1] = Math.min(255, light);
    data[i+2] = Math.min(255, light - (kind === 'wood' ? 9 : 0));
    data[i+3] = 255;
  }
  const texture = RawTexture.CreateRGBATexture(data, n, n, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 4;
  bank.set(kind, texture);
  return texture;
}

export function equipmentFinish(base: StandardMaterial, kind: Finish): StandardMaterial {
  let bank = finishes.get(base);
  if (!bank) { bank = new Map(); finishes.set(base, bank); }
  const old = bank.get(kind);
  if (old) return old;
  const scene = base.getScene(), mat = new StandardMaterial(base.name + '-' + kind, scene);
  const [shine, power] = reflectance[kind];
  mat.diffuseColor.copyFrom(base.diffuseColor);
  mat.diffuseTexture = equipmentSurface(scene, kind);
  mat.bumpTexture = kind === 'glass' || kind === 'skin' ? null : base.bumpTexture;
  mat.specularColor.set(shine, shine, shine);
  mat.specularPower = power;
  mat.maxSimultaneousLights = base.maxSimultaneousLights;
  bank.set(kind, mat);
  return mat;
}
