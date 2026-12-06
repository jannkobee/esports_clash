// Manager-facing loading (2026-12-03): shared in-flight reads, the world-live socket across a
// remount, and the 3D engine kept out of the landing page and the workspace's first load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shareInFlight } from './sharedRequests.ts';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

test('overlapping identical reads make one request and each caller gets its own copy', async () => {
  let starts = 0; const reply = deferred();
  const start = () => { starts++; return reply.promise; };
  const first = shareInFlight('token /online', null, start);
  const second = shareInFlight('token /online', null, start);
  reply.resolve({ club: { name: 'Rat City' } });
  const [a, b] = await Promise.all([first, second]);
  assert.equal(starts, 1);
  assert.deepEqual(a, b);
  assert.notEqual(a, b, 'one screen must not be able to change what another reads');
});

test('a development remount joins the aborted read instead of cancelling it', async () => {
  let starts = 0; let shared; const reply = deferred();
  const start = signal => { starts++; shared = signal; return reply.promise; };
  const mount = new AbortController();
  const firstMount = shareInFlight('token /online/fixtures', mount.signal, start);
  mount.abort(); // StrictMode cleanup
  const secondMount = shareInFlight('token /online/fixtures', new AbortController().signal, start); // same task
  await assert.rejects(firstMount, error => error.name === 'AbortError');
  await tick();
  assert.equal(shared.aborted, false, 'the network request survives the remount');
  reply.resolve({ data: [1] });
  assert.deepEqual(await secondMount, { data: [1] });
  assert.equal(starts, 1);
});

test('a read every caller left is aborted after the task, and settled reads are not cached', async () => {
  let shared;
  const caller = new AbortController();
  const read = shareInFlight('token /online/office/inbox', caller.signal, signal => { shared = signal; return new Promise(() => {}); });
  caller.abort();
  await assert.rejects(read, error => error.name === 'AbortError');
  assert.equal(shared.aborted, false, 'nothing is aborted inside the current task');
  await tick();
  assert.equal(shared.aborted, true);
  let starts = 0;
  const start = () => { starts++; return Promise.resolve({ unread: starts }); };
  assert.deepEqual(await shareInFlight('token /me', null, start), { unread: 1 });
  assert.deepEqual(await shareInFlight('token /me', null, start), { unread: 2 });
  assert.equal(starts, 2);
});

test('the world-live socket survives a remount and closes once its last user leaves', async () => {
  const sockets = [];
  class FakeSocket { constructor(url) { this.url = url; this.closed = 0; sockets.push(this); } close() { this.closed++; } }
  const listeners = new Map();
  const saved = { window: globalThis.window, document: globalThis.document, location: globalThis.location, WebSocket: globalThis.WebSocket };
  Object.assign(globalThis, {
    window: { setTimeout, clearTimeout, setInterval, clearInterval, dispatchEvent() {}, addEventListener() {}, removeEventListener() {} },
    document: { hidden: false, addEventListener: (type, fn) => listeners.set(type, fn), removeEventListener: type => listeners.delete(type) },
    location: { href: 'http://localhost:8088/', protocol: 'http:' },
    WebSocket: FakeSocket,
  });
  try {
    const { startWorldLive } = await import('./worldLive.ts');
    const stopFirstMount = startWorldLive();
    stopFirstMount(); // StrictMode cleanup
    const stopSecondMount = startWorldLive();
    await tick();
    assert.equal(sockets.length, 1, 'the remount reuses the connecting socket');
    assert.equal(sockets[0].closed, 0, 'a connecting socket is not closed by a remount');
    stopSecondMount();
    assert.equal(sockets[0].closed, 0);
    await tick();
    assert.equal(sockets[0].closed, 1);
    assert.equal(listeners.has('visibilitychange'), false);
  } finally { Object.assign(globalThis, saved); }
});

// Static runtime imports only: `import type`, type-only specifiers and import() are not followed.
const srcDir = dirname(fileURLToPath(import.meta.url));
const staticImports = file => {
  const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const found = [];
  const pattern = /(?:^|[;\n}])\s*(?:import|export)\s+(type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]|(?:^|[;\n])\s*import\s*['"]([^'"]+)['"]/g;
  for (let match; (match = pattern.exec(source));) {
    if (match[4]) { found.push(match[4]); continue; }
    if (match[1]) continue;
    const clause = match[2].trim();
    if (/^\{[^}]*\}$/.test(clause) && clause.slice(1, -1).split(',').every(part => !part.trim() || /^type\s/.test(part.trim()))) continue;
    found.push(match[3]);
  }
  return found;
};
const resolveLocal = (from, spec) => ['', '.ts', '.tsx', '.js', '/index.ts', '/index.tsx'].map(ext => resolve(dirname(from), spec + ext)).find(path => existsSync(path) && /\.(tsx?|m?js|json|css)$/.test(path));
function heavyChain(entry) {
  const previous = new Map([[entry, null]]); const queue = [entry];
  const chain = (file, last) => { const out = [last]; for (let at = file; at; at = previous.get(at)) out.unshift(relative(srcDir, at)); return out.join(' -> '); };
  while (queue.length) {
    const file = queue.shift();
    if (!/\.(tsx?|m?js)$/.test(file)) continue;
    for (const spec of staticImports(file)) {
      if (spec.startsWith('@babylonjs/')) return chain(file, spec);
      if (!spec.startsWith('.')) continue;
      const path = resolveLocal(file, spec);
      if (!path || previous.has(path)) continue;
      if (/fpsLive(Simulation|Planning|Viewer)\.ts$/.test(path)) return chain(file, relative(srcDir, path));
      previous.set(path, file); queue.push(path);
    }
  }
  return null;
}

test('the landing page and the workspace load without the 3D engine or the simulation', () => {
  assert.equal(heavyChain(resolve(srcDir, 'main.tsx')), null);
  assert.equal(heavyChain(resolve(srcDir, 'App.tsx')), null);
});
