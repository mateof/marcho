import { fill, formatClock } from '../i18n/format';
import type { Language } from '../i18n/languages';
import { MESSAGES } from '../i18n/messages';
import type { Driver } from '../net/Hands';
import type { Notice } from '../shell/Commentary';
import { carriedBy, isBitten, isHunting, shoutsLeft, SHOUTS_NEEDED, type UseMeaning } from '../shell/neighbourhood';
import { phaseOf } from '../sim/match';
import { MATCH, RULES, TICK_RATE } from '../sim/tuning';
import type { Level, MatchState, PlayerState } from '../sim/types';
import type { EffectId, ItemId } from '../sim/tricks/types';
import { button, element, icon, type IconName, ICONS, setText } from './dom';
import { itemDrawing } from './drawings/items';
import { sketch } from './drawings/sketch';
import type { OnlineHud } from './OnlineHud';
import { seatMark, seatStyle } from './seats';
import { ThreadBar } from './ThreadBar';
import { MEANINGS } from './useMeanings';

export type SeatState = 'running' | 'stunned' | 'dragged' | 'chased' | 'stained' | 'nearExit' | 'out' | 'away' | 'replaced';

const STATE_ICONS: Record<SeatState, IconName | null> = {
  running: null,
  stunned: 'stars',
  dragged: 'back',
  chased: 'alert',
  stained: null,
  nearExit: 'flag',
  out: 'check',
  away: 'wait',
  replaced: 'gear',
};
const STATE_TEXTS = { away: 'noLine', replaced: 'machineDrives' } as const;
const NOTICE_SECONDS = 2.2;
const GO_TICKS = 50;
const COUNTS = 3;
const LAST_SECONDS = 10;
const CARRIED: Record<string, string> = {
  chestnut: '<path d="M4 17q0-9 12-14 12 5 12 14-2 10-12 10T4 17z" fill="#8a4a24"/><path d="M5 20q11-5 22 0-3 8-11 8T5 20z" fill="#d9a35c"/><path d="M11 11q3-4 6-4" stroke="#fff6e3" fill="none"/>',
  loaf: '<path d="M3 21q0-14 13-15 13 1 13 15 0 5-5 5H8q-5 0-5-5z" fill="#d98a3d"/><path d="M10 12l3 6M16 10l3 7M22 12l2 5" stroke="#fff6e3" fill="none"/>',
};

const SPLAT = '<g stroke="#1b1230" stroke-width="2.6" fill="#fff6e3"><path d="M10 5q4-4 8 0 5-2 6 3 5 3 1 7 1 6-5 5-4 5-8 1-6 1-6-5-4-4 1-6 0-4 3-5z"/><circle cx="27" cy="23" r="2.6"/></g>';

export function seatStateOf(state: MatchState, seat: number, stepsLeft: number): SeatState {
  const { mode } = state.players[seat];
  if (mode === 'out') return 'out';
  if (mode === 'stunned') return 'stunned';
  if (mode === 'reeled') return 'dragged';
  if (isHunting(state.chaser, seat)) return 'chased';
  if (state.players[seat].stainTicks > 0) return 'stained';
  return stepsLeft <= NEAR_EXIT_CELLS ? 'nearExit' : 'running';
}

const AILMENTS: Partial<Record<EffectId, ItemId | 'slap'>> = {
  slapped: 'slap',
  scalded: 'pemento',
  slipping: 'platano',
  seated: 'vieira',
  inked: 'tinta',
  drizzled: 'orballo',
  gripped: 'polbo',
};
const AILING = Object.keys(AILMENTS) as EffectId[];

export function ailmentOf({ effects }: Pick<PlayerState, 'effects'>): ItemId | 'slap' | null {
  const effect = AILING.find((id) => effects[id] > 0);
  return (effect && AILMENTS[effect]) ?? null;
}

export const NEAR_EXIT_CELLS = 10;

interface Seat {
  root: HTMLElement;
  badge: SVGSVGElement;
  ail: HTMLElement;
  label: HTMLElement;
  bubble: HTMLElement;
  name: string;
  state: SeatState | null;
  ailment: ItemId | 'slap' | null;
}

