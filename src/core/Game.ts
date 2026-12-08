import { EventBus } from './EventBus';
import { GameLoop, type SimulationSpeed } from './GameLoop';
import type { GameEvents } from './events';
import { GAME_CONFIG } from '@/data/config';
import { TEST_CITY } from '@/data/cities/testCity';
import { Simulation } from '@/simulation/Simulation';
import { Camera } from '@/world/Camera';
import { gridToScreen, screenToGrid } from '@/world/Isometric';
import { Renderer } from '@/rendering/Renderer';
import { AgentLayer } from '@/rendering/AgentLayer';
import { GestureController } from '@/ui/input/GestureController';
import { InfoPanel, row } from '@/ui/InfoPanel';
import { button, el, fmt, setText } from '@/ui/dom';

/**
 * Composition root: wires simulation, loop, renderer, input and UI together.
 * Holds no gameplay rules itself.
 */
export class Game {
  readonly bus = new EventBus<GameEvents>();
  readonly loop: GameLoop;
  readonly sim: Simulation;
  readonly camera: Camera;
  private readonly renderer = new Renderer();
  private agents: AgentLayer | null = null;
  private gestures: GestureController | null = null;
  private infoPanel: InfoPanel | null = null;
  private selectedBuilding = -1;
  private prevX: Float32Array;
  private prevY: Float32Array;
  private uiTimer = 0;
  private hud: Record<string, HTMLElement> = {};
  private speedButtons: HTMLButtonElement[] = [];

  constructor(seed = TEST_CITY.seed) {
    this.sim = new Simulation(TEST_CITY, seed);
    this.camera = new Camera(Renderer.cityBounds(this.sim.city));
    this.prevX = new Float32Array(this.sim.pop.x);
    this.prevY = new Float32Array(this.sim.pop.y);
    this.loop = new GameLoop({
      stepMs: GAME_CONFIG.simulation.stepMs,
      maxStepsPerFrame: GAME_CONFIG.simulation.maxStepsPerFrame,
      update: () => {
        this.prevX.set(this.sim.pop.x);
        this.prevY.set(this.sim.pop.y);
        this.sim.step();
        this.bus.emit('sim:tick', { tick: this.sim.tick });
      },
    });
  }

  async start(stage: HTMLElement, hudRoot: HTMLElement): Promise<void> {
    await this.renderer.init(stage);
    this.renderer.buildCity(this.sim.city);
    this.agents = new AgentLayer(this.renderer.entityLayer, this.renderer.overlayLayer, this.renderer.app.renderer);
    this.buildHud(hudRoot);

    this.camera.setViewport(this.renderer.screenWidth, this.renderer.screenHeight);
    this.recenter();
    this.renderer.app.renderer.on('resize', (w: number, h: number) => this.camera.setViewport(w, h));
    this.gestures = new GestureController(stage, this.camera, { onTap: (x, y) => this.handleTap(x, y) });

    let lastTick = -1;
    this.renderer.app.ticker.add((ticker) => {
      const steps = this.loop.advance(ticker.deltaMS);
      this.gestures?.update(ticker.deltaMS);
      this.renderer.applyCamera(this.camera);
      const alpha = this.loop.paused ? 1 : Math.min(1, this.loop.alpha);
      this.agents?.update(this.sim.pop, this.prevX, this.prevY, alpha, this.camera);
      if (steps > 0 || this.sim.tick !== lastTick) {
        lastTick = this.sim.tick;
        this.agents?.updateCrowds(this.sim.pop, this.camera);
      }
      this.uiTimer += ticker.deltaMS;
      if (this.uiTimer >= 250) {
        this.uiTimer = 0;
        this.refreshHud(ticker.FPS);
      }
    });
  }

  setSpeed(speed: SimulationSpeed): void {
    this.loop.setSpeed(speed);
    this.speedButtons.forEach((b, i) => b.classList.toggle('active', i === speed));
    this.bus.emit('sim:speed', { speed });
  }

