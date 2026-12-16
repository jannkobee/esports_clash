# FPS Simulation Core Contract

`EsportsClash.Web/src/fps/fpsLiveSimulationCore.ts` is the single authoritative simulation kernel for the live 3D FPS engine (`FpsLiveSimulation` and its pure geometry/utility/planning helpers). For cooperative team planning, task lifecycles, dependencies, and plan-bound reservations, also follow [the Cooperative Planning Contract](fps-cooperative-planning-contract.md) (`EsportsClash.Web/src/fps/fpsLiveCooperativePlan.ts`).

All future agents scaling, tuning, or fixing the FPS simulation **must** route shared invariants through this module instead of writing ad-hoc per-callsite guards, raw property mutations, map-ID branches, or cell-rounded caches.

## 1. Architecture & Dependency Rule

- **Zero UI/3D dependencies:** `fpsLiveSimulationCore.ts` must never import Babylon (`@babylonjs/*`), React, DOM globals, or simulation runtime singletons. It sits at the bottom of the `src/fps/*` dependency graph using type-only imports from `fpsSpatialWorld.ts` and `fpsLiveMapTypes.ts`.
- **Single-source invariants:** Any invariant shared by simulation, grenade physics, smoke planning, route planning, or danger evaluation belongs in `fpsLiveSimulationCore.ts` and is enforced by `EsportsClash.Web/scripts/validate-design.js` (run by `npm run check:game`).

## 2. State Ownership Table

| Domain / State | Authoritative Helper in `fpsLiveSimulationCore.ts` | Rule for Callers |
| --- | --- | --- |
| Actor facing (`p.yaw`) | `setActorYaw(actor, yaw, onVisibilityDirty)` | Always pass `() => this.visTickCache.clear()`. Never assign `p.yaw = ...` directly after `perceive()`. |
| Actor crouch (`p.crouch`) | `setActorCrouch(actor, desired, hasStandingHeadroom, onVisibilityDirty)` | Never stand up without checking `hasStandingHeadroom(p)` and clearing `visTickCache`. |
| Defuse channel (`p.channel`, `bomb.defusing`) | `setActorChannel(actor, value, bomb, actors)` | Never clear `p.channel = 0` without synchronizing `this.bomb.defusing`. |
| Throw lock (`p.throwLock`, pan speed) | `setActorThrowLock`, `isActorUrgentTurn` | Retains throw facing through `releaseAt + 0.14 s` (`SIM_THROW_LOCK_POST_RELEASE_SECONDS`) and forces `'combat'` pan mode during `throwLock`. |
| Watch direction (`p.watchPoint`) | `resolveActorWatchPoint`, `normalizeWorldPoint` | Preserves valid/projectable `scoredWatch` ahead of `complementaryWatch` and retains multi-level `level`. |
| Multi-level points (`canal`, `upper`, `street`) | `normalizeWorldPoint(point, fallbackLevel)` | Never drop `level` when copying intel, flash windows, watch points, or escape goals. |
| Destructibles (sight, grenades, flashes, HE) | `intactDestructibleSolids`, `firstIntactDestructibleHit`, `querySimulationSightline`, `queryGrenadeSightline`, `segmentNearAnyDestructible`, `resolveGrenadeWallFace` | Unbroken destructibles block bullets, grenades, flash LOS, and sightlines; bypass static sight caches near intact destructibles and clear `staticSightCache` on break. |
| Order-independent caches | `cellAnchoredTravelSeconds`, `smokePlanCacheKey` | Measure cached values strictly at the point/parameters encoded in the cache key (never cache caller-specific unrounded floats under a rounded key). |
| Overtime stakes & retake clock | `resolveMatchWinTarget`, `isHighStakesRound`, `resolveRetakeClockSlack` | Use one overtime half-end rule (`round > 30 && (round - 30) % 3 === 0`) and pass stick-only `defuseSeconds` to `evaluateSidePhaseBrief`. |
| Map-agnostic geometry | `evaluateSpawnHalfMetrics`, `generateMapBombEscapeCandidates` | Never branch on `map.id === 'fontessa'` / `'spillway'` or hardcode map coordinates in behavior/planning code. |
| Deterministic RNG streams | `SimRngStreams` (`world`, `decision`, `execution`, `observation`) | Never call raw `this.random()` in gameplay/perception/decision code; route every draw to its domain stream. |

## 3. Unified Coding Style (`EsportsClash.Web/src/fps/*.ts`)

All new and edited FPS simulation files follow one consistent TypeScript style, paired with root `.editorconfig` and `EsportsClash.Web/.oxlintrc.json`:

1. **Indentation & whitespace:** 2 spaces, no tabs, trim trailing whitespace, final newline, preserve existing file line endings (never run `sed -i` on CRLF files).
2. **Quotes & statements:** Single quotes (`'...'`) for string literals, semicolons required, **one statement per line** (no semicolon-packed multi-statement lines).
3. **Spacing:** Standard spaces around keywords (`if (`, `for (`, `else {`), operators (`a + b`, `x === y`), colons in types, and braces.
4. **Explicit exported contracts:** Explicit parameter and return types on all exported functions/constants, with concise JSDoc explaining invariants.
5. **No dead fallbacks:** Delete retired helpers, unreachable human-control branches, and obsolete solvers rather than leaving parallel code paths behind.

## 4. Verification Checklist for Future Agents

Before completing any FPS simulation change:
1. Run `node scripts/validate-design.js` and `npm run lint` in `EsportsClash.Web`.
2. Run `npx tsc -b`, rebuild `dist-worker/fps-engine.mjs` (`node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`), and run `npm run build`.
3. Exercise affected behavior on **both** `fontessa` and `spillway` runtimes (`fpsSimulationCore20261213.test.mjs` and relevant focused suites) plus determinism (`probe-decision-lifecycle.mjs --check-determinism`).
