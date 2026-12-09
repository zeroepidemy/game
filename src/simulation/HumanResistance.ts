import { RESISTANCE_CONFIG as CFG, type AlertStage } from '@/data/balance';
import { CURE_MILESTONES } from '@/data/challenge';
import { POPULATION_CONFIG } from '@/data/population';
import { nextStep } from '@/world/Pathfinding';
import type { CityBuilding } from '@/world/City';
import { Health } from './HealthState';
import { NONE, OUTSIDE } from './Population';
import type { Simulation } from './Simulation';

export type UnitType = 'police' | 'military';

export interface Unit {
  id: number;
  type: UnitType;
  x: number;
  y: number;
  hp: number;
  cooldown: number;
  /** Building the unit is heading to (objective), or NONE. */
  objective: number;
  /** Ticks until the objective is re-evaluated. */
  replan: number;
}

export interface Shot {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  military: boolean;
}

export interface ResistanceState {
  alert: number;
  stage: AlertStage;
  cure: number;
  rescued: number;
  unitsLost: number;
  nextUnitId: number;
  respawnTimer: { police: number; military: number };
  /** Cure milestones reached (index into CURE_MILESTONES). */
  milestone: number;
}

/**
 * Human response AI (simple but functional):
 * alert escalation -> hospitals isolate and cure, cure research ->
 * quarantine, shelters with barricades, evacuation -> police -> military.
 */
export class HumanResistance {
  readonly state: ResistanceState = {
    alert: 0,
    stage: 0,
    cure: 0,
    rescued: 0,
    unitsLost: 0,
    nextUnitId: 1,
    respawnTimer: { police: 0, military: 0 },
    milestone: 0,
  };
  units: Unit[] = [];
  /** Shots fired during the last tick (for rendering). */
  shots: Shot[] = [];
  /** Hospital beds per building (0 for non-hospitals). */
  readonly beds: Int32Array;
  /** Isolated patients per building (rebuilt each tick). */
  readonly isolated: Int32Array;
  /** Evacuation shelter per district (NONE if none). */
  evacuationTarget: number[] = [];
  /** Districts under quarantine. */
  quarantined: boolean[] = [];
  private lastDeaths = 0;
  hospitals: CityBuilding[] = [];
  private shelters: CityBuilding[] = [];

  constructor(sim: Simulation) {
    const nb = sim.city.buildings.length;
    this.beds = new Int32Array(nb);
    this.isolated = new Int32Array(nb);
    for (const b of sim.city.buildings) {
      if (b.def.medical) {
        this.beds[b.id] = Math.round(b.w * b.h * b.floors * CFG.bedsPerTileFloor);
        this.hospitals.push(b);
      }
      if (b.def.shelter) this.shelters.push(b);
    }
    this.quarantined = sim.city.districts.map(() => false);
    this.evacuationTarget = sim.city.districts.map(() => NONE);
  }

  /** Re-align internal counters after loading a save. */
  syncCounters(sim: Simulation): void {
    this.lastDeaths = sim.infection.totals.deaths;
    this.state.milestone ??= 0;
    this.applyMilestones(sim);
  }

  /** Multipliers from cure milestones already reached. */
  private milestoneMul(key: 'hospitalCureMul' | 'researchMul' | 'transmissionMul'): number {
    let m = 1;
    for (let k = 0; k < this.state.milestone; k++) m *= CURE_MILESTONES[k][key];
    return m;
  }

  private applyMilestones(sim: Simulation): void {
    sim.infection.transmissionMul = this.milestoneMul('transmissionMul');
  }

  /** Research sabotage (tapping a research bubble). */
  sabotage(amount: number): void {
    this.state.cure = Math.max(0, this.state.cure - amount);
  }

  get stageName(): string {
    return CFG.stageNames[this.state.stage];
  }

  /** Called once per tick after aggregates are up to date. */
  update(sim: Simulation): void {
    this.shots.length = 0;
    this.updateAlert(sim);
    this.updateHospitals(sim);
    if (this.state.stage >= 2) {
      if (sim.tick % 10 === 0) this.updateQuarantine(sim);
      this.repairBarricades(sim);
    }
    if (this.state.stage >= 3) this.spawnUnits(sim, 'police');
    if (this.state.stage >= 4) this.spawnUnits(sim, 'military');
    this.updateUnits(sim);
  }

