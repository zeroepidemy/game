import type { Graphics } from 'pixi.js';
import type { CityBuilding } from '@/world/City';
import {
  LIGHT,
  box,
  faceLine,
  faceRect,
  flat,
  iso,
  leftFace,
  mix,
  poly,
  rand,
  rightFace,
  shade,
  type FacePoint,
} from './iso';

/** Result of drawing a building, used for hit testing, shadows and effects. */
export interface BuildingArt {
  /** Total height in pixels (walls + roof). */
  height: number;
  /** Screen points (world space) where chimney smoke starts. */
  smoke: [number, number][];
  /** Screen point at the top center of the roof (labels, markers). */
  top: [number, number];
}

const LIT = 0xffd27a;
const GLASS = 0x6f93ab;
const GLASS_DARK = 0x3c5566;
const FRAME = 0xf2efe6;

const HOUSE_WALLS = [0xf3e3b3, 0xf2c6b8, 0xbfd9e8, 0xcfe3bf, 0xf5f1e8, 0xf0d28c, 0xd9c2e6, 0xe9b98f];
const ROOF_TILES = [0xc4623a, 0xb4532f, 0xa8492d, 0xc97446];
const CONCRETE = [0xe6dccb, 0xd3c2a8, 0xc7cdd3, 0xeae6df, 0xd9b8a0, 0xbfc9bd, 0xe4d6bd, 0xcfd6dc];
const OFFICE_GLASS = [0x6c9ab8, 0x5b8a9e, 0x7ea7c4, 0x4f7c96, 0x8db3c7, 0x5f8fa8, 0x739cb0, 0x5a7f9a];
const SIGNS = [0xd8333a, 0x2f8f4e, 0xf0a030, 0x2f6fd0, 0x8a3fbf, 0xe05a2a];

/** Pixels per floor by building type. */
const FLOOR_PX = 10;
const HOUSE_FLOOR_PX = 13;

export function drawBuilding(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  switch (b.type) {
    case 'house':
      return drawHouse(b, g, lights);
    case 'residential':
      return b.floors >= 7 ? drawTower(b, g, lights) : drawApartment(b, g, lights);
    case 'office':
      return drawOffice(b, g, lights);
    case 'hospital':
      return drawHospital(b, g, lights);
    case 'police':
      return drawPolice(b, g, lights);
    case 'school':
      return drawSchool(b, g, lights);
    case 'supermarket':
      return drawShop(b, g, lights);
    case 'mall':
      return drawMall(b, g, lights);
    case 'industry':
      return drawFactory(b, g, lights);
    case 'warehouse':
      return drawWarehouse(b, g, lights);
    case 'metro':
      return drawStation(b, g, lights, 'metro');
    case 'bus':
      return drawStation(b, g, lights, 'bus');
    case 'military':
      return drawBase(b, g, lights);
  }
}

// ---------------------------------------------------------------------------
// Helpers

function variant(b: CityBuilding): number {
  return b.variant ?? b.id;
}

function topCenter(x: number, y: number, w: number, h: number, z: number): [number, number] {
  return iso(x + w / 2, y + h / 2, z);
}

/**
 * Window grid on one wall. Glass goes into the body; a seeded subset of
 * windows also gets a warm light in `lights` (shown at night).
 */
function windows(
  g: Graphics,
  lights: Graphics,
  face: FacePoint,
  length: number,
  floors: number,
  floorPx: number,
  z0: number,
  opts: { perTile?: number; glass?: number; frame?: number; litChance?: number; seed?: number; tall?: number } = {},
): void {
  const perTile = opts.perTile ?? 2;
  const cols = Math.max(1, Math.round(length * perTile));
  const glass = opts.glass ?? GLASS;
  const tall = opts.tall ?? 0.55;
  const seed = opts.seed ?? 0;
  for (let f = 0; f < floors; f++) {
    const za = z0 + f * floorPx + floorPx * 0.25;
    const zb = za + floorPx * tall;
    for (let c = 0; c < cols; c++) {
      const u0 = ((c + 0.2) / cols) * length;
      const u1 = ((c + 0.8) / cols) * length;
      if (opts.frame !== undefined) faceRect(g, face, u0 - 0.03, u1 + 0.03, za - 1, zb + 1, opts.frame);
      faceRect(g, face, u0, u1, za, zb, (c + f) % 3 === 0 ? shade(glass, 0.85) : glass);
      if (rand(seed, f, c) < (opts.litChance ?? 0.55)) faceRect(lights, face, u0, u1, za, zb, LIT);
    }
  }
}

