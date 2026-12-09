import { describe, expect, it } from 'vitest';
import { Simulation } from '@/simulation/Simulation';
import { PORTO_ESPERANCA } from '@/data/cities/portoEsperanca';

/**
 * Full-game balance checks (slow: ~1 min). Run with `npm run test:balance`.
 * - A passive player (no evolutions) must lose to the cure.
 * - A simple active player (buys evolutions, uses abilities) must win.
 */
const ORDER = ['saliva', 'silent', 'necrosis', 'drugResistance', 'fever', 'frenzyGland', 'awakening', 'runners', 'spores', 'necroticSkin', 'carrierSwarm', 'hiveMind'];

function play(active: boolean, seed: string, maxDays = 16): Simulation {
  const sim = new Simulation(PORTO_ESPERANCA, seed);
  sim.seedInfection(1, 3);
  for (let t = 0; t < maxDays * 1440 && !sim.outcome; t++) {
    sim.step();
    if (!active || t % 30 !== 0) continue;
    for (const id of ORDER) {
      if (!sim.evolutions.has(id)) {
        sim.buyEvolution(id);
        break;
      }
    }
    sim.useAbility('frenzy');
    if (sim.abilities.check(sim, 'newFocus').ok) {
      let best = -1;
      let bestHumans = 0;
      for (const b of sim.city.buildings) {
        if (sim.territory.infection[b.district] < 0.3 && sim.bHumans[b.id] > bestHumans) {
          bestHumans = sim.bHumans[b.id];
          best = b.id;
        }
      }
      if (best >= 0) sim.useAbility('newFocus', best);
    }
  }
  return sim;
}

describe('Balance', () => {
  it('passive player loses (cure or eradication)', () => {
    const sim = play(false, 'dyn');
    expect(sim.outcome).not.toBeNull();
    expect(sim.outcome!.victory).toBe(false);
  });

  it('active player wins within 12 days', () => {
    const sim = play(true, 'dyn');
    expect(sim.outcome).not.toBeNull();
    expect(sim.outcome!.victory).toBe(true);
    expect(sim.outcome!.tick).toBeLessThan(12 * 1440);
  });
});
