import type { AbilityDef, AbilityId } from '@/data/evolutions/types';
import type { Simulation } from '@/simulation/Simulation';

export interface AbilityCheck {
  ok: boolean;
  reason?: string;
}

/** Active, biomass-powered abilities unlocked by evolutions. */
export class AbilitySystem {
  /** Tick until which each ability is on cooldown. */
  cooldownUntil: Partial<Record<AbilityId, number>> = {};
  /** Tick until which Fúria is active. */
  frenzyUntil = 0;

  constructor(readonly defs: Record<string, AbilityDef>) {}

  check(sim: Simulation, id: AbilityId): AbilityCheck {
    const def = this.defs[id];
    if (!def) return { ok: false, reason: 'Habilidade desconhecida' };
    if (!sim.evolutions.unlockedAbilities().includes(id)) return { ok: false, reason: 'Bloqueada' };
    const cd = (this.cooldownUntil[id] ?? 0) - sim.tick;
    if (cd > 0) return { ok: false, reason: `Recarga ${Math.ceil(cd / 60)}h` };
    if (sim.resources.r.biomass < def.biomassCost) return { ok: false, reason: `${def.biomassCost} biomassa` };
    if (!sim.infection.started) return { ok: false, reason: 'Inicie a infecção' };
    return { ok: true };
  }

  /** Activate; `target` is a building id for targeted abilities. */
  use(sim: Simulation, id: AbilityId, target = -1): boolean {
    const def = this.defs[id];
    if (!def || !this.check(sim, id).ok) return false;
    if (def.targeted && target < 0) return false;
    if (id === 'newFocus') {
      const n = sim.infection.seed(sim, target, 4);
      if (n === 0) return false;
    }
    sim.resources.spendBiomass(def.biomassCost);
    this.cooldownUntil[id] = sim.tick + def.cooldown;
    if (id === 'frenzy') this.frenzyUntil = sim.tick + (def.duration ?? 60);
    sim.emit('ability:used', { ability: id, target });
    return true;
  }

  update(sim: Simulation): void {
    const active = sim.tick < this.frenzyUntil;
    sim.infection.speedBoost = active ? 1.6 : 1;
    sim.infection.biteBonus = active ? 0.2 : 0;
  }

  get frenzyActive(): boolean {
    return this.frenzyUntil > 0;
  }
}
