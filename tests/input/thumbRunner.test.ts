import { beforeEach, describe, expect, it } from 'vitest';
import { ThumbRunner, sideTowards } from '../../src/input/ThumbRunner';
import { createMatch, IDLE_INPUT, stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { EAST, isOpen, isPlaza, neighbour, NORTH, opposite, SIDES, type Side, SOUTH } from '../../src/sim/maze/grid';
import { SLIDE } from '../../src/sim/slides';
import { cellAt, centreX, centreZ } from '../../src/sim/space';
import type { Level, MatchState } from '../../src/sim/types';
import { arenaWithSlide } from '../support/slideArena';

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

describe.each(['park', 'water'] as const)('one thumb on a %s slide', (kind) => {
  function sliding(): { thumb: ThumbRunner; swipe: (side: Side) => void; go: (ticks: number) => void; player: MatchState['players'][number]; level: Level } {
    const arena = arenaWithSlide(kind);
    const thumb = new ThumbRunner();
    const go = (ticks: number): void => {
      for (let tick = 0; tick < ticks; tick++) {
        thumb.follow(arena.level, arena.player, arena.state.tick);
        arena.run({ ...IDLE_INPUT, ...thumb.lean }, 1);
      }
    };
    arena.player.x = centreX(arena.level.size, arena.mouth) + 1;
    thumb.swipe(EAST);
    while (!arena.player.slide) go(1);
    go(SLIDE.seatTicks + 1);
    return { thumb, swipe: (side) => thumb.swipe(side), go, player: arena.player, level: arena.level };
  }

  it('changes one lane with each swipe and stays on it', () => {
    const { swipe, go, player } = sliding();
    swipe(SOUTH);
    go(26);
    expect(player.slide!.lane).toBeCloseTo(1, 0);
    expect(player.slide!.isClean).toBe(true);
    swipe(NORTH);
    go(30);
    expect(player.slide === null || Math.abs(player.slide.lane) < 0.3).toBe(true);
  });

  it('crouches with a swipe downhill until another one asks for something else', () => {
    const { swipe, go, player } = sliding();
    expect(player.slide!.isTucked).toBe(false);
    swipe(EAST);
    go(5);
    expect(player.slide!.isTucked).toBe(true);
    swipe(SOUTH);
    go(2);
    expect(player.slide!.isTucked).toBe(false);
  });

  it('brakes for as long as the thumb stays still, if the slide has a brake, and no longer', () => {
    const { thumb, go, player } = sliding();
    const free = kind === 'park' ? 1.4 : 1.6;
    const held = kind === 'park' ? 0.98 : 1.6;
    go(40);
    expect(player.slide!.speed).toBeCloseTo(free);
    thumb.hold();
    go(8);
    expect(player.slide!.speed).toBeCloseTo(held);
    thumb.letGo();
    go(8);
    expect(player.slide!.speed).toBeCloseTo(free);
  });

  it('still changes lane with another thumb while one holds the brake, and stands at the foot until it is lifted', () => {
    const { thumb, swipe, go, player } = sliding();
    thumb.hold();
    go(2);
    swipe(SOUTH);
    go(26);
    expect(player.slide!.lane).toBeCloseTo(1, 0);
    while (player.slide) go(1);
    go(1);
    expect(thumb.lean).toEqual({ x: 0, z: 0 });
  });

  it('runs on in the same direction at the foot', () => {
    const { go, player, level } = sliding();
    while (player.slide) go(1);
    const { x } = player;
    go(30);
    expect(player.x).toBeGreaterThan(x + 2);
    expect(level.slides).toHaveLength(1);
  });
});