  // ---------------------------------------------------------------- alert
  private updateAlert(sim: Simulation): void {
    const t = sim.infection.traits;
    const deaths = sim.infection.totals.deaths;
    const newDeaths = deaths - this.lastDeaths;
    this.lastDeaths = deaths;
    let symptomatic = 0;
    for (let b = 0; b < sim.bSymptomatic.length; b++) symptomatic += sim.bSymptomatic[b];
    const zombies = sim.totalZombies();
    const gain =
      (symptomatic * CFG.alertPerSymptomatic + zombies * CFG.alertPerZombie + newDeaths * CFG.alertPerDeath) *
      (1 - t.stealth) *
      POPULATION_CONFIG.minutesPerTick;
    this.raiseAlert(sim, gain);
  }

  raiseAlert(sim: Simulation, amount: number): void {
    const s = this.state;
    s.alert = Math.min(100, s.alert + amount);
    let stage: AlertStage = 0;
    CFG.stageThresholds.forEach((th, k) => {
      if (s.alert >= th) stage = (k + 1) as AlertStage;
    });
    if (stage > s.stage) {
      s.stage = stage;
      if (stage >= 2) this.fortifyShelters(sim);
      sim.emit('resistance:stage', { stage, name: CFG.stageNames[stage] });
    }
  }

  // ------------------------------------------------------------ hospitals
  private updateHospitals(sim: Simulation): void {
    const pop = sim.pop;
    const s = this.state;
    this.isolated.fill(0);
    let working = 0;
    for (const h of this.hospitals) {
      const id = h.id;
      for (let k = sim.occStart[id]; k < sim.occStart[id + 1]; k++) {
        const i = sim.occList[k];
        if (pop.health[i] === Health.Isolated) this.isolated[id]++;
      }
      if (s.stage < 1) continue;
      // A hospital works while it has no zombies inside and its district is not dominated.
      const works = sim.bZombies[id] === 0 && sim.territory.states[h.district] !== 'dominated';
      if (works) working++;
      if (!works) continue;
      const cure = CFG.cureChancePerMinute * this.milestoneMul('hospitalCureMul') * (1 - sim.infection.traits.treatmentResistance) * POPULATION_CONFIG.minutesPerTick;
      for (let k = sim.occStart[id]; k < sim.occStart[id + 1]; k++) {
        const i = sim.occList[k];
        const hi = pop.health[i];
        if (hi === Health.Symptomatic && this.isolated[id] < this.beds[id]) {
          pop.health[i] = Health.Isolated; // keeps timer: disease keeps progressing
          this.isolated[id]++;
        } else if (hi === Health.Isolated && sim.rng.next() < cure) {
          pop.health[i] = Health.Healthy;
          pop.timer[i] = 0;
          this.isolated[id]--;
          s.rescued++;
        }
      }
    }
    if (s.stage >= 1 && s.cure < 100) {
      const military = s.stage >= 4 ? 1.5 : 1;
      // Research funding grows with public alarm.
      const urgency = 0.3 + 0.7 * (s.alert / 100);
      // Aggressive mutations draw more scientists (cureBoost); milestones speed research up.
      const focus = Math.max(0.5, 1 + sim.evolutions.cureBoost) * this.milestoneMul('researchMul');
      s.cure = Math.min(
        100,
        s.cure +
          CFG.researchPerHospitalMinute * working * military * urgency * focus * (1 - sim.infection.traits.treatmentResistance * 0.7) * POPULATION_CONFIG.minutesPerTick,
      );
      while (s.milestone < CURE_MILESTONES.length && s.cure >= CURE_MILESTONES[s.milestone].at) {
        const m = CURE_MILESTONES[s.milestone];
        s.milestone++;
        this.applyMilestones(sim);
        this.raiseAlert(sim, m.alert);
        sim.emit('cure:milestone', { percent: m.at, name: m.name, text: m.text });
      }
    }
  }

  /** Nearest hospital with free beds and no zombies, or NONE. */
  hospitalFor(sim: Simulation, i: number): number {
    const idx = sim.city.idx(Math.floor(sim.pop.x[i]), Math.floor(sim.pop.y[i]));
    let best = NONE;
    let bestD = Infinity;
    for (const h of this.hospitals) {
      if (sim.bZombies[h.id] > 0 || this.isolated[h.id] >= this.beds[h.id]) continue;
      const d = h.flow[idx];
      if (d < bestD) {
        bestD = d;
        best = h.id;
      }
    }
    return best;
  }

  // ----------------------------------------------- quarantine & shelters
  private fortifyShelters(sim: Simulation): void {
    for (const b of this.shelters) {
      if (sim.bZombies[b.id] > 0) continue;
      sim.barricade[b.id] = Math.max(sim.barricade[b.id], this.maxBarricade(b));
    }
  }

