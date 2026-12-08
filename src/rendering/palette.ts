/** Shared colors for rendering. UI colors live in styles.css. */
export const PALETTE = {
  background: 0x0d1014,
  road: 0x2b2f35,
  roadEdge: 0x3a3f46,
  roadMark: 0x5d6168,
  lot: 0x3b4a3a,
  sidewalk: 0x5a5d5f,
  window: 0xf6e7a8,
  windowDark: 0x2a2f36,
  selection: 0xc8f04a,
  // Agent states (overridden per state in AgentLayer)
  human: 0xe9eef2,
} as const;

/** Darken/lighten a 0xRRGGBB color by factor (1 = same). */
export function shade(color: number, factor: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 0xff) * factor));
  const g = Math.min(255, Math.round(((color >> 8) & 0xff) * factor));
  const b = Math.min(255, Math.round((color & 0xff) * factor));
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
