import { INPUT_RANGE } from '../sim/tuning';
import type { PlayerInput } from '../sim/types';
import { type Bindings, commandsFromBindings, inputFromBindings } from './bindings';
import { commandsFromGamepad, type GamepadSnapshot, inputFromGamepad, type MenuCommand } from './controls';
import { BUTTONS } from './Pulses';

export interface ConnectedPad extends GamepadSnapshot {
  id: string;
  index: number;
  mapping: string;
}

interface PadMemory {
  id: string;
  asleep: Set<number>;
  engaged: Set<string>;
  pressed: Set<number>;
}

interface PadReading {
  pad: ConnectedPad;
  input: PlayerInput;
  commands: MenuCommand[];
  fresh: boolean;
  engaged: boolean;
}

const LEAN_IN_USE = INPUT_RANGE * 0.4;

function connectedPads(): ConnectedPad[] {
  if (typeof navigator.getGamepads !== 'function') return [];
  try {
    return [...navigator.getGamepads()].flatMap((pad, position) => {
      if (!pad?.connected) return [];
      const { id, index = position, mapping, axes, buttons } = pad;
      return [{ id: String(id), index, mapping, axes, buttons }];
    });
  } catch {
    return [];
  }
}

function pressedButtons(pad: ConnectedPad): Set<number> {
  return new Set(pad.buttons.flatMap((button, index) => (button.pressed ? [index] : [])));
}

function controlsInUse(input: PlayerInput, commands: MenuCommand[]): Set<string> {
  const inUse = new Set<string>(commands);
  if (Math.abs(input.x) > LEAN_IN_USE) inUse.add(input.x > 0 ? 'lean-right' : 'lean-left');
  if (Math.abs(input.z) > LEAN_IN_USE) inUse.add(input.z > 0 ? 'lean-down' : 'lean-up');
  for (const action of BUTTONS) if (input[action]) inUse.add(action);
  return inUse;
}

export class Gamepads {
  bindingsFor: (id: string) => Bindings | null = () => null;
  settingUp: number | null = null;
  onLost: () => void = () => {};
  onUse: (stillHeld: boolean) => void = () => {};
  onStrangerPress: () => void = () => {};
  active: ConnectedPad | null = null;
  stranger: ConnectedPad | null = null;
  playInput: PlayerInput | null = null;
  heldCommands: MenuCommand[] = [];
  private spare: ConnectedPad | null = null;
  private readonly memories = new Map<number, PadMemory>();

  bindingsOf(pad: ConnectedPad): Bindings | null {
    return pad.mapping === 'standard' ? null : this.bindingsFor(pad.id);
  }

  read(gone?: number): void {
    const pads = connectedPads().filter((pad) => pad.index !== gone);
    this.forgetMissing(pads);
    const usable: PadReading[] = [];
    const strangers: ConnectedPad[] = [];
    let pressed: ConnectedPad | undefined;
    for (const pad of pads) {
      const memory = this.remember(pad);
      const freshButton = this.notePresses(pad, memory);
      const bindings = this.bindingsOf(pad);
      if (pad.mapping === 'standard' || bindings) {
        if (pad.index !== this.settingUp) usable.push(this.readUsable(pad, bindings, memory));
      } else if (pad.buttons.length > 1) {
        strangers.push(pad);
        if (freshButton) pressed = pad;
      }
    }
    const known = strangers.find(({ index, id }) => index === this.stranger?.index && id === this.stranger.id);
    this.stranger = pressed ?? known ?? strangers[0] ?? null;
    this.choose(usable);
    if (pressed) this.onStrangerPress();
  }

  private choose(usable: PadReading[]): void {
    const used = usable.find(({ fresh }) => fresh);
    const known = used ?? usable.find(({ pad }) => pad.index === this.active?.index);
    const current = known ?? (this.active ? undefined : usable[0]);
    if (known) this.active = known.pad;
    this.playInput = current?.input ?? null;
    this.spare = usable[0]?.pad ?? null;
    this.heldCommands = usable.flatMap(({ commands }) => commands);
    if (used) this.onUse(false);
    else if (known?.engaged) this.onUse(true);
  }

  private readUsable(pad: ConnectedPad, bindings: Bindings | null, memory: PadMemory): PadReading {
    const input = bindings ? inputFromBindings(bindings, pad, memory.asleep) : inputFromGamepad(pad);
    const commands = bindings ? commandsFromBindings(bindings, pad, memory.asleep) : commandsFromGamepad(pad);
    const inUse = controlsInUse(input, commands);
    const fresh = [...inUse].some((control) => !memory.engaged.has(control));
    memory.engaged = inUse;
    return { pad, input, commands, fresh, engaged: inUse.size > 0 };
  }

  private remember(pad: ConnectedPad): PadMemory {
    let memory = this.memories.get(pad.index);
    if (memory?.id !== pad.id) {
      memory = { id: pad.id, asleep: new Set(pad.axes.keys()), engaged: new Set(), pressed: pressedButtons(pad) };
      this.memories.set(pad.index, memory);
    }
    pad.axes.forEach((value, axis) => {
      if (value !== 0) memory.asleep.delete(axis);
    });
    return memory;
  }

  private notePresses(pad: ConnectedPad, memory: PadMemory): boolean {
    const pressed = pressedButtons(pad);
    const fresh = [...pressed].some((index) => !memory.pressed.has(index));
    memory.pressed = pressed;
    return fresh;
  }

  private forgetMissing(pads: ConnectedPad[]): void {
    for (const index of this.memories.keys()) {
      if (!pads.some((pad) => pad.index === index)) this.memories.delete(index);
    }
    const { active } = this;
    if (!active || pads.some((pad) => pad.index === active.index && pad.id === active.id)) return;
    this.active = null;
    this.onLost();
  }

  get inHand(): ConnectedPad | null {
    return this.active ?? this.spare;
  }

  find(index: number): ConnectedPad | null {
    return connectedPads().find((pad) => pad.index === index) ?? null;
  }
}
