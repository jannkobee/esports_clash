# Crosshair Settings in Hexafrags Settings & Unified First-Person HUD (2026-11-30)

## Summary

Moved crosshair behavior — including **Follow recoil** and **Dynamic crosshair** — into the main **Hexafrags Settings** page (`SettingsPage.tsx`), unified first-person spectating and human-controlled crosshairs onto one shared `<FpsCrosshair />` component, defaulted the crosshair to a clean static centered reticle (`dynamic: false`, `followRecoil: false`), and removed the duplicate broadcast Options checkbox and legacy CSS crosshair rules.

## Architecture & Changes

- **Shared Settings & Math (`EsportsClash.Web/src/fps/fpsCrosshairSettings.ts`):**
  - Exported `FpsCrosshairSettings`, `DEFAULT_FPS_CROSSHAIR_SETTINGS` (`followRecoil: false`, `dynamic: false`, `color: '#4ade80'`, `length: 5`, `thickness: 2`, `gap: 3.5`, `centerDot: false`, `outline: true`, `opacity: 1`), `FPS_CROSSHAIR_COLORS` presets, `normalizeFpsCrosshairSettings()`, `loadFpsCrosshairSettings()` / `saveFpsCrosshairSettings()` (`localStorage` key `'hexatrick:fps-crosshair'`), `subscribeFpsCrosshairSettings()` (live custom event `'hexatrick:fps-crosshair-change'` + cross-tab `storage` listener), and pure `computeCrosshairMetrics()`.
  - `computeCrosshairMetrics()` only expands `gap` by `spreadEstimate * 26` when `dynamic` is enabled, and only shifts `offsetX` / `offsetY` within `[-42, 42]` when `followRecoil` is enabled.
- **Unified Crosshair Component (`EsportsClash.Web/src/components/FpsCrosshair.tsx`, `fps-crosshair.css`):**
  - Exported `useFpsCrosshairSettings()` and `FpsCrosshair` rendering the configurable 4-pip + optional center-dot reticle using CSS variables (`--xh-gap`, `--xh-x`, `--xh-y`, `--xh-len`, `--xh-thick`, `--xh-color`, `--xh-opacity`, `--xh-outline`), scaling opacity by `0.45` while busy (`reload > 0 || weaponReady > 0`).
- **Hexafrags Settings Panel (`EsportsClash.Web/src/components/SettingsPage.tsx`, `settings-page.css`):**
  - Added a **Crosshair** `cm-panel` after **Sound** with a live crosshair preview, active mode badge, `Test spray` toggle (available when `dynamic || followRecoil`), `Reset defaults`, `Switch` toggles for **Follow recoil**, **Dynamic crosshair**, **Center dot**, and **Outline**, 5 color preset swatches, and sliders for **Length** (`2–14 px`), **Thickness** (`1–5 px`), **Gap** (`0–10 px`), and **Opacity** (`25–100%`).
- **HUD Consolidation & Dead-Code Removal (`FpsLiveBroadcast.tsx`, `FpsHumanControl.tsx`, `fps-live-broadcast.css`, `fps-human-control.css`):**
  - Both 1P broadcast view (`!controlledId`) and human play (`FpsHumanHud`) now render `<FpsCrosshair />` when alive and not scoped/holding sniper or scout rifles, preventing double-drawn crosshairs during human play.
  - Removed `followRecoil` from `BroadcastHudOptions` and the `Options` dialog checkbox in `FpsLiveBroadcast.tsx`, deleted the duplicate inline crosshair markup and `.live-fps__crosshair*` block in `fps-live-broadcast.css`, and deleted the replaced `.human-hud__crosshair*` rules in `fps-human-control.css`.

## Baseline & Verification

- **Pre-change baseline:** `npx tsc -b` exited `0`; `src/fpsBombFreedomAndSpray20261130.test.mjs` + `src/fpsLiveHumanControl.test.mjs` passed `13/13`.
- **Post-change verified (after final edits):**
  - `git grep` confirmed zero remaining references to `human-hud__crosshair` or `hudOptions.followRecoil`.
  - `cd EsportsClash.Web; npx tsc -b; npm run build` (`vite build` in `13.55s`) exited `0`.
  - `node --experimental-strip-types --test src/fpsCrosshairSettings.test.mjs src/fpsBombFreedomAndSpray20261130.test.mjs src/fpsLiveHumanControl.test.mjs`: `17/17` passed (`0` failures).
