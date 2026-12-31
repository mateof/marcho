import type { Messages } from '../../i18n/messages';
import { button, element, icon, ICONS, setText } from '../dom';
import { sketch } from '../drawings/sketch';
import { type TextButton, textButton } from '../sheet';

export interface HomeActions {
  play(): void;
  openCharacter(): void;
  openRace(): void;
  openGuide(): void;
  openSettings(): void;
  setUpGamepad(): void;
}

export interface HomeSummary {
  name: string;
  trade: string;
  race: string;
  best: string;
}

const MAZE_BADGE = '<path d="M4 4h24v24H4zM16 4v8M10 12h12v10M10 18v4h6M22 28v-6" fill="none" stroke="currentColor" stroke-width="2.6"/>';

export class HomeScreen {
  readonly root: HTMLElement;
  readonly portrait = element('img', { alt: '', class: 'portrait' });
  readonly gap = element('div', { class: 'home-gap', 'aria-hidden': 'true' });
  readonly play: TextButton;
  private readonly title = element('h1', { class: 'logo' });
  private readonly tagline = element('p', { class: 'tagline' });
  private readonly name = element('b');
  private readonly trade = element('small');
  private readonly race = element('b');
  private readonly best = element('small');
  private readonly character: HTMLButtonElement;
  private readonly raceCard: HTMLButtonElement;
  private readonly guide: TextButton;
  private readonly settings: TextButton;
  private readonly gamepad: TextButton;
  private readonly unsaved = element('p', { class: 'note', hidden: true });

  constructor(actions: HomeActions) {
    this.character = button(
      'card',
      actions.openCharacter,
      element('span', { class: 'card-picture' }, this.portrait),
      element('span', { class: 'card-text' }, this.name, this.trade),
      icon(ICONS.right),
    );
    this.raceCard = button(
      'card',
      actions.openRace,
      element('span', { class: 'card-picture' }, sketch(MAZE_BADGE, 32, 32)),
      element('span', { class: 'card-text' }, this.race, this.best),
      icon(ICONS.right),
    );
    this.play = textButton('primary', actions.play);
    this.guide = textButton('secondary', actions.openGuide, ICONS.book);
    this.settings = textButton('secondary', actions.openSettings, ICONS.gear);
    this.gamepad = textButton('secondary attention', actions.setUpGamepad);
    this.gamepad.root.hidden = true;
    this.root = element(
      'main',
      { class: 'screen home', hidden: true },
      element('header', { class: 'home-head' }, this.title, element('i', { class: 'wool', 'aria-hidden': 'true' }), this.tagline),
      this.gap,
      element(
        'div',
        { class: 'home-menu' },
        this.unsaved,
        this.gamepad.root,
        this.character,
        this.raceCard,
        this.play.root,
        element('div', { class: 'pair' }, this.guide.root, this.settings.root),
      ),
    );
  }

  translate(messages: Messages): void {
    const [first, ...rest] = messages.title.split(' ');
    this.title.replaceChildren(element('span', {}, first), ' ', element('span', {}, rest.join(' ')));
    setText(this.tagline, messages.tagline);
    this.play.say(messages.play);
    this.guide.say(messages.howToPlay);
    this.settings.say(messages.settings);
    this.gamepad.say(messages.gamepadFound);
    setText(this.unsaved, messages.notSaved);
  }

  show({ name, trade, race, best }: HomeSummary): void {
    setText(this.name, name);
    setText(this.trade, trade);
    setText(this.race, race);
    setText(this.best, best);
  }

  warnUnsaved(): void {
    this.unsaved.hidden = false;
  }

  offerGamepad(offered: boolean): void {
    this.gamepad.root.hidden = !offered;
  }
}
