import type { Simulation } from '@/simulation/Simulation';
import { DISTRICT_STATE_LABEL } from '@/systems/TerritorySystem';
import { el, fmt, pct } from './dom';
import { Sheet } from './Sheet';

const STATE_CLASS: Record<string, string> = {
  stable: 'state-stable',
  suspected: 'state-suspected',
  active: 'state-active',
  collapsing: 'state-collapsing',
  dominated: 'state-dominated',
};

/** Territory overview: one card per district. */
export class DistrictSheet extends Sheet {
  constructor(private readonly sim: Simulation) {
    super('Bairros');
  }

  override show(): void {
    this.render();
    super.show();
  }

  render(): void {
    const sim = this.sim;
    const grid = el('div', 'districts');
    sim.city.districts.forEach((d, id) => {
      const s = sim.districtStats[id];
      const st = sim.territory.states[id];
      const card = el('div', 'district-card');
      card.append(
        el('div', 'name', d.name),
        el('div', STATE_CLASS[st], DISTRICT_STATE_LABEL[st]),
        el('div', '', `Contaminação ${pct(sim.territory.infection[id])}`),
        el('div', '', `Controle zumbi ${pct(sim.territory.control[id])}`),
        el('div', 'muted', `${fmt(s.humans)} humanos · ${fmt(s.zombies)} zumbis`),
        el('div', 'muted', sim.resistance.quarantined[id] ? 'Em quarentena' : 'Sem quarentena'),
      );
      grid.append(card);
    });
    const summary = el(
      'p',
      '',
      `Resistência: ${sim.resistance.stageName} · ${sim.resistance.units.length} unidades em campo · ${fmt(sim.resistance.state.rescued)} curados`,
    );
    this.body.replaceChildren(summary, grid);
  }
}
