import { EventBus } from './EventBus';
import { GameLoop } from './GameLoop';
import { createInitialState, type GameState } from './GameState';
import type { GameEvents } from './events';
import { GAME_CONFIG } from '@/data/config';
import { Renderer } from '@/rendering/Renderer';
import { Hud } from '@/ui/Hud';

/**
 * Composition root: wires state, loop, renderer and UI together.
 * Holds no gameplay rules itself.
 */
export class Game {
  readonly bus = new EventBus<GameEvents>();
  readonly state: GameState;
  readonly loop: GameLoop;
  private readonly renderer = new Renderer();
  private fpsTimer = 0;

  constructor(seed = 'marco-zero-test-city') {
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
    new Hud(hudRoot, this.bus, {
      title: GAME_CONFIG.title,
      version: GAME_CONFIG.version,
      renderer: this.renderer.rendererName,
    });
    this.state.phase = 'playing';
    this.renderer.app.ticker.add((ticker) => {
      this.loop.advance(ticker.deltaMS);
      this.fpsTimer += ticker.deltaMS;
      if (this.fpsTimer >= 500) {
        this.fpsTimer = 0;
        this.bus.emit('render:fps', { fps: ticker.FPS });
      }
    });
  }
}
