import { readFileSync, existsSync } from 'node:fs';
const O = '/tmp/claude-1000/s/537247185192/scratchpad/fork-a-out';
const rows = [];
for (const scale of ['0.5', '1', '2']) {
  const runs = [101, 202, 303].map(s => `${O}/sweep-x${scale}-s${s}.json`).filter(existsSync).map(f => JSON.parse(readFileSync(f)));
  if (!runs.length) continue;
  const agg = { scale, seeds: runs.length, rounds: 0, tWins: 0 };
  const ends = {}, waitsAgg = {};
  for (const side of ['T', 'CT']) {
    let as = 0, dec = 0, flips = 0, choice = 0, qrev = 0, goal = 0;
    for (const r of runs) { const s = r[side]; as += s.actorSeconds; dec += s.decidesPerActorSecond * s.actorSeconds; flips += s.decisionChangesPerActorMinute * s.actorSeconds / 60; choice += s.tacticalChoiceChangesPerActorMinute * s.actorSeconds / 60; qrev += s.quietGoalReversalsPerActorMinute * s.actorSeconds / 60; goal += s.goalChangesPerActorMinute * s.actorSeconds / 60; }
    agg[side] = { decidesPerActorMin: +(dec / as * 60).toFixed(1), labelFlipsPerActorMin: +(flips / as * 60).toFixed(2), choiceChangesPerActorMin: +(choice / as * 60).toFixed(2), goalChangesPerActorMin: +(goal / as * 60).toFixed(2), quietReversalsPerActorMin: +(qrev / as * 60).toFixed(3) };
    let still = 0, prod = 0;
    for (const r of runs) { const w = r.waits?.[side]; if (w) { still += w.stillSeconds; prod += w.productiveShare * w.stillSeconds; } }
    waitsAgg[side] = +(prod / still).toFixed(3);
  }
  for (const r of runs) { agg.rounds += r.rounds; agg.tWins += r.tWins; for (const [k, v] of Object.entries(r.commitEnds ?? {})) ends[k] = (ends[k] ?? 0) + v; }
  agg.tWinPct = +(100 * agg.tWins / agg.rounds).toFixed(1);
  agg.productiveWaitShare = waitsAgg;
  agg.topEnds = Object.fromEntries(Object.entries(ends).sort((a, b) => b[1] - a[1]).slice(0, 12));
  const passes = {}; for (const r of runs) for (const [k, v] of Object.entries(r.reassessmentPasses ?? {})) passes[k] = (passes[k] ?? 0) + v;
  agg.passes = passes;
  rows.push(agg);
}
console.log(JSON.stringify(rows, null, 1));
