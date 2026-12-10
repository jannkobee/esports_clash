const W = process.argv[2];
const { getLiveMapRuntime } = await import(`${W}/src/fps/fpsLiveMapRegistry.ts`);
const { livePositionDanger } = await import(`${W}/src/fps/fpsLivePositionDanger.ts`);
const map = getLiveMapRuntime('fontessa');
for (const k of ['A', 'B']) { const s = map.definition.sites[k]; console.log(k, map.walkable(s), livePositionDanger(map, s, map.definition.spawns.attackers).danger.toFixed(3)); }
for (const p of map.jumpablePerches) { const c = { x: Math.round(p.top.x / .25) * .25, z: Math.round(p.top.z / .25) * .25, level: p.top.level }; const sp = map.walkable(c) ? c : map.safePoint(c);
  console.log(p.id, 'cell', c.x, c.z, '-> spot', sp.x.toFixed(2), sp.z.toFixed(2), 'floor', map.terrain.groundHeight(sp).toFixed(2), 'top', p.height.toFixed(2)); }
