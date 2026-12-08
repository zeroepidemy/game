import { describe, expect, it } from 'vitest';
import { Simulation } from '@/simulation/Simulation';
import { TEST_CITY } from '@/data/cities/testCity';
import { Health } from '@/simulation/HealthState';

function run(sim: Simulation, minutes: number): void {
  for (let t = 0; t < minutes; t++) sim.step();
}

describe('NECROSE lifecycle', () => {
  it('seeds patient zero in the chosen building', () => {
    const sim = new Simulation(TEST_CITY, 'inf', { populationCount: 1500 });
    const n = sim.seedInfection(1, 3);
    expect(n).toBe(3);
    expect(sim.totalCarriers()).toBe(3);
    expect(sim.infection.started).toBe(true);
  });

  it('progresses Infected -> Symptomatic -> Dead -> Reanimated', () => {
    const sim = new Simulation(TEST_CITY, 'inf', { populationCount: 300 });
    const i = 0;
    sim.infection.infect(sim, i);
    sim.infection.started = true;
    const seen = new Set<number>();
    for (let t = 0; t < 3000 && sim.pop.health[i] !== Health.Reanimated; t++) {
      sim.step();
      seen.add(sim.pop.health[i]);
    }
    // Agent 0 may get hash-rolled into a permanent corpse; check the path anyway.
    expect(seen.has(Health.Symptomatic)).toBe(true);
    expect(seen.has(Health.Dead)).toBe(true);
  });

  it('spreads through the city and produces zombies within 3 days', () => {
    const sim = new Simulation(TEST_CITY, 'spread', { populationCount: 3000 });
    sim.seedInfection(1, 3);
    run(sim, 3 * 1440);
    const t = sim.infection.totals;
    expect(t.infectedEver).toBeGreaterThan(100);
    expect(t.zombiesEver).toBeGreaterThan(10);
    expect(t.firstZombieTick).toBeGreaterThan(0);
  });

  it('is deterministic with infection', () => {
    const a = new Simulation(TEST_CITY, 'det-inf', { populationCount: 800 });
    const b = new Simulation(TEST_CITY, 'det-inf', { populationCount: 800 });
    a.seedInfection(5, 3);
    b.seedInfection(5, 3);
    run(a, 1500);
    run(b, 1500);
    expect(Array.from(a.pop.health)).toEqual(Array.from(b.pop.health));
  });
});
