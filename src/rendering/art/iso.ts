import type { Graphics } from 'pixi.js';
import { DEFAULT_ISO } from '@/world/Isometric';

/** Half tile size in screen pixels. */
export const HW = DEFAULT_ISO.tileWidth / 2;
export const HH = DEFAULT_ISO.tileHeight / 2;

/** Light model: the sun comes from the left, so the front-left (south) face is lit. */
export const LIGHT = { top: 1, left: 0.9, right: 0.68 } as const;

/** Project a tile-space point at height z (screen pixels) to world screen space. */
export function iso(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * HW, (x + y) * HH - z];
}

export function shade(color: number, factor: number): number {
  const r = Math.max(0, Math.min(255, Math.round(((color >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((color >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((color & 0xff) * factor)));
  return (r << 16) | (g << 8) | b;
}

export function mix(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
  const br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
  return (
    (Math.round(ar + (br - ar) * t) << 16) |
    (Math.round(ag + (bg - ag) * t) << 8) |
    Math.round(ab + (bb - ab) * t)
  );
}

/** Filled polygon from tile-space points [x, y, z][]. */
export function poly(g: Graphics, pts: [number, number, number][], color: number, alpha = 1): void {
  const flat: number[] = [];
  for (const [x, y, z] of pts) {
    const [sx, sy] = iso(x, y, z);
    flat.push(sx, sy);
  }
  g.poly(flat).fill({ color, alpha });
}

/** Ground-level diamond for a tile-space rectangle. */
export function flat(g: Graphics, x: number, y: number, w: number, h: number, color: number, z = 0, alpha = 1): void {
  poly(g, [[x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z]], color, alpha);
}

/**
 * Axis-aligned box: footprint (x, y, w, h) in tiles, from height z0 to z0 + zh
 * (pixels). Draws the two visible walls and the top with the shared light model.
 */
export function box(
  g: Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  z0: number,
  zh: number,
  color: number,
  top: number = color,
): void {
  const z1 = z0 + zh;
  poly(g, [[x, y + h, z0], [x + w, y + h, z0], [x + w, y + h, z1], [x, y + h, z1]], shade(color, LIGHT.left));
  poly(g, [[x + w, y + h, z0], [x + w, y, z0], [x + w, y, z1], [x + w, y + h, z1]], shade(color, LIGHT.right));
  poly(g, [[x, y, z1], [x + w, y, z1], [x + w, y + h, z1], [x, y + h, z1]], top);
}

/** A point on the front-left wall (y = y+h) at distance u along x and height z. */
export type FacePoint = (u: number, z: number) => [number, number, number];

export function leftFace(x: number, y: number, _w: number, h: number): FacePoint {
  return (u, z) => [x + u, y + h, z];
}

export function rightFace(x: number, y: number, w: number, h: number): FacePoint {
  return (u, z) => [x + w, y + h - u, z];
}

/** Quad on a wall between (u0, z0) and (u1, z1). */
export function faceRect(g: Graphics, face: FacePoint, u0: number, u1: number, z0: number, z1: number, color: number, alpha = 1): void {
  poly(g, [face(u0, z0), face(u1, z0), face(u1, z1), face(u0, z1)], color, alpha);
}

/** Horizontal line along a wall at height z. */
export function faceLine(g: Graphics, face: FacePoint, u0: number, u1: number, z: number, color: number, width = 1, alpha = 1): void {
  const [ax, ay] = iso(...face(u0, z));
  const [bx, by] = iso(...face(u1, z));
  g.moveTo(ax, ay).lineTo(bx, by).stroke({ width, color, alpha });
}

/** Deterministic pseudo-random in [0,1) from integers (rendering variety only). */
export function rand(a: number, b = 0, c = 0): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
