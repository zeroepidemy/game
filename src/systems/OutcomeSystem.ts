import { OUTCOME_CONFIG as CFG } from '@/data/balance';
import type { Simulation } from '@/simulation/Simulation';

export type OutcomeReason = 'domination' | 'extinction' | 'cure' | 'eradicated';

export interface Outcome {
  victory: boolean;
  reason: OutcomeReason;
  tick: number;
}

export const OUTCOME_TEXT: Record<OutcomeReason, { title: string; text: string }> = {
  domination: { title: 'Cidade dominada', text: 'Todos os bairros caíram e não resta nenhuma comunidade humana organizada.' },
  extinction: { title: 'Fim da humanidade', text: 'Os últimos sobreviventes desapareceram. A NECROSE reina sobre a cidade.' },
  cure: { title: 'A cura foi encontrada', text: 'Os hospitais concluíram a cura e a infecção foi contida.' },
  eradicated: { title: 'Infecção erradicada', text: 'Não restou nenhum portador nem zumbi. A cidade sobreviveu.' },
};

/** Configurable victory / defeat conditions (see OUTCOME_CONFIG). */
export function evaluateOutcome(sim: Simulation): Outcome | null {
  if (!sim.infection.started) return null;
  const tick = sim.tick;
  if (CFG.cureDefeat && sim.resistance.state.cure >= 100) return { victory: false, reason: 'cure', tick };

  const humans = sim.totalHumans();
  const carriers = sim.totalCarriers();
  const zombies = sim.totalZombies();
  if (CFG.eradicationDefeat && carriers === 0 && zombies === 0 && humans > 0) return { victory: false, reason: 'eradicated', tick };

  if (humans === 0) return { victory: true, reason: 'extinction', tick };
  let community = false;
  for (let b = 0; b < sim.bHumans.length; b++) {
    if (sim.bHumans[b] >= CFG.communityMinHumans) {
      community = true;
      break;
    }
  }
  if (community) return null;
  const allDominated = sim.territory.dominatedCount === sim.city.districts.length;
  const fewSurvivors = humans <= sim.pop.count * CFG.maxSurvivorShare;
  if (allDominated || (!CFG.requireAllDistricts && fewSurvivors)) return { victory: true, reason: 'domination', tick };
  return null;
}
