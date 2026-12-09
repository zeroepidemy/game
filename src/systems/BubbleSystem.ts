import { BUBBLE_CONFIG } from '@/data/challenge';
import type { Simulation } from '@/simulation/Simulation';
import type { DistrictState } from './TerritorySystem';

export type BubbleKind = 'dna' | 'research';

export interface Bubble {
  id: number;
  kind: BubbleKind;
  /** Building the bubble floats over. */
  building: number;
  /** DNA gained (dna) or cure points removed (research). */
  amount: number;
  spawnedAt: number;
  expiresAt: number;
}

/**
 * Tap-to-collect bubbles. DNA bubbles appear where the infection makes
 * progress; research bubbles appear over working hospitals and sabotage the
 * cure when popped. Bubbles that are not tapped in time are lost.
 */
export class BubbleSystem {
  bubbles: Bubble[] = [];
  nextId = 1;
  collected = 0;
  sabotaged = 0;
  missed = 0;
  /** Buildings the infection has already reached (1 = yes). */
  touched: Uint8Array;

  constructor(buildingCount: number) {
    this.touched = new Uint8Array(buildingCount);
  }

  update(sim: Simulation): void {
    if (sim.tick % 10 !== 0) return;
    const before = this.bubbles.length;
    this.bubbles = this.bubbles.filter((b) => b.expiresAt > sim.tick);
    this.missed += before - this.bubbles.length;

    for (let b = 0; b < this.touched.length; b++) {
      if (this.touched[b] === 1) continue;
      if (sim.bContagious[b] > 0 || sim.bZombies[b] > 0) {
        this.touched[b] = 1;
        if (sim.rng.chance(BUBBLE_CONFIG.newBuildingChance)) this.spawn(sim, 'dna', b, BUBBLE_CONFIG.newBuildingDna);
      }
    }

    const rs = sim.resistance.state;
    if (rs.stage >= 1 && rs.cure < 100 && sim.rng.chance(10 / BUBBLE_CONFIG.researchEvery)) {
      const open = sim.resistance.hospitals.filter(
        (h) => sim.bZombies[h.id] === 0 && sim.territory.states[h.district] !== 'dominated' && !this.bubbles.some((x) => x.building === h.id),
      );
      if (open.length > 0) this.spawn(sim, 'research', sim.rng.pick(open).id, BUBBLE_CONFIG.sabotageCure);
    }
  }

  onBarricadeBroken(sim: Simulation, building: number): void {
    this.spawn(sim, 'dna', building, BUBBLE_CONFIG.barricadeDna);
  }

  onDistrictWorse(sim: Simulation, district: number, to: DistrictState): void {
    const amount = BUBBLE_CONFIG.districtDna[to];
    if (amount <= 0) return;
    const candidates = sim.city.buildings.filter((b) => b.district === district && (sim.bZombies[b.id] > 0 || sim.bContagious[b.id] > 0));
    const pool = candidates.length > 0 ? candidates : sim.city.buildings.filter((b) => b.district === district);
    if (pool.length > 0) this.spawn(sim, 'dna', sim.rng.pick(pool).id, amount);
  }

  spawn(sim: Simulation, kind: BubbleKind, building: number, amount: number): Bubble | null {
    if (this.bubbles.length >= BUBBLE_CONFIG.max) return null;
    const life = kind === 'dna' ? BUBBLE_CONFIG.dnaLifetime : BUBBLE_CONFIG.researchLifetime;
    const bubble: Bubble = { id: this.nextId++, kind, building, amount, spawnedAt: sim.tick, expiresAt: sim.tick + life };
    this.bubbles.push(bubble);
    sim.emit('bubble:spawned', { id: bubble.id });
    return bubble;
  }

  /** Pop a bubble (player tap). Returns it, or null if it is gone. */
  collect(sim: Simulation, id: number): Bubble | null {
    const k = this.bubbles.findIndex((b) => b.id === id);
    if (k < 0) return null;
    const [bubble] = this.bubbles.splice(k, 1);
    if (bubble.kind === 'dna') {
      sim.resources.addDna(bubble.amount);
      this.collected++;
    } else {
      sim.resistance.sabotage(bubble.amount);
      this.sabotaged++;
    }
    return bubble;
  }
}
