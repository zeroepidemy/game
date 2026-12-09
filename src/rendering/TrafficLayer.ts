import { Container, Graphics, GraphicsContext, Sprite, type Renderer as PixiRenderer, type Texture } from 'pixi.js';
import { CarKind, DIR_X, DIR_Y, type Traffic } from '@/world/Traffic';
import type { Camera } from '@/world/Camera';
import { box, faceRect, iso, leftFace, rightFace } from './art/iso';
import { multiply } from './art/color';

const LANE = 0.22;
const LIGHT_COLORS = { green: 0x3cff6a, yellow: 0xffc830, red: 0xff3a3a } as const;

interface Pole {
  lamp: Graphics;
  tile: number;
  horizontal: boolean;
  state: string;
}

/** Cars (pooled sprites) and traffic lights. */
export class TrafficLayer {
  private readonly pool: Sprite[] = [];
  private readonly textures: Record<number, { tex: Texture; ax: number; ay: number }>;
  private readonly poles: Pole[] = [];
  private readonly poleGraphics: Graphics[] = [];
  private ambient = 0xffffff;

  constructor(
    private readonly traffic: Traffic,
    private readonly entityLayer: Container,
    renderer: PixiRenderer,
  ) {
    this.textures = {
      [CarKind.Sedan]: makeTexture(renderer, (g) => sedan(g)),
      [CarKind.Taxi]: makeTexture(renderer, (g) => sedan(g, true)),
      [CarKind.Bus]: makeTexture(renderer, (g) => bus(g)),
      [CarKind.Police]: makeTexture(renderer, (g) => sedan(g)),
    };
    const poleCtx = new GraphicsContext()
      .rect(-1, -24, 2, 24)
      .fill(0x3a3e44)
      .roundRect(-3.5, -33, 7, 11, 2)
      .fill(0x22252a);
    const city = traffic.city;
    for (const tile of traffic.intersections) {
      const x = tile % city.width;
      const y = (tile - x) / city.width;
      for (const [px, py, horizontal] of [[x + 1.1, y + 1.1, true], [x - 0.1, y - 0.1, false]] as const) {
        if (!city.isWalkable(Math.floor(px), Math.floor(py))) continue;
        const g = new Graphics(poleCtx);
        const [sx, sy] = iso(px, py);
        g.position.set(sx, sy);
        g.zIndex = px + py;
        g.cullable = true;
        const lamp = new Graphics().circle(0, -27.5, 2.4).fill(0xffffff);
        g.addChild(lamp);
        entityLayer.addChild(g);
        this.poleGraphics.push(g);
        this.poles.push({ lamp, tile, horizontal, state: '' });
      }
    }
  }

  setAmbient(color: number): void {
    this.ambient = color;
    for (const g of this.poleGraphics) g.tint = color;
  }

  update(camera: Camera): void {
    for (const p of this.poles) {
      const s = this.traffic.light(p.tile, p.horizontal);
      if (s !== p.state) {
        p.state = s;
        p.lamp.tint = LIGHT_COLORS[s];
      }
    }
    const rect = camera.visibleRect(60);
    const show = camera.zoom >= 0.22;
    let used = 0;
    if (show) {
      for (const car of this.traffic.cars) {
        const dx = DIR_X[car.dir];
        const dy = DIR_Y[car.dir];
        // Keep to the right lane.
        const gx = car.x - dy * LANE;
        const gy = car.y + dx * LANE;
        const [sx, sy] = iso(gx, gy);
        if (sx < rect.minX || sx > rect.maxX || sy < rect.minY || sy > rect.maxY) continue;
        const s = this.sprite(used++);
        const t = this.textures[car.kind];
        s.texture = t.tex;
        s.anchor.set(t.ax, t.ay);
        s.position.set(sx, sy);
        s.scale.x = dx !== 0 ? 1 : -1;
        s.rotation = car.wrecked ? ((car.id % 5) - 2) * 0.12 : 0;
        const body = car.kind === CarKind.Bus ? 0xffffff : car.color;
        s.tint = multiply(car.wrecked ? multiply(body, 0x7a6a60) : body, this.ambient);
        s.zIndex = gx + gy;
      }
    }
    for (let i = used; i < this.pool.length; i++) this.pool[i].visible = false;
  }

  private sprite(i: number): Sprite {
    let s = this.pool[i];
    if (!s) {
      s = new Sprite();
      this.pool.push(s);
      this.entityLayer.addChild(s);
    }
    s.visible = true;
    return s;
  }
}

function makeTexture(renderer: PixiRenderer, draw: (g: Graphics) => void): { tex: Texture; ax: number; ay: number } {
  const g = new Graphics();
  draw(g);
  const b = g.getLocalBounds();
  const tex = renderer.generateTexture({ target: g, resolution: 3, antialias: true });
  return { tex, ax: -b.x / b.width, ay: -b.y / b.height };
}

/** Car oriented along +x, centered on the ground origin. White body (tinted at runtime). */
function sedan(g: Graphics, taxi = false): void {
  box(g, -0.24, -0.12, 0.48, 0.24, 1.5, 4.5, 0xffffff);
  box(g, -0.12, -0.1, 0.24, 0.2, 6, 3.5, 0xf4f4f4);
  faceRect(g, leftFace(-0.12, -0.1, 0.24, 0.2), 0.02, 0.22, 6.5, 9, 0x3c4a58);
  faceRect(g, rightFace(-0.12, -0.1, 0.24, 0.2), 0.02, 0.18, 6.5, 9, 0x2c3844);
  // Wheels.
  for (const u of [0.08, 0.38]) faceRect(g, leftFace(-0.24, -0.12, 0.48, 0.24), u, u + 0.08, 0, 2.5, 0x1a1a1a);
  if (taxi) box(g, -0.04, -0.03, 0.08, 0.06, 9.5, 2, 0x222222);
}

function bus(g: Graphics): void {
  box(g, -0.42, -0.13, 0.84, 0.26, 1.5, 11, 0xffffff);
  const lf = leftFace(-0.42, -0.13, 0.84, 0.26);
  faceRect(g, lf, 0.05, 0.79, 6, 10, 0x3c4a58);
  faceRect(g, lf, 0, 0.84, 2.5, 4, 0xd8a020);
  for (const u of [0.1, 0.62]) faceRect(g, lf, u, u + 0.1, 0, 2.5, 0x1a1a1a);
  faceRect(g, rightFace(-0.42, -0.13, 0.84, 0.26), 0.03, 0.23, 6, 10, 0x2c3844);
}