/** Rooftop clutter: AC units and a Brazilian-style water tank. */
function rooftop(g: Graphics, x: number, y: number, w: number, h: number, z: number, seed: number, tank = true): void {
  if (tank) {
    const tx = x + w * 0.25;
    const ty = y + h * 0.3;
    box(g, tx, ty, 0.5, 0.5, z, 6, 0xb8bcc0);
    box(g, tx + 0.05, ty + 0.05, 0.4, 0.4, z + 6, 7, 0x4f8fc0);
  }
  const n = 1 + Math.floor(rand(seed, 7) * 3);
  for (let k = 0; k < n; k++) {
    const ax = x + w * (0.55 + rand(seed, k, 1) * 0.3);
    const ay = y + h * (0.2 + rand(seed, k, 2) * 0.55);
    box(g, ax, ay, 0.3, 0.25, z, 4, 0x9aa0a6);
  }
}

/** Flat roof with a raised parapet. */
function parapetRoof(g: Graphics, x: number, y: number, w: number, h: number, z: number, color: number): void {
  flat(g, x, y, w, h, shade(color, 1.05), z);
  const t = 0.12;
  flat(g, x + t, y + t, w - 2 * t, h - 2 * t, shade(color, 0.82), z);
  // Inner parapet shadows.
  poly(g, [[x + t, y + t, z], [x + w - t, y + t, z], [x + w - t, y + t + 0.12, z], [x + t, y + t + 0.12, z]], shade(color, 0.7));
}

// ---------------------------------------------------------------------------
// Building types

function drawHouse(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const v = variant(b);
  const x = b.x + 0.22;
  const y = b.y + 0.22;
  const w = b.w - 0.44;
  const h = b.h - 0.44;
  const wall = HOUSE_WALLS[v % HOUSE_WALLS.length];
  const roof = ROOF_TILES[(v >> 1) % ROOF_TILES.length];
  const H = HOUSE_FLOOR_PX * b.floors;
  const R = 12;
  // Yard: low wall and a paved path to the door.
  flat(g, b.x + 0.08, b.y + 0.08, b.w - 0.16, b.h - 0.16, 0x6f9a52);
  flat(g, x + w * 0.4, y + h, w * 0.2, b.y + b.h - (y + h) - 0.05, 0xcfc6b4);
  box(g, x, y, w, h, 0, H, wall);
  // Base trim.
  faceRect(g, leftFace(x, y, w, h), 0, w, 0, 2, shade(wall, 0.65));
  faceRect(g, rightFace(x, y, w, h), 0, h, 0, 2, shade(wall, 0.5));
  // Door + windows.
  const lf = leftFace(x, y, w, h);
  const rf = rightFace(x, y, w, h);
  faceRect(g, lf, w * 0.42, w * 0.58, 0, 9, 0x6a4a32);
  for (let f = 0; f < b.floors; f++) {
    const z = f * HOUSE_FLOOR_PX + 4;
    for (const u of f === 0 ? [0.12, 0.72] : [0.12, 0.42, 0.72]) {
      faceRect(g, lf, w * u - 0.04, w * (u + 0.16) + 0.04, z - 1, z + 6, FRAME);
      faceRect(g, lf, w * u, w * (u + 0.16), z, z + 5, GLASS);
      if (rand(b.id, f, u * 10) < 0.5) faceRect(lights, lf, w * u, w * (u + 0.16), z, z + 5, LIT);
    }
    for (const u of [0.3]) {
      faceRect(g, rf, h * u - 0.04, h * (u + 0.25) + 0.04, z - 1, z + 6, shade(FRAME, 0.8));
      faceRect(g, rf, h * u, h * (u + 0.25), z, z + 5, GLASS_DARK);
      if (rand(b.id, f, 9) < 0.5) faceRect(lights, rf, h * u, h * (u + 0.25), z, z + 5, LIT);
    }
  }
  // Gable roof with overhang; ridge along x or y depending on variant.
  const o = 0.12;
  const x0 = x - o, x1 = x + w + o, y0 = y - o, y1 = y + h + o;
  if (v % 2 === 0) {
    const ym = (y0 + y1) / 2;
    poly(g, [[x0, y0, H], [x1, y0, H], [x1, ym, H + R], [x0, ym, H + R]], shade(roof, 0.8));
    poly(g, [[x + w, y, H], [x + w, y + h, H], [x + w, (y + y + h) / 2, H + R * 0.92]], shade(wall, LIGHT.right));
    poly(g, [[x0, y1, H], [x1, y1, H], [x1, ym, H + R], [x0, ym, H + R]], roof);
    for (let k = 1; k < 4; k++) {
      const t = k / 4;
      const [ax, ay] = iso(x0, y1 + (ym - y1) * t, H + R * t);
      const [bx, by] = iso(x1, y1 + (ym - y1) * t, H + R * t);
      g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 1, color: shade(roof, 0.75), alpha: 0.8 });
    }
    const [rx0, ry0] = iso(x0, ym, H + R);
    const [rx1, ry1] = iso(x1, ym, H + R);
    g.moveTo(rx0, ry0).lineTo(rx1, ry1).stroke({ width: 2, color: shade(roof, 0.6) });
  } else {
    const xm = (x0 + x1) / 2;
    poly(g, [[x0, y0, H], [x0, y1, H], [xm, y1, H + R], [xm, y0, H + R]], shade(roof, 0.95));
    poly(g, [[x, y + h, H], [x + w, y + h, H], [(x + x + w) / 2, y + h, H + R * 0.92]], shade(wall, LIGHT.left));
    poly(g, [[x1, y0, H], [x1, y1, H], [xm, y1, H + R], [xm, y0, H + R]], shade(roof, 0.72));
    for (let k = 1; k < 4; k++) {
      const t = k / 4;
      const [ax, ay] = iso(x1 + (xm - x1) * t, y0, H + R * t);
      const [bx, by] = iso(x1 + (xm - x1) * t, y1, H + R * t);
      g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 1, color: shade(roof, 0.55), alpha: 0.8 });
    }
    const [rx0, ry0] = iso(xm, y0, H + R);
    const [rx1, ry1] = iso(xm, y1, H + R);
    g.moveTo(rx0, ry0).lineTo(rx1, ry1).stroke({ width: 2, color: shade(roof, 0.55) });
  }
  if (v % 3 === 0) box(g, x + w * 0.7, y + h * 0.2, 0.18, 0.18, H + 2, 10, 0x8a7a6a);
  return { height: H + R, smoke: [], top: topCenter(x, y, w, h, H + R) };
}

