/**
 * Round, objective and economy rules of the live engine, kept import-free so every module can read them.
 * The values are mutable only through `applyFpsBalance` (fpsBalance.ts): a balance revision is applied to these
 * objects before a simulation steps, so read them at use, never copy them into module-level constants.
 */
export interface LiveRoundRules {
  /** Regulation round clock after freeze time (s). */
  roundSeconds: number;
  /** Freeze (buy) time at the start of a round (s). */
  freezeSeconds: number;
  /** Time between the round result and the next freeze time (s). */
  postRoundSeconds: number;
  /** Planted device fuse (s). */
  bombFuseSeconds: number;
  /** Defuse without a kit (s). */
  defuseSeconds: number;
  /** Defuse with a kit (s). */
  kitDefuseSeconds: number;
}
export const LIVE_ROUND_RULES: LiveRoundRules = {
  roundSeconds: 115, freezeSeconds: 15, postRoundSeconds: 7, bombFuseSeconds: 40, defuseSeconds: 10, kitDefuseSeconds: 5,
};

export interface LiveEconomyRules {
  startCash: number; overtimeStartCash: number; cashCap: number;
  winReward: number; objectiveWinReward: number;
  lossBase: number; lossStep: number; lossMax: number;
  /** Paid to every losing attacker when their device was planted or defused. */
  plantLossBonus: number;
  /** Paid to the planter. */
  plantReward: number;
  /** Kill reward for kills not made with a gun (knife, grenades). */
  otherKillReward: number;
  armorCost: number; kitCost: number;
}
export const LIVE_ECONOMY_RULES: LiveEconomyRules = {
  startCash: 800, overtimeStartCash: 10000, cashCap: 10000,
  winReward: 3250, objectiveWinReward: 3500,
  lossBase: 1400, lossStep: 500, lossMax: 3400,
  plantLossBonus: 450, plantReward: 300, otherKillReward: 300,
  armorCost: 650, kitCost: 400,
};

/** Seconds a full defuse takes for this player. */
export const liveDefuseSeconds = (kit: boolean | undefined): number =>
  kit ? LIVE_ROUND_RULES.kitDefuseSeconds : LIVE_ROUND_RULES.defuseSeconds;

/** Losing-round income after `losses` consecutive losses (at least one). */
export const liveLossIncome = (losses: number): number =>
  Math.min(LIVE_ECONOMY_RULES.lossMax, LIVE_ECONOMY_RULES.lossBase + LIVE_ECONOMY_RULES.lossStep * Math.max(1, losses));

/** Hash of the balance revision currently applied in this thread ("" = built-in defaults). Caches key on it. */
let activeBalanceHash = '';
export const activeFpsBalanceHash = (): string => activeBalanceHash;
export const setActiveFpsBalanceHash = (hash: string): void => { activeBalanceHash = hash; };
