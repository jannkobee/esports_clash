import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from '../src/fps/fpsPlayerArchitecture.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from '../src/fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from '../src/fps/fpsSkillProfile.ts';
import { FpsLiveSimulation } from '../src/fps/fpsLiveSimulation.ts';
import { getFontessaExhibitionRuntime } from '../src/fps/fpsLiveMap.ts';
import { livePositionDanger } from '../src/fps/fpsLivePositionDanger.ts';

const map = getFontessaExhibitionRuntime();
const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };

function seededMatch(seed) {
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `hold-quality-${seed}-${i}`, name: `Op ${i}`,
    stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [p.id, {
      id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
      personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length],
      dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5,
    }])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const profiles = Object.fromEntries(cards.map(p => [
    p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z'),
  ]));
  return new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, {
    mapId: 'fontessa', exhibitionMap: true, skillProfiles: profiles,
  });
}

function coverDistance(actor) {
  const floor = map.terrain.groundHeight(actor);
  return map.movementSolidsAt(actor, actor, 1.55).reduce((best, wall) => {
    if ((wall.baseY ?? 0) > floor + .12 || wall.height < floor + .68 || wall.height > floor + 1.48) return best;
    const dx = Math.max(wall.minX - actor.x, 0, actor.x - wall.maxX);
    const dz = Math.max(wall.minZ - actor.z, 0, actor.z - wall.maxZ);
    return Math.min(best, Math.hypot(dx, dz));
  }, Infinity);
}

function hasNearbyCover(actor) {
  const floor = map.terrain.groundHeight(actor);
  return map.movementSolidsAt(actor, actor, 1.55).some(wall => {
    if ((wall.baseY ?? 0) > floor + .12 || wall.height < floor + .68) return false;
    const dx = Math.max(wall.minX - actor.x, 0, actor.x - wall.maxX);
    const dz = Math.max(wall.minZ - actor.z, 0, actor.z - wall.maxZ);
    return Math.hypot(dx, dz) <= 1.15;
  });
}

const totals = {
  holdTicks: 0, crouchHoldTicks: 0, cornerHoldTicks: 0, openHoldTicks: 0,
  waistCoverTicks: 0, coverStepTicks: 0, cornerCrouchUsed: 0,
};

for (const seed of [101, 202]) {
  const sim = seededMatch(seed);
  for (let i = 0; i < 40000 && sim.round <= 3 && sim.phase !== 'finished'; i++) {
    sim.step();
    sim.drainAudioCues();
    if (sim.phase !== 'live' || sim.bomb.status === 'planted') continue;
    for (const actor of sim.actors) {
      if (actor.attacking || actor.hp <= 0 || actor.target || sim.time - (actor.lastShot ?? -99) < 2
        || actor.channel > 0 || actor.speed > .5) continue;
      const site = ['A', 'B'].some(key => {
        const point = sim.map.definition.sites[key];
        return Math.hypot(actor.x - point.x, actor.z - point.z) < 22
          && (actor.level ?? 'street') === (point.level ?? 'street');
      });
      if (!site || !['Holding', 'Crouch-holding', 'Holding flank timing'].includes(actor.action)) continue;
      const nearWaistCover = coverDistance(actor) <= 1.15;
      const nearCover = hasNearbyCover(actor);
      const danger = livePositionDanger(map, actor, map.definition.spawns.attackers, actor.crouch);
      totals.holdTicks++;
      if (actor.action === 'Crouch-holding' && actor.holdCrouch) totals.crouchHoldTicks++;
      if (nearCover) totals.cornerHoldTicks++;
      else totals.openHoldTicks++;
      if (nearWaistCover) {
        totals.waistCoverTicks++;
        if (actor.holdCrouch) totals.cornerCrouchUsed++;
      }
      if (danger.coverStep) totals.coverStepTicks++;
    }
  }
}

const pct = value => totals.holdTicks ? `${(100 * value / totals.holdTicks).toFixed(1)}%` : 'n/a';
console.log(JSON.stringify({
  seeds: [101, 202],
  holdTicks: totals.holdTicks,
  crouchHoldPct: pct(totals.crouchHoldTicks),
  cornerHoldPct: pct(totals.cornerHoldTicks),
  openHoldPct: pct(totals.openHoldTicks),
  waistCoverHoldPct: pct(totals.waistCoverTicks),
  coverStepPct: pct(totals.coverStepTicks),
  cornerCrouchUsed: `${totals.cornerCrouchUsed}/${totals.waistCoverTicks}`,
}, null, 2));