function drawApartment(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const v = variant(b);
  const x = b.x + 0.12, y = b.y + 0.12, w = b.w - 0.24, h = b.h - 0.24;
  const wall = CONCRETE[v % CONCRETE.length];
  const H = b.floors * FLOOR_PX + 4;
  box(g, x, y, w, h, 0, H, wall);
  const lf = leftFace(x, y, w, h);
  const rf = rightFace(x, y, w, h);
  // Balcony slabs per floor on the lit face.
  for (let f = 1; f < b.floors; f++) faceLine(g, lf, 0, w, f * FLOOR_PX + 2, shade(wall, 1.12), 2);
  windows(g, lights, lf, w, b.floors, FLOOR_PX, 2, { perTile: 2, frame: shade(wall, 1.1), seed: b.id });
  windows(g, lights, rf, h, b.floors, FLOOR_PX, 2, { perTile: 1.5, glass: GLASS_DARK, seed: b.id + 99 });
  faceRect(g, lf, w * 0.4, w * 0.6, 0, 8, 0x4a3a2c);
  parapetRoof(g, x, y, w, h, H, shade(wall, 0.95));
  rooftop(g, x, y, w, h, H, b.id);
  return { height: H + 13, smoke: [], top: topCenter(x, y, w, h, H) };
}

function drawTower(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const v = variant(b);
  const x = b.x + 0.1, y = b.y + 0.1, w = b.w - 0.2, h = b.h - 0.2;
  const wall = CONCRETE[v % CONCRETE.length];
  const H = b.floors * FLOOR_PX + 8;
  // Podium (ground floor, darker with lobby glass).
  box(g, x, y, w, h, 0, 8, shade(wall, 0.7));
  faceRect(g, leftFace(x, y, w, h), w * 0.15, w * 0.85, 1, 7, GLASS);
  faceRect(lights, leftFace(x, y, w, h), w * 0.15, w * 0.85, 1, 7, LIT);
  // Shaft.
  const inset = 0.08;
  const sx = x + inset, sy = y + inset, sw = w - 2 * inset, sh = h - 2 * inset;
  box(g, sx, sy, sw, sh, 8, H - 8, wall);
  const lf = leftFace(sx, sy, sw, sh);
  const rf = rightFace(sx, sy, sw, sh);
  // Vertical accent stripe.
  const accent = shade(wall, v % 2 === 0 ? 0.8 : 1.12);
  faceRect(g, lf, sw * 0.46, sw * 0.54, 8, H, accent);
  for (let f = 0; f < b.floors; f++) faceLine(g, lf, 0, sw, 8 + f * FLOOR_PX, shade(wall, 1.1), 1, 0.7);
  windows(g, lights, lf, sw, b.floors, FLOOR_PX, 8, { perTile: 2.4, seed: b.id, glass: v % 3 === 0 ? 0x7c9fb5 : GLASS });
  windows(g, lights, rf, sh, b.floors, FLOOR_PX, 8, { perTile: 2, glass: GLASS_DARK, seed: b.id + 77 });
  parapetRoof(g, sx, sy, sw, sh, H, shade(wall, 0.9));
  // Machine room + water tank, antenna on the tallest.
  box(g, sx + sw * 0.55, sy + sh * 0.2, 0.7, 0.6, H, 9, shade(wall, 0.85));
  rooftop(g, sx, sy, sw * 0.5, sh, H, b.id);
  if (b.floors >= 14) {
    const [ax, ay] = iso(sx + sw * 0.3, sy + sh * 0.7, H);
    g.moveTo(ax, ay).lineTo(ax, ay - 26).stroke({ width: 1.5, color: 0x9a9a9a });
    g.circle(ax, ay - 26, 1.8).fill(0xff4040);
  }
  return { height: H + 20, smoke: [], top: topCenter(sx, sy, sw, sh, H) };
}

