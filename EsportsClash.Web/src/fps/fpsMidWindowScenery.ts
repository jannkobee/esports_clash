import {MeshBuilder,type Scene} from '@babylonjs/core';
import {FONTESSA_CT_ENTRANCE, FONTESSA_STAIR_RAIL, LIVE_MID_PASSAGE, LIVE_MID_WINDOW as w} from './fpsLiveTerrain.ts';
import type {VillageBuilder} from './fpsVillageArchitecture.ts';
import {LIVE_WINDOW_FURNITURE} from './fpsMidWindowInterior.ts';
import {FONTESSA_CT_STAIR_TREADS} from './fpsFontessaExpansion.ts';
import { buildFontessaCraft } from './fpsFontessaCraft.ts';

/** Enlarged customs house: civic side wing and ground-level open T door on Mid. */
export function buildMidWindowScenery(scene:Scene,builder:VillageBuilder,exhibition=false):void {
  const { box, detail } = builder;
  const { lantern } = buildFontessaCraft(scene, builder);
  const front = w.frontZ - .12;
  const stone = '#d6bfa2', shadedStone = '#c2ab8c', timber = '#73533d';
  const doorMid = (w.doorMinX + w.doorMaxX) / 2, doorW = w.doorMaxX - w.doorMinX;
  const winMid=(w.windowMinX+w.windowMaxX)/2,winW=w.windowMaxX-w.windowMinX,winH=w.lintelY-w.sillY;
  // The dressed stone meets the existing aperture at its exact sill and jambs.
  for (const x of [w.windowMinX - .10, w.windowMaxX + .10]) for (let row = 0; row < 5; row++) {
    box(`mid-window-stone-reveal-${x}-${row}`, x, w.sillY + (row + .5) * winH / 5,
      front - .01, .20, winH / 5 - .009, .054, row % 2 ? shadedStone : stone);
  }
  box('mid-window-stone-sill', winMid, w.sillY - .057, front - .018, winW + .43, .114, .065, stone);
  box('mid-window-stone-drip-edge', winMid, w.sillY - .137, front - .026, winW + .25, .046, .044, shadedStone);
  box('mid-window-stone-lintel', winMid, w.lintelY + .093, front - .01, winW + .40, .186, .056, stone);
  box('mid-window-stone-lintel-cornice', winMid, w.lintelY + .209, front - .022, winW + .59, .046, .052, '#e1c9a9');
  box('mid-window-stone-lintel-key', winMid, w.lintelY + .097, front - .041, .245, .19, .022, '#dfc7a8');
  {
    const rowHeight = w.doorTopY / 6;
    for (const x of [w.doorMinX - .115, w.doorMaxX + .115]) {
      for (let row = 0; row < 6; row++) box(`mid-window-t-door-jamb-${x}-${row}`,
        x, (row + .5) * rowHeight, front - .008, .23, rowHeight - .008, .063,
        row % 3 === 0 ? shadedStone : stone);
    }
    box('mid-window-t-door-header', doorMid, w.doorTopY + .106, front - .01, doorW + .46, .212, .059, stone);
    box('mid-window-t-door-cornice', doorMid, w.doorTopY + .246, front - .019, doorW + .55, .068, .064, '#e0c7a4');
    // The held-open leaf sits behind the west reveal, clear of the full street opening.
    const leafX = w.doorMinX - .086, hingeZ = w.frontZ + .177;
    const leafDepth = doorW - .08, leafZ = hingeZ + leafDepth / 2;
    box('mid-window-t-open-door-board', leafX, w.doorTopY / 2, leafZ, .07, w.doorTopY - .09, leafDepth, timber);
    for (let board = 1; board < 6; board++) box(`mid-window-t-door-seam-${board}`, leafX + .036,
      w.doorTopY / 2, hingeZ + leafDepth * board / 6, .009, w.doorTopY - .13, .009, '#563c2c');
    for (const y of [.53, 1.71]) {
      box(`mid-window-t-door-crossbar-${y}`, leafX + .039, y, leafZ, .019, .071, leafDepth - .07, '#534b3d');
      box(`mid-window-t-door-hinge-${y}`, leafX + .049, y, hingeZ + .056, .04, .12, .067, '#3b403a');
    }
    box('mid-window-t-door-handle', leafX + .047, 1.01, hingeZ + leafDepth - .126, .027, .076, .065, '#bd9a60');
  }
  const shutterY = 4.04;
  box('mid-window-t-upper-stone-frame', doorMid, shutterY, front - .012, 1.38, 1.36, .059, stone);
  box('mid-window-t-upper-stone-sill', doorMid, shutterY - .704, front - .028, 1.49, .082, .055, shadedStone);
  for (const [i, x] of [doorMid - .281, doorMid + .281].entries()) {
    box(`mid-window-t-upper-timber-shutter-${i}`, x, shutterY, front - .048, .546, 1.12, .042, '#486455');
    for (let row = 0; row < 9; row++) {
      const slat = box(`mid-window-t-upper-timber-louver-${i}-${row}`, x, shutterY - .397 + row * .10,
        front - .074, .442, .065, .022, row % 3 ? '#647e67' : '#6e856c');
      slat.rotation.x = -.27;
    }
    for (const y of [shutterY - .43, shutterY + .40]) box(`mid-window-t-upper-hinge-${i}-${y}`,
      x + (i ? .185 : -.185), y, front - .092, .105, .035, .018, '#3d4740');
  }
  for (const [from, to] of [[w.minX, w.doorMinX - .23], [w.doorMaxX + .23, w.maxX]]) {
    const span = to - from, blocks = Math.ceil(span / .77);
    for (let i = 0; i < blocks; i++) {
      const width = span / blocks, x = from + width * (i + .5);
      box(`mid-window-stone-plinth-${from}-${i}`, x, .245, front - .013, width - .008, .49, .061,
        i % 3 ? '#ac9c87' : '#b8a68e');
    }
    box(`mid-window-stone-plinth-cap-${from}`, (from + to) / 2, .518, front - .022, span, .056, .048, shadedStone);
  }
  // The visible wood ceiling covers the roof slab's clay underside and follows roof cutaway.
  for (let i = 0; i < 15; i++) {
    const span = (w.maxX - w.minX - .24) / 15;
    const x = w.minX + .12 + (i + .5) * span;
    box(`mid-window-house-timber-ceiling-${i}`, x, w.roofY - .024, (w.frontZ + w.maxZ) / 2,
      span - .012, .048, w.maxZ - w.frontZ - .24, i % 3 ? '#84664b' : '#907252').metadata = { cutawayRoof: true };
  }
  for (const z of [17.40, 18.80, 20.31, 21.83, 23.29, 24.79, 25.99]) {
    box(`mid-window-house-timber-joist-${z}`, 0, w.roofY - .134, z, 8.75, .172, .188, timber)
      .metadata = { cutawayRoof: true };
  }
  // Door posts sit on the wall ends at the edges of the side opening, not inside it.
  if(!exhibition)for(const z of [22.14,26.44])box(`mid-window-wide-door-frame-${z}`,-4.47,3.05,z,.12,2.5,.12,'#d4c2a1');
  // Visible stair flights remain inside the house and civic wing behind street doors.
  // Street door posts stand on the jamb ends at most 4 cm proud of the wall (they stood 8 cm into the opening,
  // where bullets crossed them).
  if(!exhibition)for(const z of [22.47,26.23])box(`mid-window-civic-street-frame-${z}`,-15.61,1.3,z,.1,2.6,.1,'#dcc8a5');
  if(!exhibition)box('mid-window-civic-street-top',-15.61,2.65,24.35,.1,.14,3.86,'#dcc8a5');
  const treadDepth = (w.stairEnd - w.stairStart) / w.steps;
  for(let i=0;i<w.steps;i++){
    const h = w.height * (i + 1) / w.steps, z = w.stairStart + (i + .5) * treadDepth;
    const stairX = (w.stairMinX + w.stairMaxX) / 2;
    box(`mid-window-t-interior-stone-nosing-${i}`, stairX, h + .004, z - treadDepth / 2 + .023,
      w.stairMaxX - w.stairMinX - .18, .012, .056, i % 3 ? stone : '#e1caab');
    box(`mid-window-stair-stone-base-${i}`, w.minX + .129, h + .17, z, .054, .34, treadDepth,
      i % 3 ? '#baaa90' : '#c3b095');
    if(!exhibition){
      const depth=.675;
      const sh=(12-i)*.15,x=LIVE_MID_PASSAGE.stairStart-(i+1)*depth+.025;
      box(`mid-window-civic-interior-tread-${i}`,x,sh+.008,24.3,.07,.016,3.6,'#d7c6a5');
    }
  }
  const ctTreads = exhibition ? FONTESSA_CT_STAIR_TREADS : Array.from({length:12}, (_,i) => ({
    minZ:20.5+i*.5, height:(12-i)*.15,
  }));
  for(const [i,tread] of ctTreads.entries())box(`mid-window-ct-interior-tread-${i}`,2.8,tread.height+.008,
    tread.minZ+.027,3.05,.016,.07,'#d7c6a5');
  if(exhibition){
    const { minX, maxX, topY, z } = FONTESSA_CT_ENTRANCE;
    for(const x of [minX-.075,maxX+.075]){
      box(`mid-window-ct-street-frame-${x}`,x,topY/2,z+.125,.15,topY,.07,'#d4c2a1');
      box(`mid-window-ct-street-plinth-${x}`,x,.16,z+.13,.15,.32,.085,'#b5a388');
    }
    box('mid-window-ct-street-top',(minX+maxX)/2,topY+.085,z+.125,maxX-minX+.3,.17,.09,'#ddcbae');
    const rail=FONTESSA_STAIR_RAIL;
    box('mid-window-vault-coping',rail.x,rail.topY-rail.copingDepth/2,(rail.minZ+rail.maxZ)/2,.17,rail.copingDepth,rail.maxZ-rail.minZ,'#c6ab8a');
  }else for(const x of [1.2,4.5]){
    const px=x>3?4.44:1.14;
    box(`mid-window-ct-street-frame-${x}`,px,1.4,26.59,.12,2.8,.14,'#dcc8a5');
  }
  if(!exhibition)box('mid-window-ct-street-top',2.79,2.85,26.59,3.42,.14,.14,'#dcc8a5');
  // Upper windows stay above the ground-level CT doorway.
  for(const x of [-2.8,0,2.8]){
    box(`mid-window-rear-frame-${x}`,x,4.2,w.maxZ+.14,1.35,1.4,.08,'#dac6a4');
    box(`mid-window-rear-shutter-${x}`,x,4.2,w.maxZ+.19,1.12,1.15,.05,'#57716a');
  }
  // Italian masonry trim: corner quoins, belt course, doorway lantern, plaque and roof chimney.
  // Bonded quoins 3 cm proud of the house corners (they stood up to 16 cm out, where shots grazed through them).
  // Beside the CT door (rear east corner) the return along the rear face stays short of the doorway.
  const proud=.03,course=.44,step=.48;
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const fx=sx*(w.maxX+.12),fz=sz<0?w.frontZ-.12:w.maxZ+.12;
    for(let idx=0,y=.38+course/2;y<5.15;y+=step,idx++){
      const nearDoor=y<2.9&&sx>0&&sz>0,alongX=nearDoor?.22:(idx%2===0?.42:.26),alongZ=idx%2===0?.26:.42;
      const qw=alongX+proud,qd=alongZ+proud,qx=fx+sx*(proud-qw/2),qz=fz+sz*(proud-qd/2);
      box(`mid-window-quoin-${sx}-${sz}-${idx}`,qx,y,qz,qw,course,qd,idx%2?'#d9ccb0':'#cdc0a2');
    }
  }
  // The belt course follows the facade but leaves the lowered firing opening clear, meeting its stone reveals.
  const beltMinX=-4.52,beltMaxX=4.52;
  const beltWestEnd=w.windowMinX-.219,beltEastStart=w.windowMaxX+.219;
  box('mid-window-stone-stringcourse-west', (beltMinX + beltWestEnd) / 2, w.sillY - .057, front - .008,
    beltWestEnd - beltMinX, .088, .043, '#c9b293');
  box('mid-window-stone-stringcourse-east', (beltEastStart + beltMaxX) / 2, w.sillY - .057, front - .008,
    beltMaxX - beltEastStart, .088, .043, '#c9b293');
  lantern('mid-window-door-lantern', w.doorMaxX + .49, 2.29, front, 0, -1);
  box('mid-window-brass-postbox', w.doorMaxX + .49, 1.13, front - .017, .22, .27, .046, '#927a53');
  box('mid-window-postbox-slot', w.doorMaxX + .49, 1.19, front - .041, .14, .027, .009, '#4b463e');
  box('mid-window-chimney-shaft',2.2,6.05,23.5,.5,.8,.5,'#d4c7ab');
  box('mid-window-chimney-cap',2.2,6.48,23.5,.62,.08,.62,'#c5b698');
  box('mid-window-chimney-pot',2.2,6.64,23.5,.22,.24,.22,'#b56e50');
  const stairWall = w.minX + .12;
  lantern('mid-window-stair-entry-lantern', stairWall, 2.92, 18.43, 1, 0);
  lantern('mid-window-stair-upper-lantern', stairWall, 4.16, 21.58, 1, 0);
  box('mid-window-stair-timber-frame', stairWall + .027, 2.09, 19.13, .061, .48, .69, timber);
  box('mid-window-stair-route-paper', stairWall + .065, 2.09, 19.13, .017, .37, .58, '#dfceab');
  box('mid-window-stair-route-canal', stairWall + .077, 2.10, 19.13, .012, .057, .47, '#719393');
  for (let i = 0; i < 3; i++) box(`mid-window-stair-route-block-${i}`, stairWall + .078,
    2.08 + (i % 2 ? -.107 : .112), 18.99 + i * .14, .01, .076, .08, '#9d886e');

  // The main furniture continues to use the existing movement and trace volumes.
  const [desk, archive, bench] = LIVE_WINDOW_FURNITURE, deskTop = desk.baseY + desk.height + .026;
  const deskFront = desk.z + desk.depth / 2;
  box('mid-window-desk-timber-top', desk.x, deskTop - .014, desk.z, desk.width - .018, .028, desk.depth - .018, '#9a7855');
  box('mid-window-desk-timber-apron', desk.x, deskTop - .102, deskFront + .008, desk.width - .08, .082, .024, '#664d39');
  for (const [i, x] of [desk.x - .29, desk.x + .29].entries()) for (let row = 0; row < 2; row++) {
    const y = desk.baseY + .235 + row * .23;
    box(`mid-window-desk-timber-drawer-${i}-${row}`, x, y, deskFront + .009, .506, .185, .024, row ? '#8c6b4c' : '#917151');
    box(`mid-window-desk-timber-inset-${i}-${row}`, x, y, deskFront + .025, .438, .131, .012, '#795c43');
    box(`mid-window-desk-brass-pull-${i}-${row}`, x, y + .011, deskFront + .033, .12, .021, .019, '#b69b60');
  }
  box('mid-window-interior-desk-blotter', desk.x - .12, deskTop + .009, desk.z + .09, .57, .018, .40, '#405d50');
  const ledgerX = desk.x - .19, ledgerZ = desk.z + .07;
  box('mid-window-interior-ledger-cover', ledgerX, deskTop + .028, ledgerZ, .448, .025, .29, '#624d3a');
  box('mid-window-interior-ledger-spine', ledgerX, deskTop + .046, ledgerZ, .025, .022, .272, '#ad997b');
  for (const [page, x] of [ledgerX - .109, ledgerX + .109].entries()) {
    box(`mid-window-interior-ledger-page-${page}`, x, deskTop + .045, ledgerZ, .193, .013, .26, '#e4d4b3');
    for (let row = 0; row < 5; row++) box(`mid-window-interior-ledger-rule-${page}-${row}`, x,
      deskTop + .054, ledgerZ - .069 + row * .034, .131, .003, .006, row ? '#aaa18b' : '#88674f');
  }
  for (const [i, color] of ['#657069', '#854e40', '#9d8758'].entries()) {
    const y = deskTop + .033 + i * .052;
    box(`mid-window-interior-ledger-stack-${i}`, desk.x + .42, y, desk.z + .10, .318, .052, .246, color);
    box(`mid-window-interior-ledger-stack-pages-${i}`, desk.x + .42, y, desk.z + .225, .277, .034, .014, '#ded1af');
  }
  const lampX = desk.x + .43, lampZ = desk.z - .24;
  const lamp = detail(MeshBuilder.CreateCylinder('mid-window-interior-desk-lamp-shade',
    { height: .147, diameterTop: .14, diameterBottom: .33, tessellation: 12 }, scene), '#4d7867');
  lamp.position.set(lampX, deskTop + .389, lampZ);
  box('mid-window-interior-desk-lamp-base', lampX, deskTop + .027, lampZ, .169, .054, .153, '#b29760');
  box('mid-window-interior-desk-lamp-stem', lampX, deskTop + .217, lampZ, .025, .341, .025, '#a78b54');
  box('mid-window-interior-desk-lamp-reflector', lampX, deskTop + .31, lampZ, .19, .016, .121, '#e4c686');

  const rearWall = w.maxZ - .12;
  const panelStart = w.minX + .16, panelEnd = 1.06;
  const rearPanelCount = 7, rearPanelWidth = (panelEnd - panelStart) / rearPanelCount;
  for (let i = 0; i < rearPanelCount; i++) {
    const x = panelStart + (i + .5) * rearPanelWidth;
    box(`mid-window-archive-timber-wainscot-${i}`, x, w.height + .36, rearWall - .012,
      rearPanelWidth - .007, .72, .049, i % 3 ? '#87694e' : '#795c44');
    box(`mid-window-archive-timber-wainscot-inset-${i}`, x, w.height + .365, rearWall - .044,
      rearPanelWidth - .15, .478, .019, '#987759');
  }
  box('mid-window-archive-timber-dado', (panelStart + panelEnd) / 2, w.height + .758, rearWall - .027,
    panelEnd - panelStart, .076, .074, '#684b37');
  const archiveFront = archive.z - archive.depth / 2;
  for (const [column, x] of [archive.x - .337, archive.x + .337].entries()) {
    box(`mid-window-archive-timber-cabinet-door-${column}`, x, archive.baseY + .88, archiveFront - .013,
      .643, 1.68, .027, '#806147');
    for (const [row, y] of [archive.baseY + .44, archive.baseY + 1.225].entries()) {
      box(`mid-window-archive-timber-cabinet-panel-${column}-${row}`, x, y, archiveFront - .032,
        .511, row ? .645 : .542, .019, '#997456');
      box(`mid-window-archive-label-holder-${column}-${row}`, x, y + .135, archiveFront - .045,
        .146, .058, .016, '#aa8f5d');
      box(`mid-window-archive-label-${column}-${row}`, x, y + .135, archiveFront - .055,
        .119, .032, .009, '#e0cba4');
    }
    box(`mid-window-archive-brass-handle-${column}`, x + (column ? -.221 : .221), archive.baseY + .88,
      archiveFront - .039, .045, .117, .023, '#b59861');
  }
  box('mid-window-archive-timber-cabinet-crown', archive.x, archive.baseY + archive.height + .024, archive.z,
    archive.width - .018, .05, archive.depth - .018, '#76543c');
  box('mid-window-interior-bench-cushion', bench.x, bench.baseY + bench.height + .024, bench.z,
    bench.width - .08, .048, bench.depth - .066, '#516e5d');
  box('mid-window-interior-bench-latch', bench.x, bench.baseY + .24, bench.z - bench.depth / 2 - .009, .08, .12, .02, '#ad9363');

  const chartX = w.maxX - .174, chartY = 3.98, chartZ = 19.06;
  box('mid-window-room-timber-chart-frame', chartX, chartY, chartZ, .061, 1.13, 1.34, timber);
  box('mid-window-interior-harbor-chart-paper', chartX - .037, chartY, chartZ, .023, .975, 1.18, '#dfcea9');
  box('mid-window-interior-harbor-chart-canal', chartX - .053, chartY + .035, chartZ, .011, .103, 1.10, '#719494');
  box('mid-window-interior-harbor-chart-harbor', chartX - .053, chartY + .145, chartZ + .39, .011, .29, .305, '#719494');
  for (let i = 0; i < 5; i++) for (const row of [-1, 1]) box(`mid-window-interior-harbor-chart-block-${i}-${row}`,
    chartX - .055, chartY + row * .223 + .022 * (i % 3), chartZ - .422 + i * .176,
    .011, row > 0 && i > 3 ? .104 : .198, .119, i % 3 ? '#a89272' : '#889475');
  for (const z of [chartZ - .215, chartZ + .161]) box(`mid-window-interior-harbor-chart-bridge-${z}`,
    chartX - .061, chartY + .036, z, .014, .143, .027, '#ede0bb');
  box('mid-window-room-timber-dispatch-frame', -.21, 3.49, rearWall - .026, 1.32, .827, .055, '#6d503b');
  box('mid-window-interior-dispatch-backing', -.21, 3.49, rearWall - .058, 1.218, .735, .019, '#687768');
  for (let i = 0; i < 4; i++) {
    const x = -.653 + i * .295, y = 3.47 + (i % 2) * .10;
    const slip = box(`mid-window-interior-dispatch-slip-${i}`, x, y, rearWall - .072,
      .216, .36, .012, i % 2 ? '#ded0ad' : '#e9dab9');
    slip.rotation.z = (i % 2 ? -1 : 1) * .077;
    box(`mid-window-interior-dispatch-pin-${i}`, x, y + .147, rearWall - .081, .032, .031, .011,
      i % 2 ? '#ad905c' : '#784e45');
  }
  lantern('mid-window-archive-lantern-west', -3.92, 4.17, rearWall, 0, -1);
  lantern('mid-window-archive-lantern-east', .68, 4.17, rearWall, 0, -1);
  box('mid-window-interior-annex-route-board',-10.7,3.65,26.32,1.5,.6,.045,'#537265');
  for(let i=0;i<3;i++)box(`mid-window-interior-annex-route-mark-${i}`,-11.1+i*.36,3.65,26.289,.25,.06,.012,'#d9cba6');
}