  maxBarricade(b: CityBuilding): number {
    return CFG.shelterBarricade + b.floors * CFG.shelterBarricadePerFloor;
  }

  private repairBarricades(sim: Simulation): void {
    for (const b of this.shelters) {
      if (sim.barricade[b.id] <= 0 || sim.bHumans[b.id] < 10) continue;
      sim.barricade[b.id] = Math.min(this.maxBarricade(b), sim.barricade[b.id] + 0.04);
    }
  }

  private updateQuarantine(sim: Simulation): void {
    const city = sim.city;
    for (let d = 0; d < city.districts.length; d++) {
      const st = sim.territory.states[d];
      this.quarantined[d] = st !== 'stable' && st !== 'suspected';
    }
    // Evacuation target per district: closest intact shelter, preferring calmer districts.
    for (let d = 0; d < city.districts.length; d++) {
      const dd = city.districts[d];
      const cx = Math.floor((dd.x0 + dd.x1) / 2);
      const cy = dd.y0 === 0 ? 10 : dd.y0 + 10;
      const idx = city.idx(Math.min(city.width - 1, cx), Math.min(city.height - 1, cy));
      let best = NONE;
      let bestScore = Infinity;
      for (const b of this.shelters) {
        if (sim.bZombies[b.id] > 0 || sim.barricade[b.id] <= 0) continue;
        const penalty = sim.territory.control[b.district] * 80;
        const score = b.flow[idx] + penalty;
        if (score < bestScore) {
          bestScore = score;
          best = b.id;
        }
      }
      this.evacuationTarget[d] = best;
    }
  }

  /**
   * Crisis destination for human i (or NONE to follow the routine).
   * Called by the population routine for every mobile human.
   */
  override(sim: Simulation, i: number): number {
    const s = this.state;
    if (s.stage === 0) return NONE;
    const pop = sim.pop;
    const h = pop.health[i];
    if (h === Health.Symptomatic) {
      const hosp = this.hospitalFor(sim, i);
      return hosp !== NONE ? hosp : pop.home[i];
    }
    if (s.stage < 2) return NONE;
    const loc = pop.location[i];
    // Stay inside an intact shelter.
    if (loc !== OUTSIDE && sim.barricade[loc] > 0 && sim.bZombies[loc] === 0) return loc;
    const homeDistrict = sim.city.buildings[pop.home[i]].district;
    const here = sim.districtOfAgent(i);
    const evacuate = sim.territory.control[here] >= CFG.evacuateAtControl || sim.territory.control[homeDistrict] >= CFG.evacuateAtControl;
    if (evacuate) {
      const target = this.evacuationTarget[here] !== NONE ? this.evacuationTarget[here] : this.evacuationTarget[homeDistrict];
      if (target !== NONE) return target;
    }
    if (this.quarantined[homeDistrict] || this.quarantined[here]) return sim.safePlace(i);
    return NONE;
  }

  // ---------------------------------------------------------------- units
  private spawnUnits(sim: Simulation, type: UnitType): void {
    const cfg = CFG[type];
    const station = sim.city.buildings.find((b) => (type === 'police' ? b.def.police : b.def.military));
    if (!station || sim.bZombies[station.id] > 0) return;
    const have = this.units.filter((u) => u.type === type).length;
    if (have >= cfg.count) return;
    const timer = this.state.respawnTimer;
    if (timer[type] > 0) {
      timer[type] -= POPULATION_CONFIG.minutesPerTick;
      return;
    }
    // First deployment spawns the whole squad; later losses respawn one at a time.
    const n = have === 0 && timer[type] === 0 ? cfg.count : 1;
    for (let k = 0; k < n; k++) {
      this.units.push({
        id: this.state.nextUnitId++,
        type,
        x: station.doorX + 0.5 + (k % 3) * 0.2,
        y: station.doorY + 0.5,
        hp: cfg.hp,
        cooldown: 0,
        objective: NONE,
        replan: 0,
      });
    }
    timer[type] = cfg.respawnMinutes;
    if (n > 1) sim.emit('resistance:deployed', { type, count: n });
  }

