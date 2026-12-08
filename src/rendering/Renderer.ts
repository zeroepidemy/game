import { Application, Container, Graphics } from 'pixi.js';
import { GAME_CONFIG } from '@/data/config';
import { gridToScreen } from '@/world/Isometric';

/**
 * Owns the PixiJS application. The only module (with its children in
 * src/rendering/) allowed to import pixi.js. Simulation never touches it.
 */
export class Renderer {
  readonly app = new Application();
  readonly world = new Container();
  private static readonly CHECK_GRID_SIZE = 8;

  async init(host: HTMLElement): Promise<void> {
    await this.app.init({
      resizeTo: host,
      background: GAME_CONFIG.render.backgroundColor,
      antialias: false, // cheaper on mobile GPUs; isometric art is pixel-aligned
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, GAME_CONFIG.render.maxResolution),
      preference: 'webgl',
      powerPreference: 'high-performance',
    });
    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.world);
    this.drawRendererCheck();
    this.centerWorld();
    this.app.renderer.on('resize', () => this.centerWorld());
  }

  get rendererName(): string {
    return this.app.renderer.name;
  }

  private centerWorld(): void {
    // Center the test grid's middle tile on screen.
    const mid = gridToScreen({ x: Renderer.CHECK_GRID_SIZE / 2, y: Renderer.CHECK_GRID_SIZE / 2 });
    this.world.position.set(this.app.screen.width / 2 - mid.x, this.app.screen.height / 2 - mid.y);
  }

  /**
   * Phase 00 smoke test: a small isometric tile grid proving the renderer,
   * projection math and resize handling work. Replaced by the city in Phase 01.
   */
  private drawRendererCheck(): void {
    const size = Renderer.CHECK_GRID_SIZE;
    const g = new Graphics();
    for (let x = 0; x < size; x++) {
      for (let y = 0; y < size; y++) {
        const p = gridToScreen({ x, y });
        const shade = (x + y) % 2 === 0 ? 0x1d2630 : 0x232e3a;
        g.poly([p.x, p.y, p.x + 32, p.y + 16, p.x, p.y + 32, p.x - 32, p.y + 16])
          .fill(shade)
          .stroke({ width: 1, color: 0x2f3c4a });
      }
    }
    this.world.addChild(g);
  }

  destroy(): void {
    this.app.destroy(true, { children: true });
  }
}
