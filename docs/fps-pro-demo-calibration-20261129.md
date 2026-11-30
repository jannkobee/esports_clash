# Pro CS2 Demo Calibration Pass (2026-11-29)

## Pro CS2 Demo Reference Dataset

Extracted empirical pro benchmarks from `C:/Users/User/Documents/Code Projects/cs2-demo-analysis/output` (`de_inferno`, **PARIVISION vs FlyQuest**, 30 live rounds, 185 live deaths, 5,498 live tick pairs):

- **Refrag rate & delay**: `21.7%` traded deaths (`<= 4 s`, `41/189`), `1.14 s` median trade delay.
- **Gunplay & lethality**: `44.9%` headshot kills, `9.7%` through-smoke kills, `6.5%` flash-assisted kills, `94 ms` median hurt-to-death (`p90: 531 ms`); rifle burst distribution `11.5%` 1-tap / `35.3%` 2–4 burst / `53.2%` 5+ spray (`median 5`, `p90: 11`).
- **Utility pacing**: `25.1` grenades/round total (`7.3` smokes, `6.4` flashes, `6.4` molotovs, `5.0` HEs; median detonation ~`24–44 s` after freeze end).
- **Movement & crosshair steadiness**: `79.6%` knife out in the first `10 s` (`24.8%` overall), `49.4%` walk/crouch, `27.2%` holding/still, `23.4%` running; steady `3.0 deg/s` median yaw (`84.5` p90 / `187.4` p95), `2.9°` median `|pitch|`.
- **Save rounds**: `6 / 30` rounds ended with `<= 5` total deaths.

*(Used strictly as behavioral & parametric targets across Fontessa and Spillway—no map-specific pro coordinates copied.)*

---

## Implemented Calibration Changes

1. **Trade-Pair Readiness, Live-Duel Damage Wakeup & Thru-Smoke Discipline (`fpsLiveSimulation.ts`)**
   - Broadened `applyShotHit` / `damage()` attacking live-duel partner wakeup from strict `tradeFor === victim.id` only to also alert unlinked nearby attacking allies within `< 12 m` (preserving `-20` sort preference for `a.tradeFor === victim.id`).
   - Tightened paired-trader sprint catch-up threshold in `shouldCreep()` from `6.5 m` to `5.0 m` behind an advancing/fighting entry so refrags stay inside the ~`1.1–1.5 s` pro window.
   - Tuned non-defuse smoke-spam in `tryInformationFire()`: relaxed `smokeSpam` gate to `0.15` on fresh `< 1.8 s` gunfire/sight intel, raised rifle/SMG burst budget from `6` to `8` (`3`-round bursts, `4` for heavy), and reduced inter-burst pause from `0.65 s` to `0.38 s`.

2. **Pro Utility Pacing & Lawful Contact Follow-Ups (`fpsLiveSimulation.ts`)**
   - Reduced `releaseUtilityPreparation()` personal cooldown from `8 s` to `4.5 s` in normal play and `2.4 s` post-plant (keeping `0.9 s` execute chaining).
   - Added `4..14 s` CT home-site early choke incendiary denial gated strictly on lawful choke intel (`liveIntelBeliefs` `< 2.2 s`, `certainty >= 0.35`, `< 11 m` from home gate)—never blind empty-lane molotovs.
   - Reduced `recentTeamEntryFlash` lockout from `5.5 s` to `3.2 s` while keeping `siteFlashThreats`, `supportFlasher`, `flashPopSpot`, and `exposedAllies` guards intact.
   - Added concealed mid-round contact HE / incendiary follow-up after the `Finish lit enemy` / `Pop-flash` checks (`!conserveLate`, `!heColdStreak`, `8..20 m`, and `concealedFromContact` via wall or smoke occlusion so pins are never pulled in open enemy LOS).

3. **Pro Rifle Burst/Spray Curve & Vertical Pitch Steadiness (`fpsLiveSimulation.ts`, `fpsLiveGunplay.ts`)**
   - Tuned rifle `burst` cadence to `3`-round bursts `<= 28 m` (`2`-round `> 28 m`) with `0.19 s` reset delay, and capped `sustain` sprays at `5..11` bullets (`5 + Math.round(recoilControl * 6)`).
   - Tightened vertical micro-adjustment noise in `stepLiveManualAim()` from `0.75` to `0.60` when `size <= 0.12` (ballistic flicks keep `0.75`).

