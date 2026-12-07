# Dead-IGL spectator comms, synchronized CT retake staging & HUD call/move reasons (2026-12-07)

## Owner request
1. Keep dead IGLs and dead teammates calling on team comms (do not drop them from calling when eliminated).
2. Add synchronized IGL-led CT retake staging (`regroup → utility → breach`) driven by perceived bomb clock and lawful team state.
3. Make each bot's move reason (`intent`) and active IGL call/phase reason clearly visible in the broadcast HUD.

## Changes

1. **Dead IGL & Dead Teammate Comms (`fpsLiveSimulation.ts`, `fpsLiveActorTypes.ts`)**
   - Updated `activeCaller()` so the designated IGL (`role === 'caller'`) remains the team's caller even after elimination (`hp <= 0`), while preserving combat-locked temporary delegation when the IGL is alive and fighting.
   - Delivered lawful team reports (`this.reports`) and bomb-plant clock initialization to all teammates including dead IGLs/teammates, and added a per-team dead-IGL calling tick in `stepJobs()` that syncs `bombClockEstimate` from the most accurate living CT teammate and runs `callFromInformation(igl, livingAllies)` without ever placing the dead IGL in physical `responders`.
   - Removed `"IGL down — taking over calls"` order wiping in `callFromInformation()` so active executes/rotations stay intact when the IGL dies.
   - Tagged dead-actor radio lines with `spectating: true` on `LiveTeamReport` and enriched seen death callouts with damage dealt (`lit X`).

2. **Synchronized IGL-Led CT Retake Staging (`fpsLiveTactics.ts`, `fpsLiveSimulation.ts`)**
   - Added `retakePhase?: 'regroup' | 'utility' | 'breach'` and `retakeHitAt?: number` to `LiveInformationOrder`.
   - Added `updateRetake()` (invoked every live tick alongside `updateExecute()`) that stages `>= 2` living CTs across retake approaches when perceived bomb slack `> 8.5 s`, transitions to `utility` to pop coordinated retake flashes/smokes/mollies/HEs (giving `usePostPlantUtility()` a continuous `+0.45` retake-phase boost and a staged retake flash option), and releases all CTs simultaneously on `breach`. Skips straight to `breach` under tight perceived clock (`<= 7.5 s`), `alive <= 1`, active defuse, or an immediate site fight.

3. **Broadcast HUD Move Reasons & Active IGL Call/Phase Strip (`fpsLiveActorTypes.ts`, `fpsLiveSimulation.ts`, `FpsLiveBroadcast.tsx`, `fps-live-broadcast.css`)**
   - Extended `LiveTeamPlan` with public `orderMode`, `orderPhase`, `orderSite`, `callerName`, and `callerSpectating` fields and replaced the static post-plant `information` string with the live `order.reason`.
   - Surfaced `observed.intent` directly inside `BroadcastCenterFocusCard` (with phase badge `EXEC/RETAKE · REGROUP/UTILITY/BREACH` or `WHY`), added active phase + `IGL [name] SPEC` metadata to `CalloutHead`, and tagged dead-actor comms with a subtle `SPEC` pill in `CalloutItem`.

## Verification
- Pre-change baseline across 6 suites (`fpsLiveOpportunityIntegration`, `fpsLiveOpportunityDefense`, `fpsPlayerTendencies`, `fpsLiveDecisionPolish`, `fpsPolishXrayBarrelAndComms20261207`, `fpsXrayAudioAndBurstVfx20261207`): 57/59 passed (2 unrelated pre-existing spare-utility tests in `fpsLiveDecisionPolish`).
- Updated legacy dead-IGL replacement assertions in `fpsLiveOpportunityIntegration.test.mjs` and `fpsPlayerTendencies.test.mjs`.
- New suite `EsportsClash.Web/src/fpsDeadIglAndRetakeStaging20261207.test.mjs` (4/4 pass; 2/2 in-place deliberate break tests confirmed exact failures and clean revert).
- Final verification: 56/56 pass across `fpsDeadIglAndRetakeStaging20261207`, `fpsLiveOpportunityIntegration`, `fpsLiveOpportunityDefense`, `fpsPlayerTendencies`, `fpsPolishXrayBarrelAndComms20261207`, `fpsXrayAudioAndBurstVfx20261207`, `fpsPerformanceSmoothness20261207`; `tsc -b`, worker build + `node --check`, `sync-fps-player-architecture --check`, `validate-design.js`, and root `npm run build` all exited `0`.
