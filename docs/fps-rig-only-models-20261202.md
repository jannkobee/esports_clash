# Rigged CT/T models only (2026-12-02)

The owner requested removal of the old CT/T bodies and approved removal of the procedural fallback. The visible bodies now come exclusively from the existing `ct-operative.glb` and `t-operative.glb` assets. Those assets, their skeletons and animation clips were preserved.

## Implementation

- Removed the procedural torso, head, limbs, boots, garments, scarf, alternate-kit builders, sculpt profiles, fallback mesh storage, body compaction and rigid corpse-rendering branch.
- `createTacticalOperativeMesh` retains only invisible handling transforms and independently toggled reload/carried-utility props. These transforms still supply weapon-handling poses. They are not a second body model.
- `OperativeRigLibrary.prepare()` waits for both factions and reports faction-specific model-load errors. The viewer then stages one rigged actor per loading frame. The broadcast awaits all ten before setting readiness or starting its fixed-step clock. Its existing unavailable/restart UI handles failures.
- Live actors and newly created corpses attach the cached rig immediately. The previous gradual fallback-to-rig upgrade was removed. GLB material light-limit restoration remains intact, as do first-person hands and weapons.
- `fpsOperativeGeometry.ts` retains shared first-person hands, limbs and equipment helpers; it was not deleted because those still have callers.

## Baseline and coverage

The pre-change source snapshot and evidence are in `%TEMP%/hexafrags-rig-only-20261202`. Asset tests must run from `EsportsClash.Web`; an initial root-directory run could not resolve public assets and was rerun there. The reproducible five-suite baseline is **32/32**.

The old factory produced 51 visible meshes per faction before viewer compaction (CT 19,286 vertices; T 18,512). The revised handling factory produces **zero visible body meshes/vertices** before GLB attachment. Only four carried utilities and the reload prop remain as independently toggled meshes, initially disabled. Loaded bodies have four skinned meshes and two shadow casters each. Count drawable vertices rather than the GLB loader's empty root.

Three obsolete tests measured only the removed procedural anatomy/compaction; they were removed. Existing binary-GLB tests still measure actual head skin vertices against `LIVE_HITBOX`, skeleton skinning, grips, animations and ragdolls. Replacement checks assert the absence of a visible fallback.

Four new regressions verify that both assets are awaited, that live/corpse bodies contain only the GLB plus carried equipment, that load failure reports an error, and that all ten body attachments are staged before readiness. Each detected a deliberate isolated break.

## Browser verification

Chrome rendered Fontessa and Spillway and advanced buy `0:15` to live `1:55` with no uncaught exceptions. Saved screenshots were visually inspected, including first-person hands and the carried weapon on Spillway. Blocking `ct-operative.glb` produced the faction-specific unavailable/restart screen while the match clock stayed at `0:15`. Chrome required unsandboxed GPU subprocesses; the browser automation used a fresh temporary profile.

## Reproduce

From `EsportsClash.Web`:

```powershell
node --experimental-strip-types --test src/fpsRigOnlyModels20261202.test.mjs src/fpsRiggedOperativeModels20261122.test.mjs src/fpsOperativePolish20261129.test.mjs src/fpsWalkAndViewmodel20261130.test.mjs
npm install
npm run dev
```

From the repository root, run `npm run check:game` and `npm run build`.

This change is display-only; simulation decisions, hit volumes and ballistics were not modified.

## Final checks

- **101/101** focused checks pass across 12 rendering, GLB, weapon-handling, loading and lag suites. TypeScript, the root build and the final staged build pass. Targeted unused-import checks and `git diff --check` pass.
- The complete `npm run check:game` run was **905/924** before updating the old gradual-attachment assertion and adding staged startup coverage. Its failures were the 17 recorded baseline cases, the CPU target under concurrent load, and that obsolete attachment assertion. The replacement loading/lag check passes in the final 101-test selection. The baseline cases are recorded in the tactical handoffs; no simulation changes were made here.
- The full run was not repeated after this rendering-only assertion/staging correction. The final rendering suites and browser verification cover the changed paths.
