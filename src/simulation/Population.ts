import type { City, CityBuilding } from '@/world/City';
import { nextStep } from '@/world/Pathfinding';
import { POPULATION_CONFIG as CFG } from '@/data/population';
import { Random, hash01 } from '@/utils/Random';
import { Health, isMobile } from './HealthState';

export const OUTSIDE = -1;
export const NONE = -1;

/**
 * Structure-of-arrays storage for every simulated citizen.
 * Typed arrays keep thousands of agents cache-friendly and cheap to save.
 */
export class Population {
  readonly count: number;
  /** Health state (see HealthState.ts). */
  readonly health: Uint8Array;
  readonly home: Int16Array;
  readonly work: Int16Array;
  /** Building the citizen is inside, or OUTSIDE. */
  readonly location: Int16Array;
  /** Building the citizen is heading to (when outside), or NONE. */
  readonly dest: Int16Array;
  /** Continuous tile coordinates (valid when outside). */
  readonly x: Float32Array;
  readonly y: Float32Array;
  /** Next tile index while walking, or NONE. */
  readonly next: Int32Array;
  /** Minutes the citizen has spent in the current health state. */
  readonly timer: Float32Array;
  /** 0..1 panic level (fear of zombies). */
  readonly panic: Float32Array;
  /** Zombie hit points (only meaningful while Reanimated). */
  readonly hp: Float32Array;
  /** Generic per-agent target (zombie chase target, etc.). */
  readonly target: Int32Array;
  /** Minute-of-day offset for this citizen's schedule. */
  readonly scheduleOffset: Uint16Array;
  /** Preferred leisure building. */
  readonly leisure: Int16Array;

  constructor(count: number) {
    this.count = count;
    this.health = new Uint8Array(count);
    this.home = new Int16Array(count);
    this.work = new Int16Array(count).fill(NONE);
    this.location = new Int16Array(count);
    this.dest = new Int16Array(count).fill(NONE);
    this.x = new Float32Array(count);
    this.y = new Float32Array(count);
    this.next = new Int32Array(count).fill(NONE);
    this.timer = new Float32Array(count);
    this.panic = new Float32Array(count);
    this.hp = new Float32Array(count);
    this.target = new Int32Array(count).fill(NONE);
    this.scheduleOffset = new Uint16Array(count);
    this.leisure = new Int16Array(count).fill(NONE);
  }

  isOutside(i: number): boolean {
    return this.location[i] === OUTSIDE;
  }

  /** Place citizen i on the door tile of building b, outside. */
  exitBuilding(i: number, b: CityBuilding): void {
    this.location[i] = OUTSIDE;
    this.x[i] = b.doorX + 0.5;
    this.y[i] = b.doorY + 0.5;
    this.next[i] = NONE;
  }

  enterBuilding(i: number, b: CityBuilding): void {
    this.location[i] = b.id;
    this.dest[i] = NONE;
    this.next[i] = NONE;
  }
}

/** Distribute residents by housing capacity and jobs by job weight. */
export function createPopulation(city: City, rng: Random, count: number = CFG.count): Population {
  const pop = new Population(count);
  const homes = city.buildings.filter((b) => b.def.housing > 0);
  const homeWeights = homes.map((b) => b.w * b.h * b.floors * b.def.housing);
  const jobs = city.buildings.filter((b) => b.def.jobWeight > 0);
  const jobWeights = jobs.map((b) => b.w * b.h * b.def.jobWeight);
  const leisure = city.buildings.filter((b) => b.def.leisure);

  for (let i = 0; i < count; i++) {
    const home = weightedPick(homes, homeWeights, rng);
    pop.home[i] = home.id;
    pop.location[i] = home.id;
    pop.x[i] = home.doorX + 0.5;
    pop.y[i] = home.doorY + 0.5;
    pop.health[i] = Health.Healthy;
    if (rng.chance(CFG.employedShare)) pop.work[i] = weightedPick(jobs, jobWeights, rng).id;
    pop.scheduleOffset[i] = rng.int(0, CFG.workStartJitter);
    // Prefer leisure in the same district when available.
    const local = leisure.filter((b) => b.district === home.district);
    pop.leisure[i] = rng.pick(local.length > 0 ? local : leisure).id;
  }
  return pop;
}

