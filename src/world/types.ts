import type { BuildingType } from '@/data/buildingTypes';

/** Urban character of a district: drives ground material, props and labels. */
export type ZoneKind = 'commercial' | 'residential' | 'upscale' | 'industrial' | 'port';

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
  zone?: ZoneKind;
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
  /** Visual variant (wall color, roof style...). Rendering only. */
  variant?: number;
}

/** Ground surfaces painted over the base lot/road grid. */
export type SurfaceKind = 'park' | 'water' | 'plaza';

export interface SurfaceDef {
  kind: SurfaceKind;
  /** Inclusive tile rectangle. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Decorative objects. Rendering only: never affect the simulation. */
export type PropKind =
  | 'tree'
  | 'palm'
  | 'bush'
  | 'bench'
  | 'fountain'
  | 'pool'
  | 'court'
  | 'container'
  | 'crane'
  | 'tank'
  | 'lamp'
  | 'boat';

export interface PropDef {
  kind: PropKind;
  /** Continuous tile coordinates of the prop's ground center. */
  x: number;
  y: number;
  variant?: number;
}

export interface CityDef {
  name: string;
  seed: string;
  width: number;
  height: number;
  /** Road lines (every tile on these rows/columns is road, unless a surface overrides it). */
  roadRows: number[];
  roadCols: number[];
  districts: DistrictDef[];
  buildings: Omit<BuildingDef, 'id'>[];
  surfaces?: SurfaceDef[];
  props?: PropDef[];
}
