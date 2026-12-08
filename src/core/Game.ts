import { EventBus } from './EventBus';
import { GameLoop } from './GameLoop';
import { createInitialState, type GameState } from './GameState';
import type { GameEvents } from './events';
import { GAME_CONFIG } from '@/data/config';
import { TEST_CITY } from '@/data/cities/testCity';
import { City } from '@/world/City';
import { Camera } from '@/world/Camera';
import { gridToScreen } from '@/world/Isometric';
import { Renderer } from '@/rendering/Renderer';
import { GestureController } from '@/ui/input/GestureController';
import { InfoPanel, row } from '@/ui/InfoPanel';
import { button, el, setText } from '@/ui/dom';

/**
 * Composition root: wires state, loop, renderer, input and UI together.
 * Holds no gameplay rules itself.
 */
export class Game {
  readonly bus = new EventBus<GameEvents>();
  readonly state: GameState;
  readonly loop: GameLoop;
  readonly city = new City(TEST_CITY);
  readonly camera = new Camera(Renderer.cityBounds(this.city));
  private readonly renderer = new Renderer();
  private gestures: GestureController | null = null;
  private infoPanel: InfoPanel | null = null;
  private selectedBuilding = -1;
  private fpsEl: HTMLElement | null = null;
  private fpsTimer = 0;

  constructor(seed = TEST_CITY.seed) {
    this.state = createInitialState(seed);
    this.loop = new GameLoop({
      stepMs: GAME_CONFIG.simulation.stepMs,
      maxStepsPerFrame: GAME_CONFIG.simulation.maxStepsPerFrame,
      update: (_dt, tick) => {
        this.state.tick = tick + 1;
        this.bus.emit('sim:tick', { tick: this.state.tick });
      },
    });
  }

  async start(stage: HTMLElement, hudRoot: HTMLElement): Promise<void> {
    await this.renderer.init(stage);
    this.renderer.buildCity(this.city);
    this.buildHud(hudRoot);

    this.camera.setViewport(this.renderer.screenWidth, this.renderer.screenHeight);
    this.recenter();
    this.renderer.app.renderer.on('resize', (w: number, h: number) => this.camera.setViewport(w, h));

    this.gestures = new GestureController(stage, this.camera, {
      onTap: (x, y) => this.handleTap(x, y),
    });

    this.state.phase = 'playing';
    this.renderer.app.ticker.add((ticker) => {
      this.loop.advance(ticker.deltaMS);
      this.gestures?.update(ticker.deltaMS);
      this.renderer.applyCamera(this.camera);
      this.fpsTimer += ticker.deltaMS;
      if (this.fpsTimer >= 500) {
        this.fpsTimer = 0;
        if (this.fpsEl) setText(this.fpsEl, `${Math.round(ticker.FPS)} fps`);
        this.infoPanel?.refresh();
      }
    });
  }

  private recenter(): void {
    const c = gridToScreen({ x: this.city.width / 2, y: this.city.height / 2 });
    const b = Renderer.cityBounds(this.city);
    const fit = Math.min(this.renderer.screenWidth / (b.maxX - b.minX), this.renderer.screenHeight / (b.maxY - b.minY));
    this.camera.minZoom = Math.min(0.35, fit * 0.9);
    this.camera.zoom = Math.max(fit, Math.min(0.45, this.renderer.screenWidth / 1200));
    this.camera.centerOn(c.x, c.y);
  }

  private handleTap(sx: number, sy: number): void {
    const w = this.camera.screenToWorld({ x: sx, y: sy });
    // Convert from camera world space to the renderer's world container space (identical here).
    const id = this.renderer.pickBuilding(w.x, w.y);
    this.select(id);
  }

  private select(id: number): void {
    if (this.selectedBuilding >= 0) this.renderer.buildingViews[this.selectedBuilding]?.setSelected(false);
    this.selectedBuilding = id;
    if (id < 0) {
      this.infoPanel?.hide();
      return;
    }
    this.renderer.buildingViews[id]?.setSelected(true);
    const b = this.city.buildings[id];
    this.infoPanel?.show(() => [
      el('h3', '', b.name),
      row('Tipo', b.def.label),
      row('Bairro', this.city.districts[b.district].name),
      row('Andares', String(b.floors)),
    ]);
  }

  private buildHud(root: HTMLElement): void {
    root.replaceChildren();
    const top = el('div', 'bar top');
    const r1 = el('div', 'top-row');
    this.fpsEl = el('span', 'muted');
    r1.append(
      el('span', 'title', GAME_CONFIG.title.toUpperCase()),
      el('span', 'muted', this.city.name),
      el('span', 'grow'),
      this.fpsEl,
    );
    top.append(r1);

    const bottom = el('div', 'bottom');
    this.infoPanel = new InfoPanel(() => this.select(-1));
    const controls = el('div', 'controls');
    controls.append(button('Centralizar', 'small', () => this.recenter()));
    bottom.append(this.infoPanel.root, controls);

    root.append(top, el('div', 'spacer'), bottom);
  }
}
