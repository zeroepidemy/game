import type { Simulation } from '@/simulation/Simulation';
import { OUTCOME_TEXT } from '@/systems/OutcomeSystem';
import { GAME_CONFIG } from '@/data/config';
import { button, el, fmt } from './dom';

/** Title screen: new game / continue saved game. */
export class StartScreen {
  readonly root = el('div', 'modal center');

  constructor(savedDay: number | null, onNew: () => void, onContinue: () => void) {
    const sheet = el('div', 'sheet');
    sheet.append(
      el('h2', 'title', GAME_CONFIG.title.toUpperCase()),
      el('p', '', 'Você é a NECROSE. Domine os seis bairros de Porto Esperança antes que a cura fique pronta.'),
      howTo(),
      el('p', 'muted', 'Arraste para mover · pinça para zoom · toque em prédios e bairros para ver detalhes.'),
    );
    const actions = el('div', 'controls');
    if (savedDay !== null) {
      const cont = button(`Continuar (dia ${savedDay})`, 'primary', () => {
        this.root.remove();
        onContinue();
      });
      actions.append(cont);
    }
    actions.append(
      button('Nova partida', savedDay === null ? 'primary' : '', () => {
        this.root.remove();
        onNew();
      }),
    );
    sheet.append(actions, el('p', 'muted', `v${GAME_CONFIG.version}`));
    this.root.append(sheet);
  }
}

function howTo(): HTMLElement {
  const list = el('ol', 'howto');
  for (const step of [
    'Toque num prédio para escolher o paciente zero.',
    'Estoure as bolhas 🧬 para ganhar DNA e as bolhas 🧪 dos hospitais para atrasar a cura. Elas somem rápido!',
    'Evolua com DNA, mas escolha um caminho: cada evolução encarece a próxima e algumas se excluem.',
    'Use o Chamado para mandar a horda atacar abrigos e hospitais. À noite os zumbis ficam mais fortes.',
    'Siga os objetivos 🎯 para ganhar DNA extra.',
  ]) list.append(el('li', '', step));
  return list;
}

/** End screen with the outbreak report. */
export class EndScreen {
  readonly root = el('div', 'modal center');

  constructor(sim: Simulation, onRestart: () => void) {
    const o = sim.outcome!;
    const text = OUTCOME_TEXT[o.reason];
    const t = sim.infection.totals;
    const sheet = el('div', 'sheet');
    sheet.append(el('h2', o.victory ? 'v zombie' : 'v warn', `${o.victory ? 'Vitória' : 'Derrota'}: ${text.title}`), el('p', '', text.text));
    const report = el('div', 'report');
    const add = (k: string, v: string): void => {
      report.append(el('span', 'muted', k), el('span', 'v', v));
    };
    const day = Math.floor(o.tick / 1440) + 1;
    add('Duração', `${day} dias`);
    add('Pessoas infectadas', fmt(t.infectedEver));
    add('Zumbis criados', fmt(t.zombiesEver));
    add('Pico de zumbis', fmt(t.peakZombies));
    add('Mortes', fmt(t.deaths));
    add('Mordidas', fmt(t.bites));
    add('Zumbis neutralizados', fmt(t.zombiesDestroyed));
    add('Pessoas curadas', fmt(sim.resistance.state.rescued));
    add('Unidades humanas abatidas', fmt(sim.resistance.state.unitsLost));
    add('Bairros dominados', `${sim.territory.dominatedCount} de ${sim.city.districts.length}`);
    add('Cura', `${Math.floor(sim.resistance.state.cure)}%`);
    add('Evoluções', `${sim.evolutions.owned.length} de ${sim.evolutions.defs.length}`);
    sheet.append(report);
    const actions = el('div', 'controls');
    actions.append(
      button('Nova partida', 'primary', onRestart),
      button('Continuar observando', '', () => this.root.remove()),
    );
    sheet.append(actions);
    this.root.append(sheet);
  }
}