  private updateUnits(sim: Simulation): void {
    if (this.units.length === 0) return;
    const pop = sim.pop;
    const zg = sim.zombieGrid;
    const survivors: Unit[] = [];
    for (const u of this.units) {
      const cfg = CFG[u.type];
      if (u.cooldown > 0) u.cooldown--;
      const target = zg.size > 0 ? zg.nearest(u.x, u.y, 8, pop.x, pop.y, -1, (j) => pop.health[j] === Health.Reanimated) : -1;
      if (target >= 0) {
        const d = Math.hypot(pop.x[target] - u.x, pop.y[target] - u.y);
        if (d <= cfg.range) {
          if (u.cooldown === 0) {
            u.cooldown = cfg.cooldown;
            this.shots.push({ fromX: u.x, fromY: u.y, toX: pop.x[target], toY: pop.y[target], military: u.type === 'military' });
            if (sim.infection.damageZombie(sim, target, cfg.damage)) sim.emit('resistance:kill', { type: u.type });
          }
          // Soldiers keep distance; police hold position.
          if (d < 1.2 && u.type === 'military') this.moveUnit(sim, u, u.x * 2 - pop.x[target], u.y * 2 - pop.y[target], cfg.speed * 0.6);
        } else {
          this.moveUnit(sim, u, pop.x[target], pop.y[target], cfg.speed);
        }
      } else {
        this.pursueObjective(sim, u, cfg.speed);
      }
      // Zombies in contact bite units.
      if (zg.size > 0) {
        const biter = zg.nearest(u.x, u.y, 0.7, pop.x, pop.y);
        if (biter >= 0 && pop.health[biter] === Health.Reanimated && sim.rng.next() < CFG.unitBiteChance * (u.type === 'military' ? 0.5 : 1)) {
          u.hp -= 1;
        }
      }
      if (u.hp > 0) survivors.push(u);
      else {
        this.state.unitsLost++;
        sim.emit('resistance:unitLost', { type: u.type });
      }
    }
    this.units = survivors;
  }

  private pursueObjective(sim: Simulation, u: Unit, speed: number): void {
    const city = sim.city;
    if (--u.replan <= 0 || u.objective === NONE || sim.bZombies[u.objective] === 0) {
      u.replan = 60;
      u.objective = this.pickObjective(sim, u);
    }
    if (u.objective === NONE) return;
    const b = city.buildings[u.objective];
    const tx = Math.floor(u.x);
    const ty = Math.floor(u.y);
    if (tx === b.doorX && ty === b.doorY) {
      // Clear the building: damage zombies inside.
      if (sim.bZombies[b.id] > 0) {
        const p = CFG.clearBuildingRate * CFG[u.type].damage;
        for (let k = sim.occStart[b.id]; k < sim.occStart[b.id + 1]; k++) {
          const i = sim.occList[k];
          if (sim.pop.health[i] === Health.Reanimated && sim.rng.next() < p) {
            sim.infection.damageZombie(sim, i, 1);
            this.shots.push({ fromX: u.x, fromY: u.y, toX: b.doorX + 0.5, toY: b.doorY - 0.2, military: u.type === 'military' });
          }
        }
      }
      return;
    }
    const next = nextStep(city, b.flow, tx, ty);
    if (next < 0) return;
    this.moveUnit(sim, u, (next % city.width) + 0.5, Math.floor(next / city.width) + 0.5, speed);
  }

  /** Police: nearest infested building; military: the most infested building (recovery). */
  private pickObjective(sim: Simulation, u: Unit): number {
    const city = sim.city;
    const idx = city.idx(Math.floor(u.x), Math.floor(u.y));
    let best = NONE;
    let bestScore = -Infinity;
    for (const b of city.buildings) {
      const z = sim.bZombies[b.id];
      if (z === 0) continue;
      const d = b.flow[idx];
      if (!Number.isFinite(d)) continue;
      const score = u.type === 'military' ? z * 2 - d * 0.5 : z - d * 2;
      if (score > bestScore) {
        bestScore = score;
        best = b.id;
      }
    }
    return best;
  }

  private moveUnit(sim: Simulation, u: Unit, tx: number, ty: number, speed: number): void {
    const dx = tx - u.x;
    const dy = ty - u.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-4) return;
    const step = Math.min(speed, d);
    const nx = u.x + (dx / d) * step;
    const ny = u.y + (dy / d) * step;
    const city = sim.city;
    if (city.isWalkable(Math.floor(nx), Math.floor(ny))) {
      u.x = nx;
      u.y = ny;
    } else if (city.isWalkable(Math.floor(nx), Math.floor(u.y))) u.x = nx;
    else if (city.isWalkable(Math.floor(u.x), Math.floor(ny))) u.y = ny;
  }

  /** Unit strength present in a district (for territory control). */
  unitPower(district: number, sim: Simulation): number {
    let p = 0;
    for (const u of this.units) if (sim.city.districtOf(u.x, u.y) === district) p += u.type === 'military' ? 2 : 1;
    return p;
  }
}
