# FPS Gunplay & Ballistics Upgrade (2026-11-22)

Focused gunplay and ballistics pass on the live exhibition/worker FPS engine: CS-style bullet tagging, distinct per-family spray patterns, elimination of counter-strafe and weapon-draw stare freezes, and pistol/SMG/rifle head-level and tap discipline — while preserving strictly hand-moved aiming (`stepLiveManualAim`, zero snapping) and `humanControlled` exhibition parity.

## 1. Changes Made

### 1. Authentic CS-Style Bullet Tagging (`fpsLiveActorTypes.ts`, `fpsLiveMovement.ts`, `fpsLiveSimulation.ts`)
- Added `tagSlow`, `tagAt`, and `tagUntil` to `LiveActor` (reset in `resetRound()`).
- Added deterministic tagging physics helpers in `fpsLiveMovement.ts`: `LIVE_TAG_MIN_SCALE` (`0.38`), `liveBulletTagging(weapon, armor, damage)`, `liveTagSpeedScale(...)`, and `applyLiveBulletTag(...)`.
  - Caliber/category and armor weighted: heavier slow and longer decay (`0.38–0.42 s`) for snipers, shotguns, Negev, and rifles; lighter slow (`0.32–0.36 s`) for Deagle, SMGs, and light pistols; armor softens tagging; damage ratio scales grazing wallbangs; repeated stacked hits refresh duration without ever freezing below `38%` speed.
  - Smooth cubic-hermite recovery back to `1.0` over `0.32–0.42 s`.
- Applied inside `damage()` (for all living bullet victims in `LIVE_WEAPONS`) and enforced inside `applyMotion()` so both bots and `humanControlled` exhibition players share identical tagging physics.

### 2. Distinct Weapon-Family Spray Patterns (`fpsLiveGunplay.ts`, `fpsLiveWeapons.ts`, `fpsLiveSimulation.ts`)
- Replaced the single scaled `AK_PATTERN` table with 5 distinct per-family cumulative patterns in `SPRAY_PATTERNS`:
  - `AK_PATTERN` (`ak47`, `rifle`): strong 9-shot vertical climb then hard left → right → left T-pattern.
  - `M4A1S_PATTERN` (`m4a1_s`, `budget_ct`): tighter, lower climb (~38% lower than AK) with a gentle predictable right-then-left S-curve.
  - `BUDGET_T_PATTERN` (`budget_t`): moderate climb with wider early horizontal sway across shots 2–5.
  - `SMG_PATTERN` (`mp9`, `mac10`, `smg`): fast compact low climb + tight horizontal weave + faster reset rate (`30` shots/s). Tightened SMG base spread (`0.0165–0.0185`), raised SMG `liveShotSpeedLimit` (`2.45 m/s`), lowered SMG movement spread (`0.010`) and burst bloom (`0.032`), and added mid/long-range SMG burst pacing (`d > 17 m`).
  - `NEGEV_PATTERN` (`negev`): wide erratic early bloom on shots 1–7 (`liveSpamInaccuracy` peaking at `2.35x`, wide alternating yaw), converging on shots 8+ into a flat suppressive laser beam (`liveSpamInaccuracy` `0.42x`, `|yaw| <= 0.001`, tighter `liveRecoilResidual` wobble and `0.55x` spray bloom).
- Both `fire()` and `fireHuman()` share identical mechanical spread/bloom formulas, and `liveHumanSprayKick()` reads `liveSprayOffset()` directly.

### 3. Eliminating Counter-Strafe & Weapon-Draw Stare Freezes (`fpsLiveMovement.ts`, `fpsLiveSimulation.ts`)
- **Counter-strafe responsiveness without double-delay:** Kept non-combat `brakeAt` (`(1 - movementControl) * 0.1 s`) and passive braking untouched for doorway routing (`fpsLiveRouting.test.mjs`). During active combat (`inCombatBrake`), capped `brakeAt` to `(1 - movementControl) * 0.045 s`, strengthened active counter-strafe deceleration (`34 + control * 42`), and tightened `liveAccuracySettleTime` (`0.03 s` crouched / `0.05 s` standing).
- **Sniper & first-shot strafe-loop fix:** Prevented bolt-action snipers from strafing or crouch-strafing while raising/holding scope, aligned bot scope raise (`0.28 s` Scout / `0.30 s` AWP) with `humanScope` (`0.30 s`) while allowing braking snipers (`speed < 1.8`) to begin scoping, trimmed optic settle (`0.06 + (1 - precision) * 0.08`), and stopped `updateDuelAimAndFire` from overwriting intentional movement states (`Strafing`, `Disengaging`, `Returning behind cover`) as `Counter-strafing`.
- **Draw-under-contact evasion & unsafe mid-lane equip guards:**
  - When caught with `weaponReady > 0` during active enemy contact (`stepDuelMovement`), bots evade toward clear nearby cover or strafe laterally perpendicular to the enemy instead of braking to a standstill, then counter-strafe in the final `0.12 s` so the gun is immediately accurate upon draw completion.
  - Expanded `inImmediateFight` visible threat range (`< 45 m` acquired target, `< 38 m` in-FOV enemy; rear unobserved enemies still lawfully ignored) so bots abort unsafe grenade prep in open lanes, and trimmed post-throw follow-through lock from `0.65 s` to `0.28 s` (removing the `0.65 + 0.65 = 1.30 s` double draw lock).
  - Curbed mid-round (`liveElapsed >= 4.5`) knife equips near chokes, Mid, enemy half, active anticipation, or with slow-draw weapons (`>= 0.75 s`).

