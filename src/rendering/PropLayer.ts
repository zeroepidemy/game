import { Container, Graphics, GraphicsContext, Sprite, type Renderer as PixiRenderer, type Texture } from 'pixi.js';
import type { City } from '@/world/City';
import type { PropDef } from '@/world/types';
import { box, flat, iso, poly, shade } from './art/iso';

const TREE_GREENS = [
  [0x2f6e2c, 0x3f8f3a, 0x62b04f],
  [0x2a5f34, 0x3a7d45, 0x5aa062],
  [0x3a6e22, 0x538f2e, 0x86b84a],
  [0x6a3f6e, 0x8c5590, 0xc07cc4], // ipê roxo
  [0x8a7a1a, 0xc0a820, 0xf2d84a], // ipê amarelo
];
const CONTAINER_COLORS = [0xc0392b, 0x2e86c1, 0x27ae60, 0xd68910, 0x7d3c98, 0x839192, 0x1abc9c, 0xa04000];
const BOAT_COLORS = [0xf2f2f2, 0x2e86c1, 0xc0392b, 0xf2c040];

/**
 * Decorative props (trees, lamps, containers, cranes...). Rendering only.
 * Standing props share GraphicsContexts per variant (geometry uploaded once)
 * and are depth-sorted with buildings; flat props are drawn on the ground.
 */
export class PropLayer {
  private readonly standing: Graphics[] = [];
  private readonly glows: Sprite[] = [];
  private readonly contexts = new Map<string, GraphicsContext>();
  private glowLayer: Container | null = null;

  constructor(city: City, entityLayer: Container, flatLayer: Container, shadowAt: (x: number, y: number) => Graphics, glowLayer: Container, renderer: PixiRenderer) {
    this.glowLayer = glowLayer;
    const flatG = new Graphics();
    flatLayer.addChild(flatG);
    const glowTex = makeGlowTexture(renderer);
    for (const p of city.props) {
      if (p.kind === 'pool' || p.kind === 'court') {
        drawFlat(flatG, p);
        continue;
      }
      const ctx = this.context(p);
      const g = new Graphics(ctx);
      const [sx, sy] = iso(p.x, p.y);
      g.position.set(sx, sy);
      g.zIndex = p.x + p.y + (p.kind === 'boat' ? -2 : 0.3);
      g.cullable = true;
      entityLayer.addChild(g);
      this.standing.push(g);
      shadow(shadowAt(p.x, p.y), p);
      if (p.kind === 'lamp') {
        const s = new Sprite(glowTex);
        s.anchor.set(0.5);
        s.position.set(sx, sy);
        s.scale.set(1, 0.6);
        s.blendMode = 'add';
        s.alpha = 0;
        glowLayer.addChild(s);
        this.glows.push(s);
      }
    }
  }

  setAmbient(color: number, night: number): void {
    for (const g of this.standing) g.tint = color;
    const a = Math.max(0, night - 0.15) * 0.9;
    for (const s of this.glows) s.alpha = a;
    if (this.glowLayer) this.glowLayer.visible = a > 0.01;
  }

  private context(p: PropDef): GraphicsContext {
    const v = (p.variant ?? 0) % 8;
    const key = `${p.kind}:${p.kind === 'tree' ? v % TREE_GREENS.length : p.kind === 'container' || p.kind === 'boat' ? v : 0}`;
    let ctx = this.contexts.get(key);
    if (!ctx) {
      ctx = buildContext(p.kind, v);
      this.contexts.set(key, ctx);
    }
    return ctx;
  }
}

