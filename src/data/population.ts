/** Population & routine tuning (Phase 02). Times are in game minutes. */
export const POPULATION_CONFIG = {
  /** Simulated inhabitants (v0.6: 3,200 on the 64x64 city; less crowded streets). */
  count: 3200,
  /** Game minutes advanced per simulation tick (tick = 100 ms real at 1x). */
  minutesPerTick: 1,
  /** Day starts at 06:00 so the morning commute is visible immediately. */
  startMinute: 6 * 60,
  /** Share of citizens with a job (others: children, retirees, unemployed). */
  employedShare: 0.68,
  workStartBase: 7 * 60,
  workStartJitter: 120,
  workDuration: 9 * 60,
  /** Chance on a given day that a citizen visits a leisure building after work. */
  leisureChance: 0.25,
  leisureDuration: 75,
  /** Non-employed: chance of a midday errand. */
  errandChance: 0.4,
  errandStart: 10 * 60,
  errandDuration: 120,
  /** Movement speed in tiles per tick. */
  walkSpeed: 0.28,
  panicSpeed: 0.42,
} as const;
