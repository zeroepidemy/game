import type { InfectionClassDef, InfectionTraits } from '@/data/infections/types';
import { POPULATION_CONFIG } from '@/data/population';
import { hash01 } from '@/utils/Random';
import { Health } from './HealthState';
import { NONE, OUTSIDE } from './Population';
import type { Simulation } from './Simulation';

const EVALUATED = -2;
const INDOOR_BITE_FACTOR = 0.35;
/** Chance per tick, per zombie, scaled by humans/zombies ratio, that civilians land a hit. */
const CIVILIAN_DEFENSE = 0.003;

/** Running totals for HUD, events and the final report. */
export interface InfectionTotals {
  infectedEver: number;
  zombiesEver: number;
  deaths: number;
  bites: number;
  firstSymptomaticTick: number;
  firstZombieTick: number;
  peakZombies: number;
  zombiesDestroyed: number;
}

/**
 * NECROSE infection lifecycle and transmission.
 * Healthy -> Exposed -> Infected -> Symptomatic -> Dead -> Reanimated.
 * Bites skip straight to Infected. Isolated carriers progress like
 * symptomatic ones but cannot spread while alive.
 */
export class InfectionSystem {
  readonly classDef: InfectionClassDef;
  /** Live traits (base + evolutions). */
  traits: InfectionTraits;
  readonly totals: InfectionTotals = {
    infectedEver: 0,
    zombiesEver: 0,
    deaths: 0,
    bites: 0,
    firstSymptomaticTick: -1,
    firstZombieTick: -1,
    peakZombies: 0,
    zombiesDestroyed: 0,
  };
  started = false;
  /** Temporary multiplier on zombie speed (abilities). */
  speedBoost = 1;
  /** Temporary bonus on bite chance (abilities). */
  biteBonus = 0;
  /** Extra zombie sense radius (night). */
  senseBonus = 0;
  /** Human countermeasures (masks/vaccines) scale contagion. */
  transmissionMul = 1;

  constructor(classDef: InfectionClassDef) {
    this.classDef = classDef;
    this.traits = { ...classDef.traits };
  }

  /** Start the outbreak in a building: up to n occupants (or residents) become Infected. */
  seed(sim: Simulation, buildingId: number, n: number): number {
    const pop = sim.pop;
    const candidates: number[] = [];
    for (let i = 0; i < pop.count; i++) {
      if (pop.health[i] !== Health.Healthy) continue;
      if (pop.location[i] === buildingId) candidates.push(i);
    }
    if (candidates.length < n) {
      for (let i = 0; i < pop.count && candidates.length < n * 4; i++) {
        if (pop.health[i] === Health.Healthy && (pop.home[i] === buildingId || pop.work[i] === buildingId) && !candidates.includes(i)) {
          candidates.push(i);
        }
      }
    }
    let infected = 0;
    while (infected < n && candidates.length > 0) {
      const k = Math.floor(sim.rng.next() * candidates.length);
      const i = candidates.splice(k, 1)[0];
      this.infect(sim, i);
      infected++;
    }
    this.started = this.started || infected > 0;
    return infected;
  }

  infect(sim: Simulation, i: number): void {
    const h = sim.pop.health[i];
    if (h !== Health.Healthy && h !== Health.Exposed) return;
    sim.pop.health[i] = Health.Infected;
    sim.pop.timer[i] = 0;
    if (h === Health.Healthy) this.totals.infectedEver++;
  }

  expose(sim: Simulation, i: number): void {
    if (sim.pop.health[i] !== Health.Healthy) return;
    sim.pop.health[i] = Health.Exposed;
    sim.pop.timer[i] = 0;
    this.totals.infectedEver++;
  }

  /** Advance timers and state transitions. */
  updateLifecycle(sim: Simulation): void {
    const pop = sim.pop;
    const t = this.traits;
    const dt = POPULATION_CONFIG.minutesPerTick;
    for (let i = 0; i < pop.count; i++) {
      const h = pop.health[i];
      if (h === Health.Healthy || h === Health.Reanimated || h === Health.Destroyed) continue;
      pop.timer[i] += dt;
      const jitter = 0.75 + 0.5 * hash01(i, h);
      switch (h) {
        case Health.Exposed:
          if (pop.timer[i] >= t.incubation * jitter) this.setState(sim, i, Health.Infected);
          break;
        case Health.Infected:
          if (pop.timer[i] >= t.symptomOnset * jitter) {
            this.setState(sim, i, Health.Symptomatic);
            if (this.totals.firstSymptomaticTick < 0) {
              this.totals.firstSymptomaticTick = sim.tick;
              sim.emit('infection:firstSymptoms', { agent: i });
            }
          }
          break;
        case Health.Symptomatic:
        case Health.Isolated:
          // Isolated patients keep their elapsed time; deathTime counts from symptoms.
          if (pop.timer[i] >= t.deathTime * jitter) {
            this.setState(sim, i, Health.Dead);
            this.totals.deaths++;
          }
          break;
        case Health.Dead:
          // Each body gets exactly one reanimation roll (target = EVALUATED marks it).
          if (pop.target[i] !== EVALUATED && pop.timer[i] >= t.reanimationTime * jitter) {
            pop.target[i] = EVALUATED;
            if (hash01(i, 4242) < t.reanimationChance) this.reanimate(sim, i);
          }
          break;
      }
    }
  }

