import { Application, Container } from 'pixi.js';
import { GAME_CONFIG } from '@/data/config';
import type { City } from '@/world/City';
import type { Camera } from '@/world/Camera';
import { gridToScreen } from '@/world/Isometric';
import { GroundView } from './GroundView';
import { BuildingView } from './BuildingView';
import { DistrictOverlay } from './DistrictOverlay';

/**
 * Owns the PixiJS application and the world scene graph.
 * Only src/rendering/ imports pixi.js. Reads simulation state; never mutates it.
 */
export class Renderer {
  readonly app = new Application();
  /** World container: transformed by the camera. */
  readonly world = new Container();
  readonly groundLayer = new Container();
  readonly overlayLayer = new Container();
  /** Depth-sorted layer for buildings and agents. */
  readonly entityLayer = new Container();
  readonly fxLayer = new Container();
  readonly buildingViews: BuildingView[] = [];
  districtOverlay: DistrictOverlay | null = null;

  async init(host: HTMLElement): Promise<void> {
    await this.app.init({
      resizeTo: host,
      background: GAME_CONFIG.render.backgroundColor,
      antialias: false,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, GAME_CONFIG.render.maxResolution),
      preference: 'webgl',
      powerPreference: 'high-performance',
    });
    host.appendChild(this.app.canvas);
    this.entityLayer.sortableChildren = true;
    this.world.addChild(this.groundLayer, this.overlayLayer, this.entityLayer, this.fxLayer);
    this.app.stage.addChild(this.world);
  }

  get rendererName(): string {
    return this.app.renderer.name;
  }

  get screenWidth(): number {
    return this.app.screen.width;
  }

  get screenHeight(): number {
    return this.app.screen.height;
  }

  buildCity(city: City): void {
    this.groundLayer.removeChildren();
    this.entityLayer.removeChildren();
    this.buildingViews.length = 0;
    this.groundLayer.addChild(new GroundView(city));
    this.districtOverlay = new DistrictOverlay(city);
    this.groundLayer.addChild(this.districtOverlay);
    for (const b of city.buildings) {
      const view = new BuildingView(b);
      this.buildingViews.push(view);
      this.entityLayer.addChild(view);
    }
  }

  applyCamera(camera: Camera): void {
    this.world.scale.set(camera.zoom);
    this.world.position.set(
      camera.viewportWidth / 2 - camera.x * camera.zoom,
      camera.viewportHeight / 2 - camera.y * camera.zoom,
    );
  }

  /** Front-most building under a world-space point, or -1. */
  pickBuilding(worldX: number, worldY: number): number {
    let best = -1;
    let bestDepth = -Infinity;
    for (const v of this.buildingViews) {
      if (v.zIndex > bestDepth && v.hitTest(worldX, worldY)) {
        best = v.building.id;
        bestDepth = v.zIndex;
      }
    }
    return best;
  }

  /** World-space bounds of the projected city (for camera clamping). */
  static cityBounds(city: City): { minX: number; minY: number; maxX: number; maxY: number } {
    const top = gridToScreen({ x: 0, y: 0 });
    const right = gridToScreen({ x: city.width, y: 0 });
    const bottom = gridToScreen({ x: city.width, y: city.height });
    const left = gridToScreen({ x: 0, y: city.height });
    return { minX: left.x, minY: top.y - 100, maxX: right.x, maxY: bottom.y };
  }

  destroy(): void {
    this.app.destroy(true, { children: true });
  }
}
