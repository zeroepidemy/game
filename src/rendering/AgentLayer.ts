import { Container, Graphics, Sprite, type Renderer as PixiRenderer, type Texture } from 'pixi.js';
import type { Camera } from '@/world/Camera';
import { gridToScreen } from '@/world/Isometric';
import { Health } from '@/simulation/HealthState';
import { OUTSIDE, type Population } from '@/simulation/Population';
import { hash01 } from '@/utils/Random';

/** Zoom at which individual agents become visible (below: aggregated crowds). */
export const AGENT_ZOOM_THRESHOLD = 0.42;
/** Share of calm healthy pedestrians drawn (the simulation still moves all of them). */
const HEALTHY_SAMPLE = 0.35;

export const HEALTH_COLORS: Record<number, number> = {
  [Health.Healthy]: 0xdfe8ef,
  [Health.Exposed]: 0xdfe8ef, // not visible to the eye yet
  [Health.Infected]: 0xe8d77a,
  [Health.Symptomatic]: 0xf08a3c,
  [Health.Dead]: 0x5a3a3a,
  [Health.Reanimated]: 0x6fcf4a,
  [Health.Isolated]: 0x9cc8ff,
  [Health.Destroyed]: 0x333333,
};

/**
 * Hybrid population view:
 * - zoomed in: pooled sprites for citizens outside buildings and inside the viewport;
 * - zoomed out: one aggregated "crowd" dot per occupied tile.
 * Never renders all citizens at once.
 */
export class AgentLayer {
  private readonly pool: Sprite[] = [];
  private readonly personTexture: Texture;
  private readonly zombieTexture: Texture;
  private readonly crowd = new Graphics();
  private readonly tileCounts = new Map<number, { n: number; zombies: number; x: number; y: number }>();
  visibleCount = 0;
  /** Sprite budget; lowered automatically on slow devices. */
  maxSprites = 900;

  constructor(
    private readonly entityLayer: Container,
    overlayLayer: Container,
    renderer: PixiRenderer,
  ) {
    // Rendered at 4x so agents stay crisp when the camera zooms in.
    this.personTexture = renderer.generateTexture({
      target: new Graphics().circle(4, 3, 3).fill(0xffffff).roundRect(1.5, 5.5, 5, 8, 2).fill(0xffffff),
      resolution: 4,
      antialias: true,
    });
    this.zombieTexture = renderer.generateTexture({
      target: new Graphics().circle(5, 3.5, 3.5).fill(0xffffff).roundRect(1, 6, 8, 9, 2).fill(0xffffff),
      resolution: 4,
      antialias: true,
    });
    overlayLayer.addChild(this.crowd);
  }

  /**
   * @param alpha interpolation between previous (px,py) and current positions.
   */
  update(pop: Population, prevX: Float32Array, prevY: Float32Array, alpha: number, camera: Camera): void {
    const individual = camera.zoom >= AGENT_ZOOM_THRESHOLD;
    this.crowd.visible = !individual;
    if (!individual) {
      this.hideFrom(0);
      this.visibleCount = 0;
      return;
    }
    const rect = camera.visibleRect(40);
    let used = 0;
    for (let i = 0; i < pop.count && used < this.maxSprites; i++) {
      if (pop.location[i] !== OUTSIDE) continue;
      const h = pop.health[i];
      if (h === Health.Destroyed) continue;
      // Calm, healthy walkers are sampled (1 in ~3) to keep streets readable;
      // anyone infected, panicking or undead is always drawn.
      if ((h === Health.Healthy || h === Health.Exposed) && pop.panic[i] < 0.5 && hash01(i, 3) > HEALTHY_SAMPLE) continue;
      const jx = (hash01(i, 1) - 0.5) * 0.55;
      const jy = (hash01(i, 2) - 0.5) * 0.55;
      const gx = prevX[i] + (pop.x[i] - prevX[i]) * alpha + jx;
      const gy = prevY[i] + (pop.y[i] - prevY[i]) * alpha + jy;
      const p = gridToScreen({ x: gx, y: gy });
      if (p.x < rect.minX || p.x > rect.maxX || p.y < rect.minY || p.y > rect.maxY) continue;
      const s = this.sprite(used++);
      const zombie = h === Health.Reanimated;
      s.texture = zombie ? this.zombieTexture : this.personTexture;
      s.tint = HEALTH_COLORS[h];
      s.position.set(p.x, p.y);
      s.scale.set(zombie ? 0.95 : 0.78);
      s.rotation = h === Health.Dead ? Math.PI / 2 : 0;
      s.zIndex = gx + gy;
    }
    this.hideFrom(used);
    this.visibleCount = used;
  }

  /** Aggregated crowd dots; call on simulation ticks only (10 Hz). */
  updateCrowds(pop: Population, camera: Camera): void {
    if (camera.zoom >= AGENT_ZOOM_THRESHOLD) return;
    this.tileCounts.clear();
    for (let i = 0; i < pop.count; i++) {
      if (pop.location[i] !== OUTSIDE) continue;
      const h = pop.health[i];
      if (h === Health.Dead || h === Health.Destroyed) continue;
      const tx = Math.floor(pop.x[i]);
      const ty = Math.floor(pop.y[i]);
      const key = ty * 1024 + tx;
      let c = this.tileCounts.get(key);
      if (!c) {
        c = { n: 0, zombies: 0, x: tx, y: ty };
        this.tileCounts.set(key, c);
      }
      c.n++;
      if (h === Health.Reanimated) c.zombies++;
    }
    const g = this.crowd;
    g.clear();
    for (const c of this.tileCounts.values()) {
      const p = gridToScreen({ x: c.x + 0.5, y: c.y + 0.5 });
      const zr = c.zombies / c.n;
      const r = Math.min(zr > 0 ? 12 : 8, 2.5 + Math.sqrt(c.n) * (zr > 0 ? 2 : 1.3));
      g.circle(p.x, p.y, r).fill({ color: zr > 0.5 ? 0x6fcf4a : zr > 0 ? 0xc9b24a : 0xdfe8ef, alpha: zr > 0 ? 0.9 : 0.55 });
    }
  }

  private sprite(i: number): Sprite {
    let s = this.pool[i];
    if (!s) {
      s = new Sprite(this.personTexture);
      s.anchor.set(0.5, 1);
      this.pool.push(s);
      this.entityLayer.addChild(s);
    }
    s.visible = true;
    return s;
  }

  private hideFrom(start: number): void {
    for (let i = start; i < this.pool.length; i++) {
      const s = this.pool[i];
      if (!s.visible) break;
      s.visible = false;
    }
  }
}

