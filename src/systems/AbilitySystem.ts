import type { AbilityDef, AbilityId } from '@/data/evolutions/types';
import type { Simulation } from '@/simulation/Simulation';
import { NIGHT_CONFIG, RALLY_CONFIG, isNight } from '@/data/challenge';
import { Health } from '@/simulation/HealthState';
import { OUTSIDE } from '@/simulation/Population';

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
  /** Horde command (Chamado): target building and end tick. */
  rallyTarget = -1;
  rallyUntil = 0;
  /** Zombies answering the current call (1 = rallied). Transient (not saved). */
  rallied: Uint8Array = new Uint8Array(0);

  constructor(readonly defs: Record<string, AbilityDef>) {}

  check(sim: Simulation, id: AbilityId): AbilityCheck {
    const def = this.defs[id];
    if (!def) return { ok: false, reason: 'Habilidade desconhecida' };
    if (!this.unlocked(sim).includes(id)) return { ok: false, reason: 'Bloqueada' };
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
    if (id === 'rally' && this.startRally(sim, target) === 0) return false;
    sim.resources.spendBiomass(def.biomassCost);
    this.cooldownUntil[id] = sim.tick + def.cooldown;
    if (id === 'frenzy') this.frenzyUntil = sim.tick + (def.duration ?? 60);
    sim.emit('ability:used', { ability: id, target });
    return true;
  }

  /** Innate abilities plus those unlocked by evolutions. */
  unlocked(sim: Simulation): AbilityId[] {
    const innate = Object.values(this.defs).filter((d) => d.innate).map((d) => d.id);
    return [...innate, ...sim.evolutions.unlockedAbilities()];
  }

  /** Send outdoor zombies near the target building to attack it. Returns how many answered. */
  private startRally(sim: Simulation, target: number): number {
    const b = sim.city.buildings[target];
    if (!b) return 0;
    const pop = sim.pop;
    if (this.rallied.length !== pop.count) this.rallied = new Uint8Array(pop.count);
    this.rallied.fill(0);
    const cx = b.doorX + 0.5;
    const cy = b.doorY + 0.5;
    const r2 = RALLY_CONFIG.radius * RALLY_CONFIG.radius;
    let n = 0;
    for (let i = 0; i < pop.count; i++) {
      if (pop.health[i] !== Health.Reanimated || pop.location[i] !== OUTSIDE) continue;
      const dx = pop.x[i] - cx;
      const dy = pop.y[i] - cy;
      if (dx * dx + dy * dy > r2) continue;
      this.rallied[i] = 1;
      pop.dest[i] = target;
      pop.target[i] = -1;
      pop.next[i] = -1;
      n++;
    }
    if (n === 0) return 0;
    this.rallyTarget = target;
    this.rallyUntil = sim.tick + RALLY_CONFIG.duration;
    return n;
  }

  /** True while zombie i follows the horde command. */
  isRallied(sim: Simulation, i: number): boolean {
    return this.rallyTarget >= 0 && sim.tick < this.rallyUntil && this.rallied[i] === 1;
  }

  update(sim: Simulation): void {
    const active = sim.tick < this.frenzyUntil;
    const night = isNight(sim.minuteOfDay);
    sim.infection.speedBoost = (active ? 1.6 : 1) * (night ? NIGHT_CONFIG.zombieSpeedMul : NIGHT_CONFIG.daySpeedMul);
    sim.infection.biteBonus = active ? 0.2 : 0;
    sim.infection.senseBonus = night ? NIGHT_CONFIG.zombieSenseAdd : 0;
    if (this.rallyTarget >= 0 && sim.tick >= this.rallyUntil) {
      this.rallyTarget = -1;
      this.rallied.fill(0);
    }
  }

  get frenzyActive(): boolean {
    return this.frenzyUntil > 0;
  }
}