  private recenter(): void {
    const city = this.sim.city;
    const c = gridToScreen({ x: city.width / 2, y: city.height / 2 });
    const b = Renderer.cityBounds(city);
    const fit = Math.min(this.renderer.screenWidth / (b.maxX - b.minX), this.renderer.screenHeight / (b.maxY - b.minY));
    this.camera.minZoom = Math.min(0.35, fit * 0.9);
    this.camera.zoom = Math.max(fit, Math.min(0.45, this.renderer.screenWidth / 1200));
    this.camera.centerOn(c.x, c.y);
  }

  private handleTap(sx: number, sy: number): void {
    const w = this.camera.screenToWorld({ x: sx, y: sy });
    const building = this.renderer.pickBuilding(w.x, w.y);
    if (building >= 0) {
      this.select(building);
      return;
    }
    const g = screenToGrid(w);
    if (this.sim.city.inBounds(Math.floor(g.x), Math.floor(g.y))) this.selectDistrict(this.sim.city.districtOf(g.x, g.y));
    else this.select(-1);
  }

  private selectDistrict(id: number): void {
    this.select(-1);
    const d = this.sim.city.districts[id];
    this.infoPanel?.show(() => {
      const s = this.sim.districtStats[id];
      return [
        el('h3', '', d.name),
        row('Moradores', fmt(s.residents)),
        row('Pessoas presentes', fmt(s.humans)),
        row('Prédios', String(this.sim.city.buildings.filter((b) => b.district === id).length)),
      ];
    });
  }

  private select(id: number): void {
    if (this.selectedBuilding >= 0) this.renderer.buildingViews[this.selectedBuilding]?.setSelected(false);
    this.selectedBuilding = id;
    if (id < 0) {
      this.infoPanel?.hide();
      return;
    }
    this.renderer.buildingViews[id]?.setSelected(true);
    const city = this.sim.city;
    const b = city.buildings[id];
    this.infoPanel?.show(() => [
      el('h3', '', b.name),
      row('Tipo', b.def.label),
      row('Bairro', city.districts[b.district].name),
      row('Pessoas dentro', fmt(this.sim.occupancy[id])),
    ]);
  }

  private buildHud(root: HTMLElement): void {
    root.replaceChildren();
    const top = el('div', 'bar top');
    const r1 = el('div', 'top-row');
    this.hud.clock = el('span', '');
    this.hud.fps = el('span', 'muted');
    r1.append(el('span', 'title', GAME_CONFIG.title.toUpperCase()), this.hud.clock, el('span', 'grow'), this.hud.fps);
    const stats = el('div', 'stats');
    const stat = (key: string, label: string, cls: string): void => {
      const s = el('div', 'stat');
      this.hud[key] = el('span', `v ${cls}`);
      s.append(el('span', 'k', label), this.hud[key]);
      stats.append(s);
    };
    stat('pop', 'População', 'human');
    stat('outside', 'Nas ruas', '');
    top.append(r1, stats);

    const bottom = el('div', 'bottom');
    this.infoPanel = new InfoPanel(() => this.select(-1));
    const controls = el('div', 'controls');
    const seg = el('div', 'seg');
    this.speedButtons = (['II', '1x', '2x', '3x'] as const).map((label, i) => {
      const b = button(label, '', () => this.setSpeed(i as SimulationSpeed));
      b.setAttribute('aria-label', i === 0 ? 'Pausar' : `Velocidade ${label}`);
      seg.append(b);
      return b;
    });
    controls.append(seg, el('span', 'grow'), button('Centralizar', 'small', () => this.recenter()));
    bottom.append(this.infoPanel.root, controls);
    root.append(top, el('div', 'spacer'), bottom);
    this.setSpeed(1);
  }

  private refreshHud(fps: number): void {
    const m = this.sim.minuteOfDay;
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    setText(this.hud.clock, `Dia ${this.sim.day} · ${hh}:${mm}`);
    setText(this.hud.fps, `${Math.round(fps)} fps`);
    const humans = this.sim.districtStats.reduce((a, s) => a + s.humans, 0);
    setText(this.hud.pop, fmt(humans));
    setText(this.hud.outside, fmt(this.sim.countOutside()));
    this.infoPanel?.refresh();
  }
}
