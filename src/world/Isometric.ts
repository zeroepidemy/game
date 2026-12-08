/**
 * Pure isometric projection helpers (2:1 diamond tiles).
 * World/grid coordinates are (x, y) tiles; screen coordinates are pixels
 * relative to the world container origin. No rendering dependency.
 */
export interface Point {
  x: number;
  y: number;
}

export interface IsoMetrics {
  tileWidth: number;
  tileHeight: number;
}

export const DEFAULT_ISO: IsoMetrics = { tileWidth: 64, tileHeight: 32 };

export function gridToScreen(grid: Point, m: IsoMetrics = DEFAULT_ISO): Point {
  return {
    x: (grid.x - grid.y) * (m.tileWidth / 2),
    y: (grid.x + grid.y) * (m.tileHeight / 2),
  };
}

export function screenToGrid(screen: Point, m: IsoMetrics = DEFAULT_ISO): Point {
  const hw = m.tileWidth / 2;
  const hh = m.tileHeight / 2;
  return {
    x: (screen.x / hw + screen.y / hh) / 2,
    y: (screen.y / hh - screen.x / hw) / 2,
  };
}
