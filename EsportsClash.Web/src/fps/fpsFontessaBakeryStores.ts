import { Color3, DynamicTexture, MeshBuilder, StandardMaterial, Vector3, type Mesh, type Scene } from '@babylonjs/core';
import type { VillageBuilder } from './fpsVillageArchitecture.ts';
import type { LiveSurfaceLibrary } from './fpsLiveGraphics.ts';
import { craftNoise, type buildFontessaCraft } from './fpsFontessaCraft.ts';
import {
  FONTESSA_BAKERY_FIREWOOD, FONTESSA_BAKERY_FLOOR_PROPS, FONTESSA_BAKERY_PASS, FONTESSA_BAKERY_STORE_FACES, FONTESSA_BAKERY_STOREROOMS, FONTESSA_BAKERY_WALL_BENCH,
} from './fpsFontessaExpansion.ts';

type Craft = ReturnType<typeof buildFontessaCraft>;
type StoreFace = (typeof FONTESSA_BAKERY_STORE_FACES)[number];

const TIMBER = '#654b34', TIMBER_LIGHT = '#7d5e41', IRON = '#3d3e39';
const CRUST = ['#b8834a', '#a86f3c', '#c9965a', '#9c6434'];
const BRICK = ['#b07c5c', '#a06e50', '#bd8a68', '#94664a'];

/**
 * Dress the storerooms that wall off the bakery hall's corners (owner, 2026-12-19) so they read as the bakery's own
 * back-of-house walls: the hall's stone dado, an exposed timber frame with braces, worn lime plaster with a patch of
 * brick, and the things a working bakery keeps against its walls. Everything stays within a body's radius of the wall
 * face except the firewood stack and the wall bench, which carry their own collision.
 */
