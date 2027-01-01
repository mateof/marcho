import type { Messages } from '../../i18n/messages';
import { type Bindings, levelOf, PAD_ACTIONS, type PadAction } from '../../input/bindings';
import type { GamepadSnapshot } from '../../input/controls';
import { gamepadFamily, PAD_LABELS } from '../../input/gamepadNames';
import { GamepadSetup } from '../../input/GamepadSetup';
import { element, setText } from '../dom';
import { PadDrawing } from '../PadDrawing';
import { padKey } from '../padLabels';
import { createSheet, type Sheet, type TextButton, textButton } from '../sheet';
import { ThreadBar } from '../ThreadBar';

export interface GamepadScreenActions {
  save(bindings: Bindings): void;
  close(): void;
}

const LIT = 0.3;
const LEAVE_SECONDS = 0.7;
const LONGEST_PRESS = 4;
const NONE_ASLEEP: ReadonlySet<number> = new Set();

const ACTION_NAMES: Record<PadAction, keyof Messages> = {
  up: 'padUp',
  down: 'padDown',
  left: 'padLeft',
  right: 'padRight',
  jump: 'jump',
  act: 'use',
  item: 'useItem',
  pause: 'pause',
  accept: 'padAccept',
  back: 'back',
};

export class GamepadScreen {
  readonly root: HTMLElement;
  private readonly sheet: Sheet;
  private readonly count = element('p', { class: 'setup-count' });
  private readonly lead = element('span', { class: 'setup-lead' });
  private readonly wanted = element('strong');
  private readonly usual = element('p', { class: 'setup-usual' });
  private readonly drawing = new PadDrawing();
  private readonly meter = new ThreadBar();
  private readonly skip: TextButton;
  private readonly redo: TextButton;
  private messages: Messages | null = null;
  private setup = new GamepadSetup();
  private family = gamepadFamily('');
  private shown = '';
  private isSaved = false;
  private leavingFor = 0;
  private heldFor = 0;

  constructor(private readonly actions: GamepadScreenActions) {
    this.sheet = createSheet('setup', actions.close);
    this.root = this.sheet.root;
    this.skip = textButton('primary', () => this.skipStep());
    this.redo = textButton('secondary', () => this.redoStep());
    this.sheet.body.append(
      element('div', { class: 'setup-pad' }, this.drawing.root, this.meter.root),
      element('div', { class: 'setup-side' }, this.count, element('p', { class: 'setup-ask', role: 'status' }, this.lead, this.wanted), this.usual),
    );
    this.sheet.foot.append(this.redo.root, this.skip.root);
  }

  begin(padId: string): void {
    this.setup = new GamepadSetup();
    this.family = gamepadFamily(padId);
    this.isSaved = false;
    this.leavingFor = 0;
    this.heldFor = 0;
    this.shown = '';
    this.refresh();
  }

  translate(messages: Messages): void {
    this.messages = messages;
    this.shown = '';
    this.sheet.translate(messages.setUpGamepad, messages.cancel);
    this.redo.say(messages.padRedo);
    this.refresh();
  }

  update(pad: GamepadSnapshot, seconds: number): void {
    if (this.setup.action) this.setup.update(pad, seconds);
    this.heldFor = this.setup.holding ? this.heldFor + seconds : 0;
    if (this.setup.action === null) this.showTry(pad, seconds);
    this.meter.set(this.setup.progress / PAD_ACTIONS.length);
    this.saveWhenDone();
    this.refresh();
    if (this.leavingFor > LEAVE_SECONDS) this.actions.close();
  }

  private showTry(pad: GamepadSnapshot, seconds: number): void {
    const lit = PAD_ACTIONS.filter((action) => levelOf(this.setup.bindings[action], pad, NONE_ASLEEP) > LIT);
    this.drawing.light(lit);
    this.leavingFor = lit.includes('accept') ? this.leavingFor + seconds : 0;
  }

  private skipStep(): void {
    if (this.setup.action === null) {
      this.actions.close();
      return;
    }
    this.setup.skip();
    this.heldFor = 0;
    this.saveWhenDone();
    this.refresh();
  }

  private redoStep(): void {
    this.isSaved = false;
    this.setup.repeat();
    this.heldFor = 0;
    this.drawing.light([]);
    this.refresh();
  }

  private saveWhenDone(): void {
    if (this.setup.action !== null || this.isSaved) return;
    this.isSaved = true;
    if (Object.keys(this.setup.bindings).length > 0) this.actions.save({ ...this.setup.bindings });
    else this.actions.close();
  }

  private refresh(): void {
    const { messages, setup } = this;
    if (!messages) return;
    const { action, conflict, holding, ready } = setup;
    const isStuck = this.heldFor > LONGEST_PRESS;
    const state = JSON.stringify([action, conflict, holding, ready, isStuck]);
    if (state === this.shown) return;
    this.shown = state;
    this.drawing.ask(action);
    this.root.dataset.state = action === null ? 'done' : holding ? 'holding' : 'asking';
    setText(this.count, action === null ? '' : `${setup.progress + 1}/${PAD_ACTIONS.length}`);
    this.skip.say(action === null ? messages.done : messages.padSkip);
    if (action === null) {
      setText(this.lead, '');
      setText(this.wanted, messages.padDone);
      this.usual.replaceChildren(messages.padTry);
      return;
    }
    const whileHeld = isStuck ? messages.padStuck : messages.padRelease;
    setText(this.lead, holding ? whileHeld : ready ? messages.padPress : messages.padListen);
    setText(this.wanted, messages[ACTION_NAMES[action]]);
    if (conflict) {
      this.usual.replaceChildren(`${messages.padTaken}: ${messages[ACTION_NAMES[conflict]].toLowerCase()}`);
      return;
    }
    const [label] = PAD_LABELS[this.family][action] ?? [];
    if (label) this.usual.replaceChildren(`${messages.padUsual} `, padKey(label, messages));
    else this.usual.replaceChildren(messages.padAny);
  }
}
