import { TILE_ROAD, type City } from './City';
import { Random } from '@/utils/Random';

/**
 * Ambient car traffic (cosmetic: cars never touch the infection simulation).
 * Cars drive on road tiles, keep to the right lane, turn at intersections,
 * stop at red lights and behind other cars. When a district collapses, cars
 * get abandoned as wrecks that block the lane.
 *
 * Pure logic, no rendering: positions are tile coordinates of the lane center.
 */

/** 0:+x, 1:-x, 2:+y, 3:-y */
export type Dir = 0 | 1 | 2 | 3;
export const DIR_X = [1, -1, 0, 0] as const;
export const DIR_Y = [0, 0, 1, -1] as const;
const REVERSE: Dir[] = [1, 0, 3, 2];

export const CarKind = { Sedan: 0, Taxi: 1, Bus: 2, Police: 3 } as const;
export type CarKind = (typeof CarKind)[keyof typeof CarKind];

export interface Car {
  id: number;
  /** Tile-space center line position (lane offset applied by the renderer). */
  x: number;
  y: number;
  dir: Dir;
  speed: number;
  maxSpeed: number;
  kind: CarKind;
  color: number;
  wrecked: boolean;
  /** Seconds spent blocked (to U-turn around wrecks). */
  blocked: number;
  /** Tile index of the last intersection where a turn was decided. */
  lastTurn: number;
}

export interface TrafficContext {
  /** Desired number of moving cars right now. */
  target: number;
  /** Chance per second that a car in this district gets abandoned. */
  wreckRate(district: number): number;
}

const CAR_COLORS = [0xd8d8d8, 0x2b2f36, 0xb83a3a, 0x3a6fb8, 0xe0e0e0, 0x8a8f96, 0x3f7a4a, 0xc9a24a, 0x6a3a8a, 0xf2f2f2];
/** Seconds of the traffic light cycle; each axis gets half (last second = yellow). */
export const LIGHT_CYCLE = 14;
const MAX_WRECKS = 45;

export class Traffic {
  readonly cars: Car[] = [];
  /** Tile indices of intersections. */
  readonly intersections: number[] = [];
  private readonly isIntersection: Uint8Array;
  private readonly roadTiles: number[] = [];
  private readonly rng: Random;
  private nextId = 1;
  time = 0;

  constructor(readonly city: City, seed = 'traffic') {
    this.rng = new Random(seed);
    const n = city.width * city.height;
    this.isIntersection = new Uint8Array(n);
    for (let y = 0; y < city.height; y++) {
      for (let x = 0; x < city.width; x++) {
        if (!this.road(x, y)) continue;
        const h = this.road(x - 1, y) || this.road(x + 1, y);
        const v = this.road(x, y - 1) || this.road(x, y + 1);
        const i = city.idx(x, y);
        if (h && v) {
          this.isIntersection[i] = 1;
          this.intersections.push(i);
        } else {
          this.roadTiles.push(i);
        }
      }
    }
  }

  road(x: number, y: number): boolean {
    return this.city.inBounds(x, y) && this.city.tiles[this.city.idx(x, y)] === TILE_ROAD;
  }

  intersectionAt(x: number, y: number): boolean {
    return this.city.inBounds(x, y) && this.isIntersection[this.city.idx(x, y)] === 1;
  }

  /**
   * Light state for an axis at an intersection: 'green' | 'yellow' | 'red'.
   * Horizontal axis = cars moving along x.
   */
  light(tile: number, horizontal: boolean): 'green' | 'yellow' | 'red' {
    const x = tile % this.city.width;
    const y = (tile - x) / this.city.width;
    const t = (this.time + (x + y) * 0.7) % LIGHT_CYCLE;
    const half = LIGHT_CYCLE / 2;
    const local = horizontal ? t : (t + half) % LIGHT_CYCLE;
    if (local < half - 1) return 'green';
    if (local < half) return 'yellow';
    return 'red';
  }

