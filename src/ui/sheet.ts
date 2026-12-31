import { button, element, icon, ICONS, setText } from './dom';

export interface Sheet {
  root: HTMLElement;
  body: HTMLElement;
  foot: HTMLElement;
  translate(title: string, back: string): void;
}

export function createSheet(className: string, onBack: () => void): Sheet {
  const title = element('h2');
  const back = button('sheet-back', onBack, icon(ICONS.left));
  const body = element('div', { class: 'sheet-body' });
  const foot = element('footer', { class: 'sheet-foot' });
  const root = element(
    'section',
    { class: `screen sheet ${className}`, hidden: true },
    element('header', { class: 'sheet-head' }, back, title),
    body,
    foot,
  );
  return {
    root,
    body,
    foot,
    translate(text, backText) {
      setText(title, text);
      root.setAttribute('aria-label', text);
      back.setAttribute('aria-label', backText);
    },
  };
}

export interface TextButton {
  root: HTMLButtonElement;
  say(text: string): void;
}

export function textButton(className: string, onPress: () => void, picture?: string): TextButton {
  const text = element('span');
  return {
    root: button(className, onPress, ...(picture ? [icon(picture)] : []), text),
    say: (words) => setText(text, words),
  };
}
