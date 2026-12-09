/**
 * v0.7 "challenge" tuning: escalating evolution prices, cure milestones,
 * tap-to-collect bubbles, horde command, objectives and the night cycle.
 * Times in game minutes (1 tick = 1 minute).
 */

export const EVOLUTION_ECONOMY = {
  /** Each evolution already owned raises the price of the next by this share of its base cost. */
  costScalingPerOwned: 0.4,
} as const;

/** Cure research milestones (percent) and what the humans gain at each. */
export const CURE_MILESTONES = [
  { at: 25, name: 'Patógeno isolado', text: 'Hospitais curam 50% mais rápido.', hospitalCureMul: 1.5, researchMul: 1, transmissionMul: 1, alert: 5 },
  { at: 50, name: 'Testes em voluntários', text: 'A pesquisa acelera 25% e o medo aumenta.', hospitalCureMul: 1, researchMul: 1.25, transmissionMul: 1, alert: 10 },
  { at: 75, name: 'Vacina em produção', text: 'Máscaras e vacinas: o contágio cai 30%.', hospitalCureMul: 1, researchMul: 1, transmissionMul: 0.7, alert: 10 },
] as const;

export const BUBBLE_CONFIG = {
  /** Max bubbles alive at once. */
  max: 6,
  /** Lifetime in ticks before a bubble pops on its own. */
  dnaLifetime: 150,
  researchLifetime: 120,
  /** DNA bubble when the infection reaches a new building (chance, amount). */
  newBuildingChance: 0.2,
  newBuildingDna: 2,
  /** DNA bubble when a barricade falls. */
  barricadeDna: 5,
  /** DNA bubble when a district gets worse (in addition to the passive bonus). */
  districtDna: { suspected: 2, active: 3, collapsing: 5, dominated: 8, stable: 0 },
  /** Research bubbles on working hospitals: average ticks between spawns. */
  researchEvery: 150,
  /** Cure points removed when a research bubble is popped (sabotage). */
  sabotageCure: 1.5,
} as const;

export const RALLY_CONFIG = {
  /** Zombies within this radius (tiles) of the target answer the call. */
  radius: 16,
  /** Minutes the horde stays focused on the target. */
  duration: 150,
  /** Barricade damage multiplier while rallied. */
  barricadeMul: 2,
} as const;

export const NIGHT_CONFIG = {
  /** Night window (minute of day): from `start` to `end` (wraps midnight). */
  start: 19 * 60 + 30,
  end: 5 * 60,
  zombieSpeedMul: 1.25,
  zombieSenseAdd: 2,
  /** Daylight slows the horde a little. */
  daySpeedMul: 0.9,
} as const;

export function isNight(minuteOfDay: number): boolean {
  return minuteOfDay >= NIGHT_CONFIG.start || minuteOfDay < NIGHT_CONFIG.end;
}
