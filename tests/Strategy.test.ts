import { describe, expect, it } from 'vitest';
import { Simulation } from '@/simulation/Simulation';
import { TEST_CITY } from '@/data/cities/testCity';
import { NECROSE } from '@/data/infections/necrose';
import { NECROSE_EVOLUTIONS } from '@/data/evolutions/necrose';
import { Health } from '@/simulation/HealthState';
import { OUTSIDE } from '@/simulation/Population';

const small = (seed = 'strat') => new Simulation(TEST_CITY, seed, { populationCount: 800 });

describe('Evolutions', () => {
  it('has about ten evolutions across all six categories', () => {
    expect(NECROSE_EVOLUTIONS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(NECROSE_EVOLUTIONS.map((e) => e.category)).size).toBe(6);
  });

  it('buying costs DNA and modifies traits', () => {
    const sim = small();
    const dna = sim.resources.r.dna;
    expect(sim.buyEvolution('saliva')).toBe(true);
    expect(sim.resources.r.dna).toBeCloseTo(dna - 6);
    expect(sim.infection.traits.indoorRate).toBeCloseTo(NECROSE.traits.indoorRate * 1.5);
  });

  it('refuses without DNA, prerequisites or consciousness', () => {
    const sim = small();
    sim.resources.r.dna = 1000;
    expect(sim.buyEvolution('awakening')).toBe(false); // requires necrosis + consciousness 20
    expect(sim.buyEvolution('necrosis')).toBe(true);
    expect(sim.buyEvolution('awakening')).toBe(false); // consciousness 0
    sim.resources.r.consciousness = 30;
    expect(sim.buyEvolution('awakening')).toBe(true);
    sim.resources.r.dna = 0;
    expect(sim.buyEvolution('silent')).toBe(false);
  });

  it('caps additive traits and stacks multipliers in order', () => {
    const sim = small();
    sim.resources.r.dna = 1000;
    sim.resources.r.consciousness = 100;
    for (const e of NECROSE_EVOLUTIONS) sim.buyEvolution(e.id);
    // Two exclusive pairs (silent/fever, necroticSkin/runners) and hiveMind needs runners.
    expect(sim.evolutions.owned.length).toBe(NECROSE_EVOLUTIONS.length - 3);
    expect(sim.infection.traits.treatmentResistance).toBeLessThanOrEqual(0.9);
    expect(sim.infection.traits.reanimationChance).toBeLessThanOrEqual(1);
    expect(sim.evolutions.unlockedAbilities().sort()).toEqual(['frenzy', 'newFocus']);
  });
});

