import type { BuildingType } from '@/data/buildingTypes';

/** Static (design-time) definition of a district. */
export interface DistrictDef {
  id: number;
  name: string;
  /** Inclusive tile rectangle. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  tint: number;
}

/** Static (design-time) definition of a building. */
export interface BuildingDef {
  id: number;
  name: string;
  type: BuildingType;
  /** Footprint top-left tile and size in tiles. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Visual height in floors. */
  floors: number;
}

export interface CityDef {
  name: string;
  seed: string;
  width: number;
  height: number;
  /** Road lines (every tile on these rows/columns is road). */
  roadRows: number[];
  roadCols: number[];
  districts: DistrictDef[];
  buildings: Omit<BuildingDef, 'id'>[];
}