function drawOffice(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const v = variant(b);
  const x = b.x + 0.1, y = b.y + 0.1, w = b.w - 0.2, h = b.h - 0.2;
  const glass = OFFICE_GLASS[v % OFFICE_GLASS.length];
  const H = b.floors * FLOOR_PX + 6;
  box(g, x, y, w, h, 0, 6, 0x5a6066);
  box(g, x, y, w, h, 6, H - 6, glass, shade(glass, 0.9));
  const lf = leftFace(x, y, w, h);
  const rf = rightFace(x, y, w, h);
  // Mullions: floor lines + vertical lines.
  for (let f = 0; f <= b.floors; f++) {
    faceLine(g, lf, 0, w, 6 + f * FLOOR_PX, shade(glass, 0.6), 1);
    faceLine(g, rf, 0, h, 6 + f * FLOOR_PX, shade(glass, 0.45), 1);
  }
  const cols = Math.max(2, Math.round(w * 3));
  for (let c = 1; c < cols; c++) {
    const [ax, ay] = iso(...lf((c / cols) * w, 6));
    const [bx, by] = iso(...lf((c / cols) * w, H));
    g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 1, color: shade(glass, 0.65), alpha: 0.8 });
  }
  // Sky reflection band.
  poly(g, [lf(w * 0.1, H * 0.55), lf(w * 0.3, H * 0.55), lf(w * 0.55, H), lf(w * 0.35, H)], 0xffffff, 0.12);
  // Lit floors at night (offices: whole floor strips).
  for (let f = 0; f < b.floors; f++) {
    if (rand(b.id, f) < 0.45) {
      faceRect(lights, lf, 0.05, w - 0.05, 6 + f * FLOOR_PX + 2, 6 + f * FLOOR_PX + 8, LIT);
      faceRect(lights, rf, 0.05, h - 0.05, 6 + f * FLOOR_PX + 2, 6 + f * FLOOR_PX + 8, shade(LIT, 0.85));
    }
  }
  // Crown.
  box(g, x, y, w, h, H, 3, 0xd5dade);
  parapetRoof(g, x + 0.05, y + 0.05, w - 0.1, h - 0.1, H + 3, 0x8a9096);
  if (b.floors >= 12) {
    // Helipad.
    const [cx, cy] = iso(x + w / 2, y + h / 2, H + 3);
    g.ellipse(cx, cy, 16, 8).fill(0x3c4248);
    g.ellipse(cx, cy, 16, 8).stroke({ width: 1.5, color: 0xf2c040 });
  } else {
    rooftop(g, x, y, w, h, H + 3, b.id, false);
  }
  return { height: H + 10, smoke: [], top: topCenter(x, y, w, h, H) };
}

