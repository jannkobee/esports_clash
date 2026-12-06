// Radio-call churn and mid-round purpose audit for the live 3D simulation.
// Counts, per side and round: radio messages, IGL calls, repeated messages (the same text from the same team
// inside 15 s), call flips (a call label returning after another call replaced it), and team-order changes;
// and, outside fights: goal reversals per player-minute and how AWP players spend quiet pre-plant time.
// Usage (from EsportsClash.Web):
//   node --experimental-strip-types scripts/audit-live-calls.mjs [--map=fontessa] [--seeds=101,202] [--rounds=8] [--json] [--examples=6] [--trace]
import { FPS_T_POSITIONS, FPS_CT_POSITIONS } from '../src/fps/fpsPlayerArchitecture.ts';
import { FpsLiveSimulation } from '../src/fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from '../src/fps/fpsIdentity.ts';
import { generateFpsSkillProfile } from '../src/fps/fpsSkillProfile.ts';
import { LIVE_WEAPONS } from '../src/fps/fpsLiveWeapons.ts';

const arg = (k, f) => process.argv.find(v => v.startsWith(`--${k}=`))?.split('=')[1] ?? f;
const mapId = arg('map', 'fontessa');
const seeds = arg('seeds', '101,202').split(',').map(Number);
const roundsPerSeed = Number(arg('rounds', '8'));
const examples = Number(arg('examples', '0'));
const plan = { tempo: .6, structure: .7, aggression: .5, preparation: .7, freedom: .5, economy: .8 };
const coach = { ...plan, rigidity: .7, communication: .7, leadership: .7, adaptability: .7, development: .5 };
const chemistry = { trust: .6, communication: .6, understanding: .6, leadershipAcceptance: .6, roleCompetition: .3 };
const side = () => ({ radio: 0, igl: 0, repeats: 0, flips: 0, orderChanges: 0, actorSeconds: 0, reversals: 0,
  sniperQuiet: 0, sniperStill: 0, sniperForward: 0, sniperSeconds: 0 });
const trace = process.argv.includes("--trace");
const out = { T: side(), CT: side(), rounds: 0, tWins: 0, plants: 0, loopExamples: [] };
const norm = m => m.replace(/\d+(\.\d+)?/g, '#').replace(/\s+/g, ' ').trim();

