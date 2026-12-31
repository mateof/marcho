import { describe, expect, it } from 'vitest';
import { SOUTH, WEST } from '../../../src/sim/maze/grid';
import { cellAt, centreX, centreZ } from '../../../src/sim/space';
import { canBeHit, isNearAnExit } from '../../../src/sim/tricks/blows';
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

function withDrop(edge = EDGE): TrickArena {
  const arena = trickArena(2);
  const { level, state } = arena;
  const { path } = level.exits[0];
  const [from, to] = [path[edge], path[edge + 1]];
  state.tricks!.baskets = [];
  level.drops.push({ from, to });
  level.passages[to] &= ~(1 << WEST);
  for (const cell of path.slice(0, edge + 1)) level.heights[cell] = RELIEF.dropLevels;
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

  describe('with the liqueur, beside the edge of a drop', () => {
    const besideTheEdge = () => {
      const arena = trickArena(1);
      const { level, state } = arena;
      state.tricks!.baskets = [];
      const from = level.exits[0].path[EDGE];
      level.drops.push({ from, to: from + level.size });
      level.passages[from] |= 1 << SOUTH;
      level.heights[from] = RELIEF.dropLevels;
      const [player] = state.players;
      grant(player, 'herbs');
      Object.assign(player, { x: centreX(level.size, from), z: centreZ(level.size, from) + HALF - 0.02, facingX: 1, facingZ: 0, thread: [from] });
      return { ...arena, player };
    };

    it('the sway alone throws nobody down', () => {
      const { run, player } = besideTheEdge();
      expect(run([EASTWARDS], 1)).not.toContainEqual({ type: 'fall', player: 0, drop: 0 });
      expect(player.fall).toBeNull();
    });

    it('whoever runs at it falls like anybody else', () => {
      const { run, player } = besideTheEdge();
      expect(run([{ ...EASTWARDS, x: 0, z: EASTWARDS.x }], 2)).toContainEqual({ type: 'fall', player: 0, drop: 0 });
      expect(player.fall).not.toBeNull();
    });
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
    const edge = 4;
    const { level, state, placeAt, run } = withDrop(edge);
    const { path } = level.exits[0];
    placeAt(0, 2);
    placeAt(1, edge - 1, 1);
    grant(state.players[1], 'drizzled');
    state.tricks!.cloud = { by: 0, holder: 1, from: null, staysUntil: 0, ticksLeft: 300 };
    run([STILL, EASTWARDS], 130);
    const cells = state.tricks!.puddles.map(({ x }) => path.findIndex((cell) => Math.abs(x - centreX(level.size, cell)) <= HALF));
    expect(state.players[1].x).toBeGreaterThan(centreX(level.size, path[edge + 2]));
    expect(cells).toContain(edge - 1);
    expect(cells).toContain(edge + 2);
    expect(cells).not.toContain(edge);
    expect(cells).not.toContain(edge + 1);
  });

  it('leaves no puddle on the last cells before an exit', () => {
    const { level, state, placeAt, run } = trickArena(2);
    state.tricks!.baskets = [];
    placeAt(0, 1);
    placeAt(1, 5);
    grant(state.players[1], 'drizzled');
    state.tricks!.cloud = { by: 0, holder: 1, from: null, staysUntil: 0, ticksLeft: 300 };
    run([STILL, EASTWARDS], 170);
    const { puddles } = state.tricks!;
    expect(state.players[1].x).toBeGreaterThan(centreX(level.size, level.exits[0].path[8]));
    expect(puddles.length).toBeGreaterThan(0);
    expect(puddles.filter(({ x, z }) => isNearAnExit(level, cellAt(level.size, x, z)))).toEqual([]);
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

describe('the whole jump over a stream', () => {
  const runTo = (from: number, takeOff: number, heading: 1 | -1 = 1): { isSafe: boolean[]; landedAt: number } => {
    const { level, state, run, placeAt } = withStream('leap');
    const [, jumper] = state.players;
    const middle = centreX(level.size, level.streams[0].cell);
    placeAt(0, 1);
    jumper.x = middle + from;
    const isSafe: boolean[] = [];
    let hasJumped = false;
    for (let tick = 0; tick < 120; tick++) {
      const jump: boolean = !hasJumped && (jumper.x - middle - takeOff) * heading >= 0;
      hasJumped ||= jump;
      run([STILL, { ...STILL, x: EASTWARDS.x * heading, jump }], 1);
      if (jumper.airTicks > 0) isSafe.push(!canBeHit(level, state, state.tricks!, 1, 'chestnut'));
      else if (hasJumped) break;
    }
    return { isSafe, landedAt: jumper.x - middle };
  };

  it.each([-1.2, -1.5, -2])('is safe from the take-off at %d to the landing', (takeOff) => {
    const { isSafe, landedAt } = runTo(-4, takeOff);
    expect(landedAt).toBeGreaterThan(STREAM.reach);
    expect(isSafe).toHaveLength(35);
    expect(new Set(isSafe)).toEqual(new Set([true]));
  });

  it('is safe also from a standing start on the bank', () => {
    expect(new Set(runTo(-1.2, -1.2).isSafe)).toEqual(new Set([true]));
  });

  it('does not land in the water for a chestnut at the last step before it', () => {
    const { level, state, run, placeAt } = withStream('leap');
    const [, jumper] = state.players;
    const middle = centreX(level.size, level.streams[0].cell);
    placeAt(0, 1);
    jumper.x = middle - 4;
    const seen: string[] = [];
    let isThrown = false;
    for (let tick = 0; tick < 90; tick++) {
      if (!isThrown && jumper.airTicks > 0 && jumper.x > middle - STREAM.reach - 0.2) {
        isThrown = true;
        state.tricks!.threats.push({ trick: 'chestnut', by: 0, victim: 1, x: jumper.x + 0.09, z: jumper.z, ticksLeft: 1, isDodged: false });
      }
      seen.push(...run([STILL, { ...EASTWARDS, jump: jumper.x > middle - 2.2 && jumper.x < middle - 2 }], 1).map(({ type }) => type));
    }
    expect(isThrown).toBe(true);
    expect(seen).not.toContain('splash');
  });

  it.each([
    ['running away from it', 1, 1, 1],
    ['running away from it, on the other side', -1, -1, -1],
    ['landing well before it', -6.5, -6.4, 1],
  ] as const)('is no shelter when jumping %s', (_, from, takeOff, heading) => {
    const { isSafe } = runTo(from, takeOff, heading);
    expect(isSafe.length).toBeGreaterThan(30);
    expect(new Set(isSafe)).toEqual(new Set([false]));
  });

  it('is no shelter when hopping on the spot beside it', () => {
    const { level, state, run } = withStream('leap');
    state.players[1].x = centreX(level.size, level.streams[0].cell) - 1.2;
    run([STILL, { ...STILL, jump: true }], 10);
    expect(state.players[1].airTicks).toBeGreaterThan(0);
    expect(canBeHit(level, state, state.tricks!, 1, 'chestnut')).toBe(true);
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