function weightedPick<T>(items: T[], weights: number[], rng: Random): T {
  let total = 0;
  for (const w of weights) total += w;
  let r = rng.next() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/**
 * Where a healthy citizen wants to be at this time of day (routine only).
 * Crisis behaviour (shelter, quarantine) overrides this elsewhere.
 */
export function routineDestination(pop: Population, i: number, day: number, minute: number): number {
  const work = pop.work[i];
  if (work !== NONE) {
    const start = CFG.workStartBase + pop.scheduleOffset[i];
    const end = start + CFG.workDuration;
    if (minute >= start && minute < end) return work;
    if (minute >= end && minute < end + CFG.leisureDuration && hash01(i, day) < CFG.leisureChance) return pop.leisure[i];
    return pop.home[i];
  }
  const start = CFG.errandStart + pop.scheduleOffset[i];
  if (minute >= start && minute < start + CFG.errandDuration && hash01(i, day + 7919) < CFG.errandChance) return pop.leisure[i];
  return pop.home[i];
}

/**
 * Move citizen i one tick along the flow field towards building `destId`.
 * Returns true when the door was reached.
 */
export function stepTowardsBuilding(pop: Population, city: City, i: number, destId: number, speed: number): boolean {
  const dest = city.buildings[destId];
  let budget = speed;
  for (let guard = 0; guard < 4 && budget > 0; guard++) {
    let next = pop.next[i];
    if (next === NONE) {
      const tx = Math.floor(pop.x[i]);
      const ty = Math.floor(pop.y[i]);
      if (tx === dest.doorX && ty === dest.doorY) return true;
      next = nextStep(city, dest.flow, tx, ty);
      if (next === NONE) {
        // Off the walkable grid (should not happen); snap to destination door.
        pop.x[i] = dest.doorX + 0.5;
        pop.y[i] = dest.doorY + 0.5;
        return true;
      }
      pop.next[i] = next;
    }
    const nx = (next % city.width) + 0.5;
    const ny = Math.floor(next / city.width) + 0.5;
    const dx = nx - pop.x[i];
    const dy = ny - pop.y[i];
    const d = Math.hypot(dx, dy);
    if (d <= budget) {
      pop.x[i] = nx;
      pop.y[i] = ny;
      pop.next[i] = NONE;
      budget -= d;
    } else {
      pop.x[i] += (dx / d) * budget;
      pop.y[i] += (dy / d) * budget;
      budget = 0;
    }
  }
  return false;
}

/**
 * Routine movement for every mobile human whose behaviour is not overridden.
 * `override(i)` may return a building id to force a destination (crisis AI),
 * or NONE to follow the daily routine.
 */
export function updateRoutine(
  pop: Population,
  city: City,
  day: number,
  minute: number,
  tick: number,
  override: (i: number) => number,
  speedOf: (i: number) => number,
): void {
  for (let i = 0; i < pop.count; i++) {
    const h = pop.health[i];
    if (!isMobile(h) || h === Health.Reanimated) continue;
    // People indoors re-plan every 4th tick (staggered): schedules are minute-scale anyway.
    if (pop.location[i] !== OUTSIDE && (tick + i) % 4 !== 0 && pop.panic[i] === 0) continue;
    let want = override(i);
    if (want === NONE) want = routineDestination(pop, i, day, minute);
    if (want === NONE) continue;

    const loc = pop.location[i];
    if (loc !== OUTSIDE) {
      if (loc === want) continue;
      pop.exitBuilding(i, city.buildings[loc]);
    }
    if (pop.dest[i] !== want) {
      pop.dest[i] = want;
      pop.next[i] = NONE;
    }
    if (stepTowardsBuilding(pop, city, i, want, speedOf(i))) pop.enterBuilding(i, city.buildings[want]);
  }
}
