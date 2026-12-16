import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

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

test('overhead nameplates display a larger player number and show pictograms for live status and device possession', () => {
  const { tsx, css } = readBroadcast();
  const source = tsx.slice(tsx.indexOf('const MOOD_GLYPHS'), tsx.indexOf('interface BroadcastHudOptions'));
  const { outputText } = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } });
  const silhouette = ({ weapon }) => React.createElement('svg', { 'data-item': weapon });
  const icon = () => React.createElement('svg');
  const marker = new Function('React', 'memo', 'WeaponSilhouette', 'Scissors', 'EyeOff', 'RotateCw',
    `${outputText}\nreturn WorldPlayerMarker;`)(React, React.memo, silhouette, icon, icon, icon);
  const render = (player = {}, options = {}) => renderToStaticMarkup(React.createElement(marker, {
    slotLabel: '6', time: 12, focused: false, nametags: true, bubbles: true, ...options,
    player: { name: 'Zypoo', hp: 77, attacking: true, equipped: 'ak47', mood: 'calm', ...player },
  }));
  const carrier = render({ bomb: true, blinded: .5, reload: 1, headCue: { kind: 'trade', at: 11 } });
  assert.match(carrier, /broadcast-world-marker__slot">6</);
  assert.match(carrier, /aria-label="Calm"[^>]*>😌</);
  assert.match(carrier, /aria-label="Trading"[^>]*>🤝</);
  assert.match(carrier, /data-item="ak47"/);
  assert.match(carrier, /aria-label="Flashed"/);
  assert.match(carrier, /aria-label="Reloading"/);
  assert.doesNotMatch(carrier, />\s*(?:Calm|Trading|C4|BLIND|RLD)\s*</);
  assert.equal([...carrier.matchAll(/data-item="bomb"/g)].length, 1);
  assert.equal([...render({ bomb: true, equipped: 'bomb' }).matchAll(/data-item="bomb"/g)].length, 1);
  assert.doesNotMatch(render({ bomb: false, equipped: 'bomb' }), /data-item="bomb"/);
  assert.match(render({ attacking: false, kit: true }), /aria-label="Defuse kit"/);
  assert.doesNotMatch(render({ hp: 0, bomb: true }), /data-item|aria-label="Calm"|broadcast-world-marker__slot/);
  assert.doesNotMatch(render({ headCue: { kind: 'trade', at: 8 } }), /aria-label="Trading"/);
  assert.match(render({}, { nametags: false }), /aria-label="Calm"/);
  assert.doesNotMatch(render({}, { nametags: false }), /broadcast-world-marker__slot/);
  assert.match(render({}, { bubbles: false }), /broadcast-world-marker__slot/);
  assert.doesNotMatch(render({}, { bubbles: false }), /aria-label="Calm"/);

  assert.match(css, /\.broadcast-world-marker__slot\s*\{[^}]*font-size:\s*18px/);
  assert.match(css, /@media\(max-width:600px\)\s*\{[\s\S]*?\.broadcast-world-marker__slot\s*\{\s*font-size:\s*17px/);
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
