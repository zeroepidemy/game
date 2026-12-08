import { describe, expect, it } from 'vitest';
import { Camera } from '@/world/Camera';

const bounds = { minX: -1000, minY: -1000, maxX: 1000, maxY: 1000 };

describe('Camera', () => {
  it('round-trips screen <-> world', () => {
    const cam = new Camera(bounds);
    cam.setViewport(400, 800);
    cam.zoom = 1.7;
    cam.centerOn(120, -40);
    const w = cam.screenToWorld({ x: 33, y: 610 });
    const s = cam.worldToScreen(w);
    expect(s.x).toBeCloseTo(33);
    expect(s.y).toBeCloseTo(610);
  });

  it('keeps the point under the fingers fixed while zooming', () => {
    const cam = new Camera(bounds);
    cam.setViewport(400, 800);
    const before = cam.screenToWorld({ x: 300, y: 200 });
    cam.zoomAt(1.5, 300, 200);
    const after = cam.screenToWorld({ x: 300, y: 200 });
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('clamps zoom and position', () => {
    const cam = new Camera(bounds, 0.5, 2);
    cam.setViewport(400, 800);
    cam.zoomAt(100, 200, 400);
    expect(cam.zoom).toBe(2);
    cam.panByScreen(-1e6, -1e6);
    expect(cam.x).toBe(1000);
    expect(cam.y).toBe(1000);
  });

  it('pans opposite to finger movement in world space', () => {
    const cam = new Camera(bounds);
    cam.setViewport(400, 800);
    cam.zoom = 2;
    cam.panByScreen(100, 0);
    expect(cam.x).toBeCloseTo(-50);
  });
});
