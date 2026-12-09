import type { InfectionClassDef } from './types';

export const NECROSE: InfectionClassDef = {
  id: 'necrose',
  name: 'NECROSE',
  tagline: 'Infecção zumbi: os mortos se levantam e espalham a mordida.',
  traits: {
    indoorRate: 0.0011,
    outdoorRate: 0.0003,
    incubation: 240,
    symptomOnset: 420,
    deathTime: 540,
    reanimationTime: 40,
    reanimationChance: 0.8,
    biteChance: 0.3,
    zombieSpeed: 0.16,
    zombieSense: 4,
    zombieHp: 3,
    barricadeDamage: 1,
    treatmentResistance: 0,
    stealth: 0,
    hordeIntelligence: 0.5,
  },
};

export const INFECTION_CLASSES = { necrose: NECROSE } as const;
