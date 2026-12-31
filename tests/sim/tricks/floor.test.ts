import { describe, expect, it } from 'vitest';
import { canDropPeel } from '../../../src/sim/tricks/peels';
import { CLOUD, PEEL } from '../../../src/sim/tricks/tables';
import type { PlayerInput, SimEvent } from '../../../src/sim/types';
import { EASTWARDS, STILL } from '../../support/arena';
import { bodyAt, trickArena, type TrickArena } from '../../support/trickArena';

const USING: PlayerInput = { ...STILL, item: true };
const RUNNING_JUMP: PlayerInput = { ...EASTWARDS, jump: true };

function street(players: number): TrickArena {
  const arena = trickArena(players);
  arena.state.tricks!.baskets = [];
  for (const player of arena.state.players) Object.assign(player, { facingX: 1, facingZ: 0 });
  return arena;
}

const ofTrick = (events: readonly SimEvent[], type: SimEvent['type']): SimEvent[] => events.filter((event) => event.type === type);

function drop({ state, run }: TrickArena, player = 0): void {
  state.players[player].item = 'platano';
  const press = state.players.map((_, index) => (index === player ? USING : STILL));
  run(press, 1);
  run(state.players.map(() => STILL), 1);
}

describe('a banana skin', () => {
  it('is left behind the heels of who drops it, who does not slip on it there', () => {
    const arena = street(1);
    drop(arena);
    const [peel] = arena.state.tricks!.bodies;
    expect(arena.state.players[0].x - peel.x).toBeCloseTo(PEEL.behind);
    expect(ofTrick(arena.run([STILL], 60), 'trick')).toEqual([]);
    expect(arena.state.tricks!.bodies).toHaveLength(1);
  });

  it('does not go through the wall behind', () => {
    const arena = street(1);
    arena.placeAt(0, 5);
    Object.assign(arena.state.players[0], { z: 0.94, facingX: 0, facingZ: -1 });
    drop(arena);
    const [{ z }] = arena.state.tricks!.bodies;
    expect(z).toBeGreaterThan(0.9);
    expect(z).toBeLessThanOrEqual(1.3);
  });

  it('makes whoever treads on it slip about two units without control, and is used up', () => {
    const { state, run, placeAt } = street(1);
    placeAt(0, 3);
    state.tricks!.bodies = [bodyAt(state.players[0].x + 4, 0)];
    let events: SimEvent[] = [];
    while (state.players[0].effects.slipping === 0) events = run([EASTWARDS], 1);
    expect(ofTrick(events, 'trick')).toEqual([{ type: 'trick', player: 0, trick: 'platano', by: 1 }]);
    run([STILL], 1);
    expect(state.tricks!.bodies).toEqual([]);
    const { x } = state.players[0];
    run([{ ...STILL, x: -EASTWARDS.x }], 40);
    expect(state.players[0].x - x).toBeGreaterThan(1);
    expect(state.players[0].x - x).toBeLessThan(3);
    run([STILL], 60);
    expect(state.players[0].mode).toBe('running');
  });

  it('catches also the one who dropped it, once they have walked away and come back', () => {
    const arena = street(1);
    drop(arena);
    arena.run([EASTWARDS], 40);
    const events = arena.run([{ ...STILL, x: -EASTWARDS.x }], 80);
    expect(ofTrick(events, 'trick')).toEqual([{ type: 'trick', player: 0, trick: 'platano', by: 0 }]);
  });

  it('is jumped over and stays for the next one', () => {
    const { state, run, placeAt } = street(1);
    placeAt(0, 3);
    state.tricks!.bodies = [{ ...bodyAt(state.players[0].x + 3.4, 0), ticksLeft: 600 }];
    run([EASTWARDS], 18);
    const events = run([RUNNING_JUMP], 40);
    expect(ofTrick(events, 'trickMisses')).toEqual([{ type: 'trickMisses', player: 0, trick: 'platano', by: 1, why: 'jumped' }]);
    expect(ofTrick(events, 'trick')).toEqual([]);
    expect(state.tricks!.bodies).toHaveLength(1);
  });

  it('lasts twenty seconds', () => {
    const arena = street(1);
    drop(arena);
    arena.run([EASTWARDS], 40);
    arena.run([STILL], PEEL.ticks - 42);
    expect(arena.state.tricks!.bodies).toHaveLength(1);
    arena.run([STILL], 2);
    expect(arena.state.tricks!.bodies).toEqual([]);
  });

  it('is two at a time for each player and six for everybody: the oldest goes', () => {
    const arena = street(4);
    arena.state.players.forEach((_, index) => arena.placeAt(index, 3 + index));
    for (const seat of [0, 0, 0]) drop(arena, seat);
    expect(arena.state.tricks!.bodies.map(({ id }) => id)).toEqual([1, 2]);
    for (const seat of [1, 1, 2, 2, 3]) drop(arena, seat);
    expect(arena.state.tricks!.bodies.map(({ id }) => id)).toEqual([2, 3, 4, 5, 6, 7]);
  });

  it('cannot be left near an exit, beside a hazard, a drop or a stream, and stays in the hand', () => {
    const arena = street(1);
    const { level, state, run, placeAt } = arena;
    const { path } = level.exits[0];
    placeAt(0, path.length - 2);
    expect(canDropPeel(level, state, 0)).toBe(false);
    state.players[0].item = 'platano';
    expect(run([USING], 1)).toEqual([{ type: 'itemWaits', player: 0, item: 'platano' }]);
    expect(state.players[0].item).toBe('platano');
    placeAt(0, 5);
    expect(canDropPeel(level, state, 0)).toBe(true);
    level.streams.push({ cell: path[5], axis: 'x', kind: 'leap' });
    expect(canDropPeel(level, state, 0)).toBe(false);
    level.streams = [];
    level.drops.push({ from: path[5], to: path[6] });
    expect(canDropPeel(level, state, 0)).toBe(false);
    const beside = trickArena(1, undefined, 'spikes');
    beside.placeAt(0, 5, -1.2);
    expect(canDropPeel(beside.level, beside.state, 0)).toBe(false);
  });
});

