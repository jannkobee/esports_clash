import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve, sep } from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const intelligenceSourceHash = () => {
  const hash=(value:string|Buffer)=>createHash('sha256').update(value).digest('hex');
  return hash(JSON.stringify(readdirSync('src',{recursive:true}).filter(f=>/\.(tsx?|css|json)$/.test(String(f)))
    .map(f=>'src/'+String(f).replaceAll('\\','/')).sort().map(file=>[file,hash(readFileSync(file))])));
};

const dockerDev = process.env.DOCKER_DEV === '1';

// https://vite.dev/config/
export default defineConfig({
  define: { 'import.meta.env.INTELLIGENCE_SOURCE_HASH': JSON.stringify(intelligenceSourceHash()) },
  server: {
    proxy: {
      '/world-live': {target:dockerDev?'ws://world-live:4176':'ws://127.0.0.1:4176',ws:true},
      '/api': dockerDev?'http://rooms:4174':'http://127.0.0.1:4174',
      '/backend': {
        target: dockerDev?'http://api:8000':'http://127.0.0.1:8089',
        changeOrigin: true,
        rewrite: path=>path.replace(/^\/backend/, ''),
      },
    },
    ...(dockerDev ? {
      origin: 'http://localhost:8088',
      allowedHosts: ['web'],
      cors: { origin: ['http://localhost:8089', 'http://127.0.0.1:8089'] },
      hmr: { clientPort: 8088 },
      // Docker cannot see edits across the Windows file share, so it polls, and each look costs the host CPU the
      // game needs. Every two seconds, and only at files the app loads.
      watch: { usePolling: true, interval: 2000, binaryInterval: 10000, ignored: ['**/*.test.mjs', '**/public/flags/**', '**/public/base-inspector/**'] },
    } : {}),
  },
  plugins: [
    {
      name: 'moba-availability',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (req.method !== 'POST' || !/^\/api\/rooms(?:\/?|\/[^/]+\/join)$/.test((req.url ?? '').split('?')[0])) return next();
          try {
            const base = dockerDev ? 'http://api:8000' : 'http://127.0.0.1:8089';
            const response = await fetch(`${base}/api/v1/game-modes`, { signal: AbortSignal.timeout(4000) });
            const manifest = await response.json() as {data?: {moba_enabled?: boolean}};
            if (response.ok && manifest.data?.moba_enabled === true) return next();
          } catch {}
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'MOBA is disabled by the owner. Existing rooms and recordings are preserved.' }));
        });
      },
    },
    react(),
    tailwindcss(),
    ...(dockerDev ? [{
      name: 'laravel-dashboard-reload',
      configureServer(server: import('vite').ViteDevServer) {
        const backend = resolve(process.cwd(), '../EsportsClash.Api');
        // Watch only editable dashboard/API sources, never secrets or artifacts.
        for (const path of ['app', 'bootstrap/app.php', 'resources/views', 'public', 'routes', 'config']) {
          server.watcher.add(resolve(backend, path));
        }
        server.watcher.on('all', (event, file) => {
          if (['add', 'change', 'unlink'].includes(event) && file.startsWith(backend + sep)) {
            server.config.logger.info(`Laravel reload: ${file.slice(backend.length + 1)}`);
            server.ws.send({ type: 'full-reload', path: '*' });
          }
        });
      },
    }] : []),
  ],
});
