import { PEOPLE, type PersonId, PERSON_IDS } from '../../characters/people';
import type { Outfit } from '../../characters/wardrobe/pieces';
import type { Language } from '../../i18n/languages';
import { MESSAGES } from '../../i18n/messages';
import { personText, pieceName } from '../../i18n/people';
import { PIECES, type Slot, SLOTS } from '../../shell/outfits';
import { type Choice, createChoice } from '../choice';
import { element, ICONS, setText } from '../dom';
import { createScrollArea } from '../scrollArea';
import { createSheet, type Sheet, type TextButton, textButton } from '../sheet';
import { createStepper, type Stepper } from '../Stepper';
import { createTabs, type Tabs } from '../tabs';

export interface CharacterActions {
  choose(person: PersonId): void;
  changePiece(slot: Slot, step: number): void;
  surprise(): void;
  wearOwn(): void;
  back(): void;
}

type Tab = 'character' | 'outfit';

export class CharacterScreen {
  readonly root: HTMLElement;
  readonly stage = element('div', { class: 'stage-area', 'aria-hidden': 'true' });
  readonly portraits: Record<PersonId, HTMLImageElement>;
  private readonly sheet: Sheet;
  private readonly tabs: Tabs<Tab>;
  private readonly people: Choice<PersonId>;
  private readonly name = element('h3');
  private readonly line = element('p');
  private readonly steppers: Record<Slot, Stepper>;
  private readonly surprise: TextButton;
  private readonly own: TextButton;
  private readonly done: TextButton;

  constructor(actions: CharacterActions) {
    this.sheet = createSheet('character', actions.back);
    this.root = this.sheet.root;
    this.portraits = Object.fromEntries(
      PERSON_IDS.map((id) => [id, element('img', { alt: '', class: 'portrait' })]),
    ) as Record<PersonId, HTMLImageElement>;
    this.people = createChoice('person', PERSON_IDS, 'faces', actions.choose, this.portraits);
    this.steppers = Object.fromEntries(
      SLOTS.map((slot) => [slot, createStepper(`piece-${slot}`, PIECES[slot].length, (step) => actions.changePiece(slot, step))]),
    ) as Record<Slot, Stepper>;
    this.surprise = textButton('secondary', actions.surprise, ICONS.dice);
    this.own = textButton('secondary', actions.wearOwn, ICONS.hanger);
    this.done = textButton('primary', actions.back);
    const panels: Record<Tab, HTMLElement> = {
      character: element('div', { class: 'panel people-panel' }, element('div', { class: 'person-text' }, this.name, this.line), this.people.root),
      outfit: element(
        'div',
        { class: 'panel outfit-panel' },
        createScrollArea('outfit-list', element('div', { class: 'steppers' }, ...SLOTS.map((slot) => this.steppers[slot].root))),
        element('div', { class: 'pair' }, this.surprise.root, this.own.root),
      ),
    };
    this.tabs = createTabs('character', panels, () => {});
    this.sheet.body.append(this.stage, element('div', { class: 'character-side' }, this.tabs.root, panels.character, panels.outfit));
    this.sheet.foot.append(this.done.root);
    this.tabs.open('character');
  }

  translate(language: Language): void {
    const messages = MESSAGES[language];
    this.sheet.translate(messages.characterAndOutfit, messages.back);
    this.tabs.translate(messages.characterAndOutfit, { character: messages.character, outfit: messages.outfit });
    this.people.translate(messages.character, Object.fromEntries(PERSON_IDS.map((id) => [id, PEOPLE[id].name])) as Record<PersonId, string>);
    for (const slot of SLOTS) this.steppers[slot].translate(messages[slot], messages.previous, messages.next);
    this.surprise.say(messages.random);
    this.own.say(messages.ownOutfit);
    this.done.say(messages.done);
  }

  show(person: PersonId, outfit: Outfit, language: Language): void {
    const { trade, line } = personText(person, language);
    this.people.set(person);
    setText(this.name, trade ? `${PEOPLE[person].name}, ${trade}` : PEOPLE[person].name);
    setText(this.line, line);
    for (const slot of SLOTS) {
      const options: readonly string[] = PIECES[slot];
      this.steppers[slot].set(options.indexOf(outfit[slot]), pieceName(slot, outfit[slot], language));
    }
  }
}
