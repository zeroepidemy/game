import { Container, Graphics } from 'pixi.js';
import { TILE_PARK, TILE_PLAZA, TILE_ROAD, TILE_WATER, type City } from '@/world/City';
import type { ZoneKind } from '@/world/types';
import { flat, iso, poly, rand, shade } from './art/iso';

/** Ground palette per zone (lots that are not road/park/plaza/water). */
const LOT_COLOR: Record<ZoneKind, number> = {
  residential: 0x6f9c4f,
  upscale: 0x63a352,
  commercial: 0xa4a6a2,
  industrial: 0x8d8774,
  port: 0x9b9c96,
};

const ASPHALT = 0x464a50;
const SIDEWALK = 0xc9c7bf;
const CURB = 0x8e8a80;
const GRASS_PARK = 0x5aa549;
const PATH = 0xdcc99c;
const PLAZA = 0xddd5c3;
const SEA = 0x2f7aa3;
const SEA_DEEP = 0x22587d;
const POND = 0x3f8fb0;

/**
 * Static ground: lots per zone, roads with lane markings and crosswalks,
 * sidewalks with curbs, parks, plazas and the sea. Built once into a few
 * Graphics objects (GPU geometry, no per-frame cost).
 */
export class GroundView extends Container {
  constructor(city: City) {
    super();
    // The map is split into chunks so the GPU only draws (and the culler only
    // keeps) the part of the ground that is on screen.
    const bases = new Chunks(city.width, city.height);
    const tops = new Chunks(city.width, city.height);
    const W = city.width;
    const tile = (x: number, y: number) => (city.inBounds(x, y) ? city.tiles[city.idx(x, y)] : -1);
    const isRoad = (x: number, y: number) => tile(x, y) === TILE_ROAD;
    const isWater = (x: number, y: number) => tile(x, y) === TILE_WATER;
    const nextToRoad = (x: number, y: number) => isRoad(x + 1, y) || isRoad(x - 1, y) || isRoad(x, y + 1) || isRoad(x, y - 1);
    const isIntersection = (x: number, y: number) =>
      isRoad(x, y) && (isRoad(x - 1, y) || isRoad(x + 1, y)) && (isRoad(x, y - 1) || isRoad(x, y + 1));

    for (let y = 0; y < city.height; y++) {
      for (let x = 0; x < W; x++) {
        const i = city.idx(x, y);
        const t = city.tiles[i];
        const base = bases.at(x, y);
        const water = base;
        const detail = tops.at(x, y);
        const zone = city.districts[city.districtAt[i]].zone ?? 'residential';
        const n = rand(x, y, 1);
        if (t === TILE_WATER) {
          // Sea gets darker away from the shore; ponds stay lighter.
          const sea = x >= city.width - 6;
          const depth = sea ? Math.min(1, (x - (city.width - 6)) / 5) : 0;
          flat(water, x, y, 1, 1, sea ? lerp(SEA, SEA_DEEP, depth) : POND);
          if (n < 0.35) {
            const [ax, ay] = iso(x + 0.25 + n, y + 0.5);
            water.moveTo(ax - 6, ay).quadraticCurveTo(ax, ay - 3, ax + 6, ay).stroke({ width: 1.2, color: 0xbfe6f5, alpha: 0.45 });
          }
          continue;
        }
        if (t === TILE_ROAD) {
          flat(base, x, y, 1, 1, shade(ASPHALT, 0.96 + n * 0.08));
          continue;
        }
        if (nextToRoad(x, y)) {
          flat(base, x, y, 1, 1, shade(SIDEWALK, 0.97 + n * 0.05));
          // Paving joints.
          const [a0x, a0y] = iso(x + 0.5, y);
          const [a1x, a1y] = iso(x + 0.5, y + 1);
          const [b0x, b0y] = iso(x, y + 0.5);
          const [b1x, b1y] = iso(x + 1, y + 0.5);
          detail.moveTo(a0x, a0y).lineTo(a1x, a1y).moveTo(b0x, b0y).lineTo(b1x, b1y).stroke({ width: 1, color: 0xb2ab9c, alpha: 0.5 });
          // Curb on edges that touch the road.
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            if (!isRoad(x + dx, y + dy)) continue;
            const ex = dx === 1 ? x + 1 : x;
            const ey = dy === 1 ? y + 1 : y;
            const edge: [number, number, number][] = dx !== 0 ? [[ex, y, 0], [ex, y + 1, 0]] : [[x, ey, 0], [x + 1, ey, 0]];
            const [p0x, p0y] = iso(edge[0][0], edge[0][1]);
            const [p1x, p1y] = iso(edge[1][0], edge[1][1]);
            detail.moveTo(p0x, p0y).lineTo(p1x, p1y).stroke({ width: 2.5, color: CURB });
          }
          // Shoreline quay wall facing the sea.
          if (isWater(x + 1, y)) quayWall(detail, x, y);
          continue;
        }
        if (t === TILE_PARK) {
          const lx = x % 9;
          const ly = y % 9;
          const path = lx === 4 || lx === 5 || ly === 4 || ly === 5;
          flat(base, x, y, 1, 1, path ? shade(PATH, 0.97 + n * 0.05) : shade(GRASS_PARK, 0.94 + n * 0.12));
          if (!path) tufts(detail, x, y, 0x3f8a37, 4);
          else if (n < 0.2) flowerBed(detail, x, y);
          if (isWater(x + 1, y) || isWater(x, y + 1) || isWater(x - 1, y) || isWater(x, y - 1)) flat(detail, x + 0.1, y + 0.1, 0.8, 0.8, 0x8ab86a, 0, 0.5);
          continue;
        }
        if (t === TILE_PLAZA) {
          // Portuguese stone paving: alternating light/dark diamonds.
          flat(base, x, y, 1, 1, PLAZA);
          if ((x + y) % 2 === 0) flat(detail, x + 0.25, y + 0.25, 0.5, 0.5, 0x9a9488, 0, 0.55);
          continue;
        }
        // Plain lot.
        const lot = LOT_COLOR[zone];
        flat(base, x, y, 1, 1, shade(lot, 0.93 + n * 0.12));
        if (zone === 'residential' || zone === 'upscale') tufts(detail, x, y, shade(lot, 0.78), 3);
        else if (zone === 'industrial' && n < 0.3) flat(detail, x + n, y + 0.3, 0.4, 0.3, 0x6e6a5c, 0, 0.5);
        else if (zone === 'port' && x % 3 === 0) {
          const [ax, ay] = iso(x + 0.5, y);
          const [bx, by] = iso(x + 0.5, y + 1);
          detail.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 1.5, color: 0xe8c040, alpha: 0.6 });
        }
        if (isWater(x + 1, y)) quayWall(detail, x, y);
      }
    }

    // Road markings: dashed center line, crosswalks next to intersections, stop lines.
    for (let y = 0; y < city.height; y++) {
      for (let x = 0; x < W; x++) {
        if (!isRoad(x, y) || isIntersection(x, y)) continue;
        const marks = tops.at(x, y);
        const horizontal = isRoad(x - 1, y) || isRoad(x + 1, y);
        const nearCross = horizontal
          ? isIntersection(x - 1, y) || isIntersection(x + 1, y)
          : isIntersection(x, y - 1) || isIntersection(x, y + 1);
        if (nearCross) {
          // Zebra crossing across the road, on the half of the tile touching the intersection.
          const towardsLow = horizontal ? isIntersection(x - 1, y) : isIntersection(x, y - 1);
          const a = towardsLow ? 0.08 : 0.62;
          for (let k = 0; k < 5; k++) {
            const s = 0.1 + k * 0.17;
            if (horizontal) flat(marks, x + a, y + s, 0.3, 0.09, 0xf2f2ee, 0, 0.9);
            else flat(marks, x + s, y + a, 0.09, 0.3, 0xf2f2ee, 0, 0.9);
          }
          continue;
        }
        if (horizontal) {
          flat(marks, x + 0.2, y + 0.47, 0.6, 0.06, 0xf0c040, 0, 0.85);
        } else {
          flat(marks, x + 0.47, y + 0.2, 0.06, 0.6, 0xf0c040, 0, 0.85);
        }
      }
    }

    for (const g of bases.list()) this.addChild(g);
    for (const g of tops.list()) this.addChild(g);
  }
}

