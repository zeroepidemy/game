import { describe, expect, it } from 'vitest';
import { play } from './bots';

/**
 * Full-game balance checks (slow). Run with `npm run test:balance`.
 * - Passive player (no actions): loses.
 * - Naive player (buys evolutions in order, ignores bubbles and the horde command): loses.
 * - Skilled player (pops bubbles, sabotages the cure, commands the horde, picks a stealth path): wins.
 */
describe('Balance', () => {
  it('passive player loses', () => {
    const sim = play('passive', 'dyn');
    expect(sim.outcome).not.toBeNull();
    expect(sim.outcome!.victory).toBe(false);
  });

  it('naive "buy everything" player loses', () => {
    const sim = play('naive', 'dyn');
    expect(sim.outcome).not.toBeNull();
    expect(sim.outcome!.victory).toBe(false);
  });

  it('skilled player wins', () => {
    const sim = play('skilled', 'dyn');
    expect(sim.outcome).not.toBeNull();
    expect(sim.outcome!.victory).toBe(true);
  });
});
