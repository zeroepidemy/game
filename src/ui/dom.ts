/** Tiny DOM helpers to keep UI code compact (no framework, few nodes). */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', `btn ${className}`.trim(), label);
  b.type = 'button';
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
}

/** Only touch the DOM when the text actually changed. */
export function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

const nf = new Intl.NumberFormat('pt-BR');
export function fmt(n: number): string {
  return nf.format(Math.round(n));
}

export function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}
