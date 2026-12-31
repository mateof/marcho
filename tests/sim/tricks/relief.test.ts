import { describe, expect, it } from 'vitest';
import { WEST } from '../../../src/sim/maze/grid';
import { centreX, centreZ } from '../../../src/sim/space';
import { canBeHit } from '../../../src/sim/tricks/blows';
import { armTargetOf } from '../../../src/sim/tricks/arms';
import { grant } from '../../../src/sim/tricks/effects';
import { canDropPeel } from '../../../src/sim/tricks/peels';
import { isInTheFire } from '../../../src/sim/tricks/peppers';
import { slapTargetOf } from '../../../src/sim/tricks/slaps';
import { SHELL } from '../../../src/sim/tricks/tables';
import { MAZE, RELIEF, STREAM } from '../../../src/sim/tuning';
import type { PlayerInput, StreamKind } from '../../../src/sim/types';
import { EASTWARDS, STILL } from '../../support/arena';
import { trickArena, type TrickArena } from '../../support/trickArena';

const USING: PlayerInput = { ...STILL, item: true };
const EDGE = 5;
const HALF = MAZE.cell / 2;

function withDrop(): TrickArena {
  const arena = trickArena(2);
  const { level, state } = arena;
  const { path } = level.exits[0];
  const [from, to] = [path[EDGE], path[EDGE + 1]];
  state.tricks!.baskets = [];
  level.drops.push({ from, to });
  level.passages[to] &= ~(1 << WEST);
  for (const cell of path.slice(0, EDGE + 1)) level.heights[cell] = RELIEF.dropLevels;
  for (const player of state.players) Object.assign(player, { facingX: 1, facingZ: 0 });
  return arena;
}

function withStream(kind: StreamKind): TrickArena {
  const arena = trickArena(2);
  arena.state.tricks!.baskets = [];
  arena.level.streams.push({ cell: arena.level.exits[0].path[EDGE], axis: 'x', kind });
  return arena;
}

function acrossTheEdge(arena: TrickArena, isFirstAbove: boolean): void {
  arena.placeAt(isFirstAbove ? 0 : 1, EDGE, HALF - 0.4);
  arena.placeAt(isFirstAbove ? 1 : 0, EDGE + 1, 0.4 - HALF);
  if (!isFirstAbove) arena.state.players[0].facingX = -1;
}

describe('between the top and the foot of a drop', () => {
  it.each([true, false])('nobody slaps, burns or grabs anybody, from the top: %s', (isFirstAbove) => {
    const arena = withDrop();
    const { level, state } = arena;
    acrossTheEdge(arena, isFirstAbove);
    expect(canBeHit(level, state, state.tricks!, 1, 'slap')).toBe(true);
    expect(slapTargetOf(level, state, 0)).toBeNull();
    expect(isInTheFire(level, state.players[0], state.players[1])).toBe(false);
    expect(armTargetOf(level, state, 0)).toBeNull();
  });

  it('the octopus lets go of whoever jumps down during the warning', () => {
    const { state, placeAt, run } = withDrop();
    placeAt(0, EDGE - 1);
    placeAt(1, EDGE, HALF - 0.3);
    state.players[0].item = 'polbo';
    expect(run([USING, STILL], 1)).toContainEqual({ type: 'trickWarns', player: 1, trick: 'polbo', by: 0 });
    const events = run([STILL, EASTWARDS], 40);
    expect(events).toContainEqual(expect.objectContaining({ type: 'fall', player: 1 }));
    expect(events).toContainEqual({ type: 'trickMisses', player: 1, trick: 'polbo', by: 0, why: 'short' });
    expect(state.players[1].effects.gripped).toBe(0);
  });

  it('a scallop falls, warns whoever is at the foot, and does not climb back', () => {
    const { level, state, placeAt, run } = withDrop();
    placeAt(0, EDGE - 1);
    placeAt(1, EDGE + 1, 1);
    state.players[1].shieldTicks = 1000;
    state.players[0].item = 'vieira';
    run([USING, STILL], 1);
    expect(run([STILL, STILL], SHELL.spinTicks + 5).filter(({ type }) => type === 'trickWarns')).toHaveLength(1);
    const [shell] = state.tricks!.bodies;
    for (let tick = 0; tick < 60 && shell.x < state.players[1].x; tick++) run([STILL, STILL], 1);
    shell.vx = -SHELL.speed;
    run([STILL, STILL], 40);
    expect(shell.vx).toBeGreaterThan(0);
    expect(shell.x).toBeGreaterThan(centreX(level.size, level.exits[0].path[EDGE + 1]) - HALF);
  });

  it('a scallop stays in the hand of whoever jumps down with it, and leaves from below', () => {
    const { level, state, placeAt, run } = withDrop();
    placeAt(0, EDGE, HALF - 0.3);
    placeAt(1, 2);
    state.players[0].item = 'vieira';
    run([{ ...EASTWARDS, item: true }, STILL], 1);
    run([EASTWARDS, STILL], SHELL.spinTicks + 5);
    expect(state.tricks!.bodies).toHaveLength(1);
    expect(state.tricks!.bodies[0].x).toBeGreaterThan(centreX(level.size, level.exits[0].path[EDGE + 1]) - HALF);
  });
});

