import { Container, Graphics } from 'pixi.js';
import type { CityBuilding } from '@/world/City';
import { gridToScreen, type Point } from '@/world/Isometric';
import { PALETTE } from './palette';
import { drawBuilding, type BuildingArt } from './art/buildingArt';
import { multiply } from './art/color';

/** Visual condition of a building; maps from simulation state. */
export type BuildingVisualState = 'normal' | 'crisis' | 'infected' | 'abandoned' | 'damaged';

const STATE_TINT: Record<BuildingVisualState, number> = {
  normal: 0xffffff,
  crisis: 0xffe0c8,
  infected: 0xc8e8a8,
  abandoned: 0x9a9a9a,
  damaged: 0xb08878,
};

/**
 * One building: detailed procedural art drawn once into a Graphics; state
 * changes only swap tints and toggle overlays (cheap on mobile).
 */
export class BuildingView extends Container {
  readonly building: CityBuilding;
  readonly art: BuildingArt;
  /** Hit polygon in world space (flat array x0,y0,x1,y1,...). */
  readonly hitPolygon: number[];
  private readonly body = new Graphics();
  private readonly lights = new Graphics();
  private readonly barricade = new Graphics();
  private readonly selection = new Graphics();
  private visualState: BuildingVisualState = 'normal';
  private ambient = 0xffffff;
  private night = 0;

  constructor(b: CityBuilding) {
    super();
    this.building = b;
    this.art = drawBuilding(b, this.body, this.lights);
    // Big static geometry: upload once, never re-batch on the CPU each frame.
    this.body.context.batchMode = 'no-batch';
    this.lights.context.batchMode = 'no-batch';
    const H = this.art.height;
    const top = gridToScreen({ x: b.x, y: b.y });
    const right = gridToScreen({ x: b.x + b.w, y: b.y });
    const bottom = gridToScreen({ x: b.x + b.w, y: b.y + b.h });
    const left = gridToScreen({ x: b.x, y: b.y + b.h });
    const up = (p: Point): Point => ({ x: p.x, y: p.y - H });
    const rt = up(top), rr = up(right), rl = up(left);

    // Barricade ring (shown when the building is fortified): sandbags + planks.
    const bar = this.barricade;
    bar.poly([top.x, top.y - 2, right.x + 5, right.y, bottom.x, bottom.y + 4, left.x - 5, left.y]).stroke({ width: 5, color: 0x7a5a32, alpha: 0.95 });
    bar.poly([top.x, top.y - 2, right.x + 5, right.y, bottom.x, bottom.y + 4, left.x - 5, left.y]).stroke({ width: 2, color: 0xe0b050, alpha: 0.95 });
    bar.visible = false;

    this.selection.poly([top.x, top.y, right.x, right.y, bottom.x, bottom.y, left.x, left.y]).fill({ color: PALETTE.selection, alpha: 0.25 });
    this.selection.poly([top.x, top.y, right.x, right.y, bottom.x, bottom.y, left.x, left.y]).stroke({ width: 3, color: PALETTE.selection });
    this.selection.poly([rl.x, rl.y, rt.x, rt.y, rr.x, rr.y]).stroke({ width: 2, color: PALETTE.selection, alpha: 0.8 });
    this.selection.visible = false;

    this.lights.alpha = 0;
    this.lights.visible = false;
    this.addChild(this.selection, this.barricade, this.body, this.lights);
    this.hitPolygon = [rt.x, rt.y, rr.x, rr.y, right.x, right.y, bottom.x, bottom.y, left.x, left.y, rl.x, rl.y];
    // Depth: front-most corner of the footprint.
    this.zIndex = b.x + b.w + b.y + b.h;
    this.cullable = true;
  }

  setVisualState(state: BuildingVisualState): void {
    if (state === this.visualState) return;
    this.visualState = state;
    this.applyTint();
  }

  /** Day/night: ambient light color and 0..1 darkness. */
  setAmbient(color: number, night: number): void {
    if (color === this.ambient && night === this.night) return;
    this.ambient = color;
    this.night = night;
    this.applyTint();
  }

  private applyTint(): void {
    const s = this.visualState;
    this.body.tint = multiply(this.ambient, STATE_TINT[s]);
    const occupied = s === 'normal' ? 1 : s === 'crisis' ? 0.7 : s === 'infected' ? 0.35 : 0.05;
    this.lights.alpha = this.night * occupied;
    this.lights.visible = this.lights.alpha > 0.01;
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

export function pointInPolygon(x: number, y: number, poly: number[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i], yi = poly[i + 1];
    const xj = poly[j], yj = poly[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
