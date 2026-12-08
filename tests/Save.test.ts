import { describe, expect, it } from 'vitest';
import { Simulation } from '@/simulation/Simulation';
import { TEST_CITY } from '@/data/cities/testCity';
import { restore, serialize } from '@/systems/SaveSystem';

describe('Save system', () => {
  it('round-trips and continues identically', () => {
    const a = new Simulation(TEST_CITY, 'save', { populationCount: 1200 });
    a.seedInfection(3, 3);
    a.resources.r.dna = 50;
    a.buyEvolution('saliva');
    for (let t = 0; t < 2000; t++) a.step();
    const data = JSON.parse(JSON.stringify(serialize(a, 'save')));

    const b = new Simulation(TEST_CITY, 'save', { populationCount: 1200 });
    restore(b, data);
    expect(b.tick).toBe(a.tick);
    expect(b.evolutions.owned).toEqual(['saliva']);
    expect(b.infection.traits.indoorRate).toBeCloseTo(a.infection.traits.indoorRate);
    expect(Array.from(b.pop.health)).toEqual(Array.from(a.pop.health));

    for (let t = 0; t < 600; t++) {
      a.step();
      b.step();
    }
    expect(Array.from(b.pop.health)).toEqual(Array.from(a.pop.health));
    expect(Array.from(b.pop.x)).toEqual(Array.from(a.pop.x));
    expect(b.resources.r.dna).toBeCloseTo(a.resources.r.dna);
    expect(b.resistance.state.cure).toBeCloseTo(a.resistance.state.cure);
  });

  it('rejects saves for a different population size', () => {
    const a = new Simulation(TEST_CITY, 's', { populationCount: 300 });
    const b = new Simulation(TEST_CITY, 's', { populationCount: 400 });
    expect(() => restore(b, serialize(a, 's'))).toThrow();
  });
});
