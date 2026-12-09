import { describe, expect, it } from 'vitest';
import { Simulation } from '@/simulation/Simulation';
import { TEST_CITY } from '@/data/cities/testCity';
import { PORTO_ESPERANCA } from '@/data/cities/portoEsperanca';
import { POPULATION_CONFIG } from '@/data/population';
import { OUTSIDE } from '@/simulation/Population';

describe('Population routine', () => {
  it('creates the configured population, housed in homes (houses and apartments)', () => {
    const sim = new Simulation(PORTO_ESPERANCA, 'pop-test');
    expect(sim.pop.count).toBe(POPULATION_CONFIG.count);
    for (let i = 0; i < sim.pop.count; i++) {
      expect(sim.city.buildings[sim.pop.home[i]].def.housing).toBeGreaterThan(0);
    }
    const residents = sim.districtStats.reduce((a, s) => a + s.residents, 0);
    expect(residents).toBe(POPULATION_CONFIG.count);
  });

  it('commutes: people leave home in the morning and reach work', () => {
    const sim = new Simulation(TEST_CITY, 'pop-test', { populationCount: 2000 });
    // Simulate 06:00 -> 11:00.
    let peakOutside = 0;
    for (let t = 0; t < 5 * 60; t++) {
      sim.step();
      peakOutside = Math.max(peakOutside, sim.countOutside());
    }
    expect(peakOutside).toBeGreaterThan(100);
    let atWork = 0;
    let employedAndPlaced = 0;
    for (let i = 0; i < sim.pop.count; i++) {
      if (sim.pop.work[i] < 0) continue;
      employedAndPlaced++;
      if (sim.pop.location[i] === sim.pop.work[i]) atWork++;
    }
    // By 11:00 every shift has started (07:00-09:00 starts); most should be at work.
    expect(atWork / employedAndPlaced).toBeGreaterThan(0.85);
  });

  it('everyone sleeps at home at 03:00', () => {
    const sim = new Simulation(TEST_CITY, 'pop-test', { populationCount: 1000 });
    while (!(sim.day === 2 && sim.minuteOfDay === 3 * 60)) sim.step();
    let home = 0;
    for (let i = 0; i < sim.pop.count; i++) if (sim.pop.location[i] === sim.pop.home[i]) home++;
    expect(home).toBe(sim.pop.count);
    expect(sim.countOutside()).toBe(0);
    expect(OUTSIDE).toBe(-1);
  });

  it('is deterministic for the same seed', () => {
    const a = new Simulation(TEST_CITY, 'det', { populationCount: 800 });
    const b = new Simulation(TEST_CITY, 'det', { populationCount: 800 });
    for (let t = 0; t < 200; t++) { a.step(); b.step(); }
    expect(Array.from(a.pop.x)).toEqual(Array.from(b.pop.x));
    expect(Array.from(a.pop.location)).toEqual(Array.from(b.pop.location));
  });
});

describe('Population performance', () => {
  it('steps the full city fast enough for mobile (avg < 4 ms/tick in node)', () => {
    const sim = new Simulation(PORTO_ESPERANCA, 'perf');
    // Warm up through the morning rush hour (most movement).
    for (let t = 0; t < 60; t++) sim.step();
    const t0 = performance.now();
    for (let t = 0; t < 120; t++) sim.step();
    const avg = (performance.now() - t0) / 120;
    expect(avg).toBeLessThan(4);
  });
});
