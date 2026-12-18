// ActorBrain Phase 3 (owner, 2026-12-17): one writer for a player's movement intent. Every change of goal, path,
// watchPoint and peek goes through commitActorIntent, which records the writer and whether it was the plan, an
// interrupt, a route repair or a round reset.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { commitActorIntent, actorIntentKind } from './fps/fpsActorBrain.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { fixture } from '../../infrastructure/automatic-learning/fixtures.mjs';

const dir = fileURLToPath(new URL('./fps/', import.meta.url));
const direct = /\b([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\.(goal|path|watchPoint|peek)\s*=(?!=)/g;

test('no engine module assigns a movement-intent field except the executor', () => {
  const offenders = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.ts') || name === 'fpsActorBrain.ts') continue;
    const source = fs.readFileSync(path.join(dir, name), 'utf8');
    for (const hit of source.matchAll(direct))
      if (hit[1] !== 'this' && !hit[1].startsWith('this.'))
        offenders.push(`${name}:${source.slice(0, hit.index).split('\n').length} ${hit[0]}`);
  }
  assert.deepEqual(offenders, [], 'write through commitActorIntent');
});

test('the executor writes the value and records the writer and its kind', () => {
  const actor = { goal: undefined, path: [] };
  commitActorIntent(actor, 'goal', { x: 1, z: 2 }, 'decide');
  assert.deepEqual(actor.goal, { x: 1, z: 2 });
  assert.deepEqual(actor.brain.intent.goal, { writer: 'decide', kind: 'plan', writes: 1 });
  commitActorIntent(actor, 'goal', { x: 3, z: 4 }, 'stepDuelMovement');
  assert.deepEqual(actor.brain.intent.goal, { writer: 'stepDuelMovement', kind: 'interrupt', writes: 2 });
  commitActorIntent(actor, 'path', [{ x: 3, z: 4 }], 'move');
  assert.equal(actor.brain.intent.path.kind, 'repair');
  assert.equal(actorIntentKind('startRound'), 'reset');
});

test('a played round records who set each player\'s movement intent', () => {
  const f = fixture(7, 1);
  const sim = new FpsLiveSimulation(f.cards.slice(0, 5), f.cards.slice(5), 7, f.identity, { skillProfiles: f.profiles });
  for (let i = 0; i < 30 * 45; i++) sim.step(1 / 30);
  const kinds = new Set(sim.actors.flatMap(a => Object.values(a.brain?.intent ?? {}).map(r => r.kind)));
  assert.ok(kinds.has('plan'), 'plans set goals');
  assert.ok(sim.actors.every(a => a.brain?.intent.goal), 'every player has a recorded goal writer');
});
