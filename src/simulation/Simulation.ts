import { City } from '@/world/City';
import type { CityDef } from '@/world/types';
import { POPULATION_CONFIG } from '@/data/population';
import { NECROSE } from '@/data/infections/necrose';
import type { InfectionClassDef } from '@/data/infections/types';
import { EventBus } from '@/core/EventBus';
import { Random } from '@/utils/Random';
import { Health, isHuman } from './HealthState';
import { NONE, OUTSIDE, Population, createPopulation, updateRoutine } from './Population';
import { InfectionSystem } from './Infection';
import { SpatialGrid } from './SpatialGrid';
import { updateZombies } from './ZombieSimulation';
import type { SimEvents } from './events';
import { HumanResistance } from './HumanResistance';
import { TerritorySystem } from '@/systems/TerritorySystem';
import { ResourceSystem } from '@/systems/ResourceSystem';
import { EvolutionSystem } from '@/systems/EvolutionSystem';
import { AbilitySystem } from '@/systems/AbilitySystem';
import { evaluateOutcome, type Outcome } from '@/systems/OutcomeSystem';
import { BubbleSystem } from '@/systems/BubbleSystem';
import { ObjectiveSystem } from '@/systems/ObjectiveSystem';
import { NECROSE_ABILITIES, NECROSE_EVOLUTIONS } from '@/data/evolutions/necrose';
import type { AbilityId } from '@/data/evolutions/types';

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

export interface SimulationOptions {
  populationCount?: number;
  infection?: InfectionClassDef;
}

/**
 * Headless simulation root. Owns the city, population, infection and RNG and
 * advances them by fixed ticks. No rendering, no DOM: runs identically in tests.
 */
export class Simulation {
  readonly city: City;
  readonly pop: Population;
  readonly rng: Random;
  readonly bus = new EventBus<SimEvents>();
  readonly infection: InfectionSystem;
  readonly resistance: HumanResistance;
  readonly territory: TerritorySystem;
  readonly resources: ResourceSystem;
  readonly evolutions: EvolutionSystem;
  readonly abilities: AbilitySystem;
  readonly bubbles: BubbleSystem;
  readonly objectives = new ObjectiveSystem();
  /** Outdoor living humans (rebuilt each tick). */
  readonly humanGrid: SpatialGrid;
  /** Outdoor zombies (rebuilt each tick). */
  readonly zombieGrid: SpatialGrid;
  tick = 0;
  /** Set once the game is decided; the simulation keeps running for visuals. */
  outcome: Outcome | null = null;

  // Per-building aggregates, rebuilt each tick.
  readonly occupancy: Int32Array;
  readonly occStart: Int32Array;
  readonly occList: Int32Array;
  readonly bHumans: Int32Array;
  readonly bZombies: Int32Array;
  readonly bContagious: Int32Array;
  readonly bSymptomatic: Int32Array;
  /** Barricade hit points per building (0 = none). */
  readonly barricade: Float32Array;

  readonly districtStats: DistrictStats[];
  private readonly buildingDistrict: Uint8Array;

  constructor(cityDef: CityDef, seed: string, options: SimulationOptions = {}) {
    this.city = new City(cityDef);
    this.rng = new Random(seed);
    this.pop = createPopulation(this.city, this.rng, options.populationCount ?? POPULATION_CONFIG.count);
    this.infection = new InfectionSystem(options.infection ?? NECROSE);
    this.humanGrid = new SpatialGrid(this.city.width, this.city.height, this.pop.count);
    this.zombieGrid = new SpatialGrid(this.city.width, this.city.height, this.pop.count);
    const nb = this.city.buildings.length;
    this.occupancy = new Int32Array(nb);
    this.occStart = new Int32Array(nb + 1);
    this.occList = new Int32Array(this.pop.count);
    this.bHumans = new Int32Array(nb);
    this.bZombies = new Int32Array(nb);
    this.bContagious = new Int32Array(nb);
    this.bSymptomatic = new Int32Array(nb);
    this.barricade = new Float32Array(nb);
    this.districtStats = this.city.districts.map(() => emptyStats());
    this.buildingDistrict = Uint8Array.from(this.city.buildings.map((b) => b.district));
    for (let i = 0; i < this.pop.count; i++) this.districtStats[this.city.buildings[this.pop.home[i]].district].residents++;
    this.resistance = new HumanResistance(this);
    this.territory = new TerritorySystem(this.city.districts.length);
    this.resources = new ResourceSystem();
    this.evolutions = new EvolutionSystem(NECROSE_EVOLUTIONS, this.infection);
    this.abilities = new AbilitySystem(NECROSE_ABILITIES);
    this.bubbles = new BubbleSystem(nb);
    this.bus.on('territory:changed', ({ district, to, firstTime }) => {
      // Rewards only the first time a district reaches a level (no farming from flapping states).
      if (!firstTime) return;
      this.resources.onDistrictState(to, true);
      this.bubbles.onDistrictWorse(this, district, to);
    });
    this.bus.on('building:barricadeBroken', ({ building }) => {
      this.objectives.stats.barricadesBroken++;
      this.bubbles.onBarricadeBroken(this, building);
    });
    this.bus.on('ability:used', ({ ability }) => {
      if (ability === 'rally') this.objectives.stats.rallies++;
    });
    this.bus.on('infection:firstZombie', () => this.resistance.raiseAlert(this, 8));
    this.computeAggregates();
  }

