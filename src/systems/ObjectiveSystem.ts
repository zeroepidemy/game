import { OBJECTIVES, type ObjectiveDef } from '@/data/objectives';
import type { Simulation } from '@/simulation/Simulation';

/** Sequential objectives with DNA rewards. */
export class ObjectiveSystem {
  /** Index of the current objective (== OBJECTIVES.length when all done). */
  index = 0;
  readonly stats = { rallies: 0, barricadesBroken: 0 };

  get current(): ObjectiveDef | null {
    return OBJECTIVES[this.index] ?? null;
  }

  progress(sim: Simulation): number {
    const c = this.current;
    return c ? Math.min(c.target, c.progress(sim)) : 0;
  }

  update(sim: Simulation): void {
    if (sim.tick % 10 !== 0) return;
    // Several objectives may already be satisfied: advance through them.
    for (let guard = 0; guard < OBJECTIVES.length; guard++) {
      const c = this.current;
      if (!c || c.progress(sim) < c.target) return;
      sim.resources.addDna(c.reward);
      sim.emit('objective:completed', { index: this.index, title: c.title, reward: c.reward });
      this.index++;
    }
  }
}
