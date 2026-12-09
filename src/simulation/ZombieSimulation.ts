import { Health, isHuman } from './HealthState';
import { NONE, OUTSIDE, stepTowardsBuilding } from './Population';
import type { Simulation } from './Simulation';
import { DX, DY } from '@/world/Pathfinding';
import { RALLY_CONFIG } from '@/data/challenge';

/**
 * Basic zombie behaviour:
 * - inside a building with humans: stay (bites are resolved by InfectionSystem);
 * - inside an empty building: leave;
 * - outside: chase the nearest visible human, otherwise walk to a crowded
 *   building (horde intelligence), otherwise wander;
 * - at a barricaded door: damage the barricade until it falls.
 */
export function updateZombies(sim: Simulation): void {
  const pop = sim.pop;
  const city = sim.city;
  const t = sim.infection.traits;
  const speed = t.zombieSpeed * sim.infection.speedBoost;
  const sense = t.zombieSense + sim.infection.senseBonus;
  const grid = sim.humanGrid;
  const abilities = sim.abilities;

  for (let i = 0; i < pop.count; i++) {
    if (pop.health[i] !== Health.Reanimated) continue;
    const loc = pop.location[i];
    if (loc !== OUTSIDE) {
      if (sim.bHumans[loc] > 0) continue;
      pop.exitBuilding(i, city.buildings[loc]);
      pop.dest[i] = NONE;
    }

    const xi = pop.x[i];
    const yi = pop.y[i];
    // Horde command: march to the target, only snapping at prey right next to them.
    const rallied = abilities.isRallied(sim, i);

    // 1) Chase nearest outdoor human within sense radius. The search runs every
    //    3rd tick per zombie (staggered); in between the current prey is kept.
    let prey = pop.target[i];
    if (prey !== NONE && (pop.location[prey] !== OUTSIDE || !isHuman(pop.health[prey]))) prey = NONE;
    if (grid.size === 0) prey = NONE;
    else if (prey === NONE || (sim.tick + i) % 3 === 0) prey = grid.nearest(xi, yi, rallied ? 1.5 : sense, pop.x, pop.y);
    if (prey >= 0) {
      pop.target[i] = prey;
      moveDirect(sim, i, pop.x[prey], pop.y[prey], speed);
      continue;
    }
    pop.target[i] = NONE;

    // 2) Head to a building with people inside.
    let dest = rallied ? abilities.rallyTarget : pop.dest[i];
    if (dest !== NONE && sim.bHumans[dest] === 0 && !rallied) dest = NONE;
    if (dest === NONE && (sim.tick + i) % 15 === 0 && sim.rng.next() < t.hordeIntelligence) {
      dest = pickTargetBuilding(sim, xi, yi);
    }
    pop.dest[i] = dest;
    if (dest !== NONE) {
      const b = city.buildings[dest];
      const atDoor = Math.floor(xi) === b.doorX && Math.floor(yi) === b.doorY;
      if (atDoor || stepTowardsBuilding(pop, city, i, dest, speed)) {
        if (sim.barricade[dest] > 0) {
          const dmg = t.barricadeDamage * (rallied ? RALLY_CONFIG.barricadeMul : 1);
          sim.barricade[dest] = Math.max(0, sim.barricade[dest] - dmg);
          if (sim.barricade[dest] === 0) sim.emit('building:barricadeBroken', { building: dest });
        } else if (sim.bHumans[dest] > 0 || !rallied) {
          pop.enterBuilding(i, b);
        }
      }
      continue;
    }

    // 3) Wander.
    if (pop.next[i] === NONE || (sim.tick + i) % 25 === 0) {
      const k = Math.floor(sim.rng.next() * 4);
      const nx = Math.floor(xi) + DX[k];
      const ny = Math.floor(yi) + DY[k];
      if (city.isWalkable(nx, ny)) pop.next[i] = city.idx(nx, ny);
    }
    const n = pop.next[i];
    if (n !== NONE) {
      const tx = (n % city.width) + 0.5;
      const ty = Math.floor(n / city.width) + 0.5;
      if (moveDirect(sim, i, tx, ty, speed * 0.5)) pop.next[i] = NONE;
    }
  }
}

/** Score buildings by people inside and distance (flow field). */
function pickTargetBuilding(sim: Simulation, x: number, y: number): number {
  const city = sim.city;
  const idx = city.idx(Math.floor(x), Math.floor(y));
  let best = NONE;
  let bestScore = 0;
  for (const b of city.buildings) {
    const humans = sim.bHumans[b.id];
    if (humans === 0) continue;
    const d = b.flow[idx];
    if (!Number.isFinite(d)) continue;
    const score = Math.sqrt(humans) / (1 + d / 6) / (1 + sim.barricade[b.id] / 50);
    if (score > bestScore) {
      bestScore = score;
      best = b.id;
    }
  }
  return best;
}

/** Straight-line move with simple wall sliding. Returns true when arrived. */
export function moveDirect(sim: Simulation, i: number, tx: number, ty: number, speed: number): boolean {
  const pop = sim.pop;
  const city = sim.city;
  const dx = tx - pop.x[i];
  const dy = ty - pop.y[i];
  const d = Math.hypot(dx, dy);
  if (d <= speed) {
    if (city.isWalkable(Math.floor(tx), Math.floor(ty))) {
      pop.x[i] = tx;
      pop.y[i] = ty;
    }
    return true;
  }
  const nx = pop.x[i] + (dx / d) * speed;
  const ny = pop.y[i] + (dy / d) * speed;
  if (city.isWalkable(Math.floor(nx), Math.floor(ny))) {
    pop.x[i] = nx;
    pop.y[i] = ny;
  } else if (city.isWalkable(Math.floor(nx), Math.floor(pop.y[i]))) {
    pop.x[i] = nx;
  } else if (city.isWalkable(Math.floor(pop.x[i]), Math.floor(ny))) {
    pop.y[i] = ny;
  }
  return false;
}