export class Hud {
  readonly root: HTMLElement;
  readonly pause: HTMLButtonElement;
  readonly results: HTMLButtonElement;
  readonly skip: HTMLButtonElement;
  readonly images: HTMLImageElement[] = [];
  readonly mapArea = element('div', { class: 'hud-map', 'aria-hidden': 'true' });
  readonly safeArea = element('div', { class: 'hud-safe', 'aria-hidden': 'true' });
  onNotice: () => void = () => {};
  private readonly clock = element('output', { class: 'hud-clock', 'aria-live': 'off' });
  private readonly clockTitle = element('small', { hidden: true });
  private readonly clockTime = element('b');
  private readonly seatsRow = element('ul', { class: 'hud-seats' });
  private readonly count = element('strong', { class: 'hud-count', 'aria-hidden': 'true' });
  private readonly noticeText = element('b');
  private readonly noticeDetail = element('small');
  private readonly notice: HTMLElement;
  private readonly help = element('p', { class: 'hud-help', hidden: true });
  private readonly polite = element('p', { class: 'unseen', role: 'status' });
  private readonly urgent = element('p', { class: 'unseen', role: 'alert' });
  private readonly intro: HTMLElement;
  private readonly introTitle = element('h2');
  private readonly introNote = element('p');
  private readonly introBar = new ThreadBar();
  private readonly skipText = element('span');
  private readonly finished: HTMLElement;
  private readonly finishedTitle = element('strong');
  private readonly finishedNote = element('p');
  private readonly resultsText = element('span');
  private readonly bag: HTMLElement;
  private readonly bagText = element('span');
  private readonly bagPicture = element('span', { class: 'hud-bag-picture' });
  private readonly hand: HTMLElement;
  private readonly handText = element('span');
  private readonly handPicture = element('span', { class: 'hud-bag-picture' });
  private readonly handKey = element('span', { class: 'hud-bag-key' });
  private readonly bags: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly promptKey = element('span', { class: 'hud-prompt-key' });
  private readonly promptText = element('b');
  private readonly bite: HTMLElement;
  private readonly biteText = element('b');
  private readonly pips = Array.from({ length: SHOUTS_NEEDED }, () => element('i'));
  private seats: Seat[] = [];
  private own = 0;
  private people: readonly boolean[] | null = null;
  private drivers: readonly Driver[] = [];
  private language: Language = 'gl';
  private carried: string | null = null;
  private item: ItemId | null = null;
  private noticeFor = 0;
  private secondsLeft: number | null = null;

  constructor(actions: { pause(): void; skip(): void; results(): void }, private readonly online: OnlineHud | null = null) {
    this.pause = button('hud-pause', actions.pause, icon(ICONS.pause));
    this.skip = button('secondary hud-skip', actions.skip, this.skipText);
    this.results = button('primary hud-results', actions.results, this.resultsText);
    this.notice = element('div', { class: 'hud-notice', 'aria-hidden': 'true' }, this.noticeText, this.noticeDetail);
    this.intro = element('div', { class: 'hud-intro' }, this.introTitle, this.introNote, this.introBar.root, this.skip);
    this.finished = element('div', { class: 'hud-finished' }, this.finishedTitle, this.finishedNote, ...(online ? [online.finish] : []), this.results);
    this.bag = element('div', { class: 'hud-bag', hidden: true }, this.bagPicture, this.bagText);
    this.hand = element('div', { class: 'hud-bag hud-hand', hidden: true }, this.handPicture, this.handText, this.handKey);
    this.bags = element('div', { class: 'hud-bags' }, this.bag, this.hand);
    this.prompt = element('div', { class: 'hud-prompt', hidden: true }, this.promptKey, this.promptText);
    this.bite = element('div', { class: 'hud-bite', hidden: true, role: 'alert' }, this.biteText, ...this.pips);
    this.clock.append(icon(ICONS.wait), this.clockTitle, this.clockTime);
    this.root = element(
      'section',
      { class: 'hud', hidden: true },
      this.mapArea,
      this.safeArea,
      element('header', { class: 'hud-top' }, this.pause, this.clock, this.seatsRow),
      this.count,
      this.intro,
      element('div', { class: 'hud-low' }, this.bite, this.help, this.notice, this.prompt),
      this.bags,
      this.finished,
      ...(online ? [online.root] : []),
      this.polite,
      this.urgent,
    );
  }

  get afterRace(): HTMLElement {
    return this.finished;
  }

  get covers(): readonly HTMLElement[] {
    return [this.pause, this.clock, this.seatsRow, this.bite, this.help, ...(this.noticeFor > 0 ? [this.notice] : []), this.prompt, this.bags, this.finished];
  }

