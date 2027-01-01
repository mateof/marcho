import { MESSAGES, type Messages } from '../i18n/messages';
import type { Language } from '../i18n/languages';
import type { ItemId } from '../sim/tricks/types';
import { element, setText } from './dom';
import { itemDrawing } from './drawings/items';

export const ITEM_HELP: Record<ItemId | 'slap', keyof Messages> = {
  queimada: 'queimadaDoes',
  paraugas: 'paraugasDoes',
  allo: 'alloDoes',
  herbas: 'herbasDoes',
  pemento: 'pementoDoes',
  platano: 'platanoDoes',
  orballo: 'orballoDoes',
  vieira: 'vieiraDoes',
  tinta: 'tintaDoes',
  polbo: 'polboDoes',
  slap: 'slapDoes',
};

export class FairList {
  readonly root: HTMLElement;
  private readonly title = element('h3');
  private readonly list = element('ul');
  private entries: { id: ItemId | 'slap'; name: HTMLElement; help: HTMLElement }[] = [];
  private language: Language = 'gl';

  constructor(
    className: string,
    private readonly heading: keyof Messages,
  ) {
    this.root = element('section', { class: `fair ${className}`, hidden: true }, this.title, this.list);
  }

  show(ids: readonly (ItemId | 'slap')[]): void {
    this.root.hidden = ids.length === 0;
    this.entries = ids.map((id) => ({ id, name: element('b'), help: element('span', { class: 'fair-help' }) }));
    this.list.replaceChildren(
      ...this.entries.map(({ id, name, help }) => element('li', { 'data-row': true }, element('span', { class: 'fair-picture' }, itemDrawing(id)), element('span', { class: 'fair-words' }, name, help))),
    );
    this.translate(this.language);
  }

  translate(language: Language): void {
    this.language = language;
    const messages = MESSAGES[language];
    setText(this.title, messages[this.heading]);
    for (const { id, name, help } of this.entries) {
      setText(name, messages[id]);
      setText(help, messages[ITEM_HELP[id]]);
    }
  }
}
