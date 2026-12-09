import type { Graphics } from 'pixi.js';
import type { CityBuilding } from '@/world/City';
import { iso } from './art/iso';

/**
 * Soft ground shadows cast by buildings (sun from the left, shadows fall to
 * the screen right). One Graphics drawn under the entity layer.
 */
export function drawBuildingShadows(chunk: (x: number, y: number) => Graphics, buildings: readonly CityBuilding[], heights: readonly number[]): void {
  buildings.forEach((b, i) => {
    const g = chunk(b.x, b.y);
    const len = Math.min(3.2, heights[i] / 42);
    const dx = len;
    const dy = -len * 0.45;
    const x = b.x + 0.1, y = b.y + 0.1, w = b.w - 0.2, h = b.h - 0.2;
    // Convex hull of the footprint and the footprint shifted by (dx, dy) with dx > 0, dy < 0.
    const pts: [number, number][] = [
      [x, y],
      [x + dx, y + dy],
      [x + w + dx, y + dy],
      [x + w + dx, y + h + dy],
      [x + w, y + h],
      [x, y + h],
    ];
    g.poly(pts.flatMap(([px, py]) => iso(px, py))).fill(0x000000);
  });
}
