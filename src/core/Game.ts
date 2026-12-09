import { EventBus } from './EventBus';
import { GameLoop, type SimulationSpeed } from './GameLoop';
import type { GameEvents } from './events';
import { GAME_CONFIG } from '@/data/config';
import { PORTO_ESPERANCA } from '@/data/cities/portoEsperanca';
import type { AbilityId } from '@/data/evolutions/types';
import { Simulation } from '@/simulation/Simulation';
import { DISTRICT_STATE_LABEL } from '@/systems/TerritorySystem';
import { Camera } from '@/world/Camera';
import { gridToScreen, screenToGrid } from '@/world/Isometric';
import { Renderer } from '@/rendering/Renderer';
import { AgentLayer } from '@/rendering/AgentLayer';
import { UnitLayer } from '@/rendering/UnitLayer';
import { TrafficLayer } from '@/rendering/TrafficLayer';
import { BubbleLayer } from '@/rendering/BubbleLayer';
import { Traffic, trafficTarget } from '@/world/Traffic';
import type { BuildingVisualState } from '@/rendering/BuildingView';
import { GestureController } from '@/ui/input/GestureController';
import { InfoPanel, row } from '@/ui/InfoPanel';
import { Toasts } from '@/ui/Toasts';
import { Hud } from '@/ui/Hud';
import { EvolutionSheet } from '@/ui/EvolutionSheet';
import { DistrictSheet } from '@/ui/DistrictSheet';
import { button, el, fmt, pct, setText } from '@/ui/dom';
import { EndScreen, StartScreen } from '@/ui/Screens';
import { clearStorage, loadFromStorage, restore, saveToStorage, serialize } from '@/systems/SaveSystem';
import { AGENT_ZOOM_THRESHOLD } from '@/rendering/AgentLayer';

/** UI interaction mode. */
export type GameFlow = 'choosing' | 'running' | 'targeting';

/**
 * Composition root: wires simulation, loop, renderer, input and UI together.
 * Holds no gameplay rules itself (those live in src/simulation and src/systems).
 */
export class Game {
  readonly bus = new EventBus<GameEvents>();
  readonly loop: GameLoop;
  readonly sim: Simulation;
  readonly camera: Camera;
  flow: GameFlow = 'choosing';
  private readonly renderer = new Renderer();
  private agents: AgentLayer | null = null;
  private units: UnitLayer | null = null;
  private traffic: Traffic | null = null;
  private trafficLayer: TrafficLayer | null = null;
  private bubbleLayer: BubbleLayer | null = null;
  /** Ability waiting for a target building (targeting flow). */
  private targeting: AbilityId | null = null;
  private gestures: GestureController | null = null;
  private infoPanel: InfoPanel | null = null;
  private readonly toasts = new Toasts();
  private readonly hud = new Hud();
  private evolutionSheet: EvolutionSheet;
  private districtSheet: DistrictSheet;
  private selectedBuilding = -1;
  private selectedDistrict = -1;
  private prevX: Float32Array;
  private prevY: Float32Array;
  private uiTimer = 0;
  private uiFrame = 0;
  private worldTimer = 0;
  private hint: HTMLElement | null = null;
  private speedButtons: HTMLButtonElement[] = [];
  private evolveButton: HTMLButtonElement | null = null;
  private abilityButtons = new Map<AbilityId, HTMLButtonElement>();
  private abilityRow: HTMLElement | null = null;
  private hudRoot: HTMLElement | null = null;
  private readonly seed: string;
  private saveTimer = 0;
  private fpsSamples: number[] = [];

