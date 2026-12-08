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
import type { BuildingVisualState } from '@/rendering/BuildingView';
import { GestureController } from '@/ui/input/GestureController';
import { InfoPanel, row } from '@/ui/InfoPanel';
import { Toasts } from '@/ui/Toasts';
import { button, el, fmt, pct, setText } from '@/ui/dom';

export type GameFlow = 'choosing' | 'running';

/**
 * Composition root: wires simulation, loop, renderer, input and UI together.
 * Holds no gameplay rules itself.
 */
export class Game {
  readonly bus = new EventBus<GameEvents>();
  readonly loop: GameLoop;
  readonly sim: Simulation;
  readonly camera: Camera;
  flow: GameFlow = 'choosing';
  private readonly renderer = new Renderer();
  private agents: AgentLayer | null = null;
  private gestures: GestureController | null = null;
  private infoPanel: InfoPanel | null = null;
  private toasts = new Toasts();
  private selectedBuilding = -1;
  private selectedDistrict = -1;
  private prevX: Float32Array;
  private prevY: Float32Array;
  private uiTimer = 0;
  private uiFrame = 0;
  private worldTimer = 0;
  private hud: Record<string, HTMLElement> = {};
  private hint: HTMLElement | null = null;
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
    this.wireSimEvents();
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
      this.loop.advance(ticker.deltaMS);
      this.gestures?.update(ticker.deltaMS);
      this.renderer.applyCamera(this.camera);
      const alpha = this.loop.paused ? 1 : Math.min(1, this.loop.alpha);
      this.agents?.update(this.sim.pop, this.prevX, this.prevY, alpha, this.camera);
      if (this.sim.tick !== lastTick) {
        lastTick = this.sim.tick;
        this.agents?.updateCrowds(this.sim.pop, this.camera);
      }
      this.worldTimer += ticker.deltaMS;
      if (this.worldTimer >= 400) {
        this.worldTimer = 0;
        this.refreshWorldVisuals();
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

  /** Patient zero: start the outbreak in a building. */
  startOutbreak(buildingId: number): void {
    if (this.flow !== 'choosing') return;
    const n = this.sim.seedInfection(buildingId, 3);
    if (n === 0) {
      this.toasts.show('Ninguém por perto para infectar aqui. Escolha outro prédio.', 'danger');
      return;
    }
    this.flow = 'running';
    if (this.hint) this.hint.hidden = true;
    this.infoPanel?.refresh();
  }

  private wireSimEvents(): void {
    const b = this.sim.bus;
    const city = this.sim.city;
    b.on('infection:seeded', ({ building }) =>
      this.toasts.show(`Paciente zero em ${city.buildings[building].name}. A NECROSE começou.`),
    );
    b.on('infection:firstSymptoms', () => this.toasts.show('Primeiros sintomas: febre e confusão se espalham.', 'human'));
    b.on('infection:firstZombie', () => this.toasts.show('O primeiro morto se levantou!', 'danger'));
    b.on('building:barricadeBroken', ({ building }) =>
      this.toasts.show(`Barricada rompida: ${city.buildings[building].name}`, 'danger'),
    );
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
      this.selectBuilding(building);
      return;
    }
    const g = screenToGrid(w);
    if (this.sim.city.inBounds(Math.floor(g.x), Math.floor(g.y))) this.selectDistrict(this.sim.city.districtOf(g.x, g.y));
    else this.clearSelection();
  }

  private clearSelection(): void {
    if (this.selectedBuilding >= 0) this.renderer.buildingViews[this.selectedBuilding]?.setSelected(false);
    this.selectedBuilding = -1;
    this.selectedDistrict = -1;
    this.infoPanel?.hide();
  }