  begin(names: readonly string[], own = 0, people: readonly boolean[] | null = null): void {
    this.own = own;
    this.people = people;
    this.drivers = [];
    this.skip.hidden = people !== null;
    this.online?.begin(people !== null);
    this.nameRace();
    this.images.length = 0;
    this.seats = names.map((name, seat) => {
      const image = element('img', { alt: '', class: 'portrait' });
      const badge = icon(ICONS.check);
      const ail = element('span', { class: 'hud-ail', hidden: true });
      const label = element('span', { class: 'unseen' });
      const bubble = element('span', { class: 'hud-said', 'aria-live': 'polite', hidden: true });
      const root = element('li', { class: seat === own ? 'hud-seat own' : 'hud-seat' }, image, element('span', { class: 'hud-splat' }, sketch(SPLAT, 32, 30)), ail, seatMark(seat), badge, label, bubble);
      root.style.setProperty('--seat', seatStyle(seat).color);
      this.images.push(image);
      return { root, badge, ail, label, bubble, name, state: null, ailment: null };
    });
    this.seatsRow.replaceChildren(...this.seats.map(({ root }) => root));
    this.carried = null;
    this.item = null;
    this.bag.hidden = true;
    this.hand.hidden = true;
    this.prompt.hidden = true;
    this.finished.hidden = true;
    this.teach(null);
    this.noticeFor = 0;
    this.notice.classList.remove('shown');
    for (const region of [this.polite, this.urgent]) setText(region, '');
  }

  translate(language: Language): void {
    this.language = language;
    const messages = MESSAGES[language];
    this.nameRace();
    setText(this.clockTitle, messages.countdown);
    setText(this.introTitle, messages.lookWell);
    setText(this.introNote, messages.lookNote);
    setText(this.skipText, messages.skip);
    setText(this.finishedTitle, messages.youOut);
    setText(this.finishedNote, messages.waitForRest);
    setText(this.resultsText, messages.seeResults);
    this.root.setAttribute('aria-label', messages.race);
    this.carried = null;
    this.item = null;
    this.bag.hidden = true;
    this.hand.hidden = true;
    for (const seat of this.seats) seat.state = null;
  }

  private nameRace(): void {
    const { menu, pause } = MESSAGES[this.language];
    this.pause.setAttribute('aria-label', this.people ? menu : pause);
  }

  drive(drivers: readonly Driver[]): void {
    this.drivers = drivers;
  }

  showBubble(seat: number, text: string): void {
    const bubble = this.seats[seat]?.bubble;
    if (!bubble) return;
    setText(bubble, text);
    bubble.hidden = text === '';
  }

  private stateOf(state: MatchState, seat: number, stepsLeft: number): SeatState {
    const seen = seatStateOf(state, seat, stepsLeft);
    if (seen === 'out' || !this.people?.[seat]) return seen;
    const driver = this.drivers[seat];
    return driver === 'nobody' ? 'away' : driver === 'machine' ? 'replaced' : seen;
  }

  show(visible: boolean): void {
    this.root.hidden = !visible;
  }

  say({ text, detail, tone, isInBubble = false, yieldsToAlerts = false, settles }: Notice): void {
    if (yieldsToAlerts && this.noticeFor > 0 && this.notice.dataset.tone === 'alert' && this.noticeText.textContent !== settles) return;
    setText(tone === 'alert' ? this.urgent : this.polite, detail ? `${text} ${detail}` : text);
    if (isInBubble) return;
    setText(this.noticeText, text);
    setText(this.noticeDetail, detail ?? '');
    this.notice.dataset.tone = tone;
    this.notice.classList.remove('shown');
    void this.notice.offsetWidth;
    this.notice.classList.add('shown');
    this.noticeFor = NOTICE_SECONDS;
    this.onNotice();
  }

  teach(controls: string | null): void {
    this.help.hidden = controls === null;
    if (controls === null || this.help.textContent === controls) return;
    setText(this.help, controls);
    setText(this.polite, controls);
  }

  get isQuiet(): boolean {
    return this.noticeFor <= 0 && this.help.hidden === true;
  }

  pass(seconds: number): void {
    if (this.noticeFor <= 0) return;
    this.noticeFor -= seconds;
    if (this.noticeFor > 0) return;
    this.notice.classList.remove('shown');
    this.onNotice();
  }

  ask(meaning: UseMeaning, key: HTMLElement | null, itemKey: HTMLElement | null = null): void {
    this.handKey.replaceChildren(...(itemKey ? [itemKey] : []));
    const wanted = meaning !== 'gesture' && key !== null;
    this.prompt.hidden = !wanted;
    if (!wanted) return;
    this.promptKey.replaceChildren(key);
    setText(this.promptText, MESSAGES[this.language][MEANINGS[meaning].label]);
  }

