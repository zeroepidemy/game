import { Container, Graphics } from 'pixi.js';
import type { City } from '@/world/City';
import { gridToScreen } from '@/world/Isometric';

/**
 * Translucent district tint showing infection/domination at a glance.
 * Especially useful zoomed out, where individual agents are hidden.
 */
export class DistrictOverlay extends Container {
  private readonly shapes: Graphics[] = [];
  private readonly borders: Graphics[] = [];

  constructor(city: City) {
    super();
    for (const d of city.districts) {
      const pts = [
        gridToScreen({ x: d.x0, y: d.y0 }),
        gridToScreen({ x: d.x1 + 1, y: d.y0 }),
        gridToScreen({ x: d.x1 + 1, y: d.y1 + 1 }),
        gridToScreen({ x: d.x0, y: d.y1 + 1 }),
      ].flatMap((p) => [p.x, p.y]);
      const fill = new Graphics().poly(pts).fill(0xffffff);
      fill.alpha = 0;
      const border = new Graphics().poly(pts).stroke({ width: 3, color: 0xffffff, alpha: 0.9 });
      border.alpha = 0;
      this.shapes.push(fill);
      this.borders.push(border);
      this.addChild(fill, border);
    }
  }

  /** infection: 0..1 share of affected residents; dominated: zombie control. */
  setDistrict(id: number, infection: number, dominated: boolean, selected: boolean): void {
    const fill = this.shapes[id];
    fill.tint = dominated ? 0x3f9b2a : 0x7bd65a;
    fill.alpha = dominated ? 0.32 : Math.min(0.3, infection * 0.3);
    const border = this.borders[id];
    border.tint = dominated ? 0x7bd65a : 0xc8f04a;
    border.alpha = selected ? 0.9 : dominated ? 0.5 : 0;
  }
}
