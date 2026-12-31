import type { PlayerInput } from '../sim/types';
import { type GamepadSnapshot, leaned, type MenuCommand } from './controls';

export const PAD_ACTIONS = ['up', 'down', 'left', 'right', 'jump', 'act', 'item', 'pause', 'accept', 'back'] as const;
export type PadAction = (typeof PAD_ACTIONS)[number];

export type Binding =
  | { kind: 'button'; index: number }
  | { kind: 'axis'; index: number; rest: number; far: number }
  | { kind: 'hat'; index: number; at: number };

export type Bindings = Partial<Record<PadAction, Binding>>;

export const HAT_REST_BEYOND = 1.05;
const HAT_TURN = 16 / 7;
const HAT_REACH = 0.3;
const FULL_TRAVEL = 0.95;
const PRESSED = 0.5;
const HIGHEST_INDEX = 255;

function hatDistance(from: number, to: number): number {
  const gap = Math.abs(from - to) % HAT_TURN;
  return Math.min(gap, HAT_TURN - gap);
}

export function levelOf(binding: Binding | undefined, pad: GamepadSnapshot, asleep: ReadonlySet<number>): number {
  if (!binding) return 0;
  if (binding.kind === 'button') {
    const button = pad.buttons[binding.index];
    return button ? Math.max(button.value, button.pressed ? 1 : 0) : 0;
  }
  const value = pad.axes[binding.index];
  if (value === undefined || asleep.has(binding.index)) return 0;
  if (binding.kind === 'hat') {
    return Math.abs(value) < HAT_REST_BEYOND && hatDistance(value, binding.at) < HAT_REACH ? 1 : 0;
  }
  const travel = (value - binding.rest) / (binding.far - binding.rest) / FULL_TRAVEL;
  return Math.min(1, Math.max(0, travel));
}

export function inputFromBindings(bindings: Bindings, pad: GamepadSnapshot, asleep: ReadonlySet<number>): PlayerInput {
  const level = (action: PadAction): number => levelOf(bindings[action], pad, asleep);
  return {
    ...leaned(level('right') - level('left'), level('down') - level('up')),
    jump: level('jump') > PRESSED,
    act: level('act') > PRESSED,
    item: level('item') > PRESSED,
  };
}

const MENU_ACTIONS = ['up', 'down', 'left', 'right', 'accept', 'back', 'pause'] as const;

export function commandsFromBindings(
  bindings: Bindings,
  pad: GamepadSnapshot,
  asleep: ReadonlySet<number>,
): MenuCommand[] {
  return MENU_ACTIONS.filter((action) => levelOf(bindings[action], pad, asleep) > PRESSED);
}

function isIndex(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= HIGHEST_INDEX;
}

function isAxisValue(value: unknown): value is number {
  return typeof value === 'number' && Math.abs(value) <= 1;
}

function parseBinding(value: unknown): Binding | null {
  if (typeof value !== 'object' || value === null) return null;
  const { kind, index, rest, far, at } = value as Record<string, unknown>;
  if (!isIndex(index)) return null;
  if (kind === 'button') return { kind, index };
  if (kind === 'hat' && isAxisValue(at)) return { kind, index, at };
  if (kind === 'axis' && isAxisValue(rest) && isAxisValue(far) && Math.abs(far - rest) >= PRESSED) {
    return { kind, index, rest, far };
  }
  return null;
}

export function parseBindings(value: unknown): Bindings {
  const bindings: Bindings = {};
  if (typeof value !== 'object' || value === null) return bindings;
  for (const action of PAD_ACTIONS) {
    const binding = parseBinding((value as Record<string, unknown>)[action]);
    if (binding) bindings[action] = binding;
  }
  return bindings;
}