function buildContext(kind: PropDef['kind'], v: number): GraphicsContext {
  const c = new GraphicsContext();
  switch (kind) {
    case 'tree': {
      const [dark, mid, light] = TREE_GREENS[v % TREE_GREENS.length];
      c.rect(-1.5, -12, 3, 12).fill(0x6a4a2e);
      c.circle(0, -18, 10).fill(dark);
      c.circle(-4, -21, 7.5).fill(mid);
      c.circle(4, -19, 7).fill(mid);
      c.circle(-2, -24, 5.5).fill(light);
      c.circle(3, -25, 3).fill(light);
      break;
    }
    case 'palm': {
      c.moveTo(0, 0).quadraticCurveTo(-3, -14, 2, -28).stroke({ width: 3, color: 0x8a6a42 });
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const ex = 2 + Math.cos(a) * 13;
        const ey = -28 + Math.sin(a) * 5 + 4;
        c.moveTo(2, -28).quadraticCurveTo((2 + ex) / 2, -33, ex, ey).stroke({ width: 3, color: k % 2 ? 0x3f8f3a : 0x2f6e2c });
      }
      c.circle(2, -28, 2.5).fill(0x6a4a2e);
      break;
    }
    case 'bush':
      c.ellipse(0, -3, 7, 4.5).fill(0x3a7d35);
      c.ellipse(-2, -5, 4, 3).fill(0x5aa04a);
      c.circle(3, -4, 1.2).fill(0xf25c78);
      break;
    case 'bench': {
      const g = new Graphics(c);
      box(g, -0.15, -0.05, 0.3, 0.1, 0, 3, 0x8a5a32);
      break;
    }
    case 'fountain':
      c.ellipse(0, 0, 26, 13).fill(0xcfc8b8);
      c.ellipse(0, 0, 22, 11).fill(0x4fa3c8);
      c.ellipse(-4, -2, 10, 4).fill({ color: 0xbfe6f5, alpha: 0.5 });
      c.rect(-2, -14, 4, 14).fill(0xcfc8b8);
      c.ellipse(0, -14, 7, 3).fill(0xcfc8b8);
      c.moveTo(0, -14).quadraticCurveTo(-6, -22, -10, -6).moveTo(0, -14).quadraticCurveTo(6, -22, 10, -6).stroke({ width: 1.5, color: 0xdff4ff, alpha: 0.8 });
      break;
    case 'tank': {
      c.rect(-14, -26, 28, 26).fill(0xd8dcdf);
      c.rect(6, -26, 8, 26).fill(0xaab0b5);
      c.ellipse(0, 0, 14, 6).fill(0xaab0b5);
      c.ellipse(0, -26, 14, 6).fill(0xeef1f3);
      c.rect(-14, -14, 28, 3).fill(0xc8463a);
      break;
    }
    case 'container': {
      const g = new Graphics(c);
      const col = CONTAINER_COLORS[v % CONTAINER_COLORS.length];
      box(g, -0.45, -0.2, 0.9, 0.4, 0, 9, col, shade(col, 1.15));
      break;
    }
    case 'crane': {
      const g = new Graphics(c);
      // Legs, cabin, boom over the water.
      for (const [dx, dy] of [[-0.5, -0.5], [0.4, -0.5], [-0.5, 0.4], [0.4, 0.4]] as const) box(g, dx, dy, 0.1, 0.1, 0, 46, 0xd8a020);
      box(g, -0.55, -0.55, 1.1, 1.1, 46, 6, 0xc0392b, 0xe0503a);
      box(g, -0.3, -0.25, 0.6, 0.5, 52, 10, 0xf2c040);
      poly(g, [[-1.8, -0.05, 58], [3.2, -0.05, 58], [3.2, 0.05, 62], [-1.8, 0.05, 62]], 0xd8a020);
      const [hx, hy] = iso(2.8, 0, 58);
      g.moveTo(hx, hy).lineTo(hx, hy + 30).stroke({ width: 1, color: 0x333333 });
      break;
    }
    case 'lamp':
      c.rect(-0.8, -26, 1.6, 26).fill(0x4a4e54);
      c.moveTo(0, -26).lineTo(5, -28).stroke({ width: 1.5, color: 0x4a4e54 });
      c.ellipse(6, -27, 3, 1.5).fill(0xfff2c0);
      break;
    case 'boat': {
      const col = BOAT_COLORS[v % BOAT_COLORS.length];
      c.poly([-16, -2, 14, -2, 18, -6, 10, 4, -14, 4]).fill(col);
      c.poly([-16, -2, 14, -2, 10, 4, -14, 4]).fill(shade(col, 0.75));
      c.rect(-6, -10, 10, 8).fill(0xf2f2f2);
      c.rect(-4, -8, 6, 3).fill(0x3c5566);
      c.ellipse(0, 6, 20, 4).fill({ color: 0xffffff, alpha: 0.25 });
      break;
    }
    case 'pool':
    case 'court':
      break;
  }
  return c;
}

function drawFlat(g: Graphics, p: PropDef): void {
  if (p.kind === 'pool') {
    flat(g, p.x - 0.55, p.y - 0.35, 1.1, 0.7, 0xe6e1d6);
    flat(g, p.x - 0.45, p.y - 0.27, 0.9, 0.54, 0x3fb0d8);
    flat(g, p.x - 0.4, p.y - 0.22, 0.4, 0.2, 0x8fe0f5, 0, 0.6);
  } else {
    // Sports court (quadra).
    flat(g, p.x - 1.3, p.y - 0.75, 2.6, 1.5, 0x3f8f6f);
    flat(g, p.x - 1.15, p.y - 0.6, 2.3, 1.2, 0x4fa37f);
    const [ax, ay] = iso(p.x, p.y - 0.6);
    const [bx, by] = iso(p.x, p.y + 0.6);
    g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 1.5, color: 0xffffff, alpha: 0.85 });
    const [cx, cy] = iso(p.x, p.y);
    g.ellipse(cx, cy, 9, 4.5).stroke({ width: 1.5, color: 0xffffff, alpha: 0.85 });
  }
}

function shadow(g: Graphics, p: PropDef): void {
  const [sx, sy] = iso(p.x + 0.25, p.y - 0.1);
  if (p.kind === 'tree') g.ellipse(sx + 4, sy, 13, 6).fill(0x000000);
  else if (p.kind === 'palm') g.ellipse(sx + 8, sy - 2, 12, 5).fill(0x000000);
  else if (p.kind === 'tank') g.ellipse(sx + 8, sy, 18, 8).fill(0x000000);
  else if (p.kind === 'crane') g.ellipse(sx + 20, sy, 30, 10).fill(0x000000);
}

function makeGlowTexture(renderer: PixiRenderer): Texture {
  const g = new Graphics();
  for (let k = 10; k >= 1; k--) g.circle(0, 0, k * 4).fill({ color: 0xffcf7a, alpha: 0.07 });
  return renderer.generateTexture({ target: g, resolution: 1 });
}
