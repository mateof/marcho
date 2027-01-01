import { fill } from '../../i18n/format';
import { mapText } from '../../i18n/maps';
import type { Language } from '../../i18n/languages';
import { MESSAGES, type Messages } from '../../i18n/messages';
import type { OnlineOptions } from '../../net/shared';
import { button, element, icon, ICONS, setText } from '../dom';
import { Phrases } from '../Phrases';
import { miniatureOf } from '../Postcard';
import { createScrollArea } from '../scrollArea';
import { seatMark, seatStyle } from '../seats';
import { createSheet, type Sheet, type TextButton, textButton } from '../sheet';

export interface RoomActions {
  back(): void;
  share(): void;
  copy(): void;
  showQr(): void;
  openRace(): void;
  openCharacter(): void;
  remove(id: string): void;
  say(phrase: number): void;
  go(): void;
}

export interface RoomPerson {
  id: string;
  name: string;
  character: string;
  isMe: boolean;
  isHost: boolean;
  isReady: boolean;
  isOnline: boolean;
  canRemove: boolean;
}

export type RoomRow = RoomPerson | 'machine' | 'free';

export interface RoomModel {
  rows: readonly RoomRow[];
  options: OnlineOptions;
  canChoose: boolean;
  canInvite: boolean;
  canShare: boolean;
  linkNote: keyof Messages | null;
  main: keyof Messages;
  isBlocked: boolean;
  status: string;
}

interface Row {
  root: HTMLElement;
  portrait: HTMLImageElement;
  name: HTMLElement;
  detail: HTMLElement;
  state: HTMLElement;
  bubble: HTMLElement;
  button: HTMLButtonElement;
  person: RoomPerson | null;
}

export class RoomScreen {
  readonly root: HTMLElement;
  private readonly sheet: Sheet;
  private readonly rows: readonly Row[];
  private readonly invite: HTMLElement;
  private readonly share: TextButton;
  private readonly copy: TextButton;
  private readonly qr: TextButton;
  private readonly linkNote = element('p', { class: 'note' });
  private readonly picture = element('span', { class: 'card-picture' });
  private readonly map = element('b');
  private readonly race = element('small');
  private readonly card: HTMLButtonElement;
  private readonly cardArrow = icon(ICONS.right);
  private readonly phrases: Phrases;
  private readonly status = element('p', { class: 'room-status', role: 'status' });
  private readonly main: TextButton;

  constructor(actions: RoomActions) {
    this.sheet = createSheet('room', actions.back);
    this.root = this.sheet.root;
    this.share = textButton('secondary', actions.share, ICONS.send);
    this.copy = textButton('secondary', actions.copy, ICONS.copy);
    this.qr = textButton('secondary', actions.showQr, ICONS.qr);
    this.invite = element('div', { class: 'room-invite' }, this.share.root, this.copy.root, this.qr.root);
    this.rows = Array.from({ length: 4 }, (_, seat) => this.createRow(seat, actions));
    this.card = button('card room-card', () => this.card.getAttribute('aria-disabled') !== 'true' && actions.openRace(), this.picture, element('span', { class: 'card-text' }, this.map, this.race), this.cardArrow);
    this.phrases = new Phrases(actions.say);
    this.main = textButton('primary', actions.go);
    this.sheet.body.append(
      createScrollArea('room-people', element('ul', { class: 'room-rows' }, ...this.rows.map(({ root }) => root))),
      element('div', { class: 'room-side' }, this.invite, this.linkNote, this.card, this.phrases.root),
    );
    this.sheet.foot.append(this.status, this.main.root);
  }

  show({ rows, options, canChoose, canInvite, canShare, linkNote, main, isBlocked, status }: RoomModel, language: Language, showPortrait: (image: HTMLImageElement, id: string) => void): void {
    const messages = MESSAGES[language];
    this.sheet.translate(messages.room, messages.leaveRoom);
    this.share.say(messages.share);
    this.copy.say(messages.copyLink);
    this.qr.say(messages.qrCode);
    this.share.root.hidden = !canShare;
    this.invite.hidden = !canInvite;
    setText(this.linkNote, linkNote ? messages[linkNote] : '');
    this.rows.forEach((row, seat) => this.showRow(row, rows[seat] ?? 'free', messages, showPortrait));
    this.showRace(options, language);
    this.card.setAttribute('aria-disabled', String(!canChoose));
    this.card.tabIndex = canChoose ? 0 : -1;
    this.cardArrow.style.visibility = canChoose ? '' : 'hidden';
    this.phrases.translate(messages);
    this.main.say(messages[main]);
    this.main.root.setAttribute('aria-disabled', String(isBlocked));
    setText(this.status, status);
  }

