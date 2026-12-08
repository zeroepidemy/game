import { Container, Graphics, Sprite, type Renderer as PixiRenderer, type Texture } from 'pixi.js';
import type { HumanResistance } from '@/simulation/HumanResistance';
import { gridToScreen } from '@/world/Isometric';

/** Police / military units and their shot tracers. */
export class UnitLayer {
  private readonly pool: Sprite[] = [];
  private readonly police: Texture;
  private readonly military: Texture;
  private readonly tracers = new Graphics();

  constructor(
    private readonly entityLayer: Container,
    fxLayer: Container,
    renderer: PixiRenderer,
  ) {
    this.police = renderer.generateTexture({
      target: new Graphics().circle(5, 4, 3.5).fill(0x1c3f8c).roundRect(1.5, 7, 7, 10, 2).fill(0x3d6fd9).rect(2, 7, 6, 2).fill(0xffffff),
      resolution: 4,
      antialias: true,
    });
    this.military = renderer.generateTexture({
      target: new Graphics().circle(6, 4, 4).fill(0x3a4026).roundRect(1.5, 7.5, 9, 11, 2).fill(0x6b7348),
      resolution: 4,
      antialias: true,
    });
    fxLayer.addChild(this.tracers);
  }

  update(resistance: HumanResistance): void {
    let k = 0;
    for (const u of resistance.units) {
      let s = this.pool[k];
      if (!s) {
        s = new Sprite(this.police);
        s.anchor.set(0.5, 1);
        this.pool.push(s);
        this.entityLayer.addChild(s);
      }
      s.visible = true;
      s.texture = u.type === 'military' ? this.military : this.police;
      const p = gridToScreen({ x: u.x, y: u.y });
      s.position.set(p.x, p.y);
      s.zIndex = u.x + u.y;
      k++;
    }
    for (; k < this.pool.length; k++) this.pool[k].visible = false;
  }

  /** Draw tracers for shots fired this tick (call on sim ticks). */
  drawShots(resistance: HumanResistance): void {
    const g = this.tracers;
    g.clear();
    for (const s of resistance.shots) {
      const a = gridToScreen({ x: s.fromX, y: s.fromY });
      const b = gridToScreen({ x: s.toX, y: s.toY });
      g.moveTo(a.x, a.y - 8).lineTo(b.x, b.y - 6);
    }
    if (resistance.shots.length > 0) g.stroke({ width: 1.5, color: 0xfff1a8, alpha: 0.9 });
  }
}
