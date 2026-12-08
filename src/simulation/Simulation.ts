import { City } from '@/world/City';
import type { CityDef } from '@/world/types';
import { POPULATION_CONFIG } from '@/data/population';
import { Random } from '@/utils/Random';
import { Health } from './HealthState';
import { NONE, OUTSIDE, Population, createPopulation, updateRoutine } from './Population';

export interface DistrictStats {
  /** Alive humans currently in the district (any human state). */
  humans: number;
  healthy: number;
  /** Exposed + infected + symptomatic + isolated. */
  carriers: number;
  zombies: number;
  dead: number;
  /** Residents (home district), fixed at creation: denominator for percentages. */
  residents: number;
}

export function emptyStats(): DistrictStats {
  return { humans: 0, healthy: 0, carriers: 0, zombies: 0, dead: 0, residents: 0 };
}

/**
 * Headless simulation root. Owns the city, population and RNG and advances
 * them by fixed ticks. No rendering, no DOM: runs identically in tests.
 */
export class Simulation {
  readonly city: City;
  readonly pop: Population;
  readonly rng: Random;
  tick = 0;
  /** Citizens inside each building (computed every tick). */
  readonly occupancy: Int32Array;
  readonly districtStats: DistrictStats[];

  constructor(cityDef: CityDef, seed: string, populationCount: number = POPULATION_CONFIG.count) {
    this.city = new City(cityDef);
    this.rng = new Random(seed);
    this.pop = createPopulation(this.city, this.rng, populationCount);
    this.occupancy = new Int32Array(this.city.buildings.length);
    this.districtStats = this.city.districts.map(() => emptyStats());
    for (let i = 0; i < this.pop.count; i++) this.districtStats[this.city.buildings[this.pop.home[i]].district].residents++;
    this.computeStats();
  }

  /** Absolute game minutes since day 1, 00:00. */
  get totalMinutes(): number {
    return POPULATION_CONFIG.startMinute + this.tick * POPULATION_CONFIG.minutesPerTick;
  }

  get day(): number {
    return Math.floor(this.totalMinutes / 1440) + 1;
  }

  get minuteOfDay(): number {
    return this.totalMinutes % 1440;
  }

  step(): void {
    this.tick++;
    updateRoutine(this.pop, this.city, this.day, this.minuteOfDay, () => NONE, () => POPULATION_CONFIG.walkSpeed);
    this.computeStats();
  }

  districtOfAgent(i: number): number {
    const loc = this.pop.location[i];
    return loc === OUTSIDE ? this.city.districtOf(this.pop.x[i], this.pop.y[i]) : this.city.buildings[loc].district;
  }

  computeStats(): void {
    this.occupancy.fill(0);
    for (const s of this.districtStats) {
      s.humans = s.healthy = s.carriers = s.zombies = s.dead = 0;
    }
    const pop = this.pop;
    for (let i = 0; i < pop.count; i++) {
      const loc = pop.location[i];
      if (loc !== OUTSIDE) this.occupancy[loc]++;
      const s = this.districtStats[this.districtOfAgent(i)];
      const h = pop.health[i];
      switch (h) {
        case Health.Healthy:
          s.healthy++;
          s.humans++;
          break;
        case Health.Exposed:
        case Health.Infected:
        case Health.Symptomatic:
        case Health.Isolated:
          s.carriers++;
          s.humans++;
          break;
        case Health.Reanimated:
          s.zombies++;
          break;
        default:
          s.dead++;
      }
    }
  }

  countOutside(): number {
    let n = 0;
    for (let i = 0; i < this.pop.count; i++) if (this.pop.location[i] === OUTSIDE) n++;
    return n;
  }
}
