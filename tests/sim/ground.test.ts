import { describe, expect, it } from 'vitest';
import { botInput, createBot } from '../../src/sim/ai/bots';
import { createMind } from '../../src/sim/ai/mind';
import { planPath } from '../../src/sim/ai/plan';
import { fingerprint } from '../../src/sim/fingerprint';
import { isClearOfHazards } from '../../src/sim/gulls';
import { IDLE_INPUT, standingsOf } from '../../src/sim/match';
import { EAST, link, SOUTH } from '../../src/sim/maze/grid';
import { cellAt, centreX } from '../../src/sim/space';
import { CHASER, GULLS, MAZE, PLAYER, RELIEF, STREAM } from '../../src/sim/tuning';
import type { Level, PlayerInput, SimEvent, StreamKind } from '../../src/sim/types';
import { type Arena, arenaWith, corridorWithDrop, EASTWARDS, EDGE, STILL, WESTWARDS } from '../support/arena';

const NIMBLEST_WINDOW = 12;
const REACTION_TICKS = 21;

function corridorWithStream(kind: StreamKind): Arena & { middle: number } {
  const arena = arenaWith(null);
  const cell = arena.level.exits[0].path[EDGE];
  arena.level.streams.push({ cell, axis: 'x', kind });
  return { ...arena, middle: centreX(arena.level.size, cell) };
}

function runAndJumpAt({ player, run, middle }: ReturnType<typeof corridorWithStream>, before: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let tick = 0; tick < 240 && player.x < middle + STREAM.reach; tick++) {
    const isNear = player.x >= middle - before;
    events.push(...run({ ...EASTWARDS, jump: isNear }, 1));
    if (events.some(({ type }) => type === 'splash')) break;
  }
  return events;
}

function rivalWhoKnowsTheWay({ level, state }: Arena, seat = 0): () => PlayerInput {
  const mind = createBot(level, 'normal', seat);
  mind.passages = [...level.passages];
  mind.sureOfTheWay = true;
  mind.hesitatesUntil = 0;
  return () => botInput(level, state, 0, mind);
}

function typesOf(events: readonly SimEvent[]): string[] {
  return events.map(({ type }) => type);
}

