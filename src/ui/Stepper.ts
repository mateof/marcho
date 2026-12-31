import { button, element, icon, ICONS, setText } from './dom';

export interface Stepper {
  root: HTMLElement;
  set(index: number, text: string): void;
  translate(title: string, previous: string, next: string): void;
}

export function createStepper(name: string, count: number, onStep: (step: number) => void): Stepper {
  const title = element('label', { for: name, class: 'stepper-title' });
  const value = element('output', { for: name, class: 'stepper-value', 'aria-hidden': 'true' });
  const input = element('input', { type: 'range', id: name, min: '0', max: String(count - 1), step: '1', class: 'stepper-input' });
  const back = button('stepper-arrow', () => onStep(-1), icon(ICONS.left));
  const on = button('stepper-arrow', () => onStep(1), icon(ICONS.right));
  for (const arrow of [back, on]) arrow.tabIndex = -1;
  let shown = 0;
  input.addEventListener('input', () => {
    const step = Number(input.value) - shown;
    if (step !== 0) onStep(step);
  });
  return {
    root: element('div', { class: 'stepper', 'data-row': true }, title, back, element('span', { class: 'stepper-field' }, input, value), on),
    set(index, text) {
      shown = index;
      input.value = String(index);
      input.setAttribute('aria-valuetext', text);
      setText(value, text);
    },
    translate(text, previous, next) {
      setText(title, text);
      back.setAttribute('aria-label', `${text}: ${previous}`);
      on.setAttribute('aria-label', `${text}: ${next}`);
    },
  };
}
