/**
 * Global, data-driven configuration. Gameplay numbers live in src/data/,
 * never inline inside systems or rendering code.
 */
export const GAME_CONFIG = {
  title: 'Marco Zero',
  version: __APP_VERSION__,
  simulation: {
    stepMs: 100,
    maxStepsPerFrame: 8,
  },
  render: {
    /** Caps devicePixelRatio to protect low-end phone GPUs. */
    maxResolution: 2,
    backgroundColor: 0x0d1014,
  },
} as const;
