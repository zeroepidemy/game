/**
 * Infection class definitions. NECROSE is the only playable class in the MVP;
 * FUNGUS, PARASITE, MUTATION and SHADOW will add new defs (and, if needed,
 * behaviour hooks) without touching the simulation core.
 * All values are fictional game parameters.
 */
export type InfectionClassId = 'necrose';

export interface InfectionTraits {
  /** Indoor transmission rate per minute, scaled by the contagious share of occupants. */
  indoorRate: number;
  /** Outdoor transmission chance per tick per nearby contagious person. */
  outdoorRate: number;
  /** Minutes: Exposed -> Infected (contagious). */
  incubation: number;
  /** Minutes: Infected -> Symptomatic. */
  symptomOnset: number;
  /** Minutes: Symptomatic -> Dead. */
  deathTime: number;
  /** Minutes: Dead -> Reanimated. */
  reanimationTime: number;
  /** Chance a dead body reanimates. */
  reanimationChance: number;
  /** Chance per tick a zombie in contact bites successfully. */
  biteChance: number;
  /** Zombie speed in tiles per tick. */
  zombieSpeed: number;
  /** Radius (tiles) in which zombies notice humans outdoors. */
  zombieSense: number;
  /** Zombie hit points (police/military damage). */
  zombieHp: number;
  /** Barricade damage per zombie per tick. */
  barricadeDamage: number;
  /** 0..1: reduces hospital cure chance and cure research speed. */
  treatmentResistance: number;
  /** 0..1: reduces how quickly humans notice the outbreak. */
  stealth: number;
  /** Multiplier on how fast zombies coordinate towards crowded buildings (0 = wander). */
  hordeIntelligence: number;
}

export interface InfectionClassDef {
  id: InfectionClassId;
  name: string;
  tagline: string;
  traits: InfectionTraits;
}