4. **Map-Agnostic Early Knife Rollout (`fpsLiveSimulation.ts`)**
   - Updated `safeOpeningKnife` in `chooseEquipment()` to use `spawnDir = Math.sign(defenders.z - attackers.z) || 1` instead of hardcoded sign direction, extending opening rollout knife window from `4.5 s` to `6.8 s` for non-entry/non-sniper roles while keeping `!isContestingPair`, `!pairedNearEntry`, `!nearChoke`, `!unknownAngle`, `awayFromSite`, and `inOwnDeepHalf`.

---

## Verification

### Builds & Tests
- **Worker bundle**: `cd EsportsClash.Web && node scripts/build-worker-engine.mjs && node --check dist-worker/fps-engine.mjs` — **Pass**.
- **Production build**: Repo-root `npm run build` (`tsc -b && vite build`) — **Pass** (`0` errors).
- **Targeted FPS suite (`17` files, `147` tests including [fpsProDemoCalibration20261129.test.mjs](file:///C:/Users/User/Documents/Code%20Projects/Personal/Teamfight/EsportsClash.Web/src/fpsProDemoCalibration20261129.test.mjs))**: **147 / 147 Pass (`0` fail)**.

### Serial Polish & Loitering Audits (`16` rounds/map, seeds `101,202`, `8` rounds/seed)

| Metric | Fontessa Baseline | Pass 1 (Human Movement) | Pass 2 (Pro Demo) | Spillway Baseline | Pass 1 (Human Movement) | Pass 2 (Pro Demo) |
|---|---:|---:|---:|---:|---:|---:|
| T Win % | 56.3% | 43.8% | **37.5%** | 50.0% | 37.5% | **56.3%** |
| Avg Live Round (s) | 58.15 | 67.794 | **56.683** | 62.758 | 61.246 | 71.312 |
| Traded Deaths T / CT | 9.4% / 8.6% | 15.9% / 13.7% | **16.1% / 20.4%** | 14.8% / 11.1% | 3.4% / 7.8% | **21.1% / 9.8%** |
| Stuck Episodes | 1 | 0 | 2 (`0.4 s` total) | 0 | 0 | **0** |
| Long Whiff Duels | 15 | 8 | **3** | 26 | 23 | **17** |
| Time to 1st Damage (mean) | 579 ms | 494 ms | **426 ms** | 627 ms | 611 ms | **556 ms** |
| Rifle Hit % / HS % | 41.8% / 13.8% | 45.6% / 12.1% | **45.8% / 24.9%** | 39.1% / 14.4% | 38.9% / 15.2% | **41.3% / 15.4%** |
| Flash Achieved % / Team % | — | 33.3% / 6.7% | **53.3% / 6.7%** | — | 0% / 0% | **25.0% / 0%** |
| T Still Samples (`opp` trace) | 16.2% | 17.2% | **12.0%** (`470/3917`) | 16.2% | 12.0% | **12.6%** (`569/4523`) |
| Mean Site Wait (`opp` trace) | 22.5 s | 22.9 s | **16.5 s** | 17.5 s | 15.8 s | **14.5 s** |
| Step CPU `p50` | 0.74 ms | 1.34 ms | **0.75 ms** | 0.69–1.01 ms | 1.15 ms | **0.56 ms** |

*Note*: Fontessa recorded 2 brief micro-bumps (`0.4 s` cumulative) at `"B apartments stairs"` across the 16-round sample without stalling round flow (12 plants, 56.683 s avg round).

---

## Rules & Invariants to Preserve
- Keep mid-round HE / incendiary follow-ups strictly ordered **after** `Finish lit enemy` / pop-flash checks and gated on `concealedFromContact` (`!sightline || smokeOccludes`) so players never pull grenade pins in open enemy LOS.
- Keep CT `4..14 s` early choke incendiaries gated on `earlyArea === home` or real `liveIntelBeliefs` choke contact (`< 11 m`, `< 2.2 s`)—do not throw unconditioned round-start choke molotovs across every round.
- Keep `safeOpeningKnife` using `spawnDir` relative to `midZ` and disabled for contesting pairs, paired entry followers, and `nearChoke`.
