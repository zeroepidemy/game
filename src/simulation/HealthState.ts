/**
 * Per-citizen condition. Stored as Uint8 in typed arrays.
 * Transitions are driven by the active infection class (NECROSE first).
 */
export const Health = {
  Healthy: 0,
  Exposed: 1,
  Infected: 2,
  Symptomatic: 3,
  Dead: 4,
  Reanimated: 5,
  Isolated: 6,
  /** Reanimated body neutralized by human forces; permanently out of play. */
  Destroyed: 7,
} as const;
export type HealthValue = (typeof Health)[keyof typeof Health];

export const HEALTH_LABEL: Record<HealthValue, string> = {
  0: 'Saudável',
  1: 'Exposto',
  2: 'Infectado',
  3: 'Sintomático',
  4: 'Morto',
  5: 'Zumbi',
  6: 'Isolado',
  7: 'Neutralizado',
};

/** Alive human (can still be bitten, counts as population). */
export function isHuman(h: number): boolean {
  return h === Health.Healthy || h === Health.Exposed || h === Health.Infected || h === Health.Symptomatic || h === Health.Isolated;
}

/** Carries the infection without having turned. */
export function isCarrier(h: number): boolean {
  return h === Health.Exposed || h === Health.Infected || h === Health.Symptomatic || h === Health.Isolated;
}

/** Moves around on its own (humans + zombies). */
export function isMobile(h: number): boolean {
  return h === Health.Healthy || h === Health.Exposed || h === Health.Infected || h === Health.Symptomatic || h === Health.Reanimated;
}
