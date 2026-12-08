import { button, el } from './dom';

/**
 * Bottom panel describing the current selection. Content is provided by a
 * render callback so the panel stays generic; it refreshes at a low rate.
 */
export class InfoPanel {
  readonly root = el('div', 'panel');
  private readonly body = el('div');
  private render: (() => HTMLElement[]) | null = null;

  constructor(onClose: () => void) {
    const close = button('✕', 'small close', onClose);
    close.setAttribute('aria-label', 'Fechar');
    this.root.append(close, this.body);
    this.root.hidden = true;
  }

  show(render: () => HTMLElement[]): void {
    this.render = render;
    this.root.hidden = false;
    this.refresh();
  }

  hide(): void {
    this.render = null;
    this.root.hidden = true;
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  refresh(): void {
    if (!this.render) return;
    this.body.replaceChildren(...this.render());
  }
}

export function row(label: string, value: string, valueClass = ''): HTMLElement {
  const r = el('div', 'row');
  r.append(el('span', 'muted', label), el('span', valueClass, value));
  return r;
}
