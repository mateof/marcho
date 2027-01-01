import { IDLE_INPUT } from '../sim/match';
import { INPUT_RANGE } from '../sim/tuning';
import type { PlayerInput } from '../sim/types';

export const QUIT = 'quit';

const WRITTEN = /^[0-9a-f]{4}[0-7]$/;

const pair = (lean: number): string => (lean + INPUT_RANGE).toString(16).padStart(2, '0');

export function writeInput({ x, z, jump, act, item }: PlayerInput): string {
  return `${pair(x)}${pair(z)}${(jump ? 1 : 0) + (act ? 2 : 0) + (item ? 4 : 0)}`;
}

export function readInput(data: unknown): PlayerInput | null {
  if (typeof data !== 'string' || !WRITTEN.test(data)) return null;
  const [x, z] = [data.slice(0, 2), data.slice(2, 4)].map((lean) => parseInt(lean, 16) - INPUT_RANGE);
  if (x > INPUT_RANGE || z > INPUT_RANGE) return null;
  const buttons = Number(data[4]);
  return { x, z, jump: (buttons & 1) !== 0, act: (buttons & 2) !== 0, item: (buttons & 4) !== 0 };
}

export function isSameInput(one: PlayerInput, other: PlayerInput): boolean {
  return one.x === other.x && one.z === other.z && hasSameButtons(one, other);
}

export function hasSameButtons(one: PlayerInput, other: PlayerInput): boolean {
  return one.jump === other.jump && one.act === other.act && one.item === other.item;
}

export function squeezeInputs(inputs: readonly PlayerInput[]): PlayerInput {
  const last = inputs.at(-1) ?? IDLE_INPUT;
  return { ...last, jump: inputs.some(({ jump }) => jump), act: inputs.some(({ act }) => act), item: inputs.some(({ item }) => item) };
}
