import type { City } from './City';

/**
 * Dijkstra flow field: distance from every walkable tile to (tx, ty).
 * Agents follow decreasing distance. Computed once per building at load,
 * so per-agent pathfinding cost at runtime is O(4) per tile step.
 */
export function computeFlowField(city: City, tx: number, ty: number): Float32Array {
  const n = city.width * city.height;
  const dist = new Float32Array(n).fill(Infinity);
  const heap = new MinHeap();
  const start = city.idx(tx, ty);
  dist[start] = 0;
  heap.push(start, 0);
  while (heap.size > 0) {
    const [i, d] = heap.pop();
    if (d > dist[i]) continue;
    const x = i % city.width;
    const y = (i - x) / city.width;
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k];
      const ny = y + DY[k];
      if (!city.isWalkable(nx, ny)) continue;
      const j = city.idx(nx, ny);
      const nd = d + city.cost(j);
      if (nd < dist[j]) {
        dist[j] = nd;
        heap.push(j, nd);
      }
    }
  }
  return dist;
}

export const DX = [1, -1, 0, 0] as const;
export const DY = [0, 0, 1, -1] as const;

/**
 * Next tile (index) when following a flow field from tile (x, y), or -1 at target.
 * If (x, y) is not walkable (e.g. inside a footprint), returns -1.
 */
export function nextStep(city: City, flow: Float32Array, x: number, y: number): number {
  const here = flow[city.idx(x, y)];
  if (here === 0 || !Number.isFinite(here)) return -1;
  let best = -1;
  let bestD = here;
  for (let k = 0; k < 4; k++) {
    const nx = x + DX[k];
    const ny = y + DY[k];
    if (!city.inBounds(nx, ny)) continue;
    const j = city.idx(nx, ny);
    if (flow[j] < bestD) {
      bestD = flow[j];
      best = j;
    }
  }
  return best;
}

class MinHeap {
  private items: number[] = [];
  private prios: number[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: number, prio: number): void {
    this.items.push(item);
    this.prios.push(prio);
    let i = this.items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.prios[p] <= this.prios[i]) break;
      this.swap(i, p);
      i = p;
    }
  }

  pop(): [number, number] {
    const top: [number, number] = [this.items[0], this.prios[0]];
    const lastI = this.items.pop()!;
    const lastP = this.prios.pop()!;
    if (this.items.length > 0) {
      this.items[0] = lastI;
      this.prios[0] = lastP;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.items.length && this.prios[l] < this.prios[m]) m = l;
        if (r < this.items.length && this.prios[r] < this.prios[m]) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    [this.prios[a], this.prios[b]] = [this.prios[b], this.prios[a]];
  }
}
