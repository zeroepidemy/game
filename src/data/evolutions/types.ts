import type { InfectionTraits } from '@/data/infections/types';

export type EvolutionCategory = 'expansion' | 'mutation' | 'resistance' | 'lethality' | 'specialization' | 'abilities';

export const CATEGORY_LABEL: Record<EvolutionCategory, string> = {
  expansion: 'Expansão',
  mutation: 'Mutação',
  resistance: 'Resistência',
  lethality: 'Letalidade',
  specialization: 'Especialização',
  abilities: 'Habilidades',
};

export type AbilityId = 'frenzy' | 'newFocus' | 'rally';

/** Trait modifier: multiply and/or add. Applied in purchase order. */
export interface TraitModifier {
  trait: keyof InfectionTraits;
  mul?: number;
  add?: number;
  max?: number;
}

export interface EvolutionDef {
  id: string;
  name: string;
  category: EvolutionCategory;
  description: string;
  cost: number;
  /** Required consciousness level (tiers). */
  consciousness: number;
  requires: string[];
  modifiers: TraitModifier[];
  unlocksAbility?: AbilityId;
  /** Mutually exclusive evolutions: owning any of these blocks this one (and vice versa). */
  excludes?: string[];
  /** Extra cure research speed while owned (aggressive mutations draw scientists' attention). */
  cureBoost?: number;
}

export interface AbilityDef {
  id: AbilityId;
  name: string;
  description: string;
  biomassCost: number;
  /** Duration in minutes (timed abilities). */
  duration?: number;
  /** Needs a building target chosen by tapping. */
  targeted?: boolean;
  cooldown: number;
  /** Available from the start (no evolution needed). */
  innate?: boolean;
}
