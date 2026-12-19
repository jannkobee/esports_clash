import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial, Vector3, type Scene } from '@babylonjs/core';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import type { LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { buildFontessaCraft, craftNoise } from './fpsFontessaCraft.ts';
import {
  FONTESSA_MARKET_BARREL_HEIGHT, FONTESSA_MARKET_BARREL_RADIUS, FONTESSA_MARKET_BARRELS, FONTESSA_MARKET_CITRUS,
  FONTESSA_MARKET_CITRUS_HEIGHT, FONTESSA_MARKET_CITRUS_RADIUS, FONTESSA_MARKET_CORNER_POTS, FONTESSA_MARKET_HOUSE_FACE,
  FONTESSA_MARKET_PROPS, FONTESSA_MARKET_STALL_DEPTH, FONTESSA_MARKET_STALL_HEIGHT, FONTESSA_MARKET_STALLS,
} from './fpsVillageMarketLayout.ts';

const TIMBER = '#7a5a3e', TIMBER_DARK = '#5a412e', CANVAS_LIGHT = '#e8dcc0', IRON = '#34372f', STONE = '#cdbd9e';
const PRODUCE: Record<string, readonly string[]> = {
  lemons: ['#e2c44a', '#d8b63c', '#ead269'],
  tomatoes: ['#c4472f', '#b33a28', '#d25a3a'],
  oranges: ['#e08a2c', '#d9781f', '#eb9a3f'],
  greens: ['#7d9a4a', '#6b8a3d', '#93ad5b'],
  aubergines: ['#5a3550', '#4c2c45', '#6a4160'],
  cheese: ['#e6cf8a', '#d9bd6c', '#efdca4'],
};

/**
 * The B piazza's market (owner, 2026-12-19): two stalls flush against the Market House under wall-hung awnings, an olive
 * planter with a produce cart parked against it, a bench and potted citrus by the fountain, a produce display on the
 * bakery wall, and barrels and pots tucked against walls. Layout and collision come from fpsVillageMarketLayout.ts.
 */
export function buildFontessaMarketSquare(scene: Scene, b: VillageBuilder, surfaces?: LiveSurfaceLibrary): void {
  const craft = buildFontessaCraft(scene, b, surfaces), { box, detail } = b;
  const timber = (mesh: Mesh, color: string) => { if (surfaces) mesh.material = surfaces.material('timber', color); return mesh; };
  const stone = (mesh: Mesh, color: string) => { if (surfaces) mesh.material = surfaces.material('stone', color); return mesh; };

  /**
   * A slatted produce crate with a heaped top, `w` along x and `d` along z. `tilt` lowers its +x side, or its +z side
   * when `tiltAboutX`. Pieces are placed in world space (never parented) so static batching can merge them.
   */
  const crate = (name: string, x: number, y: number, z: number, w: number, d: number, produce: readonly string[],
    tilt = 0, tiltAboutX = false) => {
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const part = (mesh: Mesh, lx: number, ly: number, lz: number) => {
      if (tiltAboutX) { mesh.position.set(x + lx, y + ly * c - lz * s, z + ly * s + lz * c); mesh.rotation.x = tilt; }
      else { mesh.position.set(x + lx * c + ly * s, y - lx * s + ly * c, z + lz); mesh.rotation.z = -tilt; }
      return mesh;
    };
    part(box(`${name}-floor`, 0, 0, 0, w, .025, d, TIMBER), 0, .0125, 0);
    for (const side of [-1, 1]) for (let slat = 0; slat < 2; slat++) {
      part(box(`${name}-long-${side}-${slat}`, 0, 0, 0, w, .07, .018, slat ? '#8f6c4a' : TIMBER), 0, .06 + slat * .1, side * (d / 2 - .009));
      part(box(`${name}-end-${side}-${slat}`, 0, 0, 0, .018, .07, d, slat ? '#8f6c4a' : TIMBER), side * (w / 2 - .009), .06 + slat * .1, 0);
    }
    const cols = Math.max(2, Math.round(w / .11)), rows = Math.max(2, Math.round(d / .11));
    for (let i = 0; i < cols * rows; i++) {
      const c = i % cols, r = Math.floor(i / cols), n = craftNoise(i * 7 + name.length);
      const item = detail(MeshBuilder.CreateSphere(`${name}-item-${i}`, { diameter: .1, segments: 6 }, scene), produce[i % produce.length]);
      part(item, -w / 2 + (c + .5) * w / cols, .14 + n * .05, -d / 2 + (r + .5) * d / rows);
      item.metadata = { castShadow: false };
    }
  };
  const basket = (name: string, x: number, y: number, z: number, diameter: number, produce?: readonly string[]) => {
    const weave = detail(MeshBuilder.CreateCylinder(name, { height: .2, diameterTop: diameter, diameterBottom: diameter * .8, tessellation: 14 }, scene), '#9a7a4a');
    weave.position.set(x, y + .1, z);
    if (produce) for (let i = 0; i < 6; i++) {
      const item = detail(MeshBuilder.CreateSphere(`${name}-item-${i}`, { diameter: .1, segments: 6 }, scene), produce[i % produce.length]);
      item.position.set(x + Math.cos(i * 1.05) * diameter * .22, y + .22, z + Math.sin(i * 1.05) * diameter * .22);
    }
  };
  const signTexture = (name: string, title: string, line: string, background: string) => {
    const texture = new DynamicTexture(`${name}-texture`, { width: 512, height: 128 }, scene, true);
    const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
    ctx.fillStyle = background; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#e8d6a8'; ctx.lineWidth = 5; ctx.strokeRect(10, 10, 492, 108);
    ctx.fillStyle = '#f1e2bb'; ctx.textAlign = 'center';
    ctx.font = 'bold 50px Georgia, serif'; ctx.fillText(title, 256, 66);
    ctx.font = 'italic 24px Georgia, serif'; ctx.fillText(line, 256, 102);
    texture.update();
    const material = new StandardMaterial(`${name}-material`, scene);
    material.diffuseTexture = texture; material.specularColor = Color3.Black(); material.emissiveColor = new Color3(.16, .15, .13);
    return material;
  };

  // Stalls flush against the Market House: a boarded counter, display crates leaning to the piazza, a wall-hung
  // striped awning on iron brackets and a hanging trade board. No posts stand in the walkway.
  const face = FONTESSA_MARKET_HOUSE_FACE, depth = FONTESSA_MARKET_STALL_DEPTH, height = FONTESSA_MARKET_STALL_HEIGHT;
  const stallWares = { frutta: ['lemons', 'tomatoes', 'oranges', 'greens'], formaggi: ['cheese', 'aubergines', 'cheese', 'greens'] } as const;
  const stallSigns = { frutta: ['FRUTTA E VERDURA', 'dal contadino'], formaggi: ['FORMAGGI', 'salumi · olive'] } as const;
  for (const stall of FONTESSA_MARKET_STALLS) {
    const length = stall.maxZ - stall.minZ, z = (stall.minZ + stall.maxZ) / 2, front = face + depth;
    timber(box(`market-stall-${stall.id}-carcass`, face + depth / 2, height / 2 - .02, z, depth - .04, height - .04, length - .04, TIMBER_DARK), TIMBER_DARK);
    for (let i = 0; i < 8; i++) box(`market-stall-${stall.id}-front-board-${i}`, front - .01, .47, stall.minZ + (i + .5) * length / 8,
      .02, .82, length / 8 - .015, i % 2 ? '#8a6748' : '#7d5c3f');
    for (const edge of [stall.minZ, stall.maxZ]) box(`market-stall-${stall.id}-corner-${edge}`, front - .03, .5, edge + (edge === stall.minZ ? .03 : -.03),
      .06, 1, .06, TIMBER_DARK);
    timber(box(`market-stall-${stall.id}-top`, face + depth / 2, height - .015, z, depth, .03, length, '#a8845b'), '#a8845b');
    const wares = stallWares[stall.id];
    for (let i = 0; i < wares.length; i++) {
      crate(`market-stall-${stall.id}-crate-${i}`, face + depth * .55, height + .01, stall.minZ + .28 + i * (length - .56) / (wares.length - 1),
        .55, .42, PRODUCE[wares[i]], .22);
    }
    // Awning: sloping canvas stripes from the wall out past the counter, a scalloped valance and iron brackets.
    const reach = 1.7, rise = .45, top = 2.85, stripes = 10;
    const slope = Math.atan2(rise, reach), run = Math.hypot(reach, rise);
    for (let s = 0; s < stripes; s++) {
      const sz = stall.minZ - .1 + (s + .5) * (length + .2) / stripes, shade = s % 2 ? CANVAS_LIGHT : stall.canvas;
      const strip = box(`market-stall-${stall.id}-awning-${s}`, face + reach / 2, top - rise / 2, sz, run, .02, (length + .2) / stripes, shade);
      strip.rotation.z = -slope; strip.metadata = { castShadow: true };
      const valance = box(`market-stall-${stall.id}-valance-${s}`, face + reach + .01, top - rise - .08, sz, .015, .16, (length + .2) / stripes - .01, shade);
      valance.metadata = { castShadow: false };
    }
    craft.beam(`market-stall-${stall.id}-awning-rod`, new Vector3(face + reach + .02, top - rise, stall.minZ - .12),
      new Vector3(face + reach + .02, top - rise, stall.maxZ + .12), .03, .03, IRON);
    for (const edge of [stall.minZ - .05, stall.maxZ + .05]) {
      craft.beam(`market-stall-${stall.id}-bracket-${edge}`, new Vector3(face + .02, top - 1.0, edge), new Vector3(face + reach, top - rise, edge), .03, .03, IRON);
      box(`market-stall-${stall.id}-bracket-plate-${edge}`, face + .015, top - 1.0, edge, .03, .16, .08, IRON);
    }
    // Hanging trade board under the awning's outer rod, readable from the piazza and from the wall.
    const [title, line] = stallSigns[stall.id];
    const signMaterial = signTexture(`market-stall-${stall.id}-sign`, title, line, stall.id === 'frutta' ? '#7a3b2c' : '#47543a');
    // Board bottom at 1.93 m: above a standing head where it hangs past the counter.
    const signY = top - rise - .3, signX = face + reach - .08;
    box(`market-stall-${stall.id}-sign-board`, signX, signY, z, .03, .34, 1.32, '#2d2a24');
    for (const side of [-1, 1]) {
      const plane = MeshBuilder.CreatePlane(`market-stall-${stall.id}-sign-${side}`, { width: 1.26, height: .3 }, scene);
      plane.position.set(signX + side * .017, signY, z); plane.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      plane.material = signMaterial; plane.isPickable = false;
      box(`market-stall-${stall.id}-sign-chain-${side}`, signX, (signY + .17 + top - rise) / 2, z + side * .5, .012, top - rise - signY - .17, .012, IRON)
        .metadata = { castShadow: false };
    }
  }

  // The olive planter and the produce cart parked against it: one divider across the long north-south sightline.
  const planter = FONTESSA_MARKET_PROPS.planter;
  const px = (planter.minX + planter.maxX) / 2, pz = (planter.minZ + planter.maxZ) / 2;
  const pw = planter.maxX - planter.minX, pd = planter.maxZ - planter.minZ;
  stone(box('market-planter-body', px, (planter.height - .06) / 2, pz, pw - .04, planter.height - .06, pd - .04, '#bfae8f'), '#bfae8f');
  stone(box('market-planter-coping', px, planter.height - .03, pz, pw, .06, pd, STONE), STONE);
  box('market-planter-soil', px, planter.height - .045, pz, pw - .2, .03, pd - .2, '#5e4b37').metadata = { castShadow: false };
  for (const side of [-1, 1]) box(`market-planter-plinth-${side}`, px, .06, pz + side * (pd / 2 - .02), pw + .02, .12, .05, '#a99a7d');
  craft.tree('market-olive', px, pz, 2.35, 2.1, 71);
  for (const [i, [dx, dz]] of [[-.45, -.45], [.45, .45], [-.45, .45]].entries()) {
    craft.shrub(`market-planter-rosemary-${i}`, px + dx, planter.height - .04, pz + dz, .2);
  }
  const cart = FONTESSA_MARKET_PROPS.cart;
  const bedMin = cart.minX, bedMax = cart.maxX - .7, bedX = (bedMin + bedMax) / 2, bedLen = bedMax - bedMin;
  const cz = (cart.minZ + cart.maxZ) / 2, bedZmin = cart.minZ + .15, bedZmax = cart.maxZ - .15, bedW = bedZmax - bedZmin;
  timber(box('market-cart-bed', bedX, .5, cz, bedLen, .06, bedW, '#8a6646'), '#8a6646');
  for (const side of [-1, 1]) for (let board = 0; board < 2; board++) {
    box(`market-cart-side-${side}-${board}`, bedX, .62 + board * .14, cz + side * (bedW / 2 - .015), bedLen, .12, .03, board ? '#9b7650' : '#8a6646');
  }
  for (const end of [bedMin + .015, bedMax - .015]) box(`market-cart-end-${end}`, end, .69, cz, .03, .34, bedW, '#7d5c3f');
  craft.beam('market-cart-axle', new Vector3(bedX + .2, .45, cart.minZ + .04), new Vector3(bedX + .2, .45, cart.maxZ - .04), .06, .06, IRON);
  for (const wz of [cart.minZ + .05, cart.maxZ - .05]) {
    const wheel = detail(MeshBuilder.CreateTorus(`market-cart-wheel-${wz}`, { diameter: .84, thickness: .065, tessellation: 26 }, scene), '#5b4b36');
    wheel.rotation.x = Math.PI / 2; wheel.position.set(bedX + .2, .45, wz);
    const hub = detail(MeshBuilder.CreateCylinder(`market-cart-hub-${wz}`, { height: .09, diameter: .13, tessellation: 12 }, scene), '#4a3b2b');
    hub.rotation.x = Math.PI / 2; hub.position.set(bedX + .2, .45, wz);
    for (let spoke = 0; spoke < 10; spoke++) {
      const a = spoke * Math.PI / 5;
      craft.beam(`market-cart-spoke-${wz}-${spoke}`, new Vector3(bedX + .2, .45, wz),
        new Vector3(bedX + .2 + Math.cos(a) * .4, .45 + Math.sin(a) * .4, wz), .03, .03, '#96774b');
    }
  }
  for (const side of [-1, 1]) {
    const sz = cz + side * (bedW / 2 - .08);
    craft.beam(`market-cart-shaft-${side}`, new Vector3(bedMax - .2, .52, sz), new Vector3(cart.maxX - .04, .06, sz), .07, .07, '#876744');
  }
  craft.beam('market-cart-shaft-bar', new Vector3(cart.maxX - .14, .15, cz - bedW / 2 + .08), new Vector3(cart.maxX - .14, .15, cz + bedW / 2 - .08), .05, .05, '#876744');
  for (const [i, produce] of (['tomatoes', 'lemons', 'oranges'] as const).entries()) {
    crate(`market-cart-crate-${i}`, bedMin + .45 + i * (bedLen - .9) / 2, .53, cz, .6, bedW - .12, PRODUCE[produce]);
  }
  const load = FONTESSA_MARKET_PROPS.cartLoad, lx = (load.minX + load.maxX) / 2, lz = (load.minZ + load.maxZ) / 2;
  for (const [i, produce] of (['aubergines', 'greens', 'lemons'] as const).entries()) {
    crate(`market-cart-stack-${i}`, lx, .79 + i * .27, lz, load.maxX - load.minX - .04, load.maxZ - load.minZ - .04, PRODUCE[produce]);
  }
  crate('market-cart-crate-top', bedMin + 1.2, .79, cz, .55, .4, PRODUCE.greens, .18, true);

  // A stone bench facing the fountain, flanked by potted citrus; a third citrus on the fountain's west side.
  const bench = FONTESSA_MARKET_PROPS.bench;
  const bx = (bench.minX + bench.maxX) / 2, bz = (bench.minZ + bench.maxZ) / 2, bw = bench.maxX - bench.minX, bd = bench.maxZ - bench.minZ;
  stone(box('market-bench-seat', bx, bench.height - .035, bz, bw, .07, bd, '#d8c9aa'), '#d8c9aa');
  for (const end of [-1, 1]) stone(box(`market-bench-pedestal-${end}`, bx + end * (bw / 2 - .25), (bench.height - .07) / 2, bz,
    .32, bench.height - .07, bd - .08, '#c2b18f'), '#c2b18f');
  for (const { id, x, z } of FONTESSA_MARKET_CITRUS) {
    craft.pot(`market-citrus-${id}-pot`, x, 0, z, FONTESSA_MARKET_CITRUS_RADIUS, FONTESSA_MARKET_CITRUS_HEIGHT, false);
    craft.beam(`market-citrus-${id}-trunk`, new Vector3(x, FONTESSA_MARKET_CITRUS_HEIGHT - .05, z), new Vector3(x + .03, 2.0, z - .02), .05, .05, '#776448');
    craft.shrub(`market-citrus-${id}-crown`, x + .03, 1.95, z - .02, .42, ['#e8902c', '#f0a640', '#f4f0de']);
  }

  // Produce display on the bakery wall under its awning: a trestle with crates leaning out and baskets beneath.
  const display = FONTESSA_MARKET_PROPS.display;
  const dx = (display.minX + display.maxX) / 2, dz = (display.minZ + display.maxZ) / 2;
  const dw = display.maxX - display.minX, dd = display.maxZ - display.minZ;
  timber(box('market-display-top', dx, .79, dz, dw, .04, dd, '#a8845b'), '#a8845b');
  for (const ex of [display.minX + .08, display.maxX - .08]) for (const ez of [display.minZ + .06, display.maxZ - .06]) {
    box(`market-display-leg-${ex}-${ez}`, ex, .385, ez, .05, .77, .05, TIMBER_DARK);
  }
  box('market-display-stretcher', dx, .22, dz, dw - .16, .04, dd - .1, TIMBER_DARK);
  for (const [i, produce] of (['oranges', 'aubergines', 'lemons', 'greens'] as const).entries()) {
    crate(`market-display-crate-${i}`, display.minX + .36 + i * (dw - .72) / 3, .81, dz, .52, .46, PRODUCE[produce], .2, true);
  }
  for (const [i, x] of [display.minX + .5, dx, display.maxX - .5].entries()) {
    basket(`market-display-basket-${i}`, x, .24, dz, .34, PRODUCE[(['tomatoes', 'lemons', 'greens'] as const)[i]]);
  }

  // Coopered barrels against the podium beside the crate stack.
  for (const { id, x, z } of FONTESSA_MARKET_BARRELS) {
    const r = FONTESSA_MARKET_BARREL_RADIUS, h = FONTESSA_MARKET_BARREL_HEIGHT;
    const barrel = craft.surface(MeshBuilder.CreateLathe(`market-barrel-${id}`, {
      shape: [new Vector3(r * .85, 0, 0), new Vector3(r * .96, h * .2, 0), new Vector3(r, h * .5, 0),
        new Vector3(r * .96, h * .8, 0), new Vector3(r * .85, h, 0)],
      tessellation: 18, cap: Mesh.CAP_ALL,
    }, scene), 'timber', '#9b784c');
    barrel.position.set(x, 0, z);
    for (const y of [.1, .3, .66, .86]) {
      const at = y * h / .95, hoopR = r * (y < .2 || y > .8 ? .88 : .99);
      const hoop = detail(MeshBuilder.CreateTorus(`market-barrel-hoop-${id}-${y}`, { diameter: hoopR * 2 + .02, thickness: .035, tessellation: 20 }, scene), '#555b48');
      hoop.position.set(x, at, z);
    }
  }
  for (const { id, x, z, radius, height: h } of FONTESSA_MARKET_CORNER_POTS) craft.pot(`market-corner-pot-${id}`, x, 0, z, radius, h, true);
  craft.flush();
}
