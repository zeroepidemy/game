import { Container, Graphics, Text } from 'pixi.js';
import type { Bubble } from '@/systems/BubbleSystem';
import type { Camera } from '@/world/Camera';
import type { BuildingView } from './BuildingView';

interface BubbleView {
  root: Container;
  ring: Graphics;
  label: Text;
  icon: Text;
}

const COLORS = { dna: 0x7bd65a, research: 0x4aa3ff } as const;
/** On-screen radius in CSS pixels (tap target ~48px). */
const SCREEN_RADIUS = 24;

/**
 * Floating tap targets for bubbles. Constant on-screen size whatever the zoom,
 * with a ring showing the time left.
 */
export class BubbleLayer {
  private readonly views = new Map<number, BubbleView>();
  private readonly positions = new Map<number, { x: number; y: number }>();

  constructor(
    private readonly layer: Container,
    private readonly buildings: BuildingView[],
  ) {}

  update(bubbles: readonly Bubble[], tick: number, alpha: number, camera: Camera, timeMs: number): void {
    const alive = new Set<number>();
    const scale = 1 / camera.zoom;
    for (const b of bubbles) {
      alive.add(b.id);
      let v = this.views.get(b.id);
      if (!v) {
        v = this.create(b);
        this.views.set(b.id, v);
      }
      const view = this.buildings[b.building];
      const [tx, ty] = view ? view.art.top : [0, 0];
      const bob = Math.sin(timeMs / 300 + b.id) * 4;
      const x = tx;
      const y = ty - 26 * scale + bob * scale;
      v.root.position.set(x, y);
      v.root.scale.set(scale);
      this.positions.set(b.id, { x, y });
      const life = b.expiresAt - b.spawnedAt;
      const left = Math.max(0, (b.expiresAt - (tick + alpha)) / life);
      v.ring.clear();
      v.ring.arc(0, 0, SCREEN_RADIUS + 3, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2).stroke({ width: 4, color: 0xffffff, alpha: 0.9 });
      v.root.alpha = left < 0.2 ? 0.5 + 0.5 * Math.abs(Math.sin(timeMs / 90)) : 1;
    }
    for (const [id, v] of this.views) {
      if (alive.has(id)) continue;
      v.root.destroy({ children: true });
      this.views.delete(id);
      this.positions.delete(id);
    }
  }

  /** Bubble under a world-space point (tap), or -1. */
  pick(worldX: number, worldY: number, zoom: number): number {
    const r = (SCREEN_RADIUS + 10) / zoom;
    let best = -1;
    let bestD = r * r;
    for (const [id, p] of this.positions) {
      const d = (p.x - worldX) ** 2 + (p.y - worldY) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  }

  private create(b: Bubble): BubbleView {
    const root = new Container();
    const color = COLORS[b.kind];
    const disc = new Graphics()
      .circle(0, 4, SCREEN_RADIUS)
      .fill({ color: 0x000000, alpha: 0.35 })
      .circle(0, 0, SCREEN_RADIUS)
      .fill(color)
      .circle(-7, -8, 7)
      .fill({ color: 0xffffff, alpha: 0.35 })
      .circle(0, 0, SCREEN_RADIUS)
      .stroke({ width: 2, color: 0xffffff, alpha: 0.8 });
    const ring = new Graphics();
    const icon = new Text({ text: b.kind === 'dna' ? '🧬' : '🧪', style: { fontSize: 20 }, resolution: 3 });
    icon.anchor.set(0.5, 0.65);
    const label = new Text({
      text: b.kind === 'dna' ? `+${b.amount}` : `−${b.amount}%`,
      style: { fontFamily: 'system-ui, sans-serif', fontSize: 12, fontWeight: '800', fill: 0xffffff, stroke: { color: 0x10141a, width: 3 } },
      resolution: 3,
    });
    label.anchor.set(0.5, 0);
    label.position.set(0, 6);
    root.addChild(disc, ring, icon, label);
    this.layer.addChild(root);
    return { root, ring, label, icon };
  }
}
