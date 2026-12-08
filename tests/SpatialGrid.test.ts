import { describe, expect, it } from 'vitest';
import { SpatialGrid } from '@/simulation/SpatialGrid';
import { Random } from '@/utils/Random';

describe('SpatialGrid', () => {
  it('nearest() matches brute force', () => {
    const rng = new Random(3);
    const n = 600;
    const xs = new Float32Array(n);
    const ys = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      xs[i] = rng.range(0, 41);
      ys[i] = rng.range(0, 41);
    }
    const g = new SpatialGrid(41, 41, n);
    g.build(n, (i) => i % 3 !== 0, xs, ys);
    for (let q = 0; q < 300; q++) {
      const x = rng.range(0, 41);
      const y = rng.range(0, 41);
      const r = rng.range(0.5, 7);
      let best = -1;
      let bestD = r * r;
      for (let i = 0; i < n; i++) {
        if (i % 3 === 0) continue;
        const d = (xs[i] - x) ** 2 + (ys[i] - y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      expect(g.nearest(x, y, r, xs, ys)).toBe(best);
      expect(g.anyWithin(x, y, r, xs, ys)).toBe(best >= 0);
    }
  });
});
