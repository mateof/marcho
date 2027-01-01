import { fill, formatTime } from '../../i18n/format';
import { mapText } from '../../i18n/maps';
import { MESSAGES, type Messages } from '../../i18n/messages';
import { DIFFICULTIES, type Difficulty, type MapId } from '../../sim/types';
import { LAST_CALL_CHOICES, type LastCallChoice, MAP_CHOICES, type MapChoice, RIVAL_CHOICES, type RivalChoice, type Settings } from '../../storage/profile';
import { type Choice, createChoice } from '../choice';
import { element, setText } from '../dom';
import { MapStrip } from '../MapStrip';
import { Postcard } from '../Postcard';
import { createScrollArea } from '../scrollArea';
import { createSheet, type Sheet, type TextButton, textButton } from '../sheet';

export interface RaceActions {
  chooseMap(map: MapChoice): void;
  chooseDifficulty(difficulty: Difficulty): void;
  chooseRivals(rivals: RivalChoice): void;
  chooseLastCall(lastCall: LastCallChoice): void;
  play(): void;
  back(): void;
}

export class RaceScreen {
  readonly root: HTMLElement;
  private readonly sheet: Sheet;
  private readonly postcard = new Postcard();
  private readonly name = element('h3');
  private readonly nickname = element('p', { class: 'map-nickname', lang: 'gl' });
  private readonly line = element('p', { class: 'map-line' });
  private readonly newMaze = element('p', { class: 'note map-line' });
  private readonly best = element('p', { class: 'best' });
  private readonly strip: MapStrip | null;
  private readonly difficulty: Choice<Difficulty>;
  private readonly difficultyNote = element('p', { class: 'note', 'aria-hidden': 'true' });
  private readonly rivals: Choice<RivalChoice>;
  private readonly lastCall: Choice<LastCallChoice>;
  private readonly withSlaps = element('p', { class: 'note with-slaps', hidden: true });
  private readonly play: TextButton;

  constructor(actions: RaceActions) {
    this.sheet = createSheet('race', actions.back);
    this.root = this.sheet.root;
    this.strip = MAP_CHOICES.length > 1 ? new MapStrip(MAP_CHOICES, actions.chooseMap) : null;
    this.difficulty = createChoice('difficulty', DIFFICULTIES, 'levels', actions.chooseDifficulty);
    this.rivals = createChoice('rivals', RIVAL_CHOICES, 'short', actions.chooseRivals);
    this.lastCall = createChoice('last-call', LAST_CALL_CHOICES, 'short', actions.chooseLastCall);
    this.play = textButton('primary', actions.play);
    this.sheet.body.append(
      this.postcard.root,
      element('div', { class: 'map-words' }, this.name, this.best, this.nickname, this.line, this.newMaze),
      createScrollArea('race-options', element('div', { class: 'race-fields' }, ...(this.strip ? [this.strip.root] : []), element('div', { class: 'level-field' }, this.difficulty.root, this.difficultyNote), this.rivals.root, this.lastCall.root, this.withSlaps)),
    );
    this.sheet.foot.append(this.play.root);
  }

  translate(messages: Messages): void {
    this.sheet.translate(messages.race, messages.back);
    this.difficulty.translate(
      messages.difficulty,
      { easy: messages.easy, normal: messages.normal, hard: messages.hard },
      { easy: messages.easyNote, normal: messages.normalNote, hard: messages.hardNote },
    );
    this.rivals.translate(messages.rivals, { '1': '1', '2': '2', '3': '3' });
    this.lastCall.translate(messages.lastCall, { '30': messages.halfMinute, '60': messages.oneMinute });
    this.play.say(messages.play);
    setText(this.newMaze, messages.newMaze);
    setText(this.withSlaps, messages.withSlaps);
  }

  show({ map, difficulty, rivals, lastCall, language, slaps, items }: Settings, bestTime: (map: MapId) => number | null): void {
    const messages = MESSAGES[language];
    const { name, nickname, line } = mapText(map, language);
    const hasTricks = slaps || items;
    const noBest = hasTricks ? messages.noBestWithTricks : messages.noBest;
    const bestOf = (id: MapId): string | null => {
      const time = bestTime(id);
      return time === null ? null : fill(hasTricks ? messages.bestWithTricks : messages.bestOn, { difficulty: messages[difficulty], time: formatTime(time) });
    };
    this.postcard.show(map);
    setText(this.name, name);
    setText(this.nickname, nickname);
    this.nickname.hidden = nickname === '';
    setText(this.line, line);
    setText(this.best, map === 'random' ? messages.bestPerPlace : (bestOf(map) ?? noBest));
    this.strip?.show(map, language, bestOf, noBest);
    this.difficulty.set(difficulty);
    setText(this.difficultyNote, messages[`${difficulty}Note`]);
    this.rivals.set(rivals);
    this.lastCall.set(lastCall);
    this.withSlaps.hidden = !slaps;
  }

  retryPostcard(): void {
    this.postcard.forgetFailure();
  }

  focusMap(): void {
    this.strip?.focus();
  }
}

export function rivalsText(rivals: RivalChoice, messages: Messages): string {
  return rivals === '1' ? messages.oneRival : fill(messages.manyRivals, { count: rivals });
}
