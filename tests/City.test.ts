import { describe, expect, it } from 'vitest';
import { City, NO_BUILDING, TILE_PARK, TILE_WATER } from '@/world/City';
import { nextStep } from '@/world/Pathfinding';
import { TEST_CITY } from '@/data/cities/testCity';
import { PORTO_ESPERANCA, buildPortoEsperanca } from '@/data/cities/portoEsperanca';

describe('City (test city)', () => {
  const city = new City(TEST_CITY);

  it('matches MVP size: 4 districts, 15-25 buildings', () => {
    expect(city.districts).toHaveLength(4);
    expect(city.buildings.length).toBeGreaterThanOrEqual(15);
    expect(city.buildings.length).toBeLessThanOrEqual(25);
  });

  it('includes every required building category', () => {
    const types = new Set(city.buildings.map((b) => b.type));
    for (const t of ['residential', 'hospital', 'police', 'school', 'supermarket', 'mall', 'industry', 'metro', 'bus', 'military']) {
      expect(types.has(t as never)).toBe(true);
    }
  });

  it('gives each district at least one residential building', () => {
    for (const d of city.districts) {
      expect(city.buildings.some((b) => b.district === d.id && b.type === 'residential')).toBe(true);
    }
  });

  it('places doors on walkable tiles', () => {
    for (const b of city.buildings) {
      expect(city.isWalkable(b.doorX, b.doorY)).toBe(true);
      expect(city.buildingAt[city.idx(b.doorX, b.doorY)]).toBe(NO_BUILDING);
    }
  });

  it('connects every door to every other building (flow fields)', () => {
    for (const a of city.buildings) {
      for (const b of city.buildings) {
        expect(Number.isFinite(b.flow[city.idx(a.doorX, a.doorY)])).toBe(true);
      }
    }
  });

  it('following a flow field reaches the target door', () => {
    const from = city.buildings[0];
    const to = city.buildings[city.buildings.length - 1];
    let x = from.doorX;
    let y = from.doorY;
    for (let steps = 0; steps < 500; steps++) {
      const next = nextStep(city, to.flow, x, y);
      if (next < 0) break;
      x = next % city.width;
      y = Math.floor(next / city.width);
    }
    expect([x, y]).toEqual([to.doorX, to.doorY]);
  });
});

describe('Porto Esperança (main city)', () => {
  const city = new City(PORTO_ESPERANCA);

  it('has six zoned districts, a sea, parks and well over a hundred buildings', () => {
    expect(city.districts.length).toBe(6);
    expect(city.buildings.length).toBeGreaterThan(120);
    expect(city.buildings.filter((b) => b.type === 'house').length).toBeGreaterThan(50);
    let water = 0;
    let park = 0;
    for (const t of city.tiles) {
      if (t === TILE_WATER) water++;
      if (t === TILE_PARK) park++;
    }
    expect(water).toBeGreaterThan(200);
    expect(park).toBeGreaterThan(100);
  });

  it('every building door reaches every other building', () => {
    const a = city.buildings[0];
    for (const b of city.buildings) expect(Number.isFinite(b.flow[city.idx(a.doorX, a.doorY)])).toBe(true);
  });

  it('water is never walkable', () => {
    for (let i = 0; i < city.tiles.length; i++) if (city.tiles[i] === TILE_WATER) expect(city.walkable[i]).toBe(0);
  });

  it('is deterministic for a seed', () => {
    const again = buildPortoEsperanca();
    expect(again.buildings.map((b) => `${b.name}@${b.x},${b.y}`)).toEqual(PORTO_ESPERANCA.buildings.map((b) => `${b.name}@${b.x},${b.y}`));
  });
});
