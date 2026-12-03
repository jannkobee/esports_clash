# Docker development

The active development stack serves Hexafrags at http://localhost:8088 and Laravel at http://localhost:8089. The owner retired the legacy avatar/Colab services, asset backoffice, dedicated Redis queue and inspector build on 3 December 2026; old model-report and preparation URLs are removed. Historical database migrations and records, Docker volumes, frozen learning artifacts and match-worker images remain untouched.

Run `infrastructure/evolution/dev.sh` (or `dev.ps1` on Windows) from the initialized repository. The scripts use `compose.evolution.yaml` plus `compose.evolution.dev.yaml`. They retain the current database, credentials and historical execution images. `dev.sh --stop` stops the development services; `dev.ps1 -Stop` restores the built frontend/API services. Neither stop command deletes volumes.

React/TypeScript/CSS use Vite HMR. PHP application code, configuration, routes, Blade views and public scripts are mounted into the development services. Vite polls source every two seconds and triggers dashboard reloads; flags and test files are excluded. The default/world PHP queue uses persistent `queue:work`; restart workers after source edits. Manager email goes to Mailpit at http://localhost:8025.

Keep the recorded resource limits: the dev match worker runs one match on one CPU with 768 MiB and no swap; frontend-dev retains 1536 MiB plus `NODE_OPTIONS=--max-old-space-size=1024` for cold bundling. Training and authoritative match executors retain pinned images and require deliberate qualification between runs. Rebuild frontend-dev for dependency changes and the API image for Dockerfile/dependency changes. Do not restart active executors to apply source changes.

Verification: run root `npm run check:game` and `npm run build`; run the relevant Laravel feature suites from `EsportsClash.Api` against the isolated testing database. `node infrastructure/evolution/verify-dev.mjs` checks ML reports, dashboard reloads and React HMR using a local Chrome-compatible browser (`BROWSER_PATH` may override the executable). It temporarily edits and restores the review files and does not run training or allocate matches.

See [the cleanup receipt](hexafrags-legacy-cleanup-20261203.json) for exact deletions, baseline and final verification. The [container optimization record](container-resource-optimization-20261201.md) retains historical performance measurements; its avatar/Colab service entries are historical.

## Owner console

Open http://localhost:8089/evolution/overview (owner login required). Matches, World and Learning are primary sections; retained study controls and historical editors are under Advanced. The development API mounts `storage/app/automatic-learning` read-only to observe the worker heartbeat. Recreate only the API when adding that mount; match executors do not need a restart. Missing or stale telemetry is displayed explicitly. See [the console handoff](agent-handoff.md#hexafrags-control-owner-console-renovation-3-december-2026) for compatibility and verification details.
