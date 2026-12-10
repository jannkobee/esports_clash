# Container & Queue Resource Optimization (2026-12-01)

**3 December 2026 update:** The owner retired the avatar/Colab services and dedicated Redis queue. Their measurements below are historical; preserve the active match-worker/frontend limits. See [the cleanup receipt](hexafrags-legacy-cleanup-20261203.json).

The owner asked to inspect the simulation and Docker containers consuming excessive host resources and dramatically improve them, while cutting simulation engine code changes (leaving the simulation untouched and keeping `match-worker` on its frozen image).

## Measured Baseline vs. After

Host: Intel i5-12400 (6C/12T), 16 GB RAM, Docker Desktop + WSL2 (`memory=10GB`).

| Metric | Before | After |
|---|---|---|
| `match-worker` CPU / RAM / PIDs | `173–394%` / `2.985 / 3 GiB (99.5%)` / `160` | `97.6%` (1-CPU cap) / `372 / 768 MiB (48.5%)` / `17` |
| `match-worker` Block I/O reads (10 min) | `217 GB` (swap thrashing, 12 concurrent matches) | `1.19 GB` (`0` swap, `ONLINE_MAX_MATCHES=1`) |
| `match-worker` active / queued | `12 running / 76 queued` (0 completed since Nov 20) | `1 running / 128 queued` (matches completing cleanly) |
| PostgreSQL `jobs` table backlog | `59,933` (`42,165` `PollOnlineMatch`, `15,882` `ProcessCompetitionEdition`, `1,233` `LockClubFixture`) | `51` (`58,873` duplicate rows purged; queue draining) |
| `avatar-queue-worker` | `queue:listen` booting PHP every 3 s (`85.8 MiB`, PID > 15,000 in 7 min) | persistent `queue:work` (`34.1 MiB`, `0.18%` CPU, `1` PID) |
| `scheduler` | `Exited (137)`; 14 `everyMinute()` PHP spawns/min | `Up` (`33.5 MiB`, `0.06%` CPU); ~4.5 spawns/min |
| `runner` memory reservation | `1536m` reserved while idle (`55 MiB` used) | `256m` reserved (`25.5 MiB` used) |
| `trellis-router` limits | `2 GiB / 2 CPUs` | `384 MiB / 0.5 CPUs` (`15.9 MiB` used) |
| `frontend-dev` healthcheck | `node -e` every `5 s` (`8–20%` idle CPU) | `node -e` every `30 s` (`start_interval: 3s`) |
| `vmmemWSL` working set | `3,787 MB` | `2,479–3,178 MB` (steady-state + cold Vite dep cache) |

## What Changed

- **Docker Compose limits & healthchecks (`compose.evolution.yaml`, `compose.evolution.dev.yaml`, `compose.colab-router.yaml`).**
  - Applied `match-worker`'s dev cap (`ONLINE_MAX_MATCHES=1`, `cpus: 1`, `mem_limit: 768m`, `memswap_limit: 768m`, frozen image preserved via `--no-build`).
  - Switched `avatar-queue-worker` from `queue:listen` to persistent `queue:work` (`--sleep=5`, `--max-jobs=100`, `--memory=160`) and raised `worker`'s `--max-jobs` (`250` → `2000`) to stop constant container restarts.
  - Relaxed interpreter-spawning Docker healthchecks (`5–15 s` → `15–30 s` with `start_period` + `start_interval: 3s` so startup readiness stays fast).
  - Lowered `runner` `mem_reservation` (`1536m` → `256m`), tightened `history-worker` (`1536m` → `512m`), `rooms` (`1` → `0.5` CPU), and `trellis-router` (`2` → `0.5` CPU, `384m` no-swap), and set `frontend-dev` to `1536m` no-swap with `NODE_OPTIONS=--max-old-space-size=1024` (Vite 8 Rolldown cold dep bundling briefly exceeded `1024m` with swap disabled; verified `0` restarts on `http://localhost:8088`).
