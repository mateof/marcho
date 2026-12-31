import { describe, expect, it } from 'vitest';
import { armTargetOf } from '../../../src/sim/tricks/arms';
import { sendCloud } from '../../../src/sim/tricks/clouds';
import { grant } from '../../../src/sim/tricks/effects';
import { slapTargetOf } from '../../../src/sim/tricks/slaps';
import type { TrickId } from '../../../src/sim/tricks/types';
import { throwTargetOf } from '../../../src/sim/tricks/throws';
import { PLAYER } from '../../../src/sim/tuning';
import type { Level, MatchState, PlayerInput } from '../../../src/sim/types';
import { EASTWARDS, STILL, WESTWARDS } from '../../support/arena';
import { trickArena, type TrickArena } from '../../support/trickArena';

type Aim = (level: Level, state: MatchState, index: number) => number | null;

const USING: PlayerInput = { ...STILL, item: true };

const cloudTargetOf: Aim = (level, state, index) => {
  sendCloud(level, state, index);
  return state.tricks!.threats[0].victim;
};

function street(players: number): TrickArena {
  const arena = trickArena(players);
  arena.state.tricks!.baskets = [];
  arena.state.chaser.x = -900;
  for (const player of arena.state.players) Object.assign(player, { facingX: 1, facingZ: 0 });
  return arena;
}

describe('between two rivals at the same distance', () => {
  it.each([
    ['the slap', slapTargetOf],
    ['the chestnut', throwTargetOf],
    ['the octopus', armTargetOf],
    ['the cloud', cloudTargetOf],
  ] as const)('%s does not always go for the same seat', (_, aim) => {
    const chosen = [0, 0, 0];
    for (let tick = 700; tick < 900; tick++) {
      const { level, state, placeAt } = street(3);
      state.tick = tick;
      placeAt(2, 5);
      for (const [seat, z] of [[0, 0.4], [1, -0.4]]) {
        placeAt(seat, 5, 1);
        state.players[seat].z = z;
      }
      Object.assign(state.players[2], { armed: true, carries: 'chestnut' });
      chosen[aim(level, state, 2)!]++;
    }
    expect(chosen[2]).toBe(0);
    expect(Math.min(chosen[0], chosen[1])).toBeGreaterThan(70);
  });

  it.each([
    ['the slap', slapTargetOf],
    ['the chestnut', throwTargetOf],
    ['the octopus', armTargetOf],
    ['the cloud', cloudTargetOf],
  ] as const)('%s still goes for the nearest when there is one', (_, aim) => {
    for (let tick = 700; tick < 720; tick++) {
      const { level, state, placeAt } = street(3);
      state.tick = tick;
      placeAt(2, 5);
      placeAt(0, 5, 1.1);
      placeAt(1, 5, 1);
      Object.assign(state.players[2], { armed: true, carries: 'chestnut' });
      expect(aim(level, state, 2)).toBe(1);
    }
  });
});

describe('whoever holds back with the hand up', () => {
  it('ends in the same place whether they move before or after their victim', () => {
    const run = (slapper: number, victim: number): number[] => {
      const { state, placeAt, run: play } = street(2);
      placeAt(slapper, 3);
      placeAt(victim, 3, 1.2);
      for (const player of state.players) player.vx = PLAYER.speed;
      for (let tick = 0; tick < 21; tick++) {
        const inputs: PlayerInput[] = [];
        inputs[slapper] = { ...EASTWARDS, act: tick === 0 };
        inputs[victim] = tick % 8 < 4 ? EASTWARDS : STILL;
        play(inputs, 1);
      }
      return [state.players[slapper].x, state.players[victim].x];
    };
    expect(run(0, 1)).toEqual(run(1, 0));
  });
});

describe('a trick that is spared', () => {
  const shakenFor = (trick: 'polbo' | 'tinta' | null): number => {
    const { state, run, placeAt } = street(2);
    placeAt(0, 3, 4);
    placeAt(1, 3);
    grant(state.players[0], 'inked');
    state.players[0].guardTicks = 240;
    if (trick) state.tricks!.threats.push({ trick, by: 1, victim: 0, x: 0, z: 0, ticksLeft: 10, isDodged: false });
    let ticks = 0;
    while (state.players[0].effects.inked > 0) run([ticks++ % 2 ? EASTWARDS : WESTWARDS, STILL], 1);
    return ticks;
  };

  it.each(['polbo', 'tinta'] as const)('does not help to shake off the ink sooner: %s', (trick) => {
    expect(shakenFor(trick)).toBe(shakenFor(null));
    expect(shakenFor(trick)).toBeGreaterThanOrEqual(60);
  });
});

describe('the respite and the hands', () => {
  it('keep the cloud over its head while whoever is beside is in their respite', () => {
    const { state, run, placeAt } = street(2);
    placeAt(0, 4);
    placeAt(1, 4, 1);
    grant(state.players[0], 'drizzled');
    state.tricks!.cloud = { by: 1, holder: 0, from: null, staysUntil: 0, ticksLeft: 300 };
    state.players[1].guardTicks = 20;
    const events = run([STILL, STILL], 15);
    expect(events.filter(({ type }) => type === 'trickMisses' || type === 'cloudPasses')).toEqual([]);
    expect(run([STILL, STILL], 10)).toContainEqual({ type: 'cloudPasses', player: 1, from: 0 });
  });

  it('keep the chestnut in the hand rather than throw it at whoever is in their respite', () => {
    const { level, state, run, placeAt } = street(2);
    placeAt(1, 5);
    Object.assign(state.players[0], { armed: true, carries: 'chestnut' });
    state.players[1].guardTicks = 20;
    expect(throwTargetOf(level, state, 0)).toBeNull();
    run([{ ...STILL, act: true }, STILL], 1);
    expect(state.players[0].armed).toBe(true);
    state.players[1].guardTicks = 0;
    expect(throwTargetOf(level, state, 0)).toBe(1);
  });

  it.each([
    ['polbo', 5],
    ['pemento', 0],
  ] as const)('stop the %s of whoever is knocked out during the warning', (item, gap) => {
    const { state, run, placeAt } = street(2);
    const trick: TrickId = item === 'polbo' ? 'polbo' : 'fire';
    placeAt(0, 4);
    placeAt(1, 4, gap || 2);
    if (item === 'polbo') {
      state.players[0].item = item;
      run([USING, STILL], 1);
    } else state.tricks!.threats.push({ trick: 'fire', by: 0, victim: 0, x: 0, z: 0, ticksLeft: 20, isDodged: false });
    expect(state.tricks!.threats).toHaveLength(1);
    Object.assign(state.players[0], { mode: 'stunned', modeTicks: 10 });
    const events = run([STILL, STILL], 60);
    expect(state.tricks!.threats).toEqual([]);
    expect(events.filter((event) => event.type === 'trick' && event.trick === trick)).toEqual([]);
  });
});
