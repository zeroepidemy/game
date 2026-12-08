import { describe, expect, it } from 'vitest';
import { gridToScreen, screenToGrid } from '@/world/Isometric';

describe('Isometric projection', () => {
  it('projects grid origin to screen origin', () => {
    expect(gridToScreen({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
  });

  it('round-trips grid -> screen -> grid', () => {
    for (const p of [{ x: 3, y: 5 }, { x: -2, y: 7 }, { x: 10.5, y: 0.25 }]) {
      const back = screenToGrid(gridToScreen(p));
      expect(back.x).toBeCloseTo(p.x);
      expect(back.y).toBeCloseTo(p.y);
    }
  });
});
