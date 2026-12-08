import { clamp } from '@/utils/math';
import type { Point } from './Isometric';

export interface CameraBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Pure 2D camera over isometric world space (pixels of the projected map).
 * (x, y) is the world point at the center of the viewport.
 * Rendering applies: container.scale = zoom; container.position = viewport/2 - (x, y) * zoom.
 */
export class Camera {
  x = 0;
  y = 0;
  zoom = 1;
  viewportWidth = 1;
  viewportHeight = 1;

  constructor(
    public bounds: CameraBounds,
    public minZoom = 0.35,
    public maxZoom = 3,
  ) {}

  setViewport(width: number, height: number): void {
    this.viewportWidth = Math.max(1, width);
    this.viewportHeight = Math.max(1, height);
    this.clampPosition();
  }

  centerOn(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.clampPosition();
  }

  /** Pan by a screen-space delta (finger movement). */
  panByScreen(dx: number, dy: number): void {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
    this.clampPosition();
  }

  /** Zoom by a factor keeping the world point under screen (sx, sy) fixed. */
  zoomAt(factor: number, sx: number, sy: number): void {
    const before = this.screenToWorld({ x: sx, y: sy });
    this.zoom = clamp(this.zoom * factor, this.minZoom, this.maxZoom);
    const after = this.screenToWorld({ x: sx, y: sy });
    this.x += before.x - after.x;
    this.y += before.y - after.y;
    this.clampPosition();
  }

  screenToWorld(p: Point): Point {
    return {
      x: (p.x - this.viewportWidth / 2) / this.zoom + this.x,
      y: (p.y - this.viewportHeight / 2) / this.zoom + this.y,
    };
  }

  worldToScreen(p: Point): Point {
    return {
      x: (p.x - this.x) * this.zoom + this.viewportWidth / 2,
      y: (p.y - this.y) * this.zoom + this.viewportHeight / 2,
    };
  }

  /** World-space rectangle currently visible (with optional margin in world px). */
  visibleRect(margin = 0): CameraBounds {
    const hw = this.viewportWidth / 2 / this.zoom + margin;
    const hh = this.viewportHeight / 2 / this.zoom + margin;
    return { minX: this.x - hw, minY: this.y - hh, maxX: this.x + hw, maxY: this.y + hh };
  }

  private clampPosition(): void {
    this.x = clamp(this.x, this.bounds.minX, this.bounds.maxX);
    this.y = clamp(this.y, this.bounds.minY, this.bounds.maxY);
  }
}
