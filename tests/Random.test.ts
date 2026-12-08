import { describe, expect, it } from 'vitest';
import { Random, hashString } from '@/utils/Random';

describe('Random', () => {
  it('reproduces sequences from the same seed', () => {
    const a = new Random('city-01');
    const b = new Random('city-01');
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('differs between seeds', () => {
    expect(new Random(1).next()).not.toEqual(new Random(2).next());
  });

  it('stays within bounds', () => {
    const r = new Random(42);
    for (let i = 0; i < 1000; i++) {
      const v = r.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
      const f = r.next();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
    }
  });

  it('restores state for save games', () => {
    const r = new Random(7);
    r.next();
    const saved = r.getState();
    const expected = r.next();
    r.setState(saved);
    expect(r.next()).toBe(expected);
  });

  it('hashes strings stably', () => {
    expect(hashString('marco-zero')).toBe(hashString('marco-zero'));
  });
});