for (const seed of seeds) {
  const cards = Array.from({ length: 10 }, (_, i) => ({ id: `calls-${seed}-${i}`, name: `Operative ${i}`, stats: { rifling: 70, sniping: 70, entry: 70, utility: 70, positioning: 70, shotcalling: 70 } }));
  const identity = { players: Object.fromEntries(cards.map((p, i) => [p.id, { id: p.id, assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] }, personality: FPS_IDENTITY_PERSONALITIES[(i + seed) % FPS_IDENTITY_PERSONALITIES.length], dna: generatePlayerDNA(p.id), intensity: .6, roleSuitability: .6, familiarity: .5 }])), teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } } };
  const profiles = Object.fromEntries(cards.map(p => [p.id, generateFpsSkillProfile(p.id, seed, '2026-11-16T00:00:00.000Z')]));
  const rounds = [];
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), seed, identity, { mapId, skillProfiles: profiles, onRoundComplete: r => rounds.push(r) });
  const sideOf = p => p.attacking ? 'T' : 'CT';
  let roundLog = { T: [], CT: [] }, lastRound = -1, lastOrder = {}, goals = new Map();
  const radio = sim.radio.bind(sim);
  sim.radio = (p, message, force, meta) => {
    const before = p.radioAt;
    radio(p, message, force, meta);
    if (p.radioAt === before || sim.phase !== 'live') return;
    const s = sideOf(p), log = roundLog[s], text = norm(message), at = sim.time;
    out[s].radio++;
    if (message.startsWith('IGL')) {
      out[s].igl++;
      const label = text.split(' — ')[0];
      const calls = log.filter(l => l.igl);
      if (calls.length && calls[calls.length - 1].label !== label && calls.some(l => l.label === label)) out[s].flips++;
    }
    if (log.some(l => l.text === text && at - l.at < 15)) {
      out[s].repeats++;
      if (out.loopExamples.length < examples) out.loopExamples.push({ seed, round: sim.round, side: s, at: +at.toFixed(1), message, bomb: sim.bomb.status });
    }
    if (trace) console.log(`r${sim.round} ${s} ${at.toFixed(1)} [${sim.bomb.status}] ${p.name}: ${message}`);
    log.push({ at, text, igl: message.startsWith('IGL'), label: text.split(' — ')[0] });
  };
  for (let step = 0; step < 400000 && sim.phase !== 'finished' && rounds.length < roundsPerSeed; step++) {
    sim.step(); sim.drainAudioCues?.();
    if (sim.round !== lastRound) { lastRound = sim.round; roundLog = { T: [], CT: [] }; lastOrder = {}; goals.clear(); }
    if (sim.phase !== 'live') continue;
    for (const team of ['blue', 'red']) {
      const o = sim.informationOrders[team], key = `${o.mode}:${o.site ?? ''}:${o.opportunityId ?? ''}`;
      const s = team === sim.attackTeam ? 'T' : 'CT';
      if (lastOrder[team] !== undefined && lastOrder[team] !== key) { out[s].orderChanges++; if (trace) console.log(`r${sim.round} ${s} ${sim.time.toFixed(1)} ORDER ${lastOrder[team]} -> ${key} (${o.reason})`); }
      lastOrder[team] = key;
    }
    const dt = 1 / 30;
    for (const p of sim.actors) {
      if (p.hp <= 0) continue;
      const s = sideOf(p), fighting = !!p.target || sim.time - (p.lastShot ?? -99) < 2 || p.channel > 0;
      if (fighting) continue;
      out[s].actorSeconds += dt;
      const old = goals.get(p);
      if (old && p.goal && Math.hypot(old.x - p.goal.x, old.z - p.goal.z) > 3) {
        const a = Math.hypot(old.x - p.x, old.z - p.z), b = Math.hypot(p.goal.x - p.x, p.goal.z - p.z);
        if (a > 2.2 && b > 0.5 && ((old.x - p.x) * (p.goal.x - p.x) + (old.z - p.z) * (p.goal.z - p.z)) / (a * b) < .25) out[s].reversals++;
      }
      if (p.goal) goals.set(p, { x: p.goal.x, z: p.goal.z });
      if (LIVE_WEAPONS[p.primaryWeapon ?? p.weapon]?.category === 'sniper' && sim.bomb.status !== 'planted') {
        out[s].sniperQuiet += dt;
        if (p.speed < .4) out[s].sniperStill += dt;
        const enemySpawn = p.attacking ? sim.map.definition.spawns.defenders : sim.map.definition.spawns.attackers;
        const ownSpawn = p.attacking ? sim.map.definition.spawns.attackers : sim.map.definition.spawns.defenders;
        const toEnemy = Math.hypot(p.x - enemySpawn.x, p.z - enemySpawn.z), toOwn = Math.hypot(p.x - ownSpawn.x, p.z - ownSpawn.z);
        if (toEnemy < toOwn) out[s].sniperForward += dt;
      }
    }
  }
  out.rounds += rounds.length;
  out.tWins += rounds.filter(r => r.winner === (r.attackTeam ?? 'blue') || r.attackersWon).length;
  out.plants += rounds.filter(r => r.planted || r.bombPlanted).length;
}
const r = Math.max(1, out.rounds);
const summary = Object.fromEntries(['T', 'CT'].map(s => [s, {
  radioPerRound: +(out[s].radio / r).toFixed(2), iglCallsPerRound: +(out[s].igl / r).toFixed(2),
  repeatedPerRound: +(out[s].repeats / r).toFixed(2), callFlipsPerRound: +(out[s].flips / r).toFixed(2),
  orderChangesPerRound: +(out[s].orderChanges / r).toFixed(2),
  reversalsPerPlayerMinute: +(out[s].reversals / Math.max(1e-6, out[s].actorSeconds / 60)).toFixed(3),
  sniperStillPct: +(100 * out[s].sniperStill / Math.max(1e-6, out[s].sniperQuiet)).toFixed(1),
  sniperForwardPct: +(100 * out[s].sniperForward / Math.max(1e-6, out[s].sniperQuiet)).toFixed(1),
  sniperQuietSecondsPerRound: +(out[s].sniperQuiet / r).toFixed(1),
}]));
const result = { map: mapId, seeds, rounds: out.rounds, ...summary, loopExamples: out.loopExamples };
if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 1));
else {
  console.log(`${mapId} seeds ${seeds.join(',')} rounds ${out.rounds}`);
  for (const s of ['T', 'CT']) console.log(s.padEnd(3), Object.entries(summary[s]).map(([k, v]) => `${k} ${v}`).join(' | '));
  for (const e of out.loopExamples) console.log(`  repeat s${e.seed} r${e.round} ${e.side} ${e.at}s [${e.bomb}] ${e.message}`);
}