  private selectBuilding(id: number): void {
    this.clearSelection();
    this.selectedBuilding = id;
    this.renderer.buildingViews[id]?.setSelected(true);
    const sim = this.sim;
    const b = sim.city.buildings[id];
    this.infoPanel?.show(() => {
      const nodes = [
        el('h3', '', b.name),
        row('Tipo', b.def.label),
        row('Bairro', sim.city.districts[b.district].name),
        row('Pessoas dentro', fmt(sim.bHumans[id])),
      ];
      if (this.flow === 'running') {
        nodes.push(row('Doentes visíveis', fmt(sim.bSymptomatic[id]), 'v warn'));
        nodes.push(row('Zumbis dentro', fmt(sim.bZombies[id]), 'v zombie'));
        if (sim.barricade[id] > 0) nodes.push(row('Barricada', fmt(sim.barricade[id])));
      } else {
        const start = button('Começar a infecção aqui', 'primary', () => this.startOutbreak(id));
        start.style.width = '100%';
        start.style.marginTop = '8px';
        nodes.push(start);
      }
      return nodes;
    });
  }

  private selectDistrict(id: number): void {
    this.clearSelection();
    this.selectedDistrict = id;
    const d = this.sim.city.districts[id];
    this.infoPanel?.show(() => {
      const s = this.sim.districtStats[id];
      return [
        el('h3', '', d.name),
        row('Moradores', fmt(s.residents)),
        row('Humanos presentes', fmt(s.humans), 'v human'),
        row('Infectados', fmt(s.carriers), 'v warn'),
        row('Zumbis', fmt(s.zombies), 'v zombie'),
        row('Contaminação', pct(this.districtInfection(id))),
      ];
    });
  }

  /** Share of a district's residents affected (carriers, zombies, dead). */
  private districtInfection(id: number): number {
    const s = this.sim.districtStats[id];
    return s.residents > 0 ? Math.min(1, (s.carriers + s.zombies + s.dead) / s.residents) : 0;
  }

  private refreshWorldVisuals(): void {
    const sim = this.sim;
    for (const view of this.renderer.buildingViews) {
      const id = view.building.id;
      let state: BuildingVisualState = 'normal';
      const d = sim.districtStats[view.building.district];
      if (sim.bZombies[id] > 0) state = 'infected';
      else if (sim.barricade[id] > 0 || sim.bSymptomatic[id] > 0) state = 'crisis';
      else if (sim.bHumans[id] === 0 && d.residents > 0 && d.humans / d.residents < 0.2) state = 'abandoned';
      view.setVisualState(state);
      view.setBarricaded(sim.barricade[id] > 0);
    }
    const overlay = this.renderer.districtOverlay;
    if (overlay) {
      for (let id = 0; id < sim.city.districts.length; id++) {
        overlay.setDistrict(id, this.districtInfection(id), false, id === this.selectedDistrict);
      }
    }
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
    stat('humans', 'Humanos', 'human');
    stat('carriers', 'Infectados', 'warn');
    stat('zombies', 'Zumbis', 'zombie');
    stat('dead', 'Mortos', '');
    top.append(r1, stats);

    this.hint = el('div', 'hint', 'Toque em um prédio para escolher o paciente zero');

    const bottom = el('div', 'bottom');
    this.infoPanel = new InfoPanel(() => this.clearSelection());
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
    root.append(top, this.hint, el('div', 'spacer'), bottom, this.toasts.root);
    this.setSpeed(1);
  }

  private refreshHud(fps: number): void {
    const sim = this.sim;
    const m = sim.minuteOfDay;
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    setText(this.hud.clock, `Dia ${sim.day} · ${hh}:${mm}`);
    setText(this.hud.fps, `${Math.round(fps)} fps`);
    setText(this.hud.humans, fmt(sim.totalHumans()));
    setText(this.hud.carriers, fmt(sim.totalCarriers()));
    setText(this.hud.zombies, fmt(sim.totalZombies()));
    setText(this.hud.dead, fmt(sim.totalDead()));
    // Panel content is rebuilt at 1 Hz so buttons inside stay tappable.
    if (++this.uiFrame % 4 === 0) this.infoPanel?.refresh();
  }
}