function drawHospital(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const x = b.x + 0.1, y = b.y + 0.1, w = b.w - 0.2, h = b.h - 0.2;
  const wall = 0xf1f4f6;
  const H = b.floors * FLOOR_PX + 6;
  box(g, x, y, w, h, 0, H, wall);
  const lf = leftFace(x, y, w, h);
  const rf = rightFace(x, y, w, h);
  // Blue window bands.
  for (let f = 0; f < b.floors; f++) {
    const z = 6 + f * FLOOR_PX + 2;
    faceRect(g, lf, 0.1, w - 0.1, z, z + 5, 0x5d8fb8);
    faceRect(g, rf, 0.1, h - 0.1, z, z + 5, 0x456f92);
    if (rand(b.id, f) < 0.8) faceRect(lights, lf, 0.1, w - 0.1, z, z + 5, 0xe8f4ff);
  }
  // Entrance canopy (red) + ambulance bay.
  box(g, x + w * 0.35, y + h, w * 0.3, 0.45, 9, 2, 0xd8333a);
  faceRect(g, lf, w * 0.38, w * 0.62, 0, 8, 0x9fc4dc);
  parapetRoof(g, x, y, w, h, H, 0xd7dde2);
  // Red cross + helipad.
  const [cx, cy] = iso(x + w * 0.3, y + h * 0.5, H);
  g.rect(cx - 9, cy - 3, 18, 6).fill(0xd8333a);
  g.rect(cx - 3, cy - 9, 6, 18).fill(0xd8333a);
  const [hx, hy] = iso(x + w * 0.72, y + h * 0.5, H);
  g.ellipse(hx, hy, 18, 9).fill(0x4a5056);
  g.ellipse(hx, hy, 18, 9).stroke({ width: 2, color: 0xffffff });
  g.rect(hx - 5, hy - 4, 2, 8).fill(0xffffff).rect(hx + 3, hy - 4, 2, 8).fill(0xffffff).rect(hx - 3, hy - 1, 6, 2).fill(0xffffff);
  return { height: H + 6, smoke: [], top: [cx, cy] };
}

function drawPolice(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const x = b.x + 0.12, y = b.y + 0.12, w = b.w - 0.24, h = b.h - 0.24;
  const wall = 0x6b7f9e;
  const H = b.floors * FLOOR_PX + 4;
  box(g, x, y, w, h, 0, H, wall);
  const lf = leftFace(x, y, w, h);
  faceRect(g, lf, 0, w, H - 6, H - 3, 0xffffff);
  faceRect(g, rightFace(x, y, w, h), 0, h, H - 6, H - 3, 0xdadada);
  windows(g, lights, lf, w, b.floors, FLOOR_PX, 2, { perTile: 2, frame: 0x2a3550, seed: b.id, glass: 0x8fb0d0 });
  windows(g, lights, rightFace(x, y, w, h), h, b.floors, FLOOR_PX, 2, { perTile: 1.5, glass: GLASS_DARK, seed: b.id + 3 });
  faceRect(g, lf, w * 0.42, w * 0.58, 0, 8, 0x1c2a44);
  parapetRoof(g, x, y, w, h, H, 0x4f607a);
  const [cx, cy] = iso(x + w / 2, y + h / 2, H);
  g.circle(cx, cy - 4, 5).fill(0x2f7ff0);
  g.circle(cx, cy - 4, 2.5).fill(0xbfe0ff);
  // Flag pole.
  const [fx, fy] = iso(x + w * 0.15, y + h + 0.3, 0);
  g.moveTo(fx, fy).lineTo(fx, fy - 30).stroke({ width: 1.5, color: 0xcccccc });
  g.rect(fx, fy - 30, 10, 6).fill(0x2f9a4a);
  g.circle(fx + 5, fy - 27, 1.8).fill(0xf2d040);
  return { height: H + 10, smoke: [], top: [cx, cy] };
}

function drawSchool(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const x = b.x + 0.12, y = b.y + 0.12, w = b.w - 0.24, h = b.h - 0.24;
  const wall = b.variant !== undefined && b.variant % 2 ? 0xe8c16a : 0xf0d27e;
  const H = b.floors * 12 + 4;
  box(g, x, y, w, h, 0, H, wall);
  const lf = leftFace(x, y, w, h);
  faceRect(g, lf, 0, w, 0, 3, 0x9a6a3a);
  windows(g, lights, lf, w, b.floors, 12, 2, { perTile: 2.5, frame: 0xffffff, seed: b.id, litChance: 0.1 });
  windows(g, lights, rightFace(x, y, w, h), h, b.floors, 12, 2, { perTile: 2, glass: GLASS_DARK, seed: b.id + 5, litChance: 0.1 });
  faceRect(g, lf, w * 0.45, w * 0.55, 0, 9, 0x5a3a2a);
  // Hip roof (terracotta).
  const R = 10;
  const o = 0.1;
  const roof = 0xb85a36;
  poly(g, [[x - o, y - o, H], [x + w + o, y - o, H], [x + w - 0.6, y + h / 2, H + R], [x + 0.6, y + h / 2, H + R]], shade(roof, 0.85));
  poly(g, [[x + w + o, y - o, H], [x + w + o, y + h + o, H], [x + w - 0.6, y + h / 2, H + R]], shade(roof, 0.7));
  poly(g, [[x - o, y + h + o, H], [x + w + o, y + h + o, H], [x + w - 0.6, y + h / 2, H + R], [x + 0.6, y + h / 2, H + R]], roof);
  // Clock / sign.
  const [cx, cy] = iso(...lf(w / 2, H - 4));
  g.circle(cx, cy, 3.5).fill(0xffffff).circle(cx, cy, 3.5).stroke({ width: 1, color: 0x333333 });
  return { height: H + R, smoke: [], top: topCenter(x, y, w, h, H + R) };
}

