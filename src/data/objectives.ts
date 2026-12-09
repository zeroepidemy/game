import type { Simulation } from '@/simulation/Simulation';

/** Short goals shown one at a time; they teach the mechanics and pay DNA. */
export interface ObjectiveDef {
  title: string;
  target: number;
  reward: number;
  progress(sim: Simulation): number;
}

const spreadDistricts = (sim: Simulation): number => sim.territory.states.filter((s) => s !== 'stable').length;
const collapsed = (sim: Simulation): number => sim.territory.states.filter((s) => s === 'collapsing' || s === 'dominated').length;

export const OBJECTIVES: ObjectiveDef[] = [
  { title: 'Infecte 15 pessoas', target: 15, reward: 3, progress: (s) => s.infection.totals.infectedEver },
  { title: 'Faça o primeiro morto se levantar', target: 1, reward: 3, progress: (s) => s.infection.totals.zombiesEver },
  { title: 'Toque em 3 bolhas de DNA 🧬', target: 3, reward: 4, progress: (s) => s.bubbles.collected },
  { title: 'Compre 2 evoluções', target: 2, reward: 3, progress: (s) => s.evolutions.owned.length },
  { title: 'Use o Chamado da horda em um prédio', target: 1, reward: 4, progress: (s) => s.objectives.stats.rallies },
  { title: 'Leve a infecção a 3 bairros', target: 3, reward: 5, progress: spreadDistricts },
  { title: 'Sabote a pesquisa da cura 2 vezes 🧪', target: 2, reward: 5, progress: (s) => s.bubbles.sabotaged },
  { title: 'Rompa 2 barricadas', target: 2, reward: 6, progress: (s) => s.objectives.stats.barricadesBroken },
  { title: 'Leve um bairro ao colapso', target: 1, reward: 8, progress: collapsed },
  { title: 'Domine 2 bairros', target: 2, reward: 10, progress: (s) => s.territory.dominatedCount },
  { title: 'Tenha 400 zumbis ao mesmo tempo', target: 400, reward: 12, progress: (s) => s.totalZombies() },
  { title: 'Domine 4 bairros', target: 4, reward: 15, progress: (s) => s.territory.dominatedCount },
];
