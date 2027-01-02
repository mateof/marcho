import { describe, expect, it, vi } from 'vitest';
import { problemsOf } from '../../../tools/balance/levels';
import { roundOf } from '../../../tools/balance/rounds';
import { fillDeadEnds, isSolid } from '../../../src/sim/maze/blocks';
import { carve } from '../../../src/sim/maze/carve';
import { distancesFrom } from '../../../src/sim/maze/distances';
import { openRoutes } from '../../../src/sim/maze/exits';
import { generateLevel } from '../../../src/sim/maze/generate';
import { centreCell, EAST, type Grid, link, neighbour, openSides, SOUTH } from '../../../src/sim/maze/grid';
import { BLOCKS } from '../../../src/sim/maze/rules';
import { cellsTrappedBehind, findTerritory } from '../../../src/sim/maze/territory';
import { RULES } from '../../../src/sim/tuning';
import { DIFFICULTIES } from '../../../src/sim/types';

vi.mock('../../../src/sim/maps', async (original) => {
  const { withTrialMazes } = await import('../../support/trialMaps');
  const { BLOCKS, DENSE_BLOCKS } = await import('../../../src/sim/maze/rules');
  return withTrialMazes(await original<typeof import('../../../src/sim/maps')>(), { coruna: BLOCKS, vigo: DENSE_BLOCKS });
});

const SIZE = 11;
const EASY_SIZE = RULES.easy.size;
const VARIANTS = [
  { name: 'blocks', map: 'coruna', solidShare: 0.11 },
  { name: 'dense blocks', map: 'vigo', solidShare: 0.17 },
] as const;

function corridorAlongTheTop(cells: number): Grid {
  const grid: Grid = { size: SIZE, open: new Uint8Array(SIZE * SIZE) };
  for (let cell = 0; cell < cells - 1; cell++) link(grid, cell, EAST);
  return grid;
}

function solidCells(grid: Grid): number[] {
  return Array.from(grid.open, (_, cell) => cell).filter((cell) => isSolid(grid, cell));
}

describe('the blocks', () => {
  it('fill a dead end from its bottom, only as deep as they are told', () => {
    const grid = corridorAlongTheTop(9);
    fillDeadEnds(grid, [{ path: [0] }], { longest: 4 });
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].filter((cell) => isSolid(grid, cell))).toEqual([5, 6, 7, 8]);
    expect(openSides(grid, 4)).toHaveLength(1);
  });

  it('stop at a junction and never eat into a route', () => {
    const grid = corridorAlongTheTop(6);
    const below = link(grid, 3, SOUTH);
    link(grid, below, SOUTH);
    fillDeadEnds(grid, [{ path: [0, 1, 2, 3, below, below + SIZE] }], { longest: 6 });
    expect([4, 5].every((cell) => isSolid(grid, cell))).toBe(true);
    expect([0, 1, 2, 3, below, below + SIZE].some((cell) => isSolid(grid, cell))).toBe(false);
  });

  it('are not taken for cells beside the den nor for cells that the den cuts off, because nobody can be in them', () => {
    const random = { seed: 5 };
    let found = 0;
    for (let attempt = 0; attempt < 400 && found < 5; attempt++) {
      const grid = carve(EASY_SIZE, random);
      const routes = openRoutes(grid, BLOCKS.longRoute.easy, BLOCKS.shortSaves.easy, random);
      if (!routes) continue;
      fillDeadEnds(grid, routes, { longest: 4 });
      const territory = findTerritory(grid, routes, 'easy', random);
      if (!territory) continue;
      found += 1;
      expect(solidCells(grid).length).toBeGreaterThan(0);
      expect(territory.cells.some((cell) => isSolid(grid, cell))).toBe(false);
      expect(cellsTrappedBehind(grid, territory.den, routes.map(({ path }) => path[path.length - 1]))).toEqual([]);
    }
    expect(found).toBe(5);
  });

  it('are left out of Porto Marchar', () => {
    for (const difficulty of DIFFICULTIES) {
      expect(solidCells(generateLevel(difficulty, 1, 0, 'porto'))).toEqual([]);
    }
  });
});

describe.each(VARIANTS)('mazes with $name', ({ map, solidShare }) => {
  it.each(DIFFICULTIES)('on %s keep every rule, with nobody and nothing inside a block or shut in by one', (difficulty) => {
    const levels = Array.from({ length: 250 }, (_, index) => generateLevel(difficulty, index + 1, roundOf(index + 1), map));
    const broken = levels.flatMap((level) => problemsOf(level).map((problem) => `seed ${level.seed}: ${problem}`));
    expect(broken).toEqual([]);
    const shares = levels.map((level) => solidCells(level).length / level.open.length);
    expect(shares.reduce((sum, share) => sum + share, 0) / shares.length).toBeGreaterThanOrEqual(solidShare);
  });

  it.each(DIFFICULTIES)('on %s leave every wall of a block shut from the other side', (difficulty) => {
    for (let seed = 1; seed <= 30; seed++) {
      const level = generateLevel(difficulty, seed, roundOf(seed), map);
      const { steps } = distancesFrom(level, [centreCell(level.size)]);
      for (const cell of solidCells(level)) {
        expect(steps[cell]).toBe(-1);
        for (const side of [0, 1, 2, 3] as const) {
          const next = neighbour(level.size, cell, side);
          if (next >= 0) expect((level.passages[next] >> ((side + 2) % 4)) & 1).toBe(0);
        }
      }
    }
  });
});
