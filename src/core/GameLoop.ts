/**
 * Fixed-timestep simulation loop with variable-rate rendering.
 *
 * - `update(dt)` always receives the same fixed dt (deterministic simulation).
 * - `render(alpha)` receives the interpolation factor between the last two ticks.
 * - Simulation speed (0 = paused, 1x, 2x, 3x) scales simulated time, not dt.
 * - A max steps-per-frame cap prevents the "spiral of death" on slow phones.
 *
 * The loop does not own requestAnimationFrame: call `advance(realDeltaMs)`
 * from any frame source (Pixi ticker, rAF, or tests).
 */
export interface GameLoopOptions {
  /** Fixed simulation step in milliseconds. Default 100 ms (10 ticks/s). */
  stepMs?: number;
  /** Max simulation steps per advance() call. Default 8. */
  maxStepsPerFrame?: number;
  update: (stepMs: number, tick: number) => void;
  render?: (alpha: number) => void;
}

export const SIMULATION_SPEEDS = [0, 1, 2, 3] as const;
export type SimulationSpeed = (typeof SIMULATION_SPEEDS)[number];

export class GameLoop {
  readonly stepMs: number;
  private readonly maxStepsPerFrame: number;
  private readonly update: GameLoopOptions['update'];
  private readonly render: GameLoopOptions['render'];
  private accumulator = 0;
  private _tick = 0;
  private _speed: SimulationSpeed = 1;

  constructor(options: GameLoopOptions) {
    this.stepMs = options.stepMs ?? 100;
    this.maxStepsPerFrame = options.maxStepsPerFrame ?? 8;
    this.update = options.update;
    this.render = options.render;
    if (this.stepMs <= 0) throw new Error('stepMs must be positive');
  }

  get tick(): number {
    return this._tick;
  }

  get speed(): SimulationSpeed {
    return this._speed;
  }

  /** Interpolation factor [0,1) between the last two simulation ticks. */
  get alpha(): number {
    return this.accumulator / this.stepMs;
  }

  get paused(): boolean {
    return this._speed === 0;
  }

  setSpeed(speed: SimulationSpeed): void {
    this._speed = speed;
    if (speed === 0) this.accumulator = 0;
  }

  /** Advance by real elapsed time. Returns the number of simulation steps run. */
  advance(realDeltaMs: number): number {
    const delta = Math.max(0, Math.min(realDeltaMs, 250)); // clamp tab-switch spikes
    this.accumulator += delta * this._speed;

    let steps = 0;
    while (this.accumulator >= this.stepMs && steps < this.maxStepsPerFrame) {
      this.update(this.stepMs, this._tick);
      this._tick++;
      this.accumulator -= this.stepMs;
      steps++;
    }
    // Drop backlog we could not process instead of accumulating it forever.
    if (steps === this.maxStepsPerFrame) this.accumulator = Math.min(this.accumulator, this.stepMs);

    this.render?.(this.accumulator / this.stepMs);
    return steps;
  }
}
