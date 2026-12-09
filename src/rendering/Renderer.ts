import { Application, Container, CullerPlugin, Graphics, extensions } from 'pixi.js';
import { GAME_CONFIG } from '@/data/config';
import type { City } from '@/world/City';
import type { Camera } from '@/world/Camera';
import { gridToScreen } from '@/world/Isometric';
import { Chunks, GroundView } from './GroundView';
import { BuildingView } from './BuildingView';
import { DistrictOverlay } from './DistrictOverlay';
import { PropLayer } from './PropLayer';
import { drawBuildingShadows } from './ShadowView';
import { SmokeFx } from './SmokeFx';
import { DistrictLabels } from './DistrictLabels';
import { ambientAt } from './DayNight';

extensions.add(CullerPlugin);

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
  /** Additive light pools (street lamps at night). */
  readonly glowLayer = new Container();
  readonly labelLayer = new Container();
  readonly buildingViews: BuildingView[] = [];
  districtOverlay: DistrictOverlay | null = null;
  props: PropLayer | null = null;
  smoke: SmokeFx | null = null;
  labels: DistrictLabels | null = null;
  private ambientKey = -1;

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
    this.world.addChild(this.groundLayer, this.glowLayer, this.overlayLayer, this.entityLayer, this.fxLayer, this.labelLayer);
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
    const flatProps = new Container();
    const shadows = new Container();
    shadows.alpha = 0.2;
    const shadowChunks = new Chunks(city.width, city.height);
    this.groundLayer.addChild(flatProps, shadows);
    this.districtOverlay = new DistrictOverlay(city);
    this.groundLayer.addChild(this.districtOverlay);
    for (const b of city.buildings) {
      const view = new BuildingView(b);
      this.buildingViews.push(view);
      this.entityLayer.addChild(view);
    }
    const shadowAt = (x: number, y: number): Graphics => shadowChunks.at(x, y);
    drawBuildingShadows(shadowAt, city.buildings, this.buildingViews.map((v) => v.art.height));
    this.props = new PropLayer(city, this.entityLayer, flatProps, shadowAt, this.glowLayer, this.app.renderer);
    for (const g of shadowChunks.list()) shadows.addChild(g);
    this.smoke = new SmokeFx(this.fxLayer, this.buildingViews.flatMap((v) => v.art.smoke), this.app.renderer);
    this.labels = new DistrictLabels(city);
    this.labelLayer.addChild(this.labels);
  }

  /** Drop to 1x pixel density (called by the adaptive quality loop). */
  lowerResolution(): void {
    if (this.app.renderer.resolution <= 1) return;
    this.app.renderer.resolution = 1;
  }

  /** Current ambient tint (day/night), for layers owned elsewhere (cars, agents). */
  ambient = 0xffffff;
  night = 0;

  /** Day/night lighting. Cheap when the minute bucket has not changed. */
  setTimeOfDay(minute: number): void {
    const key = Math.floor(minute / 5);
    if (key === this.ambientKey) return;
    this.ambientKey = key;
    const { color, night } = ambientAt(minute);
    this.ambient = color;
    this.night = night;
    this.groundLayer.tint = color;
    for (const v of this.buildingViews) v.setAmbient(color, night);
    this.props?.setAmbient(color, night);
    this.app.renderer.background.color = night > 0.5 ? 0x070a12 : 0x0d1014;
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
