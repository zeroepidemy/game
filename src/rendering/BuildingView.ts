import { Container, Graphics } from 'pixi.js';
import type { CityBuilding } from '@/world/City';
import { gridToScreen, type Point } from '@/world/Isometric';
import { PALETTE, shade } from './palette';

export const FLOOR_HEIGHT = 9;

/** Visual condition of a building; maps from simulation state. */
export type BuildingVisualState = 'normal' | 'crisis' | 'infected' | 'abandoned' | 'damaged';

const STATE_TINT: Record<BuildingVisualState, number> = {
  normal: 0xffffff,
  crisis: 0xffd2b0,
  infected: 0xb8e09a,
  abandoned: 0x8a8a8a,
  damaged: 0xa07a6a,
};

/**
 * Extruded isometric box for one building. Geometry is built once; state
 * changes only swap tint and toggle a few overlays (cheap on mobile).
 */
export class BuildingView extends Container {
  readonly building: CityBuilding;
  /** Hit polygon in world space (flat array x0,y0,x1,y1,...). */
  readonly hitPolygon: number[];
  private readonly body = new Graphics();
  private readonly lights = new Graphics();
  private readonly barricade = new Graphics();
  private readonly selection = new Graphics();
  private visualState: BuildingVisualState = 'normal';

  constructor(b: CityBuilding) {
    super();
    this.building = b;
    const top = gridToScreen({ x: b.x, y: b.y });
    const right = gridToScreen({ x: b.x + b.w, y: b.y });
    const bottom = gridToScreen({ x: b.x + b.w, y: b.y + b.h });
    const left = gridToScreen({ x: b.x, y: b.y + b.h });
    const H = b.floors * FLOOR_HEIGHT + 6;
    const up = (p: Point): Point => ({ x: p.x, y: p.y - H });

    const wall = b.def.color;
    const g = this.body;
    // Left face (darker), right face (mid), roof (light).
    g.poly([left.x, left.y, bottom.x, bottom.y, bottom.x, bottom.y - H, left.x, left.y - H]).fill(shade(wall, 0.72));
    g.poly([bottom.x, bottom.y, right.x, right.y, right.x, right.y - H, bottom.x, bottom.y - H]).fill(shade(wall, 0.88));
    const rt = up(top), rr = up(right), rb = up(bottom), rl = up(left);
    g.poly([rt.x, rt.y, rr.x, rr.y, rb.x, rb.y, rl.x, rl.y]).fill(b.def.roofColor);
    g.poly([rt.x, rt.y, rr.x, rr.y, rb.x, rb.y, rl.x, rl.y]).stroke({ width: 1, color: shade(b.def.roofColor, 0.7) });
    drawRoofDetail(g, b, rt, rb);

    // Windows (static) on both visible faces.
    drawWindows(this.lights, left, bottom, b.floors, b.w > 1 ? b.w * 2 - 1 : 1);
    drawWindows(this.lights, bottom, right, b.floors, b.h > 1 ? b.h * 2 - 1 : 1);

    // Barricade ring (shown when the building is fortified).
    this.barricade
      .poly([top.x, top.y - 2, right.x + 4, right.y, bottom.x, bottom.y + 3, left.x - 4, left.y])
      .stroke({ width: 3, color: 0xd9a441, alpha: 0.95 });
    this.barricade.visible = false;

    this.selection
      .poly([rt.x, rt.y, rr.x, rr.y, rb.x, rb.y, rl.x, rl.y])
      .stroke({ width: 3, color: PALETTE.selection });
    this.selection.visible = false;

    this.addChild(this.barricade, this.body, this.lights, this.selection);
    this.hitPolygon = [rt.x, rt.y, rr.x, rr.y, right.x, right.y, bottom.x, bottom.y, left.x, left.y, rl.x, rl.y];
    // Depth: front-most corner of the footprint.
    this.zIndex = b.x + b.w + b.y + b.h;
  }

  setVisualState(state: BuildingVisualState): void {
    if (state === this.visualState) return;
    this.visualState = state;
    this.body.tint = STATE_TINT[state];
    this.lights.alpha = state === 'normal' ? 1 : state === 'crisis' ? 0.6 : 0.15;
  }

  setBarricaded(on: boolean): void {
    this.barricade.visible = on;
  }

  setSelected(on: boolean): void {
    this.selection.visible = on;
  }

  hitTest(x: number, y: number): boolean {
    return pointInPolygon(x, y, this.hitPolygon);
  }
}

function drawWindows(g: Graphics, from: Point, to: Point, floors: number, columns: number): void {
  for (let f = 0; f < floors; f++) {
    const fy = 5 + f * FLOOR_HEIGHT + 3;
    for (let c = 0; c < columns; c++) {
      const t0 = (c + 0.25) / columns;
      const t1 = (c + 0.75) / columns;
      const ax = from.x + (to.x - from.x) * t0;
      const ay = from.y + (to.y - from.y) * t0;
      const bx = from.x + (to.x - from.x) * t1;
      const by = from.y + (to.y - from.y) * t1;
      const lit = ((c * 7 + f * 13 + Math.round(from.x)) % 5) !== 0;
      g.poly([ax, ay - fy, bx, by - fy, bx, by - fy - 4, ax, ay - fy - 4]).fill(lit ? PALETTE.window : PALETTE.windowDark);
    }
  }
}

function drawRoofDetail(g: Graphics, b: CityBuilding, rt: Point, rb: Point): void {
  const cx = (rt.x + rb.x) / 2;
  const cy = (rt.y + rb.y) / 2;
  if (b.def.medical) {
    g.rect(cx - 7, cy - 2, 14, 4).fill(0xd8333a);
    g.rect(cx - 2, cy - 7, 4, 14).fill(0xd8333a);
  } else if (b.def.police) {
    g.circle(cx, cy, 4).fill(0x4aa3ff);
  } else if (b.def.military) {
    g.poly([cx, cy - 6, cx + 10, cy, cx, cy + 6, cx - 10, cy]).fill(0x3a4026);
  } else if (b.def.transit) {
    g.circle(cx, cy, 5).fill(0xffffff);
    g.circle(cx, cy, 3).fill(b.def.roofColor);
  }
}

export function pointInPolygon(x: number, y: number, poly: number[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i], yi = poly[i + 1];
    const xj = poly[j], yj = poly[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
