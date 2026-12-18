// ActorBrain Phase 0 (owner, 2026-12-17): which FpsLiveSimulation methods write an actor's movement intent.
//
// A source scan, not a run: every assignment `x.<field> = …` (never `this.<field>`) in fpsLiveSimulation.ts is
// attributed to the class method it sits in. validate-design.js compares the result with the committed
// actor-authority-baseline.json and fails when a method that is not listed starts writing one of these fields.
// The ActorBrain phases shrink the list until one plan-step executor owns them (docs/fps-actorbrain-proposal-20261217.md).
//
// Usage (from EsportsClash.Web):
//   node scripts/actor-authority-inventory.mjs           print the current inventory
//   node scripts/actor-authority-inventory.mjs --write   rewrite the baseline (only with the owner's approval to add a writer,
//                                                         or after a phase removed writers)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const AUTHORITY_FIELDS = ['goal', 'path', 'watchPoint', 'peek', 'tacticalChoice'];
const here = path.dirname(fileURLToPath(import.meta.url));
export const AUTHORITY_BASELINE = path.join(here, 'actor-authority-baseline.json');
const SIMULATION = path.join(here, '..', 'src', 'fps', 'fpsLiveSimulation.ts');

const METHOD = /^ {2}(?:private |public |protected )?(?:static )?(?:async )?\*?([A-Za-z_$][\w$]*)\s*(?:<[^>]*>)?\(/;
const NOT_METHOD = new Set(['if', 'for', 'while', 'switch', 'return', 'catch', 'function']);

/** Writers per field: `{ goal: { decide: 5, move: 2 }, … }`, from the given source text. */
export function scanActorAuthority(source) {
  const result = Object.fromEntries(AUTHORITY_FIELDS.map((f) => [f, {}]));
  const patterns = AUTHORITY_FIELDS.map((f) => [f, new RegExp(`\\b([A-Za-z_$][\\w$]*)\\.${f}\\s*=(?!=)`, 'g')]);
  // Phase 3: writes go through the executor; a call names its field.
  const executor = /commitActorIntent\(\s*[^,]+,\s*"(\w+)"/g;
  let method = '<top>';
  for (const line of source.split(/\r?\n/)) {
    const m = METHOD.exec(line);
    if (m && !NOT_METHOD.has(m[1])) method = m[1];
    executor.lastIndex = 0;
    for (const hit of line.matchAll(executor))
      if (result[hit[1]]) result[hit[1]][method] = (result[hit[1]][method] ?? 0) + 1;
    for (const [field, re] of patterns) {
      re.lastIndex = 0;
      for (const hit of line.matchAll(re)) {
        if (hit[1] === 'this') continue;
        result[field][method] = (result[field][method] ?? 0) + 1;
      }
    }
  }
  return result;
}

export function currentActorAuthority() {
  return scanActorAuthority(fs.readFileSync(SIMULATION, 'utf8'));
}

/** New writers (not in the baseline) and retired ones (in the baseline, no longer writing). */
export function compareActorAuthority(current, baseline) {
  const added = [], retired = [];
  for (const field of AUTHORITY_FIELDS) {
    const now = Object.keys(current[field] ?? {}), before = baseline[field] ?? [];
    for (const m of now) if (!before.includes(m)) added.push(`${field} <- ${m}`);
    for (const m of before) if (!now.includes(m)) retired.push(`${field} <- ${m}`);
  }
  return { added, retired };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const current = currentActorAuthority();
  if (process.argv.includes('--write')) {
    const baseline = Object.fromEntries(AUTHORITY_FIELDS.map((f) => [f, Object.keys(current[f]).sort()]));
    fs.writeFileSync(AUTHORITY_BASELINE, `${JSON.stringify(baseline, null, 2)}\n`);
    console.log(`Wrote ${AUTHORITY_BASELINE}`);
  }
  for (const field of AUTHORITY_FIELDS) {
    const rows = Object.entries(current[field]).sort((a, b) => b[1] - a[1]);
    console.log(`${field}: ${rows.reduce((s, [, n]) => s + n, 0)} writes in ${rows.length} methods -> ${rows.map(([m, n]) => `${m}(${n})`).join(', ')}`);
  }
}