export function dressFontessaBakeryStores(scene: Scene, b: VillageBuilder, craft: Craft, surfaces?: LiveSurfaceLibrary): void {
  const { box, detail } = b;
  const point = (f: StoreFace, u: number, out: number) =>
    f.alongX ? { x: u, z: f.face + f.hall * out } : { x: f.face + f.hall * out, z: u };
  const onFace = (f: StoreFace, name: string, u: number, y: number, out: number,
    length: number, height: number, depth: number, color: string): Mesh => {
    const p = point(f, u, out);
    return box(name, p.x, y, p.z, f.alongX ? length : depth, height, f.alongX ? depth : length, color);
  };
  /** Turn a mesh built along +y so its axis points out of the wall (discs, clock faces, pans). */
  const faceOut = (f: StoreFace, mesh: Mesh) => {
    if (f.alongX) mesh.rotation.x = Math.PI / 2; else mesh.rotation.z = Math.PI / 2;
    return mesh;
  };
  /** The direction along the wall that is to the right of someone in the hall facing it. */
  const rightward = (f: StoreFace) => f.alongX ? -f.hall : f.hall;
  const vec = (f: StoreFace, u: number, y: number, out: number) => {
    const p = point(f, u, out);
    return new Vector3(p.x, y, p.z);
  };
  const doorGap = (f: StoreFace): [number, number] | undefined => 'door' in f ? [f.door - .74, f.door + .74] : undefined;
  const spans = (f: StoreFace): [number, number][] => {
    const gap = doorGap(f);
    return gap ? [[f.from, gap[0]], [gap[1], f.to]] : [[f.from, f.to]];
  };
  const withSurface = (mesh: Mesh, kind: 'stone' | 'plaster' | 'timber' | 'metal' | 'clay', color: string) => {
    if (surfaces) mesh.material = surfaces.material(kind, color);
    return mesh;
  };
  const sign = (name: string, f: StoreFace, u: number, y: number, width: number, height: number,
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const w = 512, h = Math.round(512 * height / width);
    const texture = new DynamicTexture(`${name}-texture`, { width: w, height: h }, scene, true);
    draw(texture.getContext() as unknown as CanvasRenderingContext2D, w, h);
    texture.update();
    const material = new StandardMaterial(`${name}-material`, scene);
    material.diffuseTexture = texture;
    material.specularColor = Color3.Black();
    material.emissiveColor = new Color3(.16, .15, .13);
    const plane = MeshBuilder.CreatePlane(name, { width, height }, scene);
    const p = point(f, u, .02);
    plane.position.set(p.x, y, p.z);
    plane.rotation.y = f.alongX ? (f.hall > 0 ? Math.PI : 0) : (f.hall > 0 ? -Math.PI / 2 : Math.PI / 2);
    plane.material = material; plane.isPickable = false; plane.receiveShadows = true;
    for (const [i, [du, dy, len, tall]] of ([[0, height / 2 + .03, width + .12, .06], [0, -height / 2 - .03, width + .12, .06],
      [-width / 2 - .03, 0, .06, height], [width / 2 + .03, 0, .06, height]] as const).entries()) {
      onFace(f, `${name}-frame-${i}`, u + (f.alongX ? du : -du * f.hall), y + dy, .02, len, tall, .035, TIMBER);
    }
  };

  for (const f of FONTESSA_BAKERY_STORE_FACES) {
    const length = f.to - f.from, middle = (f.from + f.to) / 2;
    // The hall's stone dado: four courses of dressed blocks and a moulded coping, broken at the store door.
    for (const [a, c] of spans(f)) {
      if (c - a < .2) continue;
      const cells = Math.max(1, Math.round((c - a) / 1.05));
      for (let row = 0; row < 4; row++) for (let i = 0; i < cells; i++) {
        const from = a + (c - a) * i / cells, to = a + (c - a) * (i + 1) / cells;
        const shade = ['#b6a181', '#c5b18e', '#cdbb9c'][(((i + row + Math.round(a)) % 3) + 3) % 3];
        withSurface(onFace(f, `bakery-store-dado-${f.id}-${a}-${row}-${i}`, (from + to) / 2, .17 + row * .29, .0275,
          to - from - .018, .27, .055, shade), 'stone', shade);
      }
      onFace(f, `bakery-store-dado-coping-${f.id}-${a}`, (a + c) / 2, 1.22, .045, c - a, .08, .09, '#cbb99a');
    }
    // Exposed timber frame: a wall plate under the roof, a rail above door height, posts and alternating braces.
    const plate = f.top - .32, rail = 2.78;
    onFace(f, `bakery-store-plate-${f.id}`, middle, plate, .05, length, .2, .1, TIMBER);
    onFace(f, `bakery-store-rail-${f.id}`, middle, rail, .045, length, .14, .09, TIMBER);
    const gap = doorGap(f);
    const posts = new Set<number>();
    const bays = Math.max(1, Math.round(length / 2.4));
    for (let i = 0; i <= bays; i++) {
      const u = f.from + .08 + (length - .16) * i / bays;
      if (!gap || u < gap[0] - .35 || u > gap[1] + .35) posts.add(+u.toFixed(3));
    }
    if (gap) { posts.add(+(gap[0] - .08).toFixed(3)); posts.add(+(gap[1] + .08).toFixed(3)); }
    const sorted = [...posts].sort((p, q) => p - q);
    for (const u of sorted) onFace(f, `bakery-store-post-${f.id}-${u}`, u, (1.26 + plate) / 2, .05, .16, plate - 1.26, .1, TIMBER);
    for (let i = 0; i + 1 < sorted.length; i++) {
      const a = sorted[i] + .1, c = sorted[i + 1] - .1;
      if (c - a < .6) continue;
      const rising = i % 2 === 0;
      craft.beam(`bakery-store-brace-${f.id}-${i}`, vec(f, rising ? a : c, rail + .1, .045), vec(f, rising ? c : a, plate - .12, .045),
        .11, .08, TIMBER_LIGHT);
    }
    // Lime plaster worn in places, and one patch knocked back to the brick behind it.
    for (let i = 0; i < 3; i++) {
      const u = f.from + length * (.18 + i * .3 + craftNoise(i + f.face) * .08);
      if (gap && u > gap[0] - .5 && u < gap[1] + .5) continue;
      const shade = i % 2 ? '#dfd3b8' : '#c9b893';
      withSurface(onFace(f, `bakery-store-limewash-${f.id}-${i}`, u, 1.75 + craftNoise(i * 3 + f.face) * 1.2, .004,
        .5 + craftNoise(i + 7) * .6, .35 + craftNoise(i + 11) * .4, .008, shade), 'plaster', shade);
    }
    if (length > 4) {
      const u0 = f.from + length * .62;
      if (!gap || u0 + .6 < gap[0] || u0 - .6 > gap[1]) {
        for (let row = 0; row < 4; row++) for (let i = 0; i < 4 - (row % 3 ? 0 : 1); i++) {
          const u = u0 - .36 + i * .235 + (row % 2) * .115;
          onFace(f, `bakery-store-brick-${f.id}-${row}-${i}`, u, 1.62 + row * .075, .01, .22, .062, .02, BRICK[(row + i) % 4]);
        }
        onFace(f, `bakery-store-brick-edge-top-${f.id}`, u0, 1.95, .012, .96, .03, .022, '#e3d8bf');
        onFace(f, `bakery-store-brick-edge-bottom-${f.id}`, u0 + .05, 1.565, .012, .86, .025, .022, '#e3d8bf');
      }
    }
  }

  const face = (id: StoreFace['id']) => FONTESSA_BAKERY_STORE_FACES.find(f => f.id === id)!;
  const lanternOn = (f: StoreFace, u: number, y: number) => {
    const p = point(f, u, 0);
    craft.lantern(`bakery-store-lantern-${f.id}-${u}`, p.x, y, p.z, f.alongX ? 0 : f.hall, f.alongX ? f.hall : 0);
  };

  // West store, hall face: peels racked above the pastry bench, loaf shelves and flour sacks beside the store door.
  {
    const f = face('west-east');
    onFace(f, 'bakery-store-peel-board', -5.25, 2.45, .03, 1.7, .12, .05, TIMBER);
    for (const [i, u] of [-5.85, -5.25, -4.65].entries()) {
      onFace(f, `bakery-store-peel-handle-${i}`, u, 1.9, .07, .04, 1.0, .035, '#b59868');
      onFace(f, `bakery-store-peel-peg-${i}`, u, 2.42, .09, .05, .05, .08, '#4f3a28');
      const head = faceOut(f, detail(MeshBuilder.CreateCylinder(`bakery-store-peel-head-${i}`,
        { height: .022, diameter: .3 - i * .03, tessellation: 18 }, scene), '#a8875c'));
      const p = point(f, u, .07);
      head.position.set(p.x, 1.25, p.z);
    }
    for (const [s, y] of [1.7, 2.32].entries()) {
      onFace(f, `bakery-store-shelf-${s}`, -.25, y, .15, 2.9, .04, .3, TIMBER_LIGHT);
      for (const u of [-1.55, -.25, 1.05]) {
        onFace(f, `bakery-store-shelf-bracket-${s}-${u}`, u, y - .1, .08, .04, .16, .16, TIMBER);
      }
      for (let i = 0; i < 7; i++) {
        const loaf = detail(MeshBuilder.CreateSphere(`bakery-store-loaf-${s}-${i}`, { diameter: .22, segments: 8 }, scene),
          CRUST[(i + s) % CRUST.length]);
        const p = point(f, -1.55 + i * .4 + (s ? .12 : 0), .16);
        loaf.position.set(p.x, y + .07, p.z);
        loaf.scaling.set(f.alongX ? 1.45 : .8, .58, f.alongX ? .8 : 1.45);
      }
    }
    for (const u of [-1.5, .95]) {
      const basket = detail(MeshBuilder.CreateCylinder(`bakery-store-basket-${u}`,
        { height: .17, diameterTop: .34, diameterBottom: .27, tessellation: 14 }, scene), '#a1824f');
      const p = point(f, u, .16);
      basket.position.set(p.x, 2.32 + .105, p.z);
    }
    for (const [i, u] of [-1.25, -.55, .2].entries()) {
      const sack = detail(MeshBuilder.CreateSphere(`bakery-store-flour-sack-${i}`, { diameter: .5, segments: 10 }, scene), '#ddd1b4');
      const p = point(f, u, .17);
      sack.position.set(p.x, .27, p.z);
      sack.scaling.set(f.alongX ? 1 : .62, 1.1, f.alongX ? .62 : 1);
      onFace(f, `bakery-store-flour-sack-band-${i}`, u, .36, .33, .36, .05, .01, '#8b5a3c');
    }
    lanternOn(f, -3.95, 2.6);
  }

  // West store, north face: the ovens' firewood, a flour-mill poster over it, a vent and aprons on a peg rail.
  {
    const f = face('west-north');
    const wood = FONTESSA_BAKERY_FIREWOOD;
    const depth = wood.maxZ - wood.minZ;
    for (let row = 0; row < 4; row++) {
      const count = 9 - (row === 3 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const d = .2 + craftNoise(row * 13 + i) * .05;
        const log = faceOut(f, detail(MeshBuilder.CreateCylinder(`bakery-firewood-log-${row}-${i}`,
          { height: depth - .02 - craftNoise(i + row) * .05, diameter: d, tessellation: 8 }, scene),
          ['#6b4c33', '#7a5a3c', '#5e4330'][(row + i) % 3]));
        const u = wood.minX + .13 + (i + (row % 2) * .5) * (wood.maxX - wood.minX - .26) / 8.5;
        const p = point(f, u, depth / 2);
        log.position.set(p.x, .11 + row * .21, p.z);
      }
    }
    for (const u of [wood.minX - .04, wood.maxX + .04]) onFace(f, `bakery-firewood-stake-${u}`, u, .52, depth / 2, .06, 1.04, .06, TIMBER);
    sign('bakery-store-flour-poster', f, (wood.minX + wood.maxX) / 2, 2.15, 1.25, .86, (ctx, w, h) => {
      ctx.fillStyle = '#e9dcbc'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#8a3b2b'; ctx.lineWidth = 10; ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = '#8a3b2b'; ctx.textAlign = 'center';
      ctx.font = 'bold 92px Georgia, serif'; ctx.fillText('FARINA', w / 2, h * .36);
      ctx.fillStyle = '#3e4f3a'; ctx.font = 'bold 34px Georgia, serif'; ctx.fillText('MOLINO DI FONTESSA', w / 2, h * .56);
      ctx.font = 'italic 26px Georgia, serif'; ctx.fillText('macinata a pietra · dal 1891', w / 2, h * .7);
      ctx.strokeStyle = '#b48a3e'; ctx.lineWidth = 5;
      for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
        const x = w / 2 + side * (150 + k * 9), y = h * .86 - k * 14;
        ctx.beginPath(); ctx.ellipse(x, y, 7, 13, side * .5, 0, Math.PI * 2); ctx.stroke();
      }
    });
    onFace(f, 'bakery-store-vent-frame', 8.6, 3.55, .02, .74, .44, .04, TIMBER);
    onFace(f, 'bakery-store-vent-void', 8.6, 3.55, .025, .62, .32, .01, '#2a2520');
    for (let i = 0; i < 6; i++) onFace(f, `bakery-store-vent-bar-${i}`, 8.35 + i * .1, 3.55, .035, .018, .32, .018, IRON);
    onFace(f, 'bakery-store-apron-rail', 9.4, 1.98, .03, .9, .06, .05, TIMBER);
    for (const [i, [u, color]] of ([[9.15, '#ece4d0'], [9.62, '#cdbb9b']] as const).entries()) {
      onFace(f, `bakery-store-apron-${i}`, u, 1.55, .07, .38, .72, .015, color);
      onFace(f, `bakery-store-apron-tie-${i}`, u, 1.93, .06, .04, .1, .02, color);
    }
    lanternOn(f, 4.75, 2.6);
  }

  // East store, hall face: the wall bench under hanging herbs, a clock, the day's chalkboard, lanterns; copper pans,
  // a bucket and a broom in the north aisle by the store door.
  {
    const f = face('east-west');
    const bench = FONTESSA_BAKERY_WALL_BENCH;
    const bu = (bench.minZ + bench.maxZ) / 2, bLen = bench.maxZ - bench.minZ, bDepth = bench.maxX - bench.minX;
    onFace(f, 'bakery-store-bench-seat', bu, bench.height - .025, bDepth / 2, bLen, .05, bDepth, TIMBER_LIGHT);
    onFace(f, 'bakery-store-bench-apron', bu, bench.height - .12, bDepth - .04, bLen - .1, .12, .03, TIMBER);
    for (const du of [-1, 1]) for (const out of [.05, bDepth - .05]) {
      onFace(f, `bakery-store-bench-leg-${du}-${out}`, bu + du * (bLen / 2 - .08), (bench.height - .05) / 2, out, .06,
        bench.height - .05, .06, TIMBER);
    }
    const basket = detail(MeshBuilder.CreateCylinder('bakery-store-bench-basket', { height: .2, diameterTop: .36, diameterBottom: .28, tessellation: 14 }, scene), '#a1824f');
    const bp = point(f, bu - .4, bDepth / 2);
    basket.position.set(bp.x, bench.height + .1, bp.z);
    for (let i = 0; i < 3; i++) {
      const loaf = detail(MeshBuilder.CreateSphere(`bakery-store-bench-loaf-${i}`, { diameter: .16, segments: 8 }, scene), CRUST[i]);
      loaf.position.set(bp.x + (i - 1) * .06, bench.height + .22, bp.z + (i - 1) * .07);
      loaf.scaling.y = .7;
    }
    const jug = detail(MeshBuilder.CreateCylinder('bakery-store-bench-jug', { height: .28, diameterTop: .1, diameterBottom: .2, tessellation: 12 }, scene), '#b0603f');
    const jp = point(f, bu + .45, bDepth / 2);
    jug.position.set(jp.x, bench.height + .14, jp.z);
    onFace(f, 'bakery-store-herb-rail', bu, 2.25, .05, 1.4, .05, .05, TIMBER);
    for (let i = 0; i < 6; i++) {
      const u = bu - .6 + i * .24;
      onFace(f, `bakery-store-herb-string-${i}`, u, 2.1, .06, .01, .3, .01, '#9a8a64');
      const bunch = detail(MeshBuilder.CreateCylinder(`bakery-store-herb-bunch-${i}`,
        { height: .3, diameterTop: .14, diameterBottom: .03, tessellation: 8 }, scene), i % 2 ? '#7d8a52' : '#e8dcc0');
      const p = point(f, u, .08);
      bunch.position.set(p.x, 1.8, p.z);
    }
    // A station clock with a cream face, hour ticks and hands.
    const clockU = -1.4, clockY = 3.3;
    const dial = faceOut(f, detail(MeshBuilder.CreateCylinder('bakery-store-clock-face', { height: .05, diameter: .62, tessellation: 32 }, scene), '#efe6cf'));
    const cp = point(f, clockU, .045);
    dial.position.set(cp.x, clockY, cp.z);
    const rim = faceOut(f, detail(MeshBuilder.CreateTorus('bakery-store-clock-rim', { diameter: .63, thickness: .05, tessellation: 32 }, scene), '#3b3027'));
    const rp = point(f, clockU, .06);
    rim.position.set(rp.x, clockY, rp.z);
    const dialPoint = (angle: number, radius: number, out: number) =>
      vec(f, clockU + Math.sin(angle) * radius * rightward(f), clockY + Math.cos(angle) * radius, out);
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      craft.beam(`bakery-store-clock-tick-${k}`, dialPoint(a, k % 3 ? .21 : .19, .075), dialPoint(a, .25, .075), .016, .01, '#2d2620');
    }
    // Ten past seven: the bakers are out the door before the town is up.
    for (const [name, len, angle, width] of [['hour', .13, 7.17 * Math.PI / 6, .026], ['minute', .21, Math.PI / 3, .018]] as const) {
      craft.beam(`bakery-store-clock-${name}`, dialPoint(angle + Math.PI, .03, .085), dialPoint(angle, len, .085), width, .01, '#2d2620');
    }
    sign('bakery-store-chalkboard', f, 1.7, 1.95, 1.1, .8, (ctx, w, h) => {
      ctx.fillStyle = '#26302b'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(235,232,220,.9)'; ctx.textAlign = 'center';
      ctx.font = 'bold 44px Georgia, serif'; ctx.fillText('PANE DEL GIORNO', w / 2, 66);
      ctx.font = '32px Georgia, serif'; ctx.textAlign = 'left';
      for (const [i, [item, price]] of [['Pagnotta', '2,40'], ['Ciabatta', '1,80'], ['Focaccia', '3,20'], ['Grissini', '1,50']].entries()) {
        const y = 128 + i * 52;
        ctx.fillText(item, 60, y); ctx.textAlign = 'right'; ctx.fillText(price, w - 60, y); ctx.textAlign = 'left';
      }
      ctx.strokeStyle = 'rgba(235,232,220,.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(60, 88); ctx.lineTo(w - 60, 88); ctx.stroke();
    });
    onFace(f, 'bakery-store-chalk-ledge', 1.7, 1.5, .05, 1.0, .03, .07, TIMBER);
    lanternOn(f, -3.2, 2.5);
    lanternOn(f, 3.4, 2.5);
    // North aisle: copper pans on a rail, a bucket and a broom by the store door.
    onFace(f, 'bakery-store-pan-rail', 11.75, 2.25, .05, 1.5, .04, .04, IRON);
    for (let i = 0; i < 4; i++) {
      const u = 11.2 + i * .37, d = .3 - (i % 2) * .06;
      const pan = faceOut(f, detail(MeshBuilder.CreateCylinder(`bakery-store-pan-${i}`, { height: .05, diameter: d, tessellation: 18 }, scene), i % 2 ? '#a8603a' : '#b9744a'));
      const p = point(f, u, .06);
      pan.position.set(p.x, 2.05 - d / 2, p.z);
      onFace(f, `bakery-store-pan-handle-${i}`, u, 2.17, .06, .03, .14, .02, '#6e4a33');
    }
    const bucket = detail(MeshBuilder.CreateCylinder('bakery-store-bucket', { height: .34, diameterTop: .34, diameterBottom: .27, tessellation: 16 }, scene), '#7a5f45');
    const kp = point(f, 12.45, .2);
    bucket.position.set(kp.x, .17, kp.z);
    for (const y of [.07, .27]) {
      const hoop = detail(MeshBuilder.CreateTorus(`bakery-store-bucket-hoop-${y}`, { diameter: .27 + y * .2, thickness: .015, tessellation: 18 }, scene), IRON);
      hoop.position.set(kp.x, y, kp.z);
    }
    craft.beam('bakery-store-broom-handle', vec(f, 8.25, .2, .26), vec(f, 8.25, 1.45, .04), .03, .03, '#a98a5e');
    onFace(f, 'bakery-store-broom-head', 8.25, .12, .27, .28, .24, .08, '#b59a5f');
  }

  // East store, the face toward the pantry alcove: a shelf of storage jars.
  {
    const f = face('east-south');
    onFace(f, 'bakery-store-jar-shelf', 26.3, 1.85, .14, 1.9, .04, .28, TIMBER_LIGHT);
    for (const u of [25.55, 27.05]) onFace(f, `bakery-store-jar-bracket-${u}`, u, 1.75, .08, .04, .16, .16, TIMBER);
    for (let i = 0; i < 6; i++) {
      const jar = detail(MeshBuilder.CreateCylinder(`bakery-store-jar-${i}`,
        { height: .24 + (i % 3) * .04, diameterTop: .12, diameterBottom: .16, tessellation: 12 }, scene),
        ['#b0603f', '#c9b48c', '#6f7f6b'][i % 3]);
      const p = point(f, 25.55 + i * .3, .14);
      jar.position.set(p.x, 1.87 + (.24 + (i % 3) * .04) / 2, p.z);
    }
  }

  // Plank ceilings over the stores, seen when the cutaway lifts the roofs.
  for (const room of FONTESSA_BAKERY_STOREROOMS) {
    const alongZ = room.maxZ - room.minZ >= room.maxX - room.minX;
    const span = alongZ ? room.maxX - room.minX : room.maxZ - room.minZ;
    const count = Math.max(1, Math.round(span / .32));
    for (let i = 0; i < count; i++) {
      const shade = ['#7a5d40', '#6d523a', '#84664a'][i % 3];
      const o = (alongZ ? room.minX : room.minZ) + (i + .5) * span / count;
      const plank = alongZ
        ? box(`bakery-store-ceiling-${room.id}-${i}`, o, room.height + .012, (room.minZ + room.maxZ) / 2, span / count - .02, .024, room.maxZ - room.minZ, shade)
        : box(`bakery-store-ceiling-${room.id}-${i}`, (room.minX + room.maxX) / 2, room.height + .012, o, room.maxX - room.minX, .024, span / count - .02, shade);
      withSurface(plank, 'timber', shade);
    }
  }
}

