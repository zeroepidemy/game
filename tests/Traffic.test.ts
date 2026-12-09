import { describe, expect, it } from 'vitest';
import { City, TILE_ROAD } from '@/world/City';
import { PORTO_ESPERANCA } from '@/data/cities/portoEsperanca';
import { Traffic, trafficTarget } from '@/world/Traffic';
import { ambientAt } from '@/rendering/DayNight';

const city = new City(PORTO_ESPERANCA);

describe('Traffic', () => {
  it('spawns cars that always stay on road tiles', () => {
    const t = new Traffic(city, 'test');
    for (let k = 0; k < 600; k++) {
      t.update(0.05, { target: 60, wreckRate: () => 0 });
      for (const c of t.cars) expect(city.tiles[city.idx(Math.floor(c.x), Math.floor(c.y))]).toBe(TILE_ROAD);
    }
    expect(t.cars.length).toBeGreaterThan(40);
  });

  it('cars actually move and keep their distance in a lane', () => {
    const t = new Traffic(city, 'move');
    for (let k = 0; k < 200; k++) t.update(0.05, { target: 40, wreckRate: () => 0 });
    const before = t.cars.map((c) => [c.x, c.y]);
    for (let k = 0; k < 40; k++) t.update(0.05, { target: 40, wreckRate: () => 0 });
    const moved = t.cars.filter((c, i) => before[i] && Math.hypot(c.x - before[i][0], c.y - before[i][1]) > 0.5).length;
    expect(moved).toBeGreaterThan(t.cars.length * 0.4);
  });

  it('traffic lights alternate between axes', () => {
    const t = new Traffic(city, 'lights');
    const tile = t.intersections[10];
    let bothGreen = 0;
    for (let k = 0; k < 400; k++) {
      t.update(0.05, { target: 0, wreckRate: () => 0 });
      if (t.light(tile, true) === 'green' && t.light(tile, false) === 'green') bothGreen++;
    }
    expect(bothGreen).toBe(0);
  });

  it('collapsing districts leave wrecked cars', () => {
    const t = new Traffic(city, 'wreck');
    for (let k = 0; k < 400; k++) t.update(0.05, { target: 60, wreckRate: () => 0.5 });
    expect(t.wreckCount()).toBeGreaterThan(10);
  });

  it('fewer cars at night and under high alert', () => {
    expect(trafficTarget(3 * 60, 0)).toBeLessThan(trafficTarget(8 * 60, 0));
    expect(trafficTarget(8 * 60, 70)).toBeLessThan(trafficTarget(8 * 60, 0));
  });
});

describe('Day/night', () => {
  it('is bright at noon and dark at midnight', () => {
    expect(ambientAt(12 * 60).night).toBe(0);
    expect(ambientAt(12 * 60).color).toBe(0xffffff);
    expect(ambientAt(0).night).toBe(1);
  });
});
