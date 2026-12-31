import { element, setText } from './dom';

export interface Choice<T extends string> {
  root: HTMLFieldSetElement;
  row: HTMLElement;
  set(value: T): void;
  translate(title: string, labels: Record<T, string>, notes?: Record<T, string>): void;
}

export function createChoice<T extends string>(
  name: string,
  options: readonly T[],
  className: string,
  onChange: (value: T) => void,
  pictures?: Record<T, HTMLElement>,
): Choice<T> {
  const legend = element('legend');
  const row = element('div', { class: 'choice-row' });
  const entries = options.map((value) => {
    const input = element('input', { type: 'radio', name, value });
    const label = element('b');
    const note = element('small');
    input.addEventListener('change', () => {
      if (input.checked) onChange(value);
    });
    const picture = pictures ? [pictures[value]] : [];
    row.append(element('label', { class: 'choice-option' }, input, element('span', {}, ...picture, label, note)));
    return { value, input, label, note };
  });
  return {
    root: element('fieldset', { class: `choice ${className}` }, legend, row),
    row,
    set(value) {
      for (const entry of entries) entry.input.checked = entry.value === value;
    },
    translate(title, labels, notes) {
      setText(legend, title);
      for (const { value, label, note } of entries) {
        setText(label, labels[value]);
        setText(note, notes?.[value] ?? '');
      }
    },
  };
}