describe('what stays on the floor', () => {
  it('leaves no puddle at the edge, at the foot or in the air of a drop', () => {
    const { level, state, placeAt, run } = withDrop();
    const { path } = level.exits[0];
    placeAt(0, 2);
    placeAt(1, EDGE - 1, 1);
    grant(state.players[1], 'drizzled');
    state.tricks!.cloud = { by: 0, holder: 1, from: null, staysUntil: 0, ticksLeft: 300 };
    run([STILL, EASTWARDS], 130);
    const cells = state.tricks!.puddles.map(({ x }) => path.findIndex((cell) => Math.abs(x - centreX(level.size, cell)) <= HALF));
    expect(state.players[1].x).toBeGreaterThan(centreX(level.size, path[EDGE + 2]));
    expect(cells).toContain(EDGE - 1);
    expect(cells).toContain(EDGE + 2);
    expect(cells).not.toContain(EDGE);
    expect(cells).not.toContain(EDGE + 1);
  });

  it.each(['ford', 'leap', 'bridge'] as const)('leaves no puddle in the water of a %s', (kind) => {
    const { state, placeAt, run } = withStream(kind);
    placeAt(0, 2);
    placeAt(1, EDGE, 1.2);
    grant(state.players[1], 'drizzled');
    state.tricks!.cloud = { by: 0, holder: 1, from: null, staysUntil: 0, ticksLeft: 300 };
    run([STILL, STILL], 5);
    expect(state.tricks!.puddles).toEqual([]);
  });

  it.each([EDGE - 2, EDGE - 1, EDGE, EDGE + 1, EDGE + 2, EDGE + 3])('lets a peel be dropped on step %i only if it is more than two from the edge', (step) => {
    const { level, state, placeAt } = withDrop();
    placeAt(0, step);
    expect(canDropPeel(level, state, 0)).toBe(false);
    placeAt(0, EDGE - 3);
    expect(canDropPeel(level, state, 0)).toBe(true);
  });
});

describe('over a stream that has to be jumped', () => {
  it('nothing touches whoever is in the air above the water, who would fall in it', () => {
    const { level, state } = withStream('leap');
    const [, jumper] = state.players;
    const { cell } = level.streams[0];
    jumper.airTicks = 10;
    Object.assign(jumper, { x: centreX(level.size, cell) + STREAM.reach - 0.05, z: centreZ(level.size, cell) });
    expect(canBeHit(level, state, state.tricks!, 1, 'chestnut')).toBe(false);
    jumper.x += 0.1;
    expect(canBeHit(level, state, state.tricks!, 1, 'chestnut')).toBe(true);
    level.streams[0].kind = 'ford';
    jumper.x -= 0.1;
    expect(canBeHit(level, state, state.tricks!, 1, 'chestnut')).toBe(true);
  });
});