describe('a drop', () => {
  it('only asks to run over its edge, carries the body to the foot and costs neither a stun nor the pace', () => {
    const { level, player, run, high, low } = corridorWithDrop();
    player.x = centreX(level.size, high);
    const events: SimEvent[] = [];
    for (let tick = 0; tick < 60 && !player.fall; tick++) events.push(...run(EASTWARDS, 1));
    expect(events).toContainEqual({ type: 'fall', player: 0, drop: 0 });
    run(STILL, RELIEF.fallTicks);
    expect(player).toMatchObject({ fall: null, mode: 'running', shieldTicks: 0 });
    expect(cellAt(level.size, player.x, player.z)).toBe(low);
    expect(player.vx).toBeGreaterThan(PLAYER.speed * 0.8);
  });

  it('leaves whoever falls out of the reach of everything until they touch the ground', () => {
    const { level, state, player, run, high, low } = corridorWithDrop();
    level.territory = { den: high, cells: [high, low] };
    player.x = centreX(level.size, high);
    for (let tick = 0; tick < 60 && !player.fall; tick++) run(EASTWARDS, 1);
    const besideTheChaser = (): string[] => {
      Object.assign(state.chaser, { x: player.x, z: player.z, mode: 'chasing', target: 0 });
      return typesOf(run(STILL, 1));
    };
    for (let tick = 1; tick < RELIEF.fallTicks; tick++) expect(besideTheChaser()).not.toContain('reel');
    expect(besideTheChaser()).toContain('reel');
  });

  it('keeps in the hand what somebody would throw from the edge or on the way down', () => {
    const { level, state, player, run, high } = corridorWithDrop();
    const edge = centreX(level.size, high) + MAZE.cell / 2;
    player.x = centreX(level.size, high) - MAZE.cell;
    player.armed = true;
    Object.assign(state.chaser, { x: edge, z: 1 });
    while (player.x + PLAYER.speed < edge) run(EASTWARDS, 1);
    expect(typesOf(run({ ...EASTWARDS, act: true }, 1))).toEqual(['fall']);
    for (let tick = 0; tick < RELIEF.fallTicks; tick++) expect(run({ ...STILL, act: tick % 2 === 1 }, 1)).toEqual([]);
    expect(player).toMatchObject({ fall: null, armed: true });
    run(STILL, 1);
    expect(typesOf(run({ ...STILL, act: true }, 1))).toContain('chaserDefeated');
  });

  it('is not climbed, not even jumping', () => {
    const { level, player, run, low } = corridorWithDrop();
    player.x = centreX(level.size, low);
    for (let tick = 0; tick < 240; tick++) run({ ...WESTWARDS, jump: tick % 2 === 0 }, 1);
    expect(cellAt(level.size, player.x, player.z)).toBe(low);
  });

  it('swallows a jump over its edge instead of letting it fly further', () => {
    const { level, player, run, high, low } = corridorWithDrop();
    player.x = centreX(level.size, high) + 0.6;
    run({ ...EASTWARDS, jump: true }, 1);
    run(EASTWARDS, 40);
    expect(player.airTicks).toBe(0);
    expect(player.x).toBeGreaterThan(centreX(level.size, low) - 0.1);
  });

  it('is a way for the rivals who know it, and never a way up', () => {
    const { level, high, low } = corridorWithDrop();
    const mind = createMind(level, 'normal', 1);
    mind.passages = [...level.passages];
    mind.cell = high;
    expect(planPath(mind, null, true).slice(0, 2)).toEqual([high, low]);
    const exit = { ...level.exits[0], cell: high };
    const below = createMind({ ...level, exits: [exit] }, 'normal', 1);
    below.passages = level.passages.reduce<number[]>((all, open, cell) => [...all, cell === low ? -1 : open], []);
    below.drops = [...level.drops];
    below.cell = low;
    expect(planPath(below, null, true)).not.toEqual([low, high]);
  });

  it('counts for the ranking of who is above and not for who is below', () => {
    const { level, state, player, high, low } = corridorWithDrop();
    const cellsLeft = (cell: number, exit: number): number => {
      player.x = centreX(level.size, cell);
      return standingsOf({ ...level, exits: [{ ...level.exits[0], cell: exit }] }, state)[0].cellsLeft;
    };
    expect(cellsLeft(high, low)).toBe(1);
    expect(cellsLeft(low, high)).toBe(-1);
  });
});

