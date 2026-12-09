import { CATEGORY_LABEL, type EvolutionCategory } from '@/data/evolutions/types';
import type { Simulation } from '@/simulation/Simulation';
import { infectionProfile } from '@/systems/InfectionProfile';
import { button, el, fmt } from './dom';
import { Sheet } from './Sheet';
import { EVOLUTION_ECONOMY } from '@/data/challenge';

const CATEGORIES: EvolutionCategory[] = ['expansion', 'mutation', 'lethality', 'resistance', 'specialization', 'abilities'];

/** Evolution tree: headline attributes + purchasable evolutions by category. */
export class EvolutionSheet extends Sheet {
  constructor(
    private readonly sim: Simulation,
    private readonly onBuy: (id: string) => void,
  ) {
    super('Evoluir NECROSE');
  }

  override show(): void {
    this.render();
    super.show();
  }

  render(): void {
    const sim = this.sim;
    const r = sim.resources.r;
    const p = infectionProfile(sim.infection.traits, sim.infection.classDef.traits);
    const nodes: HTMLElement[] = [];
    nodes.push(el('p', '', `DNA disponível: ${fmt(Math.floor(r.dna))} · Consciência: ${fmt(r.consciousness)}`));
    nodes.push(
      el(
        'p',
        'muted',
        `Cada evolução encarece as próximas (+${Math.round(EVOLUTION_ECONOMY.costScalingPerOwned * 100)}% por evolução). Algumas são excludentes: escolha um caminho. Mutações agressivas aceleram a pesquisa da cura.`,
      ),
    );
    const meters = el('div', 'meters');
    for (const [label, v] of [
      ['Contágio', p.spread],
      ['Severidade', p.severity],
      ['Letalidade', p.lethality],
      ['Resistência', p.resistance],
    ] as const) {
      const m = el('div', 'meter');
      const bar = el('div');
      bar.style.width = `${v}%`;
      bar.style.background = 'var(--zombie)';
      m.append(bar);
      meters.append(el('span', '', label), m);
    }
    nodes.push(meters);

    for (const cat of CATEGORIES) {
      const group = el('div', 'evo-group');
      group.append(el('h4', '', CATEGORY_LABEL[cat]));
      for (const def of sim.evolutions.defs.filter((d) => d.category === cat)) {
        const owned = sim.evolutions.has(def.id);
        const blocked = !owned && sim.evolutions.blockedBy(def.id) !== undefined;
        const check = sim.evolutions.check(def.id, r.dna, r.consciousness);
        const card = el('div', `evo ${owned ? 'owned' : ''} ${blocked ? 'blocked' : ''}`.trim());
        const info = el('div', 'info');
        info.append(el('div', 'name', def.name), el('div', 'desc', def.description));
        if (!owned && !check.ok && check.reason) info.append(el('div', 'req', check.reason));
        const action = owned
          ? el('span', 'v zombie', '✓')
          : button(blocked ? '✕' : `${sim.evolutions.cost(def.id)} DNA`, check.ok ? 'primary' : '', () => {
              this.onBuy(def.id);
              this.render();
            });
        if (!owned && !check.ok) (action as HTMLButtonElement).disabled = true;
        card.append(info, action);
        group.append(card);
      }
      nodes.push(group);
    }
    this.body.replaceChildren(...nodes);
  }
}
