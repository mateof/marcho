import { fill, formatTime } from '../../i18n/format';
import { mapText } from '../../i18n/maps';
import { MESSAGES, type Messages } from '../../i18n/messages';
import { DIFFICULTIES, type Difficulty, type MapId } from '../../sim/types';
import { LAST_CALL_CHOICES, type LastCallChoice, MAP_CHOICES, type MapChoice, RIVAL_CHOICES, type RivalChoice, type Settings } from '../../storage/profile';
import { MACHINE_CHOICES, type MachineChoice, type OnlineOptions } from '../../net/shared';
import { type Choice, createChoice } from '../choice';
import { element, setText } from '../dom';
import { createToggle, type Toggle } from '../fields';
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

export interface RoomRaceActions {
  chooseMachines(machines: MachineChoice): void;
  allowItems(on: boolean): void;
  allowSlaps(on: boolean): void;
}

interface RoomFields {
  machines: Choice<MachineChoice>;
  items: Toggle;
  slaps: Toggle;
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
  private readonly room: RoomFields | null;

  constructor(actions: RaceActions, room?: RoomRaceActions) {
    const prefix = room ? 'room-' : '';
    this.sheet = createSheet(room ? 'race room-race' : 'race', actions.back);
    this.room = room
      ? {
          machines: createChoice('room-machines', MACHINE_CHOICES, 'short', room.chooseMachines),
          items: createToggle('room-items', room.allowItems),
          slaps: createToggle('room-slaps', room.allowSlaps),
        }
      : null;
    this.root = this.sheet.root;
    this.strip = MAP_CHOICES.length > 1 ? new MapStrip(MAP_CHOICES, actions.chooseMap, `${prefix}map`) : null;
    this.difficulty = createChoice(`${prefix}difficulty`, DIFFICULTIES, 'levels', actions.chooseDifficulty);
    this.rivals = createChoice(`${prefix}rivals`, RIVAL_CHOICES, 'short', actions.chooseRivals);
    this.lastCall = createChoice(`${prefix}last-call`, LAST_CALL_CHOICES, 'short', actions.chooseLastCall);
    this.play = textButton('primary', actions.play);
    this.sheet.body.append(
      this.postcard.root,
      element('div', { class: 'map-words' }, this.name, this.best, this.nickname, this.line, this.newMaze),
      createScrollArea('race-options', element('div', { class: 'race-fields' }, ...(this.strip ? [this.strip.root] : []), element('div', { class: 'level-field' }, this.difficulty.root, this.difficultyNote), this.room?.machines.root ?? this.rivals.root, this.lastCall.root, ...(this.room ? [this.room.items.root, this.room.slaps.root] : [this.withSlaps]))),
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
    this.room?.machines.translate(messages.machineRivals, { '0': '0', '1': '1', '2': '2' });
    this.room?.items.translate(messages.itemsOption);
    this.room?.slaps.translate(messages.slapsOption);
    this.play.say(this.room ? messages.done : messages.play);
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

  showRoom(options: OnlineOptions, settings: Settings): void {
    this.show({ ...settings, ...options }, () => null);
    this.best.hidden = true;
    this.room?.machines.set(options.machines);
    this.room?.items.set(options.items);
    this.room?.slaps.set(options.slaps);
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
