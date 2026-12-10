// Audit: perch danger as the code computes it vs. a body standing on the crate top.
const W = process.argv[2];
const { getLiveMapRuntime } = await import(`${W}/src/fps/fpsLiveMapRegistry.ts`);
const { livePositionDanger } = await import(`${W}/src/fps/fpsLivePositionDanger.ts`);
const { liveBodyVisionPoints } = await import(`${W}/src/fps/fpsLiveBallistics.ts`);
const map = getLiveMapRuntime('fontessa');
const origin = map.definition.spawns.attackers;
const planar = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Same distance field as the module (Dijkstra over nav graph from the nearest node to origin).
function nearestNode(p) { let b = -1, bd = Infinity; const lv = p.level ?? 'street';
  map.navNodes.forEach((n, i) => { if ((n.level ?? 'street') !== lv) return; const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; }
const N = map.navNodes.length, dist = new Float64Array(N).fill(Infinity); const s = nearestNode(origin); dist[s] = 0;
const done = new Uint8Array(N);
for (;;) { let i = -1, bd = Infinity; for (let k = 0; k < N; k++) if (!done[k] && dist[k] < bd) { bd = dist[k]; i = k; } if (i < 0) break; done[i] = 1;
  for (const j of map.neighbors[i]) { const d = dist[i] + planar(map.navNodes[i], map.navNodes[j]); if (d < dist[j]) dist[j] = d; } }
function share(threat, eyeY, spot, standY) {
  const pts = liveBodyVisionPoints({ x: spot.x, z: spot.z, crouch: false, jumpY: standY, yaw: Math.atan2(threat.x - spot.x, threat.z - spot.z) });
  let seen = 0; for (const p of pts) if (map.sightline(threat, { x: p.x, z: p.z, level: spot.level }, eyeY, p.y)) seen++;
  return seen / pts.length;
}
// exposure / watched / raw (coverStep ignored, same for both variants) for a body at `spot` standing at `standY`, ranked from `nodeSpot`.
function exposure(spot, standY, nodeSpot) {
  const here = nearestNode(nodeSpot), own = dist[here], sectors = Array.from({ length: 12 }, () => []);
  map.navNodes.forEach((n, i) => { if (!(dist[i] < own - 2)) return; const d2 = (n.x - spot.x) ** 2 + (n.z - spot.z) ** 2; if (d2 < 16 || d2 > 1024) return;
    const b = Math.atan2(n.x - spot.x, n.z - spot.z); sectors[Math.min(11, Math.floor((b + Math.PI) / (2 * Math.PI) * 12))].push({ i, d2 }); });
  const seen = [];
  for (const l of sectors) { if (!l.length) continue; l.sort((a, b) => a.d2 - b.d2); const picks = l.length <= 2 ? l : [l[0], l[Math.floor(l.length / 2)]];
    let best = 0, bn; for (const it of picks) { const n = map.navNodes[it.i]; const sh = share(n, map.terrain.groundHeight(n) + 1.6, spot, standY); if (sh > 0 && sh >= best) { best = sh; bn = n; } }
    if (best > 0) seen.push({ b: Math.atan2(bn.x - spot.x, bn.z - spot.z), share: best }); }
  const exp = seen.reduce((a, s) => a + s.share, 0); let watched = 0;
  for (const c of seen) { const w = seen.reduce((a, s) => a + (Math.abs(Math.atan2(Math.sin(s.b - c.b), Math.cos(s.b - c.b))) <= 40 * Math.PI / 180 ? s.share : 0), 0); if (w > watched) watched = w; }
  return { angles: seen.length, exp: +exp.toFixed(2), raw: +(.25 * Math.min(1.5, watched) + .9 * Math.max(0, exp - watched)).toFixed(3) };
}
const rows = [];
for (const perch of map.jumpablePerches) {
  const top = perch.top, walk = map.walkable(top), used = walk ? top : map.safePoint(top);
  const code = livePositionDanger(map, top, origin);
  const floor = map.terrain.groundHeight(top);
  const asCode = exposure(used, map.terrain.groundHeight(used), used); // replicates code's spot (minus coverStep)
  const onTop = exposure(top, perch.height, perch.approach);           // body standing on the crate top
  const nearSite = ['A', 'B'].map(k => [k, planar(top, map.definition.sites[k])]).sort((a, b) => a[1] - b[1])[0];
  rows.push({ id: perch.id, site: nearSite[0], dSite: +nearSite[1].toFixed(1), h: +(perch.height - floor).toFixed(2), walkable: walk,
    snap: +planar(top, used).toFixed(2), codeDanger: +code.danger.toFixed(3), codeRaw: asCode.raw, codeAngles: asCode.angles, topRaw: onTop.raw, topAngles: onTop.angles });
}
console.log(JSON.stringify(rows, null, 0).replace(/\},\{/g, '},\n{'));
const inRange = rows.filter(r => r.dSite < 21);
console.log(`perches ${rows.length}; non-walkable top ${rows.filter(r => !r.walkable).length}; within 21 m of a site ${inRange.length}`);
console.log(`within 21 m: topRaw > codeRaw + .08 in ${inRange.filter(r => r.topRaw > r.codeRaw + .08).length}, < codeRaw - .08 in ${inRange.filter(r => r.topRaw < r.codeRaw - .08).length}`);
