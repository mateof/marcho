import { element, setText } from './dom';

export interface Toggle {
  root: HTMLElement;
  set(on: boolean): void;
  translate(text: string): void;
}

export function createToggle(name: string, onChange: (on: boolean) => void): Toggle {
  const input = element('input', { type: 'checkbox', role: 'switch', name });
  const text = element('span');
  input.addEventListener('change', () => onChange(input.checked));
  return {
    root: element('label', { class: 'toggle', 'data-row': true }, text, input),
    set(on) {
      input.checked = on;
    },
    translate: (words) => setText(text, words),
  };
}

export interface Slider {
  root: HTMLElement;
  set(share: number): void;
  translate(text: string): void;
}

export function createSlider(name: string, onChange: (share: number) => void): Slider {
  const input = element('input', { type: 'range', name, min: '0', max: '100', step: '10' });
  const text = element('span');
  const show = (): void => input.style.setProperty('--share', String(Number(input.value) / 100));
  input.addEventListener('input', () => {
    show();
    onChange(Number(input.value) / 100);
  });
  return {
    root: element('label', { class: 'slider', 'data-row': true }, text, input),
    set(share) {
      input.value = String(Math.round(share * 100));
      show();
    },
    translate: (words) => setText(text, words),
  };
}
