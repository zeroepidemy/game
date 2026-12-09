import { Container, Text } from 'pixi.js';
import type { City } from '@/world/City';
import { iso } from './art/iso';

const ZONE_ICON: Record<string, string> = {
  residential: '🏘',
  upscale: '🌳',
  commercial: '🏙',
  industrial: '🏭',
  port: '⚓',
};

/** District names floating over the map; constant screen size, shown when zoomed out. */
export class DistrictLabels extends Container {
  private readonly labels: Text[] = [];

  constructor(city: City) {
    super();
    for (const d of city.districts) {
      const t = new Text({
        text: `${ZONE_ICON[d.zone ?? 'residential'] ?? ''} ${d.name}`,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: 28,
          fontWeight: '700',
          fill: 0xffffff,
          stroke: { color: 0x0d1014, width: 6 },
          align: 'center',
        },
        resolution: 2,
      });
      t.anchor.set(0.5);
      const [sx, sy] = iso((d.x0 + d.x1 + 1) / 2, (d.y0 + d.y1 + 1) / 2, 60);
      t.position.set(sx, sy);
      this.labels.push(t);
      this.addChild(t);
    }
  }

  update(zoom: number): void {
    const visible = zoom < 0.3;
    this.visible = visible;
    if (!visible) return;
    const s = Math.min(3.5, 0.55 / zoom);
    for (const t of this.labels) t.scale.set(s);
    this.alpha = Math.min(1, (0.3 - zoom) / 0.06);
  }
}
