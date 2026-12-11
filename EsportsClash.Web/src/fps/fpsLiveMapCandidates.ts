// Map-generated tactical candidates (Wave 2 W2-3 / W2-5 / W2-6; owner, 2026-12-10): every go-here point bots use
// comes from the map's geometry and navigation graph, never from authored per-map lists. The result has the shape of
// the authored `LiveTacticalProfile`, so readers swap their source without changing their logic. Labels that send no
// bot anywhere (callouts, area classification, physical chokes, spawn direction, surfaces) are kept from the map.
import type { FpsPoint } from './fpsSpatialWorld.ts';
import type { LiveMapRuntime, LivePlantChoice, LiveSiteTactics, LiveTacticalProfile } from './fpsLiveMapTypes.ts';
import { liveSiteHolds } from './fpsLivePositionDanger.ts';
import { discoverSiteCorridors, livePlantSite } from './fpsLivePlanning.ts';

const cache = new WeakMap<LiveMapRuntime, LiveTacticalProfile>();
const planar = (a: FpsPoint, b: FpsPoint) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: FpsPoint): FpsPoint => ({ x: p.x, z: p.z, level: p.level });
/** Readers still index some lists by slot (P3 step 5 converts them to scored picks); a short generated list repeats
 *  its own points in order so those reads stay in range. */
const atLeast = <T,>(list: T[], n = 5): T[] => list.length && list.length < n ? Array.from({ length: n }, (_, i) => list[i % list.length]) : list;

