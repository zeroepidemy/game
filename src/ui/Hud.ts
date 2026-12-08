import type { EventBus } from '@/core/EventBus';
import type { GameEvents } from '@/core/events';

/**
 * Lightweight DOM HUD. Kept deliberately small (few nodes, text updates
 * only) to avoid DOM cost on mobile. UI reads events; it never mutates
 * simulation state directly.
 */
export class Hud {
  private readonly fpsEl: HTMLElement;

  constructor(root: HTMLElement, bus: EventBus<GameEvents>, info: { title: string; version: string; renderer: string }) {
    root.innerHTML = '';
    const bar = document.createElement('div');
    bar.className = 'hud-bar';

    const title = document.createElement('span');
    title.className = 'hud-title';
    title.textContent = info.title.toUpperCase();

    const meta = document.createElement('span');
    meta.className = 'hud-muted';
    meta.textContent = `v${info.version} · ${info.renderer}`;

    this.fpsEl = document.createElement('span');
    this.fpsEl.className = 'hud-muted';
    this.fpsEl.style.marginLeft = 'auto';

    bar.append(title, meta, this.fpsEl);
    root.append(bar);

    bus.on('render:fps', ({ fps }) => {
      this.fpsEl.textContent = `${Math.round(fps)} fps`;
    });
  }
}
