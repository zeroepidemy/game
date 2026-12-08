import type { SimulationSpeed } from './GameLoop';

/**
 * Top-level serializable game state. Each phase extends this with its
 * own slices (city, population, infection, resources...). Must remain
 * plain data (no class instances, no Pixi objects) so it can be saved.
 */
export type GamePhase = 'boot' | 'playing' | 'victory' | 'defeat';

export interface GameState {
  phase: GamePhase;
  seed: string;
  tick: number;
  speed: SimulationSpeed;
}

export function createInitialState(seed: string): GameState {
  return { phase: 'boot', seed, tick: 0, speed: 1 };
}