  hush(isResting: boolean): void {
    this.phrases.rest(isResting);
  }

  showBubble(id: string, text: string): void {
    const row = this.rows.find(({ person }) => person?.id === id);
    if (!row) return;
    setText(row.bubble, text);
    row.bubble.hidden = text === '';
  }

  private createRow(seat: number, actions: RoomActions): Row {
    const portrait = element('img', { alt: '', class: 'portrait' });
    const name = element('b');
    const detail = element('small');
    const state = element('span', { class: 'room-state' });
    const bubble = element('span', { class: 'room-bubble', 'aria-live': 'polite', hidden: true });
    const row: Row = {
      root: element('li', { class: 'room-row', 'data-row': true }),
      portrait,
      name,
      detail,
      state,
      bubble,
      person: null,
      button: button('room-button', () => {
        if (row.person?.isMe) actions.openCharacter();
        else if (row.person?.canRemove) actions.remove(row.person.id);
      }),
    };
    row.root.style.setProperty('--seat', seatStyle(seat).color);
    row.root.append(seatMark(seat), element('span', { class: 'room-picture' }, portrait), element('span', { class: 'card-text' }, name, detail), bubble, state, row.button);
    return row;
  }

  private showRow(row: Row, shown: RoomRow, messages: Messages, showPortrait: (image: HTMLImageElement, id: string) => void): void {
    const person = typeof shown === 'object' ? shown : null;
    if (row.person?.id !== person?.id) row.bubble.hidden = true;
    row.person = person;
    row.root.dataset.kind = person ? (person.isOnline ? 'person' : 'away') : (shown as string);
    row.root.classList.toggle('own', person?.isMe === true);
    setText(row.name, person ? person.name : messages[shown === 'machine' ? 'machine' : 'freeSpot']);
    setText(row.detail, person ? [person.isMe ? messages.you : '', person.character].filter(Boolean).join(' · ') : '');
    row.portrait.hidden = person === null;
    if (person) showPortrait(row.portrait, person.id);
    const isReady = person !== null && person.isOnline && !person.isHost && person.isReady;
    const state = !person ? '' : !person.isOnline ? messages.noLine : person.isHost ? messages.host : person.isReady ? messages.ready : messages.notReady;
    row.state.replaceChildren(...(isReady ? [icon(ICONS.check)] : person && !person.isOnline ? [icon(ICONS.wait)] : []), state);
    row.state.classList.toggle('ready', isReady);
    const hasButton = person !== null && (person.isMe || person.canRemove);
    row.button.hidden = !hasButton;
    if (!person || !hasButton || row.button.dataset.does === String(person.isMe)) {
      if (person && !person.isMe) row.button.setAttribute('aria-label', fill(messages.removeFriend, { name: person.name }));
      return;
    }
    row.button.dataset.does = String(person.isMe);
    row.button.replaceChildren(icon(person.isMe ? ICONS.hanger : ICONS.cross));
    row.button.setAttribute('aria-label', person.isMe ? messages.characterAndOutfit : fill(messages.removeFriend, { name: person.name }));
  }

  private showRace({ map, difficulty, lastCall, items, slaps, machines }: OnlineOptions, language: Language): void {
    const messages = MESSAGES[language];
    if (this.picture.dataset.map !== map) this.picture.replaceChildren(miniatureOf(map));
    this.picture.dataset.map = map;
    setText(this.map, mapText(map, language).name);
    const extras = [items ? messages.itemsOption : '', slaps ? messages.withSlaps : '', machines === '0' ? '' : `${messages.machineRivals}: ${machines}`];
    setText(this.race, [messages[difficulty], lastCall === '30' ? messages.halfMinute : messages.oneMinute, ...extras].filter(Boolean).join(' · '));
  }
}
