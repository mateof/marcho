import { describe, expect, it } from 'vitest';
import { Commentary } from '../../src/shell/Commentary';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { GULLS } from '../../src/sim/tuning';
import type { ChaserState, PlayerState } from '../../src/sim/types';

const level = generateLevel('normal', 3);

function missedBy(gap: number, player: Partial<PlayerState> = {}, chaser: Partial<ChaserState> = {}): string | undefined {
  const state = createMatch(level, { players: 2, round: 0 });
  const [me] = state.players;
  Object.assign(me, { mode: 'running', ...player });
  Object.assign(state.chaser, chaser);
  Object.assign(state.gulls[0], { x: me.x + gap, z: me.z });
  return new Commentary('gl', () => '').read({ type: 'gullMisses', player: 0 }, state, level)?.text;
}

describe('the relief after a gull misses', () => {
  it('is only for what falls less than two radii away', () => {
    expect(missedBy(GULLS.radius * 1.9)).toBe('Por un pelo!');
    expect(missedBy(GULLS.radius * 2.1)).toBeUndefined();
  });

  it.each(['stunned', 'reeled', 'out'] as const)('is not for a player who is %s', (mode) => {
    expect(missedBy(GULLS.radius, { mode })).toBeUndefined();
  });

  it.each(['warning', 'chasing', 'biting'] as const)('is not for a player with the chaser %s, but it is when it goes for another', (mode) => {
    expect(missedBy(GULLS.radius, {}, { mode, target: 0 })).toBeUndefined();
    expect(missedBy(GULLS.radius, {}, { mode, target: 1 })).toBe('Por un pelo!');
  });
});
