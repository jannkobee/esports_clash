import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const readBroadcast = () => ({
  tsx: readFileSync(resolve('src/components/FpsLiveBroadcast.tsx'), 'utf8'),
  css: readFileSync(resolve('src/components/fps-live-broadcast.css'), 'utf8'),
});

test('1. Mood renders on every alive player overhead nameplate stack and is absent from bottom HUD cards', () => {
  const { tsx, css } = readBroadcast();
  const markerFn = tsx.slice(tsx.indexOf('const WorldPlayerMarker='), tsx.indexOf('interface BroadcastHudOptions'));
  const focusFn = tsx.slice(tsx.indexOf('function BroadcastCenterFocusCard('), tsx.indexOf('interface BroadcastScoreboardProps'));
  const playerCardFn = tsx.slice(tsx.indexOf('const BROADCAST_CARD_FIELDS'), tsx.indexOf('const RadarPlayer'));

  assert.ok(markerFn.includes('broadcast-world-marker__stack'), 'WorldPlayerMarker must stack mood above nameplate in a flex column');
  assert.ok(!markerFn.includes('bubbles&&focused'), 'Mood bubble must not be gated to only the focused player');
  assert.ok(markerFn.includes('const alive=p.hp>0') && markerFn.includes('is-mood-${mood}'), 'Every alive player must show mood-styled overhead badge');
  assert.ok(!focusFn.includes('broadcast-focus-card__mood') && !focusFn.includes('observed.mood'), 'Bottom focus HUD must not render player mood');
  assert.ok(!playerCardFn.includes('broadcast-player-card__mood') && !playerCardFn.includes("'mood'"), 'Bottom player roster cards must not render mood or track mood in BROADCAST_CARD_FIELDS');
  assert.match(css, /\.broadcast-world-marker__stack\s*\{[^}]*flex-direction:\s*column/, 'Overhead stack must lay out mood pill above nameplate without overlap');
  assert.ok(!css.includes('.broadcast-focus-card__mood') && !css.includes('.broadcast-player-card__mood'), 'Removed HUD mood CSS classes must be cleaned up');
});

test('2. Bottom focus card omits camera row and comms feeds clear the bottom player dock', () => {
  const { tsx, css } = readBroadcast();
  const focusFn = tsx.slice(tsx.indexOf('function BroadcastCenterFocusCard('), tsx.indexOf('interface BroadcastScoreboardProps'));

  assert.ok(!focusFn.includes('broadcast-focus-card__cams'), 'Observer camera buttons must not crowd or clip BroadcastCenterFocusCard');
  assert.ok(focusFn.includes('broadcast-focus-card__reason'), 'Focus card must retain move reason row');
  assert.ok(tsx.includes('has-player-dock'), 'Stage root must mark when the bottom player dock is visible');
  assert.match(tsx, /className="broadcast-callout-feed broadcast-callout-feed--ct" data-team=\{ctTeam\}/);
  assert.match(tsx, /className="broadcast-callout-feed broadcast-callout-feed--t" data-team=\{tTeam\}/);

  const dockHeightMatch = css.match(/\.broadcast-bottom-dock\s*\{\s*position:\s*absolute;[\s\S]*?height:\s*(\d+)px;/);
  const commsOffsetMatch = css.match(/\.live-fps__stage\.has-player-dock\s+\.broadcast-callout-feed--ct,\s*\.live-fps__stage\.has-player-dock\s+\.broadcast-right-bottom-stack\s*\{\s*bottom:\s*(\d+)px;/);
  assert.ok(dockHeightMatch, 'Absolute desktop bottom dock height must be defined');
  assert.ok(commsOffsetMatch, 'Docked stage must lift blue callouts and right bottom stack');
  assert.ok(Number(commsOffsetMatch[1]) > Number(dockHeightMatch[1]), `Comms bottom offset (${commsOffsetMatch[1]}px) must sit cleanly above dock height (${dockHeightMatch[1]}px)`);
});

test('3. Top toolbar houses observer camera dropdown + Options mirror and supports minimize/maximize safely on desktop & mobile', () => {
  const { tsx, css } = readBroadcast();

  assert.ok(tsx.includes('broadcast-cam-dropdown__trigger') && tsx.includes('broadcast-cam-dropdown__menu'), 'Top toolbar must include observer camera dropdown');
  assert.ok(tsx.includes('broadcast-hud-menu__cam-btns'), 'Options panel must also expose observer camera selection buttons');
  assert.ok(tsx.includes('broadcast-stage-controls__toggle') && tsx.includes('toolbarMinimized'), 'Top toolbar must provide a minimize/maximize toggle');
  assert.ok(tsx.includes('setCamMenuOpen(false);\n        setHudMenuOpen(false);') || tsx.includes('setCamMenuOpen(false);\r\n        setHudMenuOpen(false);'), 'Minimizing toolbar must close open popovers');

  const mobileBlock = css.slice(css.lastIndexOf('@media (max-width: 768px)'));
  assert.match(mobileBlock, /\.broadcast-stage-controls\.is-minimized\s*\{[^}]*left:\s*auto;[^}]*bottom:\s*8px;[^}]*top:\s*auto;/, 'Mobile minimized toolbar must anchor to bottom-right without setting both top and bottom');
  assert.match(mobileBlock, /\.broadcast-cam-dropdown__menu\s*\{[^}]*top:\s*auto;[^}]*bottom:\s*calc\(100%\s*\+\s*6px\);/, 'Mobile camera dropdown must open upward cleanly');
});
