import { button, el } from './dom';

/** Bottom-sheet modal with a title and scrollable body (touch-friendly). */
export class Sheet {
  readonly root = el('div', 'modal');
  readonly body = el('div');
  private readonly titleEl = el('h2');

  constructor(title: string, onClose?: () => void) {
    const sheet = el('div', 'sheet');
    const header = el('div', 'top-row');
    this.titleEl.textContent = title;
    const close = button('Fechar', 'small', () => {
      this.hide();
      onClose?.();
    });
    header.append(this.titleEl, el('span', 'grow'), close);
    sheet.append(header, this.body);
    this.root.append(sheet);
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) {
        this.hide();
        onClose?.();
      }
    });
    this.root.hidden = true;
  }

  show(): void {
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  get visible(): boolean {
    return !this.root.hidden;
  }
}