- **Lazy Vite in match-worker (`infrastructure/online/server.py`).**
  - Moved internal Vite dev server startup (`port 5174`) out of `main()` into `ensure_vite()`, called only for legacy MOBA `browser-worker.mjs` matches (takes effect on the next planned worker image rebuild).
- **Queue-storm & polling fixes (`EsportsClash.Api/app/Jobs/*.php`, `EsportsClash.Api/routes/console.php`).**
  - Raised `uniqueFor` (`60–120 s` → `600–900 s`) on `PollOnlineMatch`, `ProcessCompetitionEdition`, `LockClubFixture`, `MaintainEvolutionArtifacts`, `BuildCommunityPods`, and `InviteCommunityClubs` so uniqueness locks do not expire before queued jobs drain.
  - Slowed `PollOnlineMatch` intervals (`queued` `30 s` → `60 s`, `awaitsOnAir` `30 s` → `60 s`, live-3D running `5 s` → `20 s`) while keeping `POST` recovery semantics intact.
  - Spaced non-urgent `everyMinute()` scheduler tasks (`online:recover`, `competitions:tick`, `MaintainEvolutionArtifacts`, `avatars:*`, `trellis:recover` → `everyFiveMinutes()`; `evolution:tick`, `market:expire-trades`, `events:advance`, `world:media-tick` → `everyTwoMinutes()`).
  - Purged `58,873` duplicate rows from PostgreSQL `jobs` (preserving 1 row per unique match/edition/fixture/notification) and ran `VACUUM ANALYZE jobs`.

## Verification

- `docker compose ... config --quiet`: exit `0`.
- `node --test EsportsClash.Web/src/dockerDevLoad20261201.test.mjs`: **3/3 pass** (`0.68 s`, down from `3.75 s`).
- `python -m unittest infrastructure/online/test_worker_capacity.py infrastructure/online/test_replay_retention.py`: **15/15 pass**.
- `docker exec teamfight-evolution-api-1 php artisan test --filter=FpsLiveEngineTest`: **7/7 pass**.
- `docker exec -e FPS_SIMULATION_VERSION=4 teamfight-evolution-api-1 php artisan test --filter=OnlineTest`: **24/24 pass** (236 assertions).
- `npm run build`: passes (`tsc -b && vite build`, `9.76 s`).
- Live endpoints: `http://localhost:8088/` (`200 OK`, `frontend-dev` healthy / `0` restarts) and `http://localhost:8089/up` (`200 OK`).

## Hexafrags Compose project and retired service containers (2026-12-07)

- The Compose project is named `hexafrags`. Existing database, evolution-artifact, and online-match volumes are explicitly reused by their current Docker names so a project rename cannot silently provision empty replacements. On first deployment, run `infrastructure/evolution/setup.ps1` or `infrastructure/evolution/setup.sh` with Docker running before bringing up Compose. Both scripts create missing volumes under those names and reuse existing volumes. The shell development launcher runs setup before starting services.
- Removed stale containers for the retired Avatar, TRELLIS, and UniRig pipelines (`avatar-queue-worker`, `avatar-worker`, `avatar-redis`, `trellis-router`, `trellis-worker`, and `unirig-worker`). Their volumes and host-side artifacts are not removed.
- The current `web` proxy and one-shot `init` service remain part of the stack; the active API, workers, scheduler, runner, match worker, database, rooms, and world-live services are retained.
- Renaming a Compose project requires recreating its containers. The migration stops the old project without `-v`, then starts the `hexafrags` project with the existing named volumes and local images. No images are rebuilt.
- Startup uses `online:ensure-catalog`: it initializes an empty database but preserves an already active catalog. Catalog/rules upgrades remain explicit and continue to honor the active-match guard.
- `infrastructure/evolution/dev-doctor.sh` no longer probes the retired avatar Redis service.
