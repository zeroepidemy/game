import { Simulation } from '@/simulation/Simulation';
import { PORTO_ESPERANCA } from '@/data/cities/portoEsperanca';

export type Strategy = 'passive' | 'naive' | 'skilled';

/** Naive bot: buys in a fixed order as soon as it can (the v0.5 "buy everything" player). */
const NAIVE_ORDER = ['saliva', 'fever', 'necrosis', 'drugResistance', 'frenzyGland', 'awakening', 'runners', 'spores', 'carrierSwarm', 'hiveMind', 'necroticSkin', 'silent'];
/** Skilled bot: stealthy, tough horde, keeps the cure slow. */
const SKILLED_ORDER = ['saliva', 'silent', 'drugResistance', 'frenzyGland', 'necrosis', 'necroticSkin', 'spores', 'awakening', 'carrierSwarm'];

export interface PlayLog {
  day: number;
  cure: number;
  zombies: number;
  humans: number;
  dna: number;
  owned: number;
  dominated: number;
}

export function play(strategy: Strategy, seed: string, maxDays = 18, log?: (l: PlayLog) => void): Simulation {
  const sim = new Simulation(PORTO_ESPERANCA, seed);
  const start = sim.city.buildings.find((b) => b.name === 'Torre Atlântica')!.id;
  sim.seedInfection(start, 3);
  const seen = new Map<number, number>();
  for (let t = 0; t < maxDays * 1440 && !sim.outcome; t++) {
    sim.step();
    if (log && t % 1440 === 0) {
      log({
        day: sim.day,
        cure: Math.round(sim.resistance.state.cure),
        zombies: sim.totalZombies(),
        humans: sim.totalHumans(),
        dna: Math.round(sim.resources.r.dna),
        owned: sim.evolutions.owned.length,
        dominated: sim.territory.dominatedCount,
      });
    }
    if (strategy === 'passive') continue;
    if (strategy === 'skilled') {
      // Taps ~70% of bubbles ~30 ticks after they appear (a real player misses some).
      for (const b of [...sim.bubbles.bubbles]) {
        if (b.id % 10 >= 7) continue;
        const first = seen.get(b.id) ?? t;
        seen.set(b.id, first);
        if (t - first >= 30) sim.collectBubble(b.id);
      }
    }
    if (t % 30 !== 0) continue;
    for (const id of strategy === 'skilled' ? SKILLED_ORDER : NAIVE_ORDER) {
      if (sim.evolutions.has(id) || sim.evolutions.blockedBy(id)) continue;
      sim.buyEvolution(id);
      break; // keep to the order: wait for DNA
    }
    if (strategy === 'skilled' && sim.abilities.check(sim, 'rally').ok) {
      // Call the horde on the most populated barricaded shelter or working hospital.
      let best = -1;
      let score = 0;
      for (const b of sim.city.buildings) {
        const h = sim.bHumans[b.id];
        if (h < 5) continue;
        const s = h * (sim.barricade[b.id] > 0 ? 2 : 1) * (b.def.medical ? 2 : 1);
        if (s > score) {
          score = s;
          best = b.id;
        }
      }
      if (best >= 0) sim.useAbility('rally', best);
    }
    if (sim.abilities.check(sim, 'frenzy').ok && sim.totalZombies() > 30) sim.useAbility('frenzy');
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