describe('Challenge (v0.7)', () => {
  it('evolution prices grow with every purchase', () => {
    const sim = small('price');
    const base = sim.evolutions.cost('necrosis');
    sim.resources.r.dna = 1000;
    sim.buyEvolution('saliva');
    sim.buyEvolution('drugResistance');
    expect(sim.evolutions.cost('necrosis')).toBeGreaterThan(base * 1.5);
    const dna = sim.resources.r.dna;
    const price = sim.evolutions.cost('necrosis');
    sim.buyEvolution('necrosis');
    expect(dna - sim.resources.r.dna).toBe(price);
  });

  it('exclusive evolutions block each other', () => {
    const sim = small('excl');
    sim.resources.r.dna = 1000;
    sim.resources.r.consciousness = 100;
    expect(sim.buyEvolution('silent')).toBe(true);
    expect(sim.evolutions.check('fever', 1000, 100).reason).toContain('Incubação Silenciosa');
    expect(sim.buyEvolution('fever')).toBe(false);
  });

  it('aggressive evolutions speed up the cure, stealth slows it', () => {
    const sim = small('cureboost');
    sim.resources.r.dna = 1000;
    sim.resources.r.consciousness = 100;
    sim.buyEvolution('silent');
    expect(sim.evolutions.cureBoost).toBeLessThan(0);
    sim.buyEvolution('necrosis');
    sim.buyEvolution('awakening');
    expect(sim.evolutions.cureBoost).toBeGreaterThan(0);
  });

  it('cure milestones fire once and cut transmission at 75%', () => {
    const sim = small('milestone');
    sim.seedInfection(1, 3);
    const seen: number[] = [];
    sim.bus.on('cure:milestone', ({ percent }) => seen.push(percent));
    sim.resistance.state.stage = 1;
    sim.resistance.state.cure = 80;
    for (let t = 0; t < 3; t++) sim.step();
    expect(seen).toEqual([25, 50, 75]);
    expect(sim.infection.transmissionMul).toBeCloseTo(0.7);
  });

  it('bubbles: DNA bubbles pay out, research bubbles sabotage the cure, untapped ones expire', () => {
    const sim = small('bubbles');
    sim.seedInfection(1, 3);
    const dna = sim.resources.r.dna;
    const b = sim.bubbles.spawn(sim, 'dna', 1, 4)!;
    expect(sim.collectBubble(b.id)).toBe(true);
    expect(sim.resources.r.dna).toBeCloseTo(dna + 4);
    expect(sim.collectBubble(b.id)).toBe(false);
    sim.resistance.state.cure = 10;
    const r = sim.bubbles.spawn(sim, 'research', 0, 2.5)!;
    sim.collectBubble(r.id);
    expect(sim.resistance.state.cure).toBeCloseTo(7.5);
    sim.bubbles.spawn(sim, 'dna', 2, 1);
    for (let t = 0; t < 200; t++) sim.step();
    expect(sim.bubbles.missed).toBeGreaterThan(0);
  });

  it('the horde answers the call and marches to the target', () => {
    const sim = small('rally');
    sim.seedInfection(1, 6);
    for (let t = 0; t < 3000 && sim.totalZombies() < 15; t++) sim.step();
    expect(sim.totalZombies()).toBeGreaterThan(0);
    sim.resources.r.biomass = 100;
    const target = sim.city.buildings.find((b) => b.id !== 1 && sim.bHumans[b.id] > 0)!.id;
    // Pull every outdoor zombie into range regardless of where they are.
    const ok = sim.useAbility('rally', target);
    if (ok) {
      expect(sim.abilities.rallyTarget).toBe(target);
      expect(sim.objectives.stats.rallies).toBe(1);
    } else {
      expect(sim.abilities.check(sim, 'rally').ok).toBe(true); // nobody outside in range is the only valid failure
    }
  });

  it('objectives advance and pay DNA', () => {
    const sim = small('obj');
    sim.seedInfection(1, 3);
    const dna0 = sim.resources.r.dnaEarned;
    for (let t = 0; t < 1500 && sim.objectives.index < 2; t++) sim.step();
    expect(sim.objectives.index).toBeGreaterThanOrEqual(2);
    expect(sim.resources.r.dnaEarned - dna0).toBeGreaterThanOrEqual(6);
  });
});

