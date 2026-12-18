# FreeLLMAPI Integration Proposals

Reference: [tashfeenahmed/freellmapi](https://github.com/tashfeenahmed/freellmapi)

## What FreeLLMAPI Is
`freellmapi` is a self-hosted OpenAI-compatible (`/v1`) and Anthropic-compatible proxy/router that aggregates free-tier LLM providers (Google AI Studio, Groq, Cerebras, NVIDIA NIM, GitHub Models, OpenRouter, Cloudflare Workers AI, etc.) with automatic `429`/downtime failover and local AES-256-GCM encrypted key storage. It is designed for personal experimentation, prototyping, and non-latency-critical workflows.

## Architectural Constraint
**Never call an external HTTP LLM inside the 60 Hz deterministic simulation loop** (`EsportsClash.Web/src/fps/fpsLiveSimulation.ts`). Doing so would break round determinism and introduce network latency into frame steps. All integrations should be asynchronous, timeout-bounded, and gracefully fall back to deterministic engine logic if the local `freellmapi` proxy is unavailable.

## Ranked Integration Proposals

### 1. Post-Match Tactical Coach & Telemetry Reviewer (Recommended First)
- **Where:** Club / Match Review UI and analysis scripts (`score-cs2-realism.mjs`, `probe-decision-lifecycle.mjs` outputs).
- **How:** After a match finishes, serialize compact round telemetry (round outcomes, post-plant win/loss, execute utility timing, entry deaths before clears, save/retake decisions) and send it to `freellmapi` (`/v1/chat/completions`) to generate concise coaching takeaways and suggested tactical/tendency adjustments.
- **Why:** Zero impact on live simulation determinism or frame rate; directly leverages LLM strengths (pattern synthesis + natural-language explanation).

### 2. Freeze-Time IGL Advisor & Dynamic Radio Comms
- **Where:** Between rounds / freeze time in the match loop or broadcast layer (`fpsLiveTactics.ts`, `fpsLiveComms.ts`).
- **How:** During freeze time, pass a compact JSON summary of `roundHistory`, `tacticalPatterns`, and team economy to `freellmapi` with a strict timeout (e.g. `1500 ms`) to suggest a high-level round plan (`execute` vs `split` vs `fake`, tempo, site preference) and custom IGL radio callouts. Fall back immediately to `chooseLiveTactic` on timeout or error.
- **Why:** Adds human-like strategic variety and natural comms without touching 60 Hz tick physics or duels.

### 3. Offline Bot Personality & Scenario Generator (Dev / Workshop Tool)
- **Where:** Offline CLI/dev script generating entries compatible with `fps-player-tendencies-v4.json` and `scripts/validate-design.js`.
- **How:** Convert natural-language coach/player briefs (e.g. *"aggressive entry who dry-peeks Mid early and forces SMGs"*) into structured tendency/attribute JSON and validate against schema constraints.
- **Why:** Speeds up authoring diverse bot archetypes and test scenarios without runtime overhead.

### 4. Live Broadcast / Caster Color Commentary
- **Where:** `fpsBroadcastDirector.ts` / `fpsMatchViewModel.ts`.
- **How:** Push key match events (opening pick, multi-kill, clutch setup, execute breach, bomb plant/defuse) to an async background queue calling `freellmapi` to produce play-by-play commentary lines for the broadcast HUD.
- **Why:** Enhances viewer presentation completely decoupled from simulation state.
