import { el } from './dom';

export type ToastKind = 'infection' | 'human' | 'danger';

/** Short-lived event notifications (max 3 visible). */
export class Toasts {
  readonly root = el('div', 'toasts');

  show(text: string, kind: ToastKind = 'infection', ms = 4500): void {
    const t = el('div', `toast ${kind === 'infection' ? '' : kind}`.trim(), text);
    t.setAttribute('role', 'status');
    this.root.prepend(t);
    while (this.root.children.length > 3) this.root.lastElementChild?.remove();
    window.setTimeout(() => t.remove(), ms);
  }
}
