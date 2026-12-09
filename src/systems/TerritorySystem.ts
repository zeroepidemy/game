import { TERRITORY_CONFIG as CFG } from '@/data/balance';
import type { Simulation } from '@/simulation/Simulation';

export type DistrictState = 'stable' | 'suspected' | 'active' | 'collapsing' | 'dominated';

export const DISTRICT_STATE_LABEL: Record<DistrictState, string> = {
  stable: 'Estável',
  suspected: 'Surto suspeito',
  active: 'Surto ativo',
  collapsing: 'Em colapso',
  dominated: 'Dominado',
};

export const ORDER: DistrictState[] = ['stable', 'suspected', 'active', 'collapsing', 'dominated'];

/**
 * Per-district infection share, zombie control and condition.
 * Control = zombies / (zombies + humans * w + units * w).
 */
export class TerritorySystem {
  states: DistrictState[];
  /** Worst state ever reached per district (ORDER index): rewards are paid once per level. */
  peak: number[];
  control: number[];
  infection: number[];

  constructor(districtCount: number) {
    this.states = Array.from({ length: districtCount }, () => 'stable' as DistrictState);
    this.peak = Array.from({ length: districtCount }, () => 0);
    this.control = new Array(districtCount).fill(0);
    this.infection = new Array(districtCount).fill(0);
  }

  get dominatedCount(): number {
    return this.states.filter((s) => s === 'dominated').length;
  }

  /** Average control across districts (0..1): the "Domínio" indicator. */
  get domination(): number {
    let sum = 0;
    for (let d = 0; d < this.states.length; d++) sum += this.states[d] === 'dominated' ? 1 : Math.min(0.89, this.control[d]);
    return sum / this.states.length;
  }

  update(sim: Simulation): void {
    for (let d = 0; d < this.states.length; d++) {
      const s = sim.districtStats[d];
      const affected = s.carriers + s.zombies + s.dead;
      this.infection[d] = s.residents > 0 ? Math.min(1, affected / s.residents) : 0;
      const units = sim.resistance.unitPower(d, sim);
      const denom = s.zombies + s.humans * CFG.humanWeight + units * CFG.unitWeight;
      this.control[d] = denom > 0 ? s.zombies / denom : 0;

      const prev = this.states[d];
      let next: DistrictState;
      const fewHumans = s.humans <= Math.max(3, s.residents * CFG.dominatedMaxHumanShare);
      // Hysteresis: a dominated district stays dominated while humans are scarce
      // or zombies keep enough control.
      if (prev === 'dominated' && (fewHumans || this.control[d] >= CFG.loseDominationBelow)) next = 'dominated';
      else if (this.control[d] >= CFG.dominatedAtControl && fewHumans && s.zombies > 0) next = 'dominated';
      else if (this.control[d] >= CFG.collapsingAtControl) next = 'collapsing';
      else if (this.infection[d] >= CFG.activeAtInfection || s.zombies > 0) next = 'active';
      else if (affected > 0) next = 'suspected';
      else next = 'stable';
      if (next !== prev) {
        this.states[d] = next;
        const level = ORDER.indexOf(next);
        const firstTime = level > this.peak[d];
        if (firstTime) this.peak[d] = level;
        sim.emit('territory:changed', { district: d, from: prev, to: next, worse: level > ORDER.indexOf(prev), firstTime });
      }
    }
  }
}