describe('the drizzle', () => {
  function rained(players: number): TrickArena & { still: PlayerInput[]; events: SimEvent[] } {
    const arena = street(players);
    arena.state.players.forEach((player, index) => {
      arena.placeAt(index, 4 + index * 2);
      player.item = index === 0 ? 'orballo' : null;
    });
    const still = arena.state.players.map(() => STILL);
    const events = arena.run([USING, ...still.slice(1)], 1);
    return { ...arena, still, events };
  }

  it('warns the nearest rival eight tenths before, and rains on them for five seconds', () => {
    const { state, run, still, events } = rained(3);
    expect(events).toContainEqual({ type: 'trickWarns', player: 1, trick: 'orballo', by: 0 });
    expect(ofTrick(run(still, 47), 'trick')).toEqual([]);
    expect(ofTrick(run(still, 1), 'trick')).toEqual([{ type: 'trick', player: 1, trick: 'orballo', by: 0 }]);
    expect(state.tricks!.cloud).toMatchObject({ holder: 1, from: null });
    run(still, 299);
    expect(state.players[1].effects.drizzled).toBe(1);
    run(still, 2);
    expect(state.players[1].effects.drizzled).toBe(0);
    expect(state.tricks!.cloud).toBeNull();
  });

  it('makes them start three times slower and run at nine tenths', () => {
    const { state, run } = rained(2);
    run([STILL, STILL], 48);
    const { x } = state.players[1];
    run([STILL, EASTWARDS], 8);
    const wet = state.players[1].x - x;
    run([STILL, EASTWARDS], 40);
    expect(state.players[1].vx).toBeCloseTo((5.6 / 60) * 0.9);
    const dry = street(1);
    const from = dry.state.players[0].x;
    dry.run([EASTWARDS], 8);
    expect(wet).toBeLessThan((dry.state.players[0].x - from) / 2);
  });

  it('jumps onto the head of whoever comes close, does not return within a second, and does not last any longer for that', () => {
    const { state, run, still, placeAt } = rained(3);
    run(still, 48 + 100);
    placeAt(2, 6, CLOUD.passReach - 0.1);
    expect(run(still, 1)).toContainEqual({ type: 'cloudPasses', player: 2, from: 1 });
    expect(state.players.map(({ effects }) => effects.drizzled > 0)).toEqual([false, false, true]);
    expect(ofTrick(run(still, 59), 'cloudPasses')).toEqual([]);
    state.players[1].guardTicks = 0;
    expect(ofTrick(run(still, 3), 'cloudPasses')).toEqual([{ type: 'cloudPasses', player: 1, from: 2 }]);
    run(still, 300 - 100 - 63);
    expect(state.tricks!.cloud).toBeNull();
    expect(state.players.map(({ effects }) => effects.drizzled)).toEqual([0, 0, 0]);
  });

  it('is burst by the umbrella of whoever it goes to', () => {
    const { state, run, still, placeAt } = rained(3);
    run(still, 60);
    state.players[2].effects.umbrella = 400;
    placeAt(2, 6, 1);
    expect(run(still, 1)).toContainEqual({ type: 'umbrellaFlips', player: 2, trick: 'orballo' });
    expect(state.tricks!.cloud).toBeNull();
    expect(state.players.map(({ effects }) => effects.drizzled)).toEqual([0, 0, 0]);
  });

  it('leaves puddles for four seconds that are as slippery for everybody', () => {
    const { state, run, still, placeAt } = rained(2);
    run(still, 49);
    expect(state.tricks!.puddles).toHaveLength(1);
    state.tricks!.cloud = null;
    state.players[1].effects.drizzled = 0;
    placeAt(0, 6);
    run(still, 1);
    expect(state.players.map(({ effects }) => effects.wet > 0)).toEqual([true, true]);
    run(still, CLOUD.puddleTicks - 2);
    expect(state.tricks!.puddles).toHaveLength(1);
    run(still, 3);
    expect(state.tricks!.puddles).toEqual([]);
    expect(state.players.map(({ effects }) => effects.wet)).toEqual([0, 0]);
  });

  it('waits in the hand while there is nobody else inside, and for twelve seconds after something from afar', () => {
    const { state, run } = rained(2);
    state.players[0].item = 'tinta';
    run([STILL, STILL], 1);
    expect(run([USING, STILL], 1)).toContainEqual({ type: 'itemWaits', player: 0, item: 'tinta' });
    run([STILL, STILL], 718);
    state.players[1].mode = 'out';
    expect(run([USING, STILL], 1)).toContainEqual({ type: 'itemWaits', player: 0, item: 'tinta' });
    state.players[1].mode = 'running';
    run([STILL, STILL], 1);
    expect(run([USING, STILL], 1)).toContainEqual({ type: 'itemUsed', player: 0, item: 'tinta' });
  });
});
