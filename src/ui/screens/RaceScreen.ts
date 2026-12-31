import { fill } from '../../i18n/format';
import type { Messages } from '../../i18n/messages';
import { DIFFICULTIES, type Difficulty } from '../../sim/types';
import { RIVAL_CHOICES, type RivalChoice } from '../../storage/profile';
import { type Choice, createChoice } from '../choice';
import { element, setText } from '../dom';
import { createScrollArea } from '../scrollArea';
import { createSheet, type Sheet, type TextButton, textButton } from '../sheet';

export interface RaceActions {
  chooseDifficulty(difficulty: Difficulty): void;
  chooseRivals(rivals: RivalChoice): void;
  play(): void;
  back(): void;
}

export class RaceScreen {
  readonly root: HTMLElement;
  readonly map = element('canvas', { class: 'maze-map', 'aria-hidden': 'true' });
  private readonly sheet: Sheet;
  private readonly difficulty: Choice<Difficulty>;
  private readonly rivals: Choice<RivalChoice>;
  private readonly best = element('p', { class: 'best' });
  private readonly play: TextButton;

  constructor(actions: RaceActions) {
    this.sheet = createSheet('race', actions.back);
    this.root = this.sheet.root;
    this.difficulty = createChoice('difficulty', DIFFICULTIES, 'levels', actions.chooseDifficulty);
    this.rivals = createChoice('rivals', RIVAL_CHOICES, 'short', actions.chooseRivals);
    this.play = textButton('primary', actions.play);
    this.sheet.body.append(
      element('div', { class: 'map-frame' }, this.map),
      createScrollArea('race-options', element('div', { class: 'race-fields' }, this.difficulty.root, this.rivals.root, this.best)),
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
    this.play.say(messages.play);
  }

  show(difficulty: Difficulty, rivals: RivalChoice, best: string): void {
    this.difficulty.set(difficulty);
    this.rivals.set(rivals);
    setText(this.best, best);
  }
}

export function rivalsText(rivals: RivalChoice, messages: Messages): string {
  return rivals === '1' ? messages.oneRival : fill(messages.manyRivals, { count: rivals });
}
