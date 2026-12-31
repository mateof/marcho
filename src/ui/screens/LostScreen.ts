import type { Messages } from '../../i18n/messages';
import { element, setText } from '../dom';
import { type TextButton, textButton } from '../sheet';

export class LostScreen {
  readonly root: HTMLElement;
  private readonly title = element('h2');
  private readonly recover: TextButton;

  constructor(onRecover: () => void) {
    this.recover = textButton('primary', onRecover);
    this.root = element(
      'section',
      { class: 'screen dialog', role: 'alert', hidden: true },
      element('div', { class: 'dialog-box' }, this.title, this.recover.root),
    );
  }

  translate(messages: Messages): void {
    setText(this.title, messages.graphicsLost);
    this.recover.say(messages.recover);
  }
}