  update(dt: number, ctx: TrafficContext): void {
    if (dt <= 0) return;
    // Clamp so a car never skips an intersection center in one step.
    dt = Math.min(dt, 0.12);
    this.time += dt;
    this.spawnOrDespawn(ctx.target);
    const buckets = this.bucketize();
    for (const car of this.cars) {
      if (car.wrecked) continue;
      const district = this.city.districtOf(car.x, car.y);
      if (this.rng.chance(ctx.wreckRate(district) * dt) && this.wreckCount() < MAX_WRECKS) {
        car.wrecked = true;
        car.speed = 0;
        continue;
      }
      this.drive(car, dt, buckets);
    }
  }

  wreckCount(): number {
    let n = 0;
    for (const c of this.cars) if (c.wrecked) n++;
    return n;
  }

  private drive(car: Car, dt: number, buckets: Map<number, Car[]>): void {
    const dx = DIR_X[car.dir];
    const dy = DIR_Y[car.dir];
    // Distance to the next tile boundary along the heading.
    const along = dx !== 0 ? car.x : car.y;
    const sign = dx + dy;
    const frac = along - Math.floor(along);
    const toBoundary = sign > 0 ? 1 - frac : frac;
    const tx = Math.floor(car.x);
    const ty = Math.floor(car.y);
    const nx = tx + dx;
    const ny = ty + dy;

    let limit = Infinity;
    // Red light ahead (only before entering the intersection).
    if (!this.intersectionAt(tx, ty) && this.intersectionAt(nx, ny)) {
      const state = this.light(this.city.idx(nx, ny), dx !== 0);
      if (state === 'red' || (state === 'yellow' && toBoundary > 0.35)) limit = Math.max(0, toBoundary - 0.12);
    }
    // Car ahead in the same lane.
    const gap = this.gapAhead(car, buckets);
    if (gap < Infinity) limit = Math.min(limit, Math.max(0, gap - 0.55));

    const accel = 3.5;
    const wanted = limit < 0.6 ? Math.min(car.maxSpeed, limit * 3) : car.maxSpeed;
    car.speed = car.speed < wanted ? Math.min(wanted, car.speed + accel * dt) : wanted;
    let step = Math.min(car.speed * dt, limit);
    if (step <= 0.0001) {
      car.blocked += dt;
      if (car.blocked > 4) this.uTurn(car);
      return;
    }
    car.blocked = 0;

    // Advance; decide turns at intersection centers.
    for (let guard = 0; guard < 3 && step > 0; guard++) {
      const cx = Math.floor(car.x) + 0.5;
      const cy = Math.floor(car.y) + 0.5;
      const tile = this.city.idx(Math.floor(car.x), Math.floor(car.y));
      const toCenter = DIR_X[car.dir] !== 0 ? (cx - car.x) * DIR_X[car.dir] : (cy - car.y) * DIR_Y[car.dir];
      if (toCenter >= 0 && toCenter <= step && tile !== car.lastTurn && this.isIntersection[tile] === 1) {
        car.x = cx;
        car.y = cy;
        step -= toCenter;
        car.lastTurn = tile;
        car.dir = this.chooseTurn(Math.floor(car.x), Math.floor(car.y), car.dir);
        continue;
      }
      // Dead end: turn around at the tile center.
      if (toCenter >= 0 && toCenter <= step && !this.road(Math.floor(car.x) + DIR_X[car.dir], Math.floor(car.y) + DIR_Y[car.dir])) {
        car.x = cx;
        car.y = cy;
        step -= toCenter;
        car.dir = REVERSE[car.dir];
        continue;
      }
      car.x += DIR_X[car.dir] * step;
      car.y += DIR_Y[car.dir] * step;
      step = 0;
    }
    // Keep cars centered on their row/column.
    if (DIR_X[car.dir] !== 0) car.y = Math.floor(car.y) + 0.5;
    else car.x = Math.floor(car.x) + 0.5;
  }