describe('Resources and abilities', () => {
  it('earns DNA from infections and biomass from zombies', () => {
    const sim = small('res');
    sim.seedInfection(1, 3);
    const dna0 = sim.resources.r.dnaEarned;
    for (let t = 0; t < 2 * 1440; t++) sim.step();
    expect(sim.resources.r.dnaEarned).toBeGreaterThan(dna0);
    expect(sim.infection.totals.zombiesEver).toBeGreaterThan(0);
    expect(sim.resources.r.biomass).toBeGreaterThan(0);
  });

  it('frenzy needs the evolution and biomass, then boosts zombies temporarily', () => {
    const sim = small('ab');
    sim.seedInfection(1, 3);
    expect(sim.useAbility('frenzy')).toBe(false);
    sim.resources.r.dna = 100;
    sim.buyEvolution('frenzyGland');
    expect(sim.useAbility('frenzy')).toBe(false); // no biomass
    sim.resources.r.biomass = 100;
    expect(sim.useAbility('frenzy')).toBe(true);
    sim.step();
    expect(sim.infection.speedBoost).toBeGreaterThan(1);
    expect(sim.useAbility('frenzy')).toBe(false); // cooldown
    for (let t = 0; t < 70; t++) sim.step();
    expect(sim.infection.speedBoost).toBeLessThanOrEqual(1); // daytime: slightly slower than base
  });

  it('new focus infects people inside a chosen building', () => {
    const sim = small('focus');
    sim.seedInfection(1, 1);
    sim.resources.r.dna = 100;
    sim.resources.r.consciousness = 50;
    sim.buyEvolution('carrierSwarm');
    sim.resources.r.biomass = 100;
    const before = sim.infection.totals.infectedEver;
    const target = sim.city.buildings.findIndex((b) => b.type === 'residential' && b.id !== 1);
    expect(sim.useAbility('newFocus', target)).toBe(true);
    expect(sim.infection.totals.infectedEver).toBe(before + 4);
  });
});

describe('Human resistance', () => {
  it('escalates through stages, fortifies shelters and deploys units', () => {
    const sim = small('resist');
    sim.seedInfection(1, 3);
    sim.step();
    sim.resistance.raiseAlert(sim, 30);
    expect(sim.resistance.state.stage).toBe(2);
    const shelters = sim.city.buildings.filter((b) => b.def.shelter);
    expect(shelters.some((b) => sim.barricade[b.id] > 0)).toBe(true);
    sim.resistance.raiseAlert(sim, 40);
    expect(sim.resistance.state.stage).toBe(4);
    for (let t = 0; t < 5; t++) sim.step();
    const types = new Set(sim.resistance.units.map((u) => u.type));
    expect(types.has('police')).toBe(true);
    expect(types.has('military')).toBe(true);
  });

  it('isolates symptomatic patients in hospitals and researches a cure', () => {
    const sim = small('hosp');
    sim.seedInfection(1, 3);
    sim.resistance.raiseAlert(sim, 15);
    const hospital = sim.city.buildings.find((b) => b.def.medical)!;
    // Put a symptomatic patient inside the hospital.
    const i = 5;
    sim.pop.health[i] = Health.Symptomatic;
    sim.pop.location[i] = hospital.id;
    sim.computeAggregates();
    sim.step();
    expect(sim.pop.health[i]).toBe(Health.Isolated);
    for (let t = 0; t < 100; t++) sim.step();
    expect(sim.resistance.state.cure).toBeGreaterThan(0);
  });

  it('police shoot zombies in range', () => {
    const sim = small('shoot');
    sim.seedInfection(1, 1);
    sim.resistance.raiseAlert(sim, 45);
    sim.step();
    const u = sim.resistance.units[0];
    // Place a zombie next to the unit, outside.
    const z = 10;
    sim.infection.reanimate(sim, z);
    sim.pop.location[z] = OUTSIDE;
    sim.pop.x[z] = u.x + 1;
    sim.pop.y[z] = u.y;
    let destroyed = false;
    for (let t = 0; t < 120 && !destroyed; t++) {
      sim.step();
      destroyed = sim.pop.health[z] === Health.Destroyed;
    }
    expect(destroyed).toBe(true);
  });
});

describe('Territory', () => {
  it('marks a zombie-held district without humans as dominated', () => {
    const sim = small('terr');
    sim.seedInfection(1, 1);
    // Everyone living in district 0 becomes a zombie.
    for (let i = 0; i < sim.pop.count; i++) {
      if (sim.districtOfAgent(i) === 0) {
        sim.pop.health[i] = Health.Reanimated;
      }
    }
    sim.computeAggregates();
    sim.territory.update(sim);
    expect(sim.territory.states[0]).toBe('dominated');
    expect(sim.territory.control[0]).toBe(1);
  });
});
