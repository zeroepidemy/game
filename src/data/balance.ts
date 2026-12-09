/**
 * Strategy-layer balance: resources, human resistance, territory, outcome.
 * All times in game minutes (1 tick = 1 minute).
 */
export const RESOURCE_CONFIG = {
  startingDna: 8,
  /** DNA per newly infected person. */
  dnaPerInfection: 0.012,
  /** DNA per newly reanimated zombie. */
  dnaPerZombie: 0.02,
  /** DNA bonus when a district reaches a state. */
  dnaDistrictBonus: { suspected: 1, active: 2, collapsing: 3, dominated: 5, stable: 0 },
  /** Biomass per zombie per minute. */
  biomassPerZombie: 0.0004,
  /** Biomass per unburied body per minute. */
  biomassPerBody: 0.00005,
} as const;

export const CONSCIOUSNESS_CONFIG = {
  /** Points from zombie count: k * log2(1 + zombies / 10). */
  zombieLogFactor: 9,
  perDominatedDistrict: 12,
  max: 100,
} as const;

export type AlertStage = 0 | 1 | 2 | 3 | 4;

export const RESISTANCE_CONFIG = {
  /** Alert gain per minute per visible symptomatic / zombie / new death. */
  alertPerSymptomatic: 0.0008,
  alertPerZombie: 0.0025,
  alertPerDeath: 0.012,
  alertOnFirstZombie: 8,
  /** Thresholds for stages 1..4. */
  stageThresholds: [10, 28, 42, 65] as const,
  stageNames: ['Normalidade', 'Alerta sanitário', 'Quarentena', 'Força policial', 'Intervenção militar'] as const,

  /** Hospital beds per footprint tile per floor. */
  bedsPerTileFloor: 1.2,
  /** Chance per minute an isolated patient is cured (before trait resistance). */
  cureChancePerMinute: 0.0018,
  /** Cure research % per minute per working hospital (before trait resistance). */
  researchPerHospitalMinute: 0.0075,

  /** Barricade hit points for shelters when quarantine starts. */
  shelterBarricade: 60,
  shelterBarricadePerFloor: 12,
  /** Healthy humans evacuate when their district's control exceeds this. */
  evacuateAtControl: 0.25,

  police: { count: 6, hp: 5, speed: 0.3, range: 2.5, damage: 1, cooldown: 15, respawnMinutes: 150 },
  military: { count: 8, hp: 10, speed: 0.26, range: 3.5, damage: 1.5, cooldown: 10, respawnMinutes: 180 },
  /** Chance per tick a zombie in contact bites a unit. */
  unitBiteChance: 0.35,
  /** Damage per minute that units deal to zombies inside a building they are clearing. */
  clearBuildingRate: 0.08,
} as const;

export const TERRITORY_CONFIG = {
  /** Weight of an alive human vs a zombie when computing control. */
  humanWeight: 0.15,
  unitWeight: 6,
  activeAtInfection: 0.05,
  collapsingAtControl: 0.5,
  dominatedAtControl: 0.9,
  /** Max share of residents still alive in a district for it to count as dominated. */
  dominatedMaxHumanShare: 0.03,
  /** Dominated districts are lost when control drops below this (hysteresis). */
  loseDominationBelow: 0.6,
} as const;

export const OUTCOME_CONFIG = {
  /**
   * Victory: no human community left (no building sheltering this many
   * humans) AND either every district dominated or the surviving civilians
   * at or below maxSurvivorShare of the population.
   */
  communityMinHumans: 5,
  maxSurvivorShare: 0.03,
  /** If true, every district must be dominated (survivor share is not enough). */
  requireAllDistricts: false,
  /** Defeat when cure research reaches 100%. */
  cureDefeat: true,
  /** Defeat when no carriers or zombies remain after the outbreak started. */
  eradicationDefeat: true,
} as const;