/** Grid of static Graphics, one per CHUNK x CHUNK tiles. */
export class Chunks {
  static readonly SIZE = 8;
  private readonly cols: number;
  private readonly items: (Graphics | null)[];

  constructor(width: number, height: number) {
    this.cols = Math.ceil(width / Chunks.SIZE);
    this.items = new Array(this.cols * Math.ceil(height / Chunks.SIZE)).fill(null);
  }

  at(x: number, y: number): Graphics {
    const cx = Math.max(0, Math.min(this.cols - 1, Math.floor(x / Chunks.SIZE)));
    const k = Math.max(0, Math.floor(y / Chunks.SIZE)) * this.cols + cx;
    let g = this.items[Math.min(k, this.items.length - 1)];
    if (!g) {
      g = new Graphics();
      g.context.batchMode = 'no-batch';
      g.cullable = true;
      this.items[Math.min(k, this.items.length - 1)] = g;
    }
    return g;
  }

  list(): Graphics[] {
    return this.items.filter((g): g is Graphics => g !== null);
  }
}

function lerp(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
  const br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

function tufts(g: Graphics, x: number, y: number, color: number, count: number): void {
  for (let k = 0; k < count; k++) {
    if (rand(x, y, k + 10) > 0.55) continue;
    const [px, py] = iso(x + rand(x, y, k + 20), y + rand(x, y, k + 30));
    g.moveTo(px - 2, py).lineTo(px, py - 3).lineTo(px + 2, py).stroke({ width: 1, color, alpha: 0.8 });
  }
}

function flowerBed(g: Graphics, x: number, y: number): void {
  const colors = [0xf25c78, 0xf2d040, 0xffffff, 0xb070e0];
  for (let k = 0; k < 5; k++) {
    const [px, py] = iso(x + 0.2 + rand(x, y, k) * 0.6, y + 0.2 + rand(y, x, k) * 0.6);
    g.circle(px, py, 1.6).fill(colors[k % colors.length]);
  }
}

/** Vertical concrete wall where land meets the sea (x+1 side). */
function quayWall(g: Graphics, x: number, y: number): void {
  poly(g, [[x + 1, y + 1, 0], [x + 1, y, 0], [x + 1, y, -8], [x + 1, y + 1, -8]], 0x6f6c66);
  const [ax, ay] = iso(x + 1, y + 1, -8);
  const [bx, by] = iso(x + 1, y, -8);
  g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 2, color: 0xd8f0f8, alpha: 0.6 });
}