  update(level: Level, state: MatchState, stepsLeft: readonly number[]): void {
    const phase = phaseOf(state);
    this.root.dataset.phase = phase;
    this.showClock(state);
    const overview = RULES[level.difficulty].overviewTicks;
    const untilDrop = -(state.tick + MATCH.descentTicks + MATCH.countdownTicks);
    this.introBar.set(untilDrop / overview);
    this.showCount(state.tick);
    state.players.forEach((player, seat) => {
      this.showSeat(seat, this.stateOf(state, seat, stepsLeft[seat]), ailmentOf(player));
      this.seats[seat]?.root.classList.toggle('stained', player.stainTicks > 0);
    });
    const player = state.players[this.own];
    this.showBag(carriedBy(player));
    this.showHand(player.item);
    this.showBite(player);
    this.finished.hidden = player.mode !== 'out';
  }

  private showClock({ tick, endsAt, players }: MatchState): void {
    const isLastCall = players.some(({ mode }) => mode === 'out');
    const left = isLastCall ? Math.ceil((endsAt - tick) / TICK_RATE) : null;
    setText(this.clockTime, left === null ? formatClock(tick / TICK_RATE) : String(left));
    if (left === this.secondsLeft) return;
    const isEnding = left !== null && left <= LAST_SECONDS;
    if (left === LAST_SECONDS && this.secondsLeft !== null) {
      const region = players[this.own].mode === 'out' ? this.polite : this.urgent;
      setText(region, fill(MESSAGES[this.language].secondsLeft, { seconds: left }));
    }
    this.secondsLeft = left;
    this.clockTitle.hidden = !isLastCall;
    this.clock.classList.toggle('last-call', isLastCall);
    this.clock.classList.remove('ending');
    void this.clock.offsetWidth;
    this.clock.classList.toggle('ending', isEnding);
  }

  private showCount(tick: number): void {
    const isCounting = tick < 0 && tick >= -MATCH.countdownTicks;
    const isGo = tick >= 0 && tick < GO_TICKS;
    const text = isCounting ? String(Math.ceil((-tick / MATCH.countdownTicks) * COUNTS)) : isGo ? MESSAGES[this.language].go : '';
    if (this.count.textContent === text) return;
    this.count.classList.remove('shown');
    void this.count.offsetWidth;
    setText(this.count, text);
    this.count.classList.toggle('shown', text !== '');
    this.count.classList.toggle('go', isGo);
  }

  private showSeat(index: number, state: SeatState, ailment: ItemId | 'slap' | null): void {
    const seat = this.seats[index];
    if (!seat || (seat.state === state && seat.ailment === ailment)) return;
    seat.state = state;
    seat.ailment = ailment;
    seat.ail.hidden = ailment === null;
    seat.ail.replaceChildren(...(ailment ? [itemDrawing(ailment)] : []));
    seat.root.dataset.state = state;
    const name = STATE_ICONS[state];
    seat.badge.classList.toggle('shown', name !== null);
    if (name) seat.badge.querySelector('path')?.setAttribute('d', ICONS[name]);
    const messages = MESSAGES[this.language];
    const ails = ailment ? `, ${messages[ailment]}` : '';
    setText(seat.label, `${index === this.own ? messages.you : seat.name}: ${messages[state === 'away' || state === 'replaced' ? STATE_TEXTS[state] : state]}${ails}`);
  }

  private showBag(carried: string | null): void {
    if (carried === this.carried) return;
    this.carried = carried;
    this.bag.hidden = carried === null;
    if (carried === null) return;
    const messages = MESSAGES[this.language];
    setText(this.bagText, carried === 'loaf' ? messages.loaf : carried === 'chestnut' ? messages.chestnut : '');
    this.bagPicture.replaceChildren(sketch(CARRIED[carried] ?? CARRIED.chestnut, 32, 30));
  }

  private showHand(item: ItemId | null): void {
    if (item === this.item) return;
    this.item = item;
    this.hand.hidden = item === null;
    if (item === null) return;
    setText(this.handText, MESSAGES[this.language][item]);
    this.handPicture.replaceChildren(itemDrawing(item));
  }

  private showBite(player: PlayerState): void {
    const bitten = isBitten(player);
    this.bite.hidden = !bitten;
    if (!bitten) return;
    const left = shoutsLeft(player);
    const done = SHOUTS_NEEDED - left;
    const { shoutNow, shoutOnce } = MESSAGES[this.language];
    setText(this.biteText, left > 1 ? fill(shoutNow, { left }) : shoutOnce);
    this.pips.forEach((pip, index) => pip.classList.toggle('done', index < done));
  }
}
