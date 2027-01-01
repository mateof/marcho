import type { Messages } from '../../i18n/messages';
import { element, ICONS, setText } from '../dom';
import { type TextButton, textButton } from '../sheet';

export class InviteScreen {
  readonly root: HTMLElement;
  private readonly title = element('h2');
  private readonly note = element('p', { class: 'note' });
  private readonly picture = element('img', { class: 'invite-qr' });
  private readonly label = element('span');
  private readonly link = element('input', { type: 'text', readonly: true, class: 'invite-link' });
  private readonly status = element('p', { class: 'note', role: 'status' });
  private readonly copy: TextButton;
  private readonly done: TextButton;

  constructor(actions: { copy(): void; back(): void }) {
    this.copy = textButton('secondary', actions.copy, ICONS.copy);
    this.done = textButton('primary', actions.back);
    this.link.addEventListener('focus', () => this.link.select());
    this.link.addEventListener('keydown', ({ key }) => {
      if (key === 'Escape') this.link.blur();
    });
    this.root = element(
      'section',
      { class: 'screen dialog invite', hidden: true },
      element('div', { class: 'dialog-box' }, this.title, this.picture, this.note, element('label', { class: 'text-field' }, this.label, this.link), this.copy.root, this.status, this.done.root),
    );
  }

  show(url: string, qr: string, status: string): void {
    if (this.link.value !== url) this.link.value = url;
    if (this.picture.getAttribute('src') !== qr) this.picture.setAttribute('src', qr);
    setText(this.status, status);
  }

  selectLink(): void {
    this.link.focus();
    this.link.select();
  }

  translate(messages: Messages): void {
    setText(this.title, messages.qrCode);
    this.root.setAttribute('aria-label', messages.qrCode);
    this.picture.setAttribute('alt', messages.qrCode);
    setText(this.note, messages.scanQr);
    setText(this.label, messages.roomLink);
    this.copy.say(messages.copyLink);
    this.done.say(messages.done);
  }
}
