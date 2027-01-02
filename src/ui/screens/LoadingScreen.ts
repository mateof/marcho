import type { Language } from '../../i18n/languages';
import { mapText } from '../../i18n/maps';
import { MESSAGES, type Messages } from '../../i18n/messages';
import { neighbourName } from '../../i18n/neighbours';
import type { MapId } from '../../sim/types';
import { element, setText } from '../dom';
import type { ItemId } from '../../sim/tricks/types';
import { FairList } from '../FairList';
import { Postcard } from '../Postcard';
import { type TextButton, textButton } from '../sheet';
import { ThreadBar } from '../ThreadBar';

const TIPS = ['loadTipDoubt', 'loadTipThread', 'loadTipLookout', 'loadTipKnots', 'loadTipGreet'] as const satisfies readonly (keyof Messages)[];

interface Guest {
  id: string;
  name: HTMLElement;
}

export class LoadingScreen {
  readonly root: HTMLElement;
  private readonly postcard = new Postcard();
  private readonly mapName = element('b');
  private readonly mapLine = element('span');
  private readonly title = element('h2');
  private readonly status = element('p', { class: 'loading-status', role: 'status' });
  private readonly guestsRow = element('ul', { class: 'cast' });
  private readonly fair = new FairList('fair-row', 'atTheFair');
  private readonly tip = element('p', { class: 'tip' });
  private readonly bar = new ThreadBar();
  private readonly retry: TextButton;
  private readonly menu: TextButton;
  private readonly actions: HTMLElement;
  private map: MapId = 'porto';
  private guests: Guest[] = [];
  private tipIndex = 0;
  private hasFailed = false;
  private isWaiting = false;
  private language: Language = 'gl';

  constructor(actions: { retry(): void; menu(): void }) {
    this.retry = textButton('primary', actions.retry);
    this.menu = textButton('secondary', actions.menu);
    this.actions = element('div', { class: 'loading-actions', hidden: true }, this.retry.root, this.menu.root);
    this.root = element(
      'section',
      { class: 'screen loading', hidden: true },
      this.postcard.root,
      element('header', { class: 'loading-head' }, element('p', { class: 'loading-map' }, this.mapName, this.mapLine), this.title),
      element('div', { class: 'loading-middle' }, this.guestsRow, this.fair.root),
      element('div', { class: 'loading-low' }, this.tip, this.bar.root, this.status, this.actions),
    );
  }

  begin(map: MapId, cast: readonly string[], fair: readonly ItemId[], showPortrait: (image: HTMLImageElement, id: string) => void): void {
    this.hasFailed = false;
    this.isWaiting = false;
    this.map = map;
    this.postcard.forgetFailure();
    this.postcard.show(map);
    this.tipIndex = (this.tipIndex + 1) % TIPS.length;
    this.guests = cast.map((id) => ({ id, name: element('span') }));
    this.guestsRow.replaceChildren(
      ...this.guests.map(({ id, name }) => {
        const image = element('img', { alt: '', class: 'portrait' });
        showPortrait(image, id);
        return element('li', {}, element('span', { class: 'cast-picture' }, image), name);
      }),
    );
    this.fair.show(fair);
    this.bar.set(0);
    this.refresh();
  }

  progress(share: number): void {
    this.bar.set(share);
  }

  waitForOthers(): void {
    this.isWaiting = true;
    this.refresh();
  }

  fail(): void {
    this.hasFailed = true;
    this.refresh();
    this.retry.root.focus();
  }

  translate(language: Language): void {
    this.language = language;
    this.fair.translate(language);
    this.refresh();
  }

  private refresh(): void {
    const messages = MESSAGES[this.language];
    const { name, line } = mapText(this.map, this.language);
    setText(this.mapName, name);
    setText(this.mapLine, line);
    setText(this.title, messages.cast);
    this.root.setAttribute('aria-label', messages.cast);
    setText(this.tip, messages[TIPS[this.tipIndex]]);
    setText(this.status, this.hasFailed ? messages.loadFailed : this.isWaiting ? messages.waitForRest : messages.loading);
    this.actions.hidden = !this.hasFailed;
    this.bar.root.hidden = this.hasFailed;
    this.retry.say(messages.tryAgain);
    this.menu.say(messages.menu);
    for (const { id, name } of this.guests) setText(name, neighbourName(id, this.language));
  }
}
