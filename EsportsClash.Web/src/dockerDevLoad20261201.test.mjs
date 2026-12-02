// The development stack shares a machine with the game: what it may take, and what it must still notice.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), root = path.resolve(web, '..');

test('Docker polls what the app loads, gently, and still sees every edit to it', async () => {
  const before = process.env.DOCKER_DEV, cwd = process.cwd();
  process.env.DOCKER_DEV = '1'; process.chdir(web);
  const { createFilter, loadConfigFromFile } = await import('vite');
  let watch;
  try { watch = (await loadConfigFromFile({ command: 'serve', mode: 'development' }, path.join(web, 'vite.config.ts'), web, 'silent')).config.server.watch; }
  finally { process.chdir(cwd); if (before === undefined) delete process.env.DOCKER_DEV; else process.env.DOCKER_DEV = before; }
  assert.equal(watch.usePolling, true, 'edits do not reach a container any other way');
  assert.ok(watch.interval >= 1500 && watch.interval <= 3000, `an edit shows within about two seconds (${watch.interval} ms)`);
  // The default for pictures and models is 300 ms, faster than for code.
  assert.ok(watch.binaryInterval >= watch.interval, `pictures and models are not polled more often than code (${watch.binaryInterval})`);
  const watches = createFilter(undefined, watch.ignored, { resolve: false }), ignores = (file) => !watches(file);
  const walk = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name).replaceAll('\\', '/')]) : [];
  const api = path.join(root, 'EsportsClash.Api'), mounted = [path.join(web, 'src'), path.join(web, 'public'), ...['app', 'resources/views', 'public', 'routes', 'config'].map((d) => path.join(api, d))].flatMap(walk);
  const polled = mounted.filter((f) => !ignores(f));
  const missed = mounted.filter((f) => ignores(f) && /\/EsportsClash\.Web\/src\//.test(f) && !f.endsWith('.test.mjs')).concat(mounted.filter((f) => ignores(f) && /\/EsportsClash\.Api\/(app|resources|routes|config)\//.test(f)));
  assert.deepEqual(missed, [], 'application code is always watched');
  for (const f of ['EsportsClash.Web/index.html', 'EsportsClash.Web/src/App.tsx', 'EsportsClash.Api/routes/api.php', 'EsportsClash.Api/public/index.php']) assert.ok(!ignores(path.join(root, f).replaceAll('\\', '/')), f);
  assert.deepEqual(polled.filter((f) => /\/public\/(flags|base-inspector)\/|\.test\.mjs$/.test(f)), [], 'flags, the built inspector and tests never change while playing');
  const reads = polled.length * 1000 / watch.interval;
  // 2,753 a second before, which kept the Windows file share at about a whole core.
  assert.ok(reads < 700, `${polled.length} files, ${Math.round(reads)} looks at the disk a second`);
});

test('the development match worker runs no more matches than it has processors, and never swaps', () => {
  const text = fs.readFileSync(path.join(root, 'compose.evolution.dev.yaml'), 'utf8').replaceAll('\r\n', '\n');
  const block = /\n {2}match-worker:\n((?: {4}.*\n|\n)+)/.exec(text)?.[1];
  assert.ok(block, 'the service is there');
  const value = (key) => new RegExp(`^ +${key}: ['"]?([^'"\\n]+)`, 'm').exec(block)?.[1];
  const cpus = Number(value('cpus')), matches = Number(value('ONLINE_MAX_MATCHES'));
  assert.ok(cpus > 0 && cpus <= 1, `one processor of the machine the game is played on (${cpus})`);
  // The frozen image starts a match for every thread of the host when this is missing: twelve on two processors.
  assert.ok(matches >= 1 && matches <= Math.max(1, cpus), `${matches} matches on ${cpus} processors`);
  const mb = (v) => Number.parseInt(v, 10) * (/g$/.test(v) ? 1024 : 1);
  // A match process holds about 256 MB; the launcher about 64.
  assert.ok(mb(value('mem_limit')) >= matches * 256 + 256, 'a match fits');
  assert.equal(mb(value('memswap_limit')), mb(value('mem_limit')), 'and nothing is paged to disk');
});

test('dev containers avoid queue:listen process churn, frequent interpreter healthchecks, and short job-uniqueness storms', () => {
  const dev = fs.readFileSync(path.join(root, 'compose.evolution.dev.yaml'), 'utf8').replaceAll('\r\n', '\n');
  const avatarBlock = /\n {2}avatar-queue-worker:\n((?: {4}.*\n|\n)+)/.exec(dev)?.[1];
  assert.ok(avatarBlock, 'avatar-queue-worker block exists');
  assert.ok(!avatarBlock.includes('queue:listen'), 'avatar-queue-worker stays persistent instead of booting PHP every 3s');
  assert.ok(avatarBlock.includes('queue:work'), 'avatar-queue-worker uses queue:work');

  const frontendBlock = /\n {2}frontend-dev:\n((?: {4}.*\n|\n)+)/.exec(dev)?.[1];
  const feInterval = Number(/interval:\s*(\d+)s/.exec(frontendBlock ?? '')?.[1]);
  assert.ok(feInterval >= 20, `frontend-dev healthcheck avoids spawning Node every 5s (${feInterval}s)`);

  for (const job of ['PollOnlineMatch.php', 'ProcessCompetitionEdition.php', 'LockClubFixture.php']) {
    const php = fs.readFileSync(path.join(root, 'EsportsClash.Api/app/Jobs', job), 'utf8');
    const uniqueFor = Number(/\$uniqueFor\s*=\s*(\d+)/.exec(php)?.[1]);
    assert.ok(uniqueFor >= 600, `${job} uniqueFor prevents queue-storm duplicates (${uniqueFor}s)`);
  }
});