  private chooseTurn(x: number, y: number, dir: Dir): Dir {
    const options: Dir[] = [];
    for (let d = 0 as Dir; d < 4; d = (d + 1) as Dir) {
      if (d === REVERSE[dir]) continue;
      if (this.road(x + DIR_X[d], y + DIR_Y[d])) options.push(d);
    }
    if (options.length === 0) return REVERSE[dir];
    // Prefer going straight.
    if (options.includes(dir) && this.rng.chance(0.55)) return dir;
    return this.rng.pick(options);
  }

  private uTurn(car: Car): void {
    car.dir = REVERSE[car.dir];
    car.blocked = 0;
    car.speed = 0;
    car.lastTurn = -1;
  }

  /** Distance to the nearest car ahead in the same lane (within 1.5 tiles). */
  private gapAhead(car: Car, buckets: Map<number, Car[]>): number {
    let best = Infinity;
    const tx = Math.floor(car.x);
    const ty = Math.floor(car.y);
    for (let k = 0; k < 2; k++) {
      const x = tx + DIR_X[car.dir] * k;
      const y = ty + DIR_Y[car.dir] * k;
      if (!this.city.inBounds(x, y)) break;
      const list = buckets.get(this.city.idx(x, y) * 4 + car.dir);
      if (!list) continue;
      for (const o of list) {
        if (o === car) continue;
        const d = (o.x - car.x) * DIR_X[car.dir] + (o.y - car.y) * DIR_Y[car.dir];
        if (d > 0 && d < best) best = d;
      }
    }
    return best;
  }

  private bucketize(): Map<number, Car[]> {
    const m = new Map<number, Car[]>();
    for (const c of this.cars) {
      const key = this.city.idx(Math.floor(c.x), Math.floor(c.y)) * 4 + c.dir;
      const list = m.get(key);
      if (list) list.push(c);
      else m.set(key, [c]);
    }
    return m;
  }

  private spawnOrDespawn(target: number): void {
    let moving = 0;
    for (const c of this.cars) if (!c.wrecked) moving++;
    if (moving < target && this.roadTiles.length > 0) {
      for (let k = 0; k < 3 && moving < target; k++) {
        const tile = this.rng.pick(this.roadTiles);
        const x = tile % this.city.width;
        const y = (tile - x) / this.city.width;
        const horizontal = this.road(x - 1, y) || this.road(x + 1, y);
        const dir: Dir = horizontal ? (this.rng.chance(0.5) ? 0 : 1) : this.rng.chance(0.5) ? 2 : 3;
        if (this.cars.some((c) => Math.abs(c.x - (x + 0.5)) + Math.abs(c.y - (y + 0.5)) < 1.2)) continue;
        const r = this.rng.next();
        const kind: CarKind = r < 0.06 ? CarKind.Bus : r < 0.18 ? CarKind.Taxi : CarKind.Sedan;
        this.cars.push({
          id: this.nextId++,
          x: x + 0.5,
          y: y + 0.5,
          dir,
          speed: 0,
          maxSpeed: kind === CarKind.Bus ? 2.2 : this.rng.range(2.6, 3.6),
          kind,
          color: kind === CarKind.Taxi ? 0xf2c230 : kind === CarKind.Bus ? 0xf2f2f2 : this.rng.pick(CAR_COLORS),
          wrecked: false,
          blocked: 0,
          lastTurn: -1,
        });
        moving++;
      }
    } else if (moving > target + 2) {
      const i = this.cars.findIndex((c) => !c.wrecked);
      if (i >= 0) this.cars.splice(i, 1);
    }
  }
}

/** Desired moving cars for the time of day (minute 0..1439) and city alert (0..100). */
export function trafficTarget(minute: number, alert: number, base = 70): number {
  const h = minute / 60;
  let f: number;
  if (h < 5) f = 0.15;
  else if (h < 7) f = 0.15 + ((h - 5) / 2) * 0.85;
  else if (h < 9) f = 1.2;
  else if (h < 17) f = 0.8;
  else if (h < 19) f = 1.2;
  else if (h < 23) f = 0.6;
  else f = 0.25;
  const fear = Math.max(0.1, 1 - alert / 80);
  return Math.round(base * f * fear);
}
