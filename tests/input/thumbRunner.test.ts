import { beforeEach, describe, expect, it } from 'vitest';
import { ThumbRunner, sideTowards } from '../../src/input/ThumbRunner';
import { createMatch, IDLE_INPUT, stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { EAST, isOpen, isPlaza, neighbour, opposite, SIDES, type Side, SOUTH } from '../../src/sim/maze/grid';
import { cellAt, centreX, centreZ } from '../../src/sim/space';
import type { Level, MatchState } from '../../src/sim/types';

const level: Level = { ...generateLevel('easy', 5), hazards: [], hazardsNear: [] };
level.hazardsNear = Array.from({ length: level.size ** 2 }, () => []);
let state: MatchState;
let runner: ThumbRunner;

function placeAt(cell: number): void {
  const [player] = state.players;
  Object.assign(player, { x: centreX(level.size, cell), z: centreZ(level.size, cell), place: cell });
}

function run(ticks: number): void {
  for (let tick = 0; tick < ticks; tick++) {
    runner.follow(level, state.players[0], state.tick);
    stepMatch(level, state, [{ ...IDLE_INPUT, ...runner.lean }]);
  }
}

const here = (): number => cellAt(level.size, state.players[0].x, state.players[0].z);

function corridor(length: number): { cell: number; side: Side; end: number } {
  for (let cell = 0; cell < level.open.length; cell++) {
    if (isPlaza(level.size, cell)) continue;
    for (const side of SIDES) {
      let end = cell;
      let steps = 0;
      while (isOpen(level, end, side)) {
        end = neighbour(level.size, end, side);
        steps++;
      }
      if (steps >= length && !isPlaza(level.size, end)) return { cell, side, end };
    }
  }
  throw new Error('The maze has no long corridor');
}

describe('ThumbRunner', () => {
  beforeEach(() => {
    state = createMatch(level, { players: 1, round: 0 });
    state.tick = 0;
    runner = new ThumbRunner();
  });

  it('reads the direction of a swipe with north up', () => {
    expect(sideTowards(30, 8)).toBe(EAST);
    expect(sideTowards(-4, 25)).toBe(SOUTH);
  });

  it('runs on its own until the next wall and stops there', () => {
    const { cell, side, end } = corridor(4);
    placeAt(cell);
    runner.swipe(side);
    run(600);
    expect(here()).toBe(end);
    expect(runner.lean).toEqual({ x: 0, z: 0 });
  });

  it('stops at once with the brake', () => {
    const { cell, side } = corridor(4);
    placeAt(cell);
    runner.swipe(side);
    run(10);
    runner.brake();
    expect(runner.lean).toEqual({ x: 0, z: 0 });
  });

  it('turns round at once with the opposite swipe', () => {
    const { cell, side } = corridor(4);
    placeAt(cell);
    runner.swipe(side);
    run(10);
    const before = runner.lean;
    runner.swipe(opposite(side));
    expect(runner.lean).toEqual({ x: -before.x || 0, z: -before.z || 0 });
  });

  it('forgets where it was going when a neighbour gets in the way', () => {
    const { cell, side } = corridor(4);
    placeAt(cell);
    runner.swipe(side);
    state.players[0].mode = 'stunned';
    runner.follow(level, state.players[0], 1);
    expect(runner.lean).toEqual({ x: 0, z: 0 });
  });
});