### 4. Pistol & Mid-Range Head-Level Discipline + Tap Rhythm (`fpsLiveGunplay.ts`, `fpsLiveSimulation.ts`)
- Raised precision-pistol `HEAD_REACH` (`usp_s: 21`, `p250`/`fiveseven: 19`, `glock`/`pistol: 15`, `tec9: 14`, `deagle: 22`) and kept non-auto pistols from flipping `spraying: true` in `perceive()` after 2 paced taps.
- Improved non-Deagle pistol recovery rates (`8.5–10.5` shots/s), tapered initial pistol spam bloom cleanly (`Math.max(0, index - 0.35) * 0.20`), added mid-range (`13–18 m`) 3-tap reset pacing, and matched `fire()`/`fireHuman()` light-pistol movement settling penalty to `liveAccurateShotReady` (keeping full strict settling penalty for rifles, snipers, and Deagle).
- Tightened `liveTriggerReady` unscoped head/body tolerance (`head: 0.95 + (1 - p) * 0.75`, `body: 0.84 + (1 - p) * 0.70`, `inSpray: 1.95x`) so crisp post-counter-strafe shots fire on target rather than outside the skull edge.

## 2. Before vs. After Audit (`audit-live-polish.mjs --seeds=101,202 --rounds=8`, serial)

| Metric | Fontessa Before → After | Spillway Before → After |
| --- | --- | --- |
| T Win Rate | `50% → 50%` | `25% → 50%` |
| Timeouts (`Time expired`) | `0 → 0` | `2 → 0` |
| Stares (`stares / 100 eng`) | `19 (3.6) → 4 (0.8)` (`-79%`) | `18 (3.3) → 9 (2.2)` (`-50%`) |
| Stare Time | `22.7 s → 4.3 s` (`-81%`) | `22.4 s → 10.3 s` (`-54%`) |
| `Drawing weapon` Stare Ticks (Top 10) | `79 → 24` (`-70%`) | `130 → 0` (`-100%`) |
| `Counter-strafing` Stare Ticks (Top 10) | `73 → 8` (`-89%`) | `105 → 0` (`-100%`) |
| Long Whiff Duels (`>= 2.5 s`) | `11 → 9` (`-18%`) | `22 → 17` (`-23%`) |
| Avg TTD (p50 / p90) | `581 ms (500/1030) → 548 ms (470/970)` | `649 ms (570/1130) → 586 ms (430/1030)` |
| Pistol Hit / HS% | `38.5% / 16.5% → 37.8% / 17.7%` | `34.9% / 9.5% → 33.8% / 16.8%` (`+7.3 pts HS`) |
| Rifle Hit / HS% | `43.5% / 18.3% → 41.9% / 18.1%` | `43.3% / 17.4% → 43.1% / 14.9%` |
| SMG Hit / HS% | `26.6% / 5.9% → 35.8% / 6.2%` (`+9.2 pts`) | `16.5% / 31.3% → 38.4% / 10.7%` (`+21.9 pts`) |
| Sniper Hit / HS% | `59.3% / 25.0% → 61.8% / 33.3%` | `50.0% / 18.2% → 83.9% / 23.1%` |

## 3. Files Changed

- `EsportsClash.Web/src/fps/fpsLiveActorTypes.ts`
- `EsportsClash.Web/src/fps/fpsLiveMovement.ts`
- `EsportsClash.Web/src/fps/fpsLiveGunplay.ts`
- `EsportsClash.Web/src/fps/fpsLiveWeapons.ts`
- `EsportsClash.Web/src/fps/fpsLiveSimulation.ts`
- `EsportsClash.Web/src/fpsGunplayUpgrade20261122.test.mjs` (new, 6/6 tests)
- `EsportsClash.Web/dist-worker/fps-engine.mjs` (rebuilt worker bundle)
- `docs/fps-gunplay-upgrade-20261122.md`

## 4. Verification

- New focused suite `src/fpsGunplayUpgrade20261122.test.mjs`: **6/6 pass** (tagging physics/decay/38% floor, bot & human `applyMotion` tagging parity, AK/M4A1-S/Budget-T/SMG/Negev distinct patterns, draw-under-contact evasion & `inImmediateFight` long-range guard, counter-strafe responsiveness without doorway regression, pistol head discipline & zero snapping across both maps).
- Full test suite (`src/*.test.mjs`): **722/722 pass** (0 failures), `validate-design.js` pass, `tsc -b` pass. *(Note: `sync-fps-player-architecture.mjs --check` only reported a pre-existing Windows CRLF vs LF byte diff on untouched JSON catalogs whose normalized text is identical.)*
- Production build (`npm run build`): pass.
- Worker engine bundle (`node scripts/build-worker-engine.mjs` + `node --check dist-worker/fps-engine.mjs`): pass.
