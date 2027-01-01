import { isWriting } from '../ui/navigate';
import type { Level, MatchState, PlayerInput } from '../sim/types';
import { inputFromActions, KEY_ACTIONS, type MenuCommand, mergeInputs, type PlayAction } from './controls';
import { Gamepads } from './Gamepads';
import { type Button, BUTTONS, Pulses } from './Pulses';
import { ThumbRunner } from './ThumbRunner';

export type InputDevice = 'keyboard' | 'gamepad' | 'touch';

const PLAYER = 0;

export class InputHub {
  playing = false;
  readonly gamepads = new Gamepads();
  readonly runner = new ThumbRunner();
  readonly pulses = new Pulses();
  onDevice: (device: InputDevice) => void = () => {};
  onGamepadLost: () => void = () => {};
  private readonly keys = new Set<string>();
  private readonly touches = new Set<Button>();
  private readonly stillHeld = new Set<Button>();
  private readonly fingers = new Set<number>();
  private lean = { x: 0, z: 0 };
  private tick = 0;
  private readonly heldCommands = new Set<MenuCommand>();
  private device: InputDevice = 'keyboard';

  constructor() {
    window.addEventListener('keydown', (event) => this.onKey(event, true));
    window.addEventListener('keyup', (event) => this.onKey(event, false));
    window.addEventListener('blur', () => this.release());
    window.addEventListener('gamepaddisconnected', (event) => this.gamepads.read(event.gamepad?.index));
    window.addEventListener(
      'pointerdown',
      (event) => {
        if (event.pointerType !== 'touch') return;
        this.fingers.add(event.pointerId);
        this.use('touch');
      },
      { capture: true },
    );
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, (event) => this.fingers.delete(event.pointerId), { capture: true });
    }
    this.gamepads.onLost = () => this.loseGamepad();
    this.gamepads.onUse = (stillHeld) => {
      if (!stillHeld || (this.keys.size === 0 && this.fingers.size === 0)) this.use('gamepad');
    };
  }

  get touching(): boolean {
    return this.device === 'touch';
  }

  get inUse(): InputDevice {
    return this.device;
  }

  use(device: InputDevice): void {
    if (this.device === device) return;
    this.device = device;
    this.onDevice(device);
  }

  release(): void {
    this.keys.clear();
    this.touches.clear();
    this.fingers.clear();
    this.pulses.clear();
    for (const button of BUTTONS) this.stillHeld.add(button);
    this.runner.brake();
    this.lean = { x: 0, z: 0 };
  }

  press(button: Button, down: boolean): void {
    if (!down) this.touches.delete(button);
    else if (!this.touches.has(button)) {
      this.touches.add(button);
      this.pulses.press(button);
    }
  }

  steer(lean: Pick<PlayerInput, 'x' | 'z'>): void {
    this.lean = lean;
  }

  follow(level: Level, state: MatchState): void {
    this.tick = state.tick;
    this.runner.follow(level, state.players[PLAYER], state.tick);
  }

  private onKey(event: KeyboardEvent, down: boolean): void {
    if (event.key === 'Meta') this.keys.clear();
    const action: PlayAction | undefined = KEY_ACTIONS[event.code];
    if (!action || (down && isWriting(event))) return;
    if (!down) this.keys.delete(event.code);
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const button = BUTTONS.find((candidate) => candidate === action);
    if (down && !(event.repeat && button)) this.keys.add(event.code);
    if (!this.playing) return;
    event.preventDefault();
    if (!down) return;
    this.use('keyboard');
    if (!event.repeat && button) this.pulses.press(button);
  }

  private loseGamepad(): void {
    if (this.device !== 'gamepad') return;
    this.release();
    this.onGamepadLost();
  }

  playInput(): PlayerInput {
    this.gamepads.read();
    const pulses = this.pulses.read(this.tick);
    const byThumb = {
      ...(this.lean.x !== 0 || this.lean.z !== 0 ? this.lean : this.runner.lean),
      jump: pulses.jump || this.touches.has('jump'),
      act: pulses.act || this.touches.has('act'),
      item: pulses.item || this.touches.has('item'),
    };
    const byHand = mergeInputs(inputFromActions(new Set([...this.keys].map((code) => KEY_ACTIONS[code]))), byThumb);
    const byPad = this.gamepads.playInput && this.withoutStillHeld(this.gamepads.playInput);
    return byPad ? mergeInputs(byHand, byPad) : byHand;
  }

  private withoutStillHeld(input: PlayerInput): PlayerInput {
    for (const button of BUTTONS) if (!input[button]) this.stillHeld.delete(button);
    return { ...input, jump: input.jump && !this.stillHeld.has('jump'), act: input.act && !this.stillHeld.has('act'), item: input.item && !this.stillHeld.has('item') };
  }

  menuCommands(): MenuCommand[] {
    this.gamepads.read();
    const held = this.gamepads.heldCommands;
    const fresh = held.filter((command) => !this.heldCommands.has(command));
    this.heldCommands.clear();
    for (const command of held) this.heldCommands.add(command);
    return fresh;
  }
}
