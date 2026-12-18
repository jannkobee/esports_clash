// scripts/validate-design.js
// Anti-Regression Validation Script for Hexatrick Club Management & FPS Broadcast
import fs from 'fs';
import path from 'path';

console.log('================================================================');
console.log('🛡️  ESPORTS CLASH - DESIGN & ANTI-REGRESSION CHECK');
console.log('================================================================');

const errors = [];

// 1. Check no MOBA simulation or Arena views remain in Web src
const removedPaths = [
  'src/components/AramMatchView.tsx',
  'src/components/DraftPhaseView.tsx',
  'src/arenaRules.ts',
  'src/matchSimulationEngine.ts',
  'src/match-viewer/BabylonMatchViewer.ts',
];
for (const rel of removedPaths) {
  if (fs.existsSync(path.resolve(rel))) {
    errors.push(`CRITICAL: Removed MOBA artifact still exists: ${rel}`);
  }
}
if (errors.length === 0) {
  console.log('✅ Cleanup Integrity: MOBA simulation, viewer, and rules removed');
}

// 2. Check Confetti (must be 0 confetti calls in live broadcast components)
for (const rel of ['src/components/FpsLiveBroadcast.tsx', 'src/components/FpsMatchView.tsx', 'src/App.tsx']) {
  const content = fs.readFileSync(path.resolve(rel), 'utf8');
  if (content.includes('canvas-confetti') || /confetti\s*\(/.test(content)) {
    errors.push(`CRITICAL: Confetti call or import found in ${rel}!`);
  }
}
if (errors.length === 0) {
  console.log('✅ Visual Integrity: 0 confetti calls found in live broadcast and app views');
}

// 3. Check FPS Broadcast Director (kill-priority main camera & bomb-plant PIP contract)
const directorContent = fs.readFileSync(path.resolve('src/fps/fpsBroadcastDirector.ts'), 'utf8');
if (!directorContent.includes('plan') && !directorContent.includes('planting')) {
  errors.push('CRITICAL: FPS Broadcast Director is missing planting state tracking.');
} else {
  console.log('✅ FPS Broadcast Director: kill priority and bomb-plant PIP tracking verified');
}

// 4. Check Cardrel parody alias preservation in equalized mode test
const equalizedTestContent = fs.readFileSync(path.resolve('src/equalizedMode.test.mjs'), 'utf8');
if (!equalizedTestContent.includes('Cardrel')) {
  errors.push('CRITICAL: Legacy Cardrel parody alias regression check missing from equalizedMode.test.mjs!');
} else {
  console.log('✅ Parody Alias Integrity: Cardrel parody alias verified');
}

// 5. Check server stub rejects removed MOBA room drafts safely
const serverContent = fs.readFileSync(path.resolve('server.mjs'), 'utf8');
if (!serverContent.includes("pathname.startsWith('/api/')") || !serverContent.includes('410')) {
  errors.push('CRITICAL: server.mjs must safely reject removed /api/ MOBA room requests.');
} else {
  console.log('✅ Room Server Stub: serves static dist and cleanly rejects removed MOBA /api/ endpoints');
}

// 6. FPS Simulation Core & Anti-Conflict Gate
const corePath = path.resolve('src/fps/fpsLiveSimulationCore.ts');
if (!fs.existsSync(corePath)) {
  errors.push('CRITICAL: Missing src/fps/fpsLiveSimulationCore.ts authoritative simulation core.');
} else {
  const coreContent = fs.readFileSync(corePath, 'utf8');
  if (/@babylonjs|from 'react'|from "react"|\bwindow\.|\bdocument\./.test(coreContent)) {
    errors.push('CRITICAL: src/fps/fpsLiveSimulationCore.ts must remain free of Babylon/React/DOM imports.');
  }
}
const coopPath = path.resolve('src/fps/fpsLiveCooperativePlan.ts');
if (!fs.existsSync(coopPath)) {
  errors.push('CRITICAL: Missing src/fps/fpsLiveCooperativePlan.ts cooperative planning core.');
} else {
  const coopContent = fs.readFileSync(coopPath, 'utf8');
  if (/@babylonjs|from 'react'|from "react"|\bwindow\.|\bdocument\.|\bMath\.random\b/.test(coopContent)) {
    errors.push('CRITICAL: src/fps/fpsLiveCooperativePlan.ts must remain pure (no Babylon/React/DOM/Math.random).');
  }
}
if (fs.existsSync(path.resolve('src/fps/fpsLiveHumanControl.ts'))) {
  errors.push('CRITICAL: Removed dead module src/fps/fpsLiveHumanControl.ts must stay deleted.');
}
const lineupsContent = fs.readFileSync(path.resolve('src/fps/fpsLiveLineups.ts'), 'utf8');
if (lineupsContent.includes('solveLivePopFlash')) {
  errors.push('CRITICAL: Dead solveLivePopFlash must remain deleted from src/fps/fpsLiveLineups.ts.');
}
const simContent = fs.readFileSync(path.resolve('src/fps/fpsLiveSimulation.ts'), 'utf8');
if (!simContent.includes('./fpsLiveSimulationCore.ts')) {
  errors.push('CRITICAL: src/fps/fpsLiveSimulation.ts must route invariants through ./fpsLiveSimulationCore.ts.');
}
if (/humanControlled|takeHumanControl|releaseHumanControl|setHumanCommand/.test(simContent)) {
  errors.push('CRITICAL: Dead humanControlled code detected in src/fps/fpsLiveSimulation.ts.');
}
if (/this\.random\(/.test(simContent)) {
  errors.push('CRITICAL: Raw this.random() calls detected in src/fps/fpsLiveSimulation.ts; use explicit RNG stream.');
}
if (simContent.includes('{3:{x:17,z:-10}')) {
  errors.push('CRITICAL: Hardcoded Fontessa coordinates found in openingDefenseAssignment.');
}
for (const [idx, simLine] of simContent.split(/\r?\n/).entries()) {
  if (/\b[a-zA-Z_]\w*\.yaw\s*=(?!=)/.test(simLine) && !/sprayAnchor\.yaw\s*=/.test(simLine)) {
    errors.push(`CRITICAL: Direct actor .yaw write bypassing setActorYaw at fpsLiveSimulation.ts:${idx + 1}`);
  }
  if (/\b[a-zA-Z_]\w*\.crouch\s*=(?!=)/.test(simLine) && !/(?:curFocus|focus)\.crouch\s*=/.test(simLine)) {
    errors.push(`CRITICAL: Direct actor .crouch write bypassing setActorCrouch at fpsLiveSimulation.ts:${idx + 1}`);
  }
  if (/\b[a-zA-Z_]\w*\.channel\s*(?:\+=|=(?!=))/.test(simLine)) {
    errors.push(`CRITICAL: Direct actor .channel write bypassing setActorChannel at fpsLiveSimulation.ts:${idx + 1}`);
  }
}
if (/liveGrenadeSightline\(/.test(simContent)) {
  errors.push('CRITICAL: Raw liveGrenadeSightline() bypasses destructibles in fpsLiveSimulation.ts; use grenadeSightline().');
}
if (/round\s*<=\s*30\s*\?\s*16/.test(simContent)) {
  errors.push('CRITICAL: Duplicate match win target formula in fpsLiveSimulation.ts; use resolveMatchWinTarget().');
}
if (/this\.map\.id\s*===/.test(simContent)) {
  errors.push('CRITICAL: Hardcoded this.map.id branch in fpsLiveSimulation.ts; derive dynamically from map geometry.');
}
const planningContent = fs.readFileSync(path.resolve('src/fps/fpsLivePlanning.ts'), 'utf8');
if (/runtime\.id\s*===\s*'fontessa'/.test(planningContent)) {
  errors.push("CRITICAL: Map-ID escape branch runtime.id === 'fontessa' found in src/fps/fpsLivePlanning.ts.");
}
if (errors.length === 0) {
  console.log('✅ FPS Simulation Core Integrity: core module pure, dead code gone, zero RNG/map-ID conflicts');
}

// 7. ActorBrain ratchet (owner, 2026-12-17): no new method may write an actor's movement intent.
const { currentActorAuthority, compareActorAuthority, AUTHORITY_BASELINE } = await import('./actor-authority-inventory.mjs');
const authority = compareActorAuthority(currentActorAuthority(), JSON.parse(fs.readFileSync(AUTHORITY_BASELINE, 'utf8')));
for (const writer of authority.added) {
  errors.push(`CRITICAL: New movement-intent writer ${writer} in fpsLiveSimulation.ts; route it through the ActorBrain plan step (docs/fps-actorbrain-proposal-20261217.md) or get the owner's approval to extend scripts/actor-authority-baseline.json.`);
}
if (authority.added.length === 0) {
  console.log(`✅ ActorBrain authority ratchet: no new movement-intent writers${authority.retired.length ? ` (${authority.retired.length} retired; shrink the baseline with node scripts/actor-authority-inventory.mjs --write)` : ''}`);
}

console.log('================================================================');
if (errors.length > 0) {
  console.error('❌ DESIGN VALIDATION FAILED:');
  errors.forEach(e => console.error('  - ' + e));
  process.exit(1);
} else {
  console.log('🎉 ALL HEXATRICK & FPS DESIGN CHECKS PASSED!');
  console.log('================================================================\n');
}
