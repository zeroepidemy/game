import { describe, expect, it } from 'vitest';
import { GameLoop } from '@/core/GameLoop';

function makeLoop(stepMs = 100, maxStepsPerFrame = 8) {
  const ticks: number[] = [];
  const loop = new GameLoop({ stepMs, maxStepsPerFrame, update: (_dt, t) => ticks.push(t) });
  return { loop, ticks };
}

describe('GameLoop', () => {
  it('runs fixed steps from accumulated real time', () => {
    const { loop, ticks } = makeLoop();
    loop.advance(50);
    expect(ticks).toHaveLength(0);
    loop.advance(60);
    expect(ticks).toEqual([0]);
    expect(loop.tick).toBe(1);
  });

  it('scales simulated time by speed and stops when paused', () => {
    const { loop, ticks } = makeLoop();
    loop.setSpeed(3);
    loop.advance(100);
    expect(ticks).toHaveLength(3);
    loop.setSpeed(0);
    expect(loop.paused).toBe(true);
    loop.advance(200);
    expect(ticks).toHaveLength(3);
  });

  it('caps steps per frame to avoid a spiral of death', () => {
    const { loop, ticks } = makeLoop(10, 4);
    const steps = loop.advance(250);
    expect(steps).toBe(4);
    expect(ticks).toHaveLength(4);
  });

  it('is deterministic for the same frame sequence', () => {
    const frames = [16, 17, 33, 250, 5, 99];
    const a = makeLoop();
    const b = makeLoop();
    a.loop.setSpeed(2);
    b.loop.setSpeed(2);
    frames.forEach((f) => { a.loop.advance(f); b.loop.advance(f); });
    expect(a.ticks).toEqual(b.ticks);
  });
});
