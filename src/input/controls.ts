import { INPUT_RANGE } from '../sim/tuning';
import type { PlayerInput } from '../sim/types';

export type MenuCommand = 'up' | 'down' | 'left' | 'right' | 'accept' | 'back' | 'pause';
export type PlayAction = 'up' | 'down' | 'left' | 'right' | 'jump' | 'act' | 'item';

export const KEY_ACTIONS: Readonly<Record<string, PlayAction>> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'jump',
  KeyE: 'act',
  ShiftLeft: 'act',
  ShiftRight: 'act',
  KeyQ: 'item',
};

export interface GamepadSnapshot {
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}

const DEAD_ZONE = 0.22;
const FULL_LEAN = 0.8;

export const PAD = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  leftShoulder: 4,
  rightShoulder: 5,
  start: 9,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const;

const MENU_BUTTONS: readonly [button: number, command: MenuCommand][] = [
  [PAD.up, 'up'],
  [PAD.down, 'down'],
  [PAD.left, 'left'],
  [PAD.right, 'right'],
  [PAD.a, 'accept'],
  [PAD.b, 'back'],
  [PAD.start, 'pause'],
];

export function leaned(across: number, down: number): Pick<PlayerInput, 'x' | 'z'> {
  const size = Math.hypot(across, down);
  if (size < DEAD_ZONE) return { x: 0, z: 0 };
  const strength = (Math.min(1, (size - DEAD_ZONE) / (FULL_LEAN - DEAD_ZONE)) * INPUT_RANGE) / size;
  return { x: Math.round(across * strength), z: Math.round(down * strength) };
}

export function inputFromActions(active: ReadonlySet<PlayAction>): PlayerInput {
  const side = (more: PlayAction, less: PlayAction): number => (active.has(more) ? 1 : 0) - (active.has(less) ? 1 : 0);
  return {
    ...leaned(side('right', 'left'), side('down', 'up')),
    jump: active.has('jump'),
    act: active.has('act'),
    item: active.has('item'),
  };
}

export function inputFromGamepad(pad: GamepadSnapshot): PlayerInput {
  const pressed = (index: number): boolean => pad.buttons[index]?.pressed ?? false;
  const crossX = (pressed(PAD.right) ? 1 : 0) - (pressed(PAD.left) ? 1 : 0);
  const crossZ = (pressed(PAD.down) ? 1 : 0) - (pressed(PAD.up) ? 1 : 0);
  const usesCross = crossX !== 0 || crossZ !== 0;
  return {
    ...(usesCross ? leaned(crossX, crossZ) : leaned(pad.axes[0] ?? 0, pad.axes[1] ?? 0)),
    jump: pressed(PAD.a) || pressed(PAD.rightShoulder),
    act: pressed(PAD.x) || pressed(PAD.leftShoulder),
    item: pressed(PAD.y),
  };
}

export function commandsFromGamepad(pad: GamepadSnapshot): MenuCommand[] {
  const [x = 0, y = 0] = pad.axes;
  const stick: Partial<Record<MenuCommand, boolean>> = { up: y < -0.6, down: y > 0.6, left: x < -0.6, right: x > 0.6 };
  return MENU_BUTTONS.filter(([button, command]) => pad.buttons[button]?.pressed || stick[command]).map(
    ([, command]) => command,
  );
}

export function mergeInputs(first: PlayerInput, second: PlayerInput): PlayerInput {
  const { x, z } = Math.hypot(first.x, first.z) >= Math.hypot(second.x, second.z) ? first : second;
  return { x, z, jump: first.jump || second.jump, act: first.act || second.act, item: first.item || second.item };
}
