import type { Simulation } from '@/simulation/Simulation';
import { GAME_CONFIG } from '@/data/config';
import { el, fmt, pct, setText } from './dom';
import { isNight } from '@/data/challenge';

/** Top HUD: clock, population and resource counters, alert and cure meters. */
export class Hud {
  readonly root = el('div', 'bar top');
  private readonly v: Record<string, HTMLElement> = {};
  private readonly alertBar = el('div');
  private readonly cureBar = el('div');
  private readonly alertLabel = el('span', '', 'Normalidade');
  private readonly cureLabel = el('span', '', 'Cura 0%');
  /** Current objective pill (below the HUD). */
  readonly objective = el('div', 'objective');
  private readonly objTitle = el('span', 'obj-title');
  private readonly objProgress = el('span', 'obj-progress');

  constructor() {
    const r1 = el('div', 'top-row');
    this.v.clock = el('span');
    this.v.fps = el('span', 'muted');
    this.v.night = el('span', 'night');
    r1.append(el('span', 'title', GAME_CONFIG.title.toUpperCase()), this.v.clock, this.v.night, el('span', 'grow'), this.v.fps);
    this.objective.append(el('span', '', '🎯'), this.objTitle, this.objProgress);
    this.objective.hidden = true;

    const stats = el('div', 'stats');
    const stat = (key: string, label: string, cls: string): void => {
      const s = el('div', 'stat');
      this.v[key] = el('span', `v ${cls}`);
      s.append(el('span', 'k', label), this.v[key]);
      stats.append(s);
    };
    stat('humans', 'Humanos', 'human');
    stat('carriers', 'Infectados', 'warn');
    stat('zombies', 'Zumbis', 'zombie');
    stat('dead', 'Mortos', '');
    stat('dna', 'DNA', 'dna');
    stat('biomass', 'Biomassa', 'zombie');
    stat('consciousness', 'Consciência', '');
    stat('domination', 'Domínio', 'zombie');

    const meters = el('div', 'meters');
    const alert = el('div', 'meter alert');
    alert.append(this.alertBar);
    const cure = el('div', 'meter');
    cure.append(this.cureBar);
    meters.append(this.alertLabel, alert, this.cureLabel, cure);
    this.root.append(r1, stats, meters);
  }

  update(sim: Simulation, fps: number): void {
    const m = sim.minuteOfDay;
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    setText(this.v.clock, `Dia ${sim.day} · ${hh}:${mm}`);
    setText(this.v.night, isNight(m) ? '🌙 Noite' : '');
    const obj = sim.objectives.current;
    this.objective.hidden = !sim.infection.started || obj === null;
    if (obj) {
      setText(this.objTitle, obj.title);
      setText(this.objProgress, `${fmt(sim.objectives.progress(sim))}/${fmt(obj.target)} · +${obj.reward} DNA`);
    }
    setText(this.v.fps, `${Math.round(fps)} fps`);
    setText(this.v.humans, fmt(sim.totalHumans()));
    setText(this.v.carriers, fmt(sim.totalCarriers()));
    setText(this.v.zombies, fmt(sim.totalZombies()));
    setText(this.v.dead, fmt(sim.totalDead()));
    const r = sim.resources.r;
    setText(this.v.dna, fmt(Math.floor(r.dna)));
    setText(this.v.biomass, fmt(Math.floor(r.biomass)));
    setText(this.v.consciousness, fmt(r.consciousness));
    setText(this.v.domination, pct(r.domination));
    const rs = sim.resistance.state;
    setText(this.alertLabel, sim.resistance.stageName);
    this.alertBar.style.width = `${rs.alert}%`;
    setText(this.cureLabel, `Cura ${Math.floor(rs.cure)}%`);
    this.cureBar.style.width = `${rs.cure}%`;
  }
}
