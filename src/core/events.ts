import type { SimulationSpeed } from './GameLoop';

/** Catalogue of game-wide events. Extend per system as phases land. */
export interface GameEvents {
  [key: string]: unknown;
  'sim:tick': { tick: number };
  'sim:speed': { speed: SimulationSpeed };
  'render:fps': { fps: number };
}
