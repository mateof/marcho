import type { Messages } from '../i18n/messages';
import { PHRASES } from '../shell/onlineTexts';
import { element } from './dom';
import { textButton } from './sheet';

export class Phrases {
  readonly root = element('div', { class: 'phrases', role: 'group' });
  private readonly buttons;

  constructor(onSay: (phrase: number) => void) {
    this.buttons = PHRASES.map((_, phrase) => textButton('phrase', () => onSay(phrase)));
    this.root.append(...this.buttons.map(({ root }) => root));
  }

  translate(messages: Messages): void {
    this.root.setAttribute('aria-label', messages.chatter);
    this.buttons.forEach(({ say }, phrase) => say(messages[PHRASES[phrase]]));
  }

  rest(isResting: boolean): void {
    for (const { root } of this.buttons) root.setAttribute('aria-disabled', String(isResting));
  }
}