  private setState(sim: Simulation, i: number, h: number): void {
    const pop = sim.pop;
    pop.timer[i] = 0;
    pop.health[i] = h;
    if (h === Health.Dead) {
      pop.next[i] = NONE;
      pop.dest[i] = NONE;
      pop.target[i] = NONE;
    }
  }

  reanimate(sim: Simulation, i: number): void {
    const pop = sim.pop;
    pop.health[i] = Health.Reanimated;
    pop.timer[i] = 0;
    pop.hp[i] = this.traits.zombieHp;
    pop.target[i] = NONE;
    pop.dest[i] = NONE;
    pop.next[i] = NONE;
    this.totals.zombiesEver++;
    if (this.totals.firstZombieTick < 0) {
      this.totals.firstZombieTick = sim.tick;
      sim.emit('infection:firstZombie', { agent: i });
    }
  }

  /** Indoor spread and bites, using the per-building occupant lists. */
  transmitIndoor(sim: Simulation): void {
    const pop = sim.pop;
    const rng = sim.rng;
    const t = this.traits;
    const { occStart, occList, bHumans, bZombies, bContagious } = sim;
    for (let b = 0; b < sim.city.buildings.length; b++) {
      const humans = bHumans[b];
      if (humans === 0) continue;
      const start = occStart[b];
      const end = occStart[b + 1];
      const contagious = bContagious[b];
      if (contagious > 0) {
        const p = Math.min(0.5, t.indoorRate * this.transmissionMul * POPULATION_CONFIG.minutesPerTick * (contagious / humans));
        for (let k = start; k < end; k++) {
          const i = occList[k];
          if (pop.health[i] === Health.Healthy && rng.next() < p) this.expose(sim, i);
        }
      }
      const zombies = bZombies[b];
      if (zombies > 0) {
        for (let z = 0; z < zombies; z++) {
          // Indoors a zombie must first find someone: lower contact rate than in the street.
          if (rng.next() >= (t.biteChance + this.biteBonus) * INDOOR_BITE_FACTOR) continue;
          // Pick a random occupant; retry a few times to find a biteable human.
          for (let attempt = 0; attempt < 4; attempt++) {
            const i = occList[start + Math.floor(rng.next() * (end - start))];
            const h = pop.health[i];
            if (h === Health.Healthy || h === Health.Exposed) {
              this.infect(sim, i);
              this.totals.bites++;
              break;
            }
          }
        }
        this.civilianDefense(sim, b, humans, zombies);
      }
    }
  }

  /** Crowds inside a building can overpower lone zombies. */
  private civilianDefense(sim: Simulation, b: number, humans: number, zombies: number): void {
    const p = CIVILIAN_DEFENSE * Math.min(10, humans / zombies) * (1 - this.traits.treatmentResistance * 0.5);
    const pop = sim.pop;
    for (let k = sim.occStart[b]; k < sim.occStart[b + 1]; k++) {
      const i = sim.occList[k];
      if (pop.health[i] !== Health.Reanimated || sim.rng.next() >= p) continue;
      this.damageZombie(sim, i, 1);
    }
  }

  /** Apply damage; at 0 hp the zombie is neutralized permanently. */
  damageZombie(sim: Simulation, i: number, amount: number): boolean {
    const pop = sim.pop;
    pop.hp[i] -= amount;
    if (pop.hp[i] > 0) return false;
    pop.health[i] = Health.Destroyed;
    pop.target[i] = NONE;
    pop.dest[i] = NONE;
    this.totals.zombiesDestroyed++;
    return true;
  }

  /** Outdoor bites (zombie contact) and close-contact spread between pedestrians. */
  transmitOutdoor(sim: Simulation): void {
    const pop = sim.pop;
    const rng = sim.rng;
    const t = this.traits;
    const grid = sim.humanGrid;
    const healthy = (j: number): boolean => pop.health[j] === Health.Healthy;
    const biteable = (j: number): boolean => pop.health[j] === Health.Healthy || pop.health[j] === Health.Exposed;
    for (let i = 0; i < pop.count; i++) {
      if (pop.location[i] !== OUTSIDE) continue;
      const h = pop.health[i];
      if (h === Health.Reanimated) {
        if (rng.next() >= t.biteChance + this.biteBonus) continue;
        if (grid.size === 0) continue;
        const victim = grid.nearest(pop.x[i], pop.y[i], 0.8, pop.x, pop.y, -1, biteable);
        if (victim >= 0) {
          this.infect(sim, victim);
          this.totals.bites++;
          pop.panic[victim] = 1;
        }
      } else if (h === Health.Infected || h === Health.Symptomatic) {
        // At most one close contact per carrier per tick.
        if (rng.next() >= t.outdoorRate * this.transmissionMul * 4) continue;
        const j = grid.nearest(pop.x[i], pop.y[i], 0.6, pop.x, pop.y, i, healthy);
        if (j >= 0 && rng.next() < 0.25) this.expose(sim, j);
      }
    }
  }
}
