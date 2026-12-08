const BLOCK = 4;

/**
 * Uniform grid (1 cell = 1 tile) rebuilt every tick with a counting sort.
 * O(N) build, O(k) neighborhood queries. No allocations per tick.
 */
export class SpatialGrid {
  readonly cellStart: Int32Array;
  readonly items: Int32Array;
  private readonly cellOf: Int32Array;
  private readonly cursor: Int32Array;
  /** Item counts per 4x4-tile block: lets empty neighbourhoods be skipped quickly. */
  private readonly blocks: Int32Array;
  private readonly bw: number;
  size = 0;

  constructor(
    readonly width: number,
    readonly height: number,
    capacity: number,
  ) {
    this.cellStart = new Int32Array(width * height + 1);
    this.items = new Int32Array(capacity);
    this.cellOf = new Int32Array(capacity);
    this.cursor = new Int32Array(width * height);
    this.bw = Math.ceil(width / BLOCK);
    this.blocks = new Int32Array(this.bw * Math.ceil(height / BLOCK));
  }

  /** Index agents 0..count-1 that pass include(i), by tile position (xs, ys). */
  build(count: number, include: (i: number) => boolean, xs: Float32Array, ys: Float32Array): void {
    const counts = this.cellStart;
    counts.fill(0);
    this.blocks.fill(0);
    for (let i = 0; i < count; i++) {
      if (!include(i)) {
        this.cellOf[i] = -1;
        continue;
      }
      const c = this.cell(xs[i], ys[i]);
      this.cellOf[i] = c;
      counts[c + 1]++;
      const cx = c % this.width;
      this.blocks[((c - cx) / this.width >> 2) * this.bw + (cx >> 2)]++;
    }
    for (let c = 1; c < counts.length; c++) counts[c] += counts[c - 1];
    this.size = counts[counts.length - 1];
    const cursor = this.cursor;
    cursor.set(counts.subarray(0, cursor.length));
    for (let i = 0; i < count; i++) {
      const c = this.cellOf[i];
      if (c < 0) continue;
      this.items[cursor[c]++] = i;
    }
  }

  /** True if no item can lie in the square [x0..x1]x[y0..y1] (tile coords). */
  private emptyRect(x0: number, y0: number, x1: number, y1: number): boolean {
    for (let by = y0 >> 2; by <= y1 >> 2; by++) {
      for (let bx = x0 >> 2; bx <= x1 >> 2; bx++) if (this.blocks[by * this.bw + bx] > 0) return false;
    }
    return true;
  }

  cell(x: number, y: number): number {
    const cx = Math.max(0, Math.min(this.width - 1, Math.floor(x)));
    const cy = Math.max(0, Math.min(this.height - 1, Math.floor(y)));
    return cy * this.width + cx;
  }

  /** Visit every item in cells overlapping the square of radius r around (x, y). */
  forEachNear(x: number, y: number, r: number, visit: (i: number) => void): void {
    const x0 = Math.max(0, Math.floor(x - r));
    const x1 = Math.min(this.width - 1, Math.floor(x + r));
    const y0 = Math.max(0, Math.floor(y - r));
    const y1 = Math.min(this.height - 1, Math.floor(y + r));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const c = cy * this.width + cx;
        for (let k = this.cellStart[c]; k < this.cellStart[c + 1]; k++) visit(this.items[k]);
      }
    }
  }

  /**
   * Nearest indexed item within radius r of (x, y) (excluding `exclude`), or -1.
   * Allocation-free; `accept` filters candidates when provided.
   */
  nearest(
    x: number,
    y: number,
    r: number,
    xs: Float32Array,
    ys: Float32Array,
    exclude = -1,
    accept?: (i: number) => boolean,
  ): number {
    if (this.size === 0) return -1;
    const x0 = Math.max(0, Math.floor(x - r));
    const x1 = Math.min(this.width - 1, Math.floor(x + r));
    const y0 = Math.max(0, Math.floor(y - r));
    const y1 = Math.min(this.height - 1, Math.floor(y + r));
    if (this.emptyRect(x0, y0, x1, y1)) return -1;
    let best = -1;
    let bestD = r * r;
    // Visit cells in square rings around the query cell; stop once a ring is
    // provably farther than the best match found so far.
    const qx = Math.max(0, Math.min(this.width - 1, Math.floor(x)));
    const qy = Math.max(0, Math.min(this.height - 1, Math.floor(y)));
    const rings = Math.ceil(r) + 1;
    for (let k = 0; k <= rings; k++) {
      if (best >= 0 && (k - 1) * (k - 1) >= bestD) break;
      const ry0 = qy - k;
      const ry1 = qy + k;
      for (let cy = Math.max(y0, ry0); cy <= Math.min(y1, ry1); cy++) {
        const edgeRow = cy === ry0 || cy === ry1;
        const step = edgeRow ? 1 : 2 * k;
        for (let cx = qx - k; cx <= qx + k; cx += step || 1) {
          if (cx < x0 || cx > x1) continue;
          const c = cy * this.width + cx;
          const end = this.cellStart[c + 1];
          for (let m = this.cellStart[c]; m < end; m++) {
            const i = this.items[m];
            if (i === exclude) continue;
            const dx = xs[i] - x;
            const dy = ys[i] - y;
            const d = dx * dx + dy * dy;
            if (d < bestD && (!accept || accept(i))) {
              bestD = d;
              best = i;
            }
          }
        }
      }
    }
    return best;
  }

  /** True if any indexed item lies within radius r of (x, y). */
  anyWithin(x: number, y: number, r: number, xs: Float32Array, ys: Float32Array): boolean {
    if (this.size === 0) return false;
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(x - r));
    const x1 = Math.min(this.width - 1, Math.floor(x + r));
    const y0 = Math.max(0, Math.floor(y - r));
    const y1 = Math.min(this.height - 1, Math.floor(y + r));
    if (this.emptyRect(x0, y0, x1, y1)) return false;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const c = cy * this.width + cx;
        const end = this.cellStart[c + 1];
        for (let k = this.cellStart[c]; k < end; k++) {
          const i = this.items[k];
          const dx = xs[i] - x;
          const dy = ys[i] - y;
          if (dx * dx + dy * dy < r2) return true;
        }
      }
    }
    return false;
  }
}
