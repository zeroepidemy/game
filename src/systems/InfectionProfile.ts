import type { InfectionTraits } from '@/data/infections/types';

/** The four headline attributes shown to the player (0-100). */
export interface InfectionProfile {
  spread: number;
  severity: number;
  lethality: number;
  resistance: number;
}

const clamp100 = (v: number): number => Math.max(0, Math.min(100, Math.round(v)));

/** Derive headline attributes from live traits relative to the class base. */
export function infectionProfile(t: InfectionTraits, base: InfectionTraits): InfectionProfile {
  return {
    spread: clamp100(25 * (0.5 * (t.indoorRate / base.indoorRate) + 0.3 * (t.outdoorRate / base.outdoorRate) + 0.2 * (t.biteChance / base.biteChance))),
    severity: clamp100(25 * (0.6 * (base.symptomOnset / t.symptomOnset) + 0.4 * (base.incubation / t.incubation))),
    lethality: clamp100(
      25 * (0.5 * (base.deathTime / t.deathTime) + 0.5 * Math.sqrt(base.reanimationTime / t.reanimationTime) * (t.reanimationChance / base.reanimationChance)),
    ),
    resistance: clamp100(t.treatmentResistance * 90 + (t.zombieHp - base.zombieHp) * 5),
  };
}
