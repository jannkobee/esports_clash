// Wave 2 remainder (P11, audit §62): readers that weigh sighted enemies in a score use the continuous sight mass, not
// the thresholded count (sight, age < 3 s, certainty >= 0.6). Count readers that mean a count (comms text, the evidence
// signature, call-chain thresholds) keep `confirmed`; the record lists them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL(`./fps/${f}`, import.meta.url), 'utf8');

test('1. source: the score readers read sight mass', () => {
  const opp = read('fpsLiveOpportunities.ts'), terr = read('fpsLiveTerritory.ts'), sim = read('fpsLiveSimulation.ts');
  assert.ok(opp.includes('Math.max(0,(evidence.sightMass??evidence.confirmed)-s.near)'), 'execute resistance reads the count');
  assert.ok(!/rotateEvidenceCost=e\.confirmed<3/.test(opp) && opp.includes("add('rotate',s.site,2+seenHere*.75"), 'the rotate value steps at three sighted');
  assert.ok(terr.includes('oppositeConfirmed: assessment[otherSite].sightMass ??'), 'the expansion trade-off reads the count');
  assert.ok(sim.includes('(oppositeIntel.sightMass??oppositeIntel.confirmed)/2'), 'the CT selector reads the count');
});