describe('a stream to leap', () => {
  it('sends whoever walks into it back to the bank they came from, with no shield to walk through next time', () => {
    const arena = corridorWithStream('leap');
    const { level, player, run, middle } = arena;
    player.x = middle - 2.4;
    const events: SimEvent[] = [];
    for (let tick = 0; tick < 60 && !player.fall; tick++) events.push(...run(EASTWARDS, 1));
    expect(events).toContainEqual({ type: 'splash', player: 0, stream: 0 });
    run(EASTWARDS, STREAM.outTicks);
    expect(player).toMatchObject({ fall: null, mode: 'running', shieldTicks: 0 });
    expect(player.x).toBeCloseTo(middle - STREAM.reach - PLAYER.radius);
    expect(level.streams).toHaveLength(1);
  });

  it('wets even somebody whom nothing hurts, because it is ground and not a blow', () => {
    const { player, run, middle } = corridorWithStream('leap');
    player.x = middle - 2;
    player.shieldTicks = 500;
    expect(typesOf(run(EASTWARDS, 40))).toContain('splash');
  });

  it('returns to the first bank whoever jumps too soon and lands past the middle', () => {
    const arena = corridorWithStream('leap');
    arena.player.x = arena.middle - 6;
    expect(typesOf(runAndJumpAt(arena, 2.6))).toContain('splash');
    arena.run(STILL, STREAM.outTicks);
    expect(arena.player.x).toBeLessThan(arena.middle);
  });

  it('returns to the last dry bank whoever leapt it, stopped beside it and turned back into the water', () => {
    const { level, player, run, middle } = corridorWithStream('leap');
    player.x = middle - STREAM.reach - PLAYER.radius;
    run({ ...EASTWARDS, jump: true }, 1);
    while (player.x < middle + STREAM.reach) run(EASTWARDS, 1);
    run(STILL, PLAYER.jumpTicks);
    expect(cellAt(level.size, player.x, player.z)).toBe(level.streams[0].cell);
    for (let tick = 0; tick < 60 && !player.fall; tick++) run(WESTWARDS, 1);
    run(STILL, STREAM.outTicks);
    expect(player.x).toBeCloseTo(middle + STREAM.reach + PLAYER.radius);
  });

  it('forgets the bank once left behind, so whoever comes back and jumps too soon returns to the side they came from', () => {
    const { level, player, run, middle } = corridorWithStream('leap');
    player.x = middle - STREAM.reach - PLAYER.radius;
    run(STILL, 1);
    player.x = middle + 6;
    for (let tick = 0; tick < 240 && !player.fall; tick++) run({ ...WESTWARDS, jump: player.x <= middle + 2.6 }, 1);
    expect(player.x).toBeLessThan(middle);
    run(STILL, STREAM.outTicks);
    expect(player.x).toBeCloseTo(middle + STREAM.reach + PLAYER.radius);
    expect(cellAt(level.size, player.x, player.z)).toBe(level.streams[0].cell);
  });

  it('leaves a fifth of a second to jump at full speed and room to react in a third of a second from the corner', () => {
    const step = PLAYER.speed;
    const starts = Array.from({ length: 60 }, (_, index) => index * step);
    const safe = starts.filter((before) => {
      const arena = corridorWithStream('leap');
      arena.player.x = arena.middle - 6;
      return !typesOf(runAndJumpAt(arena, before)).includes('splash');
    });
    expect(safe.length).toBeGreaterThanOrEqual(NIMBLEST_WINDOW);
    expect(safe.length).toBeLessThan(starts.length / 2);
    const fromTheCorner = 1.5 * 3.2;
    expect((fromTheCorner - safe[0]) / step).toBeGreaterThan(REACTION_TICKS);
  });

  it('can be leapt from a standstill on its bank', () => {
    const arena = corridorWithStream('leap');
    arena.player.x = arena.middle - STREAM.reach - PLAYER.radius;
    expect(typesOf(arena.run({ ...EASTWARDS, jump: true }, 40))).not.toContain('splash');
    expect(arena.player.x).toBeGreaterThan(arena.middle + STREAM.reach);
  });
});

it('a ford only slows and a bridge does nothing', () => {
  const ticksAcross = (kind: StreamKind | null): number => {
    const arena = corridorWithStream(kind ?? 'bridge');
    if (kind === null) arena.level.streams.length = 0;
    arena.player.x = arena.middle - 2;
    let ticks = 0;
    for (; arena.player.x < arena.middle + 2; ticks++) expect(typesOf(arena.run(EASTWARDS, 1))).not.toContain('splash');
    return ticks;
  };
  expect(ticksAcross('bridge')).toBe(ticksAcross(null));
  expect(ticksAcross('ford')).toBeGreaterThan(ticksAcross('bridge') + 5);
});

it('a ford does not slow whoever flies over it', () => {
  const ticksFlying = (kind: StreamKind): number => {
    const { player, run, middle } = corridorWithStream(kind);
    player.x = middle - 4;
    let ticks = 0;
    for (; player.x < middle + 1.6; ticks++) run({ ...EASTWARDS, jump: player.x >= middle - 1.4 }, 1);
    return ticks;
  };
  expect(ticksFlying('ford')).toBe(ticksFlying('bridge'));
});

it('a slope changes the pace neither upwards nor downwards', () => {
  const placesAlong = (levelsPerCell: number): number[] => {
    const { level, player, run } = arenaWith(null);
    const { path } = level.exits[0];
    path.forEach((cell, step) => (level.heights[cell] = step * levelsPerCell));
    player.x = centreX(level.size, path[2]);
    return Array.from({ length: 120 }, () => {
      run(EASTWARDS, 1);
      return player.x;
    });
  };
  const onTheFlat = placesAlong(0);
  expect(placesAlong(1)).toEqual(onTheFlat);
  expect(placesAlong(-1)).toEqual(onTheFlat);
});