  constructor(seed = PORTO_ESPERANCA.seed) {
    this.seed = seed;
    this.sim = new Simulation(PORTO_ESPERANCA, seed);
    this.camera = new Camera(Renderer.cityBounds(this.sim.city));
    this.prevX = new Float32Array(this.sim.pop.x);
    this.prevY = new Float32Array(this.sim.pop.y);
    this.evolutionSheet = new EvolutionSheet(this.sim, (id) => this.buyEvolution(id));
    this.districtSheet = new DistrictSheet(this.sim);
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
    const pixi = this.renderer.app.renderer;
    this.agents = new AgentLayer(this.renderer.entityLayer, this.renderer.overlayLayer, pixi);
    this.units = new UnitLayer(this.renderer.entityLayer, this.renderer.fxLayer, pixi);
    this.traffic = new Traffic(this.sim.city, `${this.seed}:traffic`);
    this.trafficLayer = new TrafficLayer(this.traffic, this.renderer.entityLayer, pixi);
    this.bubbleLayer = new BubbleLayer(this.renderer.labelLayer, this.renderer.buildingViews);
    this.hudRoot = hudRoot;
    this.buildHud(hudRoot);
    this.showStartScreen();

    this.camera.setViewport(this.renderer.screenWidth, this.renderer.screenHeight);
    this.recenter();
    this.renderer.app.renderer.on('resize', (w: number, h: number) => this.camera.setViewport(w, h));
    this.gestures = new GestureController(stage, this.camera, { onTap: (x, y) => this.handleTap(x, y) });

    let lastTick = -1;
    this.renderer.app.ticker.add((ticker) => {
      this.loop.advance(ticker.deltaMS);
      this.gestures?.update(ticker.deltaMS);
      this.renderer.applyCamera(this.camera);
      this.updateAmbientLife(ticker.deltaMS / 1000);
      const alpha = this.loop.paused ? 1 : Math.min(1, this.loop.alpha);
      this.agents?.update(this.sim.pop, this.prevX, this.prevY, alpha, this.camera);
      this.units?.update(this.sim.resistance);
      if (this.sim.tick !== lastTick) {
        lastTick = this.sim.tick;
        this.agents?.updateCrowds(this.sim.pop, this.camera);
        this.units?.drawShots(this.sim.resistance);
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
        this.adaptQuality(ticker.FPS);
      }
      this.saveTimer += ticker.deltaMS;
      if (this.saveTimer >= 20000) {
        this.saveTimer = 0;
        this.save();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.save();
    });
    window.addEventListener('pagehide', () => this.save());
  }

  /** Day/night lighting, traffic, chimney smoke and labels (cosmetic, every frame). */
  private updateAmbientLife(realDt: number): void {
    const sim = this.sim;
    this.renderer.setTimeOfDay(sim.minuteOfDay + (this.loop.paused ? 0 : this.loop.alpha));
    const dt = realDt * Math.min(2, this.loop.speed);
    if (this.traffic && this.trafficLayer) {
      const started = sim.infection.started;
      const states = sim.territory.states;
      this.traffic.update(dt, {
        target: trafficTarget(sim.minuteOfDay, started ? sim.resistance.state.alert : 0),
        wreckRate: (d) => (!started ? 0 : states[d] === 'dominated' ? 0.08 : states[d] === 'collapsing' ? 0.03 : states[d] === 'active' ? 0.004 : 0),
      });
      this.trafficLayer.setAmbient(this.renderer.ambient);
      this.trafficLayer.update(this.camera);
    }
    this.renderer.smoke?.update(dt, this.renderer.ambient);
    this.bubbleLayer?.update(sim.bubbles.bubbles, sim.tick, this.loop.paused ? 0 : this.loop.alpha, this.camera, performance.now());
    this.renderer.labels?.update(this.camera.zoom);
  }

  /** Autosave (only once the outbreak has started). */
  save(): void {
    if (this.flow === 'choosing' || !this.sim.infection.started) return;
    saveToStorage(localStorage, serialize(this.sim, this.seed));
  }

  private showStartScreen(): void {
    const data = loadFromStorage(localStorage);
    const savedDay = data && data.seed === this.seed && data.populationCount === this.sim.pop.count ? Math.floor((data.tick + 360) / 1440) + 1 : null;
    const screen = new StartScreen(
      savedDay,
      () => {
        clearStorage(localStorage);
      },
      () => {
        if (!data) return;
        try {
          restore(this.sim, data);
          this.prevX.set(this.sim.pop.x);
          this.prevY.set(this.sim.pop.y);
          this.flow = 'running';
          this.setHint(null);
          this.refreshAbilityButtons();
          if (this.sim.outcome) this.showEndScreen();
        } catch (err) {
          console.warn('[MarcoZero] Could not load save', err);
          clearStorage(localStorage);
          this.toasts.show('Não foi possível carregar o jogo salvo.', 'danger');
        }
      },
    );
    this.hudRoot?.append(screen.root);
  }

  private showEndScreen(): void {
    this.setSpeed(0);
    const screen = new EndScreen(this.sim, () => {
      clearStorage(localStorage);
      window.location.reload();
    });
    this.hudRoot?.append(screen.root);
  }

  /** Lower sprite budget on slow devices; restore when smooth again. */
  private adaptQuality(fps: number): void {
    this.fpsSamples.push(fps);
    if (this.fpsSamples.length < 12) return;
    const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
    this.fpsSamples.length = 0;
    // Slow GPU: render at 1x pixel density (biggest win on low-end phones).
    if (avg < 30) this.renderer.lowerResolution();
    if (!this.agents || this.camera.zoom < AGENT_ZOOM_THRESHOLD) return;
    if (avg < 38) this.agents.maxSprites = Math.max(250, this.agents.maxSprites - 150);
    else if (avg > 55) this.agents.maxSprites = Math.min(900, this.agents.maxSprites + 100);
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
    this.setHint(null);
    this.infoPanel?.refresh();
  }

  private buyEvolution(id: string): void {
    if (!this.sim.buyEvolution(id)) this.toasts.show('Ainda não é possível adquirir essa evolução.', 'danger', 2500);
    this.refreshAbilityButtons();
  }

  private useAbility(id: AbilityId): void {
    const check = this.sim.abilities.check(this.sim, id);
    if (!check.ok) {
      this.toasts.show(check.reason ?? 'Indisponível', 'danger', 2500);
      return;
    }
    const def = this.sim.abilities.defs[id];
    if (def.targeted) {
      this.flow = 'targeting';
      this.targeting = id;
      this.setHint(`${def.name}: toque no prédio alvo (toque fora para cancelar)`);
      return;
    }
    this.sim.useAbility(id);
  }

  private setHint(text: string | null): void {
    if (!this.hint) return;
    this.hint.hidden = text === null;
    if (text) this.hint.textContent = text;
  }

  private wireSimEvents(): void {
    const b = this.sim.bus;
    const city = this.sim.city;
    b.on('infection:seeded', ({ building }) => this.toasts.show(`Infecção iniciada em ${city.buildings[building].name}.`));
    b.on('infection:firstSymptoms', () => this.toasts.show('Primeiros sintomas: febre e confusão se espalham.', 'human'));
    b.on('infection:firstZombie', () => this.toasts.show('O primeiro morto se levantou!', 'danger'));
    b.on('building:barricadeBroken', ({ building }) => this.toasts.show(`Barricada rompida: ${city.buildings[building].name}`));
    b.on('resistance:stage', ({ name, stage }) => {
      const detail = [
        '',
        'Hospitais começam a isolar doentes e pesquisar a cura.',
        'Bairros com surto entram em quarentena; abrigos são barricados.',
        'A polícia foi às ruas.',
        'O exército entrou na cidade.',
      ][stage];
      this.toasts.show(`${name}: ${detail}`, 'human', 6000);
    });
    b.on('territory:changed', ({ district, to, worse, firstTime }) => {
      if (to === 'stable' || to === 'suspected' || (worse && !firstTime)) return;
      const name = city.districts[district].name;
      this.toasts.show(`${name}: ${DISTRICT_STATE_LABEL[to]}`, worse ? 'infection' : 'human');
    });
    b.on('ability:used', ({ ability }) => this.toasts.show(`${this.sim.abilities.defs[ability]?.name ?? ability} ativada!`));
    b.on('cure:milestone', ({ percent, name, text }) => this.toasts.show(`Cura ${percent}% · ${name}: ${text}`, 'danger', 6000));
    b.on('objective:completed', ({ title, reward }) => this.toasts.show(`🎯 Objetivo cumprido: ${title} (+${reward} DNA)`, 'infection', 4000));
    b.on('game:over', () => {
      this.save();
      this.showEndScreen();
    });
  }

  private recenter(): void {
    const city = this.sim.city;
    const c = gridToScreen({ x: city.width / 2, y: city.height / 2 });
    const b = Renderer.cityBounds(city);
    const fit = Math.min(this.renderer.screenWidth / (b.maxX - b.minX), this.renderer.screenHeight / (b.maxY - b.minY));
    const widthFit = this.renderer.screenWidth / (b.maxX - b.minX);
    this.camera.minZoom = Math.min(0.35, Math.max(fit, widthFit * 1.1));
    this.camera.zoom = Math.max(fit, Math.min(0.6, Math.max(0.45, this.renderer.screenWidth / 1200)));
    this.camera.centerOn(c.x, c.y);
  }

  private handleTap(sx: number, sy: number): void {
    const w = this.camera.screenToWorld({ x: sx, y: sy });
    // Bubbles first: they float above buildings and are the most time-critical tap.
    const bubble = this.bubbleLayer?.pick(w.x, w.y, this.camera.zoom) ?? -1;
    if (bubble >= 0 && this.flow !== 'choosing') {
      const b = this.sim.bubbles.bubbles.find((x) => x.id === bubble);
      if (b && this.sim.collectBubble(bubble)) {
        this.toasts.show(b.kind === 'dna' ? `+${b.amount} DNA` : `Pesquisa sabotada: cura −${b.amount}%`, b.kind === 'dna' ? 'infection' : 'human', 1500);
      }
      return;
    }
    const building = this.renderer.pickBuilding(w.x, w.y);
    if (this.flow === 'targeting') {
      const ability = this.targeting;
      this.flow = 'running';
      this.targeting = null;
      this.setHint(null);
      if (building >= 0 && ability && !this.sim.useAbility(ability, building)) {
        this.toasts.show(ability === 'rally' ? 'Nenhum zumbi na rua perto desse prédio.' : 'Ninguém para infectar nesse prédio.', 'danger', 2500);
      }
      return;
    }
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
        row('Tipo', `${b.def.label} · ${sim.city.districts[b.district].name}`),
        row('Pessoas dentro', fmt(sim.bHumans[id]), 'v human'),
      ];
      if (this.flow === 'choosing') {
        const start = button('Começar a infecção aqui', 'primary', () => this.startOutbreak(id));
        start.style.width = '100%';
        start.style.marginTop = '8px';
        nodes.push(start);
        return nodes;
      }
      nodes.push(row('Doentes visíveis', fmt(sim.bSymptomatic[id]), 'v warn'));
      nodes.push(row('Zumbis dentro', fmt(sim.bZombies[id]), 'v zombie'));
      if (sim.barricade[id] > 0) nodes.push(row('Barricada', fmt(sim.barricade[id])));
      if (b.def.medical) {
        nodes.push(row('Leitos ocupados', `${fmt(sim.resistance.isolated[id])} / ${fmt(sim.resistance.beds[id])}`));
      }
      return nodes;
    });
  }

  private selectDistrict(id: number): void {
    this.clearSelection();
    this.selectedDistrict = id;
    const sim = this.sim;
    const d = sim.city.districts[id];
    this.infoPanel?.show(() => {
      const s = sim.districtStats[id];
      return [
        el('h3', '', `${d.name} · ${DISTRICT_STATE_LABEL[sim.territory.states[id]]}`),
        row('Humanos presentes', fmt(s.humans), 'v human'),
        row('Infectados', fmt(s.carriers), 'v warn'),
        row('Zumbis', fmt(s.zombies), 'v zombie'),
        row('Contaminação', pct(sim.territory.infection[id])),
        row('Controle zumbi', pct(sim.territory.control[id]), 'v zombie'),
      ];
    });
  }

  private refreshWorldVisuals(): void {
    const sim = this.sim;
    for (const view of this.renderer.buildingViews) {
      const id = view.building.id;
      let state: BuildingVisualState = 'normal';
      const dominated = sim.territory.states[view.building.district] === 'dominated';
      if (sim.bZombies[id] > 0) state = 'infected';
      else if (dominated && sim.bHumans[id] === 0) state = 'abandoned';
      else if (sim.barricade[id] > 0 || sim.bSymptomatic[id] > 0) state = 'crisis';
      else if (sim.bHumans[id] === 0 && sim.territory.control[view.building.district] > 0.5) state = 'damaged';
      view.setVisualState(state);
      view.setBarricaded(sim.barricade[id] > 0);
    }
    const overlay = this.renderer.districtOverlay;
    if (overlay) {
      for (let id = 0; id < sim.city.districts.length; id++) {
        overlay.setDistrict(id, sim.territory.infection[id], sim.territory.states[id] === 'dominated', id === this.selectedDistrict);
      }
    }
  }

  private buildHud(root: HTMLElement): void {
    root.replaceChildren();
    this.hint = el('div', 'hint', 'Toque em um prédio para escolher o paciente zero');

    const bottom = el('div', 'bottom');
    this.infoPanel = new InfoPanel(() => this.clearSelection());
    this.abilityRow = el('div', 'controls');
    for (const id of ['rally', 'frenzy', 'newFocus'] as AbilityId[]) {
      const def = this.sim.abilities.defs[id];
      const b = button(`${def.name} · ${def.biomassCost}`, 'small', () => this.useAbility(id));
      b.hidden = true;
      this.abilityButtons.set(id, b);
      this.abilityRow.append(b);
    }
    const controls = el('div', 'controls');
    const seg = el('div', 'seg');
    this.speedButtons = (['II', '1x', '2x', '3x'] as const).map((label, i) => {
      const b = button(label, '', () => this.setSpeed(i as SimulationSpeed));
      b.setAttribute('aria-label', i === 0 ? 'Pausar' : `Velocidade ${label}`);
      seg.append(b);
      return b;
    });
    this.evolveButton = button('Evoluir', 'primary', () => this.evolutionSheet.show());
    const districts = button('Bairros', '', () => this.districtSheet.show());
    const center = button('⌖', '', () => this.recenter());
    center.setAttribute('aria-label', 'Centralizar câmera');
    controls.append(seg, this.evolveButton, districts);
    this.abilityRow.append(el('span', 'grow'), center);
    bottom.append(this.infoPanel.root, this.abilityRow, controls);
    root.append(this.hud.root, this.hud.objective, this.hint, el('div', 'spacer'), bottom, this.toasts.root, this.evolutionSheet.root, this.districtSheet.root);
    this.setSpeed(1);
  }

  private refreshAbilityButtons(): void {
    const unlocked = this.sim.abilities.unlocked(this.sim);
    for (const [id, b] of this.abilityButtons) {
      b.hidden = !unlocked.includes(id) || !this.sim.infection.started;
      if (!b.hidden) {
        const check = this.sim.abilities.check(this.sim, id);
        b.disabled = !check.ok;
        const def = this.sim.abilities.defs[id];
        setText(b, check.ok ? `${def.name} · ${def.biomassCost}` : `${def.name} · ${check.reason}`);
      }
    }
  }

  private refreshHud(fps: number): void {
    this.hud.update(this.sim, fps);
    if (this.evolveButton) setText(this.evolveButton, `Evoluir · ${Math.floor(this.sim.resources.r.dna)}`);
    this.refreshAbilityButtons();
    // Panels are rebuilt at 1 Hz so buttons inside stay tappable.
    if (++this.uiFrame % 4 === 0) {
      this.infoPanel?.refresh();
      if (this.districtSheet.visible) this.districtSheet.render();
    }
    if (this.uiFrame % 8 === 0 && this.evolutionSheet.visible) this.evolutionSheet.render();
  }
}
