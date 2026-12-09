import { lerpColor } from './art/color';

/** Ambient light keyframes over the day: [minute, color, night 0..1]. */
const KEYS: [number, number, number][] = [
  [0, 0x6a78a8, 1],
  [4 * 60 + 30, 0x6a78a8, 1],
  [5 * 60 + 20, 0xf6c2a8, 0.5],
  [6 * 60 + 20, 0xffffff, 0],
  [17 * 60, 0xffffff, 0],
  [18 * 60 + 15, 0xffb88f, 0.45],
  [19 * 60 + 30, 0x6a78a8, 1],
  [24 * 60, 0x6a78a8, 1],
];

/** Ambient tint and darkness (0 = day, 1 = night) for a minute of the day. */
export function ambientAt(minute: number): { color: number; night: number } {
  const m = ((minute % 1440) + 1440) % 1440;
  for (let k = 1; k < KEYS.length; k++) {
    const [m1, c1, n1] = KEYS[k];
    if (m <= m1) {
      const [m0, c0, n0] = KEYS[k - 1];
      const t = m1 === m0 ? 0 : (m - m0) / (m1 - m0);
      return { color: lerpColor(c0, c1, t), night: n0 + (n1 - n0) * t };
    }
  }
  return { color: KEYS[0][1], night: 1 };
}
