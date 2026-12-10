// Decision episodes: stable stochastic choice between evidence changes.
//
// A softmax choice re-drawn on every think turns think frequency into a behavioural parameter: with unchanged
// evidence the same scores were re-sampled about twice a second, and a player switched between near-equal options
// without any reason (Wave 0A audit, docs/fps-ai-audit-wave0a-progress-20261210.md, RC1/RC2).
//
// Gumbel-max selection gives exactly the softmax distribution for one fresh set of perturbations:
//   argmax_i(score_i / T + g_i), g_i ~ Gumbel(0, 1)  ⇒  P(i) = exp(score_i / T) / Σ exp(score_j / T).
// Holding the perturbations for an episode keeps the choice stable while scores are stable, lets it move when
// scores genuinely re-order, and does not depend on option order. Each option's perturbation is a fixed hash of the
// episode seed and the option key, so adding or removing an option leaves the others' values unchanged.
//
// Import-free on purpose: report and fixture code may import it without pulling in the engine.

export interface FpsDecisionEpisode {
  /** Seed the option perturbations are hashed from. */
  seed: number;
  /** The actor's evidence revision when the episode opened. */
  revision: number;
  /** Simulation time after which the episode reopens even without new evidence. */
  until: number;
}

function mix32(value: number): number {
  let h = value | 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** FNV-1a over the key, mixed with the seed. */
export function fpsEpisodeHash(seed: number, key: string): number {
  let h = (0x811c9dc5 ^ mix32(seed)) >>> 0;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  return mix32(h);
}

/** A uniform value in the open interval (0, 1), fixed for (seed, key). */
export function fpsEpisodeUniform(seed: number, key: string): number {
  return (fpsEpisodeHash(seed, key) + .5) / 4294967296;
}

/** Standard Gumbel perturbation for (seed, key). */
export function fpsEpisodeGumbel(seed: number, key: string): number {
  return -Math.log(-Math.log(fpsEpisodeUniform(seed, key)));
}

/** Turns a uniform draw in [0, 1) into an episode seed. */
export function fpsEpisodeSeedFromDraw(draw: number): number {
  return Math.floor(Math.min(.9999999999, Math.max(0, draw)) * 4294967296) >>> 0;
}

/** Gumbel-max choice among options. Ties resolve to the first option in order. */
export function selectFpsEpisodeOption<T>(options: readonly T[], score: (option: T) => number, key: (option: T) => string,
  temperature: number, seed: number): T | undefined {
  let best: T | undefined, bestValue = -Infinity;
  const t = Math.max(1e-6, temperature);
  for (const option of options) {
    const value = score(option) / t + fpsEpisodeGumbel(seed, key(option));
    if (value > bestValue) { best = option; bestValue = value; }
  }
  return best;
}

/** True when an episode must reopen: no episode yet, new evidence, or its window has passed. */
export function fpsEpisodeExpired(episode: FpsDecisionEpisode | undefined, revision: number, now: number): boolean {
  return !episode || episode.revision !== revision || now >= episode.until;
}
