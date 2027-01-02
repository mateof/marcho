import type { Messages } from '../../i18n/messages';
import type { OnlineAccess } from '../../net/trebello';
import { LONGEST_NAME, readName } from '../../storage/names';
import { button, element, icon, ICONS, setText } from '../dom';
import { createSheet, type Sheet, type TextButton, textButton } from '../sheet';

export interface EntryActions {
  rename(name: string | null): void;
  openCharacter(): void;
  enter(): void;
  back(): void;
}

export interface EntryModel {
  name: string;
  character: string;
  access: OnlineAccess;
  isConnecting: boolean;
  problem: keyof Messages | null;
}

export class EntryScreen {
  readonly root: HTMLElement;
  readonly portrait = element('img', { alt: '', class: 'portrait' });
  private readonly sheet: Sheet;
  private readonly label = element('span');
  private readonly field = element('input', { type: 'text', name: 'name', maxlength: String(LONGEST_NAME), autocomplete: 'nickname', enterkeyhint: 'done', spellcheck: 'false' });
  private readonly character = element('b');
  private readonly characterNote = element('small');
  private readonly problem = element('p', { class: 'entry-problem', role: 'alert' });
  private readonly enter: TextButton;

  constructor(actions: EntryActions) {
    this.sheet = createSheet('entry', actions.back);
    this.root = this.sheet.root;
    this.enter = textButton('primary', actions.enter);
    this.field.addEventListener('input', () => actions.rename(readName(this.field.value)));
    this.field.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.field.blur();
      else if (event.key === 'Enter' && !event.isComposing) this.enter.root.click();
    });
    const card = button(
      'card',
      actions.openCharacter,
      element('span', { class: 'card-picture' }, this.portrait),
      element('span', { class: 'card-text' }, this.character, this.characterNote),
      icon(ICONS.right),
    );
    this.sheet.body.append(element('div', { class: 'entry-who' }, element('label', { class: 'text-field' }, this.label, this.field), card, this.problem));
    this.sheet.foot.append(this.enter.root);
  }

  show({ name, character, access, isConnecting, problem }: EntryModel, messages: Messages): void {
    this.sheet.translate(messages.playWithFriends, messages.back);
    setText(this.label, messages.yourName);
    if (document.activeElement !== this.field) this.field.value = name;
    setText(this.character, character);
    setText(this.characterNote, messages.characterAndOutfit);
    const notice = access === 'needsPermission' ? 'needsPermission' : problem;
    setText(this.problem, notice ? messages[notice] : '');
    this.enter.root.hidden = access === 'needsPermission';
    this.enter.root.setAttribute('aria-disabled', String(isConnecting));
    this.enter.say(isConnecting ? messages.connecting : access === 'owner' ? messages.createRoom : messages.enterRoom);
  }
}
