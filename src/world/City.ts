import { BUILDING_TYPES, type BuildingTypeDef } from '@/data/buildingTypes';
import type { BuildingDef, CityDef, DistrictDef, PropDef } from './types';
import { computeFlowField } from './Pathfinding';

export const TILE_LOT = 0;
export const TILE_ROAD = 1;
/** Walkable green area (grass, paths). */
export const TILE_PARK = 2;
/** Not walkable (sea, lakes). */
export const TILE_WATER = 3;
/** Walkable paved square. */
export const TILE_PLAZA = 4;

const TILE_COST = [2.5, 1, 2, Infinity, 1.5];
export const NO_BUILDING = -1;

export interface CityBuilding extends BuildingDef {
  def: BuildingTypeDef;
  district: number;
  /** Walkable tile in front of the building where agents enter/exit. */
  doorX: number;
  doorY: number;
  /** Flow-field distance to the door for every tile (Infinity = unreachable). */
  flow: Float32Array;
}

/**
 * Immutable city model built from a CityDef: tile grid, building lookup,
 * district lookup, doors and flow fields. Pure data, no rendering.
 */
export class City {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly tiles: Uint8Array;
  /** Building id occupying each tile, or NO_BUILDING. */
  readonly buildingAt: Int16Array;
  readonly districtAt: Uint8Array;
  readonly districts: DistrictDef[];
  readonly buildings: CityBuilding[];
  readonly props: PropDef[];
  /** 1 where agents can stand (no building, no water). */
  readonly walkable: Uint8Array;

  constructor(def: CityDef) {
    this.name = def.name;
    this.width = def.width;
    this.height = def.height;
    const n = def.width * def.height;
    this.tiles = new Uint8Array(n);
    this.buildingAt = new Int16Array(n).fill(NO_BUILDING);
    this.districtAt = new Uint8Array(n);
    this.districts = def.districts;

    for (const r of def.roadRows) for (let x = 0; x < def.width; x++) this.tiles[this.idx(x, r)] = TILE_ROAD;
    for (const c of def.roadCols) for (let y = 0; y < def.height; y++) this.tiles[this.idx(c, y)] = TILE_ROAD;

    for (const s of def.surfaces ?? []) {
      const kind = s.kind === 'park' ? TILE_PARK : s.kind === 'water' ? TILE_WATER : TILE_PLAZA;
      for (let y = s.y0; y <= s.y1; y++) for (let x = s.x0; x <= s.x1; x++) {
        if (this.inBounds(x, y)) this.tiles[this.idx(x, y)] = kind;
      }
    }
    this.props = def.props ?? [];

    for (const d of def.districts) {
      for (let y = d.y0; y <= d.y1; y++) for (let x = d.x0; x <= d.x1; x++) {
        if (this.inBounds(x, y)) this.districtAt[this.idx(x, y)] = d.id;
      }
    }

    const partial = def.buildings.map((b, id) => {
      for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
        const i = this.idx(x, y);
        if (this.tiles[i] === TILE_ROAD || this.tiles[i] === TILE_WATER) {
          throw new Error(`Building ${b.name} overlaps a road or water at ${x},${y}`);
        }
        if (this.buildingAt[i] !== NO_BUILDING) throw new Error(`Building ${b.name} overlaps another building`);
        this.buildingAt[i] = id;
      }
      return { ...b, id };
    });

    this.walkable = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      this.walkable[i] = this.buildingAt[i] === NO_BUILDING && this.tiles[i] !== TILE_WATER ? 1 : 0;
    }

    this.buildings = partial.map((b) => {
      const [doorX, doorY] = this.findDoor(b);
      const flow = computeFlowField(this, doorX, doorY);
      return {
        ...b,
        def: BUILDING_TYPES[b.type],
        district: this.districtAt[this.idx(b.x + (b.w >> 1), b.y + (b.h >> 1))],
        doorX,
        doorY,
        flow,
      };
    });
  }

  idx(x: number, y: number): number {
    return y * this.width + x;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  isWalkable(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height && this.walkable[y * this.width + x] === 1;
  }

  /** Movement cost of a walkable tile (roads are preferred). */
  cost(i: number): number {
    return TILE_COST[this.tiles[i]];
  }

  districtOf(x: number, y: number): number {
    const tx = Math.max(0, Math.min(this.width - 1, Math.floor(x)));
    const ty = Math.max(0, Math.min(this.height - 1, Math.floor(y)));
    return this.districtAt[this.idx(tx, ty)];
  }

  buildingsOfType(predicate: (b: CityBuilding) => boolean): CityBuilding[] {
    return this.buildings.filter(predicate);
  }

  /** Door = walkable tile adjacent to the footprint that is closest to a road. */
  private findDoor(b: BuildingDef): [number, number] {
    const candidates: [number, number][] = [];
    const cx = b.x + (b.w >> 1);
    const cy = b.y + (b.h >> 1);
    candidates.push([cx, b.y + b.h], [b.x + b.w, cy], [cx, b.y - 1], [b.x - 1, cy]);
    let best: [number, number] | null = null;
    let bestDist = Infinity;
    for (const [x, y] of candidates) {
      if (!this.isWalkable(x, y)) continue;
      const d = this.distanceToRoad(x, y);
      if (d < bestDist) {
        bestDist = d;
        best = [x, y];
      }
    }
    if (!best) throw new Error(`Building ${b.name} has no walkable door tile`);
    return best;
  }

  private distanceToRoad(x: number, y: number): number {
    let best = Infinity;
    for (let d = 0; d < Math.max(this.width, this.height); d++) {
      for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (this.inBounds(nx, ny) && this.tiles[this.idx(nx, ny)] === TILE_ROAD) best = Math.min(best, d);
      }
      if (best < Infinity) return best;
    }
    return best;
  }
}