/** The generated profile for a map, built once per runtime (deterministic; depends only on the map). */
export function generatedTacticalProfile(runtime: LiveMapRuntime): LiveTacticalProfile {
  const saved = cache.get(runtime);
  if (saved) return saved;
  const authored = runtime.definition.tactical;
  const { attackers, defenders } = runtime.definition.spawns;
  const fromAtt = new Map<FpsPoint, number>(), fromDef = new Map<FpsPoint, number>();
  const dAtt = (p: FpsPoint) => { let v = fromAtt.get(p); if (v === undefined) { v = runtime.pathLength(attackers, p); fromAtt.set(p, v); } return v; };
  const dDef = (p: FpsPoint) => { let v = fromDef.get(p); if (v === undefined) { v = runtime.pathLength(defenders, p); fromDef.set(p, v); } return v; };
  const finite = (p: FpsPoint) => Number.isFinite(dAtt(p)) && Number.isFinite(dDef(p));

  /** A point `back` metres from `to` along the attackers' route to it. */
  const backFrom = (to: FpsPoint, back: number): FpsPoint => {
    const path = runtime.findPath(attackers, to, [], 0);
    let left = back;
    for (let i = path.length - 1; i > 0; i--) {
      const a = path[i - 1], b = path[i], seg = planar(a, b);
      if (seg >= left) { const t = left / Math.max(seg, 1e-6); return runtime.safePoint({ x: b.x + (a.x - b.x) * t, z: b.z + (a.z - b.z) * t, level: b.level }); }
      left -= seg;
    }
    return point(path[0] ?? attackers);
  };

  const site = (key: 'A' | 'B'): LiveSiteTactics => {
    const centre = runtime.definition.sites[key];
    const corridors = discoverSiteCorridors(runtime, key).filter(c => finite(c.point));
    // Entries: corridors meant as entries, and every corridor the attackers reach first.
    const entryCorridors = corridors.filter(c => c.purpose === 'entry' || dAtt(c.point) <= dDef(c.point));
    const entries = (entryCorridors.length ? entryCorridors : corridors).map(c => point(c.point));
    // Corridors the defenders reach first are their side: retake mouths and staging.
    const ctSide = corridors.filter(c => dDef(c.point) < dAtt(c.point)).map(c => point(c.point));
    const retake = ctSide.length ? ctSide : corridors.map(c => point(c.point));
    const holds = liveSiteHolds(runtime, key, attackers).map(h => point(h.point));
    const postPlant = liveSiteHolds(runtime, key, defenders).map(h => point(h.point));
    const plantChoices: LivePlantChoice[] = [];
    for (const radius of [0, 2.5, 4.5]) for (let i = 0; i < (radius ? 8 : 1); i++) {
      const a = i * Math.PI / 4, p = runtime.safePoint({ x: centre.x + Math.sin(a) * radius, z: centre.z + Math.cos(a) * radius, level: centre.level });
      if (!runtime.walkable(p) || livePlantSite(p, runtime) !== key || plantChoices.some(c => planar(c, p) < 1.5)) continue;
      // Open when an attacker entry sees it at standing height (planLivePlant reads "main" as open).
      const eye = (q: FpsPoint) => runtime.terrain.groundHeight(q) + 1.6;
      const open = entries.some(e => runtime.sightline(e, p, eye(e), eye(p)));
      plantChoices.push({ ...point(p), style: open ? `main ${radius ? 'ring' : 'centre'}` : `covered ${radius ? 'ring' : 'centre'}` });
    }
    if (!plantChoices.length) plantChoices.push({ ...point(centre), style: 'main centre' });
    return {
      entries: atLeast(entries),
      staging: atLeast(entries.map(e => backFrom(e, 14))),
      rally: atLeast(entries.map(e => backFrom(e, 9))),
      flash: holds[0] ?? point(centre),
      holds: atLeast(holds),
      postPlant: atLeast(postPlant),
      postPlantCheeky: postPlant.slice(3),
      retakeEntrances: atLeast(retake),
      retakeStaging: atLeast(retake),
      retakeExtras: [],
      plantChoices,
    };
  };
  const A = site('A'), B = site('B');

  // Mid: nav nodes the map classifies as Mid, reachable from both spawns.
  const mid = runtime.navNodes.filter(n => authored.intelClassify(n) === 'Mid' && finite(n));
  const pool = mid.length ? mid : runtime.navNodes.filter(finite);
  const by = (score: (n: FpsPoint) => number, from = pool) => from.reduce((best, n) => score(n) < score(best) ? n : best, from[0]);
  // Control: where the two spawns arrive at the same time.
  const control = point(by(n => Math.abs(dAtt(n) - dDef(n)) + .01 * (dAtt(n) + dDef(n))));
  const approach = point(by(n => Math.abs(dAtt(n) - .6 * dAtt(control)) + planar(n, control) * .2));
  const splits = { A: point(by(n => runtime.pathLength(n, runtime.definition.sites.A) + Math.max(0, dAtt(n) - dDef(n)))),
    B: point(by(n => runtime.pathLength(n, runtime.definition.sites.B) + Math.max(0, dAtt(n) - dDef(n)))) };
  const axis = Math.atan2(defenders.x - attackers.x, defenders.z - attackers.z);
  const lateral = (n: FpsPoint) => (n.x - control.x) * Math.cos(axis) - (n.z - control.z) * Math.sin(axis);
  const near = pool.filter(n => planar(n, control) < 16);
  const flank = near.length >= 2 ? near : pool;
  const underpass = { west: point(by(n => lateral(n), flank)), east: point(by(n => -lateral(n), flank)) };
  // The window hold: the highest walkable Mid floor near control that sees it.
  const ground = (n: FpsPoint) => runtime.terrain.groundHeight(n);
  const seesControl = near.filter(n => runtime.sightline(n, control, ground(n) + 1.6, ground(control) + 1.6));
  const hold = point(by(n => -ground(n) + planar(n, control) * .05, seesControl.length ? seesControl : [control]));

  const deep = (s: LiveSiteTactics) => [...s.holds].sort((a, b) => dAtt(b) - dAtt(a) || a.x - b.x || a.z - b.z).slice(0, 3);
  const lurk = (key: 'A' | 'B') => {
    const flanks = discoverSiteCorridors(runtime, key).filter(c => c.purpose === 'flank' && finite(c.point)).map(c => point(c.point));
    return flanks.length ? flanks : (key === 'A' ? A : B).entries;
  };
  const profile: LiveTacticalProfile = {
    A, B,
    mid: { approach, control, underpass, window: { hold, watch: control, rearApproach: hold }, splits },
    chokes: authored.chokes,
    callouts: authored.callouts,
    intelClassify: authored.intelClassify,
    assaultExtras: () => [],
    anchorPoints: { A: deep(A), B: deep(B) },
    lurkPoints: { A: lurk('A'), B: lurk('B') },
    spawnDirection: authored.spawnDirection,
    ...(authored.surfaceRegions ? { surfaceRegions: authored.surfaceRegions } : {}),
  };
  cache.set(runtime, profile);
  return profile;
}
