// ActorBrain Phase 0 (owner, 2026-12-17): the movement-intent writer ratchet used by scripts/validate-design.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  AUTHORITY_BASELINE,
  compareActorAuthority,
  currentActorAuthority,
  scanActorAuthority,
} from '../scripts/actor-authority-inventory.mjs';

const source = [
  'export class FpsLiveSimulation {',
  '  private decide(p: Actor) {',
  '    p.goal = { x: 1, z: 2 };',
  '    if (p.goal === undefined) return;',
  '    const inner = () => { p.watchPoint = p.goal; };',
  '  }',
  '  private helper(p: Actor) {',
  '    this.goal = undefined;',
  '    for (const ally of allies) ally.peek = undefined;',
  '  }',
  '}',
].join('\n');

test('attributes actor writes to the enclosing method and ignores comparisons and this', () => {
  const scan = scanActorAuthority(source);
  assert.deepEqual(scan.goal, { decide: 1 });
  assert.deepEqual(scan.watchPoint, { decide: 1 });
  assert.deepEqual(scan.peek, { helper: 1 });
  assert.deepEqual(scan.path, {});
});

test('reports a method that starts writing a field as added, and a silent one as retired', () => {
  const baseline = { goal: ['decide', 'move'], path: [], watchPoint: ['decide'], peek: [], tacticalChoice: [] };
  const { added, retired } = compareActorAuthority(scanActorAuthority(source), baseline);
  assert.deepEqual(added, ['peek <- helper']);
  assert.deepEqual(retired, ['goal <- move']);
});

test('the engine has no movement-intent writer outside the committed baseline', () => {
  const baseline = JSON.parse(fs.readFileSync(AUTHORITY_BASELINE, 'utf8'));
  assert.deepEqual(compareActorAuthority(currentActorAuthority(), baseline).added, []);
});
