import { Container, Graphics, Sprite, type Renderer as PixiRenderer, type Texture } from 'pixi.js';

interface Puff {
  s: Sprite;
  age: number;
  life: number;
  vx: number;
}

/** Chimney smoke puffs (pooled sprites, cosmetic). */
export class SmokeFx {
  private readonly puffs: Puff[] = [];
  private readonly tex: Texture;
  private timer = 0;
  private k = 0;

  constructor(private readonly layer: Container, private readonly sources: [number, number][], renderer: PixiRenderer) {
    const g = new Graphics();
    for (let r = 8; r >= 2; r -= 2) g.circle(0, 0, r).fill({ color: 0xffffff, alpha: 0.18 });
    this.tex = renderer.generateTexture({ target: g, resolution: 1 });
  }

  /** @param dt seconds of simulated time (0 when paused). */
  update(dt: number, tint: number): void {
    if (dt > 0 && this.sources.length > 0) {
      this.timer += dt;
      while (this.timer > 0.25) {
        this.timer -= 0.25;
        const [x, y] = this.sources[this.k++ % this.sources.length];
        this.spawn(x, y);
      }
    }
    for (const p of this.puffs) {
      if (!p.s.visible) continue;
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        p.s.visible = false;
        continue;
      }
      p.s.y -= dt * 9;
      p.s.x += dt * p.vx;
      p.s.scale.set(0.6 + t * 1.8);
      p.s.alpha = 0.75 * (1 - t);
      p.s.tint = tint;
    }
  }

  private spawn(x: number, y: number): void {
    let p = this.puffs.find((q) => !q.s.visible);
    if (!p) {
      if (this.puffs.length > 120) return;
      const s = new Sprite(this.tex);
      s.anchor.set(0.5);
      this.layer.addChild(s);
      p = { s, age: 0, life: 4, vx: 0 };
      this.puffs.push(p);
    }
    p.s.visible = true;
    p.s.position.set(x, y);
    p.age = 0;
    p.life = 3.5 + ((x * 7 + this.k) % 10) / 10;
    p.vx = 6 + (this.k % 5);
  }
}