function drawShop(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const v = variant(b);
  const x = b.x + 0.12, y = b.y + 0.12, w = b.w - 0.24, h = b.h - 0.24;
  const sign = SIGNS[v % SIGNS.length];
  const wall = 0xe9e4da;
  const H = b.floors * 12 + 6;
  box(g, x, y, w, h, 0, H, wall);
  const lf = leftFace(x, y, w, h);
  const rf = rightFace(x, y, w, h);
  faceRect(g, lf, 0.15, w - 0.15, 1, 9, 0x8fc0d8);
  faceRect(lights, lf, 0.15, w - 0.15, 1, 9, LIT);
  faceRect(g, rf, 0.2, h - 0.2, 1, 8, 0x5a7f94);
  // Sign band + striped awning.
  faceRect(g, lf, 0, w, H - 6, H, sign);
  faceRect(g, rf, 0, h, H - 6, H, shade(sign, 0.75));
  const stripes = Math.round(w * 4);
  for (let k = 0; k < stripes; k++) {
    const u0 = (k / stripes) * w, u1 = ((k + 1) / stripes) * w;
    poly(g, [lf(u0, 11), lf(u1, 11), [x + u1, y + h + 0.3, 8], [x + u0, y + h + 0.3, 8]], k % 2 ? 0xffffff : sign);
  }
  parapetRoof(g, x, y, w, h, H, 0xb9b4aa);
  rooftop(g, x, y, w, h, H, b.id, false);
  return { height: H + 6, smoke: [], top: topCenter(x, y, w, h, H) };
}

function drawMall(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const x = b.x + 0.1, y = b.y + 0.1, w = b.w - 0.2, h = b.h - 0.2;
  const wall = 0xd8cfe0;
  const H = b.floors * 12 + 6;
  box(g, x, y, w, h, 0, H, wall);
  const lf = leftFace(x, y, w, h);
  const rf = rightFace(x, y, w, h);
  for (let f = 0; f < b.floors; f++) {
    faceLine(g, lf, 0, w, f * 12 + 6, shade(wall, 0.8), 1);
    faceLine(g, rf, 0, h, f * 12 + 6, shade(wall, 0.6), 1);
  }
  // Glass atrium entrance.
  faceRect(g, lf, w * 0.35, w * 0.65, 0, H - 4, 0x7fb0d0);
  faceRect(lights, lf, w * 0.35, w * 0.65, 0, H - 4, LIT);
  faceRect(g, lf, w * 0.3, w * 0.7, H - 4, H + 6, 0x7d68a0);
  faceRect(g, rf, 0.3, h - 0.3, H - 10, H - 4, 0xf0a030);
  parapetRoof(g, x, y, w, h, H, 0xa9a2b0);
  // Rooftop parking lines + skylight.
  for (let k = 1; k < 6; k++) {
    const [ax, ay] = iso(x + 0.4, y + (k / 6) * h, H);
    const [bx, by] = iso(x + w * 0.45, y + (k / 6) * h, H);
    g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 1, color: 0xffffff, alpha: 0.6 });
  }
  box(g, x + w * 0.55, y + h * 0.25, w * 0.35, h * 0.5, H, 6, 0x9fc8e0, 0xbfe0f0);
  return { height: H + 12, smoke: [], top: topCenter(x, y, w, h, H) };
}

