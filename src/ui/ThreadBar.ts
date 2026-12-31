import { element } from './dom';

export class ThreadBar {
  readonly root: HTMLElement;
  private shown = -1;

  constructor(className = '') {
    this.root = element('div', { class: `thread-bar ${className}`, 'aria-hidden': 'true' }, element('i'));
  }

  set(share: number): void {
    const rounded = Math.round(Math.max(0, Math.min(1, share)) * 1000) / 1000;
    if (rounded === this.shown) return;
    this.shown = rounded;
    this.root.style.setProperty('--share', String(rounded));
  }
}
