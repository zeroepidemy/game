import { CONSCIOUSNESS_CONFIG, RESOURCE_CONFIG } from '@/data/balance';
import { POPULATION_CONFIG } from '@/data/population';
import type { Simulation } from '@/simulation/Simulation';
import type { DistrictState } from './TerritorySystem';

export interface Resources {
  /** Spent on evolutions. */
  dna: number;
  /** Spent on active abilities. */
  biomass: number;
  /** Infection coordination level (0-100): unlocks evolution tiers. */
  consciousness: number;
  /** Territorial control (0-1): victory progress. */
  domination: number;
  dnaEarned: number;
}

/**
 * Resource economy. Every resource has a gameplay function:
 * DNA buys evolutions, biomass fuels abilities, consciousness gates tiers,
 * domination tracks victory progress.
 */
export class ResourceSystem {
  readonly r: Resources = {
    dna: RESOURCE_CONFIG.startingDna,
    biomass: 0,
    consciousness: 0,
    domination: 0,
    dnaEarned: 0,
  };
  private lastInfected = 0;
  private lastZombies = 0;

  update(sim: Simulation): void {
    const totals = sim.infection.totals;
    const newInf = totals.infectedEver - this.lastInfected;
    const newZ = totals.zombiesEver - this.lastZombies;
    this.lastInfected = totals.infectedEver;
    this.lastZombies = totals.zombiesEver;
    this.addDna(newInf * RESOURCE_CONFIG.dnaPerInfection + newZ * RESOURCE_CONFIG.dnaPerZombie);

    const zombies = sim.totalZombies();
    let bodies = 0;
    for (const s of sim.districtStats) bodies += s.dead;
    this.r.biomass += (zombies * RESOURCE_CONFIG.biomassPerZombie + bodies * RESOURCE_CONFIG.biomassPerBody) * POPULATION_CONFIG.minutesPerTick;

    const dominated = sim.territory.dominatedCount;
    this.r.consciousness = Math.min(
      CONSCIOUSNESS_CONFIG.max,
      CONSCIOUSNESS_CONFIG.zombieLogFactor * Math.log2(1 + zombies / 10) + dominated * CONSCIOUSNESS_CONFIG.perDominatedDistrict,
    );
    this.r.domination = sim.territory.domination;
  }

  addDna(amount: number): void {
    this.r.dna += amount;
    this.r.dnaEarned += amount;
  }

  onDistrictState(to: DistrictState, worse: boolean): void {
    if (worse) this.addDna(RESOURCE_CONFIG.dnaDistrictBonus[to]);
  }

  /** Re-align internal delta counters after loading a save. */
  syncCounters(sim: Simulation): void {
    this.lastInfected = sim.infection.totals.infectedEver;
    this.lastZombies = sim.infection.totals.zombiesEver;
  }

  spendDna(amount: number): boolean {
    if (this.r.dna + 1e-9 < amount) return false;
    this.r.dna -= amount;
    return true;
  }

  spendBiomass(amount: number): boolean {
    if (this.r.biomass + 1e-9 < amount) return false;
    this.r.biomass -= amount;
    return true;
  }
}