function drawFactory(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const v = variant(b);
  const x = b.x + 0.1, y = b.y + 0.1, w = b.w - 0.2, h = b.h - 0.2;
  const brick = v % 2 ? 0xa05a44 : 0x8f8a80;
  const H = 22;
  box(g, x, y, w, h, 0, H, brick);
  const lf = leftFace(x, y, w, h);
  const rf = rightFace(x, y, w, h);
  // Horizontal brick courses + high windows.
  for (let z = 4; z < H; z += 4) faceLine(g, lf, 0, w, z, shade(brick, 0.82), 1, 0.6);
  windows(g, lights, lf, w, 1, 14, 6, { perTile: 1.5, glass: 0x9ab0b8, seed: b.id, tall: 0.6, litChance: 0.7 });
  windows(g, lights, rf, h, 1, 14, 6, { perTile: 1.2, glass: GLASS_DARK, seed: b.id + 1, tall: 0.6, litChance: 0.7 });
  faceRect(g, lf, w * 0.1, w * 0.3, 0, 14, 0x5a5f66);
  // Sawtooth roof along x.
  const teeth = Math.max(2, Math.round(h * 1.2));
  for (let k = 0; k < teeth; k++) {
    const ya = y + (k / teeth) * h;
    const yb = y + ((k + 1) / teeth) * h;
    poly(g, [[x, ya, H], [x + w, ya, H], [x + w, yb, H + 9], [x, yb, H + 9]], 0x8d949a);
    poly(g, [[x, yb, H], [x + w, yb, H], [x + w, yb, H + 9], [x, yb, H + 9]], 0x9cc0d0);
    poly(g, [[x + w, ya, H], [x + w, yb, H], [x + w, yb, H + 9]], shade(brick, LIGHT.right));
  }
  // Chimneys (red/white bands).
  const smoke: [number, number][] = [];
  const nChim = w * h > 16 ? 2 : 1;
  for (let k = 0; k < nChim; k++) {
    const cx = x + w * (0.25 + k * 0.45);
    const cy = y + h * 0.2;
    const top = H + 46;
    for (let s = 0; s < 6; s++) box(g, cx, cy, 0.35, 0.35, H + 9 + (s * (top - H - 9)) / 6, (top - H - 9) / 6, s % 2 ? 0xffffff : 0xc84a3a);
    smoke.push(iso(cx + 0.17, cy + 0.17, top));
  }
  return { height: H + 46, smoke, top: topCenter(x, y, w, h, H + 9) };
}

function drawWarehouse(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const v = variant(b);
  const x = b.x + 0.1, y = b.y + 0.1, w = b.w - 0.2, h = b.h - 0.2;
  const metal = [0xa3a69a, 0x9aa8b0, 0xb0a48a, 0x8fa29a][v % 4];
  const H = 10 + b.floors * 6;
  box(g, x, y, w, h, 0, H, metal);
  const lf = leftFace(x, y, w, h);
  const rf = rightFace(x, y, w, h);
  // Corrugated vertical lines.
  const n = Math.round(w * 6);
  for (let k = 1; k < n; k++) {
    const [ax, ay] = iso(...lf((k / n) * w, 0));
    const [bx, by] = iso(...lf((k / n) * w, H));
    g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 1, color: shade(metal, 0.78), alpha: 0.7 });
  }
  // Roll-up doors.
  const doors = Math.max(1, Math.floor(w / 1.5));
  for (let k = 0; k < doors; k++) {
    const u = ((k + 0.5) / doors) * w;
    faceRect(g, lf, u - 0.3, u + 0.3, 0, 11, 0x6a6e72);
    faceLine(g, lf, u - 0.3, u + 0.3, 6, 0x55595d, 1);
  }
  faceRect(lights, lf, 0.1, 0.3, H - 6, H - 3, LIT);
  faceRect(g, rf, 0.2, h - 0.2, H - 5, H - 2, 0x7d8a90);
  // Low curved-looking roof (two slopes).
  const R = 6;
  poly(g, [[x, y, H], [x + w, y, H], [x + w, y + h / 2, H + R], [x, y + h / 2, H + R]], shade(metal, 0.95));
  poly(g, [[x, y + h, H], [x + w, y + h, H], [x + w, y + h / 2, H + R], [x, y + h / 2, H + R]], shade(metal, 1.12));
  poly(g, [[x + w, y, H], [x + w, y + h, H], [x + w, y + h / 2, H + R]], shade(metal, LIGHT.right));
  return { height: H + R, smoke: [], top: topCenter(x, y, w, h, H + R) };
}

