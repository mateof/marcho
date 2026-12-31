import { describe, expect, it } from 'vitest';
import { armTargetOf } from '../../../src/sim/tricks/arms';
import { slapTargetOf } from '../../../src/sim/tricks/slaps';
import { TRICK_LIMITS } from '../../../src/sim/tricks/tables';
import { throwTargetOf } from '../../../src/sim/tricks/throws';
import type { TrickId } from '../../../src/sim/tricks/types';
import { PIPER } from '../../../src/sim/tuning';
import type { SimEvent } from '../../../src/sim/types';
import { STILL } from '../../support/arena';
import { bodyAt, trickArena, type TrickArena } from '../../support/trickArena';

const IDLE = [STILL, STILL];

function pair(gap = 1): TrickArena {
  const arena = trickArena(2);
  arena.state.tricks!.baskets = [];
  arena.state.chaser.x = -900;
  arena.placeAt(0, 4);
  arena.placeAt(1, 4, gap);
  Object.assign(arena.state.players[0], { facingX: 1, facingZ: 0 });
  return arena;
}

const START: Record<'slap' | 'polbo' | 'fire' | 'vieira' | 'platano', (arena: TrickArena) => void> = {
  slap: ({ run }) => void run([{ ...STILL, act: true }, STILL], 1),
  polbo: ({ state, run }) => {
    state.players[0].item = 'polbo';
    run([{ ...STILL, item: true }, STILL], 1);
  },
  fire: ({ state }) => void state.tricks!.threats.push({ trick: 'fire', by: 0, victim: 0, x: 0, z: 0, ticksLeft: 30, isDodged: false }),
  vieira: ({ state, run }) => {
    state.players[0].item = 'vieira';
    run([{ ...STILL, item: true }, STILL], 1);
  },
  platano: ({ state }) => void state.tricks!.bodies.push({ ...bodyAt(state.players[1].x + 0.6, 0), by: 0, ticksLeft: 600 }),
};

const hitsOf = (events: readonly SimEvent[], trick: TrickId): SimEvent[] => events.filter((event) => event.type === 'trick' && event.trick === trick && event.player === 1);

function danceAfter(trick: keyof typeof START, waited: number): SimEvent[] {
  const arena = pair();
  const { state, run } = arena;
  START[trick](arena);
  const events = run(IDLE, waited);
  state.players[1].danceTicks = PIPER.danceTicks;
  if (trick === 'platano') state.players[1].vx = 0.09;
  return [...events, ...run(IDLE, 60)];
}

describe('whoever dances to the bagpipe and cannot jump', () => {
  it.each([
    ['slap', 19],
    ['polbo', 28],
    ['fire', 28],
    ['vieira', 19],
    ['platano', 0],
  ] as const)('is not hit by the %s that had warned before the dance, whenever it begins', (trick, last) => {
    for (let waited = 0; waited <= last; waited++) {
      const events = danceAfter(trick, waited);
      expect(hitsOf(events, trick), `dances after ${waited} ticks`).toEqual([]);
      expect(events).toContainEqual({ type: 'trickMisses', player: 1, trick, by: 0, why: 'spared' });
    }
  });

  it('is nobody to raise a hand or stretch an arm at until the dance ends', () => {
    const { level, state, run } = pair();
    state.players[1].danceTicks = PIPER.danceTicks;
    expect([slapTargetOf(level, state, 0), armTargetOf(level, state, 0)]).toEqual([null, null]);
    run(IDLE, PIPER.danceTicks);
    expect([slapTargetOf(level, state, 0), armTargetOf(level, state, 0)]).toEqual([1, 1]);
  });

  it('is still within reach of what is not dodged with a jump', () => {
    const { level, state } = pair(4);
    Object.assign(state.players[0], { armed: true, carries: 'chestnut' });
    state.players[1].danceTicks = PIPER.danceTicks;
    expect(throwTargetOf(level, state, 0)).toBe(1);
  });

  it('can be hit again as soon as there has been time to jump', () => {
    const { state, run } = pair();
    state.players[1].danceTicks = PIPER.danceTicks;
    run(IDLE, PIPER.danceTicks + TRICK_LIMITS.afterDanceTicks - 1);
    state.tricks!.bodies.push({ ...bodyAt(state.players[1].x, 0), by: 0 });
    expect(hitsOf(run(IDLE, 1), 'platano')).toHaveLength(1);
  });
});
