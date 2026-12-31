import { describe, expect, it } from 'vitest';
import { EAST } from '../../../src/sim/maze/grid';
import { armTargetOf } from '../../../src/sim/tricks/arms';
import { ARM, RING } from '../../../src/sim/tricks/tables';
import { throwTargetOf } from '../../../src/sim/tricks/throws';
import type { PlayerInput, SimEvent } from '../../../src/sim/types';
import { EASTWARDS, JUMPING, STILL, WESTWARDS } from '../../support/arena';
import { trickArena, type TrickArena } from '../../support/trickArena';

const USING: PlayerInput = { ...STILL, item: true };
const ACTING: PlayerInput = { ...STILL, act: true };
const NORTHWARDS: PlayerInput = { ...STILL, z: -EASTWARDS.x };

function street(players: number): TrickArena {
  const arena = trickArena(players);
  arena.state.tricks!.baskets = [];
  arena.state.players.forEach((player, index) => {
    arena.placeAt(index, 3 + index);
    Object.assign(player, { facingX: 1, facingZ: 0 });
  });
  return arena;
}

const ofTrick = (events: readonly SimEvent[], type: SimEvent['type']): SimEvent[] => events.filter((event) => event.type === type);

describe('the ink', () => {
  function inked(players: number): TrickArena {
    const arena = street(players);
    arena.state.players[0].item = 'tinta';
    arena.run([USING, ...arena.state.players.slice(1).map(() => STILL)], 1);
    arena.run(
      arena.state.players.map(() => STILL),
      48,
    );
    return arena;
  }

  it('stains for two seconds and a half every rival inside, and not the one who squirts it', () => {
    const { state } = inked(4);
    expect(state.players.map(({ effects }) => effects.inked)).toEqual([0, 150, 150, 150]);
  });

  it('does not stain who has gone out or has an umbrella', () => {
    const arena = street(3);
    arena.state.players[1].mode = 'out';
    arena.state.players[2].effects.umbrella = 400;
    arena.state.players[0].item = 'tinta';
    const events = [...arena.run([USING, STILL, STILL], 1), ...arena.run([STILL, STILL, STILL], 48)];
    expect(ofTrick(events, 'trickWarns')).toEqual([{ type: 'trickWarns', player: 2, trick: 'tinta', by: 0 }]);
    expect(events).toContainEqual({ type: 'umbrellaFlips', player: 2, trick: 'tinta' });
    expect(arena.state.players[2].effects.inked).toBe(0);
  });

  it('comes off by shaking, but never before a second', () => {
    const { state, run } = inked(2);
    let ticks = 0;
    while (state.players[1].effects.inked > 0) {
      run([STILL, ticks % 2 === 0 ? EASTWARDS : WESTWARDS], 1);
      ticks++;
    }
    expect(ticks).toBeGreaterThanOrEqual(60);
    expect(ticks).toBeLessThan(75);
  });

  it('does not come off by running in a straight line', () => {
    const { state, run, placeAt } = inked(2);
    placeAt(1, 1);
    run([STILL, EASTWARDS], 60);
    expect(state.players[1].effects.inked).toBe(90);
  });

  it('comes off at once in the water', () => {
    const { level, state, run } = inked(2);
    level.streams.push({ cell: level.exits[0].path[4], axis: 'x', kind: 'ford' });
    expect(run([STILL, STILL], 2)).toContainEqual({ type: 'effectEnds', player: 1, effect: 'inked' });
    expect(state.players[1].effects.inked).toBe(0);
  });
});

