import type { AbilityId, EvolutionDef } from '@/data/evolutions/types';
import type { InfectionSystem } from '@/simulation/Infection';
import { EVOLUTION_ECONOMY } from '@/data/challenge';

export interface PurchaseCheck {
  ok: boolean;
  reason?: string;
}

/** Owned evolutions and trait recomputation (base traits + modifiers in order). */
export class EvolutionSystem {
  owned: string[] = [];

  constructor(
    readonly defs: EvolutionDef[],
    private readonly infection: InfectionSystem,
  ) {}

  get(id: string): EvolutionDef | undefined {
    return this.defs.find((d) => d.id === id);
  }

  has(id: string): boolean {
    return this.owned.includes(id);
  }

  /** Current DNA price: base cost grows with every evolution already owned. */
  cost(id: string): number {
    const def = this.get(id);
    if (!def) return Infinity;
    return Math.round(def.cost * (1 + EVOLUTION_ECONOMY.costScalingPerOwned * this.owned.length));
  }

  /** Owned evolution that blocks `id`, if any. */
  blockedBy(id: string): EvolutionDef | undefined {
    const def = this.get(id);
    if (!def) return undefined;
    for (const o of this.owned) {
      const od = this.get(o);
      if (def.excludes?.includes(o) || od?.excludes?.includes(id)) return od;
    }
    return undefined;
  }

  /** Sum of cure research boosts from owned evolutions (can be negative). */
  get cureBoost(): number {
    let sum = 0;
    for (const id of this.owned) sum += this.get(id)?.cureBoost ?? 0;
    return sum;
  }

  check(id: string, dna: number, consciousness: number): PurchaseCheck {
    const def = this.get(id);
    if (!def) return { ok: false, reason: 'Evolução desconhecida' };
    if (this.has(id)) return { ok: false, reason: 'Já adquirida' };
    const blocker = this.blockedBy(id);
    if (blocker) return { ok: false, reason: `Bloqueada por ${blocker.name}` };
    const missing = def.requires.filter((r) => !this.has(r));
    if (missing.length > 0) return { ok: false, reason: `Requer ${missing.map((m) => this.get(m)?.name ?? m).join(', ')}` };
    if (consciousness < def.consciousness) return { ok: false, reason: `Requer consciência ${def.consciousness}` };
    const cost = this.cost(id);
    if (dna < cost) return { ok: false, reason: `Faltam ${Math.ceil(cost - dna)} DNA` };
    return { ok: true };
  }

  /** Marks as owned and recomputes traits. Caller pays the DNA. Returns zombie HP delta. */
  acquire(id: string): number {
    if (this.has(id)) return 0;
    const hpBefore = this.infection.traits.zombieHp;
    this.owned.push(id);
    this.recompute();
    return this.infection.traits.zombieHp - hpBefore;
  }

  recompute(): void {
    const traits = { ...this.infection.classDef.traits };
    for (const id of this.owned) {
      const def = this.get(id);
      if (!def) continue;
      for (const m of def.modifiers) {
        let v = traits[m.trait];
        if (m.mul !== undefined) v *= m.mul;
        if (m.add !== undefined) v += m.add;
        if (m.max !== undefined) v = Math.min(m.max, v);
        traits[m.trait] = v;
      }
    }
    this.infection.traits = traits;
  }

  unlockedAbilities(): AbilityId[] {
    return this.owned.map((id) => this.get(id)?.unlocksAbility).filter((a): a is AbilityId => a !== undefined);
  }
}