  /** Buy an evolution with DNA. Returns false (and changes nothing) if not allowed. */
  buyEvolution(id: string): boolean {
    const r = this.resources.r;
    const check = this.evolutions.check(id, r.dna, r.consciousness);
    if (!check.ok) return false;
    this.resources.spendDna(this.evolutions.cost(id));
    const hpDelta = this.evolutions.acquire(id);
    if (hpDelta > 0) {
      for (let i = 0; i < this.pop.count; i++) if (this.pop.health[i] === Health.Reanimated) this.pop.hp[i] += hpDelta;
    }
    this.emit('evolution:acquired', { id });
    return true;
  }

  useAbility(id: AbilityId, target = -1): boolean {
    return this.abilities.use(this, id, target);
  }

  /** Player tapped a bubble. */
  collectBubble(id: number): boolean {
    return this.bubbles.collect(this, id) !== null;
  }

  emit<K extends keyof SimEvents>(type: K, payload: SimEvents[K]): void {
    this.bus.emit(type, payload);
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

  /** Start the outbreak at a building (patient zero). */
  seedInfection(buildingId: number, count = 3): number {
    const n = this.infection.seed(this, buildingId, count);
    this.computeAggregates();
    if (n > 0) this.emit('infection:seeded', { building: buildingId, count: n });
    return n;
  }

  /**
   * One fixed simulation tick. Order:
   * lifecycle -> human movement -> zombie movement -> aggregates/grids ->
   * panic -> transmission. Movement decisions read the previous tick's
   * aggregates (one-tick latency), so aggregates are rebuilt once per tick.
   */
  step(): void {
    this.tick++;
    const pop = this.pop;
    const started = this.infection.started;
    if (started) this.infection.updateLifecycle(this);

    updateRoutine(
      pop,
      this.city,
      this.day,
      this.minuteOfDay,
      this.tick,
      (i) => this.humanOverride(i),
      (i) => (pop.panic[i] > 0.3 ? POPULATION_CONFIG.panicSpeed : POPULATION_CONFIG.walkSpeed),
    );
    if (started) updateZombies(this);

    this.computeAggregates();
    if (started) {
      this.rebuildGrids();
      this.updatePanic();
      this.infection.transmitIndoor(this);
      this.infection.transmitOutdoor(this);
      this.resistance.update(this);
      this.abilities.update(this);
      if (this.tick % 10 === 0) this.territory.update(this);
      this.resources.update(this);
      this.bubbles.update(this);
      this.objectives.update(this);
      if (!this.outcome && this.tick % 10 === 0) {
        this.outcome = evaluateOutcome(this);
        if (this.outcome) this.emit('game:over', { victory: this.outcome.victory, reason: this.outcome.reason });
      }
      const z = this.totalZombies();
      if (z > this.infection.totals.peakZombies) this.infection.totals.peakZombies = z;
    }
  }

  /**
   * Crisis behaviour that overrides the daily routine for humans.
   * Returns a building id, or NONE to follow the routine.
   */
  humanOverride(i: number): number {
    const pop = this.pop;
    const crisis = this.resistance.override(this, i);
    if (pop.panic[i] > 0.3) return crisis !== NONE && this.bZombies[crisis] === 0 ? crisis : this.safePlace(i);
    if (crisis !== NONE) return crisis;
    if (pop.health[i] === Health.Symptomatic) return pop.home[i];
    return NONE;
  }

  /** Home if it has no zombies, otherwise the nearest zombie-free building. */
  safePlace(i: number): number {
    const home = this.pop.home[i];
    if (this.bZombies[home] === 0) return home;
    const idx = this.city.idx(Math.floor(this.pop.x[i]), Math.floor(this.pop.y[i]));
    let best = home;
    let bestD = Infinity;
    for (const b of this.city.buildings) {
      if (this.bZombies[b.id] > 0) continue;
      const d = b.flow[idx];
      if (d < bestD) {
        bestD = d;
        best = b.id;
      }
    }
    return best;
  }

  rebuildGrids(): void {
    const pop = this.pop;
    this.humanGrid.build(pop.count, (i) => pop.location[i] === OUTSIDE && isHuman(pop.health[i]), pop.x, pop.y);
    this.zombieGrid.build(pop.count, (i) => pop.location[i] === OUTSIDE && pop.health[i] === Health.Reanimated, pop.x, pop.y);
  }

  /** Humans near zombies panic; humans in buildings with zombies try to flee. */
  private updatePanic(): void {
    const pop = this.pop;
    const grid = this.zombieGrid;
    const anyOutdoorZombies = grid.size > 0;
    for (let i = 0; i < pop.count; i++) {
      const h = pop.health[i];
      if (h !== Health.Healthy && h !== Health.Exposed && h !== Health.Infected) continue;
      if (pop.panic[i] > 0) pop.panic[i] = Math.max(0, pop.panic[i] - 0.01);
      const loc = pop.location[i];
      if (loc !== OUTSIDE) {
        if (this.bZombies[loc] > 0 && this.rng.next() < 0.08) {
          pop.panic[i] = 1;
          pop.exitBuilding(i, this.city.buildings[loc]);
        }
        continue;
      }
      if (pop.panic[i] >= 0.9 || !anyOutdoorZombies) continue;
      const xi = pop.x[i];
      const yi = pop.y[i];
      if ((this.tick + i) % 2 === 0 && grid.anyWithin(xi, yi, 3, pop.x, pop.y)) pop.panic[i] = 1;
    }
  }

  districtOfAgent(i: number): number {
    const loc = this.pop.location[i];
    return loc === OUTSIDE ? this.city.districtOf(this.pop.x[i], this.pop.y[i]) : this.city.buildings[loc].district;
  }

  /** Rebuild occupant lists, per-building and per-district counters. */
  computeAggregates(): void {
    const pop = this.pop;
    const nb = this.city.buildings.length;
    this.occupancy.fill(0);
    this.bHumans.fill(0);
    this.bZombies.fill(0);
    this.bContagious.fill(0);
    this.bSymptomatic.fill(0);
    for (const s of this.districtStats) s.humans = s.healthy = s.carriers = s.zombies = s.dead = 0;

    for (let i = 0; i < pop.count; i++) {
      const loc = pop.location[i];
      const h = pop.health[i];
      if (loc !== OUTSIDE) {
        this.occupancy[loc]++;
        if (h === Health.Reanimated) this.bZombies[loc]++;
        else if (h !== Health.Dead && h !== Health.Destroyed) {
          this.bHumans[loc]++;
          if (h === Health.Infected || h === Health.Symptomatic) this.bContagious[loc]++;
          if (h === Health.Symptomatic) this.bSymptomatic[loc]++;
        }
      }
      const s = this.districtStats[loc !== OUTSIDE ? this.buildingDistrict[loc] : this.city.districtAt[(pop.y[i] | 0) * this.city.width + (pop.x[i] | 0)]];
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
    // Occupant lists (CSR) via counting sort.
    this.occStart[0] = 0;
    for (let b = 0; b < nb; b++) this.occStart[b + 1] = this.occStart[b] + this.occupancy[b];
    const cursor = this.occStart.slice(0, nb);
    for (let i = 0; i < pop.count; i++) {
      const loc = pop.location[i];
      if (loc !== OUTSIDE) this.occList[cursor[loc]++] = i;
    }
  }

  countOutside(): number {
    let n = 0;
    for (let i = 0; i < this.pop.count; i++) if (this.pop.location[i] === OUTSIDE) n++;
    return n;
  }

  totalZombies(): number {
    return this.districtStats.reduce((a, s) => a + s.zombies, 0);
  }

  totalHumans(): number {
    return this.districtStats.reduce((a, s) => a + s.humans, 0);
  }

  totalCarriers(): number {
    return this.districtStats.reduce((a, s) => a + s.carriers, 0);
  }

  totalDead(): number {
    return this.districtStats.reduce((a, s) => a + s.dead, 0);
  }
}