function drawStation(b: CityBuilding, g: Graphics, lights: Graphics, kind: 'metro' | 'bus'): BuildingArt {
  const x = b.x + 0.1, y = b.y + 0.1, w = b.w - 0.2, h = b.h - 0.2;
  const accent = kind === 'metro' ? 0x2f8fb0 : 0xe0823a;
  // Platform.
  box(g, x, y, w, h, 0, 3, 0xbdb6a8);
  if (kind === 'bus') {
    // Buses parked under the canopy.
    for (let k = 0; k < 3; k++) {
      const bx = x + 0.4 + k * (w - 0.8) / 3;
      box(g, bx, y + h * 0.25, 0.45, h * 0.5, 3, 9, [0xf2f2f2, 0x3fa0d8, 0xe0c030][k]);
      faceRect(g, leftFace(bx, y + h * 0.25, 0.45, h * 0.5), 0.05, 0.4, 7, 10, GLASS_DARK);
    }
  } else {
    box(g, x + w * 0.1, y + h * 0.15, w * 0.35, h * 0.7, 3, 14, 0xd8dee2);
    faceRect(g, leftFace(x + w * 0.1, y + h * 0.15, w * 0.35, h * 0.7), 0.1, w * 0.3, 4, 13, GLASS);
    faceRect(lights, leftFace(x + w * 0.1, y + h * 0.15, w * 0.35, h * 0.7), 0.1, w * 0.3, 4, 13, LIT);
  }
  // Pillars + canopy.
  const H = 22;
  for (const [px, py] of [[x + 0.2, y + h - 0.3], [x + w - 0.3, y + h - 0.3], [x + w - 0.3, y + 0.2]] as const) {
    box(g, px, py, 0.12, 0.12, 3, H - 3, 0x8a8a8a);
  }
  poly(g, [[x - 0.1, y - 0.1, H], [x + w + 0.1, y - 0.1, H], [x + w + 0.1, y + h + 0.1, H], [x - 0.1, y + h + 0.1, H]], accent, 0.92);
  box(g, x - 0.1, y - 0.1, w + 0.2, h + 0.2, H, 2, shade(accent, 0.9), shade(accent, 1.15));
  // Logo.
  const [cx, cy] = iso(x + w / 2, y + h / 2, H + 2);
  g.circle(cx, cy, 8).fill(0xffffff);
  g.circle(cx, cy, 6).fill(accent);
  if (kind === 'metro') g.rect(cx - 3, cy - 3, 1.5, 6).fill(0xffffff).rect(cx + 1.5, cy - 3, 1.5, 6).fill(0xffffff).rect(cx - 2, cy - 3, 4, 1.5).fill(0xffffff);
  else g.rect(cx - 3, cy - 2, 6, 4).fill(0xffffff);
  return { height: H + 4, smoke: [], top: [cx, cy] };
}

function drawBase(b: CityBuilding, g: Graphics, lights: Graphics): BuildingArt {
  const x = b.x, y = b.y, w = b.w, h = b.h;
  // Yard (concrete) with fence.
  flat(g, x + 0.05, y + 0.05, w - 0.1, h - 0.1, 0x7a7d6a);
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    box(g, x + t * (w - 0.08), y + h - 0.1, 0.06, 0.06, 0, 6, 0x555a40);
    box(g, x + w - 0.1, y + t * (h - 0.08), 0.06, 0.06, 0, 6, 0x555a40);
  }
  poly(g, [[x, y + h - 0.07, 5], [x + w, y + h - 0.07, 5], [x + w, y + h - 0.07, 6], [x, y + h - 0.07, 6]], 0x888888);
  // Barracks.
  const olive = 0x6b7348;
  box(g, x + 0.4, y + 0.4, 3.2, 1.6, 0, 16, olive, 0x4c5331);
  windows(g, lights, leftFace(x + 0.4, y + 0.4, 3.2, 1.6), 3.2, 1, 12, 2, { perTile: 2, glass: 0x3a4030, seed: b.id });
  box(g, x + 0.4, y + 2.6, 2.2, 1.2, 0, 12, shade(olive, 1.1), 0x4c5331);
  // Helipad.
  const [hx, hy] = iso(x + 4.4, y + 4.2, 0);
  g.ellipse(hx, hy, 28, 14).fill(0x4a4d3c).ellipse(hx, hy, 28, 14).stroke({ width: 2, color: 0xf2c040 });
  g.rect(hx - 6, hy - 5, 2.5, 10).fill(0xffffff).rect(hx + 3.5, hy - 5, 2.5, 10).fill(0xffffff).rect(hx - 4, hy - 1.2, 8, 2.4).fill(0xffffff);
  // Watchtower + flag.
  box(g, x + w - 0.9, y + 0.3, 0.5, 0.5, 0, 34, 0x5a6040);
  box(g, x + w - 1.0, y + 0.2, 0.7, 0.7, 34, 6, 0x6b7348, 0x4c5331);
  // Armored vehicles.
  for (let k = 0; k < 2; k++) box(g, x + 1 + k * 1.1, y + 4.6, 0.8, 0.45, 0, 7, 0x556035, 0x485030);
  const [tx, ty] = iso(x + 2, y + 1.2, 16);
  return { height: 40, smoke: [], top: [tx, ty] };
}

/** Building tint presets that never vary per type (exported for UI legends). */
export const WINDOW_LIGHT = LIT;
export { mix };
