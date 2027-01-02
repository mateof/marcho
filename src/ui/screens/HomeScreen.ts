import type { Messages } from '../../i18n/messages';
import type { MapChoice } from '../../storage/profile';
import { button, element, icon, ICONS, setText } from '../dom';
import { miniatureOf } from '../Postcard';
import { type TextButton, textButton } from '../sheet';

export interface HomeActions {
  play(): void;
  playWithFriends(): void;
  openCharacter(): void;
  openRace(): void;
  openGuide(): void;
  openSettings(): void;
  setUpGamepad(): void;
}

export interface HomeSummary {
  name: string;
  trade: string;
  map: MapChoice;
  mapName: string;
  race: string;
}

export class HomeScreen {
  readonly root: HTMLElement;
  readonly portrait = element('img', { alt: '', class: 'portrait' });
  readonly gap = element('div', { class: 'home-gap', 'aria-hidden': 'true' });
  readonly play: TextButton;
  private readonly friends: TextButton;
  private readonly title = element('h1', { class: 'logo' });
  private readonly tagline = element('p', { class: 'tagline' });
  private readonly name = element('b');
  private readonly trade = element('small');
  private readonly mapPicture = element('span', { class: 'card-picture' });
  private readonly mapName = element('b');
  private readonly race = element('small');
  private readonly character: HTMLButtonElement;
  readonly raceCard: HTMLButtonElement;
  private readonly guide: TextButton;
  private readonly settings: TextButton;
  private readonly gamepad: TextButton;
  private readonly unsaved = element('p', { class: 'note', hidden: true });

  constructor(actions: HomeActions, hasFriends = false) {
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
      this.mapPicture,
      element('span', { class: 'card-text' }, this.mapName, this.race),
      icon(ICONS.right),
    );
    this.play = textButton('primary', actions.play);
    this.friends = textButton('secondary', actions.playWithFriends, ICONS.friends);
    this.guide = textButton('secondary', actions.openGuide, ICONS.book);
    this.settings = textButton('secondary', actions.openSettings, ICONS.gear);
    this.gamepad = textButton('secondary attention', actions.setUpGamepad);
    this.gamepad.root.hidden = true;
    this.root = element(
      'main',
      { class: hasFriends ? 'screen home with-friends' : 'screen home', hidden: true },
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
        ...(hasFriends ? [this.friends.root] : []),
        element('div', { class: 'pair' }, this.guide.root, this.settings.root),
      ),
    );
  }

  translate(messages: Messages): void {
    const [first, ...rest] = messages.title.split(' ');
    this.title.replaceChildren(element('span', {}, first), ' ', element('span', {}, rest.join(' ')));
    setText(this.tagline, messages.tagline);
    this.play.say(messages.play);
    this.friends.say(messages.playWithFriends);
    this.guide.say(messages.howToPlay);
    this.settings.say(messages.settings);
    this.gamepad.say(messages.gamepadFound);
    setText(this.unsaved, messages.notSaved);
  }

  show({ name, trade, map, mapName, race }: HomeSummary): void {
    setText(this.name, name);
    setText(this.trade, trade);
    setText(this.mapName, mapName);
    setText(this.race, race);
    this.mapPicture.replaceChildren(miniatureOf(map));
  }

  warnUnsaved(): void {
    this.unsaved.hidden = false;
  }

  offerGamepad(offered: boolean): void {
    this.gamepad.root.hidden = !offered;
  }
}
