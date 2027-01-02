import { fill } from '../i18n/format';
import type { Messages } from '../i18n/messages';
import { button, element, icon, ICONS, setText } from './dom';
import { Phrases } from './Phrases';
import { seatMark } from './seats';
import { type TextButton, textButton } from './sheet';

export type LineShown = 'weak' | 'returning' | 'catchingUp' | 'failed' | null;

export interface Watched {
  seat: number;
  name: string;
  others: number;
}

export class OnlineHud {
  readonly root: HTMLElement;
  readonly finish: HTMLElement;
  private readonly weak = element('p', { class: 'hud-weak', role: 'status', hidden: true });
  private readonly cut: HTMLElement;
  private readonly cutText = element('strong', { role: 'status' });
  private readonly retry: TextButton;
  private readonly leave: TextButton;
  private readonly watching: HTMLElement;
  private readonly watchedName = element('span', { role: 'status' });
  private readonly before: HTMLButtonElement;
  private readonly after: HTMLButtonElement;
  private readonly phrases: Phrases;
  private messages: Messages | null = null;
  private line: LineShown = null;
  private watched: Watched | null = null;

  constructor(actions: { watch(step: number): void; say(phrase: number): void; retry(): void; leave(): void }) {
    this.retry = textButton('primary', actions.retry);
    this.leave = textButton('secondary', actions.leave);
    this.cut = element('div', { class: 'hud-cut', hidden: true }, this.cutText, this.retry.root, this.leave.root);
    this.before = button('hud-turn', () => actions.watch(-1), icon(ICONS.left));
    this.after = button('hud-turn', () => actions.watch(1), icon(ICONS.right));
    this.watching = element('div', { class: 'hud-watching', hidden: true }, this.before, this.watchedName, this.after);
    this.phrases = new Phrases(actions.say);
    this.finish = element('div', { class: 'hud-after', hidden: true }, this.watching, this.phrases.root);
    this.root = element('div', { class: 'hud-online', hidden: true }, this.weak, this.cut);
  }

  begin(isOnline: boolean): void {
    this.root.hidden = !isOnline;
    this.finish.hidden = !isOnline;
    this.showWatched(null);
    this.showLine(null);
  }

  hush(isResting: boolean): void {
    this.phrases.rest(isResting);
  }

  showLine(line: LineShown): void {
    this.line = line;
    this.weak.hidden = line !== 'weak';
    this.cut.hidden = line === null || line === 'weak';
    this.retry.root.hidden = line !== 'failed';
    this.leave.root.hidden = line === 'catchingUp';
    if (!this.messages) return;
    const { comingBack, catchingUp, couldNotReturn, weakLine } = this.messages;
    setText(this.weak, line === 'weak' ? weakLine : '');
    setText(this.cutText, line === 'returning' ? comingBack : line === 'catchingUp' ? catchingUp : line === 'failed' ? couldNotReturn : '');
  }

  showWatched(watched: Watched | null): void {
    this.watched = watched;
    this.watching.hidden = watched === null;
    if (!watched || !this.messages) return;
    const text = fill(this.messages.watching, { name: watched.name });
    if (this.watchedName.dataset.shown !== `${watched.seat} ${text}`) this.watchedName.replaceChildren(seatMark(watched.seat), text);
    this.watchedName.dataset.shown = `${watched.seat} ${text}`;
    for (const turn of [this.before, this.after]) turn.style.visibility = watched.others > 0 ? '' : 'hidden';
  }

  translate(messages: Messages): void {
    this.messages = messages;
    this.phrases.translate(messages);
    this.retry.say(messages.tryAgain);
    this.leave.say(messages.leaveRace);
    this.before.setAttribute('aria-label', messages.previous);
    this.after.setAttribute('aria-label', messages.next);
    this.showLine(this.line);
    this.showWatched(this.watched);
  }
}
