Continue the FPS AI architecture assignment from where the previous session paused.

Read these files in full first:
- `AGENTS.md`
- `prompts/CLAUDE_PROMPT.md` (your primary instruction)
- `prompts/CHECK.md`
- `docs/fps-ai-audit-wave0a-progress-20261210.md` (progress record from the paused session)

Read `prompts/NEON_PROMPT.md`, `SOL_PROMPT.md`, `MOVEMENT_PROMPT.md` and `GUNPLAY_PROMPT.md` only for awareness of downstream interfaces.

You are resuming Wave 0A. Do not redo the parts the progress record marks as done. Re-verify only the findings you build on: line numbers may have moved, and the tree may have changed since 2026-12-10. Check `git log` and `git status`, and confirm nobody else is editing.

Next steps:
1. Using `EsportsClash.Web/scripts/probe-decision-lifecycle.mjs`, rerun the baseline. Then run the remaining ablation and held-out runs listed under "Remaining Wave 0A work" in the progress record. Run them serially, in the background, one at a time. Save each JSON output into the repo under `docs/data/fps-ai-wave0a-20261210/` so the results survive a machine switch.
2. Measure unprobed step-time percentiles and capture the test-suite baseline by name (bounded; after the probe runs, not in parallel).
3. Write the full Wave 0A audit record required by `CLAUDE_PROMPT.md` §12. It must cover:
   - the P1–P24 matrix;
   - the polling and decision-frequency inventory;
   - the decision-ownership map;
   - the stochastic-selection and RNG audit;
   - confirmed root causes;
   - counterproposals;
   - the revised roadmap;
   - P25–P45 prerequisites.

   Extend the progress record into that audit rather than starting a second document.
4. Present the first implementation plan: at most five steps, with exact files and likely breakage. The progress record contains a draft; revise it according to the ablation results. Then stop and wait for my OK before changing any application code, tests, worker bundle or `AGENTS.md`.

Keep all diagnostics opt-in and outside the engine unless I approve otherwise. A probed run must stay hash-identical to an unprobed run. Do not fix the gunplay-stage leads (P36–P45); record them only.
