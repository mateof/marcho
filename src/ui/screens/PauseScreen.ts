import type { Language } from '../../i18n/languages';
import { MESSAGES } from '../../i18n/messages';
import type { ItemId } from '../../sim/tricks/types';
import { HANDS_CHOICES, type HandsChoice } from '../../storage/profile';
import { type Choice, createChoice } from '../choice';
import { element, ICONS, setText } from '../dom';
import { FairList } from '../FairList';
import { type TextButton, textButton } from '../sheet';

export interface PauseActions {
  resume(): void;
  restart(): void;
  chooseHands(hands: HandsChoice): void;
  openGuide(): void;
  openSettings(): void;
  quit(): void;
}

export class PauseScreen {
  readonly root: HTMLElement;
  private readonly title = element('h2');
  private readonly reason = element('p', { class: 'note', role: 'status' });
  private readonly resume: TextButton;
  private readonly restart: TextButton;
  private readonly guide: TextButton;
  private readonly settings: TextButton;
  private readonly quit: TextButton;
  private readonly hands: Choice<HandsChoice>;
  private isOnline = false;
  private language: Language = 'gl';
  private readonly fair = new FairList('fair-help-list', 'atTheFair');

  constructor(actions: PauseActions) {
    this.resume = textButton('primary', actions.resume);
    this.restart = textButton('secondary', actions.restart);
    this.guide = textButton('secondary', actions.openGuide, ICONS.book);
    this.settings = textButton('secondary', actions.openSettings, ICONS.gear);
    this.quit = textButton('secondary', actions.quit);
    this.hands = createChoice('pause-hands', HANDS_CHOICES, 'short touch-only', actions.chooseHands);
    this.root = element(
      'section',
      { class: 'screen dialog pause', hidden: true },
      element(
        'div',
        { class: 'dialog-box' },
        this.title,
        this.reason,
        this.hands.root,
        element('div', { class: 'dialog-actions' }, this.resume.root, this.restart.root, this.quit.root, this.guide.root, this.settings.root),
        this.fair.root,
      ),
    );
  }

  offer(fair: readonly ItemId[], isOnline = false): void {
    this.fair.show(fair);
    this.isOnline = isOnline;
    this.restart.root.hidden = isOnline;
    this.nameRace();
  }

  explain(reason: string): void {
    setText(this.reason, reason);
  }

  show(hands: HandsChoice): void {
    this.hands.set(hands);
  }

  translate(language: Language): void {
    const messages = MESSAGES[language];
    this.language = language;
    this.fair.translate(language);
    this.nameRace();
    this.resume.say(messages.resume);
    this.restart.say(messages.restart);
    this.guide.say(messages.howToPlay);
    this.settings.say(messages.settings);
    this.hands.translate(messages.hands, { auto: messages.autoHands, one: messages.oneHand, two: messages.twoHands });
  }

  private nameRace(): void {
    const { menu, pause, leaveRace, quit } = MESSAGES[this.language];
    const title = this.isOnline ? menu : pause;
    setText(this.title, title);
    this.root.setAttribute('aria-label', title);
    this.quit.say(this.isOnline ? leaveRace : quit);
  }
}
