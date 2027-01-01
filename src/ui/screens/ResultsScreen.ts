import { formatTime } from '../../i18n/format';
import type { Language } from '../../i18n/languages';
import { MESSAGES } from '../../i18n/messages';
import { TICK_RATE } from '../../sim/tuning';
import type { Standing } from '../../sim/match';
import type { Level, MatchState, RouteKind } from '../../sim/types';
import { element, setText } from '../dom';
import { drawMazeMap } from '../MazeMap';
import { createScrollArea } from '../scrollArea';
import { seatMark } from '../seats';
import { type TextButton, textButton } from '../sheet';

export interface ResultsActions {
  rematch(): void;
  sameMaze(): void;
  change(): void;
  menu(): void;
}

export interface Outcome {
  standings: readonly Standing[];
  level: Level;
  state: MatchState;
  names: readonly string[];
  own: number;
  isRecord: boolean;
  isKnownMaze: boolean;
  isOnline: boolean;
}

const DRAWING_SECONDS = 4;
const MAP_PIXELS = 720;
const WAYS = { long: 'longWay', middle: 'middleWay', short: 'shortWay' } as const satisfies Record<RouteKind, string>;

export class ResultsScreen {
  readonly root: HTMLElement;
  readonly speaker = element('img', { alt: '', class: 'portrait' });
  private readonly title = element('h2');
  private readonly record = element('p', { class: 'record', hidden: true });
  private readonly knownMaze = element('p', { class: 'note', hidden: true });
  private readonly heads = Array.from({ length: 4 }, () => element('th', { scope: 'col' }));
  private readonly rows = element('tbody');
  private readonly map = element('canvas', { class: 'maze-map', role: 'img' });
  private readonly mapTitle = element('h3');
  private readonly quip = element('p');
  private readonly rematch: TextButton;
  private readonly same: TextButton;
  private readonly change: TextButton;
  private readonly menu: TextButton;
  private language: Language = 'gl';
  private outcome: Outcome | null = null;
  private drawing = 0;

  constructor(actions: ResultsActions) {
    this.rematch = textButton('primary', actions.rematch);
    this.same = textButton('secondary', actions.sameMaze);
    this.change = textButton('secondary', actions.change);
    this.menu = textButton('secondary', actions.menu);
    const table = element('table', {}, element('thead', {}, element('tr', {}, ...this.heads)), this.rows);
    this.root = element(
      'section',
      { class: 'screen results', hidden: true },
      element('header', { class: 'results-head' }, this.title, this.record, this.knownMaze),
      createScrollArea(
        'results-body',
        element(
          'div',
          { class: 'results-grid' },
          element('div', { class: 'results-table' }, table, element('div', { class: 'quip' }, this.speaker, this.quip)),
          element('figure', { class: 'results-map' }, this.mapTitle, this.map),
        ),
      ),
      element('footer', { class: 'results-foot' }, this.rematch.root, element('div', { class: 'trio' }, this.same.root, this.change.root, this.menu.root)),
    );
  }

  show(outcome: Outcome, isCalm: boolean): void {
    this.outcome = outcome;
    this.refresh();
    cancelAnimationFrame(this.drawing);
    if (isCalm) this.draw(1);
    else this.animate(performance.now());
  }

  update(outcome: Outcome): void {
    this.outcome = outcome;
    this.refresh();
  }

  close(): void {
    cancelAnimationFrame(this.drawing);
    this.outcome = null;
  }

  translate(language: Language): void {
    this.language = language;
    const messages = MESSAGES[language];
    [messages.place, messages.name, messages.time, messages.exit].forEach((text, index) => setText(this.heads[index], text));
    setText(this.mapTitle, messages.mapOfThreads);
    this.map.setAttribute('aria-label', messages.mapOfThreads);
    setText(this.record, messages.newBest);
    setText(this.knownMaze, messages.knownMaze);
    this.root.setAttribute('aria-label', messages.results);
    this.rematch.say(messages.rematch);
    this.same.say(messages.sameMaze);
    this.change.say(messages.change);
    this.refresh();
  }

  private animate(since: number): void {
    const share = Math.min(1, (performance.now() - since) / 1000 / DRAWING_SECONDS);
    this.draw(share);
    if (share < 1) this.drawing = requestAnimationFrame(() => this.animate(since));
  }

  private draw(share: number): void {
    if (!this.outcome) return;
    const { level, state, own } = this.outcome;
    drawMazeMap(this.map, level, MAP_PIXELS, state.players.map(({ thread }) => thread), share, own);
  }

  private refresh(): void {
    if (!this.outcome) return;
    const messages = MESSAGES[this.language];
    const { standings, level, state, names, own, isRecord, isKnownMaze, isOnline } = this.outcome;
    this.root.classList.toggle('online', isOnline);
    this.same.root.hidden = isOnline;
    this.change.root.hidden = isOnline;
    this.menu.say(isOnline ? messages.leaveRoom : messages.menu);
    const mine = standings.find(({ player }) => player === own);
    const isOut = mine?.finishedAt !== null && mine !== undefined;
    const isFirst = isOut && mine.place === 1;
    setText(this.title, isFirst ? messages.firstOut : isOut ? messages.outToo : messages.stillInside);
    this.root.dataset.outcome = isFirst ? 'first' : isOut ? 'out' : 'inside';
    setText(this.quip, isFirst ? messages.quicoToldYou : messages.herminiaLeft);
    this.record.hidden = !isRecord;
    this.knownMaze.hidden = !isOut || !isKnownMaze;
    this.rows.replaceChildren(
      ...standings.map(({ player, place, exit, finishedAt }) => {
        const way = exit === null ? null : level.exits[exit];
        const name = element('th', { scope: 'row' }, seatMark(player), element('span', {}, player === own ? `${names[player]} (${messages.you.toLowerCase()})` : names[player]));
        const time = finishedAt === null ? (state.over ? messages.inside : messages.running) : formatTime(finishedAt / TICK_RATE);
        return element(
          'tr',
          { class: player === own ? 'own' : undefined },
          element('td', { class: 'place' }, finishedAt === null ? '·' : String(place)),
          name,
          element('td', { class: 'time' }, time),
          element('td', { class: 'way' }, way ? element('span', {}, element('i', { class: `knots knots-${way.knots}`, 'aria-hidden': 'true' }), messages[WAYS[way.kind]]) : '·'),
        );
      }),
    );
  }
}
