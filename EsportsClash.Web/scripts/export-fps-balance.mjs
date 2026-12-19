// Writes the live engine's balance field registry for the API (validation, defaults and the owner editor).
// Usage (from EsportsClash.Web): node scripts/export-fps-balance.mjs [outfile]
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const { fpsBalanceRegistry } = await import('../src/fps/fpsBalance.ts');
const outfile = resolve(process.argv[2] ?? '../EsportsClash.Api/resources/game/fps-balance-registry.json');
const fields = fpsBalanceRegistry();
writeFileSync(outfile, JSON.stringify({ schema: 1, fields }, null, 1) + '\n');
console.log(JSON.stringify({ written: outfile, fields: fields.length }));