describe('the chaser beside a drop', () => {
  it('goes round by the street instead of jumping after its prey', () => {
    const { level, state, player, run, high, low } = corridorWithDrop();
    const { size } = level;
    link(level, high, SOUTH);
    link(level, high + size, EAST);
    link(level, low, SOUTH);
    [high, high + size, low, low + size].forEach((cell) => (level.passages[cell] |= level.open[cell]));
    level.territory = { den: high, cells: [high, high + size, low + size, low] };
    player.x = centreX(size, low);
    Object.assign(state.chaser, { x: centreX(size, high), z: player.z, mode: 'chasing', target: 0, goal: low });
    const visited = [high];
    for (let tick = 0; tick < CHASER.giveUpTicks && visited.length < 3; tick++) {
      run(STILL, 1);
      const cell = cellAt(size, state.chaser.x, state.chaser.z);
      if (cell !== visited[visited.length - 1]) visited.push(cell);
    }
    expect(visited).toEqual([high, high + size, low + size]);
  });

  it('does not even wake for somebody at its foot whom it could only reach by falling', () => {
    const { level, state, player, run, high, low } = corridorWithDrop();
    level.territory = { den: high, cells: [high, low] };
    Object.assign(state.chaser, { x: centreX(level.size, high), z: 0 });
    player.x = centreX(level.size, low);
    run(STILL, 60);
    expect(state.chaser.mode).toBe('asleep');
  });
});

describe('a rival', () => {
  it('stays still while it falls', () => {
    const arena = corridorWithDrop();
    const { level, player, run, high } = arena;
    player.x = centreX(level.size, high);
    const next = rivalWhoKnowsTheWay(arena);
    for (let tick = 0; tick < 60 && !player.fall; tick++) run(next(), 1);
    for (let tick = 0; tick < RELIEF.fallTicks; tick++) {
      expect(next()).toEqual(IDLE_INPUT);
      run(IDLE_INPUT, 1);
    }
    expect(next()).not.toEqual(IDLE_INPUT);
  });

  it('finishes cleaning itself on the bank before it leaps, however soon it misjudges the jump', () => {
    for (let seat = 0; seat < 12; seat++) {
      const arena = corridorWithStream('leap');
      const { player, run, middle } = arena;
      player.x = middle - 3;
      player.stainTicks = GULLS.stainTicks;
      const next = rivalWhoKnowsTheWay(arena, seat);
      while (player.stainTicks > 0) expect(typesOf(run(next(), 1)), `seat ${seat}`).not.toContain('jump');
      expect(player.x).toBeLessThan(middle - STREAM.reach);
      const events: SimEvent[] = [];
      for (let tick = 0; tick < 240 && player.x < middle + STREAM.reach; tick++) events.push(...run(next(), 1));
      expect(player.x, `seat ${seat}`).toBeGreaterThanOrEqual(middle + STREAM.reach);
      expect(typesOf(events)).toContain('jump');
    }
  });
});

describe('the gulls', () => {
  it('leave alone whoever is two cells or less from a drop or from a stream to leap', () => {
    for (const { level, state } of [corridorWithDrop(), corridorWithStream('leap')]) {
      const { path } = level.exits[0];
      const isClear = (step: number): boolean => isClearOfHazards(level, state, centreX(level.size, path[step]), 0);
      expect(isClear(EDGE)).toBe(false);
      expect(isClear(EDGE - GULLS.clearCells)).toBe(false);
      expect(isClear(EDGE - GULLS.clearCells - 1)).toBe(true);
    }
  });
});

it('the fingerprint tells the relief apart and forgets it where there is none, so Porto Marchar keeps its own', () => {
  const { level, state } = arenaWith(null);
  const { heights, drops, streams, ...flat } = level;
  expect(fingerprint(flat as Level)).toBe(fingerprint(level));
  expect(fingerprint({ ...level, heights: heights.map((_, cell) => (cell === 0 ? 1 : 0)) })).not.toBe(fingerprint(level));
  expect(fingerprint({ ...level, drops: [...drops, { from: 0, to: 1 }] })).not.toBe(fingerprint(level));
  expect(fingerprint({ ...level, streams: [...streams, { cell: 0, axis: 'x', kind: 'ford' }] })).not.toBe(fingerprint(level));
  const before = fingerprint(state);
  state.players[0].fall = { into: 'drop', ticksLeft: 1, toX: 0, toZ: 0 };
  expect(fingerprint(state)).not.toBe(before);
});
