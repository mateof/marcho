import { isWading } from '../ground';
import { lengthOf } from '../math';
import type { Level, MatchState, PlayerInput } from '../types';
import { endEffect } from './effects';
import { ARM, EFFECTS, INK } from './tables';
import type { Tricks, Verdict } from './types';

const SAME_WAY = 0.5;

function hasTurned(tricks: Tricks, index: number, { x, z }: PlayerInput): boolean {
  const push = lengthOf(x, z);
  if (push === 0) return false;
  const shake = tricks.shakes[index];
  const isFirst = shake.x === 0 && shake.z === 0;
  if (!isFirst && (shake.x * x + shake.z * z) / push > SAME_WAY) return false;
  shake.x = x / push;
  shake.z = z / push;
  if (!isFirst) shake.count += 1;
  return !isFirst;
}

export function startShaking(tricks: Tricks, victim: number, verdict: Verdict): void {
  if (verdict === 'hit') tricks.shakes[victim].count = 0;
}

export function shakeOff(level: Level, state: MatchState, tricks: Tricks, inputs: readonly (PlayerInput | undefined)[]): void {
  state.players.forEach((player, index) => {
    const input = inputs[index];
    const isTurning = input !== undefined && hasTurned(tricks, index, input);
    const { effects } = player;
    const { count } = tricks.shakes[index];
    const isWashed = isWading(level, player) || player.fall?.into === 'stream';
    if (effects.inked > 0 && isWashed) endEffect(state, index, 'inked');
    if (effects.inked > 0 && isTurning && count <= INK.mostShakes) {
      if (effects.inked <= INK.shakenTicks) endEffect(state, index, 'inked');
      else effects.inked -= INK.shakenTicks;
    }
    if (effects.gripped > 0 && count >= ARM.shakesToFree && EFFECTS.gripped.ticks - effects.gripped >= ARM.leastTicks) endEffect(state, index, 'gripped');
  });
}
