import type { Camera } from '@/world/Camera';

export interface GestureCallbacks {
  /** A short tap without significant movement (screen coords, CSS px). */
  onTap?: (x: number, y: number) => void;
  /** Called whenever the camera changed due to user input. */
  onCameraChange?: () => void;
}

const TAP_MAX_MOVE = 10;
const TAP_MAX_MS = 350;

/**
 * Touch-first camera input on a DOM element using Pointer Events:
 * - one finger / mouse drag: pan
 * - two fingers: pinch zoom around the midpoint (+ pan)
 * - mouse wheel: zoom (desktop debugging)
 * - tap: selection callback
 * Includes light inertia after a pan for a smoother feel.
 */
export class GestureController {
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private pinchDistance = 0;
  private tapStart: { x: number; y: number; t: number; id: number } | null = null;
  private moved = false;
  private velocity = { x: 0, y: 0 };
  private lastMoveTime = 0;
  private readonly abort = new AbortController();

  constructor(
    private readonly el: HTMLElement,
    private readonly camera: Camera,
    private readonly callbacks: GestureCallbacks = {},
  ) {
    const opts = { signal: this.abort.signal };
    el.addEventListener('pointerdown', this.onDown, opts);
    el.addEventListener('pointermove', this.onMove, opts);
    el.addEventListener('pointerup', this.onUp, opts);
    el.addEventListener('pointercancel', this.onUp, opts);
    el.addEventListener('pointerleave', this.onUp, opts);
    el.addEventListener('wheel', this.onWheel, { passive: false, signal: this.abort.signal });
    el.addEventListener('contextmenu', (e) => e.preventDefault(), opts);
  }

  /** Apply inertia; call once per rendered frame. */
  update(deltaMs: number): void {
    if (this.pointers.size > 0) return;
    const speed = Math.hypot(this.velocity.x, this.velocity.y);
    if (speed < 0.02) return;
    this.camera.panByScreen(this.velocity.x * deltaMs, this.velocity.y * deltaMs);
    const decay = Math.pow(0.9, deltaMs / 16.7);
    this.velocity.x *= decay;
    this.velocity.y *= decay;
    this.callbacks.onCameraChange?.();
  }

  destroy(): void {
    this.abort.abort();
  }

  private local(e: PointerEvent | WheelEvent): { x: number; y: number } {
    const r = this.el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private onDown = (e: PointerEvent): void => {
    this.el.setPointerCapture?.(e.pointerId);
    const p = this.local(e);
    this.pointers.set(e.pointerId, p);
    this.velocity = { x: 0, y: 0 };
    if (this.pointers.size === 1) {
      this.tapStart = { ...p, t: performance.now(), id: e.pointerId };
      this.moved = false;
    } else {
      this.tapStart = null;
      this.pinchDistance = this.currentPinchDistance();
    }
  };

  private onMove = (e: PointerEvent): void => {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    const p = this.local(e);

    if (this.pointers.size === 1) {
      const dx = p.x - prev.x;
      const dy = p.y - prev.y;
      if (this.tapStart && Math.hypot(p.x - this.tapStart.x, p.y - this.tapStart.y) > TAP_MAX_MOVE) this.moved = true;
      if (this.moved) {
        this.camera.panByScreen(dx, dy);
        const now = performance.now();
        const dt = Math.max(1, now - this.lastMoveTime);
        this.velocity = { x: dx / dt, y: dy / dt };
        this.lastMoveTime = now;
        this.callbacks.onCameraChange?.();
      }
      this.pointers.set(e.pointerId, p);
      return;
    }

    // Two (or more) fingers: pinch using the first two pointers.
    const before = this.midpoint();
    this.pointers.set(e.pointerId, p);
    const after = this.midpoint();
    const dist = this.currentPinchDistance();
    if (this.pinchDistance > 0 && dist > 0) {
      this.camera.zoomAt(dist / this.pinchDistance, after.x, after.y);
    }
    this.camera.panByScreen(after.x - before.x, after.y - before.y);
    this.pinchDistance = dist;
    this.callbacks.onCameraChange?.();
  };

  private onUp = (e: PointerEvent): void => {
    if (!this.pointers.has(e.pointerId)) return;
    const p = this.local(e);
    if (
      e.type === 'pointerup' &&
      this.tapStart &&
      this.tapStart.id === e.pointerId &&
      !this.moved &&
      performance.now() - this.tapStart.t < TAP_MAX_MS
    ) {
      this.callbacks.onTap?.(p.x, p.y);
    }
    if (performance.now() - this.lastMoveTime > 80) this.velocity = { x: 0, y: 0 };
    this.pointers.delete(e.pointerId);
    this.tapStart = null;
    if (this.pointers.size >= 2) this.pinchDistance = this.currentPinchDistance();
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const p = this.local(e);
    this.camera.zoomAt(Math.exp(-e.deltaY * 0.0015), p.x, p.y);
    this.callbacks.onCameraChange?.();
  };

  private firstTwo(): { x: number; y: number }[] {
    return [...this.pointers.values()].slice(0, 2);
  }

  private currentPinchDistance(): number {
    const [a, b] = this.firstTwo();
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private midpoint(): { x: number; y: number } {
    const [a, b] = this.firstTwo();
    if (!a || !b) return a ?? { x: 0, y: 0 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
}