describe('the octopus arm', () => {
  function reaching(gap: number): TrickArena {
    const arena = street(2);
    arena.placeAt(1, 3, gap);
    arena.state.players[0].item = 'polbo';
    return arena;
  }

  it('holds who is ahead for seven tenths, half a second after its warning', () => {
    const { state, run } = reaching(6);
    expect(run([USING, STILL], 1)).toContainEqual({ type: 'trickWarns', player: 1, trick: 'polbo', by: 0 });
    expect(ofTrick(run([STILL, STILL], 29), 'trick')).toEqual([]);
    expect(ofTrick(run([STILL, STILL], 1), 'trick')).toEqual([{ type: 'trick', player: 1, trick: 'polbo', by: 0 }]);
    const { x } = state.players[1];
    run([STILL, EASTWARDS], 41);
    expect(state.players[1].x).toBeCloseTo(x);
    run([STILL, EASTWARDS], 20);
    expect(state.players[1].x).toBeGreaterThan(x + 0.5);
  });

  it('is always dodged by a jump at any moment of the warning', () => {
    for (let wait = 0; wait < 30; wait++) {
      const { run } = reaching(6);
      run([USING, STILL], 1);
      const events = [...run([STILL, STILL], wait), ...run([STILL, JUMPING], 30 - wait)];
      expect(ofTrick(events, 'trick')).toEqual([]);
      expect(ofTrick(events, 'trickMisses')).toEqual([{ type: 'trickMisses', player: 1, trick: 'polbo', by: 0, why: 'jumped' }]);
    }
  });

  it('tells that the blue flame stopped it when it was lit after the warning', () => {
    const { state, run } = reaching(6);
    run([USING, STILL], 1);
    state.players[1].effects.flame = 100;
    const events = run([STILL, STILL], 30);
    expect(events).toContainEqual({ type: 'flameGuards', player: 1, trick: 'polbo', by: 0 });
    expect(ofTrick(events, 'trick')).toEqual([]);
    expect(state.players[1].effects.gripped).toBe(0);
  });

  it('lets go four tenths after grabbing who changes direction twice', () => {
    const { state, run } = reaching(6);
    run([USING, STILL], 1);
    run([STILL, STILL], 30);
    let ticks = 0;
    while (state.players[1].effects.gripped > 0) {
      run([STILL, [EASTWARDS, WESTWARDS, NORTHWARDS][Math.floor(ticks / 3) % 3]], 1);
      ticks++;
    }
    expect(ticks).toBeGreaterThanOrEqual(24);
    expect(ticks).toBeLessThanOrEqual(26);
  });

  it('reaches seven units ahead in a straight line and not through a wall, and otherwise stays in the hand', () => {
    const near = reaching(ARM.reach - 0.1);
    expect(armTargetOf(near.level, near.state, 0)).toBe(1);
    const far = reaching(ARM.reach + 0.1);
    expect(armTargetOf(far.level, far.state, 0)).toBeNull();
    expect(far.run([USING, STILL], 1)).toContainEqual({ type: 'itemWaits', player: 0, item: 'polbo' });
    expect(far.state.players[0].item).toBe('polbo');
    const behind = reaching(6);
    behind.state.players[0].facingX = -1;
    expect(armTargetOf(behind.level, behind.state, 0)).toBeNull();
    const walled = reaching(6);
    walled.level.exits.push({ ...walled.level.exits[0], cell: walled.level.exits[0].path[0] });
    walled.level.passages[walled.level.exits[0].path[4]] &= ~(1 << EAST);
    expect(armTargetOf(walled.level, walled.state, 0)).toBeNull();
  });
});

describe('a chestnut or a loaf at a rival', () => {
  function armed(carries: 'chestnut' | 'loaf' = 'chestnut', players = 2): TrickArena {
    const arena = street(players);
    Object.assign(arena.state.players[0], { armed: true, carries });
    arena.state.chaser.x = -900;
    return arena;
  }

  it.each(['chestnut', 'loaf'] as const)('flies six tenths and leaves a second at six tenths on whoever is in the ring: %s', (carries) => {
    const { state, run } = armed(carries);
    expect(run([ACTING, STILL], 1)).toEqual([
      { type: 'thrown', player: 0, trick: carries },
      { type: 'trickWarns', player: 1, trick: carries, by: 0 },
    ]);
    expect(state.players[0]).toMatchObject({ armed: false, carries: null });
    expect(run([STILL, STILL], 35)).toEqual([]);
    expect(run([STILL, STILL], 1)).toEqual([{ type: 'trick', player: 1, trick: carries, by: 0 }]);
    expect(state.players[1].effects.scalded).toBe(60);
  });

  it('falls where the rival would be if they went on, and is dodged by stopping', () => {
    const running = armed();
    running.run([STILL, EASTWARDS], 20);
    running.run([ACTING, EASTWARDS], 1);
    expect(ofTrick(running.run([STILL, EASTWARDS], 36), 'trick')).toHaveLength(1);
    const stopping = armed();
    stopping.run([STILL, EASTWARDS], 20);
    stopping.run([ACTING, EASTWARDS], 1);
    const events = stopping.run([STILL, STILL], 36);
    expect(ofTrick(events, 'trickMisses')).toEqual([{ type: 'trickMisses', player: 1, trick: 'chestnut', by: 0, why: 'short' }]);
  });

  it('hits whoever walks into the ring, and never the one who threw it', () => {
    const { state, run, placeAt } = armed('chestnut', 3);
    run([ACTING, STILL, STILL], 1);
    const [{ x }] = state.tricks!.threats;
    placeAt(1, 6);
    state.players[2].x = x + RING.radius - 0.05;
    state.players[0].x = x;
    const events = run([STILL, STILL, STILL], 36);
    expect(ofTrick(events, 'trick')).toEqual([{ type: 'trick', player: 2, trick: 'chestnut', by: 0 }]);
  });

  it('goes first to the chaser when it is within reach', () => {
    const { state, run } = armed();
    Object.assign(state.chaser, { x: state.players[0].x - 2, z: 0, mode: 'sitting', modeTicks: 100 });
    run([ACTING, STILL], 1);
    expect(state.chaser.mode).toBe('defeated');
    expect(state.tricks!.threats).toEqual([]);
  });

  it('is only for the chaser when there are no items in the race', () => {
    const arena = trickArena(2, { slaps: true, items: false });
    arena.placeAt(1, 5);
    Object.assign(arena.state.players[0], { armed: true, carries: 'chestnut' });
    expect(throwTargetOf(arena.level, arena.state, 0)).toBeNull();
    arena.run([ACTING, STILL], 1);
    expect(arena.state.players[0].armed).toBe(true);
  });
});
