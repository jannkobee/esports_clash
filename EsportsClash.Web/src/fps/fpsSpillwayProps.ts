import { MeshBuilder, StandardMaterial } from '@babylonjs/core';
import { angledBox, type SpillwayDioramaContext } from './fpsSpillwayDiorama.ts';
import { buildRailingRun as buildRail } from './fpsSpillwayArchitecture.ts';

/**
 * Builds all detailed 3D props, vehicles, multi-cluster trees, bushes, flowerbeds, park benches,
 * timber pergola pavilion, circular stone fountain, municipal flags, streetlights, crates, tarped cargo,
 * concrete barriers, drainage pipes, manhole rings, and traffic cones for Spillway.
 */
export function buildSpillwayProps(ctx: SpillwayDioramaContext, canalWaterMat: StandardMaterial): void {
  const { scene, detailMesh, box } = ctx;

  // ===========================================================================
  // 1. Organic Multi-Cluster Deciduous Trees, Bushes, Flowerbeds & Boulders
  // ===========================================================================
  const buildDetailedTree = (id: string, tx: number, baseY: number, tz: number, trunkH: number, scale = 1.0, seed = 0) => {
    // Tapered root flare + trunk
    const trunk = detailMesh(
      MeshBuilder.CreateCylinder(`${id}-trunk`, { height: trunkH, diameterTop: 0.38 * scale, diameterBottom: 0.68 * scale, tessellation: 10 }, scene),
      '#5c4936',
      'timber',
    );
    trunk.position.set(tx, baseY + trunkH / 2, tz);

    // 3 angled primary limbs forking into the canopy
    for (const [bi, [bx, bz, rx, rz, bh]] of ([
      [-0.45, 0.3, 0.28, 0.38, 1.6],
      [0.48, -0.25, -0.25, -0.42, 1.5],
      [0.12, 0.52, 0.44, -0.12, 1.4],
    ] as [number, number, number, number, number][]).entries()) {
      const branch = detailMesh(
        MeshBuilder.CreateCylinder(`${id}-branch-${bi}`, { height: bh * scale, diameterTop: 0.16 * scale, diameterBottom: 0.28 * scale, tessellation: 8 }, scene),
        '#544230',
        'timber',
      );
      branch.position.set(tx + bx * scale, baseY + trunkH - 0.3 + (bh * scale) / 2, tz + bz * scale);
      branch.rotation.set(rx, 0, rz);
    }

    // 15 overlapping faceted foliage sub-crowns in natural sunlit & shaded olive/forest greens
    // Using low-segment polyhedra (segments: 5) with varied rotations avoids "smooth plastic balls".
    const palette = ['#3d5c2a', '#4b6e35', '#5a803f', '#6b924b', '#7ca356', '#43642f'];
    const crownOffsets: [number, number, number, number, number, number][] = [
      [0, 1.05, 0, 2.6, 1.8, 2.6],
      [-1.35, 0.72, 0.55, 2.1, 1.55, 2.0],
      [1.38, 0.78, -0.48, 2.15, 1.6, 2.05],
      [0.42, 0.65, 1.35, 2.0, 1.5, 1.95],
      [-0.52, 0.68, -1.32, 2.05, 1.52, 2.0],
      [-1.05, 1.38, -0.75, 1.9, 1.45, 1.85],
      [1.08, 1.42, 0.72, 1.95, 1.48, 1.9],
      [-0.78, 1.45, 0.95, 1.85, 1.4, 1.8],
      [0.82, 1.36, -0.92, 1.85, 1.42, 1.82],
      [0.05, 1.92, 0.08, 2.1, 1.5, 2.05],
      [-0.65, 2.15, -0.25, 1.55, 1.2, 1.5],
      [0.62, 2.18, 0.32, 1.6, 1.22, 1.55],
      [-1.75, 0.45, -0.15, 1.5, 1.15, 1.45],
      [1.72, 0.48, 0.25, 1.5, 1.15, 1.45],
      [0.12, 0.42, -1.72, 1.45, 1.12, 1.4],
    ];
    for (const [ci, [ox, oy, oz, sx, sy, sz]] of crownOffsets.entries()) {
      const col = palette[(ci + seed) % palette.length];
      const cluster = detailMesh(
        MeshBuilder.CreateSphere(`${id}-crown-${ci}`, { diameter: 1.0, segments: 5 }, scene),
        col,
        'grass',
      );
      cluster.scaling.set(sx * scale, sy * scale, sz * scale);
      cluster.rotation.set((ci * 0.43) % 1.2, (ci * 1.17) % 3.14, ((ci % 3) - 1) * 0.28);
      cluster.position.set(tx + ox * scale, baseY + trunkH + oy * scale, tz + oz * scale);
    }
  };

  // Rooted collision trees (matching exact 0.72m trunk collision solids in fpsSpillwayMap.ts!)
  buildDetailedTree('sw-tree-gardens-sw', -24.6, 2.8, -34.6, 3.5, 1.08, 0);
  buildDetailedTree('sw-tree-promenade-mid', -38.8, 5.6, 1.9, 3.8, 1.18, 1);
  buildDetailedTree('sw-tree-terrace-nw', -32.8, 5.6, 34.4, 3.7, 1.12, 2);
  buildDetailedTree('sw-tree-hq-east', -5.1, 5.6, 28.4, 3.6, 1.05, 3);

  // Additional perimeter & landmark park trees matching the reference image composition!
  // (Placed on raised planters or outside walkable lanes so they never obstruct bot pathfinding)
  buildDetailedTree('sw-tree-promenade-north', -23.5, 5.6, 41.2, 4.1, 1.28, 4);
  buildDetailedTree('sw-tree-promenade-south', -38.5, 5.6, -9.5, 3.6, 1.1, 5);
  buildDetailedTree('sw-tree-mid-terrace', -22.2, 5.6, 25.6, 3.5, 1.05, 1);
  buildDetailedTree('sw-tree-bus-road', -12.8, 5.6, 50.8, 3.3, 0.92, 2);
  buildDetailedTree('sw-tree-ct-compound-ne', 23.5, 5.6, 54.2, 3.8, 1.15, 3);

  // Raised Masonry Tree Planter Boxes (`a-flowers-sign` at -22.3, 25.6; `hq-tree-east` at -5.1, 28.4; `a-headshot-planter` at -31.7, 27.25)
  for (const [pi, [px, py, pz, pw, pd]] of ([
    [-22.3, 5.6, 25.6, 2.7, 1.4],
    [-5.1, 5.6, 28.4, 2.6, 2.6],
    [-31.7, 5.6, 27.25, 2.6, 1.5],
    [-38.5, 5.6, -7.0, 4.0, 3.0],
    [-23.75, 2.8, -25.6, 2.5, 2.4],
  ] as [number, number, number, number, number][]).entries()) {
    box(`sw-tree-planter-wall-${pi}`, px, py + 0.42, pz, pw, 0.84, pd, '#968f83', 'stone');
    box(`sw-tree-planter-coping-${pi}`, px, py + 0.88, pz, pw + 0.2, 0.12, pd + 0.2, '#b5ada0', 'stone');
    box(`sw-tree-planter-soil-${pi}`, px, py + 0.82, pz, pw - 0.24, 0.14, pd - 0.24, '#4e6e3a', 'grass');
  }

  // Flowering Bushes, Shrubs & Lavender Beds along the Park Promenade & Cliff Rim
  const flowerColors = ['#8c649e', '#d9a848', '#c85a68', '#d8d4c8'];
  for (const [bi, [bx, by, bz, br, fCol]] of ([
    [-39.8, 2.8, -32.0, 1.15, 0],
    [-41.2, 2.8, -25.5, 1.25, 1],
    [-29.5, 5.6, -13.5, 1.1, 0],
    [-26.0, 5.6, -13.5, 1.0, 2],
    [-40.5, 5.6, -2.5, 1.2, 1],
    [-39.8, 5.6, 12.5, 1.15, 0],
    [-34.5, 5.6, 25.0, 1.2, 3],
    [-23.8, 5.6, 25.5, 1.05, 1],
    [35.8, 0.16, -28.0, 1.1, 3],
    [37.2, 0.16, -24.5, 0.95, 1],
  ] as [number, number, number, number, number][]).entries()) {
    const bush = detailMesh(
      MeshBuilder.CreateSphere(`sw-park-bush-${bi}`, { diameter: br * 1.4, segments: 7 }, scene),
      bi % 2 ? '#4d6f38' : '#5b7e43',
      'grass',
    );
    bush.scaling.set(1.2, 0.72, 1.1);
    bush.position.set(bx, by + br * 0.45, bz);
    const bloom = detailMesh(
      MeshBuilder.CreateSphere(`sw-park-bloom-${bi}`, { diameter: br * 0.75, segments: 6 }, scene),
      flowerColors[fCol % flowerColors.length],
    );
    bloom.scaling.set(1.3, 0.55, 1.1);
    bloom.position.set(bx + 0.15, by + br * 0.78, bz - 0.1);
    bloom.metadata = { castShadow: false };
  }

  // Sculpted Granite Boulders (`gardens-playground-frame` at -31.8, -39.3, y=3.2; `long-boulder-rock` at -35.9, -0.7, y=5.6; plus upper park boulder)
  const buildBoulderCluster = (id: string, rx: number, ry: number, rz: number, scale = 1.0) => {
    const main = detailMesh(
      MeshBuilder.CreateCylinder(`${id}-main`, { height: 1.45 * scale, diameterTop: 1.35 * scale, diameterBottom: 2.35 * scale, tessellation: 7 }, scene),
      '#8b8880',
      'stone',
    );
    main.position.set(rx, ry + 0.72 * scale, rz);
    main.rotation.set(0.08, 0.45, -0.06);
    const sideA = detailMesh(
      MeshBuilder.CreateCylinder(`${id}-side-a`, { height: 0.95 * scale, diameterTop: 0.95 * scale, diameterBottom: 1.65 * scale, tessellation: 6 }, scene),
      '#7d7a73',
      'stone',
    );
    sideA.position.set(rx + 0.95 * scale, ry + 0.46 * scale, rz + 0.55 * scale);
    sideA.rotation.set(-0.1, 1.1, 0.08);
    const sideB = detailMesh(
      MeshBuilder.CreateCylinder(`${id}-side-b`, { height: 0.75 * scale, diameterTop: 0.8 * scale, diameterBottom: 1.35 * scale, tessellation: 6 }, scene),
      '#98948b',
      'stone',
    );
    sideB.position.set(rx - 0.85 * scale, ry + 0.36 * scale, rz + 0.65 * scale);
  };
  buildBoulderCluster('sw-gardens-boulders', -31.8, 2.8, -39.1, 1.05);
  buildBoulderCluster('sw-long-rock', -35.9, 5.6, -0.7, 1.12);
  buildBoulderCluster('sw-upper-park-boulder', -26.5, 5.6, 39.2, 0.95);

  // ===========================================================================
  // 2. Open Timber Pergola Pavilion & Circular Ornamental Stone Fountain
  // ===========================================================================
  // 2A. Open Timber Pergola Pavilion (`gardens-pergola-*` at x: -35.8..-28.2, z: -34.2..-28.2, y = 2.8..5.8m)
  box('sw-pergola-stone-pad', -32.0, 2.82, -31.2, 8.2, 0.06, 6.8, '#b5aba0', 'paving').metadata = { castShadow: false };
  for (const [px, pz] of [
    [-35.3, -33.7],
    [-28.7, -33.7],
    [-35.3, -28.7],
    [-28.7, -28.7],
  ]) {
    box(`sw-pergola-plinth-${px}-${pz}`, px, 3.02, pz, 0.58, 0.44, 0.58, '#8d877d', 'stone');
    box(`sw-pergola-post-${px}-${pz}`, px, 4.25, pz, 0.34, 2.5, 0.34, '#6e4e34', 'timber');
  }
  // Longitudinal timber carrier beams
  box('sw-pergola-beam-s', -32.0, 5.48, -33.7, 7.6, 0.24, 0.28, '#65472f', 'timber', true);
  box('sw-pergola-beam-n', -32.0, 5.48, -28.7, 7.6, 0.24, 0.28, '#65472f', 'timber', true);
  // 8 Cross-rafters and fine shade purlins (registered as cutaway roof so Cutaway mode reveals the table underneath)
  for (let i = 0; i < 8; i++) {
    box(`sw-pergola-rafter-${i}`, -35.5 + i * 1.0, 5.68, -31.2, 0.16, 0.2, 6.2, '#7d5b3e', 'timber', true);
  }
  for (let j = 0; j < 5; j++) {
    box(`sw-pergola-purlin-${j}`, -32.0, 5.82, -33.6 + j * 1.2, 7.6, 0.08, 0.1, '#8b6646', 'timber', true);
  }
  // Wooden picnic table & benches under the pergola
  box('sw-pergola-table-top', -32.0, 3.56, -31.2, 2.8, 0.1, 1.15, '#8f6944', 'timber');
  box('sw-pergola-bench-s', -32.0, 3.26, -32.2, 2.8, 0.08, 0.42, '#8f6944', 'timber');
  box('sw-pergola-bench-n', -32.0, 3.26, -30.2, 2.8, 0.08, 0.42, '#8f6944', 'timber');
  box('sw-pergola-leg-w', -33.0, 3.18, -31.2, 0.16, 0.72, 2.1, '#464d51', 'metal');
  box('sw-pergola-leg-e', -31.0, 3.18, -31.2, 0.16, 0.72, 2.1, '#464d51', 'metal');

  // 2B. Tiered Circular Ornamental Stone Fountain (`gardens-fountain` at x = -15.5, z = -29.5, y = 2.8..4.55m)
  const gfStep = detailMesh(
    MeshBuilder.CreateCylinder('sw-gf-step', { height: 0.18, diameter: 4.35, tessellation: 28 }, scene),
    '#8e887d',
    'stone',
  );
  gfStep.position.set(-15.5, 2.89, -29.5);
  const gfBasin = detailMesh(
    MeshBuilder.CreateCylinder('sw-gf-basin', { height: 0.62, diameterTop: 3.82, diameterBottom: 3.58, tessellation: 28 }, scene),
    '#a8a194',
    'stone',
  );
  gfBasin.position.set(-15.5, 3.28, -29.5);
  const gfRim = detailMesh(
    MeshBuilder.CreateTorus('sw-gf-rim', { diameter: 3.72, thickness: 0.22, tessellation: 28 }, scene),
    '#c8c0b0',
    'stone',
  );
  gfRim.position.set(-15.5, 3.58, -29.5);
  const gfWater = detailMesh(
    MeshBuilder.CreateCylinder('sw-gf-water', { height: 0.05, diameter: 3.35, tessellation: 24 }, scene),
    '#386660',
  );
  gfWater.material = canalWaterMat;
  gfWater.position.set(-15.5, 3.54, -29.5);
  const gfPedestal = detailMesh(
    MeshBuilder.CreateCylinder('sw-gf-pedestal', { height: 0.85, diameterTop: 0.56, diameterBottom: 0.82, tessellation: 16 }, scene),
    '#9a9386',
    'stone',
  );
  gfPedestal.position.set(-15.5, 3.88, -29.5);
  const gfUpperBowl = detailMesh(
    MeshBuilder.CreateCylinder('sw-gf-upper-bowl', { height: 0.22, diameterTop: 1.55, diameterBottom: 0.62, tessellation: 20 }, scene),
    '#bab2a2',
    'stone',
  );
  gfUpperBowl.position.set(-15.5, 4.22, -29.5);
  const gfFinial = detailMesh(
    MeshBuilder.CreateCylinder('sw-gf-finial', { height: 0.48, diameterTop: 0.14, diameterBottom: 0.36, tessellation: 12 }, scene),
    '#a49c8e',
    'stone',
  );
  gfFinial.position.set(-15.5, 4.48, -29.5);

  // ===========================================================================
  // 3. Park Benches, Municipal Flags (Blue/Yellow/Red), Streetlamps & Info Kiosk
  // ===========================================================================
  const buildParkBench = (id: string, bx: number, by: number, bz: number, yaw: number, len = 2.4) => {
    angledBox(ctx, `${id}-seat`, bx, by + 0.46, bz, len, 0.08, 0.54, yaw, '#8c6239', 'timber');
    const backX = bx - Math.sin(yaw) * 0.22;
    const backZ = bz - Math.cos(yaw) * 0.22;
    angledBox(ctx, `${id}-back`, backX, by + 0.78, backZ, len, 0.42, 0.07, yaw, '#8c6239', 'timber');
    for (const side of [-0.38, 0.38]) {
      const lx = bx + Math.cos(yaw) * (len * side);
      const lz = bz - Math.sin(yaw) * (len * side);
      angledBox(ctx, `${id}-leg-${side}`, lx, by + 0.24, lz, 0.1, 0.48, 0.52, yaw, '#343a3e', 'metal');
    }
  };

  buildParkBench('sw-bench-gardens-1', -33.5, 2.8, -25.5, 0.15, 3.2);
  buildParkBench('sw-bench-pergola-lawn', -27.2, 2.8, -32.5, -0.65, 2.4);
  buildParkBench('sw-bench-promenade-s', -39.6, 5.6, 17.0, 1.42, 2.4);
  buildParkBench('sw-bench-promenade-m', -36.0, 5.6, 11.8, 1.35, 2.4);
  buildParkBench('sw-bench-promenade-n', -29.5, 5.6, 35.8, 0.85, 2.2);
  buildParkBench('sw-bench-mid-party', -19.9, 5.6, -10.5, 0.0, 2.5);
  buildParkBench('sw-bench-mid-planter', -17.9, 5.6, -2.35, 0.0, 2.5);
  buildParkBench('sw-bench-a-site', -6.8, 5.6, 31.2, -1.57, 2.2);

  // Three Tall Municipal Flagpoles (Blue, Yellow, Red Banners) above the Fountain Plaza Steps (matching reference!)
  for (const [fi, [fx, fz, flagCol]] of ([
    [-20.8, -14.8, '#2b6cb0'],
    [-19.2, -13.6, '#d69e2e'],
    [-17.6, -12.4, '#c53030'],
  ] as [number, number, string][]).entries()) {
    const pole = detailMesh(
      MeshBuilder.CreateCylinder(`sw-flag-pole-${fi}`, { height: 4.8, diameter: 0.1, tessellation: 8 }, scene),
      '#383e42',
      'metal',
    );
    pole.position.set(fx, 5.6 + 2.4, fz);
    pole.metadata = { castShadow: false };
    const banner = angledBox(ctx, `sw-flag-banner-${fi}`, fx + 0.34, 5.6 + 3.35, fz + 0.12, 0.62, 1.65, 0.04, 0.35, flagCol);
    banner.metadata = { castShadow: false };
  }
  // Decorative stone arch column (`party-arch-pillar` at -18.0, -6.4)
  box('sw-party-pillar-plinth', -18.0, 5.95, -6.4, 1.55, 0.7, 1.55, '#8c857a', 'stone');
  box('sw-party-pillar-shaft', -18.0, 6.85, -6.4, 1.25, 1.5, 1.25, '#a49c8e', 'stone');

  // Plaza Information Shelter (`plaza-service-cover` at -9.0, -34.0, y = 2.8m)
  box('sw-plaza-info-shelter', -9.0, 3.92, -34.0, 2.8, 2.25, 2.8, '#8e887d', 'stone');
  box('sw-plaza-info-roof', -9.0, 5.15, -34.0, 3.2, 0.22, 3.2, '#586064', 'metal');

  // Riverside Park Iron Street Lamps & Main Roadway Cobra-Head Streetlights
  for (const [li, [lx, ly, lz]] of ([
    [-25.5, 2.8, -28.0],
    [-41.2, 2.8, -21.5],
    [-41.5, 5.6, -9.0],
    [-40.5, 5.6, 4.5],
    [-35.5, 5.6, 21.5],
    [-26.5, 5.6, 36.5],
    [-16.5, 5.6, 48.8],
    [1.5, 5.6, 51.2],
  ] as [number, number, number][]).entries()) {
    box(`sw-lamp-base-${li}`, lx, ly + 0.25, lz, 0.34, 0.5, 0.34, '#2c3236', 'metal').metadata = { castShadow: false };
    const post = detailMesh(
      MeshBuilder.CreateCylinder(`sw-lamp-post-${li}`, { height: 4.2, diameter: 0.14, tessellation: 8 }, scene),
      '#2c3236',
      'metal',
    );
    post.position.set(lx, ly + 2.4, lz);
    post.metadata = { castShadow: false };
    box(`sw-lamp-hood-${li}`, lx + 0.18, ly + 4.58, lz, 0.48, 0.12, 0.34, '#2c3236', 'metal').metadata = { castShadow: false };
    const globe = detailMesh(
      MeshBuilder.CreateSphere(`sw-lamp-globe-${li}`, { diameter: 0.34, segments: 8 }, scene),
      '#ffe5a8',
    );
    globe.position.set(lx + 0.18, ly + 4.44, lz);
    globe.metadata = { castShadow: false };
  }

  // ===========================================================================
  // 4. Detailed Multi-Part Vehicles (T Service Truck, CT White Van, Roadway Van, A Utility Unit)
  // ===========================================================================
  // Hero Municipal Maintenance Truck in the West Bay of T Service Yard (-12.5, 2.8, -48.2) matching bottom-left of reference image!
  const buildMunicipalTruck = (id: string, tx: number, ty: number, tz: number, yaw = -0.18) => {
    angledBox(ctx, `${id}-chassis`, tx, ty + 0.56, tz, 5.9, 0.36, 2.68, yaw, '#32383c', 'metal');
    angledBox(ctx, `${id}-box`, tx - Math.cos(yaw) * 1.15, ty + 1.38, tz + Math.sin(yaw) * 1.15, 3.6, 1.35, 2.62, yaw, '#e2e4df', 'metal');
    angledBox(ctx, `${id}-stripe`, tx - Math.cos(yaw) * 1.15, ty + 0.92, tz + Math.sin(yaw) * 1.15, 3.65, 0.24, 2.66, yaw, '#d89b2b');
    angledBox(ctx, `${id}-cab`, tx + Math.cos(yaw) * 1.75, ty + 1.34, tz - Math.sin(yaw) * 1.75, 2.05, 1.4, 2.58, yaw, '#e8eae5', 'metal');
    angledBox(ctx, `${id}-glass`, tx + Math.cos(yaw) * 2.28, ty + 1.56, tz - Math.sin(yaw) * 2.28, 0.95, 0.56, 2.34, yaw, '#23343e');
    angledBox(ctx, `${id}-rack-l`, tx - Math.cos(yaw) * 0.4, ty + 2.18, tz - 1.05, 4.6, 0.09, 0.12, yaw, '#c59b2e', 'metal');
    angledBox(ctx, `${id}-rack-r`, tx - Math.cos(yaw) * 0.4, ty + 2.18, tz + 1.05, 4.6, 0.09, 0.12, yaw, '#c59b2e', 'metal');
    for (let r = -1.8; r <= 1.4; r += 0.8) {
      angledBox(ctx, `${id}-rung-${r.toFixed(1)}`, tx + Math.cos(yaw) * r, ty + 2.22, tz - Math.sin(yaw) * r, 0.12, 0.08, 2.26, yaw, '#d4dad8', 'metal');
    }
    for (const [wi, [dx, dz]] of [[-1.85, -1.25], [1.85, -1.25], [-1.85, 1.25], [1.85, 1.25]].entries()) {
      const wx = tx + dx * Math.cos(yaw) + dz * Math.sin(yaw);
      const wz = tz - dx * Math.sin(yaw) + dz * Math.cos(yaw);
      const tire = detailMesh(
        MeshBuilder.CreateCylinder(`${id}-tire-${wi}`, { height: 0.36, diameter: 0.92, tessellation: 14 }, scene),
        '#222528',
      );
      tire.rotation.set(Math.PI / 2, yaw, 0);
      tire.position.set(wx, ty + 0.46, wz);
    }
  };
  buildMunicipalTruck('sw-t-west-hero-truck', -12.2, 2.8, -48.2, -0.18);
  // Detailed white & yellow municipal maintenance truck with cab, utility box, roof ladder rack, and wheels!
  box('sw-t-truck-chassis', 6.0, 3.38, -51.0, 5.85, 0.36, 2.72, '#32383c', 'metal');
  box('sw-t-truck-body-box', 4.85, 4.18, -51.0, 3.55, 1.32, 2.68, '#dcded9', 'metal');
  box('sw-t-truck-stripe', 4.85, 3.72, -51.0, 3.6, 0.24, 2.72, '#d89b2b');
  box('sw-t-truck-cab', 7.78, 4.14, -51.0, 2.1, 1.38, 2.62, '#e2e4df', 'metal');
  box('sw-t-truck-cab-hood', 8.55, 3.82, -51.0, 0.85, 0.74, 2.54, '#dcded9', 'metal');
  box('sw-t-truck-windshield', 8.32, 4.38, -51.0, 0.95, 0.56, 2.36, '#23343e');
  box('sw-t-truck-grille', 8.96, 3.78, -51.0, 0.08, 0.46, 1.85, '#282e32', 'metal');
  box('sw-t-truck-beacon', 7.75, 4.92, -51.0, 0.45, 0.16, 1.15, '#e89d28');
  // Overhead steel roof rack with yellow maintenance ladder bars (matching bottom-left truck in reference!)
  for (const rz of [-52.1, -49.9]) {
    box(`sw-t-truck-rack-rail-${rz}`, 5.5, 4.98, rz, 4.6, 0.08, 0.08, '#c59b2e', 'metal');
  }
  for (let rx = 3.5; rx <= 7.5; rx += 1.0) {
    box(`sw-t-truck-rack-rung-${rx}`, rx, 5.02, -51.0, 0.1, 0.08, 2.28, '#d4dad8', 'metal');
  }
  for (const wx of [4.15, 7.85]) {
    for (const wz of [-52.28, -49.72]) {
      const tire = detailMesh(
        MeshBuilder.CreateCylinder(`sw-t-tire-${wx}-${wz}`, { height: 0.36, diameter: 0.94, tessellation: 14 }, scene),
        '#222528',
      );
      tire.rotation.x = Math.PI / 2;
      tire.position.set(wx, 3.27, wz);
      const hub = detailMesh(
        MeshBuilder.CreateCylinder(`sw-t-hub-${wx}-${wz}`, { height: 0.38, diameter: 0.48, tessellation: 10 }, scene),
        '#9aa0a4',
        'metal',
      );
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 3.27, wz);
    }
  }

  // 4B. CT Compound White Municipal Panel Vans (`ct-security-van` at 12.5..17.8, 45.5..48.5 & compound east parking bay at 28.5, 44.0)
  const buildWhiteServiceVan = (id: string, vx: number, vy: number, vz: number, alongZ = false) => {
    const w = alongZ ? 2.65 : 5.05;
    const d = alongZ ? 5.05 : 2.65;
    box(`${id}-chassis`, vx, vy + 0.44, vz, w, 0.28, d, '#2e3438', 'metal');
    box(`${id}-body`, vx, vy + 1.32, vz, w * 0.96, 1.56, d * 0.96, '#dfe2dd', 'metal');
    box(`${id}-roof`, vx, vy + 2.14, vz, w * 0.88, 0.14, d * 0.88, '#eaede8', 'metal');
    box(`${id}-glass`, alongZ ? vx : vx - 1.45, vy + 1.55, alongZ ? vz - 1.45 : vz, alongZ ? 2.25 : 1.35, 0.58, alongZ ? 1.35 : 2.25, '#253742');
    box(`${id}-bumper`, alongZ ? vx : vx - 2.48, vy + 0.52, alongZ ? vz - 2.48 : vz, alongZ ? 2.55 : 0.18, 0.28, alongZ ? 0.18 : 2.55, '#32383c', 'metal');
    const offsets: [number, number][] = alongZ
      ? [[-1.25, -1.6], [1.25, -1.6], [-1.25, 1.6], [1.25, 1.6]]
      : [[-1.6, -1.25], [1.6, -1.25], [-1.6, 1.25], [1.6, 1.25]];
    for (const [wi, [ox, oz]] of offsets.entries()) {
      const tire = detailMesh(
        MeshBuilder.CreateCylinder(`${id}-tire-${wi}`, { height: 0.32, diameter: 0.86, tessellation: 14 }, scene),
        '#222629',
      );
      if (alongZ) tire.rotation.z = Math.PI / 2;
      else tire.rotation.x = Math.PI / 2;
      tire.position.set(vx + ox, vy + 0.43, vz + oz);
    }
  };
  buildWhiteServiceVan('sw-ct-van-main', 15.15, 5.6, 47.0, false);
  buildWhiteServiceVan('sw-ct-van-bay', 29.2, 5.6, 43.2, true);
  buildWhiteServiceVan('sw-bank-van', -24.9, 5.6, 48.4, false);

  // 4C. Bombsite A Flood Response Utility Unit / Shelter (`a-response-truck` at x: -22.2..-17.6, z: 32.5..37.5, y = 5.6..8.0m)
  // Sculpted as a heavy municipal flood-response mobile command shelter with ribbed steel walls, doors, and roof vents
  box('sw-a-unit-plinth', -19.9, 5.82, 35.0, 4.5, 0.44, 4.9, '#52585c', 'concrete');
  box('sw-a-unit-body', -19.9, 6.92, 35.0, 4.35, 1.85, 4.75, '#8e9290', 'metal');
  box('sw-a-unit-roof', -19.9, 7.92, 35.0, 4.55, 0.18, 4.95, '#686e70', 'metal');
  box('sw-a-unit-door', -17.7, 6.78, 35.0, 0.08, 1.55, 1.45, '#465056', 'metal');
  for (const wx of [-21.75, -18.05]) {
    for (const wz of [33.5, 36.4]) {
      const tire = detailMesh(
        MeshBuilder.CreateCylinder(`sw-a-unit-tire-${wx}-${wz}`, { height: 0.36, diameter: 0.9, tessellation: 14 }, scene),
        '#232729',
      );
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, 6.05, wz);
    }
  }

  // ===========================================================================
  // 5. Tactical Cover Crates, Tarped Cargo, Barriers, Pipes & Manhole Rings
  // ===========================================================================
  const buildDetailedCrate = (id: string, cx: number, baseY: number, cz: number, w: number, h: number, d: number, col = '#9c7a4c', tarped = false) => {
    box(`${id}-core`, cx, baseY + h / 2, cz, w, h, d, col, 'timber');
    // Corner battens & top trim frame
    box(`${id}-cap`, cx, baseY + h - 0.06, cz, w + 0.06, 0.12, d + 0.06, '#7d5f38', 'timber');
    box(`${id}-base`, cx, baseY + 0.06, cz, w + 0.06, 0.12, d + 0.06, '#6e5230', 'timber');
    if (tarped) {
      box(`${id}-tarp`, cx, baseY + h * 0.65, cz, w + 0.1, h * 0.72, d + 0.1, '#3d5846', 'plaster');
    }
  };

  // Bombsite A Crates, Tarped Cargo, Barriers & Dumpster
  buildDetailedCrate('sw-a-control-crate', -9.5, 5.6, 30.75, 2.8, 1.75, 2.4, '#9e7c50', false);
  buildDetailedCrate('sw-a-dice-crate', -15.35, 5.6, 39.6, 2.25, 1.68, 1.95, '#967449', true);
  buildDetailedCrate('sw-a-site-pallet', -25.05, 5.6, 35.0, 1.85, 0.66, 1.95, '#9a784e', false);
  // A Flood Barrier (`a-flood-barrier` at -26.5..-22.5, 26.0..27.6) sculpted as concrete barrier + green tarped cargo stack
  box('sw-a-jersey-base', -24.5, 5.95, 26.8, 3.95, 0.7, 1.55, '#8e908c', 'concrete');
  buildDetailedCrate('sw-a-barrier-cargo', -24.5, 6.3, 26.8, 3.6, 0.65, 1.35, '#8f6f46', true);
  // HQ Bins Dumpster (`a-bins-dumpster` at -6.5..-4.2, 38.5..41.2)
  box('sw-a-dumpster-body', -5.35, 6.25, 39.85, 2.25, 1.3, 2.65, '#36584a', 'metal');
  box('sw-a-dumpster-lid', -5.35, 6.96, 39.85, 2.35, 0.14, 2.75, '#283236', 'metal');

  // Promenade & Yard Jumpable Crates (`long-boost-crate`, `yard-crate-perch`)
  buildDetailedCrate('sw-long-boost-crate', -38.5, 5.6, 20.0, 1.95, 0.72, 1.95, '#95754e', false);
  buildDetailedCrate('sw-yard-crate-perch', 12.65, 2.8, -50.5, 2.25, 0.72, 1.95, '#94744e', false);
  buildDetailedCrate('sw-sw-walkway-crate', 6.8, 2.8, -30.5, 1.65, 1.35, 1.65, '#9c784c', false);

  // Bombsite B Crates, Sandbags & Barrels (`b-flood-bags`, `b-retake-crate`, `b-short-sandbags`, `canal-west-sandbags`, `b-barrels-cluster`)
  buildDetailedCrate('sw-b-flood-crate', 23.75, 0.0, 19.6, 2.45, 1.32, 1.95, '#98754b', false);
  buildDetailedCrate('sw-b-retake-crate', 31.8, 0.0, 31.2, 1.95, 0.72, 1.95, '#967752', false);
  buildDetailedCrate('sw-b-short-crate', 15.85, 0.0, 7.0, 2.65, 1.32, 1.55, '#92724c', true);
  buildDetailedCrate('sw-canal-west-crate', 14.0, 0.0, -16.1, 2.95, 1.25, 1.75, '#8e704a', false);
  buildDetailedCrate('sw-canal-util-crate', 38.1, 0.0, -19.5, 2.15, 0.68, 1.95, '#3b688c', false);

  // Bombsite B Chemical Drums & Cargo Cluster (`b-barrels-cluster` at 34.4..36.6, 27.6..29.6)
  for (const [bi, [bx, bz, col]] of ([
    [35.0, 28.2, '#2f6b9a'],
    [36.0, 28.3, '#b85c37'],
    [35.4, 29.1, '#2f6b9a'],
  ] as [number, number, string][]).entries()) {
    const drum = detailMesh(
      MeshBuilder.CreateCylinder(`sw-b-barrel-${bi}`, { height: 1.38, diameter: 0.84, tessellation: 14 }, scene),
      col,
      'metal',
    );
    drum.position.set(bx, 0.69, bz);
    const rim = detailMesh(
      MeshBuilder.CreateTorus(`sw-b-barrel-rim-${bi}`, { diameter: 0.86, thickness: 0.05, tessellation: 14 }, scene),
      '#d7b239',
      'metal',
    );
    rim.position.set(bx, 1.34, bz);
  }

  // Lower-Right Drainage Manhole Rings & Culvert Pipe Cluster (`drainage-pipe-cluster` at x: 33.0..37.5, z: -36.5..-33.0, y = 0..1.85m)
  // Matches the cylindrical vertical concrete manhole ring & angled half-buried pipe on the sandy mound in the reference!
  const manholeOuter = detailMesh(
    MeshBuilder.CreateCylinder('sw-drainage-manhole-outer', { height: 1.55, diameter: 2.35, tessellation: 20 }, scene),
    '#8c8a82',
    'concrete',
  );
  manholeOuter.position.set(35.6, 0.78, -34.6);
  const manholeInner = detailMesh(
    MeshBuilder.CreateCylinder('sw-drainage-manhole-inner', { height: 1.6, diameter: 1.75, tessellation: 18 }, scene),
    '#2a2c2b',
    'concrete',
  );
  manholeInner.position.set(35.6, 0.81, -34.6);
  const buriedPipe = detailMesh(
    MeshBuilder.CreateCylinder('sw-drainage-buried-pipe', { height: 2.8, diameter: 1.35, tessellation: 16 }, scene),
    '#9c6844',
    'stone',
  );
  buriedPipe.rotation.set(0.25, 0.4, Math.PI / 2 - 0.18);
  buriedPipe.position.set(33.4, 0.62, -34.8);

  // Stacked Concrete Pipes & Traffic Cones in T Spawn Service Yard
  for (const [pi, [px, py, pz]] of ([
    [-0.5, 3.18, -53.2],
    [0.4, 3.18, -53.2],
    [-0.05, 3.82, -53.2],
  ] as [number, number, number][]).entries()) {
    const cPipe = detailMesh(
      MeshBuilder.CreateCylinder(`sw-t-yard-pipe-${pi}`, { height: 2.4, diameter: 0.76, tessellation: 14 }, scene),
      '#94928a',
      'concrete',
    );
    cPipe.rotation.z = Math.PI / 2;
    cPipe.position.set(px, py, pz);
  }
  for (const [ci, [cx, cy, cz]] of ([
    [-8.5, 2.8, -50.8],
    [1.8, 2.8, -49.6],
    [9.8, 2.8, -49.4],
    [13.5, 2.8, -45.2],
    [6.5, 5.6, 48.2],
    [9.2, 5.6, 47.4],
  ] as [number, number, number][]).entries()) {
    const cone = detailMesh(
      MeshBuilder.CreateCylinder(`sw-traffic-cone-${ci}`, { height: 0.64, diameterTop: 0.08, diameterBottom: 0.36, tessellation: 10 }, scene),
      '#e0622c',
    );
    cone.position.set(cx, cy + 0.32, cz);
    cone.metadata = { castShadow: false };
  }

  // East Outfall Sluice Gates recessed flush against the East Retaining Wall (x = 39.2..45.2)
  for (const [i, [px, pz]] of ([[38.8, -28.5], [39.2, -19.5], [45.2, -10.0]] as [number, number][]).entries()) {
    const arch = detailMesh(
      MeshBuilder.CreateCylinder(`sw-outfall-pipe-${i}`, { height: 0.9, diameter: 1.75, tessellation: 18 }, scene),
      '#586164',
      'concrete',
    );
    arch.rotation.z = Math.PI / 2;
    arch.position.set(px, 0.85, pz);
    const gate = box(`sw-sluice-gate-${i}`, px - 0.45, 1.32, pz, 0.16, 1.85, 1.5, '#2f6b9a', 'metal');
    gate.metadata = { castShadow: false };
  }

  // Perimeter yellow safety railings along the Promenade west cliff (`promenade-rail-west`)
  buildRail(ctx, 'sw-promenade-west-rail', -40.85, 5.6, -13.8, -40.85, 5.6, 17.8, '#d7b239', '#454c50', 0.92, 2.6);
  // Planter box on south Promenade (`promenade-planter-south` at -40.5..-36.5, -8.5..-5.5)
  box('sw-promenade-booth-kiosk', -37.25, 6.95, 6.5, 4.4, 2.7, 4.9, '#8e897f', 'stone');
  box('sw-promenade-booth-roof', -37.25, 8.42, 6.5, 4.8, 0.24, 5.3, '#586266', 'metal', true);
}