/**
 * The open middle of the hall: the glazed bread counter under its beam and post, a hanging shop sign over the pass,
 * the sack pile against the oven, the bread trolley and the kneading table's lower shelf. Every piece sits inside the
 * collision volume of FONTESSA_BAKERY_PASS / FONTESSA_BAKERY_FLOOR_PROPS, except the overhead sign and ring breads.
 */
export function dressFontessaBakeryPass(scene: Scene, b: VillageBuilder, craft: Craft, surfaces?: LiveSurfaceLibrary): void {
  const { box, detail } = b;
  const { counter, post, beam } = FONTESSA_BAKERY_PASS;
  const cx = (counter.minX + counter.maxX) / 2, cz = (counter.minZ + counter.maxZ) / 2;
  const cw = counter.maxX - counter.minX, cd = counter.maxZ - counter.minZ;
  const timber = (mesh: Mesh, color: string) => { if (surfaces) mesh.material = surfaces.material('timber', color); return mesh; };

  // Counter: walnut carcass on a dark plinth, fielded panels on both faces, a marble top.
  timber(box('bakery-pass-counter-carcass', cx, .55, cz, cw - .04, .9, cd - .04, '#6e4d34'), '#6e4d34');
  box('bakery-pass-counter-plinth', cx, .05, cz, cw - .06, .1, cd - .06, '#33261c');
  const panels = 4;
  for (const side of [-1, 1]) for (let i = 0; i < panels; i++) {
    const px = counter.minX + (i + .5) * cw / panels, z = cz + side * (cd / 2 - .005);
    box(`bakery-pass-counter-panel-${side}-${i}`, px, .56, z, cw / panels - .14, .62, .012, '#7c583c');
    for (const dy of [-.33, .33]) box(`bakery-pass-counter-moulding-${side}-${i}-${dy}`, px, .56 + dy, z + side * .006,
      cw / panels - .1, .03, .012, '#8e6747');
  }
  const top = box('bakery-pass-counter-marble', cx, counter.height - .025, cz, cw, .05, cd, '#e4dccb');
  if (surfaces) top.material = surfaces.material('stone', '#e4dccb');
  // A glazed vitrine of pastries on the customer side, and a brass register at the end.
  const vitrine = { minX: counter.minX + .1, maxX: counter.maxX - .62, minZ: cz - .2, maxZ: counter.maxZ - .06 };
  const vw = vitrine.maxX - vitrine.minX, vd = vitrine.maxZ - vitrine.minZ, vx = (vitrine.minX + vitrine.maxX) / 2, vz = (vitrine.minZ + vitrine.maxZ) / 2;
  const glassHeight = FONTESSA_BAKERY_PASS.glassTop - counter.height;
  const glass = new StandardMaterial('bakery-pass-vitrine-glass', scene);
  glass.diffuseColor = Color3.FromHexString('#d6e8ea'); glass.alpha = .22; glass.specularColor = new Color3(.6, .6, .6);
  glass.backFaceCulling = false;
  for (const [id, x, z, w, d] of [
    ['front', vx, vitrine.maxZ, vw, .01], ['back', vx, vitrine.minZ, vw, .01],
    ['west', vitrine.minX, vz, .01, vd], ['east', vitrine.maxX, vz, .01, vd],
  ] as const) {
    const pane = MeshBuilder.CreateBox(`bakery-pass-vitrine-${id}`, { width: w, height: glassHeight, depth: d }, scene);
    pane.position.set(x, counter.height + glassHeight / 2, z); pane.material = glass; pane.isPickable = false;
    pane.metadata = { castShadow: false };
  }
  const lid = MeshBuilder.CreateBox('bakery-pass-vitrine-lid', { width: vw, height: .01, depth: vd }, scene);
  lid.position.set(vx, FONTESSA_BAKERY_PASS.glassTop, vz); lid.material = glass; lid.isPickable = false; lid.metadata = { castShadow: false };
  for (const [x, z] of [[vitrine.minX, vitrine.minZ], [vitrine.maxX, vitrine.minZ], [vitrine.minX, vitrine.maxZ], [vitrine.maxX, vitrine.maxZ]]) {
    box(`bakery-pass-vitrine-edge-${x}-${z}`, x, counter.height + glassHeight / 2, z, .02, glassHeight, .02, '#a88a52');
  }
  box('bakery-pass-vitrine-shelf', vx, counter.height + .17, vz, vw - .04, .012, vd - .04, '#c9c2b2');
  for (let i = 0; i < 9; i++) {
    const x = vitrine.minX + .14 + i * (vw - .28) / 8;
    const croissant = detail(MeshBuilder.CreateTorus(`bakery-pass-cornetto-${i}`, { diameter: .13, thickness: .055, tessellation: 12, }, scene), '#c98d48');
    croissant.scaling.set(1, .7, .6); croissant.position.set(x, counter.height + .03, vz + (i % 2 ? .06 : -.05));
    const pastry = detail(MeshBuilder.CreateCylinder(`bakery-pass-crostata-${i}`, { height: .035, diameter: .12, tessellation: 12 }, scene),
      i % 3 ? '#d9a65d' : '#b8453a');
    pastry.position.set(x, counter.height + .195, vz + (i % 2 ? -.05 : .06));
  }
  const register = box('bakery-pass-register', counter.maxX - .3, counter.height + .13, cz, .34, .26, .32, '#8a6a38');
  if (surfaces) register.material = surfaces.material('metal', '#8a6a38');
  const keys = box('bakery-pass-register-keys', counter.maxX - .3, counter.height + .29, cz + .07, .3, .06, .16, '#3c3428');
  keys.rotation.x = -.5;
  box('bakery-pass-register-flag', counter.maxX - .3, counter.height + .36, cz - .07, .16, .1, .02, '#efe6cf');

  // The post and beam that carry the open pass, with a knee brace and a stone pad.
  timber(box('bakery-pass-post', (post.minX + post.maxX) / 2, post.height / 2, (post.minZ + post.maxZ) / 2,
    post.maxX - post.minX, post.height, post.maxZ - post.minZ, '#5e4430'), '#5e4430');
  box('bakery-pass-post-pad', (post.minX + post.maxX) / 2, .07, (post.minZ + post.maxZ) / 2, post.maxX - post.minX + .08, .14,
    post.maxZ - post.minZ + .06, '#b6a181');
  timber(box('bakery-pass-beam', (beam.minX + beam.maxX) / 2, (beam.baseY + beam.height) / 2, (beam.minZ + beam.maxZ) / 2,
    beam.maxX - beam.minX, beam.height - beam.baseY, beam.maxZ - beam.minZ, '#5e4430'), '#5e4430');
  const bz = (beam.minZ + beam.maxZ) / 2;
  craft.beam('bakery-pass-knee-brace', new Vector3(post.minX, 2.35, bz), new Vector3(post.minX - .6, beam.baseY, bz), .1, .1, '#6b4e37');
  // Ring breads hung on pegs along the beam over the counter.
  for (let i = 0; i < 6; i++) {
    const x = counter.minX + .25 + i * (cw - .5) / 5;
    box(`bakery-pass-bread-peg-${i}`, x, beam.baseY - .04, bz, .03, .08, .03, '#3c3428');
    const ring = detail(MeshBuilder.CreateTorus(`bakery-pass-ciambella-${i}`, { diameter: .26, thickness: .07, tessellation: 14 }, scene),
      ['#c08a4e', '#b07a42', '#cf9a5a'][i % 3]);
    ring.rotation.x = Math.PI / 2; ring.position.set(x, beam.baseY - .2, bz);
  }
  // A hanging shop sign over the pass, readable from both the hall and the north aisle.
  const signX = (beam.minX + counter.minX) / 2, signY = 2.6, signW = 1.5, signH = .38;
  const texture = new DynamicTexture('bakery-pass-sign-texture', { width: 512, height: 130 }, scene, true);
  {
    const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
    ctx.fillStyle = '#2f4a3f'; ctx.fillRect(0, 0, 512, 130);
    ctx.strokeStyle = '#c9a35a'; ctx.lineWidth = 6; ctx.strokeRect(9, 9, 494, 112);
    ctx.fillStyle = '#efdcae'; ctx.textAlign = 'center';
    ctx.font = 'bold 54px Georgia, serif'; ctx.fillText('PANETTERIA', 256, 72);
    ctx.font = 'italic 24px Georgia, serif'; ctx.fillText('forno a legna · dal 1891', 256, 106);
    texture.update();
  }
  const signMaterial = new StandardMaterial('bakery-pass-sign', scene);
  signMaterial.diffuseTexture = texture; signMaterial.specularColor = Color3.Black(); signMaterial.emissiveColor = new Color3(.18, .17, .15);
  box('bakery-pass-sign-board', signX, signY, bz, signW + .06, signH + .06, .04, '#2a2a26');
  for (const side of [-1, 1]) {
    const face = MeshBuilder.CreatePlane(`bakery-pass-sign-${side}`, { width: signW, height: signH }, scene);
    face.position.set(signX, signY, bz + side * .022); face.rotation.y = side < 0 ? 0 : Math.PI;
    face.material = signMaterial; face.isPickable = false;
    const hanger = box(`bakery-pass-sign-rod-${side}`, signX + side * (signW / 2 - .12), (signY + signH / 2 + beam.baseY) / 2, bz,
      .015, beam.baseY - signY - signH / 2, .015, '#2a2a26');
    hanger.metadata = { castShadow: false };
  }

  // Sacks of flour on a pallet against the oven's flank.
  const sacks = FONTESSA_BAKERY_FLOOR_PROPS.sacks;
  const sx = (sacks.minX + sacks.maxX) / 2, sw = sacks.maxX - sacks.minX, sLen = sacks.maxZ - sacks.minZ;
  for (let i = 0; i < 4; i++) box(`bakery-sack-pallet-slat-${i}`, sx, .1, sacks.minZ + .12 + i * (sLen - .24) / 3,
    sw - .02, .04, .14, '#9c8563');
  for (const z of [sacks.minZ + .3, sacks.maxZ - .3]) box(`bakery-sack-pallet-block-${z}`, sx, .04, z, sw - .04, .08, .14, '#7f6a4e');
  const burlap = ['#cdb98f', '#c2ab7f', '#d4c29b'];
  const sackAt = (name: string, x: number, y: number, z: number, i: number) => {
    const sack = detail(MeshBuilder.CreateSphere(name, { diameter: 1, segments: 10 }, scene), burlap[i % burlap.length]);
    sack.scaling.set(sw / 2 - .02, .29, .74); sack.position.set(x, y, z);
    box(`${name}-stamp`, x, y + .13, z, .12, .02, .3, '#8b5a3c');
  };
  for (const [col, x] of [sacks.minX + sw / 4, sacks.maxX - sw / 4].entries()) for (let row = 0; row < 3; row++) {
    sackAt(`bakery-sack-low-${col}-${row}`, x, .27, sacks.minZ + .4 + row * (sLen - .8) / 2, col + row);
  }
  for (let row = 0; row < 2; row++) sackAt(`bakery-sack-high-${row}`, sx, .55, sacks.minZ + .8 + row * (sLen - 1.6), row + 1);

  // A steel bread trolley on castors, its trays stacked with loaves.
  const trolley = FONTESSA_BAKERY_FLOOR_PROPS.trolley;
  const tx = (trolley.minX + trolley.maxX) / 2, tz = (trolley.minZ + trolley.maxZ) / 2;
  const tw = trolley.maxX - trolley.minX, tLen = trolley.maxZ - trolley.minZ;
  for (const x of [trolley.minX + .02, trolley.maxX - .02]) for (const z of [trolley.minZ + .02, trolley.maxZ - .02]) {
    const upright = box(`bakery-trolley-upright-${x}-${z}`, x, (trolley.height + .1) / 2, z, .035, trolley.height - .1, .035, '#a3aaae');
    if (surfaces) upright.material = surfaces.material('metal', '#a3aaae');
    const wheel = detail(MeshBuilder.CreateCylinder(`bakery-trolley-castor-${x}-${z}`, { height: .03, diameter: .1, tessellation: 12 }, scene), '#2b2b2b');
    wheel.rotation.z = Math.PI / 2; wheel.position.set(x, .05, z);
  }
  for (const x of [trolley.minX + .02, trolley.maxX - .02]) box(`bakery-trolley-top-rail-${x}`, x, trolley.height - .02, tz, .04, .04, tLen, '#a3aaae');
  for (let shelf = 0; shelf < 7; shelf++) {
    const y = .28 + shelf * .23;
    box(`bakery-trolley-tray-${shelf}`, tx, y, tz, tw - .05, .02, tLen - .05, '#8d9499');
    for (let i = 0; i < 5; i++) {
      const loaf = detail(MeshBuilder.CreateCylinder(`bakery-trolley-loaf-${shelf}-${i}`, { height: tLen - .2, diameter: .075, tessellation: 8 }, scene),
        CRUST[(shelf + i) % CRUST.length]);
      loaf.rotation.x = Math.PI / 2; loaf.position.set(trolley.minX + .1 + i * (tw - .2) / 4, y + .05, tz);
      loaf.metadata = { castShadow: false };
    }
  }

  // The kneading table's lower shelf, its flour bins and a brass scale on the top.
  const table = FONTESSA_BAKERY_FLOOR_PROPS.kneadingTable;
  const kx = (table.minX + table.maxX) / 2, kz = (table.minZ + table.maxZ) / 2;
  box('bakery-kneading-shelf', kx, .2, kz, table.maxX - table.minX - .3, .04, table.maxZ - table.minZ - .2, '#6f553c');
  for (const dx of [-.45, .35]) {
    const bin = detail(MeshBuilder.CreateCylinder(`bakery-kneading-flour-bin-${dx}`, { height: .4, diameterTop: .42, diameterBottom: .38, tessellation: 16 }, scene), '#c9c0ad');
    bin.position.set(kx + dx, .42, kz);
  }
  box('bakery-scale-base', table.maxX - .32, .9, table.maxZ - .3, .22, .06, .16, '#9b7a3e');
  const pan = detail(MeshBuilder.CreateCylinder('bakery-scale-pan', { height: .02, diameter: .24, tessellation: 18 }, scene), '#b89350');
  pan.position.set(table.maxX - .32, .97, table.maxZ - .3);

  // The baker's bread shelf behind the counter, built off the oven's flank: open shelves of loaves facing the shop, a
  // planked back toward the hall hung with peels and a linen towel, wicker baskets of rolls on the plinth, a moulded crown.
  const shelf = FONTESSA_BAKERY_FLOOR_PROPS.breadShelf;
  const hx = (shelf.minX + shelf.maxX) / 2, hz = (shelf.minZ + shelf.maxZ) / 2;
  const hw = shelf.maxX - shelf.minX, hd = shelf.maxZ - shelf.minZ;
  box('bakery-bread-shelf-plinth', hx, .06, hz, hw - .02, .12, hd - .04, '#33261c');
  timber(box('bakery-bread-shelf-back', hx, shelf.height / 2, shelf.minZ + .1, hw - .04, shelf.height - .06, .05, '#6e4d34'), '#6e4d34');
  timber(box('bakery-bread-shelf-crown', hx, shelf.height - .045, hz, hw, .09, hd, '#7c583c'), '#7c583c');
  box('bakery-bread-shelf-crown-moulding', hx, shelf.height - .11, hz + .01, hw - .04, .04, hd - .04, '#8e6747');
  const bays = 3, bayW = (hw - .08) / bays;
  for (let i = 0; i <= bays; i++) {
    const x = shelf.minX + .04 + i * bayW;
    timber(box(`bakery-bread-shelf-upright-${i}`, x, shelf.height / 2, hz, .07, shelf.height, hd, '#5e4330'), '#5e4330');
  }
  const crusts = ['#c99a5b', '#b5813f', '#d8b47a'];
  const fz = hz + .03, sd = hd - .1;
  for (const [s, y] of [.52, .94, 1.36, 1.76].entries()) {
    box(`bakery-bread-shelf-board-${s}`, hx, y, fz, hw - .1, .035, sd, '#7c583c');
    box(`bakery-bread-shelf-lip-${s}`, hx, y + .035, shelf.maxZ - .02, hw - .1, .05, .018, '#8e6747');
    for (let bay = 0; bay < bays; bay++) {
      const x0 = shelf.minX + .08 + bay * bayW, x1 = x0 + bayW - .08;
      const round = (s + bay) % 2 === 0, count = round ? 4 : 5;
      for (let i = 0; i < count; i++) {
        const x = x0 + (i + .5) * (x1 - x0) / count, crust = crusts[(i + s + bay) % crusts.length];
        if (round) {
          const boule = detail(MeshBuilder.CreateSphere(`bakery-bread-shelf-boule-${s}-${bay}-${i}`, { diameter: .25, segments: 8 }, scene), crust);
          boule.scaling.y = .58; boule.position.set(x, y + .085, fz); boule.metadata = { castShadow: false };
        } else {
          const loaf = detail(MeshBuilder.CreateCylinder(`bakery-bread-shelf-loaf-${s}-${bay}-${i}`, { height: .26, diameter: .09, tessellation: 8 }, scene), crust);
          loaf.rotation.x = Math.PI / 2; loaf.position.set(x, y + .062, fz); loaf.metadata = { castShadow: false };
        }
      }
    }
  }
  for (let bay = 0; bay < bays; bay++) for (let i = 0; i < 3; i++) {
    const x = shelf.minX + .08 + bay * bayW + (i + .5) * (bayW - .08) / 3;
    const basket = detail(MeshBuilder.CreateCylinder(`bakery-bread-shelf-basket-${bay}-${i}`,
      { height: .22, diameterTop: .3, diameterBottom: .25, tessellation: 14 }, scene), '#a07a45');
    basket.position.set(x, .23, fz);
    const rolls = detail(MeshBuilder.CreateSphere(`bakery-bread-shelf-rolls-${bay}-${i}`, { diameter: .27, segments: 8 }, scene),
      crusts[(i + bay) % crusts.length]);
    rolls.scaling.y = .35; rolls.position.set(x, .35, fz); rolls.metadata = { castShadow: false };
  }
  // The hall face, set in behind the frame: a rail of pegs carrying two bread peels and a linen towel.
  const backZ = shelf.minZ + .06;
  box('bakery-bread-shelf-peg-rail', hx, 1.72, backZ, hw - .3, .06, .025, '#5e4330');
  for (const [i, x] of [shelf.minX + 1.1, shelf.minX + 1.55].entries()) {
    box(`bakery-bread-shelf-peel-handle-${i}`, x, 1.18, backZ - .02, .045, 1.1, .03, '#9c7a52');
    box(`bakery-bread-shelf-peel-blade-${i}`, x, .5, backZ - .02, .36, .32, .02, '#b8946a');
  }
  box('bakery-bread-shelf-towel', shelf.maxX - 1.1, 1.48, backZ - .015, .42, .5, .012, '#e8e0cc');
  box('bakery-bread-shelf-towel-stripe', shelf.maxX - 1.1, 1.36, backZ - .022, .42, .05, .006, '#9a4a3a');
}
