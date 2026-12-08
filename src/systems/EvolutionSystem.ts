import type { AbilityId, EvolutionDef } from '@/data/evolutions/types';
import type { InfectionSystem } from '@/simulation/Infection';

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

  check(id: string, dna: number, consciousness: number): PurchaseCheck {
    const def = this.get(id);
    if (!def) return { ok: false, reason: 'Evolução desconhecida' };
    if (this.has(id)) return { ok: false, reason: 'Já adquirida' };
    const missing = def.requires.filter((r) => !this.has(r));
    if (missing.length > 0) return { ok: false, reason: `Requer ${missing.map((m) => this.get(m)?.name ?? m).join(', ')}` };
    if (consciousness < def.consciousness) return { ok: false, reason: `Requer consciência ${def.consciousness}` };
    if (dna < def.cost) return { ok: false, reason: `Faltam ${Math.ceil(def.cost - dna)} DNA` };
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
